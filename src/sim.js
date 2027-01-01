// Volleyball rules and physics, with no rendering, so node can test it.
// Team 0 plays on z > 0 (near the camera), team 1 on z < 0. The net is the plane z = 0.
// Positions below are written for team 0 and turned half a circle for team 1 (x and z times dir).

export const G = 9.81, NET_H = 2.43, HALF_W = 4.5, HALF_L = 9, BALL_R = 0.105;
// Every touch is judged on position and played by itself: green is good, yellow is weak, red is lost.
const SHOTS = ['x', 'sq', 'tri'];
const ZONE_Q = { green: 1, yellow: 0.55, red: 0.2 };
export const JUMP_LEAD = 0.43; // the hitter leaves the floor this long before the ball reaches hitting height
const BOT_STRETCH = 0.3; // how often a computer player gets a ball at the end of his reach
const LUNGE = 7; // m/s, how fast a body can throw itself
const BOT_DIVES = 0.75; // how often a computer player throws themselves at a ball they cannot reach standing
const DIVE_REACH = 2.8, DIVE_TIME = 0.38, DOWN = 1.3, STRETCH = 1.05; // longest dive, when it starts before contact, time on the floor, and how far his arms reach past his feet
export const FLOOR_REACH = 1.6; // on his feet, at the end of one stretched arm. A set takes two hands
const reachFor = (plan) => (plan.kind === 'set' ? 1.1 : FLOOR_REACH);
const AIR_REACH = 1.25; // metres from the ball a player can still touch it

const SPEED = 5.5, JUMP_V = 4.2; // run m/s, jump m/s
const REACH = 2.35; // standing hand height of the player model, which is TALL metres tall. Each player's own is `p.reach`
export const TALL = 2;
const BUMP_Y = 0.9, DIVE_Y = 0.3, KNEE_Y = 0.45, HEAD_Y = 2, SET_Y = 2.1, JUMP_SET_Y = 3.02, HIT_Y = 3.15; // ideal ball height for each kind of touch
// 0, 1, 2 are the left, middle and right hitters, 3 and 4 receive, 5 is the setter.
const BASE = [[-3, 2.2], [0, 2.2], [3, 2.2], [-2.6, 6.2], [0.3, 6.9], [2.8, 5.6]];
const SETTER_SPOT = [1.2, 1.1], SERVE_SPOT = [2.5, 11.9], BENCH = [7.4, 5];
const SETS = {
  left: { hitter: 0, x: -3.3, apex: 5.2 },
  mid: { hitter: 1, x: -0.3, apex: 4.4 },
  right: { hitter: 2, x: 3.3, apex: 5.0 },
};
// How high each kind of set goes, how long the other side takes to read the attack that follows, and how far off the net it is:
// a quick one is tight, for steep angles, and a high one leaves only the deep half.
const TEMPO = {
  x: { apex: 0, react: 0.25, z: 1 }, // the normal height of the hitter's set
  sq: { apex: 3.7, react: 0.45, z: 0.6 }, // quick: hard to hit, and it catches them late
  tri: { apex: 7, react: 0.12, z: 1.4 }, // high: time to load, and time for them to get ready
};
// m/s per team: base + gain * quality. Good men hit at 90 to 100 km/h on average (Cloes, 2004), so a clean one is about 27.
const SPIKE = [{ base: 14, gain: 13 }, { base: 14, gain: 12 }];
// Your buttons on a set: square is a normal one, triangle a quick one, circle a high one, and cross is the same as square.
export const SET_WITH = { x: 'x', sq: 'x', tri: 'sq', o: 'tri' };
// press and release name the button that went down or up this step: 'x', 'sq', 'tri' or 'o'. mx and mz are the stick.
// 'cross' is L1 and 'bait' R1. On attack they send a runner: L1 comes in between, R1 right behind the setter, and both together, which
// step() turns into 'quick', the middle in front of him.
const NO_INPUT = { mx: 0, mz: 0, press: null, release: null };

// Blocking. Hands count while the ball crosses the net inside this width and under this height.
export const BLOCK_JUMP = [0.45, 0.12]; // jumping this long before their hit is on time (from, to)
const BLOCK_W = 0.5, YOUR_BLOCK_W = 0.55, HANDS = 0.5, // your hands reach this far to the side you point them
  POWER = 0.25, STUFF = 0.7, YOUR_STUFF = 0.84, GRAZE = 0.52, CLEAN = 0.72, BLOCK_UP = 0.2, BLOCK_Z = 0.55,
  SLAM = 6.5, // how much higher the hardest spike bounces off the floor when a block sends it back on time
  PUSH = 0.55, TOP = 1.15; // how far the stick goes for a push or a soft block, and the speed under which he is at the top of his jump
const COMMIT = 0.45; // how often a middle blocker goes up with a quick one
const QUICK = 0.4, UP_FIRST = 0.1; // a quick ball: from the setter's hands to the hit, and how long before the set the runners leave the floor
const JUMP_IDEAL = 0.3, OVER = 1.9; // how near the net a ball that comes back can be hit at once

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One setter, two outside hitters, two middles, an opposite, and a libero who only plays at the back.
// `skill` widens the green of a hit, `pass` the green of a receive.
const TALENT = {
  S: { skill: 0.85, pass: 0.9 }, OH1: { skill: 1.1, pass: 1.1 }, OH2: { skill: 1, pass: 1.1 }, OPP: { skill: 1.25, pass: 0.85, star: true },
  MB: { skill: 1.05, pass: 0.75 }, L: { skill: 0.7, pass: 1.35 },
};

// In metres, the same for both teams so that neither has an edge. It counts: a tall man blocks and hits higher.
const HEIGHT = { S1: 1.85, OH1: 1.9, MB1: 2.08, OPP1: 2.03, OH2: 1.96, MB2: 2.14, L1: 1.72 };

const setY = (p) => SET_Y * p.height / TALL; // over his own head

// Who plays where in the rally. Whatever the rotation, everyone goes to their own trade: outside hitter left, middle
// in the middle, setter or opposite right, and at the back libero left, outside in the middle, setter or opposite right.
// The libero stands in for the middle at the back, except while that middle serves.
function lineUp(g, team) {
  const { order } = g, place = (p, front) => (p.role === 'OH' ? (front ? 0 : 4) : p.role === 'MB' || p.role === 'L' ? (front ? 1 : 3) : front ? 2 : 5);
  const [L] = [g.libero[team]];
  L.bench = true;
  order[team].forEach((p, k) => {
    const front = k > 0 && k < 4, rests = p.role === 'MB' && !front && !(k === 0 && g.server === team), on = rests ? L : p;
    p.bench = rests;
    on.bench = false;
    on.k = k; // his place in the rotation, 0 is back right, then counter-clockwise
    on.idx = place(on, front);
    g.players[team * 6 + on.idx] = on;
  });
}
export const serverOf = (g) => g.players.find((p) => p.team === g.server && p.k === 0 && !p.bench);
export const setterOf = (g, team) => g.order[team].find((p) => p.role === 'S');

// Where everyone stands until the serve is hit. The receiving side has to be in the order of its rotation, so each
// line is one rotation (the setter's place, 0 to 5) and lists places 0 to 5. Three pass, the setter hides near the net.
const RECEIVE = [
  [[4.0, 6.9], [2.8, 5.6], [-1.5, 1.6], [-3.6, 1.6], [-2.9, 6.0], [0, 6.6]],
  [[2.9, 6.0], [3.4, 1.1], [-2.7, 5.0], [-3.5, 1.4], [-3.3, 7.9], [0.1, 6.6]],
  [[2.9, 6.0], [3.0, 1.6], [0.6, 1.1], [-2.9, 5.0], [-0.2, 6.4], [0.9, 8.1]],
  [[3.8, 7.8], [2.8, 5.2], [-2.4, 1.5], [-3.6, 1.1], [-2.9, 6.0], [0, 6.6]],
  [[2.9, 6.0], [3.6, 1.6], [-2.7, 5.2], [-3.4, 1.2], [-3.2, 2.2], [0.1, 6.6]],
  [[2.9, 6.0], [3.2, 1.6], [0.8, 1.2], [-2.9, 5.2], [0, 6.6], [0.9, 2.2]],
];
export const formation = (g, p) => (p.team === g.server ? BASE[p.idx] : RECEIVE[g.order[p.team].findIndex((q) => q.role === 'S')][p.k]);

export function createGame({ auto = [false, true], seed = 1 } = {}) {
  const g = {
    time: 0, auto, rnd: mulberry32(seed), players: [], people: [], order: [], libero: [], events: [],
    ball: { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, g: G },
    score: [0, 0], sets: [0, 0], won: [0, 0], server: 0, first: 0, left: false, show: null, whistle: null, party: { team: 0, x: 0, z: 4.5 }, toss: null, serveX: SERVE_SPOT[0], float: 0, control: 4, held: null, block: null, help: false, picked: null, tempo: 'x', habit: [0.25, 0.25], rush: [null, null], cross: [null, null], behind: [null, null], called: [null, null], quick: false, pure: false, tricks: [0, 0], react: 0.25, good: false, passQ: 1, twos: [0, 0], tips: [0, 0], plan: null, hitter: null,
  };
  for (const team of [0, 1]) {
    const dir = team ? -1 : 1, make = (role, n) => ({
      team, dir, role, n, ...TALENT[role + n] ?? TALENT[role], height: HEIGHT[role + n], reach: REACH * HEIGHT[role + n] / TALL, idx: 0, bench: false, x: BENCH[0], z: BENCH[1] * dir, y: 0,
      vx: 0, vy: 0, vz: 0, air: false, swung: false, cool: 0, blockLoad: 0, blockAim: { x: 0 }, look: null,
      dive: null, plant: null, coming: null, going: null, call: null, plantAt: 0, plantButton: 'x', lastAim: null, aim: { x: 0, y: 0 }, // aim is the direction a touch would use now, which is what the view draws
      blocking: false, hands: 0, push: 0, run: null,
    });
    // The order of rotation, from the server round. The same roles stand opposite each other.
    g.order[team] = [make('S', 1), make('OH', 1), make('MB', 1), make('OPP', 1), make('OH', 2), make('MB', 2)];
    g.libero[team] = make('L', 1);
    g.people.push(...g.order[team], g.libero[team]);
    lineUp(g, team);
    g.players.slice(team * 6, team * 6 + 6).forEach((p) => { p.x = BASE[p.idx][0] * dir; p.z = BASE[p.idx][1] * dir; });
  }
  startServe(g);
  return g;
}

// How each serve is thrown and walked into: seconds from the toss to the hit, height of the hit, where the ball is
// met and where the last step lands. The jump serve is a high toss and a spike's approach, taking off behind the line.
const SERVES = {
  x: { toss: 0.95, y: 2.4, hit: 9.9, foot: 10.4 },
  sq: { toss: 0.95, y: 2.4, hit: 9.9, foot: 10.4 },
  tri: { toss: 1.35, y: 3.15, hit: 8.75, foot: 9.25 },
};

// How each man serves, by his role: what he does with the ball before it (bounces it so many times, then holds it in both hands or out in front of him on
// one), how long he takes to swing it down to his hip, how much higher he throws it, and how far he stands turned from the net. No two alike.
const HABIT = {
  S1: { bounces: 2, then: 'arm', wind: 0.34, high: 0.94, turned: 0.35 }, OH1: { bounces: 4, then: 'two', wind: 0.42, high: 1.04, turned: 0.1 }, MB1: { bounces: 1, then: 'arm', wind: 0.3, high: 0.92, turned: 0.5 },
  OPP1: { bounces: 5, then: 'two', wind: 0.52, high: 1.1, turned: -0.15 }, OH2: { bounces: 3, then: 'arm', wind: 0.44, high: 1, turned: 0.25 }, MB2: { bounces: 0, then: 'two', wind: 0.38, high: 0.96, turned: 0.4 }, L1: { bounces: 1, then: 'two', wind: 0.32, high: 0.95, turned: 0.2 },
};
export const habitOf = (p) => HABIT[p.role + p.n] ?? HABIT.S1;
const BOUNCE = 0.62; // seconds each
// Where he is in it: 'bounce', 'two', 'arm', and once he has begun the serve 'wind'. `u` goes from 0 to 1 in the last one.
export function ritual(g) {
  const h = habitOf(serverOf(g));
  if (g.toss) return g.time < g.toss.t0 + g.toss.wind ? { phase: 'wind', u: (g.time - g.toss.t0) / g.toss.wind } : { phase: 'toss' };
  const t = (g.time - (g.settled ?? g.time)) % (h.bounces * BOUNCE + 2.6);
  return t < h.bounces * BOUNCE ? { phase: 'bounce', t } : { phase: h.then, t: t - h.bounces * BOUNCE };
}
const benchSpot = (g, p) => [BENCH[0] * p.dir * (g.left ? -1 : 1), BENCH[1]]; // both benches are on one side, the left one once they have changed ends
function startServe(g, cut) { // with `cut` everybody is already in his place, as after a cut on television
  // The team that wins the serve back moves round one place, so everyone serves, sets and hits in turn.
  if (g.lastServer !== undefined && g.lastServer !== g.server) {
    g.order[g.server].push(g.order[g.server].shift());
    g.events.push({ type: 'rotate', team: g.server });
  }
  g.lastServer = g.server;
  for (const team of [0, 1]) lineUp(g, team);
  g.state = 'serve';
  g.timer = 1.3;
  g.plan = g.block = g.toss = g.held = g.bomb = null;
  g.float = 0;
  g.ball.g = G;
  g.help = false;
  g.live = false; // nobody has touched it since the serve
  g.serveX = SERVE_SPOT[0];
  g.rush = [null, null];
  g.cross = [null, null];
  g.behind = [null, null];
  g.called = [null, null];
  g.lastTeam = g.server;
  g.lastPlayer = serverOf(g);
  g.touches = 3; // a serve that stays on its own side cannot be played again
  if (g.server === 0 && !g.auto[0]) g.control = serverOf(g).idx;
  for (const p of g.people) { p.y = 0; p.air = p.blocking = false; p.dive = p.run = p.look = p.plant = p.coming = p.going = p.call = null; }
  g.early = 0;
  g.earlyBehind = false;
  g.whistle = null; // when the referee let him serve
  g.settled = null; // and since when he stands there with the ball
  if (!cut) return;
  g.events.push({ type: 'cut' });
  for (const p of g.people) {
    const [x, z] = p === serverOf(g) ? [g.serveX, SERVE_SPOT[1]] : p.bench ? benchSpot(g, p) : formation(g, p);
    Object.assign(p, { x: x * (p === serverOf(g) ? 1 : p.dir), z: z * p.dir, vx: 0, vz: 0 });
  }
}

