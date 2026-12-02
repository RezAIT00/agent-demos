// ---------------------------------------------------------------------------
// The sound engine: continuous layers driven by a "sound state", one-shot events
// placed with HRTF panners, a reverb for each space and a restrained score.
// The same code runs live and inside an OfflineAudioContext for renderAudio().
// ---------------------------------------------------------------------------
const SP_POS = {
  bow: V3(29.2, 0.6, 0), wake: V3(-31.0, 0.4, 0), mainRig: V3(-1.5, 19.0, 2.0), foreRig: V3(15.0, 15.0, -2.0), mizzenRig: V3(-20.5, 13.0, 1.0),
  canvas: V3(1.0, 13.0, 0), bilge: V3(-3.7, -4.2, 0), stove: V3(6.5, 2.9, 0.2), wheel: V3(-29.3, 5.0, 0),
};
const bellPos = () => BELL_POS();
const ROOM_AUDIO = { // [muffle cut-off, outside gain, reverb index]
  0: [19000, 1.0, 'open'], 1: [950, 0.40, 'cabin'], 2: [800, 0.36, 'saloon'], 3: [1900, 0.62, 'galley'], 4: [760, 0.46, 'focsle'], 5: [430, 0.32, 'hold'],
};
const REVERBS = {
  open: [0.55, 3800, [[23, 0.2], [41, 0.14]], 0.05], cabin: [0.34, 3600, [[6, 0.5], [9, 0.42], [14, 0.3], [19, 0.2]], 0.26], saloon: [0.45, 3300, [[8, 0.5], [13, 0.38], [22, 0.25]], 0.28],
  galley: [0.28, 4200, [[4, 0.6], [7, 0.45], [11, 0.3]], 0.22], focsle: [0.52, 2700, [[7, 0.5], [12, 0.4], [21, 0.28]], 0.32], hold: [1.25, 1900, [[17, 0.5], [29, 0.42], [47, 0.32], [71, 0.2]], 0.46],
};

const helmAngle = (t, wind, rollRate) => clamp((0.016 * fbm1(t * 0.42, 51, 3) + 0.006 * fbm1(t * 1.45, 52, 2)) * (0.6 + 1.5 * smooth(4, 24, wind)) - rollRate * 0.09, -0.034, 0.034);

// one moment, as the ear needs it
function soundState(t, W, m, listener, room, under, flog, film) {
  let flogMax = 0;
  if (flog) for (const k in flog) flogMax = Math.max(flogMax, flog[k]);
  const inHull = room > 0;
  const gulls = film ? ((t > 26.2 && t < 35.0) ? 1 : (t < 7.6 ? 0.22 : 0)) : (W.wind < 18 && W.rain < 0.2 && env.nightF < 0.5 ? 0.3 : 0);
  return {
    t, listener, room, inHull, under: under === 1 ? 1 : 0, flog: flogMax, gulls,
    wind: W.wind, rain: W.rain, foam: W.foam, vis: W.vis, speed: m.speed, roll: m.roll, rollRate: m.rollRate, pitch: m.pitch, pitchRate: m.pitchRate,
    bowVel: m.bowVel, sternVel: m.sternVel, portWash: m.portWash, stbdWash: m.stbdWash, helm: helmAngle(t, W.wind, m.rollRate), storm: smooth(14, 24, W.wind),
  };
}
const relTo = (L, p) => p.clone().sub(L.pos).applyQuaternion(L.q.clone().invert());
const att = (d, ref) => ref / (ref + Math.max(0, d - ref));

