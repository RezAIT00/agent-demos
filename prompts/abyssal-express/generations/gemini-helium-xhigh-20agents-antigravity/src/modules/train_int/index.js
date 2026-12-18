import * as THREE from 'three';
import {
  createBrushedBrassTextures,
  createCarbonTextures,
  createWalnutTextures,
  createLeatherTextures,
  createFloorTextures,
  createGlassStreakTexture,
  createHaloTexture,
  createSignTexture,
  createCockpitHudController,
  createSideWingTexture
} from './textures.js';
import {
  createPanoramicGlassMaterial,
  createHoloHudMaterial,
  createPassengerSilhouetteMaterial
} from './glassShader.js';
import {
  CAR_HALF_LEN,
  CAR_SPACING_M,
  LEAD_BODY_FRONT_Z,
  LEAD_INTERIOR_NOSE_Z,
  createArcTable,
  getCabinSection,
  sampleDomePoint,
  evalTrainExtNoseArch,
  createNoseWindshieldLinerGeometry,
  createArchRibGeometry,
  createLongitudinalShellGeometry,
  createLongitudinalRailGeometry,
  createFloorSlabGeometry,
  createCurvedHudGeometry,
  createLoungeSeat,
  createPassengerSilhouette
} from './geometry.js';

function createMaterialLibrary(rand) {
  const brassTex = createBrushedBrassTextures(rand);
  const carbonTex = createCarbonTextures();
  const walnutTex = createWalnutTextures(rand);
  const leatherCognac = createLeatherTextures(rand, '#65351a', '#241209', '#dfb577');
  const leatherEspresso = createLeatherTextures(rand, '#231713', '#0f0907', '#c89b52');
  const leatherCream = createLeatherTextures(rand, '#b49a79', '#6b5841', '#ecddc5');
  const floorTex = createFloorTextures(rand);
  const streakTex = createGlassStreakTexture(rand);
  const haloTex = createHaloTexture();

  const mats = {
    brass: new THREE.MeshStandardMaterial({
      name: 'ti_brass',
      map: brassTex.map,
      roughnessMap: brassTex.roughnessMap,
      bumpMap: brassTex.bumpMap,
      bumpScale: 0.004,
      metalness: 0.90,
      roughness: 0.30,
      emissive: new THREE.Color(0x281908),
      emissiveIntensity: 0.14
    }),
    carbon: new THREE.MeshStandardMaterial({
      name: 'ti_carbon',
      map: carbonTex.map,
      roughnessMap: carbonTex.roughnessMap,
      bumpMap: carbonTex.bumpMap,
      bumpScale: 0.005,
      metalness: 0.42,
      roughness: 0.56
    }),
    walnut: new THREE.MeshStandardMaterial({
      name: 'ti_walnut',
      map: walnutTex.map,
      roughnessMap: walnutTex.roughnessMap,
      bumpMap: walnutTex.bumpMap,
      bumpScale: 0.006,
      metalness: 0.05,
      roughness: 0.60
    }),
    leather: new THREE.MeshStandardMaterial({
      name: 'ti_leather_cognac',
      map: leatherCognac.map,
      roughnessMap: leatherCognac.roughnessMap,
      bumpMap: leatherCognac.bumpMap,
      bumpScale: 0.006,
      metalness: 0.04,
      roughness: 0.78
    }),
    leatherDark: new THREE.MeshStandardMaterial({
      name: 'ti_leather_espresso',
      map: leatherEspresso.map,
      roughnessMap: leatherEspresso.roughnessMap,
      bumpMap: leatherEspresso.bumpMap,
      bumpScale: 0.006,
      metalness: 0.05,
      roughness: 0.74
    }),
    leatherCream: new THREE.MeshStandardMaterial({
      name: 'ti_leather_cream',
      map: leatherCream.map,
      roughnessMap: leatherCream.roughnessMap,
      bumpMap: leatherCream.bumpMap,
      bumpScale: 0.005,
      metalness: 0.03,
      roughness: 0.80
    }),
    floor: new THREE.MeshStandardMaterial({
      name: 'ti_floor',
      map: floorTex.map,
      roughnessMap: floorTex.roughnessMap,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.006,
      metalness: 0.28,
      roughness: 0.54
    }),
    lowerWall: new THREE.MeshStandardMaterial({
      name: 'ti_lower_wall',
      map: walnutTex.map,
      roughnessMap: walnutTex.roughnessMap,
      bumpMap: walnutTex.bumpMap,
      bumpScale: 0.004,
      metalness: 0.14,
      roughness: 0.44,
      side: THREE.DoubleSide
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      name: 'ti_dark_metal',
      color: 0x16191f,
      metalness: 0.72,
      roughness: 0.36
    }),
    bellows: new THREE.MeshStandardMaterial({
      name: 'ti_bellows',
      color: 0x121418,
      metalness: 0.15,
      roughness: 0.86,
      side: THREE.DoubleSide
    }),
    crystal: new THREE.MeshPhysicalMaterial({
      name: 'ti_crystal',
      color: 0xfff3dc,
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.52
    }),
    amberLed: new THREE.MeshStandardMaterial({
      name: 'ti_amber_led',
      color: 0xffd59c,
      emissive: new THREE.Color(0xff9d3b),
      emissiveIntensity: 2.3,
      roughness: 0.2,
      metalness: 0.0
    }),
    ribLed: new THREE.MeshStandardMaterial({
      name: 'ti_rib_led',
      color: 0xffe4b8,
      emissive: new THREE.Color(0xffb562),
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.0
    }),
    warmFilament: new THREE.MeshStandardMaterial({
      name: 'ti_warm_filament',
      color: 0xfff4d8,
      emissive: new THREE.Color(0xffca7a),
      emissiveIntensity: 3.1,
      roughness: 0.1
    }),
    cyanLed: new THREE.MeshStandardMaterial({
      name: 'ti_cyan_led',
      color: 0xc2f6ff,
      emissive: new THREE.Color(0x4be6ff),
      emissiveIntensity: 2.1,
      roughness: 0.2
    }),
    passengerA: createPassengerSilhouetteMaterial(0x111319),
    passengerB: createPassengerSilhouetteMaterial(0x191513),
    passengerCaptain: createPassengerSilhouetteMaterial(0x0d1520),
    glass: createPanoramicGlassMaterial(streakTex)
  };

  return { mats, haloTex, streakTex };
}

