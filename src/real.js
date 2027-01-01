// The realistic players in the game. Their moves are clips from assets/models/player-real.glb, played on the clock of the ball,
// and what no clip can hold is added here: which move, the blend between two, hands and eyes on the ball, breath.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { habitOf, PILE, POINT, ritual, serverOf, TALL } from './sim.js';
import { facing, KIT, LIBERO, NUMBER } from './athletes.js';
import { TEAMS, clubOf } from './teams.js';

const { clamp, smoothstep } = THREE.MathUtils;
// The lining of the mouth is painted pink, and looked like a tongue out.
export const DARK_MOUTH = ['#include <map_fragment>', '#include <map_fragment>\nif (length((vMapUv - vec2(0.862, 0.927)) / vec2(0.108, 0.072)) < 1.0) diffuseColor.rgb = vec3(0.05, 0.008, 0.008);'];
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;
const FPS = 60;
// Seconds from the start of each clip to the ball, and where the ball is then: to his left, up and ahead.
const LEAD = { spike: 0.95, block: 0.95, receive: 0.75, dive: 0.6, lunge: 0.6, side_left: 0.6, side_right: 0.6, reach_left: 0.6, reach_right: 0.6, kneel: 0.6, high: 0.6, stagger: 0.6, drop: 0.6, set: 0.75, set_back: 0.75, set_jump: 0.95, serve_float: 1.15, serve_jump: 1.75 };
const TOUCH = {
  spike: [-0.1, 2.25, 0.44], receive: null, dive: [-0.18, 0.21, 1.14], lunge: [-0.05, 0.8, 0.61], set: [0, 2.03, 0.26], set_back: [0, 2.03, 0.26],
  set_jump: [0, 2.18, 0.25], serve_float: [-0.05, 2.37, 0.49], serve_jump: [-0.07, 2.38, 0.4],
};
const RUN_SPEED = 4.16, SHUFFLE_SPEED = 2.2; // at which the recorded feet do not slide
const TAKE_OFF = 0.4; // every clip with a jump leaves the floor this long before the ball

const clips = {};
export const stance = {}, joy = {}, pictures = {};
export let names, ARMS;
let HIPS, N, LEGS;

