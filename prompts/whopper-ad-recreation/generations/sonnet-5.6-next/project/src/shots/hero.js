// Frames 24-40: gloved hand holding a freshly built Whopper (macro). Outlines traced from frame 33.
import * as THREE from 'three';
import { pxCamera } from '../core/camera.js';
import { shapedSlab, leafShape, screenTube, pattyBumps, crustBumps, curveY } from '../food/shaped.js';
import { sesameGeo, sesameTransforms } from '../core/geo.js';
import { foodMats } from '../food/materials.js';
import { mat } from '../core/material.js';
import { mesh } from '../food/burger.js';
import { camXform } from '../core/data.js';
import { zoomBlur } from '../fx/post2d.js';
import { cardRoad } from './cards.js';
import { noise3 } from '../core/util.js';

const D = 5000;
let S = null;

export function sesameOn(group, crownMesh, count, seed, size, matl, minH = 0.2) {
  const T = sesameTransforms(crownMesh.geometry, count, seed, { size, minH });
  const inst = new THREE.InstancedMesh(sesameGeo(), matl, T.length);
  T.forEach((m, i) => inst.setMatrixAt(i, m));
  inst.scale.copy(crownMesh.scale);
  inst.frustumCulled = false;
  group.add(inst);
  return inst;
}
export function noFace(m) {
  const a = m.geometry.attributes.aData, n = m.geometry.attributes.normal;
  for (let i = 0; i < a.count; i++) a.setX(i, n.getY(i) > 0.9 ? 1 : 0);
  return m;
}

