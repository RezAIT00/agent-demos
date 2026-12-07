// Everything that is light itself or seen through: residual-stream fibres, attention
// beams and their particles, embedding threads, the glass shafts, words of light and
// dust. These are drawn after the opaque city, depth-tested against it in the shader.
import * as THREE from 'three';
import { rawMaterial } from '../render/surface.js';
import { FOG, DEPTH } from '../render/glsl.js';
import { H, L } from '../model/engine.js';
import { beamCurve, beamWidth, beamGlow, beamLength, forEachBeam, HEAD_TINT, SOLID, hash3 } from './beams.js';
import { BASE_Y, SHAFT_R, N_STATES, stateBounds, layerY, LAYER_H, FIBRE_PITCH, DECK0, DECK_STEP, BEAM_LIFT } from './constants.js';
import { GLASS_BANDS } from './architecture.js';

export const GOLD = [1.0, 0.83, 0.53], COPPER = [0.92, 0.38, 0.14];

// soft depth test against the opaque city, and haze between us and the light
const COMMON = /* glsl */`
uniform sampler2D uDepth;
uniform vec2 uResolution;
uniform vec3 cameraPosition;
${DEPTH}
${FOG}
float visibility(float viewZ, float soft) {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float d = texture(uDepth, uv).r;
  if (isSky(d)) return 1.0;
  float scene = viewDistZ(uv, d);
  return clamp((scene - viewZ) / soft + 0.5, 0.0, 1.0);
}
`;

const additive = {
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  side: THREE.DoubleSide,
};

export function forwardUniforms(shared) {
  return {
    uDepth: shared.uDepth, uResolution: shared.uResolution, uProjInv: shared.uProjInv, uReversed: shared.uReversed,
    uFog: shared.uFog, uTime: shared.uTime, uPixel: shared.uPixel,
  };
}

// ================================================================ residual fibres
const FIBRE_VERT = /* glsl */`
in vec3 position;            // side (-1..1), state, end (0 lo, 1 hi)
in vec2 iData;               // tower, dimension
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform sampler2D uTowers, uResid;
uniform vec2 uStateY[17];
uniform float uPixel, uMirrorY, uResidScale, uIntensity;
out float vSide, vViewZ, vRadius;
out vec3 vColor, vWorld;
void main() {
  int tower = int(iData.x + 0.5), dim = int(iData.y + 0.5);
  int s = int(position.y + 0.5);
  vec4 tw = texelFetch(uTowers, ivec2(tower, 0), 0);     // x, z, scale, yaw
  float v = texelFetch(uResid, ivec2(dim, tower * 17 + s), 0).r;
  vec2 g = (vec2(float(dim % 16), float(dim / 16)) - 7.5) * float(PITCH) * tw.z;
  float c = cos(tw.w), sn = sin(tw.w);
  vec3 base = vec3(tw.x + c * g.x + sn * g.y, 0.0, tw.y - sn * g.x + c * g.y);
  float y = mix(uStateY[s].x, uStateY[s].y, position.z);
  if (uMirrorY > -1e5) y = 2.0 * uMirrorY - y;
  vec3 p = vec3(base.x, y, base.z);
  vec3 toCam = cameraPosition - p;
  vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x));
  float dist = length(toCam);
  float mag = pow(abs(v) * uResidScale, 0.72);
  float r = (0.028 + 0.052 * min(mag, 1.3)) * tw.z;
  float minR = dist * uPixel * 0.75;
  float energy = 1.0;
  if (r < minR) { energy = r / minR; r = minR; }
  p += right * position.x * r * 2.0;
  vec3 tint = v >= 0.0 ? vec3(1.0, 0.83, 0.53) : vec3(0.92, 0.36, 0.12);
  vColor = tint * (0.004 + 1.9 * pow(mag, 2.3)) * energy * uIntensity;
  vSide = position.x * 2.0;
  vWorld = p;
  vRadius = r;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const FIBRE_FRAG = /* glsl */`
