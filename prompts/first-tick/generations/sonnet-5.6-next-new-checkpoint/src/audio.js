// ---- audio.js : the whole soundtrack, synthesised and mixed offline ----------
// Every event is built from damped partials and filtered noise, placed on a dry
// bus and a reflection send, then mixed in an OfflineAudioContext.
import * as TL from './timeline.js';
import * as L from './layout.js';
import { simulateBeat, amplitudeAt } from './escapement.js';
import { OIL_TIMES } from './parts_plate.js';
import { DEG, TAU2, clamp, sat, smooth, mulberry32 } from './math.js';

export const SR = 48000;
const LEN = SR * 60;

// ---- primitives ---------------------------------------------------------------
class Bus {
  constructor() {
    this.dry = [new Float32Array(LEN), new Float32Array(LEN)];
    this.send = [new Float32Array(LEN), new Float32Array(LEN)];
  }
  // add a mono snippet at time t, equal-power panned, with a reflection send
  add(sig, t, { gain = 1, pan = 0, wet = 0.22 } = {}) {
    const i0 = Math.round(t * SR);
    const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4;
    const gl = Math.cos(a) * gain * Math.SQRT2, gr = Math.sin(a) * gain * Math.SQRT2;
    for (let i = 0; i < sig.length; i++) {
      const k = i0 + i;
      if (k < 0 || k >= LEN) continue;
      const v = sig[i];
      this.dry[0][k] += v * gl; this.dry[1][k] += v * gr;
      this.send[0][k] += v * gl * wet; this.send[1][k] += v * gr * wet;
    }
  }
}
const buf = (sec) => new Float32Array(Math.max(1, Math.ceil(sec * SR)));

// damped partials: [frequency Hz, decay time constant s, amplitude]
function partials(out, at, list, rnd, attack = 0.00025) {
  const i0 = Math.round(at * SR);
  for (const [f, d, a] of list) {
    if (f > SR * 0.45) continue;
    const ph = rnd() * 0.4, w = TAU2 * f / SR;
    const n = Math.min(out.length - i0, Math.ceil(d * 7 * SR));
    const na = Math.max(1, attack * SR);
    for (let i = 0; i < n; i++) {
      const env = Math.exp(-i / (d * SR)) * (i < na ? i / na : 1);
      out[i0 + i] += a * env * Math.sin(w * i + ph);
    }
  }
  return out;
}
// RBJ biquad over a signal in place
function biquad(sig, type, f, q) {
  const w = TAU2 * Math.min(f, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  let b0, b1, b2;
  if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; }
  else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < sig.length; i++) {
    const x = sig[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    sig[i] = y;
  }
  return sig;
}
// a short filtered noise burst added into out
function burst(out, at, rnd, { f = 4000, q = 1.5, dur = 0.01, amp = 1, attack = 0.0002, type = 'bp' }) {
  const n = Math.ceil(dur * 6 * SR);
  const tmp = new Float32Array(n);
  const na = Math.max(1, attack * SR);
  for (let i = 0; i < n; i++) tmp[i] = (rnd() * 2 - 1) * Math.exp(-i / (dur * SR)) * (i < na ? i / na : 1);
  biquad(tmp, type, f, q);
  let pk = 1e-9;
  for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(tmp[i]));
  const i0 = Math.round(at * SR);
  for (let i = 0; i < n && i0 + i < out.length; i++) out[i0 + i] += tmp[i] / pk * amp;
  return out;
}
const normalise = (sig, peak) => {
  let pk = 1e-9;
  for (let i = 0; i < sig.length; i++) pk = Math.max(pk, Math.abs(sig[i]));
  const g = peak / pk;
  for (let i = 0; i < sig.length; i++) sig[i] *= g;
  return sig;
};

