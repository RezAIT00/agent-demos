// The things that hang in the air: steam, incense, mist, the noon gun, rain, the light show,
// shafts of sun in the temple, the shower seen from far off, and water dripping off the rock.
// Everything is a pure function of film time, periodic over 100 s, and depth-tests by hand.
import * as THREE from 'three';
import { PRELUDE, WEDGE_DATA } from './glsl/common.js';
import { X, Z, localToWorld } from './layout.js';
import { rng, D2R, lerp, smooth } from './math.js';

const HEAD = PRELUDE + /* glsl */`
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uFocal;
uniform vec2 uRes;
uniform int uWedge;
` + WEDGE_DATA;

const FRAG_HEAD = PRELUDE + /* glsl */`
uniform sampler2D tDepth;
uniform sampler2D uNoise;
uniform vec2 uRes;
out vec4 o;
float sceneDepth() {
  float d = texture(tDepth, gl_FragCoord.xy / uRes).r;
  return d <= 0.0 ? 1e9 : d;
}
`;

// ---------------------------------------------------------------- puffs: steam, incense, mist, gun
const PUFF_VS = HEAD + /* glsl */`
in vec3 position;
in vec4 iA;   // origin, seed
in vec4 iB;   // type, size, rise, start time
out vec2 vQ;
out float vZ;
flat out vec4 vC;
flat out vec3 vS;   // seed, type, softness
void main() {
  int type = int(iB.x + 0.5);
  float seed = iA.w, size = iB.y, rise = iB.z;
  int k = uWedge;
  vec3 p = iA.xyz;
  float life, rad, alpha;
  vec3 col;
  vec3 amb = WD(5, k).rgb * 0.9 + WD(6, k).rgb * 0.45 + WD(4, k).rgb * 0.2;
  vec3 warm = vec3(1.0, 0.66, 0.36) * WD(5, k).w * (1.0 - WD(14, k).z) * 0.16;
  vec2 flat_ = vec2(1.0, 1.0);
  if (type == 0) {          // steam: quick, bright, billowing
    life = fract(uTime * 0.38 + seed);
    p.y += rise * life;
    p.x += (sin(life * 5.0 + seed * 41.0) * 0.45 + 0.35 * life) * size * life;
    p.z += cos(life * 4.0 + seed * 23.0) * 0.45 * size * life;
    rad = size * (0.28 + 0.85 * life);
    alpha = 0.34 * smoothstep(0.0, 0.14, life) * (1.0 - life);
    col = vec3(0.86) * amb + warm * 0.9;
  } else if (type == 1) {   // incense: thin blue-grey ribbons
    life = fract(uTime * 0.16 + seed);
    p.y += rise * life;
    float sw = life * (0.3 + rise * 0.12);
    p.x += (sin(life * 9.0 + seed * 6.28 + uTime * 0.628) * 0.6 + life) * sw;
    p.z += cos(life * 7.0 + seed * 12.0 + uTime * 0.502) * 0.55 * sw;
    rad = size * (0.2 + 1.1 * life);
    alpha = 0.17 * smoothstep(0.0, 0.1, life) * (1.0 - life) * (1.0 - life * 0.3);
    col = vec3(0.68, 0.72, 0.8) * amb + warm * 0.55;
  } else if (type == 2) {   // morning mist lying low
    life = fract(uTime * 0.04 + seed);
    float a = seed * 311.0;
    p.x += cos(a) * size * 0.9 + (life - 0.5) * 7.0;
    p.z += sin(a * 1.7) * size * 0.9;
    p.y += 0.5 + fract(seed * 7.3) * 0.9;
    rad = size * 0.62;
    flat_ = vec2(1.0, 0.2);
    alpha = 0.16 * sin(life * PI);
    col = vec3(0.95, 0.93, 0.9) * (amb * 0.9 + WD(4, k).rgb * 0.12);
  } else {                  // the noon gun: one puff
    life = (uTime - iB.w) / 5.5;
    if (life < 0.0 || life > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float a = fract(seed * 17.13) * TAU, b = fract(seed * 5.71), c = fract(seed * 29.7);
    float push = 1.0 - exp(-life * 22.0);
    vec3 dir = normalize(vec3(cos(a) * b * 0.55, sin(a) * b * 0.4 + 0.12, -0.35 - c * 1.6));
    p += dir * push * size * (1.2 + c * 2.6) + vec3(life * 2.6, life * life * 2.4, 0.0);
    rad = size * (0.2 + 0.55 * push + 0.8 * life);
    alpha = 0.55 * (1.0 - life) * (1.0 - life) * smoothstep(0.0, 0.015, life);
    col = vec3(0.9, 0.89, 0.86) * (amb + WD(4, k).rgb * 0.18);
  }
  vec4 mv = viewMatrix * (modelMatrix * vec4(p, 1.0));
  // too small to matter, or about to cover the lens: fade away
  float px = rad * uFocal / max(0.5, -mv.z);
  alpha *= smoothstep(0.6, 2.5, px) * smoothstep(0.6, 3.5, -mv.z);
  if (alpha <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  mv.xy += position.xy * rad * flat_;
  vQ = position.xy;
  vZ = -mv.z;
  vC = vec4(col, alpha);
  vS = vec3(seed, float(type), max(0.35, rad * 0.8));
  gl_Position = projectionMatrix * mv;
}
`;
const PUFF_FS = FRAG_HEAD + /* glsl */`
uniform float uTime;
in vec2 vQ;
in float vZ;
flat in vec4 vC;
flat in vec3 vS;
void main() {
  float r = dot(vQ, vQ);
  if (r > 1.0) discard;
  vec2 uv = vQ * 0.21 + vec2(vS.x * 7.1, vS.x * 3.3 - uTime * 0.02);
  float n = texture(uNoise, uv).r * 0.65 + texture(uNoise, uv * 2.7 + 0.37).g * 0.35;
  float a = (1.0 - r) * (1.0 - r) * smoothstep(0.2, 0.75, n) * 1.7;
  a = SAT(a) * vC.a * SAT((sceneDepth() - vZ) / vS.z);
  o = vec4(vC.rgb * a, a);
}
`;

