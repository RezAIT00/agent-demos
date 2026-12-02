// ---------------------------------------------------------------------------------------------
// AUDIO. Everything is synthesised with Web Audio: foley for every material family, creature
// voices, layered ambience that follows biome, weather, depth and time of day, reverb that
// follows the shape of the space, and a set of original themes that every Lens arranges in its
// own voice. The same graph code runs live and in an OfflineAudioContext for the trailer.
// ---------------------------------------------------------------------------------------------
const MIDI = (n) => 440 * Math.pow(2, (n - 69) / 12);
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], mixo: [0, 2, 4, 5, 7, 9, 10], harmMinor: [0, 2, 3, 5, 7, 8, 11], whole: [0, 2, 4, 6, 8, 10, 12] };
const scaleNote = (th, deg) => { const S = SCALES[th.scale], n = S.length, o = Math.floor(deg / n), k = ((deg % n) + n) % n; return th.root + S[k] + 12 * o; };
const chordOf = (th, deg, seventh) => { const a = [0, 2, 4]; if (seventh) a.push(6); return a.map(i => scaleNote(th, deg + i)); };

// ---- themes: original material arranged per Lens -------------------------------------------------
// prog: scale degree of the chord root for each bar of an eight bar loop; motif: [degree, beats]
const THEMES = {
  main: { root: 57, scale: 'mixo', bpm: 76, prog: [0, 4, 5, 3, 0, 4, 3, 4], motifA: [[4, 1.5], [5, 0.5], [4, 1], [2, 1]], motifB: [[2, 1], [4, 1], [7, 2]], density: 0.8, mood: 'warm' },
  explore: { root: 60, scale: 'lydian', bpm: 68, prog: [0, 3, 1, 4, 0, 5, 3, 1], motifA: [[2, 2], [4, 1], [6, 1]], motifB: [[4, 1.5], [3, 0.5], [2, 2]], density: 0.5, mood: 'wide' },
  cave: { root: 50, scale: 'phrygian', bpm: 52, prog: [0, 0, 1, 0, 0, 4, 1, 0], motifA: [[0, 2], [1, 1], [0, 1]], motifB: [[4, 3], [3, 1]], density: 0.3, mood: 'dark' },
  village: { root: 62, scale: 'major', bpm: 104, prog: [0, 3, 4, 0, 5, 3, 4, 0], motifA: [[4, 0.5], [5, 0.5], [7, 1], [5, 0.5], [4, 0.5], [2, 1]], motifB: [[7, 0.5], [9, 0.5], [7, 1], [4, 2]], density: 0.7, mood: 'folk' },
  cinder: { root: 45, scale: 'harmMinor', bpm: 66, prog: [0, 0, 5, 4, 0, 0, 3, 4], motifA: [[0, 1], [2, 1], [4, 2]], motifB: [[7, 2], [6, 1], [4, 1]], density: 0.55, mood: 'furnace' },
  pale: { root: 64, scale: 'whole', bpm: 58, prog: [0, 2, 4, 1, 0, 3, 5, 2], motifA: [[4, 2], [6, 2]], motifB: [[2, 1], [5, 1], [9, 2]], density: 0.6, mood: 'ethereal' },
  boss_matriarch: { root: 52, scale: 'minor', bpm: 100, prog: [0, 0, 5, 4, 0, 0, 3, 4], motifA: [[0, 0.5], [0, 0.5], [2, 1], [4, 1], [3, 1]], motifB: [[7, 1], [5, 1], [4, 2]], density: 1, mood: 'battle', perc: 'tribal' },
  boss_colossus: { root: 46, scale: 'phrygian', bpm: 88, prog: [0, 0, 1, 0, 0, 4, 1, 0], motifA: [[0, 1], [0, 1], [1, 1], [0, 1]], motifB: [[4, 2], [3, 1], [1, 1]], density: 1, mood: 'battle', perc: 'heavy' },
  boss_tyrant: { root: 55, scale: 'minor', bpm: 120, prog: [0, 5, 3, 4, 0, 5, 6, 4], motifA: [[0, 0.5], [2, 0.5], [4, 0.5], [7, 0.5], [4, 0.5], [2, 0.5], [0, 1]], motifB: [[7, 1], [6, 1], [4, 2]], density: 1, mood: 'battle', perc: 'driving' },
  boss_king: { root: 43, scale: 'harmMinor', bpm: 104, prog: [0, 0, 5, 4, 0, 3, 5, 4], motifA: [[0, 1.5], [2, 0.5], [4, 1], [6, 1]], motifB: [[7, 1], [6, 1], [4, 1], [2, 1]], density: 1, mood: 'battle', perc: 'heavy' },
  boss_herald: { root: 50, scale: 'dorian', bpm: 132, prog: [0, 0, 3, 4, 0, 0, 5, 4], motifA: [[0, 0.5], [4, 0.5], [7, 1], [4, 0.5], [2, 0.5], [0, 1]], motifB: [[7, 2], [6, 1], [4, 1]], density: 1, mood: 'battle', perc: 'driving' },
  boss_sovereign: { root: 59, scale: 'dorian', bpm: 112, prog: [0, 3, 4, 0, 5, 3, 6, 4], motifA: [[7, 1], [9, 0.5], [7, 0.5], [4, 1], [2, 1]], motifB: [[9, 1.5], [7, 0.5], [4, 2]], density: 1, mood: 'battle', perc: 'driving' },
};
THEMES.trailer_a = { root: 57, scale: 'dorian', bpm: 120, prog: [0, 5, 3, 4, 0, 5, 6, 4], motifA: [[4, 1.5], [5, 0.5], [4, 1], [2, 1]], motifB: [[2, 1], [4, 1], [7, 2]], density: 0.95, mood: 'warm' };
THEMES.trailer_b = { root: 57, scale: 'dorian', bpm: 120, prog: [0, 5, 3, 4, 0, 5, 6, 4], motifA: [[7, 1], [9, 0.5], [7, 0.5], [4, 1], [2, 1]], motifB: [[9, 1.5], [7, 0.5], [4, 2]], density: 1, mood: 'battle', perc: 'driving' };
THEMES.trailer_c = { root: 57, scale: 'minor', bpm: 120, prog: [0, 5, 3, 4, 0, 5, 6, 4], motifA: [[7, 0.5], [7, 0.5], [9, 1], [11, 1], [9, 1]], motifB: [[11, 1.5], [9, 0.5], [7, 2]], density: 1, mood: 'battle', perc: 'heavy' };
const THEME_KEYS = Object.keys(THEMES);

// the ambience each Lens lays under its realm: [oscillator, root note, chord, loudness, filter] and a coloured noise bed
const REALM_AMB = [
  { type: 'sine', root: 45, ints: [0, 7, 12], vol: 0.022, lp: 3000, nF: 320, nQ: 0.6, nVol: 0.02 },
  { type: 'triangle', root: 48, ints: [0, 7, 16], vol: 0.018, lp: 4000, nF: 2600, nQ: 0.5, nType: 'highpass', nVol: 0.008 },
  { type: 'sawtooth', root: 38, ints: [0, 7, 12, 19], vol: 0.022, lp: 700, nF: 6000, nQ: 0.7, nType: 'highpass', nVol: 0.012 },
  { type: 'sine', root: 52, ints: [0, 4, 7, 12], vol: 0.02, lp: 5000, nF: 1500, nQ: 2.4, nVol: 0.014 },
  { type: 'triangle', root: 40, ints: [0, 5, 12], vol: 0.024, lp: 1200, nF: 480, nQ: 0.6, nType: 'lowpass', nVol: 0.02 },
  { type: 'sine', root: 55, ints: [0, 7, 14, 16], vol: 0.02, lp: 3500, nF: 900, nQ: 0.4, nVol: 0.024 },
  { type: 'triangle', root: 43, ints: [0, 7], vol: 0.02, lp: 2200, nF: 2400, nQ: 6, nVol: 0.012 },
  { type: 'sine', root: 62, ints: [0, 12, 19], vol: 0.012, lp: 6000, nF: 8000, nQ: 0.7, nType: 'highpass', nVol: 0.005 },
  { type: 'triangle', root: 57, ints: [0, 3, 7], vol: 0.016, lp: 5000, nF: 4200, nQ: 0.6, nType: 'highpass', nVol: 0.022 },
  { type: 'square', root: 41, ints: [0, 7], vol: 0.014, lp: 900, nF: 1800, nQ: 0.6, nType: 'lowpass', nVol: 0.016 },
  { type: 'square', root: 60, ints: [0, 7], vol: 0.008, lp: 2200, nF: 3000, nQ: 0.6, nVol: 0.002 },
  { type: 'square', root: 36, ints: [0, 12], vol: 0.012, lp: 500, nF: 3000, nQ: 0.7, nType: 'highpass', nVol: 0.012 },
];

// ---- how each Lens arranges the themes and voices its sound effects ------------------------------
// lead/pad/bass/arp/drums name instruments; fx are insert effects; sfx the timbre of one-shots
const STYLE = {
  photoreal: { lead: 'strings', pad: 'strings', bass: 'sub', arp: 'harp', drums: 'soft', wet: 0.34, tempo: 1, sfx: 'natural' },
  classic: { lead: 'piano', pad: 'airy', bass: 'sub', arp: 'piano', drums: 'none', wet: 0.28, tempo: 1, sfx: 'natural' },
  neon: { lead: 'saw', pad: 'synth', bass: 'saw', arp: 'saw', drums: 'electro', wet: 0.3, delay: 0.375, tempo: 1.12, sfx: 'synth' },
  anime: { lead: 'bell', pad: 'strings', bass: 'pluck', arp: 'bell', drums: 'soft', wet: 0.26, tempo: 1.08, sfx: 'bright' },
  clay: { lead: 'marimba', pad: 'airy', bass: 'pluck', arp: 'marimba', drums: 'wood', wet: 0.18, tempo: 1.05, sfx: 'wobble', wobble: true },
  watercolor: { lead: 'flute', pad: 'airy', bass: 'sub', arp: 'harp', drums: 'none', wet: 0.5, tempo: 0.9, sfx: 'soft' },
  woodblock: { lead: 'koto', pad: 'breath', bass: 'taiko', arp: 'koto', drums: 'taiko', wet: 0.22, tempo: 0.94, sfx: 'wood' },
  blueprint: { lead: 'glass', pad: 'glass', bass: 'sub', arp: 'glass', drums: 'tick', wet: 0.2, tempo: 1, sfx: 'precise' },
  paper: { lead: 'musicbox', pad: 'airy', bass: 'uke', arp: 'musicbox', drums: 'brush', wet: 0.22, tempo: 1.02, sfx: 'paper' },
  console: { lead: 'organ', pad: 'synth', bass: 'fm', arp: 'organ', drums: 'lofi', wet: 0.4, tempo: 1, sfx: 'crunch', crush: 6 },
  handheld: { lead: 'pulse', pad: 'none', bass: 'tri', arp: 'pulse', drums: 'chip', wet: 0, tempo: 1.1, sfx: 'chip', chip: true, crush: 4 },
  ascii: { lead: 'sine', pad: 'none', bass: 'pulse', arp: 'sine', drums: 'tele', wet: 0.16, tempo: 1.04, sfx: 'tele', crush: 8 },
};

