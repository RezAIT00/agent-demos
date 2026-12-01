// Frames 191-232: (a) burners igniting inside the broiler tunnel, (b) macro side view of a searing patty
// engulfed by flame, (c) spatula lifting a patty off the open grate.
import * as THREE from 'three';
import { pxCamera, lookCam, sp, sl } from '../core/camera.js';
import { mat } from '../core/material.js';
import { rbox, quad, flat } from '../core/build.js';
import { mesh, blob } from '../food/burger.js';
import { shapedSlab, screenTube, pattyBumps } from '../food/shaped.js';
import { pattyFromOutline } from './grilltop.js';
import { flameField, flameTongue, glow, sparks, smoke, setTime } from '../fx/flames.js';
import { fxCameraFor } from './broiler.js';
import { camXform } from '../core/data.js';
import { track, rng } from '../core/util.js';

import { wipeAcross } from '../fx/stripes.js';
const D = 5000;
const FIRE_HOT = [[0.2, 0.045, 0.008], [0.78, 0.3, 0.07], [1.12, 0.68, 0.34], [1.35, 1.15, 0.88]];
const FIRE_SOFT = [[0.07, 0.016, 0.004], [0.3, 0.1, 0.028], [0.62, 0.27, 0.09], [0.95, 0.62, 0.34]];
let A = null, B = null, C3 = null;

// horizontal bar between two screen points
function bar(scene, x0, y0, x1, y1, radius, z, m) {
  const a = sp(D, x0, y0, z), b = sp(D, x1, y1, z);
  const len = a.distanceTo(b);
  const c = mesh(new THREE.CylinderGeometry(sl(D, radius, z), sl(D, radius, z), len, 20), m);
  c.position.copy(a).add(b).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  scene.add(c);
  return c;
}

