// ===================== texgen: GPU-baked procedural PBR material arrays =====================
// Array A: albedo (sRGB) + height/alpha.  Array N: normal.xy, ao, roughness.  Array C: metal, emissive, sparkle, tint mask
const TEXGEN_DEFS = TEX_NAMES.map((n, i) => `#define L_${n.toUpperCase()} ${i}`).join('\n');
const TEXGEN_GLSL = /* glsl */`
precision highp float; precision highp int;
${TEXGEN_DEFS}
uniform int uL; uniform int uPass; uniform float uRes;
uniform highp sampler2DArray uA;
in vec2 vUv; out vec4 oCol;
const float PI = 3.14159265;
float h21(vec2 p){ p = fract(p*vec2(233.34, 851.73)); p += dot(p, p+23.45); return fract(p.x*p.y); }
vec2 h22(vec2 p){ vec3 a = fract(p.xyx*vec3(123.34,234.34,345.65)); a += dot(a, a+34.45); return fract(vec2(a.x*a.y, a.y*a.z)); }
vec3 h32(vec2 p){ vec3 a = fract(p.xyx*vec3(.1031,.1030,.0973)); a += dot(a, a.yxz+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
float vn(vec2 p, vec2 per){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  float a=h21(mod(i,per)), b=h21(mod(i+vec2(1,0),per)), c=h21(mod(i+vec2(0,1),per)), d=h21(mod(i+vec2(1,1),per));
  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y); }
float gn(vec2 p, vec2 per){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  vec2 ga=h22(mod(i,per))*2.-1., gb=h22(mod(i+vec2(1,0),per))*2.-1., gc=h22(mod(i+vec2(0,1),per))*2.-1., gd=h22(mod(i+vec2(1,1),per))*2.-1.;
  float a=dot(ga,f), b=dot(gb,f-vec2(1,0)), c=dot(gc,f-vec2(0,1)), d=dot(gd,f-vec2(1,1));
  return 0.5+0.7*mix(mix(a,b,u.x),mix(c,d,u.x),u.y); }
// fbm over unit tile: s = base cells per tile (integer)
float fbm(vec2 uv, float s, int oct){ float a=0.5, t=0., n=0.; for(int i=0;i<8;i++){ if(i>=oct) break; t+=a*gn(uv*s+float(i)*7.31, vec2(s)); n+=a; a*=0.5; s*=2.; } return t/n; }
float fbmA(vec2 uv, vec2 s, int oct){ float a=0.5, t=0., n=0.; for(int i=0;i<8;i++){ if(i>=oct) break; t+=a*gn(uv*s+float(i)*7.31, s); n+=a; a*=0.5; s*=2.; } return t/n; }
float ridged(vec2 uv, float s, int oct){ float a=0.5, t=0., n=0.; for(int i=0;i<8;i++){ if(i>=oct) break; t+=a*(1.-abs(gn(uv*s+float(i)*3.1, vec2(s))*2.-1.)); n+=a; a*=0.5; s*=2.; } return t/n; }
// periodic worley: x=F1 y=F2 zw=cell id
vec4 wor(vec2 p, vec2 per){ vec2 i=floor(p), f=fract(p); float F1=9., F2=9.; vec2 id=vec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,per); vec2 o=h22(c); vec2 r=g+o-f; float d=dot(r,r);
    if(d<F1){ F2=F1; F1=d; id=c; } else if(d<F2) F2=d; }
  return vec4(sqrt(F1), sqrt(F2), id); }
// worley with jitter control
vec4 worJ(vec2 p, vec2 per, float j){ vec2 i=floor(p), f=fract(p); float F1=9., F2=9.; vec2 id=vec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,per); vec2 o=0.5+(h22(c)-0.5)*j; vec2 r=g+o-f; float d=dot(r,r);
    if(d<F1){ F2=F1; F1=d; id=c; } else if(d<F2) F2=d; }
  return vec4(sqrt(F1), sqrt(F2), id); }
float sat(float x){ return clamp(x,0.,1.); }
vec3 srgb(vec3 c){ return pow(c, vec3(2.2)); } // author colours in sRGB-ish, convert to linear
struct M { vec3 a; float h; float r; float m; float e; float s; float t; float al; };
M mk(vec3 a, float h, float r){ M o; o.a=a; o.h=h; o.r=r; o.m=0.; o.e=0.; o.s=0.; o.t=0.; o.al=1.; return o; }

// ---------- reusable material builders ----------
M granite(vec2 uv, vec3 base, float lichen){
  float big = fbm(uv, 3., 5), mid = fbm(uv + 7.7, 8., 4);
  vec4 w = wor(uv*4., vec2(4.));
  float crackMask = smoothstep(0.62, 0.72, fbm(uv + 2.3, 3., 3));
  float crack = smoothstep(0.035, 0.0, w.y - w.x) * crackMask;
  vec4 g = wor(uv*64., vec2(64.)); vec3 gc = h32(g.zw);
  float grain = gn(uv*190., vec2(190.)), grain2 = gn(uv*90., vec2(90.));
  vec3 a = base * (0.84 + 0.22*big + 0.1*(mid - 0.5)) * (0.93 + 0.12*grain + 0.06*grain2);
  float fl = smoothstep(0.34, 0.22, g.x);
  vec3 flc = gc.x > 0.7 ? vec3(0.66,0.64,0.6) : gc.x > 0.45 ? base*vec3(1.18,1.04,0.94) : gc.x > 0.25 ? base*0.75 : vec3(0.07,0.07,0.075);
  a = mix(a, flc, fl*0.38);
  // iron staining & weathering streaks
  float stain = smoothstep(0.6, 0.8, fbm(uv + 11.1, 4., 4)) * 0.5;
  a = mix(a, a*vec3(1.1, 0.92, 0.75), stain);
  float h = 0.5 + 0.28*big + 0.12*mid + 0.05*grain - 0.4*crack;
  a *= 1. - 0.5*crack;
  float r = 0.74 + 0.1*grain - (gc.x>0.7 ? 0.22*fl : 0.);
  M o = mk(a, h, r); o.s = (gc.x>0.7?fl:0.)*0.6;
  if (lichen > 0.) { float l = smoothstep(0.66, 0.74, fbm(uv+0.37, 5., 4) + (h - 0.5)*0.2) * lichen; float lt = gn(uv*110., vec2(110.));
    o.a = mix(o.a, mix(vec3(0.36,0.38,0.27), vec3(0.48,0.44,0.25), lt), l*0.75); o.h += l*0.03; o.r = mix(o.r, 0.95, l); }
  return o;
}

M stonesCells(vec2 uv, float cells, vec3 base, float mortarW, vec3 mortar, float jit){
  vec4 w = worJ(uv*cells, vec2(cells), jit);
  float edge = w.y - w.x; vec3 cc = h32(w.zw);
  float dome = sat(edge / (mortarW*2.5)); dome = sqrt(dome);
  float bump = fbm(uv + cc.xy, 6., 4);
  vec3 a = base * (0.7 + 0.6*cc.x) * vec3(1.0+0.12*(cc.y-0.5), 1., 1.0-0.1*(cc.z-0.5));
  a *= 0.85 + 0.3*bump;
  float m = smoothstep(mortarW, mortarW*0.4, edge);
  a = mix(a, mortar*(0.8+0.4*gn(uv*120., vec2(120.))), m);
  float h = mix(0.25 + 0.7*dome + 0.08*bump, 0.12 + 0.1*gn(uv*80.,vec2(80.)), m);
  M o = mk(a, h, mix(0.72 + 0.15*cc.z, 0.95, m));
  return o;
}
M dirtM(vec2 uv){
  float f = fbm(uv, 5., 5), f2 = fbm(uv + 3.3, 14., 4);
  vec4 cl = worJ(uv*24., vec2(24.), 0.9); float clod = sqrt(smoothstep(0.0, 0.7, cl.y - cl.x)) * 0.6 + 0.4*fbm(uv, 30., 3);
  float gr = gn(uv*220., vec2(220.)), gr2 = gn(uv*110., vec2(110.));
  vec3 a = srgb(vec3(0.33,0.25,0.18)) * (0.72 + 0.4*f) * (0.88 + 0.2*gr + 0.1*gr2) * (0.9 + 0.2*h21(cl.zw));
  // organic dark matter
  a = mix(a, srgb(vec3(0.16,0.12,0.09)), smoothstep(0.55, 0.75, f2)*0.6);
  vec4 pb = wor(uv*28., vec2(28.)); vec3 pc = h32(pb.zw); float peb = smoothstep(0.24, 0.14, pb.x) * step(0.86, pc.x);
  a = mix(a, srgb(mix(vec3(0.42,0.39,0.35), vec3(0.5,0.42,0.33), pc.y))*(0.6+0.5*pc.z), peb);
  float rt = abs(gn(uv*vec2(3.,6.)+fbm(uv,4.,3)*1.7, vec2(3.,6.)) - 0.5); float root = smoothstep(0.006, 0.0, rt) * step(0.7, vn(uv*4.,vec2(4.)));
  a = mix(a, srgb(vec3(0.42,0.32,0.22)), root*0.6);
  float h = 0.3 + 0.25*clod + 0.25*f + 0.1*gr + 0.15*peb;
  return mk(a, h, 0.92 - peb*0.1);
}

M grassTopM(vec2 uv){
  float lf = fbm(uv, 3., 4), mf = fbm(uv + 5.3, 10., 4);
  vec3 col = vec3(0.11 + 0.05*lf); float hh = 0.1; float dead = 0.;
  for (int k=0;k<4;k++){
    float s = 18. + float(k)*11.;
    vec2 q = uv*s; vec2 ci = floor(q);
    for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){
      vec2 c = ci + vec2(x,y); vec2 cm = mod(c, vec2(s)); vec3 r = h32(cm + float(k)*17.3); vec3 r2 = h32(cm*1.7 + float(k)*5.1 + 3.);
      vec2 p0 = c + r.xy; float ang = r.z*6.2832; vec2 d = vec2(cos(ang), sin(ang)); float L = 0.9 + r2.x*1.1;
      vec2 pa = q - p0; float t = clamp(dot(pa, d)/L, 0., 1.); float dist = length(pa - d*t*L);
      float wdt = mix(0.11, 0.015, t) * (0.7 + 0.6*r2.y);
      float cov = smoothstep(wdt, wdt*0.4, dist);
      if (cov > 0.01) {
        float lay = float(k)*0.22 + t*0.18;
        if (lay + cov*0.1 > hh) {
          float isDead = step(0.93, r2.z);
          float sh = (0.38 + 0.4*t + 0.18*r2.y) * (0.85 + 0.3*lf);
          vec3 bc = vec3(sh) * mix(vec3(0.95,1.0,0.9), vec3(1.15,1.05,0.75), r.x*0.7);
          bc = mix(bc, srgb(vec3(0.62,0.52,0.32))*(0.7+0.5*t), isDead);
          col = mix(col, bc, cov); hh = mix(hh, lay + 0.2, cov); dead = mix(dead, isDead, cov);
        }
      }
    }
  }
  float soil = smoothstep(0.7, 0.78, fbm(uv+11., 6., 4));
  M o = mk(col, hh, 0.85);
  o.a = mix(o.a, dirtM(uv).a, soil*0.7); o.t = (1. - dead) * (1. - soil*0.7); o.h = mix(o.h, 0.1, soil*0.7);
  return o;
}

M sandM(vec2 uv, float wet){
  float f = fbm(uv, 5., 5);
  float rip = sin((uv.y*9. + uv.x*2. + fbm(uv, 3., 3)*2.2)*6.2832*1.)*0.5+0.5;
  rip = smoothstep(0.0, 1.0, rip);
  float gr = h21(floor(uv*512.)); float gr2 = gn(uv*200., vec2(200.));
  vec3 a = srgb(vec3(0.84,0.74,0.56)) * (0.82 + 0.25*f) * (0.9+0.18*gr2);
  vec3 mineral = h32(floor(uv*400.));
  a = mix(a, mineral.x>0.5? srgb(vec3(0.3,0.28,0.26)) : srgb(vec3(0.95,0.9,0.82)), step(0.965, gr)*0.7);
  float h = 0.5 + 0.28*rip*(1.-wet*0.5) + 0.15*f + 0.05*gr2;
  M o = mk(a*(1.-0.45*wet), h, mix(0.92, 0.38, wet));
  o.s = step(0.985, gr) * (1.-wet*0.5);
  return o;
}
M gravelM(vec2 uv, float s, float ang){
  vec4 w = worJ(uv*s, vec2(s), 0.95); vec3 c = h32(w.zw);
  float edge = w.y - w.x;
  float dome = ang > 0.5 ? sat(edge*2.2) : sqrt(sat(edge*1.8));
  vec3 col = c.x < 0.4 ? srgb(vec3(0.55,0.53,0.5)) : c.x < 0.65 ? srgb(vec3(0.48,0.42,0.36)) : c.x < 0.85 ? srgb(vec3(0.36,0.36,0.37)) : srgb(vec3(0.58,0.44,0.32));
  if (ang > 0.5) col = mix(srgb(vec3(0.42,0.43,0.45)), srgb(vec3(0.3,0.31,0.33)), c.y);
  col *= 0.75 + 0.45*c.y;
  float gap = smoothstep(0.1, 0.0, edge);
  col *= 1. - 0.75*gap;
  col *= 0.9 + 0.2*gn(uv*150., vec2(150.));
  return mk(col, dome*0.85 + 0.1*c.z, 0.7 + 0.2*c.z + gap*0.1);
}
M layered(vec2 uv, vec3 c1, vec3 c2, vec3 c3, float bands, float hard){
  float warp = fbm(uv, 2., 3)*0.12 + fbm(uv, 8., 3)*0.03;
  float y = uv.y + warp;
  float b = y*bands; float bi = floor(b); float fb = fract(b);
  vec3 r = h32(vec2(mod(bi, bands), 3.));
  vec3 col = r.x < 0.33 ? c1 : r.x < 0.66 ? c2 : c3;
  col *= 0.85 + 0.3*r.y;
  float lam = gn(vec2(uv.x*2., y*bands*6.), vec2(2., bands*6.));
  col *= 0.88 + 0.24*lam;
  float pits = smoothstep(0.15, 0.05, wor(uv*vec2(10.,18.), vec2(10.,18.)).x) * step(0.5, r.z);
  float edge = smoothstep(0.0, 0.08, fb) * smoothstep(1.0, 0.9, fb);
  float h = 0.45 + 0.35*(r.y) * hard + 0.15*lam - 0.25*(1.-edge)*hard - pits*0.3;
  col *= 1. - pits*0.3;
  return mk(col, h, 0.85 + 0.1*lam);
}
M barkM(vec2 uv, vec3 base, float furrow, float plates){
  vec2 q = vec2(uv.x, uv.y*0.5);
  float w = fbmA(q + vec2(0., fbm(uv, 3., 2)*0.25), vec2(5., 2.), 4);
  float r = 1. - abs(gn(vec2(q.x*8. + w*2.2, q.y*1.5), vec2(8., 1.))*2.-1.);
  r = pow(r, 1.5);
  float fine = fbmA(uv, vec2(24., 6.), 3);
  vec4 pl = worJ(vec2(uv.x*5., uv.y*2.5), vec2(5., 2.5), 0.9);
  float plate = smoothstep(0.0, 0.25, pl.y - pl.x);
  float h = mix(r*0.75 + 0.2*fine, plate*0.7+0.2*fine, plates);
  vec3 a = base * (0.55 + 0.75*h) * (0.85 + 0.3*h21(pl.zw)*plates);
  a = mix(a*0.45, a, smoothstep(0.05, 0.35, h)); // dark deep furrows
  M o = mk(a, h, 0.86 + 0.1*(1.-h));
  float lich = smoothstep(0.7, 0.78, fbm(uv+5., 4., 4)) * smoothstep(0.3, 0.6, h);
  o.a = mix(o.a, srgb(vec3(0.5,0.55,0.42)), lich*0.6);
  return o;
}
M ringsM(vec2 uv, vec3 wood, vec3 bark, float rings){
  vec2 c = uv - 0.5; float warp = fbm(uv, 3., 3)*0.06;
  float r = length(c) + warp; float ang = atan(c.y, c.x);
  float ring = fract(r*rings*(1. + 0.15*sin(r*9.)) + fbm(vec2(ang/6.28+0.5, r*3.), vec2(8., 3.).x, 3)*0.6 + fbm(uv, 12., 2)*0.25);
  float rl = smoothstep(0.0, 0.35, ring) * smoothstep(1.0, 0.55, ring); rl = mix(0.5, rl, 0.55);
  vec3 a = wood * (0.78 + 0.25*rl) * (1. - 0.25*smoothstep(0.1, 0.0, r));
  float crack = smoothstep(0.02, 0.0, abs(sin(ang*3. + 1.3)) ) * smoothstep(0.1, 0.4, r) * smoothstep(0.47, 0.3, r);
  a *= 1. - crack*0.7;
  float saw = gn(vec2(uv.x*80., uv.y*3.), vec2(80.,3.));
  a *= 0.94 + 0.12*saw;
  float edgeB = smoothstep(0.43, 0.47, max(abs(c.x), abs(c.y)) + warp*0.5);
  M o = mk(mix(a, bark, edgeB), 0.6 + 0.15*rl - crack*0.4 + edgeB*0.2 - 0.05*saw, mix(0.7, 0.9, edgeB));
  return o;
}
M planksM(vec2 uv, vec3 wood, float boards, float seed){
  float bi = floor(uv.y*boards); float fy = fract(uv.y*boards);
  vec3 r = h32(vec2(bi, seed));
  float off = r.x*3.;
  float joint = fract(uv.x + r.y); // end joints
  vec2 g = vec2(uv.x*1. + off, fy);
  float grain = fbmA(vec2(uv.x*2., uv.y*boards*3.) + vec2(fbm(uv+r.xy, 2., 2)*0.5, 0.), vec2(2., boards*3.), 4);
  float lines = sin((uv.y*boards*7. + grain*6. + fbm(uv,4.,2)*2.)*6.2832)*0.5+0.5;
  float knot = smoothstep(0.1, 0.0, length((vec2(fract(uv.x + r.z), fy) - vec2(0.5,0.5))*vec2(4.,1.)) - 0.05) * step(0.7, r.z);
  vec3 a = wood * (0.78 + 0.22*r.z) * (0.85 + 0.25*lines) * (0.9 + 0.2*grain);
  a = mix(a, wood*0.35, knot);
  float gap = smoothstep(0.035, 0.0, fy) + smoothstep(0.965, 1.0, fy);
  float endj = smoothstep(0.006, 0.0, abs(joint - 0.5)) * step(0.4, r.x);
  gap = max(gap, endj);
  // nail holes near board ends
  vec2 nh = vec2(fract(uv.x + r.y + 0.47), fy);
  float nail = smoothstep(0.03, 0.015, length((nh - vec2(0.5, 0.5))*vec2(boards*1.0, 1.))) ;
  nail += smoothstep(0.03, 0.015, length((nh - vec2(0.53, 0.5))*vec2(boards*1.0, 1.)));
  nail *= step(0.4, r.x);
  a *= 1. - gap*0.8; a = mix(a, vec3(0.03,0.025,0.02), sat(nail));
  float h = 0.75 + 0.1*lines + 0.05*grain - gap*0.7 - sat(nail)*0.3;
  M o = mk(a, h, 0.62 + 0.15*grain + gap*0.3); o.m = sat(nail)*0.6;
  return o;
}
// leaf cluster atlas (cutout). kind: 0 oak 1 birch 2 pine 3 blossom 4 willow
M leavesM(vec2 uv, int kind){
  M o = mk(vec3(0.), 0., 0.7); o.al = 0.; float best = 0.;
  vec3 col = vec3(0.); float hh = 0.;
  // twig skeleton: few branches from bottom-centre
  float tw = 0.;
  for (int b=0;b<4;b++){
    vec3 r = h32(vec2(float(b), float(kind)*7.+1.));
    vec2 p0 = vec2(0.5, 0.06), p1 = vec2(0.15 + r.x*0.7, 0.55 + r.y*0.35);
    vec2 pa = uv - p0, ba = p1 - p0; float t = sat(dot(pa,ba)/dot(ba,ba)); float d = length(pa - ba*t);
    float tk = mix(0.007, 0.0025, t);
    tw = max(tw, smoothstep(tk, tk*0.4, d));
  }
  int N = kind==2 ? 0 : kind==1 ? 85 : kind==4 ? 70 : kind==3 ? 50 : 75;
  for (int i=0;i<90;i++){
    if (i>=N) break;
    vec3 r = h32(vec2(float(i)*1.37+3., float(kind)*11.+5.));
    vec3 r2 = h32(vec2(float(i)*2.11+9., float(kind)*3.+1.));
    vec2 c = vec2(0.1 + r.x*0.8, 0.1 + r.y*0.8); if (length(c - 0.5) > 0.42) c = 0.5 + (c - 0.5)*0.75;
    float ang = (r.z-0.5)*3.0 + (c.x-0.5)*2.2 + 1.5708;
    float len = kind==1 ? 0.05 + r2.x*0.03 : kind==4 ? 0.1 + r2.x*0.05 : 0.065 + r2.x*0.035;
    float wid = kind==1 ? 0.03 : kind==4 ? 0.014 : 0.04;
    vec2 d = uv - c; float ca = cos(ang), sa = sin(ang);
    vec2 l = vec2(dot(d, vec2(ca, sa)), dot(d, vec2(-sa, ca))); // l.x along leaf
    float t = l.x/len; // -1..1
    if (abs(t) > 1.) continue;
    float prof = sqrt(max(0., 1. - t*t)) * (kind==0 ? (0.75 + 0.25*sin(t*12.)) : 1.) * (t > 0. ? (1.-t*0.35) : 1.);
    float w = wid * prof;
    float inside = smoothstep(w, w - 0.006, abs(l.y));
    if (inside <= 0.) continue;
    float vein = smoothstep(0.004, 0.0, abs(l.y)) * 0.35 + smoothstep(0.003, 0.0, abs(fract((l.x - abs(l.y)*0.8)*40./len*0.05) - 0.5)*0.02)*0.0;
    float sv = abs(sin((l.x*1.2 - abs(l.y))*90.)); float side = smoothstep(0.08, 0.0, sv) * 0.12;
    float shade = 0.75 + 0.25*r2.y + 0.25*(l.y/wid);
    vec3 lc;
    if (kind==3) { lc = r2.z > 0.35 ? mix(vec3(0.98,0.62,0.74), vec3(1.0,0.85,0.9), r2.y) : vec3(0.45,0.55,0.3); }
    else lc = vec3(0.55 + 0.25*r2.z) * mix(vec3(0.9,1.0,0.75), vec3(1.15,1.05,0.65), r2.y*0.6);
    lc *= shade; lc *= 1. + vein*0.4 - side;
    if (inside >= best*0.9) { col = lc; hh = 0.5 + 0.5*prof; best = inside; o.al = max(o.al, inside); }
  }
  if (kind==3) { // blossom: five-petal flowers sprinkled
    for (int i=0;i<22;i++){
      vec3 r = h32(vec2(float(i)*3.7+1., 91.)); vec2 c = vec2(0.12 + r.x*0.76, 0.12 + r.y*0.76);
      vec2 d = uv - c; float a = atan(d.y, d.x) + r.z*6.; float rr = length(d);
      float pet = 0.038*(0.6 + 0.4*abs(cos(a*2.5)));
      float f = smoothstep(pet, pet-0.005, rr);
      if (f > 0.) { col = mix(vec3(1.0,0.72,0.82), vec3(1.0,0.92,0.95), smoothstep(0.03, 0.0, rr)) * (0.85+0.15*r.z); col = mix(col, vec3(0.9,0.5,0.4), smoothstep(0.008,0.0,rr)); o.al = max(o.al, f); hh = 0.8; }
    }
  }
  if (kind==2) { // pine: dense needle sprays along many twigs
    for (int b=0;b<9;b++){
      vec3 r = h32(vec2(float(b), 41.));
      vec2 p0 = vec2(0.5 + (r.x-0.5)*0.5, 0.05 + r.y*0.25), p1 = vec2(0.08 + r.z*0.84, 0.55 + h21(vec2(float(b),3.))*0.4);
      vec2 ba = p1 - p0; vec2 dir = normalize(ba); vec2 nrm = vec2(-dir.y, dir.x); float blen = length(ba);
      vec2 pa = uv - p0; float t = sat(dot(pa, dir)/blen); float d = dot(pa, nrm);
      float along = dot(pa, dir);
      if (along < -0.03 || along > blen + 0.06) continue;
      // twig
      float twd = abs(d); if (twd < 0.004 && along > 0. && along < blen) { col = srgb(vec3(0.28,0.2,0.13)); o.al = 1.; hh = 0.6; }
      // needles: each side, angled forward, packed every ~0.012
      for (int sd=0; sd<2; sd++){
        float sg = sd==0 ? 1. : -1.;
        vec2 nd = normalize(dir*0.55 + nrm*sg);
        float sp = 0.011; float k0 = floor(along/sp);
        for (int m=-4;m<=0;m++){
          float kk = k0 + float(m); if (kk < 0. || kk*sp > blen) continue;
          vec2 base = p0 + dir*(kk*sp);
          vec2 e = uv - base; float aa = dot(e, nd), cc = dot(e, vec2(-nd.y, nd.x));
          float L = 0.075*(1. - kk*sp/blen*0.45) * (0.8 + 0.4*h21(vec2(kk, float(b*2+sd))));
          float nn = smoothstep(0.0032, 0.0012, abs(cc)) * step(0., aa) * step(aa, L);
          if (nn > 0.) { col = vec3(0.42 + 0.22*h21(vec2(kk, float(b*3+sd)))) * vec3(0.8,1.0,0.85) * (0.75 + 0.35*aa/L); o.al = max(o.al, nn); hh = 0.7; }
        }
      }
    }
  }
  if (tw > o.al*0.9) { col = srgb(vec3(0.3,0.22,0.15)); o.al = max(o.al, tw); hh = 0.6; o.t = 0.; } else o.t = 1.;
  if (kind==3 && col.r > col.g*1.2) o.t = 0.;
  o.a = col; o.h = hh; o.r = kind==3 ? 0.6 : 0.5; o.al = smoothstep(0.35, 0.6, o.al);
  return o;
}
M oreM(vec2 uv, int kind){
  M o = granite(uv, srgb(vec3(0.5,0.5,0.5)), 0.4);
  vec4 w = wor(uv*4., vec2(4.)); vec3 cc = h32(w.zw);
  float nod = smoothstep(0.42, 0.2, w.x + fbm(uv,10.,3)*0.25) * step(0.25, cc.x);
  float halo = smoothstep(0.7, 0.25, w.x + fbm(uv,8.,3)*0.3) * step(0.25, cc.x);
  if (kind==0) { // coal: black glossy conchoidal chunks
    o.a = mix(o.a, o.a*0.6, halo); o.a = mix(o.a, vec3(0.018), nod); o.r = mix(o.r, 0.28 + 0.2*gn(uv*90.,vec2(90.)), nod); o.h += nod*0.15; o.s = nod*0.4;
  } else if (kind==1) { // hematite: rust stains, metallic grey nodules
    o.a = mix(o.a, srgb(vec3(0.55,0.25,0.12))*(0.7+0.5*fbm(uv,20.,3)), halo*0.85);
    o.a = mix(o.a, srgb(vec3(0.42,0.4,0.4)), nod); o.m = nod; o.r = mix(o.r, 0.38, nod); o.h += nod*0.12; o.s = nod*0.9;
  } else if (kind==2) { // malachite banded green + copper flecks
    float bands = sin(w.x*60. + fbm(uv,12.,2)*4.)*0.5+0.5;
    vec3 mal = mix(srgb(vec3(0.05,0.35,0.22)), srgb(vec3(0.25,0.65,0.42)), bands);
    o.a = mix(o.a, srgb(vec3(0.38,0.5,0.4)), halo*0.5); o.a = mix(o.a, mal, nod); o.r = mix(o.r, 0.45, nod); o.h += nod*0.1;
    float fl = step(0.94, h21(floor(uv*128.))) * nod; o.a = mix(o.a, srgb(vec3(0.85,0.5,0.32)), fl); o.m = max(o.m, fl); o.s = fl;
    float az = step(0.97, h21(floor(uv*96.)+3.)) * halo; o.a = mix(o.a, srgb(vec3(0.1,0.25,0.75)), az);
  } else if (kind==3) { // gold veins in quartz
    float v = abs(gn(uv*vec2(3.,3.) + fbm(uv,4.,3)*1.2, vec2(3.)) - 0.5);
    float q = smoothstep(0.05, 0.0, v); float gv = smoothstep(0.02, 0.0, v - 0.005*gn(uv*60.,vec2(60.)));
    o.a = mix(o.a, srgb(vec3(0.85,0.83,0.78)), q*0.85); o.r = mix(o.r, 0.35, q);
    float sp = step(0.9, h21(floor(uv*160.))) * q;
    o.a = mix(o.a, srgb(vec3(1.0,0.78,0.34)), max(gv, sp)); o.m = max(gv, sp); o.r = mix(o.r, 0.22, max(gv,sp)); o.s = max(gv,sp); o.h += q*0.06;
  } else { // skystone: blue faceted crystals
    vec4 f = wor(uv*14., vec2(14.)); vec3 fc = h32(f.zw);
    float facet = nod * (0.5 + 0.5*fc.x);
    o.a = mix(o.a, srgb(mix(vec3(0.15,0.4,0.85), vec3(0.55,0.85,1.0), fc.y)) * (0.4 + 0.8*fc.x), nod);
    o.r = mix(o.r, 0.12, nod); o.h += nod*(0.1 + 0.15*fc.z); o.s = nod;
  }
  return o;
}

M mat(int L, vec2 uv){
  M o = mk(vec3(0.5), 0.5, 0.8);
  if (L==L_STONE) o = granite(uv, srgb(vec3(0.56,0.55,0.53)), 1.);
  else if (L==L_SLATE) { o = layered(vec2(uv.x, uv.y), srgb(vec3(0.27,0.29,0.32)), srgb(vec3(0.22,0.23,0.26)), srgb(vec3(0.32,0.32,0.33)), 9., 1.); vec4 w = wor(uv*3.,vec2(3.)); float cr = smoothstep(0.05,0.0,w.y-w.x); o.a *= 1.-0.5*cr; o.h -= cr*0.3; o.r = 0.62 + 0.1*o.h; }
  else if (L==L_LIMESTONE) { o = granite(uv, srgb(vec3(0.63,0.6,0.55)), 0.5); vec4 p = wor(uv*12.,vec2(12.)); float pit = smoothstep(0.18,0.08,p.x)*step(0.6,h21(p.zw)); o.a *= 1.-0.4*pit; o.h -= pit*0.4; o.a = mix(o.a, srgb(vec3(0.63,0.6,0.55))*(0.85+0.2*fbm(uv,5.,4)), 0.6); o.r = 0.88; o.s = 0.; }
  else if (L==L_BASALT) { o = granite(uv, srgb(vec3(0.24,0.24,0.25)), 0.); vec4 p = wor(uv*20.,vec2(20.)); float ves = smoothstep(0.2,0.1,p.x)*step(0.55,h21(p.zw)); o.a *= 1.-0.7*ves; o.h -= ves*0.5; o.a = mix(o.a, vec3(0.04,0.04,0.045)*(0.8+0.4*fbm(uv,8.,4)), 0.6); o.r = 0.8; }
  else if (L==L_BEDROCK) { o = gravelM(uv, 5., 1.); o.a *= 0.35; o.a += vec3(0.01); o.r = 0.9; }
  else if (L==L_SCREE) { o = gravelM(uv, 7., 1.); }
  else if (L==L_COBBLE) o = stonesCells(uv, 5., srgb(vec3(0.5,0.5,0.49)), 0.07, srgb(vec3(0.38,0.36,0.33)), 0.85);
  else if (L==L_MOSSY_COBBLE) { o = stonesCells(uv, 5., srgb(vec3(0.48,0.48,0.46)), 0.07, srgb(vec3(0.3,0.3,0.25)), 0.85); float m = smoothstep(0.45, 0.62, fbm(uv, 4., 5) + (0.5 - o.h)*0.6); vec3 mc = srgb(vec3(0.24,0.36,0.1))*(0.7+0.6*gn(uv*70.,vec2(70.))); o.a = mix(o.a, mc, m); o.h += m*0.08; o.r = mix(o.r, 0.95, m); }
  else if (L==L_STONE_BRICKS) {
    float rows = 2.; float ry = floor(uv.y*rows); float fy = fract(uv.y*rows); float bx = uv.x + (mod(ry,2.)==0. ? 0. : 0.5); float fx = fract(bx); float bid = floor(bx);
    vec3 r = h32(vec2(mod(bid,2.), ry)); float mw = 0.035;
    float ex = min(fx, 1.-fx), ey = min(fy, 1.-fy)*0.5; float e = min(ex, ey*2./rows*rows*0.5);
    float chip = fbm(uv, 16., 3)*0.03;
    float m = smoothstep(mw + chip, mw*0.5 + chip, min(ex, ey));
    M s = granite(uv + r.xy, srgb(vec3(0.6,0.59,0.56))*(0.85+0.25*r.z), 0.3);
    float bev = smoothstep(0.0, 0.08, min(ex,ey) - mw);
    o = s; o.h = mix(0.55 + 0.35*bev + s.h*0.15, 0.1, m); o.a = mix(s.a*(0.85+0.15*bev), srgb(vec3(0.42,0.4,0.36))*(0.8+0.4*gn(uv*90.,vec2(90.))), m); o.r = mix(s.r, 0.95, m);
  }
  else if (L==L_CLAY_BRICKS) {
    float rows = 4.; float ry = floor(uv.y*rows); float fy = fract(uv.y*rows); float bx = uv.x*2. + (mod(ry,2.)==0. ? 0. : 0.5); float fx = fract(bx); float bid = floor(bx);
    vec3 r = h32(vec2(mod(bid,2.)+ry*2., ry+3.)); float ex = min(fx,1.-fx)*0.5, ey = min(fy,1.-fy)*0.25;
    float mw = 0.012; float chip = fbm(uv,20.,3)*0.006; float m = smoothstep(mw+chip, mw*0.5+chip, min(ex,ey));
    vec3 bc = srgb(mix(vec3(0.62,0.28,0.18), vec3(0.72,0.4,0.26), r.x)) * (0.75 + 0.35*r.y) * (0.85 + 0.25*fbm(uv+r.xy, 12., 4));
    float burn = smoothstep(0.6, 0.9, r.z) * (0.4 + 0.6*fbm(uv, 6., 3)); bc *= 1. - burn*0.5;
    float bev = smoothstep(0., 0.02, min(ex,ey) - mw);
    o = mk(mix(bc, srgb(vec3(0.7,0.68,0.62))*(0.8+0.3*gn(uv*120.,vec2(120.))), m), mix(0.6+0.3*bev + 0.1*gn(uv*60.,vec2(60.)), 0.15, m), mix(0.82, 0.95, m));
  }
  else if (L==L_DIRT) o = dirtM(uv);
  else if (L==L_GRASS_TOP) o = grassTopM(uv);
  else if (L==L_GRASS_SIDE || L==L_SNOW_SIDE || L==L_LITTER_SIDE) {
    o = dirtM(uv);
    float edge = 0.86 - 0.05*fbm(vec2(uv.x, 0.), 10., 3) - 0.03*gn(vec2(uv.x*30., 0.5), vec2(30.,1.));
    if (L==L_SNOW_SIDE) edge = 0.84 - 0.1*fbm(vec2(uv.x,0.), 6., 3);
    float strand = 0.;
    if (false) { for (int k=0;k<2;k++){ float sx = uv.x*(70. + float(k)*40.); float ci = floor(sx); vec3 hr = h32(vec2(ci, 7. + float(k))); float len = 0.015 + hr.x*hr.x*0.09; float fx = abs(fract(sx) - 0.3 - hr.y*0.4); float t2 = (edge - uv.y)/len; strand = max(strand, step(fx, 0.18*(1. - t2)) * step(0., t2) * step(t2, 1.)); } }
    float top = max(smoothstep(edge - 0.006, edge + 0.006, uv.y), strand);
    M t; if (L==L_GRASS_SIDE) t = grassTopM(uv*vec2(1., 0.6)); else if (L==L_SNOW_SIDE) t = mk(vec3(0.85,0.87,0.9)*(0.92+0.08*fbm(uv,10.,3)), 0.8, 0.7); else t = mk(srgb(vec3(0.45,0.3,0.18))*(0.6+0.6*fbm(uv,30.,3)), 0.7, 0.9);
    o.a = mix(o.a, t.a, top); o.h = mix(o.h, 0.7 + 0.25*t.h, top); o.r = mix(o.r, t.r, top);
    o.t = L==L_GRASS_SIDE ? top * t.t : 0.;
    if (L==L_SNOW_SIDE) o.s = top * step(0.985, h21(floor(uv*512.)));
    // shade the dirt just under the overhang
    o.a *= 1. - 0.35*smoothstep(0.15, 0.0, edge - uv.y) * (1.-top);
  }
  else if (L==L_SAND) o = sandM(uv, 0.);
  else if (L==L_WET_SAND) o = sandM(uv, 1.);
  else if (L==L_GRAVEL) o = gravelM(uv, 9., 0.);
  else if (L==L_SANDSTONE_SIDE) o = layered(uv, srgb(vec3(0.86,0.76,0.56)), srgb(vec3(0.8,0.68,0.48)), srgb(vec3(0.9,0.82,0.64)), 7., 0.8);
  else if (L==L_OCHRE_SIDE) o = layered(uv, srgb(vec3(0.78,0.42,0.24)), srgb(vec3(0.72,0.5,0.34)), srgb(vec3(0.62,0.3,0.2)), 6., 0.9);
  else if (L==L_SANDSTONE_TOP || L==L_OCHRE_TOP) { o = sandM(uv, 0.); vec4 w = wor(uv*3.,vec2(3.)); float cr = smoothstep(0.04,0.0,w.y-w.x); o.a *= (1.-cr*0.45); o.h = mix(o.h*0.4+0.4, 0.1, cr); if (L==L_OCHRE_TOP) o.a *= vec3(1.0,0.66,0.5); o.r = 0.88; }
  else if (L==L_SNOW || L==L_PACKED_ICE) {
    if (L==L_SNOW) { float f = fbm(uv, 4., 5); float d = fbm(uv+3., 12., 3); o = mk(vec3(0.86,0.88,0.92)*(0.93+0.07*f) * mix(vec3(0.92,0.95,1.05), vec3(1.), smoothstep(0.3,0.7,f)), 0.5+0.35*f+0.1*d, 0.62+0.15*d); o.s = step(0.975, h21(floor(uv*512.))); }
    else { float f = fbm(uv, 5., 4); vec4 w = wor(uv*6.,vec2(6.)); float cr = smoothstep(0.03,0.0,w.y-w.x); o = mk(srgb(vec3(0.62,0.78,0.92))*(0.85+0.2*f) + cr*0.12, 0.7+0.2*f - cr*0.2, 0.15+0.1*f); o.s = 0.3*step(0.98,h21(floor(uv*256.))); }
  }
  else if (L==L_ICE) { vec4 w = wor(uv*4.,vec2(4.)); float cr = smoothstep(0.025,0.0,w.y-w.x); vec4 w2 = wor(uv*11.,vec2(11.)); float cr2 = smoothstep(0.015,0.0,w2.y-w2.x)*step(0.5,vn(uv*6.,vec2(6.))); float bub = smoothstep(0.03,0.01,wor(uv*30.,vec2(30.)).x)*step(0.8,h21(floor(uv*30.)));
    o = mk(srgb(vec3(0.7,0.85,0.95)) + (cr+cr2*0.6+bub)*0.25, 0.8 - cr*0.3, 0.05 + cr*0.3); o.al = 0.35 + 0.4*(cr + cr2*0.5 + bub); }
  else if (L==L_CLAY) { float f = fbm(uv, 4., 5); vec4 w = wor(uv*6.,vec2(6.)); float cr = smoothstep(0.03,0.0,w.y-w.x); o = mk(srgb(vec3(0.58,0.6,0.64))*(0.85+0.2*f)*(1.-cr*0.4), 0.6+0.2*f-cr*0.35, 0.75); }
  else if (L==L_MUD) { float f = fbm(uv, 5., 5); float pud = smoothstep(0.55,0.6,fbm(uv+2.,3.,4)); o = mk(srgb(vec3(0.26,0.2,0.15))*(0.7+0.4*f)*(1.-pud*0.3), mix(0.4+0.4*f, 0.35, pud), mix(0.6, 0.08, pud)); }
  else if (L==L_LITTER_TOP) {
    o = dirtM(uv); o.a *= 0.7; float acc = 0., hh = 0.;
    for (int k=0;k<4;k++){ vec2 q = uv*float(18+k*9); vec4 w = wor(q, vec2(float(18+k*9))); vec3 c = h32(w.zw+float(k)); float ang = c.x*3.14; vec2 d = vec2(cos(ang),sin(ang)); vec2 f = fract(q)-(h22(w.zw)); float along = abs(dot(f,d)), across = abs(dot(f, vec2(-d.y,d.x))); float n = step(along, 0.45)*smoothstep(0.06,0.02,across); if (n>0.) { o.a = mix(o.a, srgb(mix(vec3(0.55,0.32,0.15), vec3(0.75,0.5,0.25), c.y))*(0.6+0.5*c.z), n); hh = max(hh, n*(0.6+0.1*float(k))); } }
    o.h = max(o.h*0.5, hh); o.r = 0.85;
  }
  else if (L==L_MOSS) { float f = fbm(uv, 6., 5); float g = gn(uv*120., vec2(120.)); vec4 w = wor(uv*24.,vec2(24.)); float bump = smoothstep(0.6,0.0,w.x); o = mk(vec3(0.24+0.16*f+0.1*bump)*(0.85+0.3*g), 0.3+0.5*bump+0.2*f, 0.95); o.t = 1.; }
  else if (L==L_OAK_BARK) o = barkM(uv, srgb(vec3(0.36,0.29,0.22)), 1., 0.15);
  else if (L==L_BIRCH_BARK) {
    float f = fbm(uv, 4., 5), f2 = fbm(uv + 2., 12., 3);
    o = mk(srgb(vec3(0.76,0.74,0.7))*(0.86+0.14*f)*(0.95+0.07*f2), 0.7+0.15*f, 0.72);
    for (int k=0;k<3;k++){ float rows = 9. + float(k)*7.; vec2 q = vec2(uv.x, uv.y*rows); float ry = floor(q.y); vec3 r = h32(vec2(ry, float(k)*13.+1.));
      float cx = r.x; float len = 0.04 + r.y*r.y*0.22; float dx = abs(fract(uv.x - cx + 0.5) - 0.5);
      float wob = (gn(vec2(uv.x*20., ry), vec2(20., rows)) - 0.5)*0.15; float th = (0.035 + 0.05*r.z)*(1. - smoothstep(len*0.5, len, dx));
      float dash = smoothstep(th, th*0.3, abs(fract(q.y) - 0.5 + wob)) * step(dx, len) * step(0.35, r.z);
      o.a = mix(o.a, srgb(vec3(0.16,0.13,0.11))*(0.7+0.5*f2), dash*0.9); o.h -= dash*0.35; }
    float scar = smoothstep(0.7,0.76, fbm(uv+9., 3., 5)); o.a = mix(o.a, srgb(vec3(0.2,0.17,0.14))*(0.6+0.7*fbm(uv,25.,3)), scar); o.h -= scar*0.25; o.r = mix(o.r, 0.9, scar);
    float peel = smoothstep(0.72,0.76, fbm(uv*vec2(1.,3.)+4., 5., 3)); o.a = mix(o.a, srgb(vec3(0.82,0.62,0.48)), peel*0.5); o.h += peel*0.08; }
  else if (L==L_PINE_BARK) o = barkM(uv, srgb(vec3(0.48,0.28,0.18)), 0.8, 0.85);
  else if (L==L_BLOSSOM_BARK) { o = barkM(uv, srgb(vec3(0.3,0.2,0.2)), 0.4, 0.2); o.h = 0.6 + o.h*0.3; for (int k=0;k<2;k++){ vec2 q = vec2(uv.x*3., uv.y*(10.+float(k)*7.)); vec2 id=floor(q); vec2 f=fract(q); vec3 r=h32(id+5.*float(k)); float l = smoothstep(0.4,0.3,abs(f.x-0.5))*smoothstep(0.12,0.04,abs(f.y-0.5))*step(0.4,r.z); o.a = mix(o.a, srgb(vec3(0.45,0.32,0.26)), l); o.h -= l*0.2; } o.r = 0.6; }
  else if (L==L_WILLOW_BARK) o = barkM(uv, srgb(vec3(0.38,0.34,0.27)), 1., 0.4);
  else if (L==L_OAK_TOP) o = ringsM(uv, srgb(vec3(0.66,0.52,0.36)), srgb(vec3(0.3,0.24,0.18)), 30.);
  else if (L==L_BIRCH_TOP) o = ringsM(uv, srgb(vec3(0.86,0.76,0.6)), srgb(vec3(0.85,0.83,0.78)), 18.);
  else if (L==L_PINE_TOP) o = ringsM(uv, srgb(vec3(0.82,0.62,0.42)), srgb(vec3(0.42,0.25,0.16)), 22.);
  else if (L==L_BLOSSOM_TOP) o = ringsM(uv, srgb(vec3(0.7,0.45,0.38)), srgb(vec3(0.28,0.19,0.19)), 16.);
  else if (L==L_WILLOW_TOP) o = ringsM(uv, srgb(vec3(0.76,0.66,0.5)), srgb(vec3(0.36,0.32,0.26)), 12.);
  else if (L==L_OAK_PLANKS) o = planksM(uv, srgb(vec3(0.66,0.5,0.32)), 4., 1.);
  else if (L==L_BIRCH_PLANKS) o = planksM(uv, srgb(vec3(0.85,0.76,0.58)), 4., 2.);
  else if (L==L_PINE_PLANKS) o = planksM(uv, srgb(vec3(0.46,0.32,0.2)), 5., 3.);
  else if (L==L_OAK_LEAVES) o = leavesM(uv, 0);
  else if (L==L_BIRCH_LEAVES) o = leavesM(uv, 1);
  else if (L==L_PINE_LEAVES) o = leavesM(uv, 2);
  else if (L==L_BLOSSOM_LEAVES) o = leavesM(uv, 3);
  else if (L==L_WILLOW_LEAVES) o = leavesM(uv, 4);
  else if (L==L_COAL_ORE) o = oreM(uv, 0);
  else if (L==L_IRON_ORE) o = oreM(uv, 1);
  else if (L==L_COPPER_ORE) o = oreM(uv, 2);
  else if (L==L_GOLD_ORE) o = oreM(uv, 3);
  else if (L==L_GEM_ORE) o = oreM(uv, 4);
  else if (L==L_CRYSTAL) { vec4 f = wor(uv*5., vec2(5.)); vec3 c = h32(f.zw); o = mk(srgb(mix(vec3(0.55,0.35,0.95), vec3(0.4,0.85,1.0), c.x))*(0.5+0.6*c.y), 0.5+0.5*c.z, 0.1); o.e = 0.6 + 0.4*c.y; o.s = 1.; }
  else if (L==L_GLASS) { float e = max(abs(uv.x-0.5), abs(uv.y-0.5)); float frame = smoothstep(0.47, 0.49, e); float wav = fbm(uv, 3., 3); float bub = smoothstep(0.012,0.004,wor(uv*18.,vec2(18.)).x)*step(0.85,h21(floor(uv*18.)));
    o = mk(mix(srgb(vec3(0.85,0.95,0.92)), srgb(vec3(0.55,0.7,0.65)), frame), 0.9 - frame*0.1 + wav*0.05, 0.03 + frame*0.2 + bub*0.2); o.al = 0.06 + frame*0.55 + bub*0.3 + wav*0.03; }
  else if (L==L_LAMP) { vec2 c = abs(uv - 0.5); float frame = step(0.4, max(c.x,c.y)) + step(max(c.x,c.y),0.4)*(smoothstep(0.035,0.025,c.x) + smoothstep(0.035,0.025,c.y)); frame = sat(frame);
    float glass = 1.-frame; float glow = glass * (0.75 + 0.25*fbm(uv, 6., 3));
    o = mk(mix(srgb(vec3(1.0,0.85,0.6))*glow, srgb(vec3(0.4,0.3,0.18))*(0.6+0.4*fbm(uv,30.,3)), frame), 0.6 + frame*0.3, mix(0.15, 0.35, frame)); o.m = frame; o.e = glow; }
  else if (L==L_IRON_BLOCK) { vec2 c = fract(uv*2.); float seam = smoothstep(0.03,0.0,min(min(c.x,1.-c.x),min(c.y,1.-c.y))); float rivet = smoothstep(0.035,0.02,length(c-vec2(0.08))) + smoothstep(0.035,0.02,length(c-vec2(0.92,0.08))) + smoothstep(0.035,0.02,length(c-vec2(0.08,0.92))) + smoothstep(0.035,0.02,length(c-vec2(0.92)));
    float brush = gn(vec2(uv.x*400., uv.y*4.), vec2(400.,4.)); o = mk(srgb(vec3(0.62,0.62,0.63))*(0.85+0.15*brush)*(1.-seam*0.6), 0.7 - seam*0.5 + rivet*0.3, 0.32 + 0.1*brush + seam*0.3); o.m = 1. - seam*0.5; o.s = 0.4*brush; }
  else if (L==L_COPPER_BLOCK) { float pat = smoothstep(0.45, 0.6, fbm(uv, 5., 5)); vec2 c = fract(uv*2.); float seam = smoothstep(0.025,0.0,min(min(c.x,1.-c.x),min(c.y,1.-c.y)));
    o = mk(mix(srgb(vec3(0.85,0.48,0.32))*(0.85+0.2*fbm(uv,20.,3)), srgb(vec3(0.35,0.66,0.55))*(0.8+0.3*fbm(uv,25.,3)), pat)*(1.-seam*0.5), 0.6 + pat*0.15 - seam*0.4, mix(0.3, 0.85, pat)); o.m = (1.-pat)*(1.-seam); }
  else if (L==L_GOLD_BLOCK) { vec2 c = fract(uv*2.); float seam = smoothstep(0.025,0.0,min(min(c.x,1.-c.x),min(c.y,1.-c.y))); float dent = fbm(uv, 8., 4);
    o = mk(srgb(vec3(1.0,0.8,0.42))*(0.9+0.1*dent)*(1.-seam*0.5), 0.6 + dent*0.2 - seam*0.4, 0.18 + 0.12*dent); o.m = 1.; }
  else if (L==L_OBSIDIAN) { vec4 w = wor(uv*4.,vec2(4.)); float con = sin(w.x*40.)*0.5+0.5; o = mk(vec3(0.012,0.01,0.018) + srgb(vec3(0.25,0.15,0.4))*0.04*con, 0.5+0.3*w.x, 0.06 + 0.06*con); o.s = 0.5*step(0.97,h21(floor(uv*256.))); }
  else if (L==L_BENCH_TOP) { o = planksM(vec2(uv.y, uv.x), srgb(vec3(0.68,0.52,0.34)), 3., 7.);
    // inlaid ruler and tool silhouettes
    float ruler = step(abs(uv.y-0.82), 0.04) * step(0.12, uv.x) * step(uv.x, 0.88); float ticks = step(0.85, fract(uv.x*40.)) * step(abs(uv.y-0.8), 0.02) * ruler;
    o.a = mix(o.a, srgb(vec3(0.75,0.7,0.55)), ruler); o.a = mix(o.a, vec3(0.05), ticks); o.h = mix(o.h, 0.9, ruler);
    vec2 p = uv - vec2(0.35, 0.4); float saw = step(abs(p.y + p.x*0.3), 0.06) * step(abs(p.x), 0.18); o.a = mix(o.a, srgb(vec3(0.55,0.56,0.58)), saw); o.m = max(o.m, saw); o.r = mix(o.r, 0.35, saw); o.h = mix(o.h, 0.95, saw);
    vec2 q = uv - vec2(0.7, 0.35); float ham = step(abs(q.x), 0.025)*step(abs(q.y),0.16) + step(abs(q.y-0.14),0.04)*step(abs(q.x),0.07); ham = sat(ham); o.a = mix(o.a, q.y > 0.1 ? srgb(vec3(0.3,0.3,0.32)) : srgb(vec3(0.5,0.35,0.2)), ham); o.m = max(o.m, ham*step(0.1,q.y)); o.h = mix(o.h, 0.95, ham); }
  else if (L==L_BENCH_SIDE) { o = planksM(uv, srgb(vec3(0.6,0.45,0.3)), 4., 8.); float leg = step(uv.x, 0.12) + step(0.88, uv.x); float top = step(0.85, uv.y); float fr = sat(leg + top); o.a = mix(o.a*0.75, o.a*1.1, fr); o.h = mix(o.h*0.6, o.h, fr);
    vec2 d = abs(uv - vec2(0.5, 0.45)); float drawer = step(d.x, 0.3)*step(d.y, 0.17) * (1.-step(d.x,0.28)*step(d.y,0.15)); o.a *= 1. - drawer*0.6; float knob = smoothstep(0.03,0.02,length(uv-vec2(0.5,0.45))); o.a = mix(o.a, srgb(vec3(0.6,0.5,0.3)), knob); o.m = max(o.m, knob); o.h += knob*0.2; }
  else if (L==L_FURNACE_FRONT || L==L_FURNACE_LIT || L==L_FURNACE_SIDE || L==L_FURNACE_TOP) {
    o = stonesCells(uv, 4., srgb(vec3(0.5,0.49,0.47)), 0.06, srgb(vec3(0.32,0.3,0.28)), 0.7);
    float soot = 0.;
    if (L==L_FURNACE_FRONT || L==L_FURNACE_LIT) {
      vec2 p = uv - vec2(0.5, 0.3); float arch = length(vec2(p.x, max(p.y, 0.)) / vec2(0.26, 0.2)); float mouth = step(arch, 1.) * step(-0.18, p.y);
      float rim = smoothstep(1.25, 1.0, arch) * (1.-mouth) * step(-0.24, p.y);
      soot = smoothstep(0.9, 0.0, length((uv - vec2(0.5, 0.62))*vec2(1.6, 1.0))) * 0.9 + rim*0.6;
      o.a *= 1. - soot*0.85; o.h = mix(o.h, 0.0, mouth); o.h += rim*0.1;
      vec3 inner = vec3(0.01);
      if (L==L_FURNACE_LIT) { float fire = fbm(uv*vec2(1.,0.6)+vec2(0.,0.3), 8., 4); float fl = smoothstep(0.35, 0.75, fire + (0.0 - p.y)*1.5) ; inner = mix(srgb(vec3(0.7,0.15,0.02)), srgb(vec3(1.0,0.75,0.35)), fl); o.e = mouth * (0.5 + 0.5*fl); }
      o.a = mix(o.a, inner, mouth); o.r = mix(o.r, 0.95, mouth);
      // iron grate bars
      float bars = step(abs(fract((uv.x-0.5)*14.)-0.5), 0.12) * mouth * step(p.y, -0.05);
      o.a = mix(o.a, srgb(vec3(0.15,0.15,0.16)), bars); o.m = max(o.m, bars); o.e *= 1.-bars;
    } else if (L==L_FURNACE_TOP) { float hole = smoothstep(0.17, 0.15, length(uv-0.5)); soot = smoothstep(0.35,0.1,length(uv-0.5)); o.a *= 1.-soot*0.8; o.a = mix(o.a, vec3(0.005), hole); o.h = mix(o.h, 0.0, hole); }
    else { soot = smoothstep(0.4, 1.0, uv.y) * 0.4 * fbm(uv, 4., 3); o.a *= 1. - soot; }
  }
  else if (L==L_CHEST_SIDE || L==L_CHEST_TOP) { o = planksM(L==L_CHEST_TOP ? uv : vec2(uv.x, uv.y), srgb(vec3(0.55,0.38,0.22)), 4., 11.);
    float band = step(abs(uv.x-0.15), 0.05) + step(abs(uv.x-0.85), 0.05); if (L==L_CHEST_SIDE) band += step(abs(uv.y-0.62), 0.04); band = sat(band);
    vec2 rq = vec2(uv.x < 0.5 ? uv.x - 0.15 : uv.x - 0.85, (fract(uv.y*6.+0.5)-0.5)/6.); float rivet = step(0.5, band) * smoothstep(0.022, 0.012, length(rq));
    o.a = mix(o.a, srgb(vec3(0.24,0.23,0.23))*(0.8+0.4*fbm(uv,30.,3)), band); o.m = max(o.m, band*0.9); o.r = mix(o.r, 0.45, band); o.h = mix(o.h, 0.92, band) + rivet*0.06;
    if (L==L_CHEST_SIDE) { vec2 d = abs(uv - vec2(0.5, 0.6)); float lock = step(d.x, 0.07)*step(d.y, 0.09); float key = smoothstep(0.02,0.012,length(uv-vec2(0.5,0.62))) + step(abs(uv.x-0.5),0.006)*step(abs(uv.y-0.585),0.02);
      o.a = mix(o.a, srgb(vec3(0.75,0.6,0.3)), lock); o.m = max(o.m, lock); o.r = mix(o.r, 0.3, lock); o.h = mix(o.h, 1.0, lock); o.a = mix(o.a, vec3(0.01), sat(key)*lock); } }
  else if (L==L_DOOR) { o = planksM(vec2(uv.y, uv.x), srgb(vec3(0.52,0.36,0.22)), 3., 13.); vec2 c = abs(uv-0.5);
    float frame = step(0.42, c.x) + step(0.44, c.y); frame = sat(frame); o.h = mix(o.h*0.8, 1., frame); o.a *= mix(0.85, 1.05, frame);
    float hinge = step(abs(uv.y - 0.2), 0.035) * step(uv.x, 0.4) + step(abs(uv.y - 0.8), 0.035) * step(uv.x, 0.4); o.a = mix(o.a, srgb(vec3(0.15,0.15,0.15)), hinge); o.m = max(o.m, hinge); o.h = mix(o.h, 1., hinge);
    float stud = smoothstep(0.02,0.01, length(fract(uv*vec2(4.,8.))-0.5)*0.25) * frame; o.a = mix(o.a, srgb(vec3(0.2,0.2,0.2)), stud); o.m = max(o.m, stud);
    float handle = smoothstep(0.03,0.02,length((uv-vec2(0.84,0.5))*vec2(1.,0.5))); o.a = mix(o.a, srgb(vec3(0.3,0.28,0.25)), handle); o.m = max(o.m, handle); o.h += handle*0.3; }
  else if (L==L_LADDER) { float rail = step(abs(uv.x-0.15), 0.06) + step(abs(uv.x-0.85), 0.06); float rung = step(abs(fract(uv.y*4.)-0.5), 0.06) * step(0.1, uv.x) * step(uv.x, 0.9); float a = sat(rail + rung);
    M w = planksM(vec2(uv.y*0.25, uv.x), srgb(vec3(0.6,0.44,0.28)), 1., 17.); o = w; o.al = a; o.h = 0.6 + rail*0.3; }
  else if (L==L_CACTUS_SIDE) { float rib = abs(sin(uv.x*3.14159*6.)); float f = fbm(uv, 6., 3); o = mk(srgb(vec3(0.25,0.45,0.2))*(0.6 + 0.5*rib)*(0.85+0.3*f), 0.3 + 0.6*rib, 0.55 - 0.2*rib);
    vec2 q = vec2(uv.x*6., uv.y*8.); vec2 id = floor(q); vec2 fq = fract(q); float sp = smoothstep(0.08,0.03,length(fq-vec2(0.5,0.5))) * step(0.3,h21(id)); o.a = mix(o.a, srgb(vec3(0.9,0.85,0.7)), sp); o.h += sp*0.3; }
  else if (L==L_CACTUS_TOP) { vec2 c = uv - 0.5; float a = atan(c.y, c.x); float rib = abs(sin(a*6.)); o = mk(srgb(vec3(0.3,0.5,0.22))*(0.6+0.4*rib), 0.5 + 0.3*rib*smoothstep(0.0,0.4,length(c)), 0.5); }
  else if (L==L_CORAL_BRAIN) { float n = sin((uv.x + fbm(uv,4.,4)*0.8)*40. + sin((uv.y+fbm(uv+3.,4.,4)*0.8)*40.)*1.5); float ridge = smoothstep(-0.2, 0.6, n); o = mk(srgb(mix(vec3(0.75,0.45,0.55), vec3(0.95,0.65,0.6), ridge))*(0.7+0.3*fbm(uv,10.,3)), 0.3+0.6*ridge, 0.8); }
  else if (L==L_CORAL_TUBE) { vec4 w = wor(uv*7.,vec2(7.)); float tube = smoothstep(0.32,0.2,w.x); float hole = smoothstep(0.14,0.1,w.x); o = mk(srgb(vec3(0.3,0.45,0.9))*(0.6+0.5*tube)*(1.-hole*0.8), 0.2 + 0.7*tube - hole*0.7, 0.7); }
  else if (L==L_CORAL_FAN) { float br = 1. - abs(gn(uv*vec2(6.,3.)+fbm(uv,4.,3)*2.,vec2(6.,3.))*2.-1.); br = pow(br, 6.); o = mk(srgb(mix(vec3(0.85,0.55,0.15), vec3(1.0,0.75,0.3), br))*(0.5+0.6*br), 0.3 + 0.6*br, 0.75); }
  else if (L==L_LAVA) { vec4 w = worJ(uv*5., vec2(5.), 0.9); float crack = smoothstep(0.18, 0.0, w.y - w.x); float crust = fbm(uv+h22(w.zw), 10., 4);
    o = mk(mix(vec3(0.03,0.025,0.02)*(0.6+0.8*crust), srgb(vec3(1.0,0.5,0.1)), crack), 0.7 - crack*0.5 + 0.2*crust, mix(0.85, 0.5, crack)); o.e = crack; }
  else if (L==L_TORCH) { float charred = smoothstep(0.75, 0.85, uv.y); M w = planksM(vec2(uv.y*0.2, uv.x*0.5), srgb(vec3(0.5,0.36,0.22)), 1., 19.); o = w; o.a = mix(w.a, vec3(0.02), charred); o.e = charred * step(0.9, uv.y) * 0.8; }
  else if (L==L_THATCH) { // courses of straw bundles: fine strands, fringed lower edges, weathered grey tips
    float courses = 4.; float cy = uv.y*courses; float ci = floor(cy); float fy = fract(cy);
    vec3 cr = h32(vec2(ci, 3.)); vec3 col = vec3(0.); float hh = 0.;
    for (int k=0;k<4;k++){ float n = 70. + float(k)*45.; float x = uv.x*n + cr.x*13. + float(k)*7.3; float id = floor(x); vec3 r = h32(vec2(id, ci*7. + float(k)));
      float lean = (r.y - 0.5)*0.35; float sx = fract(x + lean*fy*3.) - 0.5; float w = 0.28*(0.7 + 0.6*r.z);
      float len = 0.75 + r.x*0.45; float vis = step(1. - len, fy + 0.02*sin(id));
      float s = smoothstep(w, w*0.3, abs(sx)) * vis;
      float sh = (0.55 + 0.45*r.x) * (0.55 + 0.45*fy);
      if (s*(0.5 + 0.2*float(k)) > hh) { hh = s*(0.5 + 0.2*float(k)); col = srgb(mix(vec3(0.58,0.47,0.27), vec3(0.74,0.64,0.42), r.z)) * sh; } }
    float gap = smoothstep(0.12, 0.0, fy); col *= 1. - gap*0.65;
    col = mix(col, col*vec3(0.75,0.75,0.78), smoothstep(0.5, 0.75, fbm(uv, 4., 3)));
    o = mk(col*(0.85+0.25*fbm(uv,10.,3)), hh*0.7 + fy*0.25 - gap*0.4, 0.92); }
  else if (L==L_WOOL) { float f = fbm(uv, 8., 5); float fib = gn(uv*vec2(200.,60.), vec2(200.,60.)); o = mk(srgb(vec3(0.78,0.74,0.66))*(0.85+0.2*f)*(0.92+0.1*fib), 0.5+0.3*f+0.1*fib, 0.98); }
  return o;
}

void main(){
  vec2 uv = vUv;
  if (uPass == 0) {
    M o = mat(uL, uv);
    bool cut = (uL>=L_OAK_LEAVES && uL<=L_WILLOW_LEAVES) || uL==L_LADDER || uL==L_GLASS || uL==L_ICE;
    oCol = vec4(clamp(o.a, 0., 1.), cut ? o.al : clamp(o.h, 0., 1.));
  } else if (uPass == 1) {
    M o = mat(uL, uv);
    int R = int(uRes); ivec2 p = ivec2(floor(uv*uRes));
    #define HT(dx,dy) texelFetch(uA, ivec3((p.x+(dx)+R)%R, (p.y+(dy)+R)%R, uL), 0).a
    float hl = HT(-1,0), hr = HT(1,0), hd = HT(0,-1), hu = HT(0,1);
    float hl2 = HT(-2,0), hr2 = HT(2,0), hd2 = HT(0,-2), hu2 = HT(0,2);
    float strength = uRes / 256. * 2.4;
    vec2 g = vec2((hr - hl)*0.7 + (hr2 - hl2)*0.15, (hu - hd)*0.7 + (hu2 - hd2)*0.15) * strength;
    vec3 n = normalize(vec3(-g, 1.));
    // cavity AO from height vs neighbourhood
    float hc = HT(0,0); float avg = 0.;
    for (int i=0;i<8;i++){ float a = float(i)*0.785; ivec2 o2 = ivec2(round(vec2(cos(a), sin(a))*uRes/64.)); avg += texelFetch(uA, ivec3((p.x+o2.x+R*4)%R, (p.y+o2.y+R*4)%R, uL), 0).a; }
    avg /= 8.;
    float ao = clamp(1. - max(0., avg - hc)*2.2, 0.25, 1.);
    oCol = vec4(n.xy*0.5+0.5, ao, clamp(o.r, 0.02, 1.));
  } else {
    M o = mat(uL, uv);
    oCol = vec4(o.m, o.e, o.s, o.t);
  }
}`;