// ---- seating voices : by material and size ------------------------------------
// each returns a mono snippet normalised to its own peak level
const VOICE = {
  jewel: { peak: 0.17, dur: 0.6, modes: [[3150, .075, 1], [5230, .055, .65], [8110, .034, .4], [11470, .02, .22]], click: [7000, .0015, .5] },
  jewelTiny: { peak: 0.10, dur: 0.4, modes: [[4700, .05, 1], [7680, .034, .6], [11900, .018, .3]], click: [8500, .001, .4] },
  screw: { peak: 0.16, dur: 0.25, modes: [[1840, .016, 1], [3390, .012, .7], [5620, .007, .4]], click: [2600, .004, .9] },
  screwTiny: { peak: 0.085, dur: 0.2, modes: [[2900, .010, 1], [5100, .007, .6], [7900, .004, .3]], click: [4200, .002, .8] },
  pin: { peak: 0.09, dur: 0.2, modes: [[4100, .012, 1], [6900, .008, .5]], click: [5200, .0016, .8] },
  bridge: { peak: 0.50, dur: 1.2, modes: [[92, .075, .9], [243, .19, 1], [418, .14, .8], [697, .095, .55], [1163, .06, .35], [1920, .035, .2]], click: [900, .006, .8], attack: .0008 },
  smallBridge: { peak: 0.27, dur: 0.8, modes: [[527, .12, 1], [912, .09, .7], [1608, .06, .5], [2710, .035, .3]], click: [1900, .004, .7], attack: .0005 },
  lid: { peak: 0.30, dur: 1.2, modes: [[386, .26, 1], [818, .19, .75], [1425, .12, .5], [2308, .08, .35], [3570, .05, .18]], click: [1500, .004, .6] },
  barrel: { peak: 0.38, dur: 1.2, modes: [[112, .09, .9], [183, .22, 1], [344, .17, .8], [622, .11, .5], [1270, .06, .25]], click: [700, .007, .8], attack: .001 },
  arbor: { peak: 0.15, dur: 0.6, modes: [[1310, .085, 1], [2630, .06, .6], [4120, .035, .35]], click: [3000, .002, .6] },
  wheel: { peak: 0.19, dur: 1.4, modes: [[1104, .26, 1], [1118, .2, .5], [2357, .17, .7], [3912, .10, .45], [5604, .06, .25]], click: [2400, .0025, .5] },
  small: { peak: 0.085, dur: 0.35, modes: [[2130, .034, 1], [3710, .024, .65], [5930, .013, .35]], click: [4000, .0018, .7] },
  tick: { peak: 0.08, dur: 0.25, modes: [[3050, .02, 1], [5400, .012, .5]], click: [4800, .0015, .8] },
  stem: { peak: 0.15, dur: 0.5, modes: [[760, .055, 1], [1580, .04, .6], [3320, .02, .35]], click: [1800, .006, .9] },
  carriage: { peak: 0.25, dur: 1.4, modes: [[704, .24, 1], [1507, .19, .75], [2613, .12, .55], [4230, .07, .3]], click: [1600, .003, .6] },
  fork: { peak: 0.12, dur: 0.4, modes: [[2420, .045, 1], [4310, .03, .6], [6820, .018, .35]], click: [5000, .0015, .6] },
  balance: { peak: 0.14, dur: 2.0, modes: [[1498, .42, 1], [1506, .36, .6], [3105, .24, .55], [4720, .13, .3]], click: [3200, .0016, .35], attack: .001 },
  hairspring: { peak: 0.04, dur: 1.4, modes: [[5230, .24, 1], [8120, .15, .5], [10930, .09, .25]], click: [9000, .001, .2], attack: .004 },
  balanceBridge: { peak: 0.36, dur: 1.4, modes: [[431, .22, 1], [763, .17, .8], [1297, .11, .55], [2204, .065, .35], [3410, .04, .18]], click: [1400, .005, .7], attack: .0006 },
  dial: { peak: 0.13, dur: 0.8, modes: [[304, .12, 1], [618, .09, .7], [1104, .05, .4]], click: [900, .006, .6], attack: .002 },
  hand: { peak: 0.045, dur: 0.25, modes: [[3540, .016, 1], [6100, .01, .45]], click: [5200, .001, .6] },
  case: { peak: 0.24, dur: 1.6, modes: [[151, .30, 1], [292, .22, .8], [523, .14, .5], [981, .08, .25]], click: [600, .01, .5], attack: .004 },
  crystal: { peak: 0.13, dur: 1.2, modes: [[224, .08, .8], [1912, .18, 1], [3308, .12, .6], [5010, .08, .3]], click: [2200, .003, .3], attack: .003 },
};

