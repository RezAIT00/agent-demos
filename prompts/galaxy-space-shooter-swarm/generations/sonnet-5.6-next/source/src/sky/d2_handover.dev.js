// D2 dev scene: farbody -> real Planet hand-over pop test (WP-D1b report). Flies the camera in from 36 to 7 planet radii with the REAL factories and records the
// mean / max luma of the final frame every step (window.__luma). legacy=1 restores the old draw order + always-on depth write for a before/after comparison.
//   node tools/shot.mjs dev/d2_handover --q "legacy=1" --eval "window.__luma" ...
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from './index.js';
import { installPlanets } from '../world/planet/index.js';
import { installAtmosphere } from '../atmo/index.js';
import { installWorld } from '../world/index.js';

boot(async (engine, p) => {
  installSky(engine); installPlanets(engine); installAtmosphere(engine);
  const world = installWorld(engine, { seed: 1337 });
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
    await engine.stepAsync(1 / 60);                    // update -> sync -> (pending settles) -> render
    const fb = body.parts.farbody;
    if (p.legacy === '1' && fb) {
      fb.mesh.renderOrder = 10; fb._dynDepth = false; fb.mat.depthWrite = true; fb.fadeStart = 30; fb.fadeEnd = 16;   // old draw order, always-on depth write, old 30->16R window
      if (!fb._oldUpd) { fb._oldUpd = true; fb.update = function (dt, e) {                            // old exponential fade WITH the dt=0 jump
        const pl = this.body.parts && this.body.parts.planet; let want = 1;
        if (this.autoFade && pl) { const d = e.camPos.distanceTo(this.body.centerUniv) / this.R; const t = Math.min(1, Math.max(0, (d - this.fadeEnd) / (this.fadeStart - this.fadeEnd))); want = t * t * (3 - 2 * t); if (pl.pending && pl.pending() > 0 && want < 1) want = Math.max(want, this.alpha); }
        else if (!this.autoFade) want = this.fadeTarget;
        this.alpha += (want - this.alpha) * Math.min(1, dt * 5 + (dt === 0 ? 1 : 0));
        this.u.uMapMix.value += (this.mapTarget - this.u.uMapMix.value) * Math.min(1, dt * 3 + (dt === 0 ? 1 : 0));
      }; }
    }
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let s = 0, mx = 0, n = 0, cs = 0, cm = 0, cn = 0;
    for (let k = 0; k < buf.length; k += 16) { const l = 0.2126 * buf[k] + 0.7152 * buf[k + 1] + 0.0722 * buf[k + 2]; s += l; if (l > mx) mx = l; n++; }
    const cw = 160, x0 = (W - cw) >> 1, y0 = (H - cw) >> 1;                       // central crop: the planet disc (camera looks at its centre)
    for (let y = y0; y < y0 + cw; y += 2) for (let x = x0; x < x0 + cw; x += 2) { const k = (y * W + x) * 4; const l = 0.2126 * buf[k] + 0.7152 * buf[k + 1] + 0.0722 * buf[k + 2]; cs += l; if (l > cm) cm = l; cn++; }
    out.push({ f: i, r: +(engine.camPos.distanceTo(body.centerUniv) / R).toFixed(2), a: fb ? +fb.alpha.toFixed(4) : -1, mean: +(s / n).toFixed(2), max: +mx.toFixed(1), cmean: +(cs / cn).toFixed(2), cmax: +cm.toFixed(1), pl: body.parts.planet ? (body.parts.planet.pending ? body.parts.planet.pending() : 0) : -1, hid: fb ? (fb.mesh.visible ? 0 : 1) : -1 });
  }
  window.__luma = out;
});
