// ---------------------------------------------------------------------------
// entry point: film render API (?render=1) and the live page
// ---------------------------------------------------------------------------
const params = new URLSearchParams(location.search);
const RENDER_MODE = params.get('render') === '1';
const OUT_W = 1080, OUT_H = 1350;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setSize(OUT_W, OUT_H, false);
const engine = makeEngine(renderer, { width: OUT_W, height: OUT_H, ss: RENDER_MODE ? 1.5 : 1.0 });
const filmCamera = makeCamera();

function filmQuality(t) {
  const cam = filmCamera(t);
  const close = cam.d < 40;
  return { film: true, ss: 1.5, samples: close ? 64 : 40, volPasses: 3, volSteps: 150, sync: true };
}

window.engineInfo = () => {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : '', floatBlend: !!gl.getExtension('EXT_float_blend'), stats: STATS };
};

function showRing(p) {
  const c = document.getElementById('ringArc');
  if (c) c.style.strokeDashoffset = String(138.2 * (1 - p));
}

// the live page reveals itself once the soundtrack is also ready (see startLive)
window.ready = engine.init((p) => showRing(p * 0.9)).then(() => { if (RENDER_MODE) document.body.classList.add('ready'); return true; });

if (RENDER_MODE) {
  document.body.classList.add('render');
  window.renderAt = (t, over) => {
    const q = Object.assign(filmQuality(t), over || {});
    engine.render(((t % LOOP) + LOOP) % LOOP, filmCamera, q);
  };
  window.renderAudio = async () => renderSoundtrack();
  window.camAt = (t) => { const c = filmCamera(t); return { d: c.d, focal: c.focal, pos: c.pos.toArray(), target: c.target.toArray(), focus: c.focus, aperture: c.aperture }; };
  // send a finished frame to the capture server as raw RGBA
  window.postFrame = async (url) => {
    const gl = renderer.getContext();
    const px = new Uint8Array(OUT_W * OUT_H * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, OUT_W, OUT_H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    await fetch(url, { method: 'POST', body: px });
  };
} else {
  startLive();
}
