// ---------------------------------------------------------------------------
// materials: one PBR uber-shader with procedural wear, panel seams, welds,
// rivets, tiles, analytic canopy light (dichroic gobo), area lights, image
// based light and accumulation-sampled sky visibility.
// ---------------------------------------------------------------------------
const MAT = { PAINT: 0, STEEL: 1, ALU: 2, DARK: 3, RUBBER: 4, GOLD: 5, CERAMIC: 6, COPPER: 7, CHROME: 8, EMIT: 9, DECK: 10, FROST: 11, STRIPE: 12, CABLE: 13, PEARL: 14, LAMP: 15, GLOW: 16 };
const NL = 20; // local lights per zone

const G_UNI = {
  uNoise: { value: null },
  uNearTex: { value: null }, uNearVP: { value: new THREE.Matrix4() }, uNearV: { value: new THREE.Matrix4() }, uNearTexel: { value: 0.01 },
  uWideTex: { value: null }, uWideVP: { value: new THREE.Matrix4() }, uWideV: { value: new THREE.Matrix4() }, uWideTexel: { value: 0.01 },
  uSkyTex: { value: null }, uSkyVP: { value: new THREE.Matrix4() }, uSkyV: { value: new THREE.Matrix4() }, uSkyTexel: { value: 0.01 },
  uKeyTex: { value: null }, uKeyVP: { value: new THREE.Matrix4() }, uKeyV: { value: new THREE.Matrix4() },
  uSkyDir: { value: V3(0, 1, 0) }, uSkyOn: { value: 1 }, uShadowOn: { value: 1 }, uKeyOn: { value: 0 },
  uRot: { value: 0 }, uTime: { value: 0 }, uSunJit: { value: V3(0.45, 0.55, 0.7).normalize() },
};

const GLSL_COMMON = `
const float PI = 3.14159265;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3, p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
`;

// transmission of the canopy seen along direction q from the capsule centre
const GLSL_CANOPY = `
vec3 canopyT(vec3 q, float mer, float seedT, float ribW, float soft){
  float el = asin(clamp(q.y, -1.0, 1.0));
  float az = atan(q.x, q.z);
  float aaz = abs(az);
  float open = smoothstep(-0.665, -0.615, q.y);
  open *= 1.0 - smoothstep(2.70, 2.74, aaz) * (1.0 - smoothstep(0.78, 0.82, el));
  open *= 1.0 - smoothstep(0.93, 0.97, el) * smoothstep(1.88, 1.92, aaz);
  float seg = 6.2831853/mer;
  float a = az/seg + 0.5;
  float cel = max(cos(el), 0.05);
  float dm = abs(fract(a + 0.5) - 0.5)*seg*cel;
  open *= mix(smoothstep(ribW - soft, ribW + soft, dm), 1.0, smoothstep(1.3, 1.42, el));
  float dp = min(min(abs(el + 0.24), abs(el - 0.2)), min(abs(el - 0.70), abs(el - 1.16)));
  open *= smoothstep(ribW*0.8 - soft, ribW*0.8 + soft, dp);
  float ci = floor(a); float cj = el > 1.16 ? 4.0 : el > 0.70 ? 3.0 : el > 0.2 ? 2.0 : el > -0.24 ? 1.0 : 0.0;
  float h = hash13(vec3(ci + 17.0, cj*3.0 + 5.0, seedT));
  vec3 tint = h < 0.46 ? vec3(0.97, 0.98, 1.0) : h < 0.64 ? vec3(1.15, 0.74, 0.26) : h < 0.82 ? vec3(0.62, 0.34, 1.25) : vec3(0.22, 1.05, 0.98);
  if (cj == 2.0 && abs(az - 0.56) < seg*0.7) tint = vec3(1.08, 0.93, 0.74);
  return tint*open;
}
`;

const UBER_VERT = `
in vec4 aCol; in vec4 aPar;
uniform mat4 uR2L;
out vec3 vP; out vec3 vN; out vec3 vObj; out vec3 vObjN; out vec4 vCol; out vec4 vPar; out float vScale; out vec3 vL;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  vL = (uR2L * wp).xyz;
  vN = mat3(modelMatrix) * normal;
  vObj = position; vObjN = normal;
  vCol = aCol; vPar = aPar;
  vScale = length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const UBER_FRAG = `
precision highp float;
precision highp sampler3D;
${GLSL_COMMON}
${GLSL_CANOPY}
in vec3 vP; in vec3 vN; in vec3 vObj; in vec3 vObjN; in vec4 vCol; in vec4 vPar; in float vScale; in vec3 vL;
layout(location = 0) out vec4 outColor;

uniform sampler3D uNoise;
uniform sampler2D uNearTex, uWideTex, uSkyTex, uKeyTex;
uniform mat4 uNearVP, uNearV, uWideVP, uWideV, uSkyVP, uSkyV, uKeyVP, uKeyV;
uniform float uNearTexel, uWideTexel, uSkyTexel;
uniform vec3 uSkyDir, uSunJit;
uniform float uSkyOn, uShadowOn, uKeyOn, uRot, uTime;

