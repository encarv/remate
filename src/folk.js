// The people seen from close who are not players: the supporters of an anthem, women, men and children, the staff at the end of the line, and in the match
// the referees and the two coaches, who stand in for the plain figures of gym.js. Bodies from folk.py, one file each, on the skeleton of the players.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KIT } from './athletes.js';
import { ARMS, blank, DARK_MOUTH, joy, mix, names, stance, turn } from './real.js';
import { TEAMS } from './teams.js';

const { smoothstep } = THREE.MathUtils;
// [skin, hair, picture of the hair, brows, clothes (with # for his club)]. A shaved one has no hair to wear.
const WHO = {
  ana: ['skin-lady-tan', 0x5a3c2a, 'long01', '003', 'fan-lady-#'], maya: ['skin-lady-dark', 0x1c1614, 'braid01', '006', 'fan-lady-#'], claire: ['skin-lady', 0xa88a68, 'bob02', '009', 'fan-lady-#'],
  leo: ['skin-fair', 0xb08a58, 'short02', '001', 'fan-man-#'], ines: ['skin-lady-tan', 0x3a281e, 'ponytail01', '003', 'fan-lady-#'], sam: ['skin-dark', 0x14100e, null, '006', 'fan-man-#'],
  marc: ['skin-old-stubble', 0x8a8078, 'short04', '010', 'fan-man-#'], jo: ['skin-brown-goatee', 0x1c1816, 'afro01', '006', 'fan-man-#'],
  coach: ['skin-old', 0x7a726c, 'short02', '010', 'suit'], coach2: ['skin-dark-beard', 0x14100e, null, '008', 'suit'], helper: ['skin-tan-beard', 0x1c1613, null, '008', 'staff-man-#'], helper2: ['skin-lady', 0x6a4a30, 'ponytail01', '009', 'staff-lady-#'],
  ref1: ['skin-old-stubble', 0x4a4038, 'short04', '009', 'referee'], ref2: ['skin-brown', 0x14100e, null, '006', 'referee'],
};
const STAFF = [['coach', 'helper2'], ['coach2', 'helper']]; // of each club
// The supporters in the far stand: who, what he does, place along the row, row. Children in front.
const FANS = [['sam', 'hi', -1.25, 0], ['ana', 'heart', -0.62, 0], ['ines', 'flag', 0.02, 0], ['leo', 'hi', 0.62, 0], ['claire', 'rest', 1.25, 0], ['marc', 'flag', -0.95, 1], ['maya', 'hi', -0.2, 1], ['jo', 'heart', 0.75, 1]];
const PAINTED = ['sam', 'leo', 'ines', 'maya', 'jo'];
const FAR = -18.5, STEP = [0.55, 0.95]; // the front row of the far stand, and from one row to the next
const DRAWN = [...KIT]; // the shirts in the pictures are these
const v1 = new THREE.Vector3(), q = new THREE.Quaternion();

