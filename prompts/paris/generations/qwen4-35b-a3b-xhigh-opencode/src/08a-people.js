// ================= people : placement =================
const people = [];
function addPerson(kind, x, y, z, extra = {}) {
  people.push(Object.assign({
    kind, x, y, z,
    yaw: rr(0, Math.PI * 2),
    ph: rr(0, Math.PI * 2),
    cloth: pick(CLOTH_TINTS),
    skin: pick(SKIN_TINTS),
    hat: rnd() < 0.72,
    parasol: rnd() < 0.3 ? pick(PARASOL_TINTS) : -1,
    spd: rr(0.5, 0.9),
  }, extra));
  return people[people.length - 1];
}
const _dark = (hex, f) => new THREE.Color(hex).multiplyScalar(f).getHex();

// rivet spots: y = surface they stand on
const RIVET_SPOTS = [
  new THREE.Vector3(TX + 8.2, 16.62, TZ + 8.2),
  new THREE.Vector3(TX - 8.4, 16.62, TZ + 1.5),
  new THREE.Vector3(TX + 1.5, 16.62, TZ - 8.6),
  new THREE.Vector3(TX - 4.0, 32.58, TZ - 4.0),
  new THREE.Vector3(TX + 0.2, 32.58, TZ + 3.2),
  new THREE.Vector3(TX - legHW(10) - 2.6, 6.29, TZ + legHW(10) + 2.6),
  new THREE.Vector3(TX + legHW(10) + 2.6, 11.49, TZ + legHW(10) + 2.6),
  new THREE.Vector3(TX - 9.0, 10.9, TZ - 9.0),
];
// spark emitters float a touch above the work point
const SPARK_POINTS = RIVET_SPOTS.map((p, i) => new THREE.Vector3(p.x + rr(-0.4, 0.4), p.y + rr(0.9, 1.5), p.z + rr(-0.4, 0.4)));

for (let s = 0; s < RIVET_SPOTS.length; s++) {
  const sp = RIVET_SPOTS[s];
  const n = 3 + (s % 2);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rr(-0.4, 0.4);
    const r = rr(1.0, 1.6);
    const px = sp.x + Math.cos(a) * r, pz = sp.z + Math.sin(a) * r;
    addPerson('rivet', px, sp.y, pz, { yaw: Math.atan2(sp.x - px, sp.z - pz), spot: s });
  }
}

// walkers on platform 1 (along the deck edges) and on the protruding plat-2 girders
{
  const d = 9.3;
  addPerson('walk', TX - d, 16.62, TZ, { seg: [TX - d, TZ - 8.5, TX - d, TZ + 8.5], spd: 0.05 });
  addPerson('walk', TX + d, 16.62, TZ, { seg: [TX + d, TZ - 8.5, TX + d, TZ + 8.5], spd: 0.062 });
  addPerson('walk', TX, 16.62, TZ - d, { seg: [TX - 8.5, TZ - d, TX + 8.5, TZ - d], spd: 0.045 });
  addPerson('walk', TX + 2, 16.62, TZ + d, { seg: [TX - 6, TZ + d, TX + 9, TZ + d], spd: 0.055 });
  addPerson('walk', TX - 2, 16.62, TZ + 6, { seg: [TX - 9, TZ + 6, TX + 9, TZ + 6], spd: 0.04 });
  addPerson('walk', TX + 5.5, 32.58, TZ - 4, { seg: [TX + 1.5, TZ - 4, TX + 7.5, TZ - 4], spd: 0.035 });
  addPerson('walk', TX + 5, 32.58, TZ + 4, { seg: [TX + 2, TZ + 4, TX + 7.8, TZ + 4], spd: 0.042 });
}
// yard walkers
{
  for (let i = 0; i < 14; i++) {
    let ax, az, bx, bz, tries = 0;
    do {
      ax = rr(-44, 34); az = rr(-44, 2);
      bx = ax + rr(-16, 16); bz = az + rr(-16, 16);
      tries++;
    } while (tries < 30 && (Math.hypot(ax - TX, az - TZ) < 16 || distToRiver(ax, az) < 10 ||
      Math.hypot(bx - TX, bz - TZ) < 16 || distToRiver(bx, bz) < 10));
    addPerson('walk', ax, 0, az, { seg: [ax, az, bx, bz], spd: rr(0.05, 0.11) });
  }
}
// scaffold workers (stand)
{
  addPerson('stand', TX - legHW(10) - 2.6, 6.29, TZ + legHW(10) + 2.6 + 0.4, {});
  addPerson('stand', TX - legHW(10) - 2.6 + 0.7, 6.29, TZ + legHW(10) + 2.6 - 0.5, { hat: false });
  addPerson('stand', TX + legHW(10) + 2.6, 11.49, TZ + legHW(10) + 2.6, {});
  addPerson('stand', TX - legHW(8) - 2.3, 8.44, TZ - legHW(8) - 2.3 + 0.5, { hat: false, parasol: -1 });
}
// onlooker crowds: quay promenades (3 clusters), bridge, front strip, yard edge
{
  const clusters = [0.2, 0.47, 0.76];
  for (const cu of clusters) {
    for (let k = 0; k < 24; k++) {
      const u = cu + rr(-0.055, 0.055);
      const f = riverFrame(Math.min(0.98, Math.max(0.02, u)));
      const side = rnd() < 0.5 ? 1 : -1;
      const off = side * rr(RIVER_HALF + QUAY_W + 1.2, RIVER_HALF + QUAY_W + 4.6);
      const px = f.p.x + f.nrm.x * off + rr(-1.4, 1.4);
      const pz = f.p.z + f.nrm.z * off + rr(-1.4, 1.4);
      if (!inIsland(px, pz, 3)) continue;
      if (Math.abs(px - BR.x) < 4 && Math.abs(pz - 38) < 13) continue;
      addPerson('stand', px, 0.05, pz, { yaw: Math.atan2(f.p.x - px, f.p.z - pz) + rr(-0.5, 0.5) });
    }
  }
  for (let k = 0; k < 7; k++) {
    const z = rr(30, 46);
    const px = BR.x + (rnd() < 0.5 ? -1.6 : 1.6);
    addPerson('stand', px, bridgeDeckY(z) + 0.45, z, {});
  }
  for (let k = 0; k < 10; k++) {
    let px = rr(-48, 48), tries = 0;
    do { px = rr(-48, 48); tries++; } while (tries < 20 && [-42, -28, 34, 47].some((bx) => Math.abs(px - bx) < 7.5));
    addPerson('stand', px, 0.05, rr(46.5, 50), { yaw: Math.PI + rr(-0.6, 0.6) });
  }
  for (let k = 0; k < 16; k++) {
    let px, pz, tries = 0;
    do { px = rr(-42, 30); pz = rr(-40, 0); tries++; }
    while (tries < 40 && (Math.hypot(px - TX, pz - TZ) < 17 || distToRiver(px, pz) < 10));
    addPerson('stand', px, 0.05, pz, {});
  }
}