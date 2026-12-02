// ---------------------------------------------------------------------------------------------
// LENS CORE. A Lens is purely visual and audible: it supplies shaders, textures, sky, post and
// a UI skin. The shared vertex stage decodes the one chunk mesh every Lens draws.
// ---------------------------------------------------------------------------------------------
const GLSL_WIND = `
vec3 windDeform(vec3 wp, int wave, float vy, float t){
  if (wave == 1 || wave == 5) {
    float a = sin(t * 1.6 + wp.x * 0.7 + wp.y * 0.9 + wp.z * 0.5) + 0.6 * sin(t * 2.9 + wp.z * 1.3 - wp.y);
    float k = (wave == 5 ? 0.045 : 0.018) * (1.0 + uRain * 2.0);
    wp.x += a * k; wp.z += a * k * 0.7; wp.y += sin(t * 2.1 + wp.x + wp.z) * k * 0.4;
  } else if (wave == 2 && vy > 0.5) {
    float a = sin(t * 2.0 + wp.x * 0.9 + wp.z * 0.7) + 0.5 * sin(t * 3.7 + wp.x * 2.1);
    wp.x += a * 0.05 * (1.0 + uRain * 2.5); wp.z += a * 0.032;
    vec2 away = wp.xz - uPlayerPos.xz; float d = length(away);
    if (d < 1.1 && abs(wp.y - uPlayerPos.y - 0.5) < 1.2) wp.xz += away / max(d, 0.05) * (1.1 - d) * 0.38;
  } else if (wave == 6) {
    float a = sin(t * 1.1 + wp.x * 0.6 + wp.z * 0.8 + wp.y * 0.9);
    wp.x += a * 0.07 * vy; wp.z += cos(t * 0.9 + wp.y * 0.7 + wp.x) * 0.06 * vy;
  }
  return wp;
}
float waterWave(vec2 p, float t){
  return sin(p.x * 0.9 + t * 1.7) * 0.5 + sin(p.y * 1.3 - t * 1.35) * 0.35 + sin((p.x + p.y) * 0.45 + t * 0.9) * 0.45;
}
`;

const CHUNK_VERT_HEAD = `
in vec4 position; in vec4 aPz; in vec4 a0; in vec4 a1; in vec4 a2; in vec4 a3;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec4 uFlip; uniform float uFlipMode;
${GLSL_ENV}
${GLSL_WIND}
out vec3 vWorld; out vec3 vNormal; out vec2 vUV; out float vAO; out vec4 vLight; out vec3 vTint; out float vViewZ;
flat out int vLayer; flat out int vEdges; flat out float vHash; flat out int vFlags; flat out int vNid; flat out int vRealm;
float s16(float lo, float hi){ float v = lo + hi * 256.0; return v > 32767.5 ? v - 65536.0 : v; }
const vec3 NRM[8] = vec3[8](vec3(1,0,0), vec3(-1,0,0), vec3(0,1,0), vec3(0,-1,0), vec3(0,0,1), vec3(0,0,-1), vec3(0,1,0), vec3(0,1,0));
const vec3 TAN[8] = vec3[8](vec3(0,0,-1), vec3(0,0,1), vec3(1,0,0), vec3(1,0,0), vec3(1,0,0), vec3(-1,0,0), vec3(1,0,0), vec3(1,0,0));
const vec3 BIT[8] = vec3[8](vec3(0,1,0), vec3(0,1,0), vec3(0,0,-1), vec3(0,0,1), vec3(0,1,0), vec3(0,1,0), vec3(0,1,0), vec3(0,1,0));
`;
const CHUNK_VERT_MAIN = `
void main(){
  vec3 local = vec3(s16(position.x, position.y), s16(position.z, position.w), s16(aPz.x, aPz.y)) / 64.0;
  vec3 wp = local + modelMatrix[3].xyz;
  int nid = int(a0.x + 0.5);
  vec3 n = NRM[nid];
  int flags = int(a3.w + 0.5);
  int wave = flags & 7;
  vec2 uv = a0.yz / 128.0;
  float hash = a2.w / 255.0;
#ifndef LEAF_CARDS
  if (wave == 5) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; }
#endif
  vec3 flatPos = wp;
  wp = windDeform(wp, wave, uv.y, uAnimTime);
  if (wave == 3) { float top = fract(flatPos.y + 0.001); if (top > 0.05 && top < 0.995) wp.y += waterWave(flatPos.xz, uAnimTime) * 0.045; }
  wp = lensDeform(wp, n, wave, hash);
  if (uFlipMode > 0.5 && nid < 6) {
    // Block Flip: every block turns over to show its new face as the wave passes
    vec3 faceC = flatPos - TAN[nid] * (uv.x - 0.5) - BIT[nid] * (uv.y - 0.5);
    vec3 bc = floor(faceC - n * 0.5) + 0.5;
    float dist = length(bc - uFlip.xyz);
    float ph = clamp((uFlip.w - dist) / 7.0, 0.0, 1.0);
    bool show = uFlipMode < 1.5 ? ph < 0.5 : ph >= 0.5;
    if (!show) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; }
    float ang = (uFlipMode < 1.5 ? ph : ph - 1.0) * 3.14159;
    vec2 rad = bc.xz - uFlip.xz; rad = length(rad) > 0.01 ? normalize(rad) : vec2(1.0, 0.0);
    vec3 axis = vec3(-rad.y, 0.0, rad.x);
    vec3 q = wp - bc; float c = cos(ang), s = sin(ang);
    wp = bc + q * c + cross(axis, q) * s + axis * dot(axis, q) * (1.0 - c);
    wp.y += sin(ph * 3.14159) * 0.7;
    n = n * c + cross(axis, n) * s + axis * dot(axis, n) * (1.0 - c);
  }
  vWorld = wp; vNormal = n; vUV = uv; vAO = a0.w / 255.0; vLight = a1 / 255.0; vTint = a3.rgb / 255.0;
  vLayer = int(a2.x + a2.y * 256.0 + 0.5); vEdges = int(a2.z + 0.5); vHash = hash; vFlags = flags; vNid = nid; vRealm = int(aPz.z + 0.5);
  vec4 mv = viewMatrix * vec4(wp, 1.0); vViewZ = -mv.z;
  gl_Position = lensClip(projectionMatrix * mv);
}
`;
const DEFAULT_VHOOKS = `
vec3 lensDeform(vec3 wp, vec3 n, int wave, float hash){ return wp; }
vec4 lensClip(vec4 c){ return c; }
`;

