// Which points are great ones, the ones the hall goes wild for. Run: node sound.test.mjs, in this folder
import assert from 'node:assert';
import { judge, potsFor } from './sound.js';

const g = (a = 3, b = 2, sets = [0, 0]) => ({ score: [a, b], sets });
const rally = (events, state = g()) => { events.forEach((e) => judge(e, state)); return events.at(-1).big; };
const serve = { type: 'serve', team: 0 }, touch = (team, kind = 'pass') => ({ type: 'touch', team, kind });
const point = (winner, more = { inside: true }) => ({ type: 'point', winner, ...more });
const over = (n) => Array.from({ length: n }, (_, i) => touch((i + 1) % 2));

assert.equal(rally([serve, point(0)]), true, 'an ace');
assert.equal(rally([serve, point(1, { inside: false })]), false, 'a serve out');
assert.equal(rally([serve, point(1, { inside: true, fault: 'SERVE NOT HIT' })]), false, 'a fault');
assert.equal(rally([serve, ...over(1), touch(1, 'spike'), point(1)]), false, 'an ordinary kill');
assert.equal(rally([serve, ...over(2), { type: 'block', team: 1, stuff: true }, point(1)]), true, 'a stuff block');
assert.equal(rally([serve, ...over(2), { type: 'block', team: 1, stuff: false }, point(0, { inside: false })]), false, 'off the block');
assert.equal(rally([serve, ...over(5), point(0)]), false, 'five times over');
assert.equal(rally([serve, ...over(6), point(0)]), true, 'six times over');
assert.equal(rally([serve, touch(1), point(0)], g(25, 23)), true, 'the set');
assert.equal(rally([serve, touch(1), point(0)], g(25, 24)), false, '25 to 24 is not the set');
assert.equal(rally([serve, touch(1), point(0)], g(15, 9, [1, 1])), true, 'the third set goes to 15');
const bad = (events) => { rally(events); return events.at(-1).bad; };
assert.equal(bad([serve, point(1, { inside: false })]), 'serve');
assert.equal(bad([serve, point(0)]), 'ace');
assert.equal(bad([serve, touch(1), touch(1, 'spike'), point(0, { inside: false })]), 'out');
assert.equal(bad([serve, touch(1), touch(1, 'spike'), point(1)]), null, 'a kill is nobody\'s fault');
assert.equal(bad([serve, touch(1, 'spike'), touch(0), point(1, { inside: false })]), null, 'off the hands of a defender');
assert.equal(bad([serve, touch(1, 'spike'), { type: 'block', team: 0, stuff: true }, point(0)]), 'stuffed');
assert.equal(bad([serve, point(1, { inside: true, fault: 'SERVE NOT HIT' })]), 'fault');
const pots = (a, b, winner, sets) => { const e = point(winner); rally([serve, touch(1), touch(0), e], g(a, b, sets)); return [potsFor(e, 0), potsFor(e, 1)]; };
assert.deepEqual(pots(10, 9, 0), [0, 0], 'no pots in the middle of a set');
assert.deepEqual(pots(19, 20, 1), [0, 0], 'not yet');
assert.deepEqual(pots(20, 21, 1), [2, 2], 'a tight end');
assert.deepEqual(pots(24, 12, 0), [2, 0], 'set point, for the side that has it');
assert.deepEqual(pots(25, 23, 0), [0, 0], 'the set is won, and that has its own');
assert.deepEqual(pots(10, 11, 1, [1, 1]), [2, 2], 'the third set ends sooner');
assert.deepEqual([potsFor({ type: 'set', winner: 0 }, 0), potsFor({ type: 'set', winner: 1 }, 0)], [3, 0], 'a set won at home');
console.log('great and bad points: ok');