// ---------------- (a) ignition ----------------
function buildA() {
  const scene = new THREE.Scene(), fx = new THREE.Scene();
  const f = 1483, H = 300, hz = 590;
  const cam = lookCam([0, 0, 0], [0, 0, -1000], 40, 20, 30000);
  // lens shift puts the horizon on the measured row
  cam.setViewOffset(1920, 1080, 0, -(hz - 540), 1920, 1080);
  const world = (x, y, d) => new THREE.Vector3(((x - 960) * d) / f, -((y - hz) * d) / f, -d);
  const iron = mat('metal', { a: '#8a6a50', p: [0.42, 0, 0.5, 0], q: [1, 0.85, 0, 0] });
  const ironDk = mat('metal', { a: '#4a3a2e', p: [0.5, 0, 0.5, 0], q: [1, 0.8, 0, 0] });
  const rows = [1075, 1000, 925, 860, 805, 765, 735, 712, 694, 680, 668, 658, 648, 640];
  rows.forEach((y, i) => {
    const d = (f * H) / (y - hz);
    for (const side of [-1, 1]) {
      const xa = side < 0 ? -500 : 1095 - Math.max(0, i - 5) * 12, xb = side < 0 ? 800 + Math.max(0, i - 2) * 11 : 2400;
      const a = world(xa, y, d), b = world(xb, y, d);
      const rad = (16 * d) / f * Math.max(0.45, 1 - i * 0.05);
      const c = mesh(new THREE.CylinderGeometry(rad, rad, a.distanceTo(b), 14), i % 3 === 2 ? ironDk : iron);
      c.position.copy(a).add(b).multiplyScalar(0.5);
      c.rotation.z = Math.PI / 2;
      scene.add(c);
    }
  });
  // conveyor chains
  const link = mat('metal', { a: '#b7a08a', p: [0.34, 0, 0.5, 0], q: [1, 0.9, 0, 0] });
  for (const [x0, x1] of [[770, 915], [1180, 1030]]) {
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      const y = 1130 - (1130 - 615) * Math.pow(t, 0.62);
      const d = (f * (H - 14)) / (y - hz);
      const x = x0 + (x1 - x0) * ((1130 - y) / 515);
      const m = mesh(new THREE.TorusGeometry((26 * d) / f, (11 * d) / f, 12, 28), link);
      m.position.copy(world(x, y, d));
      m.rotation.set(Math.PI / 2 - 0.45 * (i % 2), 0, (i % 2) * 0.9 + (x0 < 960 ? 0.1 : -0.1));
      scene.add(m);
      const m2 = mesh(new THREE.TorusGeometry((22 * d) / f, (9 * d) / f, 10, 24), ironDk);
      m2.position.copy(world(x + (x0 < 960 ? 36 : -36) * (1 - t), y + 6, d * 1.03));
      m2.rotation.set(0.3, 0.2, 0.6);
      scene.add(m2);
    }
  }
  // centre rail plate
  const plate = mat('metal', { a: '#cfc8bc', p: [0.3, 0, 0.3, 0], q: [1, 0.55, 0, 0] });
  const quadW = (pts, m) => {
    const g = new THREE.BufferGeometry();
    const v = pts.map(([x, y]) => world(x, y, (f * (H + 6)) / (y - hz)));
    g.setAttribute('position', new THREE.Float32BufferAttribute([v[0], v[1], v[2], v[0], v[2], v[3]].flatMap((p) => [p.x, p.y, p.z]), 3));
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(new Array(24).fill(0), 4));
    scene.add(mesh(g, m));
  };
  quadW([[915, 770], [1000, 770], [990, 600], [930, 600]], plate);
  const glint = mat('emissive', { a: '#e8ecee', p: [1.0] });
  for (const [x, y, w] of [[945, 603, 36], [962, 628, 22], [235, 600, 60], [1630, 600, 70], [295, 610, 40], [1690, 612, 34]]) {
    const d = (f * H) / (y + 8 - hz);
    const m = mesh(new THREE.BoxGeometry((w * d) / f, (7 * d) / f, (10 * d) / f), glint);
    m.position.copy(world(x, y, d));
    scene.add(m);
  }
  // hood
  const hoodM = mat('metal', { a: '#3a2f27', p: [0.55, 0, 0.8, 0], q: [1, 0.6, 0, 0] });
  const slab = (x0, y0, x1, y1, d, m, th = 40) => {
    const a = world(x0, y0, d), b = world(x1, y1, d);
    const bx = mesh(new THREE.BoxGeometry(b.x - a.x, a.y - b.y, th), m);
    bx.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, -d);
    scene.add(bx);
  };
  slab(-300, -300, 2220, 350, 1500, hoodM);
  slab(-300, 350, 955, 366, 1490, flat('#241810', 0.5, 0.5));
  slab(975, 356, 2220, 372, 1490, flat('#241810', 0.5, 0.5));
  slab(-300, 350, 2220, 600, 5200, flat('#050404', 0.9));
  slab(-300, 416, 2220, 424, 2600, flat('#3d2616', 0.5, 0.6), 10);

  const band = flameField({ x0: -80, y0: 296, x1: 2000, y1: 646, seed: 2.2, scale: 150, speed: 0.15, thresh: -0.08, stretch: 0.68, rise: 1.04, edge: 0.06, drift: 1.25, sharp: 0.72, intensity: 1.1, alpha: 0.75, colors: FIRE_HOT });
  const band2 = flameField({ x0: -80, y0: 380, x1: 2000, y1: 650, seed: 8.2, scale: 105, speed: 0.19, thresh: 0.1, stretch: 0.75, rise: 1.0, edge: 0.05, drift: 1.6, sharp: 0.65, intensity: 0.6, alpha: 0.2, colors: FIRE_HOT });
  const licks = flameField({ x0: -80, y0: 150, x1: 2000, y1: 520, seed: 5.5, scale: 150, speed: 0.19, thresh: 0.5, stretch: 2.1, rise: 1.2, edge: 0.05, drift: 0.7, sharp: 0.55, intensity: 0.75, alpha: 0.25, colors: FIRE_SOFT });
  const t1 = flameTongue({ seed: 3.3, scale: 150, speed: 0.17, soft: 0.8, intensity: 0.75, alpha: 0.5, colors: FIRE_SOFT });
  const t2 = flameTongue({ seed: 7.9, scale: 120, speed: 0.2, soft: 0.75, intensity: 0.7, alpha: 0.45, colors: FIRE_SOFT });
  const gl = glow({ x: 960, y: 520, rx: 1300, ry: 420, color: [0.22, 0.075, 0.018], intensity: 1, pow: 1.5 });
  const emb = sparks({ n: 40, seed: 3, box: [100, 400, 1900, 700], vel: [-4, -1], jitter: 3, size: [0.7, 1.8], life: 14 });
  const upper = glow({ x: 1000, y: 150, rx: 1250, ry: 330, color: [0.07, 0.012, 0.006], intensity: 1, pow: 1.1 });
  fx.add(gl, upper, licks, band, band2, t1, t2, emb);
  return { scene, fx, cam, band, band2, licks, t1, t2, gl, emb, world, f, hz, upper };
}

