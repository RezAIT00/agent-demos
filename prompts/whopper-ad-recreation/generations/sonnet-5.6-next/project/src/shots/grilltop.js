// Frames 135-158: top-down on a patty searing over the open flame; a flame tongue sweeps across.
import * as THREE from 'three';
import { pxCamera, sp, sl } from '../core/camera.js';
import { inflate, displace, grid } from '../core/geo.js';
import { screenify } from '../food/shaped.js';
import { mat } from '../core/material.js';
import { rbox } from '../core/build.js';
import { mesh } from '../food/burger.js';
import { flameField, flameTongue, glow, sparks, smoke, setTime } from '../fx/flames.js';
import { fxCameraFor } from './broiler.js';
import { camXform } from '../core/data.js';
import { rainbowWipe, cardBg, render3DCard } from './cards.js';
import { track, fbm3, noise3 } from '../core/util.js';

const D = 5000;
let S = null;

// patty slab from a screen-space outline: domed top, ragged edge, lumpy surface
export function pattyFromOutline(outline, { h = 62, z = 0, mat: material, seed = 3, lumps = 1, D: DD = D, texScale = 1.45 }) {
  const pts = outline.map(([x, y]) => [x, -y]);
  const g = inflate(pts, { h, prof: (s) => Math.pow(Math.max(0, 1 - Math.pow(s, 7)), 0.3), nr: 190, nt: 760, edgeJitter: 0.012 * Math.min(1, lumps + 0.15), seed });
  const P = g.attributes.position, A = g.attributes.aData;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), s = A.getX(i);
    const n = fbm3(x * 0.014 + seed, y * 0.014, seed, 3) * 16 + (Math.abs(noise3(x * 0.038, y * 0.038, seed + 2)) - 0.35) * 8 + noise3(x * 0.085, y * 0.085, seed + 5) * 1.4;
    P.setZ(i, z + P.getZ(i) + n * lumps * (1 - Math.pow(s, 10)));
    A.setXYZW(i, x, -y, s, 0);
  }
  screenify(g, DD, texScale);
  const m = mesh(g, material);
  m.scale.setScalar(texScale);
  return m;
}

const OUTLINE = [[560, 40], [700, -22], [900, -44], [1100, -22], [1240, -2], [1325, 40], [1420, 130], [1500, 232], [1532, 302], [1592, 390], [1640, 470], [1668, 540], [1630, 602], [1592, 680], [1562, 752], [1522, 802], [1502, 862], [1442, 932], [1380, 1012], [1300, 1072], [1180, 1135], [900, 1160], [650, 1128], [500, 1062], [430, 992], [332, 922], [290, 852], [292, 760], [272, 692], [258, 640], [286, 560], [270, 500], [292, 430], [302, 362], [290, 328], [332, 260], [372, 200], [402, 140], [472, 90]];

