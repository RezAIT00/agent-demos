// Numeric checks of the calibre.  Usage: node checks/run-checks.mjs [names...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import * as K from '../src/kinematics.js';
import * as E from '../src/escapement.js';
import * as L from '../src/layout.js';
import * as TL from '../src/timeline.js';
import { buildMovement } from '../src/movement.js';
import { gearSet } from '../src/gearset.js';
import { penetration, xform, xformAbout, circleLoop, ccw, pointInRegion, loopDist, densify, bbox } from '../src/poly.js';
import { hairspringRest, hairspringDeform, HS } from '../src/parts_tourbillon.js';
import { DEG, TAU2, PI } from '../src/math.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const want = process.argv.slice(2);
const run = (n) => !want.length || want.includes(n);
const out = {};
const outFile = path.join(here, 'results.json');
if (want.length && fs.existsSync(outFile)) Object.assign(out, JSON.parse(fs.readFileSync(outFile, 'utf8')));
const log = (...a) => console.log(...a);
const f = (v, d = 4) => +v.toFixed(d);

const reg = buildMovement();
const G = gearSet();
const P = K.phases();

// ---------------------------------------------------------------- 1. gears
function localMesh(loop, ang, c, pitchPt, reach) {
  // keep only the part of the outline near the mesh point, closed through c
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const w = loop.map(([x, y]) => [c[0] + cs * x - sn * y, c[1] + sn * x + cs * y]);
  const keep = w.map((p) => Math.hypot(p[0] - pitchPt[0], p[1] - pitchPt[1]) < reach);
  // small outlines are used whole; big wheels keep the run nearest the mesh
  if (w.length < 1200) return w;
  let near = 0, best = 1e9;
  for (let i = 0; i < w.length; i++) { const d = Math.hypot(w[i][0] - pitchPt[0], w[i][1] - pitchPt[1]); if (d < best) { best = d; near = i; } }
  if (!keep[near]) return w;
  let start = near, guard = 0;
  while (keep[(start + w.length - 1) % w.length] && guard++ < w.length) start = (start + w.length - 1) % w.length;
  if (guard >= w.length) return w;
  const arc = [];
  for (let k = 0; k < w.length && keep[(start + k) % w.length]; k++) arc.push(w[(start + k) % w.length]);
  const toC = (p, s) => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s];
  return [...arc, toC(arc[arc.length - 1], 0.55), toC(arc[0], 0.55)];
}
if (run('gears')) {
  const at = (total) => K.trainAngles(total);
  const pairs = [
    ['barrel drum 96 / centre pinion 12', 'barrel', 'centrePinion', L.BARREL, L.CENTRE, 96, 12, L.M1, (s) => [s.barrel, s.centre], 'centre'],
    ['centre wheel 80 / third pinion 10', 'centreWheel', 'thirdPinion', L.CENTRE, L.THIRD, 80, 10, L.M2, (s) => [s.centre, s.third], 'third'],
    ['third wheel 75 / tourbillon pinion 10', 'thirdWheel', 'cagePinion', L.THIRD, L.TOURB, 75, 10, L.M3, (s) => [s.third, s.cage], 'cage'],
    ['fixed wheel 72 / escape pinion 6 (cage frame)', 'fixedWheel', 'escapePinion', [0, 0], L.ESC_AX, 72, 6, L.M4, (s) => [-s.cage, s.esc + P.escPinionOffset], 'cage'],
    ['cannon pinion 12 / minute wheel 36', 'cannon', 'minuteWheel', L.CENTRE, L.MINW, 12, 36, L.MW_A, (s) => [s.cannon, s.minute], 'cannon'],
    ['minute pinion 10 / hour wheel 40', 'minutePinion', 'hourWheel', L.MINW, L.CENTRE, 10, 40, L.MW_B, (s) => [s.minute, s.hour], 'minute'],
    ['minute wheel 36 / setting wheel 24', 'minuteWheel', 'setw1', L.MINW, L.SETW1, 36, 24, L.MW_A, (s) => [s.minute, s.setw1], 'minute'],
    ['setting wheel 24 / intermediate 24', 'setw1', 'setw2', L.SETW1, L.SETW2, 24, 24, L.MW_A, (s) => [s.setw1, s.setw2], 'setw1'],
  ];
  const results = [];
  const t0 = 0;
  const angleRate = (fn, i) => { const a = fn(at(0))[i], b = fn(at(0.01))[i]; return (b - a) / 0.01; };
  for (const [name, g1, g2, c1, c2, z1, z2, m, fn] of pairs) {
    const d = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
    const dTheory = m * (z1 + z2) / 2;
    const r1 = angleRate(fn, 0), r2 = angleRate(fn, 1);
    const ratio = Math.abs(r2 / r1);
    // total advance needed to sweep two tooth pitches of the first wheel
    const span = (2 * TAU2 / z1) / Math.abs(r1);
    const t = (m * z1 / 2 + 0.5 * m) / d;
    const pp = [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t];
    let worst = 0, n = 0, worstAt = 0, minGap = 1e9;
    const sample = (total) => {
      const [a1, a2] = fn(at(total));
      const A = localMesh(G[g1], a1, c1, pp, 5.5 * m + 0.2), B = localMesh(G[g2], a2, c2, pp, 5.5 * m + 0.2);
      const p = penetration([A], [B], Math.max(0.004, m * 0.06));
      n++;
      if (p > worst) { worst = p; worstAt = total; }
    };
    for (let i = 0; i < 600; i++) sample(t0 + span * i / 600);
    for (let i = 0; i < 120; i++) sample(K.escState(38 + 22 * i / 119).total);
    // negative control: the same test with the driven wheel half a pitch out must fail
    let control = 0;
    for (let i = 0; i < 12; i++) {
      const [a1, a2] = fn(at(t0 + span * i / 12));
      control = Math.max(control, penetration([localMesh(G[g1], a1, c1, pp, 5.5 * m + 0.2)], [localMesh(G[g2], a2 + PI / z2, c2, pp, 5.5 * m + 0.2)], Math.max(0.004, m * 0.06)));
    }
    const workingDepth = (Math.max(...G[g1].map((p) => Math.hypot(...p))) + Math.max(...G[g2].map((p) => Math.hypot(...p)))) - d;
    results.push({ pair: name, module: f(m, 5), ratio: f(ratio, 6), ratioTheory: f(z1 / z2, 6), centre: f(d, 5), centreTheory: f(dTheory, 5), tipOverlap_mm: f(workingDepth, 4), samples: n, worstPenetration_mm: f(worst, 5), controlHalfPitchOut_mm: f(control, 4) });
    log('   control (half pitch out) pen', f(control, 4), ' tooth engagement depth', f(workingDepth, 4));
    log(name.padEnd(48), 'ratio', f(ratio, 4), '/', f(z1 / z2, 4), ' centre', f(d, 4), '/', f(dTheory, 4), ' samples', n, ' worst pen', f(worst, 4));
  }
  // winding train over the real winding motion
  for (const [name, g1, g2, c1, c2, z1, z2, k1, k2] of [
    ['ratchet wheel 45 / intermediate 28', 'ratchet', 'intw', L.BARREL, L.INTW, L.Z_RATCHET, L.Z_INTW, 'ratchet', 'intw'],
    ['intermediate 28 / crown wheel 36', 'intw', 'crown', L.INTW, L.CROWNW, L.Z_INTW, L.Z_CROWNW, 'intw', 'crown'],
  ]) {
    const m = L.M_RAT;
    const d = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
    const pp = [c1[0] + (c2[0] - c1[0]) * (m * z1 / 2 + 0.5 * m) / d, c1[1] + (c2[1] - c1[1]) * (m * z1 / 2 + 0.5 * m) / d];
    let worst = 0, n = 0;
    for (let i = 0; i < 700; i++) {
      const R = i < 500 ? K.ratchetAngle(16.0 + 2.0 * i / 499) : P.ratchet + (i - 500) / 200 * 2 * TAU2 / L.Z_RATCHET;
      const W = { ratchet: R, ...K.windingAngles(R) };
      const p = penetration([localMesh(G[g1], W[k1], c1, pp, 5.5 * m + 0.2)], [localMesh(G[g2], W[k2], c2, pp, 5.5 * m + 0.2)], 0.01);
      worst = Math.max(worst, p); n++;
    }
    results.push({ pair: name, module: f(m, 5), ratio: f(z1 / z2, 6), ratioTheory: f(z1 / z2, 6), centre: f(d, 5), centreTheory: f(m * (z1 + z2) / 2, 5), samples: n, worstPenetration_mm: f(worst, 5) });
    log(name.padEnd(48), 'centre', f(d, 4), '/', f(m * (z1 + z2) / 2, 4), ' samples', n, ' worst pen', f(worst, 4));
  }
  {
    const c1 = L.BARREL;
    // click against ratchet
    const cl = (await import('../src/parts_plate.js')).clickOutline()[0];
    const { CLICK_PIV } = await import('../src/parts_plate.js');
    let w2 = 0, n2 = 0;
    for (let i = 0; i < 800; i++) {
      const t = 15.0 + 3.5 * i / 799;
      const s = K.state(t);
      const A = xform(cl, s.click, CLICK_PIV[0], CLICK_PIV[1]);
      const B = localMesh(G.ratchet, s.ratchet, c1, [A[0][0], A[0][1]], 2.4);
      w2 = Math.max(w2, penetration([A], [B], 0.008)); n2++;
    }
    results.push({ pair: 'click / ratchet wheel', samples: n2, worstPenetration_mm: f(w2, 5), liftRange_deg: f((Math.max(...P.liftTable) - Math.min(...P.liftTable)) / DEG, 2) });
    log('click / ratchet'.padEnd(48), 'samples', n2, ' worst pen', f(w2, 4));
  }
  // motion works overall ratio
  const A0 = K.trainAngles(0), A1 = K.trainAngles(400);
  const mh = (A1.cannon - A0.cannon) / (A1.hour - A0.hour);
  const cageRate = (A1.cage - A0.cage) / 400 * 72; // total advances 72 deg/s
  results.push({ motionWorksRatio: f(mh, 9), cage_deg_per_s: f(cageRate, 6), centre_s_per_rev: f(360 * DEG / Math.abs((A1.centre - A0.centre) / 400 * 72 * DEG), 3) });
  log('minute:hour =', f(mh, 9), ' cage deg/s of tau', f(cageRate, 6), ' centre wheel s/rev', results.at(-1).centre_s_per_rev);
  out.gears = results;
}

