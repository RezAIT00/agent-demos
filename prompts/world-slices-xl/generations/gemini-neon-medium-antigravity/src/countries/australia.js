import * as THREE from 'three';
import {
  WEDGE_HALF_ANGLE,
  polarToLocal,
  registerCollider,
} from '../core/coords.js';
import { createPRNG } from '../core/prng.js';
import { getMaterialTextures } from '../core/textures.js';
import {
  evalCountryDetailAnalytical,
  getRenderedMeshHeight,
} from '../terrain/heightfield.js';
import {
  registerWaterBody,
  registerAquariumWall,
  registerWakeSource,
} from '../water/water.js';
import { registerLocalLight } from '../lighting/environment.js';
import { registerFlora, registerGrassZone } from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import { registerAnimal } from '../actors/animals.js';
import { registerVehicle, getActiveWakeSources } from '../actors/vehicles.js';
import {
  buildSydneyTower,
  buildWaterfrontCafe,
  buildWindmill,
  buildTermiteMound,
  buildCampfire,
  buildHarbourPier,
  buildTunnelPortal,
} from '../props/buildings.js';

const WEDGE_AUS = 6;

function pbrMat(name, rx = 1, ry = 1, extra = {}) {
  const tex = getMaterialTextures(name);
  let map = tex.map;
  let normalMap = tex.normalMap;
  let roughnessMap = tex.roughnessMap;
  if (rx !== 1 || ry !== 1) {
    map = map.clone();
    map.repeat.set(rx, ry);
    map.needsUpdate = true;
    normalMap = normalMap.clone();
    normalMap.repeat.set(rx, ry);
    normalMap.needsUpdate = true;
    roughnessMap = roughnessMap.clone();
    roughnessMap.repeat.set(rx, ry);
    roughnessMap.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap,
    roughness: 0.72,
    metalness: 0.06,
    ...extra,
  });
}

