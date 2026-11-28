// ASCENDANT showcase score - procedural cinematic music rendered OFFLINE in the browser (OfflineAudioContext), 48 kHz stereo -> 16-bit WAV (WP-I).
// Deterministic: all noise comes from the seeded RNG; no Math.random(), no wall clock.
//
//   const wav = await renderScoreWav({ seconds: 60, shots: director.shots, seed: 7 });   // Uint8Array (RIFF/WAVE)
//   shots: [{ id, t0, t1 }] - the score aligns hits / risers / chord changes with the shot list (unknown ids get a calm default).
import { mulberry32, hash32 } from '../core/rng.js';

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---- section styles keyed on shot id (see director.js SHOTS). Everything is expressed relative to the shot's own t0/t1. ----------------------------
// chords are MIDI note lists (D minor / D major world, 'ascendant' lift in the last third)
const CH = {
  Dm9: [38, 45, 50, 53, 57, 64], Bb: [34, 46, 53, 57, 62, 65], Gm: [43, 50, 55, 58, 62, 65], F: [41, 48, 53, 57, 60, 64], Am: [45, 52, 57, 60, 64, 67],
  Bbmaj7: [34, 46, 53, 57, 60, 65], Fadd9: [41, 53, 57, 60, 64, 67], Dmaj: [38, 50, 57, 62, 66, 69], A: [45, 52, 57, 61, 64, 69], Bm: [47, 54, 59, 62, 66, 69],
  G: [43, 50, 55, 59, 62, 66], Dadd9: [38, 50, 57, 62, 66, 71], Em9: [40, 47, 52, 59, 62, 66],
};
const STYLE = {
  hero:     { chords: ['Dm9'], pad: 0.9, cut: [260, 1800], pulse: 0, arp: 0, rumble: 0, sparkle: 0.5 },
  combat:   { chords: ['Dm9', 'Bb'], pad: 0.55, cut: [500, 2600], pulse: 0.9, arp: 0.5, rumble: 0, perc: 1, sparkle: 0 },
  warp:     { chords: ['Gm', 'Bb'], pad: 0.5, cut: [300, 4200], pulse: 0.4, arp: 0, rumble: 0.3, riser: 1, sparkle: 0 },
  arrive:   { chords: ['Bbmaj7', 'Fadd9'], pad: 0.95, cut: [900, 3000], pulse: 0, arp: 0.35, rumble: 0, sparkle: 0.8 },
  approach: { chords: ['Fadd9', 'Am'], pad: 0.85, cut: [700, 2400], pulse: 0.15, arp: 0.25, rumble: 0, sparkle: 0.4 },
  descent:  { chords: ['Gm', 'Bb', 'Dmaj'], pad: 0.8, cut: [300, 3400], pulse: 0.5, arp: 0, rumble: 1, riser: 0.7, sparkle: 0 },
  low:      { chords: ['Bm', 'G', 'Dadd9', 'A'], pad: 0.9, cut: [1200, 4800], pulse: 0.8, arp: 1, rumble: 0, sparkle: 0.6 },
  land:     { chords: ['Dadd9'], pad: 0.7, cut: [1500, 900], pulse: 0, arp: 0.2, rumble: 0, sparkle: 0.3 },
  title:    { chords: ['Dmaj'], pad: 1.0, cut: [900, 5200], pulse: 0, arp: 0, rumble: 0, sparkle: 1, finale: 1 },
};
STYLE.low2 = STYLE.low3 = STYLE.low4 = STYLE.low; // low-altitude montage cuts share one musical section
const DEFAULT_STYLE = { chords: ['Dm9'], pad: 0.6, cut: [400, 1800], pulse: 0, arp: 0, rumble: 0, sparkle: 0.2 };

// ---- buffers -----------------------------------------------------------------------------------------------------------------------------------------
function noiseBuffer(ctx, seconds, seed) {
  const n = Math.floor(seconds * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const r = mulberry32(hash32(seed, c)), d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; }
  return b;
}
/** Stereo impulse response: exponentially decaying noise that darkens over time (one-pole low-pass sweeping down). */
function impulse(ctx, seconds, seed, tau) {
  const sr = ctx.sampleRate, n = Math.floor(seconds * sr), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const r = mulberry32(hash32(seed, 'ir', c)), d = b.getChannelData(c); let y = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, a = 0.55 * Math.exp(-t / (seconds * 0.35)) + 0.06; // brightness decays
      y += a * ((r() * 2 - 1) - y);
      const pre = Math.min(1, t / 0.012); // soft pre-delay onset
      d[i] = y * Math.exp(-t / tau) * pre * 2.2;
    }
  }
  return b;
}

