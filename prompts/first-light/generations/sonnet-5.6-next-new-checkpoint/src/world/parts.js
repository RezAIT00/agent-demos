// Reusable detail pieces shared by the ship and the yard.
import * as THREE from 'three';
import { G, Builder } from './kit.js';
import { trs, V } from './util.js';
import { WARM, COOL } from './materials.js';

const _up = new THREE.Vector3(0, 1, 0);

// A row of lit windows from a to b on a surface facing `n`.
export function windowRow(lightKit, frameKit, M, r, a, b, n, opts = {}) {
  const { w = 1.1, h = 0.6, spacing = 2.0, color = WARM, density = 0.75, appear = 0, frameMat = M.hullDark } = opts;
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  d.divideScalar(len);
  const normal = n.clone().normalize();
  const up = new THREE.Vector3().crossVectors(normal, d).normalize();
  const rot = new THREE.Matrix4().makeBasis(d, up, new THREE.Vector3().crossVectors(d, up));
  const count = Math.max(1, Math.floor(len / spacing));
  const step = len / count;
  let run = r() < density;
  for (let i = 0; i < count; i++) {
    if (r() < 0.22) run = r() < density;
    const p = a.clone().addScaledVector(d, (i + 0.5) * step);
    const m = rot.clone().setPosition(p.clone().addScaledVector(normal, 0.04));
    frameKit.add(G.box(), frameMat, m.clone().multiply(trs([0, 0, 0], [w + 0.34, h + 0.3, 0.1])));
    if (!run) continue;
    const lm = rot.clone().setPosition(p.clone().addScaledVector(normal, 0.1));
    const world = p.clone().applyMatrix4(lightKit.top);
    lightKit.add(G.box(), M.window, lm.multiply(trs([0, 0, 0], [w, h, 0.09])), {
      color: color.clone().multiplyScalar(r.range(0.45, 1.05)),
      lamp: [world.x, r(), appear, 0],
    });
  }
}

