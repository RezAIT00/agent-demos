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
  registerWakeSource,
  evalWaveOffset,
} from '../water/water.js';
import { registerLocalLight } from '../lighting/environment.js';
import { registerGrassZone } from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import { registerAnimal } from '../actors/animals.js';
import { registerVehicle } from '../actors/vehicles.js';
import {
  buildFavelaCluster,
  buildCopacabanaHighRise,
  buildBeachUmbrella,
  buildBeachKiosk,
  buildVolleyballCourt,
} from '../props/buildings.js';
import {
  setCountryWedgeGroup,
  makeClosedLoopPath,
  makeBackAndForthPath,
  scatterCrowd,
  scatterFloraBelt,
  registerLightsFromProps,
} from './countryHelpers.js';

const WEDGE_IDX = 3;

function bayRStart(phi) {
  return 1720 + 60 * Math.sin((phi + WEDGE_HALF_ANGLE) * 4.5);
}

function _buildChristTheRedeemer(wedgeGroup) {
  // Corcovado summit in heightfield.js is at (r=1420, phi=+0.14), y ~ +256 m
  const r = 1420;
  const phi = 0.14;
  const { x, z } = polarToLocal(r, phi);
  const gy = getRenderedMeshHeight(WEDGE_IDX, x, z);

  const g = new THREE.Group();
  g.name = 'brazil_christ_the_redeemer';
  g.position.set(x, gy, z);
  // Face toward Copacabana & Sugarloaf (outward & slightly CCW)
  g.rotation.y = Math.PI + 0.38;

  const stoneTex = getMaterialTextures('rock_granite');
  const pedMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    color: 0x9c9890,
    roughness: 0.78,
  });
  const soapstoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6e4de,
    roughness: 0.48,
    metalness: 0.04,
  });

  // Summit viewing terrace apron & balustrade
  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 18.5, 4.0, 20), pedMat);
  terrace.position.y = -1.6;
  terrace.receiveShadow = true;
  g.add(terrace);

  // 8 m Pedestal (with flared base & upper plinth)
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.5, 10.5), pedMat);
  pedBase.position.y = 1.25;
  pedBase.castShadow = true;
  pedBase.receiveShadow = true;
  g.add(pedBase);

  const pedShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.6, 5.5, 8), pedMat);
  pedShaft.position.y = 5.25;
  pedShaft.castShadow = true;
  pedShaft.receiveShadow = true;
  g.add(pedShaft);

  // 30 m Art-Deco Statue (from y=8 m to y=38 m)
  const robeH = 22.8;
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 4.2, robeH, 12), soapstoneMat);
  robe.scale.set(1.0, 1.0, 0.68);
  robe.position.y = 8.0 + robeH * 0.5;
  robe.castShadow = true;
  robe.receiveShadow = true;
  g.add(robe);

  // Vertical Art-Deco drapery folds
  for (let f = -3; f <= 3; f++) {
    const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, robeH - 1.5, 6), soapstoneMat);
    fold.position.set(f * 0.85, 8.0 + robeH * 0.48, 2.2 - Math.abs(f) * 0.14);
    g.add(fold);
  }

  // Broad draped shoulders + chest
  const chest = new THREE.Mesh(new THREE.BoxGeometry(7.8, 4.6, 3.6), soapstoneMat);
  chest.position.y = 30.8;
  chest.castShadow = true;
  g.add(chest);

  // Outstretched Arms (28 m total span: -14 m to +14 m!)
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.55, 10.6, 8), soapstoneMat);
    arm.rotation.z = sx * (Math.PI / 2 - 0.04);
    arm.position.set(sx * 8.6, 31.6, 0.2);
    arm.castShadow = true;
    g.add(arm);

    // Flowing sleeve drape hanging beneath arm
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.6, 0.9), soapstoneMat);
    sleeve.position.set(sx * 7.8, 30.2, 0.15);
    sleeve.rotation.z = sx * 0.08;
    g.add(sleeve);

    // Sculpted Hand
    const hand = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 0.85), soapstoneMat);
    hand.position.set(sx * 14.3, 31.8, 0.25);
    g.add(hand);
  }

  // Sculpted Head & Neck (reaching +38 m)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 1.6, 8), soapstoneMat);
  neck.position.set(0, 33.6, 0.2);
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(1.85, 12, 10), soapstoneMat);
  head.scale.set(0.88, 1.25, 0.98);
  head.position.set(0, 36.0, 0.35);
  head.rotation.x = 0.16; // Looking down over Rio
  head.castShadow = true;
  g.add(head);

  // Subtle pedestal accent uplight
  const upLt = new THREE.PointLight(0xffe0b0, 14, 48, 1.5);
  upLt.position.set(0, 11.5, 6.5);
  g.add(upLt);
  registerLocalLight(WEDGE_IDX, upLt, 520);

  wedgeGroup.add(g);

  registerCollider({
    wedgeIdx: WEDGE_IDX,
    type: 'cylinder',
    center: { x, y: gy, z },
    radius: 16.5,
    height: 39.0,
    tag: 'brazil_christ_redeemer',
  });

  // Tourists standing & walking at the statue's feet on the summit terrace!
  for (let t = 0; t < 18; t++) {
    const a = (t / 18) * Math.PI * 2;
    const rad = 7.5 + (t % 3) * 2.6;
    const tx = x + Math.cos(a) * rad;
    const tz = z + Math.sin(a) * rad;
    registerHuman(WEDGE_IDX, {
      variant: t % 3 === 0 ? 'tourist' : t % 3 === 1 ? 'backpack' : 'default',
      activity: t % 4 === 0 ? 'walk' : 'stand_chat',
      x: tx,
      z: tz,
      y: gy + 0.45,
      baseYaw: Math.atan2(x - tx, z - tz),
    });
  }
}

