// DEV-ONLY stand-in for WP-B's planet: an analytic ray-cast sphere with fbm continents, lit with the ATMOS_GLSL API exactly like
// real terrain must be (asc_sunTransmittance + asc_skyAmbient + asc_aerial). Ocean regions are discarded (the Ocean layer draws them).
// No geometry -> perfectly smooth from 3e7 m down to 2 m above the ground. Owner: WP-C.
import * as THREE from 'three';
import { ATMOS_GLSL } from '../world/atmosphere.js';
import { CLOUD_GLSL } from './cloudglsl.js';
import { FS_COMMON_GLSL, shaderMat, makeLayerMesh, centerInView, viewToLocal } from './common.js';

const FS = /* glsl */ `
${ATMOS_GLSL}
${CLOUD_GLSL}
${FS_COMMON_GLSL}
uniform vec4 uStubA;     // xyz centre (view), w radius
uniform mat3 uStubM;     // view -> planet local
uniform vec4 uStubS;     // x: seed, y: sea threshold, z: bump, w: ocean present (1) or land everywhere (0)
uniform vec3 uStubC0; uniform vec3 uStubC1; uniform vec3 uStubC2; uniform vec3 uStubC3;
uniform float uStubDbg;

float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }

void main() {
  vec3 rd = normalize(vRay);
  float R = uStubA.w + (uStubS.w > 0.5 ? 40.0 : 0.0);
  vec2 th = asc_raySphere(vec3(0.0), rd, uStubA.xyz, R);
  if (th.y < 0.0 || th.x <= 0.0) discard;
  float len = length(vRay);
  float t = th.x;
  vec3 P = rd * t;
  vec3 N0 = normalize(P - uStubA.xyz);
  vec3 d = normalize(uStubM * N0);
  float e = fbm(d * 2.3 + vec3(uStubS.x, 1.7, 5.3));
  if (uStubS.w > 0.5 && e < uStubS.y) {
    // seabed (dark, opaque) a bit below sea level so the Ocean layer has something to cover (no star leaks)
    vec2 ts = asc_raySphere(vec3(0.0), rd, uStubA.xyz, uStubA.w - 250.0);
    if (ts.y < 0.0 || ts.x <= 0.0) discard;
    float tb = ts.x;
    if (tb < uPassRange.x * len || tb > uPassRange.y * len) discard;
    vec3 Pb = rd * tb;
    vec3 Nb = normalize(Pb - uStubA.xyz);
    vec3 albB = mix(vec3(0.05, 0.07, 0.07), vec3(0.14, 0.12, 0.08), smoothstep(0.35, 0.5, e));
    vec3 colB = albB * (uAtmoSunCol * asc_sunTransmittance(Pb) * asc_cloudShadow(Pb) * max(dot(Nb, uAtmoSunDir), 0.0) * 0.4 + asc_skyAmbient(Pb, Nb));
    colB = asc_aerial(colB, Pb);
    gl_FragColor = vec4(colB, 1.0);
    gl_FragDepth = asc_depthOf(Pb.z);
    return;
  }
  if (t < uPassRange.x * len || t > uPassRange.y * len) discard;
  float rel = fbm(d * 70.0 + uStubS.x);
  vec3 g =vec3(fbm(d * 70.0 + uStubS.x + vec3(0.004, 0.0, 0.0)) - rel, fbm(d * 70.0 + uStubS.x + vec3(0.0, 0.004, 0.0)) - rel, fbm(d * 70.0 + uStubS.x + vec3(0.0, 0.0, 0.004)) - rel);
  vec3 gv = g * uStubM;                       // planet-local -> view
  gv -= N0 * dot(gv, N0);
  vec3 N = normalize(N0 - gv * uStubS.z);
  float el = clamp((e - uStubS.y) * 6.0, 0.0, 1.0);
  float polar = smoothstep(0.78, 0.9, abs(d.y) + (rel - 0.5) * 0.25);
  vec3 alb = mix(uStubC0, uStubC1, smoothstep(0.0, 0.45, el));
  alb = mix(alb, uStubC2, smoothstep(0.5, 0.85, el));
  alb = mix(alb, uStubC3, max(polar, smoothstep(0.88, 1.0, el)));
  alb *= 0.75 + 0.5 * rel;
  vec3 Ts = asc_sunTransmittance(P);
  vec3 direct = uAtmoSunCol * Ts * asc_cloudShadow(P) * max(dot(N, uAtmoSunDir), 0.0) * smoothstep(-0.01, 0.04, dot(N0, uAtmoSunDir));
  vec3 amb = asc_skyAmbient(P, N);
  vec3 col = alb * (direct + amb);
  col = asc_aerial(col, P);
  if (uStubDbg > 0.5 && uStubDbg < 1.5) col = Ts;
  if (uStubDbg > 1.5 && uStubDbg < 2.5) col = asc_aerial(vec3(0.0), P);
  if (uStubDbg > 2.5 && uStubDbg < 3.5) col = vec3(0.5 + 0.5 * dot(N0, uAtmoSunDir));
  if (uStubDbg > 3.5) col = amb * 5.0;
  gl_FragColor = vec4(col, 1.0);
  gl_FragDepth = asc_depthOf(P.z);
}
`;

export class StubPlanet {
  constructor(engine, body, opts = {}) {
    this.engine = engine; this.body = body; this.order = 70;
    const c = opts.colors || [[0.10, 0.22, 0.06], [0.25, 0.20, 0.10], [0.32, 0.30, 0.28], [0.9, 0.92, 0.95]];
    const col = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    this.U = {
      ...engine.shared,
      uStubA: { value: new THREE.Vector4() }, uStubM: { value: new THREE.Matrix3() },
      uStubS: { value: new THREE.Vector4(opts.seed || 0, opts.sea == null ? 0.5 : opts.sea, opts.bump == null ? 0.9 : opts.bump, opts.ocean === false ? 0 : 1) },
      uStubC0: { value: col(c[0]) }, uStubC1: { value: col(c[1]) }, uStubC2: { value: col(c[2]) }, uStubC3: { value: col(c[3]) },
      uPassRange: { value: new THREE.Vector2(0, 1e30) },
      uStubDbg: { value: opts.dbg || 0 },
    };
    this.mesh = makeLayerMesh(shaderMat({ frag: FS, uniforms: this.U, depthTest: true, depthWrite: true }), { renderOrder: 0 });
    this.mesh.name = 'stub-planet';
    engine.scene.add(this.mesh);
    this._v = new THREE.Vector3();
  }
  update() {}
  sync(engine) {
    centerInView(engine, this.body, this._v);
    this.U.uStubA.value.set(this._v.x, this._v.y, this._v.z, this.body.radius);
    viewToLocal(engine, this.body, this.U.uStubM.value);
  }
  dispose() { this.engine.scene.remove(this.mesh); this.mesh.material.dispose(); }
}