/**
 * Build an etched bulkhead portal arch frame connecting cars or framing the rear vestibule.
 */
function buildPortalBulkhead(z, isLead, mats, title, subtitle, faceForward = true, addVestibuleDepth = false) {
  const g = new THREE.Group();
  const sec = getCabinSection(z, isLead);
  const sign = faceForward ? 1 : -1;

  // Solid side cheeks flanking the doorway opening (opening width = 1.24 m, full arch ceiling clear above!)
  const doorHW = 0.62;
  const wallOuter = sec.hwBelt - 0.03;
  const cheekW = Math.max(0.18, wallOuter - doorHW);

  for (const dir of [-1, 1]) {
    const cx = dir * (doorHW + cheekW * 0.5);
    const panelH = 1.65;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(cheekW, panelH, 0.22),
      mats.carbon
    );
    panel.position.set(cx, sec.yFloor + panelH * 0.5, z);
    g.add(panel);

    // Oiled walnut inset feature panel
    const insetW = Math.max(0.08, cheekW - 0.20);
    const wainscot = new THREE.Mesh(
      new THREE.BoxGeometry(insetW, panelH - 0.32, 0.25),
      mats.walnut
    );
    wainscot.position.set(cx, sec.yFloor + panelH * 0.5 + 0.04, z);
    g.add(wainscot);

    // Upper frosted-brass shoulder triangle framing the door arch
    const upperFrame = new THREE.Mesh(
      new THREE.BoxGeometry(cheekW * 0.72, 0.92, 0.16),
      mats.carbon
    );
    upperFrame.position.set(dir * (doorHW + cheekW * 0.36), sec.yBelt + 0.42, z);
    g.add(upperFrame);

    // Doorjamb brass pillar
    const jamb = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 2.28, 0.28),
      mats.brass
    );
    jamb.position.set(dir * doorHW, sec.yFloor + 1.14, z);
    g.add(jamb);

    // Sculpted vertical brushed-brass handrail stanchion beside the doorway
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * (doorHW + 0.16), sec.yFloor + 0.18, z + sign * 0.30),
      new THREE.Vector3(dir * (doorHW + 0.16), sec.yFloor + 0.95, z + sign * 0.38),
      new THREE.Vector3(dir * (doorHW + 0.16), sec.yFloor + 1.56, z + sign * 0.30),
      new THREE.Vector3(dir * (doorHW + 0.12), sec.yFloor + 1.72, z + sign * 0.10)
    ]);
    const grab = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 14, 0.022, 8, false), mats.brass);
    g.add(grab);
  }

  // Sculpted portal lintel beam & etched brass signage plate
  const lintelY = sec.yFloor + 2.28;
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(doorHW * 2 + 0.26, 0.22, 0.28),
    mats.carbon
  );
  lintel.position.set(0, lintelY, z);
  g.add(lintel);

  const lintelTrim = new THREE.Mesh(
    new THREE.BoxGeometry(doorHW * 2 + 0.30, 0.032, 0.30),
    mats.brass
  );
  lintelTrim.position.set(0, lintelY - 0.105, z);
  g.add(lintelTrim);

  // Subtle illuminated signage plaque (rotated properly so text is NEVER mirrored!)
  const signTex = createSignTexture(title, subtitle);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: new THREE.Color(0xffefcf),
    emissiveMap: signTex,
    emissiveIntensity: 1.25,
    roughness: 0.32,
    metalness: 0.25
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.18), signMat);
  signMesh.position.set(0, lintelY + 0.005, z + sign * 0.155);
  // Facing +Z (away from train rear toward front) vs -Z (facing cabinPov looking forward!)
  if (!faceForward) signMesh.rotation.y = Math.PI;
  g.add(signMesh);

  // If rear of Car 2, add a glowing smoked-glass doorway recess suggesting Cars 03..05 beyond!
  if (addVestibuleDepth) {
    const doorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(doorHW * 1.92, 2.18),
      new THREE.MeshPhysicalMaterial({
        color: 0x0a131c,
        roughness: 0.14,
        metalness: 0.25,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide
      })
    );
    doorGlass.position.set(0, sec.yFloor + 1.09, z - 0.06);
    g.add(doorGlass);

    // Subtle recessed glowing tunnel vanishing strip behind the rear glass door
    for (const dir of [-1, 1]) {
      const aftStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.02, 1.4),
        mats.amberLed
      );
      aftStrip.position.set(dir * 0.44, sec.yFloor + 0.04, z - 0.78);
      g.add(aftStrip);
    }
    const aftRing = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 1.95, 0.06),
      mats.darkMetal
    );
    aftRing.position.set(0, sec.yFloor + 1.02, z - 1.48);
    g.add(aftRing);
  }

  return g;
}

