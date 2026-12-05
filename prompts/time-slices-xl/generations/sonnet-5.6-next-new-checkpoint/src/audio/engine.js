// ───────────────────────────────────────────────────────────────────────────
// The soundtrack engine. One Web Audio graph of looping voices and single
// events, used two ways:
//   renderSoundtrack()  the 100 s film mix, in OfflineAudioContexts, with every
//                       level and pan taken from the flight timeline
//   LiveSound           the explorable page, following the visitor's camera
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { DURATION } from '../config.js';
import { SR, sec, rng, zeros, filt, brown, pink, loopify, gainBy, wander, struck, burst, level, scatter, adderChain } from './dsp.js';
import { buildBed } from './beds.js';
import { buildLoop, buildShot } from './voices.js';
import { scheduleScore, padChord, bell, CHORDS, ERA_CHORD } from './score.js';
import { BEDS, sourceTable, eventList, poseOf, bedWeights, bedGains, hear, windFor, rumbleFor, SWELL_LEAD } from './mix.js';
import { master, duckUnder, dbtp, integrated, wav24 } from './master.js';

const RATE = 50; // control points per second
const WIND_LEVEL = 0.95;
const SOURCE_LEVEL = 1.8; // what is on screen stands out of its age's bed
const RUMBLE_LEVEL = 0.95;
const SCORE_LEVEL = 0.62;

// ── buffers ───────────────────────────────────────────────────────────────
const cache = new Map();
function buffer(key, make) {
  let b = cache.get(key);
  if (!b) {
    const chs = make();
    b = new AudioBuffer({ length: chs[0].length, numberOfChannels: chs.length, sampleRate: SR });
    chs.forEach((c, i) => b.copyToChannel(c, i));
    cache.set(key, b);
  }
  return b;
}
const bedBuffer = (k) => buffer(`bed${k}`, () => buildBed(k));
const loopBuffer = (name) => buffer(`loop:${name}`, () => [buildLoop(name)]);
const shotBuffer = (name, arg) => buffer(`shot:${name}:${arg || 0}`, () => buildShot(name, arg));

// air tearing past, with a little buffeting
const windBuffer = () => buffer('wind', () => {
  const r = rng(81001), fade = sec(1), n = sec(11);
  return [0, 1].map(() => {
    const x = pink(n + fade, r);
    const a = wander(x.length, 3.5, r, 0.6, 1);
    gainBy(x, a);
    return level([loopify(x, fade)], 0.13)[0];
  });
});

// stone and earth: a low grinding with grit falling through it
const rumbleBuffer = () => buffer('rumble', () => {
  const r = rng(81002), fade = sec(1), n = sec(9);
  const out = [0, 1].map(() => {
    const x = brown(n + fade, r);
    filt(x, 'lp', 130, 0.9);
    filt(x, 'hp', 28, 0.7);
    const a = wander(x.length, 4, r, 0.35, 1);
    gainBy(x, a);
    return loopify(x, fade);
  });
  scatter(out, r, 150, () => burst(r, 0.05, 'bp', r.range(500, 2600), 1.6, 0.001, r.range(0.004, 0.016)), { g: [0.02, 0.2], even: false });
  scatter(out, r, 14, () => struck(r, r.range(90, 230), [[1, 0.8], [2.7, 0.3]], r.range(0.04, 0.11)), { g: [0.1, 0.32], even: false });
  return level(out, 0.12);
});

// a generated space: decaying noise, darker as it dies
const irBuffer = () => buffer('ir', () => {
  const r = rng(81003), n = sec(2.6);
  return [0, 1].map(() => {
    const x = zeros(n);
    let y = 0;
    for (let i = sec(0.018); i < n; i++) {
      const t = i / SR;
      const k = 0.85 * Math.exp(-t * 1.4) + 0.08;
      y += k * ((r() * 2 - 1) - y);
      x[i] = y * Math.exp(-t * 2.5);
    }
    return x;
  });
});

// ── the graph ─────────────────────────────────────────────────────────────
class Graph {
  // fixed: build the mixes as adder chains, for a repeatable offline render
  constructor(ctx, out, fixed = false) {
    this.ctx = ctx;
    this.verb = ctx.createConvolver();
    this.verb.buffer = irBuffer();
    const wet = ctx.createGain();
    wet.gain.value = 0.8;
    this.verb.connect(wet);
    this.dry = fixed ? adderChain(ctx, out) : (node) => node.connect(out);
    this.echo = fixed ? adderChain(ctx, this.verb) : (node) => node.connect(this.verb);
    this.dry(wet);
  }