// After the toss: this team serves first, and the other one the set after.
export function serveFirst(g, team) {
  g.server = g.first = team;
  g.lastServer = undefined; // nobody rotates for it
  startServe(g, true);
}
export const canServe = (g) => g.whistle !== null && g.time > g.whistle + 0.1;
export const serveReady = g => Math.abs(serverOf(g).z) > SERVE_SPOT[1] - 0.1;

// A hit is one press, and its timing is its power: all of it in the 170 ms before he meets the ball, less the earlier it comes.
// After that the ball is falling, and what is left clears the net slowly. `off` is the time from the ball. A press before he leaves the floor does not count.
const TIP_READ = 0.72; // how long they stand still
const SMASH = 27; // m/s, with nobody up in front of him: the hall has seen it coming
const PURE = 1.35; // the extra in a hard hit right on time
const onTime = (off) => (off < 0 ? clamp01((off + 0.45) / 0.28) : clamp01(1 - off / 0.18));

// What the timing of a hit is worth, as the colour he sees: green right on time, yellow a little early, red far off.
export const verdict = (timed) => (timed === 1 ? 'green' : timed > 0.5 ? 'yellow' : 'red');

// How full the arrow is. A serve is held: its final 180 ms are full power. A hit shows what a press would give now.
export function shotCharge(g, action) {
  if (action.released !== undefined) return action.released;
  if (action.plan) return onTime(g.time - action.plan.at);
  if (action.holdAt === undefined) return 0;
  return clamp01((g.time - action.holdAt) / Math.max(0.16, action.at - action.holdAt - 0.18));
}

// The aim is where the stick is, and stays there when the stick is let go. It is quick to go out or
// across, and slower to come back in, or a stick springing back would take the shot with it.
function follow(cursor, aim, dt) {
  const far = Math.hypot(aim.x, aim.y);
  if (far < 0.15) return;
  for (const k of ['x', 'y']) {
    const to = aim[k] * far / Math.max(Math.abs(aim.x), Math.abs(aim.y)); // the stick turns in a circle, the court has corners
    const back = to * cursor[k] >= 0 && Math.abs(to) < Math.abs(cursor[k]), most = (back ? 2.5 : 14) * dt;
    cursor[k] += Math.max(-most, Math.min(most, to - cursor[k]));
  }
}

function releaseServe(g, toss, inp) {
  if (toss.released === undefined && toss.holdAt !== undefined && inp.release === toss.button && g.time <= toss.at) toss.released = shotCharge(g, toss);
}

function serving(g, dt, inp) {
  const s = serverOf(g), b = g.ball, human = s.team === 0 && !g.auto[0];
  const there = serveReady(g);
  // Before the toss the stick walks him along the line, during it the stick is the target.
  if (human && !g.toss && there) g.serveX = Math.max(-4.2, Math.min(4.2, g.serveX + inp.mx * 3.2 * dt));
  if (human && g.toss && g.time <= g.toss.at) {
    const { stick, aim, released } = g.toss;
    if (released === undefined && inp.release !== g.toss.button) {
      follow(stick, { x: inp.mx, y: -inp.mz }, dt);
      Object.assign(aim, { x: stick.x * 1.16, y: stick.y * 1.3 }); // all the way is just inside the line
    }
  }
  for (const p of g.people) {
    const at = p === s ? [g.serveX, SERVE_SPOT[1]] : p.bench ? benchSpot(g, p) : formation(g, p);
    if (p.air) {
      p.vy -= G * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      p.z += p.vz * dt;
    } else if (p === s && g.toss) { // throw, then walk or run in to meet it
      const { foot } = SERVES[g.toss.button], end = g.toss.at - (g.toss.button === 'tri' ? PLANT : 0.12), start = g.toss.t0 + g.toss.wind + 0.12;
      const u = clamp01((g.time - start) / (end - start)) ** (g.toss.button === 'tri' ? 1.7 : 1.2);
      moveTo(p, p.x, (g.toss.z0 + (foot - g.toss.z0) * u) * p.dir, dt, RUN_SPEED);
    } else steer(p, at[0] * p.dir, at[1] * p.dir, dt, p === s || g.timer > 0 ? 4 : 3);
  }
  g.timer -= dt;
  if (!g.toss) {
    if (there) g.settled ??= g.time;
    const { phase, t } = ritual(g), hand = there && phase !== 'bounce', bounce = there ? Math.abs(Math.cos((t / BOUNCE) * Math.PI)) : 1;
    const to = hand ? (phase === 'arm' ? [-0.12, s.height * 0.76, 0.62] : [0, s.height * 0.6, 0.33]) : [-0.18, BALL_R + 0.95 * bounce, 0.38]; // out on one hand, in both, or on the floor
    Object.assign(b, { x: s.x + to[0] * s.dir, y: hand ? b.y + (to[1] - b.y) * Math.min(1, dt * 12) : to[1], z: s.z - to[2] * s.dir, vx: 0, vy: 0, vz: 0 });
    if (!there) { // carried in front of him as he walks there
      const v = Math.hypot(s.vx, s.vz);
      if (v > 0.5) Object.assign(b, { x: s.x + s.vx / v * 0.38, z: s.z + s.vz / v * 0.38 });
      return;
    }
    if (g.whistle === null && g.timer <= 0.6) {
      g.whistle = g.time;
      g.events.push({ type: 'whistle', team: s.team });
    }
    if (!canServe(g)) return;
    const early = g.held?.button; // pressed before the whistle and still down: he goes on it
    let button = human ? [inp.press, early].find((b) => SHOTS.includes(b)) ?? null : null, zone = 'green';
    if (!human && g.timer <= 0) {
      const r = g.rnd(), e = g.rnd();
      button = g.serveType ?? (r < 0.5 ? 'x' : r < 0.75 ? 'sq' : 'tri');
      zone = g.serveType || e > 0.25 ? 'green' : e < 0.07 ? 'red' : 'yellow';
    }
    if (button) {
      const { wind, high } = habitOf(s), toss = SERVES[button].toss * (button === 'tri' ? high : 1);
      g.toss = { button, t0: g.time, wind, from: { x: b.x, y: b.y }, z0: Math.abs(s.z), at: g.time + wind + toss, zone, stick: { x: 0, y: 0 }, aim: human ? { x: 0, y: 0 } : { x: (g.rnd() * 2 - 1) * 0.9, y: g.rnd() * 1.6 - 0.8 } };
      if (human) g.toss.holdAt = g.time;
    }
    return;
  }
  const t = g.toss, now = g.time - t.at;
  if (human) releaseServe(g, t, inp);
  const wound = g.time - t.t0 - t.wind;
  if (wound < 0) { // picked up if it was on the floor, down to his hip, and up again
    const u = 1 + wound / t.wind, dip = Math.sin(Math.min(1, u * 1.15) * Math.PI);
    Object.assign(b, { x: t.from.x + (s.x - 0.2 * s.dir * dip - t.from.x) * Math.min(1, u * 2), y: t.from.y + (1.08 - t.from.y) * Math.min(1, u * 3) + 0.42 * u * u - 0.5 * dip * Math.min(1, u * 2), z: s.z - (0.38 - 0.3 * dip) * s.dir });
    return;
  }
  if (!t.up) { // and out of his hand
    const { y, hit } = SERVES[t.button], T = t.at - g.time;
    t.up = true;
    b.vy = (y - b.y + 0.5 * G * T * T) / T;
    b.vz = (hit * s.dir - b.z) / T;
    b.vx = (s.x - b.x) / T;
  }
  b.x += b.vx * dt;
  b.vy -= b.g * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (t.button === 'tri' && !s.air && now >= -JUMP_LEAD && now < 0) {
    jump(s);
    s.vz = (b.z + b.vz * -now + 0.2 * s.dir - s.z) / -now; // up and forward, to land inside
  }
  if (now >= 0 && (!human || t.released !== undefined)) hitServe(g, s, t);
  else if (now > 0.22) { // nobody hit it: it drops
    g.toss = g.held = null;
    endPoint(g, 1 - s.team, { inside: true, fault: 'SERVE NOT HIT', idx: s.idx });
  }
}

const STEEP = 1, RISK = 0.95; // how much wider the head gets, each side, at full power
const STING = { x: 0, sq: 0.45, tri: 0.12 }; // what is hard to read about it, over its pace: the float swerves, the others do not
export const isOut = (p) => Math.abs(p.x) > HALF_W + BALL_R || Math.abs(p.z) > HALF_L + BALL_R; // touching the line is in
export const serveTarget = (aim) => ({ x: aim.x * 3.7, z: -(6.3 + aim.y * (aim.y < 0 ? 2.6 : 1.5)) }); // short falls in front of their front row
// Your serve lands somewhere in the head of the arrow, a triangle with its centre on the target: half its width, and its
// length. It grows with the power, so near a line the hard serve is a gamble and the soft one is not.
export const serveHead = (power) => { const w = 0.35 + RISK * power ** 2; return [w, 1.2 + 1.4 * (w - 0.35)]; };
export const serveFrom = (g) => ({ x: serverOf(g).x, z: 9.9 });
// A steep spike is the same gamble: the shorter and the harder, the further from the target, and closer to the net than
// `near` it is in the net. A deep one goes where it is aimed.
export const spikeHead = (kind, aim, power) => {
  const w = 0.35 + (kind === 'spike' ? STEEP : STEEP / 2) * Math.max(0, -aim.y) * power ** 2;
  return ['spike', 'placed'].includes(kind) ? [w, 1.2 + 1.4 * (w - 0.35)] : [0.35, 1.2];
};
function drift(g, from, to, [w, l]) {
  const h = Math.hypot(to.x - from.x, to.z - from.z);
  const ux = (to.x - from.x) / h, uz = (to.z - from.z) / h;
  // Even over the triangle, a little inside its edges: a flight in steps lands a few centimetres off.
  const down = Math.sqrt(g.rnd()), side = (g.rnd() * 2 - 1) * w * down * 0.88, on = l * (2 / 3 - down) * 0.88;
  return { x: to.x + ux * on - uz * side, z: to.z + uz * on + ux * side };
}

function hitServe(g, s, toss) {
  const { button, zone, aim } = toss;
  const b = g.ball, d = s.dir, yours = toss.released !== undefined, aimed = serveTarget(aim), to = yours ? drift(g, serveFrom(g), aimed, serveHead(toss.released)) : aimed;
  // The computer hits it anywhere between half and full power.
  const strength = toss.released ?? 0.5 + 0.5 * g.rnd();
  g.sting = zone === 'green' ? STING[button] * strength : 0;
  let tx = to.x * d, tz = to.z * d;
  if (zone === 'red') { // into the net
    const T = Math.abs(b.z) / 13;
    b.g = G;
    b.vx = (tx * 0.5 - b.x) / T;
    b.vz = -b.z / T;
    b.vy = (1.7 - b.y + 0.5 * G * T * T) / T;
  } else {
    if (zone === 'yellow') { tx *= 0.4; launchArc(b, tx, BALL_R, tz, 5.2); }
    else if (button === 'tri') drive(b, tx, tz, 13 + 16 * strength, 1.1 * strength);
    else if (button === 'sq' && Math.abs(tz) > 5) drive(b, tx, tz, 11 + 8 * strength); // flat, without spin
    else launchArc(b, tx, BALL_R, tz, Math.max(4.4 + (1 - strength) * 1.6, Math.abs(tz) < 5 ? 4.9 : 0)); // a short one has to come down steeply behind the net
  }
  g.float = 0;
  if (button === 'sq' && zone === 'green') { // it leaves beside its target and swerves onto it as it crosses the net
    const T = timeToHeight(b, BALL_R);
    g.float = (g.rnd() < 0.5 ? -1 : 1) * (0.7 + g.rnd() * 0.9);
    b.vx -= g.float * (T + b.z / b.vz) / T;
  }
  g.react = TEMPO.x.react;
  g.toss = g.held = null;
  g.state = 'rally';
  g.events.push({ type: 'serve', team: s.team, idx: s.idx, zone, button, aimed, from: serveFrom(g), power: strength, speed: Math.hypot(b.vx, b.vy, b.vz) });
  assign(g);
}

