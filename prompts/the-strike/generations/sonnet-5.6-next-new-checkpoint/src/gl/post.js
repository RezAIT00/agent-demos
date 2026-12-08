// Lens and eye: depth of field, glare, exposure, AgX, vignette, grain.
import { HEAD } from './glsl.js';
import { Pass, target } from './context.js';
import * as THREE from 'three';

const COPY = HEAD + /* glsl */ `
uniform sampler2D uTex;
uniform float uWeight;
in vec2 vUv;
out vec4 o;
void main() { o = texture(uTex, vUv) * uWeight; }
`;

// half-res colour with signed circle of confusion in alpha
const COC = HEAD + /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform float uNear;
uniform float uFocus;
uniform float uCocScale;
uniform float uMaxCoc;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 o;
float cocAt(vec2 uv) {
  float d = texture(uDepth, uv).r;
  float z = d <= 0.0 ? 1e5 : uNear / d;
  return clamp(uCocScale * (1.0 / uFocus - 1.0 / z), -uMaxCoc, uMaxCoc);
}
void main() {
  vec3 c = vec3(0.0);
  float w = 0.0, coc = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 uv = vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uTexel;
    vec3 s = texture(uColor, uv).rgb;
    float k = 1.0 / (1.0 + max(s.r, max(s.g, s.b)) * 0.03);
    c += s * k;
    w += k;
    float cc = cocAt(uv);
    if (i == 0 || abs(cc) > abs(coc)) coc = cc;
  }
  o = vec4(c / w, coc);
}
`;

const BLUR = HEAD + /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uSeed;
in vec2 vUv;
out vec4 o;
void main() {
  vec4 c = texture(uTex, vUv);
  float radius = abs(c.a) * 0.5;
  // let near, blurred neighbours spill over sharp pixels
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.399963;
    float r = sqrt((float(i) + 0.5) / 12.0) * 16.0;
    float n = texture(uTex, vUv + vec2(cos(a), sin(a)) * r * uTexel).a * 0.5;
    if (n > r * 0.7) radius = max(radius, n);
  }
  vec3 sum = c.rgb;
  float total = 1.0;
  if (radius > 0.4) {
    float rot = hash12(gl_FragCoord.xy + uSeed) * TAU;
    for (int i = 0; i < 64; i++) {
      float fi = (float(i) + 0.5) / 64.0;
      float a = rot + float(i) * 2.399963;
      float r = sqrt(fi) * radius;
      vec4 s = texture(uTex, vUv + vec2(cos(a), sin(a)) * r * uTexel);
      float sr = abs(s.a) * 0.5;
      // behind the centre: cannot bleed further than the centre is blurred
      if (s.a < c.a) sr = min(sr, abs(c.a) * 0.5 + 0.5);
      float w = smoothstep(r - 0.7, r + 0.7, sr);
      sum += mix(sum / total, s.rgb, w);
      total += 1.0;
    }
  }
  o = vec4(sum / total, c.a);
}
`;

const DOF_MIX = HEAD + /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uBlur;
uniform sampler2D uDepth;
uniform float uNear;
uniform float uFocus;
uniform float uCocScale;
uniform float uMaxCoc;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 s = texture(uColor, vUv).rgb;
  float d = texture(uDepth, vUv).r;
  float z = d <= 0.0 ? 1e5 : uNear / d;
  float coc = abs(clamp(uCocScale * (1.0 / uFocus - 1.0 / z), -uMaxCoc, uMaxCoc));
  vec4 b = texture(uBlur, vUv);
  float k = smoothstep(0.7, 2.8, max(coc, b.a > 0.0 ? 0.0 : -b.a));
  o = vec4(mix(s, b.rgb, k), 1.0);
}
`;

const DOWN = HEAD + /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uFirst;
in vec2 vUv;
out vec4 o;
vec3 tap(vec2 d) {
  vec3 c = texture(uTex, vUv + d * uTexel).rgb;
  if (uFirst > 0.5) c /= 1.0 + max(c.r, max(c.g, c.b)) * 0.004;
  return c;
}
void main() {
  vec3 a = tap(vec2(-2, 2)), b = tap(vec2(0, 2)), c = tap(vec2(2, 2));
  vec3 d = tap(vec2(-2, 0)), e = tap(vec2(0, 0)), f = tap(vec2(2, 0));
  vec3 g = tap(vec2(-2, -2)), h = tap(vec2(0, -2)), i = tap(vec2(2, -2));
  vec3 j = tap(vec2(-1, 1)), k = tap(vec2(1, 1)), l = tap(vec2(-1, -1)), m = tap(vec2(1, -1));
  o = vec4(e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125, 1.0);
}
`;

