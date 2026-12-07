// The building: tower storey module (three levels of detail), bridge-deck bay, neuron
// forest structure, podium and piers, roof lattice with its pylons, and the plain.
import { Builder } from './builder.js';
import { MAT } from '../render/surface.js';
import {
  LAYER_H, MLP_FLOOR, ATTN_INJECT, MLP_INJECT, LN1_Y, LN2_Y, SHAFT_R, BASE_Y, ROOF_Y, AVENUE_END,
  avenueZ, avenueSlope, FOREST_OUTER,
} from './constants.js';

const C = 10.9;                       // column centre offset from the shaft axis
export const GLASS_BANDS = [[0, LN1_Y - 1.5], [LN1_Y + 1.5, LN2_Y - 1.5], [LN2_Y + 1.5, LAYER_H]];

// square slab with a circular opening for the shaft
function squareRing(b, half, r, y0, h, seg, topMat, sideMat, botMat = sideMat) {
  const sq = (a) => {
    const c = Math.cos(a), s = Math.sin(a);
    const k = half / Math.max(Math.abs(c), Math.abs(s));
    return [c * k, s * k];
  };
  const y1 = y0 + h;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const [x0, z0] = sq(a0), [x1, z1] = sq(a1);
    const u0 = [Math.cos(a0) * r, Math.sin(a0) * r], u1 = [Math.cos(a1) * r, Math.sin(a1) * r];
    b.quad([u0[0], y1, u0[1]], [u1[0], y1, u1[1]], [x1, y1, z1], [x0, y1, z0], topMat, [0, 1, 0]);
    b.quad([x0, y0, z0], [x1, y0, z1], [u1[0], y0, u1[1]], [u0[0], y0, u0[1]], botMat, [0, -1, 0]);
    // outer fascia
    const onX = Math.abs(Math.abs(x0) - half) < 1e-6 && Math.abs(Math.abs(x1) - half) < 1e-6 && Math.sign(x0) === Math.sign(x1);
    const nn = onX ? [Math.sign(x0), 0, 0] : [0, 0, Math.sign(z0 + z1)];
    b.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z1], [x1, y0, z1], sideMat, nn);
    // inner bore
    const m = [-(Math.cos(a0) + Math.cos(a1)) / 2, 0, -(Math.sin(a0) + Math.sin(a1)) / 2];
    b.quad([u0[0], y0, u0[1]], [u1[0], y0, u1[1]], [u1[0], y1, u1[1]], [u0[0], y1, u0[1]], sideMat, m);
  }
}

function door(b, x, y, z, rot) {
  b.at(x, y, z, rot, () => {
    // a 2.2 m maintenance door facing +z
    b.box(0, 1.14, 0.02, 1.06, 2.28, 0.06, MAT.steel);
    b.box(0, 1.1, 0.065, 0.9, 2.2, 0.035, MAT.paint);
    b.box(0.32, 1.02, 0.11, 0.035, 0.16, 0.05, MAT.brushed);
    b.box(0.27, 1.02, 0.14, 0.13, 0.03, 0.025, MAT.brushed);
    for (const hy of [0.25, 1.1, 1.95]) b.box(-0.47, hy, 0.085, 0.04, 0.14, 0.04, MAT.brushed);
    b.box(0, 1.72, 0.088, 0.34, 0.2, 0.012, MAT.stencil);
    b.box(0, 2.38, 0.08, 1.2, 0.07, 0.16, MAT.steel);
    for (let k = 0; k < 6; k++) b.box(0, 0.22 + k * 0.045, 0.088, 0.5, 0.016, 0.012, MAT.steel);
    b.box(0, -0.03, 0.2, 1.2, 0.06, 0.4, MAT.grating);
  });
}