${COMMON}
uniform float uMirrorY;
uniform sampler2D uAlbedo;
in float vSide, vViewZ, vRadius;
in vec3 vColor, vWorld;
out vec4 outColor;
void main() {
  float core = exp(-vSide * vSide * 3.2) + 0.10 * exp(-vSide * vSide * 0.7);
  float vis = visibility(vViewZ, 0.08);
  if (uMirrorY > -1e5) {
    // a reflection: only where the ground under this pixel really is that polished floor
    if (vWorld.y > uMirrorY) discard;
    vec2 uv = gl_FragCoord.xy / uResolution;
    float d = texture(uDepth, uv).r;
    if (isSky(d)) discard;
    float scene = viewDistZ(uv, d);
    vec3 dir = normalize(vWorld - cameraPosition);
    float hitY = cameraPosition.y + (vWorld.y - cameraPosition.y) * scene / vViewZ;
    if (abs(hitY - uMirrorY) > 0.35 + scene * 0.0015) discard;
    float fres = 0.04 + 0.96 * pow(1.0 - abs(dir.y), 5.0);
    float rough = texture(uAlbedo, uv).a;
    vis = fres * 0.9 * (1.0 - clamp(rough * 2.6, 0.0, 0.9));
  }
  if (vis <= 0.0) discard;
  outColor = vec4(vColor * core * vis * transmittance(cameraPosition, vWorld), 0.0);
}
`;

export class Fibres {
  constructor(shared, group) {
    const pos = [], idx = [];
    for (let s = 0; s < N_STATES; s++) {
      const base = pos.length / 3;
      pos.push(-0.5, s, 0, 0.5, s, 0, 0.5, s, 1, -0.5, s, 1);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.geo.setIndex(idx);
    const stateY = Array.from({ length: N_STATES }, (_, s) => new THREE.Vector2(...stateBounds(s)));
    this.uniforms = {
      ...forwardUniforms(shared), uTowers: shared.uTowers, uResid: shared.uResid, uStateY: { value: stateY },
      uMirrorY: { value: -1e6 }, uResidScale: shared.uResidScale, uIntensity: { value: 1 }, uAlbedo: shared.uAlbedo,
    };
    this.material = rawMaterial(FIBRE_VERT, FIBRE_FRAG, this.uniforms, { ...additive, defines: { PITCH: FIBRE_PITCH.toFixed(2) } });
    this.mesh = new THREE.Mesh(this.geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    group.add(this.mesh);
  }

  setTowers(n) {
    const data = new Float32Array(n * 256 * 2);
    for (let t = 0; t < n; t++) for (let d = 0; d < 256; d++) { data[(t * 256 + d) * 2] = t; data[(t * 256 + d) * 2 + 1] = d; }
    this.geo.setAttribute('iData', new THREE.InstancedBufferAttribute(data, 2));
    this.geo.instanceCount = n * 256;
  }
}

// ================================================================ embedding threads
const THREAD_VERT = /* glsl */`
in vec3 position;            // side, u (0..1), 0
in vec2 iData;               // tower, dimension
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform sampler2D uTowers, uResid, uMono;
uniform float uPixel, uResidScale, uTime, uFocusTower, uMirrorY;
out float vSide, vViewZ, vRadius, vU;
out vec3 vColor, vWorld;
void main() {
  int tower = int(iData.x + 0.5), dim = int(iData.y + 0.5);
  vec4 tw = texelFetch(uTowers, ivec2(tower, 0), 0);
  vec4 st = texelFetch(uTowers, ivec2(tower, 1), 0);      // progress
  vec4 mo = texelFetch(uMono, ivec2(tower, 0), 0);        // monolith x, z, height
  float v = texelFetch(uResid, ivec2(dim, tower * 17), 0).r;
  vec2 cell = vec2(float(dim % 16), float(dim / 16)) - 7.5;
  float c = cos(tw.w), sn = sin(tw.w);
  vec2 g = cell * float(PITCH) * tw.z;
  vec3 p0 = vec3(mo.x + cell.x * 0.5, mo.z, mo.y + cell.y * 0.3);
  vec3 p3 = vec3(tw.x + c * g.x + sn * g.y, float(BASE), tw.y - sn * g.x + c * g.y);
  float spread = (hash11(float(dim) * 1.37 + float(tower)) - 0.5);
  vec3 p1 = p0 + vec3(cell.x * 0.22, 46.0 + 26.0 * spread + 0.04 * length(p3.xz - p0.xz), cell.y * 0.22);
  vec3 p2 = p3 - vec3(0.0, 55.0 + 14.0 * spread, 0.0);
  float prog = clamp(st.x * (1.0 + 0.16 * spread) , 0.0, 1.0);
  float u = position.y * prog;
  float w = 1.0 - u;
  vec3 p = w * w * w * p0 + 3.0 * w * w * u * p1 + 3.0 * w * u * u * p2 + u * u * u * p3;
  vec3 d = normalize(3.0 * w * w * (p1 - p0) + 6.0 * w * u * (p2 - p1) + 3.0 * u * u * (p3 - p2));
  if (uMirrorY > -1e5) { p.y = 2.0 * uMirrorY - p.y; d.y = -d.y; }
  vec3 toCam = cameraPosition - p;
  vec3 right = normalize(cross(d, toCam));
  float dist = length(toCam);
  bool focus = abs(float(tower) - uFocusTower) < 0.5;
  float mag = pow(abs(v) * uResidScale * 2.2, 0.55);
  float r = focus ? 0.045 : 0.03;
  float minR = dist * uPixel * 0.7;
  float energy = 1.0;
  if (r < minR) { energy = r / minR; r = minR; }
  p += right * position.x * r * 2.0;
  vec3 tint = v >= 0.0 ? vec3(1.0, 0.83, 0.53) : vec3(0.95, 0.42, 0.15);
  float head = prog < 0.999 ? exp(-(1.0 - position.y) * prog * 28.0) : 0.0;
  float flow = 0.7 + 0.3 * smoothstep(0.6, 1.0, fract(u * 5.0 - uTime * 0.55 + hash11(float(dim)) ));
  float amp = focus ? 2.6 : 0.34;
  vColor = tint * (0.10 + 1.2 * mag) * amp * flow * energy + vec3(1.0, 0.9, 0.7) * head * (focus ? 22.0 : 3.0) * energy;
  if (prog <= 0.001) vColor = vec3(0.0);
  vSide = position.x * 2.0;
  vWorld = p;
  vRadius = r;
  vU = u;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

export class Threads {
  constructor(shared, group) {
    const seg = 64, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      pos.push(-0.5, u, 0, 0.5, u, 0);
      if (i < seg) idx.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2);
    }
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.geo.setIndex(idx);
    this.uniforms = {
      ...forwardUniforms(shared), uTowers: shared.uTowers, uResid: shared.uResid, uMono: shared.uMono,
      uResidScale: shared.uResidScale, uFocusTower: shared.uFocusTower, uMirrorY: { value: -1e6 }, uAlbedo: shared.uAlbedo,
    };
    this.material = rawMaterial(`float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }\n${THREAD_VERT}`,
      FIBRE_FRAG.replace('in float vSide, vViewZ, vRadius;', 'in float vSide, vViewZ, vRadius, vU;'), this.uniforms,
      { ...additive, defines: { PITCH: FIBRE_PITCH.toFixed(2), BASE: BASE_Y.toFixed(1) } });
    this.mesh = new THREE.Mesh(this.geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    group.add(this.mesh);
  }

  setTowers(n) {
    const data = new Float32Array(n * 256 * 2);
    for (let t = 0; t < n; t++) for (let d = 0; d < 256; d++) { data[(t * 256 + d) * 2] = t; data[(t * 256 + d) * 2 + 1] = d; }
    this.geo.setAttribute('iData', new THREE.InstancedBufferAttribute(data, 2));
    this.geo.instanceCount = n * 256;
  }
}

