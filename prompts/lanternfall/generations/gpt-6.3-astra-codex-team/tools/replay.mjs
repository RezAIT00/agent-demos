// Validate the whole image at full internal precision, without encoding.
import sharp from 'sharp';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {config,args,ensure} from './capture.mjs';
import {frames} from './transport/stream.mjs';
const opt=args(),cfg=config({quality:'final',strict:!opt.stubs,...opt});
const list=(opt.at||'0,0,0,2,10,14.433,17,26,27.75,34.33,38,43,47,0,0,27.75,2,0,10,14.433,17,26,34.33,38,43,47,47.98333').split(',').map(t=>Math.round(Number(t)*60));
const originals=new Map(), records=[],hashes=new Map(),dir=opt._[0]||'out/qa/replay.json';
await frames(cfg,async (capture,info)=>{
  await capture(list,async(i,data)=>{
    const frame=list[i]===2879?0:list[i];
    const sha=createHash('sha256').update(data).digest('hex');
    const previous=hashes.get(frame);
    const match=previous===undefined||previous===sha;
    records.push({frame:list[i],sha,match,previous});
    if(!match||opt.verbose)console.log(i,list[i],sha.slice(0,10),previous?.slice(0,10),match);
    if(!previous){hashes.set(frame,sha);if(opt.diff)originals.set(frame,data)}
    if(!match&&opt.diff) {
      const ref=originals.get(frame),out=Buffer.alloc(cfg.width*cfg.height*3);
      let peak=0,changed=0,sum=0,x0=cfg.width,x1=0,y0=cfg.height,y1=0;
      for(let k=0;k<data.length;k+=4){
        const idx=k>>2,x=idx%cfg.width,y=cfg.height-1-(idx/cfg.width|0);
        const d=Math.max(Math.abs(data[k]-ref[k]),Math.abs(data[k+1]-ref[k+1]),Math.abs(data[k+2]-ref[k+2]));
        if(d){changed++;peak=Math.max(d,peak);sum+=d;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
        const grey=(data[k]+data[k+1]+data[k+2])*.084;
        out[idx*3]=d?255:grey;out[idx*3+1]=d?Math.min(255,10*d):grey;out[idx*3+2]=d?0:grey;
      }
      console.log({frame,peak,changed,sum,x0,x1,y0,y1});
      await sharp(out,{raw:{width:cfg.width,height:cfg.height,channels:3}}).flip().resize(540).png().toFile(ensure('out/qa/delta/'+frame+'-'+i+'.png'));
    }
  });
});
const fail=records.filter(x=>!x.match);
console.log('Verified',records.length-hashes.size,'repeated frames;',fail.length,'mismatches');
fs.writeFileSync(ensure(dir),JSON.stringify(records,null,2));
if(fail.length)process.exitCode=2;
