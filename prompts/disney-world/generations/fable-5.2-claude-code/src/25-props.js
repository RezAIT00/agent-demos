// ═════════ SMALL SHARED PROPS ═════════
const LAMPS = [];   // [x, y, z] of every lamp (for reference)
function tintTop(x, z, col, f) { if (!inMap(x, z)) return; const y = HT[mi(x, z)] - 1, v = W.get(x, y, z); if (!v || (v & (WATER | EMIS))) return; W.d[W.i(x, y, z)] = (mixc(v & 0xffffff, col, f) | (v & 0xff000000)); }
function warmPool(cx, cz, r, s = 0.45) { for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x - cx, z - cz); if (d <= r) tintTop(x, z, 0xffe6a8, s * (1 - d / r) ** 1.3); } }
function lamp(x, z, h = 4, o = {}) {
  const y = groundY(x, z); const post = o.post || 0x1f4a3a;
  W.box(x, y, z, x, y + h - 1, z, post); W.set(x, y + h, z, E2(o.col || 0xffd27a)); W.set(x, y + h + 1, z, post);
  if (o.arms) { W.set(x - 1, y + h - 1, z, post); W.set(x + 1, y + h - 1, z, post); W.set(x - 1, y + h, z, E2(o.col || 0xffd27a)); W.set(x + 1, y + h, z, E2(o.col || 0xffd27a)); }
  warmPool(x, z, o.pool || 4.5, o.s || 0.5); LAMPS.push([x, y + h, z]); OCC[mi(x, z)] = 1;
}
const FLOWERS = [0xff3b4e, 0xffd91a, 0xa64dff, 0xff7ab8, 0xffffff, 0xff8a1f, 0xd94dff];
function flower(x, z, c) { if (!inMap(x, z)) return; const i = mi(x, z); if (!INS[i] || ZN[i] === Z_WATER || OCC[i]) return; const y = HT[i]; if (W.get(x, y, z)) return; W.set(x, y, z, c === undefined ? FLOWERS[(hash2(x * 3, z * 5) * FLOWERS.length) | 0] : c); OCC[i] = 1; }
function flowerBed(cx, cz, rx, rz, pal, edge) {
  for (let z = Math.floor(cz - rz); z <= cz + rz; z++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const q = Math.hypot((x - cx) / rx, (z - cz) / rz); if (q > 1 || !inMap(x, z)) continue; const i = mi(x, z); if (!INS[i] || ZN[i] === Z_WATER || OCC[i] || ZN[i] === Z_RAIL) continue;
    const y = HT[i]; if (W.get(x, y, z)) continue;
    if (edge !== undefined && q > 0.78) { W.set(x, y, z, edge); } else W.set(x, y, z, pal[(Math.floor(q * 3.2) + (hash2(x, z) < 0.15 ? 1 : 0)) % pal.length]);
    OCC[i] = 1;
  }
}
// clipped topiary: 'ball', 'double', 'cone', 'spiral', 'cube'
const TOPI = [0x3fae49, 0x37a342, 0x49b852];
function topiary(x, z, kind = 'ball') {
  const y = groundY(x, z); OCC[mi(x, z)] = 1;
  if (kind === 'ball') { W.box(x, y, z, x, y + 1, z, 0x6b4a2f); W.sph(x, y + 3.2, z, 1.7, TOPI); }
  else if (kind === 'double') { W.box(x, y, z, x, y + 5, z, 0x6b4a2f); W.sph(x, y + 2.4, z, 1.7, TOPI); W.sph(x, y + 5.6, z, 1.25, TOPI); }
  else if (kind === 'cone') { W.cone(x, z, 1.9, 0.3, y, y + 5, TOPI); }
  else if (kind === 'spiral') { W.box(x, y, z, x, y + 6, z, 0x6b4a2f); for (let k = 0; k < 14; k++) { const a = k * 0.9, r = 1.6 * (1 - k / 16); W.set(Math.round(x + Math.cos(a) * r), y + 1 + Math.floor(k / 2), Math.round(z + Math.sin(a) * r), TOPI); W.set(Math.round(x + Math.cos(a + 0.5) * r), y + 1 + Math.floor(k / 2), Math.round(z + Math.sin(a + 0.5) * r), TOPI); } W.set(x, y + 7, z, TOPI); }
  else { W.box(x - 1, y, z - 1, x + 1, y + 2, z + 1, TOPI); }
}
function bench(x, z, alongX = true) { const y = groundY(x, z); if (alongX) { W.box(x - 1, y, z, x + 1, y, z, 0x8a5a34); } else W.box(x, y, z - 1, x, y, z + 1, 0x8a5a34); }
function flagpole(x, z, h, flagc) { const y = groundY(x, z); W.box(x, y, z, x, y + h, z, 0xf2f2f2); W.set(x, y + h + 1, z, GOLD); for (let k = 0; k < flagc.length; k++) for (let j = 0; j < flagc[k].length; j++) W.set(x + 1 + j, y + h - k, z, flagc[k][j]); }
