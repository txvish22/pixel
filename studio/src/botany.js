import * as T from "three";
import { random } from "./terrain.js";
import { barkMaps } from "./nature.js";

const vec = (...a) => new T.Vector3(...a),
  tau = 2 * Math.PI;
const radial = (angle, r, y) =>
  vec(Math.cos(angle) * r, y, Math.sin(angle) * r);
function meshData() {
  const positions = [],
    colors = [],
    uv = [],
    indices = [];
  return {
    vertex(v, u, t, c) {
      colors.push(c.r, c.g, c.b);
      uv.push(u, t);
      return positions.push(...v) / 3 - 1;
    },
    strip(a, b, c, d) {
      indices.push(a, b, c);
      if (d !== c) indices.push(b, d, c);
    },
    geometry() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    },
  };
}

// Parallel-transport the radial basis down a tapered, irregular branch.
// The V coordinate follows path length, keeping bark detail on curved trunks.
function limb(data, points, radii, sides, tint, seed) {
  let right = vec(1, 0, 0),
    length = 0;
  for (let j = 0; j < points.length; j++) {
    const point = points[j],
      prev = points[Math.max(j - 1, 0)];
    const direction = points[Math.min(j + 1, points.length - 1)]
      .clone()
      .sub(prev)
      .normalize();
    if (Math.abs(direction.dot(right)) > 0.99) right = vec(0, 0, 1);
    const forward = direction.clone().cross(right).normalize();
    right = forward.clone().cross(direction);
    length += point.distanceTo(prev);
    for (let i = 0; i <= sides; i++) {
      const a = (i * tau) / sides;
      const r =
        radii[j] *
        (1 +
          0.074 * Math.sin(5 * a + seed + 0.18 * j) +
          0.043 * Math.cos(9 * a - 0.23 * j));
      const v = point
        .clone()
        .addScaledVector(right, Math.cos(a) * r)
        .addScaledVector(forward, Math.sin(a) * r);
      const id = data.vertex(
        v,
        i / sides,
        length * 0.39,
        tint.clone().multiplyScalar(0.93 + 0.08 * Math.sin(a * 7 + j)),
      );
      if (j && i) data.strip(id - sides - 2, id - sides - 1, id - 1, id);
    }
  }
}

