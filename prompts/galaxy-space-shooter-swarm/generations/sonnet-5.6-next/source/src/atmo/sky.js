// AtmosphereSystem: sky / limb glow / background transmittance for one atmospheric body + shared-uniform plumbing. Owner: WP-C.
import * as THREE from 'three';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { ATMOS_GLSL, atmoParams, buildAtmoLUT, lutToHalf, cpuSunTransmittance, cpuSkyAmbientUp, LUT_W, LUT_ROWS } from '../world/atmosphere.js';
import { FS_COMMON_GLSL, shaderMat, makeLayerMesh, centerInView, safeDispose } from './common.js';
import { CLOUD_DENS_GLSL } from './cloudglsl.js';
import { AuroraLayer, auroraEnabled } from './aurora.js';

const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export const UNIFORM_KEYS = ['uAtmoA', 'uAtmoB', 'uAtmoBetaR', 'uAtmoM', 'uAtmoOzone', 'uAtmoC', 'uAtmoTint', 'uAtmoSunDir', 'uAtmoSunCol'];

export function makeAtmoUniforms(lutTex) {
  return {
    uAtmoA: { value: new THREE.Vector4(0, 0, -1, 1) },
    uAtmoB: { value: new THREE.Vector4(2, 1e-4, 1e-3, 0) },
    uAtmoBetaR: { value: new THREE.Vector3() },
    uAtmoM: { value: new THREE.Vector4(0, 0, 0.8, 0) },
    uAtmoOzone: { value: new THREE.Vector3() },
    uAtmoC: { value: new THREE.Vector4(1e-4, 0.2, 0, 0) },
    uAtmoTint: { value: new THREE.Vector3(1, 1, 1) },
    uAtmoSunDir: { value: new THREE.Vector3(0, 0, -1) },
    uAtmoSunCol: { value: new THREE.Vector3(3, 3, 3) },
    uAtmoLUT: { value: lutTex },
  };
}

/** builds the LUT: returns { tex: THREE.DataTexture (half float), f: Float32Array (CPU copy used for hemisphere light / sun tint) } */
export function makeLut(P) {
  const f = buildAtmoLUT(P);
  const tex = new THREE.DataTexture(lutToHalf(f), LUT_W, LUT_ROWS, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return { tex, f };
}
export function makeLutTexture(P) { return makeLut(P).tex; }

export const CLOUD_UNIFORM_KEYS = ['uCloudA', 'uCloudB', 'uCloudM', 'uCloudCol', 'uCloudF', 'uCloudWind'];

/** shared (nearest cloud layer) cloud uniforms: lets ocean / terrain / props shaders evaluate asc_cloudShadow() */
export function makeCloudUniforms(noiseTex) {
  return {
    uCloudNoise: { value: noiseTex },
    uCloudA: { value: new THREE.Vector4(0, 0, -1, 1) },
    uCloudB: { value: new THREE.Vector4(2, 0, 0.008, 1) },   // y = coverage = 0 -> "no cloud layer"
    uCloudM: { value: new THREE.Matrix3() },
    uCloudCol: { value: new THREE.Vector3(1, 1, 1) },
    uCloudF: { value: new THREE.Vector4(1e-6, 1e-6, 1e-5, 1e-4) },
    uCloudWind: { value: new THREE.Vector4(0, 0, 0, 1) },
  };
}

/** creates (once) the shared atmosphere + cloud uniforms inside engine.shared and the registry. Safe to call many times. */
export function ensureAtmoShared(engine) {
  if (engine._atmo) return engine._atmo;
  const dummy = new THREE.DataTexture(new Uint16Array(4 * 4), 2, 2, THREE.RGBAFormat, THREE.HalfFloatType);
  dummy.needsUpdate = true;
  const dummy3 = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1);
  dummy3.format = THREE.RGBAFormat; dummy3.type = THREE.UnsignedByteType; dummy3.unpackAlignment = 1; dummy3.needsUpdate = true;
  const U = { ...makeAtmoUniforms(dummy), ...makeCloudUniforms(dummy3), uWaterP: { value: new THREE.Vector4(0.6, 0.5, 0, 0) } };
  for (const k of Object.keys(U)) if (!engine.shared[k]) engine.shared[k] = U[k];
  engine._atmo = { list: [], clouds: [], dummy, dummy3, active: null };
  return engine._atmo;
}

function writeStatic(U, P) {
  U.uAtmoA.value.w = P.Rg;
  U.uAtmoB.value.set(P.Rt, 1 / P.Hr, 1 / P.Hm, 1);
  U.uAtmoBetaR.value.set(P.betaR[0], P.betaR[1], P.betaR[2]);
  U.uAtmoM.value.set(P.betaM, P.betaMext, P.g, P.hO);
  U.uAtmoOzone.value.set(P.ozone[0], P.ozone[1], P.ozone[2]);
  U.uAtmoC.value.set(1 / P.wO, P.ms, P.orbitHaze, P.shafts);
  U.uAtmoTint.value.set(P.tint[0], P.tint[1], P.tint[2]);
}

