// Vertex-shader rigs for people, four-legged animals, birds and swimmers.
// Models face +x. Instance data: iPos(xyz,yaw) iScale(scale,seed) iTint(rgb, action*16+phase).
import * as THREE from 'three';
import { uniforms, G } from './uniforms.js';
import { PROP_FRAG, PROP_DEPTH_FRAG, WEDGE_PUSH } from './props.js';

const HEAD = /* glsl */ `
uniform float uTime;
uniform vec3 uViewPos;
uniform vec4 uLod;
${WEDGE_PUSH}
attribute vec4 aColor;
attribute vec4 aMat;
attribute vec4 iPos;
attribute vec4 iScale;
attribute vec4 iTint;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vMat;
varying vec3 vObj;
varying float vSeed;
varying vec2 vFade;

float h11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
void rotZ(inout vec3 p, inout vec3 n, vec3 pv, float a){
  float c = cos(a), s = sin(a);
  vec3 q = p - pv;
  p = pv + vec3(c*q.x - s*q.y, s*q.x + c*q.y, q.z);
  n = vec3(c*n.x - s*n.y, s*n.x + c*n.y, n.z);
}
void rotX(inout vec3 p, inout vec3 n, vec3 pv, float a){
  float c = cos(a), s = sin(a);
  vec3 q = p - pv;
  p = pv + vec3(q.x, c*q.y - s*q.z, s*q.y + c*q.z);
  n = vec3(n.x, c*n.y - s*n.z, s*n.y + c*n.z);
}
void rotY_(inout vec3 p, inout vec3 n, vec3 pv, float a){
  float c = cos(a), s = sin(a);
  vec3 q = p - pv;
  p = pv + vec3(c*q.x + s*q.z, q.y, -s*q.x + c*q.z);
  n = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z);
}
void place(vec3 p, vec3 n){
  p *= iScale.xyz;
  float cy = cos(iPos.w), sy = sin(iPos.w);
  mat3 R = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  p = R*p; n = R*n;
  vec3 origin = iPos.xyz + wedgePush(iPos.xz);
  p += origin;
  vW = p; vN = n;
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
  vFade = vec2(1.0);
  #ifdef LODFADE
  float d = distance(uViewPos, origin);
  vFade = vec2(uLod.y > 0.0 ? clamp((d - uLod.x)/max(uLod.y - uLod.x, 1e-3), 0.0, 1.0) : 1.0, clamp((d - uLod.z)/max(uLod.w - uLod.z, 1e-3), 0.0, 1.0));
  if (vFade.x <= 0.0 || vFade.y >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #endif
}
`;

