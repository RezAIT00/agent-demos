import * as THREE from 'three';
import {
  createVolumetricConeMaterial,
  buildSpotlightConeMesh,
  createBubbleStream
} from './shaders.js';

// Shared helper: creates a rich shrouded Kort-nozzle propeller with stator vanes + 5 pitched blades
function buildShroudedPropeller(materials, {
  radius = 0.62,
  length = 0.68,
  bladeCount = 5,
  cavitationGlow = false,
  cavColor = 0x5be8ff
} = {}) {
  const group = new THREE.Group();

  // Tapered Kort nozzle outer profile via LatheGeometry
  const pts = [
    new THREE.Vector2(radius * 0.94, -length * 0.48),
    new THREE.Vector2(radius * 1.07, -length * 0.48),
    new THREE.Vector2(radius * 1.15, -length * 0.10),
    new THREE.Vector2(radius * 1.14,  length * 0.32),
    new THREE.Vector2(radius * 1.04,  length * 0.50),
    new THREE.Vector2(radius * 0.95,  length * 0.46),
    new THREE.Vector2(radius * 0.93,  length * 0.05),
    new THREE.Vector2(radius * 0.94, -length * 0.48)
  ];
  const shroudGeo = new THREE.LatheGeometry(pts, 24);
  shroudGeo.rotateX(Math.PI / 2);
  const shroud = new THREE.Mesh(shroudGeo, materials.titaniumDark);
  group.add(shroud);

  // Protective aft ring & stator cross-vanes
  const vaneGeo = new THREE.BoxGeometry(radius * 1.88, radius * 0.09, length * 0.16);
  const v1 = new THREE.Mesh(vaneGeo, materials.titanium);
  v1.position.z = -length * 0.34;
  group.add(v1);
  const v2 = v1.clone();
  v2.rotation.z = Math.PI / 2;
  group.add(v2);

  // Optional hazard lip ring
  const lipGeo = new THREE.TorusGeometry(radius * 1.06, radius * 0.055, 8, 24);
  const lip = new THREE.Mesh(lipGeo, materials.yellowPaint);
  lip.position.z = length * 0.46;
  group.add(lip);

  // Optional subtle electric-thruster rim glow inside shroud
  if (cavitationGlow) {
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.93, radius * 0.045, 8, 24),
      new THREE.MeshBasicMaterial({ color: cavColor, transparent: true, opacity: 0.72 })
    );
    glowRing.position.z = -length * 0.05;
    group.add(glowRing);
  }

  // Spinning rotor hub + pitched blades
  const rotor = new THREE.Group();
  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.13, length * 0.72, 12);
  hubGeo.rotateX(Math.PI / 2);
  rotor.add(new THREE.Mesh(hubGeo, materials.bronze));

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(radius * 0.32, radius * 0.18, radius * 0.88, radius * 0.14);
  bladeShape.quadraticCurveTo(radius * 0.95, 0.0, radius * 0.84, -radius * 0.18);
  bladeShape.quadraticCurveTo(radius * 0.30, -radius * 0.16, 0, -radius * 0.05);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: radius * 0.032, bevelEnabled: false });
  bladeGeo.translate(0, 0, -radius * 0.016);

  for (let i = 0; i < bladeCount; i++) {
    const bPivot = new THREE.Group();
    bPivot.rotation.z = (i / bladeCount) * Math.PI * 2;
    const bMesh = new THREE.Mesh(bladeGeo, materials.bronze);
    bMesh.rotation.x = 0.58; // hydrodynamic pitch
    bPivot.add(bMesh);
    rotor.add(bPivot);
  }
  rotor.position.z = 0.02;
  group.add(rotor);

  return { group, rotor };
}

