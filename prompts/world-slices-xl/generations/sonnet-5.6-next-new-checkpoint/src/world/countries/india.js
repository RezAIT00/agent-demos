// India: the Taj Mahal and its gardens, the Yamuna with boats and washing ghats,
// a crowded market town of auto-rickshaws, cows and saris, kites overhead, farm
// villages, an old hill fort, and a forgotten stepwell sliced open by the cut face.
import { Geo, M } from '../geo.js';
import {
  S, C, windowAt, doorAt, flatRoof, gableRoof, awning, signBoard, sack, spiceCone, pot, crate, barrel,
  cable, laundry, balconyAt, bench, stoneWall, hipRoof,
} from '../kit.js';
import { N, TAJ, GARDEN, GATE, FORECOURT, TOWN, TEMPLE, SMALL_MOSQUE, yamuna, yamunaSpill, stream, mainRoad, bazaarStreet, townStreets, riverRoad, indiaField } from '../../layout/india.js';
import { Path, ACT, AACT, BACT, SARIS } from '../life.js';
import { scatter } from '../vegetation.js';
import { rock, cavityFrame, roomShell, chamberLamp, linePoints, streetLoop, stroll, mill, stall, poleLine } from './common.js';
import { tajComplex, bay, archPts, chhatri, onionDome, jali, heading, facing } from './taj.js';
import { rng, TAU, noise2, fbm, clamp, lerp, smooth } from '../../lib/math.js';
import { halfWidth } from '../../layout/common.js';

const W = 5;
let life = null;
const PAINT = [[0.56, 0.28, 0.07], [0.6, 0.22, 0.19], [0.09, 0.23, 0.48], [0.68, 0.64, 0.55], [0.09, 0.35, 0.33], [0.43, 0.15, 0.07], [0.7, 0.45, 0.09], [0.28, 0.41, 0.2], [0.66, 0.53, 0.33], [0.52, 0.11, 0.1], [0.36, 0.18, 0.4], [0.6, 0.36, 0.2]];
const SHUTTER = [[0.02, 0.15, 0.13], [0.02, 0.08, 0.28], [0.18, 0.05, 0.02], [0.05, 0.19, 0.05], [0.3, 0.06, 0.03], [0.09, 0.05, 0.03]];
const CLOTH = [[0.75, 0.02, 0.12], [0.85, 0.28, 0.005], [0.9, 0.56, 0.01], [0.02, 0.3, 0.16], [0.02, 0.12, 0.55], [0.55, 0.01, 0.35], [0.02, 0.38, 0.4], [0.7, 0.66, 0.55]];
const STREET = ['man', 'man', 'sari', 'sari', 'kurta', 'man', 'woman', 'sari'];
const shade = () => S([0.028, 0.02, 0.014], M.PLAIN, 0.9);
const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// ---- the town -------------------------------------------------------------------
const SQUARE = { x: 1112, z: 92, r: 21 };

function streetList() {
  return [{ line: mainRoad, half: 5, kind: 'main' }, { line: bazaarStreet, half: 9, kind: 'bazaar' }, ...townStreets.map((line) => ({ line, half: 3.2, kind: 'lane' })), { line: riverRoad, half: 5, kind: 'main' }];
}

function planTown() {
  const R = rng(501);
  const lots = [];
  const streets = streetList();
  const taken = [];
  const free = (x, z, r) => taken.every((q) => Math.abs(q.x - x) > r + q.r || Math.abs(q.z - z) > r + q.r);
  // first pass lines the streets, second fills the blocks behind
  for (const st of streets) {
    const o = {};
    for (const side of [1, -1]) {
      let s = 4 + R() * 3;
      while (s < st.line.length - 4) {
        const w = R.range(6.4, 10.5), dep = R.range(6.6, 9);
        st.line.at(s + w / 2, o);
        const off = st.half + dep / 2 + (st.kind === 'bazaar' ? 2.2 : 0.7);
        const x = o.x - o.tz * off * side, z = o.z + o.tx * off * side;
        s += w + 0.25;
        if (x < TOWN.x0 + 4 || x > TOWN.x1 - 3 || Math.abs(z) > TOWN.z1 - 4) continue;
        if (Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 27 || Math.hypot(x - SMALL_MOSQUE.x, z - SMALL_MOSQUE.z) < 31 || Math.hypot(x - SQUARE.x, z - SQUARE.z) < SQUARE.r + 6) continue;
        let ok = true;
        for (const other of streets) {
          const n = other.line.near(x, z);
          if (n.d < other.half + Math.min(w, dep) / 2 - 0.2) { ok = false; break; }
        }
        const rad = Math.max(w, dep) / 2 - 0.9;
        if (!ok || !free(x, z, rad)) continue;
        taken.push({ x, z, r: rad });
        lots.push({ x, z, w, d: dep, yaw: facing(o.x - x, o.z - z), floors: st.kind === 'lane' ? R.int(2, 3) : R.int(2, 4), shop: st.kind !== 'lane' || R() < 0.22, front: st.kind });
      }
    }
  }
  for (let x = TOWN.x0 + 8; x < TOWN.x1 - 6; x += 10.4) {
    for (let z = TOWN.z0 + 8; z < TOWN.z1 - 6; z += 10.2) {
      const px = x + R.range(-1.2, 1.2), pz = z + R.range(-1.2, 1.2);
      if (Math.hypot(px - TEMPLE.x, pz - TEMPLE.z) < 27 || Math.hypot(px - SMALL_MOSQUE.x, pz - SMALL_MOSQUE.z) < 31 || Math.hypot(px - SQUARE.x, pz - SQUARE.z) < SQUARE.r + 5) continue;
      let ok = true, best = null, bd = 1e9;
      for (const st of streets) {
        const n = st.line.near(px, pz);
        if (n.d < st.half + 4.6 + (st.kind === 'bazaar' ? 2 : 0)) { ok = false; break; }
        if (n.d < bd) { bd = n.d; best = [n.px, n.pz]; }
      }
      if (!ok || !free(px, pz, 3.5) || R() < 0.1) continue;
      taken.push({ x: px, z: pz, r: 3.5 });
      lots.push({ x: px, z: pz, w: R.range(6.6, 8.4), d: R.range(6.4, 8), yaw: best ? facing(best[0] - px, best[1] - pz) : R.int(0, 3) * 1.5708, floors: R.int(1, 3), shop: false, front: 'back' });
    }
  }
  return lots;
}

function jharokha(d, u, y, z, wall, trim) {
  d.style(trim);
  d.box(u, y - 0.12, z + 0.47, 2.1, 0.14, 0.95);
  for (const s of [-0.75, 0, 0.75]) d.tube([[u + s, y - 0.78, z + 0.02], [u + s, y - 0.5, z + 0.34], [u + s, y - 0.12, z + 0.8]], [0.05, 0.07, 0.09], 4);
  for (let i = -1; i <= 1; i++) {
    bay(d, { x0: u + i * 0.64 - 0.32, x1: u + i * 0.64 + 0.32, y0: y, y1: y + 2.05, z: z + 0.88, W: 0.47, base: y + 0.62, spring: y + 1.38, apex: y + 1.78, depth: 0.1, wall, back: shade(), n: 3 });
  }
  d.style(wall);
  for (const s of [-1, 1]) d.box(u + s * 0.93, y, z + 0.45, 0.08, 2.05, 0.86);
  d.style(trim);
  d.box(u, y + 2.05, z + 0.5, 2.36, 0.1, 1.2);
  d.lathe(u, y + 2.14, z + 0.4, [[0.72, 0], [0.8, 0.22], [0.58, 0.52], [0.22, 0.74], [0.05, 0.84], [0.03, 1.05]], 12);
}

function rooftop(d, m, R, w, dep, H, trim, paint) {
  if (R() < 0.6) {
    const x = R.range(-w / 3, w / 3), z = R.range(-dep / 3, 0);
    const tank = S(R() < 0.5 ? [0.03, 0.03, 0.034] : [0.02, 0.14, 0.45], M.PLAIN, 0.4);
    d.style(tank);
    d.cylinder(x, H + 0.45, z, 0.62, 0.62, 1.0, 14, true);
    d.lathe(x, H + 1.45, z, [[0.62, 0], [0.5, 0.12], [0.2, 0.16], [0.2, 0.24], [0, 0.25]], 14);
    for (const yy of [0.62, 0.92, 1.22]) d.cylinder(x, H + yy, z, 0.645, 0.645, 0.06, 14, false);
    m.style(S(C.steel, M.METAL));
    m.tube([[x + 0.55, H + 0.55, z], [x + 0.82, H + 0.5, z], [x + 0.84, H + 0.05, z], [x + 0.9, H + 0.04, z + dep * 0.3]], 0.035, 6);
    d.style(S(C.darkSteel, M.METAL));
    for (const a of [-0.4, 0.4]) for (const b of [-0.4, 0.4]) d.box(x + a, H, z + b, 0.07, 0.46, 0.07);
  }
  if (R() < 0.4) {
    const x = R.range(-w / 5, w / 5);
    d.style(S(tint(paint, R.range(0.9, 1.08)), M.PLASTER));
    d.box(x, H, -dep / 4, w * 0.42, 2.4, dep * 0.4, 'y');
    d.style(trim);
    d.box(x, H + 2.4, -dep / 4, w * 0.48, 0.14, dep * 0.46);
    d.at(x, H, 0, 0, () => {
      const zf = -dep / 4 + dep * 0.2;
      doorAt(d, -w * 0.06, zf, 0.8, 1.9, { color: R.pick(SHUTTER), step: false });
      if (w > 7.4) windowAt(d, w * 0.12, 1.3, zf, 0.5, 0.6, { frame: R.pick(SHUTTER) });
    });
  } else if (R() < 0.16) {
    chhatri(d, w / 2 - 1.0, H, dep / 2 - 1.0, 0.85, 1.7, { style: trim, domeStyle: trim, seg: 12, domeH: 1.0, finial: 0.45 });
  }
  if (R() < 0.45) laundry(m, [-w / 2 + 0.4, H + 1.75, dep / 4], [w / 2 - 0.4, H + 1.75, dep / 5], R, { colors: CLOTH, sag: 0.18, size: [0.6, 1.0] });
  if (R() < 0.45) {
    // a string cot
    const x = R.range(-w / 4, w / 4), z = R.range(-dep / 5, dep / 5);
    m.style(S(C.wood, M.WOOD));
    for (const a of [-0.9, 0.9]) for (const b of [-0.45, 0.45]) m.box(x + a, H, z + b, 0.09, 0.45, 0.09);
    m.box(x, H + 0.36, z + 0.45, 1.9, 0.08, 0.07);
    m.box(x, H + 0.36, z - 0.45, 1.9, 0.08, 0.07);
    m.style(S([0.5, 0.4, 0.24], M.FABRIC, 0.3));
    m.box(x, H + 0.4, z, 1.8, 0.03, 0.88);
  }
  if (R() < 0.35) for (let i = 0; i < R.int(2, 6); i++) {
    const x = R.range(-w / 2 + 0.4, w / 2 - 0.4);
    m.at(x, H, dep / 2 - 0.45, 0, () => pot(m, R.range(0.5, 0.8)));
    m.style(S([0.04, 0.17, 0.03], M.FOLIAGE, 0));
    m.sphere(x, H + 0.55, dep / 2 - 0.45, 0.24, 0.28, 0.24, 6, 4);
  }
}

function house(ctx, R, L, atlas, roofs) {
  const { x, z, w, d: dep, yaw, floors, shop } = L;
  const y = ctx.h(x, z) - 0.05;
  const FH = 3.2;
  const H = floors * FH + 0.15;
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  // most walls have faded toward limewash or brick dust; a few stay vivid
  const fade = R() < 0.2 ? R.range(0, 0.12) : R.range(0.18, 0.58);
  const base = R.pick(PAINT), lime = R() < 0.5 ? [0.6, 0.5, 0.36] : [0.5, 0.33, 0.21];
  const col = tint([lerp(base[0], lime[0], fade), lerp(base[1], lime[1], fade), lerp(base[2], lime[2], fade)], R.range(0.82, 1.14));
  L.col = col;
  const wall = S(col, M.PLASTER);
  const trim = S(R() < 0.65 ? [0.68, 0.62, 0.5] : tint(R.pick(PAINT), 1.1), M.PAINT, 0.7);
  const shutter = R.pick(SHUTTER);
  ctx.block(x, z, w / 2, dep / 2, yaw, y + H + 1);
  ctx.clear(x, z, w / 2 + 0.3, dep / 2 + 0.3, yaw);
  roofs.push([x, y + H + 0.02, z, yaw, w, dep, L.front]);
  g.at(x, y, z, yaw, () => {
    g.style(wall);
    g.box(0, -0.5, 0, w, H + 0.5, dep, 'yY');
    flatRoof(g, w, dep, H, wall, { parapet: 0.82 });
    g.style(trim);
    for (let f = 1; f <= floors; f++) g.box(0, f * FH - 0.09, 0, w + 0.18, 0.17, dep + 0.18);
    // roofs differ from above: limewash, brick, blue wash, tin, tarpaulins, tiled pitches
    const roll = R();
    if (roll < 0.09) hipRoof(g, w - 0.6, dep - 0.6, H + 0.05, 1.3, 0.12, S([0.34, 0.1, 0.045], M.ROOF_TILE), { seg: 3, steps: 2 });
    else if (roll < 0.58) {
      g.style(S(R.pick([[0.5, 0.45, 0.36], [0.31, 0.11, 0.055], [0.11, 0.19, 0.31], [0.38, 0.26, 0.13], [0.55, 0.5, 0.42], [0.16, 0.14, 0.12]]), M.PLASTER));
      g.quad([-w / 2 + 0.2, H + 0.05, dep / 2 - 0.2], [w / 2 - 0.2, H + 0.05, dep / 2 - 0.2], [w / 2 - 0.2, H + 0.05, -dep / 2 + 0.2], [-w / 2 + 0.2, H + 0.05, -dep / 2 + 0.2]);
    }
    if (roll > 0.8) {
      g.style(S(R.pick(CLOTH), M.FABRIC, R() < 0.4 ? 0.4 : 0));
      const tw = w * R.range(0.4, 0.75), td = dep * R.range(0.35, 0.6), tx = R.range(-w / 7, w / 7), tz = R.range(-dep / 7, dep / 7);
      g.card([tx - tw / 2, H + 2.1, tz + td / 2], [tx + tw / 2, H + 2.0, tz + td / 2], [tx + tw / 2, H + 2.3, tz - td / 2], [tx - tw / 2, H + 2.35, tz - td / 2]);
      g.style(S(C.darkWood, M.WOOD));
      for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(tx + a * tw / 2, H, tz + b * td / 2, 0.07, b > 0 ? 2.05 : 2.3, 0.07);
    }
  });
  d.at(x, y, z, yaw, () => {
    const n = Math.max(2, Math.floor(w / 2.4));
    const zf = dep / 2;
    for (let f = 0; f < floors; f++) {
      if (f === 0 && shop) continue;
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * (w / n);
        if (f === 0 && i === (n >> 1)) { doorAt(d, u, zf, 1.1, 2.3, { color: shutter }); continue; }
        const yc = f * FH + 1.65;
        windowAt(d, u, yc, zf, 0.9, 1.3, { frame: shutter, lit: R() < 0.15 ? R.range(0.3, 0.7) : 0, shutter: R() < 0.45 ? shutter : null });
        if (f > 0) {
          d.style(trim);
          d.tube(archPts(u, 1.16, yc + 0.7, yc + 1.14, 4).map(([px, py]) => [px, py, zf + 0.07]), 0.045, 3, { caps: false });
        }
      }
    }
    if (floors > 1) {
      const roll = R();
      if (roll < 0.28) jharokha(d, R.range(-w / 5, w / 5), FH + 0.55, zf, wall, trim);
      else if (roll < 0.66) {
        const f = R.int(1, floors - 1);
        balconyAt(d, 0, f * FH + 0.05, zf, w * R.range(0.7, 0.95), { depth: 0.9, color: shutter, slab: C.stone, solid: R() < 0.3 ? trim : null });
        if (R() < 0.5) for (let i = 0; i < 3; i++) {
          // saris hung over the rail to dry
          const u = R.range(-w * 0.33, w * 0.33), c = R.pick(CLOTH), len = R.range(0.7, 1.5);
          d.style(S(c, M.FABRIC, 0, 0, 0.0));
          d.with({ w: 0.08 }, () => d.card([u - 0.28, f * FH + 1.05 - len, zf + 0.93], [u + 0.28, f * FH + 1.05 - len, zf + 0.93], [u + 0.28, f * FH + 1.05, zf + 0.9], [u - 0.28, f * FH + 1.05, zf + 0.9]));
        }
      }
    }
    // flanks and rear
    for (const [turn, span, off] of [[Math.PI / 2, dep, w / 2], [-Math.PI / 2, dep, w / 2], [Math.PI, w, dep / 2]]) {
      d.at(0, 0, 0, turn, () => {
        for (let f = 0; f < floors; f++) if (R() < 0.62) windowAt(d, R.range(-span / 4, span / 4), f * FH + 1.7, off, 0.75, 1.05, { frame: shutter, sill: false });
      });
    }
    if (shop) {
      d.style(shade());
      d.quad([-w / 2 + 0.35, 0.05, zf + 0.012], [w / 2 - 0.35, 0.05, zf + 0.012], [w / 2 - 0.35, 2.65, zf + 0.012], [-w / 2 + 0.35, 2.65, zf + 0.012]);
      d.style(trim);
      for (const u of [-w / 2 + 0.28, 0, w / 2 - 0.28]) d.box(u, 0, zf + 0.06, 0.16, 2.7, 0.14, 'zy');
      d.style(S(C.stone, M.ASHLAR));
      d.box(0, 0, zf + 0.42, w - 0.2, 0.34, 0.85, 'zy');
      awning(d, 0, 3.0, zf + 0.04, w - 0.25, R.range(1.15, 1.9), 0.52, S(R.pick(CLOTH), M.FABRIC, R() < 0.5 ? R.range(0.15, 0.55) : 0), { poles: R() < 0.4 });
      if (R() < 0.5) {
        const name = R.pick(['masala', 'saree', 'sweets', 'chai', 'cycle', 'marketE']);
        const rect = atlas[name];
        const sw = Math.min(w - 0.8, 3.8);
        signBoard(d, rect, 0, 3.5, zf + 0.12, sw, Math.min(0.72, sw * 0.24), { emissive: R() < 0.3 ? 0.25 : 0 });
      }
    }
  });
  if (shop) {
    m.at(x, y, z, yaw, () => {
      const zf = dep / 2;
      const kind = R.int(0, 3);
      for (let i = 0; i < Math.floor((w - 1) / 0.42); i++) {
        const u = -w / 2 + 0.6 + i * 0.42;
        if (kind === 0) {
          // jars on shelves
          for (const yy of [1.0, 1.55, 2.1]) { m.style(S(R.pick(CLOTH), M.PLAIN, 0.3)); m.cylinder(u, yy, zf + 0.08, 0.1, 0.1, 0.3, 6, true); }
        } else if (kind === 1) {
          m.style(S(R.pick(CLOTH), M.FABRIC, R() < 0.3 ? 0.4 : 0));
          m.with({ w: 0.1 }, () => m.card([u - 0.17, 1.0, zf + 0.7], [u + 0.17, 1.0, zf + 0.7], [u + 0.17, R.range(2.2, 2.5), zf + 0.55], [u - 0.17, R.range(2.2, 2.5), zf + 0.55]));
        } else if (kind === 2) {
          m.style(S([0.8, 0.52, 0.16], M.GOLD, 0.34));
          m.lathe(u, 0.34, zf + R.range(0.3, 0.65), [[0.09, 0], [0.16, 0.12], [0.07, 0.24], [0.1, 0.29]], 8);
          if (R() < 0.5) m.sphere(u, 2.2, zf + 0.3, 0.13, 0.13, 0.13, 8, 5);
        } else {
          m.at(u, 0.34, zf + R.range(0.35, 0.6), 0, () => spiceCone(m, R.pick(CLOTH), 0.14, R.range(0.18, 0.28)));
        }
      }
    });
    if (R() < 0.7) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      life.person(ctx, R.pick(['man', 'kurta']), x + s * (dep / 2 + 0.3), y + 0.34, z + c * (dep / 2 + 0.3), heading(s, c), { act: R.pick([ACT.sit, ACT.crosslegged, ACT.idle]) });
    }
  }
}

