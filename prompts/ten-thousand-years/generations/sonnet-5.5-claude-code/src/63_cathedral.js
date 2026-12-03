// ------------------------------------------------------------------ the gothic cathedral (hero of 16-24 s)
// local frame: nave runs along x (west front at -x), south flank faces +z toward the camera
function buildCathedral() {
  const rng = makeRng(2200);
  const stone = C(0xedd5a2), stoneLt = C(0xfbe8bc), stoneDk = C(0xcdb184), roofC = C(0x4f7a76);
  const y = footing(CATH.x, CATH.z, 52, 26, CATH.ang) + 0.1;
  // every part shares one time window: the vines take the whole building from the spire downward
  const gone = () => [53.3, 2.05, DIE.SWALLOW, rng()];
  S.reset().frame(CATH.x, y, CATH.z, CATH.ang);
  const st = (t0, t1, ya, yb, death) => S.set({ stage: [t0, t1, y + ya, y + yb], death: death ?? (rng(), gone()), anim: [0, 0, 0, 0], pivot: [0, y, 0] }); // the spare draw keeps the seeded sequence
  const mat = (m, c) => S.set({ mat: m, color: c });

  // a pointed window on a wall: origin (cx,cz), outward normal (nx,nz)
  const lancet = (cx, cz, nx, nz, y0, w, h, o = {}) => {
    const tx = nz, tz = -nx;
    const P = (a, yy, off = 0.14) => [cx + tx * a + nx * off, yy, cz + tz * a + nz * off];
    const spring = h - w * 0.86;
    const outline = [[-w / 2, 0], [w / 2, 0], [w / 2, spring]];
    for (let i = 1; i <= 5; i++) { const t = i / 5 * Math.PI / 3; outline.push([-w / 2 + w * Math.cos(t), spring + w * Math.sin(t) * 0.99]); }
    for (let i = 4; i >= 0; i--) { const t = i / 5 * Math.PI / 3; outline.push([w / 2 - w * Math.cos(t), spring + w * Math.sin(t) * 0.99]); }
    mat(MAT.STAINED, [1, 1, 1]);
    const c = [0, h * 0.45];
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i + 1) % outline.length];
      S.tri(P(c[0], y0 + c[1]), P(a[0], y0 + a[1]), P(b[0], y0 + b[1]), [c[0] + w, c[1]], [a[0] + w, a[1]], [b[0] + w, b[1]]);
    }
    mat(MAT.GOTHIC, stoneLt);
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i + 1) % outline.length];
      S.beam(P(a[0], y0 + a[1], 0.2), P(b[0], y0 + b[1], 0.2), o.frame ?? 0.24, 0.3);
    }
    if (w > 1.2) {
      S.beam(P(0, y0, 0.2), P(0, y0 + h * 0.93, 0.2), 0.16);
      S.beam(P(-w / 2, y0 + spring, 0.2), P(w / 2, y0 + spring, 0.2), 0.14);
    }
  };
  const rose = (cx, cz, nx, nz, cy, r) => {
    const tx = nz, tz = -nx;
    const P = (a, b, off = 0.16) => [cx + tx * a + nx * off, cy + b, cz + tz * a + nz * off];
    const n = 20;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, b = (i + 1) / n * TAU;
      mat(MAT.STAINED, [1, 1, 1]);
      S.tri(P(0, 0), P(Math.cos(a) * r, Math.sin(a) * r), P(Math.cos(b) * r, Math.sin(b) * r), [r, r], [r + Math.cos(a) * r, r + Math.sin(a) * r], [r + Math.cos(b) * r, r + Math.sin(b) * r]);
      mat(MAT.GOTHIC, stoneLt);
      S.beam(P(Math.cos(a) * r, Math.sin(a) * r, 0.24), P(Math.cos(b) * r, Math.sin(b) * r, 0.24), 0.45, 0.35);
      S.beam(P(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 0.24), P(Math.cos(b) * r * 0.42, Math.sin(b) * r * 0.42, 0.24), 0.2);
      if (i % 2 === 0) S.beam(P(Math.cos(a) * r * 0.1, Math.sin(a) * r * 0.1, 0.24), P(Math.cos(a) * r, Math.sin(a) * r, 0.24), 0.18);
    }
  };
  const pinnacle = (x, z, y0, h, w) => {
    mat(MAT.GOTHIC, stoneLt);
    S.box(x, y0, z, w, h * 0.4, w, { vBase: y });
    S.cone(x, y0 + h * 0.4, z, w * 0.85, h * 0.6, 4, { rot: Math.PI / 4, flat: true });
  };

  // foundations
  st(15.85, 16.7, -3, 1.4, gone(0.7));
  mat(MAT.STONE, stoneDk);
  S.box(-1, -3, 0, 52, 4.1, 23.5, { vBase: y });
  S.box(7, -3, 0, 13, 4.1, 33, { vBase: y });
  S.box(-1, 1.1, 0, 50, 0.35, 21.5, { vBase: y });

  // aisles
  const aisleH = 10.2;
  for (const sz of [1, -1]) {
    st(16.55, 17.85, 1.4, aisleH);
    mat(MAT.GOTHIC, stone);
    S.box(-10, 1.4, sz * 7.4, 24, aisleH - 1.4, 4.6, { top: false, vBase: y });
    S.box(16.5, 1.4, sz * 7.4, 9, aisleH - 1.4, 4.6, { top: false, vBase: y });
    st(16.9, 18.0, 2.5, aisleH);
    for (const x of [-19.4, -14.6, -9.8, -5.0, -0.2]) lancet(x, sz * 9.7, 0, sz, 2.8, 2.3, 6.3);
    for (const x of [14.6, 18.9]) lancet(x, sz * 9.7, 0, sz, 2.8, 2.1, 6.3);
    // lean-to roofs and parapet
    st(19.0, 19.9, aisleH, aisleH + 3.4);
    mat(MAT.LEAD, roofC);
    for (const [x0, x1] of [[-22, 2], [12, 21]]) {
      const a = [x0, aisleH, sz * 9.7], b = [x1, aisleH, sz * 9.7], c = [x1, aisleH + 2.8, sz * 5], d = [x0, aisleH + 2.8, sz * 5];
      if (sz > 0) S.quad(a, b, c, d); else S.quad(b, a, d, c);
    }
    st(19.2, 19.9, aisleH, aisleH + 1.4);
    mat(MAT.GOTHIC, stoneLt);
    S.box(-10, aisleH, sz * 9.7, 24, 0.5, 0.4, { vBase: y });
    for (let x = -21.4; x < 2; x += 1.2) S.box(x, aisleH + 0.5, sz * 9.7, 0.28, 0.75, 0.3, { vBase: y });
  }

  // central vessel: nave, choir
  const naveH = 20.5;
  st(17.0, 18.75, 1.4, naveH);
  mat(MAT.GOTHIC, stone);
  S.box(-10, 1.4, 0, 24, naveH - 1.4, 10.2, { top: false, vBase: y });
  S.box(16.5, 1.4, 0, 9, naveH - 1.4, 10.2, { top: false, vBase: y });
  st(18.0, 18.9, 13, naveH);
  for (const sz of [1, -1]) {
    for (const x of [-19.4, -14.6, -9.8, -5.0, -0.2, 14.6, 18.9]) lancet(x, sz * 5.1, 0, sz, 13.3, 2.0, 6.0);
    mat(MAT.GOTHIC, stoneLt);
    S.box(-10, naveH - 0.35, sz * 5.25, 24, 0.55, 0.4, { vBase: y });
    S.box(16.5, naveH - 0.35, sz * 5.25, 9, 0.55, 0.4, { vBase: y });
  }
  // transept
  st(17.2, 18.9, 1.4, naveH);
  mat(MAT.GOTHIC, stone);
  S.box(7, 1.4, 0, 10.4, naveH - 1.4, 30, { top: false, vBase: y });
  st(17.9, 19.0, 3, naveH);
  for (const sz of [1, -1]) {
    lancet(4.6, sz * 15, 0, sz, 4.2, 2.0, 7.0);
    lancet(9.4, sz * 15, 0, sz, 4.2, 2.0, 7.0);
    rose(7, sz * 15, 0, sz, 16.0, 3.3);
    // portal
    mat(MAT.DARK, [0, 0, 0]);
    S.box(7, 1.4, sz * 15.05, 2.4, 3.6, 0.2);
    mat(MAT.GOTHIC, stoneLt);
    S.beam([5.4, 1.4, sz * 15.3], [5.6, 5.0, sz * 15.3], 0.5);
    S.beam([8.6, 1.4, sz * 15.3], [8.4, 5.0, sz * 15.3], 0.5);
    S.beam([5.6, 5.0, sz * 15.3], [7, 7.0, sz * 15.3], 0.45);
    S.beam([8.4, 5.0, sz * 15.3], [7, 7.0, sz * 15.3], 0.45);
    for (const x of [1.9, 12.1]) {
      for (const [dz, w] of [[14.4, 1.5], [11, 1.0]]) { mat(MAT.GOTHIC, stoneDk); S.box(x, 1.4, sz * dz, w, 17, w, { vBase: y }); }
      pinnacle(x, sz * 14.4, 18.4, 7.5, 1.3);
    }
    lancet(12.2, sz * 9.5, 1, 0, 12, 1.6, 6.0);
    lancet(1.8, sz * 9.5, -1, 0, 12, 1.6, 6.0);
  }
  // apse
  const apse = [];
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i / 5 * Math.PI; apse.push([21 + Math.cos(a) * 5.6, Math.sin(a) * 5.1]); }
  for (let i = 0; i < 5; i++) {
    const [ax, az] = apse[i], [bx, bz] = apse[i + 1];
    st(17.1, 18.8, 1.4, naveH);
    mat(MAT.GOTHIC, stone);
    S.quad([bx, 1.4, bz], [ax, 1.4, az], [ax, naveH, az], [bx, naveH, bz]);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    let nx = mx - 21, nz = mz; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
    st(18.0, 19.0, 4, naveH);
    lancet(mx, mz, nx, nz, 5.0, 1.7, 12.5);
    st(18.1, 19.2, 1.4, 16);
    mat(MAT.GOTHIC, stoneDk);
    const ox = 21 + (bx - 21) * 1.34, oz = bz * 1.34;
    if (i < 4) {
      S.box(ox, 1.4, oz, 1.1, 11, 1.1, { vBase: y });
      pinnacle(ox, oz, 12.4, 5.5, 0.95);
      st(18.7, 19.5, 10, 18);
      mat(MAT.GOTHIC, stone);
      S.beam([ox, 11.6, oz], [bx, 17.2, bz], 0.5, 0.75);
    }
    st(19.1, 20.1, naveH, naveH + 8.4);
    mat(MAT.LEAD, roofC);
    S.tri([bx, naveH, bz], [ax, naveH, az], [21, naveH + 8.2, 0]);
  }
  // buttresses and flying arches
  for (const sz of [1, -1]) {
    for (const x of [-21.8, -17.0, -12.2, -7.4, -2.6, 1.8, 12.4, 16.8, 21.0]) {
      st(17.9, 19.1, 1.4, 21);
      mat(MAT.GOTHIC, stoneDk);
      S.box(x, 1.4, sz * 10.5, 1.0, 7.0, 2.6, { vBase: y });
      S.box(x, 8.4, sz * 10.9, 0.95, 5.4, 1.7, { vBase: y });
      pinnacle(x, sz * 11.1, 13.8, 6.2, 0.9);
      st(18.65, 19.55, 11, 19.5);
      mat(MAT.GOTHIC, stone);
      // quarter-circle flyer
      let prev = [x, 12.4, sz * 10.4];
      for (let k = 1; k <= 7; k++) {
        const u = k / 7;
        const cur = [x, 12.4 + 5.6 * Math.sin(u * Math.PI / 2), sz * (10.4 - 5.2 * u)];
        S.beam(prev, cur, 0.5, 0.6);
        prev = cur;
      }
      S.beam([x, 13.6, sz * 10.4], [x, 19.0, sz * 5.2], 0.28, 0.3);
    }
  }
  // great roofs
  const rise = 8.4;
  st(19.1, 20.15, naveH, naveH + rise + 1);
  mat(MAT.LEAD, roofC);
  S.gable(-10, naveH, 0, 24, 10.4, rise, { overhang: 0.2 });
  S.gable(16.5, naveH, 0, 9.2, 10.4, rise, { overhang: 0.2 });
  // transept roof, ridge along z, with gables
  for (const [za, zb] of [[-15.2, -5], [5, 15.2]]) {
    S.quad([12.4, naveH - 0.3, zb], [12.4, naveH - 0.3, za], [7, naveH + rise, za], [7, naveH + rise, zb]);
    S.quad([1.6, naveH - 0.3, za], [1.6, naveH - 0.3, zb], [7, naveH + rise, zb], [7, naveH + rise, za]);
  }
  mat(MAT.GOTHIC, stone);
  S.tri([1.8, naveH, 15], [12.2, naveH, 15], [7, naveH + rise + 0.2, 15], [0, 20], [10.4, 20], [5.2, 28.5]);
  S.tri([12.2, naveH, -15], [1.8, naveH, -15], [7, naveH + rise + 0.2, -15], [0, 20], [10.4, 20], [5.2, 28.5]);
  mat(MAT.GOTHIC, stoneLt);
  for (const sz of [15.1, -15.1]) {
    S.beam([1.6, naveH, sz], [7, naveH + rise + 0.5, sz], 0.55);
    S.beam([12.4, naveH, sz], [7, naveH + rise + 0.5, sz], 0.55);
    pinnacle(7, sz, naveH + rise, 4.0, 0.8);
  }
  for (let x = -21.5; x < 2; x += 1.6) S.box(x, naveH + rise - 0.05, 0, 0.3, 0.9, 0.18, { vBase: y });

  // west front: gable, rose, triple portal
  st(17.1, 19.2, 1.4, naveH + rise + 1);
  mat(MAT.GOTHIC, stone);
  S.box(-22.4, 1.4, 0, 1.4, naveH - 1.4, 11, { top: false, vBase: y });
  S.tri([-23.1, naveH, -5.5], [-23.1, naveH, 5.5], [-23.1, naveH + rise + 0.8, 0], [0, 20], [11, 20], [5.5, 29]);
  S.tri([-21.9, naveH, 5.5], [-21.9, naveH, -5.5], [-21.9, naveH + rise + 0.8, 0], [0, 20], [11, 20], [5.5, 29]);
  st(18.2, 19.4, 1.4, naveH + rise + 3);
  rose(-23.1, 0, -1, 0, 15.2, 3.7);
  for (const [zc, w, h] of [[0, 3.0, 5.6], [-3.9, 1.8, 4.0], [3.9, 1.8, 4.0]]) {
    mat(MAT.DARK, [0, 0, 0]);
    S.box(-23.15, 1.4, zc, 0.2, h * 0.7, w * 0.8);
    mat(MAT.GOTHIC, stoneLt);
    S.beam([-23.35, 1.4, zc - w / 2], [-23.35, h * 0.75, zc - w / 2], 0.4);
    S.beam([-23.35, 1.4, zc + w / 2], [-23.35, h * 0.75, zc + w / 2], 0.4);
    S.beam([-23.35, h * 0.75, zc - w / 2], [-23.35, h + 1.2, zc], 0.4);
    S.beam([-23.35, h * 0.75, zc + w / 2], [-23.35, h + 1.2, zc], 0.4);
  }
  S.beam([-23.2, naveH, -5.6], [-23.2, naveH + rise + 1.1, 0], 0.55);
  S.beam([-23.2, naveH, 5.6], [-23.2, naveH + rise + 1.1, 0], 0.55);
  pinnacle(-22.6, 0, naveH + rise + 0.8, 4.2, 0.8);
  // west turrets
  for (const sz of [1, -1]) {
    const zc = sz * 7.8;
    st(17.6, 20.2, 1.4, 27, gone(0.3 + rng() * 0.4));
    mat(MAT.GOTHIC, stone);
    S.box(-21.6, 1.4, zc, 5.0, 25.4, 5.0, { vBase: y });
    mat(MAT.GOTHIC, stoneLt);
    for (const h of [10.2, 18.6, 26.6]) S.box(-21.6, h, zc, 5.4, 0.45, 5.4, { vBase: y });
    for (const [nx, nz] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) {
      for (const off of [-0.9, 0.9]) {
        lancet(-21.6 + nx * 2.52 + nz * off, zc + nz * 2.52 - nx * off, nx, nz, 19.8, 1.1, 5.6, { frame: 0.18 });
        mat(MAT.DARK, [0, 0, 0]);
      }
    }
    lancet(-24.15, zc, -1, 0, 3.4, 1.5, 5.6);
    st(20.2, 21.1, 27, 38, gone(0.4));
    for (const [px, pz] of [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]]) pinnacle(-21.6 + px, zc + pz, 27, 4.2, 0.75);
    mat(MAT.LEAD, C(0x70807c));
    S.cone(-21.6, 27, zc, 2.7, 10.5, 8, { flat: true, vBase: y });
    scaffold(CATH.x + Math.cos(CATH.ang) * -21.6 + Math.sin(CATH.ang) * zc, CATH.z - Math.sin(CATH.ang) * -21.6 + Math.cos(CATH.ang) * zc, 5.2, 5.2, CATH.ang, y, y + 30, 18.0, 20.9, { back: true });
    S.reset().frame(CATH.x, y, CATH.z, CATH.ang);
  }

  // crossing tower
  st(19.35, 20.75, 20, 34.5, gone(0.5));
  mat(MAT.GOTHIC, stone);
  S.box(7, 19.5, 0, 10.6, 14.5, 10.6, { top: true, vBase: y });
  mat(MAT.GOTHIC, stoneLt);
  S.box(7, 28.6, 0, 11.1, 0.4, 11.1, { vBase: y });
  S.box(7, 33.6, 0, 11.3, 0.7, 11.3, { vBase: y });
  for (const [nx, nz] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) {
    for (const off of [-2.4, 0, 2.4]) lancet(7 + nx * 5.32 + nz * off, nz * 5.32 - nx * off, nx, nz, 28.9, 1.5, 4.4, { frame: 0.2 });
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    st(19.4, 20.9, 20, 36, gone(0.5));
    mat(MAT.GOTHIC, stoneDk);
    S.box(7 + sx * 5.35, 19.5, sz * 5.35, 1.4, 15, 1.4, { vBase: y });
    st(20.7, 21.4, 34, 43, [51.7 + rng() * 0.5, 1.6, DIE.TOPPLE, rng()]);
    S.set({ pivot: S.P([7 + sx * 5.35, 34.5, sz * 5.35]) });
    pinnacle(7 + sx * 5.35, sz * 5.35, 34.5, 8.2, 1.5);
  }
  // octagon and the great spire, rising inside its timber cage
  st(20.5, 21.05, 34, 38.5, gone(0.55));
  mat(MAT.GOTHIC, stone);
  S.cylinder(7, 34.2, 0, 4.7, 4.5, 3.8, 8, { flat: true, cap: true, rot: Math.PI / 8, vBase: y });
  const spireBase = 38, spireTop = 57.5, rBase = 4.35;
  const rAt = (h) => rBase * (1 - (h - spireBase) / (spireTop - spireBase)) + 0.12;
  const split = 45.5;
  const spirePiece = (ha, hb, t0, t1, death, pivot) => {
    st(t0, t1, ha, hb, death);
    if (pivot) S.set({ pivot: S.P(pivot) });
    mat(MAT.GOTHIC, stoneLt);
    S.cylinder(7, ha, 0, rAt(ha), rAt(hb), hb - ha, 8, { flat: true, rot: Math.PI / 8, vBase: y });
    mat(MAT.GOTHIC, stone);
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + i / 8 * TAU;
      S.beam([7 + Math.cos(a) * rAt(ha), ha, -Math.sin(a) * rAt(ha)], [7 + Math.cos(a) * rAt(hb), hb, -Math.sin(a) * rAt(hb)], 0.3);
      for (let h = ha + 1.2; h < hb - 0.5; h += 2.1) {
        const r = rAt(h) + 0.22;
        S.box(7 + Math.cos(a) * r, h, -Math.sin(a) * r, 0.34, 0.5, 0.34, { vBase: y });
      }
    }
    for (let h = ha + 3.5; h < hb - 2; h += 5.2) S.cylinder(7, h, 0, rAt(h) + 0.18, rAt(h + 0.35) + 0.18, 0.35, 8, { flat: true, rot: Math.PI / 8, vBase: y });
  };
  spirePiece(spireBase, split, 20.8, 21.4, gone(0.65));
  spirePiece(split, spireTop, 21.4, 21.93, [51.85, 1.7, DIE.TOPPLE, 0.43], [7, split, 0]);
  // gilded finial and capstone
  st(21.88, 22.02, spireTop - 0.2, spireTop + 3.4, [51.85, 1.7, DIE.TOPPLE, 0.43]);
  S.set({ pivot: S.P([7, split, 0]) });
  mat(MAT.STONE, stoneLt);
  S.box(7, spireTop - 0.15, 0, 0.75, 0.9, 0.75, { vBase: y });
  mat(MAT.ENERGY, C(0xffb640));
  S.set({ mat: MAT.LAMP, color: [1.0, 0.66, 0.18] });
  S.cylinder(7, spireTop + 0.75, 0, 0.12, 0.45, 0.45, 8);
  S.cylinder(7, spireTop + 1.2, 0, 0.45, 0.1, 0.45, 8);
  mat(MAT.PLAIN, C(0xd7a21c));
  S.box(7, spireTop + 1.6, 0, 0.16, 1.6, 0.16);
  S.box(7, spireTop + 2.45, 0, 0.9, 0.16, 0.16);
  S.reset();

  // the timber cage around the rising spire
  const c = Math.cos(CATH.ang), s = Math.sin(CATH.ang);
  const sx = CATH.x + c * 7, sz = CATH.z - s * 7;
  scaffold(sx, sz, 11.2, 11.2, CATH.ang, y + 20, y + 34.5, 19.4, 20.75, { back: true, fade: 0.9, color: C(0x9a7442) });
  S.reset().frame(sx, y, sz, CATH.ang);
  S.set({ mat: MAT.TIMBER, color: C(0x9a7442), stage: [20.55, 21.75, y + 34, y + 60], death: [22.15, 0.75, DIE.CRUMBLE, 0.77] });
  const levels = 9;
  for (let k = 0; k <= levels; k++) {
    const h = 34 + k * (24 / levels), r = 5.4 - k * 0.43;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, b = a + Math.PI / 2;
      const pa = [Math.cos(a) * r, h, Math.sin(a) * r], pb = [Math.cos(b) * r, h, Math.sin(b) * r];
      S.beam(pa, pb, 0.3);
      if (k < levels) {
        const r2 = 5.4 - (k + 1) * 0.43, h2 = h + 24 / levels;
        S.beam(pa, [Math.cos(a) * r2, h2, Math.sin(a) * r2], 0.34);
        S.beam(pa, [Math.cos(b) * r2, h2, Math.sin(b) * r2], 0.18);
      }
    }
  }
  S.reset();
  woodCrane(sx + 3.4, y + 34.3, sz - 3.0, 20.78, 21.85, 2.2);

  // banners hung from the west turrets once the work is done
  for (const [zc, col] of [[7.8, 0xb01d1d], [-7.8, 0x1d3f99]]) {
    const lx = -24.6, wx = CATH.x + c * lx + s * zc, wz = CATH.z - s * lx + c * zc;
    banner(wx - 0.5, y + 31, wz, 4.0, 2.2, C(col), 21.3, [40.5, 0.5, DIE.SINK, 0.2], zc);
  }
  occMark(CATH.x, CATH.z, 60, 38, CATH.ang, BIT.INDUSTRIAL | BIT.MODERN | BIT.FUTURE);
  CATH.baseY = y;
}
