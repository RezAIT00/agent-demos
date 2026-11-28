// ASCENDANT HDR post stack (WP-A). Replaces the engine's final pass.
//
//   scene (RGBA16F, engine.hdr)
//     -> bloom chain   : 13-tap dual-filter downsample (Karis-averaged, pre-exposed) + 9-tap tent upsample, energy-conserving lerp
//     -> flare pass    : ghosts + halo + anamorphic streak + god-rays from the exposed chain (1/4 res, one pass)
//     -> composite     : exposure * (mix(scene, bloom, strength) + flare), warp/heat/hit/fade hooks, chromatic aberration, tone map,
//                        colour grade, vignette  -> RGBA8 (sRGB encoded)
//     -> final         : FXAA 3.11 + film grain + triangular dither -> canvas
//     -> meter         : 3 tiny passes (log-luminance average, centre weighted, dark pixels ignored) + eye adaptation in a 1x1 float RT
//   No CPU read-backs anywhere; everything is deterministic (adaptation uses the simulation dt, noise uses engine.frame).
//
// Engine.post fields read here (all optional, defaults in DEFAULTS below):
//   exposure (manual value when auto=false; with auto=true it is a brightness trim relative to 0.5: 1.0 = +1 EV)  auto  ev  key  adaptStrength(0..1, 1 = meter everything to mid-grey)  lref  exposureMin/Max  adaptBright/adaptDark (seconds)
//   bloom{strength,radius,clamp}  tonemap('aces'|'agx'|'agxPunchy'|'neutral')  chroma  vignette  grain  saturation  contrast  split
//   flare  streak  rays   letterbox (0..0.5: height fraction of each black bar, e.g. 0.1 = ~2.35:1 at 16:9)   fx{warp,hit,heat,fade}
import * as THREE from 'three';

export const TONEMAPPERS = ['aces', 'agx', 'agxPunchy', 'neutral'];

export const QUALITY = {
  ultra: { level: 2, bloomLevels: 7, flare: true, streak: true, rays: false, fxaaSteps: 12, grain: true },   // rays: experimental radial pass, off in every preset (flat glow without occluders)
  high: { level: 1, bloomLevels: 6, flare: true, streak: true, rays: false, fxaaSteps: 8, grain: true },
  medium: { level: 0, bloomLevels: 5, flare: false, streak: false, rays: false, fxaaSteps: 4, grain: false },
};

export const DEFAULTS = {
  enabled: true,
  auto: true, exposure: 0.5, ev: 0, key: 0.35, adaptStrength: 0.5, adaptStrengthDark: 0.72, sparseLit: 1, highlightCap: 2.6, highlightSat: 0.45, lref: 0.3, exposureMin: 0.004, exposureMax: 40, adaptBright: 0.3, adaptDark: 0.9,
  tonemap: 'agxPunchy',
  chroma: 0.0013, vignette: 0.32, grain: 0.022, saturation: 1.09, contrast: 0.19, split: 1.0,
  flare: 0.5, streak: 0.5, rays: 0.35, halation: 0,
};
export const BLOOM_DEFAULTS = { strength: 0.17, radius: 0.74, clamp: 150 };

/** Look presets for engine.setLook(name). 'game' = the shipped defaults. 'film' = richer cinematic grade for the showcase video: more bloom / contrast / grain,
 *  gentle teal-orange split toning, a touch more flare, and red-orange HALATION (light bleeding around blinding highlights, like film base scatter). */
export const LOOKS = {
  game: { post: { contrast: DEFAULTS.contrast, saturation: DEFAULTS.saturation, grain: DEFAULTS.grain, vignette: DEFAULTS.vignette, split: DEFAULTS.split, chroma: DEFAULTS.chroma, halation: 0, flare: DEFAULTS.flare, streak: DEFAULTS.streak, highlightSat: DEFAULTS.highlightSat },
          bloom: { strength: BLOOM_DEFAULTS.strength, radius: BLOOM_DEFAULTS.radius } },
  film: { post: { contrast: 0.27, saturation: 1.13, grain: 0.034, vignette: 0.40, split: 1.9, chroma: 0.0019, halation: 0.45, flare: 0.62, streak: 0.55, highlightSat: 0.6 },
          bloom: { strength: 0.225, radius: 0.76 } },
};
export function applyLook(post, name) {
  const L = LOOKS[name]; if (!L) return false;
  Object.assign(post, L.post); if (!post.bloom) post.bloom = {}; Object.assign(post.bloom, L.bloom);
  return true;
}

const VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const HEAD = /* glsl */ `
precision highp float;
varying vec2 vUv;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
float luma(vec3 c) { return dot(c, LUMA); }
`;

// ---------------------------------------------------------------------------------------------------------------------------------
const FS_FILL = HEAD + /* glsl */ `
uniform vec4 uValue;
void main() { gl_FragColor = uValue; }
`;

