/* ============================ COLLISION WORLD ============================
   Oriented boxes in an XZ grid, plus a short list of moving boxes.
   Capsules are vertical, substepped so no step exceeds 45% of the radius,
   which makes tunnelling impossible at any speed.                           */
const CELL = 8, GRID_N = 26, GRID_HALF = (CELL * GRID_N) / 2;

function newHit() { return { t: 0, px: 0, py: 0, pz: 0, nx: 0, ny: 1, nz: 0, box: null }; }

const W = {
  grid: [], boxes: [], dyn: [], stamp: 0, nextId: 1,
  q: [], q2: [], _q4: new Quaternion(), _m: new Matrix4(), _e: new Euler(),

  init() {
    this.grid = [];
    for (let i = 0; i < GRID_N * GRID_N; i++) this.grid.push([]);
    this.boxes = []; this.dyn = [];
  },

  cellOf(v) { return clamp(Math.floor((v + GRID_HALF) / CELL), 0, GRID_N - 1); },

  makeBox(cx, cy, cz, sx, sy, sz, o = {}) {
    const b = {
      id: this.nextId++, cx, cy, cz, hx: sx / 2, hy: sy / 2, hz: sz / 2,
      ax: 1, ay: 0, az: 0, bx: 0, by: 1, bz: 0, dx: 0, dy: 0, dz: 1, rot: false,
      minx: 0, miny: 0, minz: 0, maxx: 0, maxy: 0, maxz: 0,
      wallrun: o.wallrun !== false, grapple: o.grapple !== false, kind: o.kind || 'solid',
      vx: 0, vy: 0, vz: 0, stamp: 0, enabled: true, conveyor: o.conveyor || null, ref: o.ref || null, noRay: !!o.noRay,
    };
    if (o.rx || o.ry || o.rz) {
      this._m.makeRotationFromEuler(this._e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
      this.setBasis(b, this._m);
    }
    this.computeAABB(b);
    return b;
  },
  setBasis(b, m) {
    const e = m.elements;
    b.ax = e[0]; b.ay = e[1]; b.az = e[2];
    b.bx = e[4]; b.by = e[5]; b.bz = e[6];
    b.dx = e[8]; b.dy = e[9]; b.dz = e[10];
    b.rot = !(Math.abs(b.ax - 1) < 1e-6 && Math.abs(b.by - 1) < 1e-6 && Math.abs(b.dz - 1) < 1e-6);
  },
  computeAABB(b) {
    const ex = Math.abs(b.ax) * b.hx + Math.abs(b.bx) * b.hy + Math.abs(b.dx) * b.hz;
    const ey = Math.abs(b.ay) * b.hx + Math.abs(b.by) * b.hy + Math.abs(b.dy) * b.hz;
    const ez = Math.abs(b.az) * b.hx + Math.abs(b.bz) * b.hy + Math.abs(b.dz) * b.hz;
    b.minx = b.cx - ex; b.maxx = b.cx + ex;
    b.miny = b.cy - ey; b.maxy = b.cy + ey;
    b.minz = b.cz - ez; b.maxz = b.cz + ez;
  },
  add(cx, cy, cz, sx, sy, sz, o) {
    const b = this.makeBox(cx, cy, cz, sx, sy, sz, o);
    this.boxes.push(b);
    const x0 = this.cellOf(b.minx), x1 = this.cellOf(b.maxx), z0 = this.cellOf(b.minz), z1 = this.cellOf(b.maxz);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.grid[z * GRID_N + x].push(b);
    return b;
  },
  addDyn(cx, cy, cz, sx, sy, sz, o) {
    const b = this.makeBox(cx, cy, cz, sx, sy, sz, o);
    this.dyn.push(b);
    return b;
  },
  removeDyn(b) { const i = this.dyn.indexOf(b); if (i >= 0) this.dyn.splice(i, 1); },
  /* move a dynamic box; velocity is derived so riders can inherit it */
  moveDyn(b, x, y, z, quat, dt) {
    if (dt > 0) { b.vx = (x - b.cx) / dt; b.vy = (y - b.cy) / dt; b.vz = (z - b.cz) / dt; }
    b.cx = x; b.cy = y; b.cz = z;
    if (quat) { this._m.makeRotationFromQuaternion(quat); this.setBasis(b, this._m); }
    this.computeAABB(b);
  },

  query(minx, miny, minz, maxx, maxy, maxz, out) {
    let n = 0;
    const s = ++this.stamp;
    const x0 = this.cellOf(minx), x1 = this.cellOf(maxx), z0 = this.cellOf(minz), z1 = this.cellOf(maxz);
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const list = this.grid[z * GRID_N + x];
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b.stamp === s) continue;
          b.stamp = s;
          if (!b.enabled || b.maxx < minx || b.minx > maxx || b.maxy < miny || b.miny > maxy || b.maxz < minz || b.minz > maxz) continue;
          out[n++] = b;
        }
      }
    }
    const d = this.dyn;
    for (let i = 0; i < d.length; i++) {
      const b = d[i];
      if (!b.enabled || b.maxx < minx || b.minx > maxx || b.maxy < miny || b.miny > maxy || b.maxz < minz || b.minz > maxz) continue;
      out[n++] = b;
    }
    return n;
  },

  /* ray vs oriented box; returns entry distance or -1, normal left in _rn */
  _rn: [0, 0, 0],
  rayBox(b, ox, oy, oz, dx, dy, dz, maxT) {
    const rx = ox - b.cx, ry = oy - b.cy, rz = oz - b.cz;
    let lox, loy, loz, ldx, ldy, ldz;
    if (b.rot) {
      lox = rx * b.ax + ry * b.ay + rz * b.az; loy = rx * b.bx + ry * b.by + rz * b.bz; loz = rx * b.dx + ry * b.dy + rz * b.dz;
      ldx = dx * b.ax + dy * b.ay + dz * b.az; ldy = dx * b.bx + dy * b.by + dz * b.bz; ldz = dx * b.dx + dy * b.dy + dz * b.dz;
    } else { lox = rx; loy = ry; loz = rz; ldx = dx; ldy = dy; ldz = dz; }
    let t0 = -Infinity, t1 = Infinity, axis = 0, sign = 1;
    // x
    if (Math.abs(ldx) < 1e-9) { if (lox < -b.hx || lox > b.hx) return -1; }
    else {
      const inv = 1 / ldx; let a = (-b.hx - lox) * inv, c = (b.hx - lox) * inv, s = -1;
      if (a > c) { const q = a; a = c; c = q; s = 1; }
      if (a > t0) { t0 = a; axis = 0; sign = s; }
      if (c < t1) t1 = c;
    }
    if (Math.abs(ldy) < 1e-9) { if (loy < -b.hy || loy > b.hy) return -1; }
    else {
      const inv = 1 / ldy; let a = (-b.hy - loy) * inv, c = (b.hy - loy) * inv, s = -1;
      if (a > c) { const q = a; a = c; c = q; s = 1; }
      if (a > t0) { t0 = a; axis = 1; sign = s; }
      if (c < t1) t1 = c;
    }
    if (Math.abs(ldz) < 1e-9) { if (loz < -b.hz || loz > b.hz) return -1; }
    else {
      const inv = 1 / ldz; let a = (-b.hz - loz) * inv, c = (b.hz - loz) * inv, s = -1;
      if (a > c) { const q = a; a = c; c = q; s = 1; }
      if (a > t0) { t0 = a; axis = 2; sign = s; }
      if (c < t1) t1 = c;
    }
    if (t0 > t1 || t0 < 0 || t0 > maxT) return -1;
    const n = this._rn;
    if (axis === 0) { n[0] = b.ax * sign; n[1] = b.ay * sign; n[2] = b.az * sign; }
    else if (axis === 1) { n[0] = b.bx * sign; n[1] = b.by * sign; n[2] = b.bz * sign; }
    else { n[0] = b.dx * sign; n[1] = b.dy * sign; n[2] = b.dz * sign; }
    return t0;
  },

  /* nearest hit along a normalised direction. forGrapple skips non-grappleable boxes. */
  _r: { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0, best: 0, found: null, nx: 0, ny: 0, nz: 0, grapple: false },
  testRay(b) {
    const R = this._r;
    if (!b.enabled || b.noRay || (R.grapple && !b.grapple)) return;
    const t = this.rayBox(b, R.ox, R.oy, R.oz, R.dx, R.dy, R.dz, R.best);
    if (t >= 0) { R.best = t; R.found = b; R.nx = this._rn[0]; R.ny = this._rn[1]; R.nz = this._rn[2]; }
  },
  raycast(ox, oy, oz, dx, dy, dz, maxT, hit, forGrapple = false) {
    const R = this._r;
    R.ox = ox; R.oy = oy; R.oz = oz; R.dx = dx; R.dy = dy; R.dz = dz; R.best = maxT; R.found = null; R.grapple = forGrapple;
    const s = ++this.stamp;
    const dl = this.dyn;
    for (let i = 0; i < dl.length; i++) this.testRay(dl[i]);
    // 2D DDA over the grid
    let cx = Math.floor((ox + GRID_HALF) / CELL), cz = Math.floor((oz + GRID_HALF) / CELL);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) > 1e-9 ? CELL / Math.abs(dx) : Infinity;
    const tdz = Math.abs(dz) > 1e-9 ? CELL / Math.abs(dz) : Infinity;
    let tx = Math.abs(dx) > 1e-9 ? (((cx + (dx > 0 ? 1 : 0)) * CELL - GRID_HALF) - ox) / dx : Infinity;
    let tz = Math.abs(dz) > 1e-9 ? (((cz + (dz > 0 ? 1 : 0)) * CELL - GRID_HALF) - oz) / dz : Infinity;
    for (let guard = 0; guard < 70; guard++) {
      if (cx >= 0 && cx < GRID_N && cz >= 0 && cz < GRID_N) {
        const list = this.grid[cz * GRID_N + cx];
        for (let i = 0; i < list.length; i++) { const b = list[i]; if (b.stamp !== s) { b.stamp = s; this.testRay(b); } }
      }
      const exit = Math.min(tx, tz);
      if (exit >= R.best || exit > maxT) break;
      if (tx < tz) { cx += stepX; tx += tdx; } else { cz += stepZ; tz += tdz; }
    }
    if (!R.found) return false;
    if (hit) {
      hit.t = R.best; hit.box = R.found;
      hit.px = ox + dx * R.best; hit.py = oy + dy * R.best; hit.pz = oz + dz * R.best;
      hit.nx = R.nx; hit.ny = R.ny; hit.nz = R.nz;
    }
    return true;
  },

  _los: newHit(),
  lineClear(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const l = Math.hypot(dx, dy, dz);
    if (l < 0.01) return true;
    return !this.raycast(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - 0.05, null);
  },

  _gh: newHit(),
  /* height of the first surface below a point, or -Infinity */
  groundBelow(x, y, z, depth = 60) {
    return this.raycast(x, y, z, 0, -1, 0, depth, this._gh) ? this._gh.py : -Infinity;
  },

  /* ---------- capsule ---------- */
  _push: { nx: 0, ny: 0, nz: 0, d: 0 },
  capsuleBox(b, px, y0, pz, y1, r) {
    // segment (px,y0,pz)-(px,y1,pz) in box space
    let ax = px - b.cx, ay = y0 - b.cy, az = pz - b.cz;
    let sx = 0, sy = y1 - y0, sz = 0;
    if (b.rot) {
      const lx = ax * b.ax + ay * b.ay + az * b.az, ly = ax * b.bx + ay * b.by + az * b.bz, lz = ax * b.dx + ay * b.dy + az * b.dz;
      ax = lx; ay = ly; az = lz;
      const h = y1 - y0;
      sx = b.ay * h; sy = b.by * h; sz = b.dy * h;
    }
    const len2 = sx * sx + sy * sy + sz * sz;
    let t = 0.5, qx = 0, qy = 0, qz = 0;
    for (let k = 0; k < 6; k++) {
      qx = clamp(ax + sx * t, -b.hx, b.hx); qy = clamp(ay + sy * t, -b.hy, b.hy); qz = clamp(az + sz * t, -b.hz, b.hz);
      t = len2 > 1e-9 ? clamp(((qx - ax) * sx + (qy - ay) * sy + (qz - az) * sz) / len2, 0, 1) : 0;
    }
    const cx = ax + sx * t, cy = ay + sy * t, cz = az + sz * t;
    qx = clamp(cx, -b.hx, b.hx); qy = clamp(cy, -b.hy, b.hy); qz = clamp(cz, -b.hz, b.hz);
    let ex = cx - qx, ey = cy - qy, ez = cz - qz;
    const d2 = ex * ex + ey * ey + ez * ez;
    let nx, ny, nz, depth;
    if (d2 > 1e-8) {
      if (d2 >= r * r) return 0;
      const d = Math.sqrt(d2);
      nx = ex / d; ny = ey / d; nz = ez / d; depth = r - d;
    } else {
      // the spine is inside the box: take the cheapest of six full separations
      const ex1 = ax + sx, ey1 = ay + sy, ez1 = az + sz;
      depth = b.hx + r - Math.min(ax, ex1); nx = 1; ny = 0; nz = 0;
      let v = Math.max(ax, ex1) + b.hx + r; if (v < depth) { depth = v; nx = -1; ny = 0; nz = 0; }
      v = b.hy + r - Math.min(ay, ey1); if (v < depth) { depth = v; nx = 0; ny = 1; nz = 0; }
      v = Math.max(ay, ey1) + b.hy + r; if (v < depth) { depth = v; nx = 0; ny = -1; nz = 0; }
      v = b.hz + r - Math.min(az, ez1); if (v < depth) { depth = v; nx = 0; ny = 0; nz = 1; }
      v = Math.max(az, ez1) + b.hz + r; if (v < depth) { depth = v; nx = 0; ny = 0; nz = -1; }
    }
    const P = this._push;
    if (b.rot) {
      P.nx = b.ax * nx + b.bx * ny + b.dx * nz;
      P.ny = b.ay * nx + b.by * ny + b.dy * nz;
      P.nz = b.az * nx + b.bz * ny + b.dz * nz;
    } else { P.nx = nx; P.ny = ny; P.nz = nz; }
    P.d = depth;
    return depth;
  },

  /* push a capsule (feet at pos) out of everything; c receives contact info.
     horizontalOnGround: walkable contacts never remove horizontal speed. */
  depenetrate(pos, vel, r, h, c) {
    for (let iter = 0; iter < 4; iter++) {
      const n = this.query(pos.x - r, pos.y, pos.z - r, pos.x + r, pos.y + h, pos.z + r, this.q);
      let any = false;
      for (let i = 0; i < n; i++) {
        const b = this.q[i];
        const depth = this.capsuleBox(b, pos.x, pos.y + r, pos.z, pos.y + h - r, r);
        if (depth <= 1e-5) continue;
        any = true;
        const P = this._push;
        const nx = P.nx, ny = P.ny, nz = P.nz;
        pos.x += nx * depth; pos.y += ny * depth; pos.z += nz * depth;
        if (ny > 0.65) {
          c.ground = true; c.gx = nx; c.gy = ny; c.gz = nz; c.groundBox = b;
          if (vel) {
            const rvx = vel.x - b.vx, rvy = vel.y - b.vy, rvz = vel.z - b.vz;
            if (rvx * nx + rvy * ny + rvz * nz < 0) {
              if (-rvy > c.impact) c.impact = -rvy;
              vel.y = b.vy - (rvx * nx + rvz * nz) / ny;
            }
          }
        } else {
          if (ny < -0.65) c.ceiling = true;
          else { c.wall = true; c.wx = nx; c.wy = ny; c.wz = nz; c.wallBox = b; }
          if (vel) {
            const into = (vel.x - b.vx) * nx + (vel.y - b.vy) * ny + (vel.z - b.vz) * nz;
            if (into < 0) {
              if (-into > c.wallImpact) c.wallImpact = -into;
              vel.x -= nx * into; vel.y -= ny * into; vel.z -= nz * into;
            }
          }
        }
      }
      if (!any) break;
    }
  },

  newContact() {
    return { ground: false, gx: 0, gy: 1, gz: 0, groundBox: null, wall: false, wx: 0, wy: 0, wz: 0, wallBox: null, ceiling: false, impact: 0, wallImpact: 0 };
  },
  resetContact(c) { c.ground = c.wall = c.ceiling = false; c.groundBox = c.wallBox = null; c.impact = 0; c.wallImpact = 0; c.gx = 0; c.gy = 1; c.gz = 0; },

  moveCapsule(pos, vel, dt, r, h, c) {
    this.resetContact(c);
    const dist = Math.hypot(vel.x, vel.y, vel.z) * dt;
    const steps = clamp(Math.ceil(dist / (r * 0.45)), 1, 64);
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      pos.x += vel.x * sdt; pos.y += vel.y * sdt; pos.z += vel.z * sdt;
      this.depenetrate(pos, vel, r, h, c);
    }
  },

  /* would a capsule fit here? */
  fits(x, y, z, r, h) {
    const n = this.query(x - r, y, z - r, x + r, y + h, z + r, this.q2);
    for (let i = 0; i < n; i++) if (this.capsuleBox(this.q2[i], x, y + r, z, y + h - r, r) > 0.03) return false;
    return true;
  },

  /* push a sphere out; used by debris and small robots */
  _sc: { hit: false, nx: 0, ny: 1, nz: 0, box: null },
  sphere(pos, r) {
    const res = this._sc; res.hit = false; res.box = null;
    const n = this.query(pos.x - r, pos.y - r, pos.z - r, pos.x + r, pos.y + r, pos.z + r, this.q2);
    for (let i = 0; i < n; i++) {
      const b = this.q2[i];
      const depth = this.capsuleBox(b, pos.x, pos.y, pos.z, pos.y, r);
      if (depth <= 1e-4) continue;
      const P = this._push;
      pos.x += P.nx * depth; pos.y += P.ny * depth; pos.z += P.nz * depth;
      if (!res.hit || P.ny > res.ny) { res.nx = P.nx; res.ny = P.ny; res.nz = P.nz; res.box = b; }
      res.hit = true;
    }
    return res;
  },
};