function town(ctx, world) {
  const { atlas } = world;
  const R = rng(502);
  const lots = planTown();
  const roofs = [];
  for (const L of lots) {
    house(ctx, R, L, atlas, roofs);
    const y = ctx.h(L.x, L.z) - 0.05;
    const H = L.floors * 3.2 + 0.15;
    const d = ctx.detail(L.x, L.z), m = ctx.micro(L.x, L.z);
    const trim = S([0.66, 0.6, 0.48], M.PAINT, 0.7);
    d.at(L.x, y, L.z, L.yaw, () => m.at(L.x, y, L.z, L.yaw, () => rooftop(d, m, R, L.w, L.d, H, trim, L.col)));
  }
  return roofs;
}

// ---- bazaar ----------------------------------------------------------------------
function chaiStall(ctx, world, x, z, yaw) {
  const { fx, atlas } = world;
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z), m = ctx.micro(x, z);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  d.at(x, y, z, yaw, () => {
    d.style(S([0.04, 0.12, 0.3], M.BOARDS, 1));
    d.box(0, 0, 0, 2.4, 0.95, 0.8);
    d.style(S([0.5, 0.52, 0.55], M.METAL));
    d.box(0, 0.95, 0, 2.5, 0.05, 0.9);
    d.style(S(C.darkWood, M.WOOD));
    for (const u of [-1.2, 1.2]) d.box(u, 0, -0.45, 0.08, 2.6, 0.08);
    awning(d, 0, 2.65, -0.45, 2.9, 1.7, 0.4, S([0.02, 0.18, 0.4], M.FABRIC), { poles: true });
    signBoard(d, atlas.chai, 0, 2.35, -0.4, 1.9, 0.56);
  });
  m.at(x, y, z, yaw, () => {
    // stove, great kettle, rows of glasses, biscuit jars
    m.style(S([0.05, 0.045, 0.04], M.METAL));
    m.cylinder(-0.7, 1.0, 0, 0.2, 0.24, 0.14, 10, true);
    m.style(S([0.45, 0.36, 0.24], M.METAL));
    m.lathe(-0.7, 1.14, 0, [[0.18, 0], [0.25, 0.1], [0.22, 0.28], [0.09, 0.34], [0.03, 0.4]], 14);
    m.tube([[-0.5, 1.26, 0], [-0.36, 1.4, 0], [-0.3, 1.48, 0]], 0.028, 6);
    m.tube([[-0.82, 1.42, 0], [-0.72, 1.62, 0], [-0.56, 1.45, 0]], 0.014, 4);
    for (let i = 0; i < 12; i++) { m.style(S([0.45, 0.22, 0.06], M.GLASS)); m.cylinder(0.05 + (i % 6) * 0.13, 1.0, 0.12 + Math.floor(i / 6) * 0.14, 0.032, 0.042, 0.11, 7, true); }
    for (const u of [0.35, 0.65, 0.95]) { m.style(S([0.6, 0.45, 0.2], M.GLASS)); m.cylinder(u, 1.0, -0.22, 0.12, 0.12, 0.3, 10, true); m.style(S([0.6, 0.04, 0.02], M.PAINT, 0.4)); m.cylinder(u, 1.3, -0.22, 0.12, 0.1, 0.05, 10, true); }
    m.style(S([1.0, 0.45, 0.1], M.LAMP, 0, 0.7));
    m.box(-0.7, 1.01, 0.2, 0.18, 0.07, 0.04);
  });
  const [kx, kz] = at(-0.7, 0);
  fx.add(W, 'vapor', kx - 0.0, y + 1.55, kz, { radius: 0.07, scale: 1.2 });
  const [vx, vz] = at(-0.2, -0.62);
  world.life.person(ctx, 'man', vx, null, vz, heading(s, c), { act: ACT.work });
  // bench of regulars with their glasses
  const [bx, bz] = at(2.4, 0.3);
  d.at(bx, y, bz, yaw - 1.57, () => bench(d, 2.0));
  for (const k of [-0.65, 0, 0.65]) {
    const [px, pz] = at(2.38, 0.3 + k);
    world.life.person(ctx, k ? 'man' : 'kurta', px, y + 0.02, pz, heading(-c, s), { act: ACT.sit });
  }
  for (let i = 0; i < 4; i++) {
    const [px, pz] = at(-1.2 + i * 0.75 + ctx.rng.range(-0.15, 0.15), 1.15 + (i % 2) * 0.5);
    world.life.person(ctx, STREET[i], px, null, pz, heading(-s, -c) + ctx.rng.range(-0.5, 0.5), { act: ACT.idle });
  }
  ctx.block(x, z, 1.4, 0.7, yaw, y + 2.8);
  ctx.lamp(x, y + 2.1, z, [1.3, 0.75, 0.3], 5, 0.7);
}

function marigold(m, x, y, z, r) {
  m.style(S([0.95, r < 0.5 ? 0.3 : 0.55, 0.005], M.PLAIN, 0.8, 0.04));
  m.sphere(x, y, z, 0.055, 0.045, 0.055, 6, 4);
}

function garlandStall(ctx, x, z, yaw) {
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z), m = ctx.micro(x, z);
  const R = rng(Math.floor(x * 7 + z * 3) & 0xffff);
  d.at(x, y, z, yaw, () => {
    d.style(S(C.darkWood, M.WOOD));
    for (const u of [-1.6, 1.6]) for (const v of [-0.7, 0.7]) d.box(u, 0, v, 0.08, 2.5, 0.08);
    d.box(0, 2.4, 0.7, 3.3, 0.08, 0.08);
    d.box(0, 2.4, -0.7, 3.3, 0.08, 0.08);
    awning(d, 0, 2.8, -0.75, 3.5, 1.9, 0.3, S([0.6, 0.05, 0.03], M.FABRIC, 0.4), { poles: false });
    d.style(S(C.wood, M.BOARDS, 1));
    d.box(0, 0.5, 0, 3.0, 0.07, 1.2);
    d.box(0, 0, 0, 2.8, 0.5, 1.0, 'y');
  });
  m.at(x, y, z, yaw, () => {
    // hanging garlands
    for (let i = 0; i < 13; i++) {
      const u = -1.5 + i * 0.25, len = R.range(0.8, 1.4);
      for (let k = 0; k < len / 0.085; k++) marigold(m, u + Math.sin(k * 0.7 + i) * 0.012, 2.36 - k * 0.085, 0.74, i % 3 === 0 ? 0.8 : 0.2);
    }
    // baskets heaped with loose heads
    for (let b = 0; b < 5; b++) {
      const u = -1.2 + b * 0.6;
      m.style(S([0.34, 0.21, 0.08], M.FABRIC, 0.3));
      m.lathe(u, 0.57, 0.15, [[0.18, 0], [0.28, 0.17], [0.29, 0.2]], 10);
      const red = b === 2;
      for (let k = 0; k < 46; k++) {
        const a = R() * TAU, rr = Math.sqrt(R()) * 0.25;
        const yy = 0.74 + (1 - (rr / 0.25) ** 2) * 0.14 + R() * 0.025;
        if (red) { m.style(S([0.55, 0.008, 0.03], M.PLAIN, 0.7)); m.sphere(u + Math.cos(a) * rr, yy, 0.15 + Math.sin(a) * rr, 0.04, 0.034, 0.04, 5, 4); }
        else marigold(m, u + Math.cos(a) * rr, yy, 0.15 + Math.sin(a) * rr, b % 2 ? 0.8 : 0.2);
      }
    }
  });
  life.person(ctx, 'sari', x - Math.sin(yaw) * 1.05, null, z - Math.cos(yaw) * 1.05, heading(Math.sin(yaw), Math.cos(yaw)), { act: ACT.work, tint: SARIS[1] });
  for (const u of [-0.8, 0.5]) {
    life.person(ctx, 'sari', x + Math.sin(yaw) * 1.4 + Math.cos(yaw) * u, null, z + Math.cos(yaw) * 1.4 - Math.sin(yaw) * u, heading(-Math.sin(yaw), -Math.cos(yaw)), { act: ACT.idle, tint: ctx.rng.pick(SARIS) });
  }
  ctx.block(x, z, 1.8, 0.8, yaw, y + 2.8);
}

function spiceYard(ctx, x, z, yaw) {
  const y = ctx.h(x, z);
  const m = ctx.micro(x, z);
  const R = rng(Math.floor(x + z * 13) & 0xffff);
  const spices = [[0.55, 0.025, 0.008], [0.75, 0.44, 0.008], [0.6, 0.17, 0.006], [0.18, 0.09, 0.025], [0.07, 0.14, 0.02], [0.45, 0.3, 0.1], [0.3, 0.015, 0.012], [0.6, 0.5, 0.3]];
  m.at(x, y, z, yaw, () => {
    m.style(S([0.35, 0.05, 0.03], M.CARPET, 0));
    m.quad([-2.4, 0.04, 1.5], [2.4, 0.04, 1.5], [2.4, 0.04, -1.5], [-2.4, 0.04, -1.5], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 6 - (row === 2 ? 1 : 0); i++) {
        const u = -1.85 + i * 0.74 + (row % 2) * 0.1, v = -0.85 + row * 0.8;
        m.at(u, 0.04, v, 0, () => sack(m, R.range(0.95, 1.15), [0.4, 0.28, 0.13], spices[(i + row * 3) % spices.length]));
      }
    }
    // brass scales
    m.style(S([0.85, 0.55, 0.17], M.GOLD, 0.3));
    m.cylinder(2.15, 0.04, 0.9, 0.035, 0.035, 0.75, 6);
    m.tube([[1.85, 0.8, 0.9], [2.45, 0.8, 0.9]], 0.016, 5);
    for (const s of [1.85, 2.45]) { m.tube([[s, 0.8, 0.9], [s - 0.12, 0.5, 0.9]], 0.004, 3); m.tube([[s, 0.8, 0.9], [s + 0.12, 0.5, 0.9]], 0.004, 3); m.lathe(s, 0.46, 0.9, [[0.02, 0], [0.15, 0.05]], 10); }
  });
  life.person(ctx, 'kurta', x - Math.sin(yaw) * 1.7, null, z - Math.cos(yaw) * 1.7, heading(Math.sin(yaw), Math.cos(yaw)), { act: ACT.crosslegged });
  ctx.block(x, z, 2.5, 1.6, yaw, y + 0.8);
}

// strings of marigolds and paper flags across the street
function bunting(ctx, a, b, R, { sag = 0.7, flags = true } = {}) {
  const m = ctx.detail((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 4 * sag * t * (1 - t), lerp(a[2], b[2], t)]);
  }
  if (flags) {
    cable(m, a, b, sag, 0.008, S(C.rope, M.ROPE), n);
    const dx = (b[0] - a[0]) / len, dz = (b[2] - a[2]) / len;
    const count = Math.floor(len / 0.42);
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t) - 4 * sag * t * (1 - t), z = lerp(a[2], b[2], t);
      m.style(S(CLOTH[i % CLOTH.length], M.FABRIC, 0, 0.06));
      m.with({ w: 0.14 }, () => m.triangle([x - dx * 0.14, y, z - dz * 0.14], [x, y - 0.32, z], [x + dx * 0.14, y, z + dz * 0.14]));
      m.with({ w: 0.14 }, () => m.triangle([x + dx * 0.14, y, z + dz * 0.14], [x, y - 0.32, z], [x - dx * 0.14, y, z - dz * 0.14]));
    }
  } else {
    // slim marigold ropes with short hanging drops
    m.style(S([0.95, 0.38, 0.004], M.GARLAND, 0, 0.05));
    m.tube(pts, 0.036, 6, { caps: false });
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y, z] = pts[i];
      const drop = i % 2 ? 0.36 : 0.18;
      m.tube([[x, y, z], [x, y - drop, z]], [0.022, 0.017], 5, { caps: false });
      m.sphere(x, y - drop - 0.03, z, 0.045, 0.055, 0.045, 6, 4);
    }
  }
}

