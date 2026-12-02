// ---------------------------------------------------------------------------------------------
// LENS 1: PHOTOREAL. 256 px procedural PBR with parallax occlusion, rounded block edges,
// cascaded soft shadows, physically based sky with raymarched clouds, GTAO, god rays,
// screen-space reflection/refraction water with caustics, 3-D grass, wet and snowy surfaces,
// auto-exposure, bloom, TAA and filmic tone mapping.
// ---------------------------------------------------------------------------------------------
let NOISE3D = null;
function noise3DTexture() {
  if (NOISE3D) return NOISE3D;
  const n = 64, data = new Uint8Array(n * n * n * 2);
  // two tileable fields: billowy value-fbm (R) and cellular detail (G)
  const lattice = (seed, p) => { const r = PH.rng(seed), a = new Float32Array(p * p * p); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const octs = [[4, 0.5], [8, 0.27], [16, 0.15], [32, 0.08]].map(([p, w], i) => ({ p, w, a: lattice(900 + i, p) }));
  const cellP = 6, cr = PH.rng(77), cells = new Float32Array(cellP * cellP * cellP * 3);
  for (let i = 0; i < cells.length; i++) cells[i] = cr();
  const sm = (t) => t * t * (3 - 2 * t);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (const o of octs) {
      const fx = x / n * o.p, fy = y / n * o.p, fz = z / n * o.p, ix = fx | 0, iy = fy | 0, iz = fz | 0, tx = sm(fx - ix), ty = sm(fy - iy), tz = sm(fz - iz);
      const jx = (ix + 1) % o.p, jy = (iy + 1) % o.p, jz = (iz + 1) % o.p, P = o.p, A = o.a;
      const l = (a, b, t) => a + (b - a) * t;
      v += o.w * l(l(l(A[ix + P * (iy + P * iz)], A[jx + P * (iy + P * iz)], tx), l(A[ix + P * (jy + P * iz)], A[jx + P * (jy + P * iz)], tx), ty), l(l(A[ix + P * (iy + P * jz)], A[jx + P * (iy + P * jz)], tx), l(A[ix + P * (jy + P * jz)], A[jx + P * (jy + P * jz)], tx), ty), tz);
    }
    const cx = x / n * cellP, cy = y / n * cellP, cz = z / n * cellP;
    let best = 9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = Math.floor(cx) + i, gy = Math.floor(cy) + j, gz = Math.floor(cz) + k;
      const w = (a) => ((a % cellP) + cellP) % cellP;
      const id = (w(gx) + cellP * (w(gy) + cellP * w(gz))) * 3;
      const dx = gx + cells[id] - cx, dy = gy + cells[id + 1] - cy, dz = gz + cells[id + 2] - cz;
      const d = dx * dx + dy * dy + dz * dz; if (d < best) best = d;
    }
    const o = (x + n * (y + n * z)) * 2;
    data[o] = Math.max(0, Math.min(255, v * 255)); data[o + 1] = Math.max(0, Math.min(255, (1 - Math.sqrt(best)) * 255));
  }
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  NOISE3D = t;
  return t;
}

const GLSL_PR_COMMON = `
const float SUN_I = 5.8;
vec3 toLin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
vec3 sunRadiance(){ return toLin(uSunColor) * SUN_I; }
// cheap analytic sky used for ambient, reflections and fog
vec3 skyCheap(vec3 d){
  float h = sat(d.y);
  vec3 c = mix(toLin(uSkyHorizon), toLin(uSkyTop), pow(h, 0.55)) * 1.05;
  float s = sat(dot(d, uSunDir));
  c += toLin(uSunColor) * (pow(s, 6.0) * 0.22 + pow(s, 64.0) * 0.5) * uSunVis;
  if (d.y < 0.0) c = mix(c, toLin(uFogColor) * 0.55, sat(-d.y * 3.0));
  return c;
}
vec3 fogRadiance(vec3 v){ // v: direction from camera to the point
  if (uUnderwater > 0.5) return toLin(uFogColor);
  vec3 d = normalize(vec3(v.x, max(v.y, 0.0) * 0.3 + 0.015, v.z));
  return skyCheap(d);
}
vec3 aerial(vec3 col, vec3 wp){
  vec3 dv = wp - uCamPos; float dist = length(dv); vec3 dir = dv / max(dist, 0.001);
  if (uUnderwater > 0.5) {
    vec3 ab = exp(-dist * (uUnderwater > 1.5 ? vec3(0.4) : vec3(0.16, 0.052, 0.036)));
    return col * ab + toLin(uFogColor) * (1.0 - ab);
  }
  float flat2 = length(dv.xz);
  float hz = 0.00105 + uRain * 0.008;
  if (uDim > 0.5 && uDim < 1.5) hz = 0.008; if (uDim > 1.5) hz = 0.0022;
  float low = exp(-max(wp.y - 62.0, 0.0) * 0.025) * (1.0 + max(0.0, 1.0 - uDay * 1.6) * 0.3);
  float haze = 1.0 - exp(-dist * hz * (0.35 + low * 0.9));
  vec3 fc = fogRadiance(dir);
  if (uDim < 0.5) col = mix(col, fc, haze * 0.85 * sat(vLightSkyFog));
  else col = mix(col, toLin(uFogColor) * 1.2, haze * 0.7);
  float edge = smoothstep(uFogNear * 1.12, uFogFar, flat2);
#ifdef SKY_BEHIND
  vec3 behind = textureLod(tSkyHalf, gl_FragCoord.xy / uRes, 0.0).rgb;
  return mix(col, uDim < 0.5 ? mix(toLin(uFogColor) * 0.2, behind, sat(vLightSkyFog)) : behind, edge);
#else
  return mix(col, uDim < 0.5 ? mix(toLin(uFogColor) * 0.2, fc, sat(vLightSkyFog)) : toLin(uFogColor), edge);
#endif
}
float D_GGX(float ndh, float a){ float a2 = a * a; float d = ndh * ndh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d + 1e-6); }
float V_Smith(float ndv, float ndl, float a){ float k = a * 0.5; return 0.25 / max((ndv * (1.0 - k) + k) * (ndl * (1.0 - k) + k), 1e-4); }
vec3 F_Schlick(vec3 f0, float u){ return f0 + (1.0 - f0) * pow(1.0 - u, 5.0); }
vec3 shadeSurface(vec3 albedo, vec3 N, vec3 V, vec3 L, float rough, float metal, vec3 radiance){
  vec3 H = normalize(V + L); float ndl = sat(dot(N, L)), ndv = abs(dot(N, V)) + 1e-3, ndh = sat(dot(N, H)), vdh = sat(dot(V, H));
  float a = max(rough * rough, 0.012);
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec3 F = F_Schlick(f0, vdh);
  vec3 spec = D_GGX(ndh, a) * V_Smith(ndv, ndl, a) * F;
  vec3 diff = albedo * (1.0 - metal) * (1.0 - F) / PI;
  return (diff + min(spec, vec3(8.0))) * radiance * ndl;
}
`;

const GLSL_PR_ATMOS = `
// single-scattering Rayleigh + Mie atmosphere, marched along the view ray
vec2 rsi(vec3 r0, vec3 rd, float sr){ float a = dot(rd, rd), b = 2.0 * dot(rd, r0), c = dot(r0, r0) - sr * sr, d = b*b - 4.0*a*c; if (d < 0.0) return vec2(1e5, -1e5); return vec2((-b - sqrt(d)) / (2.0*a), (-b + sqrt(d)) / (2.0*a)); }
vec3 atmosphere(vec3 r, vec3 pSun, float iSun){
  const vec3 kRlh = vec3(5.5e-6, 13.0e-6, 22.4e-6); const float kMie = 21e-6, shR = 8.5e3, shM = 1.2e3, g = 0.758, rP = 6371e3, rA = 6471e3;
  vec3 r0 = vec3(0.0, rP + 400.0, 0.0);
  r = normalize(r); r.y = max(r.y, 0.004); r = normalize(r);
  vec2 p = rsi(r0, r, rA); if (p.x > p.y) return vec3(0.0);
  p.y = min(p.y, rsi(r0, r, rP).x > 0.0 ? rsi(r0, r, rP).x : p.y);
  float stepI = (p.y - max(p.x, 0.0)) / 14.0; float tI = 0.0;
  vec3 totalR = vec3(0.0), totalM = vec3(0.0); float odR = 0.0, odM = 0.0;
  float mu = dot(r, pSun), mumu = mu * mu, gg = g * g;
  float pR = 3.0 / (16.0 * PI) * (1.0 + mumu);
  float pM = 3.0 / (8.0 * PI) * ((1.0 - gg) * (mumu + 1.0)) / (pow(1.0 + gg - 2.0 * mu * g, 1.5) * (2.0 + gg));
  for (int i = 0 + uZero; i < 14; i++){
    vec3 iPos = r0 + r * (tI + stepI * 0.5); float h = length(iPos) - rP;
    float dR = exp(-h / shR) * stepI, dM = exp(-h / shM) * stepI; odR += dR; odM += dM;
    float stepJ = rsi(iPos, pSun, rA).y / 5.0; float tJ = 0.0, jR = 0.0, jM = 0.0;
    for (int j = 0 + uZero; j < 5; j++){ vec3 jPos = iPos + pSun * (tJ + stepJ * 0.5); float jh = length(jPos) - rP; jR += exp(-jh / shR) * stepJ; jM += exp(-jh / shM) * stepJ; tJ += stepJ; }
    vec3 attn = exp(-(kMie * (odM + jM) + kRlh * (odR + jR)));
    totalR += dR * attn; totalM += dM * attn; tI += stepI;
  }
  return iSun * (pR * kRlh * totalR + pM * kMie * totalM);
}
`;

