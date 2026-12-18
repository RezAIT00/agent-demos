// Choreographed modular hull assembly system driven cleanly by setAssembly(p) (0..1).
// Every flying plate/module has BOTH an armored outer face AND a ribbed structural underside
// with locking lugs and alignment indicator beacons that flash cyan-white as they lock in!

import * as THREE from 'three';
import {
  FORWARD_STATIONS,
  AFT_STATIONS,
  sampleHullFace,
  basisQuaternion,
  makeMetricBoxGeometry,
  stampShipX,
} from './geometry.js';
import { clamp, easeOutCubic, createRng } from './prng.js';

function createArmorModule(len, thick, width, mats, { accentOrange = false, isHeavyPod = false } = {}) {
  const mod = new THREE.Group();

  // Outer beveled titanium armor plate with real-world metric UVs (zero stretching!)
  const outer = new THREE.Mesh(
    stampShipX(makeMetricBoxGeometry(len, thick, width, 18), 0),
    accentOrange ? mats.hullOrange : mats.hullPrimary
  );
  outer.position.y = thick * 0.22;
  outer.castShadow = true;
  outer.receiveShadow = true;
  mod.add(outer);

  // Subtle stepped dorsal trim rib on top
  const trim = new THREE.Mesh(
    makeMetricBoxGeometry(len * 0.72, thick * 0.35, width * 0.42, 16),
    mats.hullDark
  );
  trim.position.y = thick * 0.78;
  trim.castShadow = true;
  mod.add(trim);

  // Detailed ribbed structural underside (visible while gliding into place!)
  const rib = new THREE.Mesh(
    makeMetricBoxGeometry(len * 0.9, thick * 0.55, width * 0.88, 12),
    mats.frameSteel
  );
  rib.position.y = -thick * 0.32;
  mod.add(rib);

  // Copper/gold internal thermal backing panel underneath
  const foil = new THREE.Mesh(
    makeMetricBoxGeometry(len * 0.78, thick * 0.16, width * 0.72, 10),
    mats.mliGold
  );
  foil.position.y = -thick * 0.62;
  mod.add(foil);

  // Four hydraulic locking lugs on corners
  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-0.36, 0.36]) {
      const lug = new THREE.Mesh(
        makeMetricBoxGeometry(len * 0.12, thick * 0.75, width * 0.14, 6),
        mats.industrialYellow
      );
      lug.position.set(sx * len, -thick * 0.28, sz * width);
      mod.add(lug);
    }
  }

  if (isHeavyPod) {
    // Extra recessed sensor/vent housing on heavy fairing modules
    const cap = new THREE.Mesh(
      makeMetricBoxGeometry(len * 0.45, thick * 0.9, width * 0.55, 16),
      mats.hullLight
    );
    cap.position.y = thick * 0.95;
    mod.add(cap);
  }

  // Animated alignment lock indicator strip (amber tracking -> cyan-white lock flash -> steady white)
  const indMat = new THREE.MeshBasicMaterial({ color: 0xffaa22 });
  const ind = new THREE.Mesh(
    new THREE.BoxGeometry(len * 0.68, thick * 0.18, 0.35),
    indMat
  );
  ind.position.set(0, thick * 0.82, width * 0.46);
  mod.add(ind);

  const ind2 = ind.clone();
  ind2.position.z = -width * 0.46;
  mod.add(ind2);

  return { group: mod, indMat };
}

