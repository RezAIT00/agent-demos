// ---------------------------------------------------------------- the mix: one engine for the live page and the film
const SPACES = { open: 0.16, small: 0.3, passage: 0.42, chapel: 0.45, cloister: 0.3, hall: 0.5, cathedral: 0.85, cistern: 0.9, crypt: 0.7 };
const midiOf = (name) => ({ C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 })[name.slice(0, -1)] + 12 * (+name.slice(-1) + 1);
const CHORDS = {
  Dm: { bass: 'D2', low: 'A2', voices: ['D3', 'A3', 'D4', 'F4'] }, Bb: { bass: 'Bb1', low: 'F2', voices: ['D3', 'Bb3', 'D4', 'F4'] },
  F: { bass: 'F2', low: 'C3', voices: ['F3', 'A3', 'C4', 'F4'] }, C: { bass: 'C2', low: 'G2', voices: ['E3', 'G3', 'C4', 'E4'] },
  Gm: { bass: 'G1', low: 'D2', voices: ['D3', 'G3', 'Bb3', 'D4'] }, A: { bass: 'A1', low: 'E2', voices: ['E3', 'A3', 'Db4', 'E4'] },
  Am: { bass: 'A1', low: 'E2', voices: ['E3', 'A3', 'C4', 'E4'] }, Eb: { bass: 'Eb2', low: 'Bb2', voices: ['Eb3', 'G3', 'Bb3', 'Eb4'] },
  D: { bass: 'D2', low: 'A2', voices: ['D3', 'A3', 'D4', 'Gb4'] }, Dsus: { bass: 'D2', low: 'A2', voices: ['D3', 'A3', 'D4', 'E4'] },
};
// each district has its own progression, voice and weight
const THEMES = {
  bridge: { chords: ['Dm', 'Bb', 'F', 'C'], vowel: 'oo', choir: 0.45, strings: 0.8, melody: ['A4', 'F4', 'G4', 'E4'], span: 7.5 },
  gate: { chords: ['Dm', 'Gm', 'Dm', 'A'], vowel: 'oh', choir: 0.35, strings: 0.9, melody: [], span: 6.5, tremolo: true },
  ward: { chords: ['Dm', 'C', 'Gm', 'Am'], vowel: 'oo', choir: 0.25, strings: 0.55, melody: ['D5', 'C5', 'A4', 'Bb4', 'A4', 'E4'], span: 8 },
  cathedral: { chords: ['Dm', 'Bb', 'Gm', 'A'], vowel: 'ah', choir: 1.0, strings: 0.5, melody: ['F5', 'D5', 'D5', 'E5'], span: 7 },
  cloister: { chords: ['F', 'C', 'Dm', 'Bb'], vowel: 'oo', choir: 0.35, strings: 0.35, melody: ['C5', 'E5', 'D5', 'A4', 'C5', 'Bb4'], span: 8.5 },
  cistern: { chords: ['Dm', 'Eb', 'Dm', 'Gm'], vowel: 'oo', choir: 0.4, strings: 0.45, melody: [], span: 9, low: true },
  keep: { chords: ['Dm', 'F', 'Bb', 'A'], vowel: 'oh', choir: 0.7, strings: 0.95, melody: ['A4', 'C5', 'D5', 'Db5'], span: 6.5 },
  spire: { chords: ['Bb', 'F', 'Gm', 'Dm', 'Bb', 'C', 'A', 'Dsus'], vowel: 'ah', choir: 0.85, strings: 0.8, melody: ['D5', 'F5', 'G5', 'F5', 'D5', 'E5', 'E5', 'D5'], span: 6 },
};

