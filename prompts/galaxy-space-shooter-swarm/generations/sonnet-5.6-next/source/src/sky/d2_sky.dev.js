// D2 dev scene: sky + star.   node build.mjs d2_sky && node tools/shot.mjs dev/d2_sky --q "seed=3&look=band" --out shots/d2_sky.png
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky, SkyDome } from './index.js';

boot(async (engine, p) => {
  installSky(engine);
  const seed = +(p.seed || 3);
  const sd = { cls: 'G', temperature: 5800, radius: 1.0e8, color: [1, 0.93, 0.8], power: 3, refDist: 1.5e10, luminosity: 1 };
  const sysDesc = { id: 1, seed, skySeed: (seed * 7919 + 13) >>> 0, star: sd };
  const sky = p.live ? new SkyDome(engine, sysDesc, { bake: false }) : engine.factories.sky(engine, sysDesc);   // live=1: per-pixel shader (reference); default: baked cubemap
  window.__sky = sky;
  if (!p.nosky) engine.addSystem(sky); else { sky.dispose(); }
  if (p.gain) sky.setGain(+p.gain);
  const look = p.look || 'band';
  const P = sky.P;
  let dir = new THREE.Vector3(0, 0, -1);
  if (look === 'band') dir.copy(P.C); else if (look === 'neb') dir.copy(P.blobs[0].dir); else if (look === 'gal') dir.copy(P.galaxies[0].dir);
  else if (look === 'pole') dir.copy(P.N);
  const yaw = +(p.yaw || 0) * Math.PI / 180, pitch = +(p.pitch || 0) * Math.PI / 180;
  // camera looks along `dir` (+ optional yaw/pitch offsets)
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, new THREE.Vector3(0, 1, 0));
  engine.camQuat.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')));
  engine.camPos.set(0, 0, 0);
  engine.fov = +(p.fov || 60);
  if (+(p.star || 0)) {
    const d = +(p.sd || 1.5e10);
    // star sits straight ahead of the camera, slightly off-centre
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(engine.camQuat);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(engine.camQuat);
    const pos = fwd.multiplyScalar(d).addScaledVector(right, d * +(p.sx || 0.18));
    const star = engine.factories.star(engine, { id: 'star', kind: 'star', desc: sd, centerUniv: pos, radius: sd.radius });
    engine.addSystem(star);
  }
});
