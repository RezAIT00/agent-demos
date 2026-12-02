// ---------------------------------------------------------------------------------------------
// ATLAS EXPORT: draws the realm map of a seed as one big picture (used by tools/atlas.js and the
// border sheet): every block column coloured by its realm's Lens and shaded by biome and height,
// borders drawn, realms named in the game's own alphabet, spawn marked, a legend of the twelve Lenses.
// ---------------------------------------------------------------------------------------------
G.makeAtlas = async function (o = {}) {
  const seed = (o.seed === undefined ? 1234 : o.seed) >>> 0, size = o.size || 4096, legendH = o.legendH || 380;
  const gen = PH.makeGen(seed, 0), R = gen.realms, sp = gen.findSpawn();
  const x0 = Math.round(sp.x - size / 2), z0 = Math.round(sp.z - size / 2);
  const lens = new Uint8Array(size * size), nids = new Int32Array(size * size), ids = new Int32Array(size * size), hs = new Int16Array(size * size), bio = new Uint8Array(size * size);
  const rows = 32, jobs = []; let done = 0;
  const t0 = performance.now();
  for (let z = 0; z < size; z += rows) jobs.push(new Promise((res) => G.pool.post({ type: 'rmap', seed, dim: 0, x0, z0: z0 + z, w: size, h: Math.min(rows, size - z) }, (m) => { const off = (m.z0 - z0) * size; lens.set(m.lens, off); nids.set(m.nids, off); ids.set(m.ids, off); hs.set(m.hs, off); bio.set(m.bio, off); done++; if (o.progress) o.progress(done / jobs.length); res(); })));
  await Promise.all(jobs);
  const genMs = performance.now() - t0;
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size + legendH; const c = cv.getContext('2d');
  const img = c.createImageData(size, size), d = img.data, lc = PH.LENS_COLORS.map(h => PH.hexRGB(h)), bc = PH.BIOMES.map(b => PH.hexRGB(b.grass));
  const groups = new Map();
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const i = z * size + x, L = lens[i], h = hs[i], col = lc[L], b = bc[bio[i]] || col;
    let k = 0.84; const h2 = x > 0 && z > 0 ? hs[i - size - 1] : h; k += Math.max(-0.3, Math.min(0.3, (h - h2) * 0.07));
    let r = col[0] * 0.8 + b[0] * 0.2, g = col[1] * 0.8 + b[1] * 0.2, bl = col[2] * 0.8 + b[2] * 0.2;
    if (h < 63) { const dep = Math.min(1, (63 - h) / 40); r = r * (0.55 - dep * 0.2) + 20; g = g * (0.6 - dep * 0.2) + 40; bl = bl * (0.8 - dep * 0.25) + 90; k = 1; } else k *= 0.8 + Math.min(0.32, (h - 63) / 280);
    const edge = (x + 1 < size && nids[i + 1] !== nids[i]) || (z + 1 < size && nids[i + size] !== nids[i]) || (x > 0 && nids[i - 1] !== nids[i]) || (z > 0 && nids[i - size] !== nids[i]);
    if (edge) k = 0.22;
    d[i * 4] = Math.min(255, r * k); d[i * 4 + 1] = Math.min(255, g * k); d[i * 4 + 2] = Math.min(255, bl * k); d[i * 4 + 3] = 255;
    let gr = groups.get(nids[i]); if (!gr) groups.set(nids[i], gr = { sx: 0, sz: 0, n: 0, lens: L, cnt: new Int32Array(12) }); gr.sx += x; gr.sz += z; gr.n++; gr.cnt[L]++;
  }
  c.putImageData(img, 0, 0);
  const names = new Map(); for (const k of R.allCells()) { const f = R.cellOfRealm(k); names.set(f.id, f.name); }
  // realm names in the game's stroke alphabet
  let labelled = 0; const lensRealms = new Array(12).fill(0).map(() => new Set());
  const placed = [], order = [...groups.entries()].sort((a, b) => b[1].n - a[1].n);
  for (const [id, gr] of order) {
    let bl = 0; for (let l = 1; l < 12; l++) if (gr.cnt[l] > gr.cnt[bl]) bl = l; gr.lens = bl;
    lensRealms[gr.lens].add(id); if (gr.n < 40000) continue;
    const nm = (names.get(id) || 'Realm').toUpperCase(), cx = gr.sx / gr.n, cz = gr.sz / gr.n; let s = Math.max(26, Math.min(64, Math.sqrt(gr.n) / 10)), ok = false, px = cx, pz = cz;
    for (let attempt = 0; attempt < 6 && !ok; attempt++) {
      const wdt = FONTS.measure(nm, s) + 16, hgt = s * 1.9;
      const shifts = [0, -1.5, 1.5, -3, 3]; for (const sh of shifts) { const tx = cx, tz = cz + sh * s * 1.3; if (tx - wdt / 2 < 4 || tx + wdt / 2 > size - 4 || tz - s < 4 || tz + hgt > size - 4) continue; if (placed.some(r => tx - wdt / 2 < r[2] && tx + wdt / 2 > r[0] && tz - s < r[3] && tz + hgt - s * 0.5 > r[1])) continue; placed.push([tx - wdt / 2, tz - s, tx + wdt / 2, tz + hgt - s * 0.5]); px = tx; pz = tz; ok = true; break; }
      if (!ok) s *= 0.78; if (s < 17) break;
    }
    if (!ok) continue;
    FONTS.draw(c, nm, px, pz, s, { align: 'center', color: 'rgba(8,8,16,0.88)', weight: s * 0.3 }); FONTS.draw(c, nm, px, pz, s, { align: 'center', color: '#ffffff', weight: s * 0.115 });
    FONTS.draw(c, PH.LENS_NAMES[gr.lens], px, pz + s * 0.95, s * 0.5, { align: 'center', color: 'rgba(8,8,16,0.88)', weight: s * 0.17 }); FONTS.draw(c, PH.LENS_NAMES[gr.lens], px, pz + s * 0.95, s * 0.5, { align: 'center', color: '#ffe9a6', weight: s * 0.07 }); labelled++;
  }
  // spawn
  const sx = sp.x - x0, sz = sp.z - z0;
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 7; c.beginPath(); c.arc(sx, sz, 30, 0, 6.283); c.stroke(); c.fill(); c.fillStyle = '#e0243c'; c.beginPath(); c.arc(sx, sz, 14, 0, 6.283); c.fill();
  FONTS.draw(c, 'SPAWN', sx, sz - 46, 36, { align: 'center', color: '#000', weight: 11 }); FONTS.draw(c, 'SPAWN', sx, sz - 46, 36, { align: 'center', color: '#fff', weight: 4 });
  // legend strip
  c.fillStyle = '#10111c'; c.fillRect(0, size, size, legendH);
  FONTS.draw(c, 'REALM ATLAS', 60, size + 74, 54, { color: '#fff0bf', weight: 8 });
  FONTS.draw(c, 'SEED ' + seed + ' - ' + size + ' X ' + size + ' BLOCKS AROUND SPAWN - ONE PIXEL IS ONE BLOCK - BORDERS DRAWN DARK - BIOMES AND HEIGHT SHADE EACH REALM', 60, size + 128, 24, { color: '#b8b8d0', weight: 3 });
  for (let i = 0; i < 12; i++) {
    const col = i % 6, row = Math.floor(i / 6), px = 60 + col * 660, py = size + 190 + row * 80;
    c.fillStyle = PH.LENS_COLORS[i]; c.fillRect(px, py - 34, 54, 54); c.strokeStyle = '#000'; c.lineWidth = 4; c.strokeRect(px, py - 34, 54, 54);
    FONTS.draw(c, PH.LENS_NAMES[i].toUpperCase(), px + 72, py, 30, { color: '#ffffff', weight: 4.2 });
    FONTS.draw(c, lensRealms[i].size + (lensRealms[i].size === 1 ? ' REALM' : ' REALMS') + ' ON THIS MAP', px + 72, py + 28, 17, { color: '#9a9ab8', weight: 2.2 });
  }
  const scaleX = 60; c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.moveTo(scaleX, size - 60); c.lineTo(scaleX + 500, size - 60); c.stroke();
  FONTS.draw(c, '500 BLOCKS', scaleX + 250, size - 84, 30, { align: 'center', color: '#000', weight: 9 }); FONTS.draw(c, '500 BLOCKS', scaleX + 250, size - 84, 30, { align: 'center', color: '#fff', weight: 3.4 });
  const stats = { genMs: Math.round(genMs), labelled, realms: groups.size, perLens: lensRealms.map(s => s.size), x0, z0, spawn: sp };
  G._atlasCanvas = cv;
  return stats;
};
G.atlasData = function () { return G._atlasCanvas.toDataURL('image/png'); };

