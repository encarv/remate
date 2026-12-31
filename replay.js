// The replay of a great point: the last seconds of the ball and of every body are kept, and played back slowly from beside the net.
import * as THREE from 'three';

const KEPT = 540, BEFORE = 1.35, AFTER = 0.85, SLOW = 0.42; // frames kept, seconds shown around the hit, and how slow

export function buildReplay(athletes, ball, camera) {
  const BONES = athletes[0].bones.length, HIPS = athletes[0].bones.findIndex((b) => b.name === 'pelvis'), ONE = 8 + BONES * 4, SIZE = 1 + 7 + ONE * athletes.length;
  const kept = Array.from({ length: KEPT }, () => new Float32Array(SIZE)), a = new THREE.Quaternion(), b = new THREE.Quaternion();
  let head = 0, count = 0, clip = null, t = 0;
  const frame = (i) => kept[(head - count + i + KEPT * 2) % KEPT];
  return {
    get on() { return !!clip; },
    get left() { return clip ? (clip.to - t) / SLOW : 0; },
    forget() { count = 0; },
    keep(time) {
      const f = kept[head];
      f[0] = time;
      ball.position.toArray(f, 1);
      ball.quaternion.toArray(f, 4);
      let k = 8;
      for (const { model, bones } of athletes) {
        model.position.toArray(f, k);
        f[k + 3] = model.rotation.y;
        bones[HIPS].position.toArray(f, k + 4);
        f[k + 7] = model.rotation.x; // on his back
        for (let i = 0; i < BONES; i++) bones[i].quaternion.toArray(f, k + 8 + i * 4);
        k += ONE;
      }
      head = (head + 1) % KEPT;
      count = Math.min(KEPT, count + 1);
    },
    start({ at, x, z }) { // the hit: when and where
      t = Math.max(frame(0)[0], at - BEFORE);
      clip = { to: Math.min(frame(count - 1)[0], at + AFTER), i: 0 };
      const s = x > 0 ? -1 : 1; // from the open side of the court, on the other half of the net
      camera.position.set(x + s * 5.2, 2.5, z > 0 ? -2.4 : 2.4);
      camera.lookAt(x, 2.1, z * 0.6);
    },
    stop() { clip = null; },
    play(dt) {
      t += dt * SLOW;
      if (t >= clip.to) { clip = null; return; }
      while (clip.i < count - 2 && frame(clip.i + 1)[0] <= t) clip.i++;
      const p = frame(clip.i), q = frame(clip.i + 1), u = Math.max(0, Math.min(1, (t - p[0]) / (q[0] - p[0] || 1))), mix = (k) => p[k] + (q[k] - p[k]) * u;
      const turn = (out, k) => out.copy(a.fromArray(p, k)).slerp(b.fromArray(q, k), u);
      ball.position.set(mix(1), mix(2), mix(3));
      turn(ball.quaternion, 4);
      let k = 8;
      for (const { model, bones } of athletes) {
        model.position.set(mix(k), mix(k + 1), mix(k + 2));
        model.rotation.y = p[k + 3] + Math.atan2(Math.sin(q[k + 3] - p[k + 3]), Math.cos(q[k + 3] - p[k + 3])) * u;
        bones[HIPS].position.set(mix(k + 4), mix(k + 5), mix(k + 6));
        model.rotation.x = mix(k + 7);
        for (let i = 0; i < BONES; i++) turn(bones[i].quaternion, k + 8 + i * 4);
        k += ONE;
      }
    },
  };
}