/**
 * Build the sleek sculpted conductor cockpit perched cleanly ON TOP of train_ext's
 * horizontal dash plane (z = +5.15 .. +9.25 m, y = -1.86 m) right inside the
 * crystal-clear double-curved panoramic cockpit windshield (zero occlusion!).
 */
function buildConductorCockpit({ mats, track }) {
  const g = new THREE.Group();
  g.name = 'conductor_cockpit';
  const passengers = [];

  // 1. Luxury oiled-walnut & brushed-brass dash deck capping train_ext's carbon shelf cleanly (y = -1.86 -> -1.80)
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-1.72, 5.18);
  deckShape.lineTo(1.72, 5.18);
  deckShape.quadraticCurveTo(1.74, 7.60, 1.48, 9.15);
  deckShape.quadraticCurveTo(0, 9.48, -1.48, 9.15);
  deckShape.quadraticCurveTo(-1.74, 7.60, -1.72, 5.18);
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 2
  });
  deckGeo.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, mats.walnut);
  deck.position.set(0, -1.805, 0);
  g.add(deck);

  // Gleaming brushed-brass front lip & glowing amber cockpit edge strip facing cabinPov
  const rearEdgeTrim = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.032, 0.045), mats.brass);
  rearEdgeTrim.position.set(0, -1.82, 5.18);
  g.add(rearEdgeTrim);

  const rearEdgeLed = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.018, 0.022), mats.amberLed);
  rearEdgeLed.position.set(0, -1.855, 5.16);
  g.add(rearEdgeLed);

  // Under-dash walnut/carbon riser apron closing smoothly down to the floor at z = +5.15
  const apron = new THREE.Mesh(new THREE.BoxGeometry(3.38, 1.72, 0.14), mats.carbon);
  apron.position.set(0, -2.72, 5.18);
  g.add(apron);

  for (const dir of [-1, 1]) {
    const flankWalnut = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.24, 0.18), mats.walnut);
    flankWalnut.position.set(dir * 1.18, -2.62, 5.16);
    g.add(flankWalnut);

    // Subtle brass accent frame inlay on forward bulkhead flanks
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.022, 0.20), mats.brass);
    inlay.position.set(dir * 1.18, -2.02, 5.16);
    g.add(inlay);
  }

  // Sculpted center console pedestal & brass emblem plate on forward bulkhead facing passengers
  const centerPlate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.16, 0.18), mats.darkMetal);
  centerPlate.position.set(0, -2.62, 5.15);
  g.add(centerPlate);
  const badgeTex = createSignTexture('ABYSSAL EXPRESS', 'BRIDGE DECK // AUTOPILOT');
  const badgeMat = new THREE.MeshStandardMaterial({
    map: badgeTex,
    emissive: new THREE.Color(0xffefcf),
    emissiveMap: badgeTex,
    emissiveIntensity: 1.1,
    roughness: 0.35,
    metalness: 0.3
  });
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.20), badgeMat);
  badge.rotation.y = Math.PI;
  badge.position.set(0, -2.18, 5.05);
  g.add(badge);

  // Glowing cyan projector bar embedded along deck emitting the floating holographic HUD!
  const deskZ = 7.25;
  const emitterBase = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.045, 0.14), mats.carbon);
  emitterBase.position.set(0, -1.78, deskZ + 0.06);
  g.add(emitterBase);
  const emitterStrip = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.018, 0.06), mats.cyanLed);
  emitterStrip.position.set(0, -1.752, deskZ + 0.06);
  g.add(emitterStrip);

  // Sculpted side control pods with tactile illuminated rotary dials & switches
  for (const dir of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.62), mats.carbon);
    pod.position.set(dir * 0.72, -1.765, 6.72);
    pod.rotation.y = dir * 0.22;
    g.add(pod);

    const podRim = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.016, 0.63), mats.brass);
    podRim.position.set(dir * 0.72, -1.795, 6.72);
    podRim.rotation.y = dir * 0.22;
    g.add(podRim);

    for (let b = 0; b < 5; b++) {
      const btn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.018, 0.022, 10),
        b % 2 === 0 ? mats.cyanLed : mats.amberLed
      );
      btn.position.set(dir * (0.64 + b * 0.032), -1.72, 6.56 + b * 0.068);
      g.add(btn);
    }
  }

  // Dual brushed-brass maglev thrust levers on screen-right pod (-X when looking +Z!)
  for (const off of [-0.045, 0.045]) {
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.022), mats.brass);
    stem.position.set(-0.68 + off, -1.66, 6.66);
    stem.rotation.x = 0.28;
    g.add(stem);
  }
  const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.16, 12), mats.walnut);
  tHandle.rotation.z = Math.PI / 2;
  tHandle.position.set(-0.68, -1.58, 6.69);
  g.add(tHandle);

  // Futuristic U-shaped brushed-brass & carbon steering yoke lowered slightly so HUD text stays 100% clear!
  const yokeCol = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.22, 12), mats.carbon);
  yokeCol.rotation.x = Math.PI / 2 - 0.26;
  yokeCol.position.set(0, -1.745, 6.46);
  g.add(yokeCol);

  const yokeBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.032, 0.036), mats.brass);
  yokeBar.position.set(0, -1.70, 6.34);
  g.add(yokeBar);
  for (const dir of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.10, 6, 10), mats.leatherDark);
    grip.position.set(dir * 0.19, -1.65, 6.34);
    grip.rotation.z = -dir * 0.14;
    g.add(grip);
  }

  // Central wide curved holographic telemetry HUD floating cleanly above yoke & inside windshield!
  // (bottom y = -1.64, top y = -1.04 at z = 7.31 => strictly below train_ext canopy yTop(7.31) = -0.20!)
  const hudCtrl = createCockpitHudController(track);
  const hudMat = createHoloHudMaterial(hudCtrl.texture, 0x5beaff);
  const hudGeo = createCurvedHudGeometry(1.56, 0.60, -0.36, 28);
  const hudMesh = new THREE.Mesh(hudGeo, hudMat);
  hudMesh.rotation.y = Math.PI;
  hudMesh.rotation.x = 0.05;
  hudMesh.position.set(0, -1.34, deskZ + 0.06);
  hudMesh.renderOrder = 14;
  g.add(hudMesh);

  // Subtle top/bottom cyan emitter ticks cradling the floating HUD
  for (const yOff of [-1.65, -1.02]) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.010, 0.014), mats.cyanLed);
    tick.position.set(0, yOff, deskZ + 0.08);
    g.add(tick);
  }

  // Left & Right secondary wing telemetry displays angled gracefully toward pilot/cabin
  for (const [side, dir] of [['right', -1], ['left', 1]]) {
    const wingTex = createSideWingTexture(side);
    const wingMat = createHoloHudMaterial(wingTex, side === 'left' ? 0xffcb74 : 0x5beaff);
    wingMat.uniforms.uOpacity.value = 0.88;
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.30), wingMat);
    wing.rotation.y = Math.PI + dir * 0.42;
    wing.rotation.x = 0.08;
    wing.position.set(dir * 1.04, -1.56, deskZ - 0.14);
    wing.renderOrder = 14;
    g.add(wing);
  }

  // Sleek brushed-brass windshield collar tracing cleanly just inside train_ext cowl (s = 0.39)
  const collarPts = [];
  for (let i = 0; i <= 24; i++) {
    const th = 0.04 * Math.PI + (i / 24) * 0.92 * Math.PI;
    collarPts.push(evalTrainExtNoseArch(0.39, th, 0.10));
  }
  const cowlCollar = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(collarPts), 24, 0.032, 8, false),
    mats.brass
  );
  g.add(cowlCollar);

  // Interior-facing curved reflection glass liner hugging train_ext windshield (s = 0.0..0.39)
  const noseLiner = new THREE.Mesh(
    createNoseWindshieldLinerGeometry(0.39, 14, 32, 0.10),
    mats.glass
  );
  noseLiner.renderOrder = 12;
  g.add(noseLiner);

  return { group: g, hudCtrl, hudMat, passengers };
}

