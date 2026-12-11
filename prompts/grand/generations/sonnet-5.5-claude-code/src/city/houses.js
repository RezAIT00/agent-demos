// Twelve house types, each built three ways (close: real window reveals, shutters, sills, flower
// boxes; middle: flat panes; far: walls, roof and a few lit panes). Local frame: front is +z,
// base at y = 0. Colours of walls, roof, woodwork and door are per instance.
import { builder, mat } from './util.js';

export const FLOOR_H = 3.1;

export const TYPES = [
  { name: 'cottage', w: 6.2, d: 5.4, floors: 1, roof: 'gable', rh: 2.4, shutters: true, flowers: 0.6, chimney: 1 },
  { name: 'townhouse', w: 5.8, d: 6.0, floors: 2, roof: 'gable', rh: 2.8, shutters: true, flowers: 0.3, chimney: 1, dormer: true },
  { name: 'narrow', w: 4.8, d: 5.6, floors: 3, roof: 'gable', rh: 3.3, flowers: 0.6, chimney: 1, canopy: true },
  { name: 'shop', w: 8.4, d: 6.0, floors: 2, roof: 'hip', rh: 2.3, awning: 'a0', flowers: 0.4, chimney: 2 },
  { name: 'terrace', w: 7.0, d: 6.0, floors: 2, roof: 'flat', rh: 0.6, flowers: 0.7, shutters: true },
  { name: 'balcony', w: 6.4, d: 5.8, floors: 3, roof: 'hip', rh: 2.5, shutters: true, balcony: true, chimney: 1 },
  { name: 'tower', w: 4.2, d: 4.2, floors: 5, roof: 'pyramid', rh: 3.8, flowers: 0.2, canopy: true },
  { name: 'wing', w: 7.6, d: 5.0, floors: 2, roof: 'gable', rh: 2.4, wing: true, chimney: 1, flowers: 0.3 },
  { name: 'bakery', w: 7.2, d: 6.4, floors: 1, roof: 'gable', rh: 3.8, awning: 'a2', chimney: 2, dormer: true },
  // the larger things a town is found by: long halls, bell towers and domed rooms
  { name: 'hall', w: 13.0, d: 7.6, floors: 2, roof: 'hip', rh: 3.6, chimney: 2, flowers: 0.2 },
  { name: 'campanile', w: 4.4, d: 4.4, floors: 6, roof: 'pyramid', rh: 6.2, canopy: true },
  { name: 'rotunda', w: 7.6, d: 7.6, floors: 2, roof: 'dome', rh: 4.4, flowers: 0.2 },
];

export function typeHeight(t) {
  const H = t.floors * FLOOR_H;
  return H + t.rh + (t.chimney ? 1.2 : t.roof === 'flat' ? 1.8 : 0.6);
}

