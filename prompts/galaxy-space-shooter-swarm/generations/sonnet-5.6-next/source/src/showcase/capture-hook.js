// ASCENDANT showcase - page-side deterministic capture hook (WP-I).
//
//   import { installCapture } from './showcase/capture-hook.js';
//   installCapture(engine, { director, score });   // both optional; main.js calls installCaptureHook(engine, game) which wires director + score
//
// tools/capture.mjs drives it from Node:
//   const info = await __capture.begin({ fps: 60, simHz: 60, fromFrame: 0 })     // arms the director, optional fast-forward (resume)
//   for (i = 0; i < info.total; i++) await __capture.frame(i [, grab])           // sim -> film time i/fps, settle async jobs, render
//   (frame() with grab='canvas'|'canvas-jpeg'|'raw' also returns the image as base64 - grabbed in the SAME task as the render)
//   after the last frame:  await __capture.audioPrepare()  ->  { music, film, events, curves }  then audioChunk(which, k) to pull the WAVs
//
// Determinism: only begin()/frame() advance the simulation, always in steps of exactly 1/simHz seconds. The wall clock is only used to
// poll engine.pending() (sleep 2 ms between dt=0 re-steps, same as Engine.stepAsync). frame(i) is idempotent for the current i (retry-safe).
// Requirements for the host page: do NOT run engine.start() (rAF loop) while capturing; boot must be independent of wall time.
// The video never depends on audio: events/curves are only RECORDED here and turned into sound after the last frame.

import { createDirector } from './director.js';
import { renderScoreWav, encodeWav } from './score.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** What main.js calls (it looks for installCaptureHook first): builds the film director + score and installs the capture hook. */
export function installCaptureHook(engine, game) {
  const director = createDirector(engine, game);
  return installCapture(engine, { director, score: (o) => renderScoreWav({ seed: 7, ...o }) });
}

