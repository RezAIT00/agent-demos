// WP-A core test: installCore, input.inject/pressed, pool, factories, lights, perf overlay, post.fx hooks, quality presets.
//   node build.mjs a_core && node tools/shot.mjs dev/a_core --q "perf=1" --eval "window.__core" --out shots/a_core.png
// params: perf=1 (overlay on)  fx=warp:0.7|hit:0.8|heat:0.8|fade:0.5   q=ultra|high|medium
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installCore, Pool, SlotPool, tmp } from './index.js';

boot(async (engine, p) => {
  installCore(engine); installCore(engine); // idempotent
  const out = (window.__core = { ok: [], bad: [] });
  const t = (name, cond) => (cond ? out.ok : out.bad).push(name);

  t('factories', !!engine.factories && typeof engine.factories === 'object');
  t('sunLight', engine.sunLight && engine.sunLight.isDirectionalLight);
  t('hemiLight', engine.hemiLight && engine.hemiLight.isHemisphereLight);
  t('post.fx', engine.post.fx && 'warp' in engine.post.fx && 'hit' in engine.post.fx && 'heat' in engine.post.fx && 'fade' in engine.post.fx);
  t('setQuality', typeof engine.setQuality === 'function' && engine.setQuality('medium') === 'medium' && engine.qualityLevel === 0 && engine.setQuality(p.q || 'high') === (p.q || 'high'));
  t('input', !!engine.input);

  // --- input: inject / pressed / released are frame based and deterministic
  const inp = engine.input;
  inp.inject({ thrustFwd: 1, boost: 0.3, pitch: -0.5 });
  engine.step(1 / 60, false);
  t('inject value', inp.get('thrustFwd') === 1 && inp.get('pitch') === -0.5 && inp.get('boost') === 0.3);
  t('pressed edge', inp.pressed('thrustFwd') === true);
  engine.step(1 / 60, false);
  t('pressed only one frame', inp.pressed('thrustFwd') === false && inp.down('thrustFwd') === true);
  inp.inject({ thrustFwd: null });
  engine.step(1 / 60, false);
  t('released edge', inp.released('thrustFwd') === true && inp.get('thrustFwd') === 0);
  inp.clearInject(); engine.step(1 / 60, false);
  t('axis()', inp.axis('strafeL', 'strafeR') === 0);
  let fired = 0; const off = inp.on('fire1', () => fired++); inp.inject({ fire1: 1 }); engine.step(1 / 60, false); engine.step(1 / 60, false); off(); t('on() edge event', fired === 1);
  inp.clearInject();

  // --- pool
  let created = 0; const pool = new Pool(() => ({ v: created++ }), (o) => { o.v = -1; }, 4, 8);
  const a = pool.get(), b = pool.get(); pool.release(a); const c = pool.get();
  t('pool reuse', c === a && created === 4 && pool.active.length === 2 && pool.freeCount === 2);
  for (let i = 0; i < 20; i++) pool.get();
  t('pool max', pool.get() === null && pool.active.length === 8);
  pool.releaseAll(); t('pool releaseAll', pool.active.length === 0 && pool.size === 8);
  const sp = new SlotPool(4); const s0 = sp.alloc(), s1 = sp.alloc(), s2 = sp.alloc(); sp.free(s1); const s3 = sp.alloc();
  t('slotpool', s0 === 0 && s2 === 2 && s3 === 1 && sp.count === 3 && sp.high === 3);
  t('tmp.v3 ring', tmp.v3() !== tmp.v3());

  // --- lights follow sunDirUniv / sunColor
  engine.sunDirUniv.set(1, 0, 0); engine.sunColor.set(6, 5, 4); engine.step(1 / 60, false);
  t('sunLight tracks', Math.abs(engine.sunLight.position.x - 1) < 1e-6 && Math.abs(engine.sunLight.color.r - 6) < 1e-6 && Math.abs(engine.sunLight.intensity - Math.PI) < 1e-6);
  const before = engine.hemiLight.color.r; engine.hemiLight.color.setRGB(0.5, 0.5, 0.5); engine.step(1 / 60, false);
  t('hemi hands-off after external write', engine.hemiLight.color.r === 0.5 && before !== 0.5);
  engine.hemiLight.color.setRGB(0.05, 0.07, 0.12);

  // --- a visible test image: coloured objects + fx hooks
  engine.sunDirUniv.set(-0.5, 0.4, -0.6).normalize(); engine.sunColor.set(3, 2.85, 2.6);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 3), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(i / 7, 0.6, 0.5), roughness: 0.35, metalness: i % 2 ? 0.8 : 0.0 }));
    m.position.set((i - 3) * 2.0, Math.sin(i) * 0.9, -9 - (i % 3)); engine.scene.add(m);
  }
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 14, 4) })); glow.position.set(0, 2.6, -9); engine.scene.add(glow);
  // --- resize / pixel ratio robustness (pipeline targets are rebuilt, no GL errors)
  const w0 = engine.width, h0 = engine.height, pr0 = engine.pixelRatio;
  engine.resize(640, 360, 1); engine.step(1 / 60, true);
  t('resize small', engine.pipeline.w === 640 && engine.pipeline.h === 360);
  engine.resize(w0, h0, pr0); engine.step(1 / 60, true);
  t('resize back', engine.pipeline.w === Math.floor(w0 * pr0) && engine.pipeline.h === Math.floor(h0 * pr0));
  for (const q of ['ultra', 'medium', 'high']) { engine.setQuality(q); engine.step(1 / 60, true); }
  t('quality switch live', engine.quality === 'high' && engine.pipeline.mips.length === 6);
  const gl = engine.renderer.getContext(); t('no GL error', gl.getError() === gl.NO_ERROR);
  if (p.perf) engine.perf.toggle(true);
  if (p.fx) for (const kv of p.fx.split(',')) { const [k, v] = kv.split(':'); engine.post.fx[k] = +v; }
  engine.camPos.set(0, 0, 0);
});
