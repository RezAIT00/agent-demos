// ---------------------------------------------------------------- explore the table by hand
// Drag to orbit, wheel or pinch to zoom from the whole bowl down to the people, click a whole fruit to cut it.
const EX_REST = [-26, 0.4, 212, Math.PI / 2, 0.0, -Math.PI / 2, 100];         // the knife laid by the front edge
const EX_SPOTS = [{ x: 36, z: 128, yaw: Math.PI / 2 }, { x: -82, z: -74, yaw: Math.PI / 2 }, { x: 186, z: -30, yaw: Math.PI / 2 }];
const EX_WORLDS = [
  { fruit: 'kiwi', i: 0, mood: 'kiwi', rx: 27, rz: 28 }, { fruit: 'kiwi', i: 1, mood: 'kiwi', rx: 27, rz: 28 },
  { fruit: 'dragon', i: 1, mood: 'dragon', rx: 56, rz: 40 }, { fruit: 'dragon', i: 0, mood: 'dragon', rx: 56, rz: 40 },
  { fruit: 'melon', i: 1, mood: 'melon', rx: 100, rz: 56 },
  { fruit: 'orange', i: 0, mood: 'orange', rx: 35, rz: 35 }, { fruit: 'orange', i: 1, mood: 'orange', rx: 35, rz: 35 },
  { fruit: 'pom', i: 0, mood: 'pom', rx: 44, rz: 44 }, { fruit: 'pom', i: 1, mood: 'pom', rx: 44, rz: 44 },
];
const EX_TINT = { kiwi: '#e2ff86', dragon: '#ff6fc0', orange: '#ffa62e', pom: '#ff4a66', lime: '#e6ff9a', passion: '#ffd23a', fig: '#ff8a7a' };