// ---------------------------------------------------------------- 2. escapement
if (run('escapement')) {
  const fork = E.forkRegions();
  const stones = ['entry', 'exit'];
  const guard = E.guardPinLoop();
  const saf = E.safetyRollerLoop();
  const bank = E.bankingPins().map(([x, y]) => circleLoop(x, y, E.BANK_PIN_R, 48));
  const worst = { 'escape teeth / entry stone': 0, 'escape teeth / exit stone': 0, 'escape teeth / fork frame': 0, 'impulse pin / fork notch and horns': 0, 'guard dart / safety roller': 0, 'fork / banking pins': 0 };
  let n = 0;
  const teethNear = (adv) => {
    const list = [];
    for (let i = 0; i < 15; i++) {
      const a = ((i * E.PITCH - adv) % TAU2 + TAU2) % TAU2;
      if (a > 115 * DEG && a < 240 * DEG) list.push(E.toothAt(i, adv));
    }
    return list;
  };
  const test = (total, theta, phi) => {
    n++;
    const adv = -E.escapeRotation(total);
    const teeth = teethNear(adv);
    const fr = fork.map((r) => r.map((l) => xformAbout(l, phi, L.PAL_AX)));
    const up = (k, v) => { if (v > worst[k]) worst[k] = v; };
    for (const which of stones) {
      const s = E.stoneAt(which, phi);
      for (const t of teeth) up(`escape teeth / ${which} stone`, penetration([ccw(t)], [s], 0.006));
    }
    for (const t of teeth) for (const r of fr) up('escape teeth / fork frame', penetration([ccw(t)], r, 0.01));
    const pin = E.pinLoop(theta);
    for (const r of fr) up('impulse pin / fork notch and horns', penetration([ccw(pin)], r, 0.006));
    const g = xformAbout(guard, phi, L.PAL_AX);
    up('guard dart / safety roller', penetration([g], [ccw(xform(saf, theta))], 0.006));
    for (const b of bank) for (const r of fr) up('fork / banking pins', penetration([b], r, 0.006));
  };
  // full oscillations: amplitude 90 deg (first beats) and 270 deg, plus the slow-motion beat
  const beats = [0, 1, 2, 3, 6, 11, 12, 13, 36, 37, 38, 39];
  for (const k of beats) {
    const tc = k / 6;
    for (let i = 0; i < 70; i++) { const tb = tc - 1 / 12 + (i + 0.5) / 420; const s = E.escapementAt(tb); test(s.total, s.theta, s.phi); }
    const b = E.simulateBeat(k);
    for (let i = 0; i <= 90; i++) { const tb = tc + b.start + (b.end - b.start) * i / 90; const s = E.escapementAt(tb); test(s.total, s.theta, s.phi); }
  }
  // the nudge
  for (let i = 0; i < 80; i++) { const s = K.escState(39.4 + 0.5167 * i / 79); test(s.total, s.theta, s.phi); }
  const beatInfo = [0, 1, 12, 13, 37].map((k) => { const b = E.simulateBeat(k); return { beat: k, amplitude_deg: f(b.A / DEG, 1), unlock_ms: f(b.tUnlock * 1000, 3), impulse_ms: f(b.tImpulse * 1000, 3), drop_ms: f(b.tDrop * 1000, 3), bank_ms: f(b.tBank * 1000, 3), advance_deg: f(b.total / DEG, 4) }; });
  const T = E.tables();
  // negative control: wheel advanced 3 degrees beyond its locked position must overlap
  let control = 0;
  {
    const s = E.escapementAt(1 / 12);
    const adv = -E.escapeRotation(s.total) + 3 * DEG;
    for (const which of stones) for (const t of teethNear(adv)) control = Math.max(control, penetration([ccw(t)], [E.stoneAt(which, s.phi)], 0.006));
  }
  log('   control (wheel forced 3 deg past lock) pen', f(control, 4));
  out.escapement = { controlForced3deg_mm: f(control, 4), samples: n, worstPenetration_mm: Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, f(v, 5)])), beats: beatInfo, rawBeatAdvance_deg: [f(T.beat0 / DEG, 4), f(T.beat1 / DEG, 4)], pair_deg: f(T.pair / DEG, 4) };
  log('escapement samples', n);
  for (const [k, v] of Object.entries(worst)) log('  ', k.padEnd(40), 'worst pen mm', f(v, 4));
  log('  raw beat advances', out.escapement.rawBeatAdvance_deg, 'pair', out.escapement.pair_deg);
}

