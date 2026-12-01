// Frames 572-658: crown stripes rise, the four-burger tray orbits from top view to hero view,
// legal line fades in and "HOME OF THE WHOPPER" lands word by word. Camera solved in analysis/fit_orbit.py.
import * as THREE from 'three';
import { lookCam } from '../core/camera.js';
import { buildBurger, mesh } from '../food/burger.js';
import { buildTray } from '../food/tray.js';
import { catcherMat } from '../core/material.js';
import { plane } from '../core/geo.js';
import { DATA, camXform } from '../core/data.js';
import { drawTraced, TRACED } from '../text/traced.js';
import { C, roadStripe, END_B } from '../fx/stripes.js';
import { CARD } from '../core/looks.js';
import { track, clamp } from '../core/util.js';

let S = null;
const KINDS = { L: ['whopper', 3], B: ['doubleCheese', 15], J: ['whopper', 4], R: ['bacon', 5] };

// monotone cubic (PCHIP) interpolation so the camera never overshoots between solved key frames
function pchip(xs, ys, x) {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0; while (xs[i + 1] < x) i++;
  const d = (k) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  const slope = (k) => {
    if (k === 0) return d(0);
    if (k === n - 1) return d(n - 2);
    const a = d(k - 1), b = d(k);
    if (a * b <= 0) return 0;
    const h0 = xs[k] - xs[k - 1], h1 = xs[k + 1] - xs[k];
    const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    return (w1 + w2) / (w1 / a + w2 / b);
  };
  const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * slope(i + 1);
}

function camAt(f) {
  const keys = Object.keys(DATA.orbit.cams).map(Number).sort((a, b) => a - b);
  const v = {};
  for (const k of ['dist', 'el', 'yaw', 'tx', 'ty', 'tz']) v[k] = pchip(keys, keys.map((q) => DATA.orbit.cams[q][k]), f);
  return v;
}

function build() {
  const O = DATA.orbit;
  const scene = new THREE.Scene();
  const tray = buildTray({ crumbs: true });
  const rig = new THREE.Group();
  rig.add(tray);
  scene.add(rig);
  const end = O.cams['640'];
  const e = (end.el * Math.PI) / 180;
  const endPos = new THREE.Vector3(end.tx, end.ty + end.dist * Math.sin(e), end.tz + end.dist * Math.cos(e));
  const yawEnd = (end.yaw * Math.PI) / 180;
  for (const [key, b] of Object.entries(O.burgers)) {
    const [kind, seed] = KINDS[key];
    const bur = buildBurger({ kind, seed, seeds: 125 });
    const s = b.R / 497;
    const crownBase = bur.userData.height - 262;
    const sy = b.hc / (crownBase + 112);
    bur.scale.set(s, sy, s);
    bur.position.set(b.x, 13.5, b.z);
    // turn each burger to face the hero camera of the end card
    const wx = Math.cos(yawEnd) * b.x + Math.sin(yawEnd) * b.z, wz = -Math.sin(yawEnd) * b.x + Math.cos(yawEnd) * b.z;
    bur.rotation.y = Math.atan2(endPos.x - wx, endPos.z - wz) - yawEnd;
    rig.add(bur);
  }
  const floor = mesh(plane(7000, 7000), catcherMat(0.62, '#5c3a12'));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -9;
  floor.userData.noShadow = true;
  scene.add(floor);
  return { scene, rig };
}

function background(g) {
  const v = g.createLinearGradient(0, 0, 0, 1080);
  [[0, '#e3d8c6'], [0.12, '#e3d7c5'], [0.34, '#e5dbcb'], [0.62, '#e6dccd'], [0.86, '#e3d9cb'], [1, '#dfd3c6']].forEach(([o, c]) => v.addColorStop(o, c));
  g.fillStyle = v; g.fillRect(0, 0, 1920, 1080);
  const side = g.createLinearGradient(0, 0, 1920, 0);
  side.addColorStop(0, 'rgba(240,232,222,0.45)'); side.addColorStop(0.3, 'rgba(240,232,222,0)'); side.addColorStop(0.72, 'rgba(236,230,222,0)'); side.addColorStop(1, 'rgba(228,222,212,0.35)');
  g.fillStyle = side; g.fillRect(0, 0, 1920, 1080);
  const corner = g.createRadialGradient(1920, 1080, 0, 1920, 1080, 900);
  corner.addColorStop(0, 'rgba(212,198,184,0.65)'); corner.addColorStop(1, 'rgba(212,198,184,0)');
  g.fillStyle = corner; g.fillRect(0, 0, 1920, 1080);
}

