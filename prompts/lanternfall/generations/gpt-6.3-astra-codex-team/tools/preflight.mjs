// Re-check the handoffs against the same revision of the Film clock.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
const folder=process.argv[2]||'out/checks';
fs.mkdirSync(folder,{recursive:true});
const checks=[
 ['film','src/film/check/run.mjs'],['fighters','src/fighters/qa/check.mjs'],
 ['warden','src/warden/inspection/check.mjs'],['hollow','src/hollow/review/check.mjs'],
 ['vfx','src/vfx/review/check.mjs'],['planets','src/planets/review/check.mjs'],
 ['reserves','tools/reserves.mjs'],
 ['continuity','tools/continuity/check.mjs','--json','--csv']
];
for(const [role,script,...options] of checks){
 const t=Date.now();
 const r=spawnSync(process.execPath,[script,...options],{encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024});
 const ok=r.status===0;
 const ext=['film','continuity','reserves'].includes(role)?'.json':'.txt';
 fs.writeFileSync(folder+'/'+role+ext,r.stdout);
 if(!ok){process.exitCode=1;console.error(role,r.stderr.slice(-1000),r.error??'');}
 console.log(role,ok?'PASS':'REVIEW',((Date.now()-t)*.001).toFixed(1),'s');
}