// ---------------------------------------------------------------- 3. timing
if (run('timing')) {
  const rates = [];
  const dead = (s) => 40 + (Math.round(s * 6) + 0.5) / 6 - (s > 52 ? 1 / 3 : 0);
  for (const [a, b] of [[dead(2.5), dead(3.5)], [dead(2), dead(5.5)], [dead(13), dead(19)]]) {
    const dTau = TL.tau(b) - TL.tau(a);
    const d = (K.state(b).cage - K.state(a).cage) / DEG;
    rates.push({ film: [a, b], dTau: f(dTau, 5), cage_deg: f(d, 4), deg_per_s_of_tau: f(d / dTau, 5) });
  }
  const beats = [];
  for (let k = 0; k < 40; k++) {
    // advance between mid-points of the dead intervals
    const a = E.escapementAt(k / 6 - 1 / 24).total, b = E.escapementAt((k + 1) / 6 - 1 / 24).total;
    beats.push((b - a) / DEG);
  }
  const beatFrames = [];
  for (let k = 0; k < 36; k++) beatFrames.push(TL.filmTimeOf(Math.max(1e-9, k / 6)) * 30);
  const maxFrameErr = Math.max(...beatFrames.map((v, k) => Math.abs(v - (1200 + 5 * k))).slice(1));
  const after = [];
  for (let k = 39; k <= 83; k++) { const fr = TL.filmTimeOf(k / 6) * 30; after.push(Math.abs(fr - Math.round((fr - 1200) / 5) * 5 - 1200)); }
  const b = E.simulateBeat(TL.SLOW_BEAT);
  const slow = Object.fromEntries(['tUnlock', 'tImpulse', 'tDrop', 'tBank'].map((k) => { const ft = TL.filmTimeOf(b.tc + b[k]); return [k.slice(1).toLowerCase(), { film_s: f(ft, 3), frame: Math.round(ft * 30) }]; }));
  let mono = true; for (let i = 1; i <= 6000; i++) if (TL.tau(i / 100) < TL.tau((i - 1) / 100) - 1e-12) mono = false;
  const still = TL.tau(39.999) === 0;
  const rate = { at43: f(TL.tauRate(43), 6), at49: f(TL.tauRate(49), 6), at56: f(TL.tauRate(56), 6) };
  out.timing = { cageRates: rates, beatAdvance_deg: { min: f(Math.min(...beats), 4), max: f(Math.max(...beats), 4), mean: f(beats.reduce((a, c) => a + c) / beats.length, 5) }, maxBeatFrameError_40to46: f(maxFrameErr, 6), maxBeatFrameError_after52: f(Math.max(...after), 6), slowMotionEvents: slow, tauMonotonic: mono, stillBefore40: still, tauRate: rate, windowSlow_ms: f((TL.tau(TL.HOLD1) - TL.tau(TL.HOLD0)) * 1000, 3), slowTauAcross46to52_ms: f((TL.tau(52) - TL.tau(46)) * 1000, 1), lastTickFrame: Math.round(TL.T_LAST_TICK * 30) };
  log('cage deg/s of tau', rates.map((r) => r.deg_per_s_of_tau).join(' '));
  log('beat advance deg min/max/mean', out.timing.beatAdvance_deg);
  log('beat frame error', maxFrameErr, Math.max(...after), 'mono', mono, 'still', still, slow);
}

