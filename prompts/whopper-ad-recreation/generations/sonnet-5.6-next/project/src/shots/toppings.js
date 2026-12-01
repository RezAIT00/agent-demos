// Frames 240-257 chopped iceberg lettuce, 272-286 crinkle pickles lifted with tongs,
// 287-303 ketchup squeezed over pickles and a charred patty.
import * as THREE from 'three';
import { pxCamera, sp, sl } from '../core/camera.js';
import { grid, discGeo } from '../core/geo.js';
import { mat } from '../core/material.js';
import { mesh } from '../food/burger.js';
import { shapedSlab, screenTube, pattyBumps } from '../food/shaped.js';
import { camXform } from '../core/data.js';
import { wipeAcross } from '../fx/stripes.js';
import { rng, noise3, track, clamp } from '../core/util.js';

const D = 5000;
let LET = null, PIK = null, KET = null;

// ---------------- lettuce ----------------
function chopGeo(seed, wdt, hgt) {
  const r = rng(seed);
  const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => [x * (0.6 + r() * 0.75), y * (0.6 + r() * 0.75)]);
  const curlU = (r() - 0.5) * 2.3, curlV = (r() - 0.5) * 2.1, off = seed * 0.73;
  return grid(46, 40, (u, v) => {
    const jag = 1 + 0.05 * noise3(u * 4.5 + off, v * 4.5, 1.1) * Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2 + 0.008 * noise3(u * 19, v * 19 + off, 2.0);
    const ax = corners[0][0] + (corners[1][0] - corners[0][0]) * u, ay = corners[0][1] + (corners[1][1] - corners[0][1]) * u;
    const bx = corners[3][0] + (corners[2][0] - corners[3][0]) * u, by = corners[3][1] + (corners[2][1] - corners[3][1]) * u;
    const x = (ax + (bx - ax) * v) * wdt * jag, y = (ay + (by - ay) * v) * hgt * jag;
    const cu = u - 0.5, cv = v - 0.5;
    const z = (curlU * cu * cu + curlV * cv * cv) * wdt * 0.55 + noise3(u * 2.6 + off, v * 2.6, off) * wdt * 0.085
      + noise3(u * 4.2, v * 4.2 + off, 3.0) * wdt * 0.03 + noise3(u * 11 + off, v * 11, 5.0) * 2.5;
    return { p: [x, y, z], uv: [u, v], d: [0, noise3(u * 2, v * 2, off + 9), 0, 0] };
  });
}

function buildLettuce() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const mats = [
    mat('chop', { a: '#5f8236', b: '#84a24e', c: '#b4c684', d: '#ccd8aa', p: [1], side: THREE.DoubleSide }),
    mat('chop', { a: '#879e4c', b: '#a9bc70', c: '#c8d29c', d: '#d9dfba', p: [1], side: THREE.DoubleSide }),
    mat('chop', { a: '#3b6122', b: '#557c32', c: '#80a054', d: '#a3bc82', p: [0.8], side: THREE.DoubleSide }),
    mat('chop', { a: '#a3ae84', b: '#c0c8a4', c: '#d4d9bf', d: '#dfe3cf', p: [0.9], side: THREE.DoubleSide }),
  ];
  const r = rng(2024);
  const add = (x, y, z, w, h, mi, rz, rx, ry, seed) => {
    const m = mesh(chopGeo(seed, w, h), mats[mi]);
    m.position.copy(sp(D, x, y, z));
    m.rotation.set(rx, ry, rz);
    m.scale.setScalar(sl(D, 1, z));
    scene.add(m);
  };
  let n = 0;
  for (let layer = 0; layer < 4; layer++) {
    const nx = 9, ny = 6;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = -150 + (i + r()) * (2220 / nx), y = -120 + (j + r()) * (1320 / ny);
      const z = -560 + layer * 165 + r() * 120;
      const w = 255 + r() * 290 - layer * 6, h = w * (0.42 + r() * 0.55);
      const q = r();
      add(x, y, z, w, h, layer === 0 ? 2 : q < 0.46 ? 0 : q < 0.7 ? 1 : q < 0.95 ? 2 : 3, r() * 6.28, (r() - 0.5) * 1.0, (r() - 0.5) * 1.0, 300 + n++);
    }
  }
  // hero pieces placed where the big leaves sit in the reference
  add(1110, 150, 220, 640, 420, 0, -0.5, 0.15, -0.2, 11);
  add(1650, 370, 150, 400, 340, 1, 0.2, -0.25, 0.2, 12);
  add(620, 330, 170, 350, 130, 3, 0.45, 0.2, 0.1, 13);
  add(870, 750, 190, 330, 390, 1, -0.3, 0.3, -0.1, 14);
  add(1440, 900, 200, 450, 430, 0, 0.35, -0.2, 0.25, 15);
  add(170, 640, 160, 430, 280, 0, -0.15, 0.2, -0.3, 16);
  add(1690, 680, 120, 300, 190, 2, 0.1, 0.3, 0.1, 17);
  add(480, 560, 140, 260, 420, 1, 0.6, -0.1, 0.3, 18);
  add(110, 960, 190, 380, 300, 2, -0.4, 0.15, 0.2, 19);
  add(520, 1010, 150, 280, 340, 3, 0.2, -0.3, 0.1, 20);
  return { scene, cam };
}

