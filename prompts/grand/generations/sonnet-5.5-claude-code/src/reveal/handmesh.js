// Builds the skinned hand surface from the rest pose: distance field, surface nets, skin
// weights, vertex colour and nails. Returns plain arrays (the contact check uses them too).
import { field, mesh, roundCone, ellipsoid, sphere } from './sdf.js';
import { FINGERS, restHand, mirrorX } from './handrig.js';
import { add, sub, mad, dot, len, toWorld, dirToWorld, toLocal, norm } from './vec.js';

const lin = (c) => c.map((v) => Math.pow(v / 255, 2.2));
export const SKIN = lin([184, 137, 118]);

const built = new Map(); // the parent's hands are the child's shape, larger
export function buildHandMesh(m, { voxel = 0.9 } = {}) {
  const key = `${m}:${voxel}`;
  if (!built.has(key)) built.set(key, shapeHand(m, voxel));
  return built.get(key);
}

function shapeHand(m, voxel) {
  const rest = restHand(m);
  const J = rest.fingers.map((f) => f.joints);
  const M = (p) => mirrorX(p, m);
  const palm = [];
  for (let i = 1; i < 5; i++) {
    const b = FINGERS[i].base;
    palm.push(roundCone(M([b[0] * 0.42, -2, -8]), M([b[0] * 0.95, b[1] - 1.6, b[2] + 4]), 14.5, FINGERS[i].r[0] - 0.4, 0));
  }
  palm.push(ellipsoid(M([2, -1, -38]), [27, 11.5, 28], 0));
  palm.push(ellipsoid(M([19, -6, -30]), [10, 8.5, 23], 0)); // heel of the little finger
  const thenar = [ellipsoid(M([-17, -8, -32]), [12.5, 9.5, 20], 1)];
  thenar.push(roundCone(M([-14, -5, -52]), J[0][1], 6.5, 7.6, 1)); // web to the thumb
  const forearm = [
    roundCone(M([-7, -1.5, 38]), M([-6, -1.5, -6]), 15.5, 14.5, 16),
    roundCone(M([7, -1.5, 38]), M([6, -1.5, -6]), 15.5, 14.5, 16),
  ];
  const groups = [{ prims: forearm, k: 6 }, { prims: palm, k: 7, join: 8 }, { prims: thenar, k: 5, join: 6 }];
  for (let i = 0; i < 5; i++) {
    const f = FINGERS[i];
    const j = J[i];
    const base = 1 + i * 3;
    const prims = [];
    for (let s = 0; s < 3; s++) {
      // a slight waist between the joints
      const mid = mad(j[s], sub(j[s + 1], j[s]), 0.52);
      const rm = (f.r[s] + f.r[s + 1]) / 2 - 0.8;
      prims.push(roundCone(j[s], mid, f.r[s], rm, base + s), roundCone(mid, j[s + 1], rm, f.r[s + 1], base + s));
      if (s > 0) prims.push(sphere(mad(j[s], rest.fingers[i].frames[s].y, 1.05), f.r[s] * 0.95, base + s));
    }
    groups.push({ prims, k: 1.2, join: i === 0 ? 5 : 4 });
  }
  const f = field(groups);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const g of groups) for (const p of g.prims) for (let a = 0; a < 3; a++) {
    lo[a] = Math.min(lo[a], p.c[a] - p.R - 2);
    hi[a] = Math.max(hi[a], p.c[a] + p.R + 2);
  }
  hi[2] = 36; // the stub ends inside the sleeve
  const surf = mesh(f, lo, hi, voxel);

  const n = surf.positions.length / 3;
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  const color = new Float32Array(n * 3);
  const gloss = new Float32Array(n);
  const thin = new Float32Array(n);
  const all = groups.flatMap((g) => g.prims);
  const chainOf = (bone) => (bone === 0 || bone === 16 ? -1 : Math.floor((bone - 1) / 3));
  const d = new Float64Array(17);
  for (let v = 0; v < n; v++) {
    const p = [surf.positions[v * 3], surf.positions[v * 3 + 1], surf.positions[v * 3 + 2]];
    const nor = [surf.normals[v * 3], surf.normals[v * 3 + 1], surf.normals[v * 3 + 2]];
    d.fill(1e9);
    for (const prim of all) d[prim.tag] = Math.min(d[prim.tag], prim.d(p[0], p[1], p[2]));
    let chain = -1, cd = 1e9;
    for (let b = 1; b < 16; b++) if (d[b] < cd) { cd = d[b]; chain = chainOf(b); }
    let dmin = cd;
    dmin = Math.min(dmin, d[0], d[16]);
    const w = [];
    for (let b = 0; b < 17; b++) {
      const c = chainOf(b);
      if (c !== -1 && c !== chain) continue;
      if (d[b] > 1e8) continue;
      const tau = b === 0 || b === 16 || (b - 1) % 3 === 0 ? 2.8 : 1.7;
      const wt = Math.exp(-(d[b] - dmin) / tau);
      if (wt > 0.03) w.push([b, wt]);
    }
    w.sort((a, b) => b[1] - a[1]);
    w.length = Math.min(4, w.length);
    const sum = w.reduce((s, e) => s + e[1], 0);
    for (let k = 0; k < 4; k++) {
      skinIndex[v * 4 + k] = w[k]?.[0] ?? 0;
      skinWeight[v * 4 + k] = w[k] ? w[k][1] / sum : 0;
    }
    // colour: pinker knuckles and pads, pale palm, creases at the joints
    let [r, g, b] = SKIN;
    const palmar = Math.max(0, -nor[1]);
    r *= 1 + 0.02 * palmar; g *= 1 - 0.02 * palmar;
    if (chain >= 0) {
      const frames = rest.fingers[chain].frames;
      const jj = J[chain];
      for (let s = 1; s < 3; s++) {
        const q = toLocal(frames[s], p);
        const along = -q[2];
        const near = Math.exp(-(along * along) / 22);
        const side = q[1] / FINGERS[chain].r[s];
        if (side > 0.35) {
          r *= 1 + 0.05 * near; g *= 1 - 0.22 * near; b *= 1 - 0.18 * near;
          const lines = Math.max(0, Math.cos(along * 1.5)) ** 3 * Math.exp(-(along * along) / 9);
          r *= 1 - 0.14 * lines; g *= 1 - 0.22 * lines; b *= 1 - 0.22 * lines;
        } else if (side < -0.4) {
          const crease = Math.exp(-(along * along) / 0.5) + 0.6 * Math.exp(-((along - 2.2) ** 2) / 0.4);
          r *= 1 - 0.1 * crease; g *= 1 - 0.18 * crease; b *= 1 - 0.18 * crease;
        }
      }
      const tipd = len(sub(p, jj[3]));
      const tip = Math.exp(-((tipd - 4) ** 2) / 40);
      r *= 1 + 0.05 * tip; g *= 1 - 0.16 * tip; b *= 1 - 0.1 * tip;
      thin[v] = Math.min(1, Math.max(0, (9 - FINGERS[chain].r[2]) / 5));
    }
    // dorsal knuckles over the metacarpal heads
    for (let i = 1; i < 5; i++) {
      const k = len(sub(p, mad(J[i][0], [0, 1, 0], 6)));
      const near = Math.exp(-(k * k) / 30);
      r *= 1 + 0.04 * near; g *= 1 - 0.18 * near; b *= 1 - 0.14 * near;
    }
    color[v * 3] = r; color[v * 3 + 1] = g; color[v * 3 + 2] = b;
  }

  // nails: a thin curved plate on the back of every fingertip, bound to the distal bone
  const P = Array.from(surf.positions), N = Array.from(surf.normals), C = Array.from(color);
  const SI = Array.from(skinIndex), SW = Array.from(skinWeight), G = Array.from(gloss), T = Array.from(thin);
  const I = Array.from(surf.indices);
  const NU = 11, NV = 12;
  for (let i = 0; i < 5; i++) {
    const fr = rest.fingers[i].frames[2];
    const fg = FINGERS[i];
    const L = fg.L[2];
    const bone = 1 + i * 3 + 2;
    const start = P.length / 3;
    for (let vv = 0; vv <= NV; vv++) {
      const t = vv / NV;
      const s = L * 0.28 + t * (L * 0.72 + fg.r[3] * 0.62);
      for (let u = 0; u <= NU; u++) {
        const a = (u / NU - 0.5) * 2;
        const round = 1 - Math.pow(Math.abs(t * 2 - 1), 4) * 0.28;
        const th = a * 0.86 * round + (i === 0 ? -0.62 * m : 0); // the thumb nail faces outward
        let r = s <= L ? fg.r[2] + (fg.r[3] - fg.r[2]) * (s / L) - 0.12 : fg.r[3] * Math.sqrt(Math.max(0.05, 1 - ((s - L) / fg.r[3]) ** 2));
        const edge = 1 - Math.max(Math.abs(a) ** 6, 0);
        r += -0.15 + 1.05 * Math.sqrt(Math.max(0, edge));
        const local = [Math.sin(th) * r, Math.cos(th) * r, -s];
        const w = toWorld(fr, local);
        const nl = norm([Math.sin(th), Math.cos(th), s > L ? -(s - L) / fg.r[3] : 0.04]);
        const wn = dirToWorld(fr, nl);
        P.push(...w);
        N.push(...wn);
        const white = Math.max(0, (t - 0.86) / 0.14);
        const moon = Math.max(0, (0.12 - t) / 0.12) * 0.5;
        const base = [SKIN[0] * 0.96, SKIN[1] * 0.66, SKIN[2] * 0.78];
        for (let c = 0; c < 3; c++) C.push(base[c] + (0.62 - base[c]) * Math.max(white * 0.7, moon));
        SI.push(bone, 0, 0, 0);
        SW.push(1, 0, 0, 0);
        G.push(edge > 0.4 ? 1 : 0.4);
        T.push(0);
      }
    }
    for (let vv = 0; vv < NV; vv++) {
      for (let u = 0; u < NU; u++) {
        const a = start + vv * (NU + 1) + u, b = a + 1, c = a + NU + 1, e = c + 1;
        I.push(a, b, c, b, e, c);
      }
    }
  }
  return {
    rest,
    positions: new Float32Array(P),
    normals: new Float32Array(N),
    colors: new Float32Array(C),
    gloss: new Float32Array(G),
    thin: new Float32Array(T),
    skinIndex: new Uint16Array(SI),
    skinWeight: new Float32Array(SW),
    indices: new Uint32Array(I),
  };
}

/** CPU skinning of one vertex (for the contact check). */
export function skinVertex(mesh, v, bones) {
  const p = [mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]];
  let out = [0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const w = mesh.skinWeight[v * 4 + k];
    if (!w) continue;
    const b = mesh.skinIndex[v * 4 + k];
    const local = toLocal(mesh.rest.bones[b], p);
    out = mad(out, toWorld(bones[b], local), w);
  }
  return out;
}
export { add, dot, dirToWorld };
