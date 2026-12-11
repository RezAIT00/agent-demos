// ------------------------------------------------- shared GLSL: noise -------
const GLSL_NOISE = /* glsl */`
#define PI 3.14159265359
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3 hash33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*f*(f*(f*6.-15.)+10.);
  float a = hash12(i), b = hash12(i+vec2(1,0)), c = hash12(i+vec2(0,1)), d = hash12(i+vec2(1,1));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
float gnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*f*(f*(f*6.-15.)+10.);
  vec2 ga = hash22(i)*2.-1., gb = hash22(i+vec2(1,0))*2.-1., gc = hash22(i+vec2(0,1))*2.-1., gd = hash22(i+vec2(1,1))*2.-1.;
  float va = dot(ga,f), vb = dot(gb,f-vec2(1,0)), vc = dot(gc,f-vec2(0,1)), vd = dot(gd,f-vec2(1,1));
  return mix(mix(va,vb,u.x), mix(vc,vd,u.x), u.y)*1.4; }
float fbm(vec2 p, int oct){ float s = 0., a = 0.5; for (int i = 0; i < 8; i++){ if (i >= oct) break; s += a*gnoise(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= 0.5; } return s; }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); vec3 u = f*f*(3.-2.*f);
  float n000 = hash13(i), n100 = hash13(i+vec3(1,0,0)), n010 = hash13(i+vec3(0,1,0)), n110 = hash13(i+vec3(1,1,0));
  float n001 = hash13(i+vec3(0,0,1)), n101 = hash13(i+vec3(1,0,1)), n011 = hash13(i+vec3(0,1,1)), n111 = hash13(i+vec3(1,1,1));
  return mix(mix(mix(n000,n100,u.x), mix(n010,n110,u.x), u.y), mix(mix(n001,n101,u.x), mix(n011,n111,u.x), u.y), u.z); }
vec3 worleyV(vec2 p, out vec2 nearest){
  vec2 i = floor(p), f = fract(p); float F1 = 9., F2 = 9., id = 0.; nearest = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 g = vec2(float(x), float(y)); vec2 o = hash22(i + g); vec2 r = g + o - f; float d = dot(r, r);
    if (d < F1){ F2 = F1; F1 = d; id = hash12(i + g + 17.31); nearest = r; } else if (d < F2) F2 = d; }
  return vec3(sqrt(F1), sqrt(F2), id); }
vec3 worley(vec2 p){ vec2 n; return worleyV(p, n); }
`;

