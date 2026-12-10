import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

let _composer = null;
let _renderer = null;
let _camera = null;
let _ssaoPass = null;
let _bloomPass = null;
let _smaaPass = null;
let _grainPass = null;

// ---------------------------------------------------------------------------
// Custom Half-Resolution Depth-Reconstructed SSAO Pass (Zero Extra Scene Pass)
// ---------------------------------------------------------------------------

class HalfResSSAOPass extends Pass {
  constructor(camera, width, height) {
    super();
    this.camera = camera;
    this.needsSwap = true;
    this.strength = 0.42;
    this.radius = 6.5;

    const hw = Math.max(1, Math.floor(width * 0.5));
    const hh = Math.max(1, Math.floor(height * 0.5));

    this.aoRT = new THREE.WebGLRenderTarget(hw, hh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
    });

    this.blurRT = new THREE.WebGLRenderTarget(hw, hh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
    });

    this.ssaoMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDepth: { value: null },
        uProj: { value: new THREE.Matrix4() },
        uInvProj: { value: new THREE.Matrix4() },
        uResolution: { value: new THREE.Vector2(hw, hh) },
        uRadius: { value: this.radius },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDepth;
        uniform mat4 uProj;
        uniform mat4 uInvProj;
        uniform vec2 uResolution;
        uniform float uRadius;
        uniform float uNear;
        uniform float uFar;
        varying vec2 vUv;

        vec3 getViewPos(vec2 uv, float depth) {
          vec4 ndc = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
          vec4 vp = uInvProj * ndc;
          return vp.xyz / vp.w;
        }

        // Deterministic interleaved gradient noise (pure pixel coord hash)
        float ign(vec2 p) {
          return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
        }

        void main() {
          float depth = texture2D(tDepth, vUv).x;
          if (depth >= 0.9999) {
            gl_FragColor = vec4(1.0);
            return;
          }

          vec3 viewPos = getViewPos(vUv, depth);
          // Screen-space derivative normal reconstruction
          vec3 dPdx = dFdx(viewPos);
          vec3 dPdy = dFdy(viewPos);
          vec3 normal = normalize(cross(dPdx, dPdy));
          if (dot(normal, -viewPos) < 0.0) normal = -normal;

          // Build deterministic tangent basis
          vec3 upVec = abs(normal.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
          vec3 tangent = normalize(cross(upVec, normal));
          vec3 bitangent = cross(normal, tangent);

          float dist = length(viewPos);
          // Scale sampling radius softly with view distance so macro & close geometry both get crisp AO
          float adaptiveRadius = clamp(uRadius * (0.35 + dist * 0.008), 1.8, 36.0);

          float baseNoise = ign(gl_FragCoord.xy);
          float angle0 = baseNoise * 6.2831853;
          float ca = cos(angle0);
          float sa = sin(angle0);

          // 12 deterministic Fibonacci hemisphere samples
          const int SAMPLES = 12;
          float occ = 0.0;
          for (int i = 0; i < SAMPLES; i++) {
            float fi = float(i) + 0.5;
            float rFrac = fi / float(SAMPLES);
            float theta = fi * 2.3999632 + angle0; // golden angle
            float rXY = sqrt(rFrac);
            float zH = sqrt(max(0.0, 1.0 - rFrac * 0.85));

            vec3 localDir = vec3(cos(theta) * rXY, sin(theta) * rXY, zH);
            vec3 sampleDir = tangent * localDir.x + bitangent * localDir.y + normal * localDir.z;
            float stepScale = mix(0.18, 1.0, rFrac * rFrac);
            vec3 samplePos = viewPos + sampleDir * (adaptiveRadius * stepScale);

            vec4 offset = uProj * vec4(samplePos, 1.0);
            vec2 sampleUv = (offset.xy / offset.w) * 0.5 + 0.5;

            if (sampleUv.x < 0.0 || sampleUv.x > 1.0 || sampleUv.y < 0.0 || sampleUv.y > 1.0) {
              continue;
            }

            float sampleDepth = texture2D(tDepth, sampleUv).x;
            if (sampleDepth >= 0.9999) continue;

            vec3 hitPos = getViewPos(sampleUv, sampleDepth);
            float bias = 0.04 * adaptiveRadius;
            float rangeCheck = smoothstep(0.0, 1.0, adaptiveRadius / (abs(viewPos.z - hitPos.z) + 0.001));
            occ += (hitPos.z >= samplePos.z + bias ? 1.0 : 0.0) * rangeCheck;
          }

          float ao = 1.0 - (occ / float(SAMPLES));
          ao = pow(clamp(ao, 0.0, 1.0), 1.35);
          gl_FragColor = vec4(ao, ao, ao, 1.0);
        }
      `,
    });

    this.blurMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tAO: { value: this.aoRT.texture },
        tDepth: { value: null },
        uInvProj: { value: new THREE.Matrix4() },
        uTexelSize: { value: new THREE.Vector2(1 / hw, 1 / hh) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tAO;
        uniform sampler2D tDepth;
        uniform mat4 uInvProj;
        uniform vec2 uTexelSize;
        varying vec2 vUv;

        float linearZ(vec2 uv) {
          float d = texture2D(tDepth, uv).x;
          vec4 vp = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
          return -vp.z / vp.w;
        }

        void main() {
          float centerD = texture2D(tDepth, vUv).x;
          if (centerD >= 0.9999) {
            gl_FragColor = vec4(1.0);
            return;
          }
          float cz = linearZ(vUv);
          float sum = 0.0;
          float wSum = 0.0;

          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec2 suv = vUv + vec2(float(x), float(y)) * uTexelSize;
              float sz = linearZ(suv);
              float dz = abs(sz - cz) / max(1.0, cz * 0.08);
              float w = exp(-dz * dz * 2.0) * (x == 0 && y == 0 ? 1.5 : 1.0);
              sum += texture2D(tAO, suv).r * w;
              wSum += w;
            }
          }
          float outAO = wSum > 0.0 ? sum / wSum : 1.0;
          gl_FragColor = vec4(outAO, outAO, outAO, 1.0);
        }
      `,
    });

    this.compMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        tAO: { value: this.blurRT.texture },
        uStrength: { value: this.strength },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform sampler2D tAO;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          vec4 col = texture2D(tDiffuse, vUv);
          float ao = texture2D(tAO, vUv).r;
          float factor = mix(1.0, ao, uStrength);
          gl_FragColor = vec4(col.rgb * factor, col.a);
        }
      `,
    });

    this.quad = new FullScreenQuad(this.ssaoMat);
  }

  setSize(width, height) {
    const hw = Math.max(1, Math.floor(width * 0.5));
    const hh = Math.max(1, Math.floor(height * 0.5));
    this.aoRT.setSize(hw, hh);
    this.blurRT.setSize(hw, hh);
    this.ssaoMat.uniforms.uResolution.value.set(hw, hh);
    this.blurMat.uniforms.uTexelSize.value.set(1 / hw, 1 / hh);
  }

  render(renderer, writeBuffer, readBuffer) {
    const depthTex = readBuffer.depthTexture;
    if (!depthTex) {
      // Fallback passthrough if no depth texture is attached
      this.compMat.uniforms.tDiffuse.value = readBuffer.texture;
      this.compMat.uniforms.uStrength.value = 0.0;
      this.quad.material = this.compMat;
      renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
      this.quad.render(renderer);
      this.compMat.uniforms.uStrength.value = this.strength;
      return;
    }

    this.camera.updateMatrixWorld();
    this.ssaoMat.uniforms.tDepth.value = depthTex;
    this.ssaoMat.uniforms.uProj.value.copy(this.camera.projectionMatrix);
    this.ssaoMat.uniforms.uInvProj.value.copy(this.camera.projectionMatrixInverse);
    this.ssaoMat.uniforms.uNear.value = this.camera.near;
    this.ssaoMat.uniforms.uFar.value = this.camera.far;

    // 1) Half-res SSAO into aoRT
    this.quad.material = this.ssaoMat;
    renderer.setRenderTarget(this.aoRT);
    this.quad.render(renderer);

    // 2) Half-res depth-aware bilateral blur into blurRT
    this.blurMat.uniforms.tAO.value = this.aoRT.texture;
    this.blurMat.uniforms.tDepth.value = depthTex;
    this.blurMat.uniforms.uInvProj.value.copy(this.camera.projectionMatrixInverse);
    this.quad.material = this.blurMat;
    renderer.setRenderTarget(this.blurRT);
    this.quad.render(renderer);

    // 3) Composite onto writeBuffer
    this.compMat.uniforms.tDiffuse.value = readBuffer.texture;
    this.compMat.uniforms.tAO.value = this.blurRT.texture;
    this.compMat.uniforms.uStrength.value = this.strength;
    this.quad.material = this.compMat;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    if (this.clear) renderer.clear();
    this.quad.render(renderer);
  }

  dispose() {
    this.aoRT.dispose();
    this.blurRT.dispose();
    this.ssaoMat.dispose();
    this.blurMat.dispose();
    this.compMat.dispose();
    this.quad.dispose();
  }
}

// ---------------------------------------------------------------------------
// Deterministic Film Grain Shader (zero tilt-shift, pure f(t))
// ---------------------------------------------------------------------------

const FilmGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uStrength: { value: 0.018 },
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
    uniform float uTime;
    uniform float uStrength;
    varying vec2 vUv;

    float grainHash(vec2 p, float t) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031 + t * 0.0713);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      float n = grainHash(gl_FragCoord.xy, floor(uTime * 30.0)) - 0.5;
      // Subtle luminance-weighted film grain
      float luma = dot(col.rgb, vec3(0.299, 0.587, 0.114));
      float weight = 1.0 - smoothstep(0.75, 1.0, luma) * 0.5;
      col.rgb = clamp(col.rgb + n * uStrength * weight, 0.0, 1.0);
      gl_FragColor = col;
    }
  `,
};

