import { fresh } from "./project.js";
import { field } from "./terrain.js";
export const templates = [
  "Silvermere",
  "Meridian Ave",
  "Courtyard House",
  "Last Light",
  "Blank",
];
export const entity = (kind, pos = [0, 0, 0], yaw = 0, size = 1) => ({
  id: crypto.randomUUID(),
  name: kind,
  kind,
  pos,
  rot: [0, yaw, 0],
  scale: [size, size, size],
  parent: null,
});
export function template(name) {
  const p = fresh();
  p.name = name;
  const put = (k, x, y, z, a = 0, s = 1) => {
    const object = entity(k, [x, y, z], a, s);
    p.objects.push(object);
    return object;
  };
  if (name === "Silvermere" || name === "Last Light") {
    const ground = field(p.seed);
    if (name === "Last Light") {
      p.hour = 17.7;
      p.fog = 0.013;
      p.exposure = 1.28;
      p.eye = [-2, 6.4, 27];
      p.aim = [11, 6, -12];
    }
    for (let [k, x, z, a, s] of [
      ["Pine", -7, 21, 0, 1.2],
      ["Rock", -4, 20, 18, 1.6],
      ["Fern", -3, 20, 25, 1],
      ["Rock", 9, 19, 35, 1],
      ["Pine", 12, 19, 0, 1.5],
      ["Fern", 7, 22, 20, 1],
    ])
      put(k, x, ground(x, z) - 0.17, z, a, s);
    if (name === "Last Light") {
      put("Arch", 1, ground(1, 20) - 0.5, 20, 10, 1.4);
      put("Relic", 1, ground(1, 20), 20);
    }
    return p;
  }
  p.flat = true;
  p.resolution = 160;
  p.eye = [6, 4, 9];
  p.aim = [0, 1, 0];
  if (name === "Meridian Ave") {
    p.eye = [3.8, 2.1, 10];
    p.aim = [-1, 4, -7];
    p.fov = 66;
    p.fog = 0.012;
    p.hour = 15;
    for (let j = -4; j <= 1; j++) {
      let z = j * 16;
      put("Avenue", 0, 0, z);
      for (let side of [-1, 1]) {
        const tower = put("Tower", side * 14, 0, z, side === 1 ? -90 : 90);
        tower.scale[1] = 0.65 + Math.abs(Math.sin(j * 8 + side)) * 0.85;
        put("Lamp", side * 5.2, 0.17, z - 3, side * 90);
        put("Planter", side * 6.5, 0.17, z + 1, 0, 1.45);
        put("Coupe", side * 2, 0.05, z + side * 3, side === 1 ? 180 : 0).tint =
          side === 1 ? "#b85731" : "#a4bacc";
      }
    }
  } else if (name === "Courtyard House") {
    p.eye = [4.9, 2.05, 4.7];
    p.aim = [-0.7, 1, -0.8];
    p.fov = 64;
    p.hour = 10.8;
    p.exposure = 1.37;
    put("Pavilion", 0, 0, 0);
    put("Sofa", -1, 0.14, -2, 0, 1.24);
    put("Table", -0.6, 0.15, 0.12, 0, 1.22);
    put("Sofa", -3.5, 0.14, 0.1, 90, 0.84);
    put("Planter", 2.2, 0.14, -2.8, 0, 1.8);
    put("Vase", -0.94, 0.67, 0.14);
    put("Pendant", -0.55, 2.45, 0, 0, 1.24);
    for (let i = -3; i <= 3; i++) {
      put("Pine", i * 3, 0, -9, 0, 1 + 0.38 * Math.cos(i * 3));
      put("Fern", -7, 0, i * 2, 0, 2.5);
    }
  }
  return p;
}
export function classic(text) {
  const tokens = text.trim().split(/\s+/);
  if (tokens.shift() !== "PIXEL_SCENE" || tokens.shift() !== "1")
    throw Error("Unknown scene");
  const p = template("Blank");
  p.name = "Classic import";
  p.seed = +tokens.shift();
  const count = +tokens.shift();
  if (
    !Number.isInteger(p.seed) ||
    count < 0 ||
    count > 256 ||
    !Number.isInteger(count) ||
    tokens.length !== count * 6
  )
    throw Error("Invalid scene header");
  for (let i = 0; i < count; i++) {
    const [type, x, z, y, a, s] = tokens.splice(0, 6).map(Number);
    const k = [
      "Palm",
      "Arch",
      "Column",
      "Rock",
      "Relic",
      "Fern",
      "Wall",
      "Obelisk",
      "Crate",
    ][type];
    if (!k || ![x, z, y, a, s].every(Number.isFinite) || s < 0.1 || s > 6)
      throw Error("Invalid Classic object");
    p.objects.push(entity(k, [x, y, z], a, s));
  }
  return p;
}
