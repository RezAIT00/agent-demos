// ───────────────────────── moving things II: crowds, square dancers, dragon lantern, lotus + sky lanterns ─────────────────────────
function lineCL(x0, z0, x1, z1) { const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5)), o = []; for (let i = 0; i <= n; i++) o.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n)]); return o; }
const PS = 1.2;                                  // people are drawn slightly over-scale so they read in the wide shot
function stander(x, y, z, ry, opt = {}) { const r = makePerson(opt.shirt || pick(CLOTH), opt.pants, opt.skin, opt.extra); r.place(x, y, z, ry, opt.s || PS); return r; }
function strollers(n, x0, z0, x1, z1, y, w = 0.5, lenMin = 6, lenMax = 12, opt) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  for (let i = 0; i < n; i++) { const len = Math.min(L, rr(lenMin, lenMax)), a = rr(0, 1 - len / L), b = a + len / L; const path = racetrack(lineCL(lerp(x0, x1, a), lerp(z0, z1, a), lerp(x0, x1, b), lerp(z0, z1, b)), w * rr(0.6, 1.3), y); addWalker(path, true, rnd() < 0.5 ? 1 : -1, rnd(), { s: PS, ...(opt || {}) }); }
}
(function crowds() {
  // night market: strollers between the stall rows, customers at the counters, spectators on the plaza
  strollers(64, -26, 16.25, 10, 16.25, PG, 0.5, 6, 13);
  for (const [x, z, f] of STALLS) { if (rnd() < 0.8) stander(x + rr(-0.6, 0.6), PG, z + f * 1.25, f > 0 ? Math.PI : 0); if (rnd() < 0.4) stander(x + rr(-0.8, 0.8), PG, z + f * 1.7, f > 0 ? Math.PI + rr(-0.5, 0.5) : rr(-0.5, 0.5)); }
  for (let i = 0; i < 34; i++) { const x = rr(-26, 9); if (Math.abs(x + 9) < 2.6) continue; stander(x, PG, rr(9.5, 10.1), rr(-0.4, 0.4)); }
  for (let i = 0; i < 16; i++) stander(rr(-26, 9), PG, rr(13.2, 13.6), Math.PI + rr(-0.4, 0.4));
  strollers(10, -11, 9.5, -7, 9.5, PG, 0.3, 3, 4); strollers(6, -9.6, 1.5, -9.6, 8.5, PG + 0.55, 0.5, 5, 7);
  // palace courts
  strollers(10, -19, -8, 1, -8, PG, 0.5, 7, 12); strollers(12, -17, -17.2, -1, -17.2, PG, 0.6, 7, 12); strollers(5, -14, -2.5, -4, -2.5, PG, 0.4, 5, 8);
  // the Bund promenade: a dense evening crowd + couples at the railing
  const prom = BUND_PROM.map(p => [p[0], p[2]]);
  for (let i = 0; i < 70; i++) { const len = ri(12, 24), a = ri(0, prom.length - len - 1); addWalker(racetrack(prom.slice(a, a + len), rr(0.3, 0.75), SG + 0.25), true, rnd() < 0.5 ? 1 : -1, rnd(), { s: PS }); }
  for (let i = 0; i < 16; i++) { const p = BUND_PROM[ri(2, BUND_PROM.length - 3)], c = pick(CLOTH); stander(p[0] + 1.1, SG + 0.25, p[2], Math.PI / 2, { shirt: c }); stander(p[0] + 1.1, SG + 0.25, p[2] + 0.5, Math.PI / 2, { shirt: pick([col('#e85a8a'), col('#f0f0f0'), col('#d64545')]) }); }
  strollers(44, 24, -8.3, 70, -8.3, SG + 0.2, 0.45, 7, 14);
  for (let i = 0; i < 12; i++) { const x = rr(25, 68); if (!isLand(x, -9) || WLV[ci(x, -9.2)]) continue; stander(x, SG + 0.2, -9.25, Math.PI, { shirt: pick(CLOTH) }); stander(x + 0.5, SG + 0.2, -9.25, Math.PI, { shirt: pick([col('#e85a8a'), col('#f0f0f0')]) }); }
  strollers(14, 36, -22.6, 66, -22.2, SG, 0.4, 6, 12);
  // lantern walkers on the Great Wall stairs
  for (let i = 0; i < 20; i++) { const len = ri(22, 44), a = ri(4, WALL_TOP.length - len - 4), g = dglow(col('#ffb04a'), 2.3, 0.8); addWalker(WALL_TOP.slice(a, a + len).map(p => [p[0], p[1] + 0.1, p[2]]), false, 1, rnd(), { s: PS, glow: g, gy: 0.7, off: rr(-0.4, 0.4), extra: r => r.box(0.26, 0.5, 0.28, 0.16, 0.2, 0.16, P.warm, { m: M.PLAIN, e: 4, ec: col('#ffb04a') }) }); }
  // Li valley: villagers, lake promenade, the stone bridge
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, x = LAKE.x + Math.cos(a) * (LAKE.rx + 2.6), z = LAKE.z + Math.sin(a) * (LAKE.rz + 2.6); if (isLand(x, z) && gy(x, z) === 3 && !WLV[ci(x, z)]) stander(x, 3, z, Math.atan2(LAKE.x - x, LAKE.z - z)); }
  { const pts = []; for (let z = 29.6; z <= 40.4; z += 0.5) pts.push([-17, 3.1 + 2.5 * (1 - Math.pow((z - 35) / 5.6, 2)), z]); for (let i = 0; i < 4; i++) addWalker(pts, false, 1, i / 4 + rr(0, 0.1), { s: PS }); }
  for (let i = 0; i < 14; i++) { const x = rr(-63, -42), z = rr(-4, 32); if (!isLand(x, z) || MAT[ci(x, z)] !== T.PADDY) continue; const g = dglow(col('#ffb04a'), 2.0, 0.7), y = gy(x, z); addWalker(racetrack(lineCL(x - 0.6, z, x + 0.6, z), 0.3, y + 0.25), true, 1, rnd(), { s: PS, glow: g, gy: 0.7 }); }
  strollers(8, -8, 21.6 + 1.2, 10, 21.6 + 1.2, 6, 0.2, 5, 9);
  // islets
  { const [ox, oy, oz] = ISLETS.hong; strollers(12, ox - 8, oz + 6.3, ox + 8, oz + 6.3, oy, 0.3, 5, 9); }
  { const [ox, oy, oz] = ISLETS.xian; for (let i = 0; i < 16; i++) stander(ox + rr(-7, 7), oy, oz + rr(7.5, 8), Math.PI + rr(-0.3, 0.3)); strollers(6, ox - 6, oz + 1.2, ox + 6, oz + 1.2, oy, 0.25, 4, 8); }
  { const [ox, oy, oz] = ISLETS.harbin; strollers(10, ox - 7, oz + 3.6, ox + 7, oz + 3.6, oy, 0.4, 5, 9, { shirt: null }); for (let i = 0; i < 8; i++) stander(ox + rr(-8, 8), oy, oz + rr(4.6, 6), Math.PI + rr(-0.6, 0.6), { shirt: pick([col('#e04a3a'), col('#f0c040'), col('#40a0e0'), col('#e85a9a')]) }); }
})();