function _buildSugarloafCableway(wedgeGroup) {
  // Morro da Urca (r=1660, phi=-0.14, y ~ 120 m) <-> Sugarloaf (r=1780, phi=-0.06, y ~ 183 m)
  const pUrca = polarToLocal(1660, -0.14);
  const yUrca = getRenderedMeshHeight(WEDGE_IDX, pUrca.x, pUrca.z);
  const pSugar = polarToLocal(1780, -0.06);
  const ySugar = getRenderedMeshHeight(WEDGE_IDX, pSugar.x, pSugar.z);

  const concMat = new THREE.MeshStandardMaterial({ color: 0xc8c6be, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x383d44, roughness: 0.4, metalness: 0.75 });

  // Cableway stations on both granite peaks
  const yawLine = Math.atan2(pSugar.x - pUrca.x, pSugar.z - pUrca.z);
  for (const [pt, py, name] of [
    [pUrca, yUrca, 'urca_station'],
    [pSugar, ySugar, 'sugarloaf_station'],
  ]) {
    const st = new THREE.Group();
    st.name = name;
    st.position.set(pt.x, py, pt.z);
    st.rotation.y = yawLine;

    const base = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.5, 11.5), concMat);
    base.position.y = 1.8;
    base.castShadow = true;
    base.receiveShadow = true;
    st.add(base);

    const pylon = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.5, 3.2), steelMat);
    pylon.position.y = 6.2;
    st.add(pylon);
    wedgeGroup.add(st);
  }

  // Twin steel cable spans (with realistic catenary sag) between stations
  const spanA = new THREE.Vector3(pUrca.x, yUrca + 7.8, pUrca.z);
  const spanB = new THREE.Vector3(pSugar.x, ySugar + 7.8, pSugar.z);
  const dir = spanB.clone().sub(spanA);
  const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(2.4);

  const makeCableY = (u) => spanA.y + (spanB.y - spanA.y) * u - Math.sin(u * Math.PI) * 5.2;

  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const p = spanA.clone().lerp(spanB, u).addScaledVector(perp, side);
      p.y = makeCableY(u);
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cableGeo = new THREE.TubeGeometry(curve, 24, 0.11, 5, false);
    const cable = new THREE.Mesh(cableGeo, steelMat);
    cable.name = `sugarloaf_cable_${side}`;
    wedgeGroup.add(cable);
  }

  // 2 Opposing Glass Cable Cars (with visible passengers inside!) riding the cables
  // Note: cable_car bogie sits at +4.4 m in vehicles.js, so cabin origin y = cableY - 4.4
  const makeCableWaypoints = (side) => {
    const wps = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const wx = spanA.x + (spanB.x - spanA.x) * u + perp.x * side;
      const wz = spanA.z + (spanB.z - spanA.z) * u + perp.z * side;
      const wy = makeCableY(u) - 4.4;
      const r = Math.hypot(wx, -wz);
      const phi = Math.atan2(wx, -wz);
      wps.push({ r, phi, y: wy });
    }
    return wps;
  };

  const pathA = makeBackAndForthPath(WEDGE_IDX, makeCableWaypoints(-1), 28.0, 0.08, {
    preserveWaypointY: true,
    snapToGround: false,
    keepOrientation: true,
    fixedYaw: yawLine,
    phase: 2.0,
  });
  const pathB = makeBackAndForthPath(WEDGE_IDX, makeCableWaypoints(1), 28.0, 0.08, {
    preserveWaypointY: true,
    snapToGround: false,
    keepOrientation: true,
    fixedYaw: yawLine,
    phase: 16.0,
  });

  registerVehicle(WEDGE_IDX, { type: 'cable_car', pathFn: pathA, scale: 1.3 });
  registerVehicle(WEDGE_IDX, { type: 'cable_car', pathFn: pathB, scale: 1.3 });
}

