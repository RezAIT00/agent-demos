const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url')
;(async()=>{
 let browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-frame-rate-limit','--disable-gpu-vsync','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']})
 let p=await browser.newPage({viewport:{width:1080,height:1350}})
 await p.goto(pathToFileURL(process.cwd()+'/rose-window.mp4').href)
 let a=await p.evaluate(async()=>{
 let v=document.querySelector('video');v.pause();v.currentTime=0;v.playbackRate=1;v.muted=true
 let results=[],start=performance.now()
 let done=new Promise(r=>v.onended=r)
 function check(t,b){
   if(b.mediaTime>=results.length)results.push([b.mediaTime,b.presentedFrames])
   if(!v.ended)v.requestVideoFrameCallback(check)
 }
 v.requestVideoFrameCallback(check)
 await v.play();await done
 let {totalVideoFrames,droppedVideoFrames,corruptedVideoFrames}=v.getVideoPlaybackQuality()
 return {totalVideoFrames,droppedVideoFrames,corruptedVideoFrames,rate:v.playbackRate,wall:(performance.now()-start)/1000,results}
 })
 console.log(a);fs.writeFileSync('work/playback.json',JSON.stringify(a,null,2));await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
