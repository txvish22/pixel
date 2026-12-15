// Exercise the actual offline build on the release runner. The harness is injected
// into a temporary copy only. No automation hooks ship with the application.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

function probe() {
  const result = document.createElement("output");
  result.id = "check";
  document.body.append(result);
  const errors = [];
  const report = (e) => {
    errors.push(String(e).slice(0, 2200));
    result.textContent = errors.join("\n");
  };
  addEventListener("error", (e) => report(e.message));
  addEventListener("unhandledrejection", (e) => report(e.reason));
  const log = console.error;
  console.error = (...args) => {
    report(args.join(" "));
    log(...args);
  };
  // Drive exactly the frames under test, including startup after embedded textures load.
  const queue = [];
  window.requestAnimationFrame = (fn) => queue.push(fn);
  addEventListener("load", async () => {
    try {
      const $ = (id) => document.getElementById(id);
      const frame = async () => {
        const callbacks = queue.splice(0);
        if (!callbacks.length) throw Error("No frame scheduled");
        for (const f of callbacks) await f(performance.now());
      };
      await frame();
      const screen = $("screen"),
        gl = screen.getContext("webgl2");
      function check() {
        const pixels = new Uint8Array(64 * 64 * 4);
        gl.readPixels(
          Math.floor(screen.width / 2) - 32,
          Math.floor(screen.height / 2) - 32,
          64,
          64,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels,
        );
        if (gl.getError() !== gl.NO_ERROR || gl.isContextLost())
          throw Error("WebGL error");
        if (new Set(pixels.filter((_, i) => i % 4 === 1)).size < 6)
          throw Error("Blank viewport");
      }
      check();
      const preview = document.createElement("canvas");
      preview.width = 640;
      preview.height = Math.round((640 * screen.height) / screen.width);
      preview
        .getContext("2d")
        .drawImage(screen, 0, 0, preview.width, preview.height);
      const capture = document.createElement("output");
      capture.id = "viewport-sample";
      capture.textContent = preview.toDataURL("image/jpeg", 0.76).split(",")[1];
      document.body.append(capture);
      document.querySelector('[data-time="0"]').click();
      await frame();
      $("weather").value = "Rain";
      $("weather").onchange();
      if ($("clock").textContent !== "00:00") throw Error("Clock failed");
      $("play").click();
      await frame();
      if (!document.body.classList.contains("playing"))
        throw Error("Play failed");
      $("pause").click();
      await frame();
      if ($("pause").textContent !== "Resume") throw Error("Pause failed");
      $("pause").click();
      check();
      $("play").click();
      $("quality").value = "Eco";
      $("quality").onchange();
      await frame();
      check();
      if (!errors.length) result.textContent = "PASS";
    } catch (e) {
      report(e.stack || e);
    }
  });
}
if (process.env.GITHUB_ACTIONS === "true" || process.env.PIXEL_CHROME) {
  const temp = mkdtempSync(join(tmpdir(), "pixel-qa-"));
  try {
    const file = join(temp, "test.html");
    const html = readFileSync("dist/index.html", "utf8");
    writeFileSync(
      file,
      html.replace("<body>", () => `<body><script>(${probe})();</script>`),
    );
    const dom = execFileSync(
      process.env.PIXEL_CHROME || "google-chrome",
      [
        "--headless",
        "--enable-unsafe-swiftshader",
        "--use-angle=swiftshader",
        "--disable-dev-shm-usage",
        "--user-data-dir=" + temp,
        "--window-size=1100,660",
        "--virtual-time-budget=30000",
        "--dump-dom",
        pathToFileURL(file).href,
      ],
      {
        encoding: "utf8",
        timeout: 300000,
        maxBuffer: 64000000,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    const result = dom.match(/<output id="check">([\s\S]*?)<\/output>/)?.[1];
    assert.equal(result, "PASS", "Offline render check failed: " + result);
    const jpeg = dom.match(
      /<output id="viewport-sample">([a-zA-Z0-9+/=]+)<\/output>/,
    )?.[1];
    if (jpeg)
      for (const part of jpeg.match(/.{1,2500}/g))
        console.log("Viewport JPEG " + part);
    console.log("WebGL passed: editor, night, play, stop, Eco");
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  }
}