// half-resolution sky: atmosphere, night sky and raymarched volumetric clouds
const PR_SKY_HALF = `
uniform sampler3D tNoise;
${GLSL_ENV}
${GLSL_DEPTH}
${GLSL_AURORA}
${GLSL_PR_ATMOS}
${GLSL_PR_COMMON.replace('vLightSkyFog', '1.0').replace(/vLightSkyFog/g, '1.0')}
out vec4 o;
float cloudDensity(vec3 p, float detail){
  float h = (p.y - 235.0) / 90.0; if (h < 0.0 || h > 1.0) return 0.0;
  vec3 q = (p + vec3(uAnimTime * 4.0, 0.0, uAnimTime * 1.3)) * 0.00165;
  float base = textureLod(tNoise, q * vec3(1.0, 2.2, 1.0), 0.0).r;
  float wide = textureLod(tNoise, q * 0.31 + 0.37, 0.0).r;
  float cover = 0.5 - uRain * 0.24 - (wide - 0.5) * 0.55;
  float d = base - cover;
  d *= smoothstep(0.0, 0.16, h) * smoothstep(1.0, 0.45, h);
  if (d <= 0.0) return 0.0;
  if (detail > 0.5) { float w = textureLod(tNoise, q * 5.3, 0.0).g; d -= (1.0 - w) * 0.07 * (1.0 - d * 2.0); }
  return sat(d * 5.0);
}
void main(){
  vec3 d = viewDir(vUv);
  vec3 col;
  if (uDim > 1.5) {
    vec3 neb = vec3(0.0);
    float n1 = texture(tNoise, d * 0.9 + vec3(0.0, uAnimTime * 0.002, 0.0)).r, n2 = texture(tNoise, d * 2.3 + 0.4).r;
    neb = mix(vec3(0.004, 0.003, 0.018), vec3(0.03, 0.012, 0.075), smoothstep(0.42, 0.72, n1)) + vec3(0.01, 0.045, 0.075) * smoothstep(0.55, 0.8, n2) * n1;
    neb += vec3(0.05, 0.03, 0.1) * pow(sat(1.0 - abs(d.y)), 3.0);
    col = neb + toLin(auroraBands(d, uAnimTime)) * 1.8;
    col *= 1.0 - uBossDark * 0.82;
    o = vec4(col, 0.0); return;
  }
  if (uDim > 0.5) {
    float n = texture(tNoise, d * 1.7 + vec3(uAnimTime * 0.006, 0.0, 0.0)).r;
    col = toLin(uFogColor) * (0.75 + n * 0.8) + vec3(0.25, 0.05, 0.01) * pow(sat(-d.y + 0.25), 2.0);
    o = vec4(col, 0.0); return;
  }
  vec3 dayCol = atmosphere(d, uSunDir, 19.0);
  dayCol = vec3(1.0) - exp(-1.0 * dayCol);
  float night = 1.0 - smoothstep(-0.18, 0.05, uSunDir.y);
  vec3 nightCol = mix(vec3(0.0085, 0.012, 0.028), vec3(0.0022, 0.0035, 0.012), sat(d.y * 1.6));
  col = dayCol * smoothstep(-0.24, 0.02, uSunDir.y) * 1.15 + nightCol * night;
  float over = uRain * 0.88;
  vec3 grey = toLin(mix(uSkyHorizon, uSkyTop, sat(d.y * 1.5)));
  col = mix(col, grey, over);
  if (d.y < 0.0) {
    if (uCamPos.y > 63.5) {
      // beyond the loaded world the horizon continues as a hazy sea mirroring the sky
      float t = (63.0 - uCamPos.y) / min(d.y, -0.0005);
      vec3 horizonCol = col;
      vec3 rr = normalize(vec3(d.x, max(-d.y, 0.02), d.z));
      vec3 up = atmosphere(rr, uSunDir, 19.0); up = (vec3(1.0) - exp(-up)) * smoothstep(-0.24, 0.02, uSunDir.y) * 1.15 + nightCol * night;
      up = mix(up, grey, over);
      float fres = 0.03 + 0.97 * pow(1.0 - sat(-d.y), 5.0);
      float wave = vnoise((uCamPos.xz + d.xz * t) * 0.06) - 0.5;
      vec3 sea = mix(toLin(uWaterColor) * (0.18 + 0.5 * uDay), up, sat(fres + wave * 0.06));
      float haze = 1.0 - exp(-t * 0.0016);
      col = mix(sea, horizonCol, sat(haze));
    } else col *= 1.0 - sat(-d.y * 2.2) * 0.45;
  }
  float alpha = 0.0;
  if (d.y > 0.015) {
    float t0 = (235.0 - uCamPos.y) / d.y, t1 = (325.0 - uCamPos.y) / d.y;
    if (t0 < 0.0) t0 = 0.0;
    if (t1 > t0) {
      t1 = min(t1, t0 + 520.0);
      const int STEPS = 30;
      float dt = (t1 - t0) / float(STEPS);
      float t = t0 + dt * hash12(gl_FragCoord.xy);
      float trans = 1.0; vec3 acc = vec3(0.0);
      vec3 sunC = sunRadiance() * 0.5 + toLin(uSkyHorizon) * 0.05;
      vec3 ambC = toLin(mix(uSkyTop, uSkyHorizon, 0.55)) * 0.95 + vec3(0.004, 0.006, 0.012);
      float mu = dot(d, uLightDir);
      float phase = 0.55 + 0.9 * pow(sat(mu * 0.5 + 0.5), 6.0) + 1.6 * pow(sat(mu), 40.0);
      for (int i = 0 + uZero; i < STEPS; i++){
        vec3 p = uCamPos + d * t;
        float dens = cloudDensity(p, 1.0);
        if (dens > 0.001) {
          float od = 0.0;
          for (int j = 1 + uZero; j <= 4; j++) od += cloudDensity(p + uLightDir * (float(j) * float(j) * 3.4), 0.0) * float(j);
          float lit = exp(-od * 0.34) * (1.0 - exp(-od * 0.9 - 0.45) * 0.5);
          float hg = sat((p.y - 235.0) / 90.0);
          vec3 c = sunC * lit * phase * (1.0 - uRain * 0.8) + ambC * (0.42 + 0.58 * hg) * (1.0 - uRain * 0.45);
          float a = 1.0 - exp(-dens * dt * 0.085);
          acc += trans * a * c; trans *= 1.0 - a;
          if (trans < 0.02) break;
        }
        t += dt;
      }
      float fade = smoothstep(0.015, 0.16, d.y);
      alpha = (1.0 - trans) * fade;
      col = col * (1.0 - alpha) + acc * fade;
    }
  }
  o = vec4(col + uFlash * 0.9, alpha);
}`;

const PR_AO_FS = `
uniform sampler2D tDepth, tNormal; uniform vec2 uTexel; uniform float uRadius;
uniform mat4 uInvProj, uProj, uView; out vec4 o;
vec3 viewPos(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).r; vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){
  float d0 = textureLod(tDepth, vUv, 0.0).r;
  if (d0 >= 0.999999) { o = vec4(1.0, 1000.0, 0.0, 1.0); return; }
  vec3 P = viewPos(vUv);
  vec3 N = normalize(mat3(uView) * (textureLod(tNormal, vUv, 0.0).xyz * 2.0 - 1.0));
  vec3 V = normalize(-P);
  float rad = uRadius;
  float screenR = rad * uProj[1][1] * 0.5 / max(-P.z, 0.1);
  screenR = min(screenR, 0.12);
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float vis = 0.0;
  const int SLICES = 3, STEPS = 6;
  float aspect = uProj[1][1] / uProj[0][0];
  for (int s = 0 + uZero; s < SLICES; s++){
    float phi = (float(s) + noise) * PI / float(SLICES);
    vec2 dir = vec2(cos(phi) / aspect, sin(phi));
    vec3 sliceDir = vec3(cos(phi), sin(phi), 0.0);
    vec3 ortho = sliceDir - V * dot(sliceDir, V);
    vec3 axis = normalize(cross(sliceDir, V));
    vec3 projN = N - axis * dot(N, axis);
    float pl = length(projN);
    float n = sign(dot(ortho, projN)) * acos(clamp(dot(projN, V) / max(pl, 1e-4), -1.0, 1.0));
    vec2 hz = vec2(cos(n + PI * 0.5), cos(n - PI * 0.5));
    vec2 hmax = vec2(-1.0);
    for (int side = 0 + uZero; side < 2; side++){
      float sgn = side == 0 ? 1.0 : -1.0;
      for (int k = 0 + uZero; k < STEPS; k++){
        float f = (float(k) + fract(noise * 7.3 + float(s) * 0.37)) / float(STEPS);
        vec2 suv = vUv + sgn * dir * screenR * (f * f + 0.04);
        vec3 S = viewPos(suv) - P; float l = length(S);
        float h = dot(S / max(l, 1e-4), V);
        float w = sat(1.0 - (l * l) / (rad * rad * 4.0));
        h = mix(-1.0, h, w);
        if (side == 0) hmax.x = max(hmax.x, h); else hmax.y = max(hmax.y, h);
      }
    }
    float h1 = n + min(acos(clamp(hmax.x, -1.0, 1.0)) - n, PI * 0.5);
    float h2 = n + max(-acos(clamp(hmax.y, -1.0, 1.0)) - n, -PI * 0.5);
    float a1 = 0.25 * (-cos(2.0 * h1 - n) + cos(n) + 2.0 * h1 * sin(n));
    float a2 = 0.25 * (-cos(2.0 * h2 - n) + cos(n) + 2.0 * h2 * sin(n));
    vis += pl * (a1 + a2);
  }
  vis /= float(SLICES);
  o = vec4(sat(vis), -P.z, 0.0, 1.0);
}`;

