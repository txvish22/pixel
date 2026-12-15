import { template } from "./src/templates.js";
import { gamePage } from "./src/export.js";
import { build } from "esbuild";
import { mkdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
const read = (p) => readFile(p, "utf8");
const { version } = JSON.parse(await read("package.json"));
if (version !== (await read("../VERSION")).trim())
  throw Error("Version mismatch");
await rm("dist", { force: true, recursive: true });
await mkdir("dist");
import { materialPack } from "./materials.mjs";
const embedded = await materialPack();
const notice =
  "Poly Haven CC0 materials and vegetation. Rob Tuytel, Rico Cilliers and Amal Kumar. See ATTRIBUTION.md.\nPixel Studio " +
  version +
  "\n\nThree.js\n" +
  (await read("node_modules/three/LICENSE")) +
  "\n\nCannon ES\n" +
  (await read("node_modules/cannon-es/LICENSE"));
const player = await build({
  entryPoints: ["src/player.js"],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
});
const bundle = await build({
  entryPoints: ["src/editor.js"],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  define: {
    __NOTICE__: JSON.stringify(notice),
    __PLAYER__: JSON.stringify(player.outputFiles[0].text),
    __VERSION__: JSON.stringify(version),
  },
});
const stylesheet = await read("src/style.css");
const html = (await read("src/index.html"))
  .replace(
    "<body>",
    () =>
      `<body><script type="application/json" id="surfaces">${embedded}</script>`,
  )
  .replace("/*style*/", () => stylesheet)
  .replace("/*app*/", () =>
    bundle.outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script"),
  );

function icon() {
  // 32-bit Windows icon, 64 px. Stepped P cut from a lime tile.
  const n = 64,
    data = Buffer.alloc(22 + 40 + n * n * 4 + (n * n) / 8);
  data[2] = data[4] = 1;
  data[6] = data[7] = n;
  data[10] = 1;
  data[12] = 32;
  data.writeUInt32LE(data.length - 22, 14);
  data[18] = 22;
  data[22] = 40;
  data[26] = n;
  data[30] = 2 * n;
  data[34] = 1;
  data[36] = 32;
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = 63 - Math.floor(i / n);
    const p =
      (x >= 16 && x < 25 && y >= 14 && y < 51) ||
      (x >= 24 && x < 45 && ((y >= 14 && y < 22) || (y >= 31 && y < 39))) ||
      (x >= 40 && x < 50 && y >= 19 && y < 34);
    data.writeUInt32LE(p ? 0xff121513 : 0xffc2f478, 62 + 4 * i);
  }
  return data;
}
await writeFile("dist/pixel.ico", icon());
await writeFile("dist/index.html", html);
await copyFile("main.cjs", "dist/main.cjs");
await writeFile(
  "dist/package.json",
  JSON.stringify({
    name: "pixel",
    productName: "Pixel",
    version,
    main: "main.cjs",
  }),
);
await writeFile("dist/NOTICE.txt", notice);
await copyFile("AUTHORING.md", "dist/AUTHORING.md");
await copyFile("../ATTRIBUTION.md", "dist/ATTRIBUTION.md");
const surfaces = `<script type="application/json" id="surfaces">${embedded}</script>`;
await writeFile(
  "dist/Fern-Hollow.html",
  gamePage(
    template("Fern Hollow"),
    player.outputFiles[0].text,
    notice,
    surfaces,
  ),
);
