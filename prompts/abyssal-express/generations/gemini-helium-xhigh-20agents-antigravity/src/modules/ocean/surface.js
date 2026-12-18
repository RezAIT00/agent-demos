import * as THREE from 'three';
import { NOISE_GLSL, WAVES_GLSL, SKY_GLSL } from './waves.glsl.js';

function buildWarpedAxis(min, max, count, densityFn) {
  const samples = 2048;
  const cdf = new Float64Array(samples + 1);
  cdf[0] = 0;
  for (let i = 1; i <= samples; i++) {
    const xm = min + (max - min) * ((i - 0.5) / samples);
    cdf[i] = cdf[i - 1] + densityFn(xm);
  }
  const total = cdf[samples];
  const out = new Float32Array(count + 1);
  let k = 0;
  for (let i = 0; i <= count; i++) {
    const target = (i / count) * total;
    while (k < samples - 1 && cdf[k + 1] < target) k++;
    const denom = Math.max(1e-12, cdf[k + 1] - cdf[k]);
    const frac = (target - cdf[k]) / denom;
    out[i] = min + (max - min) * ((k + frac) / samples);
  }
  out[0] = min;
  out[count] = max;
  return out;
}

function buildWarpedOceanGeometry(breachX, breachZ) {
  const xs = buildWarpedAxis(-3500, 3500, 224, (x) => {
    const base = 0.020;
    const corridor = 0.28 * Math.exp(-Math.pow((x - 40) / 560, 2));
    const harborWide = 0.22 * Math.exp(-Math.pow((x + 10) / 980, 2));
    const breachFine = 1.45 * Math.exp(-Math.pow((x - breachX) / 95, 2));
    const breachMid = 0.48 * Math.exp(-Math.pow((x - breachX) / 310, 2));
    return base + corridor + harborWide + breachFine + breachMid;
  });

  const zs = buildWarpedAxis(-600, 7500, 288, (z) => {
    const base = 0.016;
    const coralZone = 0.36 * Math.exp(-Math.pow((z - 520) / 720, 2));
    const harborZone = 0.34 * Math.exp(-Math.pow((z - 5550) / 860, 2));
    const breachFine = 2.15 * Math.exp(-Math.pow((z - breachZ) / 105, 2));
    const breachMid = 0.55 * Math.exp(-Math.pow((z - breachZ) / 320, 2));
    return base + coralZone + harborZone + breachFine + breachMid;
  });

  const nx = xs.length - 1;
  const nz = zs.length - 1;
  const vertCount = (nx + 1) * (nz + 1);
  const positions = new Float32Array(vertCount * 3);

  let vi = 0;
  for (let j = 0; j <= nz; j++) {
    const z = zs[j];
    for (let i = 0; i <= nx; i++) {
      positions[vi++] = xs[i];
      positions[vi++] = 0;
      positions[vi++] = z;
    }
  }

  const indices = new Uint32Array(nx * nz * 6);
  let ii = 0;
  const stride = nx + 1;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const p00 = j * stride + i;
      const p10 = p00 + 1;
      const p01 = p00 + stride;
      const p11 = p01 + 1;
      // Front face normal points strictly +Y
      indices[ii++] = p00;
      indices[ii++] = p01;
      indices[ii++] = p10;
      indices[ii++] = p10;
      indices[ii++] = p01;
      indices[ii++] = p11;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

const VERT_SHADER = /* glsl */ `
uniform float uTime;
uniform vec2 uBreachXZ;
uniform vec2 uBreachFwd;
uniform vec2 uBreachRight;
uniform vec2 uBreachRadii;
uniform float uBreachTime;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vOrigXZ;
varying float vJacobianFoam;
varying float vBreachFoam;
varying float vVortexMask;

${NOISE_GLSL}
${WAVES_GLSL}

void main() {
  vec4 wpBase = modelMatrix * vec4(position, 1.0);
  vec2 xz = wpBase.xz;
  vOrigXZ = xz;

  float camDist = length(xz - cameraPosition.xz);
  vec3 disp;
  vec3 n;
  float jacFoam;
  float bFoam;
  float vMask;
  evalOceanSurface(xz, uTime, camDist, uBreachXZ, uBreachFwd, uBreachRight, uBreachRadii, uBreachTime,
                   disp, n, jacFoam, bFoam, vMask);

  float horizonAtten = 1.0 - smoothstep(1800.0, 4400.0, camDist);
  vec3 worldPos = vec3(xz.x + disp.x * horizonAtten, disp.y * horizonAtten, xz.y + disp.z * horizonAtten);

  vWorldPos = worldPos;
  vNormal = normalize(mix(vec3(0.0, 1.0, 0.0), n, horizonAtten));
  vJacobianFoam = jacFoam * horizonAtten;
  vBreachFoam = bFoam;
  vVortexMask = vMask;

  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
}
`;

const FRAG_SHADER = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform float uSunsetMix;
uniform float uDepthTone;
uniform vec2 uBreachXZ;
uniform vec2 uBreachFwd;
uniform vec2 uBreachRight;
uniform vec2 uBreachRadii;
uniform float uBreachTime;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uUseExternalFog;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vOrigXZ;
varying float vJacobianFoam;
varying float vBreachFoam;
varying float vVortexMask;

${NOISE_GLSL}
${WAVES_GLSL}
${SKY_GLSL}

float ggxSpec(vec3 N, vec3 V, vec3 L, float rough) {
  vec3 H = normalize(V + L);
  float NdH = max(dot(N, H), 0.0);
  float NdV = max(dot(N, V), 0.001);
  float NdL = max(dot(N, L), 0.0);
  float a = rough * rough;
  float a2 = a * a;
  float d = (NdH * NdH * (a2 - 1.0) + 1.0);
  float D = a2 / (3.14159265 * d * d + 1e-6);
  float k = (rough + 1.0);
  k = (k * k) * 0.125;
  float G = (NdV / (NdV * (1.0 - k) + k)) * (NdL / (NdL * (1.0 - k) + k));
  return D * G * NdL / (4.0 * NdV + 1e-4);
}

void main() {
  // Exact elliptical breach cutout where the glass tunnel pierces Y = 0
  vec2 localUV = toBreachLocal(vOrigXZ, uBreachXZ + uBreachFwd * 1.0, uBreachFwd, uBreachRight);
  float eR = breachEllipseNorm(localUV, uBreachRadii);
  if (eR < 0.96) discard;

  vec3 toCam = cameraPosition - vWorldPos;
  float dist = length(toCam);
  vec3 V = toCam / max(dist, 1e-4);
  vec3 sunDir = normalize(uSunDir);

  // Per-pixel analytic mid-waves + capillary FBM slope eliminates ALL distant grid banding!
  vec3 pN = evalPixelWaveNormal(vWorldPos.xz, uTime, dist);
  vec3 N = normalize(vNormal + (pN - vec3(0.0, 1.0, 0.0)) * (0.85 + 0.25 * vVortexMask));
  if (N.y < 0.06) N = normalize(vec3(N.x, 0.06, N.z));

  float detailFade = 1.0 - smoothstep(160.0, 1150.0, dist);
  float foamFade   = 1.0 - smoothstep(220.0, 1300.0, dist);
  vec3 col;

  if (gl_FrontFacing) {
    // =========================================================================
    // ABOVE WATER (Zone 6 golden sunset finale & exterior breach views)
    // =========================================================================
    float NdV = max(dot(N, V), 0.001);
    float fresnel = 0.02 + 0.98 * pow(max(1.0 - NdV, 1e-4), 4.8);
    vec3 R = reflect(-V, N);
    R.y = max(R.y, 0.012);
    vec3 reflSky = evalOceanSky(R, sunDir, uSunsetMix, uTime);

    // Rich deep navy-indigo swells (NO washed-out grey/cream!)
    vec3 troughCol = mix(vec3(0.005, 0.036, 0.088), vec3(0.005, 0.018, 0.065), uSunsetMix);
    vec3 midCol    = mix(vec3(0.008, 0.095, 0.165), vec3(0.010, 0.048, 0.120), uSunsetMix);
    float crestH = clamp((vWorldPos.y + 1.8) / 4.6, 0.0, 1.0);
    vec3 bodyCol = mix(troughCol, midCol, crestH);

    // Subtle translucent turquoise-emerald scatter on sunlit wave crests
    float sssForward = pow(clamp(dot(-V, sunDir), 1e-4, 1.0), 3.0);
    float sssSide = pow(clamp(dot(N, -sunDir) * 0.5 + 0.5, 1e-4, 1.0), 1.8);
    float sssHeight = smoothstep(0.1, 2.8, vWorldPos.y);
    vec3 sssTint = mix(vec3(0.02, 0.36, 0.44), vec3(0.05, 0.34, 0.42) + vec3(0.32, 0.14, 0.03) * sssForward, uSunsetMix);
    bodyCol += sssTint * sssHeight * (0.20 + 0.72 * sssForward) * sssSide * 0.55;

    // Fresnel balance keeps dark navy troughs visible while catching blazing horizon sky reflections
    col = mix(bodyCol, reflSky, clamp(fresnel * 0.92, 0.04, 0.88));

    // Silky dual-lobe golden-orange sunset specular path (high-precision micro-normal sparkles!)
    float roughnessTight = mix(0.065, 0.14, smoothstep(180.0, 1800.0, dist));
    float specTight = ggxSpec(N, V, sunDir, roughnessTight);
    float specBroad = ggxSpec(N, V, sunDir, 0.24);
    float specGlow  = pow(clamp(dot(R, sunDir), 1e-4, 1.0), 22.0);
    vec3 sunCol = mix(vec3(1.2, 1.15, 1.0), vec3(2.25, 1.08, 0.36), uSunsetMix);
    // Soft rolloff prevents giant blown-out yellow rectangles
    float specAmt = specTight * 0.88 + specBroad * 0.28 + specGlow * 0.16;
    col += sunCol * (specAmt / (1.0 + specAmt * 0.42));

    // Crisp fine liquid diamond glints across foreground/midground wavelets
    float glint = pow(max(dot(reflect(-V, pN), sunDir), 1e-4), 72.0);
    col += vec3(2.6, 1.55, 0.68) * glint * detailFade * (0.35 + 0.65 * uSunsetMix) * 0.65;

    // Crisp lacy whitecap crests & tightly concentrated breach caldera foam
    float fTex1 = fbm4(vWorldPos.xz * 0.14 + vec2(uTime * 0.10, -uTime * 0.07));
    float fTex2 = fbm3(vWorldPos.xz * 0.42 + vec2(-uTime * 0.22, uTime * 0.16));
    float lace = smoothstep(0.42, 0.80, fTex1 * 0.52 + fTex2 * 0.56) * foamFade;
    float capFoam = smoothstep(0.44, 0.90, vJacobianFoam + fTex1 * 0.26 - 0.22) * lace;
    float portalRimFoam = smoothstep(1.18, 0.96, eR) * smoothstep(34.5, 36.8, uTime) * smoothstep(0.28, 0.72, fTex2);
    float breachFoamMask = clamp(vBreachFoam * (0.20 + 0.95 * lace) * smoothstep(5.5, 1.15, eR) + portalRimFoam * 0.85, 0.0, 1.0);
    float totalFoam = clamp(max(capFoam * 0.58, breachFoamMask), 0.0, 1.0);

    float fLit = clamp(dot(N, sunDir) * 0.65 + 0.35, 0.0, 1.0);
    vec3 foamShadow = mix(vec3(0.32, 0.50, 0.62), vec3(0.20, 0.24, 0.38), uSunsetMix);
    vec3 foamLit    = mix(vec3(0.88, 0.94, 0.98), vec3(1.12, 0.78, 0.52), uSunsetMix);
    vec3 foamCol    = mix(foamShadow, foamLit, fLit);
    foamCol = mix(foamCol, vec3(0.28, 0.76, 0.86) * (0.6 + 0.4 * fLit), smoothstep(1.5, 1.0, eR) * 0.25);
    col = mix(col, foamCol, totalFoam * 0.86);

    // Seamless golden-horizon aerial perspective matching FogExp2 / sunset horizon smoothly
    float fogAmt;
    vec3 fogCol;
    vec3 hGlow = evalOceanSky(normalize(vec3(-V.x, 0.03, -V.z)), sunDir, uSunsetMix, uTime);
    if (uUseExternalFog > 0.5) {
      float expFog = 1.0 - exp(-pow(max(dist * uFogDensity * 1.15, 1e-4), 1.65));
      float farEdge = smoothstep(2200.0, 4600.0, dist);
      fogAmt = clamp(max(expFog, farEdge), 0.0, 1.0);
      // Warm solar horizon scatter blends seamlessly into sky dome under the sun orb
      float sunAlign = pow(max(dot(normalize(vec3(-V.x, 0.03, -V.z)), sunDir), 1e-4), 4.0);
      fogCol = mix(uFogColor, max(uFogColor, hGlow * 0.85), sunAlign * uSunsetMix * 0.55);
    } else {
      fogAmt = clamp(1.0 - exp(-pow(max(dist * 0.00052, 1e-4), 1.55)), 0.0, 1.0);
      fogCol = hGlow;
    }
    col = mix(col, fogCol, fogAmt);

  } else {
    // =========================================================================
    // BELOW WATER (Zone 1 coral reef & Zone 5 spiral ascent looking up at Y = 0)
    // =========================================================================
    vec3 Ndown = -N;
    float cosT = clamp(dot(V, Ndown), 0.0, 1.0);

    // Critical angle water->air: 48.6 deg (cos = 0.661) with gentle organic Snell rim glow
    float snellEdge = smoothstep(0.54, 0.72, cosT);
    float snellHalo = smoothstep(0.32, 0.66, cosT);

    vec3 refrR = refract(-V, Ndown, 1.320);
    vec3 refrG = refract(-V, Ndown, 1.333);
    vec3 refrB = refract(-V, Ndown, 1.348);

    vec3 skySun = normalize(mix(vec3(0.24, 0.85, 0.46), sunDir, uSunsetMix));
    vec3 skyR = evalOceanSky(length(refrR) > 0.01 ? vec3(refrR.x, max(0.04, refrR.y), refrR.z) : skySun, skySun, uSunsetMix * 0.85, uTime);
    vec3 skyG = evalOceanSky(length(refrG) > 0.01 ? vec3(refrG.x, max(0.04, refrG.y), refrG.z) : skySun, skySun, uSunsetMix * 0.85, uTime);
    vec3 skyB = evalOceanSky(length(refrB) > 0.01 ? vec3(refrB.x, max(0.04, refrB.y), refrB.z) : skySun, skySun, uSunsetMix * 0.85, uTime);
    vec3 refrSky = vec3(skyR.r, skyG.g, skyB.b);

    // Clamp overly bright sun-core transmission underwater so Snell's window stays luminous & colorful
    refrSky = refrSky / (1.0 + refrSky * 0.48);
    vec3 tropicalFilter = mix(vec3(0.34, 0.96, 1.02), vec3(1.06, 0.80, 0.56), uSunsetMix * 0.82);
    refrSky *= tropicalFilter * mix(1.22, 0.95, uDepthTone);

    float rDiff = (cosT - 0.63) / 0.11;
    float rimGlow = exp(-(rDiff * rDiff));
    refrSky += mix(vec3(0.26, 0.92, 1.02), vec3(1.05, 0.68, 0.34), uSunsetMix) * rimGlow * 0.35;

    // Total internal reflection outside Snell's window
    vec3 tirShallow = mix(vec3(0.020, 0.25, 0.36), vec3(0.016, 0.13, 0.21), uSunsetMix * 0.72);
    vec3 tirDeep    = mix(vec3(0.006, 0.095, 0.175), vec3(0.005, 0.042, 0.088), uDepthTone);
    vec3 tirCol     = mix(tirDeep, tirShallow, smoothstep(0.04, 0.65, cosT + snellHalo * 0.25));

    float underCrest = smoothstep(-0.6, 1.9, vWorldPos.y);
    tirCol += mix(vec3(0.03, 0.34, 0.44), vec3(0.14, 0.32, 0.38), uSunsetMix) * underCrest * (0.24 + 0.52 * cosT) * detailFade;

    col = mix(tirCol, refrSky, snellEdge);

    // Distance-attenuated animated caustic sparkle (ZERO stippling on far underside waves!)
    float cFade = 1.0 - smoothstep(100.0, 480.0, dist);
    float cVal = oceanCaustics(vWorldPos.xz, uTime, cFade);
    float cBoost = mix(0.92, 0.48, uDepthTone) * (0.35 + 0.75 * snellEdge + 0.45 * rimGlow);
    vec3 cTint = mix(vec3(0.36, 1.05, 1.12), vec3(1.12, 0.78, 0.42), uSunsetMix * 0.68);
    col += cTint * cVal * cBoost * 0.48;

    // Distance-attenuated foaming wave undersides (zero dotted lines in distance!)
    float uFade = 1.0 - smoothstep(90.0, 360.0, dist);
    if (uFade > 0.01) {
      float uFoamTex = fbm3(vWorldPos.xz * 0.11 + vec2(uTime * 0.12, uTime * 0.09));
      float uFoam = smoothstep(0.40, 0.86, vJacobianFoam + uFoamTex * 0.28 - 0.18) * smoothstep(0.38, 0.76, uFoamTex) * uFade;
      vec3 uFoamCol = mix(vec3(0.30, 0.78, 0.88), vec3(0.95, 0.76, 0.56), uSunsetMix * 0.70 + snellEdge * 0.25);
      col = mix(col, uFoamCol, uFoam * 0.58);
    }

    // --- Crisp Swirling Breach Vortex Portal above the rising glass tower ---
    if (vVortexMask > 0.005) {
      float ang = atan(localUV.x, localUV.y);
      float spiral = sin(ang * 5.0 - log(max(eR, 0.25)) * 6.5 - uTime * 5.2);
      float spiral2 = sin(ang * 9.0 - log(max(eR, 0.25)) * 10.5 - uTime * 7.4);
      float swirlTex = smoothstep(-0.1, 0.85, spiral * 0.6 + spiral2 * 0.4) * fbm3(vec2(ang * 2.2, eR * 1.3 - uTime * 1.3));
      float vDiff = (eR - 1.45) / 0.62;
      float vortexRing = exp(-(vDiff * vDiff));
      float portalLight = exp(-max(0.0, eR - 0.98) * 1.35);
      float vortexStr = vVortexMask * smoothstep(32.5, 35.8, uTime);

      vec3 vCyan = vec3(0.26, 0.96, 1.12);
      vec3 vGold = vec3(1.22, 0.78, 0.36);
      vec3 vFoamCol = mix(vCyan, vGold, smoothstep(2.2, 1.0, eR) * (0.45 + 0.55 * uSunsetMix));
      col = mix(col, vFoamCol * (0.78 + 0.42 * swirlTex), clamp(swirlTex * vortexStr * 0.78 + vortexRing * vortexStr * 0.58, 0.0, 0.84));
      col += vGold * portalLight * vortexStr * 0.48;
    }

    // Exact FogExp2 match eliminates the razor-sharp horizontal edge against underwater background!
    float underFog;
    vec3 underFogCol;
    if (uUseExternalFog > 0.5) {
      underFog = 1.0 - exp(-pow(max(dist * uFogDensity, 1e-4), 1.95));
      underFogCol = uFogColor;
    } else {
      underFog = 1.0 - exp(-pow(max(dist * 0.0018, 1e-4), 1.95));
      underFogCol = mix(vec3(0.025, 0.23, 0.34), vec3(0.008, 0.045, 0.095), uDepthTone);
    }
    col = mix(col, underFogCol, clamp(underFog, 0.0, 1.0));
  }

  // Soft rim right at the tunnel breach cutout
  if (eR < 1.08) {
    vec3 rimCol = gl_FrontFacing
      ? mix(vec3(0.75, 0.86, 0.94), vec3(1.05, 0.76, 0.50), uSunsetMix)
      : vec3(0.65, 1.05, 1.18);
    col = mix(rimCol, col, smoothstep(0.96, 1.08, eR));
  }

  col = clamp(col, vec3(0.0), vec3(4.5));
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createOceanSurface({ breachPos, breachFwd, breachRight, breachRadii, breachTime }) {
  const geo = buildWarpedOceanGeometry(breachPos.x, breachPos.z);

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.25, 0.145, 0.957).normalize() },
    uSunsetMix: { value: 0 },
    uDepthTone: { value: 0 },
    uBreachXZ: { value: new THREE.Vector2(breachPos.x, breachPos.z) },
    uBreachFwd: { value: new THREE.Vector2(breachFwd.x, breachFwd.z).normalize() },
    uBreachRight: { value: new THREE.Vector2(breachRight.x, breachRight.z).normalize() },
    uBreachRadii: { value: new THREE.Vector2(breachRadii.x, breachRadii.y) },
    uBreachTime: { value: breachTime },
    uFogColor: { value: new THREE.Color(0x073b56) },
    uFogDensity: { value: 0.0018 },
    uUseExternalFog: { value: 0 }
  };

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT_SHADER,
    fragmentShader: FRAG_SHADER,
    uniforms,
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ocean_surface_main';
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;

  return { mesh, uniforms, material: mat };
}