class AudioEngine {
  constructor(ctx, offline = false) {
    this.ctx = ctx; this.offline = offline;
    this.bank = new SoundBank(ctx);
    // Chrome sums a node's inputs in no fixed order, and float addition cares about order.
    // Offline, every mix point is therefore built as a binary tree: two inputs always add the same way.
    this.mixes = new Map();
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) this.into(to, g); return g; };
    this.gain = gain;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 24; hp.Q.value = 0.6;
    if (offline) hp.connect(ctx.destination);
    else {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.006; comp.release.value = 0.3;
      hp.connect(comp); comp.connect(ctx.destination);
    }
    this.master = gain(1, hp);
    this.bus = { ambience: gain(0.9, this.master), sfx: gain(1, this.master), music: gain(0.8, this.master) };
    // one reverb per kind of space, cross-faded as the listener moves between them
    this.wetIn = gain(1);
    this.reverbOut = gain(1, this.master);
    this.reverbs = {};
    this.space = 'open';
    this.loops = [];
    this.fireSlots = null;
    this.chordIndex = 0; this.nextChord = 0; this.themeName = null;
    this.activeVoices = 0;
  }
  into(dest, src) {
    if (!this.offline) { src.connect(dest); return; }
    let list = this.mixes.get(dest);
    if (!list) this.mixes.set(dest, (list = []));
    list.push(src);
  }
  // wire the trees once the whole score and every effect has been scheduled
  seal() {
    for (const [dest, sources] of this.mixes) {
      let level = sources;
      while (level.length > 2) {
        const next = [];
        for (let i = 0; i + 1 < level.length; i += 2) {
          const g = this.ctx.createGain();
          level[i].connect(g); level[i + 1].connect(g);
          next.push(g);
        }
        if (level.length % 2) next.push(level[level.length - 1]);
        level = next;
      }
      for (const s of level) s.connect(dest);
    }
    this.mixes.clear();
  }
  reverb(kind) {
    let r = this.reverbs[kind];
    if (!r) {
      const conv = this.ctx.createConvolver();
      conv.normalize = false;
      conv.buffer = this.bank.get('impulse', kind);
      const send = this.gain(0), out = this.gain(1.0, this.reverbOut);
      this.wetIn.connect(send); send.connect(conv); conv.connect(out);
      r = this.reverbs[kind] = { send };
    }
    return r;
  }
  setSpace(kind, when = this.ctx.currentTime, glide = 0.5) {
    this.space = kind;
    this.reverb(kind);
    for (const [k, r] of Object.entries(this.reverbs)) r.send.gain.setTargetAtTime(k === kind ? 1 : 0, Math.max(0, when), glide);
  }

  // ----- sources
  panner(pos, o = {}) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = o.ref ?? 4; p.rolloffFactor = o.rolloff ?? 1; p.maxDistance = 10000;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    return p;
  }
  play(name, o = {}) {
    const ctx = this.ctx;
    const buf = Array.isArray(name) ? this.bank.get(...name) : this.bank.get(name);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = !!o.loop;
    src.playbackRate.value = o.rate ?? 1;
    const g = this.gain(o.gain ?? 1);
    src.connect(g);
    let tail = g;
    if (o.lowpass) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lowpass; g.connect(f); tail = f; }
    let node = tail;
    if (o.pos) { const p = this.panner(o.pos, o); tail.connect(p); node = p; this.lastPanner = p; }
    const busName = o.bus || 'sfx';
    if (this.events) this.events.push({ name: [].concat(name).join(' '), when: o.when ?? 0, bus: busName });
    if (!this.solo || this.solo === busName) {
      this.into(this.bus[busName], node);
      if ((o.wet ?? 0.5) > 0) { const w = this.gain(o.wet ?? 0.5); node.connect(w); this.into(this.wetIn, w); }
    }
    const when = Math.max(0, o.when ?? ctx.currentTime);
    if (o.fadeIn) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(o.gain ?? 1, when + o.fadeIn); }
    src.start(when, o.offset ?? 0);
    if (o.duration) {
      const end = when + o.duration, rel = o.release ?? 0.25;
      g.gain.setValueAtTime(o.gain ?? 1, Math.max(when + (o.fadeIn || 0), end - rel));
      g.gain.linearRampToValueAtTime(0, end);
      src.stop(end + 0.02);
    }
    return { src, gain: g, panner: o.pos ? this.lastPanner : null };
  }

  // ----- weather beds
  startBeds(when = 0) {
    const ctx = this.ctx;
    const bed = (name, chain, bus = 'ambience') => {
      const src = ctx.createBufferSource(); src.buffer = this.bank.get(name); src.loop = true;
      let n = src;
      const nodes = [];
      for (const [type, f, q] of chain) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; n.connect(b); n = b; nodes.push(b); }
      const g = this.gain(0, this.bus[bus]); n.connect(g);
      src.start(when, (chain.length * 1.37) % 3);
      return { src, g, nodes };
    };
    this.beds = {
      windLow: bed('wind', [['bandpass', 260, 0.7]]),
      windMid: bed('wind', [['bandpass', 620, 1.4]]),
      whistle: bed('wind', [['bandpass', 1180, 24], ['bandpass', 1180, 14]]),
      whistle2: bed('wind', [['bandpass', 1720, 30], ['bandpass', 1720, 18]]),
      rumble: bed('rumble', [['lowpass', 120, 0.7]]),
      rain: bed('rain', [['lowpass', 8200, 0.5]]),
      rainRoof: bed('rain', [['lowpass', 850, 0.7]]),
    };
  }
  // altitude raises the wind's pitch and volume; stone walls muffle both wind and rain
  setWeather(s, when, glide = 0.35) {
    const B = this.beds;
    if (!B) return;
    const set = (param, v) => param.setTargetAtTime(v, Math.max(0, when), glide);
    const out = 1 - s.inside * 0.9;
    const high = sat((s.altitude - 8) / 200);
    const gust = 0.68 + 0.32 * vnoise3(s.t * 0.23, 1.3, 7.7) + 0.18 * vnoise3(s.t * 0.71, 4.1, 2.2);
    const w = s.wind;
    set(B.windLow.g.gain, (0.12 + w * 0.17 + high * 0.34) * gust * (0.18 + out * 0.82));
    set(B.windLow.nodes[0].frequency, 220 + high * 190 + w * 50 + gust * 40);
    set(B.windMid.g.gain, (0.025 + w * 0.07 + high * 0.28) * gust * gust * out);
    set(B.windMid.nodes[0].frequency, 520 + high * 520 + gust * 160);
    const slit = Math.max(s.slits || 0, high * 0.85);
    const wv = sat(vnoise3(s.t * 0.37, 9.1, 3.3) * 1.6 + 0.25);
    set(B.whistle.g.gain, (0.1 + w * 0.35) * slit * wv * 3.2);
    set(B.whistle2.g.gain, (0.04 + w * 0.22) * slit * sat(vnoise3(s.t * 0.29, 2.6, 8.4) * 1.6) * 3.4);
    for (const [bed, base] of [[B.whistle, 1060], [B.whistle2, 1640]]) { const f = base * (1 + 0.14 * vnoise3(s.t * 0.31, base * 0.01, 0) + high * 0.18); set(bed.nodes[0].frequency, f); set(bed.nodes[1].frequency, f); }
    set(B.rumble.g.gain, (0.1 + w * 0.12) * (0.35 + out * 0.65) * (1 - high * 0.4));
    set(B.rain.g.gain, s.rain * 0.52 * out);
    set(B.rainRoof.g.gain, s.rain * 0.4 * s.inside * (1 - (s.deep || 0)));
  }
  setListener(pos, fwd, up, when, ramp = false) {
    const L_ = this.ctx.listener;
    if (!L_.positionX) { L_.setPosition(pos.x, pos.y, pos.z); L_.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); return; }
    const list = [[L_.positionX, pos.x], [L_.positionY, pos.y], [L_.positionZ, pos.z], [L_.forwardX, fwd.x], [L_.forwardY, fwd.y], [L_.forwardZ, fwd.z], [L_.upX, up.x], [L_.upY, up.y], [L_.upZ, up.z]];
    for (const [p, v] of list) {
      if (ramp) p.linearRampToValueAtTime(v, when);
      else p.setTargetAtTime(v, when, 0.03);
    }
  }

  // ----- mechanisms and happenings
  mechanism(kind, pos, duration, dir, when = this.ctx.currentTime, wet = 0.6) {
    const P = (name, o) => this.play(name, Object.assign({ pos, ref: 7, wet, when }, o));
    if (kind === 'door') { P(['creak', Math.floor(hash1(pos.x) * 2)], { gain: 0.7, rate: 0.92 + hash1(pos.z + dir) * 0.2 }); P(['clank', 0], { gain: 0.25, when: when + (dir < 0 ? duration - 0.1 : 0), rate: 1.6 }); if (dir < 0) P('boom', { gain: 0.4, when: when + duration - 0.05, rate: 1.4 }); }
    else if (kind === 'bigdoor') { P(['creak', 2], { gain: 0.9, duration: duration + 0.3 }); P('grind', { gain: 0.22, loop: true, duration, fadeIn: 0.4, rate: 0.7 }); P('boom', { gain: 0.85, when: when + duration - 0.08 }); }
    else if (kind === 'drawbridge') { P(['clank', 2], { gain: 0.55, rate: 1.15, ref: 12 }); P('chain', { gain: 0.75, loop: true, duration, fadeIn: 0.25, rate: 0.82, ref: 12 }); P('ratchet', { gain: 0.45, loop: true, duration, fadeIn: 0.2, rate: 0.75, ref: 10 }); P(['creak', 2], { gain: 0.55, rate: 0.8, ref: 10 }); P(['creak', 2], { gain: 0.5, when: when + duration * 0.52, rate: 0.95, ref: 10 }); P('boom', { gain: 1.0, when: when + duration - 0.05, ref: 14 }); P(['clank', 2], { gain: 0.6, when: when + duration, ref: 12 }); }
    else if (kind === 'portcullis') { P('ratchet', { gain: 0.8, loop: true, duration, fadeIn: 0.15, ref: 9 }); P('chain', { gain: 0.55, loop: true, duration, fadeIn: 0.3, rate: 1.05, ref: 9 }); P(['clank', 2], { gain: 0.55, when: when + duration - 0.03, ref: 11 }); P(['clank', 1], { gain: 0.5, ref: 8 }); }
    else if (kind === 'lift') { P(['clank', 1], { gain: 0.8 }); P('ratchet', { gain: 0.55, loop: true, duration, fadeIn: 0.5, release: 0.8, rate: 0.9 }); P('chain', { gain: 0.5, loop: true, duration, fadeIn: 0.6, release: 0.6, rate: 0.9 }); P('grind', { gain: 0.2, loop: true, duration, fadeIn: 0.8, rate: 1.2 }); for (let t = 1.7; t < duration - 0.8; t += 2.15) P(['clank', 0], { gain: 0.22, when: when + t, rate: 0.7 }); P(['clank', 2], { gain: 0.85, when: when + duration - 0.05 }); P('boom', { gain: 0.35, when: when + duration, rate: 1.5 }); }
    else if (kind === 'stone') { P('grind', { gain: 0.95, loop: true, duration, fadeIn: 0.3, release: 0.35, ref: 8, wet: Math.max(wet, 0.8) }); P('boom', { gain: 0.8, when: when + duration - 0.06, ref: 8 }); P('boom', { gain: 0.35, when, rate: 1.3 }); }
    else if (kind === 'illusion') { P('shimmer', { gain: 0.8, wet: 0.9 }); P('whoosh', { gain: 0.35, when: when + 0.1 }); }
  }
  toll(pos, when, gain = 0.7, hz = 146.8, long = true) { this.play(['bell', hz, long ? 1 : 0], { pos, when, gain, ref: 42, rolloff: 0.8, wet: 0.65 }); }
  knock(pos, when) {
    [0.1, 0.62, 1.05, 2.1].forEach((h, i) => {
      this.play('boom', { pos, when: when + h, gain: i === 3 ? 1.0 : 0.62, rate: i === 3 ? 1.35 : 1.7, ref: 4, wet: 0.35 });
      this.play(['clank', 2], { pos, when: when + h + 0.012, gain: 0.14, rate: 0.8, ref: 4 });
    });
    this.play(['creak', 0], { pos, when: when + 2.35, gain: 0.35, rate: 0.55, ref: 3 });
  }
  thunder(distance, pos, when, strength = 1, inside = 0) {
    const v = distance < 260 ? 0 : distance < 620 ? 1 : 2;
    // thunder is enormous: it barely pans, and distance mostly dulls it
    const g = strength * clamp(1.15 - distance / 1500, 0.25, 1.1) * (1 - inside * 0.6);
    const dir = pos.clone();
    this.play(['thunder', v], { when, gain: g, lowpass: inside > 0.5 ? 420 : clamp(9000 - distance * 9, 700, 9000), wet: 0.25 });
    this.play(['thunder', 2], { pos: dir, when: when + 0.25, gain: g * 0.5, ref: 400, wet: 0.4 });
  }
  // birds: [{ p: position, delay: seconds until this one leaves its perch }]
  crowBurst(birds, when) {
    birds.slice(0, 9).forEach(({ p, delay }, i) => {
      this.play(['caw', i % 3], { pos: p, when: when + delay + hash1(p.x * 3.1 + i) * 0.22, gain: 0.5, rate: 0.9 + hash1(p.z + i) * 0.24, ref: 6, wet: 0.45 });
      if (i < 5) this.play('flap', { pos: p, when: when + delay, gain: 0.6, ref: 4, wet: 0.3 });
    });
  }
  footstep(surf, run, indoorWet = 0.3) {
    const kind = surf === 'wood' ? 'wood' : surf === 'water' ? 'water' : surf === 'gravel' ? 'gravel' : 'stone';
    this.stepCount = (this.stepCount || 0) + 1;
    this.play(['step', kind, this.stepCount % 5], { gain: (run ? 0.36 : 0.25) * (kind === 'water' ? 1.25 : 1), rate: 0.93 + hash1(this.stepCount) * 0.14, wet: indoorWet });
  }

  // ----- fires, waterfalls and drips that stay where they are
  fireAt(pos, gain, when = 0, duration = 0) {
    return this.play('fire', { pos, loop: true, gain, ref: 2.2, rolloff: 1.5, when, offset: hash1(pos.x + pos.z * 3) * 4, wet: 0.2, bus: 'ambience', fadeIn: 0.3, duration: duration || undefined });
  }
  fallsAt(pos, gain, when = 0) { return this.play('water', { pos, loop: true, gain, ref: 22, rolloff: 1.15, when, wet: 0.3, bus: 'ambience' }); }

  // ----- the score
  note(kind, midi, when, dur, gain, o = {}) {
    // pre-rendered every third semitone, nudged to pitch on playback
    const anchor = Math.round(midi / 3) * 3;
    const rate = Math.pow(2, (midi - anchor) / 12);
    const spec = kind === 'choir' ? ['choir', anchor, o.vowel || 'ah', 0] : ['strings', anchor, o.tremolo ? 1 : 0];
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.bank.get(...spec);
    src.playbackRate.value = rate;
    const g = this.gain(0);
    let n = src;
    if (kind === 'strings') { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.bright ?? 1500; f.Q.value = 0.5; n.connect(f); n = f; }
    n.connect(g);
    if (!this.solo || this.solo === 'music') {
      this.into(this.bus.music, g);
      const wet = this.gain(o.wet ?? 0.55); g.connect(wet); this.into(this.wetIn, wet);
    }
    const t0 = Math.max(0, when), attack = Math.min(o.attack ?? 1.4, dur * 0.45), release = o.release ?? 2.0;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.setValueAtTime(gain, t0 + Math.max(attack, dur));
    g.gain.linearRampToValueAtTime(0, t0 + dur + release);
    const need = (dur + release) * rate;
    if (need > src.buffer.duration - 0.1) { src.loop = true; src.loopStart = 2.0; src.loopEnd = src.buffer.duration - 0.6; }
    src.start(t0);
    src.stop(t0 + dur + release + 0.05);
  }
  chord(name, when, dur, theme, o = {}) {
    const c = CHORDS[name];
    const k = o.level ?? 1;
    const night = o.night ?? 0;
    const drop = theme.low ? -12 : 0;
    const strg = theme.strings * k, ch = theme.choir * k;
    this.note('strings', midiOf(c.bass) + drop * 0.0, when, dur, 0.17 * strg, { attack: o.attack ?? 1.8, bright: 700, tremolo: theme.tremolo, wet: 0.3 });
    this.note('strings', midiOf(c.low), when + 0.12, dur, 0.1 * strg, { attack: o.attack ?? 2.1, bright: 1100 - night * 350, tremolo: theme.tremolo });
    this.note('strings', midiOf(c.voices[1]), when + 0.3, dur - 0.2, 0.052 * strg, { attack: o.attack ?? 2.4, bright: 1900 - night * 700, tremolo: theme.tremolo });
    if (ch > 0.01) c.voices.forEach((v, i) => {
      this.note('choir', midiOf(v) + (night > 0.5 && i === 3 ? -12 : 0) + drop, when + i * 0.09, dur - 0.1, (i === 0 ? 0.1 : 0.074) * ch, { vowel: o.vowel || theme.vowel, attack: o.attack ?? 1.7 });
    });
  }
  // live: keep a little music scheduled ahead, following district and hour
  scheduleScore(themeName, night, now) {
    if (!this.musicOn) return;
    if (themeName !== this.themeName) { this.themeName = themeName; this.chordIndex = 0; this.nextChord = Math.min(this.nextChord || now, now + 2.2); }
    if (this.nextChord < now) this.nextChord = now + 0.1;
    if (this.nextChord > now + 0.8) return;
    const th = THEMES[themeName] || THEMES.bridge;
    let name = th.chords[this.chordIndex % th.chords.length];
    // after dark the harmony sinks toward the phrygian
    if (night > 0.6 && name === 'Bb' && this.chordIndex % 2) name = 'Eb';
    const span = th.span * (1 + night * 0.18);
    this.chord(name, this.nextChord, span - 0.4, th, { night, level: 0.9 - night * 0.15, vowel: night > 0.6 && th.vowel === 'ah' ? 'oh' : th.vowel });
    if (th.melody.length && this.chordIndex % 2 === 1) {
      const m = th.melody[Math.floor(this.chordIndex / 2) % th.melody.length];
      this.note('choir', midiOf(m) - (night > 0.6 ? 12 : 0), this.nextChord + span * 0.3, span * 0.42, 0.06, { vowel: 'oo', attack: 0.9, wet: 0.8 });
    }
    this.chordIndex++;
    this.nextChord += span;
  }
}

