import * as THREE from 'three';

/**
 * Builds the Grand Curved Glass-and-Steel Coastal Arrival Terminal
 * framing the end of the viaduct around s = 0.99 .. 1.00 (Z ~ 5770 .. 6030, Y ~ 54).
 *
 * Clearances:
 * - Outer tunnel ribs are ~8.0 m radius around track centerline.
 * - Central maglev trough deck is at local y = -11.2 m (world Y = 42.8 m, >= 3 m clear under ribs).
 * - Flanking passenger boarding platforms start at |local x| = 13.5 m (>= 5.5 m clear outside ribs).
 * - Overhead glass-and-steel vaulted ribs soar to local y = +46 .. +78 m (world Y = 100 .. 132 m).
 */
export function buildTerminal({ track, glassTex, promTex, glowTex }) {
  const root = new THREE.Group();
  root.name = 'coastal_arrival_terminal';

  // Anchor squarely to track end frame (yaw-only so plaza/piers stay perfectly level with ocean)
  const endF = track.getFrame(0.9999);
  const yaw = Math.atan2(endF.tangent.x, endF.tangent.z);
  root.position.copy(endF.pos);
  root.rotation.y = yaw;

  const whiteSteel = new THREE.MeshStandardMaterial({
    color: 0xe6e8ec,
    metalness: 0.72,
    roughness: 0.24
  });
  const titanium = new THREE.MeshStandardMaterial({
    color: 0xadb8c4,
    metalness: 0.85,
    roughness: 0.22
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x252d38,
    metalness: 0.82,
    roughness: 0.35
  });
  const concrete = new THREE.MeshStandardMaterial({
    map: promTex.map,
    roughnessMap: promTex.roughnessMap,
    color: 0xb9aea2,
    roughness: 0.78,
    metalness: 0.08
  });
  const warmGlass = new THREE.MeshStandardMaterial({
    map: glassTex.map,
    alphaMap: glassTex.alphaMap,
    transparent: true,
    opacity: 0.72,
    metalness: 0.65,
    roughness: 0.12,
    emissive: new THREE.Color(0xffb86a),
    emissiveIntensity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const atriumGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd9a4,
    emissive: new THREE.Color(0xffa952),
    emissiveIntensity: 1.55,
    roughness: 0.25,
    metalness: 0.25,
    side: THREE.DoubleSide
  });
  const glowGold = new THREE.MeshBasicMaterial({ color: 0xffe4ad });
  const glowAmber = new THREE.MeshBasicMaterial({ color: 0xffaa4d });
  const glowWhite = new THREE.MeshBasicMaterial({ color: 0xfff6e5 });
  const deckDark = new THREE.MeshStandardMaterial({
    color: 0x3a404a,
    roughness: 0.55,
    metalness: 0.35
  });

  // 1. Massive Sculpted Waterfront Pier & Terminal Plinth (local y = -68 .. -38, i.e. world Y = -14 .. +16)
  const plinthShape = new THREE.Shape();
  plinthShape.moveTo(-125, -82);
  plinthShape.quadraticCurveTo(0, -135, 125, -82);
  plinthShape.lineTo(155, 45);
  plinthShape.lineTo(165, 225);
  plinthShape.lineTo(-165, 225);
  plinthShape.lineTo(-155, 45);
  plinthShape.closePath();

  const plinthBase = new THREE.Mesh(
    new THREE.ExtrudeGeometry(plinthShape, { depth: 30, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.6, bevelSegments: 2, curveSegments: 32 }),
    concrete
  );
  plinthBase.rotation.x = Math.PI / 2;
  plinthBase.position.y = -38;
  root.add(plinthBase);

  // Align glowing waterline rim & seawall bollards EXACTLY along the plinthShape quadratic curve!
  const exactBowPts = [];
  const p0 = new THREE.Vector2(-124, -82), p1 = new THREE.Vector2(0, -135), p2 = new THREE.Vector2(124, -82);
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const omt = 1 - u;
    const bx = omt * omt * p0.x + 2 * omt * u * p1.x + u * u * p2.x;
    const bz = omt * omt * p0.y + 2 * omt * u * p1.y + u * u * p2.y;
    exactBowPts.push(new THREE.Vector3(bx, -37.2, bz));
  }
  const bowEdge = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(exactBowPts), 48, 0.72, 6, false),
    glowAmber
  );
  root.add(bowEdge);

  // Mooring bollards & illuminated plaza globe lamps along the curved waterfront bow
  const bollardGeo = new THREE.CylinderGeometry(0.45, 0.65, 2.2, 8);
  const lampPostGeo = new THREE.CylinderGeometry(0.24, 0.36, 7.6, 6);
  const lampGlobeGeo = new THREE.SphereGeometry(0.95, 8, 8);
  for (let i = 2; i < exactBowPts.length - 2; i += 4) {
    const bp = exactBowPts[i];
    const bMesh = new THREE.Mesh(bollardGeo, darkSteel);
    bMesh.position.set(bp.x * 0.96, -36.1, bp.z * 0.985);
    root.add(bMesh);
    if (i % 8 === 2) {
      const lp = new THREE.Mesh(lampPostGeo, whiteSteel);
      lp.position.set(bp.x * 0.91, -33.4, bp.z * 0.94);
      const gl = new THREE.Mesh(lampGlobeGeo, glowGold);
      gl.position.set(bp.x * 0.91, -29.2, bp.z * 0.94);
      root.add(lp, gl);
    }
  }

  // Lower pier deck lip at water level (world Y = 3.0 -> local y = -51)
  const lowerLip = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(exactBowPts.map(p => new THREE.Vector3(p.x * 1.015, -51.0, p.z - 0.8))),
      48, 0.62, 6, false
    ),
    glowGold
  );
  root.add(lowerLip);

  // 2. Sculpted Support Pylons cradling the viaduct trough down to the waterfront plaza
  for (const pz of [-58, -12, 34, 80, 126]) {
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(5.5, 31, 4.2), whiteSteel);
      strut.position.set(sx * 24, -24.5, pz);
      strut.rotation.z = sx * -0.44;
      root.add(strut);
    }
  }

  // 3. Clear Central Rail Trough Slab & Flanking Passenger Boarding Platforms
  // Central trough top at local y = -11.2 (world Y = 42.8 -> well clear of tunnel ribs bottom at 46.0!)
  const trough = new THREE.Mesh(new THREE.BoxGeometry(27.5, 2.8, 260), deckDark);
  trough.position.set(0, -12.6, 52);
  root.add(trough);

  // Glowing guiding maglev deck rails along trough edges
  for (const sx of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 258), glowGold);
    strip.position.set(sx * 12.2, -11.0, 52);
    root.add(strip);
  }

  // Flanking wide cantilevered boarding platforms at |local x| = 13.5 .. 48, top at local y = -3.4
  for (const sx of [-1, 1]) {
    const plat = new THREE.Mesh(new THREE.BoxGeometry(34.5, 2.4, 240), concrete);
    plat.position.set(sx * 30.8, -4.6, 54);
    root.add(plat);

    // Warm edge cove strip facing the glass tunnel
    const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 240), glowGold);
    edgeGlow.position.set(sx * 13.6, -3.2, 54);
    root.add(edgeGlow);

    // Sleek glass safety balustrade along platform inner edge
    const glassRail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.8, 236), warmGlass);
    glassRail.position.set(sx * 13.9, -2.5, 54);
    root.add(glassRail);

    // Overhead floating departure lighting ribbon + slender vertical hanger rods anchored into vault ribs
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 224), glowWhite);
    lightBar.position.set(sx * 24.5, 10.5, 54);
    root.add(lightBar);
    for (let hz = -40; hz <= 140; hz += 36) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 32, 6), titanium);
      rod.position.set(sx * 24.5, 26.5, hz);
      root.add(rod);
    }

    // Sculpted curved glass-and-white-steel arrival waiting kiosks + planters along platforms
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x3b5832, roughness: 0.90 });
    for (let kz = -44; kz <= 136; kz += 36) {
      const kRoof = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.65, 19.5), whiteSteel);
      kRoof.position.set(sx * 35, 1.35, kz);
      const kGlass = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.8, 16.5), warmGlass);
      kGlass.position.set(sx * 35, -0.8, kz);
      const kCore = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.2, 11.2), glowAmber);
      kCore.position.set(sx * 35, -1.6, kz);
      const kBase = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.7, 17.8), titanium);
      kBase.position.set(sx * 35, -3.05, kz);
      // Planter hedge separating waiting kiosks
      const planter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 8.5), concrete);
      planter.position.set(sx * 24.5, -2.9, kz + 18);
      const foliage = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 7.8), planterMat);
      foliage.position.set(sx * 24.5, -2.0, kz + 18);
      root.add(kRoof, kGlass, kCore, kBase, planter, foliage);
    }

    // Exterior grand diagonal steel buttress wing connecting cleanly from platform outer rim (48, -4.6) to plinth (66, -38)
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.6, 39, 180), titanium);
    wing.position.set(sx * 54, -21.5, 54);
    wing.rotation.z = sx * 0.42;
    root.add(wing);
  }

  // 4. ICONIC WINGED PARABOLIC GLASS-AND-STEEL ARCH VAULT (18 sweeping sculptural ribs!)
  const ribCount = 19;
  const zStart = -88;
  const zEnd = 166;
  const archRows = [];
  const archSegs = 28;

  for (let i = 0; i < ribCount; i++) {
    const f = i / (ribCount - 1); // 0 = front proscenium mouth facing train, 1 = back atrium
    const z = zStart + f * (zEnd - zStart);

    // Dramatic sweeping flare at front mouth: opens wide & tall like soaring bird wings!
    const mouthFlare = Math.pow(1 - f, 2.2);
    const tailFlare = Math.pow(f, 2.4);
    const halfSpan = 58 + mouthFlare * 28 + tailFlare * 10;
    const crownH = 44 + mouthFlare * 34 + Math.sin(f * Math.PI) * 12 + tailFlare * 6;
    const zCant = -mouthFlare * 26 * (1 - 0.15); // front ribs sweep boldly forward over the oncoming track!

    const pts = [];
    for (let j = 0; j <= archSegs; j++) {
      const u = (j / archSegs) * 2 - 1; // -1 .. +1
      const ax = u * halfSpan;
      // Graceful catenary-like soaring arch dipping cleanly down to plaza at local y = -39
      const ay = -39 + (crownH + 39) * Math.pow(Math.max(0, 1 - u * u), 0.72);
      // Center of rib juts slightly forward at mouth for dynamic sculptural proscenium
      const az = z + zCant * Math.pow(Math.max(0, 1 - u * u), 0.9);
      pts.push(new THREE.Vector3(ax, ay, az));
    }
    archRows.push(pts);

    const curve = new THREE.CatmullRomCurve3(pts);
    const ribRadius = i === 0 ? 3.2 : (i === 1 || i === ribCount - 1 ? 2.15 : 1.35);
    const ribGeo = new THREE.TubeGeometry(curve, 64, ribRadius, 14, false);
    const ribMesh = new THREE.Mesh(ribGeo, i === 0 ? whiteSteel : (i % 2 === 0 ? titanium : whiteSteel));
    root.add(ribMesh);

    // Double-chord secondary arch accent on front proscenium
    if (i === 0) {
      const innerPts = pts.map(p => new THREE.Vector3(p.x * 0.94, p.y - 4.8, p.z + 3.2));
      const innerGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts), 64, 1.45, 12, false);
      root.add(new THREE.Mesh(innerGeo, titanium));
    }

    // Glowing champagne-gold accent strip tracing the front proscenium arch & every 4th rib
    if (i === 0 || i === 4 || i === 9 || i === 14 || i === ribCount - 1) {
      const glowPts = pts.map(p => new THREE.Vector3(p.x * 0.985, p.y - (i === 0 ? 2.8 : 1.5), p.z - (i === 0 ? 1.8 : 0.4)));
      const glowGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(glowPts), 64, i === 0 ? 0.85 : 0.46, 8, false);
      root.add(new THREE.Mesh(glowGeo, i === 0 ? glowGold : glowAmber));
    }

    // Sculpted white-steel pin-hinge clevis abutment anchored into plinth (no blocky black cubes!)
    for (const sx of [-1, 1]) {
      const abBase = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 5.2, 7.2, 10), concrete);
      abBase.position.set(sx * halfSpan, -35.8, z);
      const abCollar = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 4.4, 12), whiteSteel);
      abCollar.position.set(sx * halfSpan, -31.8, z);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 6.2, 10), titanium);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(sx * halfSpan, -32.2, z);
      root.add(abBase, abCollar, pin);
    }
  }

  // Loft translucent diagrid glass vault shell connecting all 19 ribs
  const vPos = [];
  const vUv = [];
  const vIdx = [];
  for (let i = 0; i < ribCount; i++) {
    for (let j = 0; j <= archSegs; j++) {
      const p = archRows[i][j];
      // Offset slightly outward so steel ribs frame cleanly on the inside & silhouette
      vPos.push(p.x, p.y + 0.6, p.z);
      vUv.push(j / archSegs, i / (ribCount - 1));
    }
  }
  const stride = archSegs + 1;
  for (let i = 0; i < ribCount - 1; i++) {
    for (let j = 0; j < archSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      vIdx.push(a, c, b, b, c, d);
    }
  }
  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
  shellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(vUv, 2));
  shellGeo.setIndex(vIdx);
  shellGeo.computeVertexNormals();
  root.add(new THREE.Mesh(shellGeo, warmGlass));

  // Longitudinal sleek crown spine beam & side purlins uniting the arch ribs
  for (const jSample of [4, 9, 14, 19, 24]) {
    const lPts = archRows.map(row => row[jSample]);
    const isSpine = jSample === 14;
    const purlin = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lPts), 30, isSpine ? 2.1 : 0.9, 8, false),
      isSpine ? whiteSteel : titanium
    );
    root.add(purlin);
  }

  // 5. Soaring Glowing Sunset Back Concourse Wall (frames end of viaduct like a warm cathedral window!)
  const backRow = archRows[ribCount - 1];
  const backShape = new THREE.Shape();
  backShape.moveTo(backRow[0].x, -38);
  for (let j = 0; j <= archSegs; j++) {
    backShape.lineTo(backRow[j].x, backRow[j].y);
  }
  backShape.lineTo(backRow[archSegs].x, -38);
  backShape.closePath();

  const backWall = new THREE.Mesh(new THREE.ShapeGeometry(backShape, 24), atriumGlowMat);
  backWall.position.z = zEnd + 1.5;
  root.add(backWall);

  // Architectural steel mullion grid across back atrium wall
  for (let mx = -48; mx <= 48; mx += 12) {
    const hCol = 82 * Math.pow(Math.max(0.05, 1 - (mx / 68) ** 2), 0.72);
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, hCol + 12, 1.8), darkSteel);
    col.position.set(mx, -38 + (hCol + 12) * 0.5, zEnd + 0.5);
    root.add(col);
  }
  for (let my = -24; my <= 46; my += 14) {
    const wSpan = 122 * Math.pow(Math.max(0.1, 1 - ((my + 38) / 92) ** 1.4), 0.5);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(wSpan, 1.1, 1.8), darkSteel);
    beam.position.set(0, my, zEnd + 0.5);
    root.add(beam);
  }

  // Dramatic glowing circular arrival signet crest inside upper front proscenium arch
  const frontApex = archRows[0][Math.floor(archSegs / 2)];
  const crestRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.75, 10, 32), glowGold);
  crestRing.position.set(0, frontApex.y - 11.5, frontApex.z - 0.5);
  root.add(crestRing);
  const crestInner = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.35, 8, 24), glowWhite);
  crestInner.position.set(0, frontApex.y - 11.5, frontApex.z - 0.5);
  root.add(crestInner);

  // Soft additive halo sprite at the arch apex beacon
  const apexSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd58f,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  apexSprite.position.set(0, frontApex.y + 3.2, frontApex.z);
  apexSprite.scale.set(42, 42, 1);
  root.add(apexSprite);

  // Illuminated flanking welcome pylons out on the curved forecourt bow
  for (const sx of [-1, 1]) {
    const pyl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.5, 22, 8), titanium);
    pyl.position.set(sx * 92, -27, -72);
    root.add(pyl);
    const topLight = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 10), glowGold);
    topLight.position.set(sx * 92, -15.5, -72);
    root.add(topLight);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffd48f,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    sp.position.set(sx * 92, -15.5, -72);
    sp.scale.set(22, 22, 1);
    root.add(sp);
  }

  // Named anchor marker for camera/film integration
  const terminalAnchor = new THREE.Object3D();
  terminalAnchor.name = 'terminal';
  terminalAnchor.position.set(0, 10, -56);
  root.add(terminalAnchor);

  function update(t) {
    // Gentle architectural breath on the apex beacon halo
    const pulse = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t * 1.4));
    apexSprite.scale.set(38 + pulse * 10, 38 + pulse * 10, 1);
    apexSprite.material.opacity = 0.45 + 0.35 * pulse;
  }

  return { root, update, terminalAnchor };
}
