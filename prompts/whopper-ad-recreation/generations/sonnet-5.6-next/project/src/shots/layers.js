// Frames 436-519: the assembled Whopper - on the kitchen counter (push-in), two macro slides across the
// layers, and a macro of the crown. All food is 3D, fitted to outlines traced from the reference.
import * as THREE from 'three';
import { pxCamera, sp, sl } from '../core/camera.js';
import { shapedSlab, leafShape, screenTube, pattyBumps, crustBumps } from '../food/shaped.js';
import { foodMats } from '../food/materials.js';
import { sesameGeo, discGeo } from '../core/geo.js';
import { mat, catcherMat } from '../core/material.js';
import { quad } from '../core/build.js';
import { mesh } from '../food/burger.js';
import { sesameOn, noFace } from './hero.js';
import { camXform } from '../core/data.js';
import { rng, noise3, fbm3 } from '../core/util.js';
import { wipeEatToPorch } from '../fx/wipes.js';

const D = 5000;

function kit(overrides = {}) {
  const o = Object.assign({
    heel: ['bunHeel', { a: '#a05c1c', b: '#6c380c', c: '#c9985a', p: [0.06] }],
    crown: ['bunTop', { a: '#bd7c36', b: '#d8ad72', c: '#95501c', d: '#e5c894', p: [0.16] }],
    patty: ['patty', { a: '#3c1a0a', b: '#622c12', c: '#93501f', d: '#c9986e', p: [0.5, 170, 0.3, 1.35] }],
    lettuce: ['lettuce', { a: '#ced99e', b: '#92ae48', c: '#adc462', d: '#e4ebc2', p: [1.0], q: [0.85], side: THREE.DoubleSide }],
    tomato: ['tomato', { a: '#720a03', b: '#9e1304', c: '#b84a30', d: '#b8863e', p: [0.55], q: [0.35] }],
    onion: ['onionSlab', { a: '#a9a699', b: '#e0ded4', c: '#827c6a', p: [0.035, 1] }],
    pickle: ['pickle', { a: '#5a540e', b: '#252803', c: '#7d701c', d: '#a89a4a', p: [1.4] }],
    ketchup: ['sauce', { a: '#6a0602', b: '#9c1304', p: [0.24, 1.3, 0.5] }],
    mayo: ['sauce', { a: '#e2dcc6', b: '#f0ebda', p: [0.22, 0.4, 0.8] }],
  }, overrides);
  const M = {};
  for (const k in o) M[k] = mat(o[k][0], o[k][1]);
  return M;
}

// broad juicy swells with only a little fine crumb
function macroBumps(seed, amp) {
  return (x, y, z) => amp * (noise3(x * 0.0085 + seed, y * 0.011, z * 0.0085) * 13 + fbm3(x * 0.022, y * 0.026 + seed, z * 0.022, 3) * 5.5
    + (Math.abs(noise3(x * 0.05 + seed, y * 0.055, z * 0.05)) - 0.35) * 2.6);
}

function builder(scene, M) {
  const add = (m) => { scene.add(m); return m; };
  const B = {
    add,
    slab: (matl, top, bot, z, depth, o = {}) => add(shapedSlab(D, { top, bot, z, depth, mat: matl, profile: 'slab', ...o })),
    patty: (top, bot, z, depth, seed, bump = 1.1, o = {}) => B.slab(M.patty, top, bot, z, depth, { profile: 'round', nTheta: 640, per: 10, bumps: macroBumps(seed, bump), wobble: 0.008, seed, ...o }),
    tomato: (top, bot, z, depth, seed) => add(noFace(shapedSlab(D, { top, bot, z, depth, mat: M.tomato, profile: 'slab', seed }))),
    onion: (top, bot, z, depth, seed) => B.slab(M.onion, top, bot, z, depth, { profile: 'slab', seed }),
    pickle: (top, bot, z, depth, seed, amp = 9, len = 70) => add(noFace(shapedSlab(D, { top, bot, z, depth, mat: M.pickle, profile: 'round', crinkle: { amp, len, both: 0.95 }, seed, nTheta: 420 }))),
    tube: (matl, path, o = {}) => add(screenTube(D, matl === M.ketchup ? path.map(([x, y, z, w]) => [x, y, z, w * 1.1, w * 0.7]) : path, { mat: matl, noiseAmp: 2, n: 160, ns: 36, sq: 0.84, bumps: (x, y, z) => noise3(x * 0.012, y * 0.012, z * 0.012) * (matl === M.mayo ? 3 : 4.5), ...o })),
    leaf: (matl, outline, z, seed, o = {}) => add(leafShape(D, outline, { z, mat: matl, h: 34, frill: 30, waves: 0.016, jitter: 0.036, fold: 0.95, foldFreq: 0.0062, seed, ...o })),
  };
  return B;
}

