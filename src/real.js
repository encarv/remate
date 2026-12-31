// The realistic players in the game. Their moves are clips from assets/models/player-real.glb, played on the clock of the ball,
// and what no clip can hold is added here: which move, the blend between two, hands and eyes on the ball, breath.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { PILE, POINT, serverOf, TALL } from './sim.js';
import { facing, KIT, LIBERO, NUMBER } from './athletes.js';
import { TEAMS, clubOf } from './teams.js';

const { clamp, smoothstep } = THREE.MathUtils;
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;
const SKIN = [0xeccdb8, 0xb98a6c, 0xf2d8c6, 0x8a5f48, 0xd9b094, 0xc79a7c]; // over the picture of the skin
const HAIR = [0xffffff, 0x4a4038, 0xd8b48a, 0x2c2622, 0x8a7460, 0xb09070];

const FPS = 60;
// Seconds from the start of each clip to the ball, and where the ball is then: to his left, up and ahead.
const LEAD = { spike: 0.95, block: 0.95, receive: 0.75, dive: 0.6, lunge: 0.6, side_left: 0.6, side_right: 0.6, reach_left: 0.6, reach_right: 0.6, kneel: 0.6, high: 0.6, stagger: 0.6, drop: 0.6, set: 0.75, set_back: 0.75, set_jump: 0.95, serve_float: 1.15, serve_jump: 1.75 };
const TOUCH = {
  spike: [-0.1, 2.25, 0.44], receive: null, dive: [-0.18, 0.21, 1.14], lunge: [-0.05, 0.8, 0.61], set: [0, 2.03, 0.26], set_back: [0, 2.03, 0.26],
  set_jump: [0, 2.18, 0.25], serve_float: [-0.05, 2.37, 0.49], serve_jump: [-0.07, 2.38, 0.4],
};
const RUN_SPEED = 4.16, SHUFFLE_SPEED = 2.2; // at which the recorded feet do not slide
const TAKE_OFF = 0.4; // every clip with a jump leaves the floor this long before the ball

const clips = {}, stance = {}, joy = {};
let names, HIPS, N, LEGS, ARMS;

// A pose is one array: four numbers a bone, then the place of the hips.
const blank = () => new Float32Array(N * 4 + 3);
function mix(out, to, w, from = 0, end = N) { // out moves toward `to` by w
  for (let i = from * 4; i < end * 4; i += 4) {
    const s = out[i] * to[i] + out[i + 1] * to[i + 1] + out[i + 2] * to[i + 2] + out[i + 3] * to[i + 3] < 0 ? -w : w;
    let l = 0;
    for (let k = i; k < i + 4; k++) { out[k] = out[k] * (1 - w) + to[k] * s; l += out[k] * out[k]; }
    l = 1 / Math.sqrt(l);
    for (let k = i; k < i + 4; k++) out[k] *= l;
  }
  if (from <= HIPS && end > HIPS) for (let k = N * 4; k < N * 4 + 3; k++) out[k] += (to[k] - out[k]) * w;
}
function sample(name, t, out) {
  const c = clips[name], f = clamp(t * FPS, 0, c.length - 1), i = Math.min(Math.floor(f), c.length - 2);
  out.set(c[i]);
  mix(out, c[i + 1], f - i);
  return out;
}

