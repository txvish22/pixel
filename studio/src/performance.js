// Frame intervals include GPU back pressure, UI, and scheduling. They are not GPU timer queries.
export function frameMonitor(renderer, settings) {
  const { info } = renderer;
  info.autoReset = false;
  let then,
    samples = [],
    previous;
  let scale =
    settings.quality === "Eco"
      ? 0.74
      : settings.quality === "Ultra"
        ? Math.min(1.5, globalThis.devicePixelRatio || 1)
        : 1;
  return {
    begin(now, w, h) {
      info.reset();
      if (previous !== undefined && now > previous)
        samples.push(now - previous);
      previous = now;
      then ??= now;
      const width = Math.max(1, Math.round(w * scale)),
        height = Math.max(1, Math.round(h * scale));
      if (
        renderer.domElement.width !== width ||
        renderer.domElement.height !== height
      )
        renderer.setSize(width, height, false);
      return width / height;
    },
    end(now) {
      if (now - then < 1000 || !samples.length) return;
      const ms = (now - then) / samples.length;
      samples.sort((a, b) => a - b);
      const result = {
        fps: 1000 / ms,
        ms,
        p95: samples[Math.ceil(samples.length * 0.95) - 1],
        scale,
        calls: info.render.calls,
        triangles: info.render.triangles,
        textures: info.memory.textures,
        geometries: info.memory.geometries,
      };
      if (settings.quality === "Balanced")
        scale = Math.min(
          1,
          Math.max(0.65, scale + (ms > 22 ? -0.07 : ms < 17 ? 0.035 : 0)),
        );
      then = now;
      samples = [];
      return result;
    },
  };
}