function liftCage(b, x, detail) {
  const s = 1.25;
  for (const dx of [-s, s]) for (const dz of [-s, s]) b.box(x + dx, LAYER_H / 2, dz, 0.14, LAYER_H, 0.14, MAT.steel);
  if (!detail) return;
  for (let y = 4; y <= LAYER_H; y += 4) {
    b.box(x, y, -s, 2 * s, 0.1, 0.08, MAT.steel);
    b.box(x, y, s, 2 * s, 0.1, 0.08, MAT.steel);
    b.box(x + s, y, 0, 0.08, 0.1, 2 * s, MAT.steel);
    b.box(x - s, y, 0, 0.08, 0.1, 2 * s, MAT.steel);
    const flip = (y / 4) % 2 ? 1 : -1;
    b.beam([x + s, y - 4, -s * flip], [x + s, y, s * flip], 0.05, 0.05, MAT.steel);
    if (y % 8 === 0) b.beam([x + 0.2 * flip, y, 0], [11.3, y, 0], 0.12, 0.16, MAT.steel);
  }
  // guide rails, counterweight cables and the car
  for (const dz of [-0.7, 0.7]) {
    b.box(x - 0.9, LAYER_H / 2, dz, 0.09, LAYER_H, 0.12, MAT.brushed);
    b.box(x + 0.15 * dz, LAYER_H / 2, dz * 0.3, 0.025, LAYER_H, 0.025, MAT.rubber);
  }
  b.chamferBox(x, 63.2, 0, 2.0, 2.6, 2.0, 0.05, MAT.paint);
  b.box(x + 1.01, 63.35, 0, 0.02, 1.7, 1.2, MAT.darkglass);
  b.box(x, 64.62, 0, 2.1, 0.18, 2.1, MAT.brushed);
}

function stairTower(b, x, detail) {
  const rise = 4.0, run = 3.4, treads = 14, w = 1.05;
  if (!detail) {
    for (let y = 0; y < LAYER_H; y += 8) {
      b.beam([x, y, -1.7], [x, y + 8, 1.7], w, 0.16, MAT.steel);
    }
    return;
  }
  for (const dz of [-2.35, 2.35]) for (const dx of [-1.2, 1.2]) b.box(x + dx, LAYER_H / 2, dz, 0.12, LAYER_H, 0.12, MAT.steel);
  for (let f = 0; f < LAYER_H / rise; f++) {
    const y = f * rise, dir = f % 2 === 0 ? 1 : -1, xx = x + (f % 2 === 0 ? 0.6 : -0.6);
    for (let t = 0; t < treads; t++) {
      const u = (t + 0.5) / treads;
      b.box(xx, y + (t + 1) * rise / treads - 0.02, dir * (-run / 2 + u * run), w, 0.035, run / treads * 0.92, MAT.grating);
    }
    for (const sx of [-w / 2, w / 2]) {
      b.beam([xx + sx, y - 0.05, -dir * run / 2], [xx + sx, y + rise - 0.05, dir * run / 2], 0.05, 0.22, MAT.steel);
      b.beam([xx + sx, y + 1.05, -dir * run / 2], [xx + sx, y + rise + 1.05, dir * run / 2], 0.05, 0.05, MAT.brushed);
      for (let t = 1; t < treads; t += 4) {
        const u = t / treads;
        b.box(xx + sx, y + u * rise + 0.52, dir * (-run / 2 + u * run), 0.035, 1.05, 0.035, MAT.steel);
      }
    }
    b.box(x, y + rise - 0.04, dir * (run / 2 + 0.55), 2.4, 0.06, 1.15, MAT.grating);
    b.box(x, y + rise + 1.08, dir * (run / 2 + 1.1), 2.4, 0.05, 0.05, MAT.brushed);
    if (f % 4 === 3) b.beam([x + 1.2, y + rise - 0.1, dir * (run / 2 + 0.55)], [-11.0, y + rise - 0.1, dir * 2], 0.1, 0.14, MAT.steel);
  }
}