// ================================================================ attention beams
const BEZIER = /* glsl */`
vec3 bez(vec3 a, vec3 b, vec3 c, vec3 d, float t) { float u = 1.0 - t; return u*u*u*a + 3.0*u*u*t*b + 3.0*u*t*t*c + t*t*t*d; }
vec3 bezd(vec3 a, vec3 b, vec3 c, vec3 d, float t) { float u = 1.0 - t; return 3.0*u*u*(b-a) + 6.0*u*t*(c-b) + 3.0*t*t*(d-c); }
`;

const BEAM_VERT = /* glsl */`
in vec3 position;                 // t, side, 0
in vec3 aP0, aP1, aP2, aP3;
in vec4 aInfo;                    // width, radiance, head + 8*layer, focus-query flag
in float aWeight;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform float uPixel, uTime, uMirrorY;
uniform float uFire[8];
uniform float uLayerGain[8];
uniform vec4 uHover;              // layer*8+head, key, query, on
uniform vec3 uTint[8];
out float vSide, vViewZ, vT, vSoft, vLen;
out vec3 vColor, vWorld;
${BEZIER}
void main() {
  float t = position.x;
  int hl = int(aInfo.z + 0.5);
  int layer = hl / 8, head = hl - layer * 8;
  vec3 p = bez(aP0, aP1, aP2, aP3, t);
  vec3 d = bezd(aP0, aP1, aP2, aP3, t);
  if (uMirrorY > -1e5) { p.y = 2.0 * uMirrorY - p.y; d.y = -d.y; }
  vec3 toCam = cameraPosition - p;
  float dist = length(toCam);
  vec3 right = normalize(cross(normalize(d), toCam));
  float w = aInfo.x;
  float rad = aInfo.y;
  // beams of the focus token fire when the film reaches their floor
  float boost = 0.30;
  float shown = 1.0;
  if (aInfo.w > 0.5) {
    float since = uTime - uFire[layer] - float(head) * 0.07;
    float front = clamp(since * 1.5, 0.0, 1.0);          // runs back from the focus token to the key
    shown = since < 0.0 ? 0.45 : 1.0;
    float s = 1.0 - t;
    boost = 0.75 + (since > 0.0 ? 2.4 * exp(-abs(s - front) * 22.0) * (1.0 - smoothstep(0.7, 1.4, since)) + 0.55 * exp(-since * 0.9) : 0.0);
    w *= 1.12;
  }
  float minW = dist * uPixel * 1.15;
  float energy = 1.0;
  if (w < minW) { energy = max(w / minW, 0.015); w = minW; }
  p += right * position.y * w * 1.35;
  vec3 col = uTint[head] * rad * boost * shown * uLayerGain[layer];
  if (uHover.w > 0.5 && abs(uHover.x - float(hl)) < 0.5 && length(vec2(uHover.y, uHover.z) - vec2(aWeight, uHover.z)) < 1e-6) col *= 4.0;
  vColor = col * energy;
  vSide = position.y * 2.7;
  vT = t;
  vLen = length(aP3 - aP0);
  vWorld = p;
  vSoft = max(0.4, w);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const BEAM_FRAG = /* glsl */`
