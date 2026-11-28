// WP-G FX: ONE instanced HDR sprite draw call (bolts, flashes, fireballs, shock rings, sparks, shield ripples, pickups) + ONE instanced debris draw call.
// All positions are universe doubles on the CPU and camera-relative floats on the GPU (converted in endFrame()).
// Deterministic: seeded Rng + dt only.
import * as THREE from 'three';
import { Rng } from '../core/rng.js';

/** sprite type ids (shader branch) */
export const T = { SOFT: 0, RING: 1, FIRE: 2, GLINT: 3, SPARK: 4, BOLT: 5, SHIELD: 6, PICKUP: 7 };

// Which depth pass is drawing? Derived from the projection matrix (near plane 0.1 / 4e2 / 3e5). Each pass OWNS a distance range so that
// additive sprites which sit in the overlap of two pass frusta are drawn exactly once (never doubled), and cheap-rejected elsewhere.
const PASS_GLSL = /* glsl */ `
bool asc_ownsDepth(float depth) {
  float nearD = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0);
  float lo = nearD < 1.0 ? 0.0 : (nearD < 1.0e5 ? 600.0 : 4.0e5);
  float hi = nearD < 1.0 ? 600.0 : (nearD < 1.0e5 ? 4.0e5 : 1.0e30);
  return depth >= lo && depth < hi;
}
`;

const SPRITE_VS = /* glsl */ `
${PASS_GLSL}
attribute vec4 iA; // xyz tail (camera-relative), w half-width (m)
attribute vec4 iB; // xyz head (camera-relative), w sprite type
attribute vec4 iC; // rgb HDR colour, a intensity
attribute vec4 iD; // x age01, y seed, z rotation, w extra
varying vec2 vUv; varying vec4 vC; varying vec4 vD; varying float vLen; varying float vType;
void main() {
  vec4 va = modelViewMatrix * vec4(iA.xyz, 1.0);
  vec4 vb = modelViewMatrix * vec4(iB.xyz, 1.0);
  vec3 mid = 0.5 * (va.xyz + vb.xyz);
  float depth = -mid.z;
  if (depth < 0.05 || !asc_ownsDepth(depth)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vC = vec4(0.0); vD = vec4(0.0); vLen = 0.0; vType = 0.0; return; }
  float w = iA.w;
  float alpha = iC.a;
  float minW = depth * 0.0021;           // keep far sprites >= ~1.3px wide (no shimmer) and conserve energy
  if (w < minW) { alpha *= w / minW; w = minW; }
  vec3 axis = vb.xyz - va.xyz;
  float L = length(axis);
  vec3 p; vec2 q = position.xy;
  if (L < 1.0e-3 * w + 1.0e-5) {
    float c = cos(iD.z), s = sin(iD.z);
    vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    p = va.xyz + vec3(r * w, 0.0);
    vUv = q; vLen = 0.0;
  } else {
    vec3 ad = axis / L;
    vec3 side = cross(ad, normalize(mid));
    float sl = length(side);
    side = sl > 1.0e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
    vec3 base = q.x < 0.0 ? va.xyz : vb.xyz;
    p = base + ad * (q.x * w) + side * (q.y * w);
    vUv = vec2(q.x < 0.0 ? -1.0 : L / w + 1.0, q.y);
    vLen = L / w;
  }
  vC = vec4(iC.rgb, alpha); vD = iD; vType = iB.w;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}
`;