(function squareDancers() {
  // a plaza behind the Bund: rows of dancers with red fans, all moving in sync
  const X0 = 14.6, Z0 = -13.2, list = [];
  for (let z = -14.5; z < -7.5; z++) for (let x = 13; x < 22; x++) if (isLand(x, z) && gy(x, z) === SG && !WLV[ci(x, z)]) bm(x, SG, z, 1, 0.08, 1, shade(col('#b8a48c'), ((x + z) & 1) ? 0.92 : 1.05));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    const r = makePerson(pick([col('#e04a5a'), col('#e85a9a'), col('#d64545'), col('#f08a3a')]), col('#2b2f44')), fan = new Rigid(); fan.box(0, 0, 0, 0.5, 0.34, 0.08, col('#ff3a2a'), { m: M.PLAIN, e: 1.8, ec: col('#ff3a2a') }); fan.done();
    list.push({ r, fan, x: X0 + i * 1.15 + (j % 2) * 0.3, z: Z0 + j * 1.2 });
  }
  bb(13.6, SG, -8.4, 0.7, 1.1, 0.5, P.black); bb(13.6, SG + 0.35, -8.12, 0.5, 0.5, 0.06, P.cyan, { e: 2.5, m: M.RGBDOT, p1: 0.2 }); light(14.5, SG + 1.5, -8.6, col('#ff70c0'), 1.6, 7); light(18, SG + 2.4, -11, col('#ffc070'), 1.7, 9);
  for (const [x, z] of [[13.4, -14.4], [21.6, -14.4], [21.6, -7.6]]) lampPost(x, SG, z, 2.2, P.warmW, 0.9);
  for (let i = 0; i < 12; i++) stander(rr(14, 21), SG, rr(-8.3, -7.7), Math.PI + rr(-0.3, 0.3));
  UPD.push(t => { const ph = TAU * t / 2, sx = Math.sin(ph) * 0.38, turn = Math.sin(TAU * t / 4) * 0.7, lift = 0.5 + 0.5 * Math.sin(ph * 2), hop = Math.abs(Math.sin(ph)) * 0.08;
    for (const d of list) { d.r.place(d.x + sx, SG + 0.08 + hop, d.z, turn, PS, 0, Math.sin(ph) * 0.07); d.fan.place(d.x + sx + Math.cos(turn) * 0.42 * Math.sign(Math.sin(ph) || 1), SG + 0.75 + lift * 0.75, d.z - Math.sin(turn) * 0.42 * Math.sign(Math.sin(ph) || 1), turn, PS); } });
})();

