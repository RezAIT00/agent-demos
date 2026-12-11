import {chromium} from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
const video=process.argv.includes('film'), verify=process.argv.includes('check');
const width=video?1920:Number(process.env.W||1024),height=width*9/16;
const start=Date.now(),port=41000+Math.floor(Math.random()*8900);
let previous='',count=0,encoder;
const server=http.createServer(async(req,res)=>{
 if(req.url.startsWith('/?')){
 res.setHeader('Content-Type','text/html');let source=fs.readFileSync('blockworld-hdr.html','utf8');
 if(process.argv.includes('audit'))source=source.replace('</script></body>',fs.readFileSync('audit.js','utf8')+'</script></body>');
 res.end(source);return}
 if(req.url.startsWith('/frame/')){
 const chunks=[];for await (const chunk of req)chunks.push(chunk);
 const data=Buffer.concat(chunks);
 if(video){
 if(data.length!==width*height*4)throw Error('size '+data.length);
 if(!encoder.stdin.write(data))await once(encoder.stdin,'drain');
 if(++count%15===0||count===1)console.log(count,((Date.now()-start)/1000).toFixed(2)+'s');
 }else{
 const hash=createHash('sha256').update(data).digest('hex');
 if(!previous)previous=hash;
 const name='test-'+req.url.split('/')[2]+'.png';fs.writeFileSync(name,data);console.log(name,hash.slice(0,12), (Date.now()-start)+' ms');
 if(verify&&count===2&&hash!==previous)throw Error('mismatch');
 count++;
 }
 res.end('ok');return}
 res.writeHead(404);res.end()
});
server.listen(port,'127.0.0.1');await once(server,'listening');
let browser;
try{
browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-gpu-watchdog','--disable-features=CalculateNativeWinOcclusion']});
const page=await browser.newPage({viewport:{width,height}});
let error;
page.on('pageerror',e=>{console.log(e);error=e});
page.on('console',msg=>{if(!msg.text().includes('favicon'))console.log(msg.text());if(msg.text().includes('VALIDATE_STATUS'))error=msg.text()});
await page.route('https://cdn.jsdelivr.net/npm/three@0.180.0/build/*',route=>route.fulfill({path:'node_modules/three/build/'+route.request().url().split('/').pop(),contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
await page.goto('http://127.0.0.1:'+port+'/?capture='+width,{timeout:120000});
if(error)throw error;
const info=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)});
console.log(info);
if(/SwiftShader|software|llvmpipe/i.test(info))throw Error('software render');
await page.waitForFunction(()=>window.renderAt!==undefined,undefined,{timeout:30000});
if(process.argv.includes('audit'))process.argv.splice(2);if(video)encoder=spawn('ffmpeg',['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s','1920x1080','-r','30','-i','pipe:0','-vf','vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-an','-c:v','libx264','-preset','slow','-crf','16','-profile:v','high','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','blockworld-hdr.mp4'],{stdio:['pipe','inherit','inherit']});
const times=video?Array.from({length:420},(_,i)=>i/30):verify?[0,7.75,0]:process.argv.slice(2).map(Number);
for(const t of times){
 await page.evaluate(async ([t,raw])=>{
 const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2');
 window.renderAt(t);
 let body;
 if(raw){
 body=window.pixels??=new Uint8Array(canvas.width*canvas.height*4);
 gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,body);
 }else body=await new Promise(resolve=>canvas.toBlob(resolve));
 const r=await fetch('/frame/'+t,{method:'POST',body});if(!r.ok)throw Error('upload');
 },[t,video]);
 if(error)throw error;
}
if(encoder){encoder.stdin.end();const [code]=await once(encoder,'exit');if(code)throw Error('ffmpeg exit '+code)}
console.log('Elapsed ms',Date.now()-start)
}finally{await browser?.close();server.close();if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end()}
