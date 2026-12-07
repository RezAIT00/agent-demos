// ============================================================================
// The live page: load, play the film in real time with sound, then explore.
// The soundtrack is rendered by a worker running the very same code as the
// video's; scratching decodes the groove geometry live in an AudioWorklet.
// ============================================================================
const Live = (() => {
  const $ = (id) => document.getElementById(id);
  const db = (d) => Math.pow(10, d / 20);
  const D2R = Math.PI / 180;

  // ------------------------------------------------------- soundtrack worker --
  const WORKER = `
  onmessage = () => {
    postMessage({ step: 'composing the song' });
    const data = Data.build();
    postMessage({ step: 'recording the soundtrack' });
    const out = Sound.render({ yL: data.yL, yR: data.yR, g0: data.g0 }, { stems: true });
    const SR = K.FS, G = Math.pow(10, out.gainDb / 20), db = (d) => Math.pow(10, d / 20);
    // seamless loops of the city and of the rain, for explore mode
    const loop = (a, b, fade, parts) => {
      const n = Math.round((b - a) * SR), f = Math.round(fade * SR), i0 = Math.round(a * SR);
      const res = [new Float32Array(n), new Float32Array(n)];
      for (let c = 0; c < 2; c++) for (const [st, g] of parts) {
        const x = st[c];
        for (let i = 0; i < n; i++) {
          let v = x[i0 + i];
          if (i < f) { const w = (i / f) * Math.PI / 2; v = v * Math.sin(w) + x[i0 + n + i] * Math.cos(w); }
          res[c][i] += v * g * G;
        }
      }
      return res;
    };
    const s = out.stems;
    const city = loop(4, 38, 2, [[s.choir, db(-14.5)], [s.chimes, db(0)], [s.wind, db(-9)], [s.crowd, db(3)]]);
    const rain = loop(50.5, 58, 1, [[s.rain, db(-19)]]);
    postMessage({ done: true, L: out.L, R: out.R, city, rain, gain: G },
      [out.L.buffer, out.R.buffer, city[0].buffer, city[1].buffer, rain[0].buffer, rain[1].buffer]);
  };`;

  function soundtrack(onStep) {
    return new Promise((resolve) => {
      try {
        const src = $('lib').textContent + WORKER;
        const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
        w.onmessage = (e) => { if (e.data.done) { w.terminate(); resolve(e.data); } else onStep(e.data.step); };
        w.onerror = (e) => { console.error('audio worker:', e.message); resolve(null); };
        w.postMessage(0);
      } catch (e) {
        console.error(e);
        resolve(null);
      }
    });
  }

  // ----------------------------------------------- stylus + phono, real time --
  // Self-contained on purpose: this function's source is also the audio worklet.
  function grooveCore(sr) {
    const OS = 8;
    return class {
      constructor() {
        this.d = null; this.g = 0; this.v = 0; this.tg = 0; this.rate = 0; this.level = 0; this.cur = 0; this.w = 0;
        this.st = [new Float64Array(5), new Float64Array(5)];
        this.ring = [new Float64Array(1024), new Float64Array(1024)];
      }
      message(m) {
        if (m.yL) { this.d = m; return; }
        if (!this.d) return;
        if (m.jump || Math.abs(m.g - this.g) > 0.25) {
          this.g = m.g; this.v = m.rate;
          for (let c = 0; c < 2; c++) { this.st[c].fill(0); this.ring[c].fill(0); this.st[c][4] = this.read(c ? this.d.yR : this.d.yL, m.g); }
        }
        this.tg = m.g; this.rate = m.rate; this.level = m.level;
      }
      cubic(a, x) {
        let i = Math.floor(x); const f = x - i, n = a.length;
        if (i < 1) i = 1; if (i > n - 3) i = n - 3;
        const p0 = a[i - 1], p1 = a[i], p2 = a[i + 1], p3 = a[i + 2];
        return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
      }
      // the same groove the picture draws, including its splice
      read(y, g) {
        const d = this.d, x = (g - d.g0) * d.FSG;
        if (x < 2) return 0;
        if (x < y.length - 3) return this.cubic(y, x);
        const span = (y.length - 4) / d.FSG + d.g0 - 3;
        const gg = 3 + (((g - 3) % span) + span) % span;
        const v = this.cubic(y, (gg - d.g0) * d.FSG);
        const w = (gg - (3 + span - 0.05)) / 0.05;
        return w > 0 ? v + (this.cubic(y, (gg - span - d.g0) * d.FSG) - v) * w : v;
      }
      process(out) {
        const d = this.d;
        if (!d || out.length < 2) return;
        const fsd = sr * OS, w0 = 2 * Math.PI * 28, kk = w0 * w0, cc = 1.8 * w0;
        const c1 = d.c1, c2 = d.c2, fir = d.fir;
        for (let n = 0; n < out[0].length; n++) {
          this.tg += this.rate / sr;
          this.v += (kk * (this.tg - this.g) + cc * (this.rate - this.v)) / sr;
          const from = this.g;
          this.g += this.v / sr;
          this.cur += (this.level - this.cur) * 0.002;
          for (let ch = 0; ch < 2; ch++) {
            const y = ch ? d.yR : d.yL, s = this.st[ch], ring = this.ring[ch];
            for (let o = 0; o < OS; o++) {
              const p = this.read(y, from + (this.g - from) * ((o + 1) / OS));
              const x = ((p - s[4]) * fsd) / d.VREF;          // velocity pickup
              s[4] = p;
              const r = (x + c1.a1 * s[0] - c1.b1 * s[1]) / c1.b0; s[0] = x; s[1] = r;     // RIAA de-emphasis
              const q = (r + c2.a1 * s[2] - c2.b1 * s[3]) / c2.b0; s[2] = r; s[3] = q;
              ring[(this.w + o) & 1023] = q / d.norm;
            }
            let acc = 0;
            const end = this.w + OS - 1;
            for (let j = 0; j < fir.length; j++) acc += fir[j] * ring[(end - j) & 1023];
            let v = acc * this.cur;
            const a = Math.abs(v);
            if (a > 0.7) v = Math.sign(v) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
            out[ch][n] = v;
          }
          this.w = (this.w + OS) & 1023;
        }
      }
    };
  }

  // An audio worklet where the browser allows one (a file:// page may only load
  // it from a data: URL), otherwise the same decoder on the main thread.
  async function grooveNode(ctx) {
    const src = `const Core = (${grooveCore.toString()})(sampleRate);
      registerProcessor('groove', class extends AudioWorkletProcessor {
        constructor() { super(); this.core = new Core(); this.port.onmessage = (e) => this.core.message(e.data); }
        process(inputs, outputs) { this.core.process(outputs[0]); return true; }
      });`;
    const urls = [
      () => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(src),
      () => URL.createObjectURL(new Blob([src], { type: 'text/javascript' })),
    ];
    for (const url of ctx.audioWorklet ? urls : []) {
      try {
        await ctx.audioWorklet.addModule(url());
        const node = new AudioWorkletNode(ctx, 'groove', { numberOfInputs: 0, outputChannelCount: [2] });
        return { kind: 'worklet', send: (m, transfer) => node.port.postMessage(m, transfer || []), connect: (to) => node.connect(to) };
      } catch (e) { /* try the next way */ }
    }
    const core = new (grooveCore(ctx.sampleRate))();
    const sp = ctx.createScriptProcessor(2048, 0, 2);
    sp.onaudioprocess = (e) => core.process([e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1)]);
    return { kind: 'script', send: (m) => core.message(m), connect: (to) => sp.connect(to), keep: sp };
  }

  // ------------------------------------------------------------- audio graph --
  async function makeAudio(snd, data) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC({ sampleRate: K.FS, latencyHint: 'interactive' });
    await ctx.resume();
    const stereo = (L, R) => {
      const b = ctx.createBuffer(2, L.length, K.FS);
      b.copyToChannel(L, 0); b.copyToChannel(R, 1);
      return b;
    };
    const a = { ctx, film: null, source: null, node: null };
    if (snd) a.film = stereo(snd.L, snd.R);
    // a soft knee at the very end so that hands on the record can never clip
    const out = ctx.createGain();
    const knee = ctx.createWaveShaper();
    knee.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = (i / 2048) - 1, a = Math.abs(x);
      return a < 0.75 ? x : Math.sign(x) * (0.75 + 0.2 * Math.tanh((a - 0.75) / 0.2));
    });
    out.connect(knee);
    knee.connect(ctx.destination);
    const explore = ctx.createGain();
    explore.gain.value = 0;
    explore.connect(out);
    a.explore = explore;
    if (snd) {
      const bed = (pair) => {
        const g = ctx.createGain(); g.gain.value = 0; g.connect(explore);
        const s = ctx.createBufferSource(); s.buffer = stereo(pair[0], pair[1]); s.loop = true; s.connect(g); s.start();
        return g;
      };
      a.city = bed(snd.city);
      a.rain = bed(snd.rain);
    }
    try {
      const node = await grooveNode(ctx);
      const { s, norm } = Rec.sections(K.FS * 8);
      const yL = data.yL.slice(), yR = data.yR.slice();
      node.send({ yL, yR, g0: data.g0, FSG: K.FSG, VREF: K.VREF, c1: s[0], c2: s[1], norm, fir: Rec.antiAlias() }, [yL.buffer, yR.buffer]);
      // the same tone shaping as the film's master
      const eq = (type, f, q, gain) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
      const chain = [eq('highpass', 30, 0.7, 0), eq('peaking', 470, 0.7, -2.2), eq('highshelf', 3200, 0.7, 3.8), eq('lowpass', 15500, 0.65, 0)];
      let prev = node;
      for (const b of chain) { prev.connect(b); prev = b; }
      prev.connect(explore);
      a.node = node;
    } catch (e) {
      console.error('live decoding unavailable:', e);
    }
    a.level = (snd ? snd.gain : 3) * db(2.2);
    a.play = () => {
      a.stop();
      if (!a.film) return null;
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = a.film; s.connect(g); g.connect(out);
      const at = ctx.currentTime + 0.08;
      s.start(at);
      a.source = { s, g };
      return at;
    };
    a.stop = () => {
      if (!a.source) return;
      const { s, g } = a.source, now = ctx.currentTime;
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + 0.15);
      s.stop(now + 0.16);
      a.source = null;
    };
    return a;
  }

  // ------------------------------------------------------------------- start --
  async function start(boot) {
    const status = $('status'), bar = document.querySelector('#bar i'), startEl = $('start');
    let steps = 0, app = null;
    const progress = (name) => {
      steps++;
      if (name && name !== 'done') status.textContent = name;
      bar.style.width = Math.min(96, (steps / 17) * 100) + '%';
    };
    // let the loading line paint, then run the soundtrack beside the build
    const sndPromise = soundtrack(progress);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    try {
      app = await boot(progress);
    } catch (e) {
      status.textContent = 'This film needs WebGL 2 on a desktop graphics card. ' + e.message;
      throw e;
    }
    const { film, stage, pipeline, renderer, data } = app;
    const canvas = renderer.domElement;
    const overlay = film.overlay;

    let N = 2;                       // sub-frames per displayed frame, adapted to the card
    const still = async () => {
      for (let i = 0; i < 6; i++) await film.renderLive(0, { pose: Cam.pose, info: () => ({}), samples: 1, shutter: 0, text: overlay.draw(0), cut: i === 0 });
    };
    await still();
    status.textContent = 'recording the soundtrack';
    const snd = await sndPromise;
    status.textContent = '';
    $('bar').hidden = true;
    startEl.hidden = false;
    window.liveReady = true;

    let mode = 'ready', audio = null, filmStart = 0, wallStart = 0, last = performance.now();
    const ex = {
      theta: 0, omega: K.OMEGA, motor: true, S: 1, target: new THREE.Vector3(), az: 0, el: 20, dist: 1e6, anim: 60, rain: 10,
      scratch: null, pending: 0, cut: true, lastDrag: 0,
    };

    // ---------------------------------------------------------- film playback
    const filmTime = () => {
      if (audio && audio.source) return audio.ctx.currentTime - filmStart - (audio.ctx.outputLatency || 0);
      return (performance.now() - wallStart) / 1000;
    };
    const playFilm = () => {
      const at = audio ? audio.play() : null;
      if (at !== null) filmStart = at;
      wallStart = performance.now() + 80;
      if (audio) { audio.explore.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.04); }
      mode = 'film';
      film.prevVP = null;
      $('explore').hidden = true;
      startEl.hidden = true;
      canvas.style.cursor = 'none';
    };
    const begin = async () => {
      if (mode !== 'ready') return;
      mode = 'starting';
      startEl.hidden = true;
      try { audio = await makeAudio(snd, data); } catch (e) { console.error(e); audio = null; }
      playFilm();
      requestAnimationFrame(frame);
    };
    startEl.addEventListener('click', begin);
    canvas.addEventListener('click', begin);

    // ------------------------------------------------------------ explore mode
    const sliderFor = (S) => Math.round((Math.log10(S) / 4) * 1000);
    const slider = $('ts');
    const showScale = () => {
      const S = ex.S;
      $('tsl').textContent = S < 1.05 ? 'real time' : `${Number(S.toPrecision(2)).toLocaleString('en-US')}× slow motion`;
    };
    slider.addEventListener('input', () => { ex.S = Math.pow(10, (slider.value / 1000) * 4); showScale(); });
    slider.addEventListener('change', () => slider.blur());
    let hintTimer = 0;
    const showHint = () => {
      $('hint').classList.remove('off');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => $('hint').classList.add('off'), 7000);
    };

    const enterExplore = (t) => {
      const p = Cam.pose(t), dir = p.target.clone().sub(p.pos).normalize();
      let T = p.target.clone();
      if (t < 41) {
        const down = dir.y < -0.02 ? -p.pos.y / dir.y : 0;
        const reach = down > 0 && down < 60000 ? down : Math.max(120, Math.abs(p.pos.y) * 2);
        T = p.pos.clone().addScaledVector(dir, reach);
        T.y = U.clamp(T.y, 0, 5000);
      }
      const o = p.pos.clone().sub(T);
      ex.target.copy(T);
      ex.dist = Math.max(14, o.length());
      ex.az = Math.atan2(o.z, o.x) / D2R;
      ex.el = U.clamp(Math.asin(U.clamp(o.y / o.length(), -1, 1)) / D2R, 3, 85);
      ex.theta = World.recordAngle(t);
      ex.omega = K.OMEGA;
      ex.motor = true;
      ex.S = 1 / TM.rate(t);
      ex.anim = Math.max(t, 0);
      ex.rain = 4 + TM.g(t);
      ex.cut = true;
      slider.value = sliderFor(ex.S);
      showScale();
      mode = 'explore';
      $('explore').hidden = false;
      startEl.hidden = true;
      canvas.style.cursor = 'grab';
      showHint();
      if (audio) {
        audio.stop();
        audio.explore.gain.setTargetAtTime(1, audio.ctx.currentTime, 0.12);
        audio.node?.send({ jump: true, g: ex.theta / K.OMEGA - TM.TAU_E, rate: 1 / ex.S, level: audio.level });
      }
    };

    const poseOf = (target, az, el, dist) => {
      const pos = target.clone().addScaledVector(Cam.dirOf(az, el), dist);
      pos.y = Math.max(pos.y, 3);
      const far = U.smooth(4.0, 5.8, Math.log10(dist));
      return { pos, target, fov: U.lerp(46, 34, far), near: U.clamp(dist * 0.012, 0.4, 12000), far: 6e6 };
    };

    // the look that belongs to a viewing distance (the film's own grades)
    const LOOKS = [[2.5, 20], [3.5, 38], [4.1, 43.8], [4.6, 47], [5.0, 50], [5.5, 53], [6.1, 58]];
    const lookFor = (dist, speed) => {
      const x = Math.log10(dist);
      let t = LOOKS[0][1];
      for (let i = 1; i < LOOKS.length; i++) {
        const [a, ta] = LOOKS[i - 1], [b, tb] = LOOKS[i];
        if (x > a) t = U.lerp(ta, tb, U.sat((x - a) / (b - a)));
      }
      const look = stage.filmLook(t);
      const metresPerFrame = (speed * World.r0) / 60;
      const streak = U.smooth(12, 300, metresPerFrame) * (1 - U.smooth(4.6, 5.3, x));
      look.high = 1 - U.smooth(3.2, 3.8, x);
      look.motes = 1 - U.smooth(3.7, 4.3, x);
      look.glowGain = 1 + 3.5 * streak - 0.55 * U.smooth(5.4, 6.0, x);
      look.cityGlow = 1 + 2.4 * streak - 0.4 * U.smooth(5.5, 6.0, x);
      look.trails = 0.9 * streak * U.smooth(2.4, 3.0, x);
      return look;
    };

    // ------------------------------------------------------------ input
    const ray = (e) => {
      const r = canvas.getBoundingClientRect(), cam = film.cam;
      const v = new THREE.Vector3(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, 0.5);
      v.applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld);
      return { o: cam.position.clone(), d: v.sub(cam.position).normalize() };
    };
    const onPlane = (e, h = 0) => {
      const { o, d } = ray(e);
      if (Math.abs(d.y) < 1e-5) return null;
      const s = (h - o.y) / d.y;
      return s > 0 && s < 4e6 ? o.addScaledVector(d, s) : null;
    };
    const handAngle = (p) => Math.atan2(p.z - World.spindle.z, p.x - World.spindle.x);
    const pointers = new Map();
    canvas.addEventListener('pointerdown', (e) => {
      if (mode !== 'explore') return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      showHint();
      if (pointers.size > 1) { ex.scratch = null; return; }
      const p = onPlane(e);
      const onRecord = p && Math.hypot(p.x - World.spindle.x, p.z - World.spindle.z) < K.R_OUTER;
      if (onRecord && ex.dist > 60000 && e.button === 0 && !e.shiftKey) {
        ex.scratch = { angle: handAngle(p), id: e.pointerId };
        ex.pending = 0;
      }
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', (e) => {
      const q = pointers.get(e.pointerId);
      if (mode !== 'explore') return;
      if (!q) { if (e.movementX || e.movementY) showHint(); return; }
      const dx = e.clientX - q.x, dy = e.clientY - q.y;
      if (pointers.size === 2) {
        const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)[1];
        const was = Math.hypot(q.x - other.x, q.y - other.y), now = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (was > 8 && now > 8) zoom({ clientX: (e.clientX + other.x) / 2, clientY: (e.clientY + other.y) / 2 }, was / now);
      } else if (ex.scratch && ex.scratch.id === e.pointerId) {
        const p = onPlane(e);
        if (p) {
          const a = handAngle(p);
          let d = a - ex.scratch.angle;
          d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
          ex.pending += d;
          ex.scratch.angle = a;
        }
      } else {
        const k = 160 / canvas.getBoundingClientRect().height;
        ex.az += dx * k * 1.4;
        ex.el = U.clamp(ex.el + dy * k * 0.9, 2.5, 86);
      }
      q.x = e.clientX; q.y = e.clientY;
    });
    const release = (e) => {
      pointers.delete(e.pointerId);
      if (ex.scratch && ex.scratch.id === e.pointerId) ex.scratch = null;
      if (mode === 'explore') canvas.style.cursor = 'grab';
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // zoom toward the point under the cursor, from the room down to the street
    const home = () => Cam.viewTarget;
    function zoom(e, factor) {
      const was = ex.dist;
      ex.dist = U.clamp(was * factor, 24, 1.9e6);
      const f = ex.dist / was;
      if (f < 1) {
        const p = onPlane(e, U.clamp(ex.target.y, 0, 70000));
        if (p && p.distanceTo(ex.target) < was * 3) ex.target.lerp(p, 1 - f);
        const floor = U.lerp(3, home().y, U.smooth(4.9, 6.1, Math.log10(ex.dist)));
        if (ex.target.y > floor) ex.target.y = U.lerp(ex.target.y, floor, Math.min(1, (1 - f) * 2));
      } else {
        const k = U.smooth(4.8, 6.1, Math.log10(ex.dist));
        ex.target.lerp(home(), Math.min(1, (f - 1) * 1.6 * k));
        if (ex.dist < 3e4) ex.el = Math.max(ex.el, Math.min(14, 3 + (Math.log10(ex.dist) - 1.2) * 4));
      }
      // street level exists where the city was built: ease toward it, and at the
      // end of the zoom come down beside a lantern street, not into a canyon
      if (ex.dist < 3000 && f < 1) {
        const m = World.recordMatrix(0, new THREE.Matrix4(), ex.theta);
        const q = ex.target.clone().applyMatrix4(m.clone().invert());
        const a = Math.atan2(q.x, q.z + World.r0), s = a * World.r0, c = Math.hypot(q.x, q.z + World.r0) - World.r0;
        const I = City.info;
        const s2 = U.clamp(s, -1500, 4500);
        let c2 = U.clamp(c, I.cA(14, s2), I.cB(1, s2)), y2 = q.y;
        if (ex.dist < 900) {
          let best = 1e9, at = c2;
          for (let j = 1; j <= 14; j++) for (const e of [I.cA(j, s2) + 5, I.cB(j, s2) - 5]) {
            if (Math.abs(e - c2) < best) { best = Math.abs(e - c2); at = e; }
          }
          c2 = at;
          y2 = 2;
          ex.el = U.lerp(ex.el, Math.max(ex.el, 27), Math.min(1, (1 - f) * 2.5));
        }
        if (s2 !== s || c2 !== c || y2 !== q.y) {
          const to = World.sc(s2, c2, y2, new THREE.Vector3()).applyMatrix4(m);
          ex.target.lerp(to, Math.min(1, (1 - f) * 2.5));
          if (ex.dist < 120) ex.target.copy(to);
        }
      }
    }
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (mode !== 'explore') return;
      const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      zoom(e, Math.exp(U.clamp(d, -240, 240) * 0.0016));
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (mode === 'ready') { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); begin(); } return; }
      if (e.code === 'Space') {
        e.preventDefault();
        if (mode === 'explore') ex.motor = !ex.motor;
      } else if (e.code === 'KeyE' && mode === 'film') {
        enterExplore(U.clamp(filmTime(), 0, 60));
      } else if (e.code === 'KeyT' && mode !== 'starting') {
        playFilm();
      }
    });

    // ------------------------------------------------------------ the loop
    // A frame that takes longer than one screen refresh waits for the next one,
    // so watch the real frame interval as well as the render time, keep well
    // inside 16 ms, and wait a while before trying more sub-frames again.
    let busyMs = 12, gapMs = 16.7, prevEnd = 0, cool = 30, slow = 0, frames = 0;
    const adapt = (ms) => {
      const end = performance.now();
      const gap = prevEnd ? Math.min(100, end - prevEnd) : 16.7;
      prevEnd = end;
      busyMs = busyMs * 0.85 + ms * 0.15;
      gapMs = gapMs * 0.9 + gap * 0.1;
      if (cool > 0) cool--;
      if (N > 1 && (busyMs > 14.5 || gapMs > 20)) {
        busyMs *= (N - 1) / N; N--; gapMs = 16.7; cool = 120;
      } else if (!cool && N < 5 && gapMs < 18 && busyMs * (N + 1) / N < 11) {
        N++; cool = 30;
      }
      // still too slow with one sub-frame: render fewer pixels
      slow = N === 1 && (busyMs > 24 || gapMs > 23) ? slow + 1 : 0;
      if (slow > 40 && pipeline.size.x > 1280) {
        pipeline.setSize(Math.round(pipeline.size.x * 0.8), Math.round(pipeline.size.y * 0.8));
        film.prevVP = null; slow = 0; busyMs = 18;
      }
    };

    async function frame() {
      const now = performance.now(), dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const a = performance.now();
      if (mode === 'film') {
        const t = U.clamp(filmTime(), 0, K.FILM);
        const motion = film.motion(t, 1 / 60);
        await film.renderLive(t, {
          pose: Cam.pose, info: () => ({}), samples: N, shutter: film.shutter(t),
          text: overlay.draw(t), motion: Math.min(motion, 30), cut: !film.prevVP,
        });
        if (t >= K.FILM - 1e-3 && mode === 'film') enterExplore(K.FILM);
      } else if (mode === 'explore') {
        await exploreFrame(dt);
      }
      adapt(performance.now() - a);
      frames++;
      requestAnimationFrame(frame);
    }

    async function exploreFrame(dt) {
      // the platter: hand on the record, or the motor spinning it up and down
      const before = ex.theta;
      if (ex.scratch) {
        const d = ex.pending;
        ex.pending = 0;
        ex.theta += d;
        ex.omega = U.lerp(ex.omega, U.clamp((d / dt) * ex.S, -6 * K.OMEGA, 6 * K.OMEGA), 0.5);
      } else {
        const goal = ex.motor ? K.OMEGA : 0;
        const tau = goal > ex.omega ? 0.34 : 0.55;
        ex.omega += (goal - ex.omega) * (1 - Math.exp(-dt / tau));
        if (!ex.motor && Math.abs(ex.omega) < 0.004) ex.omega = 0;
        ex.theta += (ex.omega / ex.S) * dt;
      }
      ex.theta = U.clamp(ex.theta, K.OMEGA * 0.004, K.OMEGA * 900);
      const dTheta = ex.theta - before, speed = dTheta / dt;
      const g = ex.theta / K.OMEGA - TM.TAU_E;
      ex.anim += dt;
      ex.rain += dt / ex.S;
      const x = Math.log10(ex.dist);

      // close up, the camera rides with the record
      const ride = 1 - U.smooth(4.2, 5.3, x);
      const turn = dTheta * ride;
      if (turn) {
        const c = Math.cos(turn), s = Math.sin(turn), o = World.spindle;
        const px = ex.target.x - o.x, pz = ex.target.z - o.z;
        ex.target.x = o.x + px * c - pz * s;
        ex.target.z = o.z + px * s + pz * c;
        ex.az += turn / D2R;
      }
      const pose = poseOf(ex.target.clone(), ex.az, ex.el, ex.dist);
      const prev = ex.prevPose;
      let motion = 0;
      if (prev) {
        const d0 = prev.target.clone().sub(prev.pos).normalize(), d1 = pose.target.clone().sub(pose.pos).normalize();
        motion = 540 / Math.tan((pose.fov * Math.PI) / 360) * (Math.acos(U.clamp(d0.dot(d1), -1, 1)) * (1 - ride) + Math.abs(ex.dist - prev.dist) / ex.dist);
        motion += (1 - ride) * Math.abs(dTheta) * 300 * (1 - U.smooth(4.8, 5.6, x));
      }
      ex.prevPose = { ...pose, dist: ex.dist };
      const look = lookFor(ex.dist, Math.abs(speed));
      const t0 = ex.anim;
      await film.renderLive(t0, {
        samples: N, shutter: 1 / 120, motion: Math.min(motion, 30), cut: ex.cut,
        pose: () => pose,
        info: (ts) => ({
          theta: ex.theta + speed * (ts - t0) * (1 - ride), g, rate: Math.abs(speed) / K.OMEGA, spin: Math.min(0.03, Math.abs(speed) / 120), ride, look, rainT: ex.rain,
        }),
      });
      ex.cut = false;

      if (audio) {
        const now = audio.ctx.currentTime;
        audio.node?.send({ g, rate: speed / K.OMEGA, level: audio.level });
        const slowness = U.smooth(1.0, 3.0, Math.log10(ex.S));
        audio.city?.gain.setTargetAtTime(0.9 * slowness * (1 - U.smooth(4.2, 5.3, x)), now, 0.2);
        audio.rain?.gain.setTargetAtTime(U.smooth(4.3, 5.6, x) * (1 - 0.9 * slowness), now, 0.2);
      }
    }

    window.liveControls = { ex, enter: enterExplore, playFilm, mode: () => mode, samples: () => N, ms: () => busyMs, frames: () => frames, audio: () => audio, filmTime };
  }

  return { start };
})();
