/* ===================== arcology trees: skyscrapers shaped like giant trees ===================== */
const ARC_DECKS = [];         // {x,y,z,r} world positions of walkable decks (for tiny people)
const GARDEN_GREENS = [0x58c844, 0x4fbf46, 0x68d24c, 0x7bdc58, 0x3fae44];
const BLOSSOM = [0xff8fb8, 0xffd3e4, 0xffffff, 0xb07cff, 0xffd34a, 0xff9a3a];
function makeArcology(A, seed) {
  const r = rng(seed), vs = 0.5, H = Math.round(A.h / vs), W = 136, Hy = H + 30, c = W / 2;
  const S = new VB(W, Hy, W), Gd = new VB(W, Hy, W);
  const WHITE = [0xf7f3ea, 0xefe9dc, 0xf3eee3], GOLD = 0xe8b84a;
  const decks = [], falls = [], bal = [];
  /* ---- trunk ---- */
  const yf = Math.round(H * (0.36 + r() * 0.06));
  const sway = [r() * TAU, r() * TAU], amp = [3 + r() * 2.5, 3 + r() * 2.5];
  const trunkC = y => [c + amp[0] * Math.sin(y * 0.05 + sway[0]) * Math.min(1, y / 20), c + amp[1] * Math.sin(y * 0.045 + sway[1]) * Math.min(1, y / 20)];
  const trunkR = y => lerp(8.2, 5.6, y / yf) + 6.5 * Math.exp(-y / 7);
  for (let y = 0; y <= yf; y++) {
    const [cx, cz] = trunkC(y), rr = trunkR(y);
    S.cylY(Math.round(cx), Math.round(cz), y, y + 1, rr, 0, (x, yy, z) => V(pickp(WHITE, x, yy, z)));
  }
  /* trunk bands + glowing lift strip + windows */
  const fork = trunkC(yf);
  /* ---- branches ---- */
  const nb = 3, baseAng = r() * TAU, branches = [];
  const tops = [0.80, 0.93, 1.0].sort(() => r() - 0.5);
  for (let i = 0; i < nb; i++) {
    const th = baseAng + i * TAU / nb + (r() - 0.5) * 0.5, reach = 22 + r() * 10, top = Math.round(H * tops[i]);
    const pts = [];
    const N = 70;
    for (let k = 0; k <= N; k++) {
      const s = k / N, a = th + 0.3 * s;
      const hr = reach * (1 - Math.pow(1 - s, 2.1)) * (0.9 + 0.1 * Math.sin(s * 6 + i));
      const y = yf + (top - yf) * Math.pow(s, 0.85);
      pts.push([fork[0] + Math.cos(a) * hr, y, fork[1] + Math.sin(a) * hr, lerp(5.8, 2.1, Math.pow(s, 0.8))]);
    }
    for (let k = 0; k < N; k++) { const a = pts[k], b = pts[k + 1]; const rr = a[3]; for (let t = 0; t <= 1; t += 0.5) { const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t); S.ell(x, y, z, rr, rr * 1.3, rr, 0, (px, py, pz) => V(pickp(WHITE, px, py, pz))); } }
    branches.push({ th, pts, top, reach });
  }
  /* ---- platforms ---- */
  const platform = (px, py, pz, R, kind) => {
    const Rn = i => R * (1 + 0.10 * Math.sin(i * 3.1 + seed) + 0.06 * Math.sin(i * 7.7));
    const pr = [];
    for (let z = Math.floor(pz - R * 1.25); z <= Math.ceil(pz + R * 1.25); z++) for (let x = Math.floor(px - R * 1.25); x <= Math.ceil(px + R * 1.25); x++) {
      const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx), Re = Rn(a * 2);
      if (d > Re) continue;
      const f = d / Re, depth = Math.round(3.5 * (1 - f * f));
      for (let y = py - depth; y <= py; y++) S.set(x, y, z, V(y < py - 1 ? (d > Re - 1.5 ? GOLD : pickp(WHITE, x, y, z)) : pickp(WHITE, x, y, z)));
      /* garden layer */
      const gx = x, gz = z, gy = py + 1;
      let col = pickp(GARDEN_GREENS, gx, gy, gz);
      if (f > 0.9) col = 0xf4f0e6;
      Gd.set(gx, gy, gz, V(col));
      pr.push([x, z, d, f]);
      /* rim: railing + hanging plants */
      if (f > 0.93) {
        if ((x + z) % 2 === 0) Gd.set(gx, gy + 1, gz, V(0xffffff));
        if (hash3(x, py, z, 9) < 0.22 && f > 0.95) { const len = 3 + Math.floor(hash3(x, py, z, 10) * 9); for (let k = 1; k <= len; k++) { const col = hash3(x, py + k, z, 3) < 0.16 ? pickp(BLOSSOM, x, k, z) : pickp([0x3fae44, 0x52b848, 0x2f8a3a], x, k, z); Gd.setIfEmpty(x, py - depth - k + 0, z, V(col)); } }
        if (hash3(x, py, z, 11) < 0.1) Gd.set(x, py - depth, z, V(0xffe39a, 2));
      }
    }
    /* decor */
    const sc = pr.filter(p => p[3] < 0.85);
    for (const [x, z, d, f] of sc) {
      const h = hash3(x, py, z, 21);
      if (h < 0.05) { /* tree */
        const th = 2 + Math.floor(hash3(x, py, z, 22) * 3), cr = 1.8 + hash3(x, py, z, 23) * 1.6, bl = hash3(x, py, z, 24) < 0.25 ? pickp(BLOSSOM, x, py, z) : 0;
        for (let k = 1; k <= th; k++) Gd.set(x, py + 1 + k - 1, z, V(0x7a5636));
        Gd.sphere(x, py + 1 + th, z, cr, V(0), (xx, yy, zz) => V(bl && hash3(xx, yy, zz, 5) < 0.5 ? bl : mixHex(0x2f8e3c, 0x7bd84c, hash3(xx, yy, zz, 6))));
      } else if (h < 0.16) Gd.set(x, py + 2, z, V(pickp(BLOSSOM, x, py, z)));
      else if (h < 0.2) Gd.set(x, py + 2, z, V(pickp([0x3fae44, 0x52b848], x, py, z)));
    }
    /* a little building / greenhouse */
    if (R > 10 && kind !== 'top') {
      const bx = Math.round(px + Math.cos(r() * TAU) * R * 0.3), bz = Math.round(pz + Math.sin(r() * TAU) * R * 0.3), w = 5 + Math.floor(r() * 3), dpt = 4 + Math.floor(r() * 3), hh = 4 + Math.floor(r() * 3);
      const roof = pick(r, [0xe8684a, 0x3fb0a0, 0xe8b84a, 0x8a7ad8]);
      if (r() < 0.5) {
        Gd.box(bx, py + 1, bz, bx + w, py + 1 + hh, bz + dpt, V(0xfbf8f0)); Gd.box(bx - 1, py + 1 + hh, bz - 1, bx + w + 1, py + 2 + hh, bz + dpt + 1, V(roof));
        for (let k = 0; k < w; k += 2) { Gd.set(bx + k, py + 3, bz - 0, V(0xffc870, 2)); Gd.set(bx + k, py + 3, bz + dpt - 1, V(0xffc870, 2)); }
      } else { Gd.box(bx, py + 1, bz, bx + w, py + 1 + hh, bz + dpt, GL(0xcfeeff)); Gd.shellBox(bx, py + 1, bz, bx + w, py + 2 + hh, bz + dpt, V(0xffffff)); Gd.box(bx + 1, py + 1, bz + 1, bx + w - 1, py + 3, bz + dpt - 1, V(0x5fcf4a)); }
    }
    decks.push({ x: px, y: py + 1, z: pz, r: R * 0.8 });
    return { x: px, y: py, z: pz, R };
  };
  const plats = [];
  /* ground garden ring around the trunk base */
  plats.push(platform(c, 2, c, 26, 'base'));
  plats.push(platform(trunkC(Math.round(yf * 0.55))[0] + 12, Math.round(yf * 0.55), trunkC(Math.round(yf * 0.55))[1] - 6, 15, 'trunk'));
  for (const b of branches) {
    const ss = [0.3, 0.57, 0.84], Rs = [19, 15.5, 12];
    ss.forEach((s, k) => {
      const p = b.pts[Math.round(s * (b.pts.length - 1))], a = b.th + (r() - 0.5) * 1.2, R = Rs[k] * (0.9 + r() * 0.2);
      plats.push(platform(p[0] + Math.cos(a) * R * 0.5, Math.round(p[1]), p[2] + Math.sin(a) * R * 0.5, R, k === 2 ? 'high' : 'mid'));
    });
    const e = b.pts[b.pts.length - 1];
    plats.push(platform(e[0], Math.round(e[1]) + 1, e[2], 7.5, 'top'));
    /* spire + gold crown */
    S.cylY(Math.round(e[0]), Math.round(e[2]), Math.round(e[1]) + 2, Math.round(e[1]) + 9, 0.9, V(0xf4efe3)); Gd.set(Math.round(e[0]), Math.round(e[1]) + 10, Math.round(e[2]), V(0xfff0b0, 5));
  }
  /* ---- trunk details: windows, lift strip ---- */
  for (let y = 4; y < yf; y++) {
    const [cx, cz] = trunkC(y), rr = trunkR(y);
    for (let a = 0; a < 40; a++) {
      const an = a / 40 * TAU, x = Math.round(cx + Math.cos(an) * (rr - 0.3)), z = Math.round(cz + Math.sin(an) * (rr - 0.3));
      const strip = Math.abs(fract(an / TAU + 0.07) - 0.5) < 0.012;
      if (strip) { S.set(x, y, z, V(0x7fe9ff, 3)); continue; }
      if (y % 5 < 2 && hash3(a, y, seed, 3) < 0.3 && an > 0.2) S.set(x, y, z, V(0xffc870, 2));
    }
    if (y % 14 === 6) S.ringY(Math.round(cx), Math.round(cz), y, y + 1, rr + 0.4, 1.1, V(GOLD));
  }
  /* branch windows */
  for (const b of branches) for (let k = 4; k < b.pts.length - 4; k += 3) { const p = b.pts[k]; if (hash3(k, seed, 4, 1) < 0.7) S.setIfEmpty(p[0] + 0, p[1], p[2] + p[3], V(0xffc870, 2)); }
  /* ---- balconies ---- */
  for (let k = 0; k < 7; k++) {
    const y = Math.round(yf * (0.12 + 0.8 * k / 7)), [cx, cz] = trunkC(y), an = r() * TAU, rr = trunkR(y);
    const bx = Math.round(cx + Math.cos(an) * (rr + 2)), bz = Math.round(cz + Math.sin(an) * (rr + 2));
    S.box(bx - 3, y, bz - 3, bx + 3, y + 1, bz + 3, V(0xf5f0e6)); S.box(bx - 3, y + 1, bz - 3, bx + 3, y + 2, bz + 3, V(0x4fbf46)); S.ringY(bx, bz, y + 2, y + 3, 3.5, 0.9, V(0xffffff));
    decks.push({ x: bx, y: y + 2, z: bz, r: 2.2 });
  }
  /* ---- meshes ---- */
  const o = { s: vs, px: c, py: 0, pz: c, jit: 0.035 };
  const g = new THREE.Group();
  g.add(build(S, Object.assign({ mat: MAT.ceramic }, o)));
  g.add(build(Gd, Object.assign({ mat: MAT.soft }, o)));
  /* small waterfalls between levels */
  const wfs = [];
  for (let k = 0; k < 3; k++) {
    const p = plats[3 + k * 3 + (k % 2)] || plats[2]; if (!p) continue;
    const an = r() * TAU, ex = p.x + Math.cos(an) * p.R * 0.97, ez = p.z + Math.sin(an) * p.R * 0.97;
    wfs.push({ x: (ex - c) * vs, y: (p.y + 1) * vs, z: (ez - c) * vs, dx: Math.cos(an), dz: Math.sin(an), w: 1.4, len: 9 + r() * 6 });
  }
  const dd = decks.map(d => ({ x: (d.x - c) * vs, y: d.y * vs, z: (d.z - c) * vs, r: d.r * vs }));
  return { group: g, falls: wfs, decks: dd, top: branches.map(b => ({ x: (b.pts[b.pts.length - 1][0] - c) * vs, y: b.pts[b.pts.length - 1][1] * vs, z: (b.pts[b.pts.length - 1][2] - c) * vs })), plats };
}
function buildArcologies() {
  LAY.arco.forEach((A, i) => {
    const gy = groundY(A.x, A.z);
    const res = makeArcology(A, 100 + i * 17);
    res.group.position.set(A.x, gy, A.z); res.group.rotation.y = i * 1.3;
    world.add(res.group);
    const cs = Math.cos(res.group.rotation.y), sn = Math.sin(res.group.rotation.y);
    const toW = p => ({ x: A.x + p.x * cs + p.z * sn, y: gy + p.y, z: A.z - p.x * sn + p.z * cs });
    for (const d of res.decks) { const w = toW(d); ARC_DECKS.push({ x: w.x, y: w.y, z: w.z, r: d.r, tree: i }); }
    for (const f of res.falls) {
      const w = toW(f), dx = f.dx * cs + f.dz * sn, dz = -f.dx * sn + f.dz * cs;
      const ff = { x: w.x, y: w.y, z: w.z, dx, dz, w: f.w, len: f.len, small: true, out: 1.2 };
      ff.mesh = makeFall(ff); FALLS.push(ff);
      ff.mist = new Soft(10, { order: 7 });
    }
    BEAM_TARGETS.push({ x: A.x, y: gy + A.h * 0.55, z: A.z });
    A.tops = res.top.map(toW);
    A.built = true;
  });
}
