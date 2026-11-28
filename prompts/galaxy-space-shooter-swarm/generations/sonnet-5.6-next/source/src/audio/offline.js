// ASCENDANT - WP-H2 FILM AUDIO: deterministic OFFLINE soundtrack renderer (OfflineAudioContext, no wall clock, no Math.random).
// The showcase film is rendered by frame stepping, so real-time WebAudio can't be recorded. The capture tool records engine events + the ship
// "curves" while it steps, then after the last frame calls
//
//     const b64 = await window.__audio.renderFilm(spec);        // base64 16-bit stereo WAV (48 kHz)  <- what tools/capture.mjs pulls out
//     const { left, right, sampleRate } = await window.__audio.renderFilmAudio(spec);   // raw Float32Array channels (peak <= 0.95)
//     const stems = await window.__audio.renderFilmStems(spec); // { sfx, engine, music } base64 WAVs, MASTERED TOGETHER: one gain curve (glue + level +
//                                                               // limiter) from sfx+engine(+music if spec.music) is applied to every stem, so sfx+engine(+music) at unity
//                                                               // gain == the mastered mix (peak <= 0.95); the music stem is pre-ducked by the SFX like in the mix.
//                                                               // (capture-hook.js already uses this; the mix `renderFilm` is the fallback.)
//
// ---- SPEC -----------------------------------------------------------------------------------------------------------------------------
// {
//   duration:   60,                 // seconds (output length is exactly round(duration * sampleRate) samples)      REQUIRED
//   sampleRate: 48000,
//   seed:       7,                  // all randomness is a seeded RNG -> identical spec = identical samples
//   events: [ { t, name, rel?, ... } ],   // t = FILM seconds. name = an ENGINE event ('enemy:destroyed', 'warp:start', 'loot', 'landed', ...: see
//                                         // FILM_EVENT_MAP) or directly a sound name ('laser', 'explosion', 'riser', 'impact', ...: see synth.js SFX).
//                                         // rel = [x, y, z] metres of the source RELATIVE TO THE CAMERA in camera space (x right, y up, -z forward) - this is
//                                         //       exactly what capture-hook.js records. (also accepted: pos: [x,y,z] | {x,y,z}) -> stereo pan + distance gain
//                                         //       + air absorption (+ extra darkening for sources behind the camera). Omitted -> centred.
//                                         // optional per-event: gain (multiplier), size (explosion size), kind ('drone'|'fighter'|'gunship'|'cruiser'),
//                                         //       amount, group:'secondary' (missiles), dur (risers), weapon:'plasma'|'pulse'|'lance'
//   moods:  [ { t, mood } ],        // music timeline: 'space' | 'combat' | 'atmo' | 'calm' (the mood holds until the next entry). Extra keys ignored.
//   curves: [ { t, throttle, speed, altitude, atmo, heat, boost? } ],   // ~30 Hz ship telemetry: drives the engine drone, wind and the reentry roar
//   shots:  [ { id, t0, t1 } ],     // optional: used for cinematic structure (arrival / descent / title hits)
//
//   // ---- optional switches / mix (all optional) ----
//   music: false,                   // my adaptive score (pads/arps/bass/perc following `moods`). DEFAULT false: capture.mjs already mixes score.js and
//                                   //   sidechain-ducks it with this bed; pass filmOptions:{music:true} (and --music off) to use this one instead.
//   sfx: true, engine: true,        // layers: event sound effects / engine+wind+reentry bed
//   cinema: true,                   // cinematic sound design: intro sub swell, risers into combat / warp / reentry / descent, hits on big events,
//                                   //   title hit + outro; music + bed duck under big hits
//   synthShots: true,               // no 'weapon:fire' events in the spec? derive gunfire from 'combat:hit' events (shot leaves dist/1800 s earlier)
//   fadeIn: 1.6, fadeOut: 2.6,      // master fades (seconds). Output is exactly 0 at the first and last sample.
//   mix: { sfx:1, engine:1, music:1, cinema:1, reverb:1, master:1 },   // linear bus multipliers
//   only: 'music'|'sfx'|'engine',   // render a single stem (renderFilmStems does this for you)
//   ceiling: 0.95                   // final sample ceiling (look-ahead limiter); WP-I loudness-normalises afterwards
//   targetRmsDb: -20                // whole-piece RMS level before the limiter (null = leave the mix level alone); glue: true -> bus compressor
//   cutWhoosh: true, intro: true, outroHit: true   // small cinematic extras (transition whoosh before shot cuts, opening sub swell, closing hit)
// }
// Returns { left, right, sampleRate, duration, info:{ counts, events, cinema, peak, rms } }.
import { Rng, hash32 } from '../core/rng.js';
import { SFX, COOL, MOODS, MUSIC_LAYER_GAIN, musicStep, makeNoiseBuffer, makeImpulse, engineTargets, atmoTargets, clamp, sat } from './synth.js';

