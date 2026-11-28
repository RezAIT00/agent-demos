// Cloud density + cloud-shadow GLSL shared by CloudLayer, Ocean and the dev stub planet (and available to terrain shaders that
// want cloud shadows: prepend ATMOS_GLSL + CLOUD_GLSL, spread engine.shared, multiply the direct sun term by asc_cloudShadow(viewPos)).
// Requires ATMOS_GLSL to be included first (uses asc_raySphere / uAtmoSunDir). Owner: WP-C.
export const CLOUD_DENS_GLSL = /* glsl */ `
uniform highp sampler3D uCloudNoise;
uniform vec4 uCloudA;    // xyz centre (view), w inner radius
uniform vec4 uCloudB;    // x outer radius, y coverage (<=0: no cloud layer), z extinction scale (1/m), w warp amplitude (m)
uniform mat3 uCloudM;    // view -> cloud space (planet local + drift)
uniform vec3 uCloudCol;
uniform vec4 uCloudF;    // 1/L0 (weather), 1/L1 (shape), 1/L2 (detail), 1/L3 (fine)
uniform vec4 uCloudWind; // xyz noise offset (m), w ground radius

float cl_remap(float v, float lo, float hi, float nlo, float nhi) { return nlo + (v - lo) * (nhi - nlo) / (hi - lo); }
float cl_hg(float mu, float g) { float g2 = g * g; return 0.25 * (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * mu, 1e-3), 1.5); }

// density 0..1 at cloud-space position pcl (m from planet centre); hf = height fraction in the shell
float asc_cloudDens(vec3 pcl, float hf, float fineW, float detW) {
  float prof = smoothstep(0.0, 0.16, hf) * (1.0 - smoothstep(0.45, 1.0, hf));
  if (prof < 0.002) return 0.0;
  float rr = length(pcl);
  vec3 p = pcl + uCloudWind.xyz;
  vec3 w0 = textureLod(uCloudNoise, p * uCloudF.x, 0.0).gba - 0.5;
  vec3 q = p + w0 * uCloudB.w;
  // detail octave first: it also warps the base-shape lookup and perturbs the base value, so the iso-contours of the (coarse, trilinear)
  // base noise never show up as straight-edged polygons when the shell is seen from close range (flying under / through the clouds)
  float hfFbm = 0.5, hfMod = 0.5;
  if (detW > 0.01) {
    vec4 n2 = textureLod(uCloudNoise, q * uCloudF.z, 0.0);
    hfFbm = dot(n2.gba, vec3(0.625, 0.25, 0.125));
    hfMod = mix(hfFbm, 1.0 - hfFbm, clamp(hf * 8.0, 0.0, 1.0));
    q += (n2.gba - 0.5) * (0.10 / uCloudF.z) * fineW;        // only when the coarse texels are magnified (close views); off from orbit
  }
  vec4 n1 = textureLod(uCloudNoise, q * uCloudF.y, 0.0);
  float lf = dot(n1.gba, vec3(0.625, 0.25, 0.125));
  float base = cl_remap(n1.r, lf - 1.0, 1.0, 0.0, 1.0) + (hfFbm - 0.5) * 0.42 * fineW;
  float lat = asin(clamp(pcl.y / rr, -1.0, 1.0));
  float band = 0.5 + 0.5 * cos(lat * 6.0);
  float cov = clamp(uCloudB.y + (band - 0.5) * 0.45 + w0.r * 0.9, 0.0, 1.0);
  float thr = mix(1.06, 0.40, cov);
  float d = clamp((base * prof - thr) / max(1.0 - thr, 0.08), 0.0, 1.0);
  if (d <= 0.0) return 0.0;
  if (detW > 0.01) d = clamp(cl_remap(d, hfMod * 0.45 * detW, 1.0, 0.0, 1.0), 0.0, 1.0);
  if (fineW > 0.01 && d > 0.0) {
    vec4 n3 = textureLod(uCloudNoise, q * uCloudF.w, 0.0);
    float f3 = dot(n3.gba, vec3(0.625, 0.25, 0.125));
    d = clamp(cl_remap(d, f3 * 0.35 * fineW, 1.0, 0.0, 1.0), 0.0, 1.0);
  }
  return d;
}

`;

// shadow function (needs ATMOS_GLSL: asc_raySphere / uAtmoSunDir) - separate so a shader can define a sun-shadow hook between ATMOS_GLSL and this
export const CLOUD_SHADOW_GLSL = /* glsl */ `
// fraction of sunlight (0..1) that survives the cloud shell above a point UNDER (or at) the cloud base; 1 elsewhere
float asc_cloudShadow(vec3 viewPos) {
  if (uCloudB.y <= 0.0) return 1.0;
  vec3 c = uCloudA.xyz;
  vec3 pc = viewPos - c;
  if (dot(pc, pc) > uCloudA.w * uCloudA.w) return 1.0;
  vec3 s = uAtmoSunDir;
  vec2 to = asc_raySphere(viewPos, s, c, uCloudB.x);
  vec2 ti = asc_raySphere(viewPos, s, c, uCloudA.w);
  if (to.y <= 0.0 || ti.y <= 0.0) return 1.0;
  float t0 = ti.y, t1 = to.y;
  float dt = (t1 - t0) * 0.25;
  float tau = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 p = viewPos + s * (t0 + (float(i) + 0.5) * dt) - c;
    float r = length(p);
    float hf = clamp((r - uCloudA.w) / (uCloudB.x - uCloudA.w), 0.0, 1.0);
    tau += asc_cloudDens(uCloudM * p, hf, 0.0, 0.6) * uCloudB.z * dt;
  }
  return exp(-tau * 0.8);
}
`;

export const CLOUD_GLSL = CLOUD_DENS_GLSL + CLOUD_SHADOW_GLSL;
