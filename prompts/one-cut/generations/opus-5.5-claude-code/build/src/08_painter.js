// ============================================================================
// THE PAINTER. The 3D render is only the underpainting:
//   1  structure tensor of the colour buffer (half res) + gaussian smoothing
//   2  anisotropic Kuwahara (8 sectors, polynomial weights) -> brush strokes
//   3  emissive glow chain (used only to drive halftone dots, never shown as blur)
//   4  print composite: cut slab, CMY misregistration by circle of confusion,
//      hatching, Ben-Day halftone, glow dots, boiling ink lines from depth and
//      normal edges, rain, media flickers, smash negative, seam, eye, overlay,
//      paper fibre and film grain.
// ============================================================================
const FS_VERT = /* glsl */`precision highp float; in vec3 position; out vec2 vUv;
void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const POST_COMMON = /* glsl */`precision highp float; precision highp int;
in vec2 vUv; layout(location = 0) out vec4 oColor;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= .5; } return s; }
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
const vec3 INK = vec3(0.060, 0.052, 0.058);
const vec3 CREAM = vec3(0.925, 0.886, 0.800);
const vec3 VERM = vec3(0.905, 0.235, 0.105);
`;

const FRAG_TENSOR = POST_COMMON + /* glsl */`
uniform sampler2D tColor; uniform vec2 uTex;
vec3 s(vec2 o){ return min(texture(tColor, vUv + o * uTex).rgb, vec3(1.5)); }
void main(){
  vec3 u = (-s(vec2(-1,-1)) - 2.*s(vec2(-1,0)) - s(vec2(-1,1)) + s(vec2(1,-1)) + 2.*s(vec2(1,0)) + s(vec2(1,1))) * .25;
  vec3 v = (-s(vec2(-1,-1)) - 2.*s(vec2(0,-1)) - s(vec2(1,-1)) + s(vec2(-1,1)) + 2.*s(vec2(0,1)) + s(vec2(1,1))) * .25;
  oColor = vec4(dot(u,u), dot(v,v), dot(u,v), 1.);
}`;
const FRAG_BLUR = POST_COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uDir; uniform float uSigma;
void main(){
  vec4 acc = vec4(0.); float ws = 0.;
  for (int i = -7; i <= 7; i++) { float w = exp(-float(i*i) / (2. * uSigma * uSigma)); acc += texture(tSrc, vUv + uDir * float(i)) * w; ws += w; }
  oColor = acc / ws;
}`;
const FRAG_KUWAHARA = POST_COMMON + /* glsl */`
uniform sampler2D tColor, tTensor, tMask; uniform vec2 uRes; uniform float uRadius;
void main(){
  vec2 tex = 1. / uRes;
  vec4 m = texture(tMask, vUv);
  vec3 orig = texture(tColor, vUv).rgb;
  if (m.r > .5) { oColor = vec4(orig, 1.); return; }        // the ronin stays crisp ink
  vec3 g = texture(tTensor, vUv).xyz;
  float l1 = .5 * (g.y + g.x + sqrt(g.y*g.y - 2.*g.x*g.y + g.x*g.x + 4.*g.z*g.z));
  float l2 = .5 * (g.y + g.x - sqrt(g.y*g.y - 2.*g.x*g.y + g.x*g.x + 4.*g.z*g.z));
  vec2 vv = vec2(l1 - g.x, -g.z);
  vec2 t = length(vv) > 0. ? normalize(vv) : vec2(0., 1.);
  float phi = -atan(t.y, t.x);
  float A = (l1 + l2 > 0.) ? (l1 - l2) / (l1 + l2) : 0.;
  float radius = uRadius;
  float alpha = 1.;
  float a = radius * clamp((alpha + A) / alpha, .1, 2.);
  float b = radius * clamp(alpha / (alpha + A), .1, 2.);
  float cp = cos(phi), sp = sin(phi);
  mat2 R = mat2(cp, -sp, sp, cp);
  mat2 S = mat2(.5 / a, 0., 0., .5 / b);
  mat2 SR = S * R;
  int mx = int(sqrt(a*a*cp*cp + b*b*sp*sp));
  int my = int(sqrt(a*a*sp*sp + b*b*cp*cp));
  float zeta = 2. / radius, zc = .58;
  float eta = (zeta + cos(zc)) / (sin(zc) * sin(zc));
  vec4 M[8]; vec3 Sq[8];
  for (int k = 0; k < 8; k++) { M[k] = vec4(0.); Sq[k] = vec3(0.); }
  for (int j = -16; j <= 16; j++) {
    if (j < -my || j > my) continue;
    for (int i = -16; i <= 16; i++) {
      if (i < -mx || i > mx) continue;
      vec2 v = SR * vec2(float(i), float(j));
      if (dot(v, v) > .25) continue;
      vec3 c = min(texture(tColor, vUv + vec2(float(i), float(j)) * tex).rgb, vec3(2.));
      float w[8], sum = 0., z, vxx, vyy;
      vxx = zeta - eta * v.x * v.x; vyy = zeta - eta * v.y * v.y;
      z = max(0., v.y + vxx); w[0] = z*z; sum += w[0];
      z = max(0., -v.x + vyy); w[2] = z*z; sum += w[2];
      z = max(0., -v.y + vxx); w[4] = z*z; sum += w[4];
      z = max(0., v.x + vyy); w[6] = z*z; sum += w[6];
      vec2 v2 = .70710678 * vec2(v.x - v.y, v.x + v.y);
      vxx = zeta - eta * v2.x * v2.x; vyy = zeta - eta * v2.y * v2.y;
      z = max(0., v2.y + vxx); w[1] = z*z; sum += w[1];
      z = max(0., -v2.x + vyy); w[3] = z*z; sum += w[3];
      z = max(0., -v2.y + vxx); w[5] = z*z; sum += w[5];
      z = max(0., v2.x + vyy); w[7] = z*z; sum += w[7];
      float gw = exp(-3.125 * dot(v, v)) / (sum + 1e-6);
      for (int k = 0; k < 8; k++) { float wk = w[k] * gw; M[k] += vec4(c * wk, wk); Sq[k] += c * c * wk; }
    }
  }
  vec4 o = vec4(0.);
  for (int k = 0; k < 8; k++) {
    if (M[k].w <= 0.) continue;
    vec3 mu = M[k].rgb / M[k].w;
    vec3 s2 = abs(Sq[k] / M[k].w - mu * mu);
    float sg = s2.r + s2.g + s2.b;
    float w = 1. / (1. + pow(1000. * 8. * sg, .5 * 8.));
    o += vec4(mu * w, w);
  }
  vec3 res = o.w > 0. ? o.rgb / o.w : orig;
  // keep thin bright details (neon tubes, the blade glint) that a pure Kuwahara would erase
  res = max(res, orig * m.g * .6);
  oColor = vec4(res, 1.);
}`;
const FRAG_GLOWX = POST_COMMON + /* glsl */`
uniform sampler2D tColor, tMask; uniform vec2 uTex;
void main(){
  vec3 acc = vec3(0.);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    vec2 o = (vec2(float(i), float(j)) - 1.5) * uTex;
    acc += texture(tColor, vUv + o).rgb * texture(tMask, vUv + o).g;
  }
  oColor = vec4(acc / 16., 1.);
}`;
const FRAG_DOWN = POST_COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTex;
void main(){ oColor = .25 * (texture(tSrc, vUv + uTex * vec2(-.5,-.5)) + texture(tSrc, vUv + uTex * vec2(.5,-.5)) + texture(tSrc, vUv + uTex * vec2(-.5,.5)) + texture(tSrc, vUv + uTex * vec2(.5,.5))); }`;

const FRAG_COMPOSITE = POST_COMMON + /* glsl */`
uniform sampler2D tPaint, tND, tMask, tRain, tGlow1, tGlow2, tOver, tPaper;
uniform vec2 uRes; uniform float uPx;
uniform float uDn, uFrame, uTension, uDuel, uHT, uTime;
uniform vec2 uDrainC;
uniform float uFocus, uCoc;
uniform vec2 uCutP, uCutD; uniform float uCutOn;
uniform vec2 uPivot, uSlabT; uniform float uSlabRot, uSlabScale;
uniform float uSeam, uSmash, uMedia, uHit, uNeonPop, uOverOn;
uniform vec2 uEye; uniform float uEyeOn, uEyeSize;
uniform vec2 uSmearDir;

