// ───────────────────────────────────────────────────────────────────────────
// The land beyond the two city centres. 2025: a farm patchwork with working
// tractors and farmsteads, a floodlit sports park with a match on, a retail
// park full of cars and the stadium's coach park. 2200: ring farms with turning
// gantries, grown villages joined by lit paths, and stairways up the hill.
// ───────────────────────────────────────────────────────────────────────────
import { GM, OCC } from '../ground.js';
import { M } from '../mesh.js';
import { AT } from '../atlas.js';
import { Creature, palette } from '../rigs.js';
import { human, ANIM } from '../models.js';
import { swarm, SW } from '../swarm.js';
import { TAU, PI, lerp, rng } from '../util.js';
import { mover, propSet } from './common.js';
import { sedan, suv, van, bus } from './city_kit.js';
import { outline, futureCrowd } from './future_kit.js';
import { house } from './infra.js';

// ── shared ────────────────────────────────────────────────────────────────
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const CLEAR = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.PLAZA;

// level a rectangle, blending out over `blend` metres
function level(g, x0, z0, x1, z1, y, blend = 14) {
  g.edit(x0 - blend, z0 - blend, x1 + blend, z1 + blend, (x, z, h) => {
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    return d >= blend ? undefined : lerp(y, h, d / blend);
  });
}

// a thin painted line lying on level ground
function stripe(mb, x0, z0, x1, z1, y, w = 0.14) {
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * (w / 2), nz = (dx / l) * (w / 2);
  mb.quad([x0 - nx, y, z0 - nz], [x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz]);
}
const ring = (mb, cx, cz, r, y, n = 36, a0 = 0, a1 = TAU, w = 0.14) => {
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n);
    stripe(mb, cx + Math.cos(a) * r, cz + Math.sin(a) * r, cx + Math.cos(b) * r, cz + Math.sin(b) * r, y, w);
  }
};

// ══ 2025 ═══════════════════════════════════════════════════════════════════
const FARMS = [
  // x0, z0, x1, z1, furrow angle
  [-885, -500, -682, -196, 0.06], [-575, -755, -385, -662, 1.52], [434, -548, 626, -176, 0.04],
  [482, 598, 684, 738, 1.55], [-196, 772, 424, 884, 0.02], [-286, -892, 294, -822, 0.0],
  [646, -118, 874, 56, 1.5], [-884, 30, -716, 136, 0.18],
];
const STEADS = [[-700, -214, 1.57], [452, -196, -1.57], [-172, 800, 3.14], [700, 10, 0], [-552, -736, 0.4]];
const PITCH = { x: -360, z: 28, w: 68, l: 100 };
const COURTS = { x0: -405, z0: 116, x1: -312, z1: 150 };
const RETAIL = { x0: -540, z0: -330, x1: -420, z1: -144 };
const COACH = { x0: 442, z0: 252, x1: 556, z1: 318 };
const LEVEL = 3.15;

export function outerShape2025(S) {
  const g = S.ground;
  const r = rng(25100);
  level(g, -408, -36, -312, 90, LEVEL, 10);
  level(g, COURTS.x0, COURTS.z0, COURTS.x1, COURTS.z1, LEVEL, 6);
  level(g, RETAIL.x0, RETAIL.z0, RETAIL.x1, RETAIL.z1, 3.5, 24);
  level(g, COACH.x0, COACH.z0, COACH.x1, COACH.z1, 3.5, 12);
  // mown pitch in stripes
  g.paintPoly(GM.LAWN, rect(-406, -34, -314, 88), 1);
  for (let k = 0; k < 10; k += 2) g.paintPoly(GM.GRASS, rect(PITCH.x - PITCH.w / 2, PITCH.z - PITCH.l / 2 + k * 10, PITCH.x + PITCH.w / 2, PITCH.z - PITCH.l / 2 + (k + 1) * 10), 0.7);
  g.markRect(-360, 27, 47, 62, 0, OCC.BUILD);
  g.paintPoly(GM.PAVING, rect(COURTS.x0, COURTS.z0, COURTS.x1, COURTS.z1), 1);
  g.markRect((COURTS.x0 + COURTS.x1) / 2, (COURTS.z0 + COURTS.z1) / 2, (COURTS.x1 - COURTS.x0) / 2, (COURTS.z1 - COURTS.z0) / 2, 0, OCC.BUILD);
  for (const R of [RETAIL, COACH]) {
    g.paintPoly(GM.ASPHALT, rect(R.x0, R.z0, R.x1, R.z1), 1);
    g.markRect((R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2, (R.x1 - R.x0) / 2, (R.z1 - R.z0) / 2, 0, OCC.BUILD);
  }
  // the lane out to the retail park
  g.paintLine(GM.ASPHALT, [[-420, -196], [-392, -186], [-362, -150], [-344, -96], [-322, -44]], 8, 1);
  g.markLine([[-420, -196], [-392, -186], [-362, -150], [-344, -96], [-322, -44]], 5, OCC.ROAD);
  // farmyards first, so the fields keep off them
  S.steads = [];
  for (const [x, z, yaw] of STEADS) {
    if (!g.freeRect(x, z, 22, 18, 0, OCC.WATER | OCC.ROAD | OCC.BUILD)) continue;
    const y = g.height(x, z);
    g.flattenCircle(x, z, 27, y, 14);
    g.paintBlob(GM.GRAVEL, x, z, 30, 0.95);
    g.markCircle(x, z, 35, OCC.BUILD);
    S.steads.push({ x, z, yaw, y });
  }
  // irregular parcels: a jittered lattice whose corners neighbouring fields share
  S.plots = [];
  for (const [x0, z0, x1, z1, ang] of FARMS) {
    const nx = Math.max(1, Math.round((x1 - x0) / 70)), nz = Math.max(1, Math.round((z1 - z0) / 82));
    const jx = Math.min(15, ((x1 - x0) / nx) * 0.22), jz = Math.min(15, ((z1 - z0) / nz) * 0.22);
    const P = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j) => [lerp(x0, x1, i / nx) + r.range(-jx, jx), lerp(z0, z1, j / nz) + r.range(-jz, jz)]));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const hull = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]];
        const cx = (hull[0][0] + hull[1][0] + hull[2][0] + hull[3][0]) / 4, cz = (hull[0][1] + hull[1][1] + hull[2][1] + hull[3][1]) / 4;
        const bx0 = Math.min(hull[0][0], hull[3][0]), bx1 = Math.max(hull[1][0], hull[2][0]);
        const bz0 = Math.min(hull[0][1], hull[1][1]), bz1 = Math.max(hull[2][1], hull[3][1]);
        if (!g.freeRect((bx0 + bx1) / 2, (bz0 + bz1) / 2, (bx1 - bx0) / 2, (bz1 - bz0) / 2, 0, CLEAR)) continue;
        const quad = hull.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz); return [lerp(x, cx, 3.2 / l), lerp(z, cz, 3.2 / l)]; });
        const crop = r.pick([1, 2, 2, 3, 4, 6, 1, 7, 3, 4]);
        const edge = Math.atan2(hull[1][1] - hull[0][1], hull[1][0] - hull[0][0]);
        const f = edge + (r() < 0.35 || Math.abs(ang) > 0.8 ? PI / 2 : 0);
        g.field(quad, f, crop);
        g.paintLine(GM.PATH, [...hull, hull[0]], 3.0, 0.85);
        // the largest square-on box inside, for bales and tractors
        S.plots.push({
          x0: Math.max(quad[0][0], quad[3][0]), x1: Math.min(quad[1][0], quad[2][0]),
          z0: Math.max(quad[0][1], quad[1][1]), z1: Math.min(quad[2][1], quad[3][1]),
          crop, ang: f, hull,
        });
      }
  }
}