${COMMON}
uniform float uMirrorY;
uniform sampler2D uAlbedo;
in float vSide, vViewZ, vT, vSoft, vLen;
in vec3 vColor, vWorld;
uniform float uTime;
out vec4 outColor;
void main() {
  float x2 = vSide * vSide;
  float profile = exp(-x2 * 9.0) * 0.95 + exp(-x2 * 1.7) * 0.16 + exp(-x2 * 0.4) * 0.025;
  // up close a beam is a bundle of fine strands twisting from key to query
  float near2 = 1.0 - smoothstep(6.0, 28.0, vViewZ);
  if (near2 > 0.0) {
    float s = vT * vLen;
    float strands = 0.0;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float c = 0.62 * sin(s * (0.55 + 0.09 * fi) - uTime * (2.2 + 0.3 * fi) + fi * 1.9) * (0.45 + 0.55 * fract(fi * 0.618));
      float d = (vSide - c) / 0.055;
      // each strand is grainy: packets of light running from key to query
      float g = s * 2.6 - uTime * (30.0 + 3.0 * fi) + fi * 11.0;
      float gi = floor(g), gf = fract(g);
      float a0 = fract(sin(gi * 91.7 + fi * 7.3) * 4375.5), a1 = fract(sin((gi + 1.0) * 91.7 + fi * 7.3) * 4375.5);
      float grain = mix(a0, a1, gf * gf * (3.0 - 2.0 * gf));
      strands += exp(-d * d) * (0.18 + 1.9 * grain * grain * grain);
    }
    float body = exp(-x2 * 2.2) * 0.14 + exp(-x2 * 0.5) * 0.02;
    profile = mix(profile, body + strands * 0.38, near2);
  }
  float flow = fract(vT * vLen / 14.0 - uTime * 1.2);
  profile *= 0.86 + 0.34 * smoothstep(0.55, 0.95, flow) * smoothstep(1.0, 0.95, flow);
  float ends = smoothstep(0.0, 0.012, vT) * smoothstep(1.0, 0.988, vT);
  float vis = visibility(vViewZ, vSoft);
  if (uMirrorY > -1e5) {
    if (vWorld.y > uMirrorY) discard;
    vec2 uv = gl_FragCoord.xy / uResolution;
    float d = texture(uDepth, uv).r;
    if (isSky(d)) discard;
    float scene = viewDistZ(uv, d);
    vec3 dir = normalize(vWorld - cameraPosition);
    float hitY = cameraPosition.y + (vWorld.y - cameraPosition.y) * scene / vViewZ;
    if (abs(hitY - uMirrorY) > 0.35 + scene * 0.0015) discard;
    float fres = 0.04 + 0.96 * pow(1.0 - abs(dir.y), 5.0);
    float rough = texture(uAlbedo, uv).a;
    vis = fres * (1.0 - clamp(rough * 2.6, 0.0, 0.9));
  }
  float near = smoothstep(0.6, 3.0, vViewZ);
  float a = profile * ends * vis * near;
  if (a < 1e-4) discard;
  outColor = vec4(vColor * a * transmittance(cameraPosition, vWorld), 0.0);
}
`;

function strip(segments) {
  const pos = [], idx = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pos.push(t, -0.5, 0, t, 0.5, 0);
    if (i < segments) idx.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

// ================================================================ particles on beams
const PART_VERT = /* glsl */`
in vec3 position;                 // x along (-1..1), y across (-1..1)
in vec3 aP0, aP1, aP2, aP3;
in vec4 aInfo;                    // phase, speed / length, size, head + 8*layer
in vec3 aColor;
in float aOrbit;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform float uPixel, uTime;
uniform float uLayerGain[8];
out vec2 vQ;
out float vViewZ;
out vec3 vColor, vWorld;
${BEZIER}
void main() {
  float u = fract(aInfo.x + uTime * aInfo.y);
  vec3 p = bez(aP0, aP1, aP2, aP3, u);
  vec3 d = normalize(bezd(aP0, aP1, aP2, aP3, u));
  vec3 toCam = cameraPosition - p;
  float dist = length(toCam);
  vec3 right = normalize(cross(d, toCam));
  float size = aInfo.z;
  float minS = dist * uPixel * 1.1;
  float energy = 1.0;
  if (size < minS) { energy = (size * size) / (minS * minS); size = minS; }
  // orbit the core of the beam a little, and stretch along it
  float ang = aInfo.x * 97.0 + uTime * 2.4 + u * 40.0;
  vec3 up = normalize(cross(right, d));
  p += (right * cos(ang) + up * sin(ang)) * aOrbit * (0.35 + 0.65 * fract(aInfo.x * 31.7));
  p += d * position.x * size * 3.2 + right * position.y * size;
  int layer = int(aInfo.w + 0.5) / 8;
  float ends = smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.97, u);
  vColor = aColor * energy * ends * uLayerGain[layer];
  vQ = position.xy;
  vWorld = p;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const PART_FRAG = /* glsl */`
${COMMON}
in vec2 vQ;
in float vViewZ;
in vec3 vColor, vWorld;
out vec4 outColor;
void main() {
  float r2 = vQ.y * vQ.y * 3.0 + vQ.x * vQ.x * 2.2;
  float a = exp(-r2 * 2.0) - 0.02;
  if (a <= 0.0) discard;
  a *= visibility(vViewZ, 0.3) * smoothstep(0.4, 2.0, vViewZ);
  outColor = vec4(vColor * a * transmittance(cameraPosition, vWorld), 0.0);
}
`;

