import * as THREE from 'three';

// Shared bioluminescent palette (TRUE linear HDR values tuned for ACESFilmicToneMapping!)
export const COLORS = {
  obsidian: new THREE.Color(0x02050d),
  chitin: new THREE.Color(0x040c1a),
  iridCyan: new THREE.Color(0x00d9ff),
  cobalt: new THREE.Color(0x1649ff),
  violet: new THREE.Color(0x9b24ff),
  magenta: new THREE.Color(0xff2396),
  eyeGold: new THREE.Color(0xffaa22),
  eyeCyan: new THREE.Color(0x0cf8ff),
  fang: new THREE.Color(0xcff8ff)
};

// Custom GLSL Armored Ribbed Leviathan Skin Shader (calibrated in TRUE linear HDR!):
// - Deep wet abyssal obsidian-indigo carapace (~10:1 contrast ratio vs neon veins!)
// - Razor-crisp overlapping diamond dragon scales (zero boxy pixel grid!)
// - Wet specular oil-slick sheen from train headlight + abyssal moonlight rim
// - High-contrast sub-dermal glowing seam cracks, lateral photophore stripe & rib chevrons
// - Multi-harmonic traveling bioluminescent pulse waves (electric cyan -> deep cobalt -> neon magenta/violet)
export function createBodySkinMaterial({
  ribFreq = 56.0,
  scaleU = 185.0,
  scaleV = 22.0,
  bioStrength = 1.0
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPresence: { value: 1 },
      uHeadLightPos: { value: new THREE.Vector3(0, -340, 3800) },
      uAmbientRimDir: { value: new THREE.Vector3(0.25, 0.92, -0.28).normalize() },
      uRibFreq: { value: ribFreq },
      uScaleU: { value: scaleU },
      uScaleV: { value: scaleV },
      uBioStrength: { value: bioStrength },
      ...THREE.UniformsLib.fog
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPresence;
      uniform vec3 uHeadLightPos;
      uniform vec3 uAmbientRimDir;
      uniform float uRibFreq;
      uniform float uScaleU;
      uniform float uScaleV;
      uniform float uBioStrength;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      #include <fog_pars_fragment>

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      // Smooth overlapping diamond dragon-scale lattice (aspect-matched, zero pixelated blocks!)
      vec3 diamondScales(vec2 uv) {
        vec2 p = uv;
        vec2 pB = uv + vec2(0.5, 0.5);
        vec2 fA = fract(p) - 0.5;
        vec2 fB = fract(pB) - 0.5;
        // Diamond L1 norm gives crisp overlapping armored dragon scales
        float dA = abs(fA.x) * 1.15 + abs(fA.y) * 1.15;
        float dB = abs(fB.x) * 1.15 + abs(fB.y) * 1.15;
        bool useA = dA < dB;
        float d = useA ? dA : dB;
        vec2 cell = useA ? fA : fB;
        float id = hash21(floor(useA ? p : pB));
        float ridge = 1.0 - smoothstep(0.0, 0.54, d);
        float seam = smoothstep(0.42, 0.56, d);
        float bevel = clamp(0.5 + cell.x * 1.4 - cell.y * 0.9, 0.0, 1.0);
        return vec3(ridge, seam, mix(id, bevel, 0.5));
      }

      void main() {
        float u = vUv.x; // 0 = neck/head, 1 = tail tip
        float v = vUv.y; // 0/1 = dorsal, 0.25 = right, 0.5 = ventral, 0.75 = left

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndv = max(0.0, dot(N, V));
        float fresnel = pow(1.0 - ndv, 3.6);
        float broadRim = pow(1.0 - ndv, 2.2);

        float dv = cos(v * 6.2831853);
        float lateral = abs(sin(v * 6.2831853));
        float dorsalMask = smoothstep(-0.1, 0.85, dv);
        float ventralMask = smoothstep(0.15, -0.88, dv);

        // Crisp overlapping armored rib plates along spine (organic, NOT harsh laser-grid rings!)
        float ribCoord = u * uRibFreq;
        float ribFrac = fract(ribCoord);
        float ribPlate = smoothstep(0.05, 0.18, ribFrac) * (1.0 - smoothstep(0.82, 0.95, ribFrac));
        float ribSeam = 1.0 - smoothstep(0.012, 0.065, min(ribFrac, 1.0 - ribFrac));

        // Razor-crisp aspect-matched diamond dragon scales
        vec3 sc = diamondScales(vec2(u * uScaleU, v * uScaleV));
        float scaleRidge = sc.x;
        float scaleSeam = sc.y;
        float scaleVar = sc.z;

        // TRUE LINEAR ABYSSAL OBSIDIAN-INDIGO BASE (dark, glossy, intimidating!)
        vec3 dorsalCol = vec3(0.0022, 0.0055, 0.0155);
        vec3 flankCol  = vec3(0.0040, 0.0105, 0.0250);
        vec3 bellyCol  = vec3(0.0065, 0.0120, 0.0265);
        vec3 baseCol = mix(flankCol, dorsalCol, dorsalMask);
        baseCol = mix(baseCol, bellyCol, ventralMask * 0.85);

        // Ventral pleated belly grooves & subtle scale relief modulation
        float pleats = 0.5 + 0.5 * cos(v * 6.2831853 * 14.0);
        baseCol *= (1.0 - ventralMask * 0.42 * pleats);
        baseCol *= (0.65 + 0.48 * ribPlate + 0.34 * scaleRidge + 0.18 * scaleVar);

        // Crisp wet specular glints (gives dark obsidian skin gorgeous 3D muscle volume!)
        vec3 Lrim = normalize(uAmbientRimDir);
        float ndl = max(0.0, dot(N, Lrim));
        float specRim = pow(max(0.0, dot(N, normalize(Lrim + V))), 64.0) * (0.45 + 0.85 * scaleRidge);

        vec3 toTrain = uHeadLightPos - vWorldPos;
        float dTrain = length(toTrain);
        vec3 Ltr = toTrain / max(1.0, dTrain);
        float trainAtten = 1.0 / (1.0 + dTrain * dTrain * 0.00075);
        float ndlTrain = max(0.0, dot(N, Ltr));
        float specTrain = pow(max(0.0, dot(N, normalize(Ltr + V))), 52.0) * (0.5 + 0.9 * scaleRidge);

        vec3 lit = baseCol * (0.55 + 1.35 * ndl + 3.2 * ndlTrain * trainAtten);
        lit += vec3(0.04, 0.16, 0.36) * specRim * (0.4 + 0.6 * dorsalMask);
        lit += vec3(0.20, 0.52, 0.80) * specTrain * trainAtten * 0.72;

        // Subtle oil-slick iridescent edge sheen (electric cyan -> deep violet strictly at grazing silhouette!)
        vec3 irid = mix(vec3(0.0, 0.45, 0.85), vec3(0.45, 0.04, 0.82), 0.5 + 0.5 * sin(u * 20.0 + ndv * 3.8));
        lit += irid * fresnel * (0.28 + 0.24 * scaleRidge);

        // Saturated traveling bioluminescent soliton pulse waves (head -> tail!)
        float w1 = pow(0.5 + 0.5 * sin(u * 24.0 - uTime * 3.6), 4.0);
        float w2 = pow(0.5 + 0.5 * sin(u * 13.0 - uTime * 2.0 + 1.9), 5.0);
        float w3 = pow(0.5 + 0.5 * sin(u * 42.0 - uTime * 5.8 + v * 6.283), 8.0);

        vec3 cyanCol    = vec3(0.0, 0.86, 1.0);
        vec3 cobaltCol  = vec3(0.02, 0.18, 0.96);
        vec3 magentaCol = vec3(1.0, 0.04, 0.42);
        vec3 violetCol  = vec3(0.52, 0.03, 0.98);

        vec3 pulseColor = mix(cobaltCol, cyanCol, clamp(w1 * 1.15, 0.0, 1.0));
        pulseColor = mix(pulseColor, magentaCol, clamp(w2 * 0.95, 0.0, 1.0));
        pulseColor = mix(pulseColor, violetCol, 0.30 * (0.5 + 0.5 * sin(u * 9.0 + uTime * 1.1)));

        // Organic undulating bioluminescent nerve channels (zero boxy plaid Tron grid!)
        float flowBend = 0.035 * sin(u * 38.0 - uTime * 1.2);
        float lateralLine   = exp(-pow((lateral - 0.96 + flowBend) / 0.038, 2.0)) * (0.45 + 0.55 * ribPlate);
        float upperStripe   = exp(-pow((lateral - 0.70 - flowBend * 1.2) / 0.022, 2.0)) * smoothstep(0.0, 0.35, dv) * ribPlate;
        float veinBreak     = smoothstep(0.18, 0.82, lateral) * (0.45 + 0.55 * sin(u * 31.0 + v * 12.0));

        // Subtle organic sub-dermal bio glow strictly peeking between lateral armor segments
        float veinGlow = ribSeam * veinBreak * (0.08 + 0.48 * w1 + 0.25 * w2)
                       + scaleSeam * (0.04 + 0.14 * w1) * broadRim;

        // Delicate pulsing bio-mottling chevrons nestled inside flanks
        float chevWave = sin(ribCoord * 6.2831853 + lateral * 4.8);
        float chevron = smoothstep(0.90, 0.99, chevWave) * smoothstep(0.38, 0.92, lateral) * (0.12 + 0.72 * w2);

        float flankBio = lateralLine * (0.32 + 1.12 * w1 + 0.58 * w3)
                       + upperStripe * (0.20 + 0.72 * w2);

        vec3 emissive = pulseColor * (veinGlow * 0.62 + flankBio * 0.85 + chevron * 0.42) * uBioStrength;
        // Razor-thin electric cyan silhouette rim pops the colossal body out of pitch-black trench!
        emissive += mix(cobaltCol, cyanCol, 0.68) * fresnel * (0.26 + 0.34 * w1);

        vec3 finalCol = (lit + emissive) * uPresence;
        gl_FragColor = vec4(finalCol, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    fog: true
  });
}

// Custom GLSL Translucent Undulating Ribbon Fin Shader (dark glassy abyssal indigo base + blazing neon rays/edges!)
export function createRibbonFinMaterial({
  baseColor = new THREE.Color(0x020718),
  edgeColorA = new THREE.Color(0x00d9ff),
  edgeColorB = new THREE.Color(0xff1066),
  rayFreq = 54.0,
  waveSpeed = 3.2,
  opacity = 0.86,
  rippleAmp = 0.32,
  scallopDepth = 0.14
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPresence: { value: 1 },
      uBaseColor: { value: baseColor.clone() },
      uEdgeColorA: { value: edgeColorA.clone() },
      uEdgeColorB: { value: edgeColorB.clone() },
      uRayFreq: { value: rayFreq },
      uWaveSpeed: { value: waveSpeed },
      uOpacity: { value: opacity },
      uRippleAmp: { value: rippleAmp },
      uScallopDepth: { value: scallopDepth },
      ...THREE.UniformsLib.fog
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uRippleAmp;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        float fringe = smoothstep(0.0, 1.0, uv.y);
        float ripple = sin(uv.x * 26.0 - uTime * 4.2 + uv.y * 2.8) * fringe * uRippleAmp
                     + sin(uv.x * 54.0 - uTime * 6.8 + uv.y * 5.2) * fringe * (uRippleAmp * 0.32);
        vec3 displaced = position + normal * ripple;

        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPresence;
      uniform vec3 uBaseColor;
      uniform vec3 uEdgeColorA;
      uniform vec3 uEdgeColorB;
      uniform float uRayFreq;
      uniform float uWaveSpeed;
      uniform float uOpacity;
      uniform float uScallopDepth;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      #include <fog_pars_fragment>

      void main() {
        float u = vUv.x;
        float v = vUv.y;

        vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.5);

        // Curved structural fin rays sweeping gracefully backward
        float rayCoord = u * uRayFreq + v * v * 1.25;
        float rayDist = abs(fract(rayCoord) - 0.5);
        float ray = 1.0 - smoothstep(0.018, 0.085, rayDist);

        // Scalloped webbing margin between rays
        float scallopCut = (1.0 - uScallopDepth) + uScallopDepth * cos(rayCoord * 6.2831853);
        if (v > scallopCut + 0.03) discard;
        float outerEdge = smoothstep(scallopCut - 0.14, scallopCut, v);

        // Rich multi-harmonic bioluminescent waves sweeping head->tail
        float p1 = pow(0.5 + 0.5 * sin(u * 20.0 - uTime * uWaveSpeed - v * 2.1), 3.0);
        float p2 = pow(0.5 + 0.5 * sin(u * 10.0 - uTime * (uWaveSpeed * 0.65) + 2.1 + v * 1.3), 4.0);

        vec3 cobalt = vec3(0.02, 0.16, 0.92);
        vec3 waveCol = mix(cobalt, uEdgeColorA, clamp(0.18 + p1 * 0.95, 0.0, 1.0));
        waveCol = mix(waveCol, uEdgeColorB, clamp(p2 * 0.92 + v * 0.42, 0.0, 1.0));

        // Translucent dark glassy indigo membrane erupting into neon rays & scalloped fringe!
        vec3 memCol = mix(uBaseColor, waveCol * 0.24, pow(v, 1.4));
        vec3 col = memCol * (0.65 + 0.55 * fresnel);
        col += waveCol * (ray * (0.38 + 0.72 * p1) * (0.35 + 0.65 * v));
        col += mix(uEdgeColorB, uEdgeColorA, p1) * (outerEdge * 1.25 + fresnel * 0.28);

        float alpha = uOpacity * (0.32 + 0.36 * ray + 0.52 * outerEdge + 0.22 * v + 0.16 * fresnel);
        alpha *= (1.0 - smoothstep(scallopCut - 0.02, scallopCut + 0.03, v));
        alpha = clamp(alpha * uPresence, 0.0, 0.95);

        gl_FragColor = vec4(col * uPresence, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: true
  });
}

// Dark glossy abyssal bone-obsidian armor plate / crest blade / cranial horn shader!
export function createPlateMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPresence: { value: 1 },
      uLightPos: { value: new THREE.Vector3(0, -340, 3800) },
      ...THREE.UniformsLib.fog
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vInstPhase;
      #include <fog_pars_vertex>

      void main() {
        vUv = uv;
        vec4 localPos = vec4(position, 1.0);
        vec3 localN = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localN = mat3(instanceMatrix) * localN;
          vInstPhase = float(gl_InstanceID) * 0.22;
        #else
          vInstPhase = 0.0;
        #endif
        vec4 worldPos = modelMatrix * localPos;
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * localN);
        vViewDir = normalize(cameraPosition - worldPos.xyz);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPresence;
      uniform vec3 uLightPos;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vInstPhase;
      #include <fog_pars_fragment>

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.4);

        vec3 L = normalize(vec3(0.2, 0.9, -0.3));
        float ndl = max(0.0, dot(N, L));
        float spec = pow(max(0.0, dot(N, normalize(L + V))), 64.0);

        vec3 toTrain = uLightPos - vWorldPos;
        float dTr = length(toTrain);
        vec3 Lt = toTrain / max(1.0, dTr);
        float att = 1.0 / (1.0 + dTr * dTr * 0.00075);
        float specTr = pow(max(0.0, dot(N, normalize(Lt + V))), 48.0) * att;

        // Menacing dark volcanic obsidian armor transitioning ONLY at razor tip into glowing cyan/magenta!
        float tip = smoothstep(0.68, 0.99, vUv.y);
        float ridges = 0.5 + 0.5 * sin(vUv.y * 26.0);
        vec3 base = mix(vec3(0.0028, 0.006, 0.016), vec3(0.0085, 0.020, 0.042), ridges * 0.55);

        float pulse = pow(0.5 + 0.5 * sin(vInstPhase * 1.4 - uTime * 3.4), 3.0);
        float pulse2 = pow(0.5 + 0.5 * sin(vInstPhase * 0.7 - uTime * 1.9 + 1.5), 4.0);

        vec3 glowCol = mix(vec3(0.0, 0.85, 1.0), vec3(1.0, 0.06, 0.45), pulse2 * 0.82);
        vec3 col = base * (0.55 + 1.45 * ndl + 2.4 * max(0.0, dot(N, Lt)) * att);
        col += vec3(0.14, 0.44, 0.78) * (spec * 0.65 + specTr * 0.95);
        col += glowCol * (tip * (0.52 + 0.88 * pulse) + fresnel * (0.20 + 0.34 * pulse));

        gl_FragColor = vec4(col * uPresence, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    fog: true
  });
}

