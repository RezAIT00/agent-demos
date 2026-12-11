// Review uncompressed reads from the same framebuffer and transport as final.
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {args,config,grid} from './capture.mjs';
import {frames} from './transport/stream.mjs';
const opt=args();
const base=opt._[0]||'out/qa/review';
const beats=[.65,2.45,4.6,6.3,8.3,9.62,11.56,13.58,16.86,17.8,19.23,19.72,20.15,21.5,22.31667,24.5,27.37,29.12,29.25,29.33,29.44,31.28,31.65,32.73,33.85,34.68,35.42,38.18333,38.43333,40.18,43.5,45.85,47.5,0,.35,.8,1.5,2,3.35,4.35,5,5.55,6.4,7.2,7.9,8.8,9.7,10.18,11,11.7,12.5,13.25,14.44,15.24,15.77,16.65,17.6,18.4,19.55,20.33,21.7,22.8,23.98,24.7,25.84,26.6,27.25,27.8,28.75,29.7,30.67,31.54,32.65,33.5,34.45,35.3,36.25,37.3,37.8,38.5,39.35,40.6,41.2,42.4,43.9,45,46.4,47.98];
const times=opt.at?String(opt.at).split(',').map(Number):opt.beats?beats:Array.from({length:48},(_,i)=>i);
if(opt.all)times.push(...beats);
const ids=[...new Set(times.map(t=>Math.round(t*60)))].sort((a,b)=>a-b);
if(opt.repeat)ids.push(...(opt.repeat===true?[0,780,1065,2262,2879,0]:String(opt.repeat).split(',').map(t=>Math.round(t*60))));
const cfg=config({quality:'final',strict:true,...opt});
const folder=base+'/stills';
fs.mkdirSync(folder,{recursive:true});
const thumbs=[],checks=[],metrics=[],frameNames=[];
const start=Date.now();
await frames(cfg,async(capture,info,page)=>{
 fs.writeFileSync(base+'/device.json',JSON.stringify(info,null,2));
 fs.writeFileSync(base+'/cues.json',JSON.stringify(await page.evaluate(()=>window.cues),null,2));
 const timing=await capture(ids,async(i,buf)=>{
   const n=ids[i],time=(n/60).toFixed(3).padStart(6,'0'),file='t'+time+'.png';
   const key=n===2879?0:n;
   const sha=createHash('sha256').update(buf).digest('hex');
   const raw=sharp(buf,{raw:{width:cfg.width,height:cfg.height,channels:4}}).removeAlpha().flip().resize(cfg.w,cfg.h,{kernel:sharp.kernel.lanczos3});
   const png=await raw.png({compressionLevel:3}).toBuffer();
   const prev=metrics.find(m=>m.key===key);
   if(prev){
     const a=await sharp(png).raw().toBuffer();
     const b=await sharp(path.join(folder,prev.file)).raw().toBuffer();
     let count=0,sum=0,peak=0;
     for(let j=0;j<a.length;j++){
      const d=Math.abs(a[j]-b[j]);if(d){count++;sum+=d;peak=Math.max(peak,d);}
     }
     const test={n,key,rawMatch:sha===prev.sha,count,peak,mae:sum/a.length};checks.push(test);
     console.log('repeat',test);
     if(!test.rawMatch)fs.writeFileSync(path.join(folder,'repeat-'+i+'-'+file),png);
     return;
   }
   fs.writeFileSync(path.join(folder,file),png);
   const small=await sharp(png).resize(12,15).greyscale().raw().toBuffer();
   const luma=small.reduce((a,b)=>a+b,0)/small.length;
   if(luma<1||luma>254)throw Error('Frame outside luma range at '+time);
   if(n%60===0||!opt.all)thumbs.push(await sharp(png).resize(240,300,{fit:'fill'}).png().toBuffer());
   metrics.push({key,n,file,sha,luma});frameNames.push(file);
   console.log(file,'Y',luma.toFixed(1),'elapsed',((Date.now()-start)*.001).toFixed(1));
 });
 console.log(timing);
 fs.writeFileSync(base+'/inspect.json',JSON.stringify({timing,checks,metrics},null,2));
});
await grid(thumbs,Math.min(Number(opt.cols||8),thumbs.length),240,300,base+'/sheet.jpg');
if(opt.all){
 const tiles=[];for(const f of frameNames)tiles.push(await sharp(path.join(folder,f)).resize(200,250).png().toBuffer());
 await grid(tiles,10,200,250,base+'/beats.jpg');
}
if(checks.some(q=>!q.rawMatch)){console.warn('Nondeterministic readback. Inspect repeat frames.');process.exitCode=2}