// Hit the ball at a spot on the floor as fast as `v`, taking pace off until it clears the net.
// Topspin pulls it down harder than its weight: `spin` 1 is twice as hard. That is what lets a jump serve be fast and still land in, and a wrist cut a short angle.
function drive(b, tx, tz, v, spin = 0) {
  b.g = G * (1 + spin);
  const h = Math.hypot(tx - b.x, tz - b.z);
  for (;;) {
    const T = h / v;
    b.vx = (tx - b.x) / T;
    b.vz = (tz - b.z) / T;
    b.vy = (BALL_R - b.y + 0.5 * b.g * T * T) / T;
    const tn = -b.z / b.vz;
    if (b.y + b.vy * tn - 0.5 * b.g * tn * tn > NET_H + BALL_R + 0.09 || v <= 7) return;
    v *= 0.95;
  }
}

// Time until the ball comes down through height y, or null if it never does.
function timeToHeight(b, y) {
  const disc = b.vy * b.vy - 2 * b.g * (y - b.y);
  if (disc < 0) return null;
  const t = (b.vy + Math.sqrt(disc)) / b.g;
  return t > 0 ? t : null;
}

// Send the ball on an arc that peaks at `apex` and comes down through (tx, ty, tz).
export function launchArc(b, tx, ty, tz, apex) {
  b.g = G;
  apex = Math.max(apex, b.y + 0.3, ty + 0.3);
  b.vy = Math.sqrt(2 * G * (apex - b.y));
  const T = b.vy / G + Math.sqrt((2 * (apex - ty)) / G);
  b.vx = (tx - b.x) / T;
  b.vz = (tz - b.z) / T;
}

// Decide who plays the ball next, where and when. Called after every change of flight.
// `strike` is your choice to hit a ball that comes back at the net, see chance().
export function assign(g, strike = false) {
  const b = g.ball;
  g.plan = null;
  const tl = timeToHeight(b, BALL_R);
  if (tl == null) return;
  let team = b.z > 0 ? 0 : 1, netAt = Infinity;
  const tn = b.vz ? -b.z / b.vz : -1;
  if (tn > 0 && tn < tl) {
    const yn = b.y + b.vy * tn - 0.5 * b.g * tn * tn;
    if (yn < NET_H + BALL_R && Math.abs(b.x + b.vx * tn) < HALF_W) netAt = tn; // heading into the net
    else if (g.hitter?.team === team && g.lastTeam === team && g.touches === 2 && (timeToHeight(b, HIT_Y) ?? tn) < tn - 0.03) netAt = tn; // a tight set: his hitter has it before it drifts over
    else team = 1 - team;
  }
  const n = team === g.lastTeam ? g.touches : 0;
  if (n >= 3) return;

  const apex = b.y + (b.vy > 0 ? (b.vy * b.vy) / (2 * b.g) : 0);
  let kind = 'pass', y = BUMP_Y;
  // After a perfect pass the setter goes up for it.
  const up = n === 1 && g.good && setterOf(g, team) !== g.lastPlayer;
  if (n === 1) { kind = 'set'; if (apex > SET_Y + 0.5) y = setY(setterOf(g, team)) + (up ? JUMP_SET_Y - SET_Y : 0); }
  const fast = n === 2 && g.quick && g.hitter?.team === team; // it does not come down to him, he meets it on its way
  if (n === 2) { if (fast || apex > HIT_Y + 0.3) { kind = 'attack'; y = HIT_Y; } else kind = 'free'; }
  // A high ball that comes over tight to the net is hit at once, by whoever of the front row can be under it in time. Never a serve.
  const drop = n === 0 && g.live && apex > HIT_Y + 0.1 ? timeToHeight(b, HIT_Y) : null, dropX = b.x + b.vx * drop, dropZ = b.z + b.vz * drop;
  const striker = drop > JUMP_LEAD + 0.12 && drop < netAt && Math.sign(dropZ) === (team ? -1 : 1) && Math.abs(dropZ) < OVER && Math.abs(dropX) < HALF_W
    ? g.players.slice(team * 6, team * 6 + 3).filter((p) => !p.air && !p.dive && Math.hypot(p.x - dropX, p.z - dropZ) < SPEED * 0.8 * (drop - JUMP_LEAD) + 0.5)
      .sort((p, q) => Math.hypot(p.x - dropX, p.z - dropZ) - Math.hypot(q.x - dropX, q.z - dropZ))[0] : null;
  const yours = striker && team === 0 && !g.auto[0] && !strike; // for you it is a pass until you say
  if (striker && !yours) { kind = 'attack'; y = HIT_Y; }
  const t = fast ? QUICK : timeToHeight(b, y) ?? timeToHeight(b, 0.4) ?? 0;
  if (t > netAt - 0.03) return; // the net gets it first
  const x = b.x + b.vx * t, z = b.z + b.vz * t;
  const lx = b.x + b.vx * tl, lz = b.z + b.vz * tl;
  // Nobody lets a float go before it has swerved.
  const out = n === 0 && !g.float && (Math.abs(lx) > HALF_W + 0.2 || Math.abs(lz) > HALF_L + 0.2);

  // The player who touched last cannot touch again.
  let mates = g.players.filter((p) => p.team === team && !(team === g.lastTeam && p === g.lastPlayer));
  const dist = (p) => Math.hypot(p.x - x, p.z - z);
  // Outside hitters and the libero pass. The one setter takes every second ball he can get to.
  // Who just blocked is in the air or landing, so the ball off his hands is for those behind him.
  const landing = (p) => kind === 'pass' && g.block && g.time < g.block.until + 1 && g.block.men.some((m) => m.p === p);
  // On a hard ball there is no time to leave it to the specialist: whoever it comes at plays it, the setter too, and somebody else sets.
  const time = clamp01((t - 0.35) / 0.6), far = Math.hypot(b.x - x, b.z - z) || 1;
  const inFront = (p) => { // he stands in its way, low enough for him to touch
    const u = ((p.x - x) * (b.x - x) + (p.z - z) * (b.z - z)) / far, off = Math.abs((p.x - x) * (b.z - z) - (p.z - z) * (b.x - x)) / far, s = t * (1 - u / far);
    return u > 0.2 && u < 2.2 && off < 0.6 && !p.air && b.y + b.vy * s - 0.5 * b.g * s * s < 2.1;
  };
  const cost = (p) => dist(p) + (kind === 'pass' ? ({ S: 3.5, MB: 2, OPP: 1.2 }[p.role] ?? 0) * time - (time < 0.5 && inFront(p) ? 1.5 : 0) : 0) + (p.dive || landing(p) ? 3 : 0);
  const pref = kind === 'set' ? setterOf(g, team) : kind === 'attack' ? g.hitter : null;
  // Only the front row, or the opposite from behind the line, may hit. Never the libero.
  if (kind === 'attack') mates = mates.filter((p) => p.idx < 3 || p === g.hitter);
  const player = (!yours && striker) || (pref && mates.includes(pref) && dist(pref) < SPEED * t + 1
    ? pref
    : mates.reduce((a, c) => (cost(c) < cost(a) ? c : a)));

  // How hard the ball arrives decides how cleanly a computer player can dig it.
  const pace = Math.hypot(b.vx, b.vz);
  g.plan = { team, player, kind, y, x, z, at: g.time + t, out, jump: up && player.role === 'S', quick: kind === 'attack' && g.quick && player === g.hitter, born: g.time, pace, over: !!striker && !yours, chance: yours ? g.time + drop - JUMP_LEAD - 0.12 : 0 };
  if (kind === 'set') g.plan.open = openTo(g, team);
  if (team === 0 && !g.auto[0]) g.control = player.idx;
  // The ball is theirs: you take the middle blocker and read the play from the net.
  if (team === 1 && kind === 'pass' && !g.auto[0]) {
    g.control = 1;
    g.help = false;
  }
  if (kind === 'set' && (team === 1 || g.auto[0])) { // the computer's setter calls the same plays
    if (g.plan.open.includes('mid') && g.rnd() < 0.7) g.rush[team] = { at: Math.max(g.time, g.plan.at - 0.75) };
    if (g.rush[team] && g.rnd() < 0.18) g.cross[team] = g.players[team * 6 + (g.rnd() < 0.5 && g.players[team * 6 + 2].role !== 'S' ? 2 : 0)];
  }
  if (kind === 'set' && !canCut(g, g.cross[team])) g.cross[team] = null;
  if (g.plan.quick) { // he is already up: he drifts under it, and it is his to hit
    startRun(g, player, g.plan);
    Object.assign(player.run, { power: 0.95, zone: 'green', spot: 'quick' });
    if (player.air) Object.assign(player, { vx: Math.max(-2.2, Math.min(2.2, (x - player.x) / t)), vz: Math.max(-2.2, Math.min(2.2, (z - player.z) / t)) });
  }
  if (kind === 'attack') planBlock(g);
}

// The other side gets its blockers ready. The one facing the hitter always goes. The middle one comes
// to help on a wide ball, unless the decoy in the middle fools them, which works better the more often
// that team sets quick.
function planBlock(g) {
  const { plan } = g, team = 1 - plan.team, front = g.players.slice(team * 6, team * 6 + 3);
  const middle = front[1], wide = Math.abs(plan.x) > 1.5;
  const human = team === 0 && !g.auto[0];
  const main = human && g.control < 3 ? g.players[g.control] // you stay where you placed yourself
    : front.reduce((a, c) => (Math.abs(c.x - plan.x) < Math.abs(a.x - plan.x) ? c : a));
  if (human) g.control = main.idx;
  const deep = Math.abs(plan.z) > 2; // a hitter coming from behind the line is harder to read
  const guess = (r) => (g.rnd() * 2 - 1) * r * (deep ? 1.9 : 1);
  // Nobody jumps before reading the set, and that is what a quick ball exploits.
  const jumpAt = () => Math.max(plan.at - JUMP_IDEAL + guess(0.3), g.time + g.react + 0.42);
  const men = [{ p: main, x: plan.x + guess(0.55), go: g.time + g.react, jumpAt: jumpAt(), human }];
  const side = Math.sign(plan.x) || 1;
  // The middle ran in and jumped while the setter had the ball. If their middle blocker goes up with him,
  // the ball that goes wide meets one late blocker instead of two.
  const decoy = !!g.rush[plan.team] && g.players[plan.team * 6 + 1] !== plan.player;
  const fooled = decoy && g.rnd() < Math.min(0.95, 0.55 + g.habit[plan.team] * 0.7) * 0.84 ** g.tricks[plan.team];
  // He fools them as long as he is a real threat: every ball he does get makes the next fake good again.
  g.tricks[plan.team] = plan.quick ? 0 : decoy ? g.tricks[plan.team] + 1 : g.tricks[plan.team];
  g.rush[plan.team] = g.cross[plan.team] = g.behind[plan.team] = g.called[plan.team] = null;
  if (fooled) {
    men[0].go += 0.4; // he looked at the middle too
    if (!human && main === middle) men[0].jumpAt = g.time + 0.12; // up with the wrong man
    else if (!human) men[0].jumpAt += 0.22;
    g.events.push({ type: 'bite', team, by: plan.team, idx: 1 });
  }
  // A quick ball is hit before anybody can read it: their middle goes up with him or he does not, more often against a team that lives on it.
  if (!human && plan.quick) Object.assign(men[0], { go: g.time, x: plan.x + (g.rnd() * 2 - 1) * 0.35, jumpAt: g.rnd() < COMMIT + 0.5 * g.habit[plan.team] ? plan.at - 0.3 : Infinity });
  // Yours are in yourMen(). The computer sends one, two or three depending on the time the set gives.
  if (!human && wide && main !== middle) {
    men.push({
      p: middle, x: plan.x - side * 0.95, go: g.time + g.react + (fooled ? 0.95 : 0.1),
      jumpAt: fooled ? g.time + 0.12 : jumpAt(), again: null,
    });
  }
  if (!human && fooled && main === middle) { // only a wing is left to come across, late
    const p = front[plan.x > SETS.mid.x ? 0 : 2];
    men.push({ p, x: plan.x, go: g.time + g.react + 0.35, jumpAt: jumpAt() + 0.1 });
  }
  if (!human && g.tempo === 'tri') { // a high ball leaves time for everyone
    for (const p of front) {
      if (men.some((m) => m.p === p)) continue;
      const x = wide ? plan.x - side * 1.8 : plan.x + (Math.sign(p.x - plan.x) || 1) * 0.9;
      men.push({ p, x, go: g.time + g.react + 0.1, jumpAt: jumpAt() });
    }
  }
  g.block = { team, plan, men, until: plan.at + 0.35, decoy: decoy ? g.players[plan.team * 6 + 1] : null, decoyAt: g.time + 0.03 };
  if (human) g.block.men = yourMen(g);
}