function rnd(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The four faces of a box: a frame with u to the right, y up, d out of the wall. */
function faces(THREE, w, d, ox = 0, oz = 0) {
  const f = (px, pz, ry, width) => ({ m: mat(THREE, ox + px, 0, oz + pz, ry), width });
  return [f(0, d / 2, 0, w), f(w / 2, 0, Math.PI / 2, d), f(0, -d / 2, Math.PI, w), f(-w / 2, 0, -Math.PI / 2, d)];
}

/** Wall rectangle with rectangular holes. */
function wallWithHoles(b, key, width, y0, y1, holes) {
  const ys = [y0, y1];
  for (const h of holes) ys.push(Math.max(y0, h.y0), Math.min(y1, h.y1));
  ys.sort((a, c) => a - c);
  const q = (u0, u1, a, c) => {
    if (u1 - u0 < 0.02) return;
    b.quad(key, [u0, a, 0], [u1, a, 0], [u1, c, 0], [u0, c, 0], [[u0, a], [u1, a], [u1, c], [u0, c]]);
  };
  for (let i = 0; i + 1 < ys.length; i++) {
    const a = ys[i];
    const c = ys[i + 1];
    if (c - a < 1e-3) continue;
    const mid = (a + c) / 2;
    const cut = holes.filter((h) => h.y0 < mid && h.y1 > mid).sort((p, r) => p.u - r.u);
    let u = -width / 2;
    for (const h of cut) {
      q(u, h.u - h.w / 2, a, c);
      u = h.u + h.w / 2;
    }
    q(u, width / 2, a, c);
  }
}

function reveals(b, key, o, r) {
  const x0 = o.u - o.w / 2;
  const x1 = o.u + o.w / 2;
  const { y0, y1 } = o;
  b.quad(key, [x0, y0, 0], [x1, y0, 0], [x1, y0, -r], [x0, y0, -r]);
  b.quad(key, [x0, y1, -r], [x1, y1, -r], [x1, y1, 0], [x0, y1, 0]);
  b.quad(key, [x0, y0, -r], [x0, y1, -r], [x0, y1, 0], [x0, y0, 0]);
  b.quad(key, [x1, y0, 0], [x1, y1, 0], [x1, y1, -r], [x1, y0, -r]);
}

function pane(b, o, d) {
  const x0 = o.u - o.w / 2;
  const x1 = o.u + o.w / 2;
  b.quad('glass', [x0, o.y0, d], [x1, o.y0, d], [x1, o.y1, d], [x0, o.y1, d]);
}

function flowerBox(THREE, b, o, r) {
  b.box('wood', o.u, o.y0 - 0.2, 0.17, o.w + 0.12, 0.2, 0.22);
  for (let i = 0; i < 7; i++) {
    const u = o.u - o.w / 2 + ((i + 0.5) / 7) * o.w + (r() - 0.5) * 0.1;
    b.add(r() < 0.55 ? 'flower' : 'leaf', new THREE.IcosahedronGeometry(0.07 + r() * 0.07, 0), mat(THREE, u, o.y0 - 0.05 + r() * 0.07, 0.2 + (r() - 0.5) * 0.1, r() * 6));
    if (r() < 0.35) b.add('leaf', new THREE.IcosahedronGeometry(0.06, 0), mat(THREE, u, o.y0 - 0.28 - r() * 0.15, 0.3, r() * 6, 0, 0, 1, 1.8, 0.6));
  }
}

function shutter(b, o, side) {
  const w = o.w * 0.52;
  const h = o.y1 - o.y0;
  const x = o.u + side * (o.w / 2 + w / 2 + 0.03);
  const y = o.y0 + h / 2;
  b.box('door', x, y, 0.06, w, h, 0.045, side * 0.16);
  for (let i = 0; i < 6; i++) b.box('door', x, o.y0 + (i + 0.5) * (h / 6), 0.095, w * 0.8, h / 9, 0.025, side * 0.16, 0.5);
}

function openings(t, width, front, r) {
  const out = [];
  const n = Math.max(1, Math.floor((width - 0.5) / 1.9));
  for (let f = 0; f < t.floors; f++) {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * (width - 0.5);
      const door = front && f === 0 && i === Math.floor(n / 2);
      if (door) out.push({ u, w: 1.1, y0: 0.42, y1: 2.62, door: true, floor: f });
      else {
        if (!front && r() < 0.18) continue;
        const shopFront = front && f === 0 && t.awning;
        out.push({ u, w: shopFront ? 1.3 : 0.98, y0: f * FLOOR_H + (shopFront ? 0.8 : 1.05), y1: f * FLOOR_H + 2.5, floor: f });
      }
    }
  }
  return out;
}

