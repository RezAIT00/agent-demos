// Frames 0-23: the flame broiler under the "FLAME GRILLING SINCE 1954" sign, push-in then whip into the window.
import * as THREE from 'three';
import { pxCamera, sp, sl } from '../core/camera.js';
import { mat } from '../core/material.js';
import { rbox, quad, rampMat, decal, canvasTex, flat } from '../core/build.js';
import { mesh } from '../food/burger.js';
import { blobGeo } from '../core/geo.js';
import { flameField, glow, sparks, fxCamera, setTime } from '../fx/flames.js';
import { path } from '../text/traced.js';
import { camXform } from '../core/data.js';
import { zoomBlur } from '../fx/post2d.js';
import { rng, track } from '../core/util.js';

const D = 5000;
let S = null;

function build() {
  const scene = new THREE.Scene(), fx = new THREE.Scene();
  const cam = pxCamera(D);
  const add = (m) => { scene.add(m); return m; };

  // tiled wall
  const tile = mat('tile', { a: '#f2f4ee', b: '#cbccc4', p: [137 * 1, 47.75, 3.4, 0], q: [1766 - 137, 172, 0, 0] });
  add(quad(D, -150, -100, 2070, 1180, -420, tile));
  // soft shading of the wall toward the right-hand side
  const aluminium = mat('metal', { a: '#b9b8b1', p: [0.42, 0, 0.1, 0], q: [1, 0.7, 0, 0] });
  const darkGap = flat('#2a2824', 0.7);
  const black = mat('gloss', { a: '#0b0b0a', p: [0.34, 0, 0.35, 0], q: [0.1, 0.02, 0, 0] });
  const steelDark = mat('metal', { a: '#8d867b', p: [0.38, 0, 0.5, 0], q: [1, 0.8, 0, 0] });

  // bun rack on the left
  for (const x of [40, 262]) add(rbox(D, x, 165, x + 20, 1180, -230, 24, aluminium, { r: 6, bevel: 5 }));
  add(rbox(D, 40, 162, 452, 182, -235, 20, aluminium, { r: 8, bevel: 5 }));
  const r = rng(99);
  const bunMats = ['#b98a6c', '#a6765a', '#c9a08c', '#8c5f45', '#cdb5a4', '#b2846a'].map((c) => mat('plain', { a: c, p: [0.34, 0, 0.45, 0.02], q: [0.35, 0.05, 0, 0] }));
  for (let row = 0; row < 18; row++) {
    const y = 229 + row * 50.6;
    add(rbox(D, 52, y, 300, y + 9, -245, 90, aluminium, { r: 3, bevel: 3 }));
    add(rbox(D, 56, y + 10, 296, y + 24, -330, 12, darkGap, { r: 3, bevel: 1 }));
    for (let k = 0; k < 4; k++) {
      const bx = 96 + k * 58 + (r() - 0.5) * 20, by = y - 13 - r() * 4;
      const m = mesh(blobGeo(34 + r() * 8, 14 + r() * 4, 30, row * 7 + k, 0.12, 1.5, 16), bunMats[(r() * bunMats.length) | 0]);
      m.position.copy(sp(D, bx, by, -280 - r() * 40));
      add(m);
    }
  }
  // fryer station on the right
  add(rbox(D, 1650, 776, 2000, 818, -150, 160, aluminium, { r: 5, bevel: 5 }));
  add(rbox(D, 1648, 812, 2000, 1180, -200, 60, rampMat(D, [[815, '#8a8c87'], [900, '#7a7b76'], [1080, '#585955']], 815, 1080, { brush: 0.03 }), { r: 6, bevel: 4 }));
  add(rbox(D, 1798, 879, 1862, 918, -150, 8, flat('#2b2d2f', 0.4), { r: 4, bevel: 2 }));
  add(rbox(D, 1815, 888, 1845, 906, -146, 4, mat('emissive', { a: '#27456e', p: [0.8] }), { r: 2, bevel: 0 }));
  add(rbox(D, 1868, 436, 1990, 545, -250, 70, flat('#4b4e4c', 0.45, 0.5), { r: 14, bevel: 6 }));
  add(rbox(D, 1648, 540, 2000, 575, -380, 20, aluminium, { r: 4, bevel: 3 }));
  const wire = mat('metal', { a: '#a29a8c', p: [0.35, 0, 0.2, 0], q: [1, 0.85, 0, 0] });
  const amber = mat('plain', { a: '#6e5333', p: [0.5, 0, 0.2, 0.04], q: [0.5, 0.03, 0, 0] });
  for (const [bx, bw] of [[1664, 98], [1776, 78], [1862, 96]]) {
    add(rbox(D, bx + 6, 684, bx + bw - 6, 772, -215, 40, amber, { r: 8, bevel: 4 }));
    for (let i = 0; i <= 10; i++) add(rbox(D, bx + (bw * i) / 10, 662, bx + (bw * i) / 10 + 3, 774, -170, 3, wire, { r: 1, bevel: 1 }));
    for (let j = 0; j <= 5; j++) add(rbox(D, bx, 662 + j * 22, bx + bw, 662 + j * 22 + 3, -170, 3, wire, { r: 1, bevel: 1 }));
    add(rbox(D, bx + 8, 598, bx + 16, 668, -170, 6, wire, { r: 3, bevel: 2 }));
    add(rbox(D, bx + 8, 598, bx + 62, 606, -165, 6, black, { r: 3, bevel: 2 }));
  }

  // ----- broiler -----
  // dark interior behind the window
  add(rbox(D, 262, 405, 1655, 790, -150, 30, flat('#060505', 0.9), { r: 4, bevel: 0 }));
  const inner = flat('#14110f', 0.7, 0.4);
  const innerHi = flat('#1d1916', 0.55, 0.5);
  for (let i = 0; i < 17; i++) {
    const c = mesh(new THREE.CircleGeometry(sl(D, 14, -100), 24), flat('#020202', 1));
    c.position.copy(sp(D, 600 + i * 47.4, 664, -98));
    add(c);
  }
  add(rbox(D, 575, 592, 936, 628, -120, 14, innerHi, { r: 6, bevel: 4 }));
  add(rbox(D, 1010, 592, 1420, 628, -120, 14, innerHi, { r: 6, bevel: 4 }));
  add(rbox(D, 560, 688, 1500, 704, -112, 10, inner, { r: 4, bevel: 3 }));
  for (const x of [470, 1385]) add(rbox(D, x, 480, x + 62, 735, -118, 18, inner, { r: 6, bevel: 4 }));
  for (const x of [742, 962, 1182]) add(rbox(D, x - 16, 702, x + 14, 730, -96, 4, flat('#010101', 1), { r: 3, bevel: 0 }));

  // window frame (stainless with a rounded opening)
  const frameMat = rampMat(D, [[420, '#8f8880'], [444, '#6f685f'], [600, '#4a453e'], [731, '#37322b'], [748, '#6b645a'], [775, '#2d2721']], 420, 775,
    { brush: 0.045, diffuse: 0.2, self: 0.85, rough: 0.3, spec: 0.45, xTint: [1.08, 1.0, 0.86] });
  add(rbox(D, 273, 420, 1647, 776, 8, 34, frameMat, { r: 6, bevel: 3, hole: [336, 445, 1583, 731, 30] }));
  const lip = mat('metal', { a: '#9c9488', p: [0.3, 0, 0.3, 0], q: [1, 0.9, 0, 0] });
  add(rbox(D, 334, 443, 1585, 733, 10, 6, lip, { r: 31, bevel: 2, hole: [338, 447, 1581, 729, 29] }));
  const screwM = mat('metal', { a: '#bdb6aa', p: [0.25, 0, 0.4, 0], q: [1, 1, 0, 0] });
  for (const [x, y] of [[298, 432], [958, 432], [1620, 436], [300, 763], [958, 762], [1615, 766]]) {
    const s = mesh(new THREE.SphereGeometry(10, 24, 16), screwM); s.position.copy(sp(D, x, y, 8)); s.scale.z = 0.5; add(s);
    const h = mesh(new THREE.CircleGeometry(4.2, 6), darkGap); h.position.copy(sp(D, x, y, 14)); add(h);
  }
  for (const x of [455, 928, 1435]) {
    add(rbox(D, x, 764, x + 62, 786, 20, 14, steelDark, { r: 3, bevel: 3 }));
    add(rbox(D, x + 20, 758, x + 42, 792, 24, 8, steelDark, { r: 4, bevel: 3 }));
  }

  // perforated screen, drawn as a dim dot lattice over the interior
  const screen = quad(D, 338, 447, 1581, 729, -40, mat('perf', { a: '#000000', b: '#0a0908' }));
  screen.visible = false;
  add(screen);

  // the hood: a horizontal stainless drum with black end caps
  const hoodMat = rampMat(D, [[192, '#5a4d43'], [203, '#41362f'], [240, '#3f3228'], [255, '#51443a'], [276, '#8a7d71'], [305, '#968a7d'], [340, '#8d8174'], [366, '#665c52'], [388, '#3d362e'], [412, '#25211c']], 192, 412,
    { brush: 0.05, diffuse: 0.18, self: 0.86, rough: 0.28, spec: 0.5, xTint: [0.98, 1.06, 0.92] });
  const drumR = 111;
  const drum = mesh(new THREE.CylinderGeometry(drumR, drumR, 1445, 96, 1, false), hoodMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.copy(sp(D, 955, 300, -62));
  drum.scale.set(1, 1, 0.95);
  add(drum);
  add(rbox(D, 262, 408, 1660, 421, 20, 30, flat('#14120f', 0.6, 0.3), { r: 3, bevel: 2 }));
  add(rbox(D, 272, 184, 452, 196, -20, 40, lip, { r: 3, bevel: 3 }));
  add(rbox(D, 1495, 184, 1660, 196, -20, 40, lip, { r: 3, bevel: 3 }));
  add(rbox(D, 177, 183, 248, 416, 72, 150, black, { r: 28, bevel: 17 }));
  add(rbox(D, 236, 184, 272, 414, 62, 120, black, { r: 8, bevel: 6 }));
  add(rbox(D, 1648, 183, 1744, 418, 72, 150, black, { r: 30, bevel: 18 }));
  add(rbox(D, 1628, 186, 1662, 414, 62, 120, black, { r: 8, bevel: 6 }));

  // thermometer
  const gc = sp(D, 958, 266, 66);
  const bezel = mesh(new THREE.TorusGeometry(sl(D, 62, 66), 7.5, 24, 96), mat('metal', { a: '#c9c4b8', p: [0.24, 0, 0.4, 0], q: [1, 1, 0, 0] }));
  bezel.position.copy(gc); add(bezel);
  const body = mesh(new THREE.CylinderGeometry(sl(D, 68, 40), sl(D, 70, 40), 40, 64), steelDark);
  body.rotation.x = Math.PI / 2; body.position.copy(sp(D, 958, 266, 40)); add(body);
  const face = canvasTex(256, 256, (g) => {
    g.fillStyle = '#d7d7ca'; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill();
    g.strokeStyle = '#45463f'; g.lineWidth = 2;
    for (let i = 0; i <= 40; i++) { const a = Math.PI * 0.75 + (i / 40) * Math.PI * 1.5; const L = i % 5 === 0 ? 16 : 8; g.beginPath(); g.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); g.lineTo(128 + Math.cos(a) * (96 - L), 128 + Math.sin(a) * (96 - L)); g.stroke(); }
    g.strokeStyle = '#4c4d45'; g.lineWidth = 13; g.beginPath(); g.arc(128, 128, 74, Math.PI * 1.55, Math.PI * 1.9); g.stroke();
    g.fillStyle = '#52534a'; g.font = '800 16px "Figtree"'; g.textAlign = 'center';
    g.fillText('750', 128, 48); g.fillText('°F', 90, 190); g.fillText('800', 190, 190);
    g.beginPath(); g.arc(124, 192, 12, 0, 7); g.lineWidth = 3; g.stroke(); for (let k = 0; k < 3; k++) g.fillRect(118, 187 + k * 4, 12, 2);
    g.strokeStyle = '#a22318'; g.lineWidth = 5; g.beginPath(); g.moveTo(140, 178); g.lineTo(106, 38); g.stroke();
    g.fillStyle = '#d8d3c8'; g.beginPath(); g.arc(128, 128, 9, 0, 7); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 2; g.stroke();
  });
  const dial = mesh(new THREE.CircleGeometry(sl(D, 58, 66), 64), mat('paper', { map: face, p: [0.15, 0.25, 0, 0] }));
  dial.position.copy(sp(D, 958, 266, 66)); add(dial);

  // lower body with side posts, side handles and the embossed rail
  const lower = rampMat(D, [[778, '#6e6865'], [792, '#3a342d'], [806, '#4a443c'], [830, '#8a7f73'], [860, '#807569'], [900, '#7b7163'], [940, '#685e53'], [1000, '#74695d'], [1045, '#85776b'], [1100, '#837669']], 778, 1100,
    { brush: 0.04, diffuse: 0.18, self: 0.86, rough: 0.3, spec: 0.45, xTint: [0.99, 1.08, 0.93] });
  add(rbox(D, 196, 780, 1726, 1200, 42, 90, lower, { r: 26, bevel: 16 }));
  add(rbox(D, 184, 786, 250, 1200, 66, 100, black, { r: 22, bevel: 14 }));
  add(rbox(D, 1668, 786, 1734, 1200, 66, 100, black, { r: 22, bevel: 14 }));
  const chrome = mat('metal', { a: '#c4bcae', p: [0.2, 0, 0.5, 0], q: [1, 1, 0, 0] });
  for (const [x0, x1] of [[150, 196], [1734, 1770]]) add(rbox(D, x0, 848, x1, 892, 40, 30, chrome, { r: 14, bevel: 9 }));
  const rail = rampMat(D, [[934, '#b3aa9c'], [944, '#8f857a'], [980, '#80756a'], [1015, '#6b6156'], [1024, '#4d453c']], 934, 1024, { brush: 0.03, diffuse: 0.2, self: 0.85, rough: 0.26, spec: 0.55 });
  add(rbox(D, 322, 934, 1593, 1024, 66, 22, rail, { r: 40, bevel: 6 }));
  for (const x of [356, 1561]) {
    const s = mesh(new THREE.SphereGeometry(14, 24, 16), screwM); s.position.copy(sp(D, x, 990, 66)); s.scale.z = 0.4; add(s);
    const h = mesh(new THREE.CircleGeometry(5, 6), darkGap); h.position.copy(sp(D, x, 990, 73)); add(h);
  }
  add(decal(D, 505, 950, 1415, 1032, 68, (g) => {
    g.save(); g.translate(1.6, 2.4); g.fillStyle = '#4b4238'; g.fill(path('panel_text'), 'evenodd'); g.restore();
    g.fillStyle = '#b4ab9d'; g.fill(path('panel_text'), 'evenodd');
  }, { self: 0.8, diffuse: 0.2, rough: 0.35 }));

  // the sign: black cut steel on stand-offs (its soft wall shadow comes from the sky pass)
  add(decal(D, 222, 32, 1708, 168, -372, (g) => { g.fillStyle = '#1f1b18'; g.fill(path('sign'), 'evenodd'); }, { self: 0.62, diffuse: 0.35, rough: 0.45 }));

  // ----- fire -----
  const win = flameField({ x0: 700, y0: 430, x1: 1520, y1: 760, seed: 4.2, scale: 135, speed: 0.11, thresh: 0.12, stretch: 1.15, rise: 1.25, edge: 0.2, drift: 0.35, sharp: 0.75, intensity: 0.78, alpha: 0.5, dots: 0.75, occ: 0, colors: [[0.07, 0.018, 0.006], [0.34, 0.14, 0.055], [0.78, 0.46, 0.24], [1.25, 1.05, 0.82]] });
  const core = flameField({ x0: 1100, y0: 462, x1: 1440, y1: 545, seed: 9.1, scale: 55, speed: 0.1, thresh: 0.28, stretch: 0.7, rise: 1.0, edge: 0.3, drift: 0.7, sharp: 0.5, intensity: 0.9, alpha: 0.2, dots: 0.9, colors: [[0.1, 0.02, 0.004], [0.5, 0.2, 0.05], [1.0, 0.6, 0.28], [1.3, 1.2, 1.05]] });
  const top = flameField({ x0: 1250, y0: -90, x1: 1560, y1: 200, seed: 2.7, scale: 92, speed: 0.17, thresh: 0.08, stretch: 2.1, rise: 1.15, edge: 0.3, sharp: 0.6, intensity: 1.4, alpha: 0.55, colors: [[0.35, 0.07, 0.008], [1.1, 0.42, 0.07], [1.7, 1.05, 0.45], [2.0, 1.85, 1.5]] });
  const winGlow = glow({ x: 1180, y: 575, rx: 440, ry: 170, color: [0.34, 0.15, 0.065], intensity: 0.5, pow: 1.4 });
  const topGlow = glow({ x: 1395, y: 185, rx: 190, ry: 70, color: [1.0, 0.42, 0.1], intensity: 0.55 });
  const slit = flameField({ x0: 660, y0: 400, x1: 1520, y1: 424, seed: 7.7, scale: 40, speed: 0.1, thresh: 0.22, stretch: 0.5, rise: 1.4, edge: 0.15, intensity: 0.9, alpha: 0.2 });
  const ember = sparks({ n: 60, seed: 12, box: [1260, 60, 1520, 190], vel: [-0.6, -5.5], jitter: 2.4, size: [0.8, 2.2], life: 22 });
  fx.add(winGlow, win, core, slit, top, topGlow, ember);

  return { scene, fx, cam, win, core, slit, top, topGlow, winGlow, ember };
}

