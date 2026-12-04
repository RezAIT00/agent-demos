import {chromium} from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'capture','review');
fs.mkdirSync(out,{recursive:true});
const ctx=await chromium.launchPersistentContext(path.join(root,'capture','qa-profile'),{executablePath:process.env.TITAN_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true,viewport:{width:960,height:540},args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-watchdog','--disable-component-update']});
const page=ctx.pages()[0],errors=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
try{
 const url=pathToFileURL(path.join(root,'titan-mech.html')).href;await page.goto(url+'?render=1&w=640');
 const hashes=new Map();
 for(let t of [0,3.17,7.11,11.66,14.37,3.17,14.37,0,11.66,7.11]){
  const png=await page.evaluate(t=>{renderFrame(t);return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},t);
  const hash=createHash('sha256').update(Buffer.from(png,'base64')).digest('hex');
  if(hashes.has(t)&&hashes.get(t)!==hash)throw Error('Random-access mismatch at '+t);
  hashes.set(t,hash);
 }
 // Drive the interactive entry point and its registered input handlers with a controlled RAF clock.
 await page.addInitScript(()=>{window.qaFrames=[];window.requestAnimationFrame=cb=>(qaFrames.push(cb),qaFrames.length)});
 await page.goto(url);await page.evaluate(()=>{qaFrames.shift()(1000);renderFrame(5.02)});
 const start=await page.evaluate(()=>gaitState());
 await page.keyboard.down('KeyW');await page.keyboard.down('KeyD');await page.keyboard.down('ShiftLeft');await page.evaluate(()=>renderFrame(7.65));await page.keyboard.up('KeyD');
 const run=await page.evaluate(()=>({v:st.v,heading:st.heading,steps:st.stepNo,root:st.root}));
 if(run.v<12||Math.abs(run.heading)<.2||run.steps<2)throw Error('Drive/steer/run failed');
 await page.keyboard.press('KeyF');await page.keyboard.press('KeyC');await page.keyboard.press('KeyH');
 await page.mouse.move(400,200);await page.mouse.down();await page.mouse.move(470,164);await page.mouse.up();
 await page.evaluate(()=>renderFrame(8.25));const toggles=await page.evaluate(()=>({cockpit:ctrl.cockpit,debug:ctrl.debug,hidden:help.hidden,look:ctrl.lookX}));
 if(!toggles.cockpit||!toggles.debug||!toggles.hidden||!toggles.look)throw Error('Camera/telemetry/overlay controls failed');
 await page.keyboard.press('KeyC');await page.keyboard.press('KeyF');await page.evaluate(()=>renderFrame(21.75));
 const archives=await page.evaluate(()=>st.older.length);if(archives<1)throw Error('Older footprint archive did not update');
 await page.keyboard.up('ShiftLeft');await page.keyboard.up('KeyW');await page.mouse.click(475,425);
 const goal=await page.evaluate(()=>ctrl.goal);if(!goal)throw Error('Terrain pick failed');
 await page.evaluate(()=>renderFrame(22.8));await page.keyboard.press('KeyR');
 const restart=await page.evaluate(()=>({tick:st.tick,steps:st.stepNo,old:st.older.length,goal:ctrl.goal,error:gl.getError()}));
 if(restart.tick||restart.steps||restart.old||restart.error)throw Error('Reset or WebGL error '+JSON.stringify(restart));
 if(errors.length||requests.length)throw Error(JSON.stringify({errors,requests}));
 const report={adapter:start.render,instanceCounts:await page.evaluate(()=>({world:Object.values(worldB).reduce((a,g)=>a+g.n,0),moving:Object.values(machineB).reduce((a,g)=>a+g.n,0)})),randomAccessSha256:Object.fromEntries(hashes),interactive:{run,toggles,archivedFootprints:archives,clickedGoal:goal,restart},pageRequests:requests,errors};
 fs.writeFileSync(path.join(out,'page-verification.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await ctx.close()}