// ---------------- counter ----------------
function buildCounter() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const M = kit();
  const B = builder(scene, M);
  const crm = foodMats().sesame;
  B.slab(M.heel, [[380, 788], [600, 800], [900, 812], [1200, 818], [1540, 822]], [[380, 880], [402, 940], [480, 976], [700, 995], [1100, 998], [1400, 990], [1502, 966], [1540, 900]], -60, 330, { bumps: crustBumps(23, 0.4), seed: 23, texScale: 1.4 });
  B.patty([[286, 722], [340, 690], [480, 680], [700, 700], [900, 700], [1100, 704], [1300, 712], [1500, 720], [1618, 748]], [[286, 752], [330, 782], [500, 792], [700, 818], [1000, 828], [1200, 822], [1400, 838], [1520, 842], [1582, 802], [1618, 772]], -30, 330, 25, 0.95);
  B.pickle([[358, 664], [450, 648], [592, 656]], [[358, 714], [450, 718], [592, 690]], 240, 90, 201);
  B.pickle([[722, 656], [800, 640], [900, 636], [990, 642]], [[722, 706], [850, 722], [990, 706]], 300, 90, 202);
  B.pickle([[982, 640], [1080, 646], [1200, 660]], [[982, 704], [1080, 708], [1200, 698]], 200, 90, 203);
  B.pickle([[1330, 680], [1450, 660], [1598, 650]], [[1330, 722], [1450, 746], [1598, 712]], 240, 90, 204);
  B.tube(M.ketchup, [[540, 700, 250, 14], [610, 668, 290, 32], [690, 665, 290, 28], [720, 676, 250, 12]], { seed: 211 });
  B.tube(M.ketchup, [[728, 640, 240, 12], [800, 640, 280, 20], [890, 636, 250, 12]], { seed: 212 });
  B.tube(M.ketchup, [[1180, 668, 220, 14], [1250, 690, 270, 28], [1332, 700, 230, 14]], { seed: 213 });
  B.onion([[380, 612], [500, 584], [620, 584], [700, 604], [728, 632]], [[380, 660], [500, 656], [640, 656], [728, 674]], 260, 110, 221);
  B.onion([[1148, 574], [1300, 554], [1450, 570], [1546, 612]], [[1148, 590], [1300, 602], [1450, 628], [1546, 646]], 190, 130, 223);
  B.onion([[688, 586], [800, 554], [1000, 556], [1200, 576], [1350, 602], [1502, 642]], [[688, 604], [820, 622], [1000, 632], [1200, 656], [1380, 692], [1502, 668]], 330, 110, 222);
  B.tomato([[398, 560], [440, 520], [560, 490], [700, 474], [850, 470], [1004, 482]], [[398, 598], [520, 576], [700, 560], [850, 552], [1004, 556]], 190, 190, 231);
  B.tomato([[996, 454], [1200, 432], [1350, 444], [1480, 480], [1602, 546]], [[996, 546], [1200, 556], [1380, 576], [1530, 596], [1602, 586]], 150, 200, 232);
  B.leaf(M.lettuce, [[314, 378], [380, 366], [422, 396], [472, 354], [522, 386], [642, 364], [702, 396], [642, 432], [590, 466], [482, 500], [420, 522], [406, 552], [360, 526], [348, 470], [324, 450], [346, 418]], 230, 241);
  B.leaf(M.lettuce, [[700, 380], [780, 354], [814, 284], [832, 332], [902, 324], [920, 396], [1000, 420], [1072, 380], [1162, 420], [1164, 490], [1142, 546], [1068, 546], [978, 500], [990, 448], [928, 430], [940, 472], [868, 470], [778, 492], [758, 460], [790, 432], [708, 416]], 350, 242, { frill: 30 });
  B.leaf(M.lettuce, [[1028, 340], [1130, 318], [1282, 270], [1372, 266], [1382, 326], [1472, 346], [1532, 334], [1520, 372], [1626, 328], [1636, 380], [1590, 440], [1636, 476], [1580, 512], [1498, 482], [1530, 420], [1440, 442], [1300, 420], [1178, 420], [1056, 416]], 270, 243);
  B.leaf(M.lettuce, [[380, 420], [600, 340], [850, 330], [1100, 330], [1350, 320], [1560, 400], [1500, 490], [1200, 480], [900, 470], [600, 500], [420, 500]], 40, 244, { h: 50, frill: 24 });
  B.tube(M.mayo, [[540, 366, 220, 14], [640, 386, 300, 30], [720, 410, 300, 26], [790, 388, 260, 14]], { seed: 251, noiseAmp: 7 });
  B.tube(M.mayo, [[920, 372, 230, 14], [990, 392, 300, 34], [1060, 380, 300, 26], [1112, 342, 230, 10]], { seed: 252, noiseAmp: 7 });
  const crown = B.slab(M.crown,
    [[396, 366], [430, 304], [500, 238], [600, 184], [750, 142], [900, 126], [1000, 127], [1150, 140], [1300, 178], [1420, 238], [1492, 300], [1508, 336]],
    [[396, 378], [450, 402], [560, 392], [700, 376], [850, 356], [950, 346], [1100, 340], [1300, 302], [1430, 332], [1508, 340]],
    -50, 350, { profile: 'dome', bumps: crustBumps(27, 0.4), per: 9, seed: 27 });
  sesameOn(scene, crown, 175, 271, 0.8, crm, 0.2);
  // crumbs and a stray shred on the paper
  const crumb = mat('gloss', { a: '#b9894a', p: [0.55, 0, 0, 0], q: [0.3, 0.1, 0, 0] });
  for (const [x, y, r] of [[352, 972, 22], [316, 938, 14], [252, 936, 7], [1192, 990, 11], [1015, 1030, 6], [1500, 1006, 7], [590, 990, 5], [1660, 902, 6], [1608, 910, 5]]) {
    B.tube(crumb, [[x - r, y + 3, 60, r * 0.35], [x, y, 66, r * 0.55], [x + r, y - 4, 60, r * 0.3]], { n: 20, ns: 12, noiseAmp: 3, seed: x });
  }
  B.leaf(M.lettuce, [[286, 872], [310, 862], [340, 864], [356, 884], [330, 892], [296, 892]], 80, 261, { h: 12, frill: 6 });
  const floor = mesh(new THREE.PlaneGeometry(6000, 1500), catcherMat(0.55, '#3a1c0c'));
  floor.rotation.x = -Math.PI / 2; floor.position.y = sp(D, 960, 994, 0).y; floor.userData.noShadow = true;
  B.add(floor);
  return { scene, cam };
}

