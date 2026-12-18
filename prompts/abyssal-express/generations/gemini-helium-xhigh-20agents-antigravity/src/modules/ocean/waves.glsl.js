// Shared GLSL chunks for ocean waves, procedural noise, caustics, sky radiance,
// and breach wave displacement. Deterministic pure functions of (worldXZ, t).

export const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm4(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.03 + vec2(17.3, 9.7);
    a *= 0.5;
  }
  return v;
}

float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.07 + vec2(11.1, 5.3);
    a *= 0.48;
  }
  return v;
}

// Fast dual-layer smooth caustic interference (alias-safe, silky at all distances)
float oceanCaustics(vec2 p, float t, float detailFade) {
  if (detailFade <= 0.005) return 0.0;
  vec2 p1 = p * 0.085 + vec2(t * 0.16, -t * 0.11);
  vec2 p2 = mat2(0.76, -0.65, 0.65, 0.76) * (p * 0.112) + vec2(-t * 0.13, t * 0.17);
  float w1 = sin(p1.x * 2.1 + cos(p1.y * 1.9 + t * 0.85)) * 0.28;
  float w2 = cos(p2.y * 2.4 - sin(p2.x * 2.1 - t * 0.75)) * 0.28;
  float c1 = vnoise(p1 * 2.8 + w1);
  float c2 = vnoise(p2 * 3.1 + w2);
  float ridge = 1.0 - abs(c1 - c2) * 2.15;
  float net1 = pow(clamp(ridge, 1e-4, 1.0), 3.6);
  // Secondary finer mesh fades sooner to eliminate distant stippling
  float fineFade = smoothstep(0.35, 0.95, detailFade);
  float c3 = vnoise(p1 * 5.6 - w2 * 1.2);
  float c4 = vnoise(p2 * 6.0 + w1 * 1.1);
  float net2 = pow(clamp(1.0 - abs(c3 - c4) * 2.2, 1e-4, 1.0), 4.0) * fineFade;
  return clamp((net1 * 0.95 + net2 * 0.55) * detailFade, 0.0, 1.25);
}
`;

export const WAVES_GLSL = /* glsl */ `
vec2 toBreachLocal(vec2 xz, vec2 breachXZ, vec2 breachFwd, vec2 breachRight) {
  vec2 rel = xz - breachXZ;
  return vec2(dot(rel, breachRight), dot(rel, breachFwd));
}

float breachEllipseNorm(vec2 localUV, vec2 ellipseRadii) {
  vec2 q = localUV / ellipseRadii;
  return length(q);
}

