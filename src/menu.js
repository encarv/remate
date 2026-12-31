// The screens around a match: home, choice of game, choice of side, pause and result. A pad, the keys and the mouse all move the
// same focus from one button to the next.
import { TEAMS, HOST } from './teams.js';
import { KIT } from './athletes.js';

const css = (n) => '#' + n.toString(16).padStart(6, '0');
export const panel = () => document.querySelector('.panel:not([hidden])'); // the one on top, if any
const buttons = () => [...panel().querySelectorAll('button:not(:disabled)')];
export function open(id) { // one at a time, and none without an id
  for (const el of document.querySelectorAll('.panel')) el.hidden = el.id !== id;
  document.activeElement?.blur();
  if (id) buttons()[0].focus();
}
// What a press does on a screen: 'ok', 'back', or -1 and 1 to move.
export function press(what) {
  const all = buttons(), at = all.indexOf(document.activeElement);
  if (what === 'ok') (all[at] ?? all[0]).click();
  else if (what === 'back') panel().querySelector('[data-back]')?.click();
  else all[at < 0 ? 0 : (at + what + all.length) % all.length].focus();
}
for (const el of document.querySelectorAll('.panel')) el.addEventListener('mouseover', (e) => e.target.closest('button:not(:disabled)')?.focus());

document.getElementById('sides').innerHTML = [HOST, 1 - HOST].map((club) => [TEAMS[club], club]).map(([t, club]) => `<button data-club="${club}" style="--kit:${css(KIT[club].jersey)}">
  <small>${club === HOST ? 'Home' : 'Away'}</small><img class="crest" src="assets/logos/${t.crest}" alt=""><strong>${t.name}</strong>
  <span><img src="assets/logos/${t.flag}" alt="">${t.city}, ${t.country}</span></button>`).join('');
// The two pictures of the guide: what each button of the pad does with the ball on your side, and on theirs. A label is up to two lines, each
// [when, what], beside its button. The key of a keyboard shows under it.
const PLACE = { L1: [250, 60, 'M345 142V70H262'], R1: [750, 30, 'M655 142V40H738'], tri: [800, 140, 'M676 180L712 146H788'], o: [800, 225, 'M716 224H788'], x: [800, 310, 'M674 274L712 316H788'], sq: [800, 395, 'M614 246V401H788'], stick: [225, 395, 'M400 324L330 401H237'] };
const KEY = { L1: 'R', R1: 'F', tri: 'K', o: 'L', x: 'Space', sq: 'J', stick: 'WASD' };
const picture = (title, labels) => `<svg viewBox="-75 0 1150 480" role="img" aria-label="${title}">
  <text x="500" y="44" text-anchor="middle" font-size="30" font-weight="800" fill="#ffdf80">${title}</text>
  <g><rect x="330" y="118" width="86" height="40" rx="14" fill="${labels.L1 ? '#50aaff' : '#2a3d50'}"/><rect x="584" y="118" width="86" height="40" rx="14" fill="${labels.R1 ? '#50aaff' : '#2a3d50'}"/>
  <path d="M350 142H650C710 142 732 190 742 236L768 362C776 400 754 424 726 424C706 424 694 414 682 398L636 334H364L318 398C306 414 294 424 274 424C246 424 224 400 232 362L258 236C268 190 290 142 350 142Z" fill="#f4f4f0"/>
  <path d="M334 188h24v24h24v24h-24v24h-24v-24h-24v-24h24z" fill="#cfd6dd"/><circle cx="424" cy="296" r="36" fill="#101e2b"/><circle cx="424" cy="296" r="23" fill="#50aaff"/><circle cx="576" cy="296" r="36" fill="#cfd6dd"/></g>
  ${[['tri', 654, 184, '<path d="M0-9L9 7H-9Z"/>', '#3dd6a0'], ['o', 694, 224, '<circle r="9"/>', '#ff6b5a'], ['x', 654, 264, '<path d="M-8-8L8 8M8-8L-8 8"/>', '#7da7ff'], ['sq', 614, 224, '<path d="M-8-8H8V8H-8Z"/>', '#ff8ac6']]
    .map(([k, x, y, d, ink]) => `<g transform="translate(${x} ${y})" opacity="${labels[k] ? 1 : 0.25}"><circle r="19" fill="#101e2b"/><g fill="none" stroke="${ink}" stroke-width="3.5">${d}</g></g>`).join('')}
  ${Object.entries(labels).map(([k, lines]) => { const [x, y, line] = PLACE[k], end = x < 500 ? 'end' : 'start';
    return `<path d="${line}" fill="none" stroke="#ffc23d" stroke-width="2"/>${lines.map(([when, what], i) => `<text x="${x}" y="${y + i * 28}" text-anchor="${end}" font-size="26" fill="#fff"><tspan fill="#9fb2c4">${when} </tspan><tspan font-weight="700">${what}</tspan></text>`).join('')}
    <text class="key" x="${x}" y="${y + lines.length * 28 - 4}" text-anchor="${end}" font-size="21" fill="#ffdf80">${KEY[k]}${lines.length > 2 ? ', R2 is G' : ''}</text>`; }).join('')}</svg>`;
const GUIDE = picture('Attack', {
  stick: [['Set', 'pick the hitter'], ['Hit', 'aim']], L1: [['Set', '4 in between']], R1: [['Set', '2 behind you, quick'], ['L1+R1', 'centre, quick'], ['R2', 'piston, 2 behind him']],
  tri: [['Set', 'quick'], ['Hit', 'tip']], o: [['Set', 'high']], x: [['Pass', 'early'], ['Hit', 'hard, on green']], sq: [['Set', 'medium'], ['Hit', 'placed']],
}) + picture('Defence', {
  stick: [['Block', 'move him'], ['Jump', 'turn the hands']], L1: [['Block', 'left man'], ['Again', 'middle helps']], R1: [['Block', 'right man'], ['Again', 'middle helps']],
  x: [['Block', 'jump'], ['Dig', 'early']],
}) + '<p class="keys">Serve: hold ✕ safe, □ float or △ jump, aim, and let go on red  ·  Triple block: L1 and R1 together</p>';
for (const el of document.querySelectorAll('.controls')) el.innerHTML = GUIDE;

for (const el of document.querySelectorAll('[data-open]')) el.addEventListener('click', () => open(el.dataset.open));
