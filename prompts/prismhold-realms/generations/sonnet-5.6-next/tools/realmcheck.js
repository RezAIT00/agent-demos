// offline checks of the realm map (pure shared code, no browser): node tools/realmcheck.js [seed,seed,...] [step]
const PH = require('./shared');
const seeds = (process.argv[2] || '1234').split(',').map(Number), step = +(process.argv[3] || 16);
for (const seed of seeds) {
  const t0 = Date.now();
  const gen = PH.makeGen(seed, 0), R = gen.realms;
  const hero = R.heroInfo();
  const t1 = Date.now();
  const sp = gen.findSpawn();
  // lens per sample over the 4096 x 4096 window around spawn; realm id per sample for adjacency
  const half = 2048, n = Math.floor(2 * half / step), lens = new Int8Array(n * n), ids = new Int32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = Math.round(sp.x - half + i * step), z = Math.round(sp.z - half + j * step); const info = R.infoAt(x, 100, z); lens[j * n + i] = info.lens; ids[j * n + i] = info.id; }
  const t2 = Date.now();
  // adjacency: two 4-neighbour samples with different realm ids must have different lenses
  const pairs = new Map(); let clashes = 0; const clashAt = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    for (const [di, dj] of [[1, 0], [0, 1]]) {
      const i2 = i + di, j2 = j + dj; if (i2 >= n || j2 >= n) continue;
      const a = ids[j * n + i], b = ids[j2 * n + i2]; if (a === b) continue;
      const la = lens[j * n + i], lb = lens[j2 * n + i2];
      const k = Math.min(la, lb) * 12 + Math.max(la, lb); pairs.set(k, (pairs.get(k) || 0) + 1);
      if (la === lb) { clashes++; if (clashAt.length < 4) clashAt.push([Math.round(sp.x - half + i * step), Math.round(sp.z - half + j * step), la]); }
    }
  }
  // coverage within 2000 blocks of spawn (by sampled columns), and the share of the map each lens holds
  const within = new Array(12).fill(0), share = new Array(12).fill(0);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = sp.x - half + i * step, z = sp.z - half + j * step; share[lens[j * n + i]]++; if (Math.hypot(x - sp.x, z - sp.z) <= 2000) within[lens[j * n + i]]++; }
  console.log('seed', seed, 'spawn', Math.round(sp.x), Math.round(sp.z), 'hero cells', hero.cells, 'init ms', t1 - t0, 'map ms', t2 - t1);
  console.log('  within 2000 (samples):', PH.LENS_IDS.map((id, l) => id + ':' + within[l]).join(' '));
  console.log('  missing within 2000:', PH.LENS_IDS.filter((id, l) => !within[l]).join(',') || 'none', '| share %:', share.map(v => (v / (n * n) * 100).toFixed(0)).join(' '));
  console.log('  bordering lens pairs:', pairs.size, '| clashes (adjacent realms with the same lens):', clashes, JSON.stringify(clashAt));
  console.log('  hash 4096@16:', R.mapHash(Math.round(sp.x) - 2048, Math.round(sp.z) - 2048, 4096, 16));
}
// (appended) fragmentation: connected components of each realm id on the sampled window; counts tiny islands
if (process.argv[4] === 'frag') {
  for (const seed of seeds) {
    const gen = PH.makeGen(seed, 0), R = gen.realms, sp = gen.findSpawn(), half = 2048, n = Math.floor(2 * half / step), ids = new Int32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) ids[j * n + i] = R.infoAt(Math.round(sp.x - half + i * step), 100, Math.round(sp.z - half + j * step)).id;
    const comp = new Int32Array(n * n).fill(-1); let nc = 0; const sizes = [];
    for (let s = 0; s < n * n; s++) { if (comp[s] >= 0) continue; const id = ids[s], st = [s]; comp[s] = nc; let sz = 0; while (st.length) { const c = st.pop(); sz++; const ci = c % n, cj = (c / n) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i2 = ci + di, j2 = cj + dj; if (i2 < 0 || j2 < 0 || i2 >= n || j2 >= n) continue; const k = j2 * n + i2; if (comp[k] >= 0 || ids[k] !== id) continue; comp[k] = nc; st.push(k); } } sizes.push(sz); nc++; }
    const cs = (step * step) / 1e4; // hectare-ish per sample: area in 100x100 blocks
    const tiny = sizes.filter(v => v * step * step < 120 * 120).length, small = sizes.filter(v => v * step * step < 260 * 260).length;
    console.log('seed', seed, 'components', nc, 'tiny(<120x120)', tiny, 'small(<260x260)', small, 'largest', Math.round(Math.sqrt(Math.max(...sizes)) * step));
  }
}
