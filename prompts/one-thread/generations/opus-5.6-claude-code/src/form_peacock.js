// ---------------------------------------------------------------------------
// FORM 0 - the peacock. Order along the thread: loose end, train (outer ring to inner), wings, body, neck, head, legs, rug.
// groups: 0 still, 1 head, 2.. one per train feather
// ---------------------------------------------------------------------------
const PCK = { base: [0, 1.28, -.34], R: 3.42, head: [0, 2.50, .30], neck: [0, 2.2, .26], hero: null };
function peacockFeathers() { // shared by layout and animation
  const F = []; const A = 113 * PI / 180, R = PCK.R; const rl = a => R * (1.03 - .16 * pow(abs(a) / A, 2));
  const rings = [[1.0, 44, 'T'], [.93, 29], [.83, 28], [.73, 26], [.635, 24], [.545, 22], [.46, 19], [.38, 16], [.305, 13], [.24, 10]];
  rings.forEach(([f, n, T], k) => { for (let j = 0; j < n; j++) { const u = (j + .5) / n, a = (k % 2 ? 1 : -1) * (u * 2 - 1) * A * (k % 2 ? 1 : .985); const L = rl(a) * f * (1 + .02 * sin(j * 2.4 + k)); F.push({ a, L, ring: k, T: !!T, z: .036 * k, re: T ? 0 : .066 + .092 * f, id: F.length }); } });
  return F;
}
function fanPos(a, rho, z, q) { const R = PCK.R, s = rho / R, al = a + .13 * sin(a) * s * s + .02 * sin(a * 7); q[0] = PCK.base[0] + sin(al) * rho; q[1] = PCK.base[1] + cos(al) * rho; q[2] = PCK.base[2] + z * (1 - .35 * s) + .42 * s * s - .1 * s; return q; }

