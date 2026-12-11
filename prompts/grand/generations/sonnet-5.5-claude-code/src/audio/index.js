// The whole soundtrack. Everything that belongs to the world is made in piano real time (tau)
// and read at tau(t), so slow motion lowers its pitch like varispeed tape; only perspective
// and the mastering fader live in film time.
//
//   renderAudio(ctx) -> { sampleRate: 48000, channels: [left, right], left, right }
//
// 2,400,000 samples, deterministic, the same in Node (tools/audio-render.mjs) and the browser.
import { createPiano } from '../physics/index.js';
import { cameraAt as storyboardCamera } from '../film/storyboard.js';
import { SR, convolveStereo, readAt, biquad, filter, smooth01, dB } from './dsp.js';
import { soundboardIRs, caseIR, hallIR } from './radiation.js';
import { mechanics } from './mech.js';
import { murmur, hush, applause } from './people.js';
import { airRumble, partialBed } from './slow.js';
import {
  circular, integrated, shortTerm, smoothLoop, applyGainTrack, truePeak, limit, equalise,
} from './master.js';
import { pchip } from '../core/interp.js';
import { DURATION } from '../core/constants.js';

export const SAMPLES = DURATION * SR;
const OVERLAP = Math.round(0.3 * SR); // computed past the end, folded onto the start
const GROUPS = 8;
const TARGET_LUFS = -14;
const CEILING = -1.4;

// Short-term loudness the mix is ridden towards, film seconds -> LUFS: quiet moments quiet,
// the crescendo and the held chord full.
export const SCRIPT = [
  [0, -20.5], [1.5, -19.5], [2.4, -16.5], [3.6, -14], [5.5, -15], [9, -14.5], [13.5, -15], [15, -18],
  [17.2, -17.5], [19.5, -14.8], [23, -15], [25.4, -14], [26.6, -12], [28, -10], [29.3, -12.5],
  [31, -19.5], [34, -20], [35.7, -17.5], [37.4, -17.5], [39, -19], [40.6, -22], [41.6, -20],
  [42.8, -19], [44.4, -19.5], [46, -21], [47.3, -24], [48.7, -23], [49.4, -20.5], [50, -20.5],
];
// a fader move on top: the hero note is held up as it lands at its true pitch (it has decayed
// by then), and is let go just before the next note
const LIFT = [[0, 0], [3.2, 0], [4.0, 2], [4.65, 3], [4.86, 0], [50, 0]];

/** The LIFT fader move, on the body of the note only: its upper partials decay untouched. */
function liftHero(left, right) {
  const move = pchip(LIFT);
  for (const ch of [left, right]) {
    const body = circular(ch.slice(), (y) => filter(y, biquad('lp', 1700, 0.6)));
    const i0 = Math.floor(LIFT[1][0] * SR);
    const i1 = Math.ceil(LIFT[LIFT.length - 2][0] * SR);
    for (let i = i0; i < i1; i++) ch[i] += (dB(move(i / SR)) - 1) * body[i];
  }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const PIANO = 1 / 260; // newtons to full scale, roughly
const boardCache = new Map();
/**
 * The soundboard: bridge-force groups (bass to treble) to a gentle stereo pair.
 * Also used by the alignment check, and usable by the live page.
 */
export function radiate(forces, length) {
  let boards = boardCache.get(forces.length);
  if (!boards) {
    boards = soundboardIRs(forces.length).map(({ l, r }, g) => {
      const pan = 0.34 * (((g + 0.5) / forces.length) * 2 - 1); // bass left, treble right
      const a = ((pan + 1) * Math.PI) / 4;
      const gl = Math.cos(a) * Math.SQRT2 * PIANO;
      const gr = Math.sin(a) * Math.SQRT2 * PIANO;
      return { l: l.map((v) => v * gl), r: r.map((v) => v * gr) };
    });
    boardCache.set(forces.length, boards);
  }
  return convolveStereo(forces.map((x, g) => ({ x, hl: boards[g].l, hr: boards[g].r })), length);
}
export { caseIR, hallIR, soundboardIRs };

function rms(x, a, b) {
  let s = 0;
  const i0 = Math.max(0, Math.floor(a));
  const i1 = Math.min(x.length, Math.floor(b));
  for (let i = i0; i < i1; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, i1 - i0));
}
function scale(pair, g) {
  for (const ch of [pair.L, pair.R]) for (let i = 0; i < ch.length; i++) ch[i] *= g;
  return pair;
}
/** Bring a stereo pair to a given rms level (dBFS) over a span of samples. */
function level(pair, dbfs, a = 0, b = pair.L.length) {
  const r = Math.hypot(rms(pair.L, a, b), rms(pair.R, a, b)) / Math.SQRT2;
  return scale(pair, r > 0 ? dB(dbfs) / r : 0);
}

