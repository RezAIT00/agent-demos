// Strand hair, brows and lashes in the head's own space. Strands grow from the scalp, comb
// away from a side parting, fall with gravity around the head and are cut to a bob.
import { field, roundCone, ellipsoid } from './sdf.js';
import { headShape, EYES, EYE_R } from './body.js';
import { rng } from '../core/rng.js';
import { norm, cross, dot, mad, add, sub, len, mix, clamp } from './vec.js';

function surfaceTools(shape) {
  const f = field(shape);
  // four samples at the corners of a tetrahedron are enough for a slope
  const grad = ([x, y, z], h = 1.5) => {
    const a = f(x + h, y - h, z - h), b = f(x - h, y - h, z + h), c = f(x - h, y + h, z - h), d = f(x + h, y + h, z + h);
    return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
  };
  /** March out from inside along dir to the surface. */
  const hit = (o, dir) => {
    let t = 140;
    for (let i = 0; i < 48; i++) {
      const p = mad(o, dir, t);
      const d = f(p[0], p[1], p[2]);
      if (Math.abs(d) < 0.15) return p;
      t -= d * 0.85;
    }
    return mad(o, dir, t);
  };
  return { f, grad, hit };
}

/** Collects strands into a ribbon geometry. */
export function ribbons(THREE) {
  const pos = [], nor = [], tan = [], root = [], info = [], idx = [];
  return {
    strand(points, normals, rnd) {
      const base = pos.length / 3;
      const n = points.length;
      for (let i = 0; i < n; i++) {
        const t = norm(sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]));
        for (const side of [-1, 1]) {
          pos.push(...points[i]);
          nor.push(...normals[i]);
          tan.push(...t);
          root.push(...points[0]);
          info.push(side, i / (n - 1), rnd);
        }
        if (i < n - 1) {
          const a = base + i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3));
      g.setAttribute('aRoot', new THREE.Float32BufferAttribute(root, 3));
      g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3));
      g.setIndex(idx);
      return g;
    },
  };
}

const CENTRE = [0, 80, 4];

/** Is a point of the head's surface part of the scalp? */
function scalp(p) {
  const x = Math.abs(p[0]), y = p[1], z = p[2];
  // hairline: high on the forehead, down past the temples, low at the nape
  const line = z < -30 ? 128 - 0.012 * x * x : z < 0 ? 104 - (z + 30) * 1.5 : z < 38 ? 74 - z * 0.9 : 36;
  return y > line;
}

// the shoulders and upper back in head space, so long hair lies over them instead of inside
const SHOULDERS = {
  prims: [
    ellipsoid([0, -156, 6], [112, 112, 56]),
    roundCone([16, -84, 12], [100, -102, 12], 37, 33), roundCone([-16, -84, 12], [-100, -102, 12], 37, 33),
  ],
  k: 30, join: 14,
};

/**
 * Hair in locks. count strands. Strands are combed from a side parting, fall round the head and
 * over the shoulders, gather into locks with their own waves and uneven ends, and a few stray.
 * `tie` ([x, y, z]) sweeps the hair above `tieAbove` back to a ribbon there; `cut` and `nape`
 * set how far it hangs (the parent and audience use shorter or longer cuts).
 */