  send(node, amount) {
    const g = this.gain(amount);
    node.connect(g);
    this.echo(g);
  }

  gain(value) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    return g;
  }

  source(buf, loop, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = loop;
    s.playbackRate.value = rate;
    return s;
  }

  bed(k, when = 0) {
    const src = this.source(bedBuffer(k), true);
    const g = this.gain(0);
    src.connect(g);
    this.dry(g);
    this.send(g, 0.1);
    src.start(when, (k * 2.31) % src.buffer.duration);
    return { src, g };
  }

  // a placed source: air absorption, level, side
  placed(s, when = 0) {
    const src = this.source(loopBuffer(s.loop), true, s.rate ?? 1);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    lp.frequency.value = 900;
    const g = this.gain(0);
    const p = this.ctx.createStereoPanner();
    src.connect(lp).connect(g).connect(p);
    this.dry(p);
    this.send(g, 0.13);
    src.start(when, (s.offset ?? 0) % src.buffer.duration);
    return { src, lp, g, p };
  }

  motion(when = 0) {
    const wind = this.source(windBuffer(), true);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 130;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.9;
    lp.frequency.value = 300;
    const wg = this.gain(0);
    wind.connect(hp).connect(lp).connect(wg);
    this.dry(wg);
    const rumble = this.source(rumbleBuffer(), true);
    const rg = this.gain(0);
    rumble.connect(rg);
    this.dry(rg);
    wind.start(when);
    rumble.start(when);
    return { wg, lp, rg };
  }

  shot(buf, when, gain, pan = 0, send = 0.25, offset = 0) {
    const src = this.source(buf, false);
    const g = this.gain(gain);
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(g).connect(p);
    this.dry(p);
    this.send(g, send);
    src.start(when, offset);
  }
}

// level and side of an event for the camera of the moment: it is always heard,
// louder when it is near and in view
function eventMix(ev, pose) {
  if (!ev.pos) return { gain: ev.gain, pan: 0 };
  const h = hear(pose, ev.pos, 90, 3000);
  return { gain: ev.gain * Math.min(1, 0.34 + 0.9 * h.gain), pan: h.pan };
}

// ── the film mix ──────────────────────────────────────────────────────────
// forward and backward one-pole: smooth, and without delay
function smoothCurve(x, tau) {
  const k = 1 - Math.exp(-1 / (tau * RATE));
  let y = x[0];
  for (let i = 0; i < x.length; i++) x[i] = y += (x[i] - y) * k;
  y = x[x.length - 1];
  for (let i = x.length - 1; i >= 0; i--) x[i] = y += (x[i] - y) * k;
  return x;
}

const poseAt = (flight, t, pose) => {
  const a = flight.at(t);
  return poseOf(a.position, a.target, a.fov, 16 / 9, pose);
};

export function computeTrack(world, flight) {
  const table = sourceTable(world);
  const n = DURATION * RATE + 1;
  const arr = () => new Float32Array(n);
  const beds = Array.from({ length: BEDS }, arr);
  const sources = table.map(() => ({ gain: arr(), pan: arr(), cut: arr() }));
  const windGain = arr(), windCut = arr(), rumble = arr();
  const pose = {}, w = new Float32Array(BEDS), bg = new Float32Array(BEDS), h = {};
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    poseAt(flight, t, pose);
    bedGains(bedWeights(pose, w), bg);
    for (let k = 0; k < BEDS; k++) beds[k][i] = bg[k];
    table.forEach((s, k) => {
      hear(pose, s.pos(t, pose.pos), s.ref, s.max, h);
      const o = sources[k];
      o.gain[i] = h.gain * s.level * SOURCE_LEVEL * (s.gate ? s.gate(t) : 1);
      o.pan[i] = h.pan;
      o.cut[i] = h.cut;
    });
    const a = Math.max(0, t - 0.1), b = Math.min(DURATION, t + 0.1);
    const speed = flight.at(a).position.distanceTo(flight.at(b).position) / (b - a);
    const wind = windFor(speed);
    windGain[i] = wind.gain * WIND_LEVEL;
    windCut[i] = wind.cut;
    rumble[i] = rumbleFor(pose) * RUMBLE_LEVEL;
  }
  beds.forEach((b) => smoothCurve(b, 0.22));
  sources.forEach((s) => {
    smoothCurve(s.gain, 0.09);
    smoothCurve(s.pan, 0.09);
    smoothCurve(s.cut, 0.09);
  });
  smoothCurve(windGain, 0.16);
  smoothCurve(windCut, 0.16);
  smoothCurve(rumble, 0.18);
  return { table, beds, sources, windGain, windCut, rumble };
}

