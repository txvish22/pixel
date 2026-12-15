import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { compile, dispatch } from "../src/logic.js";
import { playback } from "../src/animation.js";
import { entity, template, body } from "../src/templates.js";
import { decode } from "../src/project.js";
import { runtime } from "../src/runtime.js";
import { instances } from "../src/assets.js";
import { terrain } from "../src/terrain.js";
import { gamePage } from "../src/export.js";

test("ordered counters, conditions, syntax errors and program limits", () => {
  const program = compile(
    "start set tokens 2\nuse add tokens 1\nuse if tokens >= 3 say Activated {tokens}\nuse if tokens < 3 launch 5",
  );
  const state = new Map(),
    result = [];
  for (const event of ["start", "use"])
    dispatch(program, event, state, (...args) => result.push(args));
  assert.deepEqual(result, [["say", "Activated 3"]]);
  for (const invalid of [
    "start javascript alert()",
    "use launch 20",
    "start note NaN",
    "use impulse 1 2",
    "enter if a = 7 say hello",
    "start add x Infinity",
    "a".repeat(4097),
  ])
    assert.throws(() => compile(invalid));
});
test("authored trigger, restart, dynamic impulse and third person camera obstruction", () => {
  const p = template("Blank"),
    switcher = entity("Fern", [0, 0, 6]),
    crate = entity("Crate", [2, 0, 6]),
    wall = entity("Wall", [0, 0, 8]);
  switcher.script =
    "enter say Near\nuse add n 1\nuse say Count {n}\nuse view third";
  crate.physics = body("Dynamic");
  crate.script = "start impulse 0 20 0";
  wall.physics = body("Static");
  wall.scale[1] = 2;
  p.objects.push(switcher, crate, wall);
  const json = JSON.stringify(p),
    q = decode(json);
  assert.ok(gamePage(q, "test", "notice").includes("Count {n}"));
  const world = { scene: new T.Scene(), land: terrain(p) },
    objects = instances(world, q, console.error),
    hud = {};
  const game = runtime(q, world, objects, hud);
  const tick = () => game.tick(1 / 60, 1.5);
  const press = (k) => {
    game.key(k, true);
    tick();
    game.key(k, false);
  };
  tick();
  assert.equal(hud.textContent, "Near");
  assert.ok(game.sim.bodies[0].body.velocity.y > 4);
  press("KeyE");
  assert.equal(hud.textContent, "Count 1");
  tick();
  assert.ok(game.camera.position.z > 6.5 && game.camera.position.z < 7.8);
  press("KeyE");
  assert.equal(hud.textContent, "Count 2");
  press("KeyR");
  press("KeyE");
  assert.equal(hud.textContent, "Count 1");
  assert.equal(JSON.stringify(q), json);
  game.dispose();
  objects.dispose();
});
test("clip time scale and one-shot playback, restart and teardown", () => {
  const root = new T.Group(),
    parent = new T.Group();
  parent.add(root);
  root.animations = [
    new T.AnimationClip("Move", 1, [
      new T.NumberKeyframeTrack(".position[x]", [0, 1], [0, 10]),
    ]),
  ];
  const p = {
    objects: [{ id: "model", clip: { index: 0, speed: 2, mode: "Once" } }],
  };
  const clips = playback(p, new Map([["model", parent]]));
  clips.update(0.25);
  assert.equal(root.position.x, 5);
  clips.update(1);
  assert.equal(root.position.x, 10);
  clips.reset();
  assert.equal(root.position.x, 0);
  clips.update(0.25);
  clips.dispose();
  assert.equal(root.position.x, 0);
});
