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
      $("collection").value = "Nature";
      $("collection").onchange();
      if (![...$("assets").children].some((b) => b.textContent === "Beech"))
        throw Error("Nature filter failed");
      const count = $("tree").childElementCount;
      $("assets").firstElementChild.click();
      if ($("tree").childElementCount !== count + 1)
        throw Error("Place asset failed");
      const source = $("inspector").querySelector("textarea");
      source.value = "enter say Ready";
      [...$("inspector").querySelectorAll("button")]
        .find((b) => b.textContent === "Apply script")
        .click();
      if (!$("message").textContent.includes("Applied"))
        throw Error("Script editor failed");
      $("undo").click();
      $("undo").click();
      if ($("tree").childElementCount !== count) throw Error("Undo failed");
      $("redo").click();
      if ($("tree").childElementCount !== count + 1) throw Error("Redo failed");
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
function playerProbe() {
  const output = document.createElement("output");
  output.id = "player-check";
  document.body.append(output);
  const failures = [];
  const fail = (error) => {
    failures.push(String(error));
    output.textContent = failures.join(" ");
  };
  window.addEventListener("error", (e) => fail(e.message));
  window.addEventListener("unhandledrejection", (e) => fail(e.reason));
  console.error = (...args) => fail(args.join(" "));
  let first = true;
  window.requestAnimationFrame = (callback) => {
    if (!first) return;
    first = false;
    callback(performance.now());
    const canvas = document.querySelector("canvas");
    const gl = canvas.getContext("webgl2");
    const pixels = new Uint8Array(64 * 64 * 4);
    gl.readPixels(
      (canvas.width >> 1) - 32,
      (canvas.height >> 1) - 32,
      64,
      64,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels,
    );
    if (
      new Set(pixels.filter((_, i) => i % 4 === 1)).size < 6 ||
      gl.getError() !== gl.NO_ERROR
    )
      fail("Blank exported frame");
    const hud = document.getElementById("hud");
    if (!hud.textContent.includes("Follow the trail"))
      fail("Missing start event: " + hud.textContent);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyP" }));
    if (!hud.textContent.includes("Paused")) fail("Exported pause failed");
    if (!failures.length) output.textContent = "PASS";
  };
}
if (process.env.GITHUB_ACTIONS === "true" || process.env.PIXEL_CHROME) {
  const temp = mkdtempSync(join(tmpdir(), "pixel-qa-"));
  try {
    function inspect(name, probe) {
      const file = join(temp, "test.html");
      const html = readFileSync("dist/" + name, "utf8");
      writeFileSync(
        file,
        html.replace("<body>", () => `<body><script>(${probe})();</script>`),
      );
      return execFileSync(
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
    }
    const dom = inspect("index.html", probe);
    const result = dom.match(/<output id="check">([\s\S]*?)<\/output>/)?.[1];
    assert.equal(result, "PASS", "Offline render check failed: " + result);
    console.log(
      "WebGL passed: editor, night, rain, play, pause, stop, filters, add, script, undo, redo, Eco",
    );
    const player = inspect("Fern-Hollow.html", playerProbe);
    const status = player.match(
      /<output id="player-check">([\s\S]*?)<\/output>/,
    )?.[1];
    assert.equal(status, "PASS", "Standalone game failed: " + status);
    console.log("Standalone game rendered and ran the start event and pause.");
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  }
}
