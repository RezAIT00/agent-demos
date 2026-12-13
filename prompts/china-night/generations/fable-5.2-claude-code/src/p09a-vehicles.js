// ───────────────────────── moving things I: Fuxing train, Huangpu boats, cormorant rafts, scooters, pandas ─────────────────────────
const _p4 = [0, 0, 0, 0];
// closed racetrack loop around a centreline segment: out on one side, back on the other (smooth U-turns)
function racetrack(cl, off, y) {
  const n = cl.length, D = cl[0].length - 1, out = [], nrm = i => { const a = cl[Math.max(0, i - 1)], b = cl[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[D] - a[D], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l, dx / l, dz / l]; };
  for (let i = 0; i < n; i++) { const m = nrm(i); out.push([cl[i][0] + m[0] * off, y, cl[i][D] + m[1] * off]); }
  { const m = nrm(n - 1); for (let k = 1; k < 8; k++) { const a = k / 8 * Math.PI; out.push([cl[n - 1][0] + m[0] * off * Math.cos(a) + m[2] * off * Math.sin(a), y, cl[n - 1][D] + m[1] * off * Math.cos(a) + m[3] * off * Math.sin(a)]); } }
  for (let i = n - 1; i >= 0; i--) { const m = nrm(i); out.push([cl[i][0] - m[0] * off, y, cl[i][D] - m[1] * off]); }
  { const m = nrm(0); for (let k = 1; k < 8; k++) { const a = k / 8 * Math.PI; out.push([cl[0][0] - m[0] * off * Math.cos(a) - m[2] * off * Math.sin(a), y, cl[0][D] - m[1] * off * Math.cos(a) - m[3] * off * Math.sin(a)]); } }
  out.push(out[0].slice()); const r = resample(out, 0.5); r.pop(); return r;
}
(function train() {
  // CR400 Fuxing: white body, red waist stripe, warm lit window band, streamlined noses
  const N = 8, CAR = 2.3, L = TRACK.length * 0.5, cars = [], white = col('#f4f4f2'), red = col('#d8281e');
  for (let i = 0; i < N; i++) {
    const r = new Rigid(), nose = i === 0 ? 1 : i === N - 1 ? -1 : 0, len = 2.12;
    r.bb(0, 0.12, 0, 0.92, 0.86, len, white, { m: M.PLAIN, e: 0.10, ec: P.silver });
    r.bb(0, 0.0, 0, 0.8, 0.14, len - 0.3, col('#2a2c34'), { m: M.PLAIN });
    r.bb(0, 0.30, 0, 0.95, 0.12, len, red, { m: M.PLAIN, e: 0.5, ec: col('#ff3a22') });
    r.bb(0, 0.52, nose * 0.12, 0.96, 0.26, len - 0.5 - Math.abs(nose) * 0.3, col('#161a26'), { m: M.WIN, e: 2.4, ec: col('#ffe6b0'), p1: 0.3, p2: 1.0 });
    r.bb(0, 0.98, 0, 0.6, 0.08, len - 0.5, col('#c9ccd2'), { m: M.PLAIN });
    if (nose) { r.bb(0, 0.12, nose * (len / 2 + 0.22), 0.8, 0.62, 0.46, white, { m: M.PLAIN, e: 0.1, ec: P.silver }); r.bb(0, 0.12, nose * (len / 2 + 0.62), 0.6, 0.38, 0.4, white, { m: M.PLAIN, e: 0.1, ec: P.silver }); r.bb(0, 0.52, nose * (len / 2 + 0.2), 0.62, 0.24, 0.4, col('#10131c'), { m: M.PLAIN });
      r.bb(0, 0.2, nose * (len / 2 + 0.83), 0.4, 0.12, 0.05, nose > 0 ? col('#fff6d8') : col('#ff2a18'), { m: M.PLAIN, e: 4, ec: nose > 0 ? col('#fff2c8') : col('#ff2010') }); }
    if (i === 2 || i === 5) r.bb(0, 1.06, 0, 0.1, 0.3, 0.7, P.steel, { m: M.PLAIN });
    cars.push(r.done());
  }
  const head = dglow(col('#fff2c8'), 5.5, 0.9), tail = dglow(col('#ff3020'), 2.6, 0.7);
  UPD.push(t => {
    for (let i = 0; i < N; i++) { const u = t / LOOP - (i * CAR) / L + 0.47; pathAt(TRACK, u, true, _p4); cars[i].place(_p4[0], _p4[1], _p4[2], _p4[3]); if (i === 0) dglowSet(head, _p4[0] + Math.sin(_p4[3]) * 1.9, _p4[1] + 0.35, _p4[2] + Math.cos(_p4[3]) * 1.9); if (i === N - 1) dglowSet(tail, _p4[0] - Math.sin(_p4[3]) * 1.9, _p4[1] + 0.35, _p4[2] - Math.cos(_p4[3]) * 1.9); }
  });
})();