function build() {
  const scene = new THREE.Scene(), fx = new THREE.Scene();
  const cam = pxCamera(D);
  const pm = mat('pattyTop', { a: '#3e1d0e', b: '#653319', c: '#8c5732', d: '#bb9272', p: [172, 72, 34, 1.05], q: [2.6, 0.012, 0, 0] });
  scene.add(pattyFromOutline(OUTLINE, { h: 70, z: 10, mat: pm, seed: 8 }));
  const iron = mat('iron', { a: '#241c16', b: '#2a0d03', p: [0.7] });
  const bar = (y, x0, x1, r, z) => {
    const m = mesh(new THREE.CylinderGeometry(sl(D, r, z), sl(D, r, z), sl(D, x1 - x0, z), 24), iron);
    m.rotation.z = Math.PI / 2;
    m.position.copy(sp(D, (x0 + x1) / 2, y, z));
    scene.add(m);
  };
  for (const y of [96, 266, 438, 606, 774, 942, 1108]) bar(y, 150, 1850, 22, -70);
  scene.add(rbox(D, 1826, -100, 1990, 1180, -40, 90, mat('iron', { a: '#181310', b: '#1a0802', p: [0.4] }), { r: 14, bevel: 10 }));
  scene.add(rbox(D, -90, -100, 150, 1180, -60, 80, mat('plain', { a: '#120d0a', p: [0.55, 0.5, 0, 0] }), { r: 14, bevel: 10 }));
  scene.add(rbox(D, 96, 160, 160, 1180, -50, 70, mat('iron', { a: '#1d1611', b: '#240b02', p: [0.5] }), { r: 10, bevel: 8 }));

  // fire under the grate (only where nothing is in front)
  const deep = [[0.016, 0.002, 0.0004], [0.085, 0.016, 0.003], [0.3, 0.07, 0.011], [0.72, 0.27, 0.06]];
  const under = [
    flameField({ x0: 1240, y0: -150, x1: 1900, y1: 1180, seed: 3.1, scale: 150, speed: 0.14, thresh: 0.16, stretch: 1.5, rise: 1.5, edge: 0.12, drift: -0.35, sharp: 0.8, intensity: 0.9, alpha: 0.1, occ: 1, colors: deep }),
    flameField({ x0: 120, y0: 520, x1: 720, y1: 1180, seed: 6.4, scale: 140, speed: 0.13, thresh: 0.2, stretch: 1.4, rise: 1.5, edge: 0.14, drift: 0.2, sharp: 0.8, intensity: 0.85, alpha: 0.1, occ: 1, colors: deep }),
    flameField({ x0: 300, y0: -180, x1: 1750, y1: 260, seed: 1.9, scale: 130, speed: 0.15, thresh: 0.24, stretch: 1.2, rise: 1.5, edge: 0.1, drift: 0.5, sharp: 0.8, intensity: 0.7, alpha: 0.1, occ: 1, colors: deep }),
  ];
  const under2 = glow({ x: 1000, y: 650, rx: 1200, ry: 800, color: [0.07, 0.019, 0.004], intensity: 1, pow: 1.2, occ: 1 });
  const tongueCols = [[0.12, 0.03, 0.006], [0.55, 0.19, 0.045], [1.05, 0.46, 0.14], [1.55, 1.05, 0.55]];
  const tongue = flameTongue({ seed: 4.4, scale: 150, speed: 0.2, soft: 0.5, intensity: 1.15, alpha: 0.7, colors: tongueCols });
  const lick = flameTongue({ seed: 8.8, scale: 110, speed: 0.22, soft: 0.65, intensity: 0.95, alpha: 0.55, colors: tongueCols });
  const sheet = flameTongue({ seed: 12.8, scale: 260, speed: 0.18, soft: 0.42, intensity: 1, alpha: 0.55, colors: [[0.2, 0.05, 0.012], [0.5, 0.17, 0.05], [0.72, 0.28, 0.1], [0.95, 0.5, 0.22]] });
  const side = flameTongue({ seed: 2.2, scale: 120, speed: 0.12, soft: 0.8, intensity: 0.5, alpha: 0.35, colors: tongueCols });
  const emb = sparks({ n: 70, seed: 41, box: [300, 200, 1700, 1100], vel: [0.5, -7], jitter: 3, size: [0.8, 2.2], life: 18 });
  const sm = smoke({ x: 960, y: 200, rx: 700, ry: 300, seed: 4, scale: 190, speed: 0.07, color: [0.32, 0.18, 0.11], alpha: 0.13 });
  fx.add(under2, ...under, sm, side, sheet, lick, tongue, emb);
  return { scene, fx, cam, tongue, lick, sheet, side, emb, under };
}

// [frame, [[x, y, halfWidth] x4]]
const MAIN = [
  [138, [[880, -200, 50], [900, -80, 55], [915, -10, 30], [920, 40, 4]]],
  [141, [[860, -140, 110], [915, 0, 95], [935, 95, 55], [945, 180, 4]]],
  [143, [[470, -140, 150], [770, 40, 140], [880, 230, 90], [925, 440, 4]]],
  [145, [[540, -140, 150], [800, 60, 150], [905, 270, 95], [930, 500, 4]]],
  [146, [[660, -140, 150], [880, 110, 135], [945, 330, 85], [945, 570, 4]]],
  [147, [[720, -140, 170], [915, 200, 145], [965, 480, 95], [930, 720, 4]]],
  [148, [[780, -160, 190], [950, 250, 170], [965, 590, 120], [905, 905, 8]]],
  [149, [[900, -200, 150], [940, 300, 160], [885, 700, 140], [800, 1150, 100]]],
  [155, [[600, -200, 60], [560, 300, 60], [500, 700, 40], [420, 1000, 4]]],
];
const SHEET = [
  [147, [[900, -200, 40], [950, 300, 50], [900, 700, 40], [820, 1200, 20]]],
  [149, [[990, -200, 210], [925, 300, 250], [840, 700, 250], [740, 1220, 230]]],
  [151, [[1010, -200, 330], [890, 300, 400], [780, 700, 420], [660, 1220, 400]]],
  [153, [[900, -200, 380], [790, 300, 430], [650, 700, 440], [550, 1220, 430]]],
  [155, [[420, -200, 250], [390, 300, 320], [270, 700, 340], [150, 1220, 320]]],
  [158, [[120, -200, 130], [150, 300, 190], [80, 700, 210], [-20, 1220, 210]]],
];
const LICK = [
  [135, [[-160, -60, 100], [140, 80, 110], [380, 90, 70], [520, 40, 4]]],
  [147, [[-160, -20, 110], [120, 90, 100], [300, 100, 60], [430, 90, 4]]],
  [152, [[-180, 0, 160], [60, 150, 160], [250, 180, 110], [350, 120, 8]]],
  [155, [[-100, 20, 60], [120, 170, 75], [260, 300, 40], [350, 370, 4]]],
  [158, [[-100, 40, 70], [80, 180, 65], [150, 270, 35], [200, 360, 4]]],
];
const flat = (keys, f) => keys.map(([k, v]) => [k, v.flat()]);
const spineAt = (keys, f) => { const v = track(flat(keys), f); return [0, 1, 2, 3].map((i) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]); };

