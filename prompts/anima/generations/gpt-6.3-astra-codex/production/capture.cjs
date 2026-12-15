const fs=require('fs'),http=require('http'),cp=require('child_process'),{chromium}=require('playwright-core');
const [mode='review',W='432',...arg]=process.argv.slice(2),w=+W,h=Math.round(w*1.25),port=40000+Math.floor(Math.random()*9900);
let ff,browser;
const server=http.createServer((req,res)=>{
 if(req.method!='POST'){res.setHeader("Content-Type","text/html; charset=utf-8");res.end(fs.readFileSync('anima.html'));return}
 if(!/^\/(video|music\.wav|review\/[\w.-]+\.(jpg|png))$/.test(req.url)){res.writeHead(404);res.end();return}
 let a=[];req.on('data',d=>a.push(d));req.on('end',()=>{let b=Buffer.concat(a);
 if(req.url==='/video'){ff.stdin.write(b,()=>res.end('ok'))}
 else{fs.writeFileSync(req.url.slice(1),b);res.end('ok')}
 })
});
async function execute(){
 await new Promise(r=>server.listen(port,'127.0.0.1',r));let start=Date.now();
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 const page=await browser.newPage({viewport:{width:w,height:h}});page.on('console',m=>console.log(m.text().slice(0,2400)));page.on('pageerror',e=>console.log(e.stack));
 await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({path:r.request().url().split('/').pop(),contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
 await page.goto('http://127.0.0.1:'+port+'/'+(mode.startsWith('live')?'':'?render=1&w='+w));
 await page.waitForFunction(()=>window.gpu||window.error,null,{timeout:20000});
 let gpu=await page.evaluate(()=>window.gpu);
 if(!/4070 Ti/i.test(gpu))throw Error('GPU '+gpu);
 await page.evaluate(()=>window.ready);
 console.log(gpu,await page.evaluate(()=>window.count),'ready',Date.now()-start);
 await page.evaluate(()=>{
 window.putData=async(url,body)=>{await fetch('/'+url,{method:'POST',body})};
 let c=document.querySelector('canvas'),g=c.getContext('webgl2'),b=new Uint8Array(c.width*c.height*4);
 window.grab=async(t,name)=>{renderAt(t);if(name==='pngpipe'){let png=await new Promise(r=>c.toBlob(r,'image/png'));await putData('video',png)}else if(!name){g.readPixels(0,0,c.width,c.height,g.RGBA,g.UNSIGNED_BYTE,b);await putData('video',b)}
 else await putData(name,await new Promise(r=>c.toBlob(r,name.endsWith('jpg')?'image/jpeg':'image/png',.965)))};
 });
 if(mode==='compare'||mode==='proof'){
 if(mode==='proof')await page.evaluate(async()=>putData('music.wav',await renderAudio()));
 let vals=await page.evaluate(async()=>{
 let a=[];for(let t of [0,7.42,19.2,33,7.42,38.2,33,38.2,0,2399/60,40]){
 renderAt(t);let c=document.querySelector('canvas'),g=c.getContext('webgl2'),b=new Uint8Array(c.width*c.height*4);
 g.readPixels(0,0,c.width,c.height,g.RGBA,g.UNSIGNED_BYTE,b);
 a.push([t,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join('')])
 }return a
 });console.log(vals);if(mode==='proof'){for(let i=0;i<400;i++)if(mode==='proof'||i%10===0||i>279&&i<=385)await page.evaluate(t=>grab(t,'review/h_'+t+'.jpg'),i/10)}fs.writeFileSync('reproducibility.json',JSON.stringify(vals,null,2))
 }else if(mode==='video'||mode==='draft'){let draft=mode==='draft';
 let a=Number(arg[0]),end=Number(arg[1]),file=draft?'review/draft.mp4':'chunk'+a+'.mp4';
 let png=!draft;
 let input=png?['-threads','4','-f','image2pipe','-framerate','60','-vcodec','png']:['-f','rawvideo','-pix_fmt','rgba','-s',w+'x'+h,'-r','60'];
 ff=cp.spawn('ffmpeg',['-loglevel','error','-y',...input,'-i','-','-vf',draft?'vflip,format=yuv420p':(png?'':'vflip,')+'scale=1080:1350:flags=lanczos:out_color_matrix=bt709,format=yuv420p','-an','-c:v','libx264','-threads','8','-profile:v','high','-preset',draft?'ultrafast':'fast','-crf','15','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',file],{stdio:['pipe','inherit','inherit']});
 let done=new Promise(r=>ff.on('exit',r));start=Date.now();
 for(let i=a;i<end;i++){await page.evaluate(([i,png])=>grab(i/60,png?'pngpipe':null),[i,png]);if((i+1)%60==0)console.log(i+1,(Date.now()-start)/1000)}
 ff.stdin.end();if(await done)throw Error('ffmpeg failed');
 }else if(mode==='audio'){await page.evaluate(async()=>putData('music.wav',await renderAudio()))}
 else if(mode==='liveFull'){
 let log={gpu,readyMs:Date.now()-start,count:await page.evaluate(()=>window.count),samples:[]};
 await page.click('button');
 for(let j=0;j<42;j++){
 await page.waitForTimeout(1000);
 let a=await page.evaluate(()=>({...state(),fps:liveStats.fps,average:liveStats.average}));
 log.samples.push(a);if(j%5===1)console.log(a.mode,a.clock,a.average);
 if(a.mode==='free')break
 }
 console.log('after movie',log.samples.at(-1));
 await page.keyboard.press('t');await page.waitForTimeout(6200);
 await page.keyboard.press('Space');log.pause=await page.evaluate(()=>state());
 await page.keyboard.press('e');await page.mouse.click(626,1007);
 await page.waitForTimeout(1400);log.track=await page.evaluate(()=>state());
 await page.mouse.move(432,524);await page.mouse.down();await page.mouse.move(581,601,{steps:6});await page.mouse.up();
 await page.mouse.wheel(0,-200);await page.keyboard.down('Shift');await page.mouse.down();await page.mouse.move(386,562,{steps:6});
 log.before=await page.evaluate(()=>liveStats.frequency);await page.keyboard.press('ArrowUp');log.bend=await page.evaluate(()=>({...state(),frequency:liveStats.frequency}));
 await page.keyboard.press('ArrowDown');log.after=await page.evaluate(()=>liveStats.frequency);
 await page.mouse.up();await page.keyboard.up('Shift');await page.keyboard.press('t');await page.waitForTimeout(580);log.replay=await page.evaluate(()=>state());
 fs.writeFileSync('live_check.json',JSON.stringify(log,null,2));console.log(log.track,log.bend,log.replay)
 }
 else if(mode==='live'){await page.click('button');await page.waitForTimeout(6100);console.log(await page.evaluate(()=>window.liveStats));await page.keyboard.press('Space');console.log(await page.evaluate(()=>state()));await page.keyboard.press('e');await page.mouse.move(501,745);await page.mouse.down();await page.mouse.move(611,691,{steps:6});await page.mouse.up();await page.mouse.wheel(0,-500);await page.keyboard.down('Shift');await page.mouse.down();await page.mouse.move(413,673,{steps:6});await page.keyboard.press('ArrowUp');console.log(await page.evaluate(()=>[state(),liveStats.frequency]));await page.mouse.up();await page.keyboard.up('Shift');await page.keyboard.press('t');await page.waitForTimeout(400);console.log(await page.evaluate(()=>state()))}
 else{
 let times=arg[0]==='market'?Array.from({length:149},(_,i)=>i/10).concat(Array.from({length:25},(_,i)=>i+15)):arg[0]==='scan'?Array.from({length:400},(_,i)=>i/10):arg.length?arg.map(Number):Array.from({length:40},(_,i)=>i);
 for(let t of times)await page.evaluate(([t,mode])=>grab(t,'review/'+mode+'_'+t+'.jpg'),[t,mode]);
 console.log('done',times.length,Date.now()-start)
 }
}
execute().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(ff)ff.stdin.end();await browser?.close();server.close()});