const HUMAN_VERT = /* glsl */ `
${HEAD}
vec3 skinTone(float k){
  if (k < 0.2) return vec3(0.62, 0.36, 0.22);
  if (k < 0.4) return vec3(0.44, 0.23, 0.12);
  if (k < 0.6) return vec3(0.27, 0.125, 0.062);
  if (k < 0.8) return vec3(0.115, 0.052, 0.028);
  return vec3(0.075, 0.034, 0.020);
}
vec3 clothTone(float k){
  float i = floor(k*10.0);
  if (i < 1.0) return vec3(0.015, 0.018, 0.028);
  if (i < 2.0) return vec3(0.035, 0.065, 0.16);
  if (i < 3.0) return vec3(0.28, 0.20, 0.11);
  if (i < 4.0) return vec3(0.10, 0.11, 0.12);
  if (i < 5.0) return vec3(0.055, 0.040, 0.030);
  if (i < 6.0) return vec3(0.50, 0.46, 0.38);
  if (i < 7.0) return vec3(0.020, 0.10, 0.09);
  if (i < 8.0) return vec3(0.22, 0.045, 0.030);
  if (i < 9.0) return vec3(0.025, 0.030, 0.045);
  return vec3(0.14, 0.20, 0.30);
}
void main(){
  vec3 p = position, n = normal;
  int bone = int(aColor.a + 0.5);
  bool cloth = bone == 10;
  bool draped = bone >= 16;
  if (cloth) bone = 0;
  if (draped) bone -= 10;
  float action = floor(iTint.w/16.0);
  float ph = iTint.w - action*16.0;
  float seed = iScale.w;
  float region = floor(seed);
  float rnd = fract(seed);
  vMat = vec4(aMat.x, 0.0, aMat.z/255.0, aMat.w/255.0);
  vec3 col = (aColor.rgb/255.0)*(aColor.rgb/255.0);
  int ch = int(aMat.y/255.0*10.0 + 0.5);
  float skinK = rnd;
  // regional complexions
  if (region < 0.5) skinK = rnd*0.38;                       // Japan
  else if (region < 1.5) skinK = 0.2 + rnd*0.4;             // Egypt
  else if (region < 2.5) skinK = rnd*0.22;                  // Iceland
  else if (region < 4.5) skinK = rnd*0.9;                   // Brazil, US
  else if (region < 5.5) skinK = 0.25 + rnd*0.42;           // India
  else if (region < 6.5) skinK = rnd*0.55;                  // Australia
  else skinK = 0.62 + rnd*0.38;                             // Kenya
  if (ch == 1) col = skinTone(skinK);
  else if (ch == 2) col *= iTint.rgb;
  else if (ch == 3) col = clothTone(h11(rnd*91.3 + 2.0));
  else if (ch == 4) col = skinK < 0.35 && h11(rnd*7.7) > 0.7 ? vec3(0.28, 0.16, 0.05) : vec3(0.012, 0.009, 0.008);
  else if (ch == 5) col *= clothTone(h11(rnd*17.9 + 5.0))*2.2 + 0.05;
  vColor = col;
  vUv = uv;
  vObj = position;
  vSeed = rnd;

  float s = p.z < 0.0 ? -1.0 : 1.0;           // side of this vertex
  float t = uTime + rnd*40.0;
  float hipA = 0.0, kneeA = 0.0, shA = 0.0, elA = 0.12, abd = 0.06, lean = 0.0, bob = 0.0, headY = 0.0, headP = 0.0, lie = 0.0;
  bool left = (bone == 2 || bone == 3 || bone == 6 || bone == 7);
  float sideSign = left ? -1.0 : 1.0;
  float legPh = ph + (left ? 0.0 : 3.14159);
  float armPh = ph + (left ? 3.14159 : 0.0);
  int act = int(action + 0.5);
  headY = sin(t*0.37)*0.45*step(0.2, sin(t*0.11));
  if (act == 0) {            // standing about
    shA = sin(t*0.9 + sideSign)*0.045;
    elA = 0.16 + sin(t*0.7 + sideSign*2.0)*0.07;
    lean = -0.02 + sin(t*0.53)*0.018;
    if (h11(rnd*3.1) > 0.7 && !left) { shA = 0.5 + sin(t*1.7)*0.22; elA = 1.25 + sin(t*2.3)*0.35; }   // gesturing
  } else if (act == 1 || act == 16) {   // walking / carrying
    hipA = sin(legPh)*0.46;
    kneeA = -max(0.0, sin(legPh + 1.9))*0.85 - 0.06;
    shA = sin(armPh)*0.36;
    elA = 0.2 + max(0.0, sin(armPh))*0.3;
    bob = abs(cos(ph))*0.035 - 0.02;
    lean = -0.045;
    headY *= 0.5;
    if (act == 16) { shA = 0.55; elA = 1.15; abd = 0.14; }
  } else if (act == 2) {     // running
    hipA = sin(legPh)*0.85 + 0.15;
    kneeA = -max(0.0, sin(legPh + 1.7))*1.7 - 0.2;
    shA = sin(armPh)*0.85;
    elA = 1.4;
    bob = abs(cos(ph))*0.09 - 0.04;
    lean = -0.22;
  } else if (act == 3) {     // sitting on a seat
    hipA = 1.5; kneeA = -1.45; bob = -0.44; shA = 0.42 + sin(t*0.8 + sideSign)*0.06; elA = 0.75 + sin(t*1.3)*0.1;
    lean = -0.04;
  } else if (act == 4) {     // stooped work
    float w = sin(t*1.9);
    lean = -0.74 + 0.12*w;
    hipA = 0.2*sideSign + 0.08; kneeA = -0.34;
    shA = 0.86 + 0.35*sin(t*1.9 + sideSign*0.8); elA = 0.35 + 0.2*w;
    bob = -0.07; headP = 0.72; headY = 0.0;
  } else if (act == 5) {     // waving
    if (!left) { shA = 0.25; abd = 2.45 + sin(t*6.0)*0.0; elA = 0.5 + sin(t*7.0)*0.45; }
  } else if (act == 6) {     // taking a photograph
    shA = 1.38; elA = 1.45; abd = 0.02; lean = -0.03; headY = 0.0;
    shA += sin(t*0.6)*0.05;
  } else if (act == 7) {     // paddling from a seat on a raft
    float w = t*2.6;
    hipA = 1.35; kneeA = -1.25; bob = -0.5;
    shA = 0.85 + 0.55*sin(w); elA = 0.45 + 0.4*cos(w); abd = 0.18;
    lean = -0.2 - 0.22*sin(w);
  } else if (act == 8) {     // casting a net
    float w = fract(t*0.16);
    float swing = smoothstep(0.0, 0.25, w) - smoothstep(0.25, 0.42, w);
    float haul = smoothstep(0.5, 0.65, w)*(1.0 - smoothstep(0.9, 1.0, w));
    shA = 0.55 - swing*1.1 + smoothstep(0.25, 0.42, w)*(1.0 - smoothstep(0.5, 0.7, w))*1.5 + haul*(0.2*sin(t*5.0 + sideSign));
    elA = 0.5 + haul*0.5; abd = 0.35*swing + 0.12;
    lean = -0.12 - haul*0.28 + swing*0.2;
    hipA = 0.22*sideSign; kneeA = -0.12;
  } else if (act == 9) {     // climbing
    float w = ph + (left ? 0.0 : 3.14159);
    hipA = 0.45 + 0.4*sin(w); kneeA = -0.75 - 0.35*sin(w);
    shA = 1.15 + 0.25*sin(w + 3.14159); elA = 0.5; lean = -0.32;
    bob = abs(sin(ph))*0.05;
  } else if (act == 10) {    // surfing crouch
    hipA = 0.55 + 0.25*sideSign; kneeA = -0.9; abd = 1.25 + sin(t*2.0 + sideSign)*0.2; elA = 0.25;
    lean = -0.3 + sin(t*1.3)*0.12; bob = -0.18;
  } else if (act == 11) {    // beach volleyball
    float w = fract(t*0.55);
    float jump = max(0.0, sin(w*6.28318))*step(w, 0.5);
    bob = jump*0.55 - 0.09*(1.0 - jump);
    hipA = 0.25*sideSign + 0.35*(1.0 - jump); kneeA = -0.65*(1.0 - jump) - 0.1;
    shA = 1.2 + jump*1.65; elA = 0.35; abd = 0.25; lean = -0.14;
  } else if (act == 12) {    // lying on a towel
    lie = 1.0; abd = 0.22; shA = 0.0; hipA = 0.03*sideSign; headY = 0.0;
  } else if (act == 13) {    // cross-legged on the ground
    hipA = 1.45; kneeA = -2.5; bob = -0.82; abd = 0.15;
    shA = 0.5 + sin(t*1.1 + sideSign*2.0)*0.14; elA = 0.8 + sin(t*1.7 + sideSign)*0.2; lean = -0.08;
  } else if (act == 14) {    // holding a kite line overhead
    if (!left) { shA = 2.35 + sin(t*1.3)*0.12; elA = 0.2; }
    else { shA = 1.2; elA = 1.1; }
    headP = -0.45; headY = 0.0; lean = 0.08;
  } else if (act == 15) {    // pedalling
    float w = ph + (left ? 0.0 : 3.14159);
    hipA = 1.05 + 0.38*sin(w); kneeA = -1.15 - 0.45*cos(w);
    shA = 0.95; elA = 0.2; lean = -0.42; bob = -0.08; headP = -0.2;
  }

  if (draped && (act == 1 || act == 2 || act == 16)) { hipA *= 0.46; kneeA *= 0.45; }
  if (cloth && p.y < 0.92) {
    float drop = 0.92 - p.y;
    if (act == 1 || act == 2 || act == 16) {
      // the hem is carried forward and back by the leg on that side
      float sw = sin(ph + (p.z < 0.0 ? 0.0 : 3.14159));
      p.x += sw*0.31*clamp(drop/0.85, 0.0, 1.0)*smoothstep(0.0, 0.12, abs(p.z));
    } else if (act == 3 || act == 7 || act == 15) {
      // folds along the thighs, then hangs from the knees
      if (drop < 0.45) { p.x += drop; p.y = 0.92 - drop*0.12; }
      else { p.x += 0.45 + (drop - 0.45)*0.08; p.y = 0.866 - (drop - 0.45); }
    } else if (act == 13) {
      p.x += min(drop, 0.45)*0.7; p.y = 0.92 - drop*0.16; p.z *= 1.0 + drop*1.3;
    }
  }
  // limbs
  if (bone == 7 || bone == 9) rotZ(p, n, vec3(0.0, 0.50, p.z < 0.0 ? -0.095 : 0.095), kneeA);
  if (bone >= 6 && bone <= 9) {
    rotZ(p, n, vec3(0.0, 0.92, 0.095*sideSign), hipA);
    if (act == 13) rotX(p, n, vec3(0.0, 0.92, 0.095*sideSign), -0.5*sideSign);
  }
  if (bone == 3 || bone == 5) rotZ(p, n, vec3(0.0, 1.12, 0.235*sideSign), elA);
  if (bone >= 2 && bone <= 5) {
    rotX(p, n, vec3(0.0, 1.40, 0.215*sideSign), -abd*sideSign);
    rotZ(p, n, vec3(0.0, 1.40, 0.215*sideSign), shA);
  }
  if (bone == 1) { rotY_(p, n, vec3(0.0, 1.5, 0.0), headY); rotZ(p, n, vec3(0.0, 1.5, 0.0), -headP); }
  if (bone < 6) rotZ(p, n, vec3(0.0, 0.92, 0.0), lean);
  p.y += bob;
  if (lie > 0.5) { rotZ(p, n, vec3(0.0), 1.5708); p.y += 0.14; p.x += 0.9; }
  place(p, n);
}
`;