const PR_RAYS_FS = `
${GLSL_ENV}
${GLSL_DEPTH}
${GLSL_SHADOW}
uniform sampler2D tDepth; out vec4 o;
void main(){
  float d = textureLod(tDepth, vUv, 0.0).r;
  vec3 wp = worldFromDepth(vUv, min(d, 0.999999));
  vec3 rd = wp - uCamPos; float len = length(rd); rd /= len;
  float maxD = min(d >= 0.999999 ? 90.0 : len, uUnderwater > 0.5 ? 28.0 : 90.0);
  const int N = 28;
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float step_ = maxD / float(N);
  float acc = 0.0;
  for (int i = 0 + uZero; i < N; i++){
    float t = (float(i) + jitter) * step_;
    vec3 p = uCamPos + rd * t;
    vec4 c; float s = 1.0; bool found = false;
    c = uShadowMat0 * vec4(p, 1.0);
    if (all(greaterThan(c.xy, vec2(0.002))) && all(lessThan(c.xy, vec2(0.998)))) { s = textureGrad(uShadow0, c.xyz, vec2(0.0), vec2(0.0)); found = true; }
    if (!found) { c = uShadowMat1 * vec4(p, 1.0); if (all(greaterThan(c.xy, vec2(0.002))) && all(lessThan(c.xy, vec2(0.998)))) { s = textureGrad(uShadow1, c.xyz, vec2(0.0), vec2(0.0)); found = true; } }
    if (!found) { c = uShadowMat2 * vec4(p, 1.0); if (all(greaterThan(c.xy, vec2(0.002))) && all(lessThan(c.xy, vec2(0.998)))) s = textureGrad(uShadow2, c.xyz, vec2(0.0), vec2(0.0)); }
    float dens = uUnderwater > 0.5 ? exp(-t * 0.07) : exp(-max(p.y - 66.0, 0.0) * 0.045);
    if (uUnderwater > 0.5) { float shaft = vnoise((p.xz + uLightDir.xz / max(uLightDir.y, 0.2) * (63.0 - p.y)) * 0.55 + uAnimTime * 0.35); s *= smoothstep(0.42, 0.8, shaft) * 2.2; }
    acc += s * dens * step_;
  }
  float mu = dot(rd, uLightDir);
  float g = 0.64;
  float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.08 + 0.012;
  o = vec4(vec3(acc * phase), d >= 0.999999 ? 1000.0 : len);
}`;

const PR_COMPOSE_FS = `
${GLSL_ENV}
${GLSL_DEPTH}
uniform sampler2D tColor, tDepth, tAO, tRays; uniform vec2 uAoTexel; uniform float uRayAmt;
out vec4 o;
void main(){
  vec4 base = textureLod(tColor, vUv, 0.0);
  float d = textureLod(tDepth, vUv, 0.0).r;
  vec3 col = base.rgb;
  if (d < 0.999999) {
    // depth-aware blur of the half-resolution occlusion
    vec2 zc = vec2(0.0); vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); float z = -vp.z / vp.w;
    float sum = 0.0, wsum = 0.0;
    for (int y = -1 + uZero; y <= 2; y++) for (int x = -1 + uZero; x <= 2; x++){
      vec4 a = textureLod(tAO, vUv + (vec2(x, y) - 0.5) * uAoTexel, 0.0);
      float w = exp(-abs(a.g - z) * 5.0 / max(z * 0.12, 0.35)) + 1e-4;
      sum += a.r * w; wsum += w;
    }
    float ao = pow(sum / wsum, 1.35);
    float bright = smoothstep(1.2, 3.0, luma(col));
    col *= mix(ao * 0.9 + 0.1, 1.0, bright);
  }
  // in-scattered sunlight: rays through leaves, doorways and cave mouths
  float rays = 0.0, w = 0.0;
  for (int y = -1 + uZero; y <= 1; y++) for (int x = -1 + uZero; x <= 1; x++){ vec4 r = textureLod(tRays, vUv + vec2(x, y) * uAoTexel * 1.4, 0.0); rays += r.r; w += 1.0; }
  rays /= w;
  vec3 sunLin = pow(max(uSunColor, 0.0), vec3(2.2));
  vec3 tint = uUnderwater > 0.5 ? vec3(0.25, 0.75, 0.85) * (0.3 + uDay) : sunLin;
  col += tint * rays * uRayAmt;
  o = vec4(col, 1.0);
}`;

const PR_LUM_FS = `
uniform sampler2D tColor; uniform float uFirst; uniform vec2 uTexel; out vec4 o;
void main(){
  float s = 0.0, ws = 0.0;
  for (int y = 0 + uZero; y < 4; y++) for (int x = 0 + uZero; x < 4; x++){
    vec2 uv = vUv + (vec2(x, y) - 1.5) * uTexel;
    vec3 c = textureLod(tColor, uv, 0.0).rgb;
    float l = uFirst > 0.5 ? log(max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0008)) : c.r;
    float wt = uFirst > 0.5 ? 1.0 - 0.45 * length(uv - 0.5) : 1.0;
    s += l * wt; ws += wt;
  }
  o = vec4(s / ws, 0.0, 0.0, 1.0);
}`;
const PR_ADAPT_FS = `
uniform sampler2D tCur, tPrev; uniform float uBlend; out vec4 o;
void main(){ float c = texture(tCur, vec2(0.5)).r, p = texture(tPrev, vec2(0.5)).r; o = vec4(mix(p, c, uBlend), 0.0, 0.0, 1.0); }`;

const PR_DOWN_FS = `
uniform sampler2D tColor; uniform vec2 uTexel; uniform float uFirst; out vec4 o;
vec3 s(vec2 d){ return textureLod(tColor, vUv + d * uTexel, 0.0).rgb; }
void main(){
  vec3 c = s(vec2(0.0)) * 0.125 + (s(vec2(-2,2)) + s(vec2(2,2)) + s(vec2(-2,-2)) + s(vec2(2,-2))) * 0.03125 + (s(vec2(0,2)) + s(vec2(-2,0)) + s(vec2(2,0)) + s(vec2(0,-2))) * 0.0625 + (s(vec2(-1,1)) + s(vec2(1,1)) + s(vec2(-1,-1)) + s(vec2(1,-1))) * 0.125;
  if (uFirst > 0.5) { c = min(c, vec3(24.0)); }
  o = vec4(max(c, 0.0), 1.0);
}`;
const PR_UP_FS = `
uniform sampler2D tColor; uniform vec2 uTexel; uniform float uWeight; out vec4 o;
vec3 s(vec2 d){ return textureLod(tColor, vUv + d * uTexel, 0.0).rgb; }
void main(){ vec3 c = s(vec2(0)) * 4.0 + (s(vec2(1,0)) + s(vec2(-1,0)) + s(vec2(0,1)) + s(vec2(0,-1))) * 2.0 + s(vec2(1,1)) + s(vec2(-1,1)) + s(vec2(1,-1)) + s(vec2(-1,-1)); o = vec4(c / 16.0 * uWeight, 1.0); }`;

const PR_TAA_FS = `
uniform vec3 uCamPos;
${GLSL_DEPTH}
uniform sampler2D tColor, tHistory, tDepth; uniform vec2 uTexel; uniform mat4 uPrevViewProj; uniform float uReset; out vec4 o;
vec3 toY(vec3 c){ return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 fromY(vec3 y){ return vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z); }
vec3 comp(vec3 c){ return c / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))); }
vec3 expand(vec3 c){ return c / max(1.0 - dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.02); }
void main(){
  vec3 cur = comp(textureLod(tColor, vUv, 0.0).rgb);
  if (uReset > 0.5) { o = vec4(expand(cur), 1.0); return; }
  vec3 mn = vec3(1e9), mx = vec3(-1e9);
  for (int y = -1 + uZero; y <= 1; y++) for (int x = -1 + uZero; x <= 1; x++){ vec3 c = toY(comp(textureLod(tColor, vUv + vec2(x, y) * uTexel, 0.0).rgb)); mn = min(mn, c); mx = max(mx, c); }
  float d = textureLod(tDepth, vUv, 0.0).r;
  vec3 wp = worldFromDepth(vUv, min(d, 0.99999));
  vec4 pc = uPrevViewProj * vec4(wp, 1.0);
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  if (any(lessThan(puv, vec2(0.0))) || any(greaterThan(puv, vec2(1.0)))) { o = vec4(expand(cur), 1.0); return; }
  vec3 hist = toY(comp(textureLod(tHistory, puv, 0.0).rgb));
  hist = clamp(hist, mn, mx);
  float vel = length((puv - vUv) / uTexel);
  float blend = mix(0.09, 0.3, sat(vel / 24.0));
  o = vec4(expand(mix(fromY(hist), cur, blend)), 1.0);
}`;

const PR_FINAL_FS = `
uniform sampler2D tColor, tBloom, tLum; uniform float uBloom, uExposureScale, uTimeF, uHurt, uUnder; uniform vec2 uTexel; out vec4 o;
const mat3 ACES_IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const mat3 ACES_OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
vec3 aces(vec3 v){ v = ACES_IN * v; vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(ACES_OUT * (a / b), 0.0, 1.0); }
void main(){
  vec2 uv = vUv;
  if (uUnder > 0.5) uv += vec2(sin(uv.y * 24.0 + uTimeF * 2.2), cos(uv.x * 19.0 + uTimeF * 1.7)) * 0.0016;
  vec2 q0 = uv - 0.5; float ca = dot(q0, q0) * 0.006;
  vec3 c = vec3(textureLod(tColor, uv + q0 * ca, 0.0).r, textureLod(tColor, uv, 0.0).g, textureLod(tColor, uv - q0 * ca, 0.0).b);
  vec3 bl = textureLod(tBloom, uv, 0.0).rgb;
  c = mix(c, bl, uBloom);
  float avg = exp(textureLod(tLum, vec2(0.5), 0.0).r);
  float ex = clamp(pow(0.21 / max(avg, 0.003), 0.62), 0.45, 3.6) * uExposureScale;
  c *= ex;
  vec3 t = aces(c * 1.25);
  t = pow(t, vec3(1.0 / 2.2));
  float l = dot(t, vec3(0.299, 0.587, 0.114));
  t = mix(vec3(l), t, 1.04);
  t = mix(t, t * t * (3.0 - 2.0 * t), 0.3);
  t *= mix(vec3(0.95, 0.99, 1.06), vec3(1.05, 1.0, 0.94), smoothstep(0.1, 0.8, l));
  vec2 q = vUv - 0.5; t *= 1.0 - dot(q, q) * 0.4;
  t = mix(t, vec3(0.5, 0.02, 0.0), uHurt * smoothstep(0.2, 0.75, length(q)));
  t += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  o = vec4(t, 1.0);
}`;