function bakeMaterials(renderer, res, onProgress) {
  const mk = (srgb) => {
    const rt = new THREE.WebGLArrayRenderTarget(res, res, NUM_LAYERS, { depthBuffer: false });
    const t = rt.texture; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = false; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return rt;
  };
  const A = mk(true), N = mk(false), C = mk(false);
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: TEXGEN_GLSL,
    uniforms: { uL: { value: 0 }, uPass: { value: 0 }, uRes: { value: res }, uA: { value: A.texture } },
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad); const cam = new THREE.Camera();
  const targets = [A, N, C];
  const jobs = [];
  for (let pass = 0; pass < 3; pass++) for (let l = 0; l < NUM_LAYERS; l++) jobs.push([pass, l]);
  let ji = 0;
  return new Promise(resolve => {
    const step = () => {
      const t0 = performance.now();
      while (ji < jobs.length && performance.now() - t0 < 30) {
        const [pass, l] = jobs[ji++];
        mat.uniforms.uPass.value = pass; mat.uniforms.uL.value = l;
        const rt = targets[pass];
        const last = l === NUM_LAYERS - 1;
        rt.texture.generateMipmaps = last; // build mips once after the final layer
        renderer.setRenderTarget(rt, l); renderer.render(scene, cam);
      }
      renderer.setRenderTarget(null);
      onProgress && onProgress(ji / jobs.length);
      if (ji < jobs.length) setTimeout(step, 0); else { for (const t of targets) t.texture.generateMipmaps = false; mat.dispose(); resolve({ A: A.texture, N: N.texture, C: C.texture, rts: targets }); }
    };
    step();
  });
}
// material parameter table: 2 texels per layer: [pom, groove, bevel, mode] [moss, sss, cutout, spare]
function makeMatTable() {
  const d = new Float32Array(NUM_LAYERS * 2 * 4);
  TEX_NAMES.forEach((n, i) => { const p = MATP[n]; const cut = /leaves|ladder|glass|ice$/.test(n) && n !== 'packed_ice' ? 1 : 0;
    d.set([p.pom, p.groove, p.bevel, p.mode], i * 8); d.set([p.moss, p.sss, cut, 0], i * 8 + 4); });
  const t = new THREE.DataTexture(d, 2, NUM_LAYERS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; t.minFilter = t.magFilter = THREE.NearestFilter; return t;
}