export class Beams {
  constructor(shared, group) {
    this.shared = shared;
    this.group = group;
    this.meshes = [];
    this.parts = [];
    this.uniforms = {
      ...forwardUniforms(shared), uFire: shared.uFire, uLayerGain: shared.uLayerGain, uHover: { value: new THREE.Vector4() },
      uTint: { value: HEAD_TINT.map((t) => new THREE.Vector3(...t)) }, uMirrorY: { value: -1e6 }, uAlbedo: shared.uAlbedo,
    };
    this.material = rawMaterial(BEAM_VERT, BEAM_FRAG, this.uniforms, additive);
    this.partUniforms = { ...forwardUniforms(shared), uLayerGain: shared.uLayerGain };
    this.partMaterial = rawMaterial(PART_VERT, PART_FRAG, this.partUniforms, additive);
    this.solidGeo = strip(40);
    this.threadGeo = strip(16);
    this.quad = new THREE.InstancedBufferGeometry();
    this.quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.quad.setIndex([0, 1, 2, 0, 2, 3]);
    this.list = [];
  }

  clear() {
    for (const m of [...this.meshes, ...this.parts]) { this.group.remove(m); m.geometry.dispose(); }
    this.meshes = []; this.parts = [];
  }

  build(data, towers) {
    this.clear();
    const n = data.n, f = data.focus;
    // scale of the heads' direct effect, for the particle colour
    let dmax = 1e-6;
    for (let i = 0; i < data.headDLA.length; i++) dmax = Math.max(dmax, Math.abs(data.headDLA[i]));
    const buckets = Array.from({ length: L }, () => ({ solid: [], thread: [], parts: [] }));
    this.list = [];
    this.rings = [];
    const c = new Float32Array(12);
    forEachBeam(data, (l, h, k, q, w) => {
      beamCurve(towers, l, h, k, q, c);
      const rec = { c: Float32Array.from(c), w, l, h, k, q };
      const focus = q === f ? 1 : 0;
      const arr = w >= SOLID ? buckets[l].solid : buckets[l].thread;
      arr.push(...c, beamWidth(w), beamGlow(w), l * H + h, focus, k + q * 1000);
      if (w >= SOLID) {
        this.list.push(rec);
        const len = beamLength(c);
        // density along the beam proportional to the weight: particles arrive at a
        // rate proportional to it
        // (the followed token's beams are drawn in a finer grain: more, smaller particles)
        const count = Math.min(900, Math.max(1, Math.round(w * len * (focus ? 3.4 : 0.34))));
        const dla = data.headDLA[(l * H + h) * n + q] / dmax;
        const k2 = Math.min(1, Math.pow(Math.abs(dla), 0.45));
        const base = dla >= 0 ? GOLD : COPPER;
        const tint = HEAD_TINT[h];
        const col = [0, 1, 2].map((i) => (base[i] * (0.35 + 0.65 * k2) + tint[i] * 0.65 * (1 - k2)));
        const gain = (focus ? 5.0 : 1.3) * (0.5 + Math.sqrt(w) * 1.2);
        for (let j = 0; j < count; j++) {
          const phase = (j + 0.6 * hash3(k + j, q, l * H + h)) / count;
          buckets[l].parts.push(...c, phase, 17.0 / len, (focus ? 0.016 + 0.036 * Math.pow(hash3(j, q + 7, k), 2) : 0.05) + (focus ? 0.014 : 0.045) * w, l * H + h,
            col[0] * gain, col[1] * gain, col[2] * gain, 0.10 + (focus ? 1.15 : 0.75) * beamWidth(w));
        }
      }
    });
    // attention a token pays to itself: a ring round its own shaft at that head's height,
    // drawn as four arcs so it is as honest as the beams between towers
    const K = 0.5522847;
    for (let l = 0; l < L; l++) for (let h = 0; h < H; h++) for (let q = 0; q < n; q++) {
      const w = data.attn[((l * H + h) * n + q) * n + q];
      const t = towers[q];
      const r = SHAFT_R * t.scale + 1.55 + 0.05 * h;
      const y = layerY(l) + DECK0 + DECK_STEP * h + BEAM_LIFT;
      for (let a = 0; a < 4; a++) {
        const a0 = a * Math.PI / 2, a1 = a0 + Math.PI / 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const seg = [t.x + r * c0, y, t.z + r * s0, t.x + r * (c0 - K * s0), y, t.z + r * (s0 + K * c0),
          t.x + r * (c1 + K * s1), y, t.z + r * (s1 - K * c1), t.x + r * c1, y, t.z + r * s1];
        const arr = w >= SOLID ? buckets[l].solid : buckets[l].thread;
        arr.push(...seg, beamWidth(w) * 0.55, beamGlow(w) * 0.8, l * H + h, q === f ? 1 : 0, q + q * 1000);
      }
      if (w >= SOLID) this.rings.push({ q, l, h, w, r, y });
    }
    const stride = 17;
    for (let l = 0; l < L; l++) {
      for (const [key, geo] of [['solid', this.solidGeo], ['thread', this.threadGeo]]) {
        const arr = buckets[l][key];
        if (!arr.length) continue;
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', geo.attributes.position);
        g.setIndex(geo.index);
        const buf = new THREE.InstancedInterleavedBuffer(Float32Array.from(arr), stride);
        for (const [name, size, off] of [['aP0', 3, 0], ['aP1', 3, 3], ['aP2', 3, 6], ['aP3', 3, 9], ['aInfo', 4, 12], ['aWeight', 1, 16]]) {
          g.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, size, off));
        }
        g.instanceCount = arr.length / stride;
        const mesh = new THREE.Mesh(g, this.material);
        mesh.frustumCulled = false;
        mesh.renderOrder = 3;
        mesh.userData = { layer: l, kind: key };
        this.group.add(mesh);
        this.meshes.push(mesh);
      }
      const arr = buckets[l].parts;
      if (arr.length) {
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', this.quad.attributes.position);
        g.setIndex(this.quad.index);
        const buf = new THREE.InstancedInterleavedBuffer(Float32Array.from(arr), 20);
        for (const [name, size, off] of [['aP0', 3, 0], ['aP1', 3, 3], ['aP2', 3, 6], ['aP3', 3, 9], ['aInfo', 4, 12], ['aColor', 3, 16], ['aOrbit', 1, 19]]) {
          g.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, size, off));
        }
        g.instanceCount = arr.length / 20;
        const mesh = new THREE.Mesh(g, this.partMaterial);
        mesh.frustumCulled = false;
        mesh.renderOrder = 4;
        mesh.userData = { layer: l };
        this.group.add(mesh);
        this.parts.push(mesh);
      }
    }
  }
}

