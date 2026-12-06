// The Web Audio wiring shared by the offline render and the live page: sample bank, buses,
// reverb and canyon echo, one chain per voice and one per event.
import { SR, impulse } from './dsp.js';
import { LOOPS } from './loops.js';
import { CALLS } from './calls.js';

// Every one-shot ends on silence: a 40 ms fade, then a tenth of a second of nothing. A bell cut
// off while still ringing would click, and a filter still ringing when its source finishes is
// dropped at a moment Chrome does not fix, so two renders would differ there.
function endQuietly(channels) {
  const fade = Math.round(0.04 * SR), quiet = Math.round(0.1 * SR);
  return channels.map((x) => {
    const y = new Float32Array(x.length + quiet);
    y.set(x);
    for (let i = 0; i < Math.min(fade, x.length); i++) y[x.length - 1 - i] *= i / fade;
    return y;
  });
}

export class Bank {
  constructor(ctx) {
    this.ctx = ctx;
    this.cache = new Map();
  }
  make(key, channels) {
    const b = this.ctx.createBuffer(channels.length, channels[0].length, SR);
    channels.forEach((c, i) => b.copyToChannel(c, i));
    this.cache.set(key, b);
    return b;
  }
  loop(name) {
    return this.cache.get('l:' + name) || this.make('l:' + name, LOOPS[name]());
  }
  call(name, v = 0) {
    const key = `c:${name}:${v}`;
    return this.cache.get(key) || this.make(key, endQuietly(CALLS[name](v)));
  }
  // a sound synthesised elsewhere (the live page's worker)
  put(kind, name, v, channels) {
    return kind === 'loop' ? this.make('l:' + name, channels) : this.make(`c:${name}:${v}`, endQuietly(channels));
  }
  has(kind, name, v = 0) {
    return this.cache.has(kind === 'loop' ? 'l:' + name : `c:${name}:${v}`);
  }
}

export const BUS_LEVELS = { bed: 1.5, src: 0.8, fx: 0.8, motion: 0.9, score: 0.74 };
// the music is kept well under the world: this trims its dry level and its hall alike
export const SCORE_TRIM = 0.14;
export const SLICE_GAIN = 2.3;         // the cut face is the loudest low sound there is

// the room a cut face takes from everything else while it passes: 1 = untouched
export const duckDepth = (gain) => 0.5 * Math.min(1, gain);

// Web Audio adds up a node's inputs in no fixed order, and a float sum of three or more terms
// depends on that order; a sum of two does not. So offline every gathering point takes its
// signals through a tree of two-input gains, and two renders come out the same bit for bit.
// (Live audio plugs straight in: nothing there needs to repeat.)
const trees = new WeakMap();
export function plug(ctx, source, dest) {
  if (!(ctx instanceof OfflineAudioContext)) { source.connect(dest); return source; }
  let free = trees.get(dest);
  if (!free) trees.set(dest, (free = [dest, dest]));
  if (free.length === 1) {
    const g = ctx.createGain();
    g.connect(free.shift());
    free.push(g, g);
  }
  source.connect(free.shift());
  return source;
}

const filter = (ctx, type, frequency, extra = {}) => {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  if (extra.Q !== undefined) f.Q.value = extra.Q;
  if (extra.gain !== undefined) f.gain.value = extra.gain;
  return f;
};
const chain = (...nodes) => { for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]); return nodes[0]; };
const gainNode = (ctx, value) => { const g = ctx.createGain(); g.gain.value = value; return g; };