// gains, filter settings and source bearings for the continuous layers
function soundParams(S) {
  const t = S.t, L = S.listener, U10 = S.wind;
  const dist = p => L.pos.distanceTo(p);
  const gust = 0.72 + 0.28 * fbm1(t * 0.31, 401, 3) + 0.14 * fbm1(t * 1.1, 402, 2) * S.storm;
  const sea = clamp(0.14 + U10 / 30, 0, 1);
  const alt = clamp((L.pos.y - 3) / 30, 0, 1);                  // the sea recedes as one climbs
  const near = 1 - 0.55 * alt;
  const shipD = Math.max(0, Math.hypot(Math.max(0, Math.abs(L.pos.x) - 30), L.pos.z, L.pos.y * 0.7) - 8);
  const shipNear = att(shipD + 6, 12);
  const swellL = 0.7 + 0.3 * fbm1(t * 0.55, 403, 2) + clamp(S.portWash * 0.25, -0.25, 0.4);
  const swellR = 0.7 + 0.3 * fbm1(t * 0.49, 404, 2) + clamp(S.stbdWash * 0.25, -0.25, 0.4);
  const sp = clamp(S.speed / 6, 0, 1.2);
  const roomA = ROOM_AUDIO[S.room] || ROOM_AUDIO[0];
  const P = {
    gWashL: (0.10 + 0.30 * sea) * swellL * near, gWashR: (0.10 + 0.30 * sea) * swellR * near, fWash: 380 + 520 * sea + 90 * fbm1(t * 0.4, 405, 2),
    gLow: (0.08 + 0.52 * sea * sea) * near, gHiss: (0.008 + 0.10 * S.foam) * near * (0.75 + 0.25 * gust),
    gBow: 0.52 * sp * sp * (0.55 + clamp(Math.abs(S.bowVel) * 0.6, 0, 1.0)) * att(dist(SP_POS.bow), 9), fBow: 1250 + 900 * sp + 500 * clamp(-S.bowVel, 0, 1),
    gWake: 0.26 * sp * att(dist(SP_POS.wake), 9),
    gWind: Math.pow(clamp(U10 / 25, 0.02, 1.2), 1.5) * 0.62 * gust + 0.018 + 0.05 * alt, fWind: 240 + 21 * U10 * gust + 130 * alt,
    gWindLow: Math.pow(clamp(U10 / 25, 0, 1.2), 2.0) * 0.85 * gust,
    gRainA: S.rain * 0.18, gRainB: S.rain * 0.55 * (S.inHull ? 0.5 : 1), gRainC: S.rain * 0.6 * att(dist(SP_POS.canvas), 12), gRainSea: S.rain * 0.12 * near,
    gBilge: (S.room === ROOM.HOLD ? 1.0 : S.inHull ? 0.14 : 0.0) * (0.10 + clamp(Math.abs(S.rollRate) * 7, 0, 0.9)), fBilge: 260 + 900 * clamp(Math.abs(S.rollRate) * 4, 0, 1),
    gStove: (S.room === ROOM.GALLEY ? 0.34 : 0.04 * att(dist(SP_POS.stove), 2)), gKettle: S.room === ROOM.GALLEY ? 0.016 + 0.006 * fbm1(t * 2.0, 406, 2) : 0,
    gUnder: S.under * 0.75, gHull: S.inHull ? (0.05 + 0.22 * sp + 0.2 * S.storm) * (S.room === ROOM.HOLD || S.room === ROOM.FOCSLE ? 1.3 : 0.8) : 0,
    extCut: S.under ? 330 : roomA[0], extGain: S.under ? 0.42 : roomA[1],
    scoreGain: 0.30 + 0.16 * S.storm - (S.inHull ? 0.04 : 0),
  };
  for (const k in REVERBS) P['rv_' + k] = (S.under ? 'open' : roomA[2]) === k ? REVERBS[k][3] : 0;
  // Aeolian tones: the pitch of each singing line rises with the wind
  const whistleSrc = [SP_POS.mainRig, SP_POS.foreRig, SP_POS.mizzenRig];
  const base = [410, 640, 935];
  for (let i = 0; i < 3; i++) {
    const g = clamp(0.5 + 0.9 * fbm1(t * (0.43 + 0.11 * i), 410 + i, 3), 0, 1.4);
    P['gWh' + i] = Math.pow(smooth(8.5, 24, U10), 1.4) * 0.5 * g * att(dist(whistleSrc[i]), 16) * [1, 0.7, 0.45][i];
    P['fWh' + i] = base[i] * (0.55 + U10 / 42) * (1 + 0.07 * fbm1(t * 0.8, 420 + i, 3));
  }
  const place = (name, p, spread) => { const r = relTo(L, p); const n = r.length(); if (n > 1e-3) r.multiplyScalar(1 / n); r.multiplyScalar(spread || 1); P[name + 'x'] = r.x; P[name + 'y'] = r.y; P[name + 'z'] = r.z - (n < 0.5 ? 0.5 : 0); };
  place('pBow', SP_POS.bow); place('pWake', SP_POS.wake); place('pWh0', SP_POS.mainRig); place('pWh1', SP_POS.foreRig); place('pWh2', SP_POS.mizzenRig);
  place('pCanvas', SP_POS.canvas); place('pBilge', SP_POS.bilge); place('pStove', SP_POS.stove);
  P.shipNear = shipNear;
  return P;
}

