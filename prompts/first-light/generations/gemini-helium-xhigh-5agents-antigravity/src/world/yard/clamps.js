import * as THREE from 'three';
import { YARD_CONFIG } from './config.js';
import { clamp01, easeInOutCubic, lerp } from './rng.js';

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpMatInv = new THREE.Matrix4();
const tmpMidSplit = new THREE.Vector3();

function alignCylinderBetween(mesh, a, b, radiusX = 1, radiusZ = 1) {
  tmpDir.subVectors(b, a);
  const len = Math.max(0.05, tmpDir.length());
  tmpMid.addVectors(a, b).multiplyScalar(0.5);
  tmpDir.divideScalar(len);
  tmpQuat.setFromUnitVectors(UP, tmpDir);
  mesh.position.copy(tmpMid);
  mesh.quaternion.copy(tmpQuat);
  mesh.scale.set(radiusX, len, radiusZ);
}

/**
 * Builds 10 heavy articulated docking clamp arms:
 * - 3 pairs (6 massive broadside clamps) snapped EXACTLY to Starship's published
 *   yellow hardpoint pads:
 *     aft: (-162, -2.0, ±43.4)
 *     mid: (  12,  1.5, ±44.5)
 *     fwd: ( 138, -2.0, ±43.4)  [compact jaw width so "FIRST LIGHT" nameplate stays unobstructed!]
 * - 2 pairs (4 lower belly keel cradle arms) at x = -110 and x = +62 cradling the underside
 *   well below y = -26.5 m and folding flat down to the keel deck on release.
 *
 * True kinematic hydraulic piston linkage recomputed every setClamps(p).
 */