function seatSound(tag, size, seed) {
  const v = VOICE[tag];
  if (!v) return null;
  const rnd = mulberry32(seed);
  // bigger parts ring lower and longer
  const ref = { jewel: 0.8, screw: 0.6, screwTiny: 0.2, bridge: 7, smallBridge: 3, wheel: 4, small: 1.2, arbor: 0.8, jewelTiny: 0.3 }[tag];
  const k = ref && size ? clamp(Math.pow(ref / size, 0.28), 0.75, 1.35) : 1;
  const out = buf(v.dur);
  partials(out, 0, v.modes.map(([f, d, a]) => [f * k * (1 + (rnd() - 0.5) * 0.025), d / Math.sqrt(k), a * (0.85 + 0.3 * rnd())]), rnd, v.attack || 0.00025);
  burst(out, 0, rnd, { f: v.click[0] * k, q: 1.1, dur: v.click[1], amp: v.click[2] });
  return normalise(out, v.peak * (size && ref ? clamp(Math.pow(size / ref, 0.25), 0.8, 1.2) : 1));
}

// fine thread rasp, its loudness following the screw's real turning speed
function screwRasp(a, size, seed) {
  const dur = a.t1 - a.t0;
  const { pitch, len } = a.screw;
  const engage = Math.min(len * 0.92, 1.4), split = 0.42;
  const turns = engage / pitch;
  const t0 = a.t0 + dur * split, n = Math.ceil((a.t1 - t0) * SR);
  const rnd = mulberry32(seed);
  const out = new Float32Array(n);
  const spinAt = (v) => {
    const e = v < 0.8 ? v * 1.1 : 0.88 + 0.12 * (1 - Math.pow(1 - (v - 0.8) / 0.2, 2));
    return turns * (1 - Math.min(1, e));
  };
  for (let i = 0; i < n; i++) {
    const v = i / n;
    const sp = spinAt(v), rate = Math.abs(spinAt(Math.min(1, v + 0.002)) - sp) * 500;
    const grain = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(Math.PI * sp * 5)), 3);
    out[i] = (rnd() * 2 - 1) * grain * sat(rate / (turns * 1.1 + 1e-6)) * Math.min(1, i / (0.01 * SR));
  }
  biquad(out, 'bp', size > 0.4 ? 3400 : 5600, 1.6);
  biquad(out, 'hp', 1800, 0.7);
  return { t: t0, sig: normalise(out, size > 0.4 ? 0.052 : 0.026) };
}

// ---- the escapement ------------------------------------------------------------
// one real tick: unlock, impulse and drop, 10 ms in all, fused by the ear
function tickSound(k, seed) {
  const b = simulateBeat(Math.min(k, 38));
  const rnd = mulberry32(seed);
  const odd = k % 2 ? 0.925 : 1;
  const out = buf(0.14);
  const tI = b.tImpulse - b.tUnlock, tD = b.tDrop - b.tUnlock;
  // unlock: the tooth leaves the locking face
  burst(out, 0, rnd, { f: 5600 * odd, q: 2.2, dur: 0.0007, amp: 0.34, attack: 0.00005 });
  partials(out, 0, [[4310 * odd, .0022, .22], [6950 * odd, .0015, .14]], rnd, 0.00008);
  // impulse: tooth drives the stone, fork strikes the roller jewel
  burst(out, tI, rnd, { f: 3400 * odd, q: 1.8, dur: 0.0012, amp: 0.34 });
  partials(out, tI, [[2610 * odd, .0042, .38], [3890 * odd, .003, .24]], rnd, 0.0001);
  // drop: next tooth lands on the other stone, lever meets its bank
  burst(out, tD, rnd, { f: 4700 * odd, q: 1.2, dur: 0.0011, amp: 0.75, attack: 0.00006 });
  partials(out, tD, [[1745 * odd, .0105, .85], [3162 * odd, .0070, .7], [5390 * odd, .0042, .45], [8240 * odd, .0024, .25], [912 * odd, .016, .34], [338, .020, .18]], rnd, 0.00012);
  return out;
}
// the same three events spread out by slow motion, each a deep struck voice
function slowSound(kind, seed) {
  const rnd = mulberry32(seed);
  const out = buf(kind === 'drop' ? 3.6 : kind === 'impulse' ? 2.6 : 1.4);
  if (kind === 'unlock') {
    partials(out, 0, [[196, .26, 1], [197.7, .22, .4], [331, .19, .55], [514, .12, .3], [836, .07, .14], [1420, .03, .07]], rnd, 0.0015);
    burst(out, 0, rnd, { f: 1500, q: 0.8, dur: 0.004, amp: 0.45 });
    return normalise(out, 0.50);
  }
  if (kind === 'impulse') {
    partials(out, 0, [[98, .75, 1], [98.8, .62, .45], [147, .56, .6], [234, .36, .38], [392, .2, .2], [660, .09, .09]], rnd, 0.006);
    burst(out, 0, rnd, { f: 700, q: 0.7, dur: 0.012, amp: 0.30, attack: 0.002 });
    return normalise(out, 0.66);
  }
  partials(out, 0, [[54, 1.05, 1], [54.6, .9, .4], [83, .80, .62], [127, .56, .55], [211, .34, .40], [342, .2, .24], [590, .10, .12]], rnd, 0.0012);
  burst(out, 0, rnd, { f: 2200, q: 0.6, dur: 0.003, amp: 0.7, attack: 0.00008 });
  burst(out, 0, rnd, { f: 220, q: 0.7, dur: 0.05, amp: 0.45, type: 'lp' });
  // the lever reaches its banking just after the tooth lands
  return normalise(out, 1.0);
}

