// Frames 159-190: straight-down build on a cream board: bun face / patty / cheese / pickles /
// ketchup + mustard strings, then onion rings fall into place. Layouts traced from frames 159-189.
import * as THREE from 'three';
import { pxCamera, sp, sl } from '../core/camera.js';
import { ringGeo } from '../core/geo.js';
import { screenify, leafShape, screenTube } from '../food/shaped.js';
import { mat, catcherMat } from '../core/material.js';
import { quad } from '../core/build.js';
import { mesh } from '../food/burger.js';
import { pattyFromOutline } from './grilltop.js';
import { camXform } from '../core/data.js';
import { track } from '../core/util.js';

const D = 5000;
let S = null;

const BUN = [[968, 82], [1085, 100], [1175, 130], [1262, 186], [1330, 262], [1384, 346], [1398, 402], [1424, 470], [1429, 560], [1406, 652], [1370, 732], [1330, 832], [1250, 906], [1152, 974], [1040, 1009], [920, 1013], [820, 991], [720, 945], [640, 890], [570, 806], [531, 740], [508, 622], [508, 520], [526, 430], [560, 332], [622, 240], [702, 160], [792, 110], [882, 87]];
const PATTY = [[925, 6], [1020, 32], [1100, 76], [1200, 108], [1262, 125], [1322, 182], [1385, 262], [1386, 330], [1426, 386], [1461, 442], [1463, 482], [1441, 522], [1433, 620], [1416, 700], [1406, 772], [1361, 831], [1321, 931], [1271, 991], [1180, 1011], [1081, 1051], [980, 1073], [899, 1069], [799, 1044], [720, 1000], [689, 974], [600, 925], [521, 845], [499, 790], [495, 700], [459, 640], [447, 545], [454, 490], [489, 420], [491, 360], [550, 262], [601, 200], [645, 126], [721, 100], [800, 66], [861, 18]];
const CHEESE_BACK = [[702, 106], [800, 74], [850, 86], [1000, 172], [1140, 252], [1262, 314], [1272, 330], [1205, 480], [1090, 650], [985, 765], [900, 800], [770, 740], [640, 682], [545, 640], [470, 600], [452, 570], [500, 470], [580, 320], [650, 200]];
const CHEESE_FRONT = [[975, 246], [1010, 250], [1120, 330], [1260, 440], [1400, 560], [1437, 590], [1436, 610], [1370, 700], [1250, 860], [1120, 1020], [1076, 1066], [1050, 1068], [930, 990], [780, 870], [630, 760], [606, 735], [620, 706], [700, 600], [840, 420], [940, 285]];
const PICKLES = [
  { o: [[738, 254], [800, 268], [868, 308], [916, 372], [936, 440], [925, 510], [892, 568], [836, 566], [760, 552], [700, 574], [668, 622], [616, 604], [566, 560], [545, 480], [550, 400], [592, 328], [660, 274]], ridge: 1.35, ra: 0.12 },
  { o: [[1130, 206], [1205, 215], [1268, 258], [1320, 308], [1359, 365], [1342, 440], [1308, 486], [1296, 545], [1238, 592], [1160, 606], [1082, 598], [1020, 548], [992, 476], [978, 380], [992, 305], [1040, 240]], ridge: 1.5, ra: 0.35 },
  { o: [[790, 552], [860, 566], [902, 612], [960, 668], [989, 720], [980, 790], [946, 842], [876, 880], [786, 905], [712, 882], [660, 835], [640, 770], [660, 710], [652, 664], [680, 604], [728, 566]], ridge: 0.15, ra: 0.12 },
  { o: [[1180, 578], [1252, 586], [1308, 640], [1362, 706], [1387, 780], [1360, 856], [1300, 908], [1220, 940], [1130, 946], [1056, 924], [1004, 866], [988, 792], [1008, 720], [1046, 640], [1110, 596]], ridge: 1.42, ra: 0.06 },
];
const KETCHUP = [
  [[1398, 592], [1366, 612], [1352, 650], [1373, 690], [1381, 722], [1352, 770], [1306, 840], [1260, 892], [1190, 916], [1110, 934], [1030, 968], [960, 956], [890, 916], [828, 884], [760, 856], [700, 800], [650, 745], [611, 690], [591, 620], [588, 540], [610, 470], [630, 420], [641, 370], [680, 315], [736, 254], [792, 204], [871, 175], [950, 170], [1040, 194], [1110, 236], [1190, 290], [1250, 336], [1290, 420], [1293, 500], [1290, 528]],
  [[1136, 516], [1091, 474], [1030, 444], [964, 424], [890, 421], [829, 446], [790, 500], [776, 560], [779, 622], [810, 690], [851, 742], [905, 786], [975, 810], [1050, 808], [1116, 770], [1151, 720], [1214, 650], [1260, 590], [1270, 574]],
];
const MUSTARD = [
  [[748, 450], [712, 474], [692, 540], [684, 612], [700, 667], [741, 726], [791, 790], [846, 850], [906, 868], [968, 848]],
  [[1000, 860], [1080, 832], [1160, 804], [1240, 770], [1290, 730], [1303, 660], [1294, 595], [1260, 524], [1200, 470], [1130, 400], [1060, 344], [985, 324], [900, 345], [830, 340], [760, 356], [722, 383]],
];
// onion rings: final ellipse [cx, cy, rx, ry, wall]; fall keys [frame, cx, cy, scale]
const RINGS = [
  { fin: [810, 472, 372, 358, 46], keys: [[171, 560, 250, 3.1], [173, 640, 300, 2.85], [175, 700, 380, 2.4], [178, 722, 466, 1.66], [181, 775, 463, 1.27], [185, 804, 482, 1.1], [189, 810, 472, 1.0]], tilt: [0.08, -0.1] },
  { fin: [822, 506, 244, 264, 50], keys: [[171, 520, 520, 4.2], [173, 540, 520, 3.4], [175, 662, 505, 2.35], [178, 759, 506, 1.63], [181, 796, 505, 1.27], [185, 811, 505, 1.07], [189, 822, 505, 1.0]], tilt: [-0.06, 0.07] },
  { fin: [1018, 550, 282, 278, 30], keys: [[171, 999, 590, 1.72], [172, 976, 592, 1.58], [173, 1010, 601, 1.5], [174, 998, 578, 1.36], [175, 973, 574, 1.22], [176, 964, 582, 1.15], [178, 1016, 552, 1.05], [181, 1017, 557, 1.0], [189, 1018, 550, 1.0]], tilt: [0.05, 0.12] },
];

