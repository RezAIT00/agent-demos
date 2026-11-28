// ASCENDANT - WP-H shared procedural synthesis (pure WebAudio, no DOM / three / engine access). Used by BOTH
//   - src/audio/index.js   (real-time game audio, AudioContext)
//   - src/audio/offline.js (film soundtrack, OfflineAudioContext)
// Every recipe takes `a` = { ctx, rng, nW, nB, voices, send(dst, amount) } so the same code runs in either context.
import { Rng } from '../core/rng.js';

export const E4 = 1e-4;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ---------------------------------------------------------------------------------------------------------------------
// primitives (every envelope starts and ends at ~0 -> no clicks)
export function tone(a, p) {
  const c = a.ctx, t = p.t, o = c.createOscillator(), g = c.createGain();
  o.type = p.type || 'sine'; o.frequency.setValueAtTime(p.f0, t);
  if (p.f1) o.frequency.exponentialRampToValueAtTime(Math.max(1, p.f1), t + (p.fd ?? p.dur));
  if (p.detune) o.detune.value = p.detune;
  // a.subGain (film renderer: 0.55) scales pure sub-bass sines so low end never eats the headroom / loudness budget
  const atk = p.attack ?? 0.003, pk = (p.gain ?? 0.3) * ((!p.type || p.type === 'sine') && p.f0 < 140 ? (a.subGain ?? 1) : 1);
  g.gain.setValueAtTime(E4, t); g.gain.linearRampToValueAtTime(pk, t + atk); g.gain.exponentialRampToValueAtTime(E4, t + p.dur);
  let n = o;
  if (p.filter) { const f = c.createBiquadFilter(); f.type = p.filter.type || 'lowpass'; f.frequency.setValueAtTime(p.filter.f0, t); if (p.filter.f1) f.frequency.exponentialRampToValueAtTime(p.filter.f1, t + p.dur); f.Q.value = p.filter.q ?? 0.7; n.connect(f); n = f; }
  n.connect(g); g.connect(p.dst); o.start(t); o.stop(t + p.dur + 0.05);
  a.voices++; o.onended = () => { a.voices--; };
  return g;
}
export function noise(a, p) {
  const c = a.ctx, t = p.t, s = c.createBufferSource(), g = c.createGain();
  s.buffer = p.brown ? a.nB : a.nW; s.loop = true;
  let n = s;
  if (p.filter) { const f = c.createBiquadFilter(); f.type = p.filter.type || 'lowpass'; f.frequency.setValueAtTime(p.filter.f0, t); if (p.filter.f1) f.frequency.exponentialRampToValueAtTime(p.filter.f1, t + (p.filter.d ?? p.dur)); f.Q.value = p.filter.q ?? 0.7; n.connect(f); n = f; }
  n.connect(g);
  const pk = (p.gain ?? 0.4) * (p.brown ? (a.subGain ?? 1) : 1);
  g.gain.setValueAtTime(E4, t);
  if (p.swell) { g.gain.exponentialRampToValueAtTime(pk, t + p.dur * 0.92); g.gain.linearRampToValueAtTime(E4, t + p.dur); }
  else { g.gain.linearRampToValueAtTime(pk, t + (p.attack ?? 0.004)); g.gain.exponentialRampToValueAtTime(E4, t + p.dur); }
  g.connect(p.dst); s.start(t, a.rng.next() * 1.5); s.stop(t + p.dur + 0.05);
  a.voices++; s.onended = () => { a.voices--; };
  return g;
}
/** FM bell / shimmer */
export function fm(a, p) {
  const c = a.ctx, t = p.t, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
  car.frequency.setValueAtTime(p.f0, t); if (p.f1) car.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);
  mod.frequency.value = p.f0 * (p.ratio ?? 1.5); mg.gain.setValueAtTime(p.f0 * (p.index ?? 2), t); mg.gain.exponentialRampToValueAtTime(1, t + p.dur);
  mod.connect(mg); mg.connect(car.frequency); car.connect(g);
  g.gain.setValueAtTime(E4, t); g.gain.linearRampToValueAtTime(p.gain ?? 0.2, t + 0.004); g.gain.exponentialRampToValueAtTime(E4, t + p.dur);
  g.connect(p.dst); car.start(t); mod.start(t); car.stop(t + p.dur + 0.05); mod.stop(t + p.dur + 0.05);
  a.voices++; car.onended = () => { a.voices--; };
}