// ---- instanced 3-D grass --------------------------------------------------------------------
const GRASS_VERT = `
in vec3 position; in vec4 gPos; in vec4 gInfo;
uniform mat4 viewMatrix, projectionMatrix;
${GLSL_ENV}
${GLSL_WIND}
out vec3 vWorld; out vec3 vNormal; out vec3 vTint; out float vH; out float vSky; out vec3 vBlk; out float vViewZ;
void main(){
  float seed = gPos.w;
  float k = fract(seed * 17.13), k2 = fract(seed * 93.7), k3 = fract(seed * 41.9);
  float height = 0.2 + k * k * 0.42, width = 0.035 + k2 * 0.03;
  float ang = k3 * 6.2831;
  vec3 side = vec3(cos(ang), 0.0, sin(ang)), fwd = vec3(-side.z, 0.0, side.x);
  float t = position.y;
  vec3 wp = gPos.xyz + side * position.x * width * (1.0 - t * 0.85);
  float lean = (k - 0.5) * 0.7;
  float wind = sin(uAnimTime * 2.1 + gPos.x * 0.55 + gPos.z * 0.38 + seed * 3.0) * 0.5 + sin(uAnimTime * 3.4 + gPos.x * 1.7) * 0.22 + vnoise(gPos.xz * 0.12 + uAnimTime * 0.6) - 0.4;
  float bend = (wind * (0.16 + uRain * 0.22) + lean * 0.3) * t * t;
  wp += fwd * (lean * 0.22 * t * t) + vec3(0.82, 0.0, 0.57) * bend * height * 1.7;
  wp.y += t * height * (1.0 - abs(bend) * 0.35);
  // part around the player
  vec2 away = gPos.xz - uPlayerPos.xz; float d = length(away);
  if (d < 1.25 && abs(gPos.y - uPlayerPos.y) < 1.6) { float f = (1.25 - d) * t; wp.xz += away / max(d, 0.05) * f * 0.55; wp.y -= f * height * 0.5; }
  float fade = 1.0 - smoothstep(30.0, 44.0, length(gPos.xz - uCamPos.xz));
  wp.y = gPos.y + (wp.y - gPos.y) * fade;
  vec3 n = normalize(cross(side, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.9, 0.0) + side * position.x * 0.5);
  vWorld = wp; vNormal = n; vH = t;
  float tr = floor(gInfo.x / 65536.0), tg = floor(mod(gInfo.x, 65536.0) / 256.0), tb = mod(gInfo.x, 256.0);
  vTint = vec3(tr, tg, tb) / 255.0;
  float L = gInfo.y;
  vSky = floor(L / 4096.0) / 15.0; vBlk = vec3(mod(floor(L / 256.0), 16.0), mod(floor(L / 16.0), 16.0), mod(L, 16.0)) / 15.0;
  vec4 mv = viewMatrix * vec4(wp, 1.0); vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const GRASS_FRAG = `