const FS_DOWN = HEAD + /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
#ifdef FIRST
uniform sampler2D tExp;
uniform float uAutoExp;
uniform float uManualExp;
uniform float uClamp;
#endif
// rgb = (exposed) colour, a = 'blinding source' flag: raw scene radiance >> a sunlit white surface (stars, suns - never engines/lamps).
vec4 fetch(vec2 uv, float E) {
#ifdef FIRST
  vec3 raw = clamp(texture2D(tSrc, uv).rgb, 0.0, 6e4); // also scrubs +-Inf / NaN on GPUs that resolve min/max toward the finite operand
  vec4 c = vec4(raw * E, smoothstep(150.0, 450.0, luma(raw)));
  c.rgb *= min(1.0, uClamp / max(luma(c.rgb), 1e-4));   // hue-preserving ceiling: a star cannot flood the frame
  return c;
#else
  return texture2D(tSrc, uv);
#endif
}
void main() {
  float E = 1.0;
#ifdef FIRST
  E = mix(uManualExp, texture2D(tExp, vec2(0.5)).r, uAutoExp);
#endif
  vec2 t = uTexel, uv = vUv;
  vec4 a = fetch(uv + t * vec2(-2.0, -2.0), E), b = fetch(uv + t * vec2(0.0, -2.0), E), c = fetch(uv + t * vec2(2.0, -2.0), E);
  vec4 d = fetch(uv + t * vec2(-2.0, 0.0), E),  e = fetch(uv, E),                        f = fetch(uv + t * vec2(2.0, 0.0), E);
  vec4 g = fetch(uv + t * vec2(-2.0, 2.0), E),  h = fetch(uv + t * vec2(0.0, 2.0), E),  i = fetch(uv + t * vec2(2.0, 2.0), E);
  vec4 j = fetch(uv + t * vec2(-1.0, -1.0), E), k = fetch(uv + t * vec2(1.0, -1.0), E);
  vec4 l = fetch(uv + t * vec2(-1.0, 1.0), E),  m = fetch(uv + t * vec2(1.0, 1.0), E);
  float fa = e.a * 0.125 + (a.a + c.a + g.a + i.a) * 0.03125 + (b.a + d.a + f.a + h.a) * 0.0625 + (j.a + k.a + l.a + m.a) * 0.125;
#ifdef FIRST
  vec3 g0 = (a.rgb + b.rgb + d.rgb + e.rgb) * 0.25, g1 = (b.rgb + c.rgb + e.rgb + f.rgb) * 0.25, g2 = (d.rgb + e.rgb + g.rgb + h.rgb) * 0.25;
  vec3 g3 = (e.rgb + f.rgb + h.rgb + i.rgb) * 0.25, g4 = (j.rgb + k.rgb + l.rgb + m.rgb) * 0.25;
  float w0 = 0.125 / (1.0 + luma(g0)), w1 = 0.125 / (1.0 + luma(g1)), w2 = 0.125 / (1.0 + luma(g2)), w3 = 0.125 / (1.0 + luma(g3)), w4 = 0.5 / (1.0 + luma(g4));
  vec3 r = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
#else
  vec3 r = e.rgb * 0.125 + (a.rgb + c.rgb + g.rgb + i.rgb) * 0.03125 + (b.rgb + d.rgb + f.rgb + h.rgb) * 0.0625 + (j.rgb + k.rgb + l.rgb + m.rgb) * 0.125;
#endif
  gl_FragColor = vec4(r, fa);
}
`;

const FS_UP = HEAD + /* glsl */ `
uniform sampler2D tLow;
uniform sampler2D tHigh;
uniform vec2 uTexelLow;
uniform float uRadius;
void main() {
  vec2 t = uTexelLow;
  vec4 s = texture2D(tLow, vUv) * 4.0;
  s += (texture2D(tLow, vUv + vec2(-t.x, 0.0)) + texture2D(tLow, vUv + vec2(t.x, 0.0)) +
        texture2D(tLow, vUv + vec2(0.0, -t.y)) + texture2D(tLow, vUv + vec2(0.0, t.y))) * 2.0;
  s += texture2D(tLow, vUv + vec2(-t.x, -t.y)) + texture2D(tLow, vUv + vec2(t.x, -t.y)) +
       texture2D(tLow, vUv + vec2(-t.x, t.y)) + texture2D(tLow, vUv + vec2(t.x, t.y));
  s *= (1.0 / 16.0);
  gl_FragColor = mix(texture2D(tHigh, vUv), s, uRadius);
}
`;

// ---- metering ---------------------------------------------------------------------------------------------------------------------
const FS_METER1 = HEAD + /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
// rgb = (w * log2(L), w, w * min(L, 12)): weighted log-average AND capped linear average of the LIT pixels. Black space and the faint
// night side of a planet (w -> 0) are ignored, so a dark planet cannot make the exposure run away and blow out the lit hull.
// a = 'blinding' fraction (raw luma >> a sunlit white): the star disk. Its AREA (not its brightness) lowers the exposure, so a star that floods the
// frame pulls the whole image down (and its granulation / limb darkening shows) while a small distant disk barely matters.
vec4 tap(vec2 uv) {
  vec3 c = clamp(texture2D(tSrc, uv).rgb, 0.0, 6e4);
  float l = luma(c);
  float w = smoothstep(0.04, 0.2, l);
  return vec4(w * log2(clamp(l, 0.04, 64.0)), w, w * min(l, 12.0), smoothstep(40.0, 200.0, l));    // clamped so a star disk cannot dominate
}
void main() {
  vec4 acc = vec4(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) acc += tap(vUv + (vec2(float(x), float(y)) - 1.5) * 2.0 * uTexel);
  acc *= (1.0 / 16.0);
  float cw = mix(0.4, 1.0, 1.0 - smoothstep(0.25, 1.05, length((vUv - 0.5) * 2.0))); // centre weighted
  gl_FragColor = acc * cw;
}
`;
const FS_METER2 = HEAD + /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
void main() {
  vec4 acc = vec4(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) acc += texture2D(tSrc, vUv + (vec2(float(x), float(y)) - 1.5) * 2.0 * uTexel);
  gl_FragColor = acc * (1.0 / 16.0);
}
`;
// ---- feature meter: mean luminance of AURORA-CLASS light only (0.2 .. ~4 radiance; weight fades to 0 by 5.5), per 8x8 block, centre weighted. Hot emitters (engines, lamps,
// explosions), sun disks and stars are rejected, so they can never trigger the sparse-lit rule / highlight cap; aurora curtains, city-light clusters and lit ground do.
const FS_FEAT1 = HEAD + /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
float tapf(vec2 uv) {
  float l = luma(clamp(texture2D(tSrc, uv).rgb, 0.0, 6e4));
  return smoothstep(0.04, 0.2, l) * l * (1.0 - smoothstep(3.0, 5.5, l));
}
void main() {
  float acc = 0.0;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) acc += tapf(vUv + (vec2(float(x), float(y)) - 1.5) * 2.0 * uTexel);
  acc *= (1.0 / 16.0);
  gl_FragColor = vec4(acc, 0.0, 0.0, 1.0);
}
`;
// erosion + max pooling of the feature luminance: a feature must cover >= 2x2 blocks (16x16 px) to register, so stars / engine glints / lamps never do.
const FS_POOL1 = HEAD + /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uSize;
float f(ivec2 c) { return texelFetch(tSrc, clamp(c, ivec2(0), ivec2(uSize) - 1), 0).r; }
void main() {
  ivec2 o = ivec2(gl_FragCoord.xy) * 4;
  float m = 0.0;
  for (int sy = 0; sy < 2; sy++) for (int sx = 0; sx < 2; sx++) {
    ivec2 b = o + ivec2(sx * 2, sy * 2);
    m = max(m, min(min(f(b), f(b + ivec2(1, 0))), min(f(b + ivec2(0, 1)), f(b + ivec2(1, 1)))));
  }
  gl_FragColor = vec4(m, 0.0, 0.0, 1.0);
}
`;
const FS_POOL2 = HEAD + /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uSize;
void main() {
  ivec2 o = ivec2(gl_FragCoord.xy) * 4;
  float m = 0.0;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) m = max(m, texelFetch(tSrc, clamp(o + ivec2(x, y), ivec2(0), ivec2(uSize) - 1), 0).r);
  gl_FragColor = vec4(m, 0.0, 0.0, 1.0);
}
`;
const FS_METER3 = HEAD + /* glsl */ `
uniform sampler2D tSrc;
uniform sampler2D tPrev;
uniform sampler2D tFeat;   // aurora-class feature peak (FS_FEAT1 -> FS_POOL1 -> FS_POOL2), a few texels
uniform vec2 uFeatSize;
uniform float uDt, uKey, uEv, uMin, uMax, uTauBright, uTauDark, uSnap, uGamma, uGammaDark, uLref, uSparse, uHiCap;
void main() {
  vec4 acc = vec4(0.0);
  for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) acc += texture2D(tSrc, (vec2(float(x), float(y)) + 0.5) * 0.125);
  acc *= (1.0 / 64.0);
  // brightest sizeable AURORA-CLASS feature (8x8-px block mean of luminance 0.2..4, eroded so it must span >= 16x16 px): aurora curtains, city-light clusters, lit ground.
  // Stars / engines / lamps / suns are rejected (FS_FEAT1 + FS_POOL1), so deep-space night still sees only 'nothing lit'.
  float maxBlock = 0.0;
  ivec2 fsz = ivec2(uFeatSize);
  for (int y = 0; y < 18; y++) for (int x = 0; x < 32; x++) if (x < fsz.x && y < fsz.y) maxBlock = max(maxBlock, texelFetch(tFeat, ivec2(x, y), 0).r);
  float cover = acc.g;                                                            // (centre weighted) fraction of the frame that is genuinely lit
  float litLog = acc.r / max(acc.g, 1e-5), litLin = acc.b / max(acc.g, 1e-5);
  float lit = 0.5 * (litLog + log2(max(litLin, 1e-4)));                           // geometric mean of (log-average, capped linear average) of the lit pixels
  // a few stars are not a lit scene -> dark fallback (dark adaptation). But a sparse BRIGHT feature (aurora, city lights) IS the scene: the eye adapts to it, so the
  // night-side gain must not be applied on top of it (it would blow the feature out to white) -> treat it as lit even when its area is tiny (uSparse = post.sparseLit).
  float litBlend = max(smoothstep(0.003, 0.04, cover), uSparse * smoothstep(0.08, 0.25, maxBlock));
  float avgLog = mix(log2(0.012), lit, litBlend);
  // partial adaptation: E = key * (Lref / L)^gamma / Lref. gamma=1 would meter every scene to mid-grey (grey snow); 0.5 keeps bright scenes bright, dim ones moody
  // dusk / twilight / shade (a genuinely LIT scene darker than Lref) adapts harder (uGammaDark) so it still reads; bright scenes keep uGamma, empty space keeps the dark fallback
  float gam = mix(uGamma, uGammaDark, smoothstep(0.3, 0.06, exp2(avgLog)) * smoothstep(0.003, 0.04, cover));
  float target = uKey * exp2(uEv) * pow(uLref / exp2(avgLog), gam) / uLref;
  // a star that floods the frame (blinding AREA fraction acc.a) lowers the exposure like an eye adapting to glare: x0.9 at 1% of the frame, x0.35 at 9%, x0.1 at 20%
  float blind = clamp(acc.a, 0.0, 1.0);
  float flood = exp(-blind * 12.0);
  // highlight protection: the brightest LARGE non-blinding area (aurora curtains, lit ground, city clusters) must not be pushed past ~uHiCap exposed by the dim-sky-dominated average,
  // or its colour desaturates to white. Tiny emitters (engines, stars) and sun disks never register in maxBlock, so deep-space night / dusk readability are untouched.
  target = clamp(min(target * max(flood, 0.03), uHiCap / max(maxBlock, 0.05)), uMin, uMax);
  float prev = texture2D(tPrev, vec2(0.5)).r;
  float a = (uSnap > 0.5 || prev < 1e-6) ? 1.0 : 1.0 - exp(-uDt / (target < prev ? uTauBright : uTauDark));
  float e = exp2(mix(log2(max(prev, 1e-6)), log2(target), a));
  gl_FragColor = vec4(e, avgLog, target, maxBlock);   // alpha = aurora-class feature peak (diagnostics: readExposure().feature)
}
`;

