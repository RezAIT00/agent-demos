// AuroraLayer: shimmering green / teal / violet curtains in an oval around a planet's magnetic poles. One full-screen additive layer that
// ray-marches a thin spherical shell inside the atmosphere (HDR emissive, so bloom takes it). Seen as a glowing oval on the night side from
// orbit, and as rippling vertical curtains overhead when low near the poles. Deterministic: only engine.time + the planet seed. Owner: WP-C.
import * as THREE from 'three';
import { ATMOS_GLSL } from '../world/atmosphere.js';
import { Rng, hash32 } from '../core/rng.js';
import { FS_COMMON_GLSL, shaderMat, makeLayerMesh, centerInView, viewToLocal, safeDispose } from './common.js';

const FS = /* glsl */ `
${ATMOS_GLSL}
${FS_COMMON_GLSL}
uniform mat3 uAurM;     // view -> magnetic frame (+Y = magnetic axis)
uniform vec4 uAurA;     // x strength, y oval latitude (rad), z oval half width (rad), w seed
uniform vec4 uAurB;     // x shell bottom radius, y shell top radius, z time (s), w unused
uniform float uAurFade;

float au_h(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float au_n(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(au_h(i), au_h(i + 1.0), f); }

void main() {
  if (uAurFade < 0.003) discard;
  vec3 rd = normalize(vRay);
  float len = length(vRay);
  vec3 c = uAtmoA.xyz;
  float r1 = uAurB.x, r2 = uAurB.y;
  vec2 to = asc_raySphere(vec3(0.0), rd, c, r2);
  if (to.y <= 0.0) discard;
  vec2 ti = asc_raySphere(vec3(0.0), rd, c, r1);
  float camR = length(c);
  bool hitIn = ti.y > 0.0 && ti.x > 0.0;
  float t0, t1;
  if (camR >= r2) { t0 = to.x; t1 = hitIn ? ti.x : to.y; }
  else if (camR >= r1) { t0 = 0.0; t1 = hitIn ? ti.x : to.y; }
  else { t0 = ti.y; t1 = to.y; }
  vec2 tg = asc_raySphere(vec3(0.0), rd, c, uAtmoA.w);
  if (tg.y > 0.0 && tg.x > 0.0 && tg.x < t0) discard;               // the ground hides it
  t0 = max(t0, uPassRange.x * len);
  t1 = min(t1, uPassRange.y * len);
  t1 = min(t1, t0 + 1.2e6);
  if (t1 <= t0) discard;

  float seed = uAurA.w, time = uAurB.z;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  const int N = 10;
  float dt = (t1 - t0) / float(N);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < N; i++) {
    float t = t0 + (float(i) + jit) * dt;
    vec3 pc = rd * t - c;
    float rr = length(pc);
    vec3 pl = uAurM * pc;
    float lat = asin(clamp(pl.y / rr, -1.0, 1.0));
    float oval = exp(-pow((abs(lat) - uAurA.y) / uAurA.z, 2.0));
    if (oval < 0.02) continue;
    float h01 = clamp((rr - r1) / (r2 - r1), 0.0, 1.0);
    float phi = atan(pl.z, pl.x);
    // folded curtains: slow undulation x medium folds x fine vertical rays, all drifting with time
    float fold = au_n(phi * 3.0 + seed + time * 0.07) * 0.6 + au_n(phi * 9.0 - time * 0.13 + seed * 2.0) * 0.4;
    float cur = pow(0.5 + 0.5 * sin(phi * 14.0 + 6.0 * fold + time * 0.35 + seed), 2.2);
    float rays = 0.55 + 0.45 * au_n(phi * 160.0 + h01 * 5.0 + time * 0.9);
    float prof = smoothstep(0.0, 0.10, h01) * exp(-h01 * 2.4);
    float night = smoothstep(0.14, -0.10, dot(pc / rr, uAtmoSunDir));
    vec3 col = mix(vec3(0.12, 1.0, 0.38), vec3(0.62, 0.24, 1.0), smoothstep(0.42, 0.95, h01));
    col = mix(col, vec3(0.1, 0.9, 0.85), 0.25 * fold);
    acc += col * (oval * cur * rays * prof * night) * dt;
  }
  vec3 E = acc * (2.4e-5 * uAurA.x);
  E = 3.0 * (1.0 - exp(-E / 3.0));                                   // soft HDR cap
  gl_FragColor = vec4(E * uAurFade, 1.0);
  gl_FragDepth = asc_depthOf(min(rd.z * t0, -0.1));
}
`;