const SKY_ADD_FS = /* glsl */ `
#define ASC_SUN_SHADOW_HOOK
${ATMOS_GLSL}
${CLOUD_DENS_GLSL}
${FS_COMMON_GLSL}
// Crepuscular rays: sun visibility of a haze sample UNDER the cloud layer = one cloud-density probe where the sun ray crosses the middle of the
// shell. Gaps in the clouds light the haze (bright shafts, strongest toward the sun where Mie forward scattering peaks); clouds shadow it.
float asc_sunShadow(vec3 viewPos) {
  if (uCloudB.y <= 0.0 || uAtmoC.w <= 0.0) return 1.0;
  vec3 pc = viewPos - uCloudA.xyz;
  float r2 = dot(pc, pc);
  if (r2 > uCloudA.w * uCloudA.w) return 1.0;
  float Rm = 0.5 * (uCloudA.w + uCloudB.x);
  float b = dot(pc, uAtmoSunDir);
  float disc = b * b - (r2 - Rm * Rm);
  if (disc <= 0.0) return 1.0;
  vec3 pm = pc + uAtmoSunDir * (-b + sqrt(disc));
  float cz = clamp(dot(pm, uAtmoSunDir) / Rm, 0.14, 1.0);
  float tau = asc_cloudDens(uCloudM * pm, 0.5, 0.0, 0.6) * uCloudB.z * (uCloudB.x - uCloudA.w) / cz;
  return max(mix(1.0, exp(-tau * 2.2), uAtmoC.w), 0.0);       // uAtmoC.w = ray contrast (>1 exaggerates the shafts)
}
void main() {
  if (!asc_atmoEnabled()) discard;
  vec3 rd = normalize(vRay);
  vec3 c = uAtmoA.xyz;
  float Rt = uAtmoB.x, Rg = uAtmoA.w;
  vec2 ta = asc_raySphere(vec3(0.0), rd, c, Rt);
  if (ta.y <= 0.0) discard;
  float t0 = max(ta.x, 0.0), t1 = ta.y;
  bool outside = dot(c, c) > Rt * Rt;
  vec2 tg = asc_raySphere(vec3(0.0), rd, c, Rg);
  if (tg.y > 0.0) {
    if (tg.x > 0.0) { if (outside) discard; t1 = min(t1, tg.x); }
    else discard;
  }
  vec3 T;
  vec3 L = asc_march(vec3(0.0), rd, t0, t1, 7, T);
  gl_FragColor = vec4(L, 1.0);
}
`;
const SKY_MUL_FS = /* glsl */ `
${ATMOS_GLSL}
${FS_COMMON_GLSL}
void main() {
  if (!asc_atmoEnabled()) discard;
  vec3 rd = normalize(vRay);
  vec3 T = asc_viewTransmittance(rd);
  // a bright daytime sky washes out stars / faint things behind it (the sun disk is exempt)
  vec3 cp = -uAtmoA.xyz;
  float r = length(cp);
  float h = max(r - uAtmoA.w, 0.0);
  float mus = dot(cp / r, uAtmoSunDir);
  float xs = clamp((mus - ASC_AMB_MU_MIN) / ASC_AMB_MU_SPAN, 0.0, 1.0);
  vec3 amb = textureLod(uAtmoLUT, vec2((xs * (ASC_LUT_W - 1.0) + 0.5) / ASC_LUT_W, (ASC_AMB_ROW + 0.5) / ASC_LUT_ROWS), 0.0).rgb * uAtmoSunCol;
  float lum = dot(amb, vec3(0.3, 0.55, 0.15));
  float wash = exp(-lum * 30.0 * exp(-h * uAtmoB.y * 0.5));
  float sunAng = acos(clamp(dot(rd, uAtmoSunDir), -1.0, 1.0));
  wash = mix(wash, 1.0, smoothstep(0.016, 0.008, sunAng));
  gl_FragColor = vec4(T * wash, 1.0);
}
`;

// the star disk (WP-D2, transparent, renderOrder 50) is drawn after the sky passes: tint it by the atmosphere transmittance too
// (red sunsets, sun rising out of the limb) with a cheap multiply that only touches pixels within ~14 degrees of the sun.
const SKY_SUN_FS = /* glsl */ `
${ATMOS_GLSL}
${FS_COMMON_GLSL}
void main() {
  if (!asc_atmoEnabled()) discard;
  vec3 rd = normalize(vRay);
  float cs = dot(rd, uAtmoSunDir);
  if (cs < 0.9700) discard;                                   // beyond ~14 degrees: nothing of the star billboard
  vec3 T = asc_viewTransmittance(rd);
  float w = smoothstep(0.9700, 0.99985, cs);                  // full tint at the disc, long smooth ramp out (no visible edge)
  gl_FragColor = vec4(mix(vec3(1.0), T, w * w), 1.0);
}
`;