export function buildHair(THREE, { count = 12000, seed = 'hair', length = 1, cut = -6, nape = 66, part = 24, steps = 20, wave = 1, tie = null, tieAbove = 104, clumps = 170, gather = 0.8, fringe = false } = {}) {
  const shape = headShape();
  const S = surfaceTools([shape[0], shape[1], shape[2]]); // skull and jaw are enough to grow on
  const C = surfaceTools([shape[0], shape[1], shape[2], SHOULDERS]); // and this to lie on
  const r = rng(seed);
  const out = ribbons(THREE);

  const randomRoot = () => {
    for (;;) {
      const u = r.range(-0.55, 1), a = r.range(0, Math.PI * 2);
      const s = Math.sqrt(1 - u * u);
      const root = S.hit(CENTRE, [s * Math.cos(a), u, s * Math.sin(a)]);
      if (scalp(root)) return root;
    }
  };
  // a few strands by the temples are left out to fall past the cheeks
  const mottle = (p) => {
    const h = Math.sin(Math.floor(p[0] / 7) * 127.1 + Math.floor(p[1] / 7) * 311.7 + Math.floor(p[2] / 7) * 74.7) * 43758.5453;
    return h - Math.floor(h) - 0.5;
  };
  // the front of the hairline falls forward as a light fringe
  const fringed = (root) => fringe && root[2] < -36 && root[1] > 100 && Math.abs(root[0] - 4) < 50;
  const tied = (root) => !fringed(root) && tie !== null && root[1] + 38 * mottle(root) > tieAbove - 0.3 * Math.max(0, root[2]) && !(root[2] < -34 && Math.abs(root[0]) > 44);
  /** Keep a point `want` clear of head, neck and shoulders. */
  const clear = (q, want) => {
    const sd = C.f(q[0], q[1], q[2]);
    return sd < want ? mad(q, C.grad(q, 3), want - sd) : q;
  };

  function path(root, g, layer) {
    const side = root[0] > part ? 1 : -1;
    const pts = [mad(root, S.grad(root), 0.5)];
    let p = pts[0];
    const n = steps;
    if (tied(root)) {
      // swept back over the skull to the ribbon, then hanging from it
      const knot = [tie[0] + g[0] * 10, tie[1] + g[1] * 11, tie[2] + g[2] * 3];
      const over = Math.round(n * 0.46);
      const out0 = norm(sub(root, CENTRE)), out1 = norm(sub(knot, CENTRE));
      const r0 = len(sub(root, CENTRE)), r1 = len(sub(knot, CENTRE));
      for (let i = 1; i <= over; i++) {
        const u = i / over;
        // round the skull, not through it
        const dir = norm(mix(out0, out1, u));
        let q = mad(CENTRE, dir, r0 + (r1 - r0) * u);
        const surf = S.hit(CENTRE, dir);
        const lift = 0.8 + layer * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * (1 - 0.55 * u);
        const target = mad(surf, S.grad(surf, 3), lift);
        q = mix(q, target, 1 - u * u * u);
        pts.push(q);
        p = q;
      }
      let d = norm([g[0] * 0.35 + (root[0] > 0 ? 0.12 : -0.12), -0.55, 0.55]);
      const tail = n - 1 - over;
      // locks of very different lengths, so the ends are never a straight edge
      const total = (140 + 135 * g[3] * g[3] + 30 * g[1]) * length;
      for (let i = 1; i <= tail; i++) {
        const t = i / tail;
        d = norm([d[0] * 0.92 + g[0] * 0.05, d[1] - 0.3, d[2] * (0.9 - 0.1 * t)]);
        let q = clear(mad(p, d, total / tail), 3 + layer * 0.7);
        d = norm(sub(q, p));
        p = q;
        pts.push(q);
      }
      return pts;
    }
    if (fringed(root)) {
      let d = norm([0.2 + g[0] * 0.15 + root[0] * 0.003, -0.35, -1]);
      const end = 89 + g[1] * 6 + r.range(-4, 4) + 0.006 * root[0] * root[0];
      for (let i = 1; i < n; i++) {
        d = norm([d[0], d[1] - 0.2, d[2] * 0.93]);
        let q = mad(p, d, 4.2);
        const want = 1.2 + layer * 0.45;
        const sd = C.f(q[0], q[1], q[2]);
        if (sd < want || sd > want + 2.5) q = mad(q, C.grad(q, 2), sd < want ? want - sd : -(sd - want - 2.5) * 0.7);
        d = norm(sub(q, p));
        if (q[1] < end) break;
        p = q;
        pts.push(q);
      }
      return pts;
    }
    const front = root[2] < -28 && root[1] > 95;
    // comb direction at the root; behind the crown the hair simply falls
    const back = clamp((root[2] - 4) / 34, 0, 1);
    const sweepX = front ? side * 1.25 : side * 0.5 * (1 - back) + root[0] * 0.0022 * back;
    let d = norm([sweepX + g[0] * 0.12, front ? -0.05 : -0.4 - 0.25 * back, front ? 0.55 : 0.4 - 0.18 * back + g[2] * 0.1]);
    const total = (front ? 215 : 235 + 1.9 * nape - 0.7 * cut) * length * (0.9 + 0.2 * r());
    const h = total / (n - 1);
    const endY = cut + g[1] * 22 + r.range(-9, 9);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const down = 0.16 + t * 0.85;
      d = norm([d[0], d[1] - down * 0.55, d[2]]);
      let q = mad(p, d, h);
      // the face stays clear: strands slide round to the sides
      if (q[2] < -36 && q[1] < 112 && Math.abs(q[0]) < 66) {
        const ax = Math.abs(q[0]);
        const sx = ax < 22 ? side : Math.sign(q[0]);
        q = [sx * (ax + (68 - ax) * 0.7), q[1], q[2] + 5];
      }
      const want = layer * Math.min(1, t * 3 + 0.25);
      const sd = C.f(q[0], q[1], q[2]);
      const gr = C.grad(q, 3);
      if (sd < want) q = mad(q, gr, want - sd);
      else if (q[1] > 55 && sd > want + 3) q = mad(q, gr, -(sd - want - 3) * 0.55);
      // ends turn in
      if (t > 0.6) {
        const k = (t - 0.6) * 2.4;
        q = [q[0] * (1 - 0.035 * k), q[1], q[2] - 0.03 * (q[2] - 24) * k];
      }
      d = norm(sub(q, p));
      // longer at the back
      if (q[1] < endY - nape * clamp((q[2] - 4) / 48, 0, 1)) break;
      p = q;
      pts.push(q);
    }
    return pts;
  }

  // the locks: a guide strand each, with its own bend and tone
  const guides = [];
  for (let i = 0; i < clumps; i++) {
    const root = randomRoot();
    const g = [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1), r.range(0, 1)];
    const layer = 1.5 + 8 * r() ** 1.5;
    guides.push({ root, g, layer, tied: tied(root), fringe: fringed(root), pts: path(root, g, layer), tone: r(), phase: Math.atan2(root[0], root[2]) * 2.2 + r.range(-0.8, 0.8), amp: r.range(8, 17) * wave, turns: r.range(2.1, 3.3) });
  }

  for (let made = 0; made < count; made++) {
    const root = randomRoot();
    const isTied = tied(root), isFringe = fringed(root);
    let G = null, best = 1e18;
    for (const q of guides) {
      if (q.tied !== isTied || q.fringe !== isFringe) continue;
      const d = (q.root[0] - root[0]) ** 2 + (q.root[1] - root[1]) ** 2 + (q.root[2] - root[2]) ** 2;
      if (d < best) { best = d; G = q; }
    }
    if (!G) G = { root, g: [0, 0, 0, 0.5], layer: 3, pts: path(root, [0, 0, 0, 0.5], 3), tone: 0.5, phase: 0, amp: 0, turns: 0 };
    const stray = r() < 0.045;
    const layer = stray ? r.range(9, 18) : Math.max(0.6, G.layer + r.range(-2.2, 2.2));
    const g = [G.g[0] + r.range(-0.2, 0.2), G.g[1] + r.range(-0.2, 0.2), G.g[2] + r.range(-0.2, 0.2), G.g[3]];
    const raw = path(root, g, layer);
    const off = sub(root, G.root);
    const own = [r.range(-1, 1), r.range(-1, 1), r.range(0, 6.3)];
    const pts = raw.map((p, i) => {
      const t = i / (steps - 1);
      const other = G.pts[Math.min(i, G.pts.length - 1)];
      // gathered toward the guide as the lock runs out, never at the root
      const k = stray ? 0.12 : gather * Math.min(1, Math.max(0, t - 0.08) * 1.9);
      const x = p[0] + (other[0] + off[0] * (1 - 0.8 * t) - p[0]) * k;
      const z = p[2] + (other[2] + off[2] * (1 - 0.8 * t) - p[2]) * k;
      // the lock's soft wave, and each hair's own small wander
      const loose = isFringe ? 0 : Math.min(1, isTied ? Math.max(0, (t - 0.44) * 2.6) : Math.max(0, t - 0.2) * 1.5);
      const a = G.amp * loose, w = t * G.turns * 6.2832 + G.phase;
      const around = norm([-(p[2] - 4), 0, p[0]]), outward = norm([p[0], 0, p[2] - 4]);
      const jit = (stray ? 7 : 1.4) * loose;
      const q = [
        x + around[0] * a * Math.cos(w) + outward[0] * a * 0.55 * Math.sin(w) + jit * own[0] * Math.sin(t * 11 + own[2]),
        p[1] + a * 0.25 * Math.sin(w * 1.3) + jit * own[1] * Math.cos(t * 9 + own[2]),
        z + around[2] * a * Math.cos(w) + outward[2] * a * 0.55 * Math.sin(w) + jit * own[0] * Math.cos(t * 13 + own[2]),
      ];
      return i > 1 ? clear(q, 0.7) : q;
    });
    if (pts.length < 3) continue;
    pts.length = Math.max(3, Math.ceil(pts.length * (1 - 0.2 * r() * r())));
    const nrm = pts.map((p) => norm(mad(C.grad(p, 4), sub(p, [0, 70, 10]), 0.004)));
    out.strand(pts, nrm, 0.7 * G.tone + 0.3 * r());
  }
  return out.geometry();
}

