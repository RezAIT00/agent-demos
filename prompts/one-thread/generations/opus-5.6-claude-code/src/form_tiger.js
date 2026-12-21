// ---------------------------------------------------------------------------
// FORM 1 - a tiger at full gallop through tall flowers. Local frame: runs towards +z.
// Order along the thread: nose, head, neck, trunk, forelegs, hindlegs, tail, then the meadow.
// ---------------------------------------------------------------------------
const sdE = (x, y, z, c, r) => { const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2]; const k0 = sqrt(X * X + Y * Y + Z * Z), k1 = sqrt(X * X / (r[0] * r[0]) + Y * Y / (r[1] * r[1]) + Z * Z / (r[2] * r[2])); return k1 < 1e-6 ? -min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1; };
const sdC = (x, y, z, a, b, r1, r2) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = sat((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); const X = px - dx * h, Y = py - dy * h, Z = pz - dz * h; return sqrt(X * X + Y * Y + Z * Z) - (r1 + (r2 - r1) * h); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
// surface seen from an axis: from each axis point look outward and find the skin
function sdfSurf(na, nb, axis, sdf, rmax) { // axis(a) -> {c, X, Y, Z, tilt}
  return new Surf(na, nb, (a, b, q) => { const k = axis(a), th = b * TAU, c = cos(th), s = sin(th), ct = cos(k.tilt || 0), st = sin(k.tilt || 0); const dx = (k.X[0] * c + k.Y[0] * s) * ct + k.Z[0] * st, dy = (k.X[1] * c + k.Y[1] * s) * ct + k.Z[1] * st, dz = (k.X[2] * c + k.Y[2] * s) * ct + k.Z[2] * st; let r = rmax; for (let i = 0; i < 40; i++) { const d = sdf(k.c[0] + dx * r, k.c[1] + dy * r, k.c[2] + dz * r); r -= d * .8; if (r < .002) { r = .002; break; } if (abs(d) < .0006) break; } q[0] = k.c[0] + dx * r; q[1] = k.c[1] + dy * r; q[2] = k.c[2] + dz * r; });
}
const outward = (S, c) => { let s = 0; const { G, H } = S; for (let i = 0; i < G.length; i += 33 * 3) { const p = c([G[i], G[i + 1], G[i + 2]]); s += (G[i] - p[0]) * H[i] + (G[i + 1] - p[1]) * H[i + 1] + (G[i + 2] - p[2]) * H[i + 2]; } if (s < 0) S.flip(); return S; };

const TG = { // skeleton: name -> [parent, pivot]
  J: { pelvis: [-1, [0, 1.22, -.95]], spine: [1, [0, 1.26, -.45]], chest: [2, [0, 1.22, .08]], neck: [3, [0, 1.26, .50]], head: [4, [0, 1.47, .90]], jaw: [5, [0, 1.40, 1.02]] },
  fore: [[.17, 1.20, .40], [.205, .84, .22], [.20, .40, .27], [.20, .085, .30], [.20, .055, .46]], hind: [[.17, 1.16, -.92], [.23, .80, -.66], [.20, .42, -1.06], [.19, .085, -.98], [.19, .055, -.80]],
  tail: [[0, 1.27, -1.20], [0, 1.16, -1.46], [0, .96, -1.68], [0, .76, -1.90], [0, .64, -2.16], [0, .64, -2.44], [0, .74, -2.70]]
}; // groups: 0 ground, 1 pelvis, 2 spine, 3 chest, 4 neck, 5 head, 6 jaw, 7-9 LF, 10-12 RF, 13-15 LH, 16-18 RH, 19-24 tail
const HD = TG.J.head[1]; // head origin

function buildTiger() {
  const sp = new Spool(N + 300000), R = RNG(23), ds0 = sp.ds; sp.ds = .0115; sp.grp(5);
  const X0 = [1, 0, 0], Y0 = [0, 1, 0], Z0 = [0, 0, 1];
  // ------------------------------------------------ head
  const hs = (x, y, z) => { x = abs(x); y -= HD[1]; z -= HD[2]; let d = sdE(x, y, z, [0, .062, .08], [.158, .140, .19]); // braincase
    d = smin(d, sdE(x, y, z, [.112, -.025, .165], [.082, .085, .115]), .06); // cheekbones
    d = smin(d, sdE(x, y, z, [.066, .112, .235], [.058, .034, .060]), .05); // brow
    d = smin(d, sdC(x, y, z, [0, .098, .20], [0, .042, .440], .066, .046), .045); // long straight nose
    d = smin(d, sdE(x, y, z, [.026, .052, .400], [.040, .034, .085]), .03); d = smin(d, sdE(x, y, z, [.053, -.036, .405], [.060, .054, .082]), .028); // whisker pads
    d = smin(d, sdE(x, y, z, [0, .030, .486], [.044, .026, .024]), .014); d = smin(d, sdC(x, y, z, [0, -.100, .08], [0, -.112, .375], .088, .046), .035); // nose leather, jaw
    d = smin(d, sdE(x, y, z, [.150, -.095, .060], [.080, .150, .070]), .05); d = smin(d, sdE(x, y, z, [.175, -.02, .03], [.055, .13, .06]), .05); // ruff
    d = smax(d, -sdE(x, y, z, [.087, .062, .335], [.040, .026, .040]), .024); d = smax(d, -sdE(x, y, z, [.0, -.086, .50], [.075, .008, .085]), .010); d = smax(d, -sdE(x, y, z, [0, -.045, .51], [.006, .055, .03]), .010); return d; };
  const hAxis = a => { const z = mix(-.10, .33, pow(a, .85)), y = mix(.03, -.006, a); return { c: [0, HD[1] + y, HD[2] + z], X: X0, Y: Y0, Z: Z0, tilt: a < .15 ? mix(-1.35, 0, a / .15) : a > .5 ? pow((a - .5) / .5, 1.15) * 1.52 : 0 }; };
  const head = outward(sdfSurf(150, 120, hAxis, hs, .36), p => [0, HD[1], HD[2] + .12]);
  const OR = hex(0xff7a08), ORd = hex(0xe04a02), WH = hex(0xfff3da), BK = hex(0x170a1e), PK = hex(0xff6f86);
  const headC = (C, x, y, z) => { const X = abs(x), Y = y - HD[1], Zz = z - HD[2], n = noise3(x * 16 + 5, Y * 16, Zz * 16) - .5, n2 = noise3(x * 40, Y * 40, Zz * 40) - .5; let c = lerp3(OR, ORd, smooth(.08, .20, Y) * .45); c = lerp3(c, hex(0xffa02a), smooth(.05, .0, X) * smooth(.22, .40, Zz) * .5);
    // white fur: over the eyes, cheeks and ruff, muzzle, chin and throat
    const bx = (X - .086) / .050, by = (Y - .120 - .10 * (X - .08)) / .030; if (bx * bx + by * by < 1 + 1.2 * n && Zz > .10) c = WH;
    if (X > .062 + .05 * n && Y < .028 + .02 * n && Y > -.02 && Zz > .20 && Zz < .40) c = lerp3(c, WH, .85); if (X > .108 + .04 * n && Y < .015 + .35 * max(0, X - .16) && Zz < .36) c = WH; if (Zz > .345 && Y < .012 + .015 * n - .02 * smooth(.05, .02, X)) c = WH; if (Y < -.066) c = WH;
    // crown: nested chevrons over the brow
    if (Y > .128 && Zz > -.06) { const v = Y - .62 * X + .020 * n + .02 * smooth(.02, 0, X), s = fract(v * 24 + .25); if (s < .46 && X > .010 + .012 * n && X < .135 + .03 * n) c = BK; if (X < .008 && Y > .145) c = BK; }
    // cheek bars sweeping down and back from the eye into the ruff
    { const rx = Y - .055, rz = .325 - Zz, rr = sqrt(rx * rx * .8 + rz * rz) + n * .022, an = Math.atan2(-rx, rz); if (X > .098 && rr > .085 && an > -.75 && an < 1.55) { const s = fract((rr - .085) * 14.0 + .02); if (s < .42 - .10 * n) c = BK; } }
    // eye: dark rim, tear line, and the outer flick
    const ex = (X - .089) / .037, ey = (Y - .064 - .22 * (X - .089)) / .0215, e = ex * ex + ey * ey; if (e < 1.5 && Zz > .22) c = BK; if (Zz > .27 && Y < .062 && Y > .012 && abs(X - .054 + (.062 - Y) * .22) < .0065) c = BK; if (X > .115 && X < .160 && abs(Y - .076 - .35 * (X - .115)) < .008 && Zz > .15) c = BK;
    // lips, philtrum, nose leather, whisker rows
    if (Zz > .34 && abs(Y + .086) < .0085 && X < .098) c = BK; if (X < .0055 && Zz > .43 && Y < .012 && Y > -.086) c = BK; if (Zz > .472 && Y > .002 && Y < .050 && X < .040 - .75 * max(0, .032 - Y)) c = PK; if (Zz > .470 && Y < .024 && Y > .008 && X > .014 && X < .034) c = BK; if (Zz > .455 && abs(X - .047) < .004 && Y > .0 && Y < .05) c = BK;
    if (Zz > .36 && Y < -.008 && Y > -.070 && X > .032) { const v = (Y + .010) * -50, r = floor(v), u = Zz * 34 + r * .5; const du = fract(u) - .5, dv = fract(v) - .5; if (du * du + dv * dv < .040) c = BK; } setc(C, c); };
  { const a = head.at(1, 0).p; sp.a(a[0], a[1], a[2] + .02, 0, 0, 1, 1, .44, .52, 1, 0); }
  furRings(sp, head, { rng: R, s0: head.L, s1: head.L * .955, row: .0065, w: .0046, len: .014, dir: -1, lift: .002, rad: .42, ds: .006, col: (C, a, b, u, x, y, z) => headC(C, x, y, z) });
  furRings(sp, head, { rng: R, s0: head.L * .955, s1: .02, row: .0088, w: .0052, len: .040, lenF: (a) => mix(1.7, .55, smooth(.3, .85, a)), dir: -1, lift: .011, rad: .56, ds: .0078, m: 0, col: (C, a, b, u, x, y, z) => { headC(C, x, y, z); const w = smooth(.55, .15, a); sp.g0 = 5; sp.g1 = 4; sp.w = .35 * smooth(.25, 0, a); } });
  sp.grp(5);
  // eyes: amber coils, round pupils, a wet highlight
  for (let sd = -1; sd <= 1; sd += 2) { const c = [sd * .0885, HD[1] + .0635, HD[2] + .2965], n = norm([sd * .40, .10, 1]), X0r = norm(cross(Y0, n)), Y0r = cross(n, X0r), sl = sd * .20, X = add(mul(X0r, cos(sl)), mul(Y0r, sin(sl))), Y = cross(n, X); sp.link(c, { bow: [0, 0, -.05] }); coilDisc(sp, c, X, Y, n, .0275, .0205, { pitch: .0018, dome: .014, rad: .31, ds: .005, m: 0, col: (C, x, y, f) => { const hx = x + .25, hy = y - .38; setc(C, hx * hx + hy * hy < .035 ? [1, 1, 1] : f < .36 ? hex(0x05020a) : f < .80 ? lerp3(hex(0xffd21a), hex(0xe87a08), sat((f - .36) / .44)) : f < .87 ? hex(0x3a1402) : BK); } }); }
  // ears: round cups. Fur runs from the root to the rim; pale and deep inside, black behind with the white spot
  for (let sd = -1; sd <= 1; sd += 2) for (let side = 0; side < 2; side++) { const o = [sd * .128, HD[1] + .150, HD[2] + .045], T = norm([sd * .50, 1, -.05]), Zn = norm([sd * .42, -.02, 1]), X = norm(cross(T, Zn)), Z = cross(X, T), W = .074, Hh = .118, m = side ? 74 : 62; sp.link(o, { bow: [0, -.03, 0] });
    for (let i = 0; i < m; i++) { const v = (i + .5) / m * 2 - 1, th = v * 1.42, tx = sin(th) * W, ty = Hh * (.30 + .70 * pow(max(0, cos(th)), .75)), k = 15; for (let s = 0; s < 2; s++) for (let j = 0; j <= k; j++) { const u = s ? 1 - j / k : j / k, x = tx * (.42 + .58 * sin(u * PI * .5)) + (s ? .001 : 0), y = ty * u, r2 = (x * x) / (W * W), cup = .036 * (r2 + .25 * u * u) - .030 * sin(PI * min(1, u * .9)) * (1 - r2), z = cup + (side ? -.007 : .002), rim = u > .86 || abs(v) > .90; let c; if (side) c = u > .40 && u < .72 && abs(v) < .45 ? WH : BK; else c = rim ? BK : lerp3(hex(0xff9a78), WH, smooth(.25, .7, abs(v) + .35 * u + .3 * (fract(i * .37) - .5))); sp.a(o[0] + X[0] * x + T[0] * y + Z[0] * z, o[1] + X[1] * x + T[1] * y + Z[1] * z, o[2] + X[2] * x + T[2] * y + Z[2] * z, Z[0] * (side ? -1 : 1), Z[1] * (side ? -1 : 1), Z[2] * (side ? -1 : 1), c[0], c[1], c[2], .52, 0); } } }
  // whiskers: single taut strands, out and back
  for (let sd = -1; sd <= 1; sd += 2) for (let i = 0; i < 9; i++) { const c = [sd * (.090 + .008 * (i % 3)), HD[1] - .022 - .018 * floor(i / 3), HD[2] + .425 - .020 * (i % 3)], e = add(c, [sd * (.20 + .10 * R()), .02 - .055 * floor(i / 3) + .03 * R(), -.02 - .10 * R()]); sp.link(c, { rad: .26, col: WH, bow: [0, 0, -.03] }); const m = 26; for (let s = 0; s < 2; s++) for (let j = 0; j <= m; j++) { const u = s ? 1 - j / m : j / m; sp.a(mix(c[0], e[0], u), mix(c[1], e[1], u) + .05 * u * (1 - u) - (s ? .0025 : 0), mix(c[2], e[2], u), 0, .4, 1, 1, .97, .9, .26 * (1 - .4 * u), 0); } }
  sp.mark('head');
  // ------------------------------------------------ trunk and neck
  const ts = (x, y, z) => { x = abs(x); let d = sdE(x, y, z, [0, 1.09, .22], [.275, .375, .46]); d = smin(d, sdE(x, y, z, [0, 1.075, -.20], [.265, .325, .52]), .12); d = smin(d, sdE(x, y, z, [0, 1.12, -.62], [.215, .245, .42]), .12); d = smin(d, sdE(x, y, z, [0, 1.15, -.98], [.215, .265, .30]), .12);
    d = smin(d, sdE(x, y, z, [.155, 1.18, .38], [.125, .30, .20]), .08); d = smin(d, sdE(x, y, z, [.175, 1.02, -.90], [.125, .27, .26]), .08); d = smin(d, sdC(x, y, z, [0, 1.22, .42], [0, 1.45, .90], .245, .185), .12); d = smin(d, sdC(x, y, z, [0, 1.05, .55], [0, 1.32, .86], .17, .14), .10); d = smin(d, sdE(x, y, z, [0, 1.43, .30], [.10, .07, .26]), .10); return d; };
  const tAxC = crv([[0, [0, 1.15, -1.10]], [.25, [0, 1.13, -.62]], [.55, [0, 1.10, .05]], [.72, [0, 1.15, .42]], [.86, [0, 1.30, .68]], [1, [0, 1.43, .90]]]);
  const tAxis = a => { const c = tAxC(a), z = norm(sub(tAxC(min(1, a + .02)), tAxC(max(0, a - .02)))); const Yv = norm(cross(z, X0)); return { c, X: X0, Y: Yv[1] < 0 ? mul(Yv, -1) : Yv, Z: z, tilt: a < .10 ? -1.45 * pow(1 - a / .10, 1.2) : 0 }; };
  const trunk = outward(sdfSurf(200, 120, tAxis, ts, .62), p => [0, 1.12, p[2]]);
  const stripe = (x, y, z, f, seed) => { const n = fbm2(z * 3.1 + seed, y * 3.0 + seed * 2) - .47, n2 = noise2(z * 7 + seed, y * 1.7); const u = z * f + n * 1.9 + .16 * sin(y * 9 + z * 5), k = fract(u), id = floor(u); const w = (.15 + .12 * hash1(id + seed) + .10 * (n2 - .5)) * (z > .50 ? .62 : 1); const br = noise2(id * 3.7 + seed, y * 4.2) ; return abs(k - .5) < w * (br > .24 ? 1 : .15); };
  const bones = [[-1.02, 1], [-.42, 2], [.16, 3], [.62, 4], [.96, 5]]; const setTrunk = z => { let i = 0; while (i < 3 && z > bones[i + 1][0]) i++; sp.g0 = bones[i][1]; sp.g1 = bones[i + 1][1]; sp.w = smooth(bones[i][0] + .06, bones[i + 1][0] - .06, z); };
  const trunkC = (C, x, y, z, ny) => { const X = abs(x), under = smooth(.93, .80, y + .06 * noise2(z * 6, x * 9)) * smooth(.62, .35, z) + smooth(.12, .0, y - (1.0 + .42 * sat((z - .45) / .45))) * smooth(.42, .56, z); let c = lerp3(ORd, OR, smooth(1.42, 1.15, y)); c = lerp3(c, hex(0xffa63a), smooth(1.12, .92, y) * .7); c = lerp3(c, WH, sat(under)); if (stripe(x, y, z, 6.4, x > 0 ? 3 : 8.5) && y > .84 + .1 * noise2(z * 9, 3)) c = BK; setc(C, c); };
  sp.link([0, 1.43, .93], { bow: [0, 0, 0], rad: .9 });
  const CORE = [0xff7a10, 0xffb818, 0xff2f7a, 0x12b8c8, 0x7a2ee0, 0x2fc860].map(hex); // under the coat the tiger is wound like a bobbin of many colours
  const under = (S, s0, s1, setB) => { windSurf(sp, S, { pitch: .024, s0, s1, base: -.040, rad: 1.5, ds: .014, col: (C, a, b, u, x, y, z) => { const q = (a / .055 + 60) % CORE.length, k = floor(q); setc(C, lerp3(CORE[k], CORE[(k + 1) % CORE.length], smooth(.7, 1, q - k))); setB(a, x, y, z); } }); };
  furRings(sp, trunk, { rng: R, s0: trunk.L * .995, s1: .01, row: .0145, w: .0072, len: .086, lenF: a => mix(1, 1.35, smooth(.7, 1, a)), dir: -1, lift: .017, rad: .74, flow: (a, b) => .55 * sin(b * TAU * 2) * smooth(.62, .74, a) * smooth(.95, .8, a) * .35, col: (C, a, b, u, x, y, z) => { setTrunk(z); trunkC(C, x, y, z); if (u > .8) { C[0] *= 1.08; C[1] *= 1.06; } } });
  under(trunk, 0, trunk.L * .97, (a, x, y, z) => setTrunk(z)); sp.mark('trunk');
  // ------------------------------------------------ legs
  const leg = (J, side, g, hind) => { const P = J.map(p => [p[0] * side, p[1], p[2]]); const [a, b, c, d, e] = P; const top = hind ? [side * .13, 1.24, -.98] : [side * .13, 1.36, .34];
    const f = (x, y, z) => { let q = sdC(x, y, z, top, a, hind ? .16 : .12, hind ? .185 : .135); if (hind) { q = smin(q, sdC(x, y, z, a, b, .185, .115), .06); q = smin(q, sdE(x, y, z, [a[0] * 1.08, .98, -.94], [.10, .24, .20]), .08); q = smin(q, sdC(x, y, z, b, c, .108, .056), .05); q = smin(q, sdE(x, y, z, [b[0], .66, -.78], [.07, .14, .075]), .05); q = smin(q, sdC(x, y, z, c, d, .058, .058), .03); } else { q = smin(q, sdC(x, y, z, a, b, .135, .105), .06); q = smin(q, sdE(x, y, z, [b[0], .92, .20], [.08, .15, .105]), .06); q = smin(q, sdC(x, y, z, b, c, .100, .062), .05); q = smin(q, sdE(x, y, z, [b[0], .68, .27], [.072, .15, .072]), .05); q = smin(q, sdC(x, y, z, c, d, .064, .066), .03); } q = smin(q, sdE(x, y, z, [d[0], .075, d[2] + .085], [.094, .062, .125]), .04); for (const [tx, tz] of [[-.058, .16], [-.02, .19], [.02, .19], [.058, .16]]) q = smin(q, sdE(x, y, z, [d[0] + tx, .050, d[2] + tz], [.027, .040, .048]), .012); return q; };
    const heel = [d[0], .075, d[2] + .05], tip = [d[0], .055, d[2] + .13], ax = crv([[0, top], [.22, a], [.46, b], [.74, c], [.90, d], [.95, heel], [1, tip]]);
    const axis = t => { const c0 = ax(t); let z = norm(sub(ax(min(1, t + .03)), ax(max(0, t - .03)))); const Y = norm(cross(z, X0)); const X = cross(Y, z); return { c: c0, X, Y, Z: z, tilt: t > .90 ? pow((t - .90) / .10, .9) * 1.5 : 0 }; };
    const S = outward(sdfSurf(140, 72, axis, f, .34), p => { let bst = 9, r = a; for (let i = 0; i <= 20; i++) { const q = ax(i / 20), l = len(sub(q, p)); if (l < bst) { bst = l; r = q; } } return r; });
    const root = hind ? 1 : 3; const setB = t => { if (t < .34) { sp.g0 = root; sp.g1 = g; sp.w = smooth(.0, .20, t); } else if (t < .62) { sp.g0 = g; sp.g1 = g + 1; sp.w = smooth(.40, .52, t); } else { sp.g0 = g + 1; sp.g1 = g + 2; sp.w = smooth(.68, .80, t); } };
    const lc = (C, t, x, y, z) => { const ins = (x - a[0]) * side; let c = lerp3(OR, hex(0xffa63a), smooth(.9, .4, y)); c = lerp3(c, WH, smooth(.03, -.06, ins) * (hind ? .9 : 1) * smooth(1.2, .95, y)); c = lerp3(c, WH, smooth(.20, .06, y) * .75); const n = noise2(y * 5 + side, z * 6) - .5, k = fract(y * (hind ? 9 : 8) + n * 1.3 + z * (hind ? 1.5 : .8)); if (k < (hind ? .34 : .20) + .1 * n && y > (hind ? .22 : .50) && (hind || ins < .03 || y > .85)) c = BK; if (y < .10 && z > d[2] + .17 && min(abs(abs(x - d[0]) - .039), abs(x - d[0])) < .006) c = BK; setc(C, c); };
    sp.link(top, { bow: [0, -.1, 0], rad: .8 }); furRings(sp, S, { rng: R, s0: .02, s1: S.L * .998, row: .0135, w: .0072, len: .066, lenF: t => mix(1.2, .45, smooth(.5, .95, t)), dir: 1, lift: .012, rad: .72, col: (C, t, bb, u, x, y, z) => { setB(t); lc(C, t, x, y, z); } }); under(S, S.L * .97, .02, t => setB(t)); sp.grp(root);
  };
  leg(TG.fore, 1, 7, false); leg(TG.fore, -1, 10, false); leg(TG.hind, 1, 13, true); leg(TG.hind, -1, 16, true);
  // ------------------------------------------------ tail
  { const c = crv(TG.tail.map((p, i) => [i / 6, p])); const S = tubeSurf(c, a => mix(.070, .040, a) * (a > .96 ? sqrt(max(.02, (1 - a) / .04)) : 1), 90, 28); outward(S, p => { let b = 9, r = p; for (let i = 0; i <= 30; i++) { const q = c(i / 30), l = len(sub(q, p)); if (l < b) { b = l; r = q; } } return r; }); sp.link(c(0), { g: 1 }); furRings(sp, S, { rng: R, s0: 0, s1: S.L, row: .012, w: .0072, len: .062, dir: 1, lift: .013, rad: .72, col: (C, a, b, u, x, y, z) => { const t = a * 6; const i = min(5, floor(t)); const f = fract(t); if (i === 0 && f < .5) { sp.g0 = 1; sp.g1 = 19; sp.w = smooth(0, .5, f); } else { const j = min(5, floor(t - .5) + 1); sp.g0 = 19 + max(0, j - 1); sp.g1 = 19 + min(5, j); sp.w = smooth(.2, .8, fract(t - .5)); } const k = fract(a * 7.5); setc(C, a > .92 || k < .42 ? BK : k < .55 || k > .88 ? WH : OR); } }); }
  sp.mark('tigerEnd'); sp.ds = ds0;
  // ------------------------------------------------ the meadow
  meadow(sp, R); const r = finish(sp); return r;
}

const FLOW = { x0: -5.2, x1: 5.2, z0: -13, z1: 31 };
function meadow(sp, R) {
  const pal = [[0xff1f8f, 0xffc21a], [0x8a24f0, 0xffd84a], [0xffb400, 0xd8286a], [0xff3a24, 0x2a0a50], [0x18a8ff, 0xffe04a], [0xff6fc8, 0x8a24f0], [0xf02cd0, 0xffe04a], [0xffe11a, 0xff6a10], [0x4a3cf5, 0xff8ad0], [0xff7a1a, 0x7a1ae0]].map(p => p.map(hex)); const greens = [0x0a8f3a, 0x14b04a, 0x0a7a5a, 0x5cc41a, 0x088a6a].map(hex);
  const total = N - 3000 - sp.n; const cells = []; const nz = 124; // rows along the run, snaking across
  const kNear = floor((10 - FLOW.z0) / (FLOW.z1 - FLOW.z0) * nz); // rows run away from the camera's starting point to the horizon, then the thread comes back and carries on behind it
  for (let q = 0; q < nz; q++) { const k = q <= kNear ? kNear - q : q, z = mix(FLOW.z0, FLOW.z1, (k + .5) / nz), row = []; const nx = 10; for (let j = 0; j < nx; j++) { const x = mix(FLOW.x0, FLOW.x1, (j + .5 + (R() - .5) * .9) / nx); row.push([x, z + (R() - .5) * .3]); } if (k % 2) row.reverse(); cells.push(...row); }
  const per = total / cells.length; let made = 0; const start = sp.n;
  const seg = (a, b, c1, c2, r1, r2, n0, ds = .02, m = 1) => { const n = max(2, Math.ceil(len(sub(b, a)) / ds)); for (let i = 1; i <= n; i++) { const t = i / n, c = lerp3(c1, c2, t); sp.a(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), n0[0], n0[1], n0[2], c[0], c[1], c[2], mix(r1, r2, t), m); } };
  sp.link([cells[0][0], .02, cells[0][1]], { g: 0, col: greens[0], rad: 1.1, n: 5200 }); // the strand the tiger trails behind it
  for (const [x, z] of cells) {
    made++; const target = start + made * per; const ax = abs(x), path = smooth(.75, 1.5, ax), side = x < 0 ? -1 : 1; const h = mix(.22, .95, path) * (.75 + .6 * R()) + .45 * smooth(2.2, 4.5, ax) * R(); const [pc, cc] = pal[floor(R() * pal.length)], gr = greens[floor(R() * greens.length)], gr2 = greens[floor(R() * greens.length)];
    { const q = sp.last(), far = Math.hypot(q[0] - x, q[2] - z) > 5; sp.link([x, .015, z], { col: gr, rad: 1.3, ds: .024, n: far ? 9000 : 0, bow: [0, .05 * R(), 0] }); }
    // grass tuft at its foot: loops that go up and come down
    const blades = floor(mix(7, 5, path)); for (let i = 0; i < blades; i++) { const a = R() * TAU, r = .10 + .40 * R(), b0 = [x + cos(a) * r, .0, z + sin(a) * r], hh = (.20 + .34 * R()) * mix(.7, 1.25, path), ln = [(R() - .5) * .3, hh, (R() - .5) * .3], mid = [b0[0] + ln[0] * .35, hh * .62, b0[2] + ln[2] * .35], tp = [b0[0] + ln[0], hh, b0[2] + ln[2]]; const g1 = greens[floor(R() * 5)], g2 = lerp3(g1, hex(0xc8f03a), .35 + .3 * R()); seg(sp.last(), b0, g1, g1, 1.3, 1.5, [0, 1, 0], .026); seg(b0, mid, g1, g1, 1.6, 1.5, [0, .3, 1], .026); seg(mid, tp, g1, g2, 1.5, .8, [0, .3, 1], .026); seg(tp, [mid[0] + .012, mid[1], mid[2]], g2, g1, .8, 1.5, [0, .3, 1], .026); seg([mid[0] + .012, mid[1], mid[2]], [b0[0] + .02, 0, b0[2]], g1, g1, 1.5, 1.6, [0, .3, 1], .026); }
    seg(sp.last(), [x, 0, z], gr, gr, 1.5, 1.6, [0, 1, 0], .024);
    const lean = [(R() - .5) * .22 + .10 * side * path, h, (R() - .5) * .22], tp = [x + lean[0], h, z + lean[2]], md = [x + lean[0] * .4, h * .55, z + lean[2] * .4]; seg([x, 0, z], md, gr2, gr2, 2.0, 1.8, [0, .2, 1], .02);
    // a leaf or two on the way up
    { const nl = h > .5 ? 2 : 1; for (let i = 0; i < nl; i++) { const an = R() * TAU, T = norm([cos(an), 1.1, sin(an)]), Z = norm(cross(T, [sin(an), 0, -cos(an)])), X = cross(Z, T); const b0 = [mix(x, md[0], .5 + .3 * i), md[1] * (.45 + .4 * i), mix(z, md[2], .5 + .3 * i)]; const lc = lerp3(gr, hex(0x9adf2a), R() * .5); leaf(sp, b0, T, X, Z, .20 + .16 * R(), .036, { step: .022, ds: .02, rad: 1.15, ang: 1.1, bend: -.7, m: 1, col: (C, u, xx) => setc(C, lerp3(gr, lc, u)) }); } seg(sp.last(), md, gr2, gr2, 1.2, 1.8, [0, .2, 1], .024); }
    seg(md, tp, gr2, gr2, 1.8, 1.6, [0, .2, 1], .02);
    // the bloom, facing up and a little towards the runner's audience
    const up = norm([lean[0] * .8 + (R() - .5) * .5, .55 + .3 * R(), .75 + .2 * R()]), X = norm(cross([0, 1, .01], up)), Y = cross(up, X), S = mix(.10, .165, R()) * mix(.8, 1.12, path), ty = floor(R() * 5), left = () => target - sp.n;
    if (ty === 0 || ty === 1) { // daisies, single and double
      const rings = ty === 0 ? 1 : 2; for (let k = 0; k < rings; k++) { const np = ty === 0 ? 11 : 9; for (let i = 0; i < np; i++) { const an = (i + k * .5) / np * TAU, T = norm(add(add(mul(X, cos(an)), mul(Y, sin(an))), mul(up, .15 + .5 * k))), Xx = norm(cross(up, T)), Zz = cross(T, Xx), L = S * (1 - .25 * k); leaf(sp, mad(tp, T, .02), T, Xx, Zz, L, L * .26, { step: .0135, ds: .015, rad: .95, ang: .5, bend: -.22, m: 1, col: (C, u, xx) => setc(C, lerp3(lerp3(pc, cc, .35 * k), k ? pc : lerp3(pc, [1, 1, 1], .22), u * u)) }); } }
      coilDisc(sp, mad(tp, up, .012), X, Y, up, S * .30, S * .30, { pitch: .012, dome: S * .16, rad: 1.05, m: 1, out: false, col: (C, x, y, f) => setc(C, cc, .75 + .35 * (1 - f)) });
    } else if (ty === 2) { // allium: a ball of loops
      const n = 170, r = S * .92, c = mad(tp, up, r * .7); for (let i = 0; i < n; i++) { const yy = 1 - 2 * (i + .5) / n, rr = sqrt(1 - yy * yy), an = i * 2.39996, d = [cos(an) * rr, yy, sin(an) * rr], rl = r * (.8 + .3 * R()); const t1 = norm(cross(d, [.3, 1, .2])); for (let j = 0; j <= 9; j++) { const u = j / 9, e = sin(PI * u), k = cos(PI * u) * .016; const cl = lerp3(cc, pc, e); sp.a(c[0] + d[0] * rl * (.35 + .65 * e) + t1[0] * k, c[1] + d[1] * rl * (.35 + .65 * e) + t1[1] * k, c[2] + d[2] * rl * (.35 + .65 * e) + t1[2] * k, d[0], d[1], d[2], cl[0], cl[1], cl[2], .95, 1); } }
    } else if (ty === 3) { // poppy: broad bowls
      for (let i = 0; i < 5; i++) { const an = i / 5 * TAU + .3, T = norm(add(add(mul(X, cos(an)), mul(Y, sin(an))), mul(up, .55))), Xx = norm(cross(up, T)), Zz = cross(T, Xx); leaf(sp, mad(tp, T, .01), T, Xx, Zz, S * 1.02, S * .60, { step: .0125, ds: .016, rad: .95, ang: .22, bend: .25, cup: -.4, m: 1, wf: u => pow(sin(PI * pow(sat(u * .86 + .06), .75)), .55), col: (C, u, xx) => setc(C, u < .22 ? cc : lerp3(pc, lerp3(pc, hex(0xffd23a), .4), u * u)) }); } coilDisc(sp, mad(tp, up, .02), X, Y, up, S * .2, S * .2, { pitch: .012, dome: S * .14, rad: 1.05, m: 1, col: (C, x, y, f) => setc(C, lerp3(hex(0xffe04a), cc, f)) });
    } else { // lupin: a spire of loops
      const n = 15, H = .36 + .30 * R(); for (let k = 0; k < n; k++) { const v = k / n, r = (.075 - .055 * v) * (1 + .1 * R()), y0 = v * H; const cl0 = lerp3(pc, cc, v * v), nl = 9; for (let i = 0; i < nl; i++) { const an = (i + k * .5) / nl * TAU; for (let j = 0; j <= 7; j++) { const u = j / 7, e = sin(PI * u), a2 = an + (u - .5) * .55, rr = .012 + r * e; const cl = lerp3(cl0, [1, .95, .8], .3 * e * e); sp.a(tp[0] + cos(a2) * rr + lean[0] * v * .3, tp[1] + y0 + .030 * e + v * .01 * i, tp[2] + sin(a2) * rr, cos(a2), .4, sin(a2), cl[0], cl[1], cl[2], .98, 1); } } }
    }
    // home again down the stem, then any thread to spare is left as moss
    seg(sp.last(), [tp[0] - .01, tp[1], tp[2]], pc, gr2, 1, 1.5, [0, .2, 1], .024); seg([tp[0] - .01, tp[1], tp[2]], [md[0] - .01, md[1], md[2]], gr2, gr2, 1.5, 1.8, [0, .2, 1], .024); seg([md[0] - .01, md[1], md[2]], [x - .01, 0, z], gr2, gr2, 1.8, 2, [0, .2, 1], .024);
    let spare = left() - 26; if (spare > 40) { const lp = floor(spare / 13), mc = [hex(0x0c7f3c), hex(0x0a9a50), hex(0x2fae2a), hex(0x086a58)]; spiralSpots(.44, lp, (ox, oz, an, i) => { const px = x + ox, pz = z + oz, hh = .03 + .05 * hash2(i, x), cl = mc[i & 3], a2 = an * 3.1; for (let j = 0; j < 13; j++) { const v = j / 13 * TAU; sp.a(px + cos(a2) * .022 * sin(v), .008 + hh * (.5 - .5 * cos(v)), pz + sin(a2) * .022 * sin(v), 0, 1, .2, cl[0] * (.7 + .5 * hh * 12), cl[1] * (.7 + .5 * hh * 12), cl[2], 1.15, .3); } }); }
  }
}
