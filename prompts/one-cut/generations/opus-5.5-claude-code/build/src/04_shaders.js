// ============================================================================
// Scene shaders. Every scene material writes a G-buffer through MRT:
//   0: colour (already graded neon -> duel per pixel)
//   1: view normal (xyz*0.5+0.5), linear depth in metres
//   2: r = ronin mask, g = emissive, b = special id, a = material class / 16
// ============================================================================
const NL = 20;
const SU = {                                   // shared uniforms
  uTime: { value: 0 }, uDuel: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) },
  uDrainC: { value: new THREE.Vector2(.5, .45) }, uRefl: { value: 0 },
  uMoonDir: { value: new THREE.Vector3(0, .081, -1).normalize() },
  uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -100, 0, 1)) },
  uLC: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uFlk: { value: new Array(8).fill(1) },
  uRainT: { value: 0 }, uRainSpeed: { value: 1 },
  uNeonBoost: { value: 0 },
};

const GLSL_COMMON = /* glsl */`
precision highp float; precision highp int;
#define NL ${NL}
uniform float uTime, uDuel, uRefl, uRainT, uRainSpeed, uNeonBoost;
uniform vec2 uRes, uDrainC;
uniform vec3 uMoonDir;
uniform vec4 uLP[NL];
uniform vec4 uLC[NL];
uniform float uFlk[8];
uniform vec3 cameraPosition;
const vec3 INK = vec3(0.060, 0.052, 0.058);
const vec3 CREAM = vec3(0.925, 0.886, 0.800);
const vec3 VERM = vec3(0.905, 0.235, 0.105);
const vec3 TEAL = vec3(0.08, 0.92, 0.86);
const vec3 MAGENTA = vec3(1.0, 0.16, 0.62);
const vec3 SODIUM = vec3(1.0, 0.56, 0.16);
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= .5; } return s; }
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
float drain(){
  if (uRefl > .5) return smoothstep(0.15, .85, uDuel);
  vec2 s = gl_FragCoord.xy / uRes;
  vec2 d = (s - uDrainC) * vec2(uRes.x / uRes.y, 1.);
  float r = length(d) + (fbm(s * 7.) - .5) * .35;
  float front = uDuel * 1.75 - .3;
  return smoothstep(front + .06, front - .06, r);
}
vec3 lighting(vec3 p, vec3 n){
  vec3 acc = mix(vec3(.045,.038,.10), vec3(.10,.08,.19), n.y*.5+.5);
  acc += vec3(.30,.22,.30) * max(dot(n, uMoonDir), 0.) * .3;
  for (int i=0;i<NL;i++){
    vec3 d = uLP[i].xyz - p; float d2 = dot(d,d); float r = uLP[i].w;
    float att = r*r / (r*r + d2) * smoothstep(r*6., r*1.2, sqrt(d2));
    float ndl = max(dot(n, d*inversesqrt(d2+1e-4)), 0.);
    acc += uLC[i].rgb * att * (.12 + .88*ndl);
  }
  return acc;
}
vec3 fogN(vec3 col, vec3 wp, float extra){
  float d = length(wp - cameraPosition);
  float f = 1. - exp(-max(d - 8., 0.) * (.0135 + extra));
  vec3 vd = normalize(wp - cameraPosition);
  float ma = acos(clamp(dot(vd, uMoonDir), -1., 1.));
  float m = exp(-max(ma - .058, 0.) / .04) * .75 + exp(-ma / .35) * .25;
  vec3 fc = mix(vec3(.040,.036,.115), vec3(.46,.42,.58), m);
  // low wet haze hugging the street
  fc += vec3(.03, .02, .05) * smoothstep(3., 0., wp.y);
  return mix(col, fc, clamp(f, 0., .88));
}
vec3 fogD(vec3 col, vec3 wp){
  float d = length(wp - cameraPosition);
  float f = 1. - exp(-max(d - 14., 0.) * .03);
  return mix(col, CREAM, clamp(f, 0., .85));
}
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oND;
layout(location = 2) out vec4 oMask;
void outAll(vec3 col, vec3 vn, float depth, float ronin, float emis, float special, float cls){
  oColor = vec4(max(col, 0.), 1.);
  oND = vec4(normalize(vn)*.5+.5, depth);
  oMask = vec4(ronin, emis, special, cls/16.);
}
`;