// things that happen of their own accord, worked out from the ship's motion
class AmbientEvents {
  constructor(seed) { this.r = mulberry32(seed); this.prev = null; this.next = {}; this.lastExt = 0; this.pext = 0; }
  poisson(key, t, rate) {
    if (rate <= 0) { delete this.next[key]; return false; }
    if (this.next[key] === undefined) this.next[key] = t + -Math.log(1 - this.r() * 0.97) / rate;
    if (t < this.next[key]) return false;
    this.next[key] = t + Math.max(0.08, -Math.log(1 - this.r() * 0.97) / rate);
    return true;
  }
  step(S) {
    const out = [], r = this.r, t = S.t, P = this.prev;
    const seed = () => Math.floor(r() * 1e6);
    const around = (spreadX, y, spreadZ) => V3((r() - 0.5) * spreadX, y + r() * 3, (r() - 0.5) * spreadZ);
    const nearby = () => S.inHull ? S.listener.pos.clone().add(V3((r() - 0.5) * 6, (r() - 0.4) * 2, (r() - 0.5) * 5)) : around(36, 3, 6);
    const bus = S.inHull ? 'int' : 'ext';
    const windy = smooth(5, 22, S.wind);
    if (P) {
      // the end of each roll: the hull takes up the other way and everything aboard complains
      if (Math.sign(S.rollRate) !== Math.sign(P.rollRate)) {
        const swing = Math.abs(S.roll - this.lastExt); this.lastExt = S.roll;
        if (swing > 0.012) {
          out.push({ type: 'creak', at: t, gain: clamp(0.16 + swing * 3.2 + windy * 0.25, 0, 0.85) * (S.inHull ? 1.15 : 0.65), pos: nearby(), bus, seed: seed() });
          if (r() < 0.7) out.push({ type: 'rope', at: t + 0.1 + r() * 0.3, gain: 0.14 + windy * 0.3, pos: around(30, 8, 8), bus: 'ext', seed: seed() });
          if (S.inHull) out.push({ type: 'tick', at: t + 0.05, gain: 0.35, pos: S.listener.pos.clone().add(V3((r() - 0.5) * 3, 0.6, (r() - 0.5) * 3)), bus: 'int', seed: seed() });
        }
      }
      if (Math.sign(S.pitchRate) !== Math.sign(P.pitchRate) && Math.abs(S.pitch - this.pext) > 0.012) { this.pext = S.pitch; out.push({ type: 'creak', at: t + 0.06, gain: 0.2 + windy * 0.35, pos: nearby(), bus, seed: seed() }); }
      const hv = S.helm - P.helm, pv = this.helmV || 0;
      if (Math.sign(hv) !== Math.sign(pv) && Math.abs(hv) > 0.00004 && t - (this.lastChain || -9) > 0.7) { this.lastChain = t; out.push({ type: 'chain', at: t, gain: 0.3 + windy * 0.3, pos: SP_POS.wheel, bus: S.room === ROOM.CABIN || S.room === ROOM.SALOON ? 'int' : 'ext', seed: seed() }); }
      this.helmV = hv;
      if (P.under !== S.under) out.push({ type: 'plunge', at: t, gain: 0.75, pos: null, bus: 'dry', seed: seed() });
    }
    if (this.poisson('creak', t, (S.inHull ? 0.75 : 0.25) + 1.0 * windy)) out.push({ type: 'creak', at: t, gain: (0.08 + 0.3 * windy) * (0.5 + r()), pos: nearby(), bus, seed: seed() });
    if (this.poisson('block', t, 0.10 + 0.55 * windy)) out.push({ type: 'block', at: t, gain: 0.12 + 0.28 * windy, pos: around(44, 10, 9), bus: 'ext', seed: seed() });
    if (this.poisson('crest', t, 0.06 + 1.1 * S.foam)) { const a = r() * TAU, d = 9 + r() * 34; out.push({ type: 'crest', at: t, gain: (0.12 + 0.5 * S.foam) * att(d, 10) * 1.6, pos: V3(Math.cos(a) * d * 1.6, 0.2, Math.sin(a) * d), bus: 'ext', seed: seed() }); }
    if (S.flog > 0.14 && this.poisson('flog', t, 2.5 + 7.5 * S.flog)) out.push({ type: 'flog', at: t, gain: 0.22 + 0.55 * S.flog * r(), pos: around(32, 10, 7), bus: 'ext', seed: seed() });
    if ((S.room === ROOM.FOCSLE || S.room === ROOM.HOLD || S.room === ROOM.SALOON) && this.poisson('drip', t, S.room === ROOM.SALOON ? 0.2 : 0.95)) out.push({ type: 'drip', at: t, gain: 0.22 + r() * 0.2, pos: S.listener.pos.clone().add(V3((r() - 0.5) * 7, -1.2, (r() - 0.5) * 4)), bus: 'int', seed: seed() });
    if (S.gulls > 0 && this.poisson('gull', t, 1.1 * S.gulls)) out.push({ type: 'gull', at: t, gain: (0.10 + r() * 0.22) * (S.gulls > 0.5 ? 1 : 0.55), pos: V3(-10 + r() * 50, 14 + r() * 16, -18 - r() * 40), bus: 'ext', seed: seed() });
    this.prev = S;
    return out;
  }
}