function _buildFavelaAndFootball(wedgeGroup) {
  // Colourful hillside favela houses (r=1120..1460, phi=-0.28..-0.02)
  const clusters = [
    { r: 1210, phi: -0.15, yaw: 0.25, count: 8, pitch: true },
    { r: 1275, phi: -0.21, yaw: 0.1, count: 7, pitch: false },
    { r: 1320, phi: -0.09, yaw: -0.2, count: 7, pitch: false },
    { r: 1165, phi: -0.08, yaw: 0.35, count: 6, pitch: false },
    { r: 1375, phi: -0.16, yaw: 0.15, count: 7, pitch: false },
  ];

  for (let i = 0; i < clusters.length; i++) {
    const cl = clusters[i];
    const p = polarToLocal(cl.r, cl.phi);
    buildFavelaCluster(WEDGE_IDX, {
      x: p.x,
      z: p.z,
      yaw: cl.yaw,
      count: cl.count,
      withFootballPitch: cl.pitch,
      seed: 410 + i * 29,
    });

    // Players on the rooftop football pitch (cluster 0, py = gy + 5.63)
    if (cl.pitch) {
      const gy = getRenderedMeshHeight(WEDGE_IDX, p.x, p.z);
      const pitchY = gy + 5.65;
      const cosY = Math.cos(cl.yaw);
      const sinY = Math.sin(cl.yaw);
      for (let k = 0; k < 8; k++) {
        const lx = ((k % 2 === 0 ? -1 : 1) * (1.2 + (k % 3) * 0.8));
        const lz = -3.8 + k * 1.1;
        const px = p.x + lx * cosY + lz * sinY;
        const pz = p.z - lx * sinY + lz * cosY;
        registerHuman(WEDGE_IDX, {
          variant: 'default',
          activity: k % 3 === 0 ? 'volleyball' : 'walk',
          x: px,
          z: pz,
          y: pitchY,
          baseYaw: cl.yaw + (k % 2 === 0 ? 0 : Math.PI),
          colorPrimary: k % 2 === 0 ? 0xf2c822 : 0x1e58b8,
          colorSecondary: 0x182442,
          speed: 1.2,
          phase: k * 0.9,
        });
      }
    }
  }

  // Favela residents walking along terraced alleys
  scatterCrowd(WEDGE_IDX, 1265, -0.145, 75, 42, {
    activity: 'mixed',
    variants: ['default', 'backpack'],
    colorsPrimary: [0xe84838, 0xf2c228, 0x2888a8, 0x389852, 0xf2ece0],
    walkRadius: 6,
  }, 4208);
}

