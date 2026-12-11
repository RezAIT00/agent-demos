// Isolate differences between long sequential WebGL playback and direct seeks.
import {config} from '../capture.mjs';
import {frames} from '../speed/frames.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const cfg=config({strict:true,quality:'final',crf:15,preset:'slow'});
const args=process.argv.slice(2);
const ids=args.flatMap(q=>{
 const [a,b]=q.split('-').map(Number);
 return b===undefined?[a]:Array.from({length:b-a+1},(_,i)=>a+i)
});
const refs=new Map(),counts=new Map(),result=[],hashes=JSON.parse(fs.readFileSync('out/readbacks.json')).metrics;
for(const i of ids)counts.set(i,1+(counts.get(i)||0));
await frames(cfg,async (capture)=>{
  await capture(ids,async (i,pix)=>{
   const frame=ids[i];
   const approved=hashes.find(m=>m.n===frame);
   if(!approved&&counts.get(frame)<2)return;
   const sha=createHash('sha256').update(pix).digest('hex');
   const test={frame,sha,approved:approved?.sha===sha};
   if(counts.get(frame)>1){
     if(!refs.has(frame))refs.set(frame,pix);
     else{
       const other=refs.get(frame);
       let sum=0,peak=0,count=0,minX=cfg.width,maxX=0,minY=cfg.height,maxY=0;
       for(let j=0;j<pix.length;j+=4){
         const d=Math.max(...[0,1,2,3].map(ch=>Math.abs(other[j+ch]-pix[j+ch])));
         if(d){
           const x=(j/4)%cfg.width,y=cfg.height-1-Math.floor(j/(4*cfg.width));
           count++;sum+=d;peak=Math.max(peak,d);
           minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);
         }
       }
       test.delta={sum,count,peak};if(count)test.delta.bounds=[minX,minY,maxX,maxY];
     }
   }
   result.push(test);console.log(frame,sha.slice(0,10),test.approved,test.delta??'');
  });
});
fs.writeFileSync('out/checks/stress-'+ids[0]+'.json',JSON.stringify(result,null,2));