const VERT_WORLD = /* glsl */`
precision highp float;
in vec3 position; in vec3 normal; in vec2 uv;
in vec3 aCol; in vec4 aInfo;
#ifdef INSTANCED
in mat4 instanceMatrix;
#endif
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform float uTime;
out vec3 vW; out vec3 vN; out vec3 vVN; out float vDepth; out vec2 vUv; out vec3 vCol; out vec4 vInfo;
void main(){
  mat4 M = modelMatrix;
  #ifdef INSTANCED
  M = modelMatrix * instanceMatrix;
  #endif
  vec4 w = M * vec4(position, 1.);
  #ifdef SWAY
  // cables / noren sway with the wind (drawn on twos: uTime is drawing time)
  w.x += aInfo.y * sin(uTime * 1.3 + aInfo.z * 6.28) * .05;
  w.y += aInfo.y * sin(uTime * 0.9 + aInfo.z * 4.0) * .03;
  #endif
  vW = w.xyz;
  vN = normalize(mat3(M) * normal);
  vec4 v = viewMatrix * w;
  vVN = normalize(mat3(viewMatrix) * vN);
  vDepth = -v.z;
  vUv = uv; vCol = aCol; vInfo = aInfo;
  gl_Position = projectionMatrix * v;
}`;

const FRAG_HEAD = GLSL_COMMON + `
in vec3 vW; in vec3 vN; in vec3 vVN; in float vDepth; in vec2 vUv; in vec3 vCol; in vec4 vInfo;
`;

// ------------------------------------------------------------------ walls
const FRAG_WALL = FRAG_HEAD + /* glsl */`
void main(){
  vec2 p = vUv; float seed = vInfo.x, tile = vInfo.y;
  vec3 base = vCol * (.78 + .44 * fbm(p * vec2(.6, .3) + seed * 13.1));
  float streak = fbm(vec2(p.x * 3.3 + seed * 7., p.y * .22));
  base *= 1. - .45 * smoothstep(.5, .85, streak);
  if (tile > .5 && tile < 1.5) {
    vec2 g = abs(fract(p * vec2(3.6, 7.2)) - .5);
    base *= 1. - .3 * smoothstep(.43, .5, max(g.x, g.y));
  } else if (tile > 1.5 && tile < 2.5) {
    vec2 g = abs(fract(p * vec2(.55, 1.1)) - .5);
    base *= 1. - .35 * smoothstep(.47, .5, max(g.x, g.y));
    vec2 h = fract(p * vec2(1.65, 2.2)) - .5; base *= 1. - .5 * smoothstep(.06, .03, length(h * vec2(1., .9)));
  } else if (tile > 2.5) {
    // corrugated metal siding
    base *= .75 + .25 * sin(p.x * 50.);
  }
  // wet bottom
  base *= mix(.55, 1., smoothstep(0., 1.2, vW.y));
  vec3 n = normalize(vN);
  vec3 lit = base * lighting(vW, n);
  vec3 neon = fogN(lit * (1. + uNeonBoost), vW, 0.);
  float L = luma(lit);
  vec3 duel = mix(INK, CREAM, smoothstep(.10, .16, L));
  duel = fogD(duel, vW);
  outAll(mix(neon, duel, drain()), vVN, vDepth, 0., 0., 0., 2.);
}`;