// Detailed warm-lit cockpit interior sitting inside an acrylic dome viewport
function buildCockpitInterior(materials, textures, { radius = 1.15, dualSeat = false } = {}) {
  const g = new THREE.Group();

  // Warm backlit inner bulkhead hemisphere (rear half: z <= 0)
  const bulkheadGeo = new THREE.SphereGeometry(radius * 0.94, 20, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
  bulkheadGeo.rotateX(Math.PI / 2);
  const bulkheadMat = new THREE.MeshStandardMaterial({
    color: 0x4b331f,
    emissive: 0xff942e,
    emissiveIntensity: 0.92,
    roughness: 0.65,
    metalness: 0.2,
    side: THREE.BackSide
  });
  g.add(new THREE.Mesh(bulkheadGeo, bulkheadMat));

  // Floor deck plate
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 0.84, 0.12, 16),
    materials.titaniumDark
  );
  floor.position.set(0, -radius * 0.52, -0.05);
  g.add(floor);

  // Pilot seat(s) & crew silhouette(s)
  const seatOffsets = dualSeat ? [-radius * 0.30, radius * 0.30] : [0];
  for (const sx of seatOffsets) {
    const seat = new THREE.Group();
    seat.position.set(sx, -radius * 0.26, -radius * 0.22);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.12), materials.titaniumDark);
    back.position.y = 0.16;
    back.rotation.x = -0.14;
    seat.add(back);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), materials.seatOrange);
    cushion.position.set(0, -0.15, 0.18);
    seat.add(cushion);

    // Stylized crew silhouette inside warm backlit glass
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 6, 10), materials.crewSuit);
    torso.position.set(0, 0.08, 0.10);
    seat.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), materials.crewHelmet);
    head.position.set(0, 0.38, 0.12);
    seat.add(head);
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 10, 8, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.45),
      new THREE.MeshBasicMaterial({ color: 0xffd18a })
    );
    visor.position.set(0, 0.39, 0.16);
    seat.add(visor);
    g.add(seat);
  }

  // Curved glowing warm instrument console facing crew, visible from outside
  const consoleMat = new THREE.MeshStandardMaterial({
    map: textures.console,
    emissiveMap: textures.console,
    emissive: 0xffb866,
    emissiveIntensity: 1.95,
    roughness: 0.25,
    metalness: 0.1,
    side: THREE.DoubleSide
  });
  const dashGeo = new THREE.BoxGeometry(radius * 1.18, radius * 0.46, 0.14);
  const dash = new THREE.Mesh(dashGeo, materials.titaniumDark);
  dash.position.set(0, -radius * 0.25, radius * 0.32);
  dash.rotation.x = -0.35;
  g.add(dash);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.08, radius * 0.38), consoleMat);
  screen.position.set(0, -radius * 0.22, radius * 0.395);
  screen.rotation.x = -0.35;
  g.add(screen);

  // Backlit inner screen glow visible straight into the cockpit from front
  const backGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 0.84, radius * 0.24),
    new THREE.MeshBasicMaterial({ map: textures.console, color: 0xffd8a0, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  backGlow.position.set(0, -radius * 0.24, radius * 0.22);
  backGlow.rotation.x = -0.35;
  g.add(backGlow);

  // Overhead warm tungsten cabin light strip
  const lampStrip = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 0.65, 0.06, 0.14),
    new THREE.MeshBasicMaterial({ color: 0xffe0a8 })
  );
  lampStrip.position.set(0, radius * 0.72, 0.04);
  g.add(lampStrip);

  // Warm interior glow core sphere (subtle additive haze inside dome)
  const haze = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.82, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xff9d3b,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  g.add(haze);

  // Steering yoke
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 12), materials.titanium);
  yoke.position.set(dualSeat ? -radius * 0.30 : 0, -radius * 0.06, radius * 0.22);
  g.add(yoke);

  return g;
}

