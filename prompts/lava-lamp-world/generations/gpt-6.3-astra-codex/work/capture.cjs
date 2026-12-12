const {chromium}=require('playwright-core'),fs=require('fs'),http=require('http'),{spawn}=require('child_process'),{once}=require('events'),[,,mode='test',...args]=process.argv;
let pipe,port=40000+Math.floor(Math.random()*9900),start=Date.now(),page,browser;
const host=http.createServer(async(req,res)=>{
 if(req.method==='POST'){
  let buf=[];for await(const d of req)buf.push(d);let data=Buffer.concat(buf);
  if(req.url==='/audio')fs.writeFileSync('work/score.wav',data);
  else if(req.url.startsWith('/shot'))fs.writeFileSync('work/review/'+req.url.slice(5)+'.png',data);
  else if(!pipe.stdin.write(data))await once(pipe.stdin,'drain');
  res.end('ok');return
 }
 res.setHeader('Content-Type','text/html');res.end(fs.readFileSync('lava-lamp-world.html'))
});
(async()=>{
 host.listen(port,'127.0.0.1');browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--js-flags=--expose-gc','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-gpu-watchdog']});
 page=await browser.newPage({viewport:{width:1080,height:1350}});
 page.on('console',v=>{if(['warning','error','log'].includes(v.type()))console.log(v.text().substring(0,3200))});page.on('pageerror',v=>console.log(v.stack));
 let url='http://127.0.0.1:'+port+'/',test=mode==='test',live=mode==='live';
 await page.goto(url+(live?'':'?render=1'+(test?'&draft&w='+(process.env.W||648):'')));
 await page.evaluate(()=>window.ready);
 let gpu=await page.evaluate(()=>{let g=document.querySelector('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)});
 if(/swiftshader/i.test(gpu))throw Error(gpu);
 console.log(gpu,(Date.now()-start)/1000+'s');
 fs.writeFileSync('work/metrics.json',JSON.stringify(await page.evaluate(()=>window.data),null,2));
 if(mode==='film'){
  let s=+args[0]||0,n=+args[1]||2400,step=120;
  for(let i=s;i<n;i+=step){ if(fs.existsSync('work/pause'))break;
   let dest='work/chunks/'+String(i).padStart(4,'0')+'.mp4';
   if(fs.existsSync(dest))continue;
   let tmp=dest+'.part.mp4';
   pipe=spawn('ffmpeg',('-hide_banner -loglevel error -y -f rawvideo -pix_fmt rgba -s 1620x2025 -r 60 -i pipe:0 -an -vf vflip,scale=1080:1350:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p -c:v libx264 -crf 15 -profile:v high -preset fast -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart '+(i===2280?'-force_key_frames expr:eq(n,119) ':'')+tmp).split(' '),{stdio:['pipe','inherit','inherit']});
   let exit=once(pipe,'exit');
   await page.evaluate(async([i,end])=>{
    let g=document.querySelector('canvas').getContext('webgl2'),pixels=new Uint8Array(1620*2025*4);
    for(let j=i;j<end;j++){
     renderAt(j/60);g.readPixels(0,0,1620,2025,g.RGBA,g.UNSIGNED_BYTE,pixels);
     if(j%60===0)console.log('frame',j,Math.round(performance.now()));if(g.isContextLost())throw Error('lost GPU');
     if(j%10===0)window.gc(); await fetch('/data',{method:'POST',body:new Blob([pixels],{type:'application/octet-stream'})})
    }
   },[i,Math.min(n,i+step)]);
   pipe.stdin.end();if((await exit)[0])throw Error('ffmpeg failed');fs.renameSync(tmp,dest);console.log(dest,(Date.now()-start)/1000);
  }
 }else if(mode==='audio'){
  await page.evaluate(async()=>fetch('/audio',{method:'POST',body:await renderAudio()}).then(r=>r.text()))
 }else if(live){
  await page.click('button');await page.waitForTimeout(2500);console.log(await page.evaluate(()=>window.stats));
  await page.keyboard.press('e');await page.mouse.wheel(0,-150);await page.keyboard.press('ArrowDown');await page.waitForTimeout(750);console.log(await page.evaluate(()=>window.stats))
 }else{
 for(let st of args){
   let t=parseFloat(st);await page.evaluate(async([st,t])=>{renderAt(t);let data=await new Promise(r=>document.querySelector('canvas').toBlob(r));await fetch('/shot'+st,{method:'POST',body:data})},[st,t]);
   console.log(st,(Date.now()-start)/1000)
 }
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{pipe?.stdin.end();await browser?.close();host.close()})
