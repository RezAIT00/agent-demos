// Frames 41-134: retro cream "cards" - WHOPPER (2, 3, 4 burgers), JUNIOR, DOUBLE, TRIPLE.
import * as THREE from 'three';
import { lookCam, onGround, project } from '../core/camera.js';
import { buildBurger, mesh } from '../food/burger.js';
import { buildTray } from '../food/tray.js';
import { catcherMat } from '../core/material.js';
import { plane } from '../core/geo.js';
import { DATA, camXform } from '../core/data.js';
import { drawTraced, drawBlurred } from '../text/traced.js';
import { C, roadStripe, ROAD_B, RAIN_B, RAIN_COLORS, goldPattern } from '../fx/stripes.js';
import { zoomBlur } from '../fx/post2d.js';
import { CARD } from '../core/looks.js';
import { track } from '../core/util.js';

// cameras solved from the tray outline in frames 47, 63 and 75 (analysis/fit_joint.py)
export const TRAY_CAMS = {
  47: { dist: 3365.15, el: 3.0, fov: 14.034, tx: -17.31, ty: 195.98, tz: 37.53, yaw: 44.51 },
  63: { dist: 3037.04, el: 3.43, fov: 14.034, tx: -18.47, ty: 194.03, tz: 31.4, yaw: 44.08 },
  75: { dist: 2844.57, el: 3.0, fov: 14.034, tx: -18.94, ty: 190.0, tz: -25.43, yaw: 43.25 },
};
export function trayCamera(f) {
  const el = (f.el * Math.PI) / 180;
  const t = [f.tx, f.ty, f.tz];
  return lookCam([t[0], t[1] + f.dist * Math.sin(el), t[2] + f.dist * Math.cos(el)], t, f.fov, 400, 12000);
}

// Place a burger so that the front bottom of its heel lands on screen pixel (cx, bottom),
// its heel is `w` pixels wide and its crown apex reaches `apex`.
export function placeBurger(cam, b, { cx, bottom, w, apex }, floor) {
  const F = onGround(cam, cx, bottom, floor);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const fp = 540 / Math.tan((cam.fov * Math.PI) / 360);
  const dirH = F.clone().sub(cam.position); dirH.y = 0; dirH.normalize();
  const depthF = F.clone().sub(cam.position).dot(fwd);
  let R = ((w / 2) * depthF) / fp;
  R = ((w / 2) * (depthF + R)) / fp;
  const s = R / 492;
  const c = F.clone().addScaledVector(dirH, R * 0.94);
  b.position.set(c.x, floor, c.z);
  b.rotation.y = Math.atan2(cam.position.x - c.x, cam.position.z - c.z);
  const hUnits = b.userData.height;
  const top = project(cam, new THREE.Vector3(c.x, floor + hUnits * s, c.z))[1];
  const k = (bottom - apex) / (bottom - top);
  b.scale.set(s, s * k, s);
  return b;
}

function catcher(y, strength = 0.62, size = 6000) {
  const m = mesh(plane(size, size), catcherMat(strength, '#4a3318'));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.userData.noShadow = true;
  return m;
}

const BURGERS = {
  47: [
    { kind: 'whopper', seed: 21, cx: 718, bottom: 756, w: 388, apex: 500 },
    { kind: 'whopper', seed: 4, cx: 1150, bottom: 772, w: 446, apex: 490 },
  ],
  63: [
    { kind: 'whopper', seed: 8, cx: 535, bottom: 772, w: 292, apex: 535 },
    { kind: 'whopper', seed: 3, cx: 944, bottom: 800, w: 522, apex: 468 },
    { kind: 'bacon', seed: 5, cx: 1385, bottom: 752, w: 356, apex: 480 },
  ],
  75: [
    { kind: 'whopper', seed: 3, cx: 487, bottom: 806, w: 528, apex: 487 },
    { kind: 'doubleCheese', seed: 15, cx: 893, bottom: 767, w: 300, apex: 508 },
    { kind: 'whopper', seed: 4, cx: 1238, bottom: 803, w: 430, apex: 503 },
    { kind: 'bacon', seed: 5, cx: 1604, bottom: 769, w: 308, apex: 495 },
  ],
};