#define SKY_BEHIND
uniform sampler2D tSkyHalf; uniform vec2 uRes;
in vec3 vWorld; in vec3 vNormal; in vec3 vTint; in float vH; in float vSky; in vec3 vBlk; in float vViewZ;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oNormal;
${GLSL_ENV}
${GLSL_SHADOW}
float vLightSkyFog;
${GLSL_PR_COMMON}
void main(){
  vLightSkyFog = smoothstep(0.0, 0.5, vSky);
  vec3 albedo = toLin(mix(vec3(0.26, 0.3, 0.14), vec3(0.78, 0.86, 0.46), vH) * vTint * 1.08);
  albedo *= 0.86 + 0.28 * vnoise(vWorld.xz * 0.21);
  vec3 V = normalize(uCamPos - vWorld);
  vec3 N = normalize(vNormal); if (!gl_FrontFacing) N.xz = -N.xz;
  float sh = sunShadow(vWorld, vec3(0.0, 1.0, 0.0), length(uCamPos - vWorld), 1.0) * smoothstep(0.05, 0.45, vSky);
  vec3 col = shadeSurface(albedo, N, V, uLightDir, 0.55, 0.0, sunRadiance()) * sh * (0.35 + 0.65 * vH);
  float back = pow(sat(dot(-V, uLightDir)), 3.0);
  col += albedo * sunRadiance() * sh * (back * 0.55 + 0.1) * vH;
  vec3 amb = mix(toLin(uAmbGround), toLin(uAmbSky), 0.8) * pow(vSky, 2.2) * 1.25;
  col += albedo * (amb + pow(vBlk, vec3(2.2)) * 2.4 + 0.006) * (0.45 + 0.55 * vH);
  if (uSnowCover > 0.01) col = mix(col, vec3(0.7, 0.75, 0.85) * (amb + sunRadiance() * sh * 0.2), uSnowCover * vH);
  col = aerial(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(normalize(N + vec3(0.0, 1.5, 0.0)) * 0.5 + 0.5, 0.45);
}`;

const GRASS = {
  init() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.42, 0.38, 0, 0.42, 0.38, 0, -0.27, 0.72, 0, 0.27, 0.72, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 4, 5, 6]);
    this.geo = g; this.max = 90000;
    this.data = new Float32Array(this.max * 8);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, 8, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('gPos', new THREE.InterleavedBufferAttribute(this.buf, 4, 0));
    g.setAttribute('gInfo', new THREE.InterleavedBufferAttribute(this.buf, 4, 4));
    this.mesh = new THREE.Mesh(g, DUMMY_MAT); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false;
    this.key = '';
  },
  update(world, cam) {
    const gx = Math.floor(cam.position.x / 4), gz = Math.floor(cam.position.z / 4);
    const near = [];
    let ver = 0;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const c = world.chunk((Math.floor(cam.position.x) >> 4) + dx, (Math.floor(cam.position.z) >> 4) + dz);
      if (c && c.anchors) { near.push(c); ver += c.meshVer * 31 + c.key % 997; }
    }
    const key = world.seed + ':' + world.dim + ':' + gx + ':' + gz + ':' + near.length + ':' + ver;
    if (key === this.key) return;
    this.key = key;
    const px = gx * 4 + 2, pz = gz * 4 + 2;
    near.sort((a, b) => a.key - b.key);
    let n = 0;
    const d = this.data;
    for (const c of near) {
      const a = c.anchors;
      for (let i = 0; i < a.length; i += 5) {
        const wx = c.cx * 16 + a[i], wy = a[i + 1], wz = c.cz * 16 + a[i + 2];
        const dist = Math.hypot(wx + 0.5 - px, wz + 0.5 - pz);
        if (dist > 46) continue;
        const patch = PH.hashF(31, wx >> 2, 0, wz >> 2);
        const count = Math.max(2, Math.round((dist < 16 ? 17 : dist < 28 ? 11 : 6) * (0.45 + patch * 0.8)));
        for (let k = 0; k < count && n < this.max; k++, n++) {
          const h = PH.hashI(99, wx * 37 + k, wy, wz * 41 + k * 7);
          const o = n * 8;
          d[o] = wx + ((h & 1023) / 1023) * 0.98 + 0.01; d[o + 1] = wy - 0.01; d[o + 2] = wz + (((h >>> 10) & 1023) / 1023) * 0.98 + 0.01; d[o + 3] = ((h >>> 20) & 4095) / 4096;
          d[o + 4] = a[i + 3]; d[o + 5] = a[i + 4]; d[o + 6] = 0; d[o + 7] = 0;
        }
      }
    }
    this.n = n; this.geo.instanceCount = n;
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, Math.max(1, n) * 8); this.buf.needsUpdate = true;
    this.mesh.visible = n > 0;
  },
};

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

const PHOTOREAL = new Lens({
  id: 'photoreal', name: 'Photoreal', tagline: 'light, water and weather', ui: 'lens-photoreal', swatch: ['#c9b08a', '#4a6b2a', '#9fc4ee'],
  shadows: true, filmScale: 1.5,
  vertex: '#define LEAF_CARDS\n' + DEFAULT_VHOOKS,
  async setup(progress) {
    await HDTEX.compile();
    const size = (G.settings && G.settings.quality === 'low') ? 128 : 256;
    const [alb, nrm, orm] = await HDTEX.bake(size, [{ style: 0 }, { style: 1 }, { style: 2 }], progress);
    this.bake = [alb, nrm, orm];
    this.uniforms.tAlbedo.value = alb.texture;
    this.uniforms.tNormal = uni(nrm.texture);
    this.uniforms.tOrm = uni(orm.texture);
    // per-layer parameters: parallax depth, translucency, family
    const n = PH.SPECS.length, p = new Float32Array(n * 4);
    const F = PH.FAM;
    PH.SPECS.forEach((s, i) => {
      let depth = 0;
      if (s.fam === F.cobble) depth = s.name === 'gravel' ? 0.06 : 0.085; else if (s.fam === F.bricks) depth = 0.065; else if (s.fam === F.strata) depth = 0.035; else if (s.fam === F.bark) depth = 0.06; else if (s.fam === F.coral) depth = 0.07; else if (s.fam === F.columns) depth = 0.08; else if (s.fam === F.thatch) depth = 0.08; else if (s.fam === F.tiles) depth = 0.035; else if (s.fam === F.dirt) depth = 0.035; else if (s.fam === F.ore) depth = 0.045; else if (s.fam === F.pale) depth = 0.03; else if (s.fam === F.planks) depth = 0.018;
      if (s.cut) depth = 0;
      p[i * 4] = depth; p[i * 4 + 1] = s.trans; p[i * 4 + 2] = s.fam; p[i * 4 + 3] = s.emit;
    });
    const pt = new THREE.DataTexture(p, n, 1, THREE.RGBAFormat, THREE.FloatType); pt.needsUpdate = true;
    this.uniforms.tParams = uni(pt);
  },
  chunkFrag: `
#define SKY_BEHIND
uniform sampler2D tSkyHalf; uniform vec2 uRes;
${GLSL_SHADOW}
float vLightSkyFog;
${GLSL_PR_COMMON}
uniform sampler2DArray tNormal, tOrm; uniform sampler2D tParams;
uniform mat4 uViewProj;
vec3 waveNormal(vec2 p, float t, float amp){
  vec2 g = vec2(0.0);
  vec2 dirs[4] = vec2[4](vec2(0.82, 0.57), vec2(-0.4, 0.92), vec2(0.97, -0.24), vec2(-0.72, -0.69));
  float freq[4] = float[4](0.65, 1.35, 2.6, 4.7); float spd[4] = float[4](1.25, 1.7, 2.3, 3.1); float am[4] = float[4](0.055, 0.03, 0.016, 0.008);
  for (int i = 0 + uZero; i < 4; i++){ float ph = dot(p, dirs[i]) * freq[i] + t * spd[i] + vnoise(p * freq[i] * 0.4) * 3.0; g += dirs[i] * cos(ph) * am[i] * freq[i]; }
  float e = 0.12;
  float n0 = vnoise(p * 1.7 + t * 0.55), nx = vnoise((p + vec2(e, 0.0)) * 1.7 + t * 0.55), nz = vnoise((p + vec2(0.0, e)) * 1.7 + t * 0.55);
  g += vec2(nx - n0, nz - n0) / e * 0.075;
  return normalize(vec3(-g.x * amp, 1.0, -g.y * amp));
}
float rippleRings(vec2 p, float t){
  vec2 c = floor(p); float acc = 0.0;
  for (int y = -1 + uZero; y <= 1; y++) for (int x = -1 + uZero; x <= 1; x++){ vec2 cc = c + vec2(x, y); vec2 o = cc + hash22(cc); float ph = fract(t * 1.1 + hash12(cc + 7.0)); float r = length(p - o); acc += sin((r - ph * 1.1) * 38.0) * smoothstep(0.16, 0.0, abs(r - ph * 1.1)) * (1.0 - ph); }
  return acc;
}
float caustics(vec2 p, float t){
  float a = abs(vnoise(p * 1.25 + vec2(t * 0.32, t * 0.21)) + vnoise(p * 2.1 - vec2(t * 0.27, t * 0.36)) - 1.0);
  float b = abs(vnoise(p * 1.9 + vec2(-t * 0.23, t * 0.29) + 7.0) + vnoise(p * 1.1 + vec2(t * 0.19, -t * 0.17) + 13.0) - 1.0);
  return pow(sat(1.0 - min(a, b) * 3.2), 4.0);
}
void main(){
  int mc = MC(vFlags), wave = WAVE(vFlags);
  vLightSkyFog = smoothstep(0.0, 0.5, vLight.x);
  vec3 toCam = uCamPos - vWorld; float dist = length(toCam); vec3 V = toCam / max(dist, 0.001);
  int nid = vNid;
  vec3 gN = nid >= 6 ? vec3(0.0, 1.0, 0.0) : normalize(vNormal);
#ifdef PASS_TRANS
  if (wave == 3) {
    // ---- water -------------------------------------------------------------------------------
    bool top = abs(gN.y) > 0.5;
    vec2 wpos = vWorld.xz;
    vec3 N = top ? waveNormal(wpos, uAnimTime, 1.0 + uRain * 0.8) : normalize(gN + vec3(sin(vWorld.y * 7.0 + uAnimTime * 9.0), vnoise(vec2(vWorld.x * 3.0 + vWorld.z * 3.0, vWorld.y * 1.6 + uAnimTime * 7.0)) - 0.5, cos(vWorld.y * 5.0 + uAnimTime * 8.0)) * 0.09);
    if (top && uRain > 0.05 && vLight.x > 0.9) { float e = 0.03; float r0 = rippleRings(wpos * 2.2, uAnimTime); N = normalize(N + vec3(rippleRings((wpos + vec2(e, 0.0)) * 2.2, uAnimTime) - r0, 0.0, rippleRings((wpos + vec2(0.0, e)) * 2.2, uAnimTime) - r0) * -0.35 * uRain); }
    bool fromBelow = dot(gN, V) < 0.0 || (top && uUnderwater > 0.5);
    if (fromBelow) N = -N;
    vec2 suv = gl_FragCoord.xy / uRes;
    float distort = 0.045 / (1.0 + dist * 0.06);
    vec2 ruv = suv + N.xz * distort * 2.0;
    vec4 sc = texture(tSceneCopy, ruv);
    if (sc.a < dist - 0.05) { ruv = suv; sc = texture(tSceneCopy, ruv); }
    float thick = max(sc.a - dist, 0.0);
    vec3 floorP = uCamPos - V * sc.a;
    float under = max(vWorld.y - floorP.y, 0.0);
    float shadowW = sunShadow(vWorld, vec3(0.0, 1.0, 0.0), dist, 1.0) * smoothstep(0.1, 0.6, vLight.x);
    vec3 scene = sc.rgb;
    if (!fromBelow && sc.a < 900.0) scene *= 1.0 + caustics(floorP.xz + uLightDir.xz * under * 0.4, uAnimTime) * 1.5 * shadowW * exp(-under * 0.16) * sat(under * 2.0) * sat(luma(sunRadiance()));
    vec3 tint = toLin(vTint);
    vec3 amb = toLin(uAmbSky) * pow(vLight.x, 2.2);
    vec3 deep = tint * (amb * 0.34 + sunRadiance() * shadowW * 0.035) + tint * pow(vLight.yzw, vec3(2.2)) * 0.5 + tint * 0.003;
    vec3 refr;
    if (fromBelow) refr = scene;
    else {
      float path = min(thick, 40.0);
      vec3 absorb = exp(-path * (vec3(0.36, 0.115, 0.082) + (1.0 - tint) * 0.06));
      refr = scene * absorb + deep * (1.0 - absorb);
    }
    // screen-space reflection with a sky fallback
    vec3 R = reflect(-V, N); if (!fromBelow && R.y < 0.03) R.y = 0.03;
    R = normalize(R);
    vec3 refl = skyCheap(R) * mix(0.12, 1.0, smoothstep(0.2, 0.85, vLight.x));
    float tStep = 0.35; vec3 p = vWorld + N * 0.04; float t = 0.0;
    for (int i = 0 + uZero; i < 22; i++){
      t += tStep; tStep *= 1.17;
      vec3 q = p + R * t;
      vec4 clip = uViewProj * vec4(q, 1.0); if (clip.w <= 0.0) break;
      vec2 h = clip.xy / clip.w * 0.5 + 0.5; if (any(lessThan(h, vec2(0.0))) || any(greaterThan(h, vec2(1.0)))) break;
      float sd = textureLod(tSceneCopy, h, 0.0).a; float qd = length(q - uCamPos);
      if (qd > sd && qd - sd < max(1.2, tStep * 1.6) && sd < 900.0) {
        vec2 e = smoothstep(vec2(0.0), vec2(0.12), h) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - h);
        refl = mix(refl, textureLod(tSceneCopy, h, 0.0).rgb, e.x * e.y); break;
      }
    }
    float ndv = sat(dot(N, V));
    float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
    if (fromBelow) { fres = smoothstep(0.72, 0.5, ndv); refl = deep * 2.0; }
    if (!top) fres *= 0.35;
    vec3 col = mix(refr, refl, fres);
    vec3 H = normalize(V + uLightDir);
    col += sunRadiance() * shadowW * D_GGX(sat(dot(N, H)), 0.045) * F_Schlick(vec3(0.02), sat(dot(V, H))).x * 0.06 * uSunVis;
    if (!fromBelow && top && thick < 1.1) {
      float fn = vnoise(wpos * 3.4 + vec2(uAnimTime * 0.5, -uAnimTime * 0.3)) * 0.6 + vnoise(wpos * 8.0 - uAnimTime * 0.7) * 0.4;
      float foam = smoothstep(0.55, 0.78, fn + (1.0 - sat(under * 1.6)) * 0.42 - 0.2) * (1.0 - sat(under * 0.9));
      col = mix(col, vec3(0.72) * (amb + sunRadiance() * shadowW * 0.18), foam * 0.8);
    }
    if (!top) col = mix(col, vec3(0.6) * (amb + sunRadiance() * shadowW * 0.12), smoothstep(0.62, 0.9, vnoise(vec2((vWorld.x + vWorld.z) * 5.0, vWorld.y * 1.1 + uAnimTime * 6.0))) * 0.5);
    col = aerial(col, vWorld);
    oColor = vec4(col, 1.0);
    oNormal = vec4(N * 0.5 + 0.5, 1.0);
    return;
  }
#endif
  // ---- solid surfaces ------------------------------------------------------------------------
  int layer = vLayer;
  vec4 prm = texelFetch(tParams, ivec2(layer, 0), 0);
  vec3 T = TAN[nid], B = BIT[nid];
  if (nid >= 6) { T = normalize(dFdx(vWorld)); B = vec3(0.0, 1.0, 0.0); }
  vec2 uv = vUV;
  // break up tiling: natural top faces get a per-block quarter turn
  if (nid == 2 && wave == 0 && (mc == 0 || mc == 1 || mc == 3 || mc == 9 || mc == 10 || mc == 14)) {
    float k = floor(hash13(floor(vWorld - vec3(0.0, 0.5, 0.0))) * 4.0);
    vec2 c = uv - 0.5; vec3 T0 = T, B0 = B;
    if (k == 1.0) { uv = vec2(c.y, -c.x) + 0.5; T = -B0; B = T0; } else if (k == 2.0) { uv = -c + 0.5; T = -T0; B = -B0; } else if (k == 3.0) { uv = vec2(-c.y, c.x) + 0.5; T = B0; B = -T0; }
  }
  vec2 gx = dFdx(uv), gy = dFdy(uv);
  float selfShadow = 1.0, relief = 0.0;
  if (wave == 4) {
    vec2 w = abs(gN.y) > 0.5 ? vWorld.xz * 0.5 : vec2((vWorld.x + vWorld.z) * 0.5, vWorld.y * 0.5 + uAnimTime * 0.12);
    uv = w + vec2(sin(w.y * 3.0 + uAnimTime * 0.35), cos(w.x * 2.6 - uAnimTime * 0.28)) * 0.07 + uAnimTime * vec2(0.016, 0.01);
    gx = dFdx(uv); gy = dFdy(uv);
  }
#ifdef PASS_OPAQUE
  // parallax occlusion mapping with self-shadowing
  float depthScale = prm.x;
  if (depthScale > 0.0 && dist < 30.0 && nid < 6) {
    float fade = 1.0 - smoothstep(20.0, 30.0, dist);
    vec3 vt = vec3(dot(V, T), dot(V, B), dot(V, gN));
    float steps = mix(28.0, 10.0, sat(vt.z));
    float layerD = 1.0 / steps;
    vec2 delta = vt.xy / max(vt.z, 0.22) * depthScale * fade * layerD;
    float cur = 0.0; vec2 puv = uv; float h = 1.0 - textureGrad(tNormal, vec3(puv, float(layer)), gx, gy).a;
    float prevH = h;
    for (int i = 0 + uZero; i < 30; i++){ if (cur >= h) break; puv -= delta; prevH = h; h = 1.0 - textureGrad(tNormal, vec3(puv, float(layer)), gx, gy).a; cur += layerD; }
    float after = h - cur, before = prevH - cur + layerD;
    float w = after / min(after - before, -1e-4);
    puv += delta * sat(w);
    relief = cur;
    uv = puv;
    vec3 lt = vec3(dot(uLightDir, T), dot(uLightDir, B), dot(uLightDir, gN));
    if (lt.z > 0.02) {
      float h0 = textureGrad(tNormal, vec3(uv, float(layer)), gx, gy).a;
      vec2 sd = lt.xy / max(lt.z, 0.25) * depthScale * fade;
      float occ = 0.0;
      for (int i = 1 + uZero; i <= 8; i++){ float f = float(i) / 8.0; float hs = textureGrad(tNormal, vec3(uv + sd * f * (1.0 - h0), float(layer)), gx, gy).a; occ = max(occ, (hs - h0 - f * (1.0 - h0)) * (1.0 - f * 0.4)); }
      selfShadow = 1.0 - sat(occ * 7.0) * fade;
    }
  }
#endif
  vec4 tex = textureGrad(tAlbedo, vec3(uv, float(layer)), gx, gy);
  vec4 nrm = textureGrad(tNormal, vec3(uv, float(layer)), gx, gy);
  vec4 orm = textureGrad(tOrm, vec3(uv, float(layer)), gx, gy);
#ifdef PASS_CUTOUT
  float mip = max(0.0, 0.5 * log2(max(dot(gx, gx), dot(gy, gy)) * 65536.0));
  if (tex.a * (1.0 + mip * 0.16) < 0.42) discard;
  if (wave == 5) { vec2 c = vUV - 0.5; if (dot(c, c) > 0.2 + 0.06 * vnoise(vUV * 9.0 + vHash * 37.0)) discard; }
  vec3 albedo = toLin(tex.rgb * vTint);
#else
  vec3 albedo = toLin(tex.rgb * mix(vec3(1.0), vTint, tex.a));
#endif
  float rough = orm.g, metal = orm.b, emis = orm.a * (prm.w > 0.0 ? prm.w : (EMISSIVE(vFlags) ? 1.0 : 0.0));
  float texAO = orm.r;
  // large-scale variation so repeated tiles never read as wallpaper
  float macro = vnoise3(vWorld * 0.115) * 0.65 + vnoise3(vWorld * 0.41) * 0.35;
  albedo *= 0.83 + 0.34 * macro;
  albedo *= 0.95 + 0.1 * vHash;
  // photographic albedo: pixel-art palettes are far too saturated for a physically lit surface
  {
    float lA = luma(albedo);
    albedo = mix(vec3(lA), albedo, mix(0.72, 0.9, sat(lA * 3.0)));
    float grn = smoothstep(1.12, 1.55, albedo.g / max(albedo.r, 1e-3)) * smoothstep(1.2, 1.8, albedo.g / max(albedo.b, 1e-3));
    albedo = mix(albedo, albedo * vec3(1.16, 0.9, 0.78), grn * 0.7);
    float warm = smoothstep(1.2, 1.9, albedo.r / max(albedo.g, 1e-3)) * smoothstep(1.1, 1.9, albedo.g / max(albedo.b, 1e-3));
    albedo = mix(albedo, albedo * vec3(0.8, 0.76, 0.74), warm * 0.8);
    // grain at the scale of a hand, so no two paving stones or turf tops look alike
    float micro = vnoise3(vWorld * 5.3 + vec3(vHash * 11.0)) * 0.6 + vnoise3(vWorld * 17.0) * 0.4;
    albedo *= 0.86 + 0.28 * micro;
  }
  vec3 tn = nrm.xyz * 2.0 - 1.0;
  vec3 N = normalize(T * tn.x + B * tn.y + gN * tn.z);
  if (nid >= 6) N = normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.25));
  // slightly rounded block edges that catch the light
  if (nid < 6 && wave != 4) {
    const float W = 0.075;
    vec3 bend = vec3(0.0);
    if (edgeType(0) == 1) { float k = 1.0 - sat(vUV.x / W); bend -= TAN[nid] * k * k; }
    if (edgeType(1) == 1) { float k = 1.0 - sat((1.0 - vUV.x) / W); bend += TAN[nid] * k * k; }
    if (edgeType(2) == 1) { float k = 1.0 - sat(vUV.y / W); bend -= BIT[nid] * k * k; }
    if (edgeType(3) == 1) { float k = 1.0 - sat((1.0 - vUV.y) / W); bend += BIT[nid] * k * k; }
    N = normalize(N + bend * 1.1);
  }
  float skyA = vLight.x;
  // rain: darkened, glossy surfaces and puddles pooling in hollows
  float wet = uWet * smoothstep(0.84, 0.95, skyA) * (uDim < 0.5 ? 1.0 : 0.0);
  float puddle = 0.0;
  if (wet > 0.001 && wave != 4) {
    float porous = 1.0 - metal;
    float pn = vnoise(vWorld.xz * 0.23) * 0.72 + vnoise(vWorld.xz * 0.81) * 0.28 + (1.0 - nrm.a) * 0.16 - relief * 0.0;
    puddle = smoothstep(0.62, 0.7, pn) * wet * step(0.9, gN.y);
    albedo *= mix(1.0, 0.6, wet * porous);
    rough = mix(rough, 0.2, wet * (0.35 + 0.5 * sat(gN.y)));
    albedo *= mix(1.0, 0.55, puddle); rough = mix(rough, 0.025, puddle);
    N = normalize(mix(N, gN, puddle));
    if (puddle > 0.05 && uRain > 0.05) { float e = 0.03; float r0 = rippleRings(vWorld.xz * 2.6, uAnimTime); N = normalize(N + vec3(rippleRings((vWorld.xz + vec2(e, 0.0)) * 2.6, uAnimTime) - r0, 0.0, rippleRings((vWorld.xz + vec2(0.0, e)) * 2.6, uAnimTime) - r0) * -0.25 * uRain * puddle); }
  }
  // snow gathering on top faces
  if (uSnowCover > 0.001 && uDim < 0.5 && wave != 4) {
    float up = nid >= 6 ? sat(vUV.y - 0.55) : smoothstep(0.35, 0.8, gN.y);
    if (nid < 6 && abs(gN.y) < 0.5) up = smoothstep(0.86, 0.95, vUV.y + (vnoise(vWorld.xz * 5.0) - 0.5) * 0.14) * float(edgeType(3) == 1);
    float sn = up * smoothstep(0.88, 0.97, skyA) * smoothstep(1.0 - uSnowCover * 1.25, 1.0 - uSnowCover * 1.25 + 0.2, vnoise(vWorld.xz * 0.7) * 0.7 + vnoise(vWorld.xz * 3.1) * 0.3 + nrm.a * 0.12);
    albedo = mix(albedo, vec3(0.76, 0.81, 0.88), sn); rough = mix(rough, 0.62, sn); metal *= 1.0 - sn; emis *= 1.0 - sn;
    N = normalize(mix(N, gN + vec3(vnoise(vWorld.xz * 2.2) - 0.5, 0.0, vnoise(vWorld.xz * 2.2 + 31.0) - 0.5) * 0.25, sn));
  }
  float ao = (0.3 + 0.7 * vAO) * mix(1.0, texAO, 0.85) * (1.0 - relief * 0.25);
  // direct sun or moon with soft cascaded shadows
  float sky01 = smoothstep(0.02, 0.42, skyA);
  float sh = sky01 > 0.0 ? sunShadow(vWorld, gN, dist, 1.0) * sky01 : 0.0;
  if (uShadowOn < 0.5) sh = smoothstep(0.55, 0.95, skyA);
  vec3 radiance = sunRadiance();
  vec3 col = shadeSurface(albedo, N, V, uLightDir, rough, metal, radiance) * sh * selfShadow;
  // sky ambient, bounced ground light and block light
  vec3 ambSky = mix(toLin(uAmbSky), vec3(luma(toLin(uAmbSky))) * vec3(1.04, 1.0, 0.95), 0.3), ambGnd = toLin(uAmbGround);
  vec3 hemi = mix(ambGnd * 1.15, ambSky, N.y * 0.5 + 0.5);
  float skyF = pow(skyA, 2.3);
  vec3 blk = pow(vLight.yzw, vec3(2.35)) * 2.5 * flicker(floor(vWorld * 0.5));
  vec3 bounce = radiance * 0.035 * sat(0.6 - N.y * 0.5) * sky01 * uSunVis;
  vec3 diffAmb = hemi * skyF * 1.2 + blk + bounce * ao + vec3(0.0045, 0.005, 0.0065);
  if (uDim > 0.5) diffAmb += hemi * 0.2;
  col += albedo * (1.0 - metal) * diffAmb * ao;
  // environment reflection for smooth, wet and metallic surfaces
  {
    vec3 R = reflect(-V, N);
    vec3 f0 = mix(vec3(0.04), albedo, metal);
    float ndv = sat(dot(N, V));
    vec3 F = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
    vec3 env = mix(skyCheap(R), hemi, sat(rough * 1.3)) * skyF + blk * 0.55;
    float gloss = (1.0 - rough) * (1.0 - rough);
    col += env * F * (gloss * 0.95 + metal * 0.35) * ao;
    if (puddle > 0.01) {
      // puddles mirror the sky and the bright horizon
      col = mix(col, col * 0.7 + skyCheap(R) * skyF * (0.14 + 0.95 * pow(1.0 - ndv, 4.0)), puddle * 0.75);
    }
  }
  // light passing through leaves and plants
  if (prm.y > 0.0 && (mc == 3 || wave == 1 || wave == 2 || wave == 5)) {
    float back = pow(sat(dot(-V, uLightDir)), 3.0);
    col += albedo * vec3(1.05, 1.15, 0.72) * radiance * sh * (back * 0.62 + sat(-dot(gN, uLightDir)) * 0.16 + 0.05) * prm.y;
  }
  if (emis > 0.0) {
    float pulse = wave == 4 ? 1.0 : flicker(floor(vWorld));
    vec3 e = albedo * emis * (wave == 4 ? 4.6 : 3.4) * pulse;
    if (mc == 11) e *= smoothstep(0.08, 0.4, luma(albedo));
    col += e;
  }
