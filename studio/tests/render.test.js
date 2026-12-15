import { Vec3 } from "cannon-es";
import test from "node:test";
import assert from "node:assert/strict";
import { terrain } from "../src/terrain.js";
import { template } from "../src/templates.js";
import { decode } from "../src/project.js";
import { simulation } from "../src/physics.js";
import { frameMonitor } from "../src/performance.js";

const brush = {
  mode: "Texture",
  x: 0,
  z: 0,
  r: 5,
  power: 2,
  target: 0,
  layer: 2,
};
test("material strokes blend in order, erase and replay without changing heights", () => {
  const p = template("Silvermere");
  p.resolution = 160;
  const land = terrain(p),
    center = (161 * 161 - 1) / 2,
    h = land.height(0, 0);
  const splat = land.g.attributes.splat;
  p.edits.push(brush);
  land.rebuild(true);
  assert.equal(splat.getZ(center), 1);
  p.edits.push({ ...brush, layer: 0, power: 1 });
  land.rebuild(true);
  assert.equal(splat.getX(center), 0.5);
  assert.equal(splat.getZ(center), 0.5);
  assert.deepEqual(
    splat.array,
    terrain(decode(JSON.stringify(p))).g.attributes.splat.array,
  );
  p.edits.push({ ...brush, layer: 3 });
  land.rebuild(true);
  assert.equal(splat.getX(center) + splat.getZ(center), 0);
  assert.equal(land.height(0, 0), h);
  p.edits.push({ ...brush, layer: 4 });
  assert.throws(() => decode(JSON.stringify(p)));
});
test("sculpting a flat stage changes collision and follows both triangle halves", () => {
  const p = template("Blank");
  p.edits.push({ ...brush, mode: "Raise", z: 6, power: 3, r: 7 });
  const land = terrain(p),
    sim = simulation(p, land, new Map());
  const floor = sim.world.bodies[0],
    shape = floor.shapes[0];
  for (const [x, z] of [
    [0.2, 6.1],
    [1.7, 7.1],
    [-2.1, 6.6],
  ]) {
    const local = floor.pointToLocalFrame(new Vec3(x, 0, z));
    assert.ok(
      Math.abs(shape.getHeightAt(local.x, local.y, true) - land.height(x, z)) <
        1e-5,
    );
  }
  for (let i = 0; i < 90; i++) sim.advance(1 / 60, 0, 0, false);
  assert.ok(sim.player.position.y > 3.3);
});
test("legacy grading defaults, percentile timing and adaptive scale", () => {
  const p = template("Blank");
  delete p.bloom;
  assert.ok(decode(JSON.stringify(p)).bloom > 0);
  const renderer = {
    info: { reset() {}, render: { calls: 60 }, memory: {} },
    domElement: {},
    setSize(w, h) {
      this.domElement = { width: w, height: h };
    },
  };
  const monitor = frameMonitor(renderer, p);
  let sample;
  for (let i = 0; i <= 25; i++) {
    monitor.begin(i * 40, 800, 400);
    sample = monitor.end(i * 40);
  }
  assert.equal(sample.fps, 25);
  assert.equal(sample.p95, 40);
  monitor.begin(1040, 800, 400);
  assert.equal(renderer.domElement.width, 744);
});

import { grove } from "../src/grove.js";
import { generate } from "../src/models.js";
test("woodland geometry is seeded and each cell has a finite culling sphere", () => {
  const p = template("Fern Hollow"),
    land = terrain(p);
  const group = grove(land.height, p.seed, { value: 0 }, "Balanced");
  assert.ok(group.children.length > 20);
  assert.ok(group.children.every((x) => x.isLOD && x.levels.length >= 2));
  group.traverse((n) => {
    if (n.isInstancedMesh) {
      assert.ok(n.count > 0 && Number.isFinite(n.boundingSphere.radius));
      assert.ok(n.instanceMatrix.array.every(Number.isFinite));
    }
  });
  assert.deepEqual(
    generate("Aspen").children[0].geometry.attributes.position.array,
    generate("Aspen").children[0].geometry.attributes.position.array,
  );
  assert.ok(p.eye[1] - land.height(p.eye[0], p.eye[2]) > 1.4);
});

import { weatherState, precipitation } from "../src/weather.js";
import { shoreline } from "../src/shore.js";
test("weather fades between profiles without overshoot, hidden emitters skip drawing", () => {
  const state = weatherState("Clear"),
    drops = precipitation(state, { value: 1 }, false);
  drops.show();
  assert.ok(!drops.items.children.some((o) => o.visible));
  for (const name of ["Rain", "Snow", "Overcast", "Clear"]) {
    assert.ok(state.advance(0.016, name));
    assert.ok(!state.settled(name));
    for (let i = 0; i < 300; i++) state.advance(1 / 60, name);
    assert.ok(state.settled(name));
    drops.show();
    assert.equal(drops.items.children[0].visible, name === "Snow");
    assert.equal(drops.items.children[1].visible, name === "Rain");
  }
  const p = template("Blank");
  p.weather = "Stormy";
  assert.throws(() => decode(JSON.stringify(p)));
});
test("shoreline depth follows edits on the same terrain grid", () => {
  const p = template("Silvermere");
  p.resolution = 160;
  const land = terrain(p),
    material = {
      uniforms: { size: {} },
      fragmentShader: "vec3 outgoingLight = albedo;",
    };
  const bank = shoreline({ material }, land, p, weatherState("Clear"));
  const pixels = material.uniforms.bed.value.image.data;
  const i = 80 * 161 + 80,
    before = pixels[i];
  p.edits.push({ ...brush, mode: "Raise", power: 5 });
  land.rebuild(true);
  bank.refresh();
  assert.ok(pixels[i] < before);
  bank.dispose();
});

import { maskLevels } from "../src/compression.js";
test("BC1 masks encode all four indices and complete the mip tail", () => {
  const input = Uint8Array.from(
    { length: 16 },
    (_, i) => [255, 0, 170, 85][i % 4],
  );
  const mips = maskLevels(input, 4, 4);
  assert.deepEqual(
    mips.map((m) => m.width),
    [4, 2, 1],
  );
  assert.deepEqual([...mips[0].data], [224, 7, 0, 0, 228, 228, 228, 228]);
  for (const m of mips) assert.equal(m.data.length, 8);
  assert.equal(maskLevels(new Uint8Array(64), 8, 8)[0].data.length, 32);
});

import { samplingRun } from "../src/performance.js";
test("frame timing discards warmup, keeps real intervals and records P95", () => {
  const step = samplingRun();
  let result;
  for (let ms = 0; ms <= 11500; ms += 20) result = step(ms);
  assert.equal(result.fps, 50);
  assert.equal(result.frames, 500);
  assert.equal(result.seconds, 10);
  assert.equal(result.p95, 20);
});