export function renderLettuce(f, E, g) {
  if (!LET) LET = buildLettuce();
  const fr = clamp(f, 247, 257);
  let view = camXform('lettuce', fr);
  if (f < 247) { const k = 247 - f; view = { s: view.s - 0.012 * k, tx: view.tx + 13 * k, ty: view.ty + 11 * k }; }
  const c = E.render3D({
    scene: LET.scene, camera: LET.cam, samples: 24, frame: f, view, clear: [0.004, 0.007, 0.003],
    dof: { aperture: 24, focus: D - 150 },
    lights: {
      key: { dir: [-0.55, 0.52, 0.65], color: [1.55, 1.5, 1.35], soft: 0.06 },
      sky: { color: [0.24, 0.3, 0.28], horizon: [0.14, 0.2, 0.17], axis: [0.2, 0.2, 1] },
      amb: { top: [0.04, 0.055, 0.045], bot: [0.03, 0.045, 0.02] },
    },
    env: { top: [0.45, 0.55, 0.55], hor: [0.16, 0.22, 0.16], bot: [0.06, 0.1, 0.04], boxes: [{ dir: [-0.5, 0.5, 0.7], w: 0.3, h: 0.22, color: [2.4, 2.5, 2.4] }, { dir: [0.75, -0.2, 0.62], w: 0.1, h: 0.4, color: [0.7, 0.9, 1.0] }] },
    shadow: { center: [0, 0, -100], radius: 1350, pcf: 2.6, skyPcf: 5, bias: 0.0022, normalOffset: 16 },
    grade: { exposure: 0.84, contrast: 1.1, sat: 0.9, grain: 0.018, bloom: 0.025, vig: [0.22, 0.55, 1.25], shoulder: 0.76, wb: [0.95, 1.01, 0.97] },
  });
  g.drawImage(c, 0, 0);
}

// ---------------- pickles & tongs ----------------
function pickleChip(R, T, seed, material) {
  const geo = discGeo(R, T, seed, { crinkle: R * 0.034, crinkleW: R * 0.34, edgeN: 30, edgeWave: 0.026, wobble: R * 0.016, e: T * 0.46, nTheta: 260 });
  return mesh(geo, material);
}

