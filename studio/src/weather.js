import * as T from "three";
import { random } from "./terrain.js";

const profiles = {
  Clear: [0, 0, 0],
  Overcast: [0.76, 0, 0],
  Rain: [1, 1, 0],
  Snow: [0.86, 0, 1],
};
export const weatherTypes = Object.keys(profiles);
export function weatherState(weather) {
  const values = profiles[weather].slice();
  const cover = { value: values[0] },
    rain = { value: values[1] },
    snow = { value: values[2] };
  function advance(dt, name) {
    let moving = false;
    const next = profiles[name];
    for (let i = 0; i < values.length; i++) {
      let delta = next[i] - values[i];
      if (delta === 0) continue;
      moving = true;
      values[i] =
        Math.abs(delta) < 0.002
          ? next[i]
          : values[i] + delta * (1 - Math.exp(-dt * 1.6));
    }
    [cover.value, rain.value, snow.value] = values;
    return moving;
  }
  return {
    cover,
    rain,
    snow,
    advance,
    settled: (name) => values.every((v, i) => v === profiles[name][i]),
  };
}

// A world-anchored volume recentered around the eye. Particle positions are
// computed entirely on the GPU, including wrapping and gusts.
export function precipitation(climate, time, eco) {
  const items = new T.Group(),
    rnd = random(1413);
  for (const rain of [false, true]) {
    const count = eco ? 900 : 2800,
      points = [];
    for (let i = 0; i < count; i++) {
      const start = [rnd() * 26, rnd() * 18, rnd() * 26];
      points.push(...start);
      if (rain) points.push(...start);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: time, amount: rain ? climate.rain : climate.snow },
      defines: { RAIN: rain ? 1 : 0 },
      vertexShader: `
        uniform float t;
        varying float fade;
        void main(){
          vec3 p=position;
          #if RAIN
            p+=vec3(1.7,-15.,.94)*t;
          #else
            p+=vec3(sin(position.y+t)+t*.67,-1.75*t,cos(position.x+t*.89));
          #endif
          vec3 extent=vec3(26.,18.,26.);
          p=mod(p-cameraPosition+.5*extent,extent)-.5*extent;
          fade=1.-smoothstep(6.,11.,length(p));
          #if RAIN
            p+=vec3(.03,-.32,.02)*float(gl_VertexID%2);
          #endif
          vec4 mv=viewMatrix*vec4(cameraPosition+p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(10./max(.3,-mv.z),1.,6.);
        }`,
      fragmentShader: `
        uniform float amount;
        varying float fade;
        void main(){
          #if RAIN
          gl_FragColor=vec4(.56,.68,.81,.28*amount*fade);
          #else
          float a=1.-smoothstep(.26,.5,distance(gl_PointCoord,vec2(.5)));
          gl_FragColor=vec4(.89,.94,1.,a*amount*fade*.8);
          #endif
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const o = rain ? new T.LineSegments(g, m) : new T.Points(g, m);
    o.frustumCulled = false;
    items.add(o);
  }
  return {
    items,
    show() {
      items.children[0].visible = climate.snow.value > 0;
      items.children[1].visible = climate.rain.value > 0;
    },
  };
}