(function dragonLantern() {
  // a long Chinese dragon lantern carried on poles round the plaza in front of the palace gate, rippling like a wave
  const path = racetrack(lineCL(-23.5, 11.7, 6.5, 11.7), 0.95, PG), Lp = path.length * 0.5, NS = 34, SP = 0.78, segs = [], gold = col('#ffc02a');
  for (let i = 0; i < NS; i++) {
    const r = new Rigid(), tail = Math.max(0, i - (NS - 6)) / 6, w = 0.66 * (1 - tail * 0.6);
    if (i === 0) {
      r.box(0, 0.05, 0.1, 1.05, 0.95, 1.25, P.lantern, { m: M.SCALE, e: 1.05, p1: 0.0 }); r.box(0, -0.05, 0.95, 0.8, 0.5, 0.7, P.lantern, { m: M.SCALE, e: 1.05, p1: 0.02 }); r.box(0, -0.42, 0.85, 0.7, 0.14, 0.75, col('#ff3020'), { m: M.PLAIN, e: 2.2, ec: col('#ff2a14') });
      r.box(0, -0.2, 1.33, 0.5, 0.12, 0.06, P.white, { m: M.PLAIN, e: 2.5, ec: P.white });                                                                // teeth
      for (const s of [-1, 1]) { r.box(s * 0.42, 0.42, 0.45, 0.26, 0.26, 0.26, P.white, { m: M.PLAIN, e: 3.2, ec: col('#fff6c0') }); r.box(s * 0.48, 0.42, 0.56, 0.12, 0.12, 0.12, P.black, { m: M.PLAIN });   // eyes
        r.box(s * 0.3, 0.9, -0.15, 0.14, 0.7, 0.14, gold, { m: M.PLAIN, e: 2.6, ec: gold }); r.box(s * 0.44, 1.2, -0.4, 0.14, 0.14, 0.5, gold, { m: M.PLAIN, e: 2.6, ec: gold });                               // branching horns
        r.box(s * 0.62, -0.02, 1.55, 0.07, 0.07, 1.0, gold, { m: M.PLAIN, e: 2.6, ec: gold }); r.box(s * 0.78, 0.12, 2.1, 0.07, 0.07, 0.5, gold, { m: M.PLAIN, e: 2.6, ec: gold });                           // whiskers
        r.box(s * 0.6, 0.2, -0.45, 0.2, 0.7, 0.5, col('#30d070'), { m: M.PLAIN, e: 1.8, ec: col('#30ff80') }); }                                                                                              // mane
      r.box(0, -0.72, 0.6, 0.3, 0.5, 0.2, P.white, { m: M.PLAIN, e: 1.6, ec: P.white });                                                                   // beard
    } else {
      r.box(0, 0, 0, w, w, SP + 0.06, P.lantern, { m: M.SCALE, e: 1.05, p1: i * 0.047 }); r.box(0, -w * 0.5, 0, w * 0.6, 0.1, SP, gold, { m: M.PLAIN, e: 1.6, ec: gold });
      r.box(0, w * 0.5 + 0.14, 0, 0.1, 0.3, SP * 0.6, i % 2 ? col('#ff3a20') : gold, { m: M.PLAIN, e: 2.4, ec: i % 2 ? col('#ff3a20') : gold });           // dorsal spines
      if (i % 8 === 4) for (const s of [-1, 1]) r.box(s * (w * 0.5 + 0.18), -0.25, 0, 0.3, 0.14, 0.24, gold, { m: M.PLAIN, e: 2.2, ec: gold });            // claws
      if (i === NS - 1) { r.box(0, 0.1, -0.6, 0.1, 0.7, 0.6, col('#ff5a20'), { m: M.PLAIN, e: 2.6, ec: col('#ff5a20') }); r.box(0, 0.1, -1.0, 0.1, 0.4, 0.4, gold, { m: M.PLAIN, e: 2.6, ec: gold }); }
    }
    r.done(); const s = { r, i }; if (i % 4 === 2 || i === 0) { s.pole = new Rigid(); s.pole.box(0, -1.25, 0, 0.09, 2.5, 0.09, col('#c8a060'), { m: M.PLAIN }); s.pole.done(); s.man = makePerson(i % 8 === 2 ? col('#f0c030') : col('#e03a2a'), col('#e03a2a')); }
    if (i % 5 === 0) s.g = dglow(hsv((i * 0.047) % 1, 0.75, 1), i === 0 ? 5 : 3.6, 0.55);
    segs.push(s);
  }
  const pearl = new Rigid(); pearl.box(0, 2.9, 0, 0.5, 0.5, 0.5, P.white, { m: M.PLAIN, e: 4, ec: col('#fff2b0') }); pearl.box(0, 2.9, 0, 0.7, 0.24, 0.24, P.white, { m: M.PLAIN, e: 4, ec: col('#fff2b0') }); pearl.box(0, 1.5, 0, 0.08, 2.4, 0.08, col('#c8a060'), { m: M.PLAIN }); pearl.done();
  const pm = makePerson(col('#f0c030'), col('#e03a2a')), pg = dglow(col('#fff2b0'), 4.5, 0.8);
  for (let x = -22; x <= 6; x += 4.6) { light(x, PG + 2.2, 11.7, hsv(((x + 22) / 28 * 0.8) % 1, 0.7, 1), 1.15, 6.5); }
  UPD.push(t => {
    const uh = t / LOOP + 0.1;
    for (const s of segs) { const d = s.i * SP, wv = TAU * (t / 2 + -d / 7), y = PG + 2.55 + 0.6 * Math.sin(wv), sl = 0.6 * TAU / 7 * Math.cos(wv);
      pathAt(path, uh - d / Lp, true, _p4); const lat = Math.sin(TAU * (t / 3 - d / 9)) * 0.28, x = _p4[0] + Math.cos(_p4[3]) * lat, z = _p4[2] - Math.sin(_p4[3]) * lat;
      s.r.place(x, y, z, _p4[3], 1, -Math.atan(sl), s.i === 0 ? Math.sin(TAU * t / 1.5) * 0.12 : 0);
      if (s.pole) { s.pole.place(x, y - 0.25, z, _p4[3]); s.man.place(x, PG + Math.abs(Math.sin(TAU * (t * 2 + s.i * 0.1))) * 0.07, z, _p4[3], PS); }
      if (s.g !== undefined) dglowSet(s.g, x, y + 0.2, z); }
    pathAt(path, uh + 2.6 / Lp, true, _p4); const py = 0.5 * Math.sin(TAU * t / 1.5); pearl.place(_p4[0], PG + py * 0.5, _p4[2], _p4[3] + t * TAU / 3); pm.place(_p4[0], PG, _p4[2], _p4[3], PS); dglowSet(pg, _p4[0], PG + 2.9 + py * 0.5, _p4[2]);
  });
})();