export class AtmosphereSystem {
  constructor(engine, body) {
    this.engine = engine; this.body = body; this.order = 85;
    const desc = body.desc, atm = desc.atmosphere;
    const R = body.radius || desc.radius;
    const sea = desc.ocean && desc.terrain && desc.terrain.seaLevel != null ? desc.terrain.seaLevel : 0;
    this.P = atmoParams(atm, R + sea);
    const lut = makeLut(this.P);
    this.lut = lut.tex; this.lutF = lut.f;
    this.U = makeAtmoUniforms(this.lut);
    writeStatic(this.U, this.P);
    this.altitude = 1e30;
    // the sky pass also reads the shared cloud uniforms (crepuscular rays)
    this.Usky = { ...this.U };
    ensureAtmoShared(engine);
    for (const k of ['uCloudNoise', ...CLOUD_UNIFORM_KEYS]) this.Usky[k] = engine.shared[k];
    this.reg = ensureAtmoShared(engine);
    this.reg.list.push(this);

    this.skyMul = makeLayerMesh(shaderMat({
      frag: SKY_MUL_FS, uniforms: this.U,
      blending: THREE.CustomBlending, extra: { blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor },
    }), { renderOrder: -100, farOnly: true, LAYER_FAR_ONLY });
    this.skyAdd = makeLayerMesh(shaderMat({
      frag: SKY_ADD_FS, uniforms: this.Usky,
      blending: THREE.CustomBlending, extra: { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor },
    }), { renderOrder: -99, farOnly: true, LAYER_FAR_ONLY });
    this.skySun = makeLayerMesh(shaderMat({
      frag: SKY_SUN_FS, uniforms: this.U, transparent: true,
      blending: THREE.CustomBlending, extra: { blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor },
    }), { renderOrder: 60, farOnly: true, LAYER_FAR_ONLY });
    this.skyMul.name = 'atmo-sky-mul'; this.skyAdd.name = 'atmo-sky-add'; this.skySun.name = 'atmo-sky-sun';
    engine.scene.add(this.skyMul, this.skyAdd, this.skySun);
    this._v = new THREE.Vector3();
    this._iq = new THREE.Quaternion();
    // aurorae (WP-C3): ~40% of atmospheric planets (seeded), or desc.atmosphere.aurora = true/false
    this.aurora = null;
    if (auroraEnabled(desc)) { this.aurora = new AuroraLayer(engine, body, this.P, desc.seed || 0, typeof atm.aurora === 'number' && atm.aurora > 1 ? atm.aurora : 1); this.aurora.build(this.U); }
  }

  update() {}

  sync(engine) {
    const U = this.U, v = this._v;
    centerInView(engine, this.body, v);
    U.uAtmoA.value.set(v.x, v.y, v.z, this.P.Rg);
    this.altitude = v.length() - this.P.Rg;
    this._iq.copy(engine.camQuat).invert();
    U.uAtmoSunDir.value.copy(engine.sunDirUniv).applyQuaternion(this._iq).normalize();
    U.uAtmoSunCol.value.copy(engine.sunColor);
    // golden hour: low sun + a humid / dusty lower atmosphere -> extra aerosol haze near the ground (warm glow around the sun, long shafts)
    const P = this.P, dist = v.length() || 1;
    const mus = (-v.x * U.uAtmoSunDir.value.x - v.y * U.uAtmoSunDir.value.y - v.z * U.uAtmoSunDir.value.z) / dist;     // sin(sun elevation) at the camera
    const golden = sstep(0.32, 0.03, mus) * sstep(-0.10, 0.015, mus) * Math.exp(-Math.max(this.altitude, 0) / 2500) * P.golden;
    const boost = 1 + 4.5 * golden;
    U.uAtmoM.value.set(P.betaM * boost, P.betaMext * boost, P.g, P.hO);
    if (this.aurora) this.aurora.sync(engine, v);
  }

  pending() { return 0; }

  dispose() {
    const i = this.reg.list.indexOf(this);
    if (i >= 0) this.reg.list.splice(i, 1);
    if (this.aurora) { this.aurora.dispose(); this.aurora = null; }
    safeDispose(this.engine.scene, [this.skyMul, this.skyAdd, this.skySun], [this.lut]);
  }
}

