import { fresh } from "./project.js";
import { field, glenHeight, trail, random } from "./terrain.js";
export const templates = [
  "Fern Hollow",
  "Silvermere",
  "Meridian Ave",
  "Courtyard House",
  "Last Light",
  "Relic Run",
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
  if (name === "Fern Hollow") {
    Object.assign(p, {
      woodland: true,
      hour: 13.24,
      fog: 0.0064,
      shafts: 0.88,
      bloom: 0.09,
      saturation: 0.94,
      warmth: 0.13,
      exposure: 1.21,
      fov: 59,
    });
    const ground = glenHeight(p.seed, field(p.seed));
    p.eye = [0, ground(0, 34) + 1.46, 34];
    p.aim = [-0.6, ground(0, 34) + 2.38, 23];
    const spawn = put("Fern", 0, ground(0, 34), 34, 0, 0.14);
    spawn.action = "Spawn";
    spawn.name = "Trailhead";
    spawn.script =
      "start say Follow the trail to the pier and collect three rings.\nfinish say All three rings recovered. Press R to replay.\nfinish note 1047";
    p.startPitch = 0.045;
    for (const [name, z] of [
      ["Ridge", 24],
      ["Landing", 14],
      ["Jetty", 3.4],
    ]) {
      const ring = put("Relic", 0.12, z > 17 ? ground(0, z) : 0.81, z, 0, 0.84);
      ring.action = "Collect";
      ring.particles = "On";
      ring.name = name + " ring";
      ring.script =
        "collect add rings 1\ncollect if rings < 3 say Rings recovered {rings} / 3";
    }
    for (const [kind, x, z, a, size] of [
      ["Beech", -4.1, 29, 30, 1.12],
      ["Aspen", -3.4, 30, 260, 0.93],
      ["Beech", 4.3, 28.8, 25, 1.17],
      ["Aspen", 2.8, 28, 110, 0.84],
      ["Beech", -6.7, 25, 225, 0.89],
      ["Aspen", 4.65, 22, 165, 1],
      ["Windfall", -3.46, 28.6, -8, 0.85],
      ["Rock", 1.71, 31.12, 10, 1.05],
      ["Rock", -1.54, 28.34, 13, 0.75],
      ["Rock", 2.3, 30, 34, 0.34],
      ["Bracken", -2.05, 30.9, 40, 0.94],
      ["Bracken", -1.6, 30.2, 165, 0.7],
      ["Bracken", -1.8, 28, 35, 0.93],
      ["Bracken", 2.65, 29.8, 91, 0.83],
    ]) {
      const e = put(
        kind,
        x,
        ground(x, z) - (kind === "Rock" ? 0.2 : 0.03),
        z,
        a,
        size,
      );
      if (kind === "Windfall") {
        e.rot[2] = -9;
        e.physics = body("Static");
      }
      if (kind === "Rock") e.physics = body("Static");
    }
    for (const [x, y, z, a, s] of [
      [-7.1, 1.3, 11.8, 24, 0.85],
      [13, 1.42, 6, -36, 0.72],
    ]) {
      put("Lodge", x, y, z, a, s).physics = body("Static");
    }
    for (const z of [13.3, 5.3]) {
      put("Pier", 0, 0.66, z).physics = body("Static");
      for (const x of [-1.16, 1.16])
        for (const dz of [-3.72, 0, 3.72]) put("Mooring", x, 0.78, z + dz);
    }
    const rnd = random(4815);
    for (let j = 0; j < 16; j++) {
      const z = 24 + rnd() * 10,
        x = trail(z) + (j % 2 ? -1 : 1) * (1.42 + rnd() * 1.8);
      put("Grass", x, ground(x, z) - 0.04, z, rnd() * 360, 0.65 + rnd() * 0.6);
    }
    return p;
  }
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
      ["Pine", 14, 19, 0, 1.5],
      ["Fern", 7, 22, 20, 1],
    ])
      put(k, x, ground(x, z) - 0.17, z, a, s);
    if (name === "Last Light") {
      put("Arch", 1, ground(1, 20) - 0.5, 20, 10, 1.4);
      put("Relic", 1, ground(1, 20), 20).particles = "On";
    }
    return p;
  }
  p.flat = true;
  p.resolution = 160;
  p.eye = [6, 4, 9];
  p.aim = [0, 1, 0];
  if (name === "Relic Run") {
    p.eye = [5.5, 4.1, 11];
    p.aim = [0, 1.5, -4];
    p.hour = 15.4;
    p.fog = 0.013;
    put("Obelisk", 0, 0, 8, 0, 0.35).action = "Spawn";
    for (const z of [3, -5, -14]) {
      const relic = put("Relic", 0, 0, z);
      relic.action = "Collect";
      relic.particles = "On";
      put("Arch", 0, 0, z - 0.9, 0, 1.2);
      for (const s of [-1, 1]) {
        const c = put("Column", s * 3, 0, z);
        c.physics = body("Static");
        put("Fern", s * 2.7, 0, z + 1, 0, 1.3);
      }
    }
    for (let i = 0; i < 22; i++)
      for (const side of [-1, 1]) {
        const z = 12 - i * 2;
        put(
          "Pine",
          side * (6 + Math.sin(i * 4) * 1.5),
          0,
          z,
          0,
          1.1 + 0.48 * Math.cos(i * 2.6),
        );
        put("Rock", side * 4.7, 0, z, i * 20, 1.2 + 0.7 * Math.sin(i));
      }
    for (let j = 0; j < 3; j++)
      put("Crate", 1.85, j * 1.28 + 0.4, 0).physics = body("Dynamic");
    const lever = put("Obelisk", -1.1, 0, 6, 0, 0.5);
    lever.action = "Switch";
    lever.text = "Follow the golden rings through all three arches";
    lever.radius = 2;
  } else if (name === "Meridian Ave") {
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

export function body(type) {
  return {
    type,
    shape: "Box",
    mass: 4,
    friction: 0.65,
    bounce: 0.2,
    damping: 0.12,
    constraint: "Free",
  };
}
