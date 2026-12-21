import * as THREE from 'three';
import { buildRifle, SIGHT_Y, MUZZLE, PORT } from './rifle.js';
import { turn } from './kit.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ease = x => x * x * x * (x * (x * 6 - 15) + 10);
// keyframes: [[t, x, y, z], ...] eased between keys
const kf = (t, K, out) => { let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++; const a = K[i], b = K[Math.min(i + 1, K.length - 1)], u = b === a ? 0 : ease(clamp((t - a[0]) / (b[0] - a[0]), 0, 1)); for (let j = 1; j < a.length; j++) out[j - 1] = a[j] + (b[j] - a[j]) * u; return out; };
const RPM = 700, SPEED = 430, RELOAD = 2.35;
export function makeWeapons(ctx, P) {
  const R = buildRifle(ctx), V3 = THREE.Vector3; ctx.viewCamera.add(R.rig); ctx.rifle = R;
  const lag = { y: 0, vy: 0, p: 0, vp: 0 }, rec = { z: 0, vz: 0, x: 0, vx: 0, y: 0, vy: 0, r: 0, vr: 0 }, climb = { p: 0, y: 0 }, a3 = [0, 0, 0], b3 = [0, 0, 0], v = new V3(), w = new V3(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), one = new V3(1, 1, 1);
  let cool = 0, burst = 0, sinceShot = 9, boltT = 9, sprint = 0, crouch = 0, reloadT = -1, evs = 0, flareT = -1, flareFired = false, scriptFire = false, scriptAds = false, keyR = false, keyG = false, keyF = false, lightOn = 0, wasFire = false, jit = 0, dry = 0, lightDip = 0, vfov = 50, t = 0;
  // flashlight: the one light Combat owns
  const spot = new THREE.SpotLight(0xe4efff, 0, 46, .36, .55, 1.6); spot.castShadow = false; ctx.scene.add(spot, spot.target); const beam = { type: 'spot', pos: new V3(), dir: new V3(0, 0, -1), angle: .3, color: new THREE.Color(.85, .93, 1), intensity: 0, range: 34 }; ctx.volLights.push(beam);
  // spent cases, real objects in storm time
  const NC = 72, caseMesh = new THREE.InstancedMesh(turn([[0, -.021], [.0052, -.021], [.0052, -.0195], [.0044, -.019], [.0044, -.0175], [.0056, -.0165], [.0054, .011], [.0036, .0155], [.0036, .0215], [.0029, .0215], [.0029, .012], [0, .012]], 14, .0016), new THREE.MeshStandardMaterial({ color: 0xd9a548, metalness: 1, roughness: .2, envMapIntensity: 1.4 }), NC); caseMesh.frustumCulled = false; caseMesh.castShadow = false; ctx.scene.add(caseMesh);
  const cases = Array.from({ length: NC }, () => ({ on: false, rest: false, pos: new V3(0, -999, 0), vel: new V3(), av: new V3(), q: new THREE.Quaternion(), age: 0 })); let ci = 0; m4.makeScale(0, 0, 0); for (let i = 0; i < NC; i++) caseMesh.setMatrixAt(i, m4);
  // slow bullets for Standing Rain
  const NB = 64, bg = turn([[0, -.05], [.0085, -.02], [.012, .008], [.012, .042], [.0105, .046], [0, .046]].reverse(), 14, .001), bMesh = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: 0xc9713a, metalness: 1, roughness: .18, emissive: 0xff5a18, emissiveIntensity: 1.6 }), NB);
  const tg = new THREE.CylinderGeometry(.017, .002, 1, 8, 6, true).rotateX(-Math.PI / 2).translate(0, 0, .5), tMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uStill: ctx.uniforms.uStill }, vertexShader: 'varying float vZ; void main(){ vZ = position.z; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vZ; uniform float uStill; void main(){ float a = pow(1. - vZ, 2.2); gl_FragColor = vec4(vec3(7., 2.4, .6) * a * uStill, 1.); }' }), tMesh = new THREE.InstancedMesh(tg, tMat, NB);
  bMesh.frustumCulled = tMesh.frustumCulled = false; bMesh.count = tMesh.count = 0; ctx.scene.add(bMesh, tMesh); const bullets = [];

  // point in view-camera space -> world position that lands on the same pixel of the world camera
  const toWorld = (pv, out) => { const s = Math.tan(ctx.camera.fov * Math.PI / 360) / Math.tan(ctx.viewCamera.fov * Math.PI / 360); return out.set(pv.x * s, pv.y * s, pv.z).applyMatrix4(ctx.camera.matrixWorld); };
  const gunPoint = (p, out) => { v.set(...p).applyMatrix4(R.gun.matrix).applyMatrix4(R.rig.matrix); return toWorld(v, out); };
  const trace = (o, d, max) => { let best = null; const c = [ctx.enemies?.raycast(o, d, max), ctx.colossus?.raycast?.(o, d, max)], g = ctx.physics.raycast(o, d, max); for (const h of c) if (h && (!best || h.distance < best.distance)) best = h; if (g && (!best || g.distance < best.distance)) best = g; return best; };
  function land(h, dir, dmg) {
    if (!h) return; if (h.enemy) { if (h.enemy === ctx.colossus) { ctx.colossus.hit(h, dmg); ctx.events.emit('enemyHit', { enemy: h.enemy, point: h.point.clone(), normal: h.normal.clone(), part: h.part, killed: false }); } else ctx.enemies.hit(h, dmg, dir); }
    else ctx.events.emit('impact', { point: h.point.clone(), normal: h.normal.clone(), material: h.material, dir: dir.clone(), power: 1 });
  }
  function eject() {
    const c = cases[ci++ % NC], cam = ctx.camera; c.on = true; c.rest = false; c.age = 0; c.fast = 1; gunPoint(PORT, c.pos); const e = cam.matrixWorld.elements, r = () => ctx.rand() - .5;
    c.vel.set(e[0], e[1], e[2]).multiplyScalar(2.3 + r() * .9).addScaledVector(w.set(e[4], e[5], e[6]), 1.75 + r() * .7).addScaledVector(w.set(e[8], e[9], e[10]), .55 + r() * .8).add(w.set(P.vel.x, 0, P.vel.z)); c.av.set(r() * 30, 18 + r() * 26, 26 + r() * 30); c.q.setFromRotationMatrix(cam.matrixWorld); ctx.events.emit('casing', { pos: c.pos.clone(), vel: c.vel.clone() });
  }
  function fire() {
    W.mag--; sinceShot = 0; boltT = 0; const cam = ctx.camera; cam.updateMatrixWorld(true); R.rig.updateMatrix(); R.gun.updateMatrix(); const ads = P.ads, n = burst++;
    // where the reticle points: the bore axis, carried from the weapon camera into the world camera
    v.set(0, 0, -1).transformDirection(R.gun.matrix).transformDirection(R.rig.matrix); const s = Math.tan(cam.fov * Math.PI / 360) / Math.tan(ctx.viewCamera.fov * Math.PI / 360), sp = (.0016 + (1 - ads) * (.011 + Math.min(.016, n * .0016) + P.speed * .0022)) * (P.crouching ? .7 : 1), a = ctx.rand() * 6.2832, rr = Math.sqrt(ctx.rand()) * sp;
    const dir = new V3(v.x / -v.z * s * ads + Math.cos(a) * rr, v.y / -v.z * s * ads + Math.sin(a) * rr, -1).normalize().transformDirection(cam.matrixWorld), origin = new V3().setFromMatrixPosition(cam.matrixWorld), muzzle = gunPoint(MUZZLE, new V3()), h = trace(origin, dir, 600), end = h ? h.point.clone() : origin.clone().addScaledVector(dir, 600);
    ctx.events.emit('shot', { origin, muzzle: muzzle.clone(), dir: dir.clone(), end: end.clone(), weapon: 'rifle' }); const st = ctx.time.still; ctx.flash(muzzle, 0xffb070, st > .4 ? 16 : 42, st > .4 ? .008 : .055, 16);
    if (st > .25) { if (bullets.length >= NB) bullets.shift(); const d2 = end.clone().sub(muzzle); const L = d2.length(); d2.normalize(); bullets.push({ pos: muzzle.clone(), from: muzzle.clone(), dir: L > .5 ? d2 : dir.clone(), life: 0 }); } else land(h, dir, W.damage);
    eject();
    // learnable pattern: climbs, drifts right, then swings left
    const px = [0, .2, .5, .8, .9, .6, .1, -.5, -.9, -1.1, -.8, -.2, .5, 1, .7][Math.min(n, 14)] * (n > 14 ? Math.cos(n * .8) : 1), k = (1 - .32 * ads) * (P.crouching ? .75 : 1), hv = n === 0 ? 1.35 : 1;
    climb.p = Math.min(.12, climb.p + .0074 * k * (n < 8 ? 1.15 : .6)); climb.y += -.0042 * px * k; P.kick.vp += .2 * k * hv; P.kick.vr += (ctx.rand() - .5) * .34 * k; P.kick.vy += (ctx.rand() - .5) * .10 * k;
    rec.vz += .62 * hv * (1 - .35 * ads); rec.vx += (1.15 - .85 * ads) * hv; rec.vy += (ctx.rand() - .5 - px * .3) * (.8 - .6 * ads); rec.vr += (ctx.rand() - .5) * 2.4 * (1 - .5 * ads); jit = 1;
  }
  const W = {
    mag: 30, magSize: 30, reserve: 180, damage: 34, state: 'idle', flashlight: false, bullets, cases, model: R,
    trigger(b) { scriptFire = b; }, setAds(b) { scriptAds = b; }, setLight(b) { W.flashlight = b; },
    reload() { if (reloadT < 0 && flareT < 0 && W.mag < W.magSize && W.reserve > 0) { reloadT = 0; evs = 0; } },
    flareShot() { if (reloadT < 0 && flareT < 0) { flareT = 0; flareFired = false; } },
    update(pdt, dt) {
      if (pdt <= 0) return; pdt = Math.max(pdt, 1e-6); t += pdt; const I = ctx.input, k = I.keys, user = P.control !== 'script';
      if (user) { if (k.KeyR && !keyR) W.reload(); if (k.KeyG && !keyG) W.flareShot(); if (k.KeyF && !keyF) { W.flashlight = !W.flashlight; lightDip = 1; } keyR = !!k.KeyR; keyG = !!k.KeyG; keyF = !!k.KeyF; }
      if (P.reset) { P.reset = false; reloadT = flareT = -1; burst = 0; sprint = 0; sinceShot = 9; boltT = 9; bullets.length = 0; for (const o of [lag, rec, climb, P.kick]) for (const n in o) o[n] = 0; W.state = 'idle'; }
      const busy = reloadT >= 0 || flareT >= 0, want = (user ? I.fire : false) || scriptFire, ads = ((user ? I.ads : false) || scriptAds) && !busy && P.hp > 0; P.ads = damp(P.ads, ads ? 1 : 0, ads ? 13 : 11, pdt); if (P.ads < .001) P.ads = 0; P.firing = want && !busy;
      cool -= pdt; sinceShot += pdt; if (!want && sinceShot > .16) burst = 0;
      if (want && !busy && cool <= 0 && sprint < .45 && P.hp > 0) { if (W.mag > 0) { cool = Math.max(cool, -.02) + 60 / RPM; fire(); } else { if (!wasFire) ctx.events.emit('dryFire', {}); W.reload(); } } wasFire = want; if (cool < 0 && !want) cool = 0;
      // springs
      const spring = (o, x, vx, K, C, d) => { const n = Math.ceil(d / .009); for (let i = 0; i < n; i++) { o[vx] += (-K * o[x] - C * o[vx]) * d / n; o[x] += o[vx] * d / n; } };
      lag.y += P.lookDX; lag.p += P.lookDY; lag.y = clamp(lag.y, -.35, .35); lag.p = clamp(lag.p, -.3, .3); spring(lag, 'y', 'vy', 150, 15, pdt); spring(lag, 'p', 'vp', 150, 15, pdt);
      spring(rec, 'z', 'vz', 420, 25, pdt); spring(rec, 'x', 'vx', 340, 23, pdt); spring(rec, 'y', 'vy', 300, 20, pdt); spring(rec, 'r', 'vr', 320, 16, pdt);
      const K = P.kick; for (const [x, vx, ks] of [['kp', 'vp', 260], ['ky', 'vy', 240], ['kr', 'vr', 220]]) { K[x] ??= 0; spring(K, x, vx, ks, 24, pdt); } const rc = sinceShot > .14 ? 6 : .9; climb.p *= Math.exp(-rc * pdt); climb.y *= Math.exp(-rc * pdt); K.p = K.kp + climb.p; K.y = K.ky + climb.y; K.r = K.kr;
      sprint = damp(sprint, P.sprinting && P.speed > 4 && !busy ? 1 : 0, 9, pdt); crouch = damp(crouch, P.crouching ? 1 : 0, 8, pdt); lightDip = damp(lightDip, 0, 6, pdt); jit = damp(jit, 0, 24, pdt);
      // pose
      const A = ease(P.ads), H = 1 - A, S = ease(clamp(sprint, 0, 1)), am = P.bobAmp, b = P.bob, bq = (1 - .82 * A), g = R.rig; let x = .098 * H, y = -.108 * H - SIGHT_Y * A, z = -.40 * H - .262 * A, rx = .022 * H, ry = .052 * H, rz = -.045 * H;
      x += (-.075) * S; y += (-.045) * S; z += .035 * S; rx += -.30 * S; ry += .86 * S; rz += .34 * S; y -= crouch * .008 * H; rz += crouch * -.05 * H;
      x += Math.sin(b) * (.0062 + S * .017) * am * bq; y += (-Math.abs(Math.cos(b)) * (.0088 + S * .013) + .005) * am * bq; rz += Math.sin(b) * (.012 + S * .045) * am * bq; ry += Math.sin(b) * (.006 + S * .05) * am * bq; rx += Math.sin(b * 2 + .6) * .007 * am * bq;
      x += Math.sin(t * .77) * .0011 * (1 - .75 * A); y += Math.sin(t * 1.55 - .5) * .0021 * (1 - .8 * A); rx += Math.sin(t * 1.55) * .0028 * (1 - .8 * A);
      const lq = 1 - .62 * A; ry += -lag.y * .62 * lq; rx += -lag.p * .58 * lq; x += lag.y * .055 * lq; y += -lag.p * .045 * lq; rz += (lag.y * .5 - P.strafe * .055) * lq; x -= P.strafe * .006 * lq; y += P.dip * -.035 * lq - lightDip * .006; rx += P.dip * .10 * lq + lightDip * .015; y += (P.grounded ? 0 : clamp(-P.vel.y * .004, -.02, .02)) * lq;
      z += rec.z * (1 - .25 * A); rx += rec.x * .22 * (1 - .55 * A); ry += rec.y * .16; rz += rec.r * .10 + Math.sin(t * 190) * jit * .004; x += Math.sin(t * 230) * jit * .0007; y += rec.x * .006 * H;
      // reload
      const J = R; J.mag.position.set(0, 0, 0); J.mag.rotation.set(0, 0, 0); J.mag.visible = true; J.handle.position.z = 0; let handOff = 0, pull = 0; J.handL.visible = true; J.handM.visible = false; J.handL.position.set(0, 0, 0); J.handL.rotation.set(0, 0, 0); J.handM.position.set(0, 0, 0); J.handM.rotation.set(0, 0, 0);
      if (reloadT >= 0) { reloadT += pdt; const T = reloadT; W.state = 'reload';
        kf(T, [[0, 0, 0, 0], [.32, -.045, .035, .05], [.55, -.05, .042, .055], [1.0, -.04, .030, .05], [1.42, -.05, .045, .055], [1.49, -.05, .062, .052], [1.62, -.045, .04, .05], [1.9, -.035, .026, .055], [2.0, -.035, .03, .045], [RELOAD, 0, 0, 0]], a3); x += a3[0]; y += a3[1]; z += a3[2];
        kf(T, [[0, 0, 0, 0], [.32, .20, .20, -.42], [.52, .26, .22, -.50], [.60, .20, .24, -.46], [1.0, .16, .20, -.36], [1.42, .25, .24, -.52], [1.49, .31, .22, -.47], [1.64, .18, .12, -.12], [1.9, .13, .04, .20], [2.0, .17, .06, .15], [2.06, .10, .05, .10], [RELOAD, 0, 0, 0]], b3); rx += b3[0]; ry += b3[1]; rz += b3[2];
        if (T < .2) { kf(T, [[0, 0, 0, 0], [.2, -.05, -.075, .06]], a3); J.handL.position.set(...a3); }
        else if (T > 2.16) { kf(T, [[2.16, -.06, -.05, .07], [RELOAD - .02, 0, 0, 0]], a3); J.handL.position.set(...a3); }
        else { J.handL.visible = false; J.handM.visible = true; kf(T, [[.2, -.07, .03, -.09], [.42, 0, 0, 0], [.5, 0, 0, 0], [.56, -.002, -.03, .004], [.8, -.12, -.36, .10], [1.02, -.13, -.38, .12], [1.34, -.006, -.075, .01], [1.40, 0, -.05, .004], [1.48, 0, 0, 0], [1.54, 0, 0, 0], [1.66, -.045, .05, .02], [1.80, .006, .110, .011], [1.84, .008, .110, .011], [1.97, .008, .110, .056], [2.04, -.012, .116, .072], [2.16, -.07, .03, -.06]], a3); J.handM.position.set(...a3); kf(T, [[.2, 0, 0, -.2], [.42, 0, 0, 0], [.56, 0, 0, 0], [.8, .3, 0, .35], [1.02, .3, 0, .35], [1.34, .05, 0, .04], [1.48, 0, 0, 0], [1.54, 0, 0, 0], [1.78, .1, .15, -.35], [2.0, .1, .15, -.35], [2.16, 0, 0, -.1]], b3); J.handM.rotation.set(...b3); if (T >= .5 && T < 1.48) { J.mag.position.set(...a3); J.mag.rotation.set(...b3); } }
        pull = T > 1.84 && T < 2.0 ? ease((T - 1.84) / .12 > 1 ? 1 : (T - 1.84) / .12) : T >= 2 && T < 2.04 ? 1 - (T - 2) / .04 : 0;
        if (evs === 0 && T > .52) { evs = 1; ctx.events.emit('reload', { stage: 'out' }); rec.vx += .5; } if (evs === 1 && T > 1.48) { evs = 2; const n = Math.min(W.magSize - W.mag, W.reserve); W.mag += n; W.reserve -= n; ctx.events.emit('reload', { stage: 'in' }); rec.vx += 1.1; rec.vr += .9; K.vp += .05; } if (evs === 2 && T > 2.0) { evs = 3; ctx.events.emit('reload', { stage: 'bolt' }); rec.vz -= .25; rec.vr -= 1.1; } if (T >= RELOAD) { reloadT = -1; W.state = 'idle'; } }
      else if (flareT >= 0) { flareT += pdt; const T = flareT; W.state = 'flare'; kf(T, [[0, 0, 0, 0], [.35, -.035, .02, .05], [.8, -.035, .02, .05], [1.25, 0, 0, 0]], a3); x += a3[0]; y += a3[1]; z += a3[2]; kf(T, [[0, 0, 0, 0], [.35, .42, .05, .30], [.8, .42, .05, .30], [1.25, 0, 0, 0]], b3); rx += b3[0]; ry += b3[1]; rz += b3[2];
        if (!flareFired && T > .5) { flareFired = true; ctx.camera.updateMatrixWorld(true); const pos = gunPoint([0, -.03, -.45], new V3()), dir = new V3(0, .32, -1).normalize().transformDirection(ctx.camera.matrixWorld); ctx.events.emit('flareShot', { pos, dir }); ctx.flash(pos, 0xff5030, 120, .12, 20); rec.vz += 1.1; rec.vx += 2.2; K.vp += .35; } if (T >= 1.25) { flareT = -1; W.state = 'idle'; } }
      else W.state = P.sprinting ? 'sprint' : sinceShot < .1 ? 'fire' : 'idle';
      g.position.set(x, y, z); g.rotation.set(rx, ry, rz, 'YXZ');
      // the bolt lives in storm time: in Standing Rain it hangs half open
      boltT += dt; const c = boltT / .068, open = W.mag === 0 && reloadT < 0 ? 1 : Math.max(pull, c < 1 ? Math.sin(Math.min(1, c * 1.02) * Math.PI) ** .8 : 0); R.bolt.position.z = open * .052; R.chamber.visible = W.mag > 0 || reloadT < 0; R.handle.position.z = pull * .045; R.trigger.rotation.x = 0; R.trigger.position.z = damp(R.trigger.position.z, P.firing ? .0032 : 0, 40, pdt);
      const vf = 50 - 9 * A; if (Math.abs(vf - vfov) > .01) { vfov = vf; ctx.viewCamera.fov = vf; ctx.viewCamera.updateProjectionMatrix(); }
      R.glassMat.uniforms.uRet.value = .8 + .5 * A;
      // flashlight
      lightOn = damp(lightOn, W.flashlight ? 1 : 0, 30, pdt); const cam = ctx.camera; cam.updateMatrixWorld(); g.updateMatrix(); gunPoint([-.037, .015, -.42], spot.position); v.set(0, 0, -1).transformDirection(g.matrix).transformDirection(cam.matrixWorld); w.set(0, 0, -1).transformDirection(cam.matrixWorld); v.lerp(w, .6).normalize(); spot.target.position.copy(spot.position).addScaledVector(v, 10); spot.target.updateMatrixWorld(); spot.intensity = 420 * lightOn; beam.pos.copy(spot.position); beam.dir.copy(v); beam.intensity = lightOn * 170; R.lensMat.color.setRGB(.02 + lightOn * 14, .03 + lightOn * 16, .04 + lightOn * 18);
      stepBullets(dt); stepCases(dt, pdt);
    }
  };
  function stepBullets(dt) {
    let n = 0; for (let i = bullets.length - 1; i >= 0; i--) { const B = bullets[i], L = SPEED * dt; B.life += dt; const h = trace(B.pos, B.dir, L + .02); if (h) { land(h, B.dir, W.damage * 1.15); bullets.splice(i, 1); continue; } B.pos.addScaledVector(B.dir, L); if (B.life > 1) bullets.splice(i, 1); }
    for (const B of bullets) { q.setFromUnitVectors(w.set(0, 0, -1), B.dir); m4.compose(B.pos, q, w.set(1.5, 1.5, 1.5)); bMesh.setMatrixAt(n, m4); const len = Math.min(2.2, B.pos.distanceTo(B.from)); m4.compose(B.pos, q, w.set(1, 1, Math.max(.01, len))); tMesh.setMatrixAt(n, m4); n++; } bMesh.count = tMesh.count = n; if (n) { bMesh.instanceMatrix.needsUpdate = tMesh.instanceMatrix.needsUpdate = true; }
  }
  const dq = new THREE.Quaternion(), down = new V3(0, -1, 0), dir = new V3();
  function stepCases(dts, pdt) {
    let any = false; for (let i = 0; i < NC; i++) { const c = cases[i]; if (!c.on) continue; any = true; c.fast *= Math.exp(-6.5 * pdt); const dt = dts + (pdt - dts) * c.fast * ctx.time.still; c.age += dt; if (c.age > 14) { c.on = false; m4.makeScale(0, 0, 0); caseMesh.setMatrixAt(i, m4); continue; } if (c.rest) continue;
      c.vel.y -= 9.8 * dt; const L = c.vel.length() * dt; if (dt > 1e-7 && L > 0) { dir.copy(c.vel).normalize(); const h = ctx.physics.raycast(c.pos, dir, L + .008); if (h && h.material !== 'grate') { c.pos.copy(h.point).addScaledVector(h.normal, .0075); const vn = c.vel.dot(h.normal); c.vel.addScaledVector(h.normal, -vn * 1.42).multiplyScalar(.66); c.av.multiplyScalar(.6).x += (ctx.rand() - .5) * 14; if (Math.abs(vn) > 1.2) ctx.events.emit('caseBounce', { pos: c.pos.clone(), power: Math.min(1, Math.abs(vn) / 5) }); if (c.vel.lengthSq() < .16 && h.normal.y > .6) { c.rest = true; dir.set(0, 0, 1).applyQuaternion(c.q); dir.y = 0; dir.normalize(); c.q.setFromUnitVectors(w.set(0, 0, 1), dir); } } else c.pos.addScaledVector(dir, L); if (c.pos.y < ctx.L.oceanY - 12) c.on = false; }
      const a = c.av.length() * dt; if (a > 0 && !c.rest) { dq.setFromAxisAngle(w.copy(c.av).normalize(), a); c.q.premultiply(dq); } m4.compose(c.pos, c.q, one); caseMesh.setMatrixAt(i, m4); }
    if (any) caseMesh.instanceMatrix.needsUpdate = true;
  }
  return W;
}
