import * as THREE from 'three';
import { YARD_CONFIG } from './config.js';
import { createRng, clamp01 } from './rng.js';
import { InstanceBatch, addBoxTruss, addFlatTruss } from './trusses.js';
import { makeSignTexture } from './textures.js';

export function createDockStructure(mats, seed = 1337) {
  const rng = createRng(seed + 101);
  const cfg = YARD_CONFIG;
  const {
    xStart, xEnd, clearHalfZ, clearYMin, clearYMax,
    towerHalfZOuter, keelYBottom, archYTop, bayXs, craneRailY, craneRailZ,
  } = cfg.bay;

  const group = new THREE.Group();
  group.name = 'dock_superstructure';

  // Shared unit geometries for ultra-fast InstancedMesh batching
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const unitSphere = new THREE.SphereGeometry(0.5, 12, 8);
  const unitPlate = new THREE.BoxGeometry(1, 1, 1);

  const chordBatch = new InstanceBatch(unitBox, mats.trussSteel, { name: 'dock_truss_chords' });
  const strutBatch = new InstanceBatch(unitBox, mats.trussDark, { name: 'dock_truss_struts' });
  const gussetBatch = new InstanceBatch(unitBox, mats.hullDark, { name: 'dock_truss_gussets' });
  const hullDarkBatch = new InstanceBatch(unitBox, mats.hullDark, { name: 'dock_hull_dark' });
  const hullMidBatch = new InstanceBatch(unitBox, mats.hullMid, { name: 'dock_hull_mid' });
  const hullCeramicBatch = new InstanceBatch(unitBox, mats.hullCeramic, { name: 'dock_hull_ceramic' });
  const hazardBatch = new InstanceBatch(unitBox, mats.hazard, { name: 'dock_hazard_bands' });
  const cargoBatch = new InstanceBatch(unitPlate, mats.cargoPainted, { name: 'dock_cargo_pods' });
  const pipeRingBatch = new InstanceBatch(unitCyl, mats.hullDark, { name: 'dock_pipe_collars' });
  const floodWarmBatch = new InstanceBatch(unitBox, mats.floodWarm, { name: 'dock_floods_warm' });
  const floodCoolBatch = new InstanceBatch(unitBox, mats.floodCool, { name: 'dock_floods_cool' });
  const stanchionBatch = new InstanceBatch(unitBox, mats.trussSteel, { name: 'dock_catwalk_rails' });
  const gratingBatch = new InstanceBatch(unitBox, mats.grating, { name: 'dock_catwalk_decks' });
  const windowBatch = new InstanceBatch(unitBox, mats.windows, { name: 'dock_windows' });
  const dishBatch = new InstanceBatch(unitCyl, mats.hullCeramic, { name: 'dock_comms_dishes' });
  const goldCylBatch = new InstanceBatch(unitCyl, mats.goldFoil, { name: 'dock_gold_cyls' });

  // Dynamic beacon records so update(t) animates strobes purely as a function of t
  const redBeacons = [];
  const amberBeacons = [];
  const cyanBeacons = [];
  const runwayChevrons = []; // { mesh, mat, xIndex, phase }

  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ── 1. Massive Keel Backbone Spine (underneath ship, y = clearYMin-10 .. keelYBottom) ──
  const keelTopY = clearYMin - 8;       // -112
  const keelMidY = keelTopY - 22;       // -134
  const keelBotY = keelYBottom;         // -162
  const keelZs = [-92, -46, 0, 46, 92];

  // Longitudinal keel box trusses
  for (const kz of keelZs) {
    const isOuter = Math.abs(kz) === 92;
    const isCenter = kz === 0;
    const w = isCenter ? 14 : isOuter ? 12 : 9;
    const h = isCenter ? 18 : 14;
    const y = isCenter ? keelMidY - 8 : keelTopY - 12;
    addBoxTruss(chordBatch, strutBatch, V(xStart, y, kz), V(xEnd, y, kz), w, h, 36, isCenter ? 1.15 : 0.88, isCenter ? 0.48 : 0.36, {
      upHint: V(0, 1, 0),
      gussets: isOuter || isCenter,
      gussetBatch,
      doubleX: isOuter || isCenter,
    });
  }
  // Keel armored spine decking plates + hazard stripes
  for (let x = xStart + 18; x < xEnd - 10; x += 38) {
    hullDarkBatch.addBoxXYZ(x, keelTopY - 2, 0, 32, 3.2, 62);
    hullMidBatch.addBoxXYZ(x, keelBotY + 8, 0, 26, 6, 38);
    if (rng() < 0.55) {
      hullCeramicBatch.addBoxXYZ(x + 8, keelTopY - 5, (rng() < 0.5 ? -1 : 1) * 58, 16, 4.5, 16);
    }
    if (Math.abs(x % 76) < 20) {
      hazardBatch.addBoxXYZ(x, keelTopY - 1, -99, 18, 2.2, 2.2);
      hazardBatch.addBoxXYZ(x, keelTopY - 1, 99, 18, 2.2, 2.2);
    }
  }

  // Keel transverse cross-girders connecting port & starboard towers beneath ship
  for (const bx of bayXs) {
    addBoxTruss(
      chordBatch, strutBatch,
      V(bx, keelMidY, -clearHalfZ - 48),
      V(bx, keelMidY, clearHalfZ + 48),
      18, 22, 16, 1.1, 0.48,
      { upHint: V(0, 1, 0), gussets: true, gussetBatch, doubleX: true }
    );
    // Secondary keel drop ribs
    addBoxTruss(
      chordBatch, strutBatch,
      V(bx, keelBotY + 6, -110),
      V(bx, keelBotY + 6, 110),
      11, 10, 10, 0.78, 0.34,
      { upHint: V(0, 1, 0), doubleX: false }
    );
    // Heavy keel saddle buttresses sloping up to lower towers
    for (const s of [-1, 1]) {
      addBoxTruss(
        chordBatch, strutBatch,
        V(bx, keelBotY + 6, s * 96),
        V(bx, clearYMin + 8, s * (clearHalfZ + 38)),
        10, 10, 6, 0.85, 0.36,
        { upHint: V(1, 0, 0) }
      );
    }
    // Armored under-keel keel reactor / ballast pods
    for (const s of [-1, 1]) {
      hullDarkBatch.addBoxXYZ(bx, keelBotY - 6, s * 42, 28, 16, 26);
      hullCeramicBatch.addBoxXYZ(bx, keelBotY - 14, s * 42, 18, 6, 18);
      goldCylBatch.addBoxXYZ(bx + 16, keelBotY - 6, s * 42, 10, 14, 10, 0, 0, Math.PI * 0.5);
    }
  }

  // ── 2. Five Monumental Portal Gantry Towers & Cantilever Arches ──
  const innerZ = clearHalfZ + 10;          // 132 (faces inner ship bay with clear air)
  const midZ = clearHalfZ + 34;            // 156
  const outerZ = towerHalfZOuter;          // 186

  for (let bi = 0; bi < bayXs.length; bi++) {
    const bx = bayXs[bi];
    const isMajor = bi === 1 || bi === 3;
    const isForward = bi === bayXs.length - 1;

    for (const s of [-1, 1]) {
      // Inner vertical main pylon tower
      addBoxTruss(
        chordBatch, strutBatch,
        V(bx, keelMidY, s * innerZ),
        V(bx, archYTop - 6, s * innerZ),
        16, 18, 14, 1.05, 0.44,
        { upHint: V(1, 0, 0), gussets: true, gussetBatch, doubleX: true }
      );

      // Outer vertical main pylon tower (extended solidly to archYTop - 16)
      addBoxTruss(
        chordBatch, strutBatch,
        V(bx, keelMidY + 26, s * outerZ),
        V(bx, archYTop - 14, s * outerZ),
        14, 16, 12, 0.92, 0.38,
        { upHint: V(1, 0, 0), doubleX: true }
      );
      // Heavy armored spire base cap sealing the top of the outer pylon tower cleanly
      hullDarkBatch.addBoxXYZ(bx, archYTop - 12, s * outerZ, 16, 6.5, 18);
      hazardBatch.addBoxXYZ(bx, archYTop - 10, s * (outerZ + 8.8), 15.5, 2.2, 1.4);

      // Horizontal tie decks connecting inner and outer pylon columns at 5 heights
      for (const ty of [-94, -36, 22, 78, 134]) {
        addBoxTruss(
          chordBatch, strutBatch,
          V(bx, ty, s * innerZ),
          V(bx, ty, s * outerZ),
          12, 9, 4, 0.72, 0.32,
          { upHint: V(0, 1, 0), doubleX: false }
        );
      }

      // Dramatic diagonal exterior flying buttresses
      addBoxTruss(
        chordBatch, strutBatch,
        V(bx, -98, s * outerZ),
        V(bx, 22, s * innerZ),
        9, 9, 6, 0.65, 0.28,
        { upHint: V(1, 0, 0) }
      );
      addBoxTruss(
        chordBatch, strutBatch,
        V(bx, 22, s * outerZ),
        V(bx, 136, s * innerZ),
        9, 9, 6, 0.65, 0.28,
        { upHint: V(1, 0, 0) }
      );

      // Armored core blocks, elevator shafts, ribbed ceramic housings + lit maintenance view slits (zero bland cubes!)
      hullDarkBatch.addBoxXYZ(bx, 40, s * midZ, 20, 74, 24);
      // Horizontal stiffener band ribs wrapping main core block
      for (const ry of [14, 40, 66]) {
        hullMidBatch.addBoxXYZ(bx, ry, s * midZ, 22.4, 2.8, 26.2);
      }
      hullMidBatch.addBoxXYZ(bx, -48, s * midZ, 22, 56, 26);
      for (const ry of [-66, -30]) {
        hullDarkBatch.addBoxXYZ(bx, ry, s * midZ, 24.2, 3.0, 28.2);
      }
      // Stepped upper reactor/power housing replacing plain white cube at y=118!
      hullDarkBatch.addBoxXYZ(bx, 118, s * (midZ + 2), 18, 20, 24);
      hullCeramicBatch.addBoxXYZ(bx, 120, s * (midZ + 2), 13.5, 13.5, 25.4);
      hullMidBatch.addBoxXYZ(bx, 108, s * (midZ + 2), 19.6, 3.2, 26.2);
      hullMidBatch.addBoxXYZ(bx, 128, s * (midZ + 2), 19.6, 3.2, 26.2);
      hazardBatch.addBoxXYZ(bx, 118, s * (midZ + 14.5), 14.2, 2.8, 1.4);
      // Lower stepped ballast housing
      hullDarkBatch.addBoxXYZ(bx, -92, s * (midZ - 4), 20, 16, 24);
      hullCeramicBatch.addBoxXYZ(bx, -92, s * (midZ - 4), 14, 10, 25.6);
      // Subtle lit technical-deck porthole strips recessed on tower core flanks (huge scale cue!)
      windowBatch.addBoxXYZ(bx, 46, s * (midZ - 12.6), 12, 2.8, 0.7);
      windowBatch.addBoxXYZ(bx, 28, s * (midZ - 12.6), 12, 2.8, 0.7);
      windowBatch.addBoxXYZ(bx, -42, s * (midZ - 13.6), 14, 2.8, 0.7);
      windowBatch.addBoxXYZ(bx, 46, s * (midZ + 12.6), 12, 2.8, 0.7);
      windowBatch.addBoxXYZ(bx, -42, s * (midZ + 13.6), 14, 2.8, 0.7);

      // Hazard collar bands facing the bay
      hazardBatch.addBoxXYZ(bx, 16, s * (innerZ - 9.2), 17.5, 4.5, 2.0);
      hazardBatch.addBoxXYZ(bx, -72, s * (innerZ - 9.2), 17.5, 4.5, 2.0);
      hazardBatch.addBoxXYZ(bx, 108, s * (innerZ - 9.2), 17.5, 4.5, 2.0);

      // Upper dorsal cantilever arm curving gracefully inward — leaving central skylight open (|z| < 48)!
      const archKnee = V(bx, archYTop - 16, s * (innerZ + 2));
      const archElbow = V(bx, archYTop, s * 96);
      const archTip = V(bx, archYTop - 4, s * 48);
      addBoxTruss(chordBatch, strutBatch, archKnee, archElbow, 12, 12, 4, 0.82, 0.36, { upHint: V(1, 0, 0), gussets: true, gussetBatch });
      addBoxTruss(chordBatch, strutBatch, archElbow, archTip, 10, 9, 5, 0.72, 0.32, { upHint: V(1, 0, 0), doubleX: true });
      // Cantilever armored tip cap + amber obstacle beacon
      hullDarkBatch.addBoxXYZ(bx, archYTop - 4, s * 46, 13, 10, 9);
      hazardBatch.addBoxXYZ(bx, archYTop - 4, s * 41.2, 12, 3.2, 1.5);
      amberBeacons.push({ pos: V(bx, archYTop + 2.5, s * 45), scale: 1.5, phase: bi * 0.4 + (s > 0 ? 0.5 : 0) });

      // Top gantry spire mast rooted solidly inside tower base cap (archYTop - 14 -> spireTopY, ZERO gap!)
      const spireTopY = archYTop + (isMajor ? 52 : 34);
      addFlatTruss(chordBatch, strutBatch, V(bx, archYTop - 14, s * outerZ), V(bx, spireTopY, s * outerZ), 5.4, isMajor ? 6 : 4, 0.42, 0.2, V(0, 0, 1));
      // Diagonal guy-struts anchoring spire waist cleanly to outer tower top cap
      chordBatch.addSegment(V(bx, archYTop - 10, s * outerZ - 6.5), V(bx, archYTop + 6, s * outerZ), 0.34, 0.34);
      chordBatch.addSegment(V(bx, archYTop - 10, s * outerZ + 6.5), V(bx, archYTop + 6, s * outerZ), 0.34, 0.34);
      redBeacons.push({ pos: V(bx, spireTopY + 1.5, s * outerZ), scale: 1.85, phase: bi * 0.33 + (s > 0 ? 0.25 : 0.75) });

      // High-bay floodlight banks aimed inward at the ship hull
      for (const fy of [-68, -10, 56, 108]) {
        const faceZ = s * (innerZ - 9.8);
        hullDarkBatch.addBoxXYZ(bx, fy, faceZ, 12, 6.2, 2.2);
        const targetBatch = (fy === 56 || fy === -10) ? floodWarmBatch : floodCoolBatch;
        for (const ox of [-3.4, 0, 3.4]) {
          targetBatch.addBoxXYZ(bx + ox, fy, faceZ - s * 1.15, 2.5, 4.2, 0.6);
        }
      }

      // Stenciled BAY ID signage mounted on the inner face and outer flank of each gantry pylon
      const bayLabel = `BAY 0${bi + 1}`;
      const subLabel = isForward ? 'DEPARTURE GATE // A-04' : 'SLIPWAY A-04 // CLEAR';
      const signTex = makeSignTexture(bayLabel, subLabel, {
        bg: '#232b35',
        fg: '#dedad0',
        stripe: isForward ? '#38b6ff' : '#d29424',
      });
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: signTex,
        emissiveIntensity: 0.42,
        metalness: 0.32,
        roughness: 0.56,
      });
      const signGeo = new THREE.PlaneGeometry(16, 6);
      const innerSign = new THREE.Mesh(signGeo, signMat);
      innerSign.position.set(bx, 64, s * (innerZ - 9.8));
      innerSign.rotation.y = s > 0 ? Math.PI : 0;
      group.add(innerSign);

      const outerSign = new THREE.Mesh(new THREE.PlaneGeometry(20, 7.5), signMat);
      outerSign.position.set(bx, 58, s * (outerZ + 8.6));
      outerSign.rotation.y = s > 0 ? 0 : Math.PI;
      group.add(outerSign);

      // Command / Observation Cupola Pods on major bays
      if (isMajor) {
        const podY = 82;
        const podZ = s * (midZ - 4);
        hullCeramicBatch.addBoxXYZ(bx + 18, podY, podZ, 26, 13, 18);
        hullDarkBatch.addBoxXYZ(bx + 18, podY + 8, podZ, 22, 4, 15);
        hullDarkBatch.addBoxXYZ(bx + 18, podY - 8, podZ, 20, 4, 16);
        // Lit observation window strip facing ship bay AND facing outward
        windowBatch.addBoxXYZ(bx + 18, podY + 1, podZ - s * 9.3, 21, 5.2, 0.8);
        windowBatch.addBoxXYZ(bx + 18, podY + 1, podZ + s * 9.3, 21, 5.2, 0.8);
        windowBatch.addBoxXYZ(bx + 31.3, podY + 1, podZ, 0.8, 5.2, 13);
        // Comms dish mounted cleanly on vertical truss pedestal (no floating!)
        stanchionBatch.addBoxXYZ(bx + 18, podY + 12.0, podZ, 1.8, 5.2, 1.8);
        stanchionBatch.addBoxXYZ(bx + 18, podY + 14.3, podZ, 3.2, 1.2, 3.2);
        dishBatch.addBoxXYZ(bx + 18, podY + 15.6, podZ, 8.2, 1.4, 8.2, 0.4, s * 0.5, 0);
        stanchionBatch.addBoxXYZ(bx + 18, podY + 18.6, podZ, 0.38, 6.2, 0.38);
        amberBeacons.push({ pos: V(bx + 18, podY + 21.8, podZ), scale: 1.2, phase: bi * 0.5 });
      }
    }

    // Overhead bridge walkway spanning ONLY aft bays (-295, -170) to tie the cathedral top while keeping forward skylight wide open!
    if (bi <= 1) {
      addBoxTruss(
        chordBatch, strutBatch,
        V(bx, archYTop + 6, -52),
        V(bx, archYTop + 6, 52),
        8, 8, 8, 0.62, 0.28,
        { upHint: V(0, 1, 0), doubleX: true }
      );
      windowBatch.addBoxXYZ(bx, archYTop + 11.2, 0, 14, 3.6, 18);
      hullDarkBatch.addBoxXYZ(bx, archYTop + 14.5, 0, 16, 3.2, 20);
      cyanBeacons.push({ pos: V(bx, archYTop + 17.5, 0), scale: 1.35, phase: bi * 0.5 });
    }
  }

  // ── 3. Longitudinal Spine Trusses, Crane Rails & Service Catwalks ──
  const spineHeights = [-96, -28, 54, craneRailY];
  for (const s of [-1, 1]) {
    for (const sy of spineHeights) {
      const isRail = sy === craneRailY;
      const sz = isRail ? s * craneRailZ : s * (innerZ + 6);
      addBoxTruss(
        chordBatch, strutBatch,
        V(xStart, sy, sz),
        V(xEnd, sy, sz),
        isRail ? 10 : 8,
        isRail ? 11 : 7,
        34,
        isRail ? 0.78 : 0.58,
        isRail ? 0.34 : 0.25,
        { upHint: V(0, 1, 0), doubleX: isRail }
      );
      // Outer spine rail at outerZ for extra truss depth & parallax during fly-throughs
      if (sy === -28 || sy === 54) {
        addBoxTruss(
          chordBatch, strutBatch,
          V(xStart + 20, sy, s * outerZ),
          V(xEnd - 15, sy, s * outerZ),
          7, 7, 28, 0.55, 0.24,
          { upHint: V(0, 1, 0), doubleX: false }
        );
      }
    }

    // Steel crane rail I-beam cap running flush atop craneRailY
    hullMidBatch.addBoxXYZ((xStart + xEnd) * 0.5, craneRailY + 6.2, s * craneRailZ, xEnd - xStart, 1.8, 3.2);

    // Service catwalk grating decks + safety railings along inner gantry walls (awesome macro/fly-through texture!)
    for (const cy of [-68, 4, 88]) {
      const cz = s * (innerZ - 6.8);
      gratingBatch.addBoxXYZ((xStart + xEnd) * 0.5, cy, cz, xEnd - xStart - 16, 0.45, 5.2);
      // Handrail top & mid rail + vertical stanchions every 14 m
      const rz = cz - s * 2.4;
      stanchionBatch.addBoxXYZ((xStart + xEnd) * 0.5, cy + 1.9, rz, xEnd - xStart - 16, 0.22, 0.22);
      stanchionBatch.addBoxXYZ((xStart + xEnd) * 0.5, cy + 1.0, rz, xEnd - xStart - 16, 0.16, 0.16);
      for (let x = xStart + 16; x < xEnd - 16; x += 14) {
        stanchionBatch.addBoxXYZ(x, cy + 1.0, rz, 0.22, 2.1, 0.22);
      }
      // Subtle amber deck runner markers every 40 m
      for (let x = xStart + 40; x < xEnd - 25; x += 40) {
        amberBeacons.push({ pos: V(x, cy + 2.25, rz), scale: 0.58, phase: (x * 0.013) % 1 });
      }
    }

    // Diagonal longitudinal cross-bracing between bays
    for (let bi = 0; bi < bayXs.length - 1; bi++) {
      const x0 = bayXs[bi];
      const x1 = bayXs[bi + 1];
      addBoxTruss(
        chordBatch, strutBatch,
        V(x0, -28, s * outerZ),
        V(x1, 54, s * outerZ),
        4.5, 4.5, 7, 0.36, 0.16,
        { upHint: V(0, 0, 1), doubleX: false }
      );
      addBoxTruss(
        chordBatch, strutBatch,
        V(x0, 54, s * outerZ),
        V(x1, -28, s * outerZ),
        4.5, 4.5, 7, 0.36, 0.16,
        { upHint: V(0, 0, 1), doubleX: false }
      );
      // Mid-span hangar structural ribs hanging inside the outer frame
      const xm = (x0 + x1) * 0.5;
      addBoxTruss(
        chordBatch, strutBatch,
        V(xm, -96, s * innerZ),
        V(xm, 126, s * innerZ),
        7, 7, 10, 0.52, 0.22,
        { upHint: V(1, 0, 0), doubleX: false }
      );
      // Mid-span floodlight strip pods
      hullDarkBatch.addBoxXYZ(xm, 32, s * (innerZ - 5.2), 16, 4.2, 1.8);
      floodCoolBatch.addBoxXYZ(xm, 32, s * (innerZ - 6.2), 13.5, 2.4, 0.5);
    }

    // ── 4. Cryogenic Fuel & Umbilical Conduit Bundles (swept TubeGeometry!) ──
    for (let pi = 0; pi < 3; pi++) {
      const py = -54 + pi * 9.5;
      const pz = s * (innerZ + 1.5 + pi * 3.8);
      const pts = [
        V(xStart + 10, py, pz),
        V(-240, py + (pi - 1) * 1.4, pz),
        V(-110, py, pz),
        V(30, py - (pi - 1) * 1.2, pz),
        V(180, py, pz),
        V(xEnd - 22, py, pz),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const radius = pi === 0 ? 1.85 : pi === 1 ? 1.35 : 0.95;
      const tubeGeo = new THREE.TubeGeometry(curve, 64, radius, 10, false);
      const tubeMat = pi === 0 ? mats.pipeWhite : pi === 1 ? mats.pipeOrange : mats.trussSteel;
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.name = `dock_conduit_${s > 0 ? 'sb' : 'pt'}_${pi}`;
      group.add(tube);

      // Bolted flange collar rings along each conduit
      for (let t = 0.04; t <= 0.96; t += 0.06) {
        const pt = curve.getPoint(t);
        pipeRingBatch.addBoxXYZ(pt.x, pt.y, pt.z, radius * 2.5, 1.6, radius * 2.5, 0, 0, Math.PI * 0.5);
      }
      // Cap BOTH pipe ends cleanly with bolted blind flange caps & vertical feeder elbows into spine trusses!
      for (const endX of [xStart + 10, xEnd - 22]) {
        pipeRingBatch.addBoxXYZ(endX, py, pz, radius * 3.1, 2.2, radius * 3.1, 0, 0, Math.PI * 0.5);
        hullDarkBatch.addBoxXYZ(endX + (endX > 0 ? 1.4 : -1.4), py, pz, 1.2, radius * 2.1, radius * 2.1);
        const dropLeg = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.85, radius * 0.85, 22, 8),
          tubeMat
        );
        dropLeg.position.set(endX, py - 11, pz);
        group.add(dropLeg);
      }
    }

    // High-level dorsal LOX transfer pipe feeding forward (with capped ends + riser drops!)
    const dCurve = new THREE.CatmullRomCurve3([
      V(xStart + 45, 98, s * (innerZ + 14)),
      V(-180, 104, s * (innerZ + 16)),
      V(40, 100, s * (innerZ + 14)),
      V(210, 96, s * (innerZ + 12)),
    ]);
    const dPipe = new THREE.Mesh(new THREE.TubeGeometry(dCurve, 44, 1.4, 8, false), mats.pipeWhite);
    group.add(dPipe);
    pipeRingBatch.addBoxXYZ(xStart + 45, 98, s * (innerZ + 14), 4.0, 2.0, 4.0, 0, 0, Math.PI * 0.5);
    pipeRingBatch.addBoxXYZ(210, 96, s * (innerZ + 12), 4.0, 2.0, 4.0, 0, 0, Math.PI * 0.5);
  }

  // ── 5. Industrial Outrigger Modules: Cryo Spheres, Radiator Wings, Solar Arrays, Cargo Pods ──
  const sphereGeo = new THREE.SphereGeometry(18, 24, 18);
  const tankWhiteBatch = new InstanceBatch(sphereGeo, mats.hullCeramic, { name: 'dock_cryo_spheres' });
  const tankGoldBatch = new InstanceBatch(sphereGeo, mats.goldFoil, { name: 'dock_cryo_spheres_gold' });

  for (const s of [-1, 1]) {
    // Cryogenic tank farm clusters outboard of Bays 01-03
    const tankXs = [-232, -110, 18];
    tankXs.forEach((tx, ti) => {
      const tz = s * (outerZ + 38);
      const ty = ti % 2 === 0 ? -18 : 26;
      // Structural truss outrigger cradling the sphere farm
      addBoxTruss(
        chordBatch, strutBatch,
        V(tx, ty, s * outerZ),
        V(tx, ty, tz + s * 22),
        14, 14, 4, 0.72, 0.3,
        { upHint: V(0, 1, 0) }
      );
      if (ti === 1) tankGoldBatch.addBoxXYZ(tx, ty + 24, tz, 0.88, 0.88, 0.88);
      else tankWhiteBatch.addBoxXYZ(tx, ty + 24, tz, 1.0, 1.0, 1.0);
      tankWhiteBatch.addBoxXYZ(tx, ty - 24, tz, 0.85, 0.85, 0.85);
      // Structural collar rings & vertical support saddle stanchions cradling spheres solidly into horizontal outrigger boom!
      for (const [cyOff, rad] of [[24, ti === 1 ? 16.5 : 18.8], [-24, 16.0]]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.9, 8, 24), mats.trussSteel);
        ring.position.set(tx, ty + cyOff, tz);
        ring.rotation.x = Math.PI * 0.5;
        group.add(ring);
        const vRing = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.72, 8, 24), mats.trussDark);
        vRing.position.set(tx, ty + cyOff, tz);
        group.add(vRing);
        // 4 sturdy steel support legs tying ring straight into horizontal outrigger boom at y=ty
        for (const ox of [-6.5, 6.5]) {
          for (const oz of [-6.5, 6.5]) {
            stanchionBatch.addBoxXYZ(tx + ox, ty + cyOff * 0.5, tz + oz, 1.5, Math.abs(cyOff) - 2, 1.5);
          }
        }
      }
      // Connecting vertical manifold pipe
      const mPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.5, 62, 10),
        mats.pipeOrange
      );
      mPipe.position.set(tx, ty, tz - s * 14);
      group.add(mPipe);
    });

    // Colossal Thermal Radiator Wings projecting outward from aft/mid towers
    for (const [rx, ry, angX, wingLen] of [[-170, 56, 0.32, 92], [-45, -48, -0.25, 86], [80, 62, 0.42, 78]]) {
      const radBoomEnd = V(rx, ry, s * (outerZ + wingLen + 26));
      addBoxTruss(
        chordBatch, strutBatch,
        V(rx, ry, s * outerZ),
        radBoomEnd,
        5.5, 5.5, 7, 0.42, 0.18,
        { upHint: V(0, 1, 0) }
      );
      for (const ox of [-16, 16]) {
        const panelGroup = new THREE.Group();
        panelGroup.position.set(rx + ox, ry, s * (outerZ + wingLen * 0.56 + 18));
        panelGroup.rotation.x = Math.PI * 0.5 + angX;
        panelGroup.rotation.y = s * 0.08;
        const pLen = wingLen * 0.86;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(26, pLen, 0.7), mats.radiator);
        panelGroup.add(panel);
        // Bright titanium edge rails catching sunrise rim light!
        for (const ex of [-13.2, 13.2]) {
          const edge = new THREE.Mesh(new THREE.BoxGeometry(0.95, pLen + 1.0, 1.55), mats.trussSteel);
          edge.position.x = ex;
          panelGroup.add(edge);
        }
        const tipCap = new THREE.Mesh(new THREE.BoxGeometry(27.4, 1.6, 1.8), mats.copper);
        tipCap.position.y = pLen * 0.5;
        panelGroup.add(tipCap);
        const rootCap = tipCap.clone();
        rootCap.position.y = -pLen * 0.5;
        panelGroup.add(rootCap);
        group.add(panelGroup);
      }
      redBeacons.push({ pos: V(rx, ry + 5, s * (outerZ + wingLen + 28)), scale: 1.4, phase: (rx * 0.009) % 1 });
    }

    // Dual Aft Solar Array Wings (huge silhouette catching golden dawn reflections)
    for (const [sx, sy, tilt] of [[-295, 132, 0.28], [-295, -96, -0.35]]) {
      const boomLen = 118;
      const boomEnd = V(sx, sy, s * (outerZ + boomLen));
      addFlatTruss(
        chordBatch, strutBatch,
        V(sx, sy, s * outerZ),
        boomEnd,
        6, 10, 0.45, 0.2,
        V(1, 0, 0)
      );
      for (const side of [-1, 1]) {
        const wLen = boomLen * 0.84;
        const wing = new THREE.Mesh(new THREE.BoxGeometry(24, wLen, 0.45), mats.solar);
        wing.position.set(sx + side * 16, sy, s * (outerZ + boomLen * 0.54));
        wing.rotation.x = Math.PI * 0.5;
        wing.rotation.z = tilt;
        group.add(wing);
        // Rigid spine bar linking solar wing straight into the horizontal boom
        const spine = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, wLen + 2), mats.trussSteel);
        spine.position.set(sx + side * 16, sy, s * (outerZ + boomLen * 0.54));
        group.add(spine);
        const yoke = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 2.2), mats.hullMid);
        yoke.position.set(sx + side * 8, sy, s * (outerZ + boomLen * 0.54));
        group.add(yoke);
      }
      amberBeacons.push({ pos: boomEnd.clone(), scale: 1.5, phase: s > 0 ? 0.2 : 0.7 });
    }

    // Solid steel cargo-rack platform decks spanning z = ±90 .. ±124 so cargo pods NEVER float!
    hullDarkBatch.addBoxXYZ(-35, keelTopY + 1.2, s * 107, 610, 2.4, 34);
    for (let cx = -325; cx <= 255; cx += 48) {
      stanchionBatch.addBoxXYZ(cx, keelTopY - 6, s * 107, 2.8, 12, 32);
    }

    // Industrial Cargo Container Pods racked solidly atop the keel rack decks (zero gap!)
    const podPalette = [0x9e512f, 0x3b5875, 0xc2b9a5, 0x50614c, 0x454e59, 0xb88424];
    for (let cx = -325; cx <= 255; cx += 24) {
      if (rng() < 0.22) continue;
      const tiers = 1 + Math.floor(rng() * 2);
      for (let t = 0; t < tiers; t++) {
        const colHex = podPalette[Math.floor(rng() * podPalette.length)];
        const pw = 10 + rng() * 8;
        const ph = 4.6 + rng() * 1.4;
        const pd = 6.2 + rng() * 2.2;
        const pz = s * (100 + rng() * 16);
        const py = (keelTopY + 2.4) + ph * 0.5 + t * (ph + 0.35);
        cargoBatch.addBoxXYZ(
          cx + (rng() - 0.5) * 4,
          py,
          pz,
          pw, ph, pd,
          0, 0, 0,
          colHex
        );
      }
    }
  }

  // ── 6. Aft Exhaust Blast Deflector Collar (strictly outside engine plume radius 118 m!) ──
  const defX = cfg.deflector.xStart + 22;
  const defR = cfg.deflector.innerRadius;
  const ribCount = 12;
  for (let i = 0; i < ribCount; i++) {
    const ang = (i / ribCount) * Math.PI * 2;
    const cy = Math.cos(ang) * (defR + 22);
    const cz = Math.sin(ang) * (defR + 22);
    const innerP = V(defX + 18, Math.cos(ang) * defR, Math.sin(ang) * defR);
    const outerP = V(defX - 24, Math.cos(ang) * (defR + 52), Math.sin(ang) * (defR + 52));
    // Radial deflector truss rib
    addBoxTruss(chordBatch, strutBatch, innerP, outerP, 6, 8, 4, 0.52, 0.22, { upHint: V(1, 0, 0) });
    // Angled armored heat baffle plate
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(28, 3.2, 26), mats.hullDark);
    baffle.position.set(defX - 2, cy, cz);
    baffle.lookAt(V(defX + 80, 0, 0));
    group.add(baffle);
    if (i % 3 === 0) {
      redBeacons.push({ pos: outerP.clone(), scale: 1.7, phase: i / ribCount });
    }
  }
  // Ring chords connecting blast deflector ribs
  for (let i = 0; i < ribCount; i++) {
    const a0 = (i / ribCount) * Math.PI * 2;
    const a1 = ((i + 1) / ribCount) * Math.PI * 2;
    const r = defR + 34;
    addBoxTruss(
      chordBatch, strutBatch,
      V(defX - 8, Math.cos(a0) * r, Math.sin(a0) * r),
      V(defX - 8, Math.cos(a1) * r, Math.sin(a1) * r),
      6, 6, 5, 0.5, 0.22,
      { upHint: V(1, 0, 0), doubleX: false }
    );
  }

  // ── 7. Bow Departure Guide Pylons (+X launch corridor strobes!) ──
  const rw = cfg.runway;
  for (let i = 0; i < rw.pylonCount; i++) {
    const px = rw.xStart + (i / (rw.pylonCount - 1)) * (rw.xEnd - rw.xStart);
    for (const s of [-1, 1]) {
      const pz = s * (rw.zOffset + i * 5);
      // Lower & upper sleek canted runway truss towers
      addBoxTruss(
        chordBatch, strutBatch,
        V(px, rw.yLow - 36, pz),
        V(px, rw.yHigh + 26, pz),
        6.5, 6.5, 10, 0.52, 0.22,
        { upHint: V(1, 0, 0), doubleX: false }
      );
      // Horizontal stabilizer arm pointing slightly forward & outward
      addBoxTruss(
        chordBatch, strutBatch,
        V(px, 0, pz),
        V(px, 0, pz + s * 28),
        5, 5, 3, 0.42, 0.18,
        { upHint: V(0, 1, 0) }
      );
      // Top & bottom beacon tips
      redBeacons.push({ pos: V(px, rw.yHigh + 28, pz), scale: 1.5, phase: i * 0.25 });
      amberBeacons.push({ pos: V(px, rw.yLow - 38, pz), scale: 1.35, phase: i * 0.25 + 0.5 });

      // Sequential pulsing departure chevron guide lights facing inward toward launch axis
      for (const cy of [-52, 0, 52]) {
        const chevMat = new THREE.MeshStandardMaterial({
          color: 0x99ebff,
          emissive: 0x26c6ff,
          emissiveIntensity: 1.2,
          roughness: 0.25,
        });
        const chevMesh = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.2, 2.2), chevMat);
        chevMesh.position.set(px, cy, pz - s * 4.2);
        group.add(chevMesh);
        runwayChevrons.push({ mesh: chevMesh, mat: chevMat, index: i, side: s });
      }
    }
  }
  // Connect runway pylons longitudinally far outside the ship clearance envelope
  for (const s of [-1, 1]) {
    addBoxTruss(
      chordBatch, strutBatch,
      V(xEnd - 8, 54, s * outerZ),
      V(rw.xEnd, 0, s * (rw.zOffset + 15)),
      5.5, 5.5, 10, 0.46, 0.2,
      { upHint: V(0, 1, 0), doubleX: false }
    );
    addBoxTruss(
      chordBatch, strutBatch,
      V(xEnd - 8, -28, s * outerZ),
      V(rw.xEnd, -60, s * (rw.zOffset + 15)),
      5.5, 5.5, 10, 0.46, 0.2,
      { upHint: V(0, 1, 0), doubleX: false }
    );
  }

  // ── 8. Distant Civilization-Scale Sister Drydocks (far background depth!) ──
  function addSisterDock(cx, cy, cz, scale, rotY, rotZ) {
    const sg = new THREE.Group();
    sg.name = 'sister_drydock';
    sg.position.set(cx, cy, cz);
    sg.rotation.set(0.06, rotY, rotZ);

    const sChord = new InstanceBatch(unitBox, mats.trussDark, { name: 'sister_chords' });
    const sHull = new InstanceBatch(unitBox, mats.hullDark, { name: 'sister_hull' });
    const len = 460 * scale;
    const hw = 95 * scale;
    const hh = 72 * scale;
    for (const y of [-hh, hh]) {
      for (const z of [-hw, hw]) {
        sChord.addSegment(V(-len * 0.5, y, z), V(len * 0.5, y, z), 6 * scale, 6 * scale);
      }
    }
    for (let x = -len * 0.5; x <= len * 0.5 + 1; x += len / 5) {
      sChord.addSegment(V(x, -hh, -hw), V(x, hh, -hw), 5 * scale, 5 * scale);
      sChord.addSegment(V(x, -hh, hw), V(x, hh, hw), 5 * scale, 5 * scale);
      sChord.addSegment(V(x, -hh, -hw), V(x, -hh, hw), 5 * scale, 5 * scale);
      sHull.addBoxXYZ(x, 0, -hw - 12 * scale, 22 * scale, 48 * scale, 18 * scale);
      sHull.addBoxXYZ(x, 0, hw + 12 * scale, 22 * scale, 48 * scale, 18 * scale);
    }
    // Partial hull keel silhouette inside sister berth (tells story of an entire fleet being built!)
    sHull.addBoxXYZ(0, 0, 0, len * 0.52, 26 * scale, 34 * scale);

    const m1 = sChord.build(); if (m1) sg.add(m1);
    const m2 = sHull.build(); if (m2) sg.add(m2);
    // Tiny navigation lights
    const sLit = new THREE.Mesh(unitSphere, mats.beaconAmber);
    sLit.scale.setScalar(5.5 * scale);
    sLit.position.set(len * 0.5, hh, hw);
    sg.add(sLit);
    const sLit2 = sLit.clone();
    sLit2.position.set(-len * 0.5, hh, -hw);
    sg.add(sLit2);
    const sLit3 = new THREE.Mesh(unitSphere, mats.beaconRed);
    sLit3.scale.setScalar(5.5 * scale);
    sLit3.position.set(0, -hh, hw);
    sg.add(sLit3);

    group.add(sg);
  }
  addSisterDock(-560, -170, -920, 0.92, 0.22, -0.05);
  addSisterDock(740, -240, -1380, 0.78, -0.18, 0.04);

  // ── Build all InstancedMesh batches into dock group ──
  const batches = [
    chordBatch, strutBatch, gussetBatch,
    hullDarkBatch, hullMidBatch, hullCeramicBatch, hazardBatch,
    cargoBatch, pipeRingBatch,
    floodWarmBatch, floodCoolBatch,
    stanchionBatch, gratingBatch, windowBatch, dishBatch, goldCylBatch,
    tankWhiteBatch, tankGoldBatch,
  ];
  for (const b of batches) {
    const built = b.build();
    if (built) group.add(built);
  }

  // ── Build dynamic beacon meshes (animated in update(t)) ──
  function makeBeaconGroup(list, mat, baseColor) {
    const items = [];
    for (const entry of list) {
      const m = new THREE.Mesh(unitSphere, mat.clone());
      m.position.copy(entry.pos);
      m.scale.setScalar(entry.scale);
      m.userData.baseColor = baseColor;
      group.add(m);
      items.push({ mesh: m, mat: m.material, phase: entry.phase, scale: entry.scale });
    }
    return items;
  }

  const dynRed = makeBeaconGroup(redBeacons, mats.beaconRed, 0xff2b1e);
  const dynAmber = makeBeaconGroup(amberBeacons, mats.beaconAmber, 0xff9a1a);
  const dynCyan = makeBeaconGroup(cyanBeacons, mats.beaconCyan, 0x35c9ff);

  function update(t) {
    // Aviation red obstacle strobes: crisp slow double-pulse
    for (let i = 0; i < dynRed.length; i++) {
      const b = dynRed[i];
      const u = (t * 0.65 + b.phase) % 1;
      const pulse = Math.exp(-Math.pow((u - 0.12) / 0.045, 2)) + 0.75 * Math.exp(-Math.pow((u - 0.24) / 0.04, 2));
      b.mat.emissiveIntensity = 0.55 + pulse * 4.5;
    }
    // Amber caution beacons: gentle rotating sinusoid
    for (let i = 0; i < dynAmber.length; i++) {
      const b = dynAmber[i];
      const s = 0.5 + 0.5 * Math.sin(t * 2.8 + b.phase * Math.PI * 2);
      b.mat.emissiveIntensity = 0.7 + s * s * 3.4;
    }
    // Cyan bay markers
    for (let i = 0; i < dynCyan.length; i++) {
      const b = dynCyan[i];
      const s = 0.5 + 0.5 * Math.sin(t * 3.2 + b.phase * Math.PI * 2);
      b.mat.emissiveIntensity = 1.2 + s * 2.8;
    }
    // Bow departure runway chevron chase lights (+X wave accelerating gently during power-up/launch!)
    const launchBoost = clamp01((t - 23.0) / 8.0);
    const speed = 1.6 + launchBoost * 3.4;
    for (let i = 0; i < runwayChevrons.length; i++) {
      const c = runwayChevrons[i];
      const wave = (t * speed - c.index * 0.28) % 1;
      const norm = wave < 0 ? wave + 1 : wave;
      const pulse = Math.pow(Math.max(0, 1 - Math.abs(norm - 0.18) * 5.0), 1.8);
      c.mat.emissiveIntensity = (0.45 + launchBoost * 0.75) + pulse * (3.2 + launchBoost * 2.2);
    }
  }

  return { group, update };
}
