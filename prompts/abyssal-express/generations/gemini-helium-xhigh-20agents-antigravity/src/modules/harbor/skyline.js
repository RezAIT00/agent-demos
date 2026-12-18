import * as THREE from 'three';

export const BAY_ORIGIN_X = -10;
export const BAY_ORIGIN_Z = 5200;
export const BAY_RX = 920;
export const BAY_RZ = 690;

/**
 * Maps crescent angle theta in [-1.42, 1.42] and inland offset (m >= 0)
 * to world (x, z). theta = 0 is dead ahead behind the Arrival Terminal (+Z).
 */
export function bayPoint(theta, inland = 0) {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  return {
    x: BAY_ORIGIN_X + (BAY_RX + inland * 1.15) * s,
    z: BAY_ORIGIN_Z + (BAY_RZ + inland * 0.96) * c
  };
}

/**
 * Ground elevation along the crescent city hillside (m).
 * Flat coastal waterfront promenade near inland = 0..75, gently rising terrace inland.
 */
export function cityGroundY(inland) {
  if (inland <= 0) return -6;
  if (inland < 65) return 7.5;
  if (inland < 180) return 7.5 + (inland - 65) * 0.055;
  return 13.8 + Math.min(82, (inland - 180) * 0.092);
}

/**
 * Build a chamfered octagonal / hexagonal / prism cross-section THREE.Shape.
 */
function makeFacetedShape(rx, rz, chamfer = 0.25) {
  const cx = rx * chamfer;
  const cz = rz * chamfer;
  const sh = new THREE.Shape();
  sh.moveTo(-rx + cx, -rz);
  sh.lineTo(rx - cx, -rz);
  sh.lineTo(rx, -rz + cz);
  sh.lineTo(rx, rz - cz);
  sh.lineTo(rx - cx, rz);
  sh.lineTo(-rx + cx, rz);
  sh.lineTo(-rx, rz - cz);
  sh.lineTo(-rx, -rz + cz);
  sh.closePath();
  return sh;
}

/**
 * Build a sleek curved "sail / lens" cross-section THREE.Shape.
 */
function makeLensShape(w, d) {
  const sh = new THREE.Shape();
  sh.moveTo(-w, 0);
  sh.quadraticCurveTo(0, d * 1.35, w, 0);
  sh.quadraticCurveTo(0, -d * 0.95, -w, 0);
  sh.closePath();
  return sh;
}

/**
 * Normalize extruded shape UVs to architectural world-meter tiling so facade windows
 * keep crisp uniform floor heights regardless of tower width or height.
 */
function scalePlanarWallUVs(geo, tileW = 48, tileH = 92) {
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !nrm || !uv) return geo;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)), nz = Math.abs(nrm.getZ(i));
    if (ny > 0.72) {
      uv.setXY(i, x / tileW, z / tileW);
    } else if (nx >= nz) {
      uv.setXY(i, z / tileW, y / tileH);
    } else {
      uv.setXY(i, x / tileW, y / tileH);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function makeExtrudedTier(shape, height, tileW = 44, tileH = 88) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 10,
    steps: 1
  });
  geo.rotateX(-Math.PI / 2); // now grows upward along +Y from 0..height
  scalePlanarWallUVs(geo, tileW, tileH);
  geo.computeVertexNormals();
  return geo;
}

function makeCylinderTier(rTop, rBot, height, segs = 12, tileW = 48, tileH = 88) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, segs, 1, false);
  geo.translate(0, height * 0.5, 0);
  const circum = Math.PI * (rTop + rBot);
  const uv = geo.attributes.uv;
  const nrm = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(nrm.getY(i)) < 0.75) {
      uv.setXY(i, uv.getX(i) * (circum / tileW), uv.getY(i) * (height / tileH));
    }
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Shared architectural material library for the coastal metropolis.
 */
function createCityMaterials(facadeSets) {
  const glassMats = facadeSets.map((set, i) => new THREE.MeshStandardMaterial({
    map: set.map,
    emissive: new THREE.Color(i === 1 ? 0xffb36c : 0xffd7a6),
    emissiveMap: set.emissiveMap,
    emissiveIntensity: i === 1 ? 1.55 : 1.25,
    roughnessMap: set.roughnessMap,
    roughness: 0.32,
    metalness: 0.78
  }));

  const titanium = new THREE.MeshStandardMaterial({
    color: 0xc8ced6,
    metalness: 0.85,
    roughness: 0.28
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x262d38,
    metalness: 0.78,
    roughness: 0.38
  });
  const warmBronze = new THREE.MeshStandardMaterial({
    color: 0x8f7158,
    metalness: 0.82,
    roughness: 0.30
  });
  const concrete = new THREE.MeshStandardMaterial({
    color: 0x9b938a,
    roughness: 0.85,
    metalness: 0.08
  });
  const glowGold = new THREE.MeshBasicMaterial({ color: 0xffe0a8 });
  const glowAmber = new THREE.MeshBasicMaterial({ color: 0xffa852 });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x9ee8ff });
  const beaconRed = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
  const beaconWhite = new THREE.MeshBasicMaterial({ color: 0xfff4e4 });

  return { glassMats, titanium, darkSteel, warmBronze, concrete, glowGold, glowAmber, glowCyan, beaconRed, beaconWhite };
}

