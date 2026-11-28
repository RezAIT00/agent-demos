// ASCENDANT atmosphere core - owner: WP-C. NO three.js import here (pure strings + math) so any module may import it cheaply.
//
// Physically based single scattering (Rayleigh + Mie + ozone absorption) with a precomputed sun-transmittance LUT
// (Bruneton/Hillaire parameterisation) and an analytic-ish multiple-scattering fill. Everything is VIEW-space / camera-relative.
//
// Consumers (terrain / ocean / clouds / props shaders) do:   fragmentShader = SHARED_GLSL + ATMOS_GLSL + ...     uniforms: {...engine.shared, ...}
//   asc_aerial(color, viewPos)         : apply extinction + in-scattering between the camera (origin) and a fragment at viewPos (VIEW space, metres)
//   asc_sunTransmittance(viewPos)      : RGB 0..1 factor for sunlight reaching that point through the atmosphere (sunsets turn red, planet shadow)
//   asc_skyAmbient(viewPos, normalView): HDR sky ambient (hemisphere) for a surface at viewPos with the given VIEW-space normal
// Extra helpers (optional): asc_skyRadiance(ro, rd), asc_viewTransmittance(rd) (use it on stars / sun disk so they redden at sunset),
//   asc_raySphere, asc_atmoEnabled(). All degrade to neutral values (no haze, full sunlight) when the shared uniforms are absent / disabled.
// The uniforms (uAtmo*) live in engine.shared after installAtmosphere(engine) ran; they describe the NEAREST atmospheric body.
// ATMOS_GLSL declares its own uniforms (it does not need SHARED_GLSL), so it can be prepended in any order.

export const LUT_W = 256;
export const LUT_H = 64;
export const LUT_ROWS = 66;      // rows 0..63 sun transmittance, row 64 sky ambient (cosine-weighted hemisphere radiance vs sun cos-zenith)
export const AMB_ROW = 64;
export const AMB_MU_MIN = -0.4;  // ambient row covers sun cos(zenith) in [-0.4, 1.0]
export const AMB_MU_SPAN = 1.4;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------------------------------------------------------------------
// Presets (PlanetDesc.atmosphere shape). D1 may use them or build its own; dev scenes use them.
export const ATMOS_PRESETS = {
  earth:  { height: 1.0e5, pressure: 1.0, rayleigh: [5.2e-6, 12.2e-6, 30.0e-6], mie: 5.5e-6, mieG: 0.8, scaleH: { r: 8000, m: 1300 }, tint: [1, 1, 1] },
  // thin dusty butterscotch sky, blue sunsets come from the forward mie lobe
  mars:   { height: 8.0e4, pressure: 0.28, rayleigh: [4.5e-6, 8.5e-6, 15e-6], mie: 2.4e-5, mieG: 0.62, scaleH: { r: 11000, m: 4500 }, tint: [1.0, 0.72, 0.42] },
  // cold teal alien sky (green-heavy rayleigh)
  teal:   { height: 1.2e5, pressure: 1.15, rayleigh: [6e-6, 26e-6, 24e-6], mie: 5e-6, mieG: 0.78, scaleH: { r: 9000, m: 1400 }, tint: [0.85, 1.0, 1.0] },
  // violet / magenta twilight world
  violet: { height: 1.3e5, pressure: 1.3, rayleigh: [24e-6, 7e-6, 38e-6], mie: 6e-6, mieG: 0.8, scaleH: { r: 9500, m: 1500 }, tint: [1.0, 0.85, 1.0] },
  // toxic green-yellow soup
  toxic:  { height: 1.1e5, pressure: 1.6, rayleigh: [20e-6, 30e-6, 6e-6], mie: 2.2e-5, mieG: 0.7, scaleH: { r: 7000, m: 2200 }, tint: [0.9, 1.0, 0.55] },
  // thick orange-ish venusian haze
  amber:  { height: 1.4e5, pressure: 2.0, rayleigh: [30e-6, 16e-6, 5e-6], mie: 3.0e-5, mieG: 0.75, scaleH: { r: 8000, m: 2500 }, tint: [1.0, 0.85, 0.6] },
  // very thin ice-world sky
  ice:    { height: 7.0e4, pressure: 0.5, rayleigh: [4e-6, 10e-6, 28e-6], mie: 2e-6, mieG: 0.82, scaleH: { r: 8500, m: 1100 }, tint: [0.9, 0.97, 1.0] },
};