function tractor(body) {
  return (m) => {
    m.set(M.PAINT, body);
    m.box(0.55, 0.85, 0, 2.2, 0.75, 1.0);
    m.box(1.5, 1.6, 0, 0.5, 0.12, 0.8);
    m.set(M.STEEL, 0x20242a);
    m.box(-0.1, 0.6, 0, 3.2, 0.3, 0.6);
    m.set(M.DARKGLASS, 0x305060, 0, 0, 0.12);
    m.box(-0.75, 1.6, 0, 1.35, 1.45, 1.3);
    m.set(M.PAINT, body);
    m.box(-0.75, 3.05, 0, 1.55, 0.14, 1.5);
    for (const s of [-1, 1]) for (const u of [-1.42, -0.08]) m.box(u, 1.6, s * 0.66, 0.07, 1.5, 0.07);
    m.set(M.STEEL, 0x30343a);
    m.cyl(0.9, 1.6, 0.35, 0.07, 0.07, 1.35, 8, true, true);
    for (const s of [-1, 1]) {
      m.set(M.PLAIN, 0x0c0c0e);
      m.tube([[-1.0, 0.85, s * 0.72], [-1.0, 0.85, s * 1.16]], 0.85, 18, true);
      m.tube([[1.45, 0.48, s * 0.62], [1.45, 0.48, s * 0.92]], 0.48, 14, true);
      m.set(M.PAINT, 0xe8c020);
      m.tube([[-1.0, 0.85, s * 1.16], [-1.0, 0.85, s * 1.19]], 0.42, 14, true);
      m.tube([[1.45, 0.48, s * 0.92], [1.45, 0.48, s * 0.95]], 0.22, 10, true);
    }
    // the drill it drags
    m.set(M.PAINT, 0x2c5c3a);
    m.box(-3.0, 0.55, 0, 0.8, 0.5, 4.2);
    m.beam([-1.9, 0.7, 0], [-2.7, 0.75, 0], 0.14);
    m.set(M.STEEL, 0x50565c);
    for (let k = -7; k <= 7; k++) m.beam([-3.2, 0.6, k * 0.28], [-3.5, 0.02, k * 0.28], 0.05);
  };
}

function farms2025(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = rng(25200);
  // hedgerows with the odd standard tree
  for (const p of S.plots) {
    const [c0, c1, , c3] = p.hull;
    const edges = [[c0[0], c0[1], c1[0], c1[1]]];
    if (r() < 0.6) edges.push([c0[0], c0[1], c3[0], c3[1]]);
    for (const [ax, az, bx, bz] of edges) {
      const n = Math.floor(Math.hypot(bx - ax, bz - az) / 2.1);
      for (let i = 0; i < n; i++) {
        const x = lerp(ax, bx, i / n) + r.range(-0.4, 0.4), z = lerp(az, bz, i / n) + r.range(-0.4, 0.4);
        if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD)) continue;
        if (i % 13 === 6) S.flora.add(r.pick(['oak', 'lime']), x, z, r.range(0.55, 0.85), r() * TAU);
        else if (r() < 0.82) S.flora.add('shrub', x, z, r.range(0.9, 1.7), r() * TAU);
      }
    }
  }
  // round bales on the stubble
  const bales = propSet(S, 'bale', (m, l) => {
    m.set(M.THATCH, 0xc8a048);
    m.tube([[0, 0.7, -0.6], [0, 0.7, 0.6]], 0.72, l ? 8 : 18, true);
    m.set(M.THATCH, 0x9a7830);
    for (const s of [-0.61, 0.61]) m.tube([[0, 0.7, s - 0.01], [0, 0.7, s + 0.01]], 0.3, l ? 6 : 12, true);
  }, { bands: [[0, 0, 120, 150], [120, 150, 520, 620]] });
  for (const p of S.plots) {
    if (p.crop !== 4) continue;
    const c = Math.cos(p.ang), s = Math.sin(p.ang);
    for (let u = -4; u <= 4; u++)
      for (let v = -3; v <= 3; v++) {
        const x = (p.x0 + p.x1) / 2 + u * 11 * c - v * 13 * s + r.range(-2, 2);
        const z = (p.z0 + p.z1) / 2 + u * 11 * s + v * 13 * c + r.range(-2, 2);
        if (x < p.x0 + 3 || x > p.x1 - 3 || z < p.z0 + 3 || z > p.z1 - 3 || r() < 0.45) continue;
        bales.add(x, z, r.range(0.9, 1.1), r() * TAU);
      }
  }
  // tractors working back and forth
  const working = S.plots.filter((p) => p.crop === 7 || p.crop === 2 || p.crop === 1).filter((_, i) => i % 4 === 0).slice(0, 8);
  working.forEach((p, k) => {
    const alongX = p.x1 - p.x0 > p.z1 - p.z0;
    const a = alongX ? [p.x0 + 6, lerp(p.z0, p.z1, 0.3 + 0.1 * (k % 4))] : [lerp(p.x0, p.x1, 0.3 + 0.1 * (k % 4)), p.z0 + 6];
    const b = alongX ? [p.x1 - 6, a[1]] : [a[0], p.z1 - 6];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    mover(S, tractor(k % 2 ? 0x1c7a34 : 0xc82818), (grp, t) => {
      const u = ((t * 2.4 + k * 17) % (len * 2)) / len;
      const q = u < 1 ? u : 2 - u;
      const x = lerp(a[0], b[0], q), z = lerp(a[1], b[1], q);
      grp.position.set(x, g.height(x, z), z);
      const dir = u < 1 ? 1 : -1;
      grp.rotation.y = Math.atan2(-(b[1] - a[1]) * dir, (b[0] - a[0]) * dir);
    }, { at: [(a[0] + b[0]) / 2, g.height(a[0], a[1]) + 2, (a[1] + b[1]) / 2], radius: len / 2 + 8, far: 900 });
  });
  // farmsteads: barn, twin silos, yard, parked tractor, stacked bales
  S.steads.forEach(({ x, z, y, yaw }, k) => {
    mb.push(x, y, z, yaw);
    mb.set(M.TIMBER, k % 2 ? 0x8a2a1c : 0x6a4a30);
    mb.box(-6, -0.3, -5, 17, 5.3, 10);
    mb.tri([-14.5, 5, -10], [-14.5, 5, 0], [-14.5, 8.6, -5]);
    mb.tri([2.5, 5, 0], [2.5, 5, -10], [2.5, 8.6, -5]);
    mb.set(M.CORRUGATED, 0x8a9096);
    mb.sheet([-15, 4.75, 0.5], [3, 4.75, 0.5], [3, 8.7, -5], [-15, 8.7, -5], [[0, 0], [18, 0], [18, 7], [0, 7]]);
    mb.sheet([3, 4.75, -10.5], [-15, 4.75, -10.5], [-15, 8.7, -5], [3, 8.7, -5], [[0, 0], [18, 0], [18, 7], [0, 7]]);
    mb.set(M.DARKGLASS, 0x14100c);
    mb.box(-6, 0, 0.02, 4.4, 4.0, 0.08);
    mb.set(M.TIMBER, 0xe8e0d0);
    for (const s of [-8.35, -3.65]) mb.box(s, 0, 0.08, 0.25, 4.1, 0.1);
    mb.box(-6, 4.05, 0.08, 4.95, 0.25, 0.1);
    mb.beam([-8.2, 0.1, 0.12], [-3.8, 3.9, 0.12], 0.14);
    mb.set(M.DARKGLASS, 0x14100c);
    mb.box(2.52, 5.6, -5, 0.08, 1.2, 1.4);
    for (const [sx, sz, sr, sh] of [[8, -6, 2.7, 12.5], [14, -5, 2.1, 9.5]]) {
      mb.set(M.CORRUGATED, 0xc0c6cc);
      mb.cyl(sx, -0.3, sz, sr, sr, sh, 22, false, true);
      mb.set(M.STEEL, 0xd8dce0);
      mb.ellipsoid(sx, sh - 0.3, sz, sr, sr * 0.55, sr, 22, 8);
      mb.set(M.STEEL, 0x70767c);
      for (let q = 2; q < sh - 0.5; q += 2.4) mb.tube(Array.from({ length: 23 }, (_, i) => { const a = (i / 22) * TAU; return [sx + Math.cos(a) * sr * 1.01, q, sz + Math.sin(a) * sr * 1.01]; }), 0.05, 4, false);
      mb.box(sx + sr + 0.1, 0, sz, 0.08, sh, 0.5);
    }
    mb.set(M.THATCH, 0xc8a048);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3 - (i > 1 ? 1 : 0); j++) mb.tube([[10 + i * 1.55, 0.7 + j * 1.25, 6], [10 + i * 1.55, 0.7 + j * 1.25, 7.2]], 0.72, 14, true);
    // yard fence
    mb.detail(1);
    mb.set(M.TIMBER, 0x7a5c3c);
    for (let u = -22; u <= 22; u += 2.4) {
      if (Math.abs(u) < 3.5) continue;
      mb.box(u, -0.2, 16, 0.14, 1.35, 0.14);
    }
    for (const [u0, u1] of [[-22, -3.5], [3.5, 22]]) for (const v of [0.55, 0.95]) mb.box((u0 + u1) / 2, v, 16, u1 - u0, 0.09, 0.07);
    mb.detail(0);
    mb.push(2.5, 0, 6.5, 0.5);
    tractor(k % 2 ? 0xc82818 : 0x1c7a34)(mb);
    mb.pop();
    mb.pop();
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const W = (u, v) => [x + c * u + s * v, z - s * u + c * v];
    const [hx, hz] = W(-15, 8.5);
    house(S, C, hx, hz, yaw, { farm: true });
    for (const [u, v] of [[-4, 4], [-3, 4.8], [7, 3], [0, 11]]) { const [px, pz] = W(u, v); C.P[r() < 0.5 ? 'stand' : 'talk'].place(px, pz, r() * TAU, 1, y); }
    for (let i = 0; i < 9; i++) { const [px, pz] = W(r.range(-22, 22), r.range(-16, -12)); S.flora.add(i % 3 ? 'oak' : 'pine', px, pz, r.range(0.6, 0.95), r() * TAU); }
    S.light(x, z, 20, 0xffc880, 0.25, 0);
  });
}

