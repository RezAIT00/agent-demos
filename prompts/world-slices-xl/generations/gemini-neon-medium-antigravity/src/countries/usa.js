import * as THREE from 'three';
import {
  WEDGE_HALF_ANGLE,
  polarToLocal,
  localToPolar,
  clampToWedge,
  registerCollider,
} from '../core/coords.js';
import { createPRNG, hash2 } from '../core/prng.js';
import { getMaterialTextures } from '../core/textures.js';
import {
  evalCountryDetailAnalytical,
  getRenderedMeshHeight,
} from '../terrain/heightfield.js';
import { registerCutFaceAlcove } from '../terrain/cutfaces.js';
import {
  registerWaterBody,
  registerWaterfall,
  registerWakeSource,
} from '../water/water.js';
import { registerLocalLight } from '../lighting/environment.js';
import { registerFlora, registerGrassZone } from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import { registerAnimal } from '../actors/animals.js';
import { registerVehicle, getActiveWakeSources } from '../actors/vehicles.js';
import {
  buildWatchtower,
  buildLodge,
  buildCanyonCamp,
  buildViewingTelescope,
} from '../props/buildings.js';

const WEDGE_USA = 4;

function canyonAxisPhi(r) {
  return 0.02 + 0.045 * Math.sin(r * 0.0038) + 0.022 * Math.cos(r * 0.0082);
}

function pbrMat(name, rx = 1, ry = 1) {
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
    roughness: 0.88,
    metalness: 0.03,
  });
}

function evalPolyline(pts, u) {
  const n = pts.length - 1;
  const f = Math.max(0, Math.min(n - 1e-6, u * n));
  const i = Math.floor(f);
  const t = f - i;
  const a = pts[i];
  const b = pts[i + 1];
  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  return { x, z };
}

function addRimOverlookRailings(wedgeGroup, r, phiStart, phiEnd, postsCount = 9) {
  const woodMat = pbrMat('timber_dark', 1, 1);
  const group = new THREE.Group();
  group.name = `usa_rim_railing_${Math.round(r)}`;

  const postGeom = new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6);
  const pts = [];
  for (let i = 0; i <= postsCount; i++) {
    const phi = phiStart + ((phiEnd - phiStart) * i) / postsCount;
    const p = polarToLocal(r, phi);
    const y = getRenderedMeshHeight(WEDGE_USA, p.x, p.z);
    pts.push(new THREE.Vector3(p.x, y, p.z));

    const post = new THREE.Mesh(postGeom, woodMat);
    post.position.set(p.x, y + 0.55, p.z);
    post.castShadow = true;
    group.add(post);
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    for (const hOff of [0.55, 1.05]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, len), woodMat);
      rail.position.set(mid.x, mid.y + hOff, mid.z);
      rail.lookAt(b.x, b.y + hOff, b.z);
      rail.castShadow = true;
      group.add(rail);
    }
  }

  wedgeGroup.add(group);
}

function buildRimLodgeCarPark(wedgeGroup, centerR, centerPhi) {
  const center = polarToLocal(centerR, centerPhi);
  const cy = getRenderedMeshHeight(WEDGE_USA, center.x, center.z);
  const roadMat = pbrMat('concrete_road', 3, 2);
  const curbMat = pbrMat('rock_limestone', 2, 1);

  const group = new THREE.Group();
  group.name = 'usa_lodge_carpark';
  group.position.set(center.x, cy + 0.08, center.z);
  group.rotation.y = -centerPhi + 0.25;

  const apron = new THREE.Mesh(new THREE.BoxGeometry(34, 0.65, 22), roadMat);
  apron.position.set(0, -0.22, 0);
  apron.receiveShadow = true;
  group.add(apron);

  for (const sz of [-11.1, 11.1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(34.4, 0.35, 0.45), curbMat);
    curb.position.set(0, 0.12, sz);
    group.add(curb);
  }

  // Painted parking bay stripes
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xebd99b, roughness: 0.75 });
  for (let i = -3; i <= 3; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 5.2), stripeMat);
    line.position.set(i * 4.2, 0.12, -5.5);
    group.add(line);
  }

  wedgeGroup.add(group);
}

