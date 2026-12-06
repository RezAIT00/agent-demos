// Things every country needs: rocks, cut-away chambers, street loops, crowds,
// utility lines and small scatter helpers.
import * as THREE from 'three';
import { Geo, M } from '../geo.js';
import { S, C, cable, spiceCone, crate, pot, sack, awning } from '../kit.js';
import { fadeRange } from '../instances.js';
import { propMaterial } from '../../render/props.js';
import { Path, ACT } from '../life.js';
import { CAVITIES } from '../cavities.js';
import { HALF_ANGLE } from '../../config.js';
import { rng, noise2, fbm, TAU, lerp, clamp } from '../../lib/math.js';

// ---- instanced boulders -----------------------------------------------------
function rockGeometry(seed, detail, moss = 0) {
  const base = new THREE.IcosahedronGeometry(1, detail);
  const pos = base.attributes.position;
  const r = rng(seed);
  const planes = [];
  for (let i = 0; i < 9; i++) {
    const n = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    planes.push([n, r.range(0.55, 0.92)]);
  }
  const v = new THREE.Vector3();
  const pts = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let k = 1 + noise2(v.x * 1.9 + seed, v.y * 1.9 + v.z) * 0.28 + noise2(v.z * 4.1, v.x * 4.1 + v.y * 3.0) * 0.09;
    for (const [n, d] of planes) {
      const along = v.dot(n) * k;
      if (along > d) k *= d / along;
    }
    pts.push([v.x * k, v.y * k * 0.72, v.z * k]);
  }
  const g = new Geo();
  g.style({ c: [1, 1, 1], m: M.ROCK, p: moss });
  // faceted shading keeps edges crisp up close
  const idx = base.index ? base.index.array : null;
  const n = idx ? idx.length : pos.count;
  for (let i = 0; i < n; i += 3) {
    const a = pts[idx ? idx[i] : i], b = pts[idx ? idx[i + 1] : i + 1], c = pts[idx ? idx[i + 2] : i + 2];
    g.triangle(a, b, c);
  }
  return g.build();
}

export function defineRocks(world) {
  const mk = (name, seed, moss) => {
    const levels = [[0, 90, 48, 0b0011], [90, 420, 128, 0b0010], [420, 2600, 400, 0]].map(([near, far, cell, shadow], i) => ({
      geometry: rockGeometry(seed, [3, 1, 0][i], moss), near, far, cell, shadow, size: 3,
      material: propMaterial({ instanced: true, lod: fadeRange(near, far) }),
    }));
    world.defineSet(name, levels);
  };
  mk('rock', 5, 0);
  mk('rock2', 9, 0);
  mk('mossrock', 13, 0.85);
}

// instance a boulder (colour is linear albedo, size = radius in metres)
export function rock(ctx, x, z, size, color, { kind = 'rock', y = null, sink = 0.3, squash = 1, yaw = null } = {}) {
  const yy = (y ?? ctx.h(x, z)) - size * sink * 0.5;
  ctx.add(kind, x, yy, z, yaw ?? ctx.rng() * TAU, [size, size * squash * ctx.rng.range(0.75, 1.2), size * ctx.rng.range(0.8, 1.2)], color);
}

// a dry-stone wall laid stone by stone along a polyline of [x, z]
export function dryWall(ctx, pts, { h = 0.9, color = [0.15, 0.14, 0.125], size = 0.34 } = {}) {
  const r = ctx.rng;
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const courses = Math.max(2, Math.round(h / (size * 0.85)));
    for (let c = 0; c < courses; c++) {
      const n = Math.ceil(len / (size * 1.35));
      for (let i = 0; i < n; i++) {
        const t = (i + (c % 2) * 0.5 + r.range(-0.15, 0.15)) / n;
        const x = lerp(ax, bx, t), z = lerp(az, bz, t);
        const k = r.range(0.8, 1.15);
        rock(ctx, x + r.range(-0.07, 0.07), z + r.range(-0.07, 0.07), size * k * (1 - c * 0.07), [color[0] * k, color[1] * k, color[2] * k], { y: ctx.h(x, z) + (c + 0.45) * (h / courses), sink: 0.05, squash: 0.62, kind: i % 3 === 0 ? 'rock2' : 'rock' });
      }
    }
  }
}

