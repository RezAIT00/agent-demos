// WP-D1b sites.js - deterministic site / flight-line finder on top of WP-B's pure terrain function. PURE (no three): runs under plain Node.
//   findSite(desc, spec, T?) -> { latDeg, lonDeg, altitude, groundHeight, biome, biomeId, kind, score, relief, dir:[x,y,z], flight:{ start, end, headingDeg, lengthKm, reliefM, crossings }, note? }
//   spec: { kind: 'coast'|'forest'|'jungle'|'mountains'|'desert'|'snow'|'canyon'|'plains'|'lowland-near-ocean', seed?: int (0 = best spot, 1..9 = other good spots), flightKm?: 20..60, samples? }
// Conventions (same as F/integrator): planet-local frame, +Y north; lat = asin(y); lon = atan2(x, z) (lon 0 = +Z, +90deg = +X = east).  `altitude` = height of the visible surface (max(terrain, sea)) above desc.radius.
import { createTerrainFn } from './planet/terrain-fn.js';
import { Rng, hash32 } from '../core/rng.js';

export const SITE_KINDS = ['coast', 'forest', 'jungle', 'mountains', 'desert', 'snow', 'canyon', 'plains', 'lowland-near-ocean', 'clearing'];
const D = 180 / Math.PI;
const BIOME_NAMES = ['deep_ocean', 'shallows', 'beach', 'grassland', 'forest', 'taiga', 'jungle', 'savanna', 'desert', 'rock', 'tundra', 'snow', 'ice', 'volcanic', 'lava', 'crystal', 'toxic', 'fungal', 'regolith', 'mesa', 'salt_flat', 'swamp'];
const SETS = {
  forest: new Set([4, 5]), jungle: new Set([6, 21]), desert: new Set([8, 19, 20]), snow: new Set([11, 12]), plains: new Set([3, 7, 10, 8, 18, 20]), veg: new Set([3, 4, 5, 6, 7, 21]),
};

export function dirFromLatLon(latRad, lonRad, out = [0, 0, 0]) { const c = Math.cos(latRad); out[0] = c * Math.sin(lonRad); out[1] = Math.sin(latRad); out[2] = c * Math.cos(lonRad); return out; }
export function latLonDeg(x, y, z) { return { latDeg: Math.asin(Math.max(-1, Math.min(1, y))) * D, lonDeg: Math.atan2(x, z) * D }; }

