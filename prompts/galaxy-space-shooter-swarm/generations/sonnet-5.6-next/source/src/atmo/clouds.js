// CloudLayer: volumetric-looking cloud shell (<= 12 ray-march steps), lit by the atmosphere's sun transmittance + sky ambient,
// multi-octave scattering, self shadowing, aerial perspective, fly-through fog. Owner: WP-C.
import * as THREE from 'three';
import { ATMOS_GLSL } from '../world/atmosphere.js';
import { CLOUD_GLSL } from './cloudglsl.js';
import { FS_COMMON_GLSL, shaderMat, makeLayerMesh, centerInView, safeDispose } from './common.js';
import { getCloudNoise } from './noise3d.js';
import { ensureAtmoShared } from './sky.js';

const FS = /* glsl */ `
${ATMOS_GLSL}
${CLOUD_GLSL}
${FS_COMMON_GLSL}

uniform float uCloudFade;   // 0..1 distance fade-in (no visible switch-on while approaching a planet)
uniform float uCloudDepthBias; // metres: extra pull of the written depth toward the camera (dev knob)
uniform float uCloudDepthMode; // 1 = range-proportional depth margin (default), 0 = legacy exact depth (dev: before/after comparisons)

void main() {
  float pixAng = length(dFdx(vRay)) / length(vRay);
  if (uCloudFade < 0.003) discard;
  vec3 rd = normalize(vRay);
  float len = length(vRay);
  vec3 c = uCloudA.xyz;
  float Rc0 = uCloudA.w, Rc1 = uCloudB.x, thick = Rc1 - Rc0;
  vec2 to = asc_raySphere(vec3(0.0), rd, c, Rc1);
  if (to.y <= 0.0) discard;
  vec2 ti = asc_raySphere(vec3(0.0), rd, c, Rc0);
  float camR = length(c);
  float t0, t1;
  bool hitIn = ti.y > 0.0 && ti.x > 0.0;
  if (camR >= Rc1) { t0 = to.x; t1 = hitIn ? ti.x : to.y; }
  else if (camR >= Rc0) { t0 = 0.0; t1 = hitIn ? ti.x : to.y; }
  else {
    t0 = ti.y; t1 = to.y;
    vec2 tg = asc_raySphere(vec3(0.0), rd, c, uCloudWind.w);
    if (tg.y > 0.0 && tg.x > 0.0) discard;
  }
  t0 = max(t0, uPassRange.x * len);
  t1 = min(t1, uPassRange.y * len);
  if (t1 <= t0) discard;

  float segLen = t1 - t0;
  float q = clamp(segLen / (24.0 * thick), 0.0, 1.0) * 0.9;
  // white-ish hash jitter (deterministic: depends on pixel position only) - structured patterns like IGN show up as screen-door on thick clouds
  vec3 h3 = fract(vec3(gl_FragCoord.xyx) * 0.1031);
  h3 += dot(h3, h3.yzx + 33.33);
  float jit = 0.5 + (fract((h3.x + h3.y) * h3.z) - 0.5) * (0.10 + 0.14 * q);
  vec3 sunV = uAtmoSunDir;
  float cosT = dot(rd, sunV);
  float sig0 = uCloudB.z;
  vec3 L = vec3(0.0);
  float T = 1.0, tAcc = 0.0, wAcc = 0.0, tFront = -1.0;
  // fixed step count (a per-pixel varying count shows up as polygonal banding on the cloud base); empty steps are cheap (2 fetches)
  const int N = 10;
  const float fN = 10.0;
  for (int i = 0; i < N; i++) {
    float s0 = float(i) / fN, s1 = float(i + 1) / fN;
    float u0 = mix(s0, s0 * s0, q), u1 = mix(s1, s1 * s1, q);
    float dt = segLen * (u1 - u0);
    float t = t0 + segLen * mix(u0, u1, jit);
    vec3 pv = rd * t;
    vec3 pcv = pv - c;
    float r = length(pcv);
    float hf = clamp((r - Rc0) / thick, 0.0, 1.0);
    float pxs = t * pixAng;
    float fineW = 1.0 - smoothstep(120.0, 700.0, pxs);
    float detW = 1.0 - smoothstep(2500.0, 9000.0, pxs);
    float dens = asc_cloudDens(uCloudM * pcv, hf, fineW, detW);
    if (dens > 0.003) {
      float aStep = 1.0 - exp(-dens * sig0 * dt);
      // self shadow: 3 samples toward the sun, longer when the sun is low
      vec3 up = pcv / r;
      float cz = clamp(dot(up, sunV), 0.32, 1.0);
      float ls = thick / cz;
      float tauS = 0.0;
      for (int j = 0; j < 3; j++) {
        float fj = float(j);
        float dj = ls * (0.08 + 0.3 * fj + 0.12 * fj * fj);
        float wj = ls * (0.16 + 0.2 * fj);
        vec3 pj = pcv + sunV * dj;
        float hj = clamp((length(pj) - Rc0) / thick, 0.0, 1.0);
        tauS += asc_cloudDens(uCloudM * pj, hj, 0.0, 0.0) * sig0 * wj;
      }
      float Ls = 0.0;
      for (int k = 0; k < 4; k++) { float a = exp2(-float(k)); Ls += a * exp(-tauS * a) * cl_hg(cosT, 0.55 * a); }
      vec3 sunL = uAtmoSunCol * asc_sunTransmittance(pv) * Ls * 3.4;
      vec3 amb = asc_skyAmbient(pv, up) * mix(0.5, 1.15, hf);
      vec3 Lc = (sunL + amb) * uCloudCol;
      L += T * Lc * aStep;
      tAcc += T * aStep * t; wAcc += T * aStep;
      if (tFront < 0.0) tFront = t;
      T *= 1.0 - aStep;
      if (T < 0.012) break;
    }
  }
  float alpha = 1.0 - T;
  if (alpha < 0.004 || tFront < 0.0) discard;
  float tMean = tAcc / max(wAcc, 1e-6);
  vec3 Lin = vec3(0.0), Ta = vec3(1.0);
  if (asc_atmoEnabled()) {
    vec2 ta = asc_raySphere(vec3(0.0), rd, uAtmoA.xyz, uAtmoB.x);
    float a0 = max(ta.x, 0.0), a1 = min(ta.y, tMean);
    if (ta.y > 0.0 && a1 > a0) Lin = asc_march(vec3(0.0), rd, a0, a1, 5, Ta);
  }
  L = L * Ta + alpha * Lin;
  gl_FragColor = vec4(L, alpha) * uCloudFade;
  // Depth margin that grows with range: at planetary distance terrain LOD swaps move the surface by km (the cloud deck sits only ~4.5 km up), which made
  // the deck flicker in/out for single frames (luma steps of +-40 during the approach). Mountains poking through the deck are sub-pixel from far away, so the
  // clouds may safely win the depth test there; close up the margin is only metres.
  float dBias = min(0.012 * tFront, 4.0e5) * uCloudDepthMode + uCloudDepthBias;
  gl_FragDepth = asc_depthOf(min(rd.z * max(tFront - dBias, 0.0), -0.1));
}
`;

