import * as THREE from 'three';
import {
  WEDGE_HALF_ANGLE,
  polarToLocal,
  registerCollider,
} from '../core/coords.js';
import { createPRNG } from '../core/prng.js';
import { getMaterialTextures } from '../core/textures.js';
import { getRenderedMeshHeight, getWaterLevel } from '../terrain/heightfield.js';
import {
  registerWaterBody,
  registerWaterfall,
  registerSteamPlume,
} from '../water/water.js';
import { registerLocalLight } from '../lighting/environment.js';
import {
  registerFlora,
  registerGrassZone,
  registerPetalStream,
} from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import { registerAnimal } from '../actors/animals.js';
import { registerVehicle } from '../actors/vehicles.js';
import {
  buildJapaneseTownHouse,
  buildConvenienceStore,
  buildVendingMachine,
  buildPaperLantern,
  buildStoneLantern,
  buildShrine,
  buildBicycleRow,
  buildUtilityPoleAndLines,
  buildTunnelPortal,
} from '../props/buildings.js';
import {
  setCountryWedgeGroup,
  placeGround,
  makeClosedLoopPath,
  scatterCrowd,
  scatterFloraBelt,
  registerLightsFromProps,
  createAlcoveRoom,
} from './countryHelpers.js';

const WEDGE_IDX = 0;

function _buildPagoda(wedgeGroup) {
  const r = 1430;
  const phi = -0.22;
  const { x, z } = polarToLocal(r, phi);
  const gy = getRenderedMeshHeight(WEDGE_IDX, x, z);

  const g = new THREE.Group();
  g.name = 'japan_5storey_pagoda';

  const vermilion = new THREE.MeshStandardMaterial({
    color: 0xc22b1e,
    roughness: 0.45,
    metalness: 0.08,
  });
  const plaster = new THREE.MeshStandardMaterial({
    color: 0xf0eadc,
    roughness: 0.8,
    metalness: 0.02,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd9a834,
    roughness: 0.25,
    metalness: 0.86,
  });
  const kawaraTex = getMaterialTextures('tile_kawara');
  const roofMat = new THREE.MeshStandardMaterial({
    map: kawaraTex.map,
    normalMap: kawaraTex.normalMap,
    roughnessMap: kawaraTex.roughnessMap,
    roughness: 0.55,
    metalness: 0.08,
  });
  const stoneTex = getMaterialTextures('rock_granite');
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.85,
  });
  const timberTex = getMaterialTextures('timber_dark');
  const timberMat = new THREE.MeshStandardMaterial({
    map: timberTex.map,
    normalMap: timberTex.normalMap,
    roughness: 0.78,
  });

  // Stone foundation skirt + raised 2-tier plinth + steps
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(15.0, 4.0, 15.0), stoneMat);
  skirt.position.set(0, -1.6, 0);
  skirt.receiveShadow = true;
  g.add(skirt);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(14.0, 2.0, 14.0), stoneMat);
  plinth.position.set(0, 1.0, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 0.55), stoneMat);
    step.position.set(0, 0.18 + s * 0.38, 7.6 - s * 0.42);
    g.add(step);
  }

  // 5 Storeys with bracketed upturned eaves (total height ~32 m)
  let curY = 2.0;
  for (let tier = 0; tier < 5; tier++) {
    const w = 9.2 - tier * 1.05;
    const h = 3.85 - tier * 0.22;
    const eaveW = w + 3.6 - tier * 0.32;

    // White plaster core + vermilion corner pillars & horizontal beams
    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, h, w - 0.5), plaster);
    core.position.set(0, curY + h * 0.5, 0);
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, h, 8), vermilion);
        col.position.set(sx * (w * 0.46), curY + h * 0.5, sz * (w * 0.46));
        col.castShadow = true;
        g.add(col);
      }
    }

    // Balcony railing on tiers 1..4
    if (tier > 0) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.45, w + 0.7), vermilion);
      rail.position.set(0, curY + 0.25, 0);
      g.add(rail);
    }

    // Bracket complexes (tokyō) beneath eaves
    for (let side = 0; side < 4; side++) {
      const rotY = (side * Math.PI) / 2;
      for (let b = -1; b <= 1; b++) {
        const brk = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 0.9), vermilion);
        const bx = Math.sin(rotY) * (w * 0.52) + Math.cos(rotY) * (b * w * 0.28);
        const bz = Math.cos(rotY) * (w * 0.52) - Math.sin(rotY) * (b * w * 0.28);
        brk.position.set(bx, curY + h - 0.15, bz);
        brk.rotation.y = rotY;
        g.add(brk);
      }
    }

    // Dark timber rafters + sweeping upturned Kawara roof
    const roofBase = new THREE.Mesh(new THREE.ConeGeometry(eaveW * 0.76, 1.45, 4), roofMat);
    roofBase.rotation.y = Math.PI / 4;
    roofBase.position.set(0, curY + h + 0.65, 0);
    roofBase.castShadow = true;
    roofBase.receiveShadow = true;
    g.add(roofBase);

    // Upturned corner eave tips
    for (let c = 0; c < 4; c++) {
      const ang = (c * Math.PI) / 2 + Math.PI / 4;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.8), roofMat);
      tip.position.set(Math.cos(ang) * (eaveW * 0.66), curY + h + 0.12, Math.sin(ang) * (eaveW * 0.66));
      tip.rotation.y = -ang + Math.PI / 2;
      tip.rotation.x = -0.32;
      g.add(tip);
    }

    // Warm paper lantern glow inside ground storey
    if (tier === 0) {
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 2.5, 0.2),
        new THREE.MeshStandardMaterial({ color: 0xf7ebd2, emissive: 0xffc66e, emissiveIntensity: 0.7 })
      );
      door.position.set(0, curY + 1.25, w * 0.46);
      g.add(door);
    }

    curY += h + 0.55;
  }

  // Tall bronze Sōrin spire (reaching ~32 m total)
  const spireBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.4), timberMat);
  spireBase.position.set(0, curY + 0.8, 0);
  g.add(spireBase);

  const spireH = 9.2;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, spireH, 8), gold);
  mast.position.set(0, curY + 1.0 + spireH * 0.5, 0);
  mast.castShadow = true;
  g.add(mast);

  for (let rIdx = 0; rIdx < 9; rIdx++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46 - rIdx * 0.02, 0.05, 5, 12), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, curY + 2.4 + rIdx * 0.62, 0);
    g.add(ring);
  }

  const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), gold);
  jewel.position.set(0, curY + 1.0 + spireH + 0.2, 0);
  g.add(jewel);

  g.position.set(x, gy, z);
  g.rotation.y = 0.22;
  wedgeGroup.add(g);

  registerCollider({
    wedgeIdx: WEDGE_IDX,
    type: 'box',
    min: { x: x - 7.5, y: gy - 1, z: z - 7.5 },
    max: { x: x + 7.5, y: gy + 33, z: z + 7.5 },
    tag: 'japan_pagoda',
  });
}

