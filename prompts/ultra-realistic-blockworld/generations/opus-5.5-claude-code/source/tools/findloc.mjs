// search the demo seed for photogenic locations
import fs from 'fs';
const src = ['shared.js', 'noise.js', 'worldgen.js'].map(f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join('\n');
const m = new Function(src + ';return {WorldGen,BIOME,BIOME_NAMES,SEA};')();
const g = new m.WorldGen(+process.argv[2] || 20261202);
const { BIOME, SEA } = m;
const col = (x, z) => g.column(x, z, {});
// 1) coast with mountains: high point near ocean
let best = [];
for (let z = -1500; z <= 1500; z += 30) for (let x = -1500; x <= 1500; x += 30) {
  const o = col(x, z); if (o.h < SEA + 70) continue;
  let ocean = 0; for (let a = 0; a < 6.28; a += 0.4) { const p = col(x + Math.cos(a) * 350, z + Math.sin(a) * 350); if (p.biome === BIOME.OCEAN) ocean++; }
  if (ocean >= 3) best.push([ocean, x, z, Math.round(o.h)]);
}
best.sort((a, b) => b[0] - a[0] || b[3] - a[3]); console.log('coast+mountain', JSON.stringify(best.slice(0, 8)));
// 2) meadow next to forest
best = [];
for (let z = -800; z <= 800; z += 12) for (let x = -800; x <= 800; x += 12) {
  const o = col(x, z); if (o.biome !== BIOME.MEADOW || o.river > 0.02) continue;
  let forest = 0, meadow = 0, flat = 0; const h0 = o.h;
  for (let a = 0; a < 6.28; a += 0.5) { for (const r of [12, 25, 40]) { const p = col(x + Math.cos(a) * r, z + Math.sin(a) * r); if (p.biome === BIOME.FOREST) forest++; if (p.biome === BIOME.MEADOW) meadow++; if (Math.abs(p.h - h0) < 4) flat++; } }
  if (forest > 4 && meadow > 10 && flat > 28) best.push([forest + flat * 0.2, x, z, Math.round(h0)]);
}
best.sort((a, b) => b[0] - a[0]); console.log('meadow+forest', JSON.stringify(best.slice(0, 8)));
// 3) desert with mesas
best = [];
for (let z = -1500; z <= 1500; z += 24) for (let x = -1500; x <= 1500; x += 24) {
  const o = col(x, z); if (o.biome !== BIOME.DESERT) continue; let mesa = 0, desert = 0;
  for (let a = 0; a < 6.28; a += 0.4) for (const r of [60, 120]) { const p = col(x + Math.cos(a) * r, z + Math.sin(a) * r); if (p.biome === BIOME.MESA) mesa++; if (p.biome === BIOME.DESERT) desert++; }
  if (mesa > 3 && desert > 8) best.push([mesa + desert * 0.3, x, z, Math.round(o.h)]);
}
best.sort((a, b) => b[0] - a[0]); console.log('desert+mesa', JSON.stringify(best.slice(0, 8)));
// 4) flat meadow/grove plateau for a village (near water is nice)
best = [];
for (let z = -800; z <= 800; z += 16) for (let x = -800; x <= 800; x += 16) {
  const o = col(x, z); if (!(o.biome === BIOME.MEADOW || o.biome === BIOME.GROVE) || o.h < SEA + 3) continue;
  let flat = 0, water = 0; for (let dz = -20; dz <= 20; dz += 5) for (let dx = -20; dx <= 20; dx += 5) { const p = col(x + dx, z + dz); if (Math.abs(p.h - o.h) < 2.5 && p.h > SEA + 1) flat++; }
  for (let a = 0; a < 6.28; a += 0.5) { const p = col(x + Math.cos(a) * 60, z + Math.sin(a) * 60); if (p.h < SEA) water++; }
  if (flat > 70) best.push([flat + water * 2, x, z, Math.round(o.h)]);
}
best.sort((a, b) => b[0] - a[0]); console.log('village', JSON.stringify(best.slice(0, 8)));
// 5) hillside for a cave entrance: steep slope rising >15 m within 20 m
best = [];
for (let z = -600; z <= 600; z += 10) for (let x = -600; x <= 600; x += 10) {
  const o = col(x, z); if (o.h < SEA + 3 || o.biome === BIOME.OCEAN) continue;
  for (let a = 0; a < 6.28; a += 0.8) { const p = col(x + Math.cos(a) * 18, z + Math.sin(a) * 18); if (p.h - o.h > 16 && p.h - o.h < 30) { best.push([p.h - o.h, x, z, Math.round(o.h), +a.toFixed(1), BIOME_N(o.biome)]); break; } }
}
function BIOME_N(b) { return m.BIOME_NAMES[b]; }
best.sort((a, b) => Math.hypot(a[1], a[2]) - Math.hypot(b[1], b[2])); console.log('cave hill', JSON.stringify(best.slice(0, 10)));