(function lanternsOnWaterAndSky() {
  // lotus lanterns drifting on the moat
  const pinks = [col('#ff6fb5'), col('#ff8ad0'), col('#ff5a9a'), col('#ffa0c8')];
  for (let i = 0; i < 64; i++) { const front = i < 48, x = front ? rr(-26.4, 8.4) : (rnd() < 0.5 ? rr(-26.6, -24.4) : rr(6.4, 8.6)), z = front ? rr(1.6, 8.5) : rr(-20, 0); if (front && Math.abs(x + 9) < 2.7) continue;
    const c = pick(pinks), ph = rnd(), o = { e: 1.9, ec: c, m: M.LANTERN, p1: ph, p2: 0.22 }; bc(x, WH + 0.07, z, 0.56, 0.12, 0.56, c, o); bc(x, WH + 0.16, z, 0.36, 0.14, 0.36, col('#ffc0e0'), o); bc(x, WH + 0.27, z, 0.14, 0.14, 0.14, col('#fff0a0'), { e: 4, ec: col('#ffe070'), m: M.LANTERN, p1: ph, p2: 0.22 });
    glow(x, WH + 0.3, z, c, 1.9, 0.6, ph + 0.01); if (i % 3 === 0) light(x, WH + 0.7, z, c, 0.9, 4.2); }
  // sky lanterns rising from the rivers
  const list = [];
  for (let i = 0; i < 40; i++) { const fromLi = i < 30, x = fromLi ? rr(-30, 30) : rr(28, 62), z = fromLi ? rr(29, 35) : rr(-22, -10), r = new Rigid(), c = pick([col('#ff9a30'), col('#ffb040'), col('#ff8020')]);
    r.box(0, 0, 0, 0.6, 0.72, 0.6, c, { m: M.PLAIN, e: 2.3, ec: c }); r.box(0, 0.42, 0, 0.44, 0.14, 0.44, c, { m: M.PLAIN, e: 1.6, ec: c }); r.box(0, -0.42, 0, 0.2, 0.14, 0.2, col('#fff0a0'), { m: M.PLAIN, e: 5, ec: col('#ffe080') }); r.done();
    list.push({ r, x, z, y0: (fromLi ? WL : WH) + 1.2, ph: i / 40 + rr(-0.012, 0.012), sw: rnd(), g: dglow(c, 3.3, 0.7), dx: rr(2, 9), dz: fromLi ? -rr(6, 16) : rr(-2, 6), H: rr(50, 64) }); }
  UPD.push(t => { for (const l of list) { const u = (((t / LOOP + l.ph) % 1) + 1) % 1, s = sstep(0, 0.06, u) * (1 - sstep(0.9, 1, u)), x = l.x + l.dx * u + Math.sin(TAU * (u * 3 + l.sw)) * 0.7, y = l.y0 + l.H * (u * 0.82 + 0.18 * u * u), z = l.z + l.dz * u + Math.cos(TAU * (u * 2 + l.sw)) * 0.6;
    l.r.place(x, y, z, l.sw * 6 + u * 2, s, Math.sin(TAU * (u * 4 + l.sw)) * 0.08); dglowSet(l.g, x, s > 0.05 ? y : -9999, z); } });
})();
