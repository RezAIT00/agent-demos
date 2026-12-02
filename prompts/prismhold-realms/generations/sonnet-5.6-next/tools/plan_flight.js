// searches for a compact flight from the home village through >= 4 realms: node tools/plan_flight.js [seed]
const PH = require('./shared'); const fs = require('fs');
const seed = +(process.argv[2] || 1234), gen = PH.makeGen(seed, 0), R = gen.realms, L = PH.LENS_IDS, LI = PH.LENS_INDEX;
const nom = (x, z) => R.nominalInfoAt(x, 100, z), h = (x, z) => gen.heightAt(Math.floor(x), Math.floor(z));
const v = gen.locate('structure', 'village', 0, 0), V0 = [v.x - 10, v.z + 40]; // start just south of the hearth
const NICE = new Set([LI.classic, LI.watercolor, LI.woodblock, LI.photoreal, LI.anime, LI.paper, LI.clay, LI.console, LI.neon]);
const FAV = new Set([LI.watercolor, LI.woodblock, LI.photoreal, LI.anime]);
let best = null; let tried = 0;
for (let jz = V0[1] - 700; jz <= V0[1] + 700; jz += 70) for (let jx = V0[0] - 800; jx <= V0[0] + 800; jx += 70) {
  for (const r of [70, 110, 160, 220]) for (let a0 = 0; a0 < 360; a0 += 20) for (const dir of [1, -1]) for (const sweep of [150, 220, 300]) {
    tried++;
    // polyline: village -> arc start -> arc
    const pts = [V0]; const sx = jx + Math.cos(a0 * Math.PI / 180) * r, sz = jz + Math.sin(a0 * Math.PI / 180) * r;
    const segN = Math.max(2, Math.round(Math.hypot(sx - V0[0], sz - V0[1]) / 30));
    for (let i = 1; i <= segN; i++) pts.push([V0[0] + (sx - V0[0]) * i / segN, V0[1] + (sz - V0[1]) * i / segN]);
    const arcN = Math.round(sweep * Math.PI / 180 * r / 30);
    for (let i = 1; i <= arcN; i++) { const a = (a0 + dir * sweep * i / arcN) * Math.PI / 180; pts.push([jx + Math.cos(a) * r, jz + Math.sin(a) * r]); }
    let length = 0; for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (length > 1000 || length < 520) continue;
    // sequence of realms with at least 55 blocks each
    const seq = []; let cur = null, run = 0, wet = 0;
    for (let i = 0; i < pts.length; i++) { const c = nom(pts[i][0], pts[i][1]); if (h(pts[i][0], pts[i][1]) < 62) wet++; if (!cur || c.id !== cur.id) { if (cur && run >= 2) seq.push(cur); cur = c; run = 0; } run++; }
    if (cur && run >= 2) seq.push(cur);
    const lensSeq = seq.map(c => c.lens); const uniq = new Set(lensSeq);
    if (seq.length < 4 || uniq.size < seq.length || lensSeq[0] !== LI.classic) continue;
    const nice = seq.filter(c => NICE.has(c.lens)).length, fav = seq.filter(c => FAV.has(c.lens)).length;
    const score = seq.length * 8 + nice * 4 + fav * 5 - wet * 1.5 - length / 120;
    if (!best || score > best.score) best = { score, length: Math.round(length), jx, jz, r, a0, dir, sweep, seq: seq.map(c => L[c.lens] + ':' + c.name), wet, pts };
  }
}
console.log('tried', tried);
if (best) { fs.writeFileSync('work/flight_plan.json', JSON.stringify(best)); console.log(JSON.stringify(Object.assign({}, best, { pts: best.pts.length + ' points' }))); } else console.log('none');