async function waitForTextureImage(tex) {
  if (!tex || !tex.image) return;
  const img = tex.image;
  if (!(img.complete && img.naturalWidth > 0)) {
    await new Promise((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      if (img.complete && img.naturalWidth > 0) resolve();
    });
  }
  if (typeof img.decode === 'function') {
    await img.decode().catch(() => {});
  }
  tex.needsUpdate = true;
}

/**
 * Initialize VRAM-safe EffectComposer:
 *   1. RenderPass (FP16 + DepthTexture)
 *   2. HalfResSSAOPass
 *   3. UnrealBloomPass (threshold=1.05, strength=0.24, radius=0.45)
 *   4. OutputPass (ACESFilmicToneMapping, exposure=1.05)
 *   5. SMAAPass (explicitly awaits areaTexture & searchTexture decode)
 *   6. FilmGrainPass (strength=0.018, deterministic)
 */
export async function initPostProcess(renderer, scene, camera, width = 1920, height = 1080) {
  _renderer = renderer;
  _camera = camera;

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const pr = renderer.getPixelRatio();
  const effW = Math.max(1, Math.floor(width * pr));
  const effH = Math.max(1, Math.floor(height * pr));

  const depthTexture = new THREE.DepthTexture(effW, effH, THREE.UnsignedIntType);
  depthTexture.minFilter = THREE.NearestFilter;
  depthTexture.magFilter = THREE.NearestFilter;

  const renderTarget = new THREE.WebGLRenderTarget(effW, effH, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    depthTexture,
  });
  renderTarget.texture.name = 'MainHDR.color';

  _composer = new EffectComposer(renderer, renderTarget);

  const renderPass = new RenderPass(scene, camera);
  _composer.addPass(renderPass);

  _ssaoPass = new HalfResSSAOPass(camera, effW, effH);
  _composer.addPass(_ssaoPass);

  _bloomPass = new UnrealBloomPass(
    new THREE.Vector2(effW, effH),
    0.24, // strength
    0.45, // radius
    1.05  // threshold
  );
  _composer.addPass(_bloomPass);

  const outputPass = new OutputPass();
  _composer.addPass(outputPass);

  _smaaPass = new SMAAPass(effW, effH);
  _composer.addPass(_smaaPass);

  _grainPass = new ShaderPass(FilmGrainShader);
  _composer.addPass(_grainPass);

  // Sync composer internal logical width/height & passes cleanly
  _composer.setSize(width, height);

  // Await SMAA lookup images decode so window.ready never resolves before SMAA is active
  await Promise.all([
    waitForTextureImage(_smaaPass.areaTexture),
    waitForTextureImage(_smaaPass.searchTexture),
  ]);

  return _composer;
}

export function resizePostProcess(width, height) {
  if (!_composer) return;
  _composer.setSize(Math.max(1, width), Math.max(1, height));
}

export function renderPostProcess(t = 0) {
  if (!_composer) return;
  if (_grainPass) {
    _grainPass.uniforms.uTime.value = t;
  }
  // Pass explicit delta (0) so EffectComposer never reads internal clock
  _composer.render(0);
}
