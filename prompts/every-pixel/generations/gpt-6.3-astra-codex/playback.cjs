// Decode the delivered file at normal speed without opening a WebGL context.
const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),{resolve}=require('path');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-webgl','--disable-gpu','--disable-accelerated-video-decode','--autoplay-policy=no-user-gesture-required','--mute-audio']});
 try{
 let tab=await browser.newPage({viewport:{width:1080,height:1350}});
 await tab.goto(pathToFileURL(resolve('every-pixel.mp4')).href);
 let result=await tab.evaluate(async()=>{
  let v=document.querySelector("video");
  v.pause();v.controls=false;v.muted=true;v.currentTime=0;v.playbackRate=1;
  let now=performance.now(),samples=[],last=-1;
  v.requestVideoFrameCallback(function trace(t,data){
   let i=Math.floor(data.mediaTime);
   if(i!==last){samples.push({s:i,real:(t-now)*.001,media:data.mediaTime,presented:data.presentedFrames});last=i}
   if(!v.ended)v.requestVideoFrameCallback(trace)
  });
  let end=new Promise((res,rej)=>{v.onended=res;v.onerror=()=>rej(v.error);setTimeout(()=>rej(Error('time limit')),65000)});
  await v.play();await end;let q=v.getVideoPlaybackQuality();
  return {duration:v.duration,rate:v.playbackRate,elapsed:(performance.now()-now)*.001,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,samples}
 });
 fs.writeFileSync("work/playback.json",JSON.stringify(result,null,2));console.log({...result,samples:result.samples.length})
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