/**
 * Assemble one full luxury panoramic car (Lead Car 1 or Lounge Car 2).
 */
function buildCar({ isLead, mats, haloTex, track, rand }) {
  const car = new THREE.Group();
  car.name = isLead ? 'train_int_car_01_lead' : 'train_int_car_02_lounge';
  const zMin = -CAR_HALF_LEN;
  // Main passenger body ends cleanly at z = +5.20 (LEAD_BODY_FRONT_Z) where train_ext's cockpit windshield starts!
  const zMax = isLead ? LEAD_BODY_FRONT_Z : CAR_HALF_LEN;

  const haloMats = [];
  const passengers = [];

  // 1. Sculpted cabin floor slab + center dark slate/runner deck
  const mainFloor = new THREE.Mesh(
    createFloorSlabGeometry(zMin, zMax, false, { zSegs: 24, halfWidthRatio: 1.0, yOffset: 0.0, thickness: 0.14 }),
    mats.floor
  );
  car.add(mainFloor);

  // 2. Tiered outboard lounge platforms (+0.16 m step up!) + recessed warm amber LED aisle cove strips
  const platZMax = isLead ? LEAD_BODY_FRONT_Z - 0.15 : CAR_HALF_LEN - 0.35;
  const platZMin = -CAR_HALF_LEN + 0.35;
  const platLen = platZMax - platZMin;
  const platCenterZ = (platZMin + platZMax) * 0.5;
  const aisleHW = 0.62;
  const platW = 0.96;

  for (const dir of [-1, 1]) {
    // Tiered walnut-clad riser platform
    const plat = new THREE.Mesh(
      new THREE.BoxGeometry(platW, 0.16, platLen),
      mats.walnut
    );
    plat.position.set(dir * (aisleHW + platW * 0.5), -3.48, platCenterZ);
    car.add(plat);

    // Chamfered brushed-brass step nosing lip overhanging the aisle
    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.026, platLen),
      mats.brass
    );
    nose.position.set(dir * (aisleHW - 0.015), -3.41, platCenterZ);
    car.add(nose);

    // Iconic continuous recessed warm amber LED runway strip tucked under the step lip!
    const aisleLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.024, platLen),
      mats.amberLed
    );
    aisleLed.position.set(dir * (aisleHW + 0.025), -3.495, platCenterZ);
    car.add(aisleLed);

    // Subtle brass floor inlay pinstripe lining the center aisle runner
    const inlay = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.008, zMax - zMin - 0.6),
      mats.brass
    );
    inlay.position.set(dir * 0.44, -3.555, (zMin + zMax) * 0.5);
    car.add(inlay);

    // Low sculptural aisle-edge brass kick-rail stanchions (never obstructs cabinPov!)
    const railZPts = [];
    for (let rz = platZMin + 0.4; rz <= platZMax - 0.4; rz += 0.8) {
      railZPts.push(new THREE.Vector3(dir * (aisleHW + 0.08), -3.26, rz));
    }
    const lowRail = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railZPts), 16, 0.012, 6, false),
      mats.brass
    );
    car.add(lowRail);
    for (let rz = platZMin + 0.4; rz <= platZMax - 0.4; rz += 2.8) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.14, 8), mats.brass);
      post.position.set(dir * (aisleHW + 0.08), -3.33, rz);
      car.add(post);
    }
  }

  // 3. Lower interior hull walls (walnut/carbon wainscot strictly below the panoramic beltline!)
  car.add(new THREE.Mesh(
    createLongitudinalShellGeometry(zMin, zMax, false, { zSegs: 28, mode: 'lowerLeft', inset: 0.02 }),
    mats.lowerWall
  ));
  car.add(new THREE.Mesh(
    createLongitudinalShellGeometry(zMin, zMax, false, { zSegs: 28, mode: 'lowerRight', inset: 0.02 }),
    mats.lowerWall
  ));

  // 4. Longitudinal brushed-brass waist sill rails + slender upper haunch purlins (zenith left 100% OPEN!)
  for (const dir of [-1, 1]) {
    car.add(new THREE.Mesh(
      createLongitudinalRailGeometry(
        zMin, zMax, false,
        (sec) => ({ x: dir * (sec.hwBelt - 0.04), y: sec.yBelt - 0.02 }),
        { zSegs: 28, radius: 0.052, radialSegs: 8 }
      ),
      mats.carbon
    ));
    car.add(new THREE.Mesh(
      createLongitudinalRailGeometry(
        zMin, zMax, false,
        (sec) => ({ x: dir * (sec.hwBelt - 0.075), y: sec.yBelt + 0.015 }),
        { zSegs: 28, radius: 0.024, radialSegs: 8 }
      ),
      mats.brass
    ));
    car.add(new THREE.Mesh(
      createLongitudinalRailGeometry(
        zMin + 0.4, zMax - 0.3, false,
        (sec) => ({ x: dir * (sec.hwBelt - 0.09), y: sec.yBelt - 0.09 }),
        { zSegs: 24, radius: 0.011, radialSegs: 5 }
      ),
      mats.ribLed
    ));
    const thetaPurlin = dir > 0 ? 0.20 * Math.PI : 0.80 * Math.PI;
    car.add(new THREE.Mesh(
      createLongitudinalRailGeometry(
        zMin, zMax, false,
        (sec) => {
          const p = sampleDomePoint(sec, thetaPurlin, 0.05);
          return { x: p.x, y: p.y };
        },
        { zSegs: 24, radius: 0.017, radialSegs: 6 }
      ),
      mats.brass
    ));
  }

  // 5. Sculpted brushed-brass & matte-carbon structural panoramic arch ribs!
  // EXACT Z alignment with train_ext's titanium ribs so zero double-hoops appear!
  const ribZs = isLead
    ? [-10.86, -7.68, -4.49, -1.31, 1.88, 5.06]
    : [-10.86, -7.76, -4.65, -1.55, 1.55, 4.65, 7.76, 10.86];

  for (const rz of ribZs) {
    // Outer matte-carbon structural rib core nestled strictly inside train_ext titanium rib
    const ribCore = new THREE.Mesh(
      createArchRibGeometry(rz, false, { depthZ: 0.16, radialThick: 0.115, domeSegs: 36, inset: 0.020 }),
      mats.carbon
    );
    car.add(ribCore);

    // Inner gleaming brushed-brass sculpted flange ribbon
    const ribBrass = new THREE.Mesh(
      createArchRibGeometry(rz, false, { depthZ: 0.088, radialThick: 0.038, domeSegs: 36, inset: 0.10 }),
      mats.brass
    );
    car.add(ribBrass);

    // Warm recessed hairline diffuser strips along the lower haunches (fading clear of zenith!)
    for (const [t0, t1] of [[0.03 * Math.PI, 0.22 * Math.PI], [0.78 * Math.PI, 0.97 * Math.PI]]) {
      const strip = new THREE.Mesh(
        createArchRibGeometry(rz, false, {
          depthZ: 0.020,
          radialThick: 0.018,
          domeSegs: 12,
          inset: 0.128,
          thetaMin: t0,
          thetaMax: t1,
          includeLowerWalls: false
        }),
        mats.ribLed
      );
      car.add(strip);
    }
  }

  // 6. Crystal-clear panoramic curved interior glass vault (with custom Fresnel reflection shader!)
  const glassDome = new THREE.Mesh(
    createLongitudinalShellGeometry(zMin, zMax, false, { zSegs: 32, thetaSegs: 40, mode: 'dome', inset: 0.035 }),
    mats.glass
  );
  glassDome.renderOrder = 12;
  car.add(glassDome);

  // 7. Luxury tiered lounge suites + seated passengers gazing upward in awe!
  const seatRows = isLead
    ? [-8.6, -5.6, -2.6, 0.4, 3.35] // Row at 3.35 flanks cabinPov (+4.0) low on left/right corners!
    : [-8.4, -5.6, -2.8, 0.0, 2.8, 5.6, 8.4];

  for (let ri = 0; ri < seatRows.length; ri++) {
    const rz = seatRows[ri];
    for (const dir of [-1, 1]) {
      // On Car 2, turn row z=-2.8 slightly backward toward a central social cocktail table for variety!
      const isSocialRear = !isLead && rz === -2.8;
      const sx = dir * 1.18;
      const sy = -3.40; // rests cleanly on tiered lounge platform

      const seatObj = createLoungeSeat({ mats, haloTex, side: dir, isCaptain: false, includeLamp: true, rand });
      seatObj.group.position.set(sx, sy, rz);
      // Angle gracefully inward 18 deg toward center-forward vista (or facing aft for social lounge)
      seatObj.group.rotation.y = isSocialRear ? Math.PI - dir * 0.28 : -dir * 0.30;
      car.add(seatObj.group);
      if (seatObj.haloMat) haloMats.push(seatObj.haloMat);

      // Populate ~78% of suites with sculpted silhouettes gazing upward in awe
      if (rand() > 0.20) {
        const pax = createPassengerSilhouette({ mats, side: dir, rand, isCaptain: false });
        seatObj.group.add(pax.group);
        passengers.push(pax);
      }
    }
  }

  // Car 2 social lounge centerpiece tables between facing rows z=-2.8 and z=0.0
  if (!isLead) {
    for (const dir of [-1, 1]) {
      const tableG = new THREE.Group();
      tableG.position.set(dir * 1.18, -3.40, -1.4);
      const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.04, 16), mats.brass);
      tBase.position.y = 0.02;
      const tStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.56, 12), mats.brass);
      tStem.position.y = 0.30;
      const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 0.032, 24), mats.walnut);
      tTop.position.y = 0.59;
      const tRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 8, 28), mats.brass);
      tRim.rotation.x = Math.PI / 2;
      tRim.position.y = 0.60;
      // Glowing miniature ambient table candle-lamp casting luxury golden glow
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.14, 12), mats.brass);
      lampBase.position.set(0, 0.67, 0);
      const lampGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.09, 12), mats.warmFilament);
      lampGlow.position.set(0, 0.78, 0);
      const tHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex,
        color: 0xffc670,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      tHalo.position.set(0, 0.78, 0);
      tHalo.scale.set(0.55, 0.55, 1);
      haloMats.push(tHalo.material);

      tableG.add(tBase, tStem, tTop, tRim, lampBase, lampGlow, tHalo);
      car.add(tableG);
    }
  }

  // 8. Bulkhead portal frames & etched signage plaques
  if (isLead) {
    car.add(buildPortalBulkhead(-CAR_HALF_LEN + 0.18, true, mats, 'CAR 01 · PANORAMA', 'ABYSSAL EXPRESS // OBSERVATION', true, false));
  } else {
    car.add(buildPortalBulkhead(CAR_HALF_LEN - 0.18, false, mats, 'CAR 02 · LOUNGE', 'ABYSSAL EXPRESS // SALON', false, false));
    car.add(buildPortalBulkhead(-CAR_HALF_LEN + 0.18, false, mats, 'CAR 03 · SUITES', 'PRESSURIZED CORRIDOR AFT', true, true));
  }

  // 9. Conductor cockpit in Lead Car nose
  let cockpit = null;
  if (isLead) {
    cockpit = buildConductorCockpit({ mats, track });
    car.add(cockpit.group);
    passengers.push(...cockpit.passengers);
  }

  // 10. Delicate subtle floating light dust motes (very sparse, keeps panoramic dome crystal clean)
  const moteCount = isLead ? 42 : 34;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3 + 0] = (rand() - 0.5) * 3.1;
    motePositions[i * 3 + 1] = -3.1 + rand() * 2.5;
    motePositions[i * 3 + 2] = zMin + 1.0 + rand() * (zMax - zMin - 3.0);
    moteSeeds[i] = rand() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffe4b5,
    size: 0.032,
    map: haloTex,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  car.add(motes);

  // 11. Subtle local accent PointLights (NO DirectionalLight / HemisphereLight!)
  // Positioned at mid-cabin waist height (y=-2.65) so zero hotspot dot hits the dark spine overhead!
  const lights = [];
  if (isLead) {
    const lMid = new THREE.PointLight(0xffb569, 2.0, 11.5, 2);
    lMid.position.set(0, -2.65, -3.0);
    const lFwd = new THREE.PointLight(0xffb970, 1.8, 10.0, 2);
    lFwd.position.set(0, -2.60, 2.8);
    const lCockpit = new THREE.PointLight(0x63e8ff, 0.80, 6.0, 2);
    lCockpit.position.set(0, -1.35, 6.75);
    car.add(lMid, lFwd, lCockpit);
    lights.push(lMid, lFwd, lCockpit);
  } else {
    const lA = new THREE.PointLight(0xffb569, 2.0, 11.5, 2);
    lA.position.set(0, -2.65, -4.0);
    const lB = new THREE.PointLight(0xffba74, 2.0, 11.5, 2);
    lB.position.set(0, -2.65, 4.0);
    car.add(lA, lB);
    lights.push(lA, lB);
  }

  return { group: car, cockpit, passengers, haloMats, lights, motes, moteSeeds };
}