// ---- cut-away chambers ------------------------------------------------------
export function cavityFrame(w) {
  const c = CAVITIES.find((q) => q.w === w);
  if (!c) return null;
  const sn = Math.sin(HALF_ANGLE), cs = Math.cos(HALF_ANGLE);
  const side = c.face === 'A' ? -1 : 1;
  const s = c.x / cs;
  const px = s * cs, pz = side * s * sn;
  const nx = -sn, nz = side * cs;                     // outward normal
  const yaw = Math.atan2(nx, nz);                     // local +z = outward
  return {
    ...c, px, pz, nx, nz, yaw,
    // chamber space: u lateral, v height relative to the centre, d metres into the wedge
    pt(u, v, d) { return [px + Math.cos(yaw) * u - nx * d, c.y + v, pz - Math.sin(yaw) * u - nz * d]; },
    run(geo, fn) { geo.at(px, c.y, pz, yaw, () => fn(geo)); },
  };
}

// natural cave shell seen from the opening: inward-facing, with a flattish floor
export function caveShell(g, f, style, { seed = 3, grow = 1.38, floor = -0.72 } = {}) {
  const NA = 72, ND = 30;
  const ring = [];
  for (let j = 0; j <= ND; j++) {
    const t = j / ND;
    const d = 0.05 + t * f.depth;
    const shrink = Math.sqrt(Math.max(0.0, 1 - Math.pow(t, 3.2) * 0.86));
    const pts = [];
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * TAU;
      const wob = 1 + noise2(Math.cos(a) * 2.3 + seed + t * 3, Math.sin(a) * 2.3 + t * 2) * 0.17 + noise2(a * 5.1 + seed, t * 9) * 0.07 + noise2(Math.cos(a) * 9 + t * 11, Math.sin(a) * 9 + seed) * 0.035;
      let u = Math.cos(a) * f.hw * grow * shrink * wob;
      let v = Math.sin(a) * f.hh * grow * shrink * wob;
      const fl = f.hh * floor + noise2(u * 0.35 + seed, d * 0.35) * 0.55;
      if (v < fl) v = fl;
      pts.push([u, v, -d]);
    }
    ring.push(pts);
  }
  g.style(style);
  // smooth-shaded, so the walls read as rock and not as facets
  g.loft(ring.map((r) => r.slice(0, NA)), { closed: true, caps: false, smooth: true });
  // collar just behind the face so the ragged opening can never show through the rock
  const collar = ring[0].map(([u, v]) => {
    const a = Math.atan2(v / f.hh, u / f.hw);
    return [Math.cos(a) * f.hw * 1.75, Math.sin(a) * f.hh * 1.75, -0.25];
  });
  const mouth = ring[0].map(([u, v]) => [u, v, -0.25]);
  for (let i = 0; i < NA; i++) {
    g.quad(mouth[i], collar[i], collar[i + 1], mouth[i + 1]);
    g.quad(mouth[i + 1], collar[i + 1], collar[i], mouth[i]);
  }
  // the back closes as a rough dome, ring inside ring, so no spokes show
  const back = ring[ND];
  const NB = 14;
  const dome = [back.slice(0, NA)];
  for (let j = 1; j <= NB; j++) {
    const t = j / NB, k = 1 - t;
    dome.push(back.slice(0, NA).map(([u, v]) => {
      const uu = u * k, vv = v * k;
      const bump = noise2(uu * 0.55 + seed * 3, vv * 0.55) * 1.1 + noise2(uu * 1.7, vv * 1.7 + seed) * 0.4 + noise2(uu * 4.3 + seed, vv * 4.3) * 0.12;
      return [uu, vv, -(f.depth + Math.sin(t * Math.PI * 0.5) * 1.4 + bump * Math.min(1, t * 4) * Math.min(1, k * 3 + 0.15))];
    }));
  }
  g.loft(dome, { closed: true, caps: false, smooth: true });
}

