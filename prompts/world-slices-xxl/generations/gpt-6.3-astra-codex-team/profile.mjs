import {open} from './scout.mjs'
import {bundle} from './build.mjs'
import fs from 'node:fs'
process.env.MEASURE='1'
let file='review/director/profile.html',lock='review/gpu.lock'
await bundle(file)
let session
while(true){try{fs.writeFileSync(lock,JSON.stringify({id:'profile',pid:process.pid}),{flag:'wx'});break}catch{await new Promise(r=>setTimeout(r,300))}}
try{
 session=await open(1920,1080,false,file);let {page}=session
 if(process.env.ATLAS)fs.writeFileSync("qa/atlas.json",await page.evaluate(()=>JSON.stringify(getAtlas())))
 if(process.env.ACTORS)console.log(JSON.stringify(await page.evaluate(()=>profileActors())))
 console.log('t rail act matrix select cpu total drawcalls kTris nodes actors lods')
 for(let t of [0,1.6,9.46,15,21.7,39,47.3,55.3,71,94,96.4,101,122.43,126.78,135.2,159.8,174,190]){
  console.log(t,...await page.evaluate(t=>window.profileAt(t),t))
 }
 console.log('no draw',...await page.evaluate(()=>window.profileAt(9.5,20,true)))
}finally{await session?.browser.close();fs.unlinkSync(lock)}