(function boats() {
  const HP = resample(HUANGPU, 0.5), Y = WH - 0.05;
  const seg = f => HP.filter(f);
  // cruise boat: two glazed decks outlined in multicoloured LEDs
  function cruise(scale, hue) {
    const r = new Rigid(), led = (cx, cy, cz, w, h, d, p) => r.box(cx, cy, cz, w, h, d, P.black, { m: M.RGBDOT, e: 2.6, p1: hue + p });
    r.bb(0, 0, 0, 1.5, 0.5, 4.6, col('#e8e8ee'), { m: M.PLAIN }); r.bb(0, 0, 2.6, 1.1, 0.5, 0.7, col('#e8e8ee'), { m: M.PLAIN }); r.bb(0, 0, 3.1, 0.6, 0.45, 0.5, col('#e8e8ee'), { m: M.PLAIN });
    r.bb(0, 0.5, -0.2, 1.4, 0.55, 3.8, col('#1a2030'), { m: M.WIN, e: 2.0, ec: col('#ffd898'), p1: 0.3, p2: 1 }); r.bb(0, 1.05, -0.4, 1.2, 0.5, 2.8, col('#1a2030'), { m: M.WIN, e: 2.0, ec: col('#ffe2b0'), p1: 0.3, p2: 1 }); r.bb(0, 1.55, -0.6, 0.9, 0.12, 2.2, col('#d8d8e0'), { m: M.PLAIN });
    for (const s of [-1, 1]) { led(s * 0.78, 0.5, 0.2, 0.08, 0.1, 5.0, 0); led(s * 0.72, 1.07, -0.2, 0.08, 0.08, 3.9, 0.3); led(s * 0.62, 1.58, -0.4, 0.08, 0.08, 2.9, 0.6); }
    led(0, 1.07, 1.75, 1.5, 0.08, 0.08, 0.2); led(0, 1.07, -2.15, 1.5, 0.08, 0.08, 0.5); led(0, 1.72, -0.6, 0.9, 0.08, 0.08, 0.8); r.bb(0, 1.67, -0.9, 0.08, 0.9, 0.08, P.white, { m: M.PLAIN }); led(0, 2.6, -0.9, 0.16, 0.16, 0.16, 0.1);
    r.done(); return r;
  }
  const routes = [
    { path: racetrack(seg(p => p[0] > 39 && p[0] < 66), 2.3, Y), n: 2, hue: 0.0 },
    { path: racetrack(seg(p => p[1] < -25 && p[1] > -47), 2.2, Y), n: 1, hue: 0.4 },
    { path: racetrack(seg(p => p[1] < -17 && p[1] > -33 || (p[0] > 30 && p[0] < 44)), 2.6, Y), n: 1, hue: 0.7 },
  ];
  const list = [];
  for (const rt of routes) for (let k = 0; k < rt.n; k++) { const b = cruise(1, rt.hue + k * 0.33); list.push({ r: b, path: rt.path, ph: k / rt.n + rnd() * 0.1, g: [dglow(hsv((rt.hue + k * 0.33) % 1, 0.8, 1), 7, 0.45), dglow(col('#ffd898'), 4.5, 0.5)] }); }
  // double-ended ferries shuttling straight across
  const ferries = [];
  for (const [ax, az, bx, bz, k, ph] of [[26.2, -30, 35.2, -31.5, 2, 0], [29.5, -41, 38.5, -42.5, 1, 0.3], [47, -19.3, 47.6, -10.8, 2, 0.5], [58, -19.2, 58.4, -10.6, 1, 0.8]]) {
    const r = new Rigid(); r.bb(0, 0, 0, 1.3, 0.45, 2.8, col('#2f6a5a'), { m: M.PLAIN }); r.bb(0, 0.45, 0, 1.1, 0.6, 2.0, col('#e8e2d0'), { m: M.WIN, e: 1.8, ec: col('#ffe0a0'), p1: 0.34, p2: 1 }); r.bb(0, 1.05, 0, 1.2, 0.1, 2.2, col('#2f6a5a'), { m: M.PLAIN }); r.bb(0, 1.15, 0, 0.3, 0.4, 0.3, P.warm, { m: M.PLAIN, e: 3, ec: P.warm }); r.done();
    ferries.push({ r, ax, az, bx, bz, k, ph, hd: Math.atan2(bx - ax, bz - az), g: dglow(P.warm, 4, 0.5) });
  }
  UPD.push(t => {
    for (const b of list) { pathAt(b.path, b.ph + t / LOOP, true, _p4); const bob = Math.sin(TAU * (t / 3 + b.ph)) * 0.04; b.r.place(_p4[0], _p4[1] + bob, _p4[2], _p4[3], 1, 0, Math.sin(TAU * (t / 4 + b.ph)) * 0.02); dglowSet(b.g[0], _p4[0], _p4[1] + 1.3, _p4[2]); dglowSet(b.g[1], _p4[0] + Math.sin(_p4[3]) * 1.5, _p4[1] + 0.8, _p4[2] + Math.cos(_p4[3]) * 1.5); }
    for (const f of ferries) { const s = 0.5 - 0.5 * Math.cos(TAU * (f.k * t / LOOP + f.ph)), x = lerp(f.ax, f.bx, s), z = lerp(f.az, f.bz, s); f.r.place(x, Y + Math.sin(TAU * (t / 3 + f.ph)) * 0.03, z, f.hd); dglowSet(f.g, x, Y + 1.5, z); }
  });
})();

