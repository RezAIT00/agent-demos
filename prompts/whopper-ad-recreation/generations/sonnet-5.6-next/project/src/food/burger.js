// Parametric flame-grilled burger. Units: bun radius ~500, y = 0 at the bottom of the heel, +z toward camera.
import * as THREE from 'three';
import { crownGeo, sesameGeo, sesameTransforms, heelGeo, pattyGeo, discGeo, ringGeo, leafGeo, cheeseGeo, ribbon, blobGeo, warp } from '../core/geo.js';
import { foodMats } from './materials.js';
import { rng, noise3 } from '../core/util.js';

const gcache = new Map();
const cached = (key, fn) => { if (!gcache.has(key)) gcache.set(key, fn()); return gcache.get(key); };

export function mesh(geo, material, { pos, rot, scale, name } = {}) {
  const m = new THREE.Mesh(geo, material);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale !== undefined) Array.isArray(scale) ? m.scale.set(...scale) : m.scale.setScalar(scale);
  if (name) m.name = name;
  m.frustumCulled = false;
  return m;
}

export function crown({ R = 485, H = 265, seed = 1, seeds = 230, mats = foodMats(), seedSize = 1, flat = 0.76, skirt = 0.1 } = {}) {
  const g = new THREE.Group();
  const geo = cached(`crown${R}-${H}-${seed}-${flat}-${skirt}`, () => crownGeo(R, H, seed, { flat, skirt }));
  g.add(mesh(geo, mats.bunTop, { name: 'crownBun' }));
  const T = cached(`seeds${R}-${H}-${seed}-${seeds}-${seedSize}`, () => sesameTransforms(geo, seeds, seed + 100, { size: seedSize, minH: 0.18 }));
  const inst = new THREE.InstancedMesh(cached('sesame', sesameGeo), mats.sesame, T.length);
  T.forEach((m, i) => inst.setMatrixAt(i, m));
  inst.frustumCulled = false;
  g.add(inst);
  return g;
}

export function heel({ R = 490, H = 140, seed = 2, mats = foodMats() } = {}) {
  return mesh(cached(`heel${R}-${H}-${seed}`, () => heelGeo(R, H, seed)), mats.bunHeel);
}

export function patty({ R = 505, T = 112, seed = 3, mats = foodMats(), mat: m, lump = 1 } = {}) {
  return mesh(cached(`patty${R}-${T}-${seed}-${lump}`, () => pattyGeo(R, T, seed, { lump })), m || mats.patty);
}

export function pickleSlice({ R = 150, T = 28, seed = 4, mats = foodMats() } = {}) {
  return mesh(cached(`pickle${R}-${T}-${seed}`, () => discGeo(R, T, seed, { crinkle: 9, crinkleW: 52, edgeN: 22, edgeWave: 0.045, wobble: 3, sx: 1.05 })), mats.pickle);
}

export function tomatoSlice({ R = 295, T = 64, seed = 5, mats = foodMats() } = {}) {
  const geo = cached(`tom${R}-${T}-${seed}`, () => {
    const g = discGeo(R, T, seed, { e: T * 0.36, wobble: 2 });
    const a = g.attributes.aData, n = g.attributes.normal;
    for (let i = 0; i < a.count; i++) a.setX(i, Math.abs(n.getY(i)) > 0.86 ? 1 : 0);
    return g;
  });
  return mesh(geo, mats.tomato);
}

export function onionRing({ R = 280, wall = 56, T = 36, seed = 6, mats = foodMats(), sx = 1, sz = 1, arc = 1, wob = 1 } = {}) {
  return mesh(cached(`ring${R}-${wall}-${T}-${seed}-${sx}-${sz}-${arc}-${wob}`, () => ringGeo(R, wall, T, seed, { sx, sz, arc, wob })), mats.onion);
}

