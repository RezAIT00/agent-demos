// ---------------------------------------------------------------------------------------------
// REALMS: the world is made of regions, each permanently drawn in its own Lens. This module is
// pure and seeded (a function of seed and position only), so the main thread and every worker
// agree on it. It decides, for every block column, which Lens it belongs to:
//   1. big jittered-grid cells (about 640 blocks across) each hold one Lens, chosen from the
//      landscape at the cell's centre (a pairing table, written below with the reasons);
//   2. every column belongs to the cell that minimises  distance + a climate/biome pull, so cell
//      borders are drawn towards biome borders instead of being straight Voronoi lines;
//   3. near a border a band 9-15 blocks wide is a mosaic: each block picks one side by clumpy,
//      seeded noise, so the border is a ragged patchwork of whole blocks;
//   4. below a seeded depth (about y 8) the world is the Neon Deep; caves otherwise inherit the
//      realm of the column above them.
// ---------------------------------------------------------------------------------------------
(function () {
  'use strict';
  const BI = PH.BI;
  const LENS_IDS = ['photoreal', 'classic', 'neon', 'anime', 'clay', 'watercolor', 'woodblock', 'blueprint', 'paper', 'console', 'handheld', 'ascii'];
  const LI = {}; LENS_IDS.forEach((id, i) => { LI[id] = i; });
  PH.LENS_IDS = LENS_IDS; PH.LENS_INDEX = LI;
  PH.LENS_NAMES = ['Photoreal', 'Classic Pixel', 'Neon Grid', 'Anime Cel', 'Claymation', 'Watercolor', 'Woodblock', 'Blueprint', 'Papercraft', 'Late-90s Console', 'Four-Shade Handheld', 'ASCII Terminal'];
  PH.LENS_COLORS = ['#4f9d58', '#86c63f', '#c62bff', '#ff7e2e', '#d2704b', '#6db9ea', '#cf3f2a', '#2f6dff', '#f1d8a0', '#8e6ddc', '#97a97e', '#2bff80'];
  const NEON = LI.neon;

  // ---- landscape families: related biomes that share a realm ---------------------------------
  const FAM = ['home', 'meadow', 'forest', 'dark', 'taiga', 'snow', 'peak', 'dune', 'mesa', 'savanna', 'jungle', 'cherry', 'warmsea', 'coldsea', 'deepsea'];
  const FI = {}; FAM.forEach((f, i) => { FI[f] = i; });
  const FAM_OF = new Int8Array(64).fill(-1); // biome id -> family (-1: river and beach are neutral, they never pull a border)
  const setFam = (names, f) => { for (const n of names) FAM_OF[BI[n]] = FI[f]; };
  setFam(['plains'], 'home'); setFam(['flower_meadow'], 'meadow'); setFam(['oak_forest', 'birch_forest'], 'forest'); setFam(['gloamwood'], 'dark');
  setFam(['redwood_taiga'], 'taiga'); setFam(['snowy_tundra', 'ice_fields'], 'snow'); setFam(['alpine_peaks'], 'peak'); setFam(['desert'], 'dune');
  setFam(['badlands'], 'mesa'); setFam(['savanna'], 'savanna'); setFam(['jungle', 'mangrove_swamp'], 'jungle'); setFam(['cherry_hills'], 'cherry');
  setFam(['warm_ocean'], 'warmsea'); setFam(['cold_ocean'], 'coldsea'); setFam(['deep_ocean'], 'deepsea');

  // The pairing table. weight 1 is the best fit; the reason is quoted in NOTES.md.
  const PAIRING = {
    home: { w: { classic: 1, console: 0.35, anime: 0.3 }, why: 'plains around spawn: the readable, 16-texel world a player starts in' },
    meadow: { w: { watercolor: 1, anime: 0.4, paper: 0.25 }, why: 'flower meadows are colour that bleeds: pigment on wet paper' },
    forest: { w: { photoreal: 0.95, console: 0.5, clay: 0.3 }, why: 'old forests reward soft light, depth and moss: the photographic lens' },
    dark: { w: { neon: 0.85, photoreal: 0.55, ascii: 0.4 }, why: 'the Gloamwood is a dark place; Neon lets it glow from within' },
    taiga: { w: { console: 0.75, photoreal: 0.8, woodblock: 0.4 }, why: 'fog-bound pines read well through short draw distance and vertex wobble' },
    snow: { w: { handheld: 0.9, woodblock: 0.45, blueprint: 0.3 }, why: 'white fields collapse gracefully into four shades of an LCD' },
    peak: { w: { photoreal: 1, handheld: 0.35, blueprint: 0.3 }, why: 'alpine peaks are about scale, haze and light: Photoreal again' },
    dune: { w: { clay: 1, ascii: 0.5, paper: 0.3 }, why: 'dunes are soft, hand-shaped heaps: clay with thumbprints' },
    mesa: { w: { blueprint: 1, clay: 0.6, woodblock: 0.3 }, why: 'terraced mesa canyons already look like survey contours' },
    savanna: { w: { anime: 0.95, clay: 0.45, watercolor: 0.3 }, why: 'golden grass and a huge sky suit cel colour and bold outlines' },
    jungle: { w: { paper: 1, neon: 0.3, watercolor: 0.3 }, why: 'layered leaves become layered cut paper: the Paper Canopy' },
    cherry: { w: { woodblock: 1, anime: 0.45, watercolor: 0.4 }, why: 'blossom hills are the classic subject of a carved ink print' },
    warmsea: { w: { neon: 0.7, anime: 0.6, watercolor: 0.5 }, why: 'coral reefs glow; neon edges suit them' },
    coldsea: { w: { woodblock: 0.9, handheld: 0.4, blueprint: 0.3 }, why: 'stormy grey coasts are a woodblock wave and a rolling swell' },
    deepsea: { w: { ascii: 0.8, blueprint: 0.5, handheld: 0.4 }, why: 'open deep water is mostly empty: sparse glyph rain suits it' },
  };
  PH.REALM_PAIRING = PAIRING;
  const AFF = FAM.map(f => { const a = new Float32Array(12); for (const k in PAIRING[f].w) a[LI[k]] = PAIRING[f].w[k]; return a; });
  // the Cinder Deep: four caverns, four moods
  const CINDER_AFF = {
    [BI.ash_plains]: { woodblock: 1, handheld: 0.5, ascii: 0.4 }, [BI.basalt_forest]: { blueprint: 0.9, ascii: 0.7, paper: 0.3 },
    [BI.fungus_forest]: { neon: 1, watercolor: 0.5, anime: 0.4 }, [BI.lava_sea]: { clay: 1, anime: 0.6, woodblock: 0.5 },
  };

  // ---- names -----------------------------------------------------------------------------------
  const PRE = [
    ['Lumen', 'Silverleaf', 'Dewlight', 'Verity', 'Old Growth'], ['Pixel', 'Sprite', 'Tilework', 'Brickgreen', 'Blockbound'],
    ['Neon', 'Glowvein', 'Afterglow', 'Voltage', 'Lumina'], ['Celshade', 'Brightline', 'Goldenhour', 'Sunlit', 'Skyline'],
    ['Kiln', 'Thumbprint', 'Claypot', 'Terracast', 'Slipglaze'], ['Washbloom', 'Pigment', 'Rainwash', 'Pastel', 'Seepwash'],
    ['Ink', 'Inkwater', 'Brushstroke', 'Carved', 'Grain'], ['Drafted', 'Survey', 'Cyanotype', 'Plotted', 'Gridded'],
    ['Paper', 'Folded', 'Origami', 'Creased', 'Cardstock'], ['Polygon', 'Hazefog', 'Wobble', 'Lowpoly', 'Mipmap'],
    ['Pocket', 'Fourtone', 'Mossgrey', 'Dotmatrix', 'Backlit'], ['Glyph', 'Terminal', 'Cursor', 'Byteline', 'Punchcard'],
  ];
  const NOUN = {
    home: ['Meadows', 'Commons', 'Downs', 'Greens'], meadow: ['Meadow', 'Bloomfields', 'Leas', 'Fields'], forest: ['Wood', 'Weald', 'Grove', 'Timber'],
    dark: ['Gloam', 'Hollow', 'Thicket', 'Shade'], taiga: ['Pines', 'Needlewood', 'Highwood', 'Taiga'], snow: ['Tundra', 'Drifts', 'Snowfield', 'Whiteout'],
    peak: ['Peaks', 'Crown', 'Heights', 'Summits'], dune: ['Dunes', 'Sands', 'Wastes', 'Reach'], mesa: ['Canyons', 'Mesas', 'Terraces', 'Gorge'],
    savanna: ['Savanna', 'Veldt', 'Grassland', 'Plains'], jungle: ['Canopy', 'Tangle', 'Jungle', 'Deepwood'], cherry: ['Blossom Hills', 'Orchard Hills', 'Petal Terraces', 'Bloomridge'],
    warmsea: ['Reef', 'Lagoon', 'Shallows', 'Coral Sea'], coldsea: ['Coast', 'Strand', 'Shore', 'Gale Coast'], deepsea: ['Deeps', 'Abyss', 'Open Sea', 'Trench'],
    ash_plains: ['Ashlands', 'Cinderfield', 'Embers', 'Soot Plains'], basalt_forest: ['Pillars', 'Basalt Reach', 'Columns', 'Black Stacks'],
    fungus_forest: ['Sporewood', 'Glowcap Wood', 'Mycelia', 'Fungal Deep'], lava_sea: ['Magma Sea', 'Molten Shore', 'Slag Sea', 'Lava Reach'],
  };
  function realmName(lens, fam, h) {
    const pre = PRE[lens][h % 5], nouns = NOUN[fam], noun = nouns[(h >>> 7) % nouns.length], v = (h >>> 13) % 3;
    if (v === 0) return 'The ' + pre + ' ' + noun;
    if (v === 1) return pre + ' ' + noun;
    return 'The ' + noun + ' of ' + pre;
  }
  PH.realmName = realmName;

  // ---- noise ------------------------------------------------------------------------------------
  const sm = (t) => t * t * (3 - 2 * t);
  function vn2(seed, x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), fx = sm(x - xi), fz = sm(z - zi);
    const a = PH.hashF(seed, xi, 0, zi), b = PH.hashF(seed, xi + 1, 0, zi), c = PH.hashF(seed, xi, 0, zi + 1), d = PH.hashF(seed, xi + 1, 0, zi + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }
  function vn3(seed, x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi);
    const h = (i, j, k) => PH.hashF(seed, xi + i, yi + j, zi + k);
    const x00 = h(0, 0, 0) + (h(1, 0, 0) - h(0, 0, 0)) * fx, x10 = h(0, 1, 0) + (h(1, 1, 0) - h(0, 1, 0)) * fx;
    const x01 = h(0, 0, 1) + (h(1, 0, 1) - h(0, 0, 1)) * fx, x11 = h(0, 1, 1) + (h(1, 1, 1) - h(0, 1, 1)) * fx;
    const y0 = x00 + (x10 - x00) * fy, y1 = x01 + (x11 - x01) * fy;
    return y0 + (y1 - y0) * fz;
  }
  PH.vn2 = vn2; PH.vn3 = vn3;

  const DEEP_ID = 0xdee9;
  PH.DEEP_ID = DEEP_ID;

  // ===============================================================================================
  PH.makeRealms = function (gen, seed, dim) {
    seed = seed >>> 0;
    const S1 = (seed ^ 0xb04de2) >>> 0, S2 = (seed ^ 0x51a7c3) >>> 0, S3 = (seed ^ 0x77d2e1) >>> 0, S4 = (seed ^ 0x3c9b5f) >>> 0, S5 = (seed ^ 0x9e3779) >>> 0;
    const R = { dim, seed, reg: new Map() };
    const register = (id, name, lens, extra) => { if (!R.reg.has(id)) R.reg.set(id, Object.assign({ id, name, lens }, extra || {})); return id; };

    // ---- mosaic helpers (shared by all dimensions) ----
    const clump2 = (x, z) => 0.58 * vn2(S2, x / 2.4, z / 2.4) + 0.42 * PH.hashF(S3, x, 0, z);
    const clump3 = (x, y, z) => 0.58 * vn3(S4, x / 2.4, y / 2.4, z / 2.4) + 0.42 * PH.hashF(S5, x, y, z);
    const halfBand = (x, z) => 4.5 + 3 * vn2(S1, x / 70 + 7, z / 70 - 3);
    // the seeded depth at which the Neon Deep begins, and the per-block test inside its mosaic band
    const deepY = (x, z) => Math.round(8 + 6 * vn2(S4, x / 110, z / 110));
    R.deepY = deepY;
    R.isDeep = (x, y, z) => { if (dim !== 0) return false; const d = deepY(x, z); if (y < d - 4) return true; if (y >= d + 4) return false; return (d - y) > 4 * (2 * clump3(x, y, z) - 1); };

    if (dim === 2) return palePart(R, gen, seed, { clump2, halfBand, register });

    // ---- the grid of cells (overworld and Cinder Deep) ----
    const SP = dim === 0 ? 640 : 440, MU = 0.22;
    const famOfBiome = dim === 0 ? (b) => FAM_OF[b] : (b) => b;
    const cells = new Map();
    const colQ = dim === 0
      ? (x, z) => { const c = gen.column2D(x, z); return { T: c.T, H: c.H, C: Math.max(-0.7, Math.min(0.7, c.C)), M: c.mtn, fam: FAM_OF[c.biome] }; }
      : (x, z) => { const f = gen.cinderFields(x, z); return { T: f[0], H: f[1], C: 0, M: 0, fam: gen.biomeAt(x, z) }; };
    function makeCell(ix, iz) {
      const key = ix + ',' + iz, got = cells.get(key); if (got) return got;
      const cx = (ix + 0.12 + 0.76 * PH.hashF(S1, ix, 1, iz)) * SP, cz = (iz + 0.12 + 0.76 * PH.hashF(S1, ix, 2, iz)) * SP;
      const rad = dim === 0 ? 95 : 70, pts = [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]];
      const q = { T: 0, H: 0, C: 0, M: 0 }, votes = new Map(), bvotes = new Map();
      for (const [dx, dz] of pts) {
        const s = colQ(Math.round(cx + dx), Math.round(cz + dz));
        q.T += s.T / 5; q.H += s.H / 5; q.C += s.C / 5; q.M += s.M / 5;
        if (s.fam >= 0) votes.set(s.fam, (votes.get(s.fam) || 0) + 1);
        const b = gen.biomeAt(Math.round(cx + dx), Math.round(cz + dz)); bvotes.set(b, (bvotes.get(b) || 0) + 1);
      }
      let fam = -1, best = -1; for (const [f, n] of votes) if (n > best || (n === best && f < fam)) { best = n; fam = f; }
      if (fam < 0) fam = dim === 0 ? FI.home : gen.biomeAt(Math.round(cx), Math.round(cz));
      let bio = -1; best = -1; for (const [b, n] of bvotes) if (n > best || (n === best && b < bio)) { best = n; bio = b; }
      // the plain hash is point-symmetric (cell (1,5) and cell (-1,-5) shared an id), so the offsets in `id` keep every realm's id its own
      const cell = { key, ix, iz, x: cx, z: cz, q, fam, famName: dim === 0 ? FAM[fam] : PH.BIOMES[fam].name, biome: bio, lens: -1, pri: PH.hashF(S5, ix, 9, iz), id: (PH.hashI(S1, ix, 77, iz) ^ Math.imul((ix + 40000) | 0, 0x9e3779b1) ^ Math.imul((iz + 70000) | 0, 0x85ebca6b)) & 0xfffffff, hero: false, name: '' };
      cells.set(key, cell);
      return cell;
    }
    R.cell = makeCell;
    const affinity = (cell, noise) => {
      const a = new Float32Array(12);
      if (dim === 0) a.set(AFF[cell.fam]); else { const t = CINDER_AFF[cell.fam]; for (const k in t) a[LI[k]] = t[k]; }
      for (let l = 0; l < 12; l++) a[l] += noise * PH.hashF(S2, cell.ix * 31 + l, 5, cell.iz * 17 + l * 3);
      return a;
    };
    const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    // two cells may touch when no third cell is clearly nearer to their midpoint (generous: borders are drawn by climate as well)
    let adjCache = new Map();
    function neighbours(c) {
      let n = adjCache.get(c.key); if (n) return n;
      n = [];
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        if (!dx && !dz) continue;
        const o = makeCell(c.ix + dx, c.iz + dz), d = near(c, o);
        if (d > 1.7 * SP) continue;
        const mx = (c.x + o.x) / 2, mz = (c.z + o.z) / 2, dm = d / 2;
        let blocked = false;
        for (let jz = -2; jz <= 2 && !blocked; jz++) for (let jx = -2; jx <= 2; jx++) {
          const k = makeCell(c.ix + jx, c.iz + jz);
          if (k === c || k === o) continue;
          if (Math.hypot(k.x - mx, k.z - mz) < dm - MU * SP * 0.55) { blocked = true; break; }
        }
        if (!blocked) n.push(o);
      }
      const sm2 = sampled.get(c.key); if (sm2) for (const o of sm2) if (!n.includes(o)) n.push(o);
      adjCache.set(c.key, n);
      return n;
    }
    // exact-ish adjacency: sample who owns the ground on a lattice and note every pair that meets
    const sampled = new Map();
    const link = (a, b) => { if (a === b) return; let s1 = sampled.get(a.key); if (!s1) sampled.set(a.key, s1 = new Set()); s1.add(b); let s2 = sampled.get(b.key); if (!s2) sampled.set(b.key, s2 = new Set()); s2.add(a); };
    function buildAdjacency(sx, sz, radius, step) {
      const n = Math.floor(2 * radius / step) + 1; let prev = null;
      for (let j = 0; j < n; j++) {
        const row = new Array(n);
        for (let i = 0; i < n; i++) {
          const x = Math.round(sx - radius + i * step), z = Math.round(sz - radius + j * step);
          const o = ownerAt(x, z), a = o.a;
          if (o.db - o.da < 0.3) link(a, o.b);
          row[i] = a;
          if (i > 0) link(row[i - 1], a);
          if (prev) { link(prev[i], a); if (i > 0) { const q = [prev[i - 1], prev[i], row[i - 1], a]; for (let u = 0; u < 4; u++) for (let v = u + 1; v < 4; v++) link(q[u], q[v]); } }
        }
        prev = row;
      }
      adjCache = new Map();
    }
    function pick(cell, forbidden, aff) {
      let bl = -1, bv = -1e9;
      for (let l = 0; l < 12; l++) { if (forbidden.has(l)) continue; if (aff[l] > bv) { bv = aff[l]; bl = l; } }
      return bl;
    }
    // ---- the hero set around spawn: every Lens appears at least once, no two neighbours match ----
    let heroDone = false, heroSpawn = { x: 0, z: 0 };
    const HERO_R = 3400;
    function ensureHero() {
      if (heroDone) return; heroDone = true;
      if (dim === 0) { const sp = gen.findSpawn(); heroSpawn = { x: sp.x, z: sp.z }; }
      else heroSpawn = { x: 0, z: 0 };
      buildAdjacency(heroSpawn.x, heroSpawn.z, dim === 0 ? 3000 : 1800, dim === 0 ? 40 : 30);
      const list = [];
      const ix0 = Math.floor((heroSpawn.x - HERO_R) / SP) - 1, ix1 = Math.floor((heroSpawn.x + HERO_R) / SP) + 1, iz0 = Math.floor((heroSpawn.z - HERO_R) / SP) - 1, iz1 = Math.floor((heroSpawn.z + HERO_R) / SP) + 1;
      for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) { const c = makeCell(ix, iz); if (Math.hypot(c.x - heroSpawn.x, c.z - heroSpawn.z) <= HERO_R + SP) list.push(c); }
      let home = list[0]; for (const c of list) if (near(c, heroSpawn) < near(home, heroSpawn)) home = c;
      for (let attempt = 0; attempt < 40; attempt++) {
        const noise = 0.05 + attempt * 0.04;
        for (const c of list) { c.lens = -1; c.hero = true; c.aff = affinity(c, noise); }
        const usedBy = new Array(12).fill(0);
        if (dim === 0) { home.lens = LI.classic; usedBy[LI.classic]++; }
        const free = () => list.filter(c => c.lens < 0);
        if (dim === 0) {
          // phase 1: give every Lens a home, hardest-to-place first (those with the lowest best affinity)
          const order = [...Array(12).keys()].filter(l => l !== LI.classic).map(l => ({ l, best: Math.max(...list.map(c => c.aff[l])) })).sort((a, b) => a.best - b.best || a.l - b.l);
          for (const { l } of order) {
            let bc = null, bv = -1;
            for (const c of free()) { if (near(c, heroSpawn) > 1750 || neighbours(c).some(o => o.lens === l)) continue; const v = c.aff[l] - 0.0001 * near(c, heroSpawn) / SP; if (v > bv) { bv = v; bc = c; } }
            if (bc) { bc.lens = l; usedBy[l]++; }
          }
        }
        // phase 2: everyone else takes the best lens none of their neighbours wears
        const rest = free().sort((a, b) => Math.max(...b.aff) - Math.max(...a.aff) || a.ix - b.ix || a.iz - b.iz);
        for (const c of rest) { const f = new Set(neighbours(c).filter(o => o.lens >= 0).map(o => o.lens)); let l = pick(c, f, c.aff); if (l < 0) l = pick(c, new Set(), c.aff); c.lens = l; usedBy[l]++; }
        // phase 3: repair clashes, never removing the last holder of a lens
        for (let pass = 0; pass < 12; pass++) {
          let clash = 0;
          for (const c of list) {
            if (c === home && dim === 0) continue;
            const nb = neighbours(c);
            if (!nb.some(o => o.lens === c.lens)) continue;
            clash++;
            if (usedBy[c.lens] <= 1 && dim === 0) continue;
            const f = new Set(nb.map(o => o.lens)); const l = pick(c, f, c.aff);
            if (l >= 0) { usedBy[c.lens]--; c.lens = l; usedBy[l]++; }
          }
          if (!clash) break;
        }
        let ok = true; for (const c of list) if (neighbours(c).some(o => o.lens === c.lens)) ok = false;
        if (dim === 0) for (let l = 0; l < 12; l++) if (!usedBy[l]) ok = false;
        if (ok) break;
      }
      R.hero = { spawn: heroSpawn, home, cells: list };
    }
    R.ensureHero = ensureHero;
    // outside the hero set: highest priority first, each cell avoids the lenses its settled neighbours wear
    function lensOf(cell, depth) {
      if (cell.lens >= 0) return cell.lens;
      ensureHero();
      if (cell.lens >= 0) return cell.lens;
      if ((depth || 0) > 14) { cell.lens = pick(cell, new Set(), affinity(cell, 0.1)); return cell.lens; }
      const nb = neighbours(cell), f = new Set();
      for (const o of nb) if (o.lens >= 0) f.add(o.lens); else if (o.pri > cell.pri) f.add(lensOf(o, (depth || 0) + 1));
      cell.lens = pick(cell, f, affinity(cell, 0.1));
      return cell.lens;
    }
    function finish(cell) { if (!cell.named) { lensOf(cell); cell.name = realmName(cell.lens, dim === 0 ? FAM[cell.fam] : PH.BIOMES[cell.fam].name, PH.hashI(S5, cell.ix, 3, cell.iz)); if (dim !== 0) cell.name = cell.name; cell.named = true; register(cell.id, cell.name, cell.lens, { x: cell.x, z: cell.z, fam: cell.famName, biome: cell.biome }); } return cell; }
    R.cellOfRealm = finish;

    // ---- column ownership ----
    const scratch = { a: null, b: null, s: 99 };
    function penalty(cell, q) {
      let m = Math.abs(q.T - cell.q.T) + Math.abs(q.H - cell.q.H) + 1.2 * Math.abs(q.C - cell.q.C) + Math.abs(q.M - cell.q.M);
      let p = 0.22 * m + (q.fam >= 0 && q.fam !== cell.fam ? 0.3 : 0);
      return p > MU ? MU : p;
    }
    // a gentle domain warp, so cell edges wander like coastlines instead of running straight
    const warpX = (x, z) => x + 62 * (vn2(S1, x / 190 + 3.1, z / 190 - 1.7) - 0.5) * 2 + 20 * (vn2(S2, x / 61, z / 61 + 9) - 0.5) * 2;
    const warpZ = (x, z) => z + 62 * (vn2(S3, x / 190 - 8.3, z / 190 + 4.4) - 0.5) * 2 + 20 * (vn2(S4, x / 61 + 5, z / 61) - 0.5) * 2;
    function ownerAt(x0, z0) {
      const x = warpX(x0, z0), z = warpZ(x0, z0), gx = Math.floor(x / SP), gz = Math.floor(z / SP), q = colQ(x0, z0);
      let a = null, da = 1e9, b = null, db = 1e9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const c = makeCell(gx + i, gz + j), d = Math.hypot(x - c.x, z - c.z) / SP + penalty(c, q);
        if (d < da) { b = a; db = da; a = c; da = d; } else if (d < db) { b = c; db = d; }
      }
      scratch.a = a; scratch.b = b; scratch.da = da; scratch.db = db; scratch.q = q;
      return scratch;
    }
    // chosen cell for a column, with the block mosaic applied; sets R.lastS to the distance (blocks) to the nominal border
    function resolve(x, z) {
      const o = ownerAt(x, z), a = o.a, b = o.b; let delta = o.db - o.da;
      let s = 60;
      if (delta < 0.3) {
        const qx = colQ(x + 4, z), qz = colQ(x, z + 4);
        const dd = (px, pz, q) => { const wx = warpX(px, pz), wz = warpZ(px, pz); return (Math.hypot(wx - b.x, wz - b.z) / SP + penalty(b, q)) - (Math.hypot(wx - a.x, wz - a.z) / SP + penalty(a, q)); };
        const d0 = dd(x, z, o.q), gx = (dd(x + 4, z, qx) - d0) / 4, gz = (dd(x, z + 4, qz) - d0) / 4;
        const g = Math.max(Math.hypot(gx, gz), 1 / (2.4 * SP));
        s = delta / g;
      }
      R.lastS = s;
      let chosen = a;
      if (s < 7.6 && lensOf(a) !== lensOf(b)) { const w = halfBand(x, z); if (s < w && s < w * (2 * clump2(x, z) - 1)) chosen = b; }
      return chosen;
    }
    R.resolve = resolve;
    R.nominalCell = (x, z) => { const o = ownerAt(x, z); return finish(o.a); };
    R.lensAt = (x, z) => lensOf(resolve(Math.floor(x), Math.floor(z)));
    R.cellAt = (x, z) => finish(resolve(Math.floor(x), Math.floor(z)));
    R.lensAtBlock = (x, y, z) => (dim === 0 && R.isDeep(Math.floor(x), Math.floor(y), Math.floor(z))) ? NEON : R.lensAt(x, z);
    R.infoAt = (x, y, z) => {
      x = Math.floor(x); z = Math.floor(z);
      if (dim === 0 && y !== undefined && R.isDeep(x, Math.floor(y), z)) { register(DEEP_ID, 'The Neon Deep', NEON, { deep: true }); return { id: DEEP_ID, lens: NEON, name: 'The Neon Deep', deep: true }; }
      const c = finish(resolve(x, z)); return { id: c.id, lens: c.lens, name: c.name, cell: c, deep: false };
    };
    // one chunk column: lens per column (surface), and the Neon Deep depth per column
    // bytes 0-255 lens per column, 256-511 the Neon Deep depth (+64, 0 = none), 512-767 ground height code ((y+64) * 0.75)
    R.column = (cx, cz) => {
      const out = new Uint8Array(768), x0 = cx * 16, z0 = cz * 16;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const i = z * 16 + x; out[i] = R.lensAt(x0 + x, z0 + z); out[256 + i] = dim === 0 ? deepY(x0 + x, z0 + z) + 64 : 0; out[512 + i] = Math.max(0, Math.min(255, Math.round((gen.heightAt(x0 + x, z0 + z) + 64) * 0.75))); }
      return out;
    };
    // the realm map as data: lens at every `step` blocks over a window, plus a stable hash of it
    R.mapHash = (x0, z0, size, step) => {
      let h = 0x811c9dc5;
      for (let z = z0; z < z0 + size; z += step) for (let x = x0; x < x0 + size; x += step) h = Math.imul(h ^ (R.lensAt(x, z) + 1), 0x01000193);
      return (h >>> 0).toString(16);
    };
    R.heroInfo = () => { ensureHero(); const h = R.hero; const within = {}; for (const c of h.cells) if (near(c, h.spawn) <= 2000) { within[LENS_IDS[lensOf(c)]] = (within[LENS_IDS[lensOf(c)]] || 0) + 1; } return { spawn: h.spawn, home: { x: h.home.x, z: h.home.z }, within2000: within, cells: h.cells.length }; };
    R.allCells = () => { ensureHero(); return R.hero.cells; };
    R.SP = SP;
    return R;
  };

  // ===============================================================================================
  // THE PALE REACH: six wedges around the Sovereign's isle, one per Lantern Spire, and a heart.
  function palePart(R, gen, seed, h) {
    const WEDGE = ['neon', 'anime', 'watercolor', 'woodblock', 'blueprint', 'paper'].map(n => LI[n]);
    const HEART = LI.photoreal, HEART_R = 28, OFF = 0.26, W6 = Math.PI * 2 / 6;
    const NAMES = WEDGE.map((l, i) => 'The ' + PRE[l][(PH.hashI(seed, i, 5, 1)) % 5] + ' Spire');
    const ids = WEDGE.map((l, i) => h.register(0x9a1e00 + i, NAMES[i], l, { wedge: i }));
    h.register(0x9a1eff, 'The Pale Heart', HEART, { heart: true });
    R.wedge = (x, z) => { const r = Math.hypot(x, z) || 0.001, k = (Math.atan2(z, x) - OFF) / W6, i = Math.round(k), f = k - i; const wi = ((i % 6) + 6) % 6; const s = (0.5 - Math.abs(f)) * W6 * r * 0.98; return { wi, s, other: ((f > 0 ? i + 1 : i - 1) % 6 + 6) % 6, r }; };
    const pick = (x, z) => {
      const w = R.wedge(x, z), r = w.r, band = h.halfBand(x, z);
      const dh = r - HEART_R; // positive outside the heart
      if (Math.abs(dh) < band) { const u = 2 * h.clump2(x, z) - 1; if (dh < 0) return -dh < band * u ? w.wi : -1; return dh < band * u ? -1 : w.wi; }
      if (dh <= 0) return -1;
      if (w.s < band) { const n = h.clump2(x, z); if (w.s < band * (2 * n - 1)) return w.other; }
      return w.wi;
    };
    R.lensAt = (x, z) => { const k = pick(Math.floor(x), Math.floor(z)); return k < 0 ? HEART : WEDGE[k]; };
    R.infoAt = (x, y, z) => { const k = pick(Math.floor(x), Math.floor(z)); return k < 0 ? { id: 0x9a1eff, lens: HEART, name: 'The Pale Heart' } : { id: ids[k], lens: WEDGE[k], name: NAMES[k] }; };
    R.cellAt = (x, z) => { const i = R.infoAt(x, 0, z); return { id: i.id, lens: i.lens, name: i.name, x: 0, z: 0, fam: 'pale' }; };
    R.lensAtBlock = (x, y, z) => R.lensAt(x, z);
    R.isDeep = () => false; R.deepY = () => 0;
    R.column = (cx, cz) => { const out = new Uint8Array(768); for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const i = z * 16 + x; out[i] = R.lensAt(cx * 16 + x, cz * 16 + z); out[512 + i] = Math.max(0, Math.min(255, Math.round((gen.heightAt(cx * 16 + x, cz * 16 + z) + 64) * 0.75))); } return out; };
    R.mapHash = (x0, z0, size, step) => { let hh = 0x811c9dc5; for (let z = z0; z < z0 + size; z += step) for (let x = x0; x < x0 + size; x += step) hh = Math.imul(hh ^ (R.lensAt(x, z) + 1), 0x01000193); return (hh >>> 0).toString(16); };
    R.heroInfo = () => ({ spawn: { x: 0, z: 0 }, within2000: Object.fromEntries(WEDGE.concat([HEART]).map(l => [LENS_IDS[l], 1])), cells: 7 });
    R.allCells = () => []; R.SP = 100; R.wedgeLens = WEDGE; R.heartLens = HEART; R.wedgeNames = NAMES;
    return R;
  }
})();
// the nominal (mosaic-free) realm of a position: what the sky, music and interface follow
(function () {
  const old = PH.makeRealms;
  PH.makeRealms = function (gen, seed, dim) {
    const R = old(gen, seed, dim);
    if (R.nominalInfoAt) return R;
    R.nominalInfoAt = (x, y, z) => {
      x = Math.floor(x); z = Math.floor(z);
      if (dim === 0 && y !== undefined && y < R.deepY(x, z)) return R.infoAt(x, -1000, z);
      if (dim === 2) return R.infoAt(x, y, z);
      const c = R.cellOfRealm ? R.nominalCell(x, z) : null;
      return c ? { id: c.id, lens: c.lens, name: c.name, cell: c, deep: false } : R.infoAt(x, y, z);
    };
    return R;
  };
})();