(function rafts() {
  // cormorant fishermen on bamboo rafts: lantern hung at the bow, birds perched on the raft
  const bam = col('#b79a58'), list = [];
  for (const [x, z, hd, dx, dz, ph] of [[-22, 34.2, 1.75, 2.6, 0.5, 0], [-2, 31.6, 1.5, 2.4, 0.1, 0.35], [7.5, 34.6, 0.9, 1.0, 1.4, 0.6], [19, 29.2, 1.7, 2.4, -0.3, 0.8], [28, 27.6, 1.75, 1.6, -0.3, 0.15]]) {
    const r = new Rigid();
    for (let k = -2; k <= 2; k++) { r.bb(k * 0.2, 0, 0, 0.17, 0.12, 3.4, k % 2 ? bam : shade(bam, 0.85), { m: M.PLAIN }); r.bb(k * 0.2, 0.08, 1.85, 0.17, 0.14, 0.4, bam, { m: M.PLAIN }); }
    r.bb(0, 0.12, -0.5, 0.34, 0.34, 0.24, col('#2b2f44'), { m: M.PLAIN }); r.bb(0, 0.46, -0.5, 0.42, 0.42, 0.28, col('#3a5a8a'), { m: M.PLAIN }); r.bb(0, 0.88, -0.5, 0.28, 0.26, 0.28, col('#e8b88a'), { m: M.PLAIN }); r.bb(0, 1.12, -0.5, 0.74, 0.08, 0.74, col('#c8a860'), { m: M.PLAIN }); r.bb(0, 1.2, -0.5, 0.36, 0.1, 0.36, col('#c8a860'), { m: M.PLAIN });   // fisherman + conical hat
    r.box(0.3, 0.9, 0.2, 0.06, 0.06, 2.6, P.woodD, { m: M.PLAIN });                                                                                                     // punting pole
    r.bb(0, 0.12, 1.5, 0.08, 1.1, 0.08, P.woodD, { m: M.PLAIN }); r.box(0, 1.2, 1.75, 0.06, 0.06, 0.6, P.woodD, { m: M.PLAIN }); r.box(0, 0.92, 2.0, 0.3, 0.38, 0.3, P.warm, { m: M.PLAIN, e: 3.6, ec: col('#ffb24a') });  // bow lantern
    for (const [cx, cz] of [[-0.25, 0.7], [0.22, 0.25], [-0.2, -1.3]]) { r.bb(cx, 0.12, cz, 0.2, 0.3, 0.3, P.black, { m: M.PLAIN }); r.bb(cx, 0.4, cz + 0.08, 0.12, 0.22, 0.12, P.black, { m: M.PLAIN }); r.bb(cx, 0.56, cz + 0.16, 0.1, 0.08, 0.2, col('#d8a030'), { m: M.PLAIN }); }                // cormorants
    r.done(); const g = dglow(col('#ffb24a'), 4.2, 0.75); list.push({ r, x, z, hd, dx, dz, ph, g });
    light(x + Math.sin(hd) * 2 + dx * 0.5, WL + 1.2, z + Math.cos(hd) * 2 + dz * 0.5, col('#ffb24a'), 1.5, 6.5);
  }
  UPD.push(t => { for (const f of list) { const s = 0.5 - 0.5 * Math.cos(TAU * (t / LOOP + f.ph)), x = f.x + f.dx * s, z = f.z + f.dz * s, bob = Math.sin(TAU * (t / 3 + f.ph)) * 0.03; f.r.place(x, WL - 0.02 + bob, z, f.hd, 1, Math.sin(TAU * (t / 4 + f.ph)) * 0.02); dglowSet(f.g, x + Math.sin(f.hd) * 2, WL + 0.95, z + Math.cos(f.hd) * 2); } });
})();