export function storeyModule(lod) {
  const b = new Builder();
  const detail = lod === 0;
  // corner columns
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (detail) {
      b.chamferBox(sx * C, LAYER_H / 2, sz * C, 2.2, LAYER_H, 2.2, 0.16, MAT.concrete);
      for (const y of [0.35, 108.35]) b.chamferBox(sx * C, y, sz * C, 2.5, 0.7, 2.5, 0.06, MAT.steel);
    } else b.box(sx * C, LAYER_H / 2, sz * C, 2.2, LAYER_H, 2.2, MAT.concrete, 'py ny');
  }
  // floor slab of the storey and the MLP floor
  const seg = lod === 0 ? 72 : lod === 1 ? 16 : 8;
  squareRing(b, 12.7, 11.55, -1.8, 1.8, seg, MAT.slab, MAT.concrete);
  squareRing(b, 12.5, 11.55, MLP_FLOOR - 0.9, 0.9, seg, MAT.basalt, MAT.concrete, MAT.slab);
  if (lod === 2) return b.geometry();

  const beamYs = [24, 48, 72, ATTN_INJECT - 1.2, MLP_INJECT - 1.2, 152];
  const o = 11.9;
  for (const y of beamYs) {
    for (const s of [-1, 1]) {
      b.box(0, y, s * o, 2 * C - 2.2, 0.55, 0.28, MAT.steel);
      b.box(s * o, y, 0, 0.28, 0.55, 2 * C - 2.2, MAT.steel);
    }
  }
  // diagonal wind bracing on the two end faces
  for (const [y0, y1] of [[0, 24], [24, 48], [48, 72], [MLP_FLOOR, MLP_INJECT - 1.2], [MLP_INJECT, 152]]) {
    for (const s of [-1, 1]) {
      b.beam([s * 11.9, y0 + 0.4, -C + 1.1], [s * 11.9, y1 - 0.4, C - 1.1], 0.1, 0.1, MAT.steel);
      b.beam([s * 11.9, y0 + 0.4, C - 1.1], [s * 11.9, y1 - 0.4, -C + 1.1], 0.1, 0.1, MAT.steel);
    }
  }
  // mullions and transoms of the glass shaft
  const nm = detail ? 24 : 8;
  for (let i = 0; i < nm; i++) {
    const a = (i + 0.5) / nm * Math.PI * 2;
    for (const [y0, y1] of GLASS_BANDS) {
      b.at(Math.cos(a) * (SHAFT_R + 0.06), (y0 + y1) / 2, Math.sin(a) * (SHAFT_R + 0.06), -a, () => {
        b.box(0, 0, 0, detail ? 0.2 : 0.14, y1 - y0, detail ? 0.075 : 0.14, MAT.steel);
      });
    }
  }
  if (detail) {
    for (let y = 8; y < LAYER_H; y += 8) {
      if (GLASS_BANDS.some(([y0, y1]) => y > y0 && y < y1)) b.ring(0, y - 0.05, 0, SHAFT_R - 0.02, SHAFT_R + 0.12, 0.1, 72, MAT.steel);
    }
  }
  // LayerNorm collar housings (the iris blades are separate, one aperture per token)
  for (const y of [LN1_Y, LN2_Y]) {
    for (const dy of [-1.5, 1.1]) b.ring(0, y + dy, 0, SHAFT_R - 0.06, SHAFT_R + 1.35, 0.4, detail ? 72 : 20, MAT.brushed);
    if (detail) {
      for (let i = 0; i < 48; i++) {
        const a = i / 48 * Math.PI * 2;
        for (const dy of [-1.07, 1.52]) b.cylinder(Math.cos(a) * (SHAFT_R + 1.05), y + dy, Math.sin(a) * (SHAFT_R + 1.05), 0.075, 0.075, 0.09, 6, MAT.steel);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i + 0.5) / 8 * Math.PI * 2;
        b.cylinder(Math.cos(a) * (SHAFT_R + 1.18), y - 1.1, Math.sin(a) * (SHAFT_R + 1.18), 0.09, 0.09, 2.2, 8, MAT.steel, false);
      }
    }
  }
  // service gantry round the shaft half way up the attention hall
  b.ring(0, 53.7, 0, SHAFT_R + 0.35, SHAFT_R + 1.55, 0.12, detail ? 64 : 16, MAT.steel, MAT.grating);
  if (detail) {
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2, r = SHAFT_R + 1.5;
      b.box(Math.cos(a) * r, 54.36, Math.sin(a) * r, 0.045, 1.1, 0.045, MAT.steel);
    }
    b.ring(0, 54.88, 0, SHAFT_R + 1.47, SHAFT_R + 1.54, 0.06, 96, MAT.brushed);
    b.ring(0, 54.38, 0, SHAFT_R + 1.49, SHAFT_R + 1.515, 0.025, 96, MAT.steel);
  }
  // railings round both floors
  for (const [y, half] of [[0, 12.55], [MLP_FLOOR, 12.35]]) {
    const pts = [[-half, -half], [half, -half], [half, half], [-half, half]];
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % 4];
      b.railing([x0, y, z0], [x1, y, z1], MAT.steel, { detail });
    }
  }
  liftCage(b, 14.35, detail);
  stairTower(b, -14.35, detail);
  if (!detail) return b.geometry();

  // drainage channel with shallow water round the opening of the lower slab
  b.ring(0, 0.0, 0, 11.78, 12.14, 0.012, 96, MAT.water);
  b.ring(0, 0.0, 0, 11.72, 11.78, 0.05, 96, MAT.brushed);
  b.ring(0, 0.0, 0, 12.14, 12.2, 0.05, 96, MAT.brushed);
  // downpipes and cable trays on the inner column faces
  for (const [sx, sz] of [[1, 1], [-1, -1]]) {
    b.box(sx * (C - 1.16), LAYER_H / 2, sz * C, 0.09, LAYER_H, 0.62, MAT.steel);
    for (let k = 0; k < 4; k++) {
      b.cylinder(sx * (C - 1.25), 0, sz * C - 0.22 + k * 0.145, 0.045, 0.045, LAYER_H, 6, MAT.rubber, false);
    }
    for (let y = 2; y < LAYER_H; y += 4) b.box(sx * (C - 1.28), y, sz * C, 0.1, 0.07, 0.66, MAT.brushed);
  }
  for (const [sx, sz] of [[1, -1], [-1, 1]]) {
    b.cylinder(sx * C, 0, sz * (C - 1.22), 0.12, 0.12, LAYER_H, 10, MAT.brushed, false);
    for (let y = 3; y < LAYER_H; y += 6) b.box(sx * C, y, sz * (C - 1.16), 0.34, 0.08, 0.16, MAT.steel);
  }
  // maintenance doors in the columns at floor, gantry and MLP levels
  for (const y of [0, MLP_FLOOR]) for (const sx of [-1, 1]) {
    door(b, sx * C, y, C + 1.1, 0);
    door(b, sx * C, y, -C - 1.1, Math.PI);
  }
  // injection-ring brackets
  for (const y of [ATTN_INJECT, MLP_INJECT]) {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      b.beam([Math.cos(a) * (SHAFT_R + 0.2), y - 0.7, Math.sin(a) * (SHAFT_R + 0.2)], [Math.cos(a) * 14.2, y - 1.2, Math.sin(a) * 14.2], 0.18, 0.26, MAT.steel);
    }
    b.ring(0, y - 0.42, 0, SHAFT_R + 0.02, SHAFT_R + 0.5, 0.2, 96, MAT.brushed);
    b.ring(0, y + 0.22, 0, SHAFT_R + 0.02, SHAFT_R + 0.5, 0.2, 96, MAT.brushed);
  }
  // drain spouts under the slab edge
  for (let x = -9; x <= 9; x += 6) for (const s of [-1, 1]) b.beam([x, -1.5, s * 12.6], [x, -1.75, s * 13.3], 0.1, 0.1, MAT.bronze);
  return b.geometry();
}

