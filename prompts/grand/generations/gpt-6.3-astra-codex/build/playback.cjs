const {chromium}=require('playwright-core'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling']})
 try{
 const page=await browser.newPage({viewport:{width:480,height:600}})
 const port=41000+Math.floor(Math.random()*8650)
 const server=require('http').createServer((req,res)=>{
 if(req.url==='/grand.mp4'){
 const size=fs.statSync('grand.mp4').size,range=req.headers.range||'bytes=0-',start=Number(range.split('=')[1].split('-')[0])
 res.writeHead(206,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+(size-1)+'/'+size,'Content-Length':size-start})
 fs.createReadStream('grand.mp4',{start}).pipe(res)
 }else{res.setHeader('Content-Type','text/html');res.end('<style>body{margin:0}</style><video width=480 height=600 muted playsinline src="/grand.mp4"></video>')}
 }).listen(port,'127.0.0.1')
 server.unref();page.on('pageerror',e=>console.error(e.message))
 await page.goto('http://127.0.0.1:'+port)
 const result=await page.evaluate(async()=>{
 let v=document.querySelector('video');v.playbackRate=1;v.muted=true
 let changes=[],c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
 c.width=72;c.height=90;let last
 let tick=(_,meta)=>{
 ctx.drawImage(v,0,0,72,90);let data=ctx.getImageData(0,0,72,90).data
 if(last){let diff=0;for(let i=1;i<data.length;i+=4)diff+=Math.abs(data[i]-last[i]);changes.push([meta.mediaTime,diff/6480])}
 last=data;if(!v.ended)v.requestVideoFrameCallback(tick)
 }
 let t=performance.now();v.requestVideoFrameCallback(tick)
 await new Promise((resolve,reject)=>{v.onended=resolve;v.onerror=()=>reject(Error(v.error.message));v.play()})
 let quality=v.getVideoPlaybackQuality()
 return {time:(performance.now()-t)/1000,duration:v.duration,rate:v.playbackRate,decoded:quality.totalVideoFrames,dropped:quality.droppedVideoFrames,callbacks:changes.length,largestChanges:changes.sort((a,b)=>b[1]-a[1]).slice(0,12)}
 })
 console.log(result);fs.writeFileSync('build/playback.json',JSON.stringify(result,null,2))
 }finally{await browser.close()}
})()
