// Ocean: analytic sea-level sphere ray-cast in a full-screen pass (no geometry -> flawless from orbit to 1 m above the waves).
// Sun glint (GGX with roughness from unresolved waves), fresnel sky reflection (ray-marched sky radiance), absorption body colour,
// whitecaps, wave normals from a sum of periodic directional waves (deterministic, camera-relative phase), aerial perspective.
// Rendered per depth pass with a non-overlapping depth partition and gl_FragDepth, so terrain pokes through it correctly. Owner: WP-C.
import * as THREE from 'three';
import { ATMOS_GLSL } from '../world/atmosphere.js';
import { CLOUD_GLSL } from './cloudglsl.js';
import { COAST_GLSL } from './coast.js';
import { mulberry32 } from '../core/rng.js';
import { FS_COMMON_GLSL, shaderMat, makeLayerMesh, centerInView, viewToLocal, camInLocal, safeDispose } from './common.js';

const PERIOD = 4096; // m; every wave vector is (2pi/PERIOD)*integer vector, so camera position can be wrapped mod PERIOD in doubles

function genWaves(seed) {
  const rng = mulberry32(seed ^ 0x0cea4);
  // bands of (wavelength, slope amplitude); 2 waves per band with randomised wavelength/direction so no lattice patterns appear
  const bands = [[380, 0.030], [200, 0.036], [110, 0.040], [60, 0.044], [34, 0.048], [19, 0.050], [10.5, 0.052], [5.8, 0.054], [3.2, 0.054], [1.75, 0.054], [0.95, 0.052], [0.52, 0.048], [0.28, 0.042], [0.15, 0.036]];
  const spec = [];
  for (const [lam, s] of bands) { spec.push([lam * (0.85 + rng() * 0.3), s * 0.75]); spec.push([lam * (1.15 + rng() * 0.35), s * 0.65]); }
  const f = (x) => x.toExponential(6);
  const WD = [], WS = [];
  // dominant "wind" axis keeps the sea from looking isotropic
  const wx = rng() * 2 - 1, wy = rng() * 2 - 1, wz = rng() * 2 - 1;
  const wl = Math.hypot(wx, wy, wz) || 1;
  for (const [lam, s] of spec) {
    const n = PERIOD / lam;
    let ux, uy, uz, l;
    do { ux = rng() * 2 - 1 + 0.6 * wx / wl; uy = rng() * 2 - 1 + 0.6 * wy / wl; uz = rng() * 2 - 1 + 0.6 * wz / wl; l = Math.hypot(ux, uy, uz); } while (l < 0.1);
    let ix = Math.round((ux / l) * n), iy = Math.round((uy / l) * n), iz = Math.round((uz / l) * n);
    if (ix === 0 && iy === 0 && iz === 0) ix = Math.round(n) || 1;
    const k = (2 * Math.PI) / PERIOD, kx = ix * k, ky = iy * k, kz = iz * k, km = Math.hypot(kx, ky, kz);
    WD.push(`vec4(${f(kx / km)},${f(ky / km)},${f(kz / km)},${f(km)})`);
    WS.push(`vec3(${f(s)},${f(Math.sqrt(9.81 * km))},${f((2 * Math.PI) / km)})`);
  }
  return { n: spec.length, WD: WD.join(',\n  '), WS: WS.join(',\n  ') };
}

