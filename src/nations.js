// Every country a player can claim: its flag, a kit made from the flag's colours, and its anthem. A country takes the place of the home club, `field()`.
// Flags are flag-icons (MIT), anthems are played from Wikimedia Commons, mostly the United States Navy Band: see assets/sounds/CREDITS.md.
import { TEAMS, HOST } from './teams.js';
import { KIT, LIBERO } from './athletes.js';

export const CODES = `af ax al dz as ad ao ai ag ar am aw au at az bs bh bd bb by be bz bj bm bt bo bq ba bw br bn bg bf bi cv kh cm ca ky cf td cl cn cx cc co km ck cr hr cu cw cy cz ci cd dk dj dm do ec eg sv gq er ee sz et fk fo fm fj fi fr gf pf ga gm ge de gh gi gr gl gd gp gu gt gg gn gw gy ht va hn hk hu is in id ir iq ie im il it jm jp je jo kz ke ki kw kg la lv lb ls lr ly li lt lu mo mg mw my mv ml mt mh mq mr mu yt mx md mc mn me ms ma mz mm na nr np nl nc nz ni ne ng nu nf kp mk mp no pk pw pa pg py pe ph pn pl pt pr qa cg ro ru rw re bl sh kn lc mf pm vc ws sm st sa sn rs sc sl sg sx sk si sb so za kr ss es lk ps sd sr se ch sy tw tj tz th tl tg tk to tt tn tm tc tv tr ug ua ae gb us uy uz vu ve vn vg vi wf eh ye zm zw om xk gb-eng gb-sct gb-wls`.split(/\s+/);
export const CLUB = { fr: 0, pr: 1 }; // the two clubs of the game already play for these
// shortcut: each anthem is fetched from Commons as it is needed, host them ourselves if the game is sold or they slow down. [file, seconds]
const ANTHEMS = {
  ad: ["5/5b/El_Gran_Carlemany.ogg", 66.3],
  ae: ["9/92/UAE_national_anthem.ogg", 48.5],
  ag: ["2/27/Antigua_and_Barbuda_National_Anthem.ogg", 60.7],
  ai: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  al: ["5/52/Hymni_i_Flamurit_instrumental.ogg", 65.9],
  am: ["c/c7/Mer_Hayrenik_instrumental.ogg", 28.0],
  ao: ["d/dd/Angolan-National-Anthem-_US-Navy-Band.ogg", 81.9],
  ar: ["e/ec/Himno_Nacional_Argentino_short_instrumental.ogg", 65.9],
  as: ["6/65/Star_Spangled_Banner_instrumental.ogg", 78.3],
  at: ["7/7c/Land_der_Berge_Land_am_Strome_instrumental.ogg", 89.5],
  au: ["a/a6/U.S._Navy_Band,_Advance_Australia_Fair_(instrumental).ogg", 54.4],
  aw: ["9/92/Aruba_Dushi_Tera_instrumental.ogg", 126.6],
  az: ["9/91/National_Anthem_of_the_Republic_of_Azerbaijan_instrumental.ogg", 132.0],
  bb: ["9/95/United_States_Navy_Band_-_In_Plenty_and_In_Time_of_Need.ogg", 78.6],
  bd: ["7/7d/Amar_Sonar_Bangla_instrumental_by_US_Navy_Band.oga", 134.8],
  be: ["e/e8/La_Brabançonne.oga", 63.1],
  bf: ["b/b0/National_anthem_of_Burkina_Faso.oga", 107.2],
  bg: ["a/a2/Bulgarian_national_anthem_(abridged),_performed_by_the_United_States_Navy_Band.mp3", 73.4],
  bh: ["2/21/Bahraini_Anthem.ogg", 49.4],
  bi: ["7/71/Burundi_Bwacu_instrumental.ogg", 109.7],
  bj: ["7/74/L'Aube_Nouvelle.ogg", 67.8],
  bl: ["3/30/La_Marseillaise.ogg", 79.3],
  bm: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  bn: ["d/d4/Brunei_anthem.ogg", 62.6],
  bo: ["5/54/Himno_Nacional_de_Bolivia_instrumental.ogg", 100.6],
  bq: ["2/2e/United_States_Navy_Band_-_Het_Wilhelmus.ogg", 48.6],
  br: ["9/9b/Hino_Nacional_Brasileiro_instrumental.ogg", 112.8],
  bs: ["3/37/March_On_Bahamaland_instrumental.ogg", 74.8],
  bw: ["c/cb/United_States_Navy_Band_-_Fatshe_leno_la_rona.ogg", 56.5],
  by: ["4/46/My_Belarusy.ogg", 115.6],
  bz: ["0/00/Land_of_the_Free_instrumental.ogg", 162.4],
  ca: ["b/b4/United_States_Navy_Band_-_O_Canada.ogg", 78.9],
  cc: ["a/a6/U.S._Navy_Band,_Advance_Australia_Fair_(instrumental).ogg", 54.4],
  cf: ["f/f1/Central_African_Republic_Anthem_played_by_the_US_Navy_Band.ogg", 65.6],
  cg: ["d/dc/National_anthem_of_the_Republic_of_the_Congo.oga", 75.3],
  ch: ["0/00/Swiss_Psalm.ogg", 84.3],
  ck: ["c/c3/National_Anthem_of_the_Cook_Islands.ogg", 65.5],
  cl: ["6/6e/United_States_Navy_Band_-_National_Anthem_of_Chile.ogg", 122.4],
  cn: ["b/b9/March_of_the_Volunteers_instrumental.ogg", 43.9],
  co: ["5/55/United_States_Navy_Band_-_¡Oh,_gloria_inmarcesible!.ogg", 160.9],
  cr: ["7/79/Costa_Rica_National_Anthem.ogg", 110.0],
  cu: ["c/cf/United_States_Navy_Band_-_La_Bayamesa.ogg", 70.2],
  cv: ["b/b6/Cântico_da_Liberdade_(instrumental).ogg", 71.2],
  cw: ["7/7a/Curacaoanthem.ogg", 93.7],
  cx: ["a/a6/U.S._Navy_Band,_Advance_Australia_Fair_(instrumental).ogg", 54.4],
  cy: ["d/db/Hymn_to_liberty_instrumental.oga", 45.3],
  cz: ["3/3a/Kde_domov_můj.ogg", 64.7],
  de: ["a/a6/National_Anthem_of_Germany.ogg", 74.1],
  dj: ["b/bf/The_Djiboutian_anthem.ogg", 47.7],
  dk: ["0/06/United_States_Navy_Band_-_Der_er_et_yndigt_land.ogg", 79.4],
  dm: ["9/9a/National_Anthem_of_Dominica_by_US_Navy_Band.ogg", 49.0],
  do: ["b/bb/Dominican_Republic_National_Anthem.ogg", 96.8],
  dz: ["4/48/Kassaman_instrumental.ogg", 73.2],
  ec: ["c/c5/Ecuadorian_national_anthem_(abridged).ogg", 84.9],
  ee: ["5/52/US_Navy_band_-_National_anthem_of_Estonia.ogg", 31.8],
  eg: ["f/f2/Bilady,_Bilady,_Bilady.ogg", 85.8],
  er: ["4/4f/National_Anthem_of_Eritrea_by_US_Navy_Band.ogg", 119.0],
  es: ["c/c8/Marcha_Real-Royal_March_by_US_Navy_Band.ogg", 61.9],
  et: ["8/83/Wedefit_Gesgeshi_Widd_Innat_Ittyoppya.ogg", 83.6],
  fi: ["6/61/United_States_Navy_Band_-_Maamme.ogg", 46.4],
  fj: ["c/ca/Fiji_National_Anthem.ogg", 86.2],
  fk: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  fm: ["6/6e/Micronesia_National_Anthem.ogg", 35.7],
  fo: ["b/b1/Tú_alfagra_land_mítt.ogg", 69.8],
  ga: ["f/fc/La_Concorde.ogg", 104.8],
  gb: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  "gb-eng": ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  gd: ["7/76/HailGrenada.ogg", 77.3],
  ge: ["b/b6/Georgian_national_anthem.oga", 85.7],
  gf: ["3/30/La_Marseillaise.ogg", 79.3],
  gg: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  gh: ["4/43/National_Anthem_of_Ghana.ogg", 57.1],
  gi: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  gm: ["0/05/For_The_Gambia_Our_Homeland_(instrumental).ogg", 79.9],
  gn: ["3/3c/Liberté.oga", 72.3],
  gp: ["3/30/La_Marseillaise.ogg", 79.3],
  gq: ["2/2c/Equatorial_Guinea's_national_anthem,_performed_by_the_United_States_Navy_Band.oga", 113.5],
  gr: ["d/db/Hymn_to_liberty_instrumental.oga", 45.3],
  gt: ["8/8f/National_anthem_of_Guatemala,_by_the_U.S._Navy_Band.oga", 97.6],
  gu: ["6/65/Star_Spangled_Banner_instrumental.ogg", 78.3],
  gy: ["8/85/National_Anthem_of_Guyana.ogg", 53.3],
  hk: ["b/b9/March_of_the_Volunteers_instrumental.ogg", 43.9],
  hn: ["b/b3/Honduras_National_Anthem.ogg", 166.6],
  hr: ["d/df/Lijepa_nasa_domovino_instrumental.ogg", 59.4],
  ht: ["4/4f/Haiti_National_Anthem.ogg", 36.9],
  hu: ["6/63/Hu-magyarhimnusz.ogg", 93.3],
  id: ["1/1e/Indonesia_Raya_instrumental.ogg", 109.1],
  ie: ["7/7c/United_States_Navy_Band_-_Amhrán_na_bhFiann.ogg", 59.5],
  il: ["2/26/Hatikvah_instrumental.ogg", 74.2],
  im: ["9/99/Arrane_Ashoonagh_Vannin.ogg", 41.3],
  in: ["9/94/Jana_Gana_Mana_instrumental.ogg", 63.7],
  iq: ["1/16/United_States_Navy_Band_-_Mawtini.ogg", 105.3],
  ir: ["f/f2/Sorud-e_Mellí-e_Yomhurí-e_Eslamí-e_Irán_(instrumental).oga", 55.9],
  is: ["4/4b/Lofsöngur.ogg", 99.3],
  it: ["b/b1/National_anthem_of_Italy_-_U.S._Navy_Band_(short_version).ogg", 82.1],
  je: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  jm: ["7/7a/\"Jamaica,_Land_We_Love\",_performed_by_the_United_States_Navy_Band.oga", 80.8],
  jo: ["e/ee/National_anthem_of_Jordan_instrumental.ogg", 36.5],
  jp: ["a/a3/Kimi_ga_Yo_instrumental.ogg", 58.7],
  ke: ["4/49/National_Anthem_of_Kenya.ogg", 41.0],
  kg: ["b/b5/National_Anthem_of_Kyrgyzstan.ogg", 123.3],
  kh: ["a/af/United_States_Navy_Band_-_Nokoreach.ogg", 90.1],
  km: ["a/ad/National_anthem_of_the_Comoros,_performed_by_the_U.S._Navy_Band.oga", 96.7],
  kn: ["3/3f/United_States_Navy_Band_-_O_Land_of_Beauty.ogg", 62.8],
  kr: ["0/0c/The_National_Anthem_of_the_Republic_of_Korea.ogg", 57.4],
  kw: ["d/d4/National_anthem_of_Kuwait_(instrumental).ogg", 34.6],
  ky: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  kz: ["6/62/National_Anthem_of_Kazakhstan_(Instrumental).ogg", 103.1],
  la: ["e/ee/National_Anthem_of_Laos.ogg", 50.3],
  lb: ["d/d4/National_Anthem_of_Lebanon.ogg", 50.6],
  lc: ["6/6f/National_Anthem_of_Saint_Lucia.ogg", 43.0],
  li: ["6/61/Oben_am_jungen_Rhein,_by_the_U.S._Navy_Band.ogg", 84.2],
  lk: ["8/8c/Sri_Lankan_national_anthem,_performed_by_the_United_States_Navy_Band.oga", 173.4],
  lr: ["6/65/Liberia_National_Anthem.ogg", 88.2],
  ls: ["d/da/National_anthem_of_Lesotho,_performed_by_the_U.S._Navy_Band.ogg", 43.2],
  lt: ["a/ab/Tautiška_giesme_instrumental.oga", 107.2],
  lu: ["f/f6/Ons_Heemecht.ogg", 83.5],
  lv: ["5/55/Latvian_National_Anthem.ogg", 105.1],
  ly: ["1/1d/Libya,_Libya,_Libya_instrumental.ogg", 67.6],
  ma: ["3/3f/National_Anthem_of_Morocco.ogg", 67.7],
  mc: ["c/c2/Monaco_National_Anthem.ogg", 77.5],
  md: ["a/ad/Imnul_Republicii_Moldova_US_NAVY.ogg", 71.0],
  me: ["a/a2/National_Anthem_of_Montenegro.ogg", 125.1],
  mf: ["3/30/La_Marseillaise.ogg", 79.3],
  mg: ["d/dd/Ry_Tanindrazanay_malala_ô!_(instrumental).ogg", 62.2],
  mh: ["a/a3/National_Anthem_of_Marshall_Islands_by_US_Navy_Band.ogg", 138.3],
  ml: ["f/f7/Malian_national_anthem,_performed_by_the_United_States_Navy_Band.oga", 78.8],
  mm: ["d/db/U.S._Navy_Band_-_Kaba_Ma_Kyei.oga", 39.3],
  mo: ["b/b9/March_of_the_Volunteers_instrumental.ogg", 43.9],
  mp: ["3/34/Regional_anthem_of_the_Northern_Mariana_Islands,_performed_by_the_United_States_Navy_Band.oga", 87.6],
  mq: ["3/30/La_Marseillaise.ogg", 79.3],
  mr: ["9/93/United_States_Navy_Band_-_Bilāda_l-ʾubāti_l-hudāti_l-kirām.ogg", 86.6],
  ms: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  mt: ["6/6d/Malta_National_Anthem.ogg", 48.8],
  mu: ["7/75/Motherland_(instrumental).ogg", 58.8],
  mv: ["c/c4/Gaumii_salaam.ogg", 68.0],
  mw: ["d/dd/Malawian_national_anthem.oga", 51.9],
  mx: ["9/9d/Himno_Nacional_Mexicano_instrumental.ogg", 101.7],
  my: ["e/ee/Negaraku_instrumental.ogg", 58.6],
  mz: ["9/9f/Mozambican_national_anthem,_performed_by_the_United_States_Navy_Band.wav", 60.9],
  na: ["4/40/Namibia,_Land_of_the_Brave_(OGG).ogg", 88.4],
  nc: ["3/30/La_Marseillaise.ogg", 79.3],
  ne: ["1/10/THE_HONOR_OF_THE_FATHERLAND.ogg", 108.4],
  nf: ["a/a6/U.S._Navy_Band,_Advance_Australia_Fair_(instrumental).ogg", 54.4],
  ng: ["2/26/Nigeria_We_Hail_Thee.ogg", 88.1],
  ni: ["d/db/National_Anthem_of_Nicaragua_by_US_Navy_Band.ogg", 56.3],
  nl: ["2/2e/United_States_Navy_Band_-_Het_Wilhelmus.ogg", 48.6],
  no: ["f/f6/Norway_(National_Anthem).ogg", 62.2],
  nr: ["c/c0/Nauru_Bwiema.ogg", 78.9],
  nu: ["4/48/Ko_e_Iki_he_Lagi_-_Anthem_of_Niue_(Instrumental).ogg", 63.2],
  nz: ["d/d6/God_Defend_New_Zealand_instrumental.ogg", 62.9],
  om: ["5/5a/Peace_to_the_Sultan_(نشيد_السلام_السلطاني).ogg", 113.9],
  pa: ["4/4a/Panama_National_Anthem.ogg", 109.8],
  pe: ["f/fe/National_Anthem_of_Peru.ogg", 57.0],
  pf: ["3/30/La_Marseillaise.ogg", 79.3],
  pg: ["2/29/O_Arise,_All_You_Sons_(instrumental).ogg", 57.8],
  ph: ["2/2b/Lupang_Hinirang_instrumental.ogg", 62.0],
  pk: ["3/3a/Pakistani_national_anthem_-_United_States_Navy_Band.ogg", 82.2],
  pl: ["b/b1/Mazurek_Dabrowskiego.ogg", 42.8],
  pm: ["3/30/La_Marseillaise.ogg", 79.3],
  ps: ["f/f1/Anthem_of_Palestine.ogg", 57.9],
  pt: ["5/58/A_Portuguesa.ogg", 70.1],
  pw: ["8/8b/Belau_rekid_(instrumental).oga", 51.6],
  py: ["a/a6/Paraguayan_National_Anthem.oga", 190.7],
  qa: ["e/ec/National_anthem_of_Qatar.ogg", 86.6],
  re: ["3/30/La_Marseillaise.ogg", 79.3],
  ro: ["7/77/Desteapta-te,_romane!.ogg", 138.7],
  rs: ["8/8e/Serbian_national_anthem,_instrumental.oga", 103.2],
  ru: ["9/9c/Russian_anthem_instrumental.oga", 64.8],
  rw: ["0/0e/Hymne_National_du_Rwanda.ogg", 138.6],
  sa: ["f/f0/Aash_Al_Maleek_instrumental.ogg", 35.2],
  sc: ["8/81/Koste_Seselwa_(instrumental).ogg", 67.2],
  sd: ["9/9c/Sudanese_national_anthem,_performed_by_the_U.S._Navy_Band.oga", 45.6],
  se: ["0/02/United_States_Navy_Band_-_Sweden.ogg", 87.6],
  sg: ["7/74/Majulah_Singapura.ogg", 79.4],
  sh: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  si: ["3/30/Slovenia's_national_anthem,_performed_by_the_United_States_Navy_Band.oga", 56.1],
  sk: ["e/e8/Nad_Tatrou_sa_blýska.ogg", 33.2],
  sl: ["6/69/Sierra_Leone's_national_anthem.ogg", 46.1],
  sm: ["d/d9/Inno_Nazionale_della_Repubblica.ogg", 94.1],
  sn: ["8/8c/National_Anthem_of_Senegal.ogg", 55.8],
  so: ["4/4e/Somali_national_anthem,_performed_by_the_United_States_Navy_Band.oga", 65.5],
  sr: ["d/d9/Surinamese_national_anthem,_performed_by_the_U.S._Navy_Band.ogg", 53.6],
  ss: ["1/16/South_Sudan_Oyee!_(instrumental).ogg", 77.0],
  st: ["a/a5/Independência_total_(instrumental).ogg", 124.7],
  sv: ["6/6a/El_Salvador's_national_anthem_(abridged).ogg", 88.4],
  sx: ["a/a5/Sint_Maarten_National_Anthem_(Instrumental)_Oh_Sweet_Sint_Maarten_Land.ogg", 61.1],
  sy: ["f/fc/National_Anthem_of_Syria.ogg", 66.4],
  sz: ["6/6a/National_anthem_of_the_Kingdom_of_Eswatini.ogg", 67.7],
  tc: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  td: ["8/8d/La_Tchadienne_(instrumental).ogg", 61.1],
  th: ["f/f3/Thai_National_Anthem_-_US_Navy_Band.ogg", 44.0],
  tj: ["d/d1/National_anthem_of_Tajikistan,_performed_by_the_U.S._Navy_Band.ogg", 109.9],
  tl: ["e/e5/East_Timorese_national_anthem.oga", 129.2],
  tm: ["f/f0/National_anthem_of_Turkmenistan,_performed_by_the_United_States_Navy_Band.oga", 119.9],
  tn: ["2/23/Humat_al-Hima.ogg", 52.4],
  to: ["1/18/Ko_e_fasi_ʻo_e_tuʻi_ʻo_e_ʻOtu_Tonga.ogg", 49],
  tr: ["9/99/Istiklâl_Marsi_instrumetal.ogg", 76.3],
  tt: ["a/ae/Forged_from_the_Love_of_Liberty_(instrumental).ogg", 74.7],
  tw: ["b/be/National_anthem_of_the_Republic_of_China_(Taiwan)_中華民國國歌(演奏版).ogg", 82.5],
  tz: ["c/c4/Tanzanian_national_anthem,_performed_by_the_United_States_Navy_Band.oga", 51.6],
  ua: ["6/6d/National_anthem_of_Ukraine,_instrumental.oga", 79.5],
  ug: ["6/64/Ugandan_national_anthem,_performed_by_the_U.S._Navy_Band.ogg", 43.6],
  us: ["6/65/Star_Spangled_Banner_instrumental.ogg", 78.3],
  uy: ["3/3e/United_States_Navy_Band_-_National_Anthem_of_Uruguay_(short).ogg", 55.8],
  uz: ["a/af/Uzbekistan_anthem.ogg", 148.7],
  va: ["d/d1/United_States_Navy_Band_-_Inno_e_Marcia_Pontificale.ogg", 193.4],
  vc: ["b/b3/National_anthem_of_Saint_Vincent_and_the_Grenadines,_performed_by_the_United_States_Navy_Band.oga", 51.4],
  ve: ["f/f0/United_States_Navy_Band_-_Gloria_al_Bravo_Pueblo.ogg", 90.8],
  vg: ["7/71/U.S._Navy_Band_-_God_Save_the_King.oga", 49.9],
  vi: ["7/74/Regional_anthem_of_the_United_States_Virgin_Islands.wav", 143.5],
  vn: ["c/c0/Vietnamese_Tiến_Quân_Ca.ogg", 62.1],
  vu: ["7/7f/United_States_Navy_Band_-_Yumi,_Yumi,_Yumi.ogg", 59.1],
  wf: ["3/30/La_Marseillaise.ogg", 79.3],
  xk: ["0/0a/National_Anthem_of_the_Republic_of_Kosovo.ogg", 57.2],
  ye: ["1/13/United_States_Navy_Band_-_United_Republic.ogg", 48.9],
  yt: ["3/30/La_Marseillaise.ogg", 79.3],
  za: ["1/1d/South_African_national_anthem.oga", 122.6],
  zm: ["2/25/National_anthem_of_Zambia.oga", 117],
  zw: ["9/97/National_Anthem_of_Zimbabwe.ogg", 97],
};
const LONGEST = 90; // seconds of it before a match
const anthemUrl = (file) => { const path = file.split('/').map(encodeURIComponent).join('/'); return 'https://upload.wikimedia.org/wikipedia/commons/' + (file.endsWith('.mp3') ? path : `transcoded/${path}/${path.split('/')[2]}.mp3`); };
export const flagUrl = (code) => `https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/${code}.svg`;
const UK = { 'gb-eng': 'England', 'gb-sct': 'Scotland', 'gb-wls': 'Wales' };
const long = new Intl.DisplayNames('en', { type: 'region' }), short = new Intl.DisplayNames('en', { type: 'region', style: 'short' });
export const nameOf = (code) => { const C = code.toUpperCase(); return UK[code] ?? (short.of(C).length < 3 ? long.of(C) : short.of(C)); };

