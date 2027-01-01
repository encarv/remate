// The hall: floor, court, net, stands and lights.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NET_H, HALF_W, HALF_L } from './sim.js';
import { KIT } from './athletes.js';
import { SPONSORS, FLOOR, SIGN, COACH, SHOUTS } from './club.js';
import { TEAMS, HOST, clubOf } from './teams.js';
import { buildCrowd } from './crowd.js';
import { mirrored, plain, varnish } from './post.js';

// Draws a logo in a texture once it has loaded, as large as fits in w by h around cx, cy. `stretch` makes it taller, `ink` one colour.
function stamp(texture, file, cx, cy, w, h, stretch = 1, ink = null) {
  const pic = new Image();
  pic.onload = () => {
    const k = Math.min(w / pic.width, h / (pic.height * stretch)), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = pic.width * k;
    c.height = pic.height * k * stretch;
    x.drawImage(pic, 0, 0, c.width, c.height);
    if (ink) {
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = ink;
      x.fillRect(0, 0, c.width, c.height);
    }
    texture.image.getContext('2d').drawImage(c, cx - c.width / 2, cy - c.height / 2);
    texture.needsUpdate = true;
  };
  pic.src = './assets/logos/' + file;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildGym(scene, renderer) {
  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.isMaterial ? mat : new THREE.MeshStandardMaterial({ color: mat, roughness: 0.8 }));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  scene.background = new THREE.Color(0x05080e);
  scene.fog = new THREE.Fog(0x05080e, 26, 52);
  scene.environmentIntensity = 1.25;

  const air = new THREE.HemisphereLight(0xdfeaff, 0x9a7a62, 1);
  scene.add(air);
  const key = new THREE.DirectionalLight(0xfff3e2, 2.9);
  key.position.set(-5, 16, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 17, bottom: -17, near: 1, far: 40 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 6;
  scene.add(key);
  // Cool light from behind the far stand draws an edge around every player.
  const rim = new THREE.DirectionalLight(0x9cc8ff, 1.7);
  rim.position.set(9, 5, -13); // low, so it catches the players more than the floor
  scene.add(rim);
  mirrored(air); mirrored(key); mirrored(rim);

  const painted = []; // the lamps' halos and the boards on the floor, for when the real glow and the mirror are off
  // Rows of floodlights hanging over the far end.
  const halo = new THREE.SpriteMaterial({
    map: canvasTexture(128, 128, (x) => {
      const f = x.createRadialGradient(64, 64, 4, 64, 64, 64);
      f.addColorStop(0, 'rgba(225,238,255,.75)');
      f.addColorStop(0.25, 'rgba(190,215,255,.22)');
      f.addColorStop(1, 'rgba(160,200,255,0)');
      x.fillStyle = f;
      x.fillRect(0, 0, 128, 128);
    }),
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9.6, 10.8), fog: false });
  for (const z of [-9, -15]) {
    const y = z === -9 ? 9.6 : 9;
    box(22, 0.12, 0.12, 0x2a3442, 0, y + 0.22, z);
    for (let i = -4; i <= 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.34), lamp);
      m.position.set(i * 2.3, y, z);
      const s = new THREE.Sprite(halo);
      s.position.set(i * 2.3, y, z + 0.2);
      s.scale.setScalar(4.2);
      painted.push(s);
      scene.add(s);
      m.rotation.x = 0.7;
      mirrored(m);
      scene.add(m);
    }
  }

  // Everything around the court that never moves goes in one pile, drawn in one call: { geometry } with its colour on its points.
  // `fixed` stays, and `moving` is what goes to the other side of the court when the teams change ends: tables, benches, the boards along them.
  const fixed = [[], [], []], moving = [[], [], []], sides = new THREE.Group(), tint = new THREE.Color();
  let [pile, printed, shines] = fixed;
  const onto = (to) => { [pile, printed, shines] = to; };
  scene.add(sides);
  const paint = (geo, color) => {
    const n = geo.attributes.position.count, rgb = new Float32Array(n * 3);
    tint.set(color);
    for (let i = 0; i < n; i++) tint.toArray(rgb, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    geo.deleteAttribute('uv');
    return geo;
  };
  const solid = (w, h, d, color, x, y, z) => pile.push(paint(new THREE.BoxGeometry(w, h, d).toNonIndexed(), color).translate(x, y, z));

  // Light parquet, its strips along the court, the attack zone painted red over it.
  const wood = (x, w, h) => {
    for (let u = 0; u < w; u += 8) {
      for (let v = -Math.random() * 120; v < h;) {
        const l = 50 + Math.random() * 90, k = Math.random();
        x.fillStyle = `hsl(${33 + k * 5}, ${50 + k * 12}%, ${46 + Math.random() * 15}%)`;
        x.fillRect(u, v, 8, l);
        x.fillStyle = 'rgba(70,38,12,.22)';
        x.fillRect(u, v, 8, 1);
        x.fillRect(u, v, 1, l);
        v += l;
      }
    }
  };
  const floor = canvasTexture(1024, 2048, (x) => {
    wood(x, 1024, 2048);
    x.fillStyle = 'rgba(118,8,17,.95)';
    x.fillRect(0, 683, 1024, 682);
    x.lineCap = 'round';
    for (let i = 0; i < 260; i++) { // marks left by shoes
      const u = Math.random() * 1024, v = 1024 + (Math.random() - 0.5) * 1500, a = Math.random() * 6.3, l = 8 + Math.random() * 26;
      x.strokeStyle = `rgba(50,24,12,${0.03 + Math.random() * 0.07})`;
      x.lineWidth = 1 + Math.random() * 3;
      x.beginPath();
      x.moveTo(u, v);
      x.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l);
      x.stroke();
    }
  });
  const planks = canvasTexture(1024, 1024, (x) => wood(x, 1024, 1024));
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
  planks.repeat.set(5, 6);
  box(HALF_W * 2, 0.1, HALF_L * 2, varnish(new THREE.MeshStandardMaterial({ map: floor, roughness: 0.6, envMapIntensity: 0.3 }), 0.2), 0, -0.05, 0);
  // The dark surround, lit in the middle, with two sponsors painted behind their end line.
  const SIDE = 8.6, END = 14.5, NEAR = 17.5;
  const around = canvasTexture(1024, 2048, (x) => {
    const at = (u, v) => [(u + SIDE) / (2 * SIDE) * 1024, (v + END) / (END + NEAR) * 2048], [cx, cy] = at(0, 0);
    x.fillStyle = '#0d0d0f';
    x.fillRect(0, 0, 1024, 2048);
    const f = x.createRadialGradient(cx, cy, 200, cx, cy, 1100);
    f.addColorStop(0, 'rgba(120,118,115,.22)');
    f.addColorStop(1, 'rgba(0,0,0,.25)');
    x.fillStyle = f;
    x.fillRect(0, 0, 1024, 2048);
  });
  // Stretched, to read from the camera.
  FLOOR.forEach(([file, w, h, stretch], i) => stamp(around, file, i ? 714 : 310, 102, w, h, stretch, '#e4e4e4'));
  box(SIDE * 2, 0.1, END + NEAR, varnish(new THREE.MeshStandardMaterial({ map: around, roughness: 0.9, envMapIntensity: 0.15 }), 0.12), 0, -0.06, (NEAR - END) / 2);
  box(46, 0.1, 54, varnish(new THREE.MeshStandardMaterial({ map: planks, color: 0x8d8378, roughness: 0.8, envMapIntensity: 0.3 }), 0.1), 0, -0.08, 0);
  const LINE = 0.06;
  for (const x of [-HALF_W, HALF_W]) box(LINE, 0.02, HALF_L * 2, 0xd4d4d4, x, -0.004, 0);
  for (const z of [-HALF_L, -3, 0, 3, HALF_L]) box(HALF_W * 2 + LINE, 0.02, LINE, 0xd4d4d4, 0, -0.004, z);
  // The dashed lines of the rules: the attack line carried on, the coach's line along the court, the ends of the service zone.
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) {
      for (let i = 0; i < 5; i++) solid(0.18, 0.02, LINE, 0xffffff, s * (HALF_W + 0.29 + i * 0.35), -0.004, e * 3);
      solid(LINE, 0.02, 0.15, 0xffffff, s * HALF_W, -0.004, e * (HALF_L + 0.3));
    }
  }

  // Net, antennas and posts.
  const mesh = canvasTexture(64, 64, (x) => { x.strokeStyle = '#fff'; x.lineWidth = 7; x.strokeRect(0, 0, 64, 64); });
  mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping;
  mesh.repeat.set(90, 10);
  // It bulges where it is hit, away from the ball, and rings. `struck` is where along it, how far and which way, and since when.
  const struck = { value: new THREE.Vector3(0, 0, 9) };
  const slack = (mat) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.struck = struck;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 struck;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        float off = (position.x - struck.x) / 1.3, ends = 1. - pow(abs(position.x) / 4.75, 4.);
        float give = struck.y * ends * (1. - 2.4 * position.y * position.y) * exp(-off * off - 2.6 * struck.z) * sin(13. * struck.z - abs(off));
        transformed.z += give;
        transformed.y -= 0.4 * abs(give); // it is pulled down as it bulges, which is what shows from the end of the court`);
    };
    return mat;
  };
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2 + 0.5, 1, 60, 8),
    slack(new THREE.MeshBasicMaterial({ map: mesh, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })),
  );
  net.position.set(0, NET_H - 0.5, 0);
  scene.add(net);
  const tape = slack(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
  for (const [h, y] of [[0.07, 0.47], [0.05, -0.5]]) net.add(new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 0.5, h, 0.03, 60).translate(0, y, 0), tape));
  for (const s of [-1, 1]) {
    box(0.26, 2, 0.26, 0x1246b8, s * (HALF_W + 0.75), 1, 0).castShadow = true;
    box(0.08, NET_H + 0.1, 0.08, 0xcfd8e2, s * (HALF_W + 0.75), (NET_H + 0.1) / 2, 0);
    for (let i = 0; i < 9; i++) box(0.025, 0.2, 0.025, i % 2 ? 0xffffff : 0xe2412c, s * HALF_W, NET_H - 0.9 + i * 0.2, 0);
  }

  // Sponsor boards, three metres each, and what the floor gives back of them.
  const CELL = 307; // in the proportions of a board
  const adverts = canvasTexture(1024, CELL * SPONSORS.length, (x) => {
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    SPONSORS.forEach(([back, name, line, ink, font], i) => {
      x.fillStyle = back;
      x.fillRect(0, i * CELL, 1024, CELL);
      if (!line) return;
      x.fillStyle = ink;
      x.font = font;
      x.fillText(name, 512, i * CELL + 130, 940);
      x.font = '600 42px "Avenir Next", "Helvetica Neue", sans-serif';
      x.fillText(line, 512, i * CELL + 238, 900);
    });
  });
  SPONSORS.forEach(([, file, line], i) => { if (!line) stamp(adverts, file, 512, (i + 0.5) * CELL, 880, 225); });
  const BOARD = 3;
  const advert = (which, w, h, tilt, turn, x, y, z) => { // one printed face, its foot at y
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (which + 1 - uv.getY(i)) / SPONSORS.length);
    printed.push(geo.translate(0, h / 2, 0).rotateX(-tilt).rotateY(turn).translate(x, y, z));
  };
  const boards = (n, x, z, turn, order, y = 0) => { // a row of n, its middle at x, z, facing `turn`
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * (BOARD + 0.04), bx = x + Math.cos(turn) * off, bz = z - Math.sin(turn) * off, which = order[i % order.length];
      advert(which, BOARD, 0.9, 0.12, turn, bx, y + 0.02, bz);
      pile.push(paint(new THREE.BoxGeometry(BOARD, 0.92, 0.05).toNonIndexed(), 0x0b0c0f).translate(0, 0.46, -0.04).rotateX(-0.12).rotateY(turn).translate(bx, y, bz));
      if (y) continue;
      const geo = new THREE.PlaneGeometry(BOARD, 1.5), uv = geo.attributes.uv, rgb = [];
      for (let k = 0; k < uv.count; k++) {
        const near = uv.getY(k) < 0.5 ? 0.05 : 0; // the foot of the board
        rgb.push(near, near, near);
        uv.setY(k, 1 - (which + 1 - uv.getY(k)) / SPONSORS.length);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      shines.push(geo.translate(0, 0.75, 0).rotateX(Math.PI / 2).rotateY(turn).translate(bx, 0.004, bz));
    }
  };
  const L = Math.PI / 2;
  boards(5, 0, -END, 0, [0, 2, 6, 2, 0]);
  boards(7, 0, -END - 2.2, 0, [1, 4, 1, 3, 1, 4, 1], 0.25);
  onto(moving);
  boards(10, -SIDE, 0.6, L, [6, 0, 2, 5, 0, 3]);
  boards(9, -11.6, -1, L, [1, 4, 0, 1, 4, 3], 0.5);
  boards(9, 11.6, -1, -L, [6, 2, 4, 1, 3, 0], 0.25);
  onto(fixed);
  boards(5, 0, NEAR, Math.PI, [0, 1, 2, 3, 5]);
  [[0, -8], [6, 0], [2, 8]].forEach(([which, x]) => advert(which, 6, 1.8, -0.15, 0, x, 6.4, -25)); // hung over the far stand

  // The flags of the two countries over the far stand, and the crest of the home club beside them.
  const silk = new THREE.PlaneGeometry(4.8, 3.2, 24, 1), still = silk.attributes.position.array.slice();
  silk.setAttribute('color', new THREE.BufferAttribute(new Float32Array(still.length), 3));
  const hung = [], hang = (material, url) => { // nothing to do when it is there already
    if (material.userData.url === url) return;
    material.map?.dispose();
    material.map = Object.assign(new THREE.TextureLoader().load(url), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
    material.userData.url = url;
  };
  TEAMS.forEach(({ flag }, i) => {
    const cloth = new THREE.Mesh(silk, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    hang(hung[i] = cloth.material, flag);
    cloth.position.set(i ? 14.2 : -14.2, 7.6, -25);
    cloth.frustumCulled = false;
    scene.add(cloth);
  });
  const wave = (now) => { // they hang from their top edge, and the foot moves
    const { position, color } = silk.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = still[i * 3], low = still[i * 3 + 1] < 0 ? 1 : 0.35, a = x * 2.1 - now * 1.5;
      position.setZ(i, Math.sin(a) * 0.16 * low);
      const lit = 0.72 + 0.13 * Math.cos(a) * low;
      color.setXYZ(i, lit, lit, lit);
    }
    position.needsUpdate = color.needsUpdate = true;
  };
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({
    transparent: true, color: 0xb0b0b0, fog: false,
  }));
  hang(crest.material, TEAMS[HOST].crest);
  crest.position.set(19.4, 7.4, -25);
  scene.add(crest);
  // The home coach's sign, beside his bench: blue marker on yellow paper, no two letters alike.
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.72), new THREE.MeshBasicMaterial({
    map: canvasTexture(768, 290, (x) => {
      x.fillStyle = '#f7d21e';
      x.fillRect(0, 0, 768, 290);
      x.fillStyle = '#1b3f9c';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      [...SIGN].forEach((c, i) => {
        x.save();
        x.translate(92 + i * 97, 148 + [6, -8, 4, -4, 8, -6, 3][i]);
        x.rotate([-0.06, 0.04, -0.03, 0.05, -0.05, 0.03, 0.07][i]);
        x.font = `700 ${[170, 156, 164, 160, 172, 154, 166][i]}px "Marker Felt", "Chalkboard SE", "Comic Sans MS", cursive`;
        x.fillText(c, 0, 0);
        x.restore();
      });
    }),
    color: 0xd8d8d8,
  }));
  sign.position.set(11.4, 1.62, -0.3); // where his camera sees it
  sign.rotation.set(0, -Math.PI / 2, 0.03);
  sides.add(sign);

  // The scorers' table between the two benches, the press table along the other side.
  const TABLE = 9, PRESS = -9.9, RISE = 0.4;
  onto(moving);
  for (const e of [-1, 1]) for (let i = 0; i < 17; i++) solid(LINE, 0.02, 0.18, 0xffffff, HALF_W + 1.75, -0.004, e * (3.3 + i * 0.35)); // the coach's line
  solid(0.75, 0.74, 3.9, 0x0d1d47, TABLE, 0.37, 0);
  solid(0.85, 0.04, 4, 0xc4c4c0, TABLE, 0.76, 0);
  advert(3, 2.4, 0.72, 0, -L, TABLE - 0.385, 0.01, 0);
  const cloth = canvasTexture(1024, 64, (x) => {
    for (let u = 0; u < 1024; u++) { // folds
      x.fillStyle = `hsl(356, 78%, ${32 + 3 * Math.sin(u * 0.13) + 2 * Math.sin(u * 0.051 + 1)}%)`;
      x.fillRect(u, 0, 1, 64);
    }
  });
  const table = box(0.75, 0.75, 17, new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.95 }), PRESS, RISE + 0.375, -1);
  table.castShadow = true;
  sides.add(table);
  solid(0.8, 0.03, 17.05, 0xc8c6c2, PRESS, RISE + 0.765, -1);
  solid(2.2, RISE, 17.4, 0x15171c, PRESS - 0.55, RISE / 2, -1); // the press sits on a step, to see over the boards
  const laptop = (x, z, way, y = 0) => {
    solid(0.24, 0.02, 0.34, 0x2a2d33, x, y + 0.79, z);
    pile.push(paint(new THREE.BoxGeometry(0.015, 0.23, 0.34).toNonIndexed(), 0x1a1c20).rotateZ(-way * 0.25).translate(x - way * 0.15, y + 0.9, z));
  };
  const chair = (x, z, way, color, up = 0) => { // `way` is the side he looks to, -1 or 1 along x, 0 toward the camera
    const at = (w, h, d, c, back, y, side) => (way ? solid(w, h, d, c, x - way * back, up + y, z + side) : solid(d, h, w, c, x + side, up + y, z - back));
    if (color !== null) {
      at(0.44, 0.05, 0.46, color, 0, 0.4, 0);
      at(0.05, 0.42, 0.46, color, 0.23, 0.66, 0);
    }
    for (const b of [-0.18, 0.2]) for (const e of [-0.2, 0.2]) at(0.03, 0.4, 0.03, 0x9aa3ad, b, 0.2, e);
  };

  // The first referee's stand at one post, padded, with its platform and rail.
  const REF = -(HALF_W + 1.75), DECK = 1.25;
  solid(0.75, 0.16, 1, 0x0f3a9c, REF, 0.08, 0);
  solid(0.6, 0.75, 0.7, 0x1246b8, REF, 0.52, 0);
  solid(0.85, 0.07, 0.85, 0x0b2f80, REF, DECK - 0.035, 0);
  for (const e of [-0.38, 0.38]) {
    solid(0.05, 2.1, 0.05, 0x1246b8, REF + 0.38, 1.1, e);
    solid(0.05, 2.1, 0.05, 0x1246b8, REF - 0.38, 1.1, e);
    solid(0.8, 0.05, 0.05, 0x1246b8, REF, DECK + 0.88, e);
  }
  solid(0.06, 0.05, 0.8, 0x1246b8, REF + 0.38, DECK + 0.88, 0);
  for (let i = 1; i < 5; i++) solid(0.04, 0.04, 0.7, 0xcfd8e2, REF - 0.42, i * 0.25, 0);

  // Who is where: figure of bench.glb, place, which way he faces, and what he wears.
  const SKINS = [0xffffff, 0xb98a6c, 0xf2d8c6, 0x8a5f48, 0xd9b094, 0xc79a7c], HAIRS = [0xffffff, 0x4a4038, 0xd8b48a, 0x2c2622, 0x8a7460];
  const cast = [], seating = [0, 1].map(() => new THREE.MeshStandardMaterial({ roughness: 0.8 })); // the benches wear the colour of the club
  const BENCH_Z = (team, i) => (team ? -1 : 1) * (3.1 + i * 0.72);
  for (const team of [0, 1]) {
    const shells = [];
    for (let i = 0; i < 7; i++) {
      chair(TABLE + 0.1, BENCH_Z(team, i), -1, null);
      shells.push(new THREE.BoxGeometry(0.44, 0.05, 0.46).translate(TABLE + 0.1, 0.4, BENCH_Z(team, i)), new THREE.BoxGeometry(0.05, 0.42, 0.46).translate(TABLE + 0.33, 0.66, BENCH_Z(team, i)));
    }
    const row = new THREE.Mesh(mergeGeometries(shells), seating[team]);
    row.receiveShadow = true;
    sides.add(row);
  }
  const benchOf = (team, club) => { // their bench is on the same side as yours, past the scorers' table
    const e = team ? -1 : 1, kit = KIT[club], bench = [];
    // The one who holds his neighbour back has him on his right, so those two change seats from one bench to the other.
    const pair = !!team !== left ? ['sub_slouch', 'sub_look'] : ['sub_look', 'sub_slouch'];
    // The far end of the bench is out of his camera, so the best of it sits first.
    ['coach_sit', 'sub_lean', ...pair, 'sub_knees', 'sub_laugh', 'staff_sit'].forEach((who, i) => {
      bench.push([who, TABLE + 0.1, 0, BENCH_Z(team, i), -L, who.startsWith('sub') ? { ...kit, skin: SKINS[(i * 2 + club) % 6], hair: HAIRS[(i + club) % 5] } : who === 'staff_sit' ? { top: kit.jersey, legs: kit.shorts } : {}, team]);
    });
    bench.push([club !== HOST ? 'coach_stand' : COACH.who, TABLE - 0.9, 0, e * 2.9, -L - e * 0.3, club !== HOST ? { hair: HAIRS[3] } : COACH.wear, team]);
    if (left) for (const one of bench) { one[1] *= -1; one[4] *= -1; }
    return bench;
  };
  ['desk_a', 'desk_b', 'desk_c', 'desk_d'].forEach((who, i) => {
    const z = (i - 1.5) * 0.9;
    cast.push([who, TABLE + 0.72, 0, z, -L, i % 2 ? { top: 0x23356b, legs: 0x15181d } : {}]);
    chair(TABLE + 0.72, z, -1, 0x2a2d33);
    if (i % 2) laptop(TABLE + 0.05, z, -1);
  });
  for (let i = 0; i < 11; i++) {
    const z = -8.6 + i * 1.5;
    cast.push([['desk_d', 'desk_a', 'desk_c', 'desk_b', 'desk_a'][i % 5], PRESS - 0.72, RISE, z, L, { top: [0x2b6f8f, 0, 0, 0xe4e0d8][i % 5] || undefined, legs: i % 5 % 3 ? undefined : 0x1b2130, hair: HAIRS[i % 3] }]);
    chair(PRESS - 0.72, z, 1, 0x2a2d33, RISE);
    laptop(PRESS - 0.05, z, 1, RISE);
  }
  onto(fixed);
  const crew = [];
  [-6, -4.6, -1.6, 1.4, 3.2, 6].forEach((x, i) => { // the ball crew behind their end line
    crew.push([['staff_sit', 'sub_knees', 'desk_b'][i % 3], x, 0, -END - 1.1, 0, { jersey: 0x2f9e6a, shorts: 0x15181d, top: 0x2f9e6a, legs: 0x15181d, skin: SKINS[i], hair: HAIRS[i % 5] }]);
    chair(x, -END - 1.1, 0, 0x1246b8);
  });
  const white = { top: 0xffffff, legs: 0x141a2c };
  const officials = [['referee_a', REF + 0.05, DECK, 0, L, white], ['referee_b', HALF_W + 2, 0, 0.5, -L, white]], referees = [];

  const print = new THREE.MeshBasicMaterial({ map: adverts, color: new THREE.Color(1.4, 1.4, 1.4) });
  const shine = new THREE.MeshBasicMaterial({ map: adverts, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const matt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, envMapIntensity: 0.6 });
  for (const [to, [solids, prints, glints]] of [[scene, fixed], [sides, moving]]) {
    const things = new THREE.Mesh(mergeGeometries(solids), matt);
    things.castShadow = things.receiveShadow = true;
    const lit = new THREE.Mesh(mergeGeometries(prints), print), below = new THREE.Mesh(mergeGeometries(glints), shine);
    mirrored(things);
    mirrored(lit);
    painted.push(below);
    to.add(things, lit, below);
  }

  // The officials and the ball crew are one mesh, and sway a little, each in his own time. Those on a bench have a mesh each: they
  // clap for a point, and for a great one they get up and each does his own number.
  let home = 0, left = false, seat = () => {}; // which team plays at home, and what puts both benches in their places
  const clock = { value: 0 }, players = [], cheers = [{ at: -99 }, { at: -99 }], tempers = [-99, -99]; // each team's last point, and when its coach last got mad
  const PACE = { sub_knees: 9, sub_lean: 11, sub_look: 8, sub_slouch: 8, sub_laugh: 10, staff_sit: 3, coach_sit: 8, coach_stand: 17, [COACH.who]: 17 }; // of his number
  let call = { at: -9 }, lastTouch = '';
  // A towel swung over the head: a strip that trails round behind the hand, turned as one piece. It hangs on his fist, his highest point, which moves from one pose to the other.
  const towel = (geo, poses) => {
    const at = geo.attributes.position, v = new THREE.Vector3(), w = new THREE.Vector3();
    const fists = poses.map((pose) => {
      const top = new THREE.Vector3();
      for (let i = 0; i < at.count; i++) if (v.fromBufferAttribute(at, i).add(w.fromBufferAttribute(geo.morphAttributes.position[pose], i)).y > top.y) top.copy(v);
      return top.setY(top.y - 0.06);
    });
    const strip = new THREE.PlaneGeometry(1, 1, 14, 3), p = strip.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const along = p.getX(i) + 0.5, across = p.getY(i), a = along * 1.5, r = 0.68 * along;
      p.setXYZ(i, Math.cos(a) * r, across * (0.08 + 0.26 * along) + 0.05 * Math.sin(along * 9) - 0.1 * along, -Math.sin(a) * r);
    }
    strip.computeVertexNormals();
    const cloth = new THREE.Mesh(strip, new THREE.MeshStandardMaterial({ color: 0xf4f4ef, roughness: 1, side: THREE.DoubleSide }));
    cloth.fists = fists;
    cloth.castShadow = true;
    cloth.visible = false;
    return cloth;
  };
  // Where one of them is in his celebration. `k` goes from 0 to 1 as he gets up or starts to clap, and back.
  const { smoothstep } = THREE.MathUtils;
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(1024, 320, () => {}), depthTest: false, fog: false }));
  bubble.scale.set(3.9, 1.22, 1);
  bubble.position.set(TABLE - 2.1, 2.8, 2.9);
  bubble.renderOrder = 5;
  plain(bubble.material);
  bubble.visible = false;
  scene.add(bubble);
  let said = -99, before = '';
  const shout = (about) => {
    const lines = SHOUTS[about].filter((l) => l !== before), line = before = lines[Math.floor(Math.random() * lines.length)];
    const x = bubble.material.map.image.getContext('2d');
    x.clearRect(0, 0, 1024, 320);
    x.font = '800 58px "Avenir Next", "Helvetica Neue", sans-serif';
    const rowsOf = [''];
    for (const word of line.split(' ')) x.measureText(`${rowsOf.at(-1)} ${word}`).width > 800 ? rowsOf.push(word) : (rowsOf[rowsOf.length - 1] = `${rowsOf.at(-1)} ${word}`.trim());
    const w = Math.max(...rowsOf.map((r) => x.measureText(r).width)) + 90, h = rowsOf.length * 70 + 50, left = 512 - w / 2, top = 250 - h;
    x.fillStyle = '#ffffff';
    x.strokeStyle = '#101e2b';
    x.lineWidth = 8;
    x.beginPath();
    x.roundRect(left, top, w, h, 40);
    x.moveTo(560, 246);
    x.lineTo(660, 312);
    x.lineTo(630, 246);
    x.stroke();
    x.fill();
    x.fillStyle = about === 'big' ? '#101e2b' : '#b3141d';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    rowsOf.forEach((r, i) => x.fillText(r, 512, top + 62 + i * 70));
    x.textAlign = 'left';
    bubble.material.map.needsUpdate = true;
    said = clock.value;
  };
  const celebrate = (man) => {
    const { at, big } = cheers[man.team], t = clock.value - at - 0.4 * man.own, now = clock.value + man.own * 6;
    const k = smoothstep(t, 0, big ? 0.75 : 0.4) * (1 - smoothstep(t, (big ? 3.7 : 1.5) + man.own * 0.8, (big ? 4.6 : 2) + man.own * 0.8));
    const set = (name, v) => { if (name in man.signals) man.morphTargetInfluences[man.signals[name]] = v; };
    const up = !big ? 0 : man.coach ? k : Math.max(0, 2 * k - 1), swing = 0.5 + 0.5 * Math.sin(now * man.pace);
    const beat = smoothstep(Math.sin(now * (19 + 4 * man.own)), -0.5, 0.5), clap = big ? 0 : k;
    set('rise', !big ? 0 : man.coach ? 0 : 1 - Math.abs(2 * k - 1)); // off the chair by leaning forward, then up
    set('up', up * (1 - swing));
    set('up2', up * swing);
    if (man.coach) { // a point thrown away: he storms at them, arms up, arms down
      const r = clock.value - tempers[man.team] - 0.35, anger = smoothstep(r, 0, 0.35) * (1 - smoothstep(r, 2.6, 3.3)) * (1 - k);
      const slam = smoothstep(Math.sin(r * 6.5), -0.6, 0.6);
      set('mad', anger * slam);
      set('mad2', anger * (1 - slam));
    }
    set('open', clap * (1 - beat));
    set('shut', clap * beat);
    // The coach turns round to his bench. The others only shift on their chairs.
    man.rotation.y = man.ahead + (man.coach ? up * (!!man.team !== left ? -2.2 : 2.2) : (1 - k) * 0.06 * Math.sin(now * 0.8));
    if (man.towel) {
      man.towel.visible = up > 0.05;
      man.towel.scale.setScalar(Math.max(0.01, up));
      man.towel.rotation.y = now * man.pace;
      man.towel.position.lerpVectors(...man.towel.fists, swing);
    }
  };
  const fill = () => { crowd.load(); new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('./assets/models/bench.glb', ({ scene: figures }) => {
    figures.updateMatrixWorld(true);
    const dress = (who, wear) => { // one figure in his colours, with his other poses
      const parts = [];
      figures.getObjectByName(who).traverse((o) => {
        if (!o.isMesh) return;
        const from = o.geometry.toNonIndexed(), src = from.attributes.color, count = src.count, rgb = new Float32Array(count * 3);
        tint.set(wear[o.material.name] ?? 0xffffff);
        for (let i = 0; i < count; i++) {
          rgb[i * 3] = src.getX(i) * tint.r;
          rgb[i * 3 + 1] = src.getY(i) * tint.g;
          rgb[i * 3 + 2] = src.getZ(i) * tint.b;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', from.attributes.position);
        geo.setAttribute('normal', from.attributes.normal);
        geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
        geo.morphAttributes = from.morphAttributes;
        geo.morphTargetsRelative = true;
        parts.push(geo);
      });
      const whole = mergeGeometries(parts);
      whole.morphTargetsRelative = true; // the merge drops it
      return whole;
    };
    const posesOf = (who) => { // the place of each of his other poses
      let names = null;
      figures.getObjectByName(who).traverse((o) => { names ??= o.morphTargetDictionary; });
      return names;
    };
    const stand = ([who, x, y, z, turn, wear]) => {
      const man = new THREE.Mesh(dress(who, wear), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.6 }));
      man.signals = posesOf(who);
      man.position.set(x, y, z);
      man.rotation.y = man.ahead = turn;
      man.castShadow = man.receiveShadow = true;
      scene.add(man);
      return man;
    };
    referees.push(...officials.map(stand));
    settle();
    seat = () => {
      for (const man of players.splice(0)) { scene.remove(man); man.geometry.dispose(); man.material.dispose(); }
      [0, 1].flatMap((team) => benchOf(team, clubOf(team, home))).forEach((one, n) => {
        const man = stand(one), team = one[6];
        players.push(Object.assign(man, { team, own: (n * 0.37) % 1, pace: PACE[one[0]], coach: one[0] === 'coach_stand' || one[0] === COACH.who }));
        if (one[0] === 'sub_lean') man.add(man.towel = towel(man.geometry, [man.signals.up, man.signals.up2]));
      });
    };
    seat();
    for (const [to, people] of [[sides, cast], [scene, crew]]) {
      const geos = people.map(([who, x, y, z, turn, wear], n) => {
        const geo = dress(who, wear), at = geo.attributes.position, sway = new Float32Array(at.count * 2);
        for (let i = 0; i < at.count; i++) sway.set([n * 1.7, Math.max(0, at.getY(i) - 0.5)], i * 2);
        geo.setAttribute('sway', new THREE.BufferAttribute(sway, 2));
        geo.morphAttributes = {};
        return geo.rotateY(turn).translate(x, y, z);
      });
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.6 });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.clock = clock;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sway; // his own time, the height above the seat\nuniform float clock;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += sway.y * 0.04 * vec2(sin(clock * 0.9 + sway.x), sin(clock * 0.7 + sway.x * 2.));');
      };
      const all = new THREE.Mesh(mergeGeometries(geos), mat);
      all.castShadow = all.receiveShadow = true;
      mirrored(all);
      to.add(all);
    }
  }); };

  // Stands on three sides: steps, and on each a bench to sit on. The people are in crowd.js.
  const seats = [], [dark, bench] = [0x0b0d12, 0x1a2440].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 1, envMapIntensity: 0 }));
  for (let row = 0; row < 7; row++) {
    const y = 0.5 + row * 0.55, off = row * 0.95;
    for (const s of [-1, 1]) box(0.95, y, 32, dark, s * (12.5 + off), y / 2 - 0.05, 0);
    box(24, y, 0.95, dark, 0, y / 2 - 0.05, -(18.5 + off));
    for (const s of [-1, 1]) box(0.4, 0.4, 32, bench, s * (12.8 + off), y + 0.15, 0);
    box(24, 0.4, 0.4, bench, 0, y + 0.15, -(18.8 + off));
    for (let i = 0; i < 52; i++) for (const s of [-1, 1]) if (Math.random() < 0.93) seats.push([s * (12.5 + off), y, -15.5 + i * 0.6 + (row % 2) * 0.3]);
    for (let i = 0; i < 39; i++) if (Math.random() < 0.93) seats.push([-11.5 + i * 0.6 + (row % 2) * 0.3, y, -(18.5 + off)]);
  }
  const crowd = buildCrowd(scene, seats);
  let meeting = false; // the second referee faces the camera for the toss
  const settle = () => referees.forEach((man, i) => {
    const [, x, , z, turn] = officials[i];
    man.position.set(left ? -x : x, man.position.y, z);
    man.ahead = i && meeting ? 0 : left ? -turn : turn;
  });
  const place = () => {
    sides.rotation.y = left ? Math.PI : 0;
    seating.forEach((m, i) => m.color.set(KIT[clubOf(left ? 1 - i : i, home)].seat));
    bubble.position.x = (left ? -1 : 1) * (TABLE - 2.1);
    bubble.position.z = home ? -2.9 : 2.9;
    settle();
    seat();
  };
  // `team` plays at home: its bench, its coach, and the crowd. The flags and the crest follow TEAMS.
  const host = (team) => { home = team; place(); TEAMS.forEach(({ flag }, i) => hang(hung[i], flag)); crest.visible = !!TEAMS[HOST].crest; if (crest.visible) hang(crest.material, TEAMS[HOST].crest); };
  // The hall from the other end of the court. The player keeps the near side, so it is the benches and the tables that change.
  const turn = (to) => { if (to !== left) { left = to; place(); } };
  place();
  // What shiny things reflect is this hall, seen from above the net, with the lamps over the court that no camera looks up to.
  const over = new THREE.Group(), maker = new THREE.PMREMGenerator(renderer);
  for (const z of [-4, 2, 8, 14]) for (let i = -2; i <= 2; i++) over.add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.7).translate(i * 4, 12, z), lamp));
  scene.add(over);
  scene.position.y = -2.2;
  scene.environment = maker.fromScene(scene, 0.03, 0.1, 60).texture;
  scene.position.y = 0;
  scene.updateMatrixWorld();
  scene.remove(over);
  maker.dispose();
  return {
    painted(halos, boards) { for (const m of painted) m.visible = m.isSprite ? halos : boards; },
    fill, // the people around the court
    key, host, turn, rise(on) { crowd.rise(on); crowd.clear(on); },
    dim: crowd.dim,
    // The figures that folk.js stands in for, with who takes the place of each. They stay, unseen, and he does what they do.
    men: () => [...referees.map((man, i) => [man, `ref${i + 1}`]), ...players.filter((m) => m.coach).map((man) => [man, clubOf(man.team, home) ? 'coach2' : 'coach'])],
    get left() { return left; },
    meet(on) { meeting = on; settle(); },
    // What the hall does about an event of the game: the net shakes, the winner's bench and the crowd react, the referees signal.
    see(e, ball) {
      if (e.type === 'net') struck.value.set(ball.x, -Math.sign(ball.vz) * Math.min(0.5, 0.12 + Math.abs(ball.vz) * 0.2), 0); // the net left it an eighth of its speed
      if (e.type === 'block') struck.value.set(ball.x, e.team ? -0.1 : 0.1, 0);
      if (e.type === 'touch' || e.type === 'block') lastTouch = e.kind ?? 'block';
      crowd.see(e, home);
      if (e.type === 'whistle') call = { at: clock.value, team: e.team, why: null }; // his arm to the side that serves
      if (e.type !== 'point') return;
      cheers[e.winner] = { at: clock.value, big: e.big };
      if (e.bad) tempers[1 - e.winner] = clock.value;
      if (e.winner === home ? e.big : e.bad) shout(e.winner === home ? 'big' : e.bad);
      call = { at: clock.value, team: e.winner, why: e.fault ? null : e.inside ? 'in' : ['block', 'pass', 'free'].includes(lastTouch) ? 'touch' : 'out' };
    },
    tick(dt, ball = { x: 0, z: 0 }) {
      clock.value += dt;
      players.forEach(celebrate);
      wave(clock.value);
      const s = clock.value - said - 0.5; // pops up a beat after the whistle
      bubble.visible = s > 0 && s < 2.8;
      bubble.material.opacity = Math.min(1, s * 8, (2.8 - s) * 4);
      struck.value.z += dt;
      crowd.tick(dt, ball);
      const t = clock.value - call.at, ease = 1 - Math.exp(-dt * 11);
      for (const man of referees) {
        // First the side that won the point, then why. The team at z > 0 is on the first referee's right.
        const show = t < 0.15 || t > 2.3 ? null : t < 1.1 || !call.why ? ((call.team === 0) === (man.ahead > 0) ? 'right' : 'left') : call.why;
        for (const [name, i] of Object.entries(man.signals)) man.morphTargetInfluences[i] += ((name === show ? 1 : 0) - man.morphTargetInfluences[i]) * ease;
        const to = Math.atan2(ball.x - man.position.x, ball.z - man.position.z) - man.ahead; // between calls he follows the ball
        const turn = show ? 0 : Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(to), Math.cos(to)) * 0.7));
        man.rotation.y += (man.ahead + turn - man.rotation.y) * ease * 0.4;
      }
    },
  };
}