function buildFossilSecretChamber(wedgeGroup) {
  // Cut face buried secret at CW face (phi = +pi/8), r = 1480, y = -45 m
  const rCenter = 1480;
  const yCenter = -45;
  const width = 28;
  const height = 20;
  const depth = 16;

  registerCutFaceAlcove({
    wedgeIdx: WEDGE_USA,
    face: 'cw',
    rCenter,
    yCenter,
    width,
    height,
    depth,
  });

  const phi = WEDGE_HALF_ANGLE;
  const facePt = polarToLocal(rCenter, phi);
  // Outward normal of CW face
  const outX = Math.cos(phi);
  const outZ = Math.sin(phi);
  // Tangent along increasing r
  const tanX = Math.sin(phi);
  const tanZ = -Math.cos(phi);

  const chamber = new THREE.Group();
  chamber.name = 'usa_fossil_chamber';
  // Center inside the alcove recess
  const inset = depth * 0.52;
  chamber.position.set(facePt.x - outX * inset, yCenter - height * 0.5, facePt.z - outZ * inset);
  // Local +Z faces outward toward the gap (+outX, +outZ), +X runs along +r
  chamber.rotation.y = Math.atan2(outX, outZ);

  const limeMat = pbrMat('rock_limestone', 2, 2);
  const redMat = pbrMat('rock_red_canyon', 2, 2);
  const sandMat = pbrMat('rock_sandstone', 2, 1);
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc4,
    roughness: 0.62,
    metalness: 0.04,
  });
  const ammoniteMat = new THREE.MeshStandardMaterial({
    color: 0xcfa96e,
    roughness: 0.45,
    metalness: 0.12,
  });
  const crinoidMat = new THREE.MeshStandardMaterial({
    color: 0xd9cbb0,
    roughness: 0.7,
    metalness: 0.05,
  });

  // Back limestone fossil matrix wall & stepped geological shelf inside chamber
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width - 2.5, height * 0.72, 2.4), limeMat);
  slab.position.set(0, height * 0.36, -depth * 0.32);
  slab.receiveShadow = true;
  chamber.add(slab);

  // Explicit visible strata ledges framing the chamber (Kaibab -> Coconino -> Redwall -> Vishnu Schist base)
  const bandSpecs = [
    { y: 1.5, h: 2.8, mat: pbrMat('rock_basalt', 2, 1) }, // dark Vishnu schist base
    { y: 4.5, h: 3.2, mat: redMat }, // Redwall cliff shelf
    { y: 8.2, h: 2.6, mat: sandMat }, // Coconino sandstone
    { y: 12.0, h: 3.5, mat: limeMat }, // Kaibab fossil limestone
  ];
  for (let b = 0; b < bandSpecs.length; b++) {
    const bs = bandSpecs[b];
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(width - 1.8, bs.h, 3.2), bs.mat);
    ledge.position.set(0, bs.y, -depth * 0.25);
    chamber.add(ledge);
  }

  // 3D Spiral Ammonites embedded in the pale Kaibab limestone wall
  const ammOffsets = [
    { x: -7.5, y: 11.4, z: -depth * 0.14, scale: 1.35, rotZ: 0.2 },
    { x: -4.2, y: 13.0, z: -depth * 0.14, scale: 0.92, rotZ: -0.6 },
    { x: 7.8, y: 11.8, z: -depth * 0.14, scale: 1.15, rotZ: 0.9 },
    { x: 5.2, y: 9.2, z: -depth * 0.14, scale: 0.78, rotZ: -0.3 },
  ];
  for (let a = 0; a < ammOffsets.length; a++) {
    const ao = ammOffsets[a];
    const spiralPts = [];
    const turns = 2.6;
    const steps = 42;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const ang = u * Math.PI * 2 * turns;
      const rad = 0.14 + u * u * 1.15;
      spiralPts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad, u * 0.22));
    }
    const curve = new THREE.CatmullRomCurve3(spiralPts);
    const tube = new THREE.TubeGeometry(curve, 36, 0.22, 8, false);
    const mesh = new THREE.Mesh(tube, ammoniteMat);
    mesh.position.set(ao.x, ao.y, ao.z);
    mesh.rotation.z = ao.rotZ;
    mesh.scale.setScalar(ao.scale);
    mesh.castShadow = true;
    chamber.add(mesh);

    // Rib rings along outer whorl
    for (let r = 0; r < 10; r++) {
      const ang = (r / 10) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 5, 8), ammoniteMat);
      rib.position.set(
        ao.x + Math.cos(ang) * 0.92 * ao.scale,
        ao.y + Math.sin(ang) * 0.92 * ao.scale,
        ao.z + 0.14 * ao.scale
      );
      rib.rotation.z = ang;
      rib.scale.setScalar(ao.scale);
      chamber.add(rib);
    }
  }

  // Crinoid fossil stems & feathery calyx crowns
  for (let c = 0; c < 6; c++) {
    const cx = -9.5 + c * 3.8;
    const cy = 9.5 + (c % 2) * 1.4;
    const stemGroup = new THREE.Group();
    stemGroup.position.set(cx, cy, -depth * 0.12);
    stemGroup.rotation.z = (c % 2 === 0 ? 1 : -1) * 0.22;

    for (let seg = 0; seg < 7; seg++) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 7), crinoidMat);
      disc.position.set(Math.sin(seg * 0.4) * 0.12, seg * 0.28, 0);
      stemGroup.add(disc);
    }
    for (let arm = 0; arm < 5; arm++) {
      const armMesh = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.95, 4), crinoidMat);
      armMesh.position.set((arm - 2) * 0.14, 2.15, 0);
      armMesh.rotation.z = -(arm - 2) * 0.18;
      stemGroup.add(armMesh);
    }
    chamber.add(stemGroup);
  }

  // Embedded prehistoric skeleton in central pale limestone matrix
  const skel = new THREE.Group();
  skel.position.set(0.4, 11.4, -depth * 0.1);
  skel.rotation.z = -0.14;

  // Skull + jaw + eye socket
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.78, 9, 7), boneMat);
  skull.scale.set(1.55, 0.95, 0.72);
  skull.position.set(3.2, 0.35, 0.12);
  skel.add(skull);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 0.55), boneMat);
  jaw.position.set(3.45, -0.25, 0.12);
  jaw.rotation.z = -0.18;
  skel.add(jaw);

  // Articulated spine vertebrae (20 segments curving into tail)
  for (let v = 0; v < 20; v++) {
    const vx = 2.1 - v * 0.42;
    const vy = Math.sin(v * 0.28) * 0.42;
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.32, 6), boneMat);
    vert.rotation.z = Math.PI / 2;
    vert.position.set(vx, vy, 0.1);
    skel.add(vert);

    // Curved rib pairs along thoracic section
    if (v >= 2 && v <= 10) {
      const ribLen = 1.35 - Math.abs(v - 6) * 0.12;
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(ribLen * 0.55, 0.065, 5, 10, Math.PI * 0.78),
          boneMat
        );
        rib.position.set(vx, vy - 0.18, 0.08);
        rib.rotation.y = side * 0.35;
        rib.rotation.z = side > 0 ? 0.3 : Math.PI - 0.3;
        skel.add(rib);
      }
    }
  }
  // Pelvis & limb bones
  for (const lx of [1.1, -2.5]) {
    const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.5, 6), boneMat);
    femur.position.set(lx, -0.85, 0.14);
    femur.rotation.z = lx > 0 ? -0.35 : 0.4;
    skel.add(femur);
    const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6), boneMat);
    tibia.position.set(lx - 0.35, -1.9, 0.14);
    tibia.rotation.z = 0.25;
    skel.add(tibia);
  }
  chamber.add(skel);

  // Warm museum spotlight revealing the fossil strata inside the cut-face alcove
  const lightA = new THREE.PointLight(0xffcf8a, 24, 58, 1.4);
  lightA.position.set(0, height * 0.72, depth * 0.28);
  chamber.add(lightA);
  registerLocalLight(WEDGE_USA, lightA, 420);

  const lightB = new THREE.PointLight(0xffa458, 16, 42, 1.5);
  lightB.position.set(-tanX * 0.1, 5.5, depth * 0.22);
  chamber.add(lightB);
  registerLocalLight(WEDGE_USA, lightB, 360);

  wedgeGroup.add(chamber);
}

