import {chromium} from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
let browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
async function review(which){
 let name=(process.env.MUXDIR||'')+'world-slices-xxl'+(which==='wide'?'':'-vertical')+'.mp4'
 let page=await browser.newPage({viewport:{width:1280,height:720}})
 await page.goto(pathToFileURL(path.resolve(name)).href)
 let answer=await page.evaluate(async()=>{
 const v=document.querySelector('video')
 v.pause();v.currentTime=0;v.volume=1;v.muted=false
 let ac=new AudioContext(),src=ac.createMediaElementSource(v),an=ac.createAnalyser(),mute=ac.createGain();mute.gain.value=0
 src.connect(an);an.connect(mute);mute.connect(ac.destination);await ac.resume()
 let buf=new Float32Array(an.fftSize),bands=[],p=performance.now()
 let cv=document.createElement('canvas');cv.width=80;cv.height=45;let g=cv.getContext('2d',{willReadFrequently:true})
 await v.play()
 let id=setInterval(()=>{
 an.getFloatTimeDomainData(buf);let rms=Math.sqrt(buf.reduce((a,b)=>a+b*b,0)/buf.length)
 g.drawImage(v,0,0,80,45)
 let x=g.getImageData(0,0,80,45).data,mean=x.reduce((s,n,i)=>i%4===3?s:s+n,0)/(80*45*3)
 bands.push([v.currentTime,rms,mean])
 },250)
 await new Promise((resolve,reject)=>{v.onended=resolve;v.onerror=()=>reject(v.error)})
 clearInterval(id)
 let q=v.getVideoPlaybackQuality()
 return {duration:v.duration,wall:(performance.now()-p)*.001,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,rate:v.playbackRate,bands}
 })
 fs.writeFileSync('qa/'+(process.env.MUXDIR?'checked-':'')+which+'-playback.json',JSON.stringify(answer));console.log(which,answer.wall,answer.frames,answer.dropped,'maxRMS',Math.max(...answer.bands.map(b=>b[1])))
 await page.close()
}
try{await Promise.all(['wide','vertical'].map(review))}finally{await browser.close()}