function gableRoof(THREE, b, t, H, lod, ox = 0, oz = 0) {
  const hw = t.w / 2 + 0.32;
  const over = 0.42;
  const slope = t.rh / (t.d / 2);
  const ye = H - over * slope;
  const ez = t.d / 2 + over;
  const yr = H + t.rh;
  const th = 0.16;
  b.push(mat(THREE, ox, 0, oz));
  for (const s of [1, -1]) {
    // top (tiles), front slope then back slope
    const a = [-hw * s, ye + th, ez * s];
    const c = [hw * s, ye + th, ez * s];
    b.quad('roof', a, c, [hw * s, yr + th, 0], [-hw * s, yr + th, 0]);
    if (lod === 0) {
      b.quad('wood', [-hw * s, yr, 0], [hw * s, yr, 0], [hw * s, ye, ez * s], [-hw * s, ye, ez * s]);
      b.quad('trim', [-hw * s, ye, ez * s], [hw * s, ye, ez * s], c, a);
      for (const x of [-hw, hw]) {
        const p = [x, ye, ez * s];
        const q = [x, ye + th, ez * s];
        const u = [x, yr + th, 0];
        const v = [x, yr, 0];
        if (x * s > 0) b.quad('trim', p, v, u, q);
        else b.quad('trim', p, q, u, v);
      }
      b.rod('metal', [-hw, ye + 0.03, (ez + 0.06) * s], [hw, ye + 0.03, (ez + 0.06) * s], 0.07, 5);
    }
  }
  // gable walls
  for (const s of [1, -1]) {
    const x = (s * t.w) / 2;
    b.tri('wall', [x, H, (s * t.d) / 2], [x, H, (-s * t.d) / 2], [x, yr, 0], [[0, H], [t.d, H], [t.d / 2, yr]]);
    if (lod === 0 && t.rh > 2.2) {
      b.push(mat(THREE, x, H + t.rh * 0.36, 0, (s * Math.PI) / 2));
      b.add('trim', new THREE.TorusGeometry(0.36, 0.07, 5, 16), mat(THREE, 0, 0, 0.03));
      b.add('glass', new THREE.CircleGeometry(0.36, 16), mat(THREE, 0, 0, 0.025));
      b.pop();
    }
  }
  if (lod < 2) b.rod('roof', [-hw, yr + th + 0.02, 0], [hw, yr + th + 0.02, 0], 0.13, lod ? 4 : 8);
  if (lod === 0) for (let x = -hw + 0.2; x < hw; x += 0.42) b.sphere('roof', x, yr + th + 0.07, 0, 0.12, 6, 4, 1.5, 0.8, 1.2);
  b.pop();
}

function hipRoof(THREE, b, t, H, lod) {
  const hw = t.w / 2 + 0.35;
  const hd = t.d / 2 + 0.35;
  const rl = Math.max(0.4, (t.w - t.d) / 2 + 0.6);
  const ye = H - 0.1;
  const yr = H + t.rh;
  const A = [-hw, ye + 0.14, hd];
  const B = [hw, ye + 0.14, hd];
  const C = [hw, ye + 0.14, -hd];
  const D = [-hw, ye + 0.14, -hd];
  const R0 = [-rl, yr, 0];
  const R1 = [rl, yr, 0];
  b.quad('roof', A, B, R1, R0);
  b.quad('roof', C, D, R0, R1);
  b.tri('roof', B, C, R1);
  b.tri('roof', D, A, R0);
  if (lod === 0) {
    b.quad('wood', [-hw, ye, -hd], [hw, ye, -hd], [hw, ye, hd], [-hw, ye, hd]);
    const band = (p, q) => b.quad('trim', [p[0], ye, p[2]], [q[0], ye, q[2]], q, p);
    band(A, B);
    band(B, C);
    band(C, D);
    band(D, A);
    for (const [p, q] of [[A, R0], [B, R1], [C, R1], [D, R0], [R0, R1]]) b.rod('roof', p, q, 0.11, 6);
  }
}

function pyramidRoof(THREE, b, t, H, lod) {
  const hw = t.w / 2 + 0.35;
  const yr = H + t.rh;
  const A = [-hw, H, hw];
  const B = [hw, H, hw];
  const C = [hw, H, -hw];
  const D = [-hw, H, -hw];
  const P = [0, yr, 0];
  b.tri('roof', A, B, P);
  b.tri('roof', B, C, P);
  b.tri('roof', C, D, P);
  b.tri('roof', D, A, P);
  if (lod === 0) {
    b.quad('wood', D, C, B, A);
    for (const p of [A, B, C, D]) b.rod('trim', p, P, 0.09, 5);
    b.sphere('metal', 0, yr + 0.15, 0, 0.22, 10, 8);
    b.rod('metal', [0, yr + 0.2, 0], [0, yr + 1.1, 0], 0.04, 5);
    b.sphere('metal', 0, yr + 1.15, 0, 0.09, 8, 6);
  }
}