// Where a computer hitter puts it. On his last steps he sees the hands that are coming and the floor behind them, not perfectly, turns that way, and it is
// what there is to read of him. So an open net is worth something, and nobody has to say so.
export const crosses = (plan, to) => plan.x + (to.x - plan.x) * Math.abs(plan.z) / (Math.abs(plan.z) + Math.abs(to.z)); // where a shot goes over the net
const READ = 0.35; // how long a blocker needs to see where the hitter turns
const SEES = 0.7, HANDS_WIDE = 0.8, EYE = 0.5; // seconds before the hit, half of what a blocker covers at the net, and how wrong he is about the floor, in metres, once for himself and once more for each pair of hands he has to watch
function pickShot(g, p, plan) {
  const off = Math.abs(plan.z), short = Math.max(3.4, 2 + 3 * (off - 0.5)), foes = g.players.filter((q) => q.team !== p.team);
  const hands = (g.block?.plan === plan ? g.block.men : []).map((m) => m.p.x + m.p.vx * 0.15 + (g.rnd() - 0.5) * 0.7), floor = foes.filter((q) => !(q.idx < 3 && Math.abs(q.z) < 2));
  let best = -Infinity;
  for (const x of [-4.1, -2.8, -1.4, 0, 1.4, 2.8, 4.1]) for (const deep of [short, (short + 8.2) / 2, 8.2]) {
    const z = -deep * p.dir, over = crosses(plan, { x, z });
    const wall = Math.max(0, ...hands.map((h) => HANDS_WIDE - Math.abs(h - over))) / HANDS_WIDE;
    const open = Math.min(3.5, ...floor.map((q) => Math.hypot(q.x - x, q.z - z)));
    const worth = open - wall * 4 + g.rnd() * EYE * (1 + hands.length);
    if (worth > best) { best = worth; plan.look = { x, z, seen: g.time }; }
  }
}

// Your block is your call. On a wing you are one on one, until you ask the middle to help (`g.help`), and he leaves the centre open for it.
// Holding the middle, you go to the wing on their hitter, who keeps his place. Nobody jumps but with you.
const CLOSE = 0.85; // shoulder to shoulder
function yourMen(g) {
  const { plan } = g, me = g.players[g.control], wide = Math.abs(plan.x) > 1.5;
  const mates = me.idx !== 1 ? (g.help ? [1] : []) : g.help ? [0, 2] : wide ? [plan.x < 0 ? 0 : 2] : [];
  return [{ p: me, human: true, go: 0, jumpAt: Infinity }, ...mates.map((i) => ({ p: g.players[i], go: 0, jumpAt: Infinity }))];
}
// Where the middle closes beside the wing, and where that wing stands: under your stick, or on their hitter.
export function blockPlace(g, p) {
  if (g.help && g.control === 1 && p.idx !== 1) return g.players[1].x + (p.idx - 1) * CLOSE; // the triple, both wings on him
  const me = g.players[g.control], side = me.idx === 1 ? Math.sign(g.plan.x) : me.idx - 1, post = me.idx === 1 ? g.plan.x + side * 0.1 : me.x;
  return p.idx === 1 ? post - side * CLOSE : post;
}
const TOGETHER = 0.2; // two thumbs are never on the same frame
const PICK = { cross: -1, bait: 1 }; // L1 goes to the blocker on the left, R1 to the one on the right, and once more on the last one calls the middle. Both together: all three in the middle
function pickBlocker(g, way) {
  const both = g.picked?.way === -way && g.time - g.picked.t < TOGETHER, to = both ? 1 : g.control + way, last = to < 0 || to > 2;
  if (g.players[g.control].air || g.players[last ? 1 : to].air) return;
  g.picked = { way, t: g.time };
  g.help = last || both;
  if (!last) g.control = to;
  if (g.block?.team === 0 && g.block.plan === g.plan) g.block.men = yourMen(g); // not theirs, still there from your own attack
}

function startBlock(p) {
  jump(p);
  p.blocking = true;
}

// The ball is crossing the net: does a pair of hands meet it? Straight or sideways hands send it back deep, or pop it up. Hands
// pushed over the net send it straight down, but only at the top of the jump: before or after, it drops between them and the
// net. Soft hands reach more balls and always keep them up.
// Whether somebody of that team has his hands up where the ball goes over the net. How many jumped is nothing by itself: what counts is where they are, when, and where the hands point.
// 0 is into the hands, 1 is a clear lane, whoever else jumped.
export const OPEN = 0.1; // from here on no hands can reach it
const TOUCHED = BLOCK_W * (1 - GRAZE) / 0.6; // further out it is fingertips, as in tryBlock()
export const openLane = (g, team, x) => clamp01((Math.min(...g.players.filter((q) => q.team === team && q.idx < 3 && q.air && q.y > 0.3).map((q) => Math.abs(x - q.x - q.hands * HANDS)), 9) - TOUCHED) / 0.6);
// Off the hands: a cut on time that finds the outer part of a block goes off it and out, and the point is the hitter's. A blocker who turns that hand in (the
// stick towards the court) meets it with the middle of his hands, which is what keeps it in, and soft hands always do.
const TOOL = 0.42;
function offHands(g, p, from) {
  const b = g.ball, side = Math.sign(b.x - p.x - p.hands * HANDS) || 1, wide = Math.sign(b.x) || side, out = side === wide || Math.abs(b.x) > 2.6;
  b.z = from * 0.15; // back on the hitter's side, or along the net and over the line
  const tx = out ? wide * (HALF_W + 1.6 + g.rnd() * 1.8) : b.x + side * (1 + g.rnd() * 1.5), tz = out ? -from * (g.rnd() * 5 - 1.5) : -from * (3 + g.rnd() * 3);
  if (tz * from < 0) b.z = -from * 0.15;
  launchArc(b, tx, BALL_R, tz, 3.1 + g.rnd() * 0.8);
  const team = p.team;
  Object.assign(g, { cut: null, bomb: null, pure: false, slam: 0, lastTeam: team, lastPlayer: null, touches: 0, react: TEMPO.x.react });
  g.events.push({ type: 'block', team, idx: p.idx, q: 0, how: 'tool', hard: 0, soft: false, stuff: false, tool: out });
  assign(g);
  return true;
}
function tryBlock(g, from) {
  const b = g.ball, team = from > 0 ? 1 : 0;
  for (const p of g.players.slice(team * 6, team * 6 + 3)) {
    const yours = team === 0 && !g.auto[0] && p.idx === g.block?.men[0].p.idx, over = p.push > 0.5, soft = p.push < -0.5;
    const dx = Math.abs(b.x - p.x - p.hands * HANDS), width = (yours ? YOUR_BLOCK_W : BLOCK_W) * (over ? 0.9 : soft ? 1.25 : 1);
    if (!p.air || !p.blocking || Math.abs(p.z) > 1 || dx > width || b.y > p.y + p.reach + BLOCK_UP) continue;
    const q = (1 - 0.6 * dx / width) * clamp01(p.y / 0.55) * (0.7 + 0.3 * p.blockLoad);
    if (g.cut?.clean && !soft && dx > TOOL * width) return offHands(g, p, from);
    if (q < (soft ? GRAZE * 0.7 : g.pure ? CLEAN : GRAZE)) continue; // fingertips change nothing, and against a hit right on time it takes both hands
    // A hard block is power meeting good timing. Without the power the ball only pops up, or is pressed down gently.
    const their = SPIKE[1 - team], power = clamp01((Math.hypot(b.vx, b.vy, b.vz) - their.base - 0.3 * their.gain) / (0.7 * their.gain));
    const top = Math.abs(p.vy) < TOP, hard = top ? power : 0;
    const how = over ? (top ? 'down' : 'gap') : !soft && power > POWER && q > (yours ? YOUR_STUFF : STUFF) ? 'back' : 'up';
    p.blocking = false;
    g.bomb = null;
    g.ball.g = G;
    g.cut = null;
    g.lastTeam = team; // a block is not one of the three touches
    g.lastPlayer = null;
    g.touches = 0;
    g.react = TEMPO.x.react;
    if (how === 'up') { // only slowed down: it pops up behind the block and the point goes on
      b.z = -from * 0.15;
      launchArc(b, b.x + (g.rnd() * 2 - 1) * (soft ? 1 : 1.8), BALL_R, -from * (3 + g.rnd() * (soft ? 1.5 : 3)), soft ? 5 : 4.4);
    } else {
      const gap = how === 'gap', side = gap ? -from : from;
      b.z = side * 0.15;
      const tx = Math.max(-4, Math.min(4, b.x + (gap ? 0 : p.blockAim.x * 2.5 * p.dir))), tz = side * { down: 1.5, back: 4.6, gap: 0.7 }[how];
      const T = gap ? 0.42 : Math.hypot(tx - b.x, tz - b.z, how === 'down' ? b.y : 0) / (how === 'down' ? 7 + 14 * hard : 8 + 13 * hard);
      if (!gap) g.slam = (how === 'down' ? 1 : 0.6) * hard;
      b.vx = (tx - b.x) / T;
      b.vz = (tz - b.z) / T;
      b.vy = (BALL_R - b.y + 0.5 * G * T * T) / T;
    }
    g.events.push({ type: 'block', team, idx: p.idx, q, how, hard, soft, stuff: how === 'down' || how === 'back' });
    assign(g);
    return true;
  }
  return false;
}

// Bodies have weight: they get up to speed and brake, they do not switch on and off.
function push(p, wx, wz, dt, grip) {
  const ax = wx - p.vx, az = wz - p.vz, a = Math.hypot(ax, az), k = a > grip * dt ? grip * dt / a : 1;
  p.vx += ax * k;
  p.vz += az * k;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
}
function steer(p, tx, tz, dt, speed = SPEED) {
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), v = Math.min(speed, Math.sqrt(2 * 16 * d));
  if (d < 0.03 && Math.hypot(p.vx, p.vz) < 0.6) { p.vx = p.vz = 0; return; }
  push(p, dx / (d || 1) * v, dz / (d || 1) * v, dt, 30);
}

function moveTo(p, tx, tz, dt, speed = SPEED) {
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) { p.vx = p.vz = 0; return; }
  const s = Math.min(d, speed * dt);
  p.vx = (dx / d) * s / dt;
  p.vz = (dz / d) * s / dt;
  p.x += (dx / d) * s;
  p.z += (dz / d) * s;
}

const RUN_SPEED = 7.8, PLANT = 0.53, BROAD = 0.45; // top speed, both feet down this long before the hit, and how far back he takes off
// The approach: from where he stood when it began to the take-off spot, slow first and then fast.
function startRun(g, p, plan) {
  const d = distTo(p, plan), back = Math.min(BROAD, d);
  const ux = d ? (plan.x - p.x) / d : 0, uz = d ? (plan.z - p.z) / d : 0;
  p.run = { plan, button: 'x', cursor: { x: 0, y: 0 }, t0: g.time, x0: p.x, z0: p.z, x1: plan.x - ux * back, z1: plan.z - uz * back, ...startOf(g, p, plan) };
  p.lastAim = null;
}

function approach(g, p, dt) {
  const r = p.run, u = clamp01((g.time - r.t0) / Math.max(0.05, r.plan.at - PLANT - r.t0)) ** 1.8;
  moveTo(p, r.x0 + (r.x1 - r.x0) * u, r.z0 + (r.z1 - r.z0) * u, dt, RUN_SPEED);
}

// A hitter jumps a little forward, so as to be under the ball when it is time to hit.
function setterJump(p) {
  jump(p);
  p.vy = 3.7;
}

function takeOff(g, p, plan) {
  jump(p);
  const t = Math.max(0.12, plan.at - g.time), d = distTo(p, plan), v = Math.min(2.2, d / t);
  p.vx = d ? (plan.x - p.x) / d * v : 0;
  p.vz = d ? (plan.z - p.z) / d * v : 0;
}

function jump(p) {
  p.air = true;
  p.swung = p.blocking = false;
  p.hands = p.push = 0;
  p.vy = JUMP_V;
  p.vx *= 0.4;
  p.vz *= 0.4;
  p.cool = 1;
}

// Where a player with no ball to play stands.
function spot(g, p) {
  const plan = g.plan;
  if (plan && plan.team === p.team && (plan.kind === 'pass' || plan.kind === 'set')) {
    if (p.role === 'S') return SETTER_SPOT;
    const rush = g.rush[p.team];
    if (g.cross[p.team] === p) return p.idx === 0 ? [SETS.mid.x - 1, 4.0] : [PISTON.x, 5.0]; // behind the middle, who leaves from 3.8
    if (p.idx === 1) {
      const u = rush && plan.kind === 'set' ? clamp01((g.time - rush.at) / Math.max(0.1, plan.at - rush.at)) ** 1.4 : 0;
      return [SETS.mid.x, 3.8 - 2.2 * u]; // he arrives as the ball reaches the setter
    }
    const back = g.behind[p.team];
    if (back?.man === p && plan.kind === 'set') {
      const u = clamp01((g.time - back.at) / Math.max(0.1, plan.at - back.at)) ** 1.4;
      return p.idx === 2 ? [3 - (3 - BEHIND.x) * u, 3.6 - 2 * u] : [BACK_SET.x, 5.4 - 1.4 * u];
    }
    if (p.idx < 3) return [SETS[p.idx ? 'right' : 'left'].x, 3.4];
    if (p.role === 'OPP') return [BACK_SET.x, 5.4];
    if (p.idx === 4) return [PIPE.x, 5.8];
  }
  if (plan?.team === p.team && plan.kind === 'attack') {
    // Everyone closes in around the hitter, in case it comes back off the block.
    if (p.role === 'S' && Math.abs(plan.x - SETTER_SPOT[0] * p.dir) > 1.2) return [(SETTER_SPOT[0] + plan.x * p.dir) / 2, 2.4];
    if (p.idx > 2) return [BASE[p.idx][0] * 0.55 + plan.x * p.dir * 0.4, 4.4 + (p.idx === 4 ? 1.4 : 0)];
  }
  if (plan?.team === 1 - p.team) { // the whole side leans toward the ball, and the front row lives at the net
    const to = clamp01(Math.abs(g.ball.x) / 4.5) * Math.sign(g.ball.x) * p.dir, [x, z] = BASE[p.idx];
    if (p.team === 0 && !g.auto[0] && g.control < 3 && p.idx < 3) {
      if (g.help && (p.idx === 1 || g.control === 1)) return [blockPlace(g, p), BLOCK_Z]; // called early, he goes early, and their middle is free
      if (plan.kind === 'attack') return [x * 0.75 + to * 0.6, 2.7]; // not in your block: he covers the tip behind it
    }
    if (p.idx < 3 && plan.kind === 'attack' && !g.block?.men.some((m) => m.p === p)) { // not in the block: he drops to the three metre line for the sharp angle and the tip, never twice on the same spot
      const u = clamp01((1.1 - plan.at + g.time) / 0.7), [mx, mz] = plan.cover ??= [(g.rnd() - 0.5) * 1.3, (g.rnd() - 0.5) * 1.1];
      return [x * (1 - 0.25 * u) + mx * u + to * 0.9 * (1 - u), 1 + (2.75 + mz) * u];
    }
    if (p.idx < 3) return [x + to * 0.9, plan.kind === 'pass' ? 1.7 : 1.0];
    if (!(plan.jump && p.idx === 4)) return [x + to * 0.8, z + (plan.kind === 'attack' ? 0.35 : 0)];
  }
  if (plan?.jump && plan.team !== p.team && p.idx === 4 && g.twos[1 - p.team] >= 1.5) return [0, 5.5]; // seen it before
  if (plan?.team === p.team && plan.kind === 'attack' && p.role === 'S') return SETTER_SPOT; // out of the hitter's way
  return BASE[p.idx];
}

