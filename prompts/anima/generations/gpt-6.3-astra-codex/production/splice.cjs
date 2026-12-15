// Reuse the first independently coded picture at the identical final pose.
// End the preceding group on a complete reference boundary to preserve every other frame.
const fs=require("fs"),cp=require("child_process"),assert=require("assert");
const turn="C:/Users/sukhl/agent-skills/skills/gpu-turns/turn.mjs";
const run=(x,a)=>cp.execFileSync(x,a,{stdio:'inherit'});
const copy=(src,dest,n)=>run('ffmpeg',['-loglevel','warning','-y','-i',src,'-map','0:v','-frames:v',''+n,'-c:v','copy','-threads','4',dest]);
let raw=JSON.parse(fs.readFileSync('reproducibility.json','utf8'));
assert(raw.find(x=>x[0]===0)[1]===raw.find(x=>x[0]===2399/60)[1]);
let pts=JSON.parse(cp.execFileSync('ffprobe',['-v','error','-select_streams','v','-show_packets','-show_entries','packet=pts_time','-of','json','chunk2100.mp4'])).packets.map(p=>Math.round(+p.pts_time*60));
let cut=270;while(cut>0&&Math.max(...pts.slice(0,cut))!==cut-1)cut--;
assert(cut>0);console.log('complete GOP through frame',2099+cut);
copy('chunk0.mp4','joinShot.mp4',1);copy('chunk2100.mp4','turnBody.mp4',cut);
if(!process.argv.includes('reuse'))run('node',[turn,'--name','anima','--','node','capture.cjs','video','1620',''+(2100+cut),'2399']);
let parts=[];for(let j=0;j<2100;j+=300)parts.push("file 'chunk"+j+".mp4'","duration 5.0");
parts.push("file 'turnBody.mp4'","duration "+cut/60,"file 'chunk"+(2100+cut)+".mp4'","duration "+(299-cut)/60,"file 'joinShot.mp4'","duration "+1/60);
fs.writeFileSync('exact.txt',parts.join('\n')+'\n');
run('ffmpeg',['-y','-loglevel','warning','-f','concat','-safe','0','-i','exact.txt','-i','music.wav','-map','0:v','-map','1:a','-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:sample_aspect_ratio=1/1','-color_trc','bt709','-colorspace','bt709','-color_primaries','bt709','-c:a','aac','-b:a','320k','-profile:a','aac_low','-ar','48000','-ac','2','-t','40','-movflags','+faststart','-threads','8','looped.mp4']);
const hash=q=>require('crypto').createHash('sha256').update(cp.execFileSync('ffmpeg',['-loglevel','error','-ss',q,'-threads','4','-i','looped.mp4','-frames:v','1','-pix_fmt','yuv420p','-threads','4','-f','rawvideo','-'],{maxBuffer:5000000})).digest('hex');
const frames=JSON.parse(cp.execFileSync('ffprobe',['-v','error','-select_streams','v','-show_frames','-show_entries','frame=pts_time','-of','json','looped.mp4'],{maxBuffer:4000000})).frames;
assert(frames.length===2400&&frames.every((v,i)=>Math.abs(+v.pts_time-i/60)<.000001));
const a=hash('0'),b=hash('39.98333');assert(a===b);
console.log(frames.length,'decoded with ordered timestamps. YUV digest at both endpoints',a);
fs.copyFileSync('looped.mp4','anima.mp4')