function bazaar(ctx, world) {
  const { atlas } = world;
  const R = rng(503);
  const o = {};
  let k = 0;
  for (let s = 20; s < bazaarStreet.length - 20; s += 5.3) {
    bazaarStreet.at(s, o);
    for (const side of [1, -1]) {
      k++;
      const x = o.x - o.tz * 8.0 * side, z = o.z + o.tx * 8.0 * side;
      if (Math.abs(z) < 13 || mainRoad.near(x, z).d < 9) continue;
      let lane = false;
      for (const l of townStreets) if (l.near(x, z).d < 4.6) { lane = true; break; }
      if (lane) continue;
      const yaw = facing(o.x - x, o.z - z);
      const roll = R();
      if (k % 23 === 4) chaiStall(ctx, world, x, z, yaw);
      else if (k % 19 === 7) garlandStall(ctx, x, z, yaw);
      else if (k % 17 === 3) spiceYard(ctx, x, z, yaw);
      else if (roll < 0.74 && Math.abs(z) < 230) {
        stall(ctx, x, z, yaw, { goods: R.pick(['spice', 'fruit', 'brass', 'pots', 'cloth', 'cloth', 'fruit']), w: R.range(3.0, 4.2) });
        const c = Math.cos(yaw), sn = Math.sin(yaw);
        life.person(ctx, R.pick(['man', 'kurta', 'sari']), x - sn * 0.7, null, z - c * 0.7, heading(sn, c), { act: R.pick([ACT.idle, ACT.work, ACT.wave]) });
        for (let i = 0; i < R.int(1, 3); i++) {
          const u = R.range(-1.4, 1.4), v = R.range(1.4, 2.2);
          life.person(ctx, R.pick(STREET), x + sn * v + c * u, null, z + c * v - sn * u, heading(-sn, -c) + R.range(-0.4, 0.4), { act: ACT.idle, tint: R.pick(SARIS) });
        }
      }
    }
  }
  // extra chai and flower sellers where the lanes meet
  chaiStall(ctx, world, 1251, 14.5, Math.PI / 2);
  garlandStall(ctx, 1275.5, -15, -Math.PI / 2);
  spiceYard(ctx, 1251.5, -22, Math.PI / 2);
  chaiStall(ctx, world, 1385, -9.5, 0);
  chaiStall(ctx, world, 1043, 19, Math.PI);
  garlandStall(ctx, TEMPLE.x - 9, TEMPLE.z + 22, 0);
  garlandStall(ctx, TEMPLE.x + 8, TEMPLE.z + 22, 0);
  // bunting and cloth shades spanning the street
  for (let s = 34; s < bazaarStreet.length - 30; s += 11) {
    bazaarStreet.at(s, o);
    if (Math.abs(o.z) < 12) continue;
    const y = ctx.h(o.x, o.z);
    const a = [o.x - o.tz * 10.6, y + R.range(5.4, 6.6), o.z + o.tx * 10.6], b = [o.x + o.tz * 10.6, y + R.range(5.4, 6.6), o.z - o.tx * 10.6];
    bunting(ctx, a, b, R, { sag: R.range(0.5, 0.9), flags: s % 22 > 10 });
  }
  poleLine(ctx, linePoints(bazaarStreet, 40, 30, bazaarStreet.length - 30).map(([x, z]) => [x + 10.4, z]), { h: 8.4, gap: 30, wires: 5 });
  // arch over the market's entrance
  for (const z of [-292, 292]) {
    const x = bazaarStreet.near(1262, z).px || 1262;
    const g = ctx.geo(x, z), d = ctx.detail(x, z);
    const y = ctx.h(x, z);
    for (const side of [1, -1]) {
      g.at(x, y, z, side > 0 ? 0 : Math.PI, () => bay(g, { x0: -9.5, x1: 9.5, y0: 0, y1: 9.4, z: 0.55, W: 13, spring: 4.8, apex: 7.8, depth: 0.55, wall: S([0.55, 0.2, 0.12], M.PLASTER), reveal: S([0.68, 0.6, 0.46], M.PAINT, 0.5), spandrel: S([0.68, 0.6, 0.46], M.PAINT, 0.6), frameTop: 8.2, trim: S([0.75, 0.68, 0.5], M.PAINT, 0.5) }));
      d.at(x, y, z, side > 0 ? 0 : Math.PI, () => signBoard(d, atlas.marketE, 0, 8.9, 0.62, 3.6, 0.9, { emissive: 0.2 }));
    }
    chhatri(g, x - 8, y + 9.4, z, 1.1, 1.9, { style: S([0.68, 0.6, 0.46], M.PAINT, 0.5), seg: 14, domeH: 1.5 });
    chhatri(g, x + 8, y + 9.4, z, 1.1, 1.9, { style: S([0.68, 0.6, 0.46], M.PAINT, 0.5), seg: 14, domeH: 1.5 });
    ctx.block(x - 8, z, 1.6, 0.6, 0, y + 12);
    ctx.block(x + 8, z, 1.6, 0.6, 0, y + 12);
  }
}

// ---- temple, mosque, square -----------------------------------------------------
function shikhara(g, d, x, y, z, r, h, style, trim) {
  const rows = 16;
  const prof = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const rr = r * (1 - 0.72 * Math.pow(t, 2.1));
    prof.push([rr, t * h], [rr * 1.075, t * h + 0.02], [rr * 1.075, t * h + (h / rows) * 0.32], [rr * 0.985, t * h + (h / rows) * 0.36]);
  }
  g.style(style);
  g.lathe(x, y, z, prof.slice(0, -3), 20, { smooth: false });
  // vertical ribs
  g.style(trim);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    const pts = [], rad = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, rr = r * (1 - 0.72 * Math.pow(t, 2.1)) * 1.04;
      pts.push([x + Math.cos(a) * rr, y + t * h, z - Math.sin(a) * rr]);
      rad.push(r * 0.1 * (1 - t * 0.55));
    }
    g.tube(pts, rad, 6);
  }
  // ribbed amalaka, pot finial and trident
  g.style(trim);
  const top = y + h;
  g.cylinder(x, top - 0.1, z, r * 0.24, r * 0.24, r * 0.16, 16, true);
  g.lathe(x, top + r * 0.06, z, [[r * 0.2, 0], [r * 0.42, r * 0.07], [r * 0.46, r * 0.14], [r * 0.4, r * 0.21], [r * 0.18, r * 0.27]], 24);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    d.style(trim);
    d.sphere(x + Math.cos(a) * r * 0.42, top + r * 0.2, z - Math.sin(a) * r * 0.42, r * 0.07, r * 0.1, r * 0.07, 6, 4);
  }
  g.style(S([1.0, 0.68, 0.22], M.GOLD, 0.28, 0.15));
  g.lathe(x, top + r * 0.32, z, [[r * 0.07, 0], [r * 0.2, r * 0.1], [r * 0.1, r * 0.22], [r * 0.05, r * 0.26], [r * 0.09, r * 0.3], [r * 0.015, r * 0.46]], 14);
}

function flag(ctx, x, y, z, color, len = 2.4) {
  const R = rng(Math.floor(x * 3 + z) & 0xffff);
  const d = ctx.detail(x, z);
  d.style(S([0.7, 0.5, 0.2], M.GOLD, 0.4));
  d.cylinder(x, y, z, 0.05, 0.035, 2.6, 6);
  // a pennant that ripples segment by segment
  let parent = ctx.node(x, y + 2.2, z, -0.35);
  const nodes = [parent];
  const seg = 6;
  for (let k = 0; k < seg; k++) {
    const node = k === 0 ? parent : ctx.node(len / seg, 0, 0, 0, parent);
    if (k) nodes.push(node);
    const g = new Geo();
    g.style(S(color, M.FABRIC, 0, 0.12));
    const h0 = 0.42 * (1 - k / seg), h1 = 0.42 * (1 - (k + 1) / seg);
    g.card([0, -h0, 0], [len / seg, -h1, 0], [len / seg, h1 * 0.15, 0], [0, h0 * 0.15, 0]);
    ctx.mesh(g, { parent: node, shadow: 0, name: 'pennant' });
    parent = node;
  }
  const ph = R() * TAU;
  ctx.on((t) => nodes.forEach((n, k) => { n.rotation.y = Math.sin(t * 3.4 - k * 0.9 + ph) * 0.22 + (k === 0 ? -0.35 + Math.sin(t * 0.37 + ph) * 0.2 : 0); }));
}

function temple(ctx, world) {
  const { fx } = world;
  const x = TEMPLE.x, z = TEMPLE.z, y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  const stone = S([0.6, 0.37, 0.2], M.SANDSTONE), trim = S([0.7, 0.52, 0.32], M.PLAIN, 0.8), red = S([0.5, 0.09, 0.04], M.PLASTER);
  const R = rng(504);
  // plinth with steps facing +z
  g.style(stone);
  g.box(x, y - 0.4, z - 1, 24, 1.9, 26, 'y');
  for (let i = 0; i < 7; i++) g.box(x, y + i * 0.21, z + 12 + (6 - i) * 0.32, 8, 0.23, 0.36);
  g.style(trim);
  g.box(x, y + 1.5, z - 1, 24.6, 0.22, 26.6);
  const base = y + 1.72;
  // sanctum and its tower, with lesser spires clustered about it
  g.style(stone);
  g.box(x, base, z - 7, 9, 6.4, 9, 'y');
  g.style(trim);
  for (const yy of [0.6, 5.2, 6.4]) g.box(x, base + yy, z - 7, 9.5, 0.28, 9.5);
  shikhara(g, d, x, base + 6.6, z - 7, 4.7, 15.5, stone, trim);
  for (const [dx, dz, s] of [[-3.6, 0, 0.5], [3.6, 0, 0.5], [0, -3.6, 0.5], [0, 3.6, 0.55], [-3.4, -3.4, 0.34], [3.4, -3.4, 0.34], [-3.4, 3.4, 0.34], [3.4, 3.4, 0.34]]) shikhara(g, d, x + dx, base + 6.4, z - 7 + dz, 3.4 * s, 12 * s, stone, trim);
  // pillared hall
  for (const px of [-5.4, -1.8, 1.8, 5.4]) {
    for (const pz of [0.4, 4.4, 8.4]) {
      if (Math.abs(px) < 2 && pz > 0.4 && pz < 8) continue;
      g.style(stone);
      g.box(x + px, base, z + pz, 0.8, 0.4, 0.8);
      g.cylinder(x + px, base + 0.4, z + pz, 0.28, 0.24, 3.6, 8, false);
      g.style(trim);
      g.cylinder(x + px, base + 1.5, z + pz, 0.34, 0.34, 0.16, 8, true);
      g.box(x + px, base + 4.0, z + pz, 0.9, 0.34, 0.9);
    }
  }
  g.style(stone);
  g.box(x, base + 4.34, z + 4.4, 12.4, 0.6, 9.6);
  for (let i = 0; i < 6; i++) {
    g.style(i % 2 ? stone : trim);
    const w = 11.6 - i * 1.8, dp = 8.8 - i * 1.4;
    g.box(x, base + 4.94 + i * 0.55, z + 4.4, w, 0.55, dp);
  }
  g.style(S([1.0, 0.68, 0.22], M.GOLD, 0.3, 0.12));
  g.lathe(x, base + 8.24, z + 4.4, [[0.5, 0], [0.9, 0.35], [0.4, 0.75], [0.55, 0.9], [0.05, 1.7]], 14);
  // doorway to the shrine, marigold swags and the glow within
  bay(d, { x0: x - 2, x1: x + 2, y0: base, y1: base + 4, z: z - 2.45, W: 2.0, spring: base + 2.2, apex: base + 3.0, depth: 0.1, wall: red, back: S([0.1, 0.045, 0.012], M.PLAIN, 0.9), trim: S([1.0, 0.68, 0.22], M.GOLD, 0.35) });
  for (const [a, b] of [[-1.4, 0], [0, 1.4]]) bunting(ctx, [x + a, base + 3.5, z - 2.3], [x + b, base + 3.5, z - 2.3], R, { sag: 0.5, flags: false });
  for (const px of [-5.4, -1.8, 1.8]) bunting(ctx, [x + px, base + 4.0, z + 8.75], [x + px + 3.6, base + 4.0, z + 8.75], R, { sag: 0.45, flags: false });
  ctx.lamp(x, base + 2.4, z - 1.2, [1.6, 0.7, 0.2], 8, 1.0);
  // brass bell
  d.style(S([0.8, 0.52, 0.16], M.GOLD, 0.3));
  d.cylinder(x, base + 3.5, z + 8.4, 0.015, 0.015, 0.85, 4);
  d.lathe(x, base + 2.95, z + 8.4, [[0.3, 0], [0.24, 0.1], [0.19, 0.36], [0.08, 0.52], [0.03, 0.56]], 14);
  // rows of oil lamps along the steps
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const lx = x + s * 3.7, lz = z + 12 + (6 - i) * 0.32, ly = y + i * 0.21 + 0.23;
    m.style(S([0.4, 0.16, 0.06], M.PLAIN, 0.7));
    m.lathe(lx, ly, lz, [[0.03, 0], [0.08, 0.035], [0.085, 0.05]], 8);
    m.style(S([1.0, 0.55, 0.12], M.LAMP, 0, 1.4));
    m.sphere(lx, ly + 0.09, lz, 0.016, 0.035, 0.016, 5, 4);
  }
  // Nandi resting before the shrine
  life.animal(ctx, 'zebu', x, y + 0.02, z + 17.5, heading(0, -1), { act: AACT.lie, tint: [1.45, 1.42, 1.35] });
  flag(ctx, x, base + 6.6 + 15.5 + 2.8, z - 7, [0.9, 0.24, 0.005], 3.2);
  ctx.block(x, z - 1, 12.4, 13.4, 0, y + 2);
  ctx.cyl(x, z - 7, 6, y + 30);
  ctx.block(x, z + 4.4, 6.4, 5, 0, y + 11);
  ctx.clear(x, z, 14, 18, 0);
  // devotees
  for (let i = 0; i < 18; i++) life.person(ctx, i % 3 ? 'sari' : 'kurta', x + R.range(-6, 6), base, z + R.range(9, 11.4), heading(R.range(-0.2, 0.2), -1), { act: R.pick([ACT.idle, ACT.idle, ACT.wave, ACT.carry]), tint: R.pick(SARIS) });
  mill(life, ctx, STREET, x, z + 20, 9, 4, 26, { face: [x, z], tints: SARIS });
  for (let i = 0; i < 6; i++) life.person(ctx, 'kurta', x - 9 + i * 0.9, base, z + 3 + (i % 2), heading(1, 0), { act: ACT.crosslegged, tint: [0.85, 0.28, 0.01] });
  for (let i = 0; i < 18; i++) life.animal(ctx, 'monkey', x + (R() < 0.5 ? -1 : 1) * R.range(9, 11.8), base, z + R.range(-13, 8), R() * TAU, { act: R.pick([AACT.idle, AACT.graze, AACT.idle]), scale: R.range(0.7, 1.05) });
  fx.add(W, 'wisp', x + 2.5, base + 0.2, z + 10.5, { radius: 0.2, scale: 0.4 });
}

function smallMosque(ctx) {
  const x = SMALL_MOSQUE.x, z = SMALL_MOSQUE.z, y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const white = S([0.78, 0.74, 0.66], M.PLASTER), green = S([0.03, 0.2, 0.12], M.PAINT, 0.4), trim = S([0.8, 0.76, 0.66], M.PAINT, 0.5);
  // prayer hall facing -z
  g.at(x, y, z + 6, Math.PI, () => d.at(x, y, z + 6, Math.PI, () => {
    g.style(white);
    for (let i = -2; i <= 2; i++) bay(g, { x0: i * 5 - 2.5, x1: i * 5 + 2.5, y0: 0, y1: i === 0 ? 9.6 : 7.4, z: 5, W: 3.6, spring: i === 0 ? 4.8 : 3.6, apex: i === 0 ? 7.4 : 5.8, depth: 2.2, wall: white, back: shade(), spandrel: white, trim: green, trimR: 0.1 });
    g.style(white);
    g.box(0, 0, -1.6, 25, 7.4, 8.8, 'yZ');
    g.box(0, 7.4, 3.8, 5, 2.2, 2.4, 'y');
    crenels(d, [-12.5, 4.9], [-2.5, 4.9], 7.4, trim);
    crenels(d, [2.5, 4.9], [12.5, 4.9], 7.4, trim);
    for (const [px, r] of [[0, 3.6], [-8, 2.5], [8, 2.5]]) {
      g.style(white);
      g.cylinder(px, 7.4, 0, r * 1.05, r * 1.02, 1.3, 18, true);
      g.at(px, 0, 0, 0, () => onionDome(g, 8.7, r, r * 1.5, green, { seg: 28, finial: r * 0.5 }));
    }
    for (const px of [-13, 13]) {
      g.style(white);
      g.cylinder(px, 0, 5, 1.0, 0.75, 14, 8, false);
      g.style(green);
      for (const yy of [9, 14]) g.cylinder(px, yy, 5, 1.35, 1.35, 0.28, 8, true);
      chhatri(g, px, 14.28, 5, 0.95, 2.1, { style: trim, domeStyle: green, seg: 14, domeH: 1.6 });
    }
  }));
  // courtyard walls and ablution tank
  stoneWall(d, [[x - 15, y, z - 18], [x - 15, y, z + 2]], { h: 2.2, t: 0.4, style: white });
  stoneWall(d, [[x + 15, y, z - 18], [x + 15, y, z + 2]], { h: 2.2, t: 0.4, style: white });
  stoneWall(d, [[x - 15, y, z - 18], [x - 3, y, z - 18]], { h: 2.2, t: 0.4, style: white });
  stoneWall(d, [[x + 3, y, z - 18], [x + 15, y, z - 18]], { h: 2.2, t: 0.4, style: white });
  d.style(trim);
  d.cylinder(x, y, z - 8, 3.2, 3.2, 0.55, 8, false);
  d.style(S([0.02, 0.12, 0.14], M.GLASS));
  d.cylinder(x, y + 0.3, z - 8, 3.05, 3.05, 0.1, 8, true);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    life.person(ctx, 'kurta', x + Math.cos(a) * 3.9, null, z - 8 + Math.sin(a) * 3.9, heading(-Math.cos(a), -Math.sin(a)), { act: i % 2 ? ACT.work : ACT.crosslegged });
  }
  mill(life, ctx, ['kurta', 'man'], x, z - 3, 9, 2, 14, { face: [x, z + 20] });
  ctx.block(x, z + 6, 13.6, 6.4, 0, y + 15);
  ctx.clear(x, z - 6, 16, 14, 0);
}

