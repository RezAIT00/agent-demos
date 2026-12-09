import * as THREE from 'three';
import {
  WEDGE_HALF_ANGLE,
  polarToLocal,
  registerCollider,
} from '../core/coords.js';
import { createPRNG } from '../core/prng.js';
import { getMaterialTextures } from '../core/textures.js';
import { getRenderedMeshHeight } from '../terrain/heightfield.js';
import {
  registerWaterBody,
  registerAquariumWall,
  registerWaterfall,
  registerGeyser,
  registerWakeSource,
  registerSteamPlume,
} from '../water/water.js';
import { getAtmosphereUniforms, registerLocalLight } from '../lighting/environment.js';
import { registerGrassZone } from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import { registerAnimal } from '../actors/animals.js';
import { registerVehicle, getActiveWakeSources } from '../actors/vehicles.js';
import {
  buildIcelandChurch,
  buildTurfHouse,
  buildViewingPlatform,
  buildStoneCairn,
  buildHarbourPier,
} from '../props/buildings.js';
import {
  setCountryWedgeGroup,
  makeClosedLoopPath,
  scatterCrowd,
  scatterFloraBelt,
  registerLightsFromProps,
  createAlcoveRoom,
} from './countryHelpers.js';

const WEDGE_IDX = 2;

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function _buildGlacierAndCCWIceSection(wedgeGroup) {
  const rng = createPRNG(3105);
  const g = new THREE.Group();
  g.name = 'iceland_glacier_and_section';

  const iceMat = new THREE.MeshStandardMaterial({
    color: 0x9be2f8,
    emissive: 0x0b3a58,
    emissiveIntensity: 0.28,
    roughness: 0.22,
    metalness: 0.08,
  });
  const deepCrevasseMat = new THREE.MeshStandardMaterial({
    color: 0x207ab0,
    emissive: 0x0a2e4d,
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.1,
  });

  // 1. Seracs & blue crevasse ridges across the main glacier tongue (r=1540..2080, phi=-0.26..+0.02)
  for (let i = 0; i < 65; i++) {
    const r = 1560 + rng() * 500;
    const phi = -0.26 + rng() * 0.27;
    const p = polarToLocal(r, phi);
    const gy = getRenderedMeshHeight(WEDGE_IDX, p.x, p.z);
    const h = 4.5 + rng() * 11.0;
    const w = 6.0 + rng() * 10.0;
    const serac = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.0, 0),
      i % 3 === 0 ? deepCrevasseMat : iceMat
    );
    serac.scale.set(w * 0.65, h, w * 0.45);
    serac.position.set(p.x, gy + h * 0.25, p.z);
    serac.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI, (rng() - 0.5) * 0.35);
    serac.castShadow = true;
    serac.receiveShadow = true;
    g.add(serac);
  }

  // 2. Glacier Blue Ice in Section along CCW cut face (phi = -pi/8, r = 1600..1940)
  // Builds a crisp flat cross-section ice wall flush to phi = -WEDGE_HALF_ANGLE
  const rStart = 1600;
  const rEnd = 1940;
  const nr = 32;
  const ny = 10;
  const phiCCW = -WEDGE_HALF_ANGLE;
  const phiIn = -0.26;

  const positions = [];
  const colors = [];
  const indices = [];

  for (let ir = 0; ir <= nr; ir++) {
    const u = ir / nr;
    const r = rStart + u * (rEnd - rStart);
    const edgeProfile = Math.sin(u * Math.PI);
    const iceThick = 14 + 34 * Math.pow(edgeProfile, 0.72);
    const pEdge = polarToLocal(r, phiCCW);
    const baseY = getRenderedMeshHeight(WEDGE_IDX, pEdge.x, pEdge.z) - 0.8;

    for (let iy = 0; iy <= ny; iy++) {
      const v = iy / ny;
      const y = baseY + v * iceThick;
      positions.push(pEdge.x, y, pEdge.z);

      // Deep glacial blue at base & crevasse strata -> crisp white-cyan firn at top
      const band = 0.5 + 0.5 * Math.sin(v * 22 + u * 8);
      const cr = 0.14 + 0.68 * Math.pow(v, 1.35) + 0.08 * band;
      const cg = 0.48 + 0.44 * Math.pow(v, 1.15) + 0.06 * band;
      const cb = 0.78 + 0.20 * v;
      colors.push(Math.min(1, cr), Math.min(1, cg), Math.min(1, cb));
    }
  }

  const ny1 = ny + 1;
  for (let ir = 0; ir < nr; ir++) {
    for (let iy = 0; iy < ny; iy++) {
      const a = ir * ny1 + iy;
      const b = a + 1;
      const c = (ir + 1) * ny1 + iy;
      const d = c + 1;
      // CCW face outward normal points toward -phi
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wallGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  wallGeo.setIndex(indices);
  wallGeo.computeVertexNormals();

  const iceSectionMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.2,
    metalness: 0.06,
    emissive: 0x0b3450,
    emissiveIntensity: 0.32,
  });
  const wallMesh = new THREE.Mesh(wallGeo, iceSectionMat);
  wallMesh.name = 'iceland_glacier_ccw_section';
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  // Connecting glacier roof/slope from phi = -pi/8 inland to phi = -0.24 so ice lobe is solid 3D
  const roofPos = [];
  const roofCol = [];
  const roofIdx = [];
  const np = 8;
  for (let ir = 0; ir <= nr; ir++) {
    const u = ir / nr;
    const r = rStart + u * (rEnd - rStart);
    const edgeProfile = Math.sin(u * Math.PI);
    const iceThick = 14 + 34 * Math.pow(edgeProfile, 0.72);
    const pEdge = polarToLocal(r, phiCCW);
    const yEdgeTop = getRenderedMeshHeight(WEDGE_IDX, pEdge.x, pEdge.z) - 0.8 + iceThick;

    for (let ip = 0; ip <= np; ip++) {
      const vp = ip / np;
      const phi = phiCCW + vp * (phiIn - phiCCW);
      const pt = polarToLocal(r, phi);
      const gy = getRenderedMeshHeight(WEDGE_IDX, pt.x, pt.z);
      const y = yEdgeTop * (1 - vp * vp) + (gy - 1.5) * (vp * vp) + Math.sin(vp * Math.PI) * 6;
      roofPos.push(pt.x, y, pt.z);
      roofCol.push(0.84 - 0.18 * (1 - vp), 0.94 - 0.08 * (1 - vp), 0.99);
    }
  }
  const np1 = np + 1;
  for (let ir = 0; ir < nr; ir++) {
    for (let ip = 0; ip < np; ip++) {
      const a = ir * np1 + ip;
      const b = a + 1;
      const c = (ir + 1) * np1 + ip;
      const d = c + 1;
      roofIdx.push(a, b, c, b, d, c);
    }
  }
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
  roofGeo.setAttribute('color', new THREE.Float32BufferAttribute(roofCol, 3));
  roofGeo.setIndex(roofIdx);
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, iceSectionMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  wedgeGroup.add(g);
}

