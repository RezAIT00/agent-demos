// ---------------------------------------------------------------- walking the house yourself
const circle = (x, z, r) => (p) => {
  const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
  if (d < r) { p.x = x + (dx / (d || 1)) * r; p.z = z + (dz / (d || 1)) * r; }
};
const block = (x0, z0, x1, z1, pad = 0.18) => (p) => {
  if (p.x > x0 - pad && p.x < x1 + pad && p.z > z0 - pad && p.z < z1 + pad) {
    const d = [p.x - (x0 - pad), x1 + pad - p.x, p.z - (z0 - pad), z1 + pad - p.z];
    const m = Math.min(...d);
    if (m === d[0]) p.x = x0 - pad; else if (m === d[1]) p.x = x1 + pad; else if (m === d[2]) p.z = z0 - pad; else p.z = z1 + pad;
  }
};
const EYE = 1.55;

// walkable surfaces on the roof: [test(x,z) -> height | null, kind]
function roofFloors(x, z) {
  const out = [[0, 'ground', 1]];
  const inR = (x0, z0, x1, z1) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  const { y, x4, zEnd } = STAIR;
  if (inR(-3.7, -3.62, -2.3, -2.22)) out.push([y[0], 'ring', 1]);
  if (inR(-2.3, -3.62, 2.3, -2.38)) out.push([stairHeight(0, (x + 2.3) / 4.6), 'ring', 1]);
  if (inR(2.3, -3.62, 3.62, -2.3)) out.push([y[1], 'ring', 1]);
  if (inR(2.38, -2.3, 3.62, 2.3)) out.push([stairHeight(1, (z + 2.3) / 4.6), 'ring', 1]);
  if (inR(2.3, 2.3, 3.62, 3.62)) out.push([y[2], 'ring', 1]);
  if (inR(x4 + 0.7, 2.38, 2.3, 3.62)) out.push([stairHeight(2, (2.3 - x) / (2.3 - x4 - 0.7)), 'ring', 1]);
  if (inR(x4 - 0.62, 2.3, x4 + 0.7, 3.62)) out.push([y[3], 'ring', 1]);
  const s = F4.scaleAt(z);
  if (z <= 2.3 && z >= zEnd - 0.12 && Math.abs(x - x4) <= 0.62 * s) {
    let i = 0; while (i < STAIR.n[3] - 1 && z < F4.zs[i + 1]) i++;
    out.push([y[3] + (i + 1) * STAIR.rise, 'ring', s]);
  }
  if (inR(-27.2, -21.4, -23.9, -18.0)) out.push([17.0, 'tower', 1]);
  if (inR(LIB_DOOR.pos.x - 1.3, LIB_DOOR.pos.z - 1.3, LIB_DOOR.pos.x + 1.3, LIB_DOOR.pos.z + 1.3)) out.push([17.0, 'tower', 1]);
  return out;
}

class Walker {
  constructor(engine, path) {
    this.engine = engine; this.path = path;
    this.active = false; this.dive = null;
    this.keys = new Set();
    const c = engine.cells;
    this.colliders = {
      patio: [circle(FOUNT.x, FOUNT.z, 1.5), block(-3.9, -3.9, -3.5, -0.9), block(-2.3, -3.9, -1.9, -0.9), circle(4.55, -3.95, 1.05), circle(4.75, 4.1, 1.0), circle(-4.9, 3.7, 0.75), circle(-4.5, 1.35, 0.8),
        block(-5.2, -6.64, -4.8, -6.3), block(-2.3, -6.64, -1.0, -6.3), block(1.5, -6.64, 2.8, -6.3), block(5.3, -6.64, 7.0, -6.3)],
      gallery: [], gravity: [], roof: [block(-3.72, -2.3, -2.3, 2.3, 0)], library: [circle(SCULPT.centre.x, SCULPT.centre.z, 0.42), circle(-2.95, -1.95, 0.6), circle(2.75, 2.0, 0.6)],
    };
    // Walk mode only: little doors at the feet of the towers lead up to their tops.
    const roof = c.roof;
    const door = archOutline(0, -0.03, 1.1, 1.68, 'round', 18);
    const lib = LIB_DOOR.pos;
    this.extraDoors = [
      ...linkPortals(roof, frameM(-2.35, 0, -3.73, Math.PI), roof, frameM(-2.95, STAIR.y0, -3.5, Math.PI), door, { name: 'tower-door' }),
      ...linkPortals(roof, frameM(lib.x, 0, lib.z - 1.13, Math.PI), roof, frameM(lib.x - LIB_DOOR.travel.x * 0.75, lib.y, lib.z - LIB_DOOR.travel.z * 0.75, Math.atan2(-LIB_DOOR.travel.x, -LIB_DOOR.travel.z)), door, { name: 'lookout-door' }),
    ];
    for (const p of this.extraDoors) { p.enabled = false; p.noMini = true; }
  }
  // only the way in at ground level is open: nothing hangs in the air on the landings above
  setDoors(on) { this.extraDoors.forEach((p, i) => { p.enabled = on && i % 2 === 0; }); }