function buildPickles() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const pk = mat('pickle', { a: '#8d7c10', b: '#3a3203', c: '#b09a1e', d: '#c8b455', p: [2.2], q: [0.025] });
  const pk2 = mat('pickle', { a: '#776c0c', b: '#322c03', c: '#98861a', d: '#bca94e', p: [1.9], q: [0.018] });
  const tub = new THREE.Group(), lifted = new THREE.Group(), tongs = new THREE.Group();
  scene.add(tub, lifted, tongs);
  // chip(x, y, z, radiusPx, tilt toward camera, roll, yaw)
  const chip = (grp, x, y, z, R, rx, rz, ry, m, seed) => {
    const c = pickleChip(R, R * 0.2, seed, m);
    c.position.copy(sp(D, x, y, z));
    c.rotation.set(rx, ry, rz, 'ZXY');
    c.scale.setScalar(sl(D, 1, z));
    grp.add(c);
    return c;
  };
  chip(tub, 560, 800, 140, 430, 0.52, 0.2, 0.3, pk, 1);
  chip(tub, 1310, 850, 190, 440, 0.62, -0.18, -0.2, pk, 2);
  chip(tub, 520, 690, -20, 340, 0.35, 0.32, 1.1, pk2, 3);
  chip(tub, 1500, 700, -140, 370, 0.55, -0.35, 0.6, pk2, 4);
  chip(tub, 110, 880, -180, 330, 0.3, 0.1, 0.8, pk2, 5);
  chip(tub, 760, 1080, 320, 520, 0.22, -0.05, 1.7, pk, 6);
  chip(tub, 1640, 1070, 260, 450, 0.3, -0.12, 0.2, pk, 7);
  chip(tub, 80, 1100, 220, 380, 0.25, 0.1, 2.2, pk, 8);
  const r = rng(61);
  for (let i = 0; i < 22; i++) chip(tub, r() * 2100 - 100, 780 + r() * 330, -900 - r() * 700, 230 + r() * 120, 0.25 + r() * 0.6, (r() - 0.5) * 0.8, r() * 6, r() < 0.5 ? pk2 : pk, 20 + i);
  chip(tub, 390, 520, -1500, 330, 1.0, 0.1, 0, pk2, 50);
  // brine
  const brine = mat('gloss', { a: '#3f3a06', p: [0.07, 0, 0.9, 0], q: [0.2, 0.01, 0, 0] });
  const pool = mesh(new THREE.PlaneGeometry(4200, 2400, 1, 1), brine);
  pool.rotation.x = -Math.PI / 2 + 0.1;
  pool.position.copy(sp(D, 960, 1110, -500));
  tub.add(pool);

  const big = chip(lifted, 960, 450, 60, 345, 1.38, 0.12, -0.15, pk, 60);
  const side = chip(lifted, 1560, 640, 120, 350, 0.72, -0.82, 0.45, pk, 61);
  const steel = mat('metal', { a: '#e6e2d6', p: [0.28, 0, 0.3, 0], q: [0.5, 0.82, 0, 0] });
  tongs.add(screenTube(D, [[1745, -90, 120, 40], [1590, 100, 130, 36], [1430, 280, 120, 32], [1330, 400, 40, 22]], { mat: steel, n: 90, ns: 24, seed: 3 }));
  tongs.add(screenTube(D, [[1930, -80, 0, 44], [1800, 140, 10, 40], [1660, 330, 0, 34], [1560, 480, -60, 22]], { mat: steel, n: 90, ns: 24, seed: 4 }));
  // brine strings falling from the lifted chips
  const drips = new THREE.Group();
  const liq = mat('gloss', { a: '#b2a43c', p: [0.04, 0, 1, 0], q: [0.1, 0.02, 0, 0] });
  for (const [x, y0, y1, w] of [[1130, 690, 1000, 9], [1195, 700, 960, 5], [1640, 880, 1060, 10], [1690, 900, 1040, 4], [1080, 640, 820, 4]]) {
    drips.add(screenTube(D, [[x, y0, 120, w * 1.6], [x + 12, y0 + (y1 - y0) * 0.35, 120, w * 0.5], [x + 4, y0 + (y1 - y0) * 0.7, 120, w * 0.8], [x + 16, y1, 120, w * 0.45]], { mat: liq, n: 60, ns: 12, noiseAmp: 3, seed: x }));
  }
  scene.add(drips);
  return { scene, cam, tub, lifted, tongs, big, side, drips };
}

// [frame, tub dx, tub dy, tub scale, lift dx, lift dy, tongs dx, tongs dy]
const PK = [
  [272, -80, 40, 0.62, -20, 360, 90, 250], [274, -50, 50, 0.65, -10, 350, 60, 200], [276, -20, 40, 0.8, 0, 230, 40, 120],
  [277, 0, 20, 0.9, 10, 130, 20, 70], [279, 0, 0, 1.0, 20, 10, 0, 0], [280, -10, 40, 1.0, -30, 0, 10, 0],
  [282, -40, 170, 0.98, 0, 0, -20, -10], [284, -80, 270, 0.97, -60, -60, -70, -40], [286, -130, 330, 0.96, -120, -100, -110, -60],
];

