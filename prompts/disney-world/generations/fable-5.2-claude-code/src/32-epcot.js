// ═════════ SPACESHIP EARTH + WORLD SHOWCASE ═════════
const GEO = (() => {
  const t = (1 + Math.sqrt(5)) / 2, nrm = (v) => { const l = Math.hypot(...v); return v.map(c => c / l); };
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm);
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const inv = f.map(([a, b, c]) => { const A = v[a], B = v[b], C = v[c], m = new THREE.Matrix3().set(A[0], B[0], C[0], A[1], B[1], C[1], A[2], B[2], C[2]).invert(); return m.elements; });
  // returns [facetId, edgeDistance(0..~0.33), isUp]
  return function (dx, dy, dz, n) {
    for (let k = 0; k < 20; k++) {
      const e = inv[k]; let a = e[0] * dx + e[3] * dy + e[6] * dz, b = e[1] * dx + e[4] * dy + e[7] * dz, c = e[2] * dx + e[5] * dy + e[8] * dz;
      if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue; const s = a + b + c; a = a / s * n; b = b / s * n; c = c / s * n;
      const ia = Math.min(n - 1, Math.floor(a)), ib = Math.min(n - 1, Math.floor(b)), ic = Math.min(n - 1, Math.floor(c)), fa = a - ia, fb = b - ib, fc = c - ic, up = (ia + ib + ic) === n - 1;
      const ed = up ? Math.min(fa, fb, fc) : Math.min(1 - fa, 1 - fb, 1 - fc);
      return [k * 4096 + ia * 128 + ib * 2 + (up ? 1 : 0), ed, up];
    }
    return [0, 0.3, true];
  };
})();
function buildSpaceshipEarth() {
  const { x: cx, z: cz, r: R } = LAY.se, b = G, cy = b + 11 + R, NDIV = 3;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let z = cz - R - 1; z <= cz + R + 1; z++) for (let x = cx - R - 1; x <= cx + R + 1; x++) {
    const dx = x - cx, dy = y - cy, dz = z - cz, d = Math.hypot(dx, dy, dz); if (d > R + 0.3) continue;
    if (d < R - 2.5) { W.set(x, y, z, 0xc8d0da); continue; }
    const [id, ed, up] = GEO(dx / d, dy / d, dz / d, NDIV), h = hash3(id, 7, 3);
    let c;
    if (ed < 0.075) c = 0x7f8ea6;
    else { const g2 = GEO(dx / d, dy / d, dz / d, 9), h2 = hash3(g2[0], 3, 1); const base = up ? 0xf2f6fb : 0xcbd6e4; c = shade(base, 0.93 + 0.07 * h); c = shade(c, 0.965 + 0.06 * h2); }
    W.set(x, y, z, c | NOJIT);
  }
  // six legs in three pairs + central stem
  const LEG = [0xc3ccd9, 0xb8c2d0, 0xcdd5e0];
  for (let p = 0; p < 3; p++) for (const s of [-1, 1]) {
    const a = p * TAU / 3 + Math.PI / 6 + s * 0.27, a2 = p * TAU / 3 + Math.PI / 6 + s * 0.16;
    const gx = cx + Math.cos(a) * 20, gz = cz + Math.sin(a) * 20, tx = cx + Math.cos(a2) * 11, tz = cz + Math.sin(a2) * 11, ty = cy - Math.sqrt(R * R - 121) + 2;
    W.line(gx, b, gz, tx, ty, tz, 1.45, LEG); W.cyl(gx, gz, 2.4, b, b, 0x8f9aab);
  }
  for (let p = 0; p < 3; p++) { const a = p * TAU / 3 + Math.PI / 6, r = 16.5, y = b + 5; W.line(cx + Math.cos(a - 0.25) * r, y, cz + Math.sin(a - 0.25) * r, cx + Math.cos(a + 0.25) * r, y, cz + Math.sin(a + 0.25) * r, 0.9, LEG); }
  W.cyl(cx, cz, 4.4, b, Math.floor(cy - R) + 2, [0x7f8da2, 0x8793a8]); W.cyl(cx, cz, 5.2, b + 5, b + 5, E(0x9fe8ff)); W.cyl(cx, cz, 4.4, b + 5, b + 5, 0x7f8da2);
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8; W.set(Math.round(cx + Math.cos(a) * 4.4), b + 2, Math.round(cz + Math.sin(a) * 4.4), LIT); W.set(Math.round(cx + Math.cos(a) * 4.4), b + 3, Math.round(cz + Math.sin(a) * 4.4), LIT); }
  // entrance fountain + flower rings + lamps
  const fx = cx + 2, fz = cz + 24;
  W.cyl(fx, fz, 4.6, b, b, [0xe6dfe9, 0xd9d0de]); W.cyl(fx, fz, 3.5, b, b, WAT(3)); W.box(fx, b, fz, fx, b + 2, fz, 0xe6dfe9); W.set(fx, b + 3, fz, E(0xbdf3ff));
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6; W.set(Math.round(fx + Math.cos(a) * 2), b + 1, Math.round(fz + Math.sin(a) * 2), E(0xbdf3ff)); }
  for (let k = 0; k < 40; k++) { const a = k * TAU / 40, r = 26.5; if (Math.sin(a) > 0.92) continue; const x = Math.round(cx + Math.cos(a) * r), z = Math.round(cz + Math.sin(a) * r); flower(x, z, [0xff3b4e, 0xffd91a, 0xa64dff][k % 3]); }
  for (let k = 0; k < 10; k++) { const a = k * TAU / 10 + 0.3; lamp(Math.round(cx + Math.cos(a) * 23.5), Math.round(cz + Math.sin(a) * 23.5), 5, { post: 0xc9d2de, col: 0xbfe9ff, pool: 4, s: 0.3 }); }
}
buildSpaceshipEarth();

