const cp=require('child_process'),fs=require('fs'),hash=require('crypto').createHash('sha256').update(fs.readFileSync('anima.html')).digest('hex');
const turn='C:/Users/sukhl/agent-skills/skills/gpu-turns/turn.mjs';
function run(app,args){let r=cp.spawnSync(app,args,{stdio:'inherit'});if(r.status!==0)throw Error('exit '+r.status)}
let parts=[];
let start=+process.argv[2]||0, last=+process.argv[3]||2400;
for(let j=0;j<2400;j+=300){
 let path='chunk'+j+'.mp4',id=path+'.done';parts.push("file '"+path+"'");
 if(j<start||j>=last)continue;
 if(fs.existsSync(path)&&fs.existsSync(id)&&fs.readFileSync(id,'utf8')==hash){console.log('Resuming at',j+300);continue}
 console.log(new Date(),path);
 run('node',[turn,'--name','anima','--','node','capture.cjs','video','1620',''+j,''+(j+300)]);
 const frames=Number(cp.execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','stream=nb_frames','-of','csv=p=0',path]));
 if(frames!==300)throw Error('short chunk '+frames);
 fs.writeFileSync(id,hash)
}
fs.writeFileSync('parts.txt',parts.join('\n')+'\n');
if(last===2400&&fs.existsSync('music.wav')){
 run('ffmpeg',['-y','-loglevel','warning','-f','concat','-safe','0','-i','parts.txt','-i','music.wav','-map','0:v','-map','1:a','-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:sample_aspect_ratio=1/1','-color_trc','bt709','-colorspace','bt709','-color_primaries','bt709','-c:a','aac','-b:a','320k','-profile:a','aac_low','-ar','48000','-ac','2','-t','40','-movflags','+faststart','-threads','8','anima.mp4'])
}
