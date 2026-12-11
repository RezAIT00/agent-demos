// Entry. With ?render=1: no UI, window.ready / renderAt / grabFrame / renderAudio for capture.
// Opened normally: the live page (src/live/index.js, or the small built-in player).
import { mods, areas, BUILD } from 'virtual:grand';
import { createHarness } from './render/harness.js';

const query = new URLSearchParams(location.search);
const renderMode = query.has('render');

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  document.body.appendChild(canvas);
  return canvas;
}

function publish(harnessPromise) {
  window.ready = harnessPromise.then((h) => {
    window.__grand.harness = h;
  });
  const when = (fn) => async (...args) => fn(await harnessPromise, ...args);
  window.renderAt = when((h, t, opts) => h.renderAt(t, opts).then(() => undefined));
  window.grabFrame = when((h) => h.grabFrame());
  window.grabFramePNG = when((h, factor) => h.grabFramePNG(factor));
  window.setDebugCamera = when((h, pose) => h.setDebugCamera(pose));
  if (mods.audio?.renderAudio) window.renderAudio = when((h) => mods.audio.renderAudio(h.ctx));
}

function start() {
  window.__grand = { build: BUILD, harness: null, stats: () => window.__grand.harness?.stats() };
  if (renderMode) {
    const width = Number(query.get('w')) || 1620;
    const height = Number(query.get('h')) || 2025;
    const quality = query.get('q') === 'live' ? 'live' : 'film';
    const canvas = makeCanvas(width, height);
    canvas.style.cssText = 'max-width:100vw;max-height:100vh';
    publish(createHarness({
      canvas, quality, width, height, samples: Number(query.get('samples')) || 64, mods, areas, strict: BUILD.strict,
    }));
    return;
  }
  if (mods.live?.start) {
    // The live page owns its canvas and controls; it asks for a harness when it likes.
    mods.live.start({
      mods,
      areas,
      build: BUILD,
      createHarness: (options) => {
        const p = createHarness({ quality: 'live', width: 1080, height: 1350, mods, areas, strict: false, ...options });
        publish(p);
        return p;
      },
      renderAudio: mods.audio?.renderAudio ?? null,
    });
    return;
  }
  basicPlayer();
}

/** Stand-in until src/live exists: a ring while loading, then a play triangle. No words. */
function basicPlayer() {
  const style = document.createElement('style');
  style.textContent = `
canvas{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(100vw,80vh);height:min(125vw,100vh)}
.mark{position:fixed;left:50%;top:50%;width:76px;height:76px;margin:-38px;pointer-events:none}
.ring{animation:spin 1.1s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}`;
  document.head.appendChild(style);
  const canvas = makeCanvas(1080, 1350);
  const mark = document.createElement('div');
  mark.className = 'mark';
  mark.innerHTML = '<svg class="ring" viewBox="0 0 76 76"><circle cx="38" cy="38" r="32" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-dasharray="60 142"/></svg>';
  document.body.appendChild(mark);

  const harnessPromise = createHarness({ canvas, quality: 'live', width: 1080, height: 1350, mods, areas });
  publish(harnessPromise);
  const audioPromise = harnessPromise.then((h) => mods.audio?.renderAudio?.(h.ctx)).catch((e) => {
    console.error('soundtrack failed', e);
    return null;
  });

  harnessPromise.then((harness) => {
    mark.innerHTML = '<svg viewBox="0 0 76 76"><path d="M27 19 L59 38 L27 57 Z" fill="#fff" fill-opacity=".85"/></svg>';
    let playing = false;
    canvas.addEventListener('click', async () => {
      if (playing) return;
      playing = true;
      mark.style.display = 'none';
      const audio = new AudioContext({ sampleRate: 48000 });
      const sound = await audioPromise;
      if (sound?.left) {
        const buffer = audio.createBuffer(2, sound.left.length, sound.sampleRate || 48000);
        buffer.copyToChannel(sound.left, 0);
        buffer.copyToChannel(sound.right, 1);
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
        source.start();
      }
      const t0 = audio.currentTime;
      const wall = performance.now();
      const tick = () => {
        const t = audio.state === 'running' ? audio.currentTime - t0 : (performance.now() - wall) / 1000;
        if (t >= 50) {
          playing = false;
          mark.style.display = '';
          audio.close();
          harness.renderLive({ t: 0 });
          return;
        }
        harness.renderLive({ t });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }).catch((e) => console.error(e));
}

start();