function chimneys(b, t, H, lod, r) {
  if (lod === 2) return; // sub-pixel from where the far level is used
  for (let i = 0; i < (t.chimney || 0); i++) {
    const x = (i ? -1 : 1) * t.w * 0.28;
    const z = -t.d * 0.2;
    const top = H + t.rh + 0.85;
    b.box('brick', x, (H + top) / 2, z, 0.62, top - H, 0.62);
    if (lod < 2) b.box('stone', x, top + 0.06, z, 0.82, 0.13, 0.82);
    if (lod === 0) {
      b.cyl('brick', x - 0.15, top + 0.36, z, 0.13, 0.1, 0.48, 8, 0, 0, 0, true);
      b.cyl('brick', x + 0.17, top + 0.3, z, 0.12, 0.09, 0.38 + r() * 0.1, 8, 0, 0, 0, true);
    }
  }
}

function dormer(THREE, b, t, H, lod) {
  const z = t.d * 0.27;
  const y = H + t.rh * 0.46;
  b.box('wall', 0, y + 0.15, z + 0.15, 1.2, 1.15, 1.0);
  const o = { u: 0, w: 0.72, y0: y - 0.18, y1: y + 0.62 };
  pane(b, o, z + 0.662);
  if (lod === 0) {
    b.box('trim', 0, o.y0 - 0.05, z + 0.68, 0.9, 0.09, 0.14);
    b.box('trim', 0, o.y1 + 0.05, z + 0.68, 0.9, 0.09, 0.1);
  }
  const top = y + 1.32;
  const e = y + 0.72;
  for (const s of [1, -1]) {
    const p = [0.78 * s, e, z - 0.5];
    const q = [0.78 * s, e, z + 0.82];
    const u = [0, top, z + 0.82];
    const v = [0, top, z - 0.5];
    if (s > 0) b.quad('roof', q, p, v, u);
    else b.quad('roof', p, q, u, v);
  }
  b.tri('wall', [-0.6, e, z + 0.65], [0.6, e, z + 0.65], [0, top - 0.08, z + 0.65]);
}

/** A drum, a dome and a lit lantern on top. */
function domeRoof(THREE, b, t, H, lod) {
  const R = Math.min(t.w, t.d) * 0.43;
  const seg = [28, 16, 8][lod];
  b.quad('stone', [-t.w / 2, H, t.d / 2], [t.w / 2, H, t.d / 2], [t.w / 2, H, -t.d / 2], [-t.w / 2, H, -t.d / 2]);
  b.box('trim', 0, H + 0.12, 0, t.w + 0.34, 0.24, t.d + 0.34);
  b.cyl('trim', 0, H + 0.62, 0, R + 0.12, R + 0.12, 0.9, seg);
  const rise = t.rh - 1.0;
  b.add('roof', new THREE.SphereGeometry(R, seg, [10, 6, 3][lod], 0, Math.PI * 2, 0, Math.PI / 2), mat(THREE, 0, H + 1.05, 0, 0, 0, 0, 1, rise / R, 1));
  const top = H + 1.05 + rise;
  b.cyl('trim', 0, top + 0.1, 0, 0.62, 0.62, 0.22, lod ? 8 : 14);
  b.cyl('glass', 0, top + 0.6, 0, 0.42, 0.42, 0.8, lod ? 6 : 12, 0, 0, 0, true);
  b.cyl('roof', 0, top + 1.3, 0, 0.64, 0.04, 0.6, lod ? 8 : 14);
  if (lod < 2) {
    b.rod('metal', [0, top + 1.55, 0], [0, top + 2.4, 0], 0.04, 5);
    b.sphere('metal', 0, top + 2.45, 0, 0.14, 8, 6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.box('trim', Math.sin(a) * (R + 0.13), H + 0.62, Math.cos(a) * (R + 0.13), 0.22, 0.9, 0.12, a);
      if (!lod) b.rod('metal', [Math.sin(a) * 0.45, top + 0.2, Math.cos(a) * 0.45], [Math.sin(a) * 0.45, top + 1.02, Math.cos(a) * 0.45], 0.045, 5);
    }
  }
}

