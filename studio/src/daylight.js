import * as T from "three";
const fade = T.MathUtils.smoothstep;
export function daylight(hour) {
  const a = ((hour - 6) * Math.PI) / 12;
  const sun = new T.Vector3(
    -Math.cos(a) * 0.63,
    Math.sin(a),
    -0.78,
  ).normalize();
  const moon = new T.Vector3(
    Math.cos(a) * 0.52 - 0.12,
    -Math.sin(a) * 0.415,
    -1,
  ).normalize();
  const day = fade(sun.y, -0.18, 0.24),
    night = 1 - fade(sun.y, -0.26, 0.075);
  const dusk = (1 - fade(Math.abs(sun.y), 0.01, 0.44)) * fade(sun.y, -0.2, 0);
  const horizon = new T.Color(0x344e71)
    .lerp(new T.Color(0xb6cfdf), day)
    .lerp(new T.Color(0xec9668), dusk * 0.91);
  const power = 3.35 * fade(sun.y, -0.035, 0.33);
  const moonPower = night * (0.2 + 0.32 * fade(moon.y, 0, 0.4));
  const colour = new T.Color(0xffa05c).lerp(
    new T.Color(0xfff3da),
    fade(sun.y, 0, 0.53),
  );
  return { sun, moon, day, night, horizon, power, moonPower, colour };
}
export function clockLabel(hour) {
  const minutes = Math.round(hour * 60) % 1440;
  return [Math.floor(minutes / 60), minutes % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
