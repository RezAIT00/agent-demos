import * as THREE from 'three';

// Agent 17 — Atmospheric & Underwater Environment, Sky Dome, God-Rays, Caustics & PMREM EnvMaps
// Exports: async function createEnvironment({ renderer, scene, seed, track })
// Returns: { update(t, camPos, trainFrame), sunDirection, envMap }

const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Shared deterministic palette constants (also reported in TEAM.md)
export const ENV_CONFIG = {
  sunCoral: new THREE.Vector3(0.35, 0.86, 0.28).normalize(),
  sunKelp: new THREE.Vector3(0.42, 0.72, 0.45).normalize(),
  sunVents: new THREE.Vector3(0.28, 0.78, 0.46).normalize(),
  sunLeviathan: new THREE.Vector3(-0.35, 0.65, 0.66).normalize(),
  sunHarbor: new THREE.Vector3(0.55, 0.16, 0.81).normalize(),

  fog: {
    coral:     { color: new THREE.Color(0x064566), density: 0.00145 },
    kelp:      { color: new THREE.Color(0x032629), density: 0.00168 },
    vents:     { color: new THREE.Color(0x140a09), density: 0.00168 },
    leviathan: { color: new THREE.Color(0x01030c), density: 0.00175 },
    breach:    { color: new THREE.Color(0x083e5d), density: 0.00095 },
    harbor:    { color: new THREE.Color(0xe0823f), density: 0.00028 }
  }
};

// Build a clean zone blend state from arc parameter s, camera Y, and train Y.
export function sampleZoneWeights(s, camY) {
  const wCoral = 1.0 - smoothstep(0.145, 0.225, s);
  const wKelp = smoothstep(0.145, 0.225, s) * (1.0 - smoothstep(0.335, 0.415, s));
  const wVents = smoothstep(0.335, 0.415, s) * (1.0 - smoothstep(0.525, 0.600, s));
  const wLevia = smoothstep(0.525, 0.600, s) * (1.0 - smoothstep(0.715, 0.785, s));
  const wAscent = smoothstep(0.715, 0.785, s) * (1.0 - smoothstep(-3.0, 2.5, camY));
  const aboveMix = smoothstep(-2.8, 3.2, camY);

  const uSum = wCoral + wKelp + wVents + wLevia + wAscent + 1e-6;
  return {
    coral: wCoral / uSum,
    kelp: wKelp / uSum,
    vents: wVents / uSum,
    leviathan: wLevia / uSum,
    ascent: wAscent / uSum,
    aboveMix,
    // Shallow sunlit ceiling strength (drives god-rays, Snell window & caustics)
    sunlitWater: clamp01((wCoral / uSum) + (wKelp / uSum) * 0.72 + (wAscent / uSum) * smoothstep(-140, -10, camY)) * (1.0 - aboveMix)
  };
}

