import * as THREE from 'three';

const NOISE_GLSL = /* glsl */`
float vHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 vHash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(vHash21(i + vec2(0.0, 0.0)), vHash21(i + vec2(1.0, 0.0)), u.x),
    mix(vHash21(i + vec2(0.0, 1.0)), vHash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float vFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vNoise(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

// Returns vec2(edgeDistance, cellId) for crisp tectonic cooling magma cracks
vec2 vVoronoiEdge(vec2 x, float phase) {
  vec2 n = floor(x);
  vec2 f = fract(x);

  vec2 mg, mr;
  float md = 8.0;
  float cid = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = vHash22(n + g);
      o = 0.5 + 0.42 * sin(phase + 6.28318 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md) {
        md = d;
        mr = r;
        mg = g;
        cid = o.x;
      }
    }
  }

  md = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = mg + vec2(float(i), float(j));
      vec2 o = vHash22(n + g);
      o = 0.5 + 0.42 * sin(phase + 6.28318 * o);
      vec2 r = g + o - f;
      if (dot(mr - r, mr - r) > 0.0001) {
        md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
      }
    }
  }
  return vec2(md, cid);
}

// Blackbody-inspired molten lava ramp in linear HDR space (deep crimson-orange, bloom-safe!)
vec3 magmaRamp(float heat) {
  float h = clamp(heat, 0.0, 1.35);
  vec3 c0 = vec3(0.03, 0.004, 0.002);
  vec3 c1 = vec3(0.55, 0.045, 0.004);
  vec3 c2 = vec3(1.18, 0.24, 0.015);
  vec3 c3 = vec3(1.68, 0.72, 0.07);
  vec3 c4 = vec3(2.15, 1.35, 0.34);
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.36, h));
  col = mix(col, c2, smoothstep(0.34, 0.66, h));
  col = mix(col, c3, smoothstep(0.64, 0.96, h));
  col = mix(col, c4, smoothstep(0.96, 1.30, h));
  return col;
}
`;

/**
 * Custom obsidian & fractured basalt rift trench + towering cliffs material
 * with triplanar rock detail, glowing animated fissure veins, and analytic
 * warm orange volcanic underglow bounce + cool abyssal top sheen.
 */
