const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const DIR = __dirname;
const PORT = 40000 + Math.floor(Math.random() * 9000);
const FRAMES = 360;
const SS = parseInt(process.env.SS || '2');           // supersample factor
const SIZE = 1080 * SS;

const MIME = { '.html':'text/html', '.js':'text/javascript', '.png':'image/png' };
const server = http.createServer((req,res)=>{
  const f = path.join(DIR, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(f,(e,d)=>{
    if(e){ res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});
    res.end(d);
  });
});

(async()=>{
  await new Promise(r=>server.listen(PORT,'127.0.0.1',r));
  const browser = await puppeteer.launch({
    executablePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless:'new',
    args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--no-sandbox','--disable-dev-shm-usage',
          `--window-size=${SIZE},${SIZE}`,'--hide-scrollbars'],
    defaultViewport:{width:SIZE,height:SIZE,deviceScaleFactor:1},
  });
  const page = await browser.newPage();
  const errs=[];
  page.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
  await page.goto(`http://127.0.0.1:${PORT}/tokyo.html?render=1&w=${SIZE}&h=${SIZE}`,{waitUntil:'networkidle0',timeout:180000});
  await page.waitForFunction('window.__ready===true',{timeout:180000});
  const gpu = await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown';
  });
  console.log('GPU:',gpu);
  if(/swiftshader/i.test(gpu)){ console.error('SwiftShader detected - aborting'); process.exit(1); }

  const ff = spawn('ffmpeg',[
    '-y','-f','image2pipe','-framerate','30','-i','pipe:0',
    '-vf','scale=1080:1080:flags=lanczos',
    '-c:v','libx264','-profile:v','high','-pix_fmt','yuv420p','-crf','18',
    '-movflags','+faststart','-an', path.join(DIR,'tokyo.mp4'),
  ],{stdio:['pipe','ignore','pipe']});
  let ffErr=''; ff.stderr.on('data',d=>{ffErr+=d;});
  const t0=Date.now();
  for(let f=0;f<FRAMES;f++){
    const t=f/30;
    await page.evaluate(`renderAt(${t})`);
    const buf=await page.screenshot({type:'png',optimizeForSpeed:true});
    if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain',r));
    if(f%30===0) console.log(`frame ${f}/${FRAMES}  ${((Date.now()-t0)/1000).toFixed(1)}s`);
  }
  ff.stdin.end();
  await new Promise((res,rej)=>{ ff.on('close',c=>c===0?res():rej(new Error('ffmpeg exit '+c+'\n'+ffErr.slice(-2000)))); ff.on('error',rej); });
  console.log('encoded in',((Date.now()-t0)/1000).toFixed(1),'s');
  console.log('page errors:',errs.length?errs.slice(0,5):'none');
  await browser.close(); server.close();
})().catch(e=>{console.error('FATAL',e.message);process.exit(1);});