class Explorer {
  constructor(world, film, onCutSound) {
    this.world = world; this.film = film; this.onCutSound = onCutSound;
    this.cuts = [];            // active hand cuts, newest last
    this.nextSpot = 0;
    this.cur = { az: 0.2, el: 0.7, dist: 900, target: V3(-50, 20, -30) };
    this.goal = { az: 0.2, el: 0.7, dist: 900, target: V3(-50, 20, -30) };
    this.clock = 41;
    this.cam = new THREE.PerspectiveCamera();
  }
  enter(from) {
    const off = from.pos.clone().sub(from.target);
    const d = off.length();
    const c = { az: Math.atan2(off.x, off.z), el: Math.asin(clamp(off.y / d, -1, 1)), dist: d, target: from.target.clone() };
    this.cur = Object.assign({}, c, { target: c.target.clone() });
    this.goal = c;
  }
  overview() { Object.assign(this.goal, { az: 0.34, el: 0.68, dist: 1480 }); this.goal.target.set(-92, 20, -44); }
  minEl(dist) { return Math.max(0.1, Math.asin(Math.min(0.86, 13 / Math.max(dist, 1)))); }
  // frozen: the world holds still but the camera still answers
  tick(dt, frozen = false) {
    if (!frozen) this.clock += dt;
    const k = 1 - Math.exp(-dt * 9), c = this.cur, g = this.goal;
    g.el = clamp(g.el, this.minEl(g.dist), 1.48);
    c.az += (g.az - c.az) * k; c.el += (g.el - c.el) * k;
    c.dist = Math.exp(lerp(Math.log(c.dist), Math.log(g.dist), k));
    c.target.lerp(g.target, k);
    for (const cut of this.cuts) this.fly(cut);
  }
  camera() {
    const c = this.cur;
    const pos = V3(Math.cos(c.el) * Math.sin(c.az), Math.sin(c.el), Math.cos(c.el) * Math.cos(c.az)).multiplyScalar(c.dist).add(c.target);
    // a macro lens up close, opening out again when the whole table (and the bowl) must fit
    return { pos, target: c.target.clone(), dist: c.dist, aperture: clamp(c.dist * 0.016, 0.14, 8), exposure: 1.1, fov: lerp(31, 22, smooth(25, 220, c.dist)) + 7 * smooth(700, 1350, c.dist) };
  }
  // the sky of whichever world we have dropped into
  mood(c) {
    let best = null, bw = 0, centre = null;
    for (const e of EX_WORLDS) {
      const f = this.world.fruits[e.fruit];
      const p = V3().setFromMatrixPosition(f.restMatrix(e.i));
      const q = Math.hypot((c.target.x - p.x) / e.rx, (c.target.z - p.z) / e.rz);
      const w = smooth(1.35, 0.95, q) * smooth(210, 85, c.dist);
      if (w > bw) { bw = w; best = e; centre = p; }
    }
    const A = MOODS.kitchen, B = best ? MOODS[best.mood] : MOODS.kitchen;
    const v3 = (k) => V3(lerp(A[k][0], B[k][0], bw), lerp(A[k][1], B[k][1], bw), lerp(A[k][2], B[k][2], bw));
    return { sun: v3('sun'), sunDir: v3('dir').normalize(), amb: v3('amb'), top: v3('top'), hor: v3('hor'), glow: v3('glow'), w: best ? B.w * bw : 0, stars: B.stars * bw, cloud: B.cloud * bw, ex: lerp(1, B.ex, bw), centre: centre || V3(0, -9999, 0), rad: best ? V2(best.rx, best.rz) : V2(1, 1) };
  }
  ray(nx, ny) {
    const c = this.camera();
    const cam = this.cam;
    cam.fov = c.fov; cam.aspect = 0.8; cam.near = 1; cam.far = 9000;
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.target); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(V2(nx, ny), cam);
    return rc.ray;
  }
  // what is under the pointer: a world face if there is one, else the board
  surfaceAt(nx, ny) {
    const ray = this.ray(nx, ny);
    let best = null, bd = 1e9;
    const faces = EX_WORLDS.map((e) => ({ f: this.world.fruits[e.fruit], i: e.i, r: Math.max(e.rx, e.rz) }));
    for (const k of ['fig', 'passion', 'lime']) faces.push({ f: this.world.fruits[k], i: 0, r: this.world.fruits[k].R });
    for (const cut of this.cuts) if (this.clock > cut.open + 1) faces.push({ f: cut.f, i: 0, r: cut.f.R }, { f: cut.f, i: 1, r: cut.f.R });
    for (const s of faces) {
      if (!s.f.halves[s.i].visible) continue;
      const m = s.f.matrixAt(s.i, this.clock);
      const p = V3().setFromMatrixPosition(m), n = V3(0, 1, 0).transformDirection(m);
      const den = ray.direction.dot(n);
      if (den > -0.05) continue;
      const d = p.clone().sub(ray.origin).dot(n) / den;
      const hit = ray.at(d, V3());
      if (d > 0 && d < bd && hit.distanceTo(p) < s.r * 1.05) { bd = d; best = hit.add(n.multiplyScalar(1.5)); }
    }
    if (best) return { point: best, face: true };
    const d = -ray.origin.y / Math.min(-1e-3, ray.direction.y);
    const hit = ray.at(clamp(d, 0, 4000), V3());
    hit.x = clamp(hit.x, -380, 240); hit.z = clamp(hit.z, -300, 230);
    return { point: hit, face: false };
  }
  drag(dx, dy) {
    this.goal.az -= dx * 0.0052;
    this.goal.el = clamp(this.goal.el + dy * 0.0042, this.minEl(this.goal.dist), 1.48);
  }
  zoom(factor, nx, ny) {
    const g = this.goal, old = g.dist;
    g.dist = clamp(old * factor, 9, 1700);
    const k = g.dist / old;
    if (k < 1) g.target.lerp(this.surfaceAt(nx, ny).point, 1 - k);
    else if (g.dist > 260) g.target.lerp(V3(-92, 20, -44), Math.min(1, (k - 1) * 0.9));
  }
  wholeFruitAt(nx, ny) {
    const ray = this.ray(nx, ny);
    let best = null, bd = 1e9;
    for (const f of this.world.bowl) {
      if (this.cuts.some((c) => c.f === f)) continue;
      const c = V3(f.center.x, f.center.y + f.R * 0.9, f.center.z);
      const t = ray.closestPointToPoint(c, V3());
      const d = t.distanceTo(ray.origin);
      if (t.distanceTo(c) < f.R * 1.1 && d < bd) { bd = d; best = f; }
    }
    return best;
  }
  click(nx, ny) {
    const f = this.wholeFruitAt(nx, ny);
    if (f) { this.cut(f); return; }
    const s = this.surfaceAt(nx, ny);
    if (s.face) { this.goal.target.copy(s.point); this.goal.dist = clamp(this.goal.dist * 0.45, 24, 140); }
  }
  // lift a fruit out of the bowl on to the board and bring the knife down through it
  cut(f) {
    if (this.cuts.length >= EX_SPOTS.length) this.putBack(this.cuts.shift());
    const used = new Set(this.cuts.map((c) => c.spot));
    let spot = this.nextSpot;
    while (used.has(spot)) spot = (spot + 1) % EX_SPOTS.length;
    this.nextSpot = (spot + 1) % EX_SPOTS.length;
    const S = EX_SPOTS[spot];
    const kind = f.source.name;
    const open = this.clock + 2.1;
    f.kin = CUT_KIN([0.66, 19], [0.62, 18]);
    f.sims = f.kin.map((k) => rollSim(f.profile, f.com, f.k2, k.th0, k.om0, { rest: Math.PI / 2, ...(k.opt || {}) }));
    f.pre = 1.3;
    f.override = open;
    const cut = { f, spot, S, open, t0: this.clock, from: V3(f.home.x, f.home.y, f.home.z), fromYaw: f.home.yaw, juice: null, sounded: false };
    const knifeAt = (t) => { const v = this.knifePath(cut, t); return V3(v[0], Math.max(0.2, v[1]), v[2]); };
    // the juice is laid out for the fruit where it will be cut
    const keep = f.center.clone();
    f.center.set(S.x, 0, S.z); f.n.set(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
    const heights = { kiwi: kiwiHeight, dragon: dragonHeight, orange: orangeHeight, pom: pomHeight };
    cut.juice = new CutJuice(this.world.scene, f, knifeAt, { seed: 40 + spot + this.cuts.length, tint: EX_TINT[kind], heightFn: heights[kind] || (() => 0), t0: open - 0.9, t1: open + 0.9, nLig: 11, nSpray: 120 });
    f.center.copy(keep);
    this.world.juice.push(cut.juice);
    this.film.collectCasters(this.world.scene);
    this.cuts.push(cut);
    Object.assign(this.goal, { dist: f.R * 9, el: 0.72, az: 0.22 });
    this.goal.target.set(S.x, f.R * 0.55, S.z);
  }
  fly(cut) {
    const f = cut.f, s = smoother(0, 1.0, this.clock - cut.t0);
    f.center.set(lerp(cut.from.x, cut.S.x, s), lerp(cut.from.y, 0, s) + 90 * Math.sin(Math.PI * s), lerp(cut.from.z, cut.S.z, s));
    const yaw = lerp(cut.fromYaw, cut.S.yaw, s);
    f.n.set(Math.cos(yaw), 0, -Math.sin(yaw));
    if (!cut.sounded && this.clock > cut.open - 0.42) { cut.sounded = true; this.onCutSound?.(); }
  }
  putBack(cut) {
    const f = cut.f;
    f.override = null;
    f.center.set(f.home.x, f.home.y, f.home.z);
    f.n.set(Math.cos(f.home.yaw), 0, -Math.sin(f.home.yaw));
    this.world.scene.remove(cut.juice.group);
    this.world.juice.splice(this.world.juice.indexOf(cut.juice), 1);
  }
  knifePath(cut, t) {
    const { S, open, f } = cut;
    const H = f.R * 2 + 26;
    const above = [S.x, H, S.z, S.yaw, -0.05, 0, 120];
    const mid = [S.x, f.R * 0.8, S.z, S.yaw, -0.02, 0, 120];
    const down = [S.x, 0.4, S.z, S.yaw, -0.005, 0, 120];
    const lift = [lerp(S.x, EX_REST[0], 0.5), H + 30, lerp(S.z, EX_REST[2], 0.5), S.yaw, -0.1, -0.5, 120];
    const keys = [[open - 2.1, EX_REST], [open - 0.95, above], [open, mid], [open + 0.65, down], [open + 1.15, down], [open + 2.0, lift], [open + 2.9, EX_REST]];
    if (t <= keys[0][0]) return EX_REST;
    for (let i = 0; i < keys.length - 1; i++) {
      const [ta, a] = keys[i], [tb, b] = keys[i + 1];
      if (t < tb) {
        const u = (t - ta) / (tb - ta);
        // a steady stroke through the fruit, eased moves either side of it
        const k = i === 1 ? u * u : i === 2 ? u : u * u * (3 - 2 * u);
        const out = a.map((x, j) => lerp(x, b[j], k));
        if (i === 0) out[1] += 70 * Math.sin(Math.PI * k);
        return out;
      }
    }
    return EX_REST;
  }
  pose() {
    const last = this.cuts[this.cuts.length - 1];
    const v = last ? this.knifePath(last, this.clock) : EX_REST;
    knifeMatrix(this.world.knife.group.matrix, V3(v[0], Math.max(0.2, v[1]), v[2]), v[3], v[4], v[5], v[6]);
    this.world.knife.group.matrixWorldNeedsUpdate = true;
  }
  reset() { while (this.cuts.length) this.putBack(this.cuts.pop()); this.clock = 41; this.film.collectCasters(this.world.scene); }
}