// ------------------------------------------------------------------ windows
const FRAG_WINDOW = FRAG_HEAD + /* glsl */`
void main(){
  vec2 uv = vUv; float lit = vInfo.x, blinds = vInfo.y, sil = vInfo.z, seed = vInfo.w;
  vec3 c; float em = 0., silh = 0.;
  if (lit > .5) {
    vec3 room = vCol * (.55 + .6 * uv.y);
    room *= .8 + .4 * vnoise(uv * 3. + seed * 9.);
    if (blinds > .5) {
      float s = fract(uv.y * 13. + .2 * sin(uv.x * 3. + seed * 5.) * step(.7, hash12(vec2(floor(uv.y * 13.), seed))));
      room *= mix(.35, 1., smoothstep(.08, .3, s));
      room *= step(uv.y, .35 + .6 * hash12(vec2(seed, 2.))) * .5 + .5;
    }
    if (sil > .5) {
      vec2 q = uv - vec2(.3 + .4 * hash12(vec2(seed, 7.)), 0.);
      float head = length((q - vec2(0., .62)) * vec2(1., .8)) - .11;
      float body = length(max(abs(q - vec2(0., .2)) - vec2(.12, .22), 0.)) - .08;
      float d = min(head, body);
      if (sil > 1.5) { // plants / bottles on the sill
        float b = 1.;
        for (int k = 0; k < 4; k++) { float fx = .15 + .2 * float(k); b = min(b, length(max(abs(uv - vec2(fx, .12)) - vec2(.03, .1 + .08 * hash12(vec2(seed, float(k)))), 0.))); }
        d = b - .01;
      }
      silh = smoothstep(.01, -.01, d);
      room *= 1. - .9 * silh;
    }
    float fr = max(smoothstep(.04, .0, uv.x) + smoothstep(.96, 1., uv.x), smoothstep(.04, 0., uv.y) + smoothstep(.96, 1., uv.y));
    // window cross bar
    fr = max(fr, smoothstep(.025, .0, abs(uv.x - .5)));
    room *= 1. - .85 * clamp(fr, 0., 1.);
    c = room * (1.15 + uNeonBoost); em = .55 * (1. - silh);
  } else {
    vec3 n = normalize(vN);
    c = vec3(.015, .018, .04) + lighting(vW, n) * .25 + vec3(.05, .04, .1) * smoothstep(.2, 1., uv.y);
    c += vec3(.25, .2, .35) * smoothstep(.97, 1., fract((uv.x + uv.y) * 2.3 + seed)) * .3;
  }
  vec3 neon = fogN(c, vW, 0.);
  vec3 duel = lit > .5 ? mix(CREAM, INK, silh) : INK;
  duel = fogD(duel, vW);
  outAll(mix(neon, duel, drain()), vVN, vDepth, 0., em, 0., 3.);
}`;

// ------------------------------------------------------------------ signs (atlas textured, emissive)
const FRAG_SIGN = FRAG_HEAD + /* glsl */`
uniform sampler2D uAtlas;
void main(){
  float useTex = vInfo.x, emis = vInfo.y; int fid = int(vInfo.z + .5);
  float fl = uFlk[fid];
  vec3 n = normalize(vN);
  vec3 c; float em = 0.; float L;
  if (useTex > .5) {
    vec3 t = texture(uAtlas, vUv).rgb;
    if (emis < 0.) {          // printed (unlit) paper: posters, tags, noren cloth
      c = t * lighting(vW, n) * 1.5; em = 0.; L = luma(c) * 1.4;
    } else {
      c = t * emis * fl * (1. + uNeonBoost * .8);
      em = clamp(emis * fl * (.35 + luma(t)), 0., 2.);
      L = luma(t);
    }
  } else {
    c = vCol * lighting(vW, n); L = 0.;
  }
  vec3 neon = fogN(c, vW, 0.);
  vec3 duel = useTex > .5 ? mix(INK, VERM, smoothstep(.22, .5, L * fl)) : mix(INK, CREAM, smoothstep(.10, .16, luma(c)));
  duel = fogD(duel, vW);
  outAll(mix(neon, duel, drain()), vVN, vDepth, 0., em, 0., 4.);
}`;

