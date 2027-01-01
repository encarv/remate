// Everything heard: the hall, the crowd, the ball, the whistle. Recordings are in assets/sounds/, their origin in assets/sounds/CREDITS.md.
import { setTarget, winsSet } from './sim.js';
import { LYRICS } from './lyrics.js';

const FILES = ['murmur', 'clap-1', 'clap-2', 'roar-1', 'roar-2', 'ooh', 'whistle', 'hit-1', 'hit-2', 'yell-1', 'yell-2', 'yell-3', 'menu', 'horn', 'bell-1', 'bell-2', 'pot-1', 'pot-2', 'pot-3', 'anthem-fr', 'anthem-pr'];
const LONG_RALLY = 6; // times the ball has gone over

// Marks the points worth going wild for, about one in four: an ace, a stuff block, a long rally, the end of a set. And in `bad`,
// how the losers threw it away, which is what their coach shouts about: nothing for a point the others simply won.
let last = null, side = -1, crossings = 0;
export const heat = () => Math.min(1, crossings / LONG_RALLY); // how long this rally is getting
export function judge(e, g) {
  if (e.type === 'serve') { last = e; side = e.team; crossings = 0; }
  if (e.type === 'touch' || e.type === 'block') {
    if (e.team !== side) crossings++;
    side = e.team;
    last = e;
  }
  if (e.type !== 'point') return;
  const ace = last?.type === 'serve' && e.inside && !e.fault, stuff = last?.type === 'block' && !!last.stuff && last.team === e.winner;
  const own = last?.team === 1 - e.winner; // the last to touch it are those who lost it
  e.bad = e.fault ? 'fault' : ace ? 'ace' : stuff ? 'stuffed' : e.inside || !own ? null : last.type === 'serve' ? 'serve' : ['spike', 'placed', 'tip'].includes(last.kind) ? 'out' : null;
  const over = winsSet(g, e.winner);
  e.close = !over && Math.min(...g.score) >= setTarget(g) - 5 && Math.abs(g.score[0] - g.score[1]) <= 2;
  e.near = [0, 1].map((t) => !over && winsSet(g, t, 1)); // who is one point from the set
  e.big = over || ace || stuff || crossings >= LONG_RALLY;
}

// The calderos: people of the home side bang pots, as in Puerto Rico. They are kept for a tight end of a set, a set point of theirs and a set they win,
// so that they mean something. `hits` is the clave, out of the `bar` steps of a bar. The crowd moves to the same count.
export const POTS = { wait: 1, step: 0.135, bar: 16, hits: [0, 3, 6, 10, 12] };
export const potsFor = (e, home) => (e.type === 'set' ? (e.winner === home ? 3 : 0) : e.type === 'point' && (e.close || e.near?.[home]) ? 2 : 0); // how many bars

