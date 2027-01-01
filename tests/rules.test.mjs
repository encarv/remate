// Run with: node tests/rules.test.mjs
import assert from 'node:assert/strict';
import { verdict, blockPlace, chance, createGame, step, launchArc, assign, serverOf, setterOf, formation, shotTarget, isOut, startOf, serveFirst, serveHead, serveTarget, JUMP_LEAD } from '../src/sim.js';

const H = 1 / 120;
// The page starts the next match, so a check that plays past the end of one does it too.
const onward = (g) => { if (g.state === 'over') Object.assign(g, createGame({ auto: g.auto, seed: g.won[0] + g.won[1] }), { won: g.won, time: g.time }); };

// 1. Two computer teams play 200 points without the simulation breaking.
{
  const g = createGame({ auto: [true, true], seed: 7 });
  let touches = 0, steps = 0;
  while (g.won[0] + g.won[1] < 200) {
    step(g, H);
    onward(g);
    assert.ok(Number.isFinite(g.ball.x + g.ball.y + g.ball.z), 'ball position is a number');
    assert.ok(++steps < 5e6, 'a point never ends');
    for (const e of g.events.splice(0)) if (e.type === 'touch') touches++;
  }
  console.log(`computer v computer: ${g.won[0]}-${g.won[1]}, ${(touches / 200).toFixed(1)} touches per point`);
  assert.ok(g.won[0] > 20 && g.won[1] > 20, 'both teams score');
  assert.ok(touches / 200 > 3, 'rallies have several touches');
}

// Hold `button` for `held` seconds and let go `off` seconds from the ideal moment, standing on the marker.
function play(g, { off = -0.1, held = 0.8, button = 'x', mx = 0, mz = 0, away = 0, back = 3, release = off }) {
  let down = false, up = false, target = null;
  for (let i = 0; i < 2000; i++) {
    const inp = { mx: down ? mx : 0, mz: down ? mz : 0, press: null, release: null };
    const plan = g.plan;
    if (plan && plan.team === 0 && !up) {
      if (target !== plan) { target = plan; plan.player.x = plan.x + away; plan.player.z = plan.z + (plan.kind === 'attack' ? back : 0); }
      if (plan.kind === 'attack') { // one tap, `release` seconds from the ball
        inp.mx = mx; inp.mz = mz;
        if (release !== null && g.time >= plan.at + release) { inp.press = button; up = true; }
      } else if (!down && g.time >= plan.at + off - held) { inp.press = button; down = true; }
      else if (down && release !== null && g.time >= plan.at + release) { inp.release = button; up = true; }
    }
    step(g, H, inp);
    for (const e of g.events.splice(0)) {
      if (e.type === 'touch' && e.team === 0) return e;
      if (e.type === 'whiff' && e.team === 0) return { q: 0, speed: 0, missed: e.why };
      if (e.type === 'point') return { q: 0, speed: 0, missed: 'dropped' };
    }
  }
  return { q: 0, speed: 0, missed: 'nothing happened' };
}

// 2. A human spike off a set to the left hitter, who jumps on their own while the button is held.
function spike(opts) {
  const g = createGame({ auto: [false, true], seed: 3 });
  const setter = g.players[5], b = g.ball;
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: setter, touches: 2, hitter: g.players[0] });
  Object.assign(b, { x: 1.2, y: 2.1, z: 1.1 });
  launchArc(b, -3.3, 3.15, 1.0, 5.2);
  assign(g);
  assert.equal(g.plan.kind, 'attack');
  return play(g, { held: 1.15, ...opts });
}
const good = spike({}), under = spike({ back: 0.4 }), farBack = spike({ back: 4.3 }), wayBack = spike({ back: 5.4 });
const early = spike({ release: -0.3 }), late = spike({ release: 0.1 }), never = spike({ release: null }), onGround = spike({ release: -0.7 });
console.log('spike by where he starts:', Object.entries({ good, under, farBack, wayBack }).map(([k, e]) => `${k} ${e.zone} ${Math.round(e.speed * 3.6)} km/h`).join(', '));
assert.ok(good.zone === 'green' && good.kind === 'spike' && good.speed > 18, 'from the band it is a hard spike');
assert.ok([under, farBack, wayBack].every((e) => e.zone === 'green' && e.speed > good.speed * 0.95), 'he finds his run-up by himself, the timing is all there is to do');
{ // your block: R1 takes the wing, one on one, R1 again calls the middle, and nobody jumps before you do
  const g = createGame({ auto: [false, true], seed: 3 }), none = { mx: 0, mz: 0, press: null, release: null };
  Object.assign(g, { state: 'rally', lastTeam: 1, lastPlayer: g.players[11], touches: 2, hitter: g.players[6], control: 1 });
  Object.assign(g.ball, { x: -1.2, y: 2.1, z: -1.1 });
  launchArc(g.ball, 3.3, 3.15, -1, 5.2);
  assign(g);
  const held = () => [g.control, g.block.men.map((m) => m.p.idx).join('')].join(':'), { at } = g.plan;
  assert.equal(held(), '1:12', 'the middle is yours, and the wing on their hitter keeps his place');
  step(g, H, { ...none, press: 'bait' });
  assert.equal(held(), '2:2', 'R1: the wing, one on one');
  step(g, H, { ...none, press: 'bait' });
  assert.equal(held(), '2:21', 'R1 again: the middle comes');
  while (g.time < at - 0.3) { step(g, H, none); assert.ok(g.players.slice(0, 3).every((p) => !p.air), 'nobody jumps on his own'); }
  step(g, H, { ...none, press: 'x' });
  assert.deepEqual(g.players.slice(0, 3).map((p) => p.air), [false, true, true], 'the two of them go up together');
  step(g, H, { ...none, press: 'cross' });
  assert.equal(g.control, 2, 'in the air it is too late to change');
}
{ // L1 and R1 together: all three in the middle, who go up with you
  for (const [wait, expect] of [[3, '1:102'], [60, '1:1']]) {
    const g = createGame({ auto: [false, true], seed: 3 }), none = { mx: 0, mz: 0, press: null, release: null };
    Object.assign(g, { state: 'rally', lastTeam: 1, lastPlayer: g.players[11], touches: 2, hitter: g.players[7], control: 1 });
    Object.assign(g.ball, { x: -1.2, y: 2.1, z: -1.1 });
    launchArc(g.ball, 0.3, 3.15, -1, 5.2);
    assign(g);
    const { at } = g.plan;
    step(g, H, { ...none, press: 'cross' });
    for (let i = 0; i < wait; i++) step(g, H, none);
    step(g, H, { ...none, press: 'bait' });
    assert.equal([g.control, g.block.men.map((m) => m.p.idx).join('')].join(':'), expect, `${wait} steps apart`);
    while (g.time < at - 0.3) step(g, H, none);
    step(g, H, { ...none, press: 'x' });
    assert.equal(g.players.slice(0, 3).filter((p) => p.air).length, wait === 3 ? 3 : 1);
  }
}
{ // a tip on time falls often enough to be worth it, less when he tips every time, and hardly ever off time
  const falls = (off, before, N = 120) => {
    let n = 0;
    for (let seed = 1; seed <= N; seed++) {
      const g = createGame({ auto: [false, true], seed });
      Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0], tips: [before, 0] });
      Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
      launchArc(g.ball, -3.3, 3.15, 1, 5.2);
      assign(g);
      const { at } = g.plan;
      for (let i = 0, over = false, pressed = false; i < 900 && !over; i++) {
        const press = !pressed && g.time >= at + off;
        pressed ||= press;
        step(g, H, { mx: [0, 0.8, -0.8][seed % 3], mz: [0, 1][seed % 2], press: press ? 'tri' : null, release: null });
        for (const e of g.events.splice(0)) { over ||= e.type === 'point' || (e.type === 'touch' && e.team === 1); if (e.type === 'point' && e.winner === 0) n++; }
      }
    }
    return n / N;
  };
  const [fresh, again, early] = [falls(-0.08, 0), falls(-0.08, 3), falls(-0.35, 0)];
  console.log(`a tip falls: on time ${fresh.toFixed(2)}, the fourth in a row ${again.toFixed(2)}, early ${early.toFixed(2)}`);
  assert.ok(fresh > 0.3 && fresh < 0.7 && again < fresh - 0.15 && early < 0.1);
}
{ // without your jump there is no block at all
  for (const picks of [[], ['bait'], ['bait', 'bait']]) {
    const g = createGame({ auto: [false, true], seed: 5 });
    Object.assign(g, { state: 'rally', lastTeam: 1, lastPlayer: g.players[11], touches: 2, hitter: g.players[6], control: 1 });
    Object.assign(g.ball, { x: -1.2, y: 2.1, z: -1.1 });
    launchArc(g.ball, 3.3, 3.15, -1, 5.2);
    assign(g);
    const { at } = g.plan;
    for (let i = 0; g.time < at + 0.2; i++) { step(g, H, { mx: 0, mz: 0, press: picks[i] ?? null, release: null }); assert.ok(g.players.slice(0, 3).every((p) => !p.blocking), `${picks}`); }
  }
}
{ // their block, still up from your own attack, is not yours to change
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0] });
  Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
  launchArc(g.ball, -3.3, 3.15, 1, 5.2);
  assign(g);
  const { men } = g.block;
  Object.assign(g, { control: 1, plan: { ...g.plan, team: 1, player: g.players[9], kind: 'pass', at: g.time + 1 } });
  step(g, H, { mx: 0, mz: 0, press: 'bait', release: null });
  assert.ok(g.control === 2 && g.block.men === men);
}
{ // a high ball that comes back tight to the net is hit at once, by you or by them, and never a serve
  const back = (z, live = true, x = 0.5) => {
    const g = createGame({ auto: [false, true], seed: 3 });
    Object.assign(g, { state: 'rally', lastTeam: z > 0 ? 1 : 0, lastPlayer: null, touches: 1, live });
    Object.assign(g.ball, { x: 0, y: 1, z: -z * 4 });
    launchArc(g.ball, x, 3.15, z, 6);
    assign(g);
    return g;
  };
  assert.ok(back(-1).plan.kind === 'attack' && back(-1).plan.player.idx < 3, 'they hit it at once');
  const none = { mx: 0, mz: 0, press: null, release: null }, press = (button, wait = 0) => { const g = back(1); for (let i = 0; i < wait; i++) step(g, H, none); step(g, H, { ...none, press: button }); return g; };
  assert.ok(back(1).plan.kind === 'pass' && chance(back(1)), 'yours is a pass, with the choice');
  assert.ok(press('tri').plan.kind === 'attack' && press('tri').plan.player.idx < 3 && press('x').plan.kind === 'pass' && press('sq').plan.kind === 'pass', 'triangle hits it, the others pass it');
  { const late = press('tri', Math.round((back(1).plan.chance - back(1).time) / H) + 3); assert.ok(late.plan.kind === 'pass' && !chance(late), 'too late to go up, it is passed'); }
  assert.equal(back(1, false).plan.kind, 'pass', 'a serve is passed');
  assert.equal(back(3.5).plan.kind, 'pass', 'a deep one too');
  const g = press('tri'), at = g.plan.at;
  let hit = null;
  for (let i = 0; i < 400 && !hit; i++) { step(g, H, { mx: 0, mz: 0, release: null, press: g.time > at - 0.08 && g.plan?.player.run?.released === undefined ? 'x' : null }); hit = g.events.splice(0).find((e) => e.type === 'touch'); }
  assert.ok(hit?.kind === 'spike' && hit.pure && hit.speed > 24, `one tap puts it away: ${hit?.kind} ${hit?.speed}`);
}
assert.deepEqual([-0.4, -0.2, -0.05, 0.1].map((t) => verdict(Math.max(0, Math.min(1, t < 0 ? (t + 0.45) / 0.28 : 1 - t / 0.18)))), ['red', 'yellow', 'green', 'red'], 'too early, early, right on time, late');
{ // timing is what wins the point: right on time a hit scores far more often than half a beat early
  const scores = (off, N = 150) => {
    let n = 0;
    for (let seed = 1; seed <= N; seed++) {
      const g = createGame({ auto: [false, true], seed });
      Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0] });
      Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
      launchArc(g.ball, -3.3, 3.15, 1, 5.2);
      assign(g);
      const { at } = g.plan;
      for (let i = 0, back = false, pressed = false; i < 900 && g.state === 'rally' && !back; i++) {
        const press = !pressed && g.time >= at + off;
        pressed ||= press;
        step(g, H, { mx: seed % 2 ? 0.5 : -0.5, mz: 0, press: press ? 'x' : null, release: null });
        for (const e of g.events.splice(0)) { back ||= e.type === 'touch' && e.team === 1; if (e.type === 'point' && e.winner === 0) n++; }
      }
    }
    return n / N;
  };
  const [on, off] = [scores(-0.08), scores(-0.35)];
  console.log(`a hit scores straight away: on time ${on.toFixed(2)}, early ${off.toFixed(2)}`);
  assert.ok(on > off * 2 && on < 0.75);
}
{ // left alone he gets ready, and a stick still held from the set does not drag him away
  const ready = (mx) => {
    const g = createGame({ auto: [false, true], seed: 3 }), p = g.players[0];
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: p });
    Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
    launchArc(g.ball, -3.3, 3.15, 1.0, 5.2);
    assign(g);
    Object.assign(p, { x: -2.6, z: 2.2 });
    while (g.plan.at - g.time > 0.85) step(g, H, { mx, mz: -mx, press: null, release: null });
    return startOf(g, p, g.plan).spot;
  };
  assert.deepEqual([ready(0), ready(1), ready(-1)], ['sweet', 'sweet', 'sweet']);
}
for (const shot of [early, late]) assert.ok(shot.kind === 'spike' && shot.speed < good.speed * 0.9, 'off time it is still his shot, with less in it');
for (const shot of [never, onGround]) assert.ok(shot.kind === 'tip' && shot.zone === 'yellow' && shot.speed < good.speed * 0.6, 'no press in the air is a weak push');
console.log('spike by timing, km/h:', [-0.4, -0.3, -0.2, -0.1, 0, 0.05, 0.1, 0.15].map((t) => `${t} s ${Math.round(spike({ release: t }).speed * 3.6)}`).join(', '));
const placed = spike({ button: 'sq' });
assert.ok(placed.kind === 'placed' && placed.speed < good.speed, 'a placed shot is slower than a hard one');
assert.equal(spike({ button: 'tri' }).kind, 'tip');

