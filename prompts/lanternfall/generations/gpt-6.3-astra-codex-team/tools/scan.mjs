// A low-cost rehearsal of the whole timeline before committing the long final job.
import {config,args,ensure} from './capture.mjs';
import {frames} from './speed/frames.mjs';
import {analyze} from './qc/flashes.mjs';
import fs from 'node:fs';
const cfg=config({width:200,height:250,samples:1,strict:true,...args()});
const cells=[],means=[],large=[],start=Date.now();
const linear=Array.from({length:256},(_,v)=>(v/255)**2.4);
await frames(cfg,async capture=>{
 const ids=Array.from({length:2880},(_,i)=>i);
 for(let block=0;block<ids.length;block+=120){
   await capture(ids.slice(block,block+120),(i,data)=>{
     let mean=0;const cell=new Float32Array(cfg.width*cfg.height/25);
     for(let y=0,k=0;y<cfg.height;y++)for(let x=0;x<cfg.width;x++,k+=4){
       const v=.2126*linear[data[k]]+.7152*linear[data[k+1]]+.0722*linear[data[k+2]];
       cell[(y/5|0)*(cfg.width/5)+(x/5|0)]+=v/25;mean+=v;
     }
     const prev=cells.at(-1);
     if(prev){
       let d=0;for(let j=0;j<cell.length;j++)d+=Math.abs(cell[j]-prev[j]);
       large.push({t:(block+i)/60,delta:d/cell.length});
     }
     cells.push(cell);means.push(mean/(cfg.width*cfg.height));
   });
   console.log('Checked',block+120,'frames in',((Date.now()-start)/1000).toFixed(1),'s');
 }
});
const flashes=analyze(cells,means),worst=large.sort((a,b)=>b.delta-a.delta).slice(0,15);
console.log('Peak',flashes.peakPerSecond,flashes.broad.window,'quarter',flashes.quarter.peakPerSecond,'mean',flashes.meanExcursion.peakPerSecond,'worst steps',worst);
fs.writeFileSync(ensure('out/qa/scan.json'),JSON.stringify({means,worst,flashes},null,2));
