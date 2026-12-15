import { grove } from "./grove.js";
import { shoreline } from "./shore.js";
import { weatherState, precipitation } from "./weather.js";
import { film } from "./film.js";
import { daylight } from "./daylight.js";
import { mountains, surface } from "./nature.js";
import * as T from "three";
import { Water } from "three/addons/objects/Water.js";
import { atmosphere } from "./sky.js";
import { terrain, relief, clamp } from "./terrain.js";
import { forest } from "./forest.js";
export function dispose(root) {
  const items = new Set();
  root.traverse((o) => {
    if (o.isInstancedMesh) items.add(o);
    if (o.geometry) items.add(o.geometry);
    for (const m of [o.material].flat())
      if (m) {
        items.add(m);
        for (const v of Object.values(m))
          if (v?.isTexture && !v.userData.shared) items.add(v);
      }
  });
  for (const i of items) i.dispose();
  root.removeFromParent();
}
let soil, waves;
export function buildWorld(renderer, settings) {
  const { flat, seed, quality } = settings,
    eco = quality === "Eco",
    ultra = quality === "Ultra";
  const scene = new T.Scene(),
    time = { value: 0 },
    dir = new T.Vector3(),
    moon = new T.Vector3(),
    climate = weatherState(settings.weather),
    particles = precipitation(climate, time, eco),
    sky = atmosphere(time, dir, moon, climate.cover);
  scene.add(particles.items);
  particles.show();
  const light = new T.DirectionalLight(),
    hemi = new T.HemisphereLight(0xc3deff, 0x857357, 1);
  const pipeline = film(renderer, settings, light, dir);
  const land = terrain(settings);
  soil ??= relief();
  soil.userData.shared = true;
  const ground = new T.Mesh(
    land.g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      normalMap: soil,
      normalScale: new T.Vector2(0.72, 0.72),
      roughness: 0.91,
    }),
  );
  if (!flat) mountains(ground.material);
  else if (settings.name === "Relic Run") {
    surface(ground.material, "grass_path_2");
    ground.material.color.setScalar(3.3);
    ground.geometry.attributes.uv.array.forEach((v, i, uv) => (uv[i] = v * 65));
  }
  ground.receiveShadow = true;
  ground.castShadow = !flat;
  scene.add(ground, light, light.target, hemi, sky);
  scene.fog = new T.FogExp2(0xb0c8dd, 0.008);
  renderer.shadowMap.enabled = !eco;
  renderer.shadowMap.type = T.PCFShadowMap;
  const size = ultra ? 4096 : 2048;
  light.shadow.mapSize.set(size, size);
  light.castShadow = !eco;
  light.shadow.bias = -0.00024;
  light.shadow.normalBias = 0.065;
  light.shadow.radius = 2;
  Object.assign(light.shadow.camera, {
    left: settings.woodland ? -27 : -52,
    right: settings.woodland ? 27 : 52,
    top: settings.woodland ? 27 : 52,
    bottom: settings.woodland ? -27 : -52,
    near: 0.5,
    far: 240,
  });
  light.shadow.camera.updateProjectionMatrix();
  let water, trees, env, bank;
  function scatter() {
    bank?.refresh();
    if (trees) dispose(trees);
    if (!flat) {
      trees = forest(land.height, seed, quality, time, settings.woodland);
      if (settings.woodland) trees.add(grove(land.height, seed, time, quality));
      scene.add(trees);
    }
  }
  scatter();
  if (!flat) {
    waves ??= relief(true);
    waves.userData.shared = true;
    water = !pipeline.effects
      ? new T.Mesh(
          new T.PlaneGeometry(320, 320),
          new T.MeshStandardMaterial({
            color: 0x225855,
            roughness: 0.18,
            metalness: 0.35,
            normalMap: waves,
          }),
        )
      : new Water(new T.PlaneGeometry(320, 320), {
          textureWidth: ultra ? 1024 : 512,
          textureHeight: ultra ? 1024 : 512,
          waterNormals: waves,
          sunDirection: dir,
          waterColor: 0x115254,
          distortionScale: 1.55,
          fog: true,
        });
    water.rotation.x = -Math.PI / 2;
    scene.add(water);
    if (pipeline.effects) {
      bank = shoreline(water, land, settings, climate);
      // Water.js mirrors the entire scene. Reuse that image for one frame
      // on Balanced while waves continue to move at full frame rate.
      const reflect = water.onBeforeRender;
      let lastCamera,
        skip = false;
      water.onBeforeRender = function (renderer, scene, camera, ...args) {
        if (!ultra && camera === lastCamera && skip) {
          skip = false;
          return;
        }
        skip = true;
        lastCamera = camera;
        reflect.call(this, renderer, scene, camera, ...args);
      };
    }
  }
  const capture = new T.Scene();
  let captured, skyCover;
  function refreshProbe() {
    const gen = new T.PMREMGenerator(renderer);
    capture.add(sky);
    const next = gen.fromScene(capture, 0.03, 0.1, 500, {
      size: eco ? 64 : 128,
    });
    scene.add(sky);
    scene.environment = next.texture;
    env?.dispose();
    env = next;
    gen.dispose();
    captured = settings.hour;
    skyCover = climate.cover.value;
  }
  function lighting(preview = false) {
    const state = daylight(settings.hour),
      { day, night, power, moonPower, horizon, colour } = state;
    dir.copy(state.sun);
    moon.copy(state.moon);
    const lunar = moonPower > power;
    light.position
      .copy(lunar ? moon : dir)
      .multiplyScalar(115)
      .add(light.target.position);
    light.color.copy(lunar ? new T.Color(0x92baff) : colour);
    light.intensity = power * (settings.woodland ? 1.8 : 1) + moonPower;
    hemi.color.set(0x8eaee2).lerp(new T.Color(0xc3deff), day);
    hemi.groundColor.set(0x3a4564).lerp(new T.Color(0x857357), day);
    hemi.intensity = 0.45 + 0.47 * day;
    scene.fog.color.copy(horizon);
    scene.fog.density = settings.fog * (1 + 0.21 * night);
    scene.environmentIntensity = 0.09 + 0.32 * day;
    if (settings.woodland) {
      hemi.intensity *= 0.78;
      scene.environmentIntensity *= 0.58;
      scene.fog.color.lerp(new T.Color(0x9b9675), day * 0.66);
    }
    const cloud = climate.cover.value;
    light.intensity *= 1 - 0.86 * cloud;
    hemi.intensity *= 1 + 0.23 * cloud;
    scene.fog.density += cloud * 0.009 + climate.snow.value * 0.014;
    scene.fog.color.lerp(
      new T.Color(0x97a7b4).multiplyScalar(0.11 + 0.78 * day),
      cloud * 0.82,
    );
    renderer.toneMappingExposure = settings.exposure * (1 + 0.34 * night);
    if (water && pipeline.effects) {
      const u = water.material.uniforms;
      u.sunDirection.value.copy(lunar ? moon : dir);
      u.sunColor.value
        .copy(light.color)
        .multiplyScalar((0.24 * night + day) * (1 - 0.7 * cloud));
      u.waterColor.value.set(0x12314b).lerp(new T.Color(0x115254), day);
    }
    if (!preview && (captured !== settings.hour || skyCover !== cloud))
      refreshProbe();
  }
  lighting();
  return {
    scene,
    time,
    land,
    ground,
    scatter,
    effects: pipeline.effects,
    render(camera) {
      // Translate the shadow volume with the active camera in texel-sized increments.
      const step = (light.shadow.camera.right * 2) / size;
      const center = camera.position
        .clone()
        .addScaledVector(camera.getWorldDirection(new T.Vector3()), 12);
      if (camera.isOrthographicCamera)
        center.addScaledVector(camera.getWorldDirection(new T.Vector3()), 168);
      const axis = light.position
        .clone()
        .sub(light.target.position)
        .normalize();
      const right = new T.Vector3(0, 1, 0).cross(axis).normalize();
      const up = axis.clone().cross(right);
      for (const v of [right, up]) {
        const offset = center.dot(v);
        center.addScaledVector(v, Math.round(offset / step) * step - offset);
      }
      light.target.position.copy(center);
      light.position.copy(center).addScaledVector(axis, 115);
      pipeline.render(scene, camera);
    },
    lighting,
    update(dt) {
      time.value += dt;
      const changing = climate.advance(dt, settings.weather);
      particles.show();
      if (settings.cycle || changing) {
        if (settings.cycle) settings.hour = (settings.hour + dt * 0.18) % 24;
        const delta = Math.abs(settings.hour - captured);
        lighting(
          Math.min(delta, 24 - delta) < 0.72 &&
            Math.abs(skyCover - climate.cover.value) < 0.34 &&
            !(changing && climate.settled(settings.weather)),
        );
      }
      if (water && pipeline.effects)
        water.material.uniforms.time.value = time.value * 0.51;
      else if (water) waves.offset.set(time.value * 0.024, time.value * 0.011);
    },
    dispose() {
      water?.material.uniforms?.mirrorSampler.value.renderTarget?.dispose();
      bank?.dispose();
      pipeline.dispose();
      light.shadow.dispose();
      env.dispose();
      dispose(scene);
    },
  };
}
