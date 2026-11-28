// D2 space dust: near-camera debris streaks that convey SPEED in empty space. engine.spaceDust (created by installSky).
//   Two static fields of particles fixed in the UNIVERSE frame, wrapped toroidally around the camera (exact: offset = camPos mod L in doubles), drawn as
//   motion-blurred quads (screen-space width, length = speed x shutter). Speed = camera velocity relative to the nearest body (ship.vel if present, else finite
//   difference). Works from 1 m/s (faint drifting specks) to 3e6 m/s (long streaks). Fades with engine.skyInfo.dim (atmosphere) and when stationary.
import * as THREE from 'three';
import { hash32 } from '../core/rng.js';
import { skyInfo } from './state.js';

const VS = /* glsl */ `
attribute vec2 corner;      // x: -1..1 across the streak, y: 0 head, 1 tail
attribute vec4 aSeed;       // xyz: fixed position in [0,1)^3 of the wrap cube, w: brightness
uniform vec3 uOff;          // camPos mod L (metres)
uniform mat3 uV;            // universe -> view rotation
uniform vec3 uVel;          // apparent velocity of the dust in VIEW space (m/s)
uniform float uL, uShutter, uRin, uRout, uAmp, uFarMin, uPxW;
uniform vec2 uRes;
varying float vA;
varying vec2 vC;
void main() {
  vec3 p = (fract(aSeed.xyz - uOff / uL) - 0.5) * uL;
  float r = length(p);
  vec3 h = uV * p;
  vec3 t = h - uVel * uShutter;
  float fade = (1.0 - smoothstep(0.62 * uRout, uRout, r)) * smoothstep(uRin, uRin * 3.0, r) * smoothstep(uFarMin, uFarMin * 1.6 + 1.0, r);
  vA = aSeed.w * fade * uAmp;
  float n = 0.25;
  if (h.z > -n && t.z > -n) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (h.z > -n) h = mix(h, t, (-n - h.z) / (t.z - h.z));
  if (t.z > -n) t = mix(h, t, (-n - h.z) / (t.z - h.z));
  vec4 ch = projectionMatrix * vec4(h, 1.0);
  vec4 ct = projectionMatrix * vec4(t, 1.0);
  vec2 nh = ch.xy / ch.w, nt = ct.xy / ct.w;
  vec2 dpx = (nt - nh) * uRes * 0.5;
  float len = length(dpx);
  vec2 dir = len > 1e-4 ? dpx / len : vec2(1.0, 0.0);
  float L2 = max(len, 1.6);
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 head = nh;
  vec2 tail = nh + dir * L2 * 2.0 / uRes;
  vec2 pos = mix(head, tail, corner.y) + perp * corner.x * uPxW * 2.0 / uRes;
  vC = corner;
  gl_Position = vec4(pos, ch.z / ch.w, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
varying float vA;
varying vec2 vC;
uniform vec3 uColor;
void main() {
  float across = 1.0 - vC.x * vC.x;
  float along = mix(1.0, 0.08, vC.y);
  float a = vA * across * along;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uColor * a, 1.0);
}`;

function makeLayer(n, seed) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const h = (k) => hash32(seed, i, k) / 4294967296;
    s[i * 4] = h(1); s[i * 4 + 1] = h(2); s[i * 4 + 2] = h(3);
    s[i * 4 + 3] = 0.25 + 0.75 * Math.pow(h(4), 2.2) * (h(5) < 0.06 ? 2.2 : 1);
  }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4));
  g.instanceCount = n;
  return g;
}