// film times at which each tick is heard
export function tickSchedule() {
  const out = [];
  for (let k = 0; ; k++) {
    if (k === TL.SLOW_BEAT) {
      const b = simulateBeat(k), tc = k / 6;
      for (const [kind, dt] of [['unlock', b.tUnlock], ['impulse', b.tImpulse], ['drop', b.tDrop]]) out.push({ k, kind, t: TL.filmTimeOf(tc + dt) });
      continue;
    }
    // real time: the unlock onset sits exactly on the beat (frame 1200 + 5n)
    const t = k < TL.SLOW_BEAT ? TL.T_FIRST + k / 6 : TL.T_SLOW1 + (k - (TL.SLOW_BEAT + 1)) / 6;
    if (t > TL.T_LAST_TICK + 1e-6) break;
    out.push({ k, kind: 'tick', t });
  }
  return out;
}

// ---- the score : everything that makes a sound --------------------------------
export function buildSchedule(reg) {
  const events = [];
  const parts = reg.parts.filter((p) => p.asm);
  const endOf = (p) => (p.asm.keys ? p.asm.keys[p.asm.keys.length - 1][0] : p.asm.t1);
  const carriers = parts.filter((p) => ['bridge', 'smallBridge', 'carriage', 'balanceBridge', 'case'].includes(p.sound));
  for (const p of parts) {
    const tag = p.sound;
    if (!tag || tag === 'none' || tag === 'crown' || tag === 'strap') continue;   // after the crystal: only ticking
    const a = p.asm, t1 = endOf(p);
    // stones and screws already seated in a bridge travel with it silently
    if (['jewel', 'jewelTiny', 'screwTiny', 'screw'].includes(tag) && !a.screw && !a.press
      && carriers.some((c) => c !== p && Math.abs(c.asm.t0 - a.t0) < 1e-3 && Math.abs(endOf(c) - t1) < 1e-3)) continue;
    let x = p.place ? p.place.elements[12] : 0;
    if (p.group === 'cage' || p.group === 'balance') x += L.TOURB[0];
    events.push({ t: t1, tag, size: p.size, pan: clamp(x / 18, -1, 1) * 0.38, part: p.id, screw: a.screw ? a : null, coil: a.coil ? a : null, press: a.press ? a : null });
  }
  events.sort((a, b) => a.t - b.t);
  return events;
}