float drainAt(vec2 s){
  vec2 d = (s - uDrainC) * vec2(uRes.x / uRes.y, 1.);
  float r = length(d) + (fbm(s * 7.) - .5) * .35;
  float front = uDuel * 1.75 - .3;
  return smoothstep(front + .06, front - .06, r);
}
float htDot(vec2 px, float ang, float pitch, float tone){
  float c = cos(ang), s = sin(ang);
  vec2 q = mat2(c, -s, s, c) * px / pitch;
  vec2 f = fract(q) - .5;
  float d = length(f);
  float r = sqrt(clamp(tone, 0., 1.) / 3.14159);
  float aa = max(fwidth(d), .02);
  return 1. - smoothstep(r - aa, r + aa, d);
}
// threshold map for 1-bit print (round dots growing with darkness)
float htThresh(vec2 px, float ang, float pitch){
  float c = cos(ang), s = sin(ang);
  vec2 q = mat2(c, -s, s, c) * px / pitch;
  vec2 f = fract(q) - .5;
  return clamp(1. - length(f) * 1.41421, 0., 1.);
}
float hatch(vec2 px, float ang, float sp, float w, float seed){
  vec2 dir = vec2(cos(ang), sin(ang));
  float across = dot(px, vec2(-dir.y, dir.x)) / sp;
  float along = dot(px, dir);
  float li = floor(across);
  across += (vnoise(vec2(along / (46. * uPx), li * 1.7 + seed)) - .5) * .5;
  float f = abs(fract(across) - .5) * sp;
  float brk = step(.22, vnoise(vec2(along / (26. * uPx), li * 3.1 + seed)));
  return (1. - smoothstep(w * .5, w * .5 + uPx * .9, f)) * brk;
}
vec4 ND(vec2 p){ return texture(tND, p / uRes); }
vec4 MK(vec2 p){ return texture(tMask, p / uRes); }

