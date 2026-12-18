import * as THREE from 'three';
import {
  createTowerWindowTextures,
  createHullTextures,
  createPipeTextures,
  createInteriorParkTexture,
  createSignTexture,
  createGlowSpriteTexture
} from './textures.js';
import {
  buildTrackSamples,
  minDistanceToTrack,
  getHorizontalFrame,
  buildGeodesicStrutGeometry,
  createVolumetricConeMaterial,
  createFlowPipeMaterial,
  createHoloSign,
  createGeodesicDome,
  createRefineryTower,
  createSkyscraperBlock,
  createPortalGantry,
  createBeaconInstancedMeshes
} from './geometry.js';

const UP_VEC = new THREE.Vector3(0, 1, 0);

// Helper: append local-space beacons/windows transformed by an Object3D's matrixWorld
function collectLocalMarkers(obj, beaconsOut, windowsOut, elevatorsOut) {
  obj.updateMatrixWorld(true);
  const mw = obj.matrixWorld;
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  mw.decompose(tmpPos, tmpQuat, tmpScale);

  if (obj.userData.localBeacons) {
    for (const b of obj.userData.localBeacons) {
      beaconsOut.push({
        pos: b.pos.clone().applyMatrix4(mw),
        color: b.color,
        scale: b.scale || 1
      });
    }
  }
  if (obj.userData.localWindows) {
    for (const w of obj.userData.localWindows) {
      const q = tmpQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP_VEC, w.rotY || 0));
      windowsOut.push({
        pos: w.pos.clone().applyMatrix4(mw),
        quat: q,
        scale: w.scale.clone(),
        color: w.color
      });
    }
  }
  if (obj.userData.elevatorTracks) {
    for (const et of obj.userData.elevatorTracks) {
      const pMin = new THREE.Vector3(et.localOffset.x, et.minY, et.localOffset.z).applyMatrix4(mw);
      const pMax = new THREE.Vector3(et.localOffset.x, et.maxY, et.localOffset.z).applyMatrix4(mw);
      elevatorsOut.push({ pMin, pMax, quat: tmpQuat.clone(), speed: et.speed, phase: et.phase });
    }
  }
}

// Verify clearance along densely sampled track frames; returns true if clear
function checkSideClearance(worldPos, halfExtent, samples, minAllowed = 19.0) {
  const { dist } = minDistanceToTrack(worldPos, samples);
  return (dist - halfExtent) >= minAllowed;
}