const channels = (ab) => [ab.getChannelData(0).slice(), ab.getChannelData(1).slice()];
const offline = () => new OfflineAudioContext(2, DURATION * SR, SR);
const curve = (param, values) => param.setValueCurveAtTime(values, 0, DURATION);
const most = (x) => x.reduce((m, v) => (v > m ? v : m), 0);

// layers: 'beds' | 'sources' | 'motion' | 'events'
async function renderScene(world, flight, track, layers) {
  const ctx = offline();
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const graph = new Graph(ctx, out, true);
  if (layers.has('beds'))
    track.beds.forEach((values, k) => {
      if (most(values) > 0.003) curve(graph.bed(k).g.gain, values);
    });
  if (layers.has('sources'))
    track.table.forEach((s, k) => {
      const o = track.sources[k];
      if (most(o.gain) < 0.004) return;
      const v = graph.placed(s);
      curve(v.g.gain, o.gain);
      curve(v.p.pan, o.pan);
      curve(v.lp.frequency, o.cut);
    });
  if (layers.has('motion')) {
    const m = graph.motion();
    curve(m.wg.gain, track.windGain);
    curve(m.lp.frequency, track.windCut);
    curve(m.rg.gain, track.rumble);
  }
  const pose = {};
  for (const ev of eventList(world)) {
    const layer = ev.shot === 'swell' || ev.shot === 'hook' ? 'motion' : 'events';
    if (!layers.has(layer)) continue;
    // the pose when the sound is heard (for a swell, when the year goes by)
    poseAt(flight, ev.shot === 'swell' ? ev.t + SWELL_LEAD : ev.t, pose);
    const m = eventMix(ev, pose);
    graph.shot(shotBuffer(ev.shot, ev.arg), ev.t, m.gain, m.pan, ev.send);
  }
  return channels(await ctx.startRendering());
}

async function renderScoreStem() {
  const ctx = offline();
  const bus = ctx.createGain();
  bus.gain.value = SCORE_LEVEL;
  const verb = ctx.createConvolver();
  verb.buffer = irBuffer();
  const wet = ctx.createGain();
  wet.gain.value = 0.7;
  bus.connect(ctx.destination);
  bus.connect(verb).connect(wet).connect(ctx.destination);
  scheduleScore(ctx, bus);
  return channels(await ctx.startRendering());
}

const add = (a, b) => a.map((c, i) => c.map((v, k) => v + b[i][k]));
const toBuffer = (chs) => {
  const ab = new AudioBuffer({ length: chs[0].length, numberOfChannels: 2, sampleRate: SR });
  chs.forEach((c, i) => ab.copyToChannel(c, i));
  return ab;
};
const ALL = ['beds', 'sources', 'motion', 'events'];

