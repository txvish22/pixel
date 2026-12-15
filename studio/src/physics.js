import * as C from "cannon-es";
import * as T from "three";
import { clamp } from "./terrain.js";
export function simulation(p, land, nodes) {
  const world = new C.World({
    gravity: new C.Vec3(0, -clamp(p.gravity ?? 15, 1, 80), 0),
    allowSleep: true,
  });
  world.broadphase = new C.SAPBroadphase(world);
  const floor = new C.Body({
    mass: 0,
    material: new C.Material({ friction: 0.82, restitution: 0.45 }),
  });
  if (p.flat && !p.edits.some((e) => !["Paint", "Texture"].includes(e.mode))) {
    floor.addShape(new C.Plane());
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  } else {
    const n = p.resolution,
      pos = land.g.attributes.position;
    const data = Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => pos.getY(i * (n + 1) + j)),
    );
    floor.addShape(new C.Heightfield(data, { elementSize: 320 / n }));
    // Map heightfield axes to +Z, +X, +Y. Swapping rows/columns preserves
    // the same triangle diagonal as PlaneGeometry, even on sculpted slopes.
    floor.quaternion.set(-0.5, -0.5, -0.5, 0.5);
    floor.position.set(-160, 0, -160);
  }

  world.addBody(floor);
  const bodies = [];
  for (const e of p.objects) {
    const config = e.physics;
    if (!config || config.type === "Off" || e.kind === "Group") continue;
    const node = nodes.get(e.id),
      box = new T.Box3().setFromObject(node);
    if (box.isEmpty()) continue;
    const center = box.getCenter(new T.Vector3()),
      half = box
        .getSize(new T.Vector3())
        .multiplyScalar(0.5)
        .max(new T.Vector3(0.025, 0.025, 0.025));
    const dynamic = config.type === "Dynamic";
    const body = new C.Body({
      mass: dynamic ? clamp(config.mass, 0.05, 10000) : 0,
      linearDamping: clamp(config.damping, 0, 0.99),
      material: new C.Material({
        friction: clamp(config.friction),
        restitution: clamp(config.bounce),
      }),
    });
    const sphere = config.shape === "Sphere",
      radius = Math.max(...half);
    body.addShape(
      sphere ? new C.Sphere(radius) : new C.Box(new C.Vec3(...half)),
    );
    body.position.copy(center);
    world.addBody(body);
    const origin = node.getWorldPosition(new T.Vector3()),
      offset = origin.sub(center),
      q = node.getWorldQuaternion(new T.Quaternion());
    if (dynamic && config.constraint === "Pin") {
      const anchor = new C.Body({
        mass: 0,
        position: new C.Vec3(center.x, center.y + half.y, center.z),
      });
      world.addBody(anchor);
      world.addConstraint(
        new C.PointToPointConstraint(
          body,
          new C.Vec3(0, half.y, 0),
          anchor,
          new C.Vec3(),
        ),
      );
    }
    bodies.push({ body, dynamic, node, offset, q, sphere, half, radius });
  }
  const player = new C.Body({
    collisionFilterGroup: 2,
    mass: 65,
    fixedRotation: true,
    linearDamping: 0.08,
    allowSleep: false,
    material: new C.Material({ friction: 0, restitution: 0 }),
  });
  player.addShape(new C.Sphere(0.38));
  player.addShape(new C.Sphere(0.38), new C.Vec3(0, 0.86, 0));
  world.addBody(player);
  const spawn = p.objects.find((e) => e.action === "Spawn");
  const start = spawn
    ? nodes.get(spawn.id).getWorldPosition(new T.Vector3())
    : new T.Vector3(0, land.height(0, p.flat ? 6 : 23), p.flat ? 6 : 23);
  const ray = new C.RaycastResult(),
    from = new C.Vec3(),
    to = new C.Vec3();
  function cameraDistance(eye, desired) {
    from.copy(eye);
    to.copy(desired);
    return world.raycastClosest(from, to, { collisionFilterMask: 1 }, ray)
      ? Math.max(0.03, ray.distance - 0.22)
      : eye.distanceTo(desired);
  }
  function reset() {
    player.position.set(start.x, start.y + 0.43, start.z);
    player.velocity.setZero();
    player.angularVelocity.setZero();
    player.aabbNeedsUpdate = true;
  }
  reset();
  let grounded = false;
  function advance(dt, x, z, jump) {
    const k = 1 - Math.exp(-dt * 16);
    player.velocity.x += (x - player.velocity.x) * k;
    player.velocity.z += (z - player.velocity.z) * k;
    if (jump && grounded) player.velocity.y = 6.4;
    world.step(1 / 60, Math.min(dt, 0.1), 6);
    grounded = world.contacts.some(
      (c) =>
        (c.bi === player && c.ni.y < -0.55) ||
        (c.bj === player && c.ni.y > 0.55),
    );
    if (
      player.position.y < -23 ||
      Math.max(Math.abs(player.position.x), Math.abs(player.position.z)) > 155
    )
      reset();
    for (const { body, dynamic, node, offset, q } of bodies)
      if (dynamic) {
        const rot = new T.Quaternion().copy(body.quaternion);
        node.position.copy(
          node.parent.worldToLocal(
            offset.clone().applyQuaternion(rot).add(body.position),
          ),
        );
        node.quaternion
          .copy(node.parent.getWorldQuaternion(new T.Quaternion()).invert())
          .multiply(rot)
          .multiply(q);
        node.updateMatrixWorld();
      }
  }
  return {
    advance,
    cameraDistance,
    player,
    bodies,
    world,
    reset,
    get grounded() {
      return grounded;
    },
  };
}
