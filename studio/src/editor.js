import { frameMonitor, samplingRun } from "./performance.js";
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
let p = template("Fern Hollow"),
  world,
  monitor;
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
  "weather",
  "seed",
  "resolution",
  "hour",
  "cycle",
  "exposure",
  "shafts",
  "bloom",
  "occlusion",
  "saturation",
  "warmth",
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
  $("textureMode").disabled = !!p.flat;
  if (p.flat && $("mode").value === "Texture") $("mode").value = "Off";
  $("layers").style.display = $("mode").value === "Texture" ? "flex" : "none";
  cancelRun();
  monitor = frameMonitor(renderer, p);
  for (const k of ["bloom", "occlusion", "shafts"])
    $(k).disabled = !world.effects;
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
  const next = JSON.parse(from.pop());
  const replaceWorld =
    ["seed", "resolution", "flat", "quality", "woodland"].some(
      (k) => p[k] !== next[k],
    ) ||
    (p.name === "Relic Run") !== (next.name === "Relic Run") ||
    JSON.stringify(p.edits) !== JSON.stringify(next.edits);
  ui.schedule();
  if (replaceWorld) {
    p = next;
    rebuild();
  } else {
    // Preserve references held by the terrain/renderer as long as the terrain
    // hasn't changed. Object-only history must not regenerate the forest.
    const edits = p.edits;
    for (const k of Object.keys(p)) if (!Object.hasOwn(next, k)) delete p[k];
    Object.assign(p, next, { edits });
    ui.refresh();
    world.lighting();
    sync();
  }
}
$("undo").onclick = () => history(past, future);
$("redo").onclick = () => history(future, past);
for (const k of fields)
  $(k).onchange = () => {
    const v =
      k === "cycle"
        ? $(k).checked
        : k === "quality" || k === "weather"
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
    layer: +$("layer").value,
    target: stroke.target,
  });
  world.land.rebuild(true);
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
  $("layers").style.display = $("mode").value === "Texture" ? "flex" : "none";
  ring.visible = false;
  canvas.focus();
};
let measure, recording;
function cancelRun() {
  if (!measure) return;
  measure = null;
  $("measurement").textContent =
    "Recording stopped because the viewport changed.";
  $("measure").disabled = false;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelRun();
});
window.addEventListener("resize", cancelRun);
$("measure").onclick = () => {
  measure = samplingRun();
  $("measure").disabled = true;
  $("saveSample").hidden = true;
  $("measurement").textContent =
    "Warming up, then recording 10 s. Fly around the viewport.";
  canvas.focus();
};
$("saveSample").onclick = () =>
  download("Pixel-frame-times.json", JSON.stringify(recording, null, 2));
let prev = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.08, (now - prev) / 1000));
  prev = now;
  const aspect = monitor.begin(now, canvas.clientWidth, canvas.clientHeight);
  if (game) game.tick(dt, aspect);
  else {
    nav.tick(dt, p);
    ui.tick();
  }
  if (!game?.paused) world.update(dt);
  if (game) $("pause").textContent = game.paused ? "Resume" : "Pause";
  world.render(game?.camera ?? nav.camera);
  if (p.cycle) {
    $("hour").value = p.hour;
    $("clock").textContent = clockLabel(p.hour);
  }
  const result = measure?.(now);
  if (result) {
    recording = {
      scene: p.name,
      version: __VERSION__,
      quality: p.quality,
      weather: p.weather,
      viewport: [canvas.clientWidth, canvas.clientHeight],
      finalResolution: [canvas.width, canvas.height],
      ...result,
    };
    $("measurement").textContent =
      result.fps.toFixed(1) +
      " fps · " +
      result.p95.toFixed(1) +
      " ms P95 · " +
      result.frames +
      " frames";
    $("measure").disabled = false;
    $("saveSample").hidden = false;
    measure = null;
  }
  const stats = monitor.end(now);
  if (stats) {
    const { fps, ms, p95, scale, calls, triangles, textures, geometries } =
      stats;
    $("stats").textContent =
      fps.toFixed(1) +
      " fps  ·  " +
      ms.toFixed(1) +
      " ms  ·  " +
      Math.round(scale * 100) +
      "%";
    $("profile").textContent =
      "P95 interval  " +
      p95.toFixed(1) +
      " ms\n" +
      canvas.width +
      " × " +
      canvas.height +
      " px\n" +
      calls +
      " draws  ·  " +
      Math.round(triangles / 1000) +
      "k tris\n" +
      textures +
      " textures  ·  " +
      geometries +
      " geometries";
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(async () => {
  try {
    await loadNature(renderer);
    nav.reset(p.eye, p.aim);
    rebuild();
    canvas.focus();
    frame(performance.now());
    $("splash").remove();
  } catch (err) {
    $("splash").textContent = "Could not load the scene";
    message(err.message);
    console.error(err);
  }
});

import { runtime, bindGame } from "./runtime.js";
import { gamePage } from "./export.js";
const editorHint = $("hint").textContent;
function stop() {
  if (!game) return;
  releaseGame();
  game = null;
  document.body.classList.remove("playing");
  $("pause").hidden = true;
  $("play").textContent = "Play";
  $("hint").textContent = editorHint;
  p.hour = initialHour;
  world.lighting();
  sync();
  ui.refresh();
  nav.keys.clear();
  canvas.focus();
  message("Returned to editor");
}
$("pause").onclick = () => {
  game?.pause();
  canvas.focus();
};
$("play").onclick = () => {
  if (game) return stop();
  if (!ui.ready) return message("Models are still loading");
  cancelRun();
  initialHour = p.hour;
  $("pause").hidden = false;
  $("pause").textContent = "Pause";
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
    " move · Drag to look · Space jump · E interact · V view · B physics · R restart · P pause · Esc stop";
  canvas.focus();
};
$("export").onclick = () => download(p.name + "-game.html", gamePage(p));