/** mono bus -> stereo: lows (<240 Hz) stay centred, highs are Haas-widened (right channel delayed `ms`) so pads / noise beds get real width without comb-filtering the bass */
function widen(ctx, input, out, ms = 14) {
  const lo = ctx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 240; lo.Q.value = 0.5; input.connect(lo); lo.connect(out);
  const hi = ctx.createBiquadFilter(); hi.type = 'highpass'; hi.frequency.value = 240; hi.Q.value = 0.5; input.connect(hi);
  const mg = ctx.createChannelMerger(2), dl = ctx.createDelay(0.1); dl.delayTime.value = ms / 1000;
  const gl = ctx.createGain(), gr = ctx.createGain(); gl.gain.value = 0.9; gr.gain.value = 0.9;
  hi.connect(gl); gl.connect(mg, 0, 0); hi.connect(dl); dl.connect(gr); gr.connect(mg, 0, 1); mg.connect(out);
}
const CENTRED = new Set(['impact', 'impact_soft', 'riser', 'sub_swell', 'sub_drop', 'warp_charge', 'warp_jump', 'warp_arrive', 'player_destroyed', 'mission_complete', 'alarm']);

// ---------------------------------------------------------------------------------------------------------------------
// engine event -> sound mapping. Value: rule | [rules] | (event) => rule|[rules]|null.   rule = { sound, gain?, rate?, size?, pos?:false, bus?:'sfx'|'cin',
// duck?:0..1 (music/bed reduction), dt?:s offset, ref?:m (distance falloff), alt?:true (alternate L/R) , ...extra synth options (dur, shield...) }
const KIND_SIZE = { drone: 0.5, fighter: 0.9, gunship: 1.8, cruiser: 3.2 };
export const FILM_EVENT_MAP = {
  'weapon:fire': (e) => (e.group === 'secondary' ? { sound: 'missile', gain: 0.8, pos: false } : { sound: e.weapon === 'lance' ? 'lance' : 'laser', gain: 0.75, rate: e.weapon === 'pulse' ? 1.3 : 1, pos: false, alt: true }),
  'weapon:fire:secondary': { sound: 'missile', gain: 0.8, pos: false },
  'missile:launch': { sound: 'missile', gain: 0.8, pos: false },
  'enemy:fire': { sound: 'laser_enemy', gain: 0.8, ref: 700 },
  'enemy:destroyed': (e) => ({ sound: 'explosion', size: e.size ?? KIND_SIZE[e.kind] ?? 1, gain: 0.9, ref: 900, duck: 0.45 }),
  'combat:hit': { sound: 'hit_confirm', gain: 1, pos: false },
  'player:hit': (e) => ((e.amount ?? 20) >= 30 ? [{ sound: 'hit', gain: 0.9, pos: false, duck: 0.55 }, { sound: 'shield_hit', gain: 0.6, pos: false }] : { sound: 'shield_hit', gain: 0.8, pos: false }),
  'player:destroyed': { sound: 'player_destroyed', gain: 0.9, pos: false, duck: 0.75 },
  'loot': (e) => ({ sound: 'loot', rate: e.kind === 'credits' ? 1.12 : e.kind === 'data' ? 1.25 : 1, gain: 0.8, pos: false }),
  'upgrade:purchased': { sound: 'upgrade', gain: 0.9, pos: false },
  'player:tier': { sound: 'upgrade', gain: 0.9, pos: false },
  'mission:complete': { sound: 'mission_complete', gain: 1, pos: false, duck: 0.4 },
  'mission:completed': { sound: 'mission_complete', gain: 1, pos: false, duck: 0.4 },
  'mission:done': { sound: 'mission_complete', gain: 1, pos: false, duck: 0.4 },
  'warp:request': { sound: 'warp_charge', gain: 0.9, pos: false },
  'warp:start': { sound: 'warp_jump', gain: 0.9, pos: false, duck: 0.7 },
  'warp:arrived': { sound: 'warp_arrive', gain: 0.9, pos: false, duck: 0.5 },
  'warp:denied': { sound: 'deny', gain: 0.8, pos: false },
  'landed': [{ sound: 'touchdown', gain: 1, pos: false, duck: 0.4 }, { sound: 'impact_soft', gain: 0.55, pos: false, bus: 'cin', dt: 0.02 }],
  'takeoff': { sound: 'boost', gain: 0.7, pos: false },
  'system:entered': { sound: 'scan', gain: 0.8, pos: false },
  'body:approach': { sound: 'scan', gain: 0.5, pos: false },
  'autopilot:done': { sound: 'scan', gain: 0.4, pos: false },
  'combat:wave': { sound: 'alarm', gain: 0.45, pos: false },
  'gear': { sound: 'gear', gain: 0.8, pos: false },
  // film-only helper events (WP-I may emit these into the spec by hand)
  'film:hit': { sound: 'impact', gain: 1, pos: false, bus: 'cin', duck: 0.7 },
  'film:riser': (e) => ({ sound: 'riser', dur: e.dur ?? e.amount ?? 2.4, gain: 0.9, pos: false, bus: 'cin' }),
  'film:whoosh': { sound: 'whoosh', gain: 0.8 },
  'ui:menu': null, 'game:start': null, 'combat:loadout': null, 'enemy:spawned': null, 'player:mode': null,
};