function write(bones, pose) {
  for (let i = 0; i < N; i++) bones[i].quaternion.fromArray(pose, i * 4);
  bones[HIPS].position.fromArray(pose, N * 4);
}
function read(bones) {
  const pose = blank();
  bones.forEach((b, i) => b.quaternion.toArray(pose, i * 4));
  bones[HIPS].position.toArray(pose, N * 4);
  return pose;
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
// Turns a bone by a rotation of the room, whatever its parents do.
function turn(bone, q) {
  bone.parent.getWorldQuaternion(qa);
  bone.quaternion.premultiply(qc.copy(qa).invert().multiply(q).multiply(qa));
  bone.updateWorldMatrix(false, true);
}
// Turns a bone so that `end` lies in this direction from it.
function aim(bone, end, dir) {
  bone.getWorldPosition(v1);
  end.getWorldPosition(v2).sub(v1).normalize();
  turn(bone, qb.setFromUnitVectors(v2, v3.fromArray(dir).normalize()));
}

function bake(gltf) {
  const man = gltf.scene, mixer = new THREE.AnimationMixer(man), bones = [];
  man.traverse((o) => { if (o.isBone) bones.push(o); });
  names = bones.map((b) => b.name);
  N = names.length;
  HIPS = names.indexOf('pelvis');
  LEGS = names.map((n, i) => (/thigh|calf|foot|ball/.test(n) || i === HIPS ? i : -1)).filter((i) => i >= 0);
  for (const c of gltf.animations) {
    mixer.stopAllAction();
    const action = mixer.clipAction(c).reset().play(), frames = Math.round(c.duration * FPS);
    clips[c.name] = Array.from({ length: frames + 1 }, (_, i) => {
      action.time = Math.min(c.duration - 1e-4, i / FPS);
      mixer.update(0);
      return read(bones);
    });
  }
  mixer.stopAllAction();
  const at = (n) => bones[names.indexOf(n)];
  // A reception is played on the forearms, a hand's width above the wrists. One arm plays it on the wrist, two hands overhead.
  const place = (n) => at(n).getWorldPosition(new THREE.Vector3()), mid = (n) => place(n + '_l').lerp(place(n + '_r'), 0.5);
  for (const name of ['drop', 'receive', 'side_left', 'side_right', 'kneel', 'reach_left', 'reach_right', 'high']) {
    write(bones, sample(name, LEAD[name], blank()));
    man.updateMatrixWorld(true);
    const one = name === 'drop' ? '_r' : name.startsWith('reach') ? name.slice(5, 7) : ''; // _l or _r
    TOUCH[name] = (name === 'high' ? mid('hand').add(v1.set(0, 0.16, 0.06)) : name === 'drop' ? place('hand_r').add(v1.set(0, 0.17, 0.06)) : one ? place('hand' + one).lerp(place('lowerarm' + one), 0.15).add(v1.set(0, 0.125, 0))
      : mid('hand').lerp(mid('lowerarm'), 0.3).add(v1.set(0, 0.125, 0.02))).toArray();
  }
  // The poses nobody recorded, made from a man standing. Each arm is where the upper arm and the forearm point.
  const make = (from, l, r, nod = 0) => {
    write(bones, clips[from][0]);
    man.updateMatrixWorld(true);
    for (const [s, [upper, fore]] of [['_l', l], ['_r', r]]) {
      aim(at('upperarm' + s), at('lowerarm' + s), upper);
      aim(at('lowerarm' + s), at('hand' + s), fore);
    }
    if (nod) turn(at('neck_01'), qb.setFromAxisAngle(X, nod));
    return read(bones);
  };
  Object.assign(stance, {
    ready: clips.receive[0], net: clips.block[0], hold: clips.serve_float[0],
    rest: make('serve_float', [[0.2, -1, -0.05], [0.08, -1, 0.25]], [[-0.2, -1, -0.05], [-0.08, -1, 0.25]]),
    sad: make('serve_float', [[0.14, -1, 0], [0.02, -1, 0.15]], [[-0.14, -1, 0], [-0.02, -1, 0.15]], 0.4),
    ouch: make('serve_float', [[0.85, 0.45, 0.3], [-0.75, 0.4, -0.1]], [[-0.85, 0.45, 0.3], [0.75, 0.4, -0.1]], 0.3), // hands on his head
  });
  // Together after a point. Each is made on straight legs and on bent ones, so that a bounce comes from the knees.
  ARMS = names.map((n, i) => (/clavicle|arm|hand|index|middle|ring|pinky|thumb/.test(n) ? i : -1)).filter((i) => i >= 0);
  const glad = (l, r = l.map(([x, y, z]) => [-x, y, z])) => ['serve_float', 'receive'].map((from) => make(from, l, r));
  Object.assign(joy, {
    hug: glad([[0.9, -0.25, 0.3], [0.8, 0.15, 0.5]]), // arms over the shoulders of the two beside him
    hold: glad([[0.5, -0.35, 0.85], [-0.2, 0.15, 1]]), // round the one who scored
    apart: glad([[0.32, -0.9, 0.3], [-0.3, 0.35, 0.9]]), clap: glad([[0.16, -0.88, 0.45], [-0.8, 0.35, 0.55]]),
    roar: glad([[0.6, -0.8, 0], [-0.1, 0.5, 0.85]]),
    low: glad([[0.4, -0.85, 0.1], [0, 0.35, 0.95]], [[-0.35, -0.75, 0.35], [0.05, 0.6, 0.8]]), high: glad([[0.4, -0.85, 0.1], [0, 0.35, 0.95]], [[-0.35, 0.45, 0.8], [0.1, 1, 0.2]]),
  });
}

// Where a winner is in the celebration, `t` seconds after the point: a hug and then applause, or on a great one a roar, jumps and a pile.
function party(a, g, t) {
  const { p } = a, now = g.time, out = a.glad, star = g.party.big && p === g.scorer, clapping = t > (g.party.big ? 3 : 2.6);
  // One pose, bent at the knees by `low`, its arms on the way to a second one by `w`.
  const act = (from, to, w, low) => {
    out.set(from[0]);
    mix(out, from[1], low);
    for (const i of ARMS) mix(out, to[0], w, i, i + 1);
  };
  const wave = (rate, shift = 0) => Math.sin(now * rate + shift), talk = clamp(wave(1.7, p.idx * 2.1) * 3, 0, 1) * (0.5 + 0.5 * wave(17, p.idx));
  if (clapping) {
    act(joy.apart, joy.clap, 0.5 + 0.5 * wave(15 + p.idx * 0.7, p.idx * 1.7), 0.15 + 0.1 * wave(3, p.idx));
    return { key: 'clap', pose: out, fade: 0.3, smile: 1, mouth: 0.4 * talk };
  }
  if (!g.party.big) { // the six of them bounce together
    const beat = wave(9);
    act(joy.hug, joy.hold, 0.12 + 0.12 * wave(5, p.idx * 2), 0.25 - 0.2 * beat);
    const alone = [/_l$/, , , , , /_r$/][p.idx]; // the ring is open, and the man at each end has a fist on that side
    if (alone) for (const i of ARMS) if (alone.test(names[i])) mix(out, joy.roar[0], 1, i, i + 1);
    return { key: 'hug', pose: out, fade: 0.35, hop: Math.max(0, beat) * 0.05, lean: 0.2, smile: 1, mouth: 0.45 * talk };
  }
  if (star && t < 1.6) {
    act(joy.roar, joy.high, 0, 0.5 + 0.06 * wave(23));
    return { key: 'roar', pose: out, fade: 0.2, lean: -0.12, smile: 0.7, mouth: 0.8 };
  }
  const beat = wave(star ? 8 : 10, star ? 0 : p.idx * 1.3), piled = t > PILE && !star;
  if (piled) act(joy.hold, joy.hug, 0.25 + 0.2 * wave(6, p.idx), 0.25 - 0.25 * beat);
  else act(joy.low, joy.high, 0.5 + 0.5 * wave(star ? 8 : 10, p.idx * 1.3 - 0.6), Math.max(0, -beat) * 0.7);
  return { key: piled ? 'pile' : 'jump', pose: out, fade: 0.2, hop: Math.max(0, beat) * (piled ? 0.08 : 0.3), lean: piled ? 0.18 : 0, smile: 1, mouth: 0.4 + 0.25 * wave(13, p.idx) };
}

// The shirt in this player's colours: left half the front, right half the back, the neck at the top.
const WIDE = 0.61; // the cloth is 1.09 m across the picture and 0.67 m down it, so letters are drawn this much narrower to come out true
function shirt({ jersey, shorts, trim }, n, name) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 1024;
  x.fillStyle = css(jersey);
  x.fillRect(0, 0, 1024, 1024);
  x.lineWidth = 6;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (const half of [0, 512]) {
    for (const at of [(v) => half + v, (v) => half + 512 - v]) { // a dark panel down each side, with a line along it
      x.beginPath();
      x.moveTo(at(0), 300);
      x.lineTo(at(118), 420);
      x.lineTo(at(132), 1030);
      x.lineTo(at(-6), 1030);
      x.fillStyle = css(shorts);
      x.strokeStyle = css(trim);
      x.fill();
      x.stroke();
    }
    x.fillStyle = css(trim);
    x.font = `900 ${half ? 300 : 150}px "Arial Black", system-ui, sans-serif`;
    x.save();
    x.scale(WIDE, 1);
    x.fillText(n, (half + 256) / WIDE, half ? 590 : 470);
    x.restore();
  }
  x.scale(WIDE, 1);
  x.font = '800 118px "Avenir Next Condensed", "Arial Narrow", sans-serif';
  x.fillText(name, 768 / WIDE, 392, 290 / WIDE); // no wider than the back between the arms
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

// How lean each is built, in the order of NUMBER: metres added all round to the trunk, arms and legs. Under -0.005 the clothes tear at their folds.
// Then the trunk of everybody is drawn in below the chest, since an athlete is wide at the shoulders only. The middles are the long and thin
// ones, the opposite the strong one.
const BUILD = [-0.004, -0.002, -0.005, 0.004, 0.002, -0.005, -0.003];
function build(m, by) { // every piece changes the same, so none comes through another. The head, hands and feet stay as they are
  m.onBeforeCompile = (shader) => {
    shader.uniforms.build = { value: by };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float build;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += normalize(objectNormal) * build * smoothstep(0.1, 0.35, position.y) * (1. - smoothstep(1.5, 1.66, position.y)) * (1. - smoothstep(0.42, 0.56, abs(position.x)));
        transformed.xz *= 1. - 0.12 * smoothstep(0.85, 1.05, position.y) * (1. - smoothstep(1.2, 1.42, position.y)) * (1. - smoothstep(0.22, 0.32, abs(position.x)));`);
  };
}

// Puts everybody in the colours, the name and the looks of his club: `home` is the team that plays at home.
export function wear(athletes, home) {
  athletes.forEach(({ p, parts }, i) => {
    const club = clubOf(p.team, home), who = i % NUMBER.length, look = (club * 3 + who) % 6;
    const kit = { ...KIT[club], ...(p.role === 'L' ? LIBERO[club] : {}) };
    parts.body.color.set(SKIN[look]);
    for (const m of parts.hair) m.color.set(HAIR[(look + club) % 6]);
    parts.jersey.map?.dispose();
    parts.jersey.map = shirt(kit, NUMBER[who], TEAMS[club].squad[who]);
    parts.shorts.map = club ? null : parts.cloth;
    parts.shorts.color.set(club ? kit.shorts : 0xffffff);
    parts.shorts.needsUpdate = true;
  });
}

export async function loadPlayers(scene, people) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/models/player-real.glb');
  const smile = new Int16Array(await (await fetch('./assets/models/smile.bin')).arrayBuffer());
  gltf.scene.traverse((o) => { // a fourth face, beside the three of the model
    if (o.morphTargetDictionary?.blink === undefined) return;
    const { morphAttributes: faces } = o.geometry;
    faces.position.push(new THREE.Float32BufferAttribute(Float32Array.from(smile, (v) => v / 1e5), 3));
    delete faces.normal;
    o.morphTargetDictionary.smile = o.morphTargetInfluences.push(0) - 1;
  });
  gltf.scene.updateMatrixWorld(true);
  // His upper teeth, a curved strip behind the lips. The body has none, and an open mouth looked like a tongue out.
  const teeth = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.011, 12, 1, true, -0.95, 1.9), new THREE.MeshStandardMaterial({ name: 'teeth', color: 0xf3efe6, roughness: 0.35, side: THREE.DoubleSide }));
  teeth.scale.z = 1.5;
  teeth.position.set(0, 1.7815, 0.1155);
  teeth.updateMatrixWorld();
  gltf.scene.getObjectByName('head').attach(teeth);
  const headRest = gltf.scene.getObjectByName('head').getWorldQuaternion(new THREE.Quaternion()).invert();
  bake(gltf);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const cut = /short02|eyebrow/.test(o.material.name); // the export marks everything see-through, only these are
    Object.assign(o.material, { transparent: false, depthWrite: true, alphaTest: cut ? 0.4 : 0, side: cut ? THREE.DoubleSide : THREE.FrontSide });
  });
  const athletes = people.map((p, i) => {
    const model = clone(gltf.scene), bone = {}, faces = [], parts = { hair: [] };
    model.scale.setScalar(p.height / TALL);
    let skeleton;
    model.traverse((o) => {
      if (o.isBone) bone[o.name] = o;
      if (!o.isMesh) return;
      o.skeleton = skeleton ??= o.skeleton; // the clone gives each of the eight pieces its own copy of the same one
      o.castShadow = !/short02|eyebrow|low-poly|pads/.test(o.material.name); // the body's shadow covers theirs
      o.receiveShadow = true;
      o.frustumCulled = false; // the posed body leaves the box measured at rest
      if (o.morphTargetDictionary?.blink !== undefined) faces.push(o);
      const m = o.material = o.material.clone();
      build(m, BUILD[i % NUMBER.length]);
      if (/body/.test(m.name)) { parts.body = m; m.roughness = 0.6; }
      else if (/short02|eyebrow/.test(m.name)) parts.hair.push(m);
      else if (m.name === 'jersey') { parts.jersey = m; m.map = null; }
      else if (m.name === 'shorts') { parts.shorts = m; parts.cloth = m.map; }
    });
    bone.head.scale.setScalar((TALL / p.height) ** 0.7); // heads differ less than heights, which is how the eye tells a tall man from a near one
    scene.add(model);
    return {
      p, model, parts, bone, bones: names.map((n) => bone[n]), faces, headRest, yaw: p.team ? 0 : Math.PI, px: p.x, pz: p.z, act: null, actAt: -9, knockedAt: -9, hitAt: -9, stand: false, shot: '',
      key: '', since: 9, fade: 0.2, out: stance.ready.slice(), want: blank(), side: blank(), gap: blank(), step: i / 14, strafe: i / 14,
      play: null, jumpAt: -9, blocked: false, was: false, offX: 0, offZ: 0, hop: 0, lean: 0, smile: 0, glad: blank(), ahead: 0, left: 0, across: 0, dribble: 0, neck: 0.85, gazeYaw: 0, gazePitch: 0, lungs: i, tired: 0, blinkAt: Math.random() * 3,
    };
  });
  wear(athletes, 0);
  return athletes;
}

const TWO_HANDS = /receive|lunge|side|kneel|high|dive|set/;

// Which move he is in: { key, clip, t } for a clip at a time, { key, pose } for a stance, { move } on his feet.
// `beat` is the time from the ball, `goal` where he plays it.
function choose(a, g, speed) {
  const { p } = a, plan = g.plan, now = g.time, walking = speed > (a.key.startsWith('move') ? 0.25 : 0.5);
  const still = (key, fade = 0.3) => (walking ? { move: true, base: key } : { key, pose: stance[key], fade });
  const clip = (name, beat, more) => ({ key: name + (more?.id ?? ''), clip: name, t: beat + LEAD[name], beat, fade: 0.14, ...more });
  if (p.bench) { a.play = null; return still('rest'); }
  if (p.dive?.face) { a.play = null; return { key: 'ouch', pose: stance.ouch, fade: 0.1, yaw: p.dive.yaw }; }
  if (p.dive) {
    a.play = null;
    const beat = now - p.dive.slide;
    if (beat < 0) a.diveGoal = plan?.player === p ? { x: plan.x, y: plan.y, z: plan.z } : null;
    return clip('dive', beat, { goal: a.diveGoal });
  }

  // The spike and the serve run on the clock of the hit, before it and after it.
  const serving = g.state === 'serve' && p === serverOf(g);
  if (serving && g.toss) { a.hitAt = g.toss.at; a.stand = g.toss.button !== 'tri'; a.serve = true; }
  else if (plan?.player === p && plan.kind === 'attack' && p.run?.plan === plan) { a.hitAt = plan.at; a.stand = a.serve = false; }
  else if (g.block?.decoy === p && p.air && a.hitAt < now - 1) { a.hitAt = Math.max(now, (a.was ? a.jumpAt : now) + TAKE_OFF); a.stand = a.serve = false; a.shot = ''; }
  else if (a.act === 'tap' && now - a.actAt < 0.05) { a.hitAt = a.actAt; a.stand = a.serve = false; a.play = null; a.shot = ''; } // on two
  // Hold the arm back until release, then swing through contact.
  const yours = p.team === 0 && !g.auto[0] && p.idx === g.control, wait = serving ? g.toss : p.run;
  if (yours && wait && wait.released === undefined && a.hitAt === (serving ? wait.at : plan?.at)) a.hitAt = Math.max(a.hitAt, now + 0.07);
  // The computer hits as soon as the ball is in reach. Both are falling free, so the moment is known once he is in the air.
  else if (plan?.player === p && a.hitAt === plan.at) a.hitAt = p.air && !p.swung && !plan.quick ? now + Math.max(0, (g.ball.y - p.y - p.reach - 0.1) / (p.vy - g.ball.vy)) : plan.at - 0.04;
  const beat = now - a.hitAt;
  const [from, to] = a.serve ? (a.stand ? [-1.15, 0.4] : [-1.75, 0.6]) : [-0.72, 0.85];
  if (beat > from && beat < to && !(beat > 0.5 && speed > 1.5) && !p.blocking) {
    // A tip stops at the ball, a placed shot rolls over it, a hard one whips through.
    const after = a.shot === 'tip' && beat > 0 ? (beat < 0.3 ? beat * 0.35 : beat - 0.195) : a.shot === 'placed' && beat > 0 ? Math.min(beat * 0.6, 0.42) + Math.max(0, beat - 0.7) : beat;
    return { ...clip(a.serve ? (a.stand ? 'serve_float' : 'serve_jump') : 'spike', after), beat, goal: Math.abs(beat) < 0.3 ? g.ball : null };
  }
  if (serving) return still('hold');

  // A jump at the net runs on the clock of the jump, since nobody knows yet when the ball comes.
  if (p.air && !a.was) { a.jumpAt = now; a.blocked = p.blocking; }
  const up = now - a.jumpAt;
  if (a.blocked && up < 1.25 && (p.air || (up < 0.9 || speed < 1))) return { key: `block${a.jumpAt}`, clip: 'block', t: up + LEAD.block - TAKE_OFF, hands: true, fade: 0.12 };

  // A pass or a set: the clip starts before the ball comes and goes on after it is played.
  if (plan?.player === p && !plan.out && plan.kind !== 'attack' && a.play?.plan !== plan) {
    // A pass waits until the rules have said where he meets it, `mark`.
    const pass = plan.kind === 'pass', wait = plan.at - now, dx = plan.x - p.x, dz = plan.z - p.z, d = Math.hypot(dx, dz), planted = p.plant === plan;
    if (planted || ((!pass || plan.mark) && wait < 0.7 && d < 1.7 && speed < 1.5) || (wait < 0.3 && d < 1.7)) {
      const left = dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw), ahead = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw), way = left > 0 ? '_left' : '_right';
      const name = plan.y > 1.5 ? (pass ? 'high' : plan.jump ? 'set_jump' : 'set') : plan.y < 0.6 ? 'kneel'
        : Math.abs(left) > 0.95 ? 'reach' + way : Math.abs(left) > 0.4 ? 'side' + way : ahead > 0.65 ? 'lunge' : 'receive';
      a.play = { plan, name, at: plan.at, id: plan.at, yaw: name === 'lunge' ? Math.atan2(dx, dz) : /side|reach/.test(name) ? a.yaw : null, goal: { x: plan.x, y: plan.y, z: plan.z } };
    }
  }
  if (a.play) {
    const { play } = a, t = now - play.at;
    if (a.act === 'set' && Math.abs(a.actAt - play.at) < 0.1 && !play.sent) { // the ball says whether it was a back set
      play.sent = true;
      if (play.name === 'set' && g.ball.vx * Math.sin(a.yaw) + g.ball.vz * Math.cos(a.yaw) < 0) play.name = 'set_back';
    }
    // Over the net with one hand, never with two: the name of the play can change until the ball is there.
    if (t < -0.06 && /^(set|drop)$/.test(play.name)) play.name = p.call?.made && p.aim.y > 0.6 && Math.abs(p.aim.x) < 0.5 ? 'drop' : 'set';
    if (t > 0 && t < 0.1 && now - a.knockedAt < 0.1) Object.assign(play, { name: 'stagger', goal: null }); // too hard, and badly met: it pushes him back
    if (t < (speed > 1 ? 0.3 : play.name === 'stagger' ? 0.95 : 0.75) || p.air) return clip(play.name, p.plant === play.plan ? Math.max(t, -0.42) : t, { id: play.id, goal: play.goal, beat: t, yaw: play.yaw });
    a.play = null;
  }
  if (p.air) return clip('spike', Math.min(up - TAKE_OFF, -0.1));
  if (g.state === 'over') return p.team !== (g.sets[0] === 2 ? 0 : 1) ? still('sad') : walking ? still('rest') : party(a, g, now % 6 < 3.5 ? 1 : 3);
  if (g.state === 'point') { // who lost it has his hands on his head, and the others with him look at the floor
    if (POINT - g.timer < 0.25) return still('rest', 0.3); // it takes them a moment
    if (p.team !== g.party.team) return still(p === g.lastPlayer ? 'ouch' : 'sad', 0.35);
    return walking ? { ...still('rest'), smile: 1, mouth: 0.3 } : party(a, g, POINT - g.timer);
  }
  // The little hop every defender makes as the other side hits, to land ready to go either way.
  const hit = plan && plan.team !== p.team && plan.kind === 'attack' ? plan.at : g.toss && g.server !== p.team ? g.toss.at : 0, until = hit - now;
  if (hit && until < 0.2 && until > -0.12 && speed < 1.5 && Math.abs(p.z) > 3) return { key: 'ready', pose: stance.ready, hop: Math.sin((0.2 - until) / 0.32 * Math.PI) * 0.1, fade: 0.2 };
  return still(Math.abs(p.z) < 3.2 ? 'net' : 'ready');
}

// On his feet: the recorded run forward or back, the recorded shuffle sideways. Slower is a smaller step, not a slower one.
// It says which way he shuffles, so that a change of side is blended like a change of move.
function feet(a, base, vx, vz, speed, dt) {
  const cos = Math.cos(a.yaw), sin = Math.sin(a.yaw), k = 1 - Math.exp(-dt * 14);
  const ahead = a.ahead += (vx * sin + vz * cos - a.ahead) * k, left = a.left += (vx * cos - vz * sin - a.left) * k;
  const size = clamp(speed / 3.4, 0.4, 1), sideways = clamp((Math.abs(left) / (Math.hypot(ahead, left) || 1) - 0.4) / 0.4, 0, 1);
  const across = a.across += (sideways - a.across) * (1 - Math.exp(-dt * 7));
  const run = (clips.run.length - 1) / FPS, slide = (clips.shuffle_left.length - 1) / FPS;
  a.step = (a.step + (Math.sign(ahead) || 1) * speed / RUN_SPEED / size * dt / run + 1) % 1;
  a.strafe = (a.strafe + Math.min(1.9, speed / SHUFFLE_SPEED / size) * dt / slide) % 1;
  const out = a.want;
  out.set(stance[base]);
  mix(out, sample('run', a.step * run, a.side), size * (1 - across));
  if (across) {
    sample(left > 0 ? 'shuffle_left' : 'shuffle_right', a.strafe * slide, a.side);
    if (base === 'net') mix(out, a.side, across);
    else { // away from the net the hands stay low, only the legs shuffle
      for (const i of LEGS) mix(out, a.side, across * size, i, i + 1);
    }
  }
  return across > 0.05 ? (left > 0 ? ' left' : ' right') : '';
}

// The whip of a hit, over the recorded clip: he arches back with his heels up behind him, then folds over the ball and the legs
// come through. `beat` is the time from the hit. Only as far as he is off the floor.
function whip(a, beat) {
  const { p, bone } = a, up = smoothstep(p.y, 0.04, 0.35);
  const load = up * smoothstep(beat, -0.38, -0.16) * (1 - smoothstep(beat, -0.09, 0.08)), snap = up * smoothstep(beat, -0.07, 0.1) * (1 - smoothstep(beat, 0.2, 0.42));
  if (load + snap < 0.01) return;
  const across = v1.set(Math.cos(a.yaw), 0, -Math.sin(a.yaw)).clone(), bend = (name, by) => turn(bone[name], qb.setFromAxisAngle(across, by)); // more is forward
  bend('spine_01', -0.12 * load + 0.16 * snap);
  bend('spine_03', -0.14 * load + 0.18 * snap);
  for (const [s, k] of [['_l', 1], ['_r', 0.8]]) { // never both legs the same
    bend('thigh' + s, 0.3 * k * load - 0.4 * k * snap);
    bend('calf' + s, 1.05 * k * load + 0.3 * snap);
  }
}

export function animate(a, g, dt) {
  const { p, model, bone, out, want, gap } = a;
  if (!dt) return; // the bodies stop when the game does
  const vx = (p.x - a.px) / dt, vz = (p.z - a.pz) / dt, jumped = Math.hypot(vx, vz) > 15, speed = jumped ? 0 : Math.hypot(vx, vz);
  a.px = p.x;
  a.pz = p.z;
  const c = choose(a, g, speed);
  a.was = p.air;
  const to = c.yaw ?? facing(a, g, vx, vz), dy = Math.atan2(Math.sin(to - a.yaw), Math.cos(to - a.yaw));
  a.yaw += dy * (1 - Math.exp(-dt * 9));

  if (c.move) { c.key = 'move ' + c.base + feet(a, c.base, vx, vz, speed, dt); c.fade = 0.22; }
  else if (c.pose) want.set(c.pose);
  else sample(c.clip, c.t, want);
  if (c.clip === 'serve_float' && c.beat < -0.3 && speed > 0.5) { // he walks in under the toss
    const arms = want.slice();
    feet(a, 'rest', vx, vz, speed, dt);
    const w = smoothstep(c.beat, -0.55, -0.3);
    for (let i = 0; i < N; i++) mix(want, arms, LEGS.includes(i) ? w : 1, i, i + 1);
  }
  if (c.hands) { // the stick turns the hands, or pushes them over the net, or softens them
    const s = p.hands * p.dir, push = p.push;
    if (Math.abs(s) > 0.02) mix(want, sample(s > 0 ? 'block_right' : 'block_left', c.t, a.side), Math.min(1, Math.abs(s)));
    a.push = (a.push ?? 0) + (push - (a.push ?? 0)) * (1 - Math.exp(-dt * 25));
    if (Math.abs(a.push) > 0.02) mix(want, sample(a.push > 0 ? 'block_over' : 'block_soft', c.t, a.side), Math.min(1, Math.abs(a.push)));
  } else a.push = 0;

  // From one move to the next: what separated the two poses at the change melts away.
  if (c.key !== a.key) {
    a.key = c.key;
    a.since = 0;
    a.fade = c.fade;
    for (let i = 0; i < N * 4; i += 4) {
      qa.fromArray(want, i).invert().premultiply(qb.fromArray(out, i));
      if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w);
      qa.toArray(gap, i);
    }
    for (let k = N * 4; k < N * 4 + 3; k++) gap[k] = out[k] - want[k];
  }
  a.since += dt;
  const left = 1 - smoothstep(a.since, 0, a.fade);
  out.set(want);
  if (left > 0) {
    for (let i = 0; i < N * 4; i += 4) qa.identity().slerp(qb.fromArray(gap, i), left).multiply(qc.fromArray(want, i)).toArray(out, i);
    for (let k = N * 4; k < N * 4 + 3; k++) out[k] += gap[k] * left;
  }
  write(a.bones, out);

  // The body stands where its hands meet the ball, and comes back to the player's own place after.
  const spot = c.goal && TOUCH[c.clip]?.map((v) => v * p.height / TALL), cos = Math.cos(a.yaw), sin = Math.sin(a.yaw);
  let ox = 0, oz = 0;
  if (spot && c.beat < 0.12) {
    ox = c.goal.x - (spot[0] * cos + spot[2] * sin) - p.x;
    oz = c.goal.z - (spot[2] * cos - spot[0] * sin) - p.z;
    const far = Math.hypot(ox, oz), max = 0.75;
    if (far > max) { ox *= max / far; oz *= max / far; }
  }
  const back = c.clip === 'stagger' && c.beat < 0.7;
  if (back) { ox = -0.4 * sin; oz = -0.4 * cos; }
  const pull = 1 - Math.exp(-dt * (back ? 6 : spot && c.beat < 0.12 ? 9 : c.clip ? 2 : 5));
  a.offX += (ox - a.offX) * pull;
  a.offZ += (oz - a.offZ) * pull;
  a.hop += ((c.hop ?? 0) - a.hop) * (1 - Math.exp(-dt * 20));
  model.position.set(p.x + a.offX, p.y + a.hop, p.z + a.offZ);
  const flat = p.dive?.face ? smoothstep(g.time, p.dive.at, p.dive.at + 0.38) * (1 - smoothstep(g.time, p.dive.until - 0.6, p.dive.until)) : 0; // on his back
  model.rotation.set(-1.45 * flat, a.yaw, 0, 'YXZ');
  model.position.y += 0.12 * flat;
  model.updateMatrixWorld(true);
  if (c.clip === 'spike' || c.clip === 'serve_jump') whip(a, c.beat);

  // The arms make up what is left between the clip's ball and the real one.
  const grip = spot ? Math.max(0, 1 - Math.abs(c.beat) / (c.beat < 0 ? 0.3 : 0.12)) : 0;
  if (grip) {
    const at = [model.position.x + spot[0] * cos + spot[2] * sin, model.position.y + spot[1], model.position.z + spot[2] * cos - spot[0] * sin];
    for (const s of TWO_HANDS.test(c.clip) ? ['_l', '_r'] : c.clip === 'reach_left' ? ['_l'] : ['_r']) {
      const arm = bone['upperarm' + s];
      arm.getWorldPosition(v1);
      v2.fromArray(at).sub(v1).normalize();
      v3.set(c.goal.x, c.goal.y, c.goal.z).sub(v1).normalize();
      const angle = v2.angleTo(v3);
      if (angle > 1e-3) turn(arm, qb.setFromAxisAngle(v2.cross(v3).normalize(), Math.min(angle, 0.6) * grip));
    }
  }
  a.dribble += ((c.key === 'hold' && !g.toss ? 1 : 0) - a.dribble) * (1 - Math.exp(-dt * 7));
  if (a.dribble > 0.02 && !c.clip) { // one hand on the bouncing ball
    const arm = bone.upperarm_r, b = g.ball;
    bone.hand_r.getWorldPosition(v2).sub(arm.getWorldPosition(v1)).normalize();
    v3.set(b.x, Math.max(b.y + 0.12, 0.85), b.z).sub(v1).normalize();
    turn(arm, qb.setFromUnitVectors(v2, v3).slerp(qc.identity(), 1 - a.dribble));
  }
  live(a, g, c, dt, speed);
}

// Breath, eyes on the ball, blinks and effort.
function live(a, g, c, dt, speed) {
  const { p, bone, faces } = a, b = g.ball, now = g.time;
  const glad = c.smile ?? 0;
  a.lean += ((c.lean ?? 0) - a.lean) * (1 - Math.exp(-dt * 6));
  a.smile += (glad - a.smile) * (1 - Math.exp(-dt * 7));
  const effort = c.clip ? Math.max(0, 1 - Math.abs(c.beat ?? 0) / 0.3) : 0;
  a.tired += (Math.min(1, speed / 5 + effort + (p.air ? 0.6 : 0)) - a.tired) * (1 - Math.exp(-dt * 0.8));
  a.lungs += dt * (2 + 2.4 * a.tired);
  v1.set(Math.cos(a.yaw), 0, -Math.sin(a.yaw)); // the axis through his shoulders
  turn(bone.spine_02, qb.setFromAxisAngle(v1, Math.sin(a.lungs) * (0.012 + 0.016 * a.tired) + a.lean));

  // The eyes lock on the ball, the neck takes a third of the turn, and the head arrives a little late.
  const head = bone.head.getWorldPosition(v2), dx = b.x - head.x, dz = b.z - head.z, flat = Math.hypot(dx, dz), away = g.state === 'point' || g.state === 'over';
  const aside = Math.atan2(dx, dz) - a.yaw;
  const yaw = away ? glad * 0.55 * Math.sin(now * 1.4 + p.idx * 2.3) : clamp(Math.atan2(Math.sin(aside), Math.cos(aside)), -1.15, 1.15) * Math.min(1, flat / 0.35);
  const pitch = away ? (p.team === g.server ? 0.05 - 0.15 * glad * (c.key === 'roar') : 0.3) : clamp(-Math.atan2(b.y - head.y - 0.1, Math.max(0.25, flat)), -0.85, 0.6);
  const late = 1 - Math.exp(-dt * 11);
  a.gazeYaw += (yaw - a.gazeYaw) * late;
  a.gazePitch += (pitch - a.gazePitch) * late;
  const face = v3.set(0, 0, 1).applyQuaternion(bone.head.getWorldQuaternion(qa).multiply(a.headRest)); // which way the clip looks
  const has = Math.atan2(face.x, face.z), off = a.yaw + a.gazeYaw - has, hold = a.neck += ((c.clip === 'dive' ? 0.4 : 0.85) - a.neck) * late;
  const turnBy = clamp(Math.atan2(Math.sin(off), Math.cos(off)), -1.3, 1.3) * hold, nodBy = (a.gazePitch + Math.asin(clamp(face.y, -1, 1))) * hold;
  const axis = v1.set(Math.cos(a.yaw + a.gazeYaw), 0, -Math.sin(a.yaw + a.gazeYaw)).clone();
  for (const [n, share] of [['neck_01', 0.34], ['head', 0.66]]) {
    turn(bone[n], qb.setFromAxisAngle(Y, turnBy * share));
    turn(bone[n], qb.setFromAxisAngle(axis, nodBy * share));
  }

  if (now > a.blinkAt + 0.16 || now < a.blinkAt - 5) a.blinkAt = now + 1.4 + Math.random() * 2.6;
  for (const { morphTargetInfluences: m, morphTargetDictionary: d } of faces) {
    m[d.blink] = Math.max(0, 1 - Math.abs(now - a.blinkAt - 0.07) / 0.07);
    m[d.effort] = effort;
    m[d.smile] = a.smile * (1 - effort);
    m[d.breath] = Math.max(c.mouth ?? 0, a.tired * (0.35 + 0.4 * Math.sin(a.lungs)) * (1 - effort));
  }
}