{ // the target on screen is where the ball goes, also when the stick springs back just before the hit
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0] });
  Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
  launchArc(g.ball, -3.3, 3.15, 1, 5.2);
  assign(g);
  const { player: p, at } = g.plan;
  Object.assign(p, { x: -3.3, z: 4 });
  let shown = null, hit = null;
  for (let i = 0; i < 400 && !hit; i++) {
    const left = at - g.time;
    step(g, H, { mx: left > 0.1 ? -1 : 1, mz: 0, release: null, press: left <= 0.1 && p.run?.released === undefined ? 'x' : null });
    hit = g.events.splice(0).find((e) => e.type === 'touch');
    if (!hit) shown = shotTarget(g, p, 'spike', p.aim);
  }
  const b = g.ball, T = (b.vy + Math.sqrt(b.vy ** 2 + 19.62 * (b.y - 0.105))) / 9.81;
  assert.ok(hit.zone === 'green' && shown.x < -3.8 && Math.abs(b.x + b.vx * T - shown.x) < 0.3, `shown at ${shown.x.toFixed(1)}, landed at ${(b.x + b.vx * T).toFixed(1)}`);
}

{ // line or cross is decided late: the arrow follows the stick and the ball follows the arrow
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0] });
  Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
  launchArc(g.ball, -3.3, 3.15, 1, 5.2);
  assign(g);
  const { player: p, at } = g.plan;
  Object.assign(p, { x: -3.3, z: 4 });
  let hit = null;
  for (let i = 0; i < 400 && !hit; i++) {
    const left = at - g.time;
    step(g, H, { mx: left > 0.25 ? 1 : -1, mz: 0, press: left <= 0.08 && p.run?.released === undefined ? 'x' : null, release: null });
    hit = g.events.splice(0).find((e) => e.type === 'touch');
  }
  const b = g.ball, T = (b.vy + Math.sqrt(b.vy ** 2 + 19.62 * (b.y - 0.105))) / 9.81;
  assert.ok(hit.zone === 'green' && b.x + b.vx * T < -3.7, `from cross to line in the last quarter of a second: ${(b.x + b.vx * T).toFixed(1)}`);
}

{ // the button of the press is the shot: ✕ hard, △ a tip, □ a placed ball. And the closer to the net the steeper it can go
  const hit = ({ z = 1, mz = 0, button = 'x' }) => {
    const g = createGame({ auto: [false, true], seed: 3 });
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0] });
    Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
    launchArc(g.ball, -3.3, 3.15, z, 5.2);
    assign(g);
    const { player: p, at } = g.plan;
    Object.assign(p, { x: -3.3, z: z + 3 });
    let e = null;
    for (let i = 0; i < 400 && !e; i++) {
      const left = at - g.time, inp = { mx: 1, mz, press: left <= 0.05 && p.run?.released === undefined ? button : null, release: null };
      step(g, H, inp);
      e = g.events.splice(0).find((o) => o.type === 'touch');
    }
    const b = g.ball, T = (b.vy + Math.sqrt(b.vy ** 2 + 19.62 * (b.y - 0.105))) / 9.81;
    return { kind: e.kind, zone: e.zone, deep: -(b.z + b.vz * T), kmh: e.speed * 3.6 };
  };
  const [tip, placed] = [hit({ button: 'tri' }), hit({ button: 'sq' })];
  assert.ok(tip.kind === 'tip' && tip.zone === 'green' && placed.kind === 'placed' && placed.zone === 'green');
  const steep = [0.6, 1, 1.4, 2.75].map((z) => hit({ z, mz: 1 }));
  console.log('shortest hard spike by distance of the set from the net:', steep.map((s, i) => `${[0.6, 1, 1.4, 2.75][i]} m lands at ${s.deep.toFixed(1)} m, ${Math.round(s.kmh)} km/h`).join(', '));
  assert.ok(steep.every((s, i) => !i || s.deep > steep[i - 1].deep + 0.5), 'tight to the net opens the steep angles');
}

{ // the middle on a quick ball: R1, then triangle, then one press as he meets it
  const middle = () => {
    const g = createGame({ auto: [false, true], seed: 3 });
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[3], touches: 1, passQ: 1 });
    Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
    launchArc(g.ball, 1.2, 2.1, 1.1, 5);
    assign(g);
    const { plan } = g;
    Object.assign(plan.player, { x: plan.x, z: plan.z });
    let stage = 0, hit = null;
    for (let i = 0; i < 900 && !hit; i++) {
      const inp = { mx: 0, mz: 0, press: null, release: null };
      if (stage === 0 && plan.at - g.time <= 0.9) { inp.press = 'quick'; stage = 0.5; }
      else if (stage === 0.5) { inp.press = 'tri'; stage = 1; }
      else if (stage === 1 && g.plan?.kind === 'attack' && g.plan.at - g.time <= 0.05) { inp.press = 'x'; stage = 2; }
      step(g, H, inp);
      hit = g.events.splice(0).find((e) => e.type === 'touch' && ['spike', 'placed', 'tip', 'free'].includes(e.kind));
    }
    return hit;
  };
  { const e = middle(); assert.ok(e.kind === 'spike' && e.idx === 1 && e.speed > 18, `the middle hits it hard: ${e.kind} ${e.speed}`); }
}

{ // a sharp angle can fail, in the net or out, more often the harder it is hit, and a deep one does not
  const fails = (mx, mz, let_go, N = 150) => {
    let n = 0;
    for (let seed = 1; seed <= N; seed++) {
      const g = createGame({ auto: [false, true], seed });
      Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0] });
      Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
      launchArc(g.ball, -3.3, 3.15, 1, 5.2);
      assign(g);
      const { player: p, at } = g.plan;
      Object.assign(p, { x: -3.3, z: 4 });
      for (let i = 0, hit = false; i < 600; i++) {
        const left = at - g.time;
        step(g, H, { mx, mz, press: left <= let_go && p.air && p.run?.released === undefined ? 'x' : null, release: null });
        const seen = g.events.splice(0);
        hit ||= seen.some((e) => e.type === 'touch');
        if (hit && seen.some((e) => e.type === 'net' || (e.type === 'point' && !e.inside))) { n++; break; }
        if (hit && seen.some((e) => e.type === 'block' || (e.type === 'touch' && e.team === 1) || e.type === 'point')) break;
      }
    }
    return n / N;
  };
  const [soft, full, deep] = [fails(0.7, 0.7, 0.3), fails(0.7, 0.7, 0.06), fails(0.7, -0.7, 0.06)];
  console.log(`a sharp cross fails: soft ${soft.toFixed(2)}, full power ${full.toFixed(2)}, a deep one ${deep.toFixed(2)}`);
  assert.ok(full > 0.15 && full < 0.45 && soft < full / 2 && deep < 0.03);
}

