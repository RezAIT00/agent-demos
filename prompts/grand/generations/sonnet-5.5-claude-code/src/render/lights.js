// Light rig: amber stage "sun" (key) and soft skylight, each with shadow cascades fitted to what
// the camera is looking at; warm bounce from the golden floor; lantern glow map; hall beams.
// Areas never create directional or hemisphere lights (it would shift the shader's light order)
// and never toggle a light's visibility (it recompiles every shader): set intensity 0 instead.
import { SKY, radiance } from './environment.js';

const TAU = Math.PI * 2;

export function createLights(THREE, scene, { quality = 'film', shadowSize, world = scene } = {}) {
  const film = quality !== 'live';
  const mapSize = shadowSize || (film ? 4096 : 2048);

  const settings = {
    keyColor: new THREE.Color().setRGB(1.0, 0.84, 0.66),
    keyIntensity: 5.8,
    keyAngle: 0.028, // radius of the sun's disk in radians: soft, contact-hardening shadows
    keyDirection: new THREE.Vector3(...SKY.sunDir),
    skyGain: 5.2,
    liveSkyColor: new THREE.Color().setRGB(0.28, 0.46, 1.0),
    liveSkyIntensity: 1.3,
    liveSkyDirection: new THREE.Vector3(0.50, 0.72, -0.48).normalize(),
    bounceColor: new THREE.Color().setRGB(0.30, 0.27, 0.52),
    bounceIntensity: 1.5,
    // the pool of stage light: full inside 'inner' of the centre (xz), 'dim' beyond 'outer'.
    // It holds the piano, the city's far corner and the child; the curtain and the house stay dark.
    pool: { x: 100, z: -800, inner: 2150, outer: 3200, dim: 0.03 },
    // whole-piano bounds used by the far cascade when the camera is inside the city
    bounds: { center: new THREE.Vector3(0, 0, -1250), radius: 1750 },
  };

  const make = (name, size) => {
    const light = new THREE.DirectionalLight(0xffffff, 0);
    light.name = name;
    light.castShadow = true;
    light.shadow.mapSize.set(size, size);
    scene.add(light, light.target);
    return light;
  };
  // Order matters: chunks.js addresses them by index.
  const key = make('grand-key', mapSize);
  const keyNear = make('grand-key-near', mapSize);
  const sky = make('grand-sky', film ? mapSize / 2 : mapSize);
  const skyNear = film ? make('grand-sky-near', mapSize / 2) : null;
  const bounce = new THREE.HemisphereLight(0x000000, settings.bounceColor, settings.bounceIntensity);
  scene.add(bounce);

  const fit = { near: new THREE.Vector3(), far: new THREE.Vector3(), rNear: 40, rFar: 1750, snap: !film };

  const bx = new THREE.Vector3(), by = new THREE.Vector3(), tmp = new THREE.Vector3(), centre = new THREE.Vector3();
  const basis = (dir) => {
    bx.set(0, 1, 0).cross(dir);
    if (bx.lengthSq() < 1e-6) bx.set(1, 0, 0);
    bx.normalize();
    by.crossVectors(dir, bx);
  };

  function place(light, centreScene, radius, dir) {
    const size = light.shadow.mapSize.x;
    const texel = (2 * radius) / size;
    centre.copy(centreScene);
    if (fit.snap) {
      basis(dir);
      const u = Math.round(centre.dot(bx) / texel) * texel - centre.dot(bx);
      const v = Math.round(centre.dot(by) / texel) * texel - centre.dot(by);
      centre.addScaledVector(bx, u).addScaledVector(by, v);
    }
    const depth = Math.max(radius * 1.8, 2600);
    light.target.position.copy(centre);
    light.position.copy(centre).addScaledVector(dir, depth);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    const cam = light.shadow.camera;
    cam.left = cam.bottom = -radius;
    cam.right = cam.top = radius;
    cam.near = 1;
    cam.far = depth * 2;
    cam.updateProjectionMatrix();
    light.shadow.normalBias = texel * 1.4;
    light.shadow.bias = -(texel * 0.6) / (depth * 2);
    light.shadow.radius = film ? 1.0 : 2.0;
  }

  /**
   * Fit the cascades. focus: absolute world point, halfHeight: half the view height there.
   * origin: floating origin of this frame.
   */
  function fitShadows(focus, halfHeight, origin) {
    fit.rNear = Math.min(5000, Math.max(9, halfHeight * 1.5));
    fit.rFar = Math.min(60000, Math.max(settings.bounds.radius, fit.rNear * 8));
    fit.near.copy(focus).sub(origin);
    const inside = fit.rFar <= settings.bounds.radius * 1.001;
    fit.far.copy(inside ? settings.bounds.center : focus).sub(origin);
  }

  const dir = new THREE.Vector3();
  const skyDir = new THREE.Vector3();

  // importance-sampled directions for the soft skylight
  const cones = [
    { dir: SKY.moonDir, radius: SKY.moonRadius * 1.25, weight: 0.20 },
    { dir: SKY.boxes[0].dir, radius: 0.37, weight: 0.22 },
    { dir: SKY.boxes[1].dir, radius: 0.38, weight: 0.14 },
  ].map((c) => ({ ...c, cos: Math.cos(c.radius), v: new THREE.Vector3(...c.dir) }));
  const hemiWeight = 1 - cones.reduce((s, c) => s + c.weight, 0);

  function coneDirection(axis, angle, u1, u2, out) {
    const cosT = 1 - u1 * (1 - Math.cos(angle));
    const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
    basis(axis);
    return out.copy(axis).multiplyScalar(cosT)
      .addScaledVector(bx, sinT * Math.cos(TAU * u2))
      .addScaledVector(by, sinT * Math.sin(TAU * u2));
  }

  function sampleSky(choice, u1, u2) {
    let acc = hemiWeight;
    if (choice < acc) {
      // cosine weighted about +Y
      const r = Math.sqrt(u1);
      skyDir.set(r * Math.cos(TAU * u2), Math.sqrt(Math.max(0, 1 - u1)), r * Math.sin(TAU * u2));
    } else {
      let cone = cones[cones.length - 1];
      for (const c of cones) {
        acc += c.weight;
        if (choice < acc) { cone = c; break; }
      }
      coneDirection(cone.v, cone.radius, u1, u2, skyDir);
    }
    let pdf = (hemiWeight * Math.max(skyDir.y, 0)) / Math.PI;
    for (const c of cones) if (skyDir.dot(c.v) >= c.cos) pdf += c.weight / (TAU * (1 - c.cos));
    return pdf;
  }

  /** Per sub-sample: jitter the sun, pick a sky direction, aim the shadow cameras. */
  function applySample(s) {
    const k = settings.keyDirection.clone().normalize();
    coneDirection(k, settings.keyAngle, s.kx, s.ky, dir);
    place(key, fit.far, fit.rFar, dir);
    place(keyNear, fit.near, fit.rNear, dir);
    key.color.copy(settings.keyColor);
    key.intensity = settings.keyIntensity;

    const pdf = sampleSky(s.sc, s.sx, s.sy);
    const L = radiance([skyDir.x, skyDir.y, skyDir.z]);
    const g = pdf > 1e-4 ? settings.skyGain / pdf : 0;
    // clamp the rare very bright sample so 64 of them stay clean
    const peak = Math.max(L[0], L[1], L[2]) * g;
    const c = peak > 9 ? 9 / peak : 1;
    sky.color.setRGB(L[0] * g * c, L[1] * g * c, L[2] * g * c);
    sky.intensity = 1;
    place(sky, fit.far, fit.rFar, skyDir);
    place(skyNear, fit.near, fit.rNear * 1.6, skyDir);
    bounce.color.setRGB(0, 0, 0);
    bounce.groundColor.copy(settings.bounceColor);
    bounce.intensity = settings.bounceIntensity;
    syncPool();
  }

  /** Live path: fixed sun and sky directions, soft PCF shadows. */
  function applyLive() {
    dir.copy(settings.keyDirection).normalize();
    place(key, fit.far, fit.rFar, dir);
    place(keyNear, fit.near, fit.rNear, dir);
    key.color.copy(settings.keyColor);
    key.intensity = settings.keyIntensity;
    sky.color.copy(settings.liveSkyColor);
    sky.intensity = settings.liveSkyIntensity;
    place(sky, fit.near, fit.rNear * 3, settings.liveSkyDirection);
    bounce.groundColor.copy(settings.bounceColor);
    bounce.intensity = settings.bounceIntensity;
    syncPool();
  }

  // ---------------------------------------------------------------- lantern glow
  const glows = [];
  const GLOW = { x0: -900, z0: -2900, w: 1800, h: 3200, texel: 2.0 };
  const glowUniforms = {
    uGlowMap: { value: new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType) },
    uGlowRect: { value: new THREE.Vector4(GLOW.x0, GLOW.z0, GLOW.w, GLOW.h) },
    uGlowGain: { value: 1 },
    uGrandOrigin: { value: new THREE.Vector3() },
    uPool: { value: new THREE.Vector4() },
    uPoolDim: { value: 0.05 },
  };
  const syncPool = () => {
    const p = settings.pool;
    glowUniforms.uPool.value.set(p.x, p.z, p.inner, p.outer);
    glowUniforms.uPoolDim.value = p.dim;
  };
  glowUniforms.uGlowMap.value.needsUpdate = true;

  /**
   * Warm light a lantern or lit window throws on the city around it (static).
   * {position:[x,y,z], color, intensity (irradiance close by), radius (reach, units)}
   */
  function addGlow({ position, color = '#ffa53a', intensity = 1.6, radius = 12 }) {
    const c = new THREE.Color(color);
    glows.push({ x: position[0] ?? position.x, y: position[1] ?? position.y, z: position[2] ?? position.z, r: c.r * intensity, g: c.g * intensity, b: c.b * intensity, radius });
  }

  function buildGlowMap() {
    if (!glows.length) return;
    const nx = Math.round(GLOW.w / GLOW.texel), nz = Math.round(GLOW.h / GLOW.texel);
    const rgb = new Float32Array(nx * nz * 3), hw = new Float32Array(nx * nz), hs = new Float32Array(nx * nz);
    for (const g of glows) {
      const R = g.radius, core = Math.max(1.6, R * 0.22);
      const i0 = Math.max(0, Math.floor((g.x - R - GLOW.x0) / GLOW.texel)), i1 = Math.min(nx - 1, Math.ceil((g.x + R - GLOW.x0) / GLOW.texel));
      const j0 = Math.max(0, Math.floor((g.z - R - GLOW.z0) / GLOW.texel)), j1 = Math.min(nz - 1, Math.ceil((g.z + R - GLOW.z0) / GLOW.texel));
      const lum = g.r * 0.3 + g.g * 0.6 + g.b * 0.1;
      for (let j = j0; j <= j1; j++) {
        const dz = GLOW.z0 + (j + 0.5) * GLOW.texel - g.z;
        for (let i = i0; i <= i1; i++) {
          const dx = GLOW.x0 + (i + 0.5) * GLOW.texel - g.x;
          const d2 = dx * dx + dz * dz;
          if (d2 >= R * R) continue;
          const win = (1 - d2 / (R * R)) ** 2;
          const f = win / (1 + d2 / (core * core));
          const k = j * nx + i;
          rgb[k * 3] += g.r * f;
          rgb[k * 3 + 1] += g.g * f;
          rgb[k * 3 + 2] += g.b * f;
          hw[k] += lum * f;
          hs[k] += lum * f * g.y;
        }
      }
    }
    const half = THREE.DataUtils.toHalfFloat;
    const data = new Uint16Array(nx * nz * 4);
    for (let k = 0; k < nx * nz; k++) {
      data[k * 4] = half(Math.min(rgb[k * 3], 60));
      data[k * 4 + 1] = half(Math.min(rgb[k * 3 + 1], 60));
      data[k * 4 + 2] = half(Math.min(rgb[k * 3 + 2], 60));
      data[k * 4 + 3] = half(hw[k] > 1e-6 ? hs[k] / hw[k] : 0);
    }
    const tex = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    glowUniforms.uGlowMap.value = tex;
  }

  const GLOW_PARS = /* glsl */ `
uniform sampler2D uGlowMap;
uniform vec4 uGlowRect;
uniform float uGlowGain;
uniform vec3 uGrandOrigin;
uniform vec4 uPool;
uniform float uPoolDim;
float grandPoolAt(vec3 viewPos) {
	vec3 wp = transpose(mat3(viewMatrix)) * viewPos + cameraPosition + uGrandOrigin;
	return mix(1.0, uPoolDim, smoothstep(uPool.z, uPool.w, length(wp.xz - uPool.xy)));
}
vec3 grandGlow(vec3 viewPos, vec3 viewNormal) {
	mat3 toWorld = transpose(mat3(viewMatrix));
	vec3 wp = toWorld * viewPos + cameraPosition + uGrandOrigin;
	vec2 uv = (wp.xz - uGlowRect.xy) / uGlowRect.zw;
	if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec3(0.0);
	vec4 g = texture2D(uGlowMap, uv);
	vec3 wn = toWorld * viewNormal;
	float dy = g.a - wp.y;
	float height = 1.0 / (1.0 + dy * dy / 90.0);
	float facing = clamp(0.55 + 0.45 * wn.y * clamp(dy * 0.5, -1.0, 1.0), 0.12, 1.0);
	return g.rgb * height * facing * uGlowGain;
}
`;

  const glowed = new WeakSet();
  /** Called by the harness for every lit material in the scene. */
  function applyGlow(material) {
    if (glowed.has(material) || !material.isMeshStandardMaterial) return;
    glowed.add(material);
    const before = material.onBeforeCompile;
    const keyBefore = material.customProgramCacheKey();
    material.onBeforeCompile = function (shader, renderer) {
      before.call(this, shader, renderer);
      Object.assign(shader.uniforms, glowUniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${GLOW_PARS}`)
        .replace('#include <lights_fragment_begin>', `grandPool = grandPoolAt( -vViewPosition );
#include <lights_fragment_begin>`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
	#if defined( RE_IndirectDiffuse )
		irradiance += grandGlow( -vViewPosition, geometryNormal );
	#endif`);
    };
    material.customProgramCacheKey = () => `${keyBefore}|glow`;
    material.needsUpdate = true;
  }

  // ---------------------------------------------------------------- hall
  const beams = [];
  /** Visible shaft of stage light in the haze. {position, target, angle (rad), color, intensity} */
  function addBeam({ position, target, angle = 0.2, color = '#ffb866', intensity = 1 }) {
    const p = new THREE.Vector3(...(position.toArray ? position.toArray() : position));
    const t = new THREE.Vector3(...(target.toArray ? target.toArray() : target));
    const beam = { position: p, target: t, angle, color: new THREE.Color(color), intensity };
    beams.push(beam);
    return beam;
  }

  /**
   * Stage spot without distance falloff (intensity is irradiance), in world coordinates.
   * Add at build time only: a new light recompiles every shader.
   */
  function addSpot({ position, target, color = '#ffb057', intensity = 3, angle = 0.3, penumbra = 0.6, castShadow = false, parent = world }) {
    const spot = new THREE.SpotLight(color, intensity, 0, angle, penumbra, 0);
    spot.position.set(...(position.toArray ? position.toArray() : position));
    spot.target.position.set(...(target.toArray ? target.toArray() : target));
    spot.castShadow = castShadow;
    if (castShadow) spot.shadow.mapSize.set(2048, 2048);
    parent.add(spot, spot.target);
    return spot;
  }

  // a warm lamp on the first hammer and its three wires (frame 0, and the encore's landing)
  addSpot({ position: [198, 72, -546], target: [172, 29, -560], color: '#ffbe55', intensity: 4.2, angle: 0.2, penumbra: 0.7 });

  return {
    settings, key, keyNear, sky, skyNear, bounce, beams, glowUniforms,
    fitShadows, applySample, applyLive, addGlow, buildGlowMap, applyGlow, addBeam, addSpot,
    setKey({ direction, color, intensity, angle } = {}) {
      if (direction) settings.keyDirection.set(...(direction.toArray ? direction.toArray() : direction)).normalize();
      if (color) settings.keyColor.set(color);
      if (intensity !== undefined) settings.keyIntensity = intensity;
      if (angle !== undefined) settings.keyAngle = angle;
    },
  };
}
