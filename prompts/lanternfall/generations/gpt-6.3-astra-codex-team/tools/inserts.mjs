// Fixture close-ups use the production geometry. Units are metres, angles are degrees.
// Glass camera validated by the triangle-distance calculation in src/fighters/qa/check.mjs.
import {args,config,withPage,save,snap,grid} from './capture.mjs';
import sharp from 'sharp';
const opt=args(),dir=opt._[0]||'out/stills',tiles=[];
const setup=[
 ['fighters','warden',[
  ['canopy-2m','2.440302633,2.34,-5.07:0,1.59,-3.70:35'],
  ['nozzle-2m','engines', {fov:70}],
  ['gimbal','6.1,1.85,12.24:2.05,0,7.73:42'],
  ['twin-engines','-3.2,2.8,19:0,0,8:50'],
  ['interceptor','16,20,-22:0,0,.2:42'],
  ['interceptor-mid','8,5,-12:0,.7,-3.2:41']]],
 ['fighters','hollow',[
  ['thorn','16,22,-28:0,0,.3:44'],
  ['thorn-cockpit','-6,6,-14:0,.5,-3.5:46']]],
 ['hollow','flagship',[
  ['battleship-hull','268,145,77:13,36,178:42'],
  ['battleship-hull-2m','hull'],
  ['battleship','1180,1980,-2990:0,0,-175:35'],
  ['battleship-radiators','345,0,166:280,0,663:64']]],
 ['warden','carrier',[
  ['carrier-ring','394,195,553:0,12,162:55'],
  ['carrier-bay','126.5,1.75,-283:129,1,-237:60'],
  ['carrier-bridge','88,115,-505:4,74,-366:40']]]
];
for(const [role,object,lenses] of setup){
 if(opt.role&&role!==opt.role)continue;
 const cfg=config({quality:'final',module:role,object});
 await withPage(cfg,async(page,check)=>{
  for(const [file,preset,extra] of lenses){
    await page.evaluate(extra=>Object.assign(window.lantern.cfg,{fov:42},extra),extra||{});
    const data=await snap(page,cfg,role==='warden'?28:0,preset);check();
    await save(data,dir+'/'+file+'.png');
    tiles.push(await sharp(data).resize(260,325).png().toBuffer());
  }
 });
}
await grid(tiles,5,260,325,'out/qa/inserts.jpg');
