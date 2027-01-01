// The 3D view, the inputs and the sounds. All rules live in sim.js.
import * as THREE from 'three';
import {
  partyEye, shotCharge, verdict, createGame, step, canServe, crosses, OPEN, openLane, CUT, POINT, winsSet, pointFor, serveTarget, serveHead, spikeHead, SET_WITH, serveFrom, isOut, HALF_W, HALF_L, serverOf, serveReady, setChoice, hitterFor, shotKind, shotTarget, BLOCK_JUMP, BALL_R, blockPlace, chance,
} from './sim.js';
import { act, KIT } from './athletes.js';
import { TEAMS, HOST, clubOf } from './teams.js';
import { open, panel, press } from './menu.js';
import { buildClaim, buildFlag, mine } from './flag.js';
import { CLUB, field } from './nations.js';
import { loadPlayers, animate, wear } from './real.js';
import { buildFolk } from './folk.js';
import { buildGym } from './gym.js';
import { buildPost, mirrored, plain } from './post.js';
import { blip, drums, hear, heat, hush, judge, learn, music, wake } from './sound.js';
import { buildReplay } from './replay.js';
import { buildShow } from './show.js';

const phone = matchMedia('(hover: none) and (pointer: coarse)').matches; // nothing to play with there, so it shows a match
const watch = phone || new URLSearchParams(location.search).has('auto'); // ?auto lets the computer play both sides, with no home screen
let auto = true, atHome = !watch, home = 0; // behind the home screen the computer plays too. `home` is the team that plays at home
const g = createGame({ auto: [true, true], seed: Date.now() >>> 0 });
window.vb = g; // for scripts that drive or measure the game, with window.vbView below

// --- scene ---
const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
let sharp = Math.min(devicePixelRatio, 1.6);
renderer.setPixelRatio(sharp);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
const eye = new THREE.Vector3(0, 6.4, 15.5), look = new THREE.Vector3(0, 1.2, 0), to3 = new THREE.Vector3();
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  lens(null);
}
function lens(fov) {
  camera.fov = fov ?? (camera.aspect < 1.4 ? 62 : 46); // a narrow window needs a wider lens to keep the court in
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const gym = buildGym(scene, renderer), post = buildPost(renderer, scene);

function disc(inner, outer, color, opacity) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  scene.add(m);
  return m;
}

