// People (a small skeleton posed in the vertex shader) and creatures (birds, fish, cats).
// All motion repeats exactly every 100 s so the film loops.
import { PRELUDE, NOISE, PACK, GBUFFER_OUT, VS_HEAD, WEDGE_DATA, FADE } from './common.js';

export const PEOPLE_VS = PRELUDE + VS_HEAD + /* glsl */`
in vec3 position;
in vec3 normal;
in float aBone;
in float aPart;
in float aAcc;
in vec4 iA;   // x, y, z, heading
in vec4 iB;   // path kind, length/radius, cycles per loop, phase
in vec4 iC;   // pose, scale, accessory mask, seed
in vec3 instanceColor; // shirt
in vec3 iPants;
uniform vec2 uFade;
uniform vec2 uNear;
out vec3 vN;
out vec3 vColor;
out vec3 vObj;
out vec3 vRest;
flat out float vPart;
out float vViewDist;
out float vFadeF;

mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1, 0, 0, 0, c, s, 0, -s, c); }
mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }
mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0, -s, c, 0, 0, 0, 1); }

float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }

void main() {
  float pose = iC.x, scale = iC.y, mask = iC.z, seed = iC.w;
  float t = uTime;
  float L = t / 100.0;
  // ---- path ----
  vec3 base = iA.xyz;
  float heading = iA.w;
  float dist = 0.0;
  int kind = int(iB.x + 0.5);
  float len = iB.y, cyc = iB.z, ph = iB.w;
  if (kind == 1) { // there and back
    float u = fract(L * cyc + ph);
    float s = len * (u < 0.5 ? u * 2.0 : 2.0 - u * 2.0);
    base.x += sin(heading) * s; base.z += cos(heading) * s;
    dist = len * 2.0 * (L * cyc + ph);
    heading += PI * (smoothstep(0.485, 0.515, u) + smoothstep(0.985, 1.015, u) + smoothstep(-0.015, 0.015, u) - 1.0);
  } else if (kind == 2) { // circle
    float a = TAU * (L * cyc + ph);
    base.x += cos(a) * len; base.z += sin(a) * len;
    heading = -a;
    dist = abs(a) * len;
  } else if (kind == 3) { // carried along a slope (escalator), wraps at the ends
    float u = fract(L * cyc + ph);
    base.x += sin(heading) * len * u; base.z += cos(heading) * len * u;
    base.y -= len * u * 0.46;
  }

  // ---- pose ----
  float gait = dist / 1.42 * TAU + seed * 6.28;
  float bendS = 0.0, twist = 0.0, headYaw = 0.0, headPitch = 0.0, bob = 0.0, rootY = 0.0, rootYaw = 0.0;
  float shL = 0.04, shR = 0.04, abL = 0.07, abR = 0.07, elL = 0.18, elR = 0.18;
  float hpL = 0.0, hpR = 0.0, knL = 0.0, knR = 0.0, spreadL = 0.02, spreadR = 0.02;
  float w = TAU * L;
  float s1 = sin(w * 7.0 + seed * 40.0), s2 = sin(w * 11.0 + seed * 23.0);
  int P = int(pose + 0.5);
  if (P == 0 || P == 4 || P == 13 || P == 6 || P == 15) { // walking, jogging
    float run = P == 4 ? 1.0 : 0.0;
    if (run > 0.5) gait = dist / 2.2 * TAU + seed * 6.28;
    float sg = sin(gait), cg = cos(gait);
    float amp = mix(0.46, 0.8, run);
    hpL = sg * amp; hpR = -sg * amp;
    knL = max(0.0, cg) * mix(0.85, 1.5, run) + 0.06; knR = max(0.0, -cg) * mix(0.85, 1.5, run) + 0.06;
    shL = -sg * mix(0.36, 0.85, run); shR = sg * mix(0.36, 0.85, run);
    elL = mix(0.3, 1.5, run) + max(0.0, -sg) * 0.3; elR = mix(0.3, 1.5, run) + max(0.0, sg) * 0.3;
    bob = abs(cg) * mix(0.028, 0.07, run);
    bendS = mix(0.03, 0.2, run);
    twist = sg * 0.06;
    if (P == 13) { shR = 0.5; elR = 1.75; abR = 0.05; }       // umbrella held up
    if (P == 6) { shL = 0.75; shR = 0.75; elL = 0.45; elR = 0.45; bendS = 0.2; }
    if (P == 15) { shL = 0.9; shR = 0.9; elL = 1.7; elR = 1.7; }
  } else if (P == 1 || P == 16) { // standing about
    headYaw = s1 * 0.5; shL = 0.05 + s2 * 0.03; shR = 0.05 - s2 * 0.03; twist = s1 * 0.05;
    if (h1(seed + 3.0) < 0.3) { shR = 0.35; elR = 1.5 + s2 * 0.25; abR = 0.12; }  // gesturing
    if (h1(seed + 5.0) < 0.2) { shL = 0.3; elL = 2.0; shR = 0.3; elR = 2.0; abL = -0.12; abR = -0.12; } // arms folded
    if (P == 16) { shL = 2.5; elL = 0.5; abL = 0.2; }
  } else if (P == 2 || P == 9 || P == 11 || P == 17) { // seated
    rootY = -0.42; hpL = 1.52; hpR = 1.52; knL = 1.5; knR = 1.5; spreadL = 0.09; spreadR = 0.09;
    shL = 0.35; shR = 0.35; elL = 1.05; elR = 1.05; headYaw = s1 * 0.4;
    if (P == 11) { // eating with chopsticks
      float e = smoothstep(0.1, 0.8, sin(w * 33.0 + seed * 30.0));
      shR = 0.45 + e * 0.35; elR = 1.2 + e * 0.95; bendS = 0.16 + e * 0.08; headPitch = 0.18;
      shL = 0.55; elL = 1.35;
    }
    if (P == 9) { // erhu: bow arm saws, the other fingers the neck
      float b = sin(w * 90.0 + seed * 9.0);
      shL = 0.75; elL = 1.7; abL = 0.15; shR = 0.5 + b * 0.16; elR = 1.35 - b * 0.38; headPitch = 0.12; headYaw = s1 * 0.12; bendS = 0.05 + sin(w * 20.0) * 0.04;
    }
    if (P == 17) { headPitch = 0.35; bendS = 0.18; shL = 0.5; shR = 0.5; }
  } else if (P == 3) { // tai chi: everyone moves together, slowly
    float a = w * 8.0, b = w * 4.0;
    float sa = sin(a), ca = cos(a), sb = sin(b);
    rootY = -0.11 - 0.05 * sin(a * 2.0);
    hpL = 0.34 + 0.12 * sa; hpR = 0.34 - 0.12 * sa; knL = 0.62 + 0.18 * sa; knR = 0.62 - 0.18 * sa;
    spreadL = 0.24; spreadR = 0.24;
    shL = 1.05 + 0.5 * sa; shR = 1.05 - 0.5 * sa; abL = 0.35 + 0.4 * ca; abR = 0.35 - 0.4 * ca;
    elL = 0.75 - 0.35 * ca; elR = 0.75 + 0.35 * ca;
    rootYaw = sb * 0.55; headYaw = sb * 0.15;
  } else if (P == 5) { // sweeping
    float a = sin(w * 55.0 + seed * 9.0);
    bendS = 0.3; shL = 0.55 + a * 0.25; shR = 0.85 + a * 0.3; elL = 0.9; elR = 0.4; twist = a * 0.3; headPitch = 0.3;
    hpL = 0.12; knL = 0.14; hpR = -0.1;
  } else if (P == 7) { // working at a counter
    float a = sin(w * 77.0 + seed * 20.0), b = sin(w * 61.0 + seed * 11.0);
    shL = 0.5 + a * 0.18; shR = 0.55 + b * 0.22; elL = 1.15 + b * 0.3; elR = 1.1 + a * 0.35; bendS = 0.14; headPitch = 0.3; headYaw = s1 * 0.25;
  } else if (P == 8) { // photographing the view
    shL = 1.35; shR = 1.35; elL = 0.9; elR = 0.9; abL = -0.12; abR = -0.12; headPitch = -0.05; twist = s1 * 0.12;
  } else if (P == 10) { // basketball
    float a = fract(L * 37.0 + seed);
    float jump = a < 0.32 ? sin(a / 0.32 * PI) : 0.0;
    bob = jump * 0.45;
    float dr = sin(w * 160.0 + seed * 30.0);
    shR = 0.45 + dr * 0.25 + jump * 2.0; elR = 0.7 + dr * 0.4; shL = 0.35 + jump * 2.2; elL = 0.6; abL = 0.35; abR = 0.2;
    float step_ = sin(w * 120.0 + seed * 7.0);
    hpL = 0.28 + step_ * 0.35 * (1.0 - jump); hpR = 0.15 - step_ * 0.35 * (1.0 - jump); knL = 0.55 * (1.0 - jump); knR = 0.45 * (1.0 - jump);
    bendS = 0.22 * (1.0 - jump); spreadL = 0.1; spreadR = 0.1;
  } else if (P == 12) { // leaning on a railing
    bendS = 0.34; shL = 0.95; shR = 0.95; elL = 1.0; elR = 1.0; abL = -0.08; abR = -0.08; headYaw = s1 * 0.4; headPitch = -0.15; hpL = -0.05; hpR = 0.12; knR = 0.2;
  } else if (P == 14) { // kneading dough
    float a = sin(w * 65.0 + seed * 9.0);
    bendS = 0.28 + a * 0.06; shL = 0.75 + a * 0.3; shR = 0.75 + a * 0.3; elL = 0.45 - a * 0.25; elR = 0.45 - a * 0.25; headPitch = 0.32;
  }

  // ---- skeleton ----
  vec3 p = position;
  vec3 n = normal;
  int b = int(aBone + 0.5);
  if (b >= 7) { // legs
    bool left = b <= 8;
    float sx = left ? 0.095 : -0.095;
    float hp = left ? hpL : hpR, kn = left ? knL : knR, sp = left ? spreadL : -spreadR;
    if (b == 8 || b == 10) {
      vec3 knee = vec3(sx, 0.50, 0.0);
      mat3 R = rx(kn);
      p = R * (p - knee) + knee; n = R * n;
    }
    vec3 hip = vec3(sx, 0.92, 0.0);
    mat3 H = rz(sp) * rx(-hp);
    p = H * (p - hip) + hip; n = H * n;
  } else if (b >= 3) { // arms
    bool left = b <= 4;
    float sx = left ? 0.205 : -0.205;
    float sh = left ? shL : shR, el = left ? elL : elR, ab = left ? abL : -abR;
    if (b == 4 || b == 6) {
      vec3 elbow = vec3(sx * 1.1, 1.13, 0.0);
      mat3 R = rx(-el);
      p = R * (p - elbow) + elbow; n = R * n;
    }
    vec3 shoulder = vec3(sx, 1.42, 0.0);
    mat3 S = rz(ab) * rx(-sh);
    p = S * (p - shoulder) + shoulder; n = S * n;
  } else if (b == 2) { // head
    vec3 neck = vec3(0.0, 1.5, 0.0);
    mat3 H = ry(headYaw) * rx(headPitch);
    p = H * (p - neck) + neck; n = H * n;
  }
  if (b >= 1 && b <= 6) { // spine bend and twist
    vec3 waist = vec3(0.0, 0.98, 0.0);
    mat3 S = ry(twist) * rx(bendS);
    p = S * (p - waist) + waist; n = S * n;
  }

  // ---- accessories toggle ----
  bool hide = false;
  if (aAcc >= 0.0) hide = mod(floor(mask / pow(2.0, aAcc)), 2.0) < 0.5;
  // things that stay upright or on the ground regardless of the arm
  int acc = int(aAcc + 0.5);
  if (aAcc >= 0.0 && acc == 0) { p = position; n = normal; p = ry(twist) * p; }                 // umbrella
  if (aAcc >= 0.0 && acc == 11) { float a = abs(sin(w * 80.0 + seed * 30.0)); p = position + vec3(0.0, a * 0.8, 0.0); n = normal; } // ball
  if (aAcc >= 0.0 && (acc == 13 || acc == 15)) { p = position; n = normal; }                    // cart, stool

  p.y += rootY * (acc == 15 && aAcc >= 0.0 ? 0.0 : 1.0) + bob;
  p = ry(rootYaw) * p; n = ry(rootYaw) * n;
  float widthK = 0.92 + 0.2 * h1(seed + 9.0);
  p *= vec3(scale * widthK, scale, scale * widthK);
  p = ry(heading) * p; n = ry(heading) * n;
  p += base;

  // ---- colours ----
  int part = int(aPart + 0.5);
  vec3 skin = mix(vec3(0.86, 0.64, 0.48), vec3(0.62, 0.43, 0.3), h1(seed + 1.0));
  vec3 hair = h1(seed + 2.0) < 0.82 ? vec3(0.07, 0.055, 0.05) : h1(seed + 2.0) < 0.93 ? vec3(0.22, 0.13, 0.08) : vec3(0.72, 0.72, 0.7);
  vec3 c = skin;
  if (part == 1) c = instanceColor;
  else if (part == 2) c = iPants;
  else if (part == 3) c = h1(seed + 4.0) < 0.7 ? vec3(0.08) : vec3(0.82);
  else if (part == 4) c = hair;
  else if (part == 5) { // umbrella canopy
    float u = h1(seed + 6.0);
    c = u < 0.34 ? vec3(0.09, 0.09, 0.1) : u < 0.52 ? vec3(0.78, 0.1, 0.08) : u < 0.66 ? vec3(0.08, 0.25, 0.6) : u < 0.78 ? vec3(0.93, 0.72, 0.08) : u < 0.9 ? vec3(0.85, 0.86, 0.88) : vec3(0.1, 0.52, 0.45);
  }
  else if (part == 6) c = vec3(0.7, 0.56, 0.3);   // straw
  else if (part == 7) c = h1(seed + 8.0) < 0.6 ? vec3(0.98, 0.72, 0.05) : vec3(0.92);  // hard hat
  else if (part == 8) c = h1(seed + 11.0) < 0.5 ? vec3(0.96, 0.42, 0.04) : vec3(0.75, 0.9, 0.1); // hi-vis
  else if (part == 9) c = vec3(h1(seed + 12.0), h1(seed + 13.0) * 0.6, h1(seed + 14.0)) * 0.7 + 0.08; // bags
  else if (part == 10) c = vec3(0.45, 0.3, 0.16);  // wood
  else if (part == 11) c = vec3(0.86, 0.86, 0.84); // apron/white
  else if (part == 12) c = vec3(0.78, 0.36, 0.08); // ball
  else if (part == 13) c = vec3(0.05);             // dark metal
  else if (part == 14) c = vec3(0.55, 0.58, 0.6);  // steel
  else if (part == 15) c = h1(seed + 7.0) < 0.42 ? instanceColor : skin;   // sleeves
  else if (part == 16) c = h1(seed + 15.0) < 0.16 ? skin : iPants;          // shorts
  vColor = c;
  vPart = aPart;
  vObj = p;
  vRest = position;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vN = mat3(modelMatrix) * n;
  vec4 mv = viewMatrix * wp;
  vViewDist = -mv.z;
  vec3 wo = (modelMatrix * vec4(base, 1.0)).xyz;
  float d = distance(wo, uCamPos);
  vFadeF = 1.0;
  if (uFade.y > 0.0) vFadeF = 1.0 - smoothstep(uFade.x, uFade.y, d);
  if (uNear.y > 0.0) vFadeF *= step((uNear.x + uNear.y) * 0.5, d);
  if (uNear.y < 0.0) vFadeF *= step(d, -(uNear.x + uNear.y) * 0.5);
  gl_Position = projectionMatrix * mv;
  if (hide || vFadeF <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const PEOPLE_FS = PRELUDE + /* glsl */`