// ---------------------------------------------------------------- the live soundscape
class LiveAudio {
  constructor(game) {
    this.game = game;
    this.engine = null;
    this.volumes = { master: 0.9, ambience: 0.9, sfx: 1, music: 0.75 };
    this.muted = false;
    this.nextDrip = 0; this.nextCaw = 3; this.nextBat = 2; this.nextToll = 14;
    this.filmMode = null;
    game.on((type, d) => this.onEvent(type, d));
  }
  start() {
    if (this.offlineBusy) return;
    if (this.engine) { if (this.engine.ctx.state === 'suspended') this.engine.ctx.resume(); return; }
    const ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' });
    const E = new AudioEngine(ctx, false);
    this.engine = E;
    E.musicOn = true;
    E.startBeds(ctx.currentTime);
    E.setSpace('open', ctx.currentTime, 0.01);
    // fires and falls
    this.fireSlots = Array.from({ length: 6 }, () => ({ light: null, voice: null }));
    this.falls = this.game.W.waterfalls.map((w) => E.fallsAt(V3(w.top.x + w.drift.x * 0.4, Math.max(w.bottom, w.top.y - 30), w.top.z), w.interior ? 0.12 : 0.8, ctx.currentTime));
    this.applyVolumes();
    // prepare the common voices before they are needed
    const warm = [['step', 'stone', 0], ['step', 'gravel', 0], ['caw', 0], ['flap'], ['creak', 0], ['clank', 0], ['boom']];
    warm.forEach((w, i) => setTimeout(() => E.bank.get(...w), 60 * i));
  }
  applyVolumes() {
    const E = this.engine;
    if (!E) return;
    const v = this.volumes, m = this.muted ? 0 : 1;
    E.master.gain.value = v.master * m;
    E.bus.ambience.gain.value = v.ambience; E.bus.sfx.gain.value = v.sfx; E.bus.music.gain.value = v.music;
    E.reverbOut.gain.value = (v.ambience + v.sfx + v.music) / 3;
    E.musicOn = v.music > 0.001;
  }
  now() { return this.engine ? this.engine.ctx.currentTime : 0; }
  onEvent(type, d) {
    const E = this.engine;
    if (!E || this.filmMode) return;
    const t = this.now() + 0.02;
    if (type === 'mech' && d.phase === 'start') E.mechanism(d.kind, d.pos, d.duration, d.dir, t);
    else if (type === 'sound') {
      if (d.name === 'ignite') E.play(['whoosh', 0], { pos: d.pos, gain: 0.5, ref: 3 });
      else if (d.name === 'snuff') E.play(['whoosh', 0], { pos: d.pos, gain: 0.22, ref: 2, rate: 1.9 });
      else if (d.name === 'beacon') { E.play(['whoosh', 1], { pos: d.pos, gain: 1.0, ref: 60 }); E.play('boom', { pos: d.pos, gain: 0.9, ref: 60, rate: 0.7 }); E.toll(d.pos, t + 0.6, 0.9, 98); }
      else if (d.name === 'bell') for (let i = 0; i < 4; i++) E.toll(d.pos, t + i * 2.15, 0.85 - i * 0.1);
      else if (d.name === 'knock') E.knock(d.pos, t);
      else if (d.name === 'swing') E.play(['whoosh', 0], { gain: 0.2, rate: 2.3, wet: 0.1 });
      else if (d.name === 'crowburst') E.crowBurst(this.game.fx.crows.crows.filter((c) => c.t0 >= this.game.time - 0.1).sort((x, y) => x.delay - y.delay).map((c) => ({ p: c.perch, delay: c.delay })), t);
    } else if (type === 'lightning') {
      const dist = this.listenPos ? this.listenPos.distanceTo(d.pos) : 600;
      E.thunder(dist, d.pos, t + dist / 343, d.strength, this.inside || 0);
      this.lastThunder = { at: t, delay: dist / 343, distance: dist };
    }
  }
  step(surf, run) { if (this.engine && !this.filmMode) this.engine.footstep(surf, run, (SPACES[this.engine.space] || 0.2) * 0.8); }
  land(surf) { if (this.engine && !this.filmMode) { this.engine.footstep(surf, true, 0.3); this.engine.play('boom', { gain: 0.16, rate: 2.2, wet: 0.2 }); } }

