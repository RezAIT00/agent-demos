// MP4 renderer — owned by CRITIC.
// node tools/render.mjs [--w 1920 --h 1080 --fps 60 --sub 8 --ss 1 --shutter .5] [--from 0 --to 90] [--workers 3] [--out dist/film.mp4] [--html dist/index.html]
//   [--enc auto|h264_nvenc|libx264] [--q 18] [--preset slow] [--seg 60] [--noaudio] [--fresh] [--allow-blank]
// Several headless browsers each render short segments; raw frames travel over a local WebSocket into one ffmpeg per segment, then everything is joined and muxed.
// Finished segments are kept (keyed by film + settings), so an interrupted render continues where it stopped. --fresh ignores them.
import fs from'fs';import path from'path';import crypto from'crypto';import{spawn,spawnSync,execFileSync}from'child_process';import os from'os';import{pathToFileURL,fileURLToPath}from'url';import{WebSocketServer}from'ws';import{build}from'./build.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),a=process.argv,g=(n,d)=>{const i=a.indexOf('--'+n);return i<0?d:a[i+1]},has=n=>a.includes('--'+n),abs=p=>path.resolve(root,p);
const W=+g('w',1920),H=+g('h',1080),fps=+g('fps',60),sub=+g('sub',8),ss=+g('ss',1),shutter=+g('shutter',.5),from=+g('from',0),to=+g('to',90),segN=+g('seg',60),q=g('q','18');
const out=abs(g('out','dist/film.mp4')),htmlOpt=g('html'),html=htmlOpt?abs(htmlOpt):build();
if(W%2||H%2)throw new Error('width and height must be even');
const N=Math.round((to-from)*fps);if(!(N>0))throw new Error('empty range');
const say=m=>console.log(`[${new Date().toTimeString().slice(0,8)}] ${m}`);
const COL=['-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709'];
const encArgs=e=>e==='h264_nvenc'?['-c:v','h264_nvenc','-preset','p7','-tune','hq','-rc','vbr','-cq',q,'-b:v','0','-maxrate','120M','-bufsize','240M','-multipass','fullres','-spatial-aq','1','-temporal-aq','1','-rc-lookahead','32','-bf','2','-g',String(fps),'-profile:v','high']
  :['-c:v','libx264','-preset',g('preset','slow'),'-crf',q,'-g',String(fps),'-bf','2','-profile:v','high','-threads','6'];