// Until the ball is passed nobody stands or runs between it and the passer: they open up on their own side, and go after.
const LANE = [2.2, 1.4, 2.2, 2.2, 1.5, 2.2]; // by place, so that they do not all open up to the same spot
function giveWay(g, p, [x, z]) {
  const { plan, ball } = g;
  if (plan?.kind !== 'pass' || plan.team !== p.team || plan.out) return [x, z];
  const dx = ball.x - plan.x, dz = ball.z - plan.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  const along = (a, b) => (a - plan.x) * ux + (b - plan.z) * uz, off = (a, b) => (a - plan.x) * uz - (b - plan.z) * ux;
  const mine = off(p.x, p.z), side = Math.sign(mine) || 1, to = off(x, z), u = along(p.x, p.z), v = along(x, z);
  const ahead = (w) => w > -0.8 && w < Math.min(L, 5);
  if (!ahead(u) && !ahead(v)) return [x, z];
  if (to * side >= LANE[p.idx]) return [x, z];
  if (p.role === 'S' && Math.abs(mine) > LANE[p.idx] && !ahead(v)) return [x, z];
  const w = ahead(v) ? v : u, d = side * LANE[p.idx]; // the nearest place on his own side, clear of the ball
  return [plan.x + ux * w + uz * d, plan.z + uz * w - ux * d];
}

const distTo = (p, plan) => Math.hypot(plan.x - p.x, plan.z - p.z);

// A spike is judged on where he starts when the button goes down. Under the ball he has no run-up, in the band it is
// just right, and from too far back or too late he gets there badly: yellow is slower and easy to defend, red goes out.
export const SWEET = [2.4, 4.2];
const TOO_CLOSE = 1.2, TOO_FAR = 5.2, IN_TIME = 0.8;
export function startOf(g, p, plan) {
  const d = distTo(p, plan), left = plan.at - g.time, far = clamp01((d - SWEET[1]) / 1.5);
  const power = (d < SWEET[0] ? 0.2 + 0.8 * d / SWEET[0] : 1 - 0.5 * far) * clamp01(left / IN_TIME);
  const spot = left < IN_TIME ? 'late' : d < SWEET[0] ? 'close' : far ? 'far' : 'sweet';
  return { power, spot, zone: d > TOO_FAR ? 'red' : d < TOO_CLOSE || far || left < IN_TIME ? 'yellow' : 'green' };
}

// A pass or a set is played like a stroke in a tennis game: be there, press early to set the feet and prepare, and
// the ball is played by itself when it comes. Fully prepared after CHARGE seconds.
const CHARGE = 0.45, SET_FEET = 0.45; // and he stands still for the last SET_FEET seconds before a pass
export const chargeOf = (g, p) => (p.plant && p.plant === g.plan ? clamp01((g.time - p.plantAt) / CHARGE) : 0);

// What a button does on this touch. Circle always plays the ball over the net.
// Pushing the stick at the net on a set plays it over on two: an attack if the setter is up, a soft drop if not.
export function shotKind(plan, button, air, aim) {
  if (plan.kind === 'attack' && air) return { x: 'spike', sq: 'placed', tri: 'tip', o: 'tip' }[button];
  if (plan.kind === 'set' && (button === 'o' || (aim.y > 0.6 && Math.abs(aim.x) < 0.5))) return plan.jump ? 'second' : 'dump';
  return button === 'o' || plan.kind === 'attack' ? 'free' : plan.kind;
}

// Where a perfect touch sends the ball. aim.x is left to right, aim.y short (-1) to deep (+1).
export function shotTarget(g, p, kind, aim) {
  const d = p.dir;
  if (kind === 'pass') return { x: SETTER_SPOT[0] * d, z: SETTER_SPOT[1] * d };
  if (kind === 'set') {
    const to = setFor(g, p.team, setChoice(g, p.team, aim));
    return { x: to.x * d, z: to.z * d };
  }
  if (kind === 'second') return { x: aim.x * 7 * d, z: -5.6 * d };
  if (kind === 'tip' || kind === 'dump') return { x: aim.x * 4 * d, z: -(3 + aim.y) * d };
  if (aim.spot) return aim.spot; // the computer hits where its arrow showed
  if (kind === 'placed') { // over the wrist: short and to the side, whatever the set, and with the stick forward deep behind the block
    const tight = Math.max(1.9, Math.min(4.6, 1.7 + 1.6 * (Math.abs(g.plan?.player === p ? g.plan.z : p.z) - 0.5)));
    return { x: aim.x * 4.25 * d, z: -(tight + 1 + aim.y * (aim.y < 0 ? 1 : 4)) * d, near: tight - 0.5 };
  }
  // The closer to the net he meets the ball, the shorter it can come down: tight is a steep angle, from the back row only deep.
  const off = Math.abs(g.plan?.player === p ? g.plan.z : p.z), short = Math.max(2, Math.min(5.9, 2 + 3 * (off - 0.5))), mid = 6 + 1.2 * clamp01((off - 1.4) / 0.9);
  return { x: aim.x * 4 * d, z: -(mid + aim.y * (aim.y < 0 ? mid - short : 8.5 - mid)) * d, near: short - 0.4 };
}
// With the setter in front, the right side has no hitter there: the opposite hits from behind the three metre line.
const BEHIND = { x: SETTER_SPOT[0] + 1.25, z: 1 }; // R1, over the setter's head
const PISTON = { x: SETS.mid.x, z: 1.9, apex: 4.1 }; // straight behind the middle, who jumps first: a pipe from the front row
const BACK_SET = { x: 2.9, z: 2.75, apex: 5.4 }, PIPE = { x: 0, z: 2.75, apex: 5.2 };
function setFor(g, team, choice) {
  const six = g.players.slice(team * 6, team * 6 + 6), cut = g.cross[team];
  if (choice === 'pipe') return { ...PIPE, man: six[4] };
  if (choice === 'cross') return cut.idx === 2 ? { ...PISTON, man: cut } : { x: SETS.mid.x - 0.75, z: 1.35, apex: 4.1, man: cut };
  const man = six[SETS[choice].hitter];
  if (man.role === 'S') return { ...BACK_SET, apex: g.behind[team] ? 4.2 : BACK_SET.apex, man: six[5] };
  if (choice === 'mid' && g.rush[team]) return { ...SETS.mid, z: 1, man, quick: true };
  if (choice === 'right' && g.behind[team]) return { ...BEHIND, man, quick: true };
  return { ...SETS[choice], z: 1, man };
}
// Left is position 4, right is the back set to 2, back is the pipe. No direction is the middle, or whoever cuts in
// behind him.
// A direction with nobody to hit there goes to the first who can.
export function setChoice(g, team, aim) {
  const last = g.called[team], none = last === 'behind' ? 'right' : 'mid'; // with nobody named it goes to the last runner called
  const want = aim.x < -0.4 ? 'left' : aim.x > 0.4 ? 'right' : aim.y < -0.6 ? 'pipe' : none, open = g.plan?.open;
  const choice = !open || open.includes(want) ? want : open[0];
  return choice === 'mid' && g.cross[team] && last !== 'mid' ? 'cross' : choice;
}
export const hitterFor = (g, team, choice) => setFor(g, team, choice).man;

// Who the setter can play, decided once, as the pass leaves the arms. A good pass opens everything, an ordinary one is too
// far for the middle, and a bad one leaves the two sides. Then each man has to be there in time: one who dived is still on
// the floor, and one who just blocked or hit has to land and open up again. The middle is needed first, so he is the first lost.
const GOOD_PASS = 0.75, BAD_PASS = 0.5, OPEN_UP = 0.5, MID_EARLY = 0.45;
function openTo(g, team) {
  const { plan } = g;
  const wait = (choice) => { // how late he is, in seconds
    const { man } = setFor(g, team, choice), [x, z] = spot(g, man);
    if (man === plan.player) return Infinity;
    const down = man.dive ? man.dive.until - g.time + OPEN_UP : man.air ? (man.vy + Math.sqrt(man.vy ** 2 + 2 * G * man.y)) / G + OPEN_UP : 0;
    return down + Math.hypot(x * man.dir - man.x, z * man.dir - man.z) / SPEED - (plan.at - g.time) + (choice === 'mid' ? MID_EARLY : 0);
  };
  const plays = ['left', 'right', ...(g.passQ >= BAD_PASS ? ['pipe'] : []), ...(g.passQ >= GOOD_PASS ? ['mid'] : [])];
  const open = plays.filter((c) => wait(c) <= 0);
  return open.length ? open : [wait('left') <= wait('right') ? 'left' : 'right']; // somebody always calls for it
}

// Coming round behind the middle takes a middle, and a wing who is ready himself.
const canCut = (g, man) => !!man && g.plan.open.includes('mid') && g.plan.open.includes(man.idx ? 'right' : 'left');

// The middle goes: he runs in while the setter waits for the ball, and jumps whether he gets it or not.
function sendMiddle(g, team) {
  const man = g.players[team * 6 + 1];
  if (g.rush[team] || g.plan?.player === man || !g.plan.open.includes('mid')) return;
  g.rush[team] = { at: g.time };
  g.called[team] = 'mid';
  g.events.push({ type: 'rush', team, idx: 1 });
}

// R1: the player on 2 comes right behind the setter. With the setter in front nobody is there, and it is the opposite from the back.
function sendBehind(g, team) {
  const two = g.players[team * 6 + 2], man = two.role === 'S' ? g.players[team * 6 + 5] : two;
  if (g.behind[team] || g.plan.player === man || g.passQ < GOOD_PASS || !g.plan.open.includes('right')) return;
  g.behind[team] = { at: g.time, man };
  g.called[team] = 'behind';
  g.events.push({ type: 'rush', team, idx: man.idx });
}

// Your setter calls the play. L1 and R1 together ('quick') sends the middle in, from the reception on.
// The other buttons choose the set. After any of them he goes the rest of the way by himself, and a tap of the stick names the hitter. With nobody named, behind the
// bait a quick ball is for the middle himself and a longer one for the player on 2. Back is the pipe, and so is 'quick' twice.
function callPlay(g, p, plan, inp) {
  const first = p.call?.plan !== plan;
  if (first) {
    p.call = { plan, made: false, bait: false, pick: null, ready: false, way: '', since: g.time };
    p.plantButton = 'x';
  }
  const { call } = p, wait = plan.at - g.time, d = distTo(p, plan);
  const press = inp.press ?? (first && (g.held?.t > plan.born - 0.3 ? g.held.button : null)); // pressed as the pass was leaving
  const aim = { x: inp.mx, y: -inp.mz }, names = (a) => Math.abs(a.x) > 0.4 || Math.abs(a.y) > 0.6;
  const make = () => { if (!call.made) p.plantAt = g.time; call.made = true; p.going = plan; };
  for (let n = (first ? g.early : 0) + (press === 'quick'); n > 0; n--) {
    if (call.bait) call.pick = { x: 0, y: -1 };
    else if (wait > 0.45) sendMiddle(g, p.team); // any later and he is not there with the ball
    call.bait = true;
    make();
  }
  if (press === 'bait' || (first && g.earlyBehind)) {
    if (wait > 0.45) sendBehind(g, p.team);
    if (!g.behind[p.team]) call.pick = { x: 1, y: 0 }; // too late to run in behind him, or after a poor pass: the ordinary ball to that side
    make();
  }
  if (g.cross[p.team]?.idx === 2 && (first || press === 'behind')) {
    if (wait > 0.45) sendMiddle(g, p.team);
    g.called[p.team] = 'cross';
    call.pick = null;
  }
  if (g.cross[p.team] && (first || press === 'cross' || press === 'behind')) make(); // calling a runner is calling the play: with nothing else pressed it is his
  if (first) { g.early = 0; g.earlyBehind = false; }
  const way = !names(aim) ? '' : Math.abs(aim.x) > 0.4 ? Math.sign(aim.x) : aim.y > 0 ? 'net' : 'back';
  if (way !== call.way) Object.assign(call, { way, since: g.time });
  if (SET_WITH[press]) {
    p.plantButton = press;
    call.set = true;
    if (way && g.time - call.since < 0.25) call.pick = aim; // pushed together with the button, it is a name. Held for longer it was moving him
    make();
  }
  if (p.going === plan) { // the stick that moved him counts as a name only once it has been let go
    if (Math.hypot(aim.x, aim.y) < 0.3) call.ready = true;
    else if (call.ready && names(aim)) call.pick = aim;
  }
  if (plan.jump && p.idx > 2 && !p.air && call.pick?.y > 0.6 && Math.abs(call.pick.x) < 0.5) { // from the back row a drop in the air is a fault: he stays down for it
    const b = g.ball, y = setY(p), t = timeToHeight(b, y);
    Object.assign(plan, { jump: false, x: b.x + b.vx * t, y, z: b.z + b.vz * t, at: g.time + t });
  }
  if (call.made && p.plant !== plan && ((p.going === plan && d < 0.12) || (wait < (plan.jump ? 0.32 : 0.04) && d <= reachFor(plan)))) p.plant = plan;
}