function surfaceSheet(outline, z, h, matl, seed, opts = {}) {
  return leafShape(D, outline, { z, h, frill: opts.frill ?? 0, jitter: opts.jitter ?? 0.004, mat: matl, seed, texScale: 1.45, fold: opts.fold ?? 0.16, screenData: !!opts.screen, flatProf: true });
}

function build() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const groups = { bun: new THREE.Group(), patty: new THREE.Group(), cheese: new THREE.Group(), pickles: new THREE.Group(), sauce: new THREE.Group(), rings: new THREE.Group() };
  Object.values(groups).forEach((g) => scene.add(g));
  const board = quad(D, -300, -300, 2220, 1380, -75, catcherMat(0.62, '#5a3416'));
  board.userData.noShadow = true;
  scene.add(board);

  // toasted bun face
  const bunMat = mat('bunCut', { a: '#d6b894', b: '#b07c48', c: '#94592c', d: '#c49a70' });
  groups.bun.add(pattyFromOutline(BUN, { h: 40, z: -20, mat: bunMat, seed: 14, lumps: 0.2 }));

  // patty with diagonal grill marks (53 degrees)
  const pm = mat('pattyTop', { a: '#42231a', b: '#6c3d2c', c: '#8f5b45', d: '#bb9078', p: [155, 20, 30, 0.9], q: [1.6, 0.0, 0.797, 0.605] });
  groups.patty.add(pattyFromOutline(PATTY, { h: 46, z: -30, mat: pm, seed: 23, lumps: 0.85 }));

  // melted processed cheese slices
  const cm = mat('cheese', { a: '#b38d34', b: '#bf983c', p: [0.5], side: THREE.DoubleSide });
  const cm2 = mat('cheese', { a: '#ba943a', b: '#c69f42', p: [0.5], side: THREE.DoubleSide });
  groups.cheese.add(surfaceSheet(CHEESE_BACK, 28, 13, cm, 31));
  groups.cheese.add(surfaceSheet(CHEESE_FRONT, 46, 14, cm2, 32));

  // crinkle-cut pickle chips seen from above
  PICKLES.forEach((p, i) => {
    const pk = mat('pickleTop', { a: '#85782a', b: '#413509', c: '#a89844', d: '#cbbb74', p: [p.ridge, 30, p.ra * 6, 0], side: THREE.DoubleSide });
    const m = surfaceSheet(p.o, 74 + (i % 2) * 10, 17, pk, 41 + i, { jitter: 0.012, screen: true, fold: 0.1 });
    groups.pickles.add(m);
  });

  // sauce strings
  const ket = mat('sauce', { a: '#850f03', b: '#b82206', p: [0.19, 0.9, 0.9] });
  const mus = mat('sauce', { a: '#c98604', b: '#e6a40c', p: [0.2, 0.8, 0.6] });
  KETCHUP.forEach((path, k) => groups.sauce.add(screenTube(D, path.map(([x, y], i) => [x, y, 122 + k * 4, 20 + 4.5 * Math.sin(i * 1.9 + k), 14]), { mat: ket, n: 260, ns: 24, noiseAmp: 4, seed: 51 + k })));
  MUSTARD.forEach((path, k) => groups.sauce.add(screenTube(D, path.map(([x, y], i) => [x, y, 106, 15 + 4 * Math.sin(i * 2.3 + k * 2), 11]), { mat: mus, n: 220, ns: 24, noiseAmp: 3, seed: 61 + k })));

  // onion rings
  const onion = mat('onion', { a: '#fcf1de', b: '#fff7ea', c: '#eddcc4', p: [0.45], q: [0.4, 1] });
  const rings = RINGS.map((rg, i) => {
    const [, , rx, ry, wall] = rg.fin;
    const geo = ringGeo(rx + wall / 2, wall, 30, 71 + i, { sz: (ry + wall / 2) / (rx + wall / 2), wob: 0.55 });
    const m = mesh(geo, onion);
    m.rotation.x = Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(m);
    groups.rings.add(holder);
    return holder;
  });

  return { scene, cam, groups, rings };
}