// 3. A human receive.
function receive(opts) {
  const g = createGame({ auto: [false, true], seed: 5 });
  g.server = 1; g.lastTeam = 1; g.serveType = 'x';
  return play(g, opts);
}
const onTime = receive({}), noRelease = receive({ off: 3, held: 3.7 }), quickRelease = receive({ off: -0.5, held: 0.3 }), tap = receive({ held: 0.05 });
console.log('receive q: set early', onTime.q.toFixed(2), ' button still down', noRelease.q.toFixed(2), ' let go long before', quickRelease.q.toFixed(2), ' pressed at the last moment', tap.q.toFixed(2));
assert.ok([onTime, noRelease, quickRelease].every((e) => e.q > 0.95), 'being there early is perfect, and the release does not count');
assert.ok(tap.q < 0.8 && tap.why === 'Set your feet earlier', 'pressing late is a worse pass');

// 4. The stick picks the hitter on a set, and aiming does not pull the setter off the ball.
for (const [mx, x] of [[-1, -3.3], [0, -0.3], [1, 3.3]]) {
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1 });
  Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
  launchArc(g.ball, 1.2, 2.1, 1.1, 5);
  assign(g);
  const e = play(g, { mx, button: 'sq' });
  assert.equal(e.kind, 'set');
  assert.ok(e.q > 0.95 && Math.abs(g.plan.x - x) < 0.3, `stick ${mx} sets to x ${x}`);
}

{ // a tap is enough: the hitter stays picked after the stick is let go, and the last tap wins
  const setTo = (stick) => { // stick(seconds before the ball) gives the direction held then
    const g = createGame({ auto: [false, true], seed: 3 });
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1, passQ: 1 });
    Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
    launchArc(g.ball, 1.2, 2.1, 1.1, 5);
    assign(g);
    const { plan } = g;
    Object.assign(plan.player, { x: plan.x, z: plan.z });
    for (let i = 0, down = false; i < 900; i++) {
      const left = plan.at - g.time, [mx, mz] = stick(left);
      step(g, H, { mx, mz, press: !down && left <= 0.9 ? 'sq' : null, release: null });
      down ||= left <= 0.9;
      if (g.events.splice(0).some((e) => e.kind === 'set')) return g.plan.player.idx;
    }
  };
  const tap = (x, z, at) => (left) => (left < at && left > at - 0.1 ? [x, z] : [0, 0]);
  assert.deepEqual([setTo(tap(-1, 0, 0.7)), setTo(tap(1, 0, 0.7)), setTo(tap(0, 1, 0.7)), setTo(() => [0, 0])], [0, 2, 4, 1], 'left, right, pipe, and nobody named is the middle');
  assert.equal(setTo((left) => (left > 0.6 ? tap(-1, 0, 0.8)(left) : tap(1, 0, 0.4)(left))), 2, 'the last tap wins');
  assert.equal(setTo((left) => (left > 0.8 && left < 1.25 ? [-1, 0] : [0, 0])), 1, 'the stick that ran him to the ball does not choose');
}

{ // R1 sends the middle, who hits it if nobody else is named. The bait and the ball for somebody else are two presses, in any order
  const run = (presses, tapAt = 0, dir = [0, 0]) => {
    const g = createGame({ auto: [false, true], seed: 3 });
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1, passQ: 1 });
    Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
    launchArc(g.ball, 1.2, 2.1, 1.1, 5);
    assign(g);
    const { plan } = g, todo = [...presses];
    Object.assign(plan.player, { x: plan.x, z: plan.z });
    let bait = false;
    for (let i = 0; i < 900; i++) {
      const left = plan.at - g.time, tapping = left < tapAt && left > tapAt - 0.1, press = todo.length && left <= todo[0][1] ? todo.shift()[0] : null;
      step(g, H, { mx: tapping ? dir[0] : 0, mz: tapping ? dir[1] : 0, press, release: null });
      const seen = g.events.splice(0);
      bait ||= seen.some((e) => e.type === 'rush');
      if (seen.some((e) => e.kind === 'set')) return { bait, to: g.plan.player.idx, quick: !!g.plan.quick, wait: +(g.plan.at - g.time).toFixed(1), x: g.plan.x, z: g.plan.z };
    }
  };
  const alone = run([['quick', 0.9]]), twice = run([['quick', 0.9], ['quick', 0.6]]), plain = run([['sq', 0.9]], 0.6, [-1, 0]);
  const fast = run([['quick', 0.9], ['tri', 0.7]], 0.6, [-1, 0]), other = run([['tri', 0.9], ['quick', 0.7]], 0.6, [-1, 0]), late = run([['quick', 0.3]]);
  const short = run([['quick', 0.9], ['tri', 0.6]]), medium = run([['quick', 0.9], ['sq', 0.6]]), behind = run([['quick', 0.9], ['sq', 0.6]], 0.4, [0, 1]);
  assert.ok(alone.bait && alone.to === 1 && alone.quick, 'R1 on its own: the middle runs in and hits the quick ball');
  assert.ok(short.bait && short.to === 1 && short.quick, 'R1 and a short set: it was never a fake');
  assert.ok(twice.bait && twice.to === 4 && behind.bait && behind.to === 4, 'R1 twice, or R1, a medium set and back: the middle is the bait for the pipe');
  const together = run([['quick', 0.9], ['sq', 0.6]], 0.65, [0, 1]);
  assert.equal(together.to, 4, 'back pushed with the button and let go is still the pipe');
  assert.ok(medium.bait && medium.to === 2, 'R1 and a medium set: the player on 2');
  assert.ok(!plain.bait && plain.to === 0, 'square alone sends nobody in');
  assert.ok(fast.bait && fast.to === 0 && other.bait && other.to === 0 && fast.wait === other.wait && fast.wait < plain.wait - 0.2, 'R1 then triangle, or the other way round: a quick ball to 4 behind the bait');
  assert.ok(!late.bait && !late.quick, 'too late, and he is not there');
  { const e = run([['bait', 0.3]]); assert.ok(e.to === 2 && !e.quick, `R1 too late to run behind the setter is still for 2: ${JSON.stringify(e)}`); }
  { const e = run([['behind', 0.8]]); assert.ok(e.bait && e.to === 2 && !e.quick && e.wait < 1.3, `R2, the piston: the middle jumps and 2 hits after him: ${JSON.stringify(e)}`); assert.ok(Math.abs(e.x + 0.3) < 0.25 && e.z > 1.5 && e.z < 2.4, `straight behind the middle, in front of the line: ${e.x.toFixed(2)} ${e.z.toFixed(2)}`); }
  { const e = run([['behind', 0.8]], 0.4, [-1, 0]); assert.ok(e.bait && e.to === 0, `R2 and the stick to 4: both are fakes: ${JSON.stringify(e)}`); }
  // The middle called, and then only the stick: it names somebody else, and does not walk the setter off the ball.
  for (const [dir, to] of [[[-1, 0], 0], [[1, 0], 2], [[0, 1], 4]]) { const e = run([['quick', 0.9]], 0.5, dir); assert.ok(e.bait && e.to === to, `both, then ${dir}: ${JSON.stringify(e)}`); }
  { // called as the pass leaves, with the setter still three metres away: he runs there by himself, sets on his feet, and the middle is in
    const g = createGame({ auto: [false, true], seed: 3 });
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1, passQ: 1 });
    Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
    launchArc(g.ball, 1.2, 2.1, 1.1, 5);
    assign(g);
    Object.assign(g.plan.player, { x: g.plan.x + 1.5, z: g.plan.z + 2.6 });
    const seen = [];
    let q = 0;
    for (let i = 0; i < 900 && !q; i++) {
      step(g, H, { mx: 0, mz: 0, press: i === 1 ? 'quick' : i === 20 ? 'tri' : null, release: null });
      for (const e of g.events.splice(0)) { seen.push(e.type); if (e.kind === 'set') q = e.q; }
    }
    assert.ok(q > 0.95 && !seen.includes('dive') && seen.includes('rush') && g.plan.quick, `called at the reception: ${q.toFixed(2)} ${seen}`);
  }
}

{ // the bait leaves the setter to you: he goes where the stick says, and sets from there
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1, passQ: 1 });
  Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
  launchArc(g.ball, 1.2, 2.1, 1.1, 5);
  assign(g);
  const { plan } = g, S = plan.player;
  Object.assign(S, { x: plan.x - 2, z: plan.z });
  let set = null, moved = 0;
  for (let i = 0; i < 900 && !set; i++) {
    step(g, H, { mx: S.x < plan.x - 0.1 ? 1 : 0, mz: 0, press: i === 1 ? 'quick' : null, release: null });
    if (i === 40) moved = S.x - (plan.x - 2);
    set = g.events.splice(0).find((e) => e.kind === 'set');
  }
  assert.ok(moved > 0.8 && set?.q > 0.9 && g.plan.quick && g.plan.player.idx === 1, `he is moved after the bait (${moved.toFixed(1)} m) and the stick that moved him names nobody`);
}

{ // R1 while the ball is still on its way to the receiver counts: the middle goes as the pass leaves
  const g = createGame({ auto: [false, true], seed: 5 });
  g.server = 1; g.lastTeam = 1; g.serveType = 'x';
  let baited = false, placed = null, pressed = false, called = false;
  for (let i = 0; i < 2400 && !baited && g.state !== 'point'; i++) {
    const { plan } = g, inp = { mx: 0, mz: 0, press: null, release: null };
    if (plan?.team === 0 && plan.kind === 'pass') {
      if (placed !== plan) { placed = plan; plan.player.x = plan.x; plan.player.z = plan.z; }
      if (!pressed && plan.at - g.time < 0.7) { inp.press = 'x'; pressed = true; } else if (pressed && !called) { inp.press = 'quick'; called = true; }
    }
    step(g, H, inp);
    baited = g.events.splice(0).some((e) => e.type === 'rush');
  }
  assert.ok(called && baited && g.plan.kind === 'set', 'the bait can be called before the pass is played');
}