// ---- the synthesiser -----------------------------------------------------------------------------
class Synth {
  constructor(ctx, o = {}) {
    this.c = ctx; this.offline = !!o.offline; this.style = STYLE.photoreal;
    const c = ctx;
    this.master = c.createGain(); this.master.gain.value = o.master === undefined ? 0.85 : o.master;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
    this.lim = c.createDynamicsCompressor(); this.lim.threshold.value = -2; this.lim.knee.value = 0; this.lim.ratio.value = 20; this.lim.attack.value = 0.001; this.lim.release.value = 0.06;
    this.comp = comp; this.eqHead = null; const ls = c.createBiquadFilter(); ls.type = 'lowshelf'; ls.frequency.value = 150; ls.gain.value = -6.5; const hs = c.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 4500; hs.gain.value = 2.5; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 24; hp.Q.value = 0.6; this.eqHead = hp; this.master.connect(hp); hp.connect(ls); ls.connect(hs); hs.connect(comp); comp.connect(this.lim); this.lim.connect(c.destination);
    this.bus = {}; for (const k of ['sfx', 'amb', 'music', 'ui']) { const g = c.createGain(); g.gain.value = 1; g.connect(this.master); this.bus[k] = g; }
    // a muffle for under water and a reverb that can be reshaped
    this.noiseBuf = this.makeNoise(2.5, 1.0, 7);
    this.verb = c.createConvolver(); this.verb.buffer = this.makeIR(2.2, 0.42, 3);
    this.verbIn = c.createGain(); this.verbIn.gain.value = 1; this.verbOut = c.createGain(); this.verbOut.gain.value = 0.34;
    this.verbIn.connect(this.verb); this.verb.connect(this.verbOut); this.verbOut.connect(this.master);
    this.crushCache = {};
  }
  makeNoise(sec, amp, seed) {
    const n = Math.floor(this.c.sampleRate * sec), b = this.c.createBuffer(2, n, this.c.sampleRate), r = PH.rng(seed);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (r() * 2 - 1) * amp; }
    return b;
  }
  makeIR(sec, decay, seed) {
    const sr = this.c.sampleRate, n = Math.floor(sr * sec), b = this.c.createBuffer(2, n, sr), r = PH.rng(seed);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; const e = Math.pow(1 - t, 3.2) * Math.exp(-t * decay * 6); lp += ((r() * 2 - 1) - lp) * (0.15 + 0.7 * (1 - t)); d[i] = lp * e * 1.6; } }
    return b;
  }
  setReverb(sec, wet) { if (this.verbSec !== sec) { this.verbSec = sec; this.verb.buffer = this.makeIR(sec, 0.42, 3); } this.verbOut.gain.setTargetAtTime(wet, this.c.currentTime, 0.4); }
  // bit-reduction as a waveshaper curve
  crusher(bits) {
    if (this.crushCache[bits]) return this.crushCache[bits];
    const n = 4096, curve = new Float32Array(n), steps = Math.pow(2, bits);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.round(x * steps * 0.5) / (steps * 0.5); }
    return (this.crushCache[bits] = curve);
  }
  insert(out, bits) { if (!bits) return out; const ws = this.c.createWaveShaper(); ws.curve = this.crusher(bits); const lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bits <= 4 ? 5200 : 8000; ws.connect(lp); lp.connect(out); return ws; }
  // ---- primitives (all take an absolute start time) ----
  env(g, t, a, d, s, r, dur, vol) {
    const gp = g.gain; gp.cancelScheduledValues(t); gp.setValueAtTime(0.0001, t);
    gp.linearRampToValueAtTime(vol, t + Math.max(0.001, a));
    const dd = Math.max(0.01, d), sus = Math.max(0.0002, vol * s), end = t + Math.max(dur, a + 0.02), tAD = t + Math.max(0.001, a) + dd;
    if (end >= tAD) { gp.exponentialRampToValueAtTime(sus, tAD); gp.setValueAtTime(sus, end); }
    else gp.exponentialRampToValueAtTime(Math.max(0.0002, vol * Math.pow(sus / Math.max(vol, 1e-6), (end - t - Math.max(0.001, a)) / dd)), end); // the note ends while it is still decaying: the release starts from where the decay has got to, never from a jump
    gp.exponentialRampToValueAtTime(0.0001, end + Math.max(0.01, r));
    return end + r + 0.05;
  }
  tone(out, t, dur, f, o = {}) {
    const c = this.c; f = Math.max(20, Math.min(f, 16000));
    const g = c.createGain(), osc = c.createOscillator();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f * o.slide), t + (o.slideT || dur));
    if (o.detune) osc.detune.value = o.detune;
    if (o.wave) { osc.setPeriodicWave(o.wave); }
    let node = osc;
    if (o.lp) { const bq = c.createBiquadFilter(); bq.type = 'lowpass'; bq.frequency.setValueAtTime(o.lp, t); if (o.lpEnd) bq.frequency.exponentialRampToValueAtTime(o.lpEnd, t + dur); bq.Q.value = o.q || 0.7; node.connect(bq); node = bq; }
    if (o.hp) { const bq = c.createBiquadFilter(); bq.type = 'highpass'; bq.frequency.value = o.hp; node.connect(bq); node = bq; }
    node.connect(g);
    if (o.vib) { const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = o.vib[0]; lg.gain.value = f * o.vib[1]; lf.connect(lg); lg.connect(osc.frequency); lf.start(t); lf.stop(t + dur + 1); }
    const end = this.env(g, t, o.a === undefined ? 0.004 : o.a, o.d === undefined ? 0.12 : o.d, o.s === undefined ? 0.5 : o.s, o.r === undefined ? 0.12 : o.r, dur, o.vol === undefined ? 0.2 : o.vol);
    g.connect(this.pan(out, o.pan));
    osc.start(t); osc.stop(end);
    return end;
  }
  pan(out, p) { if (!p) return out; const sp = this.c.createStereoPanner(); sp.pan.value = Math.max(-1, Math.min(1, p)); sp.connect(out); return sp; }
  noise(out, t, dur, o = {}) {
    const c = this.c, src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const off = (o.offset === undefined ? ((t * 7.31) % 1.5) : o.offset);
    let node = src; const g = c.createGain();
    if (o.hp) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; node.connect(f); node = f; }
    if (o.bp) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(o.bp, t); if (o.bpEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.bpEnd), t + dur); f.Q.value = o.q || 1.2; node.connect(f); node = f; }
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lpEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.lpEnd), t + dur); node.connect(f); node = f; }
    node.connect(g);
    const end = this.env(g, t, o.a === undefined ? 0.002 : o.a, o.d === undefined ? 0.06 : o.d, o.s === undefined ? 0.3 : o.s, o.r === undefined ? 0.08 : o.r, dur, o.vol === undefined ? 0.2 : o.vol);
    g.connect(this.pan(out, o.pan));
    src.start(t, off); src.stop(end);
    return end;
  }
  // frequency-modulated bell / key
  fm(out, t, dur, f, o = {}) {
    const c = this.c, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
    car.frequency.value = f; mod.frequency.value = f * (o.ratio || 2); mg.gain.setValueAtTime(f * (o.index || 1.5), t); mg.gain.exponentialRampToValueAtTime(Math.max(1, f * (o.index || 1.5) * (o.indexEnd || 0.05)), t + dur);
    mod.connect(mg); mg.connect(car.frequency); car.connect(g);
    const end = this.env(g, t, o.a === undefined ? 0.002 : o.a, o.d === undefined ? dur * 0.7 : o.d, o.s === undefined ? 0.02 : o.s, o.r === undefined ? 0.2 : o.r, dur, o.vol === undefined ? 0.16 : o.vol);
    g.connect(this.pan(out, o.pan));
    car.start(t); mod.start(t); car.stop(end); mod.stop(end);
    return end;
  }
  pulseWave(duty) { const k = 'p' + duty; if (!this.waves) this.waves = {}; if (this.waves[k]) return this.waves[k]; const N = 32, re = new Float32Array(N), im = new Float32Array(N); for (let n = 1; n < N; n++) im[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty); return (this.waves[k] = this.c.createPeriodicWave(re, im)); }
  // ---- instruments ----
  inst(kind, out, t, dur, f, vel, st) {
    const v = vel === undefined ? 0.7 : vel, c = this.c;
    switch (kind) {
      case 'strings': { for (const d of [-8, 0, 9]) this.tone(out, t, dur, f, { type: 'sawtooth', detune: d, a: 0.18, d: 0.2, s: 0.8, r: 0.5, lp: 1700, vol: 0.05 * v }); break; }
      case 'piano': this.fm(out, t, Math.max(dur, 0.6), f, { ratio: 1, index: 2.2, indexEnd: 0.03, d: 0.9, s: 0.03, r: 0.4, vol: 0.2 * v }); this.tone(out, t, 0.5, f * 2, { type: 'sine', d: 0.3, s: 0.01, vol: 0.04 * v }); break;
      case 'saw': this.tone(out, t, dur, f, { type: 'sawtooth', detune: 7, a: 0.01, d: 0.1, s: 0.7, r: 0.2, lp: 2800, lpEnd: 1200, vol: 0.09 * v }); this.tone(out, t, dur, f, { type: 'sawtooth', detune: -7, a: 0.01, d: 0.1, s: 0.7, r: 0.2, lp: 2800, lpEnd: 1200, vol: 0.09 * v }); break;
      case 'bell': this.fm(out, t, Math.max(dur, 0.9), f, { ratio: 3.5, index: 1.6, indexEnd: 0.02, d: 0.9, s: 0.01, r: 0.6, vol: 0.17 * v }); break;
      case 'marimba': this.tone(out, t, 0.5, f, { type: 'sine', d: 0.35, s: 0.01, r: 0.1, vol: 0.28 * v }); this.tone(out, t, 0.12, f * 4, { type: 'sine', d: 0.06, s: 0.01, vol: 0.12 * v }); break;
      case 'flute': this.tone(out, t, dur, f, { type: 'sine', a: 0.07, d: 0.1, s: 0.8, r: 0.2, vib: [5, 0.008], vol: 0.2 * v }); this.noise(out, t, dur, { bp: f * 2, q: 3, a: 0.06, s: 0.7, vol: 0.02 * v }); break;
      case 'koto': this.tone(out, t, 0.9, f, { type: 'triangle', a: 0.002, d: 0.5, s: 0.02, r: 0.3, lp: 3000, lpEnd: 600, vol: 0.2 * v }); this.noise(out, t, 0.04, { bp: f * 3, q: 4, vol: 0.06 * v }); break;
      case 'glass': this.tone(out, t, Math.max(dur, 0.8), f, { type: 'sine', a: 0.01, d: 0.8, s: 0.15, r: 0.7, vol: 0.14 * v }); this.tone(out, t, 0.6, f * 2.76, { type: 'sine', d: 0.4, s: 0.01, vol: 0.04 * v }); break;
      case 'musicbox': this.tone(out, t, 0.9, f * 2, { type: 'triangle', a: 0.001, d: 0.5, s: 0.01, r: 0.3, vol: 0.14 * v }); this.tone(out, t, 0.2, f * 6, { type: 'sine', d: 0.1, s: 0.01, vol: 0.05 * v }); break;
      case 'organ': { for (const m of [1, 2, 3]) this.tone(out, t, dur, f * m, { type: 'square', a: 0.01, d: 0.05, s: 0.8, r: 0.1, lp: 3000, vol: 0.05 * v / m }); break; }
      case 'pulse': this.tone(out, t, dur, f, { wave: this.pulseWave(st && st.duty || 0.25), a: 0.002, d: 0.06, s: 0.7, r: 0.04, vol: 0.1 * v }); break;
      case 'sine': this.tone(out, t, dur, f, { type: 'sine', a: 0.005, d: 0.08, s: 0.6, r: 0.08, vol: 0.18 * v }); break;
      case 'harp': this.tone(out, t, 1.2, f, { type: 'triangle', a: 0.002, d: 0.8, s: 0.01, r: 0.3, lp: 4000, lpEnd: 900, vol: 0.2 * v }); break;
      case 'airy': this.tone(out, t, dur, f, { type: 'sine', a: 0.4, d: 0.3, s: 0.8, r: 0.8, vib: [4.2, 0.004], vol: 0.12 * v }); this.tone(out, t, dur, f * 2.003, { type: 'sine', a: 0.6, d: 0.3, s: 0.5, r: 0.8, vol: 0.04 * v }); break;
      case 'synth': this.tone(out, t, dur, f, { type: 'sawtooth', detune: 12, a: 0.2, d: 0.3, s: 0.6, r: 0.6, lp: 1400, vol: 0.06 * v }); this.tone(out, t, dur, f, { type: 'sawtooth', detune: -12, a: 0.2, d: 0.3, s: 0.6, r: 0.6, lp: 1400, vol: 0.06 * v }); break;
      case 'breath': this.tone(out, t, dur, f, { type: 'sine', a: 0.25, d: 0.3, s: 0.8, r: 0.6, vol: 0.1 * v }); this.noise(out, t, dur, { bp: f * 2, q: 2, a: 0.25, s: 0.9, r: 0.5, vol: 0.03 * v }); break;
      // basses
      case 'sub': this.tone(out, t, dur, f, { type: 'sine', a: 0.02, d: 0.2, s: 0.8, r: 0.2, vol: 0.3 * v }); this.tone(out, t, dur, f * 2, { type: 'triangle', a: 0.02, s: 0.4, vol: 0.05 * v }); break;
      case 'pluck': this.tone(out, t, 0.4, f, { type: 'triangle', a: 0.002, d: 0.25, s: 0.04, r: 0.08, lp: 1800, vol: 0.3 * v }); break;
      case 'taiko': this.tone(out, t, 0.5, f * 0.8, { type: 'sine', slide: 0.5, d: 0.3, s: 0.01, vol: 0.45 * v }); this.noise(out, t, 0.08, { lp: 1200, vol: 0.2 * v }); break;
      case 'uke': this.tone(out, t, 0.4, f, { type: 'triangle', a: 0.002, d: 0.2, s: 0.02, lp: 2200, vol: 0.24 * v }); break;
      case 'fm': this.fm(out, t, dur, f, { ratio: 1, index: 3, indexEnd: 0.3, d: dur * 0.6, s: 0.4, r: 0.1, vol: 0.2 * v }); break;
      case 'tri': this.tone(out, t, dur, f, { type: 'triangle', a: 0.002, d: 0.05, s: 0.9, r: 0.03, vol: 0.28 * v }); break;
      default: this.tone(out, t, dur, f, { type: 'sine', vol: 0.15 * v });
    }
  }
  drum(kind, out, t, role, v = 0.7) {
    const k = this.styleDrums || 'soft';
    if (k === 'none') return;
    if (k === 'chip') { if (role === 'kick') this.tone(out, t, 0.12, 120, { type: 'square', slide: 0.3, d: 0.08, s: 0.01, vol: 0.2 * v }); else if (role === 'snare') this.noise(out, t, 0.1, { hp: 1500, d: 0.06, s: 0.01, vol: 0.14 * v }); else this.noise(out, t, 0.03, { hp: 6000, d: 0.02, s: 0.01, vol: 0.06 * v }); return; }
    if (k === 'taiko') { if (role === 'kick') this.tone(out, t, 0.6, 70, { type: 'sine', slide: 0.5, d: 0.4, s: 0.01, vol: 0.55 * v }), this.noise(out, t, 0.05, { lp: 900, vol: 0.2 * v }); else if (role === 'snare') this.noise(out, t, 0.15, { bp: 3200, q: 0.8, d: 0.1, s: 0.01, vol: 0.12 * v }); else this.tone(out, t, 0.04, 2000, { type: 'sine', d: 0.03, s: 0.01, vol: 0.05 * v }); return; }
    if (k === 'tick') { this.tone(out, t, 0.03, role === 'kick' ? 900 : role === 'snare' ? 1500 : 2600, { type: 'square', d: 0.02, s: 0.01, vol: 0.05 * v }); return; }
    if (k === 'tele') { if (role !== 'hat') this.tone(out, t, 0.04, role === 'kick' ? 200 : 700, { type: 'square', d: 0.03, s: 0.01, vol: 0.06 * v }); else this.noise(out, t, 0.02, { hp: 5000, vol: 0.04 * v }); return; }
    if (k === 'brush') { if (role === 'kick') this.tone(out, t, 0.18, 85, { type: 'sine', slide: 0.5, d: 0.12, s: 0.01, vol: 0.28 * v }); else this.noise(out, t, role === 'snare' ? 0.2 : 0.06, { bp: 5000, q: 0.6, a: role === 'snare' ? 0.05 : 0.005, d: 0.08, s: 0.2, vol: (role === 'snare' ? 0.08 : 0.04) * v }); return; }
    if (k === 'wood') { if (role === 'kick') this.tone(out, t, 0.12, 180, { type: 'sine', slide: 0.6, d: 0.1, s: 0.01, vol: 0.3 * v }); else this.tone(out, t, 0.07, role === 'snare' ? 620 : 900, { type: 'triangle', d: 0.05, s: 0.01, vol: 0.2 * v }); return; }
    if (k === 'electro') { if (role === 'kick') { this.tone(out, t, 0.22, 140, { type: 'sine', slide: 0.28, d: 0.18, s: 0.01, vol: 0.5 * v }); } else if (role === 'snare') { this.noise(out, t, 0.16, { hp: 1800, d: 0.12, s: 0.01, vol: 0.16 * v }); this.tone(out, t, 0.08, 220, { type: 'triangle', d: 0.05, s: 0.01, vol: 0.14 * v }); } else this.noise(out, t, 0.04, { hp: 7000, d: 0.03, s: 0.01, vol: 0.06 * v }); return; }
    if (k === 'lofi') { if (role === 'kick') this.tone(out, t, 0.2, 100, { type: 'sine', slide: 0.4, d: 0.15, s: 0.01, vol: 0.4 * v }); else if (role === 'snare') this.noise(out, t, 0.14, { bp: 2400, q: 0.5, d: 0.1, s: 0.01, vol: 0.16 * v }); else this.noise(out, t, 0.03, { hp: 6500, vol: 0.05 * v }); return; }
    // soft acoustic-ish kit
    if (role === 'kick') { this.tone(out, t, 0.28, 95, { type: 'sine', slide: 0.4, d: 0.2, s: 0.01, vol: 0.42 * v }); }
    else if (role === 'snare') { this.noise(out, t, 0.18, { bp: 2200, q: 0.7, d: 0.12, s: 0.01, vol: 0.14 * v }); this.tone(out, t, 0.1, 190, { type: 'triangle', d: 0.07, s: 0.01, vol: 0.12 * v }); }
    else this.noise(out, t, 0.05, { hp: 7000, d: 0.04, s: 0.01, vol: 0.05 * v });
  }
}

