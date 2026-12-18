import * as THREE from 'three';

// Shared whale swimming kinematics & subtle underwater caustics + subsurface edge glow.
// Uses Three.js r180 MeshPhysicalMaterial onBeforeCompile (clean, safe, fog/lighting compatible!).
export function applyWhaleShader(material, spec, opts = {}) {
  const isTranslucentEdge = Boolean(opts.isFin);
  const causticStrength = opts.causticStrength ?? 0.20;
  const bellyLift = opts.bellyLift ?? 0.14;
  const isBarnacle = Boolean(opts.isBarnacle);

  const uniforms = {
    uTime: { value: 0.0 },
    uSwimFreq: { value: spec.swimFreq },
    uSwimPhase: { value: spec.swimPhase },
    uSwimAmp: { value: spec.swimAmp },
    uPecFreq: { value: spec.pectoralBeatFreq },
    uPecBaseLift: { value: spec.pectoralBaseLift },
    uCausticStrength: { value: causticStrength },
    uBellyLift: { value: bellyLift }
  };

  material.userData.whaleUniforms = uniforms;
  material.customProgramCacheKey = () =>
    `abyssal_whale_${spec.species}_${isTranslucentEdge ? 'fin' : isBarnacle ? 'barn' : 'body'}`;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    // --- Vertex shader: exact sinusoidal carangiform swimming + pectoral wingbeat + analytical normal pitch ---
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      attribute float aBodyU;
      attribute float aPartType;
      attribute float aFinSpan;
      attribute vec3 aShoulder;
      uniform float uTime;
      uniform float uSwimFreq;
      uniform float uSwimPhase;
      uniform float uSwimAmp;
      uniform float uPecFreq;
      uniform float uPecBaseLift;
      varying vec3 vWhaleWorldPos;
      varying vec3 vWhaleWorldNorm;
      varying float vWhaleU;
      varying float vFinSpan;

      vec2 whaleWaveDisp(float u) {
        float w = 6.2831853 * uSwimFreq;
        float k = 3.85;
        float ph = uTime * w - u * k + uSwimPhase;
        float clampedU = clamp(u, 0.0, 1.0);
        float rearEnv = pow(max(0.0, (clampedU - 0.30) / 0.70), 1.95);
        float headEnv = pow(max(0.0, (0.20 - clampedU) / 0.20), 1.6) * 0.14;
        float amp = uSwimAmp * (rearEnv + headEnv);
        float y = amp * sin(ph);

        // Realistic lagging flexible fluke feathering beyond peduncle tip (seamless junction!)
        float flexAmt = smoothstep(0.95, 1.15, u);
        float flexLag = flexAmt * 0.016 * sin(ph - 0.95);

        // Approximate slope dY/dZ (remember z = 0.5 - u, so dZ = -dU)
        float eps = 0.01;
        float u2 = clampedU + eps;
        float ph2 = uTime * w - u2 * k + uSwimPhase;
        float rear2 = pow(max(0.0, (u2 - 0.30) / 0.70), 1.95);
        float head2 = pow(max(0.0, (0.20 - u2) / 0.20), 1.6) * 0.14;
        float y2 = uSwimAmp * (rear2 + head2) * sin(ph2);
        float slope = (y2 - y) / (-eps);
        return vec2(y + flexLag, clamp(slope, -0.55, 0.55));
      }
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      if (abs(aPartType) > 0.5) {
        float pSign = aPartType; // +1 starboard, -1 port
        float beat = uPecBaseLift + 0.11 * sin(uTime * 6.2831853 * uPecFreq + uSwimPhase) + 0.045 * sin(aFinSpan * 2.2 - uTime * 0.8);
        float ang = beat * pSign;
        float ca = cos(ang), sa = sin(ang);
        objectNormal.xy = mat2(ca, -sa, sa, ca) * objectNormal.xy;
      }
      vec2 wNormInfo = whaleWaveDisp(aBodyU);
      float pitchAng = atan(wNormInfo.y);
      float cp = cos(pitchAng), sp = sin(pitchAng);
      objectNormal.yz = mat2(cp, -sp, sp, cp) * objectNormal.yz;
      objectNormal = normalize(objectNormal);
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      if (abs(aPartType) > 0.5) {
        float pSign = aPartType;
        float beat = uPecBaseLift + 0.11 * sin(uTime * 6.2831853 * uPecFreq + uSwimPhase) + 0.045 * sin(aFinSpan * 2.2 - uTime * 0.8);
        float ang = beat * pSign;
        float ca = cos(ang), sa = sin(ang);
        vec3 rel = transformed - aShoulder;
        // Subtle gentle tip flex lag on giant humpback wings
        float tipFlex = aFinSpan * aFinSpan * 0.022 * cos(uTime * 6.2831853 * uPecFreq + uSwimPhase - 0.6);
        vec2 rotXY = mat2(ca, -sa, sa, ca) * rel.xy;
        transformed.x = aShoulder.x + rotXY.x;
        transformed.y = aShoulder.y + rotXY.y + tipFlex;
        transformed.z = aShoulder.z + rel.z;
      }
      vec2 wDisp = whaleWaveDisp(aBodyU);
      transformed.y += wDisp.x;
      // Subtle organic lateral S-sway (living weight)
      transformed.x += uSwimAmp * 0.10 * pow(max(0.0, aBodyU - 0.25) / 0.75, 1.8) * sin(uTime * 6.2831853 * uSwimFreq * 0.5 + uSwimPhase - aBodyU * 2.4);
      vWhaleU = aBodyU;
      vFinSpan = aFinSpan;
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 wPosCalc = modelMatrix * vec4(transformed, 1.0);
      vWhaleWorldPos = wPosCalc.xyz;
      vWhaleWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
      `
    );

    // --- Fragment shader: animated emerald/cyan ocean caustics on back + soft belly bounce + fin backlit translucency ---
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      uniform float uCausticStrength;
      uniform float uBellyLift;
      varying vec3 vWhaleWorldPos;
      varying vec3 vWhaleWorldNorm;
      varying float vWhaleU;
      varying float vFinSpan;

      float whaleCaustic(vec2 p, float t) {
        float c1 = sin(p.x * 0.42 + t * 1.15 + sin(p.y * 0.31 - t * 0.72));
        float c2 = sin(p.y * 0.46 - t * 0.95 + cos(p.x * 0.27 + t * 0.65));
        float c3 = sin((p.x + p.y) * 0.29 + t * 0.85);
        float v = 0.5 + 0.5 * (c1 * c2 + c3 * 0.35);
        return pow(clamp(v, 0.0, 1.0), 3.6);
      }
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      vec3 wN = normalize(vWhaleWorldNorm);
      float topFace = smoothstep(-0.08, 0.75, wN.y);
      float botFace = smoothstep(0.08, -0.78, wN.y);
      float cA = whaleCaustic(vWhaleWorldPos.xz + vWhaleWorldPos.y * 0.25, uTime);
      float cB = whaleCaustic(vWhaleWorldPos.xz * 1.55 - vec2(11.3, 4.7), uTime * 1.25 + 2.1);
      float caust = clamp(cA * 0.65 + cB * 0.55, 0.0, 1.0);

      // Sunlit emerald-aqua caustic ribbons dancing on the whale's wet back
      totalEmissiveRadiance += vec3(0.18, 0.78, 0.80) * (caust * topFace * uCausticStrength);

      // Subtle cool-jade ambient bounce lifting the pleated ventral belly so cabin upward shots read crisply!
      vec3 baseTone = diffuseColor.rgb;
      totalEmissiveRadiance += baseTone * vec3(0.28, 0.68, 0.72) * (botFace * uBellyLift);

      // Soft rim / backlit translucency near edges of thin white pectoral fins & flukes
      vec3 viewDirW = normalize(cameraPosition - vWhaleWorldPos);
      float rim = pow(1.0 - max(0.0, dot(viewDirW, wN)), 2.8);
      totalEmissiveRadiance += vec3(0.14, 0.56, 0.62) * (rim * ${isTranslucentEdge ? '0.26' : '0.14'} + vFinSpan * topFace * ${isTranslucentEdge ? '0.10' : '0.0'});
      `
    );
  };

  material.needsUpdate = true;
  return material;
}