function crenels(d, a, b, y, style) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(len / 0.8));
  d.style(style);
  d.at(a[0], y, a[1], Math.atan2(-dz, dx), () => {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * len;
      d.box(u, 0, 0, 0.48, 0.38, 0.18);
      d.triangle([u - 0.24, 0.38, 0.09], [u + 0.24, 0.38, 0.09], [u, 0.68, 0.09]);
      d.triangle([u + 0.24, 0.38, -0.09], [u - 0.24, 0.38, -0.09], [u, 0.68, -0.09]);
    }
  });
}

// a great banyan with its aerial roots
function banyan(ctx, x, z, size = 1) {
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const R = rng(Math.floor(x * 5 + z * 7) & 0xffff);
  const bark = S([0.13, 0.095, 0.062], M.BARK);
  g.style(bark);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    g.tube([[x + Math.cos(a) * 1.2 * size, y - 0.3, z + Math.sin(a) * 1.2 * size], [x + Math.cos(a) * 0.55 * size, y + 2.4 * size, z + Math.sin(a) * 0.55 * size], [x + Math.cos(a) * 0.5 * size, y + 4.6 * size, z + Math.sin(a) * 0.5 * size]], [0.55 * size, 0.42 * size, 0.36 * size], 7);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + R.range(-0.2, 0.2);
    const r = R.range(5, 9) * size;
    const ex = x + Math.cos(a) * r, ez = z + Math.sin(a) * r, ey = y + R.range(5.4, 7.2) * size;
    g.style(bark);
    g.tube([[x, y + 3.6 * size, z], [lerp(x, ex, 0.45), y + 5.2 * size, lerp(z, ez, 0.45)], [ex, ey, ez]], [0.42 * size, 0.26 * size, 0.1 * size], 6);
    // prop roots dropping to earth
    if (i % 2 === 0) g.tube([[lerp(x, ex, 0.72), lerp(y + 3.6 * size, ey, 0.85), lerp(z, ez, 0.72)], [lerp(x, ex, 0.74) + 0.2, y + 2.2, lerp(z, ez, 0.74)], [lerp(x, ex, 0.75), ctx.h(lerp(x, ex, 0.75), lerp(z, ez, 0.75)) - 0.2, lerp(z, ez, 0.75)]], [0.13 * size, 0.1 * size, 0.2 * size], 6);
    d.style(bark);
    for (let k = 0; k < 7; k++) {
      const t = R.range(0.5, 1);
      const hx = lerp(x, ex, t) + R.range(-0.4, 0.4), hz = lerp(z, ez, t) + R.range(-0.4, 0.4), hy = lerp(y + 4.5 * size, ey, t);
      d.tube([[hx, hy, hz], [hx + R.range(-0.15, 0.15), hy - R.range(1.2, 3.6) * size, hz]], [0.03, 0.012], 4, { caps: false });
    }
    ctx.add('mango', ex, ey - 4.4 * size, ez, R() * TAU, size * R.range(0.8, 1.05));
  }
  ctx.add('mango', x, y + 1.9 * size, z, R() * TAU, size * 1.3);
  ctx.add('mango', x + 2, y + 0.8 * size, z - 2.4, R() * TAU, size * 1.1);
  ctx.cyl(x, z, 2.4 * size, y + 6);
  ctx.cyl(x, z, 9 * size, y + 4.4 * size + 0.1);
}

function townSquare(ctx, world) {
  const { x, z, r } = SQUARE;
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z), m = ctx.micro(x, z);
  const R = rng(505);
  // chabutra platform round the banyan
  d.style(S([0.52, 0.34, 0.2], M.SANDSTONE));
  d.cylinder(x - 5, y - 0.2, z - 4, 4.4, 4.2, 0.82, 12, true);
  banyan(ctx, x - 5, z - 4, 1.05);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    life.person(ctx, i % 2 ? 'kurta' : 'man', x - 5 + Math.cos(a) * 3.8, y + 0.62, z - 4 + Math.sin(a) * 3.8, heading(Math.cos(a), Math.sin(a)), { act: i % 3 ? ACT.sit : ACT.crosslegged });
  }
  // the well, women drawing water
  const wx = x + 9, wz = z + 6;
  d.style(S([0.4, 0.34, 0.26], M.ASHLAR));
  d.lathe(wx, y, wz, [[1.75, 0], [1.7, 0.85], [1.35, 0.85], [1.35, -0.4]], 18, { smooth: false });
  d.style(shade());
  d.cylinder(wx, y + 0.2, wz, 1.34, 1.34, 0.02, 18, true);
  d.style(S(C.darkWood, M.WOOD));
  for (const s of [-1.5, 1.5]) d.box(wx + s, y + 0.8, wz, 0.14, 2.0, 0.14);
  d.box(wx, y + 2.72, wz, 3.3, 0.14, 0.14);
  d.style(S([0.3, 0.2, 0.1], M.ROPE));
  d.tube([[wx, y + 2.7, wz], [wx, y + 1.35, wz]], 0.012, 4);
  d.style(S([0.8, 0.52, 0.16], M.GOLD, 0.34));
  d.lathe(wx, y + 1.02, wz, [[0.12, 0], [0.2, 0.14], [0.09, 0.28], [0.12, 0.34]], 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4;
    const px = wx + Math.cos(a) * 2.2, pz = wz + Math.sin(a) * 2.2;
    life.person(ctx, 'sari', px, null, pz, heading(-Math.cos(a), -Math.sin(a)), { act: i % 2 ? ACT.work : ACT.idle, tint: SARIS[i] });
    m.style(S(i % 2 ? [0.5, 0.2, 0.08] : [0.8, 0.52, 0.16], i % 2 ? M.PLAIN : M.GOLD, i % 2 ? 0.7 : 0.34));
    m.lathe(px + 0.45, y, pz, [[0.1, 0], [0.22, 0.17], [0.09, 0.34], [0.13, 0.4]], 10);
  }
  for (let i = 0; i < 4; i++) stall(ctx, x - 14 + i * 7, z + r - 3.5, Math.PI, { goods: R.pick(['fruit', 'pots', 'spice']) });
  garlandStall(ctx, x + 14, z - 9, -Math.PI / 2);
  mill(life, ctx, STREET, x, z + 6, 15, 8, 40, { tints: SARIS });
  for (let i = 0; i < 5; i++) life.animal(ctx, 'zebu', x + R.range(-14, 14), null, z + R.range(-2, 10), R() * TAU, { act: R.pick([AACT.lie, AACT.idle, AACT.graze]), tint: R.pick([[1.4, 1.36, 1.28], [0.9, 0.7, 0.5], [1.1, 1.05, 0.95]]) });
  for (let i = 0; i < 40; i++) life.bird(ctx, 'pigeon', x + 2 + R.range(-3, 3), y + 0.02, z + 12 + R.range(-3, 3), R() * TAU, { act: R.pick([BACT.waddle, BACT.perch]) });
}

// ---- street life ------------------------------------------------------------------
function traffic(ctx, world, roofs) {
  const R = rng(506);
  const drive = (path, n, speed, kinds, { lane = 0 } = {}) => {
    for (let i = 0; i < n; i++) {
      const kind = typeof kinds === 'function' ? kinds(i) : kinds;
      const offset = (i / n) * path.length + R.range(-3, 3);
      if (kind === 'rickshaw') life.drive(ctx, 'rickshaw', path, { speed, offset, lane, tint: [1, 1, 1], riders: [{ kind: 'man', x: 0.06, y: 0.3, z: 0, act: ACT.sit, scale: 0.94 }, ...(i % 2 ? [{ kind: 'sari', x: -0.78, y: 0.48, z: 0.24, act: ACT.sit, scale: 0.9 }] : [])] });
      else if (kind === 'bike') life.drive(ctx, 'bike', path, { speed: speed * 0.65, offset, lane, tint: R.pick(CLOTH), riders: [{ kind: R.pick(['man', 'kurta']), x: -0.08, y: 0.05, z: 0, act: ACT.cycle }] });
      else if (kind === 'bus') life.drive(ctx, 'bus', path, { speed, offset, lane, tint: R.pick([[0.55, 0.06, 0.03], [0.02, 0.14, 0.4], [0.7, 0.45, 0.04]]) });
      else life.drive(ctx, 'car', path, { speed, offset, lane, tint: R.pick([[0.7, 0.7, 0.68], [0.4, 0.05, 0.03], [0.05, 0.07, 0.12], [0.5, 0.5, 0.52]]) });
    }
  };
  // the high road into town: left-hand traffic
  const main = new Path(ctx, streetLoop(linePoints(mainRoad, 14, 4, mainRoad.length - 8), 2.1), { closed: true, smooth: true });
  drive(main, 40, 5.2, (i) => (i % 13 === 5 ? 'bus' : i % 7 === 3 ? 'car' : i % 4 === 1 ? 'bike' : 'rickshaw'));
  const baz = new Path(ctx, streetLoop(linePoints(bazaarStreet, 20, 22, bazaarStreet.length - 22), 1.5), { closed: true, smooth: true });
  drive(baz, 24, 2.4, (i) => (i % 3 === 0 ? 'bike' : 'rickshaw'));
  const river = new Path(ctx, streetLoop(linePoints(riverRoad, 14), 1.8), { closed: true, smooth: true });
  drive(river, 12, 4.4, (i) => (i % 3 === 0 ? 'bike' : 'rickshaw'));
  townStreets.forEach((line, i) => {
    const p = new Path(ctx, streetLoop(linePoints(line, 18, 6, line.length - 6), 1.0), { closed: true, smooth: true });
    drive(p, 3, 3.0, (k) => ((i + k) % 3 === 0 ? 'bike' : 'rickshaw'), { lane: 0.25 });
    const walk = new Path(ctx, streetLoop(linePoints(line, 18, 5, line.length - 5), 2.5), { closed: true, smooth: true });
    stroll(life, ctx, STREET, walk, Math.round(line.length / 9), { speed: [0.7, 1.35], lane: 0.5, tints: SARIS });
  });
  // crowds
  for (const [off, n, lane] of [[4.2, 170, 1.4], [5.9, 120, 0.6]]) {
    const p = new Path(ctx, streetLoop(linePoints(bazaarStreet, 16, 18, bazaarStreet.length - 18), off), { closed: true, smooth: true });
    stroll(life, ctx, STREET, p, n, { speed: [0.45, 1.2], lane, tints: SARIS });
  }
  const verge = new Path(ctx, streetLoop(linePoints(mainRoad, 14, 8, mainRoad.length - 6), 5.6), { closed: true, smooth: true });
  stroll(life, ctx, STREET, verge, 210, { speed: [0.7, 1.4], lane: 1.0, tints: SARIS });
  const rv = new Path(ctx, streetLoop(linePoints(riverRoad, 12), 4.8), { closed: true, smooth: true });
  stroll(life, ctx, STREET, rv, 60, { speed: [0.7, 1.3], lane: 0.8, tints: SARIS });
  // porters with bundles on their heads
  const carry = new Path(ctx, streetLoop(linePoints(bazaarStreet, 18, 40, bazaarStreet.length - 40), 3.0), { closed: true });
  stroll(life, ctx, ['sari', 'kurta'], carry, 30, { speed: [0.6, 1.0], lane: 0.6, act: ACT.carry, tints: SARIS });
  // cows go where they please
  for (let i = 0; i < 46; i++) {
    const s = R.range(20, bazaarStreet.length - 20);
    const o = {};
    const onMain = i % 3 === 0;
    const line = onMain ? mainRoad : bazaarStreet;
    line.at(onMain ? R.range(320, mainRoad.length - 20) : s, o);
    const off = (R() < 0.5 ? -1 : 1) * (onMain ? R.range(4.2, 5.4) : R.range(0.1, 5.6));
    const x = o.x - o.tz * off, z = o.z + o.tx * off;
    if (!onMain && Math.abs(Math.abs(off) - 1.5) < 1.0) continue;
    life.animal(ctx, 'zebu', x, null, z, R() * TAU, { act: R.pick([AACT.lie, AACT.idle, AACT.idle, AACT.graze]), tint: R.pick([[1.4, 1.36, 1.28], [0.85, 0.66, 0.46], [1.15, 1.1, 1.0], [0.55, 0.42, 0.32]]) });
  }
  // an elephant in painted livery plods the high road with its mahout
  for (const [off0, speed] of [[560, 1.15], [1180, 1.0]]) {
    const p = new Path(ctx, streetLoop(linePoints(mainRoad, 14, 300, mainRoad.length - 20), 3.4), { closed: true, smooth: true });
    life.walk(ctx, 'elephant', p, { category: 'a', speed, offset: off0, tint: [1.0, 0.96, 0.92] });
    const out = {};
    for (const [fwd, h] of [[0.75, 2.62], [-0.45, 2.7]]) {
      life.custom(ctx, 'p', 'kurta', (t, o) => {
        p.at(off0 + speed * t, out);
        o.x = out.x + out.hx * fwd; o.z = out.z + out.hz * fwd;
        o.y = out.y + h + Math.sin((off0 + speed * t) * 2.4) * 0.05;
        o.yaw = heading(out.hx, out.hz);
      }, { act: ACT.sit, tint: fwd > 0 ? [0.85, 0.25, 0.005] : [0.55, 0.01, 0.35] });
    }
  }
  // bullock carts
  const cartRoad = new Path(ctx, streetLoop(linePoints(mainRoad, 14, 10, 520), 2.2), { closed: true, smooth: true });
  for (let i = 0; i < 7; i++) {
    const offset = (i / 7) * cartRoad.length, speed = 1.15;
    life.walk(ctx, 'zebu', cartRoad, { category: 'a', speed, offset: offset + 2.3, tint: [1.4, 1.36, 1.28] });
    life.drive(ctx, 'cart', cartRoad, { speed, offset, tint: [0.45, 0.14, 0.05], riders: [{ kind: 'kurta', x: 0.55, y: 0.55, z: 0, act: ACT.sit }] });
  }
  // monkeys and neighbours on the roofs
  for (let i = 0; i < roofs.length; i++) {
    const [x, y, z, yaw, w, dep] = roofs[i];
    const c = Math.cos(yaw), s = Math.sin(yaw);
    if (i % 9 === 2) {
      for (let k = 0; k < R.int(1, 4); k++) {
        const u = R.range(-w / 2 + 0.2, w / 2 - 0.2);
        const v = dep / 2 - 0.09;
        life.animal(ctx, 'monkey', x + c * u + s * v, y + 0.82, z - s * u + c * v, R() * TAU, { act: R.pick([AACT.idle, AACT.graze, AACT.idle]), scale: R.range(0.55, 0.95) });
      }
    }
    if (i % 6 === 1) {
      const u = R.range(-w / 4, w / 4);
      life.person(ctx, R.pick(STREET), x + c * u + s * (dep / 5), y, z - s * u + c * (dep / 5), R() * TAU, { act: R.pick([ACT.idle, ACT.work, ACT.sit, ACT.wave]), tint: R.pick(SARIS) });
    }
    if (i % 11 === 4) for (let k = 0; k < 6; k++) life.bird(ctx, 'pigeon', x + R.range(-2, 2), y + 0.82, z + R.range(-2, 2), R() * TAU);
  }
  // street lamps
  const o = {};
  for (let s = 340; s < mainRoad.length - 20; s += 34) {
    mainRoad.at(s, o);
    const x = o.x - o.tz * 6.8, z = o.z + o.tx * 6.8, y = ctx.h(x, z);
    const d = ctx.detail(x, z);
    d.style(S(C.darkSteel, M.METAL));
    d.cylinder(x, y, z, 0.1, 0.06, 5.2, 7);
    d.tube([[x, y + 5.1, z], [x + o.tz * 0.9, y + 5.45, z - o.tx * 0.9]], 0.04, 5);
    d.style(S([1.0, 0.72, 0.36], M.LAMP, 0, 1.1));
    d.sphere(x + o.tz * 0.9, y + 5.36, z - o.tx * 0.9, 0.2, 0.12, 0.2, 8, 5);
    ctx.lamp(x + o.tz * 0.9, y + 5.1, z - o.tx * 0.9, [1.4, 0.8, 0.32], 9, 0.8);
  }
  for (let s = 40; s < bazaarStreet.length - 40; s += 23) {
    bazaarStreet.at(s, o);
    ctx.lamp(o.x + (s % 46 < 23 ? 8.5 : -8.5), ctx.h(o.x, o.z) + 2.6, o.z, [1.4, 0.72, 0.25], 8, 0.8);
  }
}