/** The scalp part of the head, a hair-coloured skin just under the strands. */
export function buildCap(head) {
  const n = head.positions.length / 3;
  const positions = new Float32Array(head.positions), index = [];
  for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) positions[v * 3 + k] += head.normals[v * 3 + k] * 0.45;
  const keep = (v) => scalp([head.positions[v * 3], head.positions[v * 3 + 1] - (head.positions[v * 3 + 2] < -30 ? 11 : 4), head.positions[v * 3 + 2]]) && Math.abs(head.positions[v * 3]) < 72.5;
  for (let i = 0; i < head.indices.length; i += 3) {
    const a = head.indices[i], b = head.indices[i + 1], c = head.indices[i + 2];
    if (keep(a) && keep(b) && keep(c)) index.push(a, b, c);
  }
  return { positions, normals: head.normals, indices: new Uint32Array(index) };
}

/** Brows and lashes: short strands set on the head surface. */
export function buildBrows(THREE) {
  const S = surfaceTools(headShape());
  const r = rng('brows');
  const out = ribbons(THREE);
  for (const s of [1, -1]) {
    for (let i = 0; i < 190; i++) {
      const u = r();
      const x = s * (10 + u * 33 + r.range(-1, 1));
      const y = 78.5 - 0.006 * (Math.abs(x) - 24) ** 2 + r.range(-2.2, 2.2) * (1 - u * 0.5);
      const root = S.hit([x * 0.6, y, -20], norm([x * 0.4 / 60, 0, -1]));
      root[1] = y;
      const g = S.grad(root);
      const along = norm([s, 0.35 - u * 0.65, 0.1]);
      const pts = [mad(root, g, 0.2), mad(mad(root, along, 3), g, 0.8), mad(mad(root, along, 6), g, 0.7)];
      out.strand(pts, [g, g, g], r());
    }
  }
  for (const c of EYES) {
    for (let i = 0; i < 70; i++) {
      const u = r.range(-0.92, 0.92);
      const a = u * 1.05;
      const x = c[0] + Math.sin(a) * (EYE_R + 1.2);
      const y = c[1] + 1.4 + 0.05 * (x - c[0]) * Math.sign(c[0]) - 0.012 * (x - c[0]) ** 2;
      const rad = Math.sqrt(Math.max(1, (EYE_R + 1.6) ** 2 - (x - c[0]) ** 2 - (y - c[1]) ** 2));
      const root = [x, y, c[2] - rad];
      const dir = norm([Math.sin(a) * 0.6, -0.55, -1]);
      const L = r.range(3.4, 6) * (1 - Math.abs(u) * 0.35);
      out.strand([root, mad(root, dir, L * 0.55), add(mad(root, dir, L), [0, L * 0.18, 0])], [dir, dir, dir], r() * 0.3);
    }
  }
  return out.geometry();
}
export { surfaceTools, len, dot, cross };
