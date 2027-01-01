// The screens around a match: home, choice of game, choice of side, pause and result. A pad, the keys and the mouse all move the
// same focus from one button to the next.
import { TEAMS, HOST } from './teams.js';
import { KIT } from './athletes.js';

const css = (n) => '#' + n.toString(16).padStart(6, '0');
export const panel = () => document.querySelector('.panel:not([hidden])'); // the one on top, if any
const buttons = () => [...panel().querySelectorAll('button:not(:disabled):not([hidden])')];
export function open(id) { // one at a time, and none without an id
  for (const el of document.querySelectorAll('.panel')) el.hidden = el.id !== id;
  document.activeElement?.blur();
  if (id) buttons()[0].focus();
}
// What a press does on a screen: 'ok', 'back', or -1 and 1 to move. 'up' and 'down' are the same, or a whole row on the wall of flags.
export function press(to) {
  const all = buttons(), at = all.indexOf(document.activeElement), row = all[at]?.closest('[data-cols]')?.dataset.cols ?? 1;
  const what = to === 'up' ? -row : to === 'down' ? +row : to;
  if (what === 'ok') (all[at] ?? all[0]).click();
  else if (what === 'back') panel().querySelector('[data-back]')?.click();
  else all[at < 0 ? 0 : Math.abs(what) > 1 ? Math.max(0, Math.min(all.length - 1, at + what)) : (at + what + all.length) % all.length].focus();
}
for (const el of document.querySelectorAll('.panel')) el.addEventListener('mouseover', (e) => { if (document.activeElement?.tagName !== 'INPUT') e.target.closest('button:not(:disabled)')?.focus({ preventScroll: true }); });

document.getElementById('sides').innerHTML = [HOST, 1 - HOST].map((club) => [TEAMS[club], club]).map(([t, club]) => `<button data-club="${club}" style="--kit:${css(KIT[club].jersey)}">
  <small>${club === HOST ? 'Home' : 'Away'}</small><img class="crest" src="${t.crest}" alt=""><strong>${t.name}</strong>
  <span><img src="${t.flag}" alt="">${t.city}, ${t.country}</span></button>`).join('');
// A picture of the pad: what the buttons in `labels` do. A label is a few lines, each
// [when, what], beside its button. The key of a keyboard shows under it.
const PLACE = { L1: [250, 60, 'M345 142V70H262'], R1: [750, 30, 'M655 142V40H738'], tri: [800, 140, 'M676 180L712 146H788'], o: [800, 225, 'M716 224H788'], x: [800, 310, 'M674 274L712 316H788'], sq: [800, 395, 'M614 246V401H788'], stick: [225, 395, 'M400 324L330 401H237'] };
const KEY = { L1: 'R', R1: 'F', tri: 'K', o: 'L', x: 'Space', sq: 'J', stick: 'WASD' };
const picture = (title, labels) => `<svg viewBox="-75 0 1150 480" role="img" aria-label="${title}">
  <text x="500" y="44" text-anchor="middle" font-size="30" font-weight="800" fill="#ffdf80">${title}</text>
  <g><rect x="330" y="118" width="86" height="40" rx="14" fill="${labels.L1 ? '#50aaff' : '#2a3d50'}"/><rect x="584" y="118" width="86" height="40" rx="14" fill="${labels.R1 ? '#50aaff' : '#2a3d50'}"/>
  <path d="M350 142H650C710 142 732 190 742 236L768 362C776 400 754 424 726 424C706 424 694 414 682 398L636 334H364L318 398C306 414 294 424 274 424C246 424 224 400 232 362L258 236C268 190 290 142 350 142Z" fill="#f4f4f0"/>
  <path d="M334 188h24v24h24v24h-24v24h-24v-24h-24v-24h24z" fill="#cfd6dd"/><circle cx="424" cy="296" r="36" fill="#101e2b"/><circle cx="424" cy="296" r="23" fill="${labels.stick ? '#50aaff' : '#cfd6dd'}"/><circle cx="576" cy="296" r="36" fill="#cfd6dd"/></g>
  ${[['tri', 654, 184, '<path d="M0-9L9 7H-9Z"/>', '#3dd6a0'], ['o', 694, 224, '<circle r="9"/>', '#ff6b5a'], ['x', 654, 264, '<path d="M-8-8L8 8M8-8L-8 8"/>', '#7da7ff'], ['sq', 614, 224, '<path d="M-8-8H8V8H-8Z"/>', '#ff8ac6']]
    .map(([k, x, y, d, ink]) => `<g transform="translate(${x} ${y})" opacity="${labels[k] ? 1 : 0.25}"><circle r="19" fill="#101e2b"/><g fill="none" stroke="${ink}" stroke-width="3.5">${d}</g></g>`).join('')}
  ${Object.entries(labels).map(([k, lines]) => { const [x, y, line] = PLACE[k], end = x < 500 ? 'end' : 'start';
    return `<path d="${line}" fill="none" stroke="#ffc23d" stroke-width="2"/>${lines.map(([when, what], i) => `<text x="${x}" y="${y + i * 28}" text-anchor="${end}" font-size="26" fill="#fff"><tspan fill="#9fb2c4">${when && when + ' '}</tspan><tspan font-weight="700">${what}</tspan></text>`).join('')}
    <text class="key" x="${x}" y="${y + lines.length * 28 - 4}" text-anchor="${end}" font-size="21" fill="#ffdf80">${KEY[k]}${lines.some(([when]) => when === 'R2') ? ', R2 is G' : ''}</text>`; }).join('')}</svg>`;