function _buildCopacabana(wedgeGroup) {
  // 1. Copacabana Bay & Breaking Surf (flush to phi=-pi/8 and r=2200!)
  const surfAngle = -0.15;
  registerWaterBody(WEDGE_IDX, {
    id: 'copacabana_ocean',
    type: 'ocean',
    rMin: 1785,
    rMax: 2200,
    phiMin: -WEDGE_HALF_ANGLE,
    phiMax: 0.095,
    yLevel: 0.0,
    surfDir: { x: -Math.sin(surfAngle), z: Math.cos(surfAngle) },
    surfAmp: 0.65,
    colorShallow: 0x28c8ba,
    colorDeep: 0x063658,
    turbidity: 0.12,
  });

  // Aquarium Ocean Cross-Sections on CCW cut face (phi=-pi/8) and Outer rim (r=2200)
  // Vibrant coral reef, swimming sea turtle, turning school of tropical fish & volumetric shafts!
  registerAquariumWall(WEDGE_IDX, {
    face: 'ccw',
    rMin: 1850,
    rMax: 2200,
    waterY: 0.0,
    colorShallow: 0x2fd6c6,
    colorDeep: 0x063858,
    hasReef: true,
    hasKelp: true,
    hasTurtle: true,
    hasFish: true,
    fishCount: 45,
  });
  registerAquariumWall(WEDGE_IDX, {
    face: 'outer',
    phiMin: -WEDGE_HALF_ANGLE,
    phiMax: 0.08,
    waterY: 0.0,
    colorShallow: 0x2fd6c6,
    colorDeep: 0x063858,
    hasReef: true,
    hasKelp: true,
    hasTurtle: true,
    hasFish: true,
    fishCount: 45,
  });

  // 2. Curved Copacabana Wave-Mosaic Promenade & Avenida Atlântica
  const mosaicTex = getMaterialTextures('mosaic_copacabana');
  const mosaicMap = mosaicTex.map.clone();
  mosaicMap.repeat.set(42, 2);
  mosaicMap.needsUpdate = true;
  const mosaicMat = new THREE.MeshStandardMaterial({
    map: mosaicMap,
    normalMap: mosaicTex.normalMap,
    roughness: 0.72,
  });

  const roadTex = getMaterialTextures('concrete_road');
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map,
    normalMap: roadTex.normalMap,
    roughness: 0.8,
  });

  const nSegs = 40;
  const phiLo = -WEDGE_HALF_ANGLE + 0.002;
  const phiHi = 0.065;

  const buildCurvedRibbon = (rOffset, halfW, mat, name) => {
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= nSegs; i++) {
      const u = i / nSegs;
      const phi = phiLo + u * (phiHi - phiLo);
      const rMid = bayRStart(phi) + rOffset;
      const p0 = polarToLocal(rMid - halfW, phi);
      const p1 = polarToLocal(rMid + halfW, phi);
      const y0 = getRenderedMeshHeight(WEDGE_IDX, p0.x, p0.z) + 0.16;
      const y1 = getRenderedMeshHeight(WEDGE_IDX, p1.x, p1.z) + 0.16;
      pos.push(p0.x, y0, p0.z, p1.x, y1, p1.z);
      uv.push(u, 0, u, 1);
      if (i < nSegs) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.receiveShadow = true;
    wedgeGroup.add(m);
  };

  buildCurvedRibbon(52, 7.5, roadMat, 'copacabana_avenue');
  buildCurvedRibbon(68, 7.0, mosaicMat, 'copacabana_wave_promenade');

  // 3. Detailed Copacabana High-Rises + Streetlights
  const hrColors = [0xe8e0d2, 0xd8cfc2, 0xeae4da, 0xd4c6b2];
  for (let i = 0; i < 11; i++) {
    const phi = -0.365 + i * 0.039;
    const rHR = bayRStart(phi) + 28;
    const p = polarToLocal(rHR, phi);
    buildCopacabanaHighRise(WEDGE_IDX, {
      x: p.x,
      z: p.z,
      yaw: phi,
      floors: 8 + (i % 5),
      width: 15.5,
      depth: 12.5,
      color: hrColors[i % hrColors.length],
    });
  }

  // Promenade Streetlights with warm PointLights
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x282c32, roughness: 0.45, metalness: 0.7 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: 0xffc66e,
    emissiveIntensity: 2.6,
  });
  for (let i = 0; i < 12; i++) {
    const phi = -0.37 + i * 0.038;
    const p = polarToLocal(bayRStart(phi) + 64, phi);
    const gy = getRenderedMeshHeight(WEDGE_IDX, p.x, p.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 6), poleMat);
    pole.position.set(p.x, gy + 3.6, p.z);
    wedgeGroup.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), bulbMat);
    bulb.position.set(p.x, gy + 7.2, p.z);
    wedgeGroup.add(bulb);
    if (i % 2 === 0) {
      const lt = new THREE.PointLight(0xffcb78, 12, 38, 1.7);
      lt.position.set(p.x, gy + 7.0, p.z);
      wedgeGroup.add(lt);
      registerLocalLight(WEDGE_IDX, lt, 460);
    }
  }

  // 4. Buses along Copacabana beachfront avenue (looping smoothly behind high-rises)
  const busLoopWps = [
    { r: bayRStart(-0.35) + 52, phi: -0.35 },
    { r: bayRStart(-0.18) + 52, phi: -0.18 },
    { r: bayRStart(0.03) + 52, phi: 0.03 },
    { r: bayRStart(0.03) - 10, phi: 0.045 },
    { r: bayRStart(-0.18) - 18, phi: -0.18 },
    { r: bayRStart(-0.35) - 10, phi: -0.365 },
  ];
  for (let b = 0; b < 3; b++) {
    const bPath = makeClosedLoopPath(WEDGE_IDX, busLoopWps, 46, { phase: b * 15 });
    registerVehicle(WEDGE_IDX, {
      type: 'bus',
      pathFn: bPath,
      color: b === 0 ? 0xe6981c : b === 1 ? 0x1e66b8 : 0x268848,
    });
  }

  // 5. Beach Umbrellas, Kiosks, Volleyball Court & Crowds on Sand
  const rng = createPRNG(4302);
  const umbCols = [0xe84238, 0x2478c8, 0xf2b824, 0x28965c, 0xeb6828];
  for (let i = 0; i < 42; i++) {
    const phi = -0.375 + rng() * 0.415;
    const r = bayRStart(phi) + 84 + rng() * 22;
    const p = polarToLocal(r, phi);
    if (getRenderedMeshHeight(WEDGE_IDX, p.x, p.z) < 0.45) continue;
    buildBeachUmbrella(WEDGE_IDX, {
      x: p.x,
      z: p.z,
      yaw: rng() * Math.PI * 2,
      color: umbCols[i % umbCols.length],
    });
  }

  for (const phiK of [-0.28, -0.16, -0.04]) {
    const p = polarToLocal(bayRStart(phiK) + 78, phiK);
    buildBeachKiosk(WEDGE_IDX, { x: p.x, z: p.z, yaw: phiK });
  }

  // Beach Volleyball court + jumping volleyball players!
  const vbPhi = -0.10;
  const vbPos = polarToLocal(bayRStart(vbPhi) + 92, vbPhi);
  buildVolleyballCourt(WEDGE_IDX, { x: vbPos.x, z: vbPos.z, yaw: vbPhi });
  const vbY = getRenderedMeshHeight(WEDGE_IDX, vbPos.x, vbPos.z);
  for (let pIdx = 0; pIdx < 4; pIdx++) {
    const side = pIdx < 2 ? -2.2 : 2.2;
    const lat = (pIdx % 2 === 0 ? -1.8 : 1.8);
    const cosY = Math.cos(vbPhi);
    const sinY = Math.sin(vbPhi);
    registerHuman(WEDGE_IDX, {
      variant: 'default',
      activity: 'volleyball',
      x: vbPos.x + lat * cosY + side * sinY,
      z: vbPos.z - lat * sinY + side * cosY,
      y: vbY,
      baseYaw: vbPhi + (pIdx < 2 ? 0 : Math.PI),
      colorPrimary: pIdx < 2 ? 0xf2c228 : 0x2678b8,
      phase: pIdx * 1.3,
    });
  }

  // Beachgoers & promenade walkers
  scatterCrowd(WEDGE_IDX, bayRStart(-0.18) + 68, -0.18, 85, 60, {
    activity: 'mixed',
    variants: ['tourist', 'default'],
    walkRadius: 9,
  }, 4401);
  scatterCrowd(WEDGE_IDX, bayRStart(-0.08) + 90, -0.08, 65, 45, {
    activity: 'mixed',
    variants: ['tourist', 'default'],
    walkRadius: 5,
  }, 4402);

  // 6. Surfers riding rolling surf waves + surfboard wake sources!
  const sx = -Math.sin(surfAngle);
  const sz = Math.cos(surfAngle);
  const surferStates = [];
  const boardMat = new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.28 });

  for (let s = 0; s < 6; s++) {
    const phiS = -0.34 + s * 0.068;
    const rStart = bayRStart(phiS) + 165;
    const rEnd = bayRStart(phiS) + 115;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 2.2), boardMat);
    board.castShadow = true;
    wedgeGroup.add(board);

    const period = 14 + (s % 3) * 2;
    const phase = s * 2.4;
    const makeSurfPath = (idx) => (t) => {
      const cyc = (((t + phase) / period) % 1 + 1) % 1;
      // Ride wave smoothly inward, paddle back in low crouch
      const rCur = cyc < 0.55
        ? rStart - (rStart - rEnd) * (cyc / 0.55)
        : rEnd + (rStart - rEnd) * ((cyc - 0.55) / 0.45);
      const pt = polarToLocal(rCur, phiS);
      const bedDepth = Math.max(0, -getRenderedMeshHeight(WEDGE_IDX, pt.x, pt.z));
      const surfMask = Math.min(1.0, bedDepth / 2.2);
      const wy = evalWaveOffset(pt.x, pt.z, t, 0.42, sx, sz, 0.65 * surfMask);
      const yaw = cyc < 0.55 ? phiS + Math.PI : phiS;
      board.position.set(pt.x, wy + 0.05, pt.z);
      board.rotation.y = yaw;
      surferStates[idx] = { x: pt.x, z: pt.z, vx: -Math.sin(yaw) * 4, vz: -Math.cos(yaw) * 4, radius: 1.4, intensity: 0.85 };
      return { x: pt.x, z: pt.z, y: wy + 0.08, yaw };
    };

    registerHuman(WEDGE_IDX, {
      variant: 'default',
      activity: 'surf_crouch',
      pathFn: makeSurfPath(s),
      colorPrimary: s % 2 === 0 ? 0x1888c8 : 0xe84828,
      colorSecondary: 0x1a1e24,
    });
  }
  registerWakeSource(WEDGE_IDX, () => surferStates);
}

