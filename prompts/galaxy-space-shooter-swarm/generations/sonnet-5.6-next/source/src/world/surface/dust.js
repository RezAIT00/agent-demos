// B2b surface life - thruster ground-effect dust. When the ship hovers / flies low with thrust, a radial dust / sand / snow / ash / spray cloud
// blasts out from the ground under it; touchdown and takeoff fire bursts, and a slow settling cloud lingers after landing.
// Particles are stateless on the GPU (spawn time + initial velocity live in a ring buffer; motion is analytic), so the CPU only writes spawns.
import * as THREE from 'three';
import { DUST_VS, DUST_FS } from './shaders.js';
import { ihash, xs32, clamp, sstep, TAU } from './util.js';

const N = 1500;
const _v = new THREE.Vector3(), _up = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _gp = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m4 = new THREE.Matrix4();
const IDENT = new THREE.Quaternion();

/** palette per WP-B biome id (linear albedo pairs) -> {a, b, opacity, buoy, drag, heavy}. Alien kits override by planet type. */
function palette(type, id, water) {
  if (water) return { a: [0.7, 0.82, 0.88], b: [0.92, 0.96, 1.0], opacity: 0.55, buoy: -0.6, drag: 1.7, size: 0.8 };       // sea spray
  if (type === 'lava') return { a: [0.035, 0.03, 0.03], b: [0.09, 0.07, 0.06], opacity: 0.85, buoy: 0.7, drag: 1.0, hot: 0.6 };  // black ash
  if (type === 'toxic') return { a: [0.3, 0.36, 0.06], b: [0.45, 0.5, 0.12], opacity: 0.7, buoy: 0.55, drag: 1.1 };
  if (type === 'crystal' && id !== 11 && id !== 12) return { a: [0.18, 0.24, 0.46], b: [0.42, 0.34, 0.62], opacity: 0.6, buoy: 0.5, drag: 1.1 };
  switch (id) {
    case 11: case 12: return { a: [0.8, 0.86, 0.93], b: [0.95, 0.97, 1.0], opacity: 0.75, buoy: 0.15, drag: 1.25, size: 1.1 };      // snow
    case 2: case 8: case 7: case 20: return { a: type === 'desert' ? [0.5, 0.3, 0.16] : [0.56, 0.42, 0.24], b: [0.72, 0.54, 0.32], opacity: 0.75, buoy: 0.45, drag: 1.05 };  // sand
    case 19: return { a: [0.42, 0.18, 0.09], b: [0.6, 0.3, 0.15], opacity: 0.75, buoy: 0.45, drag: 1.05 };                         // red mesa dust
    case 13: case 9: case 18: return { a: [0.14, 0.13, 0.12], b: [0.3, 0.28, 0.25], opacity: 0.7, buoy: 0.5, drag: 1.1 };        // rock / regolith
    case 15: return { a: [0.18, 0.24, 0.46], b: [0.42, 0.34, 0.62], opacity: 0.6, buoy: 0.5, drag: 1.1 };
    case 16: return { a: [0.3, 0.36, 0.06], b: [0.45, 0.5, 0.12], opacity: 0.7, buoy: 0.55, drag: 1.1 };
    case 17: return { a: [0.3, 0.1, 0.34], b: [0.5, 0.22, 0.5], opacity: 0.65, buoy: 0.55, drag: 1.1 };
    default: return { a: [0.22, 0.17, 0.11], b: [0.34, 0.28, 0.18], opacity: 0.6, buoy: 0.5, drag: 1.1 };                          // soil / forest floor
  }
}