function buildSkyDomeMaterial() {
  return new THREE.ShaderMaterial({
    name: 'abyssal_env_dome',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: ENV_CONFIG.sunCoral.clone() },
      uAboveMix: { value: 0 },
      uZenithColor: { value: new THREE.Color(0x0b7ba0) },
      uHorizonColor: { value: new THREE.Color(0x085575) },
      uNadirColor: { value: new THREE.Color(0x021b2c) },
      uGlowColor: { value: new THREE.Color(0x4de8ff) },
      uGlowStrength: { value: 0.4 },
      uSnellStrength: { value: 1.0 },
      uVolcanicGlow: { value: 0.0 },
      uBioRim: { value: 0.0 },
      uCamDepth: { value: 40.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uAboveMix;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uNadirColor;
      uniform vec3 uGlowColor;
      uniform float uGlowStrength;
      uniform float uSnellStrength;
      uniform float uVolcanicGlow;
      uniform float uBioRim;
      uniform float uCamDepth;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm4(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += amp * noise2(p);
          p = rot * p * 2.03 + vec2(17.1, 31.7);
          amp *= 0.5;
        }
        return v;
      }

      // Henyey-Greenstein phase approximation for Mie forward scattering
      float hgPhase(float cosTheta, float g) {
        float g2 = g * g;
        float denom = max(0.02, 1.0 + g2 - 2.0 * g * cosTheta);
        return (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        vec3 sun = normalize(uSunDir);
        float sunDot = clamp(dot(d, sun), -1.0, 1.0);
        float sunPos = max(sunDot, 0.0);

        // ---------------- UNDERWATER DOME ----------------
        float upFactor = smoothstep(-0.12, 0.88, d.y);
        float dnFactor = smoothstep(0.08, -0.78, d.y);
        vec3 uwCol = mix(uHorizonColor, uZenithColor, upFactor);
        uwCol = mix(uwCol, uNadirColor, dnFactor);

        // Depth-attenuated overhead water glow & subtle caustic ceiling texture
        float depthFade = exp(-max(0.0, uCamDepth) * 0.0068);
        float ceilRip = 0.0;
        if (d.y > 0.04) {
          vec2 uv = d.xz / (d.y + 0.14);
          float n1 = fbm4(uv * 2.2 + vec2(uTime * 0.14, -uTime * 0.09));
          float n2 = fbm4(uv * 3.9 - vec2(uTime * 0.11, uTime * 0.16));
          ceilRip = smoothstep(0.32, 0.88, 1.0 - abs(n1 - n2) * 2.4);
        }

        // Snell's window & shimmering overhead solar disc
        float snellCone = smoothstep(0.46, 0.90, d.y) * uSnellStrength;
        float _sr = (d.y - 0.56) * 5.2;
        float snellRim = exp(-_sr * _sr) * uSnellStrength;
        float sunShaft = pow(max(1e-4, sunPos), 7.0) * (0.45 + 0.55 * smoothstep(-0.1, 0.5, d.y));
        float sunDiscUW = smoothstep(0.965, 0.996, sunDot) * smoothstep(0.02, 0.25, d.y) * uSnellStrength;

        uwCol += uGlowColor * (snellCone * (0.34 + 0.28 * ceilRip) + snellRim * 0.16) * (0.45 + 0.55 * depthFade);
        uwCol += mix(uGlowColor, vec3(1.0, 0.95, 0.80), 0.55) * sunShaft * uGlowStrength * (0.35 + 0.65 * depthFade);
        uwCol += vec3(1.65, 1.55, 1.28) * sunDiscUW * (0.45 + 0.55 * depthFade);

        // Warm geothermal volcanic haze rising from below in Zone 3
        if (uVolcanicGlow > 0.001) {
          float magmaBand = pow(clamp(-d.y * 0.85 + 0.35, 0.0, 1.0), 2.1);
          float plume = 0.72 + 0.28 * fbm4(vec2(atan(d.z, d.x) * 2.2, d.y * 4.0 - uTime * 0.06));
          uwCol += vec3(0.46, 0.14, 0.03) * magmaBand * plume * uVolcanicGlow;
          float _mb = d.y + 0.18;
          uwCol += vec3(0.28, 0.09, 0.02) * exp(-_mb * _mb * 14.0) * uVolcanicGlow;
        }

        // Subtle indigo-cyan abyssal horizon sheen in Zone 4 so silhouettes pop
        if (uBioRim > 0.001) {
          float _hb = d.y * 3.8;
          float horBand = exp(-_hb * _hb);
          float wisp = fbm4(vec2(atan(d.z, d.x) * 1.8 + uTime * 0.015, d.y * 5.0));
          uwCol += mix(vec3(0.01, 0.06, 0.18), vec3(0.05, 0.02, 0.14), wisp) * horBand * uBioRim;
        }

        // ---------------- GOLDEN-HOUR RAYLEIGH/MIE SKY DOME ----------------
        float elev = max(d.y, 0.0);
        float invElev = 1.0 / (elev + 0.16);
        // Deep cinematic linear palette (kept under bloom threshold 1.55 except sun disc)
        // Horizon matches linear tone of fog.harbor (#e0823f ≈ 0.74, 0.22, 0.05) for seamless join!
        vec3 skyZenith  = vec3(0.018, 0.050, 0.185);
        vec3 skyMid     = vec3(0.135, 0.088, 0.255);
        vec3 skyCoral   = vec3(0.560, 0.178, 0.072);
        vec3 skyHorizon = vec3(0.760, 0.255, 0.068);

        vec3 skyCol = mix(skyHorizon, skyCoral, smoothstep(0.0, 0.15, elev));
        skyCol = mix(skyCol, skyMid, smoothstep(0.12, 0.42, elev));
        skyCol = mix(skyCol, skyZenith, smoothstep(0.36, 0.86, elev));

        // Anti-solar cool cobalt-lavender deepening away from sun azimuth
        float antiSun = clamp(1.0 - sunPos, 0.0, 1.0);
        skyCol *= mix(1.0, 0.60, antiSun * smoothstep(0.0, 0.40, elev) * 0.65);

        // Tight Henyey-Greenstein Mie forward scattering (glow concentrated near sun, no horizon blowout)
        float mieWide = hgPhase(sunDot, 0.68);
        float mieTight = hgPhase(sunDot, 0.91);
        float horBand = exp(-elev * 7.5);
        skyCol += vec3(0.72, 0.25, 0.05) * pow(max(1e-4, sunPos), 7.5) * (0.28 + 0.72 * horBand);
        skyCol += vec3(0.95, 0.42, 0.11) * clamp(mieWide * 0.22, 0.0, 0.75);
        skyCol += vec3(1.55, 0.78, 0.24) * clamp(mieTight * 0.055, 0.0, 1.05);

        // Crisp blazing solar disc (ONLY disc & inner ring trigger selective bloom > 1.55)
        float sunCore = smoothstep(0.9983, 0.9995, sunDot);
        float sunHalo = smoothstep(0.9935, 0.9992, sunDot);
        skyCol += vec3(1.25, 0.58, 0.18) * sunHalo * 0.62;
        skyCol += vec3(3.40, 2.05, 0.88) * sunCore;

        // Wind-swept layered sunset cirrus & stratocumulus lit molten-gold on sunward undersides
        if (d.y > 0.02) {
          vec2 stretch = vec2(0.38, 0.95);
          vec2 cuv1 = d.xz * invElev * stretch + vec2(uTime * 0.005, -uTime * 0.002);
          vec2 cuv2 = d.xz * invElev * stretch * 1.9 + vec2(-uTime * 0.003, uTime * 0.004);
          float cl1 = fbm4(cuv1);
          float cl2 = fbm4(cuv2 + cl1 * 0.42);
          float density = smoothstep(0.50, 0.80, cl1 * 0.64 + cl2 * 0.42);
          float cloudFade = smoothstep(0.025, 0.14, elev) * (1.0 - smoothstep(0.55, 0.92, elev));
          float sunEdge = pow(max(1e-4, sunPos), 3.0) * 0.82 + 0.18;
          // Sunward directional derivative fakes crisp glowing cloud rims
          float towardSun = fbm4(cuv1 + sun.xz * 0.12);
          float rimLit = smoothstep(0.02, 0.22, cl1 - towardSun + 0.10);
          vec3 cloudShadow = vec3(0.095, 0.062, 0.155);
          vec3 cloudAmber = mix(vec3(0.76, 0.26, 0.09), vec3(1.28, 0.56, 0.16), rimLit * sunEdge);
          vec3 cloudCol = mix(cloudShadow, cloudAmber, clamp(0.18 + 0.82 * rimLit * sunEdge, 0.0, 1.0));
          skyCol = mix(skyCol, cloudCol, density * cloudFade * 0.62);
        }

        // Subtle first twilight stars high in the deep cobalt zenith
        if (d.y > 0.34) {
          vec2 suv = floor(vec2(atan(d.z, d.x) * 95.0, d.y * 190.0));
          float sr = hash21(suv);
          float star = smoothstep(0.9968, 0.9996, sr) * smoothstep(0.36, 0.74, d.y);
          skyCol += vec3(0.75, 0.85, 1.0) * star * 0.55;
        }

        // Seamless ocean-bounce gradient below horizon (d.y < 0)
        if (d.y < 0.0) {
          float b = clamp(-d.y * 2.8, 0.0, 1.0);
          vec3 oceanRef = mix(skyHorizon * 0.94, vec3(0.04, 0.055, 0.135), b);
          oceanRef += vec3(0.82, 0.38, 0.12) * pow(max(1e-4, sunPos), 8.0) * (1.0 - b * 0.65) * 0.45;
          skyCol = mix(skyHorizon * 0.98, oceanRef, smoothstep(0.0, -0.05, d.y));
        }

        vec3 finalCol = mix(uwCol, skyCol, uAboveMix);
        // Subtle deterministic dither to prevent 8-bit sky gradient banding
        float dither = (hash21(gl_FragCoord.xy + fract(uTime) * 13.7) - 0.5) * 0.004;
        gl_FragColor = vec4(max(vec3(0.0), finalCol + dither), 1.0);
      }
    `
  });
}

// Build crisp pre-baked PMREM cubemap for a given biome lighting rig
function bakeZonePMREM(pmrem, cfg) {
  const envScene = new THREE.Scene();
  const domeGeo = new THREE.SphereGeometry(60, 32, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(cfg.zenith) },
      uMid: { value: new THREE.Color(cfg.mid) },
      uHorizon: { value: new THREE.Color(cfg.horizon) },
      uNadir: { value: new THREE.Color(cfg.nadir) },
      uSunDir: { value: cfg.sunDir.clone().normalize() },
      uSunCol: { value: new THREE.Color(cfg.sunCol) },
      uSunPow: { value: cfg.sunPow },
      uSunInt: { value: cfg.sunInt },
      uAccentDir: { value: cfg.accentDir.clone().normalize() },
      uAccentCol: { value: new THREE.Color(cfg.accentCol) },
      uAccentInt: { value: cfg.accentInt }
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform float uSunPow;
      uniform float uSunInt;
      uniform vec3 uAccentDir;
      uniform vec3 uAccentCol;
      uniform float uAccentInt;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c;
        if (d.y >= 0.0) {
          c = mix(uHorizon, uMid, smoothstep(0.0, 0.35, d.y));
          c = mix(c, uZenith, smoothstep(0.28, 0.92, d.y));
        } else {
          c = mix(uHorizon * 0.72, uNadir, smoothstep(0.0, -0.75, d.y));
        }
        float sd = max(0.0, dot(d, normalize(uSunDir)));
        c += uSunCol * (pow(sd, uSunPow) * uSunInt + pow(sd, 5.0) * uSunInt * 0.14);
        float ad = max(0.0, dot(d, normalize(uAccentDir)));
        c += uAccentCol * pow(ad, 3.2) * uAccentInt;
        gl_FragColor = vec4(c, 1.0);
      }
    `
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);

  // Subtle geometric softbox strips give glass & titanium realistic crisp reflection streaks
  const stripGeo = new THREE.PlaneGeometry(18, 4);
  const stripMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(cfg.stripCol).multiplyScalar(cfg.stripInt),
    side: THREE.DoubleSide
  });
  const stripA = new THREE.Mesh(stripGeo, stripMat);
  stripA.position.set(22, 16, 18);
  stripA.lookAt(0, 0, 0);
  envScene.add(stripA);

  const rt = pmrem.fromScene(envScene, 0.02);
  domeGeo.dispose();
  domeMat.dispose();
  stripGeo.dispose();
  stripMat.dispose();
  return rt.texture;
}