function sports2025(S, C) {
  const mb = S.mb;
  const r = rng(25300);
  const y = LEVEL + 0.03;
  const { x, z, w, l } = PITCH;
  const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - l / 2, Z1 = z + l / 2;
  mb.detail(1);
  mb.set(M.PAINT, 0xf2f4ee);
  stripe(mb, X0, Z0, X0, Z1, y); stripe(mb, X1, Z0, X1, Z1, y); stripe(mb, X0, Z0, X1, Z0, y); stripe(mb, X0, Z1, X1, Z1, y); stripe(mb, X0, z, X1, z, y);
  ring(mb, x, z, 9.15, y);
  mb.cyl(x, y - 0.01, z, 0.22, 0.22, 0.02, 10, true, false);
  for (const [gz, s] of [[Z0, 1], [Z1, -1]]) {
    for (const [hw, d] of [[20.15, 16.5], [9.16, 5.5]]) {
      stripe(mb, x - hw, gz, x - hw, gz + s * d, y); stripe(mb, x + hw, gz, x + hw, gz + s * d, y); stripe(mb, x - hw, gz + s * d, x + hw, gz + s * d, y);
    }
    mb.cyl(x, y - 0.01, gz + s * 11, 0.16, 0.16, 0.02, 8, true, false);
    ring(mb, x, gz + s * 11, 9.15, y, 16, s > 0 ? 0.64 : PI + 0.64, s > 0 ? PI - 0.64 : TAU - 0.64);
  }
  mb.detail(0);
  // goals with netting
  for (const [gz, s] of [[Z0, -1], [Z1, 1]]) {
    mb.set(M.PAINT, 0xf6f6f2);
    for (const gx of [x - 3.66, x + 3.66]) {
      mb.cyl(gx, LEVEL, gz, 0.07, 0.07, 2.44, 8, true, true);
      mb.beam([gx, LEVEL + 2.44, gz], [gx, LEVEL + 1.7, gz + s * 2.0], 0.05);
      mb.beam([gx, LEVEL + 1.7, gz + s * 2.0], [gx, LEVEL, gz + s * 2.0], 0.05);
    }
    mb.tube([[x - 3.66, LEVEL + 2.44, gz], [x + 3.66, LEVEL + 2.44, gz]], 0.07, 8, true);
    mb.detail(1);
    mb.set(M.NET, 0xe8e8e8);
    mb.sheet([x - 3.66, LEVEL, gz + s * 2], [x + 3.66, LEVEL, gz + s * 2], [x + 3.66, LEVEL + 1.7, gz + s * 2], [x - 3.66, LEVEL + 1.7, gz + s * 2], [[0, 0], [7.3, 0], [7.3, 1.7], [0, 1.7]]);
    mb.sheet([x - 3.66, LEVEL + 1.7, gz + s * 2], [x + 3.66, LEVEL + 1.7, gz + s * 2], [x + 3.66, LEVEL + 2.44, gz], [x - 3.66, LEVEL + 2.44, gz], [[0, 0], [7.3, 0], [7.3, 2.1], [0, 2.1]]);
    mb.detail(0);
  }
  // two sides, a referee and the keepers
  const side = (name, shirt, shorts, anim = 'run') => new Creature(S, name, human({ torso: 'shirt', hat: 'hair' }), ANIM[anim], { lods: 'person', pal: palette({ a: [shirt], b: [shorts] }) });
  const red = side('fbRed', 0xd02818, 0xf0f0ee), blue = side('fbBlue', 0x1848b0, 0x14161c);
  const ref = side('fbRef', 0x18181a, 0x18181a);
  const kit = [red, blue];
  const loop = (cx, cz, rad, n = 10) => S.paths.add(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; const k = 1 + r.range(-0.35, 0.35); return [cx + Math.cos(a) * rad * k, LEVEL, cz + Math.sin(a) * rad * k * 1.3]; }));
  const spots = [[-22, -30], [-8, -33], [8, -31], [22, -28], [-18, -10], [-4, -14], [10, -8], [24, -12], [-10, 6], [8, 12]];
  spots.forEach(([u, v], i) => {
    kit[0].walk(loop(x + u, z + v, r.range(3, 7)), 1, { speed: r.range(2.2, 3.8), spread: 0.2 });
    kit[1].walk(loop(x - u * 0.9, z - v + r.range(-4, 4), r.range(3, 7)), 1, { speed: r.range(2.2, 3.8), spread: 0.2 });
  });
  side('fbKeepR', 0xe8c818, 0x14161c, 'stand').place(x, Z0 + 1.5, -PI / 2, 1, LEVEL);
  side('fbKeepB', 0x28b070, 0x14161c, 'stand').place(x, Z1 - 1.5, PI / 2, 1, LEVEL);
  ref.walk(loop(x + 4, z + 3, 9), 1, { speed: 2.4, spread: 0 });
  mb.set(M.PAINT, 0xf8f8f4);
  mb.ellipsoid(x + 3.4, LEVEL + 0.12, z - 8.2, 0.12, 0.12, 0.12, 10, 8);
  // terraced stand on the west touchline, full of supporters
  for (let tier = 0; tier < 5; tier++) {
    const sx = X0 - 4.5 - tier * 0.9, sy = LEVEL + 0.45 + tier * 0.5;
    mb.set(M.CONCRETE, 0xb8b4ac);
    mb.box(sx, LEVEL - 0.1, z, 0.9, sy - LEVEL + 0.1, 54);
    mb.set(M.PAINT, tier % 2 ? 0x1c4c9c : 0xb82820);
    mb.box(sx + 0.1, sy, z, 0.34, 0.08, 53.6);
    for (let k = 0; k < 58; k++) if (r() < 0.62) (r() < 0.5 ? C.P.sit : C.P.sitB).place(sx + 0.15, z - 26 + k * 0.9 + r.range(-0.1, 0.1), 0, 1, sy - 0.42);
  }
  mb.set(M.STEEL, 0x8a9096);
  for (let k = -3; k <= 3; k++) mb.box(X0 - 9.3, LEVEL, z + k * 8.9, 0.14, 5.8, 0.14);
  mb.set(M.CORRUGATED, 0xd0d4d8);
  mb.sheet([X0 - 9.6, LEVEL + 5.9, z - 27.5], [X0 - 9.6, LEVEL + 5.9, z + 27.5], [X0 - 4.2, LEVEL + 5.1, z + 27.5], [X0 - 4.2, LEVEL + 5.1, z - 27.5], [[0, 0], [55, 0], [55, 6], [0, 6]]);
  for (let k = 0; k < 26; k++) C.P[r() < 0.6 ? 'stand' : 'talk'].place(X1 + r.range(2.2, 4.5), z + r.range(-40, 40), PI + r.range(-0.5, 0.5), 1, LEVEL);
  // floodlight masts
  for (const [mx, mz] of [[X0 - 11, Z0 + 4], [X1 + 6, Z0 + 4], [X0 - 11, Z1 - 4], [X1 + 6, Z1 - 4]]) {
    mb.set(M.STEEL, 0xa8aeb4);
    mb.cyl(mx, LEVEL - 0.2, mz, 0.32, 0.18, 18, 10, false, true);
    const yaw = Math.atan2(-(z - mz), x - mx);
    mb.push(mx, LEVEL + 17.8, mz, yaw);
    mb.set(M.STEEL, 0x50565c);
    mb.box(0, 0, 0, 0.4, 1.5, 3.4);
    mb.set(M.EMIT, 0xfff4e0, 0, 0, 2.2);
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) mb.box(0.24, 0.22 + j * 0.65, i * 0.62, 0.08, 0.42, 0.42);
    mb.pop();
  }
  S.light(x, z, 62, 0xf0f4ff, 0.22, 0);
  // perimeter fence
  mb.detail(1);
  mb.set(M.STEEL, 0x2c4438);
  for (const [ax, az, bx, bz] of [[-406, -34, -314, -34], [-314, -34, -314, 88], [-406, 88, -314, 88], [-406, -34, -406, 88]]) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 3);
    for (let i = 0; i <= n; i++) mb.box(lerp(ax, bx, i / n), LEVEL - 0.1, lerp(az, bz, i / n), 0.08, 1.3, 0.08);
    for (const h of [0.65, 1.15]) mb.beam([ax, LEVEL + h, az], [bx, LEVEL + h, bz], 0.05);
  }
  mb.detail(0);

  // ── basketball, tennis, skate bowl ───────────────────────────────────
  const court = (cx, cz, cw, cl, color) => {
    mb.set(M.PAINT, color);
    mb.quad([cx - cw / 2 - 1.2, y - 0.01, cz + cl / 2 + 1], [cx + cw / 2 + 1.2, y - 0.01, cz + cl / 2 + 1], [cx + cw / 2 + 1.2, y - 0.01, cz - cl / 2 - 1], [cx - cw / 2 - 1.2, y - 0.01, cz - cl / 2 - 1]);
    mb.detail(1);
    mb.set(M.PAINT, 0xf2f4ee);
    stripe(mb, cx - cw / 2, cz - cl / 2, cx + cw / 2, cz - cl / 2, y + 0.01, 0.1); stripe(mb, cx - cw / 2, cz + cl / 2, cx + cw / 2, cz + cl / 2, y + 0.01, 0.1);
    stripe(mb, cx - cw / 2, cz - cl / 2, cx - cw / 2, cz + cl / 2, y + 0.01, 0.1); stripe(mb, cx + cw / 2, cz - cl / 2, cx + cw / 2, cz + cl / 2, y + 0.01, 0.1);
    stripe(mb, cx, cz - cl / 2, cx, cz + cl / 2, y + 0.01, 0.1);
    mb.detail(0);
  };
  const baller = side('bball', 0xf0a018, 0x2c2c34), baller2 = side('bball2', 0x18a8a0, 0x2c2c34);
  for (const [cx, k] of [[-388, 0], [-357, 1]]) {
    const cz = 127;
    court(cx, cz, 26, 14, k ? 0x2c5c9c : 0xa8482c);
    mb.set(M.PAINT, 0xf2f4ee);
    ring(mb, cx, cz, 1.8, y + 0.01, 20, 0, TAU, 0.1);
    for (const s of [-1, 1]) {
      ring(mb, cx + s * 11.4, cz, 5.6, y + 0.01, 20, s > 0 ? PI / 2 : -PI / 2, s > 0 ? PI * 1.5 : PI / 2, 0.1);
      mb.set(M.STEEL, 0x50565c);
      mb.cyl(cx + s * 14, LEVEL, cz, 0.12, 0.12, 3.4, 8, false, true);
      mb.beam([cx + s * 14, LEVEL + 3.3, cz], [cx + s * 13, LEVEL + 3.3, cz], 0.12);
      mb.set(M.PAINT, 0xf4f4f4);
      mb.box(cx + s * 12.95, LEVEL + 2.9, cz, 0.08, 1.05, 1.8);
      mb.set(M.PAINT, 0xe85818);
      mb.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [cx + s * 12.62 + Math.cos(a) * 0.23, LEVEL + 3.05, cz + Math.sin(a) * 0.23]; }), 0.025, 4, false);
      mb.set(M.PAINT, 0xf2f4ee);
    }
    for (let i = 0; i < 6; i++) (i % 2 ? baller : baller2).walk(loop(cx + r.range(-8, 8), cz + r.range(-4, 4), r.range(1.5, 3), 8), 1, { speed: r.range(1.8, 3), spread: 0.1 });
    mb.set(M.PAINT, 0xd8681c);
    mb.ellipsoid(cx + 2.2, LEVEL + 1.3, cz - 1.1, 0.13, 0.13, 0.13, 8, 6);
  }
  court(-327, 127, 23.8, 11, 0x2c7c54);
  mb.set(M.NET, 0x20242a);
  mb.sheet([-327, LEVEL, 121.2], [-327, LEVEL, 132.8], [-327, LEVEL + 0.95, 132.8], [-327, LEVEL + 0.95, 121.2], [[0, 0], [11.6, 0], [11.6, 0.95], [0, 0.95]]);
  mb.set(M.PAINT, 0xf4f4f4);
  mb.beam([-327, LEVEL + 0.97, 121.2], [-327, LEVEL + 0.97, 132.8], 0.07);
  const whites = side('tennis', 0xf4f4f0, 0xf4f4f0);
  for (const sx of [-336, -318]) whites.walk(S.paths.add([[sx, LEVEL, 124], [sx + 1, LEVEL, 130], [sx - 1, LEVEL, 127], [sx, LEVEL, 123]]), 1, { speed: 2.2, spread: 0 });
  // quarter pipes and a fun box
  mb.set(M.CONCRETE, 0xc8c4bc);
  for (const [qx, s] of [[-398, 1], [-370, -1], [-352, 1], [-322, -1]]) {
    const prof = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (PI / 2); return [qx - s * (Math.sin(a) * 2.4), LEVEL + (1 - Math.cos(a)) * 1.7]; });
    for (let i = 0; i < 8; i++) mb.sheet([prof[i][0], prof[i][1], 139], [prof[i][0], prof[i][1], 147], [prof[i + 1][0], prof[i + 1][1], 147], [prof[i + 1][0], prof[i + 1][1], 139]);
    mb.box(prof[8][0] - s * 0.5, LEVEL, 143, 1.0, 1.7, 8);
  }
  mb.box(-338, LEVEL, 143, 5, 0.55, 2.4);
  for (let i = 0; i < 7; i++) C.P.run.walk(loop(r.range(-390, -332), 143, r.range(2, 5), 8), 1, { speed: r.range(2.5, 4), spread: 0.1, scale: 0.88 });
  for (let i = 0; i < 18; i++) C.P[r() < 0.5 ? 'talk' : 'stand'].place(r.range(-402, -316), r.range(135, 137.5), r() * TAU, 1, LEVEL);
}

