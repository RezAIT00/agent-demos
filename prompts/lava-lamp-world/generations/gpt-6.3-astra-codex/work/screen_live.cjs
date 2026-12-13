const fs=require("fs"),{chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),crypto=require('crypto');
(async()=>{
 const b=await chromium.launch({headless:true,channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 try{
  const p=await b.newPage({viewport:{width:1080,height:1350}});
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  let url=pathToFileURL(path.resolve('lava-lamp-world.html')).href;
  let start=Date.now();await p.goto(url);await p.evaluate(()=>ready);let startup=(Date.now()-start)/1e3;
  const check=await p.evaluate(async()=>{
   let c=document.querySelector('canvas'),g=c.getContext('webgl2'),gpu=g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
   let wav=await renderAudio(),digest=await crypto.subtle.digest('SHA-256',wav);
   return {gpu,canvas:[c.width,c.height],visibleText:document.body.innerText.trim(),wav_sha256:[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')}
  });
  if(check.wav_sha256!==crypto.createHash('sha256').update(fs.readFileSync('work/score.wav')).digest('hex')||check.visibleText||/swiftshader/i.test(check.gpu))throw Error('Playback environment or soundtrack mismatch');
  await p.click('button');
  const screen=await p.evaluate(()=>new Promise((resolve,reject)=>{
    const st=performance.now(),bins=Array(40).fill(0),gaps=[];
    let prev=st;
    const cb=()=>{
      const ms=performance.now();
      if(ms-st>46000)return reject(new Error('timeout'));
      if(stats.exploring){
        gaps.sort((a,b)=>a-b);
        return resolve({samples_per_film_second:bins,min:Math.min(...bins),avg:bins.reduce((a,b)=>a+b)/40,frame_interval_ms_p95:gaps[Math.floor(gaps.length*.95)],frame_interval_ms_p99:gaps[Math.floor(gaps.length*.99)],max_frame_interval_ms:gaps.at(-1),elapsed_s:(ms-st)/1e3,explore:stats.exploring})
      }
      if(Number.isFinite(stats.t)&&stats.t<40)bins[Math.floor(stats.t)]++;
      gaps.push(ms-prev);prev=ms;
      requestAnimationFrame(cb)
    };requestAnimationFrame(cb)
  }));
  console.log(screen);
  for(let i=0;i<8;i++)await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(340);let minPower=await p.evaluate(()=>stats.power);
  for(let i=0;i<8;i++)await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(340);let maxPower=await p.evaluate(()=>stats.power);
  let picked=-1;
  for(let [x,y] of [[545,606],[583,575],[492,624],[476,657],[541,719],[538,507]]){
    await p.mouse.click(x,y);await p.waitForTimeout(75);
    picked=await p.evaluate(()=>stats.follow);if(picked>=0)break
  }
  const report={startup,...check,...screen,minPower,maxPower,picked,errors};
  console.log(report); fs.writeFileSync('work/realtime.json',JSON.stringify(report,null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

