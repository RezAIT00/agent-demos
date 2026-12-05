// ───────────────────────────────────────────────────────────────────────────
// The hill district of 2025: three contour streets wrapped round the slopes
// below the tower plaza, lined with terraced mid-rise blocks, retaining walls,
// street trees, lamps, traffic and people.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M } from '../mesh.js';
import { PI, rng, lerp } from '../util.js';
import { fleet } from './common.js';
import { sedan, suv, van, pickWalker } from './city_kit.js';

const CZ = -420;
const RADII = [236, 292, 348];
const HALF = 4.4; // half carriageway

// the flight comes down this face: keep it low there
const corridor = (x, z) => x > -20 && x < 150 && z > -330;

export function hillShape(S) {
  const g = S.ground;
  S.hillRoads = [];
  for (const R of RADII) {
    let run = [];
    const flush = () => {
      if (run.length > 9) S.hillRoads.push({ R, pts: run.filter((_, i) => i % 3 === 0 || i === run.length - 1) });
      run = [];
    };
    for (let a = -PI * 0.46; a <= PI * 1.46; a += 4 / R) {
      const x = Math.cos(a) * R, z = CZ + Math.sin(a) * R;
      const ok = z < -46 && x * x + z * z < 930 * 930 && g.height(x, z) > 12 && g.free(x, z, OCC.ROAD | OCC.WATER) && g.freeRect(x, z, 7, 7, 0, OCC.ROAD | OCC.WATER);
      if (ok) run.push([x, z]);
      else flush();
    }
    flush();
  }
  for (const road of S.hillRoads) {
    road.grade = g.gradeAlong(road.pts, 6, 5, 10);
    g.paintLine(GM.PAVING, road.pts, HALF * 2 + 8.5, 1);
    g.paintLine(GM.ASPHALT, road.pts, HALF * 2, 1);
    g.markLine(road.pts, HALF + 0.4, OCC.ROAD);
  }

  // lots on both sides of every street
  const r = rng(4411);
  const p = new THREE.Vector3();
  S.lots = [];
  for (const road of S.hillRoads) {
    const line = road.grade.line;
    for (const side of [-1, 1]) {
      let s = 3;
      while (s < line.length - 10) {
        const w = r.range(10, 19), d = r.range(9, 13);
        const mid = s + w / 2;
        if (mid + w / 2 > line.length) break;
        line.at(mid, p);
        const l = Math.hypot(p.x, p.z - CZ) || 1;
        const nx = p.x / l, nz = (p.z - CZ) / l;
        const off = (HALF + 2.4 + d / 2) * side;
        const x = p.x + nx * off, z = p.z + nz * off;
        const yaw = Math.atan2(-side * nx, -side * nz); // front toward the street
        if (z < -34 && x * x + z * z < 950 * 950 && g.freeRect(x, z, w / 2 - 0.4, d / 2 - 0.4, yaw, OCC.ROAD | OCC.WATER | OCC.BUILD)) {
          S.lots.push({ x, z, w, d, yaw, side, y: road.grade.profile(mid), seed: r.int(0, 1e6) });
          g.markRect(x, z, w / 2, d / 2, yaw, OCC.BUILD);
          s += w + r.range(0.4, 3.6);
        } else s += 6;
      }
    }
  }
  // garden houses scattered over the slopes between the streets
  for (const R of [266, 320, 378]) {
    for (let a = -PI * 0.44; a <= PI * 1.44; a += 13 / R) {
      if (r() < 0.4) continue;
      const rr = R + r.range(-7, 7);
      const x = Math.cos(a) * rr, z = CZ + Math.sin(a) * rr;
      const w = r.range(7, 10.5), d = r.range(6, 8);
      const yaw = Math.atan2(Math.cos(a), Math.sin(a)) + r.range(-0.25, 0.25); // front looks downhill
      if (z > -34 || x * x + z * z > 940 * 940 || g.height(x, z) < 9) continue;
      if (!g.freeRect(x, z, w / 2 + 1, d / 2 + 1, yaw, OCC.ROAD | OCC.WATER | OCC.BUILD)) continue;
      S.lots.push({ x, z, w, d, yaw, side: 0, villa: true, y: g.height(x, z) + 0.8, seed: r.int(0, 1e6) });
      g.markRect(x, z, w / 2, d / 2, yaw, OCC.BUILD);
    }
  }
  // paved forecourts so no scrub shows between the doors and the kerb
  for (const L of S.lots) {
    const c = Math.cos(L.yaw), s = Math.sin(L.yaw);
    const hw = L.w / 2 + (L.villa ? 0.8 : 2.2), hd = L.d / 2 + (L.villa ? 0.8 : 3.0);
    g.paintPoly(GM.PAVING, [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [L.x + c * u + s * v, L.z - s * u + c * v]), L.villa ? 0.6 : 1);
  }
}

