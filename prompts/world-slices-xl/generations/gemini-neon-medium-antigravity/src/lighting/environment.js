import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { applyAllDeferredCSM } from '../core/textures.js';

// Golden hour sun: elevation ~14 deg, azimuth ~215 deg clockwise from -Z (North)
const SUN_ELEVATION_RAD = THREE.MathUtils.degToRad(14.0);
const SUN_AZIMUTH_RAD = THREE.MathUtils.degToRad(215.0);

const _sunPosDir = new THREE.Vector3(
  Math.sin(SUN_AZIMUTH_RAD) * Math.cos(SUN_ELEVATION_RAD),
  Math.sin(SUN_ELEVATION_RAD),
  -Math.cos(SUN_AZIMUTH_RAD) * Math.cos(SUN_ELEVATION_RAD)
).normalize();

const _lightTravelDir = _sunPosDir.clone().negate().normalize();

let _scene = null;
let _camera = null;
let _csm = null;
let _hemiLight = null;
let _skyMesh = null;
let _cloudTopMesh = null;
let _cloudBaseMesh = null;

// Fixed-size pool of hardware PointLights to avoid WebGL shader recompiles when culling local lights
const MAX_ACTIVE_LOCAL_LIGHTS = 8;
const _localLightPool = [];
const _registeredLocalLights = [];
const _tmpWorldPos = new THREE.Vector3();
const _tmpCandidates = [];