/** One house type at one level of detail, as { part: BufferGeometry }. */
export function buildHouse(THREE, ti, lod) {
  const t = TYPES[ti];
  const r = rnd(1000 + ti * 77);
  const b = builder(THREE);
  const H = t.floors * FLOOR_H + 0.1;

  const body = (w, d, floors, ox, oz, front) => {
    const tt = { ...t, floors };
    const hh = floors * FLOOR_H + 0.1;
    faces(THREE, w, d, ox, oz).forEach((face, fi) => {
      b.push(face.m);
      const holes = openings(tt, face.width, fi === 0 && front, r);
      if (lod === 0) {
        wallWithHoles(b, 'wall', face.width, 0, hh, holes);
        for (const o of holes) {
          if (o.door) {
            reveals(b, 'trim', o, 0.2);
            b.quad('door', [o.u - o.w / 2, o.y0, -0.2], [o.u + o.w / 2, o.y0, -0.2], [o.u + o.w / 2, o.y1, -0.2], [o.u - o.w / 2, o.y1, -0.2]);
            for (const [y, h] of [[1.0, 0.8], [2.1, 0.7]]) b.box('door', o.u, y, -0.18, o.w * 0.66, h, 0.05);
            b.sphere('metal', o.u + o.w * 0.3, 1.45, -0.13, 0.055, 8, 6);
            b.box('trim', o.u - o.w / 2 - 0.07, (o.y0 + o.y1) / 2, 0.04, 0.14, o.y1 - o.y0, 0.1);
            b.box('trim', o.u + o.w / 2 + 0.07, (o.y0 + o.y1) / 2, 0.04, 0.14, o.y1 - o.y0, 0.1);
            b.box('trim', o.u, o.y1 + 0.09, 0.06, o.w + 0.4, 0.17, 0.14);
            b.box('stone', o.u, 0.13, 0.42, o.w + 0.7, 0.26, 0.7);
            b.box('stone', o.u, 0.31, 0.22, o.w + 0.4, 0.2, 0.36);
            if (t.canopy) {
              b.box('roof', o.u, o.y1 + 0.55, 0.42, o.w + 0.8, 0.09, 0.9, 0, 0.42);
              for (const s of [-1, 1]) b.rod('wood', [o.u + s * 0.7, o.y1 + 0.05, 0], [o.u + s * 0.7, o.y1 + 0.38, 0.7], 0.045, 5);
            }
            // a lamp by the door
            b.rod('metal', [o.u + 0.95, 2.3, 0], [o.u + 0.95, 2.45, 0.28], 0.025, 4);
            b.sphere('glass', o.u + 0.95, 2.3, 0.28, 0.13, 8, 6, 1, 1.3, 1);
            continue;
          }
          reveals(b, 'wall', o, 0.18);
          pane(b, o, -0.18);
          b.box('trim', o.u, o.y0 - 0.055, 0.04, o.w + 0.2, 0.11, 0.28);
          b.box('trim', o.u, o.y1 + 0.075, 0.025, o.w + 0.26, 0.15, 0.1);
          // frame and glazing bars standing proud of the pane
          for (const s of [-1, 1]) b.box('trim', o.u + s * (o.w / 2 - 0.035), (o.y0 + o.y1) / 2, -0.14, 0.07, o.y1 - o.y0, 0.06);
          b.box('trim', o.u, (o.y0 + o.y1) / 2, -0.15, 0.04, o.y1 - o.y0, 0.04);
          if (t.shutters && o.floor < tt.floors && r() < 0.8) {
            shutter(b, o, -1);
            shutter(b, o, 1);
          }
          if (r() < (t.flowers || 0) && o.floor > 0) flowerBox(THREE, b, o, r);
          else if (fi === 0 && o.floor === 0 && r() < (t.flowers || 0) * 0.5) flowerBox(THREE, b, o, r);
        }
        // plinth, string courses and a downpipe
        b.box('stone', 0, 0.22, 0.035, face.width + 0.14, 0.44, 0.09);
        if (floors > 1) b.box('trim', 0, FLOOR_H + 0.12, 0.03, face.width + 0.08, 0.14, 0.07);
        if (fi === 1) {
          b.rod('metal', [face.width / 2 - 0.15, 0, 0.1], [face.width / 2 - 0.15, hh, 0.1], 0.055, 5);
        }
        // timbers or quoins at the corners
        if (ti % 2 === 0) for (let y = 0.55; y < hh - 0.2; y += 0.52) b.box('stone', -face.width / 2 + 0.22, y, 0.01, 0.46 - ((y * 2) % 1.04 > 0.5 ? 0.14 : 0), 0.3, 0.05);
      } else {
        b.quad('wall', [-face.width / 2, 0, 0], [face.width / 2, 0, 0], [face.width / 2, hh, 0], [-face.width / 2, hh, 0]);
        let k = 0;
        for (const o of holes) {
          if (lod === 2 && (fi === 2 || k++ % 2)) continue;
          if (o.door) {
            if (lod === 1) b.quad('door', [o.u - o.w / 2, o.y0, 0.02], [o.u + o.w / 2, o.y0, 0.02], [o.u + o.w / 2, o.y1, 0.02], [o.u - o.w / 2, o.y1, 0.02]);
            continue;
          }
          // far off, fewer but broader panes: a window that covers whole pixels glows steadily
          pane(b, lod === 2 ? { u: o.u, w: o.w * 1.35, y0: o.y0 - 0.25, y1: o.y1 + 0.15 } : o, lod === 2 ? 0.07 : 0.025);
          if (lod === 1) {
            b.box('trim', o.u, o.y0 - 0.05, 0.05, o.w + 0.2, 0.1, 0.16);
            if (t.shutters && r() < 0.8) {
              for (const s of [-1, 1]) {
                const x = o.u + s * (o.w * 0.76 + 0.03);
                b.quad('door', [x - o.w * 0.26, o.y0, 0.04], [x + o.w * 0.26, o.y0, 0.04], [x + o.w * 0.26, o.y1, 0.04], [x - o.w * 0.26, o.y1, 0.04]);
              }
            }
          }
        }
        if (lod === 1) b.quad('stone', [-face.width / 2 - 0.03, 0, 0.04], [face.width / 2 + 0.03, 0, 0.04], [face.width / 2 + 0.03, 0.44, 0.04], [-face.width / 2 - 0.03, 0.44, 0.04]);
      }
      b.pop();
    });
  };

  body(t.w, t.d, t.floors, 0, 0, true);
  if (t.roof === 'gable') gableRoof(THREE, b, t, H, lod);
  else if (t.roof === 'hip') hipRoof(THREE, b, t, H, lod);
  else if (t.roof === 'pyramid') pyramidRoof(THREE, b, t, H, lod);
  else if (t.roof === 'dome') domeRoof(THREE, b, t, H, lod);
  else {
    const hw = t.w / 2;
    const hd = t.d / 2;
    b.quad('stone', [-hw, H, hd], [hw, H, hd], [hw, H, -hd], [-hw, H, -hd]);
    for (const [x, z, w, d] of [[0, hd - 0.1, t.w, 0.2], [0, -hd + 0.1, t.w, 0.2], [hw - 0.1, 0, 0.2, t.d - 0.4], [-hw + 0.1, 0, 0.2, t.d - 0.4]]) {
      b.box('wall', x, H + 0.4, z, w, 0.8, d);
      if (lod < 2) b.box('trim', x, H + 0.85, z, w + 0.12, 0.12, d + 0.12);
    }
    if (lod === 0) {
      for (let i = 0; i < 7; i++) {
        const x = (r() - 0.5) * (t.w - 1);
        const z = i < 4 ? hd - 0.55 : -hd + 0.55;
        b.cyl('brick', x, H + 0.25, z, 0.18, 0.26, 0.5, 8);
        for (let k = 0; k < 5; k++) b.add(r() < 0.35 ? 'flower' : 'leaf', new THREE.IcosahedronGeometry(0.16 + r() * 0.12, 0), mat(THREE, x + (r() - 0.5) * 0.3, H + 0.6 + r() * 0.35, z + (r() - 0.5) * 0.3, r() * 6));
      }
      // a little hatch to the roof
      b.box('door', -t.w * 0.22, H + 0.12, -t.d * 0.18, 1.0, 0.2, 1.0);
    }
  }
  if (t.wing) {
    body(3.2, 2.8, 1, t.w * 0.24, t.d / 2 + 1.4, false);
    b.push(mat(THREE, t.w * 0.24, 0, t.d / 2 + 1.4));
    b.box('roof', 0, FLOOR_H + 0.28, 0.05, 3.6, 0.14, 3.2, 0, 0.13);
    if (lod === 0) b.box('trim', 0, FLOOR_H + 0.07, 1.45, 3.4, 0.14, 0.1);
    b.pop();
  }
  chimneys(b, t, H, lod, r);
  if (t.dormer && lod < 2) dormer(THREE, b, t, H, lod);

  if (t.balcony && lod < 2) {
    const y = FLOOR_H * 2 + 0.1;
    const bw = t.w * 0.84;
    const z = t.d / 2;
    b.box('stone', 0, y, z + 0.45, bw, 0.16, 0.92);
    b.rod('metal', [-bw / 2, y + 1.18, z + 0.88], [bw / 2, y + 1.18, z + 0.88], 0.045, 6);
    for (const s of [-1, 1]) b.rod('metal', [(s * bw) / 2, y + 1.18, z], [(s * bw) / 2, y + 1.18, z + 0.88], 0.045, 6);
    for (let x = -bw / 2; x <= bw / 2 + 0.01; x += lod ? 0.9 : 0.24) b.rod('metal', [x, y + 0.08, z + 0.88], [x, y + 1.18, z + 0.88], 0.025, 4);
    if (lod === 0) {
      for (const x of [-bw * 0.36, bw * 0.36]) b.rod('wood', [x, y - 0.7, z], [x, y - 0.08, z + 0.7], 0.08, 6);
      for (let i = 0; i < 4; i++) {
        const x = (r() - 0.5) * bw * 0.85;
        b.cyl('brick', x, y + 0.25, z + 0.62, 0.12, 0.17, 0.34, 8);
        b.add(r() < 0.5 ? 'flower' : 'leaf', new THREE.IcosahedronGeometry(0.2, 0), mat(THREE, x, y + 0.55, z + 0.62));
      }
    }
  }

  if (t.awning) {
    const w = t.w * 0.92;
    const z = t.d / 2;
    const segs = lod === 0 ? 24 : 4;
    const prof = lod === 0
      ? [[2.98, 0.04], [2.9, 0.4], [2.74, 0.75], [2.52, 1.05], [2.34, 1.22]]
      : [[2.98, 0.04], [2.36, 1.2]];
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs;
      const u1 = (i + 1) / segs;
      const x0 = (u0 - 0.5) * w;
      const x1 = (u1 - 0.5) * w;
      for (let k = 0; k + 1 < prof.length; k++) {
        const [ya, za] = prof[k];
        const [yb, zb] = prof[k + 1];
        b.quad('awning', [x0, yb, z + zb], [x1, yb, z + zb], [x1, ya, z + za], [x0, ya, z + za], [[u0, 1], [u1, 1], [u1, 0], [u0, 0]]);
      }
      if (lod === 0) {
        const [ye, ze] = prof[prof.length - 1];
        b.tri('awning', [x0, ye, z + ze], [(x0 + x1) / 2, ye - 0.26, z + ze], [x1, ye, z + ze], [[u0, 0], [(u0 + u1) / 2, 1], [u1, 0]]);
      }
    }
    if (lod === 0) {
      for (const s of [-1, 1]) b.rod('metal', [(s * w) / 2, 2.4, z], [(s * w) / 2, 2.34, z + 1.2], 0.03, 5);
      // crates of fruit under the awning
      for (const s of [-1, 1]) {
        const x = s * w * 0.36;
        b.box('wood', x, 0.32, z + 0.75, 1.1, 0.6, 0.6);
        for (let i = 0; i < 26; i++) b.sphere(i % 3 ? 'flower' : 'leaf', x + (r() - 0.5) * 0.95, 0.68 + r() * 0.1, z + 0.75 + (r() - 0.5) * 0.45, 0.085, 7, 5);
      }
    }
  }
  return b.geometries();
}

/** Where lamps and open windows throw light on the street, in house space. */
export function houseGlows(ti) {
  const t = TYPES[ti];
  return [[0.95, 2.2, t.d / 2 + 0.9], [0, 2.0, -t.d / 2 - 1.0]];
}

/** Flat spots on a roof (house space) for telescopes and washing. */
export function roofSpot(ti) {
  const t = TYPES[ti];
  return t.roof === 'flat' ? [t.w * 0.2, t.floors * FLOOR_H + 0.12, 0] : null;
}