// A pose is one array: four numbers a bone, then the place of the hips.
export const blank = () => new Float32Array(N * 4 + 3);
export function mix(out, to, w, from = 0, end = N) { // out moves toward `to` by w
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
export function turn(bone, q) {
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
  // The referees' signals and what a coach does, by the names of the poses in bench.glb: x to the side, y up, z ahead, his left arm then his right.
  const DOWN = [[0.2, -1, 0.02], [0.08, -1, 0.2]], ALONG = [[1, 0.02, 0.1], [1, 0.04, 0.12]], flip = (arm) => arm.map(([x, y, z]) => [-x, y, z]);
  for (const [name, l, r] of [['left', ALONG, DOWN], ['right', DOWN, ALONG], ['out', [[0.35, -0.6, 0.4], [0.05, 1, 0.12]]], ['in', DOWN, [[0.3, -0.6, 0.8], [0.25, -0.65, 0.8]]], ['touch', [[0.15, -0.55, 0.55], [-0.1, 1, 0.15]], [[0.4, -0.1, 0.75], [-0.95, 0.45, 0.25]]],
    ['up', [[0.5, 0.6, 0.3], [0.1, 1, 0.1]]], ['up2', [[0.6, 0.4, 0.35], [-0.2, 1, 0.15]]], ['mad', [[0.75, 0.3, 0.55], [0.1, 1, 0.5]]], ['mad2', [[0.45, -0.9, 0.35], [0.1, -0.1, 0.9]]], ['open', [[0.1, -0.8, 0.45], [-0.1, 0.45, 0.95]]], ['shut', [[0.1, -0.8, 0.45], [-0.8, 0.4, 0.85]]],
    ['two', [[0.22, -0.88, 0.4], [-0.32, 0.12, 0.95]]], ['arm', [[0.35, -0.85, 0.25], [-0.1, -0.5, 0.8]], [[0.1, -0.35, 0.95], [-0.05, 0.12, 1]]], ['hip', [[0.3, -0.9, 0.35], [-0.2, -0.35, 0.9]], [[0.25, -0.95, -0.2], [0.02, -0.9, 0.35]]]]) stance['do_' + name] = make('serve_float', l, flip(r ?? l));
  // Together after a point. Each is made on straight legs and on bent ones, so that a bounce comes from the knees.
  ARMS = names.map((n, i) => (/clavicle|arm|hand|index|middle|ring|pinky|thumb/.test(n) ? i : -1)).filter((i) => i >= 0);
  const glad = (l, r = l.map(([x, y, z]) => [-x, y, z])) => ['serve_float', 'receive'].map((from) => make(from, l, r));
  Object.assign(joy, {
    hug: glad([[0.9, -0.25, 0.3], [0.8, 0.15, 0.5]]), // arms over the shoulders of the two beside him
    hold: glad([[0.5, -0.35, 0.85], [-0.2, 0.15, 1]]), // round the one who scored
    apart: glad([[0.32, -0.9, 0.3], [-0.3, 0.35, 0.9]]), clap: glad([[0.16, -0.88, 0.45], [-0.8, 0.35, 0.55]]),
    line: glad([[0.2, -0.95, 0.2], [-0.66, -0.55, 0.5]]), // his hands together in front of him
    heart: glad([[0.2, -1, -0.05], [0.08, -1, 0.25]], [[-0.3, -0.85, 0.35], [0.8, 0.5, 0.42]]), // his right hand on it, for the anthem
    hi: glad([[0.2, -1, -0.05], [0.08, -1, 0.25]], [[-0.55, -0.25, 0.4], [-0.32, 0.95, 0.25]]), hi2: glad([[0.2, -1, -0.05], [0.08, -1, 0.25]], [[-0.55, -0.25, 0.4], [0.18, 0.95, 0.25]]),
    flag: glad([[0.2, -1, -0.05], [0.08, -1, 0.25]], [[-0.4, -0.75, 0.45], [-0.12, 0.8, 0.6]]), flag2: glad([[0.2, -1, -0.05], [0.08, -1, 0.25]], [[-0.4, -0.65, 0.5], [0.12, 0.85, 0.5]]),
    pole: glad([[0.72, -0.62, 0.3], [0.5, 0.42, 0.75]], [[-0.34, -0.9, 0.05], [0.5, -0.5, 0.55]]), // the flag in his left hand, the other on his hip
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
  athletes.forEach((a, i) => {
    const club = clubOf(a.p.team, home), who = i % NUMBER.length;
    dress(a, heads[cast(club)[who]], club, { ...KIT[club], ...(a.p.role === 'L' ? LIBERO[club] : {}) }, who);
  });
}
// Which seven of the men play for a club. A country has its own mix of those who do not play for the other side, always the same one.
const MEN = 21, SEVEN = NUMBER.length;
function cast(club) {
  const { name, crest } = TEAMS[club], all = Array.from({ length: MEN }, (_, n) => n);
  if (crest) return all.slice(club * SEVEN, (club + 1) * SEVEN);
  const luck = (n) => { let h = n + 1; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995) ^ (h >>> 13); return h >>> 0; };
  return all.filter((n) => Math.floor(n / SEVEN) !== 1 - club).sort((a, b) => luck(a) - luck(b)).slice(0, SEVEN);
}
function dress({ parts, pieces }, man, club, kit, who) { // `who` is the player of the club whose shirt it is
  parts.body.map = pictures[man.skin];
  parts.body.color.setRGB(...man.tint);
  Object.assign(parts.face, man.look);
  pieces.face.geometry = man.face;
  pieces.hair.visible = !!man.hair;
  if (man.hair) {
    pieces.hair.geometry = man.hair;
    parts.hair.map = man.strands;
  }
  parts.jersey.map?.dispose();
  parts.jersey.map = shirt(kit, NUMBER[who], TEAMS[club].squad[who]);
  parts.shorts.map = kit.cloth ? parts.cloth : null;
  parts.shorts.color.set(kit.cloth ? 0xffffff : kit.shorts);
  parts.shorts.needsUpdate = true;
}

// The collar was cut along the triangles of the body and looked torn: its edge, and the ring beside it, are drawn smooth.
function hem(geo) {
  const at = geo.attributes.position, index = geo.index, spots = new Map(), of = [], place = [], sides = new Map(), next = [];
  for (let i = 0; i < at.count; i++) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 5e3)).join();
    if (!spots.has(key)) { spots.set(key, place.length); place.push(new THREE.Vector3().fromBufferAttribute(at, i)); next.push(new Set()); }
    of[i] = spots.get(key);
  }
  for (let i = 0; i < index.count; i += 3) for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) {
    const a = of[index.getX(i + p)], b = of[index.getX(i + q)], key = a < b ? `${a},${b}` : `${b},${a}`;
    sides.set(key, (sides.get(key) ?? 0) + 1);
    next[a].add(b);
    next[b].add(a);
  }
  const edge = new Set([...sides].filter(([, n]) => n === 1).flatMap(([key]) => key.split(',').map(Number)).filter((v) => place[v].y > 1.52));
  const beside = new Set([...edge].flatMap((v) => [...next[v]]).filter((v) => !edge.has(v)));
  for (const ring of [edge, beside]) for (let k = 0; k < 40; k++) {
    const to = [...ring].map((v) => { const by = [...next[v]].filter((w) => ring.has(w)); return by.length > 1 ? by.reduce((sum, w) => sum.add(place[w]), new THREE.Vector3()).divideScalar(by.length).lerp(place[v], 0.4) : place[v]; });
    [...ring].forEach((v, i) => { place[v] = to[i]; });
  }
  for (let i = 0; i < at.count; i++) if (edge.has(of[i]) || beside.has(of[i])) at.setXYZ(i, ...place[of[i]]);
  at.needsUpdate = true;
}