// fragment inputs shared by every Lens's chunk shader
const CHUNK_FRAG_HEAD = `
in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in float vAO; in vec4 vLight; in vec3 vTint; in float vViewZ;
flat in int vLayer; flat in int vEdges; flat in float vHash; flat in int vFlags; flat in int vNid;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oNormal;
uniform sampler2DArray tAlbedo; uniform sampler2D tSceneCopy;
${GLSL_ENV}
const vec3 TAN[8] = vec3[8](vec3(0,0,-1), vec3(0,0,1), vec3(1,0,0), vec3(1,0,0), vec3(1,0,0), vec3(-1,0,0), vec3(1,0,0), vec3(1,0,0));
const vec3 BIT[8] = vec3[8](vec3(0,1,0), vec3(0,1,0), vec3(0,0,-1), vec3(0,0,1), vec3(0,1,0), vec3(0,1,0), vec3(0,1,0), vec3(0,1,0));
#define MC(f) ((f) >> 4)
#define WAVE(f) ((f) & 7)
#define EMISSIVE(f) (((f) & 8) != 0)
// edge type of the nearest edge in each UV direction: 0 flat, 1 convex, 2 concave, 3 material seam
int edgeType(int i){ return (vEdges >> (i * 2)) & 3; }
// distances to the four face edges
vec4 edgeDist(vec2 uv){ return vec4(uv.x, 1.0 - uv.x, uv.y, 1.0 - uv.y); }
float flicker(vec3 p){ return 1.0 + 0.045 * sin(uAnimTime * 9.0 + p.x * 3.1 + p.z * 1.7) + 0.03 * sin(uAnimTime * 15.7 + p.y * 5.0 + p.x); }
`;

