// The small honest sounds of a grand action, from kinematics.events, plus the faint shimmer of
// the duplex segments. Everything is made in piano real time (tau).
//
// knock/duplex go into the bridge groups (the soundboard radiates them); the rest is the
// action itself, heard close, in a stereo buffer panned by the key's place on the keyboard.
import { biquad, filter, noise, smooth01 } from './dsp.js';
import { rng } from '../core/rng.js';

const KEY_RETURN = 0.075; // s, as in kinematics

/** Short filtered noise with a soft attack and an exponential decay, rms about `amp`. */
function burst(r, sr, { attack, decay, lo, hi, amp }) {
  const n = Math.ceil((attack + decay * 5) * sr);
  const x = noise(r, n);
  if (lo) filter(x, biquad('hp', lo, 0.7, 0, sr));
  if (hi) {
    filter(x, biquad('lp', hi, 0.7, 0, sr));
    filter(x, biquad('lp', hi, 0.6, 0, sr));
  }
  const a = attack * sr;
  let peak = 1e-9;
  for (let i = 0; i < n; i++) {
    const env = i < a ? smooth01(i / a) : Math.exp(-(i - a) / (decay * sr));
    x[i] *= env * Math.min(1, (n - 1 - i) / 200);
    peak = Math.max(peak, Math.abs(x[i]));
  }
  for (let i = 0; i < n; i++) x[i] *= amp / peak;
  return x;
}

/** A few damped sines: the wooden knock of key, keybed or pedal work. */
function thud(sr, { freqs, decay, attack = 0.004, amp }) {
  const n = Math.ceil((attack + decay * 6) * sr);
  const x = new Float32Array(n);
  freqs.forEach((f, j) => {
    const d = decay / (1 + 0.6 * j);
    const g = amp / (1 + 0.9 * j);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      x[i] += g * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / d) * smooth01(t / attack);
    }
  });
  const fade = Math.min(n, 480);
  for (let i = 0; i < fade; i++) x[n - 1 - i] *= i / fade;
  return x;
}

function addAt(buf, at, x, gain) {
  const i0 = Math.round(at);
  const end = Math.min(x.length, buf.length - i0);
  for (let i = Math.max(0, -i0); i < end; i++) buf[i0 + i] += gain * x[i];
}

/**
 * Adds knocks and duplex tones into the bridge-force groups and returns the action noise as a
 * stereo pair covering the same tau span.
 */
