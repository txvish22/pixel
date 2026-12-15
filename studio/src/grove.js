import * as T from "three";
import { broadleaf, bracken } from "./botany.js";
import { random, trail } from "./terrain.js";

function litter() {
  const rnd = random(121);
  const geometry = new T.BufferGeometry(),
    coords = [],
    colors = [];
  const palette = [0x835031, 0xb17b37, 0x654632, 0x524529, 0x9e8c49, 0x523520];
  for (let j = 0; j < 18; j++) {
    const angle = rnd() * 6.28,
      c = new T.Color(palette[Math.floor(rnd() * palette.length)]);
    const x = rnd() - 0.5,
      z = rnd() - 0.5,
      y = 0.016 + rnd() * 0.018,
      r = 0.036 + rnd() * 0.066;
    const point = (a, b, h) => [
      x + r * (a * Math.cos(angle) - b * Math.sin(angle)),
      y + h,
      z + r * (a * Math.sin(angle) + b * Math.cos(angle)),
    ];
    for (const side of [-1, 1]) {
      const edge = point(0.1, side * 0.48, 0.004 + rnd() * 0.025);
      coords.push(...point(-1, 0, 0), ...edge, ...point(0.95, 0, 0.006));
      for (const l of [0.5, 1.1, 0.84])
        colors.push(...c.clone().multiplyScalar(l));
    }
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new T.Group().add(
    new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 1,
      }),
    ),
  );
}

export function grove(height, seed, time, quality) {
  const rnd = random(seed + 918),
    group = new T.Group();
  const eco = quality === "Eco",
    ultra = quality === "Ultra";
  const clusters = new Map();
  function place(kind, x, z, s) {
    const y = height(x, z);
    if (y < 0.45 || y > 16) return;
    const cell = [Math.floor(x / 13), Math.floor(z / 13), kind].join("/");
    if (!clusters.has(cell)) clusters.set(cell, { kind, items: [] });
    const item = new T.Object3D();
    item.position.set(x, y, z);
    if (kind === 3) {
      item.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        new T.Vector3(
          height(x - 0.3, z) - height(x + 0.3, z),
          0.6,
          height(x, z - 0.3) - height(x, z + 0.3),
        ).normalize(),
      );
    }
    item.rotateY(rnd() * 6.28);
    item.scale.setScalar(s);
    item.updateMatrix();
    clusters.get(cell).items.push(item.matrix);
  }
  const positions = [];
  for (let j = 0; j < 560; j++) {
    const x = rnd() * 84 - 42,
      z = rnd() * 67 - 4;
    if (z > 14 && Math.abs(x - trail(z)) < 2.8) continue;
    if (Math.hypot(x + 7.1, z - 11.8) < 5 || Math.hypot(x - 13, z - 6) < 5)
      continue;
    if (
      Math.hypot(x - 4, z - 26) < 4.5 ||
      positions.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 6.2)
    )
      continue;
    place(rnd() < 0.35 ? 1 : 0, x, z, 0.62 + rnd() * 0.56);
    positions.push([x, z]);
  }
  for (let i = 0; i < 470; i++) {
    const x = rnd() * 40 - 20,
      z = rnd() * 31 + 15;
    if (Math.abs(x - trail(z)) > 1.32) place(2, x, z, 0.36 + rnd() * 0.86);
  }
  if (!eco)
    for (let j = 0; j < 1350; j++)
      place(3, rnd() * 22 - 11, rnd() * 23 + 18, 0.45 + rnd() * 0.66);
  const forms = [
    [broadleaf(581, false, false, time), broadleaf(581, false, true, time)],
    [broadleaf(916, true, false, time), broadleaf(916, true, true, time)],
    [bracken()],
    [litter()],
  ];
  for (const { kind, items } of clusters.values()) {
    const lod = new T.LOD();
    for (const m of items)
      lod.position.add(new T.Vector3().setFromMatrixPosition(m));
    lod.position.divideScalar(items.length);
    group.add(lod);
    for (const [i, model] of forms[kind].entries()) {
      const batch = new T.Group();
      for (const part of model.children) {
        const mesh = new T.InstancedMesh(
          part.geometry,
          part.material,
          items.length,
        );
        for (const [idx, m] of items.entries()) {
          const local = m.clone();
          local.elements[12] -= lod.position.x;
          local.elements[13] -= lod.position.y;
          local.elements[14] -= lod.position.z;
          mesh.setMatrixAt(idx, local);
          mesh.setColorAt(idx, new T.Color().setScalar(0.71 + 0.51 * rnd()));
        }
        mesh.castShadow = kind < 3 && !i;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        batch.add(mesh);
      }
      lod.addLevel(batch, i ? (eco ? 14 : ultra ? 44 : 32) : 0, 0.09);
    }
    lod.addLevel(
      new T.Group(),
      kind < 2 ? 84 : kind === 2 ? (eco ? 16 : 30) : 18,
      0.09,
    );
  }
  return group;
}