const _q = new THREE.Quaternion(), _qd = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _Y = new THREE.Vector3(0, 1, 0);

export class CloudLayer {
  constructor(engine, body) {
    this.engine = engine; this.body = body; this.order = 87;
    const desc = body.desc, c = desc.clouds;
    const R = body.radius || desc.radius;
    const sea = desc.ocean && desc.terrain && desc.terrain.seaLevel != null ? desc.terrain.seaLevel : 0;
    const Rg = R + sea;
    this.Rg = Rg;
    this.Rc0 = Rg + (c.altitude || 2500);
    this.Rc1 = this.Rc0 + (c.thickness || 2000);
    this.speed = c.speed == null ? 20 : c.speed;
    this.altitude = 1e30;
    const L1 = Math.min(1.6e6, 0.35 * R + 2e5), L0 = L1 * 3.7, L2 = L1 / 9, L3 = 7000;
    this.reg = ensureAtmoShared(engine);
    this.reg.clouds.push(this);
    this.U = {
      ...engine.shared,
      uCloudNoise: { value: getCloudNoise() },
      uCloudA: { value: new THREE.Vector4(0, 0, 0, this.Rc0) },
      uCloudB: { value: new THREE.Vector4(this.Rc1, c.coverage == null ? 0.5 : c.coverage, 0.008, L1 * 0.22) },
      uCloudM: { value: new THREE.Matrix3() },
      uCloudCol: { value: new THREE.Vector3(...(c.color || [1, 1, 1])) },
      uCloudF: { value: new THREE.Vector4(1 / L0, 1 / L1, 1 / L2, 1 / L3) },
      uCloudWind: { value: new THREE.Vector4(0, 0, 0, Rg) },
      uCloudFade: { value: 0 },
      uCloudDepthBias: { value: 0 },
      uCloudDepthMode: { value: 1 },
      uPassRange: { value: new THREE.Vector2(0, 1e30) },
    };
    this.mesh = makeLayerMesh(shaderMat({
      frag: FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false,
      blending: THREE.CustomBlending, extra: { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor },
    }), {
      renderOrder: 20,
      // shell points lie between the nearest approach to the shell and (tangent to the inner sphere + horizon chord): skip passes outside
      cull: (lo, hi) => {
        const camR = this.altitude + this.Rg, a = this.Rc0, b = this.Rc1;
        if (!(this.altitude < 1e29)) return false;
        const dmin = camR > b ? camR - b : camR >= a ? 0 : a - camR;
        const dmax = (Math.sqrt(Math.max(camR * camR - a * a, 0)) + Math.sqrt(Math.max(b * b - a * a, 0)) + Math.sqrt(Math.max(b * b - camR * camR, 0))) * 1.02 + 500;
        return hi < dmin - 5 || lo > dmax;
      },
    });
    this.mesh.name = 'atmo-clouds';
    engine.scene.add(this.mesh);
    this._v = new THREE.Vector3();
  }
  update() {}
  sync(engine) {
    const U = this.U, v = this._v, body = this.body;
    centerInView(engine, body, v);
    U.uCloudA.value.set(v.x, v.y, v.z, this.Rc0);
    this.altitude = v.length() - this.Rg;
    // generous distance fade-in (planet radii): invisible beyond ~26R, fully on inside ~12R -> clouds grow in during the approach, never switch on
    const dR = v.length() / this.Rg, ft = Math.min(Math.max((26 - dR) / (26 - 12), 0), 1), fade = ft * ft * (3 - 2 * ft);
    U.uCloudFade.value = fade;
    this.mesh.visible = fade > 0.002;                       // also skips the whole draw while the planet is far
    // view -> cloud space = (body.quat * Ry(drift))^-1 * camQuat
    const drift = (this.speed * engine.time) / this.Rc0;
    _qd.setFromAxisAngle(_Y, drift);
    _q.copy(body.quat).multiply(_qd).invert().multiply(engine.camQuat);
    _m4.makeRotationFromQuaternion(_q);
    U.uCloudM.value.setFromMatrix4(_m4);
    U.uCloudWind.value.x = engine.time * 4.0;
    U.uCloudWind.value.z = engine.time * 1.5;
  }
  pending() { return 0; }
  dispose() {
    const i = this.reg.clouds.indexOf(this);
    if (i >= 0) this.reg.clouds.splice(i, 1);
    safeDispose(this.engine.scene, [this.mesh]);
  }
}