function buildOperaHouse(wedgeGroup) {
  // Bennelong Point (r = 1920, phi = -0.14), ground y ~ 6.5 m
  // Tallest shell reaches 67 m above podium!
  const pos = polarToLocal(1920, -0.14);
  const baseY = Math.max(4.0, getRenderedMeshHeight(WEDGE_AUS, pos.x, pos.z));

  const opera = new THREE.Group();
  opera.name = 'australia_sydney_opera_house';
  opera.position.set(pos.x, baseY, pos.z);
  // Point the main concert sails out toward the outer harbour (-Z / slightly CCW)
  opera.rotation.y = 0.22;

  const graniteMat = pbrMat('rock_granite', 5, 4, { roughness: 0.68 });
  const chevronMat = pbrMat('tile_chevron', 4, 4, {
    roughness: 0.28,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const glassMouthMat = new THREE.MeshStandardMaterial({
    color: 0x3b586e,
    emissive: 0xffd088,
    emissiveIntensity: 0.48,
    roughness: 0.14,
    metalness: 0.45,
    side: THREE.DoubleSide,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x262b32,
    roughness: 0.4,
    metalness: 0.7,
  });

  // Broad granite Bennelong Point podium & seawall extending below water
  const podium = new THREE.Mesh(new THREE.BoxGeometry(58, 16, 86), graniteMat);
  podium.position.set(0, -4.0, 0);
  podium.castShadow = true;
  podium.receiveShadow = true;
  opera.add(podium);

  // Monumental south forecourt granite steps (+Z side facing Circular Quay / CBD)
  const stepCount = 12;
  for (let s = 0; s < stepCount; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(48 - s * 0.4, 0.55, 1.45), graniteMat);
    step.position.set(0, -1.6 + s * 0.48, 49.0 - s * 1.15);
    step.receiveShadow = true;
    opera.add(step);
  }

  // Helper to build a paired spherical-section sail vault (Precast Chevron-Tiled Shells)
  const addSailShell = (sx, sy, sz, width, height, depth, dirZ = 1, yaw = 0) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = yaw;

    // Two opposing curved spherical lune ribs meeting along a sharp ridge
    const radius = Math.max(width, height) * 0.95;
    for (const side of [-1, 1]) {
      const lune = new THREE.SphereGeometry(
        radius,
        18,
        14,
        0,
        Math.PI * 0.44,
        0.12,
        Math.PI * 0.46
      );
      lune.scale(width / (radius * 1.55), height / (radius * 0.92), depth / (radius * 1.4));
      lune.rotateY(side > 0 ? Math.PI * 0.28 : Math.PI * 0.72);
      lune.rotateX(dirZ > 0 ? -0.32 : 0.32);
      const mesh = new THREE.Mesh(lune, chevronMat);
      mesh.position.set(side * width * 0.04, 0, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      sg.add(mesh);
    }

    // Fan-shaped glass curtain wall mouth on the open side of the shell
    const mouthW = width * 0.72;
    const mouthH = height * 0.62;
    const fan = new THREE.Mesh(
      new THREE.CircleGeometry(mouthW * 0.52, 14, 0, Math.PI),
      glassMouthMat
    );
    fan.scale.set(1.0, mouthH / (mouthW * 0.52), 1.0);
    fan.position.set(0, 0.5, dirZ * depth * 0.38);
    sg.add(fan);

    // Radiating bronze/steel mullions across the glass mouth
    for (let m = -3; m <= 3; m++) {
      const ang = (m / 3.5) * (Math.PI * 0.42);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, mouthH * 0.95, 0.22), ribMat);
      mullion.position.set(
        Math.sin(ang) * mouthW * 0.22,
        mouthH * 0.46,
        dirZ * (depth * 0.38 + 0.1)
      );
      mullion.rotation.z = -ang;
      sg.add(mullion);
    }

    opera.add(sg);
  };

  // Group 1: Concert Hall (tallest shell reaches 67 m above podium!)
  addSailShell(-11, 3.8, -14, 30, 67, 36, -1, 0.04);
  addSailShell(-11, 3.8, -2, 27, 52, 30, -1, 0.04);
  addSailShell(-11, 3.8, 10, 23, 38, 25, -1, 0.04);
  addSailShell(-11, 3.8, -24, 24, 42, 24, 1, 0.04);

  // Group 2: Joan Sutherland Theatre (slightly shorter parallel cluster)
  addSailShell(13, 3.8, -10, 26, 56, 32, -1, -0.05);
  addSailShell(13, 3.8, 3, 23, 44, 27, -1, -0.05);
  addSailShell(13, 3.8, 14, 20, 32, 22, -1, -0.05);
  addSailShell(13, 3.8, -21, 21, 36, 22, 1, -0.05);

  // Group 3: Forecourt Bennelong Restaurant shells
  addSailShell(0, 3.8, 28, 22, 27, 22, 1, 0.0);
  addSailShell(0, 3.8, 21, 18, 21, 18, 1, 0.0);

  // Crowds on Opera House granite steps & podium forecourt
  const rng = createPRNG(6011);
  for (let i = 0; i < 28; i++) {
    const stepIdx = (i % 10);
    const lx = ((rng() - 0.5) * 34);
    const ly = baseY + (-1.3 + stepIdx * 0.48);
    const lz = 48.8 - stepIdx * 1.15;
    const cosY = Math.cos(opera.rotation.y);
    const sinY = Math.sin(opera.rotation.y);
    const wx = pos.x + lx * cosY + lz * sinY;
    const wz = pos.z - lx * sinY + lz * cosY;
    registerHuman(WEDGE_AUS, {
      variant: i % 3 === 0 ? 'tourist' : 'default',
      activity: i % 4 === 0 ? 'walk' : 'stand_chat',
      x: wx,
      y: ly,
      z: wz,
      baseYaw: rng() * Math.PI * 2,
    });
  }

  // Warm golden foyer & shell uplights
  const foyerLight = new THREE.PointLight(0xffcf88, 22, 95, 1.4);
  foyerLight.position.set(0, 14, 34);
  opera.add(foyerLight);
  registerLocalLight(WEDGE_AUS, foyerLight, 500);

  registerCollider({
    wedgeIdx: WEDGE_AUS,
    type: 'box',
    min: { x: pos.x - 32, y: baseY - 6, z: pos.z - 44 },
    max: { x: pos.x + 32, y: baseY + 69, z: pos.z + 46 },
    tag: 'sydney_opera_house',
  });

  wedgeGroup.add(opera);
}

