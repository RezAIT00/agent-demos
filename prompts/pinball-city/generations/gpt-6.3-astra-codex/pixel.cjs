const fs=require('fs'),browser=require('./browser.cjs');
(async()=>{
 for(let i=0;i<2;i++) await browser('?render=1',async page=>{
 let a=await page.evaluate(async i=>{
 let canvas=document.querySelector("canvas"),gl=canvas.getContext('webgl2'),buf=new Uint8Array(canvas.width*canvas.height*4),out={};
 for(let t of i?[14,0,2,4,6,8,10,12,14,22,24,30,32,34,36]:[0,2,4,6,8,10,12,14,22,24,30,32,34,36]){
 renderAt(t);if(t<14)continue;
 gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);let hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buf))).map(x=>x.toString(16).padStart(2,'0')).join('');
 out[t+(out[t]?'r':'')]={hash,image:canvas.toDataURL('image/png').split(',')[1]}
 }
 return out},i);for(let [j,d] of Object.entries(a)){fs.writeFileSync('work/p'+i+'_'+j+'.png',Buffer.from(d.image,'base64'));console.log(i,j,d.hash.slice(0,14))}
 })
})()
