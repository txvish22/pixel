import { frameMonitor } from "./performance.js";
import { loadNature } from "./nature.js";
import * as T from "three";
import { decode } from "./project.js";
import { instances } from "./assets.js";
import { buildWorld } from "./world.js";
import { runtime, bindGame } from "./runtime.js";
async function start() {
  const p = decode(document.querySelector("#project").textContent),
    canvas = document.querySelector("canvas"),
    hud = document.querySelector("#hud");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  await loadNature(renderer);
  const monitor = frameMonitor(renderer, p);
  const world = buildWorld(renderer, p),
    objects = instances(world, p, console.warn);
  await objects.ready;
  const game = runtime(p, world, objects, hud);
  bindGame(game, canvas);
  canvas.focus();
  let last = performance.now();
  function frame(t) {
    const dt = Math.max(0, Math.min(0.08, (t - last) / 1000));
    last = t;
    game.tick(dt, monitor.begin(t, innerWidth, innerHeight));
    if (!game.paused) world.update(dt);
    world.render(game.camera);
    monitor.end(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch(
  (err) => (document.querySelector("#hud").textContent = err.message),
);
