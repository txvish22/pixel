import { compile } from "./logic.js";
import * as T from "three";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { kinds } from "./models.js";
import { entity, template, templates, body } from "./templates.js";
import { instances, record, dataUri, parseModel } from "./assets.js";
import { dispose } from "./world.js";
import { decode } from "./project.js";
import { storage } from "./storage.js";
const $ = (id) => document.getElementById(id);
export function workspace(ctx) {
  const { nav, canvas, message, hit, load, checkpoint } = ctx;
  const gizmo = new TransformControls(nav.camera, canvas),
    pivot = new T.Group(),
    helper = gizmo.getHelper();
  gizmo.setSize(0.74);
  let objects,
    selected = [],
    snap = false,
    drag,
    selectionBoxes = [],
    timer,
    mark,
    ready = true;
  const project = () => ctx.p,
    world = () => ctx.world,
    entries = () => project().objects;
  const find = (id) => entries().find((e) => e.id === id);
  const first = () => find(selected[0]);
  function button(parent, text, fn) {
    const el = document.createElement("button");
    el.textContent = text;
    el.onclick = fn;
    parent.append(el);
    return el;
  }
  function roots() {
    return selected.filter((id) => {
      let parent = find(id)?.parent;
      while (parent) {
        if (selected.includes(parent)) return false;
        parent = find(parent)?.parent;
      }
      return !!find(id);
    });
  }
  function descendants() {
    const ids = new Set(selected);
    for (let i = 0; i <= entries().length; i++) {
      const size = ids.size;
      for (const e of entries()) if (ids.has(e.parent)) ids.add(e.id);
      if (size === ids.size) break;
    }
    return ids;
  }
  function detach() {
    gizmo.detach();
    pivot.removeFromParent();
    helper.removeFromParent();
    objects?.dispose();
    for (const b of selectionBoxes) {
      b.removeFromParent();
      b.dispose();
    }
    selectionBoxes = [];
  }
  function refresh() {
    detach();
    objects = instances(world(), project(), message);
    world().scene.add(pivot, helper);
    selected = selected.filter(find);
    show();
    const current = objects;
    ready = false;
    objects.ready.then(() => {
      if (objects === current) {
        ready = true;
        if (first()?.kind === "Model") inspect();
        for (const b of selectionBoxes) b.update();
      }
    });
    renderAssets();
  }
  function select(id, multi = false) {
    if (!multi) selected = [];
    if (id)
      selected = selected.includes(id)
        ? selected.filter((i) => i !== id)
        : [id, ...selected];
    $("mode").value = "Off";
    $("mode").onchange();
    show();
  }
  function show() {
    gizmo.detach();
    for (const b of selectionBoxes) {
      b.removeFromParent();
      b.dispose();
    }
    selectionBoxes = [];
    if (first()) {
      const point = objects.nodes
        .get(first().id)
        .getWorldPosition(new T.Vector3());
      pivot.position.copy(point);
      pivot.scale.setScalar(1);
      pivot.rotation.set(0, 0, 0);
      pivot.updateMatrixWorld();
      gizmo.attach(pivot);
      for (const id of roots()) {
        const b = new T.BoxHelper(objects.nodes.get(id), 0xbfe886);
        b.material.depthTest = false;
        b.material.transparent = true;
        b.material.opacity = 0.58;
        b.renderOrder = 8;
        world().scene.add(b);
        selectionBoxes.push(b);
      }
    }
    const tree = $("tree");
    tree.replaceChildren();
    function list(parent, depth) {
      for (const e of entries())
        if ((e.parent ?? null) === parent) {
          const row = button(
            tree,
            (e.kind === "Group" ? "▾  " : "◇  ") + e.name,
            (ev) => select(e.id, ev.shiftKey || ev.ctrlKey),
          );
          row.style.paddingLeft = 8 + depth * 12 + "px";
          row.classList.toggle("active", selected.includes(e.id));
          row.oncontextmenu = (ev) => {
            ev.preventDefault();
            if (!selected.includes(e.id)) select(e.id);
            menu(ev);
          };
          list(e.id, depth + 1);
        }
    }
    list(null, 0);
    $("count").textContent = entries().length;
    inspect();
  }
  function change(fn) {
    checkpoint();
    fn();
    $("title").textContent = project().name;
    refresh();
    canvas.focus();
  }
  function inspect() {
    const box = $("inspector");
    box.replaceChildren();
    const e = first();
    function section(title) {
      const d = document.createElement("details"),
        s = document.createElement("summary");
      s.textContent = title;
      d.open = true;
      d.append(s);
      box.append(d);
      return d;
    }
    function input(parent, name, obj, key, type = "number", options) {
      const label = document.createElement("label");
      label.textContent = name;
      const el = document.createElement(options ? "select" : "input");
      if (options)
        for (const choice of options) el.add(new Option(choice, choice));
      else el.type = type;
      if (type === "number") el.step = "any";
      el.value = obj[key];
      el.onchange = () => {
        if (!el.value || !el.checkValidity()) {
          el.reportValidity();
          return;
        }
        change(
          () => (obj[key] = type === "number" ? Number(el.value) : el.value),
        );
      };
      label.append(el);
      parent.append(label);
      return el;
    }
    if (!e) {
      const a = section("Project");
      input(a, "Name", project(), "name", "text");
      button(a, "Use current view as home", () => {
        if (!nav.camera.isPerspectiveCamera)
          return message("Choose Perspective first");
        checkpoint();
        const camera = nav.camera;
        project().eye = camera.position.toArray();
        project().aim = camera
          .getWorldDirection(new T.Vector3())
          .multiplyScalar(12)
          .add(camera.position)
          .toArray();
        message("Reset view now returns here");
        canvas.focus();
      });
      const g = input(a, "Gravity", project(), "gravity");
      g.min = 1;
      g.max = 80;
      input(a, "Controller", project(), "controller", "text", [
        "First person",
        "Third person",
      ]);
      input(a, "Movement", project(), "layout", "text", ["WASD", "Arrows"]);
      return;
    }
    const data = section(
      e.kind +
        (selected.length > 1 ? " · " + selected.length + " selected" : ""),
    );
    input(data, "Name", e, "name", "text");
    for (const key of ["pos", "rot", "scale"]) {
      const title = document.createElement("p");
      title.textContent =
        { pos: "Position", rot: "Rotation °", scale: "Scale" }[key] +
        "   /   X   Y   Z";
      const row = document.createElement("div");
      row.className = "triplet";
      data.append(title, row);
      for (let i = 0; i < 3; i++) {
        const el = document.createElement("input");
        el.type = "number";
        el.step = key === "rot" ? 1 : 0.1;
        el.value = +e[key][i].toFixed(4);
        el.title = key + " " + "XYZ"[i];
        el.onchange = () => {
          if (el.value)
            change(() => {
              e[key][i] =
                key === "scale" ? Math.max(0.001, +el.value) : +el.value;
            });
        };
        row.append(el);
      }
    }
    const row = document.createElement("div");
    row.className = "row";
    data.append(row);
    for (const [name, fn] of Object.entries({
      Duplicate: duplicate,
      Delete: remove,
      Focus: focus,
    }))
      button(row, name, fn);
    if (e.kind !== "Group") {
      const physics = section("Rigid body");
      if (!e.physics)
        button(physics, "Add collider", () =>
          change(() => (e.physics = body("Static"))),
        );
      else {
        const cfg = e.physics;
        input(physics, "Motion", cfg, "type", "text", [
          "Static",
          "Dynamic",
          "Off",
        ]);
        input(physics, "Collider", cfg, "shape", "text", ["Box", "Sphere"]);
        if (cfg.type === "Dynamic") {
          input(physics, "Mass", cfg, "mass").min = 0.05;
          input(physics, "Constraint", cfg, "constraint", "text", [
            "Free",
            "Pin",
          ]);
        }
        for (const k of ["friction", "bounce", "damping"]) {
          let el = input(physics, k, cfg, k);
          el.min = 0;
          el.max = 1;
          el.step = 0.01;
        }
      }
      const logic = section("Gameplay");
      if (e.action === undefined)
        button(logic, "Edit actions", () =>
          change(() => {
            e.action = e.kind === "Relic" ? "Collect" : "None";
            e.animation = "None";
            e.particles = "Off";
            e.radius ??= 1.55;
          }),
        );
      else {
        input(logic, "Action", e, "action", "text", [
          "None",
          "Collect",
          "Spawn",
          "Message",
          "Switch",
        ]);
        if (["Collect", "Switch", "Message"].includes(e.action)) {
          const radius = input(logic, "Radius", e, "radius");
          radius.value = e.radius ?? 1.55;
          radius.min = 0.2;
          if (e.action !== "Collect") {
            const txt = input(logic, "Message", e, "text", "text");
            txt.value = e.text ?? e.name;
          }
        }
        input(logic, "Animation", e, "animation", "text", [
          "None",
          "Spin",
          "Float",
        ]).value = e.animation ?? "None";
        input(logic, "Particles", e, "particles", "text", ["Off", "On"]).value =
          e.particles ?? "Off";
      }
      const program = section("Event script");
      program.open = !!e.script;
      const source = document.createElement("textarea");
      source.value = e.script ?? "";
      source.maxLength = 4096;
      source.placeholder =
        "enter say Welcome\nuse add visits 1\nuse say Visits {visits}";
      source.spellcheck = false;
      source.setAttribute("aria-label", "Event script");
      program.append(source);
      const status = document.createElement("p");
      status.textContent =
        "Use start, enter, exit, use, collect or finish. One instruction per line.";
      button(program, "Apply script", () => {
        try {
          const value = source.value.trim();
          compile(value);
          checkpoint();
          e.script = value;
          e.radius ??= 1.55;
          schedule();
          status.textContent = value
            ? "Applied to " + e.name
            : "Script cleared";
          message(status.textContent);
        } catch (err) {
          status.textContent = err.message;
          source.focus();
        }
      });
      source.oninput = () => {
        status.textContent =
          "Unapplied edits · Apply before leaving this object";
      };
      program.append(status);
      const guide = document.createElement("details"),
        summary = document.createElement("summary"),
        example = document.createElement("pre");
      summary.textContent = "Script reference";
      example.textContent = [
        "start set score 0",
        "enter say Welcome",
        "exit note 440",
        "use add score 1",
        "use if score >= 3 say Won",
        "use say Score {score}",
        "collect view third",
        "finish view first",
        "enter launch 7",
        "use impulse 0 8 0",
      ].join("\n");
      guide.append(summary, example);
      program.append(guide);
      if (!["Switch", "Message", "Collect"].includes(e.action)) {
        const range = input(program, "Radius", e, "radius");
        range.value = e.radius ?? 1.55;
        range.min = 0.2;
      }
      if (e.kind === "Model") {
        const clips = objects.nodes.get(e.id)?.children[0]?.animations ?? [];
        if (clips.length) {
          const panel = section("Clip playback"),
            choice = document.createElement("select");
          choice.add(new Option("Off", "-1"));
          clips.forEach((clip, index) =>
            choice.add(
              new Option(
                (clip.name || "Clip " + (index + 1)) +
                  " · " +
                  clip.duration.toFixed(2) +
                  " s",
                String(index),
              ),
            ),
          );
          choice.value = String(e.clip?.index ?? -1);
          choice.onchange = () =>
            change(() => {
              if (choice.value === "-1") delete e.clip;
              else e.clip = { index: +choice.value, speed: 1, mode: "Loop" };
            });
          panel.append(choice);
          if (e.clip) {
            input(panel, "Repeat", e.clip, "mode", "text", [
              "Loop",
              "Once",
              "Ping pong",
            ]);
            const speed = input(panel, "Speed", e.clip, "speed");
            speed.min = 0.1;
            speed.max = 4;
          }
        }
      }
      const m = section("Surface");
      if (!e.material)
        button(m, "Override material", () =>
          change(
            () =>
              (e.material = {
                color: "#d4c4a2",
                roughness: 0.54,
                metalness: 0.1,
                maps: {},
              }),
          ),
        );
      else {
        input(m, "Colour", e.material, "color", "color");
        for (const k of ["roughness", "metalness"]) {
          const el = input(m, k, e.material, k);
          el.min = 0;
          el.max = 1;
          el.step = 0.05;
        }
        const select = document.createElement("select");
        for (const k of [
          "map",
          "normalMap",
          "roughnessMap",
          "metalnessMap",
          "displacementMap",
        ])
          select.add(new Option(k, k));
        m.append(select);
        const file = document.createElement("input");
        file.type = "file";
        file.accept = "image/png,image/jpeg,image/webp";
        file.onchange = async () => {
          try {
            const f = file.files[0],
              data = await dataUri(f),
              id = crypto.randomUUID();
            change(() => {
              project().assets[id] = { name: f.name, data };
              e.material.maps[select.value] = id;
            });
          } catch (err) {
            message(err.message);
          }
        };
        button(m, "Load image", () => file.click());
        button(m, "Restore original", () => change(() => delete e.material));
      }
    }
  }
  function add(kind, point, asset, file) {
    const cam = nav.camera;
    let v =
      point ||
      cam
        .getWorldDirection(new T.Vector3())
        .multiplyScalar(8)
        .add(cam.position);
    if (!point) v.y = world().land.height(v.x, v.z);
    const e = entity(kind, v.toArray());
    if (asset) {
      e.asset = asset;
      e.name = (file ?? project().assets[asset]).name;
    }
    change(() => {
      if (file) project().assets[asset] = file;
      entries().push(e);
      selected = [e.id];
    });
    $("mode").value = "Off";
    $("mode").onchange();
  }
  function renderAssets() {
    const box = $("assets");
    box.replaceChildren();
    function item(name, kind, id) {
      if (!name.toLowerCase().includes($("search").value.toLowerCase())) return;
      const category = id
        ? "Imported"
        : [
              "Aspen",
              "Windfall",
              "Beech",
              "Bracken",
              "Pine",
              "Grass",
              "Palm",
              "Rock",
              "Fern",
            ].includes(kind)
          ? "Nature"
          : [
                "Lodge",
                "Pier",
                "Mooring",
                "Arch",
                "Column",
                "Wall",
                "Tower",
                "Avenue",
                "Pavilion",
              ].includes(kind)
            ? "Structures"
            : "Props";
      if ($("collection").value !== "All" && $("collection").value !== category)
        return;
      const el = button(box, name, () => add(kind, null, id));
      el.dataset.section = category;
      el.title = name + " · Click to place or drag onto terrain";
      el.draggable = true;
      el.ondragstart = (e) =>
        e.dataTransfer.setData("application/pixel", JSON.stringify([kind, id]));
    }
    for (const kind of kinds) item(kind, kind);
    for (const [id, file] of Object.entries(project().assets))
      if (file.model) item(file.name, "Model", id);
  }
  $("search").oninput = renderAssets;
  $("collection").onchange = renderAssets;
  canvas.ondragover = (e) => e.preventDefault();
  canvas.ondrop = (e) => {
    if (ctx.playing) return;
    e.preventDefault();
    const payload = e.dataTransfer.getData("application/pixel");
    if (!payload) return;
    const [kind, id] = JSON.parse(payload),
      pt = hit(e, [world().ground])?.point;
    if (pt && (kinds.includes(kind) || project().assets[id])) add(kind, pt, id);
  };
  $("import").onclick = () => $("model").click();
  $("model").onchange = async (ev) => {
    const f = ev.target.files[0],
      p = project();
    ev.target.value = "";
    try {
      const file = { name: f.name, data: await dataUri(f), model: true };
      const preview = await parseModel(file);
      dispose(preview);
      if (p !== project()) return;
      const id = crypto.randomUUID();
      $("collection").value = "Imported";
      $("search").value = "";
      add("Model", null, id, file);
      message("Imported " + f.name);
    } catch (err) {
      message(err.message);
    }
  };
  function focus() {
    if (!first()) return;
    const b = new T.Box3().setFromObject(objects.nodes.get(first().id));
    const c = b.getCenter(new T.Vector3()),
      r = Math.max(1, b.getSize(new T.Vector3()).length() * 0.85);
    nav.reset(
      c
        .clone()
        .add(new T.Vector3(0.5, 0.42, 1).multiplyScalar(r))
        .toArray(),
      c.toArray(),
    );
    $("view").value = "Perspective";
    canvas.focus();
  }
  function duplicate() {
    if (!first()) return;
    const ids = descendants(),
      map = new Map([...ids].map((id) => [id, crypto.randomUUID()]));
    change(() => {
      const copies = entries()
        .filter((e) => ids.has(e.id))
        .map((e) => {
          const n = structuredClone(e);
          n.id = map.get(e.id);
          if (map.has(e.parent)) n.parent = map.get(e.parent);
          else {
            n.pos[0] += 1;
            n.name += " copy";
          }
          return n;
        });
      selected = roots().map((id) => map.get(id));
      entries().push(...copies);
    });
  }
  function remove() {
    if (!first()) return;
    const ids = descendants();
    change(() => {
      project().objects = entries().filter((e) => !ids.has(e.id));
      selected = [];
    });
  }
  $("group").onclick = () => {
    if (!first()) return;
    const ids = roots(),
      g = entity("Group", pivot.position.toArray());
    change(() => {
      const parent = new T.Group();
      parent.position.copy(pivot.position);
      parent.updateMatrixWorld();
      for (const id of ids) {
        const o = objects.nodes.get(id);
        parent.attach(o);
        const e = find(id);
        record(o, e);
        e.parent = g.id;
        objects.pool.add(o);
      }
      entries().push(g);
      selected = [g.id];
    });
  };
  $("ungroup").onclick = () => {
    const g = first();
    if (g?.kind !== "Group") return message("Select a group first");
    change(() => {
      selected = [];
      for (const e of entries())
        if (e.parent === g.id) {
          const o = objects.nodes.get(e.id);
          objects.pool.attach(o);
          record(o, e);
          e.parent = null;
          selected.push(e.id);
        }
      project().objects = entries().filter((e) => e.id !== g.id);
    });
  };
  gizmo.addEventListener("mouseDown", () => {
    checkpoint();
    pivot.updateMatrixWorld();
    drag = {
      inverse: pivot.matrixWorld.clone().invert(),
      matrices: roots().map((id) => [
        id,
        objects.nodes.get(id).matrixWorld.clone(),
      ]),
    };
  });
  gizmo.addEventListener("objectChange", () => {
    if (!drag) return;
    pivot.updateMatrixWorld();
    for (const [id, matrix] of drag.matrices) {
      const o = objects.nodes.get(id);
      o.parent.matrixWorld
        .clone()
        .invert()
        .multiply(pivot.matrixWorld)
        .multiply(drag.inverse)
        .multiply(matrix)
        .decompose(o.position, o.quaternion, o.scale);
      record(o, find(id));
      o.updateMatrixWorld(true);
    }
    for (const b of selectionBoxes) b.update();
  });
  gizmo.addEventListener("mouseUp", () => {
    drag = null;
    inspect();
    schedule();
  });
  const modes = ["translate", "rotate", "scale"];
  for (const mode of modes)
    $(mode).onclick = () => {
      gizmo.setMode(mode);
      modes.forEach((k) => $(k).classList.toggle("active", k === mode));
      $("mode").value = "Off";
      $("mode").onchange();
    };
  $("snap").onclick = () => {
    snap = !snap;
    $("snap").classList.toggle("active", snap);
    gizmo.setTranslationSnap(snap ? 1 : null);
    gizmo.setRotationSnap(snap ? Math.PI / 12 : null);
    gizmo.setScaleSnap(snap ? 0.1 : null);
  };
  $("focus").onclick = focus;
  canvas.addEventListener("pointerdown", (ev) => {
    if (ctx.playing) return;
    if (ev.button === 2) {
      mark = [ev.clientX, ev.clientY];
      return;
    }
    if (ev.button || gizmo.dragging || $("mode").value !== "Off") return;
    let o = hit(ev, [objects.pool])?.object;
    while (o && !o.userData.id) o = o.parent;
    select(o?.userData.id, ev.shiftKey || ev.ctrlKey);
  });
  function menu(ev) {
    const target = $("context");
    target.replaceChildren();
    for (const [label, fn] of Object.entries({
      Focus: focus,
      Duplicate: duplicate,
      Delete: remove,
      Group: $("group").onclick,
    }))
      button(target, label, () => {
        target.hidden = true;
        fn();
      });
    target.style.left = Math.min(innerWidth - 160, ev.clientX) + "px";
    target.style.top = Math.min(innerHeight - 160, ev.clientY) + "px";
    target.hidden = false;
  }
  canvas.addEventListener("pointerup", (ev) => {
    if (
      !ctx.playing &&
      ev.button === 2 &&
      mark &&
      first() &&
      Math.hypot(ev.clientX - mark[0], ev.clientY - mark[1]) < 4
    )
      menu(ev);
  });
  window.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#context")) $("context").hidden = true;
  });
  function store(key) {
    return storage("put", key, JSON.stringify(project())).catch((err) => {
      message("Storage error · " + err.message);
      return null;
    });
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => store("Recovery"), 600);
  }
  $("local").onclick = async () => {
    if (await store("Project · " + project().name))
      message("Saved locally · " + project().name);
  };
  $("new").onclick = async () => {
    $("launcher").showModal();
    const recent = $("recent");
    recent.replaceChildren();
    try {
      for (const key of await storage("list"))
        button(recent, key, async () => {
          try {
            load(decode(await storage("get", key)));
            $("launcher").close();
          } catch (err) {
            message(err.message);
          }
        });
    } catch (err) {
      message(err.message);
    }
  };
  for (const name of templates)
    button($("templates"), name, () => {
      $("launcher").close();
      load(template(name));
    });
  $("dock").onclick = () =>
    document.querySelector("main").classList.toggle("compact");
  for (const bar of document.querySelectorAll(".split")) {
    const panel = $(bar.dataset.for);
    bar.onpointerdown = (e) => bar.setPointerCapture(e.pointerId);
    bar.onpointermove = (e) => {
      if (bar.hasPointerCapture(e.pointerId))
        panel.style.width =
          Math.max(
            175,
            Math.min(
              innerWidth * 0.36,
              panel.id === "left" ? e.clientX : innerWidth - e.clientX,
            ),
          ) + "px";
    };
  }
  $("consoleBtn").onclick = () => $("console").showModal();
  const commands = { Duplicate: duplicate, Delete: remove, Focus: focus };
  for (const id of [
    "new",
    "open",
    "save",
    "local",
    "undo",
    "redo",
    "group",
    "ungroup",
    "import",
    "translate",
    "rotate",
    "scale",
    "snap",
    "home",
    "full",
    "dock",
    "consoleBtn",
  ])
    commands[$(id).textContent] = () => $(id).click();
  for (const k of kinds) commands["Add " + k] = () => add(k);
  $("query").oninput = () => {
    $("results").replaceChildren();
    for (const [key, fn] of Object.entries(commands))
      if (key.toLowerCase().includes($("query").value.toLowerCase()))
        button($("results"), key, () => {
          $("palette").close();
          fn();
        });
  };
  $("query").onkeydown = (e) => {
    if (e.key === "Enter") $("results").firstChild?.click();
  };
  $("commands").onclick = () => {
    $("query").value = "";
    $("query").oninput();
    $("palette").showModal();
    $("query").focus();
  };
  window.addEventListener("keydown", (e) => {
    if (ctx.playing) return;
    if (
      e.target.matches?.("input,textarea,select") ||
      document.querySelector("dialog[open]")
    )
      return;
    const fn = {
      CtrlKeyD: duplicate,
      CtrlKeyK: $("commands").onclick,
      CtrlKeyG: $("group").onclick,
      Delete: remove,
      KeyF: focus,
      Digit1: $("translate").onclick,
      Digit2: $("rotate").onclick,
      Digit3: $("scale").onclick,
    }[(e.ctrlKey ? "Ctrl" : "") + e.code];
    if (fn) {
      e.preventDefault();
      fn();
    }
  });
  return {
    suspend() {
      gizmo.enabled = false;
      helper.visible = false;
      for (const b of selectionBoxes) b.visible = false;
    },
    detach,
    refresh,
    schedule,
    get objects() {
      return objects;
    },
    get ready() {
      return ready;
    },
    tick() {
      gizmo.camera = nav.camera;
      helper.visible = !!first() && $("mode").value === "Off";
      gizmo.enabled = helper.visible;
    },
  };
}