function _buildToriiGate(wedgeGroup) {
  const r = 1605;
  const phi = 0.195;
  const { x, z } = polarToLocal(r, phi);
  const g = new THREE.Group();
  g.name = 'japan_lake_torii';

  const vermilion = new THREE.MeshStandardMaterial({
    color: 0xcc281a,
    roughness: 0.42,
    metalness: 0.08,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.5, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd8a832, roughness: 0.25, metalness: 0.85 });

  // Submerged pillar bases down to lake bed (-9.5 m)
  const colSpacing = 5.4;
  for (const sx of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 10.5, 10), blackMat);
    base.position.set(sx * colSpacing, -3.5, 0);
    g.add(base);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.58, 12.2, 12), vermilion);
    pillar.position.set(sx * colSpacing, 6.2, 0);
    pillar.rotation.z = sx * 0.035;
    pillar.castShadow = true;
    g.add(pillar);

    // Side prop legs (ryōbu-torii style in water)
    for (const sz of [-1.8, 1.8]) {
      const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 8.5, 8), vermilion);
      prop.position.set(sx * colSpacing, 2.0, sz);
      g.add(prop);
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 4.0), vermilion);
      tie.position.set(sx * colSpacing, 5.2, 0);
      g.add(tie);
    }
  }

  // Nuki lower tie beam
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.68, 0.55), vermilion);
  nuki.position.set(0, 9.6, 0);
  nuki.castShadow = true;
  g.add(nuki);

  // Curved upper kasagi lintel + dark cap
  const lintelSegs = 9;
  for (let i = 0; i < lintelSegs; i++) {
    const u = (i / (lintelSegs - 1)) * 2 - 1;
    const lx = u * 8.6;
    const ly = 12.4 + u * u * 0.95;
    const tilt = Math.atan2(2 * u * 0.95, 8.6);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.88, 1.15), vermilion);
    seg.position.set(lx, ly, 0);
    seg.rotation.z = tilt;
    seg.castShadow = true;
    g.add(seg);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.26, 1.25), blackMat);
    cap.position.set(lx, ly + 0.52, 0);
    cap.rotation.z = tilt;
    g.add(cap);
  }

  // Central tablet (gakuzuka)
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.65, 0.25), blackMat);
  plaque.position.set(0, 11.0, 0);
  g.add(plaque);
  const plaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.78, 0.18), goldMat);
  plaqueTrim.position.set(0, 11.0, -0.02);
  g.add(plaqueTrim);

  g.position.set(x, 0, z);
  g.rotation.y = -0.35;
  wedgeGroup.add(g);

  registerCollider({
    wedgeIdx: WEDGE_IDX,
    type: 'box',
    min: { x: x - 6.5, y: -2, z: z - 6.5 },
    max: { x: x + 6.5, y: 14, z: z + 6.5 },
    tag: 'japan_torii',
  });
}

