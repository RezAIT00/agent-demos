import * as THREE from 'three';

// Pure-function-of-t cinematic VFX system for ABYSSAL EXPRESS.
// Includes:
//  - Infinite camPos-wrapped marine snow (zone-tinted)
//  - High-speed cylindrical tunnel speed-streaks
//  - Train buoyant bubble wake trails & ascent cavitation bubbles
//  - Volcanic rising incandescent embers (vents zone)
//  - Bioluminescent pulsing spore clouds (leviathan zone)
//  - Explosive backlit ocean breach spray plume & mist burst (t = 37.50 s)

function clamp01(x) {
  return x <= 0 ? 0 : x >= 1 ? 1 : x;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function bandEnvelope(t, fadeIn0, fadeIn1, fadeOut0, fadeOut1) {
  return smoothstep(fadeIn0, fadeIn1, t) * (1 - smoothstep(fadeOut0, fadeOut1, t));
}

function createWrappedParticleMaterial({ sizePx, additive = false, clipSurface = true }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
      uBoxSize: { value: new THREE.Vector3(140, 110, 180) },
      uDrift: { value: new THREE.Vector3(0, 0.8, 0) },
      uColorA: { value: new THREE.Color(0x9eeeff) },
      uColorB: { value: new THREE.Color(0xffffff) },
      uOpacity: { value: 0.5 },
      uSize: { value: sizePx },
      uSwirl: { value: 1.5 },
      uPulse: { value: 0.0 },
      uClipSurface: { value: clipSurface ? 1.0 : 0.0 },
      uHdrGain: { value: 1.0 },
      uPixelHeight: { value: 1350.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aScale;
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform vec3 uBoxSize;
      uniform vec3 uDrift;
      uniform float uSize;
      uniform float uSwirl;
      uniform float uPulse;
      uniform float uPixelHeight;
      varying float vSeed;
      varying float vAlpha;
      varying float vWorldY;

      void main() {
        vec3 base = position + uDrift * uTime;
        base.x += sin(uTime * (0.45 + aSeed * 0.65) + aSeed * 31.7) * uSwirl;
        base.y += cos(uTime * (0.35 + aSeed * 0.55) + aSeed * 19.3) * (uSwirl * 0.45);
        base.z += sin(uTime * (0.40 + aSeed * 0.50) + aSeed * 43.1) * uSwirl;

        vec3 halfB = uBoxSize * 0.5;
        vec3 rel = mod(base - uCamPos + halfB, uBoxSize) - halfB;
        vec3 worldPos = uCamPos + rel;

        // Soft edge fade near volume boundaries so particles never pop
        vec3 normDist = abs(rel) / halfB;
        float edge = 1.0 - smoothstep(0.72, 1.0, max(normDist.x, max(normDist.y, normDist.z)));

        vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
        float dist = max(1.5, -mvPos.z);
        float twinkle = mix(1.0, 0.55 + 0.45 * sin(uTime * (1.8 + aSeed * 3.4) + aSeed * 57.0), uPulse);

        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((uSize * aScale * (uPixelHeight / 1350.0) * 18.0) / dist, 1.0, 14.0);

        vSeed = aSeed;
        vWorldY = worldPos.y;
        vAlpha = edge * twinkle * smoothstep(6.0, 16.0, dist);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      uniform float uClipSurface;
      uniform float uHdrGain;
      varying float vSeed;
      varying float vAlpha;
      varying float vWorldY;

      void main() {
        if (uClipSurface > 0.5 && vWorldY > -0.35) discard;
        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c, c);
        if (r2 > 0.25) discard;
        float falloff = pow(max(1e-4, 1.0 - r2 * 4.0), 1.9);
        vec3 col = mix(uColorA, uColorB, fract(vSeed * 7.13));
        float a = falloff * vAlpha * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * uHdrGain, a);
      }
    `
  });
}

function makeSeededPositions(count, rng, bx, by, bz) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const scale = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3 + 0] = (rng() - 0.5) * bx;
    pos[i * 3 + 1] = (rng() - 0.5) * by;
    pos[i * 3 + 2] = (rng() - 0.5) * bz;
    seed[i] = rng();
    scale[i] = 0.55 + Math.pow(rng(), 1.8) * 1.65;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
  return geo;
}

export function createVFX({ scene, track, rng, height = 1350 }) {
  const root = new THREE.Group();
  root.name = 'film_vfx';
  root.frustumCulled = false;

  // ── 1. Marine Snow (always present underwater, depth-tinted) ──
  const snowGeo = makeSeededPositions(3200, rng, 150, 110, 190);
  const snowMat = createWrappedParticleMaterial({ sizePx: 2.3, additive: false, clipSurface: true });
  snowMat.uniforms.uBoxSize.value.set(150, 110, 190);
  snowMat.uniforms.uDrift.value.set(0.35, -0.95, 0.2);
  snowMat.uniforms.uPixelHeight.value = height;
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  snow.renderOrder = 10;
  root.add(snow);

  // ── 2. Volcanic Rising Embers (vents zone) ──
  const emberGeo = makeSeededPositions(1500, rng, 160, 120, 210);
  const emberMat = createWrappedParticleMaterial({ sizePx: 4.0, additive: true, clipSurface: true });
  emberMat.uniforms.uBoxSize.value.set(160, 120, 210);
  emberMat.uniforms.uDrift.value.set(0.8, 7.6, -0.5);
  emberMat.uniforms.uColorA.value.setHex(0xff520e);
  emberMat.uniforms.uColorB.value.setHex(0xffcc55);
  emberMat.uniforms.uSwirl.value = 3.8;
  emberMat.uniforms.uPulse.value = 0.85;
  emberMat.uniforms.uHdrGain.value = 2.15; // crosses 1.55 bloom threshold selectively!
  emberMat.uniforms.uPixelHeight.value = height;
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  embers.renderOrder = 11;
  root.add(embers);

  // ── 3. Bioluminescent Spore Clouds (leviathan zone) ──
  const sporeGeo = makeSeededPositions(1500, rng, 195, 135, 230);
  const sporeMat = createWrappedParticleMaterial({ sizePx: 2.0, additive: true, clipSurface: true });
  sporeMat.uniforms.uBoxSize.value.set(195, 135, 230);
  sporeMat.uniforms.uDrift.value.set(0.45, 1.35, 0.3);
  sporeMat.uniforms.uColorA.value.setHex(0x0cf2ff);
  sporeMat.uniforms.uColorB.value.setHex(0xb84dff);
  sporeMat.uniforms.uSwirl.value = 3.4;
  sporeMat.uniforms.uPulse.value = 0.92;
  sporeMat.uniforms.uHdrGain.value = 1.68; // delicate biolum sparkles, no big disco blobs!
  sporeMat.uniforms.uPixelHeight.value = height;
  const spores = new THREE.Points(sporeGeo, sporeMat);
  spores.frustumCulled = false;
  spores.renderOrder = 11;
  root.add(spores);

  // ── 4. High-Speed Cylindrical Tunnel Speed-Streaks (pure function of t) ──
  const STREAK_COUNT = 150;
  const streakSpecs = [];
  const streakGeo = new THREE.BoxGeometry(0.044, 0.044, 1.0);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xaeeeff,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const streaks = new THREE.InstancedMesh(streakGeo, streakMat, STREAK_COUNT);
  streaks.frustumCulled = false;
  streaks.renderOrder = 12;
  const tmpColor = new THREE.Color();
  for (let i = 0; i < STREAK_COUNT; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 8.4 + Math.pow(rng(), 0.75) * 6.8; // outside outer tunnel ribs (~8.0 m)!
    const phase = rng();
    const len = 7.0 + rng() * 14.0;
    const speedMul = 0.8 + rng() * 0.65;
    streakSpecs.push({ angle, radius, phase, len, speedMul, tint: rng() });
  }
  root.add(streaks);

  // ── 5. Train Buoyant Bubble Wake Trails (pure function of t) ──
  const BUBBLE_COUNT = 950;
  const bubbleSeeds = new Float32Array(BUBBLE_COUNT * 4); // [trailFrac, angle, radJitter, seed]
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    bubbleSeeds[i * 4 + 0] = Math.pow(rng(), 1.35); // denser near nose/lead cars
    bubbleSeeds[i * 4 + 1] = rng() * Math.PI * 2;
    bubbleSeeds[i * 4 + 2] = rng();
    bubbleSeeds[i * 4 + 3] = rng();
  }
  const bPos = new Float32Array(BUBBLE_COUNT * 3);
  const bScale = new Float32Array(BUBBLE_COUNT);
  const bAlpha = new Float32Array(BUBBLE_COUNT);
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bubbleGeo.setAttribute('aScale', new THREE.BufferAttribute(bScale, 1));
  bubbleGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bAlpha, 1));
  const bubbleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xcff6ff) },
      uOpacity: { value: 0.48 },
      uPixelHeight: { value: height }
    },
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aAlpha;
      uniform float uPixelHeight;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.5, -mv.z);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((aScale * 3.0 * (uPixelHeight / 1350.0) * 18.0) / dist, 1.0, 16.0);
        vAlpha = aAlpha * smoothstep(7.0, 16.0, dist);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        // Crisp hollow bubble rim highlight + soft center sparkle
        float rim = smoothstep(0.18, 0.36, r) * (1.0 - smoothstep(0.36, 0.50, r));
        float core = exp(-r * r * 14.0) * 0.45;
        float a = (rim * 1.15 + core) * vAlpha * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `
  });
  const bubbles = new THREE.Points(bubbleGeo, bubbleMat);
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 13;
  root.add(bubbles);

  // ── 6. Explosive Ocean Breach Spray Plume (ballistic pure function of t at t=37.50) ──
  const breachOrigin = track.BREACH_POINT.clone();
  const breachFrame = track.getFrame(track.BREACH_S);
  const SPRAY_COUNT = 2200;
  const sprayData = new Float32Array(SPRAY_COUNT * 4); // [vx, vy, vz, birthOffset]
  const sprayScale = new Float32Array(SPRAY_COUNT);
  const sprayTone = new Float32Array(SPRAY_COUNT);
  const sprayPos = new Float32Array(SPRAY_COUNT * 3);
  const sprayAlpha = new Float32Array(SPRAY_COUNT);

  const bHoriz = new THREE.Vector3(breachFrame.tangent.x, 0, breachFrame.tangent.z).normalize();
  const bRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), bHoriz).normalize();
  for (let i = 0; i < SPRAY_COUNT; i++) {
    const ringAng = rng() * Math.PI * 2;
    const isCoreJet = i < SPRAY_COUNT * 0.42;
    // Hollow V-crown spraying outward around the emerging glass train so the hull reads crisp!
    const horizSpd = isCoreJet ? (12.0 + rng() * 18.0) : (16.0 + rng() * 32.0);
    const upSpd = isCoreJet ? (20.0 + rng() * 28.0) : (11.0 + rng() * 24.0);
    const fwdKick = isCoreJet ? (6.0 + rng() * 14.0) : (1.0 + rng() * 9.0);
    const vx = Math.cos(ringAng) * horizSpd * bRight.x + Math.sin(ringAng) * horizSpd * bHoriz.x + bHoriz.x * fwdKick;
    const vz = Math.cos(ringAng) * horizSpd * bRight.z + Math.sin(ringAng) * horizSpd * bHoriz.z + bHoriz.z * fwdKick;
    sprayData[i * 4 + 0] = vx;
    sprayData[i * 4 + 1] = upSpd;
    sprayData[i * 4 + 2] = vz;
    sprayData[i * 4 + 3] = (rng() - 0.15) * 0.65; // staggered burst from 37.35..38.05
    sprayScale[i] = isCoreJet ? (0.75 + rng() * 1.15) : (0.55 + rng() * 1.35);
    sprayTone[i] = rng();
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  sprayGeo.setAttribute('aScale', new THREE.BufferAttribute(sprayScale, 1));
  sprayGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sprayAlpha, 1));
  sprayGeo.setAttribute('aTone', new THREE.BufferAttribute(sprayTone, 1));
  const sprayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uPixelHeight: { value: height },
      uSunColor: { value: new THREE.Color(0xffe1a8) },
      uFoamColor: { value: new THREE.Color(0xf6fbff) }
    },
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aAlpha;
      attribute float aTone;
      uniform float uPixelHeight;
      varying float vAlpha;
      varying float vTone;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(2.0, -mv.z);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((aScale * 10.5 * (uPixelHeight / 1350.0) * 18.0) / dist, 1.2, 42.0);
        vAlpha = aAlpha;
        vTone = aTone;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunColor;
      uniform vec3 uFoamColor;
      varying float vAlpha;
      varying float vTone;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c, c);
        if (r2 > 0.25) discard;
        // Crisp backlit sunlit water droplets (never a whiteout fog blob)
        float _sf = max(0.0, 1.0 - r2 * 4.0);
        float soft = _sf * _sf;
        vec3 col = mix(uFoamColor, uSunColor, smoothstep(0.2, 0.9, vTone) * 0.72);
        col *= 0.95 + vTone * 0.42;
        float a = soft * vAlpha;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const spray = new THREE.Points(sprayGeo, sprayMat);
  spray.frustumCulled = false;
  spray.renderOrder = 15;
  spray.visible = false;
  root.add(spray);

  // Soft billowing volumetric breach mist sheets (36 overlapping angled quads)
  const mistGeo = new THREE.PlaneGeometry(1, 1);
  const mistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0.0 },
      uColorA: { value: new THREE.Color(0xfff1d4) },
      uColorB: { value: new THREE.Color(0xbce8f5) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      void main() {
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0) discard;
        float n = noise(vUv * 5.0) * 0.65 + noise(vUv * 11.0) * 0.35;
        float mask = pow(max(1e-4, 1.0 - r), 1.8) * (0.48 + 0.72 * n);
        vec3 col = mix(uColorB, uColorA, smoothstep(0.15, 0.85, vUv.y));
        gl_FragColor = vec4(col, mask * uOpacity);
      }
    `
  });
  const mistGroup = new THREE.Group();
  mistGroup.visible = false;
  const mistCards = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(mistGeo, mistMat);
    const ang = rng() * Math.PI * 2;
    const rad = 11.0 + rng() * 19.0; // flank ring around emerging train
    const heightMul = 0.45 + rng() * 0.85;
    const baseScale = 13.0 + rng() * 16.0;
    mistCards.push({ mesh: m, ang, rad, heightMul, baseScale, rot: rng() * Math.PI * 2, delay: rng() * 0.45 });
    mistGroup.add(m);
  }
  root.add(mistGroup);

  // Reusable scratch objects
  const _dummy = new THREE.Object3D();
  const _mPos = new THREE.Vector3();

  const _cCoral = new THREE.Color(0x88eeff);
  const _cKelp = new THREE.Color(0x88f5c8);
  const _cVents = new THREE.Color(0xffb488);
  const _cLev = new THREE.Color(0x6ad9ff);
  const _cWhite = new THREE.Color(0xffffff);
  const _cWork = new THREE.Color();

  function update(t, camPos, camState) {
    const tc = Math.max(0, Math.min(track.DURATION, t));
    const sNow = camState.s;
    const underwater = bandEnvelope(tc, -1.0, 0.0, 37.35, 37.75);

    // 1. Marine snow (pure function of t, zone tinted)
    snow.visible = underwater > 0.01;
    if (snow.visible) {
      snowMat.uniforms.uTime.value = tc;
      snowMat.uniforms.uCamPos.value.copy(camPos);
      const kelpW = bandEnvelope(tc, 7.2, 9.5, 14.8, 17.2);
      const ventW = bandEnvelope(tc, 14.8, 17.0, 23.8, 26.2);
      const levW = bandEnvelope(tc, 23.8, 26.0, 32.8, 35.0);
      _cWork.copy(_cCoral).lerp(_cKelp, kelpW).lerp(_cVents, ventW * 0.65).lerp(_cLev, levW);
      snowMat.uniforms.uColorA.value.copy(_cWork);
      snowMat.uniforms.uColorB.value.copy(_cWhite);
      snowMat.uniforms.uOpacity.value = underwater * (0.42 - levW * 0.14);
    }

    // 2. Volcanic embers (vents zone)
    const emberEnv = bandEnvelope(tc, 14.8, 16.5, 24.4, 26.8) * underwater;
    embers.visible = emberEnv > 0.01;
    if (embers.visible) {
      emberMat.uniforms.uTime.value = tc;
      emberMat.uniforms.uCamPos.value.copy(camPos);
      emberMat.uniforms.uOpacity.value = emberEnv * 0.85;
    }

    // 3. Bioluminescent spores (leviathan zone)
    const sporeEnv = bandEnvelope(tc, 23.6, 25.8, 32.6, 35.2) * underwater;
    spores.visible = sporeEnv > 0.01;
    if (spores.visible) {
      sporeMat.uniforms.uTime.value = tc;
      sporeMat.uniforms.uCamPos.value.copy(camPos);
      sporeMat.uniforms.uOpacity.value = sporeEnv * 0.50;
    }

    // 4. Cylindrical tunnel speed-streaks
    const streakVis = underwater * (camState.streakMul || 0);
    streaks.visible = streakVis > 0.03;
    if (streaks.visible) {
      const ventTone = bandEnvelope(tc, 15.0, 17.0, 24.0, 26.0);
      const levTone = bandEnvelope(tc, 24.0, 26.0, 32.5, 34.5);
      _cWork.setHex(0xc8f6ff).lerp(new THREE.Color(0xffb66c), ventTone * 0.85).lerp(new THREE.Color(0x64f0ff), levTone * 0.8);
      streakMat.color.copy(_cWork);
      streakMat.opacity = Math.min(0.20, 0.13 * streakVis);

      const sSpan = 0.040; // ~247 m longitudinal corridor around the train
      for (let i = 0; i < STREAK_COUNT; i++) {
        const sp = streakSpecs[i];
        const scroll = (sp.phase - tc * 0.55 * sp.speedMul) % 1;
        const frac = scroll < 0 ? scroll + 1 : scroll;
        const sAt = Math.max(0.002, Math.min(0.998, sNow + (frac - 0.55) * sSpan));
        const fAt = track.getFrame(sAt);
        const r = sp.radius;
        _mPos.copy(fAt.pos)
          .addScaledVector(fAt.right, Math.cos(sp.angle) * r)
          .addScaledVector(fAt.up, Math.sin(sp.angle) * r);
        if (_mPos.y > -0.6) {
          _dummy.scale.set(0, 0, 0);
        } else {
          _dummy.position.copy(_mPos);
          _dummy.quaternion.copy(fAt.quaternion);
          _dummy.scale.set(1, 1, sp.len * 0.55 * (0.65 + 0.45 * streakVis));
        }
        _dummy.updateMatrix();
        streaks.setMatrixAt(i, _dummy.matrix);
      }
      streaks.instanceMatrix.needsUpdate = true;
    }

    // 5. Buoyant bubble wake trail behind nose & glass hull
    const bubbleVis = underwater * (camState.isInterior ? 0.35 : 1.0);
    bubbles.visible = bubbleVis > 0.02;
    if (bubbles.visible) {
      const bPosAttr = bubbleGeo.getAttribute('position');
      const bScaleAttr = bubbleGeo.getAttribute('aScale');
      const bAlphaAttr = bubbleGeo.getAttribute('aAlpha');
      const trailS = 0.032; // ~198 m trailing wake!
      const ascentBoost = bandEnvelope(tc, 32.0, 34.0, 37.3, 37.65);

      for (let i = 0; i < BUBBLE_COUNT; i++) {
        const tf = bubbleSeeds[i * 4 + 0];
        const ang = bubbleSeeds[i * 4 + 1];
        const rJit = bubbleSeeds[i * 4 + 2];
        const sd = bubbleSeeds[i * 4 + 3];
        const phase = (tf + tc * (0.38 + sd * 0.25)) % 1;
        const sAt = Math.max(0.002, Math.min(0.998, sNow + 0.0025 - phase * trailS));
        const fAt = track.getFrame(sAt);
        const radius = (ascentBoost > 0.2 ? 4.2 : 5.2) + phase * (9.5 + rJit * 5.0);
        const rise = phase * phase * (6.5 + ascentBoost * 9.0) + Math.sin(tc * 3.5 + sd * 41.0) * 0.8;
        const wx = fAt.pos.x + fAt.right.x * Math.cos(ang + phase * 1.4) * radius + fAt.up.x * (Math.sin(ang + phase * 1.4) * radius * 0.65 - 1.5);
        const wy = fAt.pos.y + fAt.right.y * Math.cos(ang + phase * 1.4) * radius + fAt.up.y * (Math.sin(ang + phase * 1.4) * radius * 0.65 - 1.5) + rise;
        const wz = fAt.pos.z + fAt.right.z * Math.cos(ang + phase * 1.4) * radius + fAt.up.z * (Math.sin(ang + phase * 1.4) * radius * 0.65 - 1.5);

        bPosAttr.array[i * 3 + 0] = wx;
        bPosAttr.array[i * 3 + 1] = wy;
        bPosAttr.array[i * 3 + 2] = wz;
        bScaleAttr.array[i] = (0.45 + rJit * 1.25) * (0.65 + phase * 1.15);
        bAlphaAttr.array[i] = wy < -0.25 ? (1.0 - phase) * (0.45 + 0.55 * ascentBoost) : 0.0;
      }
      bPosAttr.needsUpdate = true;
      bScaleAttr.needsUpdate = true;
      bAlphaAttr.needsUpdate = true;
      bubbleMat.uniforms.uOpacity.value = bubbleVis * (0.28 + ascentBoost * 0.22);
    }

    // 6. Explosive ocean breach spray plume & sunlit mist burst (t = 37.1 – 41.5 s)
    const breachEnv = bandEnvelope(tc, 37.12, 37.40, 40.35, 41.60);
    spray.visible = breachEnv > 0.01;
    mistGroup.visible = breachEnv > 0.01;
    if (spray.visible) {
      const spPosAttr = sprayGeo.getAttribute('position');
      const spAlphaAttr = sprayGeo.getAttribute('aAlpha');
      const g = 21.0; // cinematic slow-ish grand water gravity for towering 45 m plumes
      const t0 = 37.42;
      for (let i = 0; i < SPRAY_COUNT; i++) {
        const vx = sprayData[i * 4 + 0];
        const vy = sprayData[i * 4 + 1];
        const vz = sprayData[i * 4 + 2];
        const dt = tc - (t0 + sprayData[i * 4 + 3]);
        if (dt <= 0 || dt > 3.6) {
          spPosAttr.array[i * 3 + 0] = breachOrigin.x;
          spPosAttr.array[i * 3 + 1] = -20;
          spPosAttr.array[i * 3 + 2] = breachOrigin.z;
          spAlphaAttr.array[i] = 0;
        } else {
          // Slight aerodynamic drag so plume blooms wide near apex
          const dragDt = (1.0 - Math.exp(-dt * 0.42)) / 0.42;
          const x = breachOrigin.x + vx * dragDt;
          const y = Math.max(-0.5, vy * dt - 0.5 * g * dt * dt);
          const z = breachOrigin.z + vz * dragDt;
          spPosAttr.array[i * 3 + 0] = x;
          spPosAttr.array[i * 3 + 1] = y;
          spPosAttr.array[i * 3 + 2] = z;
          const life = smoothstep(0.0, 0.14, dt) * (1.0 - smoothstep(1.3, 3.4, dt));
          spAlphaAttr.array[i] = y >= -0.2 ? life * breachEnv * 0.24 : 0.0;
        }
      }
      spPosAttr.needsUpdate = true;
      spAlphaAttr.needsUpdate = true;

      // Subtle flanking sunlit mist accent (lets ocean module's real breach crown dominate cleanly)
      const mistEnv = bandEnvelope(tc, 37.30, 37.55, 39.20, 40.60);
      mistMat.uniforms.uOpacity.value = mistEnv * 0.03;
      for (const mc of mistCards) {
        const dtM = Math.max(0, tc - (37.32 + mc.delay));
        const spread = 1.0 + dtM * 0.85;
        const sc = mc.baseScale * (0.45 + 0.72 * smoothstep(0.0, 1.35, dtM));
        mc.mesh.position.set(
          breachOrigin.x + Math.cos(mc.ang) * mc.rad * spread + bHoriz.x * dtM * 5.0,
          1.2 + dtM * 12.5 * mc.heightMul - dtM * dtM * 2.4,
          breachOrigin.z + Math.sin(mc.ang) * mc.rad * spread + bHoriz.z * dtM * 5.0
        );
        mc.mesh.scale.set(sc, sc * 0.92, 1);
        mc.mesh.lookAt(camPos);
        mc.mesh.rotateZ(mc.rot + dtM * 0.18);
      }
    }
  }

  return { root, update };
}
