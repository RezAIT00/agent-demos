// The live page: one soft play mark, the film in real time with its sound, then
// an explorable town. No words anywhere: drag to orbit, wheel to zoom, the thin
// bar scrubs through the strike, a click on a roof, chimney or tree plants a
// rod, Space strikes again, E explores, T replays.
import { GROUNDED, STORM } from '../strike/site.js';
import { filmCamera } from './camera.js';
import { Director, coronaSites, rodSite } from './director.js';
import { Mesh as Geo, M } from './geo/mesh.js';
import { toGeometry } from './gl/context.js';
import { terrainHeight } from './geo/distant.js';
import { lin } from './util.js';
import * as THREE from 'three';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const END = 60;

export async function start(appPromise, { restrike }) {
  const canvas = document.getElementById('c');
  const ring = document.getElementById('load');

  // ---- sound, synthesised in a worker while the town is built
  const worker = new Worker(URL.createObjectURL(new Blob([__AUDIO_WORKER__], { type: 'text/javascript' })));
  const waiting = new Map();
  let request = 0;
  worker.onmessage = (e) => { waiting.get(e.data.id)?.(e.data); waiting.delete(e.data.id); };
  const synth = (seed, objects, view) => new Promise((res) => {
    const id = ++request;
    waiting.set(id, res);
    worker.postMessage({ id, seed, objects, view });
  });
  const filmSound = synth(STORM.seed, GROUNDED, null);

  const app = await appPromise;
  const { pipe } = app;
  const filmDirector = app.director;

  // ---- state
  let mode = 'idle'; // idle | film | explore
  let t = 0;
  let playing = false;
  let clock0 = 0;
  let dirty = true;
  let objects = GROUNDED.slice();
  let sites = app.sites.slice();
  let rods = 0;
  const planted = [];
  let strikes = 0;
  const orbit = { target: [0, 30, -20], dist: 54, yaw: -0.33, pitch: -0.18, blend: 1, from: null };

  // ---- audio plumbing
  let ac = null, source = null, buffer = null;
  const toBuffer = (a) => {
    const b = ac.createBuffer(2, a.left.length, 48000);
    b.copyToChannel(a.left, 0);
    b.copyToChannel(a.right, 1);
    return b;
  };
  const stopSound = () => {
    if (source) { try { source.stop(); } catch { /* already stopped */ } source.disconnect(); source = null; }
  };
  const playSound = (from) => {
    stopSound();
    if (!ac || !buffer || from >= END - 0.05) return;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, ac.currentTime);
    g.gain.linearRampToValueAtTime(1, ac.currentTime + 0.12);
    source = ac.createBufferSource();
    source.buffer = buffer;
    source.connect(g).connect(ac.destination);
    source.start(0, from);
  };
  const run = (from) => {
    t = from;
    playing = true;
    clock0 = performance.now() / 1000 - from;
    playSound(from);
  };

  // ---- sizes: draw at up to 1920 x 1080, shrinking the internal image if needed
  let scale = 1, slow = 0, fast = 0, ema = 16.7, lastFrame = 0;
  const sizes = () => {
    const css = canvas.getBoundingClientRect().width || innerWidth;
    const outW = Math.min(1920, Math.max(480, Math.round(css * devicePixelRatio / 16) * 16));
    const outH = Math.round(outW * 9 / 16);
    return { outW, outH, w: Math.round((outW * scale) / 16) * 16, h: Math.round((outW * scale * 9) / 16) };
  };

  // ---- views
  const orbitView = () => {
    const cp = Math.cos(orbit.pitch);
    const pos = [
      orbit.target[0] + orbit.dist * Math.sin(orbit.yaw) * cp,
      orbit.target[1] + orbit.dist * Math.sin(orbit.pitch),
      orbit.target[2] + orbit.dist * Math.cos(orbit.yaw) * cp,
    ];
    pos[1] = Math.max(pos[1], terrainHeight(pos[0], pos[2]) + 1.6);
    let look = orbit.target;
    if (orbit.from && orbit.blend < 1) {
      const k = orbit.blend * orbit.blend * (3 - 2 * orbit.blend);
      look = orbit.from.map((v, i) => v + (orbit.target[i] - v) * k);
    }
    return { pos, look: look.slice(), vfov: 52, focus: orbit.dist, aperture: 0 };
  };
  const view = () => (mode === 'explore' ? orbitView() : filmCamera(t));

  let face = 0, primed = false;
  const draw = () => {
    const s = sizes();
    const faces = primed ? [face++ % 6] : [0, 1, 2, 3, 4, 5];
    primed = true;
    pipe.render(view(), {
      t: clamp(t, 0, END), width: s.w, height: s.h, outWidth: s.outW, outHeight: s.outH,
      samples: 1, envFaces: faces, quality: 0.6, cloudSteps: 18,
    });
  };

  // ---- the two controls that are ever on screen
  const play = document.createElement('button');
  play.id = 'play';
  play.className = 'btn';
  play.innerHTML = '<svg viewBox="0 0 112 112"><circle cx="56" cy="56" r="52" fill="rgba(12,12,26,0.38)" stroke="rgba(226,220,255,0.7)" stroke-width="1.5"/><path d="M45 36 L80 56 L45 76 Z" fill="rgba(236,232,255,0.92)" stroke="rgba(236,232,255,0.92)" stroke-width="5" stroke-linejoin="round"/></svg>';
  const bar = document.createElement('div');
  bar.id = 'bar';
  bar.className = 'gone';
  bar.innerHTML = '<i></i><b></b><u></u>';
  document.body.append(play, bar);
  const showBar = () => {
    const p = `${(clamp(t / END, 0, 1) * 100).toFixed(2)}%`;
    bar.children[1].style.width = p;
    bar.children[2].style.left = p;
  };

  // ---- transitions
  const filmFrom = () => {
    if (!filmBuffer) return;
    mode = 'film';
    strikes++;
    // the film is the film: planted rods are taken down again
    for (const mesh of planted) {
      pipe.scene.remove(mesh);
      pipe.chunks.splice(pipe.chunks.indexOf(mesh), 1);
      mesh.geometry.dispose();
    }
    planted.length = 0;
    objects = GROUNDED.slice();
    sites = app.sites.slice();
    rods = 0;
    app.director = filmDirector;
    pipe.setDirector(filmDirector);
    buffer = filmBuffer;
    play.classList.add('gone');
    bar.classList.add('gone');
    canvas.style.cursor = 'none';
    run(0);
  };
  const explore = () => {
    if (mode === 'explore') return;
    const v = view();
    const d = [v.pos[0] - orbit.target[0], v.pos[1] - orbit.target[1], v.pos[2] - orbit.target[2]];
    orbit.dist = clamp(Math.hypot(...d), 8, 700);
    orbit.yaw = Math.atan2(d[0], d[2]);
    orbit.pitch = clamp(Math.asin(d[1] / Math.max(1e-3, Math.hypot(...d))), -0.45, 1.3);
    orbit.from = v.look.slice();
    orbit.blend = 0;
    mode = 'explore';
    play.classList.add('gone');
    bar.classList.remove('gone');
    canvas.style.cursor = 'grab';
    dirty = true;
  };

  let filmBuffer = null;
  const strike = async () => {
    explore();
    const mine = ++strikes;
    const seed = 1 + Math.floor(Math.random() * 1e6);
    const { sim, map } = restrike(seed, objects);
    const director = new Director(sim, map, sites);
    stopSound();
    buffer = null;
    app.director = director;
    pipe.setDirector(director);
    run(20);
    const a = await synth(seed, objects, orbitView());
    if (mine !== strikes || a.error) return;
    buffer = toBuffer(a);
    if (playing) playSound(t);
  };

  // ---- planting a rod: a ray against the town's simplified geometry
  const castRay = (o, d) => {
    const P = pipe.town.proxy;
    let best = Infinity;
    for (let i = 0; i < P.ni; i += 3) {
      const a = P.idx[i] * 3, b = P.idx[i + 1] * 3, c = P.idx[i + 2] * 3;
      const p = P.pos;
      const e1x = p[b] - p[a], e1y = p[b + 1] - p[a + 1], e1z = p[b + 2] - p[a + 2];
      const e2x = p[c] - p[a], e2y = p[c + 1] - p[a + 1], e2z = p[c + 2] - p[a + 2];
      const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-9) continue;
      const inv = 1 / det;
      const tx = o[0] - p[a], ty = o[1] - p[a + 1], tz = o[2] - p[a + 2];
      const u = (tx * px + ty * py + tz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
      const w = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
      if (w < 0 || u + w > 1) continue;
      const hit = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (hit > 0.2 && hit < best) best = hit;
    }
    return best < Infinity ? [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best] : null;
  };
  const plant = (x, y) => {
    const r = canvas.getBoundingClientRect();
    const nx = ((x - r.left) / r.width) * 2 - 1, ny = 1 - ((y - r.top) / r.height) * 2;
    const v = orbitView();
    const f = [v.look[0] - v.pos[0], v.look[1] - v.pos[1], v.look[2] - v.pos[2]];
    const fl = Math.hypot(...f);
    f.forEach((_, i) => (f[i] /= fl));
    const rt = [-f[2], 0, f[0]];
    const rl = Math.hypot(...rt) || 1;
    rt[0] /= rl; rt[2] /= rl;
    const up = [rt[1] * f[2] - rt[2] * f[1], rt[2] * f[0] - rt[0] * f[2], rt[0] * f[1] - rt[1] * f[0]];
    const th = Math.tan((v.vfov * Math.PI) / 360);
    const d = [0, 1, 2].map((i) => f[i] + rt[i] * nx * th * (16 / 9) + up[i] * ny * th);
    const dl = Math.hypot(...d);
    const hit = castRay(v.pos, d.map((c) => c / dl));
    if (!hit || hit[1] < 4 || rods >= 12) return;
    rods++;
    const tip = [hit[0], hit[1] + 3.2, hit[2]];
    const m = new Geo(512);
    m.use(M.COPPER, lin(0xb86a3a), 0.3, 1);
    m.tube([[hit[0], hit[1] - 0.2, hit[2]], tip], (k) => 0.09 * (1 - k * 0.75), 8);
    m.use(M.GILT, lin(0xc89a3a), 0.25);
    m.sphere([hit[0], hit[1] + 2.1, hit[2]], 0.22, 16, 12);
    const geo = toGeometry(m);
    const mesh = new THREE.Mesh(geo, pipe.gMaterial);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.userData.name = 'planted';
    pipe.scene.add(mesh);
    pipe.chunks.push(mesh);
    planted.push(mesh);
    objects = [...objects, { id: `planted${rods}`, tip, sharp: 0.9, inceptionFactor: 2.2, maxStreamer: 36 }];
    sites = [...sites, rodSite(tip, rods)];
    // back to just before the race, so the new point is seen to glow
    if (t > 34 || t < 24) { t = 31; playing = false; stopSound(); }
    const director = new Director(app.director.sim, app.director.map, sites);
    app.director = director;
    pipe.setDirector(director);
    dirty = true;
  };

  // ---- input
  play.addEventListener('click', () => {
    if (!ac) ac = new AudioContext({ sampleRate: 48000 });
    ac.resume();
    if (!filmBuffer) filmBuffer = toBuffer(film);
    buffer = filmBuffer;
    filmFrom();
  });

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'explore') return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    orbit.yaw -= dx * 0.005;
    orbit.pitch = clamp(orbit.pitch + dy * 0.004, -0.45, 1.3);
    orbit.blend = 1;
    dirty = true;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (drag && drag.moved < 5) plant(e.clientX, e.clientY);
    drag = null;
    if (mode === 'explore') canvas.style.cursor = 'grab';
  });
  canvas.addEventListener('wheel', (e) => {
    if (mode !== 'explore') return;
    e.preventDefault();
    orbit.dist = clamp(orbit.dist * Math.exp(e.deltaY * 0.0011), 6, 700);
    dirty = true;
  }, { passive: false });

  let scrubbing = false;
  const scrub = (e) => {
    const r = bar.getBoundingClientRect();
    t = clamp((e.clientX - r.left) / r.width, 0, 1) * END;
    playing = false;
    stopSound();
    dirty = true;
  };
  bar.addEventListener('pointerdown', (e) => { scrubbing = true; bar.setPointerCapture(e.pointerId); scrub(e); });
  bar.addEventListener('pointermove', (e) => { if (scrubbing) scrub(e); });
  bar.addEventListener('pointerup', () => { scrubbing = false; });

  addEventListener('keydown', (e) => {
    if (!ac) return;
    if (e.code === 'KeyE') explore();
    else if (e.code === 'KeyT') filmFrom();
    else if (e.code === 'Space') { e.preventDefault(); strike(); }
  });
  addEventListener('resize', () => { dirty = true; });

  const film = await filmSound;
  ring.remove();
  if (film.error) throw new Error(film.error);
  draw();

  // ---- the loop
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = lastFrame ? now - lastFrame : 16.7;
    lastFrame = now;
    if (playing) {
      // follow the audio's clock, which is what the ear hears
      t = performance.now() / 1000 - clock0;
      if (t >= END) {
        t = END;
        playing = false;
        if (mode === 'film') explore();
      }
    }
    if (orbit.blend < 1 && mode === 'explore') { orbit.blend = Math.min(1, orbit.blend + dt / 900); dirty = true; }
    if (!playing && !dirty) return;
    // adapt the internal resolution to hold the frame rate
    if (playing && dt < 200) {
      ema += (dt - ema) * 0.08;
      slow = ema > 22 ? slow + dt : 0;
      fast = ema < 17.6 ? fast + dt : 0;
      if (slow > 700 && scale > 0.45) { scale = Math.max(0.45, scale * 0.84); slow = 0; }
      if (fast > 5000 && scale < 1) { scale = Math.min(1, scale * 1.12); fast = 0; }
    }
    dirty = false;
    draw();
    if (mode === 'explore') showBar();
  };
  requestAnimationFrame(frame);

  // for automated checks
  window.live = {
    get mode() { return mode; }, get t() { return t; }, get scale() { return scale; }, get playing() { return playing; },
    get rods() { return rods; }, seek: run, explore, strike, plant,
    get winner() { const s = app.director.sim; return { id: s.winner?.id ?? s.winner, end: s.attachPoint ?? null, filmAttach: +app.director.filmAttach.toFixed(2) }; },
  };
}
