import * as THREE from 'three';
import {
  WEDGE_HALF_ANGLE,
  polarToLocal,
} from '../core/coords.js';
import { createPRNG } from '../core/prng.js';
import { getMaterialTextures } from '../core/textures.js';
import {
  evalCountryDetailAnalytical,
  getRenderedMeshHeight,
} from '../terrain/heightfield.js';
import { registerCutFaceAlcove } from '../terrain/cutfaces.js';
import {
  registerWaterBody,
  registerAquariumWall,
  registerWakeSource,
} from '../water/water.js';
import { registerLocalLight } from '../lighting/environment.js';
import { registerFlora, registerGrassZone } from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import { registerAnimal } from '../actors/animals.js';
import { registerVehicle } from '../actors/vehicles.js';
import {
  buildMaasaiKraal,
  buildTermiteMound,
} from '../props/buildings.js';

const WEDGE_KENYA = 7;

function maraCenterR(phi) {
  return 1560 + 58 * Math.sin(phi * 5.2) + 22 * Math.cos(phi * 9.0);
}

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
    roughness: 0.88,
    metalness: 0.03,
    ...extra,
  });
}

function buildAardvarkBurrowSecret(wedgeGroup) {
  // Cut face buried secret at CW face (phi = +pi/8), r = 1140, y = -28 m
  const rCenter = 1140;
  const yCenter = -28;
  const width = 22;
  const height = 16;
  const depth = 15;

  registerCutFaceAlcove({
    wedgeIdx: WEDGE_KENYA,
    face: 'cw',
    rCenter,
    yCenter,
    width,
    height,
    depth,
  });

  const phi = WEDGE_HALF_ANGLE;
  const facePt = polarToLocal(rCenter, phi);
  const outX = Math.cos(phi);
  const outZ = Math.sin(phi);

  const burrow = new THREE.Group();
  burrow.name = 'kenya_aardvark_burrow';
  const inset = depth * 0.52;
  burrow.position.set(facePt.x - outX * inset, yCenter - height * 0.5, facePt.z - outZ * inset);
  burrow.rotation.y = Math.atan2(outX, outZ);

  const lateriteMat = pbrMat('soil_laterite', 3, 2, { roughness: 0.92 });
  const basaltMat = pbrMat('rock_volcanic', 2, 2, { roughness: 0.9 });
  const rootMat = new THREE.MeshStandardMaterial({ color: 0x422a18, roughness: 0.92 });
  const darkTunnelMat = new THREE.MeshStandardMaterial({ color: 0x160e0a, roughness: 0.96 });

  // Lower volcanic bedrock shelf & red laterite chamber floor
  const rockBase = new THREE.Mesh(new THREE.BoxGeometry(width - 1.5, 2.4, depth - 1.5), basaltMat);
  rockBase.position.set(0, 1.0, 0);
  rockBase.receiveShadow = true;
  burrow.add(rockBase);

  const earthFloor = new THREE.Mesh(new THREE.BoxGeometry(width - 2.0, 0.8, depth - 2.0), lateriteMat);
  earthFloor.position.set(0, 2.3, 0);
  earthFloor.receiveShadow = true;
  burrow.add(earthFloor);

  // Sculpted red laterite earth walls & arched burrow tunnel curving into the hillside
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2 - k * 0.3, 1), lateriteMat);
      clod.scale.set(1.2, 1.4, 1.1);
      clod.position.set(sx * (7.5 - k * 0.8), 5.5 + k * 2.1, -depth * 0.15);
      burrow.add(clod);
    }
  }

  // Carved oval subterranean burrow tunnel curving back into the dark earth
  const tunnelArch = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 2.1, 8, 16, Math.PI),
    lateriteMat
  );
  tunnelArch.position.set(0.5, 2.7, -1.6);
  burrow.add(tunnelArch);

  const deepTunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 2.4, 8.5, 12),
    darkTunnelMat
  );
  deepTunnel.rotation.x = Math.PI / 2;
  deepTunnel.rotation.z = 0.25;
  deepTunnel.position.set(0.8, 4.4, -4.6);
  burrow.add(deepTunnel);

  // Excavated earth spoils mound near burrow entrance
  const spoils = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), lateriteMat);
  spoils.scale.set(1.6, 0.45, 1.1);
  spoils.position.set(-3.8, 2.8, 1.8);
  burrow.add(spoils);

  // Hanging acacia roots dangling from the burrow ceiling
  const rng = createPRNG(7099);
  for (let r = 0; r < 14; r++) {
    const rx = (rng() - 0.5) * 14.0;
    const rz = (rng() - 0.5) * 8.0;
    const len = 2.8 + rng() * 5.2;
    const pts = [
      new THREE.Vector3(rx, height - 0.2, rz),
      new THREE.Vector3(rx + (rng() - 0.5) * 0.8, height - len * 0.45, rz + (rng() - 0.5) * 0.6),
      new THREE.Vector3(rx + (rng() - 0.5) * 1.1, height - len, rz + (rng() - 0.5) * 0.8),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const rootGeom = new THREE.TubeGeometry(curve, 8, 0.08 + rng() * 0.09, 5, false);
    const rootMesh = new THREE.Mesh(rootGeom, rootMat);
    rootMesh.castShadow = true;
    burrow.add(rootMesh);
  }

  // Place Aardvark inside the subterranean burrow chamber (in wedge-local coords!)
  // Chamber floor surface is at yCenter - height*0.5 + 2.7 = -28 - 8 + 2.7 = -33.3 m
  const yawOut = Math.atan2(outX, outZ);
  const aaLocalX = facePt.x - outX * (inset + 0.5);
  const aaLocalZ = facePt.z - outZ * (inset + 0.5);
  registerAnimal(WEDGE_KENYA, {
    species: 'aardvark',
    x: aaLocalX,
    y: -33.3,
    z: aaLocalZ,
    scale: 1.45,
    speed: 0.2,
    baseYaw: yawOut - 0.35,
  });

  // Warm subterranean lantern light revealing the red earth walls, roots & aardvark
  const burrowLight = new THREE.PointLight(0xffb46b, 20, 46, 1.4);
  burrowLight.position.set(0, 7.2, 2.5);
  burrow.add(burrowLight);
  registerLocalLight(WEDGE_KENYA, burrowLight, 380);

  wedgeGroup.add(burrow);
}

