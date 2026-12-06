// Sound for the live page. It starts on the first click or key (browsers will not play before
// that), M mutes. The same voices, calls and score as the video, driven by wherever the
// camera is; on the guided flight the cues land on the flight's own timeline.
import { rng, clamp } from '../lib/math.js';
import { FLIGHT_SECONDS } from '../config.js';
import { FX } from '../render/fx.js';
import { SR } from './dsp.js';
import { LOOPS } from './loops.js';
import { Listener } from './listener.js';
import { SoundScene } from './scene.js';
import { flightCues, wildlife, wildCall, landmarks, geyserCues, placeEvent, crossings } from './events.js';
import { Instruments, scoreCues, FREE_CHORDS } from './score.js';
import { Bank, mixer, voiceChain, playEvent, SLICE_GAIN, duckDepth } from './graph.js';
import { flightEars } from './offline.js';

const MAKEUP = 0.26;                   // the gain the mastered video track gets
const AHEAD = 0.3;                     // how far ahead one-shots are scheduled
// loops in the order they are likely to be wanted: the sky over the overview first
const FIRST = ['windSky', 'air'];

export class LiveSound {
  constructor(world, director, camera) {
    Object.assign(this, { world, director, camera });
    this.ctx = null;
    this.muted = false;
    const wake = () => this.start();
    window.addEventListener('pointerdown', wake, true);
    window.addEventListener('touchend', wake, true);
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const fresh = !this.ctx;
      this.start();
      if (e.code === 'KeyM' && !e.repeat) this.setMuted(fresh ? false : !this.muted);
    }, true);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.volume.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
      return;
    }
    const ctx = (this.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' }));
    this.volume = ctx.createGain();
    this.volume.gain.setValueAtTime(0, ctx.currentTime);
    this.volume.gain.linearRampToValueAtTime(this.muted ? 0 : 1, ctx.currentTime + 0.12);
    this.volume.connect(ctx.destination);
    const safety = ctx.createDynamicsCompressor();
    safety.threshold.value = -5;
    safety.knee.value = 4;
    safety.ratio.value = 14;
    safety.attack.value = 0.003;
    safety.release.value = 0.18;
    safety.connect(this.volume);
    const makeup = ctx.createGain();
    makeup.gain.value = MAKEUP;
    makeup.connect(safety);
    this.bank = new Bank(ctx);
    this.mix = mixer(ctx, makeup, this.bank);
    this.scene = new SoundScene(this.world);
    this.ears = new Listener(this.world.terrain);
    this.chains = new Array(this.scene.voices.length).fill(null);
    this.quiet = new Float32Array(this.scene.voices.length);
    this.R = rng(99);
    this.o = { g: 0, pan: 0, cut: 0 };
    this.h = { g: 0, pan: 0, cut: 0, d: 0 };
    this.mode = null;
    this.lastT = 0;
    this.speed = 0;
    this.prevPos = this.camera.position.clone();
    this.prevCell = null;
    this.lastSlice = -9;
    this.clock = 0;

    // the flight's cues, for the guided tour
    this.cues = [...flightCues(this.scene), ...wildlife(FLIGHT_SECONDS)].sort((a, b) => a.t - b.t);
    this.score = scoreCues();
    // where the flight passes each face: found a little at a time, over the next few seconds
    const frames = FLIGHT_SECONDS * 30 + 1;
    this.walk = { listen: flightEars(this.world, this.director.flight), states: new Int8Array(frames), heights: new Float32Array(frames), f: 0 };
    this.slices = [];
    this.geyser = geyserCues(this.scene, FX.geyserCore.cycle * 2)[0];
    this.marks = landmarks(this.scene).map((m, i) => ({ ...m, next: 2 + (i * 3.7) % m.every }));
    this.wildAt = 1;

    // every sound is synthesised by a worker, one at a time, so the picture never waits for it
    this.queue = [];
    this.asked = new Map();
    this.busy = false;
    this.worker = new Worker(URL.createObjectURL(new Blob([__SOUND_WORKER__], { type: 'text/javascript' })));
    this.worker.onmessage = (e) => this.made(e.data);
    for (let v = 0; v < 3; v++) this.ask('call', 'slice', v);
    for (const name of [...FIRST, ...Object.keys(LOOPS).filter((n) => !FIRST.includes(n))]) this.ask('loop', name);
    this.ask('call', 'bloom', 0);
  }

  // true if the sound is ready. Otherwise the worker is asked for it; one that is wanted now
  // (`then`) jumps the queue and is called back when it arrives
  ask(kind, name, v = 0, then = null) {
    if (this.bank.has(kind, name, v)) return true;
    const key = `${kind}:${name}:${v}`;
    let job = this.asked.get(key);
    if (!job) {
      job = { kind, name, v, key, then: null };
      this.asked.set(key, job);
      this.queue.push(job);
    }
    if (then) {
      job.then = then;
      const i = this.queue.indexOf(job);
      if (i > 0) this.queue.unshift(...this.queue.splice(i, 1));
    }
    this.feed();
    return false;
  }

  feed() {
    if (this.busy || !this.queue.length) return;
    this.busy = true;
    const { kind, name, v } = this.queue.shift();
    this.worker.postMessage({ kind, name, v });
  }

  made({ kind, name, v, channels }) {
    this.bank.put(kind, name, v, channels);
    const key = `${kind}:${name}:${v}`;
    const job = this.asked.get(key);
    this.asked.delete(key);
    this.busy = false;
    this.feed();
    if (job && job.then) job.then();
  }

  // play a one-shot now, or as soon as it has been made (one that would come late is dropped)
  shot(ev, where, delay = 0.02) {
    const wanted = performance.now();
    const play = () => {
      if (performance.now() - wanted < 700) playEvent(this.ctx, this.bank, this.mix, ev, where, this.ctx.currentTime + delay);
    };
    if (this.ask('call', ev.call, ev.v ?? 0, play)) play();
  }

  walkFlight(count) {
    const w = this.walk;
    for (const end = Math.min(w.states.length, w.f + count); w.f < end; w.f++) {
      const L = w.listen(w.f / 30);
      w.states[w.f] = L.cell;
      w.heights[w.f] = L.height;
    }
    if (w.f < w.states.length) return;
    this.slices = crossings(w.states, w.heights);
    this.walk = null;
  }

  // a fresh score layer, fading out whatever was playing
  newScore() {
    const ctx = this.ctx, now = ctx.currentTime;
    if (this.layer) {
      const old = this.layer;
      old.gain.setTargetAtTime(0, now, 0.5);
      setTimeout(() => old.disconnect(), 5000);
    }
    this.layer = ctx.createGain();
    this.layer.gain.value = 1;
    this.layer.connect(this.mix.buses.score);
    const hall = ctx.createGain();
    hall.connect(this.mix.scoreHall);
    this.layer.connect(hall);
    hall.gain.value = 0.6;
    this.ins = new Instruments(ctx, this.layer, hall);
    this.scoreIndex = 0;
    this.chordAt = now + 0.05;
    this.chordIndex = 0;
  }

  // a face going by: the transient, and everything else stepping back for it
  slice(v, gain) {
    const now = this.ctx.currentTime;
    for (const node of Object.values(this.mix.ducks)) {
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(1 - duckDepth(gain), now, 0.006);
      node.gain.setTargetAtTime(1, now + 0.1, 0.22);
    }
    this.shot({ call: 'slice', v, bus: 'motion', clean: true, send: 0.16 }, { g: SLICE_GAIN * gain, pan: 0, cut: 20000 }, 0.01);
  }

  place(ev, L) {
    const where = placeEvent(ev, L, this.h);
    if (where) this.shot(ev, where);
  }

  update(t, dt) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const tour = this.director.mode === 'tour';
    this.clock += dt;
    // the guided flight needs the whole list at once
    if (this.walk) this.walkFlight(tour ? Infinity : 45);

    // how fast the head is moving (ignoring cuts from one view to another)
    const moved = this.camera.position.distanceTo(this.prevPos);
    this.prevPos.copy(this.camera.position);
    const v = dt > 0 && moved < 400 ? moved / dt : 0;
    this.speed += (v - this.speed) * Math.min(1, dt * 6);
    this.camera.updateMatrixWorld();
    const L = this.ears.set(this.camera, t, this.speed);

    // joining or leaving the guided flight, or restarting it
    const mode = tour ? 'tour' : 'free';
    if (mode !== this.mode || (tour && t < this.lastT - 0.5)) {
      this.mode = mode;
      this.newScore();
      if (tour) {
        const from = t < 0.6 ? 0 : t;
        this.cueIndex = this.cues.findIndex((e) => e.t >= from - 0.01);
        if (this.cueIndex < 0) this.cueIndex = this.cues.length;
        this.sliceIndex = this.slices.findIndex((e) => e.frame / 30 >= from);
        if (this.sliceIndex < 0) this.sliceIndex = this.slices.length;
        // join a chord that is already sounding, then follow the cues
        while (this.scoreIndex < this.score.length && this.score[this.scoreIndex].t < from - 0.01) {
          const c = this.score[this.scoreIndex++];
          if (c.end > from + 1) c.play(this.ins, now - t + 0.03, from);
        }
      }
      this.prevCell = L.cell;
    }
    this.lastT = t;

    // ---- continuous voices ------------------------------------------------------------
    const voices = this.scene.voices;
    for (let i = 0; i < voices.length; i++) {
      const def = voices[i], o = this.o;
      o.g = 0; o.pan = 0; o.cut = 700;
      def.mix(L, t, o);
      const target = o.g * def.level;
      let chain = this.chains[i];
      if (!chain) {
        if (target < 0.006 || !this.bank.has('loop', def.loop)) continue;
        chain = this.chains[i] = voiceChain(ctx, this.bank, this.mix, def);
        this.quiet[i] = 0;
      }
      chain.gain.setTargetAtTime(target, now, 0.12);
      chain.pan.setTargetAtTime(o.pan, now, 0.12);
      chain.cut.setTargetAtTime(clamp(o.cut, 120, 20000), now, 0.15);
      this.quiet[i] = target < 0.002 ? this.quiet[i] + dt : 0;
      if (this.quiet[i] > 4) {
        chain.stop(now + 0.1);
        this.chains[i] = null;
      }
    }

    // ---- the geyser keeps its own time, like the one on screen --------------------------
    if (this.geyser) {
      const cycle = FX.geyserCore.cycle;
      const k = Math.floor((t - this.geyser.t) / cycle);
      const into = t - this.geyser.t - k * cycle;
      if (k !== this.geyserK && into < 0.4) {
        this.geyserK = k;
        this.place({ ...this.geyser, t, v: k & 1 }, L);
      }
    }

    if (tour) {
      while (this.cueIndex < this.cues.length && this.cues[this.cueIndex].t < t + 0.03) {
        const ev = this.cues[this.cueIndex++];
        if (ev.t > t - 0.4) this.place({ ...ev, clean: ev.call === 'bloom' }, L);
      }
      while (this.sliceIndex < this.slices.length && this.slices[this.sliceIndex].frame / 30 < t + 0.02) {
        const s = this.slices[this.sliceIndex++];
        if (s.frame / 30 > t - 0.3) this.slice((this.sliceIndex - 1) % 3, s.gain);
      }
      while (this.scoreIndex < this.score.length && this.score[this.scoreIndex].t < t + AHEAD + 0.5) {
        const c = this.score[this.scoreIndex++];
        c.play(this.ins, now - t);
      }
    } else {
      // a face passes under a moving camera
      if (L.cell !== this.prevCell) {
        if (this.speed > 8 && now - this.lastSlice > 0.4 && L.height < 900) {
          this.slice(this.R.int(0, 2), 0.85 * clamp(1 - (L.height - 140) / 900, 0.22, 1));
          this.lastSlice = now;
        }
        this.prevCell = L.cell;
      }
      if (this.clock > this.wildAt) {
        this.wildAt = this.clock + this.R.range(1.1, 3.4);
        let w = 0;
        for (let i = 1; i < 8; i++) if (L.weights[i] > L.weights[w]) w = i;
        this.place({ t, ...wildCall(w, this.R) }, L);
      }
      for (const m of this.marks) {
        if (this.clock < m.next) continue;
        m.next = this.clock + m.every * this.R.range(0.7, 1.3);
        this.place({ ...m, t }, L);
      }
      if (now > this.chordAt - 1) {
        const [bass, notes] = FREE_CHORDS[this.chordIndex++ % FREE_CHORDS.length];
        this.ins.chord(this.chordAt, this.chordAt + 10, bass, notes, 0.45, 0.8, { attack: 3, release: 4 });
        this.chordAt += 10;
      }
    }
  }
}