// How good a ball played from the floor can be, by how far from it he is: perfect in place, half as good at the end of his
// reach, and a dive goes on down from there. Never better from further away.
const control = (d, easy, reach) => (d <= reach ? 1 - 0.5 * clamp01((d - easy) / (reach - easy)) ** 0.7
  : 0.48 - 0.12 * clamp01((d - reach) / (DIVE_REACH - reach)));

// A pass he is not in place for: he goes down on a knee for a ball that drops short, and takes one that would go past him over
// his head, when that brings it nearer. How good it is still goes by the first place, `mark`.
function meet(g, p, plan) {
  const b = g.ball, v = Math.hypot(b.vx, b.vz) || 1, wait = plan.at - g.time;
  plan.mark = { x: plan.x, z: plan.z };
  let d = distTo(p, plan), x = p.x, z = p.z;
  if (p.plant !== plan) { // still on his way: where he will be
    const go = Math.min(d, SPEED * 0.85 * Math.max(0, wait - 0.1));
    x += (plan.x - x) / (d || 1) * go;
    z += (plan.z - z) / (d || 1) * go;
    d -= go;
  }
  const ahead = -((plan.x - x) * b.vx + (plan.z - z) * b.vz) / v;
  if (d > FLOOR_REACH || Math.abs(ahead) < 0.45) return;
  const y = ahead > 0 ? KNEE_Y : HEAD_Y, t = timeToHeight(b, y), nx = b.x + b.vx * t, nz = b.z + b.vz * t;
  if (t > 0.3 && nz * p.dir > 0.3 && Math.hypot(nx - x, nz - z) < d) Object.assign(plan, { x: nx, y, z: nz, at: g.time + t });
}

// The ball meets the player. Quality is half position, half timing, scaled by power.
// How far his arms have got when the ball is there. First he has to see it leave the hand, then they need time to travel: on a hard hit from close that is next to
// nothing beyond his own body, and on a slow ball all of it. Yours are your own eyes and thumbs.
const BODY = 0.5, ARMS = 5; // what he covers without moving, and how fast the arms go, in m/s
const inTime = (g, plan) => Math.min(reachFor(plan), BODY + ARMS * Math.max(0, plan.at - plan.born - (plan.kind === 'pass' ? g.react : 0)));

function contact(g, p, plan, { zone = 'green', button = 'x', aim, charge = 1, held = null, skill = 1, why = null }) {
  const b = g.ball;
  const d = p.air ? Math.hypot(b.x - p.x, b.z - p.z) : distTo(p, p.dive ? plan : plan.mark ?? plan);
  const bot = p.team === 1 || g.auto[0], near = d <= (p.air ? AIR_REACH : bot && !p.dive ? inTime(g, plan) : reachFor(plan)) && !(bot && !p.air && !p.dive && d > 1.1 && g.rnd() > BOT_STRETCH);
  const height = p.air ? Math.abs(b.y - (p.y + p.reach)) <= 0.9 : b.y >= 0.2;
  if (!near || !height) {
    p.cool = Math.max(p.cool, 0.3);
    p.plant = p.coming = p.going = p.call = null; // he can move again
    const why = near ? 'Too late' : 'Too far from the ball';
    g.events.push({ type: 'whiff', team: p.team, why });
    return;
  }
  const rush = p.dive || p.air ? 0 : 0.22 * Math.hypot(p.vx, p.vz); // played on the run is played as from further away
  const posQ = p.air ? clamp01(1.25 - d) : control(p.dive ? p.dive.d : d + rush, 0.45 * (plan.kind === 'pass' ? p.pass : 1), reachFor(plan));
  const timeQ = ZONE_Q[zone];
  why ??= posQ < 0.8 ? 'Too far from the ball' : 'Set your feet earlier';
  const dive = !!p.dive;
  // A spike combines approach quality and held power. A pass or a set is where he stands and how early he was set.
  const q = skill * (p.air && plan.kind === 'attack' ? Math.min(posQ + 0.15, 1) * timeQ : posQ * (0.5 + 0.5 * charge));
  touch(g, p, shotKind(plan, button, p.air, aim), q, { aim, why, button, zone, power: charge, charge: held });
  Object.assign(g.events.at(-1), { dive, pace: plan.pace });
}

function touch(g, p, kind, q, { aim, why, button, zone, power, charge }) {
  g.sting = 0;
  g.slam = 0;
  g.live = true;
  g.ball.g = G;
  g.cut = null;
  let open = 0; // how clear the lane is for a hit: with nobody's hands to think of he swings through it
  g.pure = kind === 'spike' && charge === 1; // yours, pressed right on time
  const b = g.ball, dir = p.dir;
  g.touches = g.lastTeam === p.team ? g.touches + 1 : 1;
  g.lastTeam = p.team;
  g.lastPlayer = p;
  g.hitter = null;
  g.good = kind === 'pass' && zone === 'green' && q > 0.88;
  g.passQ = kind === 'pass' ? q : 1;
  if (kind === 'set') g.setQ = q; // for the view, how good the ball he gets is
  g.rush[1 - p.team] = g.cross[1 - p.team] = g.behind[1 - p.team] = g.called[1 - p.team] = null;
  g.quick = false;
  g.float = 0;
  if (kind === 'pass' || kind === 'free' || kind === 'dump') g.react = TEMPO.x.react;
  if (kind === 'second') g.react = 0.36 * 0.72 ** g.twos[p.team]++; // a surprise, until they expect it
  // A tip right on time catches them braced for the hard one. The more he tips, the sooner they come, until he hits again.
  if (kind === 'tip' && charge === 1) g.react = TIP_READ * 0.75 ** g.tips[p.team]++;
  if (kind === 'spike') g.tips[p.team] = Math.max(0, g.tips[p.team] - 0.5);
  if (kind === 'set') g.twos[p.team] = Math.max(0, g.twos[p.team] - 0.34);
  // A worse touch lands further from where it was meant to go.
  const a = g.rnd() * Math.PI * 2, m = Math.sqrt(g.rnd()) * (1 - q);
  const sx = Math.cos(a) * m, sz = Math.sin(a) * m;

  if (kind === 'pass') {
    // The better the receive, the closer to the setter's spot. Only a really bad one drifts over the net.
    // A hard ball badly met flies off his arms, further the harder it came, and then no edge of the court holds it.
    const wild = 5 + 9 * clamp01((g.plan?.pace - 13) / 14 || 0), edge = wild > 5 ? 8 : 4;
    const to = shotTarget(g, p, kind, aim), lz = to.z * dir + sz * dir * wild;
    launchArc(b, Math.max(-edge, Math.min(edge, to.x + sx * wild)), SET_Y, (q < 0.25 ? lz : Math.max(0.7, lz)) * dir, 4.4 + q);
  } else if (kind === 'set') {
    const s = setFor(g, p.team, setChoice(g, p.team, aim));
    g.hitter = s.man;
    const quick = button === 'sq' || !!s.quick, h = g.habit[p.team];
    g.quick = !!s.quick;
    g.tempo = quick ? 'sq' : button;
    g.react = TEMPO[g.tempo].react - (quick ? 0.25 * h : 0); // a team that always sets quick surprises nobody
    g.habit[p.team] = h * 0.8 + (quick ? 0.2 : 0);
    const toZ = Math.max(s.z > 2 ? 2.35 : 0.45, (s.z === 1 && !s.quick ? TEMPO[button].z : s.z) + sz * dir * 1.8) * dir; // a loose one stays on his side
    if (s.quick) Object.assign(b, { vx: (s.x * dir + sx * 0.9 - b.x) / QUICK, vz: (toZ - b.z) / QUICK, vy: (HIT_Y - b.y) / QUICK + 0.5 * G * QUICK });
    else launchArc(b, s.x * dir + sx * 1.8, HIT_Y, toZ, Math.max(TEMPO[button].apex || s.apex, s.z > 2 ? 4.4 : 0));
  } else {
    const wide = kind === 'placed' ? 0.6 : kind === 'tip' || kind === 'dump' ? 1 : 2.2;
    let to = shotTarget(g, p, kind, aim), net = false;
    if (charge !== null && aim.y < 0 && (kind === 'spike' || kind === 'placed')) { // yours, aimed short
      const { near } = to;
      to = drift(g, g.plan, to, spikeHead(kind, aim, charge));
      net = Math.abs(to.z) < near;
    }
    const air = kind === 'spike' || kind === 'placed' || kind === 'tip';
    let tx = to.x + sx * wide, tz = to.z + sz * wide;
    if (air && zone === 'yellow') { // it drifts to the nearest defender
      const foe = g.players.filter((o) => o.team !== p.team && o.idx > 2)
        .reduce((a, c) => (Math.hypot(c.x - tx, c.z - tz) < Math.hypot(a.x - tx, a.z - tz) ? c : a));
      tx += (foe.x - tx) * 0.75;
      tz += (foe.z - tz) * 0.75;
    }
    if (air && zone === 'red') tz = -(HALF_L + 1.4 + g.rnd() * 1.5) * dir; // out over the end line
    if (kind === 'free') {
      launchArc(b, tx, BALL_R, tz, 5.2);
    } else if (kind === 'second') {
      drive(b, tx, tz, 9 + 6 * q);
    } else if (kind === 'dump') {
      launchArc(b, tx, BALL_R, tz, 3.3);
    } else if (kind === 'tip' && zone !== 'red') {
      launchArc(b, tx, BALL_R, tz, b.y + (charge === 1 ? 0.5 : 0.8)); // on time just over the hands, else it floats
    } else if (net) { // into the tape
      const T = Math.abs(b.z) / 12;
      Object.assign(b, { vx: (tx - b.x) * 0.25 / T, vz: -b.z / T, vy: (NET_H - 0.25 - b.y + 0.5 * G * T * T) / T });
    } else {
      open = openLane(g, 1 - p.team, crosses({ x: b.x, z: b.z }, { x: tx, z: tz }));
      if (kind === 'placed') g.cut = { team: p.team, clean: charge === 1 || (charge === null && zone === 'green') };
      drive(b, tx, tz, (0.9 + 0.14 * open) * (SPIKE[p.team].base + SPIKE[p.team].gain * q) * (0.35 + 0.65 * power) * (p.star ? 1.1 : 1)
        * (kind === 'placed' ? 0.7 : zone === 'yellow' ? 0.75 : 1), kind === 'placed' ? 0.9 : 0);
    }
  }
  const speed = Math.hypot(b.vx, b.vy, b.vz), free = kind === 'spike' && open > OPEN; // a lane to swing through
  g.bomb = kind === 'spike' && speed > 22 ? { team: p.team, speed, at: g.time } : null; // until somebody touches it
  if (kind === 'spike') g.slam = 0.8 * clamp01((speed - 25) / 10); // a real one leaps off the floor
  g.events.push({ type: 'touch', team: p.team, idx: p.idx, smash: free && speed > SMASH, open, steep: charge !== null && aim.y < -0.3, kind, q, why, zone, power, pure: g.pure, speed });
  // A setter who is in the back row may not attack a ball above the net. He can do it, and it is a fault.
  if (kind === 'second' && p.idx > 2) endPoint(g, 1 - p.team, { inside: true, fault: 'BACK ROW ATTACK', idx: p.idx });
  else assign(g);
}

// The more hands in front of a hitter, the more tempting the tip over them.
function tipChance(g, p) {
  const hands = g.block?.men.filter((m) => m.p.air && Math.abs(m.p.x - p.x) < 2.2).length ?? 0;
  return [0.08, 0.1, 0.14, 0.22][hands];
}

