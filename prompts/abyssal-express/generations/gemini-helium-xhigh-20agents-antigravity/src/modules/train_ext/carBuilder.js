import * as THREE from 'three';
import {
  Y_SKIRT_BOTTOM,
  Y_BELLY,
  Y_CHASSIS_SEAM,
  Y_CROWN_GLASS,
  Y_CROWN_SPINE,
  HW_BELT,
  HW_SKIRT_OUTER,
  HW_FIN_MAX,
  LEAD_BODY_FRONT_Z,
  TAIL_BODY_REAR_Z,
  beltYAtZ
} from './constants.js';
import {
  buildLowerCarbonTub,
  buildSideTitaniumPanels,
  buildLiveryStrip,
  buildGlassCanopy,
  getCanopyArchCurve,
  buildNoseWindshield,
  buildConeCockpitBase,
  buildConeNoseShell,
  createExtrudedWingGeo
} from './geometry.js';

// Shared material library created once per train instance
export function createTrainMaterials({ titaniumMaps, carbonMaps, skirtMaps, fritTex, bellowsTex, shaders }) {
  const titanium = new THREE.MeshStandardMaterial({
    color: 0xdbe6f0,
    map: titaniumMaps.map,
    roughnessMap: titaniumMaps.roughnessMap,
    bumpMap: titaniumMaps.bumpMap,
    bumpScale: 0.008,
    metalness: 0.86,
    roughness: 0.28,
    envMapIntensity: 1.45,
    side: THREE.DoubleSide
  });

  const titaniumDark = new THREE.MeshStandardMaterial({
    color: 0x1b2430,
    roughnessMap: titaniumMaps.roughnessMap,
    metalness: 0.82,
    roughness: 0.30,
    envMapIntensity: 1.35
  });

  const titaniumBright = new THREE.MeshStandardMaterial({
    color: 0xd8e6f2,
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.55
  });

  const carbon = new THREE.MeshStandardMaterial({
    color: 0x1b2129,
    map: carbonMaps.map,
    roughnessMap: carbonMaps.roughnessMap,
    bumpMap: carbonMaps.bumpMap,
    bumpScale: 0.008,
    metalness: 0.36,
    roughness: 0.46,
    envMapIntensity: 0.95
  });

  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: skirtMaps.map,
    emissive: new THREE.Color(0x00eeff),
    emissiveMap: skirtMaps.emissiveMap,
    emissiveIntensity: 1.45,
    bumpMap: skirtMaps.bumpMap,
    bumpScale: 0.025,
    metalness: 0.65,
    roughness: 0.38
  });

  // Crystal-clear panoramic smoked-sapphire tinted glass (lets Agent 02's interior shine through!)
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x113147,
    alphaMap: null,
    map: fritTex,
    transparent: true,
    opacity: 0.30,
    roughness: 0.05,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.96,
    envMapIntensity: 1.85,
    depthWrite: false,
    side: THREE.FrontSide
  });

  const glassCockpit = new THREE.MeshPhysicalMaterial({
    color: 0x113147,
    transparent: true,
    opacity: 0.24,
    roughness: 0.04,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.98,
    envMapIntensity: 1.9,
    depthWrite: false,
    side: THREE.FrontSide
  });

  const cyanLed = new THREE.MeshBasicMaterial({
    color: 0x62f7ff
  });

  const cyanLedSoft = new THREE.MeshStandardMaterial({
    color: 0x00d9ff,
    emissive: new THREE.Color(0x00eaff),
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1
  });

  const amberMarker = new THREE.MeshBasicMaterial({
    color: 0xffb347
  });

  const headlightCore = new THREE.MeshBasicMaterial({
    color: 0xf0fcff
  });

  const redBlade = new THREE.MeshBasicMaterial({
    color: 0xff1c36
  });

  const redBeacon = new THREE.MeshBasicMaterial({
    color: 0xff3b52
  });

  const bellows = new THREE.MeshStandardMaterial({
    color: 0x262e38,
    map: bellowsTex.map,
    bumpMap: bellowsTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.12
  });

  return {
    titanium,
    titaniumDark,
    titaniumBright,
    carbon,
    skirtMat,
    glass,
    glassCockpit,
    cyanLed,
    cyanLedSoft,
    amberMarker,
    headlightCore,
    redBlade,
    redBeacon,
    bellows,
    maglevStrip: shaders.maglevStrip,
    hoverCushion: shaders.hoverCushion,
    glassFresnel: shaders.glassFresnel,
    headlightBeam: shaders.headlightBeam,
    tailGlow: shaders.tailGlow
  };
}

