const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const movie='rio-carnival.mp4';
function run(cmd,args,options={}){
  const res=spawnSync(cmd,args,{windowsHide:true,encoding:'utf8',...options});
  if(res.status!==0)throw res.error||Error(res.stderr);
  return res.stdout;
}
const probe=JSON.parse(run('ffprobe',['-v','error','-count_frames','-show_entries',
  'stream=index,codec_name,codec_type,profile,pix_fmt,width,height,color_space,avg_frame_rate,r_frame_rate,duration,nb_frames,nb_read_frames:format=duration,size',
  '-of','json',movie]));
const s=probe.streams[0];
console.log(JSON.stringify(probe,null,2));
if(probe.streams.length!==1||s.codec_name!=='h264'||s.profile!=='High'||s.pix_fmt!=='yuv420p'||s.width!==1080||s.height!==1080||s.avg_frame_rate!=='30/1'||Number(s.nb_read_frames)!==360||Number(probe.format.duration)!==12)throw Error("video format mismatch");
const mp4=fs.readFileSync(movie);
if(mp4.indexOf('moov')>mp4.indexOf('mdat'))throw Error('missing faststart');
console.log('moov offset',mp4.indexOf('moov'),'mdat offset',mp4.indexOf('mdat'));
const wanted=[0,1,20,90,116,180,205,234,270,358,359];
fs.mkdirSync('check',{recursive:true});fs.mkdirSync('stills',{recursive:true});
run('ffmpeg',['-v','error','-y','-i',movie,'-vf','select='+wanted.map(i=>'eq(n\\,'+i+')').join('+'),'-fps_mode','vfr','-start_number','0','check/review%02d.png']);
const path=i=>'check/review'+String(wanted.indexOf(i)).padStart(2,'0')+'.png';
for(let i of [0,116,205,234])fs.copyFileSync(path(i),'stills/rio-'+String(i).padStart(3,'0')+'.png');
const frame=i=>run('ffmpeg',['-v','error','-i',path(i),'-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{encoding:null,maxBuffer:5e6});
function mad(a,b){
 let n=0;for(let i=0;i<a.length;i++)n+=Math.abs(a[i]-b[i]);return (n/a.length).toFixed(4)
}
const last=frame(359),first=frame(0);
console.log('Mean absolute RGB step, 8-bit units. 358 to 359',mad(frame(358),last),'359 to 0',mad(last,first),'0 to 1',mad(first,frame(1)));

