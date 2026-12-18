import * as THREE from 'three';
import { createWorld } from './world/index.js';

const WIDTH = 1080;
const HEIGHT = 1350;
const FPS = 60;
const DURATION = 40;

window.__meta = { width: WIDTH, height: HEIGHT, fps: FPS, duration: DURATION, frames: FPS * DURATION };
window.cues = [];

async function loadManifest() {
  try {
    const res = await fetch('/__manifest.json', { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch {
    // Plain static server fallback
  }
  return null;
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const forceStubs = new Set(
    (params.get('stub') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  const realOnly = params.get('realOnly') === '1';

  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true
  });
  renderer.setPixelRatio(1);
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.__gpu = {
    isWebGL2: renderer.capabilities.isWebGL2,
    vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, WIDTH / HEIGHT, 0.5, 40000);

  const world = await createWorld({ renderer, seed: 20261218 });
  scene.add(world.root);

  const manifest = await loadManifest();
  let filmMod = null;
  let filmSource = 'stub';
  const hasRealFilm = !forceStubs.has('film') && (manifest ? Boolean(manifest.film) : true);
  if (hasRealFilm) {
    try {
      const m = await import('./film/index.js');
      if (typeof m.createFilm === 'function') {
        filmMod = m;
        filmSource = 'real';
      }
    } catch (err) {
      if (realOnly) throw new Error(`Failed to load real film module: ${err.message}`);
      console.warn('[main] Falling back to stub film:', err);
    }
  }
  if (!filmMod) {
    if (realOnly) throw new Error('realOnly=1 set, but src/film/index.js is unavailable');
    filmMod = await import('./stubs/film.js');
    filmSource = 'stub';
  }

  let film;
  try {
    film = await filmMod.createFilm({
      renderer,
      scene,
      camera,
      world,
      width: WIDTH,
      height: HEIGHT
    });
  } catch (err) {
    if (realOnly || filmSource === 'stub') throw err;
    console.warn('[main] createFilm() failed, falling back to stub film:', err);
    const fallback = await import('./stubs/film.js');
    film = await fallback.createFilm({
      renderer,
      scene,
      camera,
      world,
      width: WIDTH,
      height: HEIGHT
    });
    filmSource = 'stub';
  }

  window.__sources = {
    ship: world._sources?.ship || 'unknown',
    yard: world._sources?.yard || 'unknown',
    film: filmSource
  };
  window.__renderer = renderer;
  window.__scene = scene;
  window.__camera = camera;
  window.__world = world;
  window.cues = Array.isArray(film.cues) ? film.cues : [];

  window.renderFrame = function renderFrame(t) {
    const safeT = Math.max(0, Math.min(DURATION, Number(t) || 0));
    const res = film.render(safeT);
    return res;
  };

  // Pre-render t=0 so the canvas is initialized immediately on ready
  await window.renderFrame(0);
  // Force completion of GL commands on t=0 so readiness accurately measures GPU work
  gl.finish();

  return true;
}

window.ready = init().catch((err) => {
  console.error('[main] Initialization failed:', err);
  throw err;
});
