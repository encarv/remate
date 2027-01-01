// The people in the stands. Ten bodies from assets/models/fans.glb, a few hundred triangles each, drawn many times. The shape of each one is his own:
// how much of every pose of the model he is in, so that he can sit, turn his head to the ball, clap, get up or film, and pass from one to the next.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inBar, POTS, potsFor } from './sound.js';

const SHIRTS = [0xf0ece2, 0xe0362c, 0xf0b429, 0x3f74d8, 0x2f9e6a, 0xd8dbe0, 0xc9402f, 0xf08a3c, 0x8a93a6];
const LEGS = [0x2c3e5c, 0x1b2230, 0x4a4a50, 0x35506e, 0x6e6250];
const POSES = ['open', 'shut', 'up', 'one', 'phone', 'head', 'talk', 'left', 'right', 'stand'], AT = Object.fromEntries(POSES.map((n, i) => [n, i + 1])); // the first number is the body as it is
const HELD = 220, FLASHES = 32, FLASH = 0.16; // the most of each at once, and how long a flash lasts
const rnd = (a, b) => a + Math.random() * (b - a);
// One of several, each with its share. What is left of 1 is the last.
const pick = (...shares) => { let r = Math.random(); return shares.find(([, s]) => (r -= s) < 0)?.[0] ?? shares.at(-1)[0]; };