const athletes = await loadPlayers(scene, g.people);
for (const { model } of athletes) model.traverse((o) => { if (o.castShadow) mirrored(o); }); // the floor shows the big pieces only
gym.fill(); // twice the size of the players, so it does not hold up the start
window.vbView = { post, renderer, scene, camera, gym, athletes, show: true }; // `show` off leaves out the replays, the anthems, the toss and the change of ends, for scripts
const athleteOf = (p) => athletes.find((a) => a.p === p); // places change with the rotation, people do not
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(BALL_R * 1.5, 32, 20),
  new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.5 }),
);
ball.castShadow = true;
mirrored(ball);
scene.add(ball);
// An indoor ball: a cube blown round, three strips a face, turned a quarter from one face to the next.
function ballTexture() {
  const W = 1024, H = 512, c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d'), img = x.createImageData(W, H);
  const STRIPS = [[255, 205, 20], [250, 250, 246], [24, 74, 190]], SEAM = [40, 44, 56];
  for (let i = 0; i < W * H; i++) {
    const lon = (i % W + 0.5) / W * Math.PI * 2, lat = (Math.floor(i / W) + 0.5) / H * Math.PI;
    const d = [Math.sin(lat) * Math.cos(lon), Math.cos(lat), Math.sin(lat) * Math.sin(lon)], far = d.map(Math.abs);
    const f = far.indexOf(Math.max(...far)), across = (n) => Math.atan(d[(f + n) % 3] / far[f]) / (Math.PI / 4); // -1 to 1 over the face
    const a = across(1), edge = Math.min(Math.abs(Math.abs(a) - 1 / 3), 1 - Math.abs(a), 1 - Math.abs(across(2)));
    img.data.set([...(edge < 0.03 ? SEAM : STRIPS[Math.min(2, Math.floor((a + 1) * 1.5))]), 255], i * 4);
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// A trail behind the ball, green after a perfect touch.
const TRAIL = 44;
const trail = new THREE.InstancedMesh(
  new THREE.SphereGeometry(BALL_R * 1.2, 10, 8),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false }),
  TRAIL,
);
trail.frustumCulled = false;
scene.add(trail);
const past = [], m4 = new THREE.Matrix4();
const ballShadow = disc(0, 0.15, 0x000000, 0.45);
const youRing = disc(0.42, 0.52, 0xffe14a, 0.95); // under the player you control
const youArrow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
youArrow.rotation.x = Math.PI;
scene.add(youArrow);
// Where the middle has to stop to close your block beside the wing: green once he is there.
const stopRing = disc(0.36, 0.46, 0xffffff, 0.9);
function showStop(you, plan) {
  stopRing.visible = !!you && you.idx < 3 && g.state === 'rally' && g.block?.team === 0 && g.block.plan === plan && !plan.player.swung;
  stopRing.visible &&= you.idx === 1 ? Math.abs(plan.x) > 1.5 && !g.help : g.help;
  if (!stopRing.visible) return;
  const mid = g.players[1], to = blockPlace(g, mid);
  stopRing.position.set(to, 0.036, 0.55);
  stopRing.material.color.set(Math.abs(mid.x - to) < 0.25 && Math.abs(mid.z) < 1.2 ? 0x3dff7a : 0xffffff);
}
const burst = disc(0.85, 1, 0x3dff7a, 0); // spreads out from a perfect release
const marker = disc(0.3, 0.4, 0xffffff, 0.9); // where the ball will be played
const youSpot = disc(0, 0.42, 0xffe14a, 0.55); // fills your ring when the ball is yours to receive
const toBall = new THREE.Mesh( // from the receiver to the place where he meets the ball
  new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.8, depthWrite: false }),
);
toBall.rotation.order = 'YXZ';
toBall.rotation.x = -Math.PI / 2;
scene.add(toBall);
for (const m of [youRing, youSpot, youArrow, toBall, marker, stopRing]) plain(m.material); // else they fade into the sand
let youWere = null, youSince = 0;
// Your shot, serve or spike: an arrow lying on the floor. A hollow rounded head with a small
// triangle in it, a split shaft that flares and fades away behind, a thin white edge. Power heats it from yellow to red.
const arrow = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI),
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { size: { value: new THREE.Vector2() }, head: { value: new THREE.Vector2() }, lines: { value: new THREE.Vector3() }, goal: { value: new THREE.Vector3() }, power: { value: 0 }, seen: { value: 1 }, glow: { value: 0 }, judged: { value: false }, judge: { value: new THREE.Color() }, lost: { value: false } },
    vertexShader: `varying vec2 at, spot; uniform vec2 size;
      void main() { at = vec2((uv.x - 0.5) * size.x, uv.y * size.y); spot = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // In metres: at.x across, at.y from the tail. head is the half width and the length of the head. Where the ball
    // would be out, or in the net, it is empty: goal is the target, and in z how much of the head the ball can really land in.
    fragmentShader: `varying vec2 at, spot; uniform vec2 size, head; uniform vec3 lines, goal; uniform float power, glow, seen; uniform bool lost, judged; uniform vec3 judge;
      float triangle(vec2 p, vec2 q) { // how far outside a triangle with its tip at 0 and its base at q.y
        p.x = abs(p.x);
        vec2 a = p - q * clamp(dot(p, q) / dot(q, q), 0.0, 1.0), b = p - q * vec2(clamp(p.x / q.x, 0.0, 1.0), 1.0);
        float s = -sign(q.y);
        vec2 d = min(vec2(dot(a, a), s * (p.x * q.y - p.y * q.x)), vec2(dot(b, b), s * (p.y - q.y)));
        return -sqrt(d.x) * sign(d.y);
      }
      void main() {
        float w = head.x, neck = size.y - head.y, along = clamp(at.y / neck, 0.0, 1.0), x = abs(at.x), r = 0.16 * w;
        float tri = triangle(vec2(at.x, size.y - 2.4 * r - at.y), vec2(w - 1.55 * r, head.y - 3.4 * r)) - r;
        float ring = max(tri, -0.27 * w - tri), shaft = max(x - w * (0.36 + 0.75 * pow(1.0 - along, 2.6)), at.y - neck - 0.1 * w);
        float shape = min(max(min(ring, shaft), 0.055 * w - x), tri + 0.41 * w); // the split runs up to the small triangle
        float px = fwidth(shape), edge = max(0.022, px * 0.45);
        float body = 1.0 - smoothstep(-px, 0.0, shape), line = 1.0 - smoothstep(edge, edge + px * 0.8, abs(shape));
        float fade = smoothstep(0.02, 0.5, along);
        vec3 yellow = vec3(1.0, 0.80, 0.08), hot = power < 0.5 ? mix(yellow, vec3(1.0, 0.45, 0.02), power * 2.0) : mix(vec3(1.0, 0.45, 0.02), vec3(1.0, 0.07, 0.03), power * 2.0 - 1.0);
        vec3 c = mix(yellow, hot, smoothstep(0.15, 0.95, along)) + glow * vec3(0.0, 0.38, 0.12);
        if (judged) c = judge + glow * 0.25;
        vec2 land = abs(goal.xy + (spot - goal.xy) * goal.z);
        if (lost || (at.y > neck && (land.x > lines.x || land.y > lines.y || land.y < lines.z))) body *= 0.1;
        c = mix(c, vec3(1.0), line * 0.85);
        gl_FragColor = vec4(mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)), max(body * 0.94, line * 0.85) * fade * seen);
        #include <colorspace_fragment>
      }`,
  }),
);
plain(arrow.material);
arrow.renderOrder = 1; // over the lines of the court, and under the net and the players
arrow.frustumCulled = false;
scene.add(arrow);
const TIMING = { green: '#2ee66b', yellow: '#ffd21f', red: '#ff3b2a' };
const HEAD = [1.0, 2.9]; // half width and length of the head, no smaller than this however sure the shot is. Long, since it is seen from low
// `lost` leaves only the outline: out, or too late. `head` is where the ball can land, and with none it is the target itself.
// On a hit `timing` colours it whole, with what a press would give now.
function showArrow(from, to, power, lost, head = [0, 0], timing = null, seen = 1) {
  const u = arrow.material.uniforms, dx = to.x - from.x, dz = to.z - from.z, [w, l] = HEAD.map((v, i) => Math.max(v, head[i]));
  const long = Math.min(Math.hypot(dx, dz) - 0.6, 11) + l * 2 / 3, yaw = Math.atan2(dx, dz), mid = l * 2 / 3 - long / 2;
  u.size.value.set(w * 2.4, long);
  u.head.value.set(w, l);
  u.lines.value.set(HALF_W + BALL_R, HALF_L + BALL_R, to.near ?? 0); // as in isOut()
  u.goal.value.set(to.x, to.z, head[0] / w);
  u.power.value = power;
  u.seen.value = seen;
  u.glow.value = power >= 1 && !lost ? 0.5 + 0.5 * Math.sin(performance.now() / 45) : 0;
  u.lost.value = lost;
  u.judged.value = !!timing;
  if (timing) u.judge.value.set(TIMING[timing]).convertLinearToSRGB(); // the shader writes to the screen as it is
  arrow.rotation.y = yaw;
  arrow.position.set(to.x + Math.sin(yaw) * mid, 0.03, to.z + Math.cos(yaw) * mid);
  arrow.scale.set(w * 2.4, 1, long);
}

// --- input ---
const keys = new Set();
const input = { mx: 0, mz: 0, press: null, release: null };
let onPad = false; // the last thing he touched: the prompts speak its language
const edges = []; // button presses and releases waiting for a simulation step
let paused = false;
function setPaused(on) {
  paused = on;
  open(on ? 'pause' : g.state === 'over' && !auto ? 'over' : show.panel);
  hush(on);
}
document.addEventListener('visibilitychange', () => {
  if (atHome || phone) hush(document.hidden);
  else if (document.hidden) setPaused(true);
});
// A match from the first serve. The same object, since scripts and the players on screen hold on to it, and its clock goes on.
function fresh() {
  Object.assign(g, createGame({ auto: [auto, true], seed: Date.now() >>> 0 }), { time: g.time });
  athletes.forEach((a, i) => { a.p = g.people[i]; });
  flown = film = moment = null;
  pelted = false;
  replay.stop();
  show.stop();
  gym.turn(false);
  ended = null;
  closing = 0;
  skipping = false;
  document.body.classList.remove('replay');
  wiped = false;
  edges.length = 0;
}
// Which country stands in for the home club, if any, and who plays at home.
let country = null;
function host(team, n = null) {
  if (team === home && n === country) return;
  home = team;
  country = n;
  field(n);
  wear(athletes, home);
  gym.host(home);
}
const represent = (n) => { flag.hoist(n?.cloth); host(n && CLUB[n.code] === 1 - HOST ? 1 : 0, n && n.code in CLUB ? null : n); }; // his team on the home screen is always team 0
const RAISED = ['title', 'flags', 'card']; // the screens with the flag behind them
function raise() {
  const on = RAISED.includes(panel()?.id);
  if (on && show.on) { // the button that asks for it lies on the empty flag
    flag.middle(to3).project(camera);
    Object.assign($('claim').style, mine() ? { left: '', top: '' } : { left: `${(to3.x + 1) * 50}%`, top: `${(1 - to3.y) * 50}%` });
  }
  if (on === show.on) return;
  if (!on) return fresh();
  represent(mine());
  play([['flag']]);
}
function goHome() {
  paused = false;
  hush(false);
  auto = atHome = true;
  document.body.classList.add('home');
  open('modes');
  music(true);
  fresh();
}
function startMatch(club, n = null) {
  auto = atHome = false;
  host(club === HOST ? 0 : 1, n);
  document.body.classList.remove('home');
  open(null);
  music(false);
  $('msg').textContent = '';
  fresh();
  if (window.vbView.show) play([...[1 - home, home].filter((team) => TEAMS[clubOf(team, home)].anthem).map((team) => ['anthem', team]), ['toss']]); // the guests' first
  if (n?.team.anthem) learn(n.team.anthem[0]);
}
function play(scenes) {
  for (const m of [ball, ballShadow, trail, arrow, burst, marker, stopRing, youRing, youSpot, youArrow, toBall]) m.visible = false;
  show.start(scenes, home);
}
const MENU_KEY = { Space: 'ok', Enter: 'ok', Escape: 'back', KeyL: 'back', ArrowLeft: -1, ArrowUp: 'up', KeyA: -1, KeyW: 'up', ArrowRight: 1, ArrowDown: 'down', KeyD: 1, KeyS: 'down' };
const KEY = { Space: 'x', KeyJ: 'sq', KeyK: 'tri', KeyL: 'o', KeyF: 'bait', KeyR: 'cross', KeyG: 'behind' };
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey) return; // the browser's own, like reload
  if (e.target.tagName === 'INPUT' && !['Escape', 'Enter', 'ArrowDown'].includes(e.code)) return; // he is writing
  const on = panel(), todo = on && MENU_KEY[e.code];
  if (todo) e.preventDefault(); // or the browser presses the button once more
  if (e.repeat) return;
  speak(false);
  if (atHome || (on && todo && e.code !== 'Escape')) { if (todo) press(todo); return; }
  if (e.code === 'KeyH' || e.code === 'KeyP' || e.code === 'Escape') { setPaused(!paused); return; }
  keys.add(e.code);
  if (KEY[e.code]) { edges.push(['press', KEY[e.code]]); e.preventDefault(); }
});
addEventListener('keyup', (e) => {
  if (panel() && e.code === 'Space') e.preventDefault();
  keys.delete(e.code);
  if (KEY[e.code]) edges.push(['release', KEY[e.code]]);
});
document.getElementById('pauseButton').addEventListener('click', () => setPaused(true));
document.getElementById('again').addEventListener('click', playAgain);
function playAgain() {
  open(null);
  fresh();
  if (window.vbView.show) play([['toss']]);
}
document.getElementById('resume').addEventListener('click', () => setPaused(false));
for (const el of document.querySelectorAll('[data-home]')) el.addEventListener('click', goHome);
for (const el of document.querySelectorAll('[data-club]')) el.addEventListener('click', () => startMatch(+el.dataset.club));
document.getElementById('start').addEventListener('click', () => music(true));
addEventListener('mousedown', (e) => {
  if (panel() || e.target.closest('button')) return;
  if (e.button === 0) edges.push(['press', 'x']); });
addEventListener('mouseup', (e) => { if (e.button === 0) edges.push(['release', 'x']); });
addEventListener('blur', () => {
  for (const c of keys) if (KEY[c]) edges.push(['release', KEY[c]]);
  keys.clear();
});

const PAD = { 0: 'x', 1: 'o', 2: 'sq', 3: 'tri', 4: 'cross', 5: 'bait', 7: 'behind', 9: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right' }; // cross, circle, square, triangle, L1, R1, R2, Options, the arrows
const MENU_PAD = { x: 'ok', o: 'back', up: 'up', left: -1, down: 'down', right: 1 };
let leaning = false; // the stick moves one button a push
const padWas = {};
function readInput() {
  let mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  let mz = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  const pad = [...navigator.getGamepads()].find(Boolean);
  if (pad) {
    if (Math.hypot(pad.axes[0], pad.axes[1]) > 0.2) { mx = pad.axes[0]; mz = pad.axes[1]; speak(true); }
    for (const [i, name] of Object.entries(PAD)) {
      const down = !!pad.buttons[i]?.pressed;
      if (down !== !!padWas[i]) {
        if (down) { wake(); speak(true); }
        if (atHome && name === 'pause') { if (down && panel().id === 'title') press('ok'); }
        else if (panel() && name !== 'pause') { if (!down) edges.push(['release', name]); else if (MENU_PAD[name]) press(MENU_PAD[name]); }
        else if (name !== 'pause') edges.push([down ? 'press' : 'release', name]);
        else if (down) setPaused(!paused);
      }
      padWas[i] = down;
    }
  }
  const push = pad ? (Math.abs(pad.axes[0]) > Math.abs(pad.axes[1]) ? pad.axes[0] : pad.axes[1]) : 0;
  if (panel() && !leaning && Math.abs(push) > 0.6) press(Math.abs(pad.axes[0]) > Math.abs(pad.axes[1]) ? Math.sign(push) : push > 0 ? 'down' : 'up');
  leaning = Math.abs(push) > (leaning ? 0.3 : 0.6);
  const len = Math.hypot(mx, mz);
  input.mx = len > 1 ? mx / len : mx;
  input.mz = len > 1 ? mz / len : mz;
}

// --- messages ---
const $ = (id) => document.getElementById(id);
let msgUntil = 0;
function say(text, color = '#fff', secs = 0.9) {
  const s = $('msg').style;
  $('msg').textContent = text;
  s.color = color;
  s.opacity = 1;
  msgUntil = performance.now() + secs * 1000;
}
// The prompts and the guide are written for a pad. On a keyboard each button becomes its key.
const KEYS = { '✕': 'Space', '□': 'J', '△': 'K', '○': 'L', R1: 'F', L1: 'R', 'the stick': 'WASD' };
const named = (text) => (onPad ? text : text.replace(/[✕□△○]|R1|L1|the stick/g, (b) => KEYS[b]));
const guide = [...document.querySelectorAll('.keys')].map((td) => [td, td.textContent]);
function speak(pad) {
  if (pad === onPad) return;
  onPad = pad;
  document.body.classList.toggle('onpad', pad);
  for (const [td, text] of guide) td.textContent = named(text);
}
for (const [td, text] of guide) td.textContent = named(text);
const NEXT = {
  serve: 'Hold ✕ safe  ·  □ float  ·  △ jump',
};
// On defence: which blocker you hold, how to get the next one or the middle's help (+1), and the jump.
const picking = (you) => (g.help ? (you.idx === 1 ? '● ● ●  ·  ✕' : '● ●  ·  ✕') : ['L1 +1  ·  ●  ·  ▶ R1  ·  ✕', 'L1 ◀  ·  ●  ·  ▶ R1  ·  ✕', 'L1 ◀  ·  ●  ·  +1 R1  ·  ✕'][you.idx]);
const ZONE_COLOR = { green: '#3dff7a', yellow: '#ffd52e', red: '#ff4b3a' };
const KIND_COLOR = { pass: 0xffffff, set: 0x5cc8ff, attack: 0xfff04a, free: 0xffffff };

let steep = false; // your last hit was a short one, so a miss says so
let tooled = -9; // when a ball went off the block and out
let landed = 0; // when the last point ended
let flown = null; // a serve or a hit in the air, until somebody touches it: its arrow stays where the ball comes down
function comesDown(b) {
  const T = (b.vy + Math.sqrt(b.vy ** 2 + 2 * b.g * Math.max(0, b.y - BALL_R))) / b.g;
  return { x: b.x + b.vx * T, z: b.z + b.vz * T };
}
let ended = null; // the set just won, until the teams have changed ends
let served = null; // the serve in play, until they have really passed it: a point before that is an ace
let hold = 0, shake = 0, green = 0, burstAt = -9, swung = null; // your last press on a hit: its colour, and when
// What happens between two points: the celebration, on a great one its replay, and the wipe that hides everybody going back to his place.
// A word on your timing beside the player, gone in a moment.
let graded = 0;
function grade(p, when, color, lane) {
  const el = $('grade');
  el.innerHTML = `<b style="color:${color}">${when}</b>${lane ? `<span>${lane}</span>` : ''}`;
  pin(el, p);
  graded = performance.now() + 1100;
}
let pelted = false; // somebody took it in the face in this rally: that is replayed
let smashed = false, hung = 0; // the last touch was a smash, and the attack that hung in the air
let moment = null, film = null, sinceFilm = 9, wiped = false; // the last hit or block, and the replay it is waiting for
// Your hitter is up, the pass and the set were good, and no hands are on the way of his shot: time slows until he meets the ball. HOLD ON.
function opening() {
  const { plan } = g, p = plan?.player, left = plan ? plan.at - g.time : 0;
  if (auto || !window.vbView.show || g.state !== 'rally' || plan?.kind !== 'attack' || plan.team !== 0 || plan.quick || !p.air || p.run?.released !== undefined || left > 0.3 || left < -0.05) return false;
  if (g.setQ < 0.7 || openLane(g, 1, crosses(plan, shotTarget(g, p, 'spike', p.aim))) < OPEN) return false;
  if (hung !== plan) { hung = plan; const e = { type: 'open', team: 0 }; hear(e, home); gym.see(e, g.ball); }
  return true;
}
function wipe() {
  if (atHome) return;
  const w = $('wipe');
  w.classList.remove('go');
  void w.offsetWidth; // so that it starts again
  w.classList.add('go');
}
function handleEvents() {
  for (const e of g.events.splice(0)) {
    judge(e, g);
    if (e.type === 'point') g.party.big = e.big;
    if (!atHome) hear(e, home);
    gym.see(e, g.ball);
    if (e.type === 'serve') served = { team: e.team, kmh: Math.round(e.speed * 3.6), touched: false };
    else if (served && e.type === 'touch') { if (served.touched || e.team === served.team) served = null; else served.touched = true; }
    if (e.type === 'touch') {
      smashed = !!e.smash;
      if (e.team === 0 && !auto && ['spike', 'placed', 'tip'].includes(e.kind)) { // how you did, in two words each: when you pressed, and what was in front of you
        const [when, color] = swung && g.time - swung.at < 0.6 ? [swung.when === 'perfect' ? 'Perfect' : `${swung.timing === 'red' ? 'Too' : 'A bit'} ${swung.when}`, swung.color] : ['No press', TIMING.red];
        grade(g.players[e.idx], when, color, e.kind !== 'spike' ? '' : e.open > 0.85 ? 'Wide open' : e.open > OPEN ? 'Open' : 'Into the block');
      }
    } else if (e.type === 'peluche') {
      say('¡PELUUUUUCHE!', '#ffd21f', 2);
      $('msg').classList.add('huge');
      shake = 0.7;
      hold = 0.16;
      pelted = true;
    }
    if (e.type === 'serve' || e.type === 'block' || (e.type === 'touch' && ['spike', 'placed', 'tip', 'second'].includes(e.kind))) moment = { at: g.time, x: g.ball.x, z: g.ball.z || 1 };
    else if (e.type === 'cut') {
      wiped = pelted = false;
      film = moment = null;
      snap = true;
      for (const a of athletes) { a.px = a.p.x; a.pz = a.p.z; a.offX = a.offZ = 0; a.yaw = a.p.team ? 0 : Math.PI; }
    } else if (e.type === 'point') {
      landed = g.time;
      sinceFilm++;
      if (!auto && window.vbView.show && moment && !e.fault && (winsSet(g, e.winner) || pelted || (e.big && sinceFilm > 4))) { film = moment; sinceFilm = 0; }
    }
    if (e.type === 'touch') {
      const hard = e.kind === 'spike', who = g.players[e.team * 6 + e.idx];
      flown = !auto && ['spike', 'placed', 'tip', 'second'].includes(e.kind) ? { from: { x: who.x, z: who.z }, power: e.power, timing: e.team === 0 && swung && g.time - swung.at < 0.6 ? swung.timing : null } : null; // yours keeps the colour you earned
      athleteOf(who).shot = e.kind;
      act(athleteOf(who), e.kind === 'second' ? 'tap' : e.kind === 'set' || e.kind === 'dump' ? 'set' : e.kind === 'pass' || e.kind === 'free' ? 'bump' : 'hit', g.time);
      green = 0;
      if (e.kind === 'pass' && !e.dive && e.pace > 12 && e.q < 0.6) athleteOf(who).knockedAt = g.time;
      steep = e.team === 0 && !auto && e.steep;
      if (hard) shake = Math.max(0, (e.speed - 12) / 11) * 0.35; // the harder the hit, the bigger the bang
      if (e.smash) { hold = 0.13; shake = 0.6; }
      else if (e.pure) hold = 0.07; // right on time: everything stops for a blink on the ball, and then it is gone
      const air = ['spike', 'placed', 'tip'].includes(e.kind);
      if (e.team === 0 && !auto && air) green = flown.timing === 'green' ? 1 : 0; // the trail of a hit right on time
      else if (e.team === 0 && !auto && !e.dive && e.zone === 'green' && e.q > 0.8) {
        blip(880, 0.18, 0.2);
        green = 1;
        burstAt = g.time;
        burst.material.color.set(TIMING.green);
        burst.position.set(who.x, 0.05, who.z);
      }
    } else if (e.type === 'blockJump' && !auto) { // the same colours for your block: green on time, red not
      burstAt = g.time;
      burst.material.color.set(e.early || e.late ? TIMING.red : TIMING.green);
      burst.position.set(g.players[e.idx].x, 0.05, 0.6);
    } else if (e.type === 'swing') { // the answer to your press, at once: the ball and the ring under him take its colour
      const who = g.players[e.team * 6 + e.idx];
      swung = { timing: e.timing, when: e.when, color: TIMING[e.timing], at: g.time };
      if (e.timing === 'green') blip(880, 0.18, 0.2);
      burstAt = g.time;
      burst.material.color.set(swung.color);
      burst.position.set(who.x, 0.05, who.z);
    } else if (e.type === 'whiff' && e.team === 0) {
      say(auto ? 'Missed' : e.why, '#ff7a6b');
    } else if (e.type === 'block') {
      flown = null;
      tooled = e.tool ? g.time : -9;
      act(athleteOf(g.players[e.team * 6 + e.idx]), 'block', g.time);
      if (e.stuff) { shake = 0.3 + 0.4 * e.hard; if (e.hard > 0.5) hold = 0.1; }
      if (!auto) green = e.team === 0 && e.stuff ? 1 : 0;
    } else if (!atHome && (e.type === 'rush' || e.type === 'cross')) {
      blip(e.type === 'rush' ? 420 : 620, 0.08, 0.2);
    } else if (e.type === 'serve') {
      const who = g.players[e.team * 6 + e.idx];
      green = 0;
      flown = auto ? null : e.team === 0 ? e : { from: { x: who.x, z: who.z }, power: 1 };
      if (e.team === 0 && !auto) {
        if (e.zone === 'green') {
          green = 1;
          burstAt = g.time;
          burst.material.color.set(TIMING.green);
          burst.position.set(who.x, 0.05, who.z);
        }
      }
    } else if (e.type === 'set') {
      say(`${e.winner === 0 ? 'You win' : 'They win'} the set ${e.score[0]} : ${e.score[1]}`, e.winner === 0 ? '#7dff9b' : '#ff7a6b', 2.5);
      if (!auto && window.vbView.show && g.state !== 'over') ended = e;
    } else if (e.type === 'match') {
      $('overTitle').textContent = e.winner === 0 ? 'You win the match' : 'They win the match';
      $('overScore').textContent = `${g.sets[0]} : ${g.sets[1]} in sets`;
      if (!auto) open('over');
    } else if (e.type === 'point') {
      if (smashed && e.inside && !e.fault) { shake = 0.45; blip(70, 0.3, 0.9); } // on the floor
      if (e.fault === 'SERVE NOT HIT' && !auto) say('Release before contact', '#ff7a6b', 1.8);
      else if (e.fault && !auto) say(`${e.fault} · point ${e.winner === 0 ? 'you' : 'them'}`, '#ff7a6b', 1.8);
      else if (flown?.aimed && !e.inside) say(isOut(flown.aimed) ? 'Aimed out · point them' : `Out · ${flown.power > 0.5 ? 'too much power' : 'too close to the line'} · point them`, '#ff7a6b', 1.8);
      else if (steep && e.winner === 1 && g.lastTeam === 0) say(`${e.inside ? 'In the net' : 'Out'} · too sharp for that power`, '#ff7a6b', 1.8);
      else if (g.time - tooled < 1.6 && !e.inside) say(`Off the hands · point ${e.winner === 0 ? 'you' : 'them'}`, e.winner === 0 ? '#7dff9b' : '#ff7a6b', 1.8);
      else if (served?.team === e.winner && !e.fault) { say(`ACE  ·  ${served.kmh} km/h`, e.winner === 0 ? '#ffd21f' : '#ff7a6b', 2.2); if (e.winner === 0) shake = 0.35; }
      else say(`${e.inside ? 'In' : 'Out'} · point ${e.winner === 0 ? 'you' : 'them'}`, e.winner === 0 ? '#7dff9b' : '#ff7a6b', 1.5);
    }
  }
}

// --- frame ---
// While the pass is on its way to your setter, every man he can play wears a label, and the one the stick picks is lit.
function setLabel() {
  const { plan } = g;
  const setting = !auto && g.state === 'rally' && plan?.team === 0 && plan.kind === 'set', setter = plan?.player;
  // The same question the touch will ask. The button is an old one until he has planted for this ball.
  const onTwo = setting && shotKind(plan, SET_WITH[setter.plantButton], setter.air, setter.aim) !== 'set';
  const choice = setting && !onTwo && setChoice(g, 0, setter.aim), fault = onTwo && plan.jump && setter.idx > 2;
  const plays = setting ? plan.open.map((c) => (c === 'mid' && g.cross[0] ? 'cross' : c)) : [];
  $('next').classList.toggle('bad', !!fault);
  if (onTwo) $('next').textContent = fault ? '▲ on two is a FAULT' : plan.jump ? '▲ attack on two' : '▲ drop it over';
  for (const el of document.querySelectorAll('.opt')) {
    const c = el.dataset.play, man = plays.includes(c) && hitterFor(g, 0, c);
    // The man coming round behind has one label, unless the stick asks for his side.
    const shown = man && (c === choice || c === 'cross' || man !== g.cross[0]);
    el.textContent = shown ? (man.star ? '★ ' : '') + { left: '◀ 4', mid: g.rush[0] ? '● quick' : '● middle', cross: g.cross[0]?.idx === 2 ? '● piston' : '● between', right: g.behind[0] ? '● behind' : '2 ▶', pipe: '▼ pipe' }[c] : '';
    el.classList.toggle('on', c === choice);
    if (shown) pin(el, man);
  }
}
function pin(el, p) {
  to3.set(p.x, p.y + 2.45, p.z).project(camera);
  el.style.left = `${(to3.x + 1) / 2 * innerWidth}px`;
  el.style.top = `${(1 - to3.y) / 2 * innerHeight}px`;
}

let lastSim = 0;
function sync(now, dt) {
  const simDt = g.time - lastSim; // the bodies stop when the game does
  lastSim = g.time;
  for (const a of athletes) animate(a, g, simDt);
  const b = g.ball;
  ball.visible = ballShadow.visible = trail.visible = true; // a scene hides them
  ball.position.set(b.x, b.y, b.z);
  ball.rotation.x += b.vz * simDt * 1.5;
  ball.rotation.z -= b.vx * simDt * 1.5;
  past.length = Math.min(past.length, TRAIL);
  const fast = Math.min(1, Math.hypot(b.vx, b.vy, b.vz) / 22);
  for (let i = 0; i < TRAIL; i++) {
    const s = past[i] && g.state === 'rally' ? (1 - i / TRAIL) * fast : 0, at = past[i] ?? [0, 0, 0];
    trail.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(at[0], at[1], at[2]));
  }
  trail.instanceMatrix.needsUpdate = true;
  trail.material.color.set(green ? 0x3dff7a : 0xffffff);
  const spread = (g.time - burstAt) / 0.45;
  burst.visible = spread < 1;
  burst.scale.setScalar(0.8 + spread * 1.6);
  burst.material.opacity = 1 - spread;
  ballShadow.position.set(b.x, 0.03, b.z);
  ballShadow.scale.setScalar(1 + b.y * 0.12);
  let ripe = false, tint = null;

  const you = auto ? null : g.players[g.control];
  const yours = !!you && (g.state === 'rally' || (g.state === 'serve' && g.server === 0)); // nobody is yours until their serve is hit
  if (yours && you !== youWere) youSince = g.time;
  youWere = yours ? you : null;
  if (you) {
    youRing.position.set(you.x, 0.035, you.z);
    youRing.scale.setScalar(1 + 2.5 * Math.max(0, 1 - (g.time - youSince) / 0.25)); // closes in on the player you just got
    youArrow.position.set(you.x, you.y + 2.3 + Math.sin(now / 180) * 0.05, you.z);
  }
  youArrow.visible = yours && g.state === 'rally';

  const plan = g.plan;
  const label = $('next');
  const ours = you && plan?.team === 0 && plan.player === you;
  const loading = ours && [you.plant, you.coming, you.going].includes(plan);
  const hitter = ours && plan.kind === 'attack' && !you.swung ? you : null;
  const run = hitter && hitter.run?.plan === plan ? hitter.run : null;
  const receiving = ours && !hitter && !loading && !plan.out;
  const gap = receiving ? Math.hypot(plan.x - you.x, plan.z - you.z) : 0;
  const ready = receiving && gap <= 0.45;
  label.textContent = '';
  marker.visible = !!plan && !loading && !run;
  if (marker.visible) {
    marker.position.set(plan.x, 0.04, plan.z);
    marker.material.color.set(plan.out ? 0xff5a4a : ready ? 0x3dff7a : KIND_COLOR[plan.kind]);
    marker.material.opacity = ours ? 1 : 0.3;
  }
  youRing.visible = yours && g.state === 'rally' && !run;
  youSpot.visible = !!receiving;
  toBall.visible = gap > 0.9;
  if (receiving) {
    youSpot.position.set(you.x, 0.034, you.z);
    youSpot.material.color.set(ready ? 0x3dff7a : 0xffe14a);
    label.textContent = plan.kind === 'set' ? 'L1 between  ·  L1+R1 centre  ·  R1 behind  ·  △ □ ○' : ready ? 'Press ✕ now' : 'Run to the ring  ·  ✕';
  }
  if (chance(g)) label.textContent = '△ hit it  ·  ✕ pass';
  if (toBall.visible) {
    toBall.position.set((you.x + plan.x) / 2, 0.033, (you.z + plan.z) / 2);
    toBall.rotation.y = Math.atan2(plan.x - you.x, plan.z - you.z);
    toBall.scale.set(0.12, gap - 0.9, 1);
  }
  if (ours && plan.out) label.textContent = 'Out  ·  Let it go';
  if (loading && plan.kind === 'set') label.textContent = 'Tap a hitter  ·  ▲ drop it over';
  else if (ours && plan.kind === 'set' && you.call?.plan === plan && you.call.made) label.textContent = '△ to him  ·  □ to 2  ·  □ ▼ pipe';
  if (you && plan?.team === 1 && !g.block && you.idx < 3 && g.state === 'rally') $('next').textContent = picking(you);
  // Blocking: your front player facing their hitter.
  const wall = you && g.state === 'rally' && g.block?.team === 0 && g.time < g.block.plan.at && !you.air
    && g.block.men[0].p === you;
  if (wall) {
    const lead = g.block.plan.at - g.time;
    ripe = lead < BLOCK_JUMP[0] && lead > BLOCK_JUMP[1];
    tint = ripe ? ZONE_COLOR.green : null;
    $('next').textContent = ripe ? '✕' : picking(you);
  } else if (you?.air && you.blocking && g.block?.team === 0) {
    const x = g.block.plan.x;
    $('next').textContent = `${Math.abs(x) < 1.5 ? '◀ hands ▶' : x > 0 ? '◀ CROSS · LINE ▶' : '◀ LINE · CROSS ▶'} · ▲ over the net · ▼ soft`;
  }
  showStop(you, plan);
  const serve = you && g.state === 'serve' && g.server === 0 ? g.toss : null;
  if (you && g.state === 'serve' && g.server === 0 && !serve && serveReady(g) && canServe(g)) label.textContent = NEXT.serve;
  const action = serve || run;
  const serving = you && g.state === 'serve' && g.server === 0;
  if (g.state === 'serve' || (g.state === 'point' && g.time - landed > 0.7)) flown = null; // the ball is down, and so is its arrow
  // Theirs shows too, over the last second before the hit: where their hitter or server means to put it.
  const theirs = auto || flown ? null : g.state === 'serve' && g.server === 1 && g.toss ? { from: serverOf(g), to: ((t) => ({ x: -t.x, z: -t.z }))(serveTarget(g.toss.aim)), at: g.toss.at }
    : g.state === 'rally' && plan?.team === 1 && plan.look && !plan.player.swung ? { from: plan, to: plan.look, at: plan.at } : null;
  const soon = theirs ? 1 - (theirs.at - g.time) / 1.1 : 0;
  arrow.visible = !!flown || soon > 0 || serve?.holdAt !== undefined || (run && plan.at - g.time < 0.75); // yours as he goes up, never while he gets ready
  if (flown) {
    if (!flown.aimed && g.state === 'rally') flown.to = comesDown(b);
    const to = flown.aimed ?? flown.to;
    if (to) showArrow(flown.from, to, Math.min(flown.power, 0.99), isOut(to), flown.aimed ? serveHead(flown.power) : undefined, flown.timing);
    else arrow.visible = false;
  } else if (soon > 0) showArrow(theirs.from, theirs.to, Math.min(soon, 0.99), false);
  else if (arrow.visible) {
    const to = serving ? serveTarget(serve.aim) : shotTarget(g, hitter, shotKind(plan, run.button, true, hitter.aim), hitter.aim);
    const q = action ? shotCharge(g, action) : 0, outside = isOut(to);
    const locked = action?.released !== undefined, late = !!action && !locked && (serve ? g.time >= serve.at : q < 1 && g.time > plan.at);
    showArrow(serving ? serveFrom(g) : plan, to, q, outside || late, serving ? serveHead(q) : spikeHead(shotKind(plan, run.button, true, hitter.aim), hitter.aim, q), serving ? null : verdict(q),
      serving ? Math.max(0, Math.min(1, (serve.at - g.time - 0.3) / 0.35)) : 1); // your serve's is gone before you hit it: they cannot read it, and you can still change your mind
    if (action) {
      youArrow.visible = false;
      if (serve) tint = late ? null : q >= 1 ? TIMING.red : q > 0.55 ? '#ff8a1f' : null; // with the arrow gone the ball itself says how much power there is
      label.textContent = !serve ? '' : late ? 'Too late' : outside ? 'Outside the court' : locked ? '' : q >= 1 ? 'Release now' : 'Aim  ·  Release on red'; // a hit speaks in colours only
    }
  }
  if (swung && g.time - swung.at < 0.45) tint = swung.color;
  finish(now, dt, tint, b);
}

let snap = false; // the camera is there at once, after a cut
function finish(now, dt, tint, b) {
  setLabel();
  if (!onPad) $('next').textContent = named($('next').textContent);
  ball.material.color.set(tint ?? 0xffffff);
  ball.material.emissive.set(tint ?? 0x000000).multiplyScalar(0.35);

  const mark = (t) => { const k = pointFor(g, t); return k && g.state === 'serve' ? `<u>${k} point</u>` : ''; };
  const row = (team, club = clubOf(team, home)) => `<b style="border-color:#${KIT[club].jersey.toString(16).padStart(6, '0')}"><img src="${TEAMS[club].flag}" alt="">${TEAMS[club].name}<span>${g.server === team ? '●' : ''}</span><s>${g.sets[team]}</s></b><i>${g.score[team]}</i>`;
  const html = row(0) + row(1) + (mark(0) || mark(1));
  if ($('score').innerHTML !== html) $('score').innerHTML = html;
  if (now > msgUntil) $('msg').style.opacity = 0;
  if (now > msgUntil + 300) $('msg').classList.remove('huge');
  $('grade').style.opacity = now < graded ? 1 : 0;

  // The camera drifts with the ball and steps back when the play is deep on your side.
  shake = Math.max(0, shake - dt);
  if (atHome) { // drifts along the hall
    eye.set(Math.sin(now / 9000) * 7, 4.6 + Math.sin(now / 13000) * 0.8, 14.5);
    look.set(Math.sin(now / 9000) * 1.5, 2.6, -2);
    shake = 0;
  } else if (g.state === 'point' && !auto && POINT - g.timer > 0.6) { // close on the winners
    const [x, z] = partyEye(g), ease = 1 - Math.exp(-dt * 5);
    eye.lerp(to3.set(x, 1.9, z), ease);
    look.lerp(to3.set(g.party.x, 1.45, g.party.z), ease);
  } else if (g.state === 'rally' && !auto && hung && hung === g.plan) { // in on him
    const p = hung.player, ease = 1 - Math.exp(-dt * 6);
    eye.lerp(to3.set(p.x * 0.75, 4.2, p.z + 8.5), ease);
    look.lerp(to3.set(p.x * 0.85, 2.7, 0), ease);
  } else if (g.state === 'serve' && g.server === 0 && !auto) { // behind and above the server: him, and their whole court
    const s = serverOf(g), ease = snap ? 1 : 1 - Math.exp(-dt * 3), near = g.toss ? 0 : 1; // close behind him while he gets ready, and up to see the whole court as he throws
    eye.lerp(to3.set(s.x * (0.7 + 0.2 * near) - 0.5 - 0.5 * near, 7.2 - 3.4 * near, s.z + 8.4 - 3 * near), ease);
    look.lerp(to3.set(s.x * (0.4 + 0.3 * near), 0.7 * near, -2.6 + 2 * near), ease);
  } else {
    const ease = snap ? 1 : 1 - Math.exp(-dt * 2.5);
    eye.lerp(to3.set(b.x * 0.35, 5.5 + Math.max(0, b.y - 4) * 0.25, 15.2 + Math.max(0, b.z) * 0.2), ease);
    look.lerp(to3.set(b.x * 0.3, 1.3 + Math.max(0, b.y - 3) * 0.2, 1.2 + b.z * 0.08), ease);
  }
  snap = false;
  camera.position.copy(eye);
  camera.position.x += (Math.random() - 0.5) * shake;
  camera.position.y += (Math.random() - 0.5) * shake;
  camera.lookAt(look);
}

const H = 1 / 120;
const replay = buildReplay(athletes, ball, camera);
const folk = buildFolk(scene, gym);
const flag = buildFlag(scene);
const show = buildShow({ g, athletes, gym, scene, camera, cut: wipe, lens, folk, flag });
// The hall as the card shows it: drawn once at its size, and the screen put back.
function photo() {
  const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 675 });
  show.card();
  camera.aspect = 16 / 9;
  lens(27);
  renderer.setPixelRatio(1);
  renderer.setSize(1200, 675, false);
  post.draw(camera);
  c.getContext('2d').drawImage(renderer.domElement, 0, 0);
  setSharp(sharp);
  post.draw(camera);
  return c;
}
buildClaim({ represent, photo });
$('cardPlay').addEventListener('click', () => (mine().code in CLUB ? startMatch(CLUB[mine().code]) : startMatch(HOST, mine())));
$('sides').addEventListener('click', (e) => { if (e.target.closest('#mine')) startMatch(HOST, mine()); });
Object.assign(window.vbView, { scenes: show, folk });
let closing = 0, skipping = false; // the wipe at its end is running, and he asked for it
let last = performance.now(), acc = 0; // set after the models have loaded
// Timing comes first: when frames run slow for a while, draw fewer pixels. If that does not help, the
// limit is outside the game (a Mac in low power mode is held at 30), so the pixels come back.
// The floor's mirror goes with the first step, and the glow with the second.
let pace = 1 / 60, settled = 0, before = null;
function keepPace(raw) {
  pace += (Math.min(raw, 0.1) - pace) * 0.03;
  if (++settled < 150 || sharp <= 0.8 || document.hidden) return;
  if (before && pace > before.pace * 0.9) {
    setSharp(before.sharp);
    effects(before.mirror, before.glow);
    settled = -Infinity;
  } else if (pace > 1 / 56) {
    before = { pace, sharp, mirror: post.mirror, glow: post.glow };
    setSharp(Math.max(0.8, sharp * 0.75));
    effects(false, post.mirror);
    settled = 0;
  }
}
function effects(mirror, glow) {
  Object.assign(post, { mirror, glow });
  gym.painted(!glow, !mirror);
}
effects(true, true);
function setSharp(v) {
  sharp = v;
  renderer.setPixelRatio(v);
  resize();
}

function frame(now) {
  keepPace((now - last) / 1000);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  readInput();
  if (atHome) raise();
  if (panel()) edges.splice(0, edges.length, ...edges.filter(([what]) => what === 'release')); // nothing pressed on a screen reaches the game, but a button let go there counts, or the serve he held is lost
  if (!atHome && !paused) drums(show.on ? 0 : g.state === 'rally' ? 0.45 + 0.55 * heat() : g.state === 'point' ? (g.party.team === home ? 1 : 0.15) : g.state === 'over' ? 1 : 0.3);
  if (g.state === 'point' && g.timer < POINT - 0.8 && !replay.on && edges.some(([what]) => what === 'press')) film = null; // he skips it all
  if (!wiped && g.state === 'point' && g.timer <= CUT) { wipe(); wiped = true; }
  if (film && g.state === 'point' && g.timer <= 0.03 && !paused) { // the game stands still behind it
    replay.start(film);
    arrow.visible = false;
    film = null;
    document.body.classList.add('replay');
  }
  if (replay.on) {
    if (!paused) {
      if (edges.some(([what]) => what === 'press')) skipping = true;
      edges.length = 0;
      if ((skipping || replay.left <= CUT) && !closing) { wipe(); closing = CUT; }
      replay.play(dt);
      if (closing && (closing -= dt) <= 0) replay.stop();
      if (!replay.on) { closing = 0; skipping = false; document.body.classList.remove('replay'); }
      gym.tick(dt, g.ball);
      folk.tick(g.time, dt);
    }
    post.draw(camera);
    requestAnimationFrame(frame);
    return;
  }
  if (show.on) {
    if (!paused) {
      const pressed = edges.splice(0).some(([what]) => what === 'press');
      g.time += dt;
      show.tick(dt, pressed);
      if (show.on) for (const a of athletes) animate(a, g, dt);
      else replay.forget();
      lastSim = g.time;
      gym.tick(dt, { x: camera.position.x, z: camera.position.z });
      folk.tick(g.time, dt, g.show?.voice);
    }
    post.draw(camera);
    requestAnimationFrame(frame);
    return;
  }
  if (hold > 0) hold -= dt;
  else if (!paused) acc += dt * (opening() ? 0.5 : 1);
  while (acc >= H) {
    input.press = input.release = null;
    const edge = edges.shift(); // one per step, in the order they happened
    if (edge) input[edge[0]] = edge[1];
    if (g.state === 'over' && (atHome || (auto && g.timer <= 0))) fresh();
    step(g, H, input);
    past.unshift([g.ball.x, g.ball.y, g.ball.z]); // every step, so the trail is smooth at any frame rate
    acc -= H;
  }
  handleEvents();
  if (ended) { // after two sets each has won one: a new toss, as in the rules
    const e = ended;
    ended = null;
    play([g.sets[0] + g.sets[1] === 2 ? ['toss'] : ['change', e]]);
    requestAnimationFrame(frame);
    return;
  }
  const moved = g.time !== lastSim;
  sync(now, dt);
  if (moved) replay.keep(g.time);
  gym.tick(dt, g.ball);
  folk.tick(g.time, dt);
  post.draw(camera);
  requestAnimationFrame(frame);
}
$('start').disabled = false;
$('start').textContent = 'Press start';
open(atHome ? 'title' : null);
document.body.classList.toggle('home', atHome);
document.body.classList.toggle('phone', phone);
requestAnimationFrame(frame);
