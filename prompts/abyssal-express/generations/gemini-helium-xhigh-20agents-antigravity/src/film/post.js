import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

function clamp01(x) {
  return x <= 0 ? 0 : x >= 1 ? 1 : x;
}

function smoothstep(a, b, x) {
  const t = clamp01((x - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
}

// Render crisp razor-sharp typographic title overlay via high-DPI offscreen canvas.
// Uses pure geometric sans styling, wide editorial tracking, refined hairline rule,
// and delicate dark atmospheric halo so text reads effortlessly over sunset sky.
function createTitleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle wide atmospheric shadow behind letters (no opaque box!)
  ctx.save();
  const cx = canvas.width * 0.5;
  const mainY = 238;

  // Helper to draw tracked text cleanly centered
  function drawTracked(text, y, spacingPx, fill, shadowBlur, shadowAlpha, fontSpec) {
    ctx.font = fontSpec;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const chars = Array.from(text);
    let totalW = 0;
    const widths = chars.map(ch => ctx.measureText(ch).width);
    for (let i = 0; i < widths.length; i++) {
      totalW += widths[i] + (i < widths.length - 1 ? spacingPx : 0);
    }
    let x = cx - totalW * 0.5;
    ctx.shadowColor = `rgba(18, 12, 24, ${shadowAlpha})`;
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = fill;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, y);
      x += widths[i] + spacingPx;
    }
  }

  // Primary display title: crisp luminous ivory-gold
  const grad = ctx.createLinearGradient(0, mainY - 72, 0, mainY + 72);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.55, '#fff6e4');
  grad.addColorStop(1.0, '#ffd89e');

  // Double-pass glow-free crispness + delicate readable shadow separation over bright sunset
  drawTracked('ABYSSAL', mainY - 66, 26, grad, 34, 0.62, '700 140px "Segoe UI", "Helvetica Neue", Arial, sans-serif');
  drawTracked('EXPRESS', mainY + 74, 34, '#fff9f0', 28, 0.62, '400 108px "Segoe UI", "Helvetica Neue", Arial, sans-serif');

  // Delicate centered horizontal hairline rule
  ctx.shadowColor = 'rgba(18, 12, 24, 0.48)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 2;
  const ruleGrad = ctx.createLinearGradient(cx - 340, 0, cx + 340, 0);
  ruleGrad.addColorStop(0.0, 'rgba(255, 224, 172, 0.0)');
  ruleGrad.addColorStop(0.25, 'rgba(255, 224, 172, 0.90)');
  ruleGrad.addColorStop(0.75, 'rgba(255, 224, 172, 0.90)');
  ruleGrad.addColorStop(1.0, 'rgba(255, 224, 172, 0.0)');
  ctx.fillStyle = ruleGrad;
  ctx.fillRect(cx - 340, mainY + 148, 680, 3.0);

  // Crisp readable subtitle metadata
  drawTracked('SURFACE TO 350 M  ·  400 KM/H', mainY + 200, 9, 'rgba(255, 246, 230, 0.96)', 20, 0.66, '600 34px "Segoe UI", "Helvetica Neue", Arial, sans-serif');

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace; // sampled directly inside post-OutputPass sRGB buffer
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const SanitizeHdrShader = {
  uniforms: {
    tDiffuse: { value: null }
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
    varying vec2 vUv;
    float cleanChan(float x) {
      if (!(x >= 0.0 && x < 64.0)) return 0.0;
      return min(x, 12.0);
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(cleanChan(c.r), cleanChan(c.g), cleanChan(c.b), 1.0);
    }
  `
};

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uCaAmount: { value: 0.0016 },
    uVignette: { value: 0.24 },
    uFlash: { value: 0.0 },
    uFlashColor: { value: new THREE.Color(1.0, 0.92, 0.76) },
    uContrast: { value: 1.03 },
    uSaturation: { value: 1.06 },
    uDroplets: { value: 0.0 },
    uTime: { value: 0.0 }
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
    uniform float uCaAmount;
    uniform float uVignette;
    uniform float uFlash;
    uniform vec3 uFlashColor;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uDroplets;
    uniform float uTime;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec2 uv = vUv;

      // Subtle corner water-droplet sheen strictly right after the ocean breach
      if (uDroplets > 0.005) {
        vec2 grid = vUv * vec2(9.0, 12.0) + vec2(0.0, uTime * 0.45);
        vec2 id = floor(grid);
        vec2 f = fract(grid) - 0.5;
        float h = hash21(id);
        if (h > 0.72) {
          float dr = length(f);
          float cornerMask = smoothstep(0.10, 0.36, r2);
          float lens = smoothstep(0.24, 0.04, dr) * cornerMask * uDroplets;
          uv -= f * lens * 0.045;
        }
      }

      // Subtle edge-only radial chromatic aberration (zero shift at screen center!)
      vec2 caOffset = centered * uCaAmount * (r2 * 4.2);
      float colR = texture2D(tDiffuse, clamp(uv + caOffset, 0.0, 1.0)).r;
      float colG = texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).g;
      float colB = texture2D(tDiffuse, clamp(uv - caOffset, 0.0, 1.0)).b;
      vec3 col = vec3(colR, colG, colB);

      // Gentle HDR-safe saturation & S-curve micro-contrast polish
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = max(vec3(0.0), pow(max(col, vec3(1e-4)), vec3(uContrast)));

      // Single controlled sunlit spray mist veil at breach (rolls softly through ACES)
      if (uFlash > 0.001) {
        col += uFlashColor * uFlash;
      }

      // Photographic vignette
      float vig = 1.0 - smoothstep(0.28, 0.86, sqrt(r2 * 1.65)) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

const TitleAndGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    tTitle: { value: null },
    uGrain: { value: 0.011 },
    uTime: { value: 0.0 },
    uTitleOpacity: { value: 0.0 },
    uTitleOffsetY: { value: 0.0 },
    uTitleScale: { value: 1.0 },
    uSkyShade: { value: 0.0 }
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
    uniform float uGrain;
    uniform float uTime;
    uniform float uTitleOpacity;
    uniform float uTitleOffsetY;
    uniform float uTitleScale;
    uniform float uSkyShade;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Subtle atmospheric upper-sky legibility feather behind title (invisible, never boxy)
      if (uSkyShade > 0.001) {
        float band = smoothstep(0.58, 0.90, vUv.y);
        col *= mix(1.0, 0.78, band * uSkyShade);
      }

      // Subtle film grain (pure function of quantized 60 fps frame index)
      float frameSeed = floor(uTime * 60.0) * 0.0173;
      float n = hash(vUv * vec2(1080.0, 1350.0) + vec2(frameSeed * 91.7, frameSeed * 37.3)) - 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float midMask = 0.45 + 0.55 * (1.0 - abs(luma * 2.0 - 1.0));
      col += n * uGrain * midMask;

      // Razor-sharp WebGL ABYSSAL EXPRESS title overlay in upper-third open golden sky
      if (uTitleOpacity > 0.001) {
        vec2 center = vec2(0.5, 0.835 + uTitleOffsetY);
        vec2 span = vec2(0.90, 0.225) * uTitleScale;
        vec2 tuv = (vUv - center) / span + 0.5;
        if (tuv.x >= 0.0 && tuv.x <= 1.0 && tuv.y >= 0.0 && tuv.y <= 1.0) {
          vec4 tx = texture2D(tTitle, tuv);
          float a = tx.a * uTitleOpacity;
          col = mix(col, tx.rgb, a);
        }
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `
};

export function createPostPipeline({ renderer, scene, camera, width, height }) {
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false
  });
  renderTarget.texture.name = 'film_hdr_rt';

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(1);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Sanitize NaN/Inf pixels before separable UnrealBloomPass so no single degenerate
  // shader pixel can ever spread into a black rectangle across the frame.
  const sanitizePass = new ShaderPass(SanitizeHdrShader);
  composer.addPass(sanitizePass);

  // Tight selective bloom threshold (~1.55) so glass, sun & sky never blow out!
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.26, 0.42, 1.55);
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(CinematicGradeShader);
  composer.addPass(gradePass);

  // Native Three.js ACES Filmic tone mapping + linear -> sRGB transfer
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Final crisp display-space grain + razor-sharp title overlay
  const titleTex = createTitleTexture();
  const titlePass = new ShaderPass(TitleAndGrainShader);
  titlePass.uniforms.tTitle.value = titleTex;
  composer.addPass(titlePass);

  function render(t, camState) {
    const tc = Math.max(0, Math.min(45.0, t));

    // Zone-tuned subtle selective bloom (tight threshold 1.55 kept exact so glass & sun never blow out!)
    let bloomStrength = 0.17;
    let vignette = 0.22;
    let sat = 1.06;
    let contrast = 1.02;

    if (tc < 8.5) {
      // Coral sunlit clarity
      bloomStrength = 0.16;
      vignette = 0.19;
      sat = 1.07;
    } else if (tc < 15.5) {
      // Kelp emerald beams
      bloomStrength = 0.21;
      vignette = camState.isInterior ? 0.24 : 0.20;
      sat = 1.06;
    } else if (tc < 25.0) {
      // Volcanic magma + Hadal neon megacity (restrained so magma floor keeps rich amber-orange detail!)
      bloomStrength = 0.26;
      vignette = 0.27;
      sat = 1.08;
      contrast = 1.04;
    } else if (tc < 32.5) {
      // Bioluminescent trench & Leviathan dread (razor-sharp spine detail with lush eye bloom!)
      bloomStrength = 0.24;
      vignette = camState.isInterior ? 0.30 : 0.26;
      sat = 1.07;
      contrast = 1.04;
    } else if (tc < 37.2) {
      // Spiral ascent rushing into bright surface
      const u = smoothstep(32.5, 37.2, tc);
      bloomStrength = 0.24 + u * 0.08;
      vignette = 0.24 - u * 0.05;
      sat = 1.06;
    } else {
      // Breach & golden sunset harbor
      bloomStrength = 0.16 + (camState.breachPulse || 0) * 0.10;
      vignette = 0.16;
      sat = 1.06;
      contrast = 1.02;
    }

    bloomPass.strength = bloomStrength;
    bloomPass.threshold = 1.55;
    bloomPass.radius = 0.38;

    const whip = camState.whipAmount || 0;
    const breachPulse = camState.breachPulse || 0;
    gradePass.uniforms.uCaAmount.value = 0.0014 + whip * 0.0032 + breachPulse * 0.0022;
    gradePass.uniforms.uVignette.value = vignette;
    gradePass.uniforms.uSaturation.value = sat;
    gradePass.uniforms.uContrast.value = contrast;
    // Strictly ONE gentle sunlit golden mist kiss at breach (t = 37.50 s) — never a whiteout!
    gradePass.uniforms.uFlash.value = breachPulse * 0.075;
    gradePass.uniforms.uDroplets.value = smoothstep(37.45, 37.58, tc) * (1.0 - smoothstep(38.10, 39.20, tc));
    gradePass.uniforms.uTime.value = tc;

    // Crisp WebGL ABYSSAL EXPRESS title (41.00 – 44.85 s)
    const tIn = smoothstep(41.00, 41.85, tc);
    const tOut = 1.0 - smoothstep(44.18, 44.85, tc);
    const titleAlpha = tIn * tOut;
    titlePass.uniforms.uTime.value = tc;
    titlePass.uniforms.uTitleOpacity.value = titleAlpha;
    titlePass.uniforms.uTitleOffsetY.value = -0.018 * (1.0 - smoothstep(41.00, 42.10, tc));
    titlePass.uniforms.uTitleScale.value = 0.96 + 0.04 * smoothstep(41.00, 42.20, tc);
    titlePass.uniforms.uSkyShade.value = titleAlpha * 0.55;
    titlePass.uniforms.uGrain.value = tc >= 39.8 ? 0.0085 : 0.0115;

    composer.render();
  }

  return { render, composer, bloomPass, gradePass, titlePass };
}