const GUIDE = picture('Basics', {
  stick: [['', 'Run and aim']], L1: [['', 'Blocker on the left']], R1: [['', 'Blocker on the right']],
  tri: [['', 'Tip']], o: [['', 'High set']], x: [['', 'Pass, set, hit, block']], sq: [['', 'Sharp angle']],
}) + '<p class="keys">Serve: hold ✕, aim, let go on red</p>';
for (const el of document.querySelectorAll('.controls')) el.innerHTML = GUIDE;

// The tutorial: one move a page, only its buttons lit, and when to press them.
const MOVES = [
  ['Quick centre', { L1: [['', 'Together']], R1: [['', 'Together']] }, 'Press while the pass is in the air. Your centre jumps early.'],
  ['Runs', { L1: [['', '4 in between']], R1: [['', '2 behind you'], ['R2', 'piston']] }, 'Press while the pass is in the air.'],
  ['The fake', { L1: [['1', 'send the centre']], R1: [['1', 'send the centre']], stick: [['2', 'point at a wing']], x: [['3', 'set him']] }, 'Their blocker jumps with your centre, and the wing is free.'],
  ['Sets', { tri: [['', 'Quick']], sq: [['', 'Medium']], o: [['', 'High']], stick: [['', 'Pick the hitter']] }, 'After a bad pass, set it high.'],
  ['The cut', { sq: [['', 'Sharp angle, off the hands']], stick: [['Across', 'short and wide'], ['Line', 'at the outside hand']] }, 'Across, it falls short of everybody. Down the line, it goes off the block and out.'],
  ['The block', { L1: [['Twice', 'middle helps']], R1: [['Twice', 'middle helps'], ['L1+R1', 'triple block']], stick: [['In the air', 'turn the hands']], x: [['', 'Jump']] }, 'Jump as he hits, on green.'],
  ['Serves', { x: [['Hold', 'safe']], sq: [['Hold', 'float']], tri: [['Hold', 'jump']], stick: [['', 'Aim']] }, 'The later you let go, the harder. Full power in a corner wins aces, and misses too. Pull back for a short one.'],
];
let page = 0, from = 'modes';
const $ = (id) => document.getElementById(id);
function turnTo(n) {
  if (n < 0 || n === MOVES.length) return open(from);
  page = n;
  const [title, labels, when] = MOVES[n];
  $('move').innerHTML = picture(title, labels);
  $('moveWhen').textContent = when;
  $('moveCount').textContent = `${n + 1} / ${MOVES.length}`;
  $('moveNext').textContent = n === MOVES.length - 1 ? 'Done' : 'Next';
}
$('moveNext').addEventListener('click', () => turnTo(page + 1));
$('moveBack').addEventListener('click', () => turnTo(page - 1));
for (const el of document.querySelectorAll('[data-tutorial]')) el.addEventListener('click', () => { from = el.closest('.panel').id; turnTo(0); open('tutorial'); });

for (const el of document.querySelectorAll('[data-open]')) el.addEventListener('click', () => open(el.dataset.open));
