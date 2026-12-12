import {chromium} from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
let browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist','--use-angle=d3d11','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
async function review(which){
 let name=(process.env.MUXDIR||'')+'world-slices-xxl'+(which==='wide'?'':'-vertical')+'.mp4'
 let page=await browser.newPage({viewport:{width:1280,height:720}})
 const shell=path.resolve('qa/playback.html')
 fs.writeFileSync(shell,'<!doctype html><html lang="en"><meta charset="utf-8"><title>Film review</title><style>*{margin:0;background:#000}video{object-fit:contain;width:100vw;height:100vh;display:block}</style><body><video playsinline preload="auto"></video></body></html>')
 await page.goto(pathToFileURL(shell).href)
 await page.evaluate(src=>new Promise((ok,bad)=>{const v=document.querySelector('video');v.oncanplay=()=>ok();v.onerror=()=>bad(v.error);v.src=src}),pathToFileURL(path.resolve(name)).href)
 let answer=await page.evaluate(async()=>{
 const v=document.querySelector('video')
 v.volume=1;v.muted=false
 let ac=new AudioContext(),src=ac.createMediaElementSource(v),an=ac.createAnalyser(),mute=ac.createGain();mute.gain.value=1
 src.connect(an);an.connect(mute);mute.connect(ac.destination);await ac.resume()
 let buf=new Float32Array(an.fftSize),bands=[],p=performance.now()
 let presented=0,gaps=0,last=0,largest=0;function show(now,q){presented++;if(last&&q.mediaTime-last>.024)gaps++;largest=Math.max(largest,q.mediaTime-last);last=q.mediaTime;if(!v.ended)v.requestVideoFrameCallback(show)}v.requestVideoFrameCallback(show)
 await v.play()
 let id=setInterval(()=>{
 an.getFloatTimeDomainData(buf);let rms=Math.sqrt(buf.reduce((a,b)=>a+b*b,0)/buf.length)
 bands.push([v.currentTime,rms])
 },250)
 await new Promise((resolve,reject)=>{v.onended=resolve;v.onerror=()=>reject(v.error)})
 clearInterval(id)
 let q=v.getVideoPlaybackQuality()
 return {duration:v.duration,wall:(performance.now()-p)*.001,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,rate:v.playbackRate,sampleRate:ac.sampleRate,presented,gaps,largest,bands}
 })
 fs.writeFileSync('qa/'+(process.env.MUXDIR?'checked-':'')+which+'-playback.json',JSON.stringify(answer));console.log(which,answer.wall,answer.frames,answer.dropped,'maxRMS',Math.max(...answer.bands.map(b=>b[1])))
 await page.close()
}
try{for(let mode of process.argv.slice(2).length?process.argv.slice(2):['wide','vertical'])await review(mode)}finally{await browser.close()}