// events the film scripts, all derived from the same data as the picture
function filmFixedEvents(dir) {
  const ev = dir.events, out = [];
  for (const s of ev.slams) if (s.t >= 0 && s.t < 60) out.push({ type: 'slam', at: s.t, strength: s.strength });
  for (const g of ev.green) if (g.t >= 0 && g.t < 60) out.push({ type: 'green', at: g.t, strength: g.strength });
  for (const s of ev.slaps) if (s.t >= 0 && s.t < 60) out.push({ type: 'slap', at: s.t, strength: s.strength });
  for (const b of ev.bell) out.push({ type: 'bell', at: b.t, kind: b.kind });
  for (const s of ev.strikes) { const at = s.t + s.dist / 343; if (at < 59.5) { const m = dir.track.sample(at); out.push({ type: 'thunder', at, dist: s.dist, az: s.az, seed: s.seed, yaw: m.yaw }); } }
  // dolphins breathe as each one leaves the water (same cycle as the animation)
  for (let i = 0; i < 4; i++) {
    const per = 2.05 + i * 0.23, off = i * 0.71 + 0.35, base = [[34.5, 8.6], [31.0, 11.4], [37.5, 5.9], [25.5, 12.8]][i];
    for (let k = Math.ceil((8 + off) / per); ; k++) { const at = (k + 0.02) * per - off; if (at > 13.8) break; out.push({ type: 'blow', at, gain: 0.5, pos: V3(base[0], 0.8, base[1]), bus: 'ext', seed: 900 + i * 31 + k }); }
  }
  out.sort((a, b) => a.at - b.at);
  return out;
}

// [start, voice, midi, length, level]
const FILM_SCORE = (() => {
  const out = [];
  const chord = (t, dur, bass, pads, g = 1) => { out.push([t, 'bass', bass, dur, 0.55 * g]); for (const m of pads) out.push([t + 0.12 * (m % 3), 'pad', m, dur, 0.36 * g]); };
  chord(0.2, 6.2, 38, [57, 62, 65, 76], 0.85); out.push([3.4, 'high', 81, 3.2, 0.2]);
  chord(6.9, 5.4, 34, [58, 62, 65, 69]); chord(12.4, 5.2, 41, [57, 60, 65, 69]); out.push([14.4, 'high', 81, 3.0, 0.24]); out.push([15.8, 'high', 84, 2.2, 0.18]);
  chord(18.0, 3.6, 43, [55, 58, 62], 0.55); chord(21.8, 5.2, 36, [55, 60, 63], 0.5);
  chord(27.2, 7.0, 33, [52, 57, 62], 0.42); out.push([31.0, 'high', 76, 3.4, 0.12]);
  chord(35.0, 3.6, 38, [50, 57, 62, 65], 0.9); chord(38.8, 3.2, 34, [53, 58, 62, 70], 1.05); chord(42.2, 3.6, 31, [55, 58, 62, 67], 1.15); chord(46.0, 3.6, 33, [52, 57, 61, 64], 1.1);
  out.push([39.2, 'tremolo', 74, 3.0, 0.2]); out.push([42.4, 'tremolo', 74, 3.4, 0.28]); out.push([44.4, 'tremolo', 81, 3.0, 0.22]); out.push([46.1, 'tremolo', 76, 3.4, 0.22]);
  for (const [t, m, g] of [[35.05, 38, 0.5], [37.4, 38, 0.35], [38.85, 34, 0.6], [40.72, 34, 0.9], [42.25, 31, 0.7], [44.1, 31, 0.5], [45.15, 31, 0.95], [46.05, 33, 0.85], [47.9, 33, 0.45]]) out.push([t, 'drum', m, 2.4, g]);
  chord(50.0, 5.6, 38, [57, 62, 66, 69], 0.75); out.push([51.6, 'high', 78, 3.6, 0.2]);
  chord(55.4, 2.6, 38, [54, 61, 64, 69], 0.8); out.push([56.2, 'high', 81, 1.6, 0.18]); out.push([57.4, 'high', 85, 0.6, 0.12]);
  return out;
})();
const LIVE_CHORDS = {
  fair: [[38, [57, 62, 65, 76]], [34, [58, 62, 65, 69]], [41, [57, 60, 65, 69]], [36, [55, 60, 64, 67]]],
  fog: [[33, [52, 57, 62]], [33, [52, 57, 60]], [29, [53, 57, 60]]],
  storm: [[38, [50, 57, 62, 65]], [34, [53, 58, 62, 70]], [31, [55, 58, 62, 67]], [33, [52, 57, 61, 64]]],
  clear: [[38, [57, 62, 66, 69]], [31, [55, 59, 62, 67]], [38, [54, 61, 64, 69]], [35, [54, 59, 62, 66]]],
};

