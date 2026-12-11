import {config} from '../capture.mjs'
import {frames as serial, encode} from '../transport/stream.mjs'
import fs from 'node:fs'
import {frames as queued} from './frames.mjs'
import {fileURLToPath} from 'node:url'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'

const cfg=config({quality:'final',stubs:'all'})
const count=Number(process.env.N || 24)
const ids=Array.from({length:count},(_,i)=>i)
for(const [source,frames] of Object.entries({serial,queued})){
 await frames(cfg,async capture=>{
   for(const mode of ['discard','encode']){
    const path=fileURLToPath(new URL('./'+source+'-'+process.pid+'-trial.mp4',import.meta.url))
    const start=performance.now(),enc=mode==='encode'?encode(cfg,path):null
    let n=0,push=0
    try{
      const {read,render}=await capture(ids,async(i,data)=>{
        assert.equal(i,n++);assert.equal(data.length,cfg.width*cfg.height*4)
        if(enc){
         const then=performance.now()
         await enc.push(data)
         push+=performance.now()-then
        }
      })
      const end=performance.now()
      if(enc)await enc.finish(n)
      assert.equal(n,ids.length)
      const finished=performance.now()
      console.log(JSON.stringify({source,mode,count,n,fps:n*1000/(finished-start),captureFps:n*1000/(end-start),msPerFrame:{render:render/n,read:read/n,push:push/n,endToEnd:(finished-start)/n}}))
    }catch(e){await enc?.abort();throw e}finally{if(enc)fs.rmSync(path,{force:true})}
   }
 })
}
