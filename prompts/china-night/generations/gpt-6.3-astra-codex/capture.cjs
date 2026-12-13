const {chromium}=require('playwright-core'),fs=require('node:fs'),http=require('node:http'),crypto=require('node:crypto'),{spawn}=require('node:child_process'),{once}=require('node:events');
const [mode='check',size='1080',...times]=process.argv.slice(2);
const n=Number(size),port=40000+crypto.randomInt(9999),dir=__dirname;
process.chdir(dir);fs.mkdirSync('proof',{recursive:true});
let encoder,encoded,frames=0;
const server=http.createServer(async (req,res)=>{
 if(req.url.startsWith('/china-night.html')){res.setHeader('Content-Type','text/html');return res.end(fs.readFileSync('china-night.html'))}
 res.statusCode=204;res.end()
});
(async()=>{
 server.listen(port,'127.0.0.1');await once(server,'listening');
 const br=await chromium.launch({channel:'msedge',args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu','--disable-background-timer-throttling'],headless:true});
 try{
 const page=await br.newPage({viewport:{width:n,height:n}});let errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text())});page.on('pageerror',e=>{errors.push(e.message);console.error(e)});page.on('requestfailed',r=>console.error(r.url(),r.failure()));
 await page.goto('http://127.0.0.1:'+port+'/china-night.html?render=1&size='+size);
 if(errors.length)throw Error('page error');
 await page.waitForFunction(()=>window.ready);
 const gpu=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');window.gl=gl;const ext=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)});
 console.log(gpu);if(/SwiftShader|software|llvmpipe/i.test(gpu))throw Error('software renderer');
 let checks={};
 for(let sec of times.length?times.map(Number):[0,3,6,9,0,12,3]){
 const data=await page.evaluate(t=>{renderAt(t);return gl.canvas.toDataURL('image/png').split(',')[1]},sec);
 if(errors.length)throw Error('render failed');
 const png=Buffer.from(data,'base64'),hash=crypto.createHash('sha256').update(png).digest('hex');
 console.log(sec,hash);if(checks[sec%12]&&checks[sec%12]!==hash)throw Error('repeat mismatch');checks[sec%12]=hash;
 fs.writeFileSync('proof/view-'+sec+'.png',png)
 }
 if(mode==='render'){
 fs.writeFileSync('proof/verification.json',JSON.stringify({gpu,size:n,checks},null,2));
 encoder=spawn('ffmpeg',['-hide_banner','-loglevel','warning','-y','-f','image2pipe','-c:v','png','-framerate','30','-i','pipe:0','-an','-vf', 'scale=1080:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-profile:v','high','-preset','medium','-crf','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','proof/encode.mp4'],{stdio:['pipe','inherit','inherit']});encoded=once(encoder,'close');
 const start=Date.now();
 for(let i=0;i<360;i++){
 const data=await page.evaluate(i=>{renderAt(i/30);return gl.canvas.toDataURL('image/png').split(',')[1]},i);
 const buf=Buffer.from(data,'base64');
 if(buf.readUInt32BE(16)!==n||buf.readUInt32BE(20)!==n)throw Error('Frame size');
 if(!encoder.stdin.write(buf))await once(encoder.stdin,'drain');
 frames++;
 if(i%30===29)console.log(i+1,'frames',(Date.now()-start)/1000,'s');
 if(errors.length)throw Error('render error')
 }
 encoder.stdin.end();const [code]=await encoded;if(code||frames!==360)throw Error('encoder failed')
 }
 }finally{await br.close();if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