const ENTITY_VERT_HEAD = `
in vec3 position; in vec3 normal;
in vec4 i0; in vec4 i1; in vec4 i2; in vec4 iA; in vec4 iB; in vec4 iL; in vec4 iS; in vec4 iX; in vec4 iF;
uniform mat4 viewMatrix, projectionMatrix;
${GLSL_ENV}
out vec3 vWorld; out vec3 vNormal; out vec2 vUV; out vec3 vLocal; out float vViewZ; out vec4 vLight; out vec2 vFaceSize; out vec2 vFaceUV;
flat out vec3 vColA; flat out vec3 vColB; flat out int vPat; flat out int vBits; flat out float vSeed; flat out int vLayer; flat out vec3 vFx; flat out int vRealm;
`;
const ENTITY_VERT_MAIN = `
void main(){
  vec4 p = vec4(position, 1.0);
  vec3 wp = vec3(dot(i0, p), dot(i1, p), dot(i2, p));
  vec3 wn = normalize(vec3(dot(i0.xyz, normal / max(iS.xyz * iS.xyz, vec3(1e-5))), dot(i1.xyz, normal / max(iS.xyz * iS.xyz, vec3(1e-5))), dot(i2.xyz, normal / max(iS.xyz * iS.xyz, vec3(1e-5)))));
  vec2 fuv; vec2 fs; int layer;
  vec3 q = position + 0.5;
  if (abs(normal.x) > 0.5) { fuv = vec2(normal.x > 0.0 ? 1.0 - q.z : q.z, q.y); fs = iS.zy; layer = int(iX.y + 0.5); }
  else if (abs(normal.y) > 0.5) { fuv = vec2(q.x, normal.y > 0.0 ? 1.0 - q.z : q.z); fs = iS.xz; layer = int(normal.y > 0.0 ? iX.x + 0.5 : iX.z + 0.5); }
  else { fuv = vec2(normal.z > 0.0 ? q.x : 1.0 - q.x, q.y); fs = iS.xy; layer = int(iX.y + 0.5); }
  wp = lensDeform(wp, wn, 0, fract(iS.w * 7.13));
  vWorld = wp; vNormal = wn; vFaceUV = fuv; vUV = fuv * fs; vFaceSize = fs; vLocal = position * iS.xyz;
  vColA = iA.rgb; vColB = iB.rgb; vPat = int(iA.w + 0.5); vBits = int(iB.w + 0.5); vSeed = iS.w; vLayer = layer; vFx = iF.xyz; vLight = iL; vRealm = int(iX.w + 0.5);
  vec4 mv = viewMatrix * vec4(wp, 1.0); vViewZ = -mv.z;
  gl_Position = lensClip(projectionMatrix * mv);
}
`;
const ENTITY_FRAG_HEAD = `
in vec3 vWorld; in vec3 vNormal; in vec2 vUV; in vec3 vLocal; in float vViewZ; in vec4 vLight; in vec2 vFaceSize; in vec2 vFaceUV;
flat in vec3 vColA; flat in vec3 vColB; flat in int vPat; flat in int vBits; flat in float vSeed; flat in int vLayer; flat in vec3 vFx;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oNormal;
uniform sampler2DArray tAlbedo;
${GLSL_ENV}
#define HASBIT(b) ((vBits & (b)) != 0)
struct Skin { vec3 col; float emis; float alpha; float rough; float height; };
// procedural creature skins, evaluated in block units so every box shares one pixel density
Skin skin(vec2 uv, float res){
  Skin s = Skin(vColA, HASBIT(1) ? 1.0 : 0.0, 1.0, 0.85, 0.5);
  vec2 p = res > 0.0 ? (floor(uv * res) + 0.5) / res : uv;
  float sd = vSeed * 31.7;
  if (HASBIT(16)) {
    vec2 tuv = res > 0.0 ? (floor(vFaceUV * res) + 0.5) / res : vFaceUV;
    vec4 t = textureGrad(tAlbedo, vec3(tuv, float(vLayer)), dFdx(vFaceUV), dFdy(vFaceUV));
    s.col = t.rgb * mix(vec3(1.0), vColA, vColB.x > 0.5 ? t.a : 0.0); s.alpha = (vColB.y > 0.5) ? t.a : 1.0; s.height = luma(t.rgb); return s;
  }
  if (vPat == 1) { float n = vnoise(p * 5.0 + sd); s.col = mix(vColA, vColB, step(0.58, n)); }
  else if (vPat == 2) { float n = sin((p.x * 1.3 + p.y * 0.4 + vnoise(p * 3.0 + sd) * 0.35) * 22.0); s.col = mix(vColA, vColB, step(0.45, n)); }
  else if (vPat == 3) { vec2 g = p * 9.0; vec2 c = floor(g); float best = 9.0; float id = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 cc = c + vec2(x, y); vec2 o = cc + hash22(cc + sd) - g; float d = dot(o, o); if (d < best) { best = d; id = hash12(cc); } } s.col = mix(vColA, vColB, sat(sqrt(best) * 1.1 - 0.1) * 0.85 + id * 0.18); s.height = 1.0 - sqrt(best) * 0.6; s.rough = 1.0; }
  else if (vPat == 4) { vec2 g = p * vec2(9.0, 11.0); g.x += mod(floor(g.y), 2.0) * 0.5; vec2 f = fract(g) - vec2(0.5, 0.65); float d = length(f); s.col = mix(vColA, vColB, smoothstep(0.35, 0.62, d)); s.col *= 0.9 + hash12(floor(g) + sd) * 0.2; s.height = 1.0 - d; s.rough = 0.45; }
  else if (vPat == 5) { float n = vnoise(vec2(p.x * 34.0, p.y * 9.0) + sd) * 0.65 + vnoise(p * 6.0 + sd) * 0.35; s.col = mix(vColA, vColB, smoothstep(0.35, 0.75, n)); s.height = n; s.rough = 0.95; }
  else if (vPat == 6) { float n = vnoise(vec2(p.x * 14.0, p.y * 3.0) + sd); float r = abs(vnoise(vec2(p.x * 9.0, p.y * 2.0) + sd + 4.0) - 0.5); s.col = mix(vColB, vColA, smoothstep(0.02, 0.2, r)) * (0.85 + n * 0.3); s.height = r * 2.0; }
  else if (vPat == 7) { float a = floor((p.x + p.y * 1.6) * 5.0), b = floor((p.x - p.y * 1.2) * 4.0); float h = hash12(vec2(a, b) + sd); s.col = mix(vColA, vColB, h); s.rough = 0.08; s.height = h; if (HASBIT(1)) s.emis = 0.45 + h * 0.55; }
  else if (vPat == 8) { vec2 g = floor(p * 22.0); float w = mod(g.x + g.y, 2.0); s.col = vColA * (0.92 + w * 0.12 + (hash12(g + sd) - 0.5) * 0.08); float hem = step(vFaceUV.y * vFaceSize.y, 0.075); s.col = mix(s.col, vColB, hem); s.height = w; }
  else if (vPat == 9) { vec2 e = min(vFaceUV, 1.0 - vFaceUV) * vFaceSize; float rim = 1.0 - smoothstep(0.03, 0.055, min(e.x, e.y)); s.col = mix(vColA * (0.9 + vnoise(p * vec2(3.0, 40.0) + sd) * 0.2), vColB, rim); s.rough = 0.35; s.height = 0.5 + rim * 0.4; }
  else if (vPat == 10) { float n = vnoise(p * 9.0 + sd); s.col = mix(vColA, vColB, smoothstep(0.55, 0.8, n) * 0.7); float seg = step(0.82, fract(p.y * 4.0)); s.col *= 1.0 - seg * 0.25; }
  else if (vPat == 11) { s.col = vColA * (0.93 + vnoise(p * 7.0 + sd) * 0.14); s.col = mix(s.col, vColB, smoothstep(0.62, 0.85, vnoise(p * 3.0 + sd)) * 0.5); s.rough = 0.65; }
  else if (vPat == 12) { s.col = mix(vColA, vColB, 0.5 + 0.5 * sin(uAnimTime * 3.0 + p.y * 9.0 + sd)); s.emis = 1.0; }
  else if (vPat == 13) { vec2 d = vFaceUV - 0.5; float pup = 1.0 - step(0.3, max(abs(d.x), abs(d.y))); s.col = mix(vColA, vColB, pup); if (d.x < -0.04 && d.y > 0.06 && d.x > -0.24 && d.y < 0.24) s.col = vec3(1.0); }
  else if (vPat == 14) { vec2 g = p * 4.5; vec2 c = floor(g); float d1 = 9.0, d2 = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 cc = c + vec2(x, y); float d = length(cc + hash22(cc + sd) - g); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } float crack = 1.0 - smoothstep(0.03, 0.14, d2 - d1); s.col = mix(vColA, vColB, crack); s.emis = crack; s.height = 1.0 - crack; s.rough = 0.4; }
  else if (vPat == 16) { float n = vnoise(p * 11.0 + sd), m = vnoise(p * 4.0 + sd + 9.0); s.col = mix(vColA, vColB, smoothstep(0.45, 0.7, m)) * (0.8 + n * 0.4); s.height = n; s.rough = 1.0; }
  else if (vPat == 17) { vec2 g = p * 11.0; float w = mod(floor(g.x) + floor(g.y), 2.0); float strand = w > 0.5 ? abs(fract(g.x) - 0.5) : abs(fract(g.y) - 0.5); s.col = mix(vColA, vColB, w) * (1.1 - strand * 0.55); s.height = 1.0 - strand; }
  else if (vPat == 18) { vec2 d = (vFaceUV - 0.5) * vec2(2.0); s.col = vColA * (0.9 + vnoise(p * 12.0 + sd) * 0.15); float eyes = 1.0 - step(0.2, length((vec2(abs(d.x), d.y) - vec2(0.42, 0.18)) * vec2(1.0, 2.1))); float mark = step(abs(abs(d.x) - 0.42), 0.07) * step(d.y, -0.05) * step(-0.75, d.y); float brow = step(abs(d.y - 0.55 + abs(d.x) * 0.25), 0.07); s.col = mix(s.col, vColB, max(mark, brow)); s.col = mix(s.col, vec3(0.03), eyes); s.emis = 0.0; }
  else if (vPat == 19) { vec2 g = p * vec2(8.0, 13.0); g.x += mod(floor(g.y), 2.0) * 0.5; vec2 f = fract(g); float tip = smoothstep(0.1, 0.5, abs(f.x - 0.5) + f.y * 0.4); s.col = mix(vColB, vColA, tip) * (0.9 + hash12(floor(g) + sd) * 0.2); s.rough = 0.8; }
  else if (vPat == 20) { float n = vnoise(p * 4.0 + vec2(0.0, -uAnimTime * 0.8) + sd); s.col = mix(vColA, vColB, n); s.alpha = 0.55 + n * 0.3; s.emis = 0.35; }
  else if (vPat == 21) { float n = sin((p.x * 3.0 + vnoise(p * vec2(2.0, 11.0) + sd)) * 9.0); s.col = mix(vColA, vColB, step(0.4, n)); }
  else if (vPat == 22) { float star = step(0.965, hash12(floor(p * 26.0) + sd)); float neb = vnoise(p * 3.0 + vec2(uAnimTime * 0.15, 0.0) + sd); s.col = mix(vColA, vColB, smoothstep(0.35, 0.8, neb)); s.col += star * vec3(0.9, 0.95, 1.0); s.emis = max(star, smoothstep(0.55, 0.9, neb) * 0.6) + (HASBIT(1) ? 0.4 : 0.0); }
  else if (vPat == 23) { // mining cracks: the seed carries the damage stage
    vec2 g = vUV * 4.0 + 0.37; vec2 c = floor(g); float d1 = 9.0, d2 = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 cc = c + vec2(x, y); float d = length(cc + hash22(cc + 3.0) - g); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    float line = 1.0 - smoothstep(0.02, 0.05 + vSeed * 0.05, d2 - d1);
    float reach = length(vFaceUV - 0.5) + (vnoise(vUV * 6.0) - 0.5) * 0.25;
    s.col = vColA; s.alpha = line * step(reach, vSeed * 0.82 + 0.06); }
  else { s.col = vColA * (0.95 + vnoise(p * 8.0 + sd) * 0.1); }
  return s;
}
// death dissolve: discard noisy fragments
void dissolveCheck(){ if (vFx.y > 0.0 && vnoise3(floor(vLocal * 14.0) * 0.37 + vSeed) < vFx.y) discard; }
`;