// Detailed 7-DOF articulated robotic manipulator arm with hydraulic rod + twin pincer jaws
function buildManipulatorArm(materials, textures, { side = 1, scale = 1.0 } = {}) {
  const root = new THREE.Group();

  // Shoulder turret base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * scale, 0.24 * scale, 0.24 * scale, 12), materials.titaniumDark);
  base.rotation.x = Math.PI / 2;
  root.add(base);

  const yawPivot = new THREE.Group();
  root.add(yawPivot);

  // Upper boom
  const upperLen = 1.25 * scale;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.16 * scale, 0.19 * scale, upperLen), materials.yellowPaint);
  upper.position.z = upperLen * 0.5;
  yawPivot.add(upper);

  // Hydraulic actuator cylinder on upper boom
  const pistonOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.055 * scale, upperLen * 0.65, 8), materials.titaniumDark);
  pistonOuter.rotation.x = Math.PI / 2;
  pistonOuter.position.set(0, 0.16 * scale, upperLen * 0.35);
  yawPivot.add(pistonOuter);
  const pistonRod = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * scale, 0.032 * scale, upperLen * 0.45, 8), materials.chrome);
  pistonRod.rotation.x = Math.PI / 2;
  pistonRod.position.set(0, 0.16 * scale, upperLen * 0.72);
  yawPivot.add(pistonRod);

  // Elbow pivot
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, 0, upperLen);
  yawPivot.add(elbowPivot);

  const elbowJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * scale, 0.13 * scale, 0.26 * scale, 12), materials.titaniumDark);
  elbowJoint.rotation.z = Math.PI / 2;
  elbowPivot.add(elbowJoint);

  // Forearm
  const foreLen = 1.08 * scale;
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * scale, 0.095 * scale, foreLen, 10), materials.titanium);
  forearm.rotation.x = Math.PI / 2;
  forearm.position.z = foreLen * 0.5;
  elbowPivot.add(forearm);

  // Flexible hydraulic hose loop
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08 * side * scale, 0.09 * scale, 0.1 * scale),
    new THREE.Vector3(0.18 * side * scale, 0.22 * scale, foreLen * 0.45),
    new THREE.Vector3(0.08 * side * scale, 0.06 * scale, foreLen * 0.92)
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.022 * scale, 6, false), materials.rubber);
  elbowPivot.add(hose);

  // Wrist pivot + tiny LED work lamp
  const wristPivot = new THREE.Group();
  wristPivot.position.set(0, 0, foreLen);
  elbowPivot.add(wristPivot);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.08 * scale, 0.20 * scale, 10), materials.hazard);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.z = 0.08 * scale;
  wristPivot.add(wrist);

  const wristLamp = new THREE.Mesh(new THREE.SphereGeometry(0.045 * scale, 8, 8), new THREE.MeshBasicMaterial({ color: 0xe6faff }));
  wristLamp.position.set(0, 0.12 * scale, 0.10 * scale);
  wristPivot.add(wristLamp);

  const wristFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textures.halo, color: 0xccf4ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.72 })
  );
  wristFlare.position.copy(wristLamp.position);
  wristFlare.scale.setScalar(0.55 * scale);
  wristPivot.add(wristFlare);

  // Twin articulated jaws
  const jawGeo = new THREE.BoxGeometry(0.045 * scale, 0.11 * scale, 0.44 * scale);
  const jawL = new THREE.Mesh(jawGeo, materials.chrome);
  jawL.position.set(-0.09 * scale, 0, 0.34 * scale);
  wristPivot.add(jawL);
  const jawR = new THREE.Mesh(jawGeo, materials.chrome);
  jawR.position.set(0.09 * scale, 0, 0.34 * scale);
  wristPivot.add(jawR);

  return { root, yawPivot, elbowPivot, wristPivot, jawL, jawR, side };
}

// Floodlight pod with emissive lens, additive flare sprite, and dramatic volumetric cone
function buildSpotlightPod(materials, textures, {
  radius = 0.22,
  coneColor = 0xc8efff,
  coreColor = 0xffffff,
  coneLength = 54.0,
  coneRadius = 11.5,
  opacity = 0.22,
  power = 2.35
} = {}) {
  const pivot = new THREE.Group();

  const housing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.15, radius * 0.9, radius * 1.8, 12), materials.titaniumDark);
  housing.rotation.x = Math.PI / 2;
  housing.position.z = -radius * 0.6;
  pivot.add(housing);

  const lensMat = new THREE.MeshBasicMaterial({ color: coreColor });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.98, 14), lensMat);
  lens.position.z = radius * 0.32;
  pivot.add(lens);

  const flare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.halo,
      color: coneColor,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  flare.scale.setScalar(radius * 18.0);
  flare.position.z = radius * 0.4;
  pivot.add(flare);

  const coneMat = createVolumetricConeMaterial({
    color: coneColor,
    coreColor,
    opacity,
    power,
    length: coneLength
  });
  const cone = buildSpotlightConeMesh({
    topRadius: radius * 0.85,
    bottomRadius: coneRadius,
    length: coneLength,
    radialSegments: 28,
    material: coneMat
  });
  cone.position.z = radius * 0.25;
  pivot.add(cone);

  return { pivot, coneMat, flare, coneLength };
}

