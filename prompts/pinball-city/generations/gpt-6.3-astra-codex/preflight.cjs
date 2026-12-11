require('./make.cjs');let fs=require('fs');require('./browser.cjs')('?render=1&draft=1&w=320',async page=>{
let out=await page.evaluate(()=>{
 let c=document.createElement("canvas");c.width=160;c.height=200;let x=c.getContext('2d',{willReadFrequently:true}),screen=document.querySelector('canvas'),r=[];
 for(let i=0;i<400;i++){renderAt(i/10);x.drawImage(screen,0,0,160,200);r.push(c.toDataURL('image/jpeg',.90).split(',')[1])}return r});
 fs.writeFileSync('work/pre.bin',Buffer.concat(out.map(s=>Buffer.from(s,'base64'))))})
