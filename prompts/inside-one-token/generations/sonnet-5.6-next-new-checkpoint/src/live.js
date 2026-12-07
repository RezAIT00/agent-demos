// The live page: the film with its sound, then the city to wander through.
import * as THREE from 'three';
import { DURATION } from './times.js';
import { AVENUE_END, layerY, lensY, SHAFT_R, ROOF_Y, spireHeight, DECK0, DECK_STEP, BEAM_LIFT } from './world/constants.js';
import { bezier } from './world/beams.js';
import { fmtPct, tokenDisplay } from './world/text.js';
import { DEPTH } from './render/glsl.js';
import { FF } from './model/engine.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const word = (s) => tokenDisplay(s);

const HTML = `
<div id="title" class="veil">
  <h1>Inside One Token</h1>
  <p>A real 7.4-million-parameter language model, built as a city, choosing one word.</p>
  <button id="play">Click to play</button>
  <div class="small">sound on · <span class="key">E</span> to skip straight to exploring</div>
</div>
<div id="hud" hidden>
  <div id="say">
    <div id="answer"></div>
    <form id="form" autocomplete="off">
      <input id="text" type="text" spellcheck="false" placeholder="Type a sentence and press Enter" maxlength="900">
    </form>
  </div>
  <div id="help">
    <div><span class="key">drag</span> orbit <span class="key">wheel</span> zoom to the cursor <span class="key">right-drag</span> pan</div>
    <div><span class="key">1</span>–<span class="key">8</span> layers <span class="key">C</span> Crown <span class="key">L</span> Lexicon <span class="key">F</span> fly</div>
    <div><span class="key">G</span> write the next word <span class="key">T</span> replay the film <span class="key">Space</span> pause</div>
    <div class="dim">hover a beam · click a neuron tower</div>
  </div>
  <div id="mode"></div>
</div>
<div id="tip" hidden></div>
<div id="card" hidden></div>
`;

