// Compare the delivered movie against the exact approved times without
// writing a decoded image sequence. Compare BT.709 luma in display code space.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const args=process.argv.slice(2);
const file=args[0]||'out/space-battle.mp4';
const length=Number(args[1]||2880);
const shots=JSON.parse(fs.readFileSync('out/readbacks.json')).metrics.filter(m=>m.n<length);
assert(shots.length>0);
const w=1080,h=1350;
const terms=shots.map(s=>'eq(n,'+s.n+')'),groups=[];
while(terms.length)groups.push('('+terms.splice(0,12).join('+')+')');
const vf="select='"+groups.join('+')+"',extractplanes=y";
const child=spawn('ffmpeg',['-hide_banner','-loglevel','error','-xerror','-nostdin','-i',file,'-an',
  '-vf',vf,'-pix_fmt','gray','-fps_mode','passthrough','-f','rawvideo','pipe:1'],
  {windowsHide:true,stdio:['ignore','pipe','inherit']});
const close=once(child,'close'), Y=Buffer.allocUnsafe(w*h), checks=[];
let fill=0;
async function compare(shot) {
 const rgb=await sharp('out/stills/'+shot.file).removeAlpha().raw().toBuffer();
 assert.equal(rgb.length,w*h*3);
 let sse=0,sae=0,bias=0,ssim=0;
 for(let y=0;y<h;y+=10)for(let x=0;x<w;x+=10){
   let ex=0,ey=0,xx=0,yy=0,xy=0;
   for(let v=y;v<y+10;v++)for(let u=x;u<x+10;u++){
     const i=v*w+u,j=i*3;
     const a=(Y[i]-16)*(255/219);
     const b=rgb[j]*.2126+rgb[j+1]*.7152+rgb[j+2]*.0722;
     const d=a-b;
     sse+=d*d; sae+=Math.abs(d); bias+=d;
     ex+=a; ey+=b; xx+=a*a; yy+=b*b; xy+=a*b;
   }
   ex/=100;ey/=100;
   const cov=xy/100-ex*ey, variances=(xx+yy)/100-ex*ex-ey*ey;
   ssim+=(2*ex*ey+6.5025)*(2*cov+58.5225)/((ex*ex+ey*ey+6.5025)*(variances+58.5225));
 }
 const n=w*h;
 return {frame:shot.n,time:shot.n/60,file:shot.file,PSNR:10*Math.log10(255*255*n/sse),SSIM10:ssim*100/n,MAE:sae/n,bias:bias/n};
}
try {
 for await(const chunk of child.stdout){
   let offset=0;
   while(offset<chunk.length){
     const count=Math.min(chunk.length-offset,Y.length-fill);
     chunk.copy(Y,fill,offset,offset+count);offset+=count;fill+=count;
     if(fill===Y.length){
       checks.push(await compare(shots[checks.length]));
       fill=0;
     }
   }
 }
 const [code]=await close;
 assert.equal(code,0);assert.equal(fill,0);assert.equal(checks.length,shots.length);
} finally {if(child.exitCode===null&&child.signalCode===null)child.kill()}
const summary={count:checks.length,method:'BT.709 code luma of approved Lanczos PNGs vs decoded Y from limited range. SSIM uses nonoverlapping 10 px square windows. Includes resampling differences.'};
for(const k of ['PSNR','SSIM10','MAE','bias']){
 const ordered=checks.slice().sort((a,b)=>a[k]-b[k]);
 summary[k]={min:ordered[0][k],minFrame:ordered[0].frame,max:ordered.at(-1)[k],maxFrame:ordered.at(-1).frame,mean:ordered.reduce((total,c)=>total+c[k],0)/ordered.length};
}
console.log(summary);
if(!args.length)fs.writeFileSync('out/checks/encode.json',JSON.stringify({summary,checks},null,2));
