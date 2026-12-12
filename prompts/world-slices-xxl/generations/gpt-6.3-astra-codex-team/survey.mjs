// Run against an already-built page. This tool never builds or edits the film.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {parseArgs} from 'node:util'
import {setTimeout as pause} from 'node:timers/promises'
import {open} from './scout.mjs'

const {values}=parseArgs({options:{
  file:{type:'string',default:'world-slices-xxl.html'},out:{type:'string'},
  mode:{type:'string'},start:{type:'string'},end:{type:'string'},steps:{type:'string'},
  radius:{type:'string'},threshold:{type:'string'},help:{type:'boolean'}
}})
if(values.help){
 console.log('node survey.mjs [--file page.html] [--out report.json] [--mode wide|vertical] [--start seconds] [--end seconds] [--radius 5] [--threshold 0.39] [--steps 720]')
 process.exit(0)
}
const file=values.file,partial=!!(values.mode||values.start||values.end||values.file!=='world-slices-xxl.html')
const out=values.out??(partial?'review/survey/partial.json':'qa/clearance.json')
const options={mode:values.mode,progress:true}
if(values.mode&&!['wide','vertical'].includes(values.mode))throw Error('Mode must be wide or vertical')
for(const k of ['start','end','steps','radius','threshold'])if(values[k]!=null){
 options[k]=Number(values[k])
 if(!Number.isFinite(options[k])||options[k]<0)throw Error('Invalid --'+k)
}
if((options.start||0)>=(options.end??Infinity))throw Error('Expected start < end')
if(path.extname(out).toLowerCase()!=='.json')throw Error('The output must have a .json extension')
const lock='review/gpu.lock',ticket='review/'+Date.now()+'-'+process.pid+'.ticket'
const id='survey'
async function acquire(){
 fs.writeFileSync(ticket,id,{flag:'wx'})
 try{
  for(let i=0;;i++){
   const head=fs.readdirSync('review').filter(s=>s.endsWith('.ticket')).sort()[0]
   if(head&&'review/'+head!==ticket){
    const pid=Number(head.split('-')[1]?.split('.')[0])
    if(pid>0)try{process.kill(pid,0)}catch(e){if(e.code==='ESRCH')fs.rmSync('review/'+head,{force:true})}
   }else{
    try{fs.writeFileSync(lock,JSON.stringify({pid:process.pid,id}),{flag:'wx'});return}
    catch(e){if(e.code!=='EEXIST')throw e}
    try{
     const {pid}=JSON.parse(fs.readFileSync(lock,'utf8'))
     try{process.kill(pid,0)}catch(e){if(e.code==='ESRCH')fs.unlinkSync(lock)}
    }catch{}
   }
   if(i%100===0)console.log('Waiting for the shared GPU queue...')
   await pause(290)
  }
 }finally{fs.rmSync(ticket,{force:true})}
}
fs.accessSync(file,fs.constants.R_OK)
fs.mkdirSync('review/survey',{recursive:true})
await acquire()
let browser
try{
 const hash=()=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
 const sha256=hash()
 const session=await open(832,468,false,file)
 browser=session.browser
 // CPU geometry walk disables the renderer after this point.
 fs.unlinkSync(lock)
 if(hash()!==sha256)throw Error('Build changed while loading, run the survey again')
 const result=await session.page.evaluate(opt=>{
  if(typeof window.survey!=='function')throw Error('Page has no survey. Use the integrated build, since preview pages omit survey.js.')
  return window.survey(opt)
 },options)
 if(!result?.pairs?.length)throw Error('This page lacks the new survey. Rebuild before running it.')
 for(const mode of options.mode?[options.mode]:['wide','vertical']){
  const n=(mode==='wide'?192:24)*60,expected=Math.min(n,Math.ceil((options.end??192)*60))-Math.ceil((options.start||0)*60)
  if(result.report[mode]?.frames!==expected)throw Error('Incomplete frame coverage for '+mode)
 }
 const output={file,sha256,partial,options,...result}
 fs.mkdirSync(path.dirname(out),{recursive:true})
 const temp=out+'.'+process.pid+'.tmp'
 fs.writeFileSync(temp,JSON.stringify(output,null,2)+'\n')
 fs.renameSync(temp,out)
 console.log(out,result.stats)
 console.table(result.pairs.map(({pair,closedA,closedB,sliding,rolling,worst,film,forward,backward})=>({
  pair:pair.join('-'),closedA,closedB,sliding,rolling,worst,film:film.gap,at:film.worldTime,forward:forward.gap,backward:backward.gap})))
 console.log('Turn',result.turnCheck)
 for(const b of result.bounds)if(b.issues.length)console.warn('Blade',b.i,'envelope violations',b.issues.length,b.issues.slice(0,6))
 for(const [mode,r] of Object.entries(result.report)){
  console.log(mode,r.frames,'frames',r.counts,'nearest solid',r.minimum)
  const rows=r.hits.filter(h=>h.worst.category==='solid').map(({firstFrame,lastFrame,worst:w,crossings,clippedFrames})=>({
   start:firstFrame,end:lastFrame,at:w.t,m:w.distance,crossings,clippedFrames,blade:w.blade,mesh:w.mesh,instance:w.instance,
   eye:(w.faceXYZ||w.eye).join(',')}))
  if(rows.length)console.table(rows.slice(0,80))
 }
 if(result.coverage.unsupported.length||result.coverage.restPose.length)
  console.warn('Check coverage in JSON.',result.coverage.unsupported.length,'unsupported draws,',result.coverage.restPose.length,'unverified vertex programs')
}finally{
 try{await browser?.close()}finally{try{if(JSON.parse(fs.readFileSync(lock)).pid===process.pid)fs.unlinkSync(lock)}catch{}}
}
