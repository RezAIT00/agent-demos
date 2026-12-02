// ---------------------------------------------------------------- live playback through Web Audio
// The tour plays the very buffer renderAudio() returns, looped by the audio hardware (sample exact).
// Walking swaps to the dry stems of the same synthesis, placed around the walker in real time.
class LiveAudio {
  constructor(path) { this.path = path; this.ctx = null; this.mix = null; this.stems = null; this.nodes = []; this.walking = false; this.muted = false; this.startedAt = 0; this.startTau = 0; this.playing = false; }
  async prepare(progress) {
    this.rendered = await renderSoundtrack(this.path, { progress });
    this.stems = stemSources(STEM_CACHE.S);
    this.musicStem = STEM_CACHE.S.music; this.airStem = STEM_CACHE.S.air;
  }
  makeBuffer(channels) {
    const b = this.ctx.createBuffer(channels.length, channels[0].length, SR);
    channels.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  }
  // a synthetic room: exponentially dying, darkening noise made on the spot
  impulse(room) {
    const n = Math.round(SR * room.rt * 1.1), r = rng(room.rt * 1000 | 0);
    const chans = [0, 1].map(() => {
      const x = new Float32Array(n); let lp = 0;
      for (let i = 0; i < n; i++) { const k = 0.25 + 0.6 * room.damp * (i / n); lp += (r() * 2 - 1 - lp) * (1 - k); x[i] = lp * Math.pow(10, (-3 * i) / (room.rt * SR)) * Math.min(1, i / (room.pre * SR + 1)); }
      let e = 0; for (let i = 0; i < n; i++) e += x[i] * x[i];
      for (let i = 0; i < n; i++) x[i] /= Math.sqrt(e) * 1.8;
      return x;
    });
    return this.makeBuffer(chans);
  }
  init() {
    if (this.ctx || !this.rendered) return false;
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR });
    this.out = ctx.createGain(); this.out.connect(ctx.destination);
    this.tourGain = ctx.createGain(); this.tourGain.connect(this.out);
    this.walkGain = ctx.createGain(); this.walkGain.gain.value = 0; this.walkGain.connect(this.out);
    this.tourBuffer = this.makeBuffer(this.rendered.channels);
    this.rooms = {};
    for (const [name, room] of Object.entries(ROOMS)) {
      const input = ctx.createGain(); input.gain.value = 0;
      const conv = ctx.createConvolver(); conv.normalize = false; conv.buffer = this.impulse(room);
      const wet = ctx.createGain(); wet.gain.value = room.wet * 0.9;
      input.connect(conv).connect(wet).connect(this.walkGain);
      this.rooms[name] = input;
    }
    this.send = ctx.createGain();
    for (const g of Object.values(this.rooms)) this.send.connect(g);
    const master = Math.pow(10, (-16 - this.rendered.info.preLoudness) / 20);
    this.walkVoices = [];
    const places = soundPlaces();
    for (const key in this.stems) {
      const [group, mono] = this.stems[key];
      const gain = ctx.createGain(); gain.gain.value = 0;
      const pan = ctx.createStereoPanner();
      const send = ctx.createGain(); send.gain.value = SEND[group];
      gain.connect(pan); pan.connect(this.walkGain); pan.connect(send).connect(this.send);
      this.walkVoices.push({ buffer: this.makeBuffer([mono]), gain, pan, places: places[key], input: gain, scale: master });
    }
    const music = ctx.createGain(); music.gain.value = 0.95 * master; music.connect(this.walkGain);
    const ms = ctx.createGain(); ms.gain.value = SEND.music; music.connect(ms).connect(this.send);
    this.walkVoices.push({ buffer: this.makeBuffer(this.musicStem), input: music, places: null });
    return true;
  }
  start(tau) {
    if (!this.ctx) return;
    this.stopSources();
    const t0 = this.ctx.currentTime + 0.03;
    const make = (buffer, dest) => { const s = this.ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(dest); s.start(t0, wrapTime(tau)); this.nodes.push(s); };
    if (this.walking) for (const v of this.walkVoices) make(v.buffer, v.input); else make(this.tourBuffer, this.tourGain);
    this.startedAt = t0; this.startTau = tau; this.playing = true;
  }
  stopSources() { for (const n of this.nodes) { try { n.stop(); } catch (e) { /* already stopped */ } n.disconnect(); } this.nodes = []; this.playing = false; }
  time() { return wrapTime(this.startTau + Math.max(0, this.ctx.currentTime - this.startedAt)); }
  setWalking(on, tau) {
    this.walking = on;
    if (!this.ctx) return;
    this.tourGain.gain.value = on ? 0 : 1; this.walkGain.gain.value = on ? 1 : 0;
    if (this.playing) this.start(tau);
  }
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 1; }
  // place every stem relative to the walker
  place(walker, state, tau) {
    if (!this.ctx || !this.walking) return;
    const cell = state.cell.name, now = this.ctx.currentTime;
    const right = V3(1, 0, 0).applyQuaternion(state.quat);
    for (const v of this.walkVoices) {
      if (!v.places) continue;
      let g = 0, p = 0, w = 0;
      for (const pl of v.places) {
        if (pl.cell !== cell) continue;
        let lg = 1, lp = pl.pan || 0;
        if (pl.at) {
          const d = pl.at(tau).clone().sub(state.pos), dist = d.length();
          lg = Math.min(1, Math.pow(pl.ref / Math.max(dist, 0.01), pl.roll ?? 1));
          lp = clamp(d.normalize().dot(right), -1, 1) * Math.min(1, dist / 1.2) * 0.85;
        }
        const a = lg * pl.gain; g += a; p += lp * a; w += a;
      }
      v.gain.gain.setTargetAtTime(g * v.scale, now, 0.08);
      v.pan.pan.setTargetAtTime(w ? p / w : 0, now, 0.08);
    }
    for (const [name, room] of Object.entries(ROOMS)) this.rooms[name].gain.setTargetAtTime(room.cells.includes(cell) ? 1 : 0, now, 0.12);
  }
}