// ---------------------------------------------------------------------------------------------------------------------
const relOf = (e) => { const r = e.rel || e.pos; if (Array.isArray(r) && r.length >= 3) return r; if (r && typeof r === 'object' && 'x' in r) return [r.x, r.y, r.z]; return null; };
/** camera-space source position -> { gain, pan, lp } (distance falloff, equal-ish power pan, air absorption, darker behind the camera) */
function spatial(rel, size, ref) {
  const x = rel[0], z = rel[2], d = Math.hypot(rel[0], rel[1], rel[2]);
  if (!(d > 1)) return { gain: 1, pan: 0, lp: 0 };
  const rf = ref ?? 600 * Math.max(1, size || 1);
  let lp = clamp(19000 / (1 + d / 900), 2200, 19000); if (z > 0) lp = Math.min(lp, 7500);
  return { gain: 1 / (1 + Math.pow(d / rf, 1.6)), pan: clamp(x / d, -1, 1) * 0.92, lp };
}
const byT = (a, b) => a.t - b.t;
function lerpCurve(cs, t, k) {            // linear interpolation of field k over time-sorted samples
  let lo = 0, hi = cs.length - 1;
  if (t <= cs[0].t) return cs[0][k] || 0; if (t >= cs[hi].t) return cs[hi][k] || 0;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cs[m].t <= t) lo = m; else hi = m; }
  const A = cs[lo], B = cs[hi], u = (t - A.t) / Math.max(1e-9, B.t - A.t); return (A[k] || 0) + ((B[k] || 0) - (A[k] || 0)) * u;
}

/** cinematic sound design plan: [{ t, rule }] from the mood timeline, shots, curves and events (no engine knowledge needed) */
function planCinema(spec, dur, events, moods, curves, shots, fadeOut) {
  const out = [], has = (name, t0, t1) => events.some((e) => e.name === name && e.t >= t0 && e.t <= t1);
  const push = (t, rule) => { if (t >= 0 && t < dur) out.push({ t, rule: { bus: 'cin', pos: false, ...rule } }); };
  const risers = [];                                            // [start, end] of every planned riser: never stack two builds on top of each other
  const riser = (tEnd, len, gain = 0.8) => { len = Math.min(len, tEnd - 0.05); if (len < 0.6 || risers.some(([s, e]) => tEnd > s - 0.2 && tEnd - len < e + 0.2)) return; risers.push([tEnd - len, tEnd]); push(tEnd - len, { sound: 'riser', dur: len, gain }); };
  if (spec.intro !== false) push(0, { sound: 'sub_swell', dur: Math.min(6.5, dur * 0.3), gain: 0.9 });
  for (let i = 1; i < moods.length; i++) {                       // into combat: build, then a hit on the downbeat of the new section
    if (moods[i].mood === 'combat' && moods[i - 1].mood !== 'combat' && moods[i].t > 1.5) { riser(moods[i].t, 1.6, 0.7); push(moods[i].t, { sound: 'impact_soft', gain: 0.85, duck: 0.4 }); }
  }
  for (const e of events) if (e.name === 'warp:start' && !has('warp:request', e.t - 3.4, e.t)) riser(e.t, 2.4, 0.9);
  if (curves.length > 2) {                                      // reentry: riser + hit on the rising edge of the heat curve
    let quiet = 0, lastEdge = -99;
    for (let i = 0; i < curves.length; i++) {
      const h = curves[i].heat || 0;
      if (h < 0.05) quiet = curves[i].t;
      else if (h > 0.12 && curves[i].t - quiet < 6 && quiet >= 0 && curves[i].t - lastEdge > 8 && curves[i].t > 1) { lastEdge = curves[i].t; riser(curves[i].t, 2.8, 0.85); push(curves[i].t, { sound: 'impact_soft', gain: 0.9, duck: 0.45 }); quiet = 1e9; }
    }
  }
  for (const s of shots) {
    if (!s || s.t0 == null) continue;
    if (s.id === 'arrive' && !has('warp:arrived', s.t0 - 1.2, s.t0 + 1.2)) push(s.t0, { sound: 'impact_soft', gain: 0.8, duck: 0.4 });
    if (s.id === 'descent' && !out.some((c) => c.rule.sound === 'impact_soft' && Math.abs(c.t - s.t0) < 3.5)) { riser(s.t0, 3.0, 0.8); push(s.t0, { sound: 'impact_soft', gain: 0.9, duck: 0.45 }); }
    if (s.id === 'title' && s.t0 > 1 && s.t0 < dur - 0.4) push(s.t0 + 0.25, { sound: 'impact', gain: 1, duck: 0.7 });
  }
  if (!shots.some((s) => s && s.id === 'title') && spec.outroHit !== false && dur > 12) push(dur - fadeOut - 0.6, { sound: 'impact', gain: 0.9, duck: 0.6 });
  // a soft transition whoosh just before every shot cut that has no riser / hit of its own
  if (spec.cutWhoosh !== false) for (const s of shots) {
    if (!s || s.t0 == null || s.t0 < 1.5 || s.t0 > dur - 0.8) continue;
    if (out.some((c) => c.t > s.t0 - 0.9 && c.t < s.t0 + 0.5 && c.rule.sound !== 'sub_swell') || risers.some(([a, b]) => b > s.t0 - 0.5 && a < s.t0)) continue;
    push(s.t0 - 0.2, { sound: 'whoosh', dur: 0.9, gain: 0.32 });
  }
  return out.sort(byT);
}