function trayScene(key) {
  const scene = new THREE.Scene();
  const cam = trayCamera(TRAY_CAMS[key]);
  const tray = buildTray();
  tray.rotation.y = (TRAY_CAMS[key].yaw * Math.PI) / 180;
  scene.add(tray);
  for (const s of BURGERS[key]) {
    const b = buildBurger({ kind: s.kind, seed: s.seed, seeds: 130 });
    placeBurger(cam, b, s, 13.5);
    scene.add(b);
  }
  scene.add(catcher(-9, 0.66));
  return { scene, cam, radius: 760, center: [0, 80, 0] };
}

// single burger on the seamless floor, camera slightly above
function soloScene(spec, el = 6, dist = 4400) {
  const scene = new THREE.Scene();
  const e = (el * Math.PI) / 180;
  const cam = lookCam([0, dist * Math.sin(e), dist * Math.cos(e)], [0, 0, 0], 14.034, 500, 14000);
  const fp = 540 / Math.tan((14.034 * Math.PI) / 360);
  // floor height such that the heel's front bottom lands on the measured pixel
  const R = (spec.w / 2) * (dist / fp);
  const ray = new THREE.Vector3(((spec.cx / 1920) * 2 - 1), 1 - (spec.bottom / 1080) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
  const t = (R * 0.94 - cam.position.z) / ray.z;
  const F = cam.position.clone().addScaledVector(ray, t);
  const b = buildBurger({ kind: spec.kind, seed: spec.seed, seeds: spec.seeds || 115 });
  placeBurger(cam, b, spec, F.y);
  scene.add(b);
  scene.add(catcher(F.y - 1, 0.66));
  return { scene, cam, radius: R * 2.4, center: [b.position.x, F.y + R * 0.6, 0] };
}

const SOLO = {
  junior: { kind: 'whopper', seed: 31, cx: 950, bottom: 812, w: 470, apex: 456 },
  double: { kind: 'double', seed: 12, cx: 962, bottom: 867, w: 712, apex: 356 },
  triple: { kind: 'triple', seed: 9, cx: 962, bottom: 952, w: 952, apex: 108, seeds: 105 },
};

const scenes = new Map();
function getScene(name) {
  if (!scenes.has(name)) scenes.set(name, SOLO[name] ? soloScene(SOLO[name]) : trayScene(+name));
  return scenes.get(name);
}

export function render3DCard(E, g, name, view, frame, samples = 28) {
  const S = getScene(name);
  const c = E.render3D({
    scene: S.scene, camera: S.cam, samples, frame, view,
    ...CARD,
    lights: SOLO[name] ? { ...CARD.lights, key: { dir: [-0.8, 0.5, 0.2], color: [1.8, 1.66, 1.46], soft: 0.05 } } : CARD.lights,
    shadow: { center: S.center, radius: S.radius, pcf: 1.6, skyPcf: 3 },
  });
  g.drawImage(c, 0, 0);
}

// ---------- backgrounds ----------
export function cardBg(g, kind = 'warm') {
  const warm = kind === 'warm';
  const v = g.createLinearGradient(0, 0, 0, 1080);
  const stops = warm
    ? [[0, '#ebe1cf'], [0.2, '#f4ebd8'], [0.38, '#fbf3df'], [0.55, '#fbf3e2'], [0.75, '#f5eee0'], [0.92, '#ebe4d8'], [1, '#e4ded1']]
    : [[0, '#ece2d1'], [0.3, '#efe5d5'], [0.55, '#f0e6d6'], [0.82, '#ece3d5'], [1, '#e8dfd0']];
  stops.forEach(([o, c]) => v.addColorStop(o, c));
  g.fillStyle = v; g.fillRect(0, 0, 1920, 1080);
  const spot = (x, y, r, col) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = gr; g.fillRect(0, 0, 1920, 1080);
  };
  if (warm) {
    spot(120, 480, 900, 'rgba(255,247,228,0.75)');
    spot(1980, 1120, 900, 'rgba(212,204,190,0.6)');
    spot(1920, 260, 800, 'rgba(236,234,226,0.55)');
  } else {
    spot(960, 560, 900, 'rgba(242,232,218,0.55)');
    spot(1980, 1120, 700, 'rgba(222,212,196,0.7)');
    spot(0, 1120, 600, 'rgba(226,217,201,0.5)');
  }
}