// 5. The better prepared, the closer the pass lands to the setter.
function passMiss(held) {
  let sum = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const g = createGame({ auto: [false, true], seed });
    g.server = 1; g.lastTeam = 1; g.serveType = 'x';
    play(g, { held, mx: 1 });
    sum += g.plan ? Math.hypot(g.plan.x - 1.2, g.plan.z - 1.1) : 3;
  }
  return sum / 40;
}
const [ready, rushed] = [passMiss(0.8), passMiss(0.12)];
console.log('pass lands from the setter: set early', ready.toFixed(1), 'm, rushed', rushed.toFixed(1), 'm');
assert.ok(ready < 0.4 && rushed > ready + 0.3);

// 6. The button picks the set: square normal, triangle quick. Circle is high. The stick at the net plays the ball over instead.
function setWith(button, stick = { mx: -1 }) {
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1 });
  Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
  launchArc(g.ball, 1.2, 2.1, 1.1, 5);
  assign(g);
  const e = play(g, { button, ...stick });
  return { g, e, wait: g.plan && g.plan.at - g.time };
}
const [normal, quick, high] = ['sq', 'tri', 'o'].map((b) => setWith(b)), dump = setWith('sq', { mz: -1 });
console.log('time to the hit: quick', quick.wait.toFixed(2), ' normal', normal.wait.toFixed(2), ' high', high.wait.toFixed(2));
for (const s of [normal, quick, high]) {
  assert.equal(s.e.kind, 'set');
  assert.ok(s.g.plan.kind === 'attack' && Math.abs(s.g.plan.x + 3.3) < 0.3, 'every set type gives the left hitter an attack');
}
assert.ok(quick.wait < normal.wait - 0.2, 'triangle is the quick one');
assert.ok(high.wait > normal.wait + 0.2, 'circle is the high one');
assert.equal(dump.e.kind, 'dump');
for (let i = 0; i < 400 && dump.g.ball.z > 0; i++) step(dump.g, H);
assert.ok(dump.g.ball.z < 0 && dump.g.ball.y > 2.43, 'a dump clears the net');

// 6b. On two: after a perfect pass a front-row setter jumps, and the stick at the net makes him attack it.
function onTwo(front, good, from = 1) { // `from` is how long before the ball the stick goes to the net
  const g = createGame({ auto: [false, true], seed: 3 });
  if (front) { for (let i = 0; i < 3; i++) g.order[0].push(g.order[0].shift()); g.server = 1; g.lastServer = undefined; g.state = 'point'; g.timer = 0; step(g, H); g.events.splice(0); }
  Object.assign(g, { state: 'rally', toss: null, lastTeam: 0, lastPlayer: g.players[4], touches: 1, good });
  Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
  launchArc(g.ball, 1.2, 2.1, 1.1, 5);
  assign(g);
  const { plan } = g, me = plan.player;
  me.x = plan.x; me.z = plan.z;
  let up = 0, e = null, down = false;
  for (let i = 0; i < 400 && !e; i++) {
    const inp = { mx: 0, mz: down && plan.at - g.time < from ? -1 : 0, press: null, release: null };
    if (!down && g.time >= plan.at - 0.6) { inp.press = 'sq'; down = true; } else if (g.time >= plan.at - 0.1) inp.release = 'sq';
    step(g, H, inp);
    up = Math.max(up, me.y);
    e = g.events.splice(0).find((x) => x.type === 'touch');
  }
  const lost = g.state === 'point' && g.won[1] === 1;
  for (let i = 0; i < 300 && g.ball.z > 0; i++) step(g, H);
  return { lost, kind: e.kind, up, over: g.ball.z < 0 && g.ball.y > 2.43, speed: e.speed, role: me.role };
}
const [two, soft, backRow] = [onTwo(true, true), onTwo(true, false), onTwo(false, true, 0.2)];
assert.ok(two.role === 'S' && two.kind === 'second' && two.up > 0.3 && two.over && two.speed > soft.speed * 1.3, 'he jumps and attacks it');
assert.ok(soft.kind === 'dump' && soft.up === 0 && soft.over, 'after an ordinary pass he stays down and drops it over');
assert.ok(backRow.kind === 'second' && backRow.up > 0.3 && backRow.lost, 'from the back row, once he is in the air, it is a fault');

{ // a drop called in time keeps a back-row setter on the floor, so it is no fault
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1, good: true, passQ: 1 });
  Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
  launchArc(g.ball, 1.2, 2.1, 1.1, 5);
  assign(g);
  const { plan } = g;
  assert.ok(plan.jump && plan.player.idx > 2);
  Object.assign(plan.player, { x: plan.x, z: plan.z });
  let hit = null;
  for (let i = 0; i < 400 && !hit; i++) {
    const left = plan.at - g.time;
    step(g, H, { mx: 0, mz: left < 0.6 && left > 0.5 ? -1 : 0, press: i === 1 ? 'sq' : null, release: null });
    hit = g.events.splice(0).find((e) => e.type === 'touch');
  }
  assert.ok(hit.kind === 'dump' && g.state === 'rally', `he drops it from the floor: ${hit.kind}, ${g.state}`);
}

// 6c. The plays: what the stick says when the setter lets go, with the middle already in the air.
function playCall({ mx = 0, mz = 0, early = 0.9, cut = false }) {
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[3], touches: 1 });
  Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
  launchArc(g.ball, 1.2, 2.1, 1.1, 5);
  assign(g);
  const { plan } = g, mid = g.players[1];
  plan.player.x = plan.x; plan.player.z = plan.z;
  let stage = 0, hitter = null, up = 0, hit = null, attack = null;
  for (let i = 0; i < 900 && !hit; i++) {
    const inp = { mx: 0, mz: 0, press: null, release: null }, w = plan.at - g.time;
    if (stage === 0 && w <= early) { inp.press = 'quick'; stage = cut ? 0.5 : 0.7; }
    else if (stage === 0.5) { inp.press = 'cross'; stage = 0.7; } // called after the middle, so it is for him
    else if (stage === 0.7) { inp.press = 'tri'; stage = 1; } // the bait, then the set
    else if (stage === 1) { inp.mx = mx; inp.mz = mz; if (w <= 0.1) { inp.release = 'x'; stage = 2; } }
    if (g.plan?.kind === 'attack') {
      attack ??= g.plan;
      hitter = attack.player;
      const a = attack.at - g.time;
      if (stage === 2 && a <= 0.05) { inp.press = 'x'; stage = 3; }
    }
    step(g, H, inp);
    if (hitter !== mid) up = Math.max(up, mid.y);
    hit = g.events.splice(0).find((e) => e.type === 'touch' && ['spike', 'placed', 'tip'].includes(e.kind));
  }
  return { idx: hitter?.idx, quick: attack?.quick, z: attack?.z, x: attack?.x, up, zone: hit?.zone };
}
const calls = { none: playCall({}), four: playCall({ mx: -1 }), two: playCall({ mx: 1 }), pipe: playCall({ mz: 1 }), cut: playCall({ cut: true }), late: playCall({ early: 0.3 }) };
assert.ok(calls.none.idx === 1 && calls.none.quick && calls.none.zone === 'green', 'no direction: the middle hits a quick ball by himself');
assert.ok(calls.four.idx === 0 && calls.two.idx === 2 && calls.pipe.idx === 4 && calls.pipe.z > 2.4, 'left is 4, right is 2, back is the pipe');
assert.ok(calls.cut.idx === 0 && Math.abs(calls.cut.x + 1.05) < 0.4 && calls.cut.z < 1.7, `L1 brings 4 in between: ${calls.cut.idx} at ${calls.cut.x}`);
for (const k of ['four', 'two', 'pipe', 'cut']) assert.ok(calls[k].up > 0.5 && calls[k].zone, `${k}: the middle jumps as the fake and the ball gets hit`);
assert.ok(calls.late.idx === 1 && !calls.late.quick, 'a setter who is late has no quick middle');

{ // The runners. L1 and R1 together: the middle, in the air as the setter touches the ball, hit 0.4 s later, and his if nobody else is named.
  // R1: the player on 2 right behind the setter. L1: 4 in between. The last one called gets it, and the others jump all the same.
  const run = (keys, dir = [0, 0], stick = null) => {
    const g = createGame({ auto: [false, true], seed: 3 }), none = { mx: 0, mz: 0, press: null, release: null };
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[3], touches: 1 });
    Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
    launchArc(g.ball, 1.2, 2.1, 1.1, 5);
    assign(g);
    const { plan } = g;
    Object.assign(plan.player, { x: plan.x, z: plan.z });
    while (plan.at - g.time > 1) step(g, H, none);
    for (const press of keys) { step(g, H, { ...none, press }); for (let i = 0; i < (press ? 4 : 40); i++) step(g, H, none); }
    let up = null, hit = null, set = 0;
    for (let i = 0; i < 500 && !hit; i++) {
      const at = g.plan?.kind === 'attack' ? g.plan.at : Infinity;
      step(g, H, { ...none, mx: stick && !up ? stick : 0, press: g.time > at - 0.06 && !g.plan.player.run?.released ? 'x' : null });
      for (const e of g.events.splice(0)) {
        if (e.kind === 'set') { up = g.players.slice(0, 3).map((p) => p.air); set = g.time; }
        else if (e.type === 'touch' && up) hit = { ...e, after: g.time - set };
      }
    }
    return { up, idx: hit?.idx, kind: hit?.kind, pure: hit?.pure, after: hit?.after };
  };
  const both = run(['cross', 'bait']), other = run(['bait', 'cross']), behind = run(['bait']), between = run(['cross']), fake = run(['bait', null, 'cross', 'bait']);
  for (const e of [both, other]) assert.ok(e.idx === 1 && e.up[1] && !e.up[0] && !e.up[2] && e.kind === 'spike' && e.pure && e.after < 0.45, `L1 and R1: ${JSON.stringify(e)}`);
  assert.ok(behind.idx === 2 && behind.up[2] && behind.kind === 'spike' && behind.after < 0.45, `R1: ${JSON.stringify(behind)}`);
  assert.ok(between.idx === 0 && !between.up[1], `L1: ${JSON.stringify(between)}`);
  assert.ok(fake.idx === 1 && fake.up[1] && fake.up[2], `R1, then both: 2 jumps as the fake: ${JSON.stringify(fake)}`);
}