export function createTerrainMaterial(textures, sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: sharedUniforms.uTime,
        uBasaltMap: { value: textures.basaltMap },
        uBasaltNormal: { value: textures.basaltNormal },
        uBasaltRough: { value: textures.basaltRough },
        uZoneFade: { value: 1.0 }
      }
    ]),
    fog: true,
    vertexShader: /* glsl */`
      attribute float aMagma;
      attribute float aHeightRel;
      attribute float aAbsR;
      attribute float aRiftS;
      attribute float aEndFade;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vMagma;
      varying float vHeightRel;
      varying float vAbsR;
      varying float vRiftS;
      varying float vEndFade;
      #include <fog_pars_vertex>

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vMagma = aMagma;
        vHeightRel = aHeightRel;
        vAbsR = aAbsR;
        vRiftS = aRiftS;
        vEndFade = aEndFade;

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform sampler2D uBasaltMap;
      uniform sampler2D uBasaltNormal;
      uniform sampler2D uBasaltRough;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vMagma;
      varying float vHeightRel;
      varying float vAbsR;
      varying float vRiftS;
      varying float vEndFade;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}

      void main() {
        vec3 N0 = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Triplanar weights (crisp on steep rift cliffs & horizontal ledges alike)
        vec3 blend = pow(abs(N0), vec3(4.0));
        blend /= (blend.x + blend.y + blend.z + 1e-5);

        float scale = 0.042;
        float scaleFine = 0.13;
        vec2 uvX = vWorldPos.zy * scale;
        vec2 uvY = vWorldPos.xz * scale;
        vec2 uvZ = vWorldPos.xy * scale;

        vec3 albX = texture2D(uBasaltMap, uvX).rgb;
        vec3 albY = texture2D(uBasaltMap, uvY).rgb;
        vec3 albZ = texture2D(uBasaltMap, uvZ).rgb;
        vec3 albedo = albX * blend.x + albY * blend.y + albZ * blend.z;

        // Add subtle macro strata bands along vertical cliffs
        float strata = vFbm(vec2(vWorldPos.z * 0.015 + vWorldPos.x * 0.012, vHeightRel * 0.085));
        albedo *= (0.72 + strata * 0.62);

        // Fine secondary detail break-up
        float det = vNoise(vWorldPos.xz * scaleFine + vWorldPos.y * 0.08);
        albedo *= (0.85 + 0.30 * det);

        float rough = (
          texture2D(uBasaltRough, uvX).g * blend.x +
          texture2D(uBasaltRough, uvY).g * blend.y +
          texture2D(uBasaltRough, uvZ).g * blend.z
        );

        // Triplanar tangent-free normal perturbation
        vec3 nX = texture2D(uBasaltNormal, uvX).rgb * 2.0 - 1.0;
        vec3 nY = texture2D(uBasaltNormal, uvY).rgb * 2.0 - 1.0;
        vec3 nZ = texture2D(uBasaltNormal, uvZ).rgb * 2.0 - 1.0;
        float nStr = 0.68;
        vec3 N = normalize(
          N0 +
          vec3(0.0, nX.y, nX.x) * (blend.x * nStr) +
          vec3(nY.x, 0.0, nY.y) * (blend.y * nStr) +
          vec3(nZ.x, nZ.y, 0.0) * (blend.z * nStr)
        );

        // Obsidian sheen: dark blue-black wet glass crevices + slight iron oxide warmth near rift
        float sulfMask = smoothstep(0.05, 0.55, vMagma) * smoothstep(0.55, 0.85, strata);
        albedo = mix(albedo, vec3(0.24, 0.14, 0.04), sulfMask * 0.35);

        // Analytic lighting: deep-sea cool indigo-teal skylight + fierce warm volcanic magma bounce from below
        vec3 abyssDir = normalize(vec3(-0.22, 0.94, -0.26));
        float coolDiff = max(0.0, dot(N, abyssDir));
        float cliffElev = smoothstep(10.0, 150.0, vHeightRel + 26.0);
        vec3 coolCol = mix(vec3(0.055, 0.13, 0.18), vec3(0.09, 0.20, 0.30), cliffElev) * (0.45 + 0.85 * coolDiff);

        // Volcanic underglow radiates warmly onto flanking cliffs so canyon relief reads crisply
        float riftProx = exp(-vAbsR * 0.0088) * exp(-max(0.0, vHeightRel + 24.0) * 0.0062);
        float sideFacing = clamp(0.42 + 0.58 * (1.0 - max(0.0, N.y)), 0.0, 1.0);
        float strataGlow = 0.64 + 0.42 * strata;
        float pulse = 0.89 + 0.11 * sin(uTime * 0.85 + vRiftS * 16.0);
        float magBounce = (0.28 + 2.05 * riftProx) * sideFacing * strataGlow * pulse * vEndFade;
        vec3 warmFill = vec3(1.18, 0.30, 0.05) * magBounce;

        // Wet obsidian Fresnel + specular highlights from magma & overhead abyss
        float ndotv = max(0.001, dot(N, V));
        float fres = pow(1.0 - ndotv, 3.8);
        vec3 Hcool = normalize(abyssDir + V);
        float specPow = mix(84.0, 14.0, rough);
        float specCool = pow(max(0.0, dot(N, Hcool)), specPow) * (1.0 - rough) * 0.52;

        // Magma bounce specular coming from below
        vec3 magDir = normalize(vec3(0.0, -0.78, 0.15));
        vec3 Hmag = normalize(magDir + V);
        float specMag = pow(max(0.0, dot(N, Hmag)), mix(36.0, 10.0, rough)) * (1.0 - rough) * riftProx * 1.15 * vEndFade;

        vec3 color = albedo * (coolCol + warmFill + vec3(0.025, 0.032, 0.046));
        color += vec3(0.11, 0.25, 0.38) * (specCool + fres * 0.16);
        color += vec3(1.25, 0.36, 0.07) * (specMag + fres * riftProx * 0.22 * sideFacing);

        // Glowing tectonic magma cracks embedded directly in the floor & lower rift lips
        float crackStrength = vMagma * vEndFade;
        if (crackStrength > 0.04) {
          vec2 mp = vWorldPos.xz * 0.078 + vec2(0.0, -uTime * 0.014);
          float warp = vFbm(mp * 0.85 + vec2(uTime * 0.016, 0.0));
          float warp2 = vFbm(mp * 1.75 - vec2(0.0, uTime * 0.02));
          vec2 vor = vVoronoiEdge(mp + vec2(warp - 0.5, warp2 - 0.5) * 1.15, uTime * 0.18);
          vec2 vor2 = vVoronoiEdge(mp * 2.15 - vec2(warp * 0.7), uTime * 0.25 + 2.1);

          float mainCrack = 1.0 - smoothstep(0.006, 0.068 + 0.042 * crackStrength, vor.x);
          float subCrack = 1.0 - smoothstep(0.004, 0.036 + 0.020 * crackStrength, vor2.x);
          float crustPool = smoothstep(0.30, 0.72, warp);
          float breath = 0.85 + 0.15 * sin(uTime * 1.05 + vor.y * 6.28 + vRiftS * 12.0);
          float heat = (mainCrack * (0.58 + 0.42 * crackStrength) + subCrack * 0.32 * crackStrength) * (0.58 + 0.42 * crustPool) * breath;
          heat *= smoothstep(0.04, 0.30, crackStrength);
          color += magmaRamp(heat) * smoothstep(0.11, 0.34, heat) * 0.88;
        }

        // Ember hairline veins creeping up steep rift cliff bases
        float cliffVeinMask = smoothstep(0.55, 0.0, (vHeightRel + 26.0) / 56.0) * smoothstep(125.0, 28.0, vAbsR) * vEndFade;
        if (cliffVeinMask > 0.05) {
          vec2 cv = vec2(vWorldPos.z * 0.055, vHeightRel * 0.12);
          float vn = vVoronoiEdge(cv + vFbm(cv * 1.5) * 0.65, uTime * 0.10).x;
          float hairline = (1.0 - smoothstep(0.0, 0.042, vn)) * cliffVeinMask * 0.85;
          color += magmaRamp(hairline * 1.05) * hairline * 0.78;
        }

        // Slightly softer fog attenuation on intense incandescent magma pixels so fissures shine through abyssal haze
        float lum = dot(color, vec3(0.3, 0.55, 0.15));
        gl_FragColor = vec4(color, 1.0);
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          fogFactor *= mix(0.88, 0.38, clamp((lum - 0.35) * 0.65, 0.0, 1.0));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fogFactor, 0.0, 1.0));
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Molten magma fissure river surface directly inside the abyssal trench cracks.
 */
export function createMagmaRiverMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: sharedUniforms.uTime
      }
    ]),
    fog: true,
    vertexShader: /* glsl */`
      attribute float aHeatBias;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vHeatBias;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        vHeatBias = aHeatBias;
        vec3 pos = position;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vHeatBias;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}

      void main() {
        // Center of fissure ribbon is hottest (vUv.x == 0.5), cooling crust near walls
        float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float centerMask = smoothstep(0.0, 0.34, edge);

        // Domain-warped flowing magma stream with wide cooling obsidian basalt crust plates!
        vec2 p = vec2(vUv.x * 3.2, vUv.y * 0.44 - uTime * 0.026);
        float w1 = vFbm(p * 1.35 + vec2(0.0, uTime * 0.022));
        float w2 = vFbm(p * 2.6 - vec2(w1 * 1.15, uTime * 0.032));
        vec2 vor = vVoronoiEdge(p * 2.1 + vec2(w1 - 0.5, w2 - 0.5) * 1.45, uTime * 0.18);
        vec2 vorFine = vVoronoiEdge(p * 4.4 - vec2(w2 - 0.5) * 0.9, uTime * 0.24 + 1.7);

        // Dominant dark cracked obsidian crust floating over narrow fiery crimson-orange molten veins
        float crustPlate = smoothstep(0.035, 0.22, vor.x) * (0.58 + 0.42 * w2);
        float mainCrack = 1.0 - smoothstep(0.012, 0.135, vor.x);
        float fineCrack = (1.0 - smoothstep(0.008, 0.065, vorFine.x)) * 0.45;
        float poolHeat = pow(centerMask, 1.9) * (0.18 + 0.46 * w1) * (1.0 - crustPlate * 0.85);

        float pulse = 0.87 + 0.13 * sin(uTime * 0.95 + vor.y * 6.283 + vUv.y * 0.22);
        float heat = (mainCrack * 0.92 + fineCrack * 0.65 + poolHeat * 0.85) * vHeatBias * pulse * smoothstep(0.0, 0.24, edge);
        // Subtle glowing center ribbon thread so axial fissure reads boldly from afar without whiteout
        heat += pow(max(0.0, edge), 7.0) * (0.20 + 0.26 * w2) * vHeatBias * (1.0 - crustPlate * 0.45);

        vec3 lavaCol = magmaRamp(heat);
        vec3 crustCol = vec3(0.022, 0.018, 0.024) + vec3(0.14, 0.025, 0.005) * (1.0 - crustPlate) * centerMask;
        // Edge alpha-like dark melt into canyon walls (opaque dark obsidian at sides!)
        vec3 color = mix(crustCol, lavaCol, smoothstep(0.12, 0.42, heat));
        color *= smoothstep(0.0, 0.14, edge) * 0.88 + 0.12;

        gl_FragColor = vec4(color * 0.96, 1.0);
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          fogFactor *= 0.38;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fogFactor, 0.0, 1.0));
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Rounded wet black pillow-lava basalt lobes with glowing incandescent magma cracks.
 */