const SPRITE_FS = /* glsl */ `
varying vec2 vUv; varying vec4 vC; varying vec4 vD; varying float vLen; varying float vType;
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.02 + 11.7; a *= 0.5; } return s; }
vec3 fireRamp(float t) {
  vec3 c = mix(vec3(0.30, 0.015, 0.0), vec3(2.8, 0.55, 0.05), smoothstep(0.0, 0.45, t));
  c = mix(c, vec3(6.5, 3.0, 0.9), smoothstep(0.35, 0.8, t));
  c = mix(c, vec3(10.5, 8.0, 5.0), smoothstep(0.78, 1.12, t));
  return c;
}
void main() {
  float a = vUv.x, c = vUv.y;
  vec2 dq = vec2(a - clamp(a, 0.0, vLen), c);
  float d = length(dq);
  if (d >= 1.0) discard;
  float age = vD.x, seed = vD.y;
  int t = int(vType + 0.5);
  vec3 col = vec3(0.0);
  if (t == 0) {                       // SOFT glow
    float halo = exp(-d * d * 5.5) * smoothstep(1.0, 0.5, d);
    float core = exp(-d * d * 34.0);
    col = vC.rgb * halo + mix(vC.rgb, vec3(dot(vC.rgb, vec3(0.3333))), 0.7) * core * 1.4;
  } else if (t == 1) {                // RING (shockwave)
    float R = 0.86; float th = mix(0.055, 0.016, age);
    float ring = exp(-pow((d - R) / th, 2.0));
    float ang = atan(c, a);
    float brk = 0.55 + 0.45 * vn(vec2(ang * 3.0 + seed * 17.0, seed * 3.0 + age * 2.0));
    float inner = (1.0 - smoothstep(0.0, R, d)) * 0.05;
    col = vC.rgb * (ring * brk + inner);
  } else if (t == 2) {                // FIRE puff
    vec2 p = vUv;
    float r = length(p);
    float n = fbm(p * 2.6 + seed * 31.0 + vec2(age * 0.9, -age * 1.5));
    float n2 = fbm(p * 5.3 - seed * 17.0 + age);
    float edge = r + (n - 0.5) * 1.15 + (n2 - 0.5) * 0.35;
    float dens = smoothstep(1.0, 0.10, edge); dens *= dens;
    float temp = clamp(dens * (1.3 - age * 1.05) * (0.7 + 0.6 * n2), 0.0, 1.1);
    col = fireRamp(temp) * dens * vC.rgb;
  } else if (t == 3) {                // GLINT (anamorphic cross)
    float hz = exp(-abs(c) * 11.0) * exp(-abs(a) * 1.6);
    float vt = exp(-abs(a) * 11.0) * exp(-abs(c) * 2.6) * 0.55;
    float l2 = length(vUv);
    float dg = (exp(-abs(a - c) * 13.0) + exp(-abs(a + c) * 13.0)) * exp(-l2 * 2.4) * 0.28;
    float core = exp(-d * d * 22.0);
    col = vC.rgb * (hz + vt + dg) + vec3(core) * dot(vC.rgb, vec3(0.3333)) * 0.9;
  } else if (t == 4) {                // SPARK streak, bright head
    float g = vLen > 1.0e-3 ? clamp(a / vLen, 0.0, 1.0) : 1.0;
    float body = exp(-d * d * 5.0) * mix(0.12, 1.0, g * g);
    float core = exp(-d * d * 40.0) * g;
    col = vC.rgb * body + mix(vC.rgb, vec3(2.2), 0.55) * core;
  } else if (t == 5) {                // BOLT (plasma)
    float g = vLen > 1.0e-3 ? clamp(a / vLen, 0.0, 1.0) : 1.0;
    float halo = exp(-d * d * 3.2) * smoothstep(1.0, 0.6, d) * mix(0.25, 1.0, g * g);
    float core = exp(-d * d * 30.0) * mix(0.35, 1.0, g);
    col = vC.rgb * halo * 0.85 + mix(vC.rgb, vec3(dot(vC.rgb, vec3(0.3333))), 0.85) * core * 2.4;
  } else if (t == 6) {                // SHIELD ripple
    float R = 0.74; float th = mix(0.16, 0.06, age);
    float ring = exp(-pow((d - R) / th, 2.0));
    float fill = (1.0 - smoothstep(0.0, R, d));
    col = vC.rgb * (ring * 0.9 + fill * fill * 0.45);
  } else {                            // PICKUP diamond hologram
    float a2 = a * cos(vD.w);
    float m = abs(a2) + abs(c);
    float rim = exp(-pow((m - 0.55) / 0.10, 2.0));
    float fill = (1.0 - smoothstep(0.0, 0.55, m)) * 0.5;
    float halo = exp(-d * d * 4.0) * 0.35;
    col = vC.rgb * (rim * 1.9 + fill + halo) + vec3(exp(-d * d * 40.0)) * 2.2;
  }
  gl_FragColor = vec4(col * vC.a, 1.0);
}
`;