function build() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const M = foodMats();
  const base = new THREE.Group(), top = new THREE.Group(), mid = new THREE.Group();
  scene.add(base, mid, top);

  const heelMat = mat('bunHeel', { a: '#9a5a18', b: '#62300a', c: '#c99c5c', p: [0.1] });
  const crownMat = mat('bunTop', { a: '#b57428', b: '#cda068', c: '#8a4412', d: '#dcc290', p: [0.2] });
  const patty = mat('patty', { a: '#5a2c15', b: '#87451f', c: '#b66a32', d: '#dcab7c', p: [0.6, 215, 0.35, 1.2] });
  const lettuce = mat('lettuce', { a: '#aab372', b: '#5b7224', c: '#748a30', d: '#bcc48a', p: [0.62], q: [0.45], side: THREE.DoubleSide });
  const lettucePale = mat('lettuce', { a: '#d0cf98', b: '#a9b468', c: '#98a856', d: '#dedcb4', p: [0.75], q: [0.5], side: THREE.DoubleSide });
  const lettuceDeep = mat('lettuce', { a: '#6a7a34', b: '#2e440a', c: '#455816', d: '#7e8c4c', p: [0.5], q: [0.45], side: THREE.DoubleSide });
  const tomato = mat('tomato', { a: '#a83406', b: '#d4560c', c: '#e69458', d: '#deac5a', p: [1.0], q: [0.2] });
  const pickle = mat('pickle', { a: '#6e6a12', b: '#2f3706', c: '#948a26', d: '#c3b266', p: [0.85] });
  const ketchup = mat('sauce', { a: '#5c0902', b: '#8a1a03', p: [0.2, 0.7, 1.1] });

  // bottom bun
  base.add(shapedSlab(D, { top: [[158, 882], [400, 882], [700, 884], [1000, 886], [1300, 884], [1550, 888], [1700, 898], [1750, 912]], bot: [[158, 930], [190, 1010], [240, 1082], [500, 1118], [1000, 1124], [1500, 1112], [1690, 1068], [1750, 985]], depth: 300, z: -60, profile: 'slab', mat: heelMat, bumps: crustBumps(3, 0.4), seed: 3 }));
  // patty with ragged charred edge
  base.add(shapedSlab(D, { top: [[134, 772], [182, 734], [262, 724], [422, 721], [600, 735], [800, 746], [1000, 751], [1200, 736], [1352, 741], [1500, 774], [1640, 800], [1732, 828]], bot: [[134, 822], [200, 864], [350, 878], [600, 884], [900, 889], [1200, 878], [1450, 888], [1640, 892], [1732, 862]], depth: 330, z: -30, profile: 'round', nTheta: 560, per: 9, mat: patty, bumps: pattyBumps(5, 0.9), wobble: 0.012, seed: 5 }));

  // crinkle-cut pickles
  const pk = (t, b, z, seed) => base.add(noFace(shapedSlab(D, { top: t, bot: b, depth: 110, z, profile: 'round', mat: pickle, crinkle: { amp: 11, len: 92, both: 0.9 }, seed, nTheta: 300 })));
  pk([[244, 652], [330, 646], [450, 660], [545, 682]], [[244, 728], [330, 740], [450, 726], [545, 712]], 190, 11);
  pk([[722, 674], [800, 652], [900, 648], [1000, 652], [1100, 646], [1172, 662]], [[722, 714], [800, 748], [900, 750], [1000, 738], [1100, 744], [1172, 700]], 270, 12);
  pk([[1248, 660], [1350, 650], [1460, 656], [1560, 678], [1640, 698], [1703, 742]], [[1248, 700], [1330, 742], [1440, 766], [1540, 776], [1640, 794], [1703, 786]], 170, 13);
  pk([[500, 640], [640, 655], [760, 668]], [[500, 726], [640, 730], [760, 715]], 40, 14);

  // ketchup
  const ketch = (path, seed, noiseAmp = 3) => base.add(screenTube(D, path, { mat: ketchup, noiseAmp, seed, sq: 0.9 }));
  ketch([[790, 662, 300, 26], [880, 636, 330, 34], [925, 626, 340, 38], [1000, 650, 330, 30], [1120, 668, 320, 34], [1230, 700, 310, 40], [1310, 730, 280, 24]], 21);
  ketch([[510, 704, 220, 20], [600, 694, 270, 34], [690, 712, 290, 28], [770, 735, 280, 16]], 22);
  ketch([[1520, 672, 200, 22], [1600, 692, 220, 34], [1668, 704, 180, 22]], 23);
  ketch([[240, 640, 80, 26], [420, 632, 150, 20], [640, 640, 120, 24], [900, 640, 100, 20], [1180, 636, 140, 26], [1420, 640, 100, 18]], 24, 4);
  // patty-side juices
  ketch([[1235, 828, 322, 4], [1300, 846, 334, 12], [1390, 840, 326, 5]], 25, 3);

  // white onion slices
  const onion = mat('onionSlab', { a: '#bdb8a6', b: '#e8e4d6', c: '#968e74', p: [0.03, 1] });
  base.add(shapedSlab(D, { top: [[278, 614], [300, 568], [362, 551], [500, 559], [640, 574], [760, 590], [862, 610], [882, 628]], bot: [[278, 620], [332, 634], [480, 658], [620, 678], [760, 682], [882, 640]], depth: 190, z: 170, profile: 'round', mat: onion, seed: 31 }));
  base.add(shapedSlab(D, { top: [[745, 592], [850, 546], [980, 530], [1120, 539], [1290, 558], [1430, 578], [1560, 610], [1642, 642], [1695, 692]], bot: [[745, 600], [860, 612], [1000, 614], [1180, 642], [1320, 657], [1450, 662], [1560, 671], [1662, 690], [1695, 697]], depth: 200, z: 210, profile: 'round', mat: onion, seed: 32 }));

  // tomato slices
  mid.add(noFace(shapedSlab(D, { top: [[518, 440], [620, 388], [740, 372], [870, 369], [1000, 384], [1152, 442], [1252, 496], [1402, 546], [1492, 584]], bot: [[518, 500], [740, 520], [900, 548], [1100, 580], [1300, 606], [1492, 610]], depth: 220, z: -20, profile: 'slab', mat: tomato, seed: 41 })));
  mid.add(noFace(shapedSlab(D, { top: [[166, 492], [222, 446], [330, 436], [500, 431], [640, 439], [742, 456], [852, 504], [872, 556]], bot: [[166, 566], [250, 618], [330, 606], [500, 566], [740, 580], [872, 566]], depth: 200, z: 100, profile: 'slab', mat: tomato, seed: 42 })));

  // lettuce: dark inner leaves, then the pale frilly ones in front
  const leaf = (grp, outline, z, matl, o = {}) => grp.add(leafShape(D, outline, { z, mat: matl, h: 36, frill: 26, ...o }));
  leaf(top, [[330, 250], [520, 180], [800, 190], [1100, 260], [1400, 330], [1520, 420], [1300, 470], [1000, 420], [700, 450], [450, 460], [300, 380]], -200, lettuceDeep, { seed: 2 });
  leaf(top, [[292, 342], [312, 292], [420, 244], [498, 262], [562, 292], [598, 336], [624, 420], [560, 444], [450, 432], [332, 414]], -30, lettuce, { seed: 5, frill: 20 });
  leaf(top, [[572, 300], [700, 238], [800, 205], [770, 290], [742, 386], [690, 366], [610, 372], [578, 340]], -60, lettuceDeep, { seed: 6 });
  leaf(mid, [[78, 468], [122, 428], [138, 372], [190, 382], [242, 338], [304, 336], [336, 396], [318, 444], [236, 478], [196, 530], [236, 604], [176, 628], [108, 548], [80, 504]], -20, lettucePale, { seed: 7, frill: 24 });
  leaf(top, [[1330, 352], [1430, 372], [1500, 392], [1592, 338], [1648, 386], [1702, 340], [1732, 392], [1792, 384], [1852, 462], [1806, 470], [1842, 528], [1762, 522], [1700, 606], [1620, 622], [1520, 566], [1422, 524], [1356, 428]], -90, lettuce, { seed: 8, frill: 34 });
  leaf(top, [[1532, 556], [1640, 572], [1762, 538], [1828, 578], [1842, 684], [1788, 662], [1744, 694], [1658, 660], [1570, 612]], -20, lettuce, { seed: 9, frill: 22, h: 22 });
  leaf(top, [[1070, 300], [1196, 296], [1336, 362], [1422, 424], [1402, 524], [1332, 564], [1226, 522], [1166, 470], [1096, 414]], 40, lettuce, { seed: 10, frill: 30 });
  leaf(top, [[736, 330], [746, 232], [808, 196], [902, 214], [1002, 268], [1092, 330], [1124, 404], [1058, 424], [962, 392], [868, 378], [830, 402], [798, 474], [746, 450], [734, 388]], 190, lettucePale, { seed: 11, frill: 16, h: 30 });
  leaf(top, [[960, 330], [1060, 302], [1200, 330], [1300, 396], [1240, 440], [1100, 420], [990, 390]], 100, lettucePale, { seed: 12, frill: 18 });

  // shaded greens filling the gap between tomato and crown
  leaf(top, [[300, 420], [420, 270], [700, 220], [1000, 250], [1300, 330], [1560, 430], [1500, 520], [1200, 470], [900, 500], [600, 480], [380, 500]], -330, lettuceDeep, { seed: 13, frill: 22, h: 60 });
  leaf(top, [[520, 420], [640, 300], [820, 330], [900, 440], [760, 480], [600, 470]], -140, lettuce, { seed: 14, frill: 24 });

  // mayonnaise under the crown
  const may = mat('sauce', { a: '#e8e0c8', b: '#f4eedc', p: [0.22, 0.4, 1.0] });
  for (const [path, z, s] of [
    [[[430, 262, -20, 14], [500, 262, 20, 28], [590, 285, 30, 22]], 0, 1],
    [[[1060, 300, 60, 18], [1180, 318, 110, 34], [1300, 342, 100, 30], [1450, 372, 20, 16]], 0, 2],
    [[[600, 250, -60, 16], [800, 238, 0, 20], [1000, 268, 40, 24], [1100, 300, 40, 18]], 0, 3],
  ]) top.add(screenTube(D, path, { mat: may, noiseAmp: 10, seed: 50 + s }));

  // crown
  const crown = shapedSlab(D, {
    top: [[334, 318], [380, 262], [430, 232], [480, 166], [550, 108], [650, 56], [750, 34], [850, 12], [960, 8], [1060, 13], [1160, 29], [1310, 56], [1410, 90], [1510, 150], [1610, 235], [1670, 272], [1702, 338]],
    bot: [[334, 322], [450, 306], [550, 288], [700, 240], [850, 228], [960, 240], [1160, 284], [1310, 318], [1410, 346], [1485, 384], [1560, 396], [1650, 386], [1702, 362]],
    depth: 330, z: -120, profile: 'dome', mat: crownMat, bumps: crustBumps(7, 0.42), per: 9, seed: 7,
  });
  top.add(crown);
  sesameOn(top, crown, 240, 61, 0.78, M.sesame, 0.16);

  // gloved hand cradling the bun from behind
  const glove = mat('glove', { a: '#9b9ca0', b: '#a98e86' });
  const hand = new THREE.Group();
  const finger = (path, seed) => hand.add(screenTube(D, path.map(([x, y, z, w]) => [x, y, z - 60, w * 0.94]), { mat: glove, seed, texScale: 1.4, sq: 0.92, noiseAmp: 3, ns: 48 }));
  finger([[-120, 1010, -420, 150], [-20, 760, -360, 190], [90, 520, -330, 200], [240, 330, -320, 185], [400, 205, -330, 150], [560, 120, -360, 105], [640, 110, -400, 50]], 71);
  finger([[20, 520, -470, 200], [190, 250, -460, 180], [420, 60, -450, 165], [700, -20, -480, 140], [900, -60, -520, 100]], 72);
  finger([[880, -170, -460, 140], [1120, -70, -420, 150], [1330, 30, -390, 140], [1470, 110, -380, 115], [1520, 190, -420, 60]], 73);
  finger([[1100, -60, -560, 140], [1360, 130, -520, 130], [1540, 232, -430, 105], [1690, 305, -420, 92], [1738, 378, -430, 52]], 74);
  finger([[-200, 640, -540, 190], [-30, 800, -500, 150], [90, 850, -470, 80], [140, 880, -470, 30]], 75);
  finger([[-120, 330, -600, 240], [180, 160, -600, 220], [520, 40, -620, 160]], 76);
  scene.add(hand);

  return { scene, cam, base, mid, top };
}

