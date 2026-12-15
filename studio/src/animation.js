import * as T from "three";

// The GLTF scene is mounted under an entity transform so a clip can animate its
// own root without overwriting transforms owned by the physics simulation.
export function playback(project, nodes) {
  const players = [];
  for (const entity of project.objects) {
    if (!entity.clip) continue;
    const root = nodes.get(entity.id)?.children[0];
    const clip = root?.animations?.[entity.clip.index];
    if (!clip) continue;
    const mixer = new T.AnimationMixer(root);
    const action = mixer.clipAction(clip);
    action.timeScale = entity.clip.speed;
    if (entity.clip.mode === "Once") {
      action.clampWhenFinished = true;
      action.setLoop(T.LoopOnce, 1);
    } else if (entity.clip.mode === "Ping pong")
      action.setLoop(T.LoopPingPong, Infinity);
    action.play();
    players.push({ mixer, action, root });
  }
  return {
    update(dt) {
      for (const { mixer } of players) mixer.update(dt);
    },
    reset() {
      for (const { action, mixer } of players) {
        action.reset().play();
        mixer.setTime(0);
      }
    },
    dispose() {
      for (const { mixer, root } of players) {
        mixer.stopAllAction();
        mixer.uncacheRoot(root);
      }
    },
  };
}
