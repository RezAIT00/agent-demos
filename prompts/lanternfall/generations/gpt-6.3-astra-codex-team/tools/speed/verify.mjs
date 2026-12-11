import {frames as serial} from '../transport/stream.mjs'
import {frames as queued} from './frames.mjs'
import {config} from '../capture.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const cfg=config({quality:'final',stubs:'all'})
const ids=[0,1,5,17,50,90,120,200,1000,132,100,17,10,0,1,5,1,0,2879]
const originals=new Map()
for(const [variant,frames] of Object.entries({serial,queued})){
 const run=frames(cfg,async(capture,info,page)=>{
   await page.evaluate(()=>{
     const gl=window.lantern.renderer.getContext()
     const read=gl.readPixels.bind(gl)
     window.checks=[]
     gl.readPixels=(...args)=>{
       read(...args)
       const snapshot=crypto.subtle.digest('SHA-256',args[6])
       window.checks.push(snapshot.then(hash=>Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')))
     }
   })
   const received=[],changes=[]
   await capture(ids,(i,data)=>{
     assert.equal(i,received.length)
     const id=ids[i]===2879?0:ids[i]
     received.push(createHash('sha256').update(data).digest('hex'))
     const ref=originals.get(id)
     if(!ref)originals.set(id,data)
     else if(!data.equals(ref)){
       let max=0,n=0
       for(let j=0;j<data.length;j++)if(data[j]!==ref[j]){n++;max=Math.max(max,Math.abs(data[j]-ref[j]))}
       changes.push({id,n,max})
     }
   })
   const expected=await page.evaluate(()=>Promise.all(window.checks))
   assert.deepEqual(received,expected)
   assert.equal(received.length,ids.length)
   console.log({variant,equal:expected.length,changes})
   if(variant==='queued'){
     await capture([10,20,22,30,40],(i)=>{if(i===1)throw Error('Mock sink failure')})
   }
 })
 if(variant==='queued'){await assert.rejects(run,/Mock sink failure/);console.log('Sink error propagation verified')}
 else await run
}
