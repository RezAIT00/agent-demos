// WP-A public entry point. Everything public in src/core + the HDR post stack lives behind this file:
//   import { Engine, installCore, Rng, hash32, Input, Pool, SlotPool, tmp, LAYER_FAR_ONLY, SHARED_GLSL } from '../core/index.js';
// main.js calls installCore(engine) FIRST (before installSky/installPlanets/...). It is idempotent, cheap and safe in dev scenes.
//
// What the engine gives every module (all already present on an Engine built by src/dev/boot.js):
//   engine.factories        {}                         body-part creators registered by install* fns (planet, atmosphere, ocean, clouds, surface, farbody, gasgiant, rings, star, belt, sky)
//   engine.sunLight         THREE.DirectionalLight     direction = engine.sunDirUniv, colour = engine.sunColor (A writes it every frame; intensity = PI so white Lambert == sunColor)
//   engine.hemiLight        THREE.HemisphereLight      sky/ground ambient (radiance a white Lambert surface gets). Auto deep-space fill until any module writes its colours.
//   engine.post             { exposure, auto, ev, key, tonemap, bloom:{strength,radius,clamp}, chroma, vignette, grain, saturation, contrast, flare, streak, rays, fx:{warp,hit,heat,fade} }
//   engine.post.fx          { warp, hit, heat, fade }  0..1, write every frame
//   engine.setLook(l)       'game'|'film' (richer cinematic grade + halation for the video);   engine.look
//   engine.setQuality(q)    'ultra'|'high'|'medium';   engine.quality / engine.qualityLevel (0..2);  event 'quality'
//   engine.input            Input (core/input.js)      engine.perf  PerfOverlay (F3)      engine.pipeline  HDRPipeline (render/hdr.js)
//   engine.prewarm(scene?)  await after loading: async shader compile + texture upload (core/prewarm.js)   engine.governor  dynamic render scale for the rAF loop (core/governor.js)
//   engine.pipeline.snap(n) jump eye adaptation to the metered exposure (auto-called on 'warp:arrived' and 'system:entered')
export * from './engine.js';
export * from './rng.js';
export * from './input.js';
export * from './pool.js';
export * from './perf.js';
export * from './governor.js';
export * from './prewarm.js';
export { HDRPipeline, TONEMAPPERS, QUALITY, LOOKS, applyLook, DEFAULTS as POST_DEFAULTS, BLOOM_DEFAULTS } from '../render/hdr.js';
import { Input } from './input.js';
import { PerfOverlay } from './perf.js';

/** Idempotent. Guarantees every WP-A facility exists on `engine`. */
export function installCore(engine) {
  if (engine._coreInstalled) return engine;
  engine._coreInstalled = true;
  if (!engine.factories) engine.factories = {};
  if (!engine.post.fx) engine.post.fx = { warp: 0, hit: 0, heat: 0, fade: 0 };
  engine.post.enabled = true;   // the shipped game (main.js -> installCore) ALWAYS runs the HDR stack (bloom, tone map, grade); dev scenes may switch it off AFTER this call
  if (!engine.input) { engine.input = new Input(engine); engine.addSystem(engine.input, 0); }
  if (!engine.perf) engine.perf = new PerfOverlay(engine);
  // after a hard cut in the world the metered exposure should not "ease in": snap it
  const snap = () => engine.pipeline && engine.pipeline.snap(3);
  engine.on('warp:arrived', snap); engine.on('system:entered', snap);
  /** Fit the canvas to the window (call from main.js on load and on 'resize'). */
  engine.fitToWindow = (maxPixelRatio = 2) => {
    const pr = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, maxPixelRatio);
    engine.resize(window.innerWidth, window.innerHeight, pr);
  };
  return engine;
}