const DEBRIS_VS = /* glsl */ `
${PASS_GLSL}
attribute vec4 iP; // xyz centre (camera-relative), w scale (m)
attribute vec4 iQ; // orientation quaternion
attribute vec4 iH; // x heat 0..1, y seed
varying vec3 vView; varying float vHeat; varying float vSeed;
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec4 vc = modelViewMatrix * vec4(iP.xyz, 1.0);
  if (-vc.z < 0.05 || !asc_ownsDepth(-vc.z)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vView = vec3(0.0); vHeat = 0.0; vSeed = 0.0; return; }
  vec3 vp = vc.xyz + mat3(modelViewMatrix) * (qrot(iQ, position) * iP.w);
  vView = vp; vHeat = iH.x; vSeed = iH.y;
  gl_Position = projectionMatrix * vec4(vp, 1.0);
}
`;
const DEBRIS_FS = /* glsl */ `
uniform vec3 uSunDirView; uniform vec3 uSunColor;
varying vec3 vView; varying float vHeat; varying float vSeed;
vec3 fireRamp(float t) {
  vec3 c = mix(vec3(0.30, 0.015, 0.0), vec3(2.8, 0.55, 0.05), smoothstep(0.0, 0.45, t));
  c = mix(c, vec3(6.5, 3.0, 0.9), smoothstep(0.35, 0.8, t));
  return c;
}
void main() {
  vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  if (dot(n, vView) > 0.0) n = -n;
  float ndl = max(dot(n, uSunDirView), 0.0);
  float s = fract(vSeed * 7.31);
  vec3 base = mix(vec3(0.09, 0.095, 0.11), vec3(0.30, 0.28, 0.26), s);
  vec3 col = base * (uSunColor * ndl + vec3(0.10, 0.13, 0.20) * (0.6 + 0.4 * n.y));
  float hot = vHeat * vHeat;
  col += fireRamp(hot) * (0.15 + 0.85 * fract(vSeed * 3.7)) * 1.1 * hot * hot;
  gl_FragColor = vec4(col, 1.0);
}
`;

const _q = new THREE.Quaternion();

export class FX {
  constructor(engine, { seed = 1337, maxParticles = 6000, maxImmediate = 2048, maxDebris = 480 } = {}) {
    this.engine = engine;
    this.rng = new Rng(seed);
    // ---- simulated sprite particles (structure of arrays; positions are doubles) ----
    const P = (this.MAXP = maxParticles);
    this.np = 0;
    this.px = new Float64Array(P * 3);
    this.pv = new Float32Array(P * 3);
    this.pt = new Uint8Array(P);
    this.page = new Float32Array(P); this.plife = new Float32Array(P);
    this.ps0 = new Float32Array(P); this.ps1 = new Float32Array(P);
    this.pcol = new Float32Array(P * 3); this.pint = new Float32Array(P);
    this.pfade = new Float32Array(P); this.pdrag = new Float32Array(P); this.pstretch = new Float32Array(P);
    this.pseed = new Float32Array(P); this.prot = new Float32Array(P); this.pspin = new Float32Array(P);
    // ---- sprite GPU buffers ----
    const S = (this.MAXS = P + maxImmediate);
    this.A = new Float32Array(S * 4); this.B = new Float32Array(S * 4); this.C = new Float32Array(S * 4); this.D = new Float32Array(S * 4);
    this.ns = 0; this._maxR2 = 0; this._ox = 0; this._oy = 0; this._oz = 0;
    const geo = (this.geo = new THREE.InstancedBufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this._attrs = [['iA', this.A], ['iB', this.B], ['iC', this.C], ['iD', this.D]].map(([n, arr]) => {
      const at = new THREE.InstancedBufferAttribute(arr, 4); at.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, at); return at;
    });
    geo.instanceCount = 0;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.name = 'combat-sprites'; this.mesh.renderOrder = 20; this.mesh.visible = false;
    engine.scene.add(this.mesh);

    // ---- debris chunks ----
    const D = (this.MAXD = maxDebris);
    this.nd = 0;
    this.dpos = new Float64Array(D * 3); this.dvel = new Float32Array(D * 3);
    this.dq = new Float32Array(D * 4); this.dspin = new Float32Array(D * 4); // spin = axis*rate (x,y,z) in rad/s (+pad)
    this.dscale = new Float32Array(D); this.dheat = new Float32Array(D); this.dheatRate = new Float32Array(D);
    this.dage = new Float32Array(D); this.dlife = new Float32Array(D); this.dseed = new Float32Array(D);
    this.dP = new Float32Array(D * 4); this.dQ = new Float32Array(D * 4); this.dH = new Float32Array(D * 4);
    const dg = (this.dgeo = new THREE.InstancedBufferGeometry());
    const base = chunkGeometry();
    dg.setAttribute('position', base.getAttribute('position'));
    this._dattrs = [['iP', this.dP], ['iQ', this.dQ], ['iH', this.dH]].map(([n, arr]) => {
      const at = new THREE.InstancedBufferAttribute(arr, 4); at.setUsage(THREE.DynamicDrawUsage); dg.setAttribute(n, at); return at;
    });
    dg.instanceCount = 0;
    dg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
    this.dmat = new THREE.ShaderMaterial({
      vertexShader: DEBRIS_VS, fragmentShader: DEBRIS_FS, side: THREE.DoubleSide,
      uniforms: { uSunDirView: engine.shared.uSunDirView, uSunColor: engine.shared.uSunColor },
    });
    this.dmesh = new THREE.Mesh(dg, this.dmat);
    this.dmesh.name = 'combat-debris'; this.dmesh.visible = false;
    engine.scene.add(this.dmesh);

    // bind the contract methods so they survive destructuring
    for (const k of ['explosion', 'sparks', 'muzzle', 'shieldHit']) this[k] = this[k].bind(this);
  }