// Shared per-wave height + slope evaluator with Nyquist distance fade per octave.
// Vertex shader uses broad swells; fragment shader adds crisp mid/fine ripples per-pixel
// so the ocean stays razor-sharp with ZERO stretched grid artifacts out to the horizon!
void evalOceanSurface(
  vec2 xz,
  float t,
  float camDist,
  vec2 breachXZ,
  vec2 breachFwd,
  vec2 breachRight,
  vec2 breachRadii,
  float breachTime,
  out vec3 disp,
  out vec3 normal,
  out float jacobianFoam,
  out float breachRingFoam,
  out float vortexMask
) {
  vec3 P = vec3(0.0);
  vec3 dX = vec3(1.0, 0.0, 0.0);
  vec3 dZ = vec3(0.0, 0.0, 1.0);

  // 8 directional Gerstner swells (dirX, dirZ, amplitude, wavelength)
  vec4 wA[8];
  wA[0] = vec4( 0.34, -0.94, 1.95, 165.0);
  wA[1] = vec4(-0.56, -0.83, 1.32, 102.0);
  wA[2] = vec4( 0.82, -0.57, 0.85,  64.0);
  wA[3] = vec4(-0.88, -0.47, 0.54,  41.0);
  wA[4] = vec4( 0.12,  0.99, 0.32,  26.0);
  wA[5] = vec4(-0.36,  0.93, 0.21,  17.0);
  wA[6] = vec4( 0.94,  0.34, 0.13,  11.0);
  wA[7] = vec4(-0.69,  0.72, 0.08,   7.0);

  // Per-octave vertex Nyquist fade: keeps coarse distant triangles silky smooth!
  float wFade0 = 1.0 - smoothstep(1400.0, 3600.0, camDist);
  float wFade1 = 1.0 - smoothstep( 900.0, 2600.0, camDist);
  float wFade2 = 1.0 - smoothstep( 600.0, 1800.0, camDist);
  float wFade3 = 1.0 - smoothstep( 420.0, 1250.0, camDist);
  float wFade4 = 1.0 - smoothstep( 280.0,  820.0, camDist);
  float wFade5 = 1.0 - smoothstep( 180.0,  540.0, camDist);
  float wFade6 = 1.0 - smoothstep( 120.0,  340.0, camDist);
  float wFade7 = 1.0 - smoothstep(  80.0,  220.0, camDist);

  float fades[8];
  fades[0] = wFade0; fades[1] = wFade1; fades[2] = wFade2; fades[3] = wFade3;
  fades[4] = wFade4; fades[5] = wFade5; fades[6] = wFade6; fades[7] = wFade7;

  for (int i = 0; i < 8; i++) {
    float wf = fades[i];
    if (wf <= 0.002) continue;
    vec2 D = normalize(wA[i].xy);
    float A = wA[i].z * wf;
    float L = wA[i].w;
    float k = 6.2831853 / L;
    float c = sqrt(9.81 / k);
    float steep = min(A * k, 0.48) * (0.28 + 0.025 * float(i));
    float Qa = steep / max(k, 1e-4);

    float phase = k * dot(D, xz) - c * (1.0 + 0.03 * float(i)) * t + float(i) * 1.913;
    float sp = sin(phase);
    float cp = cos(phase);

    P.x += D.x * Qa * cp;
    P.z += D.y * Qa * cp;
    P.y += A * sp;

    float kQaSp = k * Qa * sp;
    float kACp = k * A * cp;
    dX.x -= D.x * D.x * kQaSp;
    dX.y += D.x * kACp;
    dX.z -= D.x * D.y * kQaSp;

    dZ.x -= D.y * D.x * kQaSp;
    dZ.y += D.y * kACp;
    dZ.z -= D.y * D.y * kQaSp;
  }

  float J = dX.x * dZ.z - dX.z * dZ.x;
  jacobianFoam = clamp((0.84 - J) * 2.1 + max(0.0, P.y - 1.75) * 0.20, 0.0, 1.0);

  // --- Breach Hydrodynamic Disturbance (bulge + cavity + tight shockwave rings) ---
  vec2 localUV = toBreachLocal(xz, breachXZ, breachFwd, breachRight);
  float eR = breachEllipseNorm(localUV, breachRadii);
  float metricDist = max(0.0, (eR - 1.0) * 18.0);
  float ang = atan(localUV.x, localUV.y);

  vortexMask = smoothstep(5.5, 0.95, eR) * smoothstep(32.5, 35.8, t) * (1.0 - smoothstep(42.0, 45.0, t));

  float domeAmp = smoothstep(35.6, 37.35, t) * (1.0 - smoothstep(38.1, 40.8, t));
  float ringEnv = smoothstep(36.3, 37.1, t) * (1.0 - smoothstep(41.8, 44.5, t));
  float preTrough = smoothstep(33.2, 35.4, t) * (1.0 - smoothstep(36.0, 36.8, t));
  float trainOn = smoothstep(36.4, 37.2, t);
  float rFront1 = max(0.0, (t - 36.55) * 27.0);
  float rFront2 = max(0.0, (t - 37.25) * 33.0);

  float domePulse = 1.0 + 0.26 * sin(ang * 7.0 + t * 5.0) + 0.14 * cos(ang * 13.0 - t * 6.5);
  float d1 = (metricDist - rFront1) / 8.0;
  float d2 = (metricDist - rFront2) / 10.5;
  float ring1 = exp(-(d1 * d1)) * exp(-metricDist * 0.011);
  float ring2 = exp(-(d2 * d2)) * exp(-metricDist * 0.0095);
  float waveTrain = sin(metricDist * 0.50 - t * 7.2 + sin(ang * 5.0) * 0.55) *
                    exp(-metricDist * 0.022) *
                    smoothstep(rFront1 + 7.0, max(0.0, rFront1 - 6.0), metricDist) *
                    trainOn;

  float breachY = exp(-max(0.0, eR - 0.85) * 1.25) * domeAmp * (6.2 * domePulse)
                + (ring1 * 3.4 + ring2 * 2.4 + waveTrain * 0.9) * ringEnv
                - exp(-max(0.0, eR - 0.9) * 1.5) * preTrough * 2.2;

  float eps = 0.8;
  vec2 localX = toBreachLocal(xz + vec2(eps, 0.0), breachXZ, breachFwd, breachRight);
  vec2 localZ = toBreachLocal(xz + vec2(0.0, eps), breachXZ, breachFwd, breachRight);
  float eRX = breachEllipseNorm(localX, breachRadii);
  float eRZ = breachEllipseNorm(localZ, breachRadii);
  float mDX = max(0.0, (eRX - 1.0) * 18.0);
  float mDZ = max(0.0, (eRZ - 1.0) * 18.0);

  float dx1 = (mDX - rFront1) / 8.0;
  float dx2 = (mDX - rFront2) / 10.5;
  float bYX = exp(-max(0.0, eRX - 0.85) * 1.25) * domeAmp * (6.2 * domePulse)
            + (exp(-(dx1 * dx1)) * exp(-mDX * 0.011) * 3.4
            +  exp(-(dx2 * dx2)) * exp(-mDX * 0.0095) * 2.4
            +  sin(mDX * 0.50 - t * 7.2 + sin(ang * 5.0) * 0.55) * exp(-mDX * 0.022) * smoothstep(rFront1 + 7.0, max(0.0, rFront1 - 6.0), mDX) * trainOn * 0.9) * ringEnv
            - exp(-max(0.0, eRX - 0.9) * 1.5) * preTrough * 2.2;

  float dz1 = (mDZ - rFront1) / 8.0;
  float dz2 = (mDZ - rFront2) / 10.5;
  float bYZ = exp(-max(0.0, eRZ - 0.85) * 1.25) * domeAmp * (6.2 * domePulse)
            + (exp(-(dz1 * dz1)) * exp(-mDZ * 0.011) * 3.4
            +  exp(-(dz2 * dz2)) * exp(-mDZ * 0.0095) * 2.4
            +  sin(mDZ * 0.50 - t * 7.2 + sin(ang * 5.0) * 0.55) * exp(-mDZ * 0.022) * smoothstep(rFront1 + 7.0, max(0.0, rFront1 - 6.0), mDZ) * trainOn * 0.9) * ringEnv
            - exp(-max(0.0, eRZ - 0.9) * 1.5) * preTrough * 2.2;

  float portalEdgeFade = smoothstep(0.95, 1.85, eR);
  P *= mix(0.32, 1.0, portalEdgeFade);
  P.y += breachY;

  float dtB = t - breachTime;
  float slopeActive = smoothstep(-4.6, -3.2, dtB);
  dX.y = dX.y * mix(0.32, 1.0, portalEdgeFade) + ((bYX - breachY) / eps) * slopeActive;
  dZ.y = dZ.y * mix(0.32, 1.0, portalEdgeFade) + ((bYZ - breachY) / eps) * slopeActive;

  // Tightly concentrated whitewater caldera right at breach portal + crisp thin shockwave crests
  float caldera = exp(-max(0.0, eR - 1.0) * 0.82) * smoothstep(34.8, 37.0, t) * (1.0 - smoothstep(42.2, 44.8, t));
  float trailingWake = exp(-max(0.0, eR - 1.0) * 0.65) * smoothstep(37.5, 39.0, t) * 0.52;
  breachRingFoam = clamp(
    caldera * 1.25 +
    (ring1 * 0.92 + ring2 * 0.68) * ringEnv +
    trailingWake +
    max(0.0, waveTrain) * ringEnv * 0.35,
    0.0, 1.35
  );

  normal = normalize(cross(dZ, dX));
  if (normal.y < 0.0) normal = -normal;
  disp = P;
}