function _buildWaterfallAndGeyser(wedgeGroup) {
  // 1. Upper river feeding waterfall at (r=1360, phi=+0.16)
  registerWaterBody(WEDGE_IDX, {
    id: 'iceland_upper_river',
    type: 'river',
    rMin: 940,
    rMax: 1368,
    pathFn: () => 0.16,
    halfWidthFn: () => 18,
    yLevel: 76.2,
    waveAmp: 0.12,
    flowDir: { x: 0.16, z: -1 },
    colorShallow: 0x3a96a4,
    colorDeep: 0x104454,
  });

  // 60m single-drop waterfall with rainbow & spray
  registerWaterfall(WEDGE_IDX, {
    r: 1360,
    phi: 0.16,
    topY: 76.2,
    bottomY: 13.5,
    width: 24,
    directionPhi: 0.16,
    arcOut: 14,
    mistDensity: 1.45,
    hasRainbow: true,
  });

  // Plunge pool
  registerWaterBody(WEDGE_IDX, {
    id: 'iceland_plunge_pool',
    type: 'lake',
    rMin: 1368,
    rMax: 1442,
    phiMin: 0.125,
    phiMax: 0.195,
    yLevel: 13.5,
    waveAmp: 0.22,
    colorShallow: 0x4cb8c4,
    colorDeep: 0x144e60,
  });

  // Braided river down to black-sand beach
  registerWaterBody(WEDGE_IDX, {
    id: 'iceland_braided_river',
    type: 'river',
    rMin: 1405,
    rMax: 1965,
    pathFn: (r) => 0.16 + 0.025 * Math.sin(r * 0.008),
    halfWidthFn: () => 22,
    yLevelFn: (r) => 13.5 * (1 - smoothstep(1400, 1950, r)),
    waveAmp: 0.14,
    flowDir: { x: 0.16, z: -1 },
    colorShallow: 0x3b8e9a,
    colorDeep: 0x124452,
  });

  // Wooden viewing platform beside waterfall with parka-wearing tourists
  const vpPos = polarToLocal(1418, 0.205);
  buildViewingPlatform(WEDGE_IDX, {
    x: vpPos.x,
    z: vpPos.z,
    yaw: -0.75,
    width: 8.5,
    depth: 5.0,
    deckHeight: 1.6,
  });
  const vpY = getRenderedMeshHeight(WEDGE_IDX, vpPos.x, vpPos.z) + 1.72;
  for (let t = 0; t < 7; t++) {
    const lx = (t - 3) * 1.05;
    const lz = (t % 2 === 0 ? 0.9 : -0.6);
    const cosY = Math.cos(-0.75);
    const sinY = Math.sin(-0.75);
    registerHuman(WEDGE_IDX, {
      variant: 'parka',
      activity: 'stand_chat',
      x: vpPos.x + lx * cosY + lz * sinY,
      z: vpPos.z - lx * sinY + lz * cosY,
      y: vpY,
      baseYaw: -0.75 + (t % 3 - 1) * 0.25,
    });
  }

  // 2. Erupting Geyser (r=1040, phi=-0.04) every 16s for 8s
  registerGeyser(WEDGE_IDX, {
    r: 1040,
    phi: -0.04,
    y: 27.2,
    maxHeight: 38,
    radius: 2.8,
    period: 16,
    activeDuration: 8,
  });

  registerWaterBody(WEDGE_IDX, {
    id: 'iceland_geyser_pool',
    type: 'pool',
    rMin: 1028,
    rMax: 1052,
    phiMin: -0.052,
    phiMax: -0.028,
    yLevel: 27.2,
    waveAmp: 0.04,
    colorShallow: 0x62e6e0,
    colorDeep: 0x145e6a,
  });

  // Sinter crust collar & steaming vent
  const gPos = polarToLocal(1040, -0.04);
  const sinter = new THREE.Mesh(
    new THREE.TorusGeometry(9.8, 0.9, 6, 20),
    new THREE.MeshStandardMaterial({ color: 0xc8c4b6, roughness: 0.85 })
  );
  sinter.rotation.x = Math.PI / 2;
  sinter.position.set(gPos.x, 27.6, gPos.z);
  wedgeGroup.add(sinter);

  registerSteamPlume(WEDGE_IDX, {
    r: 1040,
    phi: -0.04,
    y: 27.5,
    radius: 5.0,
    height: 14,
    density: 1.0,
  });

  scatterCrowd(WEDGE_IDX, 1068, -0.02, 16, 12, {
    activity: 'stand_chat',
    variants: ['parka', 'backpack'],
    baseYaw: -2.4,
  }, 3120);
}