function _buildShinkansenViaductAndTrain(wedgeGroup) {
  const rTrack = 1235;
  const phiMin = -0.345;
  const phiMax = 0.345;

  // Determine safe elevated deck Y clearing all inner hills between phi=-0.30..+0.30
  let maxInnerTerrain = 18;
  for (let k = 0; k <= 24; k++) {
    const phi = -0.30 + (k / 24) * 0.60;
    const p = polarToLocal(rTrack, phi);
    const h = getRenderedMeshHeight(WEDGE_IDX, p.x, p.z);
    if (h > maxInnerTerrain) maxInnerTerrain = h;
  }
  const deckY = Math.max(32.5, maxInnerTerrain + 4.5);

  const concTex = getMaterialTextures('concrete_road');
  const deckMat = new THREE.MeshStandardMaterial({
    map: concTex.map,
    normalMap: concTex.normalMap,
    roughness: 0.78,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb8bcb8, roughness: 0.82 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x484e54, roughness: 0.35, metalness: 0.82 });
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x606870, roughness: 0.45, metalness: 0.7 });

  const viaductGroup = new THREE.Group();
  viaductGroup.name = 'japan_shinkansen_viaduct';

  const segs = 44;
  const arcTotal = rTrack * (phiMax - phiMin);
  const segLen = arcTotal / segs + 0.5;

  for (let i = 0; i < segs; i++) {
    const phi = phiMin + ((i + 0.5) / segs) * (phiMax - phiMin);
    const { x, z } = polarToLocal(rTrack, phi);
    const yaw = Math.atan2(Math.cos(phi), Math.sin(phi));

    // Concrete deck slab + twin acoustic parapets
    const slab = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.35, segLen), deckMat);
    slab.position.set(x, deckY - 0.68, z);
    slab.rotation.y = yaw;
    slab.castShadow = true;
    slab.receiveShadow = true;
    viaductGroup.add(slab);

    for (const side of [-3.85, 3.85]) {
      const ox = side * Math.cos(yaw);
      const oz = -side * Math.sin(yaw);
      const para = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, segLen), wallMat);
      para.position.set(x + ox, deckY + 0.45, z + oz);
      para.rotation.y = yaw;
      viaductGroup.add(para);
    }

    // Twin steel tracks
    for (const rOff of [-1.4, 1.4]) {
      for (const railSide of [-0.72, 0.72]) {
        const off = rOff + railSide;
        const rx = x + off * Math.cos(yaw);
        const rz = z - off * Math.sin(yaw);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, segLen), railMat);
        rail.position.set(rx, deckY + 0.09, rz);
        rail.rotation.y = yaw;
        viaductGroup.add(rail);
      }
    }

    // Grounded concrete viaduct piers every 2 segments (skip inside abutment hills)
    if (i % 2 === 0 && Math.abs(phi) < 0.315) {
      const gy = getRenderedMeshHeight(WEDGE_IDX, x, z);
      const pierH = Math.max(4, deckY - 1.2 - (gy - 3.5));
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, pierH, 2.2), wallMat);
      pier.position.set(x, gy - 3.5 + pierH * 0.5, z);
      pier.rotation.y = yaw;
      pier.castShadow = true;
      pier.receiveShadow = true;
      viaductGroup.add(pier);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 2.6), wallMat);
      cap.position.set(x, deckY - 1.5, z);
      cap.rotation.y = yaw;
      viaductGroup.add(cap);
    }

    // Overhead catenary gantries every 4 segments
    if (i % 4 === 2 && Math.abs(phi) < 0.32) {
      const gGrp = new THREE.Group();
      gGrp.position.set(x, deckY, z);
      gGrp.rotation.y = yaw;
      for (const px of [-3.6, 3.6]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6.2, 6), gantryMat);
        post.position.set(px, 3.1, 0);
        gGrp.add(post);
      }
      const cross = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.16, 0.18), gantryMat);
      cross.position.set(0, 5.9, 0);
      gGrp.add(cross);
      viaductGroup.add(gGrp);
    }
  }
  wedgeGroup.add(viaductGroup);

  // Tunnel Portals embedded into phi = +-0.34 abutment hills
  const pCCW = polarToLocal(rTrack, phiMin + 0.008);
  buildTunnelPortal(WEDGE_IDX, {
    x: pCCW.x,
    z: pCCW.z,
    y: deckY,
    yaw: Math.atan2(Math.cos(phiMin + 0.008), Math.sin(phiMin + 0.008)),
    width: 9.6,
    height: 6.4,
    depth: 26,
    parent: wedgeGroup,
  });

  const pCW = polarToLocal(rTrack, phiMax - 0.008);
  buildTunnelPortal(WEDGE_IDX, {
    x: pCW.x,
    z: pCW.z,
    y: deckY,
    yaw: Math.atan2(-Math.cos(phiMax - 0.008), -Math.sin(phiMax - 0.008)),
    width: 9.6,
    height: 6.4,
    depth: 26,
    parent: wedgeGroup,
  });

  // Commuter Station Platform beside viaduct at (r=1208, phi=+0.12)
  const stPhi = 0.12;
  const stR = 1208;
  const stYaw = Math.atan2(Math.cos(stPhi), Math.sin(stPhi));
  const stCenter = polarToLocal(stR, stPhi);
  const stGroundY = getRenderedMeshHeight(WEDGE_IDX, stCenter.x, stCenter.z);

  const station = new THREE.Group();
  station.name = 'japan_shinkansen_station';
  station.position.set(stCenter.x, 0, stCenter.z);
  station.rotation.y = stYaw;

  const platH = Math.max(4, deckY + 0.6 - (stGroundY - 2));
  const platBase = new THREE.Mesh(new THREE.BoxGeometry(8.5, platH, 52), wallMat);
  platBase.position.set(-14.5, stGroundY - 2 + platH * 0.5, 0);
  platBase.castShadow = true;
  platBase.receiveShadow = true;
  station.add(platBase);

  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.25, 42),
    new THREE.MeshStandardMaterial({ color: 0xe6e8ea, roughness: 0.45, metalness: 0.25 })
  );
  canopy.position.set(-14.5, deckY + 4.4, 0);
  canopy.castShadow = true;
  station.add(canopy);

  for (let pz = -16; pz <= 16; pz += 8) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 6), gantryMat);
    col.position.set(-14.5, deckY + 2.5, pz);
    station.add(col);
  }
  // Yellow safety line & timetable sign
  const yellowLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.04, 50),
    new THREE.MeshStandardMaterial({ color: 0xf2c218, roughness: 0.6 })
  );
  yellowLine.position.set(-10.8, deckY + 0.65, 0);
  station.add(yellowLine);

  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 1.1, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xf6f8fa, emissive: 0xdff2ff, emissiveIntensity: 0.75 })
  );
  signBoard.position.set(-14.5, deckY + 3.2, 0);
  station.add(signBoard);
  wedgeGroup.add(station);

  // Commuters waiting on station platform watching Shinkansen pass
  for (let c = 0; c < 14; c++) {
    const localZ = -19 + c * 2.9;
    const localX = -13.2 + (c % 3) * 1.1;
    const wx = stCenter.x + localX * Math.cos(stYaw) + localZ * Math.sin(stYaw);
    const wz = stCenter.z - localX * Math.sin(stYaw) + localZ * Math.cos(stYaw);
    registerHuman(WEDGE_IDX, {
      variant: c % 4 === 0 ? 'backpack' : 'default',
      activity: 'stand_chat',
      x: wx,
      z: wz,
      y: deckY + 0.65,
      baseYaw: stYaw + Math.PI * 0.5 + ((c % 3) - 1) * 0.18,
      speed: 0.35 + (c % 4) * 0.1,
    });
  }

  // 6-car Shinkansen on smooth closed underground-return loop!
  // Visible pass: phi = -0.345 -> +0.345 at r = rTrack, y = deckY + 0.12
  // Hidden return: curves inside abutment hill down to y = -12m along r = 1140 back to phi = -0.345
  const loopWaypoints = [
    { r: rTrack, phi: -0.34, y: deckY + 0.12 },
    { r: rTrack, phi: -0.17, y: deckY + 0.12 },
    { r: rTrack, phi: 0.0, y: deckY + 0.12 },
    { r: rTrack, phi: 0.17, y: deckY + 0.12 },
    { r: rTrack, phi: 0.34, y: deckY + 0.12 },
    // Hidden inside CW abutment hill
    { r: rTrack - 18, phi: 0.372, y: 14.0 },
    { r: 1150, phi: 0.34, y: -14.0 },
    { r: 1150, phi: 0.0, y: -14.0 },
    { r: 1150, phi: -0.34, y: -14.0 },
    // Hidden inside CCW abutment hill
    { r: rTrack - 18, phi: -0.372, y: 14.0 },
  ];

  // Timed so at t ~ 8.5s the lead car is crossing phi ~ +0.04 in front of paddies/station!
  const shinkansenPath = makeClosedLoopPath(WEDGE_IDX, loopWaypoints, 36.0, {
    preserveWaypointY: true,
    snapToGround: false,
    phase: 1.8,
  });

  registerVehicle(WEDGE_IDX, {
    type: 'shinkansen',
    pathFn: shinkansenPath,
    extra: { carLag: 0.52 },
  });
}

