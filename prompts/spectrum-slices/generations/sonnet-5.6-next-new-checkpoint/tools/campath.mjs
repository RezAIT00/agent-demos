import fs from 'node:fs';
const src = ['core.js','optics.js','camera.js'].map(f=>fs.readFileSync(new URL('../src/'+f, import.meta.url),'utf8')).join('\n');
const {CAM, camBasis, DEG} = new Function(src+'\nreturn {CAM,camBasis,DEG};')();
let prev=null, pv=null;
const rows=[];
for (let i=0;i<=400;i++){ const t=i/10; const p=CAM(t); const q=CAM(t+1/600); const v=Math.hypot(q.pos[0]-p.pos[0],q.pos[1]-p.pos[1],q.pos[2]-p.pos[2])*600;
  const az=Math.atan2(p.pos[0],-p.pos[2])/DEG, r=Math.hypot(p.pos[0],p.pos[2]);
  rows.push([t,p.pos[0],p.pos[1],p.pos[2],az,r,v,p.yaw/DEG,p.pitch/DEG,p.fov]); }
for (const r of rows) if (Math.round(r[0]*10)%5===0) console.log(`t=${r[0].toFixed(1).padStart(4)} xyz ${r[1].toFixed(0).padStart(6)} ${r[2].toFixed(1).padStart(6)} ${r[3].toFixed(0).padStart(6)} az ${r[4].toFixed(2).padStart(7)} r ${r[5].toFixed(0).padStart(5)} v ${r[6].toFixed(0).padStart(5)} yaw ${r[7].toFixed(0).padStart(4)} pit ${r[8].toFixed(1).padStart(5)} fov ${r[9].toFixed(0)}`);
