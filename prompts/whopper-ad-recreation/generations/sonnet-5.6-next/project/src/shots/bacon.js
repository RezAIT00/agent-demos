// Frames 380-410: candied bacon falls onto a cheese-covered patty. Frames 411-435: slow slide across
// the finished bacon and cheese. Every rasher is a wavy 3D sheet fitted to traced edge curves.
import * as THREE from 'three';
import { pxCamera } from '../core/camera.js';
import { sheetBetween } from '../food/sheet.js';
import { shapedSlab, leafShape, screenTube, pattyBumps } from '../food/shaped.js';
import { mat } from '../core/material.js';
import { camXform } from '../core/data.js';
import { track, lerp } from '../core/util.js';

const D = 5000;
let DROP = null, MAC = null;

function mats() {
  return {
    bacon: mat('baconMacro', { a: '#4e090c', b: '#9c2108', c: '#bf5614', d: '#d89a66', side: THREE.DoubleSide }),
    baconDark: mat('baconMacro', { a: '#320508', b: '#681008', c: '#92300e', d: '#b0704a', side: THREE.DoubleSide }),
    cheese: mat('cheese', { a: '#d2901c', b: '#e4a834', p: [0.02], side: THREE.DoubleSide }),
    patty: mat('patty', { a: '#1b0c06', b: '#2e170b', c: '#4c2814', d: '#7d5c47', p: [0, 0, 0, 1.6] }),
  };
}

const K396L = [[300, -80], [330, 120], [350, 260], [370, 400], [362, 540], [350, 680], [368, 830], [420, 980], [480, 1130]];
const K396R = [[1160, -80], [1180, 90], [1270, 240], [1390, 330], [1370, 460], [1275, 540], [1260, 680], [1295, 860], [1270, 1130]];
const K406L = [[600, 330], [550, 400], [520, 480], [500, 580], [520, 690], [535, 790], [525, 900], [500, 1000], [470, 1130]];
const K406R = [[1240, 300], [1330, 380], [1340, 470], [1420, 560], [1470, 690], [1500, 800], [1530, 880], [1560, 990], [1500, 1130]];
const DROP_OFF = [[381, [-900, -1500]], [382, [-760, -1250]], [384, [-590, -900]], [386, [-500, -700]], [388, [-410, -480]], [390, [-300, -300]], [392, [-150, -160]], [394, [-50, -60]], [396, [0, 0]], [411, [0, 0]]];
const B_OFF = [[381, [260, -900]], [386, [230, -760]], [388, [200, -600]], [392, [90, -260]], [396, [0, 0]], [406, [20, 40]], [411, [40, 80]]];
const C_OFF = [[381, [-330, -900]], [384, [-260, -480]], [386, [-220, -260]], [388, [-180, 0]], [392, [-60, -40]], [396, [0, 0]], [411, [0, 0]]];