  // take over from wherever the tour camera is
  startFrom(st) {
    const f = V3(0, 0, -1).applyQuaternion(st.quat);
    const cell = st.cell;
    this.cell = cell; this.k = 1; this.dive = null;
    this.pos = st.pos.clone();
    this.up = V3(0, 1, 0);
    if (cell.name === 'gravity') {
      const u = V3(0, 1, 0).applyQuaternion(st.quat);
      const faces = [V3(0, 1, 0), V3(-1, 0, 0), V3(0, 0, 1), V3(0, -1, 0), V3(1, 0, 0), V3(0, 0, -1)];
      this.up = faces.reduce((a, b) => (b.dot(u) > a.dot(u) ? b : a)).clone();
    }
    this.upShown = this.up.clone();
    this.head = f.clone().sub(this.up.clone().multiplyScalar(f.dot(this.up)));
    if (this.head.lengthSq() < 1e-3) this.head = V3(1, 0, 0).sub(this.up.clone().multiplyScalar(this.up.x));
    this.head.normalize();
    this.pitch = clamp(Math.asin(clamp(f.dot(this.up), -1, 1)), -1.2, 1.2);
    // inside the shrunken part of the dive: continue from the courtyard or library at full size
    if (st.visit === this.path.visits.length - 1) this.pos.set(1.1, EYE, 5.4);
    if (this.path.visits[st.visit].dive) this.pos.set(-0.3, EYE, 1.2);
    this.active = true; this.setDoors(true);
    this.land(true);
  }
  stop() { this.active = false; this.setDoors(false); }
  look(dx, dy) {
    this.head.applyAxisAngle(this.up, -dx * 0.0035).normalize();
    this.pitch = clamp(this.pitch - dy * 0.0035, -1.35, 1.35);
  }
  land(snap) {
    const p = this.pos, n = this.cell.name;
    let floor = 0, s = 1, kind = 'ground';
    if (n === 'gravity') return;
    if (n === 'patio') floor = p.z < -6.5 ? 0.14 : 0;
    if (n === 'roof') {
      const feet = p.y - EYE * this.k;
      const c = roofFloors(p.x, p.z).filter((q) => q[0] <= feet + (snap ? 1.2 : 0.5));
      const best = c.reduce((a, b) => (b[0] > a[0] ? b : a), [0, 'ground', 1]);
      [floor, kind, s] = best;
    }
    this.kind = kind; this.floorY = floor; this.eyeH = EYE * s;
    if (snap) p.y = floor + this.eyeH;
  }
  tryMove(delta) {
    const before = this.pos.clone();
    const p = before.clone().add(delta);
    const n = this.cell.name;
    // doorways first: crossing one carries us (and our sense of direction and size) through
    for (const q of this.cell.portals) {
      if (q.enabled === false) continue;
      if (portalCrossed(q, before, p.clone().addScaledVector(q.normal, -0.03), 0.12)) { this.pos.copy(p); this.through(q); return; }
    }
    if (n === 'gravity') { this.pos.copy(p); this.boundGravity(delta); return; }
    for (const col of this.colliders[n] || []) if (n !== 'roof' || this.kind === 'ground') col(p);
    const open = (x0, x1, z) => p.x > x0 && p.x < x1;
    if (n === 'patio') {
      const inDoor = Math.abs(p.z - GDOOR.z) < 0.62;
      p.x = clamp(p.x, -6.72, inDoor ? 7.2 : 6.72); p.z = clamp(p.z, -7.75, 7.75);
    } else if (n === 'gallery') {
      const atEnd = Math.abs(p.x) < 0.5;
      p.x = clamp(p.x, -1.2, 0.95); p.z = clamp(p.z, atEnd ? -30.05 : -29.55, atEnd ? 0.05 : -0.45);
    } else if (n === 'library') {
      const inWin = Math.abs(p.x) < 1.35, inDoor = Math.abs(p.z - LIB.door.z) < 0.55;
      p.x = clamp(p.x, inDoor ? -4.42 : -3.85, 3.55); p.z = clamp(p.z, inWin ? -3.55 : -2.95, inWin ? 3.55 : 2.95);
      const t = MODEL.table;
      if (Math.hypot(p.x - t.x, p.z - t.z) < 1.18) {
        if (this.forwardHeld) { this.startDive(); return; }
        circle(t.x, t.z, 1.18)(p);
      }
    } else if (n === 'roof') {
      p.x = clamp(p.x, -63, 23); p.z = clamp(p.z, -61, 23);
      const feet = before.y - this.eyeH;
      const reach = (x, z) => roofFloors(x, z).some((q) => Math.abs(q[0] - feet) < 0.5 && q[1] === this.kind);
      if (this.kind === 'ring' && !reach(p.x, p.z)) {
        if (reach(p.x, before.z)) p.z = before.z; else if (reach(before.x, p.z)) p.x = before.x; else return;
      }
    }
    this.pos.copy(p);
  }
  through(q) {
    // finish the step: end up just beyond the doorway's plane, so we never bounce straight back
    const d = this.pos.clone().sub(q.origin).dot(q.normal);
    this.pos.addScaledVector(q.normal, -(d + 0.045));
    this.pos.applyMatrix4(q.M);
    const R = M4().extractRotation(q.M);
    this.head.applyMatrix4(R).normalize(); this.up.applyMatrix4(R).normalize();
    this.cell = q.to;
    if (this.cell.name !== 'gravity') {
      const f = this.head.clone().multiplyScalar(Math.cos(this.pitch)).addScaledVector(this.up, Math.sin(this.pitch));
      this.up.set(0, 1, 0);
      this.head = f.clone().setY(0).normalize();
      this.pitch = clamp(Math.asin(clamp(f.y, -1, 1)), -1.35, 1.35);
    } else {
      this.up.set(0, 1, 0);
      this.head.setY(0).normalize();
      this.pos.y = EYE;
    }
    this.upShown.copy(this.up);
    this.k = 1;
    if (this.cell.name === 'roof') this.land(true);
    else this.land(false);
  }
  // Inside the cube: walking into a wall makes that wall the floor.
  boundGravity(delta) {
    const p = this.pos, u = this.up, H = EYE + 0.05;
    const faces = [
      { n: V3(0, 1, 0), d: (q) => q.y }, { n: V3(0, -1, 0), d: (q) => 10 - q.y }, { n: V3(1, 0, 0), d: (q) => q.x + 5 },
      { n: V3(-1, 0, 0), d: (q) => 5 - q.x }, { n: V3(0, 0, 1), d: (q) => q.z + 5 }, { n: V3(0, 0, -1), d: (q) => 5 - q.z },
    ];
    for (const f of faces) {
      const along = f.n.dot(u);
      if (Math.abs(along) > 0.5) continue;
      const dist = f.d(p);
      // the two doorways must stay walkable
      const westDoor = f.n.x === 1 && u.y === 1 && Math.abs(p.z) < 0.68;
      const ceilDoor = f.n.y === -1 && u.x === -1 && Math.abs(p.z) < 0.68;
      if (westDoor || ceilDoor) continue;
      if (dist < 1.0) {
        if (delta.dot(f.n) < -1e-5) {
          const rot = new THREE.Quaternion().setFromUnitVectors(u.clone(), f.n.clone());
          this.head.applyQuaternion(rot).normalize();
          this.up.copy(f.n);
          return;
        }
        p.addScaledVector(f.n, 1.0 - dist);
      }
    }
    // keep eye height above whichever face is the floor now
    const cur = faces.find((f) => f.n.dot(this.up) > 0.9);
    const dist = cur.d(p);
    p.addScaledVector(cur.n, (H - dist) * 0.12);
    for (const f of faces) {
      const door = (f.n.x === 1 && this.up.y === 1 && Math.abs(p.z) < 0.68) || (f.n.y === -1 && this.up.x === -1 && Math.abs(p.z) < 0.68);
      if (!door && Math.abs(f.n.dot(this.up)) < 0.5 && f.d(p) < 0.35) p.addScaledVector(f.n, 0.35 - f.d(p));
    }
  }
  startDive() { this.dive = { t: 0, from: this.pos.clone(), q: this.quat() }; }
  update(dt) {
    if (this.dive) { this.dive.t += dt; if (this.dive.t >= 2.6) this.endDive(); return; }
    const k = this.keys;
    let fw = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0), sd = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    this.forwardHeld = fw > 0;
    if (fw || sd) {
      const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 5.2 : 2.3) * dt;
      const right = this.head.clone().cross(this.up).normalize();
      const d = this.head.clone().multiplyScalar(fw).addScaledVector(right, sd).normalize().multiplyScalar(speed);
      const steps = Math.max(1, Math.ceil(speed / 0.06));
      for (let i = 0; i < steps && !this.dive; i++) {
        // after a doorway the heading changes, so rebuild the step each time
        const r2 = this.head.clone().cross(this.up).normalize();
        this.tryMove(this.head.clone().multiplyScalar(fw).addScaledVector(r2, sd).normalize().multiplyScalar(speed / steps));
      }
    }
    if (this.cell.name !== 'gravity') {
      this.land(false);
      const target = this.floorY + this.eyeH;
      const dy = target - this.pos.y;
      this.pos.y += dy > 0 ? dy * Math.min(1, dt * 16) : Math.max(dy, -dt * (3 + Math.abs(dy) * 3));
    }
    this.upShown.lerp(this.up, Math.min(1, dt * 7)).normalize();
  }
  quat() {
    const up = this.upShown;
    const head = this.head.clone().sub(up.clone().multiplyScalar(this.head.dot(up))).normalize();
    const f = head.multiplyScalar(Math.cos(this.pitch)).addScaledVector(up, Math.sin(this.pitch)).normalize();
    const right = f.clone().cross(up).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(M4().makeBasis(right, right.clone().cross(f), f.clone().negate()));
  }
  // The same dive the tour makes: an exponential fall into the model, ending full size in the courtyard.
  endDive() {
    const last = this.path.state(0);
    this.cell = last.cell; this.pos = last.pos.clone();
    const f = V3(0, 0, -1).applyQuaternion(last.quat);
    this.up.set(0, 1, 0); this.upShown.set(0, 1, 0);
    this.head = f.clone().setY(0).normalize(); this.pitch = Math.asin(f.y);
    this.dive = null; this.kind = 'ground';
  }
  state(tau) {
    const base = { tau, cell: this.cell, k: this.k, fov: 68, focus: 5, aperture: 2, exposure: { patio: 0.95, gallery: 1.4, gravity: 1.42, roof: 0.83, library: 1.32 }[this.cell.name], bloom: 0.07 };
    if (this.dive) {
      const u = smoother(this.dive.t / 2.6), sg = Math.pow(MODEL.scale, 1 - u);
      const end = this.path.state(0);
      const endW = end.pos.clone().applyMatrix4(MODEL.G.clone().invert());
      const w = this.dive.from.clone().lerp(endW, u);
      const k = sg / MODEL.scale;
      const pos = MODEL.Fs.clone().addScaledVector(w.sub(MODEL.Fs), k);
      const qEnd = new THREE.Quaternion().setFromRotationMatrix(M4().extractRotation(MODEL.G).invert()).multiply(end.quat);
      return Object.assign(base, { pos, k, quat: this.dive.q.clone().slerp(qEnd, smooth(0, 0.75, this.dive.t / 2.6)), fov: lerp(68, end.fov, u), focus: 4.5, exposure: lerp(1.32, 1.0, u) });
    }
    return Object.assign(base, { pos: this.pos.clone(), quat: this.quat() });
  }
}
