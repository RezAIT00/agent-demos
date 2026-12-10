import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/optics.js', import.meta.url), 'utf8');
const m = new Function(src + '\nreturn {GLASSES,BANDS,sellmeier,tracePrism,minDevIncidence,DEG};')();
const {GLASSES,BANDS,sellmeier,tracePrism,minDevIncidence,DEG} = m;
for (const elev of [8,12,16]) for (const ref of [450,500,550]) {
  const g = GLASSES[2]; const i0 = minDevIncidence(g, ref, elev*DEG);
  const d = (nm)=>{const t=tracePrism(sellmeier(g,nm), i0, elev*DEG); return t? t.deviation/DEG : NaN};
  const w = BANDS.map(b=> (d(b.lo)-d(b.hi)).toFixed(2));
  const grz = tracePrism(sellmeier(g,380), i0, elev*DEG);
  console.log('elev',elev,'ref',ref,'i0',(i0/DEG).toFixed(1),'fan',(d(380)-d(700)).toFixed(2),'widths',w.join(' '),'exit380', grz? (grz.i2/DEG).toFixed(1):'TIR');
  const bad = [3,4].filter(gi=>{const G=GLASSES[gi]; const i=minDevIncidence(G,500,elev*DEG); return !tracePrism(sellmeier(G,380),i,elev*DEG)}); if (bad.length) console.log('   TIR at own min-dev(500):', bad.map(i=>GLASSES[i].name).join(','));
}
