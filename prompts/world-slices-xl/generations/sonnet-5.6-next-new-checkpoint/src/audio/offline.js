// window.renderAudio(): the 100 s soundtrack of the flight, rendered in an
// OfflineAudioContext from the same camera path as the picture, then mastered.
import * as THREE from 'three';
import { FLIGHT_SECONDS } from '../config.js';
import { SR } from './dsp.js';
import { Listener } from './listener.js';
import { SoundScene } from './scene.js';
import { flightCues, wildlife, geyserCues, placeEvent, crossings } from './events.js';
import { Instruments, scoreCues } from './score.js';
import { Bank, mixer, voiceChain, playEvent, SLICE_GAIN, duckDepth } from './graph.js';
import { master } from './master.js';

const RATE = 30;                      // control points per second: one per video frame

// moving average over +-r points, so no gain or pan ever steps
function smoothed(x, r) {
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    let s = 0, n = 0;
    for (let k = Math.max(0, i - r); k <= Math.min(x.length - 1, i + r); k++) { const w = r + 1 - Math.abs(k - i); s += x[k] * w; n += w; }
    y[i] = s / n;
  }
  return y;
}

function holdNodes(ctx) {
  const held = [];
  for (const name of ['createBufferSource', 'createGain', 'createBiquadFilter', 'createStereoPanner', 'createOscillator', 'createDelay', 'createConvolver']) {
    const make = ctx[name].bind(ctx);
    ctx[name] = (...args) => { const node = make(...args); held.push(node); return node; };
  }
  return held;
}

// beds, sources and music step back for a moment each time a face goes by (1 kHz curve)
function duckCurve(list, seconds) {
  const rate = 1000;
  const y = new Float32Array(seconds * rate + 1).fill(1);
  for (const x of list) {
    const t0 = x.frame / RATE, depth = duckDepth(x.gain);
    for (let i = Math.max(0, Math.floor((t0 - 0.012) * rate)); i < y.length; i++) {
      const u = i / rate - t0;
      if (u > 1.4) break;
      const e = u < -0.012 ? 0 : u < 0.008 ? (u + 0.012) / 0.02 : u < 0.09 ? 1 : Math.exp(-(u - 0.09) / 0.22);
      y[i] = Math.min(y[i], 1 - depth * e);
    }
  }
  return y;
}

// the camera of the flight, seen as a listener, at any time
export function flightEars(world, flight) {
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 60000);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const ears = new Listener(world.terrain);
  return (t) => {
    flight.pose(t - 1 / RATE, camera);
    a.copy(camera.position);
    flight.pose(t + 1 / RATE, camera);
    b.copy(camera.position);
    // at the two ends of the take the path is held, so measure from one side there
    const span = (Math.min(FLIGHT_SECONDS, t + 1 / RATE) - Math.max(0, t - 1 / RATE)) || 1 / RATE;
    const speed = a.distanceTo(b) / span;
    flight.pose(t, camera);
    camera.updateMatrixWorld(true);
    return ears.set(camera, t, speed);
  };
}