// ---------------------------------------------------------------------------------------------
// BORDER SHEET: one close-up for every pair of Lenses that meet on the map, showing the block mosaic
// and the shimmer along the line, labelled with both Lenses and both realm names.
// ---------------------------------------------------------------------------------------------
G.makeBorderSheet = async function (sites, o = {}) {
  const seed = o.seed === undefined ? 1234 : o.seed, tw = o.tw || 640, th = o.th || 360, cols = o.cols || 6, rows = Math.ceil(sites.length / cols);
  const cv = document.createElement('canvas'); cv.width = tw * cols; cv.height = th * rows + 110; const c = cv.getContext('2d');
  c.fillStyle = '#0b0c14'; c.fillRect(0, 0, cv.width, cv.height);
  FONTS.draw(c, 'BORDER MATRIX', 28, 62, 44, { color: '#fff0bf', weight: 6.5 });
  FONTS.draw(c, 'EVERY PAIR OF LENSES THAT MEET ON THE SEED ' + seed + ' MAP - THE RAGGED BAND OF WHOLE BLOCKS AND THE PRISMATIC SEAM ALONG THE LINE', 28, 94, 18, { color: '#b8b8d0', weight: 2.4 });
  G.settings.unify = false; G.settings.shimmer = 1;
  const keep = G.viewing;
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i], yaw = Math.atan2(-s.nx, -s.nz);
    await G.view({ seed, x: s.x - s.nx * 11, z: s.z - s.nz * 11, above: s.wet ? 34 : 27, yaw, pitch: -0.92, w: tw, h: th, rd: 7, dayTime: 0.32, fov: 68, eval: 'G.RR.debugID = false; return 1;' });
    const col = i % cols, row = Math.floor(i / cols), x0 = col * tw, y0 = 110 + row * th;
    c.drawImage(GFX.r.domElement, x0, y0, tw, th);
    c.strokeStyle = '#0b0c14'; c.lineWidth = 3; c.strokeRect(x0, y0, tw, th);
    // label plate
    c.fillStyle = 'rgba(8,8,16,0.72)'; c.fillRect(x0 + 10, y0 + 10, 330, 62);
    c.fillStyle = PH.LENS_COLORS[s.a]; c.fillRect(x0 + 18, y0 + 18, 14, 14); c.fillStyle = PH.LENS_COLORS[s.b]; c.fillRect(x0 + 18, y0 + 46, 14, 14);
    FONTS.draw(c, PH.LENS_NAMES[s.a].toUpperCase(), x0 + 42, y0 + 32, 17, { color: '#ffffff', weight: 2.4 }); FONTS.draw(c, PH.LENS_NAMES[s.b].toUpperCase(), x0 + 42, y0 + 60, 17, { color: '#ffffff', weight: 2.4 });
    FONTS.draw(c, s.an.toUpperCase() + ' | ' + s.bn.toUpperCase(), x0 + 12, y0 + th - 12, 11, { color: '#ffffff', weight: 1.6 });
    if (o.progress) o.progress(i + 1, sites.length);
  }
  G._borderSheet = cv; return { tiles: sites.length, w: cv.width, h: cv.height };
};
G.borderSheetData = function () { return G._borderSheet.toDataURL('image/png'); };
