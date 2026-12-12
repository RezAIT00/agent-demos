import {open} from './scout.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const src=process.env.SOURCE||'world-slices-xxl.html',file='qa/bookmark-raw.json'
let results={build:createHash('sha256').update(fs.readFileSync(src)).digest('hex'),trials:[]}
for(let j=0;j<2;j++){
 let {page,browser}=await open(1920,1080,false,src)
 try{
  const run=await page.evaluate(async ([trial,compare])=>{
   const poses=[[3,'match'],[8,'match'],[8,'action'],[8,'back'],[12,'street'],[13,'match'],[13,'action'],[13,'back']]
   const buffers=[],res=[]
   const gl=document.querySelector('canvas').getContext('webgl2')
   const orders=[[1,6,5,3,2,4,7,0],[4,0,1,7,2,5,3,6],[2,6,0,5,7,4,3,1]]
   if(trial)orders.reverse()
   for(let idx of orders){
    await renderAt(idx[0]===4?100.95:9.25)
    for(let i of idx){
     let a=poses[i],name=a.join('-')+'.png'
     await book(...a)
     const buf=new Uint8Array(1920*1080*4)
     gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,buf)
     let hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('')
     let first=buffers[i],changes=0,max=0,details=[]
     if(first)for(let m=0;m<buf.length;m++)if(buf[m]!==first[m]){
      changes++;max=Math.max(max,Math.abs(buf[m]-first[m]))
      if(details.length<15)details.push([1079-Math.floor(m/7680),Math.floor(m/4)%1920,m%4,first[m],buf[m]])
     }
     else{}
     if(!first)buffers[i]=buf
     let listed=compare[name]?.rowColumnChannelValues?.map(([r,c,k])=>buf[(1079-r)*7680+c*4+k])
     res.push({name,hash,first:!first,changes,max,details,listed})
    }
   }
   return res
  },[j,JSON.parse(fs.readFileSync('qa/bookmark-delta.json'))])
  results.trials.push(run)
  fs.writeFileSync(file,JSON.stringify(results,null,2))
  console.log('Distinct hashes',new Set(run.map(r=>r.hash)).size,'channel deltas',run.reduce((s,e)=>s+e.changes,0),'max difference',Math.max(...run.map(x=>x.max)))
 }finally{await browser.close()}
}
console.log('All sessions',new Set(results.trials.flat().map(r=>r.hash)).size)