function _buildOnsenAndKoiPond(wedgeGroup) {
  // 1. Steaming outdoor Onsen at (r=1520, phi=-0.28)
  const rO = 1520;
  const phiO = -0.28;
  const { x: ox, z: oz } = polarToLocal(rO, phiO);
  const rockTex = getMaterialTextures('rock_volcanic');
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex.map,
    normalMap: rockTex.normalMap,
    roughness: 0.88,
  });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x7c8a52, roughness: 0.72 });

  const onsenGroup = new THREE.Group();
  onsenGroup.name = 'japan_onsen_props';
  const rng = createPRNG(9102);

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rad = 14.5 + rng() * 2.5;
    const rx = ox + Math.cos(a) * rad;
    const rz = oz + Math.sin(a) * rad;
    const ry = getRenderedMeshHeight(WEDGE_IDX, rx, rz);
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + rng() * 1.3, 1), rockMat);
    boulder.scale.set(1.2, 0.65 + rng() * 0.4, 1.1);
    boulder.position.set(rx, ry + 0.25, rz);
    boulder.rotation.y = rng() * Math.PI * 2;
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    onsenGroup.add(boulder);
  }

  // Bamboo privacy fence & wooden bath deck on inner edge
  for (let i = -3; i <= 3; i++) {
    const a = -0.6 + i * 0.22;
    const fx = ox + Math.cos(a) * 16.5;
    const fz = oz + Math.sin(a) * 16.5;
    const fy = getRenderedMeshHeight(WEDGE_IDX, fx, fz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 6), bambooMat);
    post.position.set(fx, fy + 1.0, fz);
    onsenGroup.add(post);
  }
  wedgeGroup.add(onsenGroup);

  registerWaterBody(WEDGE_IDX, {
    id: 'onsen_pool',
    type: 'pool',
    rMin: 1502,
    rMax: 1538,
    phiMin: -0.295,
    phiMax: -0.265,
    yLevel: 47.2,
    waveAmp: 0.015,
    colorShallow: 0x6cd4c8,
    colorDeep: 0x26747a,
    turbidity: 0.28,
  });

  registerSteamPlume(WEDGE_IDX, {
    r: rO,
    phi: phiO,
    y: 47.5,
    radius: 8.5,
    height: 16,
    density: 1.3,
  });

  buildPaperLantern(WEDGE_IDX, {
    x: ox - 13,
    z: oz + 6,
    addLight: true,
    poleHeight: 2.6,
  });

  // 2. Shrine Garden Koi Pond near (r=1395, phi=+0.135)
  const kPos = polarToLocal(1395, 0.135);
  const ky = getRenderedMeshHeight(WEDGE_IDX, kPos.x, kPos.z);
  const pondGroup = new THREE.Group();
  pondGroup.name = 'japan_shrine_koi_pond';
  pondGroup.position.set(kPos.x, ky + 0.18, kPos.z);

  const basinRim = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.55, 7, 22), rockMat);
  basinRim.rotation.x = Math.PI / 2;
  basinRim.scale.set(1.25, 0.85, 1.0);
  pondGroup.add(basinRim);

  const pondBed = new THREE.Mesh(
    new THREE.CircleGeometry(6.0, 22),
    new THREE.MeshStandardMaterial({ color: 0x1e2c26, roughness: 0.9 })
  );
  pondBed.rotation.x = -Math.PI / 2;
  pondBed.scale.set(1.25, 0.85, 1);
  pondBed.position.y = -0.1;
  pondGroup.add(pondBed);

  const pondWater = new THREE.Mesh(
    new THREE.CircleGeometry(6.0, 22),
    new THREE.MeshStandardMaterial({
      color: 0x246b68,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.72,
    })
  );
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.scale.set(1.25, 0.85, 1);
  pondWater.position.y = 0.22;
  pondGroup.add(pondWater);
  wedgeGroup.add(pondGroup);

  // Swimming Koi inside the garden pond!
  for (let k = 0; k < 10; k++) {
    const dir = k % 2 === 0 ? 1 : -1;
    const radX = 2.0 + (k % 4) * 0.85;
    const radZ = 1.4 + (k % 3) * 0.75;
    const spd = 0.35 + (k % 3) * 0.12;
    const phase = k * 0.65;
    registerAnimal(WEDGE_IDX, {
      species: 'koi',
      scale: 1.35,
      speed: 1.0,
      phase,
      pathFn: (t) => {
        const a = dir * t * spd + phase;
        const dx = -dir * radX * Math.sin(a);
        const dz = dir * radZ * Math.cos(a);
        return {
          x: kPos.x + Math.cos(a) * radX,
          z: kPos.z + Math.sin(a) * radZ,
          y: ky + 0.28,
          yaw: Math.atan2(dx, dz),
        };
      },
    });
  }
}