// square-cut room: floor, ceiling, back and side walls facing inward
export function roomShell(g, f, styles, { margin = 0.5 } = {}) {
  const W = f.hw + margin, H = f.hh + margin, D = f.depth;
  g.style(styles.floor);
  g.quad([-W, -f.hh, -0.02], [W, -f.hh, -0.02], [W, -f.hh, -D], [-W, -f.hh, -D]);
  g.style(styles.ceil || styles.wall);
  g.quad([-W, f.hh, -D], [W, f.hh, -D], [W, f.hh, -0.02], [-W, f.hh, -0.02]);
  g.style(styles.back || styles.wall);
  g.quad([-W, -H, -D], [W, -H, -D], [W, H, -D], [-W, H, -D]);
  g.style(styles.wall);
  g.quad([-W, -H, -0.02], [-W, -H, -D], [-W, H, -D], [-W, H, -0.02]);
  g.quad([W, -H, -D], [W, -H, -0.02], [W, H, -0.02], [W, H, -D]);
}

export function chamberLamp(ctx, f, u, v, d, color, radius, intensity) {
  const [x, y, z] = f.pt(u, v, d);
  ctx.lamp(x, y + 1.6, z, color, radius, intensity);
}

// ---- routes and crowds ------------------------------------------------------
// closed loop up one side of a street and back down the other, so nobody ever pops
export function streetLoop(pts, off) {
  const side = (s) => pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [p[0] - (dz / l) * off * s, p[1] + (dx / l) * off * s];
  });
  return side(1).concat(side(-1).reverse());
}

export function linePoints(line, step = 12, from = 0, to = null) {
  const end = to ?? line.length;
  const n = Math.max(2, Math.ceil((end - from) / step));
  const o = {};
  const out = [];
  for (let i = 0; i <= n; i++) {
    line.at(from + ((end - from) * i) / n, o);
    out.push([o.x, o.z]);
  }
  return out;
}

export function ovalPoints(cx, cz, rx, rz, n = 14, jitter = 0, seed = 1) {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + (r() - 0.5) * jitter;
    out.push([cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]);
  }
  return out;
}

// n travellers spread along one path
export function stroll(life, ctx, kinds, path, n, { speed = [0.9, 1.5], lane = 1.0, act = null, tints = null, yOff = 0, category = 'p' } = {}) {
  const r = ctx.rng;
  for (let i = 0; i < n; i++) {
    const kind = r.pick(kinds);
    life.walk(ctx, kind, path, {
      category, speed: r.range(speed[0], speed[1]), lane: r.range(-lane, lane), act, yOff,
      offset: ((i + r() * 0.7) / n) * path.length * (path.closed ? 1 : 2), tint: tints ? r.pick(tints) : null,
    });
  }
}

// n people standing about within a radius (or box), facing random ways or a target
export function mill(life, ctx, kinds, x, z, rx, rz, n, { y = null, act = ACT.idle, face = null, tints = null, spread = 0.7 } = {}) {
  const r = ctx.rng;
  for (let i = 0; i < n; i++) {
    const px = x + r.range(-rx, rx), pz = z + r.range(-rz, rz);
    const py = typeof y === 'function' ? y(px, pz) : y;
    const yaw = face ? Math.atan2(-(face[1] - pz), face[0] - px) + r.range(-spread, spread) * 0.5 : r() * TAU;
    life.person(ctx, r.pick(kinds), px, py, pz, yaw, { act: Array.isArray(act) ? r.pick(act) : act, tint: tints ? r.pick(tints) : null });
  }
}

