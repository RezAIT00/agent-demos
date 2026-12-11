// Default mode is delivery at 1620x2025 -> 1080x1350. --test uses stand-ins
// where necessary and only encodes a handful of frames in the QA directory.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {args,config,ensure} from './capture.mjs';
import {encode,probe} from './transport/stream.mjs';
import {frames} from './speed/frames.mjs';
import {loopList,verifyLoop} from './seam/index.mjs';
const opt=args(),test=Boolean(opt.test);
const cfg=config(test?{quality:'final',...opt}:{strict:true,quality:'final',crf:15,preset:'slow'});
const roles=['fighters','hollow','warden','planets','atmosphere','sky','vfx','film','sound'];
if(!test)for(const k of roles)if(!fs.existsSync('status/'+k+'.done'))throw Error('Not ready: '+k);
// Only encode 2,879 distinct pictures. The last decoded frame is a packet
// copy of the first frame, preserving its exact pixels even after H.264.
const count=test?Number(opt.frames||12):2879;
const block=test?(opt.at?String(opt.at).split(',').length:count):240;
const dir=test?'out/qa':'out/.render';
fs.mkdirSync(dir,{recursive:true});
const stamp=()=>{
 const hash=createHash('sha256');
 for(const f of fs.readdirSync('src',{recursive:true}).sort())if(/\.js$/.test(f)&&!f.startsWith('sound'))hash.update(f).update(fs.readFileSync(path.join('src',f)));
 hash.update(fs.readFileSync('package-lock.json'));
 return hash.update(JSON.stringify([cfg.w,cfg.h,cfg.width,cfg.height,cfg.crf,cfg.preset,block])).digest('hex').slice(0,16);
};
const job=stamp(),start=Date.now(),parts=[];
let done=0;const elapsed=()=>((Date.now()-start)/1000).toFixed(1);
function status(msg){console.log(msg);fs.appendFileSync(dir+'/render.log',new Date().toISOString()+' '+msg+'\n');}
const selected=test&&opt.at?String(opt.at).split(',').map(t=>Math.round(Number(t)*60)):null;
const total=selected?.length||count;
const jobs=[];
const approved=!test&&fs.existsSync('out/readbacks.json')?JSON.parse(fs.readFileSync('out/readbacks.json')).metrics:[];
const signed=Object.fromEntries(approved.map(x=>[x.n,x.sha]));
for(let n=0;n<total;n+=block){
 const ids=selected?selected.slice(n,n+block):Array.from({length:Math.min(block,total-n)},(_,i)=>n+i+Number(test&&opt.from||0));
 const name=test?'pipeline':job+'-'+String(n).padStart(4,'0');
 const file=path.join(dir,name+'.mp4');parts.push(name+'.mp4');
 if(!test&&fs.existsSync(file)&&fs.existsSync(file+'.json')&&+probe(file).streams[0].nb_frames===ids.length){
   const past=JSON.parse(fs.readFileSync(file+'.json'));
   if(ids.every(i=>!signed[i]||past.some(p=>p.frame===i&&p.sha===signed[i]&&p.match))){
     status('Reusing verified '+name);continue
   }
   status('Retaking '+name+' to match the approved reads');
 }
 jobs.push({file,ids});
}
if(jobs.length)await frames(cfg,async(capture,info,page)=>{
 status('Job '+job+' '+JSON.stringify(info)+' '+cfg.width+'x'+cfg.height);
 if(!test)fs.writeFileSync(dir+'/cues.json',JSON.stringify(await page.evaluate(()=>window.cues),null,2));
 for(const {ids,file} of jobs) {
   const work=file+'.partial.mp4';
   const enc=encode(cfg,work);
   const at=Date.now(),checks=[];

   try{
     const timing=await capture(ids,async(i,bytes)=>{
      const sample=approved.find(r=>r.n===ids[i]);
      if(sample){
        const sha=createHash('sha256').update(bytes).digest('hex');
        checks.push({frame:ids[i],sha,match:sha===sample.sha});
        if(sha!==sample.sha)throw Error('Transferred data differs at '+ids[i]);
      }
      await enc.push(bytes);
      done++;
      if(i===0||(i+1)%30===0||i===ids.length-1)status('Frame '+ids[i]+' | '+elapsed()+'s | '+(done/elapsed()).toFixed(2)+' fps');
     },signed);
     for(const retake of timing.retries)status('Repeated GPU exposure '+JSON.stringify(retake));
     await enc.finish(ids.length);
     if(!test&&stamp()!==job)throw Error('Scene code changed during rendering');
     fs.renameSync(work,file);
     if(!test)fs.writeFileSync(file+'.json',JSON.stringify(checks,null,2));
     status('Verified '+file+' frames='+ids.length+' total='+((Date.now()-at)*.001).toFixed(1)+'s draw='+Math.round(timing.render/ids.length)+'ms readback='+Math.round(timing.read/ids.length)+'ms');
   }catch(e){await enc.abort();throw e}
 }
});
if(!test) {
 const matches=parts.flatMap(name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json'))));
 fs.writeFileSync('out/matches.json',JSON.stringify(matches,null,2));
 status('Identical to review '+matches.filter(x=>x.match).length+'/'+matches.length+' raw reads');
 const list=dir+'/parts.txt';
 fs.writeFileSync(list,loopList(parts));
 const output=ensure('out/space-battle.mp4'),work=dir+'/movie.mp4';
 execFileSync('ffmpeg',['-hide_banner','-nostdin','-loglevel','error','-y','-f','concat','-safe','1','-i',list,'-i',opt.audio||'out/.render/mix.m4a','-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart','-video_track_timescale','60000',work],{stdio:'inherit',windowsHide:true});
 const meta=probe(work),[v,a]=meta.streams;
 if(v.nb_frames!='2880'||v.avg_frame_rate!=='60/1'||v.profile!=='High'||+v.duration!==48||v.color_space!=='bt709'||v.color_transfer!=='bt709'||v.color_primaries!=='bt709'||v.width!==1080||v.height!==1350||+a.sample_rate!==48000||a.channels!==2||a.codec_name!=='aac'||+a.duration!==48||+meta.format.duration!==48)throw Error('Verification failed '+JSON.stringify(meta));
 const hashes=verifyLoop(work);
 fs.writeFileSync('out/loop.json',JSON.stringify(hashes,null,2));
 fs.renameSync(work,output);fs.writeFileSync('out/ffprobe.json',JSON.stringify(probe(output),null,2));
 status('Mux and probe passed '+output);
}