const WALLS = [0xe8e0d0, 0xd8c4a8, 0xc8d0d4, 0xe4d4c0, 0xb8a890, 0xf0ece4, 0xc89880, 0xa8b4a0];
const BRICKS = [0x8a4a34, 0x9a5c40, 0x6e3c30, 0xa87858];
const GLASS = [0x9cc0c8, 0xc8bca0, 0x8aa8c8, 0xb0c4cc];
const ROOFS = [0x9a4a30, 0x5c6068, 0x8a3c2c, 0x44484e];

// one window as a quad on face f (0 front, 1 back, 2 left, 3 right)
function pane(mb, f, u, y, w, h, wd, dp) {
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const e = 0.03;
  if (f === 0) mb.quad([u - w / 2, y, dp + e], [u + w / 2, y, dp + e], [u + w / 2, y + h, dp + e], [u - w / 2, y + h, dp + e], uv);
  else if (f === 1) mb.quad([u + w / 2, y, -dp - e], [u - w / 2, y, -dp - e], [u - w / 2, y + h, -dp - e], [u + w / 2, y + h, -dp - e], uv);
  else if (f === 2) mb.quad([-wd - e, y, u - w / 2], [-wd - e, y, u + w / 2], [-wd - e, y + h, u + w / 2], [-wd - e, y + h, u - w / 2], uv);
  else mb.quad([wd + e, y, u + w / 2], [wd + e, y, u - w / 2], [wd + e, y + h, u - w / 2], [wd + e, y + h, u + w / 2], uv);
}