// One 40 m bay of a head's bridge deck, built on the +z side of a tower (walkway top at
// y = 0, between z = 13.1 and z = 17.1). Vertex material 100 takes the head's own metal.
export function deckBay(lod) {
  const b = new Builder();
  const detail = lod === 0;
  const L = 40, z0 = 13.1, z1 = 17.1, zc = (z0 + z1) / 2, DECK = 100;
  if (lod === 2) {
    b.box(0, -0.2, zc, L, 0.4, z1 - z0, DECK);
    return b.geometry();
  }
  b.box(0, -0.09, zc, L - 0.06, 0.18, z1 - z0 - 0.5, DECK);          // deck plate with an expansion gap
  for (const z of [z0 + 0.12, z1 - 0.12]) {                           // edge girders
    b.box(0, -0.42, z, L - 0.04, 0.5, 0.1, MAT.steel);
    b.box(0, -0.16, z, L - 0.04, 0.05, 0.26, MAT.steel);
    b.box(0, -0.68, z, L - 0.04, 0.05, 0.26, MAT.steel);
  }
  for (let x = -L / 2 + 2.5; x < L / 2; x += 5) {
    b.box(x, -0.4, zc, 0.12, 0.38, z1 - z0 - 0.2, MAT.steel);
    if (detail) b.beam([x, -0.55, z0 + 0.2], [x + 5, -0.55, z1 - 0.2], 0.07, 0.07, MAT.steel);
  }
  // brackets back to the tower columns
  for (const x of [-C, C]) {
    b.beam([x, -0.55, C + 1.0], [x, -0.55, z1 - 0.1], 0.35, 0.45, MAT.steel);
    b.beam([x, -3.4, C + 1.0], [x, -0.75, z1 - 1.0], 0.2, 0.2, MAT.steel);
  }
  b.railing([-L / 2, 0, z1 - 0.1], [L / 2, 0, z1 - 0.1], MAT.steel, { detail, spacing: 2 });
  b.railing([-L / 2, 0, z0 + 0.1], [L / 2, 0, z0 + 0.1], MAT.steel, { detail, spacing: 2 });
  if (detail) {
    for (const z of [z0 + 0.38, z1 - 0.38]) b.box(0, 0.002, z, L, 0.012, 0.22, MAT.grating);   // drainage grates
    b.box(0, -0.86, zc + 0.9, L, 0.05, 0.6, MAT.steel);                                          // cable tray
    for (let k = 0; k < 4; k++) b.box(0, -0.8, zc + 0.68 + k * 0.14, L, 0.07, 0.07, MAT.rubber);
    for (let x = -18; x <= 18; x += 6) b.box(x, -0.75, zc + 0.9, 0.07, 0.3, 0.66, MAT.steel);
    for (let x = -L / 2 + 0.4; x < L / 2; x += 2.0) b.box(x, 0.004, zc, 0.014, 0.006, z1 - z0 - 0.7, MAT.steel);
  }
  return b.geometry();
}