// ---------------------------------------------------------------- beams: searchlights, lasers, sun shafts
const BEAM_VS = HEAD + /* glsl */`
in vec3 position;    // x: across -1..1, y: along 0..1
in vec4 iA;          // origin, phase
in vec4 iB;          // colour, kind
in vec4 iC;          // length, width near, width far, strength
out vec2 vQ;
out float vZ;
flat out vec3 vC;
flat out vec2 vS;
uniform float uBeamDim;
void main() {
  int k = uWedge;
  int kind = int(iB.w + 0.5);
  float ph = iA.w;
  vec3 o0 = iA.xyz, dir, col;
  float len = iC.x, w0 = iC.y, w1 = iC.z, str = iC.w;
  if (kind == 2) {           // sun through temple smoke
    vec3 L = WD(3, k).xyz;
    // the shaft direction is expressed in the wedge's own frame
    vec3 ax = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0)), az = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
    vec3 Ll = vec3(dot(L, ax), max(L.y, 0.45), dot(L, az));
    dir = -normalize(Ll);
    len /= max(0.45, normalize(Ll).y);
    col = (WD(4, k).rgb * 0.2 + vec3(0.03, 0.02, 0.01)) * iB.rgb * str * (0.75 + 0.25 * sin(uTime * 0.628 + ph * 30.0));
  } else {
    // sweeping in slow arcs, in step with the bar
    float a = sin(uTime * TAU * 27.0 / 100.0 + ph) * 0.75 + sin(uTime * TAU * 11.0 / 100.0 + ph * 2.7) * 0.35;
    float b = sin(uTime * TAU * 17.0 / 100.0 + ph * 1.9);
    if (kind == 1) { a = sin(uTime * TAU * 53.0 / 100.0 + ph) * 1.1; b = sin(uTime * TAU * 32.0 / 100.0 + ph * 1.3); }
    dir = normalize(vec3(sin(a) * 0.9, kind == 1 ? 0.3 + 0.22 * b : 0.82 + 0.4 * b, -0.35 - 0.3 * cos(a)));
    col = iB.rgb * str * uBeamDim * WD(7, k).w * (1.0 - WD(14, k).z) * (kind == 1 ? 1.0 : 0.85 + 0.15 * sin(uTime * TAU * 107.0 / 100.0 + ph));
  }
  vec3 A = (modelMatrix * vec4(o0, 1.0)).xyz;
  vec3 D = normalize(mat3(modelMatrix) * dir);
  vec3 P = A + D * (len * position.y);
  vec3 side = cross(D, uCamPos - P);
  side /= max(1e-4, length(side));
  P += side * position.x * mix(w0, w1, position.y);
  vec4 mv = viewMatrix * vec4(P, 1.0);
  vQ = position.xy;
  vZ = -mv.z;
  // looking down the barrel of a beam would flood the frame
  float down = abs(dot(D, normalize(uCamPos - A)));
  col *= 1.0 - smoothstep(0.9, 0.995, down);
  vC = col;
  vS = vec2(float(kind), ph);
  gl_Position = dot(col, col) < 1e-8 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
}
`;
const BEAM_FS = FRAG_HEAD + /* glsl */`
uniform float uTime;
in vec2 vQ;
in float vZ;
flat in vec3 vC;
flat in vec2 vS;
void main() {
  float x = vQ.x;
  int kind = int(vS.x + 0.5);
  float prof = exp(-x * x * (kind == 1 ? 9.0 : 3.6)) * (1.0 - x * x);
  float along = kind == 2 ? smoothstep(0.0, 0.2, vQ.y) * (1.0 - smoothstep(0.65, 1.0, vQ.y)) : pow(1.0 - vQ.y, 1.3) * smoothstep(0.0, 0.015, vQ.y);
  float n = texture(uNoise, vec2(vQ.y * (kind == 2 ? 0.8 : 3.0) - uTime * 0.04 + vS.y, x * 0.12 + vS.y * 1.7)).r;
  float a = prof * along * (0.65 + 0.7 * n);
  a *= SAT((sceneDepth() - vZ) / (kind == 2 ? 0.8 : 6.0));
  o = vec4(vC * a, 0.0);
}
`;

