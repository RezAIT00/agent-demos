// ───────────────────────── the page ─────────────────────────
const PARAMS = new URLSearchParams(location.search);
const RENDER_MODE = PARAMS.has('render');
const canvas = document.getElementById('view');
const film = new Film(canvas);
const SAMPLES = +(PARAMS.get('samples') || 16);
const SCALE = +(PARAMS.get('scale') || 1.5);

let lastYield = 0;
function stepper(onProgress) {
  return async (p) => {
    onProgress(p);
    // let the ring repaint between the heavy steps
    await new Promise((r) => setTimeout(r, 0));
    lastYield = performance.now();
  };
}

if (RENDER_MODE) {
  document.body.classList.add('render');
  window.ready = (async () => {
    await film.build(stepper(() => {}));
    film.setSize(1080, 1350, SCALE);
    return true;
  })();
  window.renderAt = (t) => { film.frame(clamp(t, 0, FILM_T), { samples: SAMPLES }); };
  window.renderAudio = async () => renderSoundtrack();
  // time one interactive frame, waiting for the card to finish it
  window.bench = (t, scale) => {
    film.setSize(1080, 1350, scale);
    const probe = new Uint8Array(4);
    const wait = () => film.renderer.readRenderTargetPixels(film.ldr, 0, 0, 1, 1, probe);
    film.frame(t, {}); wait();
    const t0 = performance.now();
    for (let i = 0; i < 8; i++) { film.frame(t + i / 60, {}); wait(); }
    return (performance.now() - t0) / 8;
  };
  // free viewpoint for inspection: pose = { pos, yaw, pitch (degrees), fov, focus }
  window.renderPose = (t, p) => {
    film.frame(t, { samples: SAMPLES, pose: { pos: p.pos, yaw: p.yaw * DEG, pitch: p.pitch * DEG, roll: (p.roll || 0) * DEG, fov: p.fov || 50, focus: p.focus || 100, fnum: p.fnum || 8, shutter: 0.4 } });
  };
  window.filmInfo = () => {
    const gl = film.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      placed: film.scatter.placed, particles: film.particles.count,
      calls: film.renderer.info.render.calls, triangles: film.renderer.info.render.triangles,
      geometries: film.renderer.info.memory.geometries, textures: film.renderer.info.memory.textures,
    };
  };
  window.__film = film;
} else {
  startLive(film);
}