/** seeded white / brown noise loop buffer (2.6 s) */
export function makeNoiseBuffer(ctx, brown) {
  const n = (ctx.sampleRate * 2.6) | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), r = new Rng(brown ? 7 : 3); let last = 0;
  for (let i = 0; i < n; i++) { const w = r.next() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.4; } else d[i] = w; }
  return b;
}
/** seeded stereo exponential-decay reverb impulse */
export function makeImpulse(ctx, sec, decay, seed = 99) {
  const n = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(2, n, ctx.sampleRate), r = new Rng(seed);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (r.next() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 400 ? i / 400 : 1); }
  return b;
}

// ---------------------------------------------------------------------------------------------------------------------
// one-shot sound effects: (a, t, o, dst) -> schedules nodes. o.rate = pitch multiplier, o.gain = loudness multiplier
export const SFX = {
  laser(a, t, o, dst) {
    const r = (o.rate || 1) * (0.94 + a.rng.next() * 0.12), g = o.gain ?? 1;
    tone(a, { t, dst, type: 'sawtooth', f0: 1900 * r, f1: 210 * r, dur: 0.16, gain: 0.26 * g, filter: { type: 'lowpass', f0: 5200, f1: 900, q: 2 } });
    tone(a, { t, dst, type: 'square', f0: 760 * r, f1: 95 * r, dur: 0.13, gain: 0.12 * g });
    noise(a, { t, dst, dur: 0.035, gain: 0.16 * g, filter: { type: 'bandpass', f0: 3600, q: 0.8 } });
  },
  lance(a, t, o, dst) {
    const g = o.gain ?? 1;
    tone(a, { t, dst, type: 'sawtooth', f0: 1100, f1: 55, dur: 0.34, gain: 0.3 * g, filter: { type: 'lowpass', f0: 4200, f1: 280, q: 3 } });
    tone(a, { t, dst, type: 'square', f0: 320, f1: 38, dur: 0.3, gain: 0.14 * g });
    tone(a, { t, dst, type: 'sine', f0: 95, f1: 34, dur: 0.38, gain: 0.55 * g });
    noise(a, { t, dst, dur: 0.1, gain: 0.3 * g, filter: { type: 'bandpass', f0: 1400, q: 0.8 } });
    a.send(dst, 0.3);
  },
  hit_confirm(a, t, o, dst) { const sh = !!o.shield; tone(a, { t, dst, type: 'triangle', f0: sh ? 2800 : 1900, f1: sh ? 3400 : 2500, dur: 0.05, gain: 0.07 * (o.gain ?? 1) }); },
  laser_enemy(a, t, o, dst) {
    const r = (o.rate || 1) * (0.92 + a.rng.next() * 0.16), g = o.gain ?? 1;
    tone(a, { t, dst, type: 'sawtooth', f0: 640 * r, f1: 150 * r, dur: 0.22, gain: 0.22 * g, filter: { type: 'lowpass', f0: 2600, f1: 500, q: 3 } });
    fm(a, { t, dst, f0: 330 * r, f1: 120 * r, ratio: 1.41, index: 3, dur: 0.2, gain: 0.1 * g });
  },
  missile(a, t, o, dst) {
    const g = o.gain ?? 1;
    noise(a, { t, dst, dur: 1.1, gain: 0.5 * g, attack: 0.05, filter: { type: 'bandpass', f0: 350, f1: 2600, q: 1.1 } });
    tone(a, { t, dst, type: 'sine', f0: 140, f1: 48, dur: 0.35, gain: 0.5 * g });
    tone(a, { t, dst, type: 'sawtooth', f0: 220, f1: 900, dur: 0.9, gain: 0.07 * g, filter: { type: 'lowpass', f0: 800, f1: 3000 } });
  },
  explosion(a, t, o, dst) {
    const s = clamp(o.size ?? 1, 0.3, 4), g = o.gain ?? 1, dur = 0.7 + 0.8 * s;
    noise(a, { t, dst, dur, gain: 0.85 * g, attack: 0.003, filter: { type: 'lowpass', f0: 5600, f1: 140, q: 0.8 } });
    noise(a, { t, dst, brown: true, dur: dur * 1.3, gain: 0.9 * g, attack: 0.006, filter: { type: 'lowpass', f0: 320, f1: 60 } });
    tone(a, { t, dst, type: 'sine', f0: 92, f1: 26, dur: 0.9 * s + 0.3, gain: 0.95 * g });
    for (let i = 0; i < 4; i++) noise(a, { t: t + 0.04 + i * 0.07 * s * a.rng.next() + i * 0.03, dst, dur: 0.12, gain: 0.25 * g, filter: { type: 'highpass', f0: 2400, q: 0.6 } });
    a.send(dst, 0.3 + 0.1 * s, t, dur);
  },
  hit(a, t, o, dst) {
    const g = o.gain ?? 1;
    noise(a, { t, dst, dur: 0.14, gain: 0.55 * g, filter: { type: 'lowpass', f0: 2200, f1: 400 } });
    tone(a, { t, dst, type: 'sine', f0: 118, f1: 48, dur: 0.22, gain: 0.7 * g });
    fm(a, { t, dst, f0: 540, ratio: 2.76, index: 1.2, dur: 0.28, gain: 0.1 * g });
  },
  shield_hit(a, t, o, dst) {
    const g = o.gain ?? 1;
    tone(a, { t, dst, type: 'sine', f0: 2000, f1: 640, dur: 0.22, gain: 0.3 * g });
    fm(a, { t, dst, f0: 880, f1: 520, ratio: 1.5, index: 4, dur: 0.35, gain: 0.16 * g });
    noise(a, { t, dst, dur: 0.1, gain: 0.18 * g, filter: { type: 'highpass', f0: 3000 } });
    a.send(dst, 0.35, t, 0.5);
  },
  shield_down(a, t, o, dst) { tone(a, { t, dst, type: 'sawtooth', f0: 900, f1: 55, dur: 0.9, gain: 0.3, filter: { type: 'lowpass', f0: 5000, f1: 180, q: 4 } }); noise(a, { t, dst, dur: 0.6, gain: 0.25, filter: { type: 'bandpass', f0: 2500, f1: 200, q: 1 } }); a.send(dst, 0.4, t, 1.2); },
  shield_up(a, t, o, dst) { tone(a, { t, dst, type: 'triangle', f0: 120, f1: 960, dur: 0.7, gain: 0.26, attack: 0.15, filter: { type: 'lowpass', f0: 600, f1: 5000 } }); fm(a, { t: t + 0.55, dst, f0: 1320, ratio: 2, index: 1.5, dur: 0.5, gain: 0.12 }); a.send(dst, 0.4, t, 1.2); },
  loot(a, t, o, dst) {
    const r = o.rate || 1;
    [0, 4, 7, 12].forEach((s, i) => tone(a, { t: t + i * 0.05, dst, type: 'triangle', f0: mtof(81 + s) * r, dur: 0.32, gain: 0.16 }));
    a.send(dst, 0.35, t, 0.8);
  },
  upgrade(a, t, o, dst) {
    [0, 4, 7, 12, 16].forEach((s, i) => { tone(a, { t: t + i * 0.07, dst, type: 'sawtooth', f0: mtof(60 + s), dur: 1.3, gain: 0.09, attack: 0.04, filter: { type: 'lowpass', f0: 500, f1: 4200, q: 1 } }); tone(a, { t: t + i * 0.07, dst, type: 'sine', f0: mtof(84 + s), dur: 0.7, gain: 0.09 }); });
    noise(a, { t, dst, dur: 0.9, gain: 0.12, swell: true, filter: { type: 'highpass', f0: 4000 } });
    a.send(dst, 0.5, t, 2);
  },
  deny(a, t, o, dst) { tone(a, { t, dst, type: 'square', f0: 150, dur: 0.09, gain: 0.16, filter: { f0: 900 } }); tone(a, { t: t + 0.12, dst, type: 'square', f0: 110, dur: 0.12, gain: 0.16, filter: { f0: 700 } }); },
  ui_hover(a, t, o, dst) { tone(a, { t, dst, type: 'triangle', f0: 2600, f1: 2200, dur: 0.035, gain: 0.05 }); },
  ui_click(a, t, o, dst) { tone(a, { t, dst, type: 'triangle', f0: 1100, f1: 1900, dur: 0.07, gain: 0.14 }); tone(a, { t: t + 0.04, dst, type: 'sine', f0: 2800, dur: 0.1, gain: 0.06 }); a.send(dst, 0.2, t, 0.3); },
  ui_back(a, t, o, dst) { tone(a, { t, dst, type: 'triangle', f0: 1700, f1: 800, dur: 0.09, gain: 0.12 }); },
  ui_open(a, t, o, dst) { tone(a, { t, dst, type: 'sawtooth', f0: 300, f1: 1500, dur: 0.22, gain: 0.08, attack: 0.03, filter: { f0: 500, f1: 4500, q: 1 } }); fm(a, { t: t + 0.12, dst, f0: 1800, ratio: 2, index: 1, dur: 0.25, gain: 0.07 }); a.send(dst, 0.3, t, 0.6); },
  ui_close(a, t, o, dst) { tone(a, { t, dst, type: 'sawtooth', f0: 1500, f1: 280, dur: 0.18, gain: 0.07, filter: { f0: 4000, f1: 500, q: 1 } }); },
  warp_charge(a, t, o, dst) {
    tone(a, { t, dst, type: 'sawtooth', f0: 55, f1: 880, dur: 2.2, fd: 2.2, gain: 0.3, attack: 1.2, filter: { f0: 160, f1: 6000, q: 3 } });
    tone(a, { t, dst, type: 'sine', f0: 110, f1: 1760, dur: 2.2, gain: 0.2, attack: 1.4 });
    noise(a, { t, dst, dur: 2.2, gain: 0.35, swell: true, filter: { type: 'bandpass', f0: 300, f1: 5000, d: 2.2, q: 0.9 } });
    a.send(dst, 0.35, t, 3);
  },
  warp_jump(a, t, o, dst) {
    noise(a, { t, dst, dur: 2.2, gain: 0.8, attack: 0.02, filter: { type: 'bandpass', f0: 4800, f1: 120, q: 0.7 } });
    tone(a, { t, dst, type: 'sine', f0: 140, f1: 22, dur: 2.2, gain: 1.0 });
    tone(a, { t, dst, type: 'sawtooth', f0: 3000, f1: 60, dur: 1.6, gain: 0.18, filter: { f0: 6000, f1: 200, q: 2 } });
    a.send(dst, 0.6, t, 3.2);
  },
  warp_arrive(a, t, o, dst) {
    noise(a, { t, dst, dur: 1.1, gain: 0.6, swell: true, filter: { type: 'bandpass', f0: 200, f1: 3500, d: 1.1, q: 0.8 } });
    tone(a, { t: t + 1.05, dst, type: 'sine', f0: 100, f1: 34, dur: 1.4, gain: 0.9 });
    noise(a, { t: t + 1.05, dst, dur: 1.2, gain: 0.5, filter: { type: 'lowpass', f0: 3000, f1: 150 } });
    a.send(dst, 0.6, t, 3.5);
  },
  touchdown(a, t, o, dst) { tone(a, { t, dst, type: 'sine', f0: 80, f1: 34, dur: 0.5, gain: 0.8 }); noise(a, { t, dst, dur: 0.35, gain: 0.5, filter: { type: 'lowpass', f0: 900, f1: 120 } }); noise(a, { t: t + 0.1, dst, dur: 0.7, gain: 0.12, filter: { type: 'highpass', f0: 4500 } }); },
  gear(a, t, o, dst) { tone(a, { t, dst, type: 'square', f0: 170, f1: 230, dur: 0.9, gain: 0.07, filter: { f0: 700 } }); tone(a, { t: t + 0.9, dst, type: 'sine', f0: 90, f1: 50, dur: 0.15, gain: 0.5 }); noise(a, { t: t + 0.9, dst, dur: 0.12, gain: 0.3, filter: { f0: 1200 } }); },
  alarm(a, t, o, dst) { for (let i = 0; i < 3; i++) { tone(a, { t: t + i * 0.28, dst, type: 'square', f0: 880, dur: 0.12, gain: 0.1, filter: { f0: 2400 } }); tone(a, { t: t + i * 0.28 + 0.13, dst, type: 'square', f0: 660, dur: 0.12, gain: 0.1, filter: { f0: 2400 } }); } },
  boost(a, t, o, dst) { noise(a, { t, dst, dur: 0.8, gain: 0.45, attack: 0.08, filter: { type: 'bandpass', f0: 300, f1: 3200, q: 0.8 } }); tone(a, { t, dst, type: 'sawtooth', f0: 70, f1: 280, dur: 0.7, gain: 0.14, filter: { f0: 600, f1: 2400 } }); },
  scan(a, t, o, dst) { tone(a, { t, dst, type: 'sine', f0: 1600, dur: 0.9, gain: 0.12 }); fm(a, { t: t + 0.02, dst, f0: 2400, ratio: 1.5, index: 0.8, dur: 0.6, gain: 0.06 }); a.send(dst, 0.7, t, 2); },
  player_destroyed(a, t, o, dst) { SFX.explosion(a, t, { size: 3.2, gain: 1.2 }, dst); tone(a, { t: t + 0.1, dst, type: 'sawtooth', f0: 400, f1: 30, dur: 2.5, gain: 0.25, filter: { f0: 3000, f1: 80, q: 3 } }); },

  // ---- cinematic sound design (film) -------------------------------------------------------------------------------
  /** rising swell (o.dur seconds) that peaks at t + dur: noise sweep + saw/sine glide; put the hit at t + dur */
  riser(a, t, o, dst) {
    const g = o.gain ?? 1, dur = o.dur ?? 2.4, hi = o.hi ?? 9000;
    noise(a, { t, dst, dur, gain: 0.5 * g, swell: true, filter: { type: 'bandpass', f0: 250, f1: hi, d: dur, q: 0.9 } });
    noise(a, { t, dst, dur, gain: 0.16 * g, swell: true, filter: { type: 'highpass', f0: 2500, f1: 9000, d: dur, q: 0.6 } });
    tone(a, { t, dst, type: 'sawtooth', f0: 110, f1: 880, dur, fd: dur, gain: 0.12 * g, attack: dur * 0.96, filter: { type: 'lowpass', f0: 300, f1: 7000, q: 2 } });
    tone(a, { t, dst, type: 'sine', f0: 220, f1: 1760, dur, gain: 0.1 * g, attack: dur * 0.96 });
    a.send(dst, 0.45);
  },
  /** big cinematic boom: sub + body thump + noise burst + long tail */
  impact(a, t, o, dst) {
    const g = o.gain ?? 1;
    tone(a, { t, dst, type: 'sine', f0: 64, f1: 26, dur: 2.6, gain: 0.95 * g });
    tone(a, { t, dst, type: 'sine', f0: 120, f1: 44, dur: 0.7, gain: 0.6 * g });
    noise(a, { t, dst, dur: 1.5, gain: 0.7 * g, attack: 0.003, filter: { type: 'lowpass', f0: 7000, f1: 160, q: 0.7 } });
    noise(a, { t, dst, brown: true, dur: 2.6, gain: 0.8 * g, attack: 0.006, filter: { type: 'lowpass', f0: 260, f1: 45 } });
    noise(a, { t: t + 0.01, dst, dur: 0.9, gain: 0.14 * g, filter: { type: 'highpass', f0: 5000 } });
    a.send(dst, 0.7);
  },
  impact_soft(a, t, o, dst) {
    const g = o.gain ?? 1;
    tone(a, { t, dst, type: 'sine', f0: 80, f1: 34, dur: 1.5, gain: 0.6 * g });
    noise(a, { t, dst, dur: 0.9, gain: 0.35 * g, attack: 0.004, filter: { type: 'lowpass', f0: 3200, f1: 140, q: 0.7 } });
    noise(a, { t, dst, brown: true, dur: 1.6, gain: 0.45 * g, attack: 0.008, filter: { type: 'lowpass', f0: 220, f1: 50 } });
    a.send(dst, 0.55);
  },
  sub_drop(a, t, o, dst) {
    const g = o.gain ?? 1;
    tone(a, { t, dst, type: 'sine', f0: 90, f1: 24, dur: 2.0, gain: 0.85 * g });
    noise(a, { t, dst, brown: true, dur: 1.6, gain: 0.5 * g, attack: 0.01, filter: { type: 'lowpass', f0: 200, f1: 40 } });
    a.send(dst, 0.4);
  },
  /** slow sub swell used as the film's opening bed */
  sub_swell(a, t, o, dst) {
    const g = o.gain ?? 1, dur = o.dur ?? 6.5;
    tone(a, { t, dst, type: 'sine', f0: 34, f1: 46, dur, gain: 0.42 * g, attack: dur * 0.5 });
    noise(a, { t, dst, brown: true, dur, gain: 0.25 * g, swell: true, filter: { type: 'lowpass', f0: 140, f1: 260, d: dur, q: 0.6 } });
    a.send(dst, 0.35);
  },
  /** fly-by: noise sweep up then down */
  whoosh(a, t, o, dst) {
    const g = o.gain ?? 1, d = o.dur ?? 0.9;
    noise(a, { t, dst, dur: d * 0.5, gain: 0.45 * g, swell: true, filter: { type: 'bandpass', f0: 300, f1: 3200, d: d * 0.5, q: 0.8 } });
    noise(a, { t: t + d * 0.48, dst, dur: d * 0.7, gain: 0.4 * g, attack: 0.02, filter: { type: 'bandpass', f0: 3200, f1: 260, d: d * 0.7, q: 0.8 } });
  },
  /** objective complete: bright major arpeggio over a soft sub chord */
  mission_complete(a, t, o, dst) {
    const g = o.gain ?? 1;
    [0, 4, 7, 12, 16].forEach((s, i) => {
      tone(a, { t: t + i * 0.09, dst, type: 'triangle', f0: mtof(72 + s), dur: 1.0, gain: 0.16 * g });
      fm(a, { t: t + i * 0.09, dst, f0: mtof(84 + s), ratio: 2, index: 0.8, dur: 0.8, gain: 0.05 * g });
    });
    tone(a, { t, dst, type: 'sine', f0: mtof(48), dur: 1.8, gain: 0.22 * g, attack: 0.02 });
    tone(a, { t, dst, type: 'sine', f0: mtof(55), dur: 1.8, gain: 0.14 * g, attack: 0.02 });
    a.send(dst, 0.6);
  },
};
export const COOL = { laser: 0.035, laser_enemy: 0.06, hit: 0.07, shield_hit: 0.07, hit_confirm: 0.05, explosion: 0.03, ui_hover: 0.04, loot: 0.05, deny: 0.15 };