// The hanging disc of ring walkways and radial girders that carries one layer's 1,024
// neuron towers; built in world x/z around the focus shaft, with y relative to the floor.
export function forestStructure(forest, towers) {
  const b = new Builder();
  const f = forest.focus;
  const blocked = (x, z, pad = 12.9) => {
    for (let j = towers.length - 1; j >= Math.max(0, towers.length - 9); j--) {
      const t = towers[j];
      if (Math.abs(x - t.x) < pad && Math.abs(z - t.z) < pad) return true;
    }
    return false;
  };
  const radii = forest.radii;
  for (let r = 0; r < radii.length; r++) {
    const rad = radii[r];
    const seg = Math.max(48, Math.round(rad * 1.7));
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, am = (a0 + a1) / 2;
      const mx = f.x + Math.cos(am) * rad, mz = f.z + Math.sin(am) * rad;
      if (blocked(mx, mz)) continue;
      // basalt walkway, steel edge beams, a water channel on the outer side
      b.ring(f.x, -0.42, f.z, rad - 1.75, rad + 1.95, 0.42, 1, MAT.concrete, MAT.basalt, a0, a1);
      b.ring(f.x, 0.0, f.z, rad + 2.0, rad + 2.34, 0.012, 1, MAT.water, MAT.water, a0, a1);
      b.ring(f.x, -0.2, f.z, rad + 2.34, rad + 2.5, 0.26, 1, MAT.brushed, MAT.brushed, a0, a1);
      b.ring(f.x, -0.25, f.z, rad + 1.95, rad + 2.34, 0.2, 1, MAT.steel, MAT.steel, a0, a1);
      b.ring(f.x, -1.15, f.z, rad - 1.7, rad - 1.45, 0.75, 1, MAT.steel, MAT.steel, a0, a1);
    }
  }
  // sixteen radial box girders with tapering depth, expansion joints at the third points
  for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) / 16 * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    for (let r0 = 14; r0 < FOREST_OUTER; r0 += 12) {
      const r1 = Math.min(FOREST_OUTER, r0 + 12);
      if (blocked(f.x + c * (r0 + 6), f.z + s * (r0 + 6), 13.5)) continue;
      const depth = 3.2 - 2.2 * r0 / FOREST_OUTER;
      b.beam([f.x + c * r0, -1.1 - depth / 2, f.z + s * r0], [f.x + c * r1, -1.1 - depth / 2, f.z + s * r1], 0.9, depth, MAT.steel);
      b.beam([f.x + c * r0, -1.05, f.z + s * r0], [f.x + c * r1, -1.05, f.z + s * r1], 1.5, 0.16, MAT.brushed);
    }
    // stays from the shaft down to the rim
    const rr = FOREST_OUTER - 3;
    b.tube([[f.x + c * 13, 34, f.z + s * 13], [f.x + c * rr * 0.5, 13.5, f.z + s * rr * 0.5], [f.x + c * rr, 0.4, f.z + s * rr]], 0.11, 6, MAT.brushed);
  }
  // rim: ring beam and a 1.1 m railing
  const ro = FOREST_OUTER;
  const seg = 420;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const p0 = [f.x + Math.cos(a0) * ro, 0, f.z + Math.sin(a0) * ro], p1 = [f.x + Math.cos(a1) * ro, 0, f.z + Math.sin(a1) * ro];
    if (blocked((p0[0] + p1[0]) / 2, (p0[2] + p1[2]) / 2)) continue;
    b.ring(f.x, -1.4, f.z, ro - 0.9, ro + 0.35, 1.4, 1, MAT.steel, MAT.slab, a0, a1);
    b.railing(p0, p1, MAT.steel, { spacing: 1.9 });
  }
  return b.geometry();
}