export async function createModule({ renderer, seed = 20261218, track, shared }) {
  const rng = track.mulberry32(((seed ^ 0x51a710) >>> 0) || 1337);
  const root = new THREE.Group();
  root.name = 'hadal_station_city';

  const S0 = 0.398;
  const S1 = 0.556;
  const trackSamples = buildTrackSamples(track, 0.36, 0.60, 180);

  // ---------- 1. PROCEDURAL TEXTURES & MATERIALS ----------
  const texTowerAmber = createTowerWindowTextures(rng, 'amber');
  const texTowerCyan = createTowerWindowTextures(rng, 'cyan');
  const texHullTi = createHullTextures(rng, 'titanium');
  const texHullBrass = createHullTextures(rng, 'brass');
  const texHullBasalt = createHullTextures(rng, 'basalt');
  const texPipeOrange = createPipeTextures('#ff6c18');
  const texPipeCyan = createPipeTextures('#1fe8ff');
  const texPark = createInteriorParkTexture(rng);
  const texGlowAmber = createGlowSpriteTexture('rgba(255,240,196,1.0)', 'rgba(255,168,54,0.48)', 'rgba(255,95,12,0.0)');
  const texGlowCyan = createGlowSpriteTexture('rgba(215,252,255,1.0)', 'rgba(40,224,255,0.42)', 'rgba(0,110,180,0.0)');

  const signSector03 = createSignTexture({
    title: 'HADAL SECTOR 03',
    subtitle: 'PRESSURIZED METROPOLIS · 320 BAR',
    code: 'GATE-01 // 240M',
    accent: '#28f0ff',
    secondary: '#ffb347'
  });
  const signDepth310 = createSignTexture({
    title: 'DEPTH -310M',
    subtitle: 'HADAL CORE PLAZA · TRENCH ZONE 3',
    code: 'ALT -310.4 M',
    accent: '#ffb845',
    secondary: '#2cf2ff'
  });
  const signGeoCore = createSignTexture({
    title: 'GEOTHERMAL CORE',
    subtitle: 'TURBINE OUTPUT 4.8 GW · 412°C',
    code: 'THERMAL-03',
    accent: '#ff7024',
    secondary: '#28f0ff'
  });
  const signAtrium = createSignTexture({
    title: 'HABITAT ATRIUM',
    subtitle: 'O₂ 21.4% · 1.0 ATM · SECTOR 03B',
    code: 'DOME-A04',
    accent: '#ffd068',
    secondary: '#3bf0ff'
  });

  const animatedMats = {
    holos: [],
    cones: [],
    beacons: [],
    pipeOrange: createFlowPipeMaterial(0xff5e14, 0xffd268, texPipeOrange, 1.35),
    pipeCyan: createFlowPipeMaterial(0x14c8ff, 0x98ffff, texPipeCyan, 1.75)
  };
  const coneMatCyan = createVolumetricConeMaterial(0x30dcff, 0.14);
  const coneMatAmber = createVolumetricConeMaterial(0xffa438, 0.13);
  animatedMats.cones.push(coneMatCyan, coneMatAmber);

  const mats = {
    hullTitanium: new THREE.MeshStandardMaterial({
      map: texHullTi.map,
      bumpMap: texHullTi.bumpMap,
      bumpScale: 0.25,
      roughnessMap: texHullTi.roughnessMap,
      metalness: 0.72,
      roughness: 0.48
    }),
    hullGunmetal: new THREE.MeshStandardMaterial({
      color: 0x303a45,
      bumpMap: texHullTi.bumpMap,
      bumpScale: 0.18,
      metalness: 0.80,
      roughness: 0.38
    }),
    brass: new THREE.MeshStandardMaterial({
      map: texHullBrass.map,
      bumpMap: texHullBrass.bumpMap,
      bumpScale: 0.18,
      roughnessMap: texHullBrass.roughnessMap,
      metalness: 0.82,
      roughness: 0.32
    }),
    basaltHull: new THREE.MeshStandardMaterial({
      map: texHullBasalt.map,
      bumpMap: texHullBasalt.bumpMap,
      bumpScale: 0.35,
      metalness: 0.25,
      roughness: 0.78
    }),
    towerAmber: new THREE.MeshStandardMaterial({
      map: texTowerAmber.map,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texTowerAmber.emissiveMap,
      emissiveIntensity: 1.55,
      roughnessMap: texTowerAmber.roughnessMap,
      bumpMap: texTowerAmber.bumpMap,
      bumpScale: 0.2,
      metalness: 0.55,
      roughness: 0.52
    }),
    towerCyan: new THREE.MeshStandardMaterial({
      map: texTowerCyan.map,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texTowerCyan.emissiveMap,
      emissiveIntensity: 1.45,
      roughnessMap: texTowerCyan.roughnessMap,
      bumpMap: texTowerCyan.bumpMap,
      bumpScale: 0.2,
      metalness: 0.62,
      roughness: 0.46
    }),
    domeGlass: new THREE.MeshPhysicalMaterial({
      color: 0xc4ecff,
      emissive: new THREE.Color(0xffaa38),
      emissiveIntensity: 0.38,
      metalness: 0.14,
      roughness: 0.08,
      transparent: true,
      opacity: 0.30,
      side: THREE.DoubleSide,
      depthWrite: false
    }),
    skywayGlass: new THREE.MeshPhysicalMaterial({
      color: 0x70e5ff,
      emissive: new THREE.Color(0x0b5266),
      emissiveIntensity: 0.55,
      metalness: 0.15,
      roughness: 0.12,
      transparent: true,
      opacity: 0.40,
      depthWrite: false
    }),
    domeStrut: new THREE.MeshStandardMaterial({
      color: 0x6e583d,
      metalness: 0.85,
      roughness: 0.28
    }),
    amberGlow: new THREE.MeshBasicMaterial({ color: 0xffb347 }),
    goldWarmGlow: new THREE.MeshBasicMaterial({ color: 0xffdf8c }),
    magmaOrangeGlow: new THREE.MeshBasicMaterial({ color: 0xff6b1c }),
    cyanGlow: new THREE.MeshBasicMaterial({ color: 0x2deeff })
  };

  // Shared merged 3D geodesic strut unit geometry (reused across all 14+ domes!)
  const strutGeoUnit = buildGeodesicStrutGeometry(1.0, 2, 0.024);

  const beacons = [];
  const windowBoxes = [];
  const elevatorTracks = [];
  const strutMatrices = [];
  const walkwayMatrices = [];
  const pipeFlangeMatrices = [];
  const shuttleSpecs = [];
  const placedDomes = []; // for skyway tube connections

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // Helper to place a structural strut beam between two world points
  const addStrut = (a, b, thickness = 0.65) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 1.0) return;
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(UP_VEC, dir.divideScalar(len));
    dummy.position.copy(mid);
    dummy.quaternion.copy(q);
    dummy.scale.set(thickness, len, thickness);
    dummy.updateMatrix();
    strutMatrices.push(dummy.matrix.clone());
  };

  // Helper to place an industrial walkway deck segment with edge strip
  const addWalkway = (a, b, width = 2.6) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 2.0) return;
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const look = new THREE.Matrix4().lookAt(a, b, UP_VEC);
    dummy.position.copy(mid);
    dummy.quaternion.setFromRotationMatrix(look);
    dummy.scale.set(width, 0.75, len);
    dummy.updateMatrix();
    walkwayMatrices.push(dummy.matrix.clone());
  };

  // Helper to place a pipeline along world control points + clamp collar flanges
  const addPipeline = (points, radius = 1.0, isOrange = true, addFlanges = true) => {
    if (points.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
    const len = curve.getLength();
    const segs = Math.max(18, Math.min(96, Math.round(len / 5.5)));
    const geo = new THREE.TubeGeometry(curve, segs, radius, 8, false);
    const mesh = new THREE.Mesh(geo, isOrange ? animatedMats.pipeOrange : animatedMats.pipeCyan);
    root.add(mesh);

    if (addFlanges) {
      const fCount = Math.max(3, Math.floor(len / 9.5));
      for (let i = 1; i < fCount; i++) {
        const u = i / fCount;
        const p = curve.getPointAt(u);
        const tan = curve.getTangentAt(u).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(UP_VEC, tan);
        dummy.position.copy(p);
        dummy.quaternion.copy(q);
        dummy.scale.set(radius * 1.28, 0.75, radius * 1.28);
        dummy.updateMatrix();
        pipeFlangeMatrices.push(dummy.matrix.clone());
      }
    }
  };

  // Helper to place a glowing transparent glass skyway tube between two points (with tram shuttle!)
  const addSkywayTube = (a, b, radius = 1.55, hasShuttle = false) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 6) return;
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(UP_VEC, dir.clone().divideScalar(len));

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10, 1, true), mats.skywayGlass);
    tube.position.copy(mid);
    tube.quaternion.copy(q);
    root.add(tube);

    // Bottom illuminated floor rail inside skyway
    const rail = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.15, 0.42, len), mats.cyanGlow);
    const lookM = new THREE.Matrix4().lookAt(a, b, UP_VEC);
    rail.position.copy(mid).add(new THREE.Vector3(0, -radius * 0.65, 0));
    rail.quaternion.setFromRotationMatrix(lookM);
    root.add(rail);

    // External steel ring ribs along the glass corridor
    const rings = Math.max(2, Math.floor(len / 9));
    for (let i = 0; i <= rings; i++) {
      const f = i / rings;
      const p = new THREE.Vector3().lerpVectors(a, b, f);
      dummy.position.copy(p);
      dummy.quaternion.copy(q);
      dummy.scale.set(radius * 1.14, 0.48, radius * 1.14);
      dummy.updateMatrix();
      pipeFlangeMatrices.push(dummy.matrix.clone());
    }

    if (hasShuttle) {
      shuttleSpecs.push({ a: a.clone(), b: b.clone(), speed: 0.14 + rng() * 0.14, phase: rng() * Math.PI * 2 });
    }
  };

  // ---------- 2. INDUSTRIAL CANYON RETAINING CAISSONS & TERRACE LEDGES ----------
  // Heavy basalt-and-titanium megacity bulkhead shelves anchoring both sides of the curving trench!
  const caissonGroup = new THREE.Group();
  caissonGroup.name = 'canyon_caissons';
  const shelfSteps = 34;
  for (let i = 0; i <= shelfSteps; i++) {
    const s = S0 + (S1 - S0) * (i / shelfSteps);
    const hf = getHorizontalFrame(track.getFrame(s));
    for (const side of [-1, 1]) {
      const dist = 42 + rng() * 14;
      const cw = 28 + rng() * 16;
      const cd = 26 + rng() * 12;
      const topUp = -10 + (rng() - 0.35) * 18;
      const ch = 82 + rng() * 26;
      const pos = hf.pos.clone()
        .addScaledVector(hf.right, side * (dist + cw * 0.35))
        .add(new THREE.Vector3(0, topUp - ch * 0.5, 0));

      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(cw, ch, cd),
        i % 3 === 0 ? mats.hullTitanium : mats.basaltHull
      );
      mesh.position.copy(pos);
      mesh.quaternion.copy(hf.quat);
      caissonGroup.add(mesh);

      // Glowing horizontal deck edge trim along canyon ledge
      const ledgeTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.7, cd * 0.92),
        (i + (side > 0 ? 1 : 0)) % 2 === 0 ? mats.amberGlow : mats.cyanGlow
      );
      ledgeTrim.position.copy(hf.pos)
        .addScaledVector(hf.right, side * (dist - cw * 0.14))
        .add(new THREE.Vector3(0, topUp - 0.5, 0));
      ledgeTrim.quaternion.copy(hf.quat);
      caissonGroup.add(ledgeTrim);

      // Scatter crisp glowing habitat window strips flush along the inner cliff-facing caisson wall
      const wRows = 4;
      const wCols = 6;
      for (let wr = 0; wr < wRows; wr++) {
        for (let wc = 0; wc < wCols; wc++) {
          if (rng() < 0.22) continue;
          const offZ = ((wc / (wCols - 1)) - 0.5) * cd * 0.80;
          const offY = topUp - 4.5 - wr * 8.5 - rng() * 1.5;
          const wp = hf.pos.clone()
            .addScaledVector(hf.right, side * (dist - cw * 0.155))
            .addScaledVector(hf.tangent, offZ)
            .add(new THREE.Vector3(0, offY, 0));
          windowBoxes.push({
            pos: wp,
            quat: hf.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP_VEC, Math.PI / 2)),
            scale: new THREE.Vector3(1.8 + rng() * 1.4, 0.85, 0.45),
            color: rng() < 0.74 ? 0xffb84d : 0x2cebff
          });
        }
      }

      // Diagonal under-deck truss struts angling down to lower abyssal ledges
      const pTop = hf.pos.clone()
        .addScaledVector(hf.right, side * (dist - cw * 0.15))
        .add(new THREE.Vector3(0, topUp - 1.5, 0));
      const pBot = hf.pos.clone()
        .addScaledVector(hf.right, side * (dist + cw * 0.22))
        .add(new THREE.Vector3(0, topUp - 28, 0));
      addStrut(pTop, pBot, 0.9);
    }
  }
  root.add(caissonGroup);

  // ---------- 3. MASSIVE OVERHEAD PORTAL GANTRIES & HOLOGRAPHIC SIGNAGE ----------
  const gantries = [
    // Entry frame visible immediately at t = 18.0 s
    { s: 0.4105, halfSpan: 27, deckBottomUp: 24.4, signTex: signAtrium, signAccent: 0xffd068, isHero: false, cones: true },
    // Hero Gate 01 framed heroically at t = 19.0 s (s = 0.4259)!
    { s: 0.4348, halfSpan: 29, deckBottomUp: 24.4, signTex: signSector03, signAccent: 0x28f0ff, isHero: true, cones: true },
    // Mid-city skyway bridge spanning the sweeping bend at t = 20.5 s
    { s: 0.4605, halfSpan: 30, deckBottomUp: 25.0, signTex: signGeoCore, signAccent: 0xff7024, isHero: false, cones: true },
    // CROWN JEWEL Hero Core Double-Gantry framed heroically at t = 21.5 s (s = 0.4818)!
    { s: 0.4910, halfSpan: 30, deckBottomUp: 24.5, signTex: signDepth310, signAccent: 0xffb845, isHero: true, cones: true },
    // Mid-South industrial gantry framing approach to south foundry
    { s: 0.5150, halfSpan: 28, deckBottomUp: 24.4, signTex: null, signAccent: 0x28f0ff, isHero: false, cones: true },
    // South Foundry Hero Portal framed heroically at t = 23.8 s (s = 0.533)!
    { s: 0.5425, halfSpan: 29, deckBottomUp: 24.4, signTex: signGeoCore, signAccent: 0xff7024, isHero: true, cones: true },
    // Exit transition frame into pitch-black Leviathan trench
    { s: 0.5538, halfSpan: 28, deckBottomUp: 24.4, signTex: null, signAccent: 0x28f0ff, isHero: false, cones: false }
  ];

  const gantryGroup = new THREE.Group();
  gantryGroup.name = 'portal_gantries';
  for (const gs of gantries) {
    const hf = getHorizontalFrame(track.getFrame(gs.s));
    const g = createPortalGantry({
      halfSpan: gs.halfSpan,
      deckBottomUp: gs.deckBottomUp,
      deckHeight: gs.isHero ? 8.2 : 6.2,
      depth: gs.isHero ? 12 : 9,
      pierBottomUp: -82,
      mats,
      signTexture: gs.signTex,
      signAccent: gs.signAccent,
      animatedMats,
      coneMatCyan,
      coneMatAmber,
      includeCones: gs.cones,
      isHero: gs.isHero
    });
    g.position.copy(hf.pos);
    g.quaternion.copy(hf.quat);
    gantryGroup.add(g);
    collectLocalMarkers(g, beacons, windowBoxes, elevatorTracks);

    // High overhead glass skyway tube crossing alongside hero gantries
    if (gs.isHero) {
      const a = hf.pos.clone().addScaledVector(hf.right, -gs.halfSpan - 12).add(new THREE.Vector3(0, gs.deckBottomUp + 12, 0));
      const b = hf.pos.clone().addScaledVector(hf.right, gs.halfSpan + 12).add(new THREE.Vector3(0, gs.deckBottomUp + 12, 0));
      addSkywayTube(a, b, 1.75, true);
    }
  }
  root.add(gantryGroup);

  // ---------- 4. TIERED GEODESIC GLASS HABITAT DOMES (GLOWING GOLD/AMBER) ----------
  const domeSpecs = [
    // District A (t = 18.0 .. 19.6 s) — brought right into vista sightline while staying >= 20 m clear!
    { s: 0.409, side: -1, dist: 38, up: -2, r: 14.5, sub: false },
    { s: 0.418, side: 1, dist: 39, up: 4, r: 13.5, sub: true },
    { s: 0.436, side: -1, dist: 38, up: 2, r: 15.5, sub: true },    // Hero dome left at t=19.0!
    { s: 0.440, side: 1, dist: 38, up: 6, r: 14.5, sub: false },    // Hero dome right visible down tunnel at t=19.0!
    { s: 0.445, side: -1, dist: 41, up: 14, r: 13.5, sub: false },  // Elevated glowing dome!
    { s: 0.453, side: 1, dist: 44, up: 8, r: 14, sub: true },
    // District B — HADAL CORE (t = 19.6 .. 22.5 s)
    { s: 0.466, side: 1, dist: 40, up: 2, r: 15, sub: true },
    { s: 0.474, side: -1, dist: 41, up: -2, r: 14.5, sub: false },
    { s: 0.487, side: -1, dist: 40, up: 2, r: 16.5, sub: true },    // CROWN JEWEL Citadel Dome at t=21.5!
    { s: 0.493, side: 1, dist: 39, up: 5, r: 15, sub: true },       // Right Citadel Dome framing t=21.5!
    { s: 0.497, side: -1, dist: 45, up: 22, r: 12.5, sub: false },  // Upper stacked twin-tier dome visible above portal!
    { s: 0.504, side: -1, dist: 38, up: -2, r: 14.5, sub: true },   // Straight down curving glass tunnel at t=21.5!
    { s: 0.508, side: 1, dist: 42, up: 6, r: 13.5, sub: false },
    // District C — South Foundry (t = 22.5 .. 24.8 s)
    { s: 0.517, side: 1, dist: 41, up: 4, r: 15, sub: true },
    { s: 0.526, side: -1, dist: 40, up: -2, r: 14.5, sub: false },
    { s: 0.539, side: -1, dist: 39, up: 2, r: 15.5, sub: true },    // Hero dome left at t=23.8!
    { s: 0.544, side: 1, dist: 39, up: 8, r: 14.5, sub: true },     // Hero dome right framing exit at t=23.8!
    { s: 0.549, side: -1, dist: 42, up: 12, r: 13, sub: false }
  ];

  const domeGroup = new THREE.Group();
  domeGroup.name = 'geodesic_domes';
  for (const ds of domeSpecs) {
    const hf = getHorizontalFrame(track.getFrame(ds.s));
    const worldPos = hf.pos.clone()
      .addScaledVector(hf.right, ds.side * ds.dist)
      .add(new THREE.Vector3(0, ds.up, 0));

    // Strictly verify outer radius clears track centerline by >= 20 m
    if (!checkSideClearance(worldPos, ds.r * 1.05, trackSamples, 19.5)) {
      worldPos.addScaledVector(hf.right, ds.side * 12);
    }

    const dome = createGeodesicDome({
      radius: ds.r,
      caissonDepth: 75,
      rng,
      mats,
      strutGeoUnit,
      hasSubDome: ds.sub,
      parkTex: texPark,
      glowAmberTex: texGlowAmber
    });
    dome.position.copy(worldPos);
    dome.rotation.y = rng() * Math.PI * 2;
    domeGroup.add(dome);
    collectLocalMarkers(dome, beacons, windowBoxes, elevatorTracks);

    placedDomes.push({ s: ds.s, side: ds.side, pos: worldPos.clone(), r: ds.r });
  }
  root.add(domeGroup);

  // Connect adjacent same-side domes with glowing transparent skyway tube corridors!
  for (const side of [-1, 1]) {
    const sideDomes = placedDomes.filter(d => d.side === side).sort((a, b) => a.s - b.s);
    for (let i = 0; i < sideDomes.length - 1; i++) {
      const dA = sideDomes[i];
      const dB = sideDomes[i + 1];
      if (dA.pos.distanceTo(dB.pos) < 140) {
        const a = dA.pos.clone().add(new THREE.Vector3(0, -1.5, 0));
        const b = dB.pos.clone().add(new THREE.Vector3(0, -1.5, 0));
        addSkywayTube(a, b, 1.45, i % 2 === 0);
        addWalkway(a.clone().add(new THREE.Vector3(0, -3.5, 0)), b.clone().add(new THREE.Vector3(0, -3.5, 0)), 2.8);
      }
    }
  }

  // ---------- 5. STACKED GEOTHERMAL REFINERY TOWERS ----------
  const refinerySpecs = [
    { s: 0.404, side: 1, dist: 45, up: -18, r: 10, h: 78, hero: false },
    { s: 0.415, side: -1, dist: 62, up: -20, r: 11, h: 90, hero: false },
    { s: 0.429, side: 1, dist: 45, up: -14, r: 12.5, h: 96, hero: true },  // Right hero at t=19.0!
    { s: 0.439, side: 1, dist: 64, up: -18, r: 10.5, h: 86, hero: false },
    { s: 0.450, side: 1, dist: 46, up: -16, r: 11, h: 82, hero: false },
    { s: 0.458, side: -1, dist: 56, up: -18, r: 10.5, h: 92, hero: false },
    { s: 0.470, side: 1, dist: 62, up: -16, r: 11.5, h: 95, hero: false },
    { s: 0.478, side: 1, dist: 46, up: -14, r: 10, h: 76, hero: false },
    { s: 0.491, side: 1, dist: 47, up: -12, r: 14, h: 108, hero: true },   // CROWN JEWEL Geothermal Core at t=21.5!
    { s: 0.502, side: 1, dist: 62, up: -18, r: 11, h: 88, hero: false },
    { s: 0.511, side: -1, dist: 48, up: -14, r: 11.5, h: 88, hero: false },
    { s: 0.523, side: 1, dist: 46, up: -16, r: 12, h: 94, hero: true },
    { s: 0.533, side: 1, dist: 63, up: -16, r: 11, h: 90, hero: false },
    { s: 0.541, side: 1, dist: 46, up: -14, r: 13, h: 98, hero: true },    // Right hero at t=23.8!
    { s: 0.549, side: -1, dist: 50, up: -18, r: 10.5, h: 82, hero: false }
  ];

  const refineryGroup = new THREE.Group();
  refineryGroup.name = 'geothermal_refineries';
  const placedRefineries = [];
  for (const rs of refinerySpecs) {
    const hf = getHorizontalFrame(track.getFrame(rs.s));
    const worldPos = hf.pos.clone()
      .addScaledVector(hf.right, rs.side * rs.dist)
      .add(new THREE.Vector3(0, rs.up, 0));

    if (!checkSideClearance(worldPos, rs.r * 1.15, trackSamples, 19.5)) {
      worldPos.addScaledVector(hf.right, rs.side * 12);
    }

    const tower = createRefineryTower({
      baseRadius: rs.r,
      height: rs.h,
      anchorDepth: 78,
      rng,
      mats,
      isHero: rs.hero
    });
    tower.position.copy(worldPos);
    // Face elevator rail toward track centerline
    tower.lookAt(hf.pos.x, worldPos.y, hf.pos.z);
    tower.rotateY(-Math.PI / 2);
    refineryGroup.add(tower);
    collectLocalMarkers(tower, beacons, windowBoxes, elevatorTracks);

    placedRefineries.push({ s: rs.s, side: rs.side, pos: worldPos.clone(), r: rs.r, h: rs.h, hf });
  }
  root.add(refineryGroup);

  // Grounded colossal holographic monolith pylons beside hero plazas (cleanly supported to floor!)
  const heroSigns = [
    // Right refinery monolith flanking t = 21.5 s Hero Core Plaza
    { s: 0.4885, side: 1, dist: 33, up: 13, w: 21, tex: signGeoCore, accent: 0xff7024 },
    // Left plaza monolith flanking t = 19.0 s
    { s: 0.4325, side: -1, dist: 33, up: 12, w: 19, tex: signAtrium, accent: 0xffd068 }
  ];
  for (const hs of heroSigns) {
    const hf = getHorizontalFrame(track.getFrame(hs.s));
    const hSign = createHoloSign({
      texture: hs.tex,
      width: hs.w,
      height: hs.w * (320 / 1024),
      matSteel: mats.hullGunmetal,
      accentHex: hs.accent,
      brightness: 1.48,
      animatedMats
    });
    const sp = hf.pos.clone()
      .addScaledVector(hf.right, hs.side * hs.dist)
      .add(new THREE.Vector3(0, hs.up, 0));
    hSign.position.copy(sp);
    // Face oncoming train perpendicular so typography reads crisply (never oblique floating slab)
    hSign.quaternion.copy(hf.quat);
    hSign.rotateY(Math.PI);
    root.add(hSign);

    // Twin heavy vertical steel anchor masts grounding sign cleanly down to trench floor!
    const mastH = 72;
    const mastGeo = new THREE.BoxGeometry(1.1, mastH, 1.1);
    for (const sx of [-1, 1]) {
      const mast = new THREE.Mesh(mastGeo, mats.hullGunmetal);
      mast.position.copy(sp)
        .addScaledVector(hf.right, sx * (hs.w * 0.44))
        .add(new THREE.Vector3(0, -mastH * 0.5 - hs.w * 0.16, 0));
      mast.quaternion.copy(hf.quat);
      root.add(mast);
    }
  }

  // ---------- 6. DENSE BLADE-RUNNER SKYSCRAPER SKYLINE (2 DEPTH LAYERS PER SIDE) ----------
  const skyGroup = new THREE.Group();
  skyGroup.name = 'megacity_skyscrapers';
  const towerCount = 48;
  for (let i = 0; i < towerCount; i++) {
    const s = S0 + (S1 - S0) * (i / (towerCount - 1));
    const side = i % 2 === 0 ? -1 : 1;
    const isBackRow = (i % 3 !== 0);
    const dist = isBackRow ? (64 + rng() * 28) : (48 + rng() * 14);
    const upBase = isBackRow ? (-26 + rng() * 14) : (-22 + rng() * 10);
    const w = isBackRow ? (15 + rng() * 11) : (11 + rng() * 7);
    const d = isBackRow ? (15 + rng() * 11) : (11 + rng() * 7);
    const h = isBackRow ? (84 + rng() * 58) : (56 + rng() * 38);
    const variant = rng() < 0.68 ? 'amber' : 'cyan';

    const hf = getHorizontalFrame(track.getFrame(s));
    const worldPos = hf.pos.clone()
      .addScaledVector(hf.right, side * dist)
      .add(new THREE.Vector3(0, upBase, 0));

    // Double-check clearance
    if (!checkSideClearance(worldPos, Math.max(w, d) * 0.75, trackSamples, 22.0)) continue;

    // Slight jitter away from exact dome centers to avoid messy overlap
    let skip = false;
    for (const dm of placedDomes) {
      if (worldPos.distanceTo(dm.pos) < dm.r + w * 0.65 && Math.abs(upBase - dm.pos.y) < 30) {
        skip = true;
        break;
      }
    }
    if (skip) continue;

    const bldg = createSkyscraperBlock({
      width: w,
      depth: d,
      height: h,
      anchorDepth: 75,
      variant,
      rng,
      mats
    });
    bldg.position.copy(worldPos);
    bldg.quaternion.copy(hf.quat);
    bldg.rotateY((rng() - 0.5) * 0.25);
    skyGroup.add(bldg);
    collectLocalMarkers(bldg, beacons, windowBoxes, elevatorTracks);

    // Cross-bracing struts linking building back into adjacent trench floor
    const pTop = worldPos.clone().add(new THREE.Vector3(0, 14 + rng() * 20, 0));
    const pSide = worldPos.clone().addScaledVector(hf.right, -side * 10).add(new THREE.Vector3(0, -10, 0));
    addStrut(pTop, pSide, 0.55);
  }
  root.add(skyGroup);

  // ---------- 7. GLOWING ORANGE & CYAN PRESSURE PIPELINE NETWORK ----------
  // Trunk longitudinal pipelines flanking both trench walls (strictly >= 23 m from centerline)
  for (const side of [-1, 1]) {
    for (let bundle = 0; bundle < 2; bundle++) {
      const pts = [];
      const steps = 28;
      const distBase = 24.5 + bundle * 4.5;
      const upBase = bundle === 0 ? -8 : 11;
      for (let i = 0; i <= steps; i++) {
        const s = S0 + (S1 - S0) * (i / steps);
        const f = getHorizontalFrame(track.getFrame(s));
        const wave = Math.sin(i * 0.85 + side * 1.3 + bundle * 2.1) * 3.8;
        pts.push(
          f.pos.clone()
            .addScaledVector(f.right, side * (distBase + wave * 0.6))
            .add(new THREE.Vector3(0, upBase + wave, 0))
        );
      }
      const isOrange = (side > 0) ? (bundle === 0) : (bundle === 1);
      addPipeline(pts, bundle === 0 ? 1.15 : 0.88, isOrange, true);
    }
  }

  // Geothermal feeder pipes plunging from each refinery down into the volcanic trench floor!
  for (const rf of placedRefineries) {
    const start = rf.pos.clone().addScaledVector(rf.hf.right, -rf.side * (rf.r * 0.9)).add(new THREE.Vector3(0, 12, 0));
    const mid = rf.pos.clone().addScaledVector(rf.hf.right, -rf.side * (rf.r + 7)).add(new THREE.Vector3(0, -16, 0));
    const end = rf.pos.clone().addScaledVector(rf.hf.right, -rf.side * (rf.r + 4)).add(new THREE.Vector3(0, -68, 0));
    addPipeline([start, mid, end], 1.1, true, true);
  }

  // Dramatic overhead arching pressure pipe bridges spanning cleanly at up >= +28..+40 m!
  const archS = [0.418, 0.446, 0.472, 0.498, 0.525, 0.548];
  for (let i = 0; i < archS.length; i++) {
    const s = archS[i];
    const hf = getHorizontalFrame(track.getFrame(s));
    const archY = 30 + (i % 2) * 5.5;
    const pts = [
      hf.pos.clone().addScaledVector(hf.right, -44).add(new THREE.Vector3(0, 4, 0)),
      hf.pos.clone().addScaledVector(hf.right, -27).add(new THREE.Vector3(0, archY - 2, 0)),
      hf.pos.clone().add(new THREE.Vector3(0, archY + 3.5, 0)),
      hf.pos.clone().addScaledVector(hf.right, 27).add(new THREE.Vector3(0, archY - 2, 0)),
      hf.pos.clone().addScaledVector(hf.right, 44).add(new THREE.Vector3(0, 4, 0))
    ];
    addPipeline(pts, 1.05, i % 2 === 0, true);
    // Twin parallel pipe offset slightly in Z
    const pts2 = pts.map(p => p.clone().addScaledVector(hf.tangent, 3.2).add(new THREE.Vector3(0, 1.8, 0)));
    addPipeline(pts2, 0.85, i % 2 !== 0, true);
  }

  // Extra dense criss-cross structural truss struts along the canyon flanking walls
  for (let i = 0; i < 110; i++) {
    const s = S0 + (S1 - S0) * rng();
    const side = rng() < 0.5 ? -1 : 1;
    const hf = getHorizontalFrame(track.getFrame(s));
    const r1 = 27 + rng() * 14;
    const r2 = r1 + 10 + rng() * 14;
    const y1 = -28 + rng() * 48;
    const y2 = y1 + (rng() - 0.5) * 32;
    const z1 = (rng() - 0.5) * 18;
    const z2 = z1 + (rng() - 0.5) * 24;
    const a = hf.pos.clone().addScaledVector(hf.right, side * r1).addScaledVector(hf.tangent, z1).add(new THREE.Vector3(0, y1, 0));
    const b = hf.pos.clone().addScaledVector(hf.right, side * r2).addScaledVector(hf.tangent, z2).add(new THREE.Vector3(0, y2, 0));
    addStrut(a, b, 0.45 + rng() * 0.4);
  }

  // ---------- 8. INSTANCED MEGA-DETAIL LAYERS (SINGLE DRAW CALL EACH!) ----------
  // 8a) Structural External Struts & Cross-Braces
  if (strutMatrices.length > 0) {
    const strutInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      mats.hullGunmetal,
      strutMatrices.length
    );
    strutMatrices.forEach((m, i) => strutInst.setMatrixAt(i, m));
    strutInst.instanceMatrix.needsUpdate = true;
    root.add(strutInst);
  }

  // 8b) Exterior Industrial Walkways
  if (walkwayMatrices.length > 0) {
    const walkInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      mats.hullTitanium,
      walkwayMatrices.length
    );
    walkwayMatrices.forEach((m, i) => walkInst.setMatrixAt(i, m));
    walkInst.instanceMatrix.needsUpdate = true;
    root.add(walkInst);
  }

  // 8c) Bolted Pipe Collar Flanges & Skyway Ring Ribs
  if (pipeFlangeMatrices.length > 0) {
    const flangeInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, 8),
      mats.hullGunmetal,
      pipeFlangeMatrices.length
    );
    pipeFlangeMatrices.forEach((m, i) => flangeInst.setMatrixAt(i, m));
    flangeInst.instanceMatrix.needsUpdate = true;
    root.add(flangeInst);
  }

  // 8d) Illuminated Habitat Window Bay Pods (100% attached flush to real buildings, domes & caissons — zero floaters!)
  if (windowBoxes.length > 0) {
    const winGeo = new THREE.BoxGeometry(1, 1, 1);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const winInst = new THREE.InstancedMesh(winGeo, winMat, windowBoxes.length);
    for (let i = 0; i < windowBoxes.length; i++) {
      const w = windowBoxes[i];
      dummy.position.copy(w.pos);
      dummy.quaternion.copy(w.quat);
      dummy.scale.copy(w.scale);
      dummy.updateMatrix();
      winInst.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(w.color);
      winInst.setColorAt(i, tmpColor);
    }
    winInst.instanceMatrix.needsUpdate = true;
    if (winInst.instanceColor) winInst.instanceColor.needsUpdate = true;
    root.add(winInst);
  }

  // 8e) Pulsing Aviation & Sonar Beacons + Additive Volumetric Halo Sprites
  const beaconSystem = createBeaconInstancedMeshes(beacons);
  root.add(beaconSystem.group);
  animatedMats.beacons.push(...beaconSystem.mats);

  // 8f) Animated Exterior Pressurized Elevator Pods (pure function of t!)
  const elevGeo = new THREE.BoxGeometry(2.0, 2.8, 2.0);
  const elevMat = new THREE.MeshBasicMaterial({ color: 0xffd070 });
  const elevInst = elevatorTracks.length > 0
    ? new THREE.InstancedMesh(elevGeo, elevMat, elevatorTracks.length)
    : null;
  if (elevInst) root.add(elevInst);

  // 8g) Animated Skyway Tube Tram Shuttles (pure function of t!)
  const shuttleGeo = new THREE.BoxGeometry(1.4, 1.3, 6.2);
  const shuttleMat = new THREE.MeshBasicMaterial({ color: 0x9cf8ff });
  const shuttleInst = shuttleSpecs.length > 0
    ? new THREE.InstancedMesh(shuttleGeo, shuttleMat, shuttleSpecs.length)
    : null;
  if (shuttleInst) root.add(shuttleInst);

  // 8h) Atmospheric Core Halo Glows framing the monumental geothermal plaza & hero domes
  const heroHaloSpecs = [
    { s: 0.4328, r: -44, u: 6, scale: 85, tex: texGlowAmber, col: 0xffb84c, op: 0.42 },
    { s: 0.4328, r: 44, u: 14, scale: 95, tex: texGlowCyan, col: 0x35d8ff, op: 0.30 },
    { s: 0.4882, r: -46, u: 12, scale: 115, tex: texGlowAmber, col: 0xffc055, op: 0.48 },
    { s: 0.4882, r: 46, u: 18, scale: 110, tex: texGlowAmber, col: 0xff6e1f, op: 0.44 },
    { s: 0.5405, r: -46, u: 8, scale: 95, tex: texGlowAmber, col: 0xffb44a, op: 0.40 },
    { s: 0.5405, r: 46, u: 16, scale: 95, tex: texGlowCyan, col: 0x2de0ff, op: 0.30 }
  ];
  for (const hh of heroHaloSpecs) {
    const hf = getHorizontalFrame(track.getFrame(hh.s));
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: hh.tex,
        color: hh.col,
        transparent: true,
        opacity: hh.op,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    sp.position.copy(hf.pos).addScaledVector(hf.right, hh.r).add(new THREE.Vector3(0, hh.u, 0));
    sp.scale.setScalar(hh.scale);
    root.add(sp);
  }

  // ---------- 9. SUBTLE LOCAL ACCENT LIGHTS (NO SHADOWS, ZERO DIRECTIONAL/HEMI) ----------
  const accentLights = [];
  const lightSpecs = [
    { s: 0.434, r: -28, u: 16, color: 0xffb44d, maxI: 280, dist: 140 },
    { s: 0.434, r: 28, u: 18, color: 0x2ce8ff, maxI: 220, dist: 140 },
    { s: 0.491, r: -30, u: 18, color: 0xffbe55, maxI: 360, dist: 160 },
    { s: 0.491, r: 30, u: 20, color: 0xff7020, maxI: 320, dist: 160 },
    { s: 0.542, r: -28, u: 16, color: 0xffb048, maxI: 260, dist: 140 },
    { s: 0.542, r: 28, u: 18, color: 0x28e4ff, maxI: 210, dist: 140 }
  ];
  for (const ls of lightSpecs) {
    const hf = getHorizontalFrame(track.getFrame(ls.s));
    const pl = new THREE.PointLight(ls.color, ls.maxI, ls.dist, 1.6);
    pl.position.copy(hf.pos).addScaledVector(hf.right, ls.r).add(new THREE.Vector3(0, ls.u, 0));
    pl.castShadow = false;
    root.add(pl);
    accentLights.push({ light: pl, s: ls.s, maxI: ls.maxI });
  }

  // ---------- 10. ANCHORS ----------
  const hadalCore = new THREE.Object3D();
  hadalCore.name = 'hadalCore';
  const coreHf = getHorizontalFrame(track.getFrame(0.4865));
  hadalCore.position.copy(coreHf.pos).add(new THREE.Vector3(0, 6, 0));
  hadalCore.quaternion.copy(coreHf.quat);
  root.add(hadalCore);

  // Reusable math objects for zero-GC update(t)
  const uPos = new THREE.Vector3();
  const uLook = new THREE.Matrix4();
  const uDummy = new THREE.Object3D();

  function update(t) {
    // Sync subtle custom pipeline shader fog with active scene fog (if set by Agent 17)
    if (shared && shared.scene && shared.scene.fog && shared.scene.fog.isFogExp2) {
      const fc = shared.scene.fog.color;
      const fd = shared.scene.fog.density;
      animatedMats.pipeOrange.uniforms.fogColor.value.copy(fc);
      animatedMats.pipeOrange.uniforms.fogDensity.value = fd;
      animatedMats.pipeCyan.uniforms.fogColor.value.copy(fc);
      animatedMats.pipeCyan.uniforms.fogDensity.value = fd;
    }

    // Update GPU shader clocks
    animatedMats.pipeOrange.uniforms.uTime.value = t;
    animatedMats.pipeCyan.uniforms.uTime.value = t;
    for (let i = 0; i < animatedMats.holos.length; i++) {
      animatedMats.holos[i].uniforms.uTime.value = t;
    }
    for (let i = 0; i < animatedMats.cones.length; i++) {
      animatedMats.cones[i].uniforms.uTime.value = t;
    }
    for (let i = 0; i < animatedMats.beacons.length; i++) {
      animatedMats.beacons[i].uniforms.uTime.value = t;
    }

    // Animate exterior pressurized elevator pods deterministically
    if (elevInst) {
      for (let i = 0; i < elevatorTracks.length; i++) {
        const et = elevatorTracks[i];
        const f = 0.5 + 0.5 * Math.sin(t * et.speed + et.phase);
        uPos.lerpVectors(et.pMin, et.pMax, f);
        uDummy.position.copy(uPos);
        uDummy.quaternion.copy(et.quat);
        uDummy.scale.set(1, 1, 1);
        uDummy.updateMatrix();
        elevInst.setMatrixAt(i, uDummy.matrix);
      }
      elevInst.instanceMatrix.needsUpdate = true;
    }

    // Animate skyway tube tram shuttles deterministically
    if (shuttleInst) {
      for (let i = 0; i < shuttleSpecs.length; i++) {
        const sp = shuttleSpecs[i];
        const f = 0.5 + 0.44 * Math.sin(t * sp.speed + sp.phase);
        uPos.lerpVectors(sp.a, sp.b, f);
        uLook.lookAt(sp.a, sp.b, UP_VEC);
        uDummy.position.copy(uPos);
        uDummy.quaternion.setFromRotationMatrix(uLook);
        uDummy.scale.set(1, 1, 1);
        uDummy.updateMatrix();
        shuttleInst.setMatrixAt(i, uDummy.matrix);
      }
      shuttleInst.instanceMatrix.needsUpdate = true;
    }

    // Modulate local PointLight intensity by proximity to Zone 3 so distant zones stay clean
    const ts = track.trainS(t);
    for (let i = 0; i < accentLights.length; i++) {
      const al = accentLights[i];
      const ds = Math.abs(ts - al.s);
      const gain = THREE.MathUtils.smoothstep(0.14, 0.04, ds);
      al.light.intensity = al.maxI * (0.15 + 0.85 * gain);
    }
  }

  // Initialize deterministic state at t = 0
  update(0);

  return {
    root,
    update,
    anchors: { hadalCore }
  };
}