  // ================= emitters =================
  /** generic particle */
  emit(type, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, inten, fadePow = 1.5, drag = 0, stretch = 0, rot = 0, spin = 0) {
    if (this.np >= this.MAXP) return;
    const i = this.np++;
    this.px[i * 3] = x; this.px[i * 3 + 1] = y; this.px[i * 3 + 2] = z;
    this.pv[i * 3] = vx; this.pv[i * 3 + 1] = vy; this.pv[i * 3 + 2] = vz;
    this.pt[i] = type; this.page[i] = 0; this.plife[i] = life; this.ps0[i] = s0; this.ps1[i] = s1;
    this.pcol[i * 3] = r; this.pcol[i * 3 + 1] = g; this.pcol[i * 3 + 2] = b; this.pint[i] = inten;
    this.pfade[i] = fadePow; this.pdrag[i] = drag; this.pstretch[i] = stretch;
    this.pseed[i] = this.rng.next(); this.prot[i] = rot; this.pspin[i] = spin;
  }
  _dir(out) { // uniform random unit vector
    const z = this.rng.range(-1, 1), a = this.rng.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
    out[0] = s * Math.cos(a); out[1] = z; out[2] = s * Math.sin(a); return out;
  }
  /** debris chunk */
  chunk(x, y, z, vx, vy, vz, scale, life, heat) {
    if (this.nd >= this.MAXD) return;
    const i = this.nd++, rng = this.rng;
    this.dpos[i * 3] = x; this.dpos[i * 3 + 1] = y; this.dpos[i * 3 + 2] = z;
    this.dvel[i * 3] = vx; this.dvel[i * 3 + 1] = vy; this.dvel[i * 3 + 2] = vz;
    _q.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize();
    this.dq[i * 4] = _q.x; this.dq[i * 4 + 1] = _q.y; this.dq[i * 4 + 2] = _q.z; this.dq[i * 4 + 3] = _q.w;
    const ax = rng.range(-1, 1), ay = rng.range(-1, 1), az = rng.range(-1, 1), il = 1 / (Math.hypot(ax, ay, az) || 1), rate = rng.range(0.6, 5.5);
    this.dspin[i * 4] = ax * il * rate; this.dspin[i * 4 + 1] = ay * il * rate; this.dspin[i * 4 + 2] = az * il * rate;
    this.dscale[i] = scale; this.dheat[i] = heat; this.dheatRate[i] = rng.range(0.5, 1.2) / life;
    this.dage[i] = 0; this.dlife[i] = life; this.dseed[i] = rng.next();
  }

