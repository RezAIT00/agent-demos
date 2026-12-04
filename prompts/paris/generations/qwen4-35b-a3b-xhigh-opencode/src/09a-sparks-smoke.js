// ================= sparks, smoke, dust, pigeons =================
// --- rivet sparks ---
const sparkData = [];
{
  const perSpot = 9;
  for (let s = 0; s < SPARK_POINTS.length; s++) {
    for (let k = 0; k < perSpot; k++) {
      sparkData.push({
        e: s,
        off: rnd() * 0.62,
        vx: rr(-1.7, 1.7), vy: rr(1.4, 3.4), vz: rr(-1.7, 1.7),
      });
    }
  }
}
const sparks = new DynBatch(BOX, MAT.spark, sparkData.length, { shadow: false, receive: false });
const sparkGlow = new DynBatch(BOX, MAT.spark, SPARK_POINTS.length, { shadow: false, receive: false });
function poseSparks(t) {
  const C = 0.62;
  for (let i = 0; i < sparkData.length; i++) {
    const s = sparkData[i];
    const a = (((t + s.off) % C) + C) % C / C;
    const p = SPARK_POINTS[s.e];
    const tt = a * C;
    const sc = 0.045 + 0.115 * (1 - a);
    sparks.set(i,
      p.x + s.vx * tt,
      p.y + s.vy * tt - 5.2 * tt * tt,
      p.z + s.vz * tt,
      sc, sc, sc, a * 6, a * 4, 0);
  }
  sparks.flush();
  for (let i = 0; i < SPARK_POINTS.length; i++) {
    const p = SPARK_POINTS[i];
    const g = 0.16 + 0.07 * Math.sin(t * 8.5 + i * 2.1);
    sparkGlow.set(i, p.x, p.y - 0.55, p.z, g, g * 0.7, g);
  }
  sparkGlow.flush();
}

// --- smoke puffs ---
const _sv = new THREE.Vector3();
const _sq = new THREE.Quaternion();
const _ss = new THREE.Vector3();
const _se = new THREE.Euler();
class Smoke {
  constructor(count, opts = {}) {
    this.opts = Object.assign({ rise: 1.6, drift: new THREE.Vector3(0.5, 0, 0.2), spread: 0.5, scale: 1.1, life: 3.2, opacity: 0.42 }, opts);
    this.mat = MAT.smoke.clone();
    this.mat.opacity = this.opts.opacity;
    this.im = new DynBatch(BOX, this.mat, count, { shadow: false, receive: false });
    this.off = [];
    this.jit = [];
    for (let i = 0; i < count; i++) { this.off.push(rnd()); this.jit.push(new THREE.Vector3(rr(-1, 1), rr(-0.3, 1), rr(-1, 1)).multiplyScalar(this.opts.spread)); }
    this.im = this.im.im;
  }
  pose(t, origin) {
    const o = this.opts;
    for (let i = 0; i < this.off.length; i++) {
      const a = (((t / o.life) + this.off[i]) % 1 + 1) % 1;
      const tt = a * o.life;
      const s = o.scale * (0.25 + 0.85 * Math.sin(Math.PI * a));
      _sv.set(origin.x + o.drift.x * tt + this.jit[i].x * a, origin.y + o.rise * tt + this.jit[i].y * a * 0.5, origin.z + o.drift.z * tt + this.jit[i].z * a);
      _se.set(a * 2 + this.off[i] * 6, this.off[i] * 9 + t * 0.15, 0);
      _sq.setFromEuler(_se);
      _ss.set(s, s, s);
      this.im.setMatrixAt(i, dummy.matrix.compose(_sv, _sq, _ss));
    }
    this.im.instanceMatrix.needsUpdate = true;
  }
}
const smokeEngine = new Smoke(16, { rise: 1.7, drift: new THREE.Vector3(0.9, 0, 0.35), spread: 0.55, scale: 0.85, life: 3.4, opacity: 0.3 });
const smokeForge = new Smoke(8, { rise: 1.0, drift: new THREE.Vector3(0.4, 0, 0.2), spread: 0.3, scale: 0.5, life: 2.6, opacity: 0.28 });
const smokeRivetA = new Smoke(8, { rise: 0.8, drift: new THREE.Vector3(0.7, 0, 0.3), spread: 0.25, scale: 0.42, life: 2.2, opacity: 0.3 });
const smokeRivetB = new Smoke(8, { rise: 0.8, drift: new THREE.Vector3(-0.5, 0, 0.4), spread: 0.25, scale: 0.42, life: 2.2, opacity: 0.3 });
const smokeBoat1 = new Smoke(14, { rise: 1.5, drift: new THREE.Vector3(0.8, 0, 0.3), spread: 0.5, scale: 0.62, life: 2.8, opacity: 0.3 });
const smokeBoat2 = new Smoke(10, { rise: 1.3, drift: new THREE.Vector3(-0.6, 0, 0.25), spread: 0.45, scale: 0.5, life: 2.6, opacity: 0.28 });
for (const s of [smokeEngine, smokeForge, smokeRivetA, smokeRivetB, smokeBoat1, smokeBoat2]) scene.add(s.im);