function updatePlayer(g, p, dt, inp) {
  p.cool -= dt;
  const b = g.ball;
  const plan = g.state === 'rally' ? g.plan : null;
  const mine = plan && plan.player === p;
  const human = p.team === 0 && !g.auto[0] && p.idx === g.control && g.state === 'rally';

  if (p.dive && g.time > p.dive.until) p.dive = null;
  const block = g.state === 'rally' && g.block && g.time < g.block.until ? g.block : null;
  const man = !mine && block?.men.find((m) => m.p === p);
  const guard = human && !mine && !block && plan?.team === 1 && p.idx < 3; // waiting at the net while they build up
  const decoy = !mine && block?.decoy === p && g.time < block.decoyAt + 0.1;
  // Loading a pass or a set from a step too far away ends in a dive.
  if (mine && !p.dive && !p.air && (plan.y < 1.5 || plan.kind === 'set') && plan.kind !== 'attack' && (human ? p.plant === plan || p.coming === plan || (p.call?.plan === plan && p.call.made) : !plan.out)) {
    const wait = plan.at - g.time, to = plan.mark ?? plan, d = distTo(p, to);
    // What counts is where his run will have taken him, not where he is: somebody nearly there plays it on his feet.
    // The computer's players also count the steps they still have time for, once they have read the ball.
    const closing = Math.max(0, (p.vx * (to.x - p.x) + p.vz * (to.z - p.z)) / (d || 1)), free = wait - 0.1 - (plan.kind === 'pass' ? Math.max(0, plan.born + g.react - g.time) : 0);
    const run = Math.max(closing * wait, human ? (p.coming === plan && p.plant !== plan ? SPEED * 0.9 * (wait - 0.15) : 0) : SPEED * 0.9 * free);
    if (wait > 0.05 && wait <= (human && plan.kind === 'pass' ? 0.26 : DIVE_TIME) && d - run > (plan.jump ? AIR_REACH : reachFor(plan)) && d <= DIVE_REACH
      && (human || ((plan.kind !== 'pass' || g.time - plan.born > g.react) && d - STRETCH < LUNGE * wait && (plan.brave ??= g.rnd() < BOT_DIVES)))) { // he too has to see it first, and nobody flies
      // On the floor the ball is played low, so a little later and further on, when he can still get there.
      const low = timeToHeight(b, DIVE_Y), lx = b.x + b.vx * low, lz = b.z + b.vz * low;
      if (low && lz * p.dir > 0.3 && Math.hypot(lx - p.x, lz - p.z) <= DIVE_REACH) Object.assign(plan, { x: lx, y: DIVE_Y, z: lz, at: g.time + low });
      plan.jump = false; // no jump set from the floor
      p.dive = { d, at: g.time, until: plan.at + DOWN, yaw: Math.atan2(plan.x - p.x, plan.z - p.z) };
      const v = Math.max(0, distTo(p, plan) - STRETCH) / (plan.at - g.time); // the hands get there, the body stops short
      p.vx = Math.sin(p.dive.yaw) * v;
      p.vz = Math.cos(p.dive.yaw) * v;
      p.dive.slide = plan.at;
      if (human) p.plant = plan;
      g.events.push({ type: 'dive', team: p.team });
    }
  }

  if (p.dive) {
    if (g.time > p.dive.slide) { p.vx *= 1 - 9 * dt; p.vz *= 1 - 9 * dt; } // sliding to a stop
    p.x += p.vx * dt;
    p.z += p.vz * dt;
  } else if (p.air) {
    p.vy -= G * dt;
    p.y += p.vy * dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (p.y <= 0) { p.y = 0; p.air = false; }
  } else if (g.state === 'point') celebrate(g, p, dt);
  else if (human && (man || guard)) {
    p.vx = inp.mx * SPEED;
    p.vz = 0;
    p.x = Math.max(-HALF_W, Math.min(HALF_W, p.x + p.vx * dt)); // the net ends there
    p.z += Math.max(-SPEED * dt, Math.min(SPEED * dt, BLOCK_Z * p.dir - p.z)); // the feet find the net
  } else if (human) {
    if (mine && plan.kind === 'set') callPlay(g, p, plan, inp);
    // Pressing on a low ball is the decision to play it: he goes on toward it while there is time, a little slower than you move him, then sets his feet.
    else if (mine && p.coming === plan && p.plant !== plan) {
      // Close enough he sets his feet early. Still short of it he runs to the end, since a dive is the last resort.
      const wait = plan.at - g.time, d = distTo(p, plan.mark ?? plan);
      if (plan.kind === 'pass' && !plan.mark && (d < 0.12 || wait < SET_FEET)) meet(g, p, plan);
      if (d < 0.12 || wait < (d < 0.3 ? SET_FEET : 0.08)) {
        p.plant = plan;
      }
    } else if (mine && plan.kind !== 'attack' && g.held && p.plant !== plan) {
      if (g.held.t < plan.born - 0.3 && plan.at - plan.born > 0.7) g.held = null; // an old press, there is time for a new one
      else {
        p.coming = plan;
        p.plantAt = g.time;
        p.lastAim = null;
        p.plantButton = g.held.button;
      }
    }
    if (mine && plan.kind === 'pass' && inp.press === 'quick') g.early++; // called before the pass is even played
    if (mine && plan.kind === 'pass' && inp.press === 'bait') g.earlyBehind = true;
    if (mine && p.run?.plan === plan) {
      approach(g, p, dt);
    } else if (mine && (plan.quick || plan.over)) {
      startRun(g, p, plan); // he is already on his way, there is only the hit left to do
      Object.assign(p.run, { power: 0.9, zone: 'green', spot: 'quick' });
    } else if (mine && plan.kind === 'attack' && plan.at - g.time < 1) {
      startRun(g, p, plan); // every hitter runs up by himself, the button is only the hit
    } else if (mine && p.plant === plan) {
      push(p, 0, 0, dt, 70);
    } else if (mine && p.going === plan) {
      steer(p, plan.x, plan.z, dt);
    } else if (mine && p.coming === plan) {
      const to = plan.mark ?? plan;
      steer(p, to.x, to.z, dt, SPEED * (distTo(p, to) > 1 ? 1 : 0.8));
    } else if (mine && plan.kind === 'attack') { // the body gets him ready: he goes to the middle of the band, the stick only aims
      steer(p, plan.x, plan.z + (SWEET[0] + SWEET[1]) / 2 * p.dir, dt);
    } else push(p, inp.mx * SPEED, inp.mz * SPEED, dt, 48);
  } else {
    if (mine && plan.kind === 'pass' && !plan.mark && !plan.out && !p.dive && plan.at - g.time < 0.6) meet(g, p, plan);
    const to = plan?.mark ?? plan, reading = mine && plan.kind === 'pass' && g.time - plan.born < g.react;
    const s = reading || (man && g.time < man.go) ? [p.x, p.z]
      : man ? [man.x ?? blockPlace(g, p), BLOCK_Z * p.dir]
        : decoy ? [SETS.mid.x * p.dir, 1.2 * p.dir]
          : mine && plan.kind === 'attack' ? [plan.x, plan.z + 2.6 * p.dir]
          : mine && !plan.out ? [to.x, to.z] : giveWay(g, p, spot(g, p).map((v) => v * p.dir));
    if (mine && plan.kind === 'attack' && p.run?.plan !== plan && plan.at - g.time < 1.05) startRun(g, p, plan);
    if (mine && p.run?.plan === plan) approach(g, p, dt);
    else steer(p, s[0], s[1], dt, SPEED);
  }
  p.x = Math.max(-7.5, Math.min(7.5, p.x));
  p.z = Math.max(0.35, Math.min(12, p.z * p.dir)) * p.dir; // nobody crosses under the net

  if (g.state !== 'rally') return;
  const look = !human && p.air && p.blocking && plan?.kind === 'attack' && plan.team !== p.team && plan.look;
  if (look && g.time - look.seen > READ) p.hands += (Math.max(-1, Math.min(1, (crosses(plan, look) - p.x) / HANDS)) - p.hands) * Math.min(1, dt * 9); // he saw him turn, and his hands go there
  if (guard && !p.air) {
    if (inp.press === 'x' && p.cool <= 0) { startBlock(p); p.blockLoad = 1; } // he jumps when you say, even before their set
    g.held = null;
    return;
  }
  if (man && !p.air) {
    if (human) {
      // No loading here, only timing: cross jumps at once, and whoever stands beside you goes up with you.
      if (inp.press) g.held = null;
      p.hands = 0;
      if (inp.press === 'x' && p.cool <= 0) {
        const early = block.plan.at - g.time;
        for (const m of block.men) {
          const there = m.human || (Math.abs(m.p.x - p.x) < CLOSE * 1.7 && Math.abs(m.p.z) < 1);
          if (!there || m.p.air) continue;
          startBlock(m.p);
          m.jumpAt = Infinity;
          m.p.blockLoad = m.human ? 1 : 0.5;
          m.p.blockAim = { x: inp.mx };
        }
        g.events.push({ type: 'blockJump', team: p.team, idx: p.idx, early: early > BLOCK_JUMP[0], late: early < BLOCK_JUMP[1] });
      }
      return;
    }
    if (g.time >= man.jumpAt && p.cool <= 0) {
      startBlock(p);
      p.blockLoad = 0.5;
      p.blockAim = { x: g.rnd() - 0.5 };
      const mood = g.rnd(); // the computer pushes or softens now and then too
      p.push = mood < 0.22 ? 1 : mood > 0.84 ? -1 : 0;
      man.jumpAt = man.again ?? Infinity;
      man.again = null;
    }
  }
  if (decoy && !p.air && p.cool <= 0 && g.time >= block.decoyAt) jump(p);
  // The runners of a quick play are in the air as the setter touches the ball, whoever gets it.
  if (plan?.kind === 'set' && plan.team === p.team && !p.air && !p.dive && p.cool <= 0 && plan.at - g.time < UP_FIRST && p !== plan.player
    && ((p.idx === 1 && g.rush[p.team]) || (p.idx === 2 && g.behind[p.team]?.man === p)) && Math.abs(p.z) < 2.6) {
    const to = p.idx === 1 ? SETS.mid.x : BEHIND.x, t = UP_FIRST + QUICK;
    jump(p);
    p.vx = Math.max(-2.2, Math.min(2.2, (to * p.dir - p.x) / t));
    p.vz = Math.max(-2.2, Math.min(2.2, (1.15 * p.dir - p.z) / t));
  }
  if (human) {
    const aim = { x: inp.mx, y: -inp.mz };
    if (p.air && p.blocking) { // the stick turns the hands. Sideways wins, else forward pushes over the net and back softens them
      p.hands += (inp.mx - p.hands) * Math.min(1, dt * 16);
      p.push = Math.abs(inp.mx) > PUSH || Math.abs(inp.mz) < PUSH ? 0 : -Math.sign(inp.mz);
    }
    if (!mine) return;
    const off = g.time - plan.at, attack = plan.kind === 'attack', run = attack && p.run?.plan === plan ? p.run : null;
    // A direction counts for a moment after the stick springs back.
    if (Math.hypot(aim.x, aim.y) > 0.4) p.lastAim = { aim, t: g.time };
    let recent = p.aim = p.lastAim && g.time - p.lastAim.t < 0.22 ? p.lastAim.aim : aim;
    if (plan.kind === 'set' && p.call?.plan === plan && p.call.made) {
      const { pick, bait, set } = p.call; // only a longer set, asked for with its button, turns the middle into a bait
      recent = p.aim = pick ?? (Math.hypot(recent.x, recent.y) > 0.4 ? recent : { x: bait && set && p.plantButton !== 'tri' ? 1 : 0, y: 0 });
    }
    if (attack) {
      // The approach and the jump come by themselves. The stick aims from the start, and one press in the air is the hit.
      if (run) {
        if (run.released === undefined) {
          if (p.air && SHOTS.includes(inp.press)) {
            run.button = inp.press;
            run.released = onTime(off);
            g.events.push({ type: 'swing', team: p.team, idx: p.idx, timing: verdict(run.released), when: run.released === 1 ? 'perfect' : off < 0 ? 'early' : 'late' });
          } else follow(run.cursor, aim, dt);
        }
        recent = p.aim = run.cursor;
      }
      if (run) p.look = shotTarget(g, p, shotKind(plan, run.button, true, recent), recent);
      if (run && !p.air && p.cool <= 0 && off >= -JUMP_LEAD && off < 0.1 && distTo(p, plan) <= AIR_REACH) takeOff(g, p, plan);
      const released = run?.released !== undefined, low = off >= 0.18 || b.y < p.y + p.reach - 0.75;
      if (p.air && run && !p.swung && off >= 0 && (released || low)) {
        p.swung = true;
        g.held = null;
        contact(g, p, plan, {
          button: released ? run.button : 'o', aim: recent,
          charge: run.power * (released ? 0.2 + 0.8 * run.released : 0.5) * (run.released === 1 && run.button === 'x' ? PURE : 1),
          held: released ? run.released : null, zone: released && verdict(run.released) !== 'red' ? run.zone : 'yellow', // off time it drifts to a defender
          why: released ? run.spot : 'push',
        });
      } else if (!p.air && g.held && b.y < 1.9 && b.vy < 0) contact(g, p, plan, { aim: recent, zone: 'yellow' }); // too low to hit: over it goes
      return;
    }
    if (plan.jump && p.plant === plan && !p.air && p.cool <= 0 && off >= -0.3 && off < 0) setterJump(p);
    // The ball has arrived: a planted player plays it, the stick saying where a set goes until the last moment.
    if (p.plant === plan && off >= 0) contact(g, p, plan, { button: plan.kind === 'set' ? SET_WITH[p.plantButton] : p.plantButton, aim: recent, charge: chargeOf(g, p) });
  } else if (mine && !plan.out) {
    const left = plan.at - g.time;
    const skill = (0.75 + 0.25 * g.rnd()) * (plan.kind === 'pass' ? 1 - clamp01((plan.pace - 10) / 20) * 0.6 - (g.sting ?? 0) : 1);
    const aim = { x: (g.rnd() * 2 - 1) * 0.85, y: g.rnd() * 1.2 - 0.2 };
    if (plan.kind === 'attack') {
      if (!plan.look && left <= SEES) pickShot(g, p, plan);
      if (!p.air && p.cool <= 0 && left <= JUMP_LEAD) takeOff(g, p, plan);
      else if (p.air && !p.swung && (plan.quick ? left <= 0 : b.vy < 0 && b.y <= p.y + p.reach + 0.1)) {
        p.swung = true;
        if (plan.look) { aim.x = plan.look.x / 4 * p.dir; aim.y = (-plan.look.z * p.dir - 6) / 2.5; aim.spot = plan.look; }
        const r = g.rnd(), zone = r < 0.07 ? 'red' : r < 0.32 ? 'yellow' : 'green'; // the computer starts badly sometimes too
        contact(g, p, plan, { aim, skill, zone, button: g.rnd() < tipChance(g, p) ? 'tri' : 'x' }); }
    } else if (plan.jump && !p.air && p.cool <= 0 && left <= 0.3 && left > 0) {
      setterJump(p);
    } else if (left <= 0 && (p.cool <= 0 || (plan.jump && p.air))) {
      if (plan.kind === 'set') {
        const r = g.rnd() - (g.rush[p.team] || g.cross[p.team] ? 0 : 0.18); // without his middle he plays wide
        [aim.x, aim.y] = r > 0.72 ? [0, 0] : r > 0.4 ? [-1, 0] : r > 0.12 ? [1, 0] : [0, -1];
        if (plan.jump && p.idx < 3 && g.rnd() < 0.12) [aim.x, aim.y] = [0.3 - g.rnd() * 0.6, 1];
      }
      const r = g.rnd(), button = plan.kind !== 'set' ? 'x' : r < 0.2 ? 'sq' : r < 0.35 ? 'tri' : 'x';
      contact(g, p, plan, { aim, skill, button });
    }
  }
}

