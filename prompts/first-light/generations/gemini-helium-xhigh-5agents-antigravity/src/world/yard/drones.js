import * as THREE from 'three';
import { YARD_CONFIG } from './config.js';
import { createRng, clamp01, easeInOutCubic, hash1, lerp, smoothstep } from './rng.js';
import { makeSignTexture } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, 1);
const tmpWeld = new THREE.Vector3();
const tmpShipC = new THREE.Vector3();
const tmpNormal = new THREE.Vector3();
const tmpTangentX = new THREE.Vector3();
const tmpTangentY = new THREE.Vector3();
const tmpMat = new THREE.Matrix4();
const tmpQuat = new THREE.Quaternion();
const tmpPos = new THREE.Vector3();
const tmpScale = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

function buildHeroWeldDrone(mats) {
  const root = new THREE.Group();
  root.name = 'hero_weld_drone';

  // Build chassis centered around origin, facing +Z toward the weld target!
  // Electrode tip will sit precisely at local (0, -0.35, +standoffDist) — we align using tipLocalOffset.
  const body = new THREE.Group();
  root.add(body);

  // Chamfered armored upper shell (ExtrudeGeometry side profile extruded across X)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.78, -0.22);
  hullShape.lineTo(0.55, -0.22);
  hullShape.lineTo(0.92, -0.02);
  hullShape.lineTo(0.84, 0.34);
  hullShape.lineTo(0.28, 0.48);
  hullShape.lineTo(-0.62, 0.42);
  hullShape.lineTo(-0.92, 0.16);
  hullShape.closePath();

  const shellGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  // Rotate so X-profile runs along Z (forward) and thickness spans X
  shellGeo.center();
  shellGeo.rotateY(Math.PI * 0.5);
  const shell = new THREE.Mesh(shellGeo, mats.droneBodyYellow);
  shell.position.set(0, 0.08, 0);
  body.add(shell);

  // Dark slate armored lower spine & side bumper rails
  const lowerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 1.56), mats.droneBodySlate);
  lowerFrame.position.set(0, -0.22, -0.05);
  body.add(lowerFrame);

  // Crinkled gold Kapton MLI foil belly wrap + aft battery core drum
  const bellyFoil = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 1.05), mats.goldFoil);
  bellyFoil.position.set(0, -0.34, -0.22);
  body.add(bellyFoil);

  // Aft reactor / battery core drum housed in bolted octagonal shroud cage (recessed cleanly into rear hull!)
  const coreHousing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.28), mats.droneBodySlate);
  coreHousing.position.set(0, 0.02, -0.68);
  body.add(coreHousing);
  const coreDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.44, 16), mats.goldFoil);
  coreDrum.rotation.x = Math.PI * 0.5;
  coreDrum.position.set(0, 0.02, -0.78);
  body.add(coreDrum);
  const coreCap = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 16), mats.hullDark);
  coreCap.rotation.x = Math.PI * 0.5;
  coreCap.position.set(0, 0.02, -1.01);
  body.add(coreCap);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.024, 8, 16), mats.chrome);
  coreRing.position.set(0, 0.02, -0.88);
  body.add(coreRing);

  // Recessed side cooling louvers + grab bars + stencil badge ("WD-07")
  const badgeTex = makeSignTexture('WD-07', 'ARC // UNIT 04', {
    bg: '#2b323b',
    fg: '#ebe6d8',
    stripe: '#e09d24',
    width: 256,
    height: 96,
  });
  const badgeMat = new THREE.MeshStandardMaterial({
    map: badgeTex,
    metalness: 0.35,
    roughness: 0.5,
  });
  const badgeGeo = new THREE.PlaneGeometry(0.66, 0.24);

  for (const s of [-1, 1]) {
    // Side fairing cheek
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 1.18), mats.droneBodySlate);
    cheek.position.set(s * 0.58, 0.04, -0.06);
    body.add(cheek);

    // Hazard strip along side rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 1.24), mats.hazard);
    rail.position.set(s * 0.65, -0.08, -0.05);
    body.add(rail);

    // Cooling louver ribs
    for (let k = 0; k < 5; k++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.14), mats.chrome);
      fin.position.set(s * 0.65, 0.12, -0.45 + k * 0.11);
      body.add(fin);
    }

    // Side stencil badge
    const badge = new THREE.Mesh(badgeGeo, badgeMat);
    badge.position.set(s * 0.662, 0.12, 0.24);
    badge.rotation.y = s > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    body.add(badge);

    // Handhold grab rail (for EVA crews) with bolted front/aft stanchion feet seated into shell!
    const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.58, 8), mats.chrome);
    grab.rotation.x = Math.PI * 0.5;
    grab.position.set(s * 0.40, 0.50, -0.06);
    body.add(grab);
    for (const gz of [-0.34, 0.22]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.14, 8), mats.droneBodySlate);
      post.position.set(s * 0.40, 0.43, gz);
      body.add(post);
    }

    // Micro-rivets along top seam
    for (let r = 0; r < 6; r++) {
      const rv = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 6), mats.chrome);
      rv.position.set(s * 0.46, 0.43, -0.52 + r * 0.22);
      body.add(rv);
    }

    // Rear quad thruster pods connected by heavy bolted strut booms + diagonal struts + copper fuel lines!
    for (const ty of [-0.18, 0.20]) {
      // Solid strut extending deep from inner chassis core (x = ±0.35) straight into thruster pod (x = ±0.90)
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.10, 0.20), mats.droneBodySlate);
      boom.position.set(s * 0.62, ty, -0.62);
      body.add(boom);

      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.08), mats.trussSteel);
      brace.position.set(s * 0.66, ty, -0.76);
      brace.rotation.y = s * -0.28;
      body.add(brace);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.12, 14), mats.copper);
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(s * 0.9, ty, -0.66);
      body.add(collar);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 14), mats.hullMid);
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(s * 0.9, ty, -0.74);
      body.add(pod);

      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.145, 0.22, 14, 1, true), mats.hullDark);
      bell.rotation.x = Math.PI * 0.5;
      bell.position.set(s * 0.9, ty, -1.03);
      bell.material = mats.hullDark.clone();
      bell.material.side = THREE.DoubleSide;
      body.add(bell);

      // Subtle cool ion ring glow inside thruster nozzle
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 8, 14), mats.beaconCyan);
      ring.position.set(s * 0.9, ty, -0.96);
      body.add(ring);
    }
    // Vertical cross-tie linking upper & lower thruster pods for rock-solid industrial silhouette
    const podTie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.40, 0.12), mats.droneBodySlate);
    podTie.position.set(s * 0.9, 0.01, -0.64);
    body.add(podTie);

    // Forward RCS micro-nozzle cluster blocks
    const rcsBlock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.16), mats.hullMid);
    rcsBlock.position.set(s * 0.52, -0.26, 0.62);
    body.add(rcsBlock);
    const rcsCone = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.06, 8), mats.chrome);
    rcsCone.rotation.z = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    rcsCone.position.set(s * 0.62, -0.26, 0.62);
    body.add(rcsCone);

    // Side stabilizer magnetic clamp legs with bolted knuckle + diagonal actuator rod (zero gap!)
    const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.14, 10), mats.chrome);
    knuckle.rotation.z = Math.PI * 0.5;
    knuckle.position.set(s * 0.48, -0.24, 0.24);
    body.add(knuckle);

    const legUpper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.52), mats.droneBodySlate);
    legUpper.position.set(s * 0.52, -0.34, 0.42);
    legUpper.rotation.x = 0.42;
    legUpper.rotation.y = s * -0.14;
    body.add(legUpper);

    const legActuator = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), mats.chrome);
    legActuator.position.set(s * 0.54, -0.34, 0.54);
    legActuator.rotation.x = -0.35;
    body.add(legActuator);

    const legPad = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 10), mats.hazard);
    legPad.rotation.x = Math.PI * 0.5;
    legPad.position.set(s * 0.56, -0.44, 0.66);
    body.add(legPad);

    // Twin wire-feed copper spools flanking weld arm mount
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16), mats.copper);
    spool.rotation.z = Math.PI * 0.5;
    spool.position.set(s * 0.28, -0.34, 0.52);
    body.add(spool);
  }

  // Dorsal beacon strobe dome & twin comms antennae
  const strobeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 12), mats.hullDark);
  strobeBase.position.set(0, 0.48, -0.28);
  body.add(strobeBase);
  const strobeMat = mats.beaconAmber.clone();
  const strobeDome = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), strobeMat);
  strobeDome.position.set(0, 0.54, -0.28);
  body.add(strobeDome);

  // Dark anodized whip antenna on spring base + comms dish mounted solidly on pedestal neck!
  const whipBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.09, 10), mats.droneBodySlate);
  whipBase.position.set(-0.22, 0.44, -0.46);
  body.add(whipBase);
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.52, 6), mats.trussDark);
  whip.position.set(-0.22, 0.70, -0.50);
  whip.rotation.x = -0.15;
  body.add(whip);
  const dishPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.18, 10), mats.droneBodySlate);
  dishPedestal.position.set(0.24, 0.46, -0.46);
  body.add(dishPedestal);
  const antennaDish = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.032, 0.055, 16), mats.hullCeramic);
  antennaDish.position.set(0.24, 0.55, -0.46);
  antennaDish.rotation.x = 0.52;
  body.add(antennaDish);
  const dishFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.08, 6), mats.copper);
  dishFeed.position.set(0.24, 0.59, -0.43);
  dishFeed.rotation.x = 0.52;
  body.add(dishFeed);

  // Gimbaled Stereo Optical Camera Turret on the nose
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 14), mats.hullDark);
  turretBase.position.set(0, 0.12, 0.86);
  turretBase.rotation.x = Math.PI * 0.5;
  body.add(turretBase);

  const camBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.2), mats.droneBodySlate);
  camBar.position.set(0, 0.12, 0.96);
  body.add(camBar);

  for (const s of [-1, 1]) {
    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 16), mats.copper);
    lensRing.position.set(s * 0.11, 0.12, 1.07);
    body.add(lensRing);
    const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 14), mats.glassDark);
    lensGlass.rotation.x = Math.PI * 0.5;
    lensGlass.position.set(s * 0.11, 0.12, 1.055);
    body.add(lensGlass);

    // Subtle LED work headlamp illuminating weld zone
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.038, 0.03), mats.floodWarm);
    lamp.position.set(s * 0.34, 0.06, 0.84);
    body.add(lamp);
  }
  const rangeLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), mats.beaconCyan);
  rangeLed.position.set(0, 0.19, 1.07);
  body.add(rangeLed);

  // ── Articulated 6-DOF Welding Manipulator Arm ──
  const armShoulder = new THREE.Group();
  armShoulder.position.set(0, -0.26, 0.62);
  body.add(armShoulder);

  const shoulderDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.28, 14), mats.hullMid);
  shoulderDrum.rotation.z = Math.PI * 0.5;
  armShoulder.add(shoulderDrum);

  const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.62), mats.droneBodySlate);
  upperArm.position.set(0, 0.02, 0.31);
  armShoulder.add(upperArm);

  // Copper braided power cable arcing cleanly over the shoulder to the torch
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, 0.08, -0.04),
    new THREE.Vector3(0.16, 0.24, 0.26),
    new THREE.Vector3(0.10, 0.14, 0.62),
    new THREE.Vector3(0.06, 0.06, 1.08),
  ]);
  const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 20, 0.024, 8, false), mats.copper);
  armShoulder.add(cableMesh);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, 0.02, 0.62);
  armShoulder.add(elbowPivot);

  const elbowDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.22, 12), mats.chrome);
  elbowDrum.rotation.z = Math.PI * 0.5;
  elbowPivot.add(elbowDrum);

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.48, 12), mats.droneBodyYellow);
  forearm.rotation.x = Math.PI * 0.5;
  forearm.position.set(0, 0, 0.24);
  elbowPivot.add(forearm);

  // Ceramic plasma torch shroud + copper shielding-gas nozzle + precision tungsten tip
  const wrist = new THREE.Group();
  wrist.position.set(0, 0, 0.48);
  elbowPivot.add(wrist);

  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.14, 14), mats.ceramicNozzle);
  shroud.rotation.x = Math.PI * 0.5;
  shroud.position.set(0, 0, 0.07);
  wrist.add(shroud);

  const gasCup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.05, 0.08, 14), mats.copper);
  gasCup.rotation.x = Math.PI * 0.5;
  gasCup.position.set(0, 0, 0.17);
  wrist.add(gasCup);

  const electrode = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.09, 8), mats.chrome);
  electrode.rotation.x = Math.PI * 0.5;
  electrode.position.set(0, 0, 0.235);
  wrist.add(electrode);

  // Exact torch tip anchor marker (local Z ~ 0.62 + 0.62 + 0.48 + 0.28 = 2.00 m!)
  const torchTip = new THREE.Object3D();
  torchTip.name = 'weld_torch_tip';
  torchTip.position.set(0, 0, 0.28);
  wrist.add(torchTip);

  // ── Plasma Arc Core + Halo Sprite + Deterministic Sparks (placed right at torchTip!) ──
  const arcCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arcCore = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), arcCoreMat);
  torchTip.add(arcCore);

  const arcOuterMat = new THREE.MeshBasicMaterial({
    color: 0x62ccff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const arcOuter = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), arcOuterMat);
  torchTip.add(arcOuter);

  const haloMat = new THREE.SpriteMaterial({
    map: mats.glowSpriteMap,
    color: 0x99dcff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.scale.set(1.45, 1.45, 1);
  torchTip.add(haloSprite);

  // Deterministic dynamic welding spark burst (72 hot streaks flying off seam!)
  const SPARK_COUNT = 72;
  const sparkGeo = new THREE.BoxGeometry(0.014, 0.014, 1.0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_COUNT);
  sparks.name = 'weld_sparks';
  sparks.frustumCulled = false;
  // Seed spark attributes
  const sparkMeta = [];
  const sparkRng = createRng(9091);
  const sparkColWhite = new THREE.Color(0xfff4d6);
  const sparkColAmber = new THREE.Color(0xff9b28);
  const sparkColOrange = new THREE.Color(0xff5214);
  for (let i = 0; i < SPARK_COUNT; i++) {
    const theta = sparkRng() * Math.PI * 2;
    const cone = 0.25 + sparkRng() * 0.92;
    sparkMeta.push({
      vx: Math.cos(theta) * Math.sin(cone),
      vy: Math.sin(theta) * Math.sin(cone),
      vz: Math.cos(cone), // flies BACKWARD away from hull along +normal (-Z local from torch facing hull)
      speed: 2.2 + sparkRng() * 5.8,
      life: 0.22 + sparkRng() * 0.36,
      phase: sparkRng(),
      lenScale: 0.14 + sparkRng() * 0.34,
    });
    sparks.setColorAt(i, sparkColWhite);
  }
  if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
  root.add(sparks);

  // Subtle localized white-hot molten puddle disc right at tip (avoids overlapping Starship's long glowing seam bead!)
  const beadMat = new THREE.MeshBasicMaterial({
    color: 0xffaa44,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beadGeo = new THREE.SphereGeometry(0.075, 12, 8);
  const weldBead = new THREE.Mesh(beadGeo, beadMat);
  weldBead.scale.set(1.4, 0.5, 1.4);
  root.add(weldBead);

  // Measure tip distance from root origin at rest pose
  root.updateMatrixWorld(true);
  const tipRestZ = 0.62 + 0.62 + 0.48 + 0.28; // 2.00 m along local +Z

  return {
    root,
    body,
    armShoulder,
    elbowPivot,
    wrist,
    torchTip,
    arcCore,
    arcOuter,
    arcCoreMat,
    arcOuterMat,
    haloSprite,
    haloMat,
    sparks,
    sparkMeta,
    sparkColWhite,
    sparkColAmber,
    sparkColOrange,
    weldBead,
    beadMat,
    strobeMat,
    tipRestZ,
  };
}

export function createDrones(mats, seed = 1337, shipAnchors = null) {
  const rng = createRng(seed + 404);
  const cfg = YARD_CONFIG;
  const group = new THREE.Group();
  group.name = 'yard_drones';

  const hero = buildHeroWeldDrone(mats);
  hero.root.scale.setScalar(cfg.heroDrone.scale);
  group.add(hero.root);

  // ── 2. Ambient Repair / Welder Micro-Drones (32 instanced units) ──
  const REPAIR_COUNT = 32;
  const repairGeo = new THREE.BoxGeometry(1.8, 0.9, 2.4);
  const repairMesh = new THREE.InstancedMesh(repairGeo, mats.droneBodySlate, REPAIR_COUNT);
  repairMesh.name = 'repair_drone_swarm';
  const repairLightGeo = new THREE.SphereGeometry(0.45, 8, 6);
  const repairLights = new THREE.InstancedMesh(repairLightGeo, mats.beaconAmber, REPAIR_COUNT);
  repairLights.name = 'repair_drone_beacons';

  const repairData = [];
  for (let i = 0; i < REPAIR_COUNT; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    repairData.push({
      side,
      xBase: -275 + rng() * 540,
      xAmp: 22 + rng() * 48,
      yBase: -75 + rng() * 170,
      yAmp: 8 + rng() * 20,
      zBase: side * (98 + rng() * 42),
      zAmp: 6 + rng() * 16,
      freq: 0.14 + rng() * 0.22,
      phase: rng() * Math.PI * 2,
      parkX: -260 + rng() * 440,
      parkZ: side * (148 + rng() * 24),
    });
  }
  group.add(repairMesh);
  group.add(repairLights);

  // ── 3. Twin-Boom Cargo Tug Drones (6 articulated tugs towing structural beams!) ──
  const tugGroup = new THREE.Group();
  tugGroup.name = 'cargo_tug_drones';
  group.add(tugGroup);
  const tugs = [];

  for (let i = 0; i < 6; i++) {
    const tg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.8, 4.6), mats.droneBodyYellow);
    tg.add(hull);
    for (const s of [-1, 1]) {
      const boom = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.4, 1.4), mats.droneBodySlate);
      boom.position.set(0, -0.4, s * 3.1);
      tg.add(boom);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 3.2, 10), mats.hullMid);
      pod.rotation.z = Math.PI * 0.5;
      pod.position.set(-4.6, -0.4, s * 3.1);
      tg.add(pod);
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), s > 0 ? mats.beaconCyan : mats.beaconRed);
      nav.position.set(4.8, 0.5, s * 3.1);
      tg.add(nav);
    }
    // Towed cargo beam or panel floating behind the tug
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(14 + (i % 3) * 4, 2.2, 4.2),
      i % 2 === 0 ? mats.hullCeramic : mats.trussSteel
    );
    cargo.position.set(-14, -1.6, 0);
    tg.add(cargo);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 10, 6), mats.chrome);
    cable.rotation.z = Math.PI * 0.5;
    cable.position.set(-7, -0.8, 0);
    tg.add(cable);

    const side = i % 2 === 0 ? 1 : -1;
    tugs.push({
      mesh: tg,
      side,
      xBase: -220 + i * 84,
      yBase: (i % 3 - 1) * 44 + 24,
      zTrack: side * (162 + (i % 2) * 32),
      speed: (0.09 + rng() * 0.08) * (i % 2 === 0 ? 1 : -1),
      phase: rng() * Math.PI * 2,
      parkX: -220 + i * 75,
      parkY: 96 + (i % 2) * 28,
      parkZ: side * (206 + (i % 2) * 18),
    });
    tugGroup.add(tg);
  }

  // ── 4. Perimeter Scout / Beacon Navigation Drones (14 crisp strobing orbiters) ──
  const SCOUT_COUNT = 14;
  const scoutBodyGeo = new THREE.OctahedronGeometry(0.95, 0);
  const scoutMesh = new THREE.InstancedMesh(scoutBodyGeo, mats.hullCeramic, SCOUT_COUNT);
  scoutMesh.name = 'scout_drones';
  const scoutLights = new THREE.InstancedMesh(repairLightGeo, mats.beaconCyan, SCOUT_COUNT);
  scoutLights.name = 'scout_drone_lights';
  const scoutData = [];
  for (let i = 0; i < SCOUT_COUNT; i++) {
    scoutData.push({
      radiusX: 290 + rng() * 140,
      radiusZ: 195 + rng() * 95,
      yBase: -40 + rng() * 195,
      yAmp: 18 + rng() * 35,
      speed: (0.07 + rng() * 0.09) * (i % 2 === 0 ? 1 : -1),
      phase: rng() * Math.PI * 2,
    });
  }
  group.add(scoutMesh);
  group.add(scoutLights);

  // Fallback weld point if shipAnchors isn't provided yet
  const fallbackWeld = new THREE.Vector3(78, 22, 48);
  const parkPos = new THREE.Vector3(...cfg.heroDrone.parkPosition);
  const parkTarget = new THREE.Vector3(110, 96, 0);

  function updateHeroDrone(t) {
    // 1. Query Starship's live weld anchor world position (strictly pure wrt t!)
    let hasAnchor = false;
    if (shipAnchors && shipAnchors.weld) {
      shipAnchors.weld.updateWorldMatrix(true, false);
      shipAnchors.weld.getWorldPosition(tmpWeld);
      hasAnchor = true;
    } else {
      tmpWeld.copy(fallbackWeld);
    }

    // 2. Estimate outward surface normal from weld anchor
    if (shipAnchors && shipAnchors.weld && shipAnchors.weld.userData && shipAnchors.weld.userData.normal) {
      tmpNormal.fromArray(shipAnchors.weld.userData.normal).normalize();
    } else if (hasAnchor && shipAnchors.shipCenter) {
      shipAnchors.shipCenter.updateWorldMatrix(true, false);
      shipAnchors.shipCenter.getWorldPosition(tmpShipC);
      tmpNormal.subVectors(tmpWeld, tmpShipC);
      if (tmpNormal.lengthSq() < 1e-4) tmpNormal.set(0, 0.35, 0.94);
      else tmpNormal.normalize();
      // Bias slightly horizontal if near centerline so drone hovers cleanly beside the seam
      tmpNormal.y *= 0.85;
      tmpNormal.normalize();
    } else {
      tmpNormal.set(0.08, 0.34, 0.937).normalize();
    }

    // Orthonormal tangent basis on hull seam (honor Starship's explicit userData.tangentX when supplied!)
    if (shipAnchors && shipAnchors.weld && shipAnchors.weld.userData && shipAnchors.weld.userData.tangentX) {
      tmpTangentX.fromArray(shipAnchors.weld.userData.tangentX);
      // Re-orthogonalize against tmpNormal just in case
      tmpTangentX.addScaledVector(tmpNormal, -tmpTangentX.dot(tmpNormal)).normalize();
      tmpTangentY.crossVectors(tmpNormal, tmpTangentX).normalize();
    } else {
      if (Math.abs(tmpNormal.x) < 0.85) tmpTangentX.set(1, 0, 0);
      else tmpTangentX.set(0, 1, 0);
      tmpTangentY.crossVectors(tmpNormal, tmpTangentX).normalize();
      tmpTangentX.crossVectors(tmpTangentY, tmpNormal).normalize();
    }

    const s = cfg.heroDrone.scale;
    const tipDist = hero.tipRestZ * s;
    const tipOffsetY = -0.24 * s; // arm wrist sits 0.24 m below chassis centerline in local Y

    // Gentle deterministic seam-tracking weave during 0..2.85 s, tapering cleanly over 2.85..3.5 s
    const weldActive = 1.0 - smoothstep(2.85, 3.55, t);
    const weave = Math.sin(t * 2.2) * 0.055 * s * weldActive;
    const microBob = Math.sin(t * 3.1) * 0.032 * s;

    // World target for electrode tip during weld phase
    const tipWorld = tmpPos.copy(tmpWeld).addScaledVector(tmpTangentX, weave);

    // Compute exact orientation facing inward toward weld seam (-tmpNormal), keeping chassis "up" aligned with world UP
    const weldLook = tmpMat.lookAt(tipWorld.clone().addScaledVector(tmpNormal, tipDist), tipWorld, UP);
    const weldQ = new THREE.Quaternion().setFromRotationMatrix(weldLook).multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.PI));
    const localUpWorld = new THREE.Vector3(0, 1, 0).applyQuaternion(weldQ);
    // Offset chassis center so torchTip at local (0, -0.24*s, tipDist) lands EXACTLY on tipWorld!
    const droneWeldPos = tmpDir
      .copy(tipWorld)
      .addScaledVector(tmpNormal, tipDist + microBob)
      .addScaledVector(localUpWorld, -tipOffsetY);

    // Smooth lift-off at t=3.1..14.5 s (gentle hover-pullback 3.1..5.0 s, then sweeping banked arc to gantry alcove!)
    const retreatRaw = clamp01((t - cfg.heroDrone.weldEndTime) / (cfg.heroDrone.retreatEndTime - cfg.heroDrone.weldEndTime));
    const retreat = easeInOutCubic(retreatRaw);

    if (retreat <= 0.0001) {
      hero.root.position.copy(droneWeldPos);
      hero.root.quaternion.copy(weldQ);
      // Slight dynamic roll tilt around tip axis? Keep subtle so tip stays locked!
      hero.root.rotateZ(Math.sin(t * 1.7) * 0.02);
    } else {
      // Smooth curved Bezier retreat pulling directly off the hull first, then sweeping up & aft
      const liftOut = droneWeldPos.clone().addScaledVector(tmpNormal, 14 * s + 28 * retreat).addScaledVector(tmpTangentY, 14 * retreat);
      const p0 = droneWeldPos;
      const p1 = liftOut;
      const p2 = parkPos.clone().add(new THREE.Vector3(-12, 18, 12));
      const p3 = parkPos;
      const u = 1 - retreat;
      hero.root.position.set(
        u * u * u * p0.x + 3 * u * u * retreat * p1.x + 3 * u * retreat * retreat * p2.x + retreat * retreat * retreat * p3.x,
        u * u * u * p0.y + 3 * u * u * retreat * p1.y + 3 * u * retreat * retreat * p2.y + retreat * retreat * retreat * p3.y,
        u * u * u * p0.z + 3 * u * u * retreat * p1.z + 3 * u * retreat * retreat * p2.z + retreat * retreat * retreat * p3.z
      );
      // Turn gracefully away from hull toward parked orientation
      const lookMat = tmpMat.lookAt(hero.root.position, parkTarget, UP);
      const parkQ = new THREE.Quaternion().setFromRotationMatrix(lookMat).multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.PI));
      hero.root.quaternion.copy(weldQ).slerp(parkQ, clamp01(retreat * 1.35));
      // Subtle banking roll during retreat turn
      hero.root.rotateZ(Math.sin(retreat * Math.PI) * 0.42);
    }

    // Subtle servo arm micro-motion keeping tip locked cleanly during weld
    hero.armShoulder.rotation.x = Math.sin(t * 2.5) * 0.015 * weldActive - retreat * 0.35;
    hero.elbowPivot.rotation.x = -Math.sin(t * 2.5) * 0.015 * weldActive + retreat * 0.42;

    // ── Deterministic Plasma Arc Flicker (NO full-screen strobe — crisp localized arc energy) ──
    const flick = 0.78 + 0.22 * Math.sin(t * 43.0) * Math.sin(t * 17.3 + 1.1) + 0.14 * (hash1(Math.floor(t * 30)) - 0.5);
    const arcPow = weldActive * Math.max(0.25, flick);
    hero.arcCore.visible = weldActive > 0.01;
    hero.arcOuter.visible = weldActive > 0.01;
    hero.haloSprite.visible = weldActive > 0.01;
    hero.sparks.visible = weldActive > 0.01;
    // Molten weld bead lingers warmly slightly longer as it cools!
    const beadHeat = 1.0 - smoothstep(2.9, 4.9, t);
    hero.weldBead.visible = beadHeat > 0.01;

    if (beadHeat > 0.01) {
      hero.weldBead.position.set(0.08, -0.24, hero.tipRestZ - 0.02);
      hero.beadMat.opacity = clamp01(beadHeat * 0.85);
    }

    if (weldActive > 0.01) {
      const cScale = 0.75 + 0.5 * arcPow;
      hero.arcCore.scale.setScalar(cScale);
      hero.arcOuter.scale.setScalar(0.85 + 0.65 * arcPow);
      hero.arcCoreMat.opacity = clamp01(arcPow);
      hero.arcOuterMat.opacity = clamp01(arcPow * 0.72);
      hero.haloSprite.scale.set(1.25 + arcPow * 0.85, 1.25 + arcPow * 0.85, 1);
      hero.haloMat.opacity = clamp01(arcPow * 0.88);

      // Update 72 ballistic sparks flying away cleanly from torchTip in hero local space
      const originZ = hero.tipRestZ;
      const originY = -0.24;
      for (let i = 0; i < hero.sparkMeta.length; i++) {
        const m = hero.sparkMeta[i];
        const age = ((t / m.life + m.phase) % 1) * m.life;
        const u = age / m.life;
        // Fly outward from hull surface (-Z local back past drone!) with curved spread
        const px = m.vx * m.speed * age;
        const py = originY + m.vy * m.speed * age - 0.4 * age * age;
        const pz = originZ - m.vz * m.speed * age * 0.85;
        const vLen = m.speed * m.lenScale * (1.0 - u * 0.55);

        tmpDir.set(m.vx, m.vy, -m.vz * 0.85).normalize();
        tmpQuat.setFromUnitVectors(FWD, tmpDir);
        tmpScale.set(1.0 - u * 0.5, 1.0 - u * 0.5, Math.max(0.04, vLen));
        tmpMat.compose(tmpPos.set(px, py, pz), tmpQuat, tmpScale);
        hero.sparks.setMatrixAt(i, tmpMat);

        // Hot white -> golden amber -> ember orange cooling gradient
        const col = u < 0.25 ? hero.sparkColWhite : u < 0.6 ? hero.sparkColAmber : hero.sparkColOrange;
        hero.sparks.setColorAt(i, col);
      }
      hero.sparks.instanceMatrix.needsUpdate = true;
      if (hero.sparks.instanceColor) hero.sparks.instanceColor.needsUpdate = true;
    }

    // Hero drone dorsal warning strobe
    const sp = 0.5 + 0.5 * Math.sin(t * 5.2);
    hero.strobeMat.emissiveIntensity = 0.9 + sp * 3.0;
  }

  function update(t) {
    updateHeroDrone(t);

    const launchClear = easeInOutCubic(clamp01((t - 22.0) / 7.0));

    // Update repair micro-drone swarm
    for (let i = 0; i < repairData.length; i++) {
      const d = repairData[i];
      const workX = d.xBase + Math.sin(t * d.freq + d.phase) * d.xAmp;
      const workY = d.yBase + Math.cos(t * d.freq * 1.3 + d.phase) * d.yAmp;
      const workZ = d.zBase + Math.sin(t * d.freq * 0.9 + d.phase * 1.7) * d.zAmp;
      const px = lerp(workX, d.parkX, launchClear);
      const py = workY;
      const pz = lerp(workZ, d.parkZ, launchClear);
      const yaw = Math.cos(t * d.freq + d.phase) * 0.6;
      tmpQuat.setFromEuler(new THREE.Euler(0, yaw, Math.sin(t * d.freq * 2) * 0.12));
      tmpScale.setScalar(1.0);
      tmpMat.compose(tmpPos.set(px, py, pz), tmpQuat, tmpScale);
      repairMesh.setMatrixAt(i, tmpMat);

      const blink = 0.6 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * 3.8 + d.phase * 3), 2);
      tmpScale.setScalar(blink);
      tmpMat.compose(tmpPos.set(px, py + 0.72, pz), tmpQuat.identity(), tmpScale);
      repairLights.setMatrixAt(i, tmpMat);
    }
    repairMesh.instanceMatrix.needsUpdate = true;
    repairLights.instanceMatrix.needsUpdate = true;

    // Update cargo tug drones
    for (let i = 0; i < tugs.length; i++) {
      const tg = tugs[i];
      const u = t * tg.speed + tg.phase;
      const workX = tg.xBase + Math.sin(u) * 68;
      const workY = tg.yBase + Math.cos(u * 0.8) * 16;
      const workZ = tg.zTrack + Math.sin(u * 1.2) * 14;
      tg.mesh.position.set(
        lerp(workX, tg.parkX, launchClear),
        lerp(workY, tg.parkY, launchClear),
        lerp(workZ, tg.parkZ, launchClear)
      );
      const dirX = Math.cos(u) * tg.speed;
      tg.mesh.rotation.y = dirX >= 0 ? 0 : Math.PI;
      tg.mesh.rotation.z = Math.sin(u * 2.1) * 0.04;
    }

    // Update perimeter scout/beacon drones
    for (let i = 0; i < scoutData.length; i++) {
      const s = scoutData[i];
      const ang = t * s.speed + s.phase;
      const px = Math.cos(ang) * s.radiusX;
      const pz = Math.sin(ang) * s.radiusZ;
      const py = s.yBase + Math.sin(ang * 2.0 + s.phase) * s.yAmp;
      tmpQuat.setFromEuler(new THREE.Euler(0, -ang, 0.15));
      tmpMat.compose(tmpPos.set(px, py, pz), tmpQuat, tmpScale.setScalar(1.0));
      scoutMesh.setMatrixAt(i, tmpMat);

      const pulse = 0.55 + 0.75 * (0.5 + 0.5 * Math.sin(t * 4.5 + s.phase * 4));
      tmpMat.compose(tmpPos.set(px, py + 1.0, pz), tmpQuat.identity(), tmpScale.setScalar(pulse));
      scoutLights.setMatrixAt(i, tmpMat);
    }
    scoutMesh.instanceMatrix.needsUpdate = true;
    scoutLights.instanceMatrix.needsUpdate = true;
  }

  update(0);
  return {
    group,
    heroTorchTip: hero.torchTip,
    heroDroneRoot: hero.root,
    update,
  };
}
