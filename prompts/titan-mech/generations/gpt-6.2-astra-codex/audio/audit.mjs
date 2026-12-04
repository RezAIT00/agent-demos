import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cues=JSON.parse(fs.readFileSync(path.join(root,'audio/cue-timing.json'),'utf8'));
const marks=cues.filter(c=>c.name==='thump'||c.name==='steel'&&c.visual<5);
const p=spawnSync('ffmpeg',['-v','error','-i','titan-mech.mp4','-vn','-ac','2','-ar','48000','-f','f32le','pipe:1'],{cwd:root,maxBuffer:8e6});
if(p.status!==0)throw Error(p.stderr.toString());
function rms(t0,t1){let s=0,n=0,m=0;for(let i=Math.max(0,Math.floor(t0*48000))*8;i<Math.min(p.stdout.length,Math.floor(t1*48000)*8)-7;i+=8){const e=(p.stdout.readFloatLE(i)**2+p.stdout.readFloatLE(i+4)**2)*.5;s+=e;n++;m=Math.max(m,e)}return Math.round(100*10*Math.log10(s/n+1e-15))/100}
const audit=marks.map(c=>({event:c.event,visibleAt:c.visual,expectedAt:c.arrival,airTravelMs:Math.round((c.arrival-c.visual)*1000),precedingDbfs:rms(c.arrival-.10,c.arrival-.015),attackDbfs:rms(c.arrival,c.arrival+.125)}));
const overlays=marks.map(c=>'drawbox=x='+Math.round(c.arrival*100)+':y=0:w=2:h=ih:color=white@0.76:t=fill').join(',');
const wav=spawnSync('ffmpeg',['-v','error','-y','-i','titan-mech.mp4','-filter_complex','[0:a]showwavespic=s=1500x260:split_channels=1:colors=orange|cyan:scale=sqrt,'+overlays+'[w]','-map','[w]','-frames:v','1','capture/review/cue-alignment.png'],{cwd:root,encoding:'utf8'});
if(wav.status!==0)throw Error(wav.stderr);
fs.writeFileSync(path.join(root,'capture/review/cue-alignment.json'),JSON.stringify(audit,null,2));console.log(audit);