// ------------------------------------------------------------------ generic solids (AC units, pipes, cables, poles, frames)
const FRAG_SOLID = FRAG_HEAD + /* glsl */`
void main(){
  vec3 n = normalize(vN);
  float emis = vInfo.x, isCable = vInfo.w;
  vec3 c = vCol * lighting(vW, n);
  c += vCol * emis;
  // a little specular glint from the lights on wet metal
  vec3 vd = normalize(cameraPosition - vW);
  float sp = 0.;
  for (int i = 0; i < NL; i++) { vec3 l = normalize(uLP[i].xyz - vW); sp += pow(max(dot(reflect(-l, n), vd), 0.), 24.) * luma(uLC[i].rgb) * .12; }
  c += sp * (1. - isCable);
  vec3 neon = fogN(c, vW, 0.);
  if (isCable > .5) neon = mix(neon, vec3(.02, .015, .04), .6);
  vec3 duel = isCable > .5 ? INK : mix(INK, CREAM, smoothstep(.12, .18, luma(c)));
  if (emis > .5) duel = VERM;
  duel = fogD(duel, vW);
  outAll(mix(neon, duel, drain()), vVN, vDepth, 0., emis * .8, 0., isCable > .5 ? 6. : 7.);
}`;

// ------------------------------------------------------------------ ground: wet asphalt, puddles, planar reflection + ripples
const FRAG_GROUND = FRAG_HEAD + /* glsl */`
uniform sampler2D uReflTex;
uniform mat4 uReflMat;
vec3 ripple(vec2 p, float t){
  vec2 cell = floor(p / .42);
  vec3 acc = vec3(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(i, j);
    float r0 = hash12(c);
    vec2 ctr = (c + vec2(hash12(c + 1.3), hash12(c + 7.1))) * .42;
    float per = .55 + r0 * .5;
    float age = fract(t / per + r0) * per;
    vec2 d = p - ctr; float r = length(d);
    float x = (r - age * .38) * 55.;
    float env = exp(-age * 5.) * smoothstep(0., .04, age) * smoothstep(.3, .1, r);
    float g = exp(-x * x * .06);
    acc.xy += (d / max(r, 1e-4)) * cos(x) * g * env;
    acc.z += sin(x) * g * env;
  }
  return acc;
}
void main(){
  vec2 p = vW.xz;
  float pud = fbm(p * vec2(.22, .16) + 3.1) + .35 * fbm(p * 1.1) - .12 * smoothstep(2.4, 3., abs(p.x));
  pud = smoothstep(.52, .6, pud);
  float wet = .55 + .45 * pud;
  vec3 rp = ripple(p, uRainT) * (.35 + .65 * pud);
  vec3 asph = vec3(.07, .068, .075) * (.75 + .5 * vnoise(p * 9.) + .2 * vnoise(p * 41.));
  // crack lines / patches
  asph *= 1. - .35 * smoothstep(.03, .0, abs(vnoise(p * 1.3) - .5)) * (1. - pud);
  // central drain line
  float drainLine = smoothstep(.22, .2, abs(p.x)) * step(.5, fract(p.y * 2.5)) * .0;
  vec3 n = normalize(vec3(rp.x * .25, 1., rp.y * .25));
  vec3 lit = asph * lighting(vW, n) * 1.2;
  vec4 rc = uReflMat * vec4(vW, 1.);
  vec2 ruv = rc.xy / rc.w;
  vec2 dist = rp.xy * .018 + (vec2(vnoise(p * 3.), vnoise(p * 3. + 5.)) - .5) * .02 * (1. - pud);
  // vertical streak smear for wet asphalt (sampled, not blurred)
  vec3 refl = texture(uReflTex, ruv + dist).rgb;
  vec3 refl2 = texture(uReflTex, ruv + dist + vec2(0., .012)).rgb;
  refl = mix(refl, max(refl, refl2), .5);
  vec3 vd = normalize(cameraPosition - vW);
  float fres = .35 + .65 * pow(1. - max(vd.y, 0.), 3.);
  vec3 c = mix(lit, lit * .25 + refl * fres * .95, pud);
  c += (1. - pud) * refl * fres * .28;
  c += rp.z * .015;
  vec3 neon = fogN(c, vW, 0.);
  // duel: the reflection itself is already graded in the reflection pass
  vec3 duelBase = mix(INK, CREAM, smoothstep(.07, .12, luma(lit)));
  vec3 duel = mix(duelBase, refl, pud * .95);
  duel = mix(duel, mix(INK, CREAM, step(.3, luma(refl))), (1. - pud) * .3);
  duel = fogD(duel, vW);
  vec3 col = mix(neon, duel, drain());
  outAll(col, vVN, vDepth, 0., 0., pud, 5.);
}`;