// ---- voices ------------------------------------------------------------------------------------------------------------------------------------------
function env(g, t, a, peak, hold, rel, floor = 0.0001) { // exp attack-ish / release envelope on a GainNode
  g.gain.setValueAtTime(floor, t);
  g.gain.exponentialRampToValueAtTime(Math.max(floor * 2, peak), t + Math.max(0.004, a));
  g.gain.setValueAtTime(Math.max(floor * 2, peak), t + a + hold);
  g.gain.exponentialRampToValueAtTime(floor, t + a + hold + rel);
}

class Voices {
  constructor(ctx, sends, noise) { this.ctx = ctx; this.dry = sends.dry; this.rev = sends.rev; this.delay = sends.delay; this.noise = noise; }
  out(node, { rev = 0.3, dly = 0, pan = 0 } = {}) {
    const c = this.ctx, p = c.createStereoPanner(); p.pan.value = pan; node.connect(p);
    p.connect(this.dry);
    if (rev > 0) { const g = c.createGain(); g.gain.value = rev; p.connect(g); g.connect(this.rev); }
    if (dly > 0) { const g = c.createGain(); g.gain.value = dly; p.connect(g); g.connect(this.delay); }
  }
  /** super-saw style pad voice: 3 detuned oscillators -> low-pass sweep -> envelope */
  padNote(t, dur, midi, { vol = 0.05, c0 = 400, c1 = 2000, atk = 1.2, rel = 1.6, type = 'sawtooth', det = 9, pan = 0, rev = 0.45 } = {}) {
    const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(c0, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, c1), t + dur);
    for (let k = -1; k <= 1; k++) { const o = c.createOscillator(); o.type = type; o.frequency.value = mtof(midi); o.detune.value = k * det; o.connect(f); o.start(t); o.stop(t + dur + rel + 0.1); }
    f.connect(g); env(g, t, atk, vol, Math.max(0, dur - atk), rel); this.out(g, { rev, pan });
  }
  sub(t, dur, midi, vol = 0.35) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator();
    o.type = 'sine'; o.frequency.value = mtof(midi); o2.type = 'triangle'; o2.frequency.value = mtof(midi);
    const g2 = c.createGain(); g2.gain.value = 0.18; o.connect(g); o2.connect(g2); g2.connect(g); o.start(t); o2.start(t); o.stop(t + dur + 0.3); o2.stop(t + dur + 0.3);
    env(g, t, 0.012, vol, dur * 0.25, dur * 0.75); this.out(g, { rev: 0.05 });
  }
  boom(t, vol = 0.9, len = 2.4) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.9); o.connect(g); o.start(t); o.stop(t + len);
    env(g, t, 0.006, vol, 0.12, len - 0.2); this.out(g, { rev: 0.35 });
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const f = c.createBiquadFilter(), ng = c.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.1); n.connect(f); f.connect(ng); n.start(t, 1.3); n.stop(t + 1.6);
    env(ng, t, 0.004, vol * 0.5, 0.03, 1.2); this.out(ng, { rev: 0.7, pan: 0 });
  }
  kick(t, vol = 0.55) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); o.connect(g); o.start(t); o.stop(t + 0.5);
    env(g, t, 0.003, vol, 0.04, 0.3); this.out(g, { rev: 0.06 });
  }
  taiko(t, vol = 0.5, midi = 38) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(mtof(midi) * 1.6, t); o.frequency.exponentialRampToValueAtTime(mtof(midi), t + 0.18); o.connect(g); o.start(t); o.stop(t + 1.5);
    env(g, t, 0.004, vol, 0.05, 1.1); this.out(g, { rev: 0.55 });
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const f = c.createBiquadFilter(), ng = c.createGain(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8;
    n.connect(f); f.connect(ng); n.start(t, 0.7); n.stop(t + 0.3); env(ng, t, 0.002, vol * 0.35, 0.01, 0.12); this.out(ng, { rev: 0.4 });
  }
  hat(t, vol = 0.08, pan = 0.2) {
    const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; n.loop = true; f.type = 'highpass'; f.frequency.value = 7200;
    n.connect(f); f.connect(g); n.start(t, 2.1); n.stop(t + 0.1); env(g, t, 0.002, vol, 0.004, 0.05); this.out(g, { rev: 0.12, pan });
  }
  pluck(t, midi, vol = 0.12, pan = 0, rev = 0.5, dly = 0.5) {
    const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(), o = c.createOscillator(), o2 = c.createOscillator();
    o.type = 'triangle'; o2.type = 'square'; o.frequency.value = o2.frequency.value = mtof(midi); o2.detune.value = 6;
    const g2 = c.createGain(); g2.gain.value = 0.18; f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.5);
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2); env(g, t, 0.004, vol, 0.02, 0.9); this.out(g, { rev, dly, pan });
  }
  bell(t, midi, vol = 0.07, pan = 0, dec = 3.2) { // glassy FM-ish sparkle
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain();
    o.frequency.value = mtof(midi); m.frequency.value = mtof(midi) * 3.01; mg.gain.setValueAtTime(mtof(midi) * 1.4, t); mg.gain.exponentialRampToValueAtTime(1, t + dec * 0.6);
    m.connect(mg); mg.connect(o.frequency); o.connect(g); o.start(t); m.start(t); o.stop(t + dec + 0.2); m.stop(t + dec + 0.2); env(g, t, 0.006, vol, 0.05, dec); this.out(g, { rev: 0.85, dly: 0.35, pan });
  }
  /** rising noise + tone sweep that ends exactly at t1 (the impact) */
  riser(t0, t1, vol = 0.3) {
    const c = this.ctx, d = t1 - t0, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; n.loop = true; f.type = 'bandpass'; f.Q.value = 3.5; f.frequency.setValueAtTime(180, t0); f.frequency.exponentialRampToValueAtTime(9500, t1);
    n.connect(f); f.connect(g); n.start(t0, 0.4); n.stop(t1 + 0.05);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t1 - 0.03); g.gain.linearRampToValueAtTime(0.0001, t1 + 0.04); this.out(g, { rev: 0.35 });
    const o = c.createOscillator(), og = c.createGain(), of = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t0); o.frequency.exponentialRampToValueAtTime(1760, t1);
    of.type = 'lowpass'; of.frequency.setValueAtTime(400, t0); of.frequency.exponentialRampToValueAtTime(7000, t1); o.connect(of); of.connect(og); o.start(t0); o.stop(t1 + 0.05);
    og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(vol * 0.35, t1 - 0.03); og.gain.linearRampToValueAtTime(0.0001, t1 + 0.04); this.out(og, { rev: 0.4 });
    void d;
  }
  /** continuous rumble (re-entry roar / engine bed): brown-ish noise through a moving low-pass */
  rumble(t0, t1, vol, f0, f1) {
    const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; n.loop = true;
    f.type = 'lowpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t0); f.frequency.linearRampToValueAtTime(f1, t1);
    n.connect(f); f.connect(g); n.start(t0, 3.3); n.stop(t1 + 1.5);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + (t1 - t0) * 0.5); g.gain.linearRampToValueAtTime(vol * 0.75, t1 - 0.3); g.gain.linearRampToValueAtTime(0.0001, t1 + 1.2); this.out(g, { rev: 0.2 });
  }
}