// ---- kites --------------------------------------------------------------------
function kiteMesh(R, to) {
  const g = new Geo();
  const [dx, dy, dz] = to;
  const a = R.pick(CLOTH), b = R.pick(CLOTH);
  const k = R.range(0.85, 1.15);
  // the string sags a little under its own weight
  g.style(S([0.3, 0.29, 0.3], M.PLAIN, 0.8));
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([dx * t, dy * t - Math.sin(t * Math.PI) * dy * 0.09, dz * t]); }
  g.tube(pts, 0.0042, 3, { caps: false });
  const h = Math.hypot(dx, dz) || 1;
  const rx = -dz / h, rz = dx / h;                        // kite's lateral axis
  const lean = [-dx / h * 0.5, 0.87, -dz / h * 0.5];      // tilted into the wind
  const P = (u, v) => [dx + rx * u * k + lean[0] * v * k, dy + lean[1] * v * k, dz + rz * u * k + lean[2] * v * k];
  g.style(S(a, M.FABRIC, 0, 0.18));
  g.card(P(-0.8, 0.1), P(0, -0.8), P(0, 0.1), P(0, 0.9));
  g.style(S(b, M.FABRIC, 0, 0.18));
  g.card(P(0, -0.8), P(0.8, 0.1), P(0, 0.9), P(0, 0.1));
  g.style(S([0.2, 0.12, 0.05], M.WOOD));
  g.tube([P(0, -0.82), P(0, 0.92)], 0.016, 4);
  g.tube([P(-0.8, 0.1), P(0, 0.34), P(0.8, 0.1)], 0.012, 4);
  // fluttering tail
  for (let i = 1; i <= 9; i++) {
    const v = -0.8 - i * 0.28, u = Math.sin(i * 1.4) * 0.16;
    g.style(S(i % 2 ? a : b, M.FABRIC, 0, 0.18));
    g.card(P(u - 0.12, v), P(u, v - 0.09), P(u + 0.12, v), P(u, v + 0.09));
  }
  return g;
}

function kite(ctx, R, x, y, z, to, { flyer = 'man' } = {}) {
  life.person(ctx, flyer, x, y, z, heading(to[0], to[2]), { act: ACT.kite, scale: R.range(0.76, 0.95), tint: R.pick(CLOTH) });
  const node = ctx.node(x, y + 1.3, z, 0);
  ctx.mesh(kiteMesh(R, to), { parent: node, shadow: 0, name: 'kite' });
  const ph = R() * TAU, s = R.range(0.8, 1.3);
  ctx.on((t) => {
    node.rotation.y = Math.sin(t * 0.41 * s + ph) * 0.13 + Math.sin(t * 1.37 + ph * 2) * 0.025;
    node.rotation.x = Math.sin(t * 0.67 * s + ph) * 0.045;
    node.rotation.z = Math.sin(t * 0.53 + ph * 3) * 0.045;
  });
}

function kites(ctx, roofs) {
  const R = rng(507);
  const wind = () => [R.range(8, 24), R.range(20, 44), R.range(-14, 14)];
  let n = 0;
  for (let i = 5; i < roofs.length && n < 40; i += 23) {
    const [x, y, z] = roofs[i];
    kite(ctx, R, x, y, z, wind());
    life.person(ctx, 'man', x + 1.3, y, z + 0.6, R() * TAU, { act: ACT.wave, scale: 0.7, tint: R.pick(CLOTH) });
    n++;
  }
  // kites over the gardens, flown from outside the walls and from the lawns
  for (const [x, z, to] of [
    [1650, 172, [30, 38, -118]], [1722, 176, [22, 52, -150]], [1600, -172, [48, 32, 126]], [1768, -170, [8, 44, 108]],
    [1690, -178, [-16, 60, 160]], [1575, 168, [52, 30, -100]], [1810, 174, [18, 56, -128]], [1486, 128, [60, 44, 30]],
    [1478, -132, [70, 52, -34]], [1745, -165, [40, 70, 190]],
  ]) kite(ctx, R, x, ctx.h(x, z), z, to, { flyer: R.pick(['man', 'man', 'kurta']) });
}

// ---- the Yamuna: ghats, boats and the far bank -------------------------------------
function ghats(ctx, world) {
  const R = rng(508);
  const z0 = -336, z1 = -264;
  const g = ctx.geo(1980, -300), d = ctx.detail(1980, -300), m = ctx.micro(1980, -300);
  const stone = S([0.55, 0.37, 0.22], M.SANDSTONE);
  const stepY = (x) => 6.2 - Math.floor(x - 1969) * 0.2;
  for (let i = 0; i < 26; i++) {
    g.style(i % 6 === 5 ? S([0.62, 0.45, 0.28], M.SANDSTONE) : stone);
    g.box(1969.5 + i, stepY(1969.5 + i) - 2.6, (z0 + z1) / 2, 1.02, 2.6, z1 - z0);
    ctx.block(1969.5 + i, (z0 + z1) / 2, 0.5, (z1 - z0) / 2, 0, stepY(1969.5 + i));
  }
  // buttresses that divide the flight into bathing bays
  for (const z of [z0, -312, -288, z1]) {
    for (let i = 0; i < 5; i++) {
      g.style(stone);
      const x = 1972 + i * 4.4;
      g.cylinder(x, stepY(x) - 1.4, z, 2.0 - i * 0.1, 1.9 - i * 0.1, 2.3, 8, true);
    }
  }
  ctx.clear(1981, -300, 15, 40, 0);
  // kiosks and little shrines along the top
  for (const z of [z0, -300, z1]) {
    g.style(stone);
    g.cylinder(1967, 4.4, z, 3.4, 3.2, 2.4, 8, true);
    chhatri(g, 1967, 6.8, z, 2.4, 3.2, { style: S([0.66, 0.5, 0.32], M.PAINT, 0.7), seg: 22, domeH: 2.8 });
    ctx.cyl(1967, z, 3.5, 14);
  }
  for (const [x, z, s] of [[1960, -322, 0.9], [1958, -279, 1.15], [1952, -343, 0.8]]) {
    const y = ctx.h(x, z);
    g.style(S([0.62, 0.22, 0.12], M.PLASTER));
    g.box(x, y - 0.3, z, 4 * s, 3.3 * s, 4 * s, 'y');
    shikhara(g, d, x, y + 3 * s - 0.3, z, 2.1 * s, 6.5 * s, S([0.66, 0.48, 0.28], M.SANDSTONE), S([0.74, 0.6, 0.4], M.PLAIN, 0.8));
    flag(ctx, x, y + 3 * s + 6.5 * s + 0.8, z, [0.9, 0.2, 0.004], 1.7);
    ctx.block(x, z, 2.2 * s, 2.2 * s, 0, y + 12 * s);
  }
  // laundry beaten on the lowest steps and spread to dry
  for (let i = 0; i < 20; i++) {
    const z = R.range(-334, -290), x = 1989.4 + R.range(-0.2, 0.25);
    const y = stepY(x);
    life.person(ctx, i % 4 === 0 ? 'man' : 'sari', x, y, z, heading(1, R.range(-0.2, 0.2)), { act: ACT.work, tint: R.pick(SARIS) });
    m.style(S(R.pick(CLOTH), M.FABRIC));
    m.sphere(x + 0.75, y + 0.05, z + 0.2, 0.28, 0.09, 0.22, 8, 5);
    m.style(S([0.8, 0.52, 0.16], M.GOLD, 0.34));
    if (i % 3 === 0) m.lathe(x - 0.35, y, z - 0.6, [[0.1, 0], [0.19, 0.13], [0.08, 0.27], [0.11, 0.32]], 10);
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(R.range(1974, 1986)) + 0.5, z = R.range(-334, -266);
    const y = stepY(x) + 0.015;
    const c = R.pick(CLOTH);
    m.style(S(c, M.FABRIC, R() < 0.3 ? 0.35 : 0));
    const len = R.range(1.6, 3.4);
    // long saris laid flat across the treads
    m.quad([x - 0.4, y, z + len / 2], [x + 0.4, y, z + len / 2], [x + 0.4, y, z - len / 2], [x - 0.4, y, z - len / 2]);
  }
  for (let k = 0; k < 3; k++) {
    const x = 1971 + k * 0.9;
    for (const z of [-331, -318, -305]) {
      d.style(S(C.darkWood, M.WOOD));
      if (k === 0) for (const zz of [z, z + 11]) d.cylinder(x, stepY(x), zz, 0.05, 0.04, 2.3, 6);
      if (k === 0) laundry(d, [x, stepY(x) + 2.2, z], [x, stepY(x) + 2.2, z + 11], R, { colors: CLOTH, sag: 0.35, size: [0.8, 1.5] });
    }
  }
  // bathers waist deep, pilgrims on the steps
  for (let i = 0; i < 24; i++) {
    const x = R.range(1993.2, 1996), z = R.range(-332, -268);
    life.person(ctx, i % 2 ? 'sari' : 'man', x, 0.95 + R.range(-0.2, 0.1), z, R() * TAU, { act: R.pick([ACT.idle, ACT.wave, ACT.work]), tint: R.pick(SARIS) });
  }
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(R.range(1969, 1988)) + 0.5, z = R.range(-334, -266);
    life.person(ctx, R.pick(STREET), x, stepY(x), z, heading(1, R.range(-0.8, 0.8)) + (R() < 0.3 ? 3.14 : 0), { act: R.pick([ACT.sit, ACT.idle, ACT.idle, ACT.crosslegged]), tint: R.pick(SARIS) });
  }
  for (let i = 0; i < 4; i++) {
    const x = 1976 + i * 3.5, z = -310 + i * 11;
    d.style(S(C.darkWood, M.WOOD));
    d.cylinder(x, stepY(x), z, 0.04, 0.04, 2.4, 6);
    d.style(S([0.65, 0.4, 0.14], M.THATCH));
    d.lathe(x, stepY(x) + 2.0, z, [[1.6, 0], [0.9, 0.34], [0.06, 0.62]], 12);
    life.person(ctx, 'kurta', x + 0.2, stepY(x), z, heading(1, 0), { act: ACT.crosslegged, tint: [0.85, 0.28, 0.01] });
  }
  // moored skiffs
  for (let i = 0; i < 9; i++) {
    const z = -338 + i * 9.5 + R.range(-2, 2);
    const x = 1997 + R.range(0, 2.5);
    life.vehicle(ctx, 'rowboat', x, 2.05, z, heading(R.range(-0.15, 0.15), 1), { tint: R.pick([[0.45, 0.2, 0.07], [0.03, 0.2, 0.3], [0.5, 0.08, 0.04]]), scale: 1.15 });
  }
}

function river(ctx, world) {
  const { water, fx } = world;
  const R = rng(509);
  water.river(ctx.i, 'river', yamuna, { widen: 1.26, speed: 0.55, step: 4 });
  water.river(ctx.i, 'river', yamunaSpill, { widen: 1.25, speed: 1.4, step: 3 });
  water.river(ctx.i, 'river', stream, { widen: 1.3, speed: 1.1, step: 4 });
  const o = {};
  // boats working up one side and drifting down the other
  const pts = [];
  for (let s = 90; s <= yamuna.length - 90; s += 40) { yamuna.at(s, o); pts.push([o.x - o.tz * 15, o.y, o.z + o.tx * 15]); }
  for (let s = yamuna.length - 90; s >= 90; s -= 40) { yamuna.at(s, o); pts.push([o.x + o.tz * 15, o.y, o.z - o.tx * 15]); }
  const route = new Path(ctx, pts, { closed: true, smooth: true });
  for (let i = 0; i < 16; i++) {
    const speed = R.range(0.9, 1.5), offset = (i / 16) * route.length + R.range(-8, 8);
    const paint = R.pick([[0.45, 0.2, 0.07], [0.03, 0.2, 0.3], [0.5, 0.08, 0.04], [0.3, 0.17, 0.07]]);
    const riders = [{ kind: 'kurta', x: -1.1, y: 0.2, z: 0, act: ACT.paddle }];
    for (let k = 0; k < (i % 3 === 0 ? 0 : R.int(1, 3)); k++) riders.push({ kind: R.pick(['sari', 'man', 'sari']), x: 0.2 + k * 0.62, y: 0.16, z: R.range(-0.2, 0.2), act: ACT.sit, tint: R.pick(SARIS) });
    life.drive(ctx, 'rowboat', route, { speed, offset, scale: 1.2, tint: paint, riders });
    const out = {};
    water.boat(ctx.i, (t) => { route.at(offset + speed * t, out); return { x: out.x, z: out.z, y: out.y, hx: out.hx, hz: out.hz, speed }; }, 2.2, 0.8);
  }
  // fishing boats moored along both banks
  for (let i = 0; i < 18; i++) {
    const s = R.range(150, yamuna.length - 150);
    yamuna.at(s, o);
    const side = i % 2 ? 1 : -1;
    const off = side * (o.w * 0.5 - 4);
    const x = o.x - o.tz * off, z = o.z + o.tx * off;
    if (z > -345 && z < -255) continue;
    life.vehicle(ctx, i % 5 === 0 ? 'felucca' : 'rowboat', x, o.y, z, heading(o.tx, o.tz) + R.range(-0.2, 0.2), { tint: [0.42, 0.22, 0.09], scale: i % 5 === 0 ? 0.6 : 1.1 });
    if (i % 3 === 0) life.person(ctx, 'kurta', x, o.y + 0.25, z, R() * TAU, { act: ACT.net });
  }
  // egrets and buffalo at the water's edge
  for (let i = 0; i < 110; i++) {
    const s = R.range(40, yamuna.length - 40);
    yamuna.at(s, o);
    const off = (R() < 0.35 ? 1 : -1) * (o.w * 0.5 + R.range(-0.4, 0.8));
    const x = o.x - o.tz * off, z = o.z + o.tx * off;
    if (x < 1985 && Math.abs(z) < 175) continue;
    life.bird(ctx, 'egret', x, Math.max(ctx.h(x, z), o.y - 0.12), z, R() * TAU, { act: R.pick([BACT.perch, BACT.waddle]) });
  }
  for (let i = 0; i < 26; i++) {
    const s = R.range(100, yamuna.length - 100);
    yamuna.at(s, o);
    const off = -(o.w * 0.5 - R.range(1, 3));
    const x = o.x - o.tz * off, z = o.z + o.tx * off;
    if (x < 2020 && Math.abs(z) < 190) continue;
    life.animal(ctx, 'buffalo', x, o.y - 0.95, z, R() * TAU, { act: R.pick([AACT.idle, AACT.drink]) });
    if (i % 4 === 0) life.person(ctx, 'farmer', x, o.y + 0.3, z, R() * TAU, { act: ACT.sit });
  }
  // the moonlight garden's ruins across the water
  {
    const x = 2112, z = 0, y = ctx.h(x, z);
    const g = ctx.geo(x, z), d = ctx.detail(x, z);
    g.style(S([0.46, 0.2, 0.11], M.SANDSTONE));
    for (const [dx, dz, w, dp, h] of [[-14, 0, 3, 76, 2.2], [32, -38, 90, 2.4, 1.6], [32, 38, 90, 2.4, 1.2], [76, 0, 2.4, 76, 0.9]]) g.box(x + dx, y - 0.4, z + dz, w, h, dp, 'y');
    for (const [dx, dz, full] of [[-14, -38, true], [-14, 38, false], [76, -38, false], [76, 38, false]]) {
      const h = full ? 7 : R.range(1.6, 3.4);
      g.style(S([0.46, 0.2, 0.11], M.SANDSTONE));
      g.cylinder(x + dx, y, z + dz, 3.6, 3.1, h, 8, true);
      if (full) chhatri(g, x + dx, y + h, z + dz, 2.3, 3.0, { style: S([0.4, 0.18, 0.1], M.PLAIN, 0.8), domeStyle: S([0.6, 0.4, 0.26], M.SANDSTONE), seg: 20 });
    }
    d.style(S([0.52, 0.34, 0.2], M.SANDSTONE));
    d.cylinder(x + 32, y - 0.3, z, 11, 10.6, 0.8, 8, true);
    d.style(S([0.05, 0.1, 0.07], M.GLASS));
    d.cylinder(x + 32, y + 0.45, z, 8.4, 8.4, 0.08, 8, true);
    for (let i = 0; i < 40; i++) rock(ctx, x + R.range(-12, 74), z + R.range(-44, 44), R.range(0.2, 0.9), [0.4, 0.2, 0.12]);
    mill(life, ctx, STREET, x + 12, z, 20, 26, 22, { face: [TAJ.x, 0], tints: SARIS, act: [ACT.photo, ACT.idle] });
    for (let i = 0; i < 12; i++) life.animal(ctx, 'zebu', x + R.range(10, 70), null, z + R.range(-34, 34), R() * TAU, { act: AACT.graze });
  }
  fx.add(W, 'wisp', 2040, 2.4, 120, { radius: 28, scale: 2.2, count: 26 });
  fx.add(W, 'wisp', 2030, 2.4, -190, { radius: 30, scale: 2.2, count: 26 });
}