const QUAD_VERT = /* glsl */ `
${HEAD}
uniform vec3 uPiv[12];     // 0 body, 1 neck base, 2 head base, 3 FL hip, 4 FL knee, 5 FR knee, 6 HL hip, 7 HL knee, 8 tail, 9 aux(trunk/ear)
uniform vec4 uGait;        // leg swing, knee bend, graze neck angle, bounce
uniform vec4 uStyle;       // hopper, neck bob, tail swing, lie drop
void main(){
  vec3 p = position, n = normal;
  int bone = int(aColor.a + 0.5);
  float action = floor(iTint.w/16.0);
  float ph = iTint.w - action*16.0;
  float rnd = fract(iScale.w);
  vMat = vec4(aMat.x, aMat.y/255.0, aMat.z/255.0, aMat.w/255.0);
  vColor = (aColor.rgb/255.0)*(aColor.rgb/255.0)*iTint.rgb;
  vUv = uv; vObj = position; vSeed = rnd;
  int act = int(action + 0.5);   // 0 idle 1 walk 2 run 3 graze 4 lie 5 drink 6 swim 7 wallow
  float t = uTime + rnd*40.0;
  float s = p.z < 0.0 ? -1.0 : 1.0;
  float swing = uGait.x, knee = uGait.y;
  // lateral-sequence walk; diagonal-ish gallop
  float o = 0.0;
  bool front = bone == 3 || bone == 4 || bone == 5 || bone == 6;
  bool leftLeg = bone == 3 || bone == 4 || bone == 7 || bone == 8;
  if (act == 2) o = front ? (leftLeg ? 0.0 : 0.6) : (leftLeg ? 3.3 : 3.9);
  else o = front ? (leftLeg ? 1.5708 : 4.7124) : (leftLeg ? 0.0 : 3.14159);
  if (uStyle.x > 0.5) o = front ? 0.4 : 3.3;
  float lp = ph + o;
  float hipA = 0.0, kneeA = 0.0, neckA = sin(t*0.5)*0.06, headA = sin(t*0.73)*0.07, bob = 0.0, pitch = 0.0, neckY = sin(t*0.23)*0.3, drop = 0.0;
  if (act == 1) {
    hipA = sin(lp)*swing; kneeA = max(0.0, cos(lp))*knee;
    bob = abs(sin(ph*2.0))*uGait.w*0.4;
    neckA = sin(ph*2.0)*uStyle.y; neckY *= 0.25;
  } else if (act == 2) {
    hipA = sin(lp)*swing*1.75; kneeA = max(0.0, cos(lp))*knee*1.6;
    bob = max(0.0, sin(ph))*uGait.w*2.2;
    pitch = sin(ph + 1.2)*0.07;
    neckA = sin(ph)*uStyle.y*2.0; neckY = 0.0;
    if (uStyle.x > 0.5) { bob = max(0.0, sin(ph))*uGait.w*5.0; pitch = sin(ph + 1.8)*0.2; hipA = sin(lp)*swing; }
  } else if (act == 3 || act == 5) {
    neckA = uGait.z*(0.9 + 0.1*sin(t*0.8)); headA = sin(t*3.1)*0.09; neckY = sin(t*0.31)*0.18;
    hipA = sin(t*0.4 + o)*0.04;
  } else if (act == 4) {
    drop = uStyle.w; neckA = sin(t*0.4)*0.08 + 0.05; hipA = 1.45*(front ? 1.0 : 1.0);
  } else if (act == 6) {
    hipA = sin(lp)*swing*0.8; kneeA = max(0.0, cos(lp))*knee*0.5; bob = sin(t*2.1)*0.04;
  }
  float legSide = leftLeg ? -1.0 : 1.0;
  if (bone == 4 || bone == 6) {
    vec3 k = uPiv[bone == 4 ? 4 : 5]; k.z *= bone == 4 ? 1.0 : 1.0;
    rotZ(p, n, vec3(k.x, k.y, abs(k.z)*legSide), act == 4 ? -2.8 : -kneeA);
  }
  if (bone == 8 || bone == 10) {
    vec3 k = uPiv[7];
    rotZ(p, n, vec3(k.x, k.y, abs(k.z)*legSide), act == 4 ? -2.4 : -kneeA*(uStyle.x > 0.5 ? 1.4 : 1.0));
  }
  if (bone >= 3 && bone <= 6) { vec3 hp = uPiv[3]; rotZ(p, n, vec3(hp.x, hp.y, abs(hp.z)*legSide), act == 4 ? 1.45 : hipA); }
  if (bone >= 7 && bone <= 10) { vec3 hp = uPiv[6]; rotZ(p, n, vec3(hp.x, hp.y, abs(hp.z)*legSide), act == 4 ? 1.15 : hipA); }
  if (bone == 11) { rotX(p, n, uPiv[8], sin(t*1.9)*uStyle.z); rotZ(p, n, uPiv[8], sin(t*0.9)*uStyle.z*0.4 - (act == 2 ? 0.5 : 0.0)); }
  if (bone == 12) { float k = (uPiv[9].y - p.y); p.x += sin(t*0.9 + p.y*1.7)*0.10*k; p.z += sin(t*0.63 + p.y*2.3)*0.14*k; }
  if (bone == 13) rotY_(p, n, vec3(uPiv[2].x, uPiv[2].y, 0.12*s), s*(0.22 + sin(t*2.2)*0.28)*step(0.0, sin(t*0.37)));
  if (bone == 2 || bone == 12 || bone == 13) rotZ(p, n, uPiv[2], headA - (act == 3 ? uGait.z*0.25 : 0.0));
  if (bone == 1 || bone == 2 || bone == 12 || bone == 13) {
    rotY_(p, n, uPiv[1], neckY);
    rotZ(p, n, uPiv[1], neckA);
  }
  // breathing
  if (bone == 0) p.z *= 1.0 + sin(t*1.6)*0.012;
  rotZ(p, n, uPiv[0], pitch);
  p.y += bob;
  if (act == 4) { if (bone >= 3 && bone <= 10) p.y = max(p.y - drop, 0.03); else p.y -= drop; }
  place(p, n);
}
`;