export class ThrusterDust {
  constructor(engine, sys) {
    this.engine = engine; this.sys = sys; this.head = 0; this.acc = 0; this.dirty = false; this.settle = 0;
    this.rng = (ihash(sys.seed, 0xd057, 3, 5) | 1) >>> 0;
    this.anchor = new THREE.Vector3(); this.hasAnchor = false;
    this.pal = palette(sys.type, 3, false); this.palKey = -1; this.biomeId = 3; this.water = false; this.frame = 0;
    this.arr = new Float32Array(N * 12);
    for (let i = 0; i < N; i++) { this.arr[i * 12 + 3] = -1e9; this.arr[i * 12 + 7] = 1; }
    const ib = (this.ib = new THREE.InstancedInterleavedBuffer(this.arr, 12, 1)); ib.setUsage(THREE.DynamicDrawUsage);
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('aO', new THREE.InterleavedBufferAttribute(ib, 4, 0));
    g.setAttribute('aV', new THREE.InterleavedBufferAttribute(ib, 4, 4));
    g.setAttribute('aD', new THREE.InterleavedBufferAttribute(ib, 4, 8));
    g.instanceCount = N;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.U = {
      ...engine.shared, uUpView: sys.U.uUpView, uAmbSky: sys.U.uAmbSky,
      uAnchorView: { value: new THREE.Vector3() }, uToView: { value: new THREE.Matrix3() }, uUpP: { value: new THREE.Vector3(0, 1, 0) },
      uBuoy: { value: 0.5 }, uDrag: { value: 1.1 }, uDustA: { value: new THREE.Vector3(0.3, 0.25, 0.2) }, uDustB: { value: new THREE.Vector3(0.4, 0.35, 0.3) }, uOpacity: { value: 0.7 },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    // thruster light pool on the ground under the ship
    const gg = new THREE.PlaneGeometry(2, 2); gg.rotateX(-Math.PI / 2);
    this.glowU = { ...engine.shared, uGlow: { value: new THREE.Vector3(0.5, 0.85, 1.0) }, uInt: { value: 0 } };
    this.glow = new THREE.Mesh(gg, new THREE.ShaderMaterial({
      uniforms: this.glowU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uTime;\nuniform vec3 uGlow;\nuniform float uInt;\nvarying vec2 vUv;\nvoid main() {\n  float d = length(vUv);\n  float a = pow(max(1.0 - d, 0.0), 2.3);\n  float fl = 0.88 + 0.08 * sin(uTime * 53.0) + 0.04 * sin(uTime * 97.0 + 1.3);\n  gl_FragColor = vec4(uGlow * uInt * a * fl, 1.0);\n}',
    }));
    this.glow.frustumCulled = false; this.glow.visible = false; this.glow.renderOrder = 6; this.glow.name = 'surface-thruster-glow';
    sys.group.add(this.glow);
    this.glowI = 0; this.glowR = 6; this.glowGp = new THREE.Vector3(); this.glowOn = false;
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.renderOrder = 7; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'surface-dust';
    sys.group.add(this.mesh);
  }

  rnd() { this.rng = xs32(this.rng); return this.rng / 4294967296; }

  /** world-fixed spawn at planet-local ground point gp (doubles); dir = planet-up there. */
  spawn(gp, up, count, o) {
    if (!this.hasAnchor || this.anchor.distanceToSquared(gp) > 200 * 200) this.rebase(gp);
    const a = this.arr, t = this.engine.time;
    // tangent basis
    _t1.set(0, 1, 0); if (Math.abs(up.y) > 0.95) _t1.set(1, 0, 0);
    _t2.crossVectors(up, _t1).normalize(); _t1.crossVectors(_t2, up).normalize();
    const pal = this.pal;
    for (let n = 0; n < count; n++) {
      const i = this.head; this.head = (this.head + 1) % N;
      const th = o.ring ? (n / count) * TAU + this.rnd() * 0.5 : this.rnd() * TAU, c = Math.cos(th), s = Math.sin(th);
      const sp = (o.v0 + (o.v1 - o.v0) * this.rnd());
      const r0 = o.r0 + (o.r1 - o.r0) * this.rnd();
      const ox = gp.x - this.anchor.x + (_t1.x * c + _t2.x * s) * r0 + up.x * 0.35;
      const oy = gp.y - this.anchor.y + (_t1.y * c + _t2.y * s) * r0 + up.y * 0.35;
      const oz = gp.z - this.anchor.z + (_t1.z * c + _t2.z * s) * r0 + up.z * 0.35;
      const vu = o.up0 + (o.up1 - o.up0) * this.rnd();
      const k = i * 12;
      a[k] = ox; a[k + 1] = oy; a[k + 2] = oz; a[k + 3] = t;
      a[k + 4] = (_t1.x * c + _t2.x * s) * sp + up.x * vu; a[k + 5] = (_t1.y * c + _t2.y * s) * sp + up.y * vu; a[k + 6] = (_t1.z * c + _t2.z * s) * sp + up.z * vu;
      a[k + 7] = o.l0 + (o.l1 - o.l0) * this.rnd();
      a[k + 8] = this.rnd(); a[k + 9] = (o.s0 + (o.s1 - o.s0) * this.rnd()) * (pal.size || 1); a[k + 10] = o.int * (0.7 + 0.5 * this.rnd()); a[k + 11] = o.hot || 0;
    }
    this.dirty = true;
  }

  rebase(gp) {
    if (this.hasAnchor) {
      const dx = this.anchor.x - gp.x, dy = this.anchor.y - gp.y, dz = this.anchor.z - gp.z, a = this.arr;
      for (let i = 0; i < N; i++) { const k = i * 12; if (a[k + 3] > -1e8) { a[k] += dx; a[k + 1] += dy; a[k + 2] += dz; } }
      this.dirty = true;
    }
    this.anchor.copy(gp); this.hasAnchor = true;
  }

  groundPoint(local, out) {
    const sys = this.sys, r = local.length(); _up.copy(local).multiplyScalar(1 / r);
    const h = Math.max(sys.terrain.height(_up.x, _up.y, _up.z), sys.sea > -1e8 ? sys.alt0 : -1e9);
    out.copy(_up).multiplyScalar(sys.R + h);
    return r - sys.R - h;     // altitude of `local` above the (sea-clamped) ground
  }

  /** touchdown / takeoff burst around the ship's ground point */
  burst(kind) {
    const sys = this.sys, ship = this.engine.player && this.engine.player.ship;
    if (!ship || !sys.terrain) return;
    _v.copy(ship.pos).sub(sys.body.centerUniv).applyQuaternion(_q.copy(sys.body.quat || IDENT).invert());
    const alt = this.groundPoint(_v, _gp);
    this.refreshBiome(_gp, true);
    _up.copy(_gp).normalize();
    const big = kind === 'land' ? 1 : 0.8;
    this.spawn(_gp, _up, 130, { ring: true, v0: 7 * big, v1: 24 * big, up0: 0.6, up1: 4.5, r0: 2, r1: 7, l0: 1.8, l1: 4.0, s0: 0.9, s1: 2.3, int: 0.55, hot: kind === 'takeoff' ? 0.8 : 0.35 });
    this.spawn(_gp, _up, 90, { ring: false, v0: 0.8, v1: 6.5, up0: 0.2, up1: 2.2, r0: 1, r1: 10, l0: 4, l1: 8, s0: 1.8, s1: 4.2, int: 0.4, hot: 0 });   // slow settling cloud
    this.spawn(_gp, _up, 54, { ring: true, v0: 18, v1: 21, up0: 0.2, up1: 0.9, r0: 3, r1: 4.2, l0: 1.0, l1: 1.5, s0: 0.9, s1: 1.4, int: 0.7, hot: 0 });                       // shock ring
    this.spawn(_gp, _up, 70, { ring: false, v0: 9, v1: 36, up0: 2, up1: 10, r0: 1, r1: 5, l0: 0.9, l1: 2.1, s0: 0.07, s1: 0.17, int: 1.3, hot: -0.25 });                    // flecks / grit
    this.settle = kind === 'land' ? 3.5 : 0;
  }

  refreshBiome(gp, force) {
    const sys = this.sys; if (!sys.terrain || (!force && (this.frame & 15) !== 0)) return;
    _up.copy(gp).normalize();
    const h = sys.terrain.height(_up.x, _up.y, _up.z);
    const water = sys.sea > -1e8 && h < sys.sea;
    const id = water ? 0 : (sys.terrain.biome(_up.x, _up.y, _up.z, h).id | 0);
    this.water = water; this.biomeId = id;
    const p = palette(sys.type, id, water);
    this.pal = p;
    this.U.uBuoy.value = p.buoy; this.U.uDrag.value = p.drag; this.U.uOpacity.value = p.opacity;
    this.U.uDustA.value.set(p.a[0], p.a[1], p.a[2]); this.U.uDustB.value.set(p.b[0], p.b[1], p.b[2]);
  }

  update(dt, engine, sys) {
    this.frame++;
    const ship = engine.player && engine.player.ship;
    if (!ship || !sys.terrain || !(ship.pos && ship.pos.x === ship.pos.x)) return;
    _v.copy(ship.pos).sub(sys.body.centerUniv).applyQuaternion(_q.copy(sys.body.quat || IDENT).invert());
    const gAlt = this.groundPoint(_v, _gp);
    if (!(gAlt < 120)) { this.settle = 0; this.glowOn = false; return; }
    this.refreshBiome(_gp, false);
    _up.copy(_gp).normalize();
    const mode = ship.mode;
    let f = 0;
    if (mode !== 'landed' && mode !== 'cruise' && mode !== 'warp' && mode !== 'dead') {
      const thr = clamp(ship.throttle || 0, 0, 1), spd = ship.speed || 0, hover = 1 - sstep(12, 80, spd);
      f = clamp(0.15 + 0.85 * Math.max(thr, hover * 0.55) + (ship.boosting ? 0.3 : 0), 0, 1);
    }
    const k0 = 1 - sstep(9, 48, gAlt), k = k0 * k0;
    let rate = 300 * f * k;
    if (this.settle > 0) { rate += 28 * (this.settle / 3.5); this.settle = Math.max(0, this.settle - dt); }
    this.glowI = 3.4 * f * k0; this.glowR = 5 + 0.38 * Math.max(gAlt, 0); this.glowGp.copy(_gp); this.glowOn = this.glowI > 0.02;
    if (rate <= 0.01 || dt <= 0) return;
    this.acc += rate * dt;
    const n = Math.min(40, Math.floor(this.acc)); this.acc -= n; if (this.acc > 3) this.acc = 3;
    if (n > 0) {
      const close = clamp(1 - gAlt / 30, 0, 1);
      if (n > 1) this.spawn(_gp, _up, Math.max(1, Math.round(n * 0.35)), { ring: false, v0: 8 + 16 * f, v1: 14 + 26 * f, up0: 1.5, up1: 7, r0: 0.5, r1: 4, l0: 0.7, l1: 1.6, s0: 0.06, s1: 0.15, int: 1.2 * k0, hot: -0.2 });
      this.spawn(_gp, _up, n, { ring: false, v0: 5 + 14 * f * (0.4 + 0.6 * k0), v1: 10 + 20 * f * (0.4 + 0.6 * k0), up0: 0.4, up1: 2.4, r0: 0.5, r1: 3.5 + 3 * close, l0: 1.3, l1: 3.2, s0: 0.8, s1: 2.2, int: 0.28 + 0.3 * k0, hot: gAlt < 22 ? 0.35 * f : 0 });
    }
  }

  sync(engine, sys) {
    const dirty = this.dirty;
    this.mesh.visible = this.hasAnchor && (sys.groundAlt < 400 || this.settle > 0);
    if (!this.mesh.visible) { this.glow.visible = false; return; }
    const u = this.U, body = sys.body;
    _v.copy(this.anchor).applyQuaternion(body.quat || IDENT).add(body.centerUniv).sub(engine.origin).applyQuaternion(_q2.copy(engine.camQuat).invert());
    u.uAnchorView.value.copy(_v);
    _q.copy(engine.camQuat).invert().multiply(body.quat || _q2.identity());
    _m4.makeRotationFromQuaternion(_q); u.uToView.value.setFromMatrix4(_m4);
    u.uUpP.value.copy(sys.camLocal).multiplyScalar(1 / sys.camR);
    if (dirty) { this.ib.needsUpdate = true; this.dirty = false; }
    const on = this.glowOn && sys.groundAlt < 140;
    this.glow.visible = on;
    if (on) {
      _v.copy(this.glowGp).applyQuaternion(body.quat || IDENT).add(body.centerUniv); engine.rel(_v, this.glow.position);
      _up.copy(this.glowGp).normalize(); _t1.copy(_up).applyQuaternion(body.quat || IDENT);
      this.glow.quaternion.setFromUnitVectors(_t2.set(0, 1, 0), _t1);
      this.glow.position.addScaledVector(_t1, 0.35);
      this.glow.scale.set(this.glowR, 1, this.glowR);
      this.glowU.uInt.value = this.glowI;
    }
  }

  dispose() { this.geo.dispose(); this.mat.dispose(); this.glow.geometry.dispose(); this.glow.material.dispose(); this.sys.group.remove(this.mesh); this.sys.group.remove(this.glow); }
}