// 6d. Who can be set: the pass opens the plays, and a man on the floor or still in the air from a block is not there in time.
function openAfter(passQ, change = () => {}) {
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[3], touches: 1, passQ });
  Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
  launchArc(g.ball, 1.2, 2.1, 1.1, 5);
  change(g.players, g);
  assign(g);
  return g;
}
const openPlays = (...a) => openAfter(...a).plan.open.join(' ');
assert.equal(openPlays(0.9), 'left right pipe mid', 'a good pass opens everything');
assert.equal(openPlays(0.6), 'left right pipe', 'an ordinary pass loses the middle');
assert.equal(openPlays(0.4), 'left right', 'a bad pass leaves the two sides');
const fell = (i) => (p, g) => { p[i].dive = { until: g.time + 1.3 }; }, blocked = (i) => (p) => Object.assign(p[i], { air: true, y: 0.3, vy: 1, z: 0.55 });
assert.equal(openPlays(0.9, fell(0)), 'right pipe mid', 'on the floor he cannot be set');
assert.equal(openPlays(0.9, blocked(1)), 'left right pipe', 'a middle still coming down from a block is late for the quick ball');
assert.equal(openPlays(0.4, (p, g) => { fell(0)(p, g); fell(2)(p, g); }).split(' ').length, 1, 'somebody can always be set');
assert.equal(openAfter(0.9, (p, g) => { g.cross[0] = p[2]; fell(2)(p, g); }).cross[0], null, 'a man on the floor cannot come round behind the middle');
assert.ok(openAfter(0.9, (p, g) => { g.cross[0] = p[2]; }).cross[0], 'a ready one can');
for (const mx of [0, 1]) { // the stick asks for the middle, who is not open: the ball goes to a man who is
  const g = openAfter(0.6), { plan } = g;
  plan.player.x = plan.x; plan.player.z = plan.z;
  let e = null;
  for (let i = 0; i < 900 && !e; i++) {
    step(g, H, { mx, mz: 0, press: i === 60 ? 'sq' : null, release: null });
    e = g.events.splice(0).find((v) => v.type === 'touch' && v.kind === 'set');
  }
  assert.equal(g.hitter?.idx, mx ? 2 : 0, 'the set goes to an open man');
  assert.ok(!g.rush[0], 'the middle does not run after an ordinary pass');
}

// 7. Pressed in time he goes on to the ball by himself and plays it on his feet. Pressed at the last moment it is where he stands that counts: in place it is
// good, a step short he stretches, further he dives, and too far he misses.
const LAST = { held: 0.2, release: null };
for (const [away, held] of [[1.5, 0.8], [2, 0.8], [2.5, 1.1], [3, 1.1]]) { const e = receive({ away, held }); assert.ok(!e.dive && !e.missed && e.q > 0.6, `${away} m away, pressed ${held} s before: ${e.missed ?? e.q}${e.dive ? ', in a dive' : ''}`); }
const inPlace = receive({ away: 0.6, ...LAST }), saved = receive({ away: 2.3, ...LAST }), farSave = receive({ away: 2.7, ...LAST });
console.log('receive q: 0.6 m away', inPlace.q.toFixed(2), ' 2.3 m', saved.q?.toFixed(2), saved.missed ?? 'dive', ' 2.7 m', farSave.q?.toFixed(2));
{ // further from the ball is never a better pass, across every change of position up to the longest dive
  const row = Array.from({ length: 28 }, (_, i) => receive({ away: i / 10 + 0.05, ...LAST }).q), at = row.findIndex((q, i) => i && q > row[i - 1] + 1e-9);
  assert.equal(at, -1, `better from ${at / 10 + 0.05} m than a step closer: ${row.map((q) => q.toFixed(2))}`);
}
assert.ok(!inPlace.dive && inPlace.q > 0.7, 'close to the marker he stays on his feet');
assert.ok(saved.dive && saved.q > 0.3 && saved.q < 0.7, 'a dive keeps the ball up with less control');
assert.ok(farSave.dive && farSave.q < saved.q, 'a longer dive is worse');
assert.ok(receive({ away: 3.6, ...LAST }).missed, 'too far away the ball drops');
{
  const g = createGame({ auto: [false, true], seed: 5 });
  g.server = 1; g.lastTeam = 1; g.serveType = 'x';
  const e = play(g, { away: 2.3, mx: -1, ...LAST }); // pressed late, more than two metres short
  assert.ok(e.dive, 'pressing late and too far away ends in a dive');
  assert.ok(g.ball.y < 0.5, `a diver plays the ball low, where his hands are: ${g.ball.y.toFixed(2)} m`);
}

{ // after the press the stick no longer moves him: he goes to the ball by himself
  const g = createGame({ auto: [false, true], seed: 5 });
  g.server = 1; g.lastTeam = 1; g.serveType = 'x';
  let me = null, at = null, end = null;
  for (let i = 0; i < 2000 && !end; i++) {
    const inp = { mx: 0, mz: 0, press: null, release: null }, { plan } = g;
    if (plan?.team === 0 && plan.kind === 'pass') {
      if (!me) { me = plan.player; me.x = plan.x + 0.5; me.z = plan.z; inp.press = 'x'; at = [me.x, me.z]; } else inp.mx = 1;
      if (g.time >= plan.at - 0.1) inp.release = 'x';
    }
    step(g, H, inp);
    end = g.events.splice(0).find((e) => e.type === 'touch' && e.team === 0);
  }
  assert.ok(end && me.x < at[0] - 0.3 && Math.abs(me.z - at[1]) < 0.1, 'he closes the last half metre, against the stick');
}
{ // the run-up starts by itself, slowly, then faster
  const g = createGame({ auto: [false, true], seed: 3 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0] });
  Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
  launchArc(g.ball, -3.3, 3.15, 1.0, 5.2);
  assign(g);
  const p = g.players[0], { at } = g.plan;
  p.x = g.plan.x; p.z = g.plan.z + 3;
  const z = [];
  for (const w of [1.0, 0.85, 0.7, 0.55]) { while (g.time < at - w) step(g, H); z.push(p.z); }
  assert.ok(z[0] > z[1] && z[2] - z[3] > z[0] - z[1], `speeds up: ${z.map((v) => v.toFixed(2))}`);
  while (!p.air && g.time < at) step(g, H);
  assert.ok(p.air && Math.abs(g.time - (at - 0.43)) < 0.03 && g.plan.z < p.z, 'takes off on time, from behind the ball');
}

// 8. Your block: stand between line and cross, press `lead` seconds before the hit, turn the hands.
// `hands` is 'right' (the side their hitter goes for), 'wrong' or null.
function blocks(lead, { aside = 0, call = null, hands = null, mine = true } = {}) {
  let n = 0;
  const N = 120;
  for (let seed = 1; seed <= N; seed++) {
    const g = createGame({ auto: [false, true], seed });
    Object.assign(g, { state: 'rally', lastTeam: 1, lastPlayer: g.players[11], touches: 2, hitter: g.players[6] });
    Object.assign(g.ball, { x: -1.2, y: 2.1, z: -1.1 });
    launchArc(g.ball, 3.3, 3.15, -1.0, 5.2);
    assign(g);
    const me = g.players[g.control], { at } = g.plan, { plan } = g;
    assert.ok(g.control < 3, 'you get a front player to block with');
    for (let i = 0; i < 260; i++) {
      const inp = { mx: 0, mz: 0, press: null, release: null };
      me.x = 2.85 + aside;
      if (call && i === 5) inp.press = call;
      if (lead && g.time < at - lead + H / 2 && g.time >= at - lead - H / 2) inp.press = 'x';
      if (hands && me.air) { // he turned on his last steps: where that crosses the net, from where you stand
        const side = Math.sign(plan.x + (plan.look.x - plan.x) * Math.abs(plan.z) / (Math.abs(plan.z) + Math.abs(plan.look.z)) - me.x);
        inp.mx = hands === 'right' ? side : -side;
      }
      step(g, H, inp);
      if (g.events.splice(0).some((e) => e.type === 'block' && e.team === 0 && (!mine || e.idx === me.idx))) { n++; break; }
    }
  }
  return n / N;
}
const [read, middle, fooled] = [blocks(0.3, { hands: 'right' }), blocks(0.3), blocks(0.3, { hands: 'wrong' })];
const [tooSoon, stood, solo, pair] = [blocks(1), blocks(0), blocks(0.3, { mine: false }), blocks(0.3, { mine: false, call: 'bait' })]; // you hold the wing there, so one more R1 is the middle's help
console.log('your block touches it: right hands', read.toFixed(2), ' straight', middle.toFixed(2), ' wrong hands', fooled.toFixed(2), ' | too soon', tooSoon, ' no jump', stood, ' | alone', solo.toFixed(2), ' double', pair.toFixed(2));
assert.ok(read > 0.45 && read > middle && middle > fooled && fooled < 0.15, 'the hands have to go the right way');
assert.ok(tooSoon === 0 && stood === 0 && pair > solo);

