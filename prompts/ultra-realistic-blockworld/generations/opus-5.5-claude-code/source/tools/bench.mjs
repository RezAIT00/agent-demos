import fs from 'fs';
const src = ['shared.js','noise.js','worldgen.js','mesher.js'].map(f=>fs.readFileSync(new URL('../src/'+f, import.meta.url),'utf8')).join('\n');
const mod = new Function(src + '\nreturn {WorldGen, Mesher, B, BIOME, BIOME_NAMES, SEA, IDX};')();
const g = new mod.WorldGen(1337); const M = new mod.Mesher();
let t = performance.now(); const ch = {};
for (let z=-1; z<=1; z++) for (let x=-1; x<=1; x++) ch[x+','+z] = g.generate(x+10, z+10);
console.log('gen 9 chunks ms', (performance.now()-t).toFixed(0));
const arr=[]; for (let z=-1; z<=1; z++) for (let x=-1; x<=1; x++) arr.push(ch[x+','+z]);
t = performance.now(); let r = M.build(10,10,arr,{foliage:true});
console.log('mesh ms', (performance.now()-t).toFixed(0));
t = performance.now(); r = M.build(10,10,arr,{foliage:true});
console.log('mesh2 ms', (performance.now()-t).toFixed(0), 'opaque verts', r.opaque&&r.opaque.pos.length/4, 'detail verts', r.detail&&r.detail.pos.length/3, 'water', r.water&&r.water.pos.length/3);
// biome survey
const cnt = {}; for (let z=-3000; z<3000; z+=60) for (let x=-3000; x<3000; x+=60) { const o = g.column(x,z,{}); cnt[mod.BIOME_NAMES[o.biome]] = (cnt[mod.BIOME_NAMES[o.biome]]||0)+1; }
console.log(cnt);