function _buildFujiAndRimStream(wedgeGroup) {
  // Subtle stone summit shrine marker on Mt. Fuji crater rim (r=1810, phi=-0.02)
  const sPos = polarToLocal(1810, -0.02);
  const sy = getRenderedMeshHeight(WEDGE_IDX, sPos.x, sPos.z);
  const rockTex = getMaterialTextures('rock_volcanic');
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex.map,
    normalMap: rockTex.normalMap,
    roughness: 0.9,
  });
  const summitGroup = new THREE.Group();
  summitGroup.name = 'fuji_summit_shrine';
  summitGroup.position.set(sPos.x, sy, sPos.z);
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 3.2), rockMat);
  base.position.y = 0.4;
  summitGroup.add(base);
  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.2, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xb83024, roughness: 0.55 })
  );
  marker.position.y = 2.0;
  summitGroup.add(marker);
  wedgeGroup.add(summitGroup);

  // Rocky stream bed feeding outer rim waterfall at (r=2200, phi=+0.22)
  const wfPhi = 0.22;
  const wfPos = polarToLocal(2200, wfPhi);
  const wfTopY = getRenderedMeshHeight(WEDGE_IDX, wfPos.x, wfPos.z) + 0.3;

  const streamPts = [];
  for (let i = 0; i <= 8; i++) {
    const r = 2040 + (i / 8) * 160;
    const p = polarToLocal(r, wfPhi + Math.sin(i * 0.7) * 0.004);
    const y = i === 8 ? wfTopY : getRenderedMeshHeight(WEDGE_IDX, p.x, p.z) + 0.2;
    streamPts.push(new THREE.Vector3(p.x, y, p.z));
  }
  const streamCurve = new THREE.CatmullRomCurve3(streamPts);
  const streamMat = new THREE.MeshStandardMaterial({
    color: 0x459ab0,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.82,
  });
  const streamTube = new THREE.TubeGeometry(streamCurve, 24, 5.2, 6, false);
  streamTube.scale(1, 0.22, 1);
  // Build ribbon mesh instead so y stays exact
  streamTube.dispose();

  const ribPos = [];
  const ribIdx = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const pt = streamCurve.getPointAt(u);
    const tan = streamCurve.getTangentAt(u);
    const sideX = -tan.z;
    const sideZ = tan.x;
    const len = Math.hypot(sideX, sideZ) || 1;
    const nx = (sideX / len) * 6.5;
    const nz = (sideZ / len) * 6.5;
    ribPos.push(pt.x - nx, pt.y + 0.15, pt.z - nz);
    ribPos.push(pt.x + nx, pt.y + 0.15, pt.z + nz);
    if (i < 20) {
      const a = i * 2;
      ribIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribPos, 3));
  ribGeo.setIndex(ribIdx);
  ribGeo.computeVertexNormals();
  const ribMesh = new THREE.Mesh(ribGeo, streamMat);
  ribMesh.name = 'japan_rim_stream';
  wedgeGroup.add(ribMesh);

  registerWaterfall(WEDGE_IDX, {
    r: 2200,
    phi: wfPhi,
    topY: wfTopY + 0.15,
    bottomY: -360,
    width: 16,
    directionPhi: wfPhi,
    arcOut: 20,
    mistDensity: 1.15,
  });
}

