const fs=require('fs'),browser=require('./browser.cjs');
browser('',async (page,system)=>{
let errors=[];page.on('pageerror',e=>errors.push(e.message));const check=()=>page.evaluate(()=>stats());
let evidence={...system};let run=async n=>page.evaluate(async n=>{
 let start=performance.now(),times=[],frames=stats().liveFrames;
 for(let i=0;i<n;i++)times.push(await new Promise(resolve=>requestAnimationFrame(resolve)));
 return {renderedFps:1000*(stats().liveFrames-frames)/(performance.now()-start),meanFps:1000*(n-1)/(times.at(-1)-times[0]),p95ms:times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)[Math.floor(n*.95)],...stats()}
},n);
await page.locator('button').click();evidence.playback=await run(100);await page.keyboard.press('Space');evidence.pause=await check();await page.keyboard.press('e');await page.mouse.move(520,670);await page.mouse.down();await page.mouse.move(624,755,{steps:6});await page.mouse.up();await page.mouse.wheel(0,-284);await page.mouse.click(515,626);evidence.explore=await run(80);
await page.keyboard.press('p');await page.keyboard.down('ArrowDown');await run(45);evidence.plunger=await check();await page.keyboard.up('ArrowDown');
await page.keyboard.down('ShiftLeft');await page.keyboard.down('/');evidence.game=await run(90);await page.keyboard.up('/');await page.keyboard.up('ShiftLeft');await page.keyboard.press('c');await page.keyboard.press('n');evidence.street=await run(80);
await page.keyboard.press('t');evidence.replay=await run(8);evidence.errors=errors;
console.log(evidence);fs.writeFileSync('work/live-test.json',JSON.stringify(evidence,null,2))})