function parking2025(S, C) {
  const mb = S.mb;
  const r = rng(25400);
  const paint = [0xdde0e4, 0x14161a, 0xb01c18, 0x1c3c78, 0x8a9096, 0x2c5c48, 0xf0f0f2, 0x50545c];
  const cars = propSet(S, 'parked', (m, l, v) => (v % 3 === 2 ? suv : sedan)(paint[v], { parked: true })(m, l), { variants: 8, bands: [[0, 0, 90, 120], [90, 120, 700, 820]] });
  const bays = (R, x0, x1, z0, z1, fill) => {
    // double rows of bays running along x
    for (let z = z0; z + 11 <= z1; z += 17) {
      mb.set(M.PAINT, 0xe8e8e0);
      mb.detail(2);
      for (let x = x0; x <= x1; x += 2.7) stripe(mb, x, z, x, z + 11, R + 0.03, 0.1);
      stripe(mb, x0, z + 5.5, x1, z + 5.5, R + 0.03, 0.1);
      mb.detail(0);
      for (let x = x0 + 1.35; x < x1; x += 2.7)
        for (const [dz, yaw] of [[2.75, PI / 2], [8.25, -PI / 2]]) if (r() < fill) cars.add(x, z + dz, 1, yaw + r.range(-0.03, 0.03), R);
    }
  };
  const lamp = (x, z, y) => {
    mb.set(M.STEEL, 0x50565c);
    mb.cyl(x, y, z, 0.12, 0.09, 6.5, 8, false, true);
    mb.box(x, y + 6.4, z, 1.5, 0.12, 0.4);
    mb.set(M.EMIT, 0xffe8c0, 0, 0, 1.6);
    mb.box(x, y + 6.34, z, 1.3, 0.05, 0.3);
    S.light(x, z, 13, 0xffe0b0, 0.22, 0);
  };
  const Y = 3.5;
  // kerbed footways round the lots and courts, tidying the edge of the tarmac
  const footway = (R, y, w, gap) => {
    for (const [ax, az, bx, bz] of [[R.x0, R.z0, R.x1, R.z0], [R.x0, R.z1, R.x1, R.z1], [R.x0, R.z0, R.x0, R.z1], [R.x1, R.z0, R.x1, R.z1]]) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 3);
      const along = az === bz;
      for (let i = 0; i < n; i++) {
        const px = lerp(ax, bx, (i + 0.5) / n), pz = lerp(az, bz, (i + 0.5) / n);
        if (gap && Math.hypot(px - gap[0], pz - gap[1]) < 7) continue;
        mb.set(M.PAVE, i % 2 ? 0xa8a49c : 0x9e9a92);
        mb.box(px, y - 0.55, pz, along ? len / n + 0.02 : w, 0.68, along ? w : len / n + 0.02);
      }
    }
  };
  footway(RETAIL, Y, 3.4, [RETAIL.x1, -196]);
  footway(COACH, Y, 3.4);
  footway(COURTS, LEVEL, 2.6);
  // two big-box stores along the north side of the retail park
  [[-513, 0x2858a0, 3], [-451, 0xc8ccd0, 7]].forEach(([cx, band, sign], k) => {
    mb.set(M.CORRUGATED, 0xe0e2e4);
    mb.box(cx, Y - 0.2, -304, 50, 8.2, 34);
    mb.set(M.PAINT, band);
    mb.box(cx, Y + 5.6, -286.9, 50.2, 2.1, 0.25);
    mb.set(M.DARKGLASS, 0x203848, 0, 0, 0.12);
    mb.box(cx, Y, -286.95, 26, 3.4, 0.12);
    mb.set(M.EMIT, 0xfff0d0, 0, 0, 0.9);
    mb.box(cx, Y + 3.4, -286.8, 26, 0.12, 0.3);
    mb.set(M.STEEL, 0xb8bcc2);
    for (let u = -12; u <= 12; u += 3) mb.box(cx + u, Y, -286.85, 0.12, 3.4, 0.1);
    mb.set(M.ATLAS, 0xffffff, 220, 0);
    const uv = AT.shop(sign);
    mb.quad([cx - 11, Y + 4.0, -286.7], [cx + 11, Y + 4.0, -286.7], [cx + 11, Y + 7.4, -286.7], [cx - 11, Y + 7.4, -286.7], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
    mb.set(M.SOLAR, 0x12204a);
    for (let j = 0; j < 6; j++) mb.sheet([cx - 22, Y + 8.1, -318 + j * 4.6], [cx + 6, Y + 8.1, -318 + j * 4.6], [cx + 6, Y + 8.7, -315.4 + j * 4.6], [cx - 22, Y + 8.7, -315.4 + j * 4.6], [[0, 0], [28, 0], [28, 3], [0, 3]]);
    mb.set(M.STEEL, 0x9aa0a6);
    for (let j = 0; j < 4; j++) mb.box(cx + 14, Y + 8, -316 + j * 7, 4.2, 1.5, 3.2);
    for (let i = 0; i < 22; i++) C.P[r() < 0.5 ? 'talk' : 'stand'].place(cx + r.range(-16, 16), r.range(-285.5, -281), r() * TAU, 1, Y);
    S.light(cx, -280, 30, 0xfff0d0, 0.3, 0);
  });
  bays(Y, -534, -428, -274, -148, 0.72);
  for (let x = -520; x <= -440; x += 40) for (let z = -258; z <= -160; z += 34) lamp(x, z, Y);
  // shoppers crossing the lot
  for (const [z, n] of [[-278, 26], [-261, 10], [-227, 10], [-193, 8]]) {
    const path = S.paths.addLane([[-532, Y, z], [-480, Y, z + 0.6], [-430, Y, z]], 1.4);
    for (let i = 0; i < n; i++) [C.P.walkA, C.P.walkB, C.P.walkE][i % 3].walk(path, 1, { speed: r.range(0.8, 1.4), spread: 0.9 });
  }
  // canopy of panels over a charging bay
  mb.set(M.STEEL, 0xb8bcc2);
  for (let x = -532; x <= -432; x += 12.5) mb.box(x, Y, -146.5, 0.2, 3.0, 0.2);
  mb.set(M.SOLAR, 0x12204a);
  mb.sheet([-534, Y + 2.9, -151], [-430, Y + 2.9, -151], [-430, Y + 3.5, -144], [-534, Y + 3.5, -144], [[0, 0], [104, 0], [104, 7], [0, 7]]);
  mb.set(M.EMIT, 0x40ffb0, 0, 0, 1.2);
  for (let x = -530; x <= -434; x += 5.4) mb.box(x, Y + 0.9, -146.3, 0.14, 0.4, 0.08);

  // match-day parking and coaches by the stadium
  bays(Y, 446, 552, 256, 298, 0.82);
  const colors = [0xd8dce0, 0x1c4c9c, 0xc82820, 0xe8b818, 0x2c6c4c, 0x30343c];
  colors.forEach((c, i) => {
    mb.push(452 + i * 18.5, Y, 309, i % 2 ? 0 : PI);
    bus(c, { parked: true })(mb, 0);
    mb.pop();
  });
  for (let x = 460; x <= 540; x += 40) lamp(x, 277, Y);
  const fans = S.paths.addLane([[448, Y, 301], [500, Y, 301], [530, Y, 292], [548, Y, 262], [556, Y, 246]], 1.8);
  for (let i = 0; i < 70; i++) [C.P.walkA, C.P.walkB, C.P.walkC, C.P.walkE][i % 4].walk(fans, 1, { speed: r.range(0.9, 1.5), spread: 1.6 });
}