export function renderPickles(f, E, g) {
  if (!PIK) PIK = buildPickles();
  const k = track(PK.map(([a, ...r]) => [a, r]), f);
  const [dx, dy, s, lx, ly, tx, ty] = k;
  PIK.tub.scale.setScalar(s);
  PIK.tub.position.set(dx + (1 - s) * 60, -dy - (1 - s) * 190, 0);
  PIK.lifted.position.set(lx, -ly, 0);
  PIK.tongs.position.set(tx, -ty, 0);
  PIK.drips.position.set(lx, -ly, 0);
  PIK.drips.visible = f >= 282;
  const bk = g.createLinearGradient(0, 0, 0, 760);
  bk.addColorStop(0, '#33332f'); bk.addColorStop(0.55, '#383731'); bk.addColorStop(1, '#3a361f');
  g.fillStyle = bk; g.fillRect(0, 0, 1920, 1080);
  for (const [x, y, rx, ry, col] of [[1830, 120, 420, 300, '106,108,95'], [120, 330, 360, 240, '66,63,52'], [900, 300, 520, 200, '40,41,38']]) {
    g.save(); g.translate(x, y); g.scale(rx, ry);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(0, `rgba(${col},0.95)`); rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg; g.fillRect(-1, -1, 2, 2); g.restore();
  }
  const c = E.render3D({
    scene: PIK.scene, camera: PIK.cam, samples: 40, frame: f,
    dof: { aperture: 135, focus: D - 190 },
    lights: {
      key: { dir: [-0.4, 0.74, 0.53], color: [1.6, 1.52, 1.28], soft: 0.14 },
      sky: { color: [0.34, 0.34, 0.32], horizon: [0.12, 0.12, 0.1], axis: [0, 0.8, 0.6] },
      amb: { top: [0.05, 0.05, 0.045], bot: [0.09, 0.08, 0.01] },
    },
    env: { top: [0.55, 0.57, 0.58], hor: [0.1, 0.1, 0.09], bot: [0.12, 0.1, 0.02], boxes: [{ dir: [-0.3, 0.85, 0.43], w: 0.5, h: 0.3, color: [3.4, 3.35, 3.1] }, { dir: [0.8, 0.45, 0.4], w: 0.14, h: 0.5, color: [2.0, 2.0, 1.9] }] },
    shadow: { center: [0, -100, -200], radius: 1500, pcf: 2, skyPcf: 3 },
    grade: { exposure: 0.92, contrast: 1.07, sat: 0.94, grain: 0.016, bloom: 0.05, vig: [0.2, 0.55, 1.2], shoulder: 0.76 },
  });
  g.drawImage(c, 0, 0);
}

// ---------------- ketchup ----------------
const KSPINE = [
  [287, [[1560, -90, 124], [1535, 150, 120], [1560, 260, 105], [1620, 330, 92], [1700, 390, 80], [1780, 420, 74], [1850, 435, 70], [1900, 440, 68], [1950, 445, 66], [2010, 450, 66], [2070, 455, 66]]],
  [288, [[1480, -90, 124], [1452, 130, 130], [1445, 300, 122], [1500, 400, 105], [1600, 425, 92], [1700, 432, 80], [1780, 434, 76], [1860, 440, 70], [1920, 445, 68], [1980, 448, 66], [2060, 452, 66]]],
  [290, [[1285, -90, 120], [1262, 150, 130], [1275, 330, 128], [1330, 430, 112], [1440, 450, 100], [1570, 432, 88], [1680, 430, 80], [1780, 436, 74], [1870, 440, 70], [1950, 445, 68], [2050, 450, 66]]],
  [292, [[1115, -90, 112], [1078, 150, 128], [1068, 340, 132], [1120, 475, 126], [1245, 498, 114], [1370, 446, 100], [1500, 418, 90], [1640, 424, 82], [1760, 432, 76], [1890, 438, 70], [2040, 448, 66]]],
  [294, [[862, -90, 110], [836, 150, 122], [808, 350, 130], [830, 525, 134], [975, 590, 124], [1115, 520, 108], [1250, 428, 104], [1420, 375, 98], [1600, 388, 86], [1780, 400, 76], [2030, 420, 68]]],
  [297, [[640, -90, 100], [592, 110, 118], [552, 300, 134], [546, 480, 136], [650, 590, 128], [868, 610, 118], [1050, 552, 114], [1200, 430, 108], [1420, 366, 100], [1650, 386, 82], [1990, 406, 68]]],
  [300, [[220, -90, 100], [250, 140, 110], [280, 360, 124], [350, 545, 136], [560, 622, 128], [850, 600, 116], [1050, 548, 112], [1200, 432, 108], [1420, 366, 100], [1650, 388, 82], [1990, 406, 68]]],
  [303, [[-110, -90, 100], [30, 170, 118], [150, 300, 122], [240, 450, 128], [360, 575, 128], [640, 625, 124], [1040, 552, 112], [1200, 432, 108], [1420, 366, 100], [1650, 388, 82], [1990, 406, 68]]],
];

