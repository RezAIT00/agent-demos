// Thousands of deterministic instanced hull greebles, armor sub-plates, conduits,
// ribs, RCS quad pods, antennas, and bow-to-stern rippled running/window lights.
// All placements derive mathematically from sampleHullFace() so zero pieces float.

import * as THREE from 'three';
import {
  FORWARD_STATIONS,
  AFT_STATIONS,
  sampleHullFace,
  basisQuaternion,
} from './geometry.js';
import { createRng } from './prng.js';

function createInstancedBucket(geometry, material, transforms, { castShadow = false, receiveShadow = true, shipXAttr = false } = {}) {
  if (transforms.length === 0) return null;
  const g = geometry.clone();
  const count = transforms.length;
  const shipX = shipXAttr ? new Float32Array(count) : null;
  const mesh = new THREE.InstancedMesh(g, material, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const tr = transforms[i];
    m.compose(tr.pos, tr.quat, tr.scale);
    mesh.setMatrixAt(i, m);
    if (shipXAttr) shipX[i] = tr.shipX ?? tr.pos.x;
  }
  if (shipXAttr) {
    g.setAttribute('instanceShipX', new THREE.InstancedBufferAttribute(shipX, 1));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

// Check exclusion regions so greebles never collide with FIRST LIGHT nameplate,
// bow FL-01 decals, or the hero macro weld zone!
function isExcluded(x, faceIdx, isFwd) {
  if (isFwd) {
    // Hero weld zone on starboard shoulder (facet 1, x = 114 .. 140)
    if (faceIdx === 1 && x >= 112 && x <= 142) return true;
    // Starboard & port broadside FIRST LIGHT nameplates (facets 3 & 8, x = 66 .. 150)
    if ((faceIdx === 3 || faceIdx === 8) && x >= 66 && x <= 150) return true;
    // Upper shoulder FIRST LIGHT nameplates (facets 2 & 9, x = 62 .. 122)
    if ((faceIdx === 2 || faceIdx === 9) && x >= 62 && x <= 122) return true;
    // Bow FL-01 decals (facets 2 & 9, x = 188 .. 224)
    if ((faceIdx === 2 || faceIdx === 9) && x >= 186 && x <= 226) return true;
    // Bridge footprint sits over dorsal facets 0 & 11 around x = 30 .. 104
    if ((faceIdx === 0 || faceIdx === 11) && x >= 26 && x <= 108) return true;
  } else {
    // Aft FL-01 decals (facets 3 & 8, x = -224 .. -192)
    if ((faceIdx === 3 || faceIdx === 8) && x >= -224 && x <= -192) return true;
    // Dorsal fin footprint around x = -258 .. -162 on dorsal ridge
    if ((faceIdx === 0 || faceIdx === 11) && x <= -160 && x >= -258) return true;
    // Reactor containment notches
    if (Math.abs(x - -164) < 5.0 || Math.abs(x - -184) < 5.0 || Math.abs(x - -206) < 5.0 || Math.abs(x - -228) < 5.0) {
      if (faceIdx === 3 || faceIdx === 8) return true;
    }
  }
  return false;
}

export function buildGreebles({ mats, seed = 1 }) {
  const group = new THREE.Group();
  group.name = 'hull_greebles';
  const rng = createRng(seed + 4242);

  const platesPrimary = [];
  const platesDark = [];
  const platesLight = [];
  const platesOrange = [];
  const pipesRaw = [];
  const pipesCopper = [];
  const ribsDark = [];
  const rcsPods = [];
  const antennas = [];
  const lightsWarm = [];
  const lightsCyan = [];

  const qBase = new THREE.Quaternion();
  const qSpin = new THREE.Quaternion();
  const upVec = new THREE.Vector3(0, 1, 0);

  const scatterHull = (stations, xMin, xMax, isFwd, density) => {
    for (let i = 0; i < density; i++) {
      const x = xMin + rng() * (xMax - xMin);
      const faceIdx = Math.floor(rng() * 12);
      if (isExcluded(x, faceIdx, isFwd)) continue;
      const s = 0.14 + rng() * 0.72;
      const f = sampleHullFace(stations, x, faceIdx, s);
      if (f.faceWidth < 3.5) continue;

      qBase.copy(basisQuaternion(f.tangentX, f.normal, f.tangentS));

      const r = rng();
      if (r < 0.56) {
        // Sleek low-profile layered titanium armor sub-plate (cohesive movie-miniature scale!)
        const len = 3.8 + rng() * 10.5;
        const wid = Math.min(f.faceWidth * 0.62, 2.2 + rng() * 5.0);
        const h = 0.18 + rng() * 0.42;
        const pos = f.pos.clone().addScaledVector(f.normal, h * 0.36);
        const tr = {
          pos,
          quat: qBase.clone(),
          scale: new THREE.Vector3(len, h, wid),
          shipX: pos.x,
        };
        const tone = rng();
        if (tone < 0.48) platesPrimary.push(tr);
        else if (tone < 0.84) platesDark.push(tr);
        else if (tone < 0.984) platesLight.push(tr);
        else platesOrange.push(tr);
      } else if (r < 0.78) {
        // Longitudinal pipe / hydraulic conduit running cleanly along hull surface
        const len = 8.0 + rng() * 20.0;
        const rad = 0.18 + rng() * 0.34;
        const pos = f.pos.clone().addScaledVector(f.normal, rad + 0.12);
        qSpin.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
        const tr = {
          pos,
          quat: qBase.clone().multiply(qSpin),
          scale: new THREE.Vector3(rad, len, rad),
        };
        if (rng() < 0.72) pipesRaw.push(tr);
        else pipesCopper.push(tr);
      } else if (r < 0.89) {
        // Transverse stiffener rib bracket
        const wid = Math.min(f.faceWidth * 0.8, 3.0 + rng() * 6.5);
        const h = 0.45 + rng() * 0.85;
        const pos = f.pos.clone().addScaledVector(f.normal, h * 0.45);
        ribsDark.push({
          pos,
          quat: qBase.clone(),
          scale: new THREE.Vector3(0.65 + rng() * 0.8, h, wid),
        });
      } else if (r < 0.94) {
        // RCS thruster housing pod
        const pos = f.pos.clone().addScaledVector(f.normal, 0.55);
        rcsPods.push({
          pos,
          quat: qBase.clone(),
          scale: new THREE.Vector3(1.6, 0.9, 1.6),
        });
      } else {
        // Crisp dorsal/flank hull whip antenna or sensor probe (skip ventral belly clutter near clamps)
        if (f.normal.y > 0.1) {
          const h = 2.6 + rng() * 6.8;
          const pos = f.pos.clone().addScaledVector(f.normal, h * 0.5);
          antennas.push({
            pos,
            quat: qBase.clone(),
            scale: new THREE.Vector3(0.11, h, 0.11),
          });
        }
      }
    }
  };

  // Dense greeble passes across forward and aft hulls (keep clear of tapered -252 stern lip!)
  scatterHull(FORWARD_STATIONS, 42, 246, true, 1450);
  scatterHull(AFT_STATIONS, -242, -138, false, 1020);

  // Midship armor seam ribs & tiny conduit clutter along the structural girders
  for (let x = -126; x <= 26; x += 6) {
    for (const side of [1, -1]) {
      const y = (rng() - 0.5) * 16;
      const z = side * 23.6;
      const pos = new THREE.Vector3(x, y, z);
      platesDark.push({
        pos,
        quat: new THREE.Quaternion(),
        scale: new THREE.Vector3(3.2 + rng() * 2.4, 1.2 + rng() * 2.0, 0.9),
      });
      if (rng() < 0.5) {
        pipesRaw.push({
          pos: new THREE.Vector3(x, 19.6, side * (16 + rng() * 4)),
          quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2),
          scale: new THREE.Vector3(0.32, 6.0, 0.32),
        });
      }
    }
  }

  // Outrigger nacelle top/bottom greeble armor tiles & running strips
  for (const side of [1, -1]) {
    for (let i = 0; i < 160; i++) {
      const x = -94 + rng() * 102;
      const top = rng() < 0.5;
      const z = side * (32 + rng() * 12);
      const y = top ? 12.1 : -8.1;
      platesPrimary.push({
        pos: new THREE.Vector3(x, y + (top ? 0.3 : -0.3), z),
        quat: new THREE.Quaternion(),
        scale: new THREE.Vector3(2.5 + rng() * 5.5, 0.45, 1.8 + rng() * 3.2),
      });
    }
    // Crisp outboard nacelle warm/cyan light strips
    for (let x = -90; x <= 8; x += 6.5) {
      lightsWarm.push({
        pos: new THREE.Vector3(x, 7.6, side * 45.45),
        quat: new THREE.Quaternion(),
        scale: new THREE.Vector3(3.6, 0.42, 0.25),
        shipX: x,
      });
      lightsCyan.push({
        pos: new THREE.Vector3(x, -3.4, side * 45.45),
        quat: new THREE.Quaternion(),
        scale: new THREE.Vector3(2.4, 0.32, 0.25),
        shipX: x,
      });
    }
  }

  // Fine hull-wide warm cabin/corridor windows & cool cyan running strips (ripple bow -> stern!)
  const addLightRows = (stations, xMin, xMax, stepX, faces, sList, isWarm, isFwd) => {
    for (let x = xMin; x <= xMax; x += stepX) {
      for (const faceIdx of faces) {
        if (isExcluded(x, faceIdx, isFwd)) continue;
        for (const s of sList) {
          const f = sampleHullFace(stations, x, faceIdx, s);
          const pos = f.pos.clone().addScaledVector(f.normal, 0.32);
          const tr = {
            pos,
            quat: basisQuaternion(f.tangentX, f.normal, f.tangentS),
            scale: isWarm
              ? new THREE.Vector3(2.4 + rng() * 2.2, 0.26, 0.48 + rng() * 0.35)
              : new THREE.Vector3(1.6 + rng() * 1.4, 0.22, 0.28),
            shipX: pos.x,
          };
          if (isWarm) lightsWarm.push(tr);
          else lightsCyan.push(tr);
        }
      }
    }
  };

  addLightRows(FORWARD_STATIONS, 40, 246, 7.5, [2, 3, 4, 7, 8, 9], [0.22, 0.78], true, true);
  addLightRows(FORWARD_STATIONS, 44, 246, 9.5, [1, 2, 5, 6, 9, 10], [0.5], false, true);
  addLightRows(AFT_STATIONS, -242, -138, 8.0, [2, 3, 4, 7, 8, 9], [0.2, 0.8], true, false);
  addLightRows(AFT_STATIONS, -240, -142, 10.0, [1, 2, 10, 9], [0.48], false, false);

  // Additional dense micro-rivets/vents framing the outer hull shoulder seams
  for (let x = 44; x <= 240; x += 4.8) {
    for (const side of [1, -1]) {
      const f = sampleHullFace(FORWARD_STATIONS, x, side > 0 ? 2 : 9, 0.88);
      ribsDark.push({
        pos: f.pos.clone().addScaledVector(f.normal, 0.4),
        quat: basisQuaternion(f.tangentX, f.normal, f.tangentS),
        scale: new THREE.Vector3(0.45, 0.55, 1.4),
      });
    }
  }

  // Build instanced meshes
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const cylG = new THREE.CylinderGeometry(1, 1, 1, 8);
  const antG = new THREE.CylinderGeometry(0.35, 1.0, 1, 6);
  // RCS quad pod geometry (beveled base block)
  const podG = new THREE.BoxGeometry(1, 1, 1);

  for (const [geom, mat, list, cast, isLight] of [
    [boxG, mats.hullPrimary, platesPrimary, true, false],
    [boxG, mats.hullDark, platesDark, true, false],
    [boxG, mats.hullLight, platesLight, false, false],
    [boxG, mats.hullOrange, platesOrange, false, false],
    [cylG, mats.rawMetal, pipesRaw, false, false],
    [cylG, mats.copper, pipesCopper, false, false],
    [boxG, mats.frameSteel, ribsDark, false, false],
    [podG, mats.hullDark, rcsPods, false, false],
    [antG, mats.rawMetal, antennas, false, false],
    [boxG, mats.lightStripWarm, lightsWarm, false, true],
    [boxG, mats.lightStripCyan, lightsCyan, false, true],
  ]) {
    const m = createInstancedBucket(geom, mat, list, {
      castShadow: cast,
      receiveShadow: !isLight,
      shipXAttr: isLight,
    });
    if (m) group.add(m);
  }

  // --- Animated Navigation Strobes & Formation Beacons (pure function of t!) ---
  const beaconSpecs = [
    { pos: [288, 5.5, 14.5],  mat: mats.beaconGreen, phase: 0.0, size: 0.55, blink: true },   // Starboard bow green
    { pos: [288, 5.5, -14.5], mat: mats.beaconRed,   phase: 0.0, size: 0.55, blink: true },   // Port bow red
    { pos: [14, 12.5, 45.2],  mat: mats.beaconGreen, phase: 0.3, size: 0.72, blink: false },  // Nacelle stbd steady
    { pos: [14, 12.5, -45.2], mat: mats.beaconRed,   phase: 0.3, size: 0.72, blink: false },  // Nacelle port steady
    { pos: [-100, 12.5, 45.2],mat: mats.beaconAmber, phase: 0.5, size: 0.65, blink: true },
    { pos: [-100, 12.5, -45.2],mat: mats.beaconAmber,phase: 0.5, size: 0.65, blink: true },
    { pos: [54, 57.0, 0],     mat: mats.beaconWhite, phase: 0.1, size: 0.65, blink: true },   // Bridge crown strobe
    { pos: [-240, 47.2, 0],   mat: mats.beaconRed,   phase: 0.6, size: 0.78, blink: true },   // Dorsal tailfin beacon
    { pos: [-242, -31.8, 0],  mat: mats.beaconAmber, phase: 0.8, size: 0.68, blink: true },   // Ventral tailfin beacon
  ];
  const beaconMeshes = beaconSpecs.map((b) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(b.size, 10, 8), b.mat);
    s.position.set(b.pos[0], b.pos[1], b.pos[2]);
    group.add(s);
    return { mesh: s, ...b };
  });

  function update(t) {
    for (const b of beaconMeshes) {
      if (b.blink) {
        const cyc = (t * 0.85 + b.phase) % 1.0;
        const on = cyc < 0.08 || (cyc > 0.16 && cyc < 0.22);
        b.mesh.scale.setScalar(on ? 1.35 : 0.35);
      } else {
        b.mesh.scale.setScalar(1.0 + 0.08 * Math.sin(t * 2.0 + b.phase * 6.0));
      }
    }
  }

  void upVec;
  update(0);

  return {
    group,
    update,
    stats: {
      plates: platesPrimary.length + platesDark.length + platesLight.length + platesOrange.length,
      pipes: pipesRaw.length + pipesCopper.length,
      ribs: ribsDark.length,
      rcs: rcsPods.length,
      antennas: antennas.length,
      lights: lightsWarm.length + lightsCyan.length,
    },
  };
}
