// ------------------------------------------------------------------ atmosphere, tilt-shift, bloom, grade
const FULL_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsScene = new THREE.Scene();
const fsMesh = new THREE.Mesh(fsGeo, null);
fsMesh.frustumCulled = false;
fsScene.add(fsMesh);
function fsPass(renderer, material, target, clear = true) {
  fsMesh.material = material;
  renderer.setRenderTarget(target);
  if (clear) renderer.clear();
  renderer.render(fsScene, fsCam);
}
const rawFull = (uniforms, frag, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: FULL_VERT, fragmentShader: frag, depthTest: false, depthWrite: false, ...extra });

function makeAtmosphere(heightTex) {
  return rawFull({
    ...G,
    tColor: { value: null }, tDepth: { value: null }, uHeight: { value: heightTex },
    uInvVP: { value: new THREE.Matrix4() }, uMist: { value: 1 }, uWaterY: waterUniform, uDustHaze: { value: 0 },
  }, GLSL_COMMON + /* glsl */`
    uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D uHeight;
    uniform mat4 uInvVP; uniform float uMist; uniform float uWaterY; uniform float uDustHaze;
    varying vec2 vUv;

    float cloudCoverLite(vec2 xz) {
      vec2 q = vec2(dot(xz, vec2(0.80, 0.60)), dot(xz, vec2(-0.60, 0.80)));
      vec2 uv = q * vec2(1.0 / 760.0, 1.0 / 520.0) + vec2(-uTime * 0.058, uTime * 0.011);
      float n = textureLod(uNoise, uv * 0.6, 1.0).r * 0.72 + textureLod(uNoise, uv * 1.9 + vec2(0.31, 0.77), 1.0).g * 0.28;
      return smoothstep(0.50, 0.64, n);
    }
    float mistDensity(vec3 p) {
      float y = p.y - uWaterY;
      if (y < -0.4 || y > 7.0) return 0.0;
      vec2 huv = (p.xz - vec2(${HF.x0.toFixed(1)}, ${HF.z0.toFixed(1)})) / vec2(${(HF.x1 - HF.x0).toFixed(1)}, ${(HF.z1 - HF.z0).toFixed(1)});
      if (huv.x < 0.0 || huv.x > 1.0 || huv.y < 0.0 || huv.y > 1.0) return 0.0;
      float e = textureLod(uHeight, huv, 0.0).g;
      float river = 1.0 - smoothstep(-3.0, 15.0, e);
      float n = textureLod(uNoise, p.xz * 0.0105 + vec2(-uTime * 0.058, uTime * 0.008) + y * 0.011, 0.0).r;
      float n2 = textureLod(uNoise, p.xz * 0.034 + vec2(-uTime * 0.12, 0.0) - y * 0.027, 0.0).g;
      float shape = smoothstep(0.42, 0.74, n * 0.68 + n2 * 0.38);
      return river * shape * exp(-max(y, 0.0) / 1.7);
    }

    void main() {
      float d = texture(tDepth, vUv).r;
      vec4 clip = vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
      vec4 wp = uInvVP * clip;
      vec3 P = wp.xyz / wp.w;
      vec3 rd = normalize(P - uCamPos);
      float dist = length(P - uCamPos);
      vec3 col;
      if (d >= 0.999999) {
        col = skyWithClouds(rd);
        dist = 1e5;
      } else {
        col = texture(tColor, vUv).rgb;
        float f = hazeAmount(uCamPos, P);
        vec3 hc = hazeColor(rd);
        // the far range keeps its blue even toward the sun
        float far = smoothstep(2200.0, 5200.0, dist);
        float sa = max(dot(normalize(rd.xz), normalize(uSunDir.xz)), 0.0);
        hc = mix(hc, mix(vec3(0.33, 0.44, 0.74), vec3(0.86, 0.62, 0.55), sa * sa * sa * sa * 0.8), far * 0.82);
        col = mix(col, hc, f * (1.0 - 0.14 * far));
      }
      // warm light pooling in the haze below the sun
      float s = max(dot(rd, uSunDir), 0.0);
      float inD = smoothstep(80.0, 700.0, dist);
      col += uSunCol * (pow(s, 9.0) * 0.050 + pow(s, 40.0) * 0.05) * inD * (d >= 0.999999 ? 0.25 : 1.0) * (1.0 - 0.4 * uSmog);
      // dust hanging over the collapse
      if (uDustHaze > 0.0 && d < 0.999999) {
        float band = exp(-max(P.y, 0.0) / 45.0) * smoothstep(120.0, 380.0, dist) * (1.0 - smoothstep(1200.0, 2400.0, dist));
        col = mix(col, vec3(0.62, 0.47, 0.34), uDustHaze * band * 0.55);
      }

      // mist lying on the water
      if (uMist > 0.003 && rd.y < -0.01) {
        float top = (uWaterY + 6.0 - uCamPos.y) / rd.y;
        float bot = (uWaterY - 0.3 - uCamPos.y) / rd.y;
        float t0 = max(top, 0.0), t1 = min(bot, dist);
        if (t1 > t0) {
          const int STEPS = 22;
          float dt = (t1 - t0) / float(STEPS);
          float jit = hash12(gl_FragCoord.xy);
          float od = 0.0;
          for (int i = 0; i < STEPS; i++) od += mistDensity(uCamPos + rd * (t0 + (float(i) + jit) * dt)) * dt;
          float a = 1.0 - exp(-od * 0.062 * uMist);
          vec3 mc = mix(vec3(0.70, 0.70, 0.86), vec3(1.65, 1.10, 0.66), pow(max(dot(normalize(rd.xz), normalize(uSunDir.xz)), 0.0), 4.0));
          mc *= 1.0 - 0.28 * cloudCoverLite((uCamPos + rd * t0).xz);
          col = mix(col, mc, a * 0.92);
        }
      }
      gl_FragColor = vec4(col, 1.0);
    }`);
}