// ink lines from depth + normal + material edges, boiling per drawing
float lines(vec2 p, out float ronin, out float depthEdge, out float rEdge){
  vec2 bn = vec2(vnoise(p / (44. * uPx) + uDn * 7.31), vnoise(p / (44. * uPx) + uDn * 3.17 + 11.)) - .5;
  vec2 bp = p + bn * 3.2 * uPx;
  vec4 c = ND(bp);
  vec4 m0 = MK(bp);
  float d0 = c.w;
  float thick = (.75 + 1.25 * vnoise(bp / (34. * uPx) + uDn * 1.7 + 3.)) * clamp(16. / d0, .75, 1.9);
  float r = thick * uPx;
  float de = 0., ne = 0., ce = 0., re = 0.;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .78539816;
    vec2 o = vec2(cos(a), sin(a)) * r * (i % 2 == 0 ? 1. : .8);
    vec4 cn = ND(bp + o), mn = MK(bp + o);
    de = max(de, abs(cn.w - d0) / min(cn.w, d0));
    ne = max(ne, 1. - dot(c.xyz * 2. - 1., cn.xyz * 2. - 1.));
    ce = max(ce, step(.02, abs(mn.a - m0.a)));
    re = max(re, abs(step(.85, mn.r) - step(.85, m0.r)));
  }
  ronin = max(re, step(.85, m0.r));
  rEdge = re;
  depthEdge = smoothstep(.03, .08, de);
  float e = max(depthEdge, smoothstep(.28, .55, ne) * .85);
  e = max(e, ce * .9);
  e *= mix(1., .2, smoothstep(45., 220., d0));
  e = max(e, re);
  return clamp(e, 0., 1.);
}
float roninNear(vec2 p, float rad){
  float m = MK(p).r;
  for (int i = 0; i < 8; i++) { float a = float(i) * .78539816; m = max(m, MK(p + vec2(cos(a), sin(a)) * rad).r); }
  return m;
}
vec3 paperTex(vec2 frag){ return texture(tPaper, frag / (1024. * uPx)).rgb; }
vec3 finishPaper(vec3 col, vec2 frag){
  float pap = paperTex(frag).r;
  float pap2 = texture(tPaper, frag / (1900. * uPx) + .37).r;
  col *= mix(1., .86 + .28 * pap, .55);
  col += (pap2 - .5) * .035;
  float lum = luma(col);
  col += (pap - .5) * .05 * (1. - lum);               // fibre sheen shows even in the blacks
  float g = hash12(frag * .73 + vec2(uFrame * 17.13, uFrame * 3.71)) - .5;
  float g2 = hash12(floor(frag / (2. * uPx)) + uFrame * 5.1) - .5;
  col += (g * .05 + g2 * .035) * (.6 + .4 * (1. - lum));
  vec2 q = frag / uRes - .5;
  col *= 1. - .28 * pow(length(q * vec2(1., .9)) * 1.25, 2.4);
  return col;
}
vec3 tone(vec3 c){ return c / (1. + .22 * max(c - .8, 0.)); }