// Per-pixel analytic mid-swell + capillary wave slope perturbation so even distant quads
// show silky, organic, completely alias-free ocean waves and diamond sunset glints!
vec3 evalPixelWaveNormal(vec2 xz, float t, float camDist) {
  float midFade = 1.0 - smoothstep(550.0, 3200.0, camDist);
  float fineFade = 1.0 - smoothstep(140.0, 1600.0, camDist);
  float microFade = 1.0 - smoothstep(60.0, 580.0, camDist);

  vec2 grad = vec2(0.0);

  // 4 mid-scale directional analytic waves evaluated strictly per-pixel (ZERO grid aliasing!)
  if (midFade > 0.004) {
    vec4 pw[4];
    pw[0] = vec4( 0.24, -0.97, 0.24, 38.0);
    pw[1] = vec4(-0.62, -0.78, 0.16, 25.0);
    pw[2] = vec4( 0.87, -0.49, 0.11, 16.5);
    pw[3] = vec4(-0.31,  0.95, 0.075, 11.2);
    for (int i = 0; i < 4; i++) {
      vec2 D = normalize(pw[i].xy);
      float k = 6.2831853 / pw[i].w;
      float c = sqrt(9.81 / k);
      float ph = k * dot(D, xz) - c * t + float(i) * 2.41;
      grad += D * (pw[i].z * k * cos(ph) * midFade * 1.15);
    }
  }

  // Dual rotating FBM capillary layers for crisp wet photoreal surface breakup
  if (fineFade > 0.004) {
    vec2 uv1 = xz * 0.075 + vec2(t * 0.22, -t * 0.15);
    float eps1 = 0.12;
    float h0 = fbm3(uv1);
    float hx = fbm3(uv1 + vec2(eps1, 0.0));
    float hz = fbm3(uv1 + vec2(0.0, eps1));
    grad += vec2((hx - h0), (hz - h0)) / eps1 * (0.28 * fineFade);
  }
  if (microFade > 0.004) {
    vec2 uv2 = mat2(0.80, -0.60, 0.60, 0.80) * (xz * 0.24) + vec2(-t * 0.34, t * 0.26);
    float eps2 = 0.10;
    float h0 = vnoise(uv2);
    float hx = vnoise(uv2 + vec2(eps2, 0.0));
    float hz = vnoise(uv2 + vec2(0.0, eps2));
    grad += vec2((hx - h0), (hz - h0)) / eps2 * (0.14 * microFade);
  }

  return normalize(vec3(-grad.x, 1.0, -grad.y));
}
`;

export const SKY_GLSL = /* glsl */ `
// Shared procedural sky gradient used consistently for top Fresnel reflection
// and underwater Snell's window refraction. sunsetMix: 0 = tropical coral noon, 1 = golden sunset.
vec3 evalOceanSky(vec3 dir, vec3 sunDir, float sunsetMix, float t) {
  vec3 d = normalize(dir);
  float elev = clamp(d.y, 0.0, 1.0);
  float sunDot = clamp(dot(d, normalize(sunDir)), 0.0, 1.0);

  // Tropical sunlit day sky (Zone 1 underwater Snell's window)
  vec3 dayZenith  = vec3(0.04, 0.50, 0.88);
  vec3 dayMid     = vec3(0.22, 0.82, 0.96);
  vec3 dayHorizon = vec3(0.72, 0.95, 1.00);
  vec3 daySky = mix(dayHorizon, dayMid, smoothstep(0.0, 0.28, elev));
  daySky = mix(daySky, dayZenith, smoothstep(0.22, 0.85, elev));
  daySky += vec3(1.0, 0.97, 0.85) * pow(max(sunDot, 1e-4), 16.0) * 0.72;
  daySky += vec3(1.6, 1.55, 1.25) * pow(max(sunDot, 1e-4), 160.0) * 1.15;

  // Golden sunset harbor sky (rich sapphire zenith -> dusty violet -> warm coral -> amber gold horizon)
  vec3 sunZenith  = vec3(0.03, 0.075, 0.24);
  vec3 sunMid     = vec3(0.18, 0.14, 0.34);
  vec3 sunCoral   = vec3(0.78, 0.32, 0.20);
  vec3 sunHorizon = vec3(1.08, 0.54, 0.22);
  vec3 sunSky = mix(sunHorizon, sunCoral, smoothstep(0.0, 0.18, elev));
  sunSky = mix(sunSky, sunMid, smoothstep(0.15, 0.44, elev));
  sunSky = mix(sunSky, sunZenith, smoothstep(0.38, 0.88, elev));

  float horizonBand = exp(-elev * 7.5);
  sunSky += vec3(1.15, 0.48, 0.14) * pow(max(sunDot, 1e-4), 6.0) * (0.35 + 0.55 * horizonBand);
  sunSky += vec3(1.8, 0.95, 0.36) * pow(max(sunDot, 1e-4), 42.0) * 0.75;
  sunSky += vec3(3.2, 2.2, 1.2) * smoothstep(0.9985, 0.9997, sunDot);

  if (elev > 0.03) {
    vec2 cloudUV = d.xz / (elev + 0.20) * 1.15 + vec2(t * 0.008, -t * 0.004);
    float cl = fbm3(cloudUV);
    float clMask = smoothstep(0.49, 0.78, cl) * smoothstep(0.03, 0.18, elev) * (1.0 - smoothstep(0.62, 0.96, elev));
    vec3 dayCloud = vec3(0.98, 0.99, 1.00);
    vec3 sunCloud = mix(vec3(0.32, 0.18, 0.32), vec3(1.25, 0.65, 0.30), pow(max(sunDot, 1e-4), 1.8) * 0.82 + 0.18);
    daySky = mix(daySky, dayCloud, clMask * 0.40);
    sunSky = mix(sunSky, sunCloud, clMask * 0.52);
  }

  return mix(daySky, sunSky, sunsetMix);
}
`;