// The avenue's podium: a deep concrete girder on pairs of piers, fixed along the curve.
export const PIER_XS = Array.from({ length: 31 }, (_, k) => AVENUE_END + 20 - 120 * k).filter((x) => x > -2150);
export function podium(x0, x1) {
  const b = new Builder();
  const step = 20;
  for (let x = x0; x < x1; x += step) {
    const xa = x, xb = Math.min(x1, x + step);
    const za = avenueZ(xa), zb = avenueZ(xb);
    const yaw = -Math.atan2(zb - za, xb - xa);
    const len = Math.hypot(xb - xa, zb - za);
    b.at((xa + xb) / 2, 0, (za + zb) / 2, yaw, () => {
      b.box(0, BASE_Y - 3.6, 0, len + 0.05, 3.6, 31, MAT.concrete);              // deck slab
      b.box(0, BASE_Y - 9.5, -9, len + 0.05, 8.4, 4.2, MAT.concrete);            // two box girders
      b.box(0, BASE_Y - 9.5, 9, len + 0.05, 8.4, 4.2, MAT.concrete);
      b.box(0, BASE_Y - 6.5, 0, 0.9, 2.2, 14, MAT.concrete);
      b.box(-len / 2 + 0.06, BASE_Y - 1.78, 0, 0.12, 0.06, 31.05, MAT.steel);    // expansion joint
      for (const s of [-1, 1]) {
        b.box(0, BASE_Y - 1.65, s * 14.9, len, 0.3, 0.5, MAT.concrete);
        b.box(0, BASE_Y - 1.795, s * 13.9, len, 0.02, 0.7, MAT.water);            // drainage channel
        b.railing([-len / 2, BASE_Y - 1.5, s * 15.05], [len / 2, BASE_Y - 1.5, s * 15.05], MAT.steel, { spacing: 2 });
        b.box(0, BASE_Y - 10.4, s * 11.4, len, 0.1, 0.5, MAT.brushed);            // pipe run
      }
    });
  }
  for (const x of PIER_XS) {
    if (x < x0 - 60 || x > x1 + 60) continue;
    const z = avenueZ(x), yaw = -Math.atan(avenueSlope(x));
    b.at(x, 0, z, yaw, () => {
      for (const s of [-1, 1]) {
        // tapered pier: stacked chamfered lifts with shadow gaps between pours
        for (let k = 0; k < 9; k++) {
          const w = 9.4 - k * 0.36, h = (BASE_Y - 15) / 9;
          b.chamferBox(0, k * h + h / 2, s * 10.5, w, h - 0.12, w * 0.72, 0.3, MAT.concrete);
          b.box(0, k * h + h - 0.02, s * 10.5, w - 0.5, 0.2, w * 0.72 - 0.5, MAT.steel);
        }
        b.box(0, 1.4, s * 10.5, 12, 2.8, 9.4, MAT.warmconcrete);
        door(b, 0, 2.8, s * 10.5 + s * 3.45, s > 0 ? 0 : Math.PI);
        b.railing([-6, 2.8, s * 10.5 + s * 4.6], [6, 2.8, s * 10.5 + s * 4.6], MAT.steel, { spacing: 1.6 });
        // ladder
        for (let y = 3; y < BASE_Y - 16; y += 0.3) b.box(4.6 - (y / BASE_Y) * 1.75, y, s * 10.5, 0.05, 0.03, 0.5, MAT.brushed);
      }
      b.chamferBox(0, BASE_Y - 14.4, 0, 8.6, 2.8, 33, 0.35, MAT.concrete);       // pier head
    });
  }
  return b.geometry();
}