uniform mat4 uR2L;
uniform vec3 uSunE;
uniform float uGobo, uMer, uSeedT, uRibW;
uniform samplerCube uEnv;
uniform float uEnvMax, uEnvGain;
uniform vec3 uAmbUp, uAmbDn;
uniform vec3 uLPos[${NL}];
uniform vec3 uLCol[${NL}];
uniform float uLRad[${NL}];
uniform int uNLights;
uniform float uWear;

float shadowTap(sampler2D tex, vec2 uv, float zref){
  vec2 sz = vec2(textureSize(tex, 0));
  vec2 st = uv*sz - 0.5; vec2 f = fract(st); vec2 b = (floor(st) + 0.5)/sz; vec2 d = 1.0/sz;
  float a = step(zref, texture(tex, b).r);
  float c = step(zref, texture(tex, b + vec2(d.x, 0.0)).r);
  float e = step(zref, texture(tex, b + vec2(0.0, d.y)).r);
  float g = step(zref, texture(tex, b + d).r);
  return mix(mix(a, c, f.x), mix(e, g, f.x), f.y);
}
float shadowLookup(sampler2D tex, mat4 vp, mat4 vm, float texel, vec3 p, vec3 n, vec3 ldir, out float inside){
  float nl = clamp(dot(n, ldir), 0.0, 1.0);
  vec3 q = p + n*texel*(1.2 + 1.5*(1.0 - nl));
  vec4 c = vp*vec4(q, 1.0);
  vec3 u = c.xyz/c.w*0.5 + 0.5;
  inside = step(0.002, u.x)*step(u.x, 0.998)*step(0.002, u.y)*step(u.y, 0.998);
  if (inside < 0.5) return 1.0;
  float z = -(vm*vec4(q, 1.0)).z - texel*0.8;
  float ang = uRot + hash12(gl_FragCoord.xy)*6.2831;
  vec2 r = vec2(cos(ang), sin(ang))*1.25/vec2(textureSize(tex, 0));
  float s = shadowTap(tex, u.xy + r, z) + shadowTap(tex, u.xy - r, z) + shadowTap(tex, u.xy + vec2(-r.y, r.x), z) + shadowTap(tex, u.xy + vec2(r.y, -r.x), z);
  return s*0.25;
}
float sunShadow(vec3 p, vec3 n){
  if (uShadowOn < 0.5) return 1.0;
  float ins;
  float s = shadowLookup(uNearTex, uNearVP, uNearV, uNearTexel, p, n, uSunJit, ins);
  if (ins > 0.5) return s;
  return shadowLookup(uWideTex, uWideVP, uWideV, uWideTexel, p, n, uSunJit, ins);
}

float D_GGX(float NoH, float a){ float a2 = a*a; float d = NoH*NoH*(a2 - 1.0) + 1.0; return a2/(PI*d*d + 1e-7); }
float V_Smith(float NoV, float NoL, float a){ float a2 = a*a; float gv = NoL*sqrt(NoV*NoV*(1.0 - a2) + a2); float gl = NoV*sqrt(NoL*NoL*(1.0 - a2) + a2); return 0.5/(gv + gl + 1e-5); }
vec3 F_Schlick(vec3 F0, float VoH){ float f = pow(1.0 - VoH, 5.0); return F0 + (1.0 - F0)*f; }
vec3 envBRDF(vec3 F0, float r, float NoV){
  vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022), c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 x = r*c0 + c1; float a004 = min(x.x*x.x, exp2(-9.28*NoV))*x.x + x.y;
  vec2 AB = vec2(-1.04, 1.04)*a004 + x.zw; return F0*AB.x + AB.y;
}

struct Surf { vec3 diff; vec3 F0; float rough; float cc; float ccR; };

vec3 shade(Surf s, vec3 N, vec3 Nc, vec3 V, vec3 L, vec3 E, float rBoost){
  float NoL = dot(N, L);
  float NcL = dot(Nc, L);
  if (NoL <= 0.0 && NcL <= 0.0) return vec3(0.0);
  NoL = max(NoL, 0.0);
  vec3 H = normalize(V + L);
  float NoV = abs(dot(N, V)) + 1e-4;
  float NoH = clamp(dot(N, H), 0.0, 1.0), VoH = clamp(dot(V, H), 0.0, 1.0);
  float a = max(s.rough*s.rough, 0.002);
  float aa = clamp(a + rBoost, 0.0, 1.0);
  vec3 F = F_Schlick(s.F0, VoH);
  vec3 spec = D_GGX(NoH, aa)*V_Smith(NoV, NoL, aa)*F*pow(a/aa, 1.0);
  vec3 col = (s.diff*(1.0 - F)/PI + min(spec, vec3(40.0)))*NoL;
  if (s.cc > 0.01) {
    float ac = s.ccR*s.ccR; float acc = clamp(ac + rBoost, 0.0, 1.0);
    float Dc = D_GGX(clamp(dot(Nc, H), 0.0, 1.0), acc)*(ac/acc);
    float Fc = (0.04 + 0.96*pow(1.0 - VoH, 5.0))*s.cc;
    col = col*(1.0 - Fc) + vec3(min(Dc*Fc*0.25/(VoH*VoH + 1e-3), 40.0))*max(NcL, 0.0);
  }
  return col*E;
}

