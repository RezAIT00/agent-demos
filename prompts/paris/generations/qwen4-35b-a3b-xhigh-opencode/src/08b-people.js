// ================= people : rendering & posing =================
const NP = people.length;
const pLegs = new DynBatch(BOX, MAT.cloth, NP, { colors: people.map((p) => _dark(p.cloth, 0.55)) });
const pTorso = new DynBatch(BOX, MAT.cloth, NP, { colors: people.map((p) => p.cloth) });
const pHead = new DynBatch(BOX, MAT.skin, NP, { colors: people.map((p) => p.skin) });
const pHat = new DynBatch(CYL, MAT.cloth, NP, { colors: people.map(() => pick(HAT_TINTS)) });
const pBrim = new DynBatch(CYL, MAT.cloth, NP, { colors: people.map(() => pick(HAT_TINTS)) });
const pParasol = new DynBatch(CYL, MAT.cloth, NP, { colors: people.map((p) => (p.parasol >= 0 ? p.parasol : 0x000000)) });
const pArm = new DynBatch(BOX, MAT.cloth, NP, { colors: people.map((p) => _dark(p.cloth, 0.8)) });
const pHammer = new DynBatch(BOX, new THREE.MeshStandardMaterial({ color: 0x35322e, metalness: 0.6, roughness: 0.45 }), NP);

const frac1 = (x) => x - Math.floor(x);
function posePeople(t) {
  for (let i = 0; i < NP; i++) {
    const p = people[i];
    let x = p.x, y = p.y, z = p.z, yaw = p.yaw;
    if (p.kind === 'walk') {
      const [ax, az, bx, bz] = p.seg;
      const w = 1 - Math.abs(1 - 2 * frac1(t * p.spd + p.ph * 0.16));
      x = ax + (bx - ax) * w; z = az + (bz - az) * w;
      const fwd = Math.sin(2 * Math.PI * (t * p.spd + p.ph * 0.16)) >= 0;
      yaw = Math.atan2(bx - ax, bz - az) + (fwd ? 0 : Math.PI);
      y += Math.abs(Math.sin(t * 6.5 + p.ph)) * 0.05;
    } else if (p.kind === 'stand') {
      yaw += 0.08 * Math.sin(t * 1.15 + p.ph);
      y += 0.015 * Math.sin(t * 2.3 + p.ph * 2);
    } else { // rivet
      const hit = Math.pow(Math.max(0, Math.sin(t * 6.2 + p.ph * 3)), 2);
      y += hit * 0.035;
    }
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    // legs + torso + head
    pLegs.set(i, x, y + 0.26, z, 0.34, 0.52, 0.26, yaw);
    pTorso.set(i, x, y + 0.72, z, 0.44, 0.5, 0.3, yaw);
    pHead.set(i, x, y + 1.11, z, 0.27, 0.27, 0.27, yaw);
    // hat
    if (p.hat) {
      pHat.set(i, x, y + 1.36, z, 0.33, 0.26, 0.33, yaw);
      pBrim.set(i, x, y + 1.24, z, 0.5, 0.05, 0.5, yaw);
    } else { pHat.hide(i); pBrim.hide(i); }
    // parasol
    if (p.parasol >= 0) {
      const rx = cy * 0.38, rz = -sy * 0.38;
      pParasol.set(i, x + rx, y + 1.22 + 0.03 * Math.sin(t * 1.4 + p.ph), z + rz, 0.92, 0.06, 0.92, yaw + 0.2 * Math.sin(t * 0.8 + p.ph));
    } else pParasol.hide(i);
    // arm + hammer for riveters
    if (p.kind === 'rivet') {
      const a = -0.3 + 1.45 * Math.pow(Math.max(0, Math.sin(t * 6.2 + p.ph * 3)), 2);
      const sa = Math.sin(a), ca = Math.cos(a);
      dummy.position.set(x + sy * sa * 0.26, y + 0.92 - ca * 0.26, z + cy * sa * 0.26);
      dummy.rotation.set(-a, yaw, 0, 'YXZ');
      dummy.scale.set(0.11, 0.52, 0.11);
      dummy.updateMatrix();
      pArm.im.setMatrixAt(i, dummy.matrix);
      pHammer.set(i, x + sy * sa * 0.56, y + 0.92 - ca * 0.56, z + cy * sa * 0.56, 0.18, 0.15, 0.18, yaw);
    } else { pArm.hide(i); pHammer.hide(i); }
  }
  pLegs.flush(); pTorso.flush(); pHead.flush(); pHat.flush(); pBrim.flush();
  pParasol.flush(); pArm.flush(); pHammer.flush();
}