export function createPillowLavaMaterial(textures, sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: sharedUniforms.uTime,
        uBasaltMap: { value: textures.basaltMap }
      }
    ]),
    fog: true,
    vertexShader: /* glsl */`
      attribute float aSeed;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vSeed;
      #include <fog_pars_vertex>

      void main() {
        vLocalPos = position;
        vSeed = aSeed;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform sampler2D uBasaltMap;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vSeed;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        vec3 alb = texture2D(uBasaltMap, vLocalPos.xz * 0.65 + vec2(vSeed * 3.1)).rgb * 0.72;
        // Organic warped cooling basalt pillow fractures (NOT uniform turtle-shell hexagons!)
        float warp = vFbm(vLocalPos.xz * 2.2 + vLocalPos.y * 1.6 + vec2(vSeed * 11.7));
        float warp2 = vFbm(vLocalPos.zy * 3.1 - vec2(vSeed * 5.3));
        vec2 cp = vLocalPos.xz * 1.45 + vec2(warp - 0.5, warp2 - 0.5) * 1.35 + vec2(vSeed * 7.3);
        vec2 vor = vVoronoiEdge(cp, uTime * 0.08 + vSeed * 6.28);
        // Cracks concentrate deeply along lower skirts/sides; glossy unbroken wet obsidian dome on top!
        float skirtMask = smoothstep(0.62, -0.35, N.y);
        float crackNoise = smoothstep(0.32, 0.78, warp);
        float crack = (1.0 - smoothstep(0.006, 0.058, vor.x)) * (0.25 + 0.75 * skirtMask) * crackNoise;
        float bottomGlow = smoothstep(0.18, -0.65, N.y);
        float pulse = 0.86 + 0.14 * sin(uTime * 0.95 + vSeed * 9.0);

        float heat = (crack * (0.58 + 0.55 * bottomGlow) + bottomGlow * 0.34 * crackNoise) * pulse;
        float fres = pow(1.0 - max(0.0, dot(N, V)), 3.0);
        vec3 color = alb * (
          vec3(0.05, 0.12, 0.17) * (0.28 + 0.72 * max(0.0, N.y)) +
          vec3(1.15, 0.28, 0.04) * (0.22 + 0.82 * bottomGlow)
        );
        color += vec3(0.14, 0.30, 0.42) * fres * 0.28 * max(0.0, N.y);
        color += vec3(1.25, 0.34, 0.06) * fres * bottomGlow * 0.32;
        color += magmaRamp(heat) * smoothstep(0.16, 0.48, heat) * 0.92;

        gl_FragColor = vec4(color, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Interlocking hexagonal columnar basalt organ-pipes & jagged obsidian monolith shards.
 */
export function createColumnarMaterial(textures, sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: sharedUniforms.uTime,
        uBasaltMap: { value: textures.basaltMap },
        uBasaltRough: { value: textures.basaltRough }
      }
    ]),
    fog: true,
    vertexShader: /* glsl */`
      attribute float aHeatBase;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalY;
      varying float vHeatBase;
      varying vec2 vUv;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        vLocalY = position.y;
        vHeatBase = aHeatBase;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform sampler2D uBasaltMap;
      uniform sampler2D uBasaltRough;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalY;
      varying float vHeatBase;
      varying vec2 vUv;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        vec2 rockUv = vec2(vUv.x * 1.4, vUv.y * 2.2) + vWorldPos.xz * 0.025;
        vec3 alb = texture2D(uBasaltMap, rockUv).rgb * 0.92;
        float rough = texture2D(uBasaltRough, rockUv).g;

        // Sharp cool skylight glint on flat hex column caps vs warm orange bounce up lower column shafts
        vec3 topDir = normalize(vec3(-0.2, 0.94, -0.25));
        float topDiff = max(0.0, dot(N, topDir));
        float baseGlow = smoothstep(0.75, 0.0, vLocalY) * vHeatBase;
        float pulse = 0.88 + 0.12 * sin(uTime * 0.9 + vWorldPos.z * 0.06);
        float sideLow = (1.0 - max(0.0, N.y)) * 0.78 + 0.22;

        vec3 color = alb * (
          vec3(0.04, 0.09, 0.13) * (0.25 + 0.78 * topDiff) +
          vec3(1.38, 0.34, 0.05) * (0.14 + 1.25 * baseGlow * sideLow) * pulse
        );

        float fres = pow(1.0 - max(0.0, dot(N, V)), 3.6);
        vec3 Htop = normalize(topDir + V);
        float specTop = pow(max(0.0, dot(N, Htop)), mix(72.0, 12.0, rough)) * (1.0 - rough) * 0.36;
        vec3 Hmag = normalize(vec3(0.0, -0.82, 0.1) + V);
        float specMag = pow(max(0.0, dot(N, Hmag)), 26.0) * baseGlow * 0.95;

        color += vec3(0.09, 0.19, 0.28) * (specTop + fres * 0.14);
        color += vec3(1.45, 0.40, 0.07) * (specMag + fres * baseGlow * 0.24);

        // Glowing magma seam creeping right up the bottom 16% of columns near the rift
        float seamMask = smoothstep(0.22, 0.0, vLocalY) * vHeatBase * pulse;
        if (seamMask > 0.05) {
          float crack = 1.0 - smoothstep(0.02, 0.16, vNoise(vec2(vUv.x * 12.0, vLocalY * 18.0 + vWorldPos.x * 0.2)));
          color += magmaRamp(seamMask * (0.42 + 0.78 * crack)) * seamMask * 0.72;
        }

        gl_FragColor = vec4(color, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Multi-tiered hydrothermal black-smoker sulfide chimney material with
 * mineral banding, blazing flange undersides, and molten crown rim heat.
 */
export function createChimneyMaterial(textures, sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: sharedUniforms.uTime,
        uChimneyMap: { value: textures.chimneyMap },
        uChimneyRough: { value: textures.chimneyRough }
      }
    ]),
    fog: true,
    vertexShader: /* glsl */`
      attribute float aNormH;
      attribute float aRimHeat;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying float vNormH;
      varying float vRimHeat;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        vNormH = aNormH;
        vRimHeat = aRimHeat;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform sampler2D uChimneyMap;
      uniform sampler2D uChimneyRough;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying float vNormH;
      varying float vRimHeat;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        vec2 cUv = vec2(vUv.x * 2.0, vUv.y * 2.6);
        vec3 alb = texture2D(uChimneyMap, cUv).rgb;
        float rough = texture2D(uChimneyRough, cUv).g;

        // Top cool soot/ocean fill vs fierce magma underglow below + craggy soot-broken crown rim heat
        vec3 abyssDir = normalize(vec3(-0.22, 0.94, -0.24));
        float coolDiff = max(0.0, dot(N, abyssDir));
        float baseGlow = smoothstep(0.55, 0.0, vNormH);
        float underFlange = smoothstep(0.22, -0.62, N.y);
        float sootBreak = 0.42 + 0.58 * vFbm(vec2(vUv.x * 7.0, vUv.y * 9.0 + vWorldPos.x * 0.05));
        float topRim = smoothstep(0.84, 1.0, vNormH) * (0.55 + 0.45 * max(0.0, N.y)) * sootBreak;
        float pulse = 0.86 + 0.14 * sin(uTime * 1.45 + vWorldPos.z * 0.09 + vWorldPos.x * 0.07);

        // Internal mineral vent fissure glow + trapped glowing fluid under beehive flanges
        float cr = vVoronoiEdge(vec2(vUv.x * 8.0, vUv.y * 12.0), uTime * 0.18).x;
        float vein = (1.0 - smoothstep(0.008, 0.072, cr)) * (0.22 + 0.78 * max(baseGlow * 0.75, topRim * 1.25)) * sootBreak;
        float flangeGlow = underFlange * (0.45 + 0.55 * vNormH) * 0.72 * pulse;

        vec3 color = alb * (
          vec3(0.055, 0.135, 0.19) * (0.26 + 0.85 * coolDiff) +
          vec3(1.38, 0.36, 0.05) * (0.14 + 0.82 * baseGlow + 0.52 * topRim * vRimHeat + 0.88 * flangeGlow) * pulse
        );

        float fres = pow(1.0 - max(0.0, dot(N, V)), 3.4);
        color += vec3(0.14, 0.30, 0.40) * fres * 0.20 * max(0.0, N.y + 0.2);
        color += vec3(1.45, 0.42, 0.07) * fres * (baseGlow * 0.22 + topRim * 0.32 + underFlange * 0.34);

        // Heavy dark-soot mineral crust with fiercely glowing hairline seams & lip embers
        float heat = (vein * 0.62 + topRim * vRimHeat * 0.46 + underFlange * 0.42 * vRimHeat * sootBreak) * pulse;
        color += magmaRamp(heat) * smoothstep(0.24, 0.68, heat) * 0.82;

        // Soot darkening right around the upper crown collar where thick black smoke pours out
        float sootRing = smoothstep(0.76, 0.96, vNormH) * (1.0 - underFlange) * (1.0 - smoothstep(0.95, 1.0, vNormH));
        color = mix(color, color * 0.38 + vec3(0.18, 0.04, 0.008), sootRing * 0.68);

        gl_FragColor = vec4(color, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Superheated glowing mineral throat inside every hydrothermal black smoker crown.
 */
export function createVentGlowMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: sharedUniforms.uTime }
    ]),
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        vSeed = aSeed;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        float n = vFbm(c * 2.6 + vec2(vSeed * 9.0, -uTime * 1.2));
        float pulse = 0.86 + 0.14 * sin(uTime * 2.1 + vSeed * 19.0);
        float heat = (1.15 - r * 0.85) * (0.72 + 0.58 * n) * pulse;
        vec3 col = magmaRamp(heat) * 1.55;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Billowing animated volumetric black-smoker plumes (1 InstancedMesh, camera-aligned).
 * Lit blazing molten-orange from below near the chimney orifice, rising into dark
 * rolling charcoal-soot cumulus billows with burnt-orange underside rim light.
 */
export function createPlumeMaterial(textures, sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: sharedUniforms.uTime,
        uSmokeTex: { value: textures.smokeTex }
      }
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */`
      attribute vec3 aOrigin;
      attribute vec4 aParams; // x: phaseOffset, y: speed, z: maxRise, w: baseScale
      attribute vec2 aDrift;  // x: driftX, y: driftZ

      uniform float uTime;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      varying float vRoll;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        float phase = aParams.x;
        float speed = aParams.y;
        float maxRise = aParams.z;
        float baseScale = aParams.w;

        float age = fract(uTime * speed + phase);
        vAge = age;
        vSeed = phase;

        // Buoyant fast launch narrowing near orifice, dramatic billowing expansion upward
        float rise = pow(age, 0.86) * maxRise;
        float swirlAng = phase * 18.0 + uTime * 0.55 + age * 4.5;
        float swirlRad = (0.4 + age * 3.8) * baseScale * 0.42;
        vec3 offset = vec3(
          cos(swirlAng) * swirlRad + aDrift.x * age * age * 1.15,
          rise,
          sin(swirlAng) * swirlRad + aDrift.y * age * age * 1.15
        );
        vec3 center = aOrigin + offset;

        // Puff size expands steeply like real underwater hydrothermal plumes
        float size = baseScale * (1.25 + pow(age, 0.72) * 5.2);
        float rot = (phase * 6.28318) + (fract(phase * 13.7) - 0.5) * age * 2.4;
        vRoll = rot;
        float cs = cos(rot);
        float sn = sin(rot);
        vec2 lp = vec2(
          position.x * cs - position.y * sn,
          position.x * sn + position.y * cs
        ) * size;

        // Camera-aligned billboard in view space for lush volumetric overlap
        vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
        mvCenter.xy += lp;
        vec4 mvPosition = mvCenter;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform sampler2D uSmokeTex;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      varying float vRoll;
      #include <fog_pars_fragment>

      void main() {
        vec4 tex = texture2D(uSmokeTex, vUv);
        float billow = tex.r;
        float ridge = tex.g;
        float fine = tex.b;
        float mask = tex.a;
        if (mask < 0.015) discard;

        // Rotate uv back to screen-up direction so "bottom of puff" always catches orange glow from chimney below!
        vec2 centered = vUv - 0.5;
        float cs = cos(-vRoll);
        float sn = sin(-vRoll);
        float screenY = centered.x * sn + centered.y * cs; // -0.5 bottom .. +0.5 top

        // Smooth fade-in at throat & billowing erosion dissolution high overhead
        float fadeIn = smoothstep(0.0, 0.055, vAge);
        float erode = smoothstep(0.62, 1.0, vAge) * (1.0 - fine * 0.65);
        float fadeOut = 1.0 - smoothstep(0.68, 1.0, vAge);
        float alpha = mask * fadeIn * fadeOut * (1.0 - erode * 0.68) * mix(0.94, 0.48, vAge);
        if (alpha < 0.015) discard;

        // Under-lighting strictly stronger on the bottom face of each billow & right above the mouth
        float bottomFace = smoothstep(0.24, -0.36, screenY);
        float topFace = smoothstep(-0.18, 0.42, screenY);
        float mouthHeat = exp(-vAge * 6.5);
        float lowerPlumeGlow = exp(-vAge * 2.8) * bottomFace * (0.40 + 0.72 * ridge);
        float pulse = 0.89 + 0.11 * sin(uTime * 1.35 + vSeed * 25.0);

        // Thick soot-black volcanic ash base with subtle deep-sea blue-slate skylight rim on topside
        vec3 soot = vec3(0.015, 0.014, 0.019) + vec3(0.045, 0.068, 0.10) * topFace * (0.30 + 0.70 * billow);
        // Fiery molten-orange inner core & rim bounce from below (deep smoky orange, bloom-safe!)
        vec3 fireGlow = vec3(1.65, 0.36, 0.03) * mouthHeat * (0.52 + 0.68 * (1.0 - abs(centered.x) * 1.5)) * (0.45 + 0.55 * bottomFace);
        vec3 rimOrange = vec3(1.12, 0.23, 0.02) * lowerPlumeGlow * 1.05;
        vec3 upperWarm = vec3(0.38, 0.09, 0.015) * bottomFace * (1.0 - vAge) * 0.48 * ridge;

        vec3 color = soot + (fireGlow + rimOrange + upperWarm) * pulse;

        gl_FragColor = vec4(color, alpha);
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          // Preserve glowing orange fire inside smoke through thick abyssal fog
          float glowKeep = clamp(mouthHeat * 0.75 + lowerPlumeGlow * 0.4, 0.0, 0.75);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor * (1.0 - glowKeep));
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Soft additive volcanic glow curtains rising out of the axial magma fissure
 * right underneath the glass tunnel, bathing the tunnel underside in fiery mist.
 */