export function mechanics(piano, groups, groupOf, tau0, length, sr) {
  const r = rng('mechanics');
  const L = new Float32Array(length);
  const R = new Float32Array(length);
  const keys = piano.layout.keys;
  const at = (tau) => (tau - tau0) * sr;
  const place = (note, tau, x, gain) => {
    const p = Math.max(-1, Math.min(1, (keys[note - 1]?.x ?? 0) / 640));
    const a = ((0.6 * p + 1) * Math.PI) / 4;
    addAt(L, at(tau), x, gain * Math.cos(a) * 1.35);
    addAt(R, at(tau), x, gain * Math.sin(a) * 1.35);
  };
  const both = (tau, x, gain, pan = 0) => {
    addAt(L, at(tau), x, gain * (1 - 0.3 * pan));
    addAt(R, at(tau), x, gain * (1 + 0.3 * pan));
  };

  const events = piano.kinematics.events;
  const dampers = []; // damper moves, bunched so the pedal's sixty-eight sound as one
  for (const e of events) {
    switch (e.type) {
      case 'strike': {
        // the blow also thumps the soundboard directly
        const v = Math.min(1.8, e.vel / 3);
        const x = burst(r, sr, { attack: 0.0025, decay: 0.007, lo: 130, hi: 1400 + 700 * v, amp: 1 });
        addAt(groups[groupOf(e.note)], at(e.tau), x, 2.4 * v ** 1.6);
        duplex(e, groups[groupOf(e.note)]);
        break;
      }
      case 'keyBed': {
        const v = Math.min(1.8, e.vel / 3);
        place(e.note, e.tau, thud(sr, { freqs: [96, 178, 322], decay: 0.022, amp: 1 }), 0.0075 * v ** 1.5);
        place(e.note, e.tau, burst(r, sr, { attack: 0.003, decay: 0.008, lo: 200, hi: 1100, amp: 1 }), 0.0045 * v ** 1.5);
        break;
      }
      case 'backcheck':
        place(e.note, e.tau, burst(r, sr, { attack: 0.004, decay: 0.009, lo: 450, hi: 1600, amp: 1 }), 0.0012 * Math.min(1.5, e.vel / 3));
        break;
      case 'keyRelease':
        place(e.note, e.tau + KEY_RETURN, thud(sr, { freqs: [130, 240], decay: 0.018, amp: 1 }), 0.0022);
        place(e.note, e.tau + KEY_RETURN, burst(r, sr, { attack: 0.005, decay: 0.016, lo: 160, hi: 800, amp: 1 }), 0.0018);
        break;
      case 'damperUp':
      case 'damperDown':
        dampers.push(e);
        break;
      case 'pedalDown':
      case 'pedalUp': {
        const down = e.type === 'pedalDown';
        if (e.pedal === 'soft') {
          // the whole action slides sideways: a low wooden rumble, then a soft stop
          both(e.tau, slide(r, sr, 0.24), down ? 0.03 : 0.022, down ? 0.5 : -0.5);
          both(e.tau + 0.17, thud(sr, { freqs: [58, 97, 156], decay: 0.05, attack: 0.008, amp: 1 }), down ? 0.012 : 0.009);
        } else {
          both(e.tau + 0.02, thud(sr, { freqs: [72, 139, 215], decay: 0.035, attack: 0.007, amp: 1 }), down ? 0.0065 : 0.004);
          both(e.tau + 0.01, burst(r, sr, { attack: 0.03, decay: 0.05, lo: 250, hi: 1300, amp: 1 }), 0.0016);
        }
        break;
      }
      default:
        break;
    }
  }

  for (const type of ['damperUp', 'damperDown']) {
    const list = dampers.filter((e) => e.type === type).sort((a, b) => a.tau - b.tau);
    for (let i = 0; i < list.length; ) {
      let j = i + 1;
      while (j < list.length && list[j].tau - list[i].tau < 0.006) j++;
      const count = j - i;
      const down = type === 'damperDown';
      const shape = { attack: down ? 0.008 : 0.012, decay: down ? 0.045 : 0.032, lo: down ? 180 : 320, hi: down ? 1000 : 1700, amp: 1 };
      const gain = (down ? 0.0023 : 0.0015) * Math.sqrt(count);
      if (count === 1) place(list[i].note, list[i].tau, burst(r, sr, shape), gain);
      else {
        // many felts at once: spread a few milliseconds and across the stereo field
        for (let c = 0; c < 6; c++) {
          both(list[i].tau + 0.014 * r(), burst(r, sr, { ...shape, decay: shape.decay * 1.8 }), gain / 2.4, r.range(-0.9, 0.9));
        }
      }
      i = j;
    }
  }

  /** Aliquot segments of the treble: a faint, short, consonant glint above the note. */
  function duplex(e, buf) {
    if (e.note < 53) return;
    const f1 = piano.physics.modes(e.note).f[0];
    const level = 0.2 * Math.min(1.6, e.vel / 3);
    for (const [mult, g, cents] of [[2, 1, 2.5], [3, 0.55, -3], [4, 0.35, 4]]) {
      const f = f1 * mult * 2 ** (cents / 1200);
      if (f < 1500 || f > 7600) continue;
      const i0 = Math.round(at(e.tau));
      const n = Math.round(0.42 * sr);
      const w = (2 * Math.PI * f) / sr;
      for (let i = 0; i < n && i0 + i < buf.length; i++) {
        const t = i / sr;
        const env = smooth01(t / 0.006) * Math.exp(-t * 17) * Math.min(1, (n - i) / 480);
        buf[i0 + i] += level * g * env * Math.sin(w * i);
      }
    }
  }

  return { L, R };
}

/** The una corda shift: band-limited rumble under a smooth swell. */
function slide(r, sr, seconds) {
  const n = Math.round(seconds * sr);
  const x = noise(r, n);
  filter(x, biquad('hp', 55, 0.7, 0, sr));
  filter(x, biquad('lp', 300, 0.8, 0, sr));
  filter(x, biquad('lp', 420, 0.6, 0, sr));
  let peak = 1e-9;
  for (let i = 0; i < n; i++) {
    const env = Math.sin((Math.PI * i) / (n - 1)) ** 2;
    // wooden grain: the slide judders a little
    x[i] *= env * (1 + 0.35 * Math.sin((2 * Math.PI * 27 * i) / sr));
    peak = Math.max(peak, Math.abs(x[i]));
  }
  for (let i = 0; i < n; i++) x[i] /= peak;
  return x;
}