const UP = HEAD + /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uWeight;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 4.0;
  c += (texture(uTex, vUv + vec2(uTexel.x, 0.0)).rgb + texture(uTex, vUv - vec2(uTexel.x, 0.0)).rgb + texture(uTex, vUv + vec2(0.0, uTexel.y)).rgb + texture(uTex, vUv - vec2(0.0, uTexel.y)).rgb) * 2.0;
  c += texture(uTex, vUv + uTexel).rgb + texture(uTex, vUv - uTexel).rgb + texture(uTex, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture(uTex, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  o = vec4(c / 16.0 * uWeight, 1.0);
}
`;

const TONE = HEAD + /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uBloom;
uniform float uExposure;
uniform float uBloomK;
in vec2 vUv;
out vec4 o;
vec3 agxCurve(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 v) {
  const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  v = inM * max(v, 0.0);
  v = clamp(log2(max(v, 1e-10)), -12.47393, 4.026069);
  v = (v + 12.47393) / 16.5;
  v = agxCurve(v);
  // a slightly punchier look: deeper blacks, richer colour
  float luma = dot(v, vec3(0.2126, 0.7152, 0.0722));
  v = pow(max(v, 0.0), vec3(1.14));
  v = luma + 1.22 * (v - luma);
  return clamp(outM * v, 0.0, 1.0);
}
void main() {
  vec3 c = texture(uColor, vUv).rgb;
  vec3 b = texture(uBloom, vUv).rgb;
  // veiling glare of a wet lens
  c = mix(c, b, uBloomK) + b * 0.012;
  c *= uExposure;
  // night white balance, set between tungsten and daylight: lamps stay warm, sky goes deep blue
  c *= vec3(0.885, 0.995, 1.19);
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot(q * vec2(1.0, 0.72), q * vec2(1.0, 0.72)) * 0.55;
  vec3 v = agx(c);
  // never clip to paper white
  v = v - max(v - 0.9, 0.0) * 0.45;
  o = vec4(v, 1.0);
}
`;

const FINAL = HEAD + /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uSeed;
uniform float uScale;
uniform float uGrain;
in vec2 vUv;
out vec4 o;
void main() {
  // tent-weighted resolve of the supersampled image
  vec2 d = uTexel * uScale * 0.27;
  vec3 c = texture(uTex, vUv + vec2(-d.x, -d.y)).rgb + texture(uTex, vUv + vec2(d.x, -d.y)).rgb;
  c += texture(uTex, vUv + vec2(-d.x, d.y)).rgb + texture(uTex, vUv + vec2(d.x, d.y)).rgb;
  c *= 0.25;
  vec3 h = hash32(gl_FragCoord.xy + uSeed * 61.7);
  vec3 h2 = hash32(gl_FragCoord.xy * 1.37 + uSeed * 17.3);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float g = (h.x + h.y - 1.0) * uGrain * (0.35 + 0.65 * (1.0 - lum)) * (0.25 + 0.75 * smoothstep(0.0, 0.12, lum));
  c += g;
  c += (h2 - 0.5 + (h - 0.5) * 0.001) / 255.0;
  o = vec4(c, 1.0);
}
`;

export function makePost() {
  const t = (v) => ({ value: v });
  const copy = new Pass(COPY, { uTex: t(null), uWeight: t(1) }, { blending: 'add' });
  const blit = new Pass(COPY, { uTex: t(null), uWeight: t(1) });
  const coc = new Pass(COC, { uColor: t(null), uDepth: t(null), uNear: t(0.03), uFocus: t(5), uCocScale: t(0), uMaxCoc: t(30), uTexel: t(new THREE.Vector2()) });
  const blur = new Pass(BLUR, { uTex: t(null), uTexel: t(new THREE.Vector2()), uSeed: t(0) });
  const dofMix = new Pass(DOF_MIX, { uColor: t(null), uBlur: t(null), uDepth: t(null), uNear: t(0.03), uFocus: t(5), uCocScale: t(0), uMaxCoc: t(30) });
  const down = new Pass(DOWN, { uTex: t(null), uTexel: t(new THREE.Vector2()), uFirst: t(0) });
  const up = new Pass(UP, { uTex: t(null), uTexel: t(new THREE.Vector2()), uWeight: t(1) }, { blending: 'add' });
  const tone = new Pass(TONE, { uColor: t(null), uBloom: t(null), uExposure: t(1), uBloomK: t(0.06) });
  const final = new Pass(FINAL, { uTex: t(null), uTexel: t(new THREE.Vector2()), uSeed: t(0), uScale: t(1.5), uGrain: t(0.02) });

  let size = null;
  let targets = null;
  const resize = (w, h) => {
    if (size && size[0] === w && size[1] === h) return;
    size = [w, h];
    if (targets) for (const k of Object.values(targets)) (Array.isArray(k) ? k : [k]).forEach((r) => r.dispose());
    const mips = [];
    let mw = w >> 1, mh = h >> 1;
    for (let i = 0; i < 6 && mw > 4 && mh > 4; i++) {
      mips.push(target(mw, mh));
      mw >>= 1;
      mh >>= 1;
    }
    targets = { half: target(w >> 1, h >> 1), blur: target(w >> 1, h >> 1), dof: target(w, h), mips, ldr: target(w, h) };
  };

  return {
    copy, blit, resize,
    // depth of field; returns the target holding the result (or the input)
    dof(renderer, color, depth, { focus, aperture, near, focal, width, height, seed }) {
      resize(width, height);
      // blur radius in full-res pixels per dioptre of defocus
      const scale = 0.5 * aperture * focal;
      const maxCoc = height * 0.024;
      const worst = Math.min(maxCoc, scale * Math.max(1 / focus, Math.abs(1 / focus - 1 / 0.5)));
      if (worst < 0.9) return color;
      coc.uniforms.uColor.value = color.texture;
      coc.uniforms.uDepth.value = depth;
      coc.uniforms.uNear.value = near;
      coc.uniforms.uFocus.value = focus;
      coc.uniforms.uCocScale.value = scale;
      coc.uniforms.uMaxCoc.value = maxCoc;
      coc.uniforms.uTexel.value.set(1 / width, 1 / height);
      coc.render(renderer, targets.half);
      blur.uniforms.uTex.value = targets.half.texture;
      blur.uniforms.uTexel.value.set(2 / width, 2 / height);
      blur.uniforms.uSeed.value = seed;
      blur.render(renderer, targets.blur);
      const m = dofMix.uniforms;
      m.uColor.value = color.texture;
      m.uBlur.value = targets.blur.texture;
      m.uDepth.value = depth;
      m.uNear.value = near;
      m.uFocus.value = focus;
      m.uCocScale.value = scale;
      m.uMaxCoc.value = maxCoc;
      dofMix.render(renderer, targets.dof);
      return targets.dof;
    },
    finish(renderer, color, outTarget, { exposure, width, height, outWidth, outHeight, seed, grain = 0.02 }) {
      resize(width, height);
      const mips = targets.mips;
      let src = color;
      for (let i = 0; i < mips.length; i++) {
        down.uniforms.uTex.value = src.texture;
        down.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
        down.uniforms.uFirst.value = i === 0 ? 1 : 0;
        down.render(renderer, mips[i]);
        src = mips[i];
      }
      for (let i = mips.length - 1; i > 0; i--) {
        up.uniforms.uTex.value = mips[i].texture;
        up.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height);
        up.uniforms.uWeight.value = 0.82;
        up.render(renderer, mips[i - 1]);
      }
      tone.uniforms.uColor.value = color.texture;
      tone.uniforms.uBloom.value = mips[0].texture;
      tone.uniforms.uExposure.value = exposure;
      tone.uniforms.uBloomK.value = 0.055;
      tone.render(renderer, targets.ldr);
      final.uniforms.uTex.value = targets.ldr.texture;
      final.uniforms.uTexel.value.set(1 / width, 1 / height);
      final.uniforms.uScale.value = width / outWidth;
      final.uniforms.uSeed.value = seed;
      final.uniforms.uGrain.value = grain;
      final.render(renderer, outTarget);
    },
  };
}
