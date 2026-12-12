import fs from 'node:fs'
import {bundle} from './build.mjs'
import {open} from './scout.mjs'
let file='review/bench.html'
await bundle(file,'director')
while(true){try{fs.writeFileSync('review/gpu.lock',JSON.stringify({id:'bench',pid:process.pid}),{flag:'wx'});break}catch{await new Promise(r=>setTimeout(r,300))}}
let session
try{
 session=await open(1920,1080,false,file)
 let {page}=session
 console.log(await page.evaluate(()=>[window.composition,window.bookList()[0].map(x=>Object.keys(x||{}))]))
 for(let t of [0,1.45,9.45,14.6,24,31,39,47,55.55,63.4,71,96,101,122,127.8,135.6,144,151.4,159,166,175,182,190]){
 let n=+(process.env.N||4)
 let v=await page.evaluate(async([t,n])=>{
 let gl=document.querySelector('canvas').getContext('webgl2')
 await renderAt(t-.01);gl.finish();let start=performance.now()
 for(let i=0;i<n;i++)await renderAt(t+i/60)
 gl.finish();return [Math.round((performance.now()-start)*10/n)*.1,window.stats.calls,Math.round(window.stats.tri/1000)]
 },[t,n]);console.log(t,...v)
 }
}finally{await session?.browser.close();fs.unlinkSync('review/gpu.lock')}
