import { compile } from "./logic.js";
import { weatherTypes } from "./weather.js";
const grading = {
  shafts: 0.12,
  bloom: 0.16,
  occlusion: 0.7,
  saturation: 1.02,
  warmth: 0.08,
};
export function fresh() {
  return {
    format: 1,
    ...grading,
    gravity: 15,
    controller: "First person",
    layout: "WASD",
    name: "Silvermere",
    seed: 1973,
    resolution: 320,
    hour: 15.8,
    cycle: false,
    weather: "Clear",
    exposure: 1.03,
    fog: 0.0061,
    speed: 12,
    fov: 57,
    quality: "Balanced",
    edits: [],
    objects: [],
    assets: {},
  };
}
export function decode(text) {
  const p = JSON.parse(text);
  if (
    p?.format !== 1 ||
    typeof p.name !== "string" ||
    ![160, 320, 480].includes(p.resolution) ||
    !["Balanced", "Ultra", "Eco"].includes(p.quality) ||
    !Array.isArray(p.objects) ||
    !Array.isArray(p.edits) ||
    p.edits.length > 5000
  )
    throw Error("Unsupported Pixel project");
  for (const k of ["seed", "hour", "exposure", "fog", "speed", "fov"])
    if (!Number.isFinite(p[k])) throw Error("Invalid " + k);
  for (const e of p.edits)
    if (
      ![e.x, e.z, e.r, e.power, e.target].every(Number.isFinite) ||
      !["Raise", "Lower", "Paint", "Flatten", "Smooth", "Texture"].includes(
        e.mode,
      ) ||
      (e.mode === "Texture" && (p.flat || ![0, 1, 2, 3].includes(e.layer))) ||
      e.r > 32 ||
      e.r < 1
    )
      throw Error("Invalid brush");
  for (const [k, value] of Object.entries(grading)) {
    p[k] ??= value;
    if (
      !Number.isFinite(p[k]) ||
      p[k] < (k === "warmth" ? -1 : 0) ||
      p[k] > (k === "saturation" ? 2 : 1)
    )
      throw Error("Invalid " + k);
  }
  if (
    p.startPitch !== undefined &&
    (!Number.isFinite(p.startPitch) || Math.abs(p.startPitch) > 1.4)
  )
    throw Error("Invalid starting view");
  for (const v of [p.eye, p.aim])
    if (
      v !== undefined &&
      (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite))
    )
      throw Error("Invalid camera");
  p.weather ??= "Clear";
  if (!weatherTypes.includes(p.weather)) throw Error("Invalid weather");
  p.gravity ??= 15;
  p.controller ??= "First person";
  p.layout ??= "WASD";
  if (!Number.isFinite(p.gravity) || p.gravity < 1 || p.gravity > 80)
    throw Error("Invalid gravity");
  p.assets ??= {};
  const ids = new Map();
  for (const e of p.objects) {
    if (
      typeof e.id !== "string" ||
      ids.has(e.id) ||
      typeof e.name !== "string" ||
      typeof e.kind !== "string" ||
      ![e.pos, e.rot, e.scale].every(
        (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite),
      )
    )
      throw Error("Invalid scene object");
    if (
      e.physics &&
      ![
        e.physics.friction,
        e.physics.mass,
        e.physics.bounce,
        e.physics.damping,
      ].every(Number.isFinite)
    )
      throw Error("Invalid physics component");
    if (e.script !== undefined) compile(e.script);
    if (
      e.clip &&
      (!Number.isInteger(e.clip.index) ||
        e.clip.index < 0 ||
        !["Loop", "Once", "Ping pong"].includes(e.clip.mode) ||
        !Number.isFinite(e.clip.speed) ||
        e.clip.speed < 0.1 ||
        e.clip.speed > 4)
    )
      throw Error("Invalid animation clip");
    if (e.radius !== undefined && (!Number.isFinite(e.radius) || e.radius <= 0))
      throw Error("Invalid trigger radius");
    ids.set(e.id, e.parent);
    if (e.kind === "Model" && !p.assets[e.asset]?.data?.startsWith("data:"))
      throw Error("Missing model");
  }
  for (let id of ids.keys()) {
    let seen = new Set();
    while (id != null) {
      if (seen.has(id) || !ids.has(id) || seen.size > 100)
        throw Error("Invalid hierarchy");
      seen.add(id);
      id = ids.get(id);
    }
  }
  return p;
}