function counterBg(g, view) {
  // set dressing defocused by a canvas blur; it zooms less than the burger (it is further away)
  const s = 1 + (view.s - 1) * 0.55, tx = view.tx * 0.55 - (s - 1 - (view.s - 1) * 0.55) * 960, ty = view.ty * 0.55;
  g.save();
  g.setTransform(s, 0, 0, s, tx, ty);
  const wall = g.createLinearGradient(500, 0, 1920, 600);
  wall.addColorStop(0, '#8e9094'); wall.addColorStop(0.45, '#c2c4c8'); wall.addColorStop(1, '#a4a6aa');
  g.fillStyle = wall; g.fillRect(-300, -200, 2520, 1500);
  g.filter = 'blur(3.5px)';
  g.strokeStyle = 'rgba(120,122,126,0.55)'; g.lineWidth = 2.5;
  for (let y = 30; y < 760; y += 33) { g.beginPath(); g.moveTo(500, y + 6); g.lineTo(1900, y - 6); g.stroke(); }
  for (let row = 0; row < 23; row++) for (let x = 520 + (row % 2) * 50; x < 1900; x += 100) { g.beginPath(); g.moveTo(x, 30 + row * 33); g.lineTo(x, 63 + row * 33); g.stroke(); }
  const poly = (pts, col, blur = 5) => { g.filter = `blur(${blur}px)`; g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  poly([[-300, -200], [1520, -200], [1300, 8], [760, 130], [360, 232], [-300, 330]], '#161412', 6);
  poly([[-300, 300], [330, 190], [900, 76], [920, 96], [340, 222], [-300, 346]], '#34302c', 5);
  poly([[90, 250], [730, 140], [740, 190], [96, 318]], '#7d7e80', 7);
  poly([[300, 190], [720, 148], [722, 168], [306, 216]], '#c9c8c4', 5);
  poly([[-300, 330], [130, 320], [140, 700], [-300, 720]], '#4a4a4c', 7);
  poly([[40, 330], [80, 330], [86, 700], [46, 700]], '#b9babc', 7);
  poly([[122, 340], [430, 310], [430, 520], [128, 530]], '#2a2b2d', 6);
  poly([[150, 360], [400, 335], [400, 470], [154, 486]], '#0e0f10', 6);
  poly([[70, 540], [440, 520], [440, 700], [66, 710]], '#6d6e70', 7);
  for (let k = 0; k < 5; k++) poly([[90, 560 + k * 30], [420, 546 + k * 30], [420, 556 + k * 30], [90, 570 + k * 30]], '#a9a9a6', 5);
  poly([[1470, 280], [1690, 262], [1692, 336], [1474, 352]], '#4a4a4c', 6);
  g.filter = 'blur(6px)'; g.fillStyle = '#1b1b1c'; for (const bx of [1500, 1532, 1560, 1590, 1626]) g.fillRect(bx, 268, 18, 58);
  poly([[1600, 590], [1760, 560], [1770, 730], [1610, 735]], '#7f8082', 8);
  // crew member at the right edge: black uniform, red collar, bare forearm
  poly([[1862, -80], [2140, -80], [2140, 520], [1900, 480], [1846, 300]], '#141212', 7);
  poly([[1880, -40], [1962, -30], [1940, 40], [1888, 30]], '#8c1c12', 6);
  poly([[1862, 300], [1960, 320], [1975, 560], [1900, 640], [1868, 520]], '#5a3626', 8);
  poly([[1900, 560], [1990, 590], [1900, 720], [1816, 700], [1808, 640]], '#7d6a60', 10);
  poly([[-300, 700], [260, 686], [420, 720], [420, 790], [-300, 800]], '#3a2d24', 9);
  poly([[40, 700], [330, 678], [344, 740], [60, 760]], '#7a3c18', 12);
  poly([[-300, 762], [190, 756], [195, 790], [-300, 800]], '#c4c2bc', 6);
  // counter with deli paper
  g.filter = 'blur(1.5px)';
  const top = g.createLinearGradient(0, 720, 0, 1100);
  top.addColorStop(0, '#a98a74'); top.addColorStop(0.4, '#bd9c84'); top.addColorStop(1, '#b09079');
  g.fillStyle = top; g.beginPath(); g.moveTo(-300, 842); g.lineTo(420, 806); g.lineTo(1500, 750); g.lineTo(2220, 716); g.lineTo(2220, 1300); g.lineTo(-300, 1300); g.closePath(); g.fill();
  g.restore();
  g.save(); g.setTransform(view.s, 0, 0, view.s, view.tx, view.ty);
  const r = rng(91);
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,236,214,0.10)' : 'rgba(80,45,20,0.10)'; g.fillRect(r() * 2100 - 90, 880 + r() * 220, 2 + r() * 5, 1 + r() * 2); }
  g.filter = 'blur(18px)'; g.fillStyle = 'rgba(52,26,10,0.55)'; g.beginPath(); g.ellipse(990, 990, 640, 34, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(1560, 950, 260, 40, -0.06, 0, 7); g.fill();
  g.restore();
}

// ---------------- macro slide 1 (cream backdrop) ----------------
function buildLayersA() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const M = kit({ patty: ['pattyMacro', { a: '#321206', b: '#5e260e', c: '#8c4a22', d: '#a87a5a', p: [D, 0, 0, 0], q: [560, 1060, 1760, 1] }] });
  const B = builder(scene, M);
  B.slab(M.heel, [[96, 1000], [300, 1010], [560, 1040], [900, 1060], [2100, 1070]], [[96, 1060], [200, 1130], [2100, 1180]], -60, 400, { bumps: crustBumps(3, 0.8), seed: 3 });
  B.patty([[8, 840], [60, 780], [150, 735], [300, 705], [470, 712]], [[8, 940], [80, 990], [230, 1000], [380, 1010], [470, 980]], 80, 280, 61, 1.15);
  B.patty([[248, 800], [330, 712], [520, 688], [700, 668], [900, 704], [1100, 740], [1300, 718], [1500, 694], [1700, 742], [1900, 722], [2080, 700]], [[248, 940], [300, 1040], [600, 1064], [900, 1072], [1400, 1096], [2080, 1100]], 240, 330, 62, 1.2);
  B.pickle([[-80, 520], [150, 540], [380, 548], [500, 562], [742, 570]], [[-80, 690], [200, 720], [400, 694], [742, 696]], 40, 140, 301, 18, 130);
  B.pickle([[786, 566], [850, 502], [1000, 506], [1100, 500], [1250, 522], [1400, 532], [1550, 530], [1700, 562], [1902, 592], [2000, 640]], [[786, 702], [900, 664], [1000, 702], [1100, 690], [1250, 732], [1400, 700], [1600, 722], [1800, 762], [2000, 720]], 360, 150, 302, 17, 150);
  B.onion([[132, 392], [300, 380], [500, 410], [760, 440]], [[132, 520], [330, 556], [560, 566], [760, 560]], -80, 200, 311);
  B.onion([[364, 244], [500, 264], [700, 298], [900, 340], [1110, 380], [1250, 400], [1404, 440]], [[364, 382], [500, 422], [700, 470], [900, 502], [1060, 516], [1200, 506], [1404, 472]], 290, 150, 312);
  B.onion([[1114, 300], [1200, 240], [1400, 230], [1700, 240], [2080, 256]], [[1114, 386], [1300, 422], [1600, 432], [2080, 452]], 220, 170, 313);
  B.tomato([[190, 252], [300, 124], [500, 78], [800, 54], [1100, 70], [1300, 118], [1462, 172]], [[190, 284], [262, 334], [380, 322], [600, 270], [900, 262], [1150, 272], [1462, 252]], 90, 230, 321);
  B.tomato([[1448, 172], [1520, 50], [1700, 30], [2080, 60]], [[1448, 192], [1700, 246], [2080, 256]], 130, 230, 322);
  B.slab(M.heel, [[700, -120], [1200, -120], [2080, -100]], [[700, 70], [1000, 80], [1400, 140], [1700, 60], [2080, 70]], -250, 200, { seed: 5 });
  B.leaf(M.lettuce, [[84, -90], [770, -90], [782, 48], [602, 112], [420, 100], [340, 124], [200, 132], [150, 110], [98, 58]], 150, 331, { h: 60 });
  B.tube(M.ketchup, [[-60, 520, 200, 30], [40, 505, 240, 56], [150, 480, 250, 40], [270, 530, 260, 66], [330, 600, 250, 55], [300, 650, 220, 18]], { seed: 341 });
  B.tube(M.ketchup, [[1085, 545, 430, 26], [1130, 505, 510, 55], [1250, 478, 510, 40], [1400, 522, 520, 34], [1560, 534, 510, 30], [1700, 520, 500, 40], [1830, 545, 500, 52], [1960, 630, 440, 40]], { seed: 342 });
  B.tube(M.ketchup, [[792, 470, 300, 30], [775, 560, 360, 34], [765, 640, 340, 24], [768, 694, 300, 10]], { seed: 343 });
  return { scene, cam };
}

