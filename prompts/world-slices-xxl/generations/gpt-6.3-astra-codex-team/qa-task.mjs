import {spawn} from 'node:child_process'
import fs from 'node:fs'
import {bundle} from './build.mjs'
let lock='review/gpu.lock'
if(process.env.TRY==='1'){
 process.env.SOURCE='review/try-'+process.argv[2]+'.html'
 await bundle(process.env.SOURCE)
}
while(true){try{fs.writeFileSync(lock,JSON.stringify({id:'qa-'+process.argv[2],pid:process.pid}),{flag:'wx'});break}catch{await new Promise(r=>setTimeout(r,290))}}
try{
 let proc=spawn(process.execPath,process.argv.slice(2),{stdio:'inherit',windowsHide:true})
 process.exitCode=await new Promise(resolve=>proc.on('close',resolve))
}finally{fs.unlinkSync(lock)}