export function createWhaleMaterials(spec, textures) {
  const isHumpback = spec.species === 'humpback';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: textures.body.map,
    bumpMap: textures.body.bumpMap,
    bumpScale: isHumpback ? 0.085 : 0.06,
    roughnessMap: textures.body.roughnessMap,
    roughness: isHumpback ? 0.46 : 0.42,
    metalness: 0.04,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
    side: THREE.FrontSide
  });
  applyWhaleShader(bodyMat, spec, {
    causticStrength: isHumpback ? 0.26 : 0.22,
    bellyLift: isHumpback ? 0.22 : 0.16
  });

  const flipperMat = new THREE.MeshPhysicalMaterial({
    map: isHumpback ? textures.flipper.map : textures.blueFin,
    bumpMap: isHumpback ? textures.flipper.bumpMap : undefined,
    bumpScale: 0.10,
    roughness: isHumpback ? 0.44 : 0.40,
    metalness: 0.04,
    clearcoat: 0.44,
    clearcoatRoughness: 0.26,
    side: THREE.FrontSide
  });
  applyWhaleShader(flipperMat, spec, {
    isFin: true,
    causticStrength: 0.28,
    bellyLift: isHumpback ? 0.26 : 0.16
  });

  const flukeMat = new THREE.MeshPhysicalMaterial({
    map: isHumpback ? textures.fluke.map : textures.blueFin,
    bumpMap: isHumpback ? textures.fluke.bumpMap : undefined,
    bumpScale: 0.08,
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.46,
    clearcoatRoughness: 0.24,
    side: THREE.FrontSide
  });
  applyWhaleShader(flukeMat, spec, {
    isFin: true,
    causticStrength: 0.28,
    bellyLift: isHumpback ? 0.26 : 0.16
  });

  let barnacleMat = null;
  if (isHumpback) {
    barnacleMat = new THREE.MeshStandardMaterial({
      color: 0xe6e0cf,
      roughness: 0.78,
      metalness: 0.02,
      emissive: 0x3b5860,
      emissiveIntensity: 0.45
    });
    applyWhaleShader(barnacleMat, spec, {
      isBarnacle: true,
      causticStrength: 0.22,
      bellyLift: 0.30
    });
  }

  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x080c10,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });
  applyWhaleShader(eyeMat, spec, { causticStrength: 0.0, bellyLift: 0.0 });

  return { bodyMat, flipperMat, flukeMat, barnacleMat, eyeMat };
}