// Colossal Golden-Cyan Bioluminescent Dragon Eye Shader!
// Rich molten amber-orange outer iris -> blazing gold -> electric cyan ring -> jet-black vertical slit pupil!
export function createEyeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPresence: { value: 1 },
      uRoar: { value: 0 },
      ...THREE.UniformsLib.fog
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      #include <fog_pars_vertex>

      void main() {
        vLocalPos = normalize(position);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPresence;
      uniform float uRoar;

      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      #include <fog_pars_fragment>

      void main() {
        vec3 p = normalize(vLocalPos);
        float front = clamp(p.z, -1.0, 1.0);
        float r = length(p.xy);
        float ang = atan(p.y, p.x);

        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);

        // Deep obsidian-black sclera
        vec3 col = vec3(0.004, 0.010, 0.024);

        if (front > 0.14) {
          // Razor-sharp menacing reptilian vertical slit pupil
          float slitW = mix(0.115, 0.068, uRoar) + 0.008 * sin(uTime * 2.2);
          float slitH = 0.50;
          float slitDist = length(vec2(p.x / slitW, p.y / slitH));
          float pupil = 1.0 - smoothstep(0.76, 1.0, slitDist);

          float irisMask = smoothstep(0.72, 0.58, r) * (1.0 - pupil);
          float innerCyanRing = smoothstep(0.38, 0.19, r) * (1.0 - pupil);
          float outerLimbal = smoothstep(0.56, 0.68, r) * smoothstep(0.78, 0.66, r);

          float fibers = 0.5 + 0.5 * sin(ang * 30.0 + sin(r * 20.0 - uTime * 2.2) * 1.4);
          float fibers2 = 0.5 + 0.5 * sin(ang * 56.0 - uTime * 1.1);
          float pulse = 0.85 + 0.18 * sin(uTime * 2.6) + 0.25 * uRoar;

          vec3 moltenAmber = vec3(1.0, 0.42, 0.02);
          vec3 burnGold    = vec3(1.0, 0.72, 0.08);
          vec3 elecCyan    = vec3(0.0, 0.90, 1.0);

          vec3 irisCol = mix(elecCyan, burnGold, smoothstep(0.18, 0.48, r));
          irisCol = mix(irisCol, moltenAmber, (1.0 - fibers) * 0.48 * smoothstep(0.26, 0.62, r));
          irisCol = mix(irisCol, vec3(0.28, 1.0, 1.0), innerCyanRing * (0.45 + 0.55 * fibers2));
          irisCol *= (0.78 + 0.72 * fibers) * pulse;

          col = mix(col, vec3(0.01, 0.06, 0.16), smoothstep(0.78, 0.58, r));
          col = mix(col, irisCol, irisMask);
          col += moltenAmber * outerLimbal * 0.65 * pulse;
          col = mix(col, vec3(0.001, 0.002, 0.005), pupil);
        }

        // Wet glossy corneal glint
        vec3 L1 = normalize(vec3(0.35, 0.65, 0.65));
        float sp1 = pow(max(0.0, dot(N, normalize(L1 + V))), 120.0);
        col += vec3(0.95, 0.98, 1.0) * sp1 * 1.4;
        col += vec3(0.08, 0.75, 1.0) * fresnel * 0.28;

        gl_FragColor = vec4(col * uPresence, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    fog: true
  });
}

