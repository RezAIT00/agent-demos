// Evaluate the effect of entering the ocean fold at other local solar times.
import {withPage,snap,config,grid} from './capture.mjs';
const cfg=config({width:320,height:400,quality:'final',samples:1,strict:true});
const tiles=[];
await withPage(cfg,async(page,check)=>{
 for(const dir of [[.68,.46,-.57],[.97,.13,-.22],[.83,.17,.53],[.52,.193,.83]]) {
   await page.evaluate(dir=>{
    const {modules,scenes,renderer}=window.lantern;
    modules.sky.sunDir.fromArray(dir).normalize(); modules.planets.sun.copy(modules.sky.sunDir);
    if(!window.sunProbe){
      const render=renderer.render.bind(renderer);
      const key=scenes.near.children.find(o=>o.isDirectionalLight&&o.castShadow);
      renderer.render=(scene,cam)=>{
        if(scene===scenes.near&&key)key.position.copy(key.target.position).addScaledVector(modules.sky.sunDir,63);
        render(scene,cam);
      };
      window.sunProbe=true;
    }
   },dir);
   for(const t of [11.7,17.8,23.98,26.6,27.67,31.5,37.72,40.55]){tiles.push(await snap(page,cfg,t)); check()}
 }
});
await grid(tiles,8,320,400,'out/qa/solstice.jpg');
