// ---------------------------------------------------------------------------------------------
// EFFECTS. Particles are analytic functions of simulation time (spawn state + age), so any
// frame can be rebuilt exactly: no frame-to-frame integration, no Math.random.
// ---------------------------------------------------------------------------------------------
class Effects {
  constructor(game) { this.game = game; this.list = []; this.seq = 0; this.rng = PH.rng(0xfeed); this.topCache = new Map(); this.topTick = -99; }
  reset(seed) { this.list.length = 0; this.seq = 0; this.rng = PH.rng(seed === undefined ? 0xfeed : seed); this.topCache.clear(); this.topTick = -99; }
  now() { return this.game.state.ticks; }
  // spec: x,y,z, v[3], g (gravity), drag, life (s), size, size2, col, a, shape, add, cube (block value)
  add(p) {
    if (this.list.length > 2600) this.list.shift();
    p.t0 = this.now(); p.seed = this.rng(); this.list.push(p); return p;
  }
  tick() { const now = this.now(); if (now % 4 === 0) this.list = this.list.filter(p => (now - p.t0) * TICK < p.life); }
  burst(n, fn) { for (let i = 0; i < n; i++) this.add(fn(i, this.rng)); }

  blockBreak(v, x, y, z, n = 18) {
    const floor = this.floorUnder(x + 0.5, y, z + 0.5);
    this.burst(n, (i, r) => ({ x: x + 0.15 + r() * 0.7, y: y + 0.15 + r() * 0.7, z: z + 0.15 + r() * 0.7, v: [(r() - 0.5) * 3.2, r() * 3.6, (r() - 0.5) * 3.2], g: 17, drag: 0.6, life: 0.55 + r() * 0.5, size: 0.07 + r() * 0.08, cube: v, floor }));
  }
  blockHit(v, t) { const D = PH.DIRS[t.face]; this.burst(3, (i, r) => ({ x: t.x + 0.5 + D[0] * 0.52 + (D[0] ? 0 : r() - 0.5) * 0.8, y: t.y + 0.5 + D[1] * 0.52 + (D[1] ? 0 : r() - 0.5) * 0.8, z: t.z + 0.5 + D[2] * 0.52 + (D[2] ? 0 : r() - 0.5) * 0.8, v: [D[0] * 1.6 + r() - 0.5, D[1] * 1.6 + r(), D[2] * 1.6 + r() - 0.5], g: 15, drag: 0.8, life: 0.35 + r() * 0.25, size: 0.055, cube: v, floor: -99 })); }
  debris(v, x, y, z, vx, vy, vz) { this.add({ x, y, z, v: [vx, vy, vz], g: 20, drag: 0.35, life: 1.6, size: 0.34, cube: v, floor: this.floorUnder(x, y, z) - 0.2, spin: 1 }); }
  floorUnder(x, y, z) { const w = this.game.world; let k = Math.floor(y) - 1; for (let i = 0; i < 12 && !PH.T_SOLID[w.id(Math.floor(x), k, Math.floor(z))]; i++) k--; return k + 1; }
  dust(x, y, z, v, n) { const col = this.blockColour(v); this.burst(n, (i, r) => ({ x: x + (r() - 0.5) * 0.8, y: y + r() * 0.2, z: z + (r() - 0.5) * 0.8, v: [(r() - 0.5) * 1.8, r() * 0.9, (r() - 0.5) * 1.8], g: 1, drag: 2.4, life: 0.6 + r() * 0.5, size: 0.22, size2: 0.5, col, a: 0.65, shape: SPR.puff })); }
  footDust(e, id) { if (e.sprinting || e.vy < -1) this.dust(e.x, e.y + 0.05, e.z, id, e.sprinting ? 2 : 1); }
  blockColour(v) { const s = PH.SPECS[PH.faceLayer(v & 1023, 2)]; const c = PH.hexRGB(s.pal[1]); return [c[0] / 255, c[1] / 255, c[2] / 255]; }
  slide(v, fx, fy, fz, tx, ty, tz) { this.dust((fx + tx) / 2 + 0.5, (fy + ty) / 2, (fz + tz) / 2 + 0.5, v, 2); }
  puff(x, y, z, col, n) { this.burst(n, (i, r) => ({ x, y, z, v: [(r() - 0.5) * 2.4, (r() - 0.2) * 2, (r() - 0.5) * 2.4], g: 2, drag: 2.2, life: 0.4 + r() * 0.4, size: 0.18, size2: 0.4, col, a: 0.85, shape: SPR.puff })); }
  smoke(x, y, z, n, dark) { this.burst(n, (i, r) => ({ x: x + (r() - 0.5) * 0.4, y: y + r() * 0.2, z: z + (r() - 0.5) * 0.4, v: [(r() - 0.5) * 0.4, 0.7 + r() * 0.8, (r() - 0.5) * 0.4], g: -0.25, drag: 0.5, life: 1.1 + r() * 1.1, size: 0.2, size2: 0.75, col: dark ? [0.08, 0.07, 0.07] : [0.35, 0.34, 0.34], a: 0.55, shape: SPR.puff })); }
  steam(x, y, z) { this.burst(10, (i, r) => ({ x: x + (r() - 0.5) * 0.8, y, z: z + (r() - 0.5) * 0.8, v: [(r() - 0.5) * 0.6, 1 + r(), (r() - 0.5) * 0.6], g: -0.3, drag: 0.8, life: 0.8 + r() * 0.6, size: 0.22, size2: 0.8, col: [0.86, 0.88, 0.9], a: 0.6, shape: SPR.puff })); }
  flame(x, y, z, size) { this.add({ x, y, z, v: [(this.rng() - 0.5) * 0.4, 0.5, (this.rng() - 0.5) * 0.4], g: -0.5, drag: 1, life: 0.3, size, size2: size * 0.3, col: [1, 0.55, 0.14], a: 0.95, shape: SPR.flame, add: true }); }
  spores(x, y, z, n) { this.burst(n, (i, r) => ({ x: x + (r() - 0.5), y: y + (r() - 0.5), z: z + (r() - 0.5), v: [(r() - 0.5) * 1.2, (r() - 0.4) * 0.8, (r() - 0.5) * 1.2], g: 0.2, drag: 1.4, life: 1 + r(), size: 0.1, col: [0.75, 0.4, 0.95], a: 0.85, shape: SPR.glowdot, add: true })); }
  sparkle(x, y, z, col, n = 14) { this.burst(n, (i, r) => ({ x: x + (r() - 0.5) * 0.7, y: y + (r() - 0.5) * 0.7, z: z + (r() - 0.5) * 0.7, v: [(r() - 0.5) * 1.4, r() * 1.6, (r() - 0.5) * 1.4], g: 1.2, drag: 1.5, life: 0.5 + r() * 0.7, size: 0.13, col, a: 1, shape: SPR.spark, add: true })); }
  hit(e, crit) { this.burst(crit ? 18 : 8, (i, r) => ({ x: e.x + (r() - 0.5) * e.hw * 2, y: e.y + e.h * (0.35 + r() * 0.5), z: e.z + (r() - 0.5) * e.hw * 2, v: [(r() - 0.5) * 4, r() * 3.5, (r() - 0.5) * 4], g: 12, drag: 1.2, life: 0.3 + r() * 0.3, size: crit ? 0.17 : 0.12, col: crit ? [1, 0.9, 0.35] : [1, 0.75, 0.55], a: 1, shape: crit ? SPR.spark : SPR.shard, add: true })); }
  death(e) { const col = e.def.puff ? C3(e.def.puff) : [0.75, 0.75, 0.78]; this.puff(e.x, e.y + e.h * 0.4, e.z, col, 14); }
  splash(x, y, z) { this.burst(18, (i, r) => ({ x: x + (r() - 0.5) * 0.6, y, z: z + (r() - 0.5) * 0.6, v: [(r() - 0.5) * 2.6, 2 + r() * 3, (r() - 0.5) * 2.6], g: 16, drag: 0.4, life: 0.5 + r() * 0.35, size: 0.1, col: [0.75, 0.86, 1], a: 0.9, shape: SPR.drop })); }
  wake(x, y, z) { this.burst(3, (i, r) => ({ x: x + (r() - 0.5) * 0.7, y, z: z + (r() - 0.5) * 0.7, v: [(r() - 0.5), 0.5, (r() - 0.5)], g: 3, drag: 1.4, life: 0.5, size: 0.2, size2: 0.4, col: [0.85, 0.92, 1], a: 0.7, shape: SPR.puff })); }
  bubbles(x, y, z, n) { this.burst(n, (i, r) => ({ x: x + (r() - 0.5) * 0.8, y: y + (r() - 0.5) * 0.5, z: z + (r() - 0.5) * 0.8, v: [(r() - 0.5) * 0.5, 0.8 + r(), (r() - 0.5) * 0.5], g: -0.6, drag: 1, life: 0.7 + r() * 0.8, size: 0.08 + r() * 0.08, col: [0.75, 0.92, 1], a: 0.85, shape: SPR.bubble })); }
  explosion(x, y, z, power) {
    const s = Math.max(0.35, power / 3.5);
    this.burst(Math.round(26 * s), (i, r) => ({ x: x + (r() - 0.5) * 2 * s, y: y + (r() - 0.5) * 2 * s, z: z + (r() - 0.5) * 2 * s, v: [(r() - 0.5) * 7 * s, (r() - 0.3) * 6 * s, (r() - 0.5) * 7 * s], g: -0.6, drag: 3, life: 0.5 + r() * 0.5, size: 0.9 * s, size2: 2.2 * s, col: [1, 0.6, 0.18], a: 0.9, shape: SPR.puff, add: true }));
    this.burst(Math.round(30 * s), (i, r) => ({ x: x + (r() - 0.5) * 3 * s, y: y + (r() - 0.5) * 2 * s, z: z + (r() - 0.5) * 3 * s, v: [(r() - 0.5) * 4 * s, r() * 3, (r() - 0.5) * 4 * s], g: -0.4, drag: 1.2, life: 1.2 + r() * 1.2, size: 0.7 * s, size2: 2.1 * s, col: [0.25, 0.23, 0.22], a: 0.6, shape: SPR.puff }));
    this.burst(Math.round(40 * s), (i, r) => ({ x, y, z, v: [(r() - 0.5) * 20, (r() - 0.3) * 18, (r() - 0.5) * 20], g: 20, drag: 1.4, life: 0.4 + r() * 0.7, size: 0.13, col: [1, 0.85, 0.35], a: 1, shape: SPR.spark, add: true }));
    this.add({ x, y, z, v: [0, 0, 0], g: 0, drag: 0, life: 0.14, size: 5.5 * s, size2: 8 * s, col: [1, 0.92, 0.7], a: 1, shape: SPR.glowdot, add: true });
  }
  crumbs(p, itemName) { const d = ITEMS[itemName], col = d.icon ? C3(d.icon[1]) : [0.7, 0.5, 0.3]; const [ex, ey, ez] = p.eyePos(), dir = p.lookDir(); this.burst(4, (i, r) => ({ x: ex + dir[0] * 0.5, y: ey - 0.25, z: ez + dir[2] * 0.5, v: [(r() - 0.5) * 1.4, r() * 0.6, (r() - 0.5) * 1.4], g: 9, drag: 1, life: 0.4, size: 0.045, col, a: 1, shape: SPR.shard })); }
  note(x, y, z, pitch) { const h = pitch / 25; this.add({ x, y, z, v: [0, 1.1, 0], g: 0, drag: 0.5, life: 1.1, size: 0.36, col: [0.5 + 0.5 * Math.cos(6.283 * h), 0.5 + 0.5 * Math.cos(6.283 * (h + 0.33)), 0.5 + 0.5 * Math.cos(6.283 * (h + 0.67))], a: 1, shape: SPR.note, add: true }); }
  hearts(e, n = 6) { this.burst(n, (i, r) => ({ x: e.x + (r() - 0.5) * e.hw * 3, y: e.y + e.h + r() * 0.4, z: e.z + (r() - 0.5) * e.hw * 3, v: [0, 0.5 + r() * 0.4, 0], g: 0, drag: 0.6, life: 0.9 + r() * 0.5, size: 0.22, col: [1, 0.28, 0.42], a: 1, shape: SPR.heart })); }
  zzz(e) { this.add({ x: e.x, y: e.y + e.h * 0.9 + 0.2, z: e.z, v: [0.15, 0.35, 0.05], g: 0, drag: 0.2, life: 1.8, size: 0.2, size2: 0.34, col: [0.85, 0.9, 1], a: 0.9, shape: SPR.zzz }); }
  rune(x, y, z, col, n = 10, spread = 1.4) { this.burst(n, (i, r) => ({ x: x + (r() - 0.5) * spread * 2, y: y + r() * 1.4, z: z + (r() - 0.5) * spread * 2, v: [(r() - 0.5) * 0.3, 0.5 + r() * 0.5, (r() - 0.5) * 0.3], g: 0, drag: 0.3, life: 0.9 + r(), size: 0.2, col, a: 0.95, shape: SPR.rune, add: true })); }
  warn(x, y, z, col) { this.add({ x, y: y + 0.06, z, v: [0, 0.25, 0], g: 0, drag: 0, life: 0.45, size: 0.5, size2: 1.0, col: col || [1, 0.25, 0.1], a: 0.85, shape: SPR.ring, add: true }); }
  beam(a, b, col, n) { for (let i = 0; i < n; i++) { const t = (i + this.rng()) / n; this.add({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, v: [0, 0, 0], g: 0, drag: 0, life: 0.25 + this.rng() * 0.2, size: 0.2, col, a: 0.9, shape: SPR.glowdot, add: true }); } }

