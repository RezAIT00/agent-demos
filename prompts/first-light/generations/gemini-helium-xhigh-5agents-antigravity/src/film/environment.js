// src/film/environment.js
// Procedural HDR-feel PMREM environment map, deep-space starfield & sunrise sky dome,
// and optical sunrise corona + diamond-ring lens flare rig.

import * as THREE from 'three';
import { DEFAULT_SUN_DIR, clamp, smoothstep } from './cues.js';

export function createEnvironment({ renderer, scene, sunDirVec }) {
  const sunDir = (sunDirVec ? sunDirVec.clone() : new THREE.Vector3(DEFAULT_SUN_DIR.x, DEFAULT_SUN_DIR.y, DEFAULT_SUN_DIR.z)).normalize();

  // --- 1. Procedural Sky Dome (stars + faint Milky Way + blazing sunrise disk + Mie corona) ---
  const skyGeo = new THREE.SphereGeometry(65000, 64, 40);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: false,
    uniforms: {
      uSunDir: { value: sunDir.clone() },
      uTime: { value: 0 },
      uIgnitionBoost: { value: 0 },
      uHorizonGlow: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uIgnitionBoost;
      uniform float uHorizonGlow;
      varying vec3 vDir;

      // Crisp deterministic 3D hashes (zero flicker when camera moves)
      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.zyx + 31.32);
        return fract((p.x + p.y) * p.z);
      }

      vec3 hash33(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.xxy + p.yxx) * p.zyx);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash31(i + vec3(0,0,0));
        float n100 = hash31(i + vec3(1,0,0));
        float n010 = hash31(i + vec3(0,1,0));
        float n110 = hash31(i + vec3(1,1,0));
        float n001 = hash31(i + vec3(0,0,1));
        float n101 = hash31(i + vec3(1,0,1));
        float n011 = hash31(i + vec3(0,1,1));
        float n111 = hash31(i + vec3(1,1,1));
        float nx00 = mix(n000, n100, f.x);
        float nx10 = mix(n010, n110, f.x);
        float nx01 = mix(n001, n101, f.x);
        float nx11 = mix(n011, n111, f.x);
        float nxy0 = mix(nx00, nx10, f.y);
        float nxy1 = mix(nx01, nx11, f.y);
        return mix(nxy0, nxy1, f.z);
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      // Smooth grid star layer on unit sphere directions
      vec3 starLayer(vec3 d, float scale, float density, float brightness) {
        vec3 p = d * scale;
        vec3 id = floor(p);
        vec3 f = fract(p) - 0.5;
        vec3 rnd = hash33(id);
        if (rnd.x > density) return vec3(0.0);
        vec3 offset = (rnd - 0.5) * 0.62;
        float dist = length(f - offset);
        float radius = mix(0.045, 0.115, pow(rnd.y, 2.2));
        float core = exp(-dist * dist / (radius * radius * 0.24));
        // Subtle diffraction cross on brightest stars only
        vec3 col = mix(vec3(0.68, 0.82, 1.0), vec3(1.0, 0.96, 0.90), rnd.z);
        if (rnd.z > 0.78) col = mix(col, vec3(1.0, 0.76, 0.52), (rnd.z - 0.78) * 3.0);
        float mag = mix(0.28, 1.0, pow(rnd.y, 1.8));
        return col * core * mag * brightness;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 s = normalize(uSunDir);

        // Deep cosmic navy-black zenith transitioning subtly warmer near orbital plane
        vec3 col = mix(vec3(0.0025, 0.0042, 0.0085), vec3(0.007, 0.011, 0.020), smoothstep(-0.35, 0.65, -d.y));

        // Subtle tilted galactic Milky Way dust lane
        vec3 galAxis = normalize(vec3(0.32, 0.86, 0.39));
        float galPlane = exp(-pow(abs(dot(d, galAxis)) * 4.2, 1.6));
        float galNoise = fbm(d * 5.2 + vec3(1.4, -2.1, 0.8));
        float dustRift = smoothstep(0.36, 0.68, fbm(d * 10.5 + vec3(4.2, 0.7, -3.1)));
        vec3 mwCol = mix(vec3(0.018, 0.026, 0.052), vec3(0.042, 0.040, 0.068), galNoise);
        col += mwCol * galPlane * (0.45 + 0.55 * galNoise) * (1.0 - 0.58 * dustRift);

        // Very faint cool planetary airglow wash from below (-Y)
        float nadirGlow = pow(clamp(-d.y, 0.0, 1.0), 2.8);
        col += vec3(0.008, 0.018, 0.036) * nadirGlow;

// Crisp deterministic HDR-calibrated solar corona & sunrise backdrop
        float sunDot = dot(d, s);
        float sunMask = 1.0 - smoothstep(0.75, 0.996, sunDot);
        vec3 stars = vec3(0.0);
        stars += starLayer(d, 190.0, 0.14, 0.85);
        stars += starLayer(d, 110.0, 0.065, 1.25);
        stars += starLayer(d + vec3(0.37, 0.19, 0.71), 68.0, 0.025, 1.95);
        // Extra subtle dust stars inside Milky Way plane
        stars += starLayer(d + vec3(0.11, 0.83, 0.27), 270.0, 0.28 * galPlane, 0.48);
        col += stars * (0.28 + 0.72 * sunMask);

        // Atmospheric sunrise Mie / golden scatter halo tightly hugging the solar disk
        float cosTheta = clamp(sunDot, 0.0, 1.0);
        float wideScatter = pow(cosTheta, 22.0);
        float midScatter = pow(cosTheta, 110.0);
        float tightCorona = pow(cosTheta, 820.0);
        float disk = smoothstep(0.99930, 0.99968, sunDot);

        vec3 sunWarm = vec3(1.0, 0.56, 0.22);
        vec3 sunGold = vec3(1.0, 0.80, 0.54);
        vec3 sunCore = vec3(1.0, 0.97, 0.90);

        col += sunWarm * wideScatter * 0.11 * uHorizonGlow;
        col += sunGold * midScatter * 0.36 * uHorizonGlow;
        col += sunCore * tightCorona * 1.15;

        // Subtle solar radial corona spikes (very delicate, photographic)
        vec3 upRef = abs(s.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 rx = normalize(cross(upRef, s));
        vec3 ry = cross(s, rx);
        vec2 sd = vec2(dot(d - s, rx), dot(d - s, ry));
        float ang = atan(sd.y, sd.x);
        float rad = length(sd);
        float streaks = pow(abs(cos(ang * 3.0 + 0.42)), 20.0) * 0.5 + pow(abs(cos(ang * 5.0 - 0.9)), 28.0) * 0.5;
        col += vec3(1.0, 0.86, 0.65) * streaks * exp(-rad * 32.0) * 0.35 * smoothstep(0.96, 0.997, sunDot);

        // HDR blazing solar disk (compact crisp star, NOT muddy full-screen beige bloom!)
        col += sunCore * disk * 5.2;

        // Faint horizon band amber-blue scatter strictly near sun azimuth
        float eqBand = exp(-pow((d.y - s.y) * 9.5, 2.0)) * pow(cosTheta, 7.0);
        col += mix(vec3(0.04, 0.10, 0.22), vec3(0.32, 0.15, 0.06), pow(cosTheta, 4.0)) * eqBand * 0.16 * uHorizonGlow;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'film_sky_dome';
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -1000;
  scene.add(skyMesh);

  // --- 2. Optical Sunrise Flare & Anamorphic Streak Group (screen-projected, analytic occlusion) ---
  const flareGroup = new THREE.Group();
  flareGroup.name = 'film_sun_flare';
  scene.add(flareGroup);

  const flareTex = makeAnamorphicFlareTexture();
  const ghostTex = makeSoftBokehTexture();

  const mainFlareMat = new THREE.SpriteMaterial({
    map: flareTex,
    color: new THREE.Color(1.0, 0.84, 0.60),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    opacity: 0.0,
    toneMapped: false,
  });
  const mainFlare = new THREE.Sprite(mainFlareMat);
  mainFlare.renderOrder = 950;
  flareGroup.add(mainFlare);

  const ghosts = [];
  const ghostSpecs = [
    { dist: -0.35, scale: 0.068, color: 0x7ab8ff, alpha: 0.07 },
    { dist: -0.68, scale: 0.105, color: 0xffb86a, alpha: 0.05 },
    { dist: -1.12, scale: 0.048, color: 0x9ce2ff, alpha: 0.08 },
    { dist:  0.42, scale: 0.082, color: 0xffa65c, alpha: 0.04 },
  ];
  for (const spec of ghostSpecs) {
    const mat = new THREE.SpriteMaterial({
      map: ghostTex,
      color: new THREE.Color(spec.color),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      transparent: true,
      opacity: 0.0,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 948;
    flareGroup.add(sp);
    ghosts.push({ sprite: sp, spec });
  }

  // --- 3. Procedural HDR-style PMREM Environment Map ---
  let envRT = null;
  function rebuildPMREM() {
    if (envRT) {
      envRT.dispose();
      envRT = null;
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    const envGeo = new THREE.SphereGeometry(50, 48, 28);
    const envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uSunDir: { value: sunDir.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vD;
        void main() {
          vD = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        varying vec3 vD;
        void main() {
          vec3 d = normalize(vD);
          vec3 s = normalize(uSunDir);
          // Deep orbital sky zenith (cool slate-navy, not dead zero so metals read crisply)
          vec3 col = mix(vec3(0.05, 0.09, 0.17), vec3(0.015, 0.025, 0.055), smoothstep(-0.2, 0.85, d.y));
          // Broad bright sunlit cloud-deck reflection hemisphere below (-Y)
          float below = smoothstep(0.18, -0.75, d.y);
          float sunSide = pow(clamp(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(s.x, 0.0, s.z))), 0.0, 1.0), 1.6);
          vec3 planetBounce = mix(vec3(0.28, 0.44, 0.68), vec3(0.85, 0.72, 0.56), sunSide * 0.72);
          col = mix(col, planetBounce, below * 0.90);
          // Bright atmospheric horizon band
          float band = exp(-pow((d.y + 0.06) * 5.2, 2.0));
          col += mix(vec3(0.18, 0.34, 0.58), vec3(0.95, 0.58, 0.28), pow(clamp(dot(d, s), 0.0, 1.0), 2.0)) * band * 0.85;
          // Crisp key softbox lobes for metallic titanium/armor specular reflections
          float sunLobe = pow(clamp(dot(d, s), 0.0, 1.0), 48.0);
          float sunDisk = smoothstep(0.985, 0.996, dot(d, s));
          col += vec3(1.0, 0.82, 0.58) * sunLobe * 3.8 + vec3(1.0, 0.96, 0.88) * sunDisk * 8.0;
          // Opposite cool rim strip so shaded side bevels sparkle sharply
          vec3 rimDir = normalize(vec3(-s.x * 0.85, 0.36, -s.z * 0.65 + 0.25));
          float rimLobe = pow(clamp(dot(d, rimDir), 0.0, 1.0), 16.0);
          col += vec3(0.32, 0.56, 0.95) * rimLobe * 1.45;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const envMesh = new THREE.Mesh(envGeo, envMat);
    envScene.add(envMesh);

    envRT = pmrem.fromScene(envScene, 0.025);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.92;
    envGeo.dispose();
    envMat.dispose();
    pmrem.dispose();
  }

  rebuildPMREM();

  // Temp vectors (pure per-frame scratch)
  const _sunWorld = new THREE.Vector3();
  const _sunNDC = new THREE.Vector3();
  const _camForward = new THREE.Vector3();
  const _tmp = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();

  // Optional planet occlusion check (updated once real planet sphere bounds known)
  let planetCenter = null;
  let planetRadius = 0;

  function setSunDirection(dir) {
    sunDir.copy(dir).normalize();
    skyMat.uniforms.uSunDir.value.copy(sunDir);
    rebuildPMREM();
  }

  function setPlanetBounds(centerVec3, radius) {
    planetCenter = centerVec3 ? centerVec3.clone() : null;
    planetRadius = radius || 0;
  }

  // Computes analytic grazing visibility of solar disk past the planet limb (0 = blocked, 1 = clear, slight boost on edge)
  function computeSunVisibility(camPos) {
    if (!planetCenter || planetRadius <= 0) return 1.0;
    _tmp.subVectors(planetCenter, camPos);
    const proj = _tmp.dot(sunDir);
    if (proj <= 0) return 1.0; // planet is behind camera relative to sun
    const distSq = _tmp.lengthSq() - proj * proj;
    const dist = Math.sqrt(Math.max(0, distSq));
    // Smooth grazing fade across upper atmosphere (planetRadius * 0.992 .. 1.028)
    return smoothstep(planetRadius * 0.992, planetRadius * 1.028, dist);
  }

  function update(t, camera, { flareStrength = 1.0, ignitionBoost = 0.0 } = {}) {
    // Keep sky dome locked around camera (zero clipping, true infinity)
    skyMesh.position.copy(camera.position);
    skyMat.uniforms.uTime.value = t;
    skyMat.uniforms.uIgnitionBoost.value = ignitionBoost;

    // Position main anamorphic flare & ghost chain in front of camera along projected sun vector
    camera.getWorldDirection(_camForward);
    const dotFront = _camForward.dot(sunDir);
    if (dotFront <= 0.05 || flareStrength <= 0.001) {
      flareGroup.visible = false;
      return;
    }

    const vis = computeSunVisibility(camera.position);
    _sunWorld.copy(camera.position).addScaledVector(sunDir, 200);
    _sunNDC.copy(_sunWorld).project(camera);

    const onScreen =
      1.0 - smoothstep(0.95, 1.45, Math.max(Math.abs(_sunNDC.x), Math.abs(_sunNDC.y)));
    const opacity = vis * onScreen * flareStrength * smoothstep(0.05, 0.35, dotFront);
    if (opacity < 0.005) {
      flareGroup.visible = false;
      return;
    }

    flareGroup.visible = true;
    const planeDist = 120;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * planeDist;
    const halfW = halfH * camera.aspect;

    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _up.set(0, 1, 0).applyQuaternion(camera.quaternion);

    const sunX = _sunNDC.x * halfW;
    const sunY = _sunNDC.y * halfH;

    mainFlare.position
      .copy(camera.position)
      .addScaledVector(_camForward, planeDist)
      .addScaledVector(_right, sunX)
      .addScaledVector(_up, sunY);
    mainFlare.scale.set(halfW * 1.55, halfH * 0.14, 1);
    mainFlareMat.opacity = clamp(opacity * 0.48, 0, 0.62);

    for (const g of ghosts) {
      g.sprite.position
        .copy(camera.position)
        .addScaledVector(_camForward, planeDist)
        .addScaledVector(_right, sunX * g.spec.dist)
        .addScaledVector(_up, sunY * g.spec.dist);
      const s = halfH * 2.0 * g.spec.scale;
      g.sprite.scale.set(s, s, 1);
      g.sprite.material.opacity = opacity * g.spec.alpha;
    }
  }

  return {
    sunDir,
    setSunDirection,
    setPlanetBounds,
    computeSunVisibility,
    update,
    dispose() {
      skyGeo.dispose();
      skyMat.dispose();
      flareTex.dispose();
      ghostTex.dispose();
      if (envRT) envRT.dispose();
    },
  };
}

function makeAnamorphicFlareTexture() {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Horizontal thin streak
  const gradX = ctx.createLinearGradient(0, h / 2, w, h / 2);
  gradX.addColorStop(0.0, 'rgba(130, 190, 255, 0)');
  gradX.addColorStop(0.25, 'rgba(255, 200, 130, 0.14)');
  gradX.addColorStop(0.45, 'rgba(255, 232, 196, 0.55)');
  gradX.addColorStop(0.5, 'rgba(255, 250, 240, 0.95)');
  gradX.addColorStop(0.55, 'rgba(255, 232, 196, 0.55)');
  gradX.addColorStop(0.75, 'rgba(255, 200, 130, 0.14)');
  gradX.addColorStop(1.0, 'rgba(130, 190, 255, 0)');

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, 0.18);
  const rad = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
  rad.addColorStop(0.0, 'rgba(255, 252, 244, 1.0)');
  rad.addColorStop(0.12, 'rgba(255, 224, 175, 0.72)');
  rad.addColorStop(0.45, 'rgba(255, 175, 98, 0.20)');
  rad.addColorStop(1.0, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(-w / 2, -h * 4, w, h * 8);
  ctx.restore();

  // Sharp horizontal core filament
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = gradX;
  ctx.fillRect(0, h / 2 - 2.5, w, 5);

  // Compact central glow burst
  const core = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * 0.48);
  core.addColorStop(0.0, 'rgba(255, 255, 248, 0.95)');
  core.addColorStop(0.25, 'rgba(255, 220, 165, 0.45)');
  core.addColorStop(1.0, 'rgba(255, 180, 110, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, h * 0.48, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSoftBokehTexture() {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.48);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.24)');
  g.addColorStop(0.55, 'rgba(255, 255, 255, 0.16)');
  g.addColorStop(0.82, 'rgba(255, 255, 255, 0.08)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
