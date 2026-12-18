import * as THREE from 'three';

// Shared GLSL zone palette blend helper:
// s in [0, 1] maps smoothly across coral -> kelp -> vents -> leviathan -> breach -> sky
const ZONE_GLSL = /* glsl */ `
  vec3 getZoneTint(float s, float worldY) {
    vec3 cCoral  = vec3(0.32, 0.90, 1.00);
    vec3 cKelp   = vec3(0.22, 0.95, 0.72);
    vec3 cVents  = vec3(1.00, 0.56, 0.24);
    vec3 cAbyss  = vec3(0.18, 0.62, 1.00);
    vec3 cBreach = vec3(0.75, 0.94, 1.00);
    vec3 cSunset = vec3(1.00, 0.76, 0.42);

    vec3 col = mix(cCoral, cKelp, smoothstep(0.16, 0.22, s));
    col = mix(col, cVents, smoothstep(0.34, 0.40, s));
    col = mix(col, cAbyss, smoothstep(0.53, 0.59, s));
    col = mix(col, cBreach, smoothstep(0.74, 0.81, s));
    col = mix(col, cSunset, smoothstep(-10.0, 14.0, worldY));
    return col;
  }
`;

// Crystal-clear curved sapphire pressure glass shader.
// Designed for zero opaque washout: straight-through alpha ~0.025..0.055 so creatures outside
// remain razor-sharp from inside the cabin, while grazing silhouettes catch crisp Fresnel highlights,
// laminated panel seams, and zone-adaptive dancing caustics!
export function createGlassMaterial({ isOuter = true, bayLength = 16.0 } = {}) {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uTrainS: { value: 0.02 },
      uIsOuter: { value: isOuter ? 1.0 : 0.0 },
      uBayLength: { value: bayLength },
      uSunDir: { value: new THREE.Vector3(0.35, 0.86, 0.28).normalize() },
      uTint: { value: new THREE.Color(0x6bd4ff) }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: true,
    side: isOuter ? THREE.FrontSide : THREE.BackSide,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float aTrackS;
      attribute float aArcDist;
      attribute float aTheta;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vTrackS;
      varying float vArcDist;
      varying float vTheta;

      void main() {
        vTrackS = aTrackS;
        vArcDist = aArcDist;
        vTheta = aTheta;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uTrainS;
      uniform float uIsOuter;
      uniform float uBayLength;
      uniform vec3 uSunDir;
      uniform vec3 uTint;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vTrackS;
      varying float vArcDist;
      varying float vTheta;

      ${ZONE_GLSL}

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float causticPattern(vec2 p, float t) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float c1 = sin(p.x * 1.4 + t * 1.1 + sin(p.y * 1.2 - t * 0.7)) * 0.5 + 0.5;
        float c2 = sin(p.y * 1.6 - t * 0.9 + sin(p.x * 1.3 + t * 0.8)) * 0.5 + 0.5;
        float ridges = pow(max(0.0, c1 * c2), 3.6);
        return ridges;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (uIsOuter < 0.5) N = -N;
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(N, V));

        // Crisp optical Schlick Fresnel for thick sapphire acrylic (zero milky washout!)
        float fTight = pow(1.0 - ndv, 5.8);
        float fBroad = pow(1.0 - ndv, 3.4);

        // Specular sun / overhead bounce lobe
        vec3 sunDir = normalize(mix(uSunDir, normalize(vec3(0.55, 0.25, 0.78)), smoothstep(-8.0, 6.0, vWorldPos.y)));
        vec3 H = normalize(sunDir + V);
        float specSharp = pow(max(dot(N, H), 0.0), 220.0);
        float specWide  = pow(max(dot(N, H), 0.0), 42.0);

        // Secondary rim light from below-ahead (maglev rails & vent bounce)
        vec3 botDir = normalize(vec3(0.0, -1.0, 0.2));
        float botBounce = pow(max(dot(N, botDir), 0.0), 3.2) * (0.20 + 0.80 * fBroad);

        // Zone tint adapts smoothly underwater -> breach -> golden sunset sky
        vec3 zoneTint = getZoneTint(vTrackS, vWorldPos.y);
        vec3 baseSapphire = mix(vec3(0.08, 0.42, 0.68), zoneTint, 0.42);
        // Deep volcanic/trench areas stay dark jewel-sapphire instead of milky white fog!
        float deepDarken = 1.0 - 0.58 * smoothstep(190.0, 310.0, -vWorldPos.y);
        baseSapphire *= mix(0.62, 1.0, deepDarken);

        // Subtle animated water caustic glints on upper glass in sunlit zones
        float shallowMask = (1.0 - smoothstep(130.0, 240.0, -vWorldPos.y)) * step(vWorldPos.y, 0.2);
        float upperMask = smoothstep(-0.35, 0.55, N.y);
        vec2 cUv = vec2(vArcDist * 0.16, vTheta * 3.8);
        float caust = causticPattern(cUv, uTime) * shallowMask * upperMask;

        // Etched laminated sapphire panel joints (16 m bay spacing + 8 circumferential seams)
        // Gives authentic curved mega-pane engineering without blocking sightlines!
        float bayPhase = fract(vArcDist / uBayLength);
        float seamZ = max(
          1.0 - smoothstep(0.0, 0.010, bayPhase),
          1.0 - smoothstep(0.990, 1.0, bayPhase)
        );
        float panePhase = fract(vTheta * 4.0 / 3.14159265); // 8 panels around circle
        float seamC = max(
          1.0 - smoothstep(0.0, 0.008, panePhase),
          1.0 - smoothstep(0.992, 1.0, panePhase)
        );
        float seam = max(seamZ * 0.68, seamC * 0.42);
        // Subtle bevel glint next to longitudinal seams
        float bevel = smoothstep(0.022, 0.007, panePhase) * smoothstep(0.0, 0.007, panePhase);

        // Meniscus highlight right where tunnel pierces Y = 0 ocean surface!
        float waterline = exp(-pow(vWorldPos.y / 1.65, 2.0));
        float meniscusWave = sin(vTheta * 10.0 + uTime * 3.4) * 0.35 + 0.65;
        float waterBand = waterline * meniscusWave;

        // Travelling induction reflection sheen ahead of train nose
        float sDiff = vTrackS - uTrainS;
        float trainWave = exp(-pow((sDiff - 0.002) / 0.008, 2.0)) * 0.22;

        // Color synthesis (crisp jewel highlights, zero opaque washout)
        vec3 col = baseSapphire * (0.20 + 0.65 * fBroad);
        col += mix(vec3(0.45, 0.86, 1.0), zoneTint, 0.45) * fTight * (0.65 + 0.45 * deepDarken);
        col += vec3(1.0, 0.96, 0.88) * (specSharp * 1.25 + specWide * 0.09);
        col += zoneTint * caust * 0.42;
        col += mix(vec3(0.06, 0.66, 0.95), vec3(0.95, 0.36, 0.12), smoothstep(0.35, 0.42, vTrackS) * (1.0 - smoothstep(0.55, 0.60, vTrackS))) * botBounce * 0.26;
        col += mix(vec3(0.42, 0.82, 0.98), vec3(1.0, 0.84, 0.62), smoothstep(-6.0, 12.0, vWorldPos.y)) * (seam * 0.38 + bevel * 0.25);
        col += vec3(0.84, 0.96, 1.0) * waterBand * 0.65;
        col += vec3(0.24, 0.84, 1.0) * trainWave * fBroad;

        // Warm golden sky specular right above Y = 0
        float airMask = smoothstep(-2.0, 4.0, vWorldPos.y);
        col = mix(col, col * vec3(1.08, 1.01, 0.90) + vec3(0.98, 0.66, 0.34) * fTight * 0.36, airMask * 0.6);

        // Alpha tuning: razor-clear straight-through, crisp specular diamond rim at curves!
        float baseAlpha = uIsOuter > 0.5 ? 0.015 : 0.005;
        float fresAlpha = uIsOuter > 0.5 ? (fTight * 0.34 + fBroad * 0.036) : (fTight * 0.11 + fBroad * 0.010);
        float alpha = baseAlpha + fresAlpha;
        alpha += seam * (uIsOuter > 0.5 ? 0.11 : 0.055);
        alpha += specSharp * (uIsOuter > 0.5 ? 0.42 : 0.18);
        alpha += caust * (uIsOuter > 0.5 ? 0.11 : 0.045);
        alpha += waterBand * 0.28;
        alpha = clamp(alpha, 0.005, uIsOuter > 0.5 ? 0.46 : 0.20);

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `
  });
}

// Animated sequential pulsing speed chevron strip along center of maglev deck (up = -4.39 m)
export function createChevronMaterial() {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uTrainS: { value: 0.02 }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: true,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float aTrackS;
      attribute float aArcDist;
      varying float vTrackS;
      varying float vArcDist;
      varying float vAcross;
      varying vec3 vWorldPos;

      void main() {
        vTrackS = aTrackS;
        vArcDist = aArcDist;
        vAcross = uv.x * 2.0 - 1.0; // -1 .. +1 across deck centerline strip
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uTrainS;
      varying float vTrackS;
      varying float vArcDist;
      varying float vAcross;
      varying vec3 vWorldPos;

      ${ZONE_GLSL}

      void main() {
        float ax = abs(vAcross);

        // Repeating crisp forward-pointing chevrons every 7.5 m along track
        float spacing = 7.5;
        float chevronOffset = ax * 2.15;
        float phase = fract((vArcDist - chevronOffset) / spacing);
        // Smooth crisp bar shape (no harsh aliasing at grazing distances)
        float bar = smoothstep(0.18, 0.25, phase) * (1.0 - smoothstep(0.38, 0.46, phase));
        float tipMask = 1.0 - smoothstep(0.76, 0.96, ax);
        float centerSplit = smoothstep(0.0, 0.06, ax); // sharp razor groove down dead center

        // Sequential high-speed forward pulse waves rushing down the guideway
        float speedPulse = 0.55 + 0.45 * pow(sin((vArcDist * 0.26) - uTime * 11.5) * 0.5 + 0.5, 3.0);
        // Train magnetic wake burst ahead of & beneath the train
        float dTrain = vTrackS - uTrainS;
        float aheadWake = exp(-pow((dTrain - 0.008) / 0.015, 2.0));
        float underGlow = exp(-pow(dTrain / 0.012, 2.0));

        // Subtle outer edge trim line flanking the chevrons
        float trim = smoothstep(0.90, 0.95, ax) * (1.0 - smoothstep(0.97, 1.0, ax));
        float trimDash = 0.45 + 0.55 * pow(sin(vArcDist * 0.6 - uTime * 18.0) * 0.5 + 0.5, 2.0);

        float intensity = bar * tipMask * (0.45 + 0.55 * centerSplit) * (speedPulse * 1.15 + aheadWake * 1.35 + underGlow * 0.65);
        intensity += trim * (0.42 + 0.58 * trimDash) * (0.65 + aheadWake * 0.6);

        // Soft baseline glow inside chevron channel so guideway stays crisp from afar
        intensity += (1.0 - smoothstep(0.0, 0.85, ax)) * 0.04;

        // Zone tint keeps cyan-blue dominance underwater, warmer electric gold-cyan on sky viaduct
        vec3 baseCyan = vec3(0.08, 0.84, 1.00);
        vec3 hotCore = vec3(0.78, 0.98, 1.00);
        vec3 zoneCol = getZoneTint(vTrackS, vWorldPos.y);
        vec3 col = mix(baseCyan, zoneCol, 0.22);
        col = mix(col, hotCore, clamp(bar * (0.4 + 0.6 * aheadWake), 0.0, 1.0));
        // Slight warm amber-gold shift for sky-bridge elegance
        float skyMask = smoothstep(-2.0, 18.0, vWorldPos.y);
        col = mix(col, vec3(0.45, 0.92, 1.0) + vec3(0.48, 0.30, 0.06) * skyMask, skyMask * 0.45);

        gl_FragColor = vec4(col * intensity * 1.35, clamp(intensity, 0.0, 1.0));
        #include <fog_fragment>
      }
    `
  });
}