// Helper: sample curve directly along an aero cone's surface pts[j] across s values
function sampleConeSurfaceCurve(evalRing, sList, angleRad, offsetOut = 0.025) {
  const pts = [];
  for (const s of sList) {
    const r = evalRing(s);
    const n = r.pts.length;
    const normA = ((angleRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const jf = (normA / (Math.PI * 2)) * n;
    const j0 = Math.floor(jf) % n;
    const j1 = (j0 + 1) % n;
    const f = jf - Math.floor(jf);
    const x = r.pts[j0][0] * (1 - f) + r.pts[j1][0] * f;
    const y = r.pts[j0][1] * (1 - f) + r.pts[j1][1] * f;
    // Push slightly outward along approximate XY normal
    const len = Math.max(0.01, Math.hypot(x, y + 2.2));
    pts.push(new THREE.Vector3(x + (x / len) * offsetOut, y + ((y + 2.2) / len) * offsetOut, r.z));
  }
  return new THREE.CatmullRomCurve3(pts);
}

// Build a single sculpted maglev induction skirt pod (left or right) with aerodynamic wedge ends & chassis pylons
function buildMaglevSkirtPod(len, sign, mats) {
  const g = new THREE.Group();
  const h = -Y_SKIRT_BOTTOM + Y_BELLY + 0.34; // ~0.78 m tall side skirt housing
  const w = 0.44;
  // Side-view streamlined wedge profile in ZY (extruded along X) so ends taper smoothly!
  const taper = 0.85;
  const half = len * 0.5;
  const sideProf = [
    [-half, -h * 0.12],
    [-half + taper, -h * 0.5],
    [half - taper, -h * 0.5],
    [half, -h * 0.12],
    [half - taper * 0.6, h * 0.5],
    [-half + taper * 0.6, h * 0.5]
  ];
  const podGeo = createExtrudedWingGeo(sideProf, w * 0.86, 0.04, 0.04);
  podGeo.rotateY(Math.PI * 0.5);
  const pod = new THREE.Mesh(podGeo, mats.carbon);
  pod.position.set(sign * (HW_SKIRT_OUTER - w * 0.52), Y_SKIRT_BOTTOM + h * 0.5 + 0.04, 0);
  g.add(pod);

  // Two recessed dark-titanium mounting pylons tying pod cleanly up into the lower carbon tub
  for (const dz of [-half * 0.48, half * 0.48]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.95), mats.titaniumDark);
    pylon.position.set(sign * (HW_SKIRT_OUTER - 0.38), Y_BELLY + 0.02, dz);
    g.add(pylon);
  }

  // Outer detailed induction louver / copper coil face plate
  const plateGeo = new THREE.PlaneGeometry(len - taper * 1.45, h * 0.66);
  const plate = new THREE.Mesh(plateGeo, mats.skirtMat);
  plate.rotation.y = sign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  plate.position.set(sign * (HW_SKIRT_OUTER + 0.030), Y_SKIRT_BOTTOM + h * 0.46, 0);
  g.add(plate);

  // Brushed titanium aero shoulder strake over the skirt top edge (strictly <= HW_FIN_MAX = 2.28 m)
  const strakeGeo = new THREE.BoxGeometry(0.11, 0.055, len - taper * 0.7);
  const strake = new THREE.Mesh(strakeGeo, mats.titaniumBright);
  strake.position.set(sign * (HW_FIN_MAX - 0.07), Y_SKIRT_BOTTOM + h - 0.01, 0);
  g.add(strake);

  // Animated traveling cyan linear-motor induction strip along skirt lower face
  const stripGeo = new THREE.PlaneGeometry(len - taper * 1.15, 0.14);
  const strip = new THREE.Mesh(stripGeo, mats.maglevStrip);
  strip.rotation.y = sign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  strip.position.set(sign * (HW_SKIRT_OUTER + 0.044), Y_SKIRT_BOTTOM + 0.12, 0);
  strip.renderOrder = 4;
  g.add(strip);

  // Glowing hover plasma cushion ribbon strictly under bottom lip (>= -4.16 m)
  const cushionGeo = new THREE.PlaneGeometry(len - taper * 0.5, 0.50);
  const cushion = new THREE.Mesh(cushionGeo, mats.hoverCushion);
  cushion.rotation.x = Math.PI * 0.5;
  cushion.rotation.z = Math.PI * 0.5;
  cushion.position.set(sign * (HW_SKIRT_OUTER - 0.24), Y_SKIRT_BOTTOM + 0.01, 0);
  cushion.renderOrder = 4;
  g.add(cushion);

  return g;
}