// ---------------------------------------------------------------------------------------------------------------------
// continuous layers: engine drone + atmosphere. Targets are pure functions so real-time (setTargetAtTime) and offline (ramps from curves) agree.
export function engineTargets(throttle = 0, speed = 0, boost = 0, on = true, cruise = 0) {
  const th = clamp(throttle, 0, 1), b = boost ? 1 : 0, cr = clamp(cruise, 0, 1), f = 38 + 56 * th + 30 * b + 10 * cr;
  return {
    f, f2: f * 1.498, f3: f * 0.5, lp: 150 + 1500 * Math.pow(th, 1.3) + 1200 * b + 1800 * cr,
    out: on ? 0.03 + 0.26 * th + 0.1 * b + 0.1 * cr : 0, rum: on ? 0.12 + 0.4 * th + 0.2 * cr : 0, hiss: on ? 0.012 + 0.07 * th * (1 + b) + 0.05 * cr : 0, hissF: 2600 + 2600 * b + 1500 * cr,
  };
}
export function atmoTargets(density = 0, speed = 0, heat = 0) {
  const d = clamp(density, 0, 1), sp = clamp(speed / 450, 0, 1.6);
  return { wind: d * sp * 0.55, windF: 260 + 900 * sp * (0.4 + d), heat: clamp(heat, 0, 1) * 0.55 };
}

