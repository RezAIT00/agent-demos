// ------------------------------------------------------------------ ?render=1 : deterministic frame API
async function setupRender(params) {
  const W = +(params.get('w') || 1920), H = +(params.get('h') || 1080), ss = +(params.get('ss') || 1.5);
  document.documentElement.classList.add('render');
  const canvas = document.getElementById('view');
  canvas.width = W; canvas.height = H;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const engine = new Engine(canvas, { width: W, height: H, ss, live: false });
  window.__engine = engine;
  window.__scenes = SCENES;
  const nOverride = params.get('n') ? +params.get('n') : undefined;
  if (params.get('notext')) engine.overlay.hidden = true;
  window.ready = (async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    if (!params.get('lazy')) await engine.compileAll();
    return true;
  })();
  window.renderAt = (t) => {
    const time = Math.min(60, Math.max(0, +t));
    engine.renderFrame(time, { samples: nOverride });
    return true;
  };
  window.renderAudio = () => renderAudio();
  // fast path for the capture tool: render, read back, post raw pixels to the local server
  const pixels = new Uint8Array(W * H * 4);
  window.captureAt = async (t, url) => {
    window.renderAt(t);
    const gl = engine.gl;
    engine.renderer.setRenderTarget(null);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    await fetch(url, { method: 'POST', body: pixels });
    return true;
  };
  window.gpuInfo = () => {
    const gl = engine.gl, d = gl.getExtension('WEBGL_debug_renderer_info');
    return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  };
  window.filmData = () => ({
    totalMs: TOTAL_MS, routeKm: ROUTE_KM, finalLine: FINAL_LINE(), knots: TIME_KNOTS,
    hops: HOPS.map((h) => ({ id: h.id, name: h.name, latency_ms: h.ms, distance_km: h.km, start_ms: h.start, end_ms: h.end, film_s: h.film, source: h.src[0], url: h.src[1], counter_at_film_time: eventAt(h.film).toFixed(3) })),
    packet: { request: PACKET.request, seq: PACKET.seq, countBefore: PACKET.countBefore, countAfter: PACKET.countAfter, ...PACKET.hex },
  });
}