const IGN = [[191, 1760], [192, 1250], [193, 700], [194, 420], [195, 170], [196, -20], [197, -120]];
function renderA(f, E, g) {
  if (!A) A = buildA();
  const front = track(IGN, f);
  const on = track([[191, 0.45], [192, 0.85], [193, 1]], f);
  A.band.userData.setRect(front, 294, 2000, 658);
  A.band2.userData.setRect(front + 90, 336, 2000, 612);
  A.licks.userData.setRect(front + 40, 90, 2000, 480);
  A.upper.userData.u.uIntensity.value = track([[191, 0.1], [196, 0.7], [202, 0.85]], f);
  A.licks.userData.u.uIntensity.value = track([[192, 0], [196, 0.45], [199, 0.8], [202, 0.9]], f);
  A.band.userData.u.uIntensity.value = 1.12 * on;
  const tI = track([[194, 0], [196, 0.7], [198, 0.85], [202, 0.8]], f);
  A.t1.userData.setSpine([[1700, 640, 70], [1610, 480, 150], [1560, 230, 190], [1620, -60, 130]], 40, f);
  A.t2.userData.setSpine([[130, 560, 40], [90, 400, 90], [110, 200, 80], [60, 40, 20]], 34, f);
  A.t1.userData.u.uIntensity.value = tI * 0.8; A.t1.userData.u.uAlpha.value = tI * 0.45;
  A.t2.userData.u.uIntensity.value = track([[197, 0], [199, 0.7]], f);
  A.gl.userData.u.uIntensity.value = track([[191, 0.15], [193, 0.5], [196, 1]], f);
  A.emb.userData.update(f);
  setTime(A.fx, f);
  const lit = track([[191, 0.06], [192, 0.25], [193, 0.55], [196, 1]], f);
  const pts = [];
  for (const [x, y] of [[420, 520], [960, 520], [1500, 520]]) {
    const p = A.world(x, y, 1700);
    const k = x > front ? lit : lit * 0.15;
    pts.push({ pos: [p.x, p.y, p.z], color: [1.5 * k, 0.55 * k, 0.16 * k], radius: 520 });
  }
  const view = camXform('ignite', f);
  const c = E.render3D({
    scene: A.scene, camera: A.cam, samples: 24, frame: f, view, clear: [0.0025, 0.002, 0.002],
    dof: { aperture: 5, focus: 1900 },
    lights: { key: { dir: [-0.2, 0.75, -0.3], color: [0.16 + lit * 0.3, 0.14 + lit * 0.13, 0.13 + lit * 0.05], soft: 0.3 }, sky: { color: [0.02, 0.02, 0.025], horizon: [0.03, 0.025, 0.02], axis: [0, 1, 0.2] }, amb: { top: [0.005, 0.005, 0.006], bot: [0.004, 0.003, 0.002] }, points: pts },
    env: { top: [0.1 + lit * 0.2, 0.1 + lit * 0.08, 0.1], hor: [0.05 + lit * 0.18, 0.04 + lit * 0.06, 0.03], bot: [0.02, 0.015, 0.012], boxes: [{ dir: [0, 0.35, -0.94], w: 1.2, h: 0.12, color: [2.2 * lit + 0.1, 0.9 * lit + 0.1, 0.3 * lit + 0.12] }] },
    shadow: { center: [0, -250, -2200], radius: 2600, pcf: 2, skyPcf: 3 },
    grade: { exposure: 1.0, contrast: 1.06, sat: 1.0, grain: 0.02, bloom: 0.09, bloomThreshold: 0.8, vig: [0.2, 0.6, 1.3], shoulder: 0.74 },
    fx: A.fx, fxCamera: fxCameraFor(view),
  });
  g.drawImage(c, 0, 0);
}