// ---------------------------------------------------------------------------------------------------------------------
// adaptive music
export const Q = { min: [0, 3, 7, 10], maj: [0, 4, 7, 11], sus2: [0, 2, 7, 12], min9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14] };
export const MOODS = {
  space:  { bpm: 60,  root: 40, bars: 2, prog: [[0, 'min9'], [-4, 'maj9'], [3, 'sus2'], [-2, 'sus2']], cut: 1100, pad: 0.8, arp: 0.28, bass: 0, perc: 0, arpEvery: 4, wave: 'sine' },
  calm:   { bpm: 54,  root: 40, bars: 2, prog: [[0, 'min9'], [-4, 'maj9'], [3, 'sus2'], [-2, 'sus2']], cut: 800,  pad: 0.7, arp: 0.0,  bass: 0, perc: 0, arpEvery: 8, wave: 'sine' },
  atmo:   { bpm: 76,  root: 50, bars: 2, prog: [[0, 'maj9'], [7, 'sus2'], [9, 'min9'], [5, 'maj9']], cut: 2200, pad: 0.7, arp: 0.38, bass: 0.35, perc: 0.0, arpEvery: 2, wave: 'triangle' },
  combat: { bpm: 132, root: 40, bars: 1, prog: [[0, 'min'], [-4, 'maj'], [3, 'maj'], [-2, 'maj']], cut: 1800, pad: 0.4, arp: 0.42, bass: 0.7, perc: 0.8, arpEvery: 1, wave: 'sawtooth' },
};
export const MUSIC_LAYER_GAIN = { pad: 0.55, arp: 0.5, bass: 0.7, perc: 0.8 };
export const ARP = [0, 2, 1, 3, 2, 4, 3, 1, 0, 3, 2, 4, 1, 3, 2, 0];

