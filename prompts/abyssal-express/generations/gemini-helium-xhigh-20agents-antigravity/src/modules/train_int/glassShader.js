import * as THREE from 'three';

/**
 * Custom interior-facing panoramic glass shader.
 * Stays ultra-transparent near normal incidence so whales, reefs, vents,
 * the Leviathan, and the sunset sky stay razor-sharp, while grazing angles
 * catch warm amber cabin-light Fresnel reflections and faint ocean caustics.
 */
export function createPanoramicGlassMaterial(reflectionTex) {
  return new THREE.ShaderMaterial({
    name: 'train_int_panoramic_glass',
    uniforms: {
      uTime: { value: 0 },
      uDepthNorm: { value: 0.2 },
      uWarmStrength: { value: 1.0 },
      uTint: { value: new THREE.Color(0x9ee8ff) },
      uWarmGlow: { value: new THREE.Color(0xffbe76) },
      uCausticColor: { value: new THREE.Color(0x45d8ff) },
      uStreakMap: { value: reflectionTex },
      uBreachFlash: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDepthNorm;
      uniform float uWarmStrength;
      uniform vec3 uTint;
      uniform vec3 uWarmGlow;
      uniform vec3 uCausticColor;
      uniform sampler2D uStreakMap;
      uniform float uBreachFlash;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(max(1e-4, 1.0 - ndv), 3.6);
        float rim = pow(max(1e-4, 1.0 - ndv), 5.4);

        vec2 sUv = vec2(vUv.x * 2.5, vUv.y * 1.0);
        float streak = texture2D(uStreakMap, sUv).r;

        float lowerHaunch = smoothstep(-0.3, -2.0, vLocalPos.y);
        vec3 cabinRefl = uWarmGlow * (0.24 + 0.50 * lowerHaunch) * uWarmStrength * (0.12 + 0.88 * fresnel);

        float causticPhase = vUv.x * 26.0 + uTime * 11.5;
        float causticBand = pow(max(0.0, sin(causticPhase + sin(vUv.y * 14.0 - uTime * 1.8) * 1.3)), 5.0);
        float causticMask = (1.0 - uDepthNorm * 0.72) * (0.30 + 0.70 * fresnel);
        vec3 caustic = uCausticColor * causticBand * causticMask * 0.18;

        vec3 edgeTint = uTint * (0.12 * fresnel + 0.44 * rim);

        float breachSheen = uBreachFlash * (0.16 + 0.36 * streak) * fresnel;
        vec3 breachCol = vec3(1.0, 0.94, 0.82) * breachSheen;

        // Subtle warm seat-row reflection ribbon near lower side sill
        float gb = (vLocalPos.y + 1.76) * 4.2;
        float ghostBand = exp(-gb * gb) * (0.12 + 0.88 * fresnel);
        vec3 ghostRefl = uWarmGlow * ghostBand * 0.22 * uWarmStrength;

        vec3 col = cabinRefl + caustic + edgeTint + ghostRefl + breachCol;
        col *= (0.86 + 0.28 * streak);

        // Ultra-clear roof zenith so whales, kelp, Leviathan, and sky pop sharply!
        float alpha = clamp(
          0.022
          + fresnel * 0.24
          + rim * 0.20
          + ghostBand * 0.10
          + causticBand * causticMask * 0.05
          + breachSheen * 0.24,
          0.018,
          0.48
        );

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
}

/**
 * Custom holographic glass HUD shader for the conductor cockpit.
 * Renders crisp CanvasTexture telemetry with faint scanlines, curved edge sheen,
 * and clean transparency so the tunnel & ocean vistas shine right behind it.
 */
export function createHoloHudMaterial(hudTexture, accentHex = 0x5beaff) {
  return new THREE.ShaderMaterial({
    name: 'train_int_holo_hud',
    uniforms: {
      uMap: { value: hudTexture },
      uTime: { value: 0 },
      uAccent: { value: new THREE.Color(accentHex) },
      uOpacity: { value: 0.94 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec3 uAccent;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float scan = 0.93 + 0.07 * sin(vUv.y * 260.0 + uTime * 3.0);
        float sw = fract(vUv.y - uTime * 0.20) * 8.5;
        float sweep = exp(-sw * sw) * 0.14;

        vec2 e = abs(vUv - 0.5) * 2.0;
        float border = smoothstep(0.90, 1.0, max(e.x, e.y));
        float paneBase = 0.10 + 0.08 * (1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))));

        vec3 rgb = tex.rgb * 1.32 * scan + uAccent * (sweep * (0.20 + tex.a) + border * 0.38 + paneBase * 0.16);
        float a = clamp(paneBase * 0.42 + tex.a * 0.94 + border * 0.44 + sweep * 0.14, 0.0, 0.96) * uOpacity;
        gl_FragColor = vec4(rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/**
 * Cinema-grade Fresnel rim-lit velvet silhouette shader for seated passengers.
 * Matte dark tailored silhouette core wrapped in soft warm cabin-amber rim bounce
 * and subtle top-down ocean/sky crown glow — zero plastic mannequin glare!
 */
export function createPassengerSilhouetteMaterial(baseHex = 0x101318) {
  return new THREE.ShaderMaterial({
    name: 'train_int_passenger_rim',
    uniforms: {
      uBaseColor: { value: new THREE.Color(baseHex) },
      uWarmRim: { value: new THREE.Color(0xffbd70) },
      uSkyRim: { value: new THREE.Color(0x6adfff) },
      uRimStrength: { value: 0.78 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uWarmRim;
      uniform vec3 uSkyRim;
      uniform float uRimStrength;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(max(1e-4, 1.0 - ndv), 2.8);
        float topMask = smoothstep(-0.25, 0.85, N.y);
        float sideWarm = smoothstep(0.55, -0.35, N.y) * 0.75 + 0.25;

        // Soft velvety fill + crisp warm/cool dual-rim contour!
        vec3 col = uBaseColor * (0.65 + 0.35 * max(0.0, N.y));
        col += uWarmRim * rim * sideWarm * 0.58 * uRimStrength;
        col += uSkyRim * rim * topMask * 0.72 * uRimStrength;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