function buildFS(seed) {
  const w = genWaves(seed);
  return /* glsl */ `
${ATMOS_GLSL}
${CLOUD_GLSL}
${COAST_GLSL}
${FS_COMMON_GLSL}
uniform vec4 uOceanA;    // xyz centre (view), w sea radius
uniform mat3 uOceanM;    // view -> planet local
uniform vec4 uOceanCam;  // xyz camera position in planet-local metres mod PERIOD, w unused
uniform vec3 uOceanCol;  // shallow / body colour
uniform vec3 uOceanDeep;
uniform vec4 uOceanP;    // x clarity, y foam, z time, w wave strength
uniform float uOceanFade; // 0..1
#define NW ${w.n}
const vec4 WD[NW] = vec4[NW](
  ${w.WD}
);
const vec3 WS[NW] = vec3[NW](
  ${w.WS}
);

void main() {
  float pixAng = length(dFdx(vRay)) / length(vRay);
  if (uOceanFade < 0.002) discard;
  vec3 rd = normalize(vRay);
  float len = length(vRay);
  vec3 c = uOceanA.xyz;
  vec2 th = asc_raySphere(vec3(0.0), rd, c, uOceanA.w);
  if (th.y < 0.0 || th.x <= 0.0) discard;
  float t = th.x;
  if (t < uPassRange.x * len || t > uPassRange.y * len) discard;
  vec3 P = rd * t;
  vec3 N0 = normalize(P - c);
  float cosV = max(dot(N0, -rd), 0.03);
  float pxSize = t * pixAng / cosV;

  // wave normal
  vec3 pw = uOceanM * P + uOceanCam.xyz;
  vec3 g = vec3(0.0);
  float vari = 0.0;
  for (int i = 0; i < NW; i++) {
    vec3 ws = WS[i];
    float fade = 1.0 - smoothstep(0.06, 0.45, pxSize / ws.z);
    float s = ws.x * uOceanP.w;
    vari += 0.5 * s * s * (1.0 - fade);
    if (fade > 0.002) {                       // fully unresolved waves only add roughness (skips most of the loop at distance)
      vec4 wd = WD[i];
      float ph = wd.w * dot(wd.xyz, pw) - ws.y * uOceanP.z;
      g += wd.xyz * (s * cos(ph) * fade);
    }
  }
  vec3 gv = g * uOceanM;                     // local -> view
  gv -= N0 * dot(gv, N0);
  float slope = length(gv);
  vec3 N = normalize(N0 - gv);

  vec3 V = -rd;
  float NdotV = max(dot(N, V), 0.03);
  float F = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);
  // reflection (kept above the local horizon)
  vec3 Rr = reflect(rd, N);
  float ru = dot(Rr, N0);
  if (ru < 0.002) Rr = normalize(Rr + N0 * (0.002 - ru));
  vec3 sky = asc_skyRadiance(P, Rr);

  vec3 sunC = uAtmoSunCol * asc_sunTransmittance(P) * (t < 150000.0 ? asc_cloudShadow(P) : 1.0);
  vec3 Ls = uAtmoSunDir;
  float NdotL = max(dot(N, Ls), 0.0);
  vec3 H = normalize(Ls + V);
  float NdotH = max(dot(N, H), 0.0);
  float a = clamp(sqrt(vari * 2.0 + 0.0006), 0.02, 0.5);
  float a2 = a * a;
  float dd = NdotH * NdotH * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159265 * dd * dd);
  float Fh = 0.02 + 0.98 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
  vec3 spec = sunC * (D * Fh * 0.25 / max(NdotV, 0.08)) * step(0.0, dot(N0, Ls) + 0.02);

  // body colour: absorption towards the deep colour, lit by sun + sky ambient
  vec3 amb = asc_skyAmbient(P, N0);
  vec3 body = mix(uOceanDeep, uOceanCol, 0.30 + 0.45 * uOceanP.x * NdotV);     // desc.ocean.color / .deep drive the orbital look
  vec3 bodyLit = body * (amb * 1.15 + sunC * NdotL * 0.55 + sunC * max(dot(N0, Ls), 0.0) * 0.10);
  // whitecaps
  float foam = uOceanP.y * smoothstep(0.30, 0.62, slope) * (0.5 + 0.5 * NdotL);
  vec3 foamLit = vec3(0.9, 0.95, 1.0) * (amb + sunC * max(dot(N0, Ls), 0.0) * 0.6) * foam;

  // uWaterP.z = 1: the terrain shader tints everything below sea level (asc_waterTint), so the shell is nearly clear:
  // reflection + glint + whitecaps + a faint wave-modulated body term. Without terrain (dev stub) the shell stays an opaque-ish water body.
  float opac = mix(mix(0.97, 0.7, uOceanP.x), 0.10, uWaterP.z);
  vec3 col = sky * F + spec + bodyLit * (1.0 - F) * opac + foamLit;
  float alpha = clamp(F + (1.0 - F) * opac + foam, 0.0, 1.0);

  // aerial perspective (premultiplied: col*T + alpha*inscatter)
  if (asc_atmoEnabled()) {
    vec2 ta = asc_raySphere(vec3(0.0), rd, uAtmoA.xyz, uAtmoB.x);
    float a0 = max(ta.x, 0.0), a1 = min(ta.y, t);
    if (ta.y > 0.0 && a1 > a0) {
      vec3 Ta; vec3 Lin = asc_march(vec3(0.0), rd, a0, a1, 4, Ta);
      col = col * Ta + alpha * Lin;
    }
  }
  gl_FragColor = vec4(col, alpha) * uOceanFade;     // uOceanFade: 0 until the planet's terrain has loaded (never water over unloaded land)
  gl_FragDepth = asc_depthOf(P.z);
}
`;
}

