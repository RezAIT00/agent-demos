import { Engine } from './core/engine.js';
import { shotAt, loadFonts } from './timeline.js';

const q = new URLSearchParams(location.search);
try {
  const E = new Engine();
  E.samplesOverride = +(q.get('samples') || 0);
  window.__gpu = E.gpuName;
  await loadFonts();
  const inited = new Map();

  async function renderFrame(f) {
    const { shot, entry } = shotAt(f);
    if (!inited.has(shot)) { inited.set(shot, true); if (shot.init) await shot.init(E); }
    const g = E.g;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.fillStyle = '#000'; g.fillRect(0, 0, 1920, 1080);
    await shot.render(f, E, g, entry);
    g.restore();
  }
  window.renderFrame = renderFrame;
  window.renderAndPost = async (f) => {
    await renderFrame(f);
    const blob = await new Promise((r) => E.stage.toBlob(r, 'image/png'));
    await fetch('/frame?f=' + f, { method: 'POST', body: blob });
  };

  if (q.get('preview')) {
    document.body.classList.add('preview');
    E.samplesOverride = +(q.get('samples') || 8);
    const s = document.getElementById('scrub'), lab = document.getElementById('lab');
    let busy = false, want = null;
    const go = async (f) => {
      want = f; if (busy) return; busy = true;
      while (want !== null) { const x = want; want = null; lab.textContent = `frame ${x}  ${(x * 1001 / 24000).toFixed(3)}s`; await renderFrame(x); await new Promise(requestAnimationFrame); }
      busy = false;
    };
    s.oninput = () => go(+s.value);
    document.getElementById('prev').onclick = () => { s.value = +s.value - 1; go(+s.value); };
    document.getElementById('next').onclick = () => { s.value = +s.value + 1; go(+s.value); };
    s.value = q.get('f') || 0; go(+s.value);
  }
  window.__ready = true;
} catch (e) {
  console.log(e.stack || String(e));
  window.__error = String(e.stack || e);
}