// A box with lit windows along its +Z and -Z walls.
export function deckBlock(kit, lightKit, M, r, center, size, opts = {}) {
  const { mat = M.hullLight, rows = 2, color = null, roofClutter = 6, appear = 0, greeble = true } = opts;
  const [cx, cy, cz] = center;
  const [sx, sy, sz] = size;
  kit.chamfer(mat, [cx, cy, cz], [sx, sy, sz]);
  kit.chamfer(M.hullTrim, [cx, cy + sy / 2 + 0.12, cz], [sx * 0.96, 0.3, sz * 0.96]);
  kit.chamfer(M.hullDark, [cx, cy - sy / 2 + 0.25, cz], [sx * 1.015, 0.5, sz * 1.015]);
  for (let i = 0; i < rows; i++) {
    const y = cy - sy / 2 + (sy * (i + 0.8)) / (rows + 0.55);
    const c = color || ((i + Math.floor(cx / 30)) % 3 === 0 ? COOL : WARM);
    for (const s of [1, -1]) {
      windowRow(lightKit, kit, M, r, V(cx - sx * 0.44, y, cz + (s * sz) / 2), V(cx + sx * 0.44, y, cz + (s * sz) / 2), V(0, 0, s), {
        color: c,
        appear,
        h: Math.min(0.62, sy * 0.18),
      });
    }
  }
  // wall ribs
  for (let x = cx - sx / 2 + 2; x < cx + sx / 2 - 1; x += r.range(4, 7)) {
    for (const s of [1, -1]) kit.box(M.hullTrim, [x, cy, cz + s * (sz / 2 + 0.08)], [0.32, sy * 0.92, 0.2]);
  }
  roofDetail(kit, M, r, [cx, cy + sy / 2 + 0.25, cz], [sx * 0.86, sz * 0.8], roofClutter);
  if (!greeble) return;
  // deck ledges give the walls a floor-by-floor rhythm
  for (let i = 1; i <= rows; i++) {
    const y = cy - sy / 2 + (sy * (i + 0.28)) / (rows + 0.55);
    kit.box(M.hullTrim, [cx, y, cz], [sx + 0.5, 0.14, sz + 0.5]);
  }
  // end walls: windows, risers and a hatch
  for (const s of [1, -1]) {
    const x = cx + (s * sx) / 2;
    for (let i = 0; i < rows; i++) {
      const y = cy - sy / 2 + (sy * (i + 0.8)) / (rows + 0.55);
      windowRow(lightKit, kit, M, r, V(x, y, cz - sz * 0.4), V(x, y, cz + sz * 0.4), V(s, 0, 0), { color: color || WARM, appear, h: Math.min(0.55, sy * 0.16), density: 0.5 });
    }
    for (const f of [-0.46, 0.44, 0.47]) kit.beam(M.copper, [x + s * 0.28, cy - sy / 2, cz + sz * f], [x + s * 0.28, cy + sy / 2, cz + sz * f], 0.13, 6);
    kit.chamfer(M.hullDark, [x + s * 0.18, cy - sy / 2 + 1.2, cz + r.range(-sz * 0.2, sz * 0.2)], [0.3, 2.2, 1.4]);
  }
  // wall-mounted boxes, vents and ducts
  const count = Math.round((sx * sy) / 22);
  for (const s of [1, -1]) {
    const z = cz + s * (sz / 2);
    for (let i = 0; i < count; i++) {
      const x = cx + r.range(-sx * 0.46, sx * 0.46);
      const y = cy + r.range(-sy * 0.45, sy * 0.45);
      const kind = r();
      if (kind < 0.55) kit.chamfer(r.pick([M.hullTrim, M.hullDark, M.frame]), [x, y, z + s * 0.17], [r.range(0.35, 1.5), r.range(0.25, 0.8), r.range(0.18, 0.45)]);
      else if (kind < 0.75) for (let k = 0; k < 4; k++) kit.box(M.hullDark, [x, y - 0.4 + k * 0.26, z + s * 0.1], [1.3, 0.11, 0.18]);
      else if (kind < 0.9) kit.beam(r() < 0.5 ? M.copper : M.hullTrim, [x - r.range(0.5, 2), y, z + s * 0.3], [x + r.range(0.5, 2), y, z + s * 0.3], 0.1, 6);
      else kit.sphere(M.hullLight, [x, y, z], r.range(0.25, 0.55), null, 10, 8);
    }
  }
  // guard rail round the roof
  const top = cy + sy / 2 + 0.25;
  const hx = sx * 0.47;
  const hz = sz * 0.47;
  const corners = [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
  ];
  for (let e = 0; e < 4; e++) {
    const [ax, az] = corners[e];
    const [bx, bz] = corners[(e + 1) % 4];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.1));
    for (let i = 0; i < n; i++) {
      const f = i / n;
      kit.beam(M.frame, [cx + ax + (bx - ax) * f, top, cz + az + (bz - az) * f], [cx + ax + (bx - ax) * f, top + 1.05, cz + az + (bz - az) * f], 0.05, 5);
    }
    kit.beam(M.frame, [cx + ax, top + 1.05, cz + az], [cx + bx, top + 1.05, cz + bz], 0.06, 5);
  }
}

// Hatches, boxes, ducts, pipes and whips scattered over a flat roof.
export function roofDetail(kit, M, r, origin, [sx, sz], count) {
  const [cx, cy, cz] = origin;
  for (let i = 0; i < count; i++) {
    const x = cx + r.range(-sx / 2, sx / 2);
    const z = cz + r.range(-sz / 2, sz / 2);
    const kind = r();
    if (kind < 0.42) {
      const h = r.range(0.3, 1.2);
      kit.chamfer(r.pick([M.hullTrim, M.hullDark, M.frame]), [x, cy + h / 2, z], [r.range(0.6, 2.6), h, r.range(0.5, 2)]);
    } else if (kind < 0.56) {
      const rad = r.range(0.35, 0.9);
      kit.add(G.cyl(16), M.hullTrim, trs([x, cy + 0.18, z], [rad, 0.36, rad]));
      kit.add(G.cyl(10), M.hullDark, trs([x, cy + 0.42, z], [rad * 0.5, 0.14, rad * 0.5]));
    } else if (kind < 0.7) {
      const len = r.range(2, 6);
      const rad = r.range(0.1, 0.26);
      kit.beam(r() < 0.4 ? M.copper : M.hullTrim, [x - len / 2, cy + 0.35, z], [x + len / 2, cy + 0.35, z], rad, 8);
      kit.box(M.hullDark, [x - len / 2, cy + 0.2, z], [0.3, 0.45, 0.45]);
      kit.box(M.hullDark, [x + len / 2, cy + 0.2, z], [0.3, 0.45, 0.45]);
    } else if (kind < 0.82) {
      const h = r.range(1.4, 5);
      kit.beam(M.frame, [x, cy, z], [x, cy + h, z], 0.06, 5);
      kit.box(M.hullDark, [x, cy + 0.2, z], [0.45, 0.4, 0.45]);
    } else if (kind < 0.9) {
      kit.dome(r() < 0.4 ? M.foil : M.hullLight, [x, cy, z], r.range(0.5, 1.2));
    } else {
      for (let s = 0; s < 5; s++) kit.box(M.hullDark, [x - 1 + s * 0.48, cy + 0.18, z], [0.2, 0.36, 1.5]);
    }
  }
}