// utility poles with sagging wires along a polyline
export function poleLine(ctx, pts, { h = 9, gap = 24, wires = 3, color = [0.2, 0.17, 0.14], y = null, transformer = 0.3 } = {}) {
  const posts = [];
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / gap));
    for (let i = s === 0 ? 0 : 1; i <= n; i++) posts.push([lerp(ax, bx, i / n), lerp(az, bz, i / n), Math.atan2(-(bz - az), bx - ax)]);
  }
  for (let i = 0; i < posts.length; i++) {
    const [x, z, yaw] = posts[i];
    const yy = y ?? ctx.h(x, z);
    const g = ctx.detail(x, z);
    g.style(S(color, M.CONCRETE));
    g.cylinder(x, yy - 0.3, z, 0.17, 0.12, h + 0.3, 8, true);
    g.at(x, yy, z, yaw, () => {
      g.style(S(C.darkSteel, M.METAL));
      g.box(0, h - 0.35, 0, 0.09, 0.09, 1.5);
      g.box(0, h - 0.95, 0, 0.09, 0.08, 1.1);
      g.style(S(C.white, M.PAINT, 0.25));
      for (const s of [-0.65, 0, 0.65]) g.cylinder(0, h - 0.26, s, 0.045, 0.035, 0.12, 6);
      if (ctx.rng() < transformer) { g.style(S(C.steel, M.METAL)); g.cylinder(0.3, h - 2.2, 0, 0.27, 0.27, 0.8, 10); }
    });
    ctx.cyl(x, z, 0.3, yy + h);
    if (i < posts.length - 1) {
      const [x2, z2] = posts[i + 1];
      const y2 = y ?? ctx.h(x2, z2);
      const dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz) || 1;
      const ox = -dz / l, oz = dx / l;
      for (let k = 0; k < wires; k++) {
        const o = (k - (wires - 1) / 2) * 0.65;
        cable(g, [x + ox * o, yy + h - 0.18, z + oz * o], [x2 + ox * o, y2 + h - 0.18, z2 + oz * o], 0.45, 0.012);
      }
      cable(g, [x, yy + h - 1.5, z], [x2, y2 + h - 1.5, z2], 0.6, 0.022);
    }
  }
}

export const onFace = (w, face, x) => {
  const sn = Math.sin(HALF_ANGLE), cs = Math.cos(HALF_ANGLE);
  const side = face === 'A' ? -1 : 1;
  return [x, side * x * (sn / cs)];
};

const SPICES = [[0.52, 0.025, 0.008], [0.72, 0.42, 0.01], [0.6, 0.16, 0.008], [0.2, 0.1, 0.03], [0.05, 0.12, 0.02], [0.02, 0.05, 0.3], [0.4, 0.02, 0.18], [0.55, 0.5, 0.38]];
const FRUIT = [[0.7, 0.2, 0.01], [0.6, 0.02, 0.015], [0.65, 0.5, 0.02], [0.12, 0.28, 0.02], [0.16, 0.02, 0.1]];