export function buildAssemblyModules({ mats, seed = 1 }) {
  const group = new THREE.Group();
  group.name = 'assembly_modules';
  const rng = createRng(seed + 9091);
  const modules = [];

  const registerModule = ({
    name,
    meshObj,
    indMat,
    targetPos,
    targetQuat,
    outDir,
    distance,
    driftTangent = 0,
    tiltEuler = [0, 0, 0],
    startP,
    lockP,
  }) => {
    const startOffset = outDir.clone().multiplyScalar(distance);
    startOffset.x += driftTangent;
    const startPos = targetPos.clone().add(startOffset);
    const tiltQ = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(tiltEuler[0], tiltEuler[1], tiltEuler[2])
    );
    const startQuat = targetQuat.clone().multiply(tiltQ);

    meshObj.name = name;
    group.add(meshObj);
    modules.push({
      obj: meshObj,
      indMat,
      targetPos,
      targetQuat,
      startPos,
      startQuat,
      startP,
      lockP,
      midPhase: (startP + lockP) * 0.5,
    });
  };

  // Helper to mount a hull-hugging armor panel module at exact station face coordinates
  const addHullPanel = (stations, x, faceIdx, s, len, width, thick, opts = {}) => {
    const f = sampleHullFace(stations, x, faceIdx, s);
    const targetQuat = basisQuaternion(f.tangentX, f.normal, f.tangentS);
    const targetPos = f.pos.clone().addScaledVector(f.normal, thick * 0.42);
    const { group: mod, indMat } = createArmorModule(len, thick, width, mats, opts);
    registerModule({
      name: opts.name || `plate_${modules.length}`,
      meshObj: mod,
      indMat,
      targetPos,
      targetQuat,
      outDir: f.normal.clone(),
      distance: opts.dist ?? (26 + rng() * 28),
      driftTangent: (rng() - 0.5) * 18,
      tiltEuler: [
        (rng() - 0.5) * 0.24,
        (rng() - 0.5) * 0.18,
        (rng() - 0.5) * 0.28,
      ],
      startP: opts.startP,
      lockP: opts.lockP,
    });
  };

  // 1. Midship Dorsal Spine & Flank Fairing Armor Panels (dramatically enclose the spaceframe bay!)
  const midPanels = [
    { x: -102, y: 23.8, z: 0,    nx: 0, ny: 1, nz: 0,   len: 28, th: 2.2, wid: 22, s: 0.00, e: 0.34, orange: false },
    { x: -72,  y: 23.8, z: 0,    nx: 0, ny: 1, nz: 0,   len: 28, th: 2.2, wid: 22, s: 0.08, e: 0.44, orange: true },
    { x: -42,  y: 23.8, z: 0,    nx: 0, ny: 1, nz: 0,   len: 28, th: 2.2, wid: 22, s: 0.18, e: 0.54, orange: false },
    { x: -12,  y: 23.8, z: 0,    nx: 0, ny: 1, nz: 0,   len: 28, th: 2.2, wid: 22, s: 0.26, e: 0.62, orange: false },
    { x: -84,  y: 12.0, z: 24.5, nx: 0, ny: 0.3, nz: 1, len: 24, th: 1.8, wid: 12, s: 0.12, e: 0.48, orange: false },
    { x: -84,  y: 12.0, z: -24.5,nx: 0, ny: 0.3, nz: -1,len: 24, th: 1.8, wid: 12, s: 0.16, e: 0.52, orange: false },
    { x: -50,  y: 12.0, z: 24.5, nx: 0, ny: 0.3, nz: 1, len: 24, th: 1.8, wid: 12, s: 0.30, e: 0.66, orange: true },
    { x: -50,  y: 12.0, z: -24.5,nx: 0, ny: 0.3, nz: -1,len: 24, th: 1.8, wid: 12, s: 0.34, e: 0.70, orange: true },
    { x: -16,  y: -14.0,z: 22.0, nx: 0, ny: -0.4,nz: 1, len: 26, th: 1.8, wid: 12, s: 0.42, e: 0.76, orange: false },
    { x: -16,  y: -14.0,z: -22.0,nx: 0, ny: -0.4,nz: -1,len: 26, th: 1.8, wid: 12, s: 0.46, e: 0.80, orange: false },
  ];
  for (let i = 0; i < midPanels.length; i++) {
    const mp = midPanels[i];
    const dir = new THREE.Vector3(mp.nx, mp.ny, mp.nz).normalize();
    const tPos = new THREE.Vector3(mp.x, mp.y, mp.z);
    const tUp = dir.clone();
    const tRight = new THREE.Vector3(1, 0, 0);
    const tZ = new THREE.Vector3().crossVectors(tRight, tUp).normalize();
    const tQuat = basisQuaternion(tRight, tUp, tZ);
    const { group: mod, indMat } = createArmorModule(mp.len, mp.th, mp.wid, mats, {
      accentOrange: mp.orange,
      isHeavyPod: i < 4,
    });
    registerModule({
      name: `mid_shroud_${i}`,
      meshObj: mod,
      indMat,
      targetPos: tPos,
      targetQuat: tQuat,
      outDir: dir,
      distance: 28 + (i % 3) * 14,
      driftTangent: (i % 2 === 0 ? 1 : -1) * 14,
      tiltEuler: [0.16 * (i % 2 ? 1 : -1), 0.1, 0.12],
      startP: mp.s,
      lockP: mp.e,
    });
  }

  // 2. Forward Hull Outer Shoulder & Cheek Armor Plates
  // Carefully EXCLUDING macro weld corridor (facet 1, x=112..140) so beats 0-5 s stay crystal clear!
  const fwdSpecs = [
    { x: 184, f: 1,  s: 0.5, l: 22, w: 11, t: 1.4, st: 0.04, en: 0.36, o: false },
    { x: 184, f: 10, s: 0.5, l: 22, w: 11, t: 1.4, st: 0.08, en: 0.40, o: false },
    { x: 156, f: 2,  s: 0.5, l: 20, w: 11, t: 1.5, st: 0.14, en: 0.50, o: true },
    { x: 156, f: 9,  s: 0.5, l: 20, w: 11, t: 1.5, st: 0.18, en: 0.54, o: true },
    { x: 222, f: 1,  s: 0.5, l: 16, w: 8,  t: 1.3, st: 0.24, en: 0.58, o: false },
    { x: 222, f: 10, s: 0.5, l: 16, w: 8,  t: 1.3, st: 0.28, en: 0.62, o: false },
    { x: 122, f: 10, s: 0.5, l: 24, w: 12, t: 1.5, st: 0.32, en: 0.68, o: false }, // PORT side (weld is starboard f=1)
    // Positioned forward of BOTH FIRST LIGHT nameplates (x=62..122 on f=2/9, x=66..150 on f=3/8)!
    { x: 146, f: 2,  s: 0.5, l: 18, w: 10, t: 1.4, st: 0.44, en: 0.78, o: false },
    { x: 146, f: 9,  s: 0.5, l: 18, w: 10, t: 1.4, st: 0.48, en: 0.82, o: false },
    { x: 128, f: 4,  s: 0.5, l: 24, w: 12, t: 1.5, st: 0.38, en: 0.72, o: false },
    { x: 128, f: 7,  s: 0.5, l: 24, w: 12, t: 1.5, st: 0.42, en: 0.76, o: false },
    { x: 64,  f: 4,  s: 0.5, l: 20, w: 10, t: 1.4, st: 0.52, en: 0.86, o: true },
    { x: 64,  f: 7,  s: 0.5, l: 20, w: 10, t: 1.4, st: 0.56, en: 0.90, o: true },
  ];
  for (const sp of fwdSpecs) {
    addHullPanel(FORWARD_STATIONS, sp.x, sp.f, sp.s, sp.l, sp.w, sp.t, {
      accentOrange: sp.o,
      startP: sp.st,
      lockP: sp.en,
      dist: 30 + rng() * 24,
    });
  }

  // 3. Aft Reactor Block Armor Cowling & Engine Shroud Petals
  const aftSpecs = [
    { x: -162, f: 1,  s: 0.5, l: 24, w: 12, t: 1.8, st: 0.20, en: 0.56, o: false },
    { x: -162, f: 10, s: 0.5, l: 24, w: 12, t: 1.8, st: 0.24, en: 0.60, o: false },
    { x: -194, f: 2,  s: 0.5, l: 22, w: 12, t: 1.8, st: 0.36, en: 0.72, o: true },
    { x: -194, f: 9,  s: 0.5, l: 22, w: 12, t: 1.8, st: 0.40, en: 0.76, o: true },
    { x: -232, f: 1,  s: 0.5, l: 22, w: 12, t: 2.0, st: 0.54, en: 0.88, o: false },
    { x: -232, f: 10, s: 0.5, l: 22, w: 12, t: 2.0, st: 0.58, en: 0.92, o: false },
    { x: -238, f: 3,  s: 0.5, l: 24, w: 16, t: 2.0, st: 0.60, en: 0.95, o: false },
    { x: -238, f: 8,  s: 0.5, l: 24, w: 16, t: 2.0, st: 0.62, en: 0.97, o: false },
    { x: -206, f: 5,  s: 0.5, l: 26, w: 13, t: 1.8, st: 0.50, en: 0.85, o: false },
    { x: -206, f: 6,  s: 0.5, l: 26, w: 13, t: 1.8, st: 0.52, en: 0.87, o: false },
  ];
  for (const sp of aftSpecs) {
    addHullPanel(AFT_STATIONS, sp.x, sp.f, sp.s, sp.l, sp.w, sp.t, {
      accentOrange: sp.o,
      isHeavyPod: true,
      startP: sp.st,
      lockP: sp.en,
      dist: 32 + rng() * 26,
    });
  }

  // 4. Bridge Crown Armor Cap Module (iconic dramatic late lock!)
  {
    const { group: cap, indMat } = createArmorModule(22, 1.8, 14, mats, {
      accentOrange: false,
      isHeavyPod: true,
    });
    registerModule({
      name: 'bridge_crown_cap',
      meshObj: cap,
      indMat,
      targetPos: new THREE.Vector3(62, 47.2, 0),
      targetQuat: new THREE.Quaternion(),
      outDir: new THREE.Vector3(0.18, 1.0, 0).normalize(),
      distance: 34,
      driftTangent: 0,
      tiltEuler: [0.06, 0.12, -0.05],
      startP: 0.58,
      lockP: 0.94,
    });
  }

  // 5. Outrigger Hangar Blast Frame Cowls (cool dark titanium with subtle hazard trim!)
  for (const side of [1, -1]) {
    const { group: cowl, indMat } = createArmorModule(38, 1.6, 8.5, mats, {
      accentOrange: false,
      isHeavyPod: false,
    });
    registerModule({
      name: `nacelle_cowl_${side > 0 ? 'stbd' : 'port'}`,
      meshObj: cowl,
      indMat,
      targetPos: new THREE.Vector3(-36, 9.2, side * 44.8),
      targetQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(side * -Math.PI / 2, 0, 0)),
      outDir: new THREE.Vector3(0, 0.3, side).normalize(),
      distance: 30,
      driftTangent: side > 0 ? 12 : -12,
      tiltEuler: [0, 0.15, 0.1],
      startP: side > 0 ? 0.45 : 0.50,
      lockP: side > 0 ? 0.80 : 0.86,
    });
  }

  function setAssembly(p) {
    const pc = clamp(p, 0, 1);
    for (const m of modules) {
      const local = clamp((pc - m.startP) / Math.max(0.001, m.lockP - m.startP), 0, 1);
      // Fast approach, smooth magnetic damping right before seating cleanly at local = 1
      const e = local < 0.86
        ? easeOutCubic(local / 0.86) * 0.97
        : 0.97 + 0.03 * easeOutCubic((local - 0.86) / 0.14);

      m.obj.position.lerpVectors(m.startPos, m.targetPos, e);
      m.obj.quaternion.slerpQuaternions(m.startQuat, m.targetQuat, e);

      // Indicator color: amber waiting -> bright cyan-white lock flash -> cool steady white
      if (local <= 0.001) {
        m.indMat.color.setHex(0xff9918);
      } else if (local < 0.92) {
        m.indMat.color.setHex(0xffbe38);
      } else if (local < 0.995) {
        m.indMat.color.setHex(0x88f2ff);
      } else {
        m.indMat.color.setHex(0xd8f0ff);
      }
    }
  }

  // Expose approximate lock progress marks so we can report them in TEAM.md
  const lockSchedule = modules.map((m) => ({ name: m.obj.name, startP: m.startP, lockP: m.lockP }));
  setAssembly(0);

  return { group, setAssembly, lockSchedule, count: modules.length };
}