// Teammates do not stand in each other. Whoever has no ball to play gives way, and gives the player on it more room.
function makeRoom(g, dt) {
  const busy = (p) => p === g.plan?.player || (g.block && g.time < g.block.until && g.block.men.some((m) => m.p === p)) || p.air || p.dive || (p.team === 0 && !g.auto[0] && p.idx === g.control);
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < (i < 6 ? 6 : 12); j++) {
      const a = g.players[i], b = g.players[j], fixA = busy(a), fixB = busy(b);
      if (fixA && fixB) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, room = g.state === 'point' ? 0.6 : fixA || fixB ? 1.05 : 0.8;
      if (d >= room) continue;
      const k = Math.min(room - d, 3.2 * dt) / d;
      if (!fixA) { a.x -= dx * k * (fixB ? 1 : 0.5); a.z -= dz * k * (fixB ? 1 : 0.5); }
      if (!fixB) { b.x += dx * k * (fixA ? 1 : 0.5); b.z += dz * k * (fixA ? 1 : 0.5); }
    }
  }
}

// After a point the winners close into a hug, all six of them. On a great one (`party.big`, which the view sets) they jump round the one who scored and
// then pile in on him. The others hang their heads, and then it cuts to the next serve.
export const POINT = 3.4, CUT = 0.25, PILE = 1.8; // how long that takes, what is left of it once he skips it, and when they pile in on him
// Where the camera stands to see them celebrate: between them and the net, with the stands behind them.
export const partyEye = ({ party }) => [party.x - (party.x < 0 ? -1 : 1) * 4.2, party.z - Math.sign(party.z) * 2.4];
function celebrate(g, p, dt) {
  const { party } = g, star = party.big ? g.scorer : null, mates = g.players.filter((q) => q.team === party.team && q !== star), n = mates.indexOf(p);
  const eye = partyEye(g), open = Math.atan2(eye[0] - party.x, eye[1] - party.z); // the ring is left open there, so that the faces are seen
  const a = open + Math.PI * (0.34 + 1.32 * n / (mates.length - 1)), far = star ? (POINT - g.timer < PILE ? 1.1 : 0.72) : 0.8;
  if (p.team !== party.team) steer(p, p.x * 0.6, 4.6 * p.dir, dt, 0.9);
  else if (n < 0) steer(p, party.x, party.z, dt, 2);
  else steer(p, party.x + Math.sin(a) * far, party.z + Math.cos(a) * far, dt, 4.6);
}

function endPoint(g, winner, how) {
  g.score[winner]++;
  g.won[winner]++;
  g.server = winner;
  g.state = 'point';
  g.timer = POINT;
  g.scorer = how.held || how.fault ? null : g.lastTeam === winner ? g.lastPlayer : null;
  g.plan = null;
  const dir = winner ? -1 : 1, at = g.scorer;
  g.party = { team: winner, x: Math.max(-3, Math.min(3, at?.x ?? 0)), z: Math.max(3.4, Math.min(6.5, at ? at.z * dir : 4.5)) * dir };
  g.events.push({ type: 'point', winner, ...how });
}

// ¡PELUCHE! A hard spike that finds a back defender's body before his arms. Two things bring it on, alone or together: he stands badly, too far in, where the
// ball is still at his face, or nobody blocked, and it comes so hard that he has not moved yet. He goes down on his back, and the ball flies off him, a touch of his team.
const FACE = 1.3, CHEST = 0.95, WIDE = 0.24; // how high it has to be on him, lower when it beat his arms, and how far off the middle of him
function inTheFace(g, dt) {
  const b = g.ball, v = Math.hypot(b.vx, b.vz), ux = b.vx / v, uz = b.vz / v;
  const p = g.players.find((q) => {
    if (q.team === g.bomb.team || q.idx < 3 || q.air || q.dive) return false;
    const yours = q.team === 0 && !g.auto[0] && q.idx === g.control, beaten = yours ? q.plant !== g.plan : g.time - g.bomb.at < g.react + 0.06; // his arms are not there yet
    if (b.y < (beaten ? CHEST : FACE) || b.y > q.height + BALL_R) return false;
    const along = (q.x - b.x) * ux + (q.z - b.z) * uz;
    return along <= 0 && along > -v * dt - 0.05 && Math.abs((q.x - b.x) * uz - (q.z - b.z) * ux) < WIDE;
  });
  if (!p) return false;
  const { speed } = g.bomb;
  g.bomb = null;
  g.slam = 0;
  p.dive = { d: 0, at: g.time, slide: g.time, until: g.time + 2.2, yaw: Math.atan2(-ux, -uz), face: true };
  Object.assign(p, { vx: ux * 2.5, vz: uz * 2.5, plant: null, coming: null, going: null });
  Object.assign(g, { lastTeam: p.team, lastPlayer: p, touches: 1, passQ: 0, good: false, react: TEMPO.x.react });
  g.events.push({ type: 'peluche', team: p.team, idx: p.idx, speed });
  launchArc(b, p.x + (g.rnd() * 2 - 1) * 3.5, SET_Y, Math.max(0.8, Math.min(9, p.z * p.dir + (g.rnd() * 2 - 0.7) * 2.5)) * p.dir, 4.6);
  assign(g);
  return true;
}

function moveBall(g, dt) {
  const b = g.ball, pz = b.z;
  b.vy -= b.g * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (g.bomb && g.state === 'rally' && inTheFace(g, dt)) return;
  const crossed = pz !== b.z && pz * b.z <= 0 && Math.abs(b.x) < HALF_W + 0.3;
  if (crossed && g.float) { // a floating serve swerves as it comes over
    b.vx += g.float;
    g.float = 0;
    assign(g);
  }
  if (crossed && g.state === 'rally' && b.y > NET_H - 0.1 && tryBlock(g, Math.sign(pz || -b.vz))) return;
  if (crossed && Math.abs(b.x) < HALF_W && b.y < NET_H + BALL_R) {
    b.z = Math.sign(pz || -b.vz) * 0.12;
    b.vz *= -0.12;
    b.vx *= 0.35;
    b.vy = Math.min(b.vy, 0);
    if (g.state === 'rally') { g.quick = false; g.events.push({ type: 'net' }); assign(g); }
  }
  if (b.y <= BALL_R) {
    b.y = BALL_R;
    b.g = G; // the floor takes the spin off
    if (g.state === 'rally') {
      const side = b.z > 0 ? 0 : 1;
      const inside = !isOut(b);
      endPoint(g, inside ? 1 - side : 1 - g.lastTeam, { inside });
    }
    b.vy *= -0.55;
    if (g.slam) b.vy = Math.sqrt(2 * G * (1.5 + SLAM * g.slam)); // up toward the lamps, and off into the crowd
    const keep = g.slam ? 1.1 : 0.7;
    g.slam = 0;
    b.vx *= keep;
    b.vz *= keep;
  }
}

// A high ball that comes back tight to your net: triangle sends the nearest man of the front row up to hit it, anything else passes it.
export const chance = (g) => !g.auto[0] && g.plan?.team === 0 && g.time < g.plan.chance && g.plan.player.plant !== g.plan;
function takeChance(g) {
  const { plan, control } = g;
  assign(g, true);
  if (g.plan?.over) return true;
  Object.assign(g, { plan, control }); // nobody is near enough any more
  return false;
}

export function step(g, dt, inp = NO_INPUT) {
  g.time += dt;
  if (inp.press === 'tri' && g.state === 'rally' && chance(g) && takeChance(g)) inp = { ...inp, press: null };
  if (PICK[inp.press] && g.state === 'rally' && g.plan?.team === 1 && !g.auto[0] && g.control < 3) pickBlocker(g, PICK[inp.press]);
  const own = g.state === 'rally' && g.plan?.team === 0 ? g.plan.kind : '';
  if (PICK[inp.press] && (own === 'pass' || own === 'set') && !g.auto[0]) {
    if (g.picked?.way === -PICK[inp.press] && g.time - g.picked.t < TOGETHER) { // both: the first one was not meant alone
      if (g.picked.way < 0) g.cross[0] = null;
      else {
        g.earlyBehind = false;
        if (g.behind[0]?.at >= g.picked.t) g.behind[0] = null; // called before that, he still runs
      }
      g.picked = null;
      inp = { ...inp, press: 'quick' };
    } else g.picked = { way: PICK[inp.press], t: g.time };
  }
  if (inp.press === 'cross') { // the player on 4 comes in between him and the middle
    if ((own === 'pass' || own === 'set') && !g.auto[0]) {
      const [man] = g.players;
      if (man !== g.plan.player && (own === 'pass' || canCut(g, man))) {
        g.cross[0] = g.cross[0] === man ? null : man;
        g.called[0] = g.cross[0] ? 'cross' : g.rush[0] ? 'mid' : g.behind[0] ? 'behind' : null;
        g.events.push({ type: 'cross', team: 0, idx: man.idx, on: !!g.cross[0] });
      }
    }
  } else if (inp.press === 'behind') { // R2, the piston: the middle jumps, and the player on 2 comes from right behind him to hit after him
    if ((own === 'pass' || own === 'set') && !g.auto[0]) {
      const man = g.players[2];
      if (man.role !== 'S' && man !== g.plan.player && (own === 'pass' || canCut(g, man))) {
        g.cross[0] = man;
        g.events.push({ type: 'cross', team: 0, idx: 2, on: true });
      } else inp = { ...inp, press: 'bait' }; // nobody to come round: it is still for that side
    }
  } else if (inp.press && inp.press !== 'bait' && inp.press !== 'quick') g.held = { button: inp.press, t: g.time };
  if (inp.release && g.held?.button === inp.release) {
    g.held = null;
  }
  if (g.state === 'serve') {
    serving(g, dt, inp);
    return;
  }
  if (g.state === 'over') {
    g.timer -= dt; // the page starts the next match
    return;
  }
  for (const p of g.players) updatePlayer(g, p, dt, inp);
  makeRoom(g, dt);
  moveBall(g, dt);
  if (g.state === 'point') {
    if (inp.press && g.timer < POINT - 0.8) g.timer = Math.min(g.timer, CUT);
    if ((g.timer -= dt) <= 0) nextPoint(g);
  }
}

// Sets go to 25, a third one to 15, always two clear. Two sets win the match.
export const setTarget = (g) => (g.sets[0] + g.sets[1] === 2 ? 15 : 25);
export const winsSet = (g, t, extra = 0) => g.score[t] + extra >= setTarget(g) && g.score[t] + extra - g.score[1 - t] >= 2;

// What the next rally can decide for team t: '', 'set' or 'match'.
export const pointFor = (g, t) => (winsSet(g, t, 1) ? (g.sets[t] === 1 ? 'match' : 'set') : '');

function nextPoint(g) {
  const w = [0, 1].find((t) => winsSet(g, t));
  if (w !== undefined) {
    g.sets[w]++;
    g.events.push({ type: 'set', winner: w, score: [...g.score] });
    if (g.sets[w] === 2) {
      g.state = 'over';
      g.timer = 4;
      g.plan = null;
      g.events.push({ type: 'match', winner: w });
      return;
    }
    g.score = [0, 0];
    g.server = g.lastServer = (g.first + g.sets[0] + g.sets[1]) % 2;
  }
  startServe(g, true);
}