(function scooters() {
  const cl = []; for (let x = 25; x <= 66; x += 0.5) cl.push([x, -5.25]); const path = racetrack(cl, 0.62, SG + 0.06), list = [];
  for (let i = 0; i < 9; i++) {
    const r = new Rigid(), c = pick(CLOTH), sc = pick([col('#e8e8e8'), col('#e04a3a'), col('#3a8ae0'), col('#f0c040'), col('#40c0a0')]);
    r.bb(0, 0.12, 0, 0.26, 0.22, 0.95, sc, { m: M.PLAIN }); r.bb(0, 0.0, 0.42, 0.12, 0.26, 0.26, P.black, { m: M.PLAIN }); r.bb(0, 0.0, -0.42, 0.12, 0.26, 0.26, P.black, { m: M.PLAIN }); r.bb(0, 0.3, 0.38, 0.3, 0.42, 0.1, sc, { m: M.PLAIN });
    r.bb(0, 0.34, -0.12, 0.34, 0.42, 0.26, c, { m: M.PLAIN }); r.bb(0, 0.76, -0.12, 0.26, 0.26, 0.26, col('#e8b88a'), { m: M.PLAIN }); r.bb(0, 0.96, -0.12, 0.3, 0.14, 0.3, pick([col('#f0c040'), col('#e04a3a'), P.white]), { m: M.PLAIN });
    r.box(0, 0.5, 0.46, 0.16, 0.12, 0.06, P.white, { m: M.PLAIN, e: 5, ec: col('#fff4d0') }); r.box(0, 0.3, -0.5, 0.14, 0.08, 0.05, P.lantern, { m: M.PLAIN, e: 3, ec: col('#ff2010') });
    r.done(); list.push({ r, ph: i / 9 + rr(-0.03, 0.03), g: dglow(col('#fff0c8'), 3.2, 0.75) });
  }
  UPD.push(t => { for (const s of list) { pathAt(path, s.ph + t / LOOP, true, _p4); s.r.place(_p4[0], _p4[1], _p4[2], _p4[3]); dglowSet(s.g, _p4[0] + Math.sin(_p4[3]) * 0.9, _p4[1] + 0.5, _p4[2] + Math.cos(_p4[3]) * 0.9); } });
})();