/** PlanetDesc.atmosphere (+ ground radius = radius + seaLevel) -> numeric parameter block used by CPU (LUT) and GPU (uniforms). */
export function atmoParams(atm, groundR) {
  const pr = clamp(atm.pressure == null ? 1 : atm.pressure, 0.02, 3.0);
  const sc = atm.scaleH || {};
  const Hr = sc.r || 8000, Hm = sc.m || 1200;
  const ray = atm.rayleigh || [5.8e-6, 13.5e-6, 33.1e-6];
  const betaR = [ray[0] * pr, ray[1] * pr, ray[2] * pr];
  const mie = (atm.mie == null ? 4e-6 : atm.mie) * pr;
  const ozAmt = atm.ozone != null ? atm.ozone : clamp(ray[2] / 33.1e-6, 0, 1.2) * 0.9;
  const tintRaw = atm.tint || [1, 1, 1];
  const tm = Math.max(tintRaw[0], tintRaw[1], tintRaw[2], 1e-3);
  const Rg = groundR, Rt = groundR + Math.max(atm.height || 1e5, 4 * Hr);
  return {
    Rg, Rt, H: Math.sqrt(Rt * Rt - Rg * Rg), Hr, Hm,
    betaR, betaM: mie, betaMext: mie * 1.11, g: clamp(atm.mieG == null ? 0.8 : atm.mieG, 0, 0.95),
    ozone: [0.65e-6 * ozAmt, 1.881e-6 * ozAmt, 0.085e-6 * ozAmt], hO: 3.1 * Hr, wO: 1.9 * Hr,
    tint: [tintRaw[0] / tm, tintRaw[1] / tm, tintRaw[2] / tm],
    ms: atm.ms != null ? atm.ms : 0.16,
    shafts: atm.shafts != null ? atm.shafts : 1.6,             // crepuscular-ray contrast (cloud gaps light the haze; 1 = physical, >1 exaggerated, 0 = off)
    golden: atm.golden != null ? atm.golden : 1.0,             // 0..1 golden-hour aerosol haze boost
    orbitHaze: atm.orbitHaze != null ? atm.orbitHaze : 0.6,   // 0..1: how much the surface haze (aerial perspective) is reduced when seen from above the atmosphere
  };
}

// ------------------------------------------------------------------------------------------------------------------------------
// CPU side: transmittance LUT + sky-ambient row (same maths as the GLSL below).
function extAt(P, h, out) {
  const dR = Math.exp(-h / P.Hr), dM = Math.exp(-h / P.Hm), dO = Math.max(0, 1 - Math.abs(h - P.hO) / P.wO);
  out[0] = P.betaR[0] * dR + P.betaMext * dM + P.ozone[0] * dO;
  out[1] = P.betaR[1] * dR + P.betaMext * dM + P.ozone[1] * dO;
  out[2] = P.betaR[2] * dR + P.betaMext * dM + P.ozone[2] * dO;
}
const _e = [0, 0, 0];
/** optical depth along a ray starting at radius r with direction cosine mu (vs local up) for length d; quadratic sampling dense at the lowest altitude. */
function opticalDepth(P, r, mu, d, out) {
  out[0] = out[1] = out[2] = 0;
  const sc = -r * mu; // closest approach distance (<=0 => radius only increases)
  const segs = sc > 1e-3 && sc < d - 1e-3 ? [[0, sc, false], [sc, d, true]] : [[0, d, !(sc >= d)]];
  const N = 32;
  for (const [a, b, denseLeft] of segs) {
    const len = b - a;
    for (let i = 0; i < N; i++) {
      const s0 = i / N, s1 = (i + 1) / N;
      let u0, u1;
      if (denseLeft) { u0 = s0 * s0; u1 = s1 * s1; } else { u0 = 1 - (1 - s0) * (1 - s0); u1 = 1 - (1 - s1) * (1 - s1); }
      const dt = len * (u1 - u0), s = a + len * 0.5 * (u0 + u1);
      const rs = Math.sqrt(Math.max(r * r + 2 * r * mu * s + s * s, 0));
      extAt(P, Math.max(rs - P.Rg, 0), _e);
      out[0] += _e[0] * dt; out[1] += _e[1] * dt; out[2] += _e[2] * dt;
    }
  }
}

