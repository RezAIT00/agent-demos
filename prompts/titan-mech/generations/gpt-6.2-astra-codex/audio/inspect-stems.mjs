import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
for(let name of fs.readdirSync('audio').filter(n=>n.endsWith('.wav'))){
 const p=spawnSync('ffmpeg',['-v','error','-i','audio/'+name,'-ac','1','-ar','8000','-f','f32le','pipe:1'],{maxBuffer:3e6});const buf=p.stdout;
 let frames=[];for(let start=0;start<buf.length-640;start+=640){let energy=0;for(let i=start;i<start+640;i+=4)energy+=buf.readFloatLE(i)**2;frames.push(Math.sqrt(energy/160))}
 let mx=Math.max(...frames),i=frames.indexOf(mx),onset=frames.findIndex(x=>x>mx*.27);
 console.log(name,(buf.length/32000).toFixed(3),'on',onset*.02,'peak',(i*.02).toFixed(2),frames.map((x,j)=>j%5?'':'▁▂▃▄▅▆▇█'[Math.min(7,Math.floor(Math.sqrt(x/mx)*8))]).join(''));
}