export function findSite(desc, spec = {}, T = null) {
  T = T || createTerrainFn(desc);
  const kind = SITE_KINDS.includes(spec.kind) ? spec.kind : 'coast', seed = (spec.seed | 0) >>> 0;
  const R = desc.radius, sea = desc.terrain && desc.terrain.seaLevel != null ? desc.terrain.seaLevel : null, seaH = sea == null ? -1e12 : sea;
  const H = (x, y, z) => T.height(x, y, z);
  const Bid = (x, y, z, h) => { const b = T.biome(x, y, z, h); return b ? b.id : -1; };
  const rng = new Rng(hash32(desc.seed, 'site', kind));
  const N = spec.samples || 1500, GA = Math.PI * (3 - Math.sqrt(5)), off = rng.range(0, 6.2832);
  const tan = (n, out) => { // east / north basis at unit direction n:  east = (nz,0,-nx)/|.|,  north = n x east   (n=(0,0,1): east=(1,0,0), north=(0,1,0))
    const e = [n[2], 0, -n[0]]; const l = Math.hypot(e[0], e[2]); if (l < 1e-6) { e[0] = 1; e[2] = 0; } else { e[0] /= l; e[2] /= l; }
    out.e = e; out.n = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
    return out;
  };
  const pt = (n, b, rho, a) => { // point at angular offset rho (rad) along azimuth a (0=north, clockwise)
    const c = Math.cos(a), s = Math.sin(a), x = n[0] + (b.n[0] * c + b.e[0] * s) * rho, y = n[1] + (b.n[1] * c + b.e[1] * s) * rho, z = n[2] + (b.n[2] * c + b.e[2] * s) * rho, l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  };
  const ring = (n, b, rhoM, k = 8, a0 = 0) => { const out = []; for (let i = 0; i < k; i++) out.push(pt(n, b, rhoM / R, a0 + (i / k) * 6.2832)); return out; };

  // ---- stage 1: centre samples
  const cand = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, rr = Math.sqrt(1 - y * y), th = i * GA + off, n = [Math.cos(th) * rr, y, Math.sin(th) * rr];
    if (Math.abs(y) > 0.93 && kind !== 'snow') continue; // keep off the poles unless asked
    const h = H(n[0], n[1], n[2]), land = h > seaH + 3, bid = Bid(n[0], n[1], n[2], h);
    let s1 = 0;
    switch (kind) {
      case 'coast': s1 = land ? 1 + (SETS.veg.has(bid) ? 1 : 0) + (bid === 2 ? 1 : 0) - (bid === 11 || bid === 12 ? 1.5 : 0) : -9; if (land && h - seaH > 220) s1 -= 2; break;
      case 'forest': s1 = SETS.forest.has(bid) ? 3 : (land && bid === 3 ? 0.5 : -9); break;
      case 'jungle': s1 = SETS.jungle.has(bid) ? 3 : -9; break;
      case 'desert': s1 = SETS.desert.has(bid) ? 3 : (land && bid === 7 ? 0.5 : -9); break;
      case 'snow': s1 = SETS.snow.has(bid) ? 3 : (land && bid === 10 ? 0.3 : -9); break;
      case 'mountains': s1 = land && h > seaH + 250 ? 1 + Math.min(2, (h - seaH) / 2500) : -9; break;
      case 'canyon': s1 = land ? 0.5 + (bid === 19 || bid === 8 || bid === 9 ? 0.5 : 0) : -9; break;
      case 'plains': s1 = land && h - seaH < 600 && SETS.plains.has(bid) ? 2 : (land ? -1 : -9); break;
      case 'clearing': s1 = land && h - seaH < 3500 && Math.abs(y) < 0.8 ? (SETS.plains.has(bid) && bid !== 8 ? 2 : (bid === 2 ? 2 : (bid === 4 || bid === 5 || bid === 6 ? 0.4 : -9))) : -9; break; // open ground (grass/savanna/tundra/beach) preferred; forest allowed (flat + a mountain backdrop decide)
      case 'lowland-near-ocean': s1 = land && h - seaH < 60 ? 1 + (SETS.veg.has(bid) ? 1 : 0) : -9; break;
    }
    if (s1 > -5) cand.push({ n, h, bid, s1, i });
  }
  if (!cand.length) { // this planet has no such terrain (e.g. 'desert' on a garden world): answer with the best 'plains' spot and say so
    if (!spec._fallback && kind !== 'plains') { const r = findSite(desc, { ...spec, kind: 'plains', _fallback: true }, T); r.kind = kind; r.note = `no '${kind}' terrain on this planet; returning the best plains spot`; return r; }
    const n = [0, 0, 1], h = H(0, 0, 1); cand.push({ n, h, bid: Bid(0, 0, 1, h), s1: -5, i: -1 });
  }
  cand.sort((a, b) => b.s1 - a.s1 || a.i - b.i);

  // ---- stage 2: neighbourhood analysis on the best few
  const top = cand.slice(0, 90), res = [];
  for (const c of top) {
    const b = tan(c.n, {}), h0 = c.h, g0 = Math.max(h0, seaH);
    let score = c.s1, relief = 0, water2 = 0, cnt2 = 0, bioSame = 0, bioN = 0, rMax = 0, rAvg = 0, rn = 0, flat = 0, farWater = 0;
    const near2 = [...ring(c.n, b, 1200), ...ring(c.n, b, 2200, 8, 0.4)];
    for (const q of near2) { const h = H(q[0], q[1], q[2]); cnt2++; if (h <= seaH) water2++; }
    const far = [...ring(c.n, b, 3000), ...ring(c.n, b, 8000, 8, 0.2), ...ring(c.n, b, 15000, 8, 0.1)];
    for (const q of far) { const h = H(q[0], q[1], q[2]), g = Math.max(h, seaH); rMax = Math.max(rMax, g - g0); rAvg += g; rn++; flat = Math.max(flat, Math.abs(g - g0)); if (h <= seaH) farWater++; const bq = Bid(q[0], q[1], q[2], h); bioN++; if (bq === c.bid) bioSame++; }
    rAvg /= rn; relief = rMax;
    switch (kind) {
      case 'coast': { const w = water2 / cnt2; score += w > 0 && w < 0.85 ? 3 + 2 * Math.min(w, 1 - w) * 2 : -3; score += Math.min(1.5, relief / 600); break; }
      case 'forest': case 'jungle': case 'desert': case 'snow': score += 2 * (bioSame / bioN) + Math.min(1.5, relief / 800) + (kind === 'snow' ? Math.min(2, relief / 600) : 0); break;
      case 'mountains': score += Math.min(6, relief / 600) + (c.h - seaH > 1200 ? 1 : 0); break;
      case 'canyon': { const depth = rAvg - g0, spread = flat; score += Math.min(5, Math.max(0, depth) / 250) + Math.min(2, spread / 700); break; }
      case 'plains': score += 3 - Math.min(3, flat / 25) + 1.5 * (bioSame / bioN); break;
      case 'clearing': { // flat at 60/150/400 m, a striking ridge 8-25 km away (backdrop), looking toward it
        let fl = 0; for (const rho of [60, 150, 400]) for (const q of ring(c.n, b, rho, 6, 0.3)) fl = Math.max(fl, Math.abs(H(q[0], q[1], q[2]) - h0) / (rho / 150));
        let ba = -1, bd = null; for (const rho of [8000, 14000, 22000]) for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832, q = pt(c.n, b, rho / R, a), g = Math.max(H(q[0], q[1], q[2]), seaH), ang = Math.atan2(g - g0 - 2, rho); if (ang > ba) { ba = ang; bd = a; } }
        score += 3 - Math.min(3, fl / 4) + Math.min(4, Math.max(0, ba) / 0.045) + 1 * (bioSame / bioN); c.az = bd; break;
      }
      case 'lowland-near-ocean': score += (farWater > 0 && farWater < 14 ? 3 : -2) + 1.5 * (bioSame / bioN) + (flat < 120 ? 1 : 0); break;
    }
    res.push({ c, score, relief, g0 });
  }
  res.sort((a, b) => b.score - a.score);
  // greedy angular separation (>= 7 deg) so seeds give genuinely different spots
  const picks = [];
  for (const r of res) { if (picks.every((p) => p.c.n[0] * r.c.n[0] + p.c.n[1] * r.c.n[1] + p.c.n[2] * r.c.n[2] < Math.cos(7 / D))) picks.push(r); if (picks.length >= 10) break; }
  const sel = picks[seed % Math.max(1, picks.length)] || res[0];
  const n = sel.c.n, b = tan(n, {}), ll = latLonDeg(n[0], n[1], n[2]);

  // ---- flight line: 24 headings, length 20..60 km, scored on relief, coastline crossings, biome variety, little open water
  const L = Math.min(60000, Math.max(20000, (spec.flightKm || 40) * 1000)), steps = 28;
  let best = null;
  for (let k = 0; k < 24; k++) {
    if (kind === 'clearing' && sel.c.az != null && k > 0) break; // landing spot: the 'flight' line simply points at the backdrop
    const az = kind === 'clearing' && sel.c.az != null ? sel.c.az : (k / 24) * 6.2832; let mn = 1e12, mx = -1e12, cross = 0, prevLand = null, water = 0; const biomes = new Set();
    for (let s = 0; s <= steps; s++) {
      const d = (s / steps) * (L / R), cs = Math.cos(d), sn = Math.sin(d), dx = Math.cos(az), dy = Math.sin(az);
      const x = cs * n[0] + sn * (b.n[0] * dx + b.e[0] * dy), y = cs * n[1] + sn * (b.n[1] * dx + b.e[1] * dy), z = cs * n[2] + sn * (b.n[2] * dx + b.e[2] * dy);
      const h = H(x, y, z), g = Math.max(h, seaH), land = h > seaH; mn = Math.min(mn, g); mx = Math.max(mx, g); if (!land) water++; if (prevLand != null && prevLand !== land) cross++; prevLand = land; biomes.add(Bid(x, y, z, h));
    }
    const sc = Math.min(4, (mx - mn) / 500) + Math.min(3, cross) * 1.2 + Math.min(3, biomes.size) * 0.4 - (water / (steps + 1) > 0.6 ? 2.5 : 0);
    if (!best || sc > best.sc) best = { sc, az, relief: mx - mn, cross };
  }
  const endD = L / R, ca = Math.cos(endD), sa = Math.sin(endD), dx = Math.cos(best.az), dy = Math.sin(best.az);
  const en = [ca * n[0] + sa * (b.n[0] * dx + b.e[0] * dy), ca * n[1] + sa * (b.n[1] * dx + b.e[1] * dy), ca * n[2] + sa * (b.n[2] * dx + b.e[2] * dy)];
  const he = H(en[0], en[1], en[2]), ell = latLonDeg(en[0], en[1], en[2]);
  const out = {
    latDeg: +ll.latDeg.toFixed(4), lonDeg: +ll.lonDeg.toFixed(4), altitude: Math.round(sel.g0), groundHeight: Math.round(sel.c.h),
    biome: BIOME_NAMES[sel.c.bid] || String(sel.c.bid), biomeId: sel.c.bid, kind, seed, score: +sel.score.toFixed(2), relief: Math.round(sel.relief), dir: n.map((v) => +v.toFixed(6)),
    flight: {
      start: { latDeg: +ll.latDeg.toFixed(4), lonDeg: +ll.lonDeg.toFixed(4), altitude: Math.round(sel.g0) }, end: { latDeg: +ell.latDeg.toFixed(4), lonDeg: +ell.lonDeg.toFixed(4), altitude: Math.round(Math.max(he, seaH)) },
      headingDeg: +((best.az * D + 360) % 360).toFixed(1), lengthKm: +(L / 1000).toFixed(1), reliefM: Math.round(best.relief), crossings: best.cross,
    },
  };
  if (sel.score < 2) out.note = `weak match for '${kind}' on this planet (score ${out.score})`;
  return out;
}