// ---------------- (b) macro side view ----------------
function buildB() {
  const scene = new THREE.Scene(), fx = new THREE.Scene();
  const cam = pxCamera(D);
  const pm = mat('patty', { a: '#381509', b: '#5c2710', c: '#8a4520', d: '#d9b394', p: [0.35, 260, 1.5, 1.2] });
  const main = shapedSlab(D, {
    top: [[-420, 600], [-150, 520], [150, 512], [420, 535], [700, 548], [900, 520], [1080, 500], [1300, 522], [1520, 528], [1640, 515], [1730, 545], [1795, 650]],
    bot: [[-420, 760], [-150, 905], [300, 925], [800, 915], [1200, 905], [1550, 895], [1700, 865], [1795, 700]],
    depth: 560, z: -90, profile: 'round', nTheta: 640, per: 10, mat: pm, bumps: pattyBumps(9, 1.5), wobble: 0.01, seed: 9, texScale: 1.5,
  });
  scene.add(main);
  const back = shapedSlab(D, { top: [[1380, 560], [1560, 470], [1800, 480], [2100, 520]], bot: [[1380, 700], [1600, 790], [2100, 780]], depth: 300, z: -1000, profile: 'round', mat: pm, bumps: pattyBumps(4, 1.2), seed: 4, texScale: 1.6 });
  scene.add(back);
  const back2 = shapedSlab(D, { top: [[-300, 520], [0, 470], [300, 490], [520, 540]], bot: [[-300, 700], [520, 690]], depth: 220, z: -1300, profile: 'round', mat: pm, bumps: pattyBumps(6, 1.0), seed: 6, texScale: 1.8 });
  scene.add(back2);
  // sizzling fat beads on top and flecks of rendered fat on the face
  const fat = mat('gloss', { a: '#b07a4e', p: [0.05, 0, 0.9, 0], q: [0.3, 0.05, 0, 0] });
  const speck = mat('gloss', { a: '#e0cdb8', p: [0.2, 0, 0.6, 0], q: [0.1, 0.05, 0, 0] });
  const r = rng(31);
  for (let i = 0; i < 150; i++) {
    const x = r() * 1660 + 20, y = 522 + r() * 34 + (x > 950 && x < 1180 ? -22 : 0);
    const zz = 40 + r() * 360;
    const rad = 4 + r() * r() * (x > 1150 ? 26 : 13);
    const m = blob(rad, rad * (0.45 + r() * 0.3), rad, (i % 9) + 90, fat, 0.1);
    m.position.copy(sp(D, x, y + 8, zz - 90));
    scene.add(m);
  }
  for (const [x, y, rad, zz] of [[1170, 792, 20, 475], [1553, 770, 34, 440], [1418, 770, 20, 465], [295, 660, 24, 470], [420, 700, 14, 470], [1290, 725, 14, 478], [1100, 868, 10, 470], [1700, 575, 12, 380], [90, 640, 18, 465], [640, 745, 9, 482], [900, 795, 12, 480]]) {
    const m = blob(rad * 0.85, rad, rad * 0.5, rad, speck, 0.25);
    m.position.copy(sp(D, x, y, zz - 90));
    scene.add(m);
  }
  // wet steel sheet underneath
  const steel = mat('metal', { a: '#8f867c', p: [0.2, 0, 0.9, 0], q: [1, 0.85, 0, 0] });
  const floor = mesh(new THREE.PlaneGeometry(5200, 2600), steel);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = sp(D, 960, 912, 0).y;
  floor.position.z = -300;
  scene.add(floor);
  const bead = mat('emissive', { a: '#b9c4cc', p: [0.9] });
  for (let i = 0; i < 60; i++) {
    const x = 380 + r() * 1560, y = 952 + r() * 60;
    const m = mesh(new THREE.SphereGeometry(3 + r() * r() * 12, 12, 8), bead);
    m.position.copy(sp(D, x, y, 520 + r() * 520));
    m.scale.y = 0.55;
    scene.add(m);
  }
  const lone = mesh(new THREE.SphereGeometry(14, 16, 12), bead);
  lone.position.copy(sp(D, 1172, 790, 520));
  scene.add(lone);

  const sheet = [
    flameTongue({ seed: 1.2, scale: 210, speed: 0.17, soft: 0.85, intensity: 1, alpha: 0.5, colors: [[0.3, 0.09, 0.025], [0.62, 0.24, 0.07], [0.95, 0.5, 0.2], [1.2, 0.9, 0.55]] }),
    flameTongue({ seed: 6.1, scale: 170, speed: 0.2, soft: 0.8, intensity: 1, alpha: 0.5, colors: [[0.3, 0.09, 0.025], [0.62, 0.24, 0.07], [0.95, 0.5, 0.2], [1.2, 0.9, 0.55]] }),
    flameTongue({ seed: 9.4, scale: 190, speed: 0.18, soft: 0.85, intensity: 1, alpha: 0.5, colors: [[0.3, 0.09, 0.025], [0.62, 0.24, 0.07], [0.95, 0.5, 0.2], [1.2, 0.9, 0.55]] }),
  ];
  const wash = flameField({ x0: -100, y0: -150, x1: 2020, y1: 1080, seed: 4.4, scale: 330, speed: 0.12, thresh: 0.2, stretch: 1.9, rise: 1.45, edge: 0.04, drift: -0.2, sharp: 0.9, intensity: 0.8, alpha: 0.5, colors: [[0.32, 0.11, 0.035], [0.55, 0.22, 0.08], [0.8, 0.43, 0.2], [1.1, 0.85, 0.58]] });
  const small = flameField({ x0: 480, y0: 250, x1: 900, y1: 530, seed: 6.7, scale: 80, speed: 0.12, thresh: 0.45, stretch: 2.2, rise: 1.0, edge: 0.3, sharp: 0.5, intensity: 0.4, alpha: 0.1, occ: 1, colors: FIRE_SOFT });
  const bokeh = glow({ x: 1260, y: 150, rx: 470, ry: 170, color: [0.17, 0.14, 0.12], intensity: 1, pow: 1.6, occ: 1 });
  const bokeh2 = glow({ x: 300, y: 330, rx: 90, ry: 220, color: [0.045, 0.045, 0.05], intensity: 1, pow: 1.4, occ: 1 });
  const steam = smoke({ x: 1000, y: 300, rx: 800, ry: 300, seed: 8, scale: 150, speed: 0.06, color: [0.2, 0.17, 0.15], alpha: 0.14 });
  fx.add(bokeh, bokeh2, small, steam, wash, ...sheet);
  return { scene, fx, cam, sheet, wash, steam };
}