// ---------------------------------------------------------------- rain around the lens, drips under the rock
const DROP_VS = HEAD + /* glsl */`
in vec3 position;    // x: across -1..1, y: along 0..1
in vec4 iA;          // rain: unit-box point; drips: origin
uniform int uMode;
uniform vec3 uApex;
uniform float uTheta;
out vec2 vQ;
out float vZ;
flat out vec4 vC;
void main() {
  int k = uWedge;
  vec3 P, tail;
  float width, alpha;
  vec3 col = WD(5, k).rgb * 1.5 + WD(11, k).rgb * 0.22 + WD(4, k).rgb * 0.05;
  if (uMode == 0) {
    const vec3 BOX = vec3(64.0, 40.0, 64.0);
    vec3 q = iA.xyz;
    P.xz = (floor((uCamPos.xz - q.xz * BOX.xz) / BOX.xz + 0.5) + q.xz) * BOX.xz;
    float base = max(0.0, uCamPos.y - 22.0);
    // 12 m/s: a whole number of falls through the box in 100 s
    P.y = base + mod(q.y * BOX.y - uTime * 12.0 + iA.w * 3.0, BOX.y);
    P.xz += vec2(0.1, 0.05) * (BOX.y - (P.y - base));
    tail = vec3(-0.055, 0.55, -0.028);
    width = 0.008;
    alpha = 0.3;
    vec2 d = P.xz - uApex.xz;
    float a = atan(d.x, -d.y) - uTheta;
    a = mod(a + PI, TAU) - PI;
    if (abs(a) > 0.12 || length(d) < 150.0) alpha = 0.0;
    alpha *= smoothstep(0.7, 3.0, length(P - uCamPos));
  } else {
    float cyc = 55.0 + floor(iA.w * 40.0);
    float life = fract(uTime * cyc / 100.0 + iA.w * 7.0);
    vec3 o0 = iA.xyz;
    o0.y -= life * life * 34.0;
    P = (modelMatrix * vec4(o0, 1.0)).xyz;
    tail = vec3(0.0, 0.15 + life * 1.6, 0.0);
    width = 0.045;
    alpha = 0.55 * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.7, 1.0, life));
    alpha *= 1.0 - smoothstep(350.0, 700.0, length(P - uCamPos));
  }
  float dist = length(P - uCamPos);
  float px = width * uFocal / max(dist, 0.5);
  float wide = width * max(1.0, 0.65 / max(px, 1e-4));
  alpha *= min(1.0, px / 0.65 + 0.2);
  vec3 side = cross(tail, uCamPos - P);
  side /= max(1e-4, length(side));
  vec3 V = P + tail * position.y + side * position.x * wide;
  vec4 mv = viewMatrix * vec4(V, 1.0);
  vQ = position.xy;
  vZ = -mv.z;
  vC = vec4(col, alpha);
  gl_Position = alpha <= 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
}
`;
const DROP_FS = FRAG_HEAD + /* glsl */`
in vec2 vQ;
in float vZ;
flat in vec4 vC;
void main() {
  float a = (1.0 - vQ.x * vQ.x) * (1.0 - vQ.y) * vC.a * SAT((sceneDepth() - vZ) / 0.3);
  o = vec4(vC.rgb * a, a * 0.55);
}
`;