// ---- composition: events for one bar of a theme in a Lens's arrangement ----------------------------
const Composer = {
  bar(theme, n, style, intensity = 1, opts = {}) {
    const th = THEMES[theme], st = STYLE[style], ev = [], rng = PH.rng(PH.hashI(PH.hashStr(theme) ^ 0x5eed, n, 3, 11));
    const beat = 60 / (opts.bpm || th.bpm * st.tempo), barLen = beat * 4;
    const deg = th.prog[n % th.prog.length], phrase = Math.floor(n / 4) % 2;
    const battle = th.mood === 'battle';
    // silences: a quiet theme rests for whole bars, and nearly every phrase ends on a breath
    const silent = !battle && (rng() > th.density || (n % 8 === 7 && rng() < 0.7));
    const ch = chordOf(th, deg, th.mood === 'ethereal' || th.mood === 'wide');
    // pad: one held chord per bar
    if (st.pad !== 'none' && (!silent || rng() < 0.45)) for (let i = 0; i < ch.length; i++) ev.push({ t: i * 0.02, dur: barLen * 0.98, role: 'pad', midi: ch[i] - (battle ? 12 : 0), vel: 0.55 * (silent ? 0.6 : 1) });
    // bass: root on the beat, more movement in battle themes
    const bassPat = battle ? [0, 1, 1.5, 2, 3, 3.5] : [0, 2];
    if (!silent || battle) for (const b of bassPat) ev.push({ t: b * beat, dur: beat * 0.9, role: 'bass', midi: ch[0] - 24 + (b % 2 === 1.5 ? 7 : 0), vel: battle ? 0.9 : 0.7 });
    // arpeggio under the melody
    const arpOn = th.mood !== 'dark' && !silent && (battle || rng() < 0.6);
    if (arpOn) { const steps = battle ? 8 : 4; for (let i = 0; i < steps; i++) ev.push({ t: i * barLen / steps, dur: barLen / steps * 0.8, role: 'arp', midi: ch[i % ch.length] + 12 + (i > 3 ? 12 : 0), vel: 0.34 }); }
    // melody: a motif, answered by its variation
    if (!silent && (battle || rng() < 0.85)) {
      const m = (phrase === 0 || rng() < 0.5) ? th.motifA : th.motifB; let tt = 0; const shift = Math.floor(rng() * 3) - 1;
      for (const [d, b] of m) { if (tt >= 4) break; ev.push({ t: tt * beat, dur: b * beat * 0.95, role: 'lead', midi: scaleNote(th, deg + d + shift) + (battle ? 12 : 0), vel: 0.75 }); tt += b; }
    }
    // percussion
    if (battle || th.mood === 'folk' || th.mood === 'furnace') {
      const heavy = th.perc === 'heavy', drive = th.perc === 'driving';
      for (let b = 0; b < 4; b++) { ev.push({ t: b * beat, role: 'drum', kind: 'kick', vel: b % 2 === 0 ? 0.9 : 0.5 }); if (b % 2 === 1) ev.push({ t: b * beat, role: 'drum', kind: 'snare', vel: 0.8 }); }
      if (drive) for (let b = 0; b < 8; b++) ev.push({ t: b * beat * 0.5, role: 'drum', kind: 'hat', vel: 0.4 });
      if (heavy) ev.push({ t: 2.5 * beat, role: 'drum', kind: 'kick', vel: 0.8 });
    } else if (th.mood === 'warm' && !silent && st.drums !== 'none') ev.push({ t: 0, role: 'drum', kind: 'kick', vel: 0.35 }, { t: 2 * beat, role: 'drum', kind: 'snare', vel: 0.25 });
    for (const e of ev) if (e.vel !== undefined) e.vel *= 0.55 + 0.45 * Math.min(1.3, intensity);
    return { events: ev, len: barLen };
  },
};

// the voice used to draw one composed event with a Lens's instruments
function playNote(S, out, e, t0, style) {
  const st = STYLE[style];
  S.styleDrums = st.drums;
  const t = t0 + e.t;
  if (e.role === 'drum') { S.drum(e.kind, out, t, e.kind, e.vel); return; }
  let kind = st[e.role === 'pad' ? 'pad' : e.role === 'bass' ? 'bass' : e.role === 'arp' ? 'arp' : 'lead'];
  if (kind === 'none') return;
  const f = MIDI(e.midi);
  S.inst(kind, out, t, Math.max(0.05, e.dur), f, e.vel, st.chip ? { duty: e.role === 'arp' ? 0.125 : 0.5 } : undefined);
}

