require('./make.cjs');const browser=require('./browser.cjs'),fs=require('fs');
browser('?render=1',async page=>{
let s=await page.evaluate(async()=>{let bytes=new Uint8Array(await renderAudio()),r=[];for(let i=0;i<bytes.length;i+=32766)r.push(btoa(String.fromCharCode(...bytes.subarray(i,i+32766))));return r.join('')});
fs.writeFileSync("work/song.wav",Buffer.from(s,'base64'))})
