// main.js : boot, render hooks, and the little in-browser player
'use strict';
(async function () {
  const view = document.getElementById('view');
  SKY = new Sky();
  POST = new Post(view);
  try { await document.fonts.load('900 200px "Yu Mincho"', '一撃'); } catch (e) { /* system font fallback */ }
  const total = SHOTS.reduce((a, s) => a + s.dur, 0);
  window.TOTAL_FRAMES = total;
  window.renderFrame = renderFrame;
  window.SHOT_TABLE = () => { let at = 0; return SHOTS.map(s => { const r = { name: s.name, start: at, dur: s.dur }; at += s.dur; return r; }); };
  window.gpuName = () => {
    const gl = POST.gl, d = gl.getExtension('WEBGL_debug_renderer_info');
    return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown';
  };
  if (location.search.includes('render')) { document.body.classList.add('render'); window.ready = true; return; }

  const bar = document.getElementById('bar'), lbl = document.getElementById('lbl'), btn = document.getElementById('play');
  const snd = document.getElementById('snd');
  bar.max = total - 1;
  let frame = 0, playing = false, t0 = 0, f0 = 0;
  const show = () => { renderFrame(frame); bar.value = frame; lbl.textContent = `${shotAt(frame).s.name}  ${frame}/${total - 1}`; };
  function tick(now) {
    if (!playing) return;
    const bySound = !snd.paused && snd.currentTime > 0;
    frame = Math.floor(bySound ? snd.currentTime * FPS : f0 + (now - t0) / 1000 * FPS);
    if (frame >= total) { frame = total - 1; stop(); }
    show();
    requestAnimationFrame(tick);
  }
  function start() {
    if (frame >= total - 1) frame = 0;
    playing = true; btn.textContent = 'Pause'; f0 = frame; t0 = performance.now();
    snd.currentTime = frame / FPS; snd.play().catch(() => {});
    requestAnimationFrame(tick);
  }
  function stop() { playing = false; btn.textContent = 'Play'; snd.pause(); }
  btn.onclick = () => (playing ? stop() : start());
  bar.oninput = () => { stop(); frame = +bar.value; show(); };
  addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); btn.onclick(); }
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { stop(); frame = clamp(frame + (e.code === 'ArrowRight' ? 1 : -1), 0, total - 1); show(); }
  });
  show();
  window.ready = true;
})();