const SPINES = [
  [[[420, 1100, 60], [520, 780, 120], [760, 420, 160], [700, -60, 90]], [[1750, 900, 80], [1560, 560, 200], [1300, 250, 220], [1380, -100, 140]], [[-80, 640, 90], [180, 380, 150], [120, 120, 120], [260, -120, 70]]],
];
function renderB(f, E, g) {
  if (!B) B = buildB();
  const fire = track([[206, 0], [207, 0.22], [208, 0.42], [209, 0.68], [210, 0.85], [211, 1.0], [212, 1.0], [213, 0.92], [214, 0.85], [215, 0.72], [216, 0.62]], f);
  const drift = (f - 207) * 34;
  B.sheet.forEach((m, i) => {
    m.userData.setSpine(SPINES[0][i].map(([x, y, w]) => [x + drift * (i === 1 ? 1.2 : 0.7), y, w * (0.8 + fire * 0.5)]), 40, f);
    m.userData.u.uIntensity.value = fire * (f >= 213 ? 0.65 : 1.05);
    m.userData.u.uAlpha.value = fire * 0.55;
    m.visible = fire > 0.01;
  });
  B.wash.userData.u.uIntensity.value = 0.82 * fire;
  B.wash.userData.u.uAlpha.value = 0.55 * fire;
  B.wash.visible = fire > 0.01;
  setTime(B.fx, f);
  const view = camXform('patside', f);
  const c = E.render3D({
    scene: B.scene, camera: B.cam, samples: 40, frame: f, view, clear: [0.022, 0.018, 0.015],
    dof: { aperture: 120, focus: D - 235 },
    lights: {
      key: { dir: [0.18, 0.86, -0.28], color: [1.9, 1.62, 1.35], soft: 0.14 },
      sky: { color: [0.3, 0.26, 0.23], horizon: [0.08, 0.06, 0.045], axis: [0, 1, 0.12] },
      amb: { top: [0.02, 0.018, 0.016], bot: [0.05, 0.03, 0.015] },
      fill: { dir: [-0.3, 0.1, 1], color: [0.075, 0.055, 0.04] },
      points: [{ pos: [300, 100, 500], color: [fire * 2.2, fire * 0.85, fire * 0.26], radius: 700 }, { pos: [-800, 300, -500], color: [0.6, 0.45, 0.35], radius: 500 }],
    },
    env: { top: [0.55, 0.5, 0.46], hor: [0.1, 0.085, 0.07], bot: [0.05, 0.03, 0.018], boxes: [{ dir: [0.1, 0.72, -0.68], w: 0.75, h: 0.24, color: [4.0, 3.6, 3.2] }, { dir: [0.75, 0.35, 0.56], w: 0.12, h: 0.3, color: [1.3, 1.1, 0.95] }] },
    shadow: { center: [0, -100, -100], radius: 1300, pcf: 2, skyPcf: 3 },
    grade: { exposure: 1.0, contrast: 1.04, sat: 0.97, grain: 0.018, bloom: 0.07, bloomThreshold: 0.85, vig: [0.14, 0.65, 1.3], shoulder: 0.76 },
    fx: B.fx, fxCamera: fxCameraFor(view),
  });
  g.drawImage(c, 0, 0);
}

