// D2 sphere impostor: a back-faced bounding mesh whose fragment shader ray-traces an exact sphere + atmosphere shell in VIEW space.
// Used by FarBody (rocky planets/moons) and GasGiant. Exact at any distance (1e11 m ... 1 km), cheap, writes correct gl_FragDepth.
import * as THREE from 'three';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { NOISE_GLSL } from './glsl.js';
import { skyInfo, irradianceAt, sunDirAt, toView } from './state.js';
import { ringTexture, dummyRingTexture } from './ringtex.js';

export const IMP_VS = /* glsl */ `
varying vec3 vPos;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vPos = mv.xyz; gl_Position = projectionMatrix * mv; }`;

export const IMP_HEAD = /* glsl */ `
precision highp float;
varying vec3 vPos;
uniform mat4 projectionMatrix;
uniform vec3 uCenter, uSunDir, uSunCol, uBetaR;
uniform mat3 uRot;
uniform float uRp, uRa, uFade, uAtmOn, uHs, uAtmGain, uBetaM, uTime;
uniform float uRingOn, uRingIn, uRingOut, uRingTau;
uniform vec3 uRingN;
uniform sampler2D tRing;
${NOISE_GLSL}

// single-scatter atmosphere between view distances t0..t1 along rd. center-relative sample positions are formed from the closest-approach vector q
vec3 asc_atmo(vec3 rd, float b, vec3 q, float t0, float t1, vec3 L, vec3 E, out vec3 T) {
  const int N = 12;
  float dt = (t1 - t0) / float(N);
  vec3 tau = vec3(0.0), S = vec3(0.0);
  float cosT = dot(rd, L);
  float ph = 0.75 * (1.0 + cosT * cosT);
  float g = 0.78;
  float phM = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosT, 1.5) * 0.9;
  vec3 beta = uBetaR + vec3(uBetaM);
  for (int i = 0; i < N; i++) {
    float t = t0 + (float(i) + 0.5) * dt;
    vec3 P = rd * (t - b) - q;
    float r = length(P);
    float h = max(r - uRp, 0.0);
    float rho = exp(-h / uHs);
    vec3 dtau = beta * (rho * dt);
    tau += dtau * 0.5;
    vec3 att = exp(-tau);
    float along = dot(P, L);
    float cyl = sqrt(max(r * r - along * along, 0.0));
    float sh = along < 0.0 ? smoothstep(uRp * 0.985, uRp * 1.02, cyl) : 1.0;
    float mu = along / r;
    float cm = max(mu, 0.0) + 0.07;
    vec3 Ts = exp(-beta * (rho * uHs / cm));
    S += att * (uBetaR * ph + vec3(uBetaM * phM * 3.0)) * (rho * dt) * Ts * sh;
    tau += dtau * 0.5;
  }
  T = exp(-tau);
  return S * E * (uAtmGain * 0.0796);
}

// transmittance of sunlight through the ring plane for a surface point (Prel = point relative to the planet centre, view space)
float asc_ringShadow(vec3 Prel, vec3 L) {
  if (uRingOn < 0.5) return 1.0;
  float dn = dot(L, uRingN);
  if (abs(dn) < 1e-3) return 1.0;
  float s = dot(-Prel, uRingN) / dn;
  if (s <= 0.0) return 1.0;
  float rho = length(Prel + L * s);
  float t = (rho - uRingIn) / (uRingOut - uRingIn);
  if (t < 0.0 || t > 1.0) return 1.0;
  float dens = texture2D(tRing, vec2(t, 0.5)).a;
  return exp(-uRingTau * dens / abs(dn));
}
`;

export const IMP_MAIN = /* glsl */ `
void main() {
  vec3 rd = normalize(vPos);
  float b = dot(uCenter, rd);
  vec3 q = uCenter - rd * b;
  float m2 = dot(q, q);
  float Ra = max(uRa, uRp * 1.0001);
  if (m2 > Ra * Ra) discard;
  float c2 = dot(uCenter, uCenter);
  if (b < 0.0 && c2 > Ra * Ra) discard;
  float sa = sqrt(max(Ra * Ra - m2, 0.0));
  float sp2 = uRp * uRp - m2;
  bool hit = sp2 > 0.0 && b > 0.0;
  float sp = hit ? sqrt(sp2) : 0.0;
  float tHit = b - sp;
  vec3 L = normalize(uSunDir);
  vec3 T = vec3(1.0), S = vec3(0.0);
  float tEnter = max(b - sa, 0.0);
  float tExit = hit ? tHit : (b + sa);
  if (uAtmOn > 0.5 && tExit > tEnter) S = asc_atmo(rd, b, q, tEnter, tExit, L, uSunCol, T);
  float depthT = hit ? tHit : tEnter;
  vec3 col; float alpha;
  if (hit) {
    vec3 Prel = -(q + rd * sp);
    vec3 n = Prel / uRp;
    vec3 pl = n * uRot;
    vec3 surf = asc_surface(n, pl, Prel, rd, L, uSunCol);
    col = surf * T + S; alpha = 1.0;
  } else {
    col = S; alpha = 1.0 - dot(T, vec3(0.3333));
    if (alpha < 0.0015 && max(S.r, max(S.g, S.b)) < 0.0005) discard;
  }
  vec4 clip = projectionMatrix * vec4(rd * max(depthT, 1.0), 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha) * uFade;
}`;

let _ico = null;
function ico() { return _ico || (_ico = new THREE.IcosahedronGeometry(1, 3)); }