function renderBuses(reg) {
  const bus = new Bus();
  const ev = buildSchedule(reg);
  const rnd = mulberry32(90210);
  ev.forEach((e, i) => {
    const seed = 1000 + i * 17;
    const soft = e.t > 52 ? 0.7 : 1;
    if (e.coil) {
      // mainspring winding itself into the barrel: friction and small creaks
      const t0 = e.coil.t0, dur = e.coil.t1 - t0;
      const slide = buf(dur);
      const r = mulberry32(seed);
      let lp = 0;
      for (let j = 0; j < slide.length; j++) {
        const u = j / slide.length;
        lp += ((r() * 2 - 1) - lp) * 0.5;
        slide[j] = lp * Math.sin(Math.PI * Math.min(1, u * 1.04)) * (0.6 + 0.4 * Math.sin(u * 61 + 3 * Math.sin(u * 17)));
      }
      biquad(slide, 'bp', 2300, 0.9);
      bus.add(normalise(slide, 0.045), t0, { pan: e.pan });
      for (let j = 0; j < 46; j++) {
        const u = Math.pow(j / 46, 0.85), tj = t0 + u * (dur - 0.05) + r() * 0.02;
        const c = buf(0.08);
        partials(c, 0, [[1900 + u * 1800 + r() * 500, .006, 1], [3900 + r() * 900, .004, .5]], r);
        bus.add(normalise(c, 0.03 + 0.04 * r()), tj, { pan: e.pan });
      }
      bus.add(seatSound('tick', 1.3, seed + 5), e.coil.t1, { pan: e.pan });
      return;
    }
    if (e.screw) {
      const r = screwRasp(e.screw, e.size, seed + 1);
      bus.add(r.sig, r.t, { pan: e.pan, wet: 0.15 });
    }
    if (e.press) {
      // the stone creeping home into its seat before it clicks down
      const t0 = e.press.t0 + (e.press.t1 - e.press.t0) * 0.55, n = buf(e.press.t1 - t0);
      const r = mulberry32(seed + 2);
      for (let j = 0; j < n.length; j++) { const u = j / n.length; n[j] = (r() * 2 - 1) * Math.sin(Math.PI * u) * u; }
      biquad(n, 'bp', 6800, 5);
      bus.add(normalise(n, 0.012), t0, { pan: e.pan });
    }
    const s = seatSound(e.tag, e.size, seed);
    if (!s) return;
    bus.add(s, e.t, { gain: soft, pan: e.pan });
    // the tiny settle that the picture shows (kinematics.settleBounce)
    if (!e.screw && !e.press && e.t < 38) bus.add(s.subarray(0, Math.min(s.length, SR * 0.2)), e.t + Math.PI / 34, { gain: 0.13, pan: e.pan });
  });

  // the oiler: a droplet leaving a fine steel point
  for (const t of [OIL_TIMES['jw.third'], OIL_TIMES['jw.centre'], OIL_TIMES['jw.barrel'], 13.2, 23.75, 25.6]) {
    const s = buf(0.12);
    for (let j = 0; j < s.length; j++) { const u = j / SR; s[j] = Math.sin(TAU2 * (820 * u + 9000 * u * u)) * Math.exp(-u / 0.014) * Math.min(1, u / 0.003); }
    partials(s, 0, [[7300, .012, .25]], rnd);
    bus.add(normalise(s, 0.022), t, { wet: 0.2 });
  }

  // winding: one crisp click as the click nose drops behind every ratchet tooth
  TL.clickDropTimes().forEach((t, i) => {
    const s = buf(0.12);
    const r = mulberry32(5000 + i);
    burst(s, 0, r, { f: 4800, q: 1.3, dur: 0.0013, amp: 0.8, attack: 0.00006 });
    partials(s, 0, [[2260, .013, .6], [3140 * (1 + (r() - .5) * .02), .011, 1], [5230, .008, .65], [7410, .004, .35]], r, 0.0001);
    bus.add(normalise(s, 0.36), t, { pan: 0.2 });
  });
  for (const st of TL.WIND_STROKES) {
    const s = buf(st.t1 - st.t0);
    const r = mulberry32(777);
    for (let j = 0; j < s.length; j++) {
      const t = st.t0 + j / SR, u = j / s.length;
      const teeth = TL.windingAngle(t) / TL.TOOTH_RAT;
      s[j] = (r() * 2 - 1) * Math.sin(Math.PI * u) * (0.4 + 0.6 * Math.pow(Math.abs(Math.sin(Math.PI * teeth * 3)), 4));
    }
    biquad(s, 'bp', 1500, 1.2);
    bus.add(normalise(s, 0.04), st.t0, { pan: 0.35 });
  }

  // the nudge: wood just touching a gold screw
  {
    const s = buf(0.15), r = mulberry32(39);
    partials(s, 0, [[2650, .006, 1], [870, .012, .7]], r, 0.001);
    bus.add(normalise(s, 0.012), TL.NUDGE_T0, { wet: 0.3 });
  }

  // the escapement
  for (const e of tickSchedule()) {
    if (e.kind === 'tick') {
      const A = amplitudeAt(Math.min(e.k, 38) / 6) / (270 * DEG);
      const gain = e.k === 0 ? 0.56 : (0.30 + 0.20 * smooth((A - 1 / 3) * 1.5)) * (e.t > 55.4 ? 0.92 : 1);
      bus.add(normalise(tickSound(e.k, 3000 + e.k), 1), e.t, { gain, pan: -0.04, wet: e.k === 0 ? 0.34 : 0.2 });
    } else {
      bus.add(slowSound(e.kind, 7000 + e.kind.length), e.t, { pan: e.kind === 'unlock' ? -0.08 : e.kind === 'impulse' ? 0.06 : 0, wet: 0.3 });
    }
  }
  return bus;
}