// ---------------- (c) spatula ----------------
const TOPF = [[22, 470], [58, 380], [180, 300], [300, 240], [420, 205], [600, 186], [820, 180], [1000, 190], [1200, 214], [1400, 260], [1545, 312], [1630, 384], [1652, 446], [1604, 545], [1505, 642], [1355, 722], [1155, 790], [905, 832], [655, 826], [425, 782], [225, 702], [82, 622], [14, 545]];
function buildC() {
  const scene = new THREE.Scene(), fx = new THREE.Scene();
  const cam = pxCamera(D);
  const lift = new THREE.Group();
  const top = mat('pattyTop', { a: '#432a1f', b: '#62402e', c: '#835a44', d: '#b8957c', p: [128, 40, 9, 1.2], q: [2.4, 0.1, 0, 0] });
  lift.add(pattyFromOutline(TOPF, { h: 52, z: 40, mat: top, seed: 17, lumps: 1.05 }));
  const side = mat('patty', { a: '#2a0f06', b: '#46190a', c: '#6a2c12', d: '#b88258', p: [0, 0, 0, 1.25] });
  lift.add(screenTube(D, [[30, 540, 10, 40], [110, 660, 20, 64], [240, 755, 30, 74], [450, 850, 40, 70], [700, 878, 40, 62], [950, 870, 40, 56], [1150, 830, 36, 52], [1355, 752, 28, 50], [1505, 662, 20, 48], [1608, 560, 10, 46], [1648, 462, 0, 30]], { mat: side, bumps: pattyBumps(21, 1.3), n: 300, ns: 60, seed: 21 }));
  scene.add(lift);
  const spat = mat('metal', { a: '#c9c3bb', p: [0.36, 0, 0.2, 0], q: [1, 0.55, 0, 0] });
  const sh = new THREE.Shape();
  const P = [[1325, 852], [1930, 826], [1930, 416], [1560, 424], [1500, 560]].map(([x, y]) => sp(D, x, y, -40));
  sh.moveTo(P[0].x, P[0].y); P.slice(1).forEach((p) => sh.lineTo(p.x, p.y));
  const sg = new THREE.ExtrudeGeometry(sh, { depth: 10, bevelEnabled: true, bevelSize: 3, bevelThickness: 3, bevelSegments: 2 });
  const sm = mesh(sg, spat); sm.position.z = -48; sm.rotation.x = -0.06; lift.add(sm);
  bar(lift, 1360, 760, 1930, 770, 4, -30, flat('#d8d2c8', 0.3, 0.8));
  const pm2 = mat('pattyTop', { a: '#33150a', b: '#56240f', c: '#7a3c1c', d: '#b08060', p: [100, 20, 16, 1.2], q: [1.2, 0.2, 0, 0] });
  scene.add(pattyFromOutline([[1415, -90], [1700, -150], [2010, -80], [2030, 170], [1880, 262], [1680, 238], [1520, 150], [1430, 50]], { h: 60, z: -250, mat: pm2, seed: 27, lumps: 0.9 }));
  const iron = mat('iron', { a: '#131110', b: '#3a1204', p: [0.55] });
  const bars = [[40, 190, 29], [118, 288, 24], [205, 392, 26], [300, 498, 27], [405, 600, 27], [545, 735, 27], [690, 885, 29], [805, 1000, 38], [945, 1135, 42], [1075, 1265, 44]];
  bars.forEach(([y0, y1, rad], i) => bar(scene, -140, y0 - 14, 2060, y1 + 14, rad, i < 5 ? -230 : -150, iron));
  bar(scene, -40, 1165, 2000, 1150, 40, 100, iron);
  const deep = [[0.05, 0.01, 0.002], [0.25, 0.065, 0.012], [0.75, 0.26, 0.055], [1.25, 0.75, 0.32]];
  const under = [
    flameField({ x0: -120, y0: 720, x1: 1300, y1: 1180, seed: 3.7, scale: 110, speed: 0.14, thresh: 0.16, stretch: 0.75, rise: 1.4, edge: 0.1, drift: -0.5, sharp: 0.55, intensity: 1.15, alpha: 0.2, occ: 1, colors: deep }),
    flameField({ x0: 900, y0: 850, x1: 2040, y1: 1180, seed: 5.9, scale: 100, speed: 0.13, thresh: 0.42, stretch: 0.8, rise: 1.3, edge: 0.1, drift: -0.4, sharp: 0.5, intensity: 0.75, alpha: 0.15, occ: 1, colors: deep }),
    flameField({ x0: 80, y0: -120, x1: 1200, y1: 420, seed: 8.4, scale: 120, speed: 0.15, thresh: 0.42, stretch: 2.0, rise: 1.25, edge: 0.14, drift: 0.2, sharp: 0.7, intensity: 0.62, alpha: 0.15, occ: 1, colors: deep }),
  ];
  const lt = flameTongue({ seed: 2.6, scale: 100, speed: 0.2, soft: 0.8, intensity: 0.75, alpha: 0.35, colors: deep });
  const lt2 = flameTongue({ seed: 5.2, scale: 90, speed: 0.22, soft: 0.75, intensity: 0.7, alpha: 0.3, colors: deep });
  const emb = sparks({ n: 90, seed: 15, box: [100, 650, 1700, 1150], vel: [2.2, -8], jitter: 4, size: [0.8, 2.4], life: 14 });
  fx.add(...under, lt, lt2, emb);
  return { scene, fx, cam, lift, lt, lt2, emb, under };
}