const GRADE = { exposure: 1.0, contrast: 1.02, sat: 0.96, grain: 0.016, bloom: 0.06, bloomThreshold: 0.9, vig: [0.16, 0.55, 1.25], shoulder: 0.8 };
const ENV = { top: [0.5, 0.47, 0.43], hor: [0.22, 0.2, 0.18], bot: [0.1, 0.085, 0.07], boxes: [{ dir: [0.1, 0.42, 0.9], w: 1.4, h: 0.1, color: [1.0, 0.96, 0.9] }, { dir: [-0.8, 0.3, 0.52], w: 0.12, h: 0.6, color: [1.2, 1.18, 1.12] }, { dir: [0.75, 0.2, 0.63], w: 0.07, h: 0.6, color: [0.8, 0.78, 0.74] }] };

// zoom that carries frame 19 into the whip frames (fit by correlation, analysis/fit_zoom.py)
const WHIP = { 20: [1.061, -59.64, -33.56, 0.03], 21: [1.178, -173.94, -96.82, 0.085], 22: [1.374, -366.38, -201.97, 0.13], 23: [1.668, -648.58, -361.73, 0.16] };

export default {
  id: 'broiler',
  render(f, E, g) {
    if (!S) S = build();
    let view = camXform('broiler', Math.min(f, 19));
    const whip = WHIP[f];
    if (whip) view = { s: whip[0] * view.s, tx: whip[0] * view.tx + whip[1], ty: whip[0] * view.ty + whip[2] };
    const winI = track([[0, 0.0], [3, 0.12], [5, 0.34], [7, 0.55], [10, 0.74], [13, 0.9], [16, 0.98], [23, 1.0]], f);
    const left = track([[0, 1060], [5, 990], [9, 900], [13, 760], [19, 680], [23, 640]], f);
    const wtop = track([[0, 470], [6, 450], [12, 430]], f);
    S.win.userData.setRect(left, wtop, 1530, 752);
    S.winGlow.userData.u.uIntensity.value = 0.62 * winI;
    S.winGlow.userData.set(1230 - winI * 110, 575, 200 + winI * 260, 90 + winI * 90);
    S.win.userData.u.uIntensity.value = 1.08 * winI;
    S.win.userData.u.uAlpha.value = 0.5 * winI;
    S.win.visible = winI > 0.01;
    S.core.userData.u.uIntensity.value = track([[0, 0.75], [6, 1.0], [12, 0.7], [18, 0.35], [23, 0.3]], f);
    const topI = track([[3, 0], [5, 0.3], [7, 0.62], [10, 0.86], [13, 1.0], [23, 1.0]], f);
    S.top.userData.setRect(track([[5, 1310], [9, 1265], [13, 1228]], f), track([[5, 110], [9, 0], [13, -120]], f), 1570, 202);
    S.top.userData.u.uIntensity.value = 1.55 * topI;
    S.top.userData.u.uAlpha.value = 0.55 * topI;
    S.top.visible = topI > 0.01;
    S.topGlow.userData.u.uIntensity.value = 0.5 * topI;
    S.ember.userData.u.uIntensity.value = topI;
    S.ember.userData.update(f);
    S.slit.userData.u.uIntensity.value = 0.8 * winI;
    setTime(S.fx, f);
    const c = E.render3D({
      scene: S.scene, camera: S.cam, samples: 24, frame: f, view, clear: [0.01, 0.009, 0.008],
      dof: { aperture: 26, focus: D },
      lights: {
        key: { dir: [-0.25, 0.7, 0.66], color: [0.72, 0.7, 0.66], soft: 0.22 },
        sky: { color: [0.42, 0.42, 0.41], horizon: [0.34, 0.33, 0.31], axis: [-0.1, 0.6, 0.8] },
        amb: { top: [0.12, 0.12, 0.115], bot: [0.07, 0.062, 0.052] },
        points: [
          { pos: [sp(D, 1400, 150, 60).x, sp(D, 1400, 150, 60).y, 90], color: [1.5 * topI, 0.62 * topI, 0.18 * topI], radius: 110 },
          { pos: [sp(D, 1200, 560, -80).x, sp(D, 1200, 560, -80).y, -60], color: [0.55 * winI, 0.2 * winI, 0.06 * winI], radius: 150 },
        ],
      },
      env: ENV,
      shadow: { center: [0, 0, -150], radius: 1250, pcf: 2, skyPcf: 4 },
      grade: GRADE, fx: S.fx, fxCamera: fxCameraFor(view),
    });
    g.drawImage(c, 0, 0);
    if (whip) zoomBlur(E, g, 960, 430, whip[3]);
  },
};

// flames live in screen-pixel space of the un-zoomed shot, so they follow the same lens window
const vcam = fxCamera.clone();
export function fxCameraFor(view) {
  vcam.left = -view.tx / view.s; vcam.right = (1920 - view.tx) / view.s;
  vcam.top = view.ty / view.s; vcam.bottom = -(1080 - view.ty) / view.s;
  vcam.updateProjectionMatrix();
  return vcam;
}
