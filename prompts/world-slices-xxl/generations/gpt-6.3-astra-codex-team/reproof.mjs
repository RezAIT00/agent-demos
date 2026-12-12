// Revisit all compared poses against an immutable copy of the delivery page.
// The image encoder and resolution are the same ones used in inspect.mjs.
import {open} from './scout.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const dir='review/final/',src=process.env.SOURCE||'world-slices-xxl.html'
const poses=Array.from({length:16},(_,i)=>['match','street','inside','action','back','macro'].map(k=>[String(i),k])).flat()
poses.push(...Array.from({length:8},(_,i)=>['s'+i,'section']),['s1','tomb'],['s3','reef'],['6','roof'],['6','bridge'],['9.7'],['100.1'],['51.25'],['51.49'])
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const report={build:hash(fs.readFileSync(src)),frames:[],changed:[]}
const {page,browser}=await open(1920,1080,false,src)
try{
 for(let [i,k] of (process.env.REVERSE==='1'?[...poses].reverse():poses)){
  let name=[i,k].filter(Boolean).join('-')+'.png',dest=dir+name
  await page.evaluate(async([i,k])=>{if(k)await book(i,k);else await renderAt(+i)},[i,k])
  let {payload,raw}=await page.evaluate(async()=>{
   const c=document.querySelector('canvas'),gl=c.getContext('webgl2')
   const data=new Uint8Array(c.width*c.height*4)
   gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
   const raw=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('')
   return {payload:c.toDataURL('image/png').split(',')[1],raw}
  })
  let data=Buffer.from(payload,'base64'),old=fs.existsSync(dest)?hash(fs.readFileSync(dest)):null,cur=hash(data)
  if(cur!==old){
   fs.writeFileSync('qa/transfers/'+name,data)
   report.changed.push(name)
  }
  report.frames.push({name,old,cur,raw})
 }
 fs.writeFileSync(process.env.REVERSE==='1'?'qa/reverse-bookmarks.json':'qa/reproof.json',JSON.stringify(report,null,1))
 console.log('Frames checked',report.frames.length,'Changed',report.changed)
}finally{await browser.close()}