export function lettuceRing({ n = 11, R = 505, y = 0, seed = 7, mats = foodMats(), frill = 46, len = 330, width = 380, lift = 46, droop = 78, dark = 0.25, angles = null } = {}) {
  const g = new THREE.Group();
  const r = rng(seed * 101);
  for (let k = 0; k < n; k++) {
    const a = angles ? angles[k % angles.length] : (k / n) * Math.PI * 2 + (r() - 0.5) * 0.35;
    const L = len * (0.86 + 0.28 * r()), Wd = width * (0.85 + 0.3 * r());
    const s = seed * 50 + k;
    const geo = cached(`leaf${L.toFixed(0)}-${Wd.toFixed(0)}-${s}-${frill}-${lift}-${droop}`, () =>
      leafGeo({ len: L, width: Wd, lift: lift * (0.7 + 0.6 * ((s * 0.37) % 1)), droop: droop * (0.7 + 0.6 * ((s * 0.71) % 1)), frill, nf: 2.3 + ((s * 0.53) % 1) * 1.6, seed: s }));
    const m = mesh(geo, r() < dark ? mats.lettuceDark : mats.lettuce);
    const base = R - L * 0.86 + (r() - 0.5) * 50;
    m.position.set(Math.cos(a) * base, y + (r() - 0.5) * 34, Math.sin(a) * base);
    m.rotation.set((r() - 0.5) * 0.28, -a, (r() - 0.5) * 0.14);
    g.add(m);
  }
  return g;
}

export function sauceRibbon(points, { w = 30, t = 16, seed = 8, mat: m, mats = foodMats(), vary = 0.45, noiseAmp = 5 } = {}) {
  const key = 'rib' + JSON.stringify([points, w, t, seed, vary, noiseAmp]);
  const geo = cached(key, () => ribbon(points,
    (u) => w * (1 + vary * noise3(u * 7 + seed, 0.3, seed)),
    (u) => t * (1 + vary * noise3(u * 9, seed, 0.7)), { n: 120, ns: 22, noiseAmp, seed }));
  return mesh(geo, m || mats.ketchup);
}

export function blob(rx, ry, rz, seed, material, amp = 0.14) {
  return mesh(cached(`blob${rx}-${ry}-${rz}-${seed}-${amp}`, () => blobGeo(rx, ry, rz, seed, amp, 1.7, 30)), material);
}

export function cheese({ half = 400, T = 15, Rp = 480, seed = 9, mats = foodMats(), drop = 1.1, maxDrop = 85, rot = Math.PI / 4 } = {}) {
  const m = mesh(cached(`cheese${half}-${T}-${Rp}-${seed}-${drop}-${maxDrop}`, () => cheeseGeo(half, T, Rp, { drop, maxDrop, seed })), mats.cheese);
  m.rotation.y = rot;
  return m;
}

export function baconStrip(points, { w = 70, t = 9, seed = 10, mats = foodMats(), amp = 24, freq = 5.5 } = {}) {
  const key = 'bacon' + JSON.stringify([points, w, t, seed, amp, freq]);
  const geo = cached(key, () => ribbon(points,
    (u) => w * (1 + 0.16 * noise3(u * 6 + seed, 1.3, seed) + 0.07 * noise3(u * 21, seed, 2)),
    () => t, { n: 200, ns: 40, sq: 0.7, wave: (u, s) => amp * Math.sin(u * Math.PI * 2 * freq + seed + s * 1.3 + noise3(u * 3, seed, 0) * 2) + 7 * Math.sin(s * 5 + u * 17 + seed), noiseAmp: 6, seed }));
  return mesh(geo, mats.bacon);
}

