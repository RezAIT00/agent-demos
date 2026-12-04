// ---------------------------------------------------------------------------
// ui.js — the live page: real-time playback locked to the audio clock, scrubber
// and shot list, director / free-fly / follow cameras, slow motion, quality
// tiers, fps readout and photo mode. Interface drawn with DOM, CSS and SVG.
// ---------------------------------------------------------------------------
const LIVE_QUALITY = {
  performance: { width: 1280, height: 720, scale: 0.75, samples: 1, shadow: 1024, bgSteps: 10, aoSteps: 6, contact: false, fxaa: true, shutter: 1 / 120 },
  high: { width: 1920, height: 1080, scale: 1, samples: 1, shadow: 2048, bgSteps: 16, aoSteps: 8, contact: true, fxaa: true, shutter: 1 / 120 },
  ultra: { width: 1920, height: 1080, scale: 1.25, samples: 2, shadow: 4096, bgSteps: 24, aoSteps: 12, contact: true, fxaa: true, shutter: 1 / 120 },
};
// a paused frame in photo mode is refined to film quality
const STILL_QUALITY = Object.assign({}, LIVE_QUALITY.ultra, { scale: 1.5, samples: 8, shutter: 1 / 2000, bgSteps: 28, aoSteps: 14, fxaa: false });

const SHOT_NAMES = [
  'Orbital sunrise', 'The Dreadnought', 'The Veyl arrive', 'Opening salvo', 'Impact', 'Launch', 'Ring chase',
  'Bullet time', 'The swarm', 'Charge', 'The shot', 'Lightfall', 'Aftermath',
];

