import * as T from "three";

// Three reads the green channel of alphaMap. Encode only that channel as
// a BC1 block with 6-bit endpoints and four possible coverage values.
export function maskLevels(coverage, width, height) {
  const levels = [];
  while (true) {
    const data = new Uint8Array(
      8 * Math.ceil(width / 4) * Math.ceil(height / 4),
    );
    const bytes = new DataView(data.buffer),
      block = new Uint8Array(16);
    let offset = 0;
    for (let y = 0; y < height; y += 4)
      for (let x = 0; x < width; x += 4) {
        let low = 255,
          high = 0;
        for (let i = 0; i < 16; i++) {
          const v =
            coverage[
              Math.min(y + (i >> 2), height - 1) * width +
                Math.min(x + (i & 3), width - 1)
            ];
          block[i] = v;
          low = Math.min(low, v);
          high = Math.max(high, v);
        }
        const max = Math.round((high * 63) / 255),
          min = Math.round((low * 63) / 255);
        bytes.setUint16(offset, max << 5, true);
        bytes.setUint16(offset + 2, min << 5, true);
        let bits = 0;
        if (max !== min)
          for (let i = 0; i < 16; i++) {
            const step = Math.round((3 * (block[i] - low)) / (high - low));
            bits |= (step === 0 ? 1 : step === 3 ? 0 : 4 - step) << (i * 2);
          }
        bytes.setUint32(offset + 4, bits, true);
        offset += 8;
      }
    levels.push({ data, width, height });
    if (width === 1 && height === 1) return levels;
    const w = Math.max(1, width >> 1),
      h = Math.max(1, height >> 1),
      next = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = 2 * y * width + 2 * x,
          b = a + Number(width > 1),
          c = height > 1 ? width : 0;
        next[y * w + x] =
          (coverage[a] + coverage[b] + coverage[a + c] + coverage[b + c] + 2) >>
          2;
      }
    coverage = next;
    width = w;
    height = h;
  }
}

export function compressMask(renderer, source, flipY) {
  if (!renderer?.extensions.has("WEBGL_compressed_texture_s3tc")) return source;
  const { width, height } = source.image;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return source;
  if (flipY) {
    ctx.translate(0, height);
    ctx.scale(1, -1);
  }
  ctx.drawImage(source.image, 0, 0);
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4 + 1];
  const texture = new T.CompressedTexture(
    maskLevels(mask, width, height),
    width,
    height,
    T.RGB_S3TC_DXT1_Format,
  );
  texture.needsUpdate = true;
  source.dispose();
  return texture;
}