// ---------- the eight-colour crown wipe (also used by the broiler shot) ----------
const RAIN_TOP = { 129: [1012, 0.32], 130: [906, 0.42], 131: [720, 0.8], 132: [453, 1], 133: [182, 1], 134: [-120, 1] };
const RAIN_BOTTOM = {
  136: [1100, 1100, 1044, 1001, 1000, 1040, 1100, 1100],
  137: [1100, 1015, 953, 895, 895, 951, 993, 1100],
  138: [951, 895, 809, 706, 707, 807, 883, 948],
  139: [798, 685, 561, 439, 439, 563, 685, 796],
  140: [545, 416, 294, 169, 169, 292, 416, 545],
  141: [276, 146, 23, -50, -50, 23, 146, 273],
  142: [24, -20, -90, -90, -90, -90, -20, 22],
};
export function rainbowWipe(g, f) {
  if (f < 129 || f > 142) return;
  const [top, sq] = RAIN_TOP[f] || [-400, 1];
  const bots = RAIN_BOTTOM[f] || [1100, 1100, 1100, 1100, 1100, 1100, 1100, 1100];
  for (let i = 0; i < 8; i++) {
    const t = i === 0 && f === 129 ? 1060 : top;
    roadStripe(g, RAIN_B[i], RAIN_B[i + 1], t, bots[i], RAIN_COLORS[i], { cap: t > -200, sq });
  }
}

// ---------- first three-stripe road behind the two-burger tray ----------
export function cardRoad(g, f) {
  const top = track([[36, 1042], [37, 944], [38, 833], [39, 720], [40, 599], [41, 421], [42, 269], [43, 52], [44, -300], [60, -300]], f);
  const bottom = track([[36, 1100], [46, 1100], [47, 1041], [48, 948], [49, 700], [51, 700], [52, 441], [53, 255], [54, 97], [55, -10]], f);
  if (f < 36 || f > 54) return;
  const fills = [C.brown, C.red, goldPattern(g)];
  for (let i = 0; i < 3; i++) roadStripe(g, ROAD_B[i], ROAD_B[i + 1], top, bottom, fills[i], { cap: top > -200, sq: 1 });
}

// ---------- titles ----------
const FIX = { 43: [342, 162, 1542, 343], 54: [325, 152, 1557, 346] };
const RED_BOX = {
  70: [11.7, 79.1, 1908, 422], 81: [-32.7, 54.8, 1951.5, 414.1], 82: [-135.8, -30.7, 2068.5, 390.8],
};
const RED_REST = [-2, 75.3, 1918, 425.4];
function titleFor(f) {
  const tb = DATA.textbox[String(f)];
  if (f <= 68) return { name: 'whopper', box: FIX[f] || tb[0], color: f <= 53 ? '#fe8730' : tb[1] };
  if (f === 69) return { name: 'whopper', box: [20, 101, 1900, 406], color: '#7c230e' };
  if (f <= 82) return { name: 'whopper_red', box: RED_BOX[f] || RED_REST, color: f === 70 ? '#bb2306' : '#d62400' };
  if (f <= 95) return { name: 'junior', box: tb[0], color: '#ffaa00' };
  return { name: 'double', box: tb[0], color: '#ff8733' };
}
// frames on which the title visibly smears, with the blur extent (px) in x and y
const SMEAR = { 41: [90, 0], 42: [24, 8], 54: [34, 10], 55: [60, 14], 56: [26, 8], 68: [30, 6], 69: [90, 12], 70: [30, 8], 81: [22, 12], 82: [40, 26], 83: [10, 10], 95: [26, 20], 96: [20, 16], 106: [8, 10], 107: [20, 16] };
function drawTitle(E, g, f) {
  const t = titleFor(f);
  const sm = SMEAR[f];
  if (!sm) { drawTraced(g, t.name, { box: t.box, fill: t.color }); return; }
  const [dx, dy] = sm;
  const a = [t.box[0] - dx / 2, t.box[1] - dy / 2, t.box[2] - dx / 2, t.box[3] - dy / 2];
  const b = a.map((v, i) => v + (i % 2 ? dy : dx));
  drawBlurred(E, g, t.name, a, b, t.color, 14);
}