// ---------------- macro slide 2 (dark) ----------------
function buildLayersB() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const M = kit({ patty: ['pattyMacro', { a: '#2e1006', b: '#57220c', c: '#80421e', d: '#9c6e50', p: [D, 0, 0, 0], q: [150, 640, 1520, 1] }] });
  const B = builder(scene, M);
  const crumb = mat('bunInside', { a: '#c99a60', b: '#8a4c18', c: '#6a360c', d: '#a06c34', p: [0, 0.4] });
  B.slab(crumb, [[-300, 996], [400, 1002], [900, 1016], [1500, 1022], [2220, 1004]], [[-300, 1120], [2220, 1140]], -20, 380, { bumps: crustBumps(9, 2.0), seed: 9 });
  B.patty([[-300, 660], [0, 636], [300, 640], [500, 596], [700, 660], [900, 692], [1100, 668], [1300, 650], [1500, 652], [1760, 668], [2220, 690]], [[-300, 988], [500, 998], [1000, 1012], [1500, 1024], [2220, 996]], 230, 340, 71, 1.2);
  B.pickle([[-300, 408], [0, 424], [200, 442], [380, 420], [500, 430], [640, 470], [750, 440], [902, 470]], [[-300, 590], [0, 600], [200, 620], [300, 610], [500, 652], [700, 662], [902, 642]], 260, 150, 401, 20, 170);
  B.pickle([[866, 372], [1100, 360], [1400, 432], [1600, 452], [1700, 470], [1920, 450], [2220, 440]], [[866, 522], [1100, 562], [1400, 612], [1600, 632], [1920, 642], [2220, 630]], 90, 170, 402, 20, 180);
  B.onion([[-300, 250], [0, 250], [300, 282], [504, 302]], [[-300, 384], [0, 390], [300, 422], [504, 400]], 10, 200, 411);
  B.onion([[116, 118], [300, 104], [600, 120], [900, 150], [1200, 170], [1500, 200], [2020, 252]], [[116, 268], [300, 290], [600, 320], [900, 350], [1200, 390], [1600, 432], [2020, 446]], 280, 160, 412);
  B.tomato([[466, -100], [1000, -110], [1500, -90], [2100, -60]], [[466, 62], [800, 112], [1100, 152], [1400, 192], [1700, 232], [2100, 256]], 200, 230, 421);
  B.tomato([[-300, -80], [200, -90], [500, -40]], [[-300, 150], [150, 150], [500, 90]], 80, 220, 422);
  B.leaf(M.lettuce, [[1768, 20], [1850, -40], [1990, -20], [1960, 40], [1880, 60], [1800, 112], [1772, 70]], 440, 431, { h: 24 });
  B.tube(M.ketchup, [[40, 452, 380, 20], [110, 400, 450, 58], [210, 362, 450, 36], [370, 382, 440, 30], [520, 412, 430, 34], [650, 438, 420, 22], [750, 404, 420, 36], [870, 418, 440, 50], [990, 500, 450, 70], [1090, 590, 450, 74], [1140, 676, 420, 44], [1160, 710, 380, 12]], { seed: 441, n: 260 });
  return { scene, cam };
}

