// B2 surface life - ground particles (pollen / dust / sand / snow / embers / spores / sparkle).
// A wrapped box of N quads around the camera; positions are computed in the vertex shader from a world-fixed lattice (planet axes),
// so the CPU only uploads ~10 uniforms per frame. Camera speed stretches them into streaks (sense of speed near the ground).
import * as THREE from 'three';
import { PART_VS, PART_FS } from './shaders.js';
import { ihash } from './util.js';

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

export class GroundParticles {
  constructor(engine, sys, cfg) {
    this.cfg = cfg; this.on = !!cfg;
    this.lastCam = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.have = false;
    if (!cfg) return;
    const n = cfg.count, seeds = new Float32Array(n * 4);
    let s = (sys.seed ^ 0x6a09e667) >>> 0 || 1;
    const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    for (let i = 0; i < n * 4; i++) seeds[i] = rnd();
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), cfg.box);
    this.uni = {
      ...engine.shared,
      uBoxOff: { value: new THREE.Vector3() }, uToView: { value: new THREE.Matrix3() }, uUpP: { value: new THREE.Vector3(0, 1, 0) },
      uFlowP: { value: new THREE.Vector3() }, uVelV: { value: new THREE.Vector3() }, uBox: { value: cfg.box }, uFall: { value: cfg.fall },
      uSize: { value: cfg.size }, uStreak: { value: cfg.streak ? 1 : 0 }, uTau: { value: 0.03 }, uTwinkle: { value: cfg.twinkle || 0 },
      uColA: { value: new THREE.Vector3(...cfg.colA) }, uColB: { value: new THREE.Vector3(...cfg.colB) }, uBoost: { value: 1 }, uBand: { value: cfg.band || 0 }, uGroundAlt: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: PART_VS, fragmentShader: PART_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.visible = false; this.mesh.name = 'surface-particles'; this.mesh.renderOrder = 6;
    this.geo = g; this.mat = mat; this.sys = sys; this.engine = engine;
    sys.group.add(this.mesh);
  }

  update(dt, engine, sys) {
    if (!this.on) return;
    if (dt > 0 && this.have) {
      _v.copy(engine.camPos).sub(this.lastCam).multiplyScalar(1 / dt);
      this.vel.lerp(_v, Math.min(1, dt * 6));
    }
    if (dt > 0 || !this.have) { this.lastCam.copy(engine.camPos); this.have = true; }
  }

  sync(engine, sys) {
    if (!this.on) return;
    const body = sys.body, c = sys.camLocal, box = this.cfg.box, u = this.uni;
    const vis = sys.groundAlt < (this.cfg.band ? 140 : 70) && sys.terrain;
    this.mesh.visible = !!vis;
    if (!vis) return;
    u.uBoxOff.value.set(((c.x % box) + box) % box, ((c.y % box) + box) % box, ((c.z % box) + box) % box);
    _q.copy(engine.camQuat).invert().multiply(body.quat || _q2.identity());
    _m4.makeRotationFromQuaternion(_q); u.uToView.value.setFromMatrix4(_m4);
    u.uUpP.value.copy(c).multiplyScalar(1 / sys.camR);
    _v2.crossVectors(sys.windAxis, u.uUpP.value); const l = _v2.length(); if (l > 0.01) _v2.multiplyScalar(this.cfg.flow / Math.max(l, 0.5));
    u.uFlowP.value.copy(_v2);
    // camera velocity in view space (negated inside the shader so streaks trail behind the motion)
    _v.copy(this.vel).applyQuaternion(_q2.copy(engine.camQuat).invert());
    u.uVelV.value.copy(_v);
    u.uTwinkle.value = this.cfg.twinkle || 0;
    u.uGroundAlt.value = sys.groundAlt;
    // dusk: pollen turns into fireflies; mist takes the colour of the light
    const sinEl = sys.U.uSunLocal.value.dot(u.uUpP.value), dusk = 1 - Math.min(1, Math.max(0, (sinEl - 0.03) / 0.27));
    u.uBoost.value = 1 + (this.cfg.dusk || 0) * dusk;
    if (this.cfg.mul) { const sc = engine.sunColor, k = this.cfg.mul / 3, up = Math.max(0.15, Math.min(1, sinEl * 3)); u.uColA.value.set(this.cfg.colA[0] * sc.x * k * up, this.cfg.colA[1] * sc.y * k * up, this.cfg.colA[2] * sc.z * k * up); u.uColB.value.set(this.cfg.colB[0] * sc.x * k * up, this.cfg.colB[1] * sc.y * k * up, this.cfg.colB[2] * sc.z * k * up); }
  }

  dispose() {
    if (!this.on) return;
    this.geo.dispose(); this.mat.dispose(); this.sys.group.remove(this.mesh);
  }
}