// ---------------------------------------------------------------- 4. screws & pivots
const CAGE = K.CAGE_GROUPS;
function featureFrame(part, ft) {
  if (ft.cage || CAGE.has(part.group)) return { x: ft.x + L.TOURB[0], y: ft.y + L.TOURB[1] };
  if (part.group === 'ratchet') return { x: ft.x + L.BARREL[0], y: ft.y + L.BARREL[1] };
  return { x: ft.x, y: ft.y };
}
if (run('seating')) {
  const holes = [], bores = [];
  for (const p of reg.parts) {
    for (const h of p.holes) holes.push({ ...h, ...featureFrame(p, h), part: p.id });
    for (const b of p.bores) bores.push({ ...b, ...featureFrame(p, b), part: p.id });
  }
  const screws = reg.parts.filter((p) => p.threads.length);
  const badScrews = [];
  let radial = 0;
  for (const p of screws) {
    for (const t of p.threads) {
      const w = featureFrame(p, t);
      const hit = holes.filter((h) => h.part !== p.id && Math.hypot(h.x - w.x, h.y - w.y) < 0.02 && h.r >= t.r - 0.006 && h.r <= t.r + 0.07 && Math.min(h.z1, t.z1) - Math.max(h.z0, t.z0) > 0.02);
      if (!hit.length) {
        const near = holes.filter((h) => Math.hypot(h.x - w.x, h.y - w.y) < 0.3).map((h) => `${h.part}:r${f(h.r, 3)} z${f(h.z0, 2)}..${f(h.z1, 2)}`);
        badScrews.push({ screw: p.id, r: t.r, z: [f(t.z0, 2), f(t.z1, 2)], at: [f(w.x, 2), f(w.y, 2)], near: near.slice(0, 4) });
      }
    }
  }
  for (const p of reg.parts) if (p.radial || p.radialHole) radial++;
  const pivots = [];
  for (const p of reg.parts) for (const v of p.pivots) pivots.push({ ...v, ...featureFrame(p, v), part: p.id });
  const badPivots = [], clear = [];
  for (const v of pivots) {
    const hit = bores.filter((b) => Math.hypot(b.x - v.x, b.y - v.y) < 0.02 && b.r >= v.r - 1e-6 && b.r - v.r < 0.025 && Math.min(b.z1, v.z1) - Math.max(b.z0, v.z0) > 0.02);
    if (!hit.length) badPivots.push({ pivot: v.part, r: v.r, z: [v.z0, v.z1], near: bores.filter((b) => Math.hypot(b.x - v.x, b.y - v.y) < 0.2).map((b) => `${b.part}:r${b.r} z${f(b.z0, 2)}..${f(b.z1, 2)}`) });
    else clear.push({ pivot: v.part, jewel: hit[0].part, radialClearance_mm: f(hit[0].r - v.r, 4), engagement_mm: f(Math.min(hit[0].z1, v.z1) - Math.max(hit[0].z0, v.z0), 3) });
  }
  out.seating = { screwsWithAxialHoles: screws.length, screwsUnseated: badScrews, radialTappedScrews: radial, pivots: pivots.length, pivotsUnseated: badPivots, pivotFits: clear };
  log('screws', screws.length, 'unseated', badScrews.length, ' radial', radial, '| pivots', pivots.length, 'unseated', badPivots.length);
  for (const b of badScrews.slice(0, 25)) log('  screw', JSON.stringify(b));
  for (const b of badPivots) log('  pivot', JSON.stringify(b));
}