  update(dt, camera, district) {
    const E = this.engine;
    if (!E || this.filmMode) return;
    const g = this.game, now = this.now();
    const fwd = camera.getWorldDirection(V3()), up = V3(0, 1, 0).applyQuaternion(camera.quaternion);
    E.setListener(camera.position, fwd, up, now);
    this.listenPos = camera.position.clone();
    const here = g.W.interiorAt(camera.position);
    const sp = here.it && here.weight > 0.5 ? here.it.reverb || 'open' : 'open';
    const inside = here.it ? here.weight * (1 - here.it.sky) : 0;
    this.inside = inside;
    if (sp !== E.space) E.setSpace(sp, now, 0.35);
    const slits = here.it && (here.it.name === 'tower' || here.it.name === 'gate' || here.it.name === 'throne') ? 0.9 : this.nearTower(camera.position);
    E.setWeather({ t: g.time, wind: g.env.wind, altitude: camera.position.y, rain: g.env.rain, inside, slits, deep: camera.position.y < -3 ? 1 : 0 }, now, 0.25);
    // the six nearest fires crackle in place
    const fires = g.W.lights.filter((l) => l.lit && (l.kind === 'torch' || l.kind === 'brazier' || l.kind === 'beacon')).map((l) => [l, l.pos.distanceTo(camera.position)]).filter((x) => x[1] < (x[0].kind === 'beacon' ? 90 : 26)).sort((a, b) => a[1] - b[1]).slice(0, 6).map((x) => x[0]);
    for (const s of this.fireSlots) if (s.light && !fires.includes(s.light)) { s.voice.gain.gain.setTargetAtTime(0, now, 0.15); s.voice.src.stop(now + 0.8); s.light = null; s.voice = null; }
    for (const l of fires) {
      if (this.fireSlots.some((s) => s.light === l)) continue;
      const s = this.fireSlots.find((x) => !x.light);
      if (!s) break;
      s.light = l; s.voice = E.fireAt(l.pos, l.kind === 'torch' ? 0.3 : l.kind === 'brazier' ? 0.55 : 1.5, now);
    }
    // creatures and distant bells
    if (g.time > this.nextCaw) {
      this.nextCaw = g.time + 3.5 + hash1(g.time) * 8;
      const c = g.fx.crows.crows[Math.floor(hash1(g.time * 3.7) * g.fx.crows.crows.length)];
      if (c && g.env.night < 0.5 && c.perch.distanceTo(camera.position) < 90) E.play(['caw', Math.floor(hash1(g.time * 9) * 3)], { pos: c.perch, gain: 0.35, ref: 6, wet: 0.45 });
    }
    if (g.env.night > 0.5 && g.time > this.nextBat) {
      this.nextBat = g.time + 0.5 + hash1(g.time) * 1.8;
      const b = g.fx.bats.bats[Math.floor(hash1(g.time * 5.3) * g.fx.bats.bats.length)];
      const p = g.fx.bats.path(b, g.time, V3());
      if (p.distanceTo(camera.position) < 80) E.play(['bat', Math.floor(hash1(g.time) * 3)], { pos: p, gain: 0.25, ref: 5, wet: 0.3 });
    }
    if (g.time > this.nextToll) {
      this.nextToll = g.time + 38 + hash1(g.time * 1.9) * 34;
      for (let i = 0; i < 3; i++) E.toll(V3(-470, 70, -330), now + i * 3.1, 0.55, 110);
    }
    if (here.it && (here.it.name === 'cistern' || here.it.name === 'crypt') && g.time > this.nextDrip) {
      this.nextDrip = g.time + 0.25 + hash1(g.time * 7.1) * 1.4;
      const p = camera.position.clone().add(V3((hash1(g.time) - 0.5) * 22, -1, (hash1(g.time * 2) - 0.5) * 22));
      E.play(['drip', Math.floor(hash1(g.time * 4) * 4)], { pos: p, gain: 0.22, ref: 3, wet: 0.95, bus: 'ambience' });
    }
    E.scheduleScore(district, g.env.night, now);
  }
  nearTower(p) {
    let best = 0;
    for (const [x, z, r] of this.game.W.minimap.towers) { const d = Math.hypot(p.x - x, p.z - z) - r; if (d < 9) best = Math.max(best, 1 - Math.max(0, d) / 9); }
    return best * 0.7;
  }
  // the film's own soundtrack, played back while the film runs live
  async playFilm(buffers) {
    this.start();
    const E = this.engine, ctx = E.ctx;
    this.stopFilm();
    E.master.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    const buf = ctx.createBuffer(2, buffers.channelData[0].length, SR);
    buf.copyToChannel(buffers.channelData[0], 0); buf.copyToChannel(buffers.channelData[1], 1);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = this.muted ? 0 : this.volumes.master;
    src.connect(g); g.connect(ctx.destination);
    src.start();
    this.filmMode = { src, g, t0: ctx.currentTime };
  }
  filmTime() { return this.filmMode ? this.engine.ctx.currentTime - this.filmMode.t0 : null; }
  stopFilm() {
    if (!this.filmMode) return;
    try { this.filmMode.src.stop(); } catch { /* already ended */ }
    this.filmMode = null;
    if (this.engine) { this.engine.nextChord = 0; this.applyVolumes(); }
  }
}

