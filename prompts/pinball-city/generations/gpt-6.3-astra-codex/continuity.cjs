const fs=require('fs'),run=require('./browser.cjs');
run('',async p=>{
 const summary={errors:[]};p.on("pageerror",e=>summary.errors.push(e.message));
 await p.locator('button').click()
 let tests=await p.evaluate(async()=>{
 let results=[],prev=stats(),t=performance.now();
 for(let j=0;j<41;j++){
 await new Promise(r=>setTimeout(r,1000))
 let s=stats(),now=performance.now();results.push({at:s.time,mode:s.mode,rate:1000*(s.liveFrames-prev.liveFrames)/(now-t)});t=now;prev=s
 }
 return results
 });
 summary.bySecond=tests;summary.min=Math.min(...tests.map(q=>q.rate));summary.mean=tests.reduce((a,b)=>a+b.rate,0)/tests.length;
 summary.end=await p.evaluate(()=>stats().mode);
 await p.keyboard.press('p');
 summary.pad=await p.evaluate(async()=>{
 let buttons=Array.from({length:17},()=>({pressed:false}));Object.defineProperty(navigator,'getGamepads',{value:()=>[{buttons}]})
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 buttons[0].pressed=true;await wait(550);
 let draw=stats();buttons[0].pressed=false;buttons[3].pressed=true;buttons[4].pressed=true;await wait(170);
 let raised=stats();buttons[4].pressed=false;
 for(let i=0;i<3;i++){buttons[2].pressed=true;await wait(45);buttons[2].pressed=false;await wait(45)}
 return {charge:draw.pull,released:raised.pull,shot:raised.balls,camera:raised.ride,warning:stats().tilt}
 });
 console.log(summary.min,summary.mean,summary.end,summary.pad,summary.errors);
 fs.writeFileSync("work/continuity.json",JSON.stringify(summary,null,2))
})