let enc=g('enc','auto');
if(enc==='auto'){enc='h264_nvenc';try{execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=s=640x360:r=60:d=0.2',...encArgs(enc),'-pix_fmt','yuv420p','-f','null','-'],{stdio:'pipe'})}catch(e){enc='libx264';say('nvenc not usable, using libx264')}}
const key=crypto.createHash('sha1').update(fs.readFileSync(html)).update(JSON.stringify([W,H,fps,sub,ss,shutter,from,N,segN,enc,q,g('preset','slow')])).digest('hex').slice(0,12);
const dir=abs('dist/tmp/render-'+key);if(has('fresh'))fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(path.dirname(out),{recursive:true});
/*FROZEN*/
const segs=[];for(let i=0;i<N;i+=segN)segs.push({id:segs.length,i0:i,n:Math.min(segN,N-i),tries:0,file:`${dir}/seg-${String(segs.length).padStart(4,'0')}.mp4`});
const todo=segs.filter(s=>!fs.existsSync(s.file));let done=N-todo.reduce((s,x)=>s+x.n,0);const pre=done;
const workers=Math.max(1,Math.min(+g('workers',3),todo.length||1));
say(`${N} frames ${W}x${H}@${fps}, sub ${sub}, ss ${ss}, ${enc} q${q}, ${workers} workers, ${segs.length} segments${pre?` (${pre} frames already there)`:''}`);
const t0=Date.now();let fatal=null,lastPrint=0;const yuv=W%8===0&&H%4===0&&!has('rgba'),FB=yuv?W*H*1.5:W*H*4; // the page converts to bt709 yuv420p on the GPU: 2.7 times less data to move
const browsers=new Set();
const fail=e=>{if(!fatal){fatal=e instanceof Error?e:new Error(e);wake()}};let waiters=[];const wake=()=>{waiters.forEach(f=>f());waiters=[]};
const progress=force=>{const n=Date.now();if(!force&&n-lastPrint<5000)return;lastPrint=n;const s=(n-t0)/1000,r=(done-pre)/s;say(`${done}/${N} frames (${(done/N*100).toFixed(1)}%), ${r.toFixed(1)} fps, elapsed ${s.toFixed(0)} s, left ${r>0?((N-done)/r).toFixed(0):'?'} s`)};
// blank test on a sparse grid: whole frame one colour, or magenta (the engine's error colour)
const blankYuv=b=>{const P=W*H,Q=P/4;let lo=255,hi=0,ul=255,uh=0,mag=0,n=0;for(let i=0;i<P;i+=997){const v=b[i];if(v<lo)lo=v;if(v>hi)hi=v}for(let i=0;i<Q;i+=251){const u=b[P+i],v=b[P+Q+i];if(u<ul)ul=u;if(u>uh)uh=u;if(u>205&&v>220)mag++;n++}return mag>n*.5?'magenta (render error)':hi-lo<5&&uh-ul<5?`one flat colour, luma ${lo}..${hi}`:''};
const blank=b=>{if(yuv)return blankYuv(b);let lo=[255,255,255],hi=[0,0,0],mag=0,n=0;for(let i=0;i<FB;i+=4*997){for(let c=0;c<3;c++){const v=b[i+c];if(v<lo[c])lo[c]=v;if(v>hi[c])hi[c]=v}if(b[i]>250&&b[i+1]<5&&b[i+2]>250)mag++;n++}
  if(mag>n*.5)return'magenta (render error)';const d=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);return d<5?`one flat colour rgb(${hi})`:''};
function encoder(seg){const tmp=seg.file+'.part.mp4';const p=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt',yuv?'yuv420p':'rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','-','-vf',(yuv?'':'vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,')+'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',...encArgs(enc),'-pix_fmt','yuv420p',...COL,'-video_track_timescale',String(fps*256),tmp],{stdio:['pipe','ignore','pipe']});
  let err='';p.stderr.on('data',d=>err+=d);p.stdin.on('error',()=>{});const closed=new Promise((ok,no)=>p.on('close',c=>c===0?ok():no(new Error('ffmpeg failed on segment '+seg.id+': '+err.slice(0,800)))));closed.catch(()=>{});
  return{write:b=>new Promise((ok,no)=>p.stdin.write(b,e=>e?no(new Error('ffmpeg pipe: '+e.message+' '+err.slice(0,400))):ok())),async finish(){p.stdin.end();await closed;fs.renameSync(tmp,seg.file)},kill(){p.kill()}}}
const wss=new WebSocketServer({host:'127.0.0.1',port:0,maxPayload:2**30,perMessageDeflate:false});await new Promise(r=>wss.on('listening',r));const port=wss.address().port;const socks={};wss.on('connection',(ws,req)=>{const id=new URL(req.url,'http://x').searchParams.get('id');socks[id]?.(ws)});
// runs inside the page. Chrome is started directly, without a debugger attached: DevTools would copy every raw frame as base64.
const pageMain=()=>{const q=new URLSearchParams(location.search);const ws=new WebSocket(`ws://127.0.0.1:${q.get('rport')}/?id=${q.get('rid')}`);ws.binaryType='arraybuffer';let credit=0,wk=null;const send=o=>ws.send(JSON.stringify(o));let ct;
  const yuv=(t,o)=>{const kit=RUN.kit,gl=kit.gl,{w,h}=o;RUN.frame(t,o);gl.bindFramebuffer(gl.FRAMEBUFFER,null);ct??=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,ct);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGB,0,0,w,h,0);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    const P=kit.program('render.yuv',null,`out vec4 o;uniform sampler2D uT;uniform float uW,uH;int W,H;vec3 px(int x,int y){return texelFetch(uT,ivec2(clamp(x,0,W-1),H-1-clamp(y,0,H-1)),0).rgb;}float L(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){vec4 e;W=int(uW);H=int(uH);ivec2 f=ivec2(gl_FragCoord.xy);if(f.y<H){for(int k=0;k<4;k++)e[k]=(16.+219.*L(px(f.x*4+k,f.y)))/255.;o=e;return;}
int r=f.y-H,pl=r<H/4?0:1;r-=pl*(H/4);for(int k=0;k<4;k++){int b=f.x*4+k,y=(2*r+(b>=W/2?1:0))*2,x=(b%(W/2))*2;vec3 c=vec3(0.);for(int j=0;j<2;j++)c+=px(x-1,y+j)+2.*px(x,y+j)+px(x+1,y+j);c/=8.;float l=L(c);e[k]=(128.+224.*(pl==0?(c.b-l)/1.8556:(c.r-l)/1.5748))/255.;}o=e;}`);
    const T=kit.target('render.yuv',w/4,h*1.5,{color:['rgba8'],filter:'nearest'});kit.state();kit.quad(P,{uT:ct,uW:w,uH:h},T);const b=new Uint8Array(w*h*1.5);gl.readPixels(0,0,w/4,h*1.5,gl.RGBA,gl.UNSIGNED_BYTE,b);return b};
  const bad=()=>RUN.kit?.gl.isContextLost()?'CONTEXT LOST (the graphics driver was reset)':RUN.errors.length?RUN.errors.join('\n').slice(0,3000):'';
  ws.onopen=()=>send({ready:1,error:window.__ready?bad():'the film did not start'});
  ws.onmessage=async e=>{const m=JSON.parse(e.data);if(m.ack){credit++;wk&&(wk(),wk=null);return}
    try{if(m.audio){if(!RUN.audio?.renderWav)throw new Error('RUN.audio.renderWav is missing (use --noaudio for a silent film)');let w=await RUN.audio.renderWav(48000);if(w&&w.wav)w=w.wav;ws.send(w instanceof Blob?await w.arrayBuffer():w);return}
      credit=3;for(let k=0;k<m.n;k++){while(credit<=0)await new Promise(r=>wk=r);const t=m.from+(m.i0+k)/m.fps,px=m.yuv?yuv(t,m.o):window.__raw(t,m.o);const b=bad();if(b){send({error:b,t});return}credit--;ws.send(px)}send({done:m.id})}catch(x){send({error:String(x&&x.stack||x)})}}};
{const src=fs.readFileSync(html,'utf8'),i=src.lastIndexOf('</body>');fs.writeFileSync(dir+'/film.html',src.slice(0,i)+`<script>(${pageMain})()</script>`+src.slice(i))} // frozen copy: a rebuild during the render cannot mix versions
const base=path.join(os.homedir(),'AppData/Local/ms-playwright');const exe=fs.readdirSync(base).filter(d=>/^chromium-\d+$/.test(d)).sort().reverse().flatMap(d=>['chrome-win64','chrome-win'].map(s=>path.join(base,d,s,'chrome.exe'))).find(p=>fs.existsSync(p));
let nPage=0;
async function openPage(){const rid=`${process.pid}-${nPage++}`,prof=path.join(os.tmpdir(),'run-render-'+rid);
  const p=spawn(exe,['--headless=new','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu','--disable-gpu-watchdog','--allow-file-access-from-files','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--disable-component-update','--disable-sync','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,CalculateNativeWinOcclusion','--user-data-dir='+prof,`${pathToFileURL(dir+'/film.html').href}?cap&rport=${port}&rid=${rid}`],{stdio:'ignore'});
  const b={async close(){if(b.closed)return;b.closed=1;browsers.delete(b);try{b.ws?.close()}catch{}try{execFileSync('taskkill',['/pid',String(p.pid),'/t','/f'],{stdio:'ignore'})}catch{}for(let i=0;i<10;i++){try{fs.rmSync(prof,{recursive:true,force:true});break}catch{await new Promise(r=>setTimeout(r,200))}}}};browsers.add(b);
  b.gone=new Promise((_,no)=>p.on('exit',()=>no(new Error('browser gone'))));b.gone.catch(()=>{});
  try{const to=new Promise((_,no)=>setTimeout(()=>no(new Error('browser did not start within 300 s')),300000).unref());b.ws=await Promise.race([new Promise(r=>socks[rid]=r),b.gone,to]);
    const m=await Promise.race([new Promise(r=>b.ws.once('message',d=>r(JSON.parse(d)))),b.gone,to]);if(m.error){const lost=/CONTEXT LOST|incomplete/.test(m.error);openPage.bad=(openPage.bad||0)+1;throw Object.assign(new Error('film reports errors at start:\n'+m.error),{hard:!lost||openPage.bad>6})}return b}catch(e){await b.close();throw e}}
