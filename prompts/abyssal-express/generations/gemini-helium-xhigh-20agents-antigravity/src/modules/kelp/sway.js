// Shared GLSL vertex-displacement math for Giant Kelp columns, companion vines,
// serrated translucent fronds, and glossy gas bladders (pneumatocysts).
// Guarantees EVERY frond and bladder stays 100% locked to its parent swaying stipe!

export const KELP_MOTION_GLSL = /* glsl */ `
  // Exact shared spine evaluation for kelp column at normalized height h in [0, 1].
  // basePos: root world position
  // height: column length in meters
  // arch: xy = world XZ bend direction (normalized * archStrength meters), z = twist/phase seed, w = swayAmpScale
  // h: normalized height [0, 1]
  // t: elapsed film time in seconds
  vec3 kelpSpineOffset(vec3 basePos, float height, vec4 arch, float h, float t) {
    // Graceful Gothic-cathedral arch inward (stiff near holdfast, dramatic curve aloft)
    // Stays near zero below h = 0.25 so trunks stay wide clear of the whale corridor & tunnel!
    float archCurve = smoothstep(0.18, 1.0, h);
    archCurve = archCurve * archCurve * (1.28 - 0.28 * archCurve);
    vec2 staticArch = arch.xy * archCurve;

    // Multi-octave sinusoidal ocean-current sway (anchored strictly at h = 0)
    float swayWeight = pow(clamp(h, 0.0, 1.0), 1.38);
    float phase = arch.z;
    // Broad coherent deep-ocean swell moving slowly across the cathedral
    float swellField = basePos.z * 0.011 + basePos.x * 0.008;
    float wave1 = sin(t * 0.72 + swellField + h * 3.15 + phase);
    float wave2 = sin(t * 1.18 - swellField * 0.7 + h * 5.60 + phase * 1.73);
    float wave3 = cos(t * 0.48 + swellField * 1.25 + h * 2.10 + phase * 0.61);

    float swayAmp = (2.1 + height * 0.036) * arch.w * swayWeight;
    float dx = (wave1 * 0.62 + wave2 * 0.26 + wave3 * 0.12) * swayAmp;
    float dz = (cos(t * 0.64 + swellField + h * 2.85 + phase * 1.12) * 0.56 + wave2 * 0.30) * swayAmp * 0.72;

    // Slight gentle vertical bob/droop from horizontal stretch (arc-length conservation feel)
    float horizSq = dx * dx + dz * dz;
    float dy = -horizSq / max(24.0, height * 2.4);

    // Subtle sinusoidal S-bend near canopy crown
    float crownS = sin(h * 6.28318 + phase) * smoothstep(0.2, 0.9, h) * 1.15;
    vec2 archNorm = length(arch.xy) > 0.001 ? normalize(arch.xy) : vec2(1.0, 0.0);
    vec2 archPerp = vec2(-archNorm.y, archNorm.x);

    return vec3(
      staticArch.x + dx + archPerp.x * crownS,
      h * height + dy,
      staticArch.y + dz + archPerp.y * crownS
    );
  }

  vec3 kelpSpineTangent(vec3 basePos, float height, vec4 arch, float h, float t) {
    float dh = 0.012;
    float h0 = max(0.0, h - dh);
    float h1 = min(1.0, h + dh);
    vec3 p0 = kelpSpineOffset(basePos, height, arch, h0, t);
    vec3 p1 = kelpSpineOffset(basePos, height, arch, h1, t);
    return normalize(p1 - p0);
  }

  // Animated emerald-gold sunlight caustic pattern for seafloor & kelp shading
  float kelpCaustic(vec2 p, float t) {
    vec2 p1 = p * 0.095 + vec2(t * 0.22, -t * 0.14);
    vec2 p2 = p * 0.135 - vec2(t * 0.18, t * 0.25);
    float a = sin(p1.x + sin(p1.y * 1.3 + t * 0.55));
    float b = sin(p2.y + cos(p2.x * 1.2 - t * 0.48));
    float c = abs(a + b) * 0.5;
    return pow(clamp(1.0 - c, 0.0, 1.0), 4.0);
  }

  // Shared exponential underwater fog matching Zone 2 emerald-cathedral depth cues
  vec3 applyKelpFog(vec3 color, vec3 worldPos, vec3 camPos, vec3 fogColor, float fogDensity) {
    float dist = length(worldPos - camPos);
    float f = 1.0 - exp(-fogDensity * fogDensity * dist * dist);
    // Slight sunlit emerald-gold upper water scatter when looking upward toward surface
    vec3 viewDir = normalize(worldPos - camPos);
    float upGlow = smoothstep(-0.15, 0.72, viewDir.y);
    float shallowLift = smoothstep(-210.0, -35.0, worldPos.y);
    vec3 scatterCol = mix(fogColor, vec3(0.07, 0.34, 0.30), upGlow * 0.55 + shallowLift * 0.22);
    return mix(color, scatterCol, clamp(f, 0.0, 0.96));
  }
`;

/**
 * JS twin of `kelpSpineOffset` (with t = 0) used strictly during build-time
 * spatial clearance verification so NO kelp column or canopy arch ever gets
 * closer than 14 m to the glass tunnel!
 */
export function evalKelpSpineJS(basePos, height, archX, archZ, phase, swayScale, h) {
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ss = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  let archCurve = ss(0.18, 1.0, h);
  archCurve = archCurve * archCurve * (1.28 - 0.28 * archCurve);
  const crownS = Math.sin(h * 6.28318 + phase) * ss(0.2, 0.9, h) * 1.15;
  const alen = Math.hypot(archX, archZ);
  const anx = alen > 0.001 ? archX / alen : 1.0;
  const anz = alen > 0.001 ? archZ / alen : 0.0;
  const apx = -anz;
  const apz = anx;

  // Include conservative max sway envelope check outside this call
  return {
    x: basePos.x + archX * archCurve + apx * crownS,
    y: basePos.y + h * height,
    z: basePos.z + archZ * archCurve + apz * crownS
  };
}