const bounces = []; // how hard each one was hit, and how high it leapt after a block straight down
// The four blocks, from in front of the shot. `mz` is the stick once in the air: -1 pushes over the net, 1 is the soft block.
// Counts what the block does with the ball, and how many of the points go to the blocker's side.
function pushes(lead, mz, mx = 0, N = 240, aside = 0) {
  const n = { down: 0, back: 0, up: 0, gap: 0, none: 0, won: 0 };
  bounces.length = 0;
  for (let seed = 1; seed <= N; seed++) {
    const g = createGame({ auto: [false, true], seed });
    Object.assign(g, { state: 'rally', lastTeam: 1, lastPlayer: g.players[11], touches: 2, hitter: g.players[6] });
    Object.assign(g.ball, { x: -1.2, y: 2.1, z: -1.1 });
    launchArc(g.ball, 3.3, 3.15, -1.0, 5.2);
    assign(g);
    const me = g.players[g.control], { plan } = g, { at } = plan, wait = typeof lead === 'function' ? lead(seed) : lead;
    let how = 'none', hard = 0;
    for (let i = 0; i < 1500 && g.state === 'rally'; i++) {
      const inp = { mx: 0, mz: 0, press: null, release: null };
      if (g.time < at) me.x = (plan.look ? plan.x + (plan.look.x - plan.x) * Math.abs(plan.z) / (Math.abs(plan.z) + Math.abs(plan.look.z)) : 3.2) - mx * 0.3 + aside;
      if (g.time < at - wait + H / 2 && g.time >= at - wait - H / 2) inp.press = 'x';
      if (me.air) Object.assign(inp, { mx, mz });
      step(g, H, inp);
      if (g.time > at + 0.3) g.auto[0] = true; // the block is played, the computer finishes the point for both
      for (const e of g.events.splice(0)) if (e.type === 'block' && e.team === 0 && how === 'none' && g.time < at + 0.3) { how = e.how; hard = e.hard; }
    }
    if (how === 'down') {
      let high = 0;
      for (let i = 0; i < 150 && g.state === 'point'; i++) { step(g, H); high = Math.max(high, g.ball.y); }
      bounces.push([hard, high]);
    }
    n[how]++;
    if (g.scorer?.team === 0 || g.score[0] > 0) n.won++;
  }
  for (const k in n) n[k] /= N;
  return n;
}
const any = (seed) => 0.12 + ((seed * 7919) % 100) / 100 * 0.42; // pressing somewhere around the right moment
const show = (n) => Object.entries(n).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' ');
const over = pushes(0.34, -1), leaps = bounces.map((b) => [...b]);
const [flat, gentle, flatAside, gentleAside] = [pushes(0.34, 0), pushes(0.34, 1), pushes(0.34, 0, 0, 240, 0.55), pushes(0.34, 1, 0, 240, 0.55)];
const [flatAny, overAny, softAny, overLate, diagonal] = [pushes(any, 0), pushes(any, -1), pushes(any, 1), pushes(0.14, -1), pushes(0.34, -1, 1, 60)];
console.log(`block on time\n  straight  ${show(flat)}\n  over      ${show(over)}\n  soft      ${show(gentle)}`);
console.log(`block at any moment\n  straight  ${show(flatAny)}\n  over      ${show(overAny)}\n  soft      ${show(softAny)}\n  over, late ${show(overLate)}`);
assert.ok(over.down > 0.5 && flat.down === 0 && gentle.down === 0, 'only the push over the net, on time, sends it straight down');
assert.ok(overLate.down === 0 && overLate.gap > 0.3, 'a push at the wrong time leaves a gap');
assert.ok(gentle.up > 0 && gentle.back === 0 && gentleAside.none < flatAside.none - 0.1, 'the soft block touches more and keeps the ball up');
const mean = (l) => l.reduce((a, b) => a + b[1], 0) / l.length, hit = leaps.filter((l) => l[0] > 0.6), eased = leaps.filter((l) => l[0] < 0.2);
console.log(`  a hard spike pushed down leaps ${mean(hit).toFixed(1)} m (${hit.length}), a weak one ${eased.length ? mean(eased).toFixed(1) : '-'} m (${eased.length}) | half a metre aside, not touched: straight ${flatAside.none.toFixed(2)} soft ${gentleAside.none.toFixed(2)}`);
assert.ok(hit.length > 5 && mean(hit) > 5 && (!eased.length || mean(eased) < mean(hit) - 2), 'a hard spike blocked on time bounces a lot');
assert.ok(diagonal.down === 0 && diagonal.gap === 0, 'sideways wins over forward');
assert.ok(over.won > flat.won && overAny.won < over.won - 0.1, 'the push pays when it is on time');

{ // while they build up you already hold the middle blocker, place him along the net, and keep him for the hit
  const g = createGame({ auto: [false, true], seed: 6 });
  Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[0], touches: 3 });
  Object.assign(g.ball, { x: 0, y: 3, z: 1 });
  launchArc(g.ball, 0.5, 0.1, -6, 5);
  assign(g);
  const me = g.players[g.control], from = me.x;
  assert.equal(me.idx, 1);
  let placed = null;
  for (let i = 0; i < 900 && !g.block; i++) {
    step(g, H, { mx: i < 60 ? 1 : 0, mz: 0, press: null, release: null });
    if (i === 60) placed = me.x;
  }
  assert.ok(placed > from + 2 && Math.abs(me.z) < 0.7, 'the stick places him at the net');
  assert.ok(g.block && g.players[g.control] === me && g.block.men[0].p === me && true, 'he stays yours');
}

// 9. A setter who is set early sends the middle in, and he is the decoy. Across many wide attacks their block touches fewer balls after it.
function blockedAttacks(fake) {
  let n = 0;
  const N = 200;
  for (let seed = 1; seed <= N; seed++) {
    const g = createGame({ auto: [false, true], seed });
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1 });
    Object.assign(g.ball, { x: 0.3, y: 0.9, z: 6 });
    launchArc(g.ball, 1.2, 2.1, 1.1, 5);
    assign(g);
    let seen = null, stage = 0;
    for (let i = 0; i < 700; i++) {
      const inp = { mx: 0, mz: 0, press: null, release: null }, { plan } = g;
      if (plan?.team === 0) {
        if (plan !== seen) { seen = plan; stage = 0; plan.player.x = plan.x; plan.player.z = plan.z + (plan.kind === 'attack' ? 3 : 0); }
        const w = plan.at - g.time;
        if (stage && plan.kind === 'set') inp.mx = -1;
        if (stage === 0 && w <= (plan.kind === 'attack' ? 0.05 : 0.7)) { inp.press = plan.kind === 'attack' ? 'x' : fake ? 'quick' : 'sq'; stage = plan.kind === 'set' && fake ? 0.5 : 1; }
        else if (stage === 0.5) { inp.press = 'sq'; stage = 1; }
        else if (stage === 1 && w <= 0.1) { inp.release = 'x'; stage = 2; }
      }
      step(g, H, inp);
      const events = g.events.splice(0);
      if (events.some((e) => e.type === 'block')) { n++; break; }
      if (events.some((e) => e.type === 'point')) break;
    }
  }
  return n / N;
}
const honest = blockedAttacks(false), faked = blockedAttacks(true);
console.log('their block touches your wide spike: plain', honest.toFixed(2), ' after the decoy', faked.toFixed(2));
assert.ok(honest > 0.2 && faked < honest * 0.7);

// 10. Your serve: press, and point at the target.
function serveWith(button, slide = 0, release = -0.1, seed = 4) {
  const g = createGame({ auto: [false, true], seed });
  for (let i = 0; i < 1200; i++) {
    const inp = { mx: g.toss && g.time < g.toss.t0 + slide ? 1 : 0, mz: 0, press: i === 300 ? button : null,
      release: release !== null && g.toss && g.toss.released === undefined && g.time >= g.toss.at + release ? button : null };
    step(g, H, inp);
    const e = g.events.find((x) => x.type === 'serve'), end = g.events.find((x) => x.type === 'point' || (x.type === 'touch' && x.team === 1));
    if (end) return { ...e, over: end.type === 'touch' || end.winner === 0, end };
  }
  return {};
}
const [safe, float, jumped] = [serveWith('x'), serveWith('sq'), serveWith('tri')];
const pace = (...how) => { let sum = 0; for (let seed = 1; seed <= 30; seed++) sum += serveWith(...how, seed).speed * 3.6 / 30; return sum; }; // the drift moves a single one
const [safeKmh, floatKmh, jumpKmh, softJump] = [pace('x', 0, -0.1), pace('sq', 0, -0.1), pace('tri', 0, -0.1), pace('tri', 0, -0.85)];
console.log('serve km/h: safe', Math.round(safeKmh), ' float', Math.round(floatKmh), ' jump', Math.round(jumpKmh), ' soft jump', Math.round(softJump));
assert.ok(safe.over && float.over && jumped.over && jumpKmh > safeKmh * 1.15, 'they all go over, and the jump serve is fast');
{
  const g = createGame({ auto: [false, true], seed: 4 });
  for (let i = 0; i < 330; i++) step(g, H, { mx: 0, mz: 0, press: i === 300 ? 'x' : null, release: i === 312 ? 'sq' : null });
  assert.ok(g.toss && g.toss.released === undefined, 'only releasing the held button locks power');
}
const soon = serveWith('tri', 0, -0.85);
assert.ok(soon.over && softJump < jumpKmh, 'releasing early gives a softer jump serve');
for (const lead of [0.05, null]) assert.equal(serveWith('x', 0, lead).end.fault, 'SERVE NOT HIT');
{ // the aim is where the stick is: a push to the line shortly before the hit gets there, and it stays when the stick is let go
  const g = createGame({ auto: [false, true], seed: 4 });
  for (let i = 0; i < 1200 && !(g.toss && g.toss.at - g.time < 0.25); i++) step(g, H, { mx: 0, mz: 0, press: i === 300 ? 'x' : null, release: null });
  for (let i = 0; i < 12; i++) step(g, H, { mx: -1, mz: 0, press: null, release: null });
  const full = serveTarget(g.toss.aim).x;
  for (let i = 0; i < 6; i++) step(g, H, { mx: 0, mz: 0, press: null, release: null });
  assert.ok(full < -4 && !isOut({ x: full, z: -6 }) && serveTarget(g.toss.aim).x === full, `a tenth of a second of stick aims at the line: ${full.toFixed(1)}`);
}
{ // nobody serves before the whistle. A button already down then goes with it, one let go before does not
  const serve = (from, to) => {
    const g = createGame({ auto: [false, true], seed: 3 });
    let blown = null, tossed = null;
    for (let i = 0; i < 600 && tossed === null; i++) {
      step(g, H, { mx: 0, mz: 0, press: i === from ? 'x' : null, release: i === to ? 'x' : null });
      if (g.events.splice(0).some((e) => e.type === 'whistle')) blown = g.time;
      if (g.toss) tossed = g.time;
    }
    return { blown, tossed };
  };
  const held = serve(2, 599), tapped = serve(2, 12), after = serve(300, 599);
  assert.ok(held.blown && held.tossed > held.blown && held.tossed < held.blown + 0.2, `held through the whistle: ${JSON.stringify(held)}`);
  assert.ok(tapped.blown && tapped.tossed === null, 'a tap before the whistle is nothing');
  assert.ok(after.tossed > after.blown, 'after it he serves when he likes');
}