// --------------------------------------------- texture generation shader ----
const GEN_FRAG = /* glsl */`
precision highp float;
${LAYER_DEFINES}
${GLSL_NOISE}
#ifndef LAYER_ID
#define LAYER_ID 0
#endif
uniform int uMode;
in vec2 vUv;

void stoneBase(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  vec2 p = uv + vec2(seed*3.17, seed*1.91);
  vec2 warp = vec2(fbm(p*2.5, 3), fbm(p*2.5 + 5.3, 3));
  float big = fbm(p*2.2 + warp*0.3, 4)*0.5+0.5;
  float mid = fbm(p*7.0 + warp*0.5 + 2.1, 4)*0.5+0.5;
  float fine = fbm(p*34.0, 3)*0.5+0.5;
  float micro = vnoise(p*150.0);
  vec3 w = worley(p*3.0 + warp*0.6);
  float crackMask = smoothstep(0.52, 0.72, vnoise(p*4.0 + 11.0));
  float crack = (1.0 - smoothstep(0.0, 0.028, w.y - w.x))*crackMask;
  vec3 w2 = worley(p*8.5 + warp*1.2 + 3.3);
  float crack2 = (1.0 - smoothstep(0.0, 0.018, w2.y - w2.x))*smoothstep(0.55, 0.75, vnoise(p*6.0 + 2.0));
  float facet = w.z*0.25;
  h = 0.36*big + 0.22*mid + 0.10*fine + 0.03*micro + facet*0.6 - 0.45*crack - 0.22*crack2 + 0.2;
  h = clamp(h, 0.0, 1.0);
  vec3 c1 = vec3(0.28, 0.28, 0.29), c2 = vec3(0.37, 0.345, 0.31), c3 = vec3(0.17, 0.18, 0.20);
  alb = mix(c1, c2, smoothstep(0.35, 0.75, fbm(p*1.7 + 1.7, 3)*0.5+0.5));
  alb = mix(alb, c3, smoothstep(0.5, 0.85, mid)*0.55);
  alb *= 0.80 + 0.34*fine + 0.06*micro;
  alb *= 1.0 - 0.38*crack - 0.22*crack2;
  float fl = hash12(floor(uv*420.0) + seed*31.0);
  alb = mix(alb, vec3(0.72, 0.70, 0.64), step(0.988, fl)*0.85);
  alb = mix(alb, vec3(0.05, 0.05, 0.06), step(fl, 0.010)*0.7);
  alb = mix(alb, alb*vec3(0.86, 0.80, 0.70), (1.0 - h)*0.55);
  // lichen and mineral staining patches
  float lich = smoothstep(0.60, 0.70, fbm(p*5.0 + 7.7, 4)*0.5 + 0.5);
  alb = mix(alb, vec3(0.40, 0.39, 0.29)*(0.8 + 0.4*fine), lich*0.55*h);
  float stain = smoothstep(0.55, 0.8, fbm(vec2(p.x*3.0, p.y*0.8) + 2.2, 3)*0.5 + 0.5);
  alb *= mix(vec3(1.0), vec3(0.93, 0.86, 0.78), stain*0.6);
  r = clamp(0.68 + 0.22*(1.0 - fine) + 0.1*crack - 0.4*step(0.988, fl), 0.0, 1.0);
}
void dirtBase(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  vec2 p = uv + seed*2.71;
  float clump = fbm(p*6.0, 5)*0.5+0.5;
  float fine = fbm(p*40.0, 3)*0.5+0.5;
  vec3 w = worley(p*9.0);
  float rad = 0.22 + 0.22*w.z;
  float peb = (1.0 - smoothstep(rad*0.75, rad, w.x))*step(0.74, w.z);
  vec3 w2 = worley(p*23.0 + 4.0);
  float peb2 = (1.0 - smoothstep(0.2, 0.3, w2.x))*step(0.62, w2.z);
  float pebH = max(peb*sqrt(max(0.0, 1.0 - (w.x/rad)*(w.x/rad))), peb2*0.55);
  h = clamp(0.42*clump + 0.14*fine + 0.5*pebH, 0.0, 1.0);
  vec3 dirt = mix(vec3(0.16, 0.10, 0.06), vec3(0.27, 0.18, 0.11), clump);
  dirt *= 0.78 + 0.44*fine;
  vec3 pc = mix(vec3(0.21, 0.18, 0.15), vec3(0.31, 0.25, 0.19), hash11(w.z*91.0))*(0.8 + 0.35*fine);
  alb = mix(dirt, pc, max(peb, peb2*0.85));
  float root = 1.0 - smoothstep(0.0, 0.012, abs(gnoise(p*vec2(2.5, 7.0) + fbm(p*3.0, 3)*0.7)));
  root *= smoothstep(0.55, 0.7, vnoise(p*2.5 + 9.0));
  alb = mix(alb, vec3(0.09, 0.06, 0.04), root*0.75);
  h = clamp(h - root*0.15, 0.0, 1.0);
  alb *= mix(0.68, 1.0, h);
  r = mix(0.93, 0.62, max(peb, peb2));
}
float bladeLayer(vec2 p, float cells, float seed, float width, out float shade){
  vec2 g = p*cells; vec2 i = floor(g), f = fract(g);
  float best = 0.0; shade = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 c = vec2(float(x), float(y));
    vec2 hh = hash22(i + c + seed);
    vec2 o = c + hh;
    float ang = hash12(i + c + seed + 5.1)*6.2831;
    vec2 dir = vec2(cos(ang), sin(ang));
    float len = 0.7 + 0.9*hash12(i + c + seed + 9.7);
    vec2 d = f - o;
    float t = clamp(dot(d, dir), 0.0, len);
    vec2 q = d - dir*t;
    float w = width*(1.0 - 0.85*t/len);
    float m = 1.0 - smoothstep(w*0.35, w, length(q));
    float v = m*(0.45 + 0.55*t/len)*(0.55 + 0.45*hh.x);
    if (v > best){ best = v; shade = hash12(i + c + seed + 3.3); }
  }
  return best;
}
void grassTop(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  vec2 p = uv + seed;
  float s1, s2, s3;
  float b1 = bladeLayer(p, 13.0, 1.0 + seed, 0.11, s1);
  float b2 = bladeLayer(p, 21.0, 7.0 + seed, 0.12, s2)*0.85;
  float b3 = bladeLayer(p, 33.0, 13.0 + seed, 0.13, s3)*0.7;
  float hh = max(b1, max(b2, b3));
  float sh = b1 >= max(b2, b3) ? s1 : (b2 >= b3 ? s2 : s3);
  float patchN = fbm(p*2.6, 3)*0.5+0.5;
  h = clamp(hh*0.85 + 0.12*patchN, 0.0, 1.0);
  vec3 g1 = vec3(0.075, 0.16, 0.028), g2 = vec3(0.16, 0.27, 0.045), g3 = vec3(0.30, 0.30, 0.10);
  vec3 bc = mix(g1, g2, sh);
  bc = mix(bc, g3, smoothstep(0.84, 1.0, sh)*0.8);
  bc *= mix(0.78, 1.12, patchN);
  vec3 under = vec3(0.04, 0.06, 0.018);
  alb = mix(under, bc, smoothstep(0.03, 0.3, hh));
  alb *= 0.55 + 0.55*hh;
  r = mix(0.9, 0.55, hh);
}
void grassSide(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  dirtBase(uv, seed + 3.0, alb, h, r);
  float edge = 0.80 - 0.07*(fbm(vec2(uv.x*7.0, seed), 3)*0.5+0.5);
  float col = floor(uv.x*48.0);
  float fx = fract(uv.x*48.0);
  float len = hash11(col*1.37 + seed*13.0)*0.24*step(0.35, hash11(col*2.1 + seed));
  float strand = (1.0 - smoothstep(0.18, 0.42, abs(fx - 0.5)))*step(edge - len, uv.y);
  float gm = max(smoothstep(edge - 0.01, edge + 0.01, uv.y), strand);
  vec3 ga; float gh, gr;
  grassTop(vec2(uv.x, uv.y*0.6 + 0.3), seed, ga, gh, gr);
  float under = smoothstep(edge - 0.14, edge, uv.y)*(1.0 - gm);
  alb = mix(alb*(1.0 - 0.45*under), ga*1.05, gm);
  h = mix(h*0.7, 0.55 + 0.45*gh, gm);
  r = mix(r, gr, gm);
}
void bark(vec2 uv, float seed, vec3 ridgeC, vec3 grooveC, float freq, out vec3 alb, out float h, out float r){
  vec2 p = uv + seed;
  float warp = fbm(vec2(p.x*2.5, p.y*0.9), 4);
  float ridges = abs(sin((p.x*freq + warp*1.1)*3.14159));
  float plates = fbm(vec2(p.x*9.0, p.y*2.2), 4)*0.5+0.5;
  float hc = pow(ridges, 0.55)*(0.55 + 0.45*plates);
  float brk = 1.0 - smoothstep(0.0, 0.05, abs(fract(p.y*2.7 + fbm(vec2(p.x*4.0, p.y), 3)*0.5) - 0.5) - 0.44);
  hc *= 1.0 - 0.5*brk*step(0.4, ridges);
  float fine = fbm(p*vec2(28.0, 80.0), 3)*0.5+0.5;
  h = clamp(hc*0.85 + fine*0.15, 0.0, 1.0);
  alb = mix(grooveC, ridgeC, smoothstep(0.08, 0.75, hc))*(0.8 + 0.35*fine);
  float lichen = smoothstep(0.58, 0.8, fbm(p*3.5 + 7.0, 4)*0.5+0.5)*step(0.35, hc);
  alb = mix(alb, vec3(0.27, 0.30, 0.20), lichen*0.6);
  r = 0.9 - 0.15*hc;
}
void logTop(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  vec2 c = uv - 0.5;
  vec2 wc = c + vec2(fbm(uv*3.0 + seed, 3), fbm(uv*3.0 + seed + 4.0, 3))*0.025;
  float d = length(wc);
  float rings = sin(d*95.0 + fbm(uv*5.0, 3)*2.5)*0.5+0.5;
  vec3 wood = mix(vec3(0.38, 0.26, 0.15), vec3(0.55, 0.40, 0.24), rings);
  wood = mix(wood, vec3(0.28, 0.18, 0.10), (1.0 - smoothstep(0.0, 0.1, d))*0.5);
  float ang = atan(wc.y, wc.x)/6.2831 + 0.5;
  float crack = (1.0 - smoothstep(0.0, 0.012, abs(fract(ang*3.0 + seed) - 0.5)*d*2.0))*smoothstep(0.06, 0.15, d)*smoothstep(0.40, 0.25, d);
  float sq = max(abs(c.x), abs(c.y));
  float barkM = smoothstep(0.40, 0.42, sq + 0.012*gnoise(uv*30.0));
  vec3 balb; float bh, br;
  bark(vec2(ang*4.0, sq*3.0), seed, vec3(0.30, 0.22, 0.15), vec3(0.08, 0.055, 0.035), 7.0, balb, bh, br);
  alb = mix(wood*(1.0 - 0.7*crack), balb, barkM);
  h = mix(0.75 + 0.06*rings - 0.5*crack, 0.4 + 0.5*bh, barkM);
  r = mix(0.72, br, barkM);
}
void leavesTex(vec2 uv, float seed, vec3 base, out vec3 alb, out float h, out float r, out float a){
  a = 0.0; h = 0.0; alb = base*0.4; r = 0.55;
  float best = -1.0;
  for (int L = 0; L < 3; L++){
    float fl = float(L);
    float cells = L == 0 ? 7.0 : (L == 1 ? 10.0 : 13.0);
    vec2 g = uv*cells + vec2(fl*3.7 + seed, fl*1.3);
    vec2 i = floor(g), f = fract(g);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
      vec2 c = vec2(float(x), float(y));
      vec2 hs = hash22(i + c + fl*7.0);
      vec2 o = c + hs;
      float ang = hash12(i + c + 4.1 + fl)*6.2831;
      vec2 dir = vec2(cos(ang), sin(ang));
      vec2 d = f - o;
      vec2 q = vec2(dot(d, dir), dot(d, vec2(-dir.y, dir.x)));
      float len = 0.62 + 0.2*hs.x, wid = 0.27 + 0.08*hs.y;
      float tx = clamp(q.x/len, -1.0, 1.0);
      float halfW = wid*sqrt(max(0.0, 1.0 - tx*tx))*(1.0 - 0.35*tx);
      float inside = step(abs(q.x), len)*(halfW - abs(q.y));
      if (inside > 0.0){
        float depth = fl*0.5 + hash12(i + c + 2.2 + fl)*0.4;
        if (depth > best){
          best = depth; a = 1.0;
          float vein = 1.0 - smoothstep(0.0, 0.035, abs(q.y));
          vec3 lc = base*(0.72 + 0.56*hash12(i + c + 9.1 + fl));
          lc = mix(lc, base*vec3(1.4, 1.25, 0.5), 0.3*hash12(i + c + 6.6));
          lc *= 0.82 + 0.3*smoothstep(-len, len, q.x);
          alb = mix(lc, lc*1.3 + vec3(0.02, 0.03, 0.0), vein*0.55);
          h = clamp(inside/wid*1.4, 0.0, 1.0)*0.7 + vein*0.12 + fl*0.06;
          r = 0.45 - 0.1*vein;
        }
      }
    }
  }
  float tw = 1.0 - smoothstep(0.0, 0.01, abs(gnoise(uv*vec2(3.0, 3.0) + seed)));
  if (a < 0.5 && tw > 0.5){ a = 1.0; alb = vec3(0.11, 0.075, 0.05); h = 0.3; r = 0.9; }
}
void pineTex(vec2 uv, float seed, out vec3 alb, out float h, out float r, out float a){
  float s1, s2, s3;
  float b1 = bladeLayer(uv + seed, 22.0, 3.0 + seed, 0.20, s1);
  float b2 = bladeLayer(uv + seed + 0.37, 31.0, 9.0 + seed, 0.20, s2);
  float b3 = bladeLayer(uv + seed + 0.71, 41.0, 15.0 + seed, 0.20, s3);
  float hh = max(b1, max(b2, b3));
  float sh = b1 >= max(b2, b3) ? s1 : (b2 >= b3 ? s2 : s3);
  a = step(0.16, hh);
  float tw = 1.0 - smoothstep(0.0, 0.014, abs(gnoise(uv*vec2(2.5, 2.5) + seed*1.3)));
  vec3 base = mix(vec3(0.026, 0.075, 0.040), vec3(0.055, 0.13, 0.055), sh);
  alb = base;
  if (a < 0.5 && tw > 0.5){ a = 1.0; alb = vec3(0.10, 0.07, 0.05); }
  h = hh;
  r = 0.55;
}
void planks(vec2 uv, float seed, vec3 tint, float boards, out vec3 alb, out float h, out float r){
  float by = uv.y*boards; float bi = floor(by); float bf = fract(by);
  float off = hash11(bi*1.7 + seed)*5.0;
  float grain = fbm(vec2(uv.x*2.0 + off, by*14.0 + fbm(vec2(uv.x*3.0 + off, by), 3)*1.6), 4)*0.5+0.5;
  float rings = sin((by*9.0 + fbm(vec2(uv.x*1.5 + off, bi), 3)*3.0 + uv.x*0.5)*6.2831)*0.5+0.5;
  float gap = smoothstep(0.0, 0.06, bf)*smoothstep(1.0, 0.94, bf);
  float seamX = hash11(bi*3.1 + seed + 0.5);
  float seam = smoothstep(0.0, 0.01, abs(uv.x - seamX));
  vec3 wood = mix(vec3(0.27, 0.16, 0.085), vec3(0.42, 0.28, 0.15), rings*0.6 + grain*0.4);
  wood *= tint*(0.80 + 0.38*hash11(bi + 7.0 + seed));
  float weather = smoothstep(0.4, 0.8, fbm(uv*vec2(2.0, 6.0) + seed, 3)*0.5+0.5);
  wood = mix(wood, vec3(0.30, 0.28, 0.25), weather*0.3);
  vec2 kn = vec2((uv.x - hash11(bi + seed*2.0))*3.0, (bf - 0.5)*0.8);
  float knot = 1.0 - smoothstep(0.03, 0.06, length(kn))*1.0;
  knot *= step(0.6, hash11(bi*5.3 + seed));
  wood = mix(wood, vec3(0.12, 0.07, 0.04), knot*0.8);
  float nails = 0.0;
  for (int s = -1; s <= 1; s += 2){ vec2 np = vec2(seamX + float(s)*0.035, (bi + 0.5)/boards); nails = max(nails, 1.0 - smoothstep(0.006, 0.01, length((uv - np)*vec2(1.0, 1.0)))); }
  alb = wood*mix(0.22, 1.0, gap*seam);
  alb = mix(alb, vec3(0.08, 0.08, 0.085), nails);
  h = 0.82*gap*seam + 0.1*grain - knot*0.05 + nails*0.1;
  r = 0.62 + 0.2*grain - nails*0.3;
}
void cobble(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  vec2 p = uv*4.5 + seed;
  vec3 w = worley(p + vec2(fbm(p*0.8, 3), fbm(p*0.8 + 3.0, 3))*0.25);
  float edge = w.y - w.x;
  float stoneM = smoothstep(0.035, 0.13, edge);
  float dome = smoothstep(0.0, 0.5, edge);
  float fine = fbm(uv*40.0, 3)*0.5+0.5;
  h = 0.12 + 0.76*sqrt(dome)*stoneM + 0.1*fine;
  vec3 sc = mix(vec3(0.26, 0.26, 0.27), vec3(0.42, 0.39, 0.35), w.z);
  sc = mix(sc, vec3(0.30, 0.32, 0.36), step(0.8, w.z)*0.6);
  sc *= 0.72 + 0.42*fine;
  vec3 mortar = vec3(0.20, 0.19, 0.17)*(0.8 + 0.3*fine);
  float mossM = smoothstep(0.55, 0.75, fbm(uv*3.0 + seed, 3)*0.5+0.5)*(1.0 - stoneM);
  mortar = mix(mortar, vec3(0.08, 0.13, 0.03), mossM);
  alb = mix(mortar, sc, stoneM);
  r = mix(0.95, 0.58 + 0.25*fine, stoneM);
}
void gravelTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  vec2 p = uv + seed;
  vec2 wp = p + 0.035*vec2(fbm(p*9.0, 2), fbm(p*9.0 + 4.0, 2));
  vec3 w1 = worley(wp*5.0); vec3 w2 = worley(wp*10.0 + 3.7); vec3 w3 = worley(wp*19.0 + 1.3);
  float d1 = smoothstep(0.0, 0.42, w1.y - w1.x), d2 = smoothstep(0.0, 0.36, w2.y - w2.x), d3 = smoothstep(0.0, 0.3, w3.y - w3.x);
  float h1 = sqrt(d1), h2 = sqrt(d2)*0.75, h3 = sqrt(d3)*0.5;
  float id = h1 >= max(h2, h3) ? w1.z : (h2 >= h3 ? w2.z : w3.z);
  h = max(h1, max(h2, h3));
  vec3 c = mix(vec3(0.19, 0.19, 0.19), vec3(0.40, 0.36, 0.30), hash11(id*13.1));
  c = mix(c, vec3(0.34, 0.21, 0.13), step(0.80, hash11(id*7.7))*0.75);
  c = mix(c, vec3(0.50, 0.48, 0.45), step(0.91, hash11(id*3.3))*0.6);
  c = mix(c, vec3(0.12, 0.13, 0.14), step(0.86, hash11(id*5.9))*0.8);
  c *= 0.78 + 0.32*(fbm(p*48.0, 2)*0.5 + 0.5);
  alb = mix(vec3(0.07, 0.055, 0.04), c, smoothstep(0.05, 0.35, h));
  r = mix(0.95, 0.45, h);
}
void sandTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  vec2 p = uv + seed;
  float rip = sin(p.x*26.0 + fbm(p*3.0, 3)*4.0)*0.5+0.5;
  float g = hash12(floor(uv*512.0) + seed);
  float lumps = fbm(p*5.0, 3)*0.5+0.5;
  h = 0.4 + 0.25*rip*lumps + 0.15*lumps + 0.05*g;
  alb = mix(vec3(0.46, 0.38, 0.26), vec3(0.62, 0.53, 0.38), lumps*0.6 + rip*0.3)*(0.88 + 0.22*g);
  alb = mix(alb, vec3(0.15, 0.13, 0.12), step(0.985, g)*0.7);
  r = 0.88;
}
void snowTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  vec2 p = uv + seed;
  float big = fbm(p*2.5, 4)*0.5+0.5;
  float fine = fbm(p*25.0, 3)*0.5+0.5;
  h = 0.55 + 0.3*big + 0.1*fine;
  alb = mix(vec3(0.72, 0.80, 0.92), vec3(0.93, 0.94, 0.96), smoothstep(0.3, 0.7, h));
  float sp = step(0.994, hash12(floor(uv*600.0) + seed));
  r = mix(0.55, 0.08, sp);
  alb += sp*0.05;
}
void oreTex(vec2 uv, float seed, vec3 oc, out vec3 alb, out float h, out float r, out float e){
  stoneBase(uv, seed, alb, h, r);
  alb *= 0.8;
  vec2 nr; vec3 w = worleyV(uv*4.2 + seed*5.0, nr);
  float cl = step(0.52, w.z);
  float rad = 0.40 + 0.16*hash11(w.z*33.0);
  float ang = w.z*12.0;
  mat2 R = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 q = R*nr;
  float dd = abs(q.x)*1.25 + abs(q.y)*0.85;
  float m = cl*(1.0 - smoothstep(rad*0.88, rad, dd));
  float facet = 1.0 - dd/rad;
  float fs = q.x > 0.0 ? (q.y > 0.0 ? 1.0 : 0.72) : (q.y > 0.0 ? 0.86 : 0.58);
  alb = mix(alb, oc*fs, m);
  h = mix(h, 0.55 + 0.45*facet, m);
  r = mix(r, 0.16, m);
  e = m*(0.45 + 0.55*facet);
  float sp = step(0.996, hash12(floor(uv*256.0) + seed));
  e = max(e, sp*0.4); alb = mix(alb, oc, sp*0.5);
}
void lavaTex(vec2 uv, float seed, out vec3 alb, out float h, out float r, out float e){
  vec2 p = uv + seed;
  vec2 warp = vec2(fbm(p*3.0, 3), fbm(p*3.0 + 4.0, 3));
  vec3 w = worley(p*3.2 + warp*0.35);
  float edge = w.y - w.x;
  float crack = 1.0 - smoothstep(0.0, 0.12, edge);
  float crustN = fbm(p*14.0, 3)*0.5+0.5;
  h = smoothstep(0.0, 0.3, edge)*0.8 + crustN*0.2;
  alb = mix(vec3(0.045, 0.035, 0.03), vec3(0.10, 0.075, 0.06), crustN);
  e = clamp(crack*1.2 + (1.0 - smoothstep(0.0, 0.35, edge))*0.25, 0.0, 1.0);
  r = 0.55 + 0.3*crustN;
}
void basaltTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  stoneBase(uv, seed + 4.0, alb, h, r);
  alb = vec3(dot(alb, vec3(0.33)))*vec3(0.42, 0.40, 0.40);
  vec3 w = worley(uv*18.0 + seed);
  float hole = (1.0 - smoothstep(0.12, 0.2, w.x))*step(0.55, w.z);
  vec3 wc = worley(uv*2.2 + seed*3.0);
  float col = 1.0 - smoothstep(0.0, 0.03, wc.y - wc.x);
  h = clamp(h - hole*0.5 - col*0.4, 0.0, 1.0);
  alb *= 1.0 - 0.6*hole - 0.5*col;
  r = 0.82;
}
void mossyTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  stoneBase(uv, seed + 2.0, alb, h, r);
  float mm = smoothstep(0.42, 0.62, fbm(uv*2.8 + seed, 4)*0.5+0.5 + (1.0 - h)*0.25);
  float fuzz = fbm(uv*60.0, 3)*0.5+0.5;
  vec3 moss = mix(vec3(0.06, 0.12, 0.025), vec3(0.15, 0.23, 0.045), fuzz);
  alb = mix(alb, moss, mm);
  h = mix(h, h*0.6 + 0.35 + 0.15*fuzz, mm);
  r = mix(r, 0.92, mm);
}
void farmTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  float fr = sin(uv.y*3.14159*8.0)*0.5+0.5;
  vec3 w = worley(uv*16.0 + seed);
  float clod = smoothstep(0.0, 0.4, w.y - w.x);
  float fine = fbm(uv*40.0 + seed, 3)*0.5+0.5;
  h = fr*0.65 + clod*0.2 + fine*0.1;
  alb = mix(vec3(0.09, 0.055, 0.035), vec3(0.20, 0.13, 0.08), fr*0.7 + clod*0.3)*(0.85 + 0.3*fine);
  r = mix(0.6, 0.95, fr);
}
void roofTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  float ry = uv.y*5.0; float ri = floor(ry), rf = fract(ry);
  float rx = uv.x*4.0 + mod(ri, 2.0)*0.5; float ci = floor(rx), cf = fract(rx);
  float id = hash12(vec2(ci, ri) + seed);
  float gapX = smoothstep(0.0, 0.05, cf)*smoothstep(1.0, 0.95, cf);
  float gapY = smoothstep(0.0, 0.04, rf);
  h = mix(0.35, 1.0, 1.0 - rf*0.8)*gapX*gapY;
  float grain = fbm(uv*vec2(8.0, 40.0) + id*3.0, 3)*0.5+0.5;
  alb = mix(vec3(0.11, 0.085, 0.075), vec3(0.22, 0.15, 0.10), id)*(0.75 + 0.4*grain);
  float lich = smoothstep(0.6, 0.8, fbm(uv*3.0 + seed, 3)*0.5+0.5);
  alb = mix(alb, vec3(0.25, 0.27, 0.18), lich*0.5);
  alb *= mix(0.4, 1.0, gapX*gapY);
  r = 0.78;
}
void timberTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  float grain = fbm(vec2(uv.x*24.0, uv.y*2.0) + seed, 4)*0.5+0.5;
  float cr = 1.0 - smoothstep(0.0, 0.01, abs(gnoise(vec2(uv.x*6.0, uv.y*0.8) + seed) ));
  h = 0.7 + 0.2*grain - 0.4*cr;
  alb = mix(vec3(0.11, 0.07, 0.04), vec3(0.20, 0.13, 0.075), grain)*(1.0 - 0.6*cr);
  r = 0.7;
}
void pathTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  dirtBase(uv, seed + 9.0, alb, h, r);
  vec3 ga; float gh, gr; gravelTex(uv*0.7, seed, ga, gh, gr);
  float gm = smoothstep(0.45, 0.65, fbm(uv*4.0 + seed, 3)*0.5+0.5);
  alb = mix(alb*1.25, ga, gm*0.6);
  h = mix(h*0.6 + 0.3, gh, gm*0.6);
  r = mix(0.85, gr, gm);
}
void glassTex(vec2 uv, float seed, out vec3 alb, out float h, out float r, out float a){
  vec2 c = abs(uv - 0.5);
  float outer = smoothstep(0.405, 0.42, max(c.x, c.y));
  float mull = max(1.0 - smoothstep(0.022, 0.032, abs(uv.x - 0.5)), 1.0 - smoothstep(0.022, 0.032, abs(uv.y - 0.5)));
  float frame = max(outer, mull);
  a = frame;
  vec3 wa; float wh, wr; planks(uv*vec2(1.0, 0.25), seed, vec3(0.75, 0.7, 0.65), 1.0, wa, wh, wr);
  alb = wa;
  h = frame*(0.7 + 0.2*wh);
  r = 0.6;
}
void lanternTex(vec2 uv, float seed, out vec3 alb, out float h, out float r, out float e){
  vec2 c = abs(uv - 0.5);
  float border = smoothstep(0.34, 0.36, max(c.x, c.y));
  float bars = 1.0 - smoothstep(0.015, 0.025, abs(uv.x - 0.5));
  float cap = step(0.86, uv.y) + step(uv.y, 0.12);
  float metal = clamp(border + bars + cap, 0.0, 1.0);
  e = (1.0 - metal)*(0.75 + 0.25*(fbm(uv*5.0, 2)*0.5+0.5));
  alb = mix(vec3(1.0, 0.78, 0.5), vec3(0.035, 0.035, 0.04), metal);
  h = metal*0.8 + 0.15;
  r = mix(0.15, 0.45, metal);
}
void doorTex(vec2 uv, float seed, out vec3 alb, out float h, out float r){
  planks(vec2(uv.y, uv.x), seed + 5.0, vec3(0.62, 0.52, 0.45), 3.0, alb, h, r);
  float strap = (1.0 - smoothstep(0.035, 0.045, abs(uv.y - 0.22)))*step(0.1, uv.x)*step(uv.x, 0.9) + (1.0 - smoothstep(0.035, 0.045, abs(uv.y - 0.78)))*step(0.1, uv.x)*step(uv.x, 0.9);
  strap = clamp(strap, 0.0, 1.0);
  alb = mix(alb, vec3(0.05, 0.05, 0.055), strap);
  h = mix(h, 0.95, strap);
  r = mix(r, 0.45, strap);
}

void gen(int L, vec2 uv, out vec3 alb, out float h, out float r, out float e, out float a){
  e = 0.0; a = 1.0; r = 0.8; h = 0.5; alb = vec3(0.5);
  if (L == L_STONE) stoneBase(uv, 0.0, alb, h, r);
  else if (L == L_STONE2) stoneBase(uv, 7.0, alb, h, r);
  else if (L == L_DIRT) dirtBase(uv, 0.0, alb, h, r);
  else if (L == L_GRASS_TOP) grassTop(uv, 0.0, alb, h, r);
  else if (L == L_GRASS_SIDE) grassSide(uv, 0.0, alb, h, r);
  else if (L == L_BARK) bark(uv, 0.0, vec3(0.29, 0.22, 0.155), vec3(0.07, 0.05, 0.034), 7.0, alb, h, r);
  else if (L == L_PINEBARK) bark(uv, 3.0, vec3(0.30, 0.17, 0.10), vec3(0.08, 0.045, 0.03), 4.5, alb, h, r);
  else if (L == L_LOG_TOP) logTop(uv, 0.0, alb, h, r);
  else if (L == L_LEAVES) leavesTex(uv, 0.0, vec3(0.115, 0.215, 0.045), alb, h, r, a);
  else if (L == L_PINE) pineTex(uv, 0.0, alb, h, r, a);
  else if (L == L_PLANKS) planks(uv, 0.0, vec3(1.0), 4.0, alb, h, r);
  else if (L == L_COBBLE) cobble(uv, 0.0, alb, h, r);
  else if (L == L_GRAVEL) gravelTex(uv, 0.0, alb, h, r);
  else if (L == L_SAND) sandTex(uv, 0.0, alb, h, r);
  else if (L == L_SNOW) snowTex(uv, 0.0, alb, h, r);
  else if (L == L_ORE_B) oreTex(uv, 1.0, vec3(0.10, 0.32, 0.95), alb, h, r, e);
  else if (L == L_ORE_R) oreTex(uv, 2.0, vec3(0.85, 0.08, 0.05), alb, h, r, e);
  else if (L == L_ORE_G) oreTex(uv, 3.0, vec3(0.95, 0.58, 0.12), alb, h, r, e);
  else if (L == L_LAVA) lavaTex(uv, 0.0, alb, h, r, e);
  else if (L == L_BASALT) basaltTex(uv, 0.0, alb, h, r);
  else if (L == L_MOSSY) mossyTex(uv, 0.0, alb, h, r);
  else if (L == L_FARM) farmTex(uv, 0.0, alb, h, r);
  else if (L == L_ROOF) roofTex(uv, 0.0, alb, h, r);
  else if (L == L_TIMBER) timberTex(uv, 0.0, alb, h, r);
  else if (L == L_PATH) pathTex(uv, 0.0, alb, h, r);
  else if (L == L_GLASS) glassTex(uv, 0.0, alb, h, r, a);
  else if (L == L_LANTERN) lanternTex(uv, 0.0, alb, h, r, e);
  else if (L == L_DOOR) doorTex(uv, 0.0, alb, h, r);
  else if (L == L_SNOW_SIDE){
    stoneBase(uv, 5.0, alb, h, r);
    float edge = 0.70 + 0.10*(fbm(vec2(uv.x*6.0, 3.0), 3)*0.5+0.5);
    float sm = smoothstep(edge - 0.015, edge + 0.015, uv.y) + (1.0 - smoothstep(0.25, 0.35, h))*0.6*smoothstep(0.3, 0.6, uv.y);
    sm = clamp(sm, 0.0, 1.0);
    vec3 sa; float sh, sr; snowTex(uv, 1.0, sa, sh, sr);
    alb = mix(alb, sa, sm); h = mix(h, 0.6 + 0.4*sh, sm); r = mix(r, sr, sm);
  }
}

vec3 srgbEnc(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  vec3 alb; float h, r, e, a;
  gen(LAYER_ID, vUv, alb, h, r, e, a);
  if (uMode == 0) gl_FragColor = vec4(srgbEnc(alb), h);
  else gl_FragColor = vec4(r, e, a, 1.0);
}
`;