// ---- sound effects -------------------------------------------------------------------------------
const FOLEY = {
  stone: { lp: 3500, bp: 900, tone: 160, k: 'hard' }, dirt: { lp: 1500, bp: 380, tone: 90, k: 'soft' }, grass: { lp: 2600, bp: 1800, tone: 0, k: 'rustle' }, sand: { lp: 4200, bp: 3000, tone: 0, k: 'rustle' },
  gravel: { lp: 4500, bp: 1700, tone: 0, k: 'crunch' }, wood: { lp: 2600, bp: 700, tone: 220, k: 'knock' }, leaves: { lp: 3500, bp: 2600, tone: 0, k: 'rustle' }, glass: { lp: 9000, bp: 4200, tone: 1800, k: 'ting' },
  metal: { lp: 9000, bp: 2400, tone: 1100, k: 'ting' }, cloth: { lp: 1800, bp: 500, tone: 0, k: 'soft' }, snow: { lp: 3000, bp: 1400, tone: 0, k: 'crunch' }, mud: { lp: 1100, bp: 300, tone: 70, k: 'soft' },
  crystal: { lp: 9000, bp: 5000, tone: 2400, k: 'ting' }, coral: { lp: 4000, bp: 1200, tone: 0, k: 'crunch' }, water: { lp: 4000, bp: 900, tone: 0, k: 'soft' }, ash: { lp: 2500, bp: 700, tone: 0, k: 'soft' },
};
// creature voices: base pitch, wobble, breath, length
const VOICE = {
  sheep: [330, 12, 0.2, 0.5], cow: [110, 3, 0.15, 0.9], pig: [180, 25, 0.5, 0.35], chicken: [900, 40, 0.2, 0.2], goat: [440, 18, 0.2, 0.45], horse: [280, 10, 0.3, 0.7], rabbit: [1200, 0, 0.1, 0.1], deer: [240, 6, 0.3, 0.4],
  bear: [90, 5, 0.6, 0.7], fox: [900, 14, 0.3, 0.25], wolf: [420, 6, 0.3, 0.9], cat: [700, 20, 0.15, 0.5], turtle: [200, 0, 0.5, 0.2], frog: [160, 40, 0.1, 0.18], bee: [220, 80, 0.05, 0.3], parrot: [1400, 30, 0.1, 0.25],
  owl: [380, 4, 0.2, 0.55], dolphin: [2200, 30, 0.1, 0.3], squid: [300, 0, 0.5, 0.2], fish: [600, 0, 0.1, 0.05], villager: [260, 8, 0.1, 0.3], gloamling: [140, 20, 0.5, 0.6], rattlebones: [600, 0, 0.8, 0.2], delve_centipede: [400, 60, 0.6, 0.25],
  sporecap: [120, 10, 0.7, 0.4], bog_shambler: [70, 4, 0.7, 0.9], dune_scorpion: [900, 50, 0.7, 0.2], frost_revenant: [500, 14, 0.5, 0.8], kelp_wraith: [180, 12, 0.6, 0.8], ash_hound: [200, 8, 0.5, 0.5], magma_wisp: [800, 25, 0.6, 0.4],
  pale_watcher: [150, 3, 0.4, 1.2], gloam_raider: [140, 6, 0.3, 0.4], gloam_archer: [160, 6, 0.3, 0.4], ceiling_lurker: [110, 30, 0.6, 0.4], skreel: [2400, 70, 0.3, 0.12], thornling: [260, 30, 0.6, 0.25], husk_crab: [300, 0, 0.8, 0.12], hearthguard: [70, 2, 0.4, 0.5],
};