// a market stall: table of wares under a striped awning, front facing local +z
export function stall(ctx, x, z, yaw, { goods = 'spice', w = 3.2, y = null, cloth = null, seed = null } = {}) {
  const r = seed ? rng(seed) : ctx.rng;
  const yy = y ?? ctx.h(x, z);
  const d = ctx.detail(x, z), m = ctx.micro(x, z);
  const col = cloth || r.pick([[0.55, 0.05, 0.03], [0.03, 0.14, 0.38], [0.65, 0.36, 0.02], [0.03, 0.24, 0.16], [0.5, 0.04, 0.22], [0.62, 0.55, 0.4]]);
  ctx.block(x, z, w / 2 + 0.2, 1.3, yaw, yy + 2.8);
  d.at(x, yy, z, yaw, () => {
    awning(d, 0, 2.75, -0.7, w + 0.4, 2.0, 0.55, S(col, M.FABRIC, r.chance(0.5) ? r.range(0.2, 0.7) : 0), { poles: true });
    d.style(S(C.darkWood, M.WOOD));
    for (const s of [-1, 1]) d.box(s * (w / 2 + 0.1), 0, -0.7, 0.08, 2.75, 0.08);
    d.style(S(C.wood, M.BOARDS, 1));
    d.box(0, 0.74, 0.2, w, 0.08, 1.0);
    d.box(0, 0.0, -0.2, w, 0.74, 0.06);
    for (const s of [-1, 1]) d.box(s * (w / 2 - 0.1), 0, 0.55, 0.08, 0.74, 0.08);
  });
  m.at(x, yy, z, yaw, () => {
    const n = Math.floor(w / 0.52);
    if (goods === 'spice') {
      for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) m.at(-w / 2 + 0.3 + i * 0.52, 0.82, -0.02 + k * 0.45, 0, () => spiceCone(m, r.pick(SPICES), 0.17, r.range(0.22, 0.36)));
      for (let i = 0; i < 4; i++) m.at(r.range(-w / 2, w / 2), 0, r.range(0.95, 1.2), 0, () => sack(m, r.range(0.8, 1.1), [0.42, 0.3, 0.16], r.pick(SPICES)));
    } else if (goods === 'fruit') {
      for (let i = 0; i < n; i++) {
        const cx = -w / 2 + 0.3 + i * 0.52;
        m.at(cx, 0.82, 0.2, 0, () => crate(m, 0.46, 0.16, 0.7));
        const f = r.pick(FRUIT);
        for (let k = 0; k < 22; k++) {
          m.style(S(f, M.PLAIN, 0.45));
          m.sphere(cx + r.range(-0.17, 0.17), 1.0 + (k > 14 ? 0.1 : 0), 0.2 + r.range(-0.28, 0.28), 0.065, 0.065, 0.065, 7, 5);
        }
      }
      for (let i = 0; i < 3; i++) m.at(r.range(-w / 2, w / 2), 0, 1.05, 0, () => crate(m, 0.55, 0.32, 0.4));
    } else if (goods === 'brass') {
      for (let i = 0; i < n * 2; i++) {
        const px = r.range(-w / 2 + 0.15, w / 2 - 0.15), pz = r.range(-0.15, 0.55), s = r.range(0.5, 1.0);
        m.style(S([0.85, 0.55, 0.17], M.GOLD, 0.32));
        m.lathe(px, 0.82, pz, r.chance(0.5)
          ? [[0.1 * s, 0], [0.04 * s, 0.06 * s], [0.14 * s, 0.2 * s], [0.12 * s, 0.34 * s], [0.04 * s, 0.4 * s], [0.07 * s, 0.5 * s]]
          : [[0.07 * s, 0], [0.18 * s, 0.1 * s], [0.2 * s, 0.14 * s], [0.02 * s, 0.17 * s], [0.02 * s, 0.34 * s]], 10);
      }
      for (let i = 0; i < 5; i++) {
        const px = -w / 2 + 0.3 + i * (w - 0.6) / 4;
        m.style(S([0.85, 0.55, 0.17], M.GOLD, 0.35));
        m.tube([[px, 2.2, 0.5], [px, 1.95, 0.5]], 0.006, 4);
        m.style(S([1.0, 0.6, 0.2], M.LANTERN, 3, 0.55));
        m.lathe(px, 1.62, 0.5, [[0.02, 0], [0.12, 0.08], [0.13, 0.2], [0.05, 0.3], [0.01, 0.34]], 8);
      }
    } else if (goods === 'pots') {
      for (let i = 0; i < n * 2; i++) m.at(r.range(-w / 2 + 0.15, w / 2 - 0.15), 0.82, r.range(-0.15, 0.55), 0, () => pot(m, r.range(0.35, 0.65), S(r.pick([C.terracotta, [0.55, 0.3, 0.14], [0.08, 0.18, 0.28]]), M.PLAIN, 0.7)));
      for (let i = 0; i < 8; i++) m.at(r.range(-w / 2, w / 2), 0, r.range(0.9, 1.5), 0, () => pot(m, r.range(0.7, 1.2), S(C.terracotta, M.PLAIN, 0.8)));
    } else {
      // bolts of cloth and hanging lengths
      for (let i = 0; i < n * 3; i++) {
        m.style(S(r.pick([[0.75, 0.02, 0.12], [0.85, 0.3, 0.005], [0.02, 0.3, 0.16], [0.02, 0.12, 0.55], [0.55, 0.01, 0.35], [0.9, 0.55, 0.01]]), M.FABRIC, r.chance(0.3) ? 0.4 : 0));
        m.box(-w / 2 + 0.3 + (i % n) * 0.52, 0.82 + Math.floor(i / n) * 0.1, 0.2, 0.46, 0.095, 0.6);
      }
      for (let i = 0; i < 6; i++) {
        const px = -w / 2 + 0.25 + (i * (w - 0.5)) / 5;
        m.style(S(r.pick([[0.75, 0.02, 0.12], [0.85, 0.3, 0.005], [0.02, 0.3, 0.16], [0.55, 0.01, 0.35], [0.9, 0.55, 0.01], [0.02, 0.38, 0.4]]), M.FABRIC, 0, 0, 0.0));
        const i0 = m.count;
        m.card([px - 0.2, 1.15, -0.55], [px + 0.2, 1.15, -0.55], [px + 0.2, 2.3, -0.6], [px - 0.2, 2.3, -0.6]);
        for (const q of [0, 1, 4, 5]) m.mat[(i0 + q) * 4 + 3] = 0.12;
      }
    }
  });
}