const FS_VERT = /* glsl */`
out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const NRM_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uH; uniform sampler2D uM; uniform float uStrength;
in vec2 vUv;
float H(vec2 o){ vec2 ts = 1.0/vec2(textureSize(uH, 0)); return texture(uH, clamp(vUv + o*ts, ts*0.5, 1.0 - ts*0.5)).a; }
void main(){
  float tl = H(vec2(-1, 1)), t = H(vec2(0, 1)), tr = H(vec2(1, 1));
  float l = H(vec2(-1, 0)), rr = H(vec2(1, 0));
  float bl = H(vec2(-1, -1)), b = H(vec2(0, -1)), br = H(vec2(1, -1));
  float dx = (tr + 2.0*rr + br) - (tl + 2.0*l + bl);
  float dy = (tl + 2.0*t + tr) - (bl + 2.0*b + br);
  vec3 n = normalize(vec3(-dx*uStrength, -dy*uStrength, 1.0));
  vec4 m = texture(uM, vUv);
  gl_FragColor = vec4(n.xy*0.5 + 0.5, m.r, m.g);
}
`;

// normal depth (metres of relief for height 0..1) per layer
const LAYER_RELIEF = {
  STONE: 0.035, STONE2: 0.035, DIRT: 0.022, GRASS_TOP: 0.02, GRASS_SIDE: 0.02, BARK: 0.045, LOG_TOP: 0.012, LEAVES: 0.012, PINE: 0.01,
  PLANKS: 0.014, COBBLE: 0.055, GRAVEL: 0.03, SAND: 0.008, SNOW: 0.02, ORE_B: 0.04, ORE_R: 0.04, ORE_G: 0.04, LAVA: 0.04, BASALT: 0.035,
  MOSSY: 0.035, FARM: 0.05, ROOF: 0.03, TIMBER: 0.015, PATH: 0.016, GLASS: 0.012, LANTERN: 0.02, DOOR: 0.016, PINEBARK: 0.045, SNOW_SIDE: 0.03,
};

