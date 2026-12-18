import * as THREE from 'three';
import {
  buildAnchorChain,
  buildEncrustations,
  buildAlgaeRibbons,
  buildRockFooting
} from './shared_props.js';

// Early-20th-century Dreadnought Battleship bow cross-section (z = -34 sheared break .. +38 razor clipper prow)
function dreadSection(u) {
  // u = 0 -> sheared midship break (z=-34), u = 1 -> sharp overhanging clipper prow (z=+38)
  const z = -34.0 + u * 72.0;
  let halfBeam;
  if (u < 0.38) {
    halfBeam = 10.6 - (0.38 - u) * 0.6;
  } else {
    const f = (u - 0.38) / 0.62;
    halfBeam = 10.6 * Math.pow(Math.max(0.0, 1 - Math.pow(f, 1.38)), 0.85);
  }
  // Classic slight sheer curving boldly upward toward the soaring ram bow
  const keelY = u > 0.72 ? Math.pow((u - 0.72) / 0.28, 1.65) * 6.8 : 0.0;
  const deckY = 12.2 + Math.pow(Math.max(0, u - 0.3), 1.45) * 8.2;
  // Clipper bow flare: top deck pushes further forward (+Z) near stem!
  return { z, halfBeam, keelY, deckY };
}

function dreadHullPoint(u, s, side) {
  const { z, halfBeam, keelY, deckY } = dreadSection(u);
  const h = deckY - keelY;
  // Slight flared bow above waterline, flat slab armored flanks midships, rounded torpedo bulge below
  let wFactor;
  if (s < 0.32) {
    wFactor = Math.sin((s / 0.32) * Math.PI * 0.5) * 0.96;
  } else if (s < 0.68) {
    // Anti-torpedo armor belt bulge
    wFactor = 0.96 + Math.sin(((s - 0.32) / 0.36) * Math.PI) * 0.08;
  } else {
    // Flaring dramatically near bow!
    const flare = Math.max(0, (u - 0.55) / 0.45) * 0.42;
    wFactor = 0.96 + Math.pow((s - 0.68) / 0.32, 1.3) * flare;
  }
  const zFlare = u > 0.78 ? Math.pow((u - 0.78) / 0.22, 1.5) * s * 5.8 : 0;
  const y = keelY + s * h;
  const x = side * halfBeam * wFactor;
  return new THREE.Vector3(x, y, z + zFlare);
}