const BIRD_VERT = /* glsl */ `
${HEAD}
uniform vec4 uBird;     // flap rate, flap amplitude, shoulder half width, outer joint z
uniform vec4 uBirdPose; // hip x, y; neck root x, y
void main(){
  vec3 p = position, n = normal;
  int bone = int(aColor.a + 0.5);
  float action = floor(iTint.w/16.0);
  float ph = iTint.w - action*16.0;
  float rnd = fract(iScale.w);
  vMat = vec4(aMat.x, aMat.y/255.0, aMat.z/255.0, aMat.w/255.0);
  vColor = (aColor.rgb/255.0)*(aColor.rgb/255.0);
  if (aMat.x > 32.5 && aMat.x < 33.5) vColor *= iTint.rgb;
  vUv = uv; vObj = position; vSeed = rnd;
  int act = int(action + 0.5);   // 0 flap, 1 soar, 2 perch, 3 waddle
  float t = uTime + rnd*40.0;
  float s = p.z < 0.0 ? -1.0 : 1.0;
  bool wing = bone >= 1 && bone <= 4;
  if (act >= 2) {
    if (wing) {
      // fold the wings back along the body
      float d = abs(p.z) - uBird.z;
      p.z = s*(uBird.z*0.92 + d*0.06);
      p.x -= d*0.72;
      p.y -= d*0.05;
    }
    if (act == 3) { rotX(p, n, vec3(0.0), sin(ph)*0.12); p.y += abs(sin(ph))*0.025; }
    else if ((bone == 0 || bone == 6) && p.x > 0.08) { rotY_(p, n, vec3(0.08, p.y, 0.0), sin(t*0.6)*0.5*step(0.3, sin(t*0.21))); }
  } else {
    float w = t*uBird.x;
    float amp = act == 1 ? uBird.y*0.08 : uBird.y;
    float burst = act == 0 ? 1.0 : 1.0 + 3.0*smoothstep(0.92, 1.0, sin(t*0.17));
    float a1 = sin(w)*amp*burst + (act == 1 ? 0.12 : 0.0);
    float a2 = sin(w - 1.1)*amp*0.8*burst;
    if (bone == 2 || bone == 4) rotX(p, n, vec3(0.0, p.y, s*uBird.w), -s*a2);
    if (wing) rotX(p, n, vec3(0.0, 0.02, s*uBird.z), -s*a1);
    // in the air the feet trail out behind and a long neck reaches forward
    if (bone == 5) {
      if (position.y < 0.006) rotZ(p, n, vec3(0.0, 0.008, p.z), -1.5708);
      rotZ(p, n, vec3(uBirdPose.x, uBirdPose.y, p.z), -1.38);
    }
    if (bone == 6) rotZ(p, n, vec3(uBirdPose.z, uBirdPose.w, p.z), -0.72);
    p.y += -sin(w)*amp*0.04;
  }
  place(p, n);
}
`;