// The whole soundtrack as an AudioBuffer: 100 s, 48 kHz, stereo.
// opts.stem: 'scene', 'score', 'beds', 'sources', 'motion' or 'events' returns
// that layer alone, unmastered, for checking the balance.
export async function renderSoundtrack(world, flight, { stem = null, report = false } = {}) {
  const track = computeTrack(world, flight);
  // which source is how loud, and when (a check on the camera-driven mix)
  if (report)
    return track.table.map((s, k) => {
      const g = track.sources[k].gain;
      const at = g.reduce((best, v, i) => (v > g[best] ? i : best), 0);
      const buf = loopBuffer(s.loop).getChannelData(0);
      let e = 0;
      for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i];
      return { id: s.id, peakGain: +g[at].toFixed(3), at: +(at / RATE).toFixed(1), pan: +track.sources[k].pan[at].toFixed(2), db: +(20 * Math.log10(g[at] * Math.sqrt(e / buf.length) + 1e-9)).toFixed(1) };
    });
  if (stem === 'score') return toBuffer(await renderScoreStem());
  if (stem) return toBuffer(await renderScene(world, flight, track, new Set(stem === 'scene' ? ALL : [stem])));
  const scene = await renderScene(world, flight, track, new Set(ALL));
  const raw = await renderScoreStem();
  const ducked = duckUnder(raw, scene, 5);
  const done = master(add(scene, ducked.score));
  const ab = toBuffer(done.channels);
  ab.meta = {
    sampleRate: SR,
    duration: ab.duration,
    frames: ab.length,
    lufs: done.lufs,
    truePeak: done.truePeak,
    sceneLufs: integrated(scene),
    scoreLufs: integrated(ducked.score),
    scoreDuckedMost: 20 * Math.log10(Math.max(1e-6, Math.min(...ducked.gain))),
    sources: track.table.filter((s, k) => most(track.sources[k].gain) >= 0.004).length,
  };
  return ab;
}

export const toWav = (ab) => wav24([ab.getChannelData(0), ab.getChannelData(1)], ab.sampleRate);
export { dbtp, integrated };

// ── the live page ─────────────────────────────────────────────────────────
const breathe = () => new Promise((r) => setTimeout(r, 0));