function buildDrop() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const M = mats();
  const add = (m, g = scene) => { g.add(m); return m; };
  // patty and the cheese draped over it
  add(shapedSlab(D, { top: [[100, 1010], [230, 895], [420, 862], [700, 882], [900, 898], [1100, 888], [1300, 902], [1520, 930], [1760, 946], [2000, 960]], bot: [[100, 1150], [600, 1260], [2000, 1230]], depth: 360, z: -80, profile: 'slab', nTheta: 560, per: 9, mat: M.patty, bumps: pattyBumps(31, 1.4), seed: 31 }));
  add(screenTube(D, [[-120, 1180, 200, 90], [60, 960, 260, 105], [250, 845, 270, 52], [500, 815, 275, 44], [760, 838, 270, 38], [1000, 848, 260, 40], [1300, 862, 260, 36], [1540, 905, 250, 46], [1750, 905, 240, 34], [2000, 900, 230, 42]].map(([x, y, z, w]) => [x, y, z, w, w * 0.62]), { mat: M.cheese, n: 220, ns: 40, noiseAmp: 5, seed: 7 }));
  add(leafShape(D, [[-80, 850], [300, 790], [800, 800], [1300, 830], [2000, 870], [2000, 700], [1500, 700], [1100, 650], [560, 610], [200, 690], [-80, 720]], { z: -420, h: 40, frill: 0, jitter: 0.008, fold: 0.5, foldFreq: 0.004, flatProf: true, mat: M.cheese, seed: 12 }));
  // melted-cheese blister catching the key light
  add(screenTube(D, [[730, 712, 40, 24], [830, 742, 140, 34], [1000, 782, 150, 26], [1200, 802, 140, 30], [1360, 826, 130, 20], [1480, 836, 80, 8]].map(([x, y, z, w]) => [x, y, z, w, w * 0.5]), { mat: mat('gloss', { a: '#c98a2c', p: [0.04, 0, 1, 0], q: [0.2, 0.01, 0, 0] }), n: 100, ns: 24, noiseAmp: 4, seed: 9 }));

  const A = new THREE.Group(), B = new THREE.Group(), C = new THREE.Group(), Dg = new THREE.Group();
  scene.add(A, B, C, Dg);
  // right-hand rasher
  add(sheetBetween(D, [[1200, -480], [1440, -120], [1540, 120], [1640, 300], [1790, 520], [1930, 760]], [[1520, -520], [1760, -140], [1880, 80], [1990, 250], [2060, 430], [2080, 700]], { z: 60, mat: M.baconDark, seed: 5, waves: { amp: 34, n: 2.0, phase: 1 }, lipA: 22 }), B);
  // left-hand rasher curling along the cheese
  add(sheetBetween(D, [[-140, 800], [60, 640], [240, 470], [420, 400], [560, 470], [640, 640]], [[-100, 1030], [120, 860], [300, 700], [420, 640], [500, 740], [560, 880]], { z: 40, mat: M.bacon, seed: 8, waves: { amp: 40, n: 2.4, phase: 0.4 }, lipA: 30 }), C);
  add(sheetBetween(D, [[-160, 330], [60, 240], [260, 260], [420, 380]], [[-160, 640], [80, 520], [260, 500], [400, 600]], { z: -180, mat: M.baconDark, seed: 18, waves: { amp: 36, n: 1.8, phase: 2 } }), C);
  // back arch
  add(sheetBetween(D, [[500, 560], [640, 300], [900, 190], [1160, 200], [1420, 150], [1700, 240], [1900, 330]], [[640, 640], [760, 440], [960, 330], [1180, 330], [1420, 300], [1660, 380], [1860, 470]], { z: -230, mat: M.baconDark, seed: 14, waves: { amp: 44, n: 3, phase: 0.8 }, lipA: 26 }), Dg);
  return { scene, cam, A, B, C, Dg, M, aMesh: null, cache: new Map() };
}

function mainStrip(f) {
  const t = Math.min(1, Math.max(0, (f - 397) / 9));
  const e = t * t * (3 - 2 * t);
  const key = e.toFixed(3);
  let m = DROP.cache.get(key);
  if (!m) {
    const L = K396L.map((p, i) => [lerp(p[0], K406L[i][0], e), lerp(p[1], K406L[i][1], e)]);
    const R = K396R.map((p, i) => [lerp(p[0], K406R[i][0], e), lerp(p[1], K406R[i][1], e)]);
    m = sheetBetween(D, L, R, { z: 270, thick: 34, mat: DROP.M.bacon, seed: 2, waves: { amp: 38, n: 1.9, phase: 2.2 }, belly: 120, lipB: 26, noise: 16 });
    DROP.cache.set(key, m);
  }
  return m;
}

