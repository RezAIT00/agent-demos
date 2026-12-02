// measured facts about the realm map for NOTES.md: realm sizes, how well borders follow biomes, mosaic band width.   node tools/mapstats.js [seed]
const PH = require('./shared');
const seed = +(process.argv[2] || 1234), gen = PH.makeGen(seed, 0), R = gen.realms, sp = gen.findSpawn();
const half = 2048, step = 16, n = Math.floor(2 * half / step);
const id = new Int32Array(n * n), lens = new Int8Array(n * n);
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = Math.round(sp.x - half + i * step), z = Math.round(sp.z - half + j * step); const o = R.nominalInfoAt(x, 100, z); id[j * n + i] = o.id; lens[j * n + i] = o.lens; }
// 1. realm sizes: equivalent diameter of each realm that lies wholly inside the window (not touching its edge), and the long axis of its bounding box
const area = new Map(), box = new Map(), edge = new Set();
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = id[j * n + i]; area.set(k, (area.get(k) || 0) + 1); let b = box.get(k); if (!b) box.set(k, b = [1e9, 1e9, -1, -1]); b[0] = Math.min(b[0], i); b[1] = Math.min(b[1], j); b[2] = Math.max(b[2], i); b[3] = Math.max(b[3], j); if (i === 0 || j === 0 || i === n - 1 || j === n - 1) edge.add(k); }
const diam = [], ext = [];
for (const [k, a] of area) { if (edge.has(k)) continue; diam.push(Math.sqrt(4 * a * step * step / Math.PI)); const b = box.get(k); ext.push(Math.max(b[2] - b[0], b[3] - b[1]) * step); }
diam.sort((a, b) => a - b); ext.sort((a, b) => a - b);
const q = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))];
console.log('seed', seed, 'realms wholly inside the 4096 window:', diam.length, '| equivalent diameter blocks: min', Math.round(diam[0]), 'p10', Math.round(q(diam, 0.1)), 'median', Math.round(q(diam, 0.5)), 'p90', Math.round(q(diam, 0.9)), 'max', Math.round(diam[diam.length - 1]));
console.log('   longest bounding-box side: median', Math.round(q(ext, 0.5)), 'p90', Math.round(q(ext, 0.9)), 'max', Math.round(ext[ext.length - 1]), '| inside 400-1000 (equivalent diameter):', (diam.filter(d => d >= 400 && d <= 1000).length / diam.length * 100).toFixed(0) + '%');
// 2. do borders follow biomes? for every border sample, the biome 24 blocks to either side; compare with random pairs of points 48 blocks apart
let borders = 0, differ = 0, base = 0, baseDiffer = 0, famDiffer = 0, baseFam = 0;
const fam = (x, z) => { const b = gen.biomeAt(x, z); return PH.BIOMES[b] ? PH.BIOMES[b].name : b; };
const rng = PH.rng(99);
for (let j = 1; j < n - 1; j += 1) for (let i = 1; i < n - 2; i += 1) {
  const a = id[j * n + i], b = id[j * n + i + 1]; if (a === b) continue;
  const x = Math.round(sp.x - half + i * step), z = Math.round(sp.z - half + j * step);
  borders++; if (gen.biomeAt(x - 24, z) !== gen.biomeAt(x + 24 + step, z)) differ++;
  const rx = Math.round(sp.x - half + rng() * 2 * half), rz = Math.round(sp.z - half + rng() * 2 * half); base++; if (gen.biomeAt(rx - 24, rz) !== gen.biomeAt(rx + 24, rz)) baseDiffer++;
}
console.log('borders: ' + borders + ' samples; the biome 24 blocks either side differs at ' + (differ / borders * 100).toFixed(0) + '% of them, against ' + (baseDiffer / base * 100).toFixed(0) + '% for random pairs of points 48 blocks apart (a border placed with no regard to biomes would match the random figure)');