class SoundEngine {
  constructor(ctx, opts = {}) {
    this.ctx = ctx; this.only = opts.only || null;
    // offline, every mixing point is built as a tree of two-input adders (see finalizeMix)
    this.links = opts.live ? null : new Map();
    this.cache = new Map();
    this.params = {};
    const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.master = gain(opts.live ? 0.9 : 0.42);
    // a soft knee with no look-ahead, so nothing is delayed
    const shaper = ctx.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1; curve[i] = Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((Math.abs(x) - 0.7) / 0.28)); }
    shaper.curve = curve;
    this.master.connect(shaper); shaper.connect(ctx.destination);
    this.out = shaper;
    this.userGain = this.master;
    // buses
    this.ext = gain(1); this.extLP = ctx.createBiquadFilter(); this.extLP.type = 'lowpass'; this.extLP.frequency.value = 19000; this.extLP.Q.value = 0.5; this.extGain = gain(1);
    this.ext.connect(this.extLP); this.extLP.connect(this.extGain); this.link(this.extGain, this.master);
    this.int = gain(1); this.link(this.int, this.master);
    this.dry = gain(1); this.link(this.dry, this.master);
    this.score = gain(0.3); this.link(this.score, this.master);
    this.musicSwitch = gain(1); this.link(this.musicSwitch, this.score);
    this.params.extCut = this.extLP.frequency; this.params.extGain = this.extGain.gain; this.params.scoreGain = this.score.gain;
    const send = gain(1);
    this.link(this.extGain, send); this.link(this.int, send);
    let k = 0;
    for (const name in REVERBS) {
      const [rt, bright, early] = REVERBS[name];
      const conv = ctx.createConvolver(); conv.normalize = false;
      const ir = impulseData(71 + k++, rt, bright, early), b = ctx.createBuffer(2, ir[0].length, SR);
      b.copyToChannel(ir[0], 0); b.copyToChannel(ir[1], 1); conv.buffer = b;
      const g = gain(0); send.connect(conv); conv.connect(g); this.link(g, this.master);
      this.params['rv_' + name] = g.gain;
    }
    // the score has its own long soft hall
    const hall = ctx.createConvolver(); hall.normalize = false;
    const ir = impulseData(97, 2.6, 2600, [[31, 0.1]]), hb = ctx.createBuffer(2, ir[0].length, SR);
    hb.copyToChannel(ir[0], 0); hb.copyToChannel(ir[1], 1); hall.buffer = hb;
    const hg = gain(0.34); this.musicSwitch.connect(hall); hall.connect(hg); this.link(hg, this.score);
    if (!this.only) this.buildLayers();
  }
  link(src, target) {
    if (!this.links) { src.connect(target); return; }
    let list = this.links.get(target);
    if (!list) this.links.set(target, list = []);
    list.push(src);
  }
  // The browser sums a node's inputs in no fixed order, and float addition of three or more
  // terms depends on order. With never more than two inputs the mix is bit-exact every time.
  finalizeMix() {
    if (!this.links) return;
    for (const [target, list] of this.links) {
      let layer = list;
      while (layer.length > 2) {
        const next = [];
        for (let i = 0; i < layer.length; i += 2) {
          if (i + 1 === layer.length) { next.push(layer[i]); break; }
          const g = this.ctx.createGain(); layer[i].connect(g); layer[i + 1].connect(g); next.push(g);
        }
        layer = next;
      }
      for (const n of layer) n.connect(target);
    }
    this.links = null;
  }
  audioBuffer(data) { const b = this.ctx.createBuffer(1, data.length, SR); b.copyToChannel(data, 0); return b; }
  loop(data, offset) { const s = this.ctx.createBufferSource(); s.buffer = this.audioBuffer(data); s.loop = true; s.start(0, offset % (data.length / SR)); return s; }
  panner(prefix) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.rolloffFactor = 0; p.refDistance = 1;
    p.positionX.value = 0; p.positionY.value = 0; p.positionZ.value = -1;
    if (prefix) { this.params[prefix + 'x'] = p.positionX; this.params[prefix + 'y'] = p.positionY; this.params[prefix + 'z'] = p.positionZ; }
    return p;
  }
  buildLayers() {
    const ctx = this.ctx;
    const white = noiseData(7.3, 11, 'white'), white2 = noiseData(9.1, 12, 'white'), pink = noiseData(11.9, 13, 'pink'), pink2 = noiseData(8.7, 14, 'pink'), brown = noiseData(13.1, 15, 'brown');
    const patter = crackleData(6.7, 21, 1400, 0.0016), drum = crackleData(5.9, 22, 520, 0.0042), fire = crackleData(7.9, 23, 38, 0.003);
    const layer = (data, offset, filters, gName, bus, place, pre = 1) => {
      let node = this.loop(data, offset);
      for (const [type, f, q, fName] of filters) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; node.connect(b); node = b; if (fName) this.params[fName] = b.frequency; }
      const g = ctx.createGain(); g.gain.value = 0; node.connect(g); this.params[gName] = g.gain;
      let tail = g;
      if (pre !== 1) { const k = ctx.createGain(); k.gain.value = pre; g.connect(k); tail = k; }
      if (typeof place === 'string') { const p = this.panner(place); tail.connect(p); this.link(p, bus); }
      else if (typeof place === 'number') { const p = ctx.createStereoPanner(); p.pan.value = place; tail.connect(p); this.link(p, bus); }
      else this.link(tail, bus);
    };
    layer(pink, 0.0, [['bandpass', 420, 0.45, 'fWash']], 'gWashL', this.ext, -0.7, 1.5);
    layer(pink2, 3.1, [['bandpass', 470, 0.45]], 'gWashR', this.ext, 0.7, 1.5);
    layer(brown, 1.0, [['lowpass', 170, 0.6]], 'gLow', this.ext, null, 1.1);
    layer(white, 0.5, [['highpass', 3100, 0.5], ['lowpass', 9000, 0.5]], 'gHiss', this.ext, null, 0.8);
    layer(white2, 2.0, [['bandpass', 1700, 0.55, 'fBow']], 'gBow', this.ext, 'pBow', 1.6);
    layer(pink2, 5.0, [['bandpass', 820, 0.6]], 'gWake', this.ext, 'pWake', 1.4);
    layer(pink, 6.2, [['bandpass', 420, 0.75, 'fWind']], 'gWind', this.ext, null, 1.6);
    layer(brown, 7.4, [['lowpass', 95, 0.7]], 'gWindLow', this.ext, null, 1.2);
    for (let i = 0; i < 3; i++) layer(white, 1.7 * i + 0.3, [['bandpass', 500 + 250 * i, 34, 'fWh' + i]], 'gWh' + i, this.ext, 'pWh' + i, 2.6);
    layer(white2, 4.4, [['highpass', 2300, 0.5], ['lowpass', 10500, 0.5]], 'gRainA', this.dry, null, 0.8);
    layer(patter, 0.9, [['bandpass', 2900, 0.65]], 'gRainB', this.dry, null, 1.1);
    layer(drum, 2.2, [['bandpass', 760, 1.3]], 'gRainC', this.ext, 'pCanvas', 2.2);
    layer(white, 3.6, [['bandpass', 5400, 0.45]], 'gRainSea', this.ext, null, 1.0);
    layer(brown, 9.0, [['bandpass', 340, 1.2, 'fBilge']], 'gBilge', this.int, 'pBilge', 3.0);
    layer(fire, 0.2, [['highpass', 1100, 0.6]], 'gStove', this.int, 'pStove', 1.3);
    layer(white2, 6.1, [['bandpass', 4300, 9]], 'gKettle', this.int, 'pStove', 1.4);
    layer(brown, 3.3, [['lowpass', 230, 0.8]], 'gUnder', this.dry, null, 2.2);
    layer(pink2, 1.9, [['lowpass', 620, 0.6]], 'gHull', this.int, null, 1.0);
  }
  buffer(key, make) { let b = this.cache.get(key); if (!b) { b = this.audioBuffer(make()); this.cache.set(key, b); } return b; }
  // start a one-shot at context time `when`; `listener` places it in space
  shot(b, when, gain, bus, pos, listener, rate = 1) {
    if (when < 0) return;
    const ctx = this.ctx, s = ctx.createBufferSource();
    s.buffer = b; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain; s.connect(g);
    const target = bus === 'int' ? this.int : bus === 'dry' ? this.dry : bus === 'score' ? this.musicSwitch : this.ext;
    if (pos && listener) {
      const p = this.panner(), r = relTo(listener, pos), n = r.length();
      if (n > 1e-3) r.multiplyScalar(1 / n); else r.set(0, 0, -1);
      p.positionX.value = r.x; p.positionY.value = r.y; p.positionZ.value = r.z;
      g.gain.value = gain * att(n, bus === 'int' ? 3 : 13);
      g.connect(p); this.link(p, target);
    } else this.link(g, target);
    s.start(when);
  }
  play(ev, when, listener) {
    if (this.only && ev.type !== this.only && !(this.only === 'slam' && ev.type === 'green')) return;
    const v = (n, s) => Math.abs(s | 0) % n;
    const rr = mulberry32((ev.seed || 1) * 131 + 7), rate = 0.9 + rr() * 0.22;
    switch (ev.type) {
      case 'slam': { const k = v(4, Math.floor(ev.at * 10)); this.shot(this.buffer('boom' + k, () => SYNTH.boom(500 + k)), when, 0.35 + 0.75 * ev.strength, 'dry', SP_POS.bow, listener, 0.94 + 0.12 * ((k % 3) / 3)); break; }
      case 'green': { const k = v(2, Math.floor(ev.at)); this.shot(this.buffer('green' + k, () => SYNTH.green(600 + k)), when, 0.55 + 0.5 * ev.strength, 'ext', V3(24, 4, 0), listener); this.shot(this.buffer('boom1', () => SYNTH.boom(501)), when, 0.55 * ev.strength, 'dry', SP_POS.bow, listener, 0.82); break; }
      case 'slap': { const k = v(4, Math.floor(ev.at * 10)); this.shot(this.buffer('slap' + k, () => SYNTH.slap(700 + k)), when, 0.2 + 0.5 * ev.strength, 'ext', SP_POS.wake, listener); break; }
      case 'bell': { const fog = ev.kind === 'fog'; this.shot(this.buffer('bell' + (fog ? 'f' : 'w'), () => SYNTH.bell(808, fog)), when, 0.62, 'ext', bellPos(), listener ? { pos: listener.pos, q: listener.q } : null); this.shot(this.buffer('bell' + (fog ? 'f' : 'w'), () => SYNTH.bell(808, fog)), when, 0.16, 'dry', null, null); break; }
      case 'thunder': {
        const a = ev.az * DEG + (ev.yaw || 0);
        const p = listener ? listener.pos.clone().add(V3(Math.cos(a) * 11, 6, Math.sin(a) * 11)) : null;
        this.shot(this.buffer(`thunder${ev.seed}:${Math.round(ev.dist)}`, () => SYNTH.thunder(ev.seed, ev.dist)), when, 1.25, 'ext', p, listener);
        break;
      }
      case 'note': this.shot(this.buffer(`n${ev.voice}:${ev.midi}:${ev.dur}`, () => synthNote(ev.voice, ev.midi, ev.dur, 5)), when, ev.gain, 'score', null, null); break;
      default: {
        const n = { creak: 12, rope: 6, block: 8, flog: 6, chain: 4, tick: 5, drip: 5, gull: 8, blow: 4, crest: 5, plunge: 2 }[ev.type];
        if (!n) return;
        const k = v(n, ev.seed);
        this.shot(this.buffer(ev.type + k, () => SYNTH[ev.type](1000 + k * 17 + ev.type.length)), when, ev.gain, ev.bus, ev.pos, listener, ev.type === 'blow' ? 1 : rate);
      }
    }
  }
}