export default {
  id: 'grilltop',
  render(f, E, g) {
    if (!S) S = build();
    const view = camXform('grilltop', f);
    const sheetI = track([[147, 0], [149, 0.8], [151, 1.0], [154, 0.95], [156, 0.7], [158, 0.55]], f);
    S.tongue.userData.setSpine(spineAt(MAIN, f), 26, f);
    S.tongue.userData.u.uIntensity.value = track([[138, 1.2], [148, 1.2], [149, 0.8], [151, 0.2], [158, 0.0]], f);
    S.tongue.userData.u.uAlpha.value = track([[138, 0.75], [148, 0.65], [151, 0.2], [158, 0]], f);
    S.sheet.userData.setSpine(spineAt(SHEET, f), 40, f);
    S.sheet.userData.u.uIntensity.value = sheetI;
    S.sheet.userData.u.uAlpha.value = 0.62 * sheetI;
    S.sheet.visible = sheetI > 0.01;
    S.lick.userData.setSpine(spineAt(LICK, f), 22, f);
    S.side.userData.setSpine([[60, 1180, 90], [20, 700, 110], [110, 300, 60], [160, 140, 4]], 30, f);
    S.side.userData.u.uIntensity.value = 0.12;
    S.emb.userData.update(f);
    setTime(S.fx, f);
    const flick = 1 + 0.09 * Math.sin(f * 2.1) + 0.06 * Math.sin(f * 3.7);
    const c = E.render3D({
      scene: S.scene, camera: S.cam, samples: 24, frame: f, view, clear: [0.006, 0.003, 0.002],
      dof: { aperture: 55, focus: D - 70 },
      lights: {
        key: { dir: [-0.3, 0.72, 0.62], color: [1.9, 1.38, 0.95], soft: 0.16 },
        sky: { color: [0.2, 0.15, 0.12], horizon: [0.2, 0.11, 0.06], axis: [0, 0.3, 1] },
        amb: { top: [0.02, 0.015, 0.012], bot: [0.12, 0.045, 0.012] },
        points: [
          { pos: [820, -400, 40], color: [1.5 * flick, 0.55 * flick, 0.16 * flick], radius: 420 },
          { pos: [820, 120, -60], color: [1.0 * flick, 0.36 * flick, 0.09], radius: 260 },
          { pos: [-750, 200, 260], color: [0.5 + sheetI, 0.22 + sheetI * 0.4, 0.08 + sheetI * 0.12], radius: 520 },
        ],
      },
      env: { top: [0.5, 0.3, 0.18], hor: [0.16, 0.075, 0.03], bot: [0.3, 0.1, 0.025], boxes: [{ dir: [-0.15, 0.62, 0.77], w: 0.75, h: 0.3, color: [4.2, 3.1, 2.2] }, { dir: [0.75, 0.3, 0.58], w: 0.2, h: 0.5, color: [1.2, 0.6, 0.25] }] },
      shadow: { center: [0, 0, -30], radius: 1150, pcf: 2, skyPcf: 3 },
      grade: { exposure: 1.0, contrast: 1.07, sat: 1.0, grain: 0.02, bloom: 0.07, bloomThreshold: 0.85, vig: [0.22, 0.55, 1.2], shoulder: 0.76 },
      fx: S.fx, fxCamera: fxCameraFor(view),
    });
    g.drawImage(c, 0, 0);
    rainbowWipe(g, f);
  },
};
export { cardBg, render3DCard };