// ---------------------------------------------------------------------------------------------------------------------
export async function renderFilmAudio(spec = {}) {
  const sr = spec.sampleRate || 48000, dur = Math.max(0.5, +spec.duration || 10), n = Math.round(dur * sr);
  const only = spec.only || null;
  const L = { music: spec.music === true, sfx: spec.sfx !== false, engine: spec.engine !== false, cinema: spec.cinema !== false };
  if (only) { L.music = only === 'music'; L.sfx = only === 'sfx'; L.engine = only === 'engine'; L.cinema = only === 'sfx' && spec.cinema !== false; }
  const mixv = { sfx: 1, engine: 1, music: 1, cinema: 1, reverb: 1, master: 1, ...(spec.mix || {}) };
  const OAC = typeof OfflineAudioContext !== 'undefined' ? OfflineAudioContext : (typeof webkitOfflineAudioContext !== 'undefined' ? webkitOfflineAudioContext : null);
  if (!OAC) throw new Error('renderFilmAudio: OfflineAudioContext is not available');
  const ctx = new OAC(2, n, sr), seed = (spec.seed ?? 1) >>> 0;
  const a = { ctx, voices: 0, subGain: spec.subGain ?? 0.55, rng: new Rng(seed ^ 0x5eed), nW: makeNoiseBuffer(ctx, false), nB: makeNoiseBuffer(ctx, true), revIn: ctx.createGain(), send(dst, amt) { const s = ctx.createGain(); s.gain.value = amt * 0.7; dst.connect(s); s.connect(a.revIn); } };
  const fadeIn = spec.fadeIn ?? 1.6, fadeOut = spec.fadeOut ?? 2.6;

  // ---- graph: buses -> master (fades) -> EQ (rumble cut, presence, air) -> destination. Dynamics are applied in JS afterwards (zero latency). ----------
  const master = ctx.createGain(); master.gain.value = 0;
  const eq = (type, f, gdb, q = 0.707) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gdb; b.Q.value = q; return b; };
  const hp = eq('highpass', 32, 0), e1 = eq('lowshelf', 110, -2.5), e2 = eq('peaking', 2600, 0.8, 0.8), e3 = eq('highshelf', 7500, 0.8);
  master.connect(hp); hp.connect(e1); e1.connect(e2); e2.connect(e3); e3.connect(ctx.destination);
  const bus = (g, to = master) => { const b = ctx.createGain(); b.gain.value = g; b.connect(to); return b; };
  const sfxBus = bus(0.8 * mixv.sfx), cinBus = bus(0.85 * mixv.cinema);
  const engIn = ctx.createGain(); engIn.gain.value = 0.6 * mixv.engine; widen(ctx, engIn, master, 11); const engBus = engIn;
  const duck = bus(1), musIn = ctx.createGain(); musIn.gain.value = 1.15 * mixv.music; widen(ctx, musIn, duck, 17); const musBus = musIn;
  const conv = ctx.createConvolver(); conv.buffer = makeImpulse(ctx, 3.4, 2.2, 99 + (seed & 255));
  const revOut = bus(0.6 * mixv.reverb); a.revIn.connect(conv); conv.connect(revOut);

  const counts = {}, last = {}, duckEvents = [];
  let altCount = 0;
  const dryDuck = only === 'music';             // music stem: the SFX are not rendered, but their ducking of the music still is (so the stems add up to the full mix)
  const playRule = (r, e, tEvt, dry = false) => {
    const t = tEvt + (r.dt || 0); if (t < 0 || t >= dur) return;
    const fn = SFX[r.sound]; if (!fn) return;
    const cd = COOL[r.sound]; if (cd && t - (last[r.sound] ?? -9) < cd) return; last[r.sound] = t;
    const h = hash32(seed, Math.round(t * 1e4), r.sound);                        // every sound gets its own RNG stream: adding/removing an event never changes any other sound
    a.rng = new Rng(h);
    let gain = (r.gain ?? 1) * (e.gain ?? 1), pan = r.pan ?? 0, lp = 0;
    if (r.alt) pan = (altCount++ & 1) ? -0.3 : 0.3;
    else if (r.pan == null && !CENTRED.has(r.sound) && r.bus !== 'cin') pan = (((h >>> 8) % 2001) / 1000 - 1) * 0.2;   // unpositioned effects: subtle, deterministic spread
    const rel = r.pos === false ? null : relOf(e);
    if (rel) { const s = spatial(rel, r.size ?? e.size, r.ref); gain *= s.gain; pan = s.pan; lp = s.lp; if (gain < 0.004) return; }
    if (dry) { if (r.duck) duckEvents.push({ t, depth: r.duck, rel: r.duckRel ?? 0.9 }); return; }
    const dst = ctx.createGain(); dst.gain.value = gain;
    let node = dst;
    if (lp && lp < 18500) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5; dst.connect(f); node = f; }
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
    node.connect(r.bus === 'cin' ? cinBus : sfxBus);
    fn(a, t, { dur: e.dur, size: e.size, rate: e.rate, shield: e.shield, ...r, gain: 1 }, dst);     // event fields (dur/size/rate/shield) are defaults, the rule wins
    if (r.duck) duckEvents.push({ t, depth: r.duck, rel: r.duckRel ?? 0.9 });
    counts[r.sound] = (counts[r.sound] || 0) + 1;
  };

  // ---- 1) event sound effects ---------------------------------------------------------------------------------------------------------
  const events = (spec.events || []).filter((e) => e && Number.isFinite(e.t) && e.t >= 0 && e.t < dur && e.name).slice().sort(byT);
  const synth = [];
  if (spec.synthShots !== false && !events.some((e) => e.name === 'weapon:fire' || e.name === 'laser' || e.name === 'weapon:fire:secondary')) {
    for (const e of events) if (e.name === 'combat:hit') { const rel = relOf(e), d = rel ? Math.hypot(rel[0], rel[1], rel[2]) : 600; const ts = e.t - clamp(d / 1800, 0.03, 1.2); if (ts >= 0) synth.push({ t: ts, name: 'weapon:fire', synth: true }); }
  }
  if (L.sfx || dryDuck) {
    for (const e of events.concat(synth).sort(byT)) {
      let def = FILM_EVENT_MAP[e.name]; if (def === undefined) def = SFX[e.name] ? { sound: e.name } : null; if (typeof def === 'function') def = def(e);
      if (!def) continue;
      for (const r of Array.isArray(def) ? def : [def]) playRule(r, e, e.t, dryDuck);
    }
  }

  // ---- 2) cinematic sound design --------------------------------------------------------------------------------------------------------
  const moods = (spec.moods || []).filter((m) => m && MOODS[m.mood] && Number.isFinite(m.t)).sort(byT);
  if (!moods.length || moods[0].t > 0) moods.unshift({ t: 0, mood: 'calm' });
  const curves = (spec.curves || []).filter((c) => c && Number.isFinite(c.t)).sort(byT);
  const shots = spec.shots || [];
  const cinema = (L.cinema || dryDuck) && spec.cinema !== false ? planCinema(spec, dur, events, moods, curves, shots, fadeOut) : [];
  for (const c of cinema) playRule(c.rule, {}, c.t, dryDuck);

  // ---- 3) engine drone + wind + reentry roar, driven by the curves ------------------------------------------------------------------------
  if (L.engine && curves.length) {
    const E = {};
    E.out = ctx.createGain(); E.out.gain.value = 0; E.out.connect(engBus);
    E.lp = ctx.createBiquadFilter(); E.lp.type = 'lowpass'; E.lp.frequency.value = 200; E.lp.Q.value = 1.2; E.lp.connect(E.out);
    const osc = (type, f, g) => { const o = ctx.createOscillator(), gg = ctx.createGain(); o.type = type; o.frequency.value = f; gg.gain.value = g; o.connect(gg); gg.connect(E.lp); o.start(0); return o; };
    E.o1 = osc('sawtooth', 50, 0.5); E.o2 = osc('square', 75, 0.28); E.o3 = osc('sine', 25, 0.35);      // sub sine reduced for film (headroom / phone speakers)
    const nz = (buf, type, f, q) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(engBus); s.start(0, 0.3); return { fl, g }; };
    E.rum = nz(a.nB, 'bandpass', 120, 0.6); E.hiss = nz(a.nW, 'highpass', 3000, 0.5); E.wind = nz(a.nB, 'bandpass', 500, 0.7);
    E.heat = nz(a.nW, 'bandpass', 1100, 0.5); E.heatLow = nz(a.nB, 'lowpass', 160, 0.7); E.air = nz(a.nW, 'bandpass', 1800, 0.4);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 9; lg.gain.value = 0.12; lfo.connect(lg); lg.connect(E.heat.g.gain); lfo.start(0);
    // control signals @ 30 Hz, smoothed like setTargetAtTime (tau 0.14 s)
    const step = 1 / 30, N = Math.ceil(dur / step) + 1, k = 1 - Math.exp(-step / 0.14);
    const sm = { th: 0, bo: 0, at: 0, he: 0, cr: 0, sp: 0 };
    const P = ['f', 'f2', 'f3', 'lp', 'out', 'rum', 'hiss', 'hissF', 'wind', 'windF', 'heat', 'heatLow', 'air'].reduce((o, key) => { o[key] = new Float32Array(N); return o; }, {});
    for (let i = 0; i < N; i++) {
      const t = i * step, th = lerpCurve(curves, t, 'throttle'), sp = Math.max(0, lerpCurve(curves, t, 'speed')), at = lerpCurve(curves, t, 'atmo'), he = lerpCurve(curves, t, 'heat'), bo = lerpCurve(curves, t, 'boost');
      const cr = sat((Math.log10(sp + 1) - 2.7) / 2.0);
      if (i === 0) { sm.th = th; sm.bo = bo; sm.at = at; sm.he = he; sm.cr = cr; sm.sp = sp; } else { sm.th += (th - sm.th) * k; sm.bo += (bo - sm.bo) * k; sm.at += (at - sm.at) * k; sm.he += (he - sm.he) * k; sm.cr += (cr - sm.cr) * k; sm.sp += (sp - sm.sp) * k; }
      const T = engineTargets(sm.th, sm.sp, sm.bo > 0.5, true, sm.cr), W = atmoTargets(sm.at, sm.sp, sm.he);
      P.f[i] = T.f; P.f2[i] = T.f2; P.f3[i] = T.f3; P.lp[i] = T.lp; P.out[i] = T.out; P.rum[i] = T.rum * 0.8; P.hiss[i] = T.hiss * 1.5; P.hissF[i] = T.hissF;
      P.wind[i] = W.wind * 1.5; P.windF[i] = W.windF; P.heat[i] = W.heat * 1.6; P.heatLow[i] = sat(sm.he) * 0.9; P.air[i] = sm.at * 0.05 * (0.4 + Math.min(1, sm.sp / 450));
    }
    const drive = (param, arr) => { param.setValueAtTime(arr[0], 0); for (let i = 1; i < N; i++) param.linearRampToValueAtTime(arr[i], i * step); };
    drive(E.o1.frequency, P.f); drive(E.o2.frequency, P.f2); drive(E.o3.frequency, P.f3); drive(E.lp.frequency, P.lp); drive(E.out.gain, P.out);
    drive(E.rum.g.gain, P.rum); drive(E.hiss.g.gain, P.hiss); drive(E.hiss.fl.frequency, P.hissF); drive(E.wind.g.gain, P.wind); drive(E.wind.fl.frequency, P.windF);
    drive(E.heat.g.gain, P.heat); drive(E.heatLow.g.gain, P.heatLow); drive(E.air.g.gain, P.air);
  }

  // ---- 4) adaptive music following the mood timeline --------------------------------------------------------------------------------------
  if (L.music) {
    const lay = {}, delay = ctx.createDelay(1.2); delay.delayTime.value = 0.375;
    const fb = ctx.createGain(); fb.gain.value = 0.38; const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2400;
    const wet = ctx.createGain(); wet.gain.value = 0.55; delay.connect(dl); dl.connect(fb); fb.connect(delay); dl.connect(wet); wet.connect(musBus); wet.connect(a.revIn);
    for (const key of ['pad', 'arp', 'bass', 'perc']) { lay[key] = ctx.createGain(); lay[key].gain.value = 0; lay[key].connect(musBus); }
    lay.arp.connect(delay); lay.pad.connect(a.revIn);
    const moodAt = (t) => { let m = moods[0].mood; for (const x of moods) if (x.t <= t + 1e-9) m = x.mood; else break; return m; };
    let cur = null, stepNo = 0, t = 0;
    while (t < dur) {
      const m = moodAt(t);
      if (m !== cur) {                                          // crossfade the layer gains, restart the bar so the pad chord re-triggers immediately
        cur = m; stepNo = 0; const M = MOODS[m];
        for (const key of ['pad', 'arp', 'bass', 'perc']) { if (t === 0) lay[key].gain.setValueAtTime(M[key] * MUSIC_LAYER_GAIN[key], 0); else lay[key].gain.setTargetAtTime(M[key] * MUSIC_LAYER_GAIN[key], t, 0.7); }
      }
      const M = MOODS[cur], sd = 60 / M.bpm / 4;
      a.rng = new Rng(hash32(seed, 'music', stepNo, Math.round(t * 1e3)));
      musicStep(a, lay, stepNo++, t, M, sd); t += sd;
    }
  }

  // ---- 5) automation curves: master fades + music ducking (computed in JS, applied as value curves) ---------------------------------------
  const CN = Math.max(2, Math.ceil(dur * 200));
  const fade = new Float32Array(CN), dk = new Float32Array(CN);
  for (let i = 0; i < CN; i++) {
    const t = (i / (CN - 1)) * dur;
    const fi = fadeIn > 0 ? 0.5 - 0.5 * Math.cos(Math.PI * sat(t / fadeIn)) : 1, fo = fadeOut > 0 ? 0.5 - 0.5 * Math.cos(Math.PI * sat((dur - t) / fadeOut)) : 1;
    fade[i] = fi * fo * mixv.master; dk[i] = 1;
  }
  fade[CN - 1] = 0;
  for (const d of duckEvents) {
    const i0 = Math.max(0, Math.floor(d.t * 200)), i1 = Math.min(CN - 1, Math.ceil((d.t + 0.2 + 4 * d.rel) * 200));
    for (let i = i0; i <= i1; i++) {
      const dt = i / 200 - d.t, env = dt < 0.03 ? dt / 0.03 : dt < 0.18 ? 1 : Math.exp(-(dt - 0.18) / d.rel);
      const v = 1 - d.depth * clamp(env, 0, 1); if (v < dk[i]) dk[i] = v;
    }
  }
  master.gain.setValueCurveAtTime(fade, 0, dur); duck.gain.setValueCurveAtTime(dk, 0, dur);

  // ---- render ---------------------------------------------------------------------------------------------------------------------------------
  const buf = await ctx.startRendering();
  const left = new Float32Array(buf.getChannelData(0)), right = new Float32Array(buf.getChannelData(1));
  const meta = { counts, events: events.length, synthShots: synth.length, cinema: cinema.map((c) => ({ t: +c.t.toFixed(2), sound: c.rule.sound })) };
  if (spec.raw) return { left, right, sampleRate: sr, duration: dur, info: meta };               // un-mastered: renderFilmStems masters the SUM of the stems
  const info = masterStereo(left, right, sr, spec);
  return { left, right, sampleRate: sr, duration: dur, info: { ...meta, ...info } };
}

