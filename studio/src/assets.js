import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { generate, kinds } from "./models.js";
import { dispose } from "./world.js";
export const radians = T.MathUtils.degToRad,
  degrees = T.MathUtils.radToDeg;
export function apply(o, e) {
  o.position.fromArray(e.pos);
  o.scale.fromArray(e.scale);
  o.rotation.set(...e.rot.map(radians));
  o.updateMatrixWorld(true);
}
export function record(o, e) {
  e.pos = o.position.toArray();
  e.rot = o.rotation.toArray().slice(0, 3).map(degrees);
  e.scale = o.scale.toArray();
}
export function dataUri(file) {
  if (file.size > 32 * 1024 * 1024) throw Error("Asset exceeds 32 MiB");
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}
export async function parseModel(file) {
  if (!file?.data?.startsWith("data:")) throw Error("Missing embedded asset");
  const bytes = await (await fetch(file.data)).arrayBuffer();
  let root;
  if (file.name.toLowerCase().endsWith(".obj"))
    root = new OBJLoader().parse(new TextDecoder().decode(bytes));
  else {
    const manager = new T.LoadingManager();
    manager.setURLModifier((url) => {
      if (!/^(data:|blob:)/.test(url))
        throw Error("Embed all glTF resources or use GLB");
      return url;
    });
    const gltf = await new GLTFLoader(manager).parseAsync(bytes, "");
    root = gltf.scene;
    root.animations = gltf.animations;
  }
  const box = new T.Box3().setFromObject(root);
  if (box.isEmpty()) throw Error("No visible model geometry");
  return root;
}
export function instances(world, p, report) {
  const nodes = new Map(),
    base = new Map(),
    pool = new T.Group(),
    textures = new Map();
  let retired = false;
  const ready = [];
  function mount(root, e) {
    if (retired) {
      dispose(root);
      return;
    }
    const dest = nodes.get(e.id);
    root.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      const mat = (source) => {
        let a = source.clone();
        a.onBeforeCompile = source.onBeforeCompile;
        a.customProgramCacheKey = source.customProgramCacheKey;
        if (!a.isMeshStandardMaterial && e.material)
          a = new T.MeshStandardMaterial({ color: a.color, map: a.map });
        if (e.tint) a.color?.multiply(new T.Color(e.tint));
        if (e.material) {
          const { color, roughness, metalness, maps = {} } = e.material;
          a.color.set(color);
          a.roughness = roughness;
          a.metalness = metalness;
          for (const [key, id] of Object.entries(maps)) {
            const source = p.assets[id]?.data;
            if (
              !source?.startsWith("data:image/") ||
              ![
                "map",
                "normalMap",
                "roughnessMap",
                "metalnessMap",
                "displacementMap",
              ].includes(key)
            )
              continue;
            if (!textures.has(id))
              textures.set(
                id,
                new T.TextureLoader().load(source, undefined, undefined, () =>
                  report("Could not decode texture"),
                ),
              );
            a[key] = textures.get(id);
            if (key === "map") a.map.colorSpace = T.SRGBColorSpace;
            if (key === "displacementMap") a.displacementScale = 0.06;
          }
        }
        return a;
      };
      m.material = Array.isArray(m.material)
        ? m.material.map(mat)
        : mat(m.material);
    });
    dest.add(root);
  }
  for (const e of p.objects) {
    const o = new T.Group();
    o.userData.id = e.id;
    nodes.set(e.id, o);
    apply(o, e);
    if (kinds.includes(e.kind)) {
      if (!base.has(e.kind)) base.set(e.kind, generate(e.kind, world.time));
      mount(base.get(e.kind).clone(), e);
    } else if (e.kind === "Model")
      ready.push(
        parseModel(p.assets[e.asset])
          .then((o) => mount(o, e))
          .catch((err) => report(err.message)),
      );
  }
  for (const e of p.objects) (nodes.get(e.parent) || pool).add(nodes.get(e.id));
  world.scene.add(pool);
  pool.updateMatrixWorld(true);
  return {
    pool,
    nodes,
    ready: Promise.all(ready),
    dispose() {
      retired = true;
      dispose(pool);
      for (const source of base.values()) dispose(source);
    },
  };
}