#ifdef PASS_TRANS
  {
    float alpha = tex.a;
    if (mc == 7 || prm.z == 28.0) { vec3 R = reflect(-V, N); float fres = 0.04 + 0.96 * pow(1.0 - sat(dot(gN, V)), 5.0); col = mix(col, skyCheap(R) * skyF + blk, fres * 0.8); alpha = max(alpha, fres * 0.8); }
    if (prm.z == 19.0) { vec3 H = normalize(V + uLightDir); col += radiance * sh * D_GGX(sat(dot(N, H)), 0.08) * 0.02; }
    if (prm.z == 26.0) { vec2 w = vec2(vWorld.x + vWorld.z, vWorld.y) * 0.5; vec4 a = texture(tAlbedo, vec3(w + vec2(uAnimTime * 0.05, uAnimTime * 0.11), float(layer))), b = texture(tAlbedo, vec3(w * 1.4 - vec2(uAnimTime * 0.09, uAnimTime * 0.04), float(layer))); col = toLin((a.rgb + b.rgb) * 0.5) * 3.6; alpha = 0.8; }
    col = aerial(col, vWorld);
    oColor = vec4(col, alpha);
    oNormal = vec4(N * 0.5 + 0.5, 1.0);
    return;
  }
#endif
  col = aerial(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(N * 0.5 + 0.5, rough * 0.5);
}`,
  entityFrag: `