class SoundSystem {
  constructor(director) {
    this.director = director;
    this.running = false; this.muted = false; this.volume = 0.85; this.music = true;
    this.pending = [];
    this.lastApply = 0;
  }
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC({ sampleRate: SR, latencyHint: 'interactive' });
    this.engine = new SoundEngine(this.ctx, { live: true });
    this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 2048;
    this.engine.out.connect(this.analyser);
    this.engine.userGain.gain.value = this.volume;
    this.ambient = new AmbientEvents(4321);
    this.chordIdx = 0; this.nextChord = 0;
    this.running = true;
    this.ctx.resume();
  }
  setVolume(v) { this.volume = v; if (this.engine) this.engine.userGain.gain.value = this.muted ? 0 : v; }
  setMuted(m) { this.muted = m; this.setVolume(this.volume); }
  setMusic(on) { this.music = on; if (this.engine) this.engine.musicSwitch.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.2); }
  level() {
    if (!this.analyser) return 0;
    const d = new Float32Array(this.analyser.fftSize); this.analyser.getFloatTimeDomainData(d);
    let e = 0; for (const v of d) e += v * v;
    return Math.sqrt(e / d.length);
  }
  // an event given in simulation time is queued until the engine knows where the listener is
  trigger(ev, simNow) { if (this.running) this.pending.push({ ev, delay: Math.max(0, ev.at - simNow) }); }
  filmStart() { if (!this.running) return; this.filmQueue = filmFixedEvents(this.director).slice(); this.scoreQueue = FILM_SCORE.slice().sort((a, b) => a[0] - b[0]); this.ambient = new AmbientEvents(1860); }
  filmStop() { this.filmQueue = null; this.scoreQueue = null; this.ambient = new AmbientEvents(4321); this.nextChord = 0; }
  frame(S, simT, film) {
    const ctx = this.ctx, now = ctx.currentTime, e = this.engine;
    if (ctx.state !== 'running') return;
    if (now - this.lastApply > 0.025) {
      this.lastApply = now;
      const P = soundParams(S);
      for (const k in e.params) if (P[k] !== undefined && isFinite(P[k])) e.params[k].setTargetAtTime(P[k], now, 0.07);
    }
    for (const q of this.pending) e.play(q.ev, now + 0.04 + q.delay, S.listener);
    this.pending.length = 0;
    for (const ev of this.ambient.step(S)) e.play(ev, now + 0.03 + Math.max(0, ev.at - S.t), S.listener);
    if (film && this.filmQueue) {
      while (this.filmQueue.length && this.filmQueue[0].at <= simT + 0.12) { const ev = this.filmQueue.shift(); if (ev.at > simT - 0.1) e.play(ev, now + Math.max(0, ev.at - simT) + 0.01, S.listener); }
      while (this.scoreQueue.length && this.scoreQueue[0][0] <= simT + 0.4) { const [at, voice, midi, dur, gain] = this.scoreQueue.shift(); e.play({ type: 'note', voice, midi, dur, gain }, now + Math.max(0, at - simT) + 0.02, null); }
    } else if (!film && this.music && now >= this.nextChord) {
      const mood = S.storm > 0.45 ? 'storm' : S.vis < 900 ? 'fog' : env.nightF > 0.6 ? 'clear' : 'fair';
      const seq = LIVE_CHORDS[mood], [bass, pads] = seq[this.chordIdx++ % seq.length];
      const level = mood === 'storm' ? 1.05 : mood === 'fog' ? 0.45 : 0.7;
      e.play({ type: 'note', voice: 'bass', midi: bass, dur: 6.5, gain: 0.5 * level }, now + 0.05, null);
      for (const m of pads) e.play({ type: 'note', voice: 'pad', midi: m, dur: 6.5, gain: 0.3 * level }, now + 0.1 + 0.1 * (m % 3), null);
      if (mood === 'storm') { e.play({ type: 'note', voice: 'drum', midi: bass, dur: 2.4, gain: 0.55 }, now + 0.1, null); e.play({ type: 'note', voice: 'tremolo', midi: pads[2] + 12, dur: 4.5, gain: 0.16 }, now + 1.6, null); }
      this.nextChord = now + 7.6;
    }
  }
}