// ---------------------------------------------------------------- the film soundtrack, rendered offline
function composeFilm(E, game) {
  const W = game.W;
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 9000);
  const camAt = (t) => { applyShotCamera(cam, shotCamera(FILM_SHOTS, t)); return cam; };
  E.startBeds(0);
  // spaces along the camera's way
  const spaceAt = (t) => {
    const c = camAt(t);
    const here = W.interiorAt(c.position);
    return { c, space: here.it && here.weight > 0.5 ? here.it.reverb || 'open' : 'open', inside: here.it ? here.weight * (1 - here.it.sky) : 0 };
  };
  for (const k of ['open', 'cathedral', 'passage', 'crypt']) E.reverb(k);
  let lastSpace = null;
  const cutTimes = FILM_SHOTS.map((s) => s.start);
  for (let i = 0; i <= 600; i++) {
    const t = i / 10;
    const s = spaceAt(Math.min(t, 59.999));
    let space = t >= 28 && t < 40 ? 'cathedral' : s.space;
    if (space !== lastSpace) { E.setSpace(space, Math.max(0, t - 0.05), t === 0 ? 0.01 : cutTimes.includes(t) ? 0.04 : 0.25); lastSpace = space; }
    const env = filmEnvironment(t);
    const inside = t >= 28 && t < 40 ? 0.93 : s.inside * 0.8;
    E.setWeather({ t, wind: env.wind * (t < 8 ? 1.35 - t * 0.04 : 1), altitude: t < 8 ? 30 + t * 6 : s.c.position.y, rain: env.rain * 0.74, inside, slits: t > 18 && t < 22 ? 0.9 : t > 40 && t < 50 ? 0.55 : 0, deep: 0 }, t, 0.12);
  }
  // the ears travel with the camera
  for (let i = 0; i <= 1200; i++) {
    const t = i / 20;
    const c = camAt(Math.min(t, 59.999));
    const fwd = c.getWorldDirection(V3()), up = V3(0, 1, 0).applyQuaternion(c.quaternion);
    const jump = cutTimes.includes(t);
    if (i === 0) E.setListener(c.position, fwd, up, 0, false);
    else if (jump) {
      const L_ = E.ctx.listener;
      for (const [p, v] of [[L_.positionX, c.position.x], [L_.positionY, c.position.y], [L_.positionZ, c.position.z], [L_.forwardX, fwd.x], [L_.forwardY, fwd.y], [L_.forwardZ, fwd.z], [L_.upX, up.x], [L_.upY, up.y], [L_.upZ, up.z]]) p.linearRampToValueAtTime(v, t + 0.03);
    } else E.setListener(c.position, fwd, up, t, true);
  }
  // fires the camera comes close to
  const near = new Map();
  for (let t = 0; t < 60; t += 0.5) {
    const c = camAt(t);
    poseFilm(game, t);
    for (const l of W.lights) {
      if (!l.lit || (l.kind !== 'torch' && l.kind !== 'brazier')) continue;
      if (l.pos.distanceTo(c.position) < 15) { const e = near.get(l) || [t, t]; e[1] = t; near.set(l, e); }
    }
  }
  [...near.entries()].slice(0, 26).forEach(([l, [a, b]]) => E.fireAt(l.pos, l.kind === 'torch' ? 0.34 : 0.6, Math.max(0, a - 1.2), b - Math.max(0, a - 1.2) + 1.4));
  // the waterfall, off to the left of the causeway
  for (const w of W.waterfalls) if (!w.interior) { const v = E.fallsAt(V3(w.top.x - 6, w.top.y - 30, w.top.z), 1.1, 0); v.gain.gain.setValueAtTime(1.1, 27.6); v.gain.gain.linearRampToValueAtTime(0, 28.0); }
  // ----- events, timed to the picture
  const M_ = (id) => W.mech.get(id);
  E.mechanism('drawbridge', M_('drawbridge').pos, FILM_EVENTS.drawbridge[1] - FILM_EVENTS.drawbridge[0], 1, FILM_EVENTS.drawbridge[0], 0.4);
  E.mechanism('portcullis', M_('portcullis').pos, FILM_EVENTS.portcullis[1] - FILM_EVENTS.portcullis[0], 1, FILM_EVENTS.portcullis[0], 0.45);
  E.mechanism('stone', M_('crypt').pos, FILM_EVENTS.crypt[1] - FILM_EVENTS.crypt[0], 1, FILM_EVENTS.crypt[0], 0.9);
  const burst = (from, radius, at) => {
    game.fx.crows.reset();
    game.fx.crows.startle(from, radius, at);
    const list = game.fx.crows.crows.filter((c) => c.t0 === at).sort((a, b) => a.delay - b.delay);
    E.crowBurst(list.map((c) => ({ p: c.perch.clone().add(V3(0, 2.5, 0)), delay: c.delay })), at);
  };
  burst(V3(2, 1, 62), 44, FILM_EVENTS.crowsA);
  burst(V3(56, 1, 22), 30, FILM_EVENTS.crowsB);
  // bells: far off over the clouds, then the cathedral's own
  E.toll(V3(-470, 80, -330), 2.4, 0.75, 110);
  E.toll(V3(-470, 80, -330), 6.9, 0.65, 110);
  E.toll(W.bell.pos, FILM_EVENTS.bell, 0.42, 146.8, false);
  FILM_CANDLE_TIMES.forEach((t, i) => E.play(['whoosh', 0], { pos: W.candelabra[i].pos, when: t, gain: 0.5, ref: 5, rate: 1.15, wet: 0.8 }));
  for (const s of FILM_STRIKES) {
    const c = camAt(Math.min(59.99, s.t));
    const dist = c.position.distanceTo(s.pos);
    const arrive = s.t + dist / 343;
    const camThen = camAt(Math.min(59.99, arrive));
    const here = W.interiorAt(camThen.position);
    E.thunder(dist, s.pos, arrive, s.strength * 0.95, arrive >= 28 && arrive < 40 ? 0.9 : here.weight * 0.5);
  }
  E.play(['whoosh', 1], { pos: W.beacon.pos, when: FILM_EVENTS.beacon, gain: 1.0, ref: 26, wet: 0.35 });
  E.play('boom', { pos: W.beacon.pos, when: FILM_EVENTS.beacon + 0.05, gain: 0.8, ref: 30, rate: 0.75 });
  { const v = E.fireAt(W.beacon.pos, 2.6, FILM_EVENTS.beacon + 0.4); v.panner.refDistance = 14; v.panner.rolloffFactor = 0.85; }
  // the last bell tolls as the sun breaks through
  E.toll(V3(8, 220, -200), 56.35, 0.8, 98);
  // ----- the score, written to the cuts
  const T = THEMES;
  const bed = (midi, when, dur, g, o) => E.note('strings', midiOf(midi), when, dur, g, o);
  // I. out of the mist
  bed('D2', 0.05, 8.4, 0.2, { attack: 3.2, bright: 520 });
  bed('A2', 1.2, 7.0, 0.1, { attack: 3.0, bright: 800 });
  E.chord('Dm', 2.3, 3.5, T.bridge, { attack: 2.2, level: 0.85 });
  E.chord('Bb', 5.8, 2.4, T.cathedral, { attack: 1.8, level: 0.95, vowel: 'oh' });
  [['A4', 3.2, 2.2], ['D5', 5.4, 1.4], ['F5', 6.9, 1.6]].forEach(([n, t, d]) => E.note('choir', midiOf(n), t, d, 0.075, { vowel: 'oo', attack: 0.8, wet: 0.8 }));
  // II. the causeway: a slow march gathers
  [['Dm', 8.2, 2.9], ['F', 11.1, 2.6], ['Bb', 13.7, 2.2], ['A', 15.9, 2.1]].forEach(([c, t, d]) => E.chord(c, t, d, T.keep, { attack: 0.8, level: 0.95 }));
  for (let t = 8.2; t < 17.2; t += 1.3) E.play('drum', { when: t, gain: 0.2 + (t - 8) * 0.026, bus: 'music', wet: 0.3 });
  E.play('drum', { when: 17.25, gain: 0.8, bus: 'music', wet: 0.5 });
  // III. the ward: emptiness
  [['Dm', 18.2, 3.0], ['C', 21.3, 2.9], ['Gm', 24.3, 1.9], ['A', 26.3, 1.7]].forEach(([c, t, d]) => E.chord(c, t, d, T.ward, { attack: 1.2, level: 1.0 }));
  [['D5', 18.9, 1.5], ['C5', 20.5, 0.9], ['A4', 21.6, 2.0], ['Bb4', 24.5, 1.4], ['A4', 26.1, 1.6]].forEach(([n, t, d]) => E.note('choir', midiOf(n), t, d, 0.085, { vowel: 'oo', attack: 0.45, release: 1.2, wet: 0.75 }));
  // IV. the cathedral: the whole choir
  [['Dm', 28.05, 2.9], ['Bb', 31.1, 2.8], ['Gm', 34.0, 2.2], ['A', 36.2, 1.9]].forEach(([c, t, d], i) => E.chord(c, t, d, T.cathedral, { attack: i ? 0.9 : 0.5, level: 1.05 }));
  [['F5', 29.0, 1.9], ['D5', 31.4, 2.4], ['E5', 34.4, 1.5], ['E5', 36.4, 1.4]].forEach(([n, t, d]) => E.note('choir', midiOf(n), t, d, 0.06, { vowel: 'ah', attack: 0.7, wet: 0.85 }));
  E.chord('Eb', 38.3, 1.6, T.cistern, { attack: 0.7, level: 1.1 });
  // V. the storm: low bows trembling, climbing by steps
  [['Dm', 40.0, 2.4], ['Eb', 42.6, 2.2], ['Gm', 45.0, 2.4], ['A', 47.6, 2.2]].forEach(([c, t, d], i) => E.chord(c, t, d, T.gate, { attack: 0.55, level: 0.95 + i * 0.08 }));
  [['D3', 40.1], ['Eb3', 42.7], ['G3', 45.1], ['A3', 47.7]].forEach(([n, t]) => bed(n, t, 2.2, 0.09, { tremolo: true, bright: 2400, attack: 0.6 }));
  for (let t = 40.0; t < 50.0; t += t < 46 ? 0.87 : 0.435) E.play('drum', { when: t, gain: 0.2 + (t - 40) * 0.022, rate: 1.05, bus: 'music', wet: 0.3 });
  // VI. the beacon, and the sun returning
  E.chord('Bb', 49.9, 1.35, T.spire, { attack: 0.5, level: 0.7 });
  E.play('drum', { when: FILM_EVENTS.beacon, gain: 0.95, bus: 'music', wet: 0.55 });
  [['C', 51.45, 1.6], ['F', 53.1, 1.8], ['Bb', 54.9, 1.45], ['Gm', 56.35, 1.05], ['A', 57.4, 1.05], ['D', 58.45, 1.5]].forEach(([c, t, d], i) => E.chord(c, t, d, T.spire, { attack: i === 5 ? 0.55 : 0.6, level: 1.0 + i * 0.05 }));
  [['G5', 51.5, 1.5], ['A5', 53.2, 1.6], ['Bb5', 55.0, 1.3], ['G5', 56.4, 0.95], ['A5', 57.45, 0.95], ['Gb5', 58.5, 1.5]].forEach(([n, t, d]) => E.note('choir', midiOf(n), t, d, 0.052, { vowel: 'ah', attack: 0.5, wet: 0.85 }));
  bed('D1', 58.45, 1.5, 0.17, { attack: 0.5, bright: 400 });
  E.play('drum', { when: 58.45, gain: 0.75, bus: 'music', wet: 0.6 });
}

