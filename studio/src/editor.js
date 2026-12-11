import { clockLabel } from "./daylight.js";
import { loadNature } from "./nature.js";
import { workspace } from "./workspace.js";
import { template, classic } from "./templates.js";
import * as T from "three";
import { buildWorld } from "./world.js";
import { controls } from "./camera.js";
import { decode } from "./project.js";
const $ = (id) => document.getElementById(id),
  canvas = $("screen"),
  message = (t) => {
    $("message").textContent = t;
    $("log").textContent = (
      new Date().toLocaleTimeString() +
      " " +
      t +
      "\n" +
      $("log").textContent
    ).slice(0, 8000);
  };
$("version").textContent = __VERSION__.split("-")[0];
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.toneMapping = T.ACESFilmicToneMapping;
const nav = controls(canvas),
  ray = new T.Raycaster(),
  past = [],
  future = [];
let p = template("Silvermere"),
  world,
  scale = 1;
let game = null,
  releaseGame,
  initialHour;
const ui = workspace({
  get playing() {
    return !!game;
  },
  get p() {
    return p;
  },
  get world() {
    return world;
  },
  nav,
  canvas,
  load,
  hit,
  message,
  checkpoint,
});
const fields = [
  "quality",
  "seed",
  "resolution",
  "hour",
  "cycle",
  "exposure",
  "fog",
  "speed",
  "fov",
];
function sync() {
  $("clock").textContent = clockLabel(p.hour);
  for (const k of fields) $(k)[k === "cycle" ? "checked" : "value"] = p[k];
  $("title").textContent = p.name;
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
}
function rebuild() {
  ui.detach();
  ring.removeFromParent();
  world?.dispose();
  world = buildWorld(renderer, p);
  ui.refresh();
  scale =
    p.quality === "Eco"
      ? 0.74
      : p.quality === "Ultra"
        ? Math.min(1.5, devicePixelRatio)
        : 1;
  sync();
}
function checkpoint() {
  ui.schedule();
  past.push(JSON.stringify(p));
  while (
    past.length > 1 &&
    (past.length > 48 || past.reduce((n, t) => n + t.length, 0) > 48000000)
  )
    past.shift();
  future.length = 0;
  sync();
}
function history(from, to) {
  if (!from.length) return;
  to.push(JSON.stringify(p));
  p = JSON.parse(from.pop());
  ui.schedule();
  rebuild();
}
$("undo").onclick = () => history(past, future);
$("redo").onclick = () => history(future, past);
for (const k of fields)
  $(k).onchange = () => {
    const v =
      k === "cycle"
        ? $(k).checked
        : k === "quality"
          ? $(k).value
          : Number($(k).value);
    if (typeof v === "number" && !Number.isFinite(v)) return;
    checkpoint();
    p[k] = v;
    if (["resolution", "seed", "quality"].includes(k)) rebuild();
    else {
      world.lighting();
      sync();
    }
  };
let scrubbing = false;
$("hour").oninput = () => {
  const value = Number($("hour").value);
  if (!scrubbing) {
    checkpoint();
    scrubbing = true;
  }
  p.cycle = false;
  p.hour = value;
  $("cycle").checked = false;
  $("hour").value = value;
  $("clock").textContent = clockLabel(value);
  world.lighting(true);
};
$("hour").onchange = () => {
  if (!scrubbing) $("hour").oninput();
  scrubbing = false;
  world.lighting();
  ui.schedule();
  sync();
};
for (const button of document.querySelectorAll("[data-time]"))
  button.onclick = () => {
    $("hour").value = button.dataset.time;
    $("hour").onchange();
  };
function load(data) {
  checkpoint();
  p = data;
  rebuild();
  $("home").click();
}

