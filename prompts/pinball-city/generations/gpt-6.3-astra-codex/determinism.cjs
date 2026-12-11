const browser=require('./browser.cjs'),fs=require('fs');
browser('?render=1', async page=>{
const data=await page.evaluate(async()=>{
let cvs=document.querySelector('canvas'),gl=cvs.getContext('webgl2'),b=new Uint8Array(cvs.width*cvs.height*4),before={},list=[];
for(let t of [...Array.from({length:20},(_,i)=>2*i),17.2,28.4,34.93,37.9,39.96,2399/60,2,0,28.4,37.9,0,40,...Array.from({length:20},(_,i)=>[0,38-2*i]).flat()]){
renderAt(t);gl.readPixels(0,0,cvs.width,cvs.height,gl.RGBA,gl.UNSIGNED_BYTE,b);
let hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,'0')).join('');
let key=t>=2399/60?0:t,d=0,m=0,n=0;if(before[key]){let a=before[key];for(let i=0;i<b.length;i++)if(b[i]!==a[i]){let x=Math.abs(b[i]-a[i]);d+=x;m=Math.max(x,m);n++}}
else before[key]=b.slice();
list.push([t,hash,n,d/b.length,m])}
return list
});console.table(data);fs.writeFileSync('work/determinism.json',JSON.stringify(data,null,2))})
