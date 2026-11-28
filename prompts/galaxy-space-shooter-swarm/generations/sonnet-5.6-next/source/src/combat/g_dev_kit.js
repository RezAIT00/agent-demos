// WP-G dev kit (dev scenes only): fake player (WP-F stand-in), scripted ace pilot, chase/cinematic cameras, nebula + star backdrop, lights.
import * as THREE from 'three';
import { Rng, hash32 } from '../core/rng.js';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { buildFallbackPlayer } from './ships.js';
import { makeShipEnvironment, buildPlayerShip } from '../ship/index.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const _m = new THREE.Matrix4(), _up = new V3(0, 1, 0), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _q = new Q4(), _qt = new Q4(), _zero = new V3();

export function lookQuat(out, dir, up = _up) { _m.lookAt(_zero, dir, up); return out.setFromRotationMatrix(_m); }

/** lights + backdrop. returns nothing. sun comes from direction (sx,sy,sz) */
export function addBackdrop(engine, { seed = 1, sun = [0.55, 0.32, -0.77], nebula = true } = {}) {
  engine.sunDirUniv.set(sun[0], sun[1], sun[2]).normalize();
  try { engine.scene.environment = makeShipEnvironment(engine.renderer); } catch (e) { console.warn('[g] no ship environment', e); }
  if (!engine.sunLight) {
    const l = new THREE.DirectionalLight(0xfff1dd, 3.2); l.position.copy(engine.sunDirUniv).multiplyScalar(100); engine.scene.add(l);
    const h = new THREE.HemisphereLight(0x6f86c8, 0x2a2230, 0.9); engine.scene.add(h);
    engine.addSystem({ order: 5, sync(e) { l.position.copy(e.sunDirUniv).multiplyScalar(100); } });
  }
  const rng = new Rng(hash32('stars', seed));
  // stars (far pass only)
  const N = 5000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const z = rng.range(-1, 1), a = rng.range(0, 6.2832), s = Math.sqrt(1 - z * z), R = 8e7;
    pos[i * 3] = s * Math.cos(a) * R; pos[i * 3 + 1] = z * R; pos[i * 3 + 2] = s * Math.sin(a) * R;
    const m = Math.pow(rng.next(), 6) * 7 + 0.35, t = rng.next();
    col[i * 3] = m * (0.8 + 0.3 * t); col[i * 3 + 1] = m * (0.85 + 0.1 * t); col[i * 3 + 2] = m * (1.15 - 0.3 * t);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sm = new THREE.ShaderMaterial({
    vertexShader: 'attribute vec3 color; varying vec3 vC; void main(){ vC = color; gl_PointSize = 1.0 + min(color.g, 4.0) * 0.45; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord - 0.5; float f = smoothstep(0.5, 0.0, length(q)); gl_FragColor = vec4(vC * f, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(sg, sm); stars.frustumCulled = false; stars.layers.set(LAYER_FAR_ONLY); engine.scene.add(stars);
  if (nebula) {
    const g = new THREE.SphereGeometry(1e8, 48, 24);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uSeed: { value: seed * 1.37 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uSeed; varying vec3 vD;
        float h(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y), mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
        float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }
        void main(){ vec3 d = normalize(vD);
          float n = fbm(d * 2.6 + uSeed), m = fbm(d * 5.5 - uSeed * 2.0 + n * 1.3), band = exp(-pow(d.y * 2.2 + 0.25 * sin(d.x * 3.0), 2.0));
          float cl = smoothstep(0.42, 0.9, n) * (0.35 + 0.65 * m);
          vec3 c1 = vec3(0.10, 0.05, 0.28), c2 = vec3(0.02, 0.25, 0.34), c3 = vec3(0.55, 0.14, 0.2);
          vec3 col = mix(c1, c2, smoothstep(0.3, 0.8, m)) * cl * 1.1 + c3 * pow(cl, 3.0) * 0.5 * smoothstep(0.5, 0.9, n);
          col += vec3(0.06, 0.07, 0.12) * band * (0.4 + m) + vec3(0.01, 0.012, 0.02);
          gl_FragColor = vec4(col * 0.9, 1.0); }`,
    });
    const neb = new THREE.Mesh(g, m); neb.frustumCulled = false; neb.layers.set(LAYER_FAR_ONLY); neb.renderOrder = -10; engine.scene.add(neb);
  }
}

/** WP-F stand-in: engine.player with the contract shape + a model; damage model: shield then hull, regen so the show goes on */
export function makeFakePlayer(engine, { pos = [0, 0, 0], tier = 2, seed = 3, fallback = false } = {}) {
  let model; try { model = fallback ? buildFallbackPlayer() : buildPlayerShip({ tier, seed }); } catch (e) { console.warn('[g] player model fallback', e); model = buildFallbackPlayer(); }
  engine.scene.add(model.group);
  const player = {
    ship: { pos: new V3(...pos), vel: new V3(), quat: new Q4(), angVel: new V3(), mode: 'combat', throttle: 0.8, boosting: false, gearDown: false, speed: 0, altitude: 1e7, nearest: null },
    stats: { hull: 100, hullMax: 100, shield: 100, shieldMax: 100, energy: 100, energyMax: 100, warpCharge: 0 },
    model, camera: { mode: 'chase', shake(a) { this.shk = Math.max(this.shk || 0, a); }, shk: 0, setMode() {} },
    hits: 0, deaths: 0,
    damage(amount, dirLocal) {
      const s = this.stats; this.hits++; this.lastHit = engine.time;
      const ab = Math.min(s.shield, amount); s.shield -= ab; s.hull -= amount - ab;
      this.camera.shk = Math.max(this.camera.shk, 0.12);
      engine.emit('player:hit', { amount });
      if (s.hull <= 0) { this.deaths++; s.hull = s.hullMax; s.shield = s.shieldMax; engine.emit('player:destroyed', {}); }
    },
    teleport(p) { this.ship.pos.copy(p); }, respawn() {}, setTier() {},
  };
  engine.player = player;
  engine.addSystem({ order: 45, sync(e) { model.group.position.copy(e.rel(player.ship.pos, _a)); model.group.quaternion.copy(player.ship.quat); } });
  return player;
}

/** scripted ace pilot: pursues the best target, weaves, breaks off when close, fires. deterministic. */
export function addPilot(engine, { seed = 1, speed = 230, turn = 1.9, fire = true, orbitWhenIdle = true } = {}) {
  const P = engine.player, sh = P.ship, st = P.stats, rng = new Rng(hash32('pilot', seed));
  let t = 0, mT = 4, breakT = 0, breakDir = new V3(), idleYaw = 0;
  const sys = {
    order: 20,
    update(dt) {
      if (!(dt > 0)) return;
      t += dt; mT -= dt; breakT -= dt;
      const cb = engine.combat;
      const tgt = (cb.target && !cb.target.dead) ? cb.target : cb.nearestHostile(sh.pos, 9000);
      const fwd = _a.set(0, 0, -1).applyQuaternion(sh.quat);
      let want = _b.copy(fwd), dist = 1e9;
      if (tgt) {
        _c.copy(tgt.pos).sub(sh.pos); dist = _c.length();
        const tof = dist / 1750; _c.addScaledVector(tgt.vel, tof).addScaledVector(sh.vel, -tof);
        want.copy(_c).normalize();
        if (dist < 150 && breakT <= 0) { breakT = rng.range(1.2, 2.0); breakDir.set(rng.range(-1, 1), rng.range(-0.6, 0.6), rng.range(-1, 1)).normalize(); }
        if (breakT > 0) want.copy(breakDir);
        else { // a little weave so the camera has something to chew on
          _d.crossVectors(want, _up).normalize(); want.addScaledVector(_d, Math.sin(t * 1.7) * 0.05).normalize();
        }
      } else if (orbitWhenIdle) { idleYaw += dt * 0.6; want.set(Math.sin(idleYaw), 0.1 * Math.sin(idleYaw * 0.7), -Math.cos(idleYaw)).normalize(); }
      // orient
      _up.set(0, 1, 0).applyQuaternion(sh.quat); if (Math.abs(want.dot(_up)) > 0.99) _up.set(1, 0, 0).applyQuaternion(sh.quat);
      lookQuat(_qt, want, _up); sh.quat.rotateTowards(_qt, turn * dt);
      fwd.set(0, 0, -1).applyQuaternion(sh.quat);
      const spd = breakT > 0 ? speed * 1.4 : (tgt && dist < 450 ? speed * 0.8 : speed);
      sh.speed += (spd - sh.speed) * Math.min(1, 1.2 * dt);
      sh.vel.copy(fwd).multiplyScalar(sh.speed); sh.pos.addScaledVector(sh.vel, dt);
      st.energy = Math.min(st.energyMax, st.energy + 26 * dt); st.shield = Math.min(st.shieldMax, st.shield + 6 * dt);
      st.hull = Math.min(st.hullMax, st.hull + 3 * dt);
      if (fire && tgt && breakT <= 0) {
        const ang = fwd.angleTo(want);
        if (ang < 0.035 && dist < 1700) cb.fire('player', 'primary');
        if (mT <= 0 && dist > 500 && dist < 2600 && ang < 0.25) { if (cb.fire('player', 'secondary')) mT = rng.range(3.5, 6); }
      }
    },
  };
  engine.addSystem(sys);
  return sys;
}


/** camera rig (order 40): mode 'chase' | 'side' | 'orbit' | 'front' | 'far'. Writes engine.camPos/camQuat/fov. */
export function addCamera(engine, { mode = 'chase', fov = 62, dist = 40, height = 7.5 } = {}) {
  const P = engine.player, sh = P.ship, pos = new V3(), look = new V3(), want = new V3();
  const fwd = new V3(), up = new V3(), right = new V3(), dirv = new V3(), tmp = new V3(), qq = new Q4(), qr = new Q4();
  let inited = false, yawO = 0;
  const sys = {
    order: 40,
    update(dt) {
      const cb = engine.combat;
      const tgt = cb.target && !cb.target.dead ? cb.target : cb.nearestHostile(sh.pos, 9000);
      fwd.set(0, 0, -1).applyQuaternion(sh.quat); up.set(0, 1, 0).applyQuaternion(sh.quat); right.set(1, 0, 0).applyQuaternion(sh.quat);
      if (mode === 'chase') { want.copy(sh.pos).addScaledVector(fwd, -dist).addScaledVector(up, height); look.copy(sh.pos).addScaledVector(fwd, 170); }
      else if (mode === 'side') { want.copy(sh.pos).addScaledVector(right, dist * 1.5).addScaledVector(up, height * 0.5).addScaledVector(fwd, -dist * 0.3); look.copy(sh.pos).addScaledVector(fwd, 80); }
      else if (mode === 'front') { want.copy(sh.pos).addScaledVector(fwd, dist * 1.7).addScaledVector(up, height * 0.5).addScaledVector(right, dist * 0.4); look.copy(sh.pos).addScaledVector(fwd, -10); }
      else if (mode === 'orbit') { yawO += dt * 0.25; want.copy(sh.pos); want.x += Math.cos(yawO) * dist * 2.4; want.y += height * 2; want.z += Math.sin(yawO) * dist * 2.4; look.copy(sh.pos).addScaledVector(fwd, 60); }
      else { const t2 = tgt ? tgt.pos : tmp.copy(sh.pos).addScaledVector(fwd, 300); want.copy(sh.pos).lerp(t2, 0.5).addScaledVector(right, 300).addScaledVector(up, 80); look.copy(sh.pos).lerp(t2, 0.5); }
      if (!inited) { pos.copy(want); inited = true; }
      pos.lerp(want, Math.min(1, (mode === 'chase' ? 8 : 3) * dt));
      engine.camPos.copy(pos);
      dirv.copy(look).sub(pos).normalize();
      // keep a touch of the ship's roll in chase mode
      if (mode === 'chase') { tmp.set(0, 1, 0).applyQuaternion(sh.quat); const r = tmp.dot(right) ; lookQuat(qq, dirv, up.set(0, 1, 0).addScaledVector(right, r * 0.5).normalize()); }
      else lookQuat(qq, dirv, up.set(0, 1, 0));
      const cam = P.camera;
      if (cam.shk > 0.002) { cam.shk *= Math.exp(-5 * dt); const k = cam.shk * 1.6, tt = engine.time; engine.camPos.x += Math.sin(tt * 91) * k; engine.camPos.y += Math.sin(tt * 77 + 1) * k; engine.camPos.z += Math.sin(tt * 83 + 2) * k; }
      engine.camQuat.copy(qq); engine.fov = fov + Math.min(6, sh.speed / 80);
    },
  };
  engine.addSystem(sys);
  return sys;
}
