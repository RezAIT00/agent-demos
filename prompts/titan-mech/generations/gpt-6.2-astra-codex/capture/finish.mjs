import path from 'node:path';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function run(cmd,args){let p=spawnSync(cmd,args,{cwd:root,encoding:'utf8',maxBuffer:16000000,windowsHide:true});if(p.status!==0)throw Error(p.stderr||p.stdout);return p.stdout+p.stderr;}
const settings=['-hide_banner','-loglevel','error','-y'];
run('ffmpeg',[...settings,'-i','capture/picture.mp4','-i','audio/final-mix.wav','-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-profile:a','aac_low','-b:a','256k','-ar','48000','-ac','2','-t','15.000','-movflags','+faststart','titan-mech.mp4']);
const selected=[[24,'01-landing'],[184,'02-torso-coupling'],[285,'03-ignition'],[437,'04-groundshock'],[560,'05-stride'],[691,'06-flight-deck'],[885,'07-ridgeline']];
const review=[0,90,180,270,360,450,540,630,720,810,899];
fs.mkdirSync(path.join(root,'capture','review'),{recursive:true});
for(let [n,file] of [...selected.map(([n,s])=>[n,'stills/'+s+'.png']),...review.map(n=>[n,'capture/review/frame-'+String(n).padStart(3,'0')+'.png'])])run('ffmpeg',[...settings,'-i','titan-mech.mp4','-vf','select=eq(n\\,'+n+')','-fps_mode','vfr','-frames:v','1',file]);
fs.writeFileSync(path.join(root,'capture/review/frames.txt'),review.map(n=>"file 'frame-"+String(n).padStart(3,'0')+".png'").join('\n')+'\n');
run('ffmpeg',[...settings,'-f','concat','-safe','0','-i','capture/review/frames.txt','-vf','scale=480:270,tile=3x4:padding=2:color=black','-frames:v','1','capture/review/contact-sheet.png']);
run('ffmpeg',[...settings,'-i','titan-mech.mp4','-filter_complex','[0:a]showwavespic=s=1500x260:split_channels=1:colors=orange|cyan:scale=sqrt','-frames:v','1','capture/review/waveform.png']);
const loud=run('ffmpeg',['-hide_banner','-i','titan-mech.mp4','-vn','-af','loudnorm=I=-16:TP=-1:LRA=11:print_format=json','-f','null','-']);
const levels=JSON.parse(loud.slice(loud.lastIndexOf('{'),loud.lastIndexOf('}')+1));
fs.writeFileSync(path.join(root,'capture/review/loudness.json'),JSON.stringify(levels,null,2));
const metadata=run('ffprobe',['-v','error','-count_frames','-show_entries','format=size,duration:stream=index,codec_name,profile,pix_fmt,width,height,avg_frame_rate,r_frame_rate,nb_frames,nb_read_frames,sample_rate,channels,bit_rate,duration','-of','json','titan-mech.mp4']);
fs.writeFileSync(path.join(root,'capture/review/ffprobe.json'),metadata);console.log(metadata,levels);

