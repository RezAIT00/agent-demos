// Frames 346-379: an Impossible Whopper on its printed wrapper in a dim kitchen, slow push-in.
// Wrapper artwork: traced vector shapes (teal letterforms, title, ingredient icons) + code-set type.
import * as THREE from 'three';
import { pxCamera } from '../core/camera.js';
import { shapedSlab, leafShape, screenTube, pattyBumps, crustBumps } from '../food/shaped.js';
import { foodMats } from '../food/materials.js';
import { mat, catcherMat } from '../core/material.js';
import { quad } from '../core/build.js';
import { sesameOn, noFace } from './hero.js';
import { camXform, setView2D } from '../core/data.js';
import { drawTraced } from '../text/traced.js';
import { flameTongue, glow, setTime } from '../fx/flames.js';
import { wipeRewindToWrap } from '../fx/wipes.js';
import { fxCameraFor } from './broiler.js';
import rewind from './rewind.js';

const D = 5000;
let S = null;
const PAPER = [[-460, 760], [-120, 668], [40, 655], [130, 640], [135, 760], [230, 880], [420, 932], [640, 905], [900, 862], [1105, 742], [1170, 600], [1190, 372], [1420, 352], [1560, 330], [1660, 318], [1790, 340], [2160, 390], [2160, 840], [1850, 892], [1640, 1300], [-460, 1300]];