// ---------------- crown macro ----------------
function buildCrown() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const M = kit({
    crown: ['bunTop', { a: '#8c4210', b: '#a86c34', c: '#722a06', d: '#c09e70', p: [0.07] }],
    lettuce: ['lettuce', { a: '#6a7e3c', b: '#2a420c', c: '#3b5416', d: '#849850', p: [0.7], q: [0.9], side: THREE.DoubleSide }],
    mayo: ['sauce', { a: '#d6d4bc', b: '#e4e2ce', p: [0.2, 0.6, 0.05] }],
  });
  const B = builder(scene, M);
  const crumb = mat('bunInside', { a: '#d9bb8c', b: '#b08a58', c: '#8c6434', d: '#c8a46c', p: [0, 0.2] });
  // pale crumb of the cut face under the crust
  B.slab(crumb, [[-300, 440], [100, 458], [400, 470], [640, 484], [800, 548], [980, 540], [1150, 620], [1300, 760]], [[-300, 560], [300, 560], [600, 600], [900, 680], [1100, 760], [1300, 812]], 40, 380, { bumps: crustBumps(19, 3.4), seed: 19, nTheta: 520 });
  const bigCrown = B.slab(M.crown,
    [[-560, 80], [-300, -160], [150, -140], [490, -6], [700, 36], [900, 118], [1100, 258], [1200, 362], [1296, 480], [1352, 560], [1372, 652], [1362, 730], [1340, 778]],
    [[-560, 300], [-300, 470], [0, 468], [300, 478], [600, 482], [760, 560], [900, 546], [1100, 628], [1250, 740], [1340, 780]],
    60, 420, { profile: 'dome', bumps: crustBumps(29, 0.55), per: 10, nTheta: 520, seed: 29, texScale: 1.5 });
  // individually placed sesame seeds (position, size, angle)
  const sm = foodMats().sesame;
  const geo = sesameGeo();
  const seeds = [[36, 18, 55, 0.7], [18, 66, 62, 0.3], [32, 170, 66, 0.5], [6, 236, 52, 1.25], [160, 390, 60, 0.75], [366, 408, 58, 1.5], [492, 276, 52, -0.75], [562, 142, 54, 0.9], [534, 84, 60, 0.45], [694, 270, 52, 0.12], [734, 122, 44, 0.35], [540, 20, 52, 0.4], [700, 50, 38, 0.4], [868, 122, 38, 0.35], [932, 202, 48, 0.55], [1002, 186, 36, 0.6], [1022, 438, 46, 0.9], [1066, 508, 52, 1.35], [1114, 440, 44, 1.1], [1128, 338, 38, 0.7], [1196, 456, 44, 1.2], [1262, 500, 42, 1.25], [1300, 548, 36, 1.3], [776, 92, 30, 0.4], [1106, 262, 30, 0.8], [1330, 590, 30, 1.4]];
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const [x, y, w, a] of seeds) {
    const dir = sp(D, x, y, 0).sub(cam.position).normalize();
    ray.set(cam.position, dir);
    const hit = ray.intersectObject(bigCrown, false)[0];
    if (!hit) continue;
    const n = hit.face.normal.clone().transformDirection(bigCrown.matrixWorld);
    if (n.dot(dir) > 0) n.negate();
    const m = mesh(geo, sm);
    const size = sl(D, w * 2.1, hit.point.z) / 34;
    m.position.copy(hit.point).addScaledVector(n, size * 3.6);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    // long axis follows the measured on-screen angle
    const along = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const want = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    want.addScaledVector(n, -want.dot(n)).normalize();
    const ang = Math.atan2(along.clone().cross(want).dot(n), along.dot(want));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(n, ang));
    m.quaternion.copy(q);
    m.scale.setScalar(size);
    B.add(m);
  }
  B.tube(M.mayo, [[-100, 590, 330, 90], [120, 580, 420, 105], [330, 570, 440, 82], [500, 600, 400, 48], [560, 640, 380, 20]], { seed: 501, noiseAmp: 2, ns: 44, sq: 1 });
  B.tube(M.mayo, [[170, 600, 420, 80], [160, 720, 430, 84], [130, 800, 400, 40]], { seed: 502, noiseAmp: 2, sq: 1 });
  B.tube(M.mayo, [[590, 660, 330, 46], [700, 690, 400, 90], [770, 760, 400, 78], [800, 840, 360, 30]], { seed: 503, noiseAmp: 2, sq: 1 });
  B.tube(M.mayo, [[800, 690, 200, 62], [960, 720, 290, 92], [1120, 750, 290, 82], [1230, 760, 240, 40]], { seed: 504, noiseAmp: 2, sq: 1 });
  B.leaf(M.lettuce, [[-200, 690], [60, 760], [100, 836], [236, 722], [304, 744], [424, 770], [452, 802], [380, 506], [412, 502], [452, 560], [566, 628], [640, 652], [704, 724], [662, 782], [560, 800], [440, 812], [420, 900], [300, 1020], [-200, 1200]], 560, 511, { h: 60, frill: 30, waves: 0.0105, jitter: 0.025, fold: 0.8 });
  B.leaf(M.lettuce, [[60, 830], [250, 800], [440, 830], [650, 790], [790, 764], [900, 832], [1000, 1010], [1040, 1180], [200, 1180]], 500, 512, { h: 90, frill: 34, waves: 0.0095, jitter: 0.028, fold: 0.75 });
  B.leaf(M.lettuce, [[216, 940], [330, 880], [470, 876], [640, 806], [680, 870], [600, 960], [700, 1060], [500, 1160], [260, 1100]], 640, 513, { h: 40, frill: 32, waves: 0.011, jitter: 0.028, fold: 0.8 });
  B.leaf(M.lettuce, [[900, 850], [1002, 1000], [1200, 970], [1300, 858], [1382, 828], [1522, 808], [1492, 880], [1574, 910], [1500, 990], [1420, 1080], [1100, 1140], [950, 1100]], 200, 514, { h: 50, frill: 28, waves: 0.0105, jitter: 0.026, fold: 0.8 });
  B.leaf(M.lettuce, [[700, 760], [900, 820], [1200, 840], [1100, 960], [860, 940]], 40, 515, { h: 60, frill: 24 });
  B.tomato([[-300, 1004], [0, 1010], [90, 1060]], [[-300, 1180], [90, 1180]], 500, 160, 521);
  B.tomato([[80, 1050], [600, 1060], [1100, 1040]], [[80, 1180], [1100, 1180]], 300, 200, 522);
  return { scene, cam };
}