const _atmosphereUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: _sunPosDir.clone() },
  uSunColor: { value: new THREE.Color(0xffbe78) },
  uSkyZenith: { value: new THREE.Color(0x16305c) },
  uSkyMid: { value: new THREE.Color(0x4b6a94) },
  uSkyHorizon: { value: new THREE.Color(0xffb478) },
  uHazeDensity: { value: 0.00014 },
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function createSkyDome() {
  const geom = new THREE.SphereGeometry(22000, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uSunDir: _atmosphereUniforms.uSunDir,
      uSunColor: _atmosphereUniforms.uSunColor,
      uSkyZenith: _atmosphereUniforms.uSkyZenith,
      uSkyMid: _atmosphereUniforms.uSkyMid,
      uSkyHorizon: _atmosphereUniforms.uSkyHorizon,
      uTime: _atmosphereUniforms.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        // MOTIVAZIONE: camera.far scende fino a 8 km vicino al suolo, mentre la cupola ha raggio 22 km:
        // senza questo la cupola veniva tagliata dal far plane e il cielo restava nero.
        vec4 clip = projectionMatrix * viewMatrix * wp;
        clip.z = clip.w * 0.99999;
        gl_Position = clip;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyMid;
      uniform vec3 uSkyHorizon;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.25, 1.0);

        // Zenith -> mid-sky -> golden-peach horizon gradient
        float tHoriz = pow(1.0 - clamp(max(dir.y, 0.0), 0.0, 1.0), 3.4);
        float tMid = smoothstep(0.02, 0.45, max(dir.y, 0.0));
        vec3 col = mix(uSkyMid, uSkyZenith, tMid);
        col = mix(col, uSkyHorizon, tHoriz * 0.92);

        // Below-horizon atmospheric underglow matching cloud sea rim
        if (dir.y < 0.0) {
          float tBelow = smoothstep(0.0, -0.18, dir.y);
          col = mix(uSkyHorizon * 0.95, vec3(0.24, 0.28, 0.42), tBelow);
        }

        // Mie forward scattering halo + crisp solar disc
        float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
        float mieWide = pow(sunCos, 5.0) * 0.36;
        float mieTight = pow(sunCos, 48.0) * 0.72;
        float sunDisc = smoothstep(0.99935, 0.99975, sunCos) * 4.5;

        // Warm golden azimuth band along horizon toward sun
        float horizSun = pow(sunCos, 2.2) * pow(1.0 - abs(dir.y), 4.0) * 0.45;
        col += uSunColor * (mieWide + mieTight + horizSun) + vec3(1.0, 0.92, 0.78) * sunDisc;

        // Subtle high-altitude cirrus wisps (pure f(t))
        if (dir.y > 0.04) {
          vec2 cUv = dir.xz / (dir.y + 0.14) * 1.4 + vec2(uTime * 0.0025, -uTime * 0.0012);
          float wisp = noise2(cUv * 2.2) * 0.6 + noise2(cUv * 5.1) * 0.4;
          float cMask = smoothstep(0.58, 0.85, wisp) * smoothstep(0.04, 0.24, dir.y) * (1.0 - smoothstep(0.45, 0.85, dir.y));
          vec3 wispCol = mix(vec3(0.95, 0.76, 0.62), vec3(1.15, 0.88, 0.64), pow(sunCos, 2.0));
          col = mix(col, wispCol, cMask * 0.28);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = 'sky_dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return mesh;
}

function createCloudSea() {
  // Lower opaque cloud deck at y = -915m so no void shows between billows
  const baseGeom = new THREE.CircleGeometry(19500, 96);
  baseGeom.rotateX(-Math.PI / 2);
  const baseMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: _atmosphereUniforms.uTime,
      uSunDir: _atmosphereUniforms.uSunDir,
      uSkyHorizon: _atmosphereUniforms.uSkyHorizon,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyHorizon;
      varying vec3 vWorldPos;

      float h21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float n2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
          mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        float r = length(vWorldPos.xz);
        vec2 uv = vWorldPos.xz * 0.00055 + vec2(uTime * 0.006, uTime * 0.0025);
        float f = n2(uv) * 0.65 + n2(uv * 2.3) * 0.35;
        vec3 coolBase = mix(vec3(0.21, 0.25, 0.38), vec3(0.38, 0.42, 0.56), f);
        // Subtle warm bounce from central molten core below
        float coreGlow = exp(-r * 0.0035) * 0.45;
        coolBase += vec3(0.95, 0.36, 0.08) * coreGlow;
        // Blend smoothly to horizon haze at outer rim
        float hFade = smoothstep(5500.0, 17500.0, r);
        vec3 col = mix(coolBase, uSkyHorizon * 0.92, hFade);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const baseMesh = new THREE.Mesh(baseGeom, baseMat);
  baseMesh.position.y = -915;
  baseMesh.name = 'cloud_sea_base';
  baseMesh.frustumCulled = false;

  // Upper billowy cloud tops at y = -850m (drifting pure f(t), warm gold tops + cool blue-violet undersides)
  const topGeom = new THREE.RingGeometry(1, 18500, 128, 48);
  topGeom.rotateX(-Math.PI / 2);
  const topMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: _atmosphereUniforms.uTime,
      uSunDir: _atmosphereUniforms.uSunDir,
      uSunColor: _atmosphereUniforms.uSunColor,
      uSkyHorizon: _atmosphereUniforms.uSkyHorizon,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vBillow;

      float vHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.19);
        return fract(p.x * p.y);
      }
      float vNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(vHash(i), vHash(i + vec2(1.0, 0.0)), f.x),
          mix(vHash(i + vec2(0.0, 1.0)), vHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec3 pos = position;
        vec2 drift = pos.xz * 0.00075 + vec2(uTime * 0.0075, uTime * 0.003);
        float billow = vNoise(drift) * 0.65 + vNoise(drift * 2.2) * 0.35;
        pos.y += (billow - 0.35) * 58.0;
        vBillow = billow;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyHorizon;
      varying vec3 vWorldPos;
      varying float vBillow;

      float cHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 37.1);
        return fract(p.x * p.y);
      }
      float cNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x),
          mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float cFbm(vec2 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          s += a * cNoise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return s;
      }

      void main() {
        float r = length(vWorldPos.xz);
        vec2 p = vWorldPos.xz * 0.0011 + vec2(uTime * 0.009, uTime * 0.0038);
        float density = cFbm(p);
        float detail = cFbm(p * 2.8 - vec2(uTime * 0.004, 0.0));
        float h = density * 0.72 + detail * 0.28;

        // Compute soft directional slope gradient toward sun for cloud crest illumination
        vec2 sunStep = normalize(uSunDir.xz) * 0.08;
        float hSun = cFbm(p + sunStep) * 0.72 + detail * 0.28;
        float crest = clamp((h - hSun) * 5.2 + 0.52, 0.0, 1.0);

        vec3 coolShadow = vec3(0.32, 0.37, 0.54);
        vec3 warmMid = vec3(0.84, 0.67, 0.58);
        vec3 goldCrest = vec3(1.14, 0.87, 0.62);

        vec3 col = mix(coolShadow, warmMid, smoothstep(0.28, 0.68, h));
        col = mix(col, goldCrest, smoothstep(0.42, 0.88, crest * h * 1.35));

        // Subtle warm molten core glow from central shaft
        float coreWarmth = exp(-r * 0.0032) * 0.42;
        col += vec3(1.0, 0.42, 0.1) * coreWarmth;

        // Aerial haze toward horizon
        float distFade = smoothstep(5000.0, 17800.0, r);
        col = mix(col, uSkyHorizon * 0.95, distFade);

        float alpha = smoothstep(0.28, 0.62, h + vBillow * 0.15) * (1.0 - smoothstep(16200.0, 18500.0, r));
        gl_FragColor = vec4(col, clamp(alpha * 0.94, 0.0, 1.0));
      }
    `,
  });
  const topMesh = new THREE.Mesh(topGeom, topMat);
  topMesh.position.y = -850;
  topMesh.name = 'cloud_sea_tops';
  topMesh.frustumCulled = false;

  return { baseMesh, topMesh };
}

export function initEnvironment(scene, camera, _renderer = null) {
  _scene = scene;
  _camera = camera;

  // Hemisphere cool-blue sky fill / warm ground bounce
  _hemiLight = new THREE.HemisphereLight(0x5878a8, 0x8f6242, 0.9);
  _hemiLight.name = 'env_hemisphere_light';
  scene.add(_hemiLight);

  // 4-cascade CSM for golden-hour sun
  _csm = new CSM({
    camera,
    parent: scene,
    cascades: 4,
    maxFar: 5200,
    mode: 'practical',
    shadowMapSize: 2048,
    shadowBias: -0.00025,
    lightDirection: _lightTravelDir.clone(),
    lightIntensity: 3.4,
    lightNear: 1,
    lightFar: 7500,
    lightMargin: 450,
  });
  _csm.fade = true;

  for (let i = 0; i < _csm.lights.length; i++) {
    const l = _csm.lights[i];
    l.color.setHex(0xffbe78);
    l.intensity = 3.4;
    l.shadow.normalBias = 0.045;
  }
  _csm.updateFrustums();

  // Attach CSM to any materials registered before environment initialized (e.g. M1 terrain/cutfaces)
  applyAllDeferredCSM(_csm);

  // Sky Dome & Endless Cloud Sea
  _skyMesh = createSkyDome();
  scene.add(_skyMesh);

  const clouds = createCloudSea();
  _cloudBaseMesh = clouds.baseMesh;
  _cloudTopMesh = clouds.topMesh;
  scene.add(_cloudBaseMesh);
  scene.add(_cloudTopMesh);

  // Fixed pool of local hardware PointLights (zero runtime shader recompiles)
  if (_localLightPool.length === 0) {
    for (let i = 0; i < MAX_ACTIVE_LOCAL_LIGHTS; i++) {
      const pl = new THREE.PointLight(0xffb86c, 0, 120, 1.5);
      pl.name = `local_light_pool_${i}`;
      pl.position.set(0, -9999, 0);
      scene.add(pl);
      _localLightPool.push(pl);
    }
  }

  return {
    csm: _csm,
    hemiLight: _hemiLight,
    skyMesh: _skyMesh,
    cloudBaseMesh: _cloudBaseMesh,
    cloudTopMesh: _cloudTopMesh,
    atmosphereUniforms: _atmosphereUniforms,
  };
}

export function getCSM() {
  return _csm;
}

export function getSunDirection() {
  return _sunPosDir.clone();
}

export function getAtmosphereUniforms() {
  return _atmosphereUniforms;
}

/**
 * Register a wedge-local PointLight / SpotLight for distance-culled pooled evaluation.
 * Keeps hardware active PointLight count constant to prevent WebGL shader recompiles.
 */
export function registerLocalLight(wedgeIdx, light, maxDist = 450) {
  if (!light) return null;
  const entry = {
    wedgeIdx,
    light,
    maxDist: Math.max(20, maxDist),
    baseIntensity: light.intensity ?? 1.0,
    baseDistance: light.distance || 80,
    baseDecay: light.decay ?? 1.5,
    baseColor: light.color ? light.color.clone() : new THREE.Color(0xffbe78),
  };
  // Disable direct rendering of the source light; pooled lights drive GPU shading
  light.visible = false;
  _registeredLocalLights.push(entry);
  return entry;
}

/**
 * Dynamic per-frame clip planes (no logarithmicDepthBuffer needed).
 * Supports both:
 *   updateCameraClipPlanes(camera, camWorldPos, groundY)
 *   updateCameraClipPlanes(camera, csm, camWorldPos, groundY)
 */
export function updateCameraClipPlanes(camera, arg2, arg3 = 0, arg4 = 0) {
  if (!camera) return;
  let csm = _csm;
  let camWorldPos = arg2;
  let groundY = arg3;

  if (arg2 && typeof arg2.updateFrustums === 'function') {
    csm = arg2;
    camWorldPos = arg3;
    groundY = arg4;
  }

  const pos = camWorldPos || camera.position;
  const gY = typeof groundY === 'number' && Number.isFinite(groundY) ? groundY : 0;
  const altitude = Math.max(2, pos.y - Math.max(0, gY));
  const distOrigin = Math.hypot(pos.x, pos.y, pos.z);

  camera.near = clamp(altitude * 0.08, 0.35, 35.0);
  camera.far = clamp(distOrigin + 9000, 8000, 24000);
  camera.updateProjectionMatrix();

  if (csm) {
    csm.updateFrustums();
    csm.update();
  }
}

/**
 * Pure f(t, camera) environment update: cloud drift, sky sun state, CSM update,
 * and deterministic nearest-N local light pooling.
 */
export function updateEnvironment(t = 0, camera = _camera) {
  _atmosphereUniforms.uTime.value = t;

  if (camera) {
    if (_skyMesh) {
      _skyMesh.position.copy(camera.position);
    }

    // Distance-cull & assign nearest local lights deterministically to fixed GPU pool
    _tmpCandidates.length = 0;
    const camX = camera.position.x;
    const camY = camera.position.y;
    const camZ = camera.position.z;

    for (let i = 0; i < _registeredLocalLights.length; i++) {
      const reg = _registeredLocalLights[i];
      const src = reg.light;
      if (!src) continue;
      src.updateWorldMatrix(true, false);
      _tmpWorldPos.setFromMatrixPosition(src.matrixWorld);
      const dx = _tmpWorldPos.x - camX;
      const dy = _tmpWorldPos.y - camY;
      const dz = _tmpWorldPos.z - camZ;
      const distSq = dx * dx + dy * dy + dz * dz;
      const maxSq = reg.maxDist * reg.maxDist;
      if (distSq <= maxSq) {
        const dist = Math.sqrt(distSq);
        const fade = 1.0 - THREE.MathUtils.smoothstep(dist, reg.maxDist * 0.78, reg.maxDist);
        _tmpCandidates.push({
          reg,
          distSq,
          wx: _tmpWorldPos.x,
          wy: _tmpWorldPos.y,
          wz: _tmpWorldPos.z,
          fade,
        });
      }
    }

    _tmpCandidates.sort((a, b) => a.distSq - b.distSq);

    for (let i = 0; i < _localLightPool.length; i++) {
      const pl = _localLightPool[i];
      if (i < _tmpCandidates.length) {
        const c = _tmpCandidates[i];
        const intensity = (c.reg.light.intensity || c.reg.baseIntensity) * c.fade;
        pl.position.set(c.wx, c.wy, c.wz);
        pl.color.copy(c.reg.light.color || c.reg.baseColor);
        pl.intensity = intensity;
        pl.distance = c.reg.baseDistance;
        pl.decay = c.reg.baseDecay;
      } else {
        pl.intensity = 0;
        pl.position.set(0, -9999, 0);
      }
    }
  }

  if (_csm) {
    _csm.update();
  }
}