function buildHarbourBridgeAndTraffic(wedgeGroup) {
  // Straight steel through-arch spanning across Sydney Harbour:
  // West Pylon at (r = 1835, phi = -0.24), East Pylon at (r = 1910, phi = +0.24)
  // Approach viaducts continue smoothly to tunnel portals at (1755, -0.24) & (1775, +0.24).
  const pWestPortal = polarToLocal(1755, -0.24);
  const pWestPylon = polarToLocal(1835, -0.24);
  const pEastPylon = polarToLocal(1910, +0.24);
  const pEastPortal = polarToLocal(1775, +0.24);

  const deckY = 42.0; // 42 m clear above y = 0 harbour water!
  const portalY = 26.0;
  const archPeakY = 134.0; // Authentic 134 m steel arch apex!

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x4c545e,
    roughness: 0.46,
    metalness: 0.72,
  });
  const roadMat = pbrMat('concrete_road', 2, 16, { roughness: 0.85 });
  const graniteMat = pbrMat('rock_granite', 3, 6, { roughness: 0.78 });

  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'australia_sydney_harbour_bridge';

  // Span vector & frame between West & East granite pylons
  const ax = pWestPylon.x;
  const az = pWestPylon.z;
  const bx = pEastPylon.x;
  const bz = pEastPylon.z;
  const dx = bx - ax;
  const dz = bz - az;
  const spanLen = Math.hypot(dx, dz);
  const dirX = dx / spanLen;
  const dirZ = dz / spanLen;
  const perpX = -dirZ;
  const perpZ = dirX;
  const bridgeYaw = Math.atan2(dx, dz);

  // Main deck slab (40 m wide including road lanes + rail tracks)
  const deckW = 24.0;
  const midX = (ax + bx) * 0.5;
  const midZ = (az + bz) * 0.5;
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 2.2, spanLen), roadMat);
  mainDeck.position.set(midX, deckY - 1.1, midZ);
  mainDeck.rotation.y = bridgeYaw;
  mainDeck.castShadow = true;
  mainDeck.receiveShadow = true;
  bridgeGroup.add(mainDeck);

  // Side truss girders along deck edges
  for (const side of [-1, 1]) {
    const girder = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, spanLen), steelMat);
    girder.position.set(midX + perpX * side * (deckW * 0.5 + 0.5), deckY + 0.4, midZ + perpZ * side * (deckW * 0.5 + 0.5));
    girder.rotation.y = bridgeYaw;
    bridgeGroup.add(girder);
  }

  // Twin parabolic steel arch chords (lower & upper arch chords + cross bracing + vertical hangers!)
  const segs = 36;
  const archSpan = spanLen - 28;
  const archHalf = archSpan * 0.5;
  const archBaseY = 24.0;
  const lowerRise = archPeakY - 16.0 - archBaseY;
  const upperRise = archPeakY - archBaseY;

  const evalArchY = (uNorm, isUpper) => {
    // uNorm in [-1, 1]
    const shape = Math.max(0, 1 - uNorm * uNorm);
    return archBaseY + (isUpper ? upperRise : lowerRise) * shape + (isUpper ? 0 : 0);
  };

  for (const side of [-1, 1]) {
    const latOff = side * (deckW * 0.46);
    for (let i = 0; i < segs; i++) {
      const u0 = -1 + (2 * i) / segs;
      const u1 = -1 + (2 * (i + 1)) / segs;
      const s0 = u0 * archHalf;
      const s1 = u1 * archHalf;

      for (const isUpper of [false, true]) {
        const y0 = evalArchY(u0, isUpper);
        const y1 = evalArchY(u1, isUpper);
        const p0 = new THREE.Vector3(midX + dirX * s0 + perpX * latOff, y0, midZ + dirZ * s0 + perpZ * latOff);
        const p1 = new THREE.Vector3(midX + dirX * s1 + perpX * latOff, y1, midZ + dirZ * s1 + perpZ * latOff);
        const segLen = p0.distanceTo(p1);
        const chord = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.65, segLen + 0.4), steelMat);
        chord.position.copy(p0).add(p1).multiplyScalar(0.5);
        chord.lookAt(p1);
        chord.castShadow = true;
        bridgeGroup.add(chord);
      }

      // Vertical truss web connecting lower & upper arch chords
      const yLow = evalArchY(u0, false);
      const yUp = evalArchY(u0, true);
      const webH = Math.max(2.0, yUp - yLow);
      const web = new THREE.Mesh(new THREE.BoxGeometry(1.1, webH, 1.1), steelMat);
      web.position.set(midX + dirX * s0 + perpX * latOff, (yLow + yUp) * 0.5, midZ + dirZ * s0 + perpZ * latOff);
      bridgeGroup.add(web);

      // Vertical steel hangers down to bridge deck (where arch is above deck)
      if (yLow > deckY + 1.0) {
        const hLen = yLow - deckY;
        const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, hLen, 6), steelMat);
        hanger.position.set(midX + dirX * s0 + perpX * latOff, deckY + hLen * 0.5, midZ + dirZ * s0 + perpZ * latOff);
        hanger.castShadow = true;
        bridgeGroup.add(hanger);
      }
    }
  }

  // Lateral wind cross-braces connecting left & right upper arch chords
  for (let i = 3; i < segs - 2; i += 2) {
    const u = -1 + (2 * i) / segs;
    const s = u * archHalf;
    const yUp = evalArchY(u, true);
    if (yUp > deckY + 14) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(deckW * 0.94, 0.95, 1.1), steelMat);
      brace.position.set(midX + dirX * s, yUp - 0.5, midZ + dirZ * s);
      brace.rotation.y = bridgeYaw;
      bridgeGroup.add(brace);
    }
  }

  // Twin Granite Pylons at both bridge ends (phi = -0.24 and +0.24, reaching y = 89 m)
  const pylonCoords = [pWestPylon, pEastPylon];
  for (let p = 0; p < pylonCoords.length; p++) {
    const pp = pylonCoords[p];
    const pyg = new THREE.Group();
    pyg.position.set(pp.x, 0, pp.z);
    pyg.rotation.y = bridgeYaw;

    // Massive granite foundation pedestal extending down to y = -22 m
    const ped = new THREE.Mesh(new THREE.BoxGeometry(deckW + 10, 68, 22), graniteMat);
    ped.position.set(0, 12, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    pyg.add(ped);

    // Twin towering granite pylon piers rising to y = 89 m flanking the road deck
    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(6.8, 48, 16), graniteMat);
      tower.position.set(side * (deckW * 0.5 + 3.6), 65, 0);
      tower.castShadow = true;
      tower.receiveShadow = true;
      pyg.add(tower);
    }

    bridgeGroup.add(pyg);

    registerCollider({
      wedgeIdx: WEDGE_AUS,
      type: 'box',
      min: { x: pp.x - 18, y: -15, z: pp.z - 16 },
      max: { x: pp.x + 18, y: 92, z: pp.z + 16 },
      tag: `harbour_bridge_pylon_${p}`,
    });
  }

  // Approach Viaducts + Tunnel Portals at (1755, -0.24) and (1775, +0.24)
  const approaches = [
    { start: pWestPortal, end: pWestPylon, yaw: Math.atan2(pWestPylon.x - pWestPortal.x, pWestPylon.z - pWestPortal.z), buildMound: false },
    { start: pEastPortal, end: pEastPylon, yaw: Math.atan2(pEastPylon.x - pEastPortal.x, pEastPylon.z - pEastPortal.z), buildMound: true },
  ];
  for (let a = 0; a < approaches.length; a++) {
    const ap = approaches[a];
    const len = Math.hypot(ap.end.x - ap.start.x, ap.end.z - ap.start.z);
    const aMidX = (ap.start.x + ap.end.x) * 0.5;
    const aMidZ = (ap.start.z + ap.end.z) * 0.5;
    const slopeAng = Math.atan2(deckY - portalY, len);
    const rampLen = Math.hypot(len, deckY - portalY);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(deckW, 2.2, rampLen + 4), roadMat);
    ramp.position.set(aMidX, (portalY + deckY) * 0.5 - 1.1, aMidZ);
    ramp.rotation.order = 'YXZ';
    ramp.rotation.set(-slopeAng, ap.yaw, 0);
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    bridgeGroup.add(ramp);

    // Viaduct concrete support piers
    for (let k = 1; k <= 3; k++) {
      const f = k / 4;
      const px = ap.start.x + (ap.end.x - ap.start.x) * f;
      const pz = ap.start.z + (ap.end.z - ap.start.z) * f;
      const py = portalY + (deckY - portalY) * f;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(deckW * 0.72, py + 22, 4.2), graniteMat);
      pier.position.set(px, (py - 22) * 0.5, pz);
      pier.rotation.y = ap.yaw;
      bridgeGroup.add(pier);
    }

    // Tunnel Portal Bastion (solid stone block behind portal on east shoreline so train disappears cleanly)
    if (ap.buildMound) {
      const bastion = new THREE.Mesh(new THREE.BoxGeometry(26, 42, 34), graniteMat);
      bastion.position.set(
        ap.start.x - Math.sin(ap.yaw) * 18,
        15,
        ap.start.z - Math.cos(ap.yaw) * 18
      );
      bastion.rotation.y = ap.yaw;
      bridgeGroup.add(bastion);
    }

    buildTunnelPortal(WEDGE_AUS, {
      x: ap.start.x,
      y: portalY - 0.3,
      z: ap.start.z,
      yaw: ap.yaw,
      width: 19.0,
      height: 8.5,
      depth: 28,
    });
  }

  // Register collider along the bridge deck & arch span
  registerCollider({
    wedgeIdx: WEDGE_AUS,
    type: 'box',
    min: { x: Math.min(ax, bx) - 10, y: deckY - 3, z: Math.min(az, bz) - 20 },
    max: { x: Math.max(ax, bx) + 10, y: archPeakY + 4, z: Math.max(az, bz) + 20 },
    tag: 'sydney_harbour_bridge_span',
  });

  // Bridge route polyline helper (inside West Tunnel -> West Pylon -> Main Span -> East Pylon -> inside East Tunnel)
  const evalBridgeRoute = (u, latOffset = 0) => {
    // u in [0, 1]: 0..0.18 West Approach, 0.18..0.82 Main Span, 0.82..1.0 East Approach
    if (u < 0.18) {
      const f = u / 0.18;
      const wDirX = (pWestPylon.x - pWestPortal.x) / Math.hypot(pWestPylon.x - pWestPortal.x, pWestPylon.z - pWestPortal.z);
      const wDirZ = (pWestPylon.z - pWestPortal.z) / Math.hypot(pWestPylon.x - pWestPortal.x, pWestPylon.z - pWestPortal.z);
      const startX = pWestPortal.x - wDirX * 18;
      const startZ = pWestPortal.z - wDirZ * 18;
      const x = startX + (pWestPylon.x - startX) * f - wDirZ * latOffset;
      const z = startZ + (pWestPylon.z - startZ) * f + wDirX * latOffset;
      const y = (portalY - 0.5) + (deckY - (portalY - 0.5)) * Math.max(0, (f - 0.12) / 0.88);
      return { x, y, z, yaw: Math.atan2(wDirX, wDirZ), pitch: -0.1 };
    }
    if (u <= 0.82) {
      const f = (u - 0.18) / 0.64;
      const x = ax + dx * f + perpX * latOffset;
      const z = az + dz * f + perpZ * latOffset;
      return { x, y: deckY, z, yaw: bridgeYaw, pitch: 0 };
    }
    const f = (u - 0.82) / 0.18;
    const eDirX = (pEastPortal.x - pEastPylon.x) / Math.hypot(pEastPortal.x - pEastPylon.x, pEastPortal.z - pEastPylon.z);
    const eDirZ = (pEastPortal.z - pEastPylon.z) / Math.hypot(pEastPortal.x - pEastPylon.x, pEastPortal.z - pEastPortal.z);
    const endX = pEastPortal.x + eDirX * 18;
    const endZ = pEastPortal.z + eDirZ * 18;
    const x = pEastPylon.x + (endX - pEastPylon.x) * f - eDirZ * latOffset;
    const z = pEastPylon.z + (endZ - pEastPylon.z) * f + eDirX * latOffset;
    const y = deckY + ((portalY - 0.5) - deckY) * Math.min(1, f / 0.88);
    return { x, y, z, yaw: Math.atan2(eDirX, eDirZ), pitch: 0.1 };
  };

  // Commuter Train with headlights crossing Harbour Bridge (resets inside tunnel portals!)
  registerVehicle(WEDGE_AUS, {
    type: 'commuter_train',
    extra: { carLag: 0.36 },
    pathFn: (t) => {
      // One-way trip 0->1 every 42 s, with hidden dwell inside tunnels at both ends
      const period = 42.0;
      const cyc = ((t % period) + period) % period;
      const u = Math.min(1.0, Math.max(0.0, cyc / period));
      return evalBridgeRoute(u, -5.5);
    },
  });

  // Cars with headlights crossing both directions along Harbour Bridge lanes
  const carColors = [0x2a4f78, 0xc23828, 0xe8e4dc, 0x3b6e4a, 0x5c626a, 0xd49b28];
  for (let c = 0; c < 6; c++) {
    const dir = c % 2 === 0 ? 1 : -1;
    const lat = dir > 0 ? 3.5 : 7.5;
    const phase = (c / 6);
    registerVehicle(WEDGE_AUS, {
      type: 'car',
      color: carColors[c],
      pathFn: (t) => {
        const rawU = (phase + t * 0.028) % 1.0;
        const u = dir > 0 ? rawU : 1.0 - rawU;
        const pose = evalBridgeRoute(u, lat);
        return {
          ...pose,
          yaw: dir > 0 ? pose.yaw : pose.yaw + Math.PI,
          pitch: dir > 0 ? pose.pitch : -pose.pitch,
        };
      },
    });
  }

  // Line of Bridge Climbers ascending the upper southern arch chord!
  const climberLat = -deckW * 0.46;
  for (let i = 0; i < 12; i++) {
    const uOffset = i * 0.022;
    registerHuman(WEDGE_AUS, {
      variant: 'helmet',
      activity: 'climb_bridge',
      speed: 0.7,
      phase: i * 0.4,
      colorPrimary: 0x3a4856,
      pathFn: (t) => {
        const prog = ((t * 0.004) % 0.45);
        // Climbers ascend steadily along the upper arch toward the 134 m summit
        const uNorm = -0.68 + prog + uOffset;
        const s = uNorm * archHalf;
        const yUp = evalArchY(uNorm, true) + 0.85;
        return {
          x: midX + dirX * s + perpX * climberLat,
          y: yUp,
          z: midZ + dirZ * s + perpZ * climberLat,
          yaw: bridgeYaw,
        };
      },
    });
  }

  wedgeGroup.add(bridgeGroup);
}

