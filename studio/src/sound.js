export function sound() {
  let audio;
  function enable() {
    if (!globalThis.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  }
  function note(point, cam, hz) {
    if (!audio) return;
    const o = audio.createOscillator(),
      g = audio.createGain(),
      pan = audio.createPanner(),
      at = audio.currentTime;
    const v = cam.worldToLocal(point.clone());
    pan.positionX.value = v.x;
    pan.positionY.value = v.y;
    pan.positionZ.value = v.z;
    pan.refDistance = 3;
    o.frequency.value = hz;
    o.frequency.exponentialRampToValueAtTime(hz * 1.5, at + 0.13);
    g.gain.setValueAtTime(0.09, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.65);
    o.connect(g).connect(pan).connect(audio.destination);
    o.start();
    o.stop(at + 0.66);
  }
  return { enable, note, dispose: () => audio?.close() };
}