const SPRITE_VERT = `
in vec3 position; in vec4 sPos; in vec4 sCol; in vec4 sExt;
uniform mat4 viewMatrix, projectionMatrix;
out vec2 vUv; out vec4 vCol; flat out int vShape; out float vViewZ; out float vLit; out vec3 vWorld;
void main(){
  vec4 mv = viewMatrix * vec4(sPos.xyz, 1.0);
  float c = cos(sExt.y), s = sin(sExt.y);
  vec2 q = position.xy * vec2(1.0, sExt.z);
  mv.xy += mat2(c, s, -s, c) * q * sPos.w;
  vUv = position.xy + 0.5; vCol = sCol; vShape = int(sExt.x + 0.5); vViewZ = -mv.z; vLit = sExt.w; vWorld = sPos.xyz;
  gl_Position = lensClip(projectionMatrix * mv);
}
`;
const SPRITE_FRAG_HEAD = `
in vec2 vUv; in vec4 vCol; flat in int vShape; in float vViewZ; in float vLit; in vec3 vWorld;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oNormal;
${GLSL_ENV}
float shapeMask(vec2 uv, int shape){
  vec2 p = uv * 2.0 - 1.0; float r = length(p);
  if (shape == 0) return smoothstep(1.0, 0.35, r + (vnoise(uv * 5.0 + vWorld.xz) - 0.5) * 0.45);
  if (shape == 1) return max(smoothstep(0.35, 0.0, r), smoothstep(0.12, 0.0, min(abs(p.x), abs(p.y))) * smoothstep(1.0, 0.2, r));
  if (shape == 2) { float w = (1.0 - uv.y) * 0.75 + 0.08; return smoothstep(w, w * 0.55, abs(p.x) + (vnoise(vec2(uv.x * 4.0, uv.y * 3.0 - uAnimTime * 6.0 + vWorld.x * 7.0)) - 0.5) * 0.35) * smoothstep(0.0, 0.18, uv.y); }
  if (shape == 3) return smoothstep(0.18, 0.06, abs(p.x)) * smoothstep(1.0, 0.6, abs(p.y));
  if (shape == 4) { float a = atan(p.y, p.x); return smoothstep(0.1, 0.0, r - 0.45 - 0.35 * pow(abs(cos(a * 3.0)), 6.0)); }
  if (shape == 5 || shape == 6) { vec2 q = vec2(p.x * (shape == 5 ? 2.0 : 1.4), p.y); return step(length(q), 0.95); }
  if (shape == 7) return smoothstep(0.14, 0.0, abs(r - 0.76)) + smoothstep(0.2, 0.0, length(p - vec2(-0.3, 0.35)));
  if (shape == 8) { vec2 q = vec2(abs(p.x), p.y + 0.15); float d = q.y > 0.15 ? length(q - vec2(0.38, 0.28)) - 0.42 : dot(q - vec2(0.0, -0.75), normalize(vec2(1.0, -0.88))); return step(d, 0.0); }
  if (shape == 9) { vec2 g = floor(uv * 5.0); float h = hash12(g + floor(vWorld.xz * 3.0)); return step(0.55, h) * step(r, 1.0) * step(abs(p.x), 0.7); }
  if (shape == 10) return exp(-r * r * 5.0);
  if (shape == 11) return smoothstep(0.5, 0.0, abs(p.x)) * smoothstep(1.0, 0.0, abs(p.y));
  if (shape == 12) return step(abs(p.x) * 1.8 + abs(p.y), 0.95);
  if (shape == 13) return step(length((p - vec2(-0.2, -0.45)) * vec2(1.0, 1.4)), 0.32) + step(abs(p.x - 0.1), 0.08) * step(-0.45, p.y) * step(p.y, 0.65) + step(abs(p.y - 0.65 + (p.x - 0.1) * 0.4), 0.09) * step(0.1, p.x) * step(p.x, 0.6);
  if (shape == 14) return max(step(abs(p.y - 0.55), 0.1), step(abs(p.y + 0.55), 0.1)) * step(abs(p.x), 0.55) + step(abs(p.y - p.x), 0.13) * step(abs(p.x), 0.55);
  return smoothstep(0.1, 0.0, abs(r - 0.8));
}
`;