export class Ocean {
  constructor(engine, body) {
    this.engine = engine; this.body = body; this.order = 86.5;
    const desc = body.desc, oc = desc.ocean;
    const R = body.radius || desc.radius;
    const sea = desc.terrain && desc.terrain.seaLevel != null ? desc.terrain.seaLevel : 0;
    this.Rs = R + sea;
    this.U = {
      ...engine.shared,
      uOceanA: { value: new THREE.Vector4(0, 0, 0, this.Rs) },
      uOceanM: { value: new THREE.Matrix3() },
      uOceanCam: { value: new THREE.Vector4() },
      uOceanCol: { value: new THREE.Vector3(...(oc.color || [0.05, 0.3, 0.4])) },
      uOceanDeep: { value: new THREE.Vector3(...(oc.deep || [0.01, 0.05, 0.12])) },
      uOceanP: { value: new THREE.Vector4(oc.clarity == null ? 0.6 : oc.clarity, oc.foam == null ? 0.5 : oc.foam, 0, 1) },
      uOceanFade: { value: 0 },
      uPassRange: { value: new THREE.Vector2(0, 1e30) },
    };
    this._ready = false; this._age = 0; this._fade = 0;
    this.mesh = makeLayerMesh(shaderMat({
      frag: buildFS(desc.seed || 1), uniforms: this.U, transparent: true, depthTest: true, depthWrite: true,
      blending: THREE.CustomBlending, extra: { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor },
    }), {
      renderOrder: 10,
      // sea points lie between the camera altitude (nearest) and the tangent distance (horizon): skip passes outside that range
      cull: (lo, hi) => {
        const h = this.altitude, R = this.Rs;
        if (h === undefined) return false;
        if (h < -2) return true;                                // camera under the sea: nothing to draw
        const dh = Math.sqrt(Math.max((R + h) * (R + h) - R * R, 0)) * 1.02 + 200;
        return hi < h - 5 || lo > dh;
      },
    });
    this.mesh.name = 'atmo-ocean';
    engine.scene.add(this.mesh);
    this._v = new THREE.Vector3();
    this._c = new THREE.Vector3();
  }
  update() {}
  sync(engine) {
    const U = this.U, v = this._v, c = this._c;
    centerInView(engine, this.body, v);
    U.uOceanA.value.set(v.x, v.y, v.z, this.Rs);
    this.altitude = v.length() - this.Rs;                       // camera height above the sea sphere (used to skip useless passes)
    // tell terrain shaders (asc_waterTint / asc_shoreFoam) the ocean look, and that the terrain now owns the colour of submerged ground
    const wp = engine.shared.uWaterP;
    if (wp) {
      let pl = this.body.parts && this.body.parts.planet;
      if (!pl) { const ss = engine.systems; for (let i = 0; i < ss.length; i++) if (ss[i].body === this.body && ss[i] !== this && typeof ss[i].heightAt === 'function') { pl = ss[i]; break; } }  // WP-B Planet added without body.parts
      wp.value.set(this.U.uOceanP.value.x, this.U.uOceanP.value.y, pl ? 1 : 0, 0);
    }
    viewToLocal(engine, this.body, U.uOceanM.value);
    camInLocal(engine, this.body, c);
    const m = (x) => ((x % PERIOD) + PERIOD) % PERIOD;
    U.uOceanCam.value.set(m(c.x), m(c.y), m(c.z), 0);
    U.uOceanP.value.z = engine.time;
    // The ocean is an analytic sphere, so it must not exist before the terrain does (it would flood land that has not streamed in yet).
    // Latch "ready" the first time the planet part reports no outstanding chunk jobs; then fade in.
    if (!this._ready) {
      const pl = this.body.parts && this.body.parts.planet;
      this._age++;
      if (!pl || typeof pl.pending !== 'function' || (this._age > 2 && pl.pending() === 0)) this._ready = true;
    }
    if (this._ready && this._fade < 1) this._fade = Math.min(1, this._fade + Math.max(engine.dt, 1 / 60) / 0.25);
    U.uOceanFade.value = this._fade;
  }
  pending() { return 0; }
  dispose() { safeDispose(this.engine.scene, [this.mesh]); }
}
