import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const name='titan-mech.mp4',mp4=fs.readFileSync(name),boxes=[];
for(let i=0;i+8<=mp4.length;){let box=mp4.toString('ascii',i+4,i+8),size=mp4.readUInt32BE(i);if(size===1)size=Number(mp4.readBigUInt64BE(i+8));boxes.push({box,offset:i,size});if(!size)break;i+=size}
const v=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_frames','-show_entries','frame=best_effort_timestamp:stream=time_base','-of','json',name],{encoding:'utf8'}));
const pts=v.frames.map(f=>f.best_effort_timestamp),deltas=new Set(pts.slice(1).map((p,i)=>p-pts[i]));
const fastStart=boxes.find(b=>b.box==='moov').offset<boxes.find(b=>b.box==='mdat').offset;
const base=v.streams[0].time_base.split('/').map(Number),period=[...deltas][0]*base[0]/base[1];
if(pts.length!==900||deltas.size!==1||Math.abs(period-1/60)>1e-12||!fastStart)throw Error('Container timing validation failed');
const report={decodedFrames:pts.length,timeBase:v.streams[0].time_base,ticksPerFrame:[...deltas][0],fastStart,boxes};console.log(report);fs.writeFileSync('capture/review/container.json',JSON.stringify(report,null,2));