export class AuroraLayer {
  constructor(engine, body, P, seed, strength = 1) {
    this.engine = engine; this.body = body; this.P = P;
    const rng = new Rng(hash32(seed >>> 0, 'aurora'));
    const tilt = rng.range(0.10, 0.30), az = rng.range(0, Math.PI * 2);
    const axis = new THREE.Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
    const e1 = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(0, 0, 1)).normalize();
    const e2 = new THREE.Vector3().crossVectors(e1, axis).normalize();
    this.basis = new THREE.Matrix3().set(e1.x, e1.y, e1.z, axis.x, axis.y, axis.z, e2.x, e2.y, e2.z);   // rows: e1, axis, e2
    const H = P.Rt - P.Rg;
    this.r1 = P.Rg + 0.50 * H; this.r2 = P.Rg + 0.95 * H;
    this.U = {
      uAtmoA: null, uAtmoSunDir: null,
      uAurM: { value: new THREE.Matrix3() },
      uAurA: { value: new THREE.Vector4(strength, (rng.range(64, 72) * Math.PI) / 180, (rng.range(4.5, 7.0) * Math.PI) / 180, rng.range(0, 50)) },
      uAurB: { value: new THREE.Vector4(this.r1, this.r2, 0, 0) },
      uAurFade: { value: 0 },
      uPassRange: { value: new THREE.Vector2(0, 1e30) },
    };
    this._m = new THREE.Matrix3(); this._v = new THREE.Vector3();
    this.altitude = 1e30;
    this.mesh = null;
  }
  /** called by AtmosphereSystem (shares its uniform objects) */
  build(atmoU) {
    this.U.uAtmoA = atmoU.uAtmoA; this.U.uAtmoSunDir = atmoU.uAtmoSunDir;
    for (const k of ['uAtmoB', 'uAtmoBetaR', 'uAtmoM', 'uAtmoOzone', 'uAtmoC', 'uAtmoTint', 'uAtmoSunCol', 'uAtmoLUT']) this.U[k] = atmoU[k];
    this.mesh = makeLayerMesh(shaderMat({
      frag: FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false,
      blending: THREE.CustomBlending, extra: { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor },
    }), {
      renderOrder: 22,
      cull: (lo, hi) => {
        const camR = this.altitude + this.P.Rg, a = this.r1, b = this.r2;
        if (!(this.altitude < 1e29)) return false;
        const dmin = camR > b ? camR - b : camR >= a ? 0 : a - camR;
        const dmax = (Math.sqrt(Math.max(camR * camR - a * a, 0)) + Math.sqrt(Math.max(b * b - a * a, 0)) + Math.sqrt(Math.max(b * b - camR * camR, 0))) * 1.02 + 500;
        return hi < dmin - 5 || lo > dmax;
      },
    });
    this.mesh.name = 'atmo-aurora';
    this.engine.scene.add(this.mesh);
  }
  sync(engine, centerView) {
    if (!this.mesh) return;
    const v = centerView, dist = v.length();
    this.altitude = dist - this.P.Rg;
    this.U.uAurB.value.z = engine.time;
    viewToLocal(engine, this.body, this._m);
    this.U.uAurM.value.multiplyMatrices(this.basis, this._m);
    const dR = dist / this.P.Rg, ft = Math.min(Math.max((30 - dR) / (30 - 14), 0), 1);
    const fade = ft * ft * (3 - 2 * ft);
    this.U.uAurFade.value = fade;
    this.mesh.visible = fade > 0.002;
  }
  dispose() { if (this.mesh) safeDispose(this.engine.scene, [this.mesh]); this.mesh = null; }
}

/** which planets get aurorae: desc.atmosphere.aurora (true/false) wins, otherwise ~40% of atmospheric planets, seeded by desc.seed */
export function auroraEnabled(desc) {
  const a = desc.atmosphere;
  if (!a) return false;
  if (a.aurora === true || a.aurora === 1) return true;
  if (a.aurora === false || a.aurora === 0) return false;
  return (hash32((desc.seed || 0) >>> 0, 'aurora?') % 100) < 40;
}
