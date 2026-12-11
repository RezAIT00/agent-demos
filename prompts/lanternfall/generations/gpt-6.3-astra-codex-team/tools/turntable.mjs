import {args,config,withPage,snap,save,grid} from './capture.mjs';
const opt=args(),[role,object,file]=opt._;
if(!file)throw Error('node tools/turntable.mjs <role> <object> <out.png> [--final] [--width 1080] [--separate]');
const cfg=config({...opt,module:role,object});
const tiles=await withPage(cfg,async(page,check)=>{
 const tiles=[];
 for(const preset of ['2m','20m','full']){
   const shot=await snap(page,cfg,Number(opt.t||0),preset);check();tiles.push(shot);
   if(opt.separate)await save(shot,file.replace(/\.\w+$/,'-'+preset+'.png'));
 }
 return tiles;
});
await grid(tiles,3,cfg.w,cfg.h,file);