// Full stack. kind: 'whopper' | 'junior' | 'double' | 'triple' | 'doubleCheese' | 'bacon'
export function buildBurger({ kind = 'whopper', seed = 1, mats = foodMats(), seeds = 120, rotY = 0 } = {}) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const r = rng(seed * 977 + 3);
  const add = (o) => { inner.add(o); return o; };
  add(heel({ seed: seed + 1, mats, H: 168 }));
  let y = 160;
  const patties = kind === 'double' || kind === 'doubleCheese' || kind === 'bacon' ? 2 : kind === 'triple' ? 3 : 1;
  const hasCheese = kind === 'doubleCheese' || kind === 'bacon';
  for (let i = 0; i < patties; i++) {
    const p = add(patty({ seed: seed + 11 * i + 2, mats, T: 106 }));
    p.position.set((r() - 0.5) * 30, y + 48, (r() - 0.5) * 24);
    p.rotation.y = (r() - 0.5) * 0.5;
    y += 100;
    if (hasCheese) {
      const c = add(cheese({ seed: seed + i, mats, rot: Math.PI / 4 + (r() - 0.5) * 0.4 + i * 0.25 }));
      c.position.set((r() - 0.5) * 40, y + 6, (r() - 0.5) * 40);
      y += 12;
    }
  }
  if (kind === 'bacon') {
    for (let k = 0; k < 4; k++) {
      const z = -300 + k * 200 + (r() - 0.5) * 60;
      const b = add(baconStrip([[-560, 0, z + (r() - 0.5) * 80], [-200, 22, z + (r() - 0.5) * 90], [180, 14, z + (r() - 0.5) * 90], [560, -6, z + (r() - 0.5) * 80]], { seed: seed * 3 + k, mats, w: 66, amp: 20 }));
      b.position.y = y + 16;
    }
    y += 40;
  }
  // pickles (crinkle cut), poking out at the front
  const pa = [Math.PI / 2 - 0.8, Math.PI / 2 + 0.04, Math.PI / 2 + 0.88, -Math.PI / 2 + 0.3, 0.02];
  pa.forEach((a, i) => {
    const rad = 378 + r() * 30;
    const p = add(pickleSlice({ seed: seed * 7 + i, mats, R: 150 + (i % 3) * 9, T: 40 }));
    p.position.set(Math.cos(a) * rad, y + 28 + (r() - 0.5) * 12, Math.sin(a) * rad);
    p.rotation.set(Math.sin(a) * 0.12 + (r() - 0.5) * 0.08, (r() - 0.5) * 0.7, -Math.cos(a) * 0.12);
  });
  // ketchup under the onions, spilling over the pickles
  [[-470, 250], [-90, 405], [210, 300]].forEach(([x0, z0], i) => {
    const pts = [];
    for (let k = 0; k < 5; k++) pts.push([x0 + k * 70 + (r() - 0.5) * 50, y + 48 + Math.sin(k * 1.7 + i) * 9, z0 + Math.sin(k * 1.9 + i * 2) * 75]);
    add(sauceRibbon(pts, { w: 34, t: 18, seed: seed + i * 3, mats }));
  });
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (r() - 0.5) * 2.4;
    const d = add(blob(36 + r() * 34, 15 + r() * 9, 26, seed + i, mats.ketchup, 0.24));
    const rad = 478 + r() * 26;
    d.position.set(Math.cos(a) * rad, y + 38 - r() * 20, Math.sin(a) * rad);
    d.rotation.y = -a + Math.PI / 2;
  }
  // onion slices: separate rings whose front arcs read as white crescents
  [[-258, 296, 232], [238, 268, 256], [40, -170, 300], [330, 40, 205], [-60, 150, 190]].forEach(([x, z, R], i) => {
    const o = add(onionRing({ R, wall: 66 - i * 4, T: 52, seed: seed * 5 + i, mats, sz: 0.94 }));
    o.position.set(x + (r() - 0.5) * 36, y + 82 + (i % 2) * 16 - (i === 4 ? 8 : 0), z + (r() - 0.5) * 24);
    o.rotation.set((r() - 0.5) * 0.08 + 0.04, r() * 6.28, (i % 2 ? -1 : 1) * (0.04 + r() * 0.05));
  });
  // tomato slices
  [[-212, 150], [212, 128], [10, -180]].forEach(([x, z], i) => {
    const t = add(tomatoSlice({ seed: seed * 9 + i, mats, R: 305 - i * 8, T: 66 }));
    t.position.set(x + (r() - 0.5) * 30, y + 130 + i * 8, z + (r() - 0.5) * 24);
    t.rotation.set((r() - 0.5) * 0.06 + 0.02, r() * 6.28, (i === 0 ? 0.045 : -0.045) + (r() - 0.5) * 0.04);
  });
  // lettuce
  add(lettuceRing({ n: 9, R: 505, y: y + 198, seed: seed * 3 + 1, mats, len: 290, width: 420, frill: 27, lift: 30, droop: 62 }));
  add(lettuceRing({ n: 6, R: 446, y: y + 214, seed: seed * 3 + 2, mats, frill: 22, len: 280, width: 380, lift: 24, droop: 40 }));
  // mayo
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4;
    const m = add(blob(112 + r() * 40, 24, 72, seed * 2 + i, mats.mayo, 0.2));
    m.position.set(Math.cos(a) * 392, y + 222 + r() * 10, Math.sin(a) * 392);
    m.rotation.y = -a + Math.PI / 2;
  }
  const cr = add(crown({ seed: seed + 40, seeds, mats, H: 262, seedSize: 1.06 }));
  cr.position.set((r() - 0.5) * 20, y + 214, (r() - 0.5) * 20);
  cr.rotation.set((r() - 0.5) * 0.05, r() * 6.28, (r() - 0.5) * 0.05);
  inner.rotation.y = rotY;
  g.userData.height = y + 214 + 262;
  g.userData.crown = cr;
  g.userData.inner = inner;
  return g;
}
