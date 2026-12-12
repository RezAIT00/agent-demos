import {open,save} from './scout.mjs'
import {bundle} from './build.mjs'
import fs from 'node:fs'
const dir='review/final/eye', measurement=dir+'/raycast.html'
fs.mkdirSync(dir,{recursive:true})
if(!process.argv.includes('--shoot')){
 process.env.EYE_CHECK='1'
 await bundle(measurement)
 let {page,browser}=await open(1920,1080,false,measurement)
 try{
 let samples=await page.evaluate(()=>bookList()[0].flatMap((_,i)=>['street','inside'].map(k=>footLevel(i,k))))
 fs.writeFileSync(dir+'/measurements.json',JSON.stringify(samples,null,1))
 console.table(samples.map(({i,key,samples,h})=>({i,key,h,samples:samples.join(' ')})))
 }finally{await browser.close()}
}
if(!process.argv.includes('--measure')){
 let samples=JSON.parse(fs.readFileSync(dir+'/measurements.json'))
 let {page,browser}=await open(1920,1080,false,process.env.SOURCE||'world-slices-xxl.html')
 try{
 for(let {i,key,h,v,b,f,t} of samples){
 if(!h||Math.abs(h-1.62)>.74)throw Error('Check floor for '+i+' '+key+' '+h)
 v[1]+=1.62-h
 await page.evaluate(([i,v,b,f,t])=>previewPose(i,[v,b,f],t),[i,v,b,f,t])
 await save(page,dir+'/'+i+'-'+key+'.png',0)
 }
 }finally{await browser.close()}
}