// Twin glowing cyan-blue maglev linear-motor guideway rails with traveling electromagnetic ticks
export function createMaglevRailMaterial() {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uTrainS: { value: 0.02 }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float aTrackS;
      attribute float aArcDist;
      varying float vTrackS;
      varying float vArcDist;
      varying vec3 vWorldPos;

      void main() {
        vTrackS = aTrackS;
        vArcDist = aArcDist;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uTrainS;
      varying float vTrackS;
      varying float vArcDist;
      varying vec3 vWorldPos;

      void main() {
        float coil = 0.65 + 0.35 * sin(vArcDist * 2.2 - uTime * 16.0);
        float pulse = pow(sin(vArcDist * 0.14 - uTime * 9.0) * 0.5 + 0.5, 4.0);
        float dTrain = vTrackS - uTrainS;
        float surge = exp(-pow((dTrain - 0.005) / 0.018, 2.0));

        vec3 base = vec3(0.08, 0.88, 1.0);
        vec3 core = vec3(0.85, 0.99, 1.0);
        vec3 col = mix(base, core, clamp(pulse * 0.55 + surge * 0.7, 0.0, 1.0));
        float boost = 1.25 + coil * 0.45 + pulse * 0.9 + surge * 1.4;

        gl_FragColor = vec4(col * boost, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

// Pulsing architectural ring beacon LED strip shader (used on titanium ribs & bulkhead gates)
export function createRibLightMaterial({ color = 0x2de8ff, speed = 2.4, freq = 0.085, base = 0.6 } = {}) {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uSpeed: { value: speed },
      uFreq: { value: freq },
      uBase: { value: base }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        worldPos = modelMatrix * worldPos;
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSpeed;
      uniform float uFreq;
      uniform float uBase;
      varying vec3 vWorldPos;

      void main() {
        float wave = pow(sin(vWorldPos.z * uFreq - uTime * uSpeed) * 0.5 + 0.5, 3.0);
        float glow = uBase + wave * 1.65;
        vec3 col = mix(uColor, vec3(0.92, 0.99, 1.0), wave * 0.45) * glow;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `
  });
}