  // -------------------------------------------------------------------------------------------
  render(batches, alpha, camera) {
    const now = this.now() + alpha;
    const { boxes, sprites, glows } = batches;
    const cx = camera.position.x, cz = camera.position.z, w = this.game.world;
    for (const p of this.list) {
      const t = (now - p.t0) * TICK;
      if (t < 0 || t >= p.life) continue;
      const k = p.drag > 0.01 ? (1 - Math.exp(-p.drag * t)) / p.drag : t;
      let x = p.x + p.v[0] * k, y = p.y + p.v[1] * k - 0.5 * p.g * t * t, z = p.z + p.v[2] * k;
      if (p.floor !== undefined && y < p.floor + p.size * 0.5) y = p.floor + p.size * 0.5;
      const f = t / p.life;
      if (p.cube !== undefined) {
        const s = p.size * (f > 0.75 ? 1 - (f - 0.75) * 3.2 : 1);
        const l = w.getLightPacked(Math.floor(x), Math.floor(y), Math.floor(z));
        pushBlockCube(boxes, p.cube, x, y, z, s, p.seed * 6.28 + (p.spin ? t * 5 : 0), p.spin ? t * 4 * p.seed : p.seed, 0, [((l >> 12) & 15) / 15, ((l >> 8) & 15) / 15, ((l >> 4) & 15) / 15, (l & 15) / 15], BF.noshadow);
      } else {
        const size = p.size2 !== undefined ? p.size + (p.size2 - p.size) * f : p.size;
        const a = p.a * (f < 0.12 ? f / 0.12 : f > 0.6 ? (1 - f) / 0.4 : 1);
        const lit = p.add ? 1 : Math.max(w.skyLight(Math.floor(x), Math.floor(y), Math.floor(z)) / 15 * U.uDay.value, w.blockLight(Math.floor(x), Math.floor(y), Math.floor(z)) / 15);
        (p.add ? glows : sprites).push(x, y, z, size, p.col[0], p.col[1], p.col[2], a, p.shape, p.seed * 6.28 * (p.shape === SPR.puff ? 1 : 0), 1, lit);
      }
    }
    this.renderEmitters(batches, alpha, camera);
    this.renderWeather(batches, alpha, camera);
    this.renderBolts(batches, alpha);
  }
  // torches, hearths, fires, lava, petals and portal motes: pure functions of time
  renderEmitters(batches, alpha, camera) {
    const { sprites, glows } = batches, w = this.game.world, time = (this.now() + alpha) * TICK;
    const pcx = Math.floor(camera.position.x) >> 4, pcz = Math.floor(camera.position.z) >> 4;
    const R = 3;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const c = w.chunk(pcx + dx, pcz + dz); if (!c || !c.emitters) continue;
      const e = c.emitters;
      for (let i = 0; i < e.length; i += 4) {
        const x = e[i], y = e[i + 1], z = e[i + 2], v = e[i + 3], id = v & 1023;
        const d2 = (x - camera.position.x) ** 2 + (y - camera.position.y) ** 2 + (z - camera.position.z) ** 2;
        if (d2 > 52 * 52) continue;
        const h = PH.hashI(5, x, y, z) / 4294967296;
        const flick = 0.85 + 0.15 * Math.sin(time * 13 + h * 40) + 0.08 * Math.sin(time * 29 + h * 17);
        if (id === PH.ID.torch) {
          const a = (v >> 10) & 7; let fx = x + 0.5, fy = y + 0.72, fz = z + 0.5;
          if (a !== 2 && a !== 3) { const D = PH.DIRS[a]; fx += D[0] * 0.23; fz += D[2] * 0.23; fy += 0.16; }
          glows.push(fx, fy, fz, 0.16 * flick, 1, 0.62, 0.18, 0.9, SPR.flame, 0, 1.5, 1);
          glows.push(fx, fy, fz, 0.75, 1, 0.55, 0.15, 0.16 * flick, SPR.glowdot, 0, 1, 1);
          const f = (time * 0.7 + h) % 1; sprites.push(fx + Math.sin(f * 5 + h * 9) * 0.05, fy + 0.12 + f * 0.55, fz, 0.07 + f * 0.14, 0.2, 0.19, 0.19, 0.28 * (1 - f), SPR.puff, f * 3, 1, 0.6);
        } else if (id === PH.ID.hearth || id === PH.ID.fire || id === PH.ID.pale_fire) {
          const pale = id === PH.ID.pale_fire, big = id === PH.ID.hearth ? 1 : 0.75;
          for (let k = 0; k < 6; k++) { const f = (time * (1.1 + (k % 3) * 0.23) + h + k * 0.17) % 1; const ox = Math.sin(k * 2.4 + h * 20) * 0.24, oz = Math.cos(k * 2.4 + h * 31) * 0.24; glows.push(x + 0.5 + ox * (1 - f * 0.6), y + 0.25 + f * 0.85 * big, z + 0.5 + oz * (1 - f * 0.6), (0.46 - f * 0.34) * big, pale ? 0.35 : 1, pale ? 0.8 : 0.55 - f * 0.3, pale ? 1 : 0.12, 0.85 * (1 - f * f), SPR.flame, 0, 1.4, 1); }
          for (let k = 0; k < 4; k++) { const f = (time * 0.62 + h + k * 0.29) % 1; glows.push(x + 0.5 + Math.sin(f * 7 + k * 3) * 0.3 * f, y + 0.6 + f * 2.4, z + 0.5 + Math.cos(f * 6 + k * 5) * 0.3 * f, 0.05, 1, 0.7, 0.25, 1 - f, SPR.spark, 0, 1, 1); }
          for (let k = 0; k < 5; k++) { const f = (time * 0.24 + h + k * 0.2) % 1; sprites.push(x + 0.5 + f * f * 1.1 + Math.sin(f * 6 + k) * 0.2, y + 1.1 + f * 3.6, z + 0.5 + Math.sin(f * 4 + k * 2) * 0.3, 0.3 + f * 1.0, 0.22, 0.21, 0.21, 0.3 * (1 - f) * Math.min(1, f * 4), SPR.puff, f * 2 + k, 1, 0.55); }
          glows.push(x + 0.5, y + 0.55, z + 0.5, 2.4 * big, pale ? 0.3 : 1, pale ? 0.7 : 0.5, pale ? 1 : 0.14, 0.13 * flick, SPR.glowdot, 0, 1, 1);
        } else if (id === PH.ID.lava) {
          const f = (time * 0.45 + h) % 1; if (f < 0.55) { const u = f / 0.55; glows.push(x + 0.5 + (h - 0.5) * u * 1.6, y + 0.95 + u * 2.2 - u * u * 2.2, z + 0.5 + (PH.hashF(9, x, y, z) - 0.5) * u * 1.6, 0.11, 1, 0.55, 0.1, 1 - u * 0.5, SPR.glowdot, 0, 1, 1); }
        } else if (id === PH.ID.cinder_portal || id === PH.ID.pale_portal) {
          const pale = id === PH.ID.pale_portal;
          for (let k = 0; k < 3; k++) { const f = (time * 0.5 + h + k * 0.33) % 1; glows.push(x + 0.5 + Math.sin(f * 9 + k * 2 + h * 8) * 0.7, y + f * 1.1, z + 0.5 + Math.cos(f * 8 + k + h * 5) * 0.7, 0.1 + 0.08 * (1 - f), pale ? 0.65 : 1, pale ? 0.65 : 0.45, pale ? 1 : 0.12, Math.sin(f * 3.14), SPR.glowdot, 0, 1, 1); }
        } else { // cherry petals drifting down
          const f = (time * 0.13 + h) % 1;
          sprites.push(x + 0.5 + Math.sin(f * 11 + h * 20) * 0.5 + f * 2.2, y - f * 5.5, z + 0.5 + Math.cos(f * 9 + h * 13) * 0.5 + f * 0.8, 0.12, 0.96, 0.68, 0.8, f < 0.9 ? 1 : (1 - f) * 10, SPR.petal, f * 20 + h * 6, 1, Math.max(0.25, U.uDay.value));
        }
      }
    }
  }
  roofAt(x, z) {
    const k = x * 100003 + z, now = this.now();
    if (now - this.topTick > 30) { this.topCache.clear(); this.topTick = now; }
    let t = this.topCache.get(k);
    if (t === undefined) { const w = this.game.world; t = w.topY(x, z) + 1; this.topCache.set(k, t); }
    return t;
  }
  renderWeather(batches, alpha, camera) {
    const level = U.uRain.value; if (level < 0.03 || this.game.world.dim !== 0) return;
    const { sprites } = batches, time = (this.now() + alpha) * TICK, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const w = this.game.world;
    const cell = 1.7, R = 13, gx = Math.floor(cx / cell), gz = Math.floor(cz / cell);
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dz * dz > R * R) continue;
      const ix = gx + dx, iz = gz + dz;
      for (let n = 0; n < 2; n++) {
        const h1 = PH.hashF(101 + n, ix, 0, iz), h2 = PH.hashF(202 + n, ix, 1, iz), h3 = PH.hashF(303 + n, ix, 2, iz);
        if (h3 > level) continue;
        const x = (ix + h1) * cell, z = (iz + h2) * cell;
        const biome = w.biomeAt(Math.floor(x), Math.floor(z)), precip = PH.BIOMES[biome].precip;
        if (!precip) continue;
        const snow = precip === 2;
        const speed = snow ? 1.6 + h2 : 19 + h1 * 5, span = 22;
        const f = ((h3 * 7.13 + n * 0.5) - time * speed / span) % 1;
        const y = cy - 9 + ((f + 1) % 1) * span;
        const roof = this.roofAt(Math.floor(x), Math.floor(z));
        if (y < roof) { if (!snow && Math.abs(roof - cy) < 9 && ((time * 2.4 + h1) % 1) < 0.22) sprites.push(x, roof + 0.06, z, 0.12 + ((time * 2.4 + h1) % 1), 0.8, 0.86, 0.95, 0.45, SPR.ring, 0, 0.4, U.uDay.value); continue; }
        if (snow) sprites.push(x + Math.sin(time * 1.3 + h1 * 20) * 0.35, y, z + Math.cos(time * 1.1 + h2 * 20) * 0.35, 0.075 + h1 * 0.05, 0.95, 0.97, 1, 0.9, SPR.flake, time + h1 * 6, 1, Math.max(0.35, U.uDay.value));
        else sprites.push(x, y, z, 0.045, 0.66, 0.74, 0.9, 0.5, SPR.drop, 0.05, 15, Math.max(0.3, U.uDay.value));
      }
    }
  }
  renderBolts(batches, alpha) {
    for (const b of this.game.weather.bolts) {
      const age = this.now() - b.t + alpha; if (age > 7) continue;
      if (age > 2.5 && age < 4) continue;
      const r = PH.rng(b.seed);
      let x = b.x, y = b.y + 62, z = b.z;
      const seg = 14;
      for (let i = 0; i < seg; i++) {
        const nx = i === seg - 1 ? b.x : x + (r() - 0.5) * 7, ny = b.y + 62 - (i + 1) * 62 / seg, nz = i === seg - 1 ? b.z : z + (r() - 0.5) * 7;
        pushBeam(batches.boxes, [x, y, z], [nx, ny, nz], 0.28 * (1 - age / 9), [0.85, 0.9, 1], [1, 1, 1], PAT.glow, BF.emissive | BF.noshadow, [1, 1, 1, 1]);
        if (r() < 0.35) pushBeam(batches.boxes, [x, y, z], [x + (r() - 0.5) * 14, y - r() * 8, z + (r() - 0.5) * 14], 0.1, [0.75, 0.82, 1], null, PAT.glow, BF.emissive | BF.noshadow, [1, 1, 1, 1]);
        x = nx; y = ny; z = nz;
      }
      batches.glows.push(b.x, b.y + 1.5, b.z, 9, 0.75, 0.82, 1, 0.7 * (1 - age / 7), SPR.glowdot, 0, 1, 1);
    }
  }
  // crosshair target outline and mining cracks
  renderOverlay(batches, player) {
    if (!player || player.dead || player.spectator || !player.target) return;
    const t = player.target, boxes = t.box;
    if (boxes) {
      let b = boxes[0].slice();
      for (const c of boxes) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], c[i]); b[i + 3] = Math.max(b[i + 3], c[i + 3]); }
      const e = 0.004, th = 0.012, col = [0.05, 0.05, 0.06];
      const [x0, y0, z0, x1, y1, z1] = [b[0] - e, b[1] - e, b[2] - e, b[3] + e, b[4] + e, b[5] + e];
      const put = (x, y, z, sx, sy, sz) => pushBox(batches.boxes, x, y, z, sx, sy, sz, 0, 0, 0, col, col, 0, BF.noshadow | BF.outline, [1, 0.5, 0.5, 0.5]);
      for (const y of [y0, y1]) for (const z of [z0, z1]) put((x0 + x1) / 2, y, z, x1 - x0 + th, th, th);
      for (const x of [x0, x1]) for (const z of [z0, z1]) put(x, (y0 + y1) / 2, z, th, y1 - y0 + th, th);
      for (const x of [x0, x1]) for (const y of [y0, y1]) put(x, y, (z0 + z1) / 2, th, th, z1 - z0 + th);
    }
    const br = player.breaking;
    if (br && br.progress > 0.02 && boxes) {
      const b = boxes[0], stage = Math.min(9, Math.floor(br.progress * 10));
      pushBox(batches.boxes, (b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, b[3] - b[0] + 0.008, b[4] - b[1] + 0.008, b[5] - b[2] + 0.008, 0, 0, 0, [0.04, 0.03, 0.03], [0.04, 0.03, 0.03], PAT.crack, BF.noshadow, [1, 0.6, 0.6, 0.6], (stage + 1) / 10);
    }
  }
}