/** atmosphere parameters from a PlanetDesc (robust to odd values) */
export function atmosphereParams(desc, R, gas) {
  const a = desc.atmosphere;
  if (!a && !gas) return { on: false, H: 0, Hs: 1, beta: [0, 0, 0], mie: 0 };
  let H = (a && a.height) || R * (gas ? 0.06 : 0.04);
  let Hs = (a && a.scaleH && a.scaleH.r) || H / (gas ? 4 : 5);
  if (gas) { H = Math.max(H, R * 0.05); Hs = Math.max(Hs, H / 4.5); }
  let beta = (a && a.rayleigh) ? a.rayleigh.slice() : (gas ? [1, 1.3, 1.9].map((v) => v * 2e-6) : [5.8e-6, 13.5e-6, 33.1e-6]);
  const tv = beta[2] * Hs;
  const k = Math.min(Math.max(tv, 0.35), 3.0) / Math.max(tv, 1e-12);
  beta = beta.map((v) => v * k);
  const mie = ((a && a.mie) || 3e-6) * k;
  return { on: true, H, Hs, beta, mie };
}

export class PlanetImpostor {
  /** @param kindGLSL fragment chunk defining `vec3 asc_surface(vec3 n, vec3 pl, vec3 Prel, vec3 rd, vec3 L, vec3 E)` */
  constructor(engine, body, surfaceGLSL, extraUniforms, gas) {
    this.engine = engine; this.body = body; this.order = 52;
    this.desc = (body && body.desc) || {};
    this.R = this.desc.radius || (body && body.radius) || 1e6;
    this.atm = atmosphereParams(this.desc, this.R, gas);
    this.Ra = this.R + this.atm.H;
    this.fadeTarget = 1; this.alpha = 1; this.autoFade = true;
    this.rings = this.desc.rings || null;
    this._tmp = new THREE.Vector3(); this._tmp2 = new THREE.Vector3(); this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion();
    this.u = {
      uCenter: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3(0, 0, -1) }, uSunCol: { value: new THREE.Vector3(3, 3, 3) },
      uBetaR: { value: new THREE.Vector3(...this.atm.beta) }, uRot: { value: new THREE.Matrix3() },
      uRp: { value: this.R }, uRa: { value: this.Ra }, uFade: { value: 1 }, uAtmOn: { value: this.atm.on ? 1 : 0 }, uHs: { value: this.atm.Hs },
      uAtmGain: { value: 3.0 }, uBetaM: { value: this.atm.mie }, uTime: this.engine.shared.uTime,
      uRingOn: { value: 0 }, uRingIn: { value: 0 }, uRingOut: { value: 1 }, uRingTau: { value: 2 }, uRingN: { value: new THREE.Vector3(0, 1, 0) },
      tRing: { value: dummyRingTexture() },
      ...extraUniforms,
    };
    if (this.rings) {
      this.u.tRing.value = ringTexture(this.rings);
      this.u.uRingIn.value = this.rings.inner; this.u.uRingOut.value = this.rings.outer; this.u.uRingTau.value = 2.4 * (this.rings.opacity != null ? this.rings.opacity : 0.8);
      this.u.uRingOn.value = 1;
    }
    this.mat = new THREE.ShaderMaterial({
      vertexShader: IMP_VS, fragmentShader: IMP_HEAD + surfaceGLSL + IMP_MAIN, uniforms: this.u,
      side: THREE.BackSide, transparent: true, depthTest: true, depthWrite: true, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(ico(), this.mat);
    this.mesh.scale.setScalar(this.Ra * 1.07);
    this.mesh.frustumCulled = false; this.mesh.layers.set(LAYER_FAR_ONLY); this.mesh.renderOrder = 10;
    engine.scene.add(this.mesh);
  }

  /** override the cross-fade (0..1). Disables the automatic distance-based fade. */
  setFade(a) { this.autoFade = false; this.fadeTarget = a; }

  sync(engine) {
    const body = this.body, cu = body.centerUniv;
    const rel = engine.rel(cu, this._tmp);
    this.mesh.position.copy(rel);
    toView(engine, rel, this.u.uCenter.value);
    // planet-local -> view rotation
    this._q.copy(engine.camQuat).invert();
    if (body.quat) this._q.multiply(body.quat);
    this._m4.makeRotationFromQuaternion(this._q);
    this.u.uRot.value.setFromMatrix4(this._m4);
    // star direction / irradiance AT THE PLANET (not at the camera)
    const sd = sunDirAt(engine, cu, this._tmp2);
    this._q2.copy(engine.camQuat).invert();
    this.u.uSunDir.value.copy(sd).applyQuaternion(this._q2);
    irradianceAt(engine, cu, this.u.uSunCol.value);
    if (this.rings) {
      const n = this._tmp2.set(0, 1, 0);
      if (body.quat) n.applyQuaternion(body.quat);
      this.u.uRingN.value.copy(n).applyQuaternion(this._q2);
    }
    this.u.uFade.value = this.alpha;
    this.mesh.visible = this.alpha > 0.003;
    if (this._dynDepth) this.mat.depthWrite = this.alpha > 0.985;          // a fading impostor must NOT occlude the real planet's later-drawn layers
    this._hiddenFrames = this.mesh.visible ? 0 : (this._hiddenFrames || 0) + 1;
    this.dist = rel.length();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.engine.scene.remove(this.mesh); this.mat.dispose();
  }
}