// ---------------------------------------------------------------- 5. assembly interference
// points on the surfaces of a part's collision solids (part-local)
function samplePoints(p) {
  const pts = [];
  const e = 0.004;
  for (const s of p.solids) {
    const zs = [s.z0 + e, (s.z0 + s.z1) / 2, s.z1 - e];
    const zn = Math.max(2, Math.ceil((s.z1 - s.z0) / 0.35));
    for (let i = 1; i < zn; i++) zs.push(s.z0 + (s.z1 - s.z0) * i / zn);
    if (s.k === 'ann') {
      for (const r of [s.r1 - e, s.r0 > 0 ? s.r0 + e : 0]) {
        if (r <= 0) continue;
        const n = Math.max(10, Math.min(140, Math.ceil(TAU2 * r / 0.22)));
        for (const z of zs) for (let i = 0; i < n; i++) {
          const q = [s.x + r * Math.cos(i / n * TAU2), s.y + r * Math.sin(i / n * TAU2), z];
          if (s.cutX && Math.hypot(q[1] - s.cutX.y, q[2] - s.cutX.z) < s.cutX.r + 0.01) continue;
          pts.push(q);
        }
      }
      const rn = Math.max(1, Math.ceil((s.r1 - s.r0) / 0.3));
      for (let k = 0; k < rn; k++) {
        const r = s.r0 + (s.r1 - s.r0) * (k + 0.5) / rn;
        const n = Math.max(6, Math.min(100, Math.ceil(TAU2 * r / 0.35)));
        for (const z of [s.z0 + e, s.z1 - e]) for (let i = 0; i < n; i++) pts.push([s.x + r * Math.cos(i / n * TAU2 + k), s.y + r * Math.sin(i / n * TAU2 + k), z]);
      }
    } else {
      const loops = s.loops;
      const big = bbox(loops[0]);
      const w = Math.max(big[2] - big[0], big[3] - big[1]);
      const step = w > 12 ? 0.45 : w > 4 ? 0.22 : w > 1.5 ? 0.12 : 0.06;
      for (const loop of loops) {
        const d = densify(loop, step);
        // keep the sampling even even where the outline is finely tessellated
        let last = null;
        for (const q of d) {
          if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) < step * 0.6) continue;
          last = q;
          for (const z of zs) pts.push([q[0], q[1], z]);
        }
      }
      const gs = w > 12 ? 0.8 : w > 4 ? 0.35 : w > 1.5 ? 0.2 : 0.09;
      for (let x = big[0] + gs / 2; x < big[2]; x += gs) for (let y = big[1] + gs / 2; y < big[3]; y += gs) {
        if (!pointInRegion([x, y], loops)) continue;
        pts.push([x, y, s.z0 + e], [x, y, s.z1 - e]);
      }
    }
  }
  return pts;
}
function prepare(p) {
  const pts = samplePoints(p);
  const flat = new Float32Array(pts.length * 3);
  pts.forEach((q, i) => flat.set(q, i * 3));
  const solids = p.solids.map((s) => {
    if (s.k === 'ann') return { ...s, bb: [s.x - s.r1, s.y - s.r1, s.x + s.r1, s.y + s.r1] };
    return { ...s, bb: bbox(s.loops[0]), grids: s.loops.map(edgeGrid) };
  });
  const lbb = new THREE.Box3();
  for (const s of solids) lbb.union(new THREE.Box3(new THREE.Vector3(s.bb[0], s.bb[1], s.z0), new THREE.Vector3(s.bb[2], s.bb[3], s.z1)));
  return { p, pts: flat, solids, lbb };
}
// scanline-bucketed edges for fast point-in-polygon and distance queries
function edgeGrid(loop) {
  const bb = bbox(loop);
  const cell = Math.max(0.1, (bb[3] - bb[1]) / 400);
  const rows = new Map(), xy = new Map();
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length];
    const y0 = Math.floor(Math.min(a[1], b[1]) / cell), y1 = Math.floor(Math.max(a[1], b[1]) / cell);
    for (let r = y0; r <= y1; r++) { let l = rows.get(r); if (!l) rows.set(r, l = []); l.push(a, b); }
    const x0 = Math.floor(Math.min(a[0], b[0]) / cell), x1 = Math.floor(Math.max(a[0], b[0]) / cell);
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const k = gx * 100003 + gy; let l = xy.get(k); if (!l) xy.set(k, l = []); l.push(a, b); }
  }
  return { bb, cell, rows, xy };
}
function inLoopFast(x, y, g) {
  if (x < g.bb[0] || x > g.bb[2] || y < g.bb[1] || y > g.bb[3]) return false;
  const l = g.rows.get(Math.floor(y / g.cell));
  if (!l) return false;
  let inside = false;
  for (let i = 0; i < l.length; i += 2) {
    const a = l[i], b = l[i + 1];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function nearEdgeDist(x, y, g, limit) {
  const r = Math.ceil(limit / g.cell);
  const cx = Math.floor(x / g.cell), cy = Math.floor(y / g.cell);
  let d = limit;
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
    const l = g.xy.get((cx + i) * 100003 + cy + j);
    if (!l) continue;
    for (let k = 0; k < l.length; k += 2) {
      const a = l[k], b = l[k + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
      const q = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
      if (q < d) d = q;
    }
  }
  return d;
}
const TOL = 0.012;
const CAP = 0.15;
function depthInSolid(x, y, z, s) {
  if (z <= s.z0 + TOL || z >= s.z1 - TOL) return 0;
  if (x < s.bb[0] || x > s.bb[2] || y < s.bb[1] || y > s.bb[3]) return 0;
  const dz = Math.min(z - s.z0, s.z1 - z);
  if (s.cutX && Math.hypot(y - s.cutX.y, z - s.cutX.z) < s.cutX.r) return 0;
  if (s.k === 'ann') {
    const r = Math.hypot(x - s.x, y - s.y);
    const d = Math.min(s.r1 - r, s.r0 > 0 ? r - s.r0 : 1e9, dz);
    return d > TOL ? d : 0;
  }
  const g = s.grids;
  if (!inLoopFast(x, y, g[0])) return 0;
  for (let i = 1; i < g.length; i++) if (inLoopFast(x, y, g[i])) return 0;
  let d = Math.min(dz, CAP);
  for (const gg of g) {
    d = Math.min(d, nearEdgeDist(x, y, gg, d));
    if (d <= TOL) return 0;
  }
  return d;
}
// pairs whose overlap is the designed fit (thread in tapping, press fit, spring)
function exempt(a, b) {
  const ids = [a.id, b.id];
  const has = (re) => ids.some((i) => re.test(i));
  if (has(/^barrel\.spring$/) && has(/^barrel\.(arbor|drum|lid|bridle)$/)) return 'spring hooked inside barrel';
  if (has(/^balance\.hairspring$/) && has(/^(balance\.collet|hairspring\.stud|balance\.staff)$/)) return 'spring pinned';
  return null;
}
if (run('assembly')) {
  const parts = reg.parts.filter((p) => p.solids.length).map(prepare);
  const worst = new Map();
  const times = new Set([59.9]);
  for (const { p } of parts) {
    if (!p.asm) continue;
    const segs = p.asm.keys ? p.asm.keys.slice(1).map((k, i) => [p.asm.keys[i][0], k[0]]) : [[p.asm.t0, p.asm.t1]];
    for (const [a, b] of segs) {
      const n = 36;
      for (let i = 0; i <= n; i++) times.add(+(a + (b - a) * i / n).toFixed(3));
      times.add(+(b + 0.03).toFixed(3));
    }
  }
  for (const t of [8, 18, 28, 38, 39.9, 40.4, 43, 47, 50, 52, 55, 58]) times.add(t);
  const sorted = [...times].sort((a, b) => a - b);
  const tmpBox = new THREE.Box3();
  let tests = 0, prevPose = new Map(), tested = new Set();
  const started = Date.now();
  const v = new THREE.Vector3();
  for (const t of sorted) {
    const st = K.state(t);
    const g = K.groupMatrices(st);
    const live = [];
    for (const q of parts) {
      const m = K.partMatrix(q.p, t, g, reg, new THREE.Matrix4());
      if (!m) continue;
      const box = tmpBox.copy(q.lbb).applyMatrix4(m).clone();
      const key = m.elements.map((e) => Math.round(e * 1e4)).join(',');
      const moved = prevPose.get(q.p.id) !== key;
      prevPose.set(q.p.id, key);
      live.push({ q, m, inv: m.clone().invert(), box, moved });
    }
    for (const A of live) {
      if (!A.moved) continue;
      for (const B of live) {
        if (A === B || !A.box.intersectsBox(B.box)) continue;
        if (exempt(A.q.p, B.q.p)) continue;
        // sample A's surface against B's volume and the other way round
        for (const [X, Y] of [[A, B], [B, A]]) {
          const rel = Y.inv.clone().multiply(X.m);
          const e = rel.elements, pts = X.q.pts;
          const lb = Y.q.lbb;
          let deep = 0, at = null;
          for (let i = 0; i < pts.length; i += 3) {
            const px = pts[i], py = pts[i + 1], pz = pts[i + 2];
            const x = e[0] * px + e[4] * py + e[8] * pz + e[12];
            const y = e[1] * px + e[5] * py + e[9] * pz + e[13];
            const z = e[2] * px + e[6] * py + e[10] * pz + e[14];
            if (x < lb.min.x || x > lb.max.x || y < lb.min.y || y > lb.max.y || z < lb.min.z || z > lb.max.z) continue;
            tests++;
            for (const s of Y.q.solids) {
              const d = depthInSolid(x, y, z, s);
              if (d > deep) { deep = d; v.set(x, y, z).applyMatrix4(Y.m); at = [f(v.x, 2), f(v.y, 2), f(v.z, 2)]; }
            }
          }
          if (deep > TOL) {
            const key = X.q.p.id + ' in ' + Y.q.p.id;
            const prev = worst.get(key);
            if (!prev) worst.set(key, { depth: deep, t, at, count: 1 });
            else { prev.count++; if (deep > prev.depth) { prev.depth = deep; prev.t = t; prev.at = at; } }
          }
        }
      }
    }
  }
  const list = [...worst.entries()].map(([pair, r]) => ({ pair, depth_mm: f(r.depth, 3), at_s: r.t, point: r.at, samples: r.count })).sort((a, b) => b.depth_mm - a.depth_mm);
  out.assembly = { partsWithSolids: parts.length, times: sorted.length, pointTests: tests, tolerance_mm: TOL, interferences: list };
  log('assembly: parts', parts.length, 'times', sorted.length, 'point tests', tests, 'secs', (Date.now() - started) / 1000, 'interfering pairs', list.length);
  for (const r of list.slice(0, +(process.env.NSHOW || 60))) log('  ', r.pair.padEnd(52), r.depth_mm, '@', r.at_s, JSON.stringify(r.point), 'x' + r.samples);
}

// ---------------------------------------------------------------- 6. manifest
if (run('parts')) {
  const manifest = reg.parts.map((p) => {
    const m = K.partMatrix(p, 59.0, K.groupMatrices(K.state(59.0)), reg, new THREE.Matrix4());
    const pos = new THREE.Vector3();
    const box = new THREE.Box3();
    for (const ms of p.meshes) { ms.geo.computeBoundingBox(); box.union(ms.geo.boundingBox); }
    if (!box.isEmpty() && m) box.applyMatrix4(m).getCenter(pos);
    return { id: p.id, name: p.name, material: p.material, finish: p.finish, position_mm: [f(pos.x, 2), f(pos.y, 2), f(pos.z, 2)], assembly_s: p.asm ? [p.asm.t0, p.asm.t1] : [0, 0] };
  });
  const groups = {
    'dial and case': manifest.filter((m) => /^(dial|hand|case|strap)/.test(m.id)).length,
  };
  groups.movement = manifest.length - groups['dial and case'];
  const markers = manifest.filter((m) => /^dial\.(sec|min)\d/.test(m.id)).length;
  const names = new Set(manifest.map((m) => m.id));
  const noMesh = reg.parts.filter((p) => !p.meshes.length).map((p) => p.id);
  fs.writeFileSync(path.join(here, 'parts-manifest.json'), JSON.stringify(manifest, null, 1));
  out.parts = { total: manifest.length, unique: names.size, ...groups, appliedScaleMarkers: markers, withoutGeometry: noMesh, screws: manifest.filter((m) => /screw/i.test(m.name)).length, jewels: manifest.filter((m) => /ruby/i.test(m.material)).length, oilDroplets: reg.extras.filter((e) => e.kind === 'oil').length };
  log('parts', JSON.stringify(out.parts));
}

// ---------------------------------------------------------------- 7. hairspring & motion blur
if (run('hairspring')) {
  const rest = hairspringRest();
  let minGap = 1e9, atTheta = 0;
  for (let deg = -270; deg <= 270; deg += 15) {
    const th = deg * DEG;
    const pts = rest.filter((p) => Math.abs(p[2] - HS.z) < 1e-6).map((p) => hairspringDeform(p[0], p[1], p[3], th));
    // radial distance between neighbouring turns
    const cell = 0.12, grid = new Map();
    pts.forEach((p, i) => { const k = Math.floor(p[0] / cell) + ',' + Math.floor(p[1] / cell); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
    for (let i = 0; i < pts.length; i += 3) {
      const p = pts[i];
      const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        for (const j of grid.get(gx + a + ',' + (gy + b)) || []) {
          if (Math.abs(i - j) < 110) continue;
          const d = Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1]) - HS.t;
          if (d < minGap) { minGap = d; atTheta = deg; }
        }
      }
    }
  }
  const N = 48, shutter = 1 / 60;
  const step = 270 * TAU2 * 3 * shutter / N;
  out.hairspring = { minCoilGap_mm: f(minGap, 4), atBalanceAngle_deg: atTheta, turns: HS.turns };
  out.motionBlur = { shutter_s: f(shutter, 5), subFrames: N, maxBalanceTravelInShutter_deg: f(270 * TAU2 * 3 * shutter, 1), maxBalanceStepBetweenSubFrames_deg: f(step, 2), rimScrewPitch_deg: 20 };
  log('hairspring min coil gap mm', f(minGap, 4), 'at', atTheta, '| blur step deg', f(step, 2));
}

fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
log('written', outFile);