// Build common car body bay from zRear to zFront
function buildCarBodyBay(spec, zRear, zFront, mats, liveryTex, liveryEmiTex) {
  const g = new THREE.Group();
  const len = zFront - zRear;
  const zMid = 0.5 * (zRear + zFront);

  // 1. Forged obsidian carbon lower tub
  const tub = new THREE.Mesh(buildLowerCarbonTub(zRear, zFront, 14), mats.carbon);
  tub.castShadow = true;
  tub.receiveShadow = true;
  g.add(tub);

  // 2. Sculpted brushed pearl-titanium side armor skins (left & right)
  const sides = buildSideTitaniumPanels(zRear, zFront, 18);
  const leftSide = new THREE.Mesh(sides.left, mats.titanium);
  const rightSide = new THREE.Mesh(sides.right, mats.titanium);
  leftSide.castShadow = true;
  leftSide.receiveShadow = true;
  rightSide.castShadow = true;
  rightSide.receiveShadow = true;
  g.add(leftSide, rightSide);

  // 3. Outward-oriented crisp side livery decals (ABYSSAL EXPRESS / AE-0x + flush doors)
  const liveryMat = new THREE.MeshStandardMaterial({
    map: liveryTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: liveryEmiTex,
    emissiveIntensity: 0.95,
    transparent: true,
    alphaTest: 0.05,
    metalness: 0.45,
    roughness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const livRight = new THREE.Mesh(buildLiveryStrip(zRear + 0.15, zFront - 0.15, +1, 18), liveryMat);
  const livLeft = new THREE.Mesh(buildLiveryStrip(zRear + 0.15, zFront - 0.15, -1, 18), liveryMat);
  livRight.renderOrder = 1;
  livLeft.renderOrder = 1;
  g.add(livRight, livLeft);

  // 4. Sculpted waist crease molding & glowing cyan micro-marker LEDs along lower rocker
  for (const sign of [-1, 1]) {
    const trimPts = [];
    for (let i = 0; i <= 14; i++) {
      const f = i / 14;
      const z = zRear + len * f;
      const by = beltYAtZ(z, zRear, zFront);
      trimPts.push(new THREE.Vector3(sign * (HW_BELT + 0.015), by, z));
    }
    const trimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 24, 0.036, 8, false);
    g.add(new THREE.Mesh(trimGeo, mats.titaniumBright));

    // Recessed cyan fiber accent right below beltline
    const fiberPts = trimPts.map(p => new THREE.Vector3(p.x + sign * 0.025, p.y - 0.09, p.z));
    const fiberGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fiberPts), 20, 0.012, 6, false);
    g.add(new THREE.Mesh(fiberGeo, mats.cyanLed));

    // Lower carbon-seam clearance marker LED pips (reads like laser speed streaks at 400 km/h!)
    const pipCount = Math.max(4, Math.floor(len / 3.0));
    const pipGeo = new THREE.BoxGeometry(0.035, 0.032, 0.34);
    for (let p = 0; p < pipCount; p++) {
      const pz = zRear + 1.0 + ((len - 2.0) * p) / Math.max(1, pipCount - 1);
      const isEnd = p === 0 || p === pipCount - 1;
      const pip = new THREE.Mesh(pipGeo, isEnd ? mats.amberMarker : mats.cyanLed);
      pip.position.set(sign * 2.065, Y_CHASSIS_SEAM - 0.04, pz);
      g.add(pip);
    }
  }

  // 5. Panoramic curved tinted-glass canopy + grazing-angle Fresnel glint dome
  const canopyGeo = buildGlassCanopy(zRear, zFront, 16, 30);
  const canopy = new THREE.Mesh(canopyGeo, mats.glass);
  canopy.renderOrder = 5;
  g.add(canopy);

  const fresnelGeo = canopyGeo.clone();
  const fresnel = new THREE.Mesh(fresnelGeo, mats.glassFresnel);
  fresnel.scale.set(1.003, 1.003, 1.0);
  fresnel.renderOrder = 6;
  g.add(fresnel);

  // 6. Sleek dark anodized structural arch mullions + continuous upper cantrail rails
  const ribSpacing = 3.8;
  const ribCount = Math.max(3, Math.round(len / ribSpacing));
  for (let i = 0; i <= ribCount; i++) {
    const f = i / ribCount;
    const z = zRear + 0.14 + (len - 0.28) * f;
    const isEnd = i === 0 || i === ribCount;
    const curve = getCanopyArchCurve(z, zRear, zFront, 24);
    const ribRadius = isEnd ? 0.090 : 0.036;
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, ribRadius, 8, false),
      mats.titaniumDark
    );
    rib.castShadow = true;
    g.add(rib);

    // Subtle crisp metallic highlight cap along outer spine of arch
    if (!isEnd) {
      const capPts = curve.getPoints(18).map(p => new THREE.Vector3(p.x * 1.008, p.y + 0.012, p.z));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(capPts), 16, 0.012, 5, false), mats.titaniumBright));

      // Ultra-fine recessed cyan interior edge hairline
      const innerPts = curve.getPoints(18).map(p => new THREE.Vector3(p.x * 0.978, p.y - 0.038, p.z));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts), 16, 0.008, 4, false), mats.cyanLedSoft));
    }
  }

  // Twin sleek obsidian cantrail shoulder rails framing top curve of panoramic windows
  for (const sign of [-1, 1]) {
    const railPts = [
      new THREE.Vector3(sign * 0.88, Y_CROWN_GLASS - 0.14, zRear + 0.06),
      new THREE.Vector3(sign * 0.88, Y_CROWN_GLASS - 0.14, zFront - 0.06)
    ];
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 6, 0.032, 6, false), mats.titaniumDark));
  }

  // 7. Dorsal titanium spine keel + cyan waveguide stripe + micro sharkfin telemetry antennas
  const spineGeo = new THREE.BoxGeometry(0.36, 0.12, len + 0.04);
  const spine = new THREE.Mesh(spineGeo, mats.titaniumDark);
  spine.position.set(0, Y_CROWN_GLASS + 0.045, zMid);
  g.add(spine);

  const spineCapGeo = new THREE.BoxGeometry(0.18, 0.06, len + 0.02);
  const spineCap = new THREE.Mesh(spineCapGeo, mats.titaniumBright);
  spineCap.position.set(0, Y_CROWN_GLASS + 0.115, zMid);
  g.add(spineCap);

  // Twin glowing cyan photon guide strips flanking dorsal ridge (gorgeous in overhead shots!)
  const roofLedGeo = new THREE.BoxGeometry(0.032, 0.018, len - 0.3);
  for (const sign of [-1, 1]) {
    const rLed = new THREE.Mesh(roofLedGeo, mats.cyanLed);
    rLed.position.set(sign * 0.13, Y_CROWN_GLASS + 0.12, zMid);
    g.add(rLed);
  }

  // Low-profile sharkfin hydro-antenna (strictly <= Y_CROWN_SPINE = +0.74 m)
  if (spec.index === 0 || spec.index === 2 || spec.index === 4) {
    const finProf = [
      [-0.45, 0],
      [0.35, 0],
      [-0.08, 0.15],
      [-0.42, 0.14]
    ];
    const finGeo = createExtrudedWingGeo(finProf, 0.04, 0.01, 0.01);
    const fin = new THREE.Mesh(finGeo, mats.titaniumDark);
    fin.rotation.y = Math.PI * 0.5;
    fin.position.set(0, Math.min(Y_CROWN_SPINE - 0.08, Y_CROWN_GLASS + 0.14), zMid + (spec.index === 0 ? -1.8 : 0));
    g.add(fin);
    // Tiny top cyan navigation strobe bead on roof spine
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), mats.cyanLed);
    beacon.position.set(0, Y_CROWN_SPINE - 0.01, zMid + (spec.index === 0 ? -1.8 : 0));
    g.add(beacon);
  }

  // 8. Underbody maglev induction skirts & hovering plasma cushions (2 pods per side)
  const podLen = Math.min(7.8, (len - 2.4) * 0.5);
  const podOffsets = len > 18 ? [-len * 0.27, len * 0.27] : [0];
  for (const pz of podOffsets) {
    for (const sign of [-1, 1]) {
      const pod = buildMaglevSkirtPod(podLen, sign, mats);
      pod.position.z = zMid + pz;
      g.add(pod);
    }
  }

  // Recessed underbody cooling spine rails (between skirts)
  const keelGeo = new THREE.BoxGeometry(1.15, 0.22, len - 0.4);
  const keel = new THREE.Mesh(keelGeo, mats.carbon);
  keel.position.set(0, Y_BELLY - 0.10, zMid);
  g.add(keel);

  // Inner continuous faint cyan under-glow rail
  const underRailGeo = new THREE.BoxGeometry(0.28, 0.035, len - 0.8);
  const underRail = new THREE.Mesh(underRailGeo, mats.cyanLedSoft);
  underRail.position.set(0, Y_BELLY - 0.22, zMid);
  g.add(underRail);

  return g;
}

