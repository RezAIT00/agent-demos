// Shader / pipeline warm-up tour (real-time play only, behind the loading card). three.js compiles a program the first time a material is drawn
// (synchronously, 1-5 s each for the big terrain / ocean / cloud programs on ANGLE-D3D11); the terrain + surface + ocean + cloud + station + FX + warp
// programs would otherwise freeze the first dive / first station / first shot / first warp.
// Recipe per stop: teleport -> step WITHOUT rendering (parts get created, workers deliver chunks, nothing is drawn so nothing compiles synchronously)
// -> `await engine.prewarm()` (A: parallel KHR_parallel_shader_compile of everything now in the scene + texture uploads) -> a few real frames.
// Never runs in automation / capture / deterministic modes (it advances engine.time). Disable with ?warm=0.
import * as THREE from 'three';
import { lowPose, reentryPose, orbitPose, stationPose } from './space.js';

export async function warmUp(game, onProgress = () => {}) {
  const { engine, ctx } = game;
  const p = engine.player;
  if (!p || !ctx.home || !ctx.probe) return { skipped: true };
  const dt = 1 / 60;
  const t0 = performance.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const quiet = async (n, ms = 28) => { for (let i = 0; i < n; i++) { engine.step(dt, false); await sleep(ms); } };   // update + sync, no draw
  const frames = async (n, ms = 16) => { for (let i = 0; i < n; i++) { engine.step(dt); await sleep(ms); } };           // full frames (programs are compiled by now)
  const go = (pose) => {
    p.teleport(pose.pos, pose.quat, pose.vel);                  // F: universe velocity in, ship.vel is body-relative (never write it directly)
    try { engine.pipeline && engine.pipeline.snap && engine.pipeline.snap(3); } catch (_) { /* optional */ }
  };
  const log = [], marks = [];
  const mark = (n) => marks.push(n + ' ' + Math.round(performance.now() - t0));
  const compile = async (label, pr) => {
    onProgress(pr, label);
    if (!engine.prewarm) return;
    try { await Promise.race([engine.prewarm(), sleep(45000)]); } catch (e) { log.push('prewarm: ' + (e && e.message)); }
  };
  try {
    const w = engine.world;
    if (w && w.stations && w.stations.length && game.params.warmstation) {                 // D2 station factory (hull shader, instanced greebles, lights)
      go(stationPose(ctx, { station: w.stations[0] }));
      await quiet(10);
      await compile('Compiling station', 0.86);
      await frames(4);
      mark('station');
    }
    go(lowPose(ctx, { alt: 140 }));                             // terrain + surface kits + ocean + clouds + atmosphere (inside)
    await quiet(18, 30);                                        // ~0.6 s: planet parts + first chunks exist
    mark('low-parts');
    await compile('Compiling terrain shaders', 0.9);
    mark('low-compiled');
    await frames(24, 20);                                       // first real frames: flora / chunks that arrived late compile here
    mark('low');
    const c = engine.combat;                                    // FX programs: one of each combat effect (cheap, they live a few frames)
    if (c && c.fx) {
      const at = p.ship.pos.clone().add(new THREE.Vector3(0, 0, -1).applyQuaternion(p.ship.quat).multiplyScalar(60));
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(p.ship.quat);
      try { c.fx.explosion && c.fx.explosion(at, 8); c.fx.sparks && c.fx.sparks(at, dir, 12); c.fx.muzzle && c.fx.muzzle(at, dir); } catch (e) { log.push('fx: ' + e.message); }
    }
    await frames(6);
    mark('fx');
    onProgress(0.94, 'Compiling re-entry');
    go(reentryPose(ctx, {}));                                   // atmosphere from above + heat / plasma shell
    await frames(10);
    mark('reentry');
    if (engine.warp && engine.warp.start) {                     // warp tunnel program
      onProgress(0.96, 'Compiling hyperspace');
      try { engine.warp.start(); await frames(4); engine.warp.stop(); await frames(2); } catch (e) { log.push('warp: ' + e.message); try { engine.warp.stop(); } catch (_) { /* ignore */ } }
    }
    mark('warp');
    go(orbitPose(ctx, {}));                                     // back to the arrival orbit (space dust + sky draw here)
    await frames(8);
    try { engine.post.fx.warp = 0; engine.post.fx.heat = 0; engine.post.fx.hit = 0; engine.post.fx.fade = 0; } catch (_) { /* optional */ }
    mark('orbit');
  } catch (e) { log.push('tour: ' + (e && e.message)); }
  if (p.ship && p.ship.mode === 'dead') { console.warn('[ascendant] the ship was destroyed during the warm-up tour - respawning'); try { p.respawn(); } catch (_) { /* F owns respawn */ } }
  const ms = Math.round(performance.now() - t0);
  console.info(`[ascendant] warm-up tour ${ms} ms [${marks.join(', ')}]${log.length ? ' (' + log.join('; ') + ')' : ''}`);
  return { ms, log };
}