function makeTiltShift() {
  return rawFull({ tSrc: { value: null }, uDir: { value: new THREE.Vector2() }, uScale: { value: 1 } }, /* glsl */`
    precision highp float;
    uniform sampler2D tSrc; uniform vec2 uDir; uniform float uScale;
    varying vec2 vUv;
    void main() {
      float bottom = smoothstep(0.115, 0.0, vUv.y);
      float top = smoothstep(0.915, 1.0, vUv.y);
      float r = (bottom * 9.0 + top * 4.0) * uScale;
      vec4 c = texture(tSrc, vUv);
      if (r < 0.35) { gl_FragColor = c; return; }
      vec3 sum = vec3(0.0); float wsum = 0.0;
      for (int i = -6; i <= 6; i++) {
        float x = float(i) / 6.0;
        float w = exp(-x * x * 2.2);
        sum += texture(tSrc, vUv + uDir * x * r).rgb * w;
        wsum += w;
      }
      gl_FragColor = vec4(sum / wsum, 1.0);
    }`);
}

function makeBloomDown() {
  return rawFull({ tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } }, /* glsl */`
    precision highp float;
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst;
    varying vec2 vUv;
    vec3 pick(vec2 o) {
      vec3 c = texture(tSrc, vUv + o * uTexel).rgb;
      if (uFirst > 0.5) {
        c = min(c, vec3(40.0));
        float br = max(c.r, max(c.g, c.b));
        float soft = clamp(br - 1.35 + 0.7, 0.0, 1.4);
        soft = soft * soft / 2.8;
        c *= max(soft, br - 1.35) / max(br, 1e-4);
        c /= 1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.10; // tame fireflies
      }
      return c;
    }
    void main() {
      vec3 a = pick(vec2(-2.0, 2.0)), b = pick(vec2(0.0, 2.0)), c = pick(vec2(2.0, 2.0));
      vec3 d = pick(vec2(-2.0, 0.0)), e = pick(vec2(0.0, 0.0)), f = pick(vec2(2.0, 0.0));
      vec3 g = pick(vec2(-2.0, -2.0)), h = pick(vec2(0.0, -2.0)), i = pick(vec2(2.0, -2.0));
      vec3 j = pick(vec2(-1.0, 1.0)), k = pick(vec2(1.0, 1.0)), l = pick(vec2(-1.0, -1.0)), m = pick(vec2(1.0, -1.0));
      vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
      gl_FragColor = vec4(o, 1.0);
    }`);
}
function makeBloomUp() {
  return rawFull({ tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } }, /* glsl */`
    precision highp float;
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain;
    varying vec2 vUv;
    void main() {
      vec3 s = texture(tSrc, vUv).rgb * 4.0;
      s += (texture(tSrc, vUv + vec2(uTexel.x, 0.0)).rgb + texture(tSrc, vUv - vec2(uTexel.x, 0.0)).rgb + texture(tSrc, vUv + vec2(0.0, uTexel.y)).rgb + texture(tSrc, vUv - vec2(0.0, uTexel.y)).rgb) * 2.0;
      s += texture(tSrc, vUv + uTexel).rgb + texture(tSrc, vUv - uTexel).rgb + texture(tSrc, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture(tSrc, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
      gl_FragColor = vec4(s / 16.0 * uGain, 1.0);
    }`, { blending: THREE.AdditiveBlending, transparent: true });
}