export function createGlowCurtainMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aIntensity;
      varying vec2 vUv;
      varying float vIntensity;
      void main() {
        vUv = uv;
        vIntensity = aIntensity;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying float vIntensity;
      ${NOISE_GLSL}

      void main() {
        // Soft volcanic heat-haze rising off magma (rich orange-red, never blinding white!)
        float vert = pow(max(0.0, 1.0 - vUv.y), 2.35) * smoothstep(0.0, 0.18, vUv.y);
        float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float wave = vFbm(vec2(vUv.x * 16.0, vUv.y * 2.4 - uTime * 0.28));
        float wave2 = vFbm(vec2(vUv.x * 32.0 + 4.2, vUv.y * 3.8 - uTime * 0.42));
        float alpha = vert * ends * (0.42 + 0.58 * wave * 0.65 + 0.35 * wave2) * vIntensity * 0.15;
        if (alpha < 0.004) discard;
        vec3 col = mix(vec3(1.15, 0.16, 0.01), vec3(1.55, 0.52, 0.06), pow(max(0.0, 1.0 - vUv.y), 1.9));
        gl_FragColor = vec4(col * alpha, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Shimmering rising thermal bubbles streaming around vents and warm magma cracks.
 */
export function createBubbleMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: sharedUniforms.uTime }
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aParams; // x: phase, y: speed, z: riseHeight, w: size
      uniform float uTime;
      varying float vAlpha;
      varying float vHeat;
      #include <fog_pars_vertex>

      void main() {
        float age = fract(uTime * aParams.y + aParams.x);
        float rise = age * aParams.z;
        float wobX = sin(uTime * 2.8 + aParams.x * 41.0 + rise * 0.35) * (0.35 + age * 1.15);
        float wobZ = cos(uTime * 2.4 + aParams.x * 29.0 + rise * 0.30) * (0.35 + age * 1.15);
        vec3 pos = position + vec3(wobX, rise, wobZ);

        vAlpha = smoothstep(0.0, 0.10, age) * (1.0 - smoothstep(0.76, 1.0, age));
        vHeat = exp(-age * 2.2);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp((aParams.w * 280.0) / max(4.0, -mvPosition.z), 1.5, 18.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      varying float vAlpha;
      varying float vHeat;
      #include <fog_pars_fragment>

      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;

        // Hollow iridescent bubble rim + tiny specular highlight dot on upper-right
        float rim = smoothstep(0.45, 0.90, r) * (1.0 - smoothstep(0.90, 1.0, r));
        float spec = exp(-dot(c - vec2(0.32, -0.34), c - vec2(0.32, -0.34)) * 22.0);
        float fill = (1.0 - r * r) * 0.18;

        vec3 coolTint = vec3(0.45, 0.85, 1.05);
        vec3 warmTint = vec3(1.85, 0.78, 0.24);
        vec3 col = mix(coolTint, warmTint, vHeat * 0.78) * (rim * 1.1 + fill) + vec3(1.8, 1.4, 1.1) * spec * 0.95;

        float a = (rim + spec * 0.8 + fill) * vAlpha * 0.65;
        gl_FragColor = vec4(col * a, a);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Glowing volcanic embers & incandescent mineral ash drifting up from fissures & chimneys.
 */
export function createSparkMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: sharedUniforms.uTime }
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aParams; // x: phase, y: speed, z: riseHeight, w: size
      uniform float uTime;
      varying float vAlpha;
      varying float vHot;
      #include <fog_pars_vertex>

      void main() {
        float age = fract(uTime * aParams.y + aParams.x);
        float rise = age * aParams.z;
        float swayX = sin(uTime * 1.7 + aParams.x * 63.0 + rise * 0.14) * (0.9 + age * 4.2);
        float swayZ = cos(uTime * 1.4 + aParams.x * 47.0 + rise * 0.12) * (0.9 + age * 4.2);
        vec3 pos = position + vec3(swayX, rise, swayZ);

        vAlpha = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.65, 1.0, age));
        vHot = 0.55 + 0.45 * sin(uTime * 3.8 + aParams.x * 89.0);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp((aParams.w * 260.0) / max(3.5, -mvPosition.z), 1.4, 15.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      varying float vAlpha;
      varying float vHot;
      #include <fog_pars_fragment>

      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float d2 = dot(c, c);
        if (d2 > 1.0) discard;
        float core = exp(-d2 * 4.8);
        vec3 col = mix(vec3(2.2, 0.42, 0.04), vec3(3.4, 2.05, 0.65), core * vHot);
        float a = core * vAlpha * 0.9;
        gl_FragColor = vec4(col * a, a);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Giant hydrothermal tube worm white chitin stalks with subtle thermal current sway.
 */
export function createTubeWormStalkMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: sharedUniforms.uTime }
    ]),
    fog: true,
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vH;
      #include <fog_pars_vertex>

      void main() {
        vH = clamp(position.y / 2.2, 0.0, 1.0);
        vec3 pos = position;
        float sway = vH * vH;
        pos.x += sin(uTime * 1.45 + aSeed * 19.0) * 0.14 * sway;
        pos.z += cos(uTime * 1.2 + aSeed * 13.0) * 0.10 * sway;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vH;
      #include <fog_pars_fragment>

      void main() {
        vec3 N = normalize(vNormal);
        float seg = 0.86 + 0.14 * sin(vH * 34.0);
        vec3 base = mix(vec3(0.42, 0.36, 0.28), vec3(0.86, 0.83, 0.74), vH) * seg;
        vec3 light = vec3(0.14, 0.26, 0.32) * (0.35 + 0.65 * max(0.0, N.y)) + vec3(1.45, 0.45, 0.09) * (0.45 + 0.55 * max(0.0, -N.y));
        gl_FragColor = vec4(base * light, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

/**
 * Giant Riftia hydrothermal tube worm crimson-scarlet feathery branchial plumes.
 */
export function createTubeWormPlumeMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: sharedUniforms.uTime }
    ]),
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime;
      varying vec3 vNormal;
      varying float vTip;
      #include <fog_pars_vertex>

      void main() {
        vTip = clamp((position.y - 2.0) / 0.85, 0.0, 1.0);
        vec3 pos = position;
        // Follow tip sway of stalk cleanly
        pos.x += sin(uTime * 1.45 + aSeed * 19.0) * 0.14;
        pos.z += cos(uTime * 1.2 + aSeed * 13.0) * 0.10;
        pos.x += sin(uTime * 3.1 + aSeed * 27.0) * 0.045 * vTip;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
        vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vNormal;
      varying float vTip;
      #include <fog_pars_fragment>

      void main() {
        vec3 N = normalize(vNormal);
        // Vivid deep hemoglobin scarlet/crimson with warm translucent glowing tip rim
        vec3 col = mix(vec3(0.32, 0.012, 0.010), vec3(0.95, 0.065, 0.025), vTip);
        float rim = 0.55 + 0.55 * abs(N.y);
        col *= rim;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
