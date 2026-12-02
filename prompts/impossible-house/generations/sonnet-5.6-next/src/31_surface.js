// ---------------------------------------------------------------- the surface shader (all solid materials)
const SURFACE_VS = /* glsl */`
attribute vec4 aDat;
attribute vec2 aUv;
attribute vec3 aGI;
varying vec3 vWP, vN, vCol, vGI, vView, vObj;
varying vec4 vDat;
varying vec2 vUv;
attribute vec3 color;
#ifdef WARP
attribute vec3 aWarpFrom, aWarpTo;
attribute float aWarpW;
#endif
void main(){
  vec3 p = position;
  vec3 n = normal;
#ifdef WARP
  // Re-aim the open end of an impossible figure so it meets its partner along the viewer's line of sight.
  if (aWarpW > 0.0) {
    vec3 ray = normalize(aWarpTo - cameraPosition);
    float len = max(dot(aWarpFrom - cameraPosition, ray), 0.3);
    p += (cameraPosition + ray * len - aWarpFrom) * aWarpW;
  }
#endif
  mat4 mm = modelMatrix;
#ifdef USE_INSTANCING
  mm = modelMatrix * instanceMatrix;
#endif
  vec4 wp = mm * vec4(p, 1.0);
  vWP = wp.xyz;
  vObj = position;
  vN = normalize(mat3(mm) * n);
  vCol = color;
#ifdef USE_INSTANCING_COLOR
  vCol *= instanceColor;
#endif
  vGI = aGI; vDat = aDat; vUv = aUv;
  vec4 mv = viewMatrix * wp;
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const SURFACE_FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
${GLSL_PROBE}
${GLSL_SHAFT}
varying vec3 vWP, vN, vCol, vGI, vView, vObj;
varying vec4 vDat;
varying vec2 vUv;

struct Surf { vec3 alb; float rough; float metal; float h; vec3 emit; float ao; };

float aastep(float edge, float x){ float w = fwidth(x) * 0.8 + 1e-5; return smoothstep(edge - w, edge + w, x); }
// anti-aliased distance-field fill: negative inside
float fillSDF(float d){ float w = fwidth(d) * 0.8 + 1e-5; return smoothstep(w, -w, d); }

vec3 rugColor(vec2 uv, vec2 size, vec3 base, float seed){
  vec2 c = uv - size * 0.5;
  vec2 e = size * 0.5 - abs(c);
  float edge = min(e.x, e.y);
  vec3 navy = vec3(0.022, 0.035, 0.095), cream = vec3(0.62, 0.50, 0.32), gold = vec3(0.52, 0.29, 0.07), red = base;
  vec3 col = red;
  // field: lattice of small diamonds
  vec2 g = fract(c / 0.26 + 0.5) - 0.5;
  float dm = abs(g.x) + abs(g.y);
  col = mix(col, navy, fillSDF(dm - 0.22) * 0.85);
  col = mix(col, gold, fillSDF(abs(dm - 0.3) - 0.025));
  col = mix(col, cream, fillSDF(dm - 0.07));
  // central medallion
  float R = min(size.x, size.y) * 0.34;
  vec2 q = c * vec2(1.0, min(1.0, size.x / size.y * 1.6));
  float ang = atan(q.y, q.x), rr = length(q);
  float petal = rr - R * (1.0 + 0.13 * cos(ang * 8.0));
  col = mix(col, cream, fillSDF(petal));
  col = mix(col, navy, fillSDF(petal + 0.035));
  col = mix(col, red, fillSDF(rr - R * 0.66 * (1.0 + 0.16 * cos(ang * 12.0))));
  col = mix(col, gold, fillSDF(abs(rr - R * 0.4) - 0.018));
  col = mix(col, navy, fillSDF(rr - R * 0.3 * (1.0 + 0.25 * cos(ang * 6.0))));
  col = mix(col, cream, fillSDF(rr - R * 0.09));
  // borders
  if (edge < 0.24) {
    col = navy;
    float along = e.x < e.y ? c.y : c.x;
    float tri = abs(fract(along / 0.13) - 0.5) * 2.0;
    col = mix(col, gold, fillSDF(abs(edge - 0.125 - (tri - 0.5) * 0.05) - 0.014));
    col = mix(col, red, fillSDF(abs(fract(along / 0.13 + 0.5) - 0.5) * 0.13 + abs(edge - 0.125) - 0.034));
    col = mix(col, cream, fillSDF(abs(edge - 0.205) - 0.012));
    col = mix(col, cream, fillSDF(abs(edge - 0.045) - 0.012));
    if (edge < 0.022) col = red * 0.6;
  }
  return col;
}

Surf material(vec3 N){
  Surf s;
  s.alb = vCol; s.rough = vDat.y; s.metal = 0.0; s.h = 0.0; s.emit = vec3(0.0); s.ao = 1.0;
  int id = int(vDat.x + 0.5);
  vec3 an = abs(N);
  vec2 pw = an.y > 0.6 ? vWP.xz : (an.x > an.z ? vWP.zy : vWP.xy);
  if (id == 1) {                                  // lime-washed plaster
    float a = nz(pw * 0.11).r, b = nz(pw * 0.47 + 0.3).g, c = nz(pw * 2.1).b, d = nz(pw * 7.0).a;
    s.alb *= 0.90 + 0.13 * a + 0.07 * (b - 0.5) + 0.03 * (c - 0.5);
    float damp = smoothstep(0.75, 0.0, vWP.y + (b - 0.5) * 0.7) * step(an.y, 0.6);
    s.alb = mix(s.alb, s.alb * vec3(0.84, 0.77, 0.66), damp * 0.7);
    float stain = smoothstep(0.68, 0.86, nz(vec2(pw.x * 0.9, pw.y * 0.12)).g);
    s.alb *= 1.0 - 0.07 * stain * step(an.y, 0.6);
    float crack = smoothstep(0.012, 0.0, abs(nz(pw * 0.33 + b * 0.05).r - 0.5)) * smoothstep(0.6, 0.72, a);
    s.alb *= 1.0 - 0.22 * crack;
    s.h = (b * 0.0065 + c * 0.0028 + d * 0.0011) - crack * 0.003;
    s.rough = 0.92;
  } else if (id == 2) {                           // terracotta floor tiles, p1 = tile size
    float sz = vDat.z > 0.0 ? vDat.z : 0.32;
    vec2 g = vUv / sz;
    vec2 cell = floor(g), f = fract(g);
    vec3 r = hash32(cell + 31.0);
    vec2 e = min(f, 1.0 - f) * sz;
    float d = min(e.x, e.y) + (nz(vUv * 1.7).b - 0.5) * 0.006;
    float tile = aastep(0.0065, d);
    float bev = smoothstep(0.0, 0.03, d);
    float m = nz(vUv * 0.8 + r.xy * 4.0).r, sp = nz(vUv * 5.3).a;
    vec3 t = s.alb * (0.80 + 0.36 * r.x) * (0.86 + 0.28 * m);
    t = mix(t, t * vec3(1.16, 1.10, 0.92), smoothstep(0.55, 0.8, nz(vUv * 0.37 + r.z).g) * 0.7);
    t *= 1.0 - 0.18 * smoothstep(0.62, 0.9, sp);
    vec3 grout = vec3(0.27, 0.21, 0.15) * (0.85 + 0.3 * sp);
    s.alb = mix(grout, t, tile);
    s.h = bev * 0.0045 + m * 0.002 + sp * 0.0006;
    s.rough = mix(0.95, 0.46 + 0.28 * m, tile);
  } else if (id == 3) {                           // worn limestone
    float a = nz(pw * 0.55).r, b = nz(pw * 2.4).g, c = nz(pw * 9.0).b;
    s.alb *= 0.78 + 0.34 * a + 0.14 * (c - 0.5);
    s.alb = mix(s.alb, s.alb * vec3(1.12, 1.07, 0.96), smoothstep(0.5, 0.75, b));
    s.alb *= 1.0 - 0.3 * smoothstep(0.70, 0.82, nz(pw * 4.1 + a).a);
    s.h = a * 0.012 + b * 0.0045 + c * 0.0015;
    s.rough = 0.78;
  } else if (id == 4) {                           // timber
    float w = nz(vec2(vUv.x * 0.22, vUv.y * 1.9)).r;
    float grain = sin((vUv.y + w * 0.17) * 150.0 + nz(vec2(vUv.x * 0.7, vUv.y * 3.0)).g * 7.0);
    float soft = 1.0 - clamp(fwidth(vUv.y) * 40.0, 0.0, 1.0);
    s.alb *= 0.82 + 0.32 * w + 0.11 * grain * soft + 0.1 * (nz(vUv * vec2(1.5, 24.0)).b - 0.5);
    s.h = grain * 0.0004 * soft + nz(vUv * 3.0).a * 0.0008;
  } else if (id == 5) {                           // weathered blue paint
    float brush = nz(vec2(vUv.x * 9.0, vUv.y * 0.9)).r;
    float wear = smoothstep(0.66, 0.74, nz(vUv * 1.3).g * 0.7 + nz(vUv * 6.0).b * 0.3);
    s.alb *= 0.86 + 0.26 * brush;
    s.alb = mix(s.alb, vec3(0.30, 0.20, 0.11) * (0.8 + 0.4 * brush), wear * 0.75);
    s.h = brush * 0.0012 - wear * 0.001;
    s.rough = mix(0.5, 0.85, wear);
  } else if (id == 6) {                           // knotted rug, p1 x p2 metres
    s.alb = rugColor(vUv, vDat.zw, vCol, 0.0);
    float weave = nz(vUv * 14.0).a;
    s.alb *= 0.8 + 0.4 * weave;
    s.alb *= 0.9 + 0.2 * nz(vUv * 0.7).g;
    s.h = weave * 0.0025;
    s.rough = 0.98;
  } else if (id == 7) {                           // brass
    float t = nz(pw * 1.8).r;
    s.alb = mix(s.alb, s.alb * vec3(0.55, 0.52, 0.40), smoothstep(0.5, 0.8, t));
    s.metal = 1.0; s.rough = 0.26 + 0.25 * t;
  } else if (id == 8) {                           // fired clay
    float a = nz(pw * 1.9).r, b = nz(pw * 8.0).b;
    s.alb *= 0.82 + 0.3 * a + 0.12 * (b - 0.5);
    s.alb = mix(s.alb, vec3(0.62, 0.55, 0.46), smoothstep(0.66, 0.86, nz(pw * 0.9).g) * 0.35);
    s.h = b * 0.0014 + sin(vUv.y * 160.0) * 0.0003;
    s.rough = 0.82;
  } else if (id == 9) {                           // cloth-bound book spine, p1 = id, uv in 0..1
    float r = vDat.z;
    float band = fillSDF(abs(vUv.y - 0.82) - 0.018) + fillSDF(abs(vUv.y - 0.74) - 0.006) + fillSDF(abs(vUv.y - 0.14) - 0.012);
    float label = fillSDF(max(abs(vUv.y - 0.58) - 0.07, abs(vUv.x - 0.5) - 0.34));
    s.alb *= 0.85 + 0.3 * nz(vUv * 2.0 + r * 7.0).g;
    if (fract(r * 7.31) > 0.45) s.alb = mix(s.alb, vec3(0.55, 0.38, 0.12), clamp(band, 0.0, 1.0));
    if (fract(r * 3.77) > 0.62) s.alb = mix(s.alb, vec3(0.58, 0.47, 0.30), label * 0.85);
    s.rough = 0.65;
  } else if (id == 10) {                          // barrel roof tiles
    vec2 g = vUv / vec2(0.19, 0.34);
    float row = floor(g.y);
    g.x += 0.5 * mod(row, 2.0) * 0.0;
    float col = floor(g.x), fx = fract(g.x) * 2.0 - 1.0, fy = fract(g.y);
    float barrel = sqrt(max(0.0, 1.0 - fx * fx));
    vec3 r = hash32(vec2(col, row));
    s.alb *= 0.72 + 0.5 * r.x;
    s.alb = mix(s.alb, vec3(0.52, 0.40, 0.24), step(0.78, r.y) * 0.5);
    float soft = 1.0 - clamp(fwidth(g.x) * 1.6, 0.0, 1.0);
    s.alb *= mix(0.82, 0.55 + 0.5 * barrel, soft) * (0.78 + 0.22 * smoothstep(0.0, 0.2, fy));
    s.alb *= 0.9 + 0.2 * nz(vUv * 2.3).b;
    s.h = (barrel * 0.035 + (1.0 - fy) * 0.016) * soft;
    s.rough = 0.8;
  } else if (id == 11) {                          // landscape painting, uv 0..1, p1 = seed
    vec2 u = vUv; float sd = vDat.z;
    vec3 sky = mix(vec3(0.75, 0.55, 0.32), vec3(0.18, 0.32, 0.48), smoothstep(0.35, 1.0, u.y));
    vec3 col = sky;
    col = mix(col, vec3(0.95, 0.72, 0.36), fillSDF(length((u - vec2(0.3 + 0.4 * fract(sd), 0.68)) * vec2(1.3, 1.0)) - 0.07));
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float h = 0.52 - f * 0.15 + (nz(vec2(u.x * (0.6 + f * 0.4) + sd + f * 0.31, 0.2)).r - 0.5) * 0.35;
      vec3 hc = i == 0 ? vec3(0.16, 0.19, 0.30) : i == 1 ? vec3(0.18, 0.22, 0.09) : vec3(0.40, 0.19, 0.06);
      col = mix(col, hc, fillSDF(u.y - h));
    }
    s.alb = col * (0.8 + 0.35 * nz(u * 3.0 + sd).g) * vCol;
    s.h = nz(u * 5.0).b * 0.002;
    s.rough = 0.5;
  } else if (id == 12) {                          // glazed azulejo
    float sz = vDat.z > 0.0 ? vDat.z : 0.16;
    vec2 g = vUv / sz; vec2 f = fract(g) - 0.5; vec2 cell = floor(g);
    vec3 white = vec3(0.74, 0.72, 0.62), blue = vCol, ochre = vec3(0.60, 0.33, 0.05);
    vec2 a = abs(f);
    float sq = max(a.x, a.y), dmd = (a.x + a.y) * 0.7071;
    float star = min(sq - 0.23, dmd - 0.23);
    vec3 col = white;
    col = mix(col, blue, fillSDF(star));
    col = mix(col, white, fillSDF(star + 0.055));
    col = mix(col, ochre, fillSDF(length(f) - 0.1));
    col = mix(col, blue, fillSDF(length(f) - 0.05));
    float corner = length(a - 0.5);
    col = mix(col, blue, fillSDF(corner - 0.19));
    col = mix(col, white, fillSDF(corner - 0.13));
    col = mix(col, ochre, fillSDF(corner - 0.07));
    float gr = aastep(0.018, 0.5 - sq);
    vec3 r = hash32(cell);
    s.alb = mix(vec3(0.38, 0.33, 0.25), col * (0.88 + 0.2 * r.x), gr);
    s.h = smoothstep(0.0, 0.06, 0.5 - sq) * 0.002 + nz(vUv * 2.0 + r.xy).r * 0.0012;
    s.rough = mix(0.8, 0.16, gr);
  } else if (id == 13) {                          // wrought iron
    s.metal = 0.7; s.rough = 0.42 + 0.2 * nz(pw * 3.0).r;
    s.h = nz(pw * 6.0).g * 0.001;
  } else if (id == 14) {                          // woven fabric
    float w = nz(vUv * 11.0).a, m = nz(vUv * 1.2).r;
    s.alb *= 0.82 + 0.28 * w + 0.12 * (m - 0.5);
    if (vDat.z > 0.5) s.alb *= 1.0 - 0.28 * fillSDF(abs(fract(vUv.x * 7.0) - 0.5) - 0.16);
    s.h = w * 0.0018; s.rough = 0.96;
  } else if (id == 15) {                          // soil and gravel
    float a = nz(pw * 3.0).a, b = nz(pw * 9.0).g;
    s.alb *= 0.6 + 0.8 * a; s.h = a * 0.02 + b * 0.006; s.rough = 1.0;
  } else if (id == 16) {                          // glowing lamp glass, p1 = strength
    s.emit = vCol * vDat.z * (0.82 + 0.3 * nz(pw * 5.0).r);
    s.alb = vCol * 0.2;
  } else if (id == 17) {                          // veined marble
    vec2 q = pw + (vec2(nz(pw * 0.7).r, nz(pw * 0.7 + 0.4).g) - 0.5) * 0.9 + vObj.z * 0.37;
    float v = abs(nz(q * 0.9).r - 0.5);
    s.alb *= 0.92 + 0.14 * nz(q * 2.3).b;
    s.alb = mix(s.alb, s.alb * vec3(0.50, 0.46, 0.46), smoothstep(0.035, 0.0, v) * 0.8);
    s.rough = 0.2;
  } else if (id == 18) {                          // foliage-green solid (distant crowns)
    float f1 = nz(pw * 0.9 + vWP.y * 0.31).g, f2 = nz(pw * 2.7 + vWP.y * 0.7).a;
    s.alb *= 0.42 + 0.75 * f1 + 0.5 * f2;
    s.h = f1 * 0.22 + f2 * 0.08; s.rough = 0.95;
  } else if (id == 19) {                          // marmalade tabby fur, uv.x = along body (m), uv.y = around 0..1
    float stripe = sin(vUv.x * 62.0 + nz(vec2(vUv.x * 3.0, vUv.y * 1.3)).r * 5.0 + sin(vUv.y * 6.2831) * 1.4);
    float back = cos(vUv.y * 6.2831);
    float st = smoothstep(0.25, 0.75, stripe) * smoothstep(-0.7, 0.1, back);
    s.alb = mix(s.alb, s.alb * vec3(0.42, 0.27, 0.18), st * vDat.z);
    s.alb = mix(s.alb, vec3(0.72, 0.58, 0.42), smoothstep(-0.55, -0.95, back) * vDat.z);
    s.alb *= 0.82 + 0.36 * nz(vec2(vUv.x * 9.0, vUv.y * 5.0)).a;
    s.h = nz(vec2(vUv.x * 14.0, vUv.y * 9.0)).b * 0.0016;
    s.rough = 0.95;
  } else {
    s.alb *= 0.95 + 0.1 * nz(pw * 1.7).r;
  }
  return s;
}

vec3 bumpNormal(vec3 N, float h){
  vec3 dpx = dFdx(vWP), dpy = dFdy(vWP);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  vec3 n = abs(det) * N - g;
  float L = length(n);
  return L > 1e-12 ? n / L : N;
}

void main(){
  portalClip(vWP);
  vec3 Ng = normalize(vN);
  if (!gl_FrontFacing) Ng = -Ng;
  Surf s = material(Ng);
  vec3 N = bumpNormal(Ng, s.h);
  vec3 V = normalize(cameraPosition - vWP);
  float rot = ign(gl_FragCoord.xy);
  float ndl = dot(N, uSunDir);
  float sh = 0.0;
  if (uShadowPar.w > 0.5 && dot(Ng, uSunDir) > -0.05) sh = sunShadow(vWP, Ng, rot) * smoothstep(-0.05, 0.12, dot(Ng, uSunDir));
#ifdef USE_PROBE
  vec3 gi = probeIrr(vWP, N);
#else
  // baked per-vertex irradiance, re-shaded a little by the bumped normal
  vec3 gi = vGI * clamp(1.0 + dot(N - Ng, vec3(0.25, 0.9, 0.35)), 0.7, 1.3);
#endif
  vec3 F0 = mix(vec3(0.04), s.alb, s.metal);
  vec3 diff = s.alb * (1.0 - s.metal) * (uSunCol * max(ndl, 0.0) * sh + gi);
  // sun specular (GGX)
  vec3 H = normalize(V + uSunDir);
  float a = max(s.rough * s.rough, 0.02), a2 = a * a;
  float nh = max(dot(N, H), 0.0), nv = max(dot(N, V), 1e-3), nl = max(ndl, 0.0), vh = max(dot(V, H), 0.0);
  float D = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  float k = a * 0.5;
  float Gv = nv / (nv * (1.0 - k) + k), Gl = nl / (nl * (1.0 - k) + k);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
  vec3 spec = min(D * Gv * Gl * F / max(4.0 * nv * nl, 1e-3) * nl, vec3(8.0)) * uSunCol * sh;
  // environment reflection approximated from the probe volume
  vec3 R = reflect(-V, N);
  vec3 env = probeIrr(vWP, normalize(mix(R, N, s.rough * s.rough)));
  vec3 Fe = F0 + (max(vec3(1.0 - s.rough), F0) - F0) * pow(1.0 - nv, 5.0);
  float gloss = 1.0 - s.rough;
  spec += env * Fe * mix(gloss * gloss * 0.9 + 0.03, 1.15, s.metal);
  vec3 col = diff + spec + s.emit;
  col = atmosphere(col, cameraPosition, vWP, ign(gl_FragCoord.xy + 17.0));
  gl_FragColor = vec4(col, length(vView));
}
`;

const DEPTH_FS = /* glsl */`
precision highp float;
void main(){ gl_FragColor = vec4(1.0); }
`;
