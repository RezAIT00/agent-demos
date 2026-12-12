import {open} from './scout.mjs'
import fs from 'node:fs'
const names='Japan Egypt Iceland Brazil United-States India Australia Kenya Italy Norway Indonesia China Peru Mexico France Canada'.split(' ')
let {page,browser}=await open(1600,900,true)
try{
 await page.addStyleTag({content:'body>*:not(canvas){display:none!important}'})
 await page.evaluate(()=>{live.perform('f');live.perform(' ')})
 for(let i=0;i<16;i++){
 let prefix=(i<8?'A':'B')+(i%8+1)+'-'+names[i]
 for(let k of ['street','inside','macro',...(i<8?['section']:[]),'behind']){
 await page.evaluate(async([i,k])=>{
 live.choose(i);live.setPhase(i>7?1:0)
 let tick=()=>new Promise(r=>requestAnimationFrame(r))
 await tick();if(k==='behind')live.back(i);else live.arrive(k);await tick();await tick()
 },[i,k])
 await page.screenshot({path:(k==='behind'?'qa/':'stills/live/')+prefix+'-'+k+'.jpg',type:'jpeg',quality:95})
 }
 }
}finally{await browser.close()}
