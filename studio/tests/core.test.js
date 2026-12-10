import test from "node:test";
import assert from "node:assert/strict";
import { terrain, field } from "../src/terrain.js";
import { fresh, decode } from "../src/project.js";
test("seeded terrain and brush replay", () => {
  const p = fresh();
  p.resolution = 160;
  const base = terrain(p),
    before = base.height(0, 0);
  assert.equal(field(p.seed)(3, 5), field(p.seed)(3, 5));
  assert.notEqual(field(1973)(3, 5), field(1974)(3, 5));
  for (const mode of ["Raise", "Lower", "Paint", "Smooth", "Flatten"]) {
    p.edits.push({
      mode,
      x: 0,
      z: 0,
      power: 2,
      r: 5,
      target: 12,
      color: "#999922",
    });
    base.rebuild();
    if (mode === "Raise")
      assert.ok(Math.abs(base.height(0, 0) - before - 2) < 0.0001);
  }
  assert.equal(terrain(decode(JSON.stringify(p))).height(0, 0), 12);
  assert.throws(() => decode("{}"));
});