function buildDreadHullSide(side, uSegs = 40, sSegs = 12) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const stride = sSegs + 1;

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    for (let is = 0; is <= sSegs; is++) {
      const s = is / sSegs;
      const p = dreadHullPoint(u, s, side);
      // Brutally jagged ripped aft tear along u = 0!
      if (iu === 0) {
        p.z -= Math.sin(s * 17.0 + side * 2.1) * 4.2 + Math.cos(s * 9.0) * 2.8;
        p.x += side * Math.sin(s * 13.0) * 1.1;
      } else if (iu === 1) {
        p.z -= Math.sin(s * 17.0 + side * 2.1) * 1.4;
      }
      positions.push(p.x, p.y, p.z);
      uvs.push(u * 4.5, s * 1.6);
    }
  }
  for (let iu = 0; iu < uSegs; iu++) {
    for (let is = 0; is < sSegs; is++) {
      const a = iu * stride + is;
      const b = a + 1;
      const c = (iu + 1) * stride + is;
      const d = c + 1;
      if (side > 0) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildDreadDeck(uSegs = 28) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    const pL = dreadHullPoint(u, 1.0, -1);
    const pR = dreadHullPoint(u, 1.0, 1);
    const zMid = 0.5 * (pL.z + pR.z);
    const yMid = 0.5 * (pL.y + pR.y) + 0.35; // cambered armored deck
    if (iu === 0) {
      pL.z -= 2.8;
      pR.z -= 1.2;
    }
    positions.push(pL.x * 0.98, pL.y, pL.z, 0, yMid, zMid, pR.x * 0.98, pR.y, pR.z);
    uvs.push(0, u * 4.0, 0.5, u * 4.0, 1, u * 4.0);
  }
  for (let iu = 0; iu < uSegs; iu++) {
    const a = iu * 3, b = a + 1, c = a + 2, d = a + 3, e = a + 4, f = a + 5;
    indices.push(a, d, b, b, d, e, b, e, c, c, e, f);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Twin/Triple 14-inch stepped naval gun turret with armored barbette, rangefinder ears, blast bags, hollow bore barrels
function buildGunTurret(mats, barrelCount = 2, brokenBarrelIdx = -1) {
  const g = new THREE.Group();

  // Sloped armored turret house
  const shape = new THREE.Shape();
  shape.moveTo(-4.1, -3.6);
  shape.lineTo(4.1, -3.6);
  shape.lineTo(4.8, 0.2);
  shape.lineTo(3.5, 4.4);
  shape.lineTo(-3.5, 4.4);
  shape.lineTo(-4.8, 0.2);
  shape.closePath();
  const houseGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 3.1,
    bevelEnabled: true,
    bevelThickness: 0.42,
    bevelSize: 0.35,
    bevelSegments: 2
  });
  houseGeo.rotateX(Math.PI * 0.5);
  houseGeo.translate(0, 3.2, 0);
  const house = new THREE.Mesh(houseGeo, mats.dreadSteelMat);
  house.castShadow = true;
  house.receiveShadow = true;
  g.add(house);

  // Optical rangefinder ears jutting from turret flanks
  const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 11.4, 10), mats.dreadDarkMat);
  ear.rotation.z = Math.PI * 0.5;
  ear.position.set(0, 2.3, -1.6);
  g.add(ear);

  // Roof observation hoods & hatch covers
  for (const hx of [-2.0, 2.0]) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 1.55), mats.dreadDarkMat);
    hood.position.set(hx, 3.7, -0.8);
    g.add(hood);
  }
  const topHatch = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.38, 12), mats.rustIronMat);
  topHatch.position.set(0, 3.62, -2.5);
  g.add(topHatch);

  // Giant stepped 14-inch naval gun barrels
  const xs = barrelCount === 3 ? [-2.1, 0, 2.1] : [-1.55, 1.55];
  xs.forEach((bx, idx) => {
    const isBroken = idx === brokenBarrelIdx;
    const len = isBroken ? 8.2 : 16.4;
    const pts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.82, 0),
      new THREE.Vector2(0.76, 3.6),
      new THREE.Vector2(0.68, 3.85),
      new THREE.Vector2(0.62, 7.6),
      new THREE.Vector2(0.54, 7.85),
      new THREE.Vector2(0.49, len - 0.8),
      new THREE.Vector2(isBroken ? 0.44 : 0.56, len),
      new THREE.Vector2(0.29, len),
      new THREE.Vector2(0.28, len - 1.5)
    ];
    const bGeo = new THREE.LatheGeometry(pts, 14);
    bGeo.rotateX(Math.PI * 0.5);
    const barrel = new THREE.Mesh(bGeo, isBroken ? mats.rustIronMat : mats.dreadDarkMat);
    barrel.position.set(bx, 1.65, 3.6);
    barrel.rotation.x = isBroken ? 0.14 : -0.14 - idx * 0.04;
    barrel.rotation.z = isBroken ? 0.08 : 0;
    barrel.castShadow = true;
    g.add(barrel);

    // Canvas-and-iron blast bag collar at turret face
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), mats.rustIronMat);
    bag.scale.set(1.0, 0.92, 1.35);
    bag.position.set(bx, 1.65, 3.85);
    g.add(bag);
  });

  return g;
}

// Stockless Hall bower anchor half-wedged out of hawsepipe
function buildStocklessAnchor(scale, mats) {
  const g = new THREE.Group();
  const s = scale;
  const crown = new THREE.Mesh(new THREE.BoxGeometry(2.8 * s, 0.9 * s, 1.2 * s), mats.rustIronMat);
  g.add(crown);
  for (const side of [-1, 1]) {
    const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.58 * s, 3.2 * s, 4), mats.rustIronMat);
    fluke.position.set(side * 0.95 * s, 1.5 * s, 0.1 * s);
    fluke.rotation.z = side * -0.18;
    fluke.rotation.x = 0.25;
    g.add(fluke);
  }
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.42 * s, 4.2 * s, 8), mats.rustIronMat);
  shank.position.set(0, 2.2 * s, 0);
  g.add(shank);
  return g;
}