// ---------------------------------------------------------------------------------------------------------------------
// JS mastering (deterministic, zero latency): DC block -> glue compressor -> level targeting -> look-ahead limiter -> exact-zero edges.
function dcBlock(L, R, sr) {                                    // ~10 Hz one-pole high-pass
  const n = L.length, rc = 1 - (2 * Math.PI * 10) / sr; let xl = 0, yl = 0, xr = 0, yr = 0;
  for (let i = 0; i < n; i++) { const a = L[i], b = R[i]; yl = a - xl + rc * yl; xl = a; yr = b - xr + rc * yr; xr = b; L[i] = yl; R[i] = yr; }
}
/** per-sample gain for the stereo SUM L/R: glue compressor x RMS levelling x look-ahead limiter. Applying the SAME gain to every stem keeps sum(stems) == the mastered mix (<= ceiling). */
function masteringGain(L, R, sr, spec, glue) {
  const n = L.length, ceil = spec.ceiling ?? 0.95, gc = new Float32Array(n);
  if (glue) {   // stereo-linked feed-forward: threshold -22 dBFS, ratio 3, attack 12 ms, release 300 ms, +3.5 dB makeup (the limiter below catches the peaks)
    const att = Math.exp(-1 / (0.012 * sr)), rel = Math.exp(-1 / (0.3 * sr)), thr = -22, ratio = 3, mk = Math.pow(10, 3.5 / 20); let env = 0, g = 1;
    for (let i = 0; i < n; i++) {
      const p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      env = p > env ? att * (env - p) + p : rel * (env - p) + p;
      const db = 20 * Math.log10(Math.max(env, 1e-6)), over = Math.max(0, db - thr), tgt = Math.pow(10, -(over * (1 - 1 / ratio)) / 20) * mk;
      g += (tgt - g) * (tgt < g ? 1 - att : 1 - rel); gc[i] = g;
    }
  } else gc.fill(1);
  let gn = 1; const target = spec.targetRmsDb === undefined ? -20 : spec.targetRmsDb;   // whole-piece RMS target (WP-I loudness-normalises afterwards; keeps the crest factor sane)
  if (target != null) {
    let q = 0; for (let i = 0; i < n; i++) q += (L[i] * L[i] + R[i] * R[i]) * gc[i] * gc[i];
    const cur = Math.sqrt(q / (2 * n)); if (cur > 1e-6) gn = clamp(Math.pow(10, target / 20) / cur, 0.5, 3.2);
  }
  const look = Math.max(1, Math.round(0.005 * sr)), need = new Float32Array(n);          // look-ahead limiter
  for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])) * gc[i] * gn; need[i] = p > ceil ? ceil / p : 1; }
  const m = new Float32Array(n), dq = new Int32Array(n); let h = 0, tl = 0;               // sliding minimum over [i-look, i+look]
  for (let j = 0; j < n + look; j++) {
    if (j < n) { while (tl > h && need[dq[tl - 1]] >= need[j]) tl--; dq[tl++] = j; }
    const i = j - look; if (i >= 0) { while (dq[h] < i - look) h++; m[i] = need[dq[h]]; }
  }
  const relc = 1 - Math.exp(-1 / (0.1 * sr)); let r = 1; const rg = new Float32Array(n);
  for (let i = 0; i < n; i++) { r = Math.min(m[i], r + (1 - r) * relc); rg[i] = r; }
  const win = 2 * look + 1; let sum = 0; const G = new Float32Array(n);
  for (let i = 0; i < n + look; i++) { if (i < n) sum += rg[i]; if (i - win >= 0) sum -= rg[i - win]; const c = i - look; if (c >= 0 && c < n) G[c] = gc[c] * gn * Math.min(1, sum / Math.min(win, i + 1, n - c + look)); }
  return G;
}
function edgeFade(L, R, sr) {                                   // exact zero at both ends (2 ms raised-cosine)
  const n = L.length, e = Math.min(Math.round(0.002 * sr), n >> 1);
  for (let i = 0; i < e; i++) { const w = 0.5 - 0.5 * Math.cos((Math.PI * i) / e); L[i] *= w; R[i] *= w; L[n - 1 - i] *= w; R[n - 1 - i] *= w; }
}
function masterStereo(L, R, sr, spec) {
  const n = L.length, ceil = spec.ceiling ?? 0.95, sp = spec.only ? { ...spec, targetRmsDb: null } : spec;
  dcBlock(L, R, sr);
  const G = masteringGain(L, R, sr, sp, spec.glue === undefined ? !spec.only : spec.glue);
  let peak = 0, sq = 0;
  for (let i = 0; i < n; i++) {
    let a = L[i] * G[i], b = R[i] * G[i];
    a = a > ceil ? ceil : a < -ceil ? -ceil : a; b = b > ceil ? ceil : b < -ceil ? -ceil : b;
    L[i] = a; R[i] = b; const p = Math.max(Math.abs(a), Math.abs(b)); if (p > peak) peak = p; sq += a * a + b * b;
  }
  edgeFade(L, R, sr);
  return { peak: +peak.toFixed(4), rms: +Math.sqrt(sq / (2 * n)).toFixed(5) };
}