// Recessed bulkhead vestibule end frame connecting neatly to articulated bellows
function buildEndBulkheadFrame(zPos, mats) {
  const g = new THREE.Group();
  const ringPts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78) * 1.92;
    const y = -1.60 + Math.pow(Math.abs(sa), 0.82) * Math.sign(sa) * 2.08;
    ringPts.push(new THREE.Vector3(x, y, zPos));
  }
  const collarCurve = new THREE.CatmullRomCurve3(ringPts, true);
  const collar = new THREE.Mesh(new THREE.TubeGeometry(collarCurve, 32, 0.11, 8, true), mats.titaniumDark);
  g.add(collar);

  // Inner bright metallic diaphragm rim
  const rimPts = ringPts.map(p => new THREE.Vector3(p.x * 0.96, -1.60 + (p.y + 1.60) * 0.96, zPos));
  const rim = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 28, 0.04, 6, true),
    mats.titaniumBright
  );
  g.add(rim);
  return g;
}

// Sculpted aerodynamic duckbill nose (dir = +1) or tail cone (dir = -1)
function buildAeroSection(dir, mats) {
  const g = new THREE.Group();
  const isNose = dir > 0;
  const zBase = dir * 5.2;

  // 1. Open lower hull supporting panoramic curved cockpit / rear lounge windshield
  const cockpitBase = new THREE.Mesh(buildConeCockpitBase(dir, { sStart: 0.0, sEnd: 0.44 }), mats.titanium);
  cockpitBase.castShadow = true;
  cockpitBase.receiveShadow = true;
  g.add(cockpitBase);

  // 2. Solid sculpted duckbill nose / ducktail cone (s = 0.42 .. 1.0)
  const cone = buildConeNoseShell(dir);
  const coneShell = new THREE.Mesh(cone.shellGeo, mats.titanium);
  coneShell.castShadow = true;
  coneShell.receiveShadow = true;
  g.add(coneShell);

  const tipCap = new THREE.Mesh(cone.tipCapGeo, mats.titaniumBright);
  g.add(tipCap);

  const cowlBack = new THREE.Mesh(cone.cowlBackGeo, mats.carbon);
  g.add(cowlBack);

  // 3. Crystal-clear double-curved panoramic cockpit windshield + Fresnel glint shell
  const windshieldGeo = buildNoseWindshield(dir);
  const windshield = new THREE.Mesh(windshieldGeo, mats.glassCockpit);
  windshield.renderOrder = 5;
  g.add(windshield);

  const wsFresnel = new THREE.Mesh(windshieldGeo.clone(), mats.glassFresnel);
  wsFresnel.scale.set(1.003, 1.003, 1.0);
  wsFresnel.renderOrder = 6;
  g.add(wsFresnel);

  // 4. Swept obsidian A-pillars & cowl framing arch (sealing glass neatly to titanium shell)
  const sCowlList = [0.0, 0.14, 0.28, 0.42];
  for (const angle of [0.08, 0.72, Math.PI - 0.72, Math.PI - 0.08]) {
    const isOuter = Math.abs(Math.cos(angle)) > 0.9;
    const curve = sampleConeSurfaceCurve(
      s => cone.evalRing(s),
      sCowlList,
      angle,
      isOuter ? 0.02 : 0.018
    );
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, isOuter ? 0.075 : 0.032, 8, false),
      isOuter ? mats.titaniumDark : mats.titaniumBright
    );
    g.add(tube);
  }

  // Curved cowl collar across s = 0.42 where cockpit glass meets duckbill hood
  const rCowl = cone.evalRing(0.42);
  const cowlPts = [];
  for (let j = 0; j <= 20; j++) {
    const a = 0.06 + (j / 20) * (Math.PI - 0.12);
    const jf = (a / (Math.PI * 2)) * rCowl.pts.length;
    const j0 = Math.floor(jf) % rCowl.pts.length;
    cowlPts.push(new THREE.Vector3(rCowl.pts[j0][0], rCowl.pts[j0][1] + 0.015, rCowl.z));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cowlPts), 22, 0.065, 8, false), mats.carbon));

  // Center brushed titanium hood spine crest running straight down the duckbill snout
  const spinePts = sampleConeSurfaceCurve(
    s => cone.evalRing(s),
    [0.42, 0.56, 0.70, 0.84, 0.97],
    Math.PI * 0.5,
    0.032
  );
  g.add(new THREE.Mesh(new THREE.TubeGeometry(spinePts, 18, 0.042, 6, false), mats.titaniumBright));

  // Subtle recessed cyan center guide stripe along nose/tail spine
  const spineLedPts = sampleConeSurfaceCurve(
    s => cone.evalRing(s),
    [0.44, 0.60, 0.76, 0.92],
    Math.PI * 0.5,
    0.062
  );
  g.add(new THREE.Mesh(
    new THREE.TubeGeometry(spineLedPts, 16, 0.012, 5, false),
    isNose ? mats.cyanLed : mats.redBlade
  ));

  // 5. Continuous sculpted carbon aero chin splitter keel hugging duckbill belly curve (zero mesh-scale shift!)
  const chinRings = [];
  for (let i = 0; i <= 14; i++) {
    const f = i / 14;
    const s = 0.44 + f * 0.50;
    const r = cone.evalRing(s);
    const botY = r.pts[Math.floor(r.pts.length * 0.75)][1];
    const hw = Math.max(0.18, 0.92 * (1.0 - f * 0.78));
    chinRings.push([
      [-hw, botY - 0.02],
      [hw, botY - 0.02],
      [hw * 0.85, botY - 0.10],
      [-hw * 0.85, botY - 0.10],
      r.z
    ]);
  }
  {
    const cPos = [];
    const cIdx = [];
    const nR = chinRings.length;
    for (let i = 0; i < nR; i++) {
      const z = chinRings[i][4];
      for (let j = 0; j < 4; j++) {
        cPos.push(chinRings[i][j][0], chinRings[i][j][1], z);
      }
    }
    for (let i = 0; i < nR - 1; i++) {
      for (let j = 0; j < 4; j++) {
        const jn = (j + 1) % 4;
        const a = i * 4 + j;
        const b = i * 4 + jn;
        const c = (i + 1) * 4 + j;
        const d = (i + 1) * 4 + jn;
        cIdx.push(a, c, b, b, c, d);
      }
    }
    const chinGeo = new THREE.BufferGeometry();
    chinGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    chinGeo.setIndex(cIdx);
    chinGeo.computeVertexNormals();
    const chinMat = mats.carbon.clone();
    chinMat.side = THREE.DoubleSide;
    g.add(new THREE.Mesh(chinGeo, chinMat));
  }

  // Sculpted side lower aero intake strakes nested flush into lower cheeks
  for (const sign of [-1, 1]) {
    const lowAng = sign > 0 ? (Math.PI * 2 - 0.28) : (Math.PI + 0.28);
    const skirtLip = sampleConeSurfaceCurve(
      s => cone.evalRing(s),
      [0.10, 0.28, 0.46, 0.64, 0.80, 0.92],
      lowAng,
      0.012
    );
    g.add(new THREE.Mesh(new THREE.TubeGeometry(skirtLip, 20, 0.045, 6, false), mats.carbon));
  }

  // Swept obsidian side shoulder aero-stripe running seamlessly along duckbill cheeks
  for (const sign of [-1, 1]) {
    const ang = sign > 0 ? 0.14 : Math.PI - 0.14;
    const cheekCurve = sampleConeSurfaceCurve(
      s => cone.evalRing(s),
      [0.02, 0.20, 0.38, 0.56, 0.74, 0.90],
      ang,
      0.025
    );
    g.add(new THREE.Mesh(new THREE.TubeGeometry(cheekCurve, 24, 0.036, 6, false), mats.carbon));
    const accentCurve = sampleConeSurfaceCurve(
      s => cone.evalRing(s),
      [0.06, 0.26, 0.46, 0.64, 0.80, 0.90],
      ang + (sign > 0 ? 0.08 : -0.08),
      0.040
    );
    g.add(new THREE.Mesh(
      new THREE.TubeGeometry(accentCurve, 22, 0.014, 5, false),
      isNose ? mats.cyanLed : mats.redBlade
    ));
  }

  // Sleek swept hydrodynamic shoulder canards seated cleanly into the titanium flanks (strictly |X| <= 2.26 m)
  const canardProf = [
    [-0.50, 0],
    [0.45, 0.02],
    [0.24, 0.34],
    [-0.36, 0.36]
  ];
  const canardGeo = createExtrudedWingGeo(canardProf, 0.048, 0.012, 0.016);
  for (const sign of [-1, 1]) {
    const canard = new THREE.Mesh(canardGeo, mats.carbon);
    canard.position.set(sign * 1.76, -2.52, dir * 7.2);
    canard.rotation.x = Math.PI * 0.5;
    canard.rotation.y = sign > 0 ? 0.10 : -0.10;
    canard.rotation.z = sign > 0 ? Math.PI : 0;
    g.add(canard);

    const tipLed = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.020, 0.62), isNose ? mats.cyanLed : mats.redBlade);
    tipLed.position.set(sign * 0.16, sign > 0 ? -0.18 : 0.18, 0.0);
    canard.add(tipLed);
  }

  // Leave interior cockpit/rear-lounge open so Agent 02's train_int HUD & lounge seats shine cleanly through!

  const beamGroup = new THREE.Group();
  const wingFlaps = [];

  if (isNose) {
    // 6. FLUSH RECESSED LASER HEADLIGHT PODS sculpted smoothly into duckbill cheekbones!
    for (const sign of [-1, 1]) {
      // Sample exact surface frame along s=0.58..0.68 at cheek angle
      const hlAng = sign > 0 ? 0.62 : Math.PI - 0.62;
      const rMid = cone.evalRing(0.60);
      const normA = ((hlAng % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const j0 = Math.floor((normA / (Math.PI * 2)) * rMid.pts.length) % rMid.pts.length;
      const hx = rMid.pts[j0][0];
      const hy = rMid.pts[j0][1];
      const hz = rMid.z;

      const pod = new THREE.Group();
      pod.position.set(hx * 0.95, hy - 0.15, hz - 0.06);
      pod.rotation.y = sign * 0.18;
      pod.rotation.x = 0.16;
      pod.rotation.z = -sign * 0.36;

      // Sleek recessed dark-anodized elliptical bezel hugging contour (zero boxy horns!)
      const bezelGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.78, 16);
      bezelGeo.rotateX(Math.PI * 0.5);
      bezelGeo.scale(1.16, 0.38, 1.0);
      pod.add(new THREE.Mesh(bezelGeo, mats.carbon));

      // Twin chrome laser projector barrels & intense ice-white core diodes
      for (const ox of [-0.085, 0.085]) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.14, 14), mats.titaniumBright);
        ring.rotation.x = Math.PI * 0.5;
        ring.position.set(ox, 0.0, 0.39);
        pod.add(ring);

        const diode = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.headlightCore);
        diode.position.set(ox, 0.0, 0.44);
        pod.add(diode);
      }
      g.add(pod);

      // Swept razor DRL eyebrow blade conforming smoothly above headlight bezel
      const drlAng = sign > 0 ? 0.68 : Math.PI - 0.68;
      const drlCurve = sampleConeSurfaceCurve(
        s => cone.evalRing(s),
        [0.44, 0.54, 0.64, 0.74, 0.84],
        drlAng,
        0.026
      );
      g.add(new THREE.Mesh(new THREE.TubeGeometry(drlCurve, 18, 0.018, 6, false), mats.headlightCore));

      // Long soft volumetric laser beam cone projecting dead ahead along +Z!
      const beamLen = 92;
      const cGeo = new THREE.CylinderGeometry(6.8, 0.16, beamLen, 24, 1, true);
      cGeo.rotateX(Math.PI * 0.5);
      cGeo.translate(0, 0, beamLen * 0.5);
      const beam = new THREE.Mesh(cGeo, mats.headlightBeam);
      beam.position.set(hx * 0.96, hy - 0.08, hz + 0.45);
      beam.rotation.x = 0.035;
      beam.rotation.y = sign * 0.015;
      beam.renderOrder = 8;
      beamGroup.add(beam);
    }

    // Flush horizontal cyan-white optical sensor slit embedded in nose prow lip (no round knob!)
    const prowBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.09), mats.headlightCore);
    prowBar.position.set(0, cone.tipCenter.y + 0.01, cone.tipCenter.z - 0.16);
    g.add(prowBar);

    // Subtle dorsal split aero trim fins flanking cockpit roof crown
    for (const sign of [-1, 1]) {
      const fGeo = new THREE.BoxGeometry(0.045, 0.12, 2.5);
      const fin = new THREE.Mesh(fGeo, mats.titaniumDark);
      fin.position.set(sign * 0.40, 0.61, 4.9);
      fin.rotation.z = -sign * 0.25;
      fin.rotation.x = 0.06;
      g.add(fin);
    }
    g.add(beamGroup);
  } else {
    // 7. TAIL AERO CONE: RAZOR HORIZONTAL CRIMSON TAIL BLADES + DUCKTAIL V-TAIL STABILIZERS + DIFFUSER
    for (const [sBlade, rad, widthFrac] of [[0.62, 0.032, 0.78], [0.69, 0.020, 0.66]]) {
      const bladePts = [];
      const rB = cone.evalRing(sBlade);
      const margin = Math.PI * (1 - widthFrac) * 0.5;
      for (let j = 0; j <= 20; j++) {
        const a = margin + (j / 20) * (Math.PI - margin * 2);
        const jf = (a / (Math.PI * 2)) * rB.pts.length;
        const j0 = Math.floor(jf) % rB.pts.length;
        const px = rB.pts[j0][0];
        const py = rB.pts[j0][1];
        const l = Math.max(0.01, Math.hypot(px, py + 2.2));
        bladePts.push(new THREE.Vector3(px + (px / l) * 0.020, py + ((py + 2.2) / l) * 0.020, rB.z - 0.015));
      }
      const curve = new THREE.CatmullRomCurve3(bladePts);
      // Dark sculpted carbon light-channel backing hugging hull seamlessly
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, rad * 1.9, 6, false), mats.carbon));
      // Razor-thin glowing crimson LED blade nestled inside channel
      const ledPts = bladePts.map(p => new THREE.Vector3(p.x * 1.012, p.y + 0.012, p.z - 0.015));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ledPts), 24, rad, 6, false), mats.redBlade));
    }

    // F1-style recessed vertical crimson rain/telemetry fin on ducktail tip
    const beaconBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.20), mats.redBeacon);
    beaconBar.position.set(0, -2.66, -15.62);
    g.add(beaconBar);

    // Subtle twin crimson wake-glow volumetric cones trailing rearward along -Z
    for (const sign of [-1, 1]) {
      const wLen = 14.0;
      const wGeo = new THREE.CylinderGeometry(2.2, 0.14, wLen, 16, 1, true);
      wGeo.rotateX(-Math.PI * 0.5);
      wGeo.translate(0, 0, -wLen * 0.5);
      const wake = new THREE.Mesh(wGeo, mats.tailGlow);
      wake.position.set(sign * 0.85, -1.95, -12.6);
      wake.renderOrder = 8;
      beamGroup.add(wake);
    }
    g.add(beamGroup);

    // Twin canted hydrodynamic V-tail stabilizer blades built directly in local ZY plane!
    // Root sits sunk cleanly INSIDE the ducktail titanium shell; red laser strip follows EXACT trailing edge!
    const zLeadBot = 1.15;
    const zTrailBot = -1.15;
    const zLeadTop = 0.05;
    const zTrailTop = -1.48;
    const finHeight = 0.92;
    const finShape = new THREE.Shape();
    finShape.moveTo(zLeadBot, 0);
    finShape.lineTo(zTrailBot, 0);
    finShape.lineTo(zTrailTop, finHeight);
    finShape.lineTo(zLeadTop, finHeight);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.012,
      bevelThickness: 0.012
    });
    finGeo.translate(0, 0, -0.022);
    // Rotate +X -> -Z so shape X aligns along car Z cleanly!
    finGeo.rotateY(-Math.PI * 0.5);

    const trailEdgeGeo = new THREE.TubeGeometry(
      new THREE.LineCurve3(
        new THREE.Vector3(0, 0.06, zTrailBot),
        new THREE.Vector3(0, finHeight - 0.01, zTrailTop)
      ),
      4, 0.020, 6, false
    );

    for (const sign of [-1, 1]) {
      const finRoot = new THREE.Group();
      finRoot.position.set(sign * 0.88, -1.68, -11.35);
      finRoot.rotation.z = -sign * 0.55;
      finRoot.rotation.x = 0.0;

      const stab = new THREE.Mesh(finGeo, mats.carbon);
      finRoot.add(stab);

      const exactEdge = new THREE.Mesh(trailEdgeGeo, mats.redBlade);
      finRoot.add(exactEdge);

      g.add(finRoot);
      wingFlaps.push({ mesh: finRoot, baseRotX: 0.0, sign });
    }

    // Rear underbody carbon venturi diffuser apron + 4 vertical aero strakes tucked cleanly into tail belly
    const apron = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 3.2), mats.carbon);
    apron.position.set(0, -3.28, -11.2);
    apron.rotation.x = -0.10;
    g.add(apron);

    for (const dx of [-0.88, -0.30, 0.30, 0.88]) {
      const dFin = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.30, 2.8), mats.titaniumDark);
      dFin.position.set(dx, -3.38, -11.35);
      dFin.rotation.x = -0.10;
      g.add(dFin);
    }
  }

  return { group: g, tipCenter: cone.tipCenter, beamGroup, wingFlaps };
}