async function worker(id){while(!fatal){let b;try{b=await openPage();const{ws,gone}=b;
    while(!fatal){const seg=todo.shift();if(!seg)break;const en=encoder(seg);let got=0;try{await Promise.race([gone,new Promise((ok,no)=>{let chain=Promise.resolve();ws.removeAllListeners('message');ws.removeAllListeners('close');ws.on('close',()=>no(new Error('socket closed')));
        ws.on('message',(d,bin)=>{if(fatal)return no(fatal);if(bin){const t=from+(seg.i0+got)/fps;got++;const why=d.length!==FB?'wrong size '+d.length:blank(d);if(why&&!has('allow-blank'))return no(Object.assign(new Error(`blank frame at t=${t.toFixed(4)}: ${why}`),{blank:true}));
            chain=chain.then(()=>en.write(d)).then(()=>{done++;seg.got=(seg.got||0)+1;progress();ws.send('{"ack":1}')});chain.catch(no)}
          else{const m=JSON.parse(d);if(m.error)no(Object.assign(new Error(`render error${m.t!=null?' at t='+m.t.toFixed(4):''}:\n${m.error}`),{hard:!/CONTEXT LOST/.test(m.error)}));else chain.then(()=>got===seg.n?ok():no(new Error('frame count '+got)),no)}});
        ws.send(JSON.stringify({id:seg.id,i0:seg.i0,n:seg.n,from,fps,yuv,o:{w:W,h:H,sub,ss,shutter}}))})]);await en.finish();seg.got=0}
      catch(e){en.kill();done-=seg.got||0;seg.got=0;if(e.hard||++seg.tries>=3){fail(e);throw e}todo.unshift(seg);say(`segment ${seg.id} failed (${e.message.split('\n')[0]}), retrying in a new browser`);throw e}}
    await b.close();if(!todo.length)return}
   catch(e){try{await b?.close()}catch{}if(e.hard){fail(e);return}if(fatal)return;worker.crashes=(worker.crashes||0)+1;if(worker.crashes>12){fail(e);return}if(!todo.length)return;if(!/failed|blank/.test(e.message))say('worker '+id+': '+e.message.split('\n')[0])}}}