const SFX = {
  // ---- user interface and general ----
  click(S, o, t) { S.tone(o, t, 0.03, 1700, { type: 'square', d: 0.02, s: 0.01, vol: 0.05 }); },
  ui_click(S, o, t) { S.tone(o, t, 0.05, 900, { type: 'triangle', d: 0.03, s: 0.01, vol: 0.12 }); S.tone(o, t + 0.02, 0.05, 1350, { type: 'triangle', d: 0.03, s: 0.01, vol: 0.1 }); },
  ui_move(S, o, t) { S.tone(o, t, 0.02, 1200, { type: 'sine', d: 0.015, s: 0.01, vol: 0.04 }); },
  ui_open(S, o, t) { S.tone(o, t, 0.12, 520, { type: 'triangle', slide: 1.5, d: 0.08, s: 0.01, vol: 0.1 }); },
  pickup(S, o, t) { S.tone(o, t, 0.07, 700, { type: 'sine', slide: 2, d: 0.05, s: 0.01, vol: 0.12 }); },
  equip(S, o, t) { S.noise(o, t, 0.1, { bp: 1500, q: 1, d: 0.07, s: 0.05, vol: 0.14 }); S.tone(o, t + 0.04, 0.08, 400, { type: 'triangle', d: 0.05, s: 0.01, vol: 0.1 }); },
  craft(S, o, t) { for (let i = 0; i < 3; i++) S.tone(o, t + i * 0.05, 0.07, 600 + i * 220, { type: 'triangle', d: 0.05, s: 0.01, vol: 0.12 }); },
  milestone(S, o, t) { [0, 4, 7, 12].forEach((n, i) => S.inst('bell', o, t + i * 0.1, 0.5, MIDI(72 + n), 0.8)); },
  levelup(S, o, t) { [0, 4, 7, 12, 16].forEach((n, i) => S.inst('bell', o, t + i * 0.07, 0.5, MIDI(74 + n), 0.7)); },
  level_up(S, o, t) { SFX.levelup(S, o, t); },
  eat(S, o, t) { for (let i = 0; i < 4; i++) S.noise(o, t + i * 0.11, 0.06, { bp: 1500, q: 1.5, d: 0.04, s: 0.01, vol: 0.16 }); },
  gulp(S, o, t) { S.tone(o, t, 0.2, 200, { type: 'sine', slide: 0.5, d: 0.15, s: 0.01, vol: 0.18 }); },
  fizz(S, o, t) { S.noise(o, t, 0.25, { hp: 3500, a: 0.02, d: 0.2, s: 0.1, vol: 0.1 }); },
  swing(S, o, t) { S.noise(o, t, 0.14, { bp: 1200, bpEnd: 400, q: 0.8, a: 0.03, d: 0.1, s: 0.05, vol: 0.14 }); },
  bow(S, o, t) { S.tone(o, t, 0.12, 180, { type: 'triangle', slide: 3, d: 0.08, s: 0.01, vol: 0.14 }); S.noise(o, t, 0.08, { hp: 3000, vol: 0.06 }); },
  bow_draw(S, o, t) { S.noise(o, t, 0.3, { bp: 700, bpEnd: 1500, q: 2, a: 0.1, d: 0.2, s: 0.2, vol: 0.06 }); },
  crossbow(S, o, t) { S.tone(o, t, 0.1, 140, { type: 'square', slide: 0.5, d: 0.07, s: 0.01, vol: 0.14 }); S.noise(o, t, 0.1, { bp: 2000, vol: 0.12 }); },
  crossbow_load(S, o, t) { S.tone(o, t, 0.08, 900, { type: 'square', d: 0.05, s: 0.01, vol: 0.06 }); },
  arrow_hit(S, o, t) { S.tone(o, t, 0.08, 300, { type: 'triangle', slide: 0.5, d: 0.05, s: 0.01, vol: 0.18 }); S.noise(o, t, 0.06, { bp: 1800, vol: 0.1 }); },
  arrow_stick(S, o, t) { S.tone(o, t, 0.05, 700, { type: 'triangle', d: 0.03, s: 0.01, vol: 0.12 }); },
  shield_block(S, o, t) { S.tone(o, t, 0.2, 700, { type: 'square', d: 0.08, s: 0.01, lp: 2500, vol: 0.14 }); S.noise(o, t, 0.1, { bp: 3000, vol: 0.12 }); },
  break_tool(S, o, t) { S.tone(o, t, 0.2, 320, { type: 'sawtooth', slide: 0.4, d: 0.12, s: 0.01, lp: 1500, vol: 0.14 }); S.noise(o, t, 0.15, { hp: 2500, d: 0.1, vol: 0.12 }); },
  splash(S, o, t) { S.noise(o, t, 0.4, { bp: 1400, bpEnd: 500, q: 0.7, a: 0.01, d: 0.3, s: 0.05, vol: 0.28 }); S.tone(o, t, 0.2, 400, { type: 'sine', slide: 0.4, d: 0.15, s: 0.01, vol: 0.1 }); },
  pour(S, o, t) { S.noise(o, t, 0.6, { bp: 1800, q: 1.5, a: 0.1, d: 0.4, s: 0.4, vol: 0.12 }); },
  fill(S, o, t) { SFX.pour(S, o, t); },
  reel(S, o, t) { for (let i = 0; i < 5; i++) S.tone(o, t + i * 0.04, 0.03, 1500, { type: 'square', d: 0.02, s: 0.01, vol: 0.05 }); },
  bell(S, o, t) { S.inst('bell', o, t, 2.2, 392, 1.1); S.inst('bell', o, t + 0.01, 2.2, 392 * 2.4, 0.4); },
  thunder(S, o, t) { S.noise(o, t, 3.2, { lp: 380, lpEnd: 90, a: 0.04, d: 2.4, s: 0.2, r: 1.2, vol: 0.9 }); S.noise(o, t, 0.5, { bp: 900, a: 0.01, d: 0.3, s: 0.05, vol: 0.5 }); },
  explode(S, o, t) { S.noise(o, t, 1.4, { lp: 900, lpEnd: 80, a: 0.005, d: 1.0, s: 0.05, r: 0.5, vol: 0.9 }); S.tone(o, t, 0.5, 70, { type: 'sine', slide: 0.4, d: 0.4, s: 0.01, vol: 0.7 }); },
  fuse(S, o, t) { S.noise(o, t, 1.2, { hp: 4500, a: 0.05, d: 0.9, s: 0.4, vol: 0.06 }); },
  ignite(S, o, t) { S.noise(o, t, 0.3, { bp: 2400, q: 0.6, d: 0.2, s: 0.1, vol: 0.18 }); },
  fireball(S, o, t) { S.noise(o, t, 0.5, { bp: 700, bpEnd: 300, q: 0.6, a: 0.05, d: 0.4, s: 0.1, vol: 0.3 }); },
  furnace(S, o, t) { S.noise(o, t, 0.4, { lp: 700, a: 0.1, d: 0.3, s: 0.3, vol: 0.15 }); },
  door_open(S, o, t) { S.tone(o, t, 0.2, 140, { type: 'sawtooth', slide: 1.5, d: 0.15, s: 0.01, lp: 700, vol: 0.14 }); S.noise(o, t, 0.1, { bp: 600, vol: 0.1 }); },
  door_close(S, o, t) { S.tone(o, t, 0.12, 110, { type: 'sine', slide: 0.6, d: 0.09, s: 0.01, vol: 0.22 }); S.noise(o, t, 0.07, { lp: 900, vol: 0.18 }); },
  chest_close(S, o, t) { SFX.door_close(S, o, t); },
  piston_out(S, o, t) { S.noise(o, t, 0.2, { lp: 1200, d: 0.12, s: 0.05, vol: 0.28 }); S.tone(o, t, 0.12, 90, { type: 'square', slide: 0.6, d: 0.08, s: 0.01, lp: 600, vol: 0.2 }); },
  piston_in(S, o, t) { S.noise(o, t, 0.15, { lp: 1500, d: 0.1, s: 0.05, vol: 0.2 }); S.tone(o, t, 0.1, 120, { type: 'square', slide: 1.5, d: 0.07, s: 0.01, lp: 600, vol: 0.14 }); },
  dispense(S, o, t) { S.tone(o, t, 0.06, 500, { type: 'square', d: 0.04, s: 0.01, lp: 1200, vol: 0.14 }); S.noise(o, t, 0.06, { bp: 1500, vol: 0.1 }); },
  cart(S, o, t, p) { S.noise(o, t, 0.1, { bp: 400 + (p.speed || 3) * 120, q: 2, d: 0.08, s: 0.3, vol: 0.08 }); },
  row(S, o, t) { S.noise(o, t, 0.25, { bp: 600, bpEnd: 300, q: 1, a: 0.04, d: 0.2, s: 0.1, vol: 0.12 }); },
  glide(S, o, t) { S.noise(o, t, 0.4, { hp: 2000, a: 0.1, d: 0.3, s: 0.3, vol: 0.05 }); },
};
// small one-liners built from a few shared forms
Object.assign(SFX, {
  hoe: (S, o, t) => { S.noise(o, t, 0.12, { lp: 1200, d: 0.08, s: 0.05, vol: 0.2 }); },
  chisel: (S, o, t) => { S.tone(o, t, 0.06, 2400, { type: 'triangle', d: 0.04, s: 0.01, vol: 0.12 }); S.noise(o, t, 0.05, { hp: 4000, vol: 0.08 }); },
  saw: (S, o, t) => { S.noise(o, t, 0.25, { bp: 1800, q: 3, a: 0.02, d: 0.2, s: 0.2, vol: 0.12 }); },
  anvil_hit: (S, o, t) => { S.tone(o, t, 0.5, 1560, { type: 'sine', d: 0.4, s: 0.01, vol: 0.16 }); S.tone(o, t, 0.3, 2700, { type: 'sine', d: 0.2, s: 0.01, vol: 0.08 }); S.noise(o, t, 0.04, { hp: 3000, vol: 0.2 }); },
  anvil: (S, o, t) => SFX.anvil_hit(S, o, t),
  grind: (S, o, t) => { S.noise(o, t, 0.3, { bp: 900, q: 2, a: 0.04, d: 0.2, s: 0.4, vol: 0.1 }); },
  loom: (S, o, t) => { S.tone(o, t, 0.04, 400, { type: 'square', d: 0.03, s: 0.01, lp: 900, vol: 0.1 }); S.tone(o, t + 0.1, 0.04, 330, { type: 'square', d: 0.03, s: 0.01, lp: 900, vol: 0.1 }); },
  page: (S, o, t) => { S.noise(o, t, 0.12, { hp: 3000, a: 0.02, d: 0.08, s: 0.1, vol: 0.1 }); },
  paper: (S, o, t) => SFX.page(S, o, t),
  shear: (S, o, t) => { S.noise(o, t, 0.1, { hp: 4000, vol: 0.12 }); },
  inscribe: (S, o, t) => { for (let i = 0; i < 4; i++) S.tone(o, t + i * 0.06, 0.2, 800 + i * 300, { type: 'sine', d: 0.15, s: 0.01, vol: 0.08 }); },
  brew: (S, o, t) => { for (let i = 0; i < 6; i++) S.tone(o, t + i * 0.07, 0.06, 300 + (i % 3) * 120, { type: 'sine', slide: 1.6, d: 0.05, s: 0.01, vol: 0.1 }); },
  rune: (S, o, t) => { S.tone(o, t, 0.4, 880, { type: 'sine', slide: 1.5, d: 0.3, s: 0.01, vol: 0.1 }); },
  cast: (S, o, t) => { S.tone(o, t, 0.4, 330, { type: 'triangle', slide: 2, d: 0.3, s: 0.01, vol: 0.14 }); S.noise(o, t, 0.3, { hp: 3000, a: 0.1, d: 0.2, vol: 0.06 }); },
  frost_cast: (S, o, t) => { S.tone(o, t, 0.5, 1400, { type: 'sine', slide: 0.5, d: 0.4, s: 0.01, vol: 0.1 }); S.noise(o, t, 0.4, { hp: 5000, vol: 0.08 }); },
  grow: (S, o, t) => { S.tone(o, t, 0.4, 500, { type: 'sine', slide: 1.8, a: 0.1, d: 0.3, s: 0.01, vol: 0.1 }); },
  tame: (S, o, t) => { [0, 4, 7].forEach((n, i) => S.tone(o, t + i * 0.1, 0.2, MIDI(76 + n), { type: 'triangle', d: 0.15, s: 0.01, vol: 0.1 })); },
  breed: (S, o, t) => SFX.tame(S, o, t),
  spit: (S, o, t) => { S.noise(o, t, 0.1, { bp: 1800, vol: 0.14 }); },
  spore_burst: (S, o, t) => { S.noise(o, t, 0.3, { bp: 500, q: 0.7, d: 0.2, s: 0.1, vol: 0.2 }); },
  charge: (S, o, t) => { S.tone(o, t, 0.5, 150, { type: 'sawtooth', slide: 3, a: 0.2, d: 0.3, s: 0.1, lp: 900, vol: 0.14 }); },
  blink: (S, o, t) => { S.tone(o, t, 0.15, 1200, { type: 'sine', slide: 0.3, d: 0.1, s: 0.01, vol: 0.12 }); },
  burrow: (S, o, t) => { S.noise(o, t, 0.3, { lp: 900, a: 0.05, d: 0.2, s: 0.2, vol: 0.2 }); },
  shriek: (S, o, t) => { S.tone(o, t, 0.4, 1800, { type: 'sawtooth', slide: 1.5, d: 0.3, s: 0.1, lp: 3500, vol: 0.12 }); },
  crack: (S, o, t) => { S.noise(o, t, 0.1, { bp: 3000, q: 0.8, d: 0.06, s: 0.01, vol: 0.2 }); S.tone(o, t, 0.08, 120, { type: 'sine', d: 0.06, s: 0.01, vol: 0.2 }); },
  shard_bounce: (S, o, t) => { S.tone(o, t, 0.2, 2200, { type: 'sine', d: 0.15, s: 0.01, vol: 0.1 }); },
  crystal_hit: (S, o, t) => { S.tone(o, t, 0.5, 1900, { type: 'sine', d: 0.4, s: 0.01, vol: 0.14 }); S.tone(o, t, 0.4, 2850, { type: 'sine', d: 0.3, s: 0.01, vol: 0.08 }); },
  drink_light: (S, o, t) => { S.tone(o, t, 0.9, 900, { type: 'sine', slide: 0.2, d: 0.8, s: 0.02, vol: 0.14 }); },
  stun: (S, o, t) => { S.tone(o, t, 0.4, 180, { type: 'sine', slide: 0.5, d: 0.3, s: 0.01, vol: 0.3 }); S.noise(o, t, 0.2, { lp: 1200, vol: 0.3 }); },
  socket_set: (S, o, t, p) => { S.inst('glass', o, t, 1.2, MIDI(64 + ((p.relic || 1) * 4)), 0.9); },
  spire_light: (S, o, t) => { [0, 7, 12, 16, 19].forEach((n, i) => S.inst('glass', o, t + i * 0.06, 1.2, MIDI(72 + n), 0.8)); },
  spire_beam: (S, o, t) => { S.tone(o, t, 0.8, 600, { type: 'sine', slide: 2, d: 0.6, s: 0.1, vol: 0.14 }); },
  portal_open: (S, o, t) => { S.noise(o, t, 1.8, { bp: 300, bpEnd: 2400, q: 1, a: 0.5, d: 1.2, s: 0.2, vol: 0.3 }); [0, 5, 12].forEach((n, i) => S.inst('glass', o, t + i * 0.15, 1.5, MIDI(55 + n), 0.8)); },
  portal_travel: (S, o, t) => { S.noise(o, t, 1.6, { bp: 200, bpEnd: 3000, q: 1, a: 0.6, d: 1, s: 0.2, vol: 0.3 }); S.tone(o, t, 1.4, 110, { type: 'sawtooth', slide: 4, a: 0.5, d: 0.8, s: 0.2, lp: 1200, vol: 0.2 }); },
  golem_rise: (S, o, t) => { S.tone(o, t, 0.8, 70, { type: 'sine', slide: 1.5, a: 0.3, d: 0.4, s: 0.2, vol: 0.4 }); S.noise(o, t, 0.8, { lp: 500, a: 0.3, d: 0.4, s: 0.3, vol: 0.3 }); },
  raid_horn: (S, o, t) => { S.tone(o, t, 1.8, 130, { type: 'sawtooth', a: 0.2, d: 0.3, s: 0.8, r: 0.6, lp: 800, vol: 0.28 }); S.tone(o, t, 1.8, 195, { type: 'sawtooth', a: 0.25, d: 0.3, s: 0.7, r: 0.6, lp: 900, vol: 0.18 }); },
  herald_horn: (S, o, t) => { S.tone(o, t, 1.4, 98, { type: 'sawtooth', a: 0.12, d: 0.3, s: 0.9, r: 0.5, lp: 700, vol: 0.3 }); S.tone(o, t + 0.5, 1.2, 147, { type: 'sawtooth', a: 0.1, d: 0.3, s: 0.9, r: 0.5, lp: 800, vol: 0.2 }); },
  raid_win: (S, o, t) => { [0, 4, 7, 12, 16, 19].forEach((n, i) => S.inst('bell', o, t + i * 0.12, 0.8, MIDI(67 + n), 0.8)); },
  trade: (S, o, t) => { S.tone(o, t, 0.12, 1500, { type: 'sine', d: 0.08, s: 0.01, vol: 0.12 }); S.tone(o, t + 0.06, 0.2, 2000, { type: 'sine', d: 0.14, s: 0.01, vol: 0.1 }); },
  lens_switch: (S, o, t) => { for (let i = 0; i < 7; i++) S.tone(o, t + i * 0.045, 0.4, MIDI(72 + [0, 2, 4, 7, 9, 12, 16][i]), { type: 'sine', a: 0.01, d: 0.3, s: 0.02, vol: 0.09 }); S.noise(o, t, 0.5, { hp: 4000, a: 0.1, d: 0.4, s: 0.01, vol: 0.06 }); },
  boss_roar: (S, o, t) => { S.tone(o, t, 1.6, 60, { type: 'sawtooth', slide: 0.6, a: 0.1, d: 1, s: 0.2, r: 0.5, lp: 500, vol: 0.5 }); S.noise(o, t, 1.4, { bp: 300, q: 0.7, a: 0.1, d: 1, s: 0.2, vol: 0.3 }); },
  boss_slam: (S, o, t) => { S.tone(o, t, 0.9, 55, { type: 'sine', slide: 0.35, d: 0.7, s: 0.01, vol: 0.8 }); S.noise(o, t, 0.5, { lp: 900, d: 0.4, s: 0.01, vol: 0.6 }); },
  boss_cast: (S, o, t) => { S.tone(o, t, 0.8, 200, { type: 'sawtooth', slide: 3, a: 0.2, d: 0.5, s: 0.1, lp: 1500, vol: 0.16 }); },
  boss_defeat: (S, o, t) => { S.tone(o, t, 2.5, 90, { type: 'sawtooth', slide: 0.3, d: 2, s: 0.01, lp: 600, vol: 0.4 }); [0, 4, 7, 12, 16].forEach((n, i) => S.inst('bell', o, t + 0.6 + i * 0.15, 1.5, MIDI(60 + n), 0.9)); },
  credits_start: (S, o, t) => { [0, 7, 12, 16].forEach((n, i) => S.inst('strings', o, t + i * 0.3, 3, MIDI(55 + n), 0.9)); },
  credits_end: (S, o, t) => { },
  cut_hit: (S, o, t) => { S.tone(o, t, 0.6, 62, { type: 'sine', slide: 0.55, d: 0.5, s: 0.01, vol: 0.55 }); S.noise(o, t, 0.25, { lp: 2400, lpEnd: 300, d: 0.2, s: 0.01, vol: 0.32 }); S.noise(o, t, 0.05, { hp: 5000, vol: 0.14 }); },
  riser: (S, o, t) => { S.noise(o, t, 1.0, { bp: 400, bpEnd: 5200, q: 1.2, a: 0.9, d: 0.1, s: 0.8, r: 0.05, vol: 0.28 }); S.tone(o, t, 1.0, 180, { type: 'sawtooth', slide: 4, a: 0.9, d: 0.1, s: 0.8, r: 0.05, lp: 3000, vol: 0.07 }); },
  wind_swell: (S, o, t) => { S.noise(o, t, 2.8, { bp: 500, bpEnd: 900, q: 0.7, a: 1.1, d: 1.2, s: 0.3, r: 0.8, vol: 0.12 }); },
  title_tick: (S, o, t) => { S.tone(o, t, 0.05, 2200 + ((t * 977) % 7) * 120, { type: 'sine', d: 0.03, s: 0.01, vol: 0.07 }); },
  child_laugh: (S, o, t) => { for (let i = 0; i < 4; i++) S.tone(o, t + i * 0.09, 0.08, 900 + (i % 2) * 200, { type: 'triangle', slide: 1.2, d: 0.06, s: 0.01, vol: 0.1 }); },
  villager_hello: (S, o, t) => { S.tone(o, t, 0.2, 280, { type: 'triangle', slide: 1.3, a: 0.02, d: 0.15, s: 0.3, lp: 1400, vol: 0.14 }); S.tone(o, t + 0.12, 0.25, 350, { type: 'triangle', slide: 1.1, a: 0.02, d: 0.2, s: 0.3, lp: 1400, vol: 0.14 }); },
  villager_hmm: (S, o, t) => { S.tone(o, t, 0.35, 210, { type: 'triangle', slide: 0.85, a: 0.03, d: 0.25, s: 0.2, lp: 900, vol: 0.14 }); },
  villager_yes: (S, o, t) => { S.tone(o, t, 0.15, 300, { type: 'triangle', slide: 1.3, d: 0.1, s: 0.2, lp: 1500, vol: 0.14 }); S.tone(o, t + 0.1, 0.2, 400, { type: 'triangle', slide: 1.2, d: 0.14, s: 0.2, lp: 1500, vol: 0.14 }); },
  villager_no: (S, o, t) => { S.tone(o, t, 0.25, 260, { type: 'triangle', slide: 0.7, d: 0.2, s: 0.2, lp: 1000, vol: 0.14 }); },
  villager_hurt: (S, o, t) => { S.tone(o, t, 0.2, 450, { type: 'sawtooth', slide: 0.6, d: 0.15, s: 0.1, lp: 1800, vol: 0.14 }); },
  villager_alarm: (S, o, t) => { S.tone(o, t, 0.3, 500, { type: 'sawtooth', slide: 1.5, a: 0.02, d: 0.2, s: 0.4, lp: 2000, vol: 0.12 }); },
  villager_chat: (S, o, t) => { for (let i = 0; i < 3; i++) S.tone(o, t + i * 0.13, 0.1, 250 + ((i * 7) % 3) * 40, { type: 'triangle', d: 0.07, s: 0.2, lp: 1000, vol: 0.07 }); },
});
// materials: hit, break, place, step, land
// the voice of a Lens for one material hit: a block broken in a Papercraft realm crackles like paper wherever the listener stands
function styledFoley(S, o, t, kind, p, F, vol, s, j) {
  const sx = S.style.sfx, base = Math.max(90, F.tone || 220) * j, n = kind === 'break' ? 5 : kind === 'step' ? 1 : 2;
  switch (sx) {
    case 'paper': for (let i = 0; i < n; i++) S.noise(o, t + i * 0.028 + (i % 2) * 0.01, 0.05, { hp: 3200 + i * 500, bp: 5200 * j, q: 0.7, d: 0.04, s: 0.01, vol: vol * s * 0.75 }); if (kind === 'break') S.noise(o, t + 0.02, 0.2, { bp: 6200, bpEnd: 2300, q: 0.8, a: 0.01, d: 0.16, s: 0.05, vol: vol * 0.5 }); return true;
    case 'chip': S.tone(o, t, kind === 'break' ? 0.16 : 0.07, base * 1.5, { type: 'square', slide: kind === 'break' ? 0.35 : 0.8, d: 0.06, s: 0.05, vol: vol * s * 0.5 }); S.noise(o, t, 0.04, { hp: 3000, vol: vol * s * 0.3 }); return true;
    case 'tele': S.tone(o, t, 0.05, 520 * j, { type: 'square', d: 0.04, s: 0.01, vol: vol * s * 0.4 }); if (kind === 'break') S.tone(o, t + 0.05, 0.05, 330 * j, { type: 'square', d: 0.04, s: 0.01, vol: vol * s * 0.4 }); S.noise(o, t, 0.03, { hp: 5200, vol: vol * s * 0.3 }); return true;
    case 'synth': S.tone(o, t, 0.14, base * 2, { type: 'sawtooth', slide: 0.45, lp: 2200, lpEnd: 500, d: 0.1, s: 0.01, vol: vol * s * 0.6 }); S.noise(o, t, 0.06, { hp: 4200, d: 0.05, s: 0.01, vol: vol * s * 0.4 }); return true;
    case 'precise': S.tone(o, t, 0.05, 1700 * j, { type: 'triangle', d: 0.03, s: 0.01, vol: vol * s * 0.6 }); S.noise(o, t, 0.02, { hp: 6000, vol: vol * s * 0.35 }); if (kind === 'break') S.tone(o, t + 0.04, 0.05, 2500 * j, { type: 'triangle', d: 0.03, s: 0.01, vol: vol * 0.4 }); return true;
    case 'wood': S.tone(o, t, 0.12, 190 * j, { type: 'triangle', slide: 0.6, d: 0.09, s: 0.01, vol: vol * s * 0.9 }); S.noise(o, t, 0.05, { bp: 1500 * j, q: 2.5, d: 0.04, s: 0.01, vol: vol * s * 0.5 }); return true;
    case 'wobble': S.tone(o, t, 0.2, base, { type: 'sine', slide: 0.55, vib: [14, 0.05], d: 0.16, s: 0.01, vol: vol * s * 0.8 }); S.noise(o, t, 0.08, { lp: 900, d: 0.06, s: 0.01, vol: vol * s * 0.4 }); return true;
    case 'bright': S.tone(o, t, 0.1, 1300 * j, { type: 'sine', slide: 0.7, d: 0.08, s: 0.01, vol: vol * s * 0.5 }); S.noise(o, t, 0.05, { hp: 4500, d: 0.04, s: 0.01, vol: vol * s * 0.4 }); return true;
    case 'soft': S.noise(o, t, 0.2, { lp: 1500, bp: 700 * j, q: 0.5, a: 0.03, d: 0.15, s: 0.05, vol: vol * s * 0.7 }); S.tone(o, t, 0.2, 380 * j, { type: 'sine', a: 0.03, d: 0.15, s: 0.01, vol: vol * s * 0.25 }); return true;
    default: return false;
  }
}
function foleyEvent(S, o, t, kind, p) {
  const F = FOLEY[p.family] || FOLEY.stone, s = Math.max(0.3, Math.min(1.6, p.strength === undefined ? 1 : p.strength));
  const vol = kind === 'break' ? 0.34 : kind === 'place' ? 0.24 : kind === 'hit' ? 0.2 : kind === 'land' ? 0.3 : 0.14;
  const dur = kind === 'break' ? 0.28 : kind === 'step' ? 0.09 : 0.14;
  const j = 0.88 + 0.24 * (((t * 977) % 1 + 1) % 1);
  if (S.style && styledFoley(S, o, t, kind, p, F, vol, s, j)) return;
  if (F.k === 'rustle') S.noise(o, t, dur * 1.2, { bp: F.bp * j, q: 0.6, lp: F.lp, a: 0.01, d: dur, s: 0.1, vol: vol * s });
  else if (F.k === 'crunch') { for (let i = 0; i < (kind === 'step' ? 2 : 4); i++) S.noise(o, t + i * 0.025, 0.04, { bp: F.bp * j, q: 1.2, lp: F.lp, d: 0.03, s: 0.01, vol: vol * s * 0.9 }); }
  else if (F.k === 'ting') { S.tone(o, t, 0.4, F.tone * j, { type: 'sine', d: 0.3, s: 0.01, vol: vol * s * 0.6 }); S.noise(o, t, 0.05, { bp: F.bp, vol: vol * s * 0.6 }); if (kind === 'break') S.tone(o, t + 0.03, 0.3, F.tone * 1.5 * j, { type: 'sine', d: 0.2, s: 0.01, vol: vol * 0.4 }); }
  else if (F.k === 'knock') { S.tone(o, t, 0.1, F.tone * j, { type: 'triangle', slide: 0.6, d: 0.07, s: 0.01, vol: vol * s }); S.noise(o, t, dur, { bp: F.bp * j, q: 1, lp: F.lp, d: 0.06, s: 0.01, vol: vol * s * 0.6 }); }
  else if (F.k === 'hard') { S.tone(o, t, 0.1, F.tone * j, { type: 'sine', slide: 0.5, d: 0.07, s: 0.01, vol: vol * s * 0.9 }); S.noise(o, t, dur, { bp: F.bp * j, q: 0.9, lp: F.lp, d: 0.08, s: 0.01, vol: vol * s }); }
  else { S.tone(o, t, 0.12, Math.max(50, F.tone) * j, { type: 'sine', slide: 0.6, d: 0.09, s: 0.01, vol: vol * s * 0.8 }); S.noise(o, t, dur, { bp: F.bp * j, q: 0.7, lp: F.lp, d: 0.08, s: 0.01, vol: vol * s * 0.7 }); }
  if (kind === 'break') S.noise(o, t + 0.06, 0.22, { bp: F.bp * 0.7, q: 0.6, lp: F.lp, d: 0.18, s: 0.01, vol: vol * 0.5 });
}
function creatureEvent(S, o, t, kind, p) {
  const sp = p.species || 'pig', v = VOICE[sp] || (() => { const h = PH.hashStr(sp); return [150 + (h % 500), (h >> 5) % 30, 0.3, 0.3]; })();
  let f0 = v[0], len = v[3] * (kind === 'death' ? 1.6 : kind === 'attack' ? 0.7 : kind === 'alert' ? 0.8 : 1), wob = v[1], br = v[2];
  const dir = kind === 'death' ? 0.4 : kind === 'hurt' ? 1.3 : kind === 'alert' ? 1.4 : kind === 'attack' ? 1.2 : 1;
  const hostile = (SPECIES[sp] && SPECIES[sp].hostile);
  const type = hostile ? 'sawtooth' : 'triangle';
  S.tone(o, t, len, f0 * dir, { type, slide: kind === 'death' ? 0.35 : 0.85, a: 0.01, d: len * 0.7, s: 0.3, r: 0.1, lp: hostile ? 1400 : 2600, lpEnd: 500, vib: wob ? [wob * 0.5 + 6, 0.03 + wob * 0.001] : undefined, vol: kind === 'idle' ? 0.12 : 0.22 });
  if (br > 0) S.noise(o, t, len, { bp: f0 * 2.2, q: 2, a: 0.01, d: len * 0.6, s: 0.2, vol: br * 0.1 });
}