// ---------------------------------------------------------------------------------------------------------------------
/** 16-bit stereo PCM WAV with seeded TPDF dither */
export function encodeWav16(left, right, sr, seed = 1) {
  const n = left.length, bytes = 44 + n * 4, u8 = new Uint8Array(bytes), dv = new DataView(u8.buffer);
  const wr = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  wr(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); wr(8, 'WAVE'); wr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); wr(36, 'data'); dv.setUint32(40, n * 4, true);
  const rng = new Rng((seed ^ 0xd17e) >>> 0); let o = 44;
  for (let i = 0; i < n; i++) for (let ch = 0; ch < 2; ch++) {
    const x = (ch ? right[i] : left[i]) * 32767 + (rng.next() - rng.next());
    let v = Math.round(x); v = v > 32767 ? 32767 : v < -32768 ? -32768 : v; dv.setInt16(o, v, true); o += 2;
  }
  return u8;
}
export function bytesToBase64(u8) { let s = ''; const CH = 0x8000; for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); }

/** page-side API for the capture tool: spec -> base64 16-bit WAV (the mixed film bed) */
export async function renderFilm(spec) {
  const r = await renderFilmAudio(spec);
  return bytesToBase64(encodeWav16(r.left, r.right, r.sampleRate, spec && spec.seed));
}
/** Three stem WAVs { sfx (events + cinematic hits/risers), engine (drone/wind/reentry), music (my adaptive score) } as base64.
 *  They are mastered TOGETHER: one gain curve (glue + level + limiter) is computed from the sum of sfx+engine (+music when spec.music === true) and applied to every
 *  stem, so adding the stems at unity gain gives exactly the mastered mix (peak <= 0.95) and the stems keep the balance I mixed. */
export async function renderFilmStems(spec) {
  spec = spec || {};
  const parts = {}, ids = ['sfx', 'engine', 'music'];
  for (const only of ids) parts[only] = await renderFilmAudio({ ...spec, only, raw: true });
  const sr = parts.sfx.sampleRate, n = parts.sfx.left.length;
  for (const k of ids) dcBlock(parts[k].left, parts[k].right, sr);
  const sumL = new Float32Array(n), sumR = new Float32Array(n);
  for (const k of spec.music === true ? ids : ['sfx', 'engine']) for (let i = 0; i < n; i++) { sumL[i] += parts[k].left[i]; sumR[i] += parts[k].right[i]; }
  const G = masteringGain(sumL, sumR, sr, spec, spec.glue !== false), out = {};
  for (const k of ids) {
    const p = parts[k]; for (let i = 0; i < n; i++) { p.left[i] *= G[i]; p.right[i] *= G[i]; }
    edgeFade(p.left, p.right, sr); out[k] = bytesToBase64(encodeWav16(p.left, p.right, sr, spec.seed));
  }
  return out;
}