// Assemble one complete car (lead, middle, or tail)
export function buildCar(spec, mats, liveryTex, liveryEmiTex) {
  const carGroup = new THREE.Group();
  carGroup.name = `ae_car_${spec.index}`;

  const zBodyRear = spec.role === 'tail' ? TAIL_BODY_REAR_Z : -11.0;
  const zBodyFront = spec.role === 'lead' ? LEAD_BODY_FRONT_Z : 11.0;

  carGroup.add(buildCarBodyBay(spec, zBodyRear, zBodyFront, mats, liveryTex, liveryEmiTex));

  // Add end bulkhead collars only on coupled ends
  if (spec.role !== 'lead') carGroup.add(buildEndBulkheadFrame(11.0, mats));
  if (spec.role !== 'tail') carGroup.add(buildEndBulkheadFrame(-11.0, mats));

  let tipCenter = null;
  let beamGroup = null;
  let wingFlaps = [];

  if (spec.role === 'lead') {
    const nose = buildAeroSection(+1, mats);
    carGroup.add(nose.group);
    tipCenter = nose.tipCenter;
    beamGroup = nose.beamGroup;
    wingFlaps = nose.wingFlaps;
  } else if (spec.role === 'tail') {
    const tail = buildAeroSection(-1, mats);
    carGroup.add(tail.group);
    tipCenter = tail.tipCenter;
    beamGroup = tail.beamGroup;
    wingFlaps = tail.wingFlaps;
  }

  return { group: carGroup, tipCenter, beamGroup, wingFlaps };
}