const GRADE = { exposure: 0.95, contrast: 1.04, sat: 0.98, grain: 0.014, bloom: 0.07, bloomThreshold: 0.95, vig: [0.14, 0.6, 1.3], shoulder: 0.74 };
const LIGHTS = {
  key: { dir: [-0.5, 0.62, 0.6], color: [1.85, 1.68, 1.46], soft: 0.09 },
  sky: { color: [0.36, 0.34, 0.31], horizon: [0.24, 0.19, 0.14], axis: [0.05, 0.75, 0.66] },
  amb: { top: [0.06, 0.05, 0.04], bot: [0.16, 0.09, 0.04] },
  fill: { dir: [0.3, 0.1, 0.95], color: [0.12, 0.095, 0.07] },
};
const ENV = {
  top: [0.65, 0.6, 0.52], hor: [0.34, 0.29, 0.22], bot: [0.14, 0.08, 0.04],
  boxes: [
    { dir: [-0.45, 0.55, 0.7], w: 0.14, h: 0.1, color: [9.0, 8.4, 7.6] },
    { dir: [0.18, 0.9, 0.4], w: 0.6, h: 0.18, color: [3.2, 3.0, 2.7] },
    { dir: [0.66, 0.3, 0.69], w: 0.07, h: 0.24, color: [5.0, 4.7, 4.2] },
    { dir: [-0.12, 0.16, 0.98], w: 0.04, h: 0.05, color: [6.0, 5.6, 5.0] },
  ],
};

function studioBg(g, stops) {
  const v = g.createLinearGradient(0, 0, 1920, 760);
  stops.forEach(([o, c]) => v.addColorStop(o, c));
  g.fillStyle = v; g.fillRect(0, 0, 1920, 1080);
}

function renderDrop(f, E, g) {
  if (!DROP) DROP = buildDrop();
  const S = DROP;
  if (S.aMesh) S.A.remove(S.aMesh);
  S.aMesh = mainStrip(f);
  S.A.add(S.aMesh);
  const pos = (keys, k) => { const v = track(keys, k); return [v[0], v[1]]; };
  const place = (grp, keys, k) => { const [x, y] = pos(keys, k); grp.position.set(x, -y, 0); };
  const motion = (dt) => {
    place(S.A, DROP_OFF, f + dt * 0.75);
    place(S.B, B_OFF, f + dt * 0.75);
    place(S.C, C_OFF, f + dt * 0.75);
    const [x, y] = pos(DROP_OFF, f - 3 + dt * 0.75);
    S.Dg.position.set(x * 0.4 + track([[397, 120], [404, 0]], f), -y * 0.5, 0);
  };
  motion(0);
  S.A.visible = f >= 382; S.B.visible = f >= 386; S.C.visible = f >= 382; S.Dg.visible = f >= 397;
  studioBg(g, [[0, '#d1c4ab'], [0.45, '#cbbfa4'], [1, '#c2b69c']]);
  const view = camXform('bacondrop', Math.min(f, 400));
  const c = E.render3D({
    scene: S.scene, camera: S.cam, samples: 40, frame: f, motion,
    view: camXform('bacondrop', f),
    dof: { aperture: 105, focus: D - 290 },
    lights: LIGHTS, env: ENV,
    shadow: { center: [0, -150, 0], radius: 1350, pcf: 1.8, skyPcf: 3 },
    grade: GRADE,
  });
  g.drawImage(c, 0, 0);
  return view;
}