// Teams that do not play in the colours of their flag: shirt, shorts.
const KNOWN = { it: [0x1a66c9, 0xffffff], nl: [0xff6a13, 0x14202e], au: [0xffcd00, 0x00693e], nz: [0x15181c, 0x15181c], in: [0x1a6fd4, 0x14366e], br: [0xffdc02, 0x1746a8] };
const rgb = (n) => [n >> 16, (n >> 8) & 255, n & 255], hex = ([r, g, b]) => (r << 16) | (g << 8) | b;
const apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const light = (n) => { const [r, g, b] = rgb(n); return 0.3 * r + 0.59 * g + 0.11 * b; };
// The shirt is the largest colour of the flag that is not white, the shorts the next one that differs, or white when there is enough of it.
export function kitOf(pixels, known) {
  const count = new Map();
  for (let i = 0; i < pixels.length; i += 4) { const c = hex([0, 1, 2].map((k) => Math.min(255, Math.round(pixels[i + k] / 24) * 24))); count.set(c, (count.get(c) ?? 0) + 4 / pixels.length); }
  const all = [...count].sort((a, b) => b[1] - a[1]), white = (c) => Math.min(...rgb(c)) > 185, inks = all.filter(([c]) => !white(c));
  const jersey = known?.[0] ?? inks[0]?.[0] ?? 0x1560e0, paper = all.reduce((sum, [c, n]) => sum + (white(c) ? n : 0), 0);
  const shorts = known?.[1] ?? inks.find(([c, n]) => n > 0.06 && apart(c, jersey) > 90)?.[0] ?? (paper > 0.2 ? 0xffffff : hex(rgb(jersey).map((v) => Math.round(v * 0.4))));
  return { jersey, shorts, trim: light(jersey) > 150 ? 0x14202e : 0xffffff, seat: hex(rgb(jersey).map((v) => Math.round(v * 0.8))) };
}
async function picture(url, width, height) { // an svg without a size does not draw in every browser
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const img = new Image(), c = Object.assign(document.createElement('canvas'), { width, height });
  img.src = 'data:image/svg+xml,' + encodeURIComponent((await r.text()).replace('<svg', `<svg width="${width}" height="${height}"`));
  await img.decode();
  c.getContext('2d').drawImage(img, 0, 0, width, height);
  return c;
}
// { code, cloth, kit, libero, team }: `cloth` is the picture of its flag, `team` what TEAMS holds of a club.
export async function nation(code) {
  const cloth = await picture(flagUrl(code), 960, 720), small = Object.assign(document.createElement('canvas'), { width: 64, height: 48 }), x = small.getContext('2d'), name = nameOf(code);
  x.drawImage(cloth, 0, 0, 64, 48);
  const kit = kitOf(x.getImageData(0, 0, 64, 48).data, KNOWN[code]), flag = cloth.toDataURL(), [file, secs] = ANTHEMS[code] ?? [];
  const team = code in CLUB ? { ...OWN[CLUB[code]].team, name } : { name, city: name, country: name, flag, crest: null, anthem: file ? [anthemUrl(file), 'National anthem', Math.min(secs, LONGEST)] : null, squad: Array(7).fill(name.toUpperCase()) };
  return { code, cloth, kit, libero: { jersey: apart(kit.jersey, 0xf2f2f2) > 200 ? 0xf2f2f2 : 0x1c2a44, trim: apart(kit.jersey, 0xf2f2f2) <= 200 ? 0xffffff : light(kit.jersey) > 150 ? 0x14202e : kit.jersey }, team };
}

const OWN = TEAMS.map((team, i) => ({ team, kit: KIT[i], libero: LIBERO[i] }));
// Puts a country in the home club's place, or the two clubs back. The visitors change to white when their blue is too near its shirt.
export function field(n) {
  OWN.forEach(({ team, kit, libero }, i) => { TEAMS[i] = team; KIT[i] = kit; LIBERO[i] = libero; });
  if (!n || n.code in CLUB) return;
  TEAMS[HOST] = n.team;
  KIT[HOST] = n.kit;
  LIBERO[HOST] = n.libero;
  if (apart(n.kit.jersey, KIT[1 - HOST].jersey) < 130) KIT[1 - HOST] = { jersey: 0xf2f2f2, shorts: 0x1560e0, trim: 0x1560e0, seat: 0x1246b8 };
}