// Animated volumetric underwater god-ray shafts (parallax-anchored around world XZ)
function createGodRays(seed) {
  const group = new THREE.Group();
  group.name = 'env_god_rays';

  // Deterministic PRNG local to god rays
  let a = (seed ^ 0x9E3779B9) >>> 0;
  const rand = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const count = 28;
  const rayGeo = new THREE.CylinderGeometry(1.0, 3.1, 1.0, 12, 1, true);
  const rayMat = new THREE.ShaderMaterial({
    name: 'god_ray_shaft',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x66e6ff) },
      uIntensity: { value: 0.14 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vPhase;
      attribute float aPhase;
      attribute vec2 aScale;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        // Exact inverse-transpose correction for non-uniform cylinder (radius, height, radius) scaling
        vec3 invSq = vec3(
          1.0 / max(1e-4, aScale.x * aScale.x),
          1.0 / max(1e-4, aScale.y * aScale.y),
          1.0 / max(1e-4, aScale.x * aScale.x)
        );
        mat3 nMat = mat3(modelViewMatrix) * mat3(instanceMatrix);
        vNormalView = normalize(nMat * (normal * invSq));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vPhase;
      void main() {
        float dist = length(vViewPos);
        // Never pop right in front of the lens or leave hard far edges
        float camFade = smoothstep(8.0, 34.0, dist) * (1.0 - smoothstep(230.0, 390.0, dist));
        // Soft silhouette falloff across cylinder edges (eliminates flat cone look)
        float fres = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float edge = pow(fres, 2.35);
        // Soft top/bottom envelope (brightest high up toward Snell's window)
        float vert = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float topBias = 0.42 + 0.58 * vUv.y;
        // Animated caustic shimmer ribbons streaming along the shaft
        float angle = vUv.x * 6.2831853;
        float rib1 = 0.5 + 0.5 * sin(angle * 3.0 + uTime * 0.85 + vPhase * 6.28);
        float rib2 = 0.5 + 0.5 * sin(angle * 5.0 - uTime * 0.55 + vUv.y * 4.5 + vPhase * 11.3);
        float pulse = 0.74 + 0.26 * sin(uTime * 0.65 + vPhase * 17.0);
        float alpha = edge * vert * topBias * camFade * (0.45 + 0.55 * rib1 * rib2) * pulse * uIntensity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `
  });

  const phases = new Float32Array(count);
  const scales = new Float32Array(count * 2);
  const meta = [];
  for (let i = 0; i < count; i++) {
    phases[i] = rand();
    const radius = 4.5 + rand() * 9.5;
    const height = 155 + rand() * 145;
    scales[i * 2] = radius;
    scales[i * 2 + 1] = height;
    meta.push({
      ox: (rand() - 0.5) * 320,
      oz: (rand() - 0.5) * 320,
      radius,
      height,
      depthBias: -15 + rand() * 55,
      phase: phases[i]
    });
  }
  rayGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  rayGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 2));

  const mesh = new THREE.InstancedMesh(rayGeo, rayMat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  group.add(mesh);

  const dummyMat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const q = new THREE.Quaternion();

  function update(t, camPos, sunDir, color, intensity) {
    if (intensity <= 0.004 || camPos.y >= -1.0) {
      group.visible = false;
      return;
    }
    group.visible = true;
    rayMat.uniforms.uTime.value = t;
    rayMat.uniforms.uColor.value.copy(color);
    rayMat.uniforms.uIntensity.value = intensity;

    // Align cylinder +Y toward sunDir
    q.setFromUnitVectors(_upAxis, sunDir);
    const cell = 320;
    const baseCellX = Math.floor(camPos.x / cell) * cell;
    const baseCellZ = Math.floor(camPos.z / cell) * cell;

    for (let i = 0; i < count; i++) {
      const m = meta[i];
      // Wrap smoothly in world space relative to camera so rushing through shafts feels fast
      let wx = baseCellX + m.ox;
      let wz = baseCellZ + m.oz;
      if (wx - camPos.x > cell * 0.5) wx -= cell;
      if (wx - camPos.x < -cell * 0.5) wx += cell;
      if (wz - camPos.z > cell * 0.5) wz -= cell;
      if (wz - camPos.z < -cell * 0.5) wz += cell;

      const swayX = Math.sin(t * 0.25 + m.phase * 14.0) * 6.0;
      const swayZ = Math.cos(t * 0.21 + m.phase * 19.0) * 6.0;
      // Keep shaft top strictly below ocean surface Y = 0
      const halfH = m.height * 0.5;
      const maxCenterY = -halfH * sunDir.y - 1.5;
      const desiredY = Math.min(maxCenterY, camPos.y + m.depthBias);

      pos.set(wx + swayX, desiredY, wz + swayZ);
      scl.set(m.radius, m.height, m.radius);
      dummyMat.compose(pos, q, scl);
      mesh.setMatrixAt(i, dummyMat);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { group, update };
}

// Animated underwater caustic veil projected slightly below/around the train in shallow biomes
function createCausticsField() {
  const group = new THREE.Group();
  group.name = 'env_caustics';

  const geo = new THREE.PlaneGeometry(240, 240, 1, 1);
  geo.rotateX(-Math.PI * 0.5);

  const mat = new THREE.ShaderMaterial({
    name: 'env_caustics_veil',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x63ecff) },
      uStrength: { value: 0.22 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      varying vec3 vWorld;
      void main() {
        vLocal = uv - 0.5;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vLocal;
      varying vec3 vWorld;

      float causticPattern(vec2 p, float t) {
        vec2 i = p;
        float c = 0.0;
        float inten = 0.055;
        for (int n = 0; n < 3; n++) {
          float tn = t * (0.95 - (1.4 / float(n + 2)));
          i = p + vec2(
            cos(tn - i.x) + sin(tn + i.y),
            sin(tn - i.y) + cos(tn + i.x)
          );
          c += 1.0 / max(0.08, length(vec2(
            p.x / (sin(i.x + tn) / inten + 0.001),
            p.y / (cos(i.y + tn) / inten + 0.001)
          )));
        }
        c /= 3.0;
        c = 1.18 - pow(clamp(c, 0.0, 2.0), 1.35);
        return clamp(pow(abs(c), 6.5), 0.0, 1.4);
      }

      void main() {
        float r = length(vLocal) * 2.0;
        float radFade = 1.0 - smoothstep(0.32, 0.98, r);
        // World-space locked coordinates so caustics feel fixed to ocean water overhead
        vec2 wp = vWorld.xz * 0.085;
        float c1 = causticPattern(wp, uTime * 0.85);
        float c2 = causticPattern(wp * 1.45 + vec2(4.7, -2.3), -uTime * 0.65);
        float val = (c1 * 0.65 + c2 * 0.45) * radFade * uStrength;
        if (val < 0.003) discard;
        gl_FragColor = vec4(uColor * val, val);
      }
    `
  });

  const lowerPlane = new THREE.Mesh(geo, mat);
  lowerPlane.renderOrder = 1;
  group.add(lowerPlane);

  const upperMat = mat.clone();
  const upperPlane = new THREE.Mesh(geo, upperMat);
  upperPlane.renderOrder = 1;
  group.add(upperPlane);

  function update(t, trainFrame, color, strength) {
    if (strength <= 0.004 || !trainFrame || trainFrame.pos.y >= -2.5) {
      group.visible = false;
      return;
    }
    group.visible = true;
    mat.uniforms.uTime.value = t;
    mat.uniforms.uColor.value.copy(color);
    mat.uniforms.uStrength.value = strength;

    upperMat.uniforms.uTime.value = t * 1.12;
    upperMat.uniforms.uColor.value.copy(color);
    upperMat.uniforms.uStrength.value = strength * 0.65;

    // Position gently around train corridor so reef floor & glass catch shimmering web
    const base = trainFrame.pos;
    lowerPlane.position.set(base.x, base.y - 10.5, base.z + 24.0);
    upperPlane.position.set(base.x, Math.min(-4.2, base.y + 18.0), base.z + 24.0);
  }

  return { group, update };
}

