const run=require('./browser.cjs'),fs=require('fs');
run('?render=1', async page=>{
const out=await page.evaluate(async ()=>{
let canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2'),{width:w,height:h}=canvas,buf=new Uint8Array(w*h*4);
let h0=null,out=[];
for(let i of [840,840,0,840,120,840,1320,1440,1800,1920,2040]){
 renderAt(i/60);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);
 let hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf))).map(x=>x.toString(16).padStart(2,'0')).join('');
 if(!h0)h0=buf.slice();
 let n=0,max=0,d=0,x1=w,y1=h,x2=0,y2=0;
 if(i===840)for(let p=0;p<buf.length;p++)if(h0[p]!==buf[p]){let k=Math.abs(h0[p]-buf[p]);n++;max=Math.max(max,k);d+=k;let x=Math.floor(p/4)%w,y=Math.floor(p/4/w);x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y)}
 out.push({i,hash,n,max,d,x1,y1,x2,y2});
}
return out});
console.table(out);fs.writeFileSync('work/repeat.json',JSON.stringify(out,null,2))
})