// ---- the film's soundtrack, rendered offline and identical on every call ------
function filmListener(dir, t) {
  const m = dir.track.sample(t), M = shipMatrix(m, new THREE.Matrix4()), c = filmCamera(t, t);
  const toRender = p => c.frame === 'ship' ? p.clone().applyMatrix4(M) : p.clone().applyAxisAngle(V3(0, 1, 0), -m.yaw);
  const pos = toRender(c.pos), tgt = toRender(c.target);
  const rot = new THREE.Matrix4().lookAt(pos, tgt, V3(0, 1, 0));
  const q = new THREE.Quaternion().setFromRotationMatrix(rot);
  const qs = new THREE.Quaternion().setFromRotationMatrix(M).invert();
  const ps = pos.clone().applyMatrix4(M.clone().invert());
  return { listener: { pos: ps, q: qs.multiply(q) }, room: roomAt(ps), motion: m, world: pos };
}
function filmSoundState(dir, t) {
  const W = filmWeather(t), f = filmListener(dir, t);
  let under = 0;
  if (f.room === 0 && !insideHull(f.listener.pos) && f.world.y < 1.5) {
    dir.app.waves.setWeather(W);
    under = f.world.y < dir.app.waves.height(f.motion.x + f.world.x, f.motion.z + f.world.z, t, FILM_FOCUS, 2) - 0.05 ? 1 : 0;
  }
  return soundState(t, W, f.motion, f.listener, f.room, under, filmFlog(t), true);
}

