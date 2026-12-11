const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),path=require('path');
(async()=>{
let browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-gpu-vsync','--disable-frame-rate-limit']})
try{
let page=await browser.newPage({viewport:{width:1080,height:1350}});
await page.goto(pathToFileURL(path.resolve('pinball-city.mp4')).href,{waitUntil:'domcontentloaded'});
let result=await page.evaluate(async()=>{
 let v=document.querySelector('video');v.currentTime=0;v.playbackRate=1;v.muted=true;
 let start=performance.now(),seen=0,maxDt=0,last=0;
 function frame(now,{mediaTime}){seen++;maxDt=Math.max(maxDt,mediaTime-last);last=mediaTime;v.requestVideoFrameCallback(frame)}
 v.requestVideoFrameCallback(frame);await v.play();
 await new Promise((ok,err)=>{v.onended=ok;v.onerror=()=>err(Error(v.error.message));setTimeout(()=>err(Error('playback timed out '+v.currentTime)),52000)});
 let {totalVideoFrames,droppedVideoFrames}=v.getVideoPlaybackQuality();
 return {totalVideoFrames,droppedVideoFrames,elapsed:(performance.now()-start)/1000,seen,maxDt,duration:v.duration}
});console.log(result);fs.writeFileSync('work/playback.json',JSON.stringify(result,null,2))
}finally{await browser.close()}
})()