/** Float32 LUT, W x ROWS x 4. Rows 0..63: sun transmittance. Row 64: sky ambient (per unit sun colour). */
export function buildAtmoLUT(P) {
  const f = new Float32Array(LUT_W * LUT_ROWS * 4);
  const od = [0, 0, 0];
  for (let j = 0; j < LUT_H; j++) {
    const xr = j / (LUT_H - 1), rho = P.H * xr, r = Math.sqrt(rho * rho + P.Rg * P.Rg);
    for (let i = 0; i < LUT_W; i++) {
      const xmu = i / (LUT_W - 1);
      const dmin = P.Rt - r, dmax = rho + P.H, d = dmin + xmu * (dmax - dmin);
      let mu = d < 1e-4 ? 1 : (P.H * P.H - rho * rho - d * d) / (2 * r * d);
      mu = clamp(mu, -1, 1);
      opticalDepth(P, r, mu, d, od);
      const o = (j * LUT_W + i) * 4;
      f[o] = Math.exp(-od[0]); f[o + 1] = Math.exp(-od[1]); f[o + 2] = Math.exp(-od[2]); f[o + 3] = 1;
    }
  }
  skyAmbientRow(P, f);
  return f;
}

function lutSampleT(P, f, r, mu, out) {
  r = clamp(r, P.Rg, P.Rt);
  const rho = Math.sqrt(Math.max(r * r - P.Rg * P.Rg, 0));
  const disc = r * r * (mu * mu - 1) + P.Rt * P.Rt;
  const d = Math.max(0, -r * mu + Math.sqrt(Math.max(disc, 0)));
  const dmin = P.Rt - r, dmax = rho + P.H;
  const xmu = clamp((d - dmin) / Math.max(dmax - dmin, 1e-3), 0, 1), xr = clamp(rho / P.H, 0, 1);
  const fx = xmu * (LUT_W - 1), fy = xr * (LUT_H - 1);
  const x0 = Math.min(Math.floor(fx), LUT_W - 2), y0 = Math.min(Math.floor(fy), LUT_H - 2), tx = fx - x0, ty = fy - y0;
  for (let c = 0; c < 3; c++) {
    const a = f[(y0 * LUT_W + x0) * 4 + c], b = f[(y0 * LUT_W + x0 + 1) * 4 + c], cc = f[((y0 + 1) * LUT_W + x0) * 4 + c], dd = f[((y0 + 1) * LUT_W + x0 + 1) * 4 + c];
    out[c] = (a * (1 - tx) + b * tx) * (1 - ty) + (cc * (1 - tx) + dd * tx) * ty;
  }
  const muH = -Math.sqrt(Math.max(1 - (P.Rg * P.Rg) / (r * r), 0));
  const vis = smooth(muH - 0.012, muH + 0.012, mu);
  out[0] *= vis; out[1] *= vis; out[2] *= vis;
}

/** CPU mirror of asc_sunTAt: sun transmittance (with planet shadow) at radius r, sun cosine mu, using the Float32 LUT from buildAtmoLUT. */
export function cpuSunTransmittance(P, f, r, mu, out) { lutSampleT(P, f, r, mu, out); return out; }
/** CPU mirror of the ambient row: cosine-weighted sky radiance for an upward surface at altitude h (per unit sun colour). */
export function cpuSkyAmbientUp(P, f, h, mus, out) {
  const xs = clamp((mus - AMB_MU_MIN) / AMB_MU_SPAN, 0, 1) * (LUT_W - 1);
  const x0 = Math.min(Math.floor(xs), LUT_W - 2), t = xs - x0, o0 = (AMB_ROW * LUT_W + x0) * 4, o1 = o0 + 4;
  const fall = Math.exp((-h / P.Hr) * 0.6);
  for (let c = 0; c < 3; c++) out[c] = (f[o0 + c] * (1 - t) + f[o1 + c] * t) * fall;
  return out;
}

function vertTau(P, h, out) {
  const e1 = Math.exp(-h / P.Hr) * P.Hr, e2 = Math.exp(-h / P.Hm) * P.Hm;
  const oz = P.wO * (1 - smooth(P.hO - P.wO, P.hO + P.wO, h));
  for (let c = 0; c < 3; c++) out[c] = P.betaR[c] * e1 + P.betaMext * e2 + P.ozone[c] * oz;
}

