// What happens around the rallies: the two anthems before a match, the coin toss, and the teams changing ends after a set. While a scene is on,
// the rules stand still and the players go where it puts them (`g.show`, read by real.js and athletes.js).
import * as THREE from 'three';
import { serveFirst } from './sim.js';
import { TEAMS, clubOf } from './teams.js';
import { open } from './menu.js';
import { anthem, applause, blip, known, voice } from './sound.js';

const { smoothstep, lerp } = THREE.MathUtils, $ = (id) => document.getElementById(id);
const GAP = 0.64, FIRST = 1.3; // metres between two men in line, and from the net to the first
const ORDER = [0, 3, 1, 6, 5, 2, 4], LOUD = { 3: 1, 1: 0.85, 4: 0.4 }; // where each of the squad stands in line, big and small mixed, and who sings, how loud
const JOG = 3.4, FILE = 0.95, CROSS = 5.8; // changing ends: how fast, how far apart, how long
const WIPE = 0.25; // until the wipe hides the screen
const LANE = [[-2, 5], [5.5, 5], [7.4, 3], [7.4, -3], [5.5, -5], [-2, -5]]; // team 0 goes round the right post, the other round the left
const SPIN = 1.5, LANDED = 2.7; // the coin comes down, and we have seen which side

function along(d) { // the point `d` metres down the lane
  for (let i = 1; ; i++) {
    const [a, b] = [LANE[i - 1], LANE[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === LANE.length - 1) return [lerp(a[0], b[0], Math.min(1, d / l)), lerp(a[1], b[1], Math.min(1, d / l))];
    d -= l;
  }
}

// The two faces of the coin, which are also the pictures on the buttons: a ball for heads, the net for tails.
function face(tails) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 256;
  x.fillStyle = '#e9b93a';
  x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#7a5310';
  x.lineWidth = 9;
  const line = (...points) => { x.beginPath(); points.forEach(([a, b]) => x.lineTo(a, b)); x.stroke(); };
  const ring = (r) => { x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); };
  ring(118);
  if (tails) {
    for (let i = 0; i < 6; i++) line([53 + i * 30, 88], [53 + i * 30, 160]);
    for (let i = 0; i < 4; i++) line([53, 88 + i * 24], [203, 88 + i * 24]);
    x.lineWidth = 16;
    line([48, 70], [48, 200]);
    line([208, 70], [208, 200]);
    line([48, 84], [208, 84]);
  } else {
    ring(74);
    for (let i = 0; i < 3; i++) {
      x.save();
      x.translate(128, 128);
      x.rotate(i * Math.PI * 2 / 3);
      for (const r of [0, 24]) { x.beginPath(); x.moveTo(r, 0); x.quadraticCurveTo(28 + r, -34, 6 + r, -72 + r * 0.35); x.stroke(); }
      x.restore();
    }
  }
  return c;
}
// His court from above, and where the benches are.
const court = (left) => `<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="36" y="6" width="48" height="78" fill="#8f1420" stroke="#fff" stroke-width="2"/><path d="M30 45H90" stroke="#fff" stroke-width="4"/><circle cx="60" cy="66" r="7" fill="#ffdf80"/><path d="M${left ? 18 : 102} 52V80M${left ? 18 : 102} 10V38" stroke="#50aaff" stroke-width="8"/></svg>`;

