// ───────────────────────── the prism, the sunbeam and the fan ─────────────────────────
const PRISM = { c: [0, 170, 0], half: 55, rin: 64 / (2 * Math.sqrt(3)) };

// Face normals and the sunbeam for a glass and a prism turn. Azimuth as everywhere: atan2(x, -z).
function prismFrame(glassIndex = FILM_GLASS, turn = 0) {
  const fan = computeFan(glassIndex, turn);
  // direction the sunlight travels, horizontal part: chosen so the exit fan lands on the slices
  const base = tracePrism(sellmeier(GLASSES[glassIndex], REF_NM), fan.i0).deviation;
  const anchor = computeFan(FILM_GLASS, 0).azimuth(REF_NM);
  const inAz = anchor - base;
  const toSun = inAz + Math.PI;
  const dirAz = (a) => [Math.sin(a), 0, -Math.cos(a)];
  const a1 = toSun + fan.i0 + turn;
  const normals = [dirAz(a1), dirAz(a1 - TAU * 2 / 3), dirAz(a1 - TAU / 3)];
  const ce = Math.cos(SUN_ELEV), se = Math.sin(SUN_ELEV);
  const h = dirAz(inAz);
  return {
    fan, normals, h,
    inDir: [h[0] * ce, -se, h[2] * ce],
    toSun: [-h[0] * ce, se, -h[2] * ce],
  };
}
const FILM_FRAME = prismFrame();

const GLSL_PRISM = /* glsl */`
uniform vec3 uPN[3];
uniform vec3 uPC;
uniform float uRin;
uniform float uHalf;
uniform vec3 uGB;
uniform vec3 uGC;
uniform vec3 uInDir;
uniform vec3 uInH;
#define TANE ${Math.tan(SUN_ELEV).toFixed(8)}
#define BEAM_HALF ${(BEAM_W / 2).toFixed(1)}
float glassN(float nm){
  float l2 = nm * nm * 1e-6;
  return sqrt(1.0 + uGB.x * l2 / (l2 - uGC.x) + uGB.y * l2 / (l2 - uGC.y) + uGB.z * l2 / (l2 - uGC.z));
}
void facePlane(int i, out vec3 n, out float d){
  if (i < 3) { n = uPN[i]; d = uRin + dot(n, uPC); }
  else if (i == 3) { n = vec3(0.0, 1.0, 0.0); d = uPC.y + uHalf; }
  else { n = vec3(0.0, -1.0, 0.0); d = -(uPC.y - uHalf); }
}
bool hitPrism(vec3 ro, vec3 rd, out float tN, out float tF, out int fN, out int fF){
  tN = -1e9; tF = 1e9; fN = 0; fF = 0;
  for (int i = 0; i < 5; i++) {
    vec3 n; float d; facePlane(i, n, d);
    float den = dot(n, rd), s = d - dot(n, ro);
    if (abs(den) < 1e-7) { if (s < 0.0) return false; continue; }
    float t = s / den;
    if (den < 0.0) { if (t > tN) { tN = t; fN = i; } }
    else { if (t < tF) { tF = t; fF = i; } }
  }
  return tN < tF && tF > 0.0;
}
bool insidePrism(vec3 p){
  for (int i = 0; i < 5; i++) { vec3 n; float d; facePlane(i, n, d); if (dot(n, p) > d) return false; }
  return true;
}
// face normal with the edges ground to a small radius, so they catch the light
vec3 bevelNormal(int face, vec3 p){
  vec3 n; float d; facePlane(face, n, d);
  vec3 acc = n;
  for (int i = 0; i < 5; i++) {
    if (i == face) continue;
    vec3 m; float e; facePlane(i, m, e);
    float gap = e - dot(m, p);
    float w = 1.0 - clamp(gap / 0.9, 0.0, 1.0);
    acc += m * w * w * 0.9;
  }
  return normalize(acc);
}
// how brightly the incoming sunbeam of one wavelength reaches a point inside the glass
float litInside(vec3 p, float n){
  vec3 ne = uPN[0];
  vec3 d = refract(uInDir, ne, 1.0 / n);
  float den = dot(ne, d);
  float t = (uRin + dot(ne, uPC) - dot(ne, p)) / den;
  vec3 q = p + d * t;                        // back to the entry face
  if (t > 0.0) return 0.0;
  for (int i = 1; i < 5; i++) { vec3 m; float e; facePlane(i, m, e); if (dot(m, q) > e + 0.05) return 0.0; }
  vec3 rel = q - uPC;
  float s = dot(rel, uInH);
  float lat = dot(rel, vec3(-uInH.z, 0.0, uInH.x));
  float yy = rel.y + s * TANE;
  return smoothstep(BEAM_HALF + 1.0, BEAM_HALF - 1.0, abs(lat)) * smoothstep(uHalf + 1.0, uHalf - 3.0, abs(yy));
}
`;

