// usage: node map.js seed step size out.png  — aerial biome/height map from the pure generator
const PH = require('./shared');
const fs = require('fs'), { spawnSync } = require('child_process');
const seed = +process.argv[2] || 1234, step = +process.argv[3] || 8, size = +process.argv[4] || 640, out = process.argv[5] || '../work/map.png';
const gen = PH.makeGen(seed, 0);
const COL = { plains: '#8cc34a', flower_meadow: '#c8e65a', oak_forest: '#3f8a28', birch_forest: '#9fd08a', gloamwood: '#234a38', redwood_taiga: '#5a6a2a', snowy_tundra: '#e8eef4', ice_fields: '#a8d8ff', alpine_peaks: '#a0a0a8', desert: '#ecd48a', badlands: '#c8602a', savanna: '#c2b040', jungle: '#18a018', mangrove_swamp: '#4a6a4a', cherry_hills: '#f2a8c8', warm_ocean: '#18a8d0', cold_ocean: '#3060b0', deep_ocean: '#102878', beach: '#f8eab0', river: '#50a0ff' };
const buf = Buffer.alloc(size * size * 3);
const count = {};
const t0 = Date.now();
for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
  const x = (i - size / 2) * step, z = (j - size / 2) * step;
  const c = gen.column2D(x, z), name = PH.BIOMES[c.biome].name;
  count[name] = (count[name] || 0) + 1;
  let rgb = PH.hexRGB(COL[name] || '#ff00ff');
  const h2 = gen.column2D(x - step, z - step).ih;
  let sh = 1 + Math.max(-0.35, Math.min(0.35, (c.ih - h2) * 0.09 / Math.sqrt(step / 4)));
  if (c.ih > 63) sh *= 0.82 + Math.min(0.45, (c.ih - 63) / 220); else sh *= 0.75 + Math.max(0, (c.ih - 20) / 180);
  if (Math.abs(i - size / 2) < 3 && Math.abs(j - size / 2) < 3) rgb = [255, 0, 0];
  for (let k = 0; k < 3; k++) buf[(j * size + i) * 3 + k] = Math.max(0, Math.min(255, rgb[k] * sh));
}
console.log('map ms', Date.now() - t0);
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${size}x${size}`, '-i', '-', '-frames:v', '1', out], { input: buf });
if (r.status) console.log(r.stderr.toString());
const total = size * size;
console.log(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / total * 100).toFixed(1) + '%').join(', '));
// nearest occurrence of every surface biome
for (let b = 0; b < 18; b++) { const f = gen.findBiome(b, 0, 0, 6000, 40); console.log(PH.BIOMES[b].name.padEnd(16), f ? `${f.x},${f.y},${f.z}  d=${Math.round(Math.hypot(f.x, f.z))}` : 'NOT FOUND'); }