/** A site from EXPLICIT coordinates (same shape as findSite's result, so world.sitePose() accepts it): lat/lon in degrees, heading clockwise from north, flight length in km. */
export function siteAt(desc, latDeg, lonDeg, headingDeg = 0, lengthKm = 40, T = null) {
  T = T || createTerrainFn(desc);
  const R = desc.radius, sea = desc.terrain && desc.terrain.seaLevel != null ? desc.terrain.seaLevel : null, seaH = sea == null ? -1e12 : sea;
  const n = dirFromLatLon(latDeg / D, lonDeg / D), e = [n[2], 0, -n[0]], l = Math.hypot(e[0], e[2]); if (l < 1e-6) { e[0] = 1; e[2] = 0; } else { e[0] /= l; e[2] /= l; }
  const no = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
  const az = headingDeg / D, d = Math.min(60, Math.max(1, lengthKm)) * 1000 / R, c = Math.cos(d), s = Math.sin(d), dx = Math.cos(az), dy = Math.sin(az);
  const en = [c * n[0] + s * (no[0] * dx + e[0] * dy), c * n[1] + s * (no[1] * dx + e[1] * dy), c * n[2] + s * (no[2] * dx + e[2] * dy)];
  const h = T.height(n[0], n[1], n[2]), he = T.height(en[0], en[1], en[2]), b = T.biome(n[0], n[1], n[2], h), ell = latLonDeg(en[0], en[1], en[2]);
  const g0 = Math.max(h, seaH), id = b ? b.id : -1;
  return {
    latDeg, lonDeg, altitude: Math.round(g0), groundHeight: Math.round(h), biome: BIOME_NAMES[id] || String(id), biomeId: id, kind: 'explicit', seed: 0, score: 0, relief: 0, dir: n.map((v) => +v.toFixed(6)),
    flight: { start: { latDeg, lonDeg, altitude: Math.round(g0) }, end: { latDeg: +ell.latDeg.toFixed(4), lonDeg: +ell.lonDeg.toFixed(4), altitude: Math.round(Math.max(he, seaH)) }, headingDeg: +((headingDeg + 360) % 360).toFixed(1), lengthKm, reliefM: 0, crossings: 0 },
  };
}