const GLASS_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_PRISM}
uniform sampler2D uScene;
uniform float uBurstWide;
uniform float uTransitR;      // how close to the surface the dissolve begins (m)
uniform float uCalm;          // softer contrast while the lens turns fast inside the glass
uniform sampler2D uBack;
uniform samplerCube uEnv;
uniform mat4 uProjInv;
uniform mat4 uViewInv;
uniform mat4 uViewProj;
uniform vec3 uCam;
in vec2 vUv;
out vec4 fragColor;

float fresnel(float ci, float eta){
  // eta = n_incident / n_transmitted
  ci = clamp(abs(ci), 0.0, 1.0);
  float st2 = eta * eta * (1.0 - ci * ci);
  if (st2 >= 1.0) return 1.0;
  float ct = sqrt(1.0 - st2);
  float rs = (eta * ci - ct) / (eta * ci + ct);
  float rp = (eta * ct - ci) / (eta * ct + ci);
  return 0.5 * (rs * rs + rp * rp);
}
vec3 backdrop(vec3 p, vec3 dir){
  vec3 env = textureLod(uEnv, dir, 0.0).rgb;
  vec4 c = uViewProj * vec4(p + dir * 1200.0, 1.0);
  if (c.w > 0.0) {
    vec2 uv = c.xy / c.w * 0.5 + 0.5;
    vec2 e = smoothstep(vec2(0.0), vec2(0.09), uv) * smoothstep(vec2(1.0), vec2(0.91), uv);
    if (e.x * e.y > 0.0) env = mix(env, textureLod(uBack, uv, 0.0).rgb, e.x * e.y);
  }
  return env;
}
// carry a ray through the glass until it escapes; returns the light it finds outside
float escape(inout vec3 p, inout vec3 d, float n, out float len, out vec3 col){
  len = 0.0; col = vec3(0.0);
  float through = 1.0;
  vec3 gathered = vec3(0.0);
  for (int b = 0; b < 4; b++) {
    float tN, tF; int fN, fF;
    hitPrism(p, d, tN, tF, fN, fF);
    p += d * max(tF, 0.0); len += max(tF, 0.0);
    vec3 nn = bevelNormal(fF, p);
    float ci = dot(d, nn);
    vec3 out_ = refract(d, -nn, n);
    float F = ci > 0.0 ? fresnel(ci, n) : 0.0;
    if (dot(out_, out_) > 0.5 && F < 0.999) {
      gathered += backdrop(p, normalize(out_)) * through * (1.0 - F);
      through *= F;
      if (through < 0.03) break;
    }
    d = reflect(d, nn);
    p += d * 0.02;
  }
  col = gathered + textureLod(uEnv, d, 0.0).rgb * through * 0.6;
  return through;
}
float edgeness(int face, vec3 p){
  float m = 1e9;
  for (int i = 0; i < 5; i++) { if (i == face) continue; vec3 n; float d; facePlane(i, n, d); m = min(m, d - dot(n, p)); }
  return m;
}
float caustic(vec2 p, float t){
  float a = noiseT(p * 0.061 + vec2(t * 0.011, -t * 0.007)).r;
  float b = noiseT(p * 0.083 - vec2(t * 0.008, t * 0.013) + 0.4).g;
  return pow(sat(1.0 - abs(a - b) * 3.4), 6.0);
}
// Sunlight inside the crystal. A white beam strikes one point of the entry face and
// splits there: a floor of continuous spectrum and a burst of single-colour rays. The
// burst is drawn about 20 times wider than SF11 really spreads inside the glass, so it
// can be seen; the angles outside the prism are the true ones.
const vec3 SPEC[7] = vec3[7](vec3(1.0,0.015,0.01), vec3(1.0,0.22,0.0), vec3(0.95,0.70,0.0), vec3(0.01,0.90,0.08), vec3(0.0,0.36,1.0), vec3(0.12,0.04,1.0), vec3(0.55,0.0,0.90));
vec3 spectrum(float u){
  float f = clamp(u, 0.0, 1.0) * 6.0;
  int i = int(min(floor(f), 5.0));
  return mix(SPEC[i], SPEC[i + 1], smoothstep(0.2, 0.8, f - float(i)));
}
vec3 burstOrigin(){
  vec3 ne = uPN[0];
  return uPC + ne * (uRin - 0.4) + vec3(-ne.z, 0.0, ne.x) * -17.0;
}
vec3 burst(vec3 p, vec3 d, float len, float wm){
  vec3 O = burstOrigin();
  vec3 dm = refract(uInDir, uPN[0], 1.0 / glassN(520.0));
  float azC = atan(dm.x, -dm.z);
  const float SPREAD = 1.55;
  vec3 acc = vec3(0.0);
  vec3 w0 = p - O;
  // the floor of the fan, a few metres under the flight path
  if (abs(d.y) > 1e-4) {
    float t = (-3.0 - w0.y) / d.y;
    if (t > 0.0 && t < len) {
      vec2 r = w0.xz + d.xz * t;
      float sR = length(r);
      float da = atan(r.x, -r.y) - azC;
      da -= 6.2831853 * floor(da / 6.2831853 + 0.5);
      float u = da / SPREAD + 0.5;
      float edge = smoothstep(-0.03, 0.07, u) * smoothstep(1.03, 0.93, u);
      if (edge > 0.0) {
        float l1 = noiseT(vec2(u * 0.93, sR * 0.0016 - uTime * 0.02)).r;
        float l2 = noiseT(vec2(u * 3.1 + 0.37, sR * 0.004 - uTime * 0.05)).g;
        float lines = pow(sat(l1 * 0.55 + l2 * 0.65), 4.0);
        float seg = 0.62 + 0.38 * smoothstep(0.1, 0.6, abs(fract(u * 7.0) - 0.5) * 2.0 - 0.0);
        acc += spectrum(u) * edge * (0.30 + 2.2 * lines) * (1.45 - seg * 0.6) * smoothstep(0.5, 6.0, t)
             * smoothstep(0.5, 5.0, sR) / (1.0 + sR / 55.0);
      }
    }
  }
  // single rays, each one colour, leaving the same point at many heights
  for (int i = 0; i < 49; i++) {
    float fi = float(i);
    float u = (fi + 0.5) / 49.0;
    float h = fract(fi * 0.618034 + 0.21), g2 = fract(fi * 0.381966 * 3.0 + 0.57);
    float az = azC + (u - 0.5) * SPREAD + (g2 - 0.5) * 0.03;
    float el = (h - 0.46) * 0.95;
    vec3 dk = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
    float b = dot(d, dk), dd = dot(d, w0), e = dot(dk, w0);
    float den = max(1.0 - b * b, 2e-3);
    float t = clamp((b * e - dd) / den, 0.0, len);
    float sR = max(dot(w0 + d * t, dk), 0.0);
    t = clamp(dot(dk * sR - w0, d), 0.0, len);
    vec3 diff = w0 + d * t - dk * sR;
    float wd = (0.07 + sR * (0.0035 + 0.0065 * g2 * g2)) * wm;
    float x2 = dot(diff, diff) / (wd * wd);
    if (x2 > 90.0) continue;
    float core = exp(-x2) + 0.13 * exp(-x2 * 0.07);
    float graze = min(inversesqrt(den), 2.6);
    float flick = 0.45 + 1.3 * noiseT(vec2(fi * 0.071, sR * 0.006 - uTime * 0.16)).r;
    acc += spectrum(u) * core * graze * flick * smoothstep(0.4, 4.0, t) * smoothstep(0.0, 3.0, sR) * 1.9 / (1.0 + sR / 70.0);
  }
  return acc;
}
// the film of split light the lens passes through at the surface; it depends only on the ray
vec3 transit(vec3 b, vec3 rd){
  float z = max(-dot(rd, uViewInv[2].xyz), 0.2);
  vec2 q = vec2(dot(rd, uViewInv[0].xyz), dot(rd, uViewInv[1].xyz)) / z;
  float su = 0.5 + 1.05 * q.x + 0.30 * q.y;
  float st = noiseT(vec2(su * 2.4, q.y * 0.22 - uTime * 0.25)).r;
  float st2 = noiseT(vec2(su * 8.0 + 0.3, q.y * 0.5 + uTime * 0.2)).g;
  vec3 wash = spectrum(su) * (0.40 + 0.9 * st * st + 0.8 * st2 * st2 * st2);
  return mix(b, wash, 0.66 * smoothstep(-0.3, 0.05, su) * smoothstep(1.3, 0.95, su));
}

