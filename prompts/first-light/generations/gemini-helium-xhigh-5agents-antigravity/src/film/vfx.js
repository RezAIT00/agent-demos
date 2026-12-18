// src/film/vfx.js
// Deterministic, pure-function-of-t cinematic VFX system:
// - Macro welding arc, molten seam bead, ballistic velocity-aligned spark streaks, metal fume wisps, distant welder
// - Assembly lock plasma shock rings & spark bursts
// - Power-up capacitor crackle arcs & traveling ionization glint
// - Clamp release backlit cryogen / cold-gas venting plumes
// - Multi-nozzle volumetric GLSL Mach-diamond engine plumes, blast wave steam wash, debris streaks, RCS jets
// - Ambient orbital dust/ice motes for cinematic scale parallax

import * as THREE from 'three';
import {
  LOCK_EVENTS,
  CLAMP_EVENTS,
  clamp,
  lerp,
  smoothstep,
  dampedImpulse,
  mulberry32,
  getWeldIntensity,
  getPowerProgress,
  getEngineThrust,
  getShipSpeed,
  fbm1,
} from './cues.js';

export function createVFX({ scene }) {
  const root = new THREE.Group();
  root.name = 'film_vfx';
  scene.add(root);

  const glowTex = makeRadialGlowTexture();
  const smokeTex = makeSoftSmokeTexture();
  const streakTex = makeSoftStreakTexture();
  const ringTex = makeShockRingTexture();

  // Shared scratch objects (no allocations inside render loop)
  const _dummy = new THREE.Object3D();
  const _color = new THREE.Color();
  const _pos = new THREE.Vector3();
  const _vel = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _t1 = new THREE.Vector3();
  const _t2 = new THREE.Vector3();
  const _quat = new THREE.Quaternion();

  // =========================================================================
  // 1. MACRO WELDING TORCH VFX (0 - 5 s)
  // =========================================================================
  const weldGroup = new THREE.Group();
  weldGroup.name = 'vfx_weld';
  root.add(weldGroup);

  // Searing cyan-white arc core sprite (tight, sculptural — never washes out beveled plates!)
  const arcCoreMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(1.9, 2.8, 4.2), // HDR cyan-white triggers selective crisp bloom
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  const arcCore = new THREE.Sprite(arcCoreMat);
  weldGroup.add(arcCore);

  // Compact ionized corona halo
  const arcHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0.28, 0.72, 1.45),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  const arcHalo = new THREE.Sprite(arcHaloMat);
  weldGroup.add(arcHalo);

  // Subtle horizontal anamorphic micro-glint on weld arc
  const arcStreakMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color(0.75, 1.35, 2.4),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  const arcStreak = new THREE.Sprite(arcStreakMat);
  weldGroup.add(arcStreak);

  // Sleek thin glowing molten seam strip (disabled when real Starship provides its own recessed bead)
  const BEAD_COUNT = 24;
  const beadGeo = new THREE.BoxGeometry(0.09, 0.018, 0.045);
  const beadMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beadMesh = new THREE.InstancedMesh(beadGeo, beadMat, BEAD_COUNT);
  beadMesh.frustumCulled = false;
  beadMesh.visible = false;
  weldGroup.add(beadMesh);

  // Ballistic velocity-aligned weld spark streaks (180 razor-fine sparks cycling deterministically!)
  const WELD_SPARKS = 180;
  const sparkGeo = new THREE.BoxGeometry(0.007, 1.0, 0.007);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.95,
  });
  const weldSparks = new THREE.InstancedMesh(sparkGeo, sparkMat, WELD_SPARKS);
  weldSparks.frustumCulled = false;
  weldGroup.add(weldSparks);

  const weldRng = mulberry32(101337);
  const weldSparkSeeds = [];
  for (let i = 0; i < WELD_SPARKS; i++) {
    // Spread across hemisphere above weld normal with realistic spray cone + occasional rogue ricochet
    const theta = weldRng() * Math.PI * 2;
    const isRogue = weldRng() < 0.16;
    const elev = isRogue ? 0.08 + weldRng() * 0.25 : 0.22 + weldRng() * 1.1;
    const speed = isRogue ? 5.5 + weldRng() * 6.5 : 1.8 + weldRng() * 5.2;
    const life = 0.28 + weldRng() * 0.72;
    const phase = weldRng() * life;
    const period = life + 0.05 + weldRng() * 0.18;
    const size = 0.7 + weldRng() * 1.2;
    const warmShift = weldRng();
    weldSparkSeeds.push({ theta, elev, speed, life, phase, period, size, warmShift, isRogue });
  }

  // Vaporized metal fume / plasma smoke puffs around weld
  const WELD_SMOKE = 18;
  const weldSmokeSprites = [];
  const smokeRng = mulberry32(99102);
  for (let i = 0; i < WELD_SMOKE; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: new THREE.Color(0.55, 0.68, 0.85),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    weldGroup.add(sp);
    weldSmokeSprites.push({
      sp,
      phase: smokeRng() * 2.4,
      period: 2.0 + smokeRng() * 1.4,
      vx: (smokeRng() - 0.5) * 0.65,
      vy: 0.35 + smokeRng() * 0.55,
      vz: (smokeRng() - 0.5) * 0.65,
      baseScale: 0.45 + smokeRng() * 0.65,
    });
  }

  // Distant secondary welder arc down the hull during pull-back (sells massive scale!)
  const distWeldSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(2.2, 3.6, 5.5),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    })
  );
  distWeldSprite.visible = false;
  root.add(distWeldSprite);

  // =========================================================================
  // 2. ASSEMBLY LOCK SHOCK RINGS, SPARK BURSTS & MODULE RCS (13 - 23 s)
  // =========================================================================
  const lockGroup = new THREE.Group();
  lockGroup.name = 'vfx_locks';
  root.add(lockGroup);

  const lockRingMats = [];
  const lockRings = [];
  const LOCK_SPARK_PER = 42;
  const totalLockSparks = LOCK_EVENTS.length * LOCK_SPARK_PER;
  const lockSparkMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 1.0, 0.14),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
    }),
    totalLockSparks
  );
  lockSparkMesh.frustumCulled = false;
  lockGroup.add(lockSparkMesh);

  const lockRng = mulberry32(44201);
  const lockSparkSeeds = [];
  for (let i = 0; i < totalLockSparks; i++) {
    const theta = lockRng() * Math.PI * 2;
    const elev = 0.08 + lockRng() * 1.15;
    const speed = 14 + lockRng() * 34;
    const life = 0.35 + lockRng() * 0.65;
    lockSparkSeeds.push({ theta, elev, speed, life, warm: lockRng() });
  }

  for (let i = 0; i < LOCK_EVENTS.length; i++) {
    const rMat = new THREE.SpriteMaterial({
      map: ringTex,
      color: new THREE.Color(1.8, 3.4, 5.2),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
      opacity: 0,
    });
    const rSp = new THREE.Sprite(rMat);
    lockGroup.add(rSp);
    lockRings.push(rSp);
    lockRingMats.push(rMat);
  }

  // =========================================================================
  // 3. POWER-UP RIPPLE GLINT & ARC CRACKLES (23 - 30 s)
  // =========================================================================
  const powerGroup = new THREE.Group();
  powerGroup.name = 'vfx_power';
  root.add(powerGroup);

  const POWER_MOTES = 48;
  const powerMotes = [];
  const pwrRng = mulberry32(55123);
  for (let i = 0; i < POWER_MOTES; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color(0.9, 2.4, 4.5),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        toneMapped: false,
        opacity: 0,
      })
    );
    powerGroup.add(sp);
    powerMotes.push({
      sp,
      frac: i / POWER_MOTES,
      side: pwrRng() < 0.5 ? 1 : -1,
      ang: (pwrRng() - 0.5) * 1.9,
      jitter: pwrRng(),
    });
  }

  // =========================================================================
  // 4. CLAMP RELEASE CRYOGEN / COLD-GAS VENTING PLUMES (26.4 - 30.8 s)
  // =========================================================================
  const clampGroup = new THREE.Group();
  clampGroup.name = 'vfx_clamps';
  root.add(clampGroup);

  const PUFFS_PER_CLAMP = 14;
  const clampPuffs = [];
  const clpRng = mulberry32(77312);
  for (let c = 0; c < CLAMP_EVENTS.length; c++) {
    for (let j = 0; j < PUFFS_PER_CLAMP; j++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: new THREE.Color(0.86, 0.93, 1.0),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      clampGroup.add(sp);
      clampPuffs.push({
        sp,
        cIdx: c,
        delay: j * 0.085 + clpRng() * 0.06,
        life: 1.45 + clpRng() * 1.05,
        vy: 6.0 + clpRng() * 12.0,
        vz: 10.0 + clpRng() * 18.0,
        vx: (clpRng() - 0.5) * 8.0,
        grow: 9.0 + clpRng() * 12.0,
      });
    }
  }

  // =========================================================================
  // 5. MAIN ENGINE VOLUMETRIC MACH-DIAMOND PLUMES & IGNITION BLAST (27 - 40 s)
  // =========================================================================
  const engineGroup = new THREE.Group();
  engineGroup.name = 'vfx_engines';
  root.add(engineGroup);

  // Build reusable open-ended cylinder plume shader (Mach shock diamonds + Fresnel + turbulence)
  function createPlumeShaderMaterial({ coreBoost = 1.0, hueShift = 0.0 } = {}) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uThrust: { value: 0 },
        uSpeed: { value: 0 },
        uCoreBoost: { value: coreBoost },
        uHueShift: { value: hueShift },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uThrust;
        uniform float uSpeed;
        uniform float uCoreBoost;
        uniform float uHueShift;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p *= 2.13;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          // vUv.y: 0 at nozzle exit -> 1 at far tail
          float z = clamp(vUv.y, 0.0, 1.0);
          float viewDot = abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float edgeSoft = pow(viewDot, 1.45);

          // High-speed axial exhaust turbulence
          float turb = fbm(vec2(vUv.x * 8.0, z * 5.2 - uTime * (14.0 + uSpeed * 0.04)));
          float fine = noise(vec2(vUv.x * 20.0 + uTime * 3.0, z * 16.0 - uTime * 28.0));

          // Standing Mach shock diamonds (crisp glowing pulsing rings down core!)
          float machFreq = 7.5 + uThrust * 1.8;
          float diamondPhase = sin(z * machFreq * 3.14159 - uTime * 9.0 + turb * 1.1);
          float machRings = pow(max(0.0, diamondPhase), 6.0) * (1.0 - smoothstep(0.0, 0.78, z));

          // Smooth axial envelope (razor bright at exit, tapering cleanly far aft)
          float exitBright = smoothstep(0.0, 0.035, z);
          float tailFade = pow(max(0.0, 1.0 - z), 1.35);
          float env = exitBright * tailFade * edgeSoft;

          // Color gradient: incandescent white-cyan exit -> electric cobalt -> ionized violet/amber edge
          vec3 exitCol = vec3(1.15, 1.75, 2.4) * (1.0 + 0.35 * uCoreBoost);
          vec3 midCol  = mix(vec3(0.24, 0.68, 2.0), vec3(0.55, 0.42, 1.65), uHueShift);
          vec3 tailCol = mix(vec3(0.10, 0.26, 0.95), vec3(0.75, 0.34, 0.16), z * 0.32 + uHueShift * 0.3);

          vec3 col = mix(exitCol, midCol, smoothstep(0.02, 0.38, z));
          col = mix(col, tailCol, smoothstep(0.35, 0.95, z));

          // Punch up Mach diamonds brilliantly white-cyan!
          col += vec3(1.1, 1.65, 2.35) * machRings * uCoreBoost * 0.72;

          // Subtle ignition amber-white shock edge flicker near exit
          float flicker = 0.84 + 0.16 * fine + 0.20 * turb;
          float intensity = uThrust * env * flicker * (0.58 + 0.34 * (1.0 - z));

          // Clamp away dead edges so additive blending stays buttery smooth & never washes out frame
          gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
        }
      `,
    });
  }

  // Build nozzle plume geometry oriented along -X (nozzle exit at x=0, plume stretches toward -X!)
  // Cylinder along Y rotated +Z 90° so Y+ -> -X
  const outerPlumeGeo = new THREE.CylinderGeometry(1.0, 0.32, 1.0, 20, 1, true);
  // Shift so exit (r=0.32 at bottom y=-0.5) is at y=0 and tail (r=1.0 at top y=+0.5) is at y=+1
  outerPlumeGeo.translate(0, 0.5, 0);
  // Flip UV.y so 0 is at nozzle exit (y=0) and 1 at far tail (y=1)
  const oUv = outerPlumeGeo.attributes.uv;
  for (let i = 0; i < oUv.count; i++) oUv.setY(i, oUv.getY(i));
  outerPlumeGeo.rotateZ(Math.PI * 0.5); // +Y -> -X

  const innerPlumeGeo = new THREE.CylinderGeometry(0.45, 0.22, 0.72, 16, 1, true);
  innerPlumeGeo.translate(0, 0.36, 0);
  innerPlumeGeo.rotateZ(Math.PI * 0.5); // +Y -> -X

  const outerPlumeMat = createPlumeShaderMaterial({ coreBoost: 0.7, hueShift: 0.18 });
  const innerPlumeMat = createPlumeShaderMaterial({ coreBoost: 1.55, hueShift: 0.0 });

  // Pool of nozzle plume assemblies (populated dynamically to match real world.anchors.engines!)
  const nozzleRigs = [];

  function ensureNozzleRigs(count) {
    while (nozzleRigs.length < count) {
      const grp = new THREE.Group();
      const outer = new THREE.Mesh(outerPlumeGeo, outerPlumeMat);
      const inner = new THREE.Mesh(innerPlumeGeo, innerPlumeMat);
      const nozzleGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: new THREE.Color(1.4, 2.3, 3.8),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          toneMapped: false,
        })
      );
      nozzleGlow.position.set(-0.5, 0, 0);
      grp.add(outer);
      grp.add(inner);
      grp.add(nozzleGlow);
      engineGroup.add(grp);
      nozzleRigs.push({ grp, outer, inner, nozzleGlow });
    }
    for (let i = 0; i < nozzleRigs.length; i++) {
      nozzleRigs[i].grp.visible = i < count;
    }
  }

  // Grand combined tail plume ribbon for wide departure shot (33.5 - 40 s)
  const masterTrailGeo = new THREE.CylinderGeometry(28.0, 9.0, 1.0, 24, 1, true);
  masterTrailGeo.translate(0, 0.5, 0);
  masterTrailGeo.rotateZ(Math.PI * 0.5);
  const masterTrailMat = createPlumeShaderMaterial({ coreBoost: 1.15, hueShift: 0.08 });
  const masterTrail = new THREE.Mesh(masterTrailGeo, masterTrailMat);
  masterTrail.visible = false;
  engineGroup.add(masterTrail);

  // Ignition blast steam / vapor clouds rushing backward down the drydock cradle (30 - 34.5 s)
  const BLAST_CLOUDS = 54;
  const blastClouds = [];
  const blRng = mulberry32(88317);
  for (let i = 0; i < BLAST_CLOUDS; i++) {
    const isWarm = blRng() < 0.34;
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: isWarm ? new THREE.Color(1.4, 1.05, 0.72) : new THREE.Color(0.75, 0.96, 1.25),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: isWarm ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: !isWarm,
    });
    const sp = new THREE.Sprite(mat);
    engineGroup.add(sp);
    blastClouds.push({
      sp,
      delay: blRng() * 0.95,
      speedX: -(65 + blRng() * 145),
      vy: (blRng() - 0.5) * 62,
      vz: (blRng() - 0.5) * 90,
      baseScale: 24 + blRng() * 44,
      life: 1.6 + blRng() * 1.4,
      isWarm,
    });
  }

  // Hot ignition debris / ember streaks blasting down the cradle (30 - 34 s)
  const BLAST_DEBRIS = 96;
  const blastDebrisMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.32, 1.0, 0.32),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
    }),
    BLAST_DEBRIS
  );
  blastDebrisMesh.frustumCulled = false;
  engineGroup.add(blastDebrisMesh);

  const dbRng = mulberry32(31991);
  const blastDebrisSeeds = [];
  for (let i = 0; i < BLAST_DEBRIS; i++) {
    blastDebrisSeeds.push({
      delay: dbRng() * 1.15,
      life: 0.9 + dbRng() * 1.4,
      sx: -(110 + dbRng() * 210),
      sy: (dbRng() - 0.5) * 95,
      sz: (dbRng() - 0.5) * 115,
      y0: (dbRng() - 0.5) * 28,
      z0: (dbRng() - 0.5) * 28,
      warm: dbRng(),
    });
  }

  // Shock wave ring expanding perpendicular to engine bank right on ignition (30.0 - 31.1 s)
  const ignitionRingMat = new THREE.SpriteMaterial({
    map: ringTex,
    color: new THREE.Color(2.2, 3.0, 4.4),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    opacity: 0,
  });
  const ignitionRing = new THREE.Sprite(ignitionRingMat);
  engineGroup.add(ignitionRing);

  // RCS cold-gas thruster puffs near bow & stern quarters (30.0 - 33.4 s)
  const RCS_COUNT = 8;
  const rcsPuffs = [];
  for (let i = 0; i < RCS_COUNT; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: smokeTex,
        color: new THREE.Color(1.1, 1.45, 2.0),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        toneMapped: false,
        opacity: 0,
      })
    );
    engineGroup.add(sp);
    rcsPuffs.push(sp);
  }

  // =========================================================================
  // 6. AMBIENT ORBITAL DUST / MICRO-ICE MOTES (cinematic depth & parallax)
  // =========================================================================
  const DUST_COUNT = 420;
  const dustGeo = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(DUST_COUNT * 3);
  const dustRng = mulberry32(60609);
  for (let i = 0; i < DUST_COUNT; i++) {
    // Distributed richly across the drydock corridor and launch volume
    dustPositions[i * 3 + 0] = (dustRng() - 0.35) * 950;
    dustPositions[i * 3 + 1] = (dustRng() - 0.5) * 260;
    dustPositions[i * 3 + 2] = (dustRng() - 0.5) * 340;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: glowTex,
    size: 1.55,
    sizeAttenuation: true,
    color: new THREE.Color(0.95, 0.88, 0.78),
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.name = 'vfx_orbital_dust';
  root.add(dustPoints);

  // =========================================================================
  // PER-FRAME PURE UPDATE FUNCTION
  // =========================================================================
  function update(t, {
    weldPos,
    weldNormal,
    weldTangent,
    shipCenter,
    bowPos,
    sternPos,
    enginePositions,
    engineRadii = [],
    shipOffsetX,
    shipHalfLen = 300,
    shipRadius = 48,
    cameraPos,
  }) {
    // --- 1. Macro Welding Torch ---
    const weldInt = getWeldIntensity(t);
    const showWeldVFX = t <= 5.2;
    weldGroup.visible = showWeldVFX;

    if (showWeldVFX) {
      // Build stable tangent basis around weldNormal
      _t1.copy(weldTangent).normalize();
      _t2.crossVectors(weldNormal, _t1).normalize();
      _t1.crossVectors(_t2, weldNormal).normalize();

      // Lock plasma arc & spark origin directly to WD-07's torch tip (zero drift away from electrode!)
      const arcPos = _pos.copy(weldPos).addScaledVector(weldNormal, 0.04);

      if (weldInt > 0.01) {
        arcCore.visible = true;
        arcHalo.visible = true;
        arcStreak.visible = true;
        arcCore.position.copy(arcPos);
        arcHalo.position.copy(arcPos);
        arcStreak.position.copy(arcPos);

        const coreS = 0.24 + 0.16 * weldInt;
        arcCore.scale.set(coreS, coreS, 1);
        arcHalo.scale.set(0.85 + 0.50 * weldInt, 0.85 + 0.50 * weldInt, 1);
        arcStreak.scale.set(2.8 + 1.4 * weldInt, 0.09 + 0.05 * weldInt, 1);
        arcCoreMat.opacity = clamp(weldInt, 0, 1);
        arcHaloMat.opacity = clamp(weldInt * 0.34, 0, 0.52);
        arcStreakMat.opacity = clamp(weldInt * 0.44, 0, 0.62);
      } else {
        arcCore.visible = false;
        arcHalo.visible = false;
        arcStreak.visible = false;
      }

      // Cooling molten weld bead trail behind the advancing arc
      for (let i = 0; i < BEAD_COUNT; i++) {
        const u = i / (BEAD_COUNT - 1);
        const beadTime = u * 2.85;
        if (t < beadTime) {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          beadMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const age = t - beadTime;
        const cool = clamp(age / 2.2, 0, 1);
        const bOffset = (u - 0.5) * 1.15;
        _dummy.position.copy(weldPos).addScaledVector(_t1, bOffset).addScaledVector(weldNormal, 0.025);
        const s = lerp(1.35, 0.72, cool);
        _dummy.scale.set(s * 1.35, s * 0.55, s * 0.85);
        _dummy.updateMatrix();
        beadMesh.setMatrixAt(i, _dummy.matrix);

        // Hot white-yellow -> bright molten orange -> cherry ember -> dark
        const glow = Math.pow(Math.max(0, 1.0 - cool), 1.45);
        _color.setRGB(
          lerp(0.35, 3.8, glow),
          lerp(0.06, 2.5, Math.pow(glow, 1.4)),
          lerp(0.02, 1.4, Math.pow(glow, 2.4))
        );
        beadMesh.setColorAt(i, _color);
      }
      beadMesh.instanceMatrix.needsUpdate = true;
      if (beadMesh.instanceColor) beadMesh.instanceColor.needsUpdate = true;

      // Ballistic velocity-aligned hot sparks with crisp tangent-plane bounce
      for (let i = 0; i < WELD_SPARKS; i++) {
        const s = weldSparkSeeds[i];
        // Continuous cycling during active weld (0..2.9 s), tailing off naturally afterward!
        const localTime = t + s.phase;
        const cycle = Math.floor(localTime / s.period);
        const spawnT = cycle * s.period - s.phase;
        const age = localTime - cycle * s.period;

        if (spawnT > 2.95 || age < 0 || age > s.life) {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          weldSparks.setMatrixAt(i, _dummy.matrix);
          continue;
        }

        const ox = weldPos.x + weldNormal.x * 0.05;
        const oy = weldPos.y + weldNormal.y * 0.05;
        const oz = weldPos.z + weldNormal.z * 0.05;

        // Initial velocity in hemisphere above weld normal
        const cosE = Math.cos(s.elev);
        const sinE = Math.sin(s.elev);
        _dir
          .set(0, 0, 0)
          .addScaledVector(_t1, Math.cos(s.theta) * cosE)
          .addScaledVector(_t2, Math.sin(s.theta) * cosE)
          .addScaledVector(weldNormal, sinE)
          .normalize();

        // Slight exponential micro-drag so streaks feel realistic in near-vacuum + tiny gravity drift
        const drag = 0.85;
        const dist = s.speed * ((1 - Math.exp(-drag * age)) / drag);
        const instSpeed = s.speed * Math.exp(-drag * age);

        _dummy.position.set(
          ox + _dir.x * dist,
          oy + _dir.y * dist - 0.14 * age * age,
          oz + _dir.z * dist
        );

        // Align spark streak box Y-axis along velocity
        _vel.copy(_dir).multiplyScalar(instSpeed);
        _vel.y -= 0.28 * age;
        if (_vel.lengthSq() > 0.0001) {
          _vel.normalize();
          _quat.setFromUnitVectors(_up, _vel);
          _dummy.quaternion.copy(_quat);
        }

        const lifeFrac = age / s.life;
        const len = Math.max(0.06, instSpeed * 0.078 * s.size * (1.0 - lifeFrac * 0.45));
        const thick = (1.0 - lifeFrac * 0.5) * (s.isRogue ? 1.25 : 0.92);
        _dummy.scale.set(thick, len, thick);
        _dummy.updateMatrix();
        weldSparks.setMatrixAt(i, _dummy.matrix);

        // White-yellow -> blazing amber -> cherry red fade
        const heat = Math.pow(Math.max(0, 1.0 - lifeFrac), 1.3);
        _color.setRGB(
          (2.2 + 2.8 * heat),
          (0.6 + 2.4 * Math.pow(heat, 1.35)) * (0.85 + 0.15 * s.warmShift),
          (0.1 + 1.5 * Math.pow(heat, 2.8))
        );
        weldSparks.setColorAt(i, _color);
      }
      weldSparks.instanceMatrix.needsUpdate = true;
      if (weldSparks.instanceColor) weldSparks.instanceColor.needsUpdate = true;

      // Subtle vaporized metal fume puffs lit by cyan weld arc
      for (const p of weldSmokeSprites) {
        const localTime = t + p.phase;
        const age = localTime % p.period;
        const lifeFrac = age / p.period;
        const activeFade = 1.0 - smoothstep(2.9, 4.9, t);
        p.sp.position
          .copy(weldPos)
          .addScaledVector(weldNormal, 0.2 + age * 0.55)
          .addScaledVector(_t1, p.vx * age)
          .addScaledVector(_t2, p.vz * age);
        p.sp.position.y += p.vy * age * 0.25;
        const sc = p.baseScale * (0.65 + lifeFrac * 2.1);
        p.sp.scale.set(sc, sc, 1);
        const alpha = Math.sin(lifeFrac * Math.PI) * 0.14 * activeFade;
        p.sp.material.opacity = alpha;
        // Tint cool blue near active arc, warm dusty amber as arc fades
        p.sp.material.color.setRGB(
          lerp(0.65, 0.95, 1 - weldInt),
          lerp(0.85, 0.72, 1 - weldInt),
          lerp(1.25, 0.62, 1 - weldInt)
        );
      }
    }

    // Distant secondary welder arc during pull-back (2.3 - 5.2 s)
    if (t > 2.3 && t < 5.2) {
      distWeldSprite.visible = true;
      const dFlick = 0.5 + 0.5 * fbm1(t * 24.0 + 7.1, 2);
      distWeldSprite.position.set(shipCenter.x - 42, shipCenter.y + 18, shipCenter.z + shipRadius * 0.85);
      const s = 3.2 + 2.8 * dFlick;
      distWeldSprite.scale.set(s, s, 1);
      distWeldSprite.material.opacity = 0.85 * smoothstep(2.3, 2.7, t) * (1 - smoothstep(4.7, 5.2, t)) * dFlick;
    } else {
      distWeldSprite.visible = false;
    }

    // --- 2. Assembly Lock Shock Rings & Spark Bursts ---
    let lockIdx = 0;
    const showLocks = t >= 13.0 && t <= 23.6;
    lockGroup.visible = showLocks;
    if (showLocks) {
      for (let e = 0; e < LOCK_EVENTS.length; e++) {
        const ev = LOCK_EVENTS[e];
        const dt = t - ev.t;
        const ex = shipCenter.x + ev.xFrac * shipHalfLen * 0.82;
        const ey = shipCenter.y + ev.yOff;
        const ez = shipCenter.z + ev.side * ev.zOff;

        // Compact crisp blue-white shock ring flush on hull seam (subtle, never floating sticker!)
        const rSp = lockRings[e];
        const rMat = lockRingMats[e];
        if (dt >= 0 && dt < 0.52) {
          rSp.visible = true;
          rSp.position.set(ex, ey, ez);
          const u = dt / 0.52;
          const sc = lerp(2.5, 19 * ev.strength, Math.pow(u, 0.55));
          rSp.scale.set(sc, sc, 1);
          rMat.opacity = Math.pow(1.0 - u, 2.0) * 0.42 * ev.strength;
        } else {
          rSp.visible = false;
        }

        // Directional spark spray
        for (let j = 0; j < LOCK_SPARK_PER; j++) {
          const sd = lockSparkSeeds[lockIdx];
          if (dt < 0 || dt > sd.life) {
            _dummy.scale.set(0, 0, 0);
            _dummy.updateMatrix();
            lockSparkMesh.setMatrixAt(lockIdx, _dummy.matrix);
          } else {
            const cE = Math.cos(sd.elev);
            const sE = Math.sin(sd.elev);
            _dir.set(Math.cos(sd.theta) * cE, Math.sin(sd.theta) * cE, sE * ev.side).normalize();
            const d = sd.speed * dt * (1 - 0.25 * dt);
            _dummy.position.set(ex + _dir.x * d, ey + _dir.y * d, ez + _dir.z * d);
            _quat.setFromUnitVectors(_up, _dir);
            _dummy.quaternion.copy(_quat);
            const lf = dt / sd.life;
            _dummy.scale.set(1.0 - lf * 0.5, Math.max(0.5, sd.speed * 0.08 * (1 - lf * 0.4)), 1.0 - lf * 0.5);
            _dummy.updateMatrix();
            lockSparkMesh.setMatrixAt(lockIdx, _dummy.matrix);

            const heat = 1.0 - lf;
            _color.setRGB(1.8 + 2.8 * heat, 1.0 + 2.2 * heat, 0.6 + 2.4 * Math.pow(heat, 2.0));
            lockSparkMesh.setColorAt(lockIdx, _color);
          }
          lockIdx++;
        }
      }
      lockSparkMesh.instanceMatrix.needsUpdate = true;
      if (lockSparkMesh.instanceColor) lockSparkMesh.instanceColor.needsUpdate = true;
    }

    // --- 3. Power-Up Energy Ripple Glints (tucked tight to hull armor seams!) ---
    const powerP = getPowerProgress(t);
    const showPower = t >= 23.0 && t <= 30.2;
    powerGroup.visible = showPower;
    if (showPower) {
      const envFade = smoothstep(23.1, 23.4, t) * (1.0 - smoothstep(29.1, 30.1, t));
      for (const m of powerMotes) {
        const diff = powerP - m.frac;
        if (diff > -0.02 && diff < 0.12) {
          const pulse = Math.sin(clamp((diff + 0.02) / 0.14, 0, 1) * Math.PI);
          const x = lerp(bowPos.x, sternPos.x, m.frac);
          const y = shipCenter.y + Math.sin(m.ang) * 18.0 + 4.0;
          const z = shipCenter.z + m.side * Math.max(26.0, 41.0 * Math.cos(m.ang * 0.55));
          m.sp.visible = true;
          m.sp.position.set(x, y, z);
          const sc = (3.4 + 4.2 * m.jitter) * pulse;
          m.sp.scale.set(sc, sc, 1);
          m.sp.material.opacity = pulse * 0.42 * envFade;
        } else {
          m.sp.visible = false;
        }
      }
    }

    // --- 4. Clamp Release Cryogen / Cold-Gas Plumes ---
    const showClamps = t >= 26.4 && t <= 32.0;
    clampGroup.visible = showClamps;
    if (showClamps) {
      for (const p of clampPuffs) {
        const ev = CLAMP_EVENTS[p.cIdx];
        const age = t - (ev.t + p.delay);
        if (age < 0 || age > p.life) {
          p.sp.visible = false;
          continue;
        }
        p.sp.visible = true;
        const u = age / p.life;
        // Origin pinned at Shipyard's real broadside clamp hardpoints (y=-2, z=+-45)
        const ox = ev.xOffset;
        const oy = -2.0;
        const oz = ev.side * 46.5;
        p.sp.position.set(
          ox + p.vx * age,
          oy - Math.abs(p.vy) * age * 0.55,
          oz + ev.side * p.vz * age * 1.15
        );
        const sc = 9 + p.grow * 1.15 * Math.pow(u, 0.72);
        p.sp.scale.set(sc, sc, 1);
        p.sp.material.opacity = Math.sin(Math.min(1, u * 3.2) * Math.PI * 0.5) * Math.pow(1.0 - u, 1.3) * 0.58 * ev.strength;
      }
    }

    // --- 5. Main Engine Volumetric Mach-Diamond Plumes & Ignition Blast ---
    const thrust = getEngineThrust(t);
    const speed = getShipSpeed(t);
    const showEngines = thrust > 0.005;
    engineGroup.visible = showEngines;

    if (showEngines) {
      outerPlumeMat.uniforms.uTime.value = t;
      outerPlumeMat.uniforms.uThrust.value = thrust;
      outerPlumeMat.uniforms.uSpeed.value = speed;
      innerPlumeMat.uniforms.uTime.value = t;
      innerPlumeMat.uniforms.uThrust.value = thrust;
      innerPlumeMat.uniforms.uSpeed.value = speed;

      const list = enginePositions.length > 0 ? enginePositions : [sternPos];
      ensureNozzleRigs(list.length);

      // Scale plume diameter & length precisely to each engine bell's real radius (fallback proportional to count)
      const fallbackR = list.length <= 2 ? 9.5 : list.length <= 6 ? 6.4 : 4.2;
      for (let i = 0; i < list.length; i++) {
        const ep = list[i];
        const rig = nozzleRigs[i];
        rig.grp.position.copy(ep);

        const realR = engineRadii[i] > 0.5 ? engineRadii[i] : fallbackR;
        const plumeR = realR * 0.88; // hugs bell rim cleanly
        const nozzleLen = lerp(realR * 1.4, realR * 14.5, Math.pow(clamp(thrust, 0, 1.25), 0.78)) + Math.min(220, speed * 0.45) * (realR / 9.5);
        const lenJitter = 0.93 + 0.14 * Math.sin(t * 21.0 + i * 2.13);

        rig.outer.scale.set(nozzleLen * lenJitter, plumeR * (0.68 + 0.52 * clamp(thrust, 0, 1.1)), plumeR * (0.68 + 0.52 * clamp(thrust, 0, 1.1)));
        rig.inner.scale.set(nozzleLen * 0.82 * lenJitter, plumeR * 0.68, plumeR * 0.68);

        const glowS = plumeR * (1.75 + 1.65 * clamp(thrust, 0, 1.2));
        rig.nozzleGlow.scale.set(glowS, glowS, 1);
        rig.nozzleGlow.material.opacity = clamp(thrust * 0.68, 0, 0.82);
      }

      // Grand unified trailing departure ribbon in pass-by & wide departure shots (33.0 - 40.0 s)
      if (t > 32.5) {
        masterTrail.visible = true;
        masterTrailMat.uniforms.uTime.value = t;
        masterTrailMat.uniforms.uThrust.value = 0.65 * smoothstep(32.5, 34.5, t);
        masterTrailMat.uniforms.uSpeed.value = speed;
        const cx = list.reduce((a, b) => a + b.x, 0) / list.length;
        const cy = list.reduce((a, b) => a + b.y, 0) / list.length;
        const cz = list.reduce((a, b) => a + b.z, 0) / list.length;
        masterTrail.position.set(cx - 25, cy, cz);
        const ribbonLen = 340 + Math.min(720, shipOffsetX * 0.42);
        masterTrail.scale.set(ribbonLen, 1.05, 1.05);
      } else {
        masterTrail.visible = false;
      }

      // Ignition shock ring expanding past aft drydock mouth right at 30.00 s
      const rAge = t - 30.00;
      if (rAge >= 0 && rAge < 1.25) {
        ignitionRing.visible = true;
        const u = rAge / 1.25;
        ignitionRing.position.set(sternPos.x - 16 - rAge * 42, sternPos.y, sternPos.z);
        const sc = lerp(22, 235, Math.pow(u, 0.5));
        ignitionRing.scale.set(sc, sc, 1);
        ignitionRingMat.opacity = Math.pow(1.0 - u, 2.0) * 0.34;
      } else {
        ignitionRing.visible = false;
      }

      // Boiling ignition vapor / fire clouds sweeping down the cradle rails (30.0 - 34.5 s)
      const dockEngineX = sternPos.x - shipOffsetX;
      for (const c of blastClouds) {
        const age = t - (30.0 + c.delay);
        if (age < 0 || age > c.life) {
          c.sp.visible = false;
          continue;
        }
        c.sp.visible = true;
        const u = age / c.life;
        c.sp.position.set(
          dockEngineX - 18 + c.speedX * age,
          sternPos.y + c.vy * age,
          sternPos.z + c.vz * age
        );
        const sc = c.baseScale * (0.65 + u * 2.4);
        c.sp.scale.set(sc, sc, 1);
        const baseAlpha = c.isWarm ? 0.12 : 0.16;
        c.sp.material.opacity = Math.sin(Math.min(1, u * 3.5) * Math.PI * 0.5) * Math.pow(1 - u, 1.55) * baseAlpha;
      }

      // Scorching debris / spark streaks torn off the drydock cradle on ignition
      for (let i = 0; i < BLAST_DEBRIS; i++) {
        const db = blastDebrisSeeds[i];
        const age = t - (30.0 + db.delay);
        if (age < 0 || age > db.life) {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          blastDebrisMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const lf = age / db.life;
        _dummy.position.set(
          dockEngineX - 12 + db.sx * age,
          sternPos.y + db.y0 + db.sy * age,
          sternPos.z + db.z0 + db.sz * age
        );
        _vel.set(db.sx, db.sy, db.sz).normalize();
        _quat.setFromUnitVectors(_up, _vel);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(1.0 - lf * 0.5, 16 + 18 * (1 - lf), 1.0 - lf * 0.5);
        _dummy.updateMatrix();
        blastDebrisMesh.setMatrixAt(i, _dummy.matrix);
        const h = 1.0 - lf;
        _color.setRGB(1.8 + 2.4 * h, 1.2 + 2.2 * h, 0.8 + 3.0 * Math.pow(h, 1.8));
        blastDebrisMesh.setColorAt(i, _color);
      }
      blastDebrisMesh.instanceMatrix.needsUpdate = true;
      if (blastDebrisMesh.instanceColor) blastDebrisMesh.instanceColor.needsUpdate = true;

      // RCS stabilizing cold-gas bursts (30.15 - 33.4 s)
      const rcsEnv = smoothstep(30.1, 30.35, t) * (1.0 - smoothstep(32.5, 33.5, t));
      const rcsPulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      const rcsCoords = [
        [bowPos.x - 45, bowPos.y + shipRadius * 0.72, bowPos.z + shipRadius * 0.65],
        [bowPos.x - 45, bowPos.y - shipRadius * 0.72, bowPos.z - shipRadius * 0.65],
        [bowPos.x - 45, bowPos.y + shipRadius * 0.72, bowPos.z - shipRadius * 0.65],
        [bowPos.x - 45, bowPos.y - shipRadius * 0.72, bowPos.z + shipRadius * 0.65],
        [sternPos.x + 48, sternPos.y + shipRadius * 0.78, sternPos.z + shipRadius * 0.72],
        [sternPos.x + 48, sternPos.y - shipRadius * 0.78, sternPos.z - shipRadius * 0.72],
        [sternPos.x + 48, sternPos.y + shipRadius * 0.78, sternPos.z - shipRadius * 0.72],
        [sternPos.x + 48, sternPos.y - shipRadius * 0.78, sternPos.z + shipRadius * 0.72],
      ];
      for (let i = 0; i < RCS_COUNT; i++) {
        const sp = rcsPuffs[i];
        const sidePulse = (i % 2 === 0 ? rcsPulse : 1.0 - rcsPulse * 0.6) * rcsEnv;
        if (sidePulse < 0.05) {
          sp.visible = false;
        } else {
          sp.visible = true;
          sp.position.set(rcsCoords[i][0], rcsCoords[i][1], rcsCoords[i][2]);
          const s = 10 + 14 * sidePulse;
          sp.scale.set(s, s, 1);
          sp.material.opacity = sidePulse * 0.34;
        }
      }
    }

    // --- 6. Subtle orbital dust parallax shimmer ---
    dustMat.opacity = t < 3.0 ? 0.14 : t > 35.0 ? 0.10 : 0.24;
    if (cameraPos) {
      // Gently breathe dust visibility down when close-in macro dominates
      dustPoints.position.y = Math.sin(t * 0.08) * 3.0;
    }
  }

  return {
    root,
    update,
    dispose() {
      glowTex.dispose();
      smokeTex.dispose();
      streakTex.dispose();
      ringTex.dispose();
      outerPlumeGeo.dispose();
      innerPlumeGeo.dispose();
      outerPlumeMat.dispose();
      innerPlumeMat.dispose();
      masterTrailGeo.dispose();
      masterTrailMat.dispose();
      beadGeo.dispose();
      sparkGeo.dispose();
      dustGeo.dispose();
    },
  };
}

// --- Procedural Canvas Textures (zero external files!) ---

function makeRadialGlowTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSoftStreakTexture() {
  const w = 256;
  const h = 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const ny = (y / (h - 1)) * 2 - 1;
    const wy = Math.exp(-ny * ny * 14.0);
    for (let x = 0; x < w; x++) {
      const nx = (x / (w - 1)) * 2 - 1;
      const wx = Math.exp(-nx * nx * 5.2);
      const a = Math.min(255, Math.round(wx * wy * 255));
      const idx = (y * w + x) * 4;
      img.data[idx + 0] = 255;
      img.data[idx + 1] = 255;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSoftSmokeTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const rng = mulberry32(4242);
  ctx.clearRect(0, 0, s, s);
  for (let i = 0; i < 16; i++) {
    const x = s * 0.5 + (rng() - 0.5) * s * 0.32;
    const y = s * 0.5 + (rng() - 0.5) * s * 0.32;
    const r = s * (0.20 + rng() * 0.22);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0.0, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.08)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeShockRingTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.26, s / 2, s / 2, s * 0.49);
  g.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.76, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.88, 'rgba(255,255,255,0.35)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
