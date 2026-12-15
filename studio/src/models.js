import { lakeside } from "./lakeside.js";
import { broadleaf, windfall, bracken } from "./botany.js";
import { plant, surface } from "./nature.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { foliage } from "./forest.js";
export const kinds = [
  "Lodge",
  "Pier",
  "Mooring",
  "Beech",
  "Aspen",
  "Windfall",
  "Bracken",
  "Pine",
  "Fern",
  "Grass",
  "Rock",
  "Palm",
  "Planter",
  "Arch",
  "Column",
  "Wall",
  "Obelisk",
  "Crate",
  "Relic",
  "Pavilion",
  "Sofa",
  "Table",
  "Vase",
  "Pendant",
  "Tower",
  "Avenue",
  "Lamp",
  "Coupe",
];
const steel = 0x31363a,
  stone = 0xb1a18d,
  wood = 0x98613f,
  linen = 0xe7dbbf,
  gold = 0xd49a46,
  glass = 0x517182,
  glow = 0xffeac0;
export function generate(kind, time) {
  if (kind === "Beech" || kind === "Aspen")
    return broadleaf(
      kind === "Beech" ? 513 : 369,
      kind === "Aspen",
      false,
      time,
    );
  if (kind === "Windfall") return windfall();
  if (kind === "Bracken") return bracken();
  const imported = plant(kind, kind === "Grass" ? 2 : 1);
  if (imported) return imported;
  const group = new T.Group(),
    batches = new Map();
  function add(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    if (!batches.has(col)) batches.set(col, []);
    batches.get(col).push(g.index ? g.toNonIndexed() : g);
  }
  const block = (w, h, d, x, y, z, c, r = 0, a = 0) =>
    add(
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
      0,
      a,
    );
  const tube = (a, b, h, x, y, z, c, angle = 0) =>
    add(new T.CylinderGeometry(a, b, h, 24), c, x, y, z, 0, 0, angle);
  const blade = (type, x = 0, y = 0, z = 0, s = 1) =>
    add(foliage(type).scale(s, s, s), "leaf", x, y, z);
  switch (kind) {
    case "Lodge":
    case "Pier":
    case "Mooring":
      lakeside(kind, { add, block, tube, steel, wood, glow });
      break;
    case "Fern":
    case "Pine":
    case "Grass":
      blade(kind);
      break;
    case "Palm":
      tube(0.11, 0.21, 4, 0, 2, 0, wood);
      for (let j = 0; j < 14; j++) {
        const a = j * 2.4,
          h = 0.5 + Math.sin(j) * 0.35;
        for (let i = 0; i < 10; i++) {
          const t = i * 0.1,
            f = (t + 0.08) * 1.8;
          add(
            new T.SphereGeometry(0.13, 7, 5).scale(
              1.1,
              0.17,
              2.8 * (1 - t * 0.7),
            ),
            "palm",
            Math.sin(a) * f,
            4 + h * Math.sin(t * 3) - t * t * 0.55,
            Math.cos(a) * f,
            -0.7 + t * 1.6,
            a,
          );
        }
      }
      break;
    case "Rock": {
      const g = new T.IcosahedronGeometry(1, 4),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = new T.Vector3().fromBufferAttribute(p, i);
        v.multiplyScalar(
          0.91 +
            0.1 * Math.sin(v.x * 4 + v.y * 2) * Math.cos(v.z * 5) +
            0.035 * Math.cos(v.y * 19 + v.x * 9),
        );
        p.setXYZ(i, v.x, v.y * 0.75, v.z * 0.84);
      }
      g.computeVertexNormals();
      add(g, 0x756f68, 0, 0.31, 0);
      break;
    }
    case "Planter":
      tube(0.49, 0.36, 0.69, 0, 0.345, 0, stone);
      tube(0.44, 0.44, 0.04, 0, 0.69, 0, 0x2c201d);
      blade("Fern", 0, 0.71, 0, 1.25);
      break;
    case "Arch":
      for (let s of [-1, 1])
        for (let i = 0; i < 5; i++)
          block(0.6, 0.48, 0.77, s * 1.5, 0.24 + i * 0.49, 0, stone, 0.027);
      for (let i = 0; i < 17; i++) {
        const a = (Math.PI * (i + 0.5)) / 17;
        add(
          new RoundedBoxGeometry(0.266, 0.6, 0.78, 1, 0.023),
          stone,
          1.5 * Math.cos(a),
          2.45 + 1.5 * Math.sin(a),
          0,
          0,
          0,
          a - Math.PI / 2,
        );
      }
      break;
    case "Wall":
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 6 - Math.floor(j / 2); i++)
          block(
            0.71,
            0.34,
            0.58,
            (i - 2.4) * 0.73 + (j % 2) * 0.32,
            j * 0.36 + 0.17,
            0,
            stone,
            0.032,
          );
      break;
    case "Column":
      for (let i = 0; i < 6; i++)
        tube(0.39, 0.415, 0.46, 0, 0.24 + i * 0.47, 0, stone);
      for (let y of [0.1, 2.86]) block(1, 0.2, 1, 0, y, 0, stone, 0.03);
      break;
    case "Obelisk":
      add(
        new T.CylinderGeometry(0.28, 0.63, 3.4, 4).rotateY(0.785),
        stone,
        0,
        1.7,
        0,
      );
      add(new T.ConeGeometry(0.28, 0.56, 4).rotateY(0.785), gold, 0, 3.68, 0);
      break;
    case "Relic":
      add(new T.TorusGeometry(0.4, 0.07, 12, 48), gold, 0, 1, 0);
      add(new T.OctahedronGeometry(0.22), glow, 0, 1, 0);
      break;
    case "Crate":
      for (let i = 0; i < 7; i++)
        block(1, 0.132, 1, 0, i * 0.14 + 0.07, 0, wood, 0.012);
      for (let x of [-0.46, 0.46])
        for (let z of [-0.46, 0.46])
          block(0.13, 1, 0.13, x, 0.5, z, steel, 0.01);
      break;
    case "Sofa":
      block(3, 0.23, 1.1, 0, 0.28, 0, wood, 0.075);
      for (let i = -1; i <= 1; i++) {
        block(0.968, 0.28, 1, i, 0.51, 0.04, linen, 0.126);
        add(
          new RoundedBoxGeometry(0.972, 0.74, 0.32, 4, 0.14),
          linen,
          i,
          0.81,
          -0.4,
          -0.16,
        );
      }
      for (let s of [-1, 1]) {
        block(0.22, 0.55, 1.14, 1.58 * s, 0.61, 0, linen, 0.1);
        for (let z of [-0.38, 0.38])
          tube(0.04, 0.028, 0.19, 1.35 * s, 0.09, z, steel);
      }
      break;
    case "Table":
      tube(0.84, 0.84, 0.07, 0, 0.4, 0, wood);
      tube(0.22, 0.41, 0.38, 0, 0.19, 0, steel);
      break;
    case "Vase":
      add(
        new T.LatheGeometry(
          [
            [0, 0],
            [0.11, 0],
            [0.17, 0.09],
            [0.18, 0.19],
            [0.13, 0.29],
            [0.07, 0.33],
            [0.06, 0.46],
            [0.042, 0.46],
            [0.04, 0.31],
          ].map(([x, y]) => new T.Vector2(x, y)),
          48,
        ),
        0xbd6d48,
      );
      break;
    case "Pendant":
      tube(0.012, 0.012, 1.3, 0, 0.74, 0, steel);
      add(new T.SphereGeometry(0.32, 24, 18, 0, Math.PI * 2, 0, 1.55), gold);
      add(new T.SphereGeometry(0.16, 20, 12), glow);
      break;
    case "Pavilion":
      for (let i = 0; i < 30; i++)
        block(
          0.395,
          0.14,
          11,
          (i - 14.5) * 0.4,
          0.07,
          0,
          i % 3 === 0 ? 0xa67c5b : 0xbb9273,
        );
      block(12, 0.25, 11, 0, 4, 0, linen);
      block(12, 4, 0.24, 0, 2, -5.4, linen);
      block(0.2, 4, 11, 5.9, 2, 0, stone);
      for (let j = 0; j < 39; j++)
        block(0.099, 3.9, 0.2, -4.9 + j * 0.156, 2, -5.19, wood);
      for (let i = 0; i < 6; i++) {
        block(0.1, 4, 0.11, -5.8, 2, -5 + i * 2, steel);
        if (i < 5) block(0.035, 3.85, 1.93, -5.82, 2, -4 + i * 2, glass);
      }
      block(3.6, 2.3, 0.06, 3, 2.1, -5.17, 0x243d42);
      add(new T.CircleGeometry(0.82, 48), gold, 3.42, 2.27, -5.12);
      block(5.15, 0.03, 3.9, -1, 0.16, -0.28, 0xbab1a0, 0.01);
      break;
    case "Tower":
      block(12, 25, 14, 0, 12.5, 0, 0x202c35);
      for (let i = 0; i < 10; i++) {
        const y = i * 2.5;
        block(12.4, 0.26, 14.35, 0, y + 0.15, 0, stone);
        for (let j = 0; j < 8; j++)
          block(
            1.42,
            2.09,
            0.13,
            (j - 3.5) * 1.49,
            y + 1.35,
            7.015,
            (i * 3 + j * 7) % 13 < 2 ? 0xb09464 : glass,
          );
      }
      for (let j = 0; j <= 8; j++)
        block(0.09, 25, 0.44, (j - 4) * 1.49, 12.5, 7.16, steel);
      block(11, 0.22, 2.3, 0, 2.56, 7.5, wood);
      block(6, 1.7, 8, 1, 25.74, 0, steel);
      break;
    case "Avenue":
      block(10, 0.05, 16, 0, 0.025, 0, 0x373a3f);
      for (let s of [-1, 1]) {
        for (let j = 0; j < 8; j++)
          block(2.98, 0.17, 1.985, s * 6.5, 0.085, j * 2 - 7, 0xaaa599, 0.014);
        block(0.09, 0.008, 16, s * 4.57, 0.054, 0, linen);
        for (let j = 0; j < 4; j++)
          block(0.069, 0.012, 2, s * 0.14, 0.056, j * 4 - 6, gold);
      }
      break;
    case "Lamp":
      tube(0.05, 0.1, 5, 0, 2.5, 0, steel);
      tube(0.15, 0.18, 0.6, 0, 0.3, 0, steel);
      block(0.22, 0.14, 1.8, 0, 5, -0.8, steel, 0.06);
      block(0.19, 0.067, 0.64, 0, 4.92, -1.35, glow);
      break;
    case "Coupe":
      block(1.91, 0.72, 4.36, 0, 0.64, 0, 0xb64d37, 0.31);
      block(1.7, 0.74, 2.41, 0, 1.03, 0.03, glass, 0.36);
      block(1.44, 0.09, 1.7, 0, 1.39, 0.02, 0xb64d37, 0.04);
      for (let s of [-1, 1]) {
        for (let z of [-1.37, 1.37]) {
          tube(0.37, 0.37, 0.235, 0.89 * s, 0.38, z, 0x141515, 1.571);
          tube(0.232, 0.232, 0.247, 0.9 * s, 0.38, z, 0x919591, 1.571);
        }
        block(0.46, 0.12, 0.08, s * 0.55, 0.72, -2.15, glow, 0.039);
        block(0.53, 0.15, 0.08, s * 0.56, 0.72, 2.15, 0xe34123, 0.038);
        block(0.05, 0.55, 0.115, 0.815 * s, 1.07, 0, steel);
      }
      break;
  }
  for (const [c, parts] of batches) {
    const g = mergeGeometries(parts);
    const m = new T.MeshStandardMaterial({
      color: c === "leaf" ? 0xffffff : c === "palm" ? 0x537b28 : c,
      side: T.DoubleSide,
      vertexColors: c === "leaf",
      roughness:
        c === glass ? 0.09 : c === gold ? 0.24 : c === steel ? 0.37 : 0.77,
      metalness:
        c === gold ? 0.82 : c === steel ? 0.68 : c === glass ? 0.47 : 0.02,
      transparent: c === glass && kind === "Pavilion",
      opacity: 0.27,
      emissive: c === glow ? (kind === "Lodge" ? 0xff9a42 : glow) : 0,
      emissiveIntensity: kind === "Lodge" ? 0.52 : 1,
    });
    if (c === wood || c === 0xbb9273 || c === 0xa67c5b)
      surface(m, "brown_planks_03");
    if (kind === "Rock" || kind === "Arch" || kind === "Column")
      surface(m, "rocky_terrain_02");
    if (!m.transparent) m.opacity = 1;
    group.add(new T.Mesh(g, m));
  }
  return group;
}