/**
 * Build the flexible accordion inter-car bellows gangway (1.6 m gap between Car 1 and Car 2).
 */
function buildBellowsGangway(mats) {
  const g = new THREE.Group();
  g.name = 'train_int_bellows';
  const folds = 7;
  const span = 1.85; // slight overlap into car ends prevents any seam gap on tight turns!
  const hw = 0.86;

  // Floor bridge plate
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, span + 0.12), mats.darkMetal);
  bridge.position.y = -3.56;
  g.add(bridge);

  for (const dir of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.018, span), mats.amberLed);
    strip.position.set(dir * 0.56, -3.505, 0);
    g.add(strip);
  }

  for (let i = 0; i < folds; i++) {
    const z = -span * 0.5 + (i / (folds - 1)) * span;
    const isOuter = i % 2 === 0;
    const wOff = isOuter ? 0.06 : -0.05;
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-(hw + wOff), -3.54, z),
      new THREE.Vector3(-(hw + wOff), -1.78, z),
      new THREE.Vector3(-(hw * 0.52), -1.16 + wOff * 0.6, z),
      new THREE.Vector3(0, -1.08 + wOff * 0.6, z),
      new THREE.Vector3(hw * 0.52, -1.16 + wOff * 0.6, z),
      new THREE.Vector3(hw + wOff, -1.78, z),
      new THREE.Vector3(hw + wOff, -3.54, z)
    ]);
    const foldTube = new THREE.Mesh(
      new THREE.TubeGeometry(archCurve, 20, 0.075, 6, false),
      isOuter ? mats.bellows : mats.darkMetal
    );
    g.add(foldTube);
  }

  return g;
}

