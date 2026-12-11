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
    sky = atmosphere(time, dir);
  const light = new T.DirectionalLight(),
    hemi = new T.HemisphereLight(0xc3deff, 0x857357, 1);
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
    water = eco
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
    if (!eco) {
      water.material.uniforms.size.value = 6;
      water.material.fragmentShader = water.material.fragmentShader.replace(
        "vec3 outgoingLight = albedo;",
        "vec3 outgoingLight = albedo * vec3(.52,.94,1.01);",
      );
    }
  }
  function lighting() {
    const a = ((settings.hour - 6) * Math.PI) / 12;
    dir.set(-Math.cos(a) * 0.63, Math.sin(a), -0.78).normalize();
    const day = clamp((dir.y + 0.13) * 2.7);
    light.position.copy(dir).multiplyScalar(115);
    light.intensity = day * 3.35;
    light.color.set(0xffb067).lerp(new T.Color(0xfff3da), clamp(dir.y * 1.9));
    hemi.intensity = 0.16 + 0.76 * day;
    scene.fog.color
      .set(0xf8b489)
      .lerp(new T.Color(0xb6cfdf), clamp(dir.y * 2))
      .multiplyScalar(0.06 + 0.94 * day);
    scene.fog.density = settings.fog;
    scene.environmentIntensity = 0.07 + 0.34 * day;
    renderer.toneMappingExposure = settings.exposure;
    if (water && !eco)
      water.material.uniforms.sunColor.value
        .copy(light.color)
        .multiplyScalar(day);
  }
  lighting();
  const gen = new T.PMREMGenerator(renderer),
    capture = new T.Scene();
  capture.add(sky);
  env = gen.fromScene(capture, 0.03, 0.1, 500, { size: 128 });
  scene.environment = env.texture;
  scene.add(sky);
  gen.dispose();
  return {
    scene,
    land,
    ground,
    scatter,
    lighting,
    update(dt) {
      time.value += dt;
      if (settings.cycle) {
        settings.hour = (settings.hour + dt * 0.18) % 24;
        lighting();
      }
      if (water && !eco) water.material.uniforms.time.value = time.value * 0.51;
      else if (water) waves.offset.set(time.value * 0.024, time.value * 0.011);
    },
    dispose() {
      water?.material.uniforms?.mirrorSampler.value.renderTarget?.dispose();
      light.shadow.dispose();
      env.dispose();
      dispose(scene);
    },
  };
}