// Articulated flexible accordion bellows ring set connecting car[i] rear <-> car[i+1] front (tucked cleanly inside bulkhead collars)
export function buildBellowsJoint(mats, ribCount = 7) {
  const rings = [];
  const basePts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78) * 1.66;
    const y = -1.62 + Math.pow(Math.abs(sa), 0.82) * Math.sign(sa) * 1.80;
    basePts.push(new THREE.Vector3(x, y, 0));
  }
  const curve = new THREE.CatmullRomCurve3(basePts, true);
  const ribGeo = new THREE.TubeGeometry(curve, 28, 0.115, 8, true);
  const centerGeo = new THREE.TubeGeometry(curve, 28, 0.145, 10, true);
  const ledGeo = new THREE.BoxGeometry(0.025, 0.28, 0.04);

  for (let r = 0; r < ribCount; r++) {
    const isMid = r === Math.floor(ribCount / 2);
    const ribGroup = new THREE.Group();
    const mesh = new THREE.Mesh(isMid ? centerGeo : ribGeo, isMid ? mats.titaniumDark : mats.bellows);
    ribGroup.add(mesh);

    // Refined vertical cyan seam accent only on center titanium hinge collar
    if (isMid) {
      for (const sign of [-1, 1]) {
        const pip = new THREE.Mesh(ledGeo, mats.cyanLedSoft);
        pip.position.set(sign * 1.76, -1.78, 0);
        ribGroup.add(pip);
      }
    } else {
      const s = r % 2 === 0 ? 1.0 : 0.965;
      mesh.scale.set(s, s, 1.0);
    }
    rings.push(ribGroup);
  }
  return rings;
}