// screen-space similarity (about a pivot) applied to a group sitting near z = 0
function applyScreen(group, s, th, dx, dy, px = 960, py = 540) {
  const wpx = px - 960, wpy = 540 - py;
  group.scale.set(s, s, s);
  group.rotation.set(0, 0, -th);
  const c = Math.cos(-th), sn = Math.sin(-th);
  group.position.set(wpx + dx - s * (c * wpx - sn * wpy), wpy - dy - s * (sn * wpx + c * wpy), 0);
}

const WHIP = { 38: [1.058, -55.03, -33.2, 0.035, 0.08], 39: [1.178, -170.18, -95.97, 0.1, 0.21], 40: [1.369, -354.78, -196.35, 0.17, 0.37] };

function background(g) {
  const v = g.createLinearGradient(0, 0, 0, 1080);
  [[0, '#161d22'], [0.18, '#1a2227'], [0.42, '#55636b'], [0.62, '#4a5a63'], [0.76, '#2f444c'], [0.9, '#51646a'], [1, '#7d7167']].forEach(([o, c]) => v.addColorStop(o, c));
  g.fillStyle = v; g.fillRect(0, 0, 1920, 1080);
  const blob = (x, y, rx, ry, col, blurPx) => {
    g.save(); g.filter = `blur(${blurPx}px)`; g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.restore();
  };
  blob(0, 40, 420, 230, '#0c1114', 60);
  blob(1850, 130, 360, 70, '#0b1013', 40);
  blob(40, 560, 220, 330, '#6a6c6c', 60);
  blob(1760, 420, 300, 90, '#6f7c85', 55);
  blob(1830, 880, 190, 55, '#3c5c3c', 36);
  blob(120, 760, 260, 90, '#20292d', 45);
  blob(330, 900, 220, 60, '#2c3a40', 40);
  blob(60, 1075, 500, 70, '#8d7c6d', 24);
  blob(1850, 1090, 520, 80, '#8f857b', 24);
}