// cream rising over the previous (porch) shot with a soft leading edge
export function creamRise(E, g, f) {
  const edge = track([[570, 1300], [571, 1170], [572, 960], [573, 700], [574, 520], [575, 420], [576, 360], [577, 280], [578, 90], [579, -260], [580, -420]], f);
  if (edge > 1200) return;
  const { c, g: lg } = E.layer('cream');
  background(lg);
  lg.globalCompositeOperation = 'destination-in';
  const gr = lg.createLinearGradient(0, edge - 150, 0, edge + 230);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  lg.fillStyle = gr; lg.fillRect(0, 0, 1920, 1080);
  g.drawImage(c, 0, 0);
}

const STRIPE_TOP = [[564, 1075], [565, 1035], [566, 998], [567, 967], [568, 931], [569, 885], [570, 820], [571, 729], [572, 622], [573, 516], [574, 410], [575, 303], [576, 197], [577, 90], [578, -20], [579, -400]];
const STRIPE_BOT = [
  [[603, 420], [604, 349], [605, 275], [606, 204], [607, 146], [608, 97], [609, 53], [610, 17], [611, -20]],
  [[601, 450], [603, 308], [604, 236], [605, 166], [606, 102], [607, 42], [608, -20]],
  [[599, 500], [601, 345], [603, 195], [604, 122], [605, 50], [606, -20]],
  [[598, 460], [599, 384], [600, 309], [601, 231], [602, 154], [603, 79], [604, 5], [605, -20]],
];
// first frames of the rise: tip centre, width and vertical squash per stripe (measured)
const TIPS = {
  565: { sq: 0.2, x: [285, 625, 925, 1155], w: [235, 225, 190, 125] },
  566: { sq: 0.2, x: [375, 690, 945, 1160], w: [225, 205, 180, 120] },
  567: { sq: 0.21, x: [500, 765, 985, 1158], w: [200, 180, 165, 110] },
  568: { sq: 0.27, x: [585, 815, 1005, 1156], w: [185, 170, 155, 110] },
  569: { sq: 0.45, x: [680, 855, 1012, 1156], w: [150, 135, 128, 108] },
  570: { sq: 0.7, x: [725, 873, 1015, 1156], w: [135, 128, 128, 110] },
};
export function endStripes(g, f) {
  if (f < 565 || f > 610) return;
  const top = track(STRIPE_TOP, f);
  const fills = [C.brown, C.red, C.orange, C.yellow];
  for (let i = 0; i < 4; i++) {
    const k = STRIPE_BOT[i];
    let bot = f < k[0][0] ? 1100 : track(k, f);
    // from frame 580 the road ends underneath the tray
    if (f >= 580) bot = Math.min(bot, track([[580, 960], [582, 840], [586, 640], [590, 520], [596, 480], [600, 470]], f));
    if (bot <= 0) continue;
    // while the road is still on screen the lower part flares out; once the tray covers it, it is straight
    const L = f <= 579 ? END_B[i] : [END_B[i][0], [1100, END_B[i][0][1]]];
    const R = f <= 579 ? END_B[i + 1] : [END_B[i + 1][0], [1100, END_B[i + 1][0][1]]];
    const fl = f <= 579 ? Math.max(0, (f - 575) * 120) : 0;
    const shift = (pts) => pts.map(([y, x]) => [y + fl, x]);
    const tip = TIPS[f];
    roadStripe(g, f <= 579 ? [[0, L[0][1]], ...shift(L.slice(1))] : L, f <= 579 ? [[0, R[0][1]], ...shift(R.slice(1))] : R, top, bot, fills[i],
      tip ? { cap: true, sq: tip.sq, capW: tip.w[i], capX: tip.x[i] } : { cap: top > -200 });
  }
}