const FISH_VERT = /* glsl */ `
${HEAD}
uniform vec4 uFish;     // wave number, amplitude, rate, kind (0 fish, 1 turtle, 2 jelly)
void main(){
  vec3 p = position, n = normal;
  int bone = int(aColor.a + 0.5);
  float ph = mod(iTint.w, 16.0);
  float rnd = fract(iScale.w);
  vMat = vec4(aMat.x, aMat.y/255.0, aMat.z/255.0, aMat.w/255.0);
  vColor = (aColor.rgb/255.0)*(aColor.rgb/255.0)*iTint.rgb;
  vUv = uv; vObj = position; vSeed = rnd;
  float t = uTime*uFish.z + rnd*40.0 + ph;
  float s = p.z < 0.0 ? -1.0 : 1.0;
  if (uFish.w < 0.5) {
    float k = clamp((0.35 - p.x)*1.3, 0.0, 1.4);
    p.z += sin(t - p.x*uFish.x)*uFish.y*k*k;
  } else if (uFish.w < 1.5) {
    if (bone == 1) rotX(p, n, vec3(p.x, 0.0, 0.3*s), -s*sin(t)*0.55);
    if (bone == 2) rotX(p, n, vec3(p.x, 0.0, 0.3*s), -s*sin(t - 1.4)*0.3);
  } else {
    float pulse = sin(t);
    p.xz *= 1.0 + pulse*0.16*smoothstep(0.35, -0.2, p.y);
    p.y *= 1.0 - pulse*0.10;
    if (p.y < -0.1) { p.x += sin(t*0.7 + p.y*4.0)*0.12*(-p.y); p.z += cos(t*0.6 + p.y*3.0)*0.12*(-p.y); }
  }
  place(p, n);
}
`;

const VERTS = { human: HUMAN_VERT, quad: QUAD_VERT, bird: BIRD_VERT, fish: FISH_VERT };

export function rigMaterial(kind, lod, extra = {}) {
  const mk = () => ({ uLod: { value: new THREE.Vector4(...lod) }, uClipY: G.uClipY, uAtlas: { value: null }, ...extra });
  const defines = { LODFADE: 1 };
  const color = new THREE.ShaderMaterial({ vertexShader: VERTS[kind], fragmentShader: PROP_FRAG, uniforms: uniforms(mk()), defines, side: THREE.DoubleSide });
  const depth = new THREE.ShaderMaterial({ vertexShader: VERTS[kind], fragmentShader: PROP_DEPTH_FRAG, uniforms: uniforms(mk(), false), defines, side: THREE.DoubleSide, colorWrite: false });
  return { color, depth };
}
