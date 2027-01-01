// Claim your flag: the flag a player holds on the home screen, the choice of a country, and the card to share it with. The country he
// chooses is his to play as (`mine()`). The countries are in nations.js, the scene around the pole in show.js.
import * as THREE from 'three';
import { TEAMS } from './teams.js';
import { CLUB, CODES, flagUrl, nameOf, nation } from './nations.js';
import { open, panel } from './menu.js';
import { anthem, learn, music } from './sound.js';

const $ = (id) => document.getElementById(id);
const W = 1200, H = 675; // the card, as X shows it
const LONG = 1.75, TALL = 1.17, TOP = 3.25; // the cloth, and the pole, in metres

// --- the flag on its pole ---
export function buildFlag(scene) {
  const empty = document.createElement('canvas'), x = empty.getContext('2d');
  Object.assign(empty, { width: 900, height: 600 });
  x.fillStyle = '#ffffff24';
  x.fillRect(0, 0, 900, 600);
  x.strokeStyle = '#ffffff30';
  for (let i = 30; i < 900; i += 30) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 600); x.moveTo(0, i); x.lineTo(900, i); x.stroke(); }
  Object.assign(x, { strokeStyle: '#ffdf80', lineWidth: 14 });
  x.setLineDash([52, 32]);
  x.strokeRect(16, 16, 868, 568);
  const picture = (c) => Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
  const blank = picture(empty), geo = new THREE.PlaneGeometry(LONG, TALL, 36, 10).translate(LONG / 2, -TALL / 2, 0), flat = geo.attributes.position.array.slice();
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: blank, side: THREE.DoubleSide, roughness: 0.85, transparent: true }));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, TOP, 12).translate(0, TOP / 2, 0), new THREE.MeshStandardMaterial({ color: 0xd9a62e, metalness: 0.5, roughness: 0.35 }));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12).translate(0, TOP + 0.03, 0), pole.material);
  const all = new THREE.Group();
  cloth.position.y = TOP - 0.06;
  cloth.castShadow = pole.castShadow = true;
  cloth.frustumCulled = false;
  all.add(cloth, pole, tip);
  all.visible = false;
  scene.add(all);
  return {
    all,
    middle: (to) => to.set(all.position.x + LONG / 2, TOP - 0.06 - TALL / 2, all.position.z),
    hoist(canvas) {
      if (cloth.material.map !== blank) cloth.material.map.dispose();
      cloth.material.map = canvas ? picture(canvas) : blank;
      cloth.castShadow = !!canvas;
    },
    tick(t) { // it hangs from the pole, so the free end moves most
      const at = geo.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const u = flat[i * 3] / LONG, y = flat[i * 3 + 1];
        at.setXYZ(i, u * LONG * 0.97, y - 0.07 * u * u + 0.025 * u * Math.sin(u * 8 - t * 3), (Math.sin(u * 7.5 - t * 3.4 + y * 0.9) * 0.1 + Math.sin(u * 13 - t * 5.1 - y * 2) * 0.03) * Math.min(1, u * 2.2));
      }
      at.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

// --- what he has claimed, kept in the browser ---
const kept = (key, value) => { try { return value === undefined ? localStorage.getItem(key) : localStorage.setItem(key, value); } catch { return null; } }; // a private window may refuse
let own = null, tried = null;
export const mine = () => own;

const logo = Object.assign(new Image(), { src: 'assets/logos/remate.svg' });
const address = document.querySelector('meta[property="og:url"]').content;
let card = null; // { blob, name, text }, once it is drawn
function draw(photo, n) {
  const c = $('cardPicture'), x = c.getContext('2d');
  x.drawImage(photo, 0, 0, W, H);
  const shade = (y0, y1, a, b) => { const s = x.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, a); s.addColorStop(1, b); x.fillStyle = s; x.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
  shade(H, 330, '#08131ef8', '#08131e00');
  const corner = x.createRadialGradient(110, 90, 90, 110, 90, 400); // the logo on the dark, and the flag in the light
  corner.addColorStop(0, '#08131eff');
  corner.addColorStop(0.35, '#08131ef0');
  corner.addColorStop(1, '#08131e00');
  x.fillStyle = corner;
  x.fillRect(0, 0, 520, 500);
  x.drawImage(logo, 44, 30, 132, 140);
  x.textBaseline = 'alphabetic';
  x.textAlign = 'left';
  x.fillStyle = '#fff';
  x.font = '800 78px "Avenir Next", "Helvetica Neue", sans-serif';
  x.fillText(`TEAM ${n.team.name.toUpperCase()}`, 50, 582, 760);
  x.font = '600 29px "Avenir Next", "Helvetica Neue", sans-serif';
  x.fillText(address.replace(/^https:\/\/|\/$/g, ''), 53, 630);
  x.fillStyle = '#ffdf80';
  x.fillRect(856, 548, 296, 82);
  x.fillStyle = '#101e2b';
  x.textAlign = 'center';
  x.font = '800 28px "Avenir Next", "Helvetica Neue", sans-serif';
  x.fillText('GET YOUR FLAG', 1004, 599);
  c.setAttribute('aria-label', `Team ${n.team.name}, Remate Volleyball`);
  return new Promise((done) => c.toBlob(done, 'image/png'));
}

// `represent` dresses the team on the home screen for a country, or for none, and `photo` films the card.
export function buildClaim({ represent, photo }) {
  let wanted = null, later = 0;
  const say = (text) => { $('cardNote').textContent = text; };
  const label = () => {
    $('claim').classList.toggle('empty', !own);
    $('claim').innerHTML = own ? 'Change flag' : '<b>+</b> Claim your flag';
    $('mine')?.remove();
    if (!own || own.code in CLUB) return;
    $('sides').insertAdjacentHTML('afterbegin', `<button id="mine" style="--kit:#${own.kit.jersey.toString(16).padStart(6, '0')};--ink:#${own.kit.trim.toString(16).padStart(6, '0')}"><small>Your team</small><img class="crest" src="${own.team.flag}" alt=""><strong>${own.team.name}</strong><span>At home</span></button>`);
  };
  const keep = (n) => { own = n; kept('remate.flag', n.code); label(); };
  async function pick(code) {
    clearTimeout(later);
    wanted = code;
    $('flagNote').textContent = '';
    const n = await nation(code).catch(() => null);
    if (wanted !== code || panel()?.id !== 'flags') return; // he chose another, or left
    if (!n) { $('flagNote').textContent = 'That flag did not load. Try again.'; return; }
    tried = n;
    keep(n);
    represent(n);
    music(false);
    anthem(null);
    const song = n.team.anthem?.[0];
    if (song) learn(song).then((ok) => { if (ok && tried === n && ['flags', 'card'].includes(panel()?.id)) anthem(song); });
    later = setTimeout(show, 1900, n); // once it has flown a moment
  }
  async function show(n) {
    if (panel()?.id !== 'flags') return;
    card = null;
    $('share').disabled = $('download').disabled = true;
    $('cardPlay').textContent = `Play as ${n.team.name}`;
    $('cardTitle').textContent = `Team ${n.team.name}`;
    say('');
    const blob = await draw(photo(), n);
    if (tried !== n || panel()?.id !== 'flags') return;
    card = { blob, name: `remate-${n.code}.png`, text: `Team ${n.team.name}! Who do you play for? Remate Volleyball, free in your browser:` };
    $('share').disabled = $('download').disabled = false;
    open('card');
  }
  function save() {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(card.blob), download: card.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  }
  $('share').addEventListener('click', async () => {
    const copied = await (async () => navigator.clipboard.write([new ClipboardItem({ 'image/png': card.blob })]))().then(() => true, () => false);
    if (!copied) save();
    const post = `https://x.com/intent/post?text=${encodeURIComponent(card.text)}&url=${encodeURIComponent(address)}`, w = window.open(post, '_blank');
    if (w) w.opener = null;
    say(`${copied ? `The card is copied. Press ${/Mac/.test(navigator.userAgent) ? 'Cmd' : 'Ctrl'}+V in your post.` : 'The card is downloaded. Add it to your post.'} ${w ? '' : 'X did not open, allow pop-ups and share again.'}`);
  });
  $('download').addEventListener('click', () => { save(); say('Downloaded.'); });

  // The wall of flags, his own region first.
  const here = navigator.language.split('-')[1]?.toLowerCase(), wall = $('wall');
  const list = CODES.map((code) => [code, nameOf(code)]).sort(([a, n], [b, m]) => (b === here) - (a === here) || n.localeCompare(m));
  wall.innerHTML = list.map(([code, name]) => `<button data-code="${code}"><img loading="lazy" src="${flagUrl(code)}" alt=""><span>${name}</span></button>`).join('');
  wall.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(b.dataset.code); });
  const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  $('find').addEventListener('input', () => {
    const q = plain($('find').value.trim());
    let any = false;
    for (const b of wall.children) any = !(b.hidden = !(plain(b.textContent).includes(q) || b.dataset.code === q)) || any;
    $('flagNote').textContent = any ? '' : 'No flag by that name';
    wall.scrollTop = 0;
  });
  // Leaving: the anthem stops.
  const leave = () => {
    clearTimeout(later);
    wanted = null;
    if (tried) { anthem(null); music(true); }
    tried = null;
    represent(own);
  };
  $('flagsBack').addEventListener('click', leave);
  $('cardDone').addEventListener('click', leave);
  $('cardPlay').addEventListener('click', leave);
  label();
  const code = kept('remate.flag');
  if (CODES.includes(code)) nation(code).then((n) => { if (!tried && !own) { keep(n); represent(n); } }).catch((err) => console.warn('flag', err));
}
