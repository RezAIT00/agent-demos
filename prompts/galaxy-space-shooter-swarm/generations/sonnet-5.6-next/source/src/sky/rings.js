// D2 rings: translucent, shadowed, forward-scattering planetary rings. Analytic planet occlusion + planet shadow; shares its density texture with the planet shader (ring shadow on the planet).
import * as THREE from 'three';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { NOISE_GLSL } from './glsl.js';
import { skyInfo, irradianceAt, sunDirAt, toView } from './state.js';
import { ringTexture } from './ringtex.js';

const VS = /* glsl */ `
varying vec3 vP;
varying vec2 vUv;
uniform vec3 uCenter, uE1, uE2;
uniform float uOuter;
void main() {
  vUv = position.xy;
  vec3 p = uCenter + (uE1 * position.x + uE2 * position.y) * uOuter;
  vP = p;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
varying vec3 vP;
varying vec2 vUv;
uniform mat4 projectionMatrix;
uniform vec3 uCenter, uE1, uE2, uSunDir, uSunCol, uN;
uniform float uInner, uOuter, uTau, uRp, uFade;
uniform sampler2D tRing;
${NOISE_GLSL}
void main() {
  // the ring is drawn in ALL depth passes; each pass owns a disjoint depth range so nothing is clipped by a pass near plane and nothing double-blends
  float zv = -vP.z;
  float nearP = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0);
  if (nearP < 1.0) { if (zv >= 500.0) discard; }
  else if (nearP < 1.0e4) { if (zv < 500.0 || zv >= 3.5e5) discard; }
  else { if (zv < 3.5e5) discard; }
  float rho = length(vUv) * uOuter;
  float t = (rho - uInner) / (uOuter - uInner);
  if (t < 0.0 || t > 1.0) discard;
  vec4 tex = texture2D(tRing, vec2(t, 0.5));
  vec3 Prel = (uE1 * vUv.x + uE2 * vUv.y) * uOuter;
  // soft clumping so the sheet never looks like a flat decal
  float gr = 0.80 + 0.40 * sk_fbm(Prel / (uOuter * 0.045) + vec3(3.0), 3);
  float dens = tex.a * gr;
  // flying close: resolve the sheet into individual ice chunks (only when a pixel covers well under one chunk)
  float foot = length(fwidth(Prel));
  const float CS = 90.0;
  float nearK = 1.0 - smoothstep(CS * 0.10, CS * 0.34, foot);
  if (nearK > 0.001) {
    vec2 pl = vec2(dot(Prel, uE1), dot(Prel, uE2)) / CS;
    vec2 ci = floor(pl), cf = fract(pl);
    float h1 = sk_h12(ci), h2 = sk_h12(ci + 17.3), h3 = sk_h12(ci + 41.7);
    vec2 cc = vec2(0.25 + 0.5 * h2, 0.25 + 0.5 * h3);
    float rr = (0.10 + 0.34 * h1 * h1) * step(h1 * 1.05, min(dens * 1.5, 1.0));
    float rock = 1.0 - smoothstep(rr * 0.55, rr, length(cf - cc));
    dens = mix(dens, tex.a * rock * (0.5 + 0.9 * h2), nearK);
  }
  if (dens < 0.004) discard;
  vec3 V = normalize(vP);
  float tp = length(vP);
  float b = dot(uCenter, V);
  vec3 qq = uCenter - V * b;
  float m2 = dot(qq, qq);
  if (b > 0.0 && m2 < uRp * uRp) { float th = b - sqrt(uRp * uRp - m2); if (th < tp) discard; }
  vec3 L = normalize(uSunDir);
  float along = dot(Prel, L);
  float shadow = 1.0;
  if (along < 0.0) { float cyl = sqrt(max(dot(Prel, Prel) - along * along, 0.0)); shadow = smoothstep(uRp * 0.99, uRp * 1.02, cyl); }
  float ln = dot(uN, L);
  float vn = dot(uN, -V);
  float aln = max(abs(ln), 0.03);
  bool same = ln * vn > 0.0;
  float tauV = uTau * dens / max(abs(vn), 0.05);
  float aV = 1.0 - exp(-tauV);
  float cosA = dot(V, L);
  float fwd = pow(max(cosA, 0.0), 6.0);
  vec3 alb = tex.rgb;
  vec3 rad;
  if (same) rad = alb * uSunCol * (0.30 + 0.70 * aln) * 0.95;
  else rad = alb * uSunCol * (0.10 + 3.2 * fwd) * exp(-uTau * dens * 0.6 / aln) * (0.4 + aln);
  rad = rad * shadow + alb * uSunCol * 0.004;
  vec4 clip = projectionMatrix * vec4(vP, 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(rad * aV, aV) * uFade;
}`;

let _quad = null;
function quad() { return _quad || (_quad = new THREE.PlaneGeometry(2, 2)); }

export class Rings {
  constructor(engine, body) {
    this.engine = engine; this.body = body; this.order = 53;
    const desc = (body && body.desc) || {};
    this.R = desc.radius || (body && body.radius) || 1e6;
    const r = (this.ring = desc.rings || { inner: this.R * 1.4, outer: this.R * 2.4, color: [0.8, 0.7, 0.6], opacity: 0.8, seed: 1 });
    this.tex = ringTexture(r);
    this.fade = 1; this.alpha = 1;
    this._t = new THREE.Vector3(); this._t2 = new THREE.Vector3(); this._q = new THREE.Quaternion();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS,
      uniforms: {
        uCenter: { value: new THREE.Vector3() }, uE1: { value: new THREE.Vector3(1, 0, 0) }, uE2: { value: new THREE.Vector3(0, 0, 1) }, uN: { value: new THREE.Vector3(0, 1, 0) },
        uSunDir: { value: new THREE.Vector3(0, 0, -1) }, uSunCol: { value: new THREE.Vector3(3, 3, 3) },
        uInner: { value: r.inner }, uOuter: { value: r.outer }, uTau: { value: 2.4 * (r.opacity != null ? r.opacity : 0.8) }, uRp: { value: this.R }, uFade: { value: 1 }, tRing: { value: this.tex },
      },
      transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(quad(), this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 31;       // default layer: drawn in every depth pass (the shader splits the depth ranges)
    engine.scene.add(this.mesh);
  }
  setFade(a) { this.fade = a; }
  update(dt) { this.alpha += (this.fade - this.alpha) * Math.min(1, dt * 6 + (dt === 0 ? 1 : 0)); }
  sync(engine) {
    const body = this.body, u = this.mat.uniforms;
    const rel = engine.rel(body.centerUniv, this._t);
    toView(engine, rel, u.uCenter.value);
    this._q.copy(engine.camQuat).invert();
    const n = this._t2.set(0, 1, 0);
    if (body.quat) n.applyQuaternion(body.quat);
    n.applyQuaternion(this._q);                       // ring normal in view space
    u.uN.value.copy(n);
    const ref = Math.abs(n.y) < 0.9 ? this._t.set(0, 1, 0) : this._t.set(1, 0, 0);
    u.uE1.value.crossVectors(n, ref).normalize();
    u.uE2.value.crossVectors(n, u.uE1.value).normalize();
    const sd = sunDirAt(engine, body.centerUniv, this._t);
    u.uSunDir.value.copy(sd).applyQuaternion(this._q);
    irradianceAt(engine, body.centerUniv, u.uSunCol.value);
    u.uFade.value = this.alpha;
    this.mesh.visible = this.alpha > 0.003;
  }
  dispose() { this.engine.scene.remove(this.mesh); this.mat.dispose(); }
}
