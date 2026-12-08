// The channel: anti-aliased screen-space capsules, depth-tested against the town
// and combined with max blending so joints never bead.
import * as THREE from 'three';
import { HEAD } from './glsl.js';
import { dummyCamera } from './context.js';

const VERT = /* glsl */ `precision highp float;
in vec3 position;
in vec4 iA;
in vec4 iB;
in vec4 iC;
uniform mat4 uViewProj;
uniform vec2 uRes;
uniform float uFocal;
uniform float uMinPx;
uniform float uHotWiden;
out vec2 vP;
flat out float vMin;
flat out vec2 vA;
flat out vec2 vB;
flat out vec2 vR;
flat out vec2 vW;
flat out vec3 vC;
flat out float vK;
flat out float vHot;
void main() {
  vec4 ca = uViewProj * vec4(iA.xyz, 1.0);
  vec4 cb = uViewProj * vec4(iB.xyz, 1.0);
  float eps = 0.06;
  if (ca.w < eps && cb.w < eps) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); return; }
  if (ca.w < eps) ca = mix(ca, cb, (eps - ca.w) / (cb.w - ca.w));
  if (cb.w < eps) cb = mix(cb, ca, (eps - cb.w) / (ca.w - cb.w));
  vec2 pa = (ca.xy / ca.w * 0.5 + 0.5) * uRes;
  vec2 pb = (cb.xy / cb.w * 0.5 + 0.5) * uRes;
  float ra = iA.w * uFocal / ca.w;
  float rb = iB.w * uFocal / cb.w;
  // what the lens records is capped; the light cast on the town is not
  float peak = max(iC.r, max(iC.g, iC.b));
  float hot = smoothstep(5.0, 40.0, peak);
  float minPx = uMinPx * (1.0 + hot * uHotWiden);
  float core = max(max(ra, rb), minPx);
  float ext = core * 3.2 + 2.0 + max(hot * uRes.y * 0.012, iC.a < 3.5 ? uRes.y * 0.011 : 0.0);
  vec2 d = pb - pa;
  float len = length(d);
  d = len > 1e-3 ? d / len : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  vec2 p = mix(pa - d * ext, pb + d * ext, position.y) + n * position.x * ext;
  vP = p;
  vA = pa;
  vB = pb;
  vR = vec2(ra, rb);
  vW = vec2(ca.w, cb.w);
  vC = iC.rgb / (1.0 + peak / 30.0);
  vK = iC.a;
  vHot = hot;
  vMin = minPx;
  gl_Position = vec4(p / uRes * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAG = HEAD + /* glsl */ `
in vec2 vP;
flat in vec2 vA;
flat in vec2 vB;
flat in vec2 vR;
flat in vec2 vW;
flat in vec3 vC;
flat in float vK;
flat in float vHot;
uniform sampler2D uDepth;
uniform vec2 uRes;
uniform float uNear;
flat in float vMin;
uniform float uHaze;
uniform float uBoost;
out vec4 o;
void main() {
  vec2 ab = vB - vA;
  float h = clamp(dot(vP - vA, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  float d = length(vP - vA - ab * h);
  float w = mix(vW.x, vW.y, h);
  float sd = texture(uDepth, vP / uRes).r;
  if (sd > 0.0 && uNear / sd < w - (vK > 3.5 ? 0.01 : 0.25)) discard;
  float rc = mix(vR.x, vR.y, h);
  float r = max(rc, vMin);
  // thinner than the filter: dim a little rather than vanish
  float cover = clamp(rc / r, 0.0, 1.0);
  float energy = mix(0.42, 1.0, cover);
  if (vK > 3.5) energy = mix(0.1, 1.0, cover);
  float core = smoothstep(r + 0.8, r - 0.6, d);
  float inner = exp(-d * d / (r * r * 4.5 + 2.0)) * 0.2;
  float haze = exp(-w * uHaze);
  // a violet-pink sheath around the blue-white core
  vec3 tint = mix(vec3(1.0), vec3(0.78, 0.5, 1.18), vHot);
  float sheath = exp(-d / (r * 1.6 + uRes.y * 0.0028)) * 0.07 * vHot;
  // even the faint leader glows a little into the wet air, so it reads as light
  if (vK < 3.5) sheath += (exp(-d / (uRes.y * 0.0032)) * 0.085 + exp(-d / (uRes.y * 0.0012)) * 0.1) * (1.0 - vHot) * smoothstep(uRes.y * 0.011, uRes.y * 0.006, d);
  vec3 col = (vC * core + vC * tint * (inner + sheath) * (1.0 - core)) * energy * haze * uBoost;
  o = vec4(col, 1.0);
}
`;

export function makeBolt(maxInstances) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const data = new Float32Array(maxInstances * 12);
  const ib = new THREE.InstancedInterleavedBuffer(data, 12);
  ib.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0));
  geo.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  geo.setAttribute('iC', new THREE.InterleavedBufferAttribute(ib, 4, 8));
  geo.instanceCount = 0;
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uViewProj: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uFocal: { value: 1000 }, uMinPx: { value: 0.8 },
      uDepth: { value: null }, uNear: { value: 0.03 }, uHaze: { value: 0.00018 }, uBoost: { value: 1 }, uHotWiden: { value: 0 },
    },
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return {
    set(src, count) {
      const n = Math.min(count, maxInstances);
      data.set(src.subarray(0, n * 12));
      ib.clearUpdateRanges();
      ib.addUpdateRange(0, Math.max(1, n) * 12);
      ib.needsUpdate = true;
      geo.instanceCount = n;
    },
    // draw into `target` (cleared by the caller)
    render(renderer, target, cam, depth, width, height, { minPx = 0.8, boost = 1, hotWiden = 0 } = {}) {
      const u = material.uniforms;
      u.uViewProj.value.copy(cam.viewProj);
      u.uRes.value.set(width, height);
      u.uFocal.value = height / (2 * cam.tan[1]);
      u.uMinPx.value = minPx;
      u.uBoost.value = boost;
      u.uHotWiden.value = hotWiden;
      u.uDepth.value = depth;
      u.uNear.value = cam.near;
      if (!geo.instanceCount) return;
      renderer.setRenderTarget(target);
      renderer.render(mesh, dummyCamera);
    },
  };
}