export async function renderAudio({ world, flight, only = null }) {
  const seconds = FLIGHT_SECONDS;
  const frames = seconds * RATE + 1;
  const want = (bus) => !only || only.includes(bus);
  const ctx = new OfflineAudioContext(2, seconds * SR, SR);
  // hold every node until the render is over: one collected as garbage part-way through
  // would drop out of the graph at a different moment each time
  const nodes = holdNodes(ctx);
  const bank = new Bank(ctx);
  const mix = mixer(ctx, ctx.destination, bank);
  const scene = new SoundScene(world);
  const listen = flightEars(world, flight);
  const yield_ = () => new Promise((r) => setTimeout(r, 0));

  // ---- walk the flight once: every voice, every frame -------------------------------
  const curves = scene.voices.map(() => ({ g: new Float32Array(frames), p: new Float32Array(frames), c: new Float32Array(frames) }));
  const states = new Int8Array(frames), heights = new Float32Array(frames);
  const o = { g: 0, pan: 0, cut: 0 };
  const clock = [performance.now()];
  for (let f = 0; f < frames; f++) {
    const t = f / RATE;
    const L = listen(t);
    states[f] = L.cell;
    heights[f] = L.height;
    for (let i = 0; i < scene.voices.length; i++) {
      const v = scene.voices[i];
      o.g = 0; o.pan = 0; o.cut = 700;
      v.mix(L, t, o);
      curves[i].g[f] = o.g * v.level;
      curves[i].p[f] = o.pan;
      curves[i].c[f] = o.g > 0 ? Math.min(20000, Math.max(120, o.cut)) : (f ? curves[i].c[f - 1] : 700);
    }
    if (f % 300 === 299) await yield_();
  }

  clock.push(performance.now());
  const report = { voices: [], events: [], crossings: [] };
  scene.voices.forEach((def, i) => {
    if (!want(def.bus)) return;
    const c = curves[i];
    const g = smoothed(c.g, def.id === 'burner' ? 1 : 5);
    let top = 0;
    for (const v of g) if (v > top) top = v;
    if (top < 0.004) return;
    const chain = voiceChain(ctx, bank, mix, def);
    chain.gain.setValueCurveAtTime(g, 0, seconds);
    chain.pan.setValueCurveAtTime(smoothed(c.p, 7), 0, seconds);
    chain.cut.setValueCurveAtTime(smoothed(c.c, 5), 0, seconds);
    let loudest = 0;
    for (let f = 0; f < frames; f++) if (g[f] === top) { loudest = f / RATE; break; }
    report.voices.push({ id: def.id, loop: def.loop, peak: +top.toFixed(3), at: +loudest.toFixed(2) });
  });

  // ---- one-shots ----------------------------------------------------------------------
  const h = { g: 0, pan: 0, cut: 0, d: 0 };
  const events = [...flightCues(scene), ...wildlife(seconds), ...geyserCues(scene, seconds)].filter((e) => e.t >= 0 && e.t < seconds).sort((a, b) => a.t - b.t);
  for (const ev of events) {
    if (!want(ev.bus || 'fx')) continue;
    const place = placeEvent(ev, listen(ev.t), h);
    if (!place) continue;
    playEvent(ctx, bank, mix, { ...ev, clean: ev.call === 'bloom' }, place, ev.t);
    if (ev.wedge === undefined) report.events.push({ t: +ev.t.toFixed(3), call: ev.call, gain: +place.g.toFixed(3), pan: +place.pan.toFixed(2) });
  }

  report.crossings = crossings(states, heights, RATE);
  if (want('motion')) {
    report.crossings.forEach((x, i) => {
      playEvent(ctx, bank, mix, { call: 'slice', v: i % 3, bus: 'motion', clean: true, send: 0.16 }, { g: SLICE_GAIN * x.gain, pan: 0, cut: 20000 }, x.frame / RATE);
    });
  }
  const duck = duckCurve(report.crossings, seconds);
  for (const node of Object.values(mix.ducks)) node.gain.setValueCurveAtTime(duck, 0, seconds);

  if (want('score')) {
    const ins = new Instruments(ctx, mix.buses.score, mix.scoreHall);
    for (const cue of scoreCues()) cue.play(ins, 0);
  }

  await yield_();
  clock.push(performance.now());
  const raw = await ctx.startRendering();
  clock.push(performance.now());
  const channels = [raw.getChannelData(0).slice(), raw.getChannelData(1).slice()];
  // stems are left as they come out of the graph; the full mix is mastered
  const done = only ? { channels, lufs: null, peak: null, gain: 1, reduction: 0 } : master(channels);
  clock.push(performance.now());
  report.timing = ['listen', 'wire', 'render', 'master'].map((k, i) => `${k} ${((clock[i + 1] - clock[i]) / 1000).toFixed(1)}s`).join(', ');
  const out = new AudioBuffer({ numberOfChannels: 2, length: seconds * SR, sampleRate: SR });
  done.channels.forEach((c, i) => out.copyToChannel(c, i));
  Object.assign(report, { lufs: done.lufs, truePeak: done.peak, masterGain: done.gain, limiterReduction: done.reduction, nodes: nodes.length });
  out.report = report;
  return out;
}
