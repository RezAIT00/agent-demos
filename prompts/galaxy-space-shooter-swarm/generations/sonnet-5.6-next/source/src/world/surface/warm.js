// B2 surface life - shader pre-warm. Compiles every program the surface layer will ever use (solid single/double sided, glow halo, shadow, particles,
// thruster dust, landmark smoke / embers / light beam) shortly after install, one program per timer tick, so the first time a planet surface appears
// there is no 100-300 ms link hitch.  Uses the synchronous renderer.compile() on purpose (never compileAsync: its polling timer throws if a
// material is disposed meanwhile).  The warm-up materials are kept alive: three.js ref-counts programs, so disposing them would drop the cache.
import * as THREE from 'three';
import { SurfaceSystem } from './surface.js';
import { SPECIES } from './geo.js';
import { RING_CFG } from './kits.js';
import { smokeFS, EMBER_FS } from './shaders.js';
import { ATMOS_GLSL } from '../atmosphere.js';

export function warmup(engine, opts = {}) {
  const r = engine && engine.renderer;
  if (!r || typeof r.compile !== 'function' || engine._surfaceWarm) return Promise.resolve();
  engine._surfaceWarm = true;
  let sys;
  try {
    // a throwaway system (no geometry is built until a ring becomes active) used purely as a material factory
    const fake = { id: 'warm', kind: 'planet', desc: { type: 'terran', seed: 1, radius: 1e6, terrain: {} }, radius: 1e6, centerUniv: new THREE.Vector3(), quat: new THREE.Quaternion(), parts: {} };
    sys = new SurfaceSystem(engine, fake, { ...opts, workers: false });
    engine.scene.remove(sys.group);
    if (sys._offQ) sys._offQ();
    for (const off of sys._offs || []) off();
  } catch (e) { return Promise.resolve(); }
  const inst = (g) => { for (const n of ['iPos', 'iQuat', 'iData']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); g.instanceCount = 0; return g; };
  const cfg = RING_CFG[0], grass = SPECIES.grass(0, 1), flower = SPECIES.flower(0, 1);
  const quadG = (extra) => {
    const g = inst(new THREE.InstancedBufferGeometry());
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    if (extra) g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(16), 4));
    return g;
  };
  const jobs = [];
  const add = (g, m) => jobs.push(new THREE.Mesh(g, m));
  try {
    add(inst(grass.geo), sys.makeMaterial({ double: false }, cfg, false, 10, sys.rings[0].U));
    add(inst(flower.geo), sys.makeMaterial({ double: true }, cfg, false, 10, sys.rings[0].U));
    if (flower.halo) add(inst(flower.halo), sys.makeMaterial({}, cfg, true, 10, sys.rings[0].U));
    add(quadG(false), sys.makeShadowMaterial({}, cfg, 20, 2, 5, sys.rings[0].U));
    for (const pp of [sys.particles, sys.mist]) if (pp && pp.on) add(pp.geo, pp.mat);
    if (sys.dust) add(sys.dust.geo, sys.dust.mat);
    if (sys.landmarks) {
      add(quadG(true), sys.landmarks._fxMaterial(smokeFS(ATMOS_GLSL), false, 40));
      add(quadG(true), sys.landmarks._fxMaterial(EMBER_FS, true, 40));
      add(inst(grass.geo.clone()), sys.makeMaterial({ glow: 1, shrink: 0 }, cfg, false, 10, null, 'beam'));
    }
  } catch (e) { console.warn('[surface] warm-up material setup failed:', e && e.message); }
  for (const m of jobs) { m.frustumCulled = false; m.visible = true; }
  engine._surfaceWarmKeep = [jobs, sys];     // keep materials (and their compiled programs) referenced
  return new Promise((resolve) => {
    let i = 0;
    const step = () => {
      if (i >= jobs.length) { resolve(); return; }
      const m = jobs[i++];
      try {
        const sc = new THREE.Scene(); sc.add(m);
        const prev = r.getRenderTarget();
        if (engine.hdr) r.setRenderTarget(engine.hdr);   // program cache keys include the output colour space of the current target
        try { r.compile(sc, engine.camera); } finally { r.setRenderTarget(prev); }
        sc.remove(m);
      } catch (e) { /* a failed warm-up must never break the game */ }
      setTimeout(step, 24);
    };
    setTimeout(step, 80);
  });
}
