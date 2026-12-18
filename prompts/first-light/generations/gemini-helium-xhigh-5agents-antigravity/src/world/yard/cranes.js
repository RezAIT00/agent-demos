import * as THREE from 'three';
import { YARD_CONFIG } from './config.js';
import { clamp01, easeInOutCubic, lerp } from './rng.js';
import { InstanceBatch, addBoxTruss } from './trusses.js';

/**
 * Builds 4 moving gantry cranes riding along the longitudinal spine rails.
 * - 2 dorsal high-bridge cantilever cranes (roll along craneRailY = 132 m on ±130 m rails)
 * - 2 lateral travelling jib tower cranes (flanking port & starboard rails)
 * Pure function of t; cranes smoothly clear forward launch envelope before t = 24..30 s.
 */
export function createGantryCranes(mats) {
  const cfg = YARD_CONFIG.bay;
  const railY = cfg.craneRailY + 7.2; // flush atop steel I-beam rail cap
  const railZ = cfg.craneRailZ;       // 130 m
  const group = new THREE.Group();
  group.name = 'gantry_cranes';

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitSphere = new THREE.SphereGeometry(0.5, 10, 8);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  function buildBridgeCrane(name, spanHalfZ, initialX) {
    const cg = new THREE.Group();
    cg.name = name;
    cg.position.set(initialX, railY, 0);

    const chords = new InstanceBatch(unitBox, mats.trussSteel, { name: `${name}_chords` });
    const struts = new InstanceBatch(unitBox, mats.hazard, { name: `${name}_struts` });

    // Overhead bridge truss girder spanning cleanly ABOVE ship roof (y + 10 m above railY = 149 m)
    addBoxTruss(
      chords, struts,
      V(0, 14, -spanHalfZ),
      V(0, 14, spanHalfZ),
      10, 9.5, 18, 0.72, 0.3,
      { upHint: V(0, 1, 0), doubleX: true }
    );
    const mC = chords.build(); if (mC) cg.add(mC);
    const mS = struts.build(); if (mS) cg.add(mS);

    // Dual end-truck bogie carriages straddling both crane rails
    for (const s of [-1, 1]) {
      const truck = new THREE.Mesh(new THREE.BoxGeometry(22, 6.2, 7.6), mats.hullDark);
      truck.position.set(0, 3.2, s * spanHalfZ);
      cg.add(truck);
      const haz = new THREE.Mesh(new THREE.BoxGeometry(22.4, 2.0, 8.0), mats.hazard);
      haz.position.set(0, 5.2, s * spanHalfZ);
      cg.add(haz);
      // Corner roller wheels
      for (const ox of [-8, 0, 8]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 5.2, 12), mats.chrome);
        wheel.rotation.x = Math.PI * 0.5;
        wheel.position.set(ox, 0.9, s * spanHalfZ);
        cg.add(wheel);
      }
      // Vertical leg towers supporting bridge above rail
      const leg = new THREE.Mesh(new THREE.BoxGeometry(7.5, 13.5, 6.2), mats.hullMid);
      leg.position.set(0, 9.5, s * spanHalfZ);
      cg.add(leg);
      // Strobe beacon on each end-truck corner
      const beacon = new THREE.Mesh(unitSphere, mats.beaconAmber.clone());
      beacon.scale.setScalar(1.4);
      beacon.position.set(9.5, 19.8, s * spanHalfZ);
      cg.add(beacon);
      cg.userData.beacons = cg.userData.beacons || [];
      cg.userData.beacons.push(beacon.material);
    }

    // Operator glass cab slung near starboard side
    const cab = new THREE.Mesh(new THREE.BoxGeometry(9.2, 6.4, 6.8), mats.hullCeramic);
    cab.position.set(6.5, 7.2, spanHalfZ * 0.62);
    cg.add(cab);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.6, 5.4), mats.windows);
    cabGlass.position.set(6.5, 7.5, spanHalfZ * 0.62);
    cg.add(cabGlass);

    // Lateral sliding trolley carriage
    const trolley = new THREE.Group();
    trolley.position.set(0, 8.2, 0);
    cg.add(trolley);

    const tBody = new THREE.Mesh(new THREE.BoxGeometry(12, 4.8, 12), mats.hullDark);
    trolley.add(tBody);
    const tStripe = new THREE.Mesh(new THREE.BoxGeometry(12.4, 1.4, 12.4), mats.hazard);
    tStripe.position.y = -1.2;
    trolley.add(tStripe);

    // Dual articulated magnetic hoist arms dropping downward (keep well clear of ship yMax=68!)
    const hoistRig = new THREE.Group();
    hoistRig.position.set(0, -10, 0);
    trolley.add(hoistRig);

    const cables = [];
    for (const ox of [-3.6, 3.6]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1, 8), mats.trussSteel);
      trolley.add(cable);
      cables.push({ mesh: cable, ox });
    }

    const spreader = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.2, 4.8), mats.hazard);
    hoistRig.add(spreader);
    for (const ox of [-4.2, 4.2]) {
      const hook = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.2, 2.2), mats.hullMid);
      hook.position.set(ox, -2.6, 0);
      hoistRig.add(hook);
    }
    const workLamp = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 1.4), mats.floodWarm);
    workLamp.position.set(0, -1.2, 0);
    hoistRig.add(workLamp);

    group.add(cg);
    return { group: cg, trolley, hoistRig, cables, beacons: cg.userData.beacons || [] };
  }

  // Two high dorsal bridge cranes (park aft & mid-aft for clean bow launch)
  const bridgeA = buildBridgeCrane('crane_bridge_aft', railZ, -195);
  const bridgeB = buildBridgeCrane('crane_bridge_fwd', railZ, 125);

  // Two flanking side-mounted slewing jib cranes on lower outer rails
  function buildSideJibCrane(name, side, initialX) {
    const cg = new THREE.Group();
    cg.name = name;
    cg.position.set(initialX, -20, side * (cfg.towerHalfZOuter - 4));

    const sled = new THREE.Mesh(new THREE.BoxGeometry(18, 14, 14), mats.hullDark);
    cg.add(sled);
    const haz = new THREE.Mesh(new THREE.BoxGeometry(18.5, 2.8, 14.5), mats.hazard);
    haz.position.y = 5.6;
    cg.add(haz);

    const turret = new THREE.Group();
    turret.position.set(0, 8, 0);
    cg.add(turret);

    const house = new THREE.Mesh(new THREE.BoxGeometry(12, 9, 10), mats.hullCeramic);
    house.position.y = 4.5;
    turret.add(house);
    const win = new THREE.Mesh(new THREE.BoxGeometry(12.4, 2.6, 5.2), mats.windows);
    win.position.set(0, 5.5, 0);
    turret.add(win);

    // Slewing jib boom
    const jibPivot = new THREE.Group();
    jibPivot.position.set(0, 8.2, 0);
    turret.add(jibPivot);

    const ch = new InstanceBatch(unitBox, mats.trussSteel, { name: `${name}_jib_c` });
    const st = new InstanceBatch(unitBox, mats.hazard, { name: `${name}_jib_s` });
    addBoxTruss(ch, st, V(0, 0, 0), V(0, 52, side * 12), 4.8, 4.8, 9, 0.42, 0.2, { upHint: V(1, 0, 0) });
    const mc = ch.build(); if (mc) jibPivot.add(mc);
    const ms = st.build(); if (ms) jibPivot.add(ms);

    const tipBeacon = new THREE.Mesh(unitSphere, mats.beaconAmber.clone());
    tipBeacon.scale.setScalar(1.3);
    tipBeacon.position.set(0, 53, side * 12);
    jibPivot.add(tipBeacon);

    group.add(cg);
    return { group: cg, turret, jibPivot, side, beaconMat: tipBeacon.material };
  }

  const jibPt = buildSideJibCrane('crane_jib_pt', -1, -85);
  const jibSb = buildSideJibCrane('crane_jib_sb', 1, 55);

  function setHoistDrop(bridge, drop) {
    bridge.hoistRig.position.y = -drop;
    for (const c of bridge.cables) {
      c.mesh.scale.set(1, Math.max(1, drop), 1);
      c.mesh.position.set(c.ox, -drop * 0.5, 0);
    }
  }

  function update(t) {
    // Smooth assembly-to-launch choreography (pure function of t)
    const park = easeInOutCubic(clamp01((t - 21.5) / 6.5));

    // Bridge A works aft/midship then parks cleanly aft at x = -280
    const workAx = -185 + Math.sin(t * 0.24) * 58;
    bridgeA.group.position.x = lerp(workAx, -280, park);
    bridgeA.trolley.position.z = lerp(Math.sin(t * 0.31 + 0.8) * 62, -78, park);
    setHoistDrop(bridgeA, lerp(28 + Math.sin(t * 0.5) * 14, 10, park));

    // Bridge B works forward assembly zone then retreats aft of bow gate to x = -110
    const workBx = 115 + Math.sin(t * 0.21 + 2.1) * 72;
    bridgeB.group.position.x = lerp(workBx, -110, park);
    bridgeB.trolley.position.z = lerp(Math.cos(t * 0.27) * 58, 76, park);
    setHoistDrop(bridgeB, lerp(34 + Math.cos(t * 0.44) * 16, 10, park));

    // Side jib cranes work midship then slew outboard clear of launch corridor
    jibPt.group.position.x = lerp(-85 + Math.sin(t * 0.18) * 35, -145, park);
    jibPt.turret.rotation.y = lerp(Math.sin(t * 0.25) * 0.35, 0.0, park);
    jibPt.jibPivot.rotation.x = lerp(-0.32 + Math.sin(t * 0.32) * 0.12, 0.38, park);

    jibSb.group.position.x = lerp(55 + Math.cos(t * 0.16) * 40, -15, park);
    jibSb.turret.rotation.y = lerp(Math.cos(t * 0.22) * 0.32, 0.0, park);
    jibSb.jibPivot.rotation.x = lerp(0.28 + Math.sin(t * 0.29) * 0.11, -0.42, park);

    // Subtle beacon pulse on all cranes
    const pulse = 0.65 + 0.35 * Math.sin(t * 4.2);
    for (const m of bridgeA.beacons) m.emissiveIntensity = 1.1 + pulse * 2.8;
    for (const m of bridgeB.beacons) m.emissiveIntensity = 1.1 + (1 - pulse) * 2.8;
    jibPt.beaconMat.emissiveIntensity = 1.2 + pulse * 2.6;
    jibSb.beaconMat.emissiveIntensity = 1.2 + (1 - pulse) * 2.6;
  }

  update(0);
  return { group, update };
}
