// The page a person opens: a loading ring, one play button, the film in real time with its sound,
// then a camera to fly and a piano to play. No words anywhere.
//
// Keys: E explore, T replay, Space sustain pedal, Shift una corda; the two bottom rows of the
// computer keyboard are a chromatic octave and a third (Z = C, S = C sharp ... / = E), moved an
// octave at a time with the arrow keys.
import { createUI } from './ui.js';
import { createSound } from './sound.js';
import { createPlayer } from './player.js';
import { createExplorer } from './explore.js';
import { buildFloor } from './floor.js';
import { createBudget } from './budget.js';
import { stageAreas, compilePrivateScenes } from './preload.js';

const DURATION = 50;
const VELOCITY = 2.6; // m/s at the string: a clear mezzo-forte
const SLOWEST = 1000;
const NOTE_CODES = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'];
const FIRST_C = 40; // middle C

const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

export function start(app) {
  const ui = createUI();
  ui.setState('loading');
  const sound = createSound();
  const film = app.mods.camera?.cameraAt ? app.mods.camera : app.mods.storyboard;

  let mode = 'loading';
  let harness = null, player = null, explorer = null, floor = null, budget = null;
  let epoch = 0; // bumps whenever sounds still on their way no longer belong
  let filmStart = 0, filmWall = 0, filmT = 0;
  let readyAt = 0, tau = 0, last = 0;
  let base = FIRST_C;
  const frames = [];

  const setMode = (m) => {
    mode = m;
    ui.setState(m);
  };

  // ---------------------------------------------------------------- the soundtrack, in a worker
  const camera = new Float32Array(DURATION * 100 * 3);
  for (let i = 0; i < DURATION * 100; i++) camera.set(film.cameraAt(i / 100).position, i * 3);
  const { started: soundStarted, finished: soundtrack } = sound.renderFilm(camera);

  // ---------------------------------------------------------------- the world
  const timings = {};
  const areaTimes = {};
  const stamp = (name) => { timings[name] = Math.round(performance.now()); };
  soundtrack.then(() => stamp('soundtrack'));

  async function load() {
    stamp('start');
    await Promise.race([soundStarted, new Promise((resolve) => setTimeout(resolve, 1500))]);
    stamp('soundStarted');
    const areas = stageAreas(app.areas, { onArea: (name, ms) => { areaTimes[name] = ms; } });
    harness = await app.createHarness({ canvas: ui.canvas, width: 1080, height: 1350, areas, onProgress: (p) => stamp(`built${Math.round(p * 100)}`) });
    stamp('harness');
    const { score } = harness.ctx;

    // in explore mode the visitor is the pianist: the child sits with hands in lap, and the city
    // is told that no score is being played
    const restTau = score.tauNextPhrase + 9.9;
    const restT = harness.time.filmTime(restTau);
    for (const part of harness.parts) {
      const update = part.update;
      if (!update) continue;
      if (part.name === 'reveal') {
        // (and the parent's little screen is redrawn five times a second, not every other frame:
        // each redraw poses the child twice)
        part.update = (s) => update(mode === 'explore' ? { ...s, t: restT, frame: Math.round(restT * 60), tau: restTau }
          : mode === 'film' ? { ...s, frame: s.frame - (s.frame % 12) } : s);
      } else if (part.name === 'city') {
        part.update = (s) => update(mode === 'explore' ? { ...s, freeplay: true, strikes: player?.live?.strikes } : s);
      }
    }

    // draw once at points all along the film, so nothing has to be compiled while it plays
    harness.setResolutionScale(0.5, { automatic: false });
    await compilePrivateScenes(harness, [37, 40, 43, 46]); // the phone has to be in view
    stamp('private');
    for (const t of [1.2, 3, 7, 11, 16, 21, 25, 31, 38, 43, 47.5]) {
      harness.setResolutionScale(0.5, { automatic: false });
      harness.renderLive({ t });
      await nextPaint();
      stamp(`warm${t}`);
    }
    stamp('warm');
    floor = await buildFloor(harness);
    stamp('floor');
    player = createPlayer(harness);
    explorer = createExplorer({ harness, layout: harness.ctx.layout, floor, sensor: film.SENSOR?.height ?? 36 });
    await soundtrack;

    budget = createBudget(harness);
    harness.setResolutionScale(1, { automatic: false });
    harness.renderLive({ t: 0 });
    await nextPaint();
    harness.renderLive({ t: 0 });
    readyAt = performance.now();
    setMode('idle');
    prepareNotes();
  }

  /** Synthesise ahead of the visitor: the film's first note, the pedals, the keys, then the rest. */
  function prepareNotes() {
    sound.startWorkers();
    const plain = (note, vel = VELOCITY) => sound.wantNote({ note, vel, soft: false, sustain: false });
    const hero = harness.ctx.score.notes[0];
    plain(hero.note, hero.vel);
    for (const name of ['sustain', 'soft']) for (const down of [true, false]) sound.wantPedal({ name, down });
    for (let i = 0; i < NOTE_CODES.length; i++) plain(base + i);
    for (let i = 0; i < NOTE_CODES.length; i++) sound.wantNote({ note: base + i, vel: VELOCITY, soft: true, sustain: false });
    const rest = Array.from({ length: 88 }, (_, i) => i + 1).sort((a, b) => Math.abs(a - 48) - Math.abs(b - 48));
    for (const note of rest) plain(note);
  }

  // ---------------------------------------------------------------- the played piano's clock
  let segments = [{ time: 0, tau: 0, rate: 1 }];
  let dial = 0; // 0 = real time .. 1 = 1000 times slower
  let lnRate = 0;
  const tauAt = (time) => {
    let s = segments[0];
    for (const c of segments) if (c.time <= time) s = c;
    return s.tau + (time - s.time) * s.rate;
  };
  function setClock(time, value, rate) {
    segments.push({ time, tau: value, rate });
    if (segments.length > 8) segments.shift();
    sound.clock(time, value, rate);
  }
  const rateNow = () => segments[segments.length - 1].rate;
  const pianoNow = () => tauAt(sound.context.currentTime);
  function setDial(u) {
    dial = Math.min(1, Math.max(0, u));
    ui.setDial(dial);
  }

  // ---------------------------------------------------------------- playing
  const held = new Map(); // source (a computer key or a pointer) -> note being held
  const pedals = { sustain: new Set(), soft: new Set() };
  const down = { sustain: false, soft: false };

  function press(note, source) {
    if (mode !== 'explore' || held.has(source) || note < 1 || note > 88) return;
    const params = { note, vel: VELOCITY, soft: down.soft, sustain: down.sustain };
    const rec = { note, event: null, voice: 0, released: false };
    held.set(source, rec);
    const mine = epoch;
    const begin = (info) => {
      if (!info || mine !== epoch) return;
      rec.event = player.noteOn(note, VELOCITY, pianoNow(), rateNow(), params.soft);
      rec.voice = sound.voice(info, rec.event.tau);
      if (rec.released) lift(rec);
    };
    const have = sound.haveNote(params);
    const exact = sound.wantNote(params, true);
    if (have) begin(have);
    else exact.then(begin);
  }

  function lift(rec) {
    if (!rec.event) return;
    player.noteOff(rec.event, pianoNow());
    sound.release(rec.voice, rec.event.off);
  }

  function release(source) {
    const rec = held.get(source);
    if (!rec) return;
    held.delete(source);
    rec.released = true;
    lift(rec);
  }

  function pedal(name, source, on) {
    if (on) pedals[name].add(source);
    else pedals[name].delete(source);
    const is = pedals[name].size > 0;
    if (is === down[name]) return;
    down[name] = is;
    ui[name].classList.toggle('on', is);
    if (mode !== 'explore') return;
    const now = pianoNow();
    player.pedal(name, is, now);
    if (name === 'sustain') sound.pedal(now, is);
    const mine = epoch;
    sound.wantPedal({ name, down: is }, true).then((info) => {
      if (info && mine === epoch) sound.voice(info, pianoNow() + 0.005 * rateNow());
    });
    // have the sound of these keys under this pedal ready before they are struck
    if (is) for (let i = 0; i < NOTE_CODES.length; i++) {
      sound.wantNote({ note: base + i, vel: VELOCITY, soft: down.soft, sustain: down.sustain }, true);
    }
  }

  function releaseAll() {
    for (const source of [...held.keys()]) release(source);
    for (const name of ['sustain', 'soft']) for (const source of [...pedals[name]]) pedal(name, source, false);
  }

  // ---------------------------------------------------------------- modes
  function startFilm() {
    sound.unlock();
    budget.refresh();
    filmStart = sound.playFilm();
    filmWall = performance.now() + 100;
    filmT = 0;
    setMode('film');
  }

  function replay() {
    if (mode === 'loading') return;
    releaseAll();
    epoch++;
    sound.silence();
    player.leave();
    startFilm();
  }

  function enterExplore(t) {
    if (mode === 'loading' || mode === 'explore') return;
    sound.unlock();
    if (t < DURATION) sound.stopFilm(0.5);
    epoch++;
    budget.refresh();
    const from = harness.cameraAt(t % DURATION);
    explorer.fromPose(from);
    tau = harness.time.tau(t);
    const ringing = player.enter(tau);
    segments = []; // the clock starts here and now; nothing before it
    lnRate = 0;
    setClock(sound.context.currentTime, tau, 1);
    setMode('explore');
    // what the film struck last goes on sounding
    const mine = epoch;
    for (const e of ringing.slice(-6)) {
      sound.wantNote({ note: e.note, vel: e.vel, soft: e.soft, sustain: false }, true).then((info) => {
        if (!info || mine !== epoch) return;
        const id = sound.voice(info, e.tau);
        if (e.off < Infinity) sound.release(id, e.off);
      });
    }
  }

  // ---------------------------------------------------------------- one animation frame
  let roomSent = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (mode === 'film') {
      const audio = sound.context?.state === 'running';
      const t = audio ? sound.heard() - filmStart : (now - filmWall) / 1000;
      filmT = Math.max(filmT, t, 0);
      if (filmT >= DURATION) {
        enterExplore(DURATION);
        return;
      }
      budget.draw({ t: filmT });
    } else if (mode === 'explore') {
      const want = -dial * Math.log(SLOWEST);
      if (Math.abs(want - lnRate) > 1e-4) {
        lnRate += (want - lnRate) * (1 - Math.exp(-dt / 0.18));
        if (Math.abs(want - lnRate) < 2e-4) lnRate = want;
        const time = sound.context.currentTime;
        setClock(time, tauAt(time), Math.exp(lnRate));
      }
      tau = Math.max(tau, tauAt(sound.heard()));
      const pose = explorer.update(dt);
      const room = explorer.room;
      if (Math.abs(room - roomSent) > 0.005 && sound.worklet) {
        roomSent = room;
        sound.room(1 - 0.3 * room, 0.11 + 0.44 * room);
      }
      budget.draw({ t: 0, tau, rate: rateNow(), camera: pose });
    } else return;
    frames.push(dt);
    if (frames.length > 120) frames.shift();
  }
  requestAnimationFrame((now) => {
    last = now;
    requestAnimationFrame(frame);
  });

  // ---------------------------------------------------------------- pointer
  const pointers = new Map();
  const at = (e) => {
    const r = ui.canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2];
  };
  let idleTimer = 0;
  const wake = () => {
    if (mode !== 'film') return;
    ui.explore.classList.remove('off');
    ui.canvas.classList.remove('still');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (mode !== 'film') return;
      ui.explore.classList.add('off');
      ui.canvas.classList.add('still');
    }, 2000);
  };

  ui.frame.addEventListener('click', (e) => {
    const act = e.target.closest?.('button')?.dataset.act;
    if (mode === 'idle') {
      startFilm();
      return;
    }
    if (act === 'explore') enterExplore(filmT);
    else if (act === 'replay') replay();
    else if (act === 'sustain' || act === 'soft') pedal(act, 'button', !pedals[act].has('button'));
    ui.canvas.focus({ preventScroll: true });
  });

  ui.canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'explore' || e.button > 0) return;
    ui.canvas.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, note: null };
    pointers.set(e.pointerId, p);
    if (pointers.size === 1) {
      p.note = explorer.pickNote(...at(e));
      if (p.note) press(p.note, `pointer${e.pointerId}`);
    } else {
      for (const [id, other] of pointers) {
        release(`pointer${id}`);
        other.note = null;
      }
    }
  });

  let hover = 0;
  ui.canvas.addEventListener('pointermove', (e) => {
    wake();
    if (mode !== 'explore') {
      ui.canvas.style.cursor = '';
      return;
    }
    const p = pointers.get(e.pointerId);
    if (!p) {
      const now = performance.now();
      if (now - hover > 90) {
        hover = now;
        ui.canvas.style.cursor = explorer.pickNote(...at(e)) ? 'pointer' : 'grab';
      }
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((o) => o !== p);
      const was = Math.hypot(p.x - other.x, p.y - other.y);
      const is = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (was > 4 && is > 4) {
        const mid = { clientX: (e.clientX + other.x) / 2, clientY: (e.clientY + other.y) / 2 };
        explorer.zoom(was / is, explorer.pointUnder(...at(mid)));
      }
    } else if (!p.note || Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 9) {
      if (p.note) {
        release(`pointer${e.pointerId}`);
        p.note = null;
      }
      explorer.orbit(dx, dy);
      ui.canvas.style.cursor = 'grabbing';
    }
    p.x = e.clientX;
    p.y = e.clientY;
  });

  const end = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    release(`pointer${e.pointerId}`);
    ui.canvas.style.cursor = 'grab';
  };
  ui.canvas.addEventListener('pointerup', end);
  ui.canvas.addEventListener('pointercancel', end);

  window.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (mode !== 'explore') return;
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
    const delta = e.deltaY * unit;
    if (e.target.closest?.('.dial')) {
      setDial(dial - delta * 0.0006);
      return;
    }
    const factor = Math.exp(Math.max(-0.6, Math.min(0.6, delta * (e.ctrlKey ? 0.01 : 0.0016))));
    explorer.zoom(factor, explorer.pointUnder(...at(e)));
  }, { passive: false });

  // the dial: drag up or right to stretch time, double-click for real time
  let turning = null;
  ui.dial.addEventListener('pointerdown', (e) => {
    ui.dial.setPointerCapture(e.pointerId);
    turning = { x: e.clientX, y: e.clientY };
  });
  ui.dial.addEventListener('pointermove', (e) => {
    if (!turning) return;
    setDial(dial + (e.clientX - turning.x - (e.clientY - turning.y)) / 220);
    turning = { x: e.clientX, y: e.clientY };
  });
  ui.dial.addEventListener('pointerup', () => { turning = null; });
  ui.dial.addEventListener('pointercancel', () => { turning = null; });
  ui.dial.addEventListener('dblclick', () => setDial(0));

  // ---------------------------------------------------------------- computer keyboard
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || mode === 'loading') return;
    const code = e.code;
    if (code === 'Space' || code === 'Slash') e.preventDefault(); // no scrolling, no quick-find
    if (code === 'Space') {
      if (mode === 'idle' && !e.repeat) startFilm();
      else pedal('sustain', 'key', true);
      return;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      pedal('soft', code, true);
      return;
    }
    if (e.repeat) return;
    if (code === 'KeyT') replay();
    else if (code === 'KeyE') enterExplore(mode === 'film' ? filmT : 0);
    else if (code === 'Enter' && mode === 'idle') startFilm();
    else if (code === 'ArrowLeft') base = Math.max(4, base - 12);
    else if (code === 'ArrowRight') base = Math.min(64, base + 12);
    else if (code === 'ArrowUp' && mode === 'explore') setDial(dial - 1 / 12);
    else if (code === 'ArrowDown' && mode === 'explore') setDial(dial + 1 / 12);
    else {
      const i = NOTE_CODES.indexOf(code);
      if (i >= 0) press(base + i, code);
    }
  });
  window.addEventListener('keyup', (e) => {
    const code = e.code;
    if (code === 'Space') pedal('sustain', 'key', false);
    else if (code === 'ShiftLeft' || code === 'ShiftRight') pedal('soft', code, false);
    else release(code);
  });
  window.addEventListener('blur', releaseAll);

  // ---------------------------------------------------------------- for tools/live-test.mjs
  window.__live = {
    get mode() { return mode; },
    get readyAt() { return readyAt; },
    timings,
    areaTimes,
    get t() { return filmT; },
    get tau() { return tau; },
    get rate() { return rateNow(); },
    get dial() { return dial; },
    get base() { return base; },
    get down() { return { ...down }; },
    get fps() {
      const s = frames.reduce((a, b) => a + b, 0);
      return s > 0 ? frames.length / s : 0;
    },
    get explorer() { return explorer; },
    get player() { return player; },
    get harness() { return harness; },
    get floor() { return floor; },
    get budget() { return budget; },
    sound,
    clearFrames: () => { frames.length = 0; },
    seek(t) {
      // skip along the film (tools only); restarts the soundtrack there is not needed for pictures
      filmT = t;
      budget?.refresh();
      filmStart = (sound.context?.currentTime ?? 0) - t;
      filmWall = performance.now() - t * 1000;
    },
  };

  load().catch((e) => console.error(e));
}