// The roof: an open grillage carrying the Crown, held at its edge by slender pylons with
// stays; the sky comes through it.
export const ROOF = { x0: -1830, x1: 1950, zh: 830 };
export function roofStructure(layout) {
  const b = new Builder();
  const { x0, x1, zh } = ROOF;
  const y = ROOF_Y;
  // a hierarchy, as a real long-span roof has: deep box girders, then ribs between them
  const gx = (x1 - x0) / 14, gz = (2 * zh) / 20;
  for (let i = 0; i <= 14; i++) {
    const x = x0 + i * gx;
    if (i % 3 === 1) {
      // plate girder: web, two flanges, stiffeners
      b.box(x, y - 7.5, 0, 1.2, 8, 2 * zh, MAT.steel);
      for (const fy of [-11.6, -3.5]) b.box(x, y + fy, 0, 5.2, 0.6, 2 * zh, MAT.steel);
      for (let z = -zh + 3; z < zh; z += 5.6) for (const s of [-1, 1]) b.box(x + s * 1.35, y - 7.55, z, 1.7, 7.5, 0.22, MAT.steel);
    } else b.box(x, y - 2.6, 0, 1.4, 3.2, 2 * zh, MAT.steel);
  }
  for (let j = 0; j <= 20; j++) {
    const z = -zh + j * gz;
    if (j % 5 === 2) {               // (kept clear of the avenue's own line)
      const cx = (x0 + x1) / 2;
      b.box(cx, y - 7.2, z, x1 - x0, 6, 0.9, MAT.steel);
      for (const fy of [-10.4, -4.0]) b.box(cx, y + fy, z, x1 - x0, 0.5, 3.8, MAT.steel);
      for (let x = x0 + 3; x < x1; x += 5.6) for (const s of [-1, 1]) b.box(x, y - 7.2, z + s * 1.0, 0.2, 5.6, 1.2, MAT.steel);
    } else b.box((x0 + x1) / 2, y - 3.4, z, x1 - x0, 1.8, 0.9, MAT.steel);
  }
  for (const z of [-zh, zh]) {
    b.box((x0 + x1) / 2, y - 7, z, x1 - x0, 12, 5, MAT.concrete);
    b.railing([x0, y - 1, z - 1.9 * Math.sign(z)], [x1, y - 1, z - 1.9 * Math.sign(z)], MAT.steel, { spacing: 4 });
  }
  for (const x of [x0, x1]) b.box(x, y - 7, 0, 5, 12, 2 * zh, MAT.concrete);
  // a pedestal for every spire, tied into the grillage by slender ribs
  for (const [x, z] of layout) {
    b.box(x, y - 0.55, z, 3.2, 1.1, 3.2, MAT.concrete, 'ny');
    b.box(x, y - 1.35, z, 6.4, 0.14, 0.34, MAT.steel);
    b.box(x, y - 1.35, z, 0.34, 0.14, 6.4, MAT.steel);
  }
  // perimeter pylons with stays
  const pylons = [];
  // a row along the far side, only the two corners on the near side: the face of the
  // model stays open to the south
  for (let x = x0; x <= x1 + 1; x += (x1 - x0) / 5) pylons.push([x, -zh - 26]);
  pylons.push([x0, zh + 26], [x1, zh + 26]);
  pylons.push([x0 - 26, 0]);
  for (const [px, pz] of pylons) {
    for (let k = 0; k < 14; k++) {
      const h = (ROOF_Y + 120) / 14, w = 46 - k * 2.35;
      b.chamferBox(px, k * h + h / 2, pz, w, h - 0.8, w, 1.1, MAT.concrete);
      b.box(px, k * h + h - 0.3, pz, w - 2.4, 1.0, w - 2.4, MAT.steel);
      // a pair of fins on every face, so the shaft models in the low light
      for (const s of [-1, 1]) for (const o of [-0.22, 0.22]) {
        b.box(px + o * w, k * h + h / 2, pz + s * (w / 2 + 0.55), 1.3, h - 2.4, 1.1, MAT.concrete);
        b.box(px + s * (w / 2 + 0.55), k * h + h / 2, pz + o * w, 1.1, h - 2.4, 1.3, MAT.concrete);
      }
      // a gallery round each joint
      const g = w / 2 + 2.6, gy = k * h + h - 0.9;
      for (const s of [-1, 1]) {
        b.box(px, gy, pz + s * (w / 2 + 1.5), 2 * g, 0.25, 2.4, MAT.steel);
        b.box(px + s * (w / 2 + 1.5), gy, pz, 2.4, 0.25, w + 0.6, MAT.steel);
        b.railing([px - g, gy + 0.12, pz + s * g], [px + g, gy + 0.12, pz + s * g], MAT.brushed, { spacing: 2.4 });
        b.railing([px + s * g, gy + 0.12, pz - g], [px + s * g, gy + 0.12, pz + g], MAT.brushed, { spacing: 2.4 });
      }
    }
    b.box(px, y - 7, pz - Math.sign(pz) * (Math.abs(pz) > zh ? 13 : 0), 8, 10, 40, MAT.concrete);
    const inward = Math.abs(pz) > zh ? [0, -Math.sign(pz)] : [px > 0 ? -1 : 1, 0];
    for (const d of [90, 190, 290]) {
      for (const lateral of [-0.42, 0.42]) {
        b.beam([px, ROOF_Y + 112, pz], [px + (inward[0] + lateral * Math.abs(inward[1])) * d, y - 1, pz + (inward[1] + lateral * Math.abs(inward[0])) * d], 0.7, 0.7, MAT.brushed);
      }
    }
  }
  return { geometry: b.geometry(), pylons };
}