void main(){
  vec4 back = texelFetch(uBack, ivec2(gl_FragCoord.xy), 0);
  vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
  vec3 rd = normalize((uViewInv * vec4(v.xyz / v.w, 0.0)).xyz);
  vec3 ro = uCam;
  float tN, tF; int fN, fF;
  fragColor = back;
  // how far the lens is from the surface: 0 as it passes through, 1 well clear of it
  float sd = -1e9;
  for (int i = 0; i < 5; i++) { vec3 n; float d; facePlane(i, n, d); sd = max(sd, dot(n, ro) - d); }
  float prox = smoothstep(0.0, uTransitR, abs(sd));
  bool hit = hitPrism(ro, rd, tN, tF, fN, fF);
  float sceneD = texelFetch(uScene, ivec2(gl_FragCoord.xy), 0).a;
  bool inside = hit && tN < 0.0;
  if (!hit || (!inside && tN > sceneD)) {
    if (prox < 1.0) fragColor = vec4(mix(transit(back.rgb, rd), back.rgb, prox), back.a);
    return;
  }

  float j = fract(ign(gl_FragCoord.xy) + uSeed * 3.17);
  vec3 lam = vec3(645.0, 545.0, 460.0) + (fract(vec3(j, j + 0.37, j + 0.71)) - 0.5) * vec3(55.0, 60.0, 50.0);
  vec3 col = vec3(0.0);
  float dist = inside ? 2.0 : tN;

  if (!inside) {
    vec3 p = ro + rd * tN;
    vec3 nn = bevelNormal(fN, p);
    float ci = -dot(rd, nn);
    if (ci < 0.0) { nn = -nn; ci = -ci; }
    float F = fresnel(ci, 1.0 / glassN(545.0));
    vec3 R = reflect(rd, nn);
    vec3 refl = textureLod(uEnv, R, 0.0).rgb;
    float s = max(dot(R, uSunDir), 0.0);
    refl += vec3(1.0, 0.88, 0.68) * (pow(s, 9000.0) * 34.0 + pow(s, 400.0) * 1.4 + pow(s, 30.0) * 0.10);
    vec3 trans = vec3(0.0);
    for (int c = 0; c < 3; c++) {
      float n = glassN(lam[c]);
      vec3 d = refract(rd, nn, 1.0 / n);
      vec3 q = p + d * 0.02;
      float len; vec3 lc;
      escape(q, d, n, len, lc);
      trans[c] = lc[c] * exp(-len * (c == 2 ? 0.0016 : 0.0006));
    }
    vec3 dm = refract(rd, nn, 1.0 / glassN(545.0));
    float m0, m1; int mf0, mf1;
    hitPrism(p + dm * 0.02, dm, m0, m1, mf0, mf1);
    vec3 innerCol = burst(p + dm * 0.02, dm, m1, 3.4 * mix(1.0, uBurstWide, 0.6)) * 0.92;
    // where the white beam lands on the far wall of the entry face
    vec3 toO = burstOrigin() - p;
    float al = max(dot(toO, dm), 0.0);
    vec3 off = toO - dm * al;
    float o2 = dot(off, off);
    innerCol += vec3(1.0, 0.92, 0.78) * (exp(-o2 / 9.0) * 3.4 + exp(-o2 / 110.0) * 0.55) * smoothstep(0.0, 3.0, al);
    F = clamp(F * 1.7 + 0.035, 0.0, 1.0);
    col = refl * F + trans * (1.0 - F);
    // flint is faintly tinted, which also keeps the solid readable against the cloud
    col *= mix(vec3(0.70, 0.86, 0.97), vec3(0.88, 0.96, 1.0), ci);
    col += vec3(0.004, 0.022, 0.050) * (1.0 - ci);
    // Looking in from the fan: every wavelength leaves the glass at its own angle, so each
    // part of the crystal sends the eye a different colour of the sun. The spectrum lies
    // across the whole solid and slides as the lens moves.
    {
      float camAz = atan(uCam.x - uPC.x, -(uCam.z - uPC.z));
      float inFan = smoothstep(0.55, 0.20, abs(camAz - 0.5 * (uEdgeAz[0] + uEdgeAz[7])));
      if (inFan > 0.0) {
        vec2 toC = normalize(uPC.xz - uCam.xz + 1e-5);
        vec2 sd = vec2(toC.y, -toC.x);
        float lat = dot(p.xz - uPC.xz, sd), up = p.y - uPC.y;
        float su = 0.5 + lat / 52.0 + up * 0.0016;
        float st = noiseT(vec2(su * 2.9, up * 0.0042 - uTime * 0.03)).r;
        float st2 = noiseT(vec2(su * 9.0 + 0.3, up * 0.011 + uTime * 0.02)).g;
        float seen = smoothstep(-0.22, 0.04, su) * smoothstep(1.22, 0.96, su) * (0.62 + 0.38 * exp(-up * up / 1700.0)) * inFan;
        col = mix(col, spectrum(su) * (0.55 + 1.0 * st * st + 0.9 * st2 * st2 * st2), 0.88 * seen);
      }
    }
    // the rays take the place of what is behind them, so they stay coloured against bright cloud
    col = col / (1.0 + 0.75 * max(innerCol.r, max(innerCol.g, innerCol.b))) + innerCol;
    // ground edges catch sky and sun in a thin bright line
    float eg = edgeness(fN, p);
    float line = exp(-eg * eg * 3.0) + exp(-eg * 0.9) * 0.22;
    col += (vec3(0.55, 0.78, 1.05) * 0.55 + textureLod(uEnv, reflect(rd, bevelNormal(fN, p)), 0.0).rgb * 0.5) * line * 0.75;
    // light striking the faces: soft glare and filaments of caustic
    vec3 t1 = normalize(cross(vec3(0.0, 1.0, 0.0), nn));
    vec2 fp = vec2(dot(p - uPC, t1), p.y - uPC.y);
    if (fN == 0) {
      float lit = litInside(p - uPN[0] * 0.15, glassN(550.0));
      float ca = caustic(fp * 0.45, uTime);
      col += vec3(1.0, 0.82, 0.52) * lit * (0.07 + ca * ca * ca * 0.22);
      vec3 rb = p - uPC - uPN[0] * uRin;
      vec3 perp = rb - uInDir * dot(rb, uInDir);
      float hot = dot(perp, perp);
      col += vec3(1.0, 0.92, 0.76) * (exp(-hot / 45.0) * 3.2 + exp(-hot / 420.0) * 0.5);
    } else if (fN == 1) {
      vec3 acc = vec3(0.0), norm = vec3(0.0);
      for (int k = 0; k < 7; k++) {
        float nm = 400.0 + float(k) * 45.0;
        vec3 wc = clamp(vec3(abs(float(k) - 5.2) < 2.4 ? 1.0 - abs(float(k) - 5.2) / 2.4 : 0.0,
                             1.0 - abs(float(k) - 3.0) / 2.2,
                             1.0 - abs(float(k) - 1.0) / 2.2), 0.0, 1.0);
        wc.r += k == 0 ? 0.45 : 0.0;
        float lit = litInside(p - uPN[1] * 0.15, glassN(nm));
        float ca = caustic(fp + vec2(float(k) * 1.15, float(k) * 0.35), uTime * 1.2);
        acc += wc * lit * (0.10 + ca * 1.5);
        norm += wc;
      }
      col += acc / max(norm, vec3(0.5)) * 1.9;
    }
  } else {
    // flying through the glass. The view is bent as if looking in through the face the
    // lens is nearest to, so nothing jumps as it crosses the surface.
    vec3 rel = ro - uPC;
    float dBase = max(uRin - dot(uPN[2], rel), 0.0), dEntry = max(uRin - dot(uPN[0], rel), 0.0);
    float w = dBase / max(dBase + dEntry, 1e-3);
    vec3 face = normalize(mix(uPN[2], uPN[0], smoothstep(0.1, 0.9, w)));
    float facing = smoothstep(0.0, 0.45, -dot(rd, face));
    float a0, a1; int b0, b1;
    float colr[3];
    for (int c = 0; c < 3; c++) {
      float mid = glassN(545.0);
      float n = mid + (glassN(lam[c]) - mid) * 3.0;
      vec3 d = normalize(mix(rd, refract(rd, face, 1.0 / n), facing));
      vec3 p = ro;
      float len; vec3 lc;
      escape(p, d, n, len, lc);
      colr[c] = mix(lc[c], min(lc[c], 1.4), uCalm) * exp(-len * 0.0012);
    }
    // deeper in the crystal the lens exposes for the beam: the world sinks to sapphire
    float deep = smoothstep(0.0, 7.0, min(min(min(dBase, dEntry), uRin - dot(uPN[1], rel)), uHalf - abs(rel.y)));
    col = vec3(colr[0], colr[1], colr[2]) * mix(vec3(0.82, 0.92, 1.0), mix(vec3(0.055, 0.13, 0.42), vec3(0.15, 0.26, 0.62), uCalm), deep);
    col += vec3(0.002, 0.006, 0.030) * deep;
    vec3 dm = normalize(mix(rd, refract(rd, face, 1.0 / glassN(545.0)), facing));
    hitPrism(ro, dm, a0, a1, b0, b1);
    vec3 light = burst(ro, dm, a1, uBurstWide);
    // soft shoulder, so rays stay saturated where they pile up
    light = light / (1.0 + max(light.r, max(light.g, light.b)) * 0.22);
    col += light * 1.25 * (0.25 + 0.75 * deep) * (1.0 - 0.28 * uCalm);
    // the white beam arriving
    vec3 toO = burstOrigin() - ro;
    float dO = length(toO);
    float cs = max(dot(dm, toO / max(dO, 1e-3)), 0.0);
    float sun = pow(cs, 20000.0) * 14.0 + pow(cs, 1500.0) * 2.2 + pow(cs, 90.0) * 0.35;
    col += vec3(1.0, 0.93, 0.82) * sun * deep * smoothstep(1.0, 8.0, dO);
    vec3 ex = ro + dm * a1;
    vec3 en = bevelNormal(b1, ex);
    float eg = edgeness(b1, ex);
    col += vec3(0.45, 0.70, 1.1) * (exp(-eg * eg * 2.0) * 0.6 + exp(-eg * 0.8) * 0.12);
  }
  // Passing through the surface: from either side the glass opens into the same film of
  // split light, so the crossing never cuts from one picture to another.
  if (prox < 1.0) {
    vec3 from = inside ? ro : ro + rd * tN;
    float h0, h1; int g0, g1;
    hitPrism(from + rd * 0.002, rd, h0, h1, g0, g1);
    vec3 rays = burst(from, rd, max(h1, 0.0), uBurstWide);
    rays /= 1.0 + max(rays.r, max(rays.g, rays.b)) * 0.22;
    col = mix(transit(back.rgb, rd) + rays, col, prox);
  }
  col = min(max(col, vec3(0.0)), vec3(400.0));
  fragColor = vec4(col, mix(back.a, min(back.a, dist), prox));
}
`;

// light scattered by the slightly hazy air along the beam and the fan
const BEAM_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_PRISM}
uniform sampler2D uScene;
uniform mat4 uProjInv;
uniform mat4 uViewInv;
uniform vec3 uCam;
uniform float uMode;     // 0: everything not in front of the glass, 1: only in front of it
uniform float uFanLo;
uniform float uFanHi;
uniform float uBeamGain;
uniform float uFanGain;
in vec2 vUv;
out vec4 fragColor;
bool slab(float ro, float rd, float lo, float hi, inout float t0, inout float t1){
  if (abs(rd) < 1e-7) return ro >= lo && ro <= hi;
  float a = (lo - ro) / rd, b = (hi - ro) / rd;
  t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b));
  return t0 < t1;
}
void main(){
  float cover = 0.0;
  vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
  vec3 rd = normalize((uViewInv * vec4(v.xyz / v.w, 0.0)).xyz);
  vec3 ro = uCam;
  float sceneD = texelFetch(uScene, ivec2(gl_FragCoord.xy), 0).a;
  float pN, pF; int fN, fF;
  bool hp = hitPrism(ro, rd, pN, pF, fN, fF) && max(pN, 0.0) < sceneD;
  float lo = 0.0, hi = min(sceneD, 6000.0);
  if (uMode > 0.5) { if (!hp) discard; hi = max(pN, 0.0); }
  else if (hp) lo = pF;
  if (hi <= lo) discard;
  float j = fract(ign(gl_FragCoord.xy) + uSeed * 1.618);
  vec3 acc = vec3(0.0);
  // ── the incoming white shaft ──
  {
    vec3 rel = ro - uPC;
    vec3 side = vec3(-uInH.z, 0.0, uInH.x);
    vec3 o = vec3(dot(rel, uInH), dot(rel, side), rel.y + dot(rel, uInH) * TANE);
    vec3 d = vec3(dot(rd, uInH), dot(rd, side), rd.y + dot(rd, uInH) * TANE);
    float t0 = lo, t1 = hi;
    if (slab(o.x, d.x, -2600.0, 30.0, t0, t1) && slab(o.y, d.y, -BEAM_HALF - 5.0, BEAM_HALF + 5.0, t0, t1) && slab(o.z, d.z, -uHalf - 6.0, uHalf + 6.0, t0, t1)) {
      const int N = 20;
      float dt = (t1 - t0) / float(N);
      float sum = 0.0;
      for (int i = 0; i < N; i++) {
        float t = t0 + (float(i) + j) * dt;
        vec3 q = o + d * t;
        vec3 p = ro + rd * t;
        if (q.x > -60.0 && insidePrism(p)) continue;
        if (q.x > 0.0 && dot(p - uPC, uPN[0]) < uRin) continue;
        float w = smoothstep(BEAM_HALF + 4.0, BEAM_HALF - 8.0, abs(q.y)) * exp(-pow(abs(q.z) / (uHalf * 0.78), 4.0));
        // rays within the ray, and dust drifting slowly through the light
        float n = noiseT(vec2(q.z * 0.0125 + q.y * 0.004, q.y * 0.019 + 0.3)).r;
        float n1 = noiseT(vec2(q.z * 0.047 - q.y * 0.011, q.y * 0.051)).g;
        float n2 = noiseT(vec2(q.x * 0.0042 - uTime * 0.045, q.y * 0.03 + q.z * 0.02)).g;
        sum += w * (0.12 + 3.6 * pow(n, 3.5) + 2.2 * pow(n1, 4.0) + 0.5 * n2) * smoothstep(-2600.0, -500.0, q.x);
      }
      float mu = dot(rd, -uInDir);
      float phase = 0.8 + 1.6 * pow(sat(mu), 6.0);
      acc += vec3(1.0, 0.82, 0.52) * sum * dt * 0.040 * phase * uBeamGain;
    }
    // the hard white heart of the shaft, integrated exactly so it stays crisp
    vec2 A = vec2(o.y / 6.5, o.z / 10.5), B = vec2(d.y / 6.5, d.z / 10.5);
    float bb = max(dot(B, B), 1e-8);
    float tc = clamp(-dot(A, B) / bb, lo, hi);
    float x = o.x + d.x * tc;
    if (x < -16.0 && x > -2600.0) {
      vec2 e = A + B * tc;
      float e2 = dot(e, e);
      float path = min(1.7725 / sqrt(bb), 46.0);
      float dust = 0.65 + 0.7 * noiseT(vec2(x * 0.0037 - uTime * 0.045, e.x * 0.11 + 0.5)).g;
      // close to the lens the shaft thins out, so it never floods the frame
      float fade = smoothstep(-2600.0, -600.0, x) * smoothstep(-16.0, -30.0, x) * (0.16 + 0.84 * smoothstep(90.0, 560.0, tc));
      acc += (vec3(1.0, 0.94, 0.82) * exp(-e2 * e2 * 0.7) * 0.34 + vec3(1.0, 0.74, 0.40) * exp(-e2 / 7.0) * 0.030) * path * (0.55 + 0.45 * dust) * fade * uBeamGain;
    }
  }
  // ── the coloured fan ──
  {
    float t0 = lo, t1 = min(hi, 3500.0);
    bool ok = slab(ro.y, rd.y, -30.0, 232.0, t0, t1);
    float a0 = uFanLo - 0.02, a1 = uFanHi + 0.02;
    vec2 n0 = vec2(-cos(a0), -sin(a0)), n1 = vec2(cos(a1), sin(a1));
    float den, s;
    den = dot(n0, rd.xz); s = -dot(n0, ro.xz) + 14.0;
    if (abs(den) > 1e-7) { float t = s / den; if (den > 0.0) t1 = min(t1, t); else t0 = max(t0, t); } else if (s < 0.0) ok = false;
    den = dot(n1, rd.xz); s = -dot(n1, ro.xz) + 14.0;
    if (abs(den) > 1e-7) { float t = s / den; if (den > 0.0) t1 = min(t1, t); else t0 = max(t0, t); } else if (s < 0.0) ok = false;
    float qa = dot(rd.xz, rd.xz), qb = dot(ro.xz, rd.xz), qc = dot(ro.xz, ro.xz) - 1900.0 * 1900.0;
    float disc = qb * qb - qa * qc;
    if (disc <= 0.0) ok = false;
    else { float sq = sqrt(disc); t0 = max(t0, (-qb - sq) / qa); t1 = min(t1, (-qb + sq) / qa); }
    if (ok && t1 > t0) {
      const int N = 28;
      float dt = (t1 - t0) / float(N);
      vec3 sum = vec3(0.0);
      for (int i = 0; i < N; i++) {
        float t = t0 + (float(i) + j) * dt;
        vec3 p = ro + rd * t;
        float r = length(p.xz);
        if (r < 14.0) continue;
        if (r < 45.0 && insidePrism(p)) continue;
        if (dot(p - uPC, uPN[1]) < uRin - 1.0 && r < 80.0) continue;
        float yy = p.y - uPC.y + r * TANE;
        float w = smoothstep(uHalf + 7.0, uHalf - 12.0, abs(yy));
        if (w <= 0.0) continue;
        vec4 b = bandAt(p);
        if (b.a <= 0.0) continue;
        float az = atan(p.x, -p.z);
        float streak = noiseT(vec2(az * 23.0, yy * 0.018 - uTime * 0.008)).r;
        float grain = noiseT(vec2(r * 0.006 - uTime * 0.025, az * 9.0 + yy * 0.03)).g;
        float fall = 1.0 / (1.0 + r / 330.0) * smoothstep(14.0, 48.0, r) * smoothstep(1900.0, 650.0, r);
        vec3 hue = max(b.rgb - min(b.r, min(b.g, b.b)) * 0.84 * smoothstep(40.0, 200.0, r), 0.0) * 1.4;
        sum += hue * min(b.a * 1.6, 1.0) * w * fall * (0.25 + 1.9 * streak * streak + 0.35 * grain);
      }
      vec3 f = sum * dt * 0.019 * uFanGain;
      // a shoulder that keeps the hue where the line of sight runs the length of the fan
      float fm = max(f.r, max(f.g, f.b));
      acc += f / (1.0 + fm * 1.05) * 1.55;
      // lit haze also hides a little of what lies behind it, so the colour holds against bright cloud
      float thick = sat(uFanGain - 1.5);
      cover = min(0.55 + 0.22 * thick, fm * (0.62 + 0.30 * thick));
    }
  }
  fragColor = vec4(acc, cover);
}
`;