const Player = (() => {
  const S = {
    t: 0, playing: false, speed: 1, mode: 'director', quality: 'high', photo: false, muted: false,
    fps: 0, started: false, capture: false, dirty: true, note: '', soundReady: false, soundState: 'idle', still: false,
  };
  let app = null, ac = null, gain = null, buffer = null, source = null, srcT = 0, srcAC = 0;
  let last = 0, frameTimes = [], idleSince = 0, ui = {};

  // ------------------------------------------------------------------ sound
  function stopSource() {
    if (!source) return;
    source.onended = null;
    try { source.stop(); } catch (e) { /* already stopped */ }
    source.disconnect();
    source = null;
  }
  function startSource() {
    stopSource();
    if (!ac || !buffer || !S.playing || S.t >= DURATION - 0.02) return;
    source = ac.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = S.speed;
    source.connect(gain);
    source.start(0, S.t);
    srcT = S.t;
    srcAC = ac.currentTime;
  }
  async function loadSound() {
    if (S.soundState !== 'idle') return;
    S.soundState = 'composing';
    try {
      const pcm = await SOUND.render(app.battle, {
        progress: async (label, f) => {
          if (ui.progress) {
            ui.progress.style.width = Math.round(f * 100) + '%';
            ui.progressLabel.textContent = label;
          }
          await new Promise((r) => setTimeout(r, 30));
        },
      });
      buffer = ac.createBuffer(2, pcm.left.length, pcm.sampleRate);
      buffer.copyToChannel(pcm.left, 0);
      buffer.copyToChannel(pcm.right, 1);
      S.soundReady = true;
      S.soundState = 'ready';
    } catch (e) {
      console.error(e);
      S.soundState = 'failed';
      S.note = 'Sound could not be synthesised; playing silently.';
    }
    startSource();
    refresh();
  }
  function ensureAudio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC({ sampleRate: 48000 });
      gain = ac.createGain();
      gain.gain.value = S.muted ? 0 : 1;
      gain.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }

  // ------------------------------------------------------------ transport
  function seek(t) {
    S.capture = false;
    S.t = clamp(t, 0, DURATION - 1e-3);
    S.dirty = true;
    startSource();
    refresh();
  }
  function play(on = !S.playing) {
    S.capture = false;
    if (on && S.t >= DURATION - 0.02) S.t = 0;
    S.playing = on;
    S.dirty = true;
    if (on) startSource();
    else stopSource();
    refresh();
  }
  function setSpeed(v) {
    S.speed = v;
    startSource();
    refresh();
  }
  function setQuality(name) {
    if (!LIVE_QUALITY[name]) return;
    S.capture = false;
    S.quality = name;
    S.dirty = true;
    frameTimes = [];
    refresh();
  }
  function setMute(m) {
    S.muted = m;
    if (gain) gain.gain.value = m ? 0 : 1;
    refresh();
  }
  function setPhoto(on) {
    S.photo = on;
    S.dirty = true;
    S.still = false;
    document.body.classList.toggle('photo', on);
    if (on) {
      ui.toast.textContent = 'Photo mode — press H or Esc to bring the controls back';
      ui.toast.classList.remove('show');
      void ui.toast.offsetWidth;
      ui.toast.classList.add('show');
    }
    refresh();
  }
  async function begin() {
    if (S.started) return;
    S.started = true;
    ui.begin.disabled = true;
    ui.begin.textContent = 'Composing the soundtrack';
    ui.bar.parentElement.classList.add('composing');
    if (ensureAudio()) await loadSound();
    ui.start.classList.add('gone');
    S.t = 0;
    play(true);
  }

  // -------------------------------------------------------------- cameras
  const FREE = { sector: null, pos: V3(), yaw: 0, pitch: 0, focal: 28, speed: 300 };
  const ORBIT = {
    hero: { az: 0.35, el: 0.2, dist: 30, min: 11, max: 600, focal: 30, radius: 14 },
    ark: { az: 0.9, el: 0.22, dist: 2500, min: 700, max: 14000, focal: 40, radius: 700 },
    dread: { az: 2.35, el: 0.24, dist: 4800, min: 1500, max: 20000, focal: 40, radius: 1300 },
  };
  const keys = new Set();
  const sectorOf = (t) => {
    const s = shotIndex(t);
    return s === 0 ? 'dawn' : s === 6 ? 'chase' : 'fleet';
  };

  function target(mode, t, battle) {
    const sector = sectorOf(t), sim = BT.sim(t);
    if (mode === 'hero') {
      if (sector === 'chase') {
        const x = heroChaseXf(sim);
        return { p: x.p, fwd: x.v.clone().normalize() };
      }
      if (shotIndex(t) === 12) {
        const x = battle.heroAfterXf(sim);
        return { p: x.p, fwd: V3(1, 0, 0).applyQuaternion(x.q) };
      }
      if (sector === 'fleet' && sim >= GLAIVE_PLAN[0].ta && sim < GLAIVE_PLAN[0].dieAt) {
        const x = glaiveXf(0, sim);
        return { p: x.p, fwd: V3(1, 0, 0).applyQuaternion(x.q) };
      }
      return null;
    }
    if (sector !== 'fleet') return null;
    if (mode === 'ark') {
      if (sim < ARRIVE_ARK) return null;
      const x = arkXf(sim);
      return { p: x.p, fwd: V3(1, 0, 0).applyQuaternion(x.q) };
    }
    const x = dreadXf(sim);
    return { p: x.p, fwd: V3(1, 0, 0).applyQuaternion(x.q) };
  }

  const NAMES = { hero: 'The hero Glaive', ark: 'The Ark', dread: 'The Dreadnought' };

  function apply(cam, fwd, pos, focal, focusPoint, radius) {
    const right = V3().crossVectors(fwd, V3(0, 1, 0)).normalize();
    const up = V3().crossVectors(right, fwd).normalize();
    cam.pos.copy(pos);
    cam.fwd.copy(fwd);
    cam.right.copy(right);
    cam.up.copy(up);
    cam.focal = focal;
    cam.focus = null;
    cam.fstop = null;
    cam.shadowC = focusPoint;
    cam.shadowR = radius;
    cam.nearC = focusPoint;
    cam.nearR = radius * 0.35;
    cam.grade = Object.assign({}, cam.grade, { exposure: 1, autoAmt: 0.55, fade: 1, white: cam.grade.white });
  }

  function override(cam, t, battle) {
    if (S.mode === 'director') return;
    cam.free = true;   // not the film camera: no staging tricks
    if (S.mode === 'free') {
      const sector = sectorOf(t);
      if (FREE.sector !== sector) {
        // each stage has its own coordinates: restart from the director's chair
        FREE.sector = sector;
        FREE.pos.copy(cam.pos);
        FREE.yaw = Math.atan2(cam.fwd.x, cam.fwd.z);
        FREE.pitch = Math.asin(clamp(cam.fwd.y, -1, 1));
        FREE.focal = clamp(cam.focal, 22, 70);
      }
      const cp = Math.cos(FREE.pitch);
      const fwd = V3(Math.sin(FREE.yaw) * cp, Math.sin(FREE.pitch), Math.cos(FREE.yaw) * cp);
      const reach = clamp(cam.shadowR || 400, 60, 1600);
      apply(cam, fwd, FREE.pos, FREE.focal, FREE.pos.clone().addScaledVector(fwd, reach * 0.7), reach);
      return;
    }
    const tg = target(S.mode, t, battle);
    if (!tg) return;
    const o = ORBIT[S.mode];
    const flat = V3(tg.fwd.x, 0, tg.fwd.z);
    if (flat.lengthSq() < 1e-4) flat.set(1, 0, 0);
    flat.normalize();
    const back = flat.clone().negate().applyAxisAngle(V3(0, 1, 0), o.az);
    const offset = back.multiplyScalar(Math.cos(o.el)).add(V3(0, Math.sin(o.el), 0));
    const pos = tg.p.clone().addScaledVector(offset, o.dist);
    // look a little above the subject so it sits low in frame
    const aim = tg.p.clone().add(V3(0, o.dist * 0.05, 0));
    apply(cam, aim.sub(pos).normalize(), pos, o.focal, tg.p.clone(), o.radius);
  }

  function moveFree(dt) {
    if (S.mode !== 'free' || !keys.size) return;
    const cp = Math.cos(FREE.pitch);
    const f = V3(Math.sin(FREE.yaw) * cp, Math.sin(FREE.pitch), Math.cos(FREE.yaw) * cp);
    const r = V3().crossVectors(f, V3(0, 1, 0)).normalize();
    const v = V3();
    if (keys.has('KeyW')) v.add(f);
    if (keys.has('KeyS')) v.sub(f);
    if (keys.has('KeyD')) v.add(r);
    if (keys.has('KeyA')) v.sub(r);
    if (keys.has('KeyE')) v.y += 1;
    if (keys.has('KeyQ')) v.y -= 1;
    if (keys.has('KeyZ')) { FREE.focal = clamp(FREE.focal * (1 - dt), 14, 300); S.dirty = true; }
    if (keys.has('KeyX')) { FREE.focal = clamp(FREE.focal * (1 + dt), 14, 300); S.dirty = true; }
    if (v.lengthSq() > 0) {
      const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 5 : 1;
      FREE.pos.addScaledVector(v.normalize(), FREE.speed * boost * Math.min(dt, 0.1));
      S.dirty = true;
    }
  }
  function look(dx, dy) {
    if (S.mode === 'free') {
      const k = 0.0022 * (28 / FREE.focal);
      FREE.yaw -= dx * k;
      FREE.pitch = clamp(FREE.pitch - dy * k, -1.5, 1.5);
      S.dirty = true;
    } else if (ORBIT[S.mode]) {
      const o = ORBIT[S.mode];
      o.az -= dx * 0.006;
      o.el = clamp(o.el + dy * 0.005, -1.35, 1.35);
      S.dirty = true;
    }
  }
  function setMode(m) {
    S.capture = false;
    S.mode = m;
    if (m === 'free') FREE.sector = null;
    if (m !== 'free' && document.pointerLockElement) document.exitPointerLock();
    S.dirty = true;
    S.still = false;
    refresh();
  }
  function setFreeSpeed(v) {
    FREE.speed = clamp(v, 5, 8000);
    refresh();
  }

  // ------------------------------------------------------------- the loop
  function draw(q) {
    app.draw(S.t, q);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    if (S.capture) return;
    moveFree(dt);
    if (S.playing) {
      if (source && ac.state === 'running') S.t = srcT + Math.max(0, ac.currentTime - srcAC) * S.speed;
      else S.t += dt * S.speed;
      if (S.t >= DURATION - 1e-3) {
        S.t = DURATION - 1e-3;
        play(false);
      }
      S.dirty = true;
    }
    const q = LIVE_QUALITY[S.quality];
    if (S.dirty) {
      S.dirty = false;
      S.still = false;
      idleSince = now;
      draw(q);
      if (S.playing || keys.size) {
        frameTimes.push(now);
        while (frameTimes.length > 2 && now - frameTimes[0] > 1000) frameTimes.shift();
        if (frameTimes.length > 3) S.fps = (frameTimes.length - 1) * 1000 / (now - frameTimes[0]);
      }
      hud();
    } else if (S.photo && !S.playing && !S.still && now - idleSince > 350) {
      S.still = true;
      draw(STILL_QUALITY);
    }
    if (!S.playing && !keys.size) frameTimes = [];
  }

  // ------------------------------------------------------------ interface
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const kid of kids) n.append(kid);
    return n;
  };
  const icon = (d, fill = true) => {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    if (fill) p.setAttribute('fill', 'currentColor');
    else { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.7'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); }
    s.append(p);
    return s;
  };
  const ICONS = {
    play: 'M7 4.5v15l12.5-7.5z',
    pause: 'M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z',
    sound: 'M4 9.5v5h3.5l5 4.5V5l-5 4.5zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12',
    muted: 'M4 9.5v5h3.5l5 4.5V5l-5 4.5zM16 9.5l5 5M21 9.5l-5 5',
    photo: 'M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4zM12 10.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    list: 'M4 7h16M4 12h16M4 17h10',
  };

  const CSS = `
  #ui { position: fixed; inset: 0; pointer-events: none; font: 12px/1.35 "Segoe UI", system-ui, -apple-system, sans-serif; color: #e9e4da; letter-spacing: .01em; }
  #ui .panel { pointer-events: auto; background: linear-gradient(180deg, rgba(14,15,19,.78), rgba(9,10,13,.82)); border: 1px solid rgba(233,228,218,.13); border-radius: 6px; backdrop-filter: blur(10px); }
  #ui button { font: inherit; color: inherit; background: transparent; border: 1px solid transparent; border-radius: 4px; padding: 5px 9px; cursor: pointer; }
  #ui button:hover { background: rgba(233,228,218,.09); }
  #ui button:focus-visible, #ui input:focus-visible { outline: 2px solid #e8b165; outline-offset: 1px; }
  #ui button.on { color: #14100a; background: #e8b165; }
  #ui svg { width: 18px; height: 18px; display: block; }
  #ui .top { position: absolute; left: 16px; top: 14px; right: 16px; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  #ui .title { font-weight: 600; font-size: 12px; letter-spacing: .34em; text-transform: uppercase; text-shadow: 0 1px 6px #000; }
  #ui .sub { margin-top: 3px; color: #b9b3a8; text-shadow: 0 1px 4px #000; }
  #ui .readout { padding: 6px 10px; font-variant-numeric: tabular-nums; text-align: right; min-width: 128px; }
  #ui .readout b { font-size: 17px; font-weight: 600; }
  #ui .shots { position: absolute; left: 16px; top: 66px; padding: 5px; display: flex; flex-direction: column; width: 176px; max-height: calc(100vh - 190px); overflow: auto; }
  #ui .shots button { display: flex; gap: 9px; align-items: baseline; text-align: left; padding: 3px 8px; }
  #ui .shots button i { font-style: normal; font-variant-numeric: tabular-nums; opacity: .55; width: 14px; text-align: right; }
  #ui .shots.hidden { display: none; }
  #ui .side { position: absolute; right: 16px; top: 66px; padding: 10px; width: 192px; display: flex; flex-direction: column; gap: 10px; max-height: calc(100vh - 190px); overflow: auto; }
  #ui .label { color: #a49e93; font-size: 11px; margin-bottom: 4px; }
  #ui .seg { display: flex; flex-wrap: wrap; gap: 3px; }
  #ui .hint { color: #a49e93; font-size: 11px; }
  #ui .note { color: #f0c58a; font-size: 11px; }
  #ui .bar { position: absolute; left: 16px; right: 16px; bottom: 14px; padding: 8px 10px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  #ui .time { font-variant-numeric: tabular-nums; min-width: 86px; }
  #ui .track { position: relative; flex: 1 1 260px; height: 28px; }
  #ui .track input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; appearance: none; background: transparent; cursor: pointer; }
  #ui .track input::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: linear-gradient(90deg, #e8b165 var(--p, 0%), rgba(233,228,218,.2) var(--p, 0%)); }
  #ui .track input::-webkit-slider-thumb { appearance: none; width: 11px; height: 18px; margin-top: -7px; border-radius: 3px; background: #f4efe5; box-shadow: 0 0 0 1px rgba(0,0,0,.5); }
  #ui .track svg.ticks { position: absolute; left: 5px; right: 5px; top: 19px; width: calc(100% - 11px); height: 8px; pointer-events: none; }
  #ui input.range { width: 100%; accent-color: #e8b165; }
  .photo #ui { display: none; }
  .toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); font: 12px "Segoe UI", system-ui, sans-serif; color: #e9e4da; background: rgba(8,9,12,.8); padding: 7px 14px; border-radius: 4px; opacity: 0; pointer-events: none; }
  .toast.show { animation: toast 2.6s ease forwards; }
  @keyframes toast { 0% { opacity: 0 } 10% { opacity: 1 } 75% { opacity: 1 } 100% { opacity: 0 } }
  .start { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: 11vh; background: linear-gradient(180deg, rgba(0,0,0,.15), rgba(0,0,0,.1) 50%, rgba(0,0,0,.72)); font-family: "Segoe UI", system-ui, sans-serif; color: #f1ece2; z-index: 3; transition: opacity .6s; }
  .start.gone { opacity: 0; pointer-events: none; }
  .start h1 { margin: 0; font-weight: 300; font-size: clamp(22px, 4.2vw, 54px); letter-spacing: .38em; text-transform: uppercase; text-align: center; padding: 0 16px; }
  .start button { margin-top: 26px; font: 600 14px "Segoe UI", system-ui, sans-serif; color: #14100a; background: #e8b165; border: 0; border-radius: 4px; padding: 12px 30px; cursor: pointer; }
  .start button:disabled { background: #6f6454; color: #f1ece2; cursor: default; }
  .start .prog { margin-top: 14px; width: min(320px, 70vw); height: 3px; background: rgba(255,255,255,.16); visibility: hidden; }
  .start .prog.composing { visibility: visible; }
  .start .prog div { height: 100%; width: 0; background: #e8b165; transition: width .2s; }
  .start p { margin: 10px 0 0; font-size: 12px; color: #bdb6aa; min-height: 16px; text-align: center; padding: 0 16px; }
  @media (max-width: 900px) { #ui .shots, #ui .side { display: none; } #ui .shots.open { display: flex; } #ui .side.open { display: flex; } }
  `;

  function build() {
    document.head.append(el('style', { text: CSS }));
    const root = document.getElementById('ui');

    ui.sub = el('div', { class: 'sub' });
    ui.fps = el('b', { text: '—' });
    ui.res = el('div', { class: 'hint' });
    const readout = el('div', { class: 'panel readout', 'data-testid': 'fps' }, el('div', {}, ui.fps, document.createTextNode(' fps')), ui.res);
    root.append(el('div', { class: 'top' }, el('div', {}, el('div', { class: 'title', text: 'Lightfall at Kessra' }), ui.sub), readout));

    ui.shots = el('nav', { class: 'panel shots', 'aria-label': 'Shots' });
    ui.shotButtons = SHOT_NAMES.map((name, i) => {
      const b = el('button', { 'data-testid': 'shot-' + (i + 1), onclick: () => seek(SHOT_T[i] + 0.001) }, el('i', { text: String(i + 1) }), el('span', { text: name }));
      ui.shots.append(b);
      return b;
    });
    root.append(ui.shots);

    const seg = (label, items, onPick, prefix) => {
      const wrap = el('div', { class: 'seg' });
      const map = {};
      for (const [value, text] of items) {
        map[value] = el('button', { 'data-testid': prefix + value, text, onclick: () => onPick(value) });
        wrap.append(map[value]);
      }
      return { node: el('div', {}, el('div', { class: 'label', text: label }), wrap), map };
    };
    ui.cams = seg('Camera', [['director', 'Director'], ['free', 'Free-fly'], ['hero', 'Hero Glaive'], ['ark', 'Ark'], ['dread', 'Dreadnought']], setMode, 'cam-');
    ui.quals = seg('Quality', [['performance', 'Performance'], ['high', 'High'], ['ultra', 'Ultra']], setQuality, 'q-');
    ui.speedRange = el('input', { class: 'range', type: 'range', min: '0', max: '1000', 'data-testid': 'fly-speed', 'aria-label': 'Fly speed', oninput: (e) => setFreeSpeed(5 * Math.pow(1600, e.target.value / 1000)) });
    ui.speedLabel = el('div', { class: 'label' });
    ui.flyBox = el('div', {}, ui.speedLabel, ui.speedRange, el('div', { class: 'hint', text: 'Click the view to look with the mouse. W A S D move, Q E down and up, Shift boost, Z X zoom, wheel speed.' }));
    ui.note = el('div', { class: 'note', 'data-testid': 'note' });
    ui.side = el('div', { class: 'panel side' }, ui.cams.node, ui.flyBox, ui.note, ui.quals.node, el('div', { class: 'hint', text: 'Space play/pause · ← → seek · [ ] shots · C camera · H photo · M mute' }));
    root.append(ui.side);

    ui.playBtn = el('button', { 'data-testid': 'play', 'aria-label': 'Play or pause', onclick: () => play() });
    ui.time = el('div', { class: 'time', 'data-testid': 'time' });
    ui.scrub = el('input', { type: 'range', min: '0', max: '60000', value: '0', 'data-testid': 'scrubber', 'aria-label': 'Timeline', oninput: (e) => seek(e.target.value / 1000) });
    const NS = 'http://www.w3.org/2000/svg';
    const ticks = document.createElementNS(NS, 'svg');
    ticks.setAttribute('class', 'ticks');
    ticks.setAttribute('viewBox', '0 0 600 8');
    ticks.setAttribute('preserveAspectRatio', 'none');
    for (const s of SHOT_T) {
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', String(Math.min(599, s * 10)));
      r.setAttribute('width', '1');
      r.setAttribute('height', '6');
      r.setAttribute('fill', 'rgba(233,228,218,.45)');
      ticks.append(r);
    }
    const speeds = seg('', [['1', '1×'], ['0.25', '0.25×'], ['0.05', '0.05×']], (v) => setSpeed(+v), 'speed-');
    speeds.node.firstChild.remove();
    ui.speeds = speeds;
    ui.mute = el('button', { 'data-testid': 'mute', 'aria-label': 'Mute', onclick: () => setMute(!S.muted) });
    const listBtn = el('button', { 'data-testid': 'toggle-panels', 'aria-label': 'Show or hide panels', title: 'Panels', onclick: () => { ui.shots.classList.toggle('hidden'); ui.side.classList.toggle('open'); ui.shots.classList.toggle('open'); } }, icon(ICONS.list, false));
    const photoBtn = el('button', { 'data-testid': 'photo', 'aria-label': 'Photo mode', title: 'Photo mode (H)', onclick: () => setPhoto(true) }, icon(ICONS.photo, false));
    const fullBtn = el('button', { 'aria-label': 'Full screen', title: 'Full screen', onclick: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } }, icon(ICONS.full, false));
    root.append(el('div', { class: 'panel bar' }, ui.playBtn, ui.time, el('div', { class: 'track' }, ui.scrub, ticks), speeds.node, ui.mute, listBtn, photoBtn, fullBtn));

    ui.toast = el('div', { class: 'toast' });
    ui.begin = el('button', { 'data-testid': 'begin', text: 'Play the film', onclick: (e) => { e.stopPropagation(); begin(); } });
    ui.progress = el('div');
    ui.bar = ui.progress;
    ui.progressLabel = el('p', { text: 'Sixty seconds. Headphones help.' });
    const explore = el('p', {});
    const exploreBtn = el('button', { 'data-testid': 'explore', text: 'Explore without sound', onclick: () => { S.started = true; ui.start.classList.add('gone'); seek(7.6); } });
    exploreBtn.style.cssText = 'margin:0;background:transparent;color:#bdb6aa;padding:4px 8px;font-weight:400;font-size:12px;text-decoration:underline';
    explore.append(exploreBtn);
    ui.start = el('div', { class: 'start', 'data-testid': 'start' }, el('h1', { text: 'Lightfall at Kessra' }), ui.begin, el('div', { class: 'prog' }, ui.progress), ui.progressLabel, explore);
    document.body.append(ui.start, ui.toast);
  }

  function refresh() {
    if (!ui.playBtn) return;
    ui.playBtn.replaceChildren(icon(S.playing ? ICONS.pause : ICONS.play));
    ui.mute.replaceChildren(icon(S.muted ? ICONS.muted : ICONS.sound, false));
    for (const [k, b] of Object.entries(ui.cams.map)) b.classList.toggle('on', k === S.mode);
    for (const [k, b] of Object.entries(ui.quals.map)) b.classList.toggle('on', k === S.quality);
    for (const [k, b] of Object.entries(ui.speeds.map)) b.classList.toggle('on', +k === S.speed);
    ui.flyBox.style.display = S.mode === 'free' ? '' : 'none';
    ui.speedLabel.textContent = `Fly speed ${Math.round(FREE.speed)} m/s`;
    ui.speedRange.value = String(Math.round((1000 * Math.log(FREE.speed / 5)) / Math.log(1600)));
    hud();
  }

  function hud() {
    if (!ui.time) return;
    const i = shotIndex(S.t);
    ui.time.textContent = `${S.t.toFixed(2).padStart(5, '0')} / 60.00`;
    if (document.activeElement !== ui.scrub || S.playing) ui.scrub.value = String(Math.round(S.t * 1000));
    ui.scrub.style.setProperty('--p', (S.t / DURATION) * 100 + '%');
    ui.sub.textContent = `Shot ${i + 1} of 13 — ${SHOT_NAMES[i]}`;
    ui.shotButtons.forEach((b, k) => b.classList.toggle('on', k === i));
    ui.fps.textContent = S.playing || keys.size ? S.fps.toFixed(0) : '—';
    const q = LIVE_QUALITY[S.quality];
    ui.res.textContent = `${Math.round(q.width * q.scale)}×${Math.round(q.height * q.scale)} · ${S.playing ? 'playing' : 'paused'}`;
    let note = S.note;
    if (ORBIT[S.mode] && app && !target(S.mode, S.t, app.battle)) note = `${NAMES[S.mode]} is not on stage at this moment, so the director camera is shown.`;
    else if (ORBIT[S.mode]) note = 'Drag to orbit, wheel to move closer or further.';
    ui.note.textContent = note;
  }

  function bind() {
    const canvas = app.canvas;
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY };
      if (S.mode === 'free' && !document.pointerLockElement && canvas.requestPointerLock) {
        const r = canvas.requestPointerLock();
        if (r && r.catch) r.catch(() => {});
      }
    });
    window.addEventListener('pointerup', () => { drag = null; });
    window.addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === canvas) look(e.movementX, e.movementY);
      else if (drag) {
        look(e.clientX - drag.x, e.clientY - drag.y);
        drag = { x: e.clientX, y: e.clientY };
      }
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (S.mode === 'free') setFreeSpeed(FREE.speed * Math.exp(-e.deltaY * 0.0015));
      else if (ORBIT[S.mode]) {
        const o = ORBIT[S.mode];
        o.dist = clamp(o.dist * Math.exp(e.deltaY * 0.0012), o.min, o.max);
        S.dirty = true;
      }
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (S.mode === 'free' && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        keys.add(e.code);
        S.capture = false;
        e.preventDefault();
        return;
      }
      const i = shotIndex(S.t);
      if (e.code === 'Space') { e.preventDefault(); if (!S.started) begin(); else play(); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); seek(S.t + (e.shiftKey ? 1 / 60 : 1)); }
      else if (e.code === 'ArrowLeft') { e.preventDefault(); seek(S.t - (e.shiftKey ? 1 / 60 : 1)); }
      else if (e.code === 'BracketRight') seek(SHOT_T[Math.min(12, i + 1)] + 0.001);
      else if (e.code === 'BracketLeft') seek(SHOT_T[Math.max(0, S.t - SHOT_T[i] < 0.6 ? i - 1 : i)] + 0.001);
      else if (e.code === 'KeyH' || e.code === 'KeyP') setPhoto(!S.photo);
      else if (e.code === 'Escape' && S.photo) setPhoto(false);
      else if (e.code === 'KeyM') setMute(!S.muted);
      else if (e.code === 'KeyC') {
        const order = ['director', 'free', 'hero', 'ark', 'dread'];
        setMode(order[(order.indexOf(S.mode) + 1) % order.length]);
      }
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    window.addEventListener('blur', () => keys.clear());
  }

  return {
    state: S, free: FREE, orbit: ORBIT, seek, play, setSpeed, setQuality, setMode, setPhoto, setMute,
    init(a) {
      app = a;
      Shots.override = override;
      build();
      bind();
      S.t = 7.6;
      refresh();
      last = performance.now();
      requestAnimationFrame(frame);
    },
    // film capture: stop the live loop and drop any interactive camera
    hold() {
      S.capture = true;
      S.playing = false;
      stopSource();
    },
    override,
    // synchronous cost of one live frame at the current quality, for the tests
    benchmark(t, frames = 30) {
      const q = LIVE_QUALITY[S.quality];
      const px = new Uint8Array(4);
      const gl = app.canvas.getContext('webgl2');
      const sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      app.draw(t, q);
      sync();
      const t0 = performance.now();
      for (let i = 0; i < frames; i++) app.draw(t + i / 60, q);
      sync();
      return (performance.now() - t0) / frames;
    },
    get audio() {
      return { context: ac ? ac.state : 'none', time: ac ? ac.currentTime : 0, playing: !!source, buffer: buffer ? buffer.duration : 0 };
    },
  };
})();