// ------------------------------------------------------------------ sky dome
const FRAG_SKY = FRAG_HEAD + /* glsl */`
void main(){
  vec3 dir = normalize(vW - cameraPosition);
  float el = dir.y;
  vec3 c = mix(vec3(.12, .075, .23), vec3(.018, .018, .06), smoothstep(-.02, .30, el));
  float ma = acos(clamp(dot(dir, uMoonDir), -1., 1.));
  float m = exp(-ma / .3);
  float ring = exp(-max(ma - .058, 0.) / .028);
  c += vec3(.46, .40, .62) * ring * .45 + vec3(.25, .13, .36) * m * .3;
  float az = atan(dir.x, -dir.z);
  float cl = fbm(vec2(az * 9., el * 55.) + vec2(uTime * .05, 0.));
  float band = smoothstep(.55, .75, cl) * smoothstep(.0, .05, el) * smoothstep(.35, .1, el);
  c = mix(c, c * .55 + vec3(.06, .03, .08), band * .7);
  float st = step(.9985, hash12(floor(dir.xy * 900.))) * smoothstep(.12, .3, el);
  c += st * .4;
  vec3 duel = mix(CREAM, CREAM * vec3(.86, .84, .82), band * .8);
  duel = mix(duel, CREAM * vec3(1.02, .96, .9), ring * .5);
  outAll(mix(c, duel, drain()), vec3(0., 0., 1.), 1400., 0., 0., 0., 0.);
}`;

// ------------------------------------------------------------------ moon disk
const FRAG_MOON = FRAG_HEAD + /* glsl */`
void main(){
  vec2 q = vUv * 2. - 1.;
  float r = length(q);
  if (r > 1.) discard;
  float mar = fbm(q * 3.1 + 4.) * .55 + fbm(q * 9.) * .45;
  float maria = smoothstep(.54, .7, mar) * .75;
  float crater = smoothstep(.05, .0, abs(fbm(q * 14.) - .55)) * .3;
  vec3 c = mix(vec3(.93, .89, .78), vec3(.70, .64, .62), maria * .85);
  c *= 1. - crater * .25;
  c *= mix(1., .78, pow(r, 3.));
  // haze bands crossing the moon
  vec3 dir = normalize(vW - cameraPosition);
  float az = atan(dir.x, -dir.z), el = dir.y;
  float cl = fbm(vec2(az * 9., el * 55.) + vec2(uTime * .05, 0.));
  float band = smoothstep(.55, .75, cl);
  c = mix(c, c * .62 + vec3(.12, .05, .12), band * .65);
  c *= .92 + uNeonBoost * .4;
  c = mix(c, vec3(.60, .52, .66), smoothstep(.86, 1., r) * .5);   // limb darkening into the haze
  vec3 duel = mix(VERM, VERM * .78, maria * .7);
  duel = mix(duel, duel * .8, band * .5);
  outAll(mix(c, duel, drain()), vec3(0., 0., 1.), 1400., 0., .1, 0., 0.);
}`;