function _buildTownAndPaddies(wedgeGroup) {
  const rng = createPRNG(1042);

  // 1. Town lanes & buildings (r=955..1185 and r=1270..1315, phi=+0.02..+0.25)
  const lanePhis = [0.055, 0.115, 0.175, 0.23];
  const houseRowsR = [975, 1020, 1068, 1118, 1165, 1285];

  for (let ri = 0; ri < houseRowsR.length; ri++) {
    const r = houseRowsR[ri];
    for (let pi = 0; pi < lanePhis.length; pi++) {
      const phi = lanePhis[pi] + (rng() - 0.5) * 0.012;
      const { x, z } = polarToLocal(r, phi);
      const yaw = phi + (pi % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

      if (ri === 2 && pi === 1) {
        buildConvenienceStore(WEDGE_IDX, { x, z, yaw });
      } else {
        buildJapaneseTownHouse(WEDGE_IDX, {
          x,
          z,
          yaw,
          width: 5.8 + rng() * 1.4,
          depth: 7.0 + rng() * 1.4,
        });
      }

      // Vending machines, parked bicycles & paper lanterns along lane edges
      if ((ri + pi) % 2 === 0) {
        const vmPos = polarToLocal(r + 6.5, phi + 0.008);
        buildVendingMachine(WEDGE_IDX, {
          x: vmPos.x,
          z: vmPos.z,
          yaw: yaw + 0.1,
          color: (ri + pi) % 4 === 0 ? 0xd83228 : 0x1b62b8,
          addLight: (ri + pi) % 4 === 0,
        });
      }
      if ((ri + pi) % 3 === 1) {
        const bkPos = polarToLocal(r - 6.5, phi + 0.006);
        buildBicycleRow(WEDGE_IDX, { x: bkPos.x, z: bkPos.z, yaw, count: 4 + (ri % 3) });
      }
      if (ri % 2 === 1) {
        const lnPos = polarToLocal(r + 4.5, phi - 0.007);
        buildPaperLantern(WEDGE_IDX, {
          x: lnPos.x,
          z: lnPos.z,
          addLight: pi === 1 && ri === 3,
          color: pi % 2 === 0 ? 0xe83b28 : 0xf4a832,
        });
      }
    }
  }

  // Overhead utility poles + sagging catenary power lines along 2 town streets
  for (const lanePhi of [0.085, 0.155]) {
    const poles = [];
    for (let r = 965; r <= 1175; r += 35) {
      poles.push(polarToLocal(r, lanePhi));
    }
    buildUtilityPoleAndLines(WEDGE_IDX, { poles, poleHeight: 8.4 });
  }

  // Town pedestrians walking & chatting
  scatterCrowd(WEDGE_IDX, 1075, 0.135, 95, 65, {
    activity: 'mixed',
    variants: ['default', 'default', 'backpack', 'tourist'],
    walkRadius: 9,
  }, 1109);

  // 2. Terraced flooded rice paddies (r=820..1130, phi=-0.20..+0.02 -> 4 tiers)
  for (let tier = 0; tier < 4; tier++) {
    const rMin = 820 + tier * 77.5 + 7;
    const rMax = 820 + (tier + 1) * 77.5 - 7;
    const tierY = 14 + tier * 3.5 + 0.12;
    registerWaterBody(WEDGE_IDX, {
      id: `rice_paddy_t${tier}`,
      type: 'paddy',
      rMin,
      rMax,
      phiMin: -0.195,
      phiMax: 0.015,
      yLevel: tierY,
      waveAmp: 0.0,
      colorShallow: 0x52766e,
      colorDeep: 0x264446,
      turbidity: 0.35,
    });
  }

  registerGrassZone(WEDGE_IDX, 'rice', 820, 1130, -0.20, 0.02, 0.92);

  // Explicit rice shoot clumps in regular paddy grid rows
  for (let tier = 0; tier < 4; tier++) {
    const rBase = 820 + tier * 77.5 + 10;
    const rEnd = 820 + (tier + 1) * 77.5 - 10;
    for (let r = rBase; r <= rEnd; r += 9.5) {
      for (let phi = -0.185; phi <= 0.008; phi += 0.011) {
        const p = polarToLocal(r + (rng() - 0.5) * 1.2, phi + (rng() - 0.5) * 0.002);
        registerFlora(WEDGE_IDX, 'rice_shoot', p.x, p.z, 0.9 + rng() * 0.35, rng() * Math.PI * 2);
      }
    }
  }

  // Farmers in conical sugegasa hats bending in the flooded paddies!
  for (let f = 0; f < 16; f++) {
    const tier = f % 4;
    const r = 838 + tier * 77.5 + (f * 13 % 36);
    const phi = -0.175 + ((f * 0.027) % 0.165);
    const p = polarToLocal(r, phi);
    const tierY = 14 + tier * 3.5 - 0.15;
    registerHuman(WEDGE_IDX, {
      variant: 'sugegasa',
      activity: 'farm_bend',
      x: p.x,
      z: p.z,
      y: tierY,
      baseYaw: (f * 1.1) % (Math.PI * 2),
      speed: 0.65 + (f % 3) * 0.15,
      phase: f * 0.7,
    });
  }
}

function _buildCutFaceHotSpringAlcove(wedgeGroup) {
  const volTex = getMaterialTextures('rock_volcanic');
  const wallMat = new THREE.MeshStandardMaterial({
    map: volTex.map,
    normalMap: volTex.normalMap,
    roughnessMap: volTex.roughnessMap,
    color: 0x3b3336,
    roughness: 0.9,
  });

  const room = createAlcoveRoom(WEDGE_IDX, 'cw', 1520, -75, 22, 16, 16, wallMat, {
    lightColor: 0x56f0dc,
    lightIntensity: 28,
    lightDistance: 60,
    wedgeGroup,
  });

  // Glowing turquoise thermal pool on cavern floor
  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x2ec8be,
    emissive: 0x168a86,
    emissiveIntensity: 1.25,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  });
  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.6, 0.7, 20),
    poolMat
  );
  pool.scale.set(1.2, 1.0, 0.85);
  pool.position.set(0, room.floorY + 0.45, -room.innerDepth * 0.5);
  room.group.add(pool);

  // Warm rock ledges & basalt stalactites inside cavern
  const ledgeMat = new THREE.MeshStandardMaterial({ color: 0x423638, roughness: 0.88 });
  const rng = createPRNG(5091);
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 + rng() * 1.2, 1), ledgeMat);
    boulder.scale.set(1.3, 0.6, 1.1);
    boulder.position.set(
      side * (5.5 + rng() * 3.5),
      room.floorY + 0.65,
      -2.5 - rng() * (room.innerDepth - 4.5)
    );
    room.group.add(boulder);
  }
  for (let s = 0; s < 7; s++) {
    const stal = new THREE.Mesh(new THREE.ConeGeometry(0.45 + rng() * 0.4, 2.5 + rng() * 2.5, 6), ledgeMat);
    stal.rotation.x = Math.PI;
    stal.position.set((rng() - 0.5) * 16, room.ceilY - 1.2, -2.5 - rng() * (room.innerDepth - 5));
    room.group.add(stal);
  }

  // Glowing orange magma crack veins near cavern base
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xff6a18,
    emissive: 0xff4800,
    emissiveIntensity: 2.6,
    roughness: 0.4,
  });
  const crack = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 0.45), magmaMat);
  crack.position.set(0, room.floorY + 1.8, -room.innerDepth + 0.25);
  crack.rotation.z = 0.18;
  room.group.add(crack);

  // Warm orange secondary light from magma fissure
  const warmLt = new THREE.PointLight(0xff7426, 16, 36, 1.8);
  warmLt.position.set(0, room.floorY + 2.6, -room.innerDepth + 2.0);
  room.group.add(warmLt);
  registerLocalLight(WEDGE_IDX, warmLt, 480);

  // Rising steam plume out of the cut-face hot-spring pocket
  registerSteamPlume(WEDGE_IDX, {
    r: 1520,
    phi: WEDGE_HALF_ANGLE - 0.004,
    y: -75 - 6.5,
    radius: 5.5,
    height: 15,
    density: 1.25,
  });
}