uniform int uWedge;
in vec3 vN;
in vec3 vColor;
in vec3 vObj;
in vec3 vRest;
flat in float vPart;
in float vViewDist;
in float vFadeF;
` + WEDGE_DATA + NOISE + PACK + GBUFFER_OUT + FADE + /* glsl */`
void main() {
  if (vFadeF < 0.999 && vFadeF <= ign(gl_FragCoord.xy)) discard;
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 albedo = toLinear(vColor);
  int part = int(vPart + 0.5);
  float rough = 0.85;
  int mc = 0;
  if (part == 0) {
    rough = 0.55; mc = 4;
    // a face: brows, eyes, lips and a little colour, painted on the front of the head
    if (vRest.y > 1.53 && vRest.y < 1.7 && vRest.z > 0.055) {
      vec2 q = vec2(abs(vRest.x), vRest.y);
      float fw = max(0.0015, length(fwidth(vRest.xy)));
      float near = 1.0 - smoothstep(0.006, 0.02, fw);
      float eye = 1.0 - smoothstep(-fw, fw, length((q - vec2(0.031, 1.628)) / vec2(1.0, 0.55)) - 0.0105);
      float brow = 1.0 - smoothstep(-fw, fw, max(abs(q.x - 0.033) - 0.019, abs(q.y - 1.649 + (q.x - 0.033) * (q.x - 0.033) * 9.0) - 0.0035));
      float lips = 1.0 - smoothstep(-fw, fw, length((q - vec2(0.0, 1.566)) / vec2(1.0, 0.27)) - 0.024);
      float cheek = exp(-dot(q - vec2(0.045, 1.595), q - vec2(0.045, 1.595)) * 1400.0);
      albedo *= mix(vec3(1.0), vec3(1.08, 0.86, 0.84), cheek * near);
      albedo = mix(albedo, albedo * vec3(0.62, 0.34, 0.32), lips * near);
      albedo = mix(albedo, vec3(0.045, 0.03, 0.022), max(eye, brow * 0.85) * near);
    }
  }
  if (part == 4) rough = 0.45;
  if (part == 1 || part == 2) albedo *= 0.86 + 0.28 * noiseT(vec2(vObj.x + vObj.z, vObj.y) * 2.3).g;
  if (part == 5) rough = 0.3;
  vec3 emissive = vec3(0.0);
  if (part == 8) emissive = albedo * 0.06 * (1.0 - WD(14, uWedge).z);
  float wet = WD(9, uWedge).z;
  if (wet > 0.5) rough *= 0.6;
  writeG(albedo, rough, N, 0.0, uWedge, mc, emissive, 0.0);
}
`;

export const CREATURE_VS = PRELUDE + VS_HEAD + /* glsl */`
in vec3 position;
in vec3 normal;
in vec3 color;
in float aWing;   // -1 / 1 wing sides, 2 tail, 3 head
in vec4 iA;       // centre x, y, z, heading
in vec4 iB;       // radius x, radius z, cycles per loop, phase
in vec4 iC;       // scale, flaps per loop, kind, seed
uniform vec2 uFade;
out vec3 vN;
out vec3 vColor;
out float vViewDist;
out float vFadeF;
mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }
mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0, -s, c, 0, 0, 0, 1); }
void main() {
  float L = uTime / 100.0;
  vec3 p = position * iC.x;
  vec3 n = normal;
  int kind = int(iC.z + 0.5);
  float seed = iC.w;
  vec3 base = iA.xyz;
  float heading = iA.w;
  float a = TAU * (L * iB.z + iB.w);
  if (kind == 0) { // soaring kite / gliding bird on an ellipse, banking into the turn
    float c = cos(a), s = sin(a);
    vec2 e = vec2(c * iB.x, s * iB.y);
    mat3 R = ry(iA.w);
    base += R * vec3(e.x, 0.0, e.y);
    base.y += sin(a * 2.0 + seed * 9.0) * 6.0;
    vec3 vel = R * vec3(-s * iB.x, 0.0, c * iB.y) * sign(iB.z + 0.0001);
    heading = atan(vel.x, vel.z);
    float flapPhase = TAU * L * iC.y + seed * 20.0;
    float burst = smoothstep(0.2, 0.9, sin(a * 3.0 + seed * 11.0));
    float flap = sin(flapPhase) * 0.55 * burst + 0.12;
    if (abs(aWing) == 1.0) { mat3 F = rz(flap * aWing); p = F * p; n = F * n; }
    mat3 bank = rz(0.28 * sign(iB.z + 0.0001));
    p = bank * p; n = bank * n;
  } else if (kind == 1) { // fish on a lazy loop, tail swinging
    float c = cos(a), s = sin(a);
    mat3 R = ry(iA.w);
    base += R * vec3(c * iB.x, sin(a * 3.0) * 0.8, s * iB.y);
    vec3 vel = R * vec3(-s * iB.x, 0.0, c * iB.y) * sign(iB.z + 0.0001);
    heading = atan(vel.x, vel.z);
    float wig = sin(TAU * L * iC.y + seed * 30.0 + position.z * 6.0);
    p.x += wig * 0.08 * iC.x * smoothstep(0.1, -0.5, position.z);
  } else if (kind == 2) { // perched: look about, now and then peck or preen
    float peck = smoothstep(0.86, 1.0, sin(TAU * L * (3.0 + floor(seed * 4.0)) + seed * 40.0));
    if (aWing == 3.0) { p.y -= peck * 0.16 * iC.x; p.z += peck * 0.05 * iC.x; }
    if (abs(aWing) == 1.0) {
      // wings folded: drawn in against the body, tips lying back past the tail
      float out_ = max(0.0, abs(position.x) - 0.06) * iC.x;
      p.x -= sign(position.x) * out_ * 0.9;
      p.z -= out_ * 0.42;
      p.y -= min(out_, 0.5 * iC.x) * 0.16 + 0.015;
    }
    heading += sin(TAU * L * 5.0 + seed * 13.0) * 0.25;
  } else if (kind == 3) { // sparrows hopping
    float u = fract(L * iB.z + iB.w);
    vec2 off = vec2(cos(TAU * u), sin(TAU * u * 2.0)) * iB.xy;
    base.x += off.x; base.z += off.y;
    base.y += abs(sin(u * TAU * 40.0)) * 0.07;
    heading = atan(-sin(TAU * u) * iB.x, cos(TAU * u * 2.0) * 2.0 * iB.y);
    if (aWing == 3.0) p.y -= smoothstep(0.3, 0.9, sin(u * TAU * 130.0)) * 0.03;
  } else if (kind == 4) { // a sleeping cat breathes
    p.y *= 1.0 + 0.035 * sin(TAU * L * 25.0 + seed);
    if (aWing == 2.0) p.x += sin(TAU * L * 7.0 + seed) * 0.02 * smoothstep(-0.1, -0.3, position.z);
  }
  p = ry(heading) * p; n = ry(heading) * n;
  p += base;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vN = mat3(modelMatrix) * n;
  vColor = color;
  vec4 mv = viewMatrix * wp;
  vViewDist = -mv.z;
  float d = distance(wp.xyz, uCamPos);
  vFadeF = 1.0;
  if (uFade.y > 0.0) vFadeF = 1.0 - smoothstep(uFade.x, uFade.y, d);
  gl_Position = projectionMatrix * mv;
  if (vFadeF <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const CREATURE_FS = PRELUDE + /* glsl */`
uniform int uWedge;
in vec3 vN;
in vec3 vColor;
in float vViewDist;
in float vFadeF;
` + WEDGE_DATA + NOISE + PACK + GBUFFER_OUT + FADE + /* glsl */`
void main() {
  if (vFadeF < 0.999 && vFadeF <= ign(gl_FragCoord.xy)) discard;
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  writeG(toLinear(vColor), 0.7, N, 0.0, uWedge, 0, vec3(0.0), 0.0);
}
`;