export function buildKenya(wedgeGroup, _csm) {
  const rng = createPRNG(70707);

  // 1. Maasai Mara Golden Grasslands + Flat-Topped Acacias + Termite Mounds
  registerGrassZone(WEDGE_KENYA, 'savannah', 300, 2180, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE, 0.92);

  // Place a signature shade acacia near (1290, +0.02) for lions & cubs
  const lionShadePos = polarToLocal(1290, 0.02);
  registerFlora(WEDGE_KENYA, 'acacia', lionShadePos.x, lionShadePos.z, 1.35, 0.4);

  // Place a tall vulture-perch acacia near (1345, -0.22)
  const vultureTreePos = polarToLocal(1345, -0.22);
  registerFlora(WEDGE_KENYA, 'acacia', vultureTreePos.x, vultureTreePos.z, 1.45, 1.2);
  const vTreeY = getRenderedMeshHeight(WEDGE_KENYA, vultureTreePos.x, vultureTreePos.z);
  for (let v = 0; v < 4; v++) {
    const ang = (v / 4) * Math.PI * 2 + 0.4;
    registerAnimal(WEDGE_KENYA, {
      species: 'vulture',
      x: vultureTreePos.x + Math.cos(ang) * 3.8,
      y: vTreeY + 9.2 + (v % 2) * 0.4,
      z: vultureTreePos.z + Math.sin(ang) * 3.8,
      scale: 1.15,
      speed: 0.05,
      baseYaw: ang,
    });
  }
  // 2 vultures circling lazily above
  for (let v = 0; v < 2; v++) {
    registerAnimal(WEDGE_KENYA, {
      species: 'vulture',
      speed: 0.85,
      phase: v * 2.2,
      scale: 1.2,
      pathFn: (t) => {
        const a = t * 0.32 + v * 3.1;
        const x = vultureTreePos.x + Math.cos(a) * 28;
        const z = vultureTreePos.z + Math.sin(a) * 28;
        return { x, z, y: vTreeY + 34 + Math.sin(t * 0.8 + v) * 4 };
      },
    });
  }

  // Dense Maasai Mara acacias & riverbank thickets
  let acaciaCount = 0;
  let attempts = 0;
  while (acaciaCount < 320 && attempts < 2200) {
    attempts++;
    const r = 360 + rng() * 1790;
    const phi = (-WEDGE_HALF_ANGLE + 0.012) + rng() * (WEDGE_HALF_ANGLE * 2 - 0.024);
    const { waterY } = evalCountryDetailAnalytical(WEDGE_KENYA, r, phi);
    if (waterY !== null) continue;
    // Keep Maasai village clearing (960, -0.18) open
    const p = polarToLocal(r, phi);
    const mv = polarToLocal(960, -0.18);
    if (Math.hypot(p.x - mv.x, p.z - mv.z) < 44) continue;
    // Keep crossing lane open
    if (Math.abs(phi - 0.01) < 0.045 && Math.abs(r - maraCenterR(phi)) < 135) continue;

    const sp = rng() < 0.65 ? 'acacia' : 'shrub';
    registerFlora(WEDGE_KENYA, sp, p.x, p.z, 0.78 + rng() * 0.62, rng() * Math.PI * 2);
    acaciaCount++;
  }

  // Occluding riverbank acacia thickets at wildebeest crossing entry/exit (r = 1405 & r = 1725)
  for (const rEnd of [1405, 1725]) {
    for (let k = -2; k <= 2; k++) {
      const p = polarToLocal(rEnd, 0.01 + k * 0.018);
      registerFlora(WEDGE_KENYA, 'shrub', p.x, p.z, 1.35, k);
      registerFlora(WEDGE_KENYA, 'acacia', p.x, p.z, 1.1, k * 0.7);
    }
  }

  // Termite mounds
  for (let i = 0; i < 16; i++) {
    const r = 460 + rng() * 1580;
    const phi = -0.32 + rng() * 0.64;
    if (Math.abs(r - maraCenterR(phi)) < 110) continue;
    const p = polarToLocal(r, phi);
    const mv = polarToLocal(960, -0.18);
    if (Math.hypot(p.x - mv.x, p.z - mv.z) < 42) continue;
    buildTermiteMound(WEDGE_KENYA, {
      x: p.x,
      z: p.z,
      height: 2.5 + rng() * 1.9,
      yaw: rng() * Math.PI * 2,
    });
  }

  // 2. Mara River Crossing (r = 1380..1760, flush across phi = -pi/8..+pi/8)
  registerWaterBody(WEDGE_KENYA, {
    id: 'mara_river',
    type: 'river',
    rMin: 1380,
    rMax: 1760,
    phiMin: -WEDGE_HALF_ANGLE,
    phiMax: WEDGE_HALF_ANGLE,
    yLevel: 0.0,
    colorShallow: 0x8b6742,
    colorDeep: 0x4b3420,
    turbidity: 0.74,
    waveAmp: 0.16,
    flowDir: { x: 1, z: 0 },
  });

  // Aquarium river columns on BOTH radial cut faces (phi = -pi/8 & +pi/8)
  registerAquariumWall(WEDGE_KENYA, {
    face: 'ccw',
    rMin: 1475,
    rMax: 1695,
    waterY: 0.0,
    colorShallow: 0x946e48,
    colorDeep: 0x422d1a,
    waveAmp: 0.16,
    hasFish: true,
    fishCount: 16,
  });
  registerAquariumWall(WEDGE_KENYA, {
    face: 'cw',
    rMin: 1475,
    rMax: 1695,
    waterY: 0.0,
    colorShallow: 0x946e48,
    colorDeep: 0x422d1a,
    waveAmp: 0.16,
    hasFish: true,
    fishCount: 16,
  });

  // Wildebeest herd splashing across Mara River (near phi ~ -0.04..+0.06)
  const wildebeestList = [];
  for (let w = 0; w < 26; w++) {
    const phiLane = -0.045 + ((w % 7) / 6) * 0.095 + (Math.sin(w * 2.1) * 0.004);
    const phase = (w / 26);
    const evalWildebeest = (t) => {
      const u = (phase + t * 0.032) % 1.0;
      const r = 1405 + u * (1725 - 1405);
      const phi = phiLane + Math.sin(u * 12.0 + w) * 0.005;
      const p = polarToLocal(r, phi);
      return { x: p.x, z: p.z, r, phi };
    };
    wildebeestList.push({ evalWildebeest, w });
    registerAnimal(WEDGE_KENYA, {
      species: 'wildebeest',
      speed: 1.25,
      phase: w * 0.4,
      pathFn: (t) => {
        const pos = evalWildebeest(t);
        const gy = getRenderedMeshHeight(WEDGE_KENYA, pos.x, pos.z);
        return { x: pos.x, z: pos.z, y: Math.max(gy, -0.55) };
      },
    });
  }

  // Emit water splash wakes for wildebeest currently wading in the Mara River!
  registerWakeSource(WEDGE_KENYA, (t) => {
    const wakes = [];
    for (let i = 0; i < wildebeestList.length && wakes.length < 14; i++) {
      const pos = wildebeestList[i].evalWildebeest(t);
      const dRiv = Math.abs(pos.r - maraCenterR(pos.phi));
      if (dRiv < 54) {
        wakes.push({
          x: pos.x,
          z: pos.z,
          vx: 0,
          vz: 0,
          radius: 2.2,
          intensity: 0.85,
        });
      }
    }
    return wakes;
  });

  // Hippos semi-submerged in the Mara River pool (phi = -0.22..-0.14)
  for (let h = 0; h < 5; h++) {
    const hPhi = -0.24 + h * 0.025;
    const hR = maraCenterR(hPhi) + ((h % 2) - 0.5) * 14;
    const hp = polarToLocal(hR, hPhi);
    registerAnimal(WEDGE_KENYA, {
      species: 'hippo',
      speed: 0.15,
      phase: h * 1.4,
      pathFn: (t) => ({
        x: hp.x + Math.sin(t * 0.25 + h) * 1.4,
        z: hp.z + Math.cos(t * 0.2 + h) * 1.1,
        yaw: h * 1.3 + Math.sin(t * 0.18 + h) * 0.35,
      }),
    });
  }

  // Crocodiles waiting at Mara River bank near crossing (phi = +0.08..+0.13)
  for (let c = 0; c < 3; c++) {
    const cPhi = 0.082 + c * 0.022;
    const cR = maraCenterR(cPhi) - 36 + c * 4;
    const cp = polarToLocal(cR, cPhi);
    registerAnimal(WEDGE_KENYA, {
      species: 'crocodile',
      speed: 0.25,
      phase: c * 1.8,
      scale: 1.25,
      pathFn: (t) => ({
        x: cp.x + Math.sin(t * 0.18 + c) * 0.6,
        z: cp.z + Math.cos(t * 0.18 + c) * 0.6,
        yaw: Math.PI * 0.15 - cPhi,
      }),
    });
  }

  // 3. Elephants (3.0 m shoulder), Giraffes, Zebras, Lions & Lion Cubs
  // Elephants family herd
  for (let e = 0; e < 6; e++) {
    const er = 1190 + (e % 3) * 26;
    const ephi = 0.08 + Math.floor(e / 3) * 0.032;
    const ep = polarToLocal(er, ephi);
    registerAnimal(WEDGE_KENYA, {
      species: 'elephant',
      scale: e === 5 ? 0.65 : 1.0, // 1.0 = exact 3.0 m shoulder height!
      speed: 0.55,
      phase: e * 1.1,
      pathFn: (t) => {
        const a = t * 0.08 + e * 0.4;
        return {
          x: ep.x + Math.cos(a) * 16,
          z: ep.z + Math.sin(a) * 14,
        };
      },
    });
  }

  // Giraffes browsing acacias
  const giraffeSpots = [
    [1060, 0.19], [1095, 0.21], [1130, 0.17], [1860, -0.15],
    [1895, -0.12], [1930, -0.17], [1230, -0.26], [1270, -0.24],
  ];
  for (let g = 0; g < giraffeSpots.length; g++) {
    const [gr, gphi] = giraffeSpots[g];
    const gp = polarToLocal(gr, gphi);
    registerAnimal(WEDGE_KENYA, {
      species: 'giraffe',
      speed: 0.35,
      phase: g * 0.9,
      pathFn: (t) => {
        const a = t * 0.07 + g;
        return {
          x: gp.x + Math.sin(a) * 9,
          z: gp.z + Math.cos(a) * 9,
        };
      },
    });
  }

  // Zebras grazing & trotting
  for (let z = 0; z < 18; z++) {
    const zr = z < 10 ? 1240 + (z % 5) * 22 : 1850 + (z % 4) * 25;
    const zphi = z < 10 ? -0.12 + Math.floor(z / 5) * 0.035 : 0.10 + Math.floor((z - 10) / 4) * 0.04;
    const zp = polarToLocal(zr, zphi);
    registerAnimal(WEDGE_KENYA, {
      species: 'zebra',
      speed: 0.5,
      phase: z * 0.65,
      pathFn: (t) => {
        const a = t * 0.12 + z * 0.8;
        return {
          x: zp.x + Math.cos(a) * 14,
          z: zp.z + Math.sin(a) * 12,
        };
      },
    });
  }

  // Lions & Lion Cubs resting in shade of signature acacia at (1290, +0.02)
  for (let l = 0; l < 3; l++) {
    const ang = (l / 3) * Math.PI * 2;
    registerAnimal(WEDGE_KENYA, {
      species: 'lion',
      x: lionShadePos.x + Math.cos(ang) * 3.2,
      z: lionShadePos.z + Math.sin(ang) * 3.2,
      speed: 0.04,
      baseYaw: ang + 1.1,
    });
  }
  for (let lc = 0; lc < 4; lc++) {
    const ang = (lc / 4) * Math.PI * 2 + 0.5;
    registerAnimal(WEDGE_KENYA, {
      species: 'lion_cub',
      x: lionShadePos.x + Math.cos(ang) * 1.9,
      z: lionShadePos.z + Math.sin(ang) * 1.9,
      speed: 0.04,
      baseYaw: ang - 0.6,
    });
  }

  // 4. Maasai Village (r = 960, phi = -0.18), Maasai Herders in Red with Cattle, Safari Truck & Hot-Air Balloon
  const mvPos = polarToLocal(960, -0.18);
  buildMaasaiKraal(WEDGE_KENYA, {
    x: mvPos.x,
    z: mvPos.z,
    radius: 22,
    addLight: true,
  });

  // Maasai herders in red shuka & cattle herd outside boma gate
  for (let m = 0; m < 6; m++) {
    const mp = polarToLocal(992 + (m % 3) * 6, -0.18 + (Math.floor(m / 3) - 0.5) * 0.014);
    registerHuman(WEDGE_KENYA, {
      variant: 'maasai',
      activity: m % 2 === 0 ? 'walk' : 'stand_chat',
      x: mp.x,
      z: mp.z,
      baseYaw: m * 1.2,
    });
  }
  for (let c = 0; c < 10; c++) {
    const cp = polarToLocal(1008 + (c % 4) * 7, -0.185 + (Math.floor(c / 4) - 1) * 0.015);
    registerAnimal(WEDGE_KENYA, {
      species: 'cow_indian',
      speed: 0.2,
      phase: c * 0.7,
      pathFn: (t) => {
        const a = t * 0.08 + c;
        return {
          x: cp.x + Math.sin(a) * 3.0,
          z: cp.z + Math.cos(a) * 3.0,
        };
      },
    });
  }

  // Safari Trucks with camera tourists driving closed dirt savannah track
  for (let s = 0; s < 2; s++) {
    registerVehicle(WEDGE_KENYA, {
      type: 'safari_truck',
      phase: s * Math.PI,
      pathFn: (t) => {
        const a = t * 0.11 + s * Math.PI;
        const r = 1210 + Math.cos(a) * 125;
        const phi = -0.02 + Math.sin(a) * 0.17;
        return polarToLocal(r, phi);
      },
    });
  }

  // Striped Hot-Air Balloon drifting gently over savannah (r = 1560, phi = +0.12, y ~ 55 m)
  const balCenter = polarToLocal(1560, 0.12);
  registerVehicle(WEDGE_KENYA, {
    type: 'hot_air_balloon',
    pathFn: (t) => {
      const a = t * 0.09;
      return {
        x: balCenter.x + Math.sin(a) * 38,
        z: balCenter.z + Math.cos(a * 0.7) * 28,
        y: 55.0 + Math.sin(t * 0.35) * 4.5,
        yaw: Math.sin(t * 0.15) * 0.4,
      };
    },
  });

  // 5. Cut Face Buried Secret: Aardvark Burrow in Red Laterite over Volcanic Rock (phi = +pi/8, r = 1140, y = -28 m)
  buildAardvarkBurrowSecret(wedgeGroup);
}