(function pandas() {
  const wh = col('#f2f0ea'), bk = col('#1a1a1e');
  // tree with a fork; one panda asleep in it
  { const x = -19.2, z = 28.2, y = 3;
    bb(x, y, z, 0.9, 2.3, 0.9, P.woodD); for (let i = 0; i < 5; i++) { bb(x - 0.7 - i * 0.42, y + 2.1 + i * 0.5, z, 0.6, 0.62, 0.6, P.woodD); bb(x + 0.7 + i * 0.42, y + 2.1 + i * 0.5, z, 0.6, 0.62, 0.6, P.woodD); }
    for (const s of [-1, 1]) { bb(x + s * 2.9, y + 4.5, z - 0.3, 2.4, 1.2, 2.2, jit(P.grass, 0.12)); bb(x + s * 2.5, y + 5.5, z - 0.5, 1.6, 0.8, 1.6, jit(P.grass, 0.12)); } bb(x, y + 5.2, z - 1.2, 3.0, 1.0, 1.4, jit(P.grassD, 0.12));
    bb(x, y + 2.35, z + 0.05, 1.7, 0.85, 1.05, wh);                                                   // body draped in the fork
    bb(x + 0.95, y + 2.75, z + 0.25, 0.85, 0.75, 0.85, wh); for (const s of [-1, 1]) bb(x + 0.95 + s * 0.32, y + 3.45, z + 0.2, 0.26, 0.22, 0.26, bk); bb(x + 1.0, y + 3.02, z + 0.69, 0.22, 0.16, 0.06, bk); bb(x + 0.72, y + 3.02, z + 0.69, 0.2, 0.16, 0.06, bk); bb(x + 1.42, y + 2.95, z + 0.4, 0.1, 0.14, 0.2, bk);
    for (const dx of [-0.75, -0.25, 0.3]) bb(x + dx, y + 1.65, z + 0.52, 0.34, 0.8, 0.34, bk); bb(x - 0.9, y + 2.5, z + 0.1, 0.3, 0.3, 0.3, bk);
    light(x, y + 3.6, z + 2.2, col('#ffe2b0'), 1.6, 6); }
  // the other sits and munches bamboo (head + arm bob)
  { const x = -23, z = 28.4, y = 3; const body = new Rigid();
    body.bb(0, 0, 0, 1.35, 1.25, 1.15, wh, { m: M.PLAIN }); body.bb(-0.48, 0, 0.62, 0.48, 0.42, 0.7, bk, { m: M.PLAIN }); body.bb(0.48, 0, 0.62, 0.48, 0.42, 0.7, bk, { m: M.PLAIN }); body.bb(0, 0.78, 0.05, 1.5, 0.42, 1.0, bk, { m: M.PLAIN }); body.done(); body.place(x, y, z, 0.25);
    const head = new Rigid(); head.bb(0, 0, 0, 1.0, 0.85, 0.9, wh, { m: M.PLAIN }); for (const s of [-1, 1]) { head.bb(s * 0.42, 0.8, -0.05, 0.3, 0.26, 0.26, bk, { m: M.PLAIN }); head.bb(s * 0.24, 0.38, 0.46, 0.22, 0.22, 0.06, bk, { m: M.PLAIN }); } head.bb(0, 0.2, 0.47, 0.2, 0.12, 0.08, bk, { m: M.PLAIN }); head.done();
    const arm = new Rigid(); arm.bb(0, 0, 0, 0.36, 0.36, 0.7, bk, { m: M.PLAIN }); arm.box(0.05, 0.75, 0.3, 0.12, 1.9, 0.12, P.bamboo, { m: M.PLAIN }); arm.box(0.3, 1.5, 0.3, 0.5, 0.22, 0.3, col('#6fb04a'), { m: M.PLAIN }); arm.done();
    UPD.push(t => { const m = Math.sin(TAU * t / 1.0), k = Math.max(0, Math.sin(TAU * t / 4)); head.place(x + 0.02, y + 1.2 + 0.04 * m * k, z + 0.12, 0.25, 1, 0.06 * m * k); arm.place(x + 0.45, y + 0.72 + 0.08 * m * k, z + 0.62, 0.25, 1, -0.5 + 0.1 * m * k, -0.35); });
    light(x + 0.4, y + 2.6, z + 2.4, col('#ffe2b0'), 1.6, 6); }
})();