#define SKY_BEHIND
uniform sampler2D tSkyHalf; uniform vec2 uRes;
${GLSL_SHADOW}
float vLightSkyFog;
${GLSL_PR_COMMON}
void main(){
  dissolveCheck();
  vLightSkyFog = smoothstep(0.0, 0.5, vLight.x);
  Skin s = skin(vUV, 0.0);
  float shell = vFx.z;
  if (shell > 0.5) {
    // fur shells: ever sparser tufts floating above the skin
    float n = hash13(floor(vec3(vUV * 46.0, vSeed * 13.0 + dot(vNormal, vec3(3.0, 7.0, 11.0)))));
    if (n < 0.28 + shell * 0.17) discard;
    s.col *= 0.86 + shell * 0.1;
  }
  if (s.alpha < 0.3) discard;
  vec3 V = normalize(uCamPos - vWorld); float dist = length(uCamPos - vWorld);
  vec3 N = normalize(vNormal);
  // surface relief from the pattern height
  vec3 dpx = dFdx(vWorld), dpy = dFdy(vWorld); float hx = dFdx(s.height), hy = dFdy(s.height);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);
  if (!HASBIT(16)) N = normalize(abs(det) * N - sign(det) * (hx * r1 + hy * r2) * 0.018);
  // bevel the box edges so rigs read as soft forms
  vec3 albedo = toLin(s.col);
  float sky01 = smoothstep(0.02, 0.42, vLight.x);
  float sh = sunShadow(vWorld, normalize(vNormal), dist, 1.0) * sky01;
  vec3 col = shadeSurface(albedo, N, V, uLightDir, s.rough, HASBIT(32) ? 0.9 : 0.0, sunRadiance()) * sh;
  vec3 hemi = mix(toLin(uAmbGround), toLin(uAmbSky), N.y * 0.5 + 0.5);
  vec2 e = min(vFaceUV, 1.0 - vFaceUV) * vFaceSize;
  float edgeAO = 0.72 + 0.28 * smoothstep(0.0, 0.14, min(e.x, e.y));
  col += albedo * (hemi * pow(vLight.x, 2.3) * 1.2 + pow(vLight.yzw, vec3(2.35)) * 2.5 + 0.006) * edgeAO;
  float rim = pow(1.0 - sat(dot(N, V)), 3.0);
  if (HASBIT(4)) col += albedo * rim * (sunRadiance() * sh * 0.55 + toLin(uAmbSky) * pow(vLight.x, 2.0) * 0.9);
  else col += albedo * sunRadiance() * sh * pow(sat(dot(-V, uLightDir)), 4.0) * 0.18;
  if (HASBIT(32)) col += skyCheap(reflect(-V, N)) * albedo * 0.5 * vLight.x;
  col += albedo * s.emis * 4.2;
  col = mix(col, vec3(0.9, 0.05, 0.02), vFx.x * 0.55);
  col = aerial(col, vWorld);
  oColor = vec4(col, 1.0);
  oNormal = vec4(N * 0.5 + 0.5, s.rough * 0.5);
}`,
  spriteFrag: `
float vLightSkyFog;
${GLSL_PR_COMMON}
void main(){
  vLightSkyFog = 1.0;
  float m = shapeMask(vUv, vShape);
  if (m < 0.01) discard;
  vec3 c = toLin(vCol.rgb);
#ifdef ADDITIVE
  float boost = vShape == 2 ? 4.5 : vShape == 1 ? 5.0 : vShape == 10 ? 2.2 : 3.0;
  if (vShape == 2) c = mix(c, vec3(1.0, 0.85, 0.5), sat(1.0 - length((vUv - vec2(0.5, 0.35)) * 3.2)));
  oColor = vec4(c * boost, m * vCol.a);
#else
  vec3 light = toLin(uAmbSky) * 1.3 + toLin(uSunColor) * 1.4 * vLit;
  light *= mix(0.08, 1.0, sat(vLit * 1.2));
  c *= light + 0.03;
  float soft = vShape == 0 ? 0.65 : 1.0;
  oColor = vec4(c, m * vCol.a * soft);
#endif
  oNormal = vec4(0.5, 1.0, 0.5, 1.0);
}`,
  skyFrag: `