// --- floating dust motes ---
const dustMat = new THREE.MeshBasicMaterial({ color: 0xffe9c4, transparent: true, opacity: 0.3, depthWrite: false });
const dust = new DynBatch(BOX, dustMat, 90, { shadow: false, receive: false });
const dustBase = [];
for (let i = 0; i < 90; i++) dustBase.push({ x: rr(-60, 60), y: rr(2, 46), z: rr(-50, 50), ph: rr(0, 6.28), s: rr(0.05, 0.11) });
function poseDust(t) {
  for (let i = 0; i < dustBase.length; i++) {
    const d = dustBase[i];
    dust.set(i,
      d.x + Math.sin(t * 0.11 + d.ph) * 2.4,
      d.y + Math.sin(t * 0.17 + d.ph * 2) * 1.1,
      d.z + Math.cos(t * 0.09 + d.ph) * 2.4,
      d.s, d.s, d.s, d.ph, t * 0.1 + d.ph, 0);
  }
  dust.flush();
}

// --- pigeons circling the tower ---
const BIRDS = [];
for (let i = 0; i < 26; i++) {
  BIRDS.push({
    r: rr(7, 24), y0: rr(18, 56), w: rr(0.3, 0.7) * (rnd() < 0.3 ? -1 : 1),
    ph: rr(0, 6.28), flap: rr(10, 15), col: pick(BIRD_TINTS),
  });
}
const birds = new DynBatch(BOX, MAT.bird, BIRDS.length * 3, { colors: BIRDS.flatMap((b) => [b.col, b.col, b.col]) });
function poseBirds(t) {
  for (let i = 0; i < BIRDS.length; i++) {
    const b = BIRDS[i];
    const ang = b.w * t + b.ph;
    const x = TX + Math.cos(ang) * b.r, z = TZ + Math.sin(ang) * b.r;
    const y = b.y0 + Math.sin(t * 0.5 + b.ph) * 1.6;
    const vx = -Math.sin(ang) * b.w, vz = Math.cos(ang) * b.w;
    const yaw = Math.atan2(vx, vz);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = fz, rz = -fx; // right vector
    birds.set(i * 3, x, y, z, 0.3, 0.26, 0.55, yaw);
    const flap = Math.sin(t * b.flap + b.ph) * 0.8;
    dummy.position.set(x + rx * 0.22, y + 0.06, z + rz * 0.22);
    dummy.rotation.set(0, yaw, -Math.abs(flap) - 0.15, 'YZX');
    dummy.scale.set(0.36, 0.05, 0.2);
    dummy.updateMatrix(); birds.im.setMatrixAt(i * 3 + 1, dummy.matrix);
    dummy.position.set(x - rx * 0.22, y + 0.06, z - rz * 0.22);
    dummy.rotation.set(0, yaw, Math.abs(flap) + 0.15, 'YZX');
    dummy.updateMatrix(); birds.im.setMatrixAt(i * 3 + 2, dummy.matrix);
  }
  birds.flush();
}