// Navigation strobe light with additive glow halo sprite
function buildStrobe(color, textures, size = 0.11, haloScale = 1.65) {
  const group = new THREE.Group();
  const bulbMat = new THREE.MeshBasicMaterial({ color });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), bulbMat);
  group.add(bulb);

  const haloMat = new THREE.SpriteMaterial({
    map: textures.halo,
    color,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(haloScale);
  group.add(halo);

  return { group, bulbMat, halo, haloMat, baseScale: haloScale, baseColor: color };
}

export function createSubMaterials(textures) {
  return {
    yellowPaint: new THREE.MeshStandardMaterial({
      map: textures.yellowHull,
      roughnessMap: textures.yellowRough,
      bumpMap: textures.yellowBump,
      bumpScale: 0.035,
      metalness: 0.28,
      roughness: 0.42
    }),
    whitePaint: new THREE.MeshStandardMaterial({
      map: textures.whiteHull,
      metalness: 0.22,
      roughness: 0.28
    }),
    titanium: new THREE.MeshStandardMaterial({
      map: textures.titanium,
      metalness: 0.78,
      roughness: 0.36
    }),
    titaniumDark: new THREE.MeshStandardMaterial({
      color: 0x1e252e,
      metalness: 0.72,
      roughness: 0.44
    }),
    hazard: new THREE.MeshStandardMaterial({
      map: textures.hazard,
      metalness: 0.2,
      roughness: 0.5
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xcad6e2,
      metalness: 0.92,
      roughness: 0.18
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: 0xc79244,
      metalness: 0.86,
      roughness: 0.28
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: 0x14161a,
      metalness: 0.05,
      roughness: 0.88
    }),
    seatOrange: new THREE.MeshStandardMaterial({
      color: 0xd94d1e,
      metalness: 0.05,
      roughness: 0.72
    }),
    crewSuit: new THREE.MeshStandardMaterial({
      color: 0xe67c22,
      metalness: 0.05,
      roughness: 0.65
    }),
    crewHelmet: new THREE.MeshStandardMaterial({
      color: 0xf4f6f9,
      metalness: 0.2,
      roughness: 0.25
    }),
    crimson: new THREE.MeshStandardMaterial({
      color: 0xd43818,
      metalness: 0.3,
      roughness: 0.38
    }),
    domeGlass: new THREE.MeshPhysicalMaterial({
      color: 0xbcebff,
      roughness: 0.05,
      metalness: 0.12,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.0,
      depthWrite: false
    })
  };
}

// =====================================================================
// CLASS A: Heavy Yellow Industrial Work Sub ("HADAL TITAN")
// =====================================================================
export function buildYellowWorkSub(materials, textures, rand, options = {}) {
  const {
    scale = 1.0,
    withPointLight = false,
    coneLength = 60.0,
    coneColor = 0xc6eeff,
    coneOpacity = 0.23
  } = options;

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(scale);
  group.add(body);

  // Main streamlined pressure hull via Lathe
  const hullPts = [
    new THREE.Vector2(0.01, -3.9),
    new THREE.Vector2(0.58, -3.6),
    new THREE.Vector2(1.06, -2.7),
    new THREE.Vector2(1.42, -1.2),
    new THREE.Vector2(1.56,  0.4),
    new THREE.Vector2(1.52,  1.6),
    new THREE.Vector2(1.36,  2.25)
  ];
  const hullGeo = new THREE.LatheGeometry(hullPts, 24);
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, materials.yellowPaint);
  hull.scale.set(1.16, 0.94, 1.0);
  body.add(hull);

  // Heavy lower titanium ballast keel sled & twin skids
  const keel = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.55, 5.2), materials.titaniumDark);
  keel.position.set(0, -1.22, -0.15);
  body.add(keel);

  for (const sx of [-1.25, 1.25]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 6.2), materials.titanium);
    skid.position.set(sx, -1.62, 0.05);
    body.add(skid);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8), materials.hazard);
    tip.rotation.z = Math.PI / 2;
    tip.position.set(sx, -1.48, 3.12);
    body.add(tip);
    for (const sz of [-1.8, 0.0, 1.8]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.52, 8), materials.titaniumDark);
      strut.position.set(sx * 0.92, -1.36, sz);
      strut.rotation.z = sx * -0.18;
      body.add(strut);
    }
  }

  // Upper syntactic foam cowling & side ballast tanks
  const cowling = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 4.4), materials.yellowPaint);
  cowling.position.set(0, 1.18, -0.45);
  body.add(cowling);

  // Side pressurized yellow cylindrical buoyancy pods with hazard bands
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 3.1, 8, 16), materials.yellowPaint);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx * 1.62, 0.08, -0.42);
    body.add(pod);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.485, 0.485, 0.34, 16), materials.hazard);
    band.rotation.x = Math.PI / 2;
    band.position.set(sx * 1.62, 0.08, 0.52);
    body.add(band);
  }

  // Heavy forward roll-bar bumper ring around cockpit dome
  const collar = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.14, 12, 28), materials.titaniumDark);
  collar.position.set(0, 0.05, 2.08);
  body.add(collar);

  const bumper = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.07, 8, 28, Math.PI * 1.15), materials.hazard);
  bumper.rotation.z = Math.PI * 0.92;
  bumper.position.set(0, -0.05, 2.48);
  body.add(bumper);

  // Glowing cockpit interior + Acrylic Dome Viewport
  const cockpit = buildCockpitInterior(materials, textures, { radius: 1.24, dualSeat: true });
  cockpit.position.set(0, 0.05, 2.08);
  body.add(cockpit);

  const domeGeo = new THREE.SphereGeometry(1.32, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.58);
  domeGeo.rotateX(Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, materials.domeGlass);
  dome.position.set(0, 0.05, 2.08);
  dome.renderOrder = 8;
  body.add(dome);

  // Dorsal conning sail hatch, lift hook, sonar dome, whip antennas
  const sail = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.85, 16), materials.yellowPaint);
  sail.position.set(0, 1.82, 0.35);
  body.add(sail);
  const hatchRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.075, 8, 20), materials.titaniumDark);
  hatchRim.rotation.x = Math.PI / 2;
  hatchRim.position.set(0, 2.26, 0.35);
  body.add(hatchRim);
  const sonar = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), materials.titaniumDark);
  sonar.position.set(0, 2.02, 1.15);
  body.add(sonar);
  for (const ax of [-0.45, 0.45]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.45, 6), materials.chrome);
    mast.position.set(ax, 2.58, -0.45);
    mast.rotation.x = -0.18;
    body.add(mast);
  }

  // Rear vertical & horizontal cruciform stabilizer fins
  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.85, 1.15), materials.yellowPaint);
  vFin.position.set(0, 0.25, -3.55);
  body.add(vFin);
  const hFin = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.16, 0.95), materials.yellowPaint);
  hFin.position.set(0, 0.10, -3.45);
  body.add(hFin);

  // Twin outboard shrouded Kort-nozzle propellers + trailing bubble streams
  const propellers = [];
  const bubbleMats = [];
  for (const sx of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.65), materials.titaniumDark);
    pylon.position.set(sx * 1.42, 0.05, -2.55);
    body.add(pylon);
    const prop = buildShroudedPropeller(materials, { radius: 0.60, length: 0.68, bladeCount: 5 });
    prop.group.position.set(sx * 2.05, 0.05, -2.55);
    body.add(prop.group);
    propellers.push({ rotor: prop.rotor, speed: sx * 16.5 });

    const bs = createBubbleStream(textures.bubble, rand, {
      count: 145, spread: 0.44, length: 22.0, riseHeight: 4.5, minSize: 16, maxSize: 42, speed: 0.78, color: 0xe2f9ff
    });
    bs.points.position.set(sx * 2.05, 0.05, -2.95);
    body.add(bs.points);
    bubbleMats.push(bs.material);
  }

  // Dorsal ballast vent micro-bubbles rising straight up
  const ventBubbles = createBubbleStream(textures.bubble, rand, {
    count: 68, spread: 0.30, length: 2.2, riseHeight: 7.5, minSize: 10, maxSize: 26, speed: 0.48, color: 0xe8fbff
  });
  ventBubbles.points.position.set(0, 2.05, -0.4);
  body.add(ventBubbles.points);
  bubbleMats.push(ventBubbles.material);

  // Dual 7-DOF articulated manipulator arms under bow
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = buildManipulatorArm(materials, textures, { side: sx, scale: 1.08 });
    arm.root.position.set(sx * 1.18, -0.92, 2.15);
    body.add(arm.root);
    arms.push(arm);
  }

  // Forward overhead floodlight bar with 3 dramatic volumetric spotlight cones
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.16, 0.24), materials.titaniumDark);
  lightBar.position.set(0, 1.48, 1.98);
  body.add(lightBar);

  const spotlights = [];
  const podConfigs = [
    { x: -1.18, y: 1.48, z: 2.16, radius: 0.24, coneR: 8.8, len: coneLength * 0.90, op: coneOpacity },
    { x:  0.00, y: 1.52, z: 2.22, radius: 0.28, coneR: 10.6, len: coneLength * 1.08, op: coneOpacity * 1.08 },
    { x:  1.18, y: 1.48, z: 2.16, radius: 0.24, coneR: 8.8, len: coneLength * 0.90, op: coneOpacity }
  ];
  for (const pc of podConfigs) {
    const pod = buildSpotlightPod(materials, textures, {
      radius: pc.radius,
      coneColor,
      coneLength: pc.len,
      coneRadius: pc.coneR,
      opacity: pc.op,
      power: 2.35
    });
    pod.pivot.position.set(pc.x, pc.y, pc.z);
    body.add(pod.pivot);
    spotlights.push(pod);
  }

  // Navigation strobes (port red, starboard green, dorsal amber, aft blinking red)
  const strobes = [];
  const portStrobe = buildStrobe(0xff2a2a, textures, 0.10, 1.55);
  portStrobe.group.position.set(-2.12, 0.42, 0.55);
  body.add(portStrobe.group);
  strobes.push({ ...portStrobe, mode: 'steady' });

  const stbdStrobe = buildStrobe(0x28ff78, textures, 0.10, 1.55);
  stbdStrobe.group.position.set(2.12, 0.42, 0.55);
  body.add(stbdStrobe.group);
  strobes.push({ ...stbdStrobe, mode: 'steady' });

  const dorsalStrobe = buildStrobe(0xffaa18, textures, 0.14, 3.0);
  dorsalStrobe.group.position.set(0, 2.38, 0.35);
  body.add(dorsalStrobe.group);
  strobes.push({ ...dorsalStrobe, mode: 'blink', freq: 1.15, phase: rand() * 6.28 });

  const aftStrobe = buildStrobe(0xff2820, textures, 0.12, 2.4);
  aftStrobe.group.position.set(0, 1.18, -3.72);
  body.add(aftStrobe.group);
  strobes.push({ ...aftStrobe, mode: 'blink', freq: 0.92, phase: rand() * 6.28 });

  // Optional warm cockpit / forward accent PointLight (strictly capped to hero escort subs!)
  let localLight = null;
  if (withPointLight) {
    localLight = new THREE.PointLight(0xffb45c, 28, 34, 1.6);
    localLight.position.set(0, 0.4, 3.6);
    body.add(localLight);
  }

  return { group, hullRadius: 3.1 * scale, propellers, bubbleMats, arms, spotlights, strobes, localLight };
}