// `cut` runs the wipe over the screen, `lens` sets the width of the shot, and none is the one of the game.
export function buildShow({ g, athletes, gym, scene, camera, cut, lens, folk, flag }) {
  const faces = [face(false), face(true)], pictures = faces.map((c) => `<img src="${c.toDataURL()}" alt="">`);
  const metal = (map) => new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : 0xd9a62e, metalness: 0.35, roughness: 0.35 });
  const skins = faces.map((c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return metal(t); });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.011, 40), [metal(null), ...skins]);
  coin.castShadow = true;
  coin.visible = false;
  scene.add(coin);

  let scenes = [], kind = null, t = 0, closing = 0, asking = false, home = 0, flip = null, order = [];
  const look = new THREE.Vector3(), palm = new THREE.Vector3(), way = () => (gym.left ? -1 : 1);
  const teamOf = (team) => g.people.filter((p) => p.team === team);
  const put = (p, x, z, face) => { // there at once, and turned that way
    const a = athletes.find((o) => o.p === p);
    Object.assign(p, { x, z, y: 0, face, sings: null });
    Object.assign(a, { px: x, pz: z, yaw: face, offX: 0, offZ: 0, hop: 0 });
  };
  const caption = (html) => { $('caption').innerHTML = html; };

  const START = {
    flag() { // the home screen: the star beside the pole, his team behind him, the other side out of the hall
      for (const p of g.people) put(p, 0, -70, 0);
      const team = teamOf(0), star = team[3]; // the opposite
      team.filter((p) => p !== star).forEach((p, i) => { put(p, -2.1 + i * 0.84, 1.3, 0); p.sings = 'line'; p.loud = 0; });
      put(star, 0, 3.4, 0);
      star.sings = 'pole';
      star.loud = 0;
      g.show.star = athletes.find((a) => a.p === star);
      flag.all.visible = true;
      gym.rise(false);
      caption('');
    },
    anthem(team) { // both teams along the middle of the court, facing the tables
      for (const p of g.people) {
        const s = p.team ? -1 : 1, i = ORDER.indexOf(g.people.indexOf(p) % 7);
        put(p, 0, s * (FIRST + i * GAP), Math.PI / 2);
        if (p.team === team) p.sings = clubOf(team, home) ? 'heart' : 'line';
          p.loud = LOUD[ORDER[i]] ?? 0;
      }
      const club = clubOf(team, home), { flag, country, anthem: [file, title, secs] } = TEAMS[club];
      Object.assign(g.show, { file, singing: team, clapped: false, secs, flagX: club ? 14.2 : -14.2, line: ORDER.map((n) => teamOf(team)[n]) }); // his flag over the far stand, as in gym.js
      gym.rise(true);
      folk.anthem(club, home, [FIRST + 7 * GAP + 0.15, FIRST + 8 * GAP + 0.2]);
      caption(`<img src="${flag}" alt=""><strong>${title}</strong><span>${country}</span>`);
      anthem(file);
    },
    toss() {
      for (const p of g.people) put(p, p.dir * (p.bench ? 3 : (p.idx % 3 - 1) * 2.4), p.dir * (p.idx < 3 ? 4 : 7), p.team ? 0 : Math.PI);
      const [us, them] = [0, 1].map((team) => teamOf(team).find((p) => p.role === 'S'));
      put(us, way() * 6.5 - 0.95, 1.15, 1.0);
      put(them, way() * 6.5 + 0.95, 1.15, -1.0);
      gym.meet(true);
      caption('');
      flip = null;
      ask('Heads or tails?', [[pictures[0] + 'Heads', () => spin(0)], [pictures[1] + 'Tails', () => spin(1)]]);
    },
    change({ winner, score }) {
      for (const p of g.people) {
        const [x, z] = along((6 - teamOf(p.team).indexOf(p)) * FILE);
        put(p, x * p.dir, z * p.dir, p.dir * Math.PI / 2);
      }
      caption(`<strong>${TEAMS[clubOf(winner, home)].name} ${Math.max(...score)} : ${Math.min(...score)}</strong><span>Change of ends</span>`);
    },
  };

  // --- the toss ---
  function ask(title, options) {
    $('tossTitle').textContent = title;
    $('tossChoices').replaceChildren(...options.map(([html, then]) => {
      const b = document.createElement('button');
      b.innerHTML = html;
      b.addEventListener('click', () => { asking = false; open(null); then(); });
      return b;
    }));
    asking = true;
    open('toss');
  }
  function spin(call) {
    flip = { at: t, call, side: Math.random() < 0.5 ? 0 : 1, done: false };
    coin.visible = true;
    blip(1400, 0.25, 0.12);
  }
  const chance = () => Math.random() < 0.5;
  // The winner takes the serve, the reception or the side, and the other chooses between what is left, as in the rules.
  function choose() {
    const askSide = (title, then) => ask(title, [false, true].map((left) => [`${court(left)}Benches on the ${left ? 'left' : 'right'}`, () => then(left)]));
    const serve = ['Serve', 0], receive = ['Receive', 1];
    if (flip.side === flip.call) {
      ask('You win the toss', [
        ...[serve, receive].map(([name, first]) => [name, () => begin(first, chance())]),
        ['Choose the side', () => askSide('Your side', (left) => begin(chance() ? 0 : 1, left))],
      ]);
    } else if (chance()) {
      const first = chance() ? 0 : 1; // what they take
      askSide(first ? 'They win the toss and serve. Your side?' : 'They win the toss and receive. Your side?', (left) => begin(first, left));
    } else {
      const left = chance();
      ask('They win the toss and take the side. You?', [serve, receive].map(([name, first]) => [name, () => begin(first, left)]));
    }
  }
  function begin(first, left) {
    order = [first, left];
    leave();
  }

  // --- from one scene to the next, behind the wipe ---
  function leave() { if (!closing) { cut(); closing = WIPE; } }
  function next() {
    if (kind === 'toss' || kind === 'change') {
      g.left = kind === 'toss' ? order[1] : !gym.left;
      gym.turn(g.left);
      serveFirst(g, kind === 'toss' ? order[0] : g.server); // everybody in his place
    }
    const [what, about] = scenes.shift() ?? [];
    if (!what) return stop();
    const song = what === 'anthem' && TEAMS[clubOf(about, home)].anthem[0];
    if (song && song.startsWith('https') && !known(song)) return next(); // it never arrived, and nobody stands through a silent one
    gym.meet(false);
    gym.rise(false);
    gym.dim(1);
    folk.anthem(null);
    coin.visible = false;
    [kind, t, closing] = [what, 0, 0];
    START[what](about);
  }
  function stop() {
    if (!kind) return;
    anthem(null);
    gym.meet(false);
    gym.rise(false);
    gym.dim(1);
    folk.anthem(null);
    coin.visible = asking = flag.all.visible = false;
    kind = g.show = null;
    scenes = [];
    closing = 0;
    document.body.classList.remove('show');
    lens(null);
  }

  const shot = (x, y, z, lx, ly, lz, fov) => {
    camera.position.set(x + Math.sin(t * 0.9) * 0.02, y + Math.sin(t * 1.3) * 0.012, z); // held by a hand
    camera.lookAt(look.set(lx, ly, lz));
    lens(fov);
  };
  // The anthem as television films it: a list of shots, each with its share of the song. `u` goes from 0 to 1 in each, `s` is their side of the net.
  const LAST = FIRST + 8 * GAP, MID = (FIRST + LAST) / 2;
  const alone = (i, far, fov) => (u, s) => { // one of them alone, the camera creeping in on him
    const z = s * (FIRST + i * GAP), y = g.show.line[i].height * 0.925;
    shot(lerp(far, far - 0.35, u), y + 0.03, z + s * lerp(0.55, 0.3, u), 0, y, z, fov);
  };
  const row = (from, to) => (u, s) => { // along their faces
    const z = s * lerp(from, to, smoothstep(u, 0.05, 0.95));
    shot(3.1, 1.74, z + s * 0.35, 0, 1.7, z, 25);
  };
  const FILM = [
    [8, (u, s) => shot(lerp(12, 9.5, u), lerp(7.5, 5, u), s * lerp(11, 8, u), -1, 1.4, 0, 50)], // the hall, and both teams in it
    [5, (u, s) => shot(6.6, 1.9, s * (MID + 1.6), 0, 1.25, s * MID, lerp(40, 34, u))],
    [14, row(FIRST, LAST)],
    [7, (u) => shot(g.show.flagX * 0.62, 4.6, -7, g.show.flagX, 7.5, -25, lerp(13, 21, smoothstep(u, 0.1, 1)))], // their flag, from close
    [7, alone(1, 1.9, 24)],
    [8, (u) => shot(lerp(1.2, 0.2, u), 1.9, lerp(-13.4, -14.4, u), lerp(0.4, -0.1, u), 1.88, -18.8, lerp(30, 25, u)), true], // the supporters, and in on the children
    [7, (u, s) => shot(lerp(1.5, 1.2, u), 1.7, s * (LAST + 1.3), -0.1, 1.68, s * MID, 27)], // down the line, their heads one behind the other
    [6, alone(2, 1.8, 24)],
    [8, (u) => shot(lerp(-1.2, 1, u), 2.05, -14.2, lerp(-0.9, 0.8, u), 1.98, -18.8, 27), true], // along them, as they wave at the camera
    [10, row(LAST, FIRST + 2 * GAP)],
    [6, alone(4, 1.9, 24)],
    [9, (u, s) => shot(lerp(5.2, 8, u), lerp(1.7, 3.4, u), s * lerp(MID, MID + 3, u), 0, 1.3, s * lerp(MID, 1, u), lerp(30, 44, u))], // back to all of them
  ];
  const WHOLE = FILM.reduce((sum, [secs]) => sum + secs, 0);
  const SHOT = {
    flag() { // he stands left of the middle with the flag on his left, and the menu is beside him
      const { model } = g.show.star;
      model.getObjectByName('hand_l').getWorldPosition(look).lerp(model.getObjectByName('middle_01_l').getWorldPosition(palm), 0.7);
      flag.all.position.set(look.x, 0, look.z + 0.035);
      flag.tick(t);
      const wide = Math.min(1, camera.aspect / 1.6), from = 9.4 / wide, aside = 0.55 - 1.05 * wide;
      shot(aside * 0.6 + 0.35 * Math.sin(t * 0.22), 1.7, 3.4 + from, aside + 0.55, 1.78, 3.4, 25);
      gym.dim(0.4);
    },
    anthem() {
      const { secs, singing } = g.show;
      let at = Math.min(0.9999, t / secs) * WHOLE, i = 0;
      while (at >= FILM[i][0]) at -= FILM[i++][0];
      FILM[i][1](at / FILM[i][0], singing ? -1 : 1);
      gym.dim(FILM[i][2] ? 0.3 : 0.45); // the plain figures of the stands stay in the dark, darker still behind a close shot
      if (t > secs) leave();
    },
    toss() {
      const x = way() * 6.5;
      if (!flip) return shot(x + Math.sin(t * 0.25) * 0.5, 1.75, 5.4, x, 1.3, 0.6, 34);
      const f = t - flip.at, u = Math.min(1, f / SPIN), floor = smoothstep(f, SPIN * 0.55, SPIN * 1.1);
      coin.position.set(x, Math.max(0.012, lerp(1.25, 0.012, u) + 4.6 * u * (1 - u)), lerp(0.95, 1.7, u));
      coin.rotation.set((1 - u) * Math.PI * 14 + flip.side * Math.PI, 0, 0);
      shot(x, lerp(1.75, 0.95, floor), lerp(5.4, 2.6, floor), x, lerp(1.5, 0, floor), lerp(0.6, 1.68, floor), lerp(34, 26, floor));
      if (u === 1 && !flip.landed) { flip.landed = true; blip(2100, 0.2, 0.14); caption(`<strong>${flip.side ? 'Tails' : 'Heads'}</strong>`); }
      if (f > LANDED && !flip.done) { flip.done = true; caption(''); choose(); }
    },
    change() {
      for (const p of g.people) {
        const [x, z] = along((6 - teamOf(p.team).indexOf(p)) * FILE + JOG * Math.max(0, t - 0.5));
        p.x = x * p.dir;
        p.z = z * p.dir;
        p.face = p.team ? Math.PI : 0;
      }
      const k = smoothstep(t, 0, CROSS);
      shot(lerp(-3.5, 3.5, k), lerp(4.6, 3.6, k), 15.5, lerp(-0.6, 0.6, k), 1.1, 0, 46);
      if (t > CROSS) leave();
    },
  };

  return {
    get on() { return !!kind; },
    get panel() { return asking ? 'toss' : null; }, // the screen a pause goes back to
    stop,
    // The picture on the card: him and the flag, without the menu.
    card() {
      const { star } = g.show, x = flag.all.position.x;
      camera.position.set(x - 0.35, 1.75, 3.4 + 6.9);
      camera.lookAt(look.set(x + 0.28, 2.0, 3.4));
      return star;
    },
    seek(to) { t = to; }, // for scripts, to film one moment of a scene
    // `list` is the scenes in order, each [name, what it is about].
    start(list, at) {
      home = at;
      scenes = list;
      g.show = {};
      document.body.classList.add('show');
      kind = 'first';
      next();
    },
    tick(dt, pressed) {
      t += dt;
      if (closing && (closing -= dt) <= 0) { closing = 0; return next(); }
      if (pressed && !closing) {
        if (kind === 'anthem') { anthem(null); leave(); } // this one only, the other team's still plays
        else if (kind === 'change') leave();
        else if (flip && !flip.landed) flip.at = Math.min(flip.at, t - SPIN);
      }
      if (kind === 'anthem') g.show.voice = voice(g.show.file, t);
      if (kind === 'anthem' && t > g.show.secs - 0.6 && !g.show.clapped) { g.show.clapped = true; applause(); }
      SHOT[kind]();
    },
  };
}
