// Stream uncompressed RGBA directly from WebGL to ffmpeg. Keep at most one
// outstanding transfer beside the current draw. The final movie never needs
// a directory of 2,880 intermediate images.
import {randomBytes} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {once} from 'node:events';
import {withPage} from '../capture.mjs';

export function probe(file) {
 return JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file],{encoding:'utf8',windowsHide:true}));
}
export async function frames(cfg,fn){
 const secret='/rgba/'+randomBytes(16).toString('hex')+'/';
 let callback,expected;
 async function accept(req,res) {
    if(!req.url.startsWith(secret)||!callback||req.headers['content-length']!=cfg.width*cfg.height*4||req.url!==secret+expected) {
      res.writeHead(403);res.end();return;
    }
    const i=expected++;
    try {
      const data=Buffer.allocUnsafe(cfg.width*cfg.height*4);let offset=0;
      for await (const chunk of req){chunk.copy(data,offset);offset+=chunk.length}
      if(offset!==data.length)throw Error('Truncated GPU readback');
      await callback(i,data);
      res.writeHead(204);res.end();
    }catch(e){res.writeHead(500);res.end(String(e));}
 }
 return withPage(cfg,async(page,check,info)=>{
   async function capture(ids,sink) {
    callback=sink;expected=0;
    const result=await page.evaluate(async ({ids,secret,width,height})=>{
     const r=window.lantern.renderer,gl=r.getContext();
     const bytes=new Uint8Array(width*height*4);
     let ack=Promise.resolve(),read=0,render=0;
     for(let i=0;i<ids.length;i++){
       if(i%32===0&&window.gc){await ack;window.gc();}
       let now=performance.now();
       const n=ids[i];
       await window.renderFrame(n===2879?0:n/60);
       if(r.getRenderTarget()||width!==gl.drawingBufferWidth||height!==gl.drawingBufferHeight)throw Error('Unexpected framebuffer target or size');
       render+=performance.now()-now;now=performance.now();
       gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
       const code=gl.getError();if(code||gl.isContextLost())throw Error('Readback failed at frame '+n+' glError '+code);
       read+=performance.now()-now;
       await ack;
       ack=fetch(secret+i,{method:'POST',body:new Blob([bytes])}).then(async res=>{if(!res.ok)throw Error('Frame '+n+': '+await res.text())});
     }
     await ack;return {read,render};
    },{ids,secret,width:cfg.width,height:cfg.height});
    check();
    if(expected!==ids.length)throw Error('Frame count mismatch');
    callback=null;return result;
   }
   return fn(capture,info,page);
 },accept);
}
export function encode(cfg,file,extra=[]) {
 const vf='vflip,scale='+cfg.w+':'+cfg.h+':flags=lanczos+accurate_rnd+full_chroma_int:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709';
 const args=['-hide_banner','-loglevel','error','-nostdin','-y','-f','rawvideo','-pix_fmt','rgba','-s',cfg.width+'x'+cfg.height,'-framerate','60','-i','pipe:0',
             '-vf',vf,'-an','-c:v','libx264','-profile:v','high','-level:v','4.2','-preset',cfg.preset||'medium','-crf',String(cfg.crf||15),'-g','120',
             '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-video_track_timescale','60000',...extra,file];
 const ff=spawn('ffmpeg',args,{windowsHide:true,stdio:['pipe','ignore','inherit']});
 let error;
 ff.stdin.on('error',e=>{error=e});
 const finished=once(ff,'close');
 return {
    async push(data){if(error)throw error;if(!ff.stdin.write(data))await once(ff.stdin,'drain');},
    async finish(n){
      ff.stdin.end();const [code]=await finished;
      if(error)throw error;
      if(code!==0)throw Error('ffmpeg failed '+code);
      const stream=probe(file).streams[0];
      if(stream.color_primaries!=='bt709'||stream.color_transfer!=='bt709'||stream.color_space!=='bt709'||+stream.nb_frames!==n||stream.width!==cfg.w||stream.height!==cfg.h)throw Error('Bad segment: '+JSON.stringify(stream));
    },
    async abort(){ff.stdin.destroy();if(ff.exitCode===null)ff.kill();await finished.catch(()=>{});fs.rmSync(file,{force:true})}
 };
}