function phaseR(mu) { return 0.1875 * (1 + mu * mu); }
function phaseM(mu, g) { const g2 = g * g; return 0.375 * (1 - g2) / (2 + g2) * (1 + mu * mu) / Math.pow(Math.max(1 + g2 - 2 * g * mu, 1e-4), 1.5); }

/** sky radiance (sun irradiance = 1) at ground level looking along d=(dx,dy,dz); sun = (sunx, suny, 0). */
function skyRad(P, f, dx, dy, dz, sunx, suny, out) {
  out[0] = out[1] = out[2] = 0;
  const r0 = P.Rg + 1;
  // ray from (0,r0,0) dir d to the top sphere
  const b = r0 * dy, cc = r0 * r0 - P.Rt * P.Rt;
  const t1 = -b + Math.sqrt(Math.max(b * b - cc, 0));
  const cosS = dx * sunx + dy * suny;
  const pR = phaseR(cosS), pM = phaseM(cosS, P.g);
  const N = 14;
  const T = [1, 1, 1], ts = [0, 0, 0], tup = [0, 0, 0], e = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const s0 = i / N, s1 = (i + 1) / N, u0 = s0 * s0, u1 = s1 * s1;
    const dt = t1 * (u1 - u0), t = t1 * 0.5 * (u0 + u1);
    const px = dx * t, py = r0 + dy * t, pz = dz * t;
    const r = Math.sqrt(px * px + py * py + pz * pz), h = Math.max(r - P.Rg, 0);
    const dR = Math.exp(-h / P.Hr), dM = Math.exp(-h / P.Hm);
    extAt(P, h, e);
    const mus = (px * sunx + py * suny) / r;
    lutSampleT(P, f, r, mus, ts);
    vertTau(P, h, tup);
    const day = smooth(-0.28, 0.12, mus);
    for (let c = 0; c < 3; c++) {
      const sR = P.betaR[c] * dR, sM = P.betaM * dM;
      let S = (sR * pR + sM * pM) * ts[c] + (sR + sM) * P.ms * day * Math.exp(-tup[c]);
      const x = e[c] * dt, ef = Math.exp(-x);
      const integ = (S - S * ef) / Math.max(e[c], 1e-12);
      out[c] += T[c] * integ;
      T[c] *= ef;
    }
  }
  out[0] *= P.tint[0]; out[1] *= P.tint[1]; out[2] *= P.tint[2];
}

function skyAmbientRow(P, f) {
  const NS = 32, nz = 6, naz = 8;
  const col = new Float32Array(NS * 3), tmp = [0, 0, 0];
  for (let s = 0; s < NS; s++) {
    const mus = AMB_MU_MIN + AMB_MU_SPAN * (s / (NS - 1));
    const sunx = Math.sqrt(Math.max(0, 1 - mus * mus)), suny = mus;
    let a0 = 0, a1 = 0, a2 = 0;
    for (let iz = 0; iz < nz; iz++) {
      const u1 = (iz + 0.5) / nz, sinT = Math.sqrt(u1), cosT = Math.sqrt(1 - u1);
      for (let ia = 0; ia < naz; ia++) {
        const phi = ((ia + 0.5) / naz) * Math.PI * 2;
        skyRad(P, f, sinT * Math.cos(phi), cosT, sinT * Math.sin(phi), sunx, suny, tmp);
        a0 += tmp[0]; a1 += tmp[1]; a2 += tmp[2];
      }
    }
    const n = nz * naz;
    col[s * 3] = a0 / n; col[s * 3 + 1] = a1 / n; col[s * 3 + 2] = a2 / n;
  }
  for (let i = 0; i < LUT_W; i++) {
    const x = (i / (LUT_W - 1)) * (NS - 1), x0 = Math.min(Math.floor(x), NS - 2), t = x - x0;
    const o = (AMB_ROW * LUT_W + i) * 4;
    for (let c = 0; c < 3; c++) f[o + c] = col[x0 * 3 + c] * (1 - t) + col[(x0 + 1) * 3 + c] * t;
    f[o + 3] = 1;
  }
}

// float32 -> float16 bits
const _f32 = new Float32Array(1), _u32 = new Uint32Array(_f32.buffer);
export function toHalf(v) {
  _f32[0] = v; const x = _u32[0];
  const s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff;
  if (e <= 0) { if (e < -10) return s; m = (m | 0x800000) >> (1 - e); return s | ((m + 0x1000) >> 13); }
  if (e >= 31) return s | 0x7c00;
  return s | (e << 10) | ((m + 0x1000) >> 13);
}
export function lutToHalf(f) { const h = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) h[i] = toHalf(f[i]); return h; }