// =====================================================================
// CLASS B: White & Crimson Research Bathysphere ("TRITON / ALVIN CLASS")
// =====================================================================
export function buildWhiteBathysphere(materials, textures, rand, options = {}) {
  const {
    scale = 1.0,
    withPointLight = false,
    coneLength = 56.0,
    coneColor = 0xdff5ff,
    coneOpacity = 0.22
  } = options;

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(scale);
  group.add(body);

  // Iconic white teardrop syntactic foam aft fairing
  const tailPts = [
    new THREE.Vector2(0.01, -4.1),
    new THREE.Vector2(0.45, -3.7),
    new THREE.Vector2(0.95, -2.5),
    new THREE.Vector2(1.42, -1.1),
    new THREE.Vector2(1.58,  0.15),
    new THREE.Vector2(1.38,  0.95)
  ];
  const tailGeo = new THREE.LatheGeometry(tailPts, 24);
  tailGeo.rotateX(Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, materials.whitePaint);
  tail.scale.set(1.06, 0.98, 1.0);
  body.add(tail);

  // Large panoramic spherical acrylic bathysphere cockpit protruding forward
  const sphereRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.14, 12, 32), materials.titanium);
  sphereRing.position.set(0, 0.12, 0.98);
  body.add(sphereRing);

  const cockpit = buildCockpitInterior(materials, textures, { radius: 1.44, dualSeat: true });
  cockpit.position.set(0, 0.12, 1.15);
  body.add(cockpit);

  const domeGeo = new THREE.SphereGeometry(1.56, 32, 24);
  const dome = new THREE.Mesh(domeGeo, materials.domeGlass);
  dome.position.set(0, 0.12, 1.18);
  dome.renderOrder = 8;
  body.add(dome);

  // Crimson research collar strap over the dorsal spine
  const sail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 1.95), materials.whitePaint);
  sail.position.set(0, 1.48, -0.78);
  body.add(sail);
  const sailStripe = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.22, 1.99), materials.crimson);
  sailStripe.position.set(0, 1.66, -0.78);
  body.add(sailStripe);

  // Titanium tubular crash sled + front illuminated specimen sample basket
  for (const sx of [-1.18, 1.18]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.2, 8), materials.titanium);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(sx, -1.52, 0.1);
    body.add(rail);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.14), materials.titaniumDark);
    bar.position.set(sx, -1.22, -0.9);
    body.add(bar);
    const bar2 = bar.clone();
    bar2.position.z = 1.45;
    body.add(bar2);
  }
  // Sample basket with glowing hydrothermal specimens
  const basket = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.36, 0.95), materials.titaniumDark);
  basket.position.set(0, -1.42, 2.35);
  body.add(basket);
  const crystalColors = [0x38f8e0, 0xffaa30, 0x55d4ff];
  for (let i = 0; i < 3; i++) {
    const cry = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18 + (i % 2) * 0.05, 0),
      new THREE.MeshBasicMaterial({ color: crystalColors[i] })
    );
    cry.position.set((i - 1) * 0.45, -1.16, 2.38);
    cry.rotation.set(0.3 * i, 0.6 * i, 0.2);
    body.add(cry);
  }

  // Swept lateral wings holding twin pivoting thruster pods + spotlights
  const propellers = [];
  const bubbleMats = [];
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.16, 0.95), materials.whitePaint);
    wing.position.set(sx * 1.92, -0.05, -1.12);
    wing.rotation.z = sx * -0.08;
    body.add(wing);

    const wingTipProp = buildShroudedPropeller(materials, { radius: 0.44, length: 0.54, bladeCount: 5, cavitationGlow: true });
    wingTipProp.group.position.set(sx * 2.68, -0.10, -1.25);
    body.add(wingTipProp.group);
    propellers.push({ rotor: wingTipProp.rotor, speed: sx * 21.0 });

    const bs = createBubbleStream(textures.bubble, rand, {
      count: 115, spread: 0.34, length: 18.0, riseHeight: 4.0, minSize: 14, maxSize: 36, speed: 0.82, color: 0xe2f9ff
    });
    bs.points.position.set(sx * 2.68, -0.10, -1.60);
    body.add(bs.points);
    bubbleMats.push(bs.material);
  }

  // Large central stern shrouded propeller
  const mainProp = buildShroudedPropeller(materials, { radius: 0.72, length: 0.72, bladeCount: 5 });
  mainProp.group.position.set(0, 0.0, -4.08);
  body.add(mainProp.group);
  propellers.push({ rotor: mainProp.rotor, speed: 15.0 });

  const mainBs = createBubbleStream(textures.bubble, rand, {
    count: 165, spread: 0.50, length: 24.0, riseHeight: 5.2, minSize: 18, maxSize: 44, speed: 0.74, color: 0xe6fbff
  });
  mainBs.points.position.set(0, 0.0, -4.5);
  body.add(mainBs.points);
  bubbleMats.push(mainBs.material);

  // Dual slender sampling manipulator arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = buildManipulatorArm(materials, textures, { side: sx, scale: 0.92 });
    arm.root.position.set(sx * 1.12, -1.08, 1.85);
    body.add(arm.root);
    arms.push(arm);
  }

  // Arched white light-brow over the acrylic bubble with 2 wide searchlights
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.08, 8, 24, Math.PI * 0.65), materials.titanium);
  arch.rotation.z = Math.PI * 0.175;
  arch.position.set(0, 0.25, 1.72);
  body.add(arch);

  const spotlights = [];
  for (const sx of [-0.95, 0.95]) {
    const pod = buildSpotlightPod(materials, textures, {
      radius: 0.24,
      coneColor,
      coneLength,
      coneRadius: 9.8,
      opacity: coneOpacity,
      power: 2.35
    });
    pod.pivot.position.set(sx, 1.76, 1.76);
    body.add(pod.pivot);
    spotlights.push(pod);
  }

  // Navigation strobes
  const strobes = [];
  const pS = buildStrobe(0xff2a2a, textures, 0.09, 1.5);
  pS.group.position.set(-2.72, 0.34, -1.15);
  body.add(pS.group);
  strobes.push({ ...pS, mode: 'steady' });

  const sS = buildStrobe(0x28ff78, textures, 0.09, 1.5);
  sS.group.position.set(2.72, 0.34, -1.15);
  body.add(sS.group);
  strobes.push({ ...sS, mode: 'steady' });

  const dS = buildStrobe(0xffaa18, textures, 0.13, 2.8);
  dS.group.position.set(0, 2.05, -0.78);
  body.add(dS.group);
  strobes.push({ ...dS, mode: 'blink', freq: 1.05, phase: rand() * 6.28 });

  const aS = buildStrobe(0xff2820, textures, 0.11, 2.2);
  aS.group.position.set(0, 0.95, -3.55);
  body.add(aS.group);
  strobes.push({ ...aS, mode: 'blink', freq: 0.85, phase: rand() * 6.28 });

  let localLight = null;
  if (withPointLight) {
    localLight = new THREE.PointLight(0xffcb88, 22, 30, 1.6);
    localLight.position.set(0, 0.5, 3.0);
    body.add(localLight);
  }

  return { group, hullRadius: 3.15 * scale, propellers, bubbleMats, arms, spotlights, strobes, localLight };
}