function makePrism(renderer) {
  const shared = {
    uPN: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
    uPC: { value: new THREE.Vector3(...PRISM.c) },
    uRin: { value: PRISM.rin },
    uHalf: { value: PRISM.half },
    uGB: { value: new THREE.Vector3() },
    uGC: { value: new THREE.Vector3() },
    uInDir: { value: new THREE.Vector3() },
    uInH: { value: new THREE.Vector3() },
    uProjInv: { value: new THREE.Matrix4() },
    uViewInv: { value: new THREE.Matrix4() },
    uViewProj: { value: new THREE.Matrix4() },
    uCam: { value: new THREE.Vector3() },
    uScene: { value: null },
  };
  const glassU = Object.assign({}, U, shared, { uBack: { value: null }, uEnv: { value: null }, uBurstWide: { value: 1 }, uTransitR: { value: 9 }, uCalm: { value: 0 } });
  const beamU = Object.assign({}, U, shared, {
    uMode: { value: 0 }, uFanLo: { value: EDGE_AZ[0] }, uFanHi: { value: EDGE_AZ[7] },
    uBeamGain: { value: 1 }, uFanGain: { value: 1 },
  });
  const glassMat = fsqMaterial(GLASS_FRAG, glassU, { blending: THREE.NoBlending });
  const beamMat = fsqMaterial(BEAM_FRAG, beamU, {
    transparent: true, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  let frame = null;
  const api = {
    uniforms: shared, glassU, beamU,
    get frame() { return frame; },
    setOptics(glassIndex, turn) {
      frame = prismFrame(glassIndex, turn);
      const g = GLASSES[glassIndex];
      shared.uGB.value.set(...g.B);
      shared.uGC.value.set(...g.C);
      for (let i = 0; i < 3; i++) shared.uPN.value[i].set(...frame.normals[i]);
      shared.uInDir.value.set(...frame.inDir);
      shared.uInH.value.set(...frame.h);
      U.uSunDir.value.set(...frame.toSun);
      let lo = 1e9, hi = -1e9;
      for (let nm = 380; nm <= 700; nm += 5) { const a = frame.fan.azimuth(nm); if (Number.isFinite(a)) { lo = Math.min(lo, a); hi = Math.max(hi, a); } }
      beamU.uFanLo.value = Math.max(lo, -0.6); beamU.uFanHi.value = Math.min(hi, 0.6);
    },
    // paint: back -> front buffer with the glass in it
    render(camera, sceneTex, backTex, backTarget, outTarget) {
      shared.uProjInv.value.copy(camera.projectionMatrixInverse);
      shared.uViewInv.value.copy(camera.matrixWorld);
      shared.uViewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      shared.uCam.value.setFromMatrixPosition(camera.matrixWorld);
      shared.uScene.value = sceneTex;
      // light in the air behind the glass goes into the back buffer, so the glass bends it
      beamU.uMode.value = 0;
      drawFullscreen(renderer, beamMat, backTarget);
      glassU.uBack.value = backTex;
      drawFullscreen(renderer, glassMat, outTarget);
      beamU.uMode.value = 1;
      drawFullscreen(renderer, beamMat, outTarget);
    },
  };
  api.setOptics(FILM_GLASS, 0);
  return api;
}