  /** Explosion: flash + glint + fireball puffs + shock rings + sparks + embers + debris. size = radius in metres. */
  explosion(pos, size, color) {
    const rng = this.rng, x = pos.x, y = pos.y, z = pos.z, cp = this.engine.camPos;
    const cd = Math.hypot(x - cp.x, y - cp.y, z - cp.z);
    const R = Math.max(1.5, size, Math.min(size * 2.2, cd * 0.02));       // readability: far kills are drawn a bit larger than life
    const tr = color ? color[0] : 1, tg = color ? color[1] : 1, tb = color ? color[2] : 1;
    const big = Math.min(1, R / 90);
    const d = this._d3 || (this._d3 = [0, 0, 0]);
    // 1. flash
    const hi = 1 + big * 0.7;                                       // only the big kills are allowed to blind the lens
    this.emit(T.SOFT, x, y, z, 0, 0, 0, 0.09 + 0.08 * big, R * 1.0, R * 2.3, 6 * tr, 4.6 * tg, 3 * tb, 0.9 * hi, 1.0);
    this.emit(T.GLINT, x, y, z, 0, 0, 0, 0.14 + 0.3 * big, R * 1.8, R * 5.0, 5 * tr, 3.2 * tg, 1.8 * tb, 0.8 * hi, 1.7, 0, 0, 0);
    this.emit(T.GLINT, x, y, z, 0, 0, 0, 0.10 + 0.18 * big, R * 1.1, R * 2.6, 4 * tr, 3.2 * tg, 2.6 * tb, 0.45 * hi, 1.9, 0, Math.PI * 0.5, 0);
    // 2. fireball puffs
    const np = Math.min(54, Math.round(9 + R * 0.6)), pInt = Math.min(1, 1.35 / Math.sqrt(np / 5));       // overlapping puffs add up: keep the sum sane
    for (let i = 0; i < np; i++) {
      this._dir(d);
      const sp = R * rng.range(0.10, 0.75) * (i < 3 ? 0.1 : 1);
      const off = R * 0.40 * Math.cbrt(rng.next());
      const life = rng.range(0.50, 1.05) * (0.75 + 0.5 * big);
      this.emit(T.FIRE, x + d[0] * off, y + d[1] * off, z + d[2] * off, d[0] * sp, d[1] * sp, d[2] * sp, life,
        R * rng.range(0.22, 0.42), R * rng.range(0.55, 1.05), tr, tg, tb, pInt, 1.15, 1.8, 0, rng.range(0, 6.28), rng.range(-0.8, 0.8));
    }
    // 3. shock rings
    this.emit(T.RING, x, y, z, 0, 0, 0, 0.34 + 0.3 * big, R * 0.25, R * 1.9, 3.2 * tr, 2.6 * tg, 2.0 * tb, 0.55, 1.2);
    if (R > 40) this.emit(T.RING, x, y, z, 0, 0, 0, 0.9 + 0.5 * big, R * 0.3, R * 3.6, 1.0 * tr, 1.5 * tg, 2.8 * tb, 0.5, 1.3);
    // 4. sparks
    const ns = Math.min(140, Math.round(14 + R * 1.5));
    for (let i = 0; i < ns; i++) {
      this._dir(d);
      const sp = R * rng.range(2.5, 9.5), life = rng.range(0.45, 1.5);
      this.emit(T.SPARK, x, y, z, d[0] * sp, d[1] * sp, d[2] * sp, life, rng.range(0.16, 0.42) * (1 + big), 0.1, 6 * tr, 2.7 * tg, 0.8 * tb, 1.8, 1.0, 1.2, 0.055 + 0.02 * rng.next());
    }
    // 5. embers
    const ne = Math.min(40, Math.round(4 + R * 0.5));
    for (let i = 0; i < ne; i++) {
      this._dir(d);
      const sp = R * rng.range(0.5, 2.2), life = rng.range(1.4, 3.2);
      this.emit(T.SOFT, x, y, z, d[0] * sp, d[1] * sp, d[2] * sp, life, rng.range(0.35, 1.0) * (1 + big), 0.15, 3.2 * tr, 0.9 * tg, 0.2 * tb, 1.0, 1.6, 0.6);
    }
    // 6. debris
    const nc = Math.min(40, Math.round(3 + R * 0.4));
    for (let i = 0; i < nc; i++) {
      this._dir(d);
      const sp = R * rng.range(0.6, 3.2);
      this.chunk(x + d[0] * R * 0.2, y + d[1] * R * 0.2, z + d[2] * R * 0.2, d[0] * sp, d[1] * sp, d[2] * sp, R * rng.range(0.04, 0.12) * (0.6 + big), rng.range(1.6, 3.8), rng.range(0.5, 0.95));
    }
    // 7. camera shake
    const cs = this.engine.player && this.engine.player.camera && this.engine.player.camera.shake;
    if (cs) {
      const ship = this.engine.player.ship; const dd = ship ? Math.hypot(ship.pos.x - x, ship.pos.y - y, ship.pos.z - z) : 1e9;
      const amp = Math.min(1, (R * 3) / (dd + R)) * Math.min(1, 0.25 + R / 40);
      if (amp > 0.03) this.engine.player.camera.shake(amp);
    }
  }