// ================================================================ the glass shafts
export function glassGeometry(seg = 96) {
  const pos = [], nrm = [], idx = [];
  for (const [y0, y1] of GLASS_BANDS) {
    const base = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c * SHAFT_R, y0, s * SHAFT_R, c * SHAFT_R, y1, s * SHAFT_R);
      nrm.push(c, 0, s, c, 0, s);
      if (i < seg) { const k = base + 2 * i; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const GLASS_VERT = /* glsl */`
in vec3 position, normal;
in mat4 instanceMatrix;
in vec4 iParam;              // tower, layer, seed, scale
uniform mat4 viewMatrix, projectionMatrix;
out vec3 vWorld, vN, vLp;
out float vViewZ;
flat out vec4 vParam;
void main() {
  vec4 wp = instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = mat3(instanceMatrix) * normal;
  vLp = position;
  vParam = iParam;
  vec4 mv = viewMatrix * wp;
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const GLASS_FRAG = /* glsl */`
${COMMON}
uniform sampler2D tGlass, uTowerLight, uTowers;
uniform sampler3D uVolG, uVolF;
uniform vec3 uVolGMin, uVolGSize, uVolFMin, uVolFSize;
uniform vec3 uSkyZenith, uSkyHorizon;
uniform float uTowerCount;
in vec3 vWorld, vN, vLp;
in float vViewZ;
flat in vec4 vParam;
out vec4 outColor;
vec3 vol(vec3 p) {
  vec3 f = (p - uVolFMin) / uVolFSize;
  if (all(greaterThan(f, vec3(0.01))) && all(lessThan(f, vec3(0.99)))) return texture(uVolF, f).rgb;
  vec3 g = (p - uVolGMin) / uVolGSize;
  if (all(greaterThan(g, vec3(0.0))) && all(lessThan(g, vec3(1.0)))) return texture(uVolG, g).rgb;
  return vec3(0.0);
}
void main() {
  float vis = visibility(vViewZ, 0.04);
  if (vis <= 0.0) discard;
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vWorld);
  if (dot(N, V) < 0.0) discard;
  float ang = atan(vLp.z, vLp.x);
  vec2 uv = vec2(ang * 11.0, vWorld.y) / 8.0 + vec2(vParam.z * 0.37, 0.0);
  vec4 dirt = texture(tGlass, uv);
  // droplet lenses perturb the normal
  vec2 du = dFdx(uv), dv = dFdy(uv);
  float e = 1.5 / 2048.0;
  float hx = texture(tGlass, uv + vec2(e, 0.0)).a - texture(tGlass, uv - vec2(e, 0.0)).a;
  float hy = texture(tGlass, uv + vec2(0.0, e)).a - texture(tGlass, uv - vec2(0.0, e)).a;
  vec3 T = normalize(vec3(-N.z, 0.0, N.x));
  vec3 n = normalize(N - (T * hx + vec3(0.0, 1.0, 0.0) * hy) * 2.2 * step(0.01, dirt.b));
  float NoV = clamp(dot(n, V), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
  vec3 R = reflect(-V, n);
  vec3 env = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.4, 0.0, 1.0)) * (R.y > -0.05 ? 1.0 : 0.25);
  env += vol(vWorld + R * 18.0) * 0.16 + vol(vWorld + R * 70.0) * 0.1;
  // glints of neighbouring shafts, as long vertical streaks
  int t0 = int(vParam.x + 0.5);
  vec3 streak = vec3(0.0);
  for (int k = -3; k <= 3; k++) {
    int j = t0 + k;
    if (k == 0 || j < 0 || j >= int(uTowerCount)) continue;
    vec4 tw = texelFetch(uTowers, ivec2(j, 0), 0);
    vec2 to = tw.xy - vWorld.xz;
    float dist = length(to);
    vec2 rd = normalize(R.xz + 1e-5);
    float al = max(dot(rd, to / dist), 0.0);
    float ry = vWorld.y + R.y / max(length(R.xz), 0.05) * dist;
    int s = int(clamp((ry - 120.0) / 80.0, 0.0, 15.999));
    streak += texelFetch(uTowerLight, ivec2(s, j), 0).rgb * pow(al, 900.0) * 26.0 / max(dist, 20.0);
  }
  // the stream's own light, scattered by dust, smears and droplets
  int st = int(clamp(floor((vWorld.y - 120.0) / 80.0), 0.0, 15.0));
  vec3 inner = texelFetch(uTowerLight, ivec2(st, t0), 0).rgb;
  float graze = 0.35 + 0.65 * (1.0 - NoV);
  float spec = pow(max(dot(reflect(-V, n), normalize(vec3(-n.x, 0.25, -n.z) + n * 1.7)), 0.0), 60.0);
  vec3 scatter = inner * (dirt.r * 0.018 * graze + dirt.g * 0.035 + dirt.b * (0.01 + 0.16 * spec) + 0.0008);
  float mull = smoothstep(0.015, 0.0, abs(fract(vWorld.y / 4.0) - 0.5) - 0.485);
  vec3 color = (env + streak) * F + scatter + env * dirt.g * 0.2;
  float trans = (1.0 - F) * (0.90 - 0.12 * dirt.r - 0.10 * dirt.g) * (1.0 - 0.5 * mull);
  float fade = transmittance(cameraPosition, vWorld);
  outColor = vec4(color * fade * vis, (1.0 - trans) * vis);
}
`;

export function glassMaterial(shared, glassTex) {
  const u = {
    ...forwardUniforms(shared), tGlass: { value: glassTex }, uTowerLight: shared.uTowerLight, uTowers: shared.uTowers,
    uVolG: shared.uVolG, uVolF: shared.uVolF, uVolGMin: shared.uVolGMin, uVolGSize: shared.uVolGSize, uVolFMin: shared.uVolFMin, uVolFSize: shared.uVolFSize,
    uSkyZenith: shared.uSkyZenith, uSkyHorizon: shared.uSkyHorizon, uTowerCount: shared.uTowerCount,
  };
  return rawMaterial(GLASS_VERT, GLASS_FRAG, u, {
    transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}

// ================================================================ words of light
const WORD_VERT = /* glsl */`
in vec3 position;
in vec2 uv;
uniform mat4 viewMatrix, projectionMatrix, modelMatrix;
out vec2 vUv;
out float vViewZ;
out vec3 vWorld;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vViewZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const WORD_FRAG = /* glsl */`
${COMMON}
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uGain, uSlice;
in vec2 vUv;
in float vViewZ;
in vec3 vWorld;
out vec4 outColor;
void main() {
  float a = texture(uMap, vUv).r;
  float halo = textureLod(uMap, vUv, 4.0).r;
  float body = smoothstep(0.35, 0.65, a);
  float edge = body * (1.0 - smoothstep(0.65, 0.98, a));
  float v = uSlice < 0.5 ? body * 0.85 + edge * 0.9 + halo * 0.16 : body * 0.055;
  v *= visibility(vViewZ, 0.6);
  if (v < 1e-4) discard;
  outColor = vec4(uColor * uGain * v * transmittance(cameraPosition, vWorld), 0.0);
}
`;