function buildKetchup() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  // patty cut face with the dark grill bars burnt across it
  const pm = mat('pattyMacro', { a: '#561c0b', b: '#8c3a18', c: '#bd6e3e', d: '#e3bfa6', p: [D, 0, 0, 0] });
  scene.add(shapedSlab(D, {
    top: [[-320, 700], [0, 668], [200, 642], [430, 650], [640, 690], [900, 668], [1100, 642], [1300, 648], [1520, 682], [1760, 668], [1960, 650], [2240, 690]],
    bot: [[-320, 1040], [0, 1055], [400, 1085], [900, 1075], [1300, 1062], [1700, 1072], [2240, 1030]],
    depth: 340, z: -40, profile: 'slab', nTheta: 760, per: 11, mat: pm, bumps: (x, y, z) => noise3(x * 0.0085 + 13, y * 0.011, z * 0.0085) * 15 + noise3(x * 0.02, y * 0.024 + 13, z * 0.02) * 5.5 + noise3(x * 0.052, y * 0.056, z * 0.052 + 13) * 1.3, wobble: 0.008, seed: 13, texScale: 1.5,
  }));
  const fat = mat('gloss', { a: '#e7cdb8', p: [0.12, 0, 0.8, 0], q: [0.35, 0.06, 0, 0] });
  const r = rng(5);
  for (let i = 0; i < 46; i++) {
    const x = 1430 + r() * 470, y = 740 + r() * r() * 240;
    const m = mesh(new THREE.IcosahedronGeometry(5 + r() * r() * 24, 2), fat);
    m.position.copy(sp(D, x, y, 316 + r() * 10));
    m.scale.set(1.2, 0.55 + r() * 0.4, 0.4);
    scene.add(m);
  }
  // mayonnaise line
  scene.add(screenTube(D, [[-200, 668, 220, 18], [200, 636, 240, 30], [520, 668, 230, 20], [900, 650, 150, 24], [1300, 628, 160, 30], [1750, 662, 200, 22], [2100, 640, 200, 20]], { mat: mat('sauce', { a: '#d9cfae', b: '#e9e1c6', p: [0.2, 0.6, 1] }), n: 160, ns: 20, noiseAmp: 6, seed: 31 }));
  // crinkle-cut pickles lying on top, seen almost edge on
  const pk = mat('pickle', { a: '#62600f', b: '#2c2e03', c: '#827a20', d: '#a49c50', p: [1.6], q: [0.0] });
  const pale = mat('pickle', { a: '#74753a', b: '#434912', c: '#92925a', d: '#aaa87c', p: [0.9], q: [0.01] });
  const chip = (x, y, z, R, T, tilt, roll, yaw, m, seed, cr = 22, cw = 150) => {
    const c = mesh(discGeo(R, T, seed, { crinkle: cr, crinkleW: cw, edgeN: 30, edgeWave: 0.025, wobble: 5, e: T * 0.46, nTheta: 260 }), m);
    c.position.copy(sp(D, x, y, z)); c.rotation.set(tilt, yaw, roll, 'ZXY'); c.scale.setScalar(sl(D, 1, z)); scene.add(c);
  };
  chip(40, 555, 40, 440, 150, 0.16, 0.035, 0.15, pk, 3, 24, 170);
  chip(1730, 585, 150, 400, 96, 0.2, -0.04, -0.4, pk, 4, 34, 165);
  chip(900, 450, -420, 440, 120, 0.3, 0.09, 0.9, pale, 5, 30, 170);
  chip(780, 575, -150, 300, 100, 0.22, -0.02, 2.0, pk, 6, 28, 150);
  chip(1520, 470, -520, 400, 90, 0.24, 0.0, 0.5, pale, 7, 24, 160);
  chip(180, 400, -900, 420, 80, 0.3, 0.05, 1.3, pale, 8);
  // onion and cheese far behind
  const onion = mat('onion', { a: '#8c7c4c', b: '#a8996c', c: '#6e5e2c', p: [0.8], q: [0.0] });
  for (const [x, y, z, R] of [[1040, 150, -1700, 260], [260, 270, -1900, 340], [1700, 330, -1500, 300]]) {
    const c = mesh(discGeo(R, 80, x, { wobble: 30 }), onion); c.position.copy(sp(D, x, y, z)); c.rotation.set(0.7, 0.3, 0.2); scene.add(c);
  }
  const ket = mat('sauce', { a: '#b52405', b: '#cd3409', p: [0.2, 1.4, 0.09] });
  const holder = new THREE.Group();
  scene.add(holder);
  return { scene, cam, ket, holder, cache: new Map() };
}

