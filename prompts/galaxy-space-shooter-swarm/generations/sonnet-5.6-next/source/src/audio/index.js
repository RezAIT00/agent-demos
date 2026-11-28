// ASCENDANT - WP-H procedural audio (100% WebAudio synthesis, created lazily after the first user gesture).
//   engine.audio = { init(), play(name, opts), setEngine(throttle, speed, boost), setAtmo(density, speed, heat), setMusic(mood), setMuted(b), setVolume(kind, v) }
//   opts: { gain, rate, pan, pos:Vector3(univ) -> distance attenuation + stereo pan, size (explosions) }
// Nothing here touches frame state: it only listens to events / reads engine state. Randomness is a seeded Rng (no Math.random).
// The synth recipes live in ./synth.js (shared with the OFFLINE film renderer ./offline.js, exposed as window.__audio.renderFilm(spec)).
import * as THREE from 'three';
import { Rng } from '../core/rng.js';
import { clamp, E4, SFX, COOL, MOODS, MUSIC_LAYER_GAIN, musicStep, makeNoiseBuffer, makeImpulse, engineTargets, atmoTargets } from './synth.js';
import { renderFilm, renderFilmStems, renderFilmAudio, FILM_EVENT_MAP } from './offline.js';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

class AudioSys {
  constructor(engine) {
    this.engine = engine; this.ctx = null; this.mood = 'space'; this.muted = false; this.voices = 0; this.cool = {}; this.rng = new Rng(0xa5ce17);
    this.vol = { master: 0.8, music: 0.55, sfx: 0.9 }; this.eng = null; this.step = 0; this.nextT = 0; this._timer = 0;
    const s = engine.game?.settings; if (s) { this.vol.master = s.master ?? 0.8; this.vol.music = s.music ?? 0.55; this.vol.sfx = s.sfx ?? 0.9; this.muted = !!s.muted; }
  }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }
  /** call from a user gesture (installAudio wires the first pointer/key press) */
  init() {
    if (this.ctx) { this.resume(); return true; }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return false;
    let c; try { c = new AC({ latencyHint: 'interactive' }); } catch (e) { return false; }
    this.ctx = c;
    this.master = c.createGain(); this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 22; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.22;
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 1024;
    // glue compressor -> brick-wall-ish limiter -> tanh soft clipper (never exceeds full scale)
    this.limiter = c.createDynamicsCompressor(); this.limiter.threshold.value = -4; this.limiter.knee.value = 0; this.limiter.ratio.value = 20; this.limiter.attack.value = 0.001; this.limiter.release.value = 0.09;
    this.shaper = c.createWaveShaper(); const nc = 2048, curve = new Float32Array(nc); for (let i = 0; i < nc; i++) { const x = (i / (nc - 1)) * 2 - 1; curve[i] = Math.tanh(1.4 * x) / Math.tanh(1.4); } this.shaper.curve = curve; this.shaper.oversample = '2x';
    this.master.connect(this.comp); this.comp.connect(this.limiter); this.limiter.connect(this.shaper); this.shaper.connect(c.destination); this.shaper.connect(this.analyser);
    this.sfx = c.createGain(); this.music = c.createGain(); this.sfx.connect(this.master); this.music.connect(this.master);
    this.rev = c.createConvolver(); this.rev.buffer = makeImpulse(c, 2.8, 2.4);
    this.revIn = c.createGain(); this.revOut = c.createGain(); this.revOut.gain.value = 0.6;
    this.revIn.connect(this.rev); this.rev.connect(this.revOut); this.revOut.connect(this.master);
    this.nW = makeNoiseBuffer(c, false); this.nB = makeNoiseBuffer(c, true);
    this.applyVol(true);
    this.buildEngine(); this.buildMusic();
    this.resume();
    return true;
  }
  resume() { try { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); } catch (e) { /* ignore */ } }
  applyVol(now) {
    if (!this.ctx) return; const t = this.ctx.currentTime, k = now ? 0.001 : 0.05;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master * 0.62, t, k);
    this.music.gain.setTargetAtTime(this.vol.music * 0.55, t, k); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, k);
  }
  setVolume(kind, v) { if (kind in this.vol) { this.vol[kind] = clamp(v, 0, 1); this.applyVol(); } }
  setMuted(b) { this.muted = !!b; this.applyVol(); }
  /** per-sound reverb send: every one-shot owns a gain node (dst), tap it into the shared convolver */
  send(dst, amt) { const s = this.ctx.createGain(); s.gain.value = amt * 0.7; dst.connect(s); s.connect(this.revIn); }

  // ---- one shots ------------------------------------------------------------------------------------------------------
  play(name, o = {}) {
    const c = this.ctx; if (!c || c.state !== 'running') return false;
    const fn = SFX[name]; if (!fn) return false;
    const now = c.currentTime, cd = COOL[name];
    if (cd && now - (this.cool[name] || -9) < cd) return false;
    if (this.voices > 70 && name !== 'explosion' && name !== 'player_destroyed') return false;
    this.cool[name] = now;
    let gain = o.gain ?? 1, pan = o.pan ?? 0;
    if (o.pos) {
      const e = this.engine; _v.set(o.pos.x - e.camPos.x, o.pos.y - e.camPos.y, o.pos.z - e.camPos.z);
      const d = _v.length(); _q.copy(e.camQuat).invert(); _v.applyQuaternion(_q);
      const ref = o.ref ?? 250 * Math.max(1, o.size ?? 1); gain *= 1 / (1 + Math.pow(d / ref, 1.6)); pan = d > 1 ? clamp(_v.x / d, -1, 1) : 0;
      if (gain < 0.01) return false;
    }
    const dst = c.createGain(); dst.gain.value = gain;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; dst.connect(p); p.connect(this.sfx); } else dst.connect(this.sfx);
    fn(this, now + 0.004, { ...o, gain: 1 }, dst);
    return true;
  }

  // ---- continuous: engine + atmosphere ------------------------------------------------------------------------------------
  buildEngine() {
    const c = this.ctx, E = (this.eng = {});
    E.out = c.createGain(); E.out.gain.value = 0; E.out.connect(this.sfx);
    E.lp = c.createBiquadFilter(); E.lp.type = 'lowpass'; E.lp.frequency.value = 200; E.lp.Q.value = 1.2; E.lp.connect(E.out);
    const mk = (type, f, g) => { const o = c.createOscillator(), gg = c.createGain(); o.type = type; o.frequency.value = f; gg.gain.value = g; o.connect(gg); gg.connect(E.lp); o.start(); return o; };
    E.o1 = mk('sawtooth', 50, 0.5); E.o2 = mk('square', 75, 0.28); E.o3 = mk('sine', 25, 0.9);
    const ns = (buf, type, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(0, 0.3); return { fl, g }; };
    E.rum = ns(this.nB, 'bandpass', 120, 0.6); E.hiss = ns(this.nW, 'highpass', 3000, 0.5);
    E.wind = ns(this.nB, 'bandpass', 500, 0.7); E.heat = ns(this.nW, 'bandpass', 1100, 0.5);
    E.lfo = c.createOscillator(); const lg = c.createGain(); E.lfo.frequency.value = 9; lg.gain.value = 0.15; E.lfo.connect(lg); lg.connect(E.heat.g.gain); E.lfo.start();
  }
  /** throttle 0..1, speed m/s, boost bool */
  setEngine(throttle = 0, speed = 0, boost = false) {
    const E = this.eng; if (!E) return; const t = this.ctx.currentTime, k = 0.1, T = engineTargets(throttle, speed, boost, this.engineOn !== false);
    E.o1.frequency.setTargetAtTime(T.f, t, k); E.o2.frequency.setTargetAtTime(T.f2, t, k); E.o3.frequency.setTargetAtTime(T.f3, t, k);
    E.lp.frequency.setTargetAtTime(T.lp, t, k); E.out.gain.setTargetAtTime(T.out, t, k);
    E.rum.g.gain.setTargetAtTime(T.rum, t, k); E.hiss.g.gain.setTargetAtTime(T.hiss, t, k); E.hiss.fl.frequency.setTargetAtTime(T.hissF, t, k);
  }
  setEngineOn(b) { this.engineOn = !!b; }
  setAtmo(density = 0, speed = 0, heat = 0) {
    const E = this.eng; if (!E) return; const t = this.ctx.currentTime, k = 0.15, T = atmoTargets(density, speed, heat);
    E.wind.g.gain.setTargetAtTime(T.wind, t, k); E.wind.fl.frequency.setTargetAtTime(T.windF, t, k); E.heat.g.gain.setTargetAtTime(T.heat, t, k);
  }

  // ---- music -----------------------------------------------------------------------------------------------------------------
  buildMusic() {
    const c = this.ctx, L = (this.layer = {});
    this.delay = c.createDelay(1.2); this.delay.delayTime.value = 0.375; const fb = c.createGain(); fb.gain.value = 0.38; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2400;
    const wet = c.createGain(); wet.gain.value = 0.55; this.delay.connect(dl); dl.connect(fb); fb.connect(this.delay); dl.connect(wet); wet.connect(this.music); wet.connect(this.revIn);
    for (const k of ['pad', 'arp', 'bass', 'perc']) { L[k] = c.createGain(); L[k].gain.value = 0; L[k].connect(this.music); }
    L.arp.connect(this.delay); L.pad.connect(this.revIn);
    this.step = 0; this.nextT = c.currentTime + 0.15;
    this._timer = setInterval(() => this.sched(), 40);
    this.setMusic(this.mood, true);
  }
  setMusic(mood, now) {
    if (!MOODS[mood]) return; const changed = mood !== this.mood; this.mood = mood; if (!this.ctx || !this.layer) return;
    const M = MOODS[mood], t = this.ctx.currentTime, k = now ? 0.01 : 0.9;
    for (const l of ['pad', 'arp', 'bass', 'perc']) this.layer[l].gain.setTargetAtTime(M[l] * MUSIC_LAYER_GAIN[l], t, k);
    if (changed) this.step = 0;      // start a fresh bar/chord for the new mood (the pad is only triggered on bar boundaries)
  }
  sched() {
    const c = this.ctx; if (!c || c.state !== 'running') { if (c) this.nextT = Math.max(this.nextT, c.currentTime + 0.05); return; }
    const M = MOODS[this.mood], sd = 60 / M.bpm / 4;
    if (this.nextT < c.currentTime - 0.1) this.nextT = c.currentTime + 0.05;   // tab was throttled: don't burst-play the backlog
    let guard = 0;
    while (this.nextT < c.currentTime + 0.2 && guard++ < 16) { musicStep(this, this.layer, this.step++, this.nextT, MOODS[this.mood], 60 / MOODS[this.mood].bpm / 4); this.nextT += 60 / MOODS[this.mood].bpm / 4; }
  }
  dispose() { if (this._timer) clearInterval(this._timer); try { this.ctx?.close(); } catch (e) { /* ignore */ } }
}

