// The kit a flag gives: a shirt that is not white, and shorts and a number that can be told from it. Run: node --test game/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { CODES, CLUB, field, kitOf, nameOf } from '../src/nations.js';
import { HOST, TEAMS } from '../src/teams.js';
import { KIT } from '../src/athletes.js';

const flag = (...parts) => parts.flatMap(([rgb, n]) => Array(n).fill([...rgb, 255]).flat());
const W = [255, 255, 255], R = [200, 16, 46], B = [0, 40, 104], Y = [255, 220, 0];
const sum = (c) => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);

test('the kit comes from the flag', () => {
  const japan = kitOf(flag([W, 80], [R, 20]));
  assert.ok((japan.jersey >> 16) > 150 && japan.shorts === 0xffffff, 'a red shirt and white shorts');
  const two = kitOf(flag([R, 50], [W, 30], [B, 20]));
  assert.ok((two.jersey >> 16) > 150 && (two.shorts & 255) > 60 && (two.shorts >> 16) < 60, 'red, then blue');
  for (const kit of [japan, two, kitOf(flag([Y, 60], [B, 40])), kitOf(flag([W, 100]))]) assert.ok(Math.abs(sum(kit.jersey) - sum(kit.trim)) > 60, 'the number can be read');
});
test('every country has a name and appears once', () => {
  assert.equal(new Set(CODES).size, CODES.length);
  for (const code of CODES) assert.ok(nameOf(code).length > 2 && nameOf(code).toLowerCase() !== code, code);
  for (const code of Object.keys(CLUB)) assert.ok(CODES.includes(code));
});
test('a country takes the place of the home club, and gives it back', () => {
  const club = TEAMS[HOST], away = KIT[1 - HOST];
  field({ code: 'it', kit: { jersey: 0x1a66c9 }, libero: {}, team: { name: 'Italy' } });
  assert.equal(TEAMS[HOST].name, 'Italy');
  assert.notEqual(KIT[1 - HOST].jersey, away.jersey, 'two blue teams would meet');
  field(null);
  assert.ok(TEAMS[HOST] === club && KIT[1 - HOST] === away);
});