const LEGAL1 = 'Impossible™ patty is made from plants and is cooked on the same broiler as beef patties. Impossible™ is a trademark of Impossible Foods, Inc. Used under license.';
const LEGAL2 = 'TM & © 2022 Burger King Company LLC.';
function legal(g, f) {
  const a = track([[582, 0], [583, 0.12], [584, 0.32], [585, 0.66], [586, 1]], f);
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = '#1f1310';
  g.font = '500 21px "Figtree"';
  g.textBaseline = 'alphabetic';
  const line = (text, x0, x1, y) => {
    const w = g.measureText(text).width;
    g.save(); g.translate(x0, y); g.scale((x1 - x0) / w, 1); g.fillText(text, 0, 0); g.restore();
  };
  line(LEGAL1, 213, 1707.5, 999);
  line(LEGAL2, 802, 1118.5, 1019.5);
  g.restore();
}

const WORDS = ['end_home', 'end_of', 'end_the', 'end_whopper', 'lab_whopper', 'lab_double', 'lab_jr', 'lab_bacon'];
const SMEAR = { end_whopper: { 622: [26, 6], 623: [18, 14], 624: [8, 10] }, end_of: { 618: [0, 6], 619: [0, 8], 620: [0, 8], 621: [0, 5] } };
function titles(g, f) {
  for (const n of WORDS) {
    const rec = DATA.endtext[n][String(f)];
    if (!rec) continue;
    const box = rec.slice(0, 4);
    const sm = SMEAR[n] && SMEAR[n][f];
    if (sm) {
      const [dx, dy] = sm;
      for (let i = 0; i < 5; i++) {
        const t = i / 4 - 0.5;
        drawTraced(g, n, { box: [box[0] + dx * t, box[1] + dy * t, box[2] + dx * t, box[3] + dy * t], fill: '#4f2317', alpha: [0.3, 0.5, 1, 0.5, 0.3][i] });
      }
    } else drawTraced(g, n, { box, fill: '#4f2317' });
  }
}

const ENTER_DY = [[576, 600], [577, 497], [578, 386], [579, 280], [580, 176], [581, 84], [582, 0]];
export function drawTrayShot(E, g, f) {
  if (!S) S = build();
  const v = camAt(clamp(f, 582, 640));
  const el = (v.el * Math.PI) / 180;
  const cam = lookCam([v.tx, v.ty + v.dist * Math.sin(el), v.tz + v.dist * Math.cos(el)], [v.tx, v.ty, v.tz], DATA.orbit.fov, 200, 12000);
  if (v.el > 85) cam.up.set(0, 0, -1), cam.lookAt(new THREE.Vector3(v.tx, v.ty, v.tz)), cam.updateMatrixWorld(true);
  S.rig.rotation.y = (v.yaw * Math.PI) / 180;
  let view = { s: 1, tx: 0, ty: 0 };
  if (f > 640) view = camXform('endtray', f);
  if (f < 582) view = { s: 1, tx: 0, ty: track(ENTER_DY, f) };
  const c = E.render3D({
    scene: S.scene, camera: cam, samples: 28, frame: f, view,
    ...CARD,
    lights: { ...CARD.lights, key: { dir: [-0.72, 0.6, 0.34], color: [1.65, 1.5, 1.3], soft: 0.07 } },
    motion: f < 584 ? (dt) => { S.rig.position.set(0, 0, 0); S.rig.rotation.y = (v.yaw * Math.PI) / 180 + dt * (584 - f) * 0.006; } : null,
    shadow: { center: [0, 60, 0], radius: 820, pcf: 1.6, skyPcf: 3 },
  });
  g.drawImage(c, 0, 0);
}

export default {
  id: 'endcard',
  render(f, E, g) {
    background(g);
    endStripes(g, f);
    if (f >= 576) drawTrayShot(E, g, f);
    legal(g, f);
    titles(g, f);
  },
};
export { background as endBackground, TRACED };