void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uRes;
  vec4 ov = uOverOn > .5 ? texture(tOver, uv) : vec4(0.);

  // --------------------------------------------------- smash drawings 2 and 3 are pure brushwork
  if (uSmash > 1.5) {
    vec3 col = uSmash > 2.5 ? CREAM : vec3(.035, .03, .034);
    col = mix(col, ov.rgb, ov.a);
    oColor = vec4(finishPaper(col, frag), 1.);
    return;
  }

  // --------------------------------------------------- the world cut: the slab above the line
  vec2 Nn = vec2(-uCutD.y, uCutD.x);
  float side = dot(frag - uCutP, Nn);
  float rprot = roninNear(frag, 4. * uPx);
  vec2 src = frag; bool isVoid = false;
  if (uCutOn > .5 && side > 0. && rprot < .5) {
    vec2 q = frag - uSlabT - uPivot;
    float c = cos(-uSlabRot), s = sin(-uSlabRot);
    q = mat2(c, s, -s, c) * q / uSlabScale + uPivot;
    src = q;
    if (src.x < 0. || src.y < 0. || src.x > uRes.x || src.y > uRes.y) isVoid = true;
    if (dot(src - uCutP, Nn) < -.5) isVoid = true;
    if (!isVoid && MK(src).r > .5) src = frag;      // what was behind him is not known: keep it in place
  }
  vec2 suv = src / uRes;
  vec3 col;
  float dl = drainAt(suv);
  vec4 m0 = MK(src);
  vec4 nd = ND(src);
  float isR = m0.r;

  if (isVoid) {
    // the ink void behind the world
    float w = fbm(frag / (300. * uPx) + vec2(uTime * .15, 0.));
    col = vec3(.03, .026, .03) + vec3(.04, .02, .025) * smoothstep(.45, .8, w);
    float near = exp(-abs(side) / (60. * uPx));
    col += VERM * near * .25 * htDot(frag, .26, 7. * uPx, near);
  } else if (uSmash > .5) {
    // --------------------------------------------------- smash 1: paper-cream negative
    float rr, de, rE;
    float e = lines(src, rr, de, rE);
    col = CREAM * 1.02;
    col = mix(col, vec3(.55, .53, .5), e * (1. - rr) * .55);
    // ronin as a black ink smear, dragged across the motion
    float sm = isR;
    for (int k = 1; k < 28; k++) {
      float fk = float(k);
      vec2 o = uSmearDir * fk * 9. * uPx;
      float streak = step(.42 + fk * .012, vnoise(vec2(dot(frag, vec2(-uSmearDir.y, uSmearDir.x)) / (3.2 * uPx), fk * .13)));
      sm = max(sm, MK(src - o).r * streak * (1. - fk / 30.));
    }
    col = mix(col, vec3(.02, .018, .02), clamp(sm, 0., 1.));
    // vermilion eye still burning
  } else {
    // --------------------------------------------------- misregistered plates (out-of-focus areas)
    float coc = clamp(abs(1. / max(nd.w, .1) - 1. / uFocus) * uCoc, 0., 1.);
    coc = isR > .5 ? 0. : coc;
    float ofs = coc * 4.6 * uPx;
    vec2 oC = vec2(-.82, .57) * ofs, oM = vec2(.95, .3) * ofs, oY = vec2(-.2, -.98) * ofs;
    vec3 base;
    base.r = texture(tPaint, (src + oC) / uRes).r;
    base.g = texture(tPaint, (src + oM) / uRes).g;
    base.b = texture(tPaint, (src + oY) / uRes).b;
    base = tone(base);
    // neon grade: rich saturation, indigo lifted shadows
    float L0 = luma(base);
    vec3 neon = mix(vec3(L0), base, 1.32 + uNeonPop * .5);
    neon += vec3(.025, .015, .07) * (1. - smoothstep(0., .35, L0));
    neon *= 1. + uNeonPop * .25;
    col = mix(neon, base, dl);
    float L = luma(col);
    bool skyish = m0.a < .5 / 16.;
    float cls = m0.a * 16.;
    if (isR < .5) {
      // ------------------------------------------------- hatching instead of crushed black
      float dark = smoothstep(.10, .03, L) * (skyish ? 0. : 1.) * (abs(cls - 6.) < .5 ? 0. : 1.);
      if (dark > 0.) {
        vec3 lift = mix(vec3(.085, .07, .17), CREAM * .62, dl);
        vec3 inkc = mix(vec3(.01, .008, .025), INK * .7, dl);
        float sp = 5.2 * uPx, w = 1.15 * uPx;
        float h = hatch(src, .785 + .05 * sin(uDn), sp, w, 1.);
        h = max(h, hatch(src, -.66, sp * 1.1, w, 7.) * step(.45, dark));
        h = max(h, hatch(src, .05, sp * 1.25, w * .9, 13.) * step(.8, dark));
        vec3 hc = mix(lift, inkc, h);
        col = mix(col, hc, dark * .92);
      }
      // ------------------------------------------------- Ben-Day halftone in shadows and midtones
      float tn = uHT;
      float shade = smoothstep(.62, .16, L) * smoothstep(.015, .07, L) * (skyish ? .0 : 1.);
      float patchN = smoothstep(.38, .68, fbm(src / (340. * uPx) + 2.7));
      shade *= mix(.35, 1., patchN) ;
      float pitch = mix(7.6, 6.0, uTension) * uPx;
      // neon: coloured dots of a darker, deeper version of the local hue
      vec3 deep = col * vec3(.30, .26, .50) + vec3(.0, .0, .015);
      float kd = htDot(src, .785, pitch, shade * tn * .62);
      vec3 cN = mix(col * (1. + .15 * shade * tn), deep, kd);
      // second screen: magenta / cyan plates in the lit colour pools
      float sat = max(max(col.r, col.g), col.b) - min(min(col.r, col.g), col.b);
      float md = htDot(src, .26, pitch * 1.15, sat * tn * .35 * smoothstep(.15, .5, L));
      cN = mix(cN, cN * vec3(1.15, .6, 1.05), md * .6);
      // duel: 1-bit two colour print, midtones become ink dots on cream
      vec3 cD = col;
      float redness = col.r - max(col.g, col.b);
      if (redness < .28) {
        float g = clamp((luma(col) - .07) / (.83 - .07), 0., 1.);
        float th = htThresh(src, .785, pitch * 1.05);
        float bw = smoothstep(th - .06, th + .06, g + (1. - tn) * .25 * (g - .5));
        cD = mix(INK, CREAM, bw);
      } else {
        float g = clamp(luma(col) / .5, 0., 1.);
        float th = htThresh(src, .26, pitch);
        cD = mix(VERM * .72, VERM * 1.04, smoothstep(th - .1, th + .1, g));
      }
      col = mix(cN, cD, dl);
    }
    // ------------------------------------------------- neon glow as halftone dots
    vec3 gl = texture(tGlow1, suv).rgb * .7 + texture(tGlow2, suv).rgb * 1.1;
    float gi = clamp(luma(gl) * 1.6, 0., 1.);
    float gd = htDot(src, .26, 7. * uPx, gi * .85);
    vec3 glc = mix(gl * 1.3, VERM * gi * 1.4, dl);
    col += glc * gd * .9 + glc * .12;
    // ------------------------------------------------- ink lines (K plate: never misregistered)
    float rr, de, rE;
    float e = lines(src, rr, de, rE);
    if (rr > .01) {
      // the ronin: white boiling outline on the silhouette only; inner folds stay ink
      vec3 wl = mix(vec3(.96, .95, .98), CREAM * 1.05, dl);
      col = mix(col, wl, rE * .95);
      col = mix(col, col * .55, (e - rE) * step(.85, m0.r) * .6);
    } else {
      vec3 lc = mix(vec3(.02, .012, .035), INK * .6, dl);
      col = mix(col, lc, e * .92);
    }
    // ------------------------------------------------- the blade: brightest thing in frame, vermilion edge glow
    if (rprot > .5 || MK(src).r > .5) {
      float bg = 0.;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * .5236;
        vec2 o = vec2(cos(a), sin(a));
        vec4 k1 = MK(src + o * 10. * uPx), k2 = MK(src + o * 4.5 * uPx);
        bg += step(abs(k1.b - 1.), .05) * step(.5, k1.r) + step(abs(k2.b - 1.), .05) * step(.5, k2.r);
      }
      bg = clamp(bg / 10., 0., 1.);
      float onBlade = step(abs(m0.b - 1.), .05) * step(.5, m0.r);
      float bd = htDot(frag, .26, 4.5 * uPx, bg * .9);
      col = mix(col, mix(vec3(1.3, .45, .25), VERM * 1.25, dl), bd * (1. - onBlade) * .9);
      col = mix(col, vec3(1.08, 1.05, 1.0), onBlade * .85);
    }
    // ------------------------------------------------- media flicker (one drawing each)
    if (uMedia > 1.5 && rprot > .5) {
      float inR = isR;
      if (uMedia < 2.5) {
        // white chalk scribble: dark slate interior, scribbled outline
        float out1 = 0.;
        for (int k = 0; k < 3; k++) {
          vec2 jo = (vec2(vnoise(frag / (20. * uPx) + float(k) * 9.1 + uDn), vnoise(frag / (20. * uPx) + float(k) * 4.7)) - .5) * 9. * uPx;
          float rk = roninNear(frag + jo, 2.2 * uPx) - MK(frag + jo).r;
          out1 = max(out1, rk);
        }
        float chalkTex = step(.35, hash12(floor(frag / (1.5 * uPx)) + uDn));
        vec3 slate = vec3(.09, .1, .1);
        float scrib = hatch(frag, 1.1, 9. * uPx, 1.6 * uPx, uDn) * .5 * inR;
        col = mix(col, slate, inR * .92);
        col = mix(col, vec3(.95, .95, .9), clamp(out1 * chalkTex + scrib * chalkTex, 0., 1.));
      } else {
        // woodcut negative: pale figure, carved black gouges following the form
        vec3 n = nd.xyz * 2. - 1.;
        float carve = sin((n.x * 3. + n.y * 2. + frag.y / (7. * uPx)) * 3.14159 + vnoise(frag / (25. * uPx)) * 2.);
        float gouge = smoothstep(.2, .6, carve);
        vec3 wood = mix(vec3(.93, .87, .74), vec3(.05, .04, .04), gouge);
        col = mix(col, wood, inR);
        float rr2, de2, rE2; float e2 = lines(frag, rr2, de2, rE2);
        col = mix(col, vec3(.03), e2 * rr2);
      }
    }
    // ------------------------------------------------- rain (white on dark, ink on light)
    vec2 rC = oC * .6, rM = oM * .6;
    float ra = clamp(texture(tRain, suv).a, 0., 1.);
    float raC = clamp(texture(tRain, (src + rC) / uRes).a, 0., 1.);
    float bl = luma(col);
    vec3 rainLight = mix(vec3(.78, .9, 1.05), CREAM * 1.05, dl);
    vec3 rainDark = INK;
    vec3 rc = mix(rainLight, rainDark, smoothstep(.45, .62, bl) * dl);
    col = mix(col, rc, ra * mix(.6, .9, dl));
    col.r = mix(col.r, rc.r, (raC - ra) * .5);
  }

  // --------------------------------------------------- the seam: a thin white glowing line
  if (uSeam > 0. && rprot < .5) {
    float dpx = abs(side);
    float bo = vnoise(vec2(dot(frag, uCutD) / (30. * uPx), uDn)) ;
    float core = smoothstep((1.2 + 1.4 * bo) * uPx, 0., dpx);
    float halo = exp(-dpx / (7. * uPx)) * (.55 + .45 * bo);
    float hd = htDot(frag, .26, 5. * uPx, halo * .95);
    col = mix(col, mix(vec3(1.25, .55, .35), VERM * 1.3, dl), hd * uSeam * .85);
    // a hairline of ink just under the white core: the edge of the cut world
    col = mix(col, INK, smoothstep(3.5 * uPx, 2. * uPx, dpx) * smoothstep(1.2 * uPx, 2. * uPx, dpx) * uSeam * .7);
    col = mix(col, vec3(1.05, 1.02, .97), core * uSeam);
  }
  // --------------------------------------------------- the click hit: neon snaps back for one drawing
  if (uHit > 0.) {
    float L = luma(col);
    col = mix(col, mix(vec3(.02, .0, .06), col * 1.6, smoothstep(.12, .45, L)), uHit * .7);
  }
  // --------------------------------------------------- hand-drawn overlay
  col = mix(col, ov.rgb, ov.a);
  // --------------------------------------------------- the eye: always burning, readable at phone size
  if (uEyeOn > 0.) {
    vec2 d = (frag - uEye) / (uEyeSize * uPx);
    float core = smoothstep(1., .4, length(d * vec2(.5, 1.6)));
    float halo = exp(-length(d * vec2(.35, .9)) * 1.1);
    float hd = htDot(frag, .26, 5. * uPx, halo);
    col = mix(col, VERM * 1.15, hd * .85 * uEyeOn);
    col = mix(col, vec3(1.25, .62, .35), core * uEyeOn);
  }
  oColor = vec4(finishPaper(col, frag), 1.);
}`;

class Painter {
  constructor(renderer, w, h) {
    this.r = renderer; this.w = w; this.h = h;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.tri = tri; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const rt = (W_, H_, type = THREE.HalfFloatType, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(W_, H_, { type, minFilter: filter, magFilter: filter, depthBuffer: false });
    this.tensor = rt(w >> 1, h >> 1); this.tensor2 = rt(w >> 1, h >> 1);
    this.paint = rt(w, h);
    this.g1 = rt(w >> 2, h >> 2); this.g1b = rt(w >> 2, h >> 2);
    this.g2 = rt(w >> 3, h >> 3); this.g2b = rt(w >> 3, h >> 3);
    const P = (frag, uniforms) => {
      const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
      const mesh = new THREE.Mesh(tri, m); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh); return { sc, m, u: uniforms };
    };
    this.pTensor = P(FRAG_TENSOR, { tColor: { value: null }, uTex: { value: new THREE.Vector2(1 / w, 1 / h) } });
    this.pBlur = P(FRAG_BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() }, uSigma: { value: 2 } });
    this.pKuw = P(FRAG_KUWAHARA, { tColor: { value: null }, tTensor: { value: null }, tMask: { value: null }, uRes: { value: new THREE.Vector2(w, h) }, uRadius: { value: 6 * PX } });
    this.pGlowX = P(FRAG_GLOWX, { tColor: { value: null }, tMask: { value: null }, uTex: { value: new THREE.Vector2(1 / w, 1 / h) } });
    this.pDown = P(FRAG_DOWN, { tSrc: { value: null }, uTex: { value: new THREE.Vector2() } });
    this.cu = {
      tPaint: { value: this.paint.texture }, tND: { value: null }, tMask: { value: null }, tRain: { value: null },
      tGlow1: { value: this.g1.texture }, tGlow2: { value: this.g2.texture }, tOver: { value: null }, tPaper: { value: null },
      uRes: { value: new THREE.Vector2(w, h) }, uPx: { value: PX },
      uDn: { value: 0 }, uFrame: { value: 0 }, uTension: { value: 0 }, uDuel: { value: 0 }, uHT: { value: .4 }, uTime: { value: 0 },
      uDrainC: SU.uDrainC, uFocus: { value: 25 }, uCoc: { value: 30 },
      uCutP: { value: new THREE.Vector2() }, uCutD: { value: new THREE.Vector2(1, 0) }, uCutOn: { value: 0 },
      uPivot: { value: new THREE.Vector2() }, uSlabT: { value: new THREE.Vector2() }, uSlabRot: { value: 0 }, uSlabScale: { value: 1 },
      uSeam: { value: 0 }, uSmash: { value: 0 }, uMedia: { value: 0 }, uHit: { value: 0 }, uNeonPop: { value: 0 }, uOverOn: { value: 1 },
      uEye: { value: new THREE.Vector2() }, uEyeOn: { value: 1 }, uEyeSize: { value: 5 }, uSmearDir: { value: new THREE.Vector2(1, 0) },
    };
    this.pComp = P(FRAG_COMPOSITE, this.cu);
  }
  pass(p, target) { this.r.setRenderTarget(target); this.r.render(p.sc, this.cam); }
  blur(src, tmp, texel, sigma) {
    const u = this.pBlur.u; u.uSigma.value = sigma;
    u.tSrc.value = src.texture; u.uDir.value.set(texel.x, 0); this.pass(this.pBlur, tmp);
    u.tSrc.value = tmp.texture; u.uDir.value.set(0, texel.y); this.pass(this.pBlur, src);
  }
  run(gbuf, rainRT, overTex, paperTex, target) {
    const [cTex, ndTex, mTex] = gbuf.textures;
    if (this.cu.uSmash.value < 1.5) {
      this.pTensor.u.tColor.value = cTex; this.pass(this.pTensor, this.tensor);
      this.blur(this.tensor, this.tensor2, new THREE.Vector2(1 / (this.w >> 1), 1 / (this.h >> 1)), 2.2);
      const k = this.pKuw.u; k.tColor.value = cTex; k.tTensor.value = this.tensor.texture; k.tMask.value = mTex;
      this.pass(this.pKuw, this.paint);
      const g = this.pGlowX.u; g.tColor.value = cTex; g.tMask.value = mTex; this.pass(this.pGlowX, this.g1);
      this.blur(this.g1, this.g1b, new THREE.Vector2(1 / (this.w >> 2), 1 / (this.h >> 2)), 3.5);
      const d = this.pDown.u; d.tSrc.value = this.g1.texture; d.uTex.value.set(1 / (this.w >> 2), 1 / (this.h >> 2)); this.pass(this.pDown, this.g2);
      this.blur(this.g2, this.g2b, new THREE.Vector2(1 / (this.w >> 3), 1 / (this.h >> 3)), 4.5);
    }
    const c = this.cu; c.tND.value = ndTex; c.tMask.value = mTex; c.tRain.value = rainRT.texture; c.tOver.value = overTex; c.tPaper.value = paperTex;
    this.pass(this.pComp, target);
  }
}
