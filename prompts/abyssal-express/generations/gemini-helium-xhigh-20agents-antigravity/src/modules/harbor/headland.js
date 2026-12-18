import * as THREE from 'three';

function makeFoamRingMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffe9c7) }
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float dist = length(vUv * 2.0 - 1.0);
        float wave = 0.5 + 0.5 * sin(dist * 24.0 - uTime * 2.6 + atan(vUv.y - 0.5, vUv.x - 0.5) * 4.0);
        float ring = smoothstep(0.98, 0.72, dist) * smoothstep(0.38, 0.65, dist);
        float alpha = ring * (0.35 + 0.42 * wave);
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
}

function makeVolumetricBeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xffdfa0) },
      uStrength: { value: 0.34 }
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        // Cone vUv.y: 1 near narrow lantern tip, 0 near far wide opening (or vice-versa).
        // Fade gracefully along distance and soften edges via fresnel dot product.
        float distFade = pow(clamp(vUv.y, 0.0, 1.0), 1.45) * smoothstep(0.0, 0.14, vUv.y);
        vec3 n = normalize(vNormalV);
        vec3 v = normalize(vViewPos);
        float edgeSoft = pow(abs(dot(n, v)), 1.35);
        float alpha = distFade * edgeSoft * uStrength;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
}

/**
 * Deterministic rocky height function for the headland island.
 */
function headlandNoise(x, z) {
  return (
    Math.sin(x * 0.042 + 0.5) * Math.cos(z * 0.036 - 0.3) * 6.5 +
    Math.sin(x * 0.095 - z * 0.081) * 3.1 +
    Math.cos(x * 0.18 + z * 0.15) * 1.4
  );
}

/**
 * Builds a rocky stratified headland mass with cliff vertex colors, sea stacks,
 * keeper's cottage, white-and-crimson lighthouse with rotating dual volumetric beams,
 * harbor breakwaters with red/green entrance towers, channel buoys, and East Pier Ferris Wheel.
 */