export function outer2025(S, C) {
  farms2025(S, C);
  sports2025(S, C);
  parking2025(S, C);
}

// ══ 2200 ═══════════════════════════════════════════════════════════════════
const CZ = -420;
const RINGS = [[-600, -60, 80], [-760, -250, 86], [-560, -330, 72], [-620, -540, 84], [560, -260, 82], [640, -60, 72], [560, 660, 76], [150, -850, 66], [-150, -850, 66]];
const VILLAGES = [[-500, 66], [524, 100], [424, -566], [-430, -566], [310, 822], [-740, 90]];
const STAIRS = [4, 52, 128, 176].map((d) => (d * PI) / 180);

export function outerShape2200(S) {
  const g = S.ground;
  S.rings = [];
  RINGS.forEach(([cx, cz, R], k) => {
    if (!g.free(cx, cz, OCC.WATER | OCC.ROAD | OCC.BUILD)) return;
    const radii = [R, R * 0.74, R * 0.49, R * 0.25, 0];
    const crops = [[2, 3, 6, 5], [5, 2, 3, 1], [6, 5, 2, 3], [3, 6, 1, 5]][k % 4];
    const N = 20;
    for (let ringI = 0; ringI < 4; ringI++) {
      const ro = radii[ringI], ri = radii[ringI + 1];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU, b = ((i + 1) / N) * TAU, m = (a + b) / 2;
        const poly = [[cx + Math.cos(a) * ro, cz + Math.sin(a) * ro], [cx + Math.cos(b) * ro, cz + Math.sin(b) * ro], [cx + Math.cos(b) * ri, cz + Math.sin(b) * ri], [cx + Math.cos(a) * ri, cz + Math.sin(a) * ri]];
        g.field(poly, m + PI / 2, crops[ringI], GM.FARM, [cx, cz]);
      }
    }
    for (const rr of [R + 1.5, R * 0.74, R * 0.49, R * 0.25]) g.paintLine(GM.PLAZA, outline(56, () => rr).concat([[rr, 0]]).map(([x, z]) => [cx + x, cz + z]), 2.8, 1);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; g.paintLine(GM.PLAZA, [[cx, cz], [cx + Math.cos(a) * R, cz + Math.sin(a) * R]], 2.4, 1); }
    g.paintBlob(GM.PLAZA, cx, cz, 13, 1);
    g.markCircle(cx, cz, R + 4, OCC.BUILD);
    S.rings.push({ x: cx, z: cz, R, k });
  });
  S.villages = [];
  for (const [x, z] of VILLAGES) {
    if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD)) continue;
    const y = g.height(x, z);
    g.flattenCircle(x, z, 38, y, 22);
    g.paintBlob(GM.LAWN, x, z, 50, 1);
    g.paintBlob(GM.PLAZA, x, z, 15, 1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      g.paintLine(GM.PLAZA, [[x, z], [x + Math.cos(a + 0.2) * 20, z + Math.sin(a + 0.2) * 20], [x + Math.cos(a) * 33, z + Math.sin(a) * 33]], 2.6, 1);
    }
    g.markCircle(x, z, 42, OCC.BUILD);
    S.villages.push({ x, z, y });
  }
}