async function renderFilmAudio(dir, opts = {}) {
  const seconds = FILM_LEN, n = seconds * SR;
  const ctx = new OfflineAudioContext(2, n, SR);
  const engine = new SoundEngine(ctx, { only: opts.only });
  const rate = 50, steps = seconds * rate + 1;
  const ambient = new AmbientEvents(1860);
  const curves = {};
  for (let i = 0; i < steps; i++) {
    const t = i / rate;
    const S = filmSoundState(dir, Math.min(t, 59.999));
    S.t = t;
    if (!opts.only) {
      const P = soundParams(S);
      for (const k in engine.params) if (P[k] !== undefined) (curves[k] || (curves[k] = new Float32Array(steps)))[i] = isFinite(P[k]) ? P[k] : 0;
      for (const ev of ambient.step(S)) if (ev.at < 59.9) engine.play(ev, ev.at, S.listener);
    }
  }
  if (!opts.only) for (const k in curves) engine.params[k].setValueCurveAtTime(curves[k], 0, seconds);
  else { engine.extGain.gain.value = 1; engine.score.gain.value = 0.35; }
  for (const ev of filmFixedEvents(dir)) engine.play(ev, ev.at, filmListener(dir, ev.at).listener);
  if (!opts.only && opts.music !== false) for (const [at, voice, midi, dur, gain] of FILM_SCORE) engine.play({ type: 'note', voice, midi, dur, gain }, at, null);
  engine.finalizeMix();
  const out = await ctx.startRendering();
  const L = out.getChannelData(0).slice(), R = out.getChannelData(1).slice();
  // a breath of fade at each end
  for (let i = 0; i < 480; i++) { const g = i / 480; L[i] *= g; R[i] *= g; }
  const tail = Math.floor(0.35 * SR);
  for (let i = 0; i < tail; i++) { const g = smooth(0, 1, i / tail); L[n - 1 - i] *= g; R[n - 1 - i] *= g; }
  let info = { raw: integratedLoudness(L, R) };
  if (!opts.only) {
    // bring the mix to broadcast level: gain, limit, and trim once more
    const ceiling = Math.pow(10, -2.0 / 20);
    for (let pass = 0; pass < 3; pass++) {
      const I = integratedLoudness(L, R), g = Math.pow(10, (-16.0 - I) / 20);
      if (Math.abs(I + 16) < 0.15) break;
      for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }
      limit(L, R, ceiling);
    }
    info.integrated = integratedLoudness(L, R);
  }
  const pcm = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { pcm[2 * i] = L[i]; pcm[2 * i + 1] = R[i]; }
  return Object.assign({ sampleRate: SR, channels: 2, frames: n, pcm }, info);
}
window.renderAudio = (opts) => renderFilmAudio(APP.director, opts || {});
window.__filmSoundEvents = () => filmFixedEvents(APP.director).map(e => ({ type: e.type, at: e.at, dist: e.dist, kind: e.kind, strength: e.strength }));