function makeComposite() {
  return rawFull({ tSrc: { value: null }, tBloom: { value: null }, uFade: { value: 1 }, uFrame: { value: 0 }, uSS: { value: 1 }, uExposure: { value: 0.80 } }, /* glsl */`
    precision highp float;
    uniform sampler2D tSrc; uniform sampler2D tBloom;
    uniform float uFade; uniform float uFrame; uniform float uSS; uniform float uExposure;
    varying vec2 vUv;
    // ACES filmic (fitted RRT + ODT)
    vec3 aces(vec3 c) {
      const mat3 inM = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 outM = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      c = inM * c;
      vec3 a = c * (c + 0.0245786) - 0.000090537;
      vec3 b = c * (0.983729 * c + 0.4329510) + 0.238081;
      return clamp(outM * (a / b), 0.0, 1.0);
    }
    float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main() {
      vec3 hdr = texture(tSrc, vUv).rgb;
      vec3 bloom = texture(tBloom, vUv).rgb;
      hdr += bloom * 0.34;
      vec3 c = aces(hdr * uExposure / 0.6);
      // grade: golden highlights, cool shadows, a little extra bite
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.07);
      c += vec3(-0.004, 0.001, 0.012) * (1.0 - smoothstep(0.0, 0.45, l));
      c *= mix(vec3(1.0), vec3(1.035, 1.0, 0.945), smoothstep(0.35, 0.9, l));
      c = clamp(c, 0.0, 1.0);
      vec3 s = toSRGB(c);
      s = mix(s, s * s * (3.0 - 2.0 * s), 0.16);
      vec2 q = vUv - 0.5;
      q.x *= 1.7778;
      float vig = 1.0 - 0.27 * smoothstep(0.42, 1.08, length(q));
      s *= vig;
      // grain in output pixels so it survives the downscale
      vec2 gp = floor(gl_FragCoord.xy / uSS);
      float n = h13(vec3(gp, uFrame)) + h13(vec3(gp + 37.0, uFrame + 11.0)) - 1.0;
      s += n * 0.017 * (1.0 - 0.55 * smoothstep(0.3, 1.0, dot(s, vec3(0.333))));
      s *= uFade;
      s += (h13(vec3(gl_FragCoord.xy, uFrame + 3.0)) - 0.5) / 255.0;
      gl_FragColor = vec4(s, 1.0);
    }`);
}
