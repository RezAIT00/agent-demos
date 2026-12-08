// Real panes in front of rooms we can see into: a faint reflection of the street,
// breath-like condensation in the lower corners, and beaded rain on the outside.
import * as THREE from 'three';
import { HEAD } from './glsl.js';
import { dummyCamera } from './context.js';

const VERT = /* glsl */ `precision highp float;
in vec3 position;
in vec2 uv;
uniform mat4 uViewProj;
out vec3 vW;
out vec2 vUv;
void main() { vW = position; vUv = uv; gl_Position = uViewProj * vec4(position, 1.0); }
`;

const FRAG = HEAD + /* glsl */ `
in vec3 vW;
in vec2 vUv;
uniform samplerCube uEnv;
uniform sampler2D uDepth;
uniform sampler2D uNoise;
uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform vec3 uNormal;
uniform vec3 uTangent;
uniform vec2 uSize;
uniform vec2 uRes;
uniform float uNear;
out vec4 o;

// beads on a jittered grid: returns xy = slope of the dome, z = coverage
vec3 beads(vec2 p, float cell, float keep, float seed, float px) {
  vec2 id = floor(p / cell);
  vec3 h = hash32(id + seed);
  if (h.z > keep) return vec3(0.0);
  vec2 d = (fract(p / cell) - 0.25 - 0.5 * h.xy) * cell;
  float r = cell * (0.1 + 0.2 * fract(h.z * 7.31));
  float x = length(d) / r;
  // pixel footprint comes from outside: derivatives are undefined after an early return
  float aa = clamp(px / r, 0.02, 1.0);
  float cov = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, x);
  return vec3((d / r) / max(1.0, x), cov);
}

void main() {
  float sd = texture(uDepth, gl_FragCoord.xy / uRes).r;
  float z = dot(vW - uCamPos, uCamFwd);
  if (sd > 0.0 && uNear / sd < z - 0.004) discard;
  vec2 p = vUv * uSize;
  float px = 0.7 * length(fwidth(p));
  vec3 V = normalize(uCamPos - vW);
  vec3 N = uNormal;
  vec3 up = vec3(0.0, 1.0, 0.0);
  // old glass is never quite flat
  vec2 wav = texture(uNoise, p * 0.9).gb - 0.5;
  vec3 Ng = normalize(N + (uTangent * wav.x + up * wav.y) * 0.016);
  float F = 0.045 + 0.95 * pow(1.0 - saturate1(abs(dot(Ng, V))), 5.0);
  vec3 col = textureLod(uEnv, reflect(-V, Ng), 3.0).rgb * F * 1.5;
  float alpha = F;

  // condensation: a milky veil with a ragged edge, wiped where drops have run
  vec2 q = vUv;
  float corner = 1.0 - smoothstep(0.0, 0.3, length(vec2(min(q.x, 1.0 - q.x) * 1.5, q.y)));
  float low = 1.0 - smoothstep(0.0, 0.16, q.y);
  float nse = texture(uNoise, p * 2.3).r;
  float fog = saturate1((max(corner, low * 0.7) + (nse - 0.55) * 0.55) * 1.2);
  float lane = floor(p.x / 0.11);
  vec3 lh = hash32(vec2(lane, 3.7));
  float run = smoothstep(0.004, 0.001, abs(p.x - (lane + 0.2 + 0.6 * lh.x) * 0.11 - 0.0011 * sin(p.y * 43.0 + lh.y * 6.0))) * step(lh.z, 0.55) * step(q.y, 0.25 + 0.6 * lh.y);
  fog *= 1.0 - run;
  vec3 room = textureLod(uEnv, -N, 4.0).rgb;
  vec3 veil = vec3(0.045, 0.028, 0.018) + textureLod(uEnv, N, 5.0).rgb * 0.12 + room * 0.02;
  vec3 mist = beads(p, 0.0028, 0.9, 11.0, px);
  veil *= 0.8 + 0.7 * mist.z * saturate1(0.5 - mist.y);
  col = col * (1.0 - fog * 0.4) + veil * fog * 0.42;
  alpha = max(alpha, fog * 0.38);

  // drops standing on the outer face, each a tiny lens of the street
  vec3 b1 = beads(p + 0.37, 0.04, 0.22, 5.0, px);
  vec3 b2 = beads(p, 0.014, 0.1, 23.0, px);
  vec3 b = b1.z > 0.0 ? b1 : b2;
  float cov = b.z;
  if (cov > 0.0) {
    float h = sqrt(max(0.0, 1.0 - dot(b.xy, b.xy)));
    vec3 bn = normalize(N * (h + 0.25) + (uTangent * b.x + up * b.y));
    vec3 through = normalize(-V + (uTangent * b.x + up * b.y) * 1.5);
    vec3 lens = textureLod(uEnv, reflect(-V, bn), 1.0).rgb * (0.04 + 0.22 * pow(1.0 - saturate1(dot(bn, V)), 3.0));
    // a bright crescent low in each bead where it gathers light from above
    float cres = saturate1(-b.y - 0.15) * max(0.0, 1.0 - dot(b.xy, b.xy));
    lens += (textureLod(uEnv, through, 3.0).rgb * 0.4 + vec3(0.05, 0.036, 0.028)) * cres * 1.2;
    // a pinpoint of the sky in the upper half
    lens += vec3(0.05, 0.05, 0.07) * smoothstep(0.3, 0.0, length(b.xy - vec2(-0.2, 0.42)));
    float soft = 1.0 - smoothstep(0.55, 1.0, length(b.xy));
    col = mix(col, lens + col * 0.5, cov * 0.75 * (0.35 + 0.65 * soft));
    alpha = mix(alpha, 0.05, cov * 0.75 * soft);
  }
  o = vec4(max(col, 0.0), clamp(alpha, 0.0, 1.0));
}
`;