// ---- the engine ----------------------------------------------------------------------------------
class AudioEngine {
  constructor(game) {
    this.g = game; this.c = null; this.S = null; this.lensId = 'photoreal'; this.vol = { music: 0.6, ambient: 0.7, sfx: 0.8 };
    this.theme = null; this.nextBar = 0; this.barIndex = 0; this.themeWant = 'main'; this.rng = PH.rng(0xa0d10);
    this.ambT = 0; this.envT = 0; this.openness = 0.5; this.enclosed = 0; this.underwater = false; this.lastEvt = new Map(); this.active = 0;
    this.nodes = {}; this.chipBusy = 0; this.bossLevel = 0; this.worldOn = false; this.musicFade = 1;
  }
  unlock() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this.c = new AC({ sampleRate: 48000, latencyHint: 'interactive' });
      this.S = new Synth(this.c); this.S.style = STYLE[this.lensId];
      this.setVolumes(this.vol.music, this.vol.ambient, this.vol.sfx);
      this.buildAmbience();
      this.nextBar = this.c.currentTime + 0.3; this.barIndex = 0;
      if (this.realmWant) this.setRealm(this.realmWant, true);
    } catch (e) { console.warn('audio unavailable', e); this.c = null; }
  }
  setVolumes(m, a, s) { this.vol = { music: m, ambient: a, sfx: s }; if (!this.S) return; this.S.bus.music.gain.setTargetAtTime(m, this.c.currentTime, 0.05); this.S.bus.amb.gain.setTargetAtTime(a, this.c.currentTime, 0.05); this.S.bus.sfx.gain.setTargetAtTime(s, this.c.currentTime, 0.05); this.S.bus.ui.gain.setTargetAtTime(s, this.c.currentTime, 0.05); }
  setLens(id, instant) { if (id !== this.lensId && this.c) this.askedAt = { t: this.c.currentTime, from: this.lensId, to: id }; this.lensId = id; if (this.S) this.S.style = STYLE[id] || STYLE.photoreal; /* the arrangement changes on the next bar; one-shots change at once */ }
  // ambience that crossfades with the realm: a pad and a coloured noise bed voiced for each Lens, two sets trading places over a few seconds
  setRealm(info, first) {
    this.realmWant = info;
    const c = this.c, a = this.nodes; if (!c || !a.rs) return;
    const V = REALM_AMB[info.lens] || REALM_AMB[1], now = c.currentTime, tc = first ? 0.05 : 0.9;
    const next = a.rs.cur ^ 1, cur = a.rs.cur, set = a.rs.sets[next];
    set.oscs.forEach((o, i) => { o.type = V.type; const iv = V.ints[i % V.ints.length]; o.frequency.setValueAtTime(MIDI(V.root + iv), now); o.detune.setValueAtTime((i - 1) * 6, now); });
    set.lp.frequency.setValueAtTime(V.lp || 6000, now); set.nf.type = V.nType || 'bandpass'; set.nf.frequency.setValueAtTime(V.nF, now); set.nf.Q.setValueAtTime(V.nQ || 0.8, now);
    set.gain.gain.setTargetAtTime(V.vol, now, tc); set.ngain.gain.setTargetAtTime(V.nVol, now, tc);
    const old = a.rs.sets[cur]; old.gain.gain.setTargetAtTime(0, now, tc); old.ngain.gain.setTargetAtTime(0, now, tc);
    a.rs.cur = next; this.ambLens = info.lens; this.ambAt = now;
  }
  enterWorld() { this.worldOn = true; this.barIndex = 0; }
  leaveWorld() { this.worldOn = false; }
  // --- one-shot events, spatialised with HRTF ---
  event(name, pos, opts) {
    if (!this.c || this.c.state !== 'running') return;
    const now = this.c.currentTime, last = this.lastEvt.get(name + (opts && opts.family || ''));
    if (last !== undefined && now - last < (name.startsWith('step') ? 0.05 : 0.025)) return;
    this.lastEvt.set(name + (opts && opts.family || ''), now);
    if (this.active > 48) return;
    const g = this.g, p = pos || {}, ui = !pos;
    let out;
    if (!ui && p.x !== undefined && g.player) {
      const dx = p.x - g.player.x, dy = (p.y || 0) - (g.player.y + 1.6), dz = p.z - g.player.z, d = Math.hypot(dx, dy, dz);
      if (d > 64) return;
      const pn = this.c.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 2; pn.rolloffFactor = 1.1; pn.maxDistance = 80;
      pn.positionX.value = p.x; pn.positionY.value = p.y || 0; pn.positionZ.value = p.z;
      const send = this.c.createGain(); send.gain.value = 0.35 * (this.S.style.wet || 0.2) * 1.4; pn.connect(this.S.bus.sfx); pn.connect(send); send.connect(this.S.verbIn);
      out = pn;
    } else out = this.S.bus.ui;
    const t = now + 0.004; this.active++; setTimeout(() => { this.active--; }, 900);
    const a = name.split('_'), S = this.S, keep = S.style;
    if (!ui && p.x !== undefined && g.world && !g.settings.unify) { const li = g.world.lensAtBlock(p.x, p.y || 0, p.z); S.style = STYLE[LENSES[li].id] || keep; }
    const crush = S.style.crush ? S.insert(out, S.style.crush) : out;
    this.play(S, crush, t, name, opts || {});
    S.style = keep;
  }
  play(S, out, t, name, p) {
    let fn = SFX[name];
    if (fn) { this.styled(S, out, t, () => fn(S, out, t, p)); return; }
    const m = name.match(/^block_(hit|break|place)$/);
    if (m) { this.styled(S, out, t, () => foleyEvent(S, out, t, m[1], p)); return; }
    if (name === 'step' || name === 'land' || name === 'step_water') { if (name === 'step_water') SFX.splash(S, out, t); else foleyEvent(S, out, t, name, p); return; }
    const mv = name.match(/^mob_(hurt|death|attack|alert|idle)$/);
    if (mv) { this.styled(S, out, t, () => creatureEvent(S, out, t, mv[1], p)); return; }
    if (name === 'chime') { const pitch = p.pitch || 0, st = S.style; const f = MIDI(54 + pitch); S.inst(st.lead === 'strings' || st.lead === 'saw' ? 'bell' : st.lead, out, t, 0.8, f, 0.9); return; }
    if (name.startsWith('boss_')) { SFX.boss_cast(S, out, t); return; }
  }
  // chip lenses share four channels between music and effects: effects borrow two and duck the music
  styled(S, out, t, fn) {
    const st = S.style;
    if (st.chip) { this.chipBusy = this.c.currentTime + 0.35; }
    fn();
  }
  // --- continuous layers ---
  buildAmbience() {
    const c = this.c, S = this.S, a = this.nodes;
    const mk = (type, f, q, g) => { const src = c.createBufferSource(); src.buffer = S.noiseBuf; src.loop = true; src.loopStart = 0.3; src.loopEnd = 2.2; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gn = c.createGain(); gn.gain.value = 0; src.connect(fl); fl.connect(gn); gn.connect(S.bus.amb); src.start(); return { src, fl, gn }; };
    a.wind = mk('bandpass', 420, 0.6); a.rain = mk('highpass', 2400, 0.5); a.water = mk('bandpass', 700, 1.1); a.cave = mk('lowpass', 140, 0.8); a.fire = mk('bandpass', 1800, 1.4); a.wind2 = mk('lowpass', 260, 0.7);
    const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = 0.13; lg.gain.value = 180; lf.connect(lg); lg.connect(a.wind.fl.frequency); lf.start();
    const lf2 = c.createOscillator(), lg2 = c.createGain(); lf2.frequency.value = 0.37; lg2.gain.value = 300; lf2.connect(lg2); lg2.connect(a.water.fl.frequency); lf2.start();
    // a low drone for caves and the other realms
    a.drone = [0, 7.02].map(det => { const o = c.createOscillator(), gn = c.createGain(); o.type = 'sine'; o.frequency.value = 55 * Math.pow(2, det / 12); gn.gain.value = 0; o.connect(gn); gn.connect(S.bus.amb); o.start(); return gn; });
    a.rs = { cur: 0, sets: [0, 1].map(() => { const g = c.createGain(); g.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000; lp.connect(g); g.connect(S.bus.amb); const oscs = [0, 1, 2].map(() => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 110; const og = c.createGain(); og.gain.value = 0.34; o.connect(og); og.connect(lp); o.start(); return o; }); const ns = c.createBufferSource(); ns.buffer = S.noiseBuf; ns.loop = true; ns.loopStart = 0.2; ns.loopEnd = 2.3; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 800; const ng = c.createGain(); ng.gain.value = 0; ns.connect(nf); nf.connect(ng); ng.connect(S.bus.amb); ns.start(); return { gain: g, lp, oscs, nf, ngain: ng }; }) };
    a.pad = [0, 7.02, 12, 15.9].map(det => { const o = c.createOscillator(), gn = c.createGain(); o.type = 'triangle'; o.frequency.value = 220 * Math.pow(2, det / 12); gn.gain.value = 0; o.connect(gn); gn.connect(S.bus.amb); o.start(); return gn; });
    // muffle for under water on the whole mix
    S.muffle = c.createBiquadFilter(); S.muffle.type = 'lowpass'; S.muffle.frequency.value = 20000; S.master.disconnect(); S.master.connect(S.muffle); S.muffle.connect(S.eqHead || S.comp);
  }
  analyse() {
    const g = this.g, w = g.world, p = g.player; if (!w || !p) return;
    const ex = p.x, ey = p.y + 1.6, ez = p.z;
    let open = 0, dist = 0, hit = 0;
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.5, 0.7], [-0.7, 0.5, 0.7], [0.7, 0.5, -0.7], [-0.7, 0.5, -0.7], [0, 1, 0], [0, -1, 0]];
    for (const d of dirs) { const l = Math.hypot(d[0], d[1], d[2]); const h = PHYS.raycast(w, ex, ey, ez, d[0] / l, d[1] / l, d[2] / l, 28); if (h && PH.T_SOLID[h.v & 1023]) { hit++; dist += h.t; } else { open++; dist += 28; } }
    this.openness = open / dirs.length; this.meanDist = dist / dirs.length; this.enclosed = 1 - this.openness;
    this.sky = w.skyLight(Math.floor(ex), Math.floor(ey), Math.floor(ez)) / 15;
    this.biome = PH.BIOMES[w.biomeAt(Math.floor(ex), Math.floor(ez))];
    this.underwater = g.state.underwater === 1;
    let fireNear = 0; const px = Math.floor(ex), py = Math.floor(ey), pz = Math.floor(ez);
    for (let k = 0; k < 14; k++) { const x = px + ((k * 5 + 1) % 9) - 4, z = pz + ((k * 7 + 2) % 9) - 4, y = py + ((k * 3) % 5) - 2; const id = w.id(x, y, z); if (id === PH.ID.fire || id === PH.ID.hearth || id === PH.ID.lava) fireNear++; }
    this.fireNear = Math.min(1, fireNear / 3);
    let waterNear = 0; for (let k = 0; k < 14; k++) { const x = px + ((k * 3 + 1) % 11) - 5, z = pz + ((k * 5 + 2) % 11) - 5; if (w.id(x, py - 1, z) === PH.ID.water || w.id(x, py, z) === PH.ID.water) waterNear++; }
    this.waterNear = Math.min(1, waterNear / 3);
  }
  update(dt) {
    const c = this.c; if (!c || !this.S) return;
    if (c.state === 'suspended') return;
    const g = this.g, S = this.S, a = this.nodes, now = c.currentTime;
    this.musicFade += (1 - this.musicFade) * Math.min(1, dt * 2);
    // listener
    if (this.worldOn && g.camera && g.player) {
      const L = c.listener, cam = g.camera; const d = new THREE.Vector3(); cam.getWorldDirection(d);
      const pos = cam.position;
      if (L.positionX) { L.positionX.value = pos.x; L.positionY.value = pos.y; L.positionZ.value = pos.z; L.forwardX.value = d.x; L.forwardY.value = d.y; L.forwardZ.value = d.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    }
    this.envT -= dt;
    if (this.worldOn && g.playing && this.envT <= 0) { this.envT = 0.3; this.analyse(); }
    if (this.worldOn && g.playing && g.world) {
      const w = g.world, dim = w.dim, weather = g.weather, day = g.state.dayTime, night = day > 0.55 && day < 0.97;
      const cave = dim === 0 && this.sky < 0.35 && this.enclosed > 0.2;
      const o = this.openness, wl = weather.level * (dim === 0 ? 1 : 0);
      const tgt = (n, v, tc = 0.5) => n.gain.setTargetAtTime(this.underwater ? v * 0.3 : v, now, tc);
      tgt(a.wind.gn, dim === 0 ? (0.04 + 0.08 * o + wl * 0.08) * (cave ? 0.1 : 1) : dim === 2 ? 0.12 : 0.05); a.wind.fl.frequency.setTargetAtTime(380 + wl * 500, now, 0.5);
      tgt(a.wind2.gn, dim === 2 ? 0.1 : 0.02 * o);
      tgt(a.rain.gn, (wl > 0.1 && this.sky > 0.5 ? 0.05 + wl * 0.13 : wl > 0.1 ? 0.02 : 0));
      tgt(a.water.gn, this.waterNear * 0.12 + (this.underwater ? 0.06 : 0));
      tgt(a.cave.gn, cave ? 0.18 : dim === 1 ? 0.2 : 0);
      tgt(a.fire.gn, this.fireNear * 0.13 + (dim === 1 ? 0.04 : 0));
      a.drone[0].gain.setTargetAtTime(cave ? 0.05 : dim === 1 ? 0.07 : 0, now, 1.5); a.drone[1].gain.setTargetAtTime(cave ? 0.025 : dim === 1 ? 0.05 : 0, now, 1.5);
      const paleAmt = dim === 2 ? 0.035 : 0; a.pad.forEach((n, i) => n.gain.setTargetAtTime(paleAmt * (0.6 + 0.4 * Math.sin(now * 0.2 + i)), now, 2));
      // reverb follows the space
      const sec = cave ? 3.4 : this.enclosed > 0.55 ? 1.5 : this.enclosed > 0.25 ? 0.9 : 0.5;
      S.setReverb(this.underwater ? 3 : sec, this.underwater ? 0.5 : 0.12 + this.enclosed * 0.35 + (cave ? 0.2 : 0));
      S.muffle.frequency.setTargetAtTime(this.underwater ? 650 : 20000, now, 0.12);
      // scattered events: birds by day, crickets by night, drips and rumbles in caves, frogs in swamps
      this.ambT -= dt;
      if (this.ambT <= 0) {
        this.ambT = 0.7 + this.rng() * 2.2;
        const bn = this.biome ? this.biome.name : '', r = this.rng();
        const at = now + 0.05, out = S.bus.amb, pn = (this.rng() - 0.5) * 1.6;
        if (cave && r < 0.6) { const f = 900 + this.rng() * 900; S.tone(S.pan(out, pn), at, 0.3, f, { type: 'sine', slide: 0.6, d: 0.2, s: 0.01, vol: 0.08 }); S.tone(S.pan(S.verbIn, pn), at, 0.3, f, { type: 'sine', slide: 0.6, d: 0.2, s: 0.01, vol: 0.2 }); }
        else if (cave && r < 0.68) S.noise(out, at, 1.4, { lp: 200, a: 0.3, d: 1, s: 0.2, vol: 0.2 });
        else if (dim === 0 && !cave && !night && this.sky > 0.5 && wl < 0.3 && r < 0.7 && !/ocean|desert|tundra|ice|alpine/.test(bn)) { const f = 2200 + this.rng() * 1800, n = 1 + Math.floor(this.rng() * 4); for (let i = 0; i < n; i++) S.tone(S.pan(out, pn), at + i * 0.09, 0.07, f * (1 + i * 0.08), { type: 'sine', slide: 1.4, d: 0.05, s: 0.01, vol: 0.05 }); }
        else if (dim === 0 && night && !cave && wl < 0.3 && r < 0.6) { const f = 4200; for (let i = 0; i < 6; i++) S.tone(S.pan(out, pn), at + i * 0.05, 0.03, f, { type: 'sine', d: 0.02, s: 0.01, vol: 0.02 }); }
        else if (/mangrove|jungle/.test(bn) && r < 0.8) S.tone(S.pan(out, pn), at, 0.2, 140 + this.rng() * 60, { type: 'square', slide: 1.5, d: 0.15, s: 0.01, lp: 600, vol: 0.05 });
        else if (dim === 1 && r < 0.4) S.noise(out, at, 0.15, { hp: 3000, vol: 0.05 });
      }
    } else if (a.wind) for (const k of ['wind', 'rain', 'water', 'cave', 'fire', 'wind2']) a[k].gn.gain.setTargetAtTime(0, now, 0.3);
    if (!this.worldOn && a.drone) { a.drone.forEach(n => n.gain.setTargetAtTime(0, now, 0.5)); a.pad.forEach(n => n.gain.setTargetAtTime(0, now, 0.5)); }
    // music, a bar at a time
    this.pickTheme();
    const style = this.lensId;
    while (this.nextBar < now + 1.5 && this.nextBar > 0) {
      const th = this.currentTheme || 'main';
      const barLen = this.scheduleBar(th, this.barIndex, style, this.nextBar);
      this.nextBar += barLen; this.barIndex++;
    }
    if (this.nextBar <= 0) this.nextBar = now + 0.2;
  }
  pickTheme() {
    const g = this.g; let want = 'main';
    if (g.playing && g.world) {
      const dim = g.world.dim, p = g.player, boss = g.entities && g.entities.list.find(e => e.def.boss && !e.dead && !e.removed && Math.hypot(e.x - p.x, e.z - p.z) < 110);
      if (g.credits && g.credits.active) want = 'main';
      else if (boss) want = BOSS_INFO[boss.type].music.replace('boss_', 'boss_');
      else if (dim === 1) want = 'cinder';
      else if (dim === 2) want = 'pale';
      else if (this.sky !== undefined && this.sky < 0.3 && this.enclosed > 0.2) want = 'cave';
      else if (g.villages && g.villages.nearest(p.x, p.z, 55)) want = 'village';
      else want = 'explore';
    }
    if (want !== this.themeWant) { this.themeWant = want; }
    // the theme changes on a bar line
    this.pendingTheme = want;
  }
  scheduleBar(theme, n, style, t0) {
    const S = this.S, want = this.pendingTheme || theme;
    if (want !== this.currentTheme) { this.currentTheme = want; this.barIndex = n = 0; theme = want; }
    const th = THEMES[theme] || THEMES.main;
    const { events, len } = Composer.bar(theme, n, style, 1);
    if (this.barStyle !== style) { (this.styleLog || (this.styleLog = [])).push({ from: this.barStyle, to: style, asked: this.askedAt ? this.askedAt.t : null, bar: t0, barLen: len }); this.barStyle = style; if (this.styleLog.length > 40) this.styleLog.shift(); }
    const out = S.bus.music;
    const send = this.c.createGain(); send.gain.value = (STYLE[style].wet || 0.2); const o2 = this.c.createGain(); o2.connect(out); o2.connect(send); send.connect(S.verbIn);
    if (STYLE[style].delay) { const dl = this.c.createDelay(1); dl.delayTime.value = STYLE[style].delay * (60 / (th.bpm * STYLE[style].tempo)) * 2; const fb = this.c.createGain(); fb.gain.value = 0.35; dl.connect(fb); fb.connect(dl); const dg = this.c.createGain(); dg.gain.value = 0.3; o2.connect(dl); dl.connect(dg); dg.connect(out); }
    const target = STYLE[style].crush ? S.insert(o2, STYLE[style].crush) : o2;
    // the chip lens ducks its melody while an effect holds the shared channels
    const duck = STYLE[style].chip && this.chipBusy > t0 ? true : false;
    for (const e of events) { if (duck && (e.role === 'arp' || e.role === 'lead')) continue; playNote(S, target, e, t0, style); }
    const stamp = this.c.currentTime; setTimeout(() => { try { o2.disconnect(); send.disconnect(); } catch (x) { } }, (len + 4) * 1000);
    return len;
  }
}