// ------------------------------------------------------------------ distant skyline layers
const FRAG_SKYLINE = FRAG_HEAD + /* glsl */`
void main(){
  float layer = vInfo.x;
  float x = vW.x / (8. + layer * 6.);
  float id = floor(x);
  float h = (.25 + .75 * pow(hash12(vec2(id, layer)), 2.)) * (vInfo.y);
  if (hash12(vec2(id, layer + 9.)) > .93) h *= 1.8;
  float y = vUv.y * vInfo.z;
  if (y > h) discard;
  vec2 wg = vec2(fract(x * 3.) , fract(y / (2.6 + layer)));
  float win = step(.35, wg.x) * step(wg.x, .75) * step(.3, wg.y) * step(wg.y, .7);
  float on = step(.72, hash12(vec2(floor(x * 3.), floor(y / (2.6 + layer))) + layer * 3.1));
  vec3 c = vec3(.07, .05, .13) + vec3(1., .7, .4) * win * on * .6;
  vec3 neon = fogN(c, vW, .004);
  vec3 duel = mix(CREAM * .72, CREAM * .9, layer / 3.);
  outAll(mix(neon, duel, drain()), vVN, vDepth, 0., win * on * .3, 0., 8.);
}`;

// ------------------------------------------------------------------ the ronin: living sumi ink, coloured rim, white blade
const VERT_RONIN = /* glsl */`
precision highp float;
in vec3 position; in vec3 normal; in vec2 uv; in float aPart;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vW; out vec3 vVN; out float vDepth; out vec2 vUv; out float vPart;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  vec4 v = viewMatrix * w;
  vVN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * normal);
  vDepth = -v.z; vUv = uv; vPart = aPart;
  gl_Position = projectionMatrix * v;
}`;
const FRAG_RONIN = GLSL_COMMON + /* glsl */`
in vec3 vW; in vec3 vVN; in float vDepth; in vec2 vUv; in float vPart;
uniform float uWire, uTatter, uSeed;
void main(){
  int part = int(vPart + .5);
  vec3 n = normalize(vVN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = vec3(0., 0., 1.);
  float fres = 1. - abs(dot(n, v));
  // ragged hem and sleeve ends: torn cloth
  if (part == 1 || part == 6) {
    float u = vUv.x, h = vUv.y;
    float tear = .10 + .16 * vnoise(vec2(u * 26., uSeed)) + .12 * step(.82, vnoise(vec2(u * 9., 3.))) ;
    if (h > 1. - tear * uTatter) discard;
    if (hash12(floor(vec2(u * 60., h * 30.))) > .985 && h > .6) discard;
    if (part == 1 && min(u, 1. - u) < smoothstep(.4, 1., h) * .055) discard;   // front opening of the coat
  }
  if (part == 2) { // scarf frays at the end
    float tear = .06 + .1 * vnoise(vec2(vUv.y * 20., 1.));
    if (vUv.x > 1. - tear) discard;
  }
  float rimT = smoothstep(.55, .78, fres) * smoothstep(.0, .55, dot(n, normalize(vec3(-1., .25, 0.))));
  float rimM = smoothstep(.55, .78, fres) * smoothstep(.0, .55, dot(n, normalize(vec3(1., .25, 0.))));
  float rimTop = smoothstep(.6, .8, fres) * smoothstep(.2, .7, n.y) * .5;
  vec3 neonRim = TEAL * rimT + MAGENTA * rimM + vec3(.9, .7, .8) * rimTop;
  vec3 duelRim = CREAM * rimT + VERM * rimM + CREAM * rimTop;
  vec3 ink = vec3(.012, .010, .016);
  float d = drain();
  vec3 c = ink + mix(neonRim, duelRim, d) * .95;
  float em = 0., special = 0., rmask = 1.;
  if (part == 9) {         // living ink tendrils and rising droplets: no rim, pure sumi
    c = ink + mix(neonRim, duelRim, d) * .25;
    rmask = .7;
  } else if (part == 2) {         // vermilion scarf
    float lam = .45 + .55 * max(dot(n, normalize(vec3(-.3, .6, .7))), 0.);
    c = VERM * lam * .9 + mix(neonRim, duelRim, d) * .5;
    c = mix(c, VERM * (.55 + .45 * step(.5, lam)), d);
    special = .5;
  } else if (part == 3) {  // blade: clean white line with a vermilion edge
    float e = vUv.x;
    c = mix(vec3(1.25, 1.22, 1.18), vec3(1.6, .45, .2), smoothstep(.55, .95, e));
    em = 1.6; special = 1.;
  } else if (part == 4) {  // the eye
    c = vec3(2.4, .55, .22); em = 2.5; special = .75;
  } else if (part == 5) {  // saya: black lacquer with one glint
    float g = pow(max(dot(reflect(-normalize(vec3(.3, .9, .4)), n), v), 0.), 40.);
    c += vec3(.6, .5, .7) * g * .6;
  } else if (part == 7) {  // hilt wrap: diamond pattern
    vec2 q = vUv * vec2(6., 18.);
    float dm = abs(fract(q.x + q.y) - .5) + abs(fract(q.x - q.y) - .5);
    c += vec3(.12, .1, .1) * smoothstep(.35, .3, dm);
  } else if (part == 8) {  // sageo cord
    c = mix(VERM * .7, VERM, d);
  }
  if (uWire > .5) { c = vec3(.3, 1.35, 1.2); em = .3; }
  outAll(c, n, vDepth, rmask, em, special, 7.);
}`;

