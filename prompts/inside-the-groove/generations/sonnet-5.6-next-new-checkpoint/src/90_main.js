// ============================================================================
// Boot.
// ============================================================================
const PARAMS = new URLSearchParams(location.search);
const RENDER = PARAMS.has('render');

async function boot(status) {
  const canvas = document.getElementById('c');
  // live: match the pixels the canvas really covers, never more than 1080p
  const shown = Math.min(window.innerWidth, (window.innerHeight * 16) / 9) * (window.devicePixelRatio || 1);
  const outW = Number(PARAMS.get('w') || (RENDER ? 1920 : U.clamp(Math.round(shown / 2) * 2, 960, 1920)));
  const outH = Math.round((outW * 9) / 16);
  const ss = Number(PARAMS.get('ss') || (RENDER ? 1.5 : 1.0));
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: false, powerPreference: 'high-performance',
    reversedDepthBuffer: true, preserveDrawingBuffer: RENDER, stencil: false, alpha: false,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(outW, outH, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;     // the final pass writes display values
  renderer.debug.checkShaderErrors = true;
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';

  const times = [];
  let last = performance.now(), lastName = '';
  const step = async (name) => {
    const now = performance.now();
    if (name) {
      if (lastName) times.push([lastName, Math.round(now - last)]);
      last = now; lastName = name;
      status?.(name);
    }
    await new Promise((r) => setTimeout(r, 0));
  };

  await step('reading the groove');
  const data = Data.build();
  World.init(data);
  Cam.init();
  await step('pressing the vinyl');
  const pipeline = new Pipeline(renderer, { width: Math.round(outW * ss), height: Math.round(outH * ss), shadowSize: 2048, envSize: 256 });
  const stage = new Stage(renderer, pipeline);
  await stage.build(step);
  await step('first light');
  const film = new Film(renderer, pipeline, stage);
  await step('done');
  return { renderer, pipeline, stage, film, data, gpu, times, outW, outH };
}

const wavBuffer = (L, R, sr) => {
  const n = L.length, buf = new ArrayBuffer(44 + n * 8), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true); str(36, 'data'); v.setUint32(40, n * 8, true);
  const f = new Float32Array(buf, 44);
  for (let i = 0; i < n; i++) { f[2 * i] = L[i]; f[2 * i + 1] = R[i]; }
  return buf;
};

if (RENDER) {
  document.body.classList.add('render');
  let app = null;
  window.ready = boot().then((a) => {
    app = a;
    window.app = a;
    window.gpuName = a.gpu;
    return true;
  });
  window.renderAt = async (t) => { await window.ready; return app.film.renderAt(t); };
  window.renderAudio = async () => {
    await window.ready;
    const d = app.data;
    const out = Sound.render({ yL: d.yL, yR: d.yR, g0: d.g0 });
    return wavBuffer(out.L, out.R, K.FS);
  };
  window.stats = () => ({ ...City.info.counts, people: City.info.people, glows: window.app.stage.glows.size.length });
  // inspection views used while building
  window.view = async (o) => {
    await window.ready;
    const v = (a) => new THREE.Vector3(...a);
    // o.at: 'plaza:3', 'bridge:2', 'cliff:40', ... makes rec/recT offsets from that landmark
    let b = [0, 0];
    if (o.at) {
      const [kind, i] = o.at.split(':'), I = City.info;
      const list = kind === 'obs' ? [I.monuments.observatory] : I[kind];
      const near = [...list].filter(Boolean).sort((p, q) => Math.abs(p.s - o.s) - Math.abs(q.s - o.s));
      const m = near[+i || 0];
      b = [m.s, m.c];
    }
    const off = (a) => [b[0] + a[0], b[1] + a[1], a[2]];
    const pos = () => {
      let p = o.rec ? World.sc(...off(o.rec), new THREE.Vector3()) : v(o.pos);
      let q = o.recT ? World.sc(...off(o.recT), new THREE.Vector3()) : v(o.target);
      if (o.rec) p.applyMatrix4(World.recordMatrix(o.t));
      if (o.recT) q.applyMatrix4(World.recordMatrix(o.t));
      return { pos: p, target: q, fov: o.fov || 45, near: o.near || 0.4, far: 6e6 };
    };
    return app.film.renderAt(o.t, { pose: pos, samples: o.samples || 4, noText: true });
  };
} else {
  Live.start(boot);
}