function _buildCoastSeaStacksAndPuffins(wedgeGroup) {
  // Black-sand beach surf & ocean flush to r=2200 & phi=+pi/8
  registerWaterBody(WEDGE_IDX, {
    id: 'iceland_north_atlantic',
    type: 'ocean',
    rMin: 1935,
    rMax: 2200,
    phiMin: -0.06,
    phiMax: WEDGE_HALF_ANGLE,
    yLevel: 0.0,
    surfDir: { x: -Math.sin(0.16), z: Math.cos(0.16) },
    surfAmp: 0.62,
    colorShallow: 0x267486,
    colorDeep: 0x052436,
    turbidity: 0.16,
  });

  // Coastal Aquarium Cross-Sections (outer rim + CW radial edge)
  registerAquariumWall(WEDGE_IDX, {
    face: 'outer',
    phiMin: -0.05,
    phiMax: WEDGE_HALF_ANGLE,
    waterY: 0.0,
    colorShallow: 0x288c9e,
    colorDeep: 0x062638,
    hasKelp: true,
    hasFish: true,
    fishCount: 24,
  });
  registerAquariumWall(WEDGE_IDX, {
    face: 'cw',
    rMin: 1965,
    rMax: 2200,
    waterY: 0.0,
    colorShallow: 0x288c9e,
    colorDeep: 0x062638,
    hasKelp: true,
    hasFish: true,
    fishCount: 16,
  });

  // Jagged Basalt Sea Stacks rising out of breaking surf
  const basaltTex = getMaterialTextures('rock_basalt');
  const basaltMat = new THREE.MeshStandardMaterial({
    map: basaltTex.map,
    normalMap: basaltTex.normalMap,
    roughnessMap: basaltTex.roughnessMap,
    roughness: 0.85,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xeaf4f8,
    roughness: 0.9,
    transparent: true,
    opacity: 0.72,
  });

  const stacks = [
    { r: 2110, phi: 0.08, h: 38, rad: 10.5 },
    { r: 2145, phi: 0.13, h: 28, rad: 8.0 },
    { r: 2085, phi: 0.21, h: 34, rad: 9.5 },
    { r: 2150, phi: 0.31, h: 25, rad: 7.5 },
  ];

  for (let i = 0; i < stacks.length; i++) {
    const st = stacks[i];
    const p = polarToLocal(st.r, st.phi);
    const bedY = getRenderedMeshHeight(WEDGE_IDX, p.x, p.z);
    const sg = new THREE.Group();
    sg.name = `iceland_sea_stack_${i}`;
    sg.position.set(p.x, 0, p.z);

    // Clustered hexagonal basalt columns forming jagged sea stack
    const totH = st.h + Math.abs(bedY) + 4;
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const dist = k === 0 ? 0 : st.rad * 0.48;
      const colH = totH * (k === 0 ? 1.0 : 0.62 + (k % 3) * 0.14);
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(st.rad * (k === 0 ? 0.36 : 0.28), st.rad * 0.48, colH, 6),
        basaltMat
      );
      col.position.set(Math.cos(ang) * dist, bedY - 2 + colH * 0.5, Math.sin(ang) * dist);
      col.rotation.y = k * 0.5;
      col.castShadow = true;
      col.receiveShadow = true;
      sg.add(col);
    }

    // White surf foam collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(st.rad * 0.95, 1.35, 6, 18), foamMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.35;
    sg.add(collar);
    wedgeGroup.add(sg);

    registerCollider({
      wedgeIdx: WEDGE_IDX,
      type: 'cylinder',
      center: { x: p.x, y: 0, z: p.z },
      radius: st.rad,
      height: st.h,
      tag: `iceland_seastack_${i}`,
    });
  }

  // Puffin Nesting Sea Cliff & Ledges around (r=2020, phi=+0.20)
  // Build stepped basalt cliff outcrop right beside beach edge so puffins sit clearly visible!
  const cliffPos = polarToLocal(2015, 0.20);
  const cliffY = getRenderedMeshHeight(WEDGE_IDX, cliffPos.x, cliffPos.z);
  const cliffGroup = new THREE.Group();
  cliffGroup.name = 'iceland_puffin_cliff';
  cliffGroup.position.set(cliffPos.x, cliffY, cliffPos.z);
  const mossTex = getMaterialTextures('moss_iceland');
  const mossMat = new THREE.MeshStandardMaterial({
    map: mossTex.map,
    normalMap: mossTex.normalMap,
    roughness: 0.9,
  });

  const cliffRock = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 13.5, 12, 7), basaltMat);
  cliffRock.position.set(0, 3.5, 0);
  cliffRock.castShadow = true;
  cliffRock.receiveShadow = true;
  cliffGroup.add(cliffRock);

  const cliffCap = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 1.2, 7), mossMat);
  cliffCap.position.set(0, 9.8, 0);
  cliffGroup.add(cliffCap);
  wedgeGroup.add(cliffGroup);

  const rng = createPRNG(3301);
  // 24 Puffins perched on the cliff top/ledges & beach boulders (scale 1.55 so orange beaks are crisp!)
  for (let i = 0; i < 24; i++) {
    const onCliff = i < 16;
    const ang = rng() * Math.PI * 2;
    const rad = onCliff ? 1.5 + rng() * 6.8 : 11 + rng() * 14;
    const px = cliffPos.x + Math.cos(ang) * rad;
    const pz = cliffPos.z + Math.sin(ang) * rad;
    const py = onCliff ? cliffY + 10.4 : getRenderedMeshHeight(WEDGE_IDX, px, pz);
    registerAnimal(WEDGE_IDX, {
      species: 'puffin',
      x: px,
      z: pz,
      y: py,
      baseYaw: rng() * Math.PI * 2,
      scale: 1.55,
      speed: i % 5 === 0 ? 0.6 : 0.05,
    });
  }
}

