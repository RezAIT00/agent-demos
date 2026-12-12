const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--enable-accelerated-video-decode','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});
try{
 const p=await browser.newPage({viewport:{width:1080,height:1350}});
 p.on('console',m=>console.log(m.text()));p.on('pageerror',e=>console.error(e));
 const html='work/screening.html';
 fs.writeFileSync(html,'<html><body style="margin:0"><video muted width=1080 height=1350 src="../lava-lamp-world.mp4"></video></body></html>');
 await p.goto(pathToFileURL(path.resolve(html)).href);
 await p.exposeFunction('reviewFrame',(id,image)=>fs.writeFileSync('work/review/play'+id+'.jpg',Buffer.from(image.split(',')[1],'base64')));
 let info=await p.evaluate(async()=>{
  const v=document.querySelector('video'),c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=1200;c.height=1200;
  const callbacks=[];let next=0,idx=0;
  const step=(ms,meta)=>{
    callbacks.push([meta.mediaTime,meta.presentedFrames]);
    if(meta.mediaTime+.009>=next){
      let j=idx%80;g.drawImage(v,j%10*120,Math.floor(j/10)*150,120,150);idx++;next=idx*.25;
      if(!(idx%80)){window.reviewFrame(idx/80,c.toDataURL('image/jpeg',.9));console.log('review',idx*.25);g.clearRect(0,0,1200,1200)}
    }
    if(!v.ended)v.requestVideoFrameCallback(step);
  };
  v.requestVideoFrameCallback(step);
  let t=performance.now();let end=new Promise(r=>v.onended=r);await v.play();await end;
  let quality=v.getVideoPlaybackQuality();
  return {rate:v.playbackRate,elapsed:(performance.now()-t)/1000,lastTime:v.currentTime,frames:quality.totalVideoFrames,dropped:quality.droppedVideoFrames,count:callbacks.length,inspected:idx}
 });
 console.log(info);fs.writeFileSync('work/playback.json',JSON.stringify(info));
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