{ // a point: the winners run to the one who scored, then everybody is in his place at once, and a press cuts it short
  const point = (press) => {
    const g = createGame({ auto: [false, true], seed: 3 });
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 3, plan: null });
    Object.assign(g.ball, { x: 0, y: 0.5, z: -6, vx: 0, vy: -4, vz: 0 });
    let secs = 0, near = 9;
    for (; g.state !== 'serve' && secs < 9; secs += H) {
      step(g, H, { mx: 0, mz: 0, press: press && Math.abs(secs - 1.2) < H / 2 ? 'x' : null, release: null });
      if (g.state === 'point') near = Math.min(near, Math.max(...g.players.slice(0, 6).map((p) => Math.hypot(p.x - g.party.x, p.z - g.party.z))));
    }
    const s = serverOf(g);
    return { secs, near, won: g.score[0], placed: Math.abs(s.z) > 9 && g.players.every((p) => p === s || (Math.abs(p.x) < 4.6 && Math.abs(p.z) < 9.1)) };
  };
  const whole = point(false), cut = point(true);
  assert.ok(whole.won === 1 && whole.near < 1.6 && whole.placed && whole.secs > 3, `together after a point: ${JSON.stringify(whole)}`);
  assert.ok(cut.placed && cut.secs < 1.8, `skipped: ${JSON.stringify(cut)}`);
}

{ // the server walks along the line before the toss, and the stick steers the target during it
  const g = createGame({ auto: [false, true], seed: 4 }), target = [];
  for (let i = 0; i < 900 && g.state === 'serve'; i++) {
    const inp = { mx: i > 200 && i < 290 ? -1 : i > 310 ? 1 : 0, mz: 0, press: i === 300 ? 'x' : null, release: i === 400 ? 'x' : null };
    if (i === 299) target.push(g.players[5].x);
    if (g.toss) target[1] = g.toss.aim.x;
    step(g, H, inp);
  }
  assert.ok(target[0] < 1 && target[1] > 0.9, `walked to ${target[0].toFixed(1)}, aimed ${target[1].toFixed(1)}`);
}

{ // the harder the serve, the further it can land from the target: always inside the head of the arrow, a soft one never far
  const spread = (button, power, aim, N = 150) => {
    let out = 0, far = -Infinity;
    for (let seed = 1; seed <= N; seed++) {
      const g = createGame({ auto: [false, true], seed });
      let landed = null, served = null;
      for (let i = 0; i < 1500 && !landed; i++) {
        if (g.toss) Object.assign(g.toss, { aim, released: power });
        for (const p of g.players) if (p.team === 1) p.cool = 9; // nobody plays it, so that it lands
        if (g.plan) g.plan.at = Infinity;
        step(g, H, { mx: 0, mz: 0, press: i === 300 ? button : null, release: null });
        served ??= g.events.find((e) => e.type === 'serve');
        while (g.state === 'rally') { if (g.plan) g.plan.at = Infinity; landed = { ...g.ball }; step(g, H); }
        if (landed) Object.assign(landed, { x: g.ball.x, z: g.ball.z }); // where it was scored
      }
      const to = serveTarget(aim), [w, l] = serveHead(power);
      if (isOut(landed)) out++;
      const from = served.from, h = Math.hypot(to.x - from.x, to.z - from.z), ux = (to.x - from.x) / h, uz = (to.z - from.z) / h, dx = landed.x - to.x, dz = landed.z - to.z;
      const on = dx * ux + dz * uz, side = Math.abs(dz * ux - dx * uz), down = l * 2 / 3 - on; // from the tip of the head back
      far = Math.max(far, -down, down - l, side - w * down / l); // metres past the nearest of its three edges
    }
    return { out: out / N, far };
  };
  const corner = { x: 1.08, y: 1.05 }, soft = spread('x', 0.2, corner), row = ['x', 'sq', 'tri'].map((b) => spread(b, 1, corner)), centre = spread('tri', 1, { x: 0, y: 0 });
  console.log('serve half a metre inside the corner, out: soft', soft.out.toFixed(2), ' full safe, float, jump', row.map((r) => r.out.toFixed(2)).join(', '), ' full at the middle', centre.out.toFixed(2));
  assert.ok(soft.out === 0 && centre.out < 0.03 && row.every((r) => r.out > 0.06 && r.out < 0.3), 'full power near the lines is a risk, soft or at the middle is not');
  assert.ok([soft, centre, ...row].every((r) => r.far < 0.01), 'it lands in the head of the arrow, swerve included');
}

// 12. Positions: one setter, a libero for the middle at the back, and no overlap fault when receiving.
{
  const g = createGame({ auto: [true, true], seed: 21 }), seen = new Set(), setBy = {}, passBy = {};
  let was = '';
  for (let i = 0; i < 400000; i++) {
    step(g, H);
    if (g.state === 'serve' && g.toss && was !== 'toss') {
      for (const team of [0, 1]) {
        const six = g.players.slice(team * 6, team * 6 + 6), at = Object.fromEntries(six.map((p) => [p.k, formation(g, p)]));
        assert.equal(new Set(six).size, 6);
        assert.ok(six.filter((p) => p.role === 'S').length === 1 && setterOf(g, team), 'one setter on court');
        const L = six.find((p) => p.role === 'L');
        assert.ok(!L || (L.idx > 2 && ![1, 2, 3].includes(L.k)), 'the libero is only ever at the back');
        if (team === g.server) continue;
        seen.add(six.find((p) => p.role === 'S').k);
        for (const [front, back] of [[1, 0], [2, 5], [3, 4]]) assert.ok(at[front][1] < at[back][1], `place ${front + 1} is nearer the net than ${back + 1}`);
        for (const [l, m, r] of [[3, 2, 1], [4, 5, 0]]) assert.ok(at[l][0] < at[m][0] && at[m][0] < at[r][0], 'left to right in order');
      }
    }
    was = g.toss ? 'toss' : g.state;
    for (const e of g.events.splice(0)) {
      if (e.type !== 'touch') continue;
      const { role } = g.lastPlayer?.team === e.team ? g.lastPlayer : {};
      const who = g.players[e.team * 6 + e.idx];
      if (e.kind === 'set') setBy[who.role] = (setBy[who.role] ?? 0) + 1;
      if (e.kind === 'pass') passBy[who.role] = (passBy[who.role] ?? 0) + 1;
      if (['spike', 'placed', 'tip'].includes(e.kind)) assert.ok(who.role !== 'L' && (who.idx < 3 || Math.abs(who.z) > 2.2), `${who.role} may hit from there`);
    }
  }
  const share = (o, ...r) => r.reduce((n, k) => n + (o[k] ?? 0), 0) / Object.values(o).reduce((a, b) => a + b, 0);
  console.log('sets by the setter', share(setBy, 'S').toFixed(2), ' passes by outsides and libero', share(passBy, 'OH', 'L').toFixed(2), ' rotations received in', seen.size);
  assert.equal(seen.size, 6);
  assert.ok(share(setBy, 'S') > 0.85 && share(passBy, 'OH', 'L') > 0.6);
}

// 11. A match: rotation after winning the serve back, sets to 25 with two clear, first to two sets.
{
  const g = createGame({ auto: [true, true], seed: 9 }), servers = [new Set(), new Set()], sets = [];
  let over = null;
  for (let i = 0; i < 3e6 && !over; i++) {
    step(g, H);
    if (g.state === 'serve') servers[g.server].add(serverOf(g));
    for (const e of g.events.splice(0)) { if (e.type === 'set') sets.push(e.score); if (e.type === 'match') over = e; }
  }
  console.log('match:', sets.map((x) => x.join('-')).join(', '), ' servers used', servers.map((x) => x.size).join(' and '));
  assert.ok(over && g.sets[over.winner] === 2);
  sets.forEach((x, i) => assert.ok(Math.max(...x) >= (i === 2 ? 15 : 25) && Math.abs(x[0] - x[1]) >= 2, 'a set is won by two'));
  assert.ok(servers.every((x) => x.size === 6), 'everyone gets to serve');
  assert.ok(g.players.every((p, i) => p.team * 6 + p.idx === i), 'places stay consistent');
  assert.ok(servers.every((x) => [...x].every((p) => p.role !== 'L')), 'the libero never serves');
}


{ // the ball off a block is for those behind the blockers, who are still in the air
  const g = createGame({ auto: [true, true], seed: 11 });
  let back = 0, asked = 0;
  while (g.won[0] + g.won[1] < 250) {
    step(g, H);
    onward(g);
    for (const e of g.events.splice(0)) {
      if (e.type !== 'block' || g.plan?.team !== e.team) continue;
      back++;
      if (g.block.men.some((m) => m.p === g.plan.player)) asked++;
    }
  }
  console.log(`off the block: ${back} balls to defend, ${asked} asked of a blocker`);
  assert.ok(back > 20 && asked / back < 0.18, 'the blocker is not the one to defend his own block');
}

{ // a setter who cannot get to the ball in time throws himself at it, after a loose pass and after a perfect one
  for (const good of [false, true]) {
    const g = createGame({ auto: [false, true], seed: 3 }), S = setterOf(g, 0);
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[4], touches: 1, good });
    Object.assign(g.ball, { x: -1, y: 1, z: 6 });
    launchArc(g.ball, 1, 2.1, 2.6, 4.6);
    assign(g);
    assert.equal(g.plan.player, S);
    const { plan } = g, seen = [];
    let pressed = false;
    for (let i = 0; i < 360 && !seen.includes('set'); i++) {
      const now = !pressed && plan.at - g.time < 0.45;
      if (!pressed) Object.assign(S, { x: plan.x + 2.6, z: plan.z });
      pressed ||= now;
      step(g, H, { mx: 0, mz: 0, press: now ? 'x' : null, release: null });
      for (const e of g.events.splice(0)) seen.push(e.kind ?? e.type);
    }
    assert.ok(seen.includes('dive') && seen.includes('set'), `he dives and sets it, good pass ${good}: ${seen}`);
  }
}