  /** hull sparks thrown along dir (unit, universe) */
  sparks(pos, dir, n = 8, o = {}) {
    const rng = this.rng, spread = o.spread ?? 0.9, spd = o.speed ?? 120, d = this._d3 || (this._d3 = [0, 0, 0]);
    const r = o.r ?? 5, g = o.g ?? 2.3, b = o.b ?? 0.7;
    for (let i = 0; i < n; i++) {
      this._dir(d);
      const vx = dir.x + d[0] * spread, vy = dir.y + d[1] * spread, vz = dir.z + d[2] * spread;
      const il = 1 / (Math.hypot(vx, vy, vz) || 1), s = spd * rng.range(0.35, 1.25);
      this.emit(T.SPARK, pos.x, pos.y, pos.z, vx * il * s, vy * il * s, vz * il * s, rng.range(0.14, 0.5), rng.range(0.08, 0.2) * (o.size ?? 1), 0.05, r, g, b, 1.6, 1.0, 1.5, 0.05);
    }
  }
  /** bolt impact on hull */
  impact(pos, nrm, size = 3, color) {
    const r = color ? color[0] : 1, g = color ? color[1] : 1, b = color ? color[2] : 1;
    this.emit(T.SOFT, pos.x, pos.y, pos.z, 0, 0, 0, 0.12, size * 0.8, size * 1.9, 6 * r, 4.5 * g, 3 * b, 2.4, 1.2);
    this.emit(T.GLINT, pos.x, pos.y, pos.z, 0, 0, 0, 0.14, size * 1.2, size * 3.0, 4 * r, 3 * g, 2 * b, 2.0, 1.5);
    this.emit(T.RING, pos.x, pos.y, pos.z, 0, 0, 0, 0.25, size * 0.4, size * 2.2, 4 * r, 2.2 * g, 1 * b, 1.1, 1.4);
    this.sparks(pos, nrm, 7, { speed: 90 + size * 14, size: 1 });
  }
  /** muzzle flash at a gun, dir = firing direction */
  muzzle(pos, dir, size = 2.2, color) {
    const r = color ? color[0] : 0.5, g = color ? color[1] : 1.5, b = color ? color[2] : 4;
    this.emit(T.SOFT, pos.x, pos.y, pos.z, dir.x * 8, dir.y * 8, dir.z * 8, 0.07, size * 0.7, size * 1.5, r * 2.4, g * 2.4, b * 2.4, 2.0, 1.0);
    this.emit(T.GLINT, pos.x, pos.y, pos.z, 0, 0, 0, 0.08, size * 1.2, size * 2.4, r, g, b, 1.8, 1.3, 0, 0, 0);
  }
  /** shield ripple on `entity` (entity.pos, entity.radius, entity.quat, entity.model); dirUniv = unit vector from the entity centre to the impact */
  shieldHit(entity, dirUniv, strength = 1, skipModel = false) {
    const R = entity.radius * 1.12;
    const px = entity.pos.x + dirUniv.x * R, py = entity.pos.y + dirUniv.y * R, pz = entity.pos.z + dirUniv.z * R;
    const k = Math.min(1.6, 0.6 + strength * 0.5);
    this.emit(T.SHIELD, px, py, pz, 0, 0, 0, 0.38, entity.radius * 0.22, entity.radius * (0.7 + 0.25 * k), 0.25 * k, 1.0 * k, 2.6 * k, 1.5, 1.4);
    this.emit(T.SOFT, px, py, pz, 0, 0, 0, 0.10, entity.radius * 0.25, entity.radius * 0.5, 0.5, 1.6, 3.4, 1.2, 1.2);
    if (!skipModel && entity.model && entity.model.hitShield) {
      _hv.set(dirUniv.x, dirUniv.y, dirUniv.z).applyQuaternion(_hq.copy(entity.quat).invert());
      entity.model.hitShield(_hv, strength);
    }
  }
  /** small flash on the player's shield (the ShipModel draws the real hex ripple via player.damage -> hitShield) */
  shieldFlash(entity, dirUniv, strength = 1) {
    const R = entity.radius * 1.1, px = entity.pos.x + dirUniv.x * R, py = entity.pos.y + dirUniv.y * R, pz = entity.pos.z + dirUniv.z * R, k = Math.min(1.5, 0.5 + strength * 0.4);
    this.emit(T.SOFT, px, py, pz, 0, 0, 0, 0.16, R * 0.2, R * 0.55, 0.5 * k, 1.5 * k, 3.4 * k, 1.3, 1.3);
    this.emit(T.GLINT, px, py, pz, 0, 0, 0, 0.14, R * 0.3, R * 0.9, 0.5 * k, 1.4 * k, 3.0 * k, 0.8, 1.6, 0, 0, 0);
  }
  /** soft ember/smoke-free engine trail puff (missiles) */
  trail(pos, vel, size, life, r, g, b) {
    this.emit(T.SOFT, pos.x, pos.y, pos.z, vel.x * 0.04, vel.y * 0.04, vel.z * 0.04, life, size, size * 0.4, r, g, b, 1.3, 1.6, 0.5);
  }

  clear() { this.np = 0; this.nd = 0; this.ns = 0; this.mesh.visible = false; this.dmesh.visible = false; }

