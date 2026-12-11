// One played note, from the same physics as the film: hammer and string, bridge force, the
// soundboard (radiate), the case and the hall (their impulse responses). Everything is in piano
// real time (tau); the worklet reads the result at the live clock's tau, so slow motion lowers it
// like tape. Pure: runs in a worker and in Node.
import { layout } from '../piano-data/layout.js';
import { Performance } from '../physics/performance.js';
import { PianoModel } from '../physics/strings.js';
import { Kinematics } from '../physics/kinematics.js';
import { radiate, caseIR, hallIR } from '../audio/index.js';
import { mechanics } from '../audio/mech.js';
import { convolveStereo, biquad, filter } from '../audio/dsp.js';

export const SR = 48000;
export const PRE = 0.005; // buffer starts this long (tau s) before the hammer touches
const GROUPS = 8;

/** Seconds of sound kept for a note: the bass rings longest. */
export const noteSeconds = (note) => (note <= 28 ? 7 : note <= 52 ? 5.5 : note <= 68 ? 4 : 3);

const xs = layout.notes.map((n) => n.bridge[0]);
const xMin = Math.min(...xs);
const xMax = Math.max(...xs);
const groupOf = (n) => Math.max(0, Math.min(GROUPS - 1, Math.floor(((xs[n - 1] - xMin) / (xMax - xMin)) * GROUPS)));

let irs = null;
const rooms = () => (irs ??= { cas: caseIR(), hall: hallIR() });

function place(dry, action, len) {
  const { cas, hall } = rooms();
  const inside = [new Float32Array(len), new Float32Array(len)];
  const send = [new Float32Array(len), new Float32Array(len)];
  for (let i = 0; i < len; i++) {
    inside[0][i] = dry.L[i] + action.L[i];
    inside[1][i] = dry.R[i] + action.R[i];
    send[0][i] = dry.L[i] + 0.3 * action.L[i];
    send[1][i] = dry.R[i] + 0.3 * action.R[i];
  }
  const near = convolveStereo(
    [{ x: inside[0], hl: cas.l, hr: null }, { x: inside[1], hl: null, hr: cas.r }],
    len,
  );
  for (const ch of send) filter(ch, biquad('hp', 130, 0.7));
  const l = new Float32Array(len);
  const r = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    l[i] = send[0][i] + 0.35 * send[1][i];
    r[i] = send[1][i] + 0.35 * send[0][i];
  }
  const far = convolveStereo([{ x: l, hl: hall.l, hr: null }, { x: r, hl: null, hr: hall.r }], len);
  // close: the soundboard, the case around it and the action itself
  for (let i = 0; i < len; i++) {
    near.L[i] = dry.L[i] + 0.62 * near.L[i] + action.L[i];
    near.R[i] = dry.R[i] + 0.62 * near.R[i] + action.R[i];
  }
  return [near.L, near.R, far.L, far.R];
}

/** Fade the end, then pack to 16 bits with one scale for all four channels. */
function pack(channels, fadeSeconds) {
  const len = channels[0].length;
  const fade = Math.min(len, Math.round(fadeSeconds * SR));
  let peak = 1e-9;
  for (const c of channels) {
    for (let i = 0; i < fade; i++) c[len - 1 - i] *= (i / fade) ** 2;
    for (let i = 0; i < len; i++) {
      const a = Math.abs(c[i]);
      if (a > peak) peak = a;
    }
  }
  const k = 32767 / peak;
  const data = channels.map((c) => {
    const out = new Int16Array(len);
    for (let i = 0; i < len; i++) out[i] = Math.round(c[i] * k);
    return out;
  });
  return { data, scale: peak / 32767, peak };
}

/** Damper decay (1/s) of a note resting on its strings; 0 where the piano has no damper. */
const betaCache = new Map();
export function damperBeta(note) {
  let b = betaCache.get(note);
  if (b === undefined) {
    const damper = layout.notes[note - 1].damper;
    if (!damper) b = 0;
    else b = new PianoModel(layout, new Performance(null), { live: false }).modes(note).damperAlpha[0];
    betaCache.set(note, b);
  }
  return b;
}

/**
 * {note, vel, soft, sustain} -> {data: [nearL, nearR, farL, farR] Int16, scale, beta}.
 * With `sustain` every damper is up, so the whole piano answers in sympathy; without it only the
 * top strings (which have none) and this note's own do.
 */
export function synthNote({ note, vel, soft = false, sustain = false }) {
  const seconds = noteSeconds(note);
  const perf = new Performance(null);
  if (soft) perf.setPedal('soft', 1, -10);
  if (sustain) perf.setPedal('sustain', 1, -10);
  perf.addStrike(note, vel, 0, { off: Infinity });
  const physics = new PianoModel(layout, perf, { live: false });
  physics._sync();
  physics._symInit(-0.05, Math.ceil((seconds + 0.3) / 0.01) + 8);
  const bridge = physics.bridgeSignal({ tau0: -PRE, tau1: seconds, sampleRate: SR, groups: GROUPS, maxFreq: 12000 });
  const forces = bridge.groups.map((g) => g.force);
  const len = bridge.length;
  const kinematics = new Kinematics(layout, perf);
  const action = mechanics({ layout, physics, kinematics, performance: perf }, forces, groupOf, -PRE, len, SR);
  const dry = radiate(forces, len);
  const out = pack(place(dry, action, len), 0.8);
  return { data: out.data, scale: out.scale, peak: out.peak, beta: damperBeta(note) };
}

/** The soft mechanical sound of a pedal going down or coming up. */
export function synthPedal({ name, down }) {
  const perf = new Performance(null);
  if (!down) perf.setPedal(name, 1, -5);
  perf.setPedal(name, down ? 1 : 0, 0);
  const len = Math.round(0.9 * SR);
  const forces = Array.from({ length: GROUPS }, () => new Float32Array(len));
  const kinematics = new Kinematics(layout, perf);
  const physics = new PianoModel(layout, perf, { live: false });
  const action = mechanics({ layout, physics, kinematics, performance: perf }, forces, groupOf, -PRE, len, SR);
  const dry = { L: new Float32Array(len), R: new Float32Array(len) };
  const out = pack(place(dry, action, len), 0.2);
  return { data: out.data, scale: out.scale, peak: out.peak, beta: 0 };
}
