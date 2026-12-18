import * as THREE from 'three';
import { createCloudAtlasTexture } from './textures.js';

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSunsetClouds({ seed }) {
  const rng = makeRng(seed + 8191);
  const root = new THREE.Group();
  root.name = 'sunset_cloud_banks';

  const atlas = createCloudAtlasTexture(seed + 503);

  // Low golden sunset sun direction (ahead-left over horizon, backlighting viaduct, clouds & gulls!)
  const defaultSunDir = new THREE.Vector3(-0.22, 0.115, 0.968).normalize();

  // Build lush sculpted clusters spanning Y = 180 .. 950 m, Z = 4500 .. 9000 m
  const clusters = [
    // Tier 1: Wide low horizon stratus shelves catching fiery coral & molten amber (Z = 6500..8900)
    { cx: -2100, cy: 260, cz: 7600, rx: 880, ry: 95,  rz: 340, count: 18, scale: [520, 920], tier: 0.18 },
    { cx: -1050, cy: 235, cz: 8100, rx: 720, ry: 85,  rz: 280, count: 16, scale: [460, 820], tier: 0.14 },
    { cx:  -180, cy: 245, cz: 8550, rx: 640, ry: 75,  rz: 240, count: 13, scale: [420, 740], tier: 0.16 },
    { cx:   920, cy: 250, cz: 8150, rx: 780, ry: 88,  rz: 290, count: 16, scale: [480, 840], tier: 0.15 },
    { cx:  2200, cy: 275, cz: 7550, rx: 900, ry: 100, rz: 360, count: 17, scale: [520, 920], tier: 0.20 },

    // Tier 2: Hero towering golden-amber & rose-gold cumulonimbus / anvil banks framing the viaduct!
    { cx: -1350, cy: 465, cz: 7250, rx: 620, ry: 215, rz: 310, count: 24, scale: [480, 880], tier: 0.56 },
    { cx:  -620, cy: 410, cz: 7900, rx: 460, ry: 165, rz: 260, count: 18, scale: [410, 720], tier: 0.48 },
    { cx:   560, cy: 445, cz: 7650, rx: 520, ry: 195, rz: 280, count: 20, scale: [440, 790], tier: 0.54 },
    { cx:  1420, cy: 495, cz: 7150, rx: 660, ry: 235, rz: 340, count: 23, scale: [500, 920], tier: 0.60 },
    { cx:  -120, cy: 520, cz: 8650, rx: 680, ry: 175, rz: 260, count: 17, scale: [460, 840], tier: 0.58 },

    // Flanking midground sunset banks (visible from wide breach & 3/4 side angles at t = 38.2..44.0!)
    { cx: -2250, cy: 430, cz: 5900, rx: 620, ry: 185, rz: 420, count: 18, scale: [480, 860], tier: 0.52 },
    { cx: -1580, cy: 365, cz: 5050, rx: 540, ry: 135, rz: 360, count: 15, scale: [420, 760], tier: 0.40 },
    { cx:  1650, cy: 380, cz: 5150, rx: 560, ry: 145, rz: 380, count: 15, scale: [430, 780], tier: 0.42 },
    { cx:  2350, cy: 460, cz: 6050, rx: 660, ry: 190, rz: 440, count: 18, scale: [500, 890], tier: 0.54 },

    // Deep-left & deep-right far horizon wings so camera pans never expose bare gaps
    { cx: -3200, cy: 380, cz: 6750, rx: 760, ry: 165, rz: 460, count: 14, scale: [560, 980], tier: 0.42 },
    { cx:  3250, cy: 405, cz: 6800, rx: 760, ry: 170, rz: 460, count: 14, scale: [560, 980], tier: 0.44 },

    // Tier 3: High painted rose-gold, coral & deep violet cloud decks filling upper 4:5 portrait sky!
    { cx: -1720, cy: 765, cz: 6900, rx: 760, ry: 120, rz: 380, count: 16, scale: [520, 940], tier: 0.86 },
    { cx:  -640, cy: 790, cz: 6500, rx: 640, ry: 105, rz: 340, count: 15, scale: [480, 860], tier: 0.88 },
    { cx:   480, cy: 745, cz: 6850, rx: 660, ry: 115, rz: 360, count: 15, scale: [490, 880], tier: 0.84 },
    { cx:  1680, cy: 795, cz: 7200, rx: 760, ry: 120, rz: 380, count: 16, scale: [520, 920], tier: 0.90 },
    { cx:  -220, cy: 875, cz: 7850, rx: 860, ry: 90,  rz: 400, count: 15, scale: [560, 980], tier: 0.94 },
    { cx:  -880, cy: 840, cz: 5350, rx: 620, ry: 85,  rz: 340, count: 12, scale: [460, 820], tier: 0.92 },
    { cx:   940, cy: 825, cz: 5450, rx: 640, ry: 88,  rz: 340, count: 12, scale: [460, 820], tier: 0.91 },
    { cx:     0, cy: 660, cz: 6150, rx: 580, ry: 95,  rz: 300, count: 10, scale: [420, 740], tier: 0.78 }
  ];

  // Gather puffs and sort back-to-front by Z so transparent overlap blends organically!
  const puffs = [];
  for (const cl of clusters) {
    for (let i = 0; i < cl.count; i++) {
      // Cluster dome distribution: wider base, billowing central turret crests
      const theta = rng() * Math.PI * 2;
      const rad = Math.pow(rng(), 0.62);
      const ox = Math.cos(theta) * rad * cl.rx;
      const oz = Math.sin(theta) * rad * cl.rz;
      const dome = Math.max(0, 1 - rad * rad);
      const oy = (rng() - 0.35) * cl.ry * 0.9 + dome * cl.ry * 0.62;

      const x = cl.cx + ox;
      const y = THREE.MathUtils.clamp(cl.cy + oy, 182, 948);
      const z = THREE.MathUtils.clamp(cl.cz + oz, 4520, 8980);

      const baseScale = THREE.MathUtils.lerp(cl.scale[0], cl.scale[1], rng());
      const aspectW = 1.38 + rng() * 0.72; // wide painterly horizon cumulus proportions
      const aspectH = 0.68 + rng() * 0.34;

      const cell = Math.floor(rng() * 4);
      const heightNorm = THREE.MathUtils.clamp((y - (cl.cy - cl.ry * 0.7)) / Math.max(60, cl.ry * 1.9), 0, 1);

      puffs.push({
        x, y, z,
        w: baseScale * aspectW,
        h: baseScale * aspectH,
        rot: (rng() - 0.5) * 0.14,
        flip: 0, // preserve consistent baked directional sun-march shading across all clouds!
        cell,
        heightNorm,
        tier: cl.tier,
        driftSpeed: 1.8 + rng() * 3.2,
        opacity: 0.42 + rng() * 0.34
      });
    }
  }

  // Sort strictly descending Z so far horizon layers paint before nearer banks
  puffs.sort((a, b) => b.z - a.z);

  const count = puffs.length;
  const quad = new THREE.PlaneGeometry(1, 1);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = quad.index;
  instGeo.attributes.position = quad.attributes.position;
  instGeo.attributes.uv = quad.attributes.uv;
  instGeo.instanceCount = count;

  const aCenter = new Float32Array(count * 3);
  const aSize = new Float32Array(count * 2);
  const aMeta = new Float32Array(count * 4); // cell, rot, flip, driftSpeed
  const aShade = new Float32Array(count * 3); // heightNorm, tier, opacity

  for (let i = 0; i < count; i++) {
    const p = puffs[i];
    aCenter[i * 3] = p.x;
    aCenter[i * 3 + 1] = p.y;
    aCenter[i * 3 + 2] = p.z;
    aSize[i * 2] = p.w;
    aSize[i * 2 + 1] = p.h;
    aMeta[i * 4] = p.cell;
    aMeta[i * 4 + 1] = p.rot;
    aMeta[i * 4 + 2] = p.flip;
    aMeta[i * 4 + 3] = p.driftSpeed;
    aShade[i * 3] = p.heightNorm;
    aShade[i * 3 + 1] = p.tier;
    aShade[i * 3 + 2] = p.opacity;
  }

  instGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(aCenter, 3));
  instGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 2));
  instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));
  instGeo.setAttribute('aShade', new THREE.InstancedBufferAttribute(aShade, 3));
  // Generous bounding sphere so Three.js frustum culling never drops clouds on wide angles
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 520, 6800), 6500);

  const cloudUniforms = {
    uAtlas: { value: atlas },
    uTime: { value: 0 },
    uSunDir: { value: defaultSunDir.clone() }
  };

  const cloudMat = new THREE.ShaderMaterial({
    uniforms: cloudUniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec2 aSize;
      attribute vec4 aMeta;
      attribute vec3 aShade;

      uniform float uTime;
      uniform vec3 uSunDir;

      varying vec2 vAtlasUv;
      varying vec2 vLocalUv;
      varying vec3 vShade;
      varying float vSunAlign;
      varying float vWorldY;
      varying float vDist;

      void main() {
        float drift = (uTime - 38.0) * aMeta.w;
        vec3 center = aCenter + vec3(drift, sin(uTime * 0.12 + aCenter.x * 0.002) * 3.0, 0.0);

        // Camera-facing billboard right/up vectors extracted from viewMatrix rows
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        // Stabilize vertical puff uprightness slightly so clouds stay majestic during banking shots
        camUp = normalize(mix(camUp, vec3(0.0, 1.0, 0.0), 0.72));
        camRight = normalize(cross(camUp, normalize(cameraPosition - center)));

        float c = cos(aMeta.y);
        float s = sin(aMeta.y);
        vec2 p = position.xy * aSize;
        vec2 pr = vec2(p.x * c - p.y * s, p.x * s + p.y * c);

        vec3 worldPos = center + camRight * pr.x + camUp * pr.y;
        vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float cell = aMeta.x;
        float cx = mod(cell, 2.0);
        float cy = floor(cell * 0.5);
        vec2 uvL = uv;
        if (aMeta.z > 0.5) uvL.x = 1.0 - uvL.x;
        vLocalUv = uvL;
        vAtlasUv = (vec2(cx, cy) + uvL) * 0.5;
        vShade = aShade;
        vWorldY = worldPos.y;

        vec3 viewDir = normalize(worldPos - cameraPosition);
        vSunAlign = max(0.0, dot(viewDir, normalize(uSunDir)));
        vDist = length(worldPos - cameraPosition);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform float uTime;

      varying vec2 vAtlasUv;
      varying vec2 vLocalUv;
      varying vec3 vShade;
      varying float vSunAlign;
      varying float vWorldY;
      varying float vDist;

      void main() {
        vec4 s = texture2D(uAtlas, vAtlasUv);
        float density = s.r;
        float sunVis  = s.g; // Beer-Lambert directional self-shadow transmittance baked in atlas!
        float puffH   = s.b; // smooth vertical height inside cloud bank
        float alpha   = s.a;

        // Extra safe radial feather inside UV cell so ZERO billboard edge ever shows
        vec2 lc = vLocalUv * 2.0 - 1.0;
        float safeMask = 1.0 - smoothstep(0.68, 0.96, length(lc));
        alpha *= safeMask * vShade.z;
        if (alpha < 0.012) discard;

        float heightNorm = vShade.x;
        float tier = vShade.y;

        // Rich cinematic golden-hour palette with strong violet/coral/amber contrast
        vec3 deepViolet = vec3(0.16, 0.10, 0.29);
        vec3 plumShadow = vec3(0.35, 0.16, 0.33);
        vec3 coralMid   = vec3(0.86, 0.34, 0.31);
        vec3 roseGold   = vec3(0.96, 0.56, 0.44);
        vec3 warmAmber  = vec3(1.00, 0.72, 0.32);
        vec3 moltenGold = vec3(1.00, 0.90, 0.62);

        // Combine directional light-march transmittance with cluster height (NO outer-ring halo artifact!)
        float lit = clamp(sunVis * 0.68 + puffH * 0.30 + heightNorm * 0.22 - 0.14, 0.0, 1.0);

        vec3 shadowCol = mix(plumShadow, deepViolet, smoothstep(0.28, 0.90, tier));
        vec3 midCol    = mix(coralMid, roseGold, smoothstep(0.18, 0.82, puffH));

        vec3 col = mix(shadowCol, midCol, smoothstep(0.10, 0.55, lit));
        col = mix(col, warmAmber, smoothstep(0.48, 0.90, lit));

        // Henyey-Greenstein forward scattering ONLY on sunlit upper cloud crests facing the low sun
        float hg = pow(vSunAlign, 4.0) * 0.55 + pow(vSunAlign, 14.0) * 0.65;
        float sunlitCrest = smoothstep(0.55, 0.98, sunVis) * smoothstep(0.32, 0.92, puffH);
        col += moltenGold * sunlitCrest * (0.20 + hg * 0.75) * (1.0 - tier * 0.28);

        // Warm ocean-reflected sunset bounce softly tinting thick lower bellies
        float lowerBounce = (1.0 - smoothstep(0.0, 0.42, puffH)) * (1.0 - smoothstep(200.0, 560.0, vWorldY));
        col += vec3(0.38, 0.16, 0.15) * lowerBounce * 0.30;

        // Subtle atmospheric horizon perspective (independent of underwater fog!)
        float haze = smoothstep(2600.0, 6200.0, vDist);
        vec3 horizonGlow = mix(vec3(0.92, 0.50, 0.38), vec3(0.34, 0.18, 0.38), smoothstep(220.0, 880.0, vWorldY));
        col = mix(col, horizonGlow, haze * 0.32);

        gl_FragColor = vec4(col, alpha * 0.86);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false
  });

  const cloudMesh = new THREE.Mesh(instGeo, cloudMat);
  cloudMesh.name = 'volumetric_sunset_banks';
  cloudMesh.frustumCulled = false;
  cloudMesh.renderOrder = 0;
  root.add(cloudMesh);

  // =========================================================================
  // 2. HIGH PAINTED CIRRUS / ALTITUDE SUNSET STREAK CANOPIES (Y = 810..950 m)
  // =========================================================================
  const cirrusUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: defaultSunDir.clone() }
  };

  const cirrusMat = new THREE.ShaderMaterial({
    uniforms: cirrusUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Feathered elliptical edge fade
        vec2 c = vUv * 2.0 - 1.0;
        float edge = (1.0 - smoothstep(0.42, 0.98, abs(c.x))) * (1.0 - smoothstep(0.35, 0.98, abs(c.y)));
        if (edge <= 0.005) discard;

        vec2 p = vec2(vUv.x * 5.8 - uTime * 0.008, vUv.y * 14.0);
        float warp = fbm(p * 0.65 + vec2(uTime * 0.004, 0.0));
        float streaks = fbm(p + vec2(warp * 2.2, warp * 0.85));
        float wisps = smoothstep(0.46, 0.82, streaks);

        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float sunGlow = pow(max(0.0, dot(viewDir, normalize(uSunDir))), 3.5);

        vec3 violet = vec3(0.36, 0.21, 0.43);
        vec3 rose   = vec3(0.95, 0.52, 0.48);
        vec3 gold   = vec3(1.00, 0.83, 0.52);

        vec3 col = mix(violet, rose, smoothstep(0.0, 0.72, vUv.y * 0.6 + sunGlow * 0.8));
        col = mix(col, gold, smoothstep(0.32, 0.95, sunGlow * 0.95 + (1.0 - abs(c.x)) * 0.25) * wisps);

        float alpha = wisps * edge * 0.56;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false
  });

  // Curved sky-vault cirrus canopy gently arching from Y = 780 to 945 m across Z = 4550..8950
  const canopyGeo = new THREE.PlaneGeometry(6600, 4400, 24, 16);
  canopyGeo.rotateX(Math.PI / 2);
  const cp = canopyGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const z = cp.getZ(i);
    const arch = 925 - (x * x) / (6600 * 6600) * 140 - (z * z) / (4400 * 4400) * 90;
    cp.setY(i, arch);
  }
  canopyGeo.computeVertexNormals();
  const canopyMesh = new THREE.Mesh(canopyGeo, cirrusMat);
  canopyMesh.position.set(0, 0, 6750);
  canopyMesh.renderOrder = -1;
  root.add(canopyMesh);

  function update(t, sunDir = null) {
    cloudUniforms.uTime.value = t;
    cirrusUniforms.uTime.value = t;
    if (sunDir && sunDir.lengthSq() > 0.1) {
      cloudUniforms.uSunDir.value.copy(sunDir).normalize();
      cirrusUniforms.uSunDir.value.copy(sunDir).normalize();
    }
  }

  return { root, update };
}
