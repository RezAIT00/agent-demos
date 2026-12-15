const {chromium}=require('playwright-core'),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{spawn}=require('child_process'),{once}=require('node:events');
const [mode="view",out="block",arg="0",last="40",rate="1"]=process.argv.slice(2),port=40100+Math.floor(Math.random()*9600);
let browser,ff,idx=0,folder="work/"+out,from=+arg,to=+last,video=mode==="film",w=video?1080:+(process.env.WIDTH||432);
let inOrder=new Map(),nextFrame=from,writing=false;
async function drainFrames(){
 if(writing)return;
 writing=true;
 while(inOrder.has(nextFrame)){
 let {res,buf}=inOrder.get(nextFrame);inOrder.delete(nextFrame++);
 if(!ff.stdin.write(buf))await once(ff.stdin,'drain');
 res.end('ok');
 }
 writing=false
}
let server=http.createServer(async (req,res)=>{
 if(req.method==='POST'){
  let parts=[];for await(let b of req)parts.push(b);
  let buf=Buffer.concat(parts);
  if(req.url.startsWith('/rgba/')){
   if(buf.length!==w*w*5)throw Error(buf.length);inOrder.set(+req.url.slice(6),{res,buf});await drainFrames();return;
  }else if(req.url==='/wav')fs.writeFileSync('work/music.wav',buf);
  else fs.writeFileSync(folder+'/'+req.url.slice(1),buf);
  res.end('ok')
 }else{res.setHeader('content-type','text/html');res.end(fs.readFileSync(process.env.PAGE||'every-pixel.html'))}
});
async function run(){
 server.listen(port,'127.0.0.1');await once(server,'listening');fs.mkdirSync(folder,{recursive:true});
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--use-angle=d3d11','--disable-background-timer-throttling','--ignore-gpu-blocklist','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 let page=await browser.newPage({viewport:{width:w,height:w*1.25}});
 await page.route("https://cdn.jsdelivr.net/**",r=>r.fulfill({path:'work/cache/'+r.request().url().split('/').pop(),contentType:"application/javascript",headers:{'access-control-allow-origin':'*'}}));
 let gpuFault=null;page.on('console',m=>{if(m.text().includes('Shader Error')||m.text().includes('INVALID_OPERATION'))gpuFault=Error(m.text());if(!m.text().includes('X3595'))console.log(m.text().slice(0,3000))});page.on('pageerror',e=>console.log(e));
 const begin=Date.now();
 await page.goto('http://127.0.0.1:'+port+'/?'+(mode==='live'?'monitor=1':'render=1')+'&w='+w+'&ss='+(video?2:process.env.SS||1)+'&mb='+(process.env.MB||1));
 let gpu=await page.evaluate(async()=>{await ready;return window.gpu});if(!/4070 Ti/.test(gpu))throw Error(gpu);
 const readyTime=(Date.now()-begin)/1000;console.log('ready',readyTime);let counts=await page.evaluate(()=>window.stats);fs.writeFileSync("work/stats.json",JSON.stringify(counts,null,1));
 if(mode==="proof"||mode==='preflight'){ 
  let data=await page.evaluate(async()=>{
   let law=await window.audit();
   for(let t of [0,6,12.8,19.6,26.4,33.2,40,...law.random.map(r=>r.t)]){
    renderAt(t);let canvas=document.querySelector('canvas');
    let blob=await new Promise(r=>canvas.toBlob(r));
    await fetch('/f'+Math.round(t*1000000)+'.png',{method:'POST',body:blob})
   }
   return law
  });
  fs.writeFileSync('work/law.json',JSON.stringify(data,null,1));
  if(gpuFault)throw gpuFault;
  if(mode==='proof')return
 }
 if(mode==="survey"||mode==='preflight'){ 
 let report=[];
 for(let i=from;i<to;i+=6){
 let a=await page.evaluate((i)=>{renderAt(i/60);let canvas=document.querySelector('canvas'),g=canvas.getContext('webgl2'),p=new Uint8Array(canvas.width*canvas.height*4);
 g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,p);
 let bins=Array(12).fill(0),n=0,v=0,round=Array(12).fill(0);
 for(let k=0;k<p.length;k+=4){
 let r=p[k],b=p[k+2],a=p[k+1],m=Math.max(r,a,b),d=m-Math.min(r,a,b);v+=m;
 if(m<64||d<.35*m)continue;
 let h=m===r?(a-b)/d:m===a?2+(b-r)/d:4+(r-a)/d;h=60*(h<0?h+6:h);
 bins[Math.floor(h/30)%12]++;round[Math.floor(Math.round(h/2)/15)%12]++;n++;
 }
 let fractions=bins.map(k=>+(k/(n||1)).toFixed(5)),count=bins.filter(k=>k>=n*.03).length,coarse=round.filter(k=>k>=n*.03).length;
 let vbar=v/(p.length/4*255),passed=Math.min(count,coarse)>=(i<300?4:3)&&vbar>=(i<300?.3:.25);
 return {i,t:i/60,count,coarse,v:vbar,passed,fractions}
 },i);
 if(!a.passed||i%120===0)console.log(JSON.stringify(a));report.push(a)
 }
 fs.writeFileSync(folder+"/survey.json",JSON.stringify(report));
 if(gpuFault)throw gpuFault;
 if(mode==='survey')return;
 }
 if(mode==='fit'||mode==='trial'){
 let op=await page.evaluate(()=>window.calibrate());if(gpuFault)throw gpuFault;fs.writeFileSync("work/design.json",JSON.stringify(op));
 fs.writeFileSync("work/fitting.json",JSON.stringify(await page.evaluate(()=>window.audit()),null,1));if(mode==='fit')return;
 }
 if(mode==='live'||mode==='preflight'){
 let tReady=readyTime;
 if(mode==='preflight'){
   const start=Date.now();
   await page.goto('http://127.0.0.1:'+port+'/?monitor=1&w=1080');
   await page.evaluate(()=>ready);
   tReady=(Date.now()-start)/1000;
 }
 
 const info=()=>page.evaluate(()=>window.observation());
 const checkpoints={gpu,readyTime:tReady,w,h:w*1.25,opening:await page.evaluate(()=>({text:document.body.innerText.trim(),playVisible:!document.querySelector("button").hidden}))};
 await page.locator('button').click();
 await page.waitForFunction(()=>observation().mode==="play");
 await page.waitForFunction(()=>observation().mode==="explore",null,{timeout:65000});
 let D=checkpoints.full=await info();
 checkpoints.fps=1000*(D.n-1)/(D.last-D.first);
 const ck=async name=>{let a=await info();checkpoints[name]=[a.mode,a.paused,a.angle,a.distance,a.depth,a.world,a.elapsed]};
 await page.mouse.move(w*.43,w*.491);await page.mouse.down();await page.mouse.move(w*.609,w*.553,{steps:11});await page.mouse.up();
 await page.mouse.wheel(0,-372);await page.waitForTimeout(470);await ck("orbitAndZoom");
 await page.mouse.click(w*.483,w*.46);await page.waitForFunction(()=>observation().depth===1&&!observation().transition);await ck("down");
 await page.keyboard.press("Backspace");await page.waitForFunction(()=>!observation().transition);await ck("up");
 await page.keyboard.press("t");await page.waitForFunction(()=>observation().mode==="play"&&observation().elapsed>.48);
 await page.keyboard.press("Space");await page.waitForTimeout(270);await ck("pause");
 await page.keyboard.press("Space");await page.waitForTimeout(680);await ck("resume");
 await page.keyboard.press("e");await page.waitForTimeout(200);await ck("e");
 if(gpuFault)throw gpuFault;fs.writeFileSync(folder+'/live.json',JSON.stringify(checkpoints,null,1));console.log(JSON.stringify(checkpoints));return
 }
 if(mode==='checks'||(video&&(from===0||out==='piers'&&from===1200))){await page.evaluate(async()=>fetch('/wav',{method:'POST',body:await renderAudio()}).then(()=>1));fs.writeFileSync("work/law.json",JSON.stringify(await page.evaluate(async()=>await window.audit()),null,1));if(!video)return}
 if(mode==='music'||(video&&from===2000)){await page.evaluate(async()=>fetch('/wav',{method:'POST',body:await renderAudio()}).then(()=>1));if(!video)return}
 if(video){
  ff=spawn("ffmpeg",['-v','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size','1080x1350','-framerate','60','-i','pipe:0','-vf','vflip,scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p','-an','-c:v','libx264','-threads','8','-preset','fast','-profile:v','high','-crf','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',folder+'/'+from+'.tmp.mp4'],{stdio:['pipe','inherit','inherit']});
 }
 let times=arg.includes(',')?arg.split(',').map(Number):Array.from({length:Math.ceil((to-from)/Number(rate))},(_,j)=>from+j*Number(rate));
 for(let f of times){
 let t=video?f/60:f;
 await page.evaluate(async ({t,video,f})=>{
   renderAt(t);
   let canvas=document.querySelector('canvas'),g=canvas.getContext('webgl2');
   if(video){let a=new Uint8Array(canvas.width*canvas.height*4);g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,a);window.pipe??=[];pipe.push(fetch('/rgba/'+f,{method:'POST',body:a}).then(res=>res.text()));if(pipe.length>=4)await pipe.shift()}
   else {let blob=await new Promise(r=>canvas.toBlob(r));await fetch('/'+f+'.png',{method:'POST',body:blob})}
 },{t,video,f});
 if(gpuFault)throw gpuFault;
 if(idx++%30===0)console.log(out,f,((Date.now()-begin)/1000).toFixed(1))
 }
 if(video&&to===2399){
 let diff=await page.evaluate(()=>{let canvas=document.querySelector('canvas'),g=canvas.getContext('webgl2'),pic=t=>{renderAt(t);let a=new Uint8Array(1080*1350*4);g.readPixels(0,0,1080,1350,g.RGBA,g.UNSIGNED_BYTE,a);return a};
 let a=pic(2399/60),b=pic(0);return a.some((v,j)=>v!==b[j])});if(diff)throw Error("Closing render is different");
 console.log("Frame 2399 identical to frame 0. Copy opening IDR to avoid codec drift.");
 }
 if(video){await page.evaluate(async()=>{await Promise.all(window.pipe)});ff.stdin.end();if((await once(ff,'exit'))[0])throw Error("ffmpeg");fs.renameSync(folder+'/'+from+'.tmp.mp4',folder+'/'+from+'.mp4')}
 if(video&&(from===0||from===2000)){
   const start=Date.now();
   await page.goto("http://127.0.0.1:"+port+"/?w=1080");
   await page.evaluate(()=>ready);console.log("live ready",(Date.now()-start)/1000);
   await page.evaluate(async()=>await window.testLive());
 }
 console.log("elapsed",(Date.now()-begin)/1000)
}
run().catch(e=>{console.error(e);process.exitCode=1;if(ff)ff.stdin.end()}).finally(async()=>{if(browser)await browser.close();server.closeAllConnections();server.close()});