/**
 * Builds one sculpted skyscraper according to archetype (0..5) and records beacon positions.
 */
function buildSkyscraper({ archetype, w, d, h, matIdx, yaw, mats, rng, beaconPositions, whiteBeaconPositions }) {
  const g = new THREE.Group();
  g.rotation.y = yaw;
  const gm = mats.glassMats[matIdx % mats.glassMats.length];
  const trimMat = matIdx === 1 ? mats.warmBronze : (matIdx === 2 ? mats.titanium : mats.darkSteel);
  const accentMat = matIdx === 3 ? mats.glowCyan : (matIdx === 1 ? mats.glowAmber : mats.glowGold);

  // Solid base foundation skirt extending downward into sloped ground
  const skirt = new THREE.Mesh(
    makeExtrudedTier(makeFacetedShape(w * 0.62, d * 0.62, 0.18), 26, 40, 40),
    mats.concrete
  );
  skirt.position.y = -24;
  g.add(skirt);

  let topY = h;
  let hasTwinSpire = false;

  if (archetype === 0) {
    // Tapered Faceted Supertall (stepped setback tiers + chamfered crown fins + spire needle)
    const tiers = 4;
    let curY = 0;
    const weights = [0.34, 0.27, 0.22, 0.17];
    const scales = [1.0, 0.80, 0.60, 0.41];
    for (let i = 0; i < tiers; i++) {
      const th = h * weights[i];
      const sw = w * 0.5 * scales[i];
      const sd = d * 0.5 * scales[i];
      const body = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(sw, sd, 0.26), th, 44, 84), gm);
      body.position.y = curY;
      body.rotation.y = i % 2 === 1 ? Math.PI * 0.12 : 0;
      g.add(body);

      // Titanium ledge band & warm terrace glow strip
      const band = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(sw * 1.05, sd * 1.05, 0.26), 2.4, 40, 20), trimMat);
      band.position.y = curY + th - 1.2;
      band.rotation.y = body.rotation.y;
      g.add(band);

      if (i >= 1) {
        const ring = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(sw * 1.065, sd * 1.065, 0.26), 1.0, 40, 10), accentMat);
        ring.position.y = curY + th - 0.2;
        ring.rotation.y = body.rotation.y;
        g.add(ring);
      }
      curY += th;
    }
    // Crown chamfered diagonal fins
    const finH = h * 0.11;
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.08, finH, d * 0.26), mats.titanium);
      fin.position.set(sx * w * 0.14, curY + finH * 0.45, 0);
      fin.rotation.z = sx * 0.18;
      g.add(fin);
    }
    // Needle spire
    const spireH = h * (0.18 + rng() * 0.12);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 2.6, spireH, 10), mats.titanium);
    spire.position.y = curY + spireH * 0.5;
    g.add(spire);
    // Glowing spire collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.45, 8, 20), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = curY + spireH * 0.35;
    g.add(collar);
    topY = curY + spireH;

  } else if (archetype === 1) {
    // Twisted Sculptural Glass Tower (smoothly twisting stacked faceted plates + crown halo)
    const segs = 12;
    const sh = h / segs;
    const twistTotal = (rng() < 0.5 ? 1 : -1) * (0.75 + rng() * 0.45);
    for (let i = 0; i < segs; i++) {
      const f = i / (segs - 1);
      const scale = 1.0 - f * 0.46;
      const tier = new THREE.Mesh(
        makeExtrudedTier(makeFacetedShape(w * 0.5 * scale, d * 0.42 * scale, 0.30), sh + 0.3, 40, 80),
        gm
      );
      tier.position.y = i * sh;
      tier.rotation.y = f * twistTotal;
      g.add(tier);

      if (i % 2 === 1 || i === segs - 1) {
        const rib = new THREE.Mesh(
          makeExtrudedTier(makeFacetedShape(w * 0.52 * scale, d * 0.44 * scale, 0.30), 1.6, 40, 20),
          trimMat
        );
        rib.position.y = (i + 1) * sh - 0.8;
        rib.rotation.y = tier.rotation.y;
        g.add(rib);
      }
    }
    // Glowing tilted crown ring
    const crownR = w * 0.28;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(crownR, 1.15, 10, 28), accentMat);
    halo.rotation.x = Math.PI * 0.42;
    halo.position.y = h + 2.5;
    g.add(halo);
    const mastH = h * 0.16;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.8, mastH, 8), mats.titanium);
    mast.position.y = h + mastH * 0.5;
    g.add(mast);
    topY = h + mastH;

  } else if (archetype === 2) {
    // Sail / Curved Crescent Blade Tower
    const mainH = h * 0.90;
    const lower = new THREE.Mesh(makeExtrudedTier(makeLensShape(w * 0.56, d * 0.42), mainH * 0.62, 46, 86), gm);
    g.add(lower);
    const upper = new THREE.Mesh(makeExtrudedTier(makeLensShape(w * 0.45, d * 0.33), mainH * 0.38, 44, 84), gm);
    upper.position.y = mainH * 0.62;
    g.add(upper);

    // Sweeping vertical exoskeleton spine blades flanking the lens
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 3.2, h * 1.06, 10), mats.titanium);
    spine.position.set(0, h * 0.53, d * 0.36);
    g.add(spine);
    // Sculpted vertical tapering sail spire fins (no flat paddle cap!)
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 2.1, h * 0.18, 8), mats.titanium);
      fin.position.set(sx * w * 0.12, mainH + h * 0.08, -d * 0.05);
      fin.rotation.z = sx * -0.05;
      g.add(fin);
    }
    const crownTrim = new THREE.Mesh(makeExtrudedTier(makeLensShape(w * 0.46, d * 0.34), 1.4, 40, 12), accentMat);
    crownTrim.position.y = mainH - 1.4;
    g.add(crownTrim);
    topY = mainH + h * 0.17;

  } else if (archetype === 3) {
    // Terraced Waterfront Podium Tower (broad glowing lobby base + setbacks + terrace lights)
    const podH = Math.min(28, h * 0.20);
    const pod = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.68, d * 0.62, 0.18), podH, 42, 44), gm);
    g.add(pod);
    // Dark architectural parapet overhang + thin recessed glowing edge strip (no solid glowing tabletop!)
    const podParapet = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.695, d * 0.635, 0.18), 1.4, 42, 16), trimMat);
    podParapet.position.y = podH - 0.6;
    const podRim = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.69, d * 0.63, 0.18), 0.45, 42, 16), accentMat);
    podRim.position.y = podH - 1.1;
    g.add(podParapet, podRim);

    // Main shaft offset slightly
    const s1h = (h - podH) * 0.62;
    const s1 = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.48, d * 0.44, 0.22), s1h, 42, 82), gm);
    s1.position.set(-w * 0.06, podH, 0);
    g.add(s1);
    // Lush green rooftop terrace strip
    const terraceMat = new THREE.MeshStandardMaterial({ color: 0x3f5b37, roughness: 0.92, metalness: 0.0 });
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 1.4, d * 0.52), terraceMat);
    lawn.position.set(w * 0.16, podH + 0.7, 0);
    g.add(lawn);

    // Upper setback penthouse volume
    const s2h = (h - podH) * 0.38;
    const s2 = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.36, d * 0.34, 0.22), s2h, 40, 82), gm);
    s2.position.set(-w * 0.08, podH + s1h, -d * 0.04);
    g.add(s2);
    const crownParapet = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.37, d * 0.35, 0.22), 1.9, 40, 12), trimMat);
    crownParapet.position.set(-w * 0.08, h - 0.6, -d * 0.04);
    const crownBand = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.375, d * 0.355, 0.22), 0.5, 40, 12), accentMat);
    crownBand.position.set(-w * 0.08, h - 1.4, -d * 0.04);
    const mechBox = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, 4.8, d * 0.26), mats.darkSteel);
    mechBox.position.set(-w * 0.08, h + 2.4, -d * 0.04);
    g.add(crownParapet, crownBand, mechBox);
    topY = h + 4.8;

  } else if (archetype === 4) {
    // Needle / Observation Saucer Spire
    const baseH = h * 0.16;
    const base = new THREE.Mesh(makeCylinderTier(w * 0.44, w * 0.56, baseH, 12, 44, 72), gm);
    g.add(base);
    const shaftH = h * 0.64;
    const shaft = new THREE.Mesh(makeCylinderTier(w * 0.16, w * 0.32, shaftH, 16, 36, 86), gm);
    shaft.position.y = baseH;
    g.add(shaft);
    // Vertical structural ribs along shaft
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.8, shaftH, 1.8), mats.titanium);
      rib.position.set(Math.cos(ang) * w * 0.22, baseH + shaftH * 0.5, Math.sin(ang) * w * 0.22);
      g.add(rib);
    }
    // Flared glass observation saucer pod
    const podY = baseH + shaftH * 0.88;
    const podBot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.46, w * 0.19, 10, 24), trimMat);
    podBot.position.y = podY;
    g.add(podBot);
    const podGlass = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.46, 9, 24), gm);
    podGlass.position.y = podY + 9.5;
    g.add(podGlass);
    const podRing = new THREE.Mesh(new THREE.TorusGeometry(w * 0.485, 1.0, 8, 32), accentMat);
    podRing.rotation.x = Math.PI / 2;
    podRing.position.y = podY + 12.5;
    g.add(podRing);
    const podTop = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.16, w * 0.46, 8, 24), mats.titanium);
    podTop.position.y = podY + 18;
    g.add(podTop);

    const spireH = h * 0.26;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.2, spireH, 10), mats.titanium);
    spire.position.y = podY + 21 + spireH * 0.5;
    g.add(spire);
    topY = podY + 21 + spireH;

  } else {
    // Stepped Cantilever Atrium Tower (stacked offset futuristic glass blocks)
    const levels = 4;
    let curY = 0;
    const lh = h / levels;
    for (let i = 0; i < levels; i++) {
      const f = 1.0 - i * 0.12;
      const ox = (i % 2 === 0 ? -1 : 1) * w * 0.08 * (i > 0 ? 1 : 0);
      const oz = (i === 2 ? -1 : 1) * d * 0.05 * (i > 0 ? 1 : 0);
      const blk = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.48 * f, d * 0.46 * f, 0.12), lh - 2.0, 44, 82), gm);
      blk.position.set(ox, curY, oz);
      g.add(blk);

      // Glowing sky-atrium soffit band between cantilevers
      const gap = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(w * 0.42 * f, d * 0.40 * f, 0.12), 2.4, 30, 12), accentMat);
      gap.position.set(ox * 0.6, curY + lh - 2.2, oz * 0.6);
      g.add(gap);
      curY += lh;
    }
    // Dual roof fins
    hasTwinSpire = true;
    for (const sx of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 26, 8), mats.titanium);
      ant.position.set(sx * w * 0.18, curY + 13, 0);
      g.add(ant);
    }
    topY = curY + 26;
  }

  g.userData.topY = topY;
  g.userData.hasTwinSpire = hasTwinSpire;
  g.userData.width = w;
  return g;
}