export function buildFolk(scene, gym) {
  const loader = new THREE.TextureLoader(), shelf = {}, people = {}, cheeks = {};
  const picture = (name) => shelf[name] ??= Object.assign(loader.load(`./assets/skins/${name}.webp`), { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 });
  const flagOf = (club) => shelf[TEAMS[club].flag] ??= Object.assign(loader.load(TEAMS[club].flag), { colorSpace: THREE.SRGBColorSpace });
  // The shirts of the supporters are red or blue in their picture. For a country the colour is changed, and the white and the jeans stay.
  function shirtOf(name, club) {
    const map = picture(name), ink = KIT[club].jersey, key = `${name} ${ink}`;
    if (KIT[club] === DRAWN[club] || !map.image) return map;
    if (shelf[key]) return shelf[key];
    const c = Object.assign(document.createElement('canvas'), { width: map.image.width, height: map.image.height }), x = c.getContext('2d');
    x.drawImage(map.image, 0, 0);
    const img = x.getImageData(0, 0, c.width, c.height), d = img.data, to = [ink >> 16, (ink >> 8) & 255, ink & 255], k = club ? 0 : 2;
    for (let i = 0; i < d.length; i += 4) {
      const most = d[i + k], least = Math.min(d[i], d[i + 1], d[i + 2]), much = Math.max(0, Math.min(1, (most - least - 110) / 50));
      if (much) for (let j = 0; j < 3; j++) d[i + j] += (to[j] * Math.min(1.1, most / 210) - d[i + j]) * much;
    }
    x.putImageData(img, 0, 0);
    return shelf[key] = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 });
  }
  // A small flag on each cheek, over a copy of the skin. The face lies on its side in the picture, up is to the left.
  function painted(skin, club) {
    const key = skin + TEAMS[club].flag, map = picture(skin), flag = flagOf(club).image;
    if (cheeks[key] || !map.image || !flag) return cheeks[key] ?? map;
    const c = document.createElement('canvas'), x = c.getContext('2d'), S = c.width = c.height = 2048;
    x.drawImage(map.image, 0, 0, S, S);
    x.globalAlpha = 0.8;
    x.filter = 'blur(1.5px)';
    for (const at of [0.452, 0.568]) {
      const w = 0.019 * S, h = 0.03 * S, left = 0.868 * S - w / 2, top = at * S - h / 2;
      x.save();
      x.translate(left, top + h);
      x.rotate(-Math.PI / 2);
      x.drawImage(flag, 0, 0, h, w);
      x.restore();
    }
    return cheeks[key] = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 });
  }

  function dress(name, scene3) {
    const [skin, hair, cut, brows, clothes] = WHO[name], parts = {}, bone = {};
    scene3.traverse((o) => {
      if (o.isBone) bone[o.name] = o;
      if (!o.isMesh) return;
      const part = o.material.name, soft = part === 'hair' || part === 'brows';
      const m = o.material = new THREE.MeshStandardMaterial({ roughness: { body: 0.6, eyes: 0.2, teeth: 0.4, hair: 0.8 }[part] ?? 0.85, side: soft || part === 'clothes' ? THREE.DoubleSide : THREE.FrontSide, ...(soft && { alphaTest: 0.35, alphaToCoverage: true }) });
      m.map = picture({ body: skin, eyes: 'eye-brown', hair: cut, brows: `eyebrow${brows}`, teeth: 'teeth', shoes: 'shoes', clothes: clothes.replace('#', 0) }[part]);
      if (part === 'body') m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace(...DARK_MOUTH); };
      if (part === 'brows') m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = diffuse;'); };
      if (part === 'hair') m.color.set(hair).multiplyScalar(cut === 'short02' || cut === 'short04' || cut === 'afro01' ? 2.4 : 1.5);
      if (part === 'brows') m.color.set(hair).multiplyScalar(0.5);
      if (part === 'teeth') m.color.set(0xd8d2c8);
      o.frustumCulled = false;
      o.castShadow = part === 'clothes' || part === 'body';
      o.receiveShadow = true;
      parts[part] = o;
    });
    const model = new THREE.Group();
    model.add(scene3);
    model.visible = false;
    scene.add(model);
    const him = { name, model, parts, bone, bones: names.map((n) => bone[n]), out: blank(), own: (Object.keys(WHO).indexOf(name) * 0.618) % 1, blinkAt: 0, foot: null };
    parts.teeth.visible = false; // behind closed lips
    return him;
  }
  const load = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // One after the other, so that they never hold up the start.
  const ready = (async () => { for (const name of ['ref1', 'ref2', 'coach', 'coach2', 'helper', 'helper2', ...FANS.map(([n]) => n)]) people[name] = dress(name, (await load.loadAsync(`./assets/models/folk/${name}.glb`)).scene); })().catch((err) => console.error('folk', err));

  const cloth = new THREE.PlaneGeometry(0.54, 0.36, 12, 2).translate(0.27, 0, 0), flat = cloth.attributes.position.array.slice(), silk = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 });
  for (const club of TEAMS.keys()) { flagOf(club); for (const [name] of FANS) picture(WHO[name][4].replace('#', club)); } // here before the first anthem
  const poles = FANS.filter(([, does]) => does === 'flag').map(([name]) => { // the stick is in his fist, the flag at the end of it
    const pole = new THREE.Group();
    pole.add(new THREE.Mesh(cloth.clone().translate(0, 0.5, 0), silk), new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.8, 6).translate(0, 0.3, 0), new THREE.MeshStandardMaterial({ color: 0xcfc6b4 })));
    pole.visible = false;
    pole.name = name;
    scene.add(pole);
    return pole;
  });

  // Puts him in a pose: `out` is ready, and his soles go on the floor he stands on.
  function pose(him, now, { nod = 0, look = 0, smile = 0, talk = 0 } = {}) {
    him.bones.forEach((b, i) => { b?.quaternion.fromArray(him.out, i * 4); });
    him.model.updateMatrixWorld(true);
    if (him.foot === null) him.foot = Math.min(...['ball_l', 'ball_r'].map((n) => him.bone[n].getWorldPosition(v1).y)) - him.model.position.y - 0.025;
    him.model.children[0].position.y = -him.foot;
    him.model.updateMatrixWorld(true);
    const breath = Math.sin(now * 1.6 + him.own * 9), yaw = him.model.rotation.y;
    turn(him.bone.spine_02, q.setFromAxisAngle(v1.set(Math.cos(yaw), 0, -Math.sin(yaw)), breath * 0.012));
    turn(him.bone.neck_01, q.setFromAxisAngle(v1.set(0, 1, 0), look * 0.5));
    turn(him.bone.head, q.setFromAxisAngle(v1.set(0, 1, 0), look * 0.5));
    turn(him.bone.head, q.setFromAxisAngle(v1.set(Math.cos(yaw), 0, -Math.sin(yaw)), nod));
    if (now > him.blinkAt + 0.3 || now < him.blinkAt - 6) him.blinkAt = now + 1.5 + Math.random() * 3;
    const { morphTargetInfluences: m, morphTargetDictionary: d } = him.parts.body;
    m[d.blink] = smoothstep(now, him.blinkAt, him.blinkAt + 0.07) * (1 - smoothstep(now, him.blinkAt + 0.12, him.blinkAt + 0.27));
    m[d.smile] = smile;
    m[d.talk] = talk;
    him.parts.teeth.visible = talk > 0.05;
  }
  const put = (him, x, y, z, yaw) => { him.model.visible = true; him.model.position.set(x, y, z); him.model.rotation.y = yaw; };

  let singing = null, ends = null; // the club whose anthem it is, and where the staff stand
  return {
    ready, people,
    // The supporters and both staffs in their places for the anthem of `club`, or everybody back to the match.
    anthem(club, home, line) {
      singing = club;
      ends = club === null ? null : { home, line };
      for (const pole of poles) pole.visible = false;
      for (const [name] of FANS) if (people[name]) people[name].model.visible = false;
      for (const name of STAFF.flat()) if (people[name]) people[name].model.visible = false;
      if (club === null) return;
      for (const c of TEAMS.keys()) flagOf(c); // the one of the home side, for its turn
      silk.map = flagOf(club);
      silk.needsUpdate = true;
      for (const [name] of FANS) {
        if (!people[name]) continue;
        const { body, clothes } = people[name].parts;
        clothes.material.map = shirtOf(WHO[name][4].replace('#', club), club);
        body.material.map = PAINTED.includes(name) ? painted(WHO[name][0], club) : picture(WHO[name][0]);
      }
      STAFF.forEach((pair, c) => pair.forEach((name) => { if (people[name]) people[name].parts.clothes.material.map = picture(WHO[name][4].replace('#', c)); }));
    },
    tick(now, dt, voice) {
      for (const [man, name] of gym.men()) { // he does what the plain figure would
        const him = people[name];
        if (!him) continue;
        man.visible = false;
        if (ends && STAFF.flat().includes(name)) continue;
        put(him, man.position.x, man.position.y, man.position.z, man.rotation.y);
        him.out.set(stance.rest);
        for (const [pose, i] of Object.entries(man.signals)) if (stance['do_' + pose] && man.morphTargetInfluences[i] > 0.01) mix(him.out, stance['do_' + pose], Math.min(1, man.morphTargetInfluences[i]));
        pose(him, now, { look: 0.15 * Math.sin(now * 0.4 + him.own * 9), talk: 0.7 * Math.max(...['mad', 'mad2', 'up', 'up2'].map((k) => man.morphTargetInfluences[man.signals[k]] ?? 0)) });
      }
      if (!ends) return;
      STAFF.forEach((pair, club) => pair.forEach((name, i) => { // at the end of the line, looking up like the others
        const him = people[name], team = club === 1 ? ends.home : 1 - ends.home;
        if (!him) return;
        put(him, 0, 0, (team ? -1 : 1) * ends.line[i], Math.PI / 2);
        him.out.set(club === singing && club === 1 ? joy.heart[0] : joy.line[0]);
        pose(him, now, { nod: club === singing ? -0.16 : 0, talk: i === 0 && club === singing ? 0.6 * (voice?.open ?? 0) : 0 });
      }));
      for (const [name, does, x, row] of FANS) {
        const him = people[name];
        if (!him) continue;
        const t = now + him.own * 7, what = does === 'heart' && singing === 0 ? 'rest' : does, sway = Math.sin(t * (what === 'hi' ? 6.5 : 2.4));
        put(him, x, 0.5 + row * STEP[0], FAR - row * STEP[1], 0.06 * Math.sin(t * 0.5));
        if (what === 'rest') him.out.set(joy.line[0]);
        else if (what === 'heart') him.out.set(joy.heart[0]);
        else { him.out.set(joy[what][0]); for (const i of ARMS) mix(him.out, joy[what + '2'][0], 0.5 + 0.5 * sway, i, i + 1); }
        pose(him, now, { look: 0.12 * Math.sin(t * 0.6), nod: 0.04 * Math.sin(t * 0.9) - 0.03, smile: what === 'heart' ? 0.2 : 0.85, talk: what === 'heart' ? 0.7 * (voice?.open ?? 0) : 0 });
        const pole = poles.find((p) => p.name === name);
        if (!pole) continue;
        pole.visible = true;
        him.bone.hand_r.getWorldPosition(pole.position).add(him.bone.middle_01_r.getWorldPosition(v1)).multiplyScalar(0.5);
        pole.rotation.set(0.25, 0, -0.12 - 0.2 * sway);
        const at = pole.children[0].geometry.attributes.position;
        for (let i = 0; i < at.count; i++) { const along = flat[i * 3]; at.setZ(i, Math.sin(along * 11 - t * 6) * 0.05 * along / 0.54); at.setY(i, flat[i * 3 + 1] + 0.5 - 0.06 * along); }
        at.needsUpdate = true;
        pole.children[0].geometry.computeVertexNormals();
      }
    },
  };
}