export default {
  id: 'topbuild',
  render(f, E, g) {
    if (!S) S = build();
    const G = S.groups;
    G.bun.visible = f <= 161;
    G.patty.visible = f >= 162;
    G.cheese.visible = f >= 165;
    G.pickles.visible = f >= 168;
    G.sauce.visible = f >= 171;
    G.rings.visible = f >= 171;
    RINGS.forEach((rg, i) => {
      const k = track(rg.keys.map(([a, , , s]) => [a, s]), f);
      const cx = track(rg.keys.map(([a, x]) => [a, x]), f), cy = track(rg.keys.map(([a, , y]) => [a, y]), f);
      // apparent size k is produced by true height above the stack (so focus and shadow follow)
      const z = D * (1 - 1 / k) + 150 + i * 14;
      const holder = S.rings[i];
      holder.position.copy(sp(D, cx, cy, z));
      holder.scale.setScalar((D - z) / D * k);
      holder.rotation.set(rg.tilt[0] * Math.min(1, k - 0.9), rg.tilt[1] * Math.min(1, k - 0.9), (189 - f) * 0.012 * (i - 1));
    });
    const view = f <= 161 ? camXform('topbuild', f) : f >= 171 ? camXform('topbuild2', f) : camXform('topbuild2', 189);
    // measured backdrop
    const bg = g.createLinearGradient(0, 0, 1920, 360);
    [[0, '#bfb29f'], [0.16, '#cdc0ad'], [0.5, '#d8ccbd'], [0.8, '#d8cfc3'], [1, '#d1cbc0']].forEach(([o, c]) => bg.addColorStop(o, c));
    g.fillStyle = bg; g.fillRect(0, 0, 1920, 1080);
    const low = g.createLinearGradient(0, 700, 0, 1080);
    low.addColorStop(0, 'rgba(150,130,100,0)'); low.addColorStop(1, 'rgba(150,130,100,0.14)');
    g.fillStyle = low; g.fillRect(0, 700, 1920, 380);
    const c = E.render3D({
      scene: S.scene, camera: S.cam, samples: f >= 171 ? 48 : 28, frame: f, view,
      dof: { aperture: 15, focus: D - 60 },
      lights: {
        key: { dir: [0.52, 0.42, 0.74], color: [1.35, 1.24, 1.08], soft: 0.075 },
        sky: { color: [0.36, 0.35, 0.34], horizon: [0.3, 0.27, 0.23], axis: [0, 0.2, 1] },
        amb: { top: [0.07, 0.065, 0.06], bot: [0.14, 0.105, 0.07] },
        fill: { dir: [0, 0, 1], color: [0.12, 0.11, 0.095] },
      },
      env: { top: [0.55, 0.52, 0.47], hor: [0.3, 0.26, 0.21], bot: [0.22, 0.16, 0.1], boxes: [{ dir: [0.42, 0.5, 0.76], w: 0.32, h: 0.24, color: [3.2, 3.0, 2.7] }, { dir: [-0.6, 0.45, 0.66], w: 0.14, h: 0.5, color: [1.2, 1.15, 1.05] }] },
      shadow: { center: [0, 0, 60], radius: 1500, pcf: 2.2, skyPcf: 4, bias: 0.0009 },
      grade: { exposure: 0.9, contrast: 1.08, sat: 1.02, grain: 0.014, bloom: 0.025, vig: [0.1, 0.6, 1.3], shoulder: 0.76 },
    });
    g.drawImage(c, 0, 0);
  },
};
export { sl, ringGeo, screenify };