// outlined "TRIPLE" rows; glyph boxes measured in frame 115
const TRIPLE = [['g_T', [82, 356, 434, 729]], ['g_R', [452, 356, 752, 722]], ['g_I', [797, 356, 928, 722]], ['g_P', [936, 356, 1250, 722]], ['g_L', [1272, 356, 1535, 722]], ['g_Eline', [1561, 355, 1836, 717]]];
function drawTriple(g, f) {
  const m = camXform('tripletext', Math.max(109, Math.min(f, 128)));
  for (let row = 0; row < 3; row++) {
    const appear = 108 + row;
    if (f < appear) continue;
    const age = f - appear;
    const sy = age === 0 ? 0.62 : age === 1 ? 0.92 : 1;
    const alpha = age === 0 ? 0.28 : age === 1 ? 0.5 : age === 2 ? 0.78 : 1;
    const dy = (row - 1) * 381;
    const cy = 539 + dy;
    g.save();
    g.setTransform(m.s, 0, 0, m.s, m.tx, m.ty);
    g.translate(0, cy); g.scale(1, sy); g.translate(0, -cy);
    for (const [name, b] of TRIPLE) {
      drawTraced(g, name, { box: [b[0] + 2, b[1] + 2 + dy, b[2] - 2, b[3] - 2 + dy], fill: null, stroke: '#d82301', lineWidth: 4.2, alpha });
    }
    g.restore();
  }
}

export default {
  id: 'cards',
  render(f, E, g) {
    if (f <= 82) {
      cardBg(g, 'warm');
      const key = f <= 54 ? '47' : f <= 68 ? '63' : '75';
      const mname = f <= 54 ? 'card47' : f <= 68 ? 'card63' : 'card75';
      let view = camXform(mname, f);
      if (f === 41) view = { s: view.s * 0.965, tx: view.tx + 30, ty: view.ty + 22 };
      if (f === 42) view = { s: view.s * 0.99, tx: view.tx + 6, ty: view.ty + 5 };
      if (f === 55) view = { s: 0.968, tx: 31, ty: 17 };
      if (f === 54) view = { s: 1.019, tx: -18, ty: -10 };
      if (f === 69) view = { s: 0.975, tx: 24, ty: 14 };
      if (f === 81) view = { s: 1.05, tx: -62, ty: -22 };
      if (f === 82) view = { s: 1.17, tx: -235, ty: -60 };
      cardRoad(g, f);
      render3DCard(E, g, key, view, f);
      drawTitle(E, g, f);
      if (f === 81) zoomBlur(E, g, 1000, 520, 0.035);
      if (f === 82) zoomBlur(E, g, 1050, 520, 0.075);
    } else if (f <= 107) {
      cardBg(g, 'soft');
      drawTitle(E, g, f);
      if (f <= 95) render3DCard(E, g, 'junior', camXform('junior', f === 83 ? 84 : Math.min(f, 94)), f);
      else render3DCard(E, g, 'double', camXform('double', Math.max(97, Math.min(f, 106))), f);
      if (f === 83) zoomBlur(E, g, 960, 560, 0.03);
    } else {
      cardBg(g, 'soft');
      drawTriple(g, f);
      const v = camXform('triple', Math.max(109, Math.min(f, 128)));
      const extra = f > 128 ? 1 + (f - 128) * 0.004 : f === 108 ? 0.975 : 1;
      render3DCard(E, g, 'triple', { s: v.s * extra, tx: v.tx - 960 * v.s * (extra - 1), ty: v.ty - 540 * v.s * (extra - 1) }, f);
      rainbowWipe(g, f);
    }
  },
};