export function buildUSA(wedgeGroup, _csm) {
  const rng = createPRNG(40404);

  // 1. Colorado River + Rim Waterfall + Rapid Boulders
  registerWaterBody(WEDGE_USA, {
    id: 'colorado_river',
    type: 'river',
    rMin: 560,
    rMax: 2200,
    pathFn: canyonAxisPhi,
    halfWidthFn: () => 36,
    yLevel: 15.0,
    colorShallow: 0x3b856b,
    colorDeep: 0x164c40,
    turbidity: 0.26,
    waveAmp: 0.28,
    flowDir: { x: 0, z: -1 },
  });

  const rimPhi = canyonAxisPhi(2200);
  registerWaterfall(WEDGE_USA, {
    r: 2200,
    phi: rimPhi,
    topY: 15.0,
    bottomY: -220,
    width: 44,
    directionPhi: rimPhi,
    arcOut: 24,
    mistDensity: 1.15,
  });

  // River-bend boulders & whitewater rapid foam points
  const redRockMat = pbrMat('rock_red_canyon', 2, 2);
  const sandstoneMat = pbrMat('rock_sandstone', 2, 2);
  const boulderGroup = new THREE.Group();
  boulderGroup.name = 'usa_canyon_boulders';
  const rapidPoints = [];

  const rapidRadii = [655, 890, 1140, 1390, 1640, 1890, 2145];
  for (let i = 0; i < rapidRadii.length; i++) {
    const rr = rapidRadii[i];
    const pC = canyonAxisPhi(rr);
    const side = i % 2 === 0 ? 1 : -1;
    const isOccludingBend = i === 0 || i === rapidRadii.length - 1;
    const offsetPhi = (isOccludingBend ? 0.0 : side * 0.008);
    const pos = polarToLocal(rr, pC + offsetPhi);
    const sc = isOccludingBend ? 12.5 : 3.2 + rng() * 2.5;

    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 1), i % 2 === 0 ? redRockMat : sandstoneMat);
    rock.scale.set(1.3, isOccludingBend ? 1.55 : 0.72, 1.15);
    rock.position.set(pos.x, isOccludingBend ? 18.0 : 14.5, pos.z);
    rock.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
    rock.castShadow = true;
    rock.receiveShadow = true;
    boulderGroup.add(rock);

    if (!isOccludingBend) {
      rapidPoints.push({ x: pos.x, z: pos.z, radius: sc * 1.4 });
    }
  }
  wedgeGroup.add(boulderGroup);

  // 2. Inflatable Rafts with Helmeted Paddlers
  const raftStarts = [0.08, 0.34, 0.60, 0.85];
  for (let i = 0; i < raftStarts.length; i++) {
    const phase = raftStarts[i];
    registerVehicle(WEDGE_USA, {
      type: 'raft',
      phase,
      scale: 1.0,
      pathFn: (t) => {
        const u = (phase + t * 0.011) % 1.0;
        // Runs from behind entry boulder (655) to behind exit boulder (2145)
        const r = 655 + u * (2145 - 655);
        const phi = canyonAxisPhi(r) + Math.sin(u * 18.0 + i) * 0.005;
        const p = polarToLocal(r, phi);
        const rNext = r + 4.0;
        const pNext = polarToLocal(rNext, canyonAxisPhi(rNext) + Math.sin((u + 0.003) * 18.0 + i) * 0.005);
        return {
          x: p.x,
          z: p.z,
          yaw: Math.atan2(pNext.x - p.x, pNext.z - p.z),
        };
      },
    });
  }

  registerWakeSource(WEDGE_USA, (t) => {
    const out = [];
    const boatWakes = getActiveWakeSources(WEDGE_USA, t);
    for (let i = 0; i < boatWakes.length && out.length < 10; i++) {
      out.push({
        x: boatWakes[i].x,
        z: boatWakes[i].z,
        vx: boatWakes[i].vx,
        vz: boatWakes[i].vz,
        radius: boatWakes[i].radius,
        intensity: boatWakes[i].strength ?? 0.85,
      });
    }
    for (let i = 0; i < rapidPoints.length && out.length < 15; i++) {
      const rp = rapidPoints[i];
      out.push({
        x: rp.x,
        z: rp.z,
        vx: 0,
        vz: 0,
        radius: rp.radius,
        intensity: 0.72 + 0.2 * Math.sin(t * 2.4 + i),
      });
    }
    return out;
  });

  // 3. River Camp with Tents on Sandbar (r = 1320, phi = +0.02)
  const campPos = polarToLocal(1320, 0.02);
  buildCanyonCamp(WEDGE_USA, {
    x: campPos.x,
    z: campPos.z,
    yaw: -0.6,
    addLight: true,
  });
  for (let c = 0; c < 4; c++) {
    const ang = (c / 4) * Math.PI * 2 + 0.4;
    const cx = campPos.x + Math.cos(ang) * 2.8;
    const cz = campPos.z + Math.sin(ang) * 2.8;
    registerHuman(WEDGE_USA, {
      variant: c % 2 === 0 ? 'helmet' : 'backpack',
      activity: 'stand_chat',
      x: cx,
      z: cz,
      baseYaw: Math.atan2(campPos.x - cx, campPos.z - cz),
    });
  }

  // 4. Desert View Stone Watchtower (r = 1680, phi = -0.17) & Rim Overlook Railings + Telescopes
  const wtPos = polarToLocal(1680, -0.17);
  buildWatchtower(WEDGE_USA, {
    x: wtPos.x,
    z: wtPos.z,
    yaw: 0.55,
  });
  // Warm interior lantern inside watchtower upper observation deck
  const wtY = getRenderedMeshHeight(WEDGE_USA, wtPos.x, wtPos.z);
  const wtLight = new THREE.PointLight(0xffb562, 16, 42, 1.5);
  wtLight.position.set(wtPos.x, wtY + 17.6, wtPos.z);
  wedgeGroup.add(wtLight);
  registerLocalLight(WEDGE_USA, wtLight, 420);

  // West Rim overlook railing & telescopes near Watchtower
  addRimOverlookRailings(wedgeGroup, 1665, -0.185, -0.142, 10);
  const westTelePhis = [-0.175, -0.155];
  for (let i = 0; i < westTelePhis.length; i++) {
    const tp = polarToLocal(1663, westTelePhis[i]);
    buildViewingTelescope(WEDGE_USA, {
      x: tp.x,
      z: tp.z,
      yaw: Math.PI * 0.5 - westTelePhis[i],
    });
    registerHuman(WEDGE_USA, {
      variant: 'tourist',
      activity: 'stand_chat',
      x: tp.x - 0.85,
      z: tp.z + 0.35,
      baseYaw: Math.PI * 0.5 - westTelePhis[i],
    });
  }

  // East Rim overlook railing & telescopes near Lodge
  addRimOverlookRailings(wedgeGroup, 1545, 0.125, 0.168, 10);
  const eastTelePhis = [0.138, 0.156];
  for (let i = 0; i < eastTelePhis.length; i++) {
    const tp = polarToLocal(1543, eastTelePhis[i]);
    buildViewingTelescope(WEDGE_USA, {
      x: tp.x,
      z: tp.z,
      yaw: -Math.PI * 0.5 - eastTelePhis[i],
    });
    registerHuman(WEDGE_USA, {
      variant: 'tourist',
      activity: 'stand_chat',
      x: tp.x + 0.85,
      z: tp.z + 0.35,
      baseYaw: -Math.PI * 0.5 - eastTelePhis[i],
    });
  }

  // 5. Rim Lodge (r = 1520, phi = +0.18) with Cars & RV in Car Park
  const lodgePos = polarToLocal(1525, 0.195);
  buildLodge(WEDGE_USA, {
    x: lodgePos.x,
    z: lodgePos.z,
    yaw: -Math.PI * 0.5 - 0.15,
  });
  buildRimLodgeCarPark(wedgeGroup, 1508, 0.172);

  // Parked & looping cars + RV in Lodge car park
  const parkSpots = [
    { type: 'rv', r: 1503, phi: 0.168, yaw: 0.22, color: 0xf4eee2 },
    { type: 'car', r: 1508, phi: 0.174, yaw: 0.22, color: 0x3b6388 },
    { type: 'car', r: 1513, phi: 0.179, yaw: 0.22, color: 0xb43c2c },
    { type: 'camper_van', r: 1517, phi: 0.167, yaw: -1.35, color: 0xe2d8c2 },
  ];
  for (const ps of parkSpots) {
    const pp = polarToLocal(ps.r, ps.phi);
    registerVehicle(WEDGE_USA, {
      type: ps.type,
      x: pp.x,
      z: pp.z,
      yaw: ps.yaw,
      color: ps.color,
    });
  }
  // Rim road car cruising smoothly behind the lodge/car park loop
  registerVehicle(WEDGE_USA, {
    type: 'car',
    color: 0x4b7454,
    pathFn: (t) => {
      const ang = t * 0.16;
      const r = 1508 + Math.sin(ang) * 10;
      const phi = 0.176 + Math.cos(ang) * 0.014;
      const p = polarToLocal(r, phi);
      return { x: p.x, z: p.z };
    },
  });

  // Lodge tourists chatting
  for (let i = 0; i < 6; i++) {
    const p = polarToLocal(1520 + (i - 2.5) * 2.6, 0.184 + (i % 2) * 0.005);
    registerHuman(WEDGE_USA, {
      variant: i % 2 === 0 ? 'tourist' : 'backpack',
      activity: i % 3 === 0 ? 'walk' : 'stand_chat',
      x: p.x,
      z: p.z,
      baseYaw: i * 1.1,
    });
  }

  // 6. Switchback Trail Descending Canyon Wall + Hikers with Packs & Mule Train
  const switchbackPolar = [
    { r: 1542, phi: 0.145 },
    { r: 1512, phi: 0.125 },
    { r: 1472, phi: 0.138 },
    { r: 1445, phi: 0.105 },
    { r: 1412, phi: 0.118 },
    { r: 1388, phi: 0.082 },
    { r: 1364, phi: 0.095 },
    { r: 1344, phi: 0.056 },
    { r: 1332, phi: 0.028 },
  ];
  const trailPts = switchbackPolar.map((pt) => polarToLocal(pt.r, pt.phi));

  // Visible dusty trail stepping stones & timber edge markers along switchbacks
  const trailGroup = new THREE.Group();
  trailGroup.name = 'usa_switchback_trail';
  const trailPadGeom = new THREE.CylinderGeometry(1.15, 1.35, 0.24, 7);
  const trailPostGeom = new THREE.CylinderGeometry(0.06, 0.07, 0.75, 5);
  const woodMat = pbrMat('timber_dark', 1, 1);

  for (let s = 0; s <= 90; s++) {
    const u = s / 90;
    const pt = evalPolyline(trailPts, u);
    const y = getRenderedMeshHeight(WEDGE_USA, pt.x, pt.z);
    const pad = new THREE.Mesh(trailPadGeom, sandstoneMat);
    pad.position.set(pt.x, y + 0.04, pt.z);
    pad.rotation.y = s * 0.7;
    pad.receiveShadow = true;
    trailGroup.add(pad);
    if (s % 5 === 0) {
      const marker = new THREE.Mesh(trailPostGeom, woodMat);
      marker.position.set(pt.x + 1.1, y + 0.35, pt.z);
      trailGroup.add(marker);
    }
  }
  wedgeGroup.add(trailGroup);

  // Mule train (6 donkeys in single file following switchbacks smoothly up and down)
  for (let m = 0; m < 6; m++) {
    const lag = m * 2.1;
    registerAnimal(WEDGE_USA, {
      species: 'donkey',
      speed: 0.85,
      phase: m * 0.7,
      scale: 1.0,
      pathFn: (t) => {
        const cycle = ((t - lag) * 0.022) % 2.0;
        const norm = cycle < 0 ? cycle + 2.0 : cycle;
        const u = norm <= 1.0 ? norm : 2.0 - norm;
        const clampedU = Math.max(0.02, Math.min(0.98, u));
        return evalPolyline(trailPts, clampedU);
      },
    });
  }
  // Trail wrangler leading the mule train
  registerHuman(WEDGE_USA, {
    variant: 'tourist',
    activity: 'walk',
    speed: 0.85,
    pathFn: (t) => {
      const cycle = ((t + 2.2) * 0.022) % 2.0;
      const u = cycle <= 1.0 ? cycle : 2.0 - cycle;
      return evalPolyline(trailPts, Math.max(0.02, Math.min(0.98, u)));
    },
  });

  // Hikers with backpacks along the switchback trail
  for (let h = 0; h < 8; h++) {
    const startU = 0.08 + h * 0.11;
    registerHuman(WEDGE_USA, {
      variant: 'backpack',
      activity: 'walk',
      speed: 0.82,
      phase: h * 0.9,
      pathFn: (t) => {
        const cycle = (startU + t * 0.016) % 2.0;
        const u = cycle <= 1.0 ? cycle : 2.0 - cycle;
        return evalPolyline(trailPts, Math.max(0.03, Math.min(0.97, u)));
      },
    });
  }

  // 7. Rim Junipers, Pines, Canyon Shrubs & Grass Zones
  registerGrassZone(WEDGE_USA, 'spinifex', 460, 2170, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE, 0.55);

  let floraCount = 0;
  let attempts = 0;
  while (floraCount < 1400 && attempts < 1400 * 6) {
    attempts++;
    const r = 480 + rng() * 1690;
    const phi = (-WEDGE_HALF_ANGLE + 0.008) + rng() * (WEDGE_HALF_ANGLE * 2 - 0.016);
    const pt = polarToLocal(r, phi);
    const { h, waterY } = evalCountryDetailAnalytical(WEDGE_USA, r, phi);
    if (waterY !== null) continue;

    // Keep clear of lodge car park & watchtower pad
    if (Math.hypot(pt.x - wtPos.x, pt.z - wtPos.z) < 16) continue;
    if (Math.hypot(pt.x - lodgePos.x, pt.z - lodgePos.z) < 26) continue;

    if (h > 195) {
      // Kaibab rim plateau: juniper & occasional rim pine_cedar
      const sp = rng() < 0.78 ? 'juniper' : 'pine_cedar';
      const sc = sp === 'juniper' ? 0.75 + rng() * 0.75 : 0.7 + rng() * 0.55;
      registerFlora(WEDGE_USA, sp, pt.x, pt.z, sc, rng() * Math.PI * 2);
      floraCount++;
    } else if (h > 85 && h < 118 && rng() < 0.35) {
      // Tonto terrace bench: desert scrub & spinifex
      registerFlora(WEDGE_USA, rng() < 0.5 ? 'spinifex' : 'shrub', pt.x, pt.z, 0.7 + rng() * 0.6, rng() * Math.PI * 2);
      floraCount++;
    } else if (h > 16 && h < 40 && rng() < 0.3) {
      // Inner canyon floor cottonwood/shrubs
      registerFlora(WEDGE_USA, 'shrub', pt.x, pt.z, 0.8 + rng() * 0.6, rng() * Math.PI * 2);
      floraCount++;
    }
  }

  // Rim rock outcrops near overlook points & buttes
  const outcropGroup = new THREE.Group();
  outcropGroup.name = 'usa_rim_outcrops';
  const outcropSites = [
    { r: 1645, phi: -0.155 },
    { r: 1715, phi: -0.19 },
    { r: 1565, phi: 0.165 },
    { r: 1470, phi: 0.19 },
    { r: 1180, phi: -0.09 },
    { r: 1680, phi: 0.11 },
  ];
  for (let i = 0; i < outcropSites.length; i++) {
    const os = outcropSites[i];
    const op = polarToLocal(os.r, os.phi);
    const oy = getRenderedMeshHeight(WEDGE_USA, op.x, op.z);
    for (let k = 0; k < 3; k++) {
      const rx = op.x + (k - 1) * 3.5;
      const rz = op.z + (k % 2) * 2.4;
      const ry = getRenderedMeshHeight(WEDGE_USA, rx, rz);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 + k * 0.6, 0), k % 2 === 0 ? redRockMat : sandstoneMat);
      rock.scale.set(1.4, 0.72, 1.1);
      rock.position.set(rx, ry + 0.4, rz);
      rock.rotation.y = i + k * 1.1;
      rock.castShadow = true;
      rock.receiveShadow = true;
      outcropGroup.add(rock);

      // Lizard basking on sunny rocks
      registerAnimal(WEDGE_USA, {
        species: 'lizard',
        x: rx + 0.4,
        y: ry + 1.05,
        z: rz + 0.2,
        scale: 1.35,
        speed: 0.6,
        baseYaw: hash2(i, k, 505) * Math.PI * 2,
      });
    }
  }
  wedgeGroup.add(outcropGroup);

  // Ravens perched & fluttering on rim rocks / watchtower parapet
  for (let r = 0; r < 10; r++) {
    const ang = (r / 10) * Math.PI * 2;
    const baseR = r < 5 ? 1675 : 1538;
    const basePhi = r < 5 ? -0.168 : 0.155;
    const bp = polarToLocal(baseR, basePhi);
    registerAnimal(WEDGE_USA, {
      species: 'raven',
      speed: 0.9,
      phase: r * 0.8,
      scale: 1.15,
      pathFn: (t) => {
        const a = ang + t * 0.42;
        const rad = 10 + (r % 3) * 4;
        const x = bp.x + Math.cos(a) * rad;
        const z = bp.z + Math.sin(a) * rad;
        const gy = getRenderedMeshHeight(WEDGE_USA, x, z);
        return { x, z, y: gy + 6 + Math.sin(t * 1.5 + r) * 2.5 };
      },
    });
  }

  // Condors circling gracefully high inside the Grand Canyon
  for (let c = 0; c < 6; c++) {
    const centerR = 1150 + c * 155;
    const centerPhi = canyonAxisPhi(centerR);
    const cp = polarToLocal(centerR, centerPhi);
    const orbitR = 70 + (c % 3) * 32;
    const altY = 145 + (c % 3) * 28;
    registerAnimal(WEDGE_USA, {
      species: 'condor',
      speed: 0.75,
      phase: c * 1.1,
      scale: 1.35,
      pathFn: (t) => {
        const a = t * 0.22 + c * 1.05;
        return {
          x: cp.x + Math.cos(a) * orbitR,
          z: cp.z + Math.sin(a) * orbitR,
          y: altY + Math.sin(t * 0.6 + c) * 8.0,
        };
      },
    });
  }

  // Register collider for canyon butte peaks so camera never clips
  for (const [br, bphi] of [[1180, -0.09], [1680, 0.11]]) {
    const bp = polarToLocal(br, bphi);
    registerCollider({
      wedgeIdx: WEDGE_USA,
      type: 'cylinder',
      center: { x: bp.x, y: 0, z: bp.z },
      radius: 46,
      height: 175,
      tag: 'usa_canyon_butte',
    });
  }

  // 8. Cut Face Buried Secret: Grand Canyon Strata & Prehistoric Fossils (phi = +pi/8, r = 1480, y = -45 m)
  buildFossilSecretChamber(wedgeGroup);

  // Guard unused import lint check
  void localToPolar;
  void clampToWedge;
}