// the soft shadow a word throws on what is behind it
const SHADE_FRAG = /* glsl */`
${COMMON}
uniform sampler2D uMap;
uniform float uGain;
in vec2 vUv;
in float vViewZ;
in vec3 vWorld;
out vec4 outColor;
void main() {
  float c = textureLod(uMap, vUv, 4.0).r * 2.4 + textureLod(uMap, vUv, 5.8).r * 3.4;
  float a = clamp(c, 0.0, 1.0) * 0.78 * clamp(uGain, 0.0, 1.0) * visibility(vViewZ, 2.0);
  vec2 e = smoothstep(vec2(0.0), vec2(0.06, 0.2), min(vUv, 1.0 - vUv));
  a *= e.x * e.y;
  if (a < 0.004) discard;
  outColor = vec4(0.0, 0.0, 0.0, a);
}
`;

// A word standing in space with real depth: a bright face and a stack of faint slices.
export class LightWord {
  constructor(shared, texture, aspect, height, { color = [1.0, 0.86, 0.60], gain = 4, depth = 0.45, slices = 9, opaqueCore = false } = {}) {
    this.group = new THREE.Group();
    this.height = height;
    this.width = height * aspect;
    this.gain = gain;
    const geo = new THREE.PlaneGeometry(this.width, height);
    this.materials = [];
    for (let i = slices - 1; i >= 0; i--) {
      const uniforms = {
        ...forwardUniforms(shared), uMap: { value: texture }, uColor: { value: new THREE.Vector3(...(i === 0 ? color : [color[0], color[1] * 0.62, color[2] * 0.36])) },
        uGain: { value: gain }, uSlice: { value: i },
      };
      const mat = rawMaterial(WORD_VERT, WORD_FRAG, uniforms, { ...additive, side: THREE.FrontSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.z = -i * depth / Math.max(1, slices - 1) * height * 0.22;
      mesh.renderOrder = 5;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.materials.push(mat);
    }
    void opaqueCore;
  }

  setGain(g) {
    for (const m of this.materials) m.uniforms.uGain.value = g;
    if (this.shade) this.shade.uniforms.uGain.value = g / Math.max(0.001, this.gain);
  }

  addShade(shared) {
    const first = this.group.children[this.group.children.length - 1];
    const uniforms = { ...forwardUniforms(shared), uMap: { value: this.materials[0].uniforms.uMap.value }, uGain: { value: 1 } };
    this.shade = rawMaterial(WORD_VERT, SHADE_FRAG, uniforms, { transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide });
    const mesh = new THREE.Mesh(first.geometry, this.shade);
    mesh.position.z = -this.height * 0.25;
    mesh.renderOrder = 4.5;
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }

  face(camera) {
    const p = this.group.getWorldPosition(new THREE.Vector3());
    this.group.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
  }

  dispose() {
    this.group.parent?.remove(this.group);
    for (const m of this.materials) m.dispose();
    this.shade?.dispose();
    this.materials[0]?.uniforms.uMap.value.dispose();
  }
}

// ================================================================ dust in the air
const DUST_VERT = /* glsl */`
in vec3 position;         // random cell coordinates
in vec3 aQuad;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform float uTime, uPixel;
uniform sampler3D uVolG, uVolF;
uniform vec3 uVolGMin, uVolGSize, uVolFMin, uVolFSize;
out vec2 vQ;
out vec3 vColor;
out float vViewZ;
void main() {
  vec3 box = vec3(46.0);
  vec3 drift = vec3(0.12, -0.045, 0.07) * uTime + 0.25 * vec3(sin(uTime * 0.31 + position.y * 17.0), sin(uTime * 0.23 + position.z * 11.0), cos(uTime * 0.27 + position.x * 13.0));
  vec3 p = mod(position * box + drift - cameraPosition + box * 0.5, box) - box * 0.5 + cameraPosition;
  vec3 f = (p - uVolFMin) / uVolFSize;
  vec3 light = all(greaterThan(f, vec3(0.0))) && all(lessThan(f, vec3(1.0))) ? texture(uVolF, f).rgb : texture(uVolG, clamp((p - uVolGMin) / uVolGSize, 0.0, 1.0)).rgb;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vViewZ = -mv.z;
  float dist = length(p - cameraPosition);
  float size = 0.0035 + 0.007 * fract(position.x * 91.7);
  float minS = dist * uPixel * 0.9;
  float energy = 1.0;
  if (size < minS) { energy = (size * size) / (minS * minS); size = minS; }
  float fade = smoothstep(0.35, 1.5, dist) * (1.0 - smoothstep(14.0, 23.0, dist));
  float tw = 0.6 + 0.4 * sin(uTime * (0.8 + fract(position.y * 7.1) * 2.0) + position.z * 40.0);
  vColor = (light * 1.4 + vec3(0.02, 0.022, 0.028)) * energy * fade * tw;
  mv.xy += aQuad.xy * size;
  vQ = aQuad.xy;
  gl_Position = projectionMatrix * mv;
}
`;

const DUST_FRAG = /* glsl */`
${COMMON}
in vec2 vQ;
in vec3 vColor;
in float vViewZ;
out vec4 outColor;
void main() {
  float a = max(0.0, 1.0 - dot(vQ, vQ));
  a *= visibility(vViewZ, 0.2);
  outColor = vec4(vColor * a, 0.0);
}
`;

export function dustMesh(shared, count = 5200) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('aQuad', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const pos = new Float32Array(count * 3);
  let s = 1234567;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count * 3; i++) pos[i] = rnd();
  g.setAttribute('position', new THREE.InstancedBufferAttribute(pos, 3));
  g.instanceCount = count;
  const m = rawMaterial(DUST_VERT, DUST_FRAG, {
    ...forwardUniforms(shared), uVolG: shared.uVolG, uVolF: shared.uVolF, uVolGMin: shared.uVolGMin, uVolGSize: shared.uVolGSize,
    uVolFMin: shared.uVolFMin, uVolFSize: shared.uVolFSize,
  }, additive);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

export { layerY, LAYER_H };
