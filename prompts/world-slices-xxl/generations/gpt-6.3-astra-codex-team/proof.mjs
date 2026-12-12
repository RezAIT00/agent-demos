import fs from 'node:fs'
import {bundle} from './build.mjs'
import {open,save} from './scout.mjs'
const [id,...args]=process.argv.slice(2)
if(!id||!/^[a-z0-9]+$/.test(id))throw Error('Use node proof.mjs 3 match inside etc')
if(fs.existsSync('review/critique-round1.md')){
 let row=fs.readFileSync('review/critique-round1.md','utf8').split('\n').find(s=>s.startsWith('| **'+id+' '))
 console.log('Independent visual review, please address in your next pass. See review/critique-round1.md.',row||'')
 if(id==='9'||id==='13')console.log('Urgent geometry fix on your scene, see review/survey/blocker.md')
}
const dir='review/'+id,full=process.env.FULL==='1',pw=+process.env.W||(full?1920:1280),ph=Math.round(pw*9/16)
fs.mkdirSync(dir,{recursive:true})
let file=dir+'/preview.html',lock='review/gpu.lock',b
await bundle(file,id)
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const ticket='review/'+Date.now()+'-'+process.pid+'.ticket'
fs.writeFileSync(ticket,id)
for(let i=0;;i++){
 let head=fs.readdirSync('review').filter(x=>x.endsWith('.ticket')).sort()[0]
 if(head&&'review/'+head!==ticket){
  try{process.kill(+head.split('-')[1].split('.')[0],0)}catch(e){if(e.code==='ESRCH')try{fs.unlinkSync('review/'+head)}catch{}}
  await pause(270);continue
 }
 try{fs.writeFileSync(lock,JSON.stringify({pid:process.pid,id}),{flag:'wx'});break}
 catch(e){if(e.code!=='EEXIST')throw e}
 try{let {pid}=JSON.parse(fs.readFileSync(lock));try{process.kill(pid,0)}catch(e){if(e.code==='ESRCH')fs.unlinkSync(lock)}}catch{}
 if(i%60===0)console.log('Waiting for the shared GPU...')
 await pause(230+160*Math.random())
}
fs.unlinkSync(ticket)
try{
 let {browser,page}=await open(pw,ph,false,file);b=browser
 console.log(await page.evaluate(()=>window.composition))
 let section=/^s[0-7]$/.test(id),target=['life','light'].includes(id)?3:section?id:+id
 const film=i=>i<8?12+8*i:124+8*(15-i)
 let list=args.length?args:(section?['section']:['match','street','inside'])
 for(let key of list.flatMap(k=>{
 if(k!=='film'&&k!=='reverse')return [k]
 let idx=section?+id.slice(1):target
 let a=film(idx+(k==='reverse'?8:0))
 return (section?[5.6,6,6.4,6.8,7.1]:[1.25,1.9,2.55,3.25,3.95,4.55,5.05]).map(v=>(a+v).toFixed(2))
 })){
 let [k,off]=key.split('@'),vert=/^v[0-9]/.test(k),t=vert?+k.slice(1):+k
 try{
 await page.evaluate(async ([w,h,vert,t,id,k,off])=>{window.size(vert?h:w,vert?w:h)
 if(Number.isFinite(t))await window.renderAt(t,vert?'vertical':'wide')
 else {if(k.includes('/'))[id,k]=k.split('/');await window.book(id,k,off==null?null:+off)}
 },[pw,ph,vert,t,target,k,off])
 let output=dir+'/'+key.replaceAll('/','-')+'.png'
 await save(page,output,0);console.log(output)
 }catch(e){console.error(e);process.exitCode=1}
 }
}finally{await b?.close();fs.unlinkSync(lock)}