export function startLive(app) {
  const { canvas, pipeline, city, camera, shared, film, labels } = app;
  document.body.insertAdjacentHTML('beforeend', HTML);
  const $ = (id) => document.getElementById(id);

  const state = {
    mode: 'title', t: 0, paused: false, clock: 4, frame: 0, still: 0, scale: 0.85, fly: false, exposure: 1.8,
    tween: null, target: new THREE.Vector3(600, 700, -80), keys: new Set(), mouse: { x: -1, y: -1, moved: 0, down: 0 },
    lastView: new Float32Array(32), ms: 16, scaleAt: 0, raisedAt: -1e9, holdUntil: 0,
  };
  app.live = state;

  // ------------------------------------------------------------ sound
  let audioCtx = null, source = null, startAt = 0;
  const wav = app.audioPromise = app.renderAudio();
  const stopSound = () => { if (source) { source.onended = null; try { source.stop(); } catch { /* already stopped */ } source = null; } };
  async function playSound(from = 0) {
    audioCtx ??= new AudioContext({ sampleRate: 48000 });
    await audioCtx.resume();
    const pcm = await wav;
    if (!app.audioBuffer) {
      app.audioBuffer = audioCtx.createBuffer(2, pcm.left.length, pcm.sampleRate);
      app.audioBuffer.copyToChannel(pcm.left, 0);
      app.audioBuffer.copyToChannel(pcm.right, 1);
    }
    stopSound();
    source = audioCtx.createBufferSource();
    source.buffer = app.audioBuffer;
    source.connect(audioCtx.destination);
    startAt = audioCtx.currentTime + 0.04 - from;
    source.start(audioCtx.currentTime + 0.04, from);
  }

  // ------------------------------------------------------------ size
  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cw = window.innerWidth, ch = window.innerHeight;
    if (state.mode !== 'explore') {                 // the film is composed at 16:9
      if (cw / ch > 16 / 9) cw = Math.round(ch * 16 / 9); else ch = Math.round(cw * 9 / 16);
    }
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    canvas.style.left = Math.round((window.innerWidth - cw) / 2) + 'px';
    canvas.style.top = Math.round((window.innerHeight - ch) / 2) + 'px';
    const k = Math.min(dpr, 1920 / cw, 1200 / ch);
    state.out = [Math.max(320, Math.round(cw * k)), Math.max(180, Math.round(ch * k))];
    state.still = 0;
  }
  window.addEventListener('resize', layout);

  // ------------------------------------------------------------ views
  const focus = () => city.focusTower;
  const around = (r, a, y) => new THREE.Vector3(focus().x + r * Math.cos(a), y, focus().z + r * Math.sin(a));
  function flyTo(pos, target, seconds = 1.8) {
    state.tween = { p0: camera.position.clone(), t0: state.target.clone(), p1: pos, t1: target, u: 0, seconds };
    state.fly = false;
    $('mode').textContent = '';
  }
  const layerView = (l) => (l === 7                     // the top floor sits just under the roof
    ? flyTo(around(78, 0.62, lensY(l) - 1), around(8, 0.62, lensY(l) - 14))
    : flyTo(around(112, 0.62, lensY(l) + 20), around(8, 0.62, lensY(l) - 20)));
  function crownView() {
    const id = city.data.final.ids[0];
    const [x, z] = city.layout[id];
    const top = ROOF_Y + spireHeight(city.data.final.probs[0]);
    flyTo(new THREE.Vector3(x + 90, top + 10, z + 300), new THREE.Vector3(x + 10, ROOF_Y + 170, z));
  }
  function lexiconView() {
    const [x, z] = city.layout[city.data.ids[city.data.focus]];
    flyTo(new THREE.Vector3(x + 46, 44, z + 70), new THREE.Vector3(x - 6, 14, z));
  }
  function overview(seconds = 2.2) {
    const a = city.towers[0], b = focus();
    const mid = new THREE.Vector3((a.x + b.x) / 2, 690, (a.z + b.z) / 2);
    const d = Math.max(2050, 1150 + (b.x - a.x) * 0.85);
    flyTo(new THREE.Vector3(mid.x + d * 0.46, 760 + d * 0.16, mid.z + d * 0.87), mid, seconds);
  }

  // ------------------------------------------------------------ explore mode
  function explore(fromFilm) {
    if (state.mode === 'explore') return;
    stopSound();
    state.mode = 'explore';
    $('title').hidden = true;
    $('hud').hidden = false;
    state.paused = false;
    state.clock = fromFilm ? state.t : 8;
    if (fromFilm && state.t > 1) {
      film.camera(state.t, camera);
      const d = new THREE.Vector3(); camera.getWorldDirection(d);
      state.target.copy(camera.position).addScaledVector(d, clamp(camera.position.y * 1.2, 60, 3200));
      if (state.t >= DURATION - 0.05) state.target.set(620, 700, -80);
    } else {
      camera.position.set(2750, 900, 1750);
      state.target.set(650, 650, -80);
    }
    camera.fov = 46;
    layout();
    pipeline.historyValid = false;
    answer(city.data);
  }

  async function replay() {
    $('card').hidden = true; $('tip').hidden = true;
    state.fly = false; state.tween = null;
    shared.uLayerGain.value.fill(1);
    city.beams.uniforms.uHover.value.set(0, 0, 0, 0);
    if (app.result !== app.filmResult) { app.result = app.filmResult; city.setData(app.filmResult); indexBeams(); }
    state.mode = 'film'; state.t = 0; state.paused = false;
    $('hud').hidden = true; $('title').hidden = true;
    layout();
    pipeline.historyValid = false;
    await playSound(0);
  }

  // ------------------------------------------------------------ the sentence box
  function answer(data, extra = '') {
    const top = data.final.ids.slice(0, 5).map((id, i) =>
      `<span class="${i ? '' : 'best'}">${esc(word(labels[id]))} <b>${fmtPct(data.final.probs[i])}</b></span>`).join('');
    const tail = data.tokens.slice(-14).join('').replace(/\n/g, ' ');
    $('answer').innerHTML = `<div class="tail">…${esc(tail)}<i>▍</i></div><div class="next">next word ${top}</div>${extra}`;
  }
  let busy = false;
  async function runModel(message) {
    if (busy) return;
    busy = true;
    $('answer').classList.add('busy');
    $('card').hidden = true; $('tip').hidden = true;
    city.beams.uniforms.uHover.value.set(0, 0, 0, 0);
    const t0 = performance.now();
    try {
      const result = await app.model.call(message);
      app.result = result;
      city.setData(result);
      indexBeams();
      state.still = 0; pipeline.historyValid = false;
      const seconds = (performance.now() - t0) / 1000;
      app.lastRebuild = seconds;
      answer(result.data, `<div class="dim">${result.data.n} tokens · rebuilt in ${seconds.toFixed(2)} s${result.truncated ? ' · only the last 256 tokens fit' : ''}${result.added !== null ? ` · wrote “${esc(word(labels[result.added]))}”` : ''}</div>`);
    } catch (e) {
      $('answer').innerHTML = `<div class="dim">could not run the model: ${esc(e.message)}</div>`;
    }
    $('answer').classList.remove('busy');
    busy = false;
  }
  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('text').value.trim();
    if (!text) return;
    $('text').blur();
    await runModel({ type: 'run', text });
    overview();
  });
  async function generate() {
    await runModel({ type: 'generate' });
    const f = focus();
    flyTo(new THREE.Vector3(f.x + 330, 1000, f.z + 1020), new THREE.Vector3(f.x - 160, 760, f.z), 1.4);
  }

  // ------------------------------------------------------------ picking
  const pickMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { tDepth: { value: null }, uAt: { value: new THREE.Vector2() }, uProjInv: shared.uProjInv, uReversed: shared.uReversed },
    vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float;\nuniform sampler2D tDepth; uniform vec2 uAt; ${DEPTH}\nout vec4 o;\nvoid main() { float d = texture(tDepth, uAt).r; o = vec4(isSky(d) ? -1.0 : viewDistZ(uAt, d), 0.0, 0.0, 1.0); }`,
  });
  const pickTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });
  const pickPixel = new Float32Array(4);
  const ndc = (x, y) => {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2);
  };
  // world point under the cursor (null over open sky) and the ray through it
  function under(x, y) {
    const p = ndc(x, y);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(p, camera);
    pickMat.uniforms.tDepth.value = pipeline.g.depthTexture;
    pickMat.uniforms.uAt.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
    pipeline.pass(pickMat, pickTarget);
    pipeline.renderer.readRenderTargetPixels(pickTarget, 0, 0, 1, 1, pickPixel);
    const z = pickPixel[0];
    if (z <= 0) return { point: null, ray: ray.ray, dist: Infinity };
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
    const dist = z / Math.max(0.05, ray.ray.direction.dot(fwd));
    return { point: ray.ray.at(dist, new THREE.Vector3()), ray: ray.ray, dist };
  }

  // sample points along every beam heavy enough to be drawn solid, for hovering
  let beamPoints = null, beamRecs = null;
  const SAMPLES = 11;
  function indexBeams() {
    const recs = city.beams.list.slice();
    for (const r of city.beams.rings) {
      const t = city.towers[r.q];
      recs.push({ ring: { x: t.x, z: t.z, r: r.r, y: r.y }, w: r.w, l: r.l, h: r.h, k: r.q, q: r.q });
    }
    beamPoints = new Float32Array(recs.length * SAMPLES * 3);
    const p = [0, 0, 0];
    recs.forEach((r, i) => {
      for (let s = 0; s < SAMPLES; s++) {
        const u = s / (SAMPLES - 1);
        if (r.ring) { p[0] = r.ring.x + Math.cos(u * 6.2832) * r.ring.r; p[1] = r.ring.y; p[2] = r.ring.z + Math.sin(u * 6.2832) * r.ring.r; } else bezier(r.c, u, p);
        beamPoints.set(p, (i * SAMPLES + s) * 3);
      }
    });
    beamRecs = recs;
  }
  function pickBeam(x, y, sceneDist) {
    const rect = canvas.getBoundingClientRect();
    const mx = x - rect.left, my = y - rect.top, W = rect.width, H = rect.height;
    const m = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
    let best = null, bestScore = 9;
    const sx = new Float32Array(SAMPLES), sy = new Float32Array(SAMPLES), sw = new Float32Array(SAMPLES);
    for (let i = 0; i < beamRecs.length; i++) {
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (let s = 0; s < SAMPLES; s++) {
        const o = (i * SAMPLES + s) * 3, px = beamPoints[o], py = beamPoints[o + 1], pz = beamPoints[o + 2];
        const w = m[3] * px + m[7] * py + m[11] * pz + m[15];
        sw[s] = w;
        if (w <= 0.5) continue;
        sx[s] = ((m[0] * px + m[4] * py + m[8] * pz + m[12]) / w * 0.5 + 0.5) * W;
        sy[s] = (0.5 - (m[1] * px + m[5] * py + m[9] * pz + m[13]) / w * 0.5) * H;
        if (sx[s] < minX) minX = sx[s];
        if (sx[s] > maxX) maxX = sx[s];
        if (sy[s] < minY) minY = sy[s];
        if (sy[s] > maxY) maxY = sy[s];
      }
      if (mx < minX - 9 || mx > maxX + 9 || my < minY - 9 || my > maxY + 9) continue;
      const rec = beamRecs[i];
      const bonus = 5 * Math.sqrt(rec.w) + (rec.q === city.data.focus ? 2 : 0);
      for (let s = 0; s + 1 < SAMPLES; s++) {
        if (sw[s] <= 0.5 || sw[s + 1] <= 0.5) continue;
        const dx = sx[s + 1] - sx[s], dy = sy[s + 1] - sy[s];
        const u = clamp(((mx - sx[s]) * dx + (my - sy[s]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        const d = Math.hypot(sx[s] + dx * u - mx, sy[s] + dy * u - my);
        const depth = sw[s] + (sw[s + 1] - sw[s]) * u;
        if (depth > sceneDist + 3) continue;
        const score = d - bonus + Math.min(3, depth / 900);
        if (d < 8 && score < bestScore) { bestScore = score; best = rec; }
      }
    }
    return best;
  }

  const tokenName = (p) => word(city.data.tokens[p]);
  function hover(x, y) {
    if (!beamRecs || !pipeline.size) return;
    const hit = under(x, y);
    const b = pickBeam(x, y, hit.dist);
    const tip = $('tip');
    const u = city.beams.uniforms.uHover.value;
    if (!b) { tip.hidden = true; if (u.w) { u.set(0, 0, 0, 0); state.still = 0; } return; }
    u.set(b.l * 8 + b.h, b.k + b.q * 1000, 0, 1);
    state.still = 0;
    tip.innerHTML = `<div class="dim">layer ${b.l + 1} · head ${b.h + 1}</div><div>“${esc(tokenName(b.q))}” attends to ${b.k === b.q ? 'itself' : `“${esc(tokenName(b.k))}”`}</div><div class="big">${fmtPct(b.w)}</div><div class="dim">token ${b.q + 1} → ${b.k + 1} of ${city.data.n}</div>`;
    tip.hidden = false;
    tip.style.left = Math.min(window.innerWidth - tip.offsetWidth - 12, x + 16) + 'px';
    tip.style.top = Math.min(window.innerHeight - tip.offsetHeight - 12, y + 14) + 'px';
  }

  function clickNeuron(x, y) {
    const hit = under(x, y);
    const n = city.neuronAt(hit.ray);
    const card = $('card');
    if (!n || n.t > hit.dist + 4) { card.hidden = true; return; }
    const it = n.item, id = it.l * FF + it.i;
    const snippets = (app.neurons[id] ?? []).map(([a, before, tok, after]) =>
      `<li><span class="act">${a.toFixed(2)}</span><span>${esc(before.replace(/¶/g, ' '))}<em>${esc(tok)}</em>${esc(after.replace(/¶/g, ' '))}</span></li>`).join('');
    card.innerHTML = `<button id="close" title="close">×</button><div class="dim">layer ${it.l + 1} · neuron ${it.i}</div>
      <div class="big">${it.a.toFixed(3)}</div><div class="dim">activation for “${esc(tokenName(city.data.focus))}”, after GELU</div>
      <ul>${snippets || '<li>this neuron never fired on the training text</li>'}</ul><div class="dim">strongest training snippets</div>`;
    card.hidden = false;
    $('close').onclick = () => { card.hidden = true; };
  }

  // ------------------------------------------------------------ input
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'explore') return;
    canvas.setPointerCapture(e.pointerId);
    state.mouse.down = e.button === 2 || e.shiftKey ? 2 : 1;
    state.mouse.moved = 0;
    state.mouse.x = e.clientX; state.mouse.y = e.clientY;
    state.tween = null;
    $('text').blur();
  });
  canvas.addEventListener('pointermove', (e) => {
    const dx = e.clientX - state.mouse.x, dy = e.clientY - state.mouse.y;
    state.mouse.x = e.clientX; state.mouse.y = e.clientY;
    if (state.mode !== 'explore') return;
    if (!state.mouse.down) { state.mouse.hoverAt = performance.now() + 60; return; }
    state.mouse.moved += Math.abs(dx) + Math.abs(dy);
    $('tip').hidden = true;
    const off = camera.position.clone().sub(state.target);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    if (state.mouse.down === 2) {
      const k = off.length() * 2 * Math.tan(camera.fov * Math.PI / 360) / canvas.clientHeight;
      const move = right.multiplyScalar(-dx * k).addScaledVector(up, dy * k);
      camera.position.add(move); state.target.add(move);
    } else if (state.fly) {
      const dir = state.target.clone().sub(camera.position);
      const s = new THREE.Spherical().setFromVector3(dir);
      s.theta -= dx * 0.0035; s.phi = clamp(s.phi + dy * 0.0035, 0.05, Math.PI - 0.05);
      state.target.copy(camera.position).add(dir.setFromSpherical(s));
    } else {
      const s = new THREE.Spherical().setFromVector3(off);
      s.theta -= dx * 0.005; s.phi = clamp(s.phi - dy * 0.005, 0.06, Math.PI - 0.12);
      camera.position.copy(state.target).add(off.setFromSpherical(s));
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (state.mode === 'explore' && state.mouse.down === 1 && state.mouse.moved < 5) clickNeuron(e.clientX, e.clientY);
    state.mouse.down = 0;
  });
  canvas.addEventListener('wheel', (e) => {
    if (state.mode !== 'explore') return;
    e.preventDefault();
    state.tween = null;
    const hit = under(e.clientX, e.clientY);
    // zoom about the point under the cursor, so it stays under the cursor
    const anchor = hit.point ?? hit.ray.at(clamp(camera.position.distanceTo(state.target), 50, 4000), new THREE.Vector3());
    const d = camera.position.distanceTo(anchor);
    let k = Math.exp(clamp(e.deltaY, -400, 400) * 0.0014);
    k = clamp(k, 2 / Math.max(d, 1e-3), Math.max(1, 9000 / Math.max(d, 1)));
    camera.position.sub(anchor).multiplyScalar(k).add(anchor);
    state.target.sub(anchor).multiplyScalar(k).add(anchor);
    // keep the orbit centre a sensible way ahead
    const fwd = state.target.clone().sub(camera.position);
    if (fwd.length() < 6) state.target.copy(camera.position).addScaledVector(fwd.normalize(), 6);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.target === $('text')) { if (e.key === 'Escape') $('text').blur(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); togglePause(); return; }
    if (k === 't') { replay(); return; }
    if (state.mode !== 'explore') { if (k === 'e') explore(state.mode === 'film'); return; }
    state.keys.add(k);
    if (k >= '1' && k <= '8') layerView(Number(k) - 1);
    else if (k === 'c') crownView();
    else if (k === 'l') lexiconView();
    else if (k === 'g') generate();
    else if (k === 'f') {
      state.fly = !state.fly; state.tween = null;
      $('mode').textContent = state.fly ? 'free flight · W A S D, Q down, E up, Shift faster, drag to look · F to leave' : '';
    } else if (k === 'escape') $('card').hidden = true;
    else if (k === '/') { e.preventDefault(); $('text').focus(); }
  });
  window.addEventListener('keyup', (e) => state.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => state.keys.clear());

  function togglePause() {
    state.paused = !state.paused;
    if (state.mode === 'film' && audioCtx) { if (state.paused) audioCtx.suspend(); else audioCtx.resume(); }
    state.still = 0;
  }

  $('play').addEventListener('click', async () => {
    $('play').textContent = 'preparing the sound…';
    await replay();
    $('play').textContent = 'Click to play';
  });
  canvas.addEventListener('click', () => { if (state.mode === 'title') $('play').click(); });

  // ------------------------------------------------------------ auto exposure
  let metering = false, wanted = 1.8;
  async function meter() {
    if (metering || !pipeline.bloom.length) return;
    metering = true;
    const rt = pipeline.bloom[pipeline.bloom.length - 3] ?? pipeline.bloom[pipeline.bloom.length - 1];
    const px = new Uint16Array(rt.width * rt.height * 4);
    try {
      const reading = pipeline.renderer.readRenderTargetPixelsAsync(rt, 0, 0, rt.width, rt.height, px);
      // three leaves its pack buffer bound while it waits, which would break picking
      const gl = pipeline.renderer.getContext();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      await reading;
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) {
        const lum = 0.21 * THREE.DataUtils.fromHalfFloat(px[i]) + 0.72 * THREE.DataUtils.fromHalfFloat(px[i + 1]) + 0.07 * THREE.DataUtils.fromHalfFloat(px[i + 2]);
        sum += Math.log(1e-3 + Math.max(0, lum));
      }
      const mean = Math.exp(sum / (px.length / 4));
      wanted = clamp(0.19 / Math.pow(mean + 0.004, 0.62), 1.05, 2.5);
    } catch { /* the target was resized while we waited */ }
    metering = false;
  }

  // ------------------------------------------------------------ the loop
  const exploreState = { lodBias: 0.8 };
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    state.ms = state.ms * 0.94 + (now - last) * 0.06;
    last = now;
    let exposure, caption = null, view = state, still = false;

    if (state.mode === 'film') {
      if (!state.paused && audioCtx && source) state.t = clamp(audioCtx.currentTime - startAt, 0, DURATION);
      const t = state.t;
      shared.uTime.value = t;
      film.apply(t, shared);
      camera.aspect = 16 / 9;
      const lens = film.camera(t, camera);
      exposure = lens.exposure;
      view = film.state(t);
      view.lodBias = 0.9;
      caption = film.captions.draw(t, film.chosen);
      still = state.paused;
      if (t >= DURATION) { explore(true); return; }
    } else if (state.mode === 'title') {
      shared.uTime.value = 0;
      film.apply(0, shared);
      camera.aspect = 16 / 9;
      exposure = film.camera(0, camera).exposure;
      view = film.state(0);
      still = true;
    } else {
      if (!state.paused) state.clock += dt;
      shared.uTime.value = state.clock;
      shared.uFire.value.fill(-100);
      shared.uForestFire.value.fill(-100);
      city.setProgress(() => 1);
      city.uHook.value = 1; city.uCrown.value = 1; city.uLex.value.z = -1000;
      // from far out the air is as clear as at the end of the film
      film.atmosphere(shared, clamp((camera.position.distanceTo(state.target) - 900) / 1500, 0, 1));
      const tw = state.tween;
      if (tw) {
        tw.u = Math.min(1, tw.u + dt / tw.seconds);
        const k = ease(tw.u);
        camera.position.lerpVectors(tw.p0, tw.p1, k);
        state.target.lerpVectors(tw.t0, tw.t1, k);
        // long hops arc outward a little
        camera.position.y += Math.sin(Math.PI * k) * Math.min(240, tw.p0.distanceTo(tw.p1) * 0.08);
        if (tw.u >= 1) state.tween = null;
      }
      if (state.fly) {
        const f = state.target.clone().sub(camera.position).normalize();
        const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
        const m = new THREE.Vector3();
        const has = (a, b) => (state.keys.has(a) || state.keys.has(b) ? 1 : 0);
        m.addScaledVector(f, has('w', 'arrowup') - has('s', 'arrowdown'));
        m.addScaledVector(r, has('d', 'arrowright') - has('a', 'arrowleft'));
        m.y += has('e', 'pageup') - has('q', 'pagedown');
        if (m.lengthSq()) {
          const speed = clamp(12 + camera.position.y * 0.1, 12, 160) * (state.keys.has('shift') ? 4 : 1);
          m.normalize().multiplyScalar(speed * dt);
          camera.position.add(m); state.target.add(m);
        }
      }
      camera.position.y = Math.max(1.2, camera.position.y);
      camera.aspect = state.out[0] / state.out[1];
      camera.up.set(0, 1, 0);
      camera.lookAt(state.target);
      exposure = state.exposure;
      view = exploreState;
      view.declutter = dt;
      still = state.paused && !tw && !state.mouse.down;
      if (state.mouse.hoverAt && now > state.mouse.hoverAt && !state.mouse.down) { state.mouse.hoverAt = 0; hover(state.mouse.x, state.mouse.y); }
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // has the view changed? a still view keeps refining, then rests
    let moved = false;
    const e = camera.matrixWorld.elements;
    for (let i = 0; i < 16; i++) { if (Math.abs(state.lastView[i] - e[i]) > 1e-5) moved = true; state.lastView[i] = e[i]; }
    if (moved || !still) state.still = 0; else state.still++;
    if (still && state.still > 48) return;

    // hold at least 40 frames a second by trading internal resolution: late frames
    // render smaller at once, on-time frames earn a step back up (and wait longer if
    // the last step did not hold)
    if (!still && state.frame > 30) {
      if (state.ms > 22.5 && state.scale > 0.5 && now - state.scaleAt > 700) {
        if (now - state.raisedAt < 4000) state.holdUntil = now + 15000;
        state.scale = Math.max(0.5, state.scale - 0.1); state.scaleAt = now;
      } else if (state.ms < 19.8 && state.scale < 1 && now - state.scaleAt > 2200 && now > state.holdUntil) {
        state.scale = Math.min(1, state.scale + 0.1); state.scaleAt = now; state.raisedAt = now;
      }
    }
    const sc = still ? 1 : state.scale;
    draw(view, exposure, caption, still, sc);
    if (state.mode === 'explore') {
      if (state.frame % 12 === 0) meter();
      state.exposure += (wanted - state.exposure) * Math.min(1, dt * 2.2);
    }
  }

  function draw(view, exposure, caption, still, sc) {
    const [ow, oh] = state.out;
    pipeline.resize(Math.round(ow * sc), Math.round(oh * sc), ow, oh);
    city.update(camera, view);
    state.frame++;
    shared.uFrame.value = state.frame % 1024;
    pipeline.prepareCamera(camera, state.still > 0 ? state.still % 64 : state.frame % 16, 64, 0, 1);
    pipeline.renderSample(city, camera);
    const blend = still && state.still > 0 ? 1 / (state.still + 1) : state.mode === 'film' ? 0.22 : 0.16;
    const tex = pipeline.temporal(camera, blend, still && state.still > 2);
    pipeline.present(tex, { exposure, bloom: 0.075, seed: state.frame, caption, grain: 0.016 });
  }

  // GPU cost of one live frame: draw the current view back to back and wait for it
  function bench(frames = 30, scale = 1) {
    camera.updateMatrixWorld();
    draw(exploreState, state.exposure, null, false, scale);
    pipeline.sync();
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) { draw(exploreState, state.exposure, null, false, scale); if (i % 5 === 4) pipeline.sync(); }
    pipeline.sync();
    const ms = (performance.now() - t0) / frames;
    state.ms = 18; state.scale = 1; state.scaleAt = performance.now(); last = performance.now();
    return ms;
  }

  indexBeams();
  layout();
  requestAnimationFrame(frame);
  // test hooks
  const seek = async (t) => { if (state.mode !== 'film') await replay(); await playSound(t); state.t = t; };
  app.ui = { bench, seek, explore, replay, layerView, crownView, lexiconView, overview, generate, runModel, hover, clickNeuron, flyTo, togglePause, under, pickBeam: (x, y) => pickBeam(x, y, under(x, y).dist), state };
}
