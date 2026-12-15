import { terrain } from "../src/terrain.js";
import { template } from "../src/templates.js";
import { instances } from "../src/assets.js";
import { grove } from "../src/grove.js";
import { simulation } from "../src/physics.js";
import * as T from "three";
const samples = [];
for (let n = 0; n < 10; n++) {
  const p = template("Fern Hollow"),
    t0 = performance.now(),
    land = terrain(p),
    t1 = performance.now();
  grove(land.height, p.seed, { value: 0 }, p.quality);
  const t2 = performance.now();
  const objects = instances({ land, scene: new T.Scene() }, p, console.error);
  const sim = simulation(p, land, objects.nodes),
    t3 = performance.now();
  for (let i = 0; i < 420; i++) sim.advance(1 / 60, 0, -4.5, false);
  const end = performance.now();
  if (n > 0) samples.push([t1 - t0, t2 - t1, (end - t3) / 420]);
  objects.dispose();
}
console.log(
  "median terrain ms / hardwood assembly ms / physics tick ms",
  samples[0].map(
    (_, i) => samples.map((row) => row[i]).sort((a, b) => a - b)[4],
  ),
);
