import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { template } from "../src/templates.js";
import { instances } from "../src/assets.js";
import { terrain } from "../src/terrain.js";
import { runtime } from "../src/runtime.js";
import { gamePage } from "../src/export.js";
function start(p) {
  const world = { scene: new T.Scene(), land: terrain(p) },
    models = instances(world, p, console.error),
    hud = {};
  return { game: runtime(p, world, models, hud), hud, models };
}
test("finish Relic Run, bounce on terrain, restart, and preserve authored objects", () => {
  const p = template("Relic Run"),
    before = JSON.stringify(p);
  const { game, hud, models } = start(p);
  const tick = (n) => {
    for (let i = 0; i < n; i++) game.tick(1 / 60, 1.5);
  };
  tick(70);
  assert.ok(game.sim.grounded);
  game.key("Space", true);
  tick(10);
  assert.ok(game.sim.player.position.y > 1);
  tick(80);
  game.key("KeyW", true);
  tick(323);
  assert.equal(game.count, 3);
  assert.match(hud.textContent, /All relics/);
  const crates = game.sim.bodies.filter((b) => b.dynamic);
  assert.equal(crates.length, 3);
  for (const c of crates)
    assert.ok(c.body.position.y > 0.44 && c.body.position.y < 3.1);
  game.key("KeyR", true);
  assert.equal(game.count, 0);
  assert.equal(JSON.stringify(p), before);
  game.dispose();
  models.dispose();
});
test("heightfield supports the player at the mesh height", () => {
  const p = template("Silvermere"),
    { game } = start(p);
  for (let i = 0; i < 120; i++) game.tick(1 / 60, 1);
  const pos = game.sim.player.position,
    ground = terrain(p).height(pos.x, pos.z);
  assert.ok(Math.abs(pos.y - ground - 0.38) < 0.2);
  game.dispose();
});
test("export data cannot terminate the project script", () => {
  const p = template("Blank");
  p.name = "</script><script>bad()</script>";
  const html = gamePage(p, 'console.log("run")', "notice");
  assert.equal(html.match(/<script/g).length, 3);
  assert.deepEqual(
    JSON.parse(html.split('id="project">')[1].split("</script>")[0]),
    p,
  );
});

import { sound } from "../src/sound.js";
test("stopping during a pending audio unlock handles the rejected promise and closes once", async () => {
  const previous = globalThis.AudioContext;
  let reject,
    closed = 0;
  globalThis.AudioContext = class {
    state = "suspended";
    resume() {
      return new Promise((_, r) => (reject = r));
    }
    async close() {
      closed++;
      this.state = "closed";
      reject(Error("closed"));
    }
  };
  try {
    const a = sound();
    a.enable();
    a.dispose();
    a.dispose();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(closed, 1);
  } finally {
    globalThis.AudioContext = previous;
  }
});
test("pause freezes player, triggers and movement until resumed", () => {
  const { game, hud } = start(template("Relic Run"));
  game.key("KeyW", true);
  game.tick(0.05, 1);
  const pos = game.sim.player.position.clone();
  game.pause();
  game.look(700, 80);
  game.key("KeyV", true);
  for (let i = 0; i < 120; i++) game.tick(1 / 60, 1);
  assert.deepEqual(game.sim.player.position, pos);
  assert.match(hud.textContent, /Paused/);
  assert.equal(game.keys.size, 0);
  game.key("KeyP", true);
  assert.ok(!game.paused);
  game.tick(0.05, 1);
  assert.notDeepEqual(game.sim.player.position, pos);
  game.dispose();
});

test("Fern Hollow walk from spawn crosses both deck sections", () => {
  const { game, models } = start(template("Fern Hollow"));
  game.key("KeyW", true);
  for (let i = 0; i < 416; i++) {
    game.tick(1 / 60, 1.6);
    if (i > 245) assert.ok(Math.abs(game.sim.player.position.y - 1.19) < 0.09);
  }
  assert.ok(game.sim.player.position.z < 4);
  assert.equal(game.count, 3);
  game.dispose();
  models.dispose();
});

test("third person rig animates both legs and stays finite while airborne", async () => {
  const { hiker } = await import("../src/hiker.js");
  const rig = hiker(),
    player = { velocity: { x: 0, z: -4.5 } };
  rig.update(0.09, 0.61, player, true);
  assert.ok(
    rig.root.children[1].rotation.x * rig.root.children[2].rotation.x < 0,
  );
  rig.update(0.03, 0.61, player, false);
  rig.root.updateMatrixWorld(true);
  rig.root.traverse((n) =>
    assert.ok(n.matrixWorld.elements.every(Number.isFinite)),
  );
});