function buildMacro() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const M = mats();
  const add = (m) => { scene.add(m); return m; };
  const sheet = (a, b, o) => add(sheetBetween(D, a, b, o));
  add(shapedSlab(D, { top: [[-300, 720], [0, 700], [330, 660], [560, 760], [700, 930], [1000, 880], [1200, 850], [1500, 900], [1800, 960], [2200, 960]], bot: [[-300, 1160], [600, 1240], [1500, 1180], [2200, 1100]], depth: 420, z: -120, profile: 'slab', nTheta: 520, per: 9, mat: M.patty, bumps: pattyBumps(33, 1.6), seed: 33 }));
  add(leafShape(D, [[296, 612], [480, 588], [700, 616], [900, 716], [1190, 798], [1176, 842], [920, 948], [726, 1006], [682, 978], [598, 834], [446, 722], [318, 662]], { z: 330, h: 34, frill: 0, jitter: 0.004, fold: 0.18, foldFreq: 0.0035, flatProf: true, mat: M.cheese, seed: 22 }));
  add(leafShape(D, [[250, 560], [700, 520], [1100, 600], [1250, 780], [900, 760], [500, 640]], { z: 90, h: 34, frill: 0, jitter: 0.006, fold: 0.25, foldFreq: 0.004, flatProf: true, mat: M.cheese, seed: 23 }));
  // the big front rasher with its curled dark edge
  sheet([[462, 366], [620, 560], [900, 640], [1150, 640], [1240, 800], [1270, 960], [1380, 1160]], [[760, 150], [1000, 380], [1330, 500], [1640, 380], [1830, 340], [1990, 420], [2100, 640]],
    { z: 330, thick: 44, mat: M.bacon, seed: 41, waves: { amp: 58, n: 1.7, phase: 0.6 }, belly: 80, lipA: 70, noise: 18, nu: 200, nv: 60 });
  sheet([[1240, 800], [1400, 620], [1700, 520], [2000, 560]], [[1380, 1180], [1620, 1100], [1840, 1080], [2080, 1000]], { z: 330, thick: 40, mat: M.bacon, seed: 43, waves: { amp: 40, n: 2.1, phase: 2.4 }, belly: 90, noise: 18 });
  // folded rasher behind
  sheet([[190, 90], [420, 280], [520, 360], [760, 470], [1100, 520], [1560, 450]], [[200, -80], [520, 60], [840, -40], [1100, -60], [1280, 140], [1580, 380]],
    { z: 20, thick: 36, mat: M.bacon, seed: 47, waves: { amp: 55, n: 2.2, phase: 1.5 }, belly: 70, lipA: 30 });
  sheet([[-120, 190], [120, 230], [360, 130], [560, 190]], [[-120, 300], [100, 380], [340, 320], [500, 430]], { z: 130, mat: M.baconDark, seed: 51, waves: { amp: 40, n: 2, phase: 0.2 }, lipA: 30, belly: 50 });
  sheet([[-140, 330], [140, 290], [320, 360], [340, 560]], [[-140, 520], [60, 520], [220, 600], [300, 700]], { z: 210, mat: M.baconDark, seed: 53, waves: { amp: 34, n: 1.6, phase: 3 }, belly: 60, lipB: 24 });
  sheet([[-140, 420], [100, 450], [260, 600], [320, 700]], [[-140, 740], [60, 730], [180, 720], [300, 705]], { z: 240, mat: M.baconDark, seed: 55, waves: { amp: 22, n: 1.4, phase: 1 }, belly: 40 });
  // out of focus rashers at the back
  sheet([[170, 60], [420, -60], [700, 20], [900, -40]], [[240, 210], [450, 140], [700, 200], [900, 120]], { z: -520, mat: M.bacon, seed: 57, waves: { amp: 40, n: 2, phase: 0 } });
  sheet([[1420, 300], [1580, 90], [1720, 60], [2000, 140]], [[1560, 460], [1700, 300], [1850, 330], [2020, 260]], { z: -460, mat: M.bacon, seed: 59, waves: { amp: 40, n: 2.3, phase: 1 }, belly: 50 });
  return { scene, cam };
}

function renderMacro(f, E, g) {
  if (!MAC) MAC = buildMacro();
  studioBg(g, [[0, '#d8ccae'], [0.6, '#dfd2b4'], [1, '#d6c9ac']]);
  const c = E.render3D({
    scene: MAC.scene, camera: MAC.cam, samples: 40, frame: f, view: camXform('baconmacro', f),
    dof: { aperture: 125, focus: D - 380 },
    lights: LIGHTS, env: ENV,
    shadow: { center: [0, -50, 100], radius: 1350, pcf: 1.8, skyPcf: 3 },
    grade: { ...GRADE, wb: [1.04, 0.99, 0.94] },
  });
  g.drawImage(c, 0, 0);
}

export default {
  id: 'bacon',
  render(f, E, g) {
    if (f <= 410) renderDrop(f, E, g);
    else renderMacro(f, E, g);
  },
};