let audio, out, hum, tune, silent = false, wanted = false;
const sounds = {};
// A browser starts sound only once somebody has touched the page, and a pad may not count, so every press tries again.
export function wake() {
  if (!audio) {
    audio = new AudioContext();
    out = audio.createDynamicsCompressor(); // the roar and a spike at once stay under the ceiling
    out.connect(audio.destination);
    for (const name of FILES) {
      fetch(`./assets/sounds/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b)).then((b) => {
        sounds[name] = b;
        if (name === 'menu') music(wanted);
        if (name !== 'murmur') return;
        const loop = new AudioBufferSourceNode(audio, { buffer: b, loop: true, loopStart: 0.5, loopEnd: 20.5 });
        hum = new GainNode(audio, { gain: 0.3 });
        loop.connect(hum).connect(out);
        loop.start();
      }).catch((err) => console.error(`sound ${name}`, err));
    }
  }
  if (audio.state === 'suspended' && !silent) audio.resume();
}
export function hush(on) { // while the game is paused
  silent = on;
  if (audio) on ? audio.suspend() : audio.resume();
}
// The tune of the screens before a match. It starts with the first press, once it has loaded, and fades out as the match begins.
export function music(on) {
  wanted = on;
  if (!sounds.menu) return;
  if (on && !tune) {
    const source = new AudioBufferSourceNode(audio, { buffer: sounds.menu, loop: true }), gain = new GainNode(audio, { gain: 0 });
    source.connect(gain).connect(out);
    source.start();
    tune = { source, gain };
  }
  tune?.gain.gain.setTargetAtTime(on ? 0.5 : 0, audio.currentTime, 0.35);
  if (on) return;
  tune?.source.stop(audio.currentTime + 2);
  tune = null;
}
// An anthem before the match, or silence without a name. It fades when he skips it.
let hymn = null;
// What the mouth of a singer does `now` seconds into the song: the vowel of the syllable, and how open. m, b and p start with the lips together.
export function voice(name, t) {
  const now = hymn ? audio.currentTime - hymn.at : t, words = LYRICS[name] ?? [], n = words.findLastIndex(([at]) => at <= now + 0.05);
  if (n < 0) return { vowel: 'aa', open: 0, long: false };
  const [from, word] = words[n], to = words[n + 1]?.[0] ?? from + 1.6, since = now - from, last = Math.min(to - from, 1.5), left = last - since;
  const vowel = /oi|a|an|en/.test(word) && !/on|ou|au/.test(word) ? 'aa' : /o|u/.test(word) ? 'oo' : 'ee', shut = /^[mbp]/i.test(word) ? 0.07 : 0;
  return { vowel, open: left <= 0 ? 0 : Math.min(1, Math.max(0, (since + 0.05 - shut) / 0.08)) * Math.min(1, 0.2 + Math.max(0, left) / 0.14) * (last > 0.45 ? 1 : 0.75), long: last > 0.9 && since > 0.35 };
}
// Fetches the anthem of a country. False when it cannot be had. Only the last one is kept, since each takes up to 30 MB once decoded.
export const known = (name) => !!sounds[name];
let latest = null; // a slow one that lands after it is not kept
export async function learn(url) {
  if (!audio) return false;
  latest = url;
  try { sounds[url] ??= await audio.decodeAudioData(await (await fetch(url)).arrayBuffer()); } catch (err) { console.warn('anthem', err); }
  for (const name in sounds) if (name.startsWith('https') && name !== latest) delete sounds[name];
  return known(url);
}
export function anthem(name) {
  hymn?.gain.gain.setTargetAtTime(0, audio.currentTime, 0.15);
  hymn?.source.stop(audio.currentTime + 1);
  hymn = null;
  if (!name || !sounds[name]) return;
  const source = new AudioBufferSourceNode(audio, { buffer: sounds[name] }), gain = new GainNode(audio, { gain: 0.9 });
  source.connect(gain).connect(out);
  source.start();
  hymn = { source, gain, at: audio.currentTime };
}
export const applause = () => { play('clap-1', 0.7, { pan: -0.5 }); play('clap-2', 0.7, { pan: 0.5, wait: 0.1 }); };
if (globalThis.addEventListener) for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake);

function play(name, vol, { rate = 1, pan = 0, wait = 0, secs = 0, buffer = sounds[name] } = {}) { // with `secs` it is cut short
  if (!buffer || audio?.state !== 'running') return;
  const s = new AudioBufferSourceNode(audio, { buffer, playbackRate: rate });
  const gain = new GainNode(audio, { gain: vol }), at = audio.currentTime + wait;
  s.connect(gain).connect(new StereoPannerNode(audio, { pan })).connect(out);
  s.start(at);
  if (!secs) return;
  gain.gain.setValueAtTime(vol, at + secs - 0.04);
  gain.gain.linearRampToValueAtTime(0, at + secs);
  s.stop(at + secs);
}
const near = (v, by) => v * (1 + (Math.random() - 0.5) * by); // no two alike
const hit = (vol, rate) => play(Math.random() < 0.5 ? 'hit-1' : 'hit-2', vol, { rate: near(rate, 0.12) });

const aside = (by) => (Math.random() * 2 - 1) * by;
// One air horn somewhere in the stands: [when, how long] for each blast.
function horn(blasts, vol, wait) {
  const pan = aside(0.8), rate = near(1, 0.22);
  for (const [at, secs] of blasts) play('horn', vol, { rate, pan, wait: wait + at, secs });
}
const TOOTS = [[0, 0.13], [0.2, 0.13], [0.4, 0.6]];
// The drums of the stands, all match long, after a plena: a low pandero that holds the beat, a middle one that answers, a small one that plays around them,
// and a güiro. The drums are made here, since no free recording of a plena was found. Everything else in rhythm falls on their steps.
let beat = null; // { step, at }: the next step, and when it sounds
let potsFrom = Infinity, potsTo = 0; // when the calderos play
const drum = {};
function skins() {
  const make = (secs, f) => {
    const b = audio.createBuffer(1, audio.sampleRate * secs, audio.sampleRate), d = b.getChannelData(0);
    for (let i = 0, turn = 0; i < d.length; i++) { const t = i / audio.sampleRate; d[i] = f(t, (hz) => Math.sin(turn += hz / audio.sampleRate * Math.PI * 2)); }
    return b;
  };
  const noise = () => Math.random() * 2 - 1, skin = (hz, long) => make(long * 5, (t, tone) => tone(hz * (1 + 0.6 * Math.exp(-t * 60))) * Math.exp(-t / long) * 0.8 + noise() * Math.exp(-t * 180) * 0.35);
  Object.assign(drum, { low: skin(92, 0.13), mid: skin(168, 0.08), high: skin(310, 0.05), slap: make(0.12, (t) => noise() * Math.exp(-t * 55) * 0.7), scrape: make(0.11, (t) => noise() * (Math.sin(t * 900) > 0 ? 1 : 0.1) * Math.exp(-t * 22) * 0.5) });
}
const PLENA = { low: [0, 6, 8], mid: [3, 4, 11, 12], slap: [4, 12], scrape: [0, 2, 4, 6, 8, 10, 12, 14] };
// Called every frame. `level` from 0 to 1 is how worked up the hall is: the beat alone, then everything.
export function drums(level) {
  if (audio?.state !== 'running') return;
  if (!drum.low) skins();
  const now = audio.currentTime;
  if (!beat || beat.at < now - 0.3) beat = { step: 0, at: now + 0.05 };
  for (; beat.at < now + 0.15; beat = { step: beat.step + 1, at: beat.at + POTS.step }) {
    const s = beat.step % POTS.bar, wait = Math.max(0, beat.at - now), strike = (name, vol, pan, rate = 1) => play(name, near(vol, 0.25), { rate: near(rate, 0.03), pan, wait, buffer: drum[name] });
    if (level > 0) {
      if (PLENA.low.includes(s)) strike('low', 0.3 + 0.3 * level, -0.35);
      if (level > 0.25 && PLENA.mid.includes(s)) strike('mid', 0.15 + 0.25 * level, 0.3);
      if (level > 0.25 && PLENA.scrape.includes(s)) strike('scrape', s % 4 ? 0.05 : 0.1, 0.55);
      if (level > 0.5 && (PLENA.slap.includes(s) || Math.random() < 0.3 * level)) strike('high', 0.12 + 0.2 * level, -0.1, Math.random() < 0.5 ? 1 : 1.12);
      if (level > 0.7 && POTS.hits.includes(s)) strike('slap', 0.35 * level, 0.1); // the hands of the crowd, on the clave
    }
    if (beat.at > potsFrom && beat.at < potsTo && POTS.hits.includes(s)) for (let i = 0; i < 5; i++) // five of them, never quite together
      play(`pot-${1 + (i % 3)}`, 0.22 + 0.12 * Math.random(), { rate: 0.8 + i * 0.09, pan: (i - 2) * 0.35, wait: wait + Math.random() * 0.03 });
  }
}
// Where the drums are in their bar, for the crowd to move with them. Without sound the clock will do.
export const inBar = (time) => (audio?.state === 'running' && beat ? beat.step - (beat.at - audio.currentTime) / POTS.step + POTS.bar : time / POTS.step) % POTS.bar;
function calderos(bars) {
  if (!audio) return;
  potsFrom = audio.currentTime + POTS.wait;
  potsTo = potsFrom + bars * POTS.bar * POTS.step;
}
function cowbell(wait) {
  const pan = aside(0.8);
  for (let i = 0; i < 8; i++) play(`bell-${1 + (i % 2)}`, i % 2 ? 0.16 : 0.26, { rate: near(1, 0.03), pan, wait: wait + i * POTS.step * 2 });
}

export function blip(freq, dur, vol) { // the game speaking to the player, not the hall
  if (audio?.state !== 'running') return;
  const o = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
  o.type = 'triangle';
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(gain).connect(out);
  o.start(t);
  o.stop(t + dur);
}

// What an event of the game sounds like. The hall is for the team that plays at home.
export function hear(e, home = 0) {
  if (e.type === 'touch') {
    if (e.kind === 'spike') {
      hit(0.45 + e.speed * 0.022, 1);
      if (e.pure) { hit(1.3, 0.62); blip(120, 0.16, 0.8); } // right on time: a deep one under it
      if (e.smash) { hit(1.5, 0.5); play('', 1.3, { buffer: drum.low, rate: 0.55 }); play(e.team === home ? 'roar-2' : 'ooh', 0.8, { wait: 0.05 }); }
    }
    else if (e.kind === 'set' || e.kind === 'tip') hit(0.14, 1.35);
    else hit(0.34, 0.85);
  } else if (e.type === 'set' && e.winner === home) { calderos(potsFor(e, home)); horn([[0, 1.1]], 0.4, 0.2); horn(TOOTS, 0.35, 1); }
  else if (e.type === 'whistle') play('whistle', 0.45, { rate: near(1.06, 0.03), pan: -0.3, secs: 0.45 });
  else if (e.type === 'match' && e.winner === home) for (let i = 0; i < 4; i++) horn(i % 2 ? TOOTS : [[0, 1.2]], 0.35, 1.8 + i * 0.7);
  else if (e.type === 'serve') hit(0.4 + e.speed * 0.018, 0.95);
  else if (e.type === 'block') {
    hit(0.5 + 0.4 * e.hard, 0.75);
    if (e.stuff && e.hard > 0.5) { hit(1.5, 0.55); blip(95, 0.22, 0.9); play(e.team === home ? 'roar-1' : 'ooh', 0.8, { wait: 0.05 }); } // the door is shut
  } else if (e.type === 'peluche') { hit(1.6, 1.15); play('ooh', 0.9, { rate: 0.95 }); play('roar-2', 0.9, { wait: 0.25 }); horn(TOOTS, 0.45, 0.5); horn([[0, 0.9]], 0.35, 1.1); }
  else if (e.type === 'open') play('ooh', 0.35, { rate: 1.25 }); // nobody is up in front of him, and they see it
  else if (e.type === 'net') hit(0.25, 0.5);
  else if (e.type === 'dive' && crossings > 2) play('ooh', 0.3, { rate: near(1, 0.1) });
  else if (e.type === 'point') {
    if (!e.fault) hit(0.35, 0.6); // the ball on the floor
    play('whistle', 0.5, { rate: near(1, 0.03), pan: -0.3, wait: 0.12 });
    const ours = e.winner === home, clap = e.big ? 0.6 : 0.75;
    play('clap-1', ours ? clap : clap * 0.45, { rate: near(1, 0.1), pan: -0.5, wait: 0.3 });
    play('clap-2', ours ? clap : clap * 0.45, { rate: near(1, 0.1), pan: 0.5, wait: 0.42 });
    if (e.bad && !ours) play(`yell-${1 + Math.floor(Math.random() * 3)}`, 0.7, { rate: near(1, 0.12), pan: 0.6, wait: 0.55 }); // his coach, from the right
    if (e.big && ours) play(Math.random() < 0.5 ? 'roar-1' : 'roar-2', 1, { rate: near(1, 0.06), wait: 0.15 });
    else if (e.big) play('ooh', 0.6, { wait: 0.1 });
    const pots = potsFor(e, home);
    if (pots) calderos(pots);
    if (ours && e.big) { horn(TOOTS, 0.4, 0.35); horn([[0, 0.8]], 0.3, 0.9); } else if (ours && Math.random() < 0.2) horn([[0, 0.35]], 0.28, 0.4);
    if (!pots && Math.random() < (ours ? 0.2 : 0.5)) cowbell(ours ? 0.6 : 1.4); // the other side is about to serve, and they know it
  }
  if (hum) hum.gain.setTargetAtTime(0.3 + 0.06 * Math.min(crossings, 8), audio.currentTime, 0.8); // the longer the rally, the louder the hall
}
