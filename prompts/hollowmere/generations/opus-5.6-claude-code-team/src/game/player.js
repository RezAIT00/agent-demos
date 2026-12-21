// First person controller: fixed 120 Hz steps, swept AABB, interpolation. OWNER: agent C.
import { B } from '../world/blocks.js';
import { collisionBoxes, propsOf } from './items.js';
const STEP = 1 / 120, HALF = 0.3, G = 26, EPS = 1e-4;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export class Player {
  constructor(world) {
    this.world = world; this.pos = [0, 80, 0]; this.prev = [0, 80, 0]; this.vel = [0, 0, 0]; this.yaw = 0; this.pitch = 0; this.h = 1.78; this.eye = 1.62; this.onGround = false; this.crouch = false; this.sprint = false; this.fly = false; this.inWater = false; this.headIn = 0; this.inLava = false;
    this.acc = 0; this.fallTop = 80; this.stride = 0; this.stepUp = 0; this.eyeNow = 1.62; this.moveAmt = 0; this.bobP = 0; this.bobAmt = 0; this.fovKick = 0; this.landDip = 0; this.roll = 0; this.events = []; this.ground = B.turf; this.jumpBuf = 0; this.coyote = 0; this.frozen = false; this.noclip = false; this.speedMul = 1;
  }
  teleport(p, yaw, pitch) { this.pos = [...p]; this.prev = [...p]; this.vel = [0, 0, 0]; this.fallTop = p[1]; this.stepUp = 0; if (yaw !== undefined) this.yaw = yaw; if (pitch !== undefined) this.pitch = pitch; }
  boxesAround(x0, y0, z0, x1, y1, z1) {
    const out = this._out ??= []; out.length = 0; const w = this.world;
    for (let y = Math.floor(y0) - 1; y <= Math.floor(y1); y++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
      const id = w.getBlock(x, y, z); if (!id) continue; const bs = collisionBoxes(id); for (const b of bs) out.push(x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]); }
    return out;
  }
  overlaps(p, h = this.h) { const b = this.boxesAround(p[0] - HALF, p[1], p[2] - HALF, p[0] + HALF, p[1] + h, p[2] + HALF); for (let i = 0; i < b.length; i += 6) if (p[0] - HALF < b[i + 3] - EPS && p[0] + HALF > b[i] + EPS && p[1] < b[i + 4] - EPS && p[1] + h > b[i + 1] + EPS && p[2] - HALF < b[i + 5] - EPS && p[2] + HALF > b[i + 2] + EPS) return true; return false; }
  // moves p along one axis, returns the distance really travelled
  sweep(p, ax, d, h = this.h) {
    if (!d) return 0; const lo = [p[0] - HALF, p[1], p[2] - HALF], hi = [p[0] + HALF, p[1] + h, p[2] + HALF]; const a = lo.slice(), c = hi.slice(); if (d > 0) c[ax] += d; else a[ax] += d;
    const b = this.boxesAround(a[0], a[1], a[2], c[0], c[1], c[2]); const u = (ax + 1) % 3, v = (ax + 2) % 3; let m = d;
    for (let i = 0; i < b.length; i += 6) { if (hi[u] <= b[i + u] + EPS || lo[u] >= b[i + 3 + u] - EPS || hi[v] <= b[i + v] + EPS || lo[v] >= b[i + 3 + v] - EPS) continue;
      if (d > 0 && b[i + ax] >= hi[ax] - EPS * 4) m = Math.min(m, Math.max(0, b[i + ax] - hi[ax])); else if (d < 0 && b[i + 3 + ax] <= lo[ax] + EPS * 4) m = Math.max(m, Math.min(0, b[i + 3 + ax] - lo[ax])); }
    p[ax] += m; return m;
  }
  grounded(p) { const q = p.slice(); return this.sweep(q, 1, -0.03) > -0.029; }
  fluidAt(x, y, z) { const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z), id = this.world.getBlock(fx, fy, fz), f = propsOf(id).fluid; if (!f) return null; const up = propsOf(this.world.getBlock(fx, fy + 1, fz)).fluid; return (up || y - fy < 0.88) ? f : null; }
  step(inp, opt) {
    const dt = STEP, p = this.pos, v = this.vel; this.prev[0] = p[0]; this.prev[1] = p[1]; this.prev[2] = p[2];
    const feet = this.fluidAt(p[0], p[1] + 0.5, p[2]), mid = this.fluidAt(p[0], p[1] + 1.0, p[2]); const wasWater = this.inWater;
    this.inWater = feet === 'water' || mid === 'water'; this.inLava = feet === 'lava' || mid === 'lava' || this.fluidAt(p[0], p[1] + 0.05, p[2]) === 'lava';
    if (this.inWater && !wasWater && v[1] < -3) this.events.push(['splash', Math.min(1, -v[1] / 12)]);
    let ix = inp.x, iz = inp.z; const L = Math.hypot(ix, iz); if (L > 1) { ix /= L; iz /= L; }
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); const wx = cy * ix + sy * iz, wz = sy * ix - cy * iz; // iz = forward amount
    // crouch
    const wantCrouch = inp.crouch && !this.fly && !this.inWater; if (wantCrouch) this.crouch = true; else if (this.crouch) { if (!this.overlaps(p, 1.78)) this.crouch = false; } this.h = this.crouch ? 1.42 : 1.78;
    this.sprint = inp.sprint && iz > 0.3 && !this.crouch && L > 0.1 && opt.canSprint;
    if (this.fly) { const s = (this.sprint || inp.sprint ? 26 : 9.5) * this.speedMul, k = 1 - Math.exp(-dt * 9); v[0] += (wx * s - v[0]) * k; v[2] += (wz * s - v[2]) * k; v[1] += (((inp.up ? 1 : 0) - (inp.crouch ? 1 : 0)) * s * 0.75 - v[1]) * k; this.fallTop = p[1]; }
    else if (this.inWater) { const s = (this.sprint ? 4.3 : 2.7), k = 1 - Math.exp(-dt * 4.5); const look = this.pitch; const f = iz; let tx = wx * s, tz = wz * s, ty = 0; if (mid === 'water' && Math.abs(f) > 0.1) { ty = Math.sin(look) * s * f; }
      if (inp.up) ty = 3.4; else if (inp.crouch) ty = -2.6; else if (ty === 0) ty = mid === 'water' ? -0.25 : -1.2;
      v[0] += (tx - v[0]) * k; v[2] += (tz - v[2]) * k; v[1] += (ty - v[1]) * (1 - Math.exp(-dt * 5)); if (inp.up && !mid) v[1] = Math.min(v[1], 1.2); this.fallTop = p[1]; }
    else { const s = (this.crouch ? 1.6 : this.sprint ? 6.4 : 4.3) * this.speedMul * (inp.slow || 1); const k = 1 - Math.exp(-dt * (this.onGround ? 13 : 2.6)); if (this.onGround || L > 0.05) { v[0] += (wx * s - v[0]) * k; v[2] += (wz * s - v[2]) * k; } v[1] = Math.max(-58, v[1] - G * dt); }
    // jump
    this.jumpBuf = inp.jump ? 0.13 : Math.max(0, this.jumpBuf - dt); this.coyote = this.onGround ? 0.09 : Math.max(0, this.coyote - dt);
    if (!this.fly && !this.inWater && this.coyote > 0 && (this.jumpBuf > 0 || inp.up)) { v[1] = 8.35; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.events.push(['jump']); }
    if (this.inWater && inp.up && (this.hitWall || 0) > 0) v[1] = this.overlaps([p[0] + wx * 0.25, Math.floor(p[1] + 0.3) + 1.05, p[2] + wz * 0.25], 0.4) ? 9.3 : 6.2; // climb out onto a bank
    // move
    let dx = v[0] * dt, dy = v[1] * dt, dz = v[2] * dt; const wasGround = this.onGround;
    if (this.crouch && wasGround) { // never fall from edges while crouched
      const safe = (x, z) => { const q = [p[0] + x, p[1], p[2] + z]; return this.sweep(q, 1, -0.62) > -0.6; };
      if (!safe(dx, 0)) dx = 0; if (!safe(0, dz)) dz = 0; if (!safe(dx, dz)) { dx = 0; dz = 0; } }
    if (this.noclip) { p[0] += dx; p[1] += dy; p[2] += dz; this.onGround = false; }
    else {
      const my = this.sweep(p, 1, dy); const hitY = Math.abs(my - dy) > 1e-7;
      if (hitY && dy < 0) { if (!this.onGround) { const fall = this.fallTop - p[1]; if (fall > 0.35) this.events.push(['land', fall, this.world.getBlock(Math.floor(p[0]), Math.floor(p[1] - 0.1), Math.floor(p[2]))]); this.landDip = Math.min(0.16, Math.max(0, -v[1] - 4) * 0.012); } this.onGround = true; v[1] = 0; this.fallTop = p[1]; if (this.fly && inp.crouch) this.fly = false; }
      else { if (hitY) v[1] = 0; if (!wasGround || dy > 0) this.onGround = false; else this.onGround = this.grounded(p); if (!this.onGround) this.fallTop = Math.max(this.fallTop, p[1]); }
      const start = p.slice(); let mx = this.sweep(p, 0, dx), mz = this.sweep(p, 2, dz); const blocked = Math.abs(mx - dx) > 1e-7 || Math.abs(mz - dz) > 1e-7; this.hitWall = blocked ? 0.1 : Math.max(0, (this.hitWall || 0) - dt);
      if (blocked && (this.onGround || wasGround) && L > 0.05 && !this.fly) { // step up
        const maxUp = opt.autoStep && !this.crouch ? 1.02 : 0.56; const q = start.slice(); const up = this.sweep(q, 1, maxUp); const sx = this.sweep(q, 0, dx), sz = this.sweep(q, 2, dz);
        if (sx * sx + sz * sz > mx * mx + mz * mz + 1e-9) { // probe a little further so that the edge is really stood on
          const dn = this.sweep(q, 1, -up); const rise = q[1] - start[1]; if (rise > 0.01) { this.stepUp -= rise; p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; mx = sx; mz = sz; this.onGround = true; v[1] = 0; this.fallTop = p[1]; } } }
      if (Math.abs(mx - dx) > 1e-7) v[0] = 0; if (Math.abs(mz - dz) > 1e-7) v[2] = 0;
    }
    if (p[1] < -20) { p[1] = 260; v[1] = 0; }
    const sp = Math.hypot(v[0], v[2]); this.moveAmt = sp;
    if (this.onGround && !this.fly) { this.stride += sp * dt; const len = this.sprint ? 2.35 : this.crouch ? 1.3 : 1.72; if (this.stride > len) { this.stride -= len; const g = this.world.getBlock(Math.floor(p[0]), Math.floor(p[1] - 0.06), Math.floor(p[2])); this.ground = g; if (sp > 0.6) this.events.push(['step', g, this.crouch ? 0.35 : this.sprint ? 1 : 0.7]); } this.bobP += sp * dt / len * Math.PI; }
    else if (this.inWater && sp > 0.8) { this.stride += sp * dt; if (this.stride > 2.4) { this.stride = 0; this.events.push(['swim']); } }
  }
  update(dt, inp, opt, camera) {
    if (!this.frozen) { this.acc = Math.min(this.acc + dt, 0.1); while (this.acc >= STEP) { this.step(inp, opt); this.acc -= STEP; inp.jump = false; } }
    const a = this.frozen ? 1 : this.acc / STEP, p = this.pos, q = this.prev; const ix = q[0] + (p[0] - q[0]) * a, iy = q[1] + (p[1] - q[1]) * a, iz = q[2] + (p[2] - q[2]) * a;
    this.stepUp *= Math.exp(-dt * 13); this.landDip *= Math.exp(-dt * 9); const wantEye = this.crouch ? 1.24 : 1.62; this.eyeNow += (wantEye - this.eyeNow) * (1 - Math.exp(-dt * 14));
    const move = this.onGround && !this.fly ? clamp(this.moveAmt / 5, 0, 1.2) : 0; this.bobAmt += (move - this.bobAmt) * (1 - Math.exp(-dt * 7)); const hm = opt.headMotion ? 1 : 0; const bv = Math.abs(Math.sin(this.bobP)) * 0.036 * this.bobAmt * hm, bh = Math.cos(this.bobP) * 0.022 * this.bobAmt * hm;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    camera.pos[0] = ix + cy * bh; camera.pos[1] = iy + this.eyeNow + this.stepUp + bv - (hm ? this.landDip : 0); camera.pos[2] = iz + sy * bh; camera.yaw = this.yaw; camera.pitch = this.pitch + (hm ? -this.landDip * 0.12 : 0);
    const side = clamp((this.vel[0] * cy + this.vel[2] * sy) / 6, -1, 1); this.roll += ((side * 0.008 + Math.cos(this.bobP) * 0.0022 * this.bobAmt) * hm - this.roll) * (1 - Math.exp(-dt * 8)); camera.roll = this.roll;
    const kick = (this.sprint && this.moveAmt > 4.8) || (this.fly && this.moveAmt > 14) ? 1 : 0; this.fovKick += (kick - this.fovKick) * (1 - Math.exp(-dt * 7)); camera.fov = opt.fov * (1 + 0.085 * this.fovKick);
    this.view = [ix, iy, iz]; camera.feet = this.view; this.headIn = this.fluidAt(camera.pos[0], camera.pos[1], camera.pos[2]) ? 1 : 0;
  }
}
