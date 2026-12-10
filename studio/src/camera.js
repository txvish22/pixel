import * as T from "three";
import { clamp } from "./terrain.js";
export function controls(canvas) {
  let camera = new T.PerspectiveCamera(57, 1, 0.08, 900),
    drag = 0,
    keys = new Set(),
    velocity = new T.Vector3(),
    pivot = new T.Vector3(),
    distance = 33;
  function reset(p = [6, 7.6, 28], q = [-3, 6, -10]) {
    camera = new T.PerspectiveCamera(57, 1, 0.08, 900);
    camera.rotation.order = "YXZ";
    camera.position.fromArray(p);
    pivot.fromArray(q);
    camera.lookAt(pivot);
    velocity.setScalar(0);
    distance = camera.position.distanceTo(pivot);
  }
  reset();
  function view(name) {
    if (name === "Perspective") return reset();
    camera = new T.OrthographicCamera(-30, 30, 30, -30, 0.05, 900);
    camera.position.copy(pivot).add(
      new T.Vector3(
        ...{
          Top: [0, 180, 0.001],
          Rear: [0, 0, -180],
          Side: [180, 0, 0],
          Front: [0, 0, 180],
        }[name],
      ),
    );
    camera.lookAt(pivot);
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.addEventListener("pointerdown", (e) => {
    if (document.body.classList.contains("playing")) return;
    canvas.focus();
    if (e.button) {
      canvas.setPointerCapture(e.pointerId);
      drag = e.button;
    }
  });
  canvas.addEventListener("lostpointercapture", () => (drag = 0));
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (drag === 1 || camera.isOrthographicCamera) {
      let v = new T.Vector3(-e.movementX, e.movementY, 0)
        .applyQuaternion(camera.quaternion)
        .multiplyScalar(0.028 / camera.zoom);
      camera.position.add(v);
      pivot.add(v);
      return;
    }
    camera.rotation.y -= e.movementX * 0.003;
    camera.rotation.x = clamp(
      camera.rotation.x - e.movementY * 0.003,
      -1.55,
      1.55,
    );
    let v = camera.getWorldDirection(new T.Vector3()).multiplyScalar(distance);
    if (e.altKey) camera.position.copy(pivot).sub(v);
    else pivot.copy(camera.position).add(v);
  });
  canvas.onwheel = (e) => {
    if (document.body.classList.contains("playing")) return;
    if (camera.isOrthographicCamera)
      camera.zoom = clamp(camera.zoom * Math.exp(-e.deltaY * 0.001), 0.15, 45);
    else camera.translateZ(e.deltaY * 0.014);
  };
  window.addEventListener("keydown", (e) => {
    if (document.activeElement === canvas && !e.ctrlKey) keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("blur", () => keys.clear());
  window.addEventListener("blur", () => keys.clear());
  function tick(dt, p) {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    if (camera.isPerspectiveCamera) {
      camera.aspect = aspect;
      camera.fov = p.fov;
    } else {
      camera.left = -30 * aspect;
      camera.right = 30 * aspect;
    }
    camera.updateProjectionMatrix();
    const axis = (a, b) =>
      Number(keys.has("Key" + a)) - Number(keys.has("Key" + b));
    const v = new T.Vector3(axis("D", "A"), 0, axis("S", "W")).applyQuaternion(
      camera.quaternion,
    );
    v.y += axis("E", "Q");
    v.normalize().multiplyScalar(p.speed * (keys.has("ShiftLeft") ? 3 : 1));
    velocity.lerp(v, 1 - Math.exp(-12 * dt));
    camera.position.addScaledVector(velocity, dt);
    pivot.addScaledVector(velocity, dt);
  }
  return {
    reset,
    view,
    tick,
    get camera() {
      return camera;
    },
    keys,
  };
}