// Instanced lateral photophore organ shader (crisp jewel-like cyan/magenta soliton orbs!)
export function createPhotophoreMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPresence: { value: 1 },
      ...THREE.UniformsLib.fog
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aRow;
      varying float vPhase;
      varying float vRow;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      #include <fog_pars_vertex>

      void main() {
        vPhase = aPhase;
        vRow = aRow;
        vec4 localPos = vec4(position, 1.0);
        vec3 localN = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localN = mat3(instanceMatrix) * localN;
        #endif
        vec4 worldPos = modelMatrix * localPos;
        vNormal = normalize(mat3(modelMatrix) * localN);
        vViewDir = normalize(cameraPosition - worldPos.xyz);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPresence;
      varying float vPhase;
      varying float vRow;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      #include <fog_pars_fragment>

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewDir);
        float core = pow(max(0.0, dot(N, V)), 2.2);

        float w1 = pow(0.5 + 0.5 * sin(vPhase * 28.0 - uTime * 4.4), 4.0);
        float w2 = pow(0.5 + 0.5 * sin(vPhase * 12.0 - uTime * 2.2 + vRow * 1.9), 5.0);

        vec3 cyanCol    = vec3(0.0, 0.90, 1.0);
        vec3 magentaCol = vec3(1.0, 0.06, 0.48);
        vec3 col = mix(cyanCol, magentaCol, clamp(vRow * 0.48 + w2 * 0.72, 0.0, 1.0));
        vec3 hot = mix(col, vec3(0.85, 0.98, 1.0), core * 0.45);

        float intensity = 0.48 + 1.45 * w1 + 0.65 * w2;
        gl_FragColor = vec4(hot * intensity * uPresence, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    fog: true
  });
}