let audioFile=null,gain=0;
async function audio(n=0){if(has('noaudio'))return;let b;try{b=await openPage()}catch(e){if(e.hard||n>3)throw e;return audio(n+1)}try{const buf=await Promise.race([b.gone,new Promise((ok,no)=>{b.ws.on('message',(d,bin)=>bin?ok(d):no(Object.assign(new Error('audio: '+JSON.parse(d).error),{hard:true})));b.ws.on('close',()=>no(new Error('audio page closed')));b.ws.send('{"audio":1}')})]);
    if(buf.length<1000||buf.toString('latin1',0,4)!=='RIFF')throw new Error('renderWav did not return a WAV file');audioFile=dir+'/audio.wav';fs.writeFileSync(audioFile,buf);const al=+execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',audioFile]).toString();{const r=spawnSync('ffmpeg',['-hide_banner','-i',audioFile,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'}).stderr;const tp=+(r.match(/True peak:\s+Peak:\s+(-?[\d.]+)/)||[])[1],I=(r.match(/Integrated loudness:\s+I:\s+(-?[\d.]+)/)||[])[1];if(Number.isFinite(tp))gain=Math.min(0,-1-tp);say(`audio track rendered, ${al.toFixed(3)} s, ${I} LUFS, true peak ${tp} dB, gain ${gain.toFixed(1)} dB so AAC cannot clip`)}
    if(al<to-.05)throw new Error('audio is shorter than the film')}finally{await b.close()}}
process.on('SIGINT',async()=>{for(const b of browsers)try{await b.close()}catch{}process.exit(130)});
try{
  await Promise.all([audio().catch(e=>{fail(e)}),...Array.from({length:workers},(_,i)=>todo.length?worker(i):0)]);
  if(fatal)throw fatal;progress(true);const miss=segs.filter(s=>!fs.existsSync(s.file));if(miss.length)throw new Error('missing segments '+miss.map(s=>s.id));
  fs.writeFileSync(dir+'/list.txt',segs.map(s=>`file '${path.basename(s.file)}'`).join('\n'));
  const dur=N/fps;execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',dir+'/list.txt',...(audioFile?['-ss',String(from),'-t',String(dur),'-i',audioFile]:[]),'-map','0:v',...(audioFile?['-map','1:a','-af',`volume=${gain}dB`,'-c:a','aac','-b:a','320k']:[]),'-c:v','copy',...COL,'-t',String(dur),'-movflags','+faststart',out],{stdio:['ignore','inherit','inherit']});
  const pr=JSON.parse(execFileSync('ffprobe',['-v','error','-count_packets','-show_entries','stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_read_packets,color_space,color_transfer,color_primaries,color_range,duration,sample_rate','-of','json',out]).toString());const v=pr.streams[0];
  if(+v.nb_read_packets!==N)throw new Error(`joined file has ${v.nb_read_packets} frames, expected ${N}`);const s=(Date.now()-t0)/1000;
  say(`done in ${s.toFixed(0)} s (${((N-pre)/s).toFixed(1)} fps): ${out} ${(fs.statSync(out).size/1e6).toFixed(1)} MB, ${v.codec_name} ${v.width}x${v.height} ${v.pix_fmt} ${v.color_space}/${v.color_transfer}/${v.color_primaries}/${v.color_range}, ${(+v.duration).toFixed(3)} s${pr.streams[1]?', '+pr.streams[1].codec_name+' '+pr.streams[1].sample_rate+' Hz '+(+pr.streams[1].duration).toFixed(3)+' s':', NO AUDIO'}`);
}catch(e){console.error('\nRENDER FAILED: '+(e.message||e));process.exitCode=1}
finally{for(const b of browsers)try{await b.close()}catch{}wss.close();for(const c of wss.clients)c.terminate();setTimeout(()=>process.exit(),500)}
