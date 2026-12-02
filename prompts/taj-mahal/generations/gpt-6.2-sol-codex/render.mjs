import http from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';

const preview=process.argv.includes('--review');
const gpuMode=process.argv.find(arg=>arg.startsWith('--angle='))?.split('=')[1] ?? 'd3d11';
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const html=await readFile(new URL('taj.html',import.meta.url));
const review=new URL('.review/',import.meta.url);
if(preview)await mkdir(review,{recursive:true});
const args=[
  '-hide_banner','-loglevel','warning','-y','-framerate','30','-f','image2pipe','-c:v','png','-i','pipe:0',
  '-vf','scale=1280:720:flags=lanczos','-frames:v','420','-an','-c:v','libx264',
  '-profile:v','high','-pix_fmt','yuv420p','-preset','fast','-crf','17','-movflags','+faststart','taj.mp4'
];
let encoder, encoderExit, fingerprint, count=0;
const server=http.createServer(async (req,res)=>{
  try{
    if(req.method==='GET'){
      if(req.url.startsWith('/taj.html')){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}
      else {res.statusCode=404;res.end();}
      return;
    }
    if(req.method!=='POST'||!req.url.startsWith('/frame/')){res.statusCode=404;res.end();return;}
    const id=req.url.slice(7);
    if(preview){
      const chunks=[];
      for await(const c of req)chunks.push(c);
      const png=Buffer.concat(chunks);
      const hash=createHash('sha256').update(png).digest('hex');
      if(id==='0')fingerprint=hash;
      if(id==='repeat'&&hash!==fingerprint)throw Error('renderAt(0) produced differing bytes after seeking');
      await writeFile(new URL('preview-'+id+'.png',review),png);
      console.log('Preview '+id+' '+hash);
    }else{
      for await(const chunk of req){
        if(!encoder.stdin.write(chunk))await once(encoder.stdin,'drain');
      }
      ++count;
    }
    res.end('OK');
  }catch(error){
    console.error(error);
    res.statusCode=500;res.end(error.message);
  }
});
let port;
for(let retry=0;retry<15;retry++){
  port=40000+Math.floor(Math.random()*10000);
  try{await new Promise((ok,bad)=>server.once('error',bad).listen(port,'127.0.0.1',ok));break}
  catch(error){if(error.code!=='EADDRINUSE'||retry===14)throw error;}
}
let browser;
try{
  browser=await chromium.launch({
    executablePath:edge,headless:!process.argv.includes('--headed'),
    args:['--use-angle='+gpuMode,'--enable-gpu','--ignore-gpu-blocklist',
      '--disable-renderer-backgrounding','--disable-background-timer-throttling']
  });
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  page.on('console',message=>{
    if(message.type()==='error'&&!message.text().includes('404'))console.error(message.text());
  });
  page.on('requestfailed',request=>console.error(request.failure()?.errorText,request.url()));
  await page.goto('http://127.0.0.1:'+port+'/taj.html?capture=1',{waitUntil:'load',timeout:45000});
  await page.waitForFunction(()=>window.sceneReady===true,undefined,{timeout:40000});
  const info=await page.evaluate(()=>window.getRenderInfo());
  console.log(JSON.stringify(info));
  if(!info.renderer||/swiftshader|software|warp|microsoft basic/i.test(info.renderer))throw Error('A hardware WebGL renderer is required');
  if(info.width!==2560||info.height!==1440)throw Error('Capture sizing failed');
  if(!preview){
    encoder=spawn('ffmpeg',args,{stdio:['pipe','inherit','inherit'],windowsHide:true});
    encoderExit=once(encoder,'exit');
    encoder.stdin.on('error',err=>console.error(err));
    console.log('ffmpeg '+args.join(' '));
  }
  const started=performance.now();
  const shots=preview?[[0,'0'],[90,'90'],[210,'210'],[419,'419'],[0,'repeat']]:
    Array.from({length:420},(_,i)=>[i,String(i)]);
  for(const [i,id] of shots){
    if(errors.length)throw Error(errors[0]);
    await page.evaluate(async ({t,id})=>{
      window.renderAt(t);
      const canvas=document.querySelector('canvas');
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)throw Error('Canvas readback failed');
      const response=await fetch('/frame/'+id,{method:'POST',body:blob});
      if(!response.ok)throw Error(await response.text());
    },{t:i/30,id});
    if(!preview&&(i%30===29||i===0))console.log('Captured '+(i+1)+'/420 in '+((performance.now()-started)/1000).toFixed(1)+' s');
  }
  if(encoder){
    encoder.stdin.end();
    const [code]=await encoderExit;
    if(code!==0||count!==420)throw Error('Encoding failed');
  }
}finally{
  if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end();
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
}

