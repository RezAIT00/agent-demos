const fs=require('fs'),http=require('http'),crypto=require('crypto'),{spawn,execFileSync}=require('child_process'),browser=require('./browser.cjs');
const stride=120,dir='work/delivery';fs.mkdirSync(dir,{recursive:true});
const gen=()=>crypto.createHash('sha256'),file=k=>dir+'/city'+String(k).padStart(2,'0')+'.mp4';
const from=i=>i===0?0:i===1?1:i===21?2399:120*(i-1),count=i=>i===0||i===21?1:i===1||i===20?119:120;
function run(args){return execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','error',...args],{stdio:'inherit'})}
function join(){
 run(['-stream_loop','2','-i','work/song.wav','-ar','48000','-ac','2','-c:a','aac_mf','-b:a','320k','work/triple.m4a']);
 let list=Array.from({length:22},(_,i)=>"file 'city"+String(i).padStart(2,'0')+".mp4'\nduration "+(count(i)/60).toFixed(6)).join('\n');fs.writeFileSync(dir+'/list.txt',list);
 run(['-f','concat','-safe','0','-i',dir+'/list.txt','-itsoffset','-0.021333333','-ss','39.978666667','-i','work/triple.m4a','-map','0:v','-map','1:a','-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','copy','-use_editlist','1','-t','40','-movflags','+faststart','pinball-city.mp4'])
}
if(process.argv.includes('--join')){join();process.exit(0)}
let ff,mark=0,port=41000+crypto.randomInt(8600),hashes={},start=Date.now();
const server=http.createServer((req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Private-Network','true');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','*');
 if(req.method==='OPTIONS'){res.end();return}
 if(req.method!=='POST'||!/^\/\d+$/.test(req.url)){res.writeHead(404);res.end();return}
 let buf=[],i=+req.url.slice(1);req.on('data',a=>buf.push(a));req.on('end',()=>{let bytes=Buffer.concat(buf);
 if(bytes.length!==1620*2025*4||i!==mark){res.writeHead(400);res.end();return}
 let done=()=>res.end("ok");if(i===0||i===2399||i%120===0)hashes[i]=gen().update(bytes).digest('hex');mark++;
 if(ff.stdin.write(bytes))done();else ff.stdin.once('drain',done)})
});
async function main(page){
 const first=chunkIndex,last=chunkIndex+1;
 for(let c=first;c<last;c++){
 let output=file(c);if(fs.existsSync(output)&&!process.env.REDO)continue;
 let tmp=dir+'/encoding.mp4';
 ff=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','rawvideo','-pixel_format','rgba','-video_size','1620x2025','-framerate','60','-i','pipe:0','-an','-vf','vflip,scale=1080:1350:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1','-c:v','libx264','-profile:v','high','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-bf','0','-preset','fast','-crf','15','-g','120','-video_track_timescale','60000',tmp],{stdio:['pipe','inherit','inherit'],windowsHide:true});
 let end=new Promise((res,rej)=>ff.once('close',n=>n?rej(Error('ffmpeg '+n)):res()));
 mark=from(c);
 await page.evaluate(async({mark,stride,port})=>{
 let canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2'),{width:w,height:h}=canvas,buf=new Uint8Array(w*h*4);
 for(let i=mark;i<mark+stride;i++){window.renderAt(i/60);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);
 let r=await fetch('http://127.0.0.1:'+port+'/'+i,{method:'POST',body:new Blob([buf],{type:'application/octet-stream'})});if(!r.ok)throw Error('capture '+i+' '+r.status);await r.text()}
 },{mark,stride:count(c),port});ff.stdin.end();await end;
 fs.renameSync(tmp,output);let msg=JSON.stringify({chunk:c,frames:mark,elapsed:(Date.now()-start)/1000,sha256:hashes[from(c)],last:hashes[2399]});
 console.log(msg);fs.appendFileSync('work/delivery.log',msg+'\n')
 }
 
}
let chunkIndex;
server.listen(port,'127.0.0.1',async()=>{
 try{
 let limit=Number(process.argv[3]||22);
 for(chunkIndex=Number(process.argv[2]||0);chunkIndex<limit;chunkIndex++){
 if(fs.existsSync(file(chunkIndex))&&!process.env.REDO)continue;
 for(let tries=0;tries<3;tries++){try{await browser('?render=1',main);break}catch(err){console.error(err);if(ff&&ff.exitCode==null){ff.stdin.end();await new Promise(r=>ff.once('close',r))}if(tries>=2)throw err}}
 }if(limit===22)join()
 }finally{server.close()}
})