export function buildHeadlandAndHarborWorks({ cliffTex, lhTex, promTex, glowTex, rng }) {
  const root = new THREE.Group();
  root.name = 'headland_and_breakwaters';

  const cliffMat = new THREE.MeshStandardMaterial({
    map: cliffTex.map,
    bumpMap: cliffTex.bumpMap,
    bumpScale: 1.8,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.04
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: promTex.map,
    roughnessMap: promTex.roughnessMap,
    color: 0x8f887f,
    roughness: 0.86,
    metalness: 0.06
  });
  const whiteSteel = new THREE.MeshStandardMaterial({ color: 0xebe6de, metalness: 0.58, roughness: 0.32 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x24282f, metalness: 0.82, roughness: 0.36 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xb82428, metalness: 0.45, roughness: 0.34 });
  const warmGlow = new THREE.MeshBasicMaterial({ color: 0xffe4ad });
  const amberGlow = new THREE.MeshBasicMaterial({ color: 0xffa84d });
  const redGlow = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
  const greenGlow = new THREE.MeshBasicMaterial({ color: 0x35e67d });

  // ------------------------------------------------------------------
  // 1. ROCKY COASTAL HEADLAND (West flank, center X = -235, Z = 5455)
  // ------------------------------------------------------------------
  const HL_X = -235, HL_Z = 5455;
  const LH_X = -162, LH_Z = 5415, LH_BASE_Y = 32;

  const seg = 56;
  const hGeo = new THREE.PlaneGeometry(340, 320, seg, seg);
  hGeo.rotateX(-Math.PI / 2);
  const pos = hGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = HL_X + lx;
    const wz = HL_Z + lz;

    // Two merged cliff lobes: main headland & lighthouse promontory
    const d1 = Math.hypot((wx - (-255)) / 138, (wz - 5480) / 132);
    const d2 = Math.hypot((wx - LH_X) / 68, (wz - LH_Z) / 66);
    const lobe1 = Math.max(0, 1.0 - d1 * d1);
    const lobe2 = Math.max(0, 1.0 - d2 * d2);
    const shape = Math.max(lobe1, lobe2 * 1.15);

    let y = -18;
    if (shape > 0.01) {
      const cliffRise = Math.pow(Math.min(1, shape * 1.18), 0.56) * 44;
      y = -14 + cliffRise + headlandNoise(wx, wz) * (0.45 + shape * 0.55);
      // Flatten crisp plateau right under the lighthouse foundation
      const distLH = Math.hypot(wx - LH_X, wz - LH_Z);
      if (distLH < 26) {
        const blend = THREE.MathUtils.smoothstep(26, 12, distLH);
        y = THREE.MathUtils.lerp(y, LH_BASE_Y, blend);
      }
      // Also level small keeper's yard behind the lighthouse
      const distKeep = Math.hypot(wx - (LH_X - 38), wz - (LH_Z + 18));
      if (distKeep < 18) {
        const blend = THREE.MathUtils.smoothstep(18, 9, distKeep);
        y = THREE.MathUtils.lerp(y, 30, blend);
      }
    }
    pos.setY(i, y);

    // Rock strata & coastal vegetation vertex colors (lifted mid-tones so cliffs read sculpted in sunset!)
    if (y < 2.8) tmpCol.setHex(0x4a433d);       // wet tidal basalt
    else if (y < 14) tmpCol.setHex(0x7c6a5a);   // warm stratified coastal cliff
    else if (y < 24) tmpCol.setHex(0x9a846c);   // sunlit sandstone/granite face
    else tmpCol.setHex(0x6e7844);               // warm golden-olive headland grass
    cols[i * 3] = tmpCol.r;
    cols[i * 3 + 1] = tmpCol.g;
    cols[i * 3 + 2] = tmpCol.b;
  }
  hGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  hGeo.computeVertexNormals();
  const headlandMesh = new THREE.Mesh(hGeo, cliffMat);
  headlandMesh.position.set(HL_X, 0, HL_Z);
  root.add(headlandMesh);

  // Broad shoreline surf collar wrapping the entire headland base
  const foamMat = makeFoamRingMaterial();
  const hlFoam = new THREE.Mesh(new THREE.PlaneGeometry(340, 310), foamMat);
  hlFoam.rotation.x = -Math.PI / 2;
  hlFoam.position.set(HL_X + 6, 0.34, HL_Z - 6);
  root.add(hlFoam);

  // Coastal bollard path lights winding along the headland ridge toward the lighthouse
  for (let i = 0; i < 6; i++) {
    const f = i / 5;
    const px = LH_X - 36 + f * 32;
    const pz = LH_Z + 18 - f * 15;
    const pl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 6), warmGlow);
    pl.position.set(px, 32.5, pz);
    root.add(pl);
  }

  // Offshore jagged Sea Stacks with animated white surf collar rings
  const stackSpecs = [
    { x: -108, z: 5340, r: 10, h: 20 },
    { x: -132, z: 5318, r: 13, h: 26 },
    { x: -148, z: 5525, r: 9,  h: 15 },
    { x: -348, z: 5345, r: 18, h: 31 },
    { x: 145,  z: 5365, r: 8,  h: 12 },
    { x: 380,  z: 5470, r: 14, h: 22 }
  ];
  for (const st of stackSpecs) {
    const sGeo = new THREE.ConeGeometry(st.r, st.h, 8, 3);
    const sp = sGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const vx = sp.getX(i), vy = sp.getY(i), vz = sp.getZ(i);
      const jitter = 0.78 + 0.36 * Math.sin(vx * 0.4 + vz * 0.3 + vy * 0.2);
      sp.setXYZ(i, vx * jitter, vy, vz * jitter);
    }
    const sc = new Float32Array(sp.count * 3);
    for (let i = 0; i < sp.count; i++) {
      const vy = sp.getY(i) + st.h * 0.5;
      tmpCol.setHex(vy < 6 ? 0x33302d : (vy > st.h * 0.8 ? 0x626640 : 0x695d52));
      sc[i * 3] = tmpCol.r; sc[i * 3 + 1] = tmpCol.g; sc[i * 3 + 2] = tmpCol.b;
    }
    sGeo.setAttribute('color', new THREE.BufferAttribute(sc, 3));
    sGeo.computeVertexNormals();
    const m = new THREE.Mesh(sGeo, cliffMat);
    m.position.set(st.x, st.h * 0.35 - 5, st.z);
    m.rotation.y = rng() * Math.PI * 2;
    root.add(m);

    const ring = new THREE.Mesh(new THREE.PlaneGeometry(st.r * 3.8, st.r * 3.8), foamMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(st.x, 0.35, st.z);
    root.add(ring);
  }

  // Sculpted cypress/coastal pine trees along headland plateau slopes
  const treeTrunkGeo = new THREE.CylinderGeometry(0.4, 0.7, 5, 5);
  const treeCrownGeo = new THREE.ConeGeometry(2.6, 11.5, 7);
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x30482b, roughness: 0.88 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.92 });
  for (let i = 0; i < 32; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = 28 + rng() * 68;
    const tx = HL_X - 20 + Math.cos(ang) * rad;
    const tz = HL_Z + 12 + Math.sin(ang) * rad * 0.85;
    if (Math.hypot(tx - LH_X, tz - LH_Z) < 24) continue;
    const d1 = Math.hypot((tx - (-255)) / 138, (tz - 5480) / 132);
    if (d1 > 0.72) continue;
    const ty = -14 + Math.pow(Math.min(1, (1 - d1 * d1) * 1.18), 0.56) * 44 + headlandNoise(tx, tz) * 0.8;
    if (ty < 21) continue;
    const s = 0.7 + rng() * 0.65;
    const tr = new THREE.Mesh(treeTrunkGeo, barkMat);
    tr.position.set(tx, ty + 2.0 * s, tz);
    tr.scale.setScalar(s);
    const cr = new THREE.Mesh(treeCrownGeo, pineMat);
    cr.position.set(tx, ty + 7.5 * s, tz);
    cr.scale.set(s, s * (0.9 + rng() * 0.4), s);
    root.add(tr, cr);
  }

  // ------------------------------------------------------------------
  // 2. GLOWING WHITE-AND-CRIMSON LIGHTHOUSE + KEEPER'S HOUSE
  // ------------------------------------------------------------------
  const lhGroup = new THREE.Group();
  lhGroup.name = 'headland_lighthouse';
  lhGroup.position.set(LH_X, LH_BASE_Y, LH_Z);
  root.add(lhGroup);

  // Octagonal granite foundation plinth extending down into rock
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 13.5, 14, 8), concreteMat);
  plinth.position.y = -3.0;
  lhGroup.add(plinth);

  // Tapered graceful masonry tower (LatheGeometry) with crisp white/crimson stripes
  const towerPts = [
    new THREE.Vector2(0.0, 4.0),
    new THREE.Vector2(7.6, 4.0),
    new THREE.Vector2(6.5, 12.0),
    new THREE.Vector2(5.4, 28.0),
    new THREE.Vector2(4.4, 44.0),
    new THREE.Vector2(4.1, 50.0),
    new THREE.Vector2(5.3, 52.0), // flared stone gallery corbel
    new THREE.Vector2(5.3, 53.5),
    new THREE.Vector2(0.0, 53.5)
  ];
  const towerGeo = new THREE.LatheGeometry(towerPts, 28);
  const towerMat = new THREE.MeshStandardMaterial({
    map: lhTex.map,
    emissive: new THREE.Color(0xfff0d4),
    emissiveMap: lhTex.emissiveMap,
    emissiveIntensity: 1.8,
    roughness: 0.44,
    metalness: 0.08
  });
  lhGroup.add(new THREE.Mesh(towerGeo, towerMat));
  // Subtle warm architectural uplight rim on the white-and-crimson masonry tower
  const lhGlowWrap = new THREE.Mesh(
    new THREE.LatheGeometry(towerPts.map(p => new THREE.Vector2(p.x * 1.015, p.y)), 28),
    new THREE.MeshBasicMaterial({ map: lhTex.map, transparent: true, opacity: 0.24 })
  );
  lhGroup.add(lhGlowWrap);

  // Gallery deck iron railing ring & balusters
  const railRing = new THREE.Mesh(new THREE.TorusGeometry(5.15, 0.22, 8, 28), darkIron);
  railRing.rotation.x = Math.PI / 2;
  railRing.position.y = 55.6;
  lhGroup.add(railRing);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 5), darkIron);
    post.position.set(Math.cos(a) * 5.15, 54.6, Math.sin(a) * 5.15);
    lhGroup.add(post);
  }

  // Glazed lantern room with glowing Fresnel lens core
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(3.45, 3.45, 6.2, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xfff0d0,
      emissive: new THREE.Color(0xffd27a),
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.52,
      roughness: 0.08,
      metalness: 0.3,
      side: THREE.DoubleSide
    })
  );
  lanternGlass.position.y = 56.6;
  lhGroup.add(lanternGlass);

  // Brass vertical lantern mullions
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.5, 0.24), darkIron);
    bar.position.set(Math.cos(a) * 3.52, 56.6, Math.sin(a) * 3.52);
    lhGroup.add(bar);
  }

  // Bright Fresnel lens core
  const fresnel = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfff8e2 }));
  fresnel.position.y = 56.6;
  lhGroup.add(fresnel);

  // Lantern additive glow halo
  const lanternSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffe49e,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  lanternSprite.position.y = 56.6;
  lanternSprite.scale.set(36, 36, 1);
  lhGroup.add(lanternSprite);

  // Iconic Crimson Copper Dome + Vent Ball + Lightning Finial
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.75, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), crimsonMat);
  dome.position.y = 59.5;
  lhGroup.add(dome);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), crimsonMat);
  ball.position.y = 63.6;
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 4.2, 6), darkIron);
  finial.position.y = 66.0;
  lhGroup.add(ball, finial);

  // Dual Rotating Volumetric Golden Light Beams!
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 56.6;
  lhGroup.add(beamPivot);
  const beamMat = makeVolumetricBeamMaterial();
  const beamLen = 290;
  const beamGeo = new THREE.ConeGeometry(28, beamLen, 24, 1, true);
  // Tip at origin (+Y), opens toward -Y. Rotate so tip is at 0 and beam flares outward along +Z / -Z.
  beamGeo.translate(0, -beamLen * 0.5, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamFwd = new THREE.Mesh(beamGeo, beamMat);
  const beamBack = new THREE.Mesh(beamGeo, beamMat);
  beamBack.rotation.y = Math.PI;
  beamPivot.add(beamFwd, beamBack);

  // Cozy Keeper's House tucked behind the lighthouse
  const cottage = new THREE.Group();
  cottage.position.set(-34, 0, 16);
  cottage.rotation.y = 0.45;
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(16, 8.5, 10.5), whiteSteel);
  cBody.position.y = 2.0;
  const cRoof = new THREE.Mesh(new THREE.ConeGeometry(11.5, 6.2, 4), crimsonMat);
  cRoof.position.y = 9.2;
  cRoof.rotation.y = Math.PI * 0.25;
  cRoof.scale.set(1.2, 1.0, 0.85);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.0, 1.8), concreteMat);
  chimney.position.set(4.5, 10.5, 1.5);
  cottage.add(cBody, cRoof, chimney);
  // Warm cottage windows
  for (const wx of [-4.2, 0.2, 4.4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 0.35), warmGlow);
    win.position.set(wx, 2.8, 5.25);
    cottage.add(win);
  }
  lhGroup.add(cottage);

  // ------------------------------------------------------------------
  // 3. HARBOR BREAKWATERS & RED/GREEN CHANNEL ENTRANCE BEACON TOWERS
  // ------------------------------------------------------------------
  const beaconSprites = [];

  function addBreakwater(curvePts, beaconColorHex, isPort) {
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const len = curve.getLength();

    // Sloped rocky armor mound
    const baseGeo = new THREE.TubeGeometry(curve, 36, 7.6, 8, false);
    baseGeo.scale(1, 0.65, 1);
    const mound = new THREE.Mesh(baseGeo, new THREE.MeshStandardMaterial({
      map: cliffTex.map,
      roughness: 0.94,
      color: 0x5c5752
    }));
    mound.position.y = 0.2;
    root.add(mound);

    // Concrete cap promenade deck
    const capGeo = new THREE.TubeGeometry(curve, 36, 3.6, 6, false);
    capGeo.scale(1, 0.42, 1);
    const cap = new THREE.Mesh(capGeo, concreteMat);
    cap.position.y = 4.6;
    root.add(cap);

    // Periodic armored boulders & bollard lamps along breakwater
    const steps = Math.max(8, Math.floor(len / 20));
    const lampGeo = new THREE.SphereGeometry(0.65, 8, 8);
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const p = curve.getPointAt(f);
      const bollard = new THREE.Mesh(lampGeo, amberGlow);
      bollard.position.set(p.x, 6.7, p.z);
      root.add(bollard);
    }

    // Channel Entrance Beacon Tower at breakwater tip
    const tip = curvePts[curvePts.length - 1];
    const bGroup = new THREE.Group();
    bGroup.position.set(tip.x, 0, tip.z);
    const bBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.8, 7.5, 10), concreteMat);
    bBase.position.y = 3.0;
    const bShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.9, 13.5, 12), isPort ? crimsonMat : whiteSteel);
    bShaft.position.y = 13.2;
    const bStripe = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 3.0, 12), isPort ? whiteSteel : new THREE.MeshStandardMaterial({ color: 0x1d8a50, roughness: 0.4 }));
    bStripe.position.y = 13.2;
    const bLamp = new THREE.Mesh(new THREE.SphereGeometry(1.45, 10, 10), isPort ? redGlow : greenGlow);
    bLamp.position.y = 21.0;
    bGroup.add(bBase, bShaft, bStripe, bLamp);

    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: beaconColorHex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    sp.position.y = 21.0;
    sp.scale.set(22, 22, 1);
    bGroup.add(sp);
    beaconSprites.push({ sprite: sp, phase: isPort ? 0.0 : 2.1, base: 22 });

    // Foam collar around breakwater tip
    const tipFoam = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), foamMat);
    tipFoam.rotation.x = -Math.PI / 2;
    tipFoam.position.set(tip.x, 0.35, tip.z);
    root.add(tipFoam);

    root.add(bGroup);
  }

  // West Breakwater (curves east from headland to (-84, 0, 5440))
  addBreakwater([
    new THREE.Vector3(-195, 0, 5422),
    new THREE.Vector3(-155, 0, 5412),
    new THREE.Vector3(-118, 0, 5420),
    new THREE.Vector3(-84,  0, 5440)
  ], 0xff3b2f, true);

  // East Breakwater (curves west from eastern coast toward (98, 0, 5435))
  addBreakwater([
    new THREE.Vector3(510, 0, 5605),
    new THREE.Vector3(385, 0, 5532),
    new THREE.Vector3(240, 0, 5475),
    new THREE.Vector3(98,  0, 5435)
  ], 0x35e67d, false);

  // ------------------------------------------------------------------
  // 4. FLOATING CHANNEL BUOYS (lining the shipping lane into the bay)
  // ------------------------------------------------------------------
  const buoys = [];
  const buoyCoords = [
    [-76, 4960, true], [96, 4970, false],
    [-72, 5110, true], [88, 5120, false],
    [-74, 5265, true], [84, 5275, false],
    [-72, 5580, true], [78, 5590, false],
    [-64, 5710, true], [68, 5715, false]
  ];
  const buoyFloatGeo = new THREE.CylinderGeometry(1.5, 2.1, 2.2, 10);
  const strutGeo = new THREE.CylinderGeometry(0.11, 0.16, 4.9, 5);
  const buoyRingGeo = new THREE.TorusGeometry(0.85, 0.12, 6, 12);
  for (let i = 0; i < buoyCoords.length; i++) {
    const [bx, bz, isPort] = buoyCoords[i];
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    const fl = new THREE.Mesh(buoyFloatGeo, isPort ? crimsonMat : new THREE.MeshStandardMaterial({ color: 0x1d8a50, roughness: 0.4 }));
    fl.position.y = 0.55;
    bg.add(fl);
    // Open steel lattice tripod tower instead of solid dark cone!
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const st = new THREE.Mesh(strutGeo, isPort ? crimsonMat : whiteSteel);
      st.position.set(Math.cos(a) * 0.85, 3.6, Math.sin(a) * 0.85);
      st.rotation.z = Math.cos(a) * 0.26;
      st.rotation.x = -Math.sin(a) * 0.26;
      bg.add(st);
    }
    const ring = new THREE.Mesh(buoyRingGeo, darkIron);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 5.6;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.58, 8, 8), isPort ? redGlow : greenGlow);
    led.position.y = 6.2;
    bg.add(ring, led);
    root.add(bg);
    buoys.push({ group: bg, phase: i * 1.13 });
  }

  // ------------------------------------------------------------------
  // 5. EAST WATERFRONT MARINA PIER & GIANT OBSERVATION FERRIS WHEEL
  // ------------------------------------------------------------------
  const FW_X = 218, FW_Z = 5690, FW_DECK_Y = 8.0, FW_HUB_Y = 74.0, FW_R = 54.0;
  const pierGroup = new THREE.Group();
  pierGroup.name = 'east_marina_ferris_pier';
  pierGroup.position.set(FW_X, 0, FW_Z);
  pierGroup.rotation.y = -0.34; // angled gracefully toward the bay & oncoming train!
  root.add(pierGroup);

  // Curved marina pier platform extending down deep below water with seawall pilings, plaza, trees & pavilion
  const pDeck = new THREE.Mesh(new THREE.BoxGeometry(62, 20, 178), concreteMat);
  pDeck.position.set(0, -2.0, 66);
  pierGroup.add(pDeck);
  const pGlow = new THREE.Mesh(new THREE.BoxGeometry(63, 0.72, 179), amberGlow);
  pGlow.position.set(0, 7.6, 66);
  pierGroup.add(pGlow);
  const pLowerGlow = new THREE.Mesh(new THREE.BoxGeometry(63.4, 0.55, 179.4), warmGlow);
  pLowerGlow.position.set(0, 1.8, 66);
  pierGroup.add(pLowerGlow);
  // Waterfront fender pilings & warm bollard lamps framing pier perimeter
  for (let pz = -18; pz <= 142; pz += 20) {
    for (const sx of [-1, 1]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 12, 6), darkIron);
      piling.position.set(sx * 31.6, 2.0, pz);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.72, 6, 6), warmGlow);
      lamp.position.set(sx * 29.0, 11.2, pz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.6, 5), darkIron);
      pole.position.set(sx * 29.0, 9.4, pz);
      pierGroup.add(piling, pole, lamp);
    }
  }
  // Curved marina ticket pavilion & café waterfront arcade behind wheel legs
  const pavBody = new THREE.Mesh(new THREE.BoxGeometry(38, 7.2, 22), whiteSteel);
  pavBody.position.set(0, 11.6, 46);
  const pavWin = new THREE.Mesh(new THREE.BoxGeometry(38.6, 3.8, 18), amberGlow);
  pavWin.position.set(0, 11.0, 46);
  const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 28), concreteMat);
  pavRoof.position.set(0, 15.6, 46);
  pierGroup.add(pavBody, pavWin, pavRoof);
  // Pier coastal palm/canopy trees flanking promenade approach
  const pierCanopyMat = new THREE.MeshStandardMaterial({ color: 0x354e2e, roughness: 0.86 });
  for (const pz of [-8, 86, 118]) {
    for (const sx of [-1, 1]) {
      const tT = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.65, 8, 5), barkMat);
      tT.position.set(sx * 21.5, 12, pz);
      const tC = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 1), pierCanopyMat);
      tC.scale.set(1.1, 0.72, 1.1);
      tC.position.set(sx * 21.5, 16.5, pz);
      pierGroup.add(tT, tC);
    }
  }
  // Marina finger piers for yachts
  for (const fx of [-42, 42]) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(22, 4.0, 6.2), concreteMat);
    finger.position.set(fx, 1.2, 18);
    pierGroup.add(finger);
  }

  // Iconic A-frame white steel legs supporting the giant wheel hub
  for (const sz of [-7.5, 7.5]) {
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.9, 73, 10), whiteSteel);
      leg.position.set(sx * 16.5, 40.5, sz);
      leg.rotation.z = sx * 0.24;
      pierGroup.add(leg);
    }
  }
  const hubAxle = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 18, 16), whiteSteel);
  hubAxle.rotation.x = Math.PI / 2;
  hubAxle.position.y = FW_HUB_Y;
  pierGroup.add(hubAxle);

  // Rotating wheel rim, glowing amber neon ring, tension spokes, and 28 upright glowing gondolas
  const wheelPivot = new THREE.Group();
  wheelPivot.position.y = FW_HUB_Y;
  pierGroup.add(wheelPivot);

  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(FW_R, 1.25, 10, 56), whiteSteel);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(FW_R * 0.88, 0.72, 8, 48), amberGlow);
  const frontRimGlow = new THREE.Mesh(new THREE.TorusGeometry(FW_R + 0.6, 0.65, 8, 56), warmGlow);
  frontRimGlow.position.z = 2.6;
  const backRimGlow = frontRimGlow.clone();
  backRimGlow.position.z = -2.6;
  wheelPivot.add(outerRim, innerRim, frontRimGlow, backRimGlow);

  const gondolaCount = 24;
  const gondolas = [];
  const spokeGeo = new THREE.CylinderGeometry(0.24, 0.24, FW_R * 2, 5);
  const gonPodGeo = new THREE.CapsuleGeometry(2.1, 2.2, 6, 10);
  const gonLightGeo = new THREE.SphereGeometry(1.1, 6, 6);
  for (let i = 0; i < gondolaCount; i++) {
    const ang = (i / gondolaCount) * Math.PI * 2;
    if (i < gondolaCount / 2) {
      const sp = new THREE.Mesh(spokeGeo, whiteSteel);
      sp.rotation.z = ang;
      wheelPivot.add(sp);
    }
    const gPivot = new THREE.Group();
    gPivot.position.set(Math.cos(ang) * FW_R, Math.sin(ang) * FW_R, 0);
    const pod = new THREE.Mesh(gonPodGeo, whiteSteel);
    pod.position.y = -2.2;
    const win = new THREE.Mesh(gonLightGeo, i % 3 === 0 ? amberGlow : warmGlow);
    win.position.y = -1.9;
    win.scale.set(1.3, 0.9, 1.3);
    gPivot.add(pod, win);
    wheelPivot.add(gPivot);
    gondolas.push(gPivot);
  }

  // Named anchor markers
  const lighthouseAnchor = new THREE.Object3D();
  lighthouseAnchor.name = 'lighthouse';
  lighthouseAnchor.position.set(LH_X, LH_BASE_Y + 56.6, LH_Z);
  root.add(lighthouseAnchor);

  const ferrisWheelAnchor = new THREE.Object3D();
  ferrisWheelAnchor.name = 'ferrisWheel';
  ferrisWheelAnchor.position.set(FW_X, FW_HUB_Y, FW_Z);
  root.add(ferrisWheelAnchor);

  function update(t) {
    foamMat.uniforms.uTime.value = t;
    // Rotate dual lighthouse beams smoothly (0.58 rad/s)
    beamPivot.rotation.y = t * 0.58 + 0.6;
    const lhBreath = 0.85 + 0.15 * Math.sin(t * 2.4);
    lanternSprite.scale.set(34 * lhBreath, 34 * lhBreath, 1);

    // Rotate harbor Ferris wheel serenely while keeping passenger gondolas upright
    const wheelAng = t * 0.095;
    wheelPivot.rotation.z = wheelAng;
    for (let i = 0; i < gondolas.length; i++) {
      gondolas[i].rotation.z = -wheelAng;
    }

    // Gentle buoy bobbing on waves
    for (let i = 0; i < buoys.length; i++) {
      const b = buoys[i];
      b.group.position.y = Math.sin(t * 1.45 + b.phase) * 0.35;
      b.group.rotation.z = Math.sin(t * 1.1 + b.phase) * 0.08;
      b.group.rotation.x = Math.cos(t * 0.95 + b.phase) * 0.06;
    }

    // Channel entrance beacon gentle breathing
    for (const bs of beaconSprites) {
      const p = 0.5 + 0.5 * Math.sin(t * 2.2 + bs.phase);
      const s = bs.base * (0.78 + 0.42 * p);
      bs.sprite.scale.set(s, s, 1);
      bs.sprite.material.opacity = 0.38 + 0.52 * p;
    }
  }

  update(0);
  return { root, update, lighthouseAnchor, ferrisWheelAnchor };
}