// ------------------------------------------------------------------ rain (separate pass, own target)
const VERT_RAIN = /* glsl */`
precision highp float;
in vec3 position; in vec4 aDrop; in vec4 aDrop2;
uniform mat4 viewMatrix, projectionMatrix;
uniform float uRainT, uRainSpeed, uPxScale;
uniform vec2 uRes;
uniform vec3 uCamPos;
out vec2 vQ; out float vDepth; out float vA;
void main(){
  float speed = 9.5 + aDrop.w * 3.;
  float Hh = 16.;
  vec3 wind = vec3(.9, 0., .25);
  float y = mod(aDrop.y - speed * uRainT, Hh);
  vec3 head = vec3(aDrop.x + wind.x * (y / speed), y, aDrop.z + wind.z * (y / speed));
  vec3 vel = normalize(vec3(-wind.x, -speed, -wind.z) * -1.);   // direction of fall reversed = tail direction
  float len = (.05 + .42 * uRainSpeed) * (.7 + .6 * aDrop2.x);
  vec3 tail = head + vel * len * mix(.0, 1., uRainSpeed);
  vec4 ch = projectionMatrix * viewMatrix * vec4(head, 1.);
  vec4 ct = projectionMatrix * viewMatrix * vec4(tail, 1.);
  vec2 sh = ch.xy / ch.w * .5 * uRes, st = ct.xy / ct.w * .5 * uRes;
  vec2 dir = st - sh; float L = length(dir);
  vec2 dn = L > 1e-3 ? dir / L : vec2(0., 1.);
  vec2 nrm = vec2(-dn.y, dn.x);
  float depth = ch.w;
  float wpx = clamp(19. / depth, 1.0, 3.2) * uPxScale * (.75 + .5 * aDrop2.y);
  // frozen drops become dots: fatter, with a minimum length of a short dash
  wpx *= 1. + 1.1 * (1. - uRainSpeed);
  L = max(L, wpx * (1.3 + .9 * (1. - uRainSpeed)));
  vec2 base = sh - dn * wpx * .5;
  vec2 pos = base + dn * (L + wpx) * position.y + nrm * wpx * (position.x - .5) * 2.;
  vQ = vec2(position.x * 2. - 1., position.y);
  vDepth = depth;
  vA = (.35 + .65 * aDrop2.z) * smoothstep(.3, 1.5, depth);
  gl_Position = vec4(pos / (.5 * uRes) * ch.w, ch.z, ch.w);
  if (ch.w < .25 || ct.w < .25) gl_Position = vec4(2., 2., 2., 1.);
}`;
const FRAG_RAIN = /* glsl */`
precision highp float;
in vec2 vQ; in float vDepth; in float vA;
uniform sampler2D uND; uniform vec2 uRes; uniform float uRainSpeed;
layout(location = 0) out vec4 oColor;
void main(){
  float sceneD = texelFetch(uND, ivec2(gl_FragCoord.xy), 0).w;
  if (sceneD < vDepth - .05) discard;
  float across = 1. - abs(vQ.x);
  float a = smoothstep(0., .6, across);
  float along = mix(smoothstep(0., .5, vQ.y), 1., 1. - uRainSpeed);   // streak tail fades, dots are solid
  a *= along * vA;
  oColor = vec4(a, vDepth / 60., 0., a);
}`;