export async function createEnvironment({ renderer, scene, seed = 20261218, track }) {
  const pmrem = new THREE.PMREMGenerator(renderer);

  // Pre-bake 5 crisp biome PMREM reflection maps (zero per-frame overhead!)
  const envMaps = {
    coral: bakeZonePMREM(pmrem, {
      zenith: 0x1aa8d6,
      mid: 0x14779e,
      horizon: 0x0b4c6b,
      nadir: 0x0e343a,
      sunDir: ENV_CONFIG.sunCoral,
      sunCol: 0xfff5d6,
      sunPow: 24.0,
      sunInt: 2.6,
      accentDir: new THREE.Vector3(-0.6, 0.25, -0.7),
      accentCol: 0x45e8ff,
      accentInt: 0.7,
      stripCol: 0xdffbff,
      stripInt: 1.4
    }),
    kelp: bakeZonePMREM(pmrem, {
      zenith: 0x10665c,
      mid: 0x07403d,
      horizon: 0x042829,
      nadir: 0x021213,
      sunDir: ENV_CONFIG.sunKelp,
      sunCol: 0x9ef5d4,
      sunPow: 20.0,
      sunInt: 1.35,
      accentDir: new THREE.Vector3(-0.7, 0.1, 0.5),
      accentCol: 0x1f9e7a,
      accentInt: 0.42,
      stripCol: 0x7ae6be,
      stripInt: 0.88
    }),
    vents: bakeZonePMREM(pmrem, {
      zenith: 0x0e2130,
      mid: 0x18131a,
      horizon: 0x29130f,
      nadir: 0xb83e0e,
      sunDir: ENV_CONFIG.sunVents,
      sunCol: 0x5ca0cc,
      sunPow: 10.0,
      sunInt: 0.75,
      accentDir: new THREE.Vector3(0.0, -0.92, 0.3),
      accentCol: 0xff6e24,
      accentInt: 1.9,
      stripCol: 0xff9a52,
      stripInt: 1.2
    }),
    leviathan: bakeZonePMREM(pmrem, {
      zenith: 0x03081a,
      mid: 0x030612,
      horizon: 0x070d28,
      nadir: 0x010106,
      sunDir: ENV_CONFIG.sunLeviathan,
      sunCol: 0x2cd8ff,
      sunPow: 14.0,
      sunInt: 1.05,
      accentDir: new THREE.Vector3(0.75, -0.08, 0.45),
      accentCol: 0x8042f5,
      accentInt: 0.95,
      stripCol: 0x45dcff,
      stripInt: 0.85
    }),
    harbor: bakeZonePMREM(pmrem, {
      zenith: 0x081642,
      mid: 0x3d244a,
      horizon: 0xd66428,
      nadir: 0x241724,
      sunDir: ENV_CONFIG.sunHarbor,
      sunCol: 0xffb35c,
      sunPow: 46.0,
      sunInt: 3.0,
      accentDir: new THREE.Vector3(-0.65, 0.14, -0.6),
      accentCol: 0x4a6db8,
      accentInt: 0.72,
      stripCol: 0xffbb72,
      stripInt: 1.35
    })
  };
  pmrem.dispose();

  // Default returned envMap is the crisp golden-hour sky PMREM
  const envMap = envMaps.harbor;
  scene.environment = envMaps.coral;
  scene.environmentIntensity = 0.85;

  // Background color & exponential fog matched smoothly per biome
  const bgColor = new THREE.Color(0x074d6c);
  scene.background = bgColor;
  const fog = new THREE.FogExp2(0x074d6c, ENV_CONFIG.fog.coral.density);
  scene.fog = fog;

  // Full-sphere atmospheric & underwater sky dome
  const domeGeo = new THREE.SphereGeometry(11500, 64, 36);
  const domeMat = buildSkyDomeMaterial();
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.name = 'abyssal_sky_dome';
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  scene.add(dome);

  // Volumetric underwater god-rays & subtle caustic web
  const godRays = createGodRays(seed);
  scene.add(godRays.group);

  const caustics = createCausticsField();
  scene.add(caustics.group);

  // Live exported sun direction vector mutated smoothly in update(t, camPos, trainFrame)
  const sunDirection = ENV_CONFIG.sunCoral.clone();

  // Scratch color buffers for zero-allocation update()
  const _fogCol = new THREE.Color();
  const _zenCol = new THREE.Color();
  const _horCol = new THREE.Color();
  const _nadCol = new THREE.Color();
  const _glowCol = new THREE.Color();
  const _rayCol = new THREE.Color();
  const _scratchCol = new THREE.Color();

  // Fixed zone sky palette definitions
  const ZPAL = {
    coral:     { zen: 0x169cc2, hor: 0x064869, nad: 0x021a2a, glow: 0x5ceeff, ray: 0x86f4ff, envInt: 0.82 },
    kelp:      { zen: 0x0a5d55, hor: 0x032629, nad: 0x011113, glow: 0x2fd0a6, ray: 0x4ee2ba, envInt: 0.56 },
    vents:     { zen: 0x081520, hor: 0x190c0a, nad: 0x220803, glow: 0xff6220, ray: 0xff924a, envInt: 0.65 },
    leviathan: { zen: 0x040b22, hor: 0x020512, nad: 0x010106, glow: 0x25d8ff, ray: 0x3dd2ff, envInt: 0.40 },
    ascent:    { zen: 0x32b0d8, hor: 0x094263, nad: 0x021524, glow: 0xffbe68, ray: 0xffda98, envInt: 0.86 },
    harbor:    { zen: 0x081642, hor: 0xe0823f, nad: 0x1e1626, glow: 0xffa44c, ray: 0xffc676, envInt: 0.84 }
  };

  function blendColorWeighted(out, key, w) {
    out.setRGB(0, 0, 0);
    const addHex = (hex, wt) => {
      if (wt <= 1e-4) return;
      _scratchCol.setHex(hex);
      out.r += _scratchCol.r * wt;
      out.g += _scratchCol.g * wt;
      out.b += _scratchCol.b * wt;
    };
    addHex(ZPAL.coral[key], w.coral);
    addHex(ZPAL.kelp[key], w.kelp);
    addHex(ZPAL.vents[key], w.vents);
    addHex(ZPAL.leviathan[key], w.leviathan);
    addHex(ZPAL.ascent[key], w.ascent);
  }

  function update(t, camPos, trainFrame) {
    const f = trainFrame || (track ? track.getFrame(track.trainS(t)) : null);
    const s = f ? f.s : clamp01(t / 45.0);
    const camY = camPos ? camPos.y : (f ? f.pos.y : -30);

    const w = sampleZoneWeights(s, camY);

    // Keep dome centered around camera so sky never clips
    if (camPos) dome.position.copy(camPos);
    else if (f) dome.position.copy(f.pos);

    // Smooth sun direction transition: high sunlit shafts underwater -> blazing low golden sunset above Y = 0
    _tmpVec.set(0, 0, 0)
      .addScaledVector(ENV_CONFIG.sunCoral, w.coral)
      .addScaledVector(ENV_CONFIG.sunKelp, w.kelp)
      .addScaledVector(ENV_CONFIG.sunVents, w.vents)
      .addScaledVector(ENV_CONFIG.sunLeviathan, w.leviathan)
      .addScaledVector(ENV_CONFIG.sunHarbor, w.ascent * 0.65);
    _tmpVec2.set(0.32, 0.78, 0.54).multiplyScalar(w.ascent * 0.35);
    _tmpVec.add(_tmpVec2);
    if (_tmpVec.lengthSq() < 1e-6) _tmpVec.copy(ENV_CONFIG.sunCoral);
    _tmpVec.normalize();
    sunDirection.copy(_tmpVec).lerp(ENV_CONFIG.sunHarbor, w.aboveMix).normalize();

    // Fog color & density driven smoothly by zone + breach height
    _fogCol.setRGB(0, 0, 0);
    const addFog = (fc, wt) => {
      _fogCol.r += fc.r * wt;
      _fogCol.g += fc.g * wt;
      _fogCol.b += fc.b * wt;
    };
    addFog(ENV_CONFIG.fog.coral.color, w.coral);
    addFog(ENV_CONFIG.fog.kelp.color, w.kelp);
    addFog(ENV_CONFIG.fog.vents.color, w.vents);
    addFog(ENV_CONFIG.fog.leviathan.color, w.leviathan);
    addFog(ENV_CONFIG.fog.breach.color, w.ascent);
    _fogCol.lerp(ENV_CONFIG.fog.harbor.color, w.aboveMix);

    let fogDensity =
      ENV_CONFIG.fog.coral.density * w.coral +
      ENV_CONFIG.fog.kelp.density * w.kelp +
      ENV_CONFIG.fog.vents.density * w.vents +
      ENV_CONFIG.fog.leviathan.density * w.leviathan +
      ENV_CONFIG.fog.breach.density * w.ascent;
    // Slight clarity lift as ascending train approaches ocean ceiling
    if (w.ascent > 0.05 && camY < 0) {
      fogDensity = lerp(fogDensity, 0.00085, smoothstep(-100, -4, camY) * w.ascent);
    }
    fogDensity = lerp(fogDensity, ENV_CONFIG.fog.harbor.density, w.aboveMix);

    fog.color.copy(_fogCol);
    fog.density = fogDensity;
    bgColor.copy(_fogCol);

    // Update sky/water dome uniforms
    blendColorWeighted(_zenCol, 'zen', w);
    blendColorWeighted(_horCol, 'hor', w);
    blendColorWeighted(_nadCol, 'nad', w);
    blendColorWeighted(_glowCol, 'glow', w);
    blendColorWeighted(_rayCol, 'ray', w);

    domeMat.uniforms.uTime.value = t;
    domeMat.uniforms.uSunDir.value.copy(sunDirection);
    domeMat.uniforms.uAboveMix.value = w.aboveMix;
    domeMat.uniforms.uZenithColor.value.copy(_zenCol);
    domeMat.uniforms.uHorizonColor.value.copy(_horCol);
    domeMat.uniforms.uNadirColor.value.copy(_nadCol);
    domeMat.uniforms.uGlowColor.value.copy(_glowCol);
    domeMat.uniforms.uGlowStrength.value = 0.55 * w.coral + 0.36 * w.kelp + 0.25 * w.vents + 0.14 * w.leviathan + 0.85 * w.ascent;
    domeMat.uniforms.uSnellStrength.value = clamp01(w.coral * 1.0 + w.kelp * 0.58 + w.ascent * smoothstep(-190, -5, camY));
    domeMat.uniforms.uVolcanicGlow.value = w.vents;
    domeMat.uniforms.uBioRim.value = w.leviathan;
    domeMat.uniforms.uCamDepth.value = Math.max(0, -camY);

    // Deterministic biome PMREM swap (matches titanium & glass reflections to each world)
    if (w.aboveMix > 0.48) {
      scene.environment = envMaps.harbor;
    } else if (w.coral >= w.kelp && w.coral >= w.vents && w.coral >= w.leviathan && w.coral >= w.ascent) {
      scene.environment = envMaps.coral;
    } else if (w.kelp >= w.vents && w.kelp >= w.leviathan && w.kelp >= w.ascent) {
      scene.environment = envMaps.kelp;
    } else if (w.vents >= w.leviathan && w.vents >= w.ascent) {
      scene.environment = envMaps.vents;
    } else if (w.ascent > w.leviathan) {
      scene.environment = envMaps.coral;
    } else {
      scene.environment = envMaps.leviathan;
    }

    const targetEnvInt =
      ZPAL.coral.envInt * w.coral +
      ZPAL.kelp.envInt * w.kelp +
      ZPAL.vents.envInt * w.vents +
      ZPAL.leviathan.envInt * w.leviathan +
      ZPAL.ascent.envInt * w.ascent;
    scene.environmentIntensity = lerp(targetEnvInt, ZPAL.harbor.envInt, w.aboveMix);

    // Volumetric underwater god-rays (Coral, Kelp, and upward Breach ascent only)
    const rayIntensity = (0.21 * w.coral + 0.135 * w.kelp + 0.22 * w.ascent * smoothstep(-150, -8, camY)) * (1.0 - w.aboveMix);
    godRays.update(t, camPos || (f ? f.pos : _tmpVec.set(0, -30, 0)), sunDirection, _rayCol, rayIntensity);

    // Subtle animated underwater caustic veil on corridor floor/ceiling
    const causticStrength = (0.26 * w.coral + 0.10 * w.kelp + 0.15 * w.ascent * smoothstep(-95, -5, camY)) * (1.0 - w.aboveMix);
    caustics.update(t, f, _rayCol, causticStrength);
  }

  // Initialize state at t = 0 cleanly
  const initFrame = track ? track.getFrame(track.trainS(0)) : null;
  update(0, initFrame ? initFrame.pos : new THREE.Vector3(0, -30, 0), initFrame);

  return {
    update,
    sunDirection,
    envMap,
    envMaps
  };
}