function ringFarms(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = rng(22100);
  for (const { x, z, R, k } of S.rings) {
    const y = g.height(x, z);
    // seed house at the hub: a glass bell on a white drum
    mb.set(M.NANOWHITE, 0xe8ecf2);
    mb.cyl(x, y - 0.4, z, 8.5, 8, 3.2, 32, true, true);
    mb.set(M.SOLARGLASS, 0x70c0b0);
    mb.ellipsoid(x, y + 3.2, z, 6.6, 8.4, 6.6, 32, 18);
    mb.set(M.EMIT, 0x80ffd8, 0, 0, 1.6);
    mb.tube(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; return [x + Math.cos(a) * 8.1, y + 2.9, z + Math.sin(a) * 8.1]; }), 0.18, 5, false);
    mb.set(M.NANOWHITE, 0xe8ecf2);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      mb.tube([[x + Math.cos(a) * 8, y, z + Math.sin(a) * 8], [x + Math.cos(a) * 5.4, y + 9, z + Math.sin(a) * 5.4], [x, y + 13.4, z]], 0.28, 7, false);
    }
    mb.tube([[x, y + 11, z], [x, y + 19, z]], 0.14, 6, true);
    mb.set(M.EMIT, 0xbfffe8, 0, 0, 3);
    mb.ellipsoid(x, y + 19.2, z, 0.5, 0.5, 0.5, 10, 8);
    // path lamps on the outer walk
    mb.detail(1);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU;
      const px = x + Math.cos(a) * (R + 1.5), pz = z + Math.sin(a) * (R + 1.5);
      const py = g.height(px, pz);
      mb.set(M.NANOWHITE, 0xdfe4ec);
      mb.cyl(px, py, pz, 0.1, 0.06, 0.9, 6, false, true);
      mb.set(M.EMIT, 0x90f0ff, 0, 0, 2);
      mb.ellipsoid(px, py + 1.0, pz, 0.14, 0.14, 0.14, 6, 4);
    }
    mb.detail(0);
    // two feeding gantries sweep the circle like clock hands
    for (let arm = 0; arm < 2; arm++) {
      const len = R * (arm ? 0.72 : 0.98);
      mover(S, (m) => {
        m.set(M.NANOWHITE, 0xe4e8f0);
        m.tube([[8, 4.4, 0], [len, 4.4, 0]], 0.16, 6, false);
        m.tube([[8, 3.4, 0.5], [len, 3.4, 0.5]], 0.08, 5, false);
        m.tube([[8, 3.4, -0.5], [len, 3.4, -0.5]], 0.08, 5, false);
        for (let u = 8; u < len - 3; u += 3) {
          m.beam([u, 3.4, 0.5], [u + 1.5, 4.4, 0], 0.06);
          m.beam([u + 1.5, 4.4, 0], [u + 3, 3.4, -0.5], 0.06);
          m.set(M.EMIT, 0x70ffd0, 0, 0, 2.2);
          m.box(u + 1.5, 3.1, 0, 0.35, 0.18, 0.35);
          m.set(M.NANOWHITE, 0xe4e8f0);
        }
        for (const u of [len * 0.42, len * 0.72, len - 0.5]) {
          for (const s of [-1.4, 1.4]) m.beam([u, 4.4, 0], [u, 0.55, s], 0.14);
          m.set(M.CHROME, 0xc8d0da);
          for (const s of [-1.4, 1.4]) m.ellipsoid(u, 0.5, s, 0.55, 0.5, 0.25, 12, 8);
          m.set(M.NANOWHITE, 0xe4e8f0);
        }
      }, (grp, t) => {
        grp.position.set(x, y, z);
        grp.rotation.y = (arm ? -1 : 1) * t * (0.05 + 0.012 * (k % 3)) + k + arm * 2.2;
      }, { at: [x, y + 3, z], radius: len + 4, far: 1500 });
    }
    // the swarm that pollinates them
    swarm(S, { mode: SW.ORBIT, count: 1400, size: 0.13, center: [x, y + 7, z], extent: [R * 0.62, 3.5, 0.08], speed: 0.09 * (k % 2 ? 1 : -1), box: [x - R, y, z - R, x + R, y + 16, z + R], color: 0xd8f0e8, glowColor: 0x70ffd0, glow: 1.1, seed: 300 + k });
    // growers and rows
    for (let i = 0; i < 12; i++) {
      const a = r() * TAU, d = r.pick([R * 0.25, R * 0.49, R * 0.74, R + 1.5, 12]);
      [C.P.walkA, C.P.stand, C.P.talk, C.P.walkB][i % 4].place(x + Math.cos(a) * d, z + Math.sin(a) * d, r() * TAU, 1);
    }
    const walk = S.paths.addLane(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; const px = x + Math.cos(a) * R * 0.74, pz = z + Math.sin(a) * R * 0.74; return [px, g.height(px, pz) + 0.05, pz]; }), 1.2);
    for (let i = 0; i < 10; i++) [C.P.walkA, C.P.walkB, C.P.walkC, C.P.walkD][i % 4].walk(walk, 1, { speed: r.range(0.8, 1.3), spread: 0.6 });
    for (let i = 0; i < 260; i++) {
      const a = r() * TAU, d = lerp(R * 0.27, R * 0.47, r());
      S.flora.add(r.pick(['crop', 'crop', 'crop2', 'vbloom']), x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.9, 1.5), r() * TAU);
    }
  }
}

