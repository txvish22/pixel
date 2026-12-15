import { hiker } from "./hiker.js";
import * as T from "three";
import { Vec3 } from "cannon-es";
import { compile, dispatch } from "./logic.js";
import { playback } from "./animation.js";
import { simulation } from "./physics.js";
import { dispose } from "./world.js";
import { sound } from "./sound.js";
import { clamp, random } from "./terrain.js";
export function runtime(p, world, objects, hud) {
  const sim = simulation(p, world.land, objects.nodes),
    camera = new T.PerspectiveCamera(p.fov, 1, 0.055, 900);
  const clips = playback(p, objects.nodes);
  const state = new Map(),
    scripts = [],
    bodies = new Map(sim.bodies.map((b) => [b.node, b]));
  let startPending = true;
  function fire(item, event) {
    dispatch(item.code, event, state, (action, x, y, z) => {
      if (action === "say") {
        banner = x;
        until = time + 3.5;
      }
      if (action === "note") audio.note(item.point, camera, x);
      if (action === "view") third = x === "third";
      if (action === "launch") sim.player.velocity.y = x;
      if (action === "impulse") {
        const target = bodies.get(item.node);
        if (target?.dynamic) target.body.applyImpulse(new Vec3(x, y, z));
      }
    });
  }
  const effects = new T.Group(),
    audio = sound(),
    triggers = [],
    tracks = [],
    debug = new T.Group(),
    dust = [];
  world.scene.add(effects);
  effects.add(debug);
  debug.visible = false;
  const walker = hiker(),
    avatar = walker.root;
  effects.add(avatar);
  for (const { body, half, radius, sphere } of sim.bodies) {
    const o = new T.Mesh(
      sphere
        ? new T.SphereGeometry(radius, 12, 8)
        : new T.BoxGeometry(...half.clone().multiplyScalar(2)),
      new T.MeshBasicMaterial({ color: 0x67fdfa, wireframe: true }),
    );
    o.userData.body = body;
    debug.add(o);
  }
  const rnd = random(28);
  function particles(pt) {
    const geo = new T.BufferGeometry(),
      coords = Float32Array.from({ length: 192 }, () => rnd() - 0.5);
    geo.setAttribute("position", new T.BufferAttribute(coords, 3));
    const mesh = new T.Points(
      geo,
      new T.PointsMaterial({
        color: 0xffcd68,
        size: 0.065,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    mesh.position.copy(pt);
    mesh.position.y += 1;
    dust.push(mesh);
    effects.add(mesh);
  }
  for (const e of p.objects) {
    const node = objects.nodes.get(e.id),
      point = node.getWorldPosition(new T.Vector3()),
      action = e.action ?? (e.kind === "Relic" ? "Collect" : "None");
    if (action === "Spawn") node.visible = false;
    const trigger = {
      node,
      action,
      point,
      e,
      done: false,
      inside: false,
      code: compile(e.script),
    };
    if (e.script) scripts.push(trigger);
    if (["Collect", "Switch", "Message"].includes(action) || e.script)
      triggers.push(trigger);
    if (
      action === "Collect" ||
      e.animation === "Spin" ||
      e.animation === "Float"
    )
      tracks.push({
        node,
        y: node.position.y,
        spin: e.animation !== "Float",
        float: e.animation !== "Spin",
      });
    if (e.particles === "On") {
      particles(point);
      dust.at(-1).userData.emitter = node;
    }
  }
  const total = triggers.filter((t) => t.action === "Collect").length;
  let count = 0,
    yaw = 0,
    pitch = p.startPitch ?? -0.12,
    third = p.controller === "Third person",
    time = 0,
    banner = "",
    until = 0;
  const keys = new Set();
  let paused = false,
    savedHud = "";
  function pause() {
    paused = !paused;
    keys.clear();
    audio.pause(paused);
    if (paused) savedHud = hud.textContent;
    hud.textContent = paused ? "Paused  ·  P to resume" : savedHud;
  }
  function key(code, down) {
    if (!down) {
      keys.delete(code);
      return;
    }
    if (code === "KeyP") return pause();
    if (paused || keys.has(code)) return;
    keys.add(code);
    if (code === "KeyV") third = !third;
    if (code === "KeyB") debug.visible = !debug.visible;
    if (code === "KeyR") {
      sim.reset();
      state.clear();
      startPending = true;
      clips.reset();
      third = p.controller === "Third person";
      count = 0;
      yaw = 0;
      pitch = p.startPitch ?? -0.12;
      until = 0;
      for (const t of triggers) {
        t.done = false;
        t.node.visible = t.action !== "Spawn";
        t.inside = false;
      }
    }
  }
  function look(dx, dy) {
    if (paused) return;
    yaw -= dx * 0.003;
    pitch = clamp(pitch - dy * 0.003, -1.4, 1.4);
  }
  function tick(dt, aspect) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    if (paused) return;
    time += dt;
    clips.update(dt);
    const forward = p.layout === "Arrows" ? "ArrowUp" : "KeyW",
      back = p.layout === "Arrows" ? "ArrowDown" : "KeyS",
      left = p.layout === "Arrows" ? "ArrowLeft" : "KeyA",
      right = p.layout === "Arrows" ? "ArrowRight" : "KeyD";
    const dir = new T.Vector3(
      +keys.has(right) - keys.has(left),
      0,
      +keys.has(back) - keys.has(forward),
    )
      .normalize()
      .applyAxisAngle(new T.Vector3(0, 1, 0), yaw)
      .multiplyScalar(keys.has("ShiftLeft") ? 8 : 4.5);
    sim.advance(dt, dir.x, dir.z, keys.has("Space"));
    keys.delete("Space");
    const pos = new T.Vector3().copy(sim.player.position);
    avatar.position.copy(pos);
    if (third) walker.update(dt, yaw, sim.player, sim.grounded);
    avatar.visible = third;

    camera.rotation.set(pitch, yaw, 0, "YXZ");
    camera.position.copy(pos);
    camera.position.y += 1.16;
    if (third) {
      const eye = camera.position.clone();
      camera.translateZ(4);
      camera.position.y += 0.82;
      const distance = sim.cameraDistance(eye, camera.position);
      camera.position.sub(eye).setLength(distance).add(eye);
      avatar.visible = distance > 0.65;
    }
    camera.updateMatrixWorld();
    for (const t of tracks) {
      if (t.spin) t.node.rotation.y += dt * 1.8;
      if (t.float) t.node.position.y = t.y + Math.sin(time * 2.8) * 0.14;
    }
    for (const m of dust) {
      m.visible = m.userData.emitter.visible;
      m.userData.emitter.getWorldPosition(m.position);
      m.position.y += 1;
      const attr = m.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++)
        attr.setY(i, ((attr.getY(i) + dt * 0.55 + 1) % 2) - 1);
      attr.needsUpdate = true;
      m.rotation.y += dt * 0.52;
    }
    if (debug.visible)
      for (const o of debug.children) {
        o.position.copy(o.userData.body.position);
        o.quaternion.copy(o.userData.body.quaternion);
      }
    let prompt = "";
    if (startPending) {
      for (const item of scripts) fire(item, "start");
      startPending = false;
    }
    for (const t of triggers) {
      t.node.getWorldPosition(t.point);
      if (t.done) continue;
      const inside = pos.distanceTo(t.point) <= (t.e.radius ?? 1.55);
      if (t.inside !== inside) {
        t.inside = inside;
        fire(t, inside ? "enter" : "exit");
      }
      if (!inside) continue;
      if (t.code.has("use")) {
        if (keys.has("KeyE")) fire(t, "use");
        else if (time >= until) prompt = "E · Interact";
      }
      if (!["Switch", "Collect", "Message"].includes(t.action)) continue;
      if (t.action === "Switch" && !keys.has("KeyE")) {
        prompt = "E · Interact";
        continue;
      }
      t.done = true;
      if (t.action === "Collect") {
        count++;
        t.node.visible = false;
        fire(t, "collect");
        if (count === total) for (const item of scripts) fire(item, "finish");
      } else {
        banner = t.e.text || t.e.name;
        until = time + 3;
        if (t.action === "Switch") t.node.visible = false;
      }
      audio.note(t.point, camera, 400 + count * 105);
    }
    keys.delete("KeyE");
    hud.textContent =
      prompt ||
      (time < until
        ? banner
        : total
          ? count === total
            ? "All relics recovered  ·  R to restart"
            : count + " / " + total + " relics"
          : p.name);
  }
  return {
    tick,
    key,
    look,
    camera,
    keys,
    sim,
    pause,
    get paused() {
      return paused;
    },
    enable: audio.enable,
    get count() {
      return count;
    },
    dispose() {
      clips.dispose();
      audio.dispose();
      dispose(effects);
    },
  };
}
export function bindGame(game, canvas, stop) {
  const events = new AbortController(),
    opts = { signal: events.signal };
  function handle(e) {
    if (e.code === "Escape" && stop) {
      stop();
      return;
    }
    if (e.ctrlKey || e.metaKey) return;
    if (!e.repeat) game.key(e.code, e.type === "keydown");
    if (
      ["Space", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(
        e.code,
      )
    )
      e.preventDefault();
  }
  window.addEventListener("keydown", handle, opts);
  window.addEventListener("keyup", handle, opts);
  window.addEventListener("blur", () => game.keys.clear(), opts);
  canvas.addEventListener(
    "pointerdown",
    () => {
      game.enable();
      canvas.focus();
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.buttons) game.look(e.movementX, e.movementY);
    },
    opts,
  );
  return () => {
    events.abort();
    game.dispose();
  };
}