// Soft glowing volumetric halo sprite texture (pure CanvasTexture, zero external files)
export function createGlowSpriteTexture(innerHex = '#ffffff', midHex = '#00e8ff', outerHex = '#0a1866') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0.0, innerHex);
  g.addColorStop(0.18, midHex);
  g.addColorStop(0.48, outerHex + '44');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Translucent bioluminescent inner gullet / pharynx / tongue shader
export function createInnerMawMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uRoar: { value: 0 },
      uPresence: { value: 1 },
      ...THREE.UniformsLib.fog
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRoar;
      uniform float uPresence;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      #include <fog_pars_fragment>

      void main() {
        float pulse = 0.65 + 0.35 * sin(uTime * 3.8 + vUv.y * 9.0) + 0.65 * uRoar;
        float throatDepth = smoothstep(0.0, 0.9, vUv.y);
        vec3 deep = vec3(0.06, 0.005, 0.12);
        vec3 bio = mix(vec3(0.0, 0.78, 1.0), vec3(0.95, 0.05, 0.42), 0.5 + 0.5 * sin(vUv.x * 16.0 + uTime * 2.0));
        vec3 col = mix(deep, bio * 0.62, (1.0 - throatDepth * 0.6) * 0.65) * pulse;
        gl_FragColor = vec4(col * uPresence, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    fog: true
  });
}

// Translucent pearlescent ivory-cyan abyssal fang material
export function createFangMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xb8dde8,
    emissive: 0x06354a,
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.10,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });
}

// Deterministic bioluminescent wake motes shader (Points floating off moving fins)
export function createWakeMotesMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPresence: { value: 1 },
      uPixelRatio: { value: 1 }
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vSeed;
      varying float vAlpha;

      void main() {
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(6.0, -mvPosition.z);
        float twinkle = 0.40 + 0.60 * sin(uTime * (2.6 + aSeed * 3.8) + aSeed * 62.83);
        vAlpha = twinkle;
        gl_PointSize = clamp((aSize * 240.0 * uPixelRatio) / dist, 1.5, 22.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPresence;
      varying float vSeed;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float glow = pow(1.0 - d, 2.6);
        vec3 col = vSeed < 0.52
          ? vec3(0.02, 0.85, 1.0)
          : (vSeed < 0.84 ? vec3(0.95, 0.08, 0.62) : vec3(1.0, 0.65, 0.12));
        gl_FragColor = vec4(col * 0.95 * glow * vAlpha * uPresence, glow * vAlpha * uPresence * 0.85);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}
