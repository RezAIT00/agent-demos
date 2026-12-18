import * as THREE from 'three';
import { createWorld } from './world/index.js';
import { createStubFilm } from './stubs/film.js';

const params = new URLSearchParams(window.location.search);
const width = Number(params.get('w')) || 1080;
const height = Number(params.get('h')) || 1350;
const seed = Number(params.get('seed')) || 20261218;
const onlyParam = params.get('only'); // optional comma-separated module ids to isolate during QA
const onlyModules = onlyParam ? new Set(onlyParam.split(',').map(s => s.trim()).filter(Boolean)) : null;
const useStubFilm = params.get('stubFilm') === '1';

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true
});
renderer.setPixelRatio(1);
renderer.setSize(width, height, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, width / height, 0.25, 18000);

window.ready = (async () => {
  let manifest = null;
  try {
    const r = await fetch('./__manifest.json', { cache: 'no-store' });
    if (r.ok) manifest = await r.json();
  } catch {}
  const availableModules = manifest ? new Set(manifest.modules || []) : null;

  const world = await createWorld({ renderer, scene, seed, onlyModules, availableModules });
  scene.add(world.root);

  let film = null;
  let filmSource = 'stub';
  if (!useStubFilm && (!manifest || manifest.hasFilm)) {
    try {
      const mod = await import('./film/index.js');
      if (typeof mod.createFilm === 'function') {
        film = await mod.createFilm({ renderer, scene, camera, world, width, height, seed });
        filmSource = 'real';
      }
    } catch (err) {
      console.warn('[main] falling back to stub film:', err?.message || err);
    }
  }
  if (!film) {
    film = await createStubFilm({ renderer, scene, camera, world, width, height, seed });
  }

  window.cues = film.cues || [];
  window.worldSources = { ...world.sources, film: filmSource };
  window.renderFrame = (t) => {
    const tc = Math.max(0, Math.min(45.0, Number(t) || 0));
    world.update(tc);
    film.render(tc);
  };

  // Render frame 0 once on load for interactive preview
  window.renderFrame(Number(params.get('t')) || 0);
  return {
    sources: window.worldSources,
    rendererInfo: (() => {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    })()
  };
})();