function build() {
  const scene = new THREE.Scene();
  const cam = pxCamera(D);
  const M = foodMats();
  const add = (m) => { scene.add(m); return m; };
  const heelM = mat('bunHeel', { a: '#b87426', b: '#80440e', c: '#cfa462', p: [0.07] });
  const crownM = mat('bunTop', { a: '#a8702e', b: '#c8a474', c: '#7e4414', d: '#d6c6a0', p: [0.08, 0.34] });
  const pattyM = mat('patty', { a: '#4a2411', b: '#72391a', c: '#a65e2c', d: '#d6a878', p: [0.8, 150, 0.55, 1.35] });
  const lettuceM = mat('lettuce', { a: '#a9b86c', b: '#5d7a1e', c: '#7e962c', d: '#c0cc8c', p: [0.8], q: [0.25], side: THREE.DoubleSide });
  const tomatoM = mat('tomato', { a: '#841503', b: '#aa2805', c: '#c87048', d: '#c49450', p: [0.9], q: [0.15] });
  const onionM = mat('onionSlab', { a: '#a8a292', b: '#d8d3c6', c: '#80785e', p: [0.015, 1] });
  const pickleM = mat('pickle', { a: '#7c7c18', b: '#394006', c: '#a39d2e', d: '#c8bd68', p: [0.9] });
  const ketM = mat('sauce', { a: '#74100a', b: '#a41d08', p: [0.13, 0.8, 0.9] });
  const mayoM = mat('sauce', { a: '#e3dcc4', b: '#f0ead6', p: [0.22, 0.4, 1.0] });

  add(shapedSlab(D, { top: [[222, 780], [400, 790], [600, 788], [800, 746], [1000, 690], [1120, 626], [1170, 600]], bot: [[222, 812], [262, 882], [380, 916], [560, 922], [720, 908], [900, 862], [1050, 784], [1150, 692], [1170, 636]], depth: 300, z: -40, profile: 'slab', mat: heelM, bumps: crustBumps(13, 0.4), seed: 13 }));
  add(shapedSlab(D, { top: [[140, 726], [200, 696], [300, 686], [420, 662], [560, 656], [700, 646], [840, 624], [960, 576], [1060, 534], [1140, 506], [1186, 520]], bot: [[140, 742], [175, 800], [300, 824], [430, 820], [600, 804], [750, 764], [860, 750], [1000, 692], [1100, 642], [1186, 566]], depth: 300, z: -20, profile: 'round', nTheta: 500, per: 9, mat: pattyM, bumps: pattyBumps(15, 1.05), wobble: 0.012, seed: 15 }));
  const pk = (t, b, z, seed) => add(noFace(shapedSlab(D, { top: t, bot: b, depth: 90, z, profile: 'round', mat: pickleM, crinkle: { amp: 9, len: 74, both: 0.9 }, seed })));
  pk([[104, 664], [180, 642], [280, 640], [394, 650]], [[104, 712], [200, 732], [300, 718], [394, 682]], 230, 111);
  pk([[458, 662], [560, 630], [700, 600], [848, 576]], [[458, 688], [560, 714], [680, 700], [780, 662], [848, 620]], 290, 112);
  pk([[888, 506], [980, 484], [1080, 468], [1148, 470]], [[888, 540], [960, 562], [1060, 546], [1148, 500]], 190, 113);
  const ket = (path, seed) => add(screenTube(D, path, { mat: ketM, noiseAmp: 3, seed }));
  ket([[155, 668, 280, 16], [215, 680, 300, 34], [255, 700, 290, 26], [240, 722, 280, 12]], 121);
  ket([[844, 560, 270, 14], [895, 585, 300, 36], [890, 625, 300, 30], [865, 656, 280, 14]], 122);
  ket([[1140, 478, 180, 14], [1185, 500, 200, 32], [1222, 522, 180, 22], [1190, 552, 150, 10]], 123);
  ket([[420, 560, 90, 18], [700, 540, 140, 26], [800, 520, 120, 16]], 124);
  const on = (t, b, z, seed) => add(shapedSlab(D, { top: t, bot: b, depth: 120, z, profile: 'round', mat: onionM, seed }));
  on([[115, 590], [200, 574], [300, 585], [386, 602]], [[115, 650], [200, 658], [300, 632], [386, 612]], 200, 131);
  on([[378, 622], [450, 584], [560, 570], [700, 534], [800, 504], [882, 510]], [[378, 642], [450, 662], [560, 662], [700, 622], [800, 580], [882, 542]], 280, 132);
  on([[700, 498], [800, 464], [950, 438], [1100, 398], [1188, 368]], [[700, 522], [780, 512], [900, 496], [1000, 476], [1100, 462], [1188, 424]], 190, 133);
  const tom = (t, b, z, seed) => add(noFace(shapedSlab(D, { top: t, bot: b, depth: 170, z, profile: 'slab', mat: tomatoM, seed })));
  tom([[132, 556], [200, 518], [350, 488], [500, 470], [650, 460], [714, 480]], [[132, 600], [250, 604], [400, 592], [550, 570], [650, 532], [714, 496]], 140, 141);
  tom([[602, 440], [700, 400], [850, 368], [1000, 354], [1100, 354], [1134, 380]], [[602, 470], [700, 480], [850, 472], [1000, 442], [1134, 406]], 160, 142);
  const leaf = (outline, z, seed, o = {}) => add(leafShape(D, outline, { z, mat: lettuceM, h: 34, frill: 34, waves: 0.034, jitter: 0.085, fold: 0.8, seed, ...o }));
  leaf([[22, 478], [80, 466], [138, 422], [186, 368], [232, 418], [330, 418], [436, 442], [424, 508], [330, 524], [250, 500], [180, 522], [88, 552], [58, 546], [40, 506]], 130, 151);
  leaf([[300, 420], [430, 436], [520, 428], [600, 360], [700, 326], [850, 316], [950, 296], [1000, 212], [1062, 232], [1092, 212], [1136, 262], [1200, 298], [1232, 342], [1182, 372], [1100, 350], [980, 382], [850, 398], [700, 432], [560, 474], [460, 482], [360, 470]], 150, 152);
  leaf([[160, 420], [400, 330], [700, 260], [1000, 220], [1120, 300], [900, 380], [600, 440], [300, 480]], -120, 153, { h: 60, frill: 20 });
  add(screenTube(D, [[392, 424, 130, 12], [470, 404, 190, 28], [545, 392, 170, 18]], { mat: mayoM, noiseAmp: 9, seed: 161 }));
  add(screenTube(D, [[880, 332, 100, 12], [960, 300, 160, 26], [1040, 296, 130, 14]], { mat: mayoM, noiseAmp: 9, seed: 162 }));
  const crown = shapedSlab(D, {
    top: [[118, 370], [126, 318], [162, 258], [232, 198], [332, 138], [480, 90], [640, 66], [780, 59], [900, 74], [1000, 100], [1066, 130], [1096, 174], [1098, 212]],
    bot: [[118, 384], [160, 420], [300, 422], [430, 396], [560, 362], [700, 330], [850, 300], [960, 262], [1050, 232], [1098, 216]],
    depth: 300, z: -60, profile: 'dome', mat: crownM, bumps: crustBumps(17, 0.45), per: 9, seed: 17,
  });
  add(crown);
  sesameOn(scene, crown, 260, 161, 0.68, M.sesame, 0.2);
  // crumbs on the paper
  const crumb = mat('gloss', { a: '#8a5a24', p: [0.6, 0, 0, 0], q: [0.3, 0.1, 0, 0] });
  for (const [x, y, r] of [[42, 888, 13], [166, 925, 10], [442, 972, 14], [1196, 728, 9], [160, 862, 6]]) add(screenTube(D, [[x - r, y + 2, 20, r * 0.5], [x, y, 24, r * 0.8], [x + r, y - 3, 20, r * 0.4]], { mat: crumb, n: 20, ns: 12, noiseAmp: 3, seed: x }));
  const floor = quad(D, -400, -300, 2300, 1400, -440, catcherMat(0.55, '#241408'));
  floor.userData.noShadow = true;
  add(floor);

  const fx = new THREE.Scene();
  const cols = [[0.1, 0.03, 0.006], [0.45, 0.17, 0.035], [0.9, 0.45, 0.12], [1.2, 0.8, 0.4]];
  const f1 = flameTongue({ seed: 3.2, scale: 90, speed: 0.17, soft: 0.85, intensity: 0.8, alpha: 0.2, colors: cols, occ: 1 });
  const f2 = flameTongue({ seed: 7.4, scale: 70, speed: 0.2, soft: 0.85, intensity: 0.7, alpha: 0.2, colors: cols, occ: 1 });
  const g1 = glow({ x: 40, y: 380, rx: 300, ry: 330, color: [0.3, 0.11, 0.015], intensity: 1, pow: 1.6, occ: 1 });
  fx.add(g1, f1, f2);
  return { scene, cam, fx, f1, f2 };
}