export function buildBrazil(wedgeGroup, _csm = null) {
  setCountryWedgeGroup(WEDGE_IDX, wedgeGroup);

  // 1. Corcovado + Christ the Redeemer + Tourists at feet
  _buildChristTheRedeemer(wedgeGroup);

  // 2. Sugarloaf + Morro da Urca + Steel Cables + 2 Opposing Cable Cars w/ Passengers
  _buildSugarloafCableway(wedgeGroup);

  // 3. Favela Clusters + Laundry Lines + Water Tanks + Rooftop Football Pitch
  _buildFavelaAndFootball(wedgeGroup);

  // 4. Copacabana Bay, Wave-Mosaic Promenade, High-Rises, Buses, Beach & Aquarium Cross-Section
  _buildCopacabana(wedgeGroup);

  // 5. Dense Atlantic Rainforest + Toucans & Macaws
  registerGrassZone(WEDGE_IDX, 'lush', 280, 1740, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE, 0.9);

  const isRainforest = (r, phi) => {
    const inFavela = r > 1110 && r < 1465 && phi > -0.29 && phi < -0.01;
    const inCopa = r > bayRStart(phi) + 12 && phi < 0.095;
    const onCorcovadoTop = Math.hypot(r - 1420, (phi - 0.14) * 1420) < 28;
    const onSugarloafTop = Math.hypot(r - 1780, (phi + 0.06) * 1780) < 35;
    const onUrcaTop = Math.hypot(r - 1660, (phi + 0.14) * 1660) < 30;
    return !inFavela && !inCopa && !onCorcovadoTop && !onSugarloafTop && !onUrcaTop;
  };

  scatterFloraBelt(WEDGE_IDX, 'rainforest_broadleaf', 380, 1860, -0.37, 0.37, 2600, [0.85, 1.45], 4501, {
    maxSlope: 0.36,
    filterFn: isRainforest,
  });
  scatterFloraBelt(WEDGE_IDX, 'rainforest_palm', 420, 1840, -0.37, 0.37, 1300, [0.8, 1.3], 4502, {
    maxSlope: 0.36,
    filterFn: isRainforest,
  });
  scatterFloraBelt(WEDGE_IDX, 'shrub', 380, 1850, -0.37, 0.37, 1700, [0.75, 1.35], 4503, {
    maxSlope: 0.38,
    filterFn: isRainforest,
  });

  // Toucans & Macaws circling in the Atlantic rainforest canopy
  for (let b = 0; b < 14; b++) {
    const rC = 720 + (b % 4) * 185;
    const phiC = -0.22 + (Math.floor(b / 4) * 0.16);
    const loop = makeClosedLoopPath(WEDGE_IDX, [
      { r: rC, phi: phiC },
      { r: rC + 45, phi: phiC + 0.04 },
      { r: rC + 15, phi: phiC + 0.08 },
      { r: rC - 35, phi: phiC + 0.03 },
    ], 18 + (b % 4) * 3, { yOffset: 16 + (b % 3) * 4, phase: b * 1.7 });

    registerAnimal(WEDGE_IDX, {
      species: b % 2 === 0 ? 'toucan' : 'macaw',
      pathFn: loop,
      scale: 1.45,
      speed: 1.0,
    });
  }

  registerLightsFromProps(WEDGE_IDX, 480);

  return { wedgeIdx: WEDGE_IDX, name: 'Brazil' };
}
