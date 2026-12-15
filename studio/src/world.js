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
    sky = atmosphere(time, dir, moon);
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
  scene.add(ground, light, hemi, sky);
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
    left: -52,
    right: 52,
    top: 52,
    bottom: -52,
    near: 0.5,
    far: 240,
  });
  light.shadow.camera.updateProjectionMatrix();
  let water, trees, env;
  function scatter() {
    if (trees) dispose(trees);
    if (!flat) {
      trees = forest(land.height, seed, quality, time);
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
      water.material.uniforms.size.value = 6;
      water.material.fragmentShader = water.material.fragmentShader.replace(
        "vec3 outgoingLight = albedo;",
        "vec3 outgoingLight = albedo * vec3(.52,.94,1.01);",
      );
    }
  }
  const capture = new T.Scene();
  let captured;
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
  }
  function lighting(preview = false) {
    const state = daylight(settings.hour),
      { day, night, power, moonPower, horizon, colour } = state;
    dir.copy(state.sun);
    moon.copy(state.moon);
    const lunar = moonPower > power;
    light.position.copy(lunar ? moon : dir).multiplyScalar(115);
    light.color.copy(lunar ? new T.Color(0x92baff) : colour);
    light.intensity = power + moonPower;
    hemi.color.set(0x8eaee2).lerp(new T.Color(0xc3deff), day);
    hemi.groundColor.set(0x3a4564).lerp(new T.Color(0x857357), day);
    hemi.intensity = 0.45 + 0.47 * day;
    scene.fog.color.copy(horizon);
    scene.fog.density = settings.fog * (1 + 0.21 * night);
    scene.environmentIntensity = 0.09 + 0.32 * day;
    renderer.toneMappingExposure = settings.exposure * (1 + 0.34 * night);
    if (water && pipeline.effects) {
      const u = water.material.uniforms;
      u.sunDirection.value = light.position.clone().normalize();
      u.sunColor.value.copy(light.color).multiplyScalar(0.24 * night + day);
      u.waterColor.value.set(0x12314b).lerp(new T.Color(0x115254), day);
    }
    if (!preview && captured !== settings.hour) refreshProbe();
  }
  lighting();
  return {
    scene,
    land,
    ground,
    scatter,
    effects: pipeline.effects,
    render(camera) {
      pipeline.render(scene, camera);
    },
    lighting,
    update(dt) {
      time.value += dt;
      if (settings.cycle) {
        settings.hour = (settings.hour + dt * 0.18) % 24;
        const delta = Math.abs(settings.hour - captured);
        lighting(Math.min(delta, 24 - delta) < 0.72);
      }
      if (water && pipeline.effects)
        water.material.uniforms.time.value = time.value * 0.51;
      else if (water) waves.offset.set(time.value * 0.024, time.value * 0.011);
    },
    dispose() {
      water?.material.uniforms?.mirrorSampler.value.renderTarget?.dispose();
      pipeline.dispose();
      light.shadow.dispose();
      env.dispose();
      dispose(scene);
    },
  };
}