export class LiveSound {
  constructor(world, flight) {
    this.world = world;
    this.flight = flight;
    this.ctx = null;
    this.muted = false;
    this.pose = {};
    this.beds = [];
    this.placedVoices = [];
    this.weights = new Float32Array(BEDS);
    this.gains = new Float32Array(BEDS);
    this.heard = {};
    this.acc = 0;
    this.last = null;
    this.speed = 0;
    this.tourAt = null;
    this.pad = null;
    this.era = 0;
    this.eraFor = 0;
    this.swellAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else this.ctx.resume();
    });
  }

  get started() {
    return !!this.ctx;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume();
      return;
    }
    const ctx = (this.ctx = new AudioContext({ sampleRate: SR }));
    ctx.resume();
    // a soft ceiling: untouched below 0.7 of full scale, never past 0.97.
    // (A compressor node would add make-up gain of its own.)
    const half = ctx.createGain();
    half.gain.value = 0.25;
    const ceiling = ctx.createWaveShaper();
    ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const v = (i / 2048 - 1) * 4;
      const a = Math.abs(v);
      return a <= 0.7 ? v : Math.sign(v) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
    });
    half.connect(ceiling).connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(half);
    this.out = ceiling;
    this.sceneBus = ctx.createGain();
    this.sceneBus.gain.value = 0.9;
    this.sceneBus.connect(this.master);
    this.scoreBus = ctx.createGain();
    this.scoreBus.gain.value = SCORE_LEVEL * 0.6;
    this.scoreBus.connect(this.master);
    this.load().catch((e) => console.warn('sound could not start', e));
  }

  // the open air and the score at once; the rest a buffer at a time
  async load() {
    const graph = (this.graph = new Graph(this.ctx, this.sceneBus));
    this.beds[0] = graph.bed(0, 0);
    this.beds[0].g.gain.setTargetAtTime(1, this.ctx.currentTime, 0.1);
    this.events = eventList(this.world);
    this.table = sourceTable(this.world);
    await breathe();
    this.moving = graph.motion();
    for (let k = 1; k < BEDS; k++) {
      await breathe();
      this.beds[k] = graph.bed(k, this.ctx.currentTime);
    }
    for (const s of this.table) {
      await breathe();
      this.placedVoices.push({ s, v: graph.placed(s, this.ctx.currentTime) });
    }
    for (const ev of this.events) {
      await breathe();
      shotBuffer(ev.shot, ev.arg);
    }
    this.loaded = true;
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.03);
    return this.muted;
  }

  // called every frame with the page's camera
  update(camera, controls, dt, clock) {
    if (!this.graph) return;
    this.acc += dt;
    if (this.acc < 0.045) return;
    const step = this.acc;
    this.acc = 0;
    const now = this.ctx.currentTime;
    const t = controls.time ?? clock;
    const fwd = camera.getWorldDirection(this.fwd || (this.fwd = new THREE.Vector3()));
    const aim = (this.aim || (this.aim = new THREE.Vector3())).copy(camera.position).add(fwd);
    const pose = poseOf(camera.position, aim, camera.fov, camera.aspect || controls.world.size.width / controls.world.size.height, this.pose);
    const moved = this.last ? this.last.distanceTo(camera.position) / step : 0;
    this.last = (this.last || new THREE.Vector3()).copy(camera.position);
    // a jump (era change on the timeline) is not speed
    this.speed += (Math.min(moved, 900) - this.speed) * Math.min(1, step * 5);
    const to = (param, v, tau = 0.12) => param.setTargetAtTime(v, now, tau);

    bedGains(bedWeights(pose, this.weights), this.gains);
    this.beds.forEach((b, k) => b && to(b.g.gain, this.gains[k], 0.35));
    for (const { s, v } of this.placedVoices) {
      const h = hear(pose, s.pos(t, pose.pos), s.ref, s.max, this.heard);
      const g = h.gain * s.level * SOURCE_LEVEL * (s.gate && controls.mode === 'tour' ? s.gate(t) : 1);
      to(v.g.gain, g);
      to(v.p.pan, h.pan);
      to(v.lp.frequency, h.cut);
    }
    if (this.moving) {
      const wind = windFor(this.speed);
      to(this.moving.wg.gain, wind.gain * WIND_LEVEL);
      to(this.moving.lp.frequency, wind.cut);
      to(this.moving.rg.gain, rumbleFor(pose) * RUMBLE_LEVEL);
    }
    if (controls.mode === 'tour') this.followTour(controls.tourTime, pose, now);
    else this.wander(pose, step, now);
  }

  // in the guided tour the film's own events and score play on time
  followTour(tt, pose, now) {
    if (this.tourAt === null || tt < this.tourAt) {
      this.fadePad(now);
      this.stopTour(now);
      this.tourBus = this.ctx.createGain();
      this.tourBus.connect(this.scoreBus);
      scheduleScore(this.ctx, this.tourBus, now - tt, tt + 0.03);
      this.tourAt = tt - 0.2;
    }
    for (const ev of this.events) {
      if (ev.t <= this.tourAt || ev.t > tt) continue;
      const m = eventMix(ev, pose);
      this.graph.shot(shotBuffer(ev.shot, ev.arg), now, m.gain, m.pan, ev.send);
    }
    this.tourAt = tt;
  }

  stopTour(now) {
    const bus = this.tourBus;
    if (!bus) return;
    bus.gain.setTargetAtTime(0, now, 0.4);
    setTimeout(() => bus.disconnect(), 2500);
    this.tourBus = null;
  }

  fadePad(now) {
    if (!this.pad) return;
    this.pad.g.gain.setTargetAtTime(0, now, 0.7);
    this.pad = null;
  }

  // free exploring: the harmony of whichever age the camera is in
  wander(pose, step, now) {
    if (this.tourAt !== null) {
      this.tourAt = null;
      this.stopTour(now);
    }
    let era = 0;
    for (let k = 1; k < BEDS; k++) if (this.weights[k] > this.weights[era]) era = k;
    if (era !== this.era) {
      this.eraFor += step;
      if (this.eraFor > 0.7 || !this.pad) {
        // arriving in a new age: the same deep swell as the film's year markers
        if (era > 0 && this.pad && now > this.swellAt && this.loaded) {
          this.graph.shot(shotBuffer('swell', 38), now, 0.32, 0, 0.2);
          this.swellAt = now + 7;
        }
        this.era = era;
        this.eraFor = 0;
        this.fadePad(now);
      }
    } else this.eraFor = 0;
    if (!this.pad || now > this.pad.until - 2.6) {
      const g = this.ctx.createGain();
      g.connect(this.scoreBus);
      const [, notes, bright] = CHORDS[ERA_CHORD[this.era]];
      padChord(this.ctx, g, notes, now + 0.02, now + 9, { bright, attack: this.pad ? 2.6 : 1.2, release: 3.2 });
      const k = (this.bells = (this.bells || 0) + 1);
      bell(this.ctx, g, notes[notes.length - 1 - (k % 3)] + 12, now + 2.5 + (k % 4), 0.35, ((k % 5) - 2) * 0.18);
      this.pad = { g, until: now + 9 };
    }
  }
}
