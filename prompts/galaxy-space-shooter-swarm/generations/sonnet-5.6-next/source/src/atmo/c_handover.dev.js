// WP-C dev scene: copy of D2's d2_handover harness (read-only reuse of its method) + layer bisecting.  Flies the camera from rhi to rlo planet radii with the REAL
// factories and records the luma of the central planet crop every step (window.__luma).   params: n rhi rlo, no=ocean,clouds,atmosphere,surface (delete factories),
//   hold=1 (keep every frame identical in time: dt = 1/60 per step), fast=1 (skip chunk waits)
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from '../sky/index.js';
import { installPlanets } from '../world/planet/index.js';
import { installAtmosphere } from './index.js';
import { installWorld } from '../world/index.js';

boot(async (engine, p) => {
  installSky(engine); installPlanets(engine); installAtmosphere(engine);
  if (p.no) for (const k of p.no.split(',')) delete engine.factories[k];
  const world = installWorld(engine, { seed: 1337 });
  if (p.cbias || p.cfix === '0') engine.addSystem({ order: 99, sync() { const s = world.bodies.map((b) => b.parts && b.parts.clouds).find(Boolean); if (s) { s.U.uCloudDepthBias.value = +(p.cbias || 0); s.U.uCloudDepthMode.value = p.cfix === '0' ? 0 : 1; } } });   // dev: cloud depth experiments (cfix=0 -> legacy)
  if (p.auto === '0') { engine.post.auto = false; engine.post.exposure = +(p.exp || 0.5); }   // dev: freeze exposure (isolates A's eye adaptation)
  if (p.ndt) engine.addSystem({ order: 99, sync() { for (const k of (p.ndt === 'c' ? ['clouds'] : p.ndt === 'o' ? ['ocean'] : ['ocean', 'clouds'])) { const s = world.bodies.map((b) => b.parts && b.parts[k]).find(Boolean); if (s && s.mesh.material.depthTest) { s.mesh.material.depthTest = false; s.mesh.material.needsUpdate = true; } } } });   // dev: depth-test experiment
  const home = world.pickHome();
  await world.enterSystem(home.systemId, { arrive: 'outer' });
  const body = world.bodies[1 + home.planetIndex], R = body.radius;
  const sun = world.sunDirAt(body.centerUniv, new THREE.Vector3());
  const dir = sun.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.8).add(new THREE.Vector3(0, 0.25, 0)).normalize();
  const up = dir.clone(), m = new THREE.Matrix4();
  const N = +(p.n || 360), rHi = +(p.rhi || 36), rLo = +(p.rlo || 7);
  let frame = 0;
  engine.addSystem({ order: 5, update(dt) {
    const e = Math.min(frame / N, 1), r = (rHi + (rLo - rHi) * e) * R;
    engine.camPos.copy(body.centerUniv).addScaledVector(dir, r);
    m.lookAt(engine.camPos, body.centerUniv, up); engine.camQuat.setFromRotationMatrix(m);
    if (dt > 0) frame++;
  } });
  const gl = engine.renderer.getContext();
  const W = engine.width, H = engine.height, buf = new Uint8Array(W * H * 4);
  const out = [];
  for (let i = 0; i < N + 5; i++) {
    await engine.stepAsync(1 / 60);
    if (p.stop != null && i === +p.stop) break;                    // dev: freeze on a given frame (screenshot it with frames=0)
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let cs = 0, cm = 0, cn = 0, cr = 0, cg = 0, cb = 0;
    const cw = 160, x0 = (W - cw) >> 1, y0 = (H - cw) >> 1;
    for (let y = y0; y < y0 + cw; y += 2) for (let x = x0; x < x0 + cw; x += 2) { const k = (y * W + x) * 4; const l = 0.2126 * buf[k] + 0.7152 * buf[k + 1] + 0.0722 * buf[k + 2]; cs += l; cr += buf[k]; cg += buf[k + 1]; cb += buf[k + 2]; if (l > cm) cm = l; cn++; }
    const fb = body.parts.farbody, oc = body.parts.ocean, cl = body.parts.clouds;
    out.push({
      f: i, r: +(engine.camPos.distanceTo(body.centerUniv) / R).toFixed(2), cmean: +(cs / cn).toFixed(2), cmax: +cm.toFixed(1),
      rgb: [+(cr / cn).toFixed(1), +(cg / cn).toFixed(1), +(cb / cn).toFixed(1)],
      a: fb ? +fb.alpha.toFixed(3) : -1, hid: fb ? (fb.mesh.visible ? 0 : 1) : -1,
      pl: body.parts.planet ? (body.parts.planet.pending ? body.parts.planet.pending() : 0) : -1,
      of: oc ? +oc._fade.toFixed(2) : -1, cf: cl ? +cl.U.uCloudFade.value.toFixed(2) : -1,
      dc: engine.stats().drawCalls, tri: engine.stats().triangles,
      cv: cl ? (cl.mesh.visible ? 1 : 0) : -1, ov: oc ? (oc.mesh.visible ? 1 : 0) : -1,
    });
  }
  window.__luma = out;
  window.__step = (lo = 6, hi = 12) => { let best = { d: 0 }; for (let i = 1; i < out.length; i++) { const d = out[i].cmean - out[i - 1].cmean; if (out[i].r < hi && out[i].r > lo && Math.abs(d) > Math.abs(best.d)) best = { i, d: +d.toFixed(2), prev: out[i - 1], cur: out[i] }; } return best; };
});