  // ================= per-frame =================
  update(dt) {
    // sprite particles
    let n = this.np;
    for (let i = 0; i < n; ) {
      const a = (this.page[i] += dt);
      if (a >= this.plife[i]) { this._remove(i); n--; continue; }
      const k = this.pdrag[i] > 0 ? Math.exp(-this.pdrag[i] * dt) : 1;
      const j = i * 3;
      this.pv[j] *= k; this.pv[j + 1] *= k; this.pv[j + 2] *= k;
      this.px[j] += this.pv[j] * dt; this.px[j + 1] += this.pv[j + 1] * dt; this.px[j + 2] += this.pv[j + 2] * dt;
      i++;
    }
    this.np = n;
    // debris
    let m = this.nd;
    for (let i = 0; i < m; ) {
      const a = (this.dage[i] += dt);
      if (a >= this.dlife[i]) { this._removeD(i); m--; continue; }
      const j = i * 3, q = i * 4;
      this.dpos[j] += this.dvel[j] * dt; this.dpos[j + 1] += this.dvel[j + 1] * dt; this.dpos[j + 2] += this.dvel[j + 2] * dt;
      // q += 0.5*dt*(w (x) q)
      const wx = this.dspin[q], wy = this.dspin[q + 1], wz = this.dspin[q + 2];
      const x = this.dq[q], y = this.dq[q + 1], z = this.dq[q + 2], w = this.dq[q + 3], h = 0.5 * dt;
      let nx = x + h * (wx * w + wy * z - wz * y), ny = y + h * (wy * w + wz * x - wx * z), nz = z + h * (wz * w + wx * y - wy * x), nw = w + h * (-wx * x - wy * y - wz * z);
      const il = 1 / Math.hypot(nx, ny, nz, nw);
      this.dq[q] = nx * il; this.dq[q + 1] = ny * il; this.dq[q + 2] = nz * il; this.dq[q + 3] = nw * il;
      this.dheat[i] = Math.max(0, this.dheat[i] - this.dheatRate[i] * dt);
      i++;
    }
    this.nd = m;
  }
  _remove(i) {
    const l = --this.np; if (i === l) return;
    const a = i * 3, b = l * 3;
    this.px[a] = this.px[b]; this.px[a + 1] = this.px[b + 1]; this.px[a + 2] = this.px[b + 2];
    this.pv[a] = this.pv[b]; this.pv[a + 1] = this.pv[b + 1]; this.pv[a + 2] = this.pv[b + 2];
    this.pcol[a] = this.pcol[b]; this.pcol[a + 1] = this.pcol[b + 1]; this.pcol[a + 2] = this.pcol[b + 2];
    this.pt[i] = this.pt[l]; this.page[i] = this.page[l]; this.plife[i] = this.plife[l]; this.ps0[i] = this.ps0[l]; this.ps1[i] = this.ps1[l];
    this.pint[i] = this.pint[l]; this.pfade[i] = this.pfade[l]; this.pdrag[i] = this.pdrag[l]; this.pstretch[i] = this.pstretch[l];
    this.pseed[i] = this.pseed[l]; this.prot[i] = this.prot[l]; this.pspin[i] = this.pspin[l];
  }
  _removeD(i) {
    const l = --this.nd; if (i === l) return;
    const a = i * 3, b = l * 3, qa = i * 4, qb = l * 4;
    this.dpos[a] = this.dpos[b]; this.dpos[a + 1] = this.dpos[b + 1]; this.dpos[a + 2] = this.dpos[b + 2];
    this.dvel[a] = this.dvel[b]; this.dvel[a + 1] = this.dvel[b + 1]; this.dvel[a + 2] = this.dvel[b + 2];
    for (let k = 0; k < 4; k++) { this.dq[qa + k] = this.dq[qb + k]; this.dspin[qa + k] = this.dspin[qb + k]; }
    this.dscale[i] = this.dscale[l]; this.dheat[i] = this.dheat[l]; this.dheatRate[i] = this.dheatRate[l];
    this.dage[i] = this.dage[l]; this.dlife[i] = this.dlife[l]; this.dseed[i] = this.dseed[l];
  }