/** 0 inside the case .. 1 in the front rows, from the camera's distance to the piano. */
function perspectiveTrack(cameraAt) {
  const rate = 100;
  const n = DURATION * rate;
  const raw = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = cameraAt(i / rate).position;
    const d = Math.hypot(p[0], p[1], p[2] + 700);
    const u = Math.min(1, Math.max(0, (d - 800) / 2800));
    raw[i] = u * u * u * (u * (u * 6 - 15) + 10);
  }
  // ears do not cut: ease changes over about half a second, around the loop
  const w = 25;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = -w; k <= w; k++) s += raw[(i + k + n) % n] * (w + 1 - Math.abs(k));
    out[i] = s / ((w + 1) * (w + 1));
  }
  return (t) => {
    const x = ((t % DURATION) + DURATION) % DURATION * rate;
    const i = Math.floor(x);
    return out[i % n] + (out[(i + 1) % n] - out[i % n]) * (x - i);
  };
}

/**
 * options: { stems: true } also returns the film-time layers (for the reports),
 *          { onStage(name) } progress.
 */
export async function renderAudio(ctx = {}, options = {}) {
  const note = async (name) => {
    options.onStage?.(name);
    await tick();
  };
  // a fresh piano: the film's score, untouched by anything the live page has played
  const piano = createPiano();
  const { time, physics, layout, score } = piano;
  const cameraAt = ctx?.spine?.camera?.cameraAt ?? ctx?.spine?.storyboard?.cameraAt ?? ctx?.cameraAt ?? storyboardCamera;

  // ---- the clock ------------------------------------------------------------------------
  const NX = SAMPLES + OVERLAP;
  const tau = new Float64Array(NX);
  const rate = new Float64Array(NX);
  for (let i = 0; i < NX; i++) tau[i] = time.tau(i / SR);
  for (let i = 0; i < NX; i += 32) {
    const a = time.rate(i / SR);
    const b = time.rate((i + 32) / SR);
    for (let k = 0; k < 32 && i + k < NX; k++) rate[i + k] = a + ((b - a) * k) / 32;
  }
  const tauEnc = score.tauEncore;
  const tau0 = -0.2;
  const tau1 = tau[NX - 1] + 0.1;

  // ---- the piano, in tau ------------------------------------------------------------------
  await note('strings');
  const bridge = physics.bridgeSignal({ tau0, tau1, sampleRate: SR, groups: GROUPS, maxFreq: 12000 });
  const len = bridge.length;
  const forces = bridge.groups.map((g) => g.force);
  const xs = layout.notes.map((n) => n.bridge[0]);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const groupOf = (n) => Math.max(0, Math.min(GROUPS - 1, Math.floor(((xs[n - 1] - xMin) / (xMax - xMin)) * GROUPS)));
  const action = mechanics(piano, forces, groupOf, tau0, len, SR);

  await note('soundboard');
  const dry = radiate(forces, len);

  await note('citizens');
  const city = murmur(tau0, len, SR);
  level(city, -47);

  await note('case and hall');
  const into = (a, b, gb, c, gc) => {
    const y = new Float32Array(len);
    for (let i = 0; i < len; i++) y[i] = a[i] + gb * b[i] + (c ? gc * c[i] : 0);
    return y;
  };
  const cas = caseIR();
  const near = convolveStereo(
    [
      { x: into(dry.L, action.L, 1, city.L, 0.8), hl: cas.l, hr: null },
      { x: into(dry.R, action.R, 1, city.R, 0.8), hl: null, hr: cas.r },
    ],
    len,
  );
  const hall = hallIR();
  const send = [into(dry.L, action.L, 0.3), into(dry.R, action.R, 0.3)];
  for (const ch of send) filter(ch, biquad('hp', 130, 0.7));
  const far = convolveStereo(
    [
      { x: into(send[0], send[1], 0.35), hl: hall.l, hr: null },
      { x: into(send[1], send[0], 0.35), hl: null, hr: hall.r },
    ],
    len,
  );

  await note('audience');
  const when = (t) => time.tau(t);
  const claps = applause(tau0, len, SR, { start: when(41.05), full: when(42.5), fade: when(44.2), end: when(46.1) });
  const clapsHall = convolveStereo(
    [
      { x: claps.L, hl: hall.l, hr: null },
      { x: claps.R, hl: null, hr: hall.r },
    ],
    len,
  );
  for (let i = 0; i < len; i++) {
    claps.L[i] = 0.85 * claps.L[i] + 0.5 * clapsHall.L[i];
    claps.R[i] = 0.85 * claps.R[i] + 0.5 * clapsHall.R[i];
  }
  level(claps, -25, (when(42.6) - tau0) * SR, (when(44.2) - tau0) * SR);
  const quiet = hush(tau0, len, SR, when(39.0), when(47.8));

  // ---- read the world at tau(t) -------------------------------------------------------------
  await note('varispeed');
  const pos = new Float64Array(NX);
  for (let i = 0; i < NX; i++) pos[i] = (tau[i] - tau0) * SR;
  const read = (p) => ({ L: readAt(p.L, pos), R: readAt(p.R, pos) });
  const P = read(dry);
  const C = read(near);
  const H = read(far);
  const A = read(action);
  const M = read(city);
  const Q = read(quiet);
  const Z = read(claps);

  // ---- slow motion ----------------------------------------------------------------------------
  await note('slow motion');
  const tauA = tau;
  const tauB = Float64Array.from(tau, (v) => v - tauEnc);
  const swap = new Float32Array(NX);
  const air = new Float32Array(NX);
  for (let i = 0; i < NX; i++) {
    const t = i / SR;
    swap[i] = smooth01((t - 38) / 4);
    const slowness = smooth01(-Math.log10(rate[i]) / 2.2);
    air[i] = 0.045 + 0.955 * slowness;
  }
  const rumble = airRumble({ tauA, tauB, mix: swap, rate, level: air });
  level(rumble, -27, 31 * SR, 34.5 * SR);

  const hero = [[82.41, 1, -0.25], [123.47, 0.45, 0.3], [164.81, 0.5, 0.1], [329.63, 0.1, -0.15]];
  const chord = [[65.41, 0.8, 0], [98.0, 0.6, -0.35], [130.81, 1, 0.3], [164.81, 0.55, -0.55], [196.0, 0.5, 0.55], [261.63, 0.22, 0]];
  const bed = partialBed({
    tau,
    rate,
    events: [
      { onset: 0, until: [0, 20 * SR], factor: 1000, attack: 0.0005, decay: 1.6, partials: hero },
      { onset: tauEnc, until: [25 * SR, NX], factor: 1000, attack: 0.0005, decay: 1.6, partials: hero },
      {
        onset: score.tauChord + 0.002, until: [27 * SR, 37 * SR], factor: 300, attack: 0.004, decay: 0.2,
        partials: chord, breath: { depth: 0.24, hz: 65.41 },
      },
    ],
  });
  level(bed, -25, 31 * SR, 34.5 * SR);
  // warmth without boom: nothing below the lowest note in use
  for (const ch of [rumble.L, rumble.R, bed.L, bed.R]) {
    filter(ch, biquad('hp', 46, 0.6));
    filter(ch, biquad('hp', 40, 0.9));
  }

  // ---- perspective and the mix ----------------------------------------------------------------
  await note('mix');
  const where = perspectiveTrack(cameraAt);
  const L = new Float32Array(NX);
  const R = new Float32Array(NX);
  let lpL = 0;
  let lpR = 0;
  const lp = 1 - Math.exp((-2 * Math.PI * 4800) / SR);
  let w = 0;
  let wNext = where(0);
  for (let i = 0; i < NX; i++) {
    if ((i & 127) === 0) {
      w = wNext;
      wNext = where((i + 128) / SR);
    }
    const v = w + ((wNext - w) * (i & 127)) / 128;
    const t = i / SR;
    const gP = 1 - 0.3 * v;
    const gC = 0.62 - 0.45 * v;
    const gH = 0.11 + 0.44 * v;
    const gA = 1 - 0.8 * v;
    let l = gP * P.L[i] + gC * C.L[i] + gA * A.L[i];
    let r = gP * P.R[i] + gC * C.R[i] + gA * A.R[i];
    // air between the stage and the seats softens the top
    lpL += lp * (l - lpL);
    lpR += lp * (r - lpR);
    l += (lpL - l) * 0.55 * v;
    r += (lpR - r) * 0.55 * v;
    // wide and close inside the case, narrower from the rows
    const mid = 0.5 * (l + r);
    const side = 0.5 * (l - r) * (1.12 - 0.3 * v);
    l = mid + side + gH * H.L[i];
    r = mid - side + gH * H.R[i];
    // the city under the music: fades as we leave it, swells with the crescendo
    const swell = 1 + 0.5 * smooth01((t - 25.5) / 1.6) * (1 - smooth01((t - 28.4) / 1.2));
    const gM = (1 - v) * swell;
    l += gM * M.L[i] + v * Q.L[i] + Z.L[i] + rumble.L[i] + bed.L[i];
    r += gM * M.R[i] + v * Q.R[i] + Z.R[i] + rumble.R[i] + bed.R[i];
    L[i] = l;
    R[i] = r;
  }

  // ---- close the loop -------------------------------------------------------------------------
  const left = L.slice(0, SAMPLES);
  const right = R.slice(0, SAMPLES);
  for (let i = 0; i < OVERLAP; i++) {
    const u = smooth01(i / OVERLAP);
    left[i] = u * L[i] + (1 - u) * L[SAMPLES + i];
    right[i] = u * R[i] + (1 - u) * R[SAMPLES + i];
  }

  // ---- master ---------------------------------------------------------------------------------
  await note('master');
  equalise(left);
  equalise(right);

  // ride the fader towards the loudness script, slowly enough that notes keep their shape
  const script = pchip(SCRIPT);
  const st = shortTerm(left, right, 1.2);
  const lift = integrated(left, right);
  const track = Float64Array.from(st, (v, i) => {
    const t = (i + 0.5) / 10;
    // script values are relative to the -14 LUFS programme
    const want = script(t) + (lift - TARGET_LUFS);
    return Math.max(-13, Math.min(9, (want - v) * 0.82));
  });
  const ride = smoothLoop(track, 0.55);
  applyGainTrack(left, right, ride);
  liftHero(left, right);

  // overall level, then the limiter; twice more to land on target
  let gain = TARGET_LUFS - integrated(left, right);
  const base = [left.slice(), right.slice()];
  let reduction = 0;
  for (let pass = 0; pass < 3; pass++) {
    const g = dB(gain);
    for (let i = 0; i < SAMPLES; i++) {
      left[i] = base[0][i] * g;
      right[i] = base[1][i] * g;
    }
    reduction = limit(left, right, CEILING);
    const miss = TARGET_LUFS - integrated(left, right);
    if (Math.abs(miss) < 0.15) break;
    gain += miss;
  }

  const result = { sampleRate: SR, channels: [left, right], left, right };
  if (options.stats) {
    result.stats = {
      lufs: integrated(left, right),
      truePeak: truePeak(left, right),
      limiter: reduction, // deepest gain reduction (dB), where, and seconds spent past 1 and 3 dB
      gain,
      ride: Array.from(ride),
    };
  }
  if (options.stems) {
    result.stems = { piano: P, action: A, hall: H, case: C, murmur: M, applause: Z, rumble, bed };
  }
  return result;
}
