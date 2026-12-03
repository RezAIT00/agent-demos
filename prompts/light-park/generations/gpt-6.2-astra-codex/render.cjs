// Run with Node from this directory. The HTML retains its pinned CDN imports.
const {chromium}=require('./.tools/node_modules/playwright-core');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {createHash}=require('node:crypto');
const root=__dirname;
const mode=process.argv[2]||'video';
const check=mode==='check';
const preview=mode==='preview'||mode==='hdpreview';
const edge=process.env.PARK_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
(async()=>{
 const started=Date.now();
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');fs.createReadStream(path.join(root,'light-park.html')).pipe(res)});
 let port;for(let i=0;i<30;i++){port=40000+Math.floor(Math.random()*10000);try{server.listen(port,'127.0.0.1');await once(server,'listening');break}catch(e){if(e.code!=='EADDRINUSE')throw e}}
 let browser,encoder;try{
 browser=await chromium.launch({executablePath:edge,headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--no-first-run']});
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:mode==='preview'?1:2,ignoreHTTPSErrors:true});
 page.on('pageerror',e=>console.error('PAGE ERROR',e));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error(m.text().slice(0,4200))});page.on('requestfailed',r=>console.error('Request failed',r.url(),r.failure()));
 await page.goto(mode==='livecheck'?require('node:url').pathToFileURL(path.join(root,'light-park.html')).href:'http://127.0.0.1:'+port+'/?capture',{waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>window.parkReady,null,{timeout:120000});
 const gpu=await page.evaluate(()=>window.gpuInfo);console.log('GPU:',gpu);if(/SwiftShader|llvmpipe|unknown|basic render/i.test(gpu))throw Error('Hardware renderer required');
 async function frame(t){const data=await page.evaluate(t=>{window.renderAt(t);return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},t);return Buffer.from(data,'base64')}
 const qa=path.join(root,'.review');fs.mkdirSync(qa,{recursive:true});
 if(preview){for(const [name,t] of [['opening',0],['wave',.86],['festival',5.4],['finale',13]]){fs.writeFileSync(path.join(qa,name+'.png'),await frame(t));console.log(name,t)}}
 else if(mode==='livecheck'){const [w,h]=await page.evaluate(()=>[document.querySelector('canvas').width,document.querySelector('canvas').height]);const first=await page.evaluate(()=>document.querySelector('canvas').toDataURL());await page.waitForTimeout(350);const changed=await page.evaluate(a=>document.querySelector('canvas').toDataURL()!==a,first);if(!changed)throw Error('Live frames did not advance');console.log('File URL live playback advanced at',w,h)}
 else if(check){const hash=b=>createHash('sha256').update(b).digest('hex');const h=hash(await frame(3.75));await frame(12.75);if(h!==hash(await frame(3.75)))throw Error('A repeated time produced different pixels');console.log('Repeat-frame SHA256',h)}
 else{
 encoder=spawn('ffmpeg',['-hide_banner','-loglevel','warning','-y','-f','image2pipe','-vcodec','png','-framerate','30','-i','pipe:0','-vf','scale=1280:720:flags=lanczos:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-profile:v','high','-crf','17','-preset','medium','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-movflags','+faststart','-an',path.join(root,'light-park.mp4')],{stdio:['pipe','inherit','inherit'],windowsHide:true});
 const exit=once(encoder,'exit');
 for(let n=0;n<420;n++){const buf=await frame(n/30);if(!encoder.stdin.write(buf))await once(encoder.stdin,'drain');if(n%30===0)console.log('Frame',n,'of 420, elapsed',((Date.now()-started)/1000).toFixed(1),'s')}
 encoder.stdin.end();const [code]=await exit;if(code!==0)throw Error('ffmpeg exit '+code);
 }
 console.log('Completed',mode,'in',((Date.now()-started)/1000).toFixed(1),'seconds');
 }finally{if(encoder&&!encoder.stdin.writableEnded)encoder.kill();if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