export function buildJapan(wedgeGroup, _csm = null) {
  setCountryWedgeGroup(WEDGE_IDX, wedgeGroup);

  // 1. Lake & Torii & Shrine
  registerWaterBody(WEDGE_IDX, {
    id: 'japan_lake',
    type: 'lake',
    rMin: 1475,
    rMax: 1745,
    phiMin: 0.085,
    phiMax: 0.315,
    yLevel: 0.0,
    waveAmp: 0.06,
    colorShallow: 0x2f98a0,
    colorDeep: 0x0a384c,
    turbidity: 0.14,
  });
  _buildToriiGate(wedgeGroup);

  const shPos = polarToLocal(1410, 0.16);
  buildShrine(WEDGE_IDX, { x: shPos.x, z: shPos.z, yaw: 0.35 });
  for (const dPhi of [-0.015, 0.015]) {
    const slPos = polarToLocal(1430, 0.16 + dPhi);
    buildStoneLantern(WEDGE_IDX, { x: slPos.x, z: slPos.z });
  }
  scatterCrowd(WEDGE_IDX, 1418, 0.16, 22, 18, {
    activity: 'mixed',
    variants: ['tourist', 'default'],
    walkRadius: 6,
  }, 1221);

  // 2. Pagoda, Shinkansen Viaduct, Town, Rice Paddies, Onsen, Fuji & Rim Waterfall
  _buildPagoda(wedgeGroup);
  _buildShinkansenViaductAndTrain(wedgeGroup);
  _buildTownAndPaddies(wedgeGroup);
  _buildOnsenAndKoiPond(wedgeGroup);
  _buildFujiAndRimStream(wedgeGroup);
  _buildCutFaceHotSpringAlcove(wedgeGroup);

  // 3. Dense Vegetation (Pine/Cedar, Sakura, Bamboo Grove, Shrubs, Grass Rings & Drifting Sakura Petals)
  registerGrassZone(WEDGE_IDX, 'lush', 280, 2160, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE, 0.82);

  const isRuralHill = (r, phi) => {
    const inPaddies = r >= 805 && r <= 1145 && phi >= -0.22 && phi <= 0.04;
    const inTown = r >= 945 && r <= 1320 && phi >= 0.01 && phi <= 0.28;
    const onViaduct = Math.abs(r - 1235) < 22;
    const onPagoda = Math.hypot(r - 1430, (phi + 0.22) * 1430) < 30;
    return !inPaddies && !inTown && !onViaduct && !onPagoda;
  };

  // Bamboo grove at (r=1320, phi=-0.06)
  scatterFloraBelt(WEDGE_IDX, 'bamboo', 1270, 1385, -0.115, -0.005, 420, [0.85, 1.35], 1301, { filterFn: isRuralHill });

  // Blooming Sakura around Pagoda hillside, Shrine, and Lake banks
  scatterFloraBelt(WEDGE_IDX, 'sakura', 1350, 1520, -0.32, -0.14, 240, [0.85, 1.35], 1302, { filterFn: isRuralHill });
  scatterFloraBelt(WEDGE_IDX, 'sakura', 1360, 1620, 0.06, 0.28, 190, [0.85, 1.3], 1303, { filterFn: isRuralHill });

  // Dense Pine/Cedar mountain forests across hillsides & lower Mt. Fuji flanks
  scatterFloraBelt(WEDGE_IDX, 'pine_cedar', 1320, 1780, -0.37, 0.34, 2400, [0.8, 1.45], 1304, { maxAlt: 195, filterFn: isRuralHill });
  scatterFloraBelt(WEDGE_IDX, 'pine_cedar', 420, 920, -0.37, 0.37, 1400, [0.75, 1.35], 1305, { filterFn: isRuralHill });
  scatterFloraBelt(WEDGE_IDX, 'pine_cedar', 1820, 2170, -0.37, 0.37, 1500, [0.8, 1.4], 1306, { maxAlt: 185, filterFn: isRuralHill });
  scatterFloraBelt(WEDGE_IDX, 'shrub', 500, 1950, -0.37, 0.37, 1600, [0.7, 1.3], 1307, { maxAlt: 210, filterFn: isRuralHill });

  // Drifting Sakura Petal Streams: over pagoda, across lake & spilling off CW edge into the gap!
  const pPag = polarToLocal(1440, -0.20);
  registerPetalStream(WEDGE_IDX, { x: pPag.x, y: 78, z: pPag.z }, { x: 0.9, y: -0.22, z: 0.2 }, 220);

  const pLake = polarToLocal(1620, 0.24);
  registerPetalStream(WEDGE_IDX, { x: pLake.x, y: 14, z: pLake.z }, { x: 0.95, y: -0.18, z: 0.35 }, 260);

  const pGapEdge = polarToLocal(1580, WEDGE_HALF_ANGLE - 0.03);
  registerPetalStream(WEDGE_IDX, { x: pGapEdge.x, y: 26, z: pGapEdge.z }, { x: 0.92, y: -0.28, z: 0.38 }, 280);

  // 4. Forward all prop lights
  registerLightsFromProps(WEDGE_IDX, 480);

  return { wedgeIdx: WEDGE_IDX, name: 'Japan' };
}