// short, close reflections: a small padded room around the bench
function roomImpulse(ctx) {
  const ir = ctx.createBuffer(2, Math.ceil(0.42 * SR), SR);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch), r = mulberry32(4100 + ch);
    const taps = ch === 0 ? [[2.7, .50], [5.9, .34], [9.1, .27], [14.3, .20], [21.7, .13], [29.9, .08]] : [[3.4, .46], [6.8, .36], [10.6, .24], [16.1, .19], [23.2, .12], [33.1, .07]];
    let lp = 0;
    for (let i = Math.floor(0.012 * SR); i < d.length; i++) {
      const t = i / SR;
      lp += ((r() * 2 - 1) - lp) * 0.35;
      d[i] = lp * 0.045 * Math.exp(-t / 0.065);
    }
    for (const [ms, a] of taps) { const i = Math.round(ms * SR / 1000); d[i] += a; d[i + 1] += a * 0.45; d[i + 2] += a * 0.18; }
  }
  return ir;
}

// very quiet studio air
function roomTone(ctx) {
  const b = ctx.createBuffer(2, LEN, SR);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), r = mulberry32(8800 + ch);
    let brown = 0, lp = 0;
    for (let i = 0; i < LEN; i++) {
      const w = r() * 2 - 1;
      brown = brown * 0.995 + w * 0.03;
      lp += (w - lp) * 0.22;
      const t = i / SR;
      // fades in with the picture, away with it; hushes before the first tick
      const env = smooth(t / 1.0) * (1 - smooth((t - 59.5) / 0.45)) * (1 - 0.35 * smooth((t - 37.9) / 0.4) * (1 - smooth((t - 40.0) / 1.0)));
      d[i] = (brown * 0.0028 + lp * 0.00045) * env;
    }
  }
  return b;
}

let cached = null;
export function renderSoundtrack(reg) {
  if (cached) return cached;
  cached = (async () => {
    const bus = renderBuses(reg);
    const ctx = new OfflineAudioContext(2, LEN, SR);
    const mk = (chs) => { const b = ctx.createBuffer(2, LEN, SR); b.copyToChannel(chs[0], 0); b.copyToChannel(chs[1], 1); return b; };
    const play = (buffer, ...chain) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      let node = src;
      for (const n of chain) { node.connect(n); node = n; }
      node.connect(ctx.destination);
      src.start(0);
    };
    const hp = (f) => { const n = ctx.createBiquadFilter(); n.type = 'highpass'; n.frequency.value = f; n.Q.value = 0.707; return n; };
    const lp = (f) => { const n = ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = 0.707; return n; };
    play(mk(bus.dry), hp(28));
    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = roomImpulse(ctx);
    play(mk(bus.send), conv, lp(7500));
    play(roomTone(ctx), hp(35));
    const out = await ctx.startRendering();
    // one linear gain to a -1.5 dBFS peak; no compression
    const ch = [out.getChannelData(0), out.getChannelData(1)];
    let pk = 1e-9;
    for (const d of ch) for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    const g = Math.pow(10, -1.5 / 20) / pk;
    for (const d of ch) {
      for (let i = 0; i < d.length; i++) d[i] *= g;
      // the film ends in true silence
      const a = Math.round(59.9 * SR);
      for (let i = a; i < d.length; i++) d[i] *= Math.max(0, 1 - (i - a) / (0.095 * SR));
    }
    return out;
  })();
  return cached;
}

// 24-bit PCM WAV
export function encodeWav(audio) {
  const n = audio.length, chs = audio.numberOfChannels, sr = audio.sampleRate;
  const bytes = n * chs * 3;
  const ab = new ArrayBuffer(44 + bytes);
  const v = new DataView(ab);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, chs, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * chs * 3, true); v.setUint16(32, chs * 3, true); v.setUint16(34, 24, true);
  str(36, 'data'); v.setUint32(40, bytes, true);
  const data = []; for (let c = 0; c < chs; c++) data.push(audio.getChannelData(c));
  const rnd = mulberry32(24);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < chs; c++) {
      const s = Math.round(clamp(data[c][i], -1, 1) * 8388607 + (data[c][i] !== 0 ? rnd() - rnd() : 0));
      v.setUint8(o, s & 255); v.setUint8(o + 1, (s >> 8) & 255); v.setUint8(o + 2, (s >> 16) & 255);
      o += 3;
    }
  }
  return ab;
}