export function renderKetchup(f, E, g) {
  if (!KET) KET = buildKetchup();
  let m = KET.cache.get(f);
  if (!m) {
    const flat = KSPINE.map(([a, p]) => [a, p.flat()]);
    const v = track(flat, f);
    const path = [];
    for (let i = 0; i < 11; i++) path.push([v[i * 3], v[i * 3 + 1], i < 4 ? 330 : 330 - (i - 3) * 34, v[i * 3 + 2], v[i * 3 + 2] * 0.92]);
    m = screenTube(D, path, { mat: KET.ket, n: 240, ns: 56, noiseAmp: 0.8, seed: 2, texScale: 1.5 });
    KET.cache.set(f, m);
  }
  KET.holder.clear();
  KET.holder.add(m);
  // backdrop: soft grey-blue studio with out-of-focus shapes
  const gr = g.createLinearGradient(0, 0, 0, 700);
  gr.addColorStop(0, '#69727a'); gr.addColorStop(0.55, '#7b8184'); gr.addColorStop(1, '#3a3428');
  g.fillStyle = gr; g.fillRect(0, 0, 1920, 1080);
  const view = camXform('ketchup', f);
  const c = E.render3D({
    scene: KET.scene, camera: KET.cam, samples: 36, frame: f, view,
    dof: { aperture: 100, focus: D - 270 },
    lights: {
      key: { dir: [-0.52, 0.62, 0.58], color: [1.75, 1.66, 1.52], soft: 0.1 },
      sky: { color: [0.32, 0.34, 0.36], horizon: [0.16, 0.14, 0.12], axis: [0, 0.8, 0.6] },
      amb: { top: [0.05, 0.05, 0.055], bot: [0.09, 0.05, 0.02] },
      fill: { dir: [0.5, 0.1, 0.86], color: [0.09, 0.075, 0.06] },
    },
    env: { top: [0.5, 0.55, 0.6], hor: [0.14, 0.13, 0.12], bot: [0.08, 0.04, 0.015], boxes: [{ dir: [-0.62, 0.42, 0.66], w: 0.075, h: 0.55, color: [5.5, 5.3, 5.0] }, { dir: [0.1, 0.92, 0.38], w: 0.6, h: 0.2, color: [2.6, 2.6, 2.6] }, { dir: [0.5, 0.2, 0.84], w: 0.05, h: 0.1, color: [4.0, 3.8, 3.5] }] },
    shadow: { center: [0, -150, 0], radius: 1300, pcf: 1.8, skyPcf: 3 },
    grade: { exposure: 1.0, contrast: 1.07, sat: 1.03, grain: 0.015, bloom: 0.04, vig: [0.2, 0.55, 1.25], shoulder: 0.76 },
  });
  g.drawImage(c, 0, 0);
}

export default {
  id: 'toppings',
  render(f, E, g) {
    if (f <= 257) { renderLettuce(f, E, g); if (f <= 246) wipeAcross(g, f); }
    else if (f <= 286) renderPickles(f, E, g);
    else renderKetchup(f, E, g);
  },
};