$("home").onclick = () => {
  $("view").value = "Perspective";
  nav.reset(p.eye, p.aim);
  canvas.focus();
};
$("view").onchange = () => {
  nav.view($("view").value);
  canvas.focus();
};
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : $("viewport").requestFullscreen();
$("open").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  try {
    const data = await e.target.files[0].text();
    load(data.startsWith("PIXEL_SCENE") ? classic(data) : decode(data));
    message("Opened " + p.name);
  } catch (err) {
    message(err.message);
  } finally {
    e.target.value = "";
  }
};
function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$("save").onclick = () => download(p.name + ".pixel", JSON.stringify(p));
window.addEventListener("keydown", (e) => {
  if (
    !game &&
    e.ctrlKey &&
    ["KeyZ", "KeyY", "KeyS"].includes(e.code) &&
    !e.target.matches?.("input,textarea")
  ) {
    e.preventDefault();
    $({ KeyZ: "undo", KeyY: "redo", KeyS: "local" }[e.code]).click();
  }
});
function hit(e, targets) {
  const rect = canvas.getBoundingClientRect();
  ray.setFromCamera(
    new T.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    ),
    nav.camera,
  );
  return ray.intersectObjects(targets, true)[0];
}
const ring = new T.Mesh(
  new T.RingGeometry(0.97, 1, 80).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({
    color: 0xc2f478,
    side: T.DoubleSide,
    depthTest: false,
    transparent: true,
  }),
);
ring.renderOrder = 10;
let stroke;
function brush(e, begin) {
  if ($("mode").value === "Off") {
    ring.visible = false;
    return;
  }
  const pt = hit(e, [world.ground])?.point;
  if (!pt) return;
  const { x, z, y } = pt,
    r = +$("radius").value;
  world.scene.add(ring);
  ring.position.copy(pt);
  ring.scale.setScalar(r);
  ring.visible = true;
  if (begin) {
    checkpoint();
    stroke = { target: y };
    canvas.setPointerCapture(e.pointerId);
  }
  if (!stroke || p.edits.length >= 5000) return;
  if (stroke.last?.distanceTo(pt) < r * 0.25) return;
  stroke.last = pt;
  p.edits.push({
    mode: $("mode").value,
    x,
    z,
    r,
    power: +$("strength").value,
    color: $("pigment").value,
    target: stroke.target,
  });
  world.land.rebuild();
}
canvas.addEventListener("pointerdown", (e) => {
  if (!game && !e.button) brush(e, true);
});
canvas.addEventListener("pointermove", (e) => {
  if (!game && (!e.buttons || stroke)) brush(e, false);
});
canvas.addEventListener("lostpointercapture", () => {
  if (stroke) {
    ui.schedule();
    world.scatter();
    stroke = null;
    message("Terrain updated");
  }
});
$("mode").onchange = () => {
  ring.visible = false;
  canvas.focus();
};
let start = performance.now(),
  prev = start,
  count = 0;
function frame(now) {
  const dt = Math.min(0.08, (now - prev) / 1000);
  prev = now;
  const w = Math.max(1, Math.round(canvas.clientWidth * scale)),
    h = Math.max(1, Math.round(canvas.clientHeight * scale));
  if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
  if (game) game.tick(dt, w / h);
  else {
    nav.tick(dt, p);
    ui.tick();
  }
  world.update(dt);
  renderer.render(world.scene, game?.camera ?? nav.camera);
  if (p.cycle) {
    $("hour").value = p.hour;
    $("clock").textContent = clockLabel(p.hour);
  }
  count++;
  if (now - start > 1000) {
    const ms = (now - start) / count;
    $("stats").textContent =
      (1000 / ms).toFixed(1) +
      " fps · " +
      ms.toFixed(1) +
      " ms · " +
      renderer.info.render.calls +
      " draws";
    if (p.quality === "Balanced")
      scale = Math.min(
        1,
        Math.max(0.65, scale + (ms > 24 ? -0.08 : ms < 17 ? 0.04 : 0)),
      );
    start = now;
    count = 0;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(async () => {
  await loadNature();
  rebuild();
  canvas.focus();
  frame(performance.now());
  $("splash").remove();
});

import { runtime, bindGame } from "./runtime.js";
import { gamePage } from "./export.js";
const editorHint = $("hint").textContent;
function stop() {
  if (!game) return;
  releaseGame();
  game = null;
  document.body.classList.remove("playing");
  $("play").textContent = "Play";
  $("hint").textContent = editorHint;
  p.hour = initialHour;
  world.lighting();
  ui.refresh();
  nav.keys.clear();
  canvas.focus();
  message("Returned to editor");
}
$("play").onclick = () => {
  if (game) return stop();
  if (!ui.ready) return message("Models are still loading");
  initialHour = p.hour;
  $("mode").value = "Off";
  $("mode").onchange();
  ui.suspend();
  $("context").hidden = true;
  game = runtime(p, world, ui.objects, $("hud"));
  game.enable();
  releaseGame = bindGame(game, canvas, stop);
  document.body.classList.add("playing");
  $("play").textContent = "■ Stop";
  $("hint").textContent =
    (p.layout === "Arrows" ? "Arrows" : "WASD") +
    " move · Drag to look · Space jump · E interact · V view · B physics · R restart · Esc stop";
  canvas.focus();
};
$("export").onclick = () => download(p.name + "-game.html", gamePage(p));
