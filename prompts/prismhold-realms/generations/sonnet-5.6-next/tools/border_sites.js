// one good place to stand for every pair of Lenses that border each other near spawn: node tools/border_sites.js [seed] [half] -> work/border_sites_<seed>.json
const PH = require('./shared'); const fs = require('fs'), path = require('path');
const seed = +(process.argv[2] || 1234), half = +(process.argv[3] || 2048);
const gen = PH.makeGen(seed, 0), R = gen.realms, L = PH.LENS_IDS, sp = gen.findSpawn();
const nid = (x, z) => R.nominalInfoAt(x, 100, z), h = (x, z) => gen.heightAt(Math.floor(x), Math.floor(z));
function refine(x0, z0) {
  const A = nid(x0, z0); let best = null;
  for (let r = 0; r <= 40 && !best; r += 2) for (let a = 0; a < 360; a += 10) { const x = x0 + Math.cos(a * Math.PI / 180) * r, z = z0 + Math.sin(a * Math.PI / 180) * r; if (nid(x, z).id !== A.id) { best = [x, z]; break; } }
  if (!best) return null; const cx = best[0], cz = best[1], B = nid(cx, cz);
  let ax = 0, az = 0, an = 0, bx = 0, bz = 0, bn = 0;
  for (let dz = -40; dz <= 40; dz += 4) for (let dx = -40; dx <= 40; dx += 4) { if (dx * dx + dz * dz > 1600) continue; const o = nid(cx + dx, cz + dz); if (o.id === A.id) { ax += dx; az += dz; an++; } else if (o.id === B.id) { bx += dx; bz += dz; bn++; } }
  if (!an || !bn) return null; let nx = bx / bn - ax / an, nz = bz / bn - az / an; const l = Math.hypot(nx, nz); if (!l || !isFinite(l)) return null; nx /= l; nz /= l;
  let s = -45; while (s < 45 && nid(cx + nx * s, cz + nz * s).id === A.id) s += 0.5;
  return { x: cx + nx * s, z: cz + nz * s, nx, nz, A, B };
}
const pairs = new Map(), anySite = new Map();
for (let z = sp.z - half; z <= sp.z + half; z += 48) for (let x = sp.x - half; x <= sp.x + half; x += 48) {
  const a = nid(x, z), b = nid(x + 24, z), c = nid(x, z + 24); if (b.id === a.id && c.id === a.id) continue;
  const r = refine(x, z); if (!r || r.A.lens === r.B.lens) continue;
  const y = h(r.x, r.z); { const k0 = Math.min(r.A.lens, r.B.lens) * 12 + Math.max(r.A.lens, r.B.lens), d0 = Math.hypot(r.x - sp.x, r.z - sp.z), e0 = anySite.get(k0); if (!e0 || d0 < e0.d) anySite.set(k0, { a: r.A.lens, b: r.B.lens, x: +r.x.toFixed(1), z: +r.z.toFixed(1), nx: +r.nx.toFixed(4), nz: +r.nz.toFixed(4), y, d: Math.round(d0), an: r.A.name, bn: r.B.name, wet: y < 64 }); }
  if (y < 64 || y > 125) continue;
  const t = [-r.nz, r.nx]; let dry = true; for (const s of [-25, 25]) for (const u of [-18, 18]) if (h(r.x + t[0] * s + r.nx * u, r.z + t[1] * s + r.nz * u) < 63) dry = false; if (!dry) continue;
  const key = Math.min(r.A.lens, r.B.lens) * 12 + Math.max(r.A.lens, r.B.lens), d = Math.hypot(r.x - sp.x, r.z - sp.z);
  const e = pairs.get(key); if (!e || d < e.d) pairs.set(key, { a: r.A.lens, b: r.B.lens, x: +r.x.toFixed(1), z: +r.z.toFixed(1), nx: +r.nx.toFixed(4), nz: +r.nz.toFixed(4), y, d: Math.round(d), an: r.A.name, bn: r.B.name });
}
// pairs that exist on the map but where no dry site was found are listed too (the sheet draws them from the sea-side if needed)
const all = new Set(); const n = Math.floor(2 * half / 24);
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = sp.x - half + i * 24, z = sp.z - half + j * 24; const a = nid(x, z), b = nid(x + 24, z), c = nid(x, z + 24); if (b.id !== a.id && b.lens !== a.lens) all.add(Math.min(a.lens, b.lens) * 12 + Math.max(a.lens, b.lens)); if (c.id !== a.id && c.lens !== a.lens) all.add(Math.min(a.lens, c.lens) * 12 + Math.max(a.lens, c.lens)); }
for (const k of all) if (!pairs.has(k) && anySite.has(k)) pairs.set(k, anySite.get(k));
const missing = [...all].filter(k => !pairs.has(k)).map(k => [L[Math.floor(k / 12)], L[k % 12]]);
const list = [...pairs.values()].sort((p, q) => p.a * 12 + p.b - (q.a * 12 + q.b));
fs.writeFileSync(path.join(__dirname, '..', 'work', 'border_sites_' + seed + '.json'), JSON.stringify({ seed, spawn: sp, sites: list, missing, pairsOnMap: all.size }, null, 1));
console.log('sites', list.length, 'pairs on the map', all.size, 'missing', JSON.stringify(missing));