function renderC(f, E, g) {
  if (!C3) C3 = buildC();
  const view = camXform('spat', f);
  const lw = track([[217, 0], [220, 0], [221, 0.5], [223, 1], [224, 0.55], [226, 0.6], [227, 1], [232, 0.9]], f);
  C3.lt.userData.setSpine([[60, 420, 60], [70, 270, 95], [20, 150, 70], [70, -10, 6]], 34, f);
  C3.lt2.userData.setSpine([[260, 380, 40], [300, 240, 70], [250, 90, 48], [300, 0, 5]], 30, f);
  C3.lt.userData.u.uIntensity.value = lw * 0.95; C3.lt.userData.u.uAlpha.value = lw * 0.4;
  C3.lt2.userData.u.uIntensity.value = lw * 0.8; C3.lt2.userData.u.uAlpha.value = lw * 0.3;
  C3.emb.userData.u.uIntensity.value = track([[217, 0.35], [224, 0.5], [227, 1]], f);
  C3.emb.userData.update(f);
  // the spatula slides in under the patty
  const slide = track([[221, 420], [222, 250], [223, 40], [224, 0]], f);
  C3.lift.children.forEach((m, i) => { if (i >= 2) m.visible = f >= 222; });
  C3.lift.children[2].position.x = slide;
  C3.lift.children[3].position.x = C3.lift.children[3].userData.x0 ?? (C3.lift.children[3].userData.x0 = C3.lift.children[3].position.x);
  C3.lift.children[3].position.x += slide;
  setTime(C3.fx, f);
  const flick = 1 + 0.1 * Math.sin(f * 2.3) + 0.06 * Math.sin(f * 4.1);
  const c = E.render3D({
    scene: C3.scene, camera: C3.cam, samples: 28, frame: f, view, clear: [0.004, 0.002, 0.0015],
    dof: { aperture: 62, focus: D - 70 },
    lights: {
      key: { dir: [0.24, 0.8, 0.24], color: [1.4, 1.1, 0.86], soft: 0.16 },
      sky: { color: [0.14, 0.12, 0.11], horizon: [0.1, 0.06, 0.04], axis: [0.1, 0.7, 0.7] },
      amb: { top: [0.015, 0.012, 0.01], bot: [0.09, 0.032, 0.008] },
      points: [{ pos: [-650, -520, -60], color: [1.6 * flick, 0.55 * flick, 0.13], radius: 430 }, { pos: [500, -620, 40], color: [0.8 * flick, 0.27, 0.06], radius: 380 }, { pos: [-900, 400, -300], color: [0.6, 0.24, 0.07], radius: 360 }],
    },
    env: { top: [0.34, 0.27, 0.22], hor: [0.07, 0.045, 0.03], bot: [0.2, 0.065, 0.015], boxes: [{ dir: [0.12, 0.82, -0.56], w: 0.8, h: 0.22, color: [3.4, 2.9, 2.45] }, { dir: [0.7, 0.4, 0.59], w: 0.18, h: 0.42, color: [1.5, 1.35, 1.2] }] },
    shadow: { center: [0, -50, -100], radius: 1250, pcf: 2, skyPcf: 3 },
    grade: { exposure: 1.0, contrast: 1.08, sat: 1.0, grain: 0.02, bloom: 0.06, bloomThreshold: 0.85, vig: [0.2, 0.55, 1.25], shoulder: 0.76 },
    fx: C3.fx, fxCamera: fxCameraFor(view),
  });
  g.drawImage(c, 0, 0);
}

export default {
  id: 'grill',
  render(f, E, g) {
    if (f <= 202) renderA(f, E, g);
    else if (f <= 216) renderB(f, E, g);
    else renderC(f, E, g);
    wipeAcross(g, f);
  },
};
export { quad, rbox };