export function buildDreadnoughtBow(mats, rng) {
  const root = new THREE.Group();
  root.name = 'hero_dreadnought_bow';

  // --- 1. Towering riveted steel hull halves + razor clipper stempost ---
  const portHull = new THREE.Mesh(buildDreadHullSide(-1, 42, 12), mats.dreadSteelMat);
  const stbdHull = new THREE.Mesh(buildDreadHullSide(1, 42, 12), mats.dreadSteelMat);
  portHull.castShadow = portHull.receiveShadow = true;
  stbdHull.castShadow = stbdHull.receiveShadow = true;
  root.add(portHull, stbdHull);

  // Solid armored deck surface
  const deck = new THREE.Mesh(buildDreadDeck(28), mats.dreadDeckMat);
  deck.receiveShadow = true;
  root.add(deck);

  // Razor-sharp clipper stem blade reinforcing prow
  const stemPts = [
    new THREE.Vector3(0, 0.0, 17.5),
    new THREE.Vector3(0, 4.2, 30.5),
    new THREE.Vector3(0, 11.5, 38.6),
    new THREE.Vector3(0, 20.6, 44.2)
  ];
  const stem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stemPts), 22, 0.48, 6, false), mats.dreadDarkMat);
  stem.scale.set(0.65, 1.0, 1.0);
  root.add(stem);

  // Prominent armored belt ledge running midships
  for (const side of [-1, 1]) {
    const beltPts = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18 * 0.85;
      const p = dreadHullPoint(u, 0.56, side);
      p.x += side * 0.22;
      beltPts.push(p);
    }
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beltPts), 20, 0.34, 6, false), mats.dreadDarkMat));
  }

  // --- 2. Brutally sheared aft interior ribs, lattice deck girders, ripped hull curls & sagging cables ---
  const breakGroup = new THREE.Group();
  for (const dy of [3.4, 7.6, 11.4]) {
    for (let bz = -34.2; bz <= -23.5; bz += 3.5) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.42, 0.55), mats.dreadDarkMat);
      truss.position.set(0, dy, bz + (rng() - 0.5) * 0.6);
      truss.rotation.z = (rng() - 0.5) * 0.08;
      breakGroup.add(truss);
    }
  }
  // Vertical heavy steel I-beam bulkhead frames exposed at sheared opening
  for (let bx = -9.0; bx <= 9.0; bx += 2.6) {
    const beamH = 11.6 + (rng() - 0.5) * 2.4;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.42, beamH, 0.72), mats.rustIronMat);
    beam.position.set(bx, beamH * 0.5, -33.6 - rng() * 2.4);
    beam.rotation.z = (rng() - 0.5) * 0.16;
    beam.rotation.x = (rng() - 0.5) * 0.22;
    breakGroup.add(beam);
  }
  // Sagging broken hydraulic pipes & electrical conduits dangling inside ripped cross-section
  for (let p = 0; p < 6; p++) {
    const px = -7.0 + p * 2.8;
    const py = 5.5 + rng() * 5.2;
    const pCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px, py, -26.5),
      new THREE.Vector3(px + (rng() - 0.5) * 1.6, py - 2.2, -32.2),
      new THREE.Vector3(px + (rng() - 0.5) * 2.2, Math.max(0.6, py - 5.8), -34.8 - rng() * 1.8)
    ]);
    breakGroup.add(new THREE.Mesh(new THREE.TubeGeometry(pCurve, 12, 0.14 + rng() * 0.08, 6, false), mats.rustIronMat));
  }
  // Ripped, curled-back steel hull plate shards hanging off the break
  for (let s = 0; s < 10; s++) {
    const side = s % 2 === 0 ? -1 : 1;
    const shard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.6 + rng() * 3.6, 3.8 + rng() * 4.2), mats.dreadSteelMat);
    shard.position.set(side * (9.5 + rng() * 1.2), 2.5 + rng() * 9.2, -34.0 - rng() * 3.0);
    shard.rotation.set((rng() - 0.5) * 0.4, side * (0.28 + rng() * 0.55), (rng() - 0.5) * 0.35);
    breakGroup.add(shard);
  }
  root.add(breakGroup);

  // --- 3. Brass-rimmed portholes running down both flanks (InstancedMesh) ---
  const phPositions = [];
  for (const side of [-1, 1]) {
    for (const sLvl of [0.80, 0.66]) {
      for (let u = 0.08; u <= 0.78; u += 0.055) {
        const p = dreadHullPoint(u, sLvl, side);
        phPositions.push({ p, side, glow: rng() > 0.90 });
      }
    }
  }
  const phGeo = new THREE.TorusGeometry(0.36, 0.08, 6, 12);
  const phRimMesh = new THREE.InstancedMesh(phGeo, mats.bronzeMat, phPositions.length);
  const phGlassMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.32, 10), mats.ironMat, phPositions.length);
  const dummy = new THREE.Object3D();
  phPositions.forEach((item, i) => {
    dummy.position.copy(item.p).add(new THREE.Vector3(item.side * 0.14, 0, 0));
    dummy.rotation.set(0, item.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    phRimMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.add(new THREE.Vector3(item.side * -0.02, 0, 0));
    dummy.updateMatrix();
    phGlassMesh.setMatrixAt(i, dummy.matrix);
  });
  phRimMesh.instanceMatrix.needsUpdate = true;
  phGlassMesh.instanceMatrix.needsUpdate = true;
  root.add(phRimMesh, phGlassMesh);

  // --- 4. Twin Superfiring Armored Gun Turrets (Turret A + Turret B!) ---
  const barbetteA = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 2.2, 18), mats.dreadDarkMat);
  barbetteA.position.set(0, 14.3, 14.8);
  root.add(barbetteA);
  const turretA = buildGunTurret(mats, 2, -1);
  turretA.position.set(0, 15.2, 14.8);
  turretA.rotation.y = 0.42; // aimed menacingly outward across the glass tunnel!
  root.add(turretA);

  const barbetteB = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.8, 6.2, 18), mats.dreadDarkMat);
  barbetteB.position.set(0, 15.8, 2.8);
  root.add(barbetteB);
  const turretB = buildGunTurret(mats, 2, 1); // 1 barrel dramatically snapped off!
  turretB.position.set(0, 18.8, 2.8);
  turretB.rotation.y = -0.34;
  root.add(turretB);

  // --- 5. Shattered Bridge Superstructure, Pagoda Wings, Tripod Foremast & Split Funnel ---
  const superGroup = new THREE.Group();
  superGroup.position.set(0, 12.6, -12.5);

  // Armored lower superstructure casemate box
  const casemate = new THREE.Mesh(new THREE.BoxGeometry(12.2, 5.2, 16.5), mats.dreadSteelMat);
  casemate.position.set(0, 2.6, -1.5);
  casemate.castShadow = true;
  superGroup.add(casemate);

  // Heavy cylindrical armored conning tower
  const conning = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.5, 8.2, 14), mats.dreadDarkMat);
  conning.position.set(0, 7.6, 4.2);
  conning.castShadow = true;
  superGroup.add(conning);

  // Multi-tiered cantilevered bridge wings with hollow window frame bays
  const bridgeTier = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.8, 5.2), mats.dreadSteelMat);
  bridgeTier.position.set(0, 10.6, 3.8);
  bridgeTier.rotation.z = -0.06; // subtle battle-damaged sag!
  superGroup.add(bridgeTier);
  const pilotRoof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.5, 4.8), mats.dreadDarkMat);
  pilotRoof.position.set(0, 13.4, 3.5);
  pilotRoof.rotation.set(0.08, 0.04, -0.14);
  superGroup.add(pilotRoof);
  // Dark glassless pilothouse window bays
  for (let wx = -3.2; wx <= 3.2; wx += 1.6) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.25), mats.ironMat);
    win.position.set(wx, 12.5, 5.6);
    superGroup.add(win);
  }

  // Iconic tilting Tripod Foremast rising high into sunlit cyan water!
  const mastGroup = new THREE.Group();
  mastGroup.position.set(0, 12.2, -1.8);
  mastGroup.rotation.set(-0.08, 0, -0.12);
  const legSpecs = [
    [0, 1.8], [-2.9, -2.4], [2.9, -2.4]
  ];
  const upVec = new THREE.Vector3(0, 1, 0);
  const apex = new THREE.Vector3(0, 18.2, 0.5);
  for (const [lx, lz] of legSpecs) {
    const start = new THREE.Vector3(lx, -2.0, lz);
    const dir = apex.clone().sub(start);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, dir.length(), 8), mats.dreadDarkMat);
    leg.position.copy(start.clone().lerp(apex, 0.5));
    leg.quaternion.setFromUnitVectors(upVec, dir.clone().normalize());
    leg.castShadow = true;
    mastGroup.add(leg);
  }
  // Armored spotting top / fire-control director hood
  const spotFloor = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.4, 2.2, 10), mats.dreadSteelMat);
  spotFloor.position.copy(apex).add(new THREE.Vector3(0, 0.4, 0));
  mastGroup.add(spotFloor);
  const upperPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 8.8, 8), mats.rustIronMat);
  upperPole.position.copy(apex).add(new THREE.Vector3(0.4, 5.4, 0));
  upperPole.rotation.z = -0.14;
  mastGroup.add(upperPole);
  const signalYard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 13.8, 8), mats.rustIronMat);
  signalYard.rotation.z = Math.PI * 0.5 + 0.18;
  signalYard.position.copy(apex).add(new THREE.Vector3(0, 4.6, 0.2));
  mastGroup.add(signalYard);
  superGroup.add(mastGroup);

  // Split raked armored funnel / smokestack exposing internal boiler flues
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 10.6, 16, 1, true), mats.dreadSteelMat);
  funnel.scale.set(0.85, 1.0, 1.38);
  funnel.position.set(0, 9.6, -7.8);
  funnel.rotation.x = -0.16;
  superGroup.add(funnel);
  for (const ry of [6.8, 9.2, 11.8]) {
    const fBand = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.16, 6, 16), mats.rustIronMat);
    fBand.scale.set(0.85, 1.38, 1.0);
    fBand.rotation.x = Math.PI * 0.5 - 0.16;
    fBand.position.set(0, ry, -7.8 - (ry - 9.6) * 0.16);
    superGroup.add(fBand);
  }
  for (let fx = -0.9; fx <= 0.9; fx += 0.9) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 9.8, 8), mats.rustIronMat);
    pipe.position.set(fx, 8.8, -7.8);
    pipe.rotation.x = -0.16 + (rng() - 0.5) * 0.08;
    superGroup.add(pipe);
  }
  root.add(superGroup);

  // --- 6. Foredeck details: breakwater V-wall, capstans, bollards, lifeboat davits, railings ---
  for (const side of [-1, 1]) {
    const bw = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.65, 0.42), mats.dreadDarkMat);
    bw.position.set(side * 2.5, 16.5, 22.8);
    bw.rotation.y = side * -0.45;
    root.add(bw);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 1.4, 12), mats.rustIronMat);
    cap.position.set(side * 2.6, 17.6, 28.4);
    root.add(cap);
    // Curved steel lifeboat davits dangling along midship gunwale
    for (const dz of [-15.0, -7.5]) {
      const dCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 9.8, 12.6, dz),
        new THREE.Vector3(side * 10.6, 16.2, dz),
        new THREE.Vector3(side * 12.2, 16.8, dz + 0.6)
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(dCurve, 12, 0.18, 6, false), mats.rustIronMat));
    }
  }
  // Hawsepipe steel bolsters on overhanging bow cheeks
  for (const side of [-1, 1]) {
    const hawse = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.28, 8, 14), mats.dreadDarkMat);
    hawse.position.set(side * 3.2, 15.8, 34.4);
    hawse.rotation.y = side * 0.72;
    root.add(hawse);
  }

  // --- 7. Colossal Hanging Anchor Chain & Stockless Hall Bower Anchor ---
  const anchorSwingGroup = new THREE.Group();
  const chainStart = new THREE.Vector3(3.6, 15.2, 34.8);
  const chainEnd = new THREE.Vector3(5.4, -10.8, 33.8);
  const giantChain = buildAnchorChain(chainStart, chainEnd, new THREE.Vector3(1.1, -0.5, 1.8), 1.08, mats.rustIronMat);
  anchorSwingGroup.add(giantChain.mesh);
  // Half-wedged giant stockless anchor clinging to port hawsepipe!
  const portAnchor = buildStocklessAnchor(1.45, mats);
  portAnchor.position.set(-4.1, 12.2, 34.6);
  portAnchor.rotation.set(0.12, -0.55, 0.14);
  anchorSwingGroup.add(portAnchor);
  root.add(anchorSwingGroup);

  // --- 8. Grounded karst limestone pedestal tucked beneath sheared hull belly ---
  const footA = buildRockFooting(9.4, 8.2, 14.5, mats.rockMat, rng);
  footA.position.set(-2.6, -6.4, -18.5);
  root.add(footA);
  const footB = buildRockFooting(6.6, 7.2, 8.8, mats.rockMat, rng);
  footB.position.set(-3.2, -7.6, 3.0);
  root.add(footB);

  // --- 9. Subtle Realistic Barnacle / Patina Encrustation & Long Streaming Algae Ribbons ---
  const encrust = [];
  for (let i = 0; i < 160; i++) {
    const u = 0.04 + rng() * 0.92;
    const s = 0.08 + rng() * 0.62; // keep upper riveted armor & portholes cleanly legible!
    const side = rng() > 0.35 ? 1 : -1;
    const p = dreadHullPoint(u, s, side);
    const n = new THREE.Vector3(side * 0.9, (s - 0.5) * 0.3, 0).normalize();
    encrust.push({ pos: p, normal: n, scale: 0.45 + rng() * 0.72, kind: rng() < 0.72 ? 'barnacle' : rng() < 0.90 ? 'shelf' : 'coral' });
  }
  // Light coral & barnacle accents on turret edges
  for (let i = 0; i < 18; i++) {
    encrust.push({
      pos: new THREE.Vector3((rng() - 0.5) * 7.5, 19.0 + rng() * 2.8, -4 + rng() * 19),
      normal: new THREE.Vector3(0, 1, 0),
      scale: 0.42 + rng() * 0.52,
      kind: rng() > 0.5 ? 'barnacle' : 'coral'
    });
  }
  root.add(buildEncrustations(encrust, mats, rng));

  const algae = [];
  // Trailing off overhanging prow, turret barrels, bridge wings, mast yardarms & sheared stern!
  for (let i = 0; i < 65; i++) {
    const u = rng() * 0.96;
    const s = 0.25 + rng() * 0.72;
    const side = rng() > 0.4 ? 1 : -1;
    const p = dreadHullPoint(u, s, side);
    algae.push({ pos: p, length: 3.2 + rng() * 6.5, width: 0.5 + rng() * 0.55, phase: rng() * Math.PI * 2 });
  }
  for (const [ax, ay, az] of [
    [6.8, 17.5, 25.0], [-4.2, 21.8, 14.0], [5.5, 23.0, -8.5], [-5.2, 23.2, -8.5], [3.5, 34.0, -13.5], [0, 19.5, 42.5]
  ]) {
    for (let k = 0; k < 4; k++) {
      algae.push({
        pos: new THREE.Vector3(ax + (rng() - 0.5) * 3.2, ay, az + (rng() - 0.5) * 2.4),
        length: 4.5 + rng() * 6.2,
        width: 0.55 + rng() * 0.42,
        phase: rng() * Math.PI * 2
      });
    }
  }
  root.add(buildAlgaeRibbons(algae, mats.algaeMat, rng));

  const focus = new THREE.Object3D();
  focus.position.set(0, 16.0, 10.0);
  root.add(focus);

  return { root, focus, anchorSwingGroup };
}