function blobToB64(blob) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => { const s = fr.result; res(s.slice(s.indexOf(',') + 1)); };
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(blob);
  });
}
const b64ToBytes = (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

// shot id -> WP-H music mood (space | atmo | combat | calm)
const MOOD_OF = { hero: 'calm', combat: 'combat', warp: 'space', arrive: 'calm', approach: 'space', descent: 'atmo', low: 'atmo', low2: 'atmo', low3: 'atmo', low4: 'atmo', land: 'calm', title: 'calm' };

export function installCapture(engine, { director = null, score = null, duration = 10, onFrame = null, warmFrames = 90 } = {}) {
  const st = { fps: 60, simHz: 60, substeps: 1, dt: 1 / 60, cur: -1, total: 0, seconds: 0, begun: false, stalls: 0, maxSettle: 0, t: 0 };
  const rec = { events: [], curves: [], dropped: 0 };
  let chain = Promise.resolve();
  let rawBuf = null;
  let wavMusic = null, wavFilm = null, filmError = null, stemBytes = {};

  // ---- event recorder: every engine event with its FILM time (+ a camera-space position when the payload has one) ---------------------------------
  const _p = { x: 0, y: 0, z: 0 };
  const posOf = (p) => {
    const v = p && (p.pos || p.point || (p.entity && p.entity.pos) || (p.body && p.body.centerUniv) || null);
    return v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z) ? v : null;
  };
  if (!engine.__capRec) {
    engine.__capRec = true;
    const prev = engine.emit.bind(engine);
    engine.emit = (name, payload) => {
      if (st.begun) {
        if (rec.events.length < 30000) {
          const e = { t: +st.t.toFixed(4), name };
          const v = posOf(payload);
          if (v && engine.camQuat) { // camera space: x right, y up, -z forward; metres
            _p.x = v.x - engine.camPos.x; _p.y = v.y - engine.camPos.y; _p.z = v.z - engine.camPos.z;
            const q = engine.camQuat, ix = -q.x, iy = -q.y, iz = -q.z, w = q.w; // rotate by the inverse quaternion
            const tx = 2 * (iy * _p.z - iz * _p.y), ty = 2 * (iz * _p.x - ix * _p.z), tz = 2 * (ix * _p.y - iy * _p.x);
            e.rel = [+(_p.x + w * tx + (iy * tz - iz * ty)).toFixed(1), +(_p.y + w * ty + (iz * tx - ix * tz)).toFixed(1), +(_p.z + w * tz + (ix * ty - iy * tx)).toFixed(1)];
          }
          if (payload && typeof payload === 'object') for (const k of ['systemId', 'kind', 'amount', 'id', 'level', 'size', 'group', 'source']) if (payload[k] != null && typeof payload[k] !== 'object') e[k] = payload[k];
          rec.events.push(e);
        } else rec.dropped++;
      }
      return prev(name, payload);
    };
  }
  const sampleCurve = (t) => {
    const p = engine.player, s = p && p.ship; if (!s) return;
    const num = (x) => (Number.isFinite(x) ? +x.toPrecision(5) : 0);
    rec.curves.push({ t: +t.toFixed(4), throttle: num(s.throttle), speed: num(s.speed), altitude: num(s.altitude), atmo: num(s.density), heat: num(s.heat) });
  };

  /** Wait for async jobs (workers, texture bakes) by re-stepping with dt = 0, exactly like Engine.stepAsync. */
  async function settle() {
    let g = 0;
    while (engine.pending() > 0 && g++ < 3000) { await sleep(2); engine.step(0, false); }
    if (g > st.maxSettle) st.maxSettle = g;
    if (g >= 3000) st.stalls++;
    return g;
  }

  /** Bring the simulation to film time i / fps. Frame 0 = dt 0 step (director initial pose); later frames = `substeps` steps of 1/simHz. */
  async function advance(i) {
    st.t = i / st.fps;
    if (i === 0) { engine.step(0, false); await settle(); sampleCurve(0); return; }
    // WP-F3 dogfight camera slow-motion (camera.slowmo 0.3..1 for a moment after a kill): the SIM clock slows, film time (frame index) does not; deterministic (the value is a function of rig time)
    const cam = engine.player && engine.player.camera, slow = cam && cam.slowmo > 0 && cam.slowmo < 1 ? cam.slowmo : 1;
    for (let k = 0; k < st.substeps; k++) { engine.step(st.dt * slow, false); await settle(); }
    if (i % Math.max(1, Math.round(st.fps / 30)) === 0) sampleCurve(st.t); // ~30 Hz curves
  }

  /** Grab the canvas in the same task as the render (WebGL back buffer is gone after the compositor presents it). */
  async function grabNow(kind) {
    const c = engine.canvas;
    if (kind === 'canvas' || kind === 'canvas-jpeg') {
      const blob = await new Promise((res) => c.toBlob(res, kind === 'canvas' ? 'image/png' : 'image/jpeg', 1.0));
      return blobToB64(blob);
    }
    if (kind === 'raw') {
      const gl = engine.renderer.getContext(), w = c.width, h = c.height;
      if (!rawBuf || rawBuf.length !== w * h * 4) rawBuf = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rawBuf); // bottom-up RGBA: ffmpeg gets -vf vflip
      return blobToB64(new Blob([rawBuf]));
    }
    return null;
  }

  async function frameImpl(i, grab) {
    if (!st.begun) throw new Error('capture: call begin() first');
    if (i === st.cur) await settle(); // retry of the frame we are on: never advance twice
    else if (i === st.cur + 1) { st.t = i / st.fps; if (director && director.beforeFrame) await director.beforeFrame(i, st); await advance(i); st.cur = i; }
    else throw new Error(`capture: frame ${i} requested but the sim is at frame ${st.cur}`);
    engine.render();
    if (onFrame) onFrame(i, i / st.fps);
    return grab ? grabNow(grab) : null; // (grabNow starts synchronously: toBlob/readPixels run in this task)
  }

  const hook = {
    version: 2,
    engine,
    state: st,
    rec,
    get total() { return st.total; },
    get fps() { return st.fps; },
    get shots() { return director && director.shots ? director.shots : null; },

    /** o: { fps=60, simHz=60, seconds?, fromFrame=0, warmFrames? } -> { total, fps, simHz, seconds, from, w, h, shots } */
    async begin(o = {}) {
      st.fps = o.fps || 60; st.simHz = o.simHz || 60;
      st.substeps = Math.max(1, Math.round(st.simHz / st.fps)); st.dt = 1 / st.simHz;
      st.seconds = o.seconds || (director && director.duration) || duration;
      st.total = Math.round(st.seconds * st.fps);
      st.cur = -1; st.begun = true; st.stalls = 0; st.t = 0;
      rec.events.length = 0; rec.curves.length = 0; rec.dropped = 0;
      if (engine.stop) engine.stop();
      if (director && director.start) await director.start(engine, { fps: st.fps, simHz: st.simHz, seconds: st.seconds });
      await settle();
      const from = Math.max(0, o.fromFrame | 0);
      if (from > 0) await hook.seek(from, o.warmFrames);
      return { total: st.total, fps: st.fps, simHz: st.simHz, seconds: st.seconds, from, w: engine.canvas.width, h: engine.canvas.height, shots: hook.shots };
    },

    /** Resume support: re-simulate frames 0..from-1 with the exact same steps but (mostly) without rendering. The last `warm` frames ARE rendered
     *  (and discarded) so temporal state (auto-exposure adaptation) is warm. Afterwards frame(from) is the next call. Events/curves are re-recorded. */
    async seek(from, warm) {
      warm = Math.min(from, warm != null ? warm : warmFrames);
      for (let i = st.cur + 1; i < from; i++) {
        st.t = i / st.fps;
        if (director && director.beforeFrame) await director.beforeFrame(i, st);
        await advance(i); st.cur = i;
        if (i >= from - warm) engine.render();
        if ((i & 127) === 127) await sleep(0);
      }
      return st.cur;
    },

    /** Serialised: concurrent calls queue up (a timed-out call can never interleave with its retry). */
    frame(i, grab) { const p = chain.then(() => frameImpl(i, grab)); chain = p.catch(() => {}); return p; },

    /** The spec WP-H's window.__audio.renderFilm(spec) consumes (see _orchestration: events/moods/curves recorded during the film). */
    audioSpec(seconds) {
      const shots = hook.shots || [];
      return { duration: seconds || st.seconds, sampleRate: 48000, seed: 7, events: rec.events, moods: shots.map((s) => ({ t: s.t0, mood: MOOD_OF[s.id] || 'calm', shot: s.id })), curves: rec.curves, shots: shots.map((s) => ({ id: s.id, t0: s.t0, t1: s.t1 })) };
    },

    /** After the last frame: render my procedural music (score.js) and, when WP-H's offline renderer exists, its film bed as STEMS (sfx / engine / music) so
     *  tools/capture.mjs can sidechain-duck the music under the sfx. Falls back to the single mixed renderFilm WAV. Returns byte sizes per layer. */
    async audioPrepare(o = {}) {
      const seconds = st.seconds || (director && director.duration) || duration;
      wavMusic = null; wavFilm = null; filmError = null; stemBytes = {};
      if (score && o.music !== false) wavMusic = await score({ seconds, shots: hook.shots, sampleRate: 48000, ...o });
      const A = window.__audio;
      if (A && o.film !== false) {
        const spec = { ...hook.audioSpec(seconds), ...(o.filmOptions || {}) };
        try {
          if (typeof A.renderFilmAudio === 'function') { // one layer at a time (H's music stem is only rendered when the alternate-music file is wanted: it costs ~1 min)
            for (const [k, only] of [['sfx', 'sfx'], ['engine', 'engine'], ...(o.hmusic ? [['hmusic', 'music']] : [])]) {
              const r = await A.renderFilmAudio({ ...spec, only }); // { left, right, sampleRate }
              stemBytes[k] = encodeWav({ numberOfChannels: 2, length: r.left.length, sampleRate: r.sampleRate || 48000, getChannelData: (c) => (c ? r.right : r.left) }, 7);
            }
          } else if (typeof A.renderFilmStems === 'function') {
            const s = await A.renderFilmStems(spec); // { music, sfx, engine } base64 WAVs
            for (const k of ['sfx', 'engine', 'music']) if (s && typeof s[k] === 'string') stemBytes[k === 'music' ? 'hmusic' : k] = b64ToBytes(s[k].slice(s[k].indexOf(',') + 1));
          }
          if (!Object.keys(stemBytes).length && typeof A.renderFilm === 'function') {
            const r = await A.renderFilm(spec);
            if (typeof r === 'string') wavFilm = b64ToBytes(r.slice(r.indexOf(',') + 1)); else if (r instanceof Uint8Array) wavFilm = r;
          }
        } catch (e) { filmError = String((e && e.message) || e); }
      }
      const sizes = { music: wavMusic ? wavMusic.byteLength : 0, film: wavFilm ? wavFilm.byteLength : 0 };
      for (const k in stemBytes) sizes[k] = stemBytes[k].byteLength;
      return { ...sizes, events: rec.events.length, curves: rec.curves.length, dropped: rec.dropped, filmError, hasH: !!(A && (A.renderFilm || A.renderFilmStems)) };
    },
    /** which: 'music' (score.js) | 'film' (H mixed bed) | 'sfx' | 'engine' | 'hmusic' (H stems) */
    async audioChunk(which, k, size = 1 << 20) {
      const buf = which === 'music' ? wavMusic : which === 'film' ? wavFilm : stemBytes[which];
      if (!buf) return '';
      const part = buf.subarray(k * size, Math.min(buf.byteLength, (k + 1) * size));
      return part.length ? blobToB64(new Blob([part])) : '';
    },    dump() { return { events: rec.events, curves: rec.curves }; },
  };
  window.__capture = hook;
  return hook;
}