const SKY_VERT = `
in vec3 position; out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
const GLSL_AURORA = `
vec3 auroraBands(vec3 d, float t){
  if (d.y < 0.06) return vec3(0.0);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 18; i++){
    float h = 1.0 + float(i) * 0.065; vec2 p = d.xz / d.y * h;
    float wav = fbm2(p * 0.45 + vec2(t * 0.025, -t * 0.012));
    float band = pow(sat(1.0 - abs(sin(p.x * 0.75 + wav * 5.5 + p.y * 0.18)) ), 14.0);
    float curtain = 0.5 + 0.5 * vnoise(p * 3.2 + vec2(t * 0.2, 0.0));
    vec3 col = mix(vec3(0.12, 0.95, 0.65), vec3(0.62, 0.3, 1.0), float(i) / 17.0);
    acc += col * band * curtain * (1.0 - float(i) / 20.0);
  }
  return acc * 0.085 * smoothstep(0.06, 0.35, d.y);
}
`;
const SKY_HEAD = `
in vec2 vUv;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oNormal;
${GLSL_ENV}
${GLSL_DEPTH}
vec3 starField(vec3 d, float density){
  vec3 g = d * 190.0; vec3 c = floor(g); vec3 h = hash33(c);
  if (h.x > density) return vec3(0.0);
  vec3 o = fract(g) - (0.25 + h * 0.5);
  float tw = 0.75 + 0.25 * sin(uTime * (1.0 + h.y * 3.0) + h.z * 40.0);
  return vec3(smoothstep(0.32, 0.0, length(o))) * (0.45 + h.y * 0.9) * tw * mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), h.z);
}
// sun or moon disc coordinates: returns uv in [-1,1] across the disc, w = facing
vec3 discUV(vec3 d, vec3 center, float size){
  float f = dot(d, center);
  vec3 up = abs(center.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 r = normalize(cross(up, center)), u = cross(center, r);
  return vec3(dot(d, r) / size, dot(d, u) / size, f);
}
${GLSL_AURORA}`;
const SKY_END_NORMAL = `oNormal = vec4(0.5, 0.5, 0.5, 0.97);`;

const COPY_FS = `
uniform sampler2D tColor, tDepth; uniform mat4 uInvViewProj; uniform vec3 uCamPos;
out vec4 o;
void main(){
  float d = texture(tDepth, vUv).r;
  vec4 p = uInvViewProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); p /= p.w;
  o = vec4(texture(tColor, vUv).rgb, d >= 0.9999999 ? 10000.0 : length(p.xyz - uCamPos));
}`;

// simple final blit (used by low-resolution lenses and for scaling)
const BLIT_FS = `
uniform sampler2D tColor; out vec4 o;
void main(){ o = vec4(texture(tColor, vUv).rgb, 1.0); }`;

const LENSES = [];
const LENS_BY_ID = {};

class Lens {
  constructor(def) {
    Object.assign(this, {
      shadows: false, vertex: DEFAULT_VHOOKS, animFps: 0, ready: false, index: 0,
      shadowSoft: 1, renderScale: 1, filmScale: 1,
    }, def);
    this.index = LENSES.length;
    LENSES.push(this); LENS_BY_ID[this.id] = this;
    this.targets = new TargetSet();
    this.uniforms = Object.assign({ tAlbedo: uni(null), tSceneCopy: uni(null) }, U);
  }
  // build textures (this.setup) then compile every material; called once, may yield
  async prepare(progress) {
    if (this.ready) return;
    if (this.preparing) return this.preparing;
    this.preparing = (async () => {
      if (this.setup) await this.setup(progress || (() => { }));
      this.buildMaterials();
      await this.compile();
      this.ready = true;
    })();
    return this.preparing;
  }
  chunkVS() { return CHUNK_VERT_HEAD + this.vertex + CHUNK_VERT_MAIN; }
  buildMaterials() {
    const u = this.uniforms, vs = this.chunkVS();
    const ent = ENTITY_VERT_HEAD + this.vertex + ENTITY_VERT_MAIN;
    const chunkFS = (pass) => `#define PASS_${pass}\n` + CHUNK_FRAG_HEAD + this.chunkFrag;
    const m = this.mat = {};
    m.opaque = rawMat(vs, chunkFS('OPAQUE'), u, { side: THREE.FrontSide });
    m.cutout = rawMat(vs, chunkFS('CUTOUT'), u, { side: THREE.DoubleSide });
    m.trans = rawMat(vs, chunkFS('TRANS'), u, { side: THREE.DoubleSide, transparent: true, depthWrite: true });
    m.entity = rawMat(ent, ENTITY_FRAG_HEAD + this.entityFrag, u, { side: THREE.FrontSide });
    const sprite = SPRITE_VERT.replace('void main', GLSL_ENV + this.vertex + '\nvoid main');
    m.sprite = rawMat(sprite, SPRITE_FRAG_HEAD + this.spriteFrag, u, { transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide });
    m.spriteAdd = rawMat(sprite, '#define ADDITIVE\n' + SPRITE_FRAG_HEAD + this.spriteFrag, u, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    m.sky = rawMat(SKY_VERT, SKY_HEAD + this.skyFrag, u, { depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth });
    this.copyUni = { tColor: uni(null), tDepth: uni(null), uInvViewProj: U.uInvViewProj, uCamPos: U.uCamPos };
    m.copy = fsMat(COPY_FS, this.copyUni);
    if (this.shadows) {
      const depthFS = `in vec2 vUV; flat in int vLayer; uniform sampler2DArray tAlbedo; out vec4 o; void main(){\n#ifdef CUT\n if (texture(tAlbedo, vec3(vUV, float(vLayer))).a < 0.45) discard;\n#endif\n o = vec4(1.0); }`;
      m.shadow = rawMat(vs, depthFS, u, { side: THREE.FrontSide, colorWrite: false });
      m.shadowCut = rawMat(vs, '#define CUT\n' + depthFS, u, { side: THREE.DoubleSide, colorWrite: false });
      m.shadowEnt = rawMat(ent, 'out vec4 o; void main(){ o = vec4(1.0); }', u, { side: THREE.FrontSide, colorWrite: false });
    }
    if (this.buildPost) this.buildPost();
  }
  async compile() {
    const scene = new THREE.Scene(), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 4));
    for (const k in this.mat) { const mesh = new THREE.Mesh(geo, this.mat[k]); mesh.frustumCulled = false; scene.add(mesh); }
    if (this.postMats) for (const mm of this.postMats) { const mesh = new THREE.Mesh(GFX.tri, mm); mesh.frustumCulled = false; scene.add(mesh); }
    await GFX.r.compileAsync(scene, GFX.fsCam);
    geo.dispose();
  }
  // internal render resolution for a given output size
  size(w, h, film) { const s = film ? this.filmScale : this.renderScale; return [Math.round(w * s), Math.round(h * s)]; }
  animTime(t) { return this.animFps ? Math.floor(t * this.animFps + 1e-4) / this.animFps : t; }

  drawRoot(scene, mat, camera) { scene.overrideMaterial = mat; GFX.r.render(scene, camera); scene.overrideMaterial = null; }

  renderShadows(ctx) {
    const r = GFX.r;
    const splits = ctx.shadowSplits || [18, 52, 140];
    SHADOWS.update(ctx.camera, U.uLightDir.value, splits);
    U.uShadowOn.value = 0;
    ctx.world.shadowVisibility(true);
    for (let i = 0; i < 3; i++) {
      r.setRenderTarget(SHADOWS.targets[i]); r.clear(false, true, false);
      const cam = SHADOWS.cams[i];
      this.drawRoot(ctx.world.scenes[0], this.mat.shadow, cam);
      this.drawRoot(ctx.world.scenes[1], this.mat.shadowCut, cam);
      if (ctx.boxes && ctx.boxes.n && i < 2) this.drawRoot(ctx.boxes.scene, this.mat.shadowEnt, cam);
    }
    ctx.world.shadowVisibility(false);
    U.uShadowOn.value = 1;
  }

  // the standard forward pipeline into a two-target G-buffer, followed by this Lens's post chain
  render(ctx, out) {
    const r = GFX.r;
    const [w, h] = this.size(ctx.w, ctx.h, ctx.film);
    const gb = this.targets.get('gb', w, h, { count: 2, depth: true });
    U.uAnimTime.value = this.animTime(ctx.time);
    U.uTime.value = ctx.time;
    { const asp = this.fixedAspect || ctx.w / ctx.h; if (Math.abs(ctx.camera.aspect - asp) > 1e-4) KIT.setAspect(ctx, asp); }
    ctx.projectionHook && ctx.projectionHook(this);
    if (this.beforeFrame) this.beforeFrame(ctx, w, h);
    if (this.shadows && ctx.shadowSize > 0) this.renderShadows(ctx); else U.uShadowOn.value = 0;
    U.uRes.value.set(w, h);
    r.setRenderTarget(gb); r.setClearColor(0x000000, 1); r.clear(true, true, false);
    const cam = ctx.camera;
    this.drawRoot(ctx.world.scenes[0], this.mat.opaque, cam);
    this.drawRoot(ctx.world.scenes[1], this.mat.cutout, cam);
    if (ctx.boxes && ctx.boxes.n) this.drawRoot(ctx.boxes.scene, this.mat.entity, cam);
    if (this.afterOpaque) this.afterOpaque(ctx, gb);
    r.setRenderTarget(gb);
    GFX.fsMesh.material = this.mat.sky; r.render(GFX.fsScene, GFX.fsCam);
    // snapshot of the opaque scene for refraction and reflections
    const copy = this.targets.get('copy', w, h, {});
    this.copyUni.tColor.value = gb.textures[0]; this.copyUni.tDepth.value = gb.depthTexture;
    GFX.pass(this.mat.copy, copy);
    this.uniforms.tSceneCopy.value = copy.texture;
    r.setRenderTarget(gb);
    if (this.beforeTrans) this.beforeTrans(ctx, gb, copy);
    r.setRenderTarget(gb);
    this.drawRoot(ctx.world.scenes[2], this.mat.trans, cam);
    if (ctx.sprites && ctx.sprites.n) this.drawRoot(ctx.sprites.scene, this.mat.sprite, cam);
    if (ctx.glows && ctx.glows.n) this.drawRoot(ctx.glows.scene, this.mat.spriteAdd, cam);
    this.uniforms.tSceneCopy.value = null;
    this.post(ctx, gb, out, copy);
    return gb;
  }
  post(ctx, gb, out) {
    if (!this.blitMat) { this.blitU = { tColor: uni(null) }; this.blitMat = fsMat(BLIT_FS, this.blitU); }
    this.blitU.tColor.value = gb.textures[0];
    GFX.pass(this.blitMat, out);
  }
  dispose() { this.targets.dispose(); }
}