// ---------------------------------------------------------------------------------------------------------------------
export function installAudio(engine) {
  if (engine.audio) return engine.audio;
  const a = new AudioSys(engine); engine.audio = a;
  // OFFLINE film soundtrack (the capture tool pulls it after the last frame): window.__audio.renderFilm(spec) -> base64 16-bit WAV
  if (typeof window !== 'undefined') window.__audio = Object.assign(window.__audio || {}, { renderFilm, renderFilmStems, renderFilmAudio, FILM_EVENT_MAP });
  const unlock = () => { a.init(); if (a.ctx && a.ctx.state === 'running') for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.removeEventListener(ev, unlock, true); };
  if (typeof window !== 'undefined') for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, true);
  const on = (n, f) => engine.on(n, f);
  on('player:hit', (e) => { const st = engine.player?.stats; const amt = clamp((e?.amount ?? 20) / 60, 0.3, 1.6); if (st && st.shield > 0) a.play('shield_hit', { gain: amt }); else a.play('hit', { gain: amt }); });
  on('enemy:destroyed', (e) => { if (engine.frame - (a._lastExp ?? -9) > 2) a.play('explosion', { pos: e?.entity?.pos, size: clamp((e?.entity?.radius || 12) / 14, 0.4, 3) }); });
  on('loot', () => a.play('loot'));
  on('combat:hit', (e) => a.play('hit_confirm', { shield: !!(e && e.shield) }));
  on('warp:denied', () => a.play('deny'));
  on('warp:request', () => a.play('warp_charge'));
  on('warp:start', () => a.play('warp_jump'));
  on('warp:arrived', () => a.play('warp_arrive'));
  on('landed', () => a.play('touchdown'));
  on('takeoff', () => a.play('boost', { gain: 0.6 }));
  on('player:destroyed', () => a.play('player_destroyed'));
  on('system:entered', () => a.play('scan'));
  on('body:approach', () => a.play('scan', { gain: 0.6 }));
  on('mission:complete', () => a.play('mission_complete'));
  let lastP = 0, mAt = 0, mWant = 'space';
  engine.addSystem({ order: 91, update() {
    // lazily hook combat FX for positional weapon / explosion sounds
    const cb = engine.combat;
    if (cb && !cb.__ascAudio) {
      cb.__ascAudio = true;
      const fx = cb.fx || {};
      // audio must never break gameplay: every hook is try/catch'd and calls the original untouched
      const pre = (obj, name, fn) => { const o = obj && obj[name]; if (typeof o === 'function') obj[name] = function (...args) { try { fn(...args); } catch (e) { /* ignore */ } return o.apply(this, args); }; };
      const post = (obj, name, fn) => { const o = obj && obj[name]; if (typeof o === 'function') obj[name] = function (...args) { const r = o.apply(this, args); try { fn(r, ...args); } catch (e) { /* ignore */ } return r; }; };
      // the player fires through combat._playerPrimary/_playerSecondary (returns true when a shot/missile actually left the rail)
      post(cb, '_playerPrimary', (r) => { if (r) { const w = cb.loadout && cb.loadout.primary; a.play(w === 'lance' ? 'lance' : 'laser', { gain: 0.8, rate: w === 'pulse' ? 1.3 : 1 }); } });
      pre(cb, '_playerSecondary', () => { a._missileFrame = engine.frame; });
      post(cb, '_playerSecondary', (r) => { if (r) a.play('missile', { gain: 0.8 }); });
      // enemy shots: positional (muzzles within 90 m of the player are the player's own, already handled above)
      pre(fx, 'muzzle', (pos) => { if (a._missileFrame === engine.frame) return; const sp = engine.player?.ship?.pos; if (sp && pos && Math.hypot(pos.x - sp.x, pos.y - sp.y, pos.z - sp.z) < 90) return; a.play('laser_enemy', { pos, gain: 0.8, ref: 400 }); });
      pre(fx, 'explosion', (pos, size) => { a._lastExp = engine.frame; a.play('explosion', { pos, size: clamp((size || 20) / 18, 0.4, 3.5) }); });
      pre(fx, 'shieldHit', (ent) => { a.play('shield_hit', { pos: ent?.pos, gain: 0.7, ref: 300 }); });
    }
    if (!a.ctx) return;
    const t = engine.time;
    if (t - lastP < 0.06 && t >= lastP) return; lastP = t;
    const sh = engine.player?.ship;
    if (sh) {
      a.setEngineOn(sh.mode !== 'landed' && sh.mode !== 'dead');
      a.setEngine(sh.throttle ?? 0, sh.speed ?? 0, !!sh.boosting);
      let dens = 0; try { dens = engine.world?.atmosphereAt?.(sh.pos)?.density ?? 0; } catch (e) { dens = 0; }
      a.setAtmo(dens, sh.speed ?? 0, engine.post?.fx?.heat ?? 0);
    } else a.setEngine(0, 0, false);
    // auto mood with hysteresis (engine-time based)
    let want = 'space';
    const menu = engine.ui?.menu;
    if (menu) want = 'calm';
    else if (sh) {
      let near = Infinity; const ents = engine.combat?.entities;
      if (ents) for (const en of ents) { if (en.dead || en.team !== 'enemy') continue; const d = Math.hypot(en.pos.x - sh.pos.x, en.pos.y - sh.pos.y, en.pos.z - sh.pos.z); if (d < near) near = d; }
      if (near < 3500) want = 'combat'; else if (sh.mode === 'atmo' || sh.mode === 'landed') want = 'atmo';
    }
    if (want !== mWant) { mWant = want; mAt = t; }
    if (want !== a.mood && t - mAt > 1.2) a.setMusic(want);
  }, dispose() { a.dispose(); } });
  return a;
}