let leaves;
function leafMap() {
  if (leaves || typeof document === "undefined") return leaves ?? null;
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d"),
    rnd = random(3511);
  canvas.width = canvas.height = 512;
  function sprig(x, y, a, len, depth) {
    const X = x + Math.cos(a) * len,
      Y = y + Math.sin(a) * len;
    ctx.strokeStyle = "#615539";
    ctx.lineWidth = depth * 1.2 + 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(X, Y);
    ctx.stroke();
    for (let k = 1; k <= 5; k++) {
      const f = k / 5,
        sign = (k % 2) * 2 - 1,
        angle = a + sign * (0.48 + rnd() * 0.71);
      const xx = x + f * (X - x),
        yy = y + f * (Y - y);
      if (depth > 0) {
        sprig(xx, yy, angle, len * (0.32 + 0.18 * rnd()), depth - 1);
        continue;
      }
      ctx.save();
      ctx.translate(xx, yy);
      ctx.rotate(angle);
      const w = 20 + 24 * rnd(),
        h = w * (0.26 + 0.14 * rnd());
      const gradient = ctx.createLinearGradient(0, -h, 0, h);
      const lum = 38 + 28 * rnd(),
        hue = 62 + 35 * rnd();
      for (const [t, delta] of [
        [0, -7],
        [0.48, 5],
        [0.52, -9],
        [1, 2],
      ])
        gradient.addColorStop(t, "hsl(" + hue + ",44%," + (lum + delta) + "%)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(w * 0.15, -h * 1.4, w * 0.75, -h, w, 0);
      ctx.bezierCurveTo(w * 0.6, h, w * 0.2, h * 1.4, 0, 0);
      ctx.fill();
      ctx.strokeStyle = "#eedc9999";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.9, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  for (let i = -1; i <= 1; i++)
    sprig(256, 492, -Math.PI / 2 + i * 0.48, 260 + rnd() * 45, 2);
  leaves = new T.CanvasTexture(canvas);
  leaves.colorSpace = T.SRGBColorSpace;
  leaves.anisotropy = 4;
  leaves.userData.shared = true;
  return leaves;
}

function canopyMaterial(time) {
  const mat = new T.MeshStandardMaterial({
    map: leafMap(),
    alphaTest: 0.41,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.82,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.gustTime = time;
    shader.vertexShader =
      "uniform float gustTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       float phase=position.x*.98+position.z*.65+position.y*.89;
       #ifdef USE_INSTANCING
        phase+=instanceMatrix[3].x*.86+instanceMatrix[3].z*.36;
       #endif
       transformed.xz+=vec2(.058,.027)*uv.y*(sin(gustTime*1.8+phase)+.37*sin(gustTime*3.4+phase*3.));`,
      );
    // Translucent leaf backs receive a fraction of the diffuse light crossing
    // their thin surface. Reuse the renderer's actual shadowed incident light.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_physical_pars_fragment>",
      T.ShaderChunk.lights_physical_pars_fragment.replace(
        "saturate( dot( geometryNormal, directLight.direction ) )",
        "(.17+.83*abs(dot(geometryNormal,directLight.direction)))",
      ),
    );
  };
  return mat;
}
export function broadleaf(seed, silver, low, time = { value: 0 }) {
  const rnd = random(seed),
    wood = meshData(),
    crown = meshData();
  const trunk = [],
    radii = [],
    lean = radial(rnd() * tau, 0.8 + rnd() * 0.85, 0),
    height = 12 + rnd() * 3;
  const tint = new T.Color(silver ? 0xc3c1ac : 0xede3cb);
  const rows = low ? 6 : 14;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    trunk.push(
      lean
        .clone()
        .multiplyScalar(t * t)
        .add(
          vec(
            0.18 * Math.sin(t * 8),
            height * t - 0.37,
            0.12 * Math.sin(t * 11),
          ),
        ),
    );
    radii.push(
      (silver ? 0.31 : 0.44) *
        (1 - t * 0.95) ** 0.69 *
        (1 + 0.73 * Math.exp(-t * 32)),
    );
  }
  limb(wood, trunk, radii, low ? 7 : 19, tint, seed);
  if (!low)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + rnd() * 0.5;
      limb(
        wood,
        [
          vec(0, 0.83, 0),
          radial(a, 0.49, 0.17),
          radial(a + 0.2, 0.83, 0.025),
          radial(a, 1.66, -0.23),
        ],
        [0.21, 0.2, 0.1, 0.015],
        7,
        tint,
        seed + i,
      );
    }
  for (let j = 0; j < 15; j++) {
    const t = j / 15,
      angle = j * 2.39996 + rnd() * 0.49;
    const start = trunk[Math.round(rows * (0.34 + t * 0.63))];
    const l = (2.7 + rnd() * 1.9) * (1 - 0.45 * t);
    const mid = start.clone().add(radial(angle, l * 0.45, 0.23 + rnd() * 0.95));
    const end = mid
      .clone()
      .add(radial(angle + 0.35 * rnd(), l * 0.55, 0.45 + rnd() * 1.25));
    limb(
      wood,
      [start, mid, end],
      [0.133 - 0.07 * t, 0.083 - 0.04 * t, 0.018],
      low ? 4 : 8,
      tint,
      j,
    );
    for (let k = 0; k < (low ? 2 : 5); k++) {
      const a = angle + k * 2.4,
        origin = mid.clone().lerp(end, rnd());
      const tip = origin.clone().add(radial(a, 0.8 + rnd(), rnd() * 1.2));
      if (!low) limb(wood, [origin, tip], [0.034, 0.007], 5, tint, k);
      for (let h = 0; h < (low ? 2 : 3); h++) {
        const bearing = a + h * 2.4;
        const size = (low ? 1.87 : 1.22) * (0.74 + rnd() * 0.54);
        const across = radial(
          bearing + 1.571,
          0.49 * size,
          (rnd() - 0.5) * 0.58,
        );
        const out = radial(bearing, size * 0.86, size * (rnd() - 0.41));
        const c = new T.Color(0x849348)
          .lerp(new T.Color(0xc7c987), rnd())
          .multiplyScalar(0.52 + t * 0.46 + rnd() * 0.41);
        const b = crown.vertex(tip.clone().sub(across), 0, 0, c);
        crown.vertex(tip.clone().add(across), 1, 0, c);
        crown.vertex(tip.clone().sub(across).add(out), 0, 1, c);
        crown.vertex(tip.clone().add(across).add(out), 1, 1, c);
        crown.strip(b, b + 1, b + 2, b + 3);
      }
    }
  }
  const group = new T.Group();
  group.add(
    new T.Mesh(wood.geometry(), barkMaps(silver)),
    new T.Mesh(crown.geometry(), canopyMaterial(time)),
  );
  return group;
}

export function windfall() {
  const data = meshData(),
    rnd = random(753),
    points = [],
    radii = [];
  const c = new T.Color(0xbcb589);
  for (let i = 0; i <= 18; i++) {
    const x = i / 3 - 3;
    points.push(
      vec(
        x,
        0.33 + 0.08 * Math.sin(x * 1.6) + 0.07 * Math.cos(x * 2.7),
        0.16 * Math.sin(x * 1.46),
      ),
    );
    radii.push(0.34 - i * 0.007 + rnd() * 0.028);
  }
  limb(data, points, radii, 22, c, 5);
  for (let i = 0; i < 8; i++) {
    const a = points[1 + i * 2];
    limb(
      data,
      [
        a,
        a.clone().add(vec(0.21, 0.38, 0.21)),
        a.clone().add(vec(0.48, 0.35 + rnd() * 0.51, rnd())),
      ],
      [0.14, 0.068, 0.028],
      8,
      c,
      i,
    );
  }
  const root = new T.Group();
  root.add(new T.Mesh(data.geometry(), barkMaps(false)));
  for (const index of [0, 18]) {
    const g = new T.CircleGeometry(radii[index] * 1.02, 22).rotateY(
      ((index === 0 ? -1 : 1) * Math.PI) / 2,
    );
    const cap = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color: 0x987049,
        roughness: 0.94,
        side: T.DoubleSide,
      }),
    );
    cap.position.copy(points[index]);
    root.add(cap);
  }
  return root;
}

// Each frond is assembled from pairs of tapered, arched pinnae.
export function bracken(seed = 68) {
  const data = meshData(),
    rnd = random(seed);
  for (let j = 0; j < 14; j++) {
    const angle = j * 2.4,
      size = 0.58 + rnd() * 0.64;
    const green = new T.Color(0x294522).lerp(
      new T.Color(0x849331),
      rnd() * 0.77,
    );
    const pos = (t) =>
      radial(angle, t * size, (1.75 * t - 1.38 * t * t) * size + 0.04);
    for (let i = 0; i < 17; i++) {
      const t = 0.08 + i * 0.053;
      const base = pos(t),
        next = pos(t + 0.06);
      const shade = green.clone().multiplyScalar(0.42 + 0.77 * t);
      const v = data.vertex(base, 0, 0, shade);
      data.vertex(next, 1, 0, shade);
      for (const side of [-1, 1]) {
        const tip = base
          .clone()
          .add(
            radial(
              angle + side * 1.1,
              (0.185 * Math.sin(Math.PI * t) + 0.022) * size,
              0.026,
            ),
          );
        const id = data.vertex(tip, 0, 1, shade.clone().multiplyScalar(1.32));
        data.strip(v, v + 1, id, id);
      }
    }
  }
  const plant = new T.Group();
  plant.add(
    new T.Mesh(
      data.geometry(),
      new T.MeshStandardMaterial({
        roughness: 0.85,
        side: T.DoubleSide,
        vertexColors: true,
      }),
    ),
  );
  return plant;
}