export function buildCrowd(scene, seats) { // seats: [x, y, z], y the step under his feet
  const fans = seats.map(([x, y, z]) => {
    const yaw = z < -16 ? 0 : -Math.sign(x) * Math.PI / 2;
    return { x: x + Math.sin(yaw) * 0.2, y, z: z + Math.cos(yaw) * 0.2, yaw, own: Math.random(), pot: Math.random() < 0.35, size: rnd(0.93, 1.05), side: pick(['home', 0.6], ['away', 0.17], ['none', 1]),
      mode: 'sit', until: rnd(0, 8), next: null, flashAt: 0, friend: Math.random() < 0.5 ? 'left' : 'right', now: new Float32Array(POSES.length + 1).fill(0), gaze: 0 };
  });
  for (const f of fans) if (f.x > 0 && f.y < 1.7 && Math.abs(f.z + 6) < 2.2) Object.assign(f, { band: true, side: 'home', mode: 'pots' }); // the drummers, together, who never sit
  const meshes = [], m4 = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), size = new THREE.Vector3(), want = new Float32Array(POSES.length + 1);
  let time = 0;

  const things = (shape, ...colors) => {
    const m = new THREE.InstancedMesh(shape, colors.map((color) => new THREE.MeshBasicMaterial({ color })), HELD);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    return m;
  };
  const phones = things(new THREE.BoxGeometry(0.16, 0.085, 0.012), ...Array(6).fill(0x05060a)), pots = things(new THREE.CylinderGeometry(0.11, 0.13, 0.13, 14).rotateX(0.75).translate(0, -0.2, 0), 0x2f333b, 0x6d727c, 0x15171c);

  const spark = document.createElement('canvas'), pen = spark.getContext('2d');
  spark.width = spark.height = 64;
  const glow = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [r, a] of [[0, 1], [0.12, 0.95], [0.25, 0.3], [1, 0]]) glow.addColorStop(r, `rgba(255,255,255,${a})`);
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 64, 64);
  const lights = new THREE.BufferGeometry(), lit = Array(FLASHES).fill(-9);
  for (const name of ['position', 'color']) lights.setAttribute(name, new THREE.BufferAttribute(new Float32Array(FLASHES * 3), 3));
  const flashes = new THREE.Points(lights, new THREE.PointsMaterial({ size: 1.5, map: new THREE.CanvasTexture(spark), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  flashes.frustumCulled = false;
  scene.add(flashes);

  const start = (f, mode, secs, wait = 0) => { f.next = { mode, at: time + wait, secs }; };
  function film(n, over) { // n people get their phone out, and most of them forget the flash is on
    for (let i = 0; i < n; i++) {
      const f = fans[Math.floor(Math.random() * fans.length)], wait = Math.random() * over;
      if (f.mode !== 'sit' && f.mode !== 'talk') continue;
      start(f, 'phone', rnd(2, 5), wait);
      f.flashAt = time + wait + rnd(0.5, 1.2);
    }
  }

  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float shirt;')
      // The light comes from above the court. Up the stands there is less of it, and none between the rows.
      .replace('#include <color_vertex>', `
        vec3 seat = instanceMatrix[3].xyz, way = normalize(mat3(instanceMatrix) * normal);
        float light = 0.4 + 0.85 * max(0.0, dot(way, normalize(vec3(-seat.x, 9.0, -seat.z))));
        light *= (0.46 - seat.y * 0.055) * mix(0.35, 1.0, smoothstep(0.25, 0.85, position.y));
        vColor = mix(color, color * instanceColor, shirt) * light;`);
  };

  function load() {
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('./assets/models/fans.glb', ({ scene: people }) => {
      const tint = new THREE.Color();
      people.children.forEach((one, n) => {
        const parts = [], mine = fans.filter((_, i) => i % people.children.length === n);
        let names;
        one.traverse((o) => {
          if (!o.isMesh) return;
          names = o.morphTargetDictionary;
          const from = o.geometry, src = from.attributes.color, rgb = new Float32Array(src.count * 3), geo = new THREE.BufferGeometry();
          tint.set(o.material.name === 'legs' ? LEGS[n % LEGS.length] : 0xffffff);
          for (let i = 0; i < src.count; i++) rgb.set([src.getX(i) * tint.r, src.getY(i) * tint.g, src.getZ(i) * tint.b], i * 3);
          geo.setIndex(from.index);
          geo.setAttribute('position', from.attributes.position);
          geo.setAttribute('normal', from.attributes.normal);
          geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
          geo.setAttribute('shirt', new THREE.BufferAttribute(new Float32Array(src.count).fill(o.material.name === 'top' ? 1 : 0), 1));
          geo.morphAttributes.position = POSES.map((p) => from.morphAttributes.position[names[p]]);
          geo.morphTargetsRelative = true;
          parts.push(geo);
        });
        const geo = mergeGeometries(parts);
        // Where he holds a phone or a pot: the points furthest in front of him in that pose, which are his hands.
        const hold = (...poses) => {
          const from = geo.attributes.position, to = poses.map((p) => geo.morphAttributes.position[AT[p] - 1]);
          const hands = Array.from({ length: from.count }, (_, i) => to.reduce((sum, m) => sum.add(at.fromBufferAttribute(m, i)), new THREE.Vector3().fromBufferAttribute(from, i))).filter((p) => p.y > 0.75).sort((a, b) => b.z - a.z).slice(0, 12);
          return new THREE.Matrix4().makeTranslation(0, hands.reduce((sum, p) => sum + p.y, 0) / hands.length, hands[0].z);
        };
        const mesh = new THREE.InstancedMesh(geo, material, mine.length);
        mesh.frustumCulled = false;
        mesh.morphTexture = new THREE.DataTexture(new Float32Array(mine.length * (POSES.length + 1)), POSES.length + 1, mine.length, THREE.RedFormat, THREE.FloatType);
        mine.forEach((_, i) => mesh.setColorAt(i, tint.set(SHIRTS[Math.floor(Math.random() * SHIRTS.length)])));
        Object.assign(mesh.userData, { mine, phone: hold('phone'), pot: hold('open', 'stand') });
        meshes.push(mesh);
        scene.add(mesh);
      });
    });
  }

  // What he does about a point: whose side he is on, how great it was, and himself.
  function react(f, ours, big, long) {
    const glad = f.side === 'none' ? null : (f.side === 'home') === ours, wait = 0.1 + f.own * 0.6;
    const mode = glad === null ? (big ? pick(['clap', 0.5], ['phone', 0.2], ['sit', 1]) : pick(['clap', 0.25], ['sit', 1]))
      : glad ? (big ? pick(['cheer', 0.5], ['fist', 0.2], ['ovation', 0.17], ['phone', 0.08], ['clap', 1]) : pick(['clap', 0.6], ['fist', 0.1], ['ovation', 0.06], ['sit', 1]))
        : pick(['head', big ? 0.4 : 0.1], ['sit', 1]);
    start(f, mode, long ? rnd(5, 9) : big ? rnd(2.2, 4.2) : rnd(1.2, 2.8), wait);
  }

  let standing = false; // for an anthem
  return {
    load,
    rise(on) { standing = on; },
    dim(light) { material.color.setScalar(light); }, // out of the light during an anthem
    clear(on) { for (const f of fans) f.away = on && f.z < -18 && f.z > -20 && Math.abs(f.x) < 2.2; }, // room for the supporters the camera goes to
    see(e, home) {
      const bars = potsFor(e, home);
      if (e.type === 'point') { for (const f of fans) react(f, e.winner === home, e.big, false); if (e.big) film(70, 1.8); }
      else if (e.type === 'set') { // the end of a match is one too
        for (const f of fans) react(f, e.winner === home, true, true); film(110, 4); }
      else if (e.type === 'peluche') { for (const f of fans) start(f, pick(['head', 0.4], ['cheer', 0.35], ['fist', 1]), rnd(1.5, 3), f.own * 0.4); film(60, 1); }
      else if (e.type === 'open') for (const f of fans) { if (f.own < 0.6 && f.side !== 'away') start(f, 'fist', 0.9, f.own * 0.15); }
      else if (e.type === 'serve') film(4, 0.2);
      else if (e.type === 'touch' && e.kind === 'spike') film(4, 0.2);
      if (bars) for (const f of fans) if (f.pot && f.side === 'home') start(f, 'pots', bars * POTS.bar * POTS.step, POTS.wait);
    },
    tick(dt, ball) {
      time += dt;
      if (Math.random() < dt * 0.7) film(1, 0);
      const quick = 1 - Math.exp(-dt * 9), slow = 1 - Math.exp(-dt * 5);
      let filming = 0, banging = 0;
      for (const mesh of meshes) {
        const shape = mesh.morphTexture.image.data;
        mesh.userData.mine.forEach((f, i) => {
          if (f.band) f.next = null;
          else if (f.next && time > f.next.at) { f.mode = f.next.mode; f.until = time + f.next.secs; f.next = null; } else if (time > f.until) {
            f.mode = pick(['talk', 0.16], ['sit', 1]);
            f.until = time + rnd(3, 11);
          }
          const beat = time * (17 + f.own * 9) + f.own * 40, { mode } = f;
          want.fill(0);
          if (mode === 'clap' || mode === 'ovation') { want[AT.shut] = 0.5 + 0.5 * Math.sin(beat); want[AT.open] = 1 - want[AT.shut]; }
          if (mode === 'cheer') want[AT.up] = 0.85 + 0.15 * Math.sin(beat * 0.6);
          if (mode === 'fist') want[AT.one] = 0.8 + 0.2 * Math.sin(beat * 0.5);
          if (mode === 'pots') { // the hands meet on each hit of the clave
            const step = inBar(time), last = POTS.hits.findLast((h) => h <= step) ?? 0;
            want[AT.shut] = Math.exp(-(step - last) * 0.9);
            want[AT.open] = 1 - want[AT.shut];
          }
          if (mode === 'head' || mode === 'phone') want[AT[mode]] = 1;
          if (mode === 'talk') want[AT.talk] = Math.max(0, Math.sin(time * (1.5 + f.own) + f.own * 9));
          if (mode === 'cheer' || mode === 'fist' || mode === 'ovation' || mode === 'pots') want[AT.stand] = 1;
          if (standing) { want.fill(0); want[AT.stand] = 1; }
          // Heads follow the ball, each a little late. Who talks looks at his neighbour, and turns back for a moment.
          let gaze = Math.atan2(ball.x - f.x, ball.z - f.z) - f.yaw;
          gaze = Math.atan2(Math.sin(gaze), Math.cos(gaze)) / 0.7;
          if (!standing && mode === 'talk' && Math.sin(time * 0.7 + f.own * 20) > -0.5) gaze = f.friend === 'left' ? 1.25 : -1.25;
          f.gaze += (Math.max(-1.25, Math.min(1.25, gaze)) - f.gaze) * slow * (0.5 + f.own);
          const { now } = f;
          for (let k = 1; k < now.length; k++) now[k] += (want[k] - now[k]) * (k === AT.stand ? slow : k === AT.open || k === AT.shut ? 1 - Math.exp(-dt * 25) : quick);
          now[0] = 1;
          now[AT.left] = Math.max(0, f.gaze);
          now[AT.right] = Math.max(0, -f.gaze);
          shape.set(now, i * now.length);
          const hop = mode === 'cheer' ? now[AT.stand] * Math.max(0, Math.sin(beat * 0.45)) * 0.16 : 0, sway = 0.035 * (1 + now[AT.stand]);
          turn.setFromEuler(euler.set(sway * Math.sin(time * 0.6 + f.own * 30), f.yaw + sway * Math.sin(time * 0.35 + f.own * 70), sway * Math.sin(time * (0.5 + f.own * 0.4) + f.own * 50)));
          mesh.setMatrixAt(i, m4.compose(at.set(f.x, f.y + hop, f.z), turn, size.setScalar(f.away ? 0 : f.size)));
          if (now[AT.phone] > 0.7 && filming < HELD) phones.setMatrixAt(filming++, m4.multiply(mesh.userData.phone));
          else if (mode === 'pots' && banging < HELD) pots.setMatrixAt(banging++, m4.multiply(mesh.userData.pot));
          if (f.flashAt && time > f.flashAt) {
            const free = lit.findIndex((t) => time - t > FLASH);
            if (mode === 'phone' && free >= 0) { lit[free] = time; lights.attributes.position.setXYZ(free, ...at.setFromMatrixPosition(m4)); }
            f.flashAt = 0;
          }
        });
        mesh.instanceMatrix.needsUpdate = mesh.morphTexture.needsUpdate = true;
      }
      phones.count = filming;
      pots.count = banging;
      phones.instanceMatrix.needsUpdate = pots.instanceMatrix.needsUpdate = true;
      lit.forEach((t, i) => { const v = Math.max(0, 1 - (time - t) / FLASH) * 1.6; lights.attributes.color.setXYZ(i, v, v, v); });
      lights.attributes.position.needsUpdate = lights.attributes.color.needsUpdate = true;
    },
  };
}