uniform sampler2D tSkyHalf;
vec3 moonSurface(vec2 p){ float r = length(p); float z = sqrt(max(0.0, 1.0 - r * r)); vec3 n = vec3(p, z); float a = vnoise(p * 3.3 + 5.0) * 0.6 + vnoise(p * 9.0) * 0.4; return vec3(0.85, 0.86, 0.9) * (0.62 + 0.45 * a) * (0.6 + 0.4 * z); }
void main(){
  vec3 d = viewDir(vUv);
  vec4 half_ = texture(tSkyHalf, vUv);
  vec3 col = half_.rgb;
  float clear = 1.0 - half_.a;
  if (uDim < 0.5) {
    vec3 s = discUV(d, uSunDir, 0.021);
    float rr = length(s.xy);
    if (s.z > 0.0 && uSunDir.y > -0.06) col += pow(uSunColor, vec3(2.2)) * (smoothstep(1.0, 0.82, rr) * 38.0 * (1.0 - 0.35 * sat(rr * rr)) + exp(-rr * 1.15) * 0.55) * clear * clear * uSunVis;
    vec3 m = discUV(d, uMoonDir, 0.019);
    if (m.z > 0.0 && uMoonDir.y > -0.06) {
      float r = length(m.xy);
      if (r < 1.0) { float z = sqrt(1.0 - r * r); float ph = uMoonPhase * 6.28318; float lit = smoothstep(-0.12, 0.12, m.x * sin(ph) + z * cos(ph)); col += moonSurface(m.xy) * (0.045 + lit * 0.95) * clear * uSunVis * smoothstep(1.0, 0.93, r); }
      col += vec3(0.25, 0.33, 0.5) * exp(-r * 0.75) * 0.045 * clear * uStars;
    }
    if (uStars > 0.01 && d.y > 0.0) {
      vec3 q = vec3(d.x * 0.82 - d.y * 0.57, d.x * 0.57 + d.y * 0.82, d.z);
      float band = exp(-q.y * q.y * 18.0);
      float neb = vnoise3(q * 7.0) * 0.6 + vnoise3(q * 19.0) * 0.4;
      col += vec3(0.011, 0.013, 0.022) * band * smoothstep(0.35, 0.85, neb) * uStars * clear;
      col += (starField(d, 0.085) + starField(d * 1.71 + 3.1, 0.05 + band * 0.12) * 0.5) * uStars * clear * smoothstep(0.0, 0.12, d.y) * 0.75;
    }
  } else if (uDim > 1.5) {
    col += (starField(d, 0.13) + starField(d * 1.93 + 5.0, 0.1) * 0.6) * (1.0 - uBossDark * 0.55);
  }
  if (uUnderwater > 0.5) col = pow(uFogColor, vec3(2.2));
  oColor = vec4(col, 1.0);
  ${SKY_END_NORMAL}
}`,
  beforeFrame(ctx, w, h) {
    const cam = ctx.camera;
    // temporal anti-aliasing jitter while playing; the film renderer supersamples instead
    this.jittered = false;
    if (!ctx.film && !ctx.noTAA) {
      this.frameNo = ((this.frameNo || 0) + 1) % 16;
      const jx = halton(this.frameNo + 1, 2) - 0.5, jy = halton(this.frameNo + 1, 3) - 0.5;
      this.saved = [cam.projectionMatrix.elements[8], cam.projectionMatrix.elements[9]];
      cam.projectionMatrix.elements[8] += jx * 2 / w; cam.projectionMatrix.elements[9] += jy * 2 / h;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      this.jittered = true;
    }
    U.uViewProj.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.uInvViewProj.value.copy(U.uViewProj.value).invert();
    U.uProj.value.copy(cam.projectionMatrix); U.uInvProj.value.copy(cam.projectionMatrixInverse);
    // sky and clouds at half resolution, before the main pass
    const sky = this.targets.get('skyHalf', Math.ceil(w / 2), Math.ceil(h / 2));
    this.uniforms.tSkyHalf = this.uniforms.tSkyHalf || uni(null);
    GFX.pass(this.skyHalfMat, sky);
    this.uniforms.tSkyHalf.value = sky.texture;
    if (ctx.world.dim === 0) GRASS.update(ctx.world, cam); else { GRASS.mesh.visible = false; GRASS.key = ''; }
  },
  afterOpaque(ctx) {
    if (GRASS.mesh.visible && ctx.quality !== 'low') { GFX.r.render(GRASS.scene, ctx.camera); }
  },
  buildPost() {
    this.uniforms.tSkyHalf = this.uniforms.tSkyHalf || uni(null);
    this.skyHalfMat = fsMat(PR_SKY_HALF, Object.assign({ tNoise: uni(noise3DTexture()) }, U));
    GRASS.init();
    this.grassMat = rawMat(GRASS_VERT, GRASS_FRAG, this.uniforms, { side: THREE.DoubleSide });
    GRASS.mesh.material = this.grassMat;
    const tex = () => uni(null), v2 = () => uni(new THREE.Vector2());
    this.pu = {
      ao: { tDepth: tex(), tNormal: tex(), uTexel: v2(), uRadius: uni(1.7), uInvProj: U.uInvProj, uProj: U.uProj, uView: U.uView },
      rays: Object.assign({ tDepth: tex() }, U),
      comp: Object.assign({ tColor: tex(), tDepth: tex(), tAO: tex(), tRays: tex(), uAoTexel: v2(), uRayAmt: uni(1) }, U),
      lum: { tColor: tex(), uFirst: uni(1), uTexel: v2() },
      adapt: { tCur: tex(), tPrev: tex(), uBlend: uni(1) },
      down: { tColor: tex(), uTexel: v2(), uFirst: uni(1) },
      up: { tColor: tex(), uTexel: v2(), uWeight: uni(1) },
      taa: { tColor: tex(), tHistory: tex(), tDepth: tex(), uTexel: v2(), uPrevViewProj: U.uPrevViewProj, uInvViewProj: U.uInvViewProj, uViewProj: U.uViewProj, uView: U.uView, uProj: U.uProj, uInvProj: U.uInvProj, uInvView: U.uInvView, uCamPos: U.uCamPos, uReset: uni(1) },
      final: { tColor: tex(), tBloom: tex(), tLum: tex(), uBloom: uni(0.055), uExposureScale: uni(1), uTimeF: uni(0), uHurt: uni(0), uUnder: uni(0), uTexel: v2() },
    };
    const m = this.pm = {
      ao: fsMat(PR_AO_FS, this.pu.ao), rays: fsMat(PR_RAYS_FS, this.pu.rays), comp: fsMat(PR_COMPOSE_FS, this.pu.comp),
      lum: fsMat(PR_LUM_FS, this.pu.lum), adapt: fsMat(PR_ADAPT_FS, this.pu.adapt), down: fsMat(PR_DOWN_FS, this.pu.down),
      up: fsMat(PR_UP_FS, this.pu.up, { blending: THREE.AdditiveBlending, transparent: true }), taa: fsMat(PR_TAA_FS, this.pu.taa), final: fsMat(PR_FINAL_FS, this.pu.final),
    };
    this.postMats = [this.skyHalfMat, ...Object.values(m)];
  },
  post(ctx, gb, out) {
    const T = this.targets, w = gb.width, h = gb.height, P = this.pu, M = this.pm;
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    const low = ctx.quality === 'low';
    const ao = T.get('ao', hw, hh);
    P.ao.tDepth.value = gb.depthTexture; P.ao.tNormal.value = gb.textures[1]; P.ao.uTexel.value.set(1 / w, 1 / h);
    if (!low) GFX.pass(M.ao, ao); else { GFX.r.setRenderTarget(ao); GFX.r.setClearColor(0xffffff, 1); GFX.r.clear(true, false, false); }
    const rays = T.get('rays', hw, hh);
    const sunUp = U.uLightDir.value.y;
    const rayAmt = ctx.world.dim === 0 ? (U.uUnderwater.value === 1 ? 0.55 : (0.055 + 0.16 * (1 - PH.smooth(0.1, 0.75, sunUp))) * U.uSunVis.value * PH.smooth(0.0, 0.12, U.uSunDir.value.y)) : 0;
    P.rays.tDepth.value = gb.depthTexture;
    if (rayAmt > 0.003 && U.uShadowOn.value > 0.5 && !low) GFX.pass(M.rays, rays); else { GFX.r.setRenderTarget(rays); GFX.r.setClearColor(0x000000, 1); GFX.r.clear(true, false, false); }
    let hdr = T.get('hdr', w, h);
    P.comp.tColor.value = gb.textures[0]; P.comp.tDepth.value = gb.depthTexture; P.comp.tAO.value = ao.texture; P.comp.tRays.value = rays.texture; P.comp.uAoTexel.value.set(1 / hw, 1 / hh); P.comp.uRayAmt.value = rayAmt;
    GFX.pass(M.comp, hdr);
    const live = !ctx.film && !ctx.noTAA;
    if (live) {
      this.flip = !this.flip;
      const histA = T.get('histA', w, h), histB = T.get('histB', w, h);
      const dst = this.flip ? histA : histB, src = this.flip ? histB : histA;
      P.taa.tColor.value = hdr.texture; P.taa.tHistory.value = src.texture; P.taa.tDepth.value = gb.depthTexture; P.taa.uTexel.value.set(1 / w, 1 / h);
      P.taa.uReset.value = (this.histKey !== w + 'x' + h || ctx.resetHistory) ? 1 : 0; this.histKey = w + 'x' + h;
      GFX.pass(M.taa, dst);
      hdr = dst;
      U.uPrevViewProj.value.copy(U.uViewProj.value);
    }
    // auto exposure: log-average luminance reduced to a single texel
    const l64 = T.get('l64', 64, 64), l16 = T.get('l16', 16, 16), l4 = T.get('l4', 4, 4), l1 = T.get('l1', 1, 1);
    P.lum.tColor.value = hdr.texture; P.lum.uFirst.value = 1; P.lum.uTexel.value.set(1 / 256, 1 / 256); GFX.pass(M.lum, l64);
    P.lum.uFirst.value = 0; P.lum.tColor.value = l64.texture; P.lum.uTexel.value.set(1 / 64, 1 / 64); GFX.pass(M.lum, l16);
    P.lum.tColor.value = l16.texture; P.lum.uTexel.value.set(1 / 16, 1 / 16); GFX.pass(M.lum, l4);
    P.lum.tColor.value = l4.texture; P.lum.uTexel.value.set(1 / 4, 1 / 4); GFX.pass(M.lum, l1);
    let lumTex = l1.texture;
    if (live) {
      this.eflip = !this.eflip;
      const ea = T.get('expA', 1, 1), eb = T.get('expB', 1, 1), dst = this.eflip ? ea : eb, src = this.eflip ? eb : ea;
      P.adapt.tCur.value = l1.texture; P.adapt.tPrev.value = src.texture; P.adapt.uBlend.value = this.expKey && !ctx.resetHistory ? 1 - Math.exp(-(ctx.dt || 0.016) * 2.2) : 1; this.expKey = 1;
      GFX.pass(M.adapt, dst); lumTex = dst.texture;
    }
    // bloom pyramid
    const levels = [];
    let src = hdr, sw = w, sh = h;
    for (let i = 0; i < 6; i++) {
      const lw = Math.max(2, sw >> 1), lh = Math.max(2, sh >> 1);
      const t = T.get('b' + i, lw, lh);
      P.down.tColor.value = src.texture; P.down.uTexel.value.set(1 / sw, 1 / sh); P.down.uFirst.value = i === 0 ? 1 : 0;
      GFX.pass(M.down, t);
      levels.push(t); src = t; sw = lw; sh = lh;
    }
    for (let i = levels.length - 1; i > 0; i--) {
      P.up.tColor.value = levels[i].texture; P.up.uTexel.value.set(1 / levels[i].width, 1 / levels[i].height); P.up.uWeight.value = 0.85;
      GFX.pass(M.up, levels[i - 1]);
    }
    P.final.tColor.value = hdr.texture; P.final.tBloom.value = levels[0].texture; P.final.tLum.value = lumTex;
    P.final.uTimeF.value = ctx.time; P.final.uHurt.value = ctx.hurt || 0; P.final.uUnder.value = U.uUnderwater.value === 1 ? 1 : 0;
    P.final.uExposureScale.value = ctx.world.dim === 1 ? 0.95 : ctx.world.dim === 2 ? 1.1 : 1.0;
    P.final.uBloom.value = U.uUnderwater.value === 1 ? 0.12 : 0.055;
    if (ctx.film && (ctx.outW || ctx.w) < w) {
      // supersampled: tone map at full resolution, then filter down
      const ldr = T.get('ldr', w, h, { type: THREE.UnsignedByteType });
      GFX.pass(M.final, ldr);
      if (!this.dsMat) { this.dsU = { tColor: uni(null), uTexel: uni(new THREE.Vector2()) }; this.dsMat = fsMat(`uniform sampler2D tColor; uniform vec2 uTexel; out vec4 o; void main(){ vec3 c = vec3(0.0); float ws = 0.0; for (int y = -1 + uZero; y <= 1; y++) for (int x = -1 + uZero; x <= 1; x++){ float wt = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); c += textureLod(tColor, vUv + vec2(x, y) * uTexel * 0.5, 0.0).rgb * wt; ws += wt; } o = vec4(c / ws, 1.0); }`, this.dsU); }
      this.dsU.tColor.value = ldr.texture; this.dsU.uTexel.value.set(1 / (ctx.outW || ctx.w), 1 / (ctx.outH || ctx.h));
      GFX.pass(this.dsMat, out);
    } else GFX.pass(M.final, out);
    if (this.jittered) {
      const cam = ctx.camera;
      cam.projectionMatrix.elements[8] = this.saved[0]; cam.projectionMatrix.elements[9] = this.saved[1];
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      U.uViewProj.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uInvViewProj.value.copy(U.uViewProj.value).invert();
    }
  },
});