const scenes = {};
const get = (k, fn) => scenes[k] || (scenes[k] = fn());

const MACRO_LIGHTS = {
  key: { dir: [0.28, 0.72, 0.64], color: [1.75, 1.55, 1.32], soft: 0.08 },
  sky: { color: [0.28, 0.25, 0.22], horizon: [0.18, 0.13, 0.09], axis: [0.1, 0.7, 0.7] },
  amb: { top: [0.045, 0.036, 0.028], bot: [0.12, 0.06, 0.025] },
  fill: { dir: [-0.25, 0.05, 0.97], color: [0.1, 0.075, 0.055] },
};
const MACRO_ENV = {
  top: [0.55, 0.5, 0.43], hor: [0.2, 0.15, 0.1], bot: [0.1, 0.055, 0.025],
  boxes: [
    { dir: [0.46, 0.52, 0.72], w: 0.1, h: 0.07, color: [10.0, 9.2, 8.2] },
    { dir: [0.0, 0.9, 0.43], w: 0.65, h: 0.16, color: [3.0, 2.8, 2.5] },
    { dir: [-0.66, 0.3, 0.69], w: 0.06, h: 0.22, color: [4.2, 3.9, 3.5] },
    { dir: [0.1, 0.14, 0.985], w: 0.03, h: 0.04, color: [6.5, 6.0, 5.4] },
  ],
};