export function makeGlass(panes, noise) {
  const geo = new THREE.BufferGeometry();
  const pos = [], uv = [], idx = [];
  const meshes = panes.map((p) => {
    const t = [p.n[2], 0, -p.n[0]];
    const at = (u, v) => [p.c[0] + t[0] * (u - 0.5) * p.w, p.c[1] + (v - 0.5) * p.h, p.c[2] + t[2] * (u - 0.5) * p.w];
    const g = new THREE.BufferGeometry();
    pos.length = 0; uv.length = 0; idx.length = 0;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(...at(u, v)); uv.push(u, v); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: {
        uViewProj: { value: new THREE.Matrix4() }, uEnv: { value: null }, uDepth: { value: null }, uNoise: { value: noise },
        uCamPos: { value: new THREE.Vector3() }, uCamFwd: { value: new THREE.Vector3() }, uNormal: { value: new THREE.Vector3(...p.n) },
        uTangent: { value: new THREE.Vector3(...t) }, uSize: { value: new THREE.Vector2(p.w, p.h) }, uRes: { value: new THREE.Vector2() }, uNear: { value: 0.03 },
      },
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.userData = { c: p.c, n: p.n, r: Math.hypot(p.w, p.h) / 2 };
    return mesh;
  });
  geo.dispose();
  return {
    render(renderer, target, cam, { env, depth, width, height }) {
      for (const m of meshes) {
        const { c, n, r } = m.userData;
        const d = [cam.pos[0] - c[0], cam.pos[1] - c[1], cam.pos[2] - c[2]];
        // only the street side, and only when close enough to matter
        if (d[0] * n[0] + d[1] * n[1] + d[2] * n[2] < 0 || Math.hypot(...d) > 45) continue;
        if (!cam.sees([c[0] - r, c[1] - r, c[2] - r], [c[0] + r, c[1] + r, c[2] + r])) continue;
        const u = m.material.uniforms;
        u.uViewProj.value.copy(cam.viewProj);
        u.uCamPos.value.set(...cam.pos);
        u.uCamFwd.value.set(...cam.fwd);
        u.uEnv.value = env;
        u.uDepth.value = depth;
        u.uRes.value.set(width, height);
        u.uNear.value = cam.near;
        renderer.setRenderTarget(target);
        renderer.render(m, dummyCamera);
      }
    },
  };
}