export async function createModule({ renderer, seed = 20261218, track, shared }) {
  const rand = track.mulberry32(seed ^ 0x51a7c3);
  const root = new THREE.Group();
  root.name = 'train_int';

  const arcTable = createArcTable(track);
  const { mats, haloTex } = createMaterialLibrary(rand);

  const car1 = buildCar({ isLead: true, mats, haloTex, track, rand });
  const car2 = buildCar({ isLead: false, mats, haloTex, track, rand });
  const bellows = buildBellowsGangway(mats);

  root.add(car1.group, car2.group, bellows);

  const allPassengers = [...car1.passengers, ...car2.passengers];
  const allHaloMats = [...car1.haloMats, ...car2.haloMats];

  // Required camera anchors (updated every frame in world coordinates!)
  const cabinPov = new THREE.Object3D();
  cabinPov.name = 'cabinPov';
  cabinPov.userData = {
    localOffset: { right: 0, up: -1.6, forward: 4.0 },
    clearZenithNote: 'Unobstructed 180° panoramic skylight overhead (z=+1.5..+5.2m clear bay, crown +0.45m, ribs only every 4m, no spine beam).'
  };

  const cockpitPov = new THREE.Object3D();
  cockpitPov.name = 'cockpitPov';
  cockpitPov.userData = {
    localOffset: { right: 0, up: -1.32, forward: 5.85 },
    clearZenithNote: 'Forward cockpit view directly above walnut deck & live holographic telemetry HUD looking out curved nose glass.'
  };

  const zoneTintMap = {
    coral:     { tint: 0x8beeff, caustic: 0x45e8ff, rib: 0xffb866, hud: 0x5beaff, warmBoost: 0.90 },
    kelp:      { tint: 0x7effcc, caustic: 0x42ffb8, rib: 0xffbc6b, hud: 0x52ffbb, warmBoost: 1.00 },
    vents:     { tint: 0xffb478, caustic: 0xff7b38, rib: 0xffa452, hud: 0xff9a4d, warmBoost: 1.15 },
    leviathan: { tint: 0x7e8cff, caustic: 0xd068ff, rib: 0xffaa60, hud: 0x829aff, warmBoost: 1.30 },
    breach:    { tint: 0xbaf6ff, caustic: 0xffffff, rib: 0xffcb7d, hud: 0x7ff2ff, warmBoost: 1.05 },
    harbor:    { tint: 0xffd299, caustic: 0xff9c5c, rib: 0xffc670, hud: 0xffc46b, warmBoost: 0.82 }
  };
  const tmpTint = new THREE.Color();
  const tmpCaustic = new THREE.Color();
  const tmpRib = new THREE.Color();
  const tmpHud = new THREE.Color();
  const tmpRear1 = new THREE.Vector3();
  const tmpFront2 = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();

  function update(t) {
    const tc = Math.max(0, Math.min(track.DURATION, t));
    const s1 = track.trainS(tc);
    const f1 = track.getFrame(s1);

    // Articulate Car 2 cleanly behind Car 1 along true curve arc-length (23.6 m center spacing)
    const s2 = arcTable.offsetS(s1, -CAR_SPACING_M);
    const f2 = track.getFrame(s2);

    car1.group.position.copy(f1.pos);
    car1.group.quaternion.copy(f1.quaternion);

    car2.group.position.copy(f2.pos);
    car2.group.quaternion.copy(f2.quaternion);

    // Span flexible bellows smoothly between Car 1 rear portal and Car 2 front portal
    tmpRear1.copy(f1.pos).addScaledVector(f1.tangent, -CAR_HALF_LEN);
    tmpFront2.copy(f2.pos).addScaledVector(f2.tangent, CAR_HALF_LEN);
    tmpMid.addVectors(tmpRear1, tmpFront2).multiplyScalar(0.5);
    bellows.position.copy(tmpMid);
    bellows.quaternion.copy(f1.quaternion).slerp(f2.quaternion, 0.5);

    // Exact world-space anchors
    cabinPov.position.copy(f1.pos)
      .addScaledVector(f1.up, -1.6)
      .addScaledVector(f1.tangent, 4.0);
    cabinPov.quaternion.copy(f1.quaternion);
    cabinPov.updateMatrixWorld(true);

    cockpitPov.position.copy(f1.pos)
      .addScaledVector(f1.up, -1.32)
      .addScaledVector(f1.tangent, 5.85);
    cockpitPov.quaternion.copy(f1.quaternion);
    cockpitPov.updateMatrixWorld(true);

    // Compute live train velocity (km/h) using symmetric finite difference on track arc length
    const dt = 0.08;
    const sA = track.trainS(Math.max(0, tc - dt));
    const sB = track.trainS(Math.min(track.DURATION, tc + dt));
    const actualDt = Math.max(1e-4, Math.min(track.DURATION, tc + dt) - Math.max(0, tc - dt));
    const speedKmh = Math.max(0, ((arcTable.sToMeters(sB) - arcTable.sToMeters(sA)) / actualDt) * 3.6);

    // Update live holographic telemetry HUD in conductor cockpit
    if (car1.cockpit) {
      car1.cockpit.hudCtrl.draw({
        t: tc,
        s: s1,
        depth: f1.depth,
        y: f1.pos.y,
        speedKmh,
        zone: f1.zone
      });
      car1.cockpit.hudMat.uniforms.uTime.value = tc;
    }

    // Zone-adaptive panoramic glass & subtle warm interior mood
    const zCfg = zoneTintMap[f1.zone] || zoneTintMap.coral;
    tmpTint.setHex(zCfg.tint);
    tmpCaustic.setHex(zCfg.caustic);
    tmpRib.setHex(zCfg.rib);
    tmpHud.setHex(zCfg.hud);

    const depthNorm = THREE.MathUtils.clamp(f1.depth / 340, 0, 1);
    const breachDist = Math.abs(tc - track.BREACH_TIME);
    const breachFlash = Math.exp(-(breachDist * breachDist) / 2.2);

    mats.glass.uniforms.uTime.value = tc;
    mats.glass.uniforms.uDepthNorm.value = depthNorm;
    mats.glass.uniforms.uWarmStrength.value = 0.72 + depthNorm * 0.55;
    mats.glass.uniforms.uTint.value.lerp(tmpTint, 1.0);
    mats.glass.uniforms.uCausticColor.value.lerp(tmpCaustic, 1.0);
    mats.glass.uniforms.uBreachFlash.value = breachFlash;

    if (car1.cockpit) {
      car1.cockpit.hudMat.uniforms.uAccent.value.copy(tmpHud);
    }

    mats.ribLed.emissive.copy(tmpRib);
    mats.ribLed.emissiveIntensity = 1.25 + depthNorm * 0.55;
    mats.amberLed.emissiveIntensity = 1.9 + depthNorm * 0.55;

    // Drive dynamic Fresnel rim-light tints on passenger silhouettes matching exterior biome!
    for (const pMat of [mats.passengerA, mats.passengerB, mats.passengerCaptain]) {
      pMat.uniforms.uSkyRim.value.copy(tmpTint);
      pMat.uniforms.uRimStrength.value = 0.48 + depthNorm * 0.16;
    }

    // Gentle local accent light balance (brighter brass gleam in dark abyss, softer in bright sunset)
    for (const l of car1.lights) {
      const base = l.color.b > 0.7 ? 0.78 : (l === car1.lights[0] ? 2.0 : 1.8);
      l.intensity = base * zCfg.warmBoost;
    }
    for (const l of car2.lights) {
      l.intensity = 2.15 * zCfg.warmBoost;
    }

    // Subtle reading halo shimmer (deterministic sine wave)
    for (let i = 0; i < allHaloMats.length; i++) {
      allHaloMats[i].opacity = 0.36 + 0.08 * Math.sin(tc * 1.4 + i * 1.7) + depthNorm * 0.14;
    }

    // Subtle passenger breathing & awe head tracking upward
    for (let i = 0; i < allPassengers.length; i++) {
      const p = allPassengers[i];
      p.torsoPivot.rotation.x = p.baseRecline + Math.sin(tc * 0.85 + p.phase) * 0.015;
      p.headPivot.rotation.x = p.baseTiltUp + Math.sin(tc * 0.48 + p.phase * 1.3) * 0.045;
      p.headPivot.rotation.y = p.baseYaw + Math.sin(tc * 0.32 + p.phase * 0.7) * 0.08;
    }

    // Deterministic gentle drift of subtle cabin dust motes
    for (const cObj of [car1, car2]) {
      const posAttr = cObj.motes.geometry.attributes.position;
      const baseArr = cObj.motes.userData.basePositions || (cObj.motes.userData.basePositions = new Float32Array(posAttr.array));
      const seeds = cObj.moteSeeds;
      for (let i = 0; i < seeds.length; i++) {
        const ph = seeds[i];
        posAttr.setXYZ(
          i,
          baseArr[i * 3 + 0] + Math.sin(tc * 0.35 + ph) * 0.08,
          baseArr[i * 3 + 1] + Math.cos(tc * 0.28 + ph * 1.3) * 0.06,
          baseArr[i * 3 + 2] + Math.sin(tc * 0.22 + ph * 0.7) * 0.10
        );
      }
      posAttr.needsUpdate = true;
    }
  }

  // Initialize deterministic state at t = 0
  update(0);

  return {
    root,
    update,
    anchors: { cabinPov, cockpitPov }
  };
}