// ---- countryside ---------------------------------------------------------------
// a small arched lamp niche or vent, drawn just proud of a wall facing +z
function niche(g, u, base, spring, apex, width, z, rim) {
  const pts = archPts(u, width, spring, apex, 3);
  g.style(shade());
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    g.quad([ax, base, z + 0.012], [bx, base, z + 0.012], [bx, by, z + 0.012], [ax, ay, z + 0.012]);
  }
  g.style(rim);
  g.tube([[u - width / 2, base, z + 0.03], ...pts.map(([px, py]) => [px, py, z + 0.03]), [u + width / 2, base, z + 0.03], [u - width / 2, base, z + 0.03]], 0.032, 4, { caps: false });
}

function mudHouse(ctx, x, z, yaw, R) {
  const y = ctx.h(x, z) - 0.05;
  const w = R.range(5.2, 8), dep = R.range(4, 5.6), h = R.range(2.9, 3.4);
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  const col = R.pick([[0.42, 0.22, 0.1], [0.5, 0.3, 0.14], [0.62, 0.5, 0.32], [0.1, 0.24, 0.42], [0.46, 0.25, 0.12]]);
  const wall = S(col, M.PLASTER), dark = S(tint(col, 0.6), M.PLASTER), chalk = S([0.76, 0.71, 0.6], M.PAINT, 0.8);
  const shut = R.pick(SHUTTER);
  const thatched = R() < 0.62;
  g.at(x, y, z, yaw, () => {
    g.style(wall);
    g.box(0, -0.4, 0, w, h + 0.4, dep, 'yY');
    // a raised plinth and rounded, battered corners soften the box
    g.style(dark);
    g.box(0, -0.4, 0, w + 0.22, 0.75, dep + 0.22, 'y');
    g.style(wall);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cylinder(sx * (w / 2 - 0.05), 0, sz * (dep / 2 - 0.05), 0.27, 0.17, h + 0.04, 9, true);
    if (thatched) gableRoof(g, w, dep, h, 1.75, 0.36, S([0.38, 0.27, 0.1], M.THATCH), { gable: wall, thick: 0.2 });
    else {
      flatRoof(g, w, dep, h, wall, { parapet: 0.32 });
      g.style(dark);
      g.quad([-w / 2 + 0.18, h + 0.035, dep / 2 - 0.18], [w / 2 - 0.18, h + 0.035, dep / 2 - 0.18], [w / 2 - 0.18, h + 0.035, -dep / 2 + 0.18], [-w / 2 + 0.18, h + 0.035, -dep / 2 + 0.18]);
    }
    // lean-to verandah
    const vz = dep / 2 + 1.65;
    g.style(S([0.34, 0.23, 0.09], M.THATCH));
    g.card([-w / 2, h - 0.95, vz], [w / 2, h - 0.95, vz], [w / 2, h - 0.5, dep / 2 + 0.02], [-w / 2, h - 0.5, dep / 2 + 0.02], [[0, 0], [w, 0], [w, 1.7], [0, 1.7]]);
  });
  const dx = R.range(-w / 5, w / 5);
  d.at(x, y, z, yaw, () => {
    doorAt(d, dx, dep / 2, 0.95, 1.9, { color: shut, step: false });
    for (const u of [dx - 1.65, dx + 1.65]) if (Math.abs(u) < w / 2 - 0.55) windowAt(d, u, 1.35, dep / 2, 0.58, 0.62, { frame: shut });
    // windows, niches and the white painted border on every other face too
    for (const [turn, span, off] of [[0, w, dep / 2], [Math.PI / 2, dep, w / 2], [-Math.PI / 2, dep, w / 2], [Math.PI, w, dep / 2]]) {
      d.at(0, 0, 0, turn, () => {
        if (turn) {
          const u = R.range(-span / 6, span / 6);
          windowAt(d, u, 1.5, off, 0.52, 0.56, { frame: shut, sill: false });
          niche(d, u + (R() < 0.5 ? -1 : 1) * span / 3.4, 1.05, 1.4, 1.64, 0.34, off, chalk);
        }
        d.style(chalk);
        for (let k = -span / 2 + 0.34; k < span / 2 - 0.62; k += 0.44) d.triangle([k, 0.37, off + 0.115], [k + 0.32, 0.37, off + 0.115], [k + 0.16, 0.66, off + 0.115]);
      });
    }
    // verandah posts and beam, rafter ends under the eaves
    d.style(S(C.darkWood, M.WOOD));
    for (const u of [-w / 2 + 0.18, dx + 0.95, w / 2 - 0.18]) d.cylinder(u, 0, dep / 2 + 1.55, 0.07, 0.055, h - 0.93, 6, false);
    d.box(0, h - 1.02, dep / 2 + 1.55, w, 0.09, 0.09);
    for (let u = -w / 2 + 0.5; u < w / 2 - 0.35; u += 0.62) d.box(u, h - 0.26, -dep / 2 - 0.1, 0.11, 0.11, 0.24);
    // yard wall with a gap for the gate
    stoneWall(d, [[-w / 2 - 0.45, 0, dep / 2], [-w / 2 - 0.45, 0, dep / 2 + 4.1], [dx - 0.9, 0, dep / 2 + 4.1]], { h: 0.95, t: 0.28, style: wall });
    stoneWall(d, [[dx + 0.95, 0, dep / 2 + 4.1], [w / 2 + 0.45, 0, dep / 2 + 4.1], [w / 2 + 0.45, 0, dep / 2]], { h: 0.95, t: 0.28, style: wall });
  });
  m.at(x, y, z, yaw, () => {
    for (let i = 0; i < R.int(3, 6); i++) m.at(R.range(-w / 2, w / 2), 0, dep / 2 + R.range(0.3, 0.75), 0, () => pot(m, R.range(0.55, 1.15)));
    // a string cot out in the yard
    const cx = (R() < 0.5 ? -1 : 1) * w / 4, cz = dep / 2 + 2.7;
    m.style(S(C.wood, M.WOOD));
    for (const a of [-0.85, 0.85]) for (const b of [-0.4, 0.4]) m.box(cx + a, 0, cz + b, 0.09, 0.45, 0.09);
    for (const b of [-0.4, 0.4]) m.box(cx, 0.36, cz + b, 1.8, 0.08, 0.07);
    m.style(S([0.5, 0.4, 0.24], M.FABRIC, 0.3));
    m.box(cx, 0.4, cz, 1.7, 0.03, 0.78);
    // cow-dung cakes drying on the side wall
    m.style(S([0.13, 0.085, 0.04], M.THATCH));
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) m.at(-w / 2 - 0.02, 0.9 + r * 0.31, -dep / 2 + 0.6 + c * 0.31, 0, () => m.cylinder(0, 0, 0, 0.13, 0.12, 0.05, 8, true), 1, 0, Math.PI / 2);
    if (R() < 0.6) laundry(m, [-w / 2 - 0.3, 1.7, dep / 2 + 3.5], [-0.8, 1.7, dep / 2 + 3.6], R, { colors: CLOTH, sag: 0.14, size: [0.55, 0.9] });
    if (!thatched) {
      // chillies and grain spread unevenly on the roof to dry
      for (const [color, cx2, cz2, rx, rz] of [[[0.3, 0.018, 0.008], -w / 5, 0, w * 0.2, dep * 0.27], [[0.42, 0.28, 0.07], w / 4.6, -dep / 8, w * 0.15, dep * 0.22]]) {
        const ring = [];
        for (let k = 0; k < 13; k++) {
          const a = (k / 13) * TAU, f = R.range(0.7, 1.15);
          ring.push([cx2 + Math.cos(a) * rx * f, h + 0.075, cz2 - Math.sin(a) * rz * f]);
        }
        m.style(S(color, M.GRAIN));
        m.polygon(ring);
        for (let k = 0; k < 26; k++) {
          const a = R() * TAU, f = Math.sqrt(R()) * 1.25;
          m.sphere(cx2 + Math.cos(a) * rx * f, h + 0.09, cz2 + Math.sin(a) * rz * f, 0.07, 0.035, 0.07, 6, 3);
        }
      }
      m.at(w / 3, h, dep / 4, 0, () => pot(m, 0.8));
    }
  });
  ctx.block(x, z, w / 2, dep / 2, yaw, y + h + 1.6);
  ctx.clear(x, z, w / 2 + 0.5, dep / 2 + 4.3, yaw);
}

function haystack(ctx, x, z, s) {
  const y = ctx.h(x, z);
  const g = ctx.detail(x, z);
  g.style(S([0.43, 0.29, 0.1], M.THATCH));
  g.lathe(x, y - 0.2, z, [[1.5 * s, 0], [1.8 * s, 0.9 * s], [1.65 * s, 1.8 * s], [0.9 * s, 2.8 * s], [0.12, 3.5 * s]], 14);
  g.style(S(C.darkWood, M.WOOD));
  g.cylinder(x, y + 3.2 * s, z, 0.05, 0.04, 0.8, 5);
  ctx.cyl(x, z, 1.8 * s, y + 3.6 * s);
  ctx.clear(x, z, 2 * s, 2 * s, 0);
}

function village(ctx, world, cx, cz, n, seed) {
  const { fx } = world;
  const R = rng(seed);
  const y = ctx.h(cx, cz);
  const placed = [];
  for (let i = 0; i < n * 3 && placed.length < n; i++) {
    const a = R() * TAU, r = R.range(10, 14 + n * 1.7);
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(z) > halfWidth(x) - 14 || placed.some((q) => Math.hypot(q[0] - x, q[1] - z) < 9.5)) continue;
    if (mainRoad.near(x, z).d < 11 || stream.near(x, z).d < 13 || yamuna.near(x, z).d < 55) continue;
    placed.push([x, z]);
    mudHouse(ctx, x, z, facing(cx - x, cz - z), R);
    if (R() < 0.35) haystack(ctx, x + Math.cos(a) * 6, z + Math.sin(a) * 6, R.range(0.7, 1.1));
    if (R() < 0.45) {
      const bx = x - Math.cos(a) * 4.6, bz = z - Math.sin(a) * 4.6;
      life.animal(ctx, R() < 0.5 ? 'zebu' : 'buffalo', bx, null, bz, R() * TAU, { act: R.pick([AACT.idle, AACT.lie, AACT.graze]) });
    }
    if (R() < 0.6) life.person(ctx, 'sari', x - Math.cos(a) * 3.4, null, z - Math.sin(a) * 3.4, R() * TAU, { act: R.pick([ACT.work, ACT.crosslegged, ACT.idle]), tint: R.pick(SARIS) });
  }
  banyan(ctx, cx, cz, 0.85);
  // the village square keeps back from the stream
  let sx = cx, sz = cz;
  const sn = stream.near(cx, cz);
  if (sn.d < 24) { const k = 24 / Math.max(1, sn.d); sx = sn.px + (cx - sn.px) * k; sz = sn.pz + (cz - sn.pz) * k; }
  mill(life, ctx, ['kurta', 'man', 'sari'], sx + 3, sz + 4, 6, 5, 14, { tints: SARIS, act: [ACT.idle, ACT.sit, ACT.crosslegged] });
  const loop = new Path(ctx, [[sx - 11, sz - 9], [sx + 12, sz - 8], [sx + 11, sz + 11], [sx - 10, sz + 10]], { closed: true });
  stroll(life, ctx, ['sari'], loop, 7, { speed: [0.6, 1.0], lane: 1, act: ACT.carry, tints: SARIS });
  stroll(life, ctx, ['man', 'kurta'], loop, 6, { speed: [0.7, 1.2], lane: 1.5 });
  // cooking fire
  const fxp = cx + 8, fz = cz - 7, fy = ctx.h(fxp, fz);
  const m = ctx.micro(fxp, fz);
  m.style(S([0.4, 0.18, 0.08], M.PLAIN, 0.8));
  m.lathe(fxp, fy, fz, [[0.34, 0], [0.3, 0.26], [0.2, 0.3]], 10);
  m.style(S([0.3, 0.14, 0.08], M.METAL));
  m.lathe(fxp, fy + 0.3, fz, [[0.16, 0], [0.25, 0.11], [0.18, 0.24]], 10);
  fx.add(W, 'flame', fxp, fy + 0.14, fz, { radius: 0.12, scale: 0.55, count: 14 });
  fx.add(W, 'smoke', fxp, fy + 0.7, fz, { radius: 0.1, scale: 0.35, count: 20 });
  ctx.lamp(fxp, fy + 0.6, fz, [1.8, 0.65, 0.15], 5, 0.9);
  life.person(ctx, 'sari', fxp + 0.8, null, fz, heading(-1, 0), { act: ACT.crosslegged, tint: SARIS[3] });
  for (let i = 0; i < 18; i++) life.bird(ctx, 'pigeon', cx + R.range(-9, 9), y + 0.02, cz + R.range(-9, 9), R() * TAU, { act: BACT.waddle });
}

function peacock(ctx, x, z, yaw, R, fan) {
  const y = ctx.h(x, z);
  const g = new Geo();
  const blue = S([0.008, 0.06, 0.32], M.PAINT, 0.28);
  const green = S([0.012, 0.15, 0.07], M.PAINT, 0.35);
  g.style(blue);
  g.sphere(0, 0.52, 0, 0.27, 0.2, 0.17, 12, 8);
  g.tube([[0.18, 0.58, 0], [0.3, 0.78, 0], [0.28, 1.02, 0], [0.34, 1.1, 0]], [0.09, 0.05, 0.036, 0.04], 8);
  g.sphere(0.36, 1.11, 0, 0.065, 0.05, 0.045, 8, 5);
  g.style(S([0.4, 0.3, 0.15], M.PLAIN, 0.6));
  g.tube([[0.41, 1.1, 0], [0.5, 1.085, 0]], [0.022, 0.003], 5);
  for (const s of [-0.07, 0.07]) { g.tube([[0.02, 0.38, s], [0.03, 0.2, s], [0.01, 0.0, s]], 0.015, 4); g.tube([[0.01, 0.01, s], [0.1, 0.005, s]], 0.008, 3); }
  g.style(blue);
  for (let i = 0; i < 5; i++) {
    const a = -0.5 + i * 0.25;
    g.tube([[0.35, 1.14, 0], [0.35 + Math.sin(a) * 0.08, 1.24, Math.cos(a) * 0.01]], 0.003, 3);
    g.sphere(0.35 + Math.sin(a) * 0.08, 1.245, 0, 0.011, 0.011, 0.011, 5, 3);
  }
  if (fan) {
    // the raised train: a semicircle of plumes, each tipped with an eye
    for (let ring = 0; ring < 3; ring++) {
      const n = 15 + ring * 5, len = 0.55 + ring * 0.3;
      for (let i = 0; i <= n; i++) {
        const a = -1.55 + (i / n) * 3.1;
        const tip = [-0.18 - ring * 0.012 + Math.cos(a) * 0.02, 0.55 + Math.cos(a) * len, Math.sin(a) * len];
        const side = [0, -Math.sin(a) * 0.07, Math.cos(a) * 0.07];
        g.style(green);
        g.card([-0.17 - ring * 0.012, 0.52, 0], [tip[0], tip[1] + side[1], tip[2] + side[2]], [tip[0], tip[1] + Math.cos(a) * 0.1, tip[2] + Math.sin(a) * 0.1], [tip[0], tip[1] - side[1], tip[2] - side[2]]);
        g.style(S([0.65, 0.36, 0.03], M.PAINT, 0.3, 0.05));
        g.sphere(tip[0] + 0.012, tip[1], tip[2], 0.008, 0.05, 0.05, 8, 5);
        g.style(S([0.005, 0.05, 0.35], M.PAINT, 0.25));
        g.sphere(tip[0] + 0.02, tip[1], tip[2], 0.008, 0.026, 0.026, 6, 4);
      }
    }
  } else {
    for (let i = 0; i < 9; i++) {
      g.style(i % 2 ? green : blue);
      const w = (i - 4) * 0.026;
      g.tube([[-0.18, 0.55, w], [-0.65, 0.36 + (i % 3) * 0.03, w * 1.7], [-1.35, 0.08 + (i % 3) * 0.03, w * 2.4]], [[0.045, 0.02], [0.05, 0.014], [0.02, 0.008]], 5);
    }
  }
  const node = ctx.node(x, y, z, yaw);
  ctx.mesh(g, { parent: node, shadow: 0b0011, name: 'peacock' });
  const ph = R() * TAU;
  ctx.on((t) => {
    node.rotation.y = yaw + Math.sin(t * 0.45 + ph) * (fan ? 0.7 : 0.35);
    node.rotation.x = fan ? Math.sin(t * 7.0 + ph) * 0.012 * Math.max(0, Math.sin(t * 0.8 + ph)) : 0;
  });
}