// splash crowns on the ground
const VERT_SPLASH = /* glsl */`
precision highp float;
in vec3 position; in vec4 aSp;
uniform mat4 viewMatrix, projectionMatrix;
uniform float uRainT, uPxScale; uniform vec2 uRes;
out vec2 vQ; out float vAge; out float vDepth; out float vSeed;
void main(){
  float per = .45 + aSp.w * .4;
  float age = fract(uRainT / per + aSp.z);
  vec3 c = vec3(aSp.x, .0, aSp.y);
  vec4 cc = projectionMatrix * viewMatrix * vec4(c, 1.);
  float sz = clamp(110. / cc.w, 3., 26.) * uPxScale;
  vec2 off = (position.xy - vec2(.5, 0.)) * vec2(2., 1.4) * sz;
  vec2 p = cc.xy / cc.w * .5 * uRes + off;
  vQ = (position.xy - vec2(.5, 0.)) * vec2(2., 1.);
  vAge = age; vDepth = cc.w; vSeed = aSp.z;
  gl_Position = vec4(p / (.5 * uRes) * cc.w, cc.z, cc.w);
  if (cc.w < .5) gl_Position = vec4(2., 2., 2., 1.);
}`;
const FRAG_SPLASH = /* glsl */`
precision highp float;
in vec2 vQ; in float vAge; in float vDepth; in float vSeed;
uniform sampler2D uND;
layout(location = 0) out vec4 oColor;
void main(){
  float sceneD = texelFetch(uND, ivec2(gl_FragCoord.xy), 0).w;
  if (sceneD < vDepth - .3) discard;
  if (vAge > .28) discard;
  float t = vAge / .28;
  // crown: a few droplets thrown up and out + a squashed ring
  float a = 0.;
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    float ang = (fk / 4. - .5) * 2.2 + (fract(vSeed * 13.7 + fk * .37) - .5) * .4;
    vec2 dir = vec2(sin(ang), cos(ang));
    vec2 pos = dir * t * .8 - vec2(0., t * t * .9);
    pos.y = max(pos.y, 0.);
    vec2 d = vQ - pos;
    float along = dot(d, dir), acr = dot(d, vec2(-dir.y, dir.x));
    a = max(a, smoothstep(.07, .0, abs(acr)) * smoothstep(.16, .0, abs(along)) );
  }
  float ring = smoothstep(.05, .0, abs(length(vQ * vec2(1., 4.)) - t * .9)) * step(vQ.y, .12);
  a = max(a, ring) * (1. - t);
  oColor = vec4(a * .9, vDepth / 60., 0., a);
}`;

function worldMat(frag, opts = {}) {
  const m = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT_WORLD, fragmentShader: frag,
    uniforms: { ...SU, ...(opts.uniforms || {}) }, side: opts.side || THREE.FrontSide,
  });
  m.defines = {}; if (opts.instanced) m.defines.INSTANCED = 1; if (opts.sway) m.defines.SWAY = 1;
  return m;
}
