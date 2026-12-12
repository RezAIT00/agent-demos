// Contact-pass renderer. Retain both the exact source and review frames for art direction.
import {open,save} from './scout.mjs'
import {bundle} from './build.mjs'
import fs from 'node:fs'
let name=process.argv[2]||'flight',dir='review/'+name,file=dir+'/world.html'
fs.mkdirSync(dir,{recursive:true})
if(process.env.SOURCE)file=process.env.SOURCE
else await bundle(file)
const lock='review/gpu.lock'
let list=(process.argv[3]||'flight').split(',')
let w=+process.env.W||640,h=w*9/16
let keys=[]
for(let group of list){
 if(group==='flight')keys.push(...Array.from({length:384},(_,i)=>i*.5))
 else if(group==='portrait')keys.push(...Array.from({length:48},(_,i)=>'v'+i*.5))
 else if(group==='section')keys.push(...Array.from({length:8},(_,i)=>'s'+i+'/section'))
 else if(['match','back','street','inside','macro','action'].includes(group))keys.push(...Array.from({length:16},(_,i)=>i+'/'+group))
 else keys.push(group)
}
while(true){try{fs.writeFileSync(lock,JSON.stringify({id:name,pid:process.pid}),{flag:'wx'});break}catch{await new Promise(r=>setTimeout(r,300))}}
let b
try{
 let {page,browser}=await open(w,h,false,file);b=browser
 fs.writeFileSync(dir+'/books.json',JSON.stringify(await page.evaluate(()=>window.bookList()),null,1))
 let len=0
 for(let key of keys){
 let k=String(key),vert=k[0]==='v',png=process.env.PNG==='1'
 try{
 await page.evaluate(async ([k,v,w,h])=>{
 const view=document.querySelector('canvas'),cw=v?h:w,ch=v?w:h
 if(view.width!==cw||view.height!==ch)window.size(cw,ch)
 if(k.includes('/')){let [id,pose]=k.split('/');await window.book(id,pose)}
 else await window.renderAt(v?+k.slice(1):+k,v?'vertical':'wide')
 },[k,vert,w,h])
 await save(page,dir+'/'+k.replace('/','-')+(png?'.png':'.jpg'),png?0:.95)
 if(++len%32===0)console.log(len,keys.length)
 }catch(e){console.error(k,e);process.exitCode=1}
 }
}finally{await b?.close();fs.unlinkSync(lock)}
