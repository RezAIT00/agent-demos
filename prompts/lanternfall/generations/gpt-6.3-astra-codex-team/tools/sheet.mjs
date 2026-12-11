import {args,config,withPage,snap,save,grid} from './capture.mjs';
import sharp from 'sharp';
import path from 'node:path';
const opt=args(),[a,b,s,file]=opt._,start=+a,end=+b,step=+s;
if(!file||!(step>0&&end>=start))throw Error('node tools/sheet.mjs <from> <to inclusive> <step> <out.jpg> [--cols 6] [--width 432] [--tile 270] [--save dir]');
const cfg=config(opt,432),w=Number(opt.tile||Math.min(cfg.w,270)),h=Math.round(w*cfg.h/cfg.w);
const times=Array.from({length:1+Math.floor((end-start)/step+1e-7)},(_,i)=>Number((start+i*step).toFixed(8)));
const tiles=await withPage(cfg,async(page,check)=>{
 const tiles=[];
 for(const t of times) {
    const shot=await snap(page,cfg,t,opt.camera);check();
    if(opt.save)await save(shot,path.join(opt.save,'t'+t.toFixed(3).padStart(6,'0')+'.png'));
    tiles.push(await sharp(shot).resize(w,h).png().toBuffer());console.error('frame',t);
 }
 return tiles;
});
await grid(tiles,Math.min(Number(opt.cols||6),tiles.length),w,h,file);