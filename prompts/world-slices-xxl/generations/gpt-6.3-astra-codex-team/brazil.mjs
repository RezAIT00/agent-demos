import fs from 'node:fs'
import {bundle} from './build.mjs'
import {spawnSync} from 'node:child_process'
import {open,save} from './scout.mjs'
let dir=process.argv[2]||'review/Brazil',file=dir+'/rio.html'
fs.mkdirSync(dir,{recursive:true})
if(process.env.SOURCE)file=process.env.SOURCE
else await bundle(file,process.env.FULL?'all':'3')
let lock='review/gpu.lock'
while(true){try{fs.writeFileSync(lock,JSON.stringify({id:'Brazil',pid:process.pid}),{flag:'wx'});break}catch{await new Promise(r=>setTimeout(r,300))}}
try{
let {browser,page}=await open(1920,1080,false,file)
try{
 for(let k of ['match','street','inside','action','back']){
 await page.evaluate(k=>window.book(3,k),k)
 await save(page,dir+'/'+k+'.png',0)
 }
}finally{await browser.close()}
for(let mode of ['proof','bus']){
 let job=spawnSync(process.execPath,['capture.mjs',mode],{env:{...process.env,SOURCE:file,CHUNKDIR:dir},stdio:'inherit',windowsHide:true})
 if(job.status!==0)throw Error('failed '+mode)
}
}finally{fs.unlinkSync(lock)}
