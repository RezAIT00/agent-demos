const {chromium}=require("playwright-core"),fs=require("fs");
const {pathToFileURL}=require("url"),path=require("path");
(async()=>{
 let b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 try{
 let page=await b.newPage({viewport:{width:1080,height:1350}});
 await page.goto(pathToFileURL(path.resolve('anima.mp4')).href,{waitUntil:'domcontentloaded'});
 await page.waitForSelector('video');let result=await page.evaluate(async()=>{
 let v=document.querySelector('video');
 v.pause();v.muted=true;v.playbackRate=1;
 if(v.readyState<3)await new Promise(r=>v.addEventListener('canplay',r,{once:true}));
 v.currentTime=0;
 if(v.seeking)await new Promise(r=>v.addEventListener('seeked',r,{once:true}));
 await new Promise(r=>setTimeout(r,300));
 let start=performance.now(),times=[],last=0,frames=0,misses=0;
 const tick=(now,info)=>{if(info.mediaTime>=last){times.push({time:info.mediaTime,clock:(now-start)/1000,frames:info.presentedFrames});last+=1}
 frames++;v.requestVideoFrameCallback(tick)};
 v.requestVideoFrameCallback(tick);
 const end=new Promise((r,j)=>{v.onended=()=>r(true);v.onerror=()=>j(Error(v.error.message));setTimeout(()=>r(false),55000)});
 await v.play();let ok=await end,stats=v.getVideoPlaybackQuality();
 return {ok,elapsed:(performance.now()-start)/1000,duration:v.duration,total:stats.totalVideoFrames,dropped:stats.droppedVideoFrames,corrupt:stats.corruptedVideoFrames,frames,times}
 });
 fs.writeFileSync("playback.json",JSON.stringify(result,null,2));console.log({...result,times:result.times.length});
 if(!result.ok)process.exitCode=1;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