// ---- transitions and composites ---------------------------------------------------------------
const COMPOSITE_FS = `
uniform sampler2D tA, tB, tDepthA, tDepthB; uniform vec3 uOrigin, uCam; uniform float uRadius, uMode, uClock, uFar;
uniform mat4 uInvVP; out vec4 o;
vec3 worldAt(vec2 uv, float d){ vec4 p = uInvVP * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
vec3 spectrum(float t){ return sat(vec3(1.5 - abs(t * 4.0 - 1.0), 1.5 - abs(t * 4.0 - 2.0), 1.5 - abs(t * 4.0 - 3.0))); }
void main(){
  float db = texture(tDepthB, vUv).r;
  vec3 wp = worldAt(vUv, min(db, 0.99999));
  vec3 rd = normalize(wp - uCam);
  float dist = length(wp - uOrigin);
  if (db >= 0.99999) dist = uFar * (0.72 + 0.28 * sat(rd.y * 1.6 + 0.1));
  if (uMode > 1.5 && uMode < 2.5) { // Block Flip: nearest of the two geometry passes wins
    float da = texture(tDepthA, vUv).r;
    bool useB = db < da || (db >= 0.99999 && da >= 0.99999 && dist < uRadius);
    o = vec4((useB ? texture(tB, vUv) : texture(tA, vUv)).rgb, 1.0); return;
  }
  if (uMode > 2.5) { // Prism Lantern: a standing bubble of another Lens
    bool inside = db < 0.99999 && dist < uRadius;
    vec3 col = (inside ? texture(tB, vUv) : texture(tA, vUv)).rgb;
    vec3 oc = uCam - uOrigin; float b = dot(oc, rd), c = dot(oc, oc) - uRadius * uRadius, h = b * b - c;
    if (h > 0.0) { float t = -b - sqrt(h); if (t < 0.0) t = -b + sqrt(h); float sceneT = db >= 0.99999 ? 1e6 : length(wp - uCam);
      if (t > 0.0 && t < sceneT) { vec3 n = normalize(uCam + rd * t - uOrigin); float fres = pow(1.0 - abs(dot(n, rd)), 3.0); col += spectrum(fract(n.y * 1.7 + n.x * 0.9 + uClock * 0.08)) * (fres * 0.42 + 0.012); } }
    float edge = db < 0.99999 ? exp(-abs(dist - uRadius) * 5.0) : 0.0;
    col += spectrum(fract((wp.x + wp.z) * 0.13 + uClock * 0.2)) * edge * 0.6;
    o = vec4(col, 1.0); return;
  }
  // Prism Sweep: new Lens inside the expanding sphere, a refractive rainbow rim where they meet
  float width = 0.6 + uRadius * 0.045;
  float k = (dist - uRadius) / width;
  float rim = exp(-k * k * 1.6);
  vec2 toC = normalize(vUv - 0.5 + 1e-4);
  vec2 off = toC * rim * 0.016;
  vec3 col;
  if (abs(k) < 2.5) {
    vec3 a = vec3(texture(tA, vUv + off * 1.5).r, texture(tA, vUv + off * 0.8).g, texture(tA, vUv + off * 0.2).b);
    vec3 bb = vec3(texture(tB, vUv - off * 0.2).r, texture(tB, vUv - off * 0.8).g, texture(tB, vUv - off * 1.5).b);
    col = mix(bb, a, smoothstep(-0.18, 0.18, k));
  } else col = k < 0.0 ? texture(tB, vUv).rgb : texture(tA, vUv).rgb;
  vec3 hue = spectrum(sat(0.5 + k * 0.42));
  float caustic = exp(-k * k * 26.0);
  float shimmer = 0.75 + 0.25 * sin(wp.x * 2.3 + wp.y * 3.1 + wp.z * 1.9 + uClock * 17.0);
  col = mix(col, col * 0.55 + hue * 0.75, rim * 0.62 * shimmer);
  col += vec3(1.0, 0.97, 0.92) * caustic * 0.75 * shimmer;
  o = vec4(col, 1.0);
}`;