async function generateTextures(renderer) {
  const S = TEX_SIZE;
  const opts = { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const rtA = new THREE.WebGLRenderTarget(S, S, opts), rtM = new THREE.WebGLRenderTarget(S, S, opts), rtN = new THREE.WebGLRenderTarget(S, S, opts);
  const genMats = [];
  for (let L = 0; L < NLAYERS; L++) genMats.push(new THREE.ShaderMaterial({ defines: { LAYER_ID: L }, uniforms: { uMode: { value: 0 } }, vertexShader: FS_VERT, fragmentShader: GEN_FRAG, depthTest: false, depthWrite: false }));
  const nrmMat = new THREE.ShaderMaterial({ uniforms: { uH: { value: rtA.texture }, uM: { value: rtM.texture }, uStrength: { value: 1 } }, vertexShader: FS_VERT, fragmentShader: NRM_FRAG, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), genMats[0]); quad.frustumCulled = false;
  { // compile all generator programs in parallel (KHR_parallel_shader_compile)
    const cs = new THREE.Scene();
    for (const m of [...genMats, nrmMat]) { const q = new THREE.Mesh(quad.geometry, m); q.frustumCulled = false; cs.add(q); }
    const tc = performance.now();
    await renderer.compileAsync(cs, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    logT(`texture shaders compiled in ${((performance.now() - tc) / 1000).toFixed(1)}s`);
  }
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const albData = new Uint8Array(S * S * 4 * NLAYERS), nrmData = new Uint8Array(S * S * 4 * NLAYERS);
  const tA = new Uint8Array(S * S * 4), tM = new Uint8Array(S * S * 4), tN = new Uint8Array(S * S * 4);
  const names = Object.keys(LY);
  const alphaLayers = new Set([LY.LEAVES, LY.PINE, LY.GLASS]);
  for (let L = 0; L < NLAYERS; L++) {
    const genMat = genMats[L]; quad.material = genMat;
    genMat.uniforms.uMode.value = 0; renderer.setRenderTarget(rtA); renderer.render(scene, cam);
    genMat.uniforms.uMode.value = 1; renderer.setRenderTarget(rtM); renderer.render(scene, cam);
    quad.material = nrmMat; nrmMat.uniforms.uStrength.value = (LAYER_RELIEF[names[L]] || 0.02) * 128.0 * (S / 1024);
    renderer.setRenderTarget(rtN); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rtA, 0, 0, S, S, tA);
    renderer.readRenderTargetPixels(rtM, 0, 0, S, S, tM);
    renderer.readRenderTargetPixels(rtN, 0, 0, S, S, tN);
    const off = L * S * S * 4;
    albData.set(tA, off);
    if (alphaLayers.has(L)) for (let i = 0; i < S * S; i++) albData[off + i * 4 + 3] = tM[i * 4 + 2];
    nrmData.set(tN, off);
  }
  renderer.setRenderTarget(null);
  rtA.dispose(); rtM.dispose(); rtN.dispose(); genMats.forEach(m => m.dispose()); nrmMat.dispose();
  const mk = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, S, S, NLAYERS);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 16; t.needsUpdate = true;
    return t;
  };
  return { alb: mk(albData, true), nrm: mk(nrmData, false), raw: { albData, nrmData, S } };
}
