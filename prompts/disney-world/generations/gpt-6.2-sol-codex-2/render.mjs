import http from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {chromium} from './.tools/node_modules/playwright-core/index.mjs';

const mode=process.argv[2] || 'video';
const size=Number(process.argv[3] || (mode==='video'?2160:1080));
const root=fileURLToPath(new URL('./',import.meta.url));
const html=process.env.DISNEY_SOURCE || 'disney-world.html';
const output='disney-world.mp4';
const buffer=await readFile(root+html);
let encoder;
let encoderExit;
let frames=0;
let cpuTime=0;

if(mode==='video'){
  const args=['-hide_banner','-loglevel','warning','-nostdin','-y','-f','rawvideo','-pixel_format','rgba',
    '-video_size',size+'x'+size,'-framerate','30','-i','pipe:0','-vf','vflip,scale=1080:1080:flags=lanczos:out_color_matrix=bt709',
    '-c:v','libx264','-preset','medium','-crf','17','-profile:v','high','-pix_fmt','yuv420p','-colorspace','bt709',
    '-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','-an','-frames:v','360',output];
  encoder=spawn('ffmpeg',args,{cwd:root,stdio:['pipe','ignore','inherit'],windowsHide:true});
  encoderExit=once(encoder,'exit');
  encoder.stdin.on('error',e=>console.error(e.message));
  console.log('ffmpeg '+args.join(' '));
}

const server=http.createServer(async(req,res)=>{
  if(req.method==='POST' && req.url==='/frame' && encoder){
    if(Number(req.headers['content-length'])!==size*size*4){res.writeHead(400).end('Invalid pixel buffer');return;}
    try{
      for await (const chunk of req){
        if(!encoder.stdin.write(chunk))await once(encoder.stdin,'drain');
      }
      frames++;
      res.writeHead(204).end();
    }catch(e){res.writeHead(500).end(e.message);}
    return;
  }
  if(req.url.startsWith('/disney-world.html')){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(buffer);
    return;
  }
  if(req.url==='/favicon.ico'){res.writeHead(204).end();return;}
  res.writeHead(404).end();
});
for(let attempt=0;attempt<20;attempt++){
  const port=40000+Math.floor(Math.random()*10000);
  try{
    server.listen(port,'127.0.0.1');
    await once(server,'listening');
    break;
  }catch(e){
    if(e.code!=='EADDRINUSE'||attempt===19)throw e;
  }
}
const port=server.address().port;
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const started=Date.now();
let browser;
try{
  browser=await chromium.launch({executablePath:edge,headless:true,args:[
    '--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--no-proxy-server',
    '--disable-backgrounding-occluded-windows','--disable-breakpad'
  ]});
  const page=await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1,ignoreHTTPSErrors:true});
  page.on('pageerror',err=>console.error('PAGE ERROR',err.stack));
  page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning') console.log('BROWSER',msg.text());});
  page.on('requestfailed',request=>console.log('HTTP',request.failure(),request.url()));
  await page.goto('http://127.0.0.1:'+port+'/disney-world.html?render=1&size='+size,{timeout:90000,waitUntil:'load'});
  await page.waitForFunction(()=>typeof window.renderAt==='function',{},{timeout:90000});
  const setup=await page.evaluate(()=>{
    const canvas=document.querySelector('canvas');
    const gl=canvas.getContext('webgl2');
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'Unavailable';
    const vendor=dbg?gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL):'Unavailable';
    const rgba=new Uint8Array(canvas.width*canvas.height*4);
    window.framePixels=()=>{gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);return rgba;};
    return {renderer,vendor,width:canvas.width,height:canvas.height};
  });
  console.log(JSON.stringify(setup));
  if(/SwiftShader|WARP|Basic Render Driver|software|Unavailable/i.test(setup.renderer)){
    throw new Error('A hardware WebGL renderer is required.');
  }
  if(setup.width!==size||setup.height!==size)throw new Error('Invalid drawing buffer resolution');
  const hashes=await page.evaluate(async()=>{
    const sha=async(t)=>{
      window.renderAt(t);
      const digest=await crypto.subtle.digest('SHA-256',window.framePixels());
      return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
    };
    return [await sha(0),await sha(3.237),await sha(12),await sha(0)];
  });
  console.log('Frame SHA-256 at 0, 3.237, 12, 0: '+hashes.join(' '));
  if(hashes[0]!==hashes[2]||hashes[0]!==hashes[3]||hashes[0]===hashes[1])throw new Error('Determinism check failed');
  if(mode==='video'){
    for(let i=0;i<360;i++){
      const time=await page.evaluate(async t=>{
        const start=performance.now();
        window.renderAt(t);
        const pixels=window.framePixels();
        const duration=performance.now()-start;
        const result=await fetch('/frame',{method:'POST',body:pixels});
        if(!result.ok)throw new Error('Frame transfer failed '+(await result.text()));
        return duration;
      },i/30);
      cpuTime+=time;
      if((i+1)%30===0)console.log('Capture '+(i+1)+'/360, '+((Date.now()-started)/1000).toFixed(1)+'s');
    }
    if(frames!==360)throw new Error('Invalid frame count '+frames);
    encoder.stdin.end();
    const [code]=await encoderExit;
    if(code)throw new Error('FFmpeg failed '+code);
    console.log('Render and encode '+((Date.now()-started)/1000).toFixed(1)+'s, mean WebGL readback '+(cpuTime/360).toFixed(1)+'ms');
  }else{
    await mkdir(root+'.review',{recursive:true});
    const seconds=process.argv.slice(4).map(Number);
    for(const t of seconds.length?seconds:[0,3,6,9]){
      await page.evaluate(t=>window.renderAt(t),t);
      await page.screenshot({path:root+'.review/preview-'+t+'.png',timeout:60000});
    }
    console.log('Preview '+((Date.now()-started)/1000).toFixed(1)+'s');
  }
}finally{
  if(browser)await browser.close();
  if(encoder&&encoder.exitCode===null)encoder.kill();
  server.close();
}