export default {
  id: 'hero',
  render(f, E, g) {
    if (!S) S = build();
    const fr = Math.min(f, 37);
    let view = camXform('hero_base', fr);
    const tb = camXform('hero_base', fr), tt = camXform('hero_top', fr);
    // top layers drop into place: motion of the crown relative to the bottom bun
    const P = [1000, 200];
    const ap = (m, p) => [m.s * (Math.cos(m.rot) * p[0] - Math.sin(m.rot) * p[1]) + m.tx, m.s * (Math.sin(m.rot) * p[0] + Math.cos(m.rot) * p[1]) + m.ty];
    const a = ap(tt, P);
    const inv = [(a[0] - tb.tx) / tb.s, (a[1] - tb.ty) / tb.s];
    const c = Math.cos(-tb.rot), sn = Math.sin(-tb.rot);
    const rel = [c * inv[0] - sn * inv[1], sn * inv[0] + c * inv[1]];
    const dx = rel[0] - P[0], dy = rel[1] - P[1], th = tt.rot - tb.rot, sc = tt.s / tb.s;
    applyScreen(S.top, sc, th, dx, dy, P[0], P[1]);
    applyScreen(S.mid, 1 + (sc - 1) * 0.4, th * 0.45, dx * 0.36, dy * 0.3, 800, 480);
    const whip = WHIP[f];
    if (whip) view = { s: whip[0] * view.s, tx: whip[0] * view.tx + whip[1], ty: whip[0] * view.ty + whip[2] };
    background(g);
    if (whip) { /* the plate zooms with the burger */ }
    const cv = E.render3D({
      scene: S.scene, camera: S.cam, samples: 28, frame: f, view,
      dof: { aperture: 105, focus: D - 190 },
      lights: {
        key: { dir: [-0.28, 0.78, 0.56], color: [1.55, 1.38, 1.16], soft: 0.12 },
        sky: { color: [0.3, 0.31, 0.33], horizon: [0.24, 0.23, 0.22], axis: [0.15, 0.8, 0.6] },
        amb: { top: [0.05, 0.05, 0.055], bot: [0.1, 0.075, 0.05] },
        fill: { dir: [0.15, 0.1, 1], color: [0.2, 0.17, 0.14] },
      },
      env: {
        top: [0.4, 0.42, 0.44], hor: [0.16, 0.17, 0.18], bot: [0.12, 0.09, 0.06],
        boxes: [
          { dir: [-0.5, 0.62, 0.6], w: 0.5, h: 0.3, color: [3.0, 2.85, 2.6] },
          { dir: [0.9, 0.25, 0.36], w: 0.1, h: 0.55, color: [1.7, 1.8, 1.95] },
          { dir: [0.35, 0.55, 0.75], w: 0.09, h: 0.09, color: [4.0, 3.9, 3.6] },
          { dir: [0.0, 0.8, -0.6], w: 0.6, h: 0.25, color: [1.2, 1.25, 1.35] },
        ],
      },
      shadow: { center: [0, -100, 0], radius: 1200, pcf: 2, skyPcf: 3.5 },
      grade: { exposure: 0.86, contrast: 1.08, sat: 1.02, grain: 0.016, bloom: 0.03, vig: [0.18, 0.55, 1.25], shoulder: 0.75 },
    });
    g.drawImage(cv, 0, 0);
    if (whip) zoomBlur(E, g, 960, 430, whip[3], 1, [0.97, 0.93, 0.85], whip[4]);
    if (f >= 36) cardRoad(g, f);
  },
};
export { curveY, noise3 };