function block(S, lot, r) {
  const mb = S.mb;
  const g = S.ground;
  const { x, z, w, d, yaw, y } = lot;
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  // lowest ground under the footprint sets the foot of the plinth
  let low = y;
  for (const u of [-w / 2, 0, w / 2]) for (const v of [-d / 2, d / 2]) low = Math.min(low, g.height(x + u * c + v * sn, z - u * sn + v * c));
  const foot = low - y - 1.2;
  const low1 = corridor(x, z);
  const tall = !low1 && r() < 0.11;
  const floors = tall ? r.int(11, 17) : low1 ? r.int(2, 4) : r.int(3, 8);
  const FH = 3.15;
  const H = floors * FH + 0.6;
  const style = tall ? (r() < 0.6 ? 2 : 0) : r.int(0, 2);
  const hw = w / 2 - 0.2, hd = d / 2 - 0.2;
  mb.push(x, y, z, yaw);

  if (style === 2) mb.set(M.CURTAIN, r.pick(GLASS), r.int(0, 3), lot.seed & 255);
  else if (style === 1) mb.set(M.BRICK, r.pick(BRICKS));
  else mb.set(M.PLASTER, r.pick(WALLS));
  const wall = [mb.mat, mb.r, mb.g, mb.b, mb.p1, mb.p2, mb.aux];
  mb.box(0, 0, 0, hw * 2, H, hd * 2, 0b110011);
  // downhill the building simply has more storeys, standing on a stone footing
  if (foot < -0.1) {
    [mb.mat, mb.r, mb.g, mb.b, mb.p1, mb.p2, mb.aux] = wall;
    mb.buf = null;
    const base = Math.min(foot + 1.8, -0.1);
    mb.box(0, base, 0, hw * 2, -base + 0.02, hd * 2, 0b110011);
    mb.set(M.ASHLAR, r.pick([0xa89a84, 0x8e877c, 0xb8aa92]));
    mb.box(0, foot, 0, w, base - foot + 0.05, d);
    mb.set(M.CONCRETE, 0xd8d2c6);
    mb.box(0, base - 0.08, 0, w + 0.15, 0.18, d + 0.15);
    mb.box(0, -0.1, 0, w + 0.2, 0.22, d + 0.2);
    mb.detail(1);
    if (style !== 2) {
      const frame = 0x34383e;
      for (let yy = -FH + 0.9; yy > base + 0.3; yy -= FH) {
        for (let face = 1; face < 4; face++) {
          const span = face < 2 ? hw * 2 : hd * 2;
          const n = Math.max(2, Math.floor((span - 1) / 2.7));
          for (let k = 0; k < n; k++) {
            mb.set(M.WINDOW, frame, 2 * 16 + 2, r.int(0, 255), 0.3);
            pane(mb, face, -span / 2 + ((k + 0.5) / n) * span, yy, 1.3, 1.5, hw, hd);
          }
        }
        if (r() < 0.3) {
          mb.set(M.CONCRETE, 0xd8d4cc);
          mb.box(0, yy - 0.95, -hd - 0.7, hw * 2 - 1.2, 0.14, 1.4);
          mb.set(M.LEAFY, 0x52802e);
          mb.box(r.range(-hw + 1.5, hw - 1.5), yy - 0.82, -hd - 1.0, r.range(1.5, 3.5), 0.6, 0.6);
        }
      }
    }
    mb.detail(0);
  }
  mb.detail(1);
  if (style !== 2) {
    const frame = r.pick([0x30343a, 0x2c2420, 0x44484c]);
    const cols = Math.max(2, Math.floor((hw * 2 - 1) / 2.5));
    const colsS = Math.max(2, Math.floor((hd * 2 - 1) / 2.7));
    for (let f = 0; f < floors; f++) {
      const yy = f * FH + 1.05;
      for (let face = 0; face < 4; face++) {
        const n = face < 2 ? cols : colsS;
        const span = face < 2 ? hw * 2 : hd * 2;
        for (let k = 0; k < n; k++) {
          if (f === 0 && face === 0) continue;
          const u = -span / 2 + ((k + 0.5) / n) * span;
          mb.set(M.WINDOW, frame, 2 * 16 + 2, r.int(0, 255), 0.3);
          pane(mb, face, u, yy, 1.35, 1.55, hw, hd);
          mb.detail(2);
          mb.set(M.CONCRETE, 0xdcd8d0);
          if (face === 0) mb.box(u, yy - 0.12, hd + 0.07, 1.55, 0.1, 0.16);
          else if (face === 1) mb.box(u, yy - 0.12, -hd - 0.07, 1.55, 0.1, 0.16);
          mb.detail(1);
        }
      }
    }
  } else {
    mb.set(M.CONCRETE, 0xdcd8d0);
    for (let f = 1; f < floors; f += 2) mb.box(0, f * FH, 0, hw * 2 + 0.25, 0.16, hd * 2 + 0.25);
  }
  // balconies along the street front of the rendered blocks
  if (style === 0) {
    for (let f = 1; f < floors; f++) {
      mb.set(M.CONCRETE, 0xe4e0d8);
      mb.box(0, f * FH - 0.1, hd + 0.55, hw * 2 - 1, 0.14, 1.1);
      mb.set(r() < 0.5 ? M.DARKGLASS : M.IRON, r() < 0.5 ? 0x4a6874 : 0x2c3034, 0, 0, 0.1);
      mb.box(0, f * FH + 0.04, hd + 1.07, hw * 2 - 1, 0.95, 0.05);
      if (r() < 0.5) {
        mb.detail(2);
        mb.set(M.LEAFY, 0x4a7a2c);
        mb.box(r.range(-hw + 1.5, hw - 1.5), f * FH + 0.05, hd + 0.8, r.range(0.8, 2.2), 0.55, 0.4);
        mb.detail(1);
      }
    }
  }
  // shopfront and sign at street level
  mb.set(M.DARKGLASS, 0x26343e, 0, 0, 0.35);
  mb.box(0, 0.15, hd + 0.04, hw * 2 - 1.2, 2.5, 0.08);
  mb.detail(2);
  mb.set(M.FABRIC, r.pick([0xa83428, 0x1c5a48, 0x2c4068, 0xc89030, 0xe8e0d0]));
  const aw = hw * 2 - 1.6;
  mb.quad([-aw / 2, 2.55, hd + 1.1], [aw / 2, 2.55, hd + 1.1], [aw / 2, 3.0, hd + 0.05], [-aw / 2, 3.0, hd + 0.05]);
  mb.set(M.EMIT, r.pick([0xffd8a0, 0xa0e8ff, 0xff90a0, 0xd8ffa0]), 0, 0, 1.5);
  mb.box(r.range(-1.5, 1.5), 3.05, hd + 0.1, r.range(2, aw - 1), 0.34, 0.06);
  mb.set(M.STEEL, 0x2c3034);
  for (let u = -aw / 2 + 0.4; u < aw / 2; u += 2.2) mb.box(u, 0.15, hd + 0.1, 0.09, 2.4, 0.06);
  mb.set(M.TIMBER, 0x4a3020);
  mb.box(r.range(-hw + 1.4, hw - 1.4), 0.1, hd + 0.12, 1.1, 2.3, 0.06);
  mb.detail(0);

  // roof
  if (!tall && style !== 2 && floors <= 5 && r() < 0.45) {
    mb.set(M.TILE, r.pick(ROOFS));
    mb.hip(0, H, 0, hw * 2, hd * 2, r.range(1.8, 3), 0.5);
    mb.detail(1);
    mb.set(M.BRICK, 0x7a4434);
    mb.box(r.range(-hw + 1.5, hw - 1.5), H + 0.4, r.range(-1, 1), 0.8, 2.2, 0.8);
    mb.detail(0);
  } else {
    mb.set(M.CONCRETE, 0x77736c);
    mb.box(0, H - 0.05, 0, hw * 2, 0.12, hd * 2);
    mb.detail(1);
    mb.set(M.CONCRETE, 0xcac6be);
    mb.box(0, H, hd - 0.1, hw * 2, 0.75, 0.2);
    mb.box(0, H, -hd + 0.1, hw * 2, 0.75, 0.2);
    mb.box(-hw + 0.1, H, 0, 0.2, 0.75, hd * 2 - 0.4);
    mb.box(hw - 0.1, H, 0, 0.2, 0.75, hd * 2 - 0.4);
    mb.box(r.range(-hw / 2, hw / 2), H + 0.05, -hd / 2, 3, 2.3, 2.6);
    mb.detail(2);
    if (r() < 0.55) {
      mb.set(M.SOLAR, 0x12204a);
      for (let u = -hw + 1; u < hw - 3.4; u += 3.2) mb.sheet([u, H + 0.35, hd - 0.9], [u + 2.9, H + 0.35, hd - 0.9], [u + 2.9, H + 1.15, hd - 2.5], [u, H + 1.15, hd - 2.5], [[0, 0], [2.9, 0], [2.9, 1.8], [0, 1.8]]);
    } else {
      mb.set(M.LEAFY, 0x56822e);
      mb.box(0, H + 0.1, hd / 3, hw * 1.4, 0.35, hd * 0.7);
    }
    mb.set(M.CORRUGATED, 0xb8bcc0);
    for (let k = 0; k < 4; k++) mb.box(r.range(-hw + 1.2, hw - 1.2), H + 0.1, r.range(-hd + 1, 0), 1.5, 0.9, 1.1);
    if (r() < 0.35) {
      mb.set(M.TIMBER, 0x6a4830);
      const tx = r.range(-hw + 2, hw - 2);
      mb.cyl(tx, H + 1.6, 0.4, 1.2, 1.2, 2.2, 10, 2);
      mb.cone(tx, H + 3.8, 0.4, 1.35, 0.8, 10);
      mb.set(M.IRON, 0x24282c);
      for (const [ax, az] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) mb.box(tx + ax, H, 0.4 + az, 0.12, 1.65, 0.12);
    }
    mb.detail(0);
  }
  mb.pop();
}