// ------------------------------------------------------------------------------------------------------------------------------
// GLSL
export const ATMOS_GLSL = /* glsl */ `
uniform vec4  uAtmoA;       // xyz: planet centre in VIEW space (m), w: ground radius Rg (m)
uniform vec4  uAtmoB;       // x: top radius Rt, y: 1/Hr, z: 1/Hm, w: enabled (1) or disabled (0)
uniform vec3  uAtmoBetaR;   // Rayleigh scattering at ground (1/m)
uniform vec4  uAtmoM;       // x: Mie scattering, y: Mie extinction, z: Mie g, w: ozone centre altitude (m)
uniform vec3  uAtmoOzone;   // ozone absorption (1/m)
uniform vec4  uAtmoC;       // x: 1/ozone half width, y: multi-scatter gain, zw: unused
uniform vec3  uAtmoTint;    // in-scatter tint (1,1,1 = neutral)
uniform vec3  uAtmoSunDir;  // unit vector toward the star, VIEW space
uniform vec3  uAtmoSunCol;  // star light, same convention as uSunColor
uniform sampler2D uAtmoLUT; // sun transmittance LUT (+ sky ambient row)

#define ASC_LUT_W ${LUT_W}.0
#define ASC_LUT_H ${LUT_H}.0
#define ASC_LUT_ROWS ${LUT_ROWS}.0
#define ASC_AMB_ROW ${AMB_ROW}.0
#define ASC_AMB_MU_MIN ${AMB_MU_MIN.toFixed(3)}
#define ASC_AMB_MU_SPAN ${AMB_MU_SPAN.toFixed(3)}

bool asc_atmoEnabled() { return uAtmoB.w > 0.5; }

// (t0, t1) of ray-sphere intersection; t0 > t1 when there is no hit
vec2 asc_raySphere(vec3 ro, vec3 rd, vec3 c, float R) {
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float cc = dot(oc, oc) - R * R;
  float d = b * b - cc;
  if (d < 0.0) return vec2(1.0, -1.0);
  d = sqrt(d);
  return vec2(-b - d, -b + d);
}

// transmittance from radius r, direction cosine mu (vs local up) to the top of the atmosphere (rays that reach the top)
vec3 asc_lutT(float r, float mu) {
  float Rg = uAtmoA.w, Rt = uAtmoB.x;
  r = clamp(r, Rg, Rt);
  float Hh = sqrt(max(Rt * Rt - Rg * Rg, 1.0));
  float rho = sqrt(max(r * r - Rg * Rg, 0.0));
  float disc = r * r * (mu * mu - 1.0) + Rt * Rt;
  float d = max(0.0, -r * mu + sqrt(max(disc, 0.0)));
  float dmin = Rt - r, dmax = rho + Hh;
  float xmu = clamp((d - dmin) / max(dmax - dmin, 1e-3), 0.0, 1.0);
  float xr = clamp(rho / Hh, 0.0, 1.0);
  return textureLod(uAtmoLUT, vec2((xmu * (ASC_LUT_W - 1.0) + 0.5) / ASC_LUT_W, (xr * (ASC_LUT_H - 1.0) + 0.5) / ASC_LUT_ROWS), 0.0).rgb;
}

// sunlight transmittance at radius r with sun cosine mu (planet shadow with a soft penumbra)
vec3 asc_sunTAt(float r, float mu) {
  float Rg = uAtmoA.w;
  float rr = max(r, Rg);
  vec3 T = asc_lutT(rr, mu);
  float muH = -sqrt(max(1.0 - (Rg * Rg) / (rr * rr), 0.0));
  return T * smoothstep(muH - 0.012, muH + 0.012, mu);
}

float asc_phaseR(float mu) { return 0.1875 * (1.0 + mu * mu); }
float asc_phaseM(float mu, float g) {
  float g2 = g * g;
  return 0.375 * (1.0 - g2) / (2.0 + g2) * (1.0 + mu * mu) / pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5);
}

// optical depth of the vertical column above altitude h (plane-parallel; used for the multi-scatter fill)
vec3 asc_vertTau(float h) {
  float w = 1.0 / uAtmoC.x;
  float oz = w * (1.0 - smoothstep(uAtmoM.w - w, uAtmoM.w + w, h));
  return uAtmoBetaR * (exp(-h * uAtmoB.y) / uAtmoB.y) + vec3(uAtmoM.y * exp(-h * uAtmoB.z) / uAtmoB.z) + uAtmoOzone * oz;
}

// optional per-sample sun visibility (cloud gaps -> crepuscular rays). Default: fully lit. A shader that defines ASC_SUN_SHADOW_HOOK before this
// chunk must define float asc_sunShadow(vec3 viewPos) itself (WP-C's sky pass does).
#ifdef ASC_SUN_SHADOW_HOOK
float asc_sunShadow(vec3 viewPos);
#else
float asc_sunShadow(vec3 viewPos) { return 1.0; }
#endif

// one monotonic-altitude segment [a,b] of the ray; quadratic sample spacing, dense at the low-altitude end
void asc_seg(vec3 ro, vec3 rd, float a, float b, bool denseLeft, int n, float pR, float pM, inout vec3 L, inout vec3 T) {
  float len = b - a;
  vec3 c = uAtmoA.xyz;
  float fn = float(n);
  for (int i = 0; i < n; i++) {
    float s0 = float(i) / fn, s1 = float(i + 1) / fn;
    float u0, u1;
    if (denseLeft) { u0 = s0 * s0; u1 = s1 * s1; }
    else { float k0 = 1.0 - s0, k1 = 1.0 - s1; u0 = 1.0 - k0 * k0; u1 = 1.0 - k1 * k1; }
    float dt = len * (u1 - u0);
    float tm = a + len * 0.5 * (u0 + u1);
    vec3 p = ro + rd * tm - c;
    float r = length(p);
    float h = max(r - uAtmoA.w, 0.0);
    float dR = exp(-h * uAtmoB.y);
    float dM = exp(-h * uAtmoB.z);
    float dO = max(0.0, 1.0 - abs(h - uAtmoM.w) * uAtmoC.x);
    vec3 sR = uAtmoBetaR * dR;
    float sM = uAtmoM.x * dM;
    vec3 ext = sR + vec3(uAtmoM.y * dM) + uAtmoOzone * dO;
    float mus = dot(p, uAtmoSunDir) / r;
    float day = smoothstep(-0.28, 0.12, mus);
    vec3 S = (sR + vec3(sM)) * (uAtmoC.y * day) * exp(-(sR * (1.0 / uAtmoB.y) + vec3(uAtmoM.y * dM / uAtmoB.z)));   // multi-scatter fill (cheap vertical column)
    if (mus > -0.2) S += (sR * pR + vec3(sM * pM)) * asc_sunTAt(r, mus) * asc_sunShadow(p + c);                      // single scatter (skipped deep in the planet's shadow)
    S *= uAtmoSunCol;
    vec3 ef = exp(-ext * dt);
    L += T * (S - S * ef) / max(ext, vec3(1e-12));
    T *= ef;
    if (max(T.r, max(T.g, T.b)) < 2e-4) break;
  }
}

// single-scattering radiance in-scattered along ray [t0,t1] (t in metres along unit rd from ro, VIEW space); Tout = transmittance of the segment
vec3 asc_march(vec3 ro, vec3 rd, float t0, float t1, int n, out vec3 Tout) {
  vec3 L = vec3(0.0), T = vec3(1.0);
  if (t1 > t0) {
    float tc = -dot(ro - uAtmoA.xyz, rd);
    float mu = dot(rd, uAtmoSunDir);
    float pR = asc_phaseR(mu), pM = asc_phaseM(mu, uAtmoM.z);
    if (tc > t0 && tc < t1) {
      asc_seg(ro, rd, t0, tc, false, n, pR, pM, L, T);
      asc_seg(ro, rd, tc, t1, true, n, pR, pM, L, T);
    } else {
      asc_seg(ro, rd, t0, t1, tc <= t0, n, pR, pM, L, T);
    }
  }
  Tout = T;
  return L * uAtmoTint;
}

// radiance arriving at ro from direction rd (must point away from the ground), e.g. for water reflections
vec3 asc_skyRadiance(vec3 ro, vec3 rd) {
  if (!asc_atmoEnabled()) return vec3(0.0);
  vec2 ta = asc_raySphere(ro, rd, uAtmoA.xyz, uAtmoB.x);
  if (ta.y <= 0.0) return vec3(0.0);
  vec3 T;
  return asc_march(ro, rd, max(ta.x, 0.0), ta.y, 5, T);
}

// transmittance of the whole atmosphere along a ray from the camera (stars / sun disk / moons should multiply by this)
vec3 asc_viewTransmittance(vec3 rd) {
  if (!asc_atmoEnabled()) return vec3(1.0);
  vec3 c = uAtmoA.xyz;
  vec2 ta = asc_raySphere(vec3(0.0), rd, c, uAtmoB.x);
  if (ta.y <= 0.0) return vec3(1.0);
  vec2 tg = asc_raySphere(vec3(0.0), rd, c, uAtmoA.w);
  if (tg.y > 0.0 && tg.x > 0.0) return vec3(1.0);
  float t0 = max(ta.x, 0.0);
  vec3 p = rd * t0 - c;
  float r = length(p);
  return asc_lutT(r, dot(p, rd) / r);
}

vec3 asc_aerial(vec3 color, vec3 viewPos) {
  if (uAtmoB.w < 0.5) return color;
  float dist = length(viewPos);
  if (dist < 1e-3) return color;
  vec3 rd = viewPos / dist;
  vec2 ta = asc_raySphere(vec3(0.0), rd, uAtmoA.xyz, uAtmoB.x);
  if (ta.y <= 0.0) return color;
  float t0 = max(ta.x, 0.0), t1 = min(ta.y, dist);
  if (t1 <= t0) return color;
  vec3 T;
  vec3 L = asc_march(vec3(0.0), rd, t0, t1, 5, T);
  // from orbit the long nadir chord is physically milky and washes land colours (WP-B request): fade the haze strength in above ~3 scale heights
  float s = 1.0 - uAtmoC.z * smoothstep(0.0, 3.0, (length(uAtmoA.xyz) - uAtmoA.w) * uAtmoB.y);     // uAtmoC.z = orbit haze reduction (0 = physical)
  return color * mix(vec3(1.0), T, s) + L * s;
}

vec3 asc_sunTransmittance(vec3 viewPos) {
  if (uAtmoB.w < 0.5) return vec3(1.0);
  vec3 pc = viewPos - uAtmoA.xyz;
  float r = length(pc);
  return asc_sunTAt(r, dot(pc, uAtmoSunDir) / r);
}

vec3 asc_skyAmbient(vec3 viewPos, vec3 normalView) {
  if (uAtmoB.w < 0.5) return vec3(0.004, 0.005, 0.008);
  vec3 pc = viewPos - uAtmoA.xyz;
  float r = length(pc);
  vec3 up = pc / r;
  float mus = dot(up, uAtmoSunDir);
  float h = max(r - uAtmoA.w, 0.0);
  float xs = clamp((mus - ASC_AMB_MU_MIN) / ASC_AMB_MU_SPAN, 0.0, 1.0);
  vec3 aUp = textureLod(uAtmoLUT, vec2((xs * (ASC_LUT_W - 1.0) + 0.5) / ASC_LUT_W, (ASC_AMB_ROW + 0.5) / ASC_LUT_ROWS), 0.0).rgb * uAtmoSunCol;
  aUp *= exp(-h * uAtmoB.y * 0.6);
  vec3 Ts = asc_sunTAt(r, mus);
  vec3 aDown = 0.22 * (uAtmoSunCol * Ts * max(mus, 0.0) + aUp);
  float k = dot(normalView, up) * 0.5 + 0.5;
  vec3 amb = mix(aDown, aUp, k);
  // golden-hour colour separation: surfaces facing the sun catch the warm horizon glow, the anti-solar side stays cool
  float low = smoothstep(0.30, 0.02, mus) * smoothstep(-0.12, 0.0, mus) * exp(-h * uAtmoB.y * 0.6);
  vec3 sunH = uAtmoSunDir - up * mus;
  float sl = length(sunH);
  float side = sl > 1e-3 ? dot(normalView, sunH / sl) * 0.5 + 0.5 : 0.5;
  amb += uAtmoSunCol * Ts * (0.075 * low * (0.25 + 0.75 * side * side));
  amb *= mix(vec3(1.0), vec3(0.90, 0.96, 1.10), low * (1.0 - side));
  return amb + vec3(0.0015, 0.002, 0.004);
}
`;
