// Everything heard on the live page: the film's soundtrack as one buffer, and the played piano.
// Played notes are synthesised from the physics in background workers (synth.js) and voiced by an
// AudioWorklet that reads them at the same piano time the picture shows (worklet.js).
import workerSource from './audio-worker.js?worker';
import workletSource from './worklet.js?worker';

const asUrl = (source) => URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
const LIVE_GAIN = 1.7;

export function createSound() {
  const workerUrl = asUrl(workerSource);
  // opened as a file, a worklet module cannot come from a blob URL; a data URL still works
  const workletUrl = location.protocol === 'file:'
    ? `data:text/javascript;charset=utf-8,${encodeURIComponent(workletSource)}`
    : asUrl(workletSource);
  const failures = [];
  let ac = null;
  let ready = null;
  let node = null;
  let analyser = null;
  let filmData = null;
  let film = null;
  const meter = { peak: 0, voices: 0, tau: 0, most: 0 };
  const stats = { synthesised: 0, voicesStarted: 0, filmStarts: 0 };

  // ------------------------------------------------------------------ the film's soundtrack
  // `started` settles once the worker is running: a worker only gets going when the main thread
  // lets go, so the world must not be built before then or the two run one after the other
  function renderFilm(camera) {
    let running;
    const started = new Promise((resolve) => { running = resolve; });
    const finished = new Promise((resolve) => {
      const worker = new Worker(workerUrl);
      const done = (ok) => {
        worker.terminate();
        running();
        resolve(ok);
      };
      worker.onmessage = ({ data }) => {
        if (data.type === 'started') {
          running();
        } else if (data.type === 'film') {
          filmData = data;
          stats.filmMs = data.ms;
          done(true);
        } else {
          failures.push(data.error);
          console.error('soundtrack failed', data.error);
          done(false);
        }
      };
      worker.onerror = (e) => {
        failures.push(String(e.message));
        console.error('soundtrack worker', e.message);
        done(false);
      };
      worker.postMessage({ type: 'film', camera }, [camera.buffer]);
    });
    return { started, finished };
  }

  // ------------------------------------------------------------------ synthesis pool
  const known = new Map(); // key -> {promise, resolve, job, info, data}
  const queue = []; // jobs not yet given to a worker, most wanted first
  const workers = [];

  function pump() {
    for (const w of workers) {
      if (w.busy || !queue.length) continue;
      w.busy = queue.shift();
      w.postMessage({ type: w.busy.type, id: w.busy.key, params: w.busy.params });
    }
  }

  function startWorkers(count = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) >> 3))) {
    while (workers.length < count) {
      const w = new Worker(workerUrl);
      w.busy = null;
      w.onmessage = ({ data: m }) => {
        const entry = known.get(m.id);
        w.busy = null;
        if (entry) {
          if (m.type === 'error') {
            failures.push(m.error);
            console.error('note synthesis failed', m.error);
            known.delete(m.id);
            entry.resolve(null);
          } else {
            stats.synthesised++;
            entry.info = { key: m.id, beta: m.beta, peak: m.peak };
            entry.data = { data: m.data, scale: m.scale };
            ship(entry);
            entry.resolve(entry.info);
          }
        }
        pump();
      };
      workers.push(w);
    }
    pump();
  }

  /** Hand a finished buffer to the worklet once there is one. */
  function ship(entry) {
    if (!node || !entry.data) return;
    const { data, scale } = entry.data;
    node.port.postMessage({ type: 'buffer', key: entry.info.key, data, scale }, data.map((c) => c.buffer));
    entry.data = null;
  }

  function request(key, type, params, urgent) {
    let entry = known.get(key);
    if (!entry) {
      let resolve;
      const promise = new Promise((r) => { resolve = r; });
      entry = { promise, resolve, job: { key, type, params }, info: null, data: null };
      known.set(key, entry);
      if (urgent) queue.unshift(entry.job);
      else queue.push(entry.job);
    } else if (urgent) {
      const i = queue.indexOf(entry.job);
      if (i > 0) {
        queue.splice(i, 1);
        queue.unshift(entry.job);
      }
    }
    pump();
    return entry.promise;
  }

  const noteKey = (p) => `n${p.note}|${p.vel}|${p.soft ? 1 : 0}|${p.sustain ? 1 : 0}`;
  const wantNote = (params, urgent = false) => request(noteKey(params), 'note', params, urgent);
  const wantPedal = (params, urgent = false) => request(`p${params.name}|${params.down ? 1 : 0}`, 'pedal', params, urgent);
  /**
   * A buffer that can sound at once, or null: the exact one, else the same without sympathy, else
   * (una corda not ready) the open note a little quieter: better that than a late key.
   */
  function haveNote(params) {
    const near = known.get(noteKey(params))?.info ?? known.get(noteKey({ ...params, sustain: false }))?.info;
    if (near) return near;
    const open = params.soft && known.get(noteKey({ ...params, soft: false, sustain: false }))?.info;
    return open ? { ...open, gain: 0.65 } : null;
  }

  // ------------------------------------------------------------------ the audio graph
  /** Call from a user gesture. */
  function unlock() {
    if (!ac) {
      ac = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
      analyser = ac.createAnalyser();
      analyser.fftSize = 2048;
      analyser.connect(ac.destination);
      ready = ac.audioWorklet.addModule(workletUrl).then(() => {
        node = new AudioWorkletNode(ac, 'grand-live', { numberOfInputs: 0, outputChannelCount: [2] });
        node.port.onmessage = ({ data }) => {
          if (data.type !== 'meter') return;
          meter.peak = data.peak;
          meter.voices = data.voices;
          meter.tau = data.tau;
          meter.most = Math.max(meter.most, data.peak);
        };
        const gain = ac.createGain();
        gain.gain.value = LIVE_GAIN;
        // chords with the pedal down pile up: catch them gently
        const press = ac.createDynamicsCompressor();
        press.threshold.value = -9;
        press.knee.value = 9;
        press.ratio.value = 8;
        press.attack.value = 0.003;
        press.release.value = 0.25;
        node.connect(gain).connect(press).connect(analyser);
        for (const entry of known.values()) ship(entry);
      }).catch((e) => {
        failures.push(String(e));
        console.error('audio worklet failed', e);
      });
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return ready;
  }

  /** The context time of the sound reaching the ear now. */
  function heard() {
    if (!ac) return 0;
    let t = ac.currentTime - (ac.outputLatency || ac.baseLatency || 0);
    const s = ac.getOutputTimestamp?.();
    if (s && s.contextTime > 0 && s.performanceTime > 0) {
      const u = s.contextTime + (performance.now() - s.performanceTime) / 1000;
      if (Math.abs(u - t) < 0.2) t = u;
    }
    return t;
  }

  /** Play the soundtrack from its start; returns the context time of film time 0. */
  function playFilm() {
    stopFilm(0.02);
    const at = ac.currentTime + 0.1;
    if (filmData) {
      const { left, right, sampleRate } = filmData;
      const buffer = ac.createBuffer(2, left.length, sampleRate);
      buffer.copyToChannel(left, 0);
      buffer.copyToChannel(right, 1);
      const source = ac.createBufferSource();
      source.buffer = buffer;
      const gain = ac.createGain();
      source.connect(gain).connect(analyser);
      source.start(at);
      film = { source, gain };
      stats.filmStarts++;
    }
    return at;
  }

  function stopFilm(fade = 0.4) {
    if (!film) return;
    const { source, gain } = film;
    film = null;
    const now = ac.currentTime;
    gain.gain.setValueAtTime(1, now);
    gain.gain.linearRampToValueAtTime(0, now + fade);
    source.stop(now + fade + 0.02);
  }

  const send = (message) => node?.port.postMessage(message);
  let voiceId = 0;
  /** Sound a synthesised buffer so that the hammer touches at piano time `strike`. */
  function voice(info, strike, gain = info.gain ?? 1) {
    const id = ++voiceId;
    stats.voicesStarted++;
    send({ type: 'voice', id, key: info.key, strike, beta: info.beta, gain });
    return id;
  }

  function level() {
    if (!analyser) return { rms: 0, peak: 0 };
    const x = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(x);
    let s = 0;
    let peak = 0;
    for (const v of x) {
      s += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    return { rms: Math.sqrt(s / x.length), peak };
  }

  return {
    renderFilm,
    startWorkers,
    wantNote,
    wantPedal,
    haveNote,
    unlock,
    heard,
    playFilm,
    stopFilm,
    voice,
    release: (id, tau) => send({ type: 'release', id, tau }),
    pedal: (tau, down) => send({ type: 'sustain', tau, down }),
    clock: (time, tau, rate) => send({ type: 'clock', time, tau, rate }),
    room: (near, far) => send({ type: 'room', near, far }),
    silence: () => send({ type: 'stop' }),
    level,
    meter,
    stats,
    failures,
    pending: () => queue.length + workers.filter((w) => w.busy).length,
    get context() { return ac; },
    get hasFilm() { return !!filmData; },
    get worklet() { return !!node; },
  };
}
