import * as THREE from 'three';
import {
  createTitaniumTextures,
  createPylonConcreteTextures,
  createDeckTextures,
  createDepthStencilTexture,
  createDepthEmissiveTexture,
  createSidePlacardTextures,
  createBreachArmorTextures
} from './textures.js';
import {
  createGlassMaterial,
  createChevronMaterial,
  createMaglevRailMaterial,
  createRibLightMaterial
} from './shaders.js';
import {
  buildSweptProfile,
  makeCircleProfile,
  makeHardPolyProfile,
  createRibUnitGeometries,
  createHeavyRibExtras,
  createSpineBraceGeometry,
  createBulkheadCollar,
  buildSeabedPylonGroup,
  createBreachCollarAssembly
} from './geometry.js';

export async function createModule({ renderer, seed = 3030, track, shared }) {
  const root = new THREE.Group();
  root.name = 'tunnel_module';

  const R = track.TUNNEL_RADIUS; // 7.2 m exact clear inner radius
  const BREACH_S = track.BREACH_S;
  const TUBE_END_S = Math.min(0.99, BREACH_S + 0.006); // glass tube stops cleanly at breach collar exit
  const DECK_END_S = 0.995; // sleek glowing maglev guideway deck continues across sky viaduct!
  const TRACK_LEN = track.TRACK_LENGTH;
  const BAY_LEN = 16.0; // bolted titanium circular ribs every ~16 m

  // --- Shared Procedural PBR Textures & Materials ---
  const tiTex = createTitaniumTextures(seed + 11);
  const concTex = createPylonConcreteTextures(seed + 23);
  const deckTex = createDeckTextures(seed + 37);
  const armorTex = createBreachArmorTextures(seed + 53);

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xe6eff7,
    map: tiTex.map,
    roughnessMap: tiTex.roughnessMap,
    bumpMap: tiTex.bumpMap,
    bumpScale: 0.045,
    metalness: 0.56,
    roughness: 0.34,
    emissive: 0x102230,
    emissiveIntensity: 0.55
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x627385,
    map: tiTex.map,
    roughnessMap: tiTex.roughnessMap,
    metalness: 0.50,
    roughness: 0.44,
    emissive: 0x0a1620,
    emissiveIntensity: 0.38
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xaec0cc,
    map: concTex.map,
    roughnessMap: concTex.roughnessMap,
    bumpMap: concTex.bumpMap,
    bumpScale: 0.09,
    metalness: 0.08,
    roughness: 0.80,
    emissive: 0x0b1922,
    emissiveIntensity: 0.28
  });

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xb8ccd9,
    map: deckTex.map,
    roughnessMap: deckTex.roughnessMap,
    bumpMap: deckTex.bumpMap,
    bumpScale: 0.03,
    metalness: 0.52,
    roughness: 0.42,
    emissive: 0x0a1b28,
    emissiveIntensity: 0.32
  });

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0xc8d8e6,
    map: armorTex.map,
    roughnessMap: armorTex.roughnessMap,
    metalness: 0.46,
    roughness: 0.28,
    emissive: 0x122432,
    emissiveIntensity: 0.46
  });

  const glassOuterMat = createGlassMaterial({ isOuter: true, bayLength: BAY_LEN });
  const glassInnerMat = createGlassMaterial({ isOuter: false, bayLength: BAY_LEN });
  const chevronMat = createChevronMaterial();
  const railGlowMat = createMaglevRailMaterial();
  const ribCyanMat = createRibLightMaterial({ color: 0x2ce6ff, speed: 3.4, freq: 0.055, base: 0.72 });
  const ribAmberMat = createRibLightMaterial({ color: 0xffa62e, speed: 1.6, freq: 0.025, base: 0.65 });
  const pylonBeaconMat = new THREE.MeshBasicMaterial({ color: 0x52dcff });
  const goldBeaconMat = new THREE.MeshBasicMaterial({ color: 0xffb84a });
  const portalCyanMat = new THREE.MeshBasicMaterial({ color: 0x62f2ff });

  // --- 1. Crystal-Clear Curved Sapphire Pressure Glass Tube (0.00 -> BREACH_S + 0.006) ---
  const tubeSegs = 280;
  const innerGlassGeo = buildSweptProfile(track, {
    s0: 0.0,
    s1: TUBE_END_S,
    segs: tubeSegs,
    profile: makeCircleProfile(R, 44),
    uvScaleZ: BAY_LEN
  });
  const innerGlass = new THREE.Mesh(innerGlassGeo, glassInnerMat);
  innerGlass.name = 'tunnel_glass_inner';
  innerGlass.renderOrder = 12;
  root.add(innerGlass);

  const outerGlassGeo = buildSweptProfile(track, {
    s0: 0.0,
    s1: TUBE_END_S,
    segs: tubeSegs,
    profile: makeCircleProfile(R + 0.09, 44),
    uvScaleZ: BAY_LEN
  });
  const outerGlass = new THREE.Mesh(outerGlassGeo, glassOuterMat);
  outerGlass.name = 'tunnel_glass_outer';
  outerGlass.renderOrder = 14;
  root.add(outerGlass);

  // --- 2. Continuous Sleek Glowing Maglev Guideway Deck (0.00 -> 0.995!) ---
  // Top deck surface sits at exact up = -4.40 m (0.20 m clear below train bottom at -4.20 m).
  const deckProfile = makeHardPolyProfile([
    [-2.78, -4.40], // CCW? Check: left->bottom->right->top! Wait: let's go CCW:
    [-2.94, -4.56],
    [-2.58, -5.06],
    [-1.95, -5.24],
    [ 1.95, -5.24],
    [ 2.58, -5.06],
    [ 2.94, -4.56],
    [ 2.78, -4.40]
  ]);
  const deckGeo = buildSweptProfile(track, {
    s0: 0.0,
    s1: DECK_END_S,
    segs: 360,
    profile: deckProfile,
    uvScaleZ: 8.0
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.name = 'maglev_guideway_deck';
  root.add(deckMesh);

  // Outer sleek low-profile guide curbs (at x = +/-2.50..+/-2.84, outside train half-width 2.4 m)
  for (const side of [-1, 1]) {
    const cx0 = side * 2.50;
    const cx1 = side * 2.84;
    const curbPoly = side > 0
      ? [[cx0, -4.40], [cx1, -4.40], [cx1, -4.20], [cx0 + 0.05, -4.16]]
      : [[cx1, -4.40], [cx0, -4.40], [cx0 - 0.05, -4.16], [cx1, -4.20]];
    const curbGeo = buildSweptProfile(track, {
      s0: 0.0,
      s1: DECK_END_S,
      segs: 320,
      profile: makeHardPolyProfile(curbPoly),
      uvScaleZ: 12.0
    });
    root.add(new THREE.Mesh(curbGeo, darkSteelMat));

    // Hairline cyan edge-tracer strip atop each outer guide curb
    const edgeRibbon = [
      { x: side * 2.66, y: -4.155, u: 0, nx: 0, ny: 1 },
      { x: side * 2.56, y: -4.155, u: 1, nx: 0, ny: 1 }
    ];
    const edgeGeo = buildSweptProfile(track, {
      s0: 0.0,
      s1: DECK_END_S,
      segs: 300,
      profile: side > 0 ? edgeRibbon : [edgeRibbon[1], edgeRibbon[0]],
      uvScaleZ: 8.0
    });
    root.add(new THREE.Mesh(edgeGeo, railGlowMat));
  }

  // Twin glowing cyan-blue maglev linear-motor guideway rails at x = +/-1.48 m (top at up = -4.33 m!)
  for (const side of [-1, 1]) {
    const rx = side * 1.48;
    const railPoly = [
      [rx - 0.19, -4.40],
      [rx + 0.19, -4.40],
      [rx + 0.13, -4.33],
      [rx - 0.13, -4.33]
    ];
    const railGeo = buildSweptProfile(track, {
      s0: 0.0,
      s1: DECK_END_S,
      segs: 340,
      profile: makeHardPolyProfile(railPoly),
      uvScaleZ: 6.0
    });
    const railMesh = new THREE.Mesh(railGeo, railGlowMat);
    railMesh.name = side < 0 ? 'maglev_rail_left' : 'maglev_rail_right';
    root.add(railMesh);
  }

  // Sequential pulsing speed chevron guide light strip along deck centerline (up = -4.385 m)
  // Ordered +X -> -X so triangle winding produces strict +Y upward normal!
  const chevronGeo = buildSweptProfile(track, {
    s0: 0.0,
    s1: DECK_END_S,
    segs: 360,
    profile: [
      { x:  1.12, y: -4.385, u: 1.0, nx: 0, ny: 1 },
      { x: -1.12, y: -4.385, u: 0.0, nx: 0, ny: 1 }
    ],
    uvScaleZ: 7.5
  });
  const chevronMesh = new THREE.Mesh(chevronGeo, chevronMat);
  chevronMesh.name = 'maglev_speed_chevrons';
  chevronMesh.renderOrder = 3;
  root.add(chevronMesh);

  // --- 3. Underwater Haunch Fairings & Longitudinal Steel Spine Beams (0.00 -> TUBE_END_S) ---
  // Fills cleanly between the deck edge and the lower curved glass sill so zero floating gaps show.
  for (const side of [-1, 1]) {
    const haunchPts = side > 0
      ? [[2.56, -5.06], [5.10, -5.06], [5.62, -4.46], [2.78, -4.42]]
      : [[-5.10, -5.06], [-2.56, -5.06], [-2.78, -4.42], [-5.62, -4.46]];
    const hGeo = buildSweptProfile(track, {
      s0: 0.0,
      s1: TUBE_END_S,
      segs: 240,
      profile: makeHardPolyProfile(haunchPts),
      uvScaleZ: 12.0
    });
    root.add(new THREE.Mesh(hGeo, darkSteelMat));

    // Primary longitudinal steel spine beam along bottom centered at up = -5.50 m!
    const sx = side * 1.55;
    const spinePoly = [
      [sx - 0.25, -5.80],
      [sx + 0.25, -5.80],
      [sx + 0.25, -5.70],
      [sx + 0.14, -5.66],
      [sx + 0.14, -5.34],
      [sx + 0.25, -5.30],
      [sx + 0.25, -5.20],
      [sx - 0.25, -5.20],
      [sx - 0.25, -5.30],
      [sx - 0.14, -5.34],
      [sx - 0.14, -5.66],
      [sx - 0.25, -5.70]
    ];
    const spineGeo = buildSweptProfile(track, {
      s0: 0.0,
      s1: TUBE_END_S,
      segs: 240,
      profile: makeHardPolyProfile(spinePoly),
      uvScaleZ: 10.0
    });
    root.add(new THREE.Mesh(spineGeo, titaniumMat));

    // Lateral pressurized service conduit tucked in lower haunch
    const condProfile = makeCircleProfile(0.24, 10).map(p => ({
      ...p,
      x: p.x + side * 4.05,
      y: p.y - 5.18
    }));
    root.add(new THREE.Mesh(buildSweptProfile(track, {
      s0: 0.0, s1: TUBE_END_S, segs: 180, profile: condProfile, uvScaleZ: 12.0
    }), darkSteelMat));

    // Slim exterior high-tensile longitudinal tension rod at +/-66 deg from zenith (clear whale-watching dome!)
    const upAng = Math.PI / 2 - side * (66 * Math.PI / 180);
    const rx = Math.cos(upAng) * (R + 0.58);
    const ry = Math.sin(upAng) * (R + 0.58);
    const rodProf = makeCircleProfile(0.085, 8).map(p => ({ ...p, x: p.x + rx, y: p.y + ry }));
    root.add(new THREE.Mesh(buildSweptProfile(track, {
      s0: 0.0, s1: TUBE_END_S, segs: 200, profile: rodProf, uvScaleZ: 16.0
    }), titaniumMat));

    // Lower exterior tension spine bar at +/-38 deg from bottom
    const loAng = -Math.PI / 2 + side * (38 * Math.PI / 180);
    const lx = Math.cos(loAng) * (R + 0.58);
    const ly = Math.sin(loAng) * (R + 0.58);
    const barProf = makeCircleProfile(0.14, 8).map(p => ({ ...p, x: p.x + lx, y: p.y + ly }));
    root.add(new THREE.Mesh(buildSweptProfile(track, {
      s0: 0.0, s1: TUBE_END_S, segs: 200, profile: barProf, uvScaleZ: 16.0
    }), darkSteelMat));
  }

  // Deep central pressurized utility keel tube (x = 0, up = -6.12 m)
  const keelProf = makeCircleProfile(0.46, 14).map(p => ({ ...p, y: p.y - 6.12 }));
  root.add(new THREE.Mesh(buildSweptProfile(track, {
    s0: 0.0, s1: TUBE_END_S, segs: 220, profile: keelProf, uvScaleZ: 12.0
  }), darkSteelMat));

  // --- 4. Zone Border Emergency Bulkhead Collars (-100m, -200m, -320m + Entry & Ascent Locks) ---
  const bulkheadSpecs = [
    {
      id: 'bulkheadEntry',
      s: 0.004,
      depthLabel: '-26m',
      sectorLabel: 'SECTOR 01 // CORAL GATE',
      subLabel: 'PRESSURE LOCK 2.6 BAR',
      accentColor: '#3ce8ff',
      warningColor: '#ffb332',
      accentHex: 0x3ce8ff,
      warningHex: 0xffb332
    },
    {
      id: 'bulkhead100',
      s: 0.19,
      depthLabel: '-100m',
      sectorLabel: 'SECTOR 02 // KELP CATHEDRAL',
      subLabel: 'MAX P 11.2 BAR // SEALED',
      accentColor: '#2cf5a8',
      warningColor: '#ffb02e',
      accentHex: 0x2cf5a8,
      warningHex: 0xffb02e
    },
    {
      id: 'bulkhead200',
      s: 0.37,
      depthLabel: '-200m',
      sectorLabel: 'SECTOR 03 // HADAL VENTS',
      subLabel: 'THERMAL SHIELD // 22.0 BAR',
      accentColor: '#ff7d30',
      warningColor: '#ffc233',
      accentHex: 0xff7d30,
      warningHex: 0xffc233
    },
    {
      id: 'bulkhead320',
      s: 0.56,
      depthLabel: '-320m',
      sectorLabel: 'SECTOR 04 // ABYSSAL TRENCH',
      subLabel: 'EXTREME DEPTH // 33.4 BAR',
      accentColor: '#48a4ff',
      warningColor: '#ff9628',
      accentHex: 0x48a4ff,
      warningHex: 0xff9628
    },
    {
      id: 'bulkheadAscent',
      s: 0.74,
      depthLabel: '-215m',
      sectorLabel: 'TOWER 01 // BREACH ASCENT',
      subLabel: 'HELICAL LAUNCH LOCK READY',
      accentColor: '#98f2ff',
      warningColor: '#ffca44',
      accentHex: 0x98f2ff,
      warningHex: 0xffca44
    }
  ];

  const bulkheadAnims = [];
  const anchors = {};
  const bulkheadSList = bulkheadSpecs.map(b => b.s);

  for (const spec of bulkheadSpecs) {
    const stencilMap = createDepthStencilTexture(spec);
    const stencilEmissiveMap = createDepthEmissiveTexture(spec);
    const sidePlacard = createSidePlacardTextures(spec);
    const { group, beaconMat, accentMat } = createBulkheadCollar({
      innerRadius: R,
      stencilMap,
      stencilEmissiveMap,
      sidePlacardMap: sidePlacard.map,
      sidePlacardEmissiveMap: sidePlacard.emissiveMap,
      titaniumMat,
      darkSteelMat,
      accentHex: spec.accentHex,
      warningHex: spec.warningHex
    });
    const fr = track.getFrame(spec.s);
    group.name = spec.id;
    group.position.copy(fr.pos);
    group.quaternion.copy(fr.quaternion);
    root.add(group);
    anchors[spec.id] = group;
    bulkheadAnims.push({ beaconMat, accentMat, baseWarn: new THREE.Color(spec.warningHex), baseAcc: new THREE.Color(spec.accentHex), phase: spec.s * 17.0 });
  }

  // --- 5. Instanced Heavy Bolted Titanium Circular Ribs (~every 16 m) ---
  const ribDs = BAY_LEN / TRACK_LEN;
  const ribMatrices = [];
  const heavyRibMatrices = [];
  const dummy = new THREE.Object3D();

  let ribIdx = 0;
  for (let s = 0.008; s < TUBE_END_S - 0.002; s += ribDs) {
    // Skip ribs colliding directly inside monumental bulkhead drums
    const insideBulkhead = bulkheadSList.some(bs => Math.abs(s - bs) * TRACK_LEN < 8.4);
    if (!insideBulkhead) {
      const fr = track.getFrame(s);
      dummy.position.copy(fr.pos);
      dummy.quaternion.copy(fr.quaternion);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ribMatrices.push(dummy.matrix.clone());
      if (ribIdx % 4 === 0 && s < BREACH_S - 0.008) {
        heavyRibMatrices.push(dummy.matrix.clone());
      }
    }
    ribIdx++;
  }

  const ribGeos = createRibUnitGeometries(R);
  const addInstanced = (geo, mat, mats, name) => {
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    im.name = name;
    for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, mats[i]);
    im.instanceMatrix.needsUpdate = true;
    root.add(im);
    return im;
  };
  addInstanced(ribGeos.titanium, titaniumMat, ribMatrices, 'tunnel_ribs_titanium');
  addInstanced(ribGeos.darkSteel, darkSteelMat, ribMatrices, 'tunnel_ribs_dark');
  addInstanced(ribGeos.glowCyan, ribCyanMat, ribMatrices, 'tunnel_ribs_cyan');
  addInstanced(ribGeos.glowAmber, ribAmberMat, ribMatrices, 'tunnel_ribs_amber');

  const heavyGeos = createHeavyRibExtras(R);
  addInstanced(heavyGeos.titanium, titaniumMat, heavyRibMatrices, 'tunnel_heavy_wings');
  addInstanced(heavyGeos.darkSteel, darkSteelMat, heavyRibMatrices, 'tunnel_heavy_clevis');
  addInstanced(heavyGeos.glowAmber, ribAmberMat, heavyRibMatrices, 'tunnel_heavy_beacons');

  // Instanced spine cross-bracing ladder trusses every ~8 m
  const braceMatrices = [];
  for (let s = 0.003; s < TUBE_END_S - 0.002; s += ribDs * 0.5) {
    const insideBulkhead = bulkheadSList.some(bs => Math.abs(s - bs) * TRACK_LEN < 7.8);
    if (insideBulkhead) continue;
    const fr = track.getFrame(s);
    dummy.position.copy(fr.pos);
    dummy.quaternion.copy(fr.quaternion);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    braceMatrices.push(dummy.matrix.clone());
  }
  addInstanced(createSpineBraceGeometry(), darkSteelMat, braceMatrices, 'tunnel_spine_braces');

  // --- 6. Massive Seabed Anchor Pylons (straight world -Y into seabed across all underwater zones) ---
  const pylonGroup = new THREE.Group();
  pylonGroup.name = 'tunnel_seabed_pylons';

  // Major pylons right under every bulkhead collar
  for (const bs of bulkheadSList) {
    const fr = track.getFrame(bs);
    pylonGroup.add(buildSeabedPylonGroup({
      frame: fr,
      isMajor: true,
      dropDepth: 230,
      concreteMat,
      titaniumMat,
      darkSteelMat,
      beaconMat: pylonBeaconMat
    }));
  }

  // Regular supporting anchor pylons along shallow coral, kelp, vents, trench & lower breach tower
  for (let s = 0.025; s < BREACH_S - 0.01; s += 0.026) {
    const nearBulkhead = bulkheadSList.some(bs => Math.abs(s - bs) < 0.016);
    if (nearBulkhead) continue;
    const fr = track.getFrame(s);
    const isBreachLeg = s > 0.75;
    pylonGroup.add(buildSeabedPylonGroup({
      frame: fr,
      isMajor: isBreachLeg,
      dropDepth: isBreachLeg ? 260 : 210,
      concreteMat,
      titaniumMat,
      darkSteelMat,
      beaconMat: pylonBeaconMat
    }));
  }
  root.add(pylonGroup);

  // --- 7. Dramatic Helical Glass Breach Tower + Y=0 Wave-Deflector Collar + Launch Portal Crown ---
  const breach = createBreachCollarAssembly({
    track,
    titaniumMat,
    darkSteelMat,
    armorMat,
    cyanGlowMat: portalCyanMat,
    goldBeaconMat
  });
  breach.group.name = 'tunnel_breach_collar';
  root.add(breach.group);
  anchors.breachPortal = breach.portalAnchor;
  anchors.breachCollar = breach.collarGroup;

  // --- Pure Deterministic Update Function ---
  const colTmp = new THREE.Color();
  function update(t) {
    const tc = Math.max(0, Math.min(track.DURATION, Number(t) || 0));
    const ts = track.trainS(tc);

    glassOuterMat.uniforms.uTime.value = tc;
    glassOuterMat.uniforms.uTrainS.value = ts;
    glassInnerMat.uniforms.uTime.value = tc;
    glassInnerMat.uniforms.uTrainS.value = ts;

    chevronMat.uniforms.uTime.value = tc;
    chevronMat.uniforms.uTrainS.value = ts;

    railGlowMat.uniforms.uTime.value = tc;
    railGlowMat.uniforms.uTrainS.value = ts;

    ribCyanMat.uniforms.uTime.value = tc;
    ribAmberMat.uniforms.uTime.value = tc;

    // Gentle calm beacon pulse on bulkheads & breach collar (flash-safe <= 1 Hz smooth sine)
    const warnPulse = 0.78 + 0.55 * Math.sin(tc * 2.8);
    goldBeaconMat.color.setRGB(1.0 * warnPulse, 0.72 * warnPulse, 0.28 * warnPulse);

    for (const ba of bulkheadAnims) {
      const p = 0.8 + 0.45 * Math.sin(tc * 2.2 + ba.phase);
      colTmp.copy(ba.baseWarn).multiplyScalar(p);
      ba.beaconMat.color.copy(colTmp);
      const ap = 0.9 + 0.35 * Math.sin(tc * 3.1 + ba.phase * 0.7);
      colTmp.copy(ba.baseAcc).multiplyScalar(ap);
      ba.accentMat.color.copy(colTmp);
    }

    const portalPulse = 1.0 + 0.35 * Math.sin(tc * 3.4);
    portalCyanMat.color.setRGB(0.38 * portalPulse, 0.95 * portalPulse, 1.0 * portalPulse);
  }

  return { root, update, anchors };
}