// Parabolic dish on a yoke, facing `dir`.
export function dish(kit, M, pos, radius, dir) {
  const d = dir.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(_up, d);
  const base = new THREE.Matrix4().compose(pos, q, V(1, 1, 1));
  kit.push(base);
  kit.add(dishGeometry(), M.white, trs([0, 0, 0], [radius, radius, radius]));
  kit.torus(M.hullTrim, [0, radius * 0.25, 0], radius, radius * 0.035, [Math.PI / 2, 0, 0], null, 32);
  for (let a = 0; a < 3; a++) {
    const t = (a / 3) * Math.PI * 2;
    kit.beam(M.frame, [Math.cos(t) * radius * 0.95, radius * 0.24, Math.sin(t) * radius * 0.95], [0, radius * 0.75, 0], radius * 0.02, 5);
  }
  kit.box(M.hullDark, [0, radius * 0.75, 0], [radius * 0.14, radius * 0.14, radius * 0.14]);
  kit.add(G.cyl(10), M.hullDark, trs([0, -radius * 0.22, 0], [radius * 0.14, radius * 0.45, radius * 0.14]));
  kit.pop();
}

let _dish = null;
function dishGeometry() {
  if (_dish) return _dish;
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector2(Math.max(0.001, t), 0.25 * t * t));
  }
  for (let i = 10; i >= 0; i--) {
    const t = i / 10;
    pts.push(new THREE.Vector2(Math.max(0.001, t * 0.99), 0.25 * t * t - 0.045));
  }
  _dish = new THREE.LatheGeometry(pts, 36);
  _dish.computeVertexNormals();
  return _dish;
}

// Prism along X with an arbitrary cross-section at each end: [[z, y], ...] (CCW looking from +X).
export function prism(x0, sec0, x1, sec1, caps = true) {
  const B = new Builder();
  const n = sec0.length;
  const P = (x, p) => new THREE.Vector3(x, p[1], p[0]);
  // signed area decides the winding
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = sec0[i];
    const b = sec0[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const flip = area > 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const q = [P(x0, sec0[i]), P(x1, sec1[i]), P(x1, sec1[j]), P(x0, sec0[j])];
    if (!flip) q.reverse();
    B.quad(q[0], q[1], q[2], q[3]);
  }
  if (caps) {
    for (let i = 1; i < n - 1; i++) {
      const a = [P(x1, sec1[0]), P(x1, sec1[i]), P(x1, sec1[i + 1])];
      const b = [P(x0, sec0[0]), P(x0, sec0[i + 1]), P(x0, sec0[i])];
      if (flip) {
        a.reverse();
        b.reverse();
      }
      B.tri(a[0], a[1], a[2]);
      B.tri(b[0], b[1], b[2]);
    }
  }
  return B.build(false);
}

export function octagon(cz, cy, halfZ, halfY, chamfer = 0.4) {
  const a = 1 - chamfer;
  return [
    [cz - halfZ * a, cy + halfY],
    [cz - halfZ, cy + halfY * a],
    [cz - halfZ, cy - halfY * a],
    [cz - halfZ * a, cy - halfY],
    [cz + halfZ * a, cy - halfY],
    [cz + halfZ, cy - halfY * a],
    [cz + halfZ, cy + halfY * a],
    [cz + halfZ * a, cy + halfY],
  ];
}
