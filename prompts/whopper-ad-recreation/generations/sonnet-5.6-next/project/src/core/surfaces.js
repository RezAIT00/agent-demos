// Procedural surfaces. Coordinates (vOPos) are in each model's own units
// (burgers are built with a bun radius of ~500 units), so detail scales with the model.
const S = (body) => `void surface(inout Surf s, vec3 N, vec3 V){ vec3 P = vOPos; ${body} }`;

export const SURFACES = {
  plain: S(`s.alb = uColA; s.rough = uP.x; s.metal = uP.y; s.coat = uP.z; s.f0 = 0.04; s.emit = uColA*uP.w;
    s.alb *= 1.0 + uQ.x*gnoise(P*uQ.y);`),

  emissive: S(`s.alb = vec3(0.0); s.emit = uColA*uP.x; s.rough = 1.0; s.specK = 0.0;`),

  // top bun: vData.x = height on the dome (0 rim .. 1 apex)
  bunTop: S(`
    float h = vData.x;
    float m1 = fbm(P*0.0075), m2 = fbm(P*0.021 + 3.1), m3 = gnoise(P*0.06);
    vec3 col = mix(uColB, uColA, smoothstep(0.08, 0.55, h + m1*0.22));        // rim tan -> golden
    col = mix(col, uColC, smoothstep(0.55, 1.02, h + m1*0.35 + m2*0.12));       // toasted top
    col = mix(col, uColD, (1.0 - smoothstep(0.015, 0.11 + uP.y, h + m2*0.04))*0.85);   // pale rim line
    col *= 1.0 + m2*0.16 + m3*0.07;
    vec3 c1 = cells(P*0.055);
    float pore = smoothstep(0.30, 0.02, c1.x) * step(0.72, c1.z);
    col *= 1.0 - pore*0.18;
    float speck = smoothstep(0.55,0.75, gnoise(P*0.13));
    col = mix(col, col*1.18, speck*0.4);
    s.alb = col; s.rough = 0.47 + m2*0.08; s.coat = uP.x; s.coatR = 0.24; s.wrap = 0.35; s.wrapTint = vec3(1.05,0.78,0.55);
    float wr = gnoise(vec3(P.x*0.018, P.y*0.05, P.z*0.018));
    s.bump = wr*1.7*(1.0-h) + gnoise(P*0.04)*0.8 + gnoise(P*0.12)*0.35 - pore*1.2;
  `),

  // bottom bun: vData.x = height (0 bottom .. 1 top edge)
  bunHeel: S(`
    float h = vData.x;
    float m1 = fbm(P*0.009), m2 = fbm(P*0.03+5.0);
    vec3 col = mix(uColB, uColA, smoothstep(0.02, 0.42, h + m1*0.25));
    col = mix(col, uColC, smoothstep(0.86, 0.99, h + m2*0.08));
    col *= 1.0 + m2*0.15 + gnoise(P*0.09)*0.08;
    vec3 c1 = cells(P*0.075);
    float pore = smoothstep(0.3, 0.05, c1.x) * step(0.68, c1.z);
    col *= 1.0 - pore*0.1;
    col = mix(col, col*1.3, smoothstep(0.45,0.8,gnoise(P*0.16))*0.35);
    s.alb = col; s.rough = 0.52 + m2*0.1; s.coat = uP.x; s.coatR = 0.3; s.wrap = 0.35; s.wrapTint = vec3(1.05,0.76,0.5);
    s.bump = gnoise(P*0.03)*1.5 + gnoise(P*0.1)*0.55 - pore*1.2;
  `),

  // toasted cut face of a bun (top-down shot, mayo shot)
  bunInside: S(`
    float m1 = fbm(P*0.006), m2 = fbm(P*0.018+2.0), m3 = fbm(P*0.05+8.0);
    float r = length(P.xz)/500.0;
    float toast = smoothstep(-0.25, 0.45, m1*1.2 + m2*0.8 + (r-0.62)*uP.y);
    vec3 col = mix(uColA, uColB, toast);
    col = mix(col, uColC, smoothstep(0.88, 0.99, r + m2*0.05));
    vec3 c1 = cells(P*0.062), c2 = cells(P*0.14);
    float pore = smoothstep(0.42, 0.08, c1.x) * step(0.35, c1.z);
    float pore2 = smoothstep(0.45, 0.1, c2.x) * step(0.5, c2.z);
    col *= 1.0 - pore*0.20 - pore2*0.12;
    col = mix(col, uColD, smoothstep(0.3,0.7,m3)*0.35);
    s.alb = col; s.rough = 0.62; s.wrap = 0.3; s.wrapTint = vec3(1.05,0.78,0.55);
    s.bump = -pore*3.2 - pore2*1.4 + m3*2.0;
  `),

  sesame: S(`
    float t = h13(vec3(vInst, 3.1, 7.7));
    s.alb = mix(uColA, uColB, smoothstep(0.35, 1.0, t)) * (0.92 + 0.16*gnoise(P*0.2));
    s.rough = 0.34; s.coat = 0.25; s.coatR = 0.2; s.wrap = 0.5; s.trans = uColA*0.08;
    s.bump = gnoise(P*0.25)*0.35;
  `),

  // flame-grilled beef: uP.x grill-mark strength, uP.y mark spacing, uP.z mark angle, uP.w wetness
  patty: S(`
    float m1 = fbm(P*0.010), m2 = fbm(P*0.024+11.0), m3 = gnoise(P*0.062+4.0);
    vec3 c = cells(P*0.036 + vec3(m2*0.9));
    vec3 c2 = cells(P*0.082 + vec3(m3*0.7));
    float lump = smoothstep(0.92, 0.18, c.x);
    float lump2 = smoothstep(0.88, 0.22, c2.x);
    vec3 col = mix(uColA, uColB, smoothstep(-0.34, 0.3, m1 + (lump-0.5)*0.4));
    col = mix(col, uColC, smoothstep(0.08, 0.5, m2 + (c.z-0.5)*0.45));
    col = mix(col, uColD, smoothstep(0.62, 0.95, lump2) * step(0.82, c2.z) * 0.75);
    float ch = smoothstep(0.2, 0.5, fbm(P*0.0135+31.0) + (c.z-0.5)*0.2);
    col = mix(col, vec3(0.012,0.005,0.003), ch*0.8);
    float crev = 1.0 - smoothstep(0.0, 0.14, c.y - c.x);
    col *= 1.0 - crev*0.2;
    float gm = 0.0;
    if(uP.x > 0.0){
      float ca=cos(uP.z), sa=sin(uP.z); float u = P.x*ca - P.z*sa;
      float d = abs(fract(u/uP.y + m2*0.1) - 0.5)*uP.y;
      gm = (1.0 - smoothstep(uP.y*0.095, uP.y*0.2, d + m3*10.0 + (lump2-0.5)*7.0)) * uP.x * smoothstep(-0.55,-0.2,m1 + 0.2);
      col = mix(col, vec3(0.010,0.004,0.002), gm*0.93);
    }
    s.alb = col;
    float wet = smoothstep(-0.12, 0.3, fbm(P*0.019+57.0));
    wet = max(wet, gm);
    s.rough = mix(0.5, 0.19, wet*uP.w) + ch*0.05;
    s.coat = wet*uP.w*0.6; s.coatR = 0.12; s.f0 = 0.042; s.specK = 0.95;
    s.bump = lump*2.2 + lump2*0.8 + m2*1.6 - gm*1.4;
    s.ao = 1.0 - crev*0.22 - (1.0-lump)*0.12;
    s.wrap = 0.18; s.wrapTint = vec3(1.1,0.7,0.5);
  `),

  // tomato slice: uv.x radial 0..1, uv.y angle 0..1; vData.x = 1 on the flat faces
  tomato: S(`
    float face = vData.x, r = vUv.x, a = vUv.y*6.28318;
    float m = fbm(P*0.016), m2 = gnoise(P*0.05+9.0);
    vec3 skin = mix(uColA, uColB, smoothstep(-0.3,0.45,m));
    vec3 flesh = mix(uColA, uColB, smoothstep(-0.2,0.4,m+m2*0.2));
    float spoke = pow(abs(cos(a*2.5 + m*1.6)), 18.0) * smoothstep(0.12,0.3,r) * (1.0-smoothstep(0.82,0.9,r));
    float ring = 1.0 - smoothstep(0.0, 0.09, abs(r - 0.84 + m2*0.03));
    flesh = mix(flesh, uColC, max(spoke*0.75, ring*0.55));
    float gel = smoothstep(0.16,0.3,r)*(1.0-smoothstep(0.66,0.78,r))*(1.0-spoke);
    vec3 cs = cells(P*0.032);
    float seed = (1.0-smoothstep(0.14,0.2,cs.x))*gel*step(0.45,cs.z);
    flesh = mix(flesh, uColA*0.55, gel*smoothstep(0.0,0.5,m2+0.2)*0.55);
    flesh = mix(flesh, uColD, seed*0.85);
    vec3 col = mix(skin, flesh, face);
    float band = smoothstep(0.1, 0.9, vONrm.y)*(1.0-face);
    col = mix(col, uColC, band*0.28);
    float speck = smoothstep(0.35, 0.75, gnoise(P*0.085+5.0));
    col = mix(col, uColC, speck*0.22*(1.0-face));
    col *= mix(0.9 + 0.2*smoothstep(-0.3,0.4,fbm(P*0.05+3.0)), 1.0, uQ.x); s.alb = col; s.rough = 0.27 + 0.12*m2*m2 + 0.06*uQ.x; s.coat = 0.42 - 0.16*uQ.x; s.coatR = 0.09; s.wrap = 0.45;
    s.trans = col*0.22*uP.x; s.wrapTint = vec3(1.1,0.7,0.5);
    vec3 dr = cells(P*0.03+vec3(7.0));
    float drop = (1.0-smoothstep(0.05,0.2,dr.x))*step(0.86,dr.z);
    vec3 dr2 = cells(P*0.062+vec3(3.0));
    float drop2 = (1.0-smoothstep(0.05,0.17,dr2.x))*step(0.9,dr2.z);
    s.alb = mix(s.alb, uColC, smoothstep(0.18,0.55,fbm(P*0.021+17.0))*0.22*(1.0-face));
    s.bump = m*2.0 + m2*0.9 + drop*3.5 + drop2*2.4 + seed*1.5 - gel*1.6;
  `),

  // raw white onion ring: uv.x across ring wall 0..1, uv.y around 0..1
  onion: S(`
    float m = fbm(P*0.014), m2 = gnoise(vec3(vUv.y*90.0, vUv.x*3.0, 0.0));
    float lines = pow(abs(sin(vUv.x*18.8 + m*2.0)), 14.0) * (1.0 - uQ.y);
    float fib = smoothstep(0.1,0.7,gnoise(vec3(vUv.y*340.0, P.y*0.03, vUv.x*2.0))) * (1.0 - uQ.y*0.85);
    vec3 col = mix(uColA, uColB, smoothstep(-0.2,0.5,m + m2*0.3));
    col = mix(col, uColC, lines*0.45 + fib*0.22);
    float juicy = smoothstep(-0.25, 0.45, fbm(P*0.022+13.0));
    col *= mix(0.9, 1.04, juicy);
    col = mix(col, col*vec3(0.86,0.86,0.76), smoothstep(0.1,0.55,fbm(P*0.009+4.0))*0.6);
    s.alb = col; s.rough = mix(0.34, 0.14, juicy); s.coat = 0.45; s.coatR = 0.08; s.wrap = 0.8; s.trans = col*0.24*uP.x; s.wrapTint = vec3(0.96,0.97,0.9); s.emit = col*uQ.x;
    s.bump = lines*1.4 + fib*0.8 + m*1.5;
  `),

  // crinkle-cut pickle: uv.x radial 0..1, uv.y angle; vData.x face
  pickle: S(`
    float face = vData.x, r = vUv.x;
    float m = fbm(P*0.022), m2 = gnoise(P*0.07+2.0);
    vec3 skin = mix(uColB, uColB*0.55, smoothstep(-0.2,0.4,m2));
    vec3 inner = mix(uColA, uColC, smoothstep(-0.15,0.45,m + (0.55-r)*0.8));
    vec3 cs = cells(P*0.036+vec3(3.0));
    float seed = (1.0-smoothstep(0.17,0.25,cs.x)) * smoothstep(0.16,0.28,r)*(1.0-smoothstep(0.62,0.74,r))*step(0.4,cs.z);
    inner = mix(inner, uColD, seed*0.75);
    inner = mix(inner, skin, smoothstep(0.86,0.96,r));
    vec3 col = mix(skin, inner, face);
    col *= 1.0 + m2*0.12;
    s.alb = col; s.rough = 0.19 + 0.08*abs(m2); s.coat = 0.5; s.coatR = 0.09; s.wrap = 0.55; s.trans = uColC*0.2*uP.x; s.emit = col*uQ.x;
    s.bump = m*2.4 + gnoise(P*0.09)*1.1 + seed*2.0;
  `),

  // lettuce: uv.x across leaf, uv.y base(0) -> frilled edge(1)
  lettuce: S(`
    float u = vUv.x, v = vUv.y;
    float m = fbm(P*0.012), m2 = gnoise(P*0.045+4.0);
    float mk = 1.0 - uQ.x*0.65;
    vec3 col = mix(uColA, uColB, smoothstep(0.18, 0.72, v + m*0.5*mk));
    col = mix(col, uColC, smoothstep(0.62, 1.05, v + (m*0.35 + vData.y*0.25)*mk));
    float mid = 1.0 - smoothstep(0.0, 0.035+0.03*(1.0-v), abs(u-0.5 + m*0.03));
    float side = 1.0 - smoothstep(0.0, 0.07, abs(fract(u*17.0 + m*0.9 + sin(v*3.0)*0.3) - 0.5));
    float vein = max(mid*(1.0-v*0.6)*(1.0-uQ.x), side*(1.0-v*0.75)*0.55);
    col = mix(col, uColD, vein*(0.7 - uQ.x*0.45));
    col *= 1.0 + m2*0.045*(1.0 - uQ.x*0.5);
    s.alb = col; s.rough = 0.55; s.coat = 0.05; s.coatR = 0.3; s.specK = 0.55; s.wrap = 0.7; s.trans = col*vec3(0.5,0.62,0.18)*uP.x; s.lift = 0.5;
    s.wrapTint = vec3(0.85,1.05,0.6);
    s.bump = vein*2.2 + gnoise(P*0.03)*0.8*(1.0 - uQ.x*0.5) + gnoise(P*0.0085)*3.2;
  `),

  sauce: S(`
    float m = fbm(P*0.014), m2 = gnoise(P*0.05+2.0);
    vec3 col = mix(uColA, uColB, smoothstep(-0.25,0.45,m));
    col *= 1.0 + m2*0.06*uP.z;
    s.alb = col; s.rough = uP.x > 0.0 ? uP.x : 0.14; s.coat = 0.6; s.coatR = 0.07; s.wrap = 0.5; s.trans = col*0.12*uP.y;
    s.bump = m*2.2*uP.z + m2*0.6*uP.z;
  `),

  cheese: S(`
    float m = fbm(P*0.006), m2 = fbm(P*0.025+6.0);
    vec3 col = mix(uColA, uColB, smoothstep(-0.2,0.45,m + vData.x*0.4));
    vec3 c = cells(P*0.03);
    float bub = (1.0-smoothstep(0.1,0.35,c.x))*step(0.82,c.z);
    s.alb = col*(1.0+m2*0.025); s.rough = 0.3 + m2*0.05; s.coat = 0.22; s.coatR = 0.18; s.wrap = 0.6; s.trans = col*0.14;
    s.wrapTint = vec3(1.1,0.82,0.45);
    s.bump = (m2*2.0 + bub*1.8 + m*2.0) * (uP.x > 0.0 ? uP.x : 1.0);
  `),

  // bacon strip: uv.x along the strip, uv.y across
  bacon: S(`
    float u = vUv.x, v = vUv.y;
    float m = fbm(P*0.014), m2 = fbm(P*0.045+3.0);
    float w = v + m*0.16 + sin(u*9.0 + m*3.0)*0.045;
    float fat = (1.0-smoothstep(0.03,0.075,abs(w-0.30))) + (1.0-smoothstep(0.025,0.09,abs(w-0.66)))*0.9 + (1.0-smoothstep(0.01,0.045,abs(w-0.86)))*0.6;
    fat = clamp(fat * (0.75 + m2*0.7), 0.0, 1.0);
    vec3 lean = mix(uColA, uColB, smoothstep(-0.25,0.45,m2 + m*0.4));
    vec3 col = mix(lean, mix(uColC, uColD, smoothstep(-0.2,0.5,m2)), fat*0.85);
    float crisp = smoothstep(0.12,0.45, fbm(P*0.022+19.0) + abs(v-0.5)*0.55 - 0.12);
    col = mix(col, uColA*0.32, crisp*0.75);
    vec3 c = cells(P*0.085);
    float grain = smoothstep(0.7,0.2,c.x);
    s.alb = col*(0.9+grain*0.18); s.rough = 0.2 + crisp*0.14; s.coat = 0.7; s.coatR = 0.07; s.wrap = 0.35; s.trans = lean*0.1;
    s.bump = grain*3.6 + m2*4.0 + fat*2.0 + gnoise(P*0.17)*0.9;
  `),

  // pressed / brushed metal. uP.x rough, uP.y brush stretch axis (0 x, 1 y), uP.z brush amount
  metal: S(`
    vec3 q = uP.y < 0.5 ? vec3(P.x*0.002, P.y*0.45, P.z*0.45) : vec3(P.x*0.45, P.y*0.002, P.z*0.45);
    float br = gnoise(q) + 0.5*gnoise(q*2.7);
    float m = fbm(P*0.004);
    s.alb = uColA*(1.0 + br*0.07*uP.z + m*0.07*uQ.x); s.metal = uQ.y > 0.0 ? uQ.y : 1.0; s.rough = clamp(uP.x + br*0.06*uP.z, 0.04, 1.0);
    s.bump = br*0.12*uP.z;
  `),

  gloss: S(`s.alb = uColA*(1.0+uQ.x*fbm(P*uQ.y)); s.rough = uP.x; s.coat = uP.z; s.coatR = 0.08; s.f0 = 0.045;`),

  // printed paper / liner: albedo comes from a canvas drawn in code (uMap)
  paper: S(`
    vec4 t = texture(uMap, vUv);
    vec3 lin = pow(t.rgb, vec3(2.2));
    float g = gnoise(P*0.35)*0.03 + fbm(P*0.01)*0.04;
    s.alb = lin*(1.0+g); s.rough = uP.x > 0.0 ? uP.x : 0.55; s.coat = uP.y; s.coatR = 0.25; s.wrap = 0.2;
    float crease = gnoise(P*0.008) + 0.5*gnoise(P*0.02+3.0);
    s.bump = crease*uP.z + gnoise(P*0.25)*0.25;
  `),

  // glazed white wall tile, brick bond: uP = (tileW, tileH, grout, 0)
  tile: S(`
    vec2 q = vData.xy - uQ.xy; float row = floor(q.y/uP.y); float x = q.x + mod(row,2.0)*uP.x*0.5;
    vec2 f = vec2(fract(x/uP.x)*uP.x, fract(q.y/uP.y)*uP.y);
    float d = min(min(f.x, uP.x-f.x), min(f.y, uP.y-f.y));
    float g = 1.0 - smoothstep(uP.z*0.5, uP.z*0.5+1.2, d);
    float id = h12(vec2(floor(x/uP.x), row));
    s.alb = mix(uColA*(0.96+0.08*id), uColB, g); s.rough = mix(0.18, 0.8, g); s.coat = 0.35*(1.0-g); s.coatR = 0.1;
    s.bump = (1.0-g)*smoothstep(0.0, 6.0, d)*2.0;
  `),

  // stainless / painted panel whose tone follows a measured vertical ramp (uP = D, y0, y1, brush)
  ramp: S(`
    float sy = 540.0 - vWPos.y*uP.x/(uP.x - vWPos.z);
    float sx = 960.0 + vWPos.x*uP.x/(uP.x - vWPos.z);
    float v = clamp((sy - uP.y)/(uP.z - uP.y), 0.001, 0.999);
    vec3 col = pow(texture(uMap, vec2(0.5, 1.0 - v)).rgb, vec3(2.2));
    float t = clamp(sx/1920.0, 0.0, 1.0);
    col *= t < 0.5 ? mix(uColA.r, uColB.r, t*2.0) : mix(uColB.r, uColC.r, t*2.0-1.0);
    float br = gnoise(vec3(sx*0.006, sy*0.9, 1.0)) + 0.5*gnoise(vec3(sx*0.02, sy*2.1, 7.0));
    float sm = fbm(vec3(sx*0.004, sy*0.006, 3.0));
    col *= 1.0 + br*uP.w + sm*uP.w*1.2;
    s.alb = col*uQ.x; s.emit = col*uQ.y; s.rough = uQ.z; s.specK = uQ.w; s.bump = br*0.12;
  `),

  decal: S(`
    vec4 t = texture(uMap, vUv);
    if(t.a < 0.5) discard;
    vec3 col = pow(t.rgb, vec3(2.2));
    s.alb = col*uP.z; s.emit = col*uP.y; s.rough = uP.x; s.specK = 0.25;
  `),

  // perforated steel mesh seen against darkness
  perf: S(`
    vec2 q = vData.xy; float row = floor(q.y/4.6); q.x += mod(row,2.0)*2.9;
    vec2 f = vec2(mod(q.x,5.8)-2.9, mod(q.y,4.6)-2.3);
    float hole = 1.0 - smoothstep(1.3, 2.2, length(f));
    s.alb = vec3(0.0); s.emit = mix(uColA, uColB, hole) * (1.0 + 0.25*fbm(vec3(vData.xy*0.01, 2.0))); s.specK = 0.0; s.rough = 1.0;
  `),

  // patty seen from above on the broiler: grill stripes in screen rows (vData.xy = screen px).
  // uP = (stripe period, phase y, stripe half width, wetness), uQ = (sparkle, angle slope, 0, 0)
  pattyTop: S(`
    float m1 = fbm(P*0.0085), m2 = fbm(P*0.024+11.0), m3 = gnoise(P*0.06+4.0);
    vec3 c = cells(P*0.036 + vec3(m2*0.9)); vec3 c2 = cells(P*0.072 + vec3(m3*0.6));
    float lump = smoothstep(0.95, 0.15, c.x), lump2 = smoothstep(0.92, 0.2, c2.x);
    vec3 col = mix(uColA, uColB, smoothstep(-0.34, 0.32, m1 + (lump-0.5)*0.4));
    col = mix(col, uColC, smoothstep(0.05, 0.55, m2 + (c.z-0.5)*0.4 + m3*0.15));
    col = mix(col, uColD, smoothstep(0.65, 0.97, lump2)*step(0.78, c2.z)*0.45);
    float sy = vData.y - uQ.y*(vData.x - 960.0);
    float broken = 0.0;
    if(abs(uQ.z) + abs(uQ.w) > 0.0){ sy = dot(vData.xy - vec2(960.0, 540.0), uQ.zw);
      broken = smoothstep(0.05, 0.4, gnoise(vec3(vData.xy*0.022, 5.0)))*26.0; }
    float d = abs(mod(sy - uP.y + uP.x*0.5, uP.x) - uP.x*0.5);
    float gm = 1.0 - smoothstep(uP.z*0.62, uP.z*1.25, d + m2*26.0 + (lump2-0.5)*16.0 + broken);
    vec3 charC = mix(vec3(0.006,0.002,0.001), uColA*0.5, smoothstep(-0.1,0.5,gnoise(P*0.03+9.0)));
    col = mix(col, charC, gm*0.92);
    float rim = smoothstep(0.82, 0.99, vData.z);
    col *= 1.0 - rim*0.35;
    s.alb = col;
    float wet = max(smoothstep(-0.2, 0.35, fbm(P*0.017+57.0)), gm*0.7);
    s.rough = mix(0.46, 0.2, wet*uP.w); s.coat = wet*uP.w*0.55; s.coatR = 0.14; s.f0 = 0.042;
    vec3 gl = cells(P*0.16 + 3.0);
    float spark = (1.0 - smoothstep(0.06, 0.2, gl.x))*step(0.9, gl.z)*wet;
    s.emit = vec3(1.0,0.78,0.52)*spark*uQ.x*(0.5+0.5*sin(uTime*0.7 + gl.z*60.0));
    s.bump = lump*1.8 + lump2*0.6 + m2*3.0 - gm*2.0;
    s.ao = 1.0 - (1.0-lump)*0.1;
  `),

  // toasted cut face of a bun seen from above: toast patches at measured positions
  bunCut: S(`
    vec2 q = vData.xy;
    float m1 = fbm(vec3(q*0.011, 1.0)), m2 = fbm(vec3(q*0.03, 7.0)), m3 = gnoise(vec3(q*0.09, 3.0));
    #define PATCH(cx,cy,rx,ry,a) a*exp(-dot((q-vec2(cx,cy))/vec2(rx,ry), (q-vec2(cx,cy))/vec2(rx,ry)))
    float toast = 0.28 + PATCH(740.0,420.0,150.0,150.0,0.62) + PATCH(1330.0,560.0,100.0,230.0,0.5)
      + PATCH(940.0,170.0,260.0,110.0,0.3) + PATCH(700.0,800.0,170.0,130.0,0.3) + PATCH(1100.0,880.0,260.0,120.0,0.28) + PATCH(1180.0,300.0,190.0,150.0,0.2);
    float m4 = gnoise(vec3(q*0.062, 9.0)), m5 = gnoise(vec3(q*0.13, 2.0));
    toast = clamp(toast + m1*0.34 + m2*0.3 + m4*0.3 + m5*0.16 - 0.05, 0.0, 1.3);
    vec3 col = mix(uColA, uColD, smoothstep(0.1, 0.45, toast));
    col = mix(col, uColB, smoothstep(0.42, 0.75, toast));
    col = mix(col, uColC, smoothstep(0.75, 1.1, toast));
    vec3 c1 = cells(vec3(q*0.085, 0.5) + vec3(m3*0.6)), c2 = cells(vec3(q*0.17, 2.5));
    float pore = smoothstep(0.42, 0.06, c1.x)*step(0.38, c1.z);
    float pore2 = smoothstep(0.45, 0.1, c2.x)*step(0.55, c2.z);
    col *= 1.0 - pore*0.2 - pore2*0.12 + (m3)*0.07;
    float rim = smoothstep(0.875, 0.93, vData.z + m2*0.012);
    float edge = smoothstep(0.978, 0.995, vData.z);
    col = mix(col, uColA*vec3(1.1,1.08,1.04), rim*(1.0-edge)*0.88);
    col = mix(col, uColD*0.85, edge*smoothstep(-0.35,0.2,m1+0.1)*0.7);
    s.alb = col; s.rough = 0.66; s.wrap = 0.3; s.wrapTint = vec3(1.05,0.8,0.55);
    s.bump = -pore*3.4*(1.0-rim) - pore2*1.4 + m2*3.0;
  `),

  // pickle chip seen from above: translucent flesh, wavy-cut ridges, seed ring, dark skin edge
  // uP = (ridge angle, ridge period px, ridge strength)
  pickleTop: S(`
    vec2 q = vData.xy; float r = vData.z; float th = vUv.x*6.28318;
    float m = fbm(vec3(q*0.016, vInst)), m2 = gnoise(vec3(q*0.05, 4.0));
    vec3 col = mix(uColA, uColC, smoothstep(-0.2, 0.45, m + (0.55-r)*0.7));
    float ca = cos(uP.x), sa = sin(uP.x);
    float u = q.x*ca + q.y*sa;
    float ridge = sin(u/uP.y*6.28318 + m*2.0);
    float rs = uP.z * smoothstep(0.1, 0.5, fbm(vec3(q*0.008, 9.0)) + 0.45);
    col *= 1.0 + ridge*0.075*rs;
    vec3 cs = cells(vec3(q*0.036, 3.0));
    float seed = (1.0-smoothstep(0.17,0.27,cs.x)) * smoothstep(0.1,0.22,r)*(1.0-smoothstep(0.5,0.64,r))*step(0.45,cs.z);
    col = mix(col, uColD, seed*0.6);
    float pale = smoothstep(0.55, 0.74, r)*(1.0-smoothstep(0.8, 0.9, r));
    col = mix(col, uColC*1.08, pale*0.3);
    col = mix(col, uColB, smoothstep(0.925, 0.968, r + m2*0.012));
    s.alb = col; s.rough = 0.18 + 0.08*abs(m2); s.coat = 0.5; s.coatR = 0.1; s.wrap = 0.5; s.trans = uColC*0.12;
    s.bump = ridge*2.4*rs + m*3.5 + seed*2.0 + gnoise(vec3(q*0.09, 1.0))*0.8;
  `),

  // chopped iceberg pieces: pale ribs, translucent thin parts, wet glints
  chop: S(`
    float u = vUv.x, v = vUv.y;
    float m = fbm(vec3(u*3.2, v*3.2, vInst) + P*0.002), m2 = gnoise(P*0.05+4.0);
    vec3 col = mix(uColA, uColB, smoothstep(-0.3, 0.3, m + (v-0.5)*0.35));
    col = mix(col, uColC, smoothstep(0.05, 0.5, fbm(P*0.011+9.0) + (u-0.5)*0.3));
    float rib = 1.0 - smoothstep(0.0, 0.035 + 0.06*(1.0-v), abs(u - 0.4 + m*0.06 + (v-0.5)*0.16));
    float fan = (u - 0.4 + (v-0.5)*0.16)/(0.35 + v*0.9);
    float ribs = (1.0 - smoothstep(0.02, 0.2, abs(fract(fan*6.0 + m*1.15 + gnoise(vec3(u*7.0, v*5.0, vInst))*0.5) - 0.5))) * (1.0 - v*0.6) * smoothstep(-0.25, 0.25, m2 + 0.1);
    float vein = max(rib*(1.0-v*0.45), ribs*0.6);
    col = mix(col, uColD, vein*0.62);
    col *= 1.0 - smoothstep(0.35, 0.5, max(abs(u-0.5), abs(v-0.5)))*0.1;
    col *= 1.0 + m2*0.07;
    s.alb = col*0.92; s.rough = 0.52; s.coat = 0.06; s.coatR = 0.25; s.specK = 0.6; s.wrap = 0.5; s.lift = 0.22;
    s.trans = col*vec3(0.3,0.4,0.12)*uP.x; s.wrapTint = vec3(0.82,1.05,0.7);
    s.bump = vein*2.4 + fbm(P*0.009)*1.1 + fbm(P*0.05)*0.25;
    vec3 gl = cells(P*0.11+2.0);
    s.emit = vec3(0.9,0.95,0.85) * (1.0-smoothstep(0.04,0.13,gl.x))*step(0.955,gl.z)*0.5;
  `),

  // close-up cut face of a flame-grilled patty: broad burnt bars between juicy red-brown meat
  pattyMacro: S(`
    float sx = 960.0 + vWPos.x*uP.x/(uP.x - vWPos.z);
    float sy = 540.0 - vWPos.y*uP.x/(uP.x - vWPos.z);
    float m1 = fbm(P*0.011), m2 = fbm(P*0.03+11.0), m3 = gnoise(P*0.075+4.0);
    vec3 c = cells(P*0.026 + vec3(m2*0.9)); vec3 c2 = cells(P*0.062 + vec3(m3*0.7));
    float lump = smoothstep(0.95,0.12,c.x), lump2 = smoothstep(0.92,0.18,c2.x);
    vec3 col = mix(uColA, uColB, smoothstep(-0.3,0.3,m1 + (lump-0.5)*0.4));
    col = mix(col, uColC, smoothstep(0.12,0.5,m2 + (c.z-0.5)*0.5));
    col = mix(col, uColD, smoothstep(0.62,0.95,lump2)*step(0.8,c2.z)*0.8);
    float w = m1*70.0 + m2*40.0 + (sy-800.0)*0.12;
    // burnt grill bars at uQ.xyz (screen px); uQ.w = 0 keeps the ketchup-shot positions
    vec3 bars = uQ.w > 0.0 ? uQ.xyz : vec3(300.0, 1235.0, 1900.0);
    float bw = uQ.w > 0.0 ? 0.62 : 1.0;
    float ch = (1.0 - smoothstep(110.0*bw, 190.0*bw, abs(sx - bars.x - w))) + (1.0 - smoothstep(120.0*bw, 205.0*bw, abs(sx - bars.y - w)));
    ch += (1.0 - smoothstep(30.0, 90.0, abs(sx - bars.z - w)));
    ch = max(ch, smoothstep(0.2, 0.46, fbm(P*0.018+31.0))*0.85);
    ch = clamp(ch, 0.0, 1.0);
    vec3 burnt = mix(vec3(0.006,0.0025,0.0012), uColA*0.55, smoothstep(0.0,0.55,gnoise(P*0.028+9.0)));
    col = mix(col, burnt, ch*0.94);
    col = mix(col, col*0.45, smoothstep(985.0, 1075.0, sy));
    s.alb = col;
    float wet = smoothstep(-0.18, 0.22, fbm(P*0.014+57.0));
    s.rough = mix(0.3, 0.075, wet); s.coat = 0.45 + wet*0.5; s.coatR = 0.055; s.f0 = 0.045;
    s.bump = lump*1.25 + lump2*0.45 + m2*1.1 + fbm(P*0.012+3.0)*7.0;
    s.ao = 1.0 - (1.0-lump)*0.1;
    vec3 gl = cells(P*0.13+9.0);
    s.emit = vec3(1.0,0.82,0.62)*(1.0-smoothstep(0.05,0.17,gl.x))*step(0.93,gl.z)*wet*0.45;
  `),

  // candied bacon close up: lacquered lean, translucent fat seams, blistered sugar glaze
  baconMacro: S(`
    float u = vUv.x, v = vUv.y;
    float m = fbm(P*0.0085), m2 = fbm(P*0.027+3.0);
    float w = v + m*0.2 + sin(u*7.0 + m*3.0)*0.05;
    float fat = (1.0-smoothstep(0.02,0.085,abs(w-0.27)))*0.85 + (1.0-smoothstep(0.015,0.065,abs(w-0.69))) + (1.0-smoothstep(0.006,0.03,abs(w-0.49)))*0.5;
    fat = clamp(fat*(0.62 + m2*0.9), 0.0, 1.0);
    vec3 lean = mix(uColA, uColB, smoothstep(-0.24,0.4, m + m2*0.45));
    vec3 col = mix(lean, mix(uColC, uColD, smoothstep(0.0,0.55,m2 + fbm(P*0.07)*0.4)), fat*0.62);
    float crisp = smoothstep(0.1,0.46, fbm(P*0.017+19.0) + pow(abs(v-0.5)*2.0, 3.0)*0.42 - 0.12);
    col = mix(col, uColA*0.55, crisp*0.6);
    vec3 c = cells(P*0.052 + vec3(m2*0.6)); float grain = smoothstep(0.75,0.18,c.x);
    s.alb = col*(0.92+grain*0.14);
    s.rough = 0.22 + crisp*0.1 - fat*0.04; s.coat = 0.95; s.coatR = 0.05; s.f0 = 0.04; s.specK = 0.8; s.wrap = 0.3; s.wrapTint = vec3(1.15,0.55,0.35);
    s.trans = lean*0.13;
    vec3 bl = cells(P*0.12 + 7.0);
    float blister = (1.0-smoothstep(0.1,0.34,bl.x))*smoothstep(-0.05,0.35,fbm(P*0.012+41.0));
    s.bump = grain*0.55 + m2*1.3 + fat*1.5 + blister*1.3 + gnoise(P*0.012+2.0)*5.5;
  `),

  onionSlab: S(`
    float h = vData.x;
    float m = fbm(P*0.011), m2 = fbm(P*0.034+5.0);
    float fib = gnoise(vec3(P.x*0.17 + m*3.0, P.y*0.012, P.z*0.17));
    float fib2 = gnoise(vec3(P.x*0.055 + m2*2.0, P.y*0.008, P.z*0.055));
    vec3 col = mix(uColA, uColB, smoothstep(-0.05, 0.85, h + m*0.35));
    col = mix(col, uColC, smoothstep(0.05, 0.55, -m2 + (1.0-h)*0.3 - 0.1)*0.7);
    col *= 1.0 + fib*0.032 + fib2*0.035;
    float ringLine = 1.0 - smoothstep(0.0, 0.07, abs(h - 0.5 + m*0.12));
    col = mix(col, uColC, ringLine*0.14*uP.y);
    s.alb = col*0.93; s.rough = mix(0.32, 0.12, smoothstep(-0.2, 0.4, fbm(P*0.02+11.0))); s.coat = 0.5; s.coatR = 0.07;
    s.wrap = 0.85; s.trans = col*0.2; s.wrapTint = vec3(0.97,0.98,0.92); s.emit = col*uP.x;
    vec3 dr = cells(P*0.075+3.0);
    float bead = (1.0-smoothstep(0.06,0.2,dr.x))*step(0.9,dr.z);
    s.bump = fib*0.55 + fib2*0.8 + m*1.6 + bead*2.2;
  `),

  // dark cast iron / grill bars with a hot underside glow (uColB), uP.x glow amount
  iron: S(`
    float m = fbm(P*0.02), m2 = gnoise(P*0.09);
    s.alb = uColA*(1.0+m*0.5+m2*0.2); s.metal = 0.7; s.rough = 0.36 + m*0.18;
    float under = smoothstep(0.1, -0.9, vONrm.y);
    s.emit = uColB * (under*0.9 + smoothstep(0.35,0.75,fbm(P*0.012+vec3(0.0,0.0,uTime*0.04)))*0.35) * uP.x;
    s.bump = m2*1.2;
  `),

  // thin nitrile glove
  glove: S(`
    float m = fbm(P*0.009), m2 = gnoise(P*0.03+5.0);
    s.alb = uColA*(1.0+m*0.06); s.rough = 0.36; s.coat = 0.2; s.coatR = 0.2; s.wrap = 0.6; s.trans = uColB*0.14; s.wrapTint = vec3(1.1,0.85,0.8);
    float cr = pow(1.0-abs(gnoise(vec3(P.x*0.012, P.y*0.03, P.z*0.012)+m)), 6.0);
    s.bump = cr*2.0 + m2*0.5;
  `),

  // white plastic spatula / mayo blobs
  cream: S(`
    float m = fbm(P*0.008), m2 = gnoise(P*0.03+5.0);
    vec3 c = cells(P*0.022);
    float pit = (1.0-smoothstep(0.08,0.24,c.x))*step(0.86,c.z)*uP.y;
    s.alb = uColA*(1.0+m*0.05) - pit*0.05; s.rough = uP.x > 0.0 ? uP.x : 0.22; s.coat = 0.5; s.coatR = 0.1; s.wrap = 0.6; s.trans = uColA*0.05;
    s.bump = m*uP.z + m2*0.5*uP.z - pit*2.5;
  `),

  // rough painted / fabric surfaces
  matte: S(`s.alb = uColA*(1.0+uQ.x*fbm(P*uQ.y)); s.rough = 0.85; s.specK = 0.3; s.wrap = uP.x;`),
};