// ---- lens flare / streak / god rays -----------------------------------------------------------------------------------------------
const FS_FLARE = HEAD + /* glsl */ `
uniform sampler2D tMip1;   // 1/4 res, exposed
uniform sampler2D tMip2;   // 1/8 res, exposed
uniform sampler2D tMip3;   // 1/16 res, exposed
uniform sampler2D tMip4;   // 1/32 res, exposed
uniform vec2 uTexel1, uTexel2, uTexel3, uTexel4;
uniform float uThreshold, uGhost, uStreak, uRays, uAspect, uSunVis;
uniform float uSizeT, uSizeGain;   // star apparent size: log2 position (0 = ~12 px radius .. 2 = ~48+ px) and a gain that fades ghosts of pin-point stars
uniform vec2 uSunUv;
vec3 bright(sampler2D tex, vec2 uv) {
  vec4 t = texture2D(tex, uv);                                   // a = fraction of 'blinding source' (raw radiance >> sunlit white) in this neighbourhood
  float l = luma(t.rgb);
  return t.rgb * smoothstep(uThreshold, uThreshold * 3.0, l) * smoothstep(0.02, 0.2, t.a);   // stars / suns / extreme glints flare; engines & lamps never do
}
void main() {
  vec3 res = vec3(0.0);
  vec2 flipped = vec2(1.0) - vUv;
  // --- ghosts: four scaled copies of the bright-source image about the screen centre (negative scale = mirrored through the centre, like real
  //     lens reflections). Scales stay in 0.45..0.85 so a ghost is never bigger than its source (a Chapman 'dispersal*i ~ 1' ghost is a 12x disc).
  if (uGhost > 0.0) {
    vec2 q = vUv - 0.5;
    for (int i = 0; i < 4; i++) {
      float k = i == 0 ? -0.5 : (i == 1 ? -0.85 : (i == 2 ? 0.45 : 0.8));
      vec2 p = 0.5 + q / k;
      vec3 tint = i == 0 ? vec3(0.55, 0.8, 1.0) : (i == 1 ? vec3(1.0, 0.72, 0.45) : (i == 2 ? vec3(0.78, 0.62, 1.0) : vec3(1.0, 0.7, 0.78)));   // cool / amber / violet / rose - never green
      float edge = 1.0 - smoothstep(0.38, 0.56, max(abs(p.x - 0.5), abs(p.y - 0.5)));      // ghosts of sources far off screen fade out
      // sharp minus blurred = a bright rim (hollow ghost, like a real lens reflection). The rim thickness follows the star's APPARENT size
      // (uSunPx = angular radius in screen px from engine.skyInfo): 1/8-res blur for small suns, 1/16 medium, 1/32 for a big close-up sun.
      vec3 blur = mix(mix(bright(tMip2, p), bright(tMip3, p), clamp(uSizeT, 0.0, 1.0)), bright(tMip4, p), clamp(uSizeT - 1.0, 0.0, 1.0));
      vec3 gs = max(bright(tMip1, p) - 0.9 * blur, 0.0);
      res += gs * mix(vec3(1.0), tint, 0.5) * edge * (i < 2 ? 1.0 : 0.55);
    }
    res *= uGhost * 0.011 * uSizeGain;
  }
  // --- anamorphic horizontal streak (cool tinted)
  if (uStreak > 0.0) {
    // three bands: sharp core from the 1/4-res mip, body from 1/8, long soft tail from 1/16. Each band samples at ~2 texels of ITS mip
    // so there are no gaps (no beading), and every band has unit energy.
    vec3 s1 = vec3(0.0), s2 = vec3(0.0), s3 = vec3(0.0), s4 = vec3(0.0); float n1 = 0.0, n2 = 0.0, n3 = 0.0, n4 = 0.0;
    for (int i = -24; i <= 24; i++) {                       // spacing = exactly 1 texel: a bilinear hat sampled every texel is a partition of unity (no comb)
      float k = float(i), ak = abs(k);
      float win = 1.0 - ak / 25.0; win *= win;
      float a1 = exp(-ak * 0.12) * win, a2 = exp(-ak * 0.10) * win, a3 = exp(-ak * 0.09) * win, a4 = exp(-ak * 0.08) * win;
      s1 += bright(tMip1, vUv + vec2(k * uTexel1.x, 0.0)) * a1; n1 += a1;
      s2 += bright(tMip2, vUv + vec2(k * uTexel2.x, 0.0)) * a2; n2 += a2;
      s3 += bright(tMip3, vUv + vec2(k * uTexel3.x, 0.0)) * a3; n3 += a3;
      s4 += bright(tMip4, vUv + vec2(k * uTexel4.x, 0.0)) * a4; n4 += a4;
    }
    // thin hot core + soft wide tail; the tail bands grow with the star's apparent size (a tiny distant star = a hairline, a close big one = a broad glare)
    float sb = clamp(uSizeT * 0.5, 0.0, 1.0);
    vec3 st = s1 / n1 * 1.0 + s2 / n2 * mix(0.3, 0.7, sb) + s3 / n3 * mix(0.12, 0.45, sb) + s4 / n4 * mix(0.06, 0.4, sb);
    res += st * vec3(0.4, 0.65, 1.5) * uStreak * 1.1;
  }
  // --- god rays: radial march toward the star's screen position
  if (uRays > 0.0 && uSunVis > 0.5) {
    vec2 dir = (uSunUv - vUv);
    vec2 stp = dir * (0.92 / 24.0);
    vec2 p = vUv + stp * 0.5; float decay = 1.0; vec3 ray = vec3(0.0);
    for (int i = 0; i < 24; i++) {
      ray += bright(tMip2, p) * decay;
      p += stp; decay *= 0.935;
    }
    float fall = 1.0 - smoothstep(0.0, 1.2, length((uSunUv - 0.5) * vec2(uAspect, 1.0)));  // fade as the star leaves the view
    res += ray * (1.0 / 24.0) * uRays * 1.6 * (0.35 + 0.65 * fall);
  }
  gl_FragColor = vec4(res, 1.0);
}
`;