{ // a smash is hands not being on the ball's way, not nobody jumping: two in the wrong place change nothing, one in the right one does
  const hit = (men) => {
    const g = createGame({ auto: [false, true], seed: 3 }), p = g.players[0];
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: p });
    Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
    launchArc(g.ball, -3.3, 3.15, 1, 5.2);
    assign(g);
    const { plan } = g;
    for (let i = 0; i < 400; i++) {
      g.players.slice(6, 9).forEach((q, n) => Object.assign(q, men[n] ? { x: men[n][0], z: -0.55, y: 0.7, vy: 0, vx: 0, air: true, blocking: true, hands: men[n][1], push: 0 } : { x: 3.5, z: -2, y: 0, air: false, blocking: false, cool: 1 }));
      step(g, H, { mx: -1, mz: 0, press: g.time >= plan.at - 0.08 && p.run?.released === undefined ? 'x' : null, release: null });
      const e = g.events.splice(0).find((o) => o.kind === 'spike');
      if (e) return e.smash;
    }
  };
  assert.ok(hit([]), 'nobody');
  assert.ok(hit([[-2.3, 0], [-1.5, 0]]), 'two who came too far inside');
  assert.ok(!hit([[-3.4, 0]]), 'one in front of it');
  assert.ok(!hit([[-2.9, -1]]), 'one beside it, with his hands turned to it');
  assert.ok(hit([[-3.4, 1]]), 'one in front of it, with his hands turned away');
}

{ // ¡PELUCHE! a hard spike into the face of somebody too close to the net: down on his back, one touch of his team, and the rally goes on. Further back it is an ordinary ball
  const face = (z, speed, who = 10) => {
    const g = createGame({ auto: [true, true], seed: 5 }), p = g.players[who];
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[0], touches: 3, plan: null, bomb: { team: 0, speed, at: g.time } });
    g.players.slice(6).forEach((q, i) => Object.assign(q, { x: q === p ? 0 : 4.4, z: q === p ? -z : -8.5 + i * 0.1, cool: 9 }));
    const T = (z + 0.6) / speed;
    Object.assign(g.ball, { x: 0, y: 3.1, z: 0.6, vx: 0, vz: -speed, vy: (1.7 - 3.1 + 4.9 * T * T) / T });
    for (let i = 0; i < 60; i++) { step(g, H); const e = g.events.splice(0).find((o) => o.type === 'peluche'); if (e) return { e, down: !!p.dive?.face, last: g.lastTeam, touches: g.touches, state: g.state, up: g.ball.vy }; }
    return null;
  };
  const hit = face(3.2, 28);
  assert.ok(hit && hit.down && hit.last === 1 && hit.touches === 1 && hit.state === 'rally' && hit.up > 0, `in the face: ${JSON.stringify(hit)}`);
  assert.equal(face(3.2, 28, 7), null, 'it is for those at the back, not for the middle at the net');
}

{ // the clearer the lane the harder the hit, and two men elsewhere do not count
  const speed = (hands) => {
    const g = createGame({ auto: [false, true], seed: 3 }), p = g.players[0];
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: p });
    Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
    launchArc(g.ball, -3.3, 3.15, 1, 5.2);
    assign(g);
    const { plan } = g;
    for (let i = 0; i < 400; i++) {
      g.players.slice(6, 9).forEach((q, n) => Object.assign(q, hands[n] === undefined ? { x: 4, z: -3, y: 0, air: false, cool: 1 } : { x: hands[n], z: -0.55, y: 0.7, vy: 0, vx: 0, air: true, blocking: true, hands: 0, push: 0 }));
      step(g, H, { mx: -1, mz: 0, press: g.time >= plan.at - 0.08 && p.run?.released === undefined ? 'x' : null, release: null });
      const e = g.events.splice(0).find((o) => o.kind === 'spike');
      if (e) return e;
    }
  };
  const clear = speed([]), far = speed([-1.9, -1]), near = speed([-2.7]), shut = speed([-3.4]);
  assert.ok(clear.open === 1 && far.open === 1 && near.open < 1 && near.open > 0 && shut.open === 0 && clear.speed > near.speed && near.speed > shut.speed, `open lanes: ${[clear, far, near, shut].map((e) => `${e.open.toFixed(2)} ${e.speed.toFixed(1)}`)}`);
}

{ // a hard block is power meeting good timing: the same block on a soft spike only keeps the ball up
  const met = (speed) => {
    const g = createGame({ auto: [true, true], seed: 5 }), p = g.players[1];
    Object.assign(g, { state: 'rally', lastTeam: 1, lastPlayer: g.players[6], touches: 3, plan: null });
    Object.assign(p, { x: 0, z: 0.55, y: 0.6, vy: 0, air: true, blocking: true, blockLoad: 1, hands: 0, push: 0 });
    Object.assign(g.ball, { x: 0, y: 2.9, z: -0.1, vx: 0, vy: 0, vz: speed });
    for (let i = 0; i < 12; i++) {
      step(g, H);
      const e = g.events.splice(0).find((o) => o.type === 'block');
      if (e) return { how: e.how, out: Math.hypot(g.ball.vx, g.ball.vy, g.ball.vz) };
    }
  };
  const soft = met(15), hard = met(25);
  console.log(`the same block: soft spike ${soft.how} at ${soft.out.toFixed(1)} m/s, hard spike ${hard.how} at ${hard.out.toFixed(1)} m/s`);
  assert.ok(soft.how === 'up' && hard.how === 'back' && hard.out > 14, 'power and timing together make the hard block');
}

// Touching the line is in, on screen as on the scoreboard.
assert.ok(!isOut({ x: 4.55, z: -6 }) && isOut({ x: 4.65, z: -6 }) && !isOut({ x: 0, z: -9.05 }) && isOut({ x: 0, z: -9.15 }));

// Heights: a middle meets the ball higher than a setter, the libero is the shortest, and neither team has an edge.
{
  const { people } = createGame(), reach = (role) => Math.min(...people.filter((p) => p.role === role).map((p) => p.reach));
  assert.ok(reach('MB') > reach('S') && people.every((p) => p.role === 'L' || p.reach > reach('L')));
  assert.deepEqual(people.slice(0, 7).map((p) => p.reach), people.slice(7).map((p) => p.reach));
}

// The toss: who serves first in a set, and the other one in the next, with nobody rotating for it.
{
  const g = createGame({ auto: [true, true] }), order = g.order.map((o) => [...o]);
  serveFirst(g, 1);
  assert.ok(g.server === 1 && g.state === 'serve' && serverOf(g).team === 1 && g.order.every((o, t) => o.every((p, i) => p === order[t][i])));
  Object.assign(g, { state: 'point', timer: 0, score: [10, 25] });
  step(g, H);
  assert.ok(g.sets[1] === 1 && g.server === 0, 'the other team starts the second set');
}

// The man resting is on the side of the benches, for both teams, and so once they have changed ends.
for (const left of [false, true]) {
  const g = createGame();
  g.left = left;
  serveFirst(g, 0);
  assert.ok(g.people.filter((p) => p.bench).every((p) => Math.sign(p.x) === (left ? -1 : 1)), 'on the side of his bench');
}

// The serve has stakes: a jump serve hit full into the corner wins points by itself and misses some, the safe one does neither.
{
  const tally = (button, power, aim) => {
    const n = { ace: 0, fault: 0, kmh: 0 };
    for (let seed = 1; seed <= 80; seed++) {
      const g = createGame({ auto: [false, true], seed });
      for (let i = 0, passed = 0; i < 2000; i++) {
        const t = g.toss, go = !t && g.state === 'serve' && g.whistle !== null && g.time > g.whistle + 0.1;
        step(g, H, { mx: t ? aim[0] : 0, mz: t ? aim[1] : 0, press: go ? button : null, release: t && t.released === undefined && g.time - t.holdAt >= (t.at - t.holdAt - 0.18) * power ? button : null });
        const e = g.events.splice(0), s = e.find((o) => o.type === 'serve'), over = e.find((o) => o.type === 'point');
        if (s) n.kmh += s.speed * 3.6 / 80;
        passed += e.filter((o) => o.type === 'touch').length;
        if (over && passed < 2) n[over.winner === 0 ? 'ace' : 'fault']++;
        if (over || passed > 1) break;
      }
    }
    return n;
  };
  const hard = tally('tri', 1, [0.7, -0.7]), safe = tally('x', 0.6, [0, 0]);
  console.log(`full jump serve in the corner: ${hard.kmh.toFixed(0)} km/h, ${hard.ace} aces and ${hard.fault} faults of 80. safe: ${safe.ace} and ${safe.fault}`);
  assert.ok(hard.kmh > 85 && hard.ace >= 6 && hard.ace <= 28 && hard.fault >= 8 && hard.fault <= 32 && safe.ace === 0 && safe.fault === 0);
}

// Square goes off the hands: aimed at the outside of a block on time, the ball leaves it and the court, and the point is the hitter's.
{
  let tools = 0, won = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const g = createGame({ auto: [false, true], seed });
    Object.assign(g, { state: 'rally', lastTeam: 0, lastPlayer: g.players[5], touches: 2, hitter: g.players[0] });
    Object.assign(g.ball, { x: 1.2, y: 2.1, z: 1.1 });
    launchArc(g.ball, -3.3, 3.15, 1, 5.2);
    assign(g);
    for (let i = 0, off = false; i < 900; i++) {
      const p = g.plan, mine = p?.kind === 'attack' && p.team === 0;
      step(g, H, { mx: mine ? -0.8 : 0, mz: 0, press: mine && g.time >= p.at - 0.08 && p.player.run?.released === undefined ? 'sq' : null, release: null });
      const e = g.events.splice(0);
      if (e.some((o) => o.tool)) { off = true; tools++; }
      const end = e.find((o) => o.type === 'point');
      if (end) { won += off && end.winner === 0; break; }
    }
  }
  console.log(`square at the outside hand: ${tools} of 60 go off it, ${won} win the point`);
  assert.ok(tools >= 12 && won >= tools * 0.7);
}

console.log('ok');