// ---- composition ------------------------------------------------------------------------------------------------------------------------------------
const BPM = 120, BEAT = 60 / BPM;

export async function renderScore({ seconds = 60, shots = null, seed = 1, sampleRate = 48000, tail = 0.5 } = {}) {
  const total = seconds + tail;
  const ctx = new OfflineAudioContext(2, Math.ceil(total * sampleRate), sampleRate);
  const noise = noiseBuffer(ctx, 4, seed);

  // buses: dry -> master ; reverb send ; ping-pong delay send
  const master = ctx.createGain(), comp = ctx.createDynamicsCompressor(), shaper = ctx.createWaveShaper();
  comp.threshold.value = -11; comp.knee.value = 14; comp.ratio.value = 2.0; comp.attack.value = 0.012; comp.release.value = 0.28;
  const curve = new Float32Array(2048); for (let i = 0; i < curve.length; i++) { const x = (i / (curve.length - 1)) * 2 - 1; curve[i] = Math.tanh(x * 1.25) / Math.tanh(1.25); }
  shaper.curve = curve; shaper.oversample = '2x';
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 32; hp.Q.value = 0.6; // nothing useful below ~32 Hz: keep the headroom for the music
  master.connect(hp); hp.connect(comp); comp.connect(shaper); shaper.connect(ctx.destination);
  const dry = ctx.createGain(); dry.gain.value = 0.9; dry.connect(master);
  const rev = ctx.createGain(), conv = ctx.createConvolver(); conv.buffer = impulse(ctx, 5.2, seed, 1.9); const revOut = ctx.createGain(); revOut.gain.value = 0.62;
  rev.connect(conv); conv.connect(revOut); revOut.connect(master);
  const dly = ctx.createGain(), dL = ctx.createDelay(1), dR = ctx.createDelay(1), fb = ctx.createGain(), dLP = ctx.createBiquadFilter(), merger = ctx.createChannelMerger(2);
  dL.delayTime.value = BEAT * 0.75; dR.delayTime.value = BEAT; fb.gain.value = 0.42; dLP.type = 'lowpass'; dLP.frequency.value = 3200;
  dly.connect(dLP); dLP.connect(dL); dL.connect(dR); dR.connect(fb); fb.connect(dL); dL.connect(merger, 0, 0); dR.connect(merger, 0, 1); merger.connect(revOut); merger.connect(master);
  const V = new Voices(ctx, { dry, rev, delay: dly }, noise);

  // master automation: soft fade-in, final fade-out
  const LEVEL = { hero: 0.62, combat: 1.0, warp: 0.9, arrive: 0.5, approach: 0.42, descent: 0.95, low: 0.8, low2: 0.84, low3: 0.86, low4: 0.8, land: 0.42, title: 0.7 };
  const lv = (id) => 0.9 * (LEVEL[id] != null ? LEVEL[id] : 0.7);
  const shots0 = (shots && shots.length ? shots : [{ id: 'hero', t0: 0, t1: seconds }]);
  master.gain.setValueAtTime(0.0001, 0); master.gain.exponentialRampToValueAtTime(Math.max(0.01, lv(shots0[0].id)), Math.min(2.4, shots0[0].t1 - 0.2));
  let lastLevel = lv(shots0[0].id);
  for (let i = 1; i < shots0.length; i++) { // ramp into each shot over 0.5 s (risers/hits are placed at the boundary), hold until just before the next
    const s = shots0[i], lvl = lv(s.id), t = Math.min(seconds - 3, s.t0 + 0.45);
    if (t <= 2.5) continue;
    master.gain.setValueAtTime(lastLevel, Math.max(2.45, s.t0 - 0.05)); master.gain.linearRampToValueAtTime(lvl, t); lastLevel = lvl;
  }
  const fo = Math.min(2.6, seconds * 0.3); // final fade-out ends exactly at the last frame; the reverb tail beyond it is trimmed by the muxer
  master.gain.setValueAtTime(lastLevel, seconds - fo); master.gain.exponentialRampToValueAtTime(0.0008, seconds - 0.04); master.gain.setValueAtTime(0, seconds);

  const list = (shots && shots.length ? shots : [{ id: 'hero', t0: 0, t1: seconds }]).map((s) => ({ id: s.id, t0: s.t0, t1: Math.min(s.t1, seconds) }));
  list.forEach((s, si) => {
    const st = STYLE[s.id] || DEFAULT_STYLE, d = s.t1 - s.t0, rng = mulberry32(hash32(seed, s.id, si));
    // 1. chord pads - one chord per ~3-4 s block inside the shot
    const blocks = Math.max(1, Math.round(d / (st.chords.length > 2 ? 3 : 4)));
    for (let b = 0; b < blocks; b++) {
      const t = s.t0 + (d * b) / blocks, bd = d / blocks, chord = CH[st.chords[b % st.chords.length]];
      const cut0 = st.cut[0] * (1 + b * 0.12), cut1 = st.cut[1] * (1 + b * 0.1);
      chord.forEach((m, k) => V.padNote(t, bd + 0.5, m + (k >= 4 && st.finale ? 12 : 0), { vol: (0.045 * st.pad) / (1 + k * 0.08), c0: cut0, c1: cut1, atk: Math.min(1.6, bd * 0.4), rel: 1.8, pan: (k - 2.5) * 0.18, type: k < 2 ? 'sawtooth' : 'triangle', det: 8 + k }));
      V.sub(t, bd + 0.2, chord[0] - 12 >= 24 ? chord[0] - 12 : chord[0], 0.18 * (0.4 + st.pad * 0.6));
    }
    // 2. pulse: sub + kick on beats, hats on offbeats
    if (st.pulse > 0) {
      const root = CH[st.chords[0]][0];
      for (let t = Math.ceil(s.t0 / BEAT) * BEAT; t < s.t1 - 0.01; t += BEAT) {
        const beat = Math.round(t / BEAT);
        V.sub(t, BEAT * 0.9, root - 12 + (beat % 8 === 6 ? 7 : 0), 0.16 * st.pulse);
        if (st.perc && beat % 2 === 0) V.kick(t, 0.5 * st.perc);
        if (st.perc) { V.hat(t + BEAT * 0.5, 0.07, 0.25); if (beat % 4 === 3) V.taiko(t + BEAT * 0.5, 0.3, 38); }
      }
    }
    // 3. arpeggio plucks (8ths) over the chord tones
    if (st.arp > 0) {
      const step = BEAT / 2; let n = 0;
      for (let t = Math.ceil(s.t0 / step) * step; t < s.t1 - 0.05; t += step, n++) {
        const blockIdx = Math.min(blocks - 1, Math.floor(((t - s.t0) / d) * blocks)), chord = CH[st.chords[blockIdx % st.chords.length]];
        const pat = [2, 3, 4, 5, 4, 3, 5, 4], m = chord[pat[n % pat.length]] + 12;
        if (rng() < 0.9) V.pluck(t, m, 0.075 * st.arp, ((n % 4) - 1.5) * 0.35, 0.55, 0.45);
      }
    }
    // 4. sparkle bells (sparse, random)
    if (st.sparkle > 0) {
      const chord = CH[st.chords[0]], cnt = Math.round(d * 0.4 * st.sparkle);
      for (let k = 0; k < cnt; k++) V.bell(s.t0 + 0.4 + rng() * (d - 0.8), chord[2 + Math.floor(rng() * 4)] + 24, 0.05 * st.sparkle, rng() * 1.6 - 0.8);
    }
    // 5. rumble bed (re-entry / warp)
    if (st.rumble > 0) V.rumble(s.t0, s.t1, 0.5 * st.rumble, 160, 900);
    // 6. riser into the NEXT shot (impact at its t0) + the impact itself
    if (st.riser) V.riser(Math.max(s.t0, s.t1 - Math.min(d, 4.0 * st.riser + 1.2)), s.t1, 0.34 * st.riser);
    if (si > 0) V.boom(s.t0, si === list.length - 1 ? 1.0 : 0.7);
    // 7. finale: big open chord + reversed-looking swell is the pad above; add a last low taiko and bell cascade
    if (st.finale) { V.taiko(s.t0 + 0.02, 0.6, 38); for (let k = 0; k < 6; k++) V.bell(s.t0 + 0.1 + k * 0.42, CH.Dmaj[2 + (k % 4)] + 24, 0.05, (k % 2 ? 0.5 : -0.5), 4.5); }
  });
  // opening: a soft low swell + one bell so the first second is not empty
  V.sub(0.2, 6, 26, 0.11);
  return ctx.startRendering();
}

/** 16-bit PCM WAV (TPDF dither, seeded) of an AudioBuffer. */
export function encodeWav(buf, seed = 1) {
  const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, bytes = n * ch * 2, out = new Uint8Array(44 + bytes), dv = new DataView(out.buffer);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + bytes, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, bytes, true);
  const r = mulberry32(hash32(seed, 'dither')), data = []; for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    const x = Math.max(-1, Math.min(1, data[c][i])) * 32767 + (r() - r());
    dv.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(x))), true); o += 2;
  }
  return out;
}

export async function renderScoreWav(opts = {}) {
  const buf = await renderScore(opts);
  return encodeWav(buf, opts.seed || 1);
}
