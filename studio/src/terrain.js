import * as T from "three";
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => t * t * (3 - 2 * t),
  mix = (a, b, t) => a + (b - a) * t;
export function noise(seed) {
  const r = random(seed),
    v = Float32Array.from({ length: 65536 }, () => r() * 2 - 1);
  const at = (x, y) => v[(x & 255) + ((y & 255) << 8)];
  return (x, y) => {
    let a = Math.floor(x),
      b = Math.floor(y),
      s = smooth(x - a),
      t = smooth(y - b);
    return mix(
      mix(at(a, b), at(a + 1, b), s),
      mix(at(a, b + 1), at(a + 1, b + 1), s),
      t,
    );
  };
}
export function field(seed) {
  const n = noise(seed);
  return (x, z) => {
    const u = x + 6 * n(x * 0.043, z * 0.04),
      v = z + 4 * n(x * 0.04 + 80, z * 0.056);
    const shore = Math.hypot(u * 0.94, v + 8) - 23;
    const hills = clamp((shore + 3) / 28);
    let h =
      clamp(shore * 0.27, -3, 3) +
      hills * (5 + 7 * n(x * 0.037, z * 0.04)) +
      1.1 * n(x * 0.086, z * 0.08) +
      0.38 * n(x * 0.25, z * 0.26) +
      0.1 * n(x, z);
    const dist = Math.hypot(x, z),
      ridge = smooth(clamp((dist - 41) / 62));
    let a = 21;
    for (let i = 0.019; i < 1.4; i *= 2.08) {
      h += ridge * a * (0.62 - Math.abs(n(u * i, v * i)));
      a *= 0.59;
    }
    return h + ridge * (24 + 19 * n(u * 0.023, v * 0.022));
  };
}
export function trail(z) {
  return 0.94 * Math.sin((z - 33) * 0.28) + 0.45 * Math.sin((z - 33) * 0.71);
}
export function glenHeight(seed, original) {
  const n = noise(seed + 57);
  return (x, z) => {
    const blend = 1 - T.MathUtils.smoothstep(Math.abs(x), 11, 26);
    const along =
      T.MathUtils.smoothstep(z, 12, 22) *
      (1 - T.MathUtils.smoothstep(z, 42, 56));
    const valley =
      1.77 +
      1.55 * Math.exp(-(((z - 24) / 7) ** 2)) -
      0.12 * x +
      0.48 * n(0.17 * x, 0.17 * z) +
      0.105 * n(x * 0.92, z * 0.82) +
      0.095 * Math.abs(x - trail(z));
    return T.MathUtils.lerp(original(x, z), valley, blend * along);
  };
}
export function terrain(settings) {
  const { seed, resolution: N, edits, flat } = settings,
    size = 320,
    step = size / N,
    base = settings.woodland ? glenHeight(seed, field(seed)) : field(seed);
  const g = new T.PlaneGeometry(size, size, N, N).rotateX(-Math.PI / 2);
  const p = g.attributes.position,
    colors = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  g.setAttribute("color", colors);
  const n = noise(seed + 4),
    c = new T.Color(),
    grey = new T.Color(0x716e68),
    snow = new T.Color(0xe6eef1),
    sand = new T.Color(0xb29b75);
  const splat = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  g.setAttribute("splat", splat);
  const original = Float32Array.from({ length: p.count }, (_, i) =>
    flat ? 0 : base(p.getX(i), p.getZ(i)),
  );
  const paint = new Map();
  let applied = 0;
  function rebuild(append = false) {
    if (!append || edits.length < applied) {
      for (let i = 0; i < p.count; i++) p.setY(i, original[i]);
      paint.clear();
      splat.array.fill(0);
      applied = 0;
    }
    for (; applied < edits.length; applied++) {
      const { mode, x, z, r, power, color, target, layer } = edits[applied];
      const centre = Math.round((x + 160) / step),
        row = Math.round((z + 160) / step),
        d = Math.ceil(r / step);
      const changes = [];
      for (let j = Math.max(1, row - d); j <= Math.min(N - 1, row + d); j++)
        for (
          let k = Math.max(1, centre - d);
          k <= Math.min(N - 1, centre + d);
          k++
        ) {
          const i = j * (N + 1) + k,
            w = smooth(clamp(1 - Math.hypot(p.getX(i) - x, p.getZ(i) - z) / r)),
            y = p.getY(i);
          if (!w) continue;
          if (mode === "Texture") {
            const alpha = clamp(power / 2) * w;
            for (let channel = 0; channel < 3; channel++) {
              const offset = 3 * i + channel;
              splat.array[offset] = mix(
                splat.array[offset],
                Number(channel === layer),
                alpha,
              );
            }
            continue;
          }
          if (mode === "Paint") {
            paint.set(i, [color, w]);
            continue;
          }
          const mean =
            (p.getY(i - 1) +
              p.getY(i + 1) +
              p.getY(i - N - 1) +
              p.getY(i + N + 1)) /
            4;
          changes.push([
            i,
            mode === "Flatten"
              ? mix(y, target, w)
              : mode === "Smooth"
                ? mix(y, mean, w)
                : y + w * power * (mode === "Lower" ? -1 : 1),
          ]);
        }
      for (const [i, y] of changes) p.setY(i, y);
    }
    splat.needsUpdate = true;
    p.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        z = p.getZ(i),
        h = p.getY(i),
        m = n(x * 0.24, z * 0.24),
        s = g.attributes.normal.getY(i);
      c.set(flat ? 0x868686 : 0x78783d);
      if (!flat)
        c.lerp(sand, clamp(1.5 - h + m * 0.4))
          .lerp(grey, clamp((0.85 - s) * 4 + (h - 8) * 0.05))
          .lerp(snow, clamp((h - 33 + m * 4) * 0.18 + (s - 0.75) * 4));
      if (settings.woodland && z > 13 && h < 12)
        c.lerp(new T.Color(0x725839), 0.71);
      c.multiplyScalar(1 + m * 0.19 + n(x * 1.5, z * 1.5) * 0.09);
      if (paint.has(i)) {
        let [t, w] = paint.get(i);
        c.lerp(new T.Color(t), w);
      }
      colors.setXYZ(i, c.r, c.g, c.b);
    }
    colors.needsUpdate = true;
  }
  rebuild();
  function height(x, z) {
    const a = clamp((x + 160) / step, 0, N - 0.0001),
      b = clamp((z + 160) / step, 0, N - 0.0001),
      i = Math.floor(b) * (N + 1) + Math.floor(a),
      u = a % 1,
      v = b % 1;
    return u + v <= 1
      ? p.getY(i) * (1 - u - v) + p.getY(i + 1) * u + p.getY(i + N + 1) * v
      : p.getY(i + N + 2) * (u + v - 1) +
          p.getY(i + N + 1) * (1 - u) +
          p.getY(i + 1) * (1 - v);
  }
  return { g, height, rebuild };
}
// Periodic height and gradient maps. Sample the seam from both ends for repeat filtering.
export function relief(water = false) {
  const width = 512,
    n = noise(water ? 144 : 711),
    pixels = new Uint8Array(width * width * 4);
  function sample(a, b) {
    let x = ((a + width) % width) / width,
      z = ((b + width) % width) / width;
    let h = 0,
      w = 1;
    for (let f = 8; f <= 256; f *= 2) {
      let u = x * f,
        v = z * f;
      h +=
        w *
        mix(
          mix(n(u, v), n(u - f, v), smooth(x)),
          mix(n(u, v - f), n(u - f, v - f), smooth(x)),
          smooth(z),
        );
      w *= water ? 0.53 : 0.79;
    }
    return h;
  }
  const h = Float32Array.from({ length: width * width }, (_, i) =>
    sample(i % width, i >> 9),
  );
  for (let i = 0; i < h.length; i++) {
    const x = (i & ~511) + ((i + 1) & 511),
      y = (i + width) % h.length;
    pixels.set(
      [
        255 * clamp(0.5 + (h[i] - h[x]) * 0.48),
        255 * clamp(0.5 + (h[i] - h[y]) * 0.48),
        255,
        255,
      ],
      4 * i,
    );
  }
  const map = new T.DataTexture(pixels, width, width);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(38, 38);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