// ---------------------------------------------------------------- the shower as seen from far away
const CURTAIN_VS = HEAD + /* glsl */`
in vec3 position;    // x -1..1, y 0..1
in vec4 iA;          // centre of the base, seed
in vec4 iB;          // half width, height, kind (0 cloud puff, 1 rain shaft), strength
out vec2 vQ;
out float vZ;
flat out vec4 vC;
flat out vec3 vS;
void main() {
  int k = uWedge;
  vec3 A = (modelMatrix * vec4(iA.xyz, 1.0)).xyz;
  float dist = length(A - uCamPos);
  float alpha = iB.w * smoothstep(750.0, 1900.0, dist);
  // the shower is seen from above and from neighbouring hours; from the night side it would hang there
  // as a stray white puff
  float away = abs(mod(atan(uCamPos.x, -uCamPos.z) - 2.618 + 3.14159, 6.28318) - 3.14159);
  alpha *= mix(1.0 - smoothstep(0.65, 0.95, away), 1.0, smoothstep(350.0, 900.0, uCamPos.y));
  vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
  vec3 up = iB.z < 0.5 ? normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1])) : vec3(0.0, 1.0, 0.0);
  vec3 P = A + right * position.x * iB.x + up * (iB.z < 0.5 ? (position.y * 2.0 - 1.0) * iB.y : position.y * iB.y);
  vec4 mv = viewMatrix * vec4(P, 1.0);
  vQ = position.xy;
  vZ = -mv.z;
  vec3 lit = WD(11, k).rgb, dark = WD(12, k).rgb;
  vec3 col = iB.z < 0.5 ? mix(dark * 0.85, lit * 0.75, SAT(fract(iA.w * 7.7) * 0.5 + (iA.y - 480.0) / 260.0)) : mix(dark, lit, 0.45) * 0.9;
  vC = vec4(col, alpha);
  vS = vec3(iA.w, iB.z, 40.0);
  gl_Position = alpha <= 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
}
`;
const CURTAIN_FS = FRAG_HEAD + /* glsl */`
uniform float uTime;
in vec2 vQ;
in float vZ;
flat in vec4 vC;
flat in vec3 vS;
void main() {
  float a;
  vec3 col = vC.rgb;
  if (vS.y < 0.5) {
    vec2 q = vec2(vQ.x, vQ.y * 2.0 - 1.0);
    float n = texture(uNoise, q * 0.19 + vS.x * 5.1 + vec2(uTime * 0.01, 0.0)).r;
    float n2 = texture(uNoise, q * 0.57 + vS.x * 2.3).g;
    float r = length(q * vec2(1.0, 1.15 + (q.y < 0.0 ? 0.8 : 0.0))) + (0.5 - n) * 0.85 + (0.5 - n2) * 0.35;
    a = smoothstep(1.0, 0.45, r);
    col *= 0.72 + 0.55 * SAT(q.y * 0.7 + 0.4 + (n2 - 0.5));
  } else {
    float s = texture(uNoise, vec2(vQ.x * 1.9 + vS.x * 3.0 + vQ.y * 0.12, vQ.y * 0.05 + uTime * 0.1)).r;
    a = smoothstep(0.42, 0.85, s) * (1.0 - vQ.x * vQ.x) * smoothstep(0.0, 0.3, vQ.y) * (1.0 - smoothstep(0.8, 1.0, vQ.y));
  }
  a *= vC.a * SAT((sceneDepth() - vZ) / vS.z);
  o = vec4(col * a, a);
}
`;