function countryside(ctx, world) {
  const R = rng(510);
  village(ctx, world, 706, 150, 11, 61);
  village(ctx, world, 760, -168, 9, 62);
  village(ctx, world, 912, 306, 12, 63);
  village(ctx, world, 1590, 428, 13, 64);
  village(ctx, world, 1760, -452, 12, 65);
  village(ctx, world, 1180, -440, 9, 66);
  village(ctx, world, 604, 40, 7, 67);
  // and the farm country behind the Taj gardens, which the flight crosses on its way to the gap
  village(ctx, world, 1826, 322, 10, 68);
  village(ctx, world, 1806, 596, 11, 69);
  for (const [x, z] of [[1884, 262], [1772, 438], [1790, 448], [1878, 486], [1892, 498], [1748, 712], [1866, 690], [1770, 232]]) {
    if (Math.abs(z) < halfWidth(x) - 8) haystack(ctx, x, z, R.range(0.75, 1.15));
  }
  for (let i = 0, n = 0; i < 900 && n < 60; i++) {
    const x = R.range(1740, 1930), z = R.range(200, 740);
    const f = indiaField(x, z);
    if (!f || f.edge < 2 || Math.abs(z) > halfWidth(x) - 8) continue;
    n++;
    life.person(ctx, n % 2 ? 'farmer' : 'sari', x, null, z, R() * TAU, { act: R.pick([ACT.work, ACT.work, ACT.carry]), tint: R.pick(SARIS) });
    life.person(ctx, 'farmer', x + R.range(-3, 3), null, z + R.range(-3, 3), R() * TAU, { act: ACT.work });
    if (n % 6 === 0) for (let k = 0; k < 7; k++) life.bird(ctx, 'egret', x + R.range(-6, 6), ctx.h(x, z), z + R.range(-6, 6), R() * TAU, { act: BACT.waddle });
  }
  for (const [cx, cz] of [[1858, 408], [1746, 530], [1840, 214]]) {
    for (let i = 0; i < 12; i++) life.animal(ctx, i % 3 ? 'buffalo' : 'zebu', cx + R.range(-9, 9), null, cz + R.range(-7, 7), R() * TAU, { act: R.pick([AACT.graze, AACT.graze, AACT.idle, AACT.lie]) });
    life.person(ctx, 'kurta', cx + 11, null, cz, heading(-1, 0), { act: ACT.idle });
  }
  // peacocks
  for (const [x, z, fan] of [[1664, 52, true], [1740, -58, false], [1618, -104, false], [1488, 124, true], [726, 132, true], [748, 184, false], [938, 292, false], [1566, 410, true], [1944, 190, false], [2108, -40, true]]) peacock(ctx, x, z, R() * TAU, R, fan);
  // farmers in the fields, with oxen ploughing
  let n = 0;
  for (let i = 0; i < 5000 && n < 300; i++) {
    const x = R.range(380, 1900), z = R.range(-0.38, 0.38) * x;
    const f = indiaField(x, z);
    if (!f || f.edge < 2) continue;
    const wet = stream.near(x, z);
    if (wet.d < wet.w * 0.5 + 6) continue;
    n++;
    life.person(ctx, n % 3 ? 'farmer' : 'sari', x, null, z, R() * TAU, { act: R.pick([ACT.work, ACT.work, ACT.idle, ACT.carry]), tint: R.pick(SARIS) });
    for (let k = 0; k < 2; k++) life.person(ctx, 'farmer', x + R.range(-4, 4), null, z + R.range(-4, 4), R() * TAU, { act: ACT.work });
  }
  for (const [x0, z0] of [[830, 170], [690, -56], [1000, -400], [1540, 330], [1820, 420], [1500, -400], [560, 130], [1868, 250], [1790, 668]]) {
    const loop = new Path(ctx, [[x0 - 14, z0 - 5], [x0 + 14, z0 - 5], [x0 + 15, z0], [x0 + 14, z0 + 5], [x0 - 14, z0 + 5], [x0 - 15, z0]], { closed: true });
    const off = R() * loop.length, speed = 0.7;
    for (const lane of [-0.55, 0.55]) life.walk(ctx, 'zebu', loop, { category: 'a', speed, offset: off + 2.4, lane, tint: [1.35, 1.3, 1.22] });
    life.walk(ctx, 'farmer', loop, { speed, offset: off });
    const out = {};
    life.custom(ctx, 'v', 'cart', (t, o) => { loop.at(off + speed * t + 1.0, out); o.x = out.x; o.y = out.y - 0.25; o.z = out.z; o.yaw = heading(out.hx, out.hz); o.phase = off + speed * t; }, { scale: 0.45 });
  }
  // working tractors
  for (const [x0, z0] of [[880, -170], [1700, 370]]) {
    const loop = new Path(ctx, [[x0 - 20, z0 - 8], [x0 + 20, z0 - 8], [x0 + 20, z0 + 8], [x0 - 20, z0 + 8]], { closed: true });
    life.drive(ctx, 'farmtractor', loop, { speed: 2.1, tint: [0.45, 0.04, 0.02], riders: [{ kind: 'man', x: -0.4, y: 0.75, z: 0, act: ACT.sit }] });
  }
  // goats and sheep
  for (const [cx, cz] of [[660, -130], [830, 250], [1480, 470], [1650, -520], [480, 90]]) {
    for (let i = 0; i < 22; i++) life.animal(ctx, 'sheep', cx + R.range(-10, 10), null, cz + R.range(-8, 8), R() * TAU, { act: R.pick([AACT.graze, AACT.graze, AACT.idle]), scale: R.range(0.6, 0.85), tint: R.pick([[1, 1, 1], [0.35, 0.28, 0.22], [0.7, 0.5, 0.35]]) });
    life.person(ctx, 'kurta', cx + 12, null, cz, heading(-1, 0), { act: ACT.idle });
  }
}

function vegetation(ctx) {
  const R = ctx.rng;
  const inTown = (x, z) => x > TOWN.x0 - 8 && x < TOWN.x1 + 6 && Math.abs(z) < TOWN.z1 + 8;
  const monument = (x, z) => x > FORECOURT.x0 - 6 && x < 1974 && Math.abs(z) < 170;
  const clearOf = (x, z) => mainRoad.near(x, z).d > 8 && riverRoad.near(x, z).d > 7 && !(Math.abs(x - 1452) < 17 && z > 570);
  // crops stand shoulder to shoulder in their plots, mustard in yellow sheets
  for (let x = 300; x < 1912; x += 1.9) {
    const hw = halfWidth(x) - 3;
    for (let z = -hw; z < hw; z += 1.9) {
      const f = indiaField(x, z);
      if (!f || f.edge < 1.6 || inTown(x, z) || monument(x, z)) continue;
      if (!clearOf(x, z) || stream.near(x, z).d < 9) continue;
      const jx = x + R.range(-0.7, 0.7), jz = z + R.range(-0.7, 0.7);
      if (f.id < 0.2) ctx.add('crop', jx, null, jz, R() * TAU, R.range(0.6, 0.85), [1.05, 1.0, 0.8]);
      else if (f.id < 0.4) { ctx.add('flowers', jx, null, jz, R() * TAU, R.range(1.1, 1.5), [1.5, 1.25, 0.2]); }
      else if (f.id < 0.5 && R() < 0.5) ctx.add('tuft', jx, null, jz, R() * TAU, R.range(0.55, 0.8), [1.15, 1.2, 0.6]);
    }
  }
  // shade trees: field margins, village groves and the river corridor
  scatter(ctx, { x0: 330, x1: 2170, spacing: 11.5, jitter: 0.9, seed: 71 }, (x, z, r) => {
    if (inTown(x, z) || monument(x, z) || !clearOf(x, z)) return;
    if (yamuna.near(x, z).d < 44 || stream.near(x, z).d < 7) return;
    const f = indiaField(x, z);
    if (f && f.edge > 2.2) return;
    const grove = fbm(x * 0.012, z * 0.012, 3);
    if (r() > 0.34 + grove * 0.7) return;
    const kind = r.pick(['mango', 'mango', 'broad', 'mango', 'datepalm', 'datepalm2', 'jungle2', 'acacia2']);
    ctx.add(kind, x, null, z, r() * TAU, r.range(0.7, 1.15));
  });
  scatter(ctx, { x0: 330, x1: 2170, spacing: 7, jitter: 0.95, seed: 72 }, (x, z, r) => {
    if (inTown(x, z) || monument(x, z) || !clearOf(x, z)) return;
    if (yamuna.near(x, z).d < 42 || stream.near(x, z).d < 6) return;
    const f = indiaField(x, z);
    if (f && f.edge > 1.3) return;
    if (r() < 0.42) ctx.add(r.pick(['bush', 'tropicbush', 'drybush', 'scrub']), x, null, z, r() * TAU, r.range(0.6, 1.2));
    else if (r() < 0.55) ctx.add(r.pick(['tuft', 'tallgrass']), x, null, z, r() * TAU, r.range(0.7, 1.1));
  });
  // reeds fringe the water
  for (const [line, step] of [[yamuna, 1.7], [stream, 2.0]]) {
    const o = {};
    for (let s = 4; s < line.length - 4; s += step) {
      line.at(s, o);
      for (const side of [1, -1]) {
        if (fbm(s * 0.03, side * 3.1, 2) < -0.04) continue;
        const off = side * (o.w * 0.5 + R.range(0.1, 2.4));
        const x = o.x - o.tz * off, z = o.z + o.tx * off;
        if (Math.abs(z) > halfWidth(x) - 3 || (x < 1990 && Math.abs(z) < 180) || (x < 2000 && z > -345 && z < -255)) continue;
        ctx.add(R() < 0.6 ? 'reed' : 'tallgrass', x, null, z, R() * TAU, R.range(0.55, 1.0));
      }
    }
  }
  // shade trees in the courtyards and gaps between houses
  const lots = planTown();
  const streets = streetList();
  for (let x = TOWN.x0 + 5; x < TOWN.x1 - 4; x += 7) {
    for (let z = TOWN.z0 + 5; z < TOWN.z1 - 4; z += 7) {
      const px = x + R.range(-2.4, 2.4), pz = z + R.range(-2.4, 2.4);
      if (lots.some((q) => Math.abs(q.x - px) < q.w / 2 + 1.5 && Math.abs(q.z - pz) < q.w / 2 + 1.5)) continue;
      if (streets.some((st) => st.line.near(px, pz).d < st.half + 2.4)) continue;
      if (Math.hypot(px - TEMPLE.x, pz - TEMPLE.z) < 23 || Math.hypot(px - SMALL_MOSQUE.x, pz - SMALL_MOSQUE.z) < 25 || Math.hypot(px - SQUARE.x, pz - SQUARE.z) < SQUARE.r) continue;
      if (R() < 0.82) ctx.add(R.pick(['mango', 'broad', 'mango', 'datepalm2', 'tropicbush']), px, null, pz, R() * TAU, R.range(0.55, 1.05));
    }
  }
  // between forecourt and town
  for (let i = 0; i < 90; i++) {
    const x = R.range(1442, 1520), z = (R() < 0.5 ? -1 : 1) * R.range(118, 200);
    if (riverRoad.near(x, z).d < 8) continue;
    ctx.add(R.pick(['mango', 'broad', 'datepalm', 'jungle2']), x, null, z, R() * TAU, R.range(0.7, 1.1));
  }
  // dense belt flanking the garden walls and terrace
  for (let i = 0; i < 900; i++) {
    const x = R.range(1520, 1974), z = (R() < 0.5 ? -1 : 1) * R.range(175, 262);
    if (riverRoad.near(x, z).d < 8) continue;
    ctx.add(R.pick(['mango', 'mango', 'broad', 'datepalm', 'jungle2', 'tropicbush', 'bush']), x, null, z, R() * TAU, R.range(0.6, 1.15));
  }
}

// ---- the old fort in the inner hills -----------------------------------------------
function hillFort(ctx, world) {
  const R = rng(511);
  const cx = 392, cz = -34;
  const stone = S([0.45, 0.22, 0.11], M.SANDSTONE), dark = S([0.3, 0.14, 0.08], M.SANDSTONE);
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU;
    pts.push([cx + Math.cos(a) * (46 + noise2(i * 1.7, 3) * 8), cz + Math.sin(a) * (38 + noise2(i * 2.3, 8) * 7)]);
  }
  for (let i = 0; i < 14; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    if (i === 0) continue; // the breached gate faces the plain
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(len / 3.2);
    const yaw = Math.atan2(-(bz - az), bx - ax);
    for (let k = 0; k < n; k++) {
      const x = lerp(ax, bx, (k + 0.5) / n), z = lerp(az, bz, (k + 0.5) / n);
      const g = ctx.geo(x, z), d = ctx.detail(x, z);
      const y = Math.min(ctx.h(lerp(ax, bx, k / n), lerp(az, bz, k / n)), ctx.h(lerp(ax, bx, (k + 1) / n), lerp(az, bz, (k + 1) / n)));
      const broken = noise2(x * 0.09, z * 0.09) > 0.35;
      const h = broken ? R.range(1.5, 3.6) : 6.2;
      g.style(stone);
      g.at(x, y - 2, z, yaw, () => g.box(0, 0, 0, len / n + 0.1, h + 2, 1.7, 'y'));
      if (!broken) {
        d.style(dark);
        d.at(x, y + h, z, yaw, () => { for (const u of [-0.8, 0.45]) { d.box(u, 0, 0.7, 0.7, 0.7, 0.3); d.sphere(u, 0.7, 0.7, 0.35, 0.28, 0.15, 8, 4, 0, Math.PI / 2); } });
      }
      ctx.block(x, z, len / n / 2, 0.9, yaw, y + h + 1);
      ctx.clear(x, z, len / n / 2 + 0.4, 1.4, yaw);
    }
    // round bastions at the corners
    if (i % 2 === 0) {
      const y = ctx.h(ax, az);
      const g = ctx.geo(ax, az);
      g.style(stone);
      g.cylinder(ax, y - 3, az, 4.6, 3.8, 11, 12, true);
      if (i % 4 === 0) chhatri(g, ax, y + 8, az, 2.4, 3, { style: dark, domeStyle: stone, seg: 18 });
      ctx.cyl(ax, az, 4.6, y + 14);
    }
  }
  const y = ctx.h(cx, cz);
  const g = ctx.geo(cx, cz);
  g.at(cx, y - 1, cz, 0.25, () => {
    for (let i = -2; i <= 2; i++) bay(g, { x0: i * 4.6 - 2.3, x1: i * 4.6 + 2.3, y0: 0, y1: 7.6, z: 4, W: 3.2, base: 1, spring: 4.0, apex: 5.9, depth: 2.2, wall: stone, back: shade(), trim: dark });
    g.style(stone);
    g.box(0, 0, -1.4, 23, 7.6, 6.4, 'yZ');
    for (const u of [-8.5, 0, 8.5]) chhatri(g, u, 7.6, 1.5, u ? 2.0 : 2.8, u ? 2.4 : 3.2, { style: dark, domeStyle: stone, seg: 18 });
  });
  ctx.block(cx, cz, 12, 6, 0.25, y + 14);
  ctx.clear(cx, cz, 13, 7, 0.25);
  for (let i = 0; i < 46; i++) {
    const a = R() * TAU, r = R.range(8, 34);
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    life.animal(ctx, 'monkey', x, null, z, R() * TAU, { act: R.pick([AACT.idle, AACT.graze, AACT.idle, AACT.walk]), scale: R.range(0.7, 1.1) });
  }
  mill(life, ctx, STREET, cx + 6, cz + 16, 10, 8, 14, { tints: SARIS, act: [ACT.idle, ACT.photo] });
  banyan(ctx, cx - 22, cz + 12, 1.0);
  // boulder-strewn scrub country about it
  for (let i = 0; i < 1500; i++) {
    const x = R.range(90, 560), z = R.range(-0.39, 0.39) * x;
    if (Math.hypot(x - cx, z - cz) < 50 || stream.near(x, z).d < 7) continue;
    rock(ctx, x, z, Math.pow(R(), 2.4) * 4.2 + 0.25, tint([0.34, 0.2, 0.12], R.range(0.8, 1.2)), { sink: 0.4 });
  }
  for (let i = 0; i < 2600; i++) {
    const x = R.range(70, 600), z = R.range(-0.39, 0.39) * x;
    if (Math.hypot(x - cx, z - cz) < 44 || stream.near(x, z).d < 6 || mainRoad.near(x, z).d < 8) continue;
    ctx.add(R.pick(['scrub', 'drybush', 'drybush', 'acacia2', 'tallgrass', 'tuft', 'broad']), x, null, z, R() * TAU, R.range(0.55, 1.05));
  }
}

