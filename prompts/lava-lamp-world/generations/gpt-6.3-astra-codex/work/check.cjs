const fs=require('fs'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url'),crypto=require('crypto');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
 try{
 const p=await browser.newPage({viewport:{width:1080,height:1350}});
 p.on('pageerror',e=>console.error(e.stack));let url=pathToFileURL(require('path').resolve('lava-lamp-world.html')).href;
 await p.goto(url+'?render=1');await p.evaluate(()=>window.ready);
 let hashes=await p.evaluate(async()=>{
  const list=[0,2.5,16.7,35.6,24.1,2.5,0,2399/60,40];
  const g=document.querySelector('canvas').getContext('webgl2'),data=new Uint8Array(1620*2025*4);
  let out=[];for(let t of list){renderAt(t);g.readPixels(0,0,1620,2025,g.RGBA,g.UNSIGNED_BYTE,data);let hash=await crypto.subtle.digest('SHA-256',data);out.push([t,[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('')])}return out
 });console.log(hashes);
 if(hashes[0][1]!==hashes[7][1]||hashes[7][1]!==hashes[8][1]||hashes[0][1]!==hashes[6][1]||hashes[1][1]!==hashes[5][1])throw Error('inconsistent frame');
 let start=Date.now();await p.goto(url);await p.evaluate(()=>window.ready);let startup=(Date.now()-start)/1000;
 let result={startup,hashes};await p.click('button');await p.waitForTimeout(2200);
 result.playing=await p.evaluate(()=>({...stats}));await p.keyboard.press('Space');await p.waitForTimeout(100);
 result.paused=await p.evaluate(()=>stats.t);await p.waitForTimeout(140);if(await p.evaluate(()=>stats.t)!==result.paused)throw Error('pause');
 await p.keyboard.press('e');await p.keyboard.press('ArrowDown');await p.waitForTimeout(360);
 await p.mouse.move(540,695);await p.mouse.down();await p.mouse.move(655,750,{steps:8});await p.mouse.up();
 for(let i=0;i<17;i++){await p.mouse.wheel(0,-380);await p.waitForTimeout(30)}
 await p.waitForTimeout(750);result.explore=await p.evaluate(()=>({...stats}));
 await p.keyboard.press('t');await p.waitForTimeout(450);result.replay=await p.evaluate(()=>({...stats}));
 console.log(result);fs.writeFileSync('work/check.json',JSON.stringify(result,null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
