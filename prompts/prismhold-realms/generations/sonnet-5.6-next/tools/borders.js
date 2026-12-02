// finds an example of every lens-pair border near spawn: node tools/borders.js [seed] [half] [step]; writes work/borders.json
const PH = require('./shared'); const fs = require('fs'), path = require('path');
const seed = +(process.argv[2] || 1234), half = +(process.argv[3] || 2300), step = +(process.argv[4] || 8);
const gen = PH.makeGen(seed, 0), R = gen.realms, sp = gen.findSpawn();
const n = Math.floor(2 * half / step), ids = new Int32Array(n * n), lens = new Int8Array(n * n);
const X = (i) => Math.round(sp.x - half + i * step), Z = (j) => Math.round(sp.z - half + j * step);
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = R.infoAt(X(i), 100, Z(j)); ids[j * n + i] = o.id; lens[j * n + i] = o.lens; }
const pairs = new Map();
for (let j = 3; j < n - 3; j++) for (let i = 3; i < n - 3; i++) {
  const a = lens[j * n + i]; const id = ids[j * n + i];
  // a "clean" border sample: exactly one other realm id within 3 samples, on land
  const others = new Set(); let cnt = 0;
  for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const k = (j + dj) * n + i + di; if (ids[k] !== id) { others.add(ids[k]); cnt++; } }
  if (!cnt || others.size !== 1) continue;
  const b = lens[(j + 0) * n + i + 0 + 0]; let bl = -1, ssx = 0, ssz = 0, sn = 0, tsx = 0, tsz = 0, tn = 0;
  for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const k = (j + dj) * n + i + di; if (ids[k] !== id) { bl = lens[k]; tsx += di; tsz += dj; tn++; } else { ssx += di; ssz += dj; sn++; } }
  if (bl < 0 || bl === a) continue;
  const key = Math.min(a, bl) * 12 + Math.max(a, bl);
  const x = X(i), z = Z(j), c = gen.column2D(x, z);
  if (c.ih < 66 || c.ih > 110) continue; // dry land that is not a summit
  // direction from A to B (towards the other side)
  let nx = tsx / tn - ssx / sn, nz = tsz / tn - ssz / sn; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
  const d = Math.hypot(x - sp.x, z - sp.z);
  const e = pairs.get(key) || { a, b: bl, count: 0, best: null }; e.count++;
  const score = d + (c.biome === 4 ? 400 : 0);
  if (!e.best || score < e.best.score) e.best = { x, z, nx, nz, y: c.ih, d: Math.round(d), score, from: a, to: bl, biome: PH.BIOMES[c.biome].name };
  pairs.set(key, e);
}
const list = [...pairs.values()].sort((p, q) => p.best.d - q.best.d);
for (const e of list) console.log(PH.LENS_IDS[e.a].padEnd(10), '|', PH.LENS_IDS[e.b].padEnd(10), 'samples', String(e.count).padStart(4), JSON.stringify(e.best));
fs.writeFileSync(path.join(__dirname, '..', 'work', 'borders_' + seed + '.json'), JSON.stringify({ seed, spawn: sp, pairs: list }, null, 1));
console.log('pairs found', list.length, 'spawn', sp);