// The heads: real men, made by men.py. Each is a skin and his loose hair, hung on the spine, the neck and the head of our body,
// with the faces he can make. `at` is the place between the eyes of our own model, `bones` the three he hangs on.
const SIZE = 1.1; // theirs are 1.8 m tall, ours 2
const COLLAR = 1.735, BARE = 1.8; // above this height the body is his own head's. Our neck stays, since it fits the collar, and goes up into his
let heads = [], body = null;
async function loadHeads(at, bones) {
  const loader = new THREE.TextureLoader(), load = async (name, color, flipY = true) => Object.assign(await loader.loadAsync(`./assets/skins/${name}.webp`), { colorSpace: color ? THREE.SRGBColorSpace : THREE.NoColorSpace, flipY, anisotropy: 4 });
  await Promise.all(['skin-dark', 'skin-brown', 'skin-tan', 'skin-light'].map(async (name) => { pictures[name] = await load(name, true, false); }));
  heads = await Promise.all(Array.from({ length: MEN }, async (_, n) => {
    const data = await (await fetch(`./assets/models/men/${n}.bin`)).arrayBuffer(), long = new DataView(data).getUint32(0, true), man = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long)));
    let from = 4 + long;
    const take = (Type, count) => { const a = new Type(data, from, count); from += Math.ceil(a.byteLength / 4) * 4; return a; };
    const shape = ([points, corners]) => {
      const g = new THREE.BufferGeometry(), place = take(Int16Array, points * 3);
      g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(place, (v, i) => v / 2e4 * SIZE + at.getComponent(i % 3)), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, points * 3), 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, points * 2), 2, true));
      const hold = take(Uint8Array, points * 3), weight = new Float32Array(points * 4), on = new Uint16Array(points * 4);
      for (let i = 0; i < points; i++) for (let k = 0; k < 3; k++) { weight[i * 4 + k] = hold[i * 3 + k] / 255; on[i * 4 + k] = bones[k]; }
      g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(on, 4));
      g.setIndex(new THREE.BufferAttribute(take(Uint16Array, corners), 1));
      const all = take(Int16Array, points * 3 * man.faces.length);
      g.morphTargetsRelative = true;
      g.morphAttributes.position = man.faces.map((name, f) => Object.assign(new THREE.Float32BufferAttribute(Float32Array.from(all.subarray(f * points * 3, (f + 1) * points * 3), (v) => v / 2e4 * SIZE), 3), { name }));
      return g;
    };
    const face = shape(man.face), hair = man.hair && shape(man.hair);
    const [map, normalMap, roughnessMap, strands] = await Promise.all([load(`man-${n}`, true), load(`man-relief-${n}`), load(`man-shine-${n}`), hair && load(`man-hair-${n}`, true)]);
    return { ...man, face, hair, look: { map, normalMap, roughnessMap }, strands };
  }));
}