// =====================================================================
// CLASS C: Twin-Pod Catamaran Deep Survey Rig ("ABYSSAL MANTA")
// =====================================================================
export function buildMantaSurveySub(materials, textures, rand, options = {}) {
  const {
    scale = 1.0,
    withPointLight = false,
    coneLength = 64.0,
    coneColor = 0xbef2ff,
    coneOpacity = 0.21
  } = options;

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(scale);
  group.add(body);

  // Twin yellow/white catamaran torpedo hulls connected by arched titanium trusses
  for (const sx of [-1, 1]) {
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 4.9, 10, 18), materials.yellowPaint);
    hull.rotation.x = Math.PI / 2;
    hull.position.set(sx * 1.98, -0.15, -0.25);
    body.add(hull);

    const whiteCap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 4.2), materials.whitePaint);
    whiteCap.position.set(sx * 1.98, 0.42, -0.25);
    body.add(whiteCap);

    // Swept dorsal stabilizer fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 1.35), materials.yellowPaint);
    fin.position.set(sx * 1.98, 0.92, -2.15);
    fin.rotation.z = sx * -0.18;
    body.add(fin);

    // Cross bridge connecting pontoon to central observation pod
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.38, 1.85), materials.titaniumDark);
    bridge.position.set(sx * 1.18, 0.28, -0.2);
    body.add(bridge);
  }

  // Central panoramic acrylic observation pod
  const podShell = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.12, 1.95, 18), materials.titanium);
  podShell.rotation.x = Math.PI / 2;
  podShell.position.set(0, 0.32, 0.0);
  body.add(podShell);

  const cockpit = buildCockpitInterior(materials, textures, { radius: 1.16, dualSeat: false });
  cockpit.position.set(0, 0.32, 1.12);
  body.add(cockpit);

  const domeGeo = new THREE.SphereGeometry(1.24, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62);
  domeGeo.rotateX(Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, materials.domeGlass);
  dome.position.set(0, 0.32, 1.12);
  dome.renderOrder = 8;
  body.add(dome);

  // Dorsal high-pressure yellow buoyancy rack & radar/sonar arch
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 0.52), materials.titaniumDark);
  archTop.position.set(0, 1.48, -0.95);
  body.add(archTop);
  for (let i = -1; i <= 1; i++) {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.25, 6, 12), materials.yellowPaint);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(i * 0.72, 1.25, -0.95);
    body.add(tank);
  }

  // Twin heavy shrouded stern thrusters with cyan cavitation rim
  const propellers = [];
  const bubbleMats = [];
  for (const sx of [-1, 1]) {
    const prop = buildShroudedPropeller(materials, { radius: 0.64, length: 0.72, bladeCount: 5, cavitationGlow: true, cavColor: 0x4ef2ff });
    prop.group.position.set(sx * 1.98, -0.15, -3.25);
    body.add(prop.group);
    propellers.push({ rotor: prop.rotor, speed: sx * 18.0 });

    const bs = createBubbleStream(textures.bubble, rand, {
      count: 155, spread: 0.44, length: 22.0, riseHeight: 4.8, minSize: 16, maxSize: 42, speed: 0.86, color: 0xdef8ff
    });
    bs.points.position.set(sx * 1.98, -0.15, -3.65);
    body.add(bs.points);
    bubbleMats.push(bs.material);
  }

  // Dual wide-boom hydraulic manipulator arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = buildManipulatorArm(materials, textures, { side: sx, scale: 1.0 });
    arm.root.position.set(sx * 1.98, -0.58, 2.38);
    body.add(arm.root);
    arms.push(arm);
  }

  // Quad outboard floodlight pods on bow wings (dramatic sweeping beams!)
  const spotlights = [];
  for (const [lx, ly, lz, cr] of [
    [-2.42, 0.58, 2.45, 9.2],
    [-1.42, 0.92, 2.15, 7.8],
    [ 1.42, 0.92, 2.15, 7.8],
    [ 2.42, 0.58, 2.45, 9.2]
  ]) {
    const pod = buildSpotlightPod(materials, textures, {
      radius: 0.23,
      coneColor,
      coneLength,
      coneRadius: cr,
      opacity: coneOpacity,
      power: 2.55
    });
    pod.pivot.position.set(lx, ly, lz);
    body.add(pod.pivot);
    spotlights.push(pod);
  }

  // Navigation strobes
  const strobes = [];
  const pS = buildStrobe(0xff2a2a, textures, 0.11, 1.8);
  pS.group.position.set(-2.68, 0.22, 0.6);
  body.add(pS.group);
  strobes.push({ ...pS, mode: 'steady' });

  const sS = buildStrobe(0x28ff78, textures, 0.11, 1.8);
  sS.group.position.set(2.68, 0.22, 0.6);
  body.add(sS.group);
  strobes.push({ ...sS, mode: 'steady' });

  const dS = buildStrobe(0xffaa18, textures, 0.14, 3.0);
  dS.group.position.set(0, 1.72, -0.95);
  body.add(dS.group);
  strobes.push({ ...dS, mode: 'blink', freq: 1.25, phase: rand() * 6.28 });

  const aS = buildStrobe(0xff2820, textures, 0.12, 2.4);
  aS.group.position.set(-1.98, 1.56, -2.55);
  body.add(aS.group);
  strobes.push({ ...aS, mode: 'blink', freq: 1.0, phase: rand() * 6.28 });

  let localLight = null;
  if (withPointLight) {
    localLight = new THREE.PointLight(0xffb45c, 22, 32, 1.6);
    localLight.position.set(0, 0.5, 3.2);
    body.add(localLight);
  }

  return { group, hullRadius: 3.35 * scale, propellers, bubbleMats, arms, spotlights, strobes, localLight };
}
