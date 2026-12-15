import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Hierarchical walking rig with the origin at the lower collision sphere.
export function hiker() {
  const root = new T.Group(),
    spine = new T.Group();
  root.add(spine);
  spine.position.y = 0.48;
  const jacket = 0xb55f26,
    charcoal = 0x292f32,
    boots = 0x332a24,
    straps = 0x202921,
    pack = 0x56624b;
  const materials = new Map(),
    joints = [];
  function add(parent, geometry, color, x, y, z) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.83 }),
      );
    const m = new T.Mesh(geometry, materials.get(color));
    m.castShadow = m.receiveShadow = true;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function joint(parent, x, y, z) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 2, r);
  const capsule = (r, l) => new T.CapsuleGeometry(r, l, 5, 12);
  add(spine, box(0.42, 0.56, 0.29, 0.117), jacket, 0, 0.242, 0);
  add(spine, box(0.36, 0.2, 0.26, 0.092), charcoal, 0, -0.024, 0);
  add(spine, capsule(0.126, 0.095), 0x71482e, 0, 0.632, -0.044);
  add(
    spine,
    new T.SphereGeometry(0.15, 20, 12, 0, Math.PI * 2, 0, 1.91),
    charcoal,
    0,
    0.69,
    -0.037,
  );
  add(
    spine,
    new T.CylinderGeometry(0.15, 0.151, 0.051, 20),
    0x454844,
    0,
    0.657,
    -0.037,
  );
  add(spine, box(0.35, 0.16, 0.34, 0.075), jacket, 0, 0.48, 0.025);
  add(spine, box(0.35, 0.455, 0.194, 0.066), pack, 0, 0.26, 0.204);
  add(spine, box(0.29, 0.19, 0.094, 0.035), 0x393f30, 0, 0.175, 0.314);
  add(
    spine,
    new T.CylinderGeometry(0.073, 0.073, 0.42, 16),
    0x38555a,
    0,
    0.49,
    0.255,
  ).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    add(
      spine,
      box(0.038, 0.46, 0.039, 0.01),
      straps,
      side * 0.106,
      0.29,
      0.307,
    );
    add(
      spine,
      box(0.064, 0.069, 0.42, 0.03),
      straps,
      side * 0.14,
      0.493,
      0.023,
    );
    const hip = joint(root, 0.105 * side, 0.45, 0),
      knee = joint(hip, 0, -0.365, 0);
    add(hip, capsule(0.096, 0.226), charcoal, 0, -0.174, 0);
    add(knee, capsule(0.079, 0.24), 0x353c40, 0, -0.154, 0);
    add(knee, box(0.166, 0.15, 0.266, 0.048), boots, 0, -0.382, -0.043);
    const arm = joint(spine, 0.235 * side, 0.415, 0.002),
      elbow = joint(arm, 0, -0.275, 0);
    add(arm, capsule(0.089, 0.176), jacket, 0, -0.117, 0);
    add(elbow, capsule(0.074, 0.165), jacket, 0, -0.132, 0);
    add(elbow, capsule(0.066, 0.076), charcoal, 0, -0.294, 0);
    arm.rotation.z = side * 0.108;
    joints.push({ side, hip, knee, arm, elbow });
  }
  let phase = 0,
    stride = 0;
  function update(dt, yaw, body, grounded) {
    const speed = Math.hypot(body.velocity.x, body.velocity.z);
    stride = T.MathUtils.damp(stride, Math.min(1, speed / 4.5), 14, dt);
    if (grounded) phase += dt * speed * 2.25;
    root.rotation.y = yaw;
    spine.position.y = 0.48 + Math.sin(2 * phase) * 0.026 * stride;
    spine.rotation.x = -0.09 * stride;
    spine.rotation.y = 0.095 * stride * Math.cos(phase);
    for (const { side, hip, knee, arm, elbow } of joints) {
      const swing = Math.sin(phase) * stride * side;
      hip.rotation.x = grounded
        ? 0.59 * swing + 0.12 * stride
        : 0.29 + 0.25 * side;
      knee.rotation.x = grounded
        ? -0.82 * Math.max(0, -side * Math.cos(phase)) * stride
        : -0.73;
      arm.rotation.x = grounded ? -0.5 * swing : 0.32;
      elbow.rotation.x = 0.3 + 0.35 * stride;
    }
  }
  return { root, update };
}