// The plain: paving to the horizon, scored by a grid of shallow water channels.
export function plain() {
  const b = new Builder();
  const R = 70000, step = 240, w = 7;
  const lines = [];
  for (let v = -1920; v <= 1920; v += step) lines.push(v);
  const cuts = [-R, ...lines.flatMap((v) => [v - w / 2, v + w / 2]), R];
  const xcuts = [-R, ...Array.from({ length: 19 }, (_, i) => -2160 + i * step).flatMap((v) => [v - w / 2, v + w / 2]), R];
  for (let i = 0; i + 1 < xcuts.length; i++) {
    for (let j = 0; j + 1 < cuts.length; j++) {
      const wetX = i % 2 === 1, wetZ = j % 2 === 1;
      const xa = xcuts[i], xb = xcuts[i + 1], za = cuts[j], zb = cuts[j + 1];
      const wet = (wetX && Math.abs(za) < 2000 && Math.abs(zb) < 2000) || (wetZ && xa > -2400 && xb < 2400);
      const y = wet ? -0.35 : 0;
      b.quad([xa, y, zb], [xb, y, zb], [xb, y, za], [xa, y, za], wet ? MAT.water : MAT.basalt, [0, 1, 0]);
      if (!wet || (wetX && wetZ)) continue;
      if (wetZ) {
        b.box((xa + xb) / 2, -0.19, za, xb - xa, 0.4, 0.04, MAT.concrete, 'py ny px nx');
        b.box((xa + xb) / 2, -0.19, zb, xb - xa, 0.4, 0.04, MAT.concrete, 'py ny px nx');
      } else {
        b.box(xa, -0.19, (za + zb) / 2, 0.04, 0.4, zb - za, MAT.concrete, 'py ny pz nz');
        b.box(xb, -0.19, (za + zb) / 2, 0.04, 0.4, zb - za, MAT.concrete, 'py ny pz nz');
      }
    }
  }
  return b.geometry();
}