/** copies the nearest atmosphere's uniforms into engine.shared every frame (terrain / ocean / clouds / props read those).
 *  Also drives engine.hemiLight (atmosphere-coloured ambient for three.js materials) and publishes engine._atmo.sunTint
 *  (RGB factor the star light loses between space and the camera: multiply engine.sunLight.color by it for sunset-red ships). */
export function makeSharedManager(engine) {
  const reg = ensureAtmoShared(engine);
  reg.sunTint = new THREE.Vector3(1, 1, 1);
  const tUp = [0, 0, 0], tS = [0, 0, 0], _up = new THREE.Vector3(), _c = new THREE.Vector3();
  function driveHemi(best) {
    const hemi = engine.hemiLight;
    if (!hemi) return;
    const c = engine.sunColor;
    const k = Math.min(2, Math.max(0.02, (0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z) / 3));
    let sr = 0.05 * k, sg = 0.07 * k, sb = 0.12 * k, gr = 0.032 * k, gg = 0.026 * k, gb = 0.022 * k; // deep-space fill (same as WP-A's auto mode)
    reg.sunTint.set(1, 1, 1);
    if (best) {
      const P = best.P, U = best.U, A = U.uAtmoA.value;
      const dist = Math.hypot(A.x, A.y, A.z), alt = Math.max(dist - P.Rg, 0);
      const w = Math.exp(-alt / (P.Hr * 0.9));
      _c.set(-A.x / dist, -A.y / dist, -A.z / dist);                 // camera 'up' in VIEW space
      const mus = _c.dot(U.uAtmoSunDir.value);
      cpuSkyAmbientUp(P, best.lutF, alt, mus, tUp);
      cpuSunTransmittance(P, best.lutF, dist, mus, tS);
      const mix = (a, b) => a * (1 - w) + b * w;
      const aR = tUp[0] * c.x, aG = tUp[1] * c.y, aB = tUp[2] * c.z;
      const dR = 0.22 * (c.x * tS[0] * Math.max(mus, 0) + aR), dG = 0.22 * (c.y * tS[1] * Math.max(mus, 0) + aG), dB = 0.22 * (c.z * tS[2] * Math.max(mus, 0) + aB);
      sr = mix(sr, aR + 0.002); sg = mix(sg, aG + 0.003); sb = mix(sb, aB + 0.005);
      gr = mix(gr, dR + 0.002); gg = mix(gg, dG + 0.002); gb = mix(gb, dB + 0.002);
      reg.sunTint.set(mix(1, tS[0]), mix(1, tS[1]), mix(1, tS[2]));
      _up.copy(engine.camPos).sub(best.body.centerUniv);
      if (_up.lengthSq() > 0) hemi.position.copy(_up.normalize());
    }
    hemi.color.setRGB(sr, sg, sb);
    hemi.groundColor.setRGB(gr, gg, gb);
  }
  // 0..1: how much the daytime sky washes out stars / nebulae (WP-D2's SkyDome reads engine.skyInfo.dim); mirrors the multiply pass
  function driveSkyDim(best) {
    const si = engine.skyInfo;
    if (!si) return;
    let dim = 0;
    if (best) {
      const P = best.P, A = best.U.uAtmoA.value;
      const dist = Math.hypot(A.x, A.y, A.z), alt = Math.max(dist - P.Rg, 0);
      _c.set(-A.x / dist, -A.y / dist, -A.z / dist);
      cpuSkyAmbientUp(P, best.lutF, 0, _c.dot(best.U.uAtmoSunDir.value), tUp);
      const c = engine.sunColor, lum = 0.3 * tUp[0] * c.x + 0.55 * tUp[1] * c.y + 0.15 * tUp[2] * c.z;
      dim = 1 - Math.exp(-lum * 30 * Math.exp(-alt / (2 * P.Hr)));
    }
    si.dim = dim;
  }
  return {
    order: 86,
    sync() {
      let best = null;
      for (const s of reg.list) if (!best || s.altitude < best.altitude) best = s;
      reg.active = best;
      driveHemi(best);
      driveSkyDim(best);
      const sh = engine.shared;
      if (!best) sh.uAtmoB.value.w = 0;
      else {
        for (const k of UNIFORM_KEYS) sh[k].value.copy(best.U[k].value);
        sh.uAtmoLUT.value = best.U.uAtmoLUT.value;
      }
      let bc = null;
      for (const s of reg.clouds) if (!bc || s.altitude < bc.altitude) bc = s;
      if (!bc) sh.uCloudB.value.y = 0;
      else {
        for (const k of CLOUD_UNIFORM_KEYS) sh[k].value.copy(bc.U[k].value);
        sh.uCloudNoise.value = bc.U.uCloudNoise.value;
      }
    },
    dispose() {},
  };
}