// a single small satin feather: zig-zag across a midrib. dirs: T along, X across, Zn normal
function leaf(sp, p0, T, X, Z, L, Wd, o) {
  const n = max(4, Math.round(L / (o.step || .012))), C = [0, 0, 0, 0], ds = o.ds || sp.ds, bend = o.bend || 0, ang = o.ang === undefined ? .5 : o.ang, mm = o.m || 0, rib = o.rib;
  const at = (u, x, C2) => { const z = bend * u * u * L + (o.lift || 0) * u - (o.cup || .25) * x * x / max(Wd, .01), l = u * L; const X1 = p0[0] + T[0] * l + X[0] * x + Z[0] * z, Y1 = p0[1] + T[1] * l + X[1] * x + Z[1] * z, Z1 = p0[2] + T[2] * l + X[2] * x + Z[2] * z; const nx = 1.4 * x / max(Wd, .01) * .6; C[3] = o.rad || 1; o.col(C, u, x / Wd, X1, Y1, Z1); sp.a(X1, Y1, Z1, Z[0] + X[0] * nx, Z[1] + X[1] * nx, Z[2] + X[2] * nx, C[0], C[1], C[2], C[3], mm); };
  const wf = o.wf || (u => pow(sin(PI * pow(sat(u * .93 + .07), .8)), .7));
  for (let i = 0; i < n; i++) {
    const u = i / n; for (let sd = -1; sd <= 1; sd += 2) {
      const w = Wd * wf(u), k = max(2, Math.round(w * 1.15 / ds)); // out along the barb, back beside it
      for (let j = 0; j <= k; j++) { const x = j / k; at(min(1.05, u + ang * x * w / L), sd * x * w); } for (let j = k; j >= 0; j--) { const x = j / k; at(min(1.05, u + .5 / n + ang * x * w / L), sd * x * w); }
    }
  }
}
const OC = { pup: hex(0x3a10c8), pup2: hex(0x16066e), tq: hex(0x00d0e8), tq2: hex(0x0a5cff), cop: hex(0xe06a10), cop2: hex(0xa83a08), gold: hex(0xffc814), grn: hex(0x3fd02a), vio: hex(0x9a2be8) };
function ocellus(x, y, f, C) { // x,y in the unit disc, y towards the feather tip
  const d = sqrt(x * x * 1.05 + (y + .10) * (y + .10)), th = Math.atan2(x, -(y + .10)), notch = .15 * Math.exp(-th * th * 9);
  const e1 = .37 - notch, e2 = .60 + .04 * y, e3 = .80; let c;
  if (d < e1) c = lerp3(OC.pup2, OC.pup, sat(d / e1)); else if (d < e2) c = lerp3(OC.tq2, OC.tq, smooth(e1, e1 + .12, d)); else if (d < e3) c = lerp3(OC.cop, OC.cop2, sat((d - e2) / (e3 - e2)) * .7); else if (f < .895) c = OC.gold; else if (f < .955) c = OC.vio; else c = OC.grn;
  C[0] = c[0]; C[1] = c[1]; C[2] = c[2];
}
function buildPeacock() {
  const sp = new Spool(N + 200000), R = RNG(7), ds = sp.ds; sp.grp(0);
  // the loose end, lying on the rug beside the bird
  { const n = 2600, c = crv([[0, [1.62, .035, 2.05]], [.12, [1.35, .03, 2.3]], [.3, [1.0, .03, 2.0]], [.45, [1.35, .035, 1.6]], [.62, [1.95, .03, 1.55]], [.8, [2.2, .05, .8]], [1, [2.5, .3, .1]]]); for (let i = 0; i < n; i++) { const u = i / n, p = c(u), k = ramp([[0, 0xff2f86], [.4, 0xffb31a], [1, 0x19c25c]])(u); sp.a(p[0], p[1] + .004 * sin(u * 90), p[2], 0, 1, 0, k[0], k[1], k[2], 1.15, 0); } }
  const F = peacockFeathers(), q = [0, 0, 0], q1 = [0, 0, 0], RB = PCK.R; const barbC = ramp([[0, 0x06505e], [.25, 0x067a5a], [.5, 0x08963e], [.72, 0x0fa83a], [.9, 0x3fb41c], [1.02, 0xd8a00c]]), barbT = ramp([[0, 0x0a4fc0], [.35, 0x0a9ac0], [.6, 0x12c06a], [.8, 0x8fd016], [1, 0xffb40c]]);
  const info = [];
  for (const f of F) {
    const R = RNG(5000 + f.id), g = 2 + f.id, st = sp.n; const pos = rho => fanPos(f.a, rho, f.z, q); const b0 = pos(.10).slice();
    sp.link([b0[0], b0[1], b0[2] - .05], { g, n: 90, bow: [0, 0, -.05], col: hex(0xd8c070) });
    const fr = rho => { const p = fanPos(f.a, rho, f.z, q).slice(), p2 = fanPos(f.a, rho + .02, f.z, q1); const T = norm(sub(p2, p)); let X = norm(cross(T, [0, 0, 1])); const Z = cross(X, T); return { p, T, X, Z }; };
    const L = f.L, re = f.re, ry = re * 1.17, top = f.T ? L : L - 2 * ry; const vh = f.id % 3;
    // up the quill
    for (let i = 0, n = Math.round((top - .1) / ds); i <= n; i++) { const rho = .1 + (top - .1) * i / n; fanPos(f.a, rho, f.z, q); const c = lerp3(hex(0xf6e7b4), hex(0xe3b04a), i / n); sp.a(q[0], q[1], q[2] + .013, 0, 0, 1, c[0], c[1], c[2], 2.3 - 1.1 * i / n, 0); }
    if (!f.T) {
      const e = fr(top + ry), Z = e.Z, X = e.X, T = e.T, c0 = mad(e.p, Z, .022);
      // loose fringe round the eye
      const nf = 150; for (let i = 0; i < nf; i++) { const an = -2.55 + 5.1 * (i + .5) / nf, sx = sin(an), cy = cos(an); const l = (.055 + .10 * pow(max(0, cos(an * .5)), 1.5)) * (.8 + .4 * R()); const k = max(3, Math.round(l / ds)); for (let s = 0; s < 2; s++) for (let j = 0; j <= k; j++) { const u = s ? 1 - j / k : j / k, r0 = 1 - .12 + u * l / re, an2 = an + (s ? .022 : 0) + sin(an) * -.35 * u * .4; const x = sin(an2) * re * r0, y = cos(an2) * ry * r0, zz = .004 + .03 * u * u - .012; const cc = lerp3(barbC(sat(L / RB * .9 + .1 * u)), hex(vh === 1 ? 0xffb810 : vh === 2 ? 0x08d088 : 0x7a22e0), .1 + .7 * u); sp.a(e.p[0] + X[0] * x + T[0] * y + Z[0] * zz, e.p[1] + X[1] * x + T[1] * y + Z[1] * zz, e.p[2] + X[2] * x + T[2] * y + Z[2] * zz, Z[0], Z[1], Z[2], cc[0], cc[1], cc[2], .85, .8); } }
      sp.link([c0[0] + X[0] * re, c0[1] + X[1] * re, c0[2] + X[2] * re]);
      coilDisc(sp, c0, X, T, Z, re, ry, { pitch: .0122, dome: .032, rad: 1.12, ph: 0, m: .35, col: (C, x, y, f2) => ocellus(x, y, f2, C) });
      const bk = fr(top); sp.link(bk.p, { bow: mul(Z, -.05), col: hex(0x0a8a5a) });
    } else { // fish-tail tip
      const e = fr(L); const nf = 46; for (let i = 0; i < nf; i++) for (let sd = -1; sd <= 1; sd += 2) { const u = i / nf, l = .05 + .15 * sin(PI * min(1, u * .95 + .10)), an = .50 + .8 * u, k = max(3, Math.round(l / ds)); const o = mad(e.p, e.T, -.16 + .17 * (1 - u) + .0); for (let s = 0; s < 2; s++) for (let j = 0; j <= k; j++) { const v = s ? 1 - j / k : j / k; const x = sd * sin(an) * l * v, y = cos(an) * l * v + (s ? .002 : 0) + .05 * v * v; const cc = lerp3(hex(0x0a9a4a), hex(vh === 0 ? 0xf0b010 : vh === 1 ? 0x10c890 : 0x8a30e8), v * v); sp.a(o[0] + e.X[0] * x + e.T[0] * y, o[1] + e.X[1] * x + e.T[1] * y, o[2] + e.X[2] * x + e.T[2] * y + .03 * v * v, e.Z[0], e.Z[1], e.Z[2], cc[0], cc[1], cc[2], .95, .8); } } }
    // barbs, back down to the root
    const stp = .0125, nb = Math.round((top - .22) / stp); for (let i = 0; i < nb; i++) {
      const rho = top - i * stp, s = rho / RB, e = fr(rho), l0 = (.06 + .19 * smooth(.05, .5, s)) * (f.T ? .72 : 1) * (.55 + .45 * smooth(0, .12, rho - .2)); for (let sd = -1; sd <= 1; sd += 2) {
        const l = l0 * (.82 + .36 * R()), k = max(3, Math.round(l / ds)), an = .78 + .16 * (R() - .5), sa = sin(an) * sd, ca = cos(an), zt = .02 + .035 * R(), cb = barbC(sat(s * .8 + .15 * f.L / RB)), ct = barbT(sat(s + .1 * (vh - 1))); for (let t = 0; t < 2; t++) for (let j = 0; j <= k; j++) { const u = t ? 1 - j / k : j / k, x = sa * l * u * (1 - .15 * u), y = ca * l * u + .25 * l * u * u + (t ? .006 : 0), z = zt * u * u, w = .55 * u * u; sp.a(e.p[0] + e.X[0] * x + e.T[0] * y + e.Z[0] * z, e.p[1] + e.X[1] * x + e.T[1] * y + e.Z[1] * z, e.p[2] + e.X[2] * x + e.T[2] * y + e.Z[2] * z, e.Z[0] + e.X[0] * sd * .5, e.Z[1] + e.X[1] * sd * .5, e.Z[2] + e.X[2] * sd * .5, mix(cb[0], ct[0], w), mix(cb[1], ct[1], w), mix(cb[2], ct[2], w), .92, .7); }
      }
    }
    info.push([st, sp.n]);
  }
  sp.mark('tailEnd');
  // wings: rust primaries fanned low, barred cream coverts above
  for (let sd = -1; sd <= 1; sd += 2) {
    const sh = [sd * .22, 1.42, -.06]; for (let i = 0; i < 11; i++) { const u = i / 10, an = mix(.55, 1.75, u), T = norm([sd * sin(an) * .92, -cos(an) * .9 + .0, -.25]), X = norm(cross(T, [0, 0, 1])), Z = cross(X, T), p = add(sh, [sd * .05 * u, -.05 + .06 * u, -.02 * i * .4 - .02]); sp.link(p, { g: 0, bow: [0, 0, -.06] }); leaf(sp, p, T, X, Z, .86 - .16 * u, .085, { step: .012, ang: .8, bend: .05, col: (C, a, x) => setc(C, lerp3(hex(0xe2571a), hex(0xff9a2e), sat(a * .8 + .25 * abs(x)))), m: 0 }); }
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const u = i / 8, an = mix(.35, 1.9, u), T = norm([sd * sin(an), -cos(an), .15]), X = norm(cross(T, [0, 0, 1])), Z = cross(X, T), p = add(sh, [sd * (.02 + .03 * u), -.02 + .05 * u, .03 + .022 * r]); sp.link(p, { bow: [0, 0, -.03] }); leaf(sp, p, T, X, Z, .52 - .095 * r, .07, { step: .012, ang: .7, bend: .1, col: (C, a, x) => { const b = fract(a * (7 - r) + .22 * abs(x) + r * .3) < .42; setc(C, b ? hex(0x2a1c66) : lerp3(hex(0xffe3a0), hex(0xffc45a), a)); } }); }
  }
  // body and neck: one long shape, laid from the belly up so every row of feathers overlaps the one below
  const K = crv([[0, [.60, -.02, .02, .02]], [.05, [.64, -.01, .13, .13]], [.16, [.80, .04, .235, .24]], [.30, [1.05, .11, .315, .31]], [.42, [1.30, .185, .295, .27]], [.53, [1.53, .245, .215, .195]], [.63, [1.75, .27, .150, .142]], [.74, [1.97, .265, .114, .112]], [.86, [2.20, .255, .096, .097]], [.95, [2.38, .262, .092, .094]], [1, [2.47, .285, .085, .085]]]);
  const body = new Surf(150, 72, (a, b, q) => { const k = K(a), th = b * TAU, c = cos(th), s = sin(th), br = s > 0 ? 1.12 : .95; q[0] = c * k[2] * (1 + .03 * sin(3 * th) * smooth(.1, .3, a) * smooth(.6, .4, a)); q[1] = k[0] + (s > 0 ? -.10 * s * smooth(.1, .3, a) * smooth(.62, .42, a) : 0); q[2] = k[1] + s * k[3] * br; }); { body.at(.4, .25); if (body.q[2] < 0) body.flip(); }
  const bodyC = ramp([[0, 0x0a6a4a], [.14, 0x0c9a62], [.28, 0x0aa3a0], [.42, 0x0a78e8], [.6, 0x1238e8], [.78, 0x1a2cf0], [.92, 0x0e52f5], [1, 0x0a7af0]]);
  sp.link([0, .6, .0], { bow: [0, 0, -.1], col: hex(0x0c9a62) });
  // an inner winding first, dark, so gaps between feathers are deep
  windSurf(sp, body, { pitch: .03, base: -.03, rad: 1.4, col: (C, a) => setc(C, hex(0x0a1a6a)) });
  { sp.link([0, .62, .0], { bow: [0, 0, 0] }); body.at(0, 0); }
  const neckW = a => smooth(.62, .97, a); const save = sp.a; const self = sp;
  // neck points follow the head more and more towards the top (two-bone skin)
  sp.a = function (x, y, z, nx, ny, nz, r, g, b, rad, m) { const w = smooth(1.78, 2.44, y); this.g0 = 0; this.g1 = w > 0 ? 1 : 0; this.w = w; save.call(self, x, y, z, nx, ny, nz, r, g, b, rad, m); };
  furRings(sp, body, { rng: R, row: .0165, w: .0082, len: .088, lenF: a => mix(1.2, .55, smooth(.35, .8, a)), dir: -1, lift: .022, cell: 9, m: 1, rad: .74, col: (C, a, b, u, x, y, z, cx, r) => { const c = bodyC(a + .03 * sin(b * 40)), e = u * u; const t = lerp3(c, a > .5 ? hex(0x18b8ff) : hex(0x20e0a8), .55 * e * (1 - cx * cx * .3)); const vi = .55 * smooth(.35, .1, abs(fract(b + .25) - .5)) * smooth(.3, .5, a) * (1 - e); setc(C, lerp3(t, hex(0x6a18f0), vi)); } });
  sp.a = save; sp.grp(1);
  // ---- head (faces +z in its own frame)
  const H = PCK.head; const hk = crv([[0, [-.118, .0, .012, .012]], [.08, [-.105, .0, .055, .055]], [.25, [-.06, .004, .093, .092]], [.45, [-.005, .006, .103, .104]], [.62, [.045, .002, .092, .092]], [.78, [.088, -.008, .068, .066]], [.92, [.118, -.016, .048, .045]], [1, [.132, -.02, .040, .037]]]);
  const head = new Surf(90, 72, (a, b, q) => { const k = hk(a), th = b * TAU; q[0] = H[0] + cos(th) * k[2]; q[1] = H[1] + k[1] + sin(th) * k[3]; q[2] = H[2] + k[0]; }); head.at(.5, .25); if (head.q[1] < 0) head.flip();
  const headC = (C, x, y, z) => { const X = x - H[0], Y = y - H[1], Z = z - H[2], ax = abs(X); let c = lerp3(hex(0x0b3df2), hex(0x08a8e8), smooth(.0, .1, Y)); c = lerp3(c, hex(0x0a9a8a), smooth(-.02, -.09, Y) * .6);
    if (ax > .022) { const u1 = clamp((Z + .06) / .18, 0, 1), y1 = .020 + .052 * sin(PI * pow(u1, .85)) * 1.0 + .004, d1 = abs(Y - y1), w1 = .0125 * smooth(-.07, -.04, Z) * smooth(.135, .11, Z); const u2 = clamp((Z + .068) / .135, 0, 1), y2 = -.012 - .040 * sin(PI * u2) - .008, d2 = abs(Y - y2), w2 = .024 * smooth(-.075, -.04, Z) * smooth(.078, .05, Z); if (d1 < w1 || d2 < w2) c = hex(0xfff1cf); else if (Y < y1 && Y > y2) c = hex(0x0a0a4a); } setc(C, c); };
  sp.link([H[0], H[1], H[2] - .11], { g: 1 });
  furRings(sp, head, { rng: R, row: .0085, w: .0052, len: .036, dir: -1, s0: 0, s1: head.L, lift: .007, m: .5, rad: .46, ds: .0075, col: (C, a, b, u, x, y, z) => headC(C, x, y, z) });
  // beak: upper with its hook, lower beneath
  for (let lw = 0; lw < 2; lw++) { const bk = crv(lw ? [[0, [.118, -.036, .034, .018]], [.4, [.165, -.045, .024, .013]], [.8, [.215, -.056, .011, .007]], [1, [.232, -.060, .003, .003]]] : [[0, [.112, -.014, .042, .036]], [.3, [.155, -.020, .031, .027]], [.6, [.205, -.033, .020, .018]], [.85, [.245, -.052, .011, .012]], [1, [.262, -.074, .003, .004]]]); const S = new Surf(60, 32, (a, b, q) => { const k = bk(a), th = b * TAU, s = sin(th); q[0] = cos(th) * k[2]; q[1] = H[1] + k[1] + s * k[3]; q[2] = H[2] + k[0]; }); S.at(.3, .25); if (S.q[1] < 0) S.flip(); sp.link([0, H[1] - .02, H[2] + .10]); windSurf(sp, S, { pitch: .0052, rad: .5, ds: .007, col: (C, a, b) => setc(C, lerp3(hex(0xf3d6a8), hex(0xb98a6a), sat(a * .8 + (lw ? .2 : 0)))) }); }
  // eyes: the tightest coils of all
  for (let sd = -1; sd <= 1; sd += 2) { head.at(.60, sd > 0 ? .035 : .465); const p = head.p.slice(), n = norm(add(head.q, [0, .05, .25])), X = norm(cross([0, 1, 0], n)), Y = cross(n, X); sp.link(mad(p, n, .0)); coilDisc(sp, mad(p, n, .004), X, Y, n, .0215, .020, { pitch: .0019, dome: .0115, rad: .30, ds: .0045, m: 0, col: (C, x, y, f) => { const h = (x * sd - .30) * (x * sd - .30) + (y - .38) * (y - .38) < .030; setc(C, h ? hex(0xffffff) : f < .50 ? hex(0x070310) : f < .84 ? lerp3(hex(0x7a3208), hex(0xe88a1a), sat((f - .5) / .34)) : hex(0x120a30)); } }); }
  // crest: bare quills with little fans on top
  { const n = 24, c0 = [0, H[1] + .098, H[2] - .025]; for (let i = 0; i < n; i++) { const u = i / (n - 1), an = mix(.42, -1.15, u), xs = .10 * sin(i * 2.4), T = norm([xs, cos(an), sin(an)]), L = .29 - .05 * abs(u - .45), r0 = mad(c0, [0, -.10 * (u - .5) * (u - .5), -.05 * (u - .5)], 1); sp.link(r0, { bow: [0, -.02, 0], rad: .5 }); const m = Math.round(L / .008); for (let j = 0; j <= m; j++) { const v = j / m; const p = add(r0, mul(T, L * v)); sp.a(p[0], p[1], p[2] - .05 * v * v, 1, 0, 0, .95, .85 - .4 * v, .6 - .2 * v, .55, 0); } const pt = [r0[0] + T[0] * L, r0[1] + T[1] * L, r0[2] + T[2] * L - .05]; const T2 = norm([T[0], T[1], T[2] - .3]), Z = norm(cross(T2, [0, .3, 1])), X = cross(Z, T2); leaf(sp, mad(pt, T2, -.015), T2, X, Z, .085, .036, { step: .0065, ang: .7, ds: .008, rad: .6, m: 1, col: (C, a, x) => setc(C, lerp3(hex(0x0a3af0), hex(0x10e0c0), sat(a * 1.1))) }); for (let j = m; j >= 0; j -= 2) { const v = j / m; const p = add(r0, mul(T, L * v)); sp.a(p[0] + .003, p[1], p[2] - .05 * v * v, 1, 0, 0, .95, .85 - .4 * v, .6 - .2 * v, .5, 0); } } }
  // legs
  const tube = (P, r, col, o = {}) => { const c = crv(P.map((p, i) => [i / (P.length - 1), p])); const S = tubeSurf(c, typeof r === 'function' ? r : () => r, 40, 20); S.at(0, 0); sp.link(S.p.slice(), { g: 0, bow: [0, 0, -.05] }); windSurf(sp, S, Object.assign({ pitch: .013, rad: 1, col: (C, a) => setc(C, col(a)) }, o)); };
  for (let sd = -1; sd <= 1; sd += 2) { const x = sd * .15, lc = a => lerp3(hex(0xf0a060), hex(0xd86a50), a); tube([[x * .9, .80, -.02], [x, .56, -.05], [x * 1.05, .30, .02], [x * 1.1, .075, .06]], a => mix(.085, .034, smooth(0, .35, a)), a => a < .3 ? lerp3(hex(0xffd890), hex(0xf0a060), a / .3) : lc(a)); for (const [ax, az, l] of [[-.55, 1, .23], [0, 1.05, .27], [.55, 1, .23], [.1, -1, .12]]) { const d = norm([ax, 0, az]); tube([[x * 1.1, .075, .06], [x * 1.1 + d[0] * l * .5, .06, .06 + d[2] * l * .5], [x * 1.1 + d[0] * l, .022, .06 + d[2] * l]], a => mix(.028, .012, a), lc); } }
  sp.mark('rug');
  // the rug: what is left of the thread, coiled on the floor in rings of every colour, pile and all
  { sp.link([0, .02, .3], { bow: [0, -.1, .2] }); const cols = [0xff2f86, 0xff7a1a, 0xffc21a, 0xf0357a, 0x8a2be0, 0xff5a3a, 0xffa81a, 0xe0229a, 0x18b8c8, 0xff4a6a].map(hex); let left = N - 6000 - sp.n, th = 0; const Rm = 7.6, r0 = .05, budget = left; let s = 0; const loops = 1.0; const f = i => i / budget; for (let i = 0; i < budget; i++) { const r = sqrt(r0 * r0 + f(i) * Rm * Rm); th += ds * .42 / r; const ph = i * .55; const band = r * 3.1 + .3 * noise2(th * 3, r) , b = floor(band), c = lerp3(cols[b % cols.length], cols[(b + 1) % cols.length], smooth(.8, 1, fract(band))); const k = .85 + .3 * fract(i * .0137); const rr = r + .020 * cos(ph) * (1 + .3 * sin(i * .031)), y = .016 + .016 * sin(ph) + .012 * noise2(r * 6, th * 4 * r); sp.a(cos(th) * rr, y, .3 + sin(th) * rr, -.3 * cos(th) * cos(ph), 1, -.3 * sin(th) * cos(ph), c[0] * k, c[1] * k, c[2] * k, 1.25, 0); } }
  const r = finish(sp); r.info = { feathers: info.map(([a, b]) => [Math.ceil(sp.mapIdx(a)), floor(sp.mapIdx(min(b, sp.n - 1)))]) }; return r;
}

