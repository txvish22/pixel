// Source builds fetch once. Every packaged editor and player is self-contained.
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
export async function materialPack() {
  await mkdir(".materials", { recursive: true });
  const manifest = JSON.parse(await readFile("materials.json", "utf8")),
    pack = {};
  await Promise.all(
    manifest.map(async ({ name, url, key, sha256 }) => {
      const path = ".materials/" + new URL(url).pathname.split("/").pop();
      let bytes = await readFile(path).catch(() => null);
      const valid = (b) =>
        b && createHash("sha256").update(b).digest("hex") === sha256;
      if (!valid(bytes)) {
        const { stdout } = await promisify(execFile)(
          "curl",
          [
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--retry",
            "3",
            "--max-time",
            "60",
            url,
          ],
          { encoding: "buffer", maxBuffer: 5 * 1024 * 1024 },
        );
        if (!valid(stdout)) throw Error("Material checksum mismatch: " + name);
        bytes = stdout;
        await writeFile(path, bytes);
      }
      pack[name] ??= {};
      pack[name][key] =
        "data:" +
        (key.endsWith(".bin")
          ? "application/octet-stream"
          : key.endsWith(".gltf")
            ? "model/gltf+json"
            : "image/jpeg") +
        ";base64," +
        bytes.toString("base64");
    }),
  );
  return JSON.stringify(pack).replaceAll("<", "\\u003c");
}