// ---- the buried stepwell ----------------------------------------------------------
function stepwell(ctx, world) {
  const f = cavityFrame(W);
  if (!f) return;
  const { water } = world;
  const R = rng(512);
  const g = ctx.geo(f.px, f.pz), d = ctx.detail(f.px, f.pz);
  const stone = () => S([0.56, 0.36, 0.2], M.SANDSTONE);
  const pale = () => S([0.66, 0.47, 0.28], M.SANDSTONE);
  const cutStone = () => S([0.34, 0.2, 0.11], M.ASHLAR);
  const HW = f.hw, HH = f.hh, D = f.depth;
  const TIER = 4.2, STEP = 1.32;
  const yOf = (k) => -HH + k * TIER;
  const backD = (k) => D - 0.3 - (5 - k) * STEP;
  const sideU = (k) => HW - 0.1 - (5 - k) * STEP;
  const WATER = -HH + 2.3;
  f.run(g, (gg) => {
    roomShell(gg, f, { floor: S([0.12, 0.09, 0.055], M.ROCK), ceil: S([0.09, 0.05, 0.028], M.ROCK), wall: stone(), back: stone() }, { margin: 0.1 });
    for (let k = 0; k < 5; k++) {
      const a = yOf(k), b = yOf(k + 1), u = sideU(k), dk = backD(k), u2 = sideU(k + 1), d2 = backD(k + 1);
      gg.style(stone());
      gg.quad([-u, a, -dk], [u, a, -dk], [u, b, -dk], [-u, b, -dk]);
      gg.quad([-u, a, -0.02], [-u, a, -dk], [-u, b, -dk], [-u, b, -0.02]);
      gg.quad([u, a, -dk], [u, a, -0.02], [u, b, -0.02], [u, b, -dk]);
      // ledge on top of this terrace
      gg.style(pale());
      gg.quad([-u, b, -dk], [u, b, -dk], [u2, b, -d2], [-u2, b, -d2]);
      gg.quad([-u2, b, -0.02], [-u, b, -0.02], [-u, b, -dk], [-u2, b, -d2]);
      gg.quad([u, b, -0.02], [u2, b, -0.02], [u2, b, -d2], [u, b, -dk]);
      // masonry in section: the sliced face of each terrace
      gg.style(cutStone());
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? -HW - 0.1 : u, x1 = s < 0 ? -u : HW + 0.1;
        gg.quad([x0, a, -0.035], [x1, a, -0.035], [x1, b, -0.035], [x0, b, -0.035]);
      }
      // coping courses
      gg.style(pale());
      gg.box(0, b - 0.22, -dk + 0.09, u * 2, 0.24, 0.2, 'zy');
      gg.box(-u + 0.09, b - 0.22, -dk / 2, 0.2, 0.24, dk, 'xy');
      gg.box(u - 0.09, b - 0.22, -dk / 2, 0.2, 0.24, dk, 'Xy');
    }
    // zig-zag flights: pairs of stairs climbing to a shared landing
    const flights = (len, a, place) => {
      const nStep = 15, rise = TIER / nStep, run = 0.27;
      const pair = nStep * run * 2 + 0.7;
      const count = Math.max(1, Math.floor((len - 0.4) / (pair + 0.25)));
      const gap = (len - count * pair) / (count + 1);
      for (let p = 0; p < count; p++) {
        const start = -len / 2 + gap + p * (pair + gap);
        for (let i = 0; i < nStep; i++) {
          const h = (i + 1) * rise;
          for (const x of [start + i * run + run / 2, start + pair - i * run - run / 2]) {
            gg.style(i % 2 ? pale() : stone());
            place(x, a, h, run + 0.004);
          }
        }
        gg.style(pale());
        place(start + pair / 2, a, TIER, 0.72);
      }
    };
    for (let k = 0; k < 5; k++) {
      const a = yOf(k), dk = backD(k), u = sideU(k);
      flights(u * 2 - 1.4, a, (x, y, h, w) => gg.box(x, y, -dk + 0.4, w, h, 0.8, 'zy'));
      for (const s of [-1, 1]) flights(dk - 0.8, a, (x, y, h, w) => gg.box(s * (u - 0.4), y, -dk / 2 - 0.4 + x, 0.8, h, w, 'y'));
    }
    // corbelled stone ribs carrying the roof, and tree roots forcing through it
    for (let u = -HW + 1.2; u < HW; u += 3.05) {
      gg.style(stone());
      gg.box(u, HH - 0.55, -D / 2 - 0.05, 0.46, 0.56, D - 0.15);
      gg.style(pale());
      gg.box(u, HH - 0.74, -D + 1.4, 0.62, 0.2, 1.6);
      gg.box(u, HH - 0.72, -0.7, 0.6, 0.18, 0.9);
    }
    gg.style(pale());
    gg.box(0, HH - 0.42, -0.45, HW * 2, 0.42, 0.4);
    gg.style(S([0.11, 0.07, 0.04], M.BARK));
    for (let i = 0; i < 52; i++) {
      const u = R.range(-HW + 0.3, HW - 0.3), z = -R.range(0.2, 3.2), len = R.range(0.5, 2.6) * (R() < 0.14 ? 2.4 : 1);
      gg.tube([[u, HH + 0.1, z], [u + R.range(-0.28, 0.28), HH - len * 0.55, z + R.range(-0.2, 0.2)], [u + R.range(-0.55, 0.55), HH - len, z + R.range(-0.2, 0.2)]], [0.07, 0.034, 0.008], 4, { caps: false });
    }
    // the colonnaded gallery crowning the back wall
    const top = yOf(5);
    for (let i = -4; i <= 4; i++) {
      bay(gg, { x0: i * 3.05 - 1.525, x1: i * 3.05 + 1.525, y0: top, y1: HH, z: -D + 0.85, W: 2.35, spring: top + 1.9, apex: top + 2.9, depth: 0.7, wall: pale(), back: shade(), spandrel: stone(), trim: pale(), trimR: 0.09, n: 6 });
    }
    gg.style(pale());
    gg.box(0, top + 3.15, -D + 1.1, HW * 2, 0.28, 0.9);
    for (let u = -HW + 0.4; u < HW; u += 0.9) gg.tube([[u, top + 2.75, -D + 0.9], [u, top + 2.95, -D + 1.2], [u, top + 3.15, -D + 1.5]], 0.07, 5);
    for (let u = -HW + 0.5; u < HW - 0.3; u += 0.36) gg.box(u, top, -D + 1.35, 0.1, 0.78, 0.1, 'y');
    gg.box(0, top + 0.78, -D + 1.35, HW * 2 - 0.5, 0.12, 0.18);
    // side pavilion balconies
    for (const s of [-1, 1]) {
      gg.at(s * (HW - 0.2), 0, -4.6, (-s * Math.PI) / 2, () => {
        bay(gg, { x0: -3.2, x1: 3.2, y0: top, y1: HH, z: 0.12, W: 3.0, spring: top + 1.9, apex: top + 2.9, depth: 0.1, wall: pale(), back: shade(), spandrel: stone(), trim: pale() });
        jharokha(gg, 0, top - 3.4, 0.0, stone(), pale());
      });
    }
    // carved niches with small deities along the lowest dry terrace
    for (let i = -2; i <= 2; i++) {
      const x = i * 2.6, z = -backD(1) + 0.02, y = yOf(1) + 1.1;
      bay(gg, { x0: x - 0.6, x1: x + 0.6, y0: y, y1: y + 1.9, z: z + 0.82, W: 0.8, base: y + 0.2, spring: y + 1.05, apex: y + 1.55, depth: 0.5, wall: pale(), back: shade(), trim: pale(), n: 4 });
      gg.style(S([0.6, 0.14, 0.03], M.PAINT, 0.6, 0.05));
      gg.sphere(x, y + 0.55, z + 0.55, 0.16, 0.24, 0.1, 8, 6);
      gg.sphere(x, y + 0.9, z + 0.55, 0.1, 0.11, 0.08, 8, 6);
    }
  });
  // green water filling the bottom of the well
  const uw = sideU(0), dw = backD(0);
  const level = f.y + WATER;
  const corner = (u, dd) => { const p = f.pt(u, 0, dd); return [p[0], p[2]]; };
  water.pond(W, 'green', [corner(-uw, 0.03), corner(uw, 0.03), corner(uw, dw), corner(-uw, dw)], level);
  const run = [];
  for (let i = 0; i <= 24; i++) {
    const u = -uw + (i / 24) * uw * 2;
    const p = f.pt(u, 0, 0);
    run.push({ s: i * (uw / 12), x: p[0], z: p[2], nx: f.nx, nz: f.nz, level, bed: f.y - HH + 0.3, kind: 'green' });
  }
  water.section(W, run, null);
  // fish, a turtle, floating blossoms and offerings
  for (let i = 0; i < 60; i++) {
    const u0 = R.range(-uw + 0.8, uw - 0.8), v0 = R.range(-HH + 0.35, WATER - 0.35), d0 = R.range(0.25, dw - 0.6);
    const sp = R.range(0.25, 0.8), ph = R() * TAU, amp = R.range(0.5, 1.8);
    const turtle = i === 7;
    life.custom(ctx, 'f', turtle ? 'turtle' : R() < 0.3 ? 'koi' : 'fish', (t, o) => {
      const a = t * sp * 0.6 + ph;
      const u = clamp(u0 + Math.sin(a) * amp, -uw + 0.4, uw - 0.4);
      const p = f.pt(u, v0 + Math.sin(a * 1.7) * 0.12, d0);
      o.x = p[0]; o.y = p[1]; o.z = p[2];
      o.yaw = Math.cos(a) >= 0 ? heading(Math.cos(f.yaw), -Math.sin(f.yaw)) : heading(-Math.cos(f.yaw), Math.sin(f.yaw));
    }, { scale: turtle ? 0.55 : R.range(0.9, 1.7), tint: turtle ? [1, 1, 1] : R.pick([[1.2, 0.5, 0.1], [0.5, 0.6, 0.45], [0.9, 0.85, 0.7]]) });
  }
  const m = ctx.micro(f.px, f.pz);
  for (let i = 0; i < 90; i++) {
    const p = f.pt(R.range(-uw + 0.4, uw - 0.4), WATER + 0.03, R.range(0.3, dw - 0.3));
    marigold(m, p[0], p[1], p[2], R());
  }
  // lamps, water carriers on the stairs and pigeons on the ledges
  const lamp = (u, v, dd, col, r, k) => chamberLamp(ctx, f, u, v, dd, col, r, k);
  lamp(0, 7.4, 3.0, [2.0, 1.25, 0.6], 24, 1.7);
  lamp(-8, 2.0, 2.2, [1.7, 0.95, 0.45], 17, 1.3);
  lamp(8, 2.0, 2.2, [1.7, 0.95, 0.45], 17, 1.3);
  lamp(0, -7.0, 2.0, [0.7, 1.2, 0.8], 14, 1.1);
  lamp(-4, -3.0, 5.0, [1.8, 0.8, 0.25], 10, 1.0);
  lamp(5, -3.0, 5.0, [1.8, 0.8, 0.25], 10, 1.0);
  const local = (u, v, dd) => f.pt(u, v, dd);
  for (let k = 0; k < 5; k++) {
    const y = yOf(k + 1);
    const dd = backD(k) + 0.24;
    for (let i = 0; i < (k === 0 ? 4 : 3); i++) {
      const u = R.range(-sideU(k) + 0.6, sideU(k) - 0.6);
      const p = local(u, y + 0.02, dd);
      life.person(ctx, 'sari', p[0], p[1], p[2], heading(Math.sin(f.yaw), Math.cos(f.yaw)) + R.range(-1.4, 1.4), { act: R.pick([ACT.carry, ACT.idle, ACT.work, ACT.carry]), tint: SARIS[(k * 3 + i) % SARIS.length] });
      if (R() < 0.6) {
        const q = local(u + 0.5, y, dd);
        m.style(S([0.8, 0.52, 0.16], M.GOLD, 0.34, 0.06));
        m.lathe(q[0], q[1], q[2], [[0.11, 0], [0.2, 0.15], [0.09, 0.29], [0.12, 0.35]], 10);
      }
    }
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1;
      const p = local(s * (sideU(k) + 0.6), y + 0.02, R.range(0.6, backD(k)));
      life.bird(ctx, 'pigeon', p[0], p[1], p[2], R() * TAU, { act: BACT.perch });
    }
  }
  for (let i = 0; i < 4; i++) {
    const p = local(-6 + i * 4, yOf(5) + 0.02, D - 1.9);
    life.person(ctx, i % 2 ? 'sari' : 'photog', p[0], p[1], p[2], heading(Math.sin(f.yaw), Math.cos(f.yaw)), { act: i % 2 ? ACT.idle : ACT.photo, tint: SARIS[i] });
  }
  // above ground: the forgotten pavilion that marks it
  const [px, , pz] = f.pt(0, 0, 9);
  const y = ctx.h(px, pz);
  const sg = ctx.geo(px, pz);
  sg.at(px, y - 0.3, pz, f.yaw, () => {
    sg.style(stone());
    sg.box(0, 0, 0, 15, 0.9, 9, 'y');
    for (const u of [-5.4, 0, 5.4]) chhatri(sg, u, 0.9, 0, u ? 1.7 : 2.3, u ? 2.6 : 3.4, { style: pale(), domeStyle: stone(), seg: 18, plinth: false });
    for (let u = -7.2; u <= 7.3; u += 0.6) sg.box(u, 0.9, 4.2, 0.14, 0.8, 0.14, 'y');
    sg.box(0, 1.7, 4.2, 14.8, 0.12, 0.24);
  });
  ctx.block(px, pz, 7.5, 4.5, f.yaw, y + 7);
  ctx.clear(px, pz, 8, 5, f.yaw);
  banyan(ctx, px - 17, pz - 14, 0.8);
  mill(life, ctx, STREET, px + 10, pz - 8, 6, 4, 12, { tints: SARIS });
}

export function india(ctx, world) {
  life = world.life;
  river(ctx, world);
  tajComplex(ctx, world);
  const roofs = town(ctx, world);
  bazaar(ctx, world);
  temple(ctx, world);
  smallMosque(ctx);
  townSquare(ctx, world);
  traffic(ctx, world, roofs);
  kites(ctx, roofs);
  ghats(ctx, world);
  countryside(ctx, world);
  hillFort(ctx, world);
  vegetation(ctx);
  stepwell(ctx, world);
  // golden dust hanging over the market
  for (const [x, z] of [[1262, 40], [1262, -90], [1385, 4]]) world.fx.add(W, 'motes', x, 6.5, z, { radius: 14, scale: 1.1 });
}