// ---------------------------------------------------------------- loudness (ITU-R BS.1770) and mastering
function kWeighted(ch) {
  const a = Float64Array.from(ch);
  const run = (b0, b1, b2, a1, a2) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < a.length; i++) { const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y; } };
  // the two K-weighting stages defined by the standard at 48 kHz
  run(1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585);
  run(1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621);
  return a;
}
function integratedLoudness(L_, R_) {
  const a = kWeighted(L_), b = kWeighted(R_);
  const block = SR * 0.4, hop = SR * 0.1, blocks = [];
  for (let s = 0; s + block <= a.length; s += hop) {
    let sum = 0;
    for (let i = s; i < s + block; i++) sum += a[i] * a[i] + b[i] * b[i];
    blocks.push(sum / block);
  }
  const lk = (z) => -0.691 + 10 * Math.log10(z + 1e-20);
  let gated = blocks.filter((z) => lk(z) > -70);
  const mean = (arr) => arr.reduce((s, v) => s + v, 0) / (arr.length || 1);
  const rel = lk(mean(gated)) - 10;
  gated = gated.filter((z) => lk(z) > rel);
  return lk(mean(gated));
}
// 4x oversampled peak estimate with a windowed-sinc interpolator
const TP_TAPS = 12;
function tpKernel(frac) {
  const k = new Float64Array(TP_TAPS * 2);
  let sum = 0;
  for (let j = 0; j < TP_TAPS * 2; j++) { const x = j - TP_TAPS + 1 - frac; const w = 0.5 + 0.5 * Math.cos((PI * x) / (TP_TAPS + 0.5)); k[j] = (Math.abs(x) < 1e-9 ? 1 : Math.sin(PI * x) / (PI * x)) * w; sum += k[j]; }
  for (let j = 0; j < k.length; j++) k[j] /= sum;
  return k;
}
function truePeaks(ch) {
  const ks = [0.25, 0.5, 0.75].map(tpKernel);
  const out = new Float32Array(ch.length);
  for (let i = 0; i < ch.length; i++) {
    let m = Math.abs(ch[i]);
    if (m > 0.12 || (i + 1 < ch.length && Math.abs(ch[i + 1]) > 0.12)) {
      for (const k of ks) { let s = 0; for (let j = 0; j < TP_TAPS * 2; j++) { const q = i + j - TP_TAPS + 1; if (q >= 0 && q < ch.length) s += ch[q] * k[j]; } m = Math.max(m, Math.abs(s)); }
    }
    out[i] = m;
  }
  return out;
}
function limit(L_, R_, ceiling) {
  const n = L_.length;
  const pl = truePeaks(L_), pr = truePeaks(R_);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = Math.max(pl[i], pr[i]); need[i] = p > ceiling ? ceiling / p : 1; }
  // look ahead 5 ms, release over 120 ms
  const look = Math.floor(SR * 0.005);
  const held = new Float32Array(n);
  const dq = [];
  let head = 0;
  for (let i = 0, j = 0; i < n; i++) {
    while (j < n && j <= i + look) { while (dq.length > head && need[dq[dq.length - 1]] >= need[j]) dq.pop(); dq.push(j); j++; }
    while (dq[head] < i) head++;
    held[i] = need[dq[head]];
  }
  const rel = Math.exp(-1 / (SR * 0.12)), att = Math.exp(-1 / (SR * 0.0012));
  let g = 1;
  const gain = new Float32Array(n);
  for (let i = 0; i < n; i++) { const target = held[i]; g = target < g ? target + (g - target) * att : target + (g - target) * rel; gain[i] = Math.min(g, need[i]); }
  for (let i = 0; i < n; i++) { L_[i] *= gain[i]; R_[i] *= gain[i]; }
}
function masterSoundtrack(L_, R_, targetLufs = -16, ceilingDb = -1.6) {
  const n = L_.length;
  // remove any offset, then ease the very edges so the file starts and ends cleanly
  for (const c of [L_, R_]) { let m = 0; for (let i = 0; i < n; i++) m += c[i]; m /= n; for (let i = 0; i < n; i++) c[i] -= m; }
  const raw = [L_.slice(), R_.slice()];
  const ceiling = Math.pow(10, ceilingDb / 20);
  let gainDb = targetLufs - integratedLoudness(L_, R_);
  for (let pass = 0; pass < 3; pass++) {
    const k = Math.pow(10, gainDb / 20);
    for (let i = 0; i < n; i++) { L_[i] = raw[0][i] * k; R_[i] = raw[1][i] * k; }
    // a gentle soft knee tames transients before the limiter
    for (const c of [L_, R_]) for (let i = 0; i < n; i++) { const v = c[i], a = Math.abs(v); if (a > 0.6) c[i] = Math.sign(v) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }
    limit(L_, R_, ceiling);
    const err = targetLufs - integratedLoudness(L_, R_);
    if (Math.abs(err) < 0.12) break;
    gainDb += err;
  }
  const fi = SR * 0.012, fo = SR * 0.75;
  for (const c of [L_, R_]) { for (let i = 0; i < fi; i++) c[i] *= i / fi; for (let i = 0; i < fo; i++) c[n - 1 - i] *= Math.pow(i / fo, 1.3); }
  let tp = 0; const a = truePeaks(L_), b = truePeaks(R_);
  for (let i = 0; i < n; i++) tp = Math.max(tp, a[i], b[i]);
  return { lufs: integratedLoudness(L_, R_), truePeakDb: 20 * Math.log10(tp + 1e-9) };
}

async function renderFilmAudio(game, opts = {}) {
  const snapshot = game.snapshotWorld();
  const ctx = new OfflineAudioContext(2, SR * FILM_LENGTH, SR);
  const E = new AudioEngine(ctx, true);
  E.solo = opts.solo || null; E.events = opts.events || null;
  composeFilm(E, game);
  if (E.solo && E.solo !== 'ambience') E.bus.ambience.gain.value = 0;
  E.seal();
  game.restoreWorld(snapshot);
  const buf = await ctx.startRendering();
  const left = new Float32Array(buf.getChannelData(0)), right = new Float32Array(buf.getChannelData(1));
  const stats = opts.raw ? { lufs: null, truePeakDb: null } : masterSoundtrack(left, right);
  return { sampleRate: SR, length: left.length, duration: left.length / SR, channelData: [left, right], lufs: stats.lufs, truePeakDb: stats.truePeakDb };
}
