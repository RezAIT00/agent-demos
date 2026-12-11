// Parallel Blob POSTs. Each frame is one lossless immutable bottom-up RGBA buffer.
// Unlike an ArrayBuffer body, the Blob itself stays out of the debugging protocol.
import {randomBytes} from 'node:crypto'
import {withPage} from '../capture.mjs'

function readRGBA(req,size) {
  return new Promise((resolve,reject)=>{
    const bytes=Buffer.allocUnsafe(size)
    let offset=0
    req.on('data',chunk=>{chunk.copy(bytes,offset); offset+=chunk.length})
    req.on('end',()=>offset===size?resolve(bytes):reject(new Error('Truncated GPU readback')))
    req.on('error',reject)
  })
}

async function browserCapture({ids,width,height,secret,depth,reference}) {
  const renderer=window.lantern.renderer, gl=renderer.getContext()
  const bytes=new Uint8Array(width*height*4)
  const pending=[],abort=new AbortController()
  const retries=[]
  let read=0,render=0
  async function post(i){
    const reply=await fetch(secret+i,{method:'POST',body:new Blob([bytes]),signal:abort.signal})
    if(!reply.ok)throw new Error('Frame '+ids[i]+': '+await reply.text())
  }
  try {
    for(let i=0;i<ids.length;i++){
      // Headless Edge retains completed Blob wrappers up to its 2 GiB
      // backing-store limit unless we give V8 an explicit collection point.
      if(i%32===0 && window.gc){
        await Promise.all(pending.splice(0))
        window.gc()
      }
      const n=ids[i]
      // The inspection run hashes the review frames. On a GPU
      // rounding difference, repeat the actual exposure without touching
      // its pixels. Never accept a repeated take with a different hash.
      for(let attempt=0;;attempt++){
        let start=performance.now()
        await window.renderFrame(n===2879?0:n/60)
        if(renderer.getRenderTarget()||width!==gl.drawingBufferWidth||height!==gl.drawingBufferHeight)throw new Error('Unexpected framebuffer target or size')
        render+=performance.now()-start
        start=performance.now()
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        const code=gl.getError()
        if(code||gl.isContextLost())throw new Error('Readback failed at frame '+n+' glError '+code)
        read+=performance.now()-start
        if(!reference?.[n])break
        const digest=await crypto.subtle.digest('SHA-256',bytes)
        const sha=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
        if(sha===reference[n])break
        retries.push({frame:n,attempt:attempt+1,sha})
        if(attempt>=11)throw new Error('Review frame '+n+' changed. Check the scene before encoding.')
      }
      if(pending.length>=depth)await pending.shift()
      // Handle early errors in later requests before the head of the queue resolves.
      const done=post(i)
      done.catch(()=>abort.abort())
      pending.push(done)
    }
    await Promise.all(pending)
    return {read,render,retries}
  }finally{abort.abort()}
}

export async function frames(cfg,fn) {
  const {width,height}=cfg, size=width*height*4
  const depth=Math.min(5,Math.max(1,Math.trunc(Number(cfg.queueDepth))||3))
  let active
  async function receive(req,res){
    const state=active
    const index=Number(req.url.slice(state?.secret.length))
    if(!state||!Number.isSafeInteger(index)||index<state.next||index>=state.count||
       index>=state.next+depth||req.url!==state.secret+index||state.seen.has(index)||
       Number(req.headers['content-length'])!==size){
      res.writeHead(403); res.end(); return
    }
    state.seen.add(index)
    try {
      const data=await readRGBA(req,size)
      if(state!==active||state.error)throw state.error||Error('Capture closed')
      state.ready.set(index,{data,res})
      if(state.busy)return
      state.busy=true
      // Completion order of HTTP uploads may vary. Never expose it to the sink.
      try{
        while(state===active&&!state.error&&state.ready.has(state.next)){
          const i=state.next, job=state.ready.get(i)
          await state.sink(i,job.data)
          state.ready.delete(i)
          state.next++
          job.res.writeHead(204); job.res.end()
        }
      }finally{state.busy=false}
    }catch(e){
      state.error??=e
      for(const out of new Set([res,...Array.from(state.ready.values(),j=>j.res)])){
        if(!out.writableEnded){out.writeHead(500);out.end(String(e))}
      }
      state.ready.clear()
    }
  }
  return withPage(cfg,async(page,check,info)=>{
    async function capture(ids,sink,reference){
      if(active)throw Error('Overlapping capture jobs')
      const secret='/rgba/'+randomBytes(16).toString('hex')+'/'
      active={count:ids.length,sink,secret,next:0,seen:new Set(),ready:new Map()}
      try{
        const timing=await page.evaluate(browserCapture,{width,height,ids,secret,depth,reference})
        check()
        if(active.next!==ids.length)throw Error('Frame count mismatch')
        return timing
      }catch(e){throw active.error||e}
      finally{active=null}
    }
    return fn(capture,info,page)
  },receive)
}