// a round lit window let into the curve of a grown shell
function porthole(mb, c, radii, az, el, rw) {
  const d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
  const P = d.map((v, i) => c[i] + v * radii[i]);
  const n0 = d.map((v, i) => v / radii[i]);
  const nl = Math.hypot(...n0);
  const N = n0.map((v) => v / nl);
  const tl = Math.hypot(N[2], N[0]) || 1;
  const A = [N[2] / tl, 0, -N[0] / tl];
  const B = [N[1] * A[2] - N[2] * A[1], N[2] * A[0] - N[0] * A[2], N[0] * A[1] - N[1] * A[0]];
  const at = (u, v, out) => P.map((p, i) => p + A[i] * u + B[i] * v + N[i] * out);
  const ringPts = Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * TAU; return at(Math.cos(a) * rw, Math.sin(a) * rw, 0.14); });
  mb.set(M.EMIT, 0xffd49a, 0, 0, 0.85);
  for (let i = 0; i < 18; i++) mb.tri(at(0, 0, 0.16), ringPts[i], ringPts[i + 1]);
  // someone's furniture and a plant against the light
  mb.set(M.PLAIN, 0x4a3828);
  mb.beam(at(-rw * 0.7, -rw * 0.45, 0.17), at(rw * 0.7, -rw * 0.45, 0.17), 0.07);
  mb.set(M.MOSSY, 0x2c6030);
  mb.ellipsoid(...at(rw * 0.35, -rw * 0.25, 0.17), rw * 0.2, rw * 0.22, rw * 0.12, 7, 5);
  mb.set(M.NANOWHITE, 0xf4f6fa);
  mb.tube(ringPts, rw * 0.16, 6, false);
  mb.beam(at(0, -rw, 0.19), at(0, rw, 0.19), 0.05);
  mb.beam(at(-rw, rw * 0.12, 0.19), at(rw, rw * 0.12, 0.19), 0.05);
}