export function createDockingClamps(mats) {
  const cfg = YARD_CONFIG.bay;
  const hp = YARD_CONFIG.shipHardpoints || {
    aft: { x: -162, y: -2.0, z: 43.4 },
    mid: { x: 12,   y: 1.5,  z: 44.5 },
    fwd: { x: 138,  y: -2.0, z: 43.4 },
  };

  const group = new THREE.Group();
  group.name = 'docking_clamps';

  const cylUnit = new THREE.CylinderGeometry(1, 1, 1, 12);
  const boxUnit = new THREE.BoxGeometry(1, 1, 1);

  const baseZ = cfg.clearHalfZ + 8; // 130 m (inner gantry face)
  const pivotOffsetZ = 6.5;         // shoulder pivot sits at |z| = 123.5 m
  const jawPadThickness = 4.6;      // jaw front pad sits at local z = shoulder + forearm + 4.6

  const clampRecords = [];

  // ── A. 6 Exact Broadside Hardpoint Clamps ──
  const broadsideStations = [
    { name: 'aft', x: hp.aft.x, y: hp.aft.y, targetZ: hp.aft.z + 0.35, dirSign: -1, stagger: 0.00, jawW: 11.2, jawH: 9.0 },
    { name: 'mid', x: hp.mid.x, y: hp.mid.y, targetZ: hp.mid.z + 0.35, dirSign:  1, stagger: 0.08, jawW: 11.8, jawH: 9.4 },
    { name: 'fwd', x: hp.fwd.x, y: hp.fwd.y, targetZ: hp.fwd.z + 0.35, dirSign: -1, stagger: 0.16, jawW:  7.8, jawH: 7.4 },
  ];

  for (const st of broadsideStations) {
    const reach = (baseZ - pivotOffsetZ - jawPadThickness) - st.targetZ; // exact distance to kiss hull hardpoint
    const shoulderLen = reach * 0.58;
    const forearmLen = reach * 0.42;

    for (const side of [-1, 1]) {
      const cg = new THREE.Group();
      cg.name = `clamp_${st.name}_${side > 0 ? 'sb' : 'pt'}`;
      cg.position.set(st.x, st.y, side * baseZ);
      // Orient local +Z INWARD toward ship centerline
      cg.rotation.y = side > 0 ? Math.PI : 0;
      group.add(cg);

      // Base Turret Saddle & Slew Ring (anchored solidly into inner gantry truss column / spine rails)
      const mountRail = new THREE.Mesh(new THREE.BoxGeometry(20, 26, 16), mats.hullDark);
      mountRail.position.set(0, 0, -4.5);
      cg.add(mountRail);

      // Vertical heavy structural backing column tying turret solidly to upper (+54) & lower (-28) longitudinal spine rails
      const topSpan = 54 - st.y;
      const botSpan = st.y - (-28);
      if (topSpan > 2) {
        const upCol = new THREE.Mesh(new THREE.BoxGeometry(11, topSpan, 9), mats.hullMid);
        upCol.position.set(0, topSpan * 0.5, -5.5);
        cg.add(upCol);
      }
      if (botSpan > 2) {
        const dnCol = new THREE.Mesh(new THREE.BoxGeometry(11, botSpan, 9), mats.hullMid);
        dnCol.position.set(0, -botSpan * 0.5, -5.5);
        cg.add(dnCol);
      }

      const hazardTrim = new THREE.Mesh(new THREE.BoxGeometry(20.6, 3.4, 4.5), mats.hazard);
      hazardTrim.position.set(0, -st.dirSign * 10.5, 2.0);
      cg.add(hazardTrim);

      const slewDrum = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 8.8, 9.2, 16), mats.hullMid);
      slewDrum.rotation.z = Math.PI * 0.5;
      slewDrum.position.set(0, 0, 4.2);
      cg.add(slewDrum);

      for (const ox of [-5.5, 5.5]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(2.4, 13.5, 11), mats.hullMid);
        cheek.position.set(ox, 0, 5.5);
        cg.add(cheek);
      }
      const pivotPin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 15.2, 12), mats.chrome);
      pivotPin.rotation.z = Math.PI * 0.5;
      pivotPin.position.set(0, 0, pivotOffsetZ);
      cg.add(pivotPin);

      // Shoulder Boom
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(0, 0, pivotOffsetZ);
      cg.add(shoulderPivot);

      for (const ox of [-3.3, 3.3]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, shoulderLen), mats.hullMid);
        beam.position.set(ox, 0, shoulderLen * 0.5);
        shoulderPivot.add(beam);

        const flangeTop = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.95, shoulderLen), mats.trussSteel);
        flangeTop.position.set(ox, 3.3, shoulderLen * 0.5);
        shoulderPivot.add(flangeTop);
        const flangeBot = flangeTop.clone();
        flangeBot.position.y = -3.3;
        shoulderPivot.add(flangeBot);
      }
      for (let d = 5; d < shoulderLen - 3; d += 7.5) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.6, 1.5), mats.trussDark);
        brace.position.set(0, 0, d);
        shoulderPivot.add(brace);
      }
      const sHaz = new THREE.Mesh(new THREE.BoxGeometry(9.4, 6.8, 3.6), mats.hazard);
      sHaz.position.set(0, 0, shoulderLen - 4.4);
      shoulderPivot.add(sHaz);

      // Ribbed Elbow Pin Drum
      const elbowDrum = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 11.2, 14), mats.hullDark);
      elbowDrum.rotation.z = Math.PI * 0.5;
      elbowDrum.position.set(0, 0, shoulderLen);
      shoulderPivot.add(elbowDrum);
      const elbowPin = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 12.8, 12), mats.chrome);
      elbowPin.rotation.z = Math.PI * 0.5;
      elbowPin.position.set(0, 0, shoulderLen);
      shoulderPivot.add(elbowPin);

      // Twin cryogenic / pneumatic conduits strapped to shoulder
      const sPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, shoulderLen - 2, 8), mats.pipeOrange);
      sPipe.rotation.x = Math.PI * 0.5;
      sPipe.position.set(5.2, 1.6, shoulderLen * 0.5);
      shoulderPivot.add(sPipe);
      const sPipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, shoulderLen - 2, 8), mats.pipeWhite);
      sPipe2.rotation.x = Math.PI * 0.5;
      sPipe2.position.set(-5.1, -1.4, shoulderLen * 0.5);
      shoulderPivot.add(sPipe2);

      // Forearm Jib
      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(0, 0, shoulderLen);
      shoulderPivot.add(forearmPivot);

      for (const ox of [-2.3, 2.3]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.4, forearmLen), mats.hullCeramic);
        arm.position.set(ox, 0, forearmLen * 0.5);
        forearmPivot.add(arm);
      }
      for (let d = 4.5; d < forearmLen - 2; d += 6.5) {
        const xRib = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 1.25), mats.trussDark);
        xRib.position.set(0, 0, d);
        forearmPivot.add(xRib);
      }

      // Clamping Jaw Shoe hugging the yellow hardpoint pad
      const jawPivot = new THREE.Group();
      jawPivot.position.set(0, 0, forearmLen);
      forearmPivot.add(jawPivot);

      const jawBack = new THREE.Mesh(new THREE.BoxGeometry(st.jawW, st.jawH, 3.2), mats.hullDark);
      jawBack.position.set(0, 0, 1.4);
      jawPivot.add(jawBack);

      for (const oy of [-st.jawH * 0.34, st.jawH * 0.34]) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(st.jawW + 0.6, 2.0, 2.4), mats.hazard);
        pad.position.set(0, oy, 3.4);
        jawPivot.add(pad);
      }
      for (const ox of [-st.jawW * 0.41, st.jawW * 0.41]) {
        const finger = new THREE.Mesh(new THREE.BoxGeometry(1.5, st.jawH + 2.8, 3.6), mats.trussSteel);
        finger.position.set(ox, 0, 3.1);
        jawPivot.add(finger);
      }
      const umbRing = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 2.4, 12), mats.copper);
      umbRing.rotation.x = Math.PI * 0.5;
      umbRing.position.set(0, 0, 3.5);
      jawPivot.add(umbRing);

      // Lock status LED strips (amber -> emerald-cyan on release)
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xffd080,
        emissive: 0xff9214,
        emissiveIntensity: 3.0,
        roughness: 0.2,
      });
      for (const ox of [-(st.jawW * 0.52), st.jawW * 0.52]) {
        const led = new THREE.Mesh(boxUnit, ledMat);
        led.scale.set(0.75, st.jawH * 0.56, 0.9);
        led.position.set(ox, 0, 2.4);
        jawPivot.add(led);
      }

      // Twin Hydraulic Pistons (exact world-to-local kinematics)
      const pistons = [];
      const baseAnchors = [];
      const shoulderAnchors = [];
      for (const ox of [-5.8, 5.8]) {
        const barrel = new THREE.Mesh(cylUnit, mats.hullDark);
        const rod = new THREE.Mesh(cylUnit, mats.chrome);
        cg.add(barrel);
        cg.add(rod);
        pistons.push({ barrel, rod });

        const bA = new THREE.Object3D();
        bA.position.set(ox, st.dirSign * 9.5, 1.5);
        cg.add(bA);
        baseAnchors.push(bA);

        const sA = new THREE.Object3D();
        sA.position.set(ox, st.dirSign * 3.1, shoulderLen * 0.48);
        shoulderPivot.add(sA);
        shoulderAnchors.push(sA);
      }

      const elbowBarrel = new THREE.Mesh(cylUnit, mats.hullDark);
      const elbowRod = new THREE.Mesh(cylUnit, mats.chrome);
      cg.add(elbowBarrel);
      cg.add(elbowRod);

      const shoulderActuatorAnchor = new THREE.Object3D();
      shoulderActuatorAnchor.position.set(0, -st.dirSign * 3.9, shoulderLen * 0.54);
      shoulderPivot.add(shoulderActuatorAnchor);

      const forearmActuatorAnchor = new THREE.Object3D();
      forearmActuatorAnchor.position.set(0, -st.dirSign * 3.5, forearmLen * 0.42);
      forearmPivot.add(forearmActuatorAnchor);

      clampRecords.push({
        kind: 'broadside',
        cg,
        shoulderPivot,
        forearmPivot,
        jawPivot,
        pistons,
        baseAnchors,
        shoulderAnchors,
        shoulderActuatorAnchor,
        forearmActuatorAnchor,
        elbowBarrel,
        elbowRod,
        ledMat,
        dirSign: st.dirSign,
        stagger: st.stagger,
      });
    }
  }

  // ── B. 4 Lower Belly Keel Cradle Stabilizers (fold flat down onto keel deck!) ──
  const cradleStations = [
    { name: 'keel_aft', x: -102, stagger: 0.04 },
    { name: 'keel_fwd', x: 58,   stagger: 0.14 },
  ];
  for (const cs of cradleStations) {
    for (const side of [-1, 1]) {
      const cg = new THREE.Group();
      cg.name = `clamp_${cs.name}_${side > 0 ? 'sb' : 'pt'}`;
      cg.position.set(cs.x, -114, side * 44);
      cg.rotation.y = side > 0 ? Math.PI : 0;
      group.add(cg);

      const base = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 16), mats.hullDark);
      cg.add(base);

      // Rising arm reaching UP to y = -27.5 m (under hull belly, well clear of sides & nameplates!)
      const armLen = 80.5;
      const pivot = new THREE.Group();
      pivot.position.set(0, 4, 2);
      cg.add(pivot);

      for (const ox of [-2.4, 2.4]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(1.8, armLen, 3.2), mats.trussSteel);
        strut.position.set(ox, armLen * 0.5, 0);
        pivot.add(strut);
      }
      for (let d = 10; d < armLen - 6; d += 12) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.0, 2.6), mats.hazard);
        rib.position.set(0, d, 0);
        pivot.add(rib);
      }
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.0, 12.0), mats.hullMid);
      shoe.position.set(0, armLen + 1.0, 2.0);
      pivot.add(shoe);

      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xffd080,
        emissive: 0xff9214,
        emissiveIntensity: 2.8,
        roughness: 0.2,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.0, 1.0), ledMat);
      led.position.set(0, armLen + 1.0, 8.2);
      pivot.add(led);

      // Hydraulic ram connecting keel deck outward lug -> arm midpoint
      const kBarrel = new THREE.Mesh(cylUnit, mats.hullDark);
      const kRod = new THREE.Mesh(cylUnit, mats.chrome);
      cg.add(kBarrel);
      cg.add(kRod);

      const bA = new THREE.Object3D();
      bA.position.set(0, 0, -10.5);
      cg.add(bA);
      const aA = new THREE.Object3D();
      aA.position.set(0, armLen * 0.42, -1.5);
      pivot.add(aA);

      clampRecords.push({
        kind: 'keel',
        cg,
        pivot,
        bA,
        aA,
        kBarrel,
        kRod,
        ledMat,
        stagger: cs.stagger,
      });
    }
  }

  function updatePistonsBroadside(rec) {
    rec.cg.updateMatrixWorld(true);
    const inv = tmpMatInv.copy(rec.cg.matrixWorld).invert();
    for (let i = 0; i < rec.pistons.length; i++) {
      const p = rec.pistons[i];
      rec.baseAnchors[i].getWorldPosition(tmpA).applyMatrix4(inv);
      rec.shoulderAnchors[i].getWorldPosition(tmpB).applyMatrix4(inv);
      const midSplit = tmpMidSplit.lerpVectors(tmpA, tmpB, 0.56);
      alignCylinderBetween(p.barrel, tmpA, midSplit, 1.08, 1.08);
      alignCylinderBetween(p.rod, tmpA, tmpB, 0.62, 0.62);
    }
    rec.shoulderActuatorAnchor.getWorldPosition(tmpA).applyMatrix4(inv);
    rec.forearmActuatorAnchor.getWorldPosition(tmpB).applyMatrix4(inv);
    const midEl = tmpMidSplit.lerpVectors(tmpA, tmpB, 0.54);
    alignCylinderBetween(rec.elbowBarrel, tmpA, midEl, 0.88, 0.88);
    alignCylinderBetween(rec.elbowRod, tmpA, tmpB, 0.5, 0.5);
  }

  function updatePistonKeel(rec) {
    rec.cg.updateMatrixWorld(true);
    const inv = tmpMatInv.copy(rec.cg.matrixWorld).invert();
    rec.bA.getWorldPosition(tmpA).applyMatrix4(inv);
    rec.aA.getWorldPosition(tmpB).applyMatrix4(inv);
    const midSplit = tmpMidSplit.lerpVectors(tmpA, tmpB, 0.55);
    alignCylinderBetween(rec.kBarrel, tmpA, midSplit, 1.0, 1.0);
    alignCylinderBetween(rec.kRod, tmpA, tmpB, 0.56, 0.56);
  }

  const colLocked = new THREE.Color(0xff9214);
  const colClear = new THREE.Color(0x28e6a2);
  const colMix = new THREE.Color();

  /**
   * Sets all docking clamps cleanly from p=0 (locked tight against Starship hardpoints & keel)
   * to p=1 (fully folded flush against gantry towers / keel deck, >60 m clear of ship!).
   */
  function setClamps(p) {
    const P = clamp01(p);
    for (let i = 0; i < clampRecords.length; i++) {
      const rec = clampRecords[i];
      const localP = clamp01((P - rec.stagger * 0.55) / (1 - rec.stagger * 0.55));
      const e = easeInOutCubic(localP);

      colMix.copy(colLocked).lerp(colClear, e);
      rec.ledMat.emissive.copy(colMix);
      rec.ledMat.color.copy(colMix).lerp(new THREE.Color(0xffffff), 0.35);
      rec.ledMat.emissiveIntensity = 2.6 + Math.sin(e * Math.PI) * 1.1;

      if (rec.kind === 'broadside') {
        // Swing shoulder vertically flush to gantry tower (-dirSign*1.52 => ~87° UP or DOWN)
        const shoulderAngle = lerp(0.0, -rec.dirSign * 1.52, e);
        // Elbow bends organically mid-release then tucks slightly outward against tower at p=1!
        const elbowBend = Math.sin(e * Math.PI) * rec.dirSign * 0.42 + lerp(0.0, -rec.dirSign * 0.14, e);
        const jawAngle = -(shoulderAngle + elbowBend) * (1 - e * 0.85);

        rec.shoulderPivot.rotation.x = shoulderAngle;
        rec.forearmPivot.rotation.x = elbowBend;
        rec.jawPivot.rotation.x = jawAngle;
        updatePistonsBroadside(rec);
      } else {
        // Keel cradle pivots outward/down (negative rotation.x tilts local +Y toward local -Z = outboard away from ship!)
        rec.pivot.rotation.x = lerp(0.08, -1.46, e);
        updatePistonKeel(rec);
      }
    }
  }

  setClamps(0);
  return { group, setClamps };
}
