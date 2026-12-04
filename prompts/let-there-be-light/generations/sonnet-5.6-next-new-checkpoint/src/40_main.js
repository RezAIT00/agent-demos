// ---------------------------------------------------------------- page: exact rendering API and live preview
window.DURATION = DURATION;
const params = new URLSearchParams(location.search);
const capturing = params.has('capture');
const canvas = document.getElementById('film');
const status = document.getElementById('status');
let renderer = null;
let queue = Promise.resolve();

async function boot() {
  const gpu = await Gpu.create();
  const scale = parseFloat(params.get('scale') || '1');
  const W = Math.round(1920 * scale / 16) * 16, H = scale === 1 ? 1080 : Math.round(1080 * scale / 8) * 8;
  canvas.width = W; canvas.height = H;
  renderer = new Renderer(gpu, canvas, { width: W, height: H });
  const t0 = performance.now();
  await renderer.init(msg => { status.textContent = msg + '…'; console.log(`[bake ${((performance.now() - t0) / 1000).toFixed(1)}s] ${msg}`); });
  status.textContent = '';
  return renderer;
}
window.ready = boot();
window.ready.catch(e => { status.textContent = String(e.message || e); console.error(e.stack || String(e)); });

// frames are rendered one at a time, in the order asked
const serial = fn => { const p = queue.then(fn); queue = p.catch(() => {}); return p; };
window.renderAt = (tSeconds, subframes = 32) => serial(async () => { await window.ready; await renderer.render(tSeconds, { subframes }); });
window.captureYUV = (tSeconds, subframes = 32) => serial(async () => {
  await window.ready;
  await renderer.render(tSeconds, { subframes, capture: true });
  return (await renderer.readYUV()).toBase64();
});
window.captureRGBA = (tSeconds, subframes = 32) => serial(async () => {
  await window.ready;
  await renderer.render(tSeconds, { subframes });
  return (await renderer.readRGBA()).toBase64();
});

// ---------------------------------------------------------------- live preview
if (!capturing) {
  const button = document.getElementById('play');
  let audio = null, source = null, startAt = 0, wall = 0, busy = false;
  window.ready.then(async () => {
    button.hidden = false;
    wall = performance.now() / 1000;
    const subs = parseInt(params.get('sub') || '1', 10);
    const loop = () => {
      requestAnimationFrame(loop);
      if (busy) return;
      busy = true;
      const t = source ? (audio.currentTime - startAt) % DURATION : (performance.now() / 1000 - wall) % DURATION;
      window.renderAt(Math.max(0, t), subs).finally(() => { busy = false; });
    };
    requestAnimationFrame(loop);
  });
  button.addEventListener('click', async () => {
    button.textContent = 'composing the score…';
    await new Promise(r => setTimeout(r, 30));
    if (!audio) audio = new AudioContext({ sampleRate: 48000 });
    await audio.resume();
    const mix = renderSoundtrack(typeof window.soundtrackCache === 'object' ? window.soundtrackCache : undefined);
    const buf = audio.createBuffer(2, mix.L.length, 48000);
    buf.copyToChannel(mix.L, 0); buf.copyToChannel(mix.R, 1);
    if (source) source.stop();
    source = audio.createBufferSource();
    source.buffer = buf; source.loop = true;
    source.connect(audio.destination);
    startAt = audio.currentTime + 0.05;
    source.start(startAt);
    button.hidden = true;
  });
}