function _buildVillageHarbourAndRoad(wedgeGroup) {
  // Small white church with red roof (r=1220, phi=+0.08)
  const chPos = polarToLocal(1220, 0.08);
  buildIcelandChurch(WEDGE_IDX, { x: chPos.x, z: chPos.z, yaw: -0.4 });

  // Turf-roofed farmhouses around village & harbour
  const turfCoords = [
    [1185, 0.045, 0.2],
    [1245, 0.04, -0.5],
    [1265, 0.11, 0.6],
    [1860, 0.275, -0.35],
    [1880, 0.31, 0.45],
    [1845, 0.305, -0.1],
  ];
  for (const [r, phi, yaw] of turfCoords) {
    const p = polarToLocal(r, phi);
    buildTurfHouse(WEDGE_IDX, { x: p.x, z: p.z, yaw });
  }

  // Stone Cairns along trails & ridges
  const cairnCoords = [
    [1120, -0.14],
    [1310, 0.03],
    [1460, 0.24],
    [1680, 0.11],
    [1940, 0.14],
  ];
  for (const [r, phi] of cairnCoords) {
    const p = polarToLocal(r, phi);
    buildStoneCairn(WEDGE_IDX, { x: p.x, z: p.z });
  }

  // Fishing Harbour at (r=1900, phi=+0.28)
  const pierPos = polarToLocal(1908, 0.28);
  buildHarbourPier(WEDGE_IDX, {
    x: pierPos.x,
    z: pierPos.z,
    y: 0.0,
    yaw: 0.28 + Math.PI,
    length: 34,
    width: 7.5,
  });

  // 2 Trawlers: 1 moored gently bobbing beside pier, 1 cruising coastal harbour loop with wake!
  const mooredPos = polarToLocal(1932, 0.274);
  registerVehicle(WEDGE_IDX, {
    type: 'trawler',
    x: mooredPos.x,
    z: mooredPos.z,
    yaw: 0.28,
  });

  const trawlerLoop = makeClosedLoopPath(WEDGE_IDX, [
    { r: 1980, phi: 0.26 },
    { r: 2120, phi: 0.25 },
    { r: 2140, phi: 0.35 },
    { r: 2010, phi: 0.34 },
  ], 46, { yLevel: 0.0, useWater: true });
  registerVehicle(WEDGE_IDX, {
    type: 'trawler',
    pathFn: trawlerLoop,
  });
  registerWakeSource(WEDGE_IDX, (t) => getActiveWakeSources(WEDGE_IDX, t));

  // Ring Road (visual asphalt ribbon curving smoothly across lowland/ridge loop)
  const roadLoopWaypoints = [
    { r: 1135, phi: -0.24 },
    { r: 1125, phi: -0.08 },
    { r: 1145, phi: 0.05 },
    { r: 1175, phi: 0.18 },
    { r: 1275, phi: 0.19 },
    { r: 1290, phi: 0.03 },
    { r: 1265, phi: -0.14 },
    { r: 1235, phi: -0.26 },
  ];

  const roadPts3 = roadLoopWaypoints.map((w) => {
    const p = polarToLocal(w.r, w.phi);
    return new THREE.Vector3(p.x, getRenderedMeshHeight(WEDGE_IDX, p.x, p.z) + 0.18, p.z);
  });
  const roadCurve = new THREE.CatmullRomCurve3(roadPts3, true, 'centripetal', 0.5);
  const roadTex = getMaterialTextures('concrete_road');
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map,
    normalMap: roadTex.normalMap,
    color: 0x3e4248,
    roughness: 0.85,
  });

  const segs = 96;
  const rPos = [];
  const rUv = [];
  const rIdx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const pt = roadCurve.getPointAt(u);
    const tan = roadCurve.getTangentAt(u);
    const sx = -tan.z;
    const sz = tan.x;
    const len = Math.hypot(sx, sz) || 1;
    const hw = 3.2;
    const nx = (sx / len) * hw;
    const nz = (sz / len) * hw;
    const yL = getRenderedMeshHeight(WEDGE_IDX, pt.x - nx, pt.z - nz) + 0.16;
    const yR = getRenderedMeshHeight(WEDGE_IDX, pt.x + nx, pt.z + nz) + 0.16;
    rPos.push(pt.x - nx, yL, pt.z - nz);
    rPos.push(pt.x + nx, yR, pt.z + nz);
    rUv.push(0, u * 40, 1, u * 40);
    if (i < segs) {
      const a = i * 2;
      rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  roadGeo.setIndex(rIdx);
  roadGeo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.name = 'iceland_ring_road';
  roadMesh.receiveShadow = true;
  wedgeGroup.add(roadMesh);

  // Car & Camper Van on the ring road!
  const carPath = makeClosedLoopPath(WEDGE_IDX, roadLoopWaypoints, 54, { phase: 4.0 });
  const camperPath = makeClosedLoopPath(WEDGE_IDX, roadLoopWaypoints, 62, { phase: 28.0 });
  registerVehicle(WEDGE_IDX, { type: 'car', pathFn: carPath, color: 0xb8382c });
  registerVehicle(WEDGE_IDX, { type: 'camper_van', pathFn: camperPath });

  // Icelandic Horses & Sheep on mossy hillsides
  for (let h = 0; h < 12; h++) {
    const rH = 1480 + (h % 4) * 55;
    const pH = 0.06 + (Math.floor(h / 4) - 1) * 0.04;
    const horseLoop = makeClosedLoopPath(WEDGE_IDX, [
      { r: rH, phi: pH },
      { r: rH + 18, phi: pH + 0.014 },
      { r: rH + 8, phi: pH + 0.024 },
      { r: rH - 12, phi: pH + 0.01 },
    ], 24 + (h % 3) * 6, { phase: h * 3.1 });
    registerAnimal(WEDGE_IDX, {
      species: 'horse_icelandic',
      pathFn: horseLoop,
      speed: h % 3 === 0 ? 0.6 : 0.15,
    });
  }

  const rng = createPRNG(3440);
  for (let s = 0; s < 26; s++) {
    const rS = 850 + rng() * 880;
    const pS = -0.30 + rng() * 0.58;
    const sp = polarToLocal(rS, pS);
    if (rS > 1490 && pS < 0.05) continue; // skip glacier
    if (Math.abs(pS - 0.16) < 0.045 && rS > 1340) continue; // skip river
    registerAnimal(WEDGE_IDX, {
      species: 'sheep',
      x: sp.x,
      z: sp.z,
      baseYaw: rng() * Math.PI * 2,
      speed: 0.08,
    });
  }
}