function villa(S, lot, r) {
  const mb = S.mb;
  const g = S.ground;
  const { x, z, w, d, yaw, y } = lot;
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  let low = y;
  for (const u of [-w / 2, w / 2]) for (const v of [-d / 2, d / 2]) low = Math.min(low, g.height(x + u * c + v * sn, z - u * sn + v * c));
  const hw = w / 2, hd = d / 2;
  const floors = r.int(1, 2);
  const H = floors * 3 + 0.3;
  mb.push(x, y, z, yaw);
  mb.set(M.ASHLAR, 0x948c7e);
  mb.box(0, low - y - 0.8, 0, w + 0.5, y - low + 0.85, d + 0.5);
  mb.set(M.PLASTER, r.pick(WALLS));
  mb.box(0, 0, 0, w, H, d, 0b110011);
  mb.set(M.TILE, r.pick(ROOFS));
  mb.hip(0, H, 0, w, d, r.range(1.6, 2.5), 0.55);
  mb.detail(1);
  for (let f = 0; f < floors; f++)
    for (let face = 0; face < 4; face++) {
      const span = face < 2 ? w : d;
      const n = Math.max(1, Math.floor((span - 1) / 2.6));
      for (let k = 0; k < n; k++) {
        mb.set(M.WINDOW, 0x3a302a, 2 * 16 + 2, r.int(0, 255), 0.35);
        pane(mb, face, -span / 2 + ((k + 0.5) / n) * span, f * 3 + 0.95, 1.15, 1.35, hw, hd);
      }
    }
  mb.set(M.TIMBER, 0x4a3020);
  mb.box(r.range(-hw + 1.2, hw - 1.2), 0.05, hd + 0.04, 1.0, 2.2, 0.06);
  mb.set(M.BRICK, 0x7a4434);
  mb.box(r.range(-hw + 1.4, hw - 1.4), H + 0.3, r.range(-1, 1), 0.65, 2.0, 0.65);
  // a terrace with rail toward the view
  mb.set(M.CONCRETE, 0xbab4a8);
  mb.box(0, -0.12, hd + 1.4, w + 0.5, 0.17, 2.8);
  mb.set(M.IRON, 0x2c3034);
  mb.box(0, 1.0, hd + 2.75, w + 0.5, 0.06, 0.06);
  for (let u = -hw; u <= hw + 0.01; u += 1.4) mb.box(u, 0.05, hd + 2.75, 0.05, 0.98, 0.05);
  mb.detail(0);
  mb.pop();
  for (let k = 0; k < 2; k++) {
    const u = (k ? 1 : -1) * (hw + r.range(1.6, 3)), v = r.range(-hd, hd);
    S.flora.add(r() < 0.5 ? 'street' : 'column', x + u * c + v * sn, z - u * sn + v * c, r.range(0.55, 0.9));
  }
}

