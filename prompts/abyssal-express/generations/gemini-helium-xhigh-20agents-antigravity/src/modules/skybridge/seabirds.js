import * as THREE from 'three';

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

// Sculpted anatomical coastal gull geometry (+Z forward, +Y dorsal up, +/-X wingspan).
function buildGullGeometry() {
  const positions = [];
  const wingSpanAttr = [];
  const wingSideAttr = [];
  const chordAttr = [];
  const zoneAttr = [];
  const indices = [];

  function pushVert(x, y, z, span, side, chord, zone) {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    wingSpanAttr.push(span);
    wingSideAttr.push(side);
    chordAttr.push(chord);
    zoneAttr.push(zone);
    return idx;
  }

  function addQuad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }

  // 1. Streamlined fuselage body (diamond/hex cross-section rings from beak to tail root)
  const rings = [
    { z:  0.54, rx: 0.012, ryTop: 0.012, ryBot: -0.008 }, // beak tip
    { z:  0.38, rx: 0.048, ryTop: 0.048, ryBot: -0.025 }, // head
    { z:  0.22, rx: 0.068, ryTop: 0.056, ryBot: -0.055 }, // neck/chest start
    { z:  0.04, rx: 0.088, ryTop: 0.068, ryBot: -0.082 }, // main breast
    { z: -0.18, rx: 0.072, ryTop: 0.052, ryBot: -0.056 }, // belly taper
    { z: -0.36, rx: 0.042, ryTop: 0.032, ryBot: -0.024 }  // tail root
  ];
  const segs = 6;
  const ringStart = [];
  for (const r of rings) {
    const start = positions.length / 3;
    ringStart.push(start);
    for (let k = 0; k < segs; k++) {
      const ang = (k / segs) * Math.PI * 2;
      const x = Math.sin(ang) * r.rx;
      const cy = Math.cos(ang);
      const y = cy >= 0 ? cy * r.ryTop : -cy * r.ryBot;
      pushVert(x, y, r.z, 0, 0, 0.5, 0);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const a0 = ringStart[i];
    const b0 = ringStart[i + 1];
    for (let k = 0; k < segs; k++) {
      const k1 = (k + 1) % segs;
      addQuad(a0 + k, b0 + k, b0 + k1, a0 + k1);
    }
  }

  // 2. Fanned coastal gull tail feathers
  const tRootL = pushVert(-0.046, 0.014, -0.34, 0, 0, 0.0, 3);
  const tRootC = pushVert( 0.000, 0.022, -0.35, 0, 0, 0.0, 3);
  const tRootR = pushVert( 0.046, 0.014, -0.34, 0, 0, 0.0, 3);
  const tTipL  = pushVert(-0.205, 0.005, -0.72, 0.20, -1, 1.0, 3);
  const tTipC  = pushVert( 0.000, 0.015, -0.76, 0.0,   0, 1.0, 3);
  const tTipR  = pushVert( 0.205, 0.005, -0.72, 0.20,  1, 1.0, 3);
  addQuad(tRootL, tTipL, tTipC, tRootC);
  addQuad(tRootC, tTipC, tTipR, tRootR);

  // 3. Articulated cambered two-segment gull wings (carpal forward bend + swept primary tips!)
  const stations = [
    { u: 0.00, x: 0.06, zLead:  0.19, zMid:  0.03, zTrail: -0.17, yLead: 0.038, yMid: 0.056, yTrail: 0.022 },
    { u: 0.26, x: 0.28, zLead:  0.23, zMid:  0.06, zTrail: -0.14, yLead: 0.072, yMid: 0.094, yTrail: 0.052 },
    { u: 0.50, x: 0.51, zLead:  0.26, zMid:  0.09, zTrail: -0.10, yLead: 0.105, yMid: 0.125, yTrail: 0.078 }, // wrist elbow
    { u: 0.78, x: 0.79, zLead:  0.09, zMid: -0.05, zTrail: -0.23, yLead: 0.058, yMid: 0.072, yTrail: 0.036 },
    { u: 1.00, x: 1.02, zLead: -0.16, zMid: -0.23, zTrail: -0.32, yLead: -0.010, yMid: -0.006, yTrail: -0.018 } // sharp wingtip
  ];

  for (const side of [-1, 1]) {
    const rows = [];
    for (const st of stations) {
      const zone = st.u < 0.52 ? 1.0 : 2.0;
      const iLead  = pushVert(side * st.x, st.yLead,  st.zLead,  st.u, side, 0.0, zone);
      const iMid   = pushVert(side * st.x, st.yMid,   st.zMid,   st.u, side, 0.45, zone);
      const iTrail = pushVert(side * st.x, st.yTrail, st.zTrail, st.u, side, 1.0, zone);
      rows.push([iLead, iMid, iTrail]);
    }
    for (let i = 0; i < stations.length - 1; i++) {
      const r0 = rows[i];
      const r1 = rows[i + 1];
      if (side > 0) {
        addQuad(r0[0], r0[1], r1[1], r1[0]);
        addQuad(r0[1], r0[2], r1[2], r1[1]);
      } else {
        addQuad(r0[0], r1[0], r1[1], r0[1]);
        addQuad(r0[1], r1[1], r1[2], r0[2]);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aWingSpan', new THREE.Float32BufferAttribute(wingSpanAttr, 1));
  geo.setAttribute('aWingSide', new THREE.Float32BufferAttribute(wingSideAttr, 1));
  geo.setAttribute('aChord', new THREE.Float32BufferAttribute(chordAttr, 1));
  geo.setAttribute('aZone', new THREE.Float32BufferAttribute(zoneAttr, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSeabirds({ seed, track }) {
  const rng = makeRng(seed + 12347);
  const root = new THREE.Group();
  root.name = 'coastal_seabirds';

  const BREACH_COUNT = 72;
  const PYLON_COUNT = 112;
  const TOTAL = BREACH_COUNT + PYLON_COUNT; // 184 animated coastal gulls!

  const birdGeo = buildGullGeometry();
  const baseSunDir = new THREE.Vector3(-0.22, 0.115, 0.968).normalize();

  const birds = [];
  const iFlapParams = new Float32Array(TOTAL * 4); // phase, baseFreq, role(1=breach,0=pylon), glideBias
  const iTint = new Float32Array(TOTAL);

  // Breach flock (erupts dramatically at t=37.5s! Half around BREACH_POINT, half right ahead along launch span!)
  const bp = track.BREACH_POINT.clone();
  for (let i = 0; i < BREACH_COUNT; i++) {
    const isForwardGroup = i >= 36;
    const anchor = isForwardGroup
      ? track.getFrame(0.836 + rng() * 0.016).pos.clone()
      : bp.clone();
    if (isForwardGroup) anchor.y = 0;

    const baseAngle = rng() * Math.PI * 2;
    const baseRadius = isForwardGroup ? (22 + rng() * 48) : (24 + rng() * 58);
    const orbitSpeed = (rng() > 0.5 ? 1 : -1) * (0.26 + rng() * 0.24);
    const startY = isForwardGroup ? (14.0 + rng() * 26.0) : (5.0 + rng() * 19.0);
    const burstSpeedOut = 12 + rng() * 22;
    const burstSpeedUp = 15 + rng() * 24;
    const burstAngle = baseAngle + (rng() - 0.5) * 0.55;
    const scale = 1.25 + rng() * 0.85; // ~2.5 .. 4.2 m heroic wingspan for cinema clarity

    birds.push({
      role: 1,
      anchor,
      baseAngle,
      baseRadius,
      orbitSpeed,
      startY,
      burstSpeedOut,
      burstSpeedUp,
      burstAngle,
      driftZ: isForwardGroup ? (12.0 + rng() * 20.0) : (6.0 + rng() * 18.0),
      bobAmp: 1.0 + rng() * 2.2,
      bobPhase: rng() * Math.PI * 2,
      scale
    });

    iFlapParams[i * 4]     = rng() * Math.PI * 2;
    iFlapParams[i * 4 + 1] = 7.2 + rng() * 3.0;
    iFlapParams[i * 4 + 2] = 1.0; // breach eruption bird
    iFlapParams[i * 4 + 3] = 0.25 + rng() * 0.35;
    iTint[i] = rng();
  }

  // Pylon-wheeling & mid-span bridge corridor flocks around Towers 1, 2, 3 and spans 1-2 / 2-3
  const towerS = [0.864, 0.892, 0.916, 0.944, 0.968];
  const towerCenters = towerS.map(s => track.getFrame(s).pos.clone());

  for (let i = 0; i < PYLON_COUNT; i++) {
    const idx = BREACH_COUNT + i;
    const tIdx = i % towerCenters.length;
    const isMidSpan = tIdx === 1 || tIdx === 3;
    const center = towerCenters[tIdx].clone();
    const orbitRx = isMidSpan ? (18 + rng() * 58) : (26 + rng() * 88);
    const orbitRz = isMidSpan ? (36 + rng() * 86) : (32 + rng() * 94);
    const baseAngle = rng() * Math.PI * 2;
    const orbitSpeed = (rng() > 0.5 ? 1 : -1) * (0.14 + rng() * 0.14);
    const altY = center.y + (isMidSpan ? (16 + rng() * 68) : (12 + rng() * 102));
    const tilt = (rng() - 0.5) * 26;
    const fig8 = rng() > 0.50 ? 1.0 : 0.0;
    const scale = 1.35 + rng() * 0.95; // ~2.7 .. 4.6 m heroic wingspan

    birds.push({
      role: 0,
      center,
      orbitRx,
      orbitRz,
      baseAngle,
      orbitSpeed,
      altY,
      tilt,
      fig8,
      bobAmp: 2.5 + rng() * 6.5,
      bobPhase: rng() * Math.PI * 2,
      scale
    });

    iFlapParams[idx * 4]     = rng() * Math.PI * 2;
    iFlapParams[idx * 4 + 1] = 5.4 + rng() * 2.4;
    iFlapParams[idx * 4 + 2] = 0.0;
    iFlapParams[idx * 4 + 3] = 0.45 + rng() * 0.35; // more soaring glides near tower thermals!
    iTint[idx] = rng();
  }

  birdGeo.setAttribute('iFlapParams', new THREE.InstancedBufferAttribute(iFlapParams, 4));
  birdGeo.setAttribute('iTint', new THREE.InstancedBufferAttribute(iTint, 1));

  const uniforms = {
    uTime: { value: 0 },
    uBreachTime: { value: track.BREACH_TIME },
    uSunDir: { value: baseSunDir.clone() }
  };

  const birdMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aWingSpan;
      attribute float aWingSide;
      attribute float aChord;
      attribute float aZone;
      attribute vec4 iFlapParams;
      attribute float iTint;

      uniform float uTime;
      uniform float uBreachTime;

      varying float vWingSpan;
      varying float vZone;
      varying float vChord;
      varying float vTint;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        float phase0   = iFlapParams.x;
        float baseFreq = iFlapParams.y;
        float role     = iFlapParams.z;
        float glideB   = iFlapParams.w;

        // Smooth glide-vs-flap envelope (pure function of t!)
        float glideWave = sin(uTime * 0.72 + phase0 * 1.9);
        float flapEnv = smoothstep(-0.35, 0.45, glideWave + (0.65 - glideB));

        // Breach eruption frenzy! Fast vigorous climbing wingbeats at t = 37.4 .. 41.5 s
        float tau = max(0.0, uTime - (uBreachTime - 0.1));
        float burstFrenzy = role * exp(-pow((tau - 0.8) / 2.6, 2.0));
        float freq = baseFreq * (1.0 + burstFrenzy * 0.85);
        flapEnv = clamp(mix(flapEnv, 1.0, burstFrenzy * 0.92), 0.12, 1.0);

        float ph = uTime * freq + phase0;
        float primary = sin(ph);
        float wrist   = sin(ph - 0.82); // secondary carpal lag for graceful gull wave!

        vec3 p = position;
        float span = aWingSpan;
        float isWing = step(0.01, abs(aWingSide)) * step(0.5, aZone) * step(aZone, 2.5);

        if (isWing > 0.5) {
          // Inner arm beats around shoulder; outer primary bends further with delayed phase
          float innerW = smoothstep(0.0, 0.55, span);
          float outerW = smoothstep(0.42, 1.0, span);
          float amp = 0.24 + burstFrenzy * 0.16;

          float lift = (primary * innerW * 0.85 + wrist * outerW * 0.95) * amp * flapEnv;
          // Graceful gull M-arch soar hold during glide phases
          float soarArch = (sin(span * 3.14159) * 0.09 - outerW * 0.06) * (1.0 - flapEnv);
          p.y += lift + soarArch;

          // Slight inward wing arc during extreme up/downstroke (prevents rubbery stretching!)
          float tuck = abs(primary * innerW + wrist * outerW) * 0.075 * flapEnv;
          p.x -= aWingSide * tuck * span;

          // Subtle aerodynamic wing twist across chord on downstroke vs upstroke
          p.y += (aChord - 0.45) * (-cos(ph - 0.35)) * 0.11 * outerW * flapEnv;
        } else {
          // Subtle counter-heave bob of fuselage body on strong downstrokes
          p.y -= primary * 0.048 * flapEnv;
          // Tail fans/pitches slightly during burst ascent
          if (aZone > 2.5) {
            p.y += burstFrenzy * 0.06 * aChord;
          }
        }

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;

        vWingSpan = span;
        vZone = aZone;
        vChord = aChord;
        vTint = iTint;
        vWorldPos = worldPos.xyz;
        // Transform normal cleanly through instance + model linear matrix
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;

      varying float vWingSpan;
      varying float vZone;
      varying float vChord;
      varying float vTint;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 n = normalize(vWorldNormal);
        if (!gl_FrontFacing) n = -n;

        vec3 sunDir = normalize(uSunDir);
        vec3 viewDir = normalize(vWorldPos - cameraPosition);

        // Coastal herring/albatross gull plumage: ivory belly/head, cool pearl-grey mantle, dark slate wingtips!
        vec3 ivory = vec3(0.96, 0.94, 0.92);
        vec3 slate = vec3(0.56, 0.60, 0.68);
        vec3 tipBlack = vec3(0.08, 0.09, 0.12);

        float upperSide = smoothstep(-0.2, 0.5, n.y);
        vec3 albedo = mix(ivory, slate * (0.9 + vTint * 0.18), upperSide * 0.62);

        // Crisp dark-tipped primary gull feathers + subtle tail band
        float wingTipMask = step(0.5, vZone) * step(vZone, 2.5) * smoothstep(0.76, 0.92, vWingSpan);
        float trailingEdge = step(0.5, vZone) * step(vZone, 2.5) * smoothstep(0.72, 1.0, vChord) * 0.25;
        float tailBand = step(2.5, vZone) * smoothstep(0.72, 0.88, vChord) * 0.8;
        albedo = mix(albedo, tipBlack, clamp(wingTipMask + tailBand * 0.7, 0.0, 1.0));
        albedo = mix(albedo, slate * 0.55, trailingEdge);

        // Low golden sunset diffuse + cool twilight shadow fill
        float ndl = max(0.0, dot(n, sunDir));
        vec3 sunCol = vec3(1.00, 0.76, 0.44);
        vec3 skyFill = vec3(0.42, 0.36, 0.58);
        vec3 col = albedo * (skyFill * 0.52 + sunCol * ndl * 1.15);

        // Backlit translucent wing feather rim glow (iconic golden silhouette!)
        float backLight = pow(max(0.0, dot(viewDir, sunDir)), 3.0);
        float thinWing = step(0.5, vZone) * step(vZone, 2.5) * (1.0 - wingTipMask * 0.75);
        float fresnel = pow(1.0 - abs(dot(n, viewDir)), 2.2);
        col += vec3(1.00, 0.74, 0.38) * (backLight * 0.72 * thinWing + fresnel * 0.45 * (0.35 + backLight));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.InstancedMesh(birdGeo, birdMat, TOTAL);
  mesh.name = 'gull_flock';
  mesh.frustumCulled = false;

  // Pure analytical position evaluator as a function of t
  function evalBirdPos(b, t, outVec) {
    if (b.role === 1) {
      // Breach-eruption flock around BREACH_POINT
      const tau = Math.max(0, t - (track.BREACH_TIME - 0.1));
      const burstOut = b.burstSpeedOut * (1 - Math.exp(-tau * 0.65)) * 2.2 + tau * 6.5;
      const burstUp  = b.burstSpeedUp  * (1 - Math.exp(-tau * 0.78)) * 2.0 + tau * 5.2;
      const swirlAng = b.baseAngle + t * b.orbitSpeed + tau * (b.orbitSpeed > 0 ? 0.25 : -0.25);

      const x = b.anchor.x + Math.cos(swirlAng) * b.baseRadius + Math.cos(b.burstAngle) * burstOut;
      const z = b.anchor.z + Math.sin(swirlAng) * b.baseRadius + Math.sin(b.burstAngle) * burstOut + tau * b.driftZ * 0.45;
      const y = b.startY + burstUp + Math.sin(t * 1.4 + b.bobPhase) * b.bobAmp;
      outVec.set(x, y, z);
    } else {
      // Pylon-wheeling thermal flock
      const ang = b.baseAngle + t * b.orbitSpeed;
      const rx = b.orbitRx;
      const rz = b.orbitRz;
      const ox = Math.cos(ang) * rx;
      const oz = (b.fig8 > 0.5 ? Math.sin(ang * 2.0) * 0.55 : Math.sin(ang)) * rz;
      const oy = Math.sin(ang + b.bobPhase) * b.tilt * 0.5 + Math.sin(t * 0.9 + b.bobPhase) * b.bobAmp;
      outVec.set(b.center.x + ox, Math.max(16, b.altY + oy), b.center.z + oz);
    }
    return outVec;
  }

  const pNow = new THREE.Vector3();
  const pPrev = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const velPrev = new THREE.Vector3();
  const velNext = new THREE.Vector3();
  const nPrev = new THREE.Vector3();
  const nNext = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const rotMat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const bankQ = new THREE.Quaternion();
  const scaleV = new THREE.Vector3();
  const instMat = new THREE.Matrix4();

  function update(t, sunDir = null) {
    uniforms.uTime.value = t;
    if (sunDir && sunDir.lengthSq() > 0.1) {
      uniforms.uSunDir.value.copy(sunDir).normalize();
    }

    const dt = 0.08;
    for (let i = 0; i < TOTAL; i++) {
      const b = birds[i];
      evalBirdPos(b, t - dt, pPrev);
      evalBirdPos(b, t,      pNow);
      evalBirdPos(b, t + dt, pNext);

      velPrev.subVectors(pNow, pPrev);
      velNext.subVectors(pNext, pNow);
      fwd.subVectors(pNext, pPrev);
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
      else fwd.normalize();

      right.crossVectors(worldUp, fwd);
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      else right.normalize();
      up.crossVectors(fwd, right).normalize();

      // Natural aerodynamic wing bank into turns!
      if (velPrev.lengthSq() > 1e-6) nPrev.copy(velPrev).normalize(); else nPrev.copy(fwd);
      if (velNext.lengthSq() > 1e-6) nNext.copy(velNext).normalize(); else nNext.copy(fwd);
      const turnRate = nNext.sub(nPrev).dot(right);
      const bank = THREE.MathUtils.clamp(-turnRate * 7.5, -0.58, 0.58);
      bankQ.setFromAxisAngle(fwd, bank);
      right.applyQuaternion(bankQ).normalize();
      up.applyQuaternion(bankQ).normalize();

      rotMat.makeBasis(right, up, fwd);
      q.setFromRotationMatrix(rotMat);
      scaleV.setScalar(b.scale);
      instMat.compose(pNow, q, scaleV);
      mesh.setMatrixAt(i, instMat);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  root.add(mesh);
  return { root, update };
}