function villages(S, C) {
  const mb = S.mb;
  const r = rng(22200);
  const arc = (cx, cy, cz, rad, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return [cx + Math.cos(a) * rad, cy, cz + Math.sin(a) * rad]; });
  S.villages.forEach(({ x, z, y }, k) => {
    // six grown houses around a lit common
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const hx = x + Math.cos(a) * 28, hz = z + Math.sin(a) * 28;
      const R = r.range(4.6, 6.2), H = r.range(4.6, 6.8);
      const face = Math.atan2(-(z - hz), x - hx);
      mb.push(hx, y, hz, face);
      mb.set(M.NANOWHITE, r.pick([0xeef0f4, 0xe0ecf0, 0xf4eee6]));
      mb.ellipsoid(0, H * 0.18, 0, R, H * 0.82, R * 0.88, 28, 16);
      mb.set(M.SOLARGLASS, r.pick([0x68a8b0, 0x7894c0, 0x70b098]));
      mb.ellipsoid(R * 0.52, H * 0.34, 0, R * 0.56, H * 0.46, R * 0.58, 20, 12);
      for (const s of [-1, 1]) {
        porthole(mb, [0, H * 0.18, 0], [R, H * 0.82, R * 0.88], s * 1.1, 0.34, 0.72);
        porthole(mb, [0, H * 0.18, 0], [R, H * 0.82, R * 0.88], s * 1.9, 0.3, 0.56);
        porthole(mb, [0, H * 0.18, 0], [R, H * 0.82, R * 0.88], s * 2.65, 0.28, 0.5);
      }
      // the door: a lit arch with a threshold stone
      mb.set(M.NANOWHITE, 0xf4f6fa);
      mb.tube([[R * 1.07, 0, -0.68], [R * 1.07, 1.8, -0.66], [R * 1.07, 2.45, 0], [R * 1.07, 1.8, 0.66], [R * 1.07, 0, 0.68]], 0.12, 7, false);
      mb.box(R * 1.2, -0.1, 0, 0.7, 0.16, 1.7);
      mb.set(M.EMIT, 0xffe8c0, 0, 0, 0.55);
      mb.box(R * 1.04, 0, 0, 0.08, 2.1, 1.15);
      mb.set(M.SOLARGLASS, 0x70a8b0);
      mb.box(R * 1.06, 0.05, 0, 0.08, 2.05, 0.9);
      mb.set(M.NANOWHITE, 0xf4f6f8);
      mb.tube(arc(R * 0.52, H * 0.34, 0, R * 0.57), 0.11, 5, false);
      mb.tube([[-R * 0.9, 0, 0], [-R * 0.7, H * 0.9, 0], [0, H * 1.08, 0], [R * 0.6, H * 0.86, 0]], 0.2, 7, false);
      mb.set(M.MOSSY, 0x5c9048);
      mb.ellipsoid(-R * 0.15, H * 0.86, 0, R * 0.6, H * 0.18, R * 0.55, 20, 8);
      mb.pop();
      for (let j = 0; j < 7; j++) {
        const b = r() * TAU;
        S.flora.add(r.pick(['vbloom', 'bloom2', 'vshrub', 'crop2']), hx + Math.cos(b) * (R + 1.2), hz + Math.sin(b) * (R + 1.2), r.range(0.8, 1.4), r() * TAU, y);
      }
      S.flora.add(r.pick(['vtree', 'vtree2', 'cypress']), x + Math.cos(a + 0.52) * 33, z + Math.sin(a + 0.52) * 33, r.range(0.7, 1.1), r() * TAU, y);
      // nanobot lamp-flowers along each path
      for (let j = 0; j < 4; j++) {
        const d = 14 + j * 5.2;
        const px = x + Math.cos(a + 0.12) * d + Math.sin(a) * 1.9, pz = z + Math.sin(a + 0.12) * d - Math.cos(a) * 1.9;
        mb.set(M.NANOWHITE, 0xdfe4ec);
        mb.tube([[px, y, pz], [px + 0.1, y + 0.8, pz], [px, y + 1.25, pz]], 0.05, 5, false);
        mb.set(M.EMIT, j % 2 ? 0x90f0ff : 0xe0a0ff, 0, 0, 2.2);
        mb.ellipsoid(px, y + 1.34, pz, 0.16, 0.11, 0.16, 8, 6);
      }
    }
    // the common: a canopy the swarm holds up, seats, a floating ring
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      mb.set(M.NANOWHITE, 0xeef0f4);
      mb.tube([[x + Math.cos(a) * 9, y, z + Math.sin(a) * 9], [x + Math.cos(a) * 8, y + 4.4, z + Math.sin(a) * 8], [x + Math.cos(a) * 3, y + 6.4, z + Math.sin(a) * 3]], 0.14, 7, false);
      mb.set(M.PAINT, 0xf0f2f4);
      mb.tube(Array.from({ length: 9 }, (_, j) => { const b = a + 0.35 + (j / 8) * 0.55; return [x + Math.cos(b) * 5.2, y + 0.46, z + Math.sin(b) * 5.2]; }), 0.22, 7, true);
      for (let j = 0; j < 3; j++) {
        const b = a + 0.42 + j * 0.2;
        (j % 2 ? C.P.sit : C.P.talk).place(x + Math.cos(b) * (j % 2 ? 5.2 : 3.8), z + Math.sin(b) * (j % 2 ? 5.2 : 3.8), r() * TAU, 1, y + 0.02);
      }
    }
    mb.set(M.EMIT, 0x8fd8ff, 0, 0, 1.4);
    mb.tube(arc(x, y + 6.5, z, 3.1, 36), 0.12, 6, false);
    swarm(S, { mode: SW.ORBIT, count: 1100, size: 0.1, center: [x, y + 7.2, z], extent: [7, 1.2, 0.2], speed: 0.4, box: [x - 12, y, z - 12, x + 12, y + 14, z + 12], color: 0xe0f0f8, glowColor: 0x80e0ff, glow: 1.2, seed: 340 + k });
    const stroll = S.paths.addLane(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [x + Math.cos(a) * 19, y + 0.05, z + Math.sin(a) * 19]; }), 1.1);
    for (let i = 0; i < 16; i++) [C.P.walkA, C.P.walkB, C.P.walkC, C.P.walkD][i % 4].walk(stroll, 1, { speed: r.range(0.8, 1.35), spread: 0.9 });
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU, d = r.range(36, 50);
      S.flora.add(r.pick(['vbloom', 'bloom2', 'grass', 'vshrub']), x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.8, 1.4), r() * TAU);
    }
    S.light(x, z, 40, 0x90d8ff, 0.25, 0);
    S.point(x, y + 5, z, 18, 0xa0d8ff, 0.7, 0);
  });
}

// lit stairways climbing the garden hill from the city to its crown
function stairs(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = rng(22300);
  STAIRS.forEach((a, k) => {
    const c = Math.cos(a), s = Math.sin(a);
    const at = (d, side = 0) => {
      const x = c * d - s * side, z = CZ + s * d + c * side;
      return [x, g.height(x, z), z];
    };
    const yaw = Math.atan2(-s, c);
    const walkPts = [];
    for (let d = 202; d <= 404; d += 0.9) {
      if (!g.free(c * d, CZ + s * d, OCC.WATER | OCC.ROAD)) continue;
      const [x, y, z] = at(d);
      mb.set(M.NANOWHITE, 0xd8dce4);
      mb.push(x, y, z, yaw);
      mb.box(0, -0.55, 0, 0.96, 0.7, 3.4);
      mb.pop();
    }
    for (let d = 204; d <= 402; d += 6) { const p = at(d); walkPts.push([p[0], p[1] + 0.17, p[2]]); }
    for (const side of [-2.0, 2.0]) {
      mb.set(M.EMIT, k % 2 ? 0x90f0ff : 0xa0ffd0, 0, 0, 1.3);
      mb.tube(Array.from({ length: 51 }, (_, i) => { const p = at(202 + i * 4.04, side); return [p[0], p[1] + 1.05, p[2]]; }), 0.07, 5, false);
      mb.set(M.NANOWHITE, 0xe0e4ec);
      for (let d = 202; d <= 404; d += 4.04) { const p = at(d, side); mb.box(p[0], p[1] - 0.1, p[2], 0.09, 1.15, 0.09); }
    }
    const lane = S.paths.addLane(walkPts, 1.1);
    for (let i = 0; i < 38; i++) [C.P.walkA, C.P.walkB, C.P.walkC, C.P.walkD][i % 4].walk(lane, 1, { speed: r.range(0.55, 1.0), spread: 0.7 });
    // planted borders
    for (let d = 204; d < 402; d += 1.7) {
      for (const side of [-3.2, 3.2]) {
        const p = at(d + r.range(-0.6, 0.6), side + r.range(-0.7, 0.7));
        if (g.free(p[0], p[2], OCC.ROAD | OCC.BUILD)) S.flora.add(r.pick(['vbloom', 'bloom2', 'vshrub', 'vbloom']), p[0], p[2], r.range(0.8, 1.5), r() * TAU);
      }
      if (r() < 0.07) { const p = at(d, r() < 0.5 ? -6 : 6); if (g.free(p[0], p[2], OCC.ROAD | OCC.BUILD)) S.flora.add('cypress', p[0], p[2], r.range(0.45, 0.8), r() * TAU); }
    }
  });
}

export function outer2200(S) {
  const C = { P: futureCrowd(S, 'o') };
  ringFarms(S, C);
  villages(S, C);
  stairs(S, C);
}