// ---- composite: exposure, bloom, fx hooks, tone map, grade --------------------------------------------------------------------------
const FS_COMPOSITE = HEAD + /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D tBloomWide;   // 1/8-res bloom level (halation source)
uniform float uHalation;
uniform sampler2D tFlare;
uniform sampler2D tExp;
uniform float uAutoExp, uManualExp, uBloom, uFlareOn, uTonemap, uTime, uAspect, uHiSat;
uniform float uChroma, uVignette, uSat, uContrast, uSplit;
uniform vec4 uFx;          // warp, hit, heat, fade

// ---------- tone mappers (three.js r170 implementations, MIT; inputs are exposed linear sRGB) ----------
vec3 RRTAndODTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 tmAces(vec3 color) {
  const mat3 ACESInputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 ACESOutputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= 1.0 / 0.6;
  color = ACESInputMat * color; color = RRTAndODTFit(color); color = ACESOutputMat * color;
  return clamp(color, 0.0, 1.0);
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x; vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 tmAgx(vec3 color, bool punchy) {
  const mat3 AgXInsetMatrix = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 AgXOutsetMatrix = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float AgxMinEv = -12.47393; const float AgxMaxEv = 4.026069;
  color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
  color = AgXInsetMatrix * color;
  color = max(color, 1e-10); color = log2(color);
  color = (color - AgxMinEv) / (AgxMaxEv - AgxMinEv);
  color = clamp(color, 0.0, 1.0);
  color = agxContrast(color);
  if (punchy) { // Blender "Punchy" look: power 1.35, saturation 1.4 (applied in the sigmoid domain)
    float l = luma(color);
    color = pow(max(color, 0.0), vec3(1.35));
    color = l + 1.4 * (color - l);
  }
  color = AgXOutsetMatrix * color;
  color = pow(max(vec3(0.0), color), vec3(2.2));
  color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
  return clamp(color, 0.0, 1.0);
}
vec3 tmNeutral(vec3 color) {
  const float StartCompression = 0.8 - 0.04; const float Desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < StartCompression) return color;
  float d = 1.0 - StartCompression;
  float newPeak = 1.0 - d * d / (peak + d - StartCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (Desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}
vec3 tonemap(vec3 c) {
  if (uTonemap < 0.5) return tmAces(c);
  if (uTonemap < 1.5) return tmAgx(c, false);
  if (uTonemap < 2.5) return tmAgx(c, true);
  return clamp(tmNeutral(c), 0.0, 1.0);
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  float warp = uFx.x, hit = uFx.y, heat = uFx.z, fade = uFx.w;
  vec2 uv = vUv;
  vec2 dir = uv - 0.5;
  vec2 q = dir * vec2(uAspect, 1.0);
  float r = length(q);
  float E = mix(uManualExp, texture2D(tExp, vec2(0.5)).r, uAutoExp);

  // re-entry heat haze: wobbling refraction, stronger toward the edges
  if (heat > 0.001) {
    vec2 n = vec2(vnoise(uv * vec2(14.0, 9.0) + vec2(0.0, -uTime * 2.3)), vnoise(uv * vec2(12.0, 11.0) + vec2(5.2, -uTime * 1.9)));
    uv += (n - 0.5) * 0.016 * heat * (0.3 + smoothstep(0.1, 0.75, r));
    dir = uv - 0.5;
  }

  vec3 col;
  float ca = (uChroma * (0.25 + 2.2 * r * r) + 0.01 * hit) ;
  if (warp > 0.001) {
    // hyperspace: radial blur toward the centre with chromatic spread
    vec3 acc = vec3(0.0); float ws = 0.0;
    float spread = 0.05 + 0.06 * warp;
    float jit = ign(gl_FragCoord.xy + fract(uTime * 7.31) * vec2(91.7, 53.3));   // converts tap banding into fine noise
    for (int i = 0; i < 20; i++) {
      float f = (float(i) + jit) / 19.5;
      float s = f * warp * 0.32;
      float w = 1.0 - f * 0.5;
      vec3 smp = vec3(texture2D(tScene, 0.5 + dir * (1.0 - s * (1.0 + spread))).r,
                      texture2D(tScene, 0.5 + dir * (1.0 - s)).g,
                      texture2D(tScene, 0.5 + dir * (1.0 - s * (1.0 - spread))).b);
      acc += smp * w; ws += w;
    }
    col = acc / ws;
    col *= 1.0 + warp * 0.9 * smoothstep(0.05, 0.8, r);
  } else {
    vec2 off = dir * ca;
    col = vec3(texture2D(tScene, uv + off).r, texture2D(tScene, uv).g, texture2D(tScene, uv - off).b);
  }
  col = clamp(col, 0.0, 6e4) * E;

  // bloom: energy-conserving blend (bloom chain is already exposed)
  vec3 bloom = texture2D(tBloom, uv).rgb;
  col = mix(col, bloom, uBloom);
  col += texture2D(tFlare, uv).rgb * uFlareOn;
  // film halation (look 'film'): red-orange glow bleeding around BLINDING highlights only (blurred exposed luma above 2), from the wide bloom level
  if (uHalation > 0.0) {
    vec3 hw = texture2D(tBloomWide, uv).rgb;
    float hl = max(luma(hw) - 2.0, 0.0); hl = hl / (1.0 + 0.2 * hl);
    col += vec3(1.0, 0.30, 0.09) * hl * uHalation;
  }
  if (warp > 0.001) col += bloom * warp * 0.35;

  // re-entry plasma glow at the screen edges (HDR, so it blooms in the final grade)
  if (heat > 0.001) col += vec3(1.5, 0.5, 0.12) * heat * (0.03 + 0.5 * smoothstep(0.35, 1.0, r)) * (0.7 + 0.6 * vnoise(uv * vec2(9.0, 6.0) + vec2(0.0, -uTime * 1.5)));

  col = max(col, 0.0);
  // Coloured highlights keep their saturation through the filmic shoulder (aurora curtains, city lights, plasma, neon): over-saturate AROUND LUMA in proportion to the peak brightness
  // (2..7 exposed). Neutral colours (sunlit surfaces, snow, stars) are untouched; dim scenes are untouched.
  { float pk0 = max(col.r, max(col.g, col.b)), lm0 = luma(col); col = max(vec3(lm0) + (col - vec3(lm0)) * (1.0 + uHiSat * smoothstep(2.0, 7.0, pk0)), 0.0); }
  // Hue lock for blinding highlights (star disks, 1e3+): walk the colour to white along the straight line colour -> white (OUR path, chosen by peak
  // brightness) instead of leaving it to the per-channel clamp inside the tone curve, which can leave a cyan / green fringe on blue-heavy coronas.
  float pk = max(col.r, max(col.g, col.b));
  col = mix(col, vec3(pk), 0.9 * smoothstep(12.0, 400.0, pk));
  col = tonemap(col);

  // grade (display linear): saturation, cool shadows / warm highlights
  float l = luma(col);
  col = mix(vec3(l), col, uSat);
  col *= mix(vec3(1.0), vec3(0.93, 0.99, 1.10), (1.0 - smoothstep(0.0, 0.35, l)) * uSplit);  // cool shadows (multiplicative: black stays black)
  col *= mix(vec3(1.0), vec3(1.035, 1.0, 0.94), smoothstep(0.4, 1.0, l) * uSplit);          // warm highlights
  col *= 1.0 - uVignette * smoothstep(0.38, 1.25, r * 1.45);

  // damage flash
  if (hit > 0.001) {
    float e = smoothstep(0.30, 1.05, r * 1.35);
    col = mix(col, col * vec3(1.1, 0.35, 0.3) + vec3(0.20, 0.008, 0.0) * e, clamp(hit * (0.10 + 0.90 * e * e), 0.0, 1.0) * 0.85);
  }
  col *= 1.0 - fade;

  vec3 e = toSRGB(clamp(col, 0.0, 1.0));
  e = mix(e, e * e * (3.0 - 2.0 * e), uContrast);      // gentle S-curve in perceptual space
  gl_FragColor = vec4(e, 1.0);
}
`;

// ---- FXAA 3.11 (quality) + film grain + triangular dither -----------------------------------------------------------------------------
const FS_FINAL = HEAD + /* glsl */ `
uniform sampler2D tLdr;
uniform vec2 uTexel;
uniform float uFxaa;       // search steps (0 = off)
uniform float uGrain, uFrame, uBars;
float fl(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 fxaa(vec2 uv) {
  vec3 rgbM = texture2D(tLdr, uv).rgb;
  if (uFxaa < 0.5) return rgbM;
  vec2 rp = uTexel;
  float lumaM = fl(rgbM);
  float lumaS = fl(texture2D(tLdr, uv + vec2(0.0, rp.y)).rgb);
  float lumaE = fl(texture2D(tLdr, uv + vec2(rp.x, 0.0)).rgb);
  float lumaN = fl(texture2D(tLdr, uv - vec2(0.0, rp.y)).rgb);
  float lumaW = fl(texture2D(tLdr, uv - vec2(rp.x, 0.0)).rgb);
  float maxSM = max(lumaS, lumaM), minSM = min(lumaS, lumaM);
  float maxESM = max(lumaE, maxSM), minESM = min(lumaE, minSM);
  float maxWN = max(lumaN, lumaW), minWN = min(lumaN, lumaW);
  float rangeMax = max(maxWN, maxESM), rangeMin = min(minWN, minESM);
  float range = rangeMax - rangeMin;
  if (range < max(0.0312, rangeMax * 0.125)) return rgbM;
  float lumaNW = fl(texture2D(tLdr, uv + vec2(-rp.x, -rp.y)).rgb);
  float lumaSE = fl(texture2D(tLdr, uv + vec2(rp.x, rp.y)).rgb);
  float lumaNE = fl(texture2D(tLdr, uv + vec2(rp.x, -rp.y)).rgb);
  float lumaSW = fl(texture2D(tLdr, uv + vec2(-rp.x, rp.y)).rgb);
  float lumaNS = lumaN + lumaS, lumaWE = lumaW + lumaE;
  float subpixRcpRange = 1.0 / range;
  float subpixNSWE = lumaNS + lumaWE;
  float edgeHorz1 = -2.0 * lumaM + lumaNS, edgeVert1 = -2.0 * lumaM + lumaWE;
  float lumaNESE = lumaNE + lumaSE, lumaNWNE = lumaNW + lumaNE;
  float edgeHorz2 = -2.0 * lumaE + lumaNESE, edgeVert2 = -2.0 * lumaN + lumaNWNE;
  float lumaNWSW = lumaNW + lumaSW, lumaSWSE = lumaSW + lumaSE;
  float edgeHorz4 = abs(edgeHorz1) * 2.0 + abs(edgeHorz2), edgeVert4 = abs(edgeVert1) * 2.0 + abs(edgeVert2);
  float edgeHorz3 = -2.0 * lumaW + lumaNWSW, edgeVert3 = -2.0 * lumaS + lumaSWSE;
  float edgeHorz = abs(edgeHorz3) + edgeHorz4, edgeVert = abs(edgeVert3) + edgeVert4;
  float subpixNWSWNESE = lumaNWSW + lumaNESE;
  float lengthSign = rp.x;
  bool horzSpan = edgeHorz >= edgeVert;
  float subpixA = subpixNSWE * 2.0 + subpixNWSWNESE;
  if (!horzSpan) { lumaN = lumaW; lumaS = lumaE; }
  if (horzSpan) lengthSign = rp.y;
  float subpixB = subpixA * (1.0 / 12.0) - lumaM;
  float gradientN = lumaN - lumaM, gradientS = lumaS - lumaM;
  float lumaNN = lumaN + lumaM, lumaSS = lumaS + lumaM;
  bool pairN = abs(gradientN) >= abs(gradientS);
  float gradient = max(abs(gradientN), abs(gradientS));
  if (pairN) lengthSign = -lengthSign;
  float subpixC = clamp(abs(subpixB) * subpixRcpRange, 0.0, 1.0);
  vec2 posB = uv;
  vec2 offNP = vec2(horzSpan ? rp.x : 0.0, horzSpan ? 0.0 : rp.y);
  if (!horzSpan) posB.x += lengthSign * 0.5;
  if (horzSpan) posB.y += lengthSign * 0.5;
  vec2 posN = posB - offNP, posP = posB + offNP;
  float subpixD = -2.0 * subpixC + 3.0;
  float lumaEndN = fl(texture2D(tLdr, posN).rgb);
  float subpixE = subpixC * subpixC;
  float lumaEndP = fl(texture2D(tLdr, posP).rgb);
  if (!pairN) lumaNN = lumaSS;
  float gradientScaled = gradient * 0.25;
  float lumaMM = lumaM - lumaNN * 0.5;
  float subpixF = subpixD * subpixE;
  bool lumaMLTZero = lumaMM < 0.0;
  lumaEndN -= lumaNN * 0.5; lumaEndP -= lumaNN * 0.5;
  bool doneN = abs(lumaEndN) >= gradientScaled, doneP = abs(lumaEndP) >= gradientScaled;
  if (!doneN) posN -= offNP; if (!doneP) posP += offNP;
  for (int i = 0; i < 12; i++) {
    if (float(i) >= uFxaa || (doneN && doneP)) break;
    float stp = i < 4 ? 1.0 : (i < 5 ? 1.5 : (i < 9 ? 2.0 : (i < 10 ? 4.0 : 8.0)));
    if (!doneN) lumaEndN = fl(texture2D(tLdr, posN).rgb);
    if (!doneP) lumaEndP = fl(texture2D(tLdr, posP).rgb);
    if (!doneN) lumaEndN -= lumaNN * 0.5;
    if (!doneP) lumaEndP -= lumaNN * 0.5;
    doneN = abs(lumaEndN) >= gradientScaled; doneP = abs(lumaEndP) >= gradientScaled;
    if (!doneN) posN -= offNP * stp;
    if (!doneP) posP += offNP * stp;
  }
  float dstN = uv.x - posN.x, dstP = posP.x - uv.x;
  if (!horzSpan) { dstN = uv.y - posN.y; dstP = posP.y - uv.y; }
  bool goodSpanN = (lumaEndN < 0.0) != lumaMLTZero, goodSpanP = (lumaEndP < 0.0) != lumaMLTZero;
  float spanLengthRcp = 1.0 / (dstP + dstN);
  bool directionN = dstN < dstP;
  float dst = min(dstN, dstP);
  bool goodSpan = directionN ? goodSpanN : goodSpanP;
  float subpixG = subpixF * subpixF;
  float pixelOffset = dst * (-spanLengthRcp) + 0.5;
  float subpixH = subpixG * 0.75;
  float pixelOffsetSubpix = max(goodSpan ? pixelOffset : 0.0, subpixH);
  vec2 posF = uv;
  if (!horzSpan) posF.x += pixelOffsetSubpix * lengthSign;
  if (horzSpan) posF.y += pixelOffsetSubpix * lengthSign;
  return texture2D(tLdr, posF).rgb;
}
void main() {
  vec3 col = fxaa(vUv);
  if (uBars > 0.0) col *= smoothstep(uBars - 0.0015, uBars + 0.0015, vUv.y) * (1.0 - smoothstep(1.0 - uBars - 0.0015, 1.0 - uBars + 0.0015, vUv.y));   // cinematic letterbox
  vec2 p = gl_FragCoord.xy;
  float f = uFrame * 5.588238;
  float g = ign(p + f) - 0.5;
  col += g * uGrain * (0.45 + 0.55 * (1.0 - fl(col)));                       // film grain, a little stronger in the shadows
  col += (ign(p + vec2(f, 17.0)) + ign(p.yx + vec2(31.0, f)) - 1.0) * (1.0 / 255.0); // triangular dither
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------------------------------------------------------------
const sat01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);   // NaN / undefined / negative -> 0

export class HDRPipeline {
  constructor(engine) {
    this.engine = engine;
    this.renderer = engine.renderer;
    this.floatOK = this.renderer.extensions.has('EXT_color_buffer_float');
    this._tmp = new THREE.Vector3();
    this.sunUv = new THREE.Vector2(0.5, 0.5);
    this.postCalls = 0;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.mesh = new THREE.Mesh(g, null);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const U = (v) => ({ value: v });
    const mk = (fs, uniforms, defines) => {
      const o = { vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending };
      if (defines) o.defines = defines;
      return new THREE.ShaderMaterial(o);
    };
    this.m = {
      fill: mk(FS_FILL, { uValue: U(new THREE.Vector4()) }),
      downFirst: mk(FS_DOWN, { tSrc: U(null), uTexel: U(new THREE.Vector2()), tExp: U(null), uAutoExp: U(1), uManualExp: U(1), uClamp: U(120) }, { FIRST: 1 }),
      down: mk(FS_DOWN, { tSrc: U(null), uTexel: U(new THREE.Vector2()) }),
      up: mk(FS_UP, { tLow: U(null), tHigh: U(null), uTexelLow: U(new THREE.Vector2()), uRadius: U(0.7) }),
      feat1: mk(FS_FEAT1, { tSrc: U(null), uTexel: U(new THREE.Vector2()) }),
      pool1: mk(FS_POOL1, { tSrc: U(null), uSize: U(new THREE.Vector2()) }),
      pool2: mk(FS_POOL2, { tSrc: U(null), uSize: U(new THREE.Vector2()) }),
      meter1: mk(FS_METER1, { tSrc: U(null), uTexel: U(new THREE.Vector2()) }),
      meter2: mk(FS_METER2, { tSrc: U(null), uTexel: U(new THREE.Vector2()) }),
      meter3: mk(FS_METER3, { tSrc: U(null), tPrev: U(null), tFeat: U(null), uFeatSize: U(new THREE.Vector2(1, 1)), uGamma: U(0.5), uGammaDark: U(0.72), uLref: U(0.3), uSparse: U(1), uHiCap: U(1.9), uDt: U(0), uKey: U(0.35), uEv: U(0), uMin: U(0.004), uMax: U(40), uTauBright: U(0.3), uTauDark: U(0.9), uSnap: U(1) }),
      flare: mk(FS_FLARE, { tMip1: U(null), tMip2: U(null), tMip3: U(null), tMip4: U(null), uTexel1: U(new THREE.Vector2()), uTexel2: U(new THREE.Vector2()), uTexel3: U(new THREE.Vector2()), uTexel4: U(new THREE.Vector2()), uThreshold: U(8), uGhost: U(0), uStreak: U(0), uRays: U(0), uAspect: U(1.78), uSunVis: U(0), uSizeT: U(1), uSizeGain: U(1), uSunUv: U(new THREE.Vector2(0.5, 0.5)) }),
      composite: mk(FS_COMPOSITE, {
        tScene: U(null), tBloom: U(null), tBloomWide: U(null), uHalation: U(0), tFlare: U(null), tExp: U(null), uHiSat: U(0.45), uAutoExp: U(1), uManualExp: U(1), uBloom: U(0.1), uFlareOn: U(0), uTonemap: U(2),
        uTime: U(0), uAspect: U(1.78), uChroma: U(0.003), uVignette: U(0.3), uSat: U(1.05), uContrast: U(0.15), uSplit: U(1), uFx: U(new THREE.Vector4()),
      }),
      final: mk(FS_FINAL, { tLdr: U(null), uTexel: U(new THREE.Vector2()), uFxaa: U(8), uGrain: U(0.02), uFrame: U(0), uBars: U(0) }),
    };

    const expType = this.floatOK ? THREE.FloatType : THREE.HalfFloatType;
    const mkExp = () => new THREE.WebGLRenderTarget(1, 1, { type: expType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.expA = mkExp(); this.expB = mkExp();
    this.expCur = this.expA; this.expPrev = this.expB;

    this.mips = []; this.ups = [];
    this.setQuality(engine.quality || 'high');
    this.setSize(engine.hdr.width, engine.hdr.height);
    this._initExposure();   // once: a resize must NOT reset the adapted exposure
  }

  // ---- configuration ------------------------------------------------------------------------------------------------------------
  setQuality(name) {
    const q = QUALITY[name] || QUALITY.high;
    this.q = q;
    if (this.w) this._buildChain();
  }
  /** Jump straight to the metered exposure for the next `frames` frames (call after a teleport / warp arrival). */
  snap(frames = 2) { this._snap = Math.max(this._snap || 0, frames); }

  setSize(w, h) {
    this.w = Math.max(2, w | 0); this.h = Math.max(2, h | 0);
    this._buildChain();
    const mkRT = (ww, hh, type, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(Math.max(1, ww | 0), Math.max(1, hh | 0), {
      type, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: filter, magFilter: filter,
    });
    for (const k of ['ldr', 'flareRT', 'meterA', 'meterB', 'featA', 'featC', 'featD']) if (this[k]) this[k].dispose();
    this.ldr = mkRT(this.w, this.h, THREE.UnsignedByteType);
    this.flareRT = mkRT(Math.ceil(this.w / 4), Math.ceil(this.h / 4), THREE.HalfFloatType);
    this.meterA = mkRT(Math.ceil(this.w / 8), Math.ceil(this.h / 8), THREE.HalfFloatType);
    this.meterB = mkRT(Math.ceil(this.w / 64), Math.ceil(this.h / 64), THREE.HalfFloatType);
    this.featA = mkRT(Math.ceil(this.w / 8), Math.ceil(this.h / 8), THREE.HalfFloatType);
    this.featC = mkRT(Math.ceil(this.featA.width / 4), Math.ceil(this.featA.height / 4), THREE.HalfFloatType);
    this.featD = mkRT(Math.ceil(this.featC.width / 4), Math.ceil(this.featC.height / 4), THREE.HalfFloatType);
  }
  _buildChain() {
    for (const t of this.mips) t.dispose();
    for (const t of this.ups) t.dispose();
    this.mips = []; this.ups = [];
    const n = this.q.bloomLevels;
    for (let i = 0; i < n; i++) {
      const ww = Math.max(1, Math.ceil(this.w / 2 ** (i + 1))), hh = Math.max(1, Math.ceil(this.h / 2 ** (i + 1)));
      const mk = () => new THREE.WebGLRenderTarget(ww, hh, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      this.mips.push(mk());
      this.ups.push(i < n - 1 ? mk() : this.mips[i]); // the smallest level is its own "up" result
    }
  }
  _initExposure() {
    const P = this.engine.post;
    this._fill(this.expA, P.exposure ?? 0.5, 0, 0, 1);
    this._fill(this.expB, P.exposure ?? 0.5, 0, 0, 1);
    this.snap(3);
  }
  _fill(target, a, b, c, d) {
    this.m.fill.uniforms.uValue.value.set(a, b, c, d);
    this._run(this.m.fill, target);
  }

  // ---- frame --------------------------------------------------------------------------------------------------------------------
  _run(mat, target) {
    mat.uniformsNeedUpdate = true;
    this.mesh.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  /** Apparent angular radius of the star in screen pixels (from D2's engine.skyInfo: starPos + radius). 24 px when unknown. */
  _sunPixels() {
    const e = this.engine, si = e.skyInfo;
    if (!si || !si.hasStar || !(si.radius > 0)) return 24;
    const d = this._tmp.copy(si.starPos).sub(e.camPos).length();
    if (!(d > 0)) return 24;
    const ang = Math.asin(Math.min(1, si.radius / d));
    return (Math.tan(ang) / Math.tan((e.fov * Math.PI) / 360)) * (this.h * 0.5);
  }

  _sunScreen() {
    const e = this.engine, sd = e.shared.uSunDirView.value;
    if (sd.z < -0.02) {
      this._tmp.copy(sd).multiplyScalar(100).applyMatrix4(e.camera.projectionMatrix);
      this.sunUv.set(this._tmp.x * 0.5 + 0.5, this._tmp.y * 0.5 + 0.5);
      return 1;
    }
    return 0;
  }

  render() {
    const e = this.engine, r = this.renderer, P = e.post, m = this.m, q = this.q;
    const D = DEFAULTS, B = P.bloom || (P.bloom = {});
    const get = (k) => (P[k] !== undefined ? P[k] : D[k]);
    const bloomStrength = B.strength !== undefined ? B.strength : BLOOM_DEFAULTS.strength;
    const radius = B.radius !== undefined ? B.radius : BLOOM_DEFAULTS.radius;
    const clamp = B.clamp !== undefined ? B.clamp : BLOOM_DEFAULTS.clamp;
    const auto = get('auto') ? 1 : 0;
    const manual = (P.exposure !== undefined ? P.exposure : 0.5) * 2 ** get('ev');
    const W = this.w, H = this.h, hdr = e.hdr.texture, aspect = e.camera.aspect;
    const callsBefore = r.info.render.calls;

    const useBloom = bloomStrength > 0 && this.mips.length > 0;
    const sunVis = this._sunScreen();
    const flareOn = useBloom && q.flare && get('flare') > 0;
    const streakOn = useBloom && q.streak && get('streak') > 0;
    const raysOn = useBloom && q.rays && get('rays') > 0 && sunVis > 0;
    const needFlare = flareOn || streakOn || raysOn;

    // ---- bloom chain ---------------------------------------------------------------------------------------------------------
    if (useBloom) {
      const n = this.mips.length;
      m.downFirst.uniforms.tSrc.value = hdr;
      m.downFirst.uniforms.uTexel.value.set(1 / W, 1 / H);
      m.downFirst.uniforms.tExp.value = this.expCur.texture;
      m.downFirst.uniforms.uAutoExp.value = auto; m.downFirst.uniforms.uManualExp.value = manual; m.downFirst.uniforms.uClamp.value = clamp;
      this._run(m.downFirst, this.mips[0]);
      for (let i = 1; i < n; i++) {
        m.down.uniforms.tSrc.value = this.mips[i - 1].texture;
        m.down.uniforms.uTexel.value.set(1 / this.mips[i - 1].width, 1 / this.mips[i - 1].height);
        this._run(m.down, this.mips[i]);
      }
      m.up.uniforms.uRadius.value = radius;
      for (let i = n - 2; i >= 0; i--) {
        m.up.uniforms.tLow.value = this.ups[i + 1].texture;
        m.up.uniforms.tHigh.value = this.mips[i].texture;
        m.up.uniforms.uTexelLow.value.set(1 / this.ups[i + 1].width, 1 / this.ups[i + 1].height);
        this._run(m.up, this.ups[i]);
      }
    }
    // ---- flares / streak / rays -----------------------------------------------------------------------------------------------
    if (needFlare && this.mips.length > 4) {
      const f = m.flare.uniforms;
      f.tMip1.value = this.mips[1].texture; f.tMip2.value = this.mips[2].texture; f.tMip3.value = this.mips[3].texture; f.tMip4.value = this.mips[4].texture;
      f.uTexel1.value.set(1 / this.mips[1].width, 1 / this.mips[1].height);
      f.uTexel2.value.set(1 / this.mips[2].width, 1 / this.mips[2].height);
      f.uTexel3.value.set(1 / this.mips[3].width, 1 / this.mips[3].height);
      f.uTexel4.value.set(1 / this.mips[4].width, 1 / this.mips[4].height);
      f.uThreshold.value = 5.0;
      f.uGhost.value = flareOn ? get('flare') : 0;
      f.uStreak.value = streakOn ? get('streak') : 0;
      f.uRays.value = raysOn ? get('rays') : 0;
      f.uAspect.value = aspect; f.uSunVis.value = sunVis; f.uSunUv.value.copy(this.sunUv);
      const px = this._sunPixels();
      f.uSizeT.value = Math.min(2, Math.max(0, Math.log2(Math.max(px, 1e-3) / 12)));                  // ring thickness / streak tail follow the star's apparent size
      f.uSizeGain.value = Math.min(1, Math.max(0, (px - 2) / 12)) * (1 - 0.5 * Math.min(1, Math.max(0, (px - 150) / 300)));   // pin-point stars: no ghosts; huge suns: calmer
      this._run(m.flare, this.flareRT);
    }

    // ---- composite -> LDR ------------------------------------------------------------------------------------------------------
    const tmIndex = Math.max(0, TONEMAPPERS.indexOf(get('tonemap')));
    const c = m.composite.uniforms, fx = P.fx || {};
    c.tScene.value = hdr;
    c.tBloom.value = useBloom ? this.ups[0].texture : hdr;
    c.tBloomWide.value = useBloom ? this.ups[Math.min(2, this.ups.length - 1)].texture : hdr;
    c.uHalation.value = useBloom ? Math.max(0, get('halation')) : 0;
    c.tFlare.value = this.flareRT.texture;
    c.tExp.value = this.expCur.texture;
    c.uAutoExp.value = auto; c.uManualExp.value = manual;
    c.uBloom.value = useBloom ? Math.min(0.9, bloomStrength) : 0;
    c.uFlareOn.value = needFlare && this.mips.length > 4 ? 1 : 0;
    c.uTonemap.value = tmIndex;
    c.uTime.value = e.time; c.uAspect.value = aspect;
    c.uChroma.value = get('chroma'); c.uVignette.value = get('vignette'); c.uSat.value = get('saturation'); c.uContrast.value = get('contrast'); c.uSplit.value = get('split');
    c.uHiSat.value = Math.max(0, get('highlightSat'));
    c.uFx.value.set(sat01(fx.warp), sat01(fx.hit), sat01(fx.heat), sat01(fx.fade));
    this._run(m.composite, this.ldr);

    // ---- FXAA + grain + dither -> canvas ---------------------------------------------------------------------------------------
    const fz = m.final.uniforms;
    fz.tLdr.value = this.ldr.texture; fz.uTexel.value.set(1 / W, 1 / H);
    fz.uBars.value = P.letterbox > 0 ? Math.min(0.5, P.letterbox) : 0; fz.uFxaa.value = q.fxaaSteps; fz.uGrain.value = q.grain ? get('grain') : 0; fz.uFrame.value = e.frame % 4096;
    this._run(m.final, null);

    // ---- metering for the NEXT frame ---------------------------------------------------------------------------------------------
    if (auto) {
      m.meter1.uniforms.tSrc.value = hdr; m.meter1.uniforms.uTexel.value.set(1 / W, 1 / H);
      this._run(m.meter1, this.meterA);
      m.meter2.uniforms.tSrc.value = this.meterA.texture; m.meter2.uniforms.uTexel.value.set(1 / this.meterA.width, 1 / this.meterA.height);
      this._run(m.meter2, this.meterB);
      m.feat1.uniforms.tSrc.value = hdr; m.feat1.uniforms.uTexel.value.set(1 / W, 1 / H);
      this._run(m.feat1, this.featA);
      m.pool1.uniforms.tSrc.value = this.featA.texture; m.pool1.uniforms.uSize.value.set(this.featA.width, this.featA.height);
      this._run(m.pool1, this.featC);
      m.pool2.uniforms.tSrc.value = this.featC.texture; m.pool2.uniforms.uSize.value.set(this.featC.width, this.featC.height);
      this._run(m.pool2, this.featD);
      const u = m.meter3.uniforms, dt = e._lastPosDt !== undefined ? e._lastPosDt : e.dt;
      u.tSrc.value = this.meterB.texture; u.tFeat.value = this.featD.texture; u.uFeatSize.value.set(this.featD.width, this.featD.height); u.tPrev.value = this.expCur.texture;
      // with auto exposure on, post.exposure acts as a brightness trim relative to its default 0.5 (so legacy `engine.post.exposure = x` in dev scenes still does something sane)
      const trim = P.exposure > 0 ? Math.log2(P.exposure / 0.5) : 0;
      u.uDt.value = dt; u.uKey.value = get('key'); u.uEv.value = get('ev') + trim; u.uMin.value = get('exposureMin'); u.uMax.value = get('exposureMax');
      u.uGamma.value = get('adaptStrength'); u.uGammaDark.value = get('adaptStrengthDark'); u.uSparse.value = get('sparseLit'); u.uHiCap.value = get('highlightCap'); u.uLref.value = get('lref'); u.uTauBright.value = get('adaptBright'); u.uTauDark.value = get('adaptDark'); u.uSnap.value = this._snap > 0 ? 1 : 0;
      this._run(m.meter3, this.expPrev);
      const t = this.expCur; this.expCur = this.expPrev; this.expPrev = t;
      if (this._snap > 0) this._snap--;
    }
    r.setRenderTarget(null);
    this.postCalls = r.info.render.calls - callsBefore;
  }

  /** Compile every post-stack program now (async, KHR_parallel_shader_compile when available) so the first frames do not hitch. */
  async prewarm() {
    const r = this.renderer;
    for (const k of Object.keys(this.m)) {
      this.mesh.material = this.m[k];
      try { if (r.compileAsync) await r.compileAsync(this.scene, this.cam); else r.compile(this.scene, this.cam); } catch (_) { /* optional */ }
    }
  }

  /** Diagnostics ONLY (stalls the GPU): the exposure currently in use, the metered log2 average luminance and the target. */
  readExposure() {
    const b = new Float32Array(4);
    if (!this.floatOK) return null;
    this.renderer.readRenderTargetPixels(this.expCur, 0, 0, 1, 1, b);
    return { exposure: +b[0].toFixed(4), avgLog2: +b[1].toFixed(3), target: +b[2].toFixed(4), feature: +b[3].toFixed(4) };
  }

  dispose() {
    for (const k of Object.keys(this.m)) this.m[k].dispose();
    for (const t of [...this.mips, ...this.ups, this.ldr, this.flareRT, this.meterA, this.meterB, this.featA, this.featC, this.featD, this.expA, this.expB]) t && t.dispose();
    this.mesh.geometry.dispose();
  }
}