function _buildBasaltColumnsAndMagmaDike(wedgeGroup) {
  const basaltTex = getMaterialTextures('rock_basalt');
  const basaltMat = new THREE.MeshStandardMaterial({
    map: basaltTex.map,
    normalMap: basaltTex.normalMap,
    roughnessMap: basaltTex.roughnessMap,
    color: 0x3b404a,
    roughness: 0.82,
    metalness: 0.06,
  });

  const room = createAlcoveRoom(WEDGE_IDX, 'cw', 1320, -65, 24, 24, 16, basaltMat, {
    lightColor: 0xff5a18,
    lightIntensity: 38,
    lightDistance: 72,
    wedgeGroup,
  });

  // Glowing Magma Dike fissure rising through center of chamber from mantle below!
  const atmo = getAtmosphereUniforms();
  const magmaMat = new THREE.ShaderMaterial({
    uniforms: { uTime: atmo.uTime },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        float flow = sin(vPos.y * 0.45 - uTime * 2.2) * 0.5 + 0.5;
        float vein = sin(vPos.x * 2.5 + sin(vPos.y * 0.6 - uTime * 1.4) * 2.0) * 0.5 + 0.5;
        float core = smoothstep(0.15, 0.85, flow * 0.6 + vein * 0.4);
        vec3 crust = vec3(0.42, 0.08, 0.02);
        vec3 orange = vec3(1.5, 0.48, 0.05);
        vec3 whiteHot = vec3(2.2, 1.45, 0.55);
        vec3 col = mix(crust, orange, core);
        col = mix(col, whiteHot, pow(core, 3.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dike = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.2, room.innerHeight + 8, 8, 6), magmaMat);
  dike.scale.set(1.8, 1.0, 0.75);
  dike.position.set(0, -1.5, -room.innerDepth * 0.55);
  room.group.add(dike);

  // Secondary magma fissure veins branching into floor & lower wall
  for (const sx of [-3.4, 3.2]) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.75, 11, 6), magmaMat);
    branch.position.set(sx, room.floorY + 4.8, -room.innerDepth * 0.62);
    branch.rotation.z = -sx * 0.14;
    room.group.add(branch);
  }

  // Hexagonal Basalt Columns lining the chamber AND flanking the CW cut face exterior!
  const rng = createPRNG(3555);
  for (let i = 0; i < 24; i++) {
    const side = i < 12 ? -1 : 1;
    const bx = side * (3.2 + (i % 6) * 1.45) + (rng() - 0.5) * 0.4;
    const bz = -1.2 - Math.floor((i % 12) / 6) * 2.4 - rng() * 6.5;
    const colH = 8 + rng() * 14;
    const rad = 0.65 + rng() * 0.35;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, colH, 6), basaltMat);
    pillar.position.set(bx, room.floorY + colH * 0.5, bz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    room.group.add(pillar);
  }

  // Exterior hexagonal basalt column organ-pipes embedded along the CW cut face wall (r=1295..1345, y=-95..-25)
  for (let k = 0; k < 22; k++) {
    const rCol = 1296 + k * 2.3;
    if (Math.abs(rCol - 1320) < 12.5) continue; // keep alcove opening clear!
    const p = polarToLocal(rCol, WEDGE_HALF_ANGLE);
    const colH = 38 + (k % 5) * 9;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, colH, 6), basaltMat);
    pillar.position.set(p.x, -64, p.z);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    wedgeGroup.add(pillar);
  }
}

