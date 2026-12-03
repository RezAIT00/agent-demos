// Producer-owned harness. Builds the renderer, loads World + Film (or stubs) and
// exposes window.ready, window.renderFrame(t), window.cues.
import * as THREE from 'three';

const params = new URLSearchParams(location.search);
const scale = Number(params.get('scale') || 1);
const width = Math.round(Number(params.get('w') || 1080) * scale);
const height = Math.round(Number(params.get('h') || 1350) * scale);
const seed = Number(params.get('seed') || 1);

async function exists(url) {
  const r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
  return r.ok;
}

// Use the real module when its index.js exists; errors inside it are NOT hidden.
async function load(real, stub, forceStub) {
  const useStub = forceStub || !(await exists(real));
  const url = useStub ? stub : real;
  const mod = await import(url);
  return { mod, url, stub: useStub };
}

async function boot() {
  const w = await load('/src/world/index.js', '/src/stubs/world.js', params.has('stubWorld'));
  const f = await load('/src/film/index.js', '/src/stubs/film.js', params.has('stubFilm'));

  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  canvas.width = width;
  canvas.height = height;
  document.body.appendChild(canvas);

  // Film may export `rendererOptions` (e.g. { logarithmicDepthBuffer: true }).
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
    ...(f.mod.rendererOptions || {}),
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, width / height, 0.5, 200000);

  const t0 = performance.now();
  const world = await w.mod.createWorld({ renderer, seed });
  scene.add(world.root); // main.js adds the world to the scene
  const t1 = performance.now();
  const film = await f.mod.createFilm({ renderer, scene, camera, world, width, height });
  const t2 = performance.now();

  window.viewCanvas = canvas;
  window.cues = film.cues || [];
  window.renderFrame = async (t) => {
    await film.render(t);
  };
  // 1x1 readback forces the GPU to finish; used for timing only.
  window.gpuSync = () => {
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };
  window.debug = { THREE, renderer, scene, camera, world, film };

  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
    world: w.url,
    film: f.url,
    width,
    height,
    worldMs: Math.round(t1 - t0),
    filmMs: Math.round(t2 - t1),
    cues: window.cues.length,
  };
}

window.ready = boot();
