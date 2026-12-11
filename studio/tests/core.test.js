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
import { templates, template, classic } from "../src/templates.js";
import { kinds, generate } from "../src/models.js";
import { parseModel } from "../src/assets.js";
test("project templates round trip and all props have geometry", () => {
  for (const title of templates) {
    const p = template(title);
    assert.deepEqual(decode(JSON.stringify(p)), p);
  }
  for (const k of kinds) {
    const o = generate(k);
    assert.ok(o.children.length, k);
    o.traverse((n) => {
      if (n.geometry)
        assert.ok(n.geometry.attributes.position.array.every(Number.isFinite));
    });
  }
});
test("legacy migration and bad parents", () => {
  const p = classic("PIXEL_SCENE 1\n1973 1\n4 0 1 0 10 1");
  assert.equal(p.objects[0].kind, "Relic");
  p.objects[0].parent = p.objects[0].id;
  assert.throws(() => decode(JSON.stringify(p)));
});
test("embedded OBJ", async () => {
  const model = await parseModel({
    name: "sample.obj",
    data:
      "data:text/plain;base64," + btoa("v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3"),
  });
  assert.equal(model.children[0].geometry.attributes.position.count, 3);
});
test("glTF with an embedded buffer and binary GLB", async () => {
  const buffer = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const doc = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    buffers: [{ byteLength: 36 }],
  };
  const binary = Buffer.from(buffer.buffer);
  const json = Buffer.from(
    JSON.stringify(doc) +
      " ".repeat((4 - (JSON.stringify(doc).length % 4)) % 4),
  );
  const length = 28 + json.length + 36;
  const glb = Buffer.concat([
    Buffer.from(
      new Uint32Array([0x46546c67, 2, length, json.length, 0x4e4f534a]).buffer,
    ),
    json,
    Buffer.from(new Uint32Array([36, 0x004e4942]).buffer),
    binary,
  ]);
  doc.buffers[0].uri =
    "data:application/octet-stream;base64," + binary.toString("base64");
  globalThis.ProgressEvent ??= class {};
  globalThis.self ??= globalThis;
  for (const data of [glb, Buffer.from(JSON.stringify(doc))]) {
    const model = await parseModel({
      name: "sample.gltf",
      data: "data:application/octet-stream;base64," + data.toString("base64"),
    });
    assert.equal(model.children[0].geometry.attributes.position.count, 3);
  }
});
import { daylight, clockLabel } from "../src/daylight.js";
test("solar and lunar light meet continuously at midnight", () => {
  const midnight = daylight(0),
    noon = daylight(12);
  assert.equal(midnight.power, 0);
  assert.ok(midnight.moonPower > 0.3 && noon.power > 3 && noon.moonPower === 0);
  assert.ok(midnight.moon.distanceTo(daylight(24).moon) < 1e-6);
  assert.equal(clockLabel(17.65), "17:39");
  assert.equal(clockLabel(24), "00:00");
  for (let t = 0; t < 24; t += 0.1) {
    const state = daylight(t);
    assert.ok(
      state.power >= 0 &&
        state.moonPower >= 0 &&
        state.horizon.toArray().every(Number.isFinite),
    );
  }
});