/** schedule everything the music plays on 16th-note `step` at time t. L = { pad, arp, bass, perc } layer gain nodes. */
export function musicStep(a, L, step, t, M, sd) {
  const c = a.ctx, barSteps = 16 * M.bars, ci = ((step / barSteps) | 0) % M.prog.length, [off, q] = M.prog[ci], tpl = Q[q], root = M.root + off;
  if (step % barSteps === 0) {
    const dur = barSteps * sd, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = M.cut; lp.Q.value = 0.4;
    const g = c.createGain(); g.gain.setValueAtTime(E4, t); g.gain.linearRampToValueAtTime(0.5, t + Math.min(2.2, dur * 0.4)); g.gain.setValueAtTime(0.5, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(E4, t + dur + 2.6);
    lp.connect(g); g.connect(L.pad);
    for (const n of tpl) for (const dt of [-7, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(root + 12 + n); o.detune.value = dt; const og = c.createGain(); og.gain.value = 0.11; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 2.8); }
    const sub = c.createOscillator(); sub.type = 'sine'; sub.frequency.value = mtof(root); const sg = c.createGain(); sg.gain.value = 0.4 * (a.subGain ?? 1); sub.connect(sg); sg.connect(lp); sub.start(t); sub.stop(t + dur + 2.8);
  }
  const s16 = step % 16;
  if (M.arp > 0 && step % M.arpEvery === 0) {
    const idx = ARP[(step / M.arpEvery | 0) % ARP.length] % tpl.length, oct = 24 + (((step / M.arpEvery | 0) % 8) > 5 ? 12 : 0);
    const f = mtof(root + oct + tpl[idx]);
    const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter(); o.type = M.wave; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 3500;
    g.gain.setValueAtTime(E4, t); g.gain.linearRampToValueAtTime(0.16, t + 0.005); g.gain.exponentialRampToValueAtTime(E4, t + sd * M.arpEvery * 2.4); o.connect(fl); fl.connect(g); g.connect(L.arp); o.start(t); o.stop(t + sd * M.arpEvery * 2.4 + 0.05);
  }
  if (M.bass > 0 && (M.bpm > 100 ? s16 % 2 === 0 : s16 % 8 === 0)) {
    const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = mtof(root + (M.bpm > 100 && s16 % 8 === 6 ? 12 : 0)); fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(140, t + sd * 1.8);
    g.gain.setValueAtTime(E4, t); g.gain.linearRampToValueAtTime(0.32, t + 0.008); g.gain.exponentialRampToValueAtTime(E4, t + sd * (M.bpm > 100 ? 1.9 : 7)); o.connect(fl); fl.connect(g); g.connect(L.bass); o.start(t); o.stop(t + sd * 8 + 0.05);
  }
  if (M.perc > 0) {
    const kick = s16 === 0 || s16 === 8 || s16 === 10, snare = s16 === 4 || s16 === 12, hat = s16 % 2 === 1 || s16 % 4 === 2;
    if (kick) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); g.gain.setValueAtTime(0.9 * (a.subGain ?? 1), t); g.gain.exponentialRampToValueAtTime(E4, t + 0.22); o.connect(g); g.connect(L.perc); o.start(t); o.stop(t + 0.25); }
    if (snare) { noise(a, { t, dst: L.perc, dur: 0.16, gain: 0.45, filter: { type: 'bandpass', f0: 1900, q: 0.9 } }); tone(a, { t, dst: L.perc, type: 'triangle', f0: 210, f1: 140, dur: 0.1, gain: 0.3 }); }
    if (hat) noise(a, { t, dst: L.perc, dur: s16 % 4 === 2 ? 0.07 : 0.03, gain: s16 % 4 === 2 ? 0.2 : 0.1, filter: { type: 'highpass', f0: 7000, q: 0.6 } });
  }
}