// The hero feather, and the frame of the city that stands on it: city +y = feather face, city -z = towards the tip, 41 times larger.
const CITY = (() => { const F = peacockFeathers(), f = F.filter(f => f.ring === 2).reduce((a, b) => abs(b.a - .06) < abs(a.a - .06) ? b : a), S = 41, q = [0, 0, 0], q2 = [0, 0, 0]; const ry = f.re * 1.17, top = f.L - 2 * ry; const fr = rho => { const p = fanPos(f.a, rho, f.z, q).slice(), p2 = fanPos(f.a, rho + .02, f.z, q2), T = norm(sub(p2, p)), X = norm(cross(T, [0, 0, 1])), Z = cross(X, T); return { p, T, X, Z }; }; const e = fr(top + ry), an = e.p, ax = [e.X, e.Z, mul(e.T, -1)]; return { f, S, anchor: an, ax, ry, top, fr, toCity: p => { const d = sub(p, an); return [dot(d, ax[0]) * S, dot(d, ax[1]) * S, dot(d, ax[2]) * S]; }, dirCity: d => [dot(d, ax[0]), dot(d, ax[1]), dot(d, ax[2])], avenue: rho => { const g = fr(rho), d = sub(g.p, an); return [dot(d, ax[0]) * S, dot(d, ax[1]) * S + .013 * S, dot(d, ax[2]) * S]; } }; })();
