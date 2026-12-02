const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { createHash,randomInt } = require('node:crypto');
const folder=__dirname;
const check=process.argv.includes('--proof');
const liveTest=process.argv.includes('--live-test');
const width=liveTest?1280:2560,height=liveTest?720:1440;
const proof=path.join(folder,'proof');
fs.mkdirSync(proof,{recursive:true});
const server=http.createServer((req,res)=>{
 if(req.url.startsWith('/taj.html')){res.setHeader('Content-Type','text/html; charset=utf-8');fs.createReadStream(path.join(folder,'taj.html')).pipe(res)}
 else{res.writeHead(404);res.end()}
});
async function run(){
 const start=Date.now();
 for(let i=0;;i++){try{server.listen(randomInt(40000,50000),'127.0.0.1');await once(server,'listening');break}catch(e){if(i>7||e.code!=='EADDRINUSE')throw e}}
 const exe=process.env.EDGE_PATH||['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-driver-bug-workarounds','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-features=CalculateNativeWinOcclusion']});
 let ff;
 try{
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,ignoreHTTPSErrors:true});
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('browser',m.text().slice(0,4500))});
 page.on('pageerror',e=>console.error('PAGE ERROR',e));page.on('requestfailed',r=>console.log('RESOURCE',r.url(),r.failure()));
 let addr=liveTest?require('node:url').pathToFileURL(path.join(folder,'taj.html')).href:'http://127.0.0.1:'+server.address().port+'/taj.html?capture';
 await page.goto(addr,{waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>window.sceneReady===true,{},{timeout:120000});
 const info=await page.evaluate(()=>window.renderInfo);console.log(JSON.stringify(info));if(/swiftshader|llvmpipe|microsoft basic render/i.test(info.gpu))throw Error('Hardware WebGL required: '+info.gpu);
 if(liveTest){const snap=()=>page.evaluate(()=>document.querySelector('canvas').toDataURL());const a=await snap();await page.waitForTimeout(220);const b=await snap();if(a===b)throw Error('Live playback did not advance');console.log('Local-file playback advances automatically')}
 const frame=async t=>Buffer.from(await page.evaluate(t=>{window.renderAt(t);return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},t),'base64');
 if(check||liveTest){
 const list=liveTest?[2]:[0,7,419/30];
 for(let i=0;i<list.length;i++){let buf=await frame(list[i]);fs.writeFileSync(path.join(proof,(liveTest?'live':'view')+i+'.png'),buf)}
 const a=await frame(4.25);await frame(10.8);const b=await frame(4.25);
 if(!a.equals(b))throw Error('Revisited timestamp has a different PNG');console.log('Repeat frame SHA256 '+createHash('sha256').update(a).digest('hex'));
 }else{
 const ffArgs=['-hide_banner','-loglevel','warning','-y','-f','image2pipe','-framerate','30','-vcodec','png','-i','pipe:0','-an','-vf','scale=1280:720:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-profile:v','high','-preset','slow','-crf','17','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-movflags','+faststart',path.join(folder,'taj.mp4')];
 console.log('Encoder: ffmpeg '+ffArgs.join(' '));ff=spawn('ffmpeg',ffArgs,{stdio:['pipe','ignore','inherit'],windowsHide:true});let exited=once(ff,'exit');let t0=Date.now();
 for(let i=0;i<420;i++){let buf=await frame(i/30);if(!ff.stdin.write(buf))await once(ff.stdin,'drain');if(i%30===0)console.log('frame '+i+' / 420, '+((Date.now()-t0)/1000).toFixed(1)+' s')}
 ff.stdin.end();let [status]=await exited;if(status!==0)throw Error('ffmpeg exit '+status);ff=null;
 let stats={...info,frames:420,captureResolution:[width,height],renderSeconds:(Date.now()-t0)/1000,totalCommandSeconds:(Date.now()-start)/1000};fs.writeFileSync(path.join(proof,'render.json'),JSON.stringify(stats,null,2));console.log(JSON.stringify(stats));
 }
 }finally{if(ff)ff.kill();await browser.close();server.close()}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1});

