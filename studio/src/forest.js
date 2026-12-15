import { plant, surface } from "./nature.js";
import * as T from "three";
import { random } from "./terrain.js";
export function foliage(kind, detail = 1) {
  const positions = [],
    colors = [],
    rnd = random(54),
    up = new T.Vector3(0, 1, 0);
  function tri(a, b, c, tint) {
    for (const v of [a, b, c]) {
      positions.push(...v);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  const point = (r, h, a) => new T.Vector3(Math.cos(a) * r, h, Math.sin(a) * r);
  if (kind === "Pine") {
    for (let k = 0; k < 8; k++) {
      const a = point(0.14, 0, k * 0.7854),
        b = point(0.14, 0, (k + 1) * 0.7854),
        c = new T.Color(0x614439);
      tri(a, b, up.clone().multiplyScalar(6.7), c);
    }
  }
  const grass = kind === "Grass",
    branches = grass ? 46 : kind === "Pine" ? Math.floor(128 * detail) : 29;
  for (let j = 0; j < branches; j++) {
    const t = j / branches,
      a = j * 2.4 + rnd() * 0.58;
    if (grass) {
      const p = point(0.52 * rnd(), -0.04, a),
        d = point(0.022, 0, a + 1.57);
      tri(
        p.clone().sub(d),
        p.clone().add(d),
        p.clone().add(point(0.04 + 0.19 * rnd(), 0.16 + rnd() * 0.36, a)),
        new T.Color(0x9c973e).multiplyScalar(0.38 + rnd() * 0.84),
      );
      continue;
    }
    const pine = kind === "Pine",
      h = pine ? 0.95 + t * 5.94 : 0.03,
      l = pine
        ? (1.63 * (1 - t) ** 0.72 + 0.07) * (0.73 + rnd() * 0.51)
        : 0.34 + rnd() * 0.66;
    const shade = new T.Color(pine ? 0x345538 : 0x618033).multiplyScalar(
      0.5 + 0.53 * t + rnd() * 0.52,
    );
    function stem(f) {
      return point(
        l * f,
        h +
          l *
            (pine ? 0.6 * f * f - 0.77 * f : 0.3 * f + Math.sin(f * 2) * 0.42),
        a,
      );
    }
    let segments = Math.round(5 * detail);
    for (let i = 0; i < segments; i++) {
      let f = i / segments,
        b = stem(f),
        e = stem((i + 1) / segments);
      for (let side of [-1, 1]) {
        const sideTip = point(
          l * (0.49 - 0.18 * f) * (0.75 + rnd() * 0.65),
          l * (0.4 * rnd() - 0.26),
          a + 1.22 * side,
        ).add(e);
        tri(b, e, sideTip, shade.clone().multiplyScalar(0.65 + f * 0.75));
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
export function forest(height, seed, quality, time, woodland = false) {
  const group = new T.Group(),
    rnd = random(seed + 3);
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.94,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.clock = time;
    s.vertexShader =
      "uniform float clock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 transformed.x += sin(clock*1.6+instanceMatrix[3].x*.52+position.y*.47)*min(position.y*.055,.085);`,
      );
  };
  const obj = new T.Object3D();
  for (const [kind, count] of [
    ["Pine", 980],
    ["Fern", 930],
    ["Grass", 12600],
    ["Rock", 450],
  ]) {
    const rock = kind === "Rock",
      pine = kind === "Pine";
    const imported = plant(kind);
    const shape = imported
      ? null
      : rock
        ? new T.IcosahedronGeometry(1, 2)
        : foliage(kind);
    if (rock) {
      const p = shape.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = new T.Vector3().fromBufferAttribute(p, i);
        v.multiplyScalar(
          0.87 + 0.12 * Math.sin(5 * v.x + 2 * v.y) * Math.cos(4 * v.z),
        );
        p.setXYZ(i, v.x, v.y * 0.63, v.z * 0.79);
      }
      shape.computeVertexNormals();
    }
    const mat = rock
      ? new T.MeshStandardMaterial({ color: 0x81796e, roughness: 0.9 })
      : material;
    if (rock) surface(mat, "rocky_terrain_02");
    const cells = new Map();
    for (let i = 0; i < count; i++) {
      let span = kind === "Grass" ? 50 : pine ? 155 : 90,
        x = (rnd() - 0.5) * span,
        z = (rnd() - 0.5) * span + (kind === "Grass" ? 18 : 0),
        y = height(x, z),
        s = 0.54 + rnd() ** 2 * 1.17;
      if (
        y < (rock ? -0.68 : 0.63) ||
        y > (pine ? 18 : 11) ||
        (!rock && Math.abs(x) < (woodland ? 1.25 : 4) && z > 14) ||
        (pine && z > 11 && Math.abs(x) < 12)
      )
        continue;
      if (
        woodland &&
        z > 4 &&
        Math.abs(x) < 30 &&
        (pine || kind === "Fern" || (rock && Math.abs(x) < 4))
      )
        continue;
      obj.position.set(x, y - (kind === "Grass" ? 0.025 : 0.14) * s, z);
      obj.rotation.set(0, rnd() * 6.28, rock ? rnd() * 0.5 : 0);
      obj.scale.setScalar(s);
      obj.updateMatrix();
      const key = [Math.floor(x / 24), Math.floor(z / 24)].join(",");
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(obj.matrix.clone());
    }
    const simple = pine ? plant(kind, 0.5) || foliage(kind, 0.56) : null;
    for (const variant of [imported, simple])
      variant?.traverse?.((o) => {
        if (o.material?.alphaMap)
          o.material.onBeforeCompile = material.onBeforeCompile;
      });
    for (const matrices of cells.values()) {
      const lod = new T.LOD(),
        center = new T.Matrix4().elements;
      for (const m of matrices)
        for (const axis of [12, 13, 14])
          center[axis] += m.elements[axis] / matrices.length;
      lod.position.set(center[12], center[13], center[14]);
      group.add(lod);
      function batch(g, distance, mtrl = mat, target = null) {
        const mesh = new T.InstancedMesh(g, mtrl, matrices.length);
        matrices.forEach((m, i) => {
          const copy = m.clone();
          copy.elements[12] -= center[12];
          copy.elements[13] -= center[13];
          copy.elements[14] -= center[14];
          mesh.setMatrixAt(i, copy);
          mesh.setColorAt(i, new T.Color().setScalar(0.69 + rnd() * 0.57));
        });
        mesh.castShadow = kind !== "Grass" && !distance;
        mesh.receiveShadow = true;
        if (target) target.add(mesh);
        else lod.addLevel(mesh, distance);
      }
      function modelBatch(model, d) {
        const group = new T.Group();
        model.traverse((o) => {
          if (o.isMesh) batch(o.geometry, d, o.material, group);
        });
        lod.addLevel(group, d);
      }
      if (imported) modelBatch(imported, 0);
      else batch(shape, 0);
      if (pine)
        (imported ? modelBatch : batch)(simple, quality === "Eco" ? 25 : 52);
      else lod.addLevel(new T.Group(), kind === "Grass" ? 32 : 85);
    }
  }
  return group;
}