const WEDGE_FS = `
uniform sampler2D tA; uniform float uIndex, uCount, uSpin, uOpen, uAspect, uLabelOn; out vec4 o;
void main(){
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float a = fract((atan(p.y, p.x) + uSpin) / 6.2831853);
  float w = a * uCount;
  float idx = floor(w);
  if (abs(idx - uIndex) > 0.25) discard;
  float r = length(p);
  // wedges slide apart slightly while the split is open, then snap shut
  float mid = (idx + 0.5) / uCount * 6.2831853 - uSpin;
  vec2 push = vec2(cos(mid), sin(mid)) * uOpen * 0.035;
  vec2 uv = vUv - push * vec2(1.0 / uAspect, 1.0) * smoothstep(0.0, 0.2, r);
  vec3 col = texture(tA, uv).rgb;
  float f = fract(w); float edge = min(f, 1.0 - f) * r * 6.2831853 / uCount;
  float line = (1.0 - smoothstep(0.0015, 0.004, edge)) * uOpen;
  vec3 hue = 0.6 + 0.4 * cos(6.2831853 * (a + vec3(0.0, 0.33, 0.67)));
  col = mix(col, mix(hue, vec3(1.0), 0.55), line);
  o = vec4(col, 1.0);
}`;

const COMPOSER = {
  init() {
    this.u = { tA: uni(null), tB: uni(null), tDepthA: uni(null), tDepthB: uni(null), uOrigin: uni(new THREE.Vector3()), uCam: U.uCamPos, uRadius: uni(0), uMode: uni(1), uClock: uni(0), uFar: uni(200), uInvVP: U.uInvViewProj };
    this.mat = fsMat(COMPOSITE_FS, this.u);
    this.wu = { tA: uni(null), uIndex: uni(0), uCount: uni(12), uSpin: uni(0), uOpen: uni(0), uAspect: uni(1.78), uLabelOn: uni(0) };
    this.wedge = fsMat(WEDGE_FS, this.wu);
    this.targets = new TargetSet();
  },
  // render two Lenses and merge them: mode 1 Prism Sweep, 2 Block Flip, 3 Prism Lantern bubble
  pair(ctx, a, b, mode, origin, radius, out) {
    const ta = this.targets.get('a', ctx.w, ctx.h, { type: THREE.UnsignedByteType });
    const tb = this.targets.get('b', ctx.w, ctx.h, { type: THREE.UnsignedByteType });
    if (mode === 2) { U.uFlip.value.set(origin.x, origin.y, origin.z, radius); U.uFlipMode.value = 1; }
    const ga = a.render(ctx, ta);
    if (mode === 2) U.uFlipMode.value = 2;
    const gb = b.render(ctx, tb);
    U.uFlipMode.value = 0;
    const u = this.u;
    u.tA.value = ta.texture; u.tB.value = tb.texture; u.tDepthA.value = ga.depthTexture; u.tDepthB.value = gb.depthTexture;
    u.uOrigin.value.copy(origin); u.uRadius.value = radius; u.uMode.value = mode; u.uClock.value = ctx.time; u.uFar.value = U.uRenderDist.value * 1.15;
    GFX.pass(this.mat, out);
  },
  // Prism Split: one frame of the same moment through many Lenses, as rotating wedges
  split(ctx, lenses, spin, open, out) {
    const t = this.targets.get('w', ctx.w, ctx.h, { type: THREE.UnsignedByteType });
    const acc = this.targets.get('acc', ctx.w, ctx.h, { type: THREE.UnsignedByteType });
    GFX.r.setRenderTarget(acc); GFX.r.clear(true, false, false);
    lenses.forEach((lens, i) => {
      lens.render(ctx, t);
      this.wu.tA.value = t.texture; this.wu.uIndex.value = i; this.wu.uCount.value = lenses.length; this.wu.uSpin.value = spin; this.wu.uOpen.value = open; this.wu.uAspect.value = ctx.w / ctx.h;
      GFX.pass(this.wedge, acc);
    });
    if (!this.blit) { this.bu = { tColor: uni(null) }; this.blit = fsMat(BLIT_FS, this.bu); }
    this.bu.tColor.value = acc.texture;
    GFX.pass(this.blit, out);
  },
};