export class SpaceDust {
  constructor(engine, opts = {}) {
    this.engine = engine; this.order = 61; this.enabled = true;
    this.amount = opts.amount != null ? opts.amount : 1;
    this.vel = new THREE.Vector3(); this.speed = 0; this.prev = new THREE.Vector3(); this.have = false;
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._m4 = new THREE.Matrix4();
    this.layers = [];
    const defs = [
      { n: opts.nNear || 1500, L: 760, rIn: 3, rOut: 340, farMin: 0, seed: 101 },     // near pass (0.1..600 m)
      { n: opts.nFar || 800, L: 9000, rIn: 40, rOut: 4300, farMin: 620, seed: 202 },  // mid pass (>600 m)
    ];
    for (const d of defs) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VS, fragmentShader: FS,
        uniforms: {
          uOff: { value: new THREE.Vector3() }, uV: { value: new THREE.Matrix3() }, uVel: { value: new THREE.Vector3() }, uL: { value: d.L }, uShutter: { value: 1 / 45 },
          uRin: { value: d.rIn }, uRout: { value: d.rOut }, uAmp: { value: 1 }, uFarMin: { value: d.farMin }, uPxW: { value: 1.1 }, uRes: { value: new THREE.Vector2(1280, 720) },
          uColor: { value: new THREE.Vector3(1.4, 1.35, 1.25) },
        },
        transparent: true, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const mesh = new THREE.Mesh(makeLayer(d.n, d.seed), mat);
      mesh.frustumCulled = false; mesh.renderOrder = 40;
      engine.scene.add(mesh);
      this.layers.push({ mesh, mat, L: d.L });
    }
    engine.addSystem(this);
  }

  /** relative velocity (universe frame) of the camera w.r.t. the nearest body, m/s */
  _velocity(dt, engine) {
    const v = this._v;
    const ship = engine.player && engine.player.ship;
    if (ship && ship.vel) v.copy(ship.vel);
    else if (this.have && dt > 1e-6) v.copy(engine.camPos).sub(this.prev).multiplyScalar(1 / dt);
    else v.set(0, 0, 0);
    this.prev.copy(engine.camPos); this.have = true;
    const w = engine.world;
    if (w && w.nearestBody) { try { const nb = w.nearestBody(engine.camPos); if (nb && nb.body && nb.body.velUniv && nb.dist < 4e8) v.sub(nb.body.velUniv); } catch (e) { /* world mid-switch */ } }
    return v;
  }

  update(dt, engine) {
    if (dt > 1e-6) {
      const vt = this._velocity(dt, engine);
      const k = 1 - Math.exp(-dt * 18);
      this.vel.lerp(vt, k);
      if (!isFinite(this.vel.x + this.vel.y + this.vel.z)) this.vel.set(0, 0, 0);
      this.speed = this.vel.length();
    } else if (!this.have) { this.prev.copy(engine.camPos); this.have = true; }
  }

  sync(engine) {
    const si = skyInfo(engine);
    const dim = Math.min(Math.max(si.dim || 0, 0), 1);
    const speed = this.speed;
    const sf = 0.22 + 0.78 * Math.min(1, speed / 60);                       // faint drifting specks at 1 m/s, full strength by ~60 m/s
    const amp = this.enabled ? (1 - dim) * sf * this.amount * (speed < 0.05 ? 0.35 : 1) : 0;
    this._q.copy(engine.camQuat).invert();
    this._m4.makeRotationFromQuaternion(this._q);
    // apparent dust velocity = -camera velocity (universe) -> view space; clamp the streak so extreme speeds stay readable
    const va = this._v.copy(this.vel).multiplyScalar(-1).applyQuaternion(this._q);
    const sh = Math.min(1 / 45, 900 / Math.max(speed, 1e-3));
    const cam = engine.camPos;
    for (const l of this.layers) {
      const u = l.mat.uniforms, L = l.L;
      u.uOff.value.set(((cam.x % L) + L) % L, ((cam.y % L) + L) % L, ((cam.z % L) + L) % L);
      u.uV.value.setFromMatrix4(this._m4);
      u.uVel.value.copy(va);
      u.uShutter.value = sh;
      u.uAmp.value = amp;
      u.uRes.value.set(engine.width * engine.pixelRatio, engine.height * engine.pixelRatio);
      u.uColor.value.set(engine.sunColor.x, engine.sunColor.y, engine.sunColor.z).multiplyScalar(0.5).addScalar(0.25);
      l.mesh.visible = amp > 0.003;
    }
  }

  dispose() {
    for (const l of this.layers) { this.engine.scene.remove(l.mesh); l.mesh.geometry.dispose(); l.mat.dispose(); }
    this.engine.removeSystem(this);
  }
}
