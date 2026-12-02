// ---------------------------------------------------------------------------------------------
// PHYSICS: collision boxes of blocks, swept AABB movement, voxel ray casting.
// ---------------------------------------------------------------------------------------------
const PHYS = {
  // collision boxes of the block at (x,y,z) in world units: [x0,y0,z0,x1,y1,z1]
  boxesAt(world, x, y, z, out) {
    const v = world.get(x, y, z);
    if (!v) return out;
    const id = v & 1023, B = PH.BLOCKS[id], s = v >> 10;
    if (B.col) { for (const b of B.col(s, this.conn(world, x, y, z, id))) out.push([x + b[0] / 16, y + b[1] / 16, z + b[2] / 16, x + b[3] / 16, y + b[4] / 16, z + b[5] / 16]); return out; }
    if (!B.solid) return out;
    if (B.r === PH.R.BOXES) { for (const b of B.boxes(s, this.conn(world, x, y, z, id))) out.push([x + b[0] / 16, y + b[1] / 16, z + b[2] / 16, x + b[3] / 16, y + b[4] / 16, z + b[5] / 16]); return out; }
    out.push([x, y, z, x + 1, y + 1, z + 1]);
    return out;
  },
  // selection boxes (everything the crosshair can hit)
  hitBoxes(world, x, y, z) {
    const v = world.get(x, y, z);
    if (!v) return null;
    const id = v & 1023, B = PH.BLOCKS[id], s = v >> 10;
    if (B.r === PH.R.LIQUID) return null;
    const map = (b) => [x + b[0] / 16, y + b[1] / 16, z + b[2] / 16, x + b[3] / 16, y + b[4] / 16, z + b[5] / 16];
    if (B.r === PH.R.BOXES) return B.boxes(s, this.conn(world, x, y, z, id)).map(map);
    if (B.r === PH.R.CROSS || B.r === PH.R.CROP) return [[x + 0.14, y, z + 0.14, x + 0.86, y + (B.r === PH.R.CROP ? 0.6 : 0.85), z + 0.86]];
    if (B.r === PH.R.FLAT) return [[x, y, z, x + 1, y + 0.125, z + 1]];
    if (B.r === PH.R.WALL) { const f = s & 7; return [f === 0 ? map([13, 0, 0, 16, 16, 16]) : f === 1 ? map([0, 0, 0, 3, 16, 16]) : f === 4 ? map([0, 0, 13, 16, 16, 16]) : map([0, 0, 0, 16, 16, 3])]; }
    if (B.r === PH.R.FIRE) return [[x, y, z, x + 1, y + 0.1, z + 1]];
    return [[x, y, z, x + 1, y + 1, z + 1]];
  },
  conn(world, x, y, z, id) {
    if (!PH.isFence(id) && !PH.isPane(id)) return 0;
    let c = 0;
    const t = (dx, dz) => { const n = world.id(x + dx, y, z + dz); return n && (PH.isFence(id) ? (PH.isFence(n) || PH.T_OPAQUE[n]) : (PH.isPane(n) || PH.T_OPAQUE[n] || n === PH.ID.glass)); };
    if (t(1, 0)) c |= 1; if (t(-1, 0)) c |= 2; if (t(0, 1)) c |= 4; if (t(0, -1)) c |= 8;
    return c;
  },
  collect(world, x0, y0, z0, x1, y1, z1) {
    const out = [];
    for (let y = Math.floor(y0) - 1; y <= Math.floor(y1); y++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) this.boxesAt(world, x, y, z, out);
    return out;
  },
  overlaps(world, x, y, z, hw, h) {
    const e = 1e-4;
    const list = this.collect(world, x - hw, y, z - hw, x + hw, y + h, z + hw);
    for (const b of list) if (x + hw - e > b[0] && x - hw + e < b[3] && y + h - e > b[1] && y + e < b[4] && z + hw - e > b[2] && z - hw + e < b[5]) return true;
    return false;
  },
  // sweep an AABB (feet position p, half width hw, height h) by (dx,dy,dz); returns hit flags
  move(world, p, hw, h, dx, dy, dz, stepHeight) {
    const res = { x: false, y: false, z: false, ground: false };
    const sweepAll = (mx, my, mz) => {
      const list = this.collect(world, p.x - hw + Math.min(mx, 0), p.y + Math.min(my, 0), p.z - hw + Math.min(mz, 0), p.x + hw + Math.max(mx, 0), p.y + h + Math.max(my, 0), p.z + hw + Math.max(mz, 0));
      const e = 1e-5;
      let ry = my;
      for (const b of list) if (p.x + hw > b[0] + e && p.x - hw < b[3] - e && p.z + hw > b[2] + e && p.z - hw < b[5] - e) {
        if (ry > 0 && p.y + h <= b[1] + e) ry = Math.min(ry, b[1] - (p.y + h));
        else if (ry < 0 && p.y >= b[4] - e) ry = Math.max(ry, b[4] - p.y);
      }
      p.y += ry;
      let rx = mx;
      for (const b of list) if (p.y + h > b[1] + e && p.y < b[4] - e && p.z + hw > b[2] + e && p.z - hw < b[5] - e) {
        if (rx > 0 && p.x + hw <= b[0] + e) rx = Math.min(rx, b[0] - (p.x + hw));
        else if (rx < 0 && p.x - hw >= b[3] - e) rx = Math.max(rx, b[3] - (p.x - hw));
      }
      p.x += rx;
      let rz = mz;
      for (const b of list) if (p.y + h > b[1] + e && p.y < b[4] - e && p.x + hw > b[0] + e && p.x - hw < b[3] - e) {
        if (rz > 0 && p.z + hw <= b[2] + e) rz = Math.min(rz, b[2] - (p.z + hw));
        else if (rz < 0 && p.z - hw >= b[5] - e) rz = Math.max(rz, b[5] - (p.z - hw));
      }
      p.z += rz;
      return [rx, ry, rz];
    };
    // split long moves so nothing tunnels
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.9));
    for (let i = 0; i < steps; i++) {
      const sx = dx / steps, sy = dy / steps, sz = dz / steps;
      const before = { x: p.x, y: p.y, z: p.z };
      const [rx, ry, rz] = sweepAll(sx, sy, sz);
      const blockedH = Math.abs(rx - sx) > 1e-7 || Math.abs(rz - sz) > 1e-7;
      if (Math.abs(ry - sy) > 1e-7) { res.y = true; if (sy < 0) res.ground = true; }
      if (blockedH && stepHeight && (res.ground || before.onGround || sy <= 0)) {
        // try stepping up onto a low ledge
        const after = { x: p.x, y: p.y, z: p.z };
        p.x = before.x; p.y = before.y; p.z = before.z;
        const up = sweepAll(0, stepHeight, 0)[1];
        const [ax, , az] = sweepAll(sx, 0, sz);
        sweepAll(0, -up, 0);
        const gained = Math.hypot(p.x - before.x, p.z - before.z), had = Math.hypot(after.x - before.x, after.z - before.z);
        if (gained > had + 1e-5 && p.y - before.y > 1e-4 && this.overlapsGroundBelow(world, p, hw)) { res.ground = true; if (Math.abs(ax - sx) > 1e-7) res.x = true; if (Math.abs(az - sz) > 1e-7) res.z = true; continue; }
        p.x = after.x; p.y = after.y; p.z = after.z;
      }
      if (Math.abs(rx - sx) > 1e-7) res.x = true;
      if (Math.abs(rz - sz) > 1e-7) res.z = true;
    }
    return res;
  },
  overlapsGroundBelow(world, p, hw) {
    return this.overlaps(world, p.x, p.y - 0.06, p.z, hw, 0.06);
  },
  // march a ray through the voxel grid; returns the first selectable block hit
  raycast(world, ox, oy, oz, dx, dy, dz, maxDist, opts = {}) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
    const tdx = dx ? Math.abs(1 / dx) : 1e9, tdy = dy ? Math.abs(1 / dy) : 1e9, tdz = dz ? Math.abs(1 / dz) : 1e9;
    let tx = dx ? ((sx > 0 ? x + 1 - ox : ox - x) * tdx) : 1e9;
    let ty = dy ? ((sy > 0 ? y + 1 - oy : oy - y) * tdy) : 1e9;
    let tz = dz ? ((sz > 0 ? z + 1 - oz : oz - z) * tdz) : 1e9;
    let t = 0;
    for (let i = 0; i < 400 && t <= maxDist; i++) {
      const v = world.get(x, y, z);
      if (v) {
        const id = v & 1023;
        if (opts.fluids && PH.BLOCKS[id].r === PH.R.LIQUID) { if ((v >> 10) === 0) return { x, y, z, v, face: 2, t, point: [ox + dx * t, oy + dy * t, oz + dz * t] }; }
        else {
          const boxes = this.hitBoxes(world, x, y, z);
          if (boxes) {
            let best = null;
            for (const b of boxes) {
              const h = this.rayBox(ox, oy, oz, dx, dy, dz, b);
              if (h && h.t <= maxDist && (!best || h.t < best.t)) best = h;
            }
            if (best) return { x, y, z, v, face: best.face, t: best.t, point: [ox + dx * best.t, oy + dy * best.t, oz + dz * best.t], box: boxes };
          }
        }
      }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; } else if (ty < tz) { y += sy; t = ty; ty += tdy; } else { z += sz; t = tz; tz += tdz; }
    }
    return null;
  },
  rayBox(ox, oy, oz, dx, dy, dz, b) {
    let t0 = -1e9, t1 = 1e9, face = -1;
    const o = [ox, oy, oz], d = [dx, dy, dz];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < b[a] || o[a] > b[a + 3]) return null; continue; }
      let n = (b[a] - o[a]) / d[a], f = (b[a + 3] - o[a]) / d[a], nf = a * 2 + 1;
      if (n > f) { const tmp = n; n = f; f = tmp; nf = a * 2; }
      if (n > t0) { t0 = n; face = nf; }
      if (f < t1) t1 = f;
    }
    if (t0 > t1 || t1 < 0) return null;
    return { t: Math.max(0, t0), face };
  },
  // true if a straight line between two points is not blocked by opaque blocks
  sees(world, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz);
    const n = Math.ceil(len * 2.2);
    for (let i = 1; i < n; i++) { const t = i / n; if (PH.T_OPAQUE[world.id(Math.floor(a.x + dx * t), Math.floor(a.y + dy * t), Math.floor(a.z + dz * t))]) return false; }
    return true;
  },
  fluidAt(world, x, y, z) {
    const v = world.get(Math.floor(x), Math.floor(y), Math.floor(z));
    const id = v & 1023;
    if (id === PH.ID.water || PH.T_FLUID[id] === 1) { const st = id === PH.ID.water ? v >> 10 : 0; const lvl = (st & 16) ? 1 : (st & 15) === 0 ? 0.9 : 0.9 * (8 - (st & 15)) / 8; return (y - Math.floor(y)) < lvl || world.id(Math.floor(x), Math.floor(y) + 1, Math.floor(z)) === PH.ID.water ? 1 : 0; }
    if (id === PH.ID.lava) return 2;
    return 0;
  },
};