export function buildAustralia(wedgeGroup, _csm) {
  const rng = createPRNG(60606);

  // 1. Sydney Harbour Water + Aquarium Cross-Sections (CCW & Outer Rim)
  registerWaterBody(WEDGE_AUS, {
    id: 'sydney_harbour',
    type: 'harbour',
    rMin: 1680,
    rMax: 2200,
    phiMin: -WEDGE_HALF_ANGLE,
    phiMax: WEDGE_HALF_ANGLE,
    yLevel: 0.0,
    colorShallow: 0x1ea89e,
    colorDeep: 0x093b54,
    turbidity: 0.14,
    waveAmp: 0.24,
  });

  // Cut Face & Outer Rim Harbour Aquarium Water Column (fish + pulsing jellyfish + kelp)
  registerAquariumWall(WEDGE_AUS, {
    face: 'ccw',
    rMin: 1790,
    rMax: 2200,
    waterY: 0.0,
    colorShallow: 0x26bfb2,
    colorDeep: 0x07344d,
    waveAmp: 0.24,
    hasFish: true,
    fishCount: 34,
    hasJellyfish: true,
    hasKelp: true,
  });
  registerAquariumWall(WEDGE_AUS, {
    face: 'outer',
    phiMin: -WEDGE_HALF_ANGLE,
    phiMax: 0.20,
    waterY: 0.0,
    colorShallow: 0x26bfb2,
    colorDeep: 0x07344d,
    waveAmp: 0.24,
    hasFish: true,
    fishCount: 38,
    hasJellyfish: true,
    hasKelp: true,
  });

  // 2. Sydney Opera House & Sydney Harbour Bridge
  buildOperaHouse(wedgeGroup);
  buildHarbourBridgeAndTraffic(wedgeGroup);

  // 3. Green-and-Gold Ferries + Sailboats + Wakes
  // Ferry #1 passes right under Harbour Bridge arch & past Opera House!
  const ferryRoutes = [
    { rC: 1960, phiC: -0.02, radR: 120, radPhi: 0.17, speed: 0.14 },
    { rC: 1980, phiC: 0.04, radR: 95, radPhi: 0.14, speed: -0.11 },
    { rC: 2050, phiC: -0.10, radR: 75, radPhi: 0.13, speed: 0.13 },
  ];
  for (let f = 0; f < ferryRoutes.length; f++) {
    const fr = ferryRoutes[f];
    registerVehicle(WEDGE_AUS, {
      type: 'ferry',
      phase: f * 2.1,
      pathFn: (t) => {
        const a = t * fr.speed + f * 2.1;
        const r = fr.rC + Math.sin(a) * fr.radR;
        const phi = fr.phiC + Math.cos(a) * fr.radPhi;
        return polarToLocal(r, phi);
      },
    });
  }

  // Sailboats tacking in outer harbour
  for (let s = 0; s < 7; s++) {
    const sr = 2000 + (s % 3) * 52;
    const sphi = -0.26 + s * 0.072;
    registerVehicle(WEDGE_AUS, {
      type: 'sailboat',
      phase: s * 0.9,
      pathFn: (t) => {
        const a = t * 0.12 + s * 0.9;
        const r = sr + Math.sin(a) * 26;
        const phi = sphi + Math.cos(a) * 0.028;
        return polarToLocal(r, phi);
      },
    });
  }

  registerWakeSource(WEDGE_AUS, (t) =>
    getActiveWakeSources(WEDGE_AUS, t).map((s) => ({
      x: s.x,
      z: s.z,
      vx: s.vx,
      vz: s.vz,
      radius: s.radius,
      intensity: s.strength ?? 0.9,
    }))
  );

  // 4. CBD Office Towers (lit floors & silhouettes behind glass), Circular Quay Cafés & Cockatoos
  const towerSpecs = [
    { r: 1515, phi: -0.26, h: 78, w: 20, d: 18 },
    { r: 1545, phi: -0.19, h: 92, w: 21, d: 19 },
    { r: 1525, phi: -0.11, h: 66, w: 18, d: 16 },
    { r: 1605, phi: -0.28, h: 62, w: 17, d: 16 },
    { r: 1625, phi: -0.21, h: 84, w: 19, d: 17 },
    { r: 1615, phi: -0.13, h: 74, w: 18, d: 17 },
    { r: 1640, phi: -0.06, h: 56, w: 17, d: 15 },
    { r: 1690, phi: -0.25, h: 54, w: 16, d: 15 },
    { r: 1695, phi: -0.16, h: 60, w: 17, d: 16 },
  ];
  for (let i = 0; i < towerSpecs.length; i++) {
    const ts = towerSpecs[i];
    const tp = polarToLocal(ts.r, ts.phi);
    buildSydneyTower(WEDGE_AUS, {
      x: tp.x,
      z: tp.z,
      width: ts.w,
      depth: ts.d,
      height: ts.h,
      yaw: -ts.phi,
    });
  }

  // Waterfront cafés & ferry quay pier at Circular Quay
  const quayPhis = [-0.195, -0.15, -0.105];
  for (let i = 0; i < quayPhis.length; i++) {
    const cp = polarToLocal(1760, quayPhis[i]);
    buildWaterfrontCafe(WEDGE_AUS, {
      x: cp.x,
      z: cp.z,
      yaw: -quayPhis[i] + Math.PI,
    });
    for (let p = 0; p < 4; p++) {
      registerHuman(WEDGE_AUS, {
        variant: p % 2 === 0 ? 'tourist' : 'default',
        activity: p === 0 ? 'walk' : 'stand_chat',
        x: cp.x + (p - 1.5) * 2.2,
        z: cp.z - 2.5,
        baseYaw: rng() * Math.PI * 2,
      });
    }
  }
  const pierPos = polarToLocal(1778, -0.17);
  buildHarbourPier(WEDGE_AUS, {
    x: pierPos.x,
    z: pierPos.z,
    y: 0.4,
    yaw: 0.18,
    width: 7.5,
    length: 26,
  });

  // CBD pedestrians & cars along waterfront avenue
  for (let i = 0; i < 20; i++) {
    const r = 1490 + (i % 4) * 65;
    const phi = -0.28 + (i % 5) * 0.052;
    registerHuman(WEDGE_AUS, {
      variant: i % 3 === 0 ? 'tourist' : 'default',
      activity: 'walk',
      speed: 1.0,
      phase: i * 0.6,
      pathFn: (t) => {
        const a = t * 0.25 + i * 0.7;
        const p = polarToLocal(r + Math.sin(a) * 14, phi + Math.cos(a) * 0.009);
        return p;
      },
    });
  }
  for (let c = 0; c < 4; c++) {
    registerVehicle(WEDGE_AUS, {
      type: c === 0 ? 'bus' : 'car',
      color: [0x26548a, 0xc83e28, 0xe8e4dc, 0x3b6e52][c],
      pathFn: (t) => {
        const a = t * (0.14 + c * 0.02) + c * 1.5;
        const r = 1570 + Math.cos(a) * 75;
        const phi = -0.17 + Math.sin(a) * 0.11;
        return polarToLocal(r, phi);
      },
    });
  }

  // Cockatoos perched & flying near CBD harbour park & quay
  for (let k = 0; k < 10; k++) {
    const kp = polarToLocal(1745 + (k % 3) * 18, -0.08 - (k % 4) * 0.035);
    registerAnimal(WEDGE_AUS, {
      species: 'cockatoo',
      speed: 1.0,
      phase: k * 0.7,
      scale: 1.35,
      pathFn: (t) => {
        const a = t * 0.45 + k * 0.8;
        const x = kp.x + Math.cos(a) * 8.5;
        const z = kp.z + Math.sin(a) * 8.5;
        const gy = getRenderedMeshHeight(WEDGE_AUS, x, z);
        return { x, z, y: gy + 5.5 + Math.sin(t * 1.6 + k) * 1.8 };
      },
    });
  }

  // 5. Outback & Uluru (r = 350..1350)
  // Register Uluru monolith collider + warm sunlit red-ochre base boulders
  const ulPos = polarToLocal(840, 0.06);
  registerCollider({
    wedgeIdx: WEDGE_AUS,
    type: 'cylinder',
    center: { x: ulPos.x, y: 24, z: ulPos.z },
    radius: 88,
    height: 105,
    tag: 'uluru_monolith',
  });

  // Cattle-station windmill, stock tank & campfire
  const wmPos = polarToLocal(1120, -0.16);
  buildWindmill(WEDGE_AUS, {
    x: wmPos.x,
    z: wmPos.z,
    yaw: 0.4,
  });
  const cfPos = polarToLocal(1105, -0.145);
  buildCampfire(WEDGE_AUS, {
    x: cfPos.x,
    z: cfPos.z,
    addLight: true,
  });
  registerHuman(WEDGE_AUS, {
    variant: 'tourist',
    activity: 'stand_chat',
    x: cfPos.x + 2.0,
    z: cfPos.z + 1.2,
    baseYaw: -1.1,
  });

  // Termite mounds scattered across red outback plains
  for (let i = 0; i < 14; i++) {
    const r = 460 + rng() * 780;
    const phi = -0.30 + rng() * 0.60;
    const mp = polarToLocal(r, phi);
    if (Math.hypot(mp.x - ulPos.x, mp.z - ulPos.z) < 125) continue;
    buildTermiteMound(WEDGE_AUS, {
      x: mp.x,
      z: mp.z,
      height: 2.6 + rng() * 1.8,
      yaw: rng() * Math.PI * 2,
    });
  }

  // Bounding kangaroos across red outback plains
  for (let k = 0; k < 16; k++) {
    const kr = 560 + (k % 5) * 135;
    const kphi = -0.24 + (Math.floor(k / 5) - 1) * 0.16 + ((k % 3) - 1) * 0.04;
    const base = polarToLocal(kr, kphi);
    if (Math.hypot(base.x - ulPos.x, base.z - ulPos.z) < 120) continue;
    registerAnimal(WEDGE_AUS, {
      species: 'kangaroo',
      speed: 1.05,
      phase: k * 0.85,
      scale: 1.1,
      pathFn: (t) => {
        const a = t * 0.24 + k * 0.9;
        const rx = base.x + Math.cos(a) * 28;
        const rz = base.z + Math.sin(a) * 22;
        return { x: rx, z: rz };
      },
    });
  }

  // Outback Road Train raising ochre dust along outback track (occluded behind sandstone ridge depots at phi=±0.33)
  const sandMat = pbrMat('rock_sandstone', 2, 2);
  const redRockMat = pbrMat('rock_red_canyon', 2, 2);
  const depotGroup = new THREE.Group();
  depotGroup.name = 'aus_outback_depots';
  for (const dPhi of [-0.33, 0.33]) {
    const dp = polarToLocal(1180, dPhi);
    const dy = getRenderedMeshHeight(WEDGE_AUS, dp.x, dp.z);
    const ridge = new THREE.Mesh(new THREE.DodecahedronGeometry(18, 1), redRockMat);
    ridge.scale.set(1.5, 0.78, 1.3);
    ridge.position.set(dp.x, dy + 3.0, dp.z);
    depotGroup.add(ridge);
    const shed = new THREE.Mesh(new THREE.BoxGeometry(16, 6.5, 22), sandMat);
    shed.position.set(dp.x + (dPhi < 0 ? -8 : 8), dy + 3.2, dp.z);
    shed.rotation.y = -dPhi;
    depotGroup.add(shed);
  }
  wedgeGroup.add(depotGroup);

  registerVehicle(WEDGE_AUS, {
    type: 'road_train',
    extra: { trailerLag: 0.58 },
    pathFn: (t) => {
      // Loops from phi = -0.32 to +0.32 behind outback depot/ridge
      const period = 36.0;
      const u = (((t % period) + period) % period) / period;
      const ping = u < 0.5 ? u * 2 : (1 - u) * 2;
      const phi = -0.32 + ping * 0.64;
      const r = 1180 + Math.sin(phi * 4.0) * 35;
      return polarToLocal(r, phi);
    },
  });

  // Outback spinifex & sparse shrubs + harbour park trees
  registerGrassZone(WEDGE_AUS, 'spinifex', 340, 1380, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE, 0.48);
  registerGrassZone(WEDGE_AUS, 'lush', 1420, 1780, -0.05, 0.16, 0.72);

  let floraCount = 0;
  let attempts = 0;
  while (floraCount < 900 && attempts < 3600) {
    attempts++;
    const r = 340 + rng() * 1440;
    const phi = (-WEDGE_HALF_ANGLE + 0.01) + rng() * (WEDGE_HALF_ANGLE * 2 - 0.02);
    const { waterY } = evalCountryDetailAnalytical(WEDGE_AUS, r, phi);
    if (waterY !== null) continue;
    const p = polarToLocal(r, phi);
    if (r < 1360) {
      if (Math.hypot(p.x - ulPos.x, p.z - ulPos.z) < 115) continue;
      registerFlora(WEDGE_AUS, rng() < 0.65 ? 'spinifex' : 'shrub', p.x, p.z, 0.8 + rng() * 0.7, rng() * Math.PI * 2);
      floraCount++;
    } else if (phi > -0.04) {
      // Royal Botanic Gardens / North Shore greenery
      registerFlora(WEDGE_AUS, rng() < 0.6 ? 'rainforest_broadleaf' : 'rainforest_palm', p.x, p.z, 0.75 + rng() * 0.45, rng() * Math.PI * 2);
      floraCount++;
    }
  }
}
