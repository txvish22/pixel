import { compressMask } from "./compression.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { random } from "./terrain.js";
const library = {},
  grasses = [];
export async function loadNature(renderer) {
  const data = JSON.parse(document.getElementById("surfaces").textContent),
    loader = new T.TextureLoader();
  const jobs = [];
  for (const [name, files] of Object.entries(data)) {
    const maps = (library[name] = {});
    for (const [key, url] of Object.entries(files)) {
      if (key.endsWith(".bin") || key.endsWith(".gltf")) continue;
      jobs.push(
        loader.loadAsync(url).then((tex) => {
          if (key === "alpha")
            tex = compressMask(renderer, tex, name === "pine_tree_01");
          tex.wrapS = tex.wrapT = T.RepeatWrapping;
          tex.userData.shared = true;
          tex.anisotropy = 4;
          if (key === "Diffuse" || key.includes("_diff_"))
            tex.colorSpace = T.SRGBColorSpace;
          maps[key] = tex;
        }),
      );
    }
  }
  const files = data.grass_medium_01,
    doc = JSON.parse(atob(files["grass_medium_01.gltf"].split(",")[1]));
  doc.buffers[0].uri = files["grass_medium_01.bin"].replace(
    "image/jpeg",
    "application/octet-stream",
  );
  delete doc.images;
  delete doc.textures;
  delete doc.materials;
  const subset = [11, 12, 3];
  doc.nodes = subset.map((mesh) => ({ mesh }));
  doc.scenes = [{ nodes: [0, 1, 2] }];
  doc.scene = 0;
  for (const mesh of doc.meshes)
    for (const prim of mesh.primitives) delete prim.material;
  const gltf = await new GLTFLoader().parseAsync(doc, "");
  for (const o of gltf.scene.children) grasses.push(o.geometry);
  await Promise.all(jobs);
}
export function plant(kind, detail = 1) {
  if (!grasses.length) return null;
  if (kind === "Grass") {
    const maps = library.grass_medium_01;
    const g = grasses[detail === 2 ? 2 : detail === 1 ? 1 : 0].clone();
    g.scale(3.7, 3.8, 3.7);
    const mat = new T.MeshStandardMaterial({
      map: maps["textures/grass_medium_01_diff_1k.jpg"],
      alphaMap: maps.alpha,
      side: T.DoubleSide,
      alphaTest: 0.34,
      roughness: 0.92,
    });
    mat.map.flipY = mat.alphaMap.flipY = false;
    return new T.Mesh(g, mat);
  }
  if (kind !== "Pine") return null;
  const maps = library.pine_tree_01,
    root = new T.Group(),
    rnd = random(815);
  const trunk = new T.CylinderGeometry(0.023, 0.17, 6.95, 10, 7).translate(
    0,
    3.33,
    0,
  );
  const bark = new T.MeshStandardMaterial({
    map: maps["textures/pine_tree_01_bark_diff_1k.jpg"],
    roughness: 0.96,
  });
  bark.map.repeat.set(1, 5);
  root.add(new T.Mesh(trunk, bark));
  const pos = [],
    uv = [],
    color = [],
    index = [];
  const rows = detail === 1 ? 94 : 56;
  for (let i = 0; i < rows; i++) {
    const t = i / rows,
      ang = i * 2.39996 + rnd() * 0.45,
      h = 0.65 + t * 6.34;
    const len = (0.83 + rnd() * 0.38) * (1.82 * (1 - t) ** 0.72 + 0.1);
    const dir = new T.Vector3(Math.sin(ang), 0, Math.cos(ang)),
      side = new T.Vector3(dir.z, 0, -dir.x);
    const start = new T.Vector3(0, h, 0);
    const sprays = detail === 1 ? 6 : 3;
    for (let j = 0; j < sprays; j++) {
      const f = j / sprays;
      const base = start.clone().addScaledVector(dir, len * f * 0.75);
      base.y -= 0.3 * len * f;
      const tip = base
        .clone()
        .addScaledVector(dir, len * (0.84 - 0.4 * f))
        .addScaledVector(side, (j % 2 ? 1 : -1) * len * rnd() * 0.45);
      tip.y += len * (0.33 * rnd() - 0.16 + 0.18 * t);
      const width = side.clone().multiplyScalar(0.29 * len);
      width.y = (rnd() - 0.5) * 0.54 * len;
      const offset = pos.length / 3;
      for (const [point, sign, u, v] of [
        [base, -1, 0.016, 0.56],
        [base, 1, 0.248, 0.56],
        [tip, 1, 0.248, 0.99],
        [tip, -1, 0.016, 0.99],
      ]) {
        pos.push(...point.clone().addScaledVector(width, sign));
        uv.push(u, v);
        const c = (point === base ? 0.4 : 0.83) + 0.35 * t;
        color.push(c * 0.93, c * 1.47, c * 0.94);
      }
      index.push(
        offset,
        offset + 1,
        offset + 2,
        offset,
        offset + 2,
        offset + 3,
      );
    }
  }
  const g = new T.BufferGeometry();
  for (const [name, values, n] of [
    ["position", pos, 3],
    ["color", color, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(values, n));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({
    map: maps["textures/pine_tree_01_twig_diff_1k.jpg"],
    alphaMap: maps.alpha,
    vertexColors: true,
    alphaTest: 0.35,
    side: T.DoubleSide,
    roughness: 0.9,
  });
  root.add(new T.Mesh(g, m));
  return root;
}
export function surface(m, key) {
  const maps = library[key];
  if (!maps) return m;
  m.map = maps.Diffuse;
  m.normalMap = maps.nor_gl;
  m.roughnessMap = m.aoMap = maps.arm;
  m.aoMapIntensity = 0.78;
  m.color.set(0xffffff);
  m.normalScale.set(0.7, 0.7);
  return m;
}
export function mountains(m) {
  if (!library.grass_path_2) return;
  const layers = ["grass_path_2", "coast_sand_rocks_02", "rocky_terrain_02"];
  m.onBeforeCompile = (shader) => {
    let pars = "varying vec3 painted; varying vec3 pixelSurface;\n";
    for (const [i, key] of layers.entries())
      for (const map of ["Diffuse", "arm", "nor_gl"]) {
        const uniform = map + i;
        shader.uniforms[uniform] = { value: library[key][map] };
        pars += "uniform sampler2D " + uniform + ";\n";
      }
    shader.vertexShader =
      "attribute vec3 splat; varying vec3 painted; varying vec3 pixelSurface;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npainted=splat;pixelSurface=vec3(position.xz,position.y);",
      );
    shader.fragmentShader =
      pars +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 vec2 uvA=pixelSurface.xy*.21;
 float altitude=pixelSurface.z;
 float steepness=1.-abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y);
 float beach=1.-smoothstep(.25,1.8,altitude);
 float cliff=smoothstep(.09,.42,steepness+max(altitude-8.,0.)*.018);
 float ice=smoothstep(24.,39.,altitude-12.*steepness);
 vec2 uvB=uvA*.74;
 vec2 uvC=mat2(.54,.24,-.24,.54)*uvA+altitude*vec2(.047,.035);
 vec3 weights=vec3((1.-beach)*(1.-cliff),beach*(1.-cliff),cliff);
 float coverage=clamp(painted.r+painted.g+painted.b,0.,1.);
 weights=weights*(1.-coverage)+painted;
 ice*=1.-coverage;
 vec3 albedo=texture2D(Diffuse0,uvA).rgb*weights.x+texture2D(Diffuse1,uvB).rgb*weights.y+texture2D(Diffuse2,uvC).rgb*weights.z;
 vec3 packedPx=texture2D(arm0,uvA).rgb*weights.x+texture2D(arm1,uvB).rgb*weights.y+texture2D(arm2,uvC).rgb*weights.z;
 vec3 micro=texture2D(nor_gl0,uvA).xyz*weights.x+texture2D(nor_gl1,uvB).xyz*weights.y+texture2D(nor_gl2,uvC).xyz*weights.z;
 diffuseColor.rgb*=mix(clamp(albedo*4.2+.23,.28,1.72),vec3(1.),ice);
 diffuseColor.rgb=mix(diffuseColor.rgb,albedo*1.55,coverage);
 diffuseColor.rgb*=mix(.47,1.,packedPx.r);
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = clamp(packedPx.g,.32,1.);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          "normal=normalize(tbn*vec3((micro.xy*2.-1.)*.82,max(.12,micro.z*2.-1.)));",
        );
  };
}

let bark;
export function barkMaps(silver) {
  const source =
    library.pine_tree_01?.["textures/pine_tree_01_bark_diff_1k.jpg"];
  if (source && !bark) {
    bark = source.clone();
    bark.repeat.set(1, 1);
    bark.needsUpdate = true;
    bark.userData.shared = true;
  }
  const m = new T.MeshStandardMaterial({
    map: bark ?? null,
    bumpMap: bark ?? null,
    bumpScale: silver ? 0.08 : 0.19,
    roughness: 0.91,
    vertexColors: true,
    color: silver ? 0xffffff : 0xd3baa1,
    side: T.DoubleSide,
    emissive: 0,
  });
  if (silver)
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <map_fragment>",
        `
    #include <map_fragment>
    float greyBark=dot(diffuseColor.rgb,vec3(.3,.55,.15));
    diffuseColor.rgb=vec3(.92,.91,.83)*(.17+smoothstep(.0,.24,greyBark)*.45);
   `,
      );
    };
  else
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <map_fragment>",
        `
     #include <map_fragment>
     diffuseColor.rgb=min(diffuseColor.rgb*2.45+vec3(.036,.021,.013),vec3(.66));`,
      );
    };
  return m;
}
