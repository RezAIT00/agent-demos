const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),cp=require('child_process'),{once}=require('events'),crypto=require('crypto');
const render=process.argv[2]==='movie',size=+process.argv[3]||1080;
const start=Date.now(),elapsed=()=>((Date.now()-start)*.001).toFixed(2);
let sink=null,video,frames=0;
const server=http.createServer(async(req,res)=>{
 if(req.url.startsWith('/pixels')&&req.method==='POST'){
  let buf=Buffer.allocUnsafe(size*size*4),n=0;
  for await (let data of req){data.copy(buf,n);n+=data.length}
  if(n!==buf.length)throw Error("incorrect frame length");
  if(!video.stdin.write(buf))await once(video.stdin,'drain');
  frames++;res.end('ok');return;
 }
 if(req.url.startsWith('/rio-carnival.html')){
  let html=fs.readFileSync('rio-carnival.html','utf8');
  if(!html.includes('</body>'))throw Error('incomplete HTML');
  res.setHeader('Content-Type','text/html');res.end(html);return;
 }
 res.statusCode=404;res.end();
});
(async()=>{
 const port=40000+Math.floor(Math.random()*9999);
 server.listen(port,'127.0.0.1');await once(server,'listening');
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 try{
 const p=await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
 let fatal=false;
 p.on('console',m=>{console.log(m.type(),m.text().slice(0,3000));if(m.text().includes('Shader Error'))fatal=true});
 p.on('pageerror',m=>{console.error(m);fatal=true});
 await p.goto('http://127.0.0.1:'+port+'/rio-carnival.html?render=1',{timeout:90000});
 if(fatal)throw Error('initialization error');
 await p.waitForFunction(()=>!!window.renderAt,null,{timeout:12000});
 const gpu=await p.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2');window.ctx=gl;return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)});
 console.log('GPU',gpu);
 if(/swiftshader|llvmpipe/i.test(gpu))throw Error('GPU unavailable');
 async function snapshot(t){
  const data=await p.evaluate(t=>{window.renderAt(t);return ctx.canvas.toDataURL('image/png').split(',')[1]},t);
  if(fatal)throw Error('bad shader');return Buffer.from(data,'base64');
 }
 if(render){
 video=cp.spawn('ffmpeg',['-hide_banner','-loglevel','warning','-y','-f','rawvideo','-pixel_format','rgba','-video_size',size+'x'+size,'-framerate','30','-i','pipe:0','-an','-vf','vflip,scale=1080:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-profile:v','high','-crf','16','-preset','slow','-threads','8','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-movflags','+faststart','rio-carnival.mp4'],{stdio:['pipe','ignore','inherit']});
 const done=once(video,'close');
 for(let i=0;i<360;i++){
  await p.evaluate(async i=>{
   window.renderAt(i/30);let gl=ctx;
   let w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
   window.raw??=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
   if(gl.getError())throw Error('readPixels error');
   let r=await fetch('/pixels',{method:'POST',body:raw});
   if(!r.ok)throw Error('bad transfer');
  },i);
  if(fatal)throw Error('render error');
  if(i%30===0)console.log(i,elapsed()+' s');
 }
 video.stdin.end();const [code]=await done;if(code!==0)throw Error('encoder failed');
 console.log(frames,'frames in',elapsed(),'seconds');
 }else{
 let hashes={};
 for(let ts of process.argv.slice(4)){
  const data=await snapshot(+ts);
  fs.writeFileSync('test'+ts+'.png',data);
  let hash=crypto.createHash('sha256').update(data).digest('hex');
  console.log(ts,hash,elapsed());
  if(hashes[ts%12]&&hashes[ts%12]!==hash)throw Error('repeatability failed');hashes[ts%12]=hash;
 }
 }
 }finally{if(video&&!video.stdin.destroyed)video.stdin.end();await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
