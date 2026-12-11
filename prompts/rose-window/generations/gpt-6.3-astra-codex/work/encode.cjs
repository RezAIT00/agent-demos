const fs=require('fs'),http=require('http'),path=require('path'),{once}=require('events'),{spawn,execFileSync}=require('child_process'),crypto=require('crypto')
const {open}=require('./test.cjs'),hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const W=1620,H=2025,N=120,folder='work/film'
const port=40000+crypto.randomInt(10000)
const filename=i=>folder+'/r'+String(i).padStart(2,'0')+'.mp4'
let pending=null,next=-1,sink,checks={},base=Date.now()
const {WebSocketServer}=require('ws')
const server=new WebSocketServer({port,host:'127.0.0.1',perMessageDeflate:false,maxPayload:2200000})
server.on('connection',(client,req)=>{
 if(req.headers.origin!=='null'){client.close();return}
 client.on('message',pixels=>{
  if(pixels.length!==2187000)throw Error('length')
  if(next<0){checks[next]=hash(pixels);next--;client.send('ok');return}
  if(next===0||next===2399)checks[next]=hash(pixels)
  next++
  sink.write(pixels,()=>client.send('ok'))
 })
})
;(async()=>{
 await once(server,'listening')
 const {browser,page}=await open('render=1')
 let gpu=await page.evaluate(()=>{let g=document.querySelector('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
 if(!gpu.includes('RTX 3090'))throw Error(gpu)
 await page.evaluate((async ({port,W,H})=>{
 let g=document.querySelector('canvas').getContext('webgl2')
 if(g.drawingBufferWidth!==W||g.drawingBufferHeight!==H)throw Error('dimensions')
 const ws=new WebSocket('ws://127.0.0.1:'+port)
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j})
 let queue=[]
 ws.onmessage=e=>queue.shift()()
 const gl=new OffscreenCanvas(270,2025).getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:false,depth:false})
 function build(frag){
  let pr=gl.createProgram()
  for(let [type,src] of [[gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'],[gl.FRAGMENT_SHADER,frag]]){
   let sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\nprecision highp float;precision highp int;\n'+src);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(pr,sh)
  }
  gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));return pr
 }
 let source=gl.createTexture(),rgb=gl.createTexture(),fb=gl.createFramebuffer()
 for(let [tex,w,h] of [[source,W,H],[rgb,1080,1350]]){
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  for(let param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE)
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,rgb,0)
 gl.disable(gl.DITHER);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
 let scale=build(`
 uniform sampler2D tex;out vec4 outcol;
 float filter2(float x){float u=x*2.0943951;return abs(x)<3.?sin(u)*sin(.5*u)*2./(u*u):0.;}
 void main(){
  vec2 p=gl_FragCoord.xy*1.5-.5,b=floor(p);vec3 c=vec3(0);float weight=0.;
  for(int i=-2;i<=3;i++)for(int j=-2;j<=3;j++){
   vec2 q=b+vec2(float(i),float(j));float w=filter2(q.x-p.x)*filter2(q.y-p.y);
   c+=texture(tex,(q+.5)/vec2(1620,2025)).rgb*w;weight+=w;
  }
  outcol=vec4(c/weight,1.);
 }`)
 let pack=build(`
 uniform sampler2D tex;out vec4 outcol;
 void main(){
 int i=(int(gl_FragCoord.y)*270+int(gl_FragCoord.x))*4;
 vec4 r;
 for(int j=0;j<4;j++){
  int k=i+j;
  if(k<1458000){
   vec3 c=texelFetch(tex,ivec2(k%1080,k/1080),0).rgb;
   r[j]=(16.+219.*dot(c,vec3(.2126,.7152,.0722)))/255.;
  }else{
   int pix=(k-1458000)%364500;
   vec3 c=texture(tex,(vec2(pix%540,pix/540)+.5)/vec2(540,675)).rgb;
   vec3 m=k<1822500?vec3(-.114572,-.385428,.5):vec3(.5,-.454153,-.045847);
   r[j]=(128.+224.*dot(c,m))/255.;
  }
 }
 outcol=r;
 }`)
 const pixels=new Uint8Array(270*2025*4)
 function capture(t){
  renderAt(t)
  gl.bindTexture(gl.TEXTURE_2D,source)
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,g.canvas)
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,1080,1350);gl.useProgram(scale);gl.drawArrays(gl.TRIANGLES,0,3)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,270,2025);gl.bindTexture(gl.TEXTURE_2D,rgb);gl.useProgram(pack);gl.drawArrays(gl.TRIANGLES,0,3)
  gl.readPixels(0,0,270,2025,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  if(gl.getError()||g.getError())throw Error('read error')
  return new Promise(r=>{queue.push(r);ws.send(pixels)})
 }
 window.sendFrame=async(i,t)=>capture(t)
 window.sendRange=async(a,b)=>{let list=[];for(let i=a;i<b;i++){list.push(capture(i/60));if(list.length>=4)await list.shift()}await Promise.all(list)}
}
),{port,W,H})
 await page.evaluate(async()=>{await sendFrame(-1,0);await sendFrame(-2,21.875);await sendFrame(-3,0);await sendFrame(-4,2399/60);await sendFrame(-5,21.875)})
 if(checks[-1]!==checks[-3]||checks[-2]!==checks[-5]||checks[-1]!==checks[-4])throw Error('determinism '+JSON.stringify(checks))
 console.log('determinism',checks)
 let first=+(process.argv[2]||0),end=+(process.argv[3]||20)
 for(let i=first;i<end;i++){
  let file=filename(i)
  if(fs.existsSync(file)){console.log('reuse',file);continue}
  let args=['-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','yuv420p','-video_size','1080x1350','-framerate','60','-i','-','-c:v','libx264','-preset','fast','-profile:v','high','-crf','14','-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-g','120','-threads','8','-video_track_timescale','60000',file+'.part.mp4']
  let ff=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit'],windowsHide:true})
  let done=once(ff,'close');sink=ff.stdin;next=i*N
  await page.evaluate(([a,b])=>sendRange(a,b),[next,next+N])
  sink.end();let status=await done;if(status[0]!==0||next!==N*(i+1))throw Error('chunk failed '+status)
  fs.renameSync(file+'.part.mp4',file);console.log('finished',file,'through',next-1,'elapsed',(Date.now()-base)/1000,'s')
 }
 await browser.close();server.close()
 fs.writeFileSync('work/determinism.json',JSON.stringify({gpu,checks,html:hash(fs.readFileSync('rose-window.html')),wall_seconds:(Date.now()-base)/1000},null,2))
 fs.writeFileSync('work/list.txt',Array.from({length:20},(_,i)=>"file '"+filename(i).slice(5)+"'").join('\n'))
})().catch(e=>{console.error(e);process.exit(1)})