void main(){
  int mid = int(vPar.x + 0.5);
  float edge = vPar.y/255.0;
  float seed = vPar.z;
  float par = vPar.w;
  vec3 base = pow(vCol.rgb, vec3(2.2));
  float rough = vCol.a;

  vec3 V = normalize(cameraPosition - vP);
  vec3 Ng = normalize(vN);
  if (!gl_FrontFacing) Ng = -Ng;
  vec3 oN = normalize(vObjN);
  vec3 op = vObj + vec3(seed*0.3713, seed*0.6131, seed*0.2197);

  // footprint of one pixel, in object units (for filtering procedural detail)
  vec3 dpx = dFdx(vObj), dpy = dFdy(vObj);
  float px = max(length(dpx), length(dpy));

  vec4 n1 = texture(uNoise, op*0.11);
  vec4 n2 = texture(uNoise, op*0.57);
  vec4 n3 = texture(uNoise, op*3.1);
  vec4 n4 = texture(uNoise, op*17.0);
  float f3 = 1.0 - smoothstep(0.012, 0.05, px);
  float f4 = 1.0 - smoothstep(0.0022, 0.009, px);
  n3 = mix(vec4(0.5), n3, f3);
  n4 = mix(vec4(0.5), n4, f4);

  Surf s; s.diff = base; s.F0 = vec3(0.04); s.rough = rough; s.cc = 0.0; s.ccR = 0.12;
  vec3 emis = vec3(0.0);
  float h = 0.0; // bump height in object units
  vec3 tilt = vec3(0.0);

  // planar coordinates on the dominant face
  vec3 an = abs(oN);
  vec2 uv = an.y > an.x && an.y > an.z ? op.xz : an.x > an.z ? op.zy : op.xy;
  float upg = Ng.y;

  if (mid == ${MAT.EMIT} || mid == ${MAT.LAMP} || mid == ${MAT.GLOW}) {
    float k = par/255.0; k = k*k*40.0;
    if (mid == ${MAT.LAMP}) {
      float fq = (6.0 + mod(seed, 29.0))/40.0;
      float b = smoothstep(-0.55, 0.55, sin(6.2831853*(fq*uTime + seed*0.071)));
      k *= mix(0.12, 1.0, b);
    }
    if (mid == ${MAT.GLOW}) k *= 0.75 + 0.5*n3.r;
    float NoV = abs(dot(Ng, V));
    outColor = vec4(base*k*(0.7 + 0.3*NoV), length(cameraPosition - vP));
    return;
  }

  float wear = uWear;
  if (mid == ${MAT.PAINT} || mid == ${MAT.STRIPE} || mid == ${MAT.PEARL}) {
    vec3 col = base;
    if (mid == ${MAT.STRIPE}) {
      float per = max(par, 4.0)/255.0*2.0;
      float s0 = fract((uv.x + uv.y)/per);
      float aaw = px/per + 0.002;
      float st = smoothstep(0.5 - aaw, 0.5 + aaw, s0)*(1.0 - smoothstep(1.0 - aaw, 1.0, s0));
      col = mix(base, vec3(0.012, 0.012, 0.016), st);
      par = 0.0;
    }
    col *= 1.0 + (n1.r - 0.5)*0.30 + (n2.a - 0.5)*0.16 + (n3.r - 0.5)*0.08 + (n4.b - 0.5)*0.05;
    s.diff = col;
    s.rough = clamp(rough + (n2.r - 0.5)*0.22 + (n3.a - 0.5)*0.14 + (n4.r - 0.5)*0.08, 0.06, 0.9);
    s.cc = 0.75; s.ccR = clamp(0.07 + n2.g*0.14 + (n3.g - 0.5)*0.08, 0.04, 0.4);
    // orange peel in the clear coat
    h += (n4.r - 0.5)*0.00035*f4 + (n3.a - 0.5)*0.0011*f3;
    if (mid == ${MAT.PEARL}) {
      float nv = abs(dot(Ng, V));
      vec3 irid = 0.5 + 0.5*cos(6.2831*(vec3(0.0, 0.33, 0.67) + nv*1.35 + n1.g*0.35));
      s.F0 = mix(vec3(0.04), irid*0.22, 0.65); s.cc = 1.0; s.ccR = 0.08; s.rough = 0.34;
      s.diff *= 0.80 + 0.40*irid;   // thin-film pearl: the violet body flops toward magenta and teal with the view angle
    }
    // panel seams, rivets, welds
    if (par > 0.5) {
      float ps = par/255.0*4.0;
      vec2 g = uv/vec2(ps*1.37, ps);
      float row = floor(g.y);
      g.x += hash12(vec2(row, seed))*1.0;
      vec2 cell = floor(g);
      vec2 fr = fract(g);
      vec2 d2 = min(fr, 1.0 - fr)*vec2(ps*1.37, ps);
      float d = min(d2.x, d2.y);
      float wl = ps*0.006 + px*0.5;
      float fade = 1.0 - smoothstep(ps*0.04, ps*0.16, px);
      float seam = (1.0 - smoothstep(wl*0.6, wl*1.5, d))*fade;
      float hc = hash12(cell + seed);
      // replaced / repainted panels
      if (hc > 0.88) { s.diff = mix(s.diff, s.diff.gbr*0.35 + vec3(0.16, 0.17, 0.18), 0.78*step(0.96, hc) ); s.diff *= 0.68 + 0.9*fract(hc*17.0); s.cc *= 0.5; s.rough = min(0.8, s.rough + 0.14); }
      else s.diff *= 0.93 + 0.14*hc;
      h -= seam*ps*0.006;
      s.diff *= mix(1.0, 0.28, seam); s.cc *= 1.0 - seam;
      // rivets just inside the seam
      float rs = ps*0.085;
      vec2 e2 = abs(d2 - vec2(ps*0.045));
      vec2 along = abs(fract(vec2(fr.y*ps, fr.x*ps*1.37)/rs) - 0.5)*rs;
      float rd = min(length(vec2(e2.x, along.x)), length(vec2(e2.y, along.y)));
      float rr = ps*0.014;
      float riv = (1.0 - smoothstep(rr - px, rr + px, rd))*(1.0 - smoothstep(rr*0.8, rr*2.0, px))*step(0.35, fract(hc*7.3));
      h += riv*rr*0.55*sqrt(max(0.0, 1.0 - rd*rd/(rr*rr)));
      s.rough = mix(s.rough, 0.3, riv*0.6);
      // weld bead with temper colours on some horizontal seams
      if (hash12(vec2(row*3.1, seed + 4.0)) > 0.8) {
        float wd = d2.y; float ww = ps*0.022;
        float bead = (1.0 - smoothstep(0.0, ww, wd));
        float scal = 0.75 + 0.25*sin(uv.x/ww*5.0 + n3.r*2.0);
        h += bead*scal*ww*0.45*fade;
        float heat = (1.0 - smoothstep(ww, ww*4.5, wd))*fade*(0.55 + 0.9*(n2.r - 0.3));
        float t = clamp((wd - ww)/(ww*3.5), 0.0, 1.0);
        vec3 temper = t < 0.33 ? vec3(0.05, 0.09, 0.30) : t < 0.66 ? vec3(0.22, 0.06, 0.22) : vec3(0.45, 0.24, 0.05);
        s.diff = mix(s.diff, temper, clamp(heat, 0.0, 0.75));
        if (bead > 0.2) { s.F0 = mix(s.F0, vec3(0.45, 0.43, 0.42), bead*fade); s.diff *= 1.0 - bead*0.85*fade; s.rough = mix(s.rough, 0.42, bead); s.cc *= 1.0 - bead; }
      }
    }
    // chipped edges and impact chips
    float cn = n2.g*0.40 + n3.a*0.36 + n4.r*0.24;
    float cm = cn + edge*(0.16 + 0.22*(n2.a - 0.4))*wear + (n1.a - 0.5)*0.22 + (wear - 1.0)*0.05;
    float chip = smoothstep(0.665, 0.69, cm);
    float primer = smoothstep(0.635, 0.66, cm)*(1.0 - chip);
    s.diff = mix(s.diff, vec3(0.20, 0.055, 0.032), primer*0.85);
    float rust = smoothstep(0.52, 0.66, n3.g + (n4.a - 0.5)*0.4);
    s.diff = mix(s.diff, mix(vec3(0.0), vec3(0.16, 0.055, 0.015), rust), chip);
    s.F0 = mix(s.F0, mix(vec3(0.56, 0.57, 0.58), vec3(0.04), rust), chip);
    s.rough = mix(s.rough, mix(0.30 + n4.g*0.2, 0.8, rust), chip);
    s.cc *= 1.0 - chip; s.cc *= 1.0 - primer*0.7;
    h -= chip*0.0016 + primer*0.0006;
    // scratches
    vec4 sc = texture(uNoise, vec3(dot(op, vec3(0.8, 0.5, 0.33))*1.7, dot(op, vec3(-0.5, 0.82, 0.1))*24.0, dot(op, vec3(0.2, -0.3, 0.93))*1.7));
    float scr = smoothstep(0.73, 0.78, sc.b)*smoothstep(0.52, 0.7, n2.r)*(1.0 - smoothstep(0.004, 0.012, px))*wear;
    s.diff = mix(s.diff, vec3(0.45), scr*0.45); s.rough = mix(s.rough, 0.22, scr); s.F0 = mix(s.F0, vec3(0.4), scr*0.6);
    // oil and rain streaks running down vertical faces
    vec4 sk = texture(uNoise, vec3(op.x*2.3, op.y*0.17, op.z*2.3));
    float streak = smoothstep(0.55, 0.78, sk.r + (sk.b - 0.5)*0.25)*smoothstep(0.48, 0.68, n1.g)*(1.0 - smoothstep(0.35, 0.85, abs(upg)));
    s.diff *= mix(vec3(1.0), vec3(0.30, 0.23, 0.16), streak*0.8*wear);
    s.rough = mix(s.rough, 0.2, streak*0.7); s.F0 = mix(s.F0, vec3(0.05), streak);
    // dust settled on top faces
    float dust = smoothstep(0.45, 0.95, upg)*smoothstep(0.35, 0.72, n2.a + (n3.r - 0.5)*0.6)*0.65*wear;
    s.diff = mix(s.diff, vec3(0.30, 0.26, 0.21), dust*0.55);
    s.rough = mix(s.rough, 0.85, dust); s.cc *= 1.0 - dust*0.9;
    // soot and scorching
    float soot = smoothstep(0.70, 0.86, n1.b*0.55 + n2.r*0.45)*wear;
    s.diff *= 1.0 - soot*0.7; s.rough = mix(s.rough, 0.75, soot*0.6);
  } else if (mid == ${MAT.CERAMIC}) {
    float ps = max(par, 4.0)/255.0*4.0;
    vec2 g = uv/ps; float row = floor(g.y); g.x += 0.5*mod(row, 2.0);
    vec2 cell = floor(g), fr = fract(g);
    vec3 hh = hash33(vec3(cell, seed + 3.0));
    float d = min(min(fr.x, 1.0 - fr.x), min(fr.y, 1.0 - fr.y))*ps;
    float wl = ps*0.022 + px*0.5;
    float fade = 1.0 - smoothstep(ps*0.1, ps*0.35, px);
    float gap = (1.0 - smoothstep(wl*0.5, wl*1.4, d))*fade;
    s.diff = base*(0.82 + 0.32*hh.x)*(1.0 + (n3.r - 0.5)*0.12);
    if (hh.y > 0.93) s.diff = mix(s.diff, vec3(0.22, 0.2, 0.2), 0.7);
    s.F0 = vec3(0.055); s.rough = 0.2 + 0.3*hh.z + (n2.r - 0.5)*0.15; s.cc = 0.35;
    s.diff *= 1.0 - gap*0.8; s.cc *= 1.0 - gap; h -= gap*ps*0.03;
    tilt = (hh - 0.5)*0.09*fade;
    float scorch = smoothstep(0.66, 0.84, n1.b*0.6 + n2.g*0.4);
    s.diff *= mix(vec3(1.0), vec3(0.25, 0.2, 0.18), scorch*0.7);
  } else if (mid == ${MAT.STEEL} || mid == ${MAT.DARK} || mid == ${MAT.ALU} || mid == ${MAT.COPPER} || mid == ${MAT.CHROME} || mid == ${MAT.GOLD}) {
    vec3 F0 = mid == ${MAT.STEEL} ? vec3(0.56, 0.57, 0.58) : mid == ${MAT.ALU} ? vec3(0.913, 0.922, 0.924) : mid == ${MAT.COPPER} ? vec3(0.955, 0.638, 0.538) : mid == ${MAT.CHROME} ? vec3(0.62, 0.63, 0.65) : mid == ${MAT.GOLD} ? vec3(1.0, 0.766, 0.336) : base*1.6 + 0.035;
    float brushed = texture(uNoise, vec3(uv.x*1.2, uv.y*45.0, seed*0.01)).b;
    F0 *= 0.88 + 0.24*n2.r + (brushed - 0.5)*0.18*f4;
    s.diff = vec3(0.0); s.F0 = F0;
    s.rough = clamp(rough + (n2.a - 0.5)*0.25 + (n3.r - 0.5)*0.2 + (brushed - 0.5)*0.15, 0.05, 0.85);
    if (mid == ${MAT.CHROME}) s.rough = clamp(rough + (n3.g - 0.5)*0.08, 0.04, 0.3);
    if (mid == ${MAT.GOLD} && par > 0.5) { tilt = (texture(uNoise, op*2.7).rgb - 0.5)*par/255.0*1.3; }
    if (mid == ${MAT.STEEL} && par > 0.5) { // heat tint
      float t = clamp(n1.r*1.9 - 0.45 + (n2.g - 0.5)*0.6, 0.0, 1.0);
      vec3 tint = t < 0.33 ? mix(vec3(1.0), vec3(1.5, 1.05, 0.45), t*3.0) : t < 0.66 ? mix(vec3(1.5, 1.05, 0.45), vec3(0.85, 0.45, 1.15), (t - 0.33)*3.0) : mix(vec3(0.85, 0.45, 1.15), vec3(0.4, 0.75, 1.5), (t - 0.66)*3.0);
      s.F0 *= mix(vec3(1.0), tint, par/255.0);
    }
    float grime = smoothstep(0.55, 0.8, n1.g*0.5 + n2.a*0.5);
    s.F0 *= 1.0 - grime*0.55*wear; s.rough = mix(s.rough, 0.65, grime*0.5);
    h += (n4.r - 0.5)*0.0003*f4;
  } else if (mid == ${MAT.RUBBER}) {
    s.diff = base*(0.8 + 0.5*n2.r); s.rough = 0.62 + (n3.a - 0.5)*0.3; s.F0 = vec3(0.045);
    h += (n4.r - 0.5)*0.0012*f4;
  } else if (mid == ${MAT.CABLE}) {
    s.diff = base*(0.85 + 0.3*n2.r); s.rough = 0.34 + (n3.a - 0.5)*0.25; s.F0 = vec3(0.045);
    float dirt = smoothstep(0.55, 0.75, n2.g);
    s.diff = mix(s.diff, vec3(0.05, 0.04, 0.03), dirt*0.4);
  } else if (mid == ${MAT.DECK}) {
    vec2 g = uv*3.2; vec2 c = floor(g); vec2 f = fract(g) - 0.5;
    float od = mod(c.x + c.y, 2.0);
    vec2 r = od < 0.5 ? vec2(f.x + f.y, f.x - f.y)*0.707 : vec2(f.x - f.y, f.x + f.y)*0.707;
    float tread = (1.0 - smoothstep(0.8, 1.15, length(r/vec2(0.34, 0.09))))*(1.0 - smoothstep(0.03, 0.12, px));
    h += tread*0.012;
    float oil = smoothstep(0.55, 0.75, n1.r*0.6 + n2.g*0.4);
    s.diff = base*(0.55 + 0.6*n2.a)*(1.0 - tread*0.2); s.F0 = mix(vec3(0.22), vec3(0.42), tread);
    s.rough = clamp(rough + (n3.r - 0.5)*0.25 - oil*0.3, 0.08, 0.9);
    s.diff *= 1.0 - oil*0.5;
  } else if (mid == ${MAT.FROST}) {
    float k = smoothstep(0.3, 0.7, n2.r*0.5 + n3.g*0.5);
    s.diff = mix(vec3(0.46, 0.56, 0.66), vec3(0.88, 0.92, 0.97), k);
    s.rough = 0.55 + n3.a*0.3; s.F0 = vec3(0.03);
    h += (n3.r*0.006 + n4.g*0.0016);
    vec3 spk = hash33(floor(op*160.0));
    if (spk.x > 0.96) { tilt = (spk - 0.5)*1.4*f4; s.rough = 0.15; s.F0 = vec3(0.1); }
  }

  // bump from procedural height
  vec3 N = Ng;
  {
    float hr = h*vScale;
    vec3 sx = dFdx(vP), sy = dFdy(vP);
    vec3 r1 = cross(sy, N), r2 = cross(N, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det)*(dFdx(hr)*r1 + dFdy(hr)*r2);
    vec3 nn = abs(det)*N - grad;
    if (dot(nn, nn) > 1e-30) N = normalize(nn);
    N = normalize(N + tilt);
  }
  // geometric specular anti-aliasing
  vec3 dnx = dFdx(Ng), dny = dFdy(Ng);
  float variance = 0.5*(dot(dnx, dnx) + dot(dny, dny));
  s.rough = sqrt(clamp(s.rough*s.rough + min(variance, 0.18), 0.0, 1.0));

  float NoV = clamp(dot(N, V), 0.0, 1.0);
  vec3 col = vec3(0.0);

  // sunlight, filtered by the canopy of this capsule
  vec3 sunE = uSunE;
  if (uGobo > 0.5) {
    float b = dot(vL, uSunJit), c = dot(vL, vL) - 100.0;
    if (c < 0.0) {
      vec3 q = (vL + uSunJit*(-b + sqrt(b*b - c)))*0.1;
      sunE *= canopyT(q, uMer, uSeedT, uRibW, 0.004);
    }
  }
  if (dot(sunE, vec3(1.0)) > 0.001 && dot(Ng, uSunJit) > -0.1) {
    float sh = sunShadow(vP, Ng);
    if (sh > 0.001) col += shade(s, N, Ng, V, uSunJit, sunE*sh, 0.001);
  }

  // local (area) lights, positions in capsule space
  vec3 NL_ = N;
  for (int i = 0; i < ${NL}; i++) {
    if (i >= uNLights) break;
    vec3 Lv = uLPos[i] - vL;
    float d2 = dot(Lv, Lv);
    float rad = uLRad[i];
    vec3 E = uLCol[i]/(d2 + rad*rad);
    if (max(E.r, max(E.g, E.b)) < 0.004) continue;
    float d = sqrt(d2) + 1e-5;
    vec3 L = Lv/d;
    if (i == 0 && uKeyOn > 0.5) {
      float ins;
      float sh = 1.0;
      vec4 cc = uKeyVP*vec4(vP + Ng*0.002*length(cameraPosition - vP), 1.0);
      if (cc.w > 0.0) {
        vec3 u = cc.xyz/cc.w*0.5 + 0.5;
        if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) {
          float z = -(uKeyV*vec4(vP + Ng*0.003*cc.w, 1.0)).z - cc.w*0.004;
          vec2 r = vec2(cos(uRot), sin(uRot))/vec2(textureSize(uKeyTex, 0))*1.4;
          sh = 0.25*(shadowTap(uKeyTex, u.xy + r, z) + shadowTap(uKeyTex, u.xy - r, z) + shadowTap(uKeyTex, u.xy + vec2(-r.y, r.x), z) + shadowTap(uKeyTex, u.xy + vec2(r.y, -r.x), z));
        }
      }
      E *= sh;
    }
    // representative point on the spherical source for the highlight
    vec3 R = reflect(-V, N);
    vec3 c2r = dot(Lv, R)*R - Lv;
    vec3 cp = Lv + c2r*clamp(rad/(length(c2r) + 1e-5), 0.0, 1.0);
    vec3 Ls = normalize(cp);
    float widen = clamp(rad/(2.0*d), 0.0, 0.6);
    Surf sd = s;
    float NoL = max(dot(N, L), 0.0);
    col += sd.diff*(1.0/PI)*NoL*E;
    sd.diff = vec3(0.0);
    col += shade(sd, N, Ng, V, Ls, E, widen);
  }

  // image based light
  vec3 R = reflect(-V, N);
  float horizon = clamp(1.0 + 1.2*dot(R, Ng), 0.0, 1.0);
  float lod = s.rough*(2.0 - s.rough)*uEnvMax;
  vec3 pref = textureLod(uEnv, R, lod).rgb*uEnvGain;
  vec3 Fe = envBRDF(s.F0, s.rough, NoV);
  float specOcc = horizon*horizon*(0.72 + 0.28*smoothstep(-0.9, 0.3, R.y));
  col += pref*Fe*specOcc;
  if (s.cc > 0.01) {
    vec3 Rc = reflect(-V, Ng);
    float Fc = (0.04 + 0.96*pow(1.0 - clamp(dot(Ng, V), 0.0, 1.0), 5.0))*s.cc;
    col = col*(1.0 - Fc*0.6) + textureLod(uEnv, Rc, s.ccR*uEnvMax).rgb*uEnvGain*Fc*specOcc;
  }
  // diffuse light from the surroundings: one visibility sample per accumulation pass
  if (uSkyOn > 0.5) {
    float NoS = dot(N, uSkyDir);
    if (NoS > 0.0) {
      float ins; float vis = shadowLookup(uSkyTex, uSkyVP, uSkyV, uSkyTexel, vP, Ng, uSkyDir, ins);
      vec3 sky = textureLod(uEnv, uSkyDir, max(uEnvMax - 3.0, 0.0)).rgb*uEnvGain;
      col += s.diff*(1.0 - Fe)*sky*NoS*vis*4.0;
      col += s.diff*mix(uAmbDn, uAmbUp, N.y*0.5 + 0.5)*0.35;
    } else col += s.diff*mix(uAmbDn, uAmbUp, N.y*0.5 + 0.5)*0.35;
    // metals still read as metal in occluded corners
    col += s.F0*mix(uAmbDn, uAmbUp, R.y*0.5 + 0.5)*0.12;
  } else {
    vec3 amb = mix(uAmbDn, uAmbUp, N.y*0.5 + 0.5);
    col += s.diff*(amb + textureLod(uEnv, N, max(uEnvMax - 1.5, 0.0)).rgb*uEnvGain*0.8);
    col += s.F0*mix(uAmbDn, uAmbUp, R.y*0.5 + 0.5)*0.12;
  }
  col += emis;
  outColor = vec4(col, length(cameraPosition - vP));
}
`;

const DEPTH_VERT = `
out float vD;
void main(){ vec4 mv = modelViewMatrix*vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix*mv; }
`;
const DEPTH_FRAG = `
precision highp float;
in float vD; layout(location=0) out vec4 outColor;
void main(){ outColor = vec4(vD, 0.0, 0.0, 1.0); }
`;
const KEYDEPTH_VERT = DEPTH_VERT;

function makeZone(name, opts = {}) {
  const u = {
    uR2L: { value: new THREE.Matrix4() },
    uSunE: { value: V3(...(opts.sunE || [9, 8.2, 7.2])) },
    uGobo: { value: opts.gobo === undefined ? 1 : opts.gobo },
    uMer: { value: opts.mer || 12 }, uSeedT: { value: opts.seedT || 1 }, uRibW: { value: opts.ribW || 0.012 },
    uEnv: { value: null }, uEnvMax: { value: 6 }, uEnvGain: { value: 1 },
    uAmbUp: { value: V3(...(opts.ambUp || [0.25, 0.32, 0.45])) }, uAmbDn: { value: V3(...(opts.ambDn || [0.14, 0.10, 0.08])) },
    uLPos: { value: Array.from({ length: NL }, () => V3()) },
    uLCol: { value: Array.from({ length: NL }, () => V3()) },
    uLRad: { value: new Array(NL).fill(0.1) },
    uNLights: { value: 0 },
    uWear: { value: opts.wear === undefined ? 1 : opts.wear },
    uKeyOn: { value: 0 },
  };
  const uniforms = Object.assign({}, G_UNI, u);
  const material = new THREE.ShaderMaterial({ vertexShader: UBER_VERT, fragmentShader: UBER_FRAG, uniforms, glslVersion: THREE.GLSL3 });
  material.name = 'zone_' + name;
  const lights = [];
  const zone = {
    name, u, uniforms, material, lights,
    light(pos, color, intensity, radius = 0.2, extra) {
      const l = { pos: pos.clone(), color: V3(color[0] * intensity, color[1] * intensity, color[2] * intensity), radius, anim: extra };
      lights.push(l); return l;
    },
    sync(t) {
      let n = 0;
      for (const l of lights) {
        if (n >= NL) break;
        u.uLPos.value[n].copy(l.pos); u.uLCol.value[n].copy(l.color); u.uLRad.value[n] = l.radius;
        if (l.anim) l.anim(t, u.uLPos.value[n], u.uLCol.value[n]);
        n++;
      }
      u.uNLights.value = n;
    },
  };
  return zone;
}

// ---------------------------------------------------------------------------
// tileable 3D noise: r = fbm, g = cellular, b = fine value noise, a = fbm
// ---------------------------------------------------------------------------
function makeNoise3D(renderer) {
  const S = 96;
  const rt = new THREE.WebGL3DRenderTarget(S, S, S, { depthBuffer: false });
  const tex = rt.texture;
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { uZ: { value: 0 } },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      precision highp float; uniform float uZ; layout(location=0) out vec4 o;
      ${GLSL_COMMON}
      float vn(vec3 p, float per){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
        vec3 a = mod(i, per), b = mod(i + 1.0, per);
        float v000 = hash13(a), v100 = hash13(vec3(b.x, a.yz)), v010 = hash13(vec3(a.x, b.y, a.z)), v110 = hash13(vec3(b.xy, a.z));
        float v001 = hash13(vec3(a.xy, b.z)), v101 = hash13(vec3(b.x, a.y, b.z)), v011 = hash13(vec3(a.x, b.yz)), v111 = hash13(b);
        return mix(mix(mix(v000, v100, f.x), mix(v010, v110, f.x), f.y), mix(mix(v001, v101, f.x), mix(v011, v111, f.x), f.y), f.z); }
      float fbm(vec3 p, float per, float off){ float a = 0.5, s = 0.0, n = 0.0; for (int i = 0; i < 4; i++){ s += a*vn(p*per + off, per); n += a; per *= 2.0; a *= 0.55; } return s/n; }
      float worley(vec3 p, float per){ vec3 q = p*per; vec3 i = floor(q), f = fract(q); float d = 1.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){
          vec3 g = vec3(x, y, z); vec3 h = hash33(mod(i + g, per) + 11.0); d = min(d, length(g + h - f)); }
        return clamp(1.0 - d, 0.0, 1.0); }
      void main(){
        vec3 p = vec3(gl_FragCoord.xy/${S}.0, uZ);
        float r = fbm(p, 6.0, 0.0);
        float g = worley(p, 8.0)*0.75 + worley(p, 17.0)*0.25;
        float b = vn(p*48.0, 48.0);
        float a = fbm(p, 5.0, 31.0);
        o = vec4(clamp((r - 0.5)*1.7 + 0.5, 0.0, 1.0), g, b, clamp((a - 0.5)*1.7 + 0.5, 0.0, 1.0));
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const sc = new THREE.Scene(); sc.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  for (let z = 0; z < S; z++) {
    mat.uniforms.uZ.value = (z + 0.5) / S;
    renderer.setRenderTarget(rt, z);
    renderer.render(sc, cam);
  }
  renderer.setRenderTarget(null);
  mat.dispose();
  return rt.texture;
}