export function mixer(ctx, destination, bank) {
  const out = ctx.createGain();
  out.connect(destination);
  // buses[name] is where voices plug in; ducks[name] is what steps back for a cut face
  const buses = {}, ducks = {};
  for (const [name, level] of Object.entries(BUS_LEVELS)) {
    const g = gainNode(ctx, name === 'score' ? level * SCORE_TRIM : level);
    const path = [g];
    // the beds and sources keep their weight but not a wall of sub-bass
    if (name === 'bed' || name === 'src') path.push(filter(ctx, 'highpass', 42, { Q: 0.7 }), filter(ctx, 'lowshelf', 150, { gain: -4.5 }));
    if (name === 'bed' || name === 'src' || name === 'score') path.push((ducks[name] = gainNode(ctx, 1)));
    chain(...path);
    plug(ctx, path[path.length - 1], out);
    buses[name] = path[0];
  }
  // one shared hall
  const reverb = ctx.createGain();
  const convolver = ctx.createConvolver();
  convolver.normalize = false;
  convolver.buffer = bank.make('ir', impulse(3.4, { bright: 5200, dark: 700, pre: 0.024 }));
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  chain(reverb, filter(ctx, 'highpass', 110, { Q: 0.6 }), convolver, wet);
  plug(ctx, wet, out);
  const scoreHall = gainNode(ctx, SCORE_TRIM);
  plug(ctx, scoreHall, reverb);
  // the walls of the canyon answering: left, right, left ... each repeat farther and duller
  // (plain taps rather than a feedback loop, whose processing order is not fixed either)
  const echo = ctx.createGain();
  const dull = filter(ctx, 'lowpass', 1900);
  const duller = filter(ctx, 'lowpass', 1200);
  echo.connect(dull);
  dull.connect(duller);
  [[0.41, 1], [0.7, 1], [1.11, 0.36], [1.4, 0.36], [1.81, 0.13], [2.1, 0.13]].forEach(([time, level], i) => {
    const delay = ctx.createDelay(3);
    delay.delayTime.value = time;
    const g = gainNode(ctx, level);
    const pan = ctx.createStereoPanner();
    pan.pan.value = i % 2 ? 0.75 : -0.7;
    chain(i < 2 ? dull : duller, delay, g, pan);
    plug(ctx, pan, out);
  });
  return { out, buses, ducks, reverb, scoreHall, echo };
}

// a continuous voice: loop -> low-pass -> gain -> pan -> bus, with a send to the hall
export function voiceChain(ctx, bank, mix, def, when = 0) {
  const src = ctx.createBufferSource();
  src.buffer = bank.loop(def.loop);
  src.loop = true;
  src.playbackRate.value = def.rate;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.4;
  // the cutoff only follows the camera, so it need not be recomputed every sample
  lp.frequency.automationRate = 'k-rate';
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const pan = ctx.createStereoPanner();
  src.connect(lp);
  lp.connect(gain);
  gain.connect(pan);
  plug(ctx, pan, mix.buses[def.bus]);
  const send = ctx.createGain();
  send.gain.value = def.send;
  pan.connect(send);
  plug(ctx, send, mix.reverb);
  src.start(when, def.offset % src.buffer.duration);
  return { src, gain: gain.gain, pan: pan.pan, cut: lp.frequency, stop: (at) => { src.stop(at); } };
}

export function playEvent(ctx, bank, mix, ev, place, when) {
  const src = ctx.createBufferSource();
  src.buffer = bank.call(ev.call, ev.v ?? 0);
  src.playbackRate.value = ev.rate ?? 1;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.4;
  lp.frequency.value = Math.min(20000, place.cut);
  const gain = ctx.createGain();
  gain.gain.value = place.g;
  const pan = ctx.createStereoPanner();
  pan.pan.value = place.pan;
  // the cut-face transient and the opening are left unfiltered so their attacks stay exact
  if (ev.clean) src.connect(gain);
  else { src.connect(lp); lp.connect(gain); }
  gain.connect(pan);
  plug(ctx, pan, mix.buses[ev.bus || 'fx']);
  if (ev.send) {
    const s = ctx.createGain();
    s.gain.value = ev.send;
    pan.connect(s);
    plug(ctx, s, mix.reverb);
  }
  if (ev.echo) {
    const e = ctx.createGain();
    e.gain.value = ev.echo;
    pan.connect(e);
    plug(ctx, e, mix.echo);
  }
  src.start(when);
  return src;
}