export function hillCity(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = rng(9120);
  for (const lot of S.lots) {
    if (lot.villa) villa(S, lot, r);
    else block(S, lot, r);
    if (lot.seed % 3 === 0) S.light(lot.x, lot.z, 15, 0xffcf8a, 0.34, 0);
  }

  const p = new THREE.Vector3(), t = new THREE.Vector3();
  const cars = [sedan(0xdde0e4), sedan(0x1a1c22), sedan(0xa81c18), suv(0x2c4a40), van(0xe8e8e4, 0x1c6a48), sedan(0xf0b408, { taxi: true })];
  const carItems = cars.map(() => []);
  const walkers = [];
  S.hillRoads.forEach((road, ri) => {
    const line = road.grade.line;
    const L = line.length;
    const at = (s, off) => {
      line.at(s, p);
      const l = Math.hypot(p.x, p.z - CZ) || 1;
      const x = p.x + (p.x / l) * off, z = p.z + ((p.z - CZ) / l) * off;
      return [x, road.grade.profile(s), z];
    };
    // the carriageway, with its markings
    mb.detail(1);
    mb.set(M.ROAD, 0x2c2c30, 2, 0);
    let prev = null;
    for (let s = 0; s <= L; s += Math.min(3, L - s || 3)) {
      line.tangent(Math.min(s, L - 0.01), t);
      const nl = Math.hypot(t.x, t.z) || 1;
      const nx = -t.z / nl, nz = t.x / nl;
      line.at(s, p);
      const y = road.grade.profile(s) + 0.05;
      const A = [p.x + nx * HALF, y, p.z + nz * HALF], B = [p.x - nx * HALF, y, p.z - nz * HALF];
      if (prev) mb.quad(prev.A, A, B, prev.B, [[-HALF, prev.s], [-HALF, s], [HALF, s], [HALF, prev.s]]);
      prev = { A, B, s };
    }
    mb.detail(0);
    // retaining walls above, guard rails below, wherever no building stands
    for (let s = 1.5; s < L - 1.5; s += 3) {
      line.tangent(s, t);
      const yaw = Math.atan2(-t.z, t.x);
      for (const side of [-1, 1]) {
        const [x, y, z] = at(s, (HALF + 2.3) * side);
        const [bx, , bz] = at(s, (HALF + 3.6) * side);
        if (!g.free(bx, bz, OCC.BUILD)) continue;
        const behind = g.height(bx, bz);
        mb.push(x, y, z, yaw);
        if (side < 0 && behind > y + 0.7) {
          mb.set(M.ASHLAR, 0x9a9286);
          mb.box(0, -0.6, 0, 3.15, Math.min(behind - y + 1.0, 9), 0.55);
          mb.detail(2);
          mb.set(M.CONCRETE, 0xcac4b8);
          mb.box(0, Math.min(behind - y + 0.4, 8.4), 0, 3.15, 0.16, 0.75);
          mb.detail(0);
        } else if (side > 0 && behind < y - 0.7) {
          mb.set(M.CONCRETE, 0x8e8a82);
          mb.box(0, -Math.min(y - behind + 0.8, 9), 0, 3.15, Math.min(y - behind + 0.8, 9) + 0.15, 0.5);
          mb.detail(2);
          mb.set(M.STEEL, 0xb8c0c8);
          mb.box(0, 1.05, 0, 3.15, 0.07, 0.07);
          mb.box(0, 0.15, 0, 0.07, 0.95, 0.07);
          mb.detail(0);
        }
        mb.pop();
      }
    }
    // street trees, lamps
    for (let s = 6; s < L - 4; s += 11) {
      const side = (Math.floor(s / 11) & 1) * 2 - 1;
      const [x, y, z] = at(s, (HALF + 1.1) * side);
      S.flora.add('street', x, z, r.range(0.55, 0.85), r() * PI * 2, y);
      if (Math.floor(s / 11) % 3 === 0) {
        const [lx, ly, lz] = at(s + 5, -(HALF + 0.8) * side);
        mb.detail(1);
        mb.set(M.STEEL, 0x3a4048);
        mb.cyl(lx, ly, lz, 0.12, 0.08, 6.4, 6, 0);
        mb.set(M.EMIT, 0xffe0b0, 0, 0, 2.4);
        mb.box(lx, ly + 6.35, lz, 0.55, 0.16, 0.55);
        mb.detail(0);
        S.light(lx, lz, 11, 0xffd29a, 0.5, 0);
      }
    }
    // two-way traffic and two pavements, each a closed circuit so nothing jumps
    const circuit = (off, lift, step) => {
      const pts = [];
      for (let s = 1; s < L - 1; s += step) {
        const [x, y, z] = at(s, off);
        pts.push([x, y + lift, z]);
      }
      for (let s = L - 1; s > 1; s -= step) {
        const [x, y, z] = at(s, -off);
        pts.push([x, y + lift, z]);
      }
      return S.paths.add(pts, { closed: true });
    };
    const lane = circuit(2.1, 0.06, 5);
    const len = S.paths.length(lane);
    const n = Math.max(2, Math.floor(len / 55));
    for (let k = 0; k < n; k++) carItems[(k * 7 + ri) % cars.length].push([lane, (k / n) * len + r.range(-8, 8), 7.5, 0]);
    walkers.push(circuit(HALF + 1.5, 0.1, 4));
  });
  cars.forEach((build, k) => {
    if (carItems[k].length) fleet(S, `hill_car${k}`, build, { items: carItems[k], ranges: [[0, 0, 150, 200], [150, 200, 1e7, 1e7 + 1]] });
  });
  for (const path of walkers) {
    const len = S.paths.length(path);
    const count = Math.floor(len / 17);
    for (let k = 0; k < 4; k++) pickWalker(C.P, r).walk(path, Math.max(1, Math.round(count / 4)), { speed: lerp(1.0, 1.5, r()), spread: 0.7, scale: 1 });
  }
}