function backdrop(g, m) {
  const v = g.createLinearGradient(0, 0, 0, 1080);
  [[0, '#17100b'], [0.3, '#221a15'], [0.55, '#3a322e'], [0.8, '#3c3531'], [1, '#4a423c']].forEach(([o, c]) => v.addColorStop(o, c));
  g.fillStyle = v; g.fillRect(0, 0, 1920, 1080);
  g.save();
  g.setTransform(m.s, 0, 0, m.s, m.tx * 0.6, m.ty * 0.6);
  const blob = (x, y, rx, ry, col, bl, rot = 0) => { g.save(); g.filter = `blur(${bl}px)`; g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); g.restore(); };
  blob(90, 130, 130, 90, '#6b4a22', 40);
  blob(330, 40, 190, 60, '#54422c', 34);
  blob(40, 330, 100, 200, '#8a4d12', 30);
  blob(20, 430, 80, 90, '#e08a22', 26);
  blob(470, 90, 60, 80, '#2e241a', 24);
  blob(700, 60, 220, 110, '#100b08', 30);
  blob(1090, 50, 130, 150, '#0c0807', 24);
  blob(1240, 232, 150, 44, '#5e140c', 18, 0.05);
  blob(1650, 90, 330, 130, '#0d0b0b', 30);
  blob(1330, 110, 26, 130, '#4a3c34', 16, -0.12);
  // steel counter at the back right
  g.save(); g.filter = 'blur(14px)';
  const cg = g.createLinearGradient(1200, 360, 1980, 160);
  cg.addColorStop(0, '#2c2726'); cg.addColorStop(0.55, '#6a625e'); cg.addColorStop(0.8, '#a59a94'); cg.addColorStop(1, '#6f6560');
  g.fillStyle = cg; g.beginPath(); g.moveTo(1150, 380); g.lineTo(1940, 118); g.lineTo(1960, 430); g.lineTo(1560, 420); g.closePath(); g.fill();
  g.restore();
  g.restore();
}

function polyPath(g, pts) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
}

// letters along a baseline a->b whose size and up-vector shrink from upA to upB (cap height vectors)
function perspText(g, text, a, b, upA, upB, font, color) {
  g.save();
  g.font = font;
  const hA = Math.hypot(...upA), hB = Math.hypot(...upB);
  const adv = [...text].map((c) => g.measureText(c).width);
  const pos = [0];
  let acc = 0;
  for (let i = 0; i < adv.length; i++) {
    const t = (i + 0.5) / adv.length;
    acc += adv[i] * (hA + (hB - hA) * t);
    pos.push(acc);
  }
  g.fillStyle = color;
  [...text].forEach((ch, i) => {
    const t0 = pos[i] / acc, t1 = pos[i + 1] / acc, tm = (t0 + t1) / 2;
    const p = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0];
    const ux = ((b[0] - a[0]) * (t1 - t0)) / (adv[i] * 0.97), uy = ((b[1] - a[1]) * (t1 - t0)) / (adv[i] * 0.97);
    const up = [upA[0] + (upB[0] - upA[0]) * tm, upA[1] + (upB[1] - upA[1]) * tm];
    g.save();
    g.transform(ux, uy, -up[0] / 71, -up[1] / 71, p[0], p[1]);
    g.fillText(ch, 0, 0);
    g.restore();
  });
  g.restore();
}