  beginFrame(engine) {
    this.ns = 0; this._maxR2 = 0;
    this._ox = engine.origin.x; this._oy = engine.origin.y; this._oz = engine.origin.z;
  }
  /** immediate sprite (not simulated): A = tail, B = head in UNIVERSE doubles (pass the same point twice for a round sprite) */
  push(type, ax, ay, az, bx, by, bz, w, r, g, b, inten, age = 0, seed = 0, rot = 0, extra = 0) {
    if (this.ns >= this.MAXS) return;
    const i = this.ns++ * 4;
    const lax = ax - this._ox, lay = ay - this._oy, laz = az - this._oz, lbx = bx - this._ox, lby = by - this._oy, lbz = bz - this._oz;
    const A = this.A, B = this.B, C = this.C, D = this.D;
    A[i] = lax; A[i + 1] = lay; A[i + 2] = laz; A[i + 3] = w;
    B[i] = lbx; B[i + 1] = lby; B[i + 2] = lbz; B[i + 3] = type;
    C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = inten;
    D[i] = age; D[i + 1] = seed; D[i + 2] = rot; D[i + 3] = extra;
    const r2 = Math.max(lax * lax + lay * lay + laz * laz, lbx * lbx + lby * lby + lbz * lbz), e = w * 2;
    if (r2 + e * e > this._maxR2) this._maxR2 = r2 + e * e;
  }
  /** append simulated particles + upload. Call once per frame after all push() calls. */
  endFrame() {
    const n = this.np;
    // WP-A perf patch: push() inlined for the simulated particles. Passing 16 doubles through a non-inlined call boxed each one into a heap number
    // (~0.9 MB/s of garbage in combat, perf_findings.md #4); writing straight into the instance arrays allocates nothing. Same maths, same output.
    const A = this.A, B = this.B, C = this.C, D = this.D, ox = this._ox, oy = this._oy, oz = this._oz, MAXS = this.MAXS;
    let cns = this.ns, cmax = this._maxR2;
    for (let k = 0; k < n; k++) {
      if (cns >= MAXS) break;
      const j = k * 3, life = this.plife[k], u = this.page[k] / life;
      const eo = 1 - (1 - u) * (1 - u);
      const w = this.ps0[k] + (this.ps1[k] - this.ps0[k]) * eo;
      let fade = Math.pow(1 - u, this.pfade[k]);
      const att = this.page[k] * 40; if (att < 1) fade *= att; // 25 ms attack: no popping
      const x = this.px[j], y = this.px[j + 1], z = this.px[j + 2];
      let tx = x, ty = y, tz = z;
      const st = this.pstretch[k];
      if (st > 0) { tx = x - this.pv[j] * st; ty = y - this.pv[j + 1] * st; tz = z - this.pv[j + 2] * st; }
      const i = cns++ * 4;
      const lax = tx - ox, lay = ty - oy, laz = tz - oz, lbx = x - ox, lby = y - oy, lbz = z - oz;
      A[i] = lax; A[i + 1] = lay; A[i + 2] = laz; A[i + 3] = w;
      B[i] = lbx; B[i + 1] = lby; B[i + 2] = lbz; B[i + 3] = this.pt[k];
      C[i] = this.pcol[j]; C[i + 1] = this.pcol[j + 1]; C[i + 2] = this.pcol[j + 2]; C[i + 3] = this.pint[k] * fade;
      D[i] = u; D[i + 1] = this.pseed[k]; D[i + 2] = this.prot[k] + this.pspin[k] * this.page[k]; D[i + 3] = 0;
      const r2 = Math.max(lax * lax + lay * lay + laz * laz, lbx * lbx + lby * lby + lbz * lbz), e = w * 2;
      if (r2 + e * e > cmax) cmax = r2 + e * e;
    }
    this.ns = cns; this._maxR2 = cmax;
    const ns = this.ns, mx = Math.sqrt(this._maxR2) + 5;
    this.geo.instanceCount = ns;
    this.geo.boundingSphere.radius = mx;
    this.mesh.visible = ns > 0;
    if (ns > 0) for (const at of this._attrs) { at.clearUpdateRanges(); at.addUpdateRange(0, ns * 4); at.needsUpdate = true; }
    // debris
    const nd = this.nd; let dmx = 0;
    for (let k = 0; k < nd; k++) {
      const j = k * 3, q = k * 4;
      const lx = this.dpos[j] - this._ox, ly = this.dpos[j + 1] - this._oy, lz = this.dpos[j + 2] - this._oz;
      this.dP[q] = lx; this.dP[q + 1] = ly; this.dP[q + 2] = lz; this.dP[q + 3] = this.dscale[k];
      this.dQ[q] = this.dq[q]; this.dQ[q + 1] = this.dq[q + 1]; this.dQ[q + 2] = this.dq[q + 2]; this.dQ[q + 3] = this.dq[q + 3];
      this.dH[q] = this.dheat[k]; this.dH[q + 1] = this.dseed[k]; this.dH[q + 2] = 0; this.dH[q + 3] = 0;
      const r2 = lx * lx + ly * ly + lz * lz; if (r2 > dmx) dmx = r2;
    }
    this.dgeo.instanceCount = nd;
    this.dgeo.boundingSphere.radius = Math.sqrt(dmx) + 20;
    this.dmesh.visible = nd > 0;
    if (nd > 0) for (const at of this._dattrs) { at.clearUpdateRanges(); at.addUpdateRange(0, nd * 4); at.needsUpdate = true; }
  }
  dispose() {
    this.engine.scene.remove(this.mesh, this.dmesh);
    this.geo.dispose(); this.mat.dispose(); this.dgeo.dispose(); this.dmat.dispose();
  }
}

const _hv = new THREE.Vector3(), _hq = new THREE.Quaternion();

/** irregular chunky shard, ~unit size, non-indexed (flat shading comes from screen-space derivatives) */
function chunkGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const pos = g.getAttribute('position');
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), h = 0.62 + hash(x, y, z) * 0.7;
    pos.setXYZ(i, x * h * 1.25, y * h * 0.55, z * h * 0.85);
  }
  return g;
}