const quad2 = (y0, y1) => new Float32Array([-1, y0, 0, 1, y0, 0, 1, y1, 0, -1, y0, 0, 1, y1, 0, -1, y1, 0]);

export function makeEffects(world, globals) {
  const shared = { uCamPos: globals.uCamPos, uTime: globals.uTime, uWD: globals.uWD, uSkyTab: globals.uSkyTab, uNoise: globals.uNoise, uFocal: { value: 1 }, uRes: { value: new THREE.Vector2() }, tDepth: { value: null }, uBeamDim: { value: 1 } };
  const scene = new THREE.Scene();
  const make = (vs, fs, quad, attrs, n, uniforms, additive) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(quad, 3));
    for (const [name, arr] of Object.entries(attrs)) g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, 4));
    g.instanceCount = n;
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...uniforms }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    return mesh;
  };

  const items = []; // { mesh, wedge, centre (local), range }
  const add = (mesh, k, centre, range, order) => { mesh.renderOrder = order; scene.add(mesh); items.push({ mesh, k, centre, range }); };

  for (let k = 0; k < 24; k++) {
    const r = rng(9000 + k);
    // ---- puffs ----
    const puffs = world.emitters[k].filter((e) => ['steam', 'incense', 'mist', 'gun'].includes(e.type));
    // group puffs into clusters 60 m across so distant ones can be skipped
    const cells = new Map();
    for (const e of puffs) {
      const key = `${Math.round(e.x / 60)},${Math.round(e.z / 60)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(e);
    }
    for (const list of cells.values()) {
      const A = [], B = [];
      let cx = 0, cy = 0, cz = 0;
      for (const e of list) {
        const type = { steam: 0, incense: 1, mist: 2, gun: 3 }[e.type];
        const n = Math.round((e.count || 6) * (type === 0 ? 2.2 : type === 1 ? 3 : type === 2 ? 3 : 1));
        const off = r();
        for (let i = 0; i < n; i++) {
          const jitter = type === 1 ? e.size * 0.6 : type === 0 ? e.size * 0.4 : 0;
          A.push(e.x + r.range(-jitter, jitter), e.y, e.z + r.range(-jitter, jitter), type >= 2 ? r() : (off + i / n) % 1);
          B.push(type, e.size, e.rise || 0, e.t0 || 0);
        }
        cx += e.x / list.length; cy += e.y / list.length; cz += e.z / list.length;
      }
      const type = list[0].type;
      add(make(PUFF_VS, PUFF_FS, quad2(-1, 1), { iA: new Float32Array(A), iB: new Float32Array(B) }, A.length / 4, { uWedge: { value: k } }, false), k, [cx, cy, cz], type === 'mist' || type === 'gun' ? 900 : 320, 1);
    }
    // ---- beams and shafts ----
    const A = [], B = [], C = [];
    for (const e of world.emitters[k]) {
      if (e.type === 'beam') {
        const col = e.color || [0.5, 0.7, 1];
        A.push(e.x, e.y, e.z, e.phase || 0); B.push(col[0], col[1], col[2], e.laser ? 1 : 0);
        C.push(e.laser ? 1500 : 780, e.laser ? 0.55 : 3.0, e.laser ? 1.6 : 34, e.laser ? 1.5 : 0.7);
        A.push(e.x + 2, e.y, e.z - 2, (e.phase || 0) + 2.4); B.push(col[2], col[0], col[1], 0); C.push(640, 2.2, 24, e.laser ? 0.34 : 0.5);
      } else if (e.type === 'shaft') {
        for (let i = 0; i < 16; i++) {
          A.push(e.x + r.range(-0.5, 0.5) * e.width, e.y + r.range(-1.5, 0.5), e.z + r.range(-0.5, 0.5) * e.depth, r());
          B.push(1, 0.86, 0.62, 2);
          C.push(e.height + 1, r.range(0.2, 0.7), r.range(0.5, 1.5), r.range(0.35, 0.8));
        }
      }
    }
    if (A.length) add(make(BEAM_VS, BEAM_FS, quad2(0, 1), { iA: new Float32Array(A), iB: new Float32Array(B), iC: new Float32Array(C) }, A.length / 4, { uWedge: { value: k } }, true), k, [0, 100, -800], 9000, 3);
    // ---- drips ----
    const d = world.drips[k];
    if (d && d.length) {
      const P = new Float32Array(d.length * 4);
      d.forEach((p, i) => { P[i * 4] = p[0]; P[i * 4 + 1] = p[1]; P[i * 4 + 2] = p[2]; P[i * 4 + 3] = r(); });
      add(make(DROP_VS, DROP_FS, quad2(0, 1), { iA: P }, d.length, { uWedge: { value: k }, uMode: { value: 1 }, uApex: { value: new THREE.Vector3() }, uTheta: { value: 0 } }, false), k, [0, -150, -1300], 2600, 2);
    }
  }

  // ---- the 3 p.m. shower: cloud and curtains from afar, streaks around the lens up close ----
  {
    const k = 10, r = rng(4242);
    const A = [], B = [];
    for (let i = 0; i < 70; i++) {
      const rr = r.range(880, 1800), ph = r.range(-5.2, 5.2) * D2R;
      const lift = r();
      A.push(X(rr, ph), 480 + lift * 170, Z(rr, ph), r());
      const s = r.range(70, 150) * (1 - lift * 0.35);
      B.push(s, s * r.range(0.42, 0.62), 0, 0.82);
    }
    for (let i = 0; i < 46; i++) {
      const rr = r.range(940, 1720), ph = r.range(-4.6, 4.6) * D2R;
      A.push(X(rr, ph), 8, Z(rr, ph), r());
      B.push(r.range(35, 85), r.range(420, 520), 1, r.range(0.09, 0.2));
    }
    add(make(CURTAIN_VS, CURTAIN_FS, quad2(0, 1), { iA: new Float32Array(A), iB: new Float32Array(B) }, A.length / 4, { uWedge: { value: k } }, false), k, [0, 300, -1300], 40000, 0);
  }
  const rainU = { uWedge: { value: 10 }, uMode: { value: 0 }, uApex: { value: new THREE.Vector3() }, uTheta: { value: 10 * 15 * D2R } };
  const rain = (() => {
    const r = rng(7);
    const n = 16000;
    const P = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) P[i] = r();
    const m = make(DROP_VS, DROP_FS, quad2(0, 1), { iA: P }, n, rainU, false);
    m.renderOrder = 4;
    scene.add(m);
    return m;
  })();

  const v = new THREE.Vector3();
  return {
    scene,
    render(pipeline, target, depth, t) {
      const cam = pipeline.camera;
      const [w, h] = pipeline.size;
      shared.uRes.value.set(w, h);
      shared.uFocal.value = (h * 0.5) / Math.tan((cam.fov * D2R) / 2);
      shared.tDepth.value = depth;
      // the light show belongs to the night: from low down in a daylit slice its beams would only be
      // scratches across the sky, so they fade there (the view from high above keeps them)
      const a = Math.atan2(cam.position.x, -cam.position.z) / (15 * D2R), k0 = Math.floor(a);
      const day = lerp(world.hours[((k0 % 24) + 24) % 24].dayness, world.hours[(((k0 + 1) % 24) + 24) % 24].dayness, a - k0);
      shared.uBeamDim.value = 1 - smooth(0.05, 0.38, day) * (1 - smooth(700, 1600, cam.position.y));
      for (const it of items) {
        const g = world.wedges[it.k].group;
        v.set(...it.centre).applyMatrix4(g.matrix);
        it.mesh.visible = v.distanceTo(cam.position) < it.range;
        if (it.mesh.visible) { it.mesh.matrix.copy(g.matrix); it.mesh.matrixWorld.copy(g.matrix); }
      }
      rainU.uApex.value.set(...localToWorld(10, 0, 0, 0, t));
      const c = localToWorld(10, 0, 0, -1250, t);
      rain.visible = world.hours[10].rain > 0 && Math.hypot(cam.position.x - c[0], cam.position.z - c[2]) < 800 && cam.position.y < 160 && cam.position.y > -2;
      pipeline.r.setRenderTarget(target);
      pipeline.r.render(scene, cam);
    },
  };
}
