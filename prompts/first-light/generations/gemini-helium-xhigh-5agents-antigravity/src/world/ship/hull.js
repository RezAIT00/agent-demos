// Sculpted primary hull, split bow mandibles, bridge citadel, midship keel &
// exposed cryo tank farm, outrigger hangar bays, radiator wings, and liveries.

import * as THREE from 'three';
import {
  FORWARD_STATIONS,
  MIDSHIP_CORE_STATIONS,
  AFT_STATIONS,
  buildLoftGeometry,
  buildHullCollarGeometry,
  makeMetricBoxGeometry,
  sampleHullFace,
  stampShipX,
} from './geometry.js';
import { createRng } from './prng.js';

function addBox(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0, cast = true, uvScale = 20) {
  const g = makeMetricBoxGeometry(w, h, d, uvScale);
  stampShipX(g, x);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCyl(parent, rt, rb, h, segs, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  stampShipX(g, x);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Place a flat textured decal/nameplate aligned exactly to a hull facet (outward normal = local +Z)
function mountFacetDecal(parent, stations, xCenter, faceIdx, sCenter, lengthX, heightS, mat, {
  outset = 0.22,
  flipHorizontal = false,
} = {}) {
  const f = sampleHullFace(stations, xCenter, faceIdx, sCenter);
  // Compute orthonormal basis with local +Z = outward normal, local +X = right along hull, local +Y = up on facet
  const right = f.tangentX.clone();
  if (flipHorizontal) right.negate();
  const up = new THREE.Vector3().crossVectors(f.normal, right).normalize();
  // Re-ensure upright orientation (+Y world component positive for side panels)
  if (up.y < -0.1) {
    up.negate();
  }
  const fixedRight = new THREE.Vector3().crossVectors(up, f.normal).normalize();
  const basis = new THREE.Matrix4().makeBasis(fixedRight, up, f.normal);

  const g = new THREE.PlaneGeometry(lengthX, heightS, 1, 1);
  stampShipX(g, xCenter);
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.copy(f.pos).addScaledVector(f.normal, outset);
  mesh.quaternion.setFromRotationMatrix(basis);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}

export function buildHull({ mats, seed = 1 }) {
  const group = new THREE.Group();
  group.name = 'hull_structure';
  const rng = createRng(seed + 19);
  const animRefs = {
    commsDish: null,
    radarArray: null,
    sensorRing: null,
    reactorRings: [],
    hangarLights: [],
  };

  // --- 1. MAIN LOFTED ARMOR BODIES ---
  const fwdMesh = new THREE.Mesh(buildLoftGeometry(FORWARD_STATIONS, 22), mats.hullPrimary);
  fwdMesh.name = 'hull_forward';
  fwdMesh.castShadow = true;
  fwdMesh.receiveShadow = true;
  group.add(fwdMesh);

  const midMesh = new THREE.Mesh(buildLoftGeometry(MIDSHIP_CORE_STATIONS, 18), mats.hullDark);
  midMesh.name = 'hull_midship_core';
  midMesh.castShadow = true;
  midMesh.receiveShadow = true;
  group.add(midMesh);

  const aftMesh = new THREE.Mesh(buildLoftGeometry(AFT_STATIONS, 22), mats.hullPrimary);
  aftMesh.name = 'hull_aft';
  aftMesh.castShadow = true;
  aftMesh.receiveShadow = true;
  group.add(aftMesh);

  // Form-fitting chamfered 12-vertex armor collars & orange livery bands
  // hugging exact hull facets (ZERO protruding boxy rectangle corners!)
  const addCollar = (stations, xA, xB, expand, mat, name) => {
    const cm = new THREE.Mesh(buildHullCollarGeometry(stations, xA, xB, expand, 20), mat);
    cm.name = name;
    cm.castShadow = true;
    cm.receiveShadow = true;
    group.add(cm);
  };
  addCollar(FORWARD_STATIONS, 28, 42, 0.95, mats.hullDark, 'collar_fwd_root');
  addCollar(FORWARD_STATIONS, 46, 56, 0.72, mats.hullDark, 'collar_fwd_shoulder');
  addCollar(FORWARD_STATIONS, 165, 171, 0.58, mats.hullOrange, 'livery_fwd_orange');
  addCollar(FORWARD_STATIONS, 172, 176, 0.42, mats.hullDark, 'livery_fwd_dark');
  addCollar(AFT_STATIONS, -138, -154, 0.88, mats.hullDark, 'collar_aft_root');
  addCollar(AFT_STATIONS, -170, -175, 0.60, mats.hullOrange, 'livery_aft_orange');
  addCollar(AFT_STATIONS, -190, -201, 0.72, mats.hullDark, 'collar_aft_mid');
  addCollar(AFT_STATIONS, -238, -246, 0.72, mats.hullDark, 'collar_aft_stern');

  // --- 2. SPLIT FORWARD PROW MANDIBLES & RECESSED SENSOR BAY (x = +248 .. +300) ---
  for (const side of [1, -1]) {
    // Upper/main armored chisel mandible prong
    const mShape = new THREE.Shape();
    mShape.moveTo(244, -8.5);
    mShape.lineTo(286, -4.5);
    mShape.lineTo(294, 0.5);
    mShape.lineTo(288, 7.8);
    mShape.lineTo(256, 11.8);
    mShape.lineTo(244, 12.2);
    mShape.closePath();

    const extrude = new THREE.ExtrudeGeometry(mShape, {
      depth: 10.5,
      bevelEnabled: true,
      bevelThickness: 1.4,
      bevelSize: 1.1,
      bevelSegments: 2,
    });
    extrude.translate(0, 0, side > 0 ? 5.2 : -15.7);
    stampShipX(extrude, 0);
    const prong = new THREE.Mesh(extrude, mats.hullPrimary);
    prong.castShadow = true;
    prong.receiveShadow = true;
    group.add(prong);

    // Dark armored prow flank rib & orange tip stripe
    addBox(group, 34, 4.2, 2.2, 272, 1.5, side * 16.5, mats.hullDark);
    addBox(group, 9.5, 7.4, 12.6, 282, 1.2, side * 10.5, mats.hullOrange);
    addBox(group, 14, 1.6, 12.2, 272, 9.0, side * 10.5, mats.hullLight);

    // Lower forward stabilizer chin blade
    addBox(group, 32, 3.2, 6.2, 266, -10.5, side * 9.5, mats.hullDark, 0, 0, 0.14);

    // Recessed mandible inner wall trusses facing central trench
    addBox(group, 36, 1.2, 1.4, 270, 5.5, side * 4.9, mats.frameSteel);
    addBox(group, 36, 1.2, 1.4, 270, -2.5, side * 4.9, mats.frameSteel);
    for (let x = 256; x <= 284; x += 7) {
      addBox(group, 1.1, 10.0, 1.0, x, 1.5, side * 5.0, mats.frameSteel);
    }

    // Precision forward bow sensor / lidar lance projecting right to x = +300!
    addCyl(group, 0.18, 0.82, 16, 10, 292, 4.2, side * 10.6, mats.rawMetal, 0, 0, -Math.PI / 2);
    addCyl(group, 0.08, 0.35, 11, 8, 294.5, -1.6, side * 8.4, mats.frameSteel, 0, 0, -Math.PI / 2);
  }

  // Central bow recessed optical telescope / deflector dish cavity (x = +252..+278)
  addBox(group, 22, 12, 9.2, 256, 1.5, 0, mats.voidDark);
  addCyl(group, 3.8, 2.2, 14, 24, 262, 1.5, 0, mats.hullDark, 0, 0, -Math.PI / 2);
  addCyl(group, 3.1, 3.1, 1.2, 24, 269, 1.5, 0, mats.copper, 0, 0, -Math.PI / 2);
  const dishRing = new THREE.Mesh(
    stampShipX(new THREE.TorusGeometry(3.4, 0.35, 12, 32), 270.2),
    mats.reactorRing
  );
  dishRing.position.set(270.2, 1.5, 0);
  dishRing.rotation.y = Math.PI / 2;
  group.add(dishRing);
  animRefs.reactorRings.push(dishRing);

  // Center bow telemetry mast reaching exact +300.0 m
  addCyl(group, 0.08, 0.42, 28, 10, 286, 1.5, 0, mats.rawMetal, 0, 0, -Math.PI / 2);
  addCyl(group, 0.24, 0.24, 0.8, 8, 299.6, 1.5, 0, mats.beaconWhite, 0, 0, -Math.PI / 2);

  // Forward armored dorsal spine ridge
  addBox(group, 108, 4.2, 13.5, 198, 20.8, 0, mats.hullLight, 0, 0, -0.145);
  addBox(group, 96, 2.8, 7.2, 198, 23.4, 0, mats.hullDark, 0, 0, -0.145);
  addBox(group, 86, 3.2, 12.0, 196, -15.5, 0, mats.hullDark, 0, 0, 0.125);

  // --- 3. HERO PAINTED NAMEPLATES & BOW REGISTRY ---
  // Broadside hull flanks (raised slightly via s=0.38 so clear of yard lower pipe runs!)
  mountFacetDecal(group, FORWARD_STATIONS, 108, 3, 0.38, 76.0, 17.5, mats.nameplateStbd, {
    outset: 0.42,
    flipHorizontal: false,
  });
  mountFacetDecal(group, FORWARD_STATIONS, 108, 8, 0.62, 76.0, 17.5, mats.nameplatePort, {
    outset: 0.42,
    flipHorizontal: true,
  });

  // Upper sloped shoulder hero nameplates (crisp & readable in high gantry + power ripple shots!)
  mountFacetDecal(group, FORWARD_STATIONS, 92, 2, 0.50, 52.0, 10.5, mats.nameplateStbd, {
    outset: 0.36,
    flipHorizontal: false,
  });
  mountFacetDecal(group, FORWARD_STATIONS, 92, 9, 0.50, 52.0, 10.5, mats.nameplatePort, {
    outset: 0.36,
    flipHorizontal: true,
  });

  // Bow FL-01 decals on angled cheeks (starboard facet 2, port facet 9)
  mountFacetDecal(group, FORWARD_STATIONS, 206, 2, 0.5, 28.0, 11.5, mats.bowDecal, {
    outset: 0.32,
    flipHorizontal: false,
  });
  mountFacetDecal(group, FORWARD_STATIONS, 206, 9, 0.5, 28.0, 11.5, mats.bowDecal, {
    outset: 0.32,
    flipHorizontal: true,
  });

  // Aft hull chevron identification plates
  mountFacetDecal(group, AFT_STATIONS, -208, 3, 0.42, 26.0, 11.0, mats.bowDecal, {
    outset: 0.38,
    flipHorizontal: false,
  });
  mountFacetDecal(group, AFT_STATIONS, -208, 8, 0.58, 26.0, 11.0, mats.bowDecal, {
    outset: 0.38,
    flipHorizontal: true,
  });

  // --- 4. COMMAND CITADEL / BRIDGE SUPERSTRUCTURE (x = +32 .. +104, y = +30 .. +56) ---
  const bridge = new THREE.Group();
  bridge.name = 'bridge_citadel';
  // Stepped armored terraces
  addBox(bridge, 66, 6.2, 32, 68, 33.0, 0, mats.hullDark);
  addBox(bridge, 54, 5.2, 26, 66, 37.8, 0, mats.hullPrimary);
  addBox(bridge, 40, 4.4, 21, 64, 41.8, 0, mats.hullLight);
  addBox(bridge, 26, 3.6, 15, 62, 44.8, 0, mats.hullDark);

  // Sloped bridge buttress wings (seated cleanly clear of terrace faces — zero z-fight!)
  for (const side of [1, -1]) {
    addBox(bridge, 46, 4.2, 5.2, 68, 32.6, side * 16.0, mats.hullPrimary, side * -0.42, 0, 0);
    addBox(bridge, 26, 2.8, 3.4, 64, 38.2, side * 13.8, mats.hullOrange, side * -0.28, 0, 0);
  }

  // Forward armored panoramic bridge viewport slits (react to bow-to-stern power wave!)
  const winGeom = new THREE.BoxGeometry(0.6, 1.35, 17.8);
  stampShipX(winGeom, 84.1);
  const winMain = new THREE.Mesh(winGeom, mats.windowGlass);
  winMain.position.set(84.1, 41.9, 0);
  bridge.add(winMain);

  const winUpper = new THREE.Mesh(
    stampShipX(new THREE.BoxGeometry(0.6, 1.05, 12.6), 75.1),
    mats.windowGlass
  );
  winUpper.position.set(75.1, 44.9, 0);
  bridge.add(winUpper);

  // Side observation decks along citadel flanks
  for (const side of [1, -1]) {
    const sWin = new THREE.Mesh(
      stampShipX(new THREE.BoxGeometry(36.0, 1.5, 0.5), 65),
      mats.windowGlass
    );
    sWin.position.set(65, 38.0, side * 13.15);
    bridge.add(sWin);

    const sWin2 = new THREE.Mesh(
      stampShipX(new THREE.BoxGeometry(44.0, 1.2, 0.5), 68),
      mats.windowGlass
    );
    sWin2.position.set(68, 33.4, side * 16.15);
    bridge.add(sWin2);
  }

  // Comms mast & rotating parabolic deep-space dish (peak y = +56 m)
  addBox(bridge, 8.5, 7.5, 6.0, 56, 49.0, 0, mats.frameSteel);
  addCyl(bridge, 0.28, 0.75, 9.5, 10, 54, 52.0, 0, mats.rawMetal);
  addBox(bridge, 1.2, 0.3, 1.2, 54, 56.6, 0, mats.beaconWhite);

  const dishPivot = new THREE.Group();
  dishPivot.position.set(61.5, 49.2, 0);
  const dishProf = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.4, 0.2),
    new THREE.Vector2(3.1, 0.85),
    new THREE.Vector2(4.4, 1.85),
    new THREE.Vector2(4.6, 2.0),
  ];
  const dishGeom = new THREE.LatheGeometry(dishProf, 28);
  dishGeom.rotateZ(-Math.PI / 2);
  const dishMesh = new THREE.Mesh(dishGeom, mats.hullLight);
  dishMesh.castShadow = true;
  dishPivot.add(dishMesh);
  const dishBack = new THREE.Mesh(dishGeom.clone(), mats.hullDark);
  dishBack.material.side = THREE.BackSide;
  dishPivot.add(dishBack);
  addCyl(dishPivot, 0.14, 0.18, 3.6, 8, 1.8, 0, 0, mats.rawMetal, 0, 0, -Math.PI / 2);
  addBox(dishPivot, 0.7, 0.7, 0.7, 3.7, 0, 0, mats.copper);
  dishPivot.rotation.z = 0.22;
  bridge.add(dishPivot);
  animRefs.commsDish = dishPivot;

  // Rotating phased-array tracking radar bar on upper rear bridge
  const radarPivot = new THREE.Group();
  radarPivot.position.set(48.5, 46.8, 0);
  addCyl(radarPivot, 0.45, 0.55, 2.2, 10, 0, 0, 0, mats.hullDark);
  addBox(radarPivot, 1.2, 1.1, 9.2, 0, 1.4, 0, mats.hullOrange);
  addBox(radarPivot, 0.6, 1.4, 8.6, 0.6, 1.4, 0, mats.rawMetal);
  bridge.add(radarPivot);
  animRefs.radarArray = radarPivot;

  group.add(bridge);

  // --- 5. MIDSHIP SPACEFRAME KEEL, BULKHEAD ARCHES & CRYO TANK FARM (x = -132 .. +32) ---
  const midFrame = new THREE.Group();
  midFrame.name = 'midship_spaceframe';

  // Heavy longitudinal dorsal/ventral & flank box girders spanning the entire waisted bay
  for (const [gy, gz, gh, gd, mat] of [
    [22.5, 0, 3.2, 8.0, mats.frameSteel],
    [-19.5, 0, 3.6, 10.0, mats.frameSteel],
    [19.5, 19.0, 2.8, 2.8, mats.frameSteel],
    [19.5, -19.0, 2.8, 2.8, mats.frameSteel],
    [-15.5, 19.5, 2.8, 2.8, mats.frameSteel],
    [-15.5, -19.5, 2.8, 2.8, mats.frameSteel],
    [4.0, 25.5, 3.2, 2.6, mats.hullDark],
    [4.0, -25.5, 3.2, 2.6, mats.hullDark],
  ]) {
    addBox(midFrame, 174, gh, gd, -50, gy, gz, mat);
  }

  // Heavy transverse structural bulkhead arches every 18 m + diagonal X cross-bracing
  for (let x = -124; x <= 20; x += 18) {
    addBox(midFrame, 2.6, 4.0, 48, x, 19.8, 0, mats.hullDark);
    addBox(midFrame, 2.6, 4.2, 48, x, -16.8, 0, mats.hullDark);
    for (const side of [1, -1]) {
      addBox(midFrame, 2.8, 39.5, 3.0, x, 1.5, side * 23.0, mats.hullDark);
      addBox(midFrame, 1.6, 36.0, 1.4, x, 1.5, side * 19.5, mats.industrialYellow);
    }
    if (x < 20) {
      for (const side of [1, -1]) {
        // Diagonal spaceframe truss bars
        const diagLen = Math.hypot(18, 24);
        const ang = Math.atan2(24, 18);
        addBox(midFrame, diagLen, 0.9, 0.9, x + 9, 8.0, side * 21.0, mats.frameSteel, 0, 0, ang);
        addBox(midFrame, diagLen, 0.9, 0.9, x + 9, 8.0, side * 21.0, mats.frameSteel, 0, 0, -ang);
      }
    }
  }

  // Exposed Colossal Cryogenic Propellant Tank Farm (12 wrapped gold MLI + frost white spheres!)
  const tankRows = [-102, -68, -34, 0];
  for (let i = 0; i < tankRows.length; i++) {
    const tx = tankRows[i];
    for (const side of [1, -1]) {
      // Main flank spherical cryo tank nestled inside spaceframe bay
      const r = 9.2;
      const tz = side * 15.8;
      const ty = 1.5;
      const sphereG = new THREE.SphereGeometry(r, 24, 18);
      stampShipX(sphereG, tx);
      const isGold = (i + (side > 0 ? 0 : 1)) % 2 === 0;
      const tank = new THREE.Mesh(sphereG, isGold ? mats.mliGold : mats.cryoWhite);
      tank.position.set(tx, ty, tz);
      tank.castShadow = true;
      tank.receiveShadow = true;
      midFrame.add(tank);

      // Ribbed titanium equatorial clamping rings around each cryo sphere
      for (const ang of [0, Math.PI / 2]) {
        const ring = new THREE.Mesh(
          stampShipX(new THREE.TorusGeometry(r + 0.35, 0.45, 10, 28), tx),
          mats.hullDark
        );
        ring.position.set(tx, ty, tz);
        if (ang !== 0) ring.rotation.y = ang;
        midFrame.add(ring);
      }
      // Feed manifold pipe connecting tank straight aft toward reactor block
      addCyl(midFrame, 0.85, 0.85, 34, 10, tx - 17, ty - 5.5, side * 19.5, mats.rawMetal, 0, 0, Math.PI / 2);
      addCyl(midFrame, 0.55, 0.55, 34, 8, tx - 17, ty + 5.8, side * 18.8, mats.copper, 0, 0, Math.PI / 2);
    }
    // Lower centerline cryo tank drum
    addCyl(midFrame, 5.2, 5.2, 22, 18, tx - 10, -14.5, 0, mats.mliGold, 0, 0, Math.PI / 2);
    addCyl(midFrame, 5.6, 5.6, 1.4, 18, tx - 4, -14.5, 0, mats.hullDark, 0, 0, Math.PI / 2);
    addCyl(midFrame, 5.6, 5.6, 1.4, 18, tx - 16, -14.5, 0, mats.hullDark, 0, 0, Math.PI / 2);
  }

  group.add(midFrame);

  // --- 6. PORT & STARBOARD OUTRIGGER HANGAR NACELLES (z = ±34 .. ±48, x = -96 .. +12) ---
  for (const side of [1, -1]) {
    const pod = new THREE.Group();
    const pz = side * 38.0;
    // Heavy mounting pylons connecting nacelle to midship bulkheads
    for (const px of [-86, -42, 0]) {
      addBox(pod, 10.5, 11.5, 18.0, px, 2.0, side * 27.5, mats.hullDark);
    }
    // Sculpted armored side nacelle hull
    addBox(pod, 112, 15.5, 14.5, -42, 2.0, pz, mats.hullPrimary);
    addBox(pod, 98, 4.2, 16.2, -42, 10.0, pz, mats.hullDark);
    addBox(pod, 98, 3.8, 16.0, -42, -6.2, pz, mats.hullDark);
    addBox(pod, 84, 2.6, 15.2, -42, 12.2, pz, mats.hullLight);
    // Sculpted beveled forward nacelle bumper fairing + sensor slit (no plain orange cube!)
    addBox(pod, 10.5, 11.5, 13.4, 16, 2.0, pz, mats.hullDark);
    addBox(pod, 6.2, 7.6, 10.2, 22.0, 1.5, pz, mats.hullPrimary, 0, 0, -0.18);
    addBox(pod, 2.6, 11.8, 13.8, 12.5, 2.0, pz, mats.hullOrange);
    addBox(pod, 1.4, 2.6, 7.2, 24.8, 1.6, pz, mats.voidDark);
    addBox(pod, 12, 11.0, 13.0, -101, 2.0, pz, mats.hullDark);

    // Recessed lit Hangar / Docking Bay opening along outboard face
    addBox(pod, 46, 7.6, 2.4, -36, 2.0, side * 44.4, mats.voidDark);
    const glowG = new THREE.BoxGeometry(42, 4.8, 0.6);
    stampShipX(glowG, -36);
    const glowM = new THREE.Mesh(glowG, mats.hangarGlow);
    glowM.position.set(-36, 1.4, side * 43.3);
    pod.add(glowM);
    animRefs.hangarLights.push(glowM);

    // Hangar landing guide chevron frames
    for (let x = -54; x <= -18; x += 12) {
      addBox(pod, 1.0, 8.2, 1.2, x, 2.0, side * 45.2, mats.industrialYellow);
    }
    // Forward & aft nacelle cryo/docking collar rings
    addCyl(pod, 4.6, 4.6, 2.0, 16, 12, 2.0, pz, mats.frameSteel, 0, 0, Math.PI / 2);

    // Heavy armored coolant pipes running from nacelle aft into reactor manifold
    addCyl(pod, 1.35, 1.35, 58, 12, -124, 5.2, side * 34.0, mats.rawMetal, 0, 0, Math.PI / 2);
    addCyl(pod, 1.1, 1.1, 58, 12, -124, -1.8, side * 34.0, mats.copper, 0, 0, Math.PI / 2);

    group.add(pod);
  }

  // --- 7. DEPLOYABLE HEAT-REJECTION RADIATOR WING ARRAYS (x = -126 .. -62) ---
  // Kept sleekly inside y <= 46, |z| <= 53 so hull silhouettes read razor-sharp!
  const radSpecs = [
    { side: 1,  up: 1,  x: -96, baseY: 22.0, baseZ: 14.5, roll: -0.62, len: 30.0, chord: 22.0 },
    { side: -1, up: 1,  x: -96, baseY: 22.0, baseZ: -14.5, roll: 0.62, len: 30.0, chord: 22.0 },
    { side: 1,  up: -1, x: -96, baseY: -18.5, baseZ: 15.0, roll: -2.42, len: 24.0, chord: 18.0 },
    { side: -1, up: -1, x: -96, baseY: -18.5, baseZ: -15.0, roll: 2.42, len: 24.0, chord: 18.0 },
  ];
  for (const r of radSpecs) {
    const boom = new THREE.Group();
    boom.position.set(r.x, r.baseY, r.baseZ);
    boom.rotation.x = r.roll;
    // Armored hinge mount
    addBox(boom, r.chord + 4, 2.8, 3.8, 0, 1.0, 0, mats.hullDark);
    // Double radiator fin blades with structural trusses
    addBox(boom, r.chord, r.len, 0.75, 0, r.len * 0.5 + 2.0, 0, mats.radiator);
    addBox(boom, r.chord * 0.85, r.len * 0.42, 0.6, -r.chord * 0.95, r.len * 0.3 + 2.0, 0, mats.radiator);
    // Structural spine edge rails
    addBox(boom, 1.4, r.len + 2, 1.3, r.chord * 0.5, r.len * 0.5 + 2.0, 0, mats.hullDark);
    addBox(boom, 1.4, r.len + 2, 1.3, -r.chord * 0.5, r.len * 0.5 + 2.0, 0, mats.hullDark);
    group.add(boom);
  }

  // --- 8. AFT REACTOR CONTAINMENT RINGS, LOUVERS & DORSAL TAILFIN ---
  for (const rx of [-164, -184, -206, -228]) {
    // Form-fitting dark recessed magnetic containment collar wrapping the loft cleanly!
    const collar = new THREE.Mesh(
      buildHullCollarGeometry(AFT_STATIONS, rx - 2.6, rx + 2.6, 0.35, 14),
      mats.voidDark
    );
    group.add(collar);

    for (const side of [1, -1]) {
      const f = sampleHullFace(AFT_STATIONS, rx, side > 0 ? 3 : 8, 0.5);
      const slit = new THREE.Mesh(
        stampShipX(new THREE.BoxGeometry(2.2, 20.0, 0.9), rx),
        mats.reactorRing
      );
      slit.position.copy(f.pos).addScaledVector(f.normal, 0.62);
      group.add(slit);
      animRefs.reactorRings.push(slit);

      // Armored heat-exchanger louver ribs framing the glowing reactor core slit
      for (let ly = -10; ly <= 10; ly += 3.3) {
        addBox(group, 6.8, 0.85, 1.8, rx, f.pos.y + ly, f.pos.z + side * 0.95, mats.hullDark);
      }
    }
  }

  // Dorsal & ventral aft armored stabilizer fins framing the stern silhouette
  const finShape = new THREE.Shape();
  finShape.moveTo(-162, 28);
  finShape.lineTo(-228, 46);
  finShape.lineTo(-252, 46);
  finShape.lineTo(-258, 26);
  finShape.closePath();
  const finGeom = new THREE.ExtrudeGeometry(finShape, {
    depth: 5.2,
    bevelEnabled: true,
    bevelSize: 0.6,
    bevelThickness: 0.6,
    bevelSegments: 2,
  });
  finGeom.translate(0, 0, -2.6);
  stampShipX(finGeom, 0);
  const dorsalFin = new THREE.Mesh(finGeom, mats.hullDark);
  dorsalFin.castShadow = true;
  dorsalFin.receiveShadow = true;
  group.add(dorsalFin);
  addBox(group, 24, 1.5, 6.4, -240, 46.8, 0, mats.hullOrange);
  // Crisp structural stiffener ribs tucked strictly inside tailfin slope
  for (const [fx, fh, fy] of [
    [-228, 13.5, 36.8],
    [-240, 16.0, 36.8],
    [-250, 15.0, 36.5],
  ]) {
    addBox(group, 2.0, fh, 6.2, fx, fy, 0, mats.frameSteel);
  }

  // Ventral aft spine fin
  addBox(group, 64, 10.5, 4.8, -214, -27.5, 0, mats.hullDark, 0, 0, -0.14);

  // --- 9. RECESSED CLAMP / DRYDOCK HARDPOINT PADS (matching documented yard coordinates) ---
  for (const hx of [138, 12, -162]) {
    for (const side of [1, -1]) {
      const hy = hx === 12 ? 1.5 : -2.0;
      const hz = side * (hx === 12 ? 44.5 : 43.4);
      addBox(group, 11.0, 9.0, 2.6, hx, hy, hz, mats.industrialYellow);
      addBox(group, 7.2, 5.2, 3.4, hx, hy, hz + side * 0.4, mats.frameSteel);
    }
  }

  // Forward & midship deck window banks (skip FIRST LIGHT broadside decal x=66..152!)
  for (let i = 0; i < 6; i++) {
    const wx = 56 + i * 21;
    if (wx >= 62 && wx <= 152) continue;
    for (const side of [1, -1]) {
      const f = sampleHullFace(FORWARD_STATIONS, wx, side > 0 ? 3 : 8, 0.24);
      if (wx < 158) {
        const strip = new THREE.Mesh(
          stampShipX(new THREE.BoxGeometry(14.0, 2.6, 0.45), wx),
          mats.windowGlass
        );
        strip.position.copy(f.pos).addScaledVector(f.normal, 0.28);
        const up = new THREE.Vector3().crossVectors(f.normal, f.tangentX).normalize();
        if (up.y < 0) up.negate();
        const right = new THREE.Vector3().crossVectors(up, f.normal).normalize();
        strip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, f.normal));
        group.add(strip);
      }
    }
  }
  // Aft engineering deck window banks
  for (const wx of [-158, -182, -214]) {
    for (const side of [1, -1]) {
      const f = sampleHullFace(AFT_STATIONS, wx, side > 0 ? 3 : 8, 0.28);
      const strip = new THREE.Mesh(
        stampShipX(new THREE.BoxGeometry(14.0, 3.2, 0.45), wx),
        mats.windowGlass
      );
      strip.position.copy(f.pos).addScaledVector(f.normal, 0.28);
      const up = new THREE.Vector3().crossVectors(f.normal, f.tangentX).normalize();
      if (up.y < 0) up.negate();
      const right = new THREE.Vector3().crossVectors(up, f.normal).normalize();
      strip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, f.normal));
      group.add(strip);
    }
  }

  // Silence unused rng lint cleanly while keeping room for deterministic variation
  void rng;

  return { group, animRefs };
}
