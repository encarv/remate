// What a player wears, the touch he just made, and which way he turns. The bodies are in real.js.
import { partyEye, serverOf } from './sim.js';

// `seat` is the colour of the bench, `cloth` shorts that have a picture of their own.
export const KIT = [{ jersey: 0x1560e0, shorts: 0x0b1a3a, trim: 0xffffff, seat: 0x1246b8, cloth: true }, { jersey: 0xd8102e, shorts: 0x0c3fae, trim: 0xffffff, seat: 0xa80d24 }];
export const NUMBER = [1, 7, 12, 9, 4, 15, 18]; // setter, outside, middle, opposite, outside, middle, libero
export const LIBERO = [{ jersey: 0xffa41c, trim: 0x1560e0 }, { jersey: 0xf2f2f2, trim: 0xd8102e }]; // another colour, as the rules ask

// A touch happened: play its follow-through.
export function act(a, name, time) { a.act = name; a.actAt = time; }

// Which way he turns: the net, the ball, where he runs, or side-on to set.
export function facing(a, g, vx, vz) {
  const { p } = a, speed = Math.hypot(vx, vz);
  if (g.show) return speed > 0.5 ? Math.atan2(vx, vz) : p.face;
  // Face the net, turned toward the ball, and lean into a run.
  const net = p.team ? 0 : Math.PI, b = g.ball;
  const turn = (x, z, max) => {
    let d = Math.atan2(x, z) - net;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return Math.max(-max, Math.min(max, d));
  };
  let want = net + turn(b.x - p.x, b.z - p.z, 0.9);
  if (Math.hypot(b.x - p.x, b.z - p.z) < 1 || p.air || g.state === 'serve') want = net;
  if (speed > 2 && !p.air) want = net + turn(vx, vz, speed > 4.2 ? 1.2 : 0.45); // short moves are a shuffle, facing the play
  const look = g.plan?.player === p && g.plan.look; // their hitter shows where he is going
  if (p.air && look && p.team === 1) want = net + turn(look.x - p.x, look.z - p.z, 0.9) * 1.25;
  // Your hitter opens up as he runs in and turns into the shot you point at.
  if (p.team === 0 && p.look && g.time - a.hitAt > -0.3 && g.time - a.hitAt < 0.35) want = net + turn(p.look.x - p.x, p.look.z - p.z, 0.8);
  // Between points everyone looks where he walks, the server too on his way to the line. Nobody walks backwards.
  const placed = g.state === 'serve' && (g.toss || (p === serverOf(g) && Math.abs(p.z) > 11.6));
  if ((g.state === 'point' || g.state === 'serve') && !placed && speed > 0.5) want = Math.atan2(vx, vz);
  if ((g.state === 'point' || g.state === 'over') && p.team === g.party.team && speed <= 0.5) { // together, they face each other, and on a great one the one who scored faces the camera
    const [x, z] = g.party.big && p === g.scorer ? partyEye(g) : [g.party.x, g.party.z];
    want = Math.atan2(x - p.x, z - p.z);
  }
  // To set he stands side-on, his right shoulder to the net, facing position 4. That is what makes the one to 2 a back set.
  const setting = g.plan?.player === p && g.plan.kind === 'set' && Math.hypot(g.plan.x - p.x, g.plan.z - p.z) < 1.3;
  if (setting || (a.act === 'set' && g.time - a.actAt < 0.45)) want = net + Math.PI / 2;
  return p.dive ? p.dive.yaw : want;
}
