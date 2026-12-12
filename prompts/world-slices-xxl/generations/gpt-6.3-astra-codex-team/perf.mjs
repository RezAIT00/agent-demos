import {open} from './scout.mjs'
import fs from 'node:fs'
let t=Date.now(),{page,browser}=await open(1920,1080,true,process.env.SOURCE||'world-slices-xxl.html')
let result={cold:Date.now()-t,version:browser.version(),renderer:await page.evaluate(()=>gpu),startup:await page.evaluate(()=>window.startup)}
try{
 for(let k of ['street','overview','train','macro','section']){
 await page.evaluate(k=>{live.choose(0);if(k==='train')live.perform('r');else if(k==='overview')live.perform('0');else live.arrive(k)},k)
 await page.waitForTimeout(k==='overview'?1610:350)
 result[k]=await page.evaluate(async()=>{
 let data=[]
 let start=await new Promise(ok=>requestAnimationFrame(ok)),last=start
 for(let i=0;i<126;i++){let a=await new Promise(ok=>requestAnimationFrame(ok));data.push(a-last);last=a}
 let s=[...data].sort((a,b)=>a-b)
 return {milliseconds:(last-start)/data.length,fps:data.length*1000/(last-start),max:s.at(-1),slowFrames:s.filter(n=>n>50).length,p95:s[Math.floor(s.length*.95)],size:[document.querySelector('canvas').width,document.querySelector('canvas').height]}
 })
 console.log(k,result[k])
 }
 fs.writeFileSync(process.env.OUT||'qa/perf.json',JSON.stringify(result,null,2))
}finally{await browser.close()}
