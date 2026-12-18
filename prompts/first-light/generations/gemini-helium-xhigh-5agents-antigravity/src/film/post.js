// src/film/post.js
// HDR EffectComposer with selective UnrealBloomPass, cinematic ACES Filmic grade,
// subtle horizontal anamorphic highlight bloom, edge chromatic aberration,
// deterministic anti-banding film grain, vignette, and crisp WebGL-composited
// "FIRST LIGHT" theatrical title overlay (visible in both screenshots and WebGL readPixels).

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { getTitleAlpha, getIgnitionFlash, getYardShudder, smoothstep } from './cues.js';

function createTitleTexture(width, height) {
  const scale = 2; // ultra-sharp supersampled title raster
  const cw = Math.min(2160, Math.max(1080, width * scale));
  const ch = Math.round((cw / width) * height);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, cw, ch);

  // Subtle horizontal feathered shadow glow behind text (fills full canvas so ZERO hard box edges!)
  const centerY = ch * 0.875;
  ctx.save();
  ctx.translate(cw * 0.5, centerY);
  ctx.scale(1.0, 0.25);
  const bandGrad = ctx.createRadialGradient(0, 0, cw * 0.04, 0, 0, cw * 0.49);
  bandGrad.addColorStop(0.0, 'rgba(2, 5, 11, 0.54)');
  bandGrad.addColorStop(0.52, 'rgba(2, 5, 11, 0.24)');
  bandGrad.addColorStop(1.0, 'rgba(2, 5, 11, 0.0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(-cw * 0.5, -cw * 0.5, cw, cw);
  ctx.restore();

  // Main spaced uppercase theatrical title: FIRST LIGHT
  const fontSize = Math.round(cw * 0.068);
  const letterSpacing = cw * 0.026;
  const text = 'FIRST LIGHT';

  ctx.font = `400 ${fontSize}px "Segoe UI", "Inter", "Helvetica Neue", Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  // Measure tracked width manually for deterministic rendering across all Chromium builds
  let totalW = 0;
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  for (let i = 0; i < widths.length; i++) {
    totalW += widths[i] + (i < widths.length - 1 ? letterSpacing : 0);
  }

  let curX = (cw - totalW) * 0.5;
  ctx.save();
  // Soft cinematic shadow lift
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = fontSize * 0.32;
  ctx.shadowOffsetY = 2;

  // Warm sunrise ivory gradient fill
  const fillGrad = ctx.createLinearGradient(0, centerY - fontSize * 0.5, 0, centerY + fontSize * 0.5);
  fillGrad.addColorStop(0.0, '#fffaf0');
  fillGrad.addColorStop(0.65, '#f2e8d8');
  fillGrad.addColorStop(1.0, '#d8d0c4');
  ctx.fillStyle = fillGrad;

  for (let i = 0; i < chars.length; i++) {
    const chW = widths[i];
    ctx.fillText(chars[i], curX + chW * 0.5, centerY);
    curX += chW + letterSpacing;
  }
  ctx.restore();

  // Ultra-fine hairline horizon rule subtly flanking below title
  const ruleY = centerY + fontSize * 0.78;
  const ruleHalf = cw * 0.145;
  const ruleGrad = ctx.createLinearGradient(cw * 0.5 - ruleHalf, ruleY, cw * 0.5 + ruleHalf, ruleY);
  ruleGrad.addColorStop(0.0, 'rgba(255, 224, 178, 0.0)');
  ruleGrad.addColorStop(0.28, 'rgba(255, 224, 178, 0.42)');
  ruleGrad.addColorStop(0.5, 'rgba(255, 240, 214, 0.78)');
  ruleGrad.addColorStop(0.72, 'rgba(255, 224, 178, 0.42)');
  ruleGrad.addColorStop(1.0, 'rgba(255, 224, 178, 0.0)');
  ctx.fillStyle = ruleGrad;
  ctx.fillRect(cw * 0.5 - ruleHalf, ruleY - 1, ruleHalf * 2, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const FilmGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tTitle: { value: null },
    uTime: { value: 0 },
    uExposure: { value: 1.0 },
    uChroma: { value: 0.0012 },
    uVignette: { value: 0.34 },
    uGrain: { value: 0.018 },
    uTitleAlpha: { value: 0.0 },
    uTitleExpand: { value: 1.0 },
    uIgnitionPulse: { value: 0.0 },
    uResolution: { value: new THREE.Vector2(1080, 1350) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tTitle;
    uniform float uTime;
    uniform float uExposure;
    uniform float uChroma;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTitleAlpha;
    uniform float uTitleExpand;
    uniform float uIgnitionPulse;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    // ACES Filmic tone mapping curve (Narkowicz fitted)
    vec3 acesFilm(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    vec3 linearToSRGB(vec3 c) {
      vec3 lo = c * 12.92;
      vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
      return mix(lo, hi, step(vec3(0.0031308), c));
    }

    // Smooth continuous sub-pixel horizontal anamorphic glaze (no discrete ghost copies!)
    vec3 anamorphicStreak(vec2 uv) {
      vec3 acc = vec3(0.0);
      float wSum = 0.0;
      float px = 1.0 / uResolution.x;
      for (int i = -10; i <= 10; i++) {
        float fi = float(i);
        float w = exp(-(fi * fi) / 28.0);
        vec2 suv = clamp(uv + vec2(fi * px * 2.2, 0.0), vec2(0.0), vec2(1.0));
        vec3 s = texture2D(tDiffuse, suv).rgb;
        float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
        vec3 bright = max(s - vec3(2.0), vec3(0.0)) * smoothstep(2.0, 5.0, lum);
        acc += bright * w;
        wSum += w;
      }
      return (acc / wSum) * vec3(0.90, 0.96, 1.08) * 0.18;
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered * vec2(1.0, uResolution.y / uResolution.x));

      // Subtle lens chromatic aberration strongest only at far corners
      float ca = uChroma * pow(clamp(dist * 1.15, 0.0, 1.4), 1.7);
      vec2 dir = centered * ca;

      vec3 col;
      col.r = texture2D(tDiffuse, vUv + dir).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - dir).b;

      // Subtle HDR anamorphic horizontal flare from arcs / sun / engines
      col += anamorphicStreak(vUv);

      // Gentle single ignition light surge (strictly capped to keep flashes <= 1/s!)
      col *= uExposure * (1.0 + 0.18 * uIgnitionPulse);

      // ACES Filmic tone mapping
      col = acesFilm(col);

      // Theatrical subtle color grade: cool deep shadows, clean neutral mids, sunlit warm highs
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.955, 0.985, 1.045);
      vec3 highTint   = vec3(1.032, 1.005, 0.962);
      col *= mix(shadowTint, highTint, smoothstep(0.18, 0.78, luma));

      // Crisp micro-contrast S-curve (very restrained so deep shadows keep detail)
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.16);

      // Soft cinema vignette framing the 4:5 vertical image
      float vig = 1.0 - smoothstep(0.46, 1.18, dist) * uVignette;
      col *= vig;

      // Convert linear -> sRGB once at the end of pipeline
      col = linearToSRGB(clamp(col, 0.0, 1.0));

      // Deterministic fine film grain (stronger subtly in darks to eliminate 8-bit sky banding)
      float frameSeed = floor(uTime * 60.0 + 0.5);
      float g = hash12(gl_FragCoord.xy + vec2(frameSeed * 17.3, frameSeed * 43.1)) - 0.5;
      float grainMask = mix(1.0, 0.45, smoothstep(0.15, 0.85, luma));
      col += g * uGrain * grainMask;

      // Brief theatrical title card ("FIRST LIGHT") composited in sRGB with slow optical scale/tracking drift
      if (uTitleAlpha > 0.001) {
        vec2 pivot = vec2(0.5, 0.125); // UV y=0 is bottom, matches canvas centerY=0.875
        vec2 tUv = (vUv - pivot) / vec2(uTitleExpand, 1.0) + pivot;
        if (tUv.x >= 0.0 && tUv.x <= 1.0 && tUv.y >= 0.0 && tUv.y <= 1.0) {
          vec4 titleCol = texture2D(tTitle, tUv);
          col = mix(col, titleCol.rgb, titleCol.a * uTitleAlpha);
        }
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export function createPost({ renderer, scene, camera, width, height }) {
  // Keep renderer toneMapping off — FilmGradePass performs ACES + single linear->sRGB transform!
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });

  const composer = new EffectComposer(renderer, rt);
  composer.setSize(width, height);
  composer.setPixelRatio(1);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Selective bloom tuned tight so only real HDR elements glow (arcs, sparks, sun limb, Mach diamonds)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.18, // strength (tight cinematic glow, prevents white truss/bulkhead washout)
    0.30, // radius (tight optical halo)
    1.85  // threshold (true HDR emitters only, keeps steel gantries crisp)
  );
  composer.addPass(bloomPass);

  const titleTex = createTitleTexture(width, height);
  const gradePass = new ShaderPass(FilmGradeShader);
  gradePass.uniforms.tTitle.value = titleTex;
  gradePass.uniforms.uResolution.value.set(width, height);
  gradePass.renderToScreen = true;
  composer.addPass(gradePass);

  function render(t, { exposure = 1.02 } = {}) {
    const titleAlpha = getTitleAlpha(t);
    const titleExpand = 1.0 + 0.045 * smoothstep(35.55, 39.70, t);
    const ignitionPulse = getIgnitionFlash(t);
    const shudder = getYardShudder(t);

    gradePass.uniforms.uTime.value = t;
    gradePass.uniforms.uExposure.value = exposure;
    gradePass.uniforms.uChroma.value = 0.0011 + 0.0024 * Math.min(1, shudder * 0.8 + ignitionPulse * 0.9);
    gradePass.uniforms.uTitleAlpha.value = titleAlpha;
    gradePass.uniforms.uTitleExpand.value = titleExpand;
    gradePass.uniforms.uIgnitionPulse.value = ignitionPulse;

    // Slightly stronger selective bloom during macro weld & ignition plumes
    bloomPass.strength = 0.17 + 0.09 * ignitionPulse + (t < 2.6 ? 0.03 : 0.0);

    composer.render();
  }

  return {
    composer,
    bloomPass,
    gradePass,
    render,
    dispose() {
      rt.dispose();
      titleTex.dispose();
    },
  };
}
