import * as THREE from 'three';
import { YARD_CONFIG } from './config.js';

// Seamless 3D procedural value-noise & FBM GLSL chunk (no UV seams, zero polar pinching).
const NOISE_GLSL = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

const mat3 M3 = mat3(
   0.00,  0.80,  0.60,
  -0.80,  0.36, -0.48,
  -0.60, -0.48,  0.64
);

float fbm5(vec3 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = M3 * p * 2.04 + vec3(1.7, 9.2, 4.1);
    a *= 0.5;
  }
  return v;
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.55;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = M3 * p * 2.07 + vec3(3.1, 5.7, 2.3);
    a *= 0.5;
  }
  return v;
}

float ridgedFbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
    v += a * n * n;
    p = M3 * p * 2.13 + vec3(2.4, 6.8, 1.9);
    a *= 0.5;
  }
  return v;
}
`;

export function createPlanet() {
  const cfg = YARD_CONFIG.planet;
  const R = cfg.radius;
  const planetGroup = new THREE.Group();
  planetGroup.name = 'planet';
  planetGroup.position.set(cfg.center[0], cfg.center[1], cfg.center[2]);

  const planetAnchor = new THREE.Object3D();
  planetAnchor.name = 'anchor_planet';
  planetGroup.add(planetAnchor);

  const sunDir = new THREE.Vector3(...cfg.sunDirection).normalize();

  const sharedUniforms = {
    uSunDir: { value: sunDir.clone() },
    uTime: { value: 0 },
    uRotAngle: { value: 0 },
    uCloudAngle: { value: 0 },
    uPlanetRadius: { value: R },
    uAtmosRadius: { value: R * 1.055 },
    uPlanetCenter: { value: new THREE.Vector3(...cfg.center) },
  };

  // ── 1. Surface Sphere (continents, bathymetry, ocean glint, cloud shadows, crisp city lights) ──
  const surfaceGeo = new THREE.SphereGeometry(R, 192, 128);
  const surfaceMat = new THREE.ShaderMaterial({
    name: 'planetSurface',
    uniforms: sharedUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalDir;

      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uCloudAngle;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalDir;

      ${NOISE_GLSL}

      vec3 rotY(vec3 v, float a) {
        float c = cos(a);
        float s = sin(a);
        return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
      }

      float cloudDensityAt(vec3 d) {
        vec3 p = rotY(d, -uCloudAngle) * 4.2;
        vec3 warp = vec3(
          fbm3(p * 1.15 + vec3(0.0, 4.1, 1.2)),
          fbm3(p * 1.15 + vec3(5.2, 1.3, 3.7)),
          fbm3(p * 1.15 + vec3(2.8, 7.6, 0.4))
        );
        float bands = sin(d.y * 18.0 + warp.x * 3.1) * 0.14;
        float n = fbm5(p * 1.8 + warp * 1.45) + bands;
        float wisps = fbm3(p * 5.8 - warp * 0.9);
        return smoothstep(0.46, 0.74, n * 0.80 + wisps * 0.28);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 d = normalize(vLocalDir);

        // Domain-warped tectonic continent height field (balanced ~42% land for crisp city webs!)
        vec3 p = d * 3.35 + vec3(1.6, -0.4, 2.8);
        vec3 q = vec3(
          fbm3(p * 0.9 + vec3(1.1, 2.3, 0.7)),
          fbm3(p * 0.9 + vec3(4.2, 0.8, 2.9)),
          fbm3(p * 0.9 + vec3(3.0, 5.1, 1.6))
        );
        float baseH = fbm5(p + q * 0.88);
        float ridge = ridgedFbm(d * 10.5 + q * 0.7);
        float detail = fbm3(d * 28.0 + vec3(0.7));
        float elev = baseH - 0.465 + (ridge - 0.46) * 0.16 + (detail - 0.5) * 0.035;

        float isLand = smoothstep(-0.022, 0.028, elev);
        float coastMask = smoothstep(-0.055, 0.0, elev) * (1.0 - smoothstep(0.0, 0.04, elev));

        // Latitude for ice / desert / temperate biomes
        float lat = abs(d.y);
        float arid = smoothstep(0.14, 0.36, lat) * (1.0 - smoothstep(0.38, 0.56, lat));
        float moisture = fbm3(d * 6.0 + vec3(8.3, 1.4, 4.9));
        float desertMask = arid * smoothstep(0.38, 0.66, 1.0 - moisture);

        // Bathymetric ocean color
        float shallow = smoothstep(-0.18, -0.002, elev);
        vec3 deepOcean = vec3(0.009, 0.032, 0.088);
        vec3 midOcean = vec3(0.018, 0.072, 0.168);
        vec3 shelfOcean = vec3(0.048, 0.24, 0.29);
        vec3 oceanCol = mix(deepOcean, midOcean, smoothstep(-0.34, -0.10, elev));
        oceanCol = mix(oceanCol, shelfOcean, pow(shallow, 2.1));
        oceanCol += vec3(0.03, 0.07, 0.09) * coastMask;

        // Land biomes
        vec3 forest = vec3(0.032, 0.082, 0.038);
        vec3 savanna = vec3(0.105, 0.098, 0.048);
        vec3 desert = vec3(0.28, 0.20, 0.118);
        vec3 mountain = vec3(0.15, 0.138, 0.128);
        vec3 snow = vec3(0.76, 0.80, 0.86);

        vec3 landCol = mix(forest, savanna, smoothstep(0.35, 0.68, 1.0 - moisture));
        landCol = mix(landCol, desert, desertMask * 0.88);
        landCol = mix(landCol, mountain, smoothstep(0.06, 0.22, elev));
        float snowMask = smoothstep(0.20, 0.28, elev + lat * 0.22 - 0.08);
        float polarIce = smoothstep(0.78, 0.90, lat + detail * 0.08);
        landCol = mix(landCol, snow, max(snowMask, polarIce));

        vec3 albedo = mix(oceanCol, landCol, isLand);

        // Mountain normal bump perturbation
        float bumpGradX = ridgedFbm((d + vec3(0.011, 0.0, 0.0)) * 10.5 + q * 0.7) - ridge;
        float bumpGradY = ridgedFbm((d + vec3(0.0, 0.011, 0.0)) * 10.5 + q * 0.7) - ridge;
        float bumpGradZ = ridgedFbm((d + vec3(0.0, 0.0, 0.011)) * 10.5 + q * 0.7) - ridge;
        vec3 bumpN = normalize(N - vec3(bumpGradX, bumpGradY, bumpGradZ) * isLand * 1.65);

        // Sunrise wrap & warm terminator band
        float ndl = dot(bumpN, L);
        float ndlSmooth = dot(N, L);
        float day = smoothstep(-0.14, 0.22, ndlSmooth);
        float directDiff = max(ndl + 0.05, 0.0);

        float cShadow = cloudDensityAt(normalize(vWorldNormal + L * 0.025));
        float shadowFactor = mix(1.0, 0.44, cShadow * smoothstep(-0.04, 0.18, ndlSmooth));

        float twi = exp(-pow((ndlSmooth - 0.02) / 0.15, 2.0));
        vec3 sunColor = mix(vec3(1.18, 1.10, 1.00), vec3(1.85, 0.74, 0.26), smoothstep(0.28, -0.06, ndlSmooth));
        vec3 ambientDay = vec3(0.032, 0.068, 0.135) * smoothstep(-0.22, 0.16, ndlSmooth);
        // Subtle moonlight / orbital blue fill on the night side so continents & oceans subtly read!
        vec3 nightEarthFill = vec3(0.008, 0.018, 0.040);

        vec3 color = albedo * (nightEarthFill + ambientDay + sunColor * directDiff * shadowFactor * 1.48);
        color += albedo * vec3(0.38, 0.14, 0.05) * twi * 0.65;

        // Crisp golden dawn ocean glint
        vec3 H = normalize(L + V);
        float specTight = pow(max(dot(N, H), 0.0), 86.0) * (1.0 - isLand);
        float specBroad = pow(max(dot(N, H), 0.0), 18.0) * (1.0 - isLand);
        color += sunColor * (specTight * 2.1 + specBroad * 0.28) * shadowFactor * day;

        // Vivid dark-side city light constellations (warm amber hubs + coastal filaments right under the shipyard!)
        float nightMask = smoothstep(0.18, -0.06, ndlSmooth);
        float habitable = (0.28 + 0.72 * isLand) * (1.0 - polarIce) * (1.0 - smoothstep(0.20, 0.32, elev));
        float regionCluster = smoothstep(0.28, 0.66, fbm3(d * 13.0 + vec3(4.1, 2.7, 9.2)));
        float coastBias = smoothstep(-0.03, 0.04, elev) * (1.0 - smoothstep(0.05, 0.19, elev)) * 1.3 + 0.55;
        float cityHubs = pow(max(0.0, vnoise(d * 125.0) * vnoise(d * 58.0 + vec3(3.1))), 2.4);
        float cityFine = pow(max(0.0, vnoise(d * 275.0 + vec3(1.2))), 2.6);
        float roadWeb = smoothstep(0.83, 0.94, 1.0 - abs(vnoise(d * 54.0 + q * 1.5) * 2.0 - 1.0));
        float cityIntensity = habitable * regionCluster * coastBias * (cityHubs * 14.5 + cityFine * 1.9 + roadWeb * 0.65 * smoothstep(0.58, 0.86, vnoise(d * 210.0)) * 2.6);
        vec3 cityColor = mix(vec3(1.30, 0.66, 0.18), vec3(1.75, 1.18, 0.58), clamp(cityHubs * 8.0, 0.0, 1.0));
        color += cityColor * min(cityIntensity, 2.4) * nightMask * (1.0 - cShadow * 0.40);

        // Restrained aerial perspective ONLY at extreme grazing angle (keeps continents, clouds & city lights crystal crisp!)
        float ndv = max(dot(N, V), 0.0);
        float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 4.8);
        float sunForward = pow(max(dot(-V, L), 0.0), 3.2);
        vec3 hazeDay = mix(vec3(0.18, 0.46, 1.05), vec3(1.55, 0.62, 0.22), clamp(twi * 1.0 + sunForward * 0.72, 0.0, 1.0));
        float hazeLit = smoothstep(-0.34, 0.14, ndlSmooth);
        color = mix(color, hazeDay * (0.12 + 0.88 * hazeLit), fresnel * 0.56);

        // Crisp subtle terminator cyan-blue rim on night horizon
        color += vec3(0.03, 0.075, 0.165) * fresnel * nightMask * 0.65;

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    depthWrite: true,
  });

  const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
  surfaceMesh.name = 'planet_surface';
  planetGroup.add(surfaceMesh);

  // ── 2. Crisp Swirling Cloud Deck Sphere (clearly visible across dawn terminator & night glow!) ──
  const cloudGeo = new THREE.SphereGeometry(R * 1.0042, 160, 108);
  const cloudMat = new THREE.ShaderMaterial({
    name: 'planetClouds',
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalDir;

      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalDir;

      ${NOISE_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 d = normalize(vLocalDir);

        vec3 p = d * 4.2;
        vec3 warp = vec3(
          fbm3(p * 1.15 + vec3(0.0, 4.1, 1.2)),
          fbm3(p * 1.15 + vec3(5.2, 1.3, 3.7)),
          fbm3(p * 1.15 + vec3(2.8, 7.6, 0.4))
        );
        float bands = sin(d.y * 18.0 + warp.x * 3.1) * 0.14;
        float n = fbm5(p * 1.8 + warp * 1.45) + bands;
        float wisps = fbm3(p * 6.4 - warp * 1.1);
        float density = smoothstep(0.42, 0.72, n * 0.76 + wisps * 0.34);
        if (density < 0.01) discard;

        // 1-tap self-shadow along sun vector for dramatic cloud relief
        vec3 pLit = (d + L * 0.016) * 4.2;
        float nLit = fbm3(pLit * 1.8 + warp * 1.45) + sin((d.y + L.y * 0.016) * 18.0 + warp.x * 3.1) * 0.14;
        float selfShade = clamp(1.0 - (nLit - n) * 5.5, 0.36, 1.22);

        float ndl = dot(N, L);
        float lit = smoothstep(-0.22, 0.22, ndl);
        float twi = exp(-pow((ndl - 0.02) / 0.16, 2.0));

        vec3 dayCol = vec3(1.18, 1.18, 1.22);
        vec3 dawnCol = vec3(1.85, 0.82, 0.34);
        // Night cloud tops catch subtle cool airglow so cloud shapes still read above city lights!
        vec3 nightCol = vec3(0.028, 0.046, 0.095);

        vec3 col = mix(nightCol, dayCol, lit) * selfShade;
        col += dawnCol * twi * 0.82 * (0.45 + 0.55 * selfShade);

        float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
        col += mix(vec3(0.22, 0.48, 0.98), vec3(1.5, 0.65, 0.26), twi) * rim * lit * 0.35;

        float alpha = density * mix(0.24, 0.78, smoothstep(-0.28, 0.12, ndl)) * smoothstep(0.0, 0.12, max(dot(N, V), 0.0));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.name = 'planet_clouds';
  planetGroup.add(cloudMesh);

  // ── 3. Physically Continuous Single-Gradient Atmospheric Limb (NO double bands!) ──
  // Uses exact ray-sphere closest approach height above planet surface for silky ISS sunrise glow.
  const atmosGeo = new THREE.SphereGeometry(R * 1.055, 160, 112);
  const atmosMat = new THREE.ShaderMaterial({
    name: 'planetAtmosphere',
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uPlanetCenter;
      uniform float uPlanetRadius;
      uniform float uAtmosRadius;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 rayOrigin = cameraPosition;
        vec3 rayDir = normalize(vWorldPos - rayOrigin);
        vec3 oc = uPlanetCenter - rayOrigin;
        float tClosest = max(dot(oc, rayDir), 0.0);
        vec3 closestPt = rayOrigin + rayDir * tClosest;
        float rDist = length(closestPt - uPlanetCenter);

        // Normalized altitude above surface: 0 at planet surface, 1 at outer halo edge
        float h = clamp((rDist - uPlanetRadius) / (uAtmosRadius - uPlanetRadius), 0.0, 1.0);
        // Continuous monotonic exponential scale-height decay — ZERO double rings, ZERO hard outer edge!
        float density = exp(-h * 5.2) * (1.0 - smoothstep(0.65, 1.0, h));

        // Sample terminator lighting at the tangent point on the planet limb
        vec3 limbN = normalize(closestPt - uPlanetCenter);
        vec3 L = normalize(uSunDir);
        float ndl = dot(limbN, L);
        float sunVis = smoothstep(-0.42, 0.20, ndl);
        float twi = exp(-pow((ndl + 0.02) / 0.22, 2.0));
        float forwardScatter = pow(max(dot(rayDir, L), 0.0), 4.2);

        // Subtle sapphire-azure upper atmosphere transitioning cleanly into blazing peach-amber right at the surface limb!
        vec3 rayleigh = vec3(0.18, 0.52, 1.38);
        vec3 sunrise = vec3(1.95, 0.78, 0.24);
        float warmMix = clamp((1.0 - h) * 0.65 * twi + forwardScatter * 0.85 + twi * 0.45, 0.0, 1.0);
        vec3 col = mix(rayleigh, sunrise, warmMix);

        // Subtle cool night-side blue edge glow where sun hasn't risen yet
        float nightGlow = (1.0 - sunVis) * 0.09;
        float intensity = density * (sunVis * 1.15 + forwardScatter * 0.55 + nightGlow);

        gl_FragColor = vec4(col * intensity, intensity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
  atmosMesh.name = 'planet_atmosphere';
  planetGroup.add(atmosMesh);

  function setSunDirection(dir) {
    if (!dir) return;
    if (Array.isArray(dir)) sharedUniforms.uSunDir.value.set(dir[0], dir[1], dir[2]).normalize();
    else sharedUniforms.uSunDir.value.copy(dir).normalize();
  }

  function update(t) {
    const rot = t * cfg.rotationRate;
    const cloudRot = t * cfg.cloudRate;
    sharedUniforms.uTime.value = t;
    sharedUniforms.uRotAngle.value = rot;
    sharedUniforms.uCloudAngle.value = cloudRot;
    surfaceMesh.rotation.y = rot;
    cloudMesh.rotation.y = cloudRot;
  }

  return {
    group: planetGroup,
    anchor: planetAnchor,
    sunDirection: sharedUniforms.uSunDir.value,
    setSunDirection,
    update,
  };
}
