import * as THREE from 'three';
import { TILE_STYLES, WATER_LEVEL, waterWorldY } from '../config';
import { TileId } from '../types';
import { WorldGrid } from './worldGrid';

// Smoothly expanding concentric ocean rings beyond the world grid edge -> ~1500x1500 infinite horizon ocean
const OUTER_OCEAN_OFFSETS = [1.5, 3.5, 7, 13, 24, 46, 92, 190, 380, 700];

const WATER_VERTEX_SHADER = /* glsl */ `
  #include <fog_pars_vertex>

  uniform float uTime;
  uniform sampler2D uDepthTex;
  uniform vec2 uWorldSize;

  varying vec3 vWorldPos;
  varying vec2 vGridUv;
  varying float vWaveHeight;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec2 gridUv = (worldPos.xz + uWorldSize * 0.5) / uWorldSize;
    vGridUv = gridUv;

    // Signed inward distance from the inner world boundary (>0 inside, <=0 outside)
    vec2 inward = uWorldSize * 0.5 - abs(worldPos.xz);
    float edgeMargin = min(inward.x, inward.y);
    // Feather seamlessly across the outer ~7 tiles INSIDE the grid into pure deep ocean
    float perimeterBlend = smoothstep(7.0, 0.2, edgeMargin);

    vec4 depthSample = texture2D(uDepthTex, clamp(gridUv, 0.002, 0.998));
    float shoreDist = mix(depthSample.g, 1.0, perimeterBlend);
    float waterMask = mix(depthSample.b, 1.0, perimeterBlend);

    // Calm vertical vertex waves smoothly far out toward the horizon (radial, zero square seam)
    float radialDist = length(worldPos.xz);
    float halfSpan = max(uWorldSize.x, uWorldSize.y) * 0.5;
    float horizonCalm = 1.0 - smoothstep(halfSpan + 110.0, halfSpan + 440.0, radialDist);

    float deepFactor = smoothstep(0.25, 0.9, shoreDist);
    float waveAmp = mix(0.014, 0.068, smoothstep(0.04, 0.45, shoreDist))
                  * smoothstep(0.05, 0.4, waterMask)
                  * horizonCalm;

    float w1 = sin(worldPos.x * 0.38 + uTime * 1.42 + worldPos.z * 0.16);
    float w2 = cos(worldPos.z * 0.46 - uTime * 1.12 + worldPos.x * 0.22);
    float swell = sin(worldPos.x * 0.11 - worldPos.z * 0.09 + uTime * 0.72) * deepFactor * 0.55;
    float wave = (w1 * 0.52 + w2 * 0.48 + swell) * waveAmp;

    worldPos.y += wave;
    vWorldPos = worldPos.xyz;
    vWaveHeight = wave;

    vec4 mvPosition = viewMatrix * worldPos;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  #include <fog_pars_fragment>

  uniform float uTime;
  uniform sampler2D uDepthTex;
  uniform vec2 uWorldSize;
  uniform vec3 uSunDir;
  uniform float uNightFactor;

  varying vec3 vWorldPos;
  varying vec2 vGridUv;
  varying float vWaveHeight;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    v += 0.62 * vnoise(p);
    v += 0.38 * vnoise(p * 2.13 + vec2(17.1, 31.7));
    return v;
  }

  void main() {
    // Signed inward distance from the inner world boundary (>0 inside, <=0 outside)
    vec2 inward = uWorldSize * 0.5 - abs(vWorldPos.xz);
    float edgeMargin = min(inward.x, inward.y);
    // Feather smoothly across the outer ~7 tiles INSIDE the grid so depth, color & alpha
    // reach pure opaque deep ocean BEFORE touching the seabed cliff edge (zero visible seam!)
    float perimeterBlend = smoothstep(7.5, 0.6, edgeMargin);
    float solidEdgeBlend = smoothstep(6.0, 0.8, edgeMargin);

    vec2 uv = clamp(vGridUv, 0.002, 0.998);
    vec4 dSample = texture2D(uDepthTex, uv);
    float depth = mix(dSample.r, 1.0, perimeterBlend);
    float shoreDist = mix(dSample.g, 1.0, perimeterBlend);
    float waterMask = mix(dSample.b, 1.0, perimeterBlend);

    // Discard cleanly under dry inland tiles inside the island grid
    if (edgeMargin > 0.5 && waterMask < 0.03 && shoreDist < 0.02) {
      discard;
    }

    vec2 p = vWorldPos.xz;
    float t = uTime;

    vec3 viewVec = cameraPosition - vWorldPos;
    float camDist = length(viewVec);
    vec3 V = viewVec / max(camDist, 0.0001);
    vec3 L = normalize(uSunDir);

    // Distance-filtered ripple amplitude eliminates horizon aliasing from street-level views
    float detailFade = 1.0 - smoothstep(42.0, 230.0, camDist);

    // Multi-layered procedural wave ripples for crisp stylized normal & caustics
    float nA = fbm2(p * 0.42 + vec2(t * 0.28, -t * 0.19));
    float nB = fbm2(p * 0.78 + vec2(-t * 0.22, t * 0.31) + 9.4);
    float ripple = (nA + nB) * 0.5;

    // Broad open-ocean rolling swell for rich horizon specular trails
    float broadSwell = sin(p.x * 0.13 + p.y * 0.08 + t * 0.75) * 0.5
                     + cos(p.y * 0.15 - p.x * 0.11 - t * 0.62) * 0.5;

    // Analytical finite-difference normal perturbation for sparkling sun/moon glints
    float eps = 0.22;
    float hC = sin(p.x * 0.85 + t * 1.7 + p.y * 0.35) * 0.35
             + cos(p.y * 0.95 - t * 1.35 + p.x * 0.45) * 0.35
             + ripple * 0.65;
    float hX = sin((p.x + eps) * 0.85 + t * 1.7 + p.y * 0.35) * 0.35
             + cos(p.y * 0.95 - t * 1.35 + (p.x + eps) * 0.45) * 0.35
             + fbm2((p + vec2(eps, 0.0)) * 0.52 + vec2(t * 0.26, -t * 0.18)) * 0.65;
    float hZ = sin(p.x * 0.85 + t * 1.7 + (p.y + eps) * 0.35) * 0.35
             + cos((p.y + eps) * 0.95 - t * 1.35 + p.x * 0.45) * 0.35
             + fbm2((p + vec2(0.0, eps)) * 0.52 + vec2(t * 0.26, -t * 0.18)) * 0.65;

    float normalStrength = mix(0.14, 0.48, detailFade);
    float broadSlopeX = cos(p.x * 0.13 + p.y * 0.08 + t * 0.75) * 0.075;
    float broadSlopeZ = -sin(p.y * 0.15 - p.x * 0.11 - t * 0.62) * 0.075;
    vec3 N = normalize(vec3(
      (hC - hX) * normalStrength + broadSlopeX,
      1.0,
      (hC - hZ) * normalStrength + broadSlopeZ
    ));

    // Rich linear-space stylized ocean palette (turquoise shallows -> cerulean -> deep sapphire -> open sea)
    vec3 shallowDay = vec3(0.08, 0.64, 0.66);
    vec3 midDay = vec3(0.025, 0.27, 0.52);
    vec3 deepDay = vec3(0.012, 0.088, 0.27);
    vec3 abyssDay = vec3(0.008, 0.068, 0.22);

    // Nighttime deep indigo ocean palette (subtle moonlit cyan rim on shallows)
    vec3 shallowNight = vec3(0.028, 0.14, 0.23);
    vec3 midNight = vec3(0.012, 0.052, 0.14);
    vec3 deepNight = vec3(0.005, 0.019, 0.068);
    vec3 abyssNight = vec3(0.003, 0.014, 0.052);

    vec3 shallowCol = mix(shallowDay, shallowNight, uNightFactor);
    vec3 midCol = mix(midDay, midNight, uNightFactor);
    vec3 deepCol = mix(deepDay, deepNight, uNightFactor);
    vec3 abyssCol = mix(abyssDay, abyssNight, uNightFactor);

    // Combine true bathymetric depth & shoreline distance for lush tropical shallows
    float depthBlend = clamp(depth * 0.62 + shoreDist * 0.55, 0.0, 1.0);
    vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.04, 0.42, depthBlend));
    waterCol = mix(waterCol, deepCol, smoothstep(0.36, 0.92, depthBlend));

    // Smooth radial open-ocean darkening (completely free of square-grid contour lines!)
    float radialDist = length(vWorldPos.xz);
    float halfSpan = max(uWorldSize.x, uWorldSize.y) * 0.5;
    waterCol = mix(waterCol, abyssCol, smoothstep(halfSpan * 0.82, halfSpan + 95.0, radialDist) * 0.62);

    // Gentle luminous caustic shimmer in turquoise shallows
    float caustic = smoothstep(0.56, 0.84, ripple)
                  * (1.0 - smoothstep(0.06, 0.54, shoreDist))
                  * (1.0 - perimeterBlend);
    waterCol += vec3(0.13, 0.29, 0.28) * caustic * (1.0 - uNightFactor * 0.72);

    // Subtle wave crest brighten & trough deepen
    waterCol *= (0.94 + mix(broadSwell * 0.08, ripple * 0.14, detailFade) + vWaveHeight * 1.3);

    // Animated crisp white shoreline foam ribbons lapping beaches & cliffs
    float foamNoise = (nA - 0.5) * 0.075 + (nB - 0.5) * 0.045;
    float contactFoam = 1.0 - smoothstep(0.035, 0.195, shoreDist + foamNoise);
    contactFoam = smoothstep(0.12, 0.85, contactFoam);
    float wavePhase = sin(shoreDist * 26.0 - t * 2.45 + nA * 4.2);
    float lapRing = smoothstep(0.48, 0.88, wavePhase)
                  * (1.0 - smoothstep(0.08, 0.42, shoreDist))
                  * smoothstep(0.02, 0.09, shoreDist);
    float foamMask = clamp(contactFoam * 0.98 + lapRing * 0.76, 0.0, 1.0) * (1.0 - perimeterBlend);

    // Radiant crisp white in day (tuned for ACES filmic) & silvery moonlit shimmer at night
    vec3 foamCol = mix(vec3(1.16, 1.22, 1.26), vec3(0.52, 0.68, 0.90), uNightFactor);
    waterCol = mix(waterCol, foamCol, foamMask);

    // Sky Fresnel reflection (adapts smoothly to golden sunset & moonlit night, stronger at grazing horizon angles)
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    float sunsetFactor = clamp(1.0 - abs(L.y - 0.22) * 4.0, 0.0, 1.0) * (1.0 - uNightFactor * 0.85);
    vec3 skyReflectDay = mix(vec3(0.28, 0.60, 0.90), vec3(0.98, 0.48, 0.24), sunsetFactor * 0.75);
    vec3 skyReflectNight = vec3(0.09, 0.18, 0.35);
    vec3 skyReflect = mix(skyReflectDay, skyReflectNight, uNightFactor);
    float fresnelStrength = mix(0.44, 0.66, smoothstep(20.0, 180.0, camDist));
    waterCol = mix(waterCol, skyReflect, fresnel * fresnelStrength * (1.0 - foamMask * 0.75));

    // Crisp sun / moonlight specular glints + glittering horizon reflection path
    vec3 lightDir = L.y > 0.03 ? L : normalize(vec3(-L.x, max(0.32, -L.y), -L.z));
    vec3 H = normalize(lightDir + V);
    float ndoth = max(dot(N, H), 0.0);
    float specSharp = pow(ndoth, 110.0);
    float specBroad = pow(ndoth, 22.0);

    vec3 sunSpecCol = mix(vec3(1.0, 0.96, 0.84), vec3(1.0, 0.58, 0.26), sunsetFactor * 0.78);
    vec3 moonSpecCol = vec3(0.62, 0.78, 1.0);
    vec3 specCol = mix(sunSpecCol, moonSpecCol, uNightFactor);
    float specStrength = mix(1.08, 0.68, uNightFactor);

    waterCol += specCol * (specSharp * 1.45 + specBroad * 0.22) * specStrength * (1.0 - foamMask * 0.8);

    // Crystal translucent shallows inside island -> fully opaque sapphire BEFORE the outer seabed edge
    float baseAlpha = mix(0.62, 0.93, smoothstep(0.04, 0.64, depthBlend));
    float openOceanAlpha = mix(baseAlpha, 1.0, solidEdgeBlend);
    float alpha = clamp(max(openOceanAlpha, foamMask * 0.98), 0.0, 1.0);

    // Tight feather right at dry beaches inside the island grid; always solid along & beyond outer sea
    float shoreFeather = mix(smoothstep(0.01, 0.14, max(waterMask, shoreDist * 2.8)), 1.0, perimeterBlend);
    alpha *= shoreFeather;

    gl_FragColor = vec4(waterCol, alpha);
    #include <fog_fragment>
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function buildInfiniteOceanGeometry(width: number, height: number): THREE.BufferGeometry {
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const innerSegX = Math.min(width, 80);
  const innerSegZ = Math.min(height, 80);

  const xs: number[] = [];
  for (let i = OUTER_OCEAN_OFFSETS.length - 1; i >= 0; i--) {
    xs.push(-halfW - OUTER_OCEAN_OFFSETS[i]);
  }
  for (let i = 0; i <= innerSegX; i++) {
    xs.push(-halfW + (width * i) / innerSegX);
  }
  for (let i = 0; i < OUTER_OCEAN_OFFSETS.length; i++) {
    xs.push(halfW + OUTER_OCEAN_OFFSETS[i]);
  }

  const zs: number[] = [];
  for (let i = OUTER_OCEAN_OFFSETS.length - 1; i >= 0; i--) {
    zs.push(-halfH - OUTER_OCEAN_OFFSETS[i]);
  }
  for (let i = 0; i <= innerSegZ; i++) {
    zs.push(-halfH + (height * i) / innerSegZ);
  }
  for (let i = 0; i < OUTER_OCEAN_OFFSETS.length; i++) {
    zs.push(halfH + OUTER_OCEAN_OFFSETS[i]);
  }

  const nx = xs.length;
  const nz = zs.length;
  const positions = new Float32Array(nx * nz * 3);
  const normals = new Float32Array(nx * nz * 3);

  let p = 0;
  for (let iz = 0; iz < nz; iz++) {
    const z = zs[iz];
    for (let ix = 0; ix < nx; ix++) {
      positions[p] = xs[ix];
      positions[p + 1] = 0;
      positions[p + 2] = z;

      normals[p] = 0;
      normals[p + 1] = 1;
      normals[p + 2] = 0;
      p += 3;
    }
  }

  const quadCount = (nx - 1) * (nz - 1);
  const indices = new Uint32Array(quadCount * 6);
  let idx = 0;
  for (let iz = 0; iz < nz - 1; iz++) {
    const row0 = iz * nx;
    const row1 = (iz + 1) * nx;
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = row0 + ix;
      const b = row1 + ix;
      const c = row1 + ix + 1;
      const d = row0 + ix + 1;
      indices[idx++] = a;
      indices[idx++] = b;
      indices[idx++] = c;
      indices[idx++] = a;
      indices[idx++] = c;
      indices[idx++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

export class WaterMeshManager {
  private readonly scene: THREE.Scene;
  private grid: WorldGrid;
  private readonly group = new THREE.Group();

  private surfaceMesh: THREE.Mesh | null = null;
  private depthTexture: THREE.DataTexture | null = null;
  private texData: Uint8Array = new Uint8Array(0);
  private distField: Float32Array = new Float32Array(0);

  private readonly surfaceMaterial: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene, grid: WorldGrid) {
    this.scene = scene;
    this.grid = grid;

    this.group.name = 'StylizedInfiniteOcean';
    this.scene.add(this.group);

    this.surfaceMaterial = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uDepthTex: { value: null },
          uWorldSize: { value: new THREE.Vector2(grid.width, grid.height) },
          uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
          uNightFactor: { value: 0 },
        },
      ]),
      transparent: true,
      depthWrite: false,
      fog: true,
      side: THREE.FrontSide,
    });

    this.rebuildSurfaceGeometry();
    this.refreshDepthTexture();
  }

  private rebuildSurfaceGeometry(): void {
    if (this.surfaceMesh) {
      this.group.remove(this.surfaceMesh);
      this.surfaceMesh.geometry.dispose();
      this.surfaceMesh = null;
    }

    const w = this.grid.width;
    const h = this.grid.height;

    const geo = buildInfiniteOceanGeometry(w, h);
    const mesh = new THREE.Mesh(geo, this.surfaceMaterial);
    mesh.position.set(0, waterWorldY(), 0);
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.surfaceMesh = mesh;

    this.surfaceMaterial.uniforms.uWorldSize.value.set(w, h);
  }

  private allocateDepthTexture(): void {
    const w = this.grid.width;
    const h = this.grid.height;
    const len = w * h;

    if (this.depthTexture) {
      this.depthTexture.dispose();
      this.depthTexture = null;
    }

    this.texData = new Uint8Array(len * 4);
    this.distField = new Float32Array(len);

    const tex = new THREE.DataTexture(this.texData, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.flipY = false;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    this.depthTexture = tex;
    this.surfaceMaterial.uniforms.uDepthTex.value = tex;
  }

  setGrid(grid: WorldGrid): void {
    const sizeChanged = grid.width !== this.grid.width || grid.height !== this.grid.height;
    this.grid = grid;

    if (sizeChanged || !this.surfaceMesh) {
      this.rebuildSurfaceGeometry();
    }
    if (sizeChanged || !this.depthTexture) {
      this.allocateDepthTexture();
    }
    this.refreshDepthTexture();
  }

  refreshDepthTexture(): void {
    const w = this.grid.width;
    const h = this.grid.height;
    const len = w * h;

    if (!this.depthTexture || this.texData.length !== len * 4) {
      this.allocateDepthTexture();
    }

    const dist = this.distField;
    const tileTypes = this.grid.tileTypes;
    const elevation = this.grid.elevation;
    const INF = 1e4;

    // Initialize distance-to-shoreline field (0 on dry land/ice, INF on open water)
    for (let i = 0; i < len; i++) {
      const tile = tileTypes[i] as TileId;
      dist[i] = TILE_STYLES[tile].water ? INF : 0;
    }

    // Fast 2-pass Chamfer Euclidean distance transform (sub-millisecond even at 128x128)
    const SQRT2 = 1.41421356;

    // Forward pass (NW -> SE)
    for (let z = 0; z < h; z++) {
      const row = z * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        let d = dist[i];
        if (d === 0) continue;

        if (x > 0) {
          const dL = dist[i - 1] + 1.0;
          if (dL < d) d = dL;
        }
        if (z > 0) {
          const up = i - w;
          const dU = dist[up] + 1.0;
          if (dU < d) d = dU;
          if (x > 0) {
            const dUL = dist[up - 1] + SQRT2;
            if (dUL < d) d = dUL;
          }
          if (x < w - 1) {
            const dUR = dist[up + 1] + SQRT2;
            if (dUR < d) d = dUR;
          }
        }
        dist[i] = d;
      }
    }

    // Backward pass (SE -> NW)
    for (let z = h - 1; z >= 0; z--) {
      const row = z * w;
      for (let x = w - 1; x >= 0; x--) {
        const i = row + x;
        let d = dist[i];
        if (d === 0) continue;

        if (x < w - 1) {
          const dR = dist[i + 1] + 1.0;
          if (dR < d) d = dR;
        }
        if (z < h - 1) {
          const dn = i + w;
          const dD = dist[dn] + 1.0;
          if (dD < d) d = dD;
          if (x < w - 1) {
            const dDR = dist[dn + 1] + SQRT2;
            if (dDR < d) d = dDR;
          }
          if (x > 0) {
            const dDL = dist[dn - 1] + SQRT2;
            if (dDL < d) d = dDL;
          }
        }
        dist[i] = d;
      }
    }

    // Pack into RGBA DataTexture:
    // R = normalized water depth, G = normalized shoreline distance, B = water mask
    const maxShoreDist = 7.5;
    const data = this.texData;
    for (let i = 0; i < len; i++) {
      const tile = tileTypes[i] as TileId;
      const isW = TILE_STYLES[tile].water;
      const p = i * 4;

      if (isW) {
        const depthNorm = Math.max(0, Math.min(1, (WATER_LEVEL - elevation[i]) / WATER_LEVEL));
        const shoreNorm = Math.max(0, Math.min(1, dist[i] / maxShoreDist));
        data[p] = Math.round(depthNorm * 255);
        data[p + 1] = Math.round(shoreNorm * 255);
        data[p + 2] = 255;
        data[p + 3] = 255;
      } else {
        data[p] = 0;
        data[p + 1] = 0;
        data[p + 2] = 0;
        data[p + 3] = 255;
      }
    }

    if (this.depthTexture) {
      this.depthTexture.needsUpdate = true;
    }

    this.grid.waterDirty = false;
  }

  update(elapsedTime: number, sunDirection: THREE.Vector3, nightFactor: number): void {
    if (this.grid.waterDirty) {
      this.refreshDepthTexture();
    }

    this.surfaceMaterial.uniforms.uTime.value = elapsedTime;
    this.surfaceMaterial.uniforms.uSunDir.value.copy(sunDirection).normalize();
    this.surfaceMaterial.uniforms.uNightFactor.value = nightFactor;
  }

  dispose(): void {
    if (this.surfaceMesh) {
      this.group.remove(this.surfaceMesh);
      this.surfaceMesh.geometry.dispose();
      this.surfaceMesh = null;
    }
    if (this.depthTexture) {
      this.depthTexture.dispose();
      this.depthTexture = null;
    }
    this.scene.remove(this.group);
    this.surfaceMaterial.dispose();
  }
}