export default {
  id: 'layers',
  render(f, E, g) {
    let spec;
    if (f <= 463) {
      const S = get('counter', buildCounter);
      const view = camXform('counter', f);
      counterBg(g, view);
      spec = {
        scene: S.scene, camera: S.cam, samples: 28, view, dof: { aperture: 40, focus: D - 250 },
        lights: {
          key: { dir: [-0.35, 0.8, 0.49], color: [1.5, 1.42, 1.28], soft: 0.2 },
          sky: { color: [0.36, 0.36, 0.37], horizon: [0.24, 0.22, 0.2], axis: [0.0, 0.85, 0.52] },
          amb: { top: [0.06, 0.06, 0.062], bot: [0.16, 0.11, 0.07] },
          fill: { dir: [0.35, 0.1, 0.93], color: [0.14, 0.12, 0.1] },
        },
        env: { top: [0.6, 0.61, 0.62], hor: [0.3, 0.29, 0.28], bot: [0.22, 0.16, 0.11], boxes: [{ dir: [-0.3, 0.75, 0.59], w: 0.5, h: 0.22, color: [2.8, 2.7, 2.55] }, { dir: [0.85, 0.28, 0.44], w: 0.14, h: 0.5, color: [1.6, 1.62, 1.66] }] },
        shadow: { center: [0, -100, 0], radius: 1150, pcf: 2, skyPcf: 3 },
        grade: { exposure: 0.94, contrast: 1.07, sat: 0.99, grain: 0.014, bloom: 0.025, vig: [0.2, 0.55, 1.25], shoulder: 0.75 },
      };
    } else {
      const isCrown = f >= 478 && f <= 490;
      const S = f <= 477 ? get('A', buildLayersA) : isCrown ? get('C', buildCrown) : get('B', buildLayersB);
      const name = f <= 477 ? 'layers' : isCrown ? 'crownm' : 'layersd';
      const bg = g.createLinearGradient(0, 0, 1920, 500);
      if (f <= 477) { bg.addColorStop(0, '#f6eed9'); bg.addColorStop(0.4, '#efe3c8'); bg.addColorStop(1, '#2a140a'); }
      else if (isCrown) { bg.addColorStop(0, '#e2d3b6'); bg.addColorStop(0.55, '#ebdfc4'); bg.addColorStop(1, '#e8dcc0'); }
      else { bg.addColorStop(0, '#120604'); bg.addColorStop(1, '#0d0503'); }
      g.fillStyle = bg; g.fillRect(0, 0, 1920, 1080);
      if (f <= 477) { g.fillStyle = '#160904'; g.fillRect(760, 0, 1160, 1080); }
      const lights = isCrown
        ? { ...MACRO_LIGHTS, key: { dir: [-0.5, 0.66, 0.56], color: [1.7, 1.52, 1.28], soft: 0.06 }, sky: { color: [0.2, 0.18, 0.15], horizon: [0.12, 0.09, 0.06], axis: [-0.3, 0.6, 0.74] } }
        : MACRO_LIGHTS;
      spec = {
        scene: S.scene, camera: S.cam, samples: 40, view: camXform(name, f),
        dof: { aperture: isCrown ? 135 : 100, focus: D - (isCrown ? 500 : 450) },
        lights, env: MACRO_ENV,
        shadow: { center: [0, -50, 150], radius: 1350, pcf: 1.8, skyPcf: 3 },
        grade: { exposure: f >= 491 ? 0.9 : 0.96, contrast: 1.1, sat: 1.0, grain: 0.014, bloom: 0.055, bloomThreshold: 0.95, vig: [0.2, 0.55, 1.25], shoulder: 0.74 },
      };
    }
    spec.frame = f;
    g.drawImage(E.render3D(spec), 0, 0);
    if (f >= 508) wipeEatToPorch(g, f);
  },
};
export { discGeo, quad };