// ---- offline rendering of a timeline with the same synthesiser (used for the trailer) ----------------
// spec: { duration, sections: [{ t0, t1, theme, lens, bar0? }], events: [{ t, name, opts }], ambience?: ... }
async function renderAudioTimeline(spec) {
  const sr = 48000, len = Math.ceil(spec.duration * sr);
  const ctx = new OfflineAudioContext(2, len, sr);
  const S = new Synth(ctx, { offline: true, master: spec.master || 0.9 });
  S.setReverb = function (sec, wet) { this.verb.buffer = this.makeIR(sec, 0.42, 3); this.verbOut.gain.value = wet; };
  S.setReverb(2.2, 0.32);
  const secAt = (t) => { for (const s of spec.sections || []) if (t >= s.t0 - 1e-6 && t < s.t1 - 1e-6) return s; return null; };
  const bpm = spec.bpm || 120, barLen = 240 / bpm, buses = new Map();
  const busFor = (sec) => {
    const key = sec.t0 + ':' + sec.lens;
    if (buses.has(key)) return buses.get(key);
    const st = STYLE[sec.lens], bus = ctx.createGain(), g = sec.gain === undefined ? 0.8 : sec.gain;
    bus.gain.setValueAtTime(0.0001, sec.t0); bus.gain.linearRampToValueAtTime(g, sec.t0 + 0.02); bus.gain.setValueAtTime(g, Math.max(sec.t0 + 0.03, sec.t1 - 0.04)); bus.gain.linearRampToValueAtTime(0.0001, sec.t1);
    bus.connect(S.master);
    const send = ctx.createGain(); send.gain.value = st.wet || 0.2; const o2 = ctx.createGain(); o2.connect(bus); o2.connect(send); send.connect(S.verbIn);
    if (st.delay) { const dl = ctx.createDelay(1); dl.delayTime.value = st.delay * (60 / bpm) * 2; const fb = ctx.createGain(); fb.gain.value = 0.35; dl.connect(fb); fb.connect(dl); const dg = ctx.createGain(); dg.gain.value = 0.3; o2.connect(dl); dl.connect(dg); dg.connect(bus); }
    const tgt = st.crush ? S.insert(o2, st.crush) : o2;
    buses.set(key, tgt); return tgt;
  };
  for (let b = 0; b * barLen < spec.duration; b++) {
    const t0 = b * barLen, sec0 = secAt(t0 + 0.001); if (!sec0) continue;
    const { events } = Composer.bar(sec0.theme, b, sec0.lens, sec0.intensity === undefined ? 1 : sec0.intensity, { bpm });
    for (const e of events) {
      const te = t0 + e.t, se = secAt(te); if (!se) continue;
      playNote(S, busFor(se), e, t0, se.lens);
    }
  }
  // the ground under every realm: its own pad and noise colour, crossfaded across each border over about a second and a half
  for (const a of spec.ambience || []) {
    const V = REALM_AMB[a.lens] || REALM_AMB[1], g = ctx.createGain(), fi = 0.8, fo = 0.8, t0 = Math.max(0, a.t0 - fi * 0.5), t1 = a.t1 + fo * 0.5;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + fi * 1.4); g.gain.setValueAtTime(1, Math.max(t0 + fi * 1.4, t1 - fo * 1.4)); g.gain.linearRampToValueAtTime(0, t1 + 0.3);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = V.lp || 6000; lp.connect(g); g.connect(S.bus.amb);
    V.ints.slice(0, 3).forEach((iv, i) => { const o = ctx.createOscillator(); o.type = V.type; o.frequency.value = MIDI(V.root + iv); o.detune.value = (i - 1) * 6; const og = ctx.createGain(); og.gain.value = V.vol * 0.34; o.connect(og); og.connect(lp); o.start(t0); o.stop(t1 + 0.4); });
    const ns = ctx.createBufferSource(); ns.buffer = S.noiseBuf; ns.loop = true; const nf = ctx.createBiquadFilter(); nf.type = V.nType || 'bandpass'; nf.frequency.value = V.nF; nf.Q.value = V.nQ || 0.8; const ng = ctx.createGain(); ng.gain.value = V.nVol; ns.connect(nf); nf.connect(ng); ng.connect(g); ns.start(t0, (t0 * 3.7) % 1.2); ns.stop(t1 + 0.4);
  }
  S.style = STYLE.photoreal;
  for (const ev of spec.events || []) {
    S.style = STYLE[ev.lens] || STYLE.photoreal;
    const out = ctx.createGain(); out.gain.value = ev.gain === undefined ? 1 : ev.gain; out.connect(S.bus.sfx);
    const send = ctx.createGain(); send.gain.value = ev.wet === undefined ? 0.3 : ev.wet; out.connect(send); send.connect(S.verbIn);
    const crush = S.style.crush && !ev.clean ? S.insert(out, S.style.crush) : out;
    AudioEngine.prototype.play.call({ styled: (s2, o, t, fn) => fn() }, S, crush, Math.max(0.001, ev.t), ev.name, ev.opts || {});
  }
  const buf = await ctx.startRendering();
  return { sampleRate: sr, left: buf.getChannelData(0), right: buf.getChannelData(1), duration: spec.duration };
}
G.renderAudioTimeline = renderAudioTimeline;
G.audioDebug = { Composer, THEMES, STYLE, SFX, Synth, AudioEngine };