// set a text line on the wrapper plane: baseline a->b, `up` = screen vector of one em upward
function planeText(g, text, a, b, up, font, color) {
  g.save();
  g.font = font;
  const w = g.measureText(text).width;
  const ux = (b[0] - a[0]) / w, uy = (b[1] - a[1]) / w;
  g.transform(ux, uy, -up[0] / 100, -up[1] / 100, a[0], a[1]);
  g.fillStyle = color;
  g.fillText(text, 0, 0);
  g.restore();
}

function wrapperArt(g) {
  const pg = g.createLinearGradient(200, 1080, 1750, 330);
  pg.addColorStop(0, '#b7a8a1'); pg.addColorStop(0.45, '#c2b2ab'); pg.addColorStop(0.72, '#ac9d95'); pg.addColorStop(1, '#bfb3b0');
  g.fillStyle = pg; polyPath(g, PAPER); g.fill();
  g.save(); polyPath(g, PAPER); g.clip();
  const tg = g.createLinearGradient(200, 1080, 1700, 330);
  tg.addColorStop(0, '#5d766b'); tg.addColorStop(0.5, '#57716a'); tg.addColorStop(0.75, '#4b5a52'); tg.addColorStop(1, '#637673');
  g.fillStyle = tg;
  g.beginPath(); g.moveTo(-460, 790); g.bezierCurveTo(-250, 700, -80, 668, 8, 672); g.lineTo(8, 760); g.bezierCurveTo(-90, 770, -170, 820, -150, 872); g.bezierCurveTo(-130, 920, -50, 900, 8, 862); g.lineTo(8, 1040); g.bezierCurveTo(-150, 1130, -330, 1150, -460, 1100); g.closePath(); g.fill();
  drawTraced(g, 'wrap_teal', { fill: tg });
  g.save(); g.beginPath(); g.rect(-480, 1078.5, 2700, 320); g.clip(); g.translate(0, 2158); g.scale(1, -1); drawTraced(g, 'wrap_teal', { fill: tg }); g.restore();
  // title set letter by letter so each glyph can follow the paper's foreshortening
  perspText(g, 'IMPOSSIBLE', [1142, 947], [1494, 740], [-128, -28], [-56, -22], '800 100px "Figtree"', '#2b221b');
  perspText(g, 'WHOPP', [1146, 1020], [1576, 797], [-132, -40], [-66, -28], '800 100px "Figtree"', '#2b221b');
  perspText(g, 'R', [1620, 757], [1690, 727], [-62, -26], [-56, -24], '800 100px "Figtree"', '#2b221b');
  drawTraced(g, 'wrap_icons', { fill: '#30261f' });
  drawTraced(g, 'wrap_lines', { fill: '#342a23' });
  drawTraced(g, 'wrap_yellow', { fill: '#d9a51c' });
  drawTraced(g, 'wrap_red', { fill: '#c42a1c' });
  g.fillStyle = '#d7cbc6'; polyPath(g, [[1578, 755], [1625, 728], [1641, 735], [1596, 764]]); g.fill();
  g.fillStyle = '#2d231c'; polyPath(g, [[1566, 764], [1614, 737], [1628, 743], [1583, 771]]); g.fill();
  planeText(g, 'flame-grilled to perfection', [1262, 1018], [1776, 704], [-74, -22], '500 100px "Caveat"', '#342a22');
  planeText(g, '™', [1478, 716], [1500, 704], [-24, -6], '800 100px "Figtree"', '#2d231c');
  // pickup-slip boxes at the right edge
  g.strokeStyle = '#3a302a'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(1920, 668); g.bezierCurveTo(1850, 680, 1818, 696, 1812, 720); g.bezierCurveTo(1810, 742, 1850, 746, 1895, 738); g.stroke();
  // soft shadow of the burger on the paper
  g.save(); g.filter = 'blur(22px)'; g.fillStyle = 'rgba(40,22,10,0.55)';
  g.beginPath(); g.ellipse(690, 850, 500, 85, -0.14, 0, 7); g.fill(); g.restore();
  g.restore();
  // folded paper edge, lower right
  g.fillStyle = '#7d726c'; polyPath(g, [[1640, 1300], [1850, 892], [2160, 840], [2160, 1300]]); g.fill();
  g.strokeStyle = 'rgba(230,222,214,0.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(1704, 1096); g.lineTo(1852, 893); g.lineTo(2000, 850); g.stroke();
}

