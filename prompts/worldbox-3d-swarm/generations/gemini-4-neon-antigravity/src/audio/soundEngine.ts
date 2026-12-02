import { SoundEvent } from '../types';

const EVENT_COOLDOWNS_MS: Record<SoundEvent, number> = {
  sculpt: 65,
  water: 75,
  spawn: 55,
  thunder: 160,
  explosion: 95,
  nuke: 350,
  meteor: 180,
  fire: 110,
  rain: 180,
  bless: 120,
  war: 300,
  kingdom: 300,
  sword: 65,
  arrow: 60,
  click: 40,
  magnet: 140,
  earthquake: 220,
};

const SPAWN_PENTATONIC = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private warmNoiseBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private muted = false;
  private lastPlayed = new Map<SoundEvent, number>();
  private spawnNoteIdx = 0;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const masterBus = ctx.createGain();
      masterBus.gain.value = 1.0;

      // Subtle lowpass shelf removes harsh digital fizz
      const toneFilter = ctx.createBiquadFilter();
      toneFilter.type = 'lowpass';
      toneFilter.frequency.value = 11500;
      toneFilter.Q.value = 0.5;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.muted ? 0 : 0.55;

      masterBus.connect(toneFilter);
      toneFilter.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.masterBus = masterBus;
      this.masterGain = masterGain;
      this.buildNoiseBuffers(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  private buildNoiseBuffers(ctx: AudioContext): void {
    const length = Math.floor(ctx.sampleRate * 2.5);

    const white = ctx.createBuffer(1, length, ctx.sampleRate);
    const whiteData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      whiteData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = white;

    // Warm pink/brown-leaning noise for thunder, fire, rain, earthquakes
    const warm = ctx.createBuffer(1, length, ctx.sampleRate);
    const warmData = warm.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      warmData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.05) * 2.4));
    }
    this.warmNoiseBuffer = warm;
  }

  unlock(): void {
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.55, now, 0.02);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  play(event: SoundEvent): void {
    if (this.muted || !this.unlocked) return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cooldown = EVENT_COOLDOWNS_MS[event] ?? 80;
    const prev = this.lastPlayed.get(event) ?? -Infinity;
    if (nowMs - prev < cooldown) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterBus || ctx.state !== 'running') return;

    this.lastPlayed.set(event, nowMs);
    const t = ctx.currentTime + 0.002;

    switch (event) {
      case 'sculpt':
        this.playSculpt(ctx, this.masterBus, t);
        break;
      case 'water':
        this.playWater(ctx, this.masterBus, t);
        break;
      case 'spawn':
        this.playSpawn(ctx, this.masterBus, t);
        break;
      case 'thunder':
        this.playThunder(ctx, this.masterBus, t);
        break;
      case 'explosion':
        this.playExplosion(ctx, this.masterBus, t);
        break;
      case 'nuke':
        this.playNuke(ctx, this.masterBus, t);
        break;
      case 'meteor':
        this.playMeteor(ctx, this.masterBus, t);
        break;
      case 'fire':
        this.playFire(ctx, this.masterBus, t);
        break;
      case 'rain':
        this.playRain(ctx, this.masterBus, t);
        break;
      case 'bless':
        this.playBless(ctx, this.masterBus, t);
        break;
      case 'war':
        this.playWar(ctx, this.masterBus, t);
        break;
      case 'kingdom':
        this.playKingdom(ctx, this.masterBus, t);
        break;
      case 'sword':
        this.playSword(ctx, this.masterBus, t);
        break;
      case 'arrow':
        this.playArrow(ctx, this.masterBus, t);
        break;
      case 'click':
        this.playClick(ctx, this.masterBus, t);
        break;
      case 'magnet':
        this.playMagnet(ctx, this.masterBus, t);
        break;
      case 'earthquake':
        this.playEarthquake(ctx, this.masterBus, t);
        break;
    }
  }

  private createNoise(
    ctx: AudioContext,
    warm: boolean,
    startTime: number,
    duration: number,
  ): AudioBufferSourceNode | null {
    const buf = warm ? this.warmNoiseBuffer : this.whiteNoiseBuffer;
    if (!buf) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const offset = Math.random() * Math.max(0.1, buf.duration - 0.5);
    src.start(startTime, offset);
    src.stop(startTime + duration);
    return src;
  }

  private playSculpt(ctx: AudioContext, dest: AudioNode, t: number): void {
    const jitter = 0.9 + Math.random() * 0.22;

    // Warm earthy body thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(82 * jitter, t + 0.085);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.1);

    // Subtle granular grit
    const noise = this.createNoise(ctx, true, t, 0.07);
    if (noise) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750 * jitter, t);
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.12, t + 0.008);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.068);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
    }
  }

  private playWater(ctx: AudioContext, dest: AudioNode, t: number): void {
    const jitter = 0.88 + Math.random() * 0.28;

    // Liquid bubble upward sweep
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(780 * jitter, t + 0.09);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.12);

    // Light splash mist
    const noise = this.createNoise(ctx, false, t, 0.14);
    if (noise) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, t);
      bp.frequency.exponentialRampToValueAtTime(1100, t + 0.13);
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.09, t + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.135);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
    }
  }

  private playSpawn(ctx: AudioContext, dest: AudioNode, t: number): void {
    const baseFreq = SPAWN_PENTATONIC[this.spawnNoteIdx % SPAWN_PENTATONIC.length];
    this.spawnNoteIdx = (this.spawnNoteIdx + 1) % SPAWN_PENTATONIC.length;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 0.85, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, t + 0.055);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.15);

    // Sparkle overtone
    const chime = ctx.createOscillator();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(baseFreq * 2, t + 0.02);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t + 0.02);
    cg.gain.linearRampToValueAtTime(0.09, t + 0.032);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    chime.connect(cg);
    cg.connect(dest);
    chime.start(t + 0.02);
    chime.stop(t + 0.19);
  }

  private playThunder(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Electric snap crack
    const snap = this.createNoise(ctx, false, t, 0.22);
    if (snap) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2400, t);
      hp.frequency.exponentialRampToValueAtTime(420, t + 0.2);
      hp.Q.value = 0.9;

      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, t);
      sg.gain.linearRampToValueAtTime(0.55, t + 0.006);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);

      snap.connect(hp);
      hp.connect(sg);
      sg.connect(dest);
    }

    // Sub impact
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.45);
    const subG = ctx.createGain();
    subG.gain.setValueAtTime(0.0001, t);
    subG.gain.linearRampToValueAtTime(0.42, t + 0.015);
    subG.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    sub.connect(subG);
    subG.connect(dest);
    sub.start(t);
    sub.stop(t + 0.52);

    // Rolling thunder tail
    const rumble = this.createNoise(ctx, true, t + 0.04, 1.45);
    if (rumble) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(360, t + 0.04);
      lp.frequency.exponentialRampToValueAtTime(95, t + 1.45);
      lp.Q.value = 1.2;

      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.0001, t + 0.04);
      rg.gain.linearRampToValueAtTime(0.42, t + 0.14);
      rg.gain.setValueAtTime(0.32, t + 0.38);
      rg.gain.linearRampToValueAtTime(0.36, t + 0.52);
      rg.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);

      rumble.connect(lp);
      lp.connect(rg);
      rg.connect(dest);
    }
  }

  private playExplosion(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Punchy low drop
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.42);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.55, t + 0.008);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    osc.connect(og);
    og.connect(dest);
    osc.start(t);
    osc.stop(t + 0.5);

    // Blast noise burst
    const blast = this.createNoise(ctx, true, t, 0.78);
    if (blast) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 0.74);

      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(0.52, t + 0.012);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.76);

      blast.connect(lp);
      lp.connect(bg);
      bg.connect(dest);
    }
  }

  private playNuke(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Blinding initial white-hot crack
    const crack = this.createNoise(ctx, false, t, 0.25);
    if (crack) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, t);
      bp.frequency.exponentialRampToValueAtTime(260, t + 0.24);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, t);
      cg.gain.linearRampToValueAtTime(0.65, t + 0.005);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      crack.connect(bp);
      bp.connect(cg);
      cg.connect(dest);
    }

    // Colossal sub-bass seismic drop
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 1.35);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(0.75, t + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    sub.connect(sg);
    sg.connect(dest);
    sub.start(t);
    sub.stop(t + 1.65);

    // Towering shockwave roar
    const roar = this.createNoise(ctx, true, t + 0.02, 2.65);
    if (roar) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(950, t + 0.02);
      lp.frequency.exponentialRampToValueAtTime(110, t + 2.55);
      lp.Q.value = 1.4;

      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.0001, t + 0.02);
      rg.gain.linearRampToValueAtTime(0.68, t + 0.08);
      rg.gain.setValueAtTime(0.55, t + 0.45);
      rg.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);

      roar.connect(lp);
      lp.connect(rg);
      rg.connect(dest);
    }

    // Eerie high shimmer ring
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(520, t + 0.12);
    ring.frequency.exponentialRampToValueAtTime(240, t + 1.8);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.0001, t + 0.12);
    rGain.gain.linearRampToValueAtTime(0.07, t + 0.35);
    rGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.85);
    ring.connect(rGain);
    rGain.connect(dest);
    ring.start(t + 0.12);
    ring.stop(t + 1.9);
  }

  private playMeteor(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Atmospheric fiery swoosh descending
    const swoosh = this.createNoise(ctx, true, t, 0.65);
    if (swoosh) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, t);
      bp.frequency.exponentialRampToValueAtTime(280, t + 0.62);
      bp.Q.value = 2.2;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.38, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.64);

      swoosh.connect(bp);
      bp.connect(g);
      g.connect(dest);
    }

    // Whistling harmonic glide
    const whistle = ctx.createOscillator();
    whistle.type = 'sine';
    whistle.frequency.setValueAtTime(880, t);
    whistle.frequency.exponentialRampToValueAtTime(160, t + 0.55);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.0001, t);
    wg.gain.linearRampToValueAtTime(0.11, t + 0.08);
    wg.gain.exponentialRampToValueAtTime(0.0001, t + 0.56);
    whistle.connect(wg);
    wg.connect(dest);
    whistle.start(t);
    whistle.stop(t + 0.58);
  }

  private playFire(ctx: AudioContext, dest: AudioNode, t: number): void {
    const noise = this.createNoise(ctx, true, t, 0.32);
    if (!noise) return;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520 + Math.random() * 260, t);
    bp.frequency.exponentialRampToValueAtTime(1200, t + 0.14);
    bp.frequency.exponentialRampToValueAtTime(380, t + 0.31);
    bp.Q.value = 1.1;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.31);

    noise.connect(bp);
    bp.connect(g);
    g.connect(dest);
  }

  private playRain(ctx: AudioContext, dest: AudioNode, t: number): void {
    const noise = this.createNoise(ctx, true, t, 0.55);
    if (noise) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350, t);
      bp.Q.value = 0.7;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.54);

      noise.connect(bp);
      bp.connect(g);
      g.connect(dest);
    }

    // Gentle raindrop chime
    const drop = ctx.createOscillator();
    drop.type = 'sine';
    const f = 620 + Math.random() * 240;
    drop.frequency.setValueAtTime(f, t + 0.05);
    drop.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.12);
    const dg = ctx.createGain();
    dg.gain.setValueAtTime(0.0001, t + 0.05);
    dg.gain.linearRampToValueAtTime(0.06, t + 0.065);
    dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    drop.connect(dg);
    dg.connect(dest);
    drop.start(t + 0.05);
    drop.stop(t + 0.16);
  }

  private playBless(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Shimmering Lydian divine arpeggio (C5 - E5 - G5 - B5 - D6)
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    for (let i = 0; i < notes.length; i++) {
      const st = t + i * 0.055;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(notes[i], st);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.11, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.42);

      osc.connect(g);
      g.connect(dest);
      osc.start(st);
      osc.stop(st + 0.44);
    }
  }

  private playWar(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Deep heroic cinematic brass war horn (Bb2 ensemble + noble fifth + sub foundation)
    const hornVoices: { freq: number; type: OscillatorType; gain: number }[] = [
      { freq: 58.27, type: 'triangle', gain: 0.45 },
      { freq: 116.54, type: 'sawtooth', gain: 0.55 },
      { freq: 117.25, type: 'sawtooth', gain: 0.5 },
      { freq: 174.61, type: 'triangle', gain: 0.32 },
      { freq: 233.08, type: 'sawtooth', gain: 0.28 },
    ];

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(210, t);
    filter.frequency.exponentialRampToValueAtTime(1280, t + 0.24);
    filter.frequency.setValueAtTime(1060, t + 0.72);
    filter.frequency.exponentialRampToValueAtTime(280, t + 1.48);
    filter.Q.value = 2.1;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.32, t + 0.16);
    env.gain.setValueAtTime(0.28, t + 0.85);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 1.52);

    filter.connect(env);
    env.connect(dest);

    for (let i = 0; i < hornVoices.length; i++) {
      const v = hornVoices[i];
      const osc = ctx.createOscillator();
      osc.type = v.type;
      // Subtle heroic pitch bend up into lock, then warm falloff
      osc.frequency.setValueAtTime(v.freq * 0.94, t);
      osc.frequency.exponentialRampToValueAtTime(v.freq, t + 0.12);
      osc.frequency.setValueAtTime(v.freq, t + 0.92);
      osc.frequency.linearRampToValueAtTime(v.freq * 0.975, t + 1.48);

      const vg = ctx.createGain();
      vg.gain.value = v.gain;
      osc.connect(vg);
      vg.connect(filter);
      osc.start(t);
      osc.stop(t + 1.55);
    }

    // Distant war drum thump beneath the horn
    const drum = ctx.createOscillator();
    drum.type = 'sine';
    drum.frequency.setValueAtTime(112, t);
    drum.frequency.exponentialRampToValueAtTime(42, t + 0.26);
    const dg = ctx.createGain();
    dg.gain.setValueAtTime(0.0001, t);
    dg.gain.linearRampToValueAtTime(0.3, t + 0.01);
    dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    drum.connect(dg);
    dg.connect(dest);
    drum.start(t);
    drum.stop(t + 0.32);
  }

  private playKingdom(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Uplifting royal major fanfare (G4 -> B4 -> D5 -> G5)
    const notes = [392.0, 493.88, 587.33, 783.99];
    const offsets = [0, 0.08, 0.16, 0.26];
    const durs = [0.22, 0.22, 0.24, 0.55];

    for (let i = 0; i < notes.length; i++) {
      const st = t + offsets[i];
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], st);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.16, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + durs[i]);

      osc.connect(g);
      g.connect(dest);
      osc.start(st);
      osc.stop(st + durs[i] + 0.02);
    }
  }

  private playSword(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Crisp ringing steel-on-steel parry & clash with varied metallic profiles
    const jitter = 0.86 + Math.random() * 0.32;
    const partials = [
      { f: 1840 * jitter, amp: 0.095, dur: 0.19, type: 'triangle' as OscillatorType },
      { f: 2940 * jitter, amp: 0.075, dur: 0.16, type: 'sine' as OscillatorType },
      { f: 4320 * jitter, amp: 0.052, dur: 0.13, type: 'sine' as OscillatorType },
      { f: 5680 * jitter, amp: 0.032, dur: 0.09, type: 'sine' as OscillatorType },
    ];

    for (let i = 0; i < partials.length; i++) {
      const p = partials[i];
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.f, t);
      osc.frequency.exponentialRampToValueAtTime(p.f * 0.94, t + p.dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.amp, t + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);

      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + p.dur + 0.01);
    }

    // Subtle shield/pommel impact punch
    const thump = ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(220 * jitter, t);
    thump.frequency.exponentialRampToValueAtTime(88, t + 0.048);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, t);
    tg.gain.linearRampToValueAtTime(0.11, t + 0.003);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.052);
    thump.connect(tg);
    tg.connect(dest);
    thump.start(t);
    thump.stop(t + 0.056);

    // Sharp steel edge transient click & shimmer
    const noise = this.createNoise(ctx, false, t, 0.075);
    if (noise) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(4400 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(2400 * jitter, t + 0.07);
      bp.Q.value = 2.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.16, t + 0.0025);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.072);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
    }
  }

  private playArrow(ctx: AudioContext, dest: AudioNode, t: number): void {
    const jitter = 0.92 + Math.random() * 0.18;

    // Snappy taut bowstring release twang + crisp harmonic overtone
    const twang = ctx.createOscillator();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(320 * jitter, t);
    twang.frequency.exponentialRampToValueAtTime(128 * jitter, t + 0.068);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, t);
    tg.gain.linearRampToValueAtTime(0.14, t + 0.003);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.074);
    twang.connect(tg);
    tg.connect(dest);
    twang.start(t);
    twang.stop(t + 0.08);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(680 * jitter, t);
    overtone.frequency.exponentialRampToValueAtTime(250 * jitter, t + 0.045);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.06, t + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    overtone.connect(og);
    og.connect(dest);
    overtone.start(t);
    overtone.stop(t + 0.055);

    // Aerodynamic feathered shaft whoosh / whistle
    const zip = this.createNoise(ctx, false, t + 0.008, 0.13);
    if (zip) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3650 * jitter, t + 0.008);
      bp.frequency.exponentialRampToValueAtTime(1320 * jitter, t + 0.13);
      bp.Q.value = 3.2;
      const zg = ctx.createGain();
      zg.gain.setValueAtTime(0.0001, t + 0.008);
      zg.gain.linearRampToValueAtTime(0.13, t + 0.024);
      zg.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      zip.connect(bp);
      bp.connect(zg);
      zg.connect(dest);
    }
  }

  private playClick(ctx: AudioContext, dest: AudioNode, t: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.032);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  private playMagnet(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Pulsing arcane hum
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(240, t);
    osc1.frequency.linearRampToValueAtTime(320, t + 0.18);
    osc2.frequency.setValueAtTime(360, t);
    osc2.frequency.linearRampToValueAtTime(480, t + 0.18);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);

    osc1.connect(g);
    osc2.connect(g);
    g.connect(dest);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.22);
    osc2.stop(t + 0.22);
  }

  private playEarthquake(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Seismic shuddering bass
    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(52, t);
    sub.frequency.linearRampToValueAtTime(36, t + 1.3);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(150, t);
    lp.Q.value = 2.0;

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(0.32, t + 0.08);
    sg.gain.setValueAtTime(0.28, t + 0.55);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);

    sub.connect(lp);
    lp.connect(sg);
    sg.connect(dest);
    sub.start(t);
    sub.stop(t + 1.4);

    // Rock grinding bursts
    const grind = this.createNoise(ctx, true, t, 1.4);
    if (grind) {
      const glp = ctx.createBiquadFilter();
      glp.type = 'lowpass';
      glp.frequency.setValueAtTime(340, t);
      glp.frequency.linearRampToValueAtTime(480, t + 0.35);
      glp.frequency.exponentialRampToValueAtTime(110, t + 1.35);

      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0.0001, t);
      gg.gain.linearRampToValueAtTime(0.45, t + 0.06);
      gg.gain.setValueAtTime(0.38, t + 0.6);
      gg.gain.exponentialRampToValueAtTime(0.0001, t + 1.38);

      grind.connect(glp);
      glp.connect(gg);
      gg.connect(dest);
    }
  }

  dispose(): void {
    this.unlocked = false;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterBus = null;
      this.masterGain = null;
      this.whiteNoiseBuffer = null;
      this.warmNoiseBuffer = null;
    }
  }
}