export function buildIceland(wedgeGroup, _csm = null) {
  setCountryWedgeGroup(WEDGE_IDX, wedgeGroup);

  // 1. Glacier + Blue Ice Cross-Section at CCW cut face
  _buildGlacierAndCCWIceSection(wedgeGroup);

  // 2. Waterfall + Rainbow + Plunge Pool + Braided River + Viewing Platform + Geyser
  _buildWaterfallAndGeyser(wedgeGroup);

  // 3. Black-Sand Beach, Surf, Aquarium Walls, Sea Stacks & Puffin Cliffs
  _buildCoastSeaStacksAndPuffins(wedgeGroup);

  // 4. Church, Turf Houses, Cairns, Harbour & Trawlers, Ring Road & Wildlife
  _buildVillageHarbourAndRoad(wedgeGroup);

  // 5. Cut Face Secret: Hexagonal Basalt Columns & Glowing Magma Dike (phi=+pi/8, r=1320, y=-65)
  _buildBasaltColumnsAndMagmaDike(wedgeGroup);

  // 6. Grass Zones (Mossy highlands + Fields of Purple Lupins!) & Lupin/Shrub Flora
  registerGrassZone(WEDGE_IDX, 'moss', 350, 1920, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE, 0.85);
  registerGrassZone(WEDGE_IDX, 'lupin', 1120, 1520, -0.22, 0.14, 0.88);
  registerGrassZone(WEDGE_IDX, 'lupin', 1520, 1860, 0.05, 0.28, 0.82);

  const notGlacierOrBeach = (r, phi) => {
    const onGlacier = r > 1495 && r < 2120 && phi > -0.28 && phi < 0.05;
    const onBeach = r > 1895 && phi > -0.06;
    return !onGlacier && !onBeach;
  };

  // Fields of purple lupins!
  scatterFloraBelt(WEDGE_IDX, 'lupin', 1100, 1850, -0.26, 0.30, 3200, [0.9, 1.5], 3601, {
    maxAlt: 85,
    filterFn: notGlacierOrBeach,
  });
  // Hardy Nordic shrubs & dwarf juniper on lava slopes
  scatterFloraBelt(WEDGE_IDX, 'shrub', 500, 1880, -0.36, 0.36, 1200, [0.55, 1.0], 3602, {
    maxAlt: 95,
    filterFn: notGlacierOrBeach,
  });

  registerLightsFromProps(WEDGE_IDX, 460);

  return { wedgeIdx: WEDGE_IDX, name: 'Iceland' };
}