/**
 * Adds a sleek glowing skybridge linking two tower world positions at height y.
 */
function createSkybridge(pA, pB, y, mats) {
  const dx = pB.x - pA.x;
  const dz = pB.z - pA.z;
  const len = Math.hypot(dx, dz);
  const g = new THREE.Group();
  g.position.set((pA.x + pB.x) * 0.5, y, (pA.z + pB.z) * 0.5);
  g.rotation.y = Math.atan2(dx, dz);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, len), mats.darkSteel);
  g.add(deck);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(12.2, 6.4, len * 0.92), mats.glassMats[0]);
  g.add(glass);
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, len), mats.glowGold);
  railL.position.set(-6.0, -3.2, 0);
  const railR = railL.clone();
  railR.position.x = 6.0;
  g.add(railL, railR);
  return g;
}

/**
 * Creates animated coastal highway light trails (headlights & taillights) curving along the waterfront.
 */
function createHighwayLightTrails(rng) {
  const group = new THREE.Group();
  group.name = 'coastal_highway_lights';

  // Two curved lanes along the promenade boulevard (inland = 28 & 38)
  const lanes = [
    { inland: 28, dir: 1, color: 0xffe4ad, count: 55, speed: 0.032 },
    { inland: 36, dir: -1, color: 0xff5138, count: 55, speed: 0.028 },
    { inland: 44, dir: 1, color: 0xffd08c, count: 40, speed: 0.022 }
  ];

  const boxGeo = new THREE.BoxGeometry(1.6, 0.9, 9.5);
  const laneData = [];
  for (const lane of lanes) {
    const mat = new THREE.MeshBasicMaterial({ color: lane.color });
    const inst = new THREE.InstancedMesh(boxGeo, mat, lane.count);
    const phases = [];
    for (let i = 0; i < lane.count; i++) {
      phases.push({ u0: (i + rng() * 0.65) / lane.count, speedJitter: 0.85 + rng() * 0.30 });
    }
    group.add(inst);
    laneData.push({ inst, lane, phases });
  }

  const dummy = new THREE.Object3D();
  function update(t) {
    for (const ld of laneData) {
      const { inst, lane, phases } = ld;
      const y = cityGroundY(lane.inland) + 1.4;
      for (let i = 0; i < lane.count; i++) {
        const p = phases[i];
        let u = (p.u0 + t * lane.speed * p.speedJitter * lane.dir) % 1;
        if (u < 0) u += 1;
        const theta = -1.36 + u * 2.72;
        const pt = bayPoint(theta, lane.inland);
        // Tangent along theta
        const pt2 = bayPoint(theta + 0.005 * lane.dir, lane.inland);
        dummy.position.set(pt.x, y, pt.z);
        dummy.rotation.set(0, Math.atan2(pt2.x - pt.x, pt2.z - pt.z), 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }
  update(0);
  return { group, update };
}

/**
 * Builds the sweeping curved coastal landmass, seawall, glowing promenade, trees, and mountain ridge backdrop.
 */
function buildCoastalLandAndPromenade(promTex, mats, rng) {
  const g = new THREE.Group();
  g.name = 'coastal_land_promenade';

  // Build crescent terraced land mesh from theta in [-1.46, 1.46], inland in [-14, 1380]
  const segT = 96;
  const segR = 26;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  for (let ir = 0; ir <= segR; ir++) {
    const fR = ir / segR;
    // Denser near shoreline for crisp seawall lip
    const inland = fR === 0 ? -12 : fR < 0.14 ? (fR / 0.14) * 58 : 58 + Math.pow((fR - 0.14) / 0.86, 1.45) * 1450;
    for (let it = 0; it <= segT; it++) {
      const fT = it / segT;
      const theta = -1.68 + fT * 3.36;
      const pt = bayPoint(theta, Math.max(0, inland));
      let y = cityGroundY(inland);
      // Slight coastal headland undulation inland beyond city core
      if (inland > 320) {
        const hill = Math.sin(theta * 5.2 + 0.8) * 14 + Math.cos(theta * 9.0) * 8;
        y += hill * Math.min(1, (inland - 320) / 400);
      }
      // Subtle seawall lip plunge at ir=0
      if (ir === 0) y = -16;
      if (ir === 1) y = 7.4;

      positions.push(pt.x, y, pt.z);
      uvs.push(fT * 28, Math.max(0, inland) / 140);

      // Vertex color blending: seawall granite -> warm boulevard asphalt -> city terrace -> green coastal ridge
      const c = new THREE.Color();
      if (inland < 5) c.setHex(0x4b4744);
      else if (inland < 58) c.setHex(0xb8a694);
      else if (inland < 160) c.setHex(0x6b6764);
      else if (inland < 680) c.setHex(0x4e4f4b);
      else c.setHex(0x3a4938);
      colors.push(c.r, c.g, c.b);
    }
  }

  for (let ir = 0; ir < segR; ir++) {
    for (let it = 0; it < segT; it++) {
      const a = ir * (segT + 1) + it;
      const b = a + 1;
      const c = (ir + 1) * (segT + 1) + it;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const landGeo = new THREE.BufferGeometry();
  landGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  landGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  landGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  landGeo.setIndex(indices);
  landGeo.computeVertexNormals();

  const landMat = new THREE.MeshStandardMaterial({
    map: promTex.map,
    roughnessMap: promTex.roughnessMap,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.08
  });
  g.add(new THREE.Mesh(landGeo, landMat));

  // Glowing waterfront promenade edge strip (warm golden-amber LED edge along entire seawall!)
  const curbPts = [];
  const lampPos = [];
  const treePos = [];
  for (let i = 0; i <= 140; i++) {
    const theta = -1.64 + (i / 140) * 3.28;
    const pt = bayPoint(theta, 2.2);
    curbPts.push(new THREE.Vector3(pt.x, 7.8, pt.z));
    if (i % 2 === 0 && Math.abs(theta) > 0.11) {
      const lp = bayPoint(theta, 9.0);
      lampPos.push(lp);
      if (i % 3 === 0 && Math.abs(theta) > 0.13) {
        treePos.push(bayPoint(theta, 16.5 + rng() * 6.0));
      }
    }
  }
  const curbCurve = new THREE.CatmullRomCurve3(curbPts);
  const curbGeo = new THREE.TubeGeometry(curbCurve, 160, 0.75, 6, false);
  g.add(new THREE.Mesh(curbGeo, mats.glowAmber));

  // Secondary lower seawall waterline bounce strip at Y = 2.6 + pilaster ribs along seawall face
  const waterGlowPts = curbPts.map(p => new THREE.Vector3(p.x, 2.8, p.z));
  const waterGlowGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(waterGlowPts), 140, 0.55, 6, false);
  g.add(new THREE.Mesh(waterGlowGeo, mats.glowGold));

  const fasciaPts = curbPts.map(p => new THREE.Vector3(p.x, 3.6, p.z));
  const fasciaGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fasciaPts), 140, 3.6, 6, false);
  g.add(new THREE.Mesh(fasciaGeo, mats.concrete));

  // Instanced architectural granite pilasters along the crescent seawall face
  const pilGeo = new THREE.BoxGeometry(2.6, 9.0, 2.8);
  const pilPts = [];
  for (let i = 0; i <= 72; i++) {
    const theta = -1.58 + (i / 72) * 3.16;
    if (Math.abs(theta) < 0.12) continue;
    pilPts.push({ p: bayPoint(theta, 1.0), th: theta });
  }
  const pils = new THREE.InstancedMesh(pilGeo, mats.titanium, pilPts.length);
  const pilDummy = new THREE.Object3D();
  pilPts.forEach((item, idx) => {
    pilDummy.position.set(item.p.x, 3.8, item.p.z);
    pilDummy.rotation.set(0, -item.th, 0);
    pilDummy.updateMatrix();
    pils.setMatrixAt(idx, pilDummy.matrix);
  });
  pils.instanceMatrix.needsUpdate = true;
  g.add(pils);

  // Instanced promenade lamp posts + warm glowing lantern globes
  const poleGeo = new THREE.CylinderGeometry(0.28, 0.42, 8.8, 6);
  const globeGeo = new THREE.SphereGeometry(1.15, 8, 8);
  const poles = new THREE.InstancedMesh(poleGeo, mats.darkSteel, lampPos.length);
  const globes = new THREE.InstancedMesh(globeGeo, mats.glowGold, lampPos.length);
  const dummy = new THREE.Object3D();
  lampPos.forEach((p, idx) => {
    dummy.position.set(p.x, 7.5 + 4.4, p.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poles.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(p.x, 7.5 + 9.1, p.z);
    dummy.updateMatrix();
    globes.setMatrixAt(idx, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  globes.instanceMatrix.needsUpdate = true;
  g.add(poles, globes);

  // Instanced coastal palm / cypress boulevard trees
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.85, 11, 6);
  const canopyGeo = new THREE.DodecahedronGeometry(4.4, 1);
  canopyGeo.scale(1.15, 0.72, 1.15);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2e, roughness: 0.92 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x354d2d, roughness: 0.85 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePos.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePos.length);
  treePos.forEach((p, idx) => {
    const s = 0.85 + rng() * 0.45;
    dummy.position.set(p.x, 7.5 + 5.5 * s, p.z);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(p.x, 7.5 + 11.4 * s, p.z);
    dummy.scale.set(s * (0.9 + rng() * 0.35), s * (0.85 + rng() * 0.35), s * (0.9 + rng() * 0.35));
    dummy.updateMatrix();
    canopies.setMatrixAt(idx, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  g.add(trunks, canopies);

  // Distant layered coastal mountain ridge backdrop behind the skyline (Z = 7100..8500)
  const ridgeConfigs = [
    { rx: 2400, rz: 1550, peakH: 340, color: 0x4f434a, opacity: 1.0, phase: 0.4 },
    { rx: 3100, rz: 2050, peakH: 520, color: 0x6b5356, opacity: 0.96, phase: 2.1 }
  ];
  for (const rc of ridgeConfigs) {
    const segs = 90;
    const rPos = [];
    const rIdx = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const th = -1.65 + f * 3.30;
      const x = BAY_ORIGIN_X + rc.rx * Math.sin(th);
      const z = BAY_ORIGIN_Z + rc.rz * Math.cos(th) + 450;
      const n1 = Math.sin(th * 4.5 + rc.phase) * 0.45 + 0.55;
      const n2 = Math.cos(th * 11.2 - rc.phase) * 0.22;
      const n3 = Math.sin(th * 21.0 + rc.phase * 1.7) * 0.08;
      // Dip slightly right behind center supertalls so hero crown cuts cleanly against sunset sky
      const centerDip = 1.0 - 0.35 * Math.exp(-(th * th) / 0.14);
      const h = Math.max(45, (n1 + n2 + n3) * rc.peakH * centerDip);
      rPos.push(x, -25, z);
      rPos.push(x, h, z);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      rIdx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    geo.setIndex(rIdx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: rc.color,
      roughness: 0.96,
      metalness: 0.04,
      side: THREE.DoubleSide
    });
    g.add(new THREE.Mesh(geo, mat));
  }

  return g;
}

/**
 * Main skyline builder.
 * Places 98 sculpted glass-and-titanium skyscrapers around the crescent bay,
 * keeping the viaduct corridor and Arrival Terminal completely unobstructed.
 */
export function buildSkyline({ facadeSets, promTex, glowTex, hazeTex, rng }) {
  const root = new THREE.Group();
  root.name = 'harbor_skyline';

  const mats = createCityMaterials(facadeSets);
  root.add(buildCoastalLandAndPromenade(promTex, mats, rng));

  const highway = createHighwayLightTrails(rng);
  root.add(highway.group);

  const towersGroup = new THREE.Group();
  towersGroup.name = 'skyscrapers';
  root.add(towersGroup);

  const beaconPositions = [];
  const whiteBeaconPositions = [];
  const placed = []; // { x, z, r }

  function canPlace(x, z, r) {
    // Protect Arrival Terminal & approaching viaduct corridor completely
    if (z < 6065 && Math.abs(x - (-10)) < 135) return false;
    if (z < 5875 && Math.abs(x - (-10)) < 360) return false;
    for (const p of placed) {
      const dist = Math.hypot(x - p.x, z - p.z);
      if (dist < (r + p.r) * 0.86) return false;
    }
    return true;
  }

  function addTower(x, z, baseY, spec) {
    const t = buildSkyscraper({
      ...spec,
      mats,
      rng,
      beaconPositions,
      whiteBeaconPositions
    });
    t.position.set(x, baseY, z);
    towersGroup.add(t);
    const r = Math.max(spec.w, spec.d) * 0.58;
    placed.push({ x, z, r });

    const topY = baseY + t.userData.topY;
    if (t.userData.hasTwinSpire) {
      beaconPositions.push({ pos: new THREE.Vector3(x - spec.w * 0.18, topY + 0.8, z), phase: rng() * 6.28 });
      beaconPositions.push({ pos: new THREE.Vector3(x + spec.w * 0.18, topY + 0.8, z), phase: rng() * 6.28 });
    } else if (spec.h >= 120) {
      beaconPositions.push({ pos: new THREE.Vector3(x, topY + 1.0, z), phase: rng() * 6.28 });
      if (spec.h >= 270) {
        whiteBeaconPositions.push({ pos: new THREE.Vector3(x, baseY + spec.h * 0.72, z + spec.d * 0.25), phase: rng() * 6.28 });
      }
    }
    return { x, z, baseY, topY };
  }

  // 1. HERO CENTERPIECE TRIO + TWIN SKYBRIDGE (unforgettable 4:5 vertical silhouette behind terminal!)
  const heroLeft = addTower(-205, 6220, cityGroundY(340), {
    archetype: 1, w: 72, d: 68, h: 465, matIdx: 3, yaw: 0.28
  });
  const heroCenter = addTower(18, 6540, cityGroundY(680), {
    archetype: 0, w: 86, d: 82, h: 525, matIdx: 0, yaw: 0.08
  });
  const heroRightA = addTower(205, 6190, cityGroundY(310), {
    archetype: 2, w: 68, d: 52, h: 410, matIdx: 1, yaw: -0.22
  });
  const heroRightB = addTower(328, 6285, cityGroundY(440), {
    archetype: 2, w: 62, d: 48, h: 345, matIdx: 1, yaw: -0.34
  });
  const heroObs = addTower(-390, 6250, cityGroundY(450), {
    archetype: 4, w: 58, d: 58, h: 430, matIdx: 2, yaw: 0.12
  });
  const heroWestTwin = addTower(-145, 6460, cityGroundY(580), {
    archetype: 5, w: 64, d: 58, h: 365, matIdx: 0, yaw: 0.15
  });

  // Dramatic illuminated glass skybridges connecting the Hero Right Twin Sail Towers
  towersGroup.add(createSkybridge(heroRightA, heroRightB, cityGroundY(350) + 178, mats));
  towersGroup.add(createSkybridge(heroRightA, heroRightB, cityGroundY(350) + 272, mats));
  // Subtle dramatic skybridge between Hero Left and West Twin
  towersGroup.add(createSkybridge(heroLeft, heroWestTwin, cityGroundY(420) + 225, mats));

  // 1b. Dense Low/Mid-Rise Coastal Waterfront District filling inland 55..235 (zero bare brown plaza gaps!)
  const coastalDistrict = new THREE.Group();
  coastalDistrict.name = 'waterfront_district';
  for (let i = 0; i < 64; i++) {
    const theta = -1.48 + (i / 63) * 2.96 + (rng() - 0.5) * 0.03;
    const inland = 58 + rng() * 145;
    const pt = bayPoint(theta, inland);
    // Keep the immediate Arrival Terminal footprint & plaza clear
    if (pt.z < 6060 && Math.abs(pt.x - (-10)) < 140) continue;
    const bw = 26 + rng() * 28;
    const bd = 22 + rng() * 24;
    const bh = 16 + rng() * 36;
    const bMat = mats.glassMats[Math.floor(rng() * mats.glassMats.length)];
    const by = cityGroundY(inland);
    const blk = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(bw * 0.5, bd * 0.5, 0.14), bh, 36, 52), bMat);
    blk.position.set(pt.x, by, pt.z);
    blk.rotation.y = -theta;
    coastalDistrict.add(blk);
    const cap = new THREE.Mesh(makeExtrudedTier(makeFacetedShape(bw * 0.51, bd * 0.51, 0.14), 1.3, 36, 12), mats.concrete);
    cap.position.set(pt.x, by + bh, pt.z);
    cap.rotation.y = -theta;
    coastalDistrict.add(cap);
  }
  root.add(coastalDistrict);

  // 2. Waterfront terraced podium & low/mid-rise skyline arc (tier 1: 30 towers)
  for (let i = 0; i < 48 && placed.length < 38; i++) {
    const theta = -1.32 + (i / 47) * 2.64 + (rng() - 0.5) * 0.03;
    const inland = 72 + rng() * 145;
    const pt = bayPoint(theta, inland);
    const w = 36 + rng() * 28;
    const d = 32 + rng() * 24;
    if (!canPlace(pt.x, pt.z, Math.max(w, d) * 0.58)) continue;
    const centerBoost = Math.exp(-(theta * theta) / 0.55);
    const h = 68 + rng() * 88 + centerBoost * 75;
    addTower(pt.x, pt.z, cityGroundY(inland), {
      archetype: i % 3 === 0 ? 3 : (i % 5 === 0 ? 5 : (rng() < 0.5 ? 2 : 0)),
      w, d, h,
      matIdx: Math.floor(rng() * 4),
      yaw: -theta + (rng() - 0.5) * 0.25
    });
  }

  // 3. Mid-city high-rise ridge (tier 2: ~38 towers)
  for (let tries = 0; tries < 240 && placed.length < 76; tries++) {
    const theta = (rng() * 2 - 1) * 1.24;
    const inland = 230 + rng() * 340;
    const pt = bayPoint(theta, inland);
    const w = 40 + rng() * 30;
    const d = 36 + rng() * 26;
    if (!canPlace(pt.x, pt.z, Math.max(w, d) * 0.6)) continue;
    const centerBoost = Math.exp(-(theta * theta) / 0.36);
    const h = 135 + rng() * 135 + centerBoost * 115;
    addTower(pt.x, pt.z, cityGroundY(inland), {
      archetype: Math.floor(rng() * 6),
      w, d, h,
      matIdx: Math.floor(rng() * 4),
      yaw: -theta + (rng() - 0.5) * 0.35
    });
  }

  // 4. Outer crescent flanking high-rises & supertall crown background (tier 3: reach 102 towers!)
  for (let tries = 0; tries < 260 && placed.length < 102; tries++) {
    const theta = (rng() * 2 - 1) * 1.38;
    const inland = 540 + rng() * 460;
    const pt = bayPoint(theta, inland);
    const w = 44 + rng() * 34;
    const d = 40 + rng() * 28;
    if (!canPlace(pt.x, pt.z, Math.max(w, d) * 0.62)) continue;
    const centerBoost = Math.exp(-(theta * theta) / 0.42);
    const h = 110 + rng() * 170 + centerBoost * 155;
    addTower(pt.x, pt.z, cityGroundY(inland), {
      archetype: Math.floor(rng() * 6),
      w, d, h,
      matIdx: Math.floor(rng() * 4),
      yaw: -theta + (rng() - 0.5) * 0.4
    });
  }

  // 5. Instanced aviation warning beacons (crisp delicate red bulbs + tight 10m additive halos)
  const beaconGeo = new THREE.SphereGeometry(0.85, 8, 8);
  const beaconInst = new THREE.InstancedMesh(beaconGeo, mats.beaconRed, beaconPositions.length);
  const dummy = new THREE.Object3D();
  const beaconSprites = [];
  const redSpriteBaseMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xff3b2f,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  beaconPositions.forEach((bp, i) => {
    dummy.position.copy(bp.pos);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beaconInst.setMatrixAt(i, dummy.matrix);

    const sp = new THREE.Sprite(redSpriteBaseMat.clone());
    sp.position.copy(bp.pos);
    sp.scale.set(10, 10, 1);
    root.add(sp);
    beaconSprites.push({ sprite: sp, phase: bp.phase, baseScale: 10 });
  });
  beaconInst.instanceMatrix.needsUpdate = true;
  root.add(beaconInst);

  // Subtle steady golden-white crown beacon glints on tall supertalls
  const whiteSpriteBaseMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffe8bd,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  whiteBeaconPositions.forEach((wp) => {
    const sp = new THREE.Sprite(whiteSpriteBaseMat.clone());
    sp.position.copy(wp.pos);
    sp.scale.set(24, 24, 1);
    root.add(sp);
  });

  // 6. Subtle layered golden-sunset city haze glow cards behind the crescent waterfront
  const hazeGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const th = (i - 1) * 0.55;
    const hp = bayPoint(th, 420);
    const mat = new THREE.MeshBasicMaterial({
      map: hazeTex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1550, 480), mat);
    card.position.set(hp.x, 185, hp.z);
    card.rotation.y = -th;
    hazeGroup.add(card);
  }
  root.add(hazeGroup);

  const skylineCenter = new THREE.Object3D();
  skylineCenter.name = 'skylineCenter';
  skylineCenter.position.set(heroCenter.x, 220, heroCenter.z - 220);
  root.add(skylineCenter);

  function update(t) {
    highway.update(t);
    // Gentle non-strobing aviation beacon breathing (<= 0.5 Hz, strictly flash-safe)
    for (let i = 0; i < beaconSprites.length; i++) {
      const bs = beaconSprites[i];
      const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.1 + bs.phase));
      const s = bs.baseScale * (0.7 + 0.55 * pulse);
      bs.sprite.scale.set(s, s, 1);
      bs.sprite.material.opacity = 0.25 + 0.65 * pulse;
    }
  }

  return { root, update, skylineCenter, towerCount: placed.length };
}