function buildWorldShowcase() {
  const { x: cx, z: cz, r: R } = LAY.ws, b = G;
  const pad = (x, z, rx, rz, c) => { for (let zz = z - rz; zz <= z + rz; zz++) for (let xx = x - rx; xx <= x + rx; xx++) if (inMap(xx, zz) && INS[mi(xx, zz)] && ZN[mi(xx, zz)] !== Z_WATER && ZN[mi(xx, zz)] !== Z_RAIL) { W.set(xx, G - 1, zz, c); OCC[mi(xx, zz)] = 1; ZN[mi(xx, zz)] = Z_BLDG; HT[mi(xx, zz)] = G; for (let y = G; y < G + 6; y++) if (W.get(xx, y, zz) && !(W.get(xx, y, zz) & EMIS)) W.set(xx, y, zz, 0); } };
  // ── Japan: red five-storey pagoda + torii in the water ──
  {
    const px = cx - 22, pz = cz - 14; pad(px, pz, 6, 6, [0xcfc7b8, 0xc4bcad]);
    W.box(px - 4, b, pz - 4, px + 4, b, pz + 4, 0xb8b0a2);
    const RD = [0xc8322b, 0xbb2b25, 0xd13a31], RFJ = [0x2f5f5a, 0x295551];
    for (let k = 0; k < 5; k++) {
      const y0 = b + 1 + k * 4, hb = k < 2 ? 2 : (k < 4 ? 2 : 1), hr = hb + 2 - (k > 3 ? 1 : 0) + (k === 0 ? 1 : 0);
      W.box(px - hb, y0, pz - hb, px + hb, y0 + 2, pz + hb, RD); W.box(px - hb, y0 + 1, pz - hb, px + hb, y0 + 1, pz + hb, (x, y, z) => ((x + z) & 1) ? 0xf3ead8 : RD[0]);
      W.set(px, y0 + 1, pz + hb, LIT); W.set(px + hb, y0 + 1, pz, LIT); W.set(px - hb, y0 + 1, pz, LIT);
      W.box(px - hr, y0 + 3, pz - hr, px + hr, y0 + 3, pz + hr, (x, y, z) => (Math.abs(x - px) === hr || Math.abs(z - pz) === hr) ? RFJ[0] : 0xd9402f);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { W.set(px + sx * hr, y0 + 4, pz + sz * hr, GOLD); W.set(px + sx * hr, y0 + 3, pz + sz * hr, RFJ); }
    }
    W.box(px, b + 21, pz, px, b + 27, pz, GOLD); W.set(px + 1, b + 23, pz, GOLD); W.set(px - 1, b + 23, pz, GOLD); W.set(px, b + 23, pz + 1, GOLD); W.set(px, b + 23, pz - 1, GOLD); W.set(px + 1, b + 25, pz, GOLD); W.set(px - 1, b + 25, pz, GOLD);
    const tx = cx - 13, tz = cz - 7;   // torii
    for (const o of [-3, 3]) W.box(tx + o, -2, tz - o, tx + o, b + 5, tz - o, 0xd9342b);
    for (let k = -4; k <= 4; k++) { W.set(tx + k, b + 6, tz - k, 0xd9342b); W.set(tx + k, b + 4, tz - k, 0xd9342b); }
    for (let k = -5; k <= 5; k++) W.set(tx + k, b + 7, tz - k, 0x2b2b33);
  }
  // ── Mexico: stepped stone pyramid ──
  {
    const px = cx - 5, pz = cz - 28; pad(px, pz, 10, 10, [0xc9b999, 0xbfae8d]);
    const ST = [0xb9a98a, 0xad9c7d, 0xc4b596, 0xb3a283];
    for (let k = 0; k < 5; k++) { const h = 9 - k * 1.6 | 0, y0 = b + k * 2; W.box(px - h, y0, pz - h, px + h, y0 + 1, pz + h, ST); W.box(px - h, y0 + 1, pz - h, px + h, y0 + 1, pz + h, (x, y, z) => (Math.abs(x - px) === h || Math.abs(z - pz) === h) ? (((x + z) % 3 === 0) ? 0xa8553a : 0xc9b999) : ST[(hash3(x, y, z) * 4) | 0]); }
    for (let k = 0; k < 10; k++) W.box(px - 1, b + k, pz + 9 - Math.floor(k * 0.8), px + 1, b + k, pz + 9 - Math.floor(k * 0.8), 0xd9ccb0);
    for (let k = 0; k < 10; k++) { W.set(px - 2, b + k, pz + 9 - Math.floor(k * 0.8), 0x9c8b6c); W.set(px + 2, b + k, pz + 9 - Math.floor(k * 0.8), 0x9c8b6c); }
    W.box(px - 2, b + 10, pz - 2, px + 2, b + 12, pz + 2, ST); W.box(px - 3, b + 13, pz - 3, px + 3, b + 13, pz + 3, 0xa8553a); W.box(px, b + 10, pz + 2, px, b + 11, pz + 2, E(0xffb347));
    W.set(px - 2, b + 14, pz, 0x2e9c7c); W.set(px + 2, b + 14, pz, 0x2e9c7c); W.set(px, b + 14, pz, 0x2e9c7c);
  }
  // ── Morocco: horseshoe-arch gate + minaret ──
  {
    const px = cx + 17, pz = cz - 22; pad(px, pz, 9, 6, [0xdcc3a0, 0xd3b893]);
    const TN = [0xd9a57a, 0xcf9a70, 0xe0b088], TL = 0x1f8f7f;
    W.box(px - 7, b, pz - 1, px + 7, b + 11, pz + 1, TN);
    for (let x = -7; x <= 7; x += 2) W.box(px + x, b + 12, pz - 1, px + x, b + 12 + ((x / 2) & 1 ? 0 : 1), pz + 1, TN);
    for (let x = -4; x <= 4; x++) for (let y = 0; y <= 10; y++) { const inArch = y <= 4 ? Math.abs(x) <= 2 : Math.hypot(x, y - 6) <= 3.3, rim = y <= 4 ? Math.abs(x) <= 3 : Math.hypot(x, y - 6) <= 4.5; for (let z = -1; z <= 1; z++) { if (inArch) W.set(px + x, b + y, pz + z, 0); else if (rim) W.set(px + x, b + y, pz + z, ((x + y) & 1) ? TL : 0xf5efe0); } }
    for (let x = -7; x <= 7; x++) W.set(px + x, b + 11, pz + 1, (x & 1) ? TL : 0xf5efe0);
    const mx = px + 6, mz = pz - 5;
    W.box(mx - 2, b, mz - 2, mx + 2, b + 19, mz + 2, TN); W.box(mx - 2, b + 15, mz - 2, mx + 2, b + 16, mz + 2, (x, y, z) => ((x + y + z) & 1) ? 0x2f8f6f : 0xf5efe0);
    for (const [ox, oz] of [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, 2], [0, -2], [2, 0], [-2, 0]]) W.set(mx + ox, b + 20, mz + oz, TN);
    W.box(mx - 1, b + 20, mz - 1, mx + 1, b + 23, mz + 1, TN); W.set(mx, b + 21, mz + 1, LIT); W.set(mx + 1, b + 21, mz, LIT); W.sph(mx, b + 24.5, mz, 1.5, 0x2f8f6f); W.box(mx, b + 26, mz, mx, b + 28, mz, GOLD);
    for (let y = 4; y <= 12; y += 4) { W.set(mx, b + y, mz + 2, WIN_D); W.set(mx, b + y + 1, mz + 2, WIN_D); }
  }
  // ── Germany: little half-timbered village ──
  {
    const house = (hx, hz, wx, wz, h, roofc, faceX) => {
      pad(hx, hz, wx + 1, wz + 1, [0xc9bfae, 0xbfb5a3]);
      const TM = 0x4a3526, WH = [0xf3ecdc, 0xece4d2];
      W.box(hx - wx, b, hz - wz, hx + wx, b + h, hz + wz, WH);
      for (let y = 0; y <= h; y++) for (let x = -wx; x <= wx; x++) for (let z = -wz; z <= wz; z++) {
        const onX = Math.abs(x) === wx, onZ = Math.abs(z) === wz; if (!onX && !onZ) continue;
        const u = onZ ? x + wx : z + wz, timber = (onX && onZ) || y === 0 || y === h || y === Math.floor(h / 2) || (u % 4 === 0) || ((u + y) % 4 === 2 && y > Math.floor(h / 2) && (u % 4 === 1 || u % 4 === 3) && false);
        if (timber) W.set(hx + x, b + y, hz + z, TM); else if ((u % 4 === 2) && (y === 2 || y === Math.floor(h / 2) + 2)) W.set(hx + x, b + y, hz + z, hash3(hx + x, y, hz + z) < 0.6 ? LIT : 0x55627a);
        else if ((u + y) % 4 === 1 && y > 0 && y < h && u % 4 !== 2) W.set(hx + x, b + y, hz + z, hash3(u, y, hx) < 0.35 ? TM : WH[0]);
      }
      // steep gable roof (ridge along the longer axis)
      const rw = faceX ? wz : wx;
      for (let k = 0; k <= rw + 1; k++) { if (faceX) W.box(hx - wx - 1, b + h + 1 + k, hz - wz - 1 + k, hx + wx + 1, b + h + 1 + k, hz + wz + 1 - k, roofc); else W.box(hx - wx - 1 + k, b + h + 1 + k, hz - wz - 1, hx + wx + 1 - k, b + h + 1 + k, hz + wz + 1, roofc); }
      for (let k = 0; k <= rw; k++) { if (faceX) { for (const sx of [-wx, wx]) W.box(hx + sx, b + h + 1 + k, hz - wz + k, hx + sx, b + h + 1 + k, hz + wz - k, k % 2 ? TM : WH); } else { for (const sz of [-wz, wz]) W.box(hx - wx + k, b + h + 1 + k, hz + sz, hx + wx - k, b + h + 1 + k, hz + sz, k % 2 ? TM : WH); } }
    };
    house(cx + 27, cz - 6, 3, 2, 6, [0x9b4a34, 0x8f422e], true);
    house(cx + 26, cz + 3, 2, 3, 7, [0xb8603a, 0xab5633], false);
    house(cx + 20, cz + 11, 3, 2, 5, [0x8a3f33, 0x7e372c], true);
    // glockenspiel tower with copper spire
    const gx = cx + 21, gz = cz + 3; W.box(gx - 1, b, gz - 1, gx + 1, b + 11, gz + 1, [0xf3ecdc, 0xece4d2]); for (let y = 0; y <= 11; y += 3) W.box(gx - 1, b + y, gz - 1, gx + 1, b + y, gz + 1, 0x4a3526);
    W.set(gx - 1, b + 9, gz, E(0xfff3cf)); W.set(gx, b + 9, gz + 1, E(0xfff3cf)); W.cone(gx, gz, 2.4, 0.3, b + 12, b + 17, [0x3f9a84, 0x368b77]); W.box(gx, b + 18, gz, gx, b + 19, gz, GOLD);
  }
  // ── China: round temple with triple blue roof ──
  {
    const px = cx - 26, pz = cz + 2; pad(px, pz, 6, 6, [0xe6dfd2, 0xdcd4c5]);
    W.cyl(px, pz, 5.4, b, b, 0xf2efe6); W.cyl(px, pz, 4.2, b + 1, b + 1, 0xf2efe6);
    const BL = [0x2a4fa8, 0x25469a];
    for (let k = 0; k < 3; k++) { const y0 = b + 2 + k * 4, r = 3.4 - k * 0.5; W.cyl(px, pz, r, y0, y0 + 2, [0xc8322b, 0xbb2b25]); for (let q = 0; q < 8; q++) { const a = q * TAU / 8; W.set(Math.round(px + Math.cos(a) * r), y0 + 1, Math.round(pz + Math.sin(a) * r), q % 2 ? GOLD : 0x2e9c7c); } W.cone(px, pz, r + 2.1, r + 0.6, y0 + 3, y0 + 4, BL); }
    W.cone(px, pz, 2.6, 0.4, b + 15, b + 18, BL); W.box(px, b + 19, pz, px, b + 20, pz, GOLD);
  }
  // ── Italy: brick campanile ──
  {
    const px = cx - 18, pz = cz + 20; pad(px, pz, 3, 3, [0xd8cdb8, 0xcec2ac]);
    W.box(px - 1, b, pz - 1, px + 1, b + 17, pz + 1, [0xb5563f, 0xa94d38, 0xbf6048]);
    for (let y = 3; y <= 15; y += 4) { W.set(px, b + y, pz + 1, WIN_D); W.set(px + 1, b + y, pz, WIN_D); }
    W.box(px - 1, b + 18, pz - 1, px + 1, b + 21, pz + 1, 0xf3ecdc); for (const [ox, oz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) W.box(px + ox, b + 19, pz + oz, px + ox, b + 20, pz + oz, 0x2a2f45);
    W.box(px - 1, b + 22, pz - 1, px + 1, b + 23, pz + 1, [0xb5563f, 0xa94d38]); W.cone(px, pz, 2.1, 0.3, b + 24, b + 29, [0x3f9a84, 0x368b77]); W.set(px, b + 30, pz, GOLD);
  }
  // ── France: little iron lattice tower ──
  {
    const px = cx + 6, pz = cz + 26; pad(px, pz, 4, 4, [0xd8cdb8, 0xcec2ac]);
    const IR = [0x6b5847, 0x5f4d3e];
    for (let y = 0; y <= 18; y++) { const s = y < 5 ? 3 - y * 0.2 : y < 10 ? 2 - (y - 5) * 0.2 : y < 14 ? 1 : 0; const r = Math.round(s); if (r === 0) { W.set(px, b + y, pz, IR); continue; } for (const sx of [-r, r]) for (const sz of [-r, r]) W.set(px + sx, b + y, pz + sz, IR); if (y === 5 || y === 10 || y === 4) W.box(px - r, b + y, pz - r, px + r, b + y, pz + r, IR); if (y < 4 && y > 1) { W.set(px, b + 3, pz - r, IR); W.set(px, b + 3, pz + r, IR); W.set(px - r, b + 3, pz, IR); W.set(px + r, b + 3, pz, IR); } }
    W.set(px, b + 19, pz, E2(0xffe9a8));
  }
  // promenade lamps + flower planters + torches on a little island stage
  for (let k = 0; k < 14; k++) { const a = k * TAU / 14 + 0.2, x = Math.round(cx + Math.cos(a) * (R + 1.2)), z = Math.round(cz + Math.sin(a) * (R + 1.2)); if (ZN[mi(x, z)] === Z_PLAZA) lamp(x, z, 4, { post: 0x2b3a4a, pool: 3.5 }); }
  for (let k = 0; k < 28; k++) { const a = k * TAU / 28, x = Math.round(cx + Math.cos(a) * (R + 4.6)), z = Math.round(cz + Math.sin(a) * (R + 4.6)); if (ZN[mi(x, z)] === Z_PLAZA && k % 2) { W.set(x, b, z, FLOWERS[k % 5]); OCC[mi(x, z)] = 1; } }
  W.cyl(cx, cz, 2.4, -2, 1, [0xbfb6a6, 0xb3aa9a]); W.set(cx, 2, cz, 0x5a4a3a); W.set(cx, 3, cz, E2(0xffb347));
  for (const [ox, oz] of [[-2, 0], [2, 0], [0, 2], [0, -2]]) W.set(cx + ox, 2, cz + oz, E(0xffb347));
}
buildWorldShowcase();