export async function loadPlayers(scene, people) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/models/player-real.glb');
  gltf.scene.updateMatrixWorld(true);
  const mesh = (what) => { let found; gltf.scene.traverse((o) => { if (o.isMesh && what.test(o.material.name)) found = o; }); return found; };
  const eyes = mesh(/low-poly/).geometry, skin = mesh(/body/), { geometry } = skin;
  eyes.computeBoundingBox();
  await loadHeads(eyes.boundingBox.getCenter(new THREE.Vector3()), ['spine_03', 'neck_01', 'head'].map((name) => skin.skeleton.bones.findIndex((b) => b.name === name)));
  const keep = [], spot = geometry.attributes.position, { index } = geometry;
  for (let i = 0; i < index.count; i += 3) { // the body without its own head and neck
    const three = [0, 1, 2].map((k) => index.getX(i + k));
    if (three.every((v) => spot.getY(v) < BARE && (spot.getY(v) < COLLAR || spot.getZ(v) < 0.1)) || three.some((v) => Math.abs(spot.getX(v)) > 0.16)) keep.push(...three);
  }
  geometry.setIndex(keep);
  for (let i = 0; i < spot.count; i++) {
    const x = spot.getX(i), y = spot.getY(i), less = 1 - 0.6 * smoothstep(y, COLLAR, BARE);
    if (y > COLLAR && Math.abs(x) < 0.16) spot.setXYZ(i, x * less, y, spot.getZ(i) * less);
  }
  geometry.morphAttributes = {};
  for (const old of [/low-poly/, /eyebrow/, /short02/].map(mesh)) old.removeFromParent();
  gltf.scene.traverse((o) => { if (o.material?.name === 'jersey') hem(o.geometry); });
  const headRest = gltf.scene.getObjectByName('head').getWorldQuaternion(new THREE.Quaternion()).invert();
  bake(gltf);
  gltf.scene.traverse((o) => { if (o.isMesh) Object.assign(o.material, { transparent: false, depthWrite: true, alphaTest: 0, side: THREE.FrontSide }); }); // the export marks everything see-through
  body = (lean) => { // one more of him, to be dressed
    const model = clone(gltf.scene), bone = {}, pieces = {}, parts = { face: new THREE.MeshStandardMaterial(), hair: new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.3, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide }) };
    let skeleton;
    model.traverse((o) => {
      if (o.isBone) bone[o.name] = o;
      if (!o.isMesh) return;
      o.skeleton = skeleton ??= o.skeleton; // the clone gives each piece its own copy of the same one
      o.castShadow = !/pads/.test(o.material.name); // the body's shadow covers theirs
      o.receiveShadow = true;
      o.frustumCulled = false; // the posed body leaves the box measured at rest
      const m = o.material = o.material.clone();
      build(m, lean);
      if (/body/.test(m.name)) { parts.body = m; pieces.body = o; m.roughness = 0.6; }
      else if (m.name === 'jersey') { parts.jersey = m; m.map = null; }
      else if (m.name === 'shorts') { parts.shorts = m; parts.cloth = m.map; }
    });
    for (const part of ['face', 'hair']) { // his lashes are hair, so both blink
      const o = pieces[part] = new THREE.SkinnedMesh(heads[2].hair, parts[part]);
      pieces.body.parent.add(o);
      o.position.copy(pieces.body.position); o.quaternion.copy(pieces.body.quaternion); o.scale.copy(pieces.body.scale);
      o.bind(skeleton, pieces.body.bindMatrix);
      Object.assign(o, { castShadow: true, receiveShadow: true, frustumCulled: false });
    }
    const faces = [pieces.face, pieces.hair];
    return { model, parts, pieces, bone, bones: names.map((n) => bone[n]), faces };
  };
  const athletes = people.map((p, i) => {
    const he = body(BUILD[i % NUMBER.length]), { model, bone } = he;
    model.scale.setScalar(p.height / TALL);
    bone.head.scale.setScalar((TALL / p.height) ** 0.7); // heads differ less than heights, which is how the eye tells a tall man from a near one
    scene.add(model);
    return {
      ...he, p, headRest, yaw: p.team ? 0 : Math.PI, px: p.x, pz: p.z, act: null, actAt: -9, knockedAt: -9, hitAt: -9, stand: false, shot: '',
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
  if (g.show) { // before the match and between sets: show.js moves them
    a.play = null;
    if (walking || !p.sings) return still('rest');
    a.glad.set(joy[p.sings][0]);
    return { key: p.sings, pose: a.glad, fade: 0.5, sing: p.loud ? g.show.voice : null };
  }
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
  if (serving) { // what he does with the ball before he throws it, each his own way
    const { phase, u } = ritual(g), yaw = Math.PI * (p.team ? 0 : 1) + habitOf(p).turned;
    if (phase === 'wind') { // down beside his hip, his weight going back, then up
      const w = Math.sin(Math.min(1, u * 1.15) * Math.PI);
      a.glad.set(stance.do_two);
      mix(a.glad, stance.do_hip, w);
      if (u > 0.6) mix(a.glad, stance.do_arm, (u - 0.6) / 0.4);
      return { key: 'wind', pose: a.glad, fade: 0.18, yaw, lean: 0.22 * w };
    }
    if (phase !== 'bounce' && !walking) return { key: phase, pose: stance['do_' + phase] ?? stance.hold, fade: 0.35, yaw, lean: 0.04 };
    return walking ? still('hold') : { ...still('hold'), yaw };
  }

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

// The lower teeth follow the jaw.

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
  const yaw = g.show ? 0 : away ? glad * 0.55 * Math.sin(now * 1.4 + p.idx * 2.3) : clamp(Math.atan2(Math.sin(aside), Math.cos(aside)), -1.15, 1.15) * Math.min(1, flat / 0.35);
  const pitch = g.show ? (p.sings ? -0.2 : -0.05) : away ? (p.team === g.server ? 0.05 - 0.15 * glad * (c.key === 'roar') : 0.3) : clamp(-Math.atan2(b.y - head.y - 0.1, Math.max(0.25, flat)), -0.85, 0.6);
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

  if (now > a.blinkAt + 0.3 || now < a.blinkAt - 6) a.blinkAt = now + (Math.random() < 0.15 ? 0.05 : 1.5 + Math.random() * 3); // now and then twice
  const lids = smoothstep(now, a.blinkAt, a.blinkAt + 0.07) * (1 - smoothstep(now, a.blinkAt + 0.12, a.blinkAt + 0.27)); // down fast, up slower
  // Two or three of them sing (`p.loud`), the others listen with their lips together, as a real team does.
  const { sing } = c, own = (Math.sin(p.height * 777 + p.n * 5) + 1) / 2, wide = sing ? sing.open * p.loud : 0;
  a.voice ??= { aa: 0, oo: 0, ee: 0, feel: 0 };
  for (const v of ['aa', 'oo', 'ee']) a.voice[v] += ((sing?.vowel === v ? wide * { aa: 0.75, oo: 0.85, ee: 0.42 }[v] : 0) - a.voice[v]) * (1 - Math.exp(-dt * 20));
  a.voice.feel += ((g.show && p.sings ? 0.6 : 0) - a.voice.feel) * (1 - Math.exp(-dt * 4));
  for (const { morphTargetInfluences: m, morphTargetDictionary: d } of faces) {
    m[d.blink] = Math.max(lids, sing?.long && p.loud < 0.9 ? 0.9 : 0);
    for (const v in a.voice) m[d[v]] = a.voice[v];
    m[d.effort] = effort;
    m[d.smile] = a.smile * (1 - effort);
    m[d.breath] = sing ? 0 : Math.max(c.mouth ?? 0, a.tired * (0.35 + 0.4 * Math.sin(a.lungs)) * (1 - effort));
  }
}