export default {
  id: 'wrap',
  async render(f, E, g) {
    if (f <= 348) {
      await rewind.render(345, E, g);
      wipeRewindToWrap(g, f);
      return;
    }
    if (!S) S = build();
    const fr = Math.max(351, f);
    let view = camXform('wrap', fr);
    if (f < 351) { const k = 351 - f; view = { s: view.s - 0.01 * k, tx: view.tx + 17 * k, ty: view.ty + 8 * k, rot: view.rot - 0.002 * k }; }
    backdrop(g, view);
    const layer = E.layer('wrapper');
    setView2D(layer.g, view);
    wrapperArt(layer.g);
    // depth of field: sharp across the middle, softer far back and in the near corners
    const soft = E.layer('wrapperSoft');
    soft.g.filter = 'blur(6px)'; soft.g.drawImage(layer.c, 0, 0); soft.g.filter = 'none';
    soft.g.globalCompositeOperation = 'destination-in';
    const mk = soft.g.createLinearGradient(0, 330, 0, 800);
    mk.addColorStop(0, 'rgba(0,0,0,1)'); mk.addColorStop(1, 'rgba(0,0,0,0)');
    soft.g.fillStyle = mk; soft.g.fillRect(0, 0, 1920, 1080);
    g.save(); g.filter = 'blur(1.1px)'; g.drawImage(layer.c, 0, 0); g.restore();
    g.drawImage(soft.c, 0, 0);
    S.f1.userData.setSpine([[40, 540, 60], [15, 420, 75], [60, 320, 48], [35, 210, 8]], 26, f);
    S.f2.userData.setSpine([[120, 520, 36], [112, 420, 46], [130, 340, 24], [120, 270, 5]], 20, f);
    const flick = 1 + 0.25 * Math.sin(f * 1.9) + 0.15 * Math.sin(f * 3.3);
    S.f1.userData.u.uIntensity.value = 0.75 * flick;
    setTime(S.fx, f);
    const c = E.render3D({
      scene: S.scene, camera: S.cam, samples: 28, frame: f, view,
      dof: { aperture: 62, focus: D - 220 },
      lights: {
        key: { dir: [-0.42, 0.72, 0.55], color: [1.75, 1.56, 1.32], soft: 0.12 },
        sky: { color: [0.26, 0.24, 0.23], horizon: [0.16, 0.13, 0.11], axis: [0.1, 0.8, 0.6] },
        amb: { top: [0.045, 0.04, 0.035], bot: [0.1, 0.08, 0.065] },
        fill: { dir: [0.25, 0.1, 1], color: [0.14, 0.115, 0.095] },
        points: [{ pos: [-1100, 250, -150], color: [1.1 * flick, 0.45 * flick, 0.1], radius: 400 }],
      },
      env: {
        top: [0.34, 0.31, 0.28], hor: [0.13, 0.1, 0.075], bot: [0.2, 0.17, 0.14],
        boxes: [{ dir: [-0.48, 0.62, 0.62], w: 0.4, h: 0.26, color: [3.0, 2.8, 2.5] }, { dir: [0.9, 0.32, 0.3], w: 0.12, h: 0.45, color: [2.0, 1.9, 1.85] }, { dir: [-0.95, 0.15, 0.27], w: 0.2, h: 0.3, color: [2.4, 1.0, 0.25] }],
      },
      shadow: { center: [-200, -50, -100], radius: 1150, pcf: 1.8, skyPcf: 3 },
      grade: { exposure: 0.95, contrast: 1.07, sat: 1.0, grain: 0.016, bloom: 0.045, vig: [0.2, 0.55, 1.25], shoulder: 0.75 },
      fx: S.fx, fxCamera: fxCameraFor(view),
    });
    g.drawImage(c, 0, 0);
    wipeRewindToWrap(g, f);
  },
};
