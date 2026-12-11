// The rows show the steepest one-frame drops and the two highest
// rolling pulse counts. Decode from the final file at native timestamps.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const report=JSON.parse(fs.readFileSync('out/hook/flashes.json'));
const f=report.flashes, first=report.luminance.largeSingleSteps[0]?.frame??report.luminance.steepest.frame;
const around=[-4,-2,-1,0,1,2,3,8].map(dt=>first+dt);
const witnesses=kind=>f[kind].window?.witnesses.map(q=>Math.round(q.seconds*60))??[];
const frames=[...new Set([...around,...witnesses('broad'),...witnesses('quarter')])].filter(q=>q>=0&&q<report.decodedFrames).sort((a,b)=>a-b);
if(frames.length%4&&frames.at(-1)<report.decodedFrames-12)frames.push(frames.at(-1)+11);
const filter="select='"+frames.map(i=>'eq(n,'+i+')').join('+')+"',scale=300:375:flags=lanczos:in_color_matrix=bt709,tile=4x"+Math.ceil(frames.length/4);
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-i','out/space-battle.mp4','-an','-vf',filter,'-frames:v','1','-update','1','out/hook/exposure.png'],{windowsHide:true});
console.log('Exposure grid',frames);
