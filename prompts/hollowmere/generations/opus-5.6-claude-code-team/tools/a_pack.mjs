// Packs CC0 photoscans into albedo+height and normal+rough+ao webp files. Usage: node tools/a_pack.mjs [name...]
import fs from 'node:fs'; import {spawn} from 'node:child_process'; import {LAYERS} from './a_layers.mjs';
const N=2048,D='downloads/a/mat/',O='assets/materials/'; const only=process.argv.slice(2);
const dec=(f,ch=3)=>new Promise((ok,no)=>{const p=spawn('ffmpeg',['-v','error','-i',f,'-vf',`scale=${N}:${N}:flags=area`,'-f','rawvideo','-pix_fmt',ch===3?'rgb24':'gray','-'],{stdio:['ignore','pipe','inherit']});const c=[];p.stdout.on('data',d=>c.push(d));p.on('close',x=>x?no(new Error(f)):ok(Buffer.concat(c)));});
const enc=(buf,f,q)=>new Promise((ok,no)=>{const p=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',`${N}x${N}`,'-i','-','-c:v','libwebp','-q:v',String(q),'-compression_level','3',f],{stdio:['pipe','inherit','inherit']});p.on('close',x=>x?no(new Error(f)):ok());p.stdin.end(buf);});
const S2L=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;S2L[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);}
const L2S=new Uint8Array(4097);for(let i=0;i<=4096;i++){const c=i/4096;L2S[i]=Math.round(255*(c<=.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055));}
const G=8; // low-frequency grid
const lowGrid=(get)=>{const g=new Float64Array(G*G),n=N/G;for(let y=0;y<N;y+=4)for(let x=0;x<N;x+=4)g[(y/n|0)*G+(x/n|0)]+=get(y*N+x);let m=0;for(let i=0;i<G*G;i++){g[i]/=(n/4)*(n/4);m+=g[i]/(G*G);}return {g,m};};
const samp=(g,x,y)=>{const n=N/G;let fx=x/n-.5,fy=y/n-.5;const ix=Math.floor(fx),iy=Math.floor(fy);fx-=ix;fy-=iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const w=v=>(v+G)%G;const a=g[w(iy)*G+w(ix)],b=g[w(iy)*G+w(ix+1)],c=g[w(iy+1)*G+w(ix)],d=g[w(iy+1)*G+w(ix+1)];return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;};
function hash(x,y){let h=(x*374761393+y*668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;}
function vn(x,y){const ix=Math.floor(x),iy=Math.floor(y);let fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;}
async function pack([name,src,o]){ const f=s=>D+src+'_'+s+'.jpg';
  const [df,nr,arm,ds]=await Promise.all([dec(f('diff')),dec(f('nor')),fs.existsSync(f('arm'))?dec(f('arm')):null,fs.existsSync(f('disp'))?dec(f('disp'),1):null]);
  let rough,ao; if(!arm){rough=fs.existsSync(f('rough'))?await dec(f('rough'),1):null;ao=fs.existsSync(f('ao'))?await dec(f('ao'),1):null;}
  const lin=new Float32Array(N*N*3); for(let i=0;i<lin.length;i++)lin[i]=S2L[df[i]];
  let nx=null; const H=new Float32Array(N*N); if(ds)for(let i=0;i<N*N;i++)H[i]=ds[i]/255; else for(let i=0;i<N*N;i++)H[i]=df[i*3+1]/255;
  if(o.birch){ // cherry bark photo -> white bark with dark lenticels, by luminance remap
    const {g}=lowGrid(i=>lin[i*3+1]); for(let i=0;i<N*N;i++){const x=i%N,y=i/N|0;const l=lin[i*3+1]/samp(g,x,y);let w=Math.min(1,Math.max(0,(l-.52)/.42));w=w*w*(3-2*w);const stain=.5+.5*vn(x/128,y/40);const b=.05+.62*w*(.78+.22*stain);const v=Math.min(1.25,Math.max(.8,l));lin[i*3]=b*v;lin[i*3+1]=b*v*(.955-.03*(1-w));lin[i*3+2]=b*v*(.88-.12*stain*(1-w));}}
  if(o.rings){ const C=N/2; for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;const dx=(x-C)/C,dy=(y-C)/C;const a=Math.atan2(dy,dx);let r=Math.max(Math.abs(dx),Math.abs(dy))*.55+Math.hypot(dx,dy)*.45;const wob=.035*vn(dx*3+10,dy*3+10)+.012*vn(dx*14+40,dy*14+7);const rr=(r+wob)*17;const fr=rr-Math.floor(rr);const ring=Math.pow(fr,3);const crack=Math.pow(Math.max(0,1-Math.abs(((a*3.5+vn(r*6,3)*1.3)%1+1)%1-.5)*22),1)*Math.min(1,r*1.6)*(vn(a*3+20,2)>.45?1:0);const fine=.85+.3*vn(x/5,y/5);const l=(.75-.33*ring)*fine*(1-.65*crack)*(r>.9?.35+.3*vn(x/20,y/20):1);const heart=Math.max(0,1-r*2.2);lin[i*3]=.42*l*(1-.18*heart);lin[i*3+1]=.29*l*(1-.28*heart);lin[i*3+2]=.17*l*(1-.35*heart);H[i]=.6-.25*ring-.5*crack+.1*fine;}}
  // remove brightness gradients, desaturate, move to the target mean
  const gr=o.rings?null:[0,1,2].map(c=>lowGrid(i=>lin[i*3+c])); const s=o.s??1,k=o.k??1; const m=[0,0,0]; const tmp=lin;
  const tl=.2126*o.t[0]+.7152*o.t[1]+.0722*o.t[2];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*3;let q=[1,1,1];if(gr)for(let c=0;c<3;c++){q[c]=lin[i+c]/Math.max(1e-3,gr[c].m*.25+samp(gr[c].g,x,y)*.75);}else{q=[lin[i]/.28,lin[i+1]/.19,lin[i+2]/.11];}
    const l=.2126*q[0]+.7152*q[1]+.0722*q[2]; for(let c=0;c<3;c++){let v=l+(q[c]-l)*s; v=k!==1?1+(v-1)*k:v; v=v>2.2?2.2+(v-2.2)*.35:v; tmp[i+c]=Math.max(.02,v); m[c]+=tmp[i+c];}}
  for(let c=0;c<3;c++)m[c]/=N*N;
  // height: percentile normalise + remove low frequencies
  const hg=lowGrid(i=>H[i]); for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;H[i]-=samp(hg.g,x,y)*.8;} const hist=new Uint32Array(2048);for(let i=0;i<N*N;i+=3)hist[Math.min(2047,Math.max(0,(H[i]+1)*1023|0))]++;let c0=0,lo=0,hi=2047;const tot=N*N/3;for(let i=0;i<2048;i++){c0+=hist[i];if(c0<tot*.004)lo=i;if(c0<tot*.996)hi=i;}lo=lo/1023-1;hi=hi/1023-1;
  const A=Buffer.alloc(N*N*4),B=Buffer.alloc(N*N*4);
  for(let i=0;i<N*N;i++){for(let c=0;c<3;c++)A[i*4+c]=L2S[Math.min(4096,Math.max(4,tmp[i*3+c]/m[c]*o.t[c]*4096))|0]; const h=Math.min(1,Math.max(0,(H[i]-lo)/(hi-lo+1e-4)));A[i*4+3]=Math.max(3,h*255);
    if(o.rings){B[i*4]=128;B[i*4+1]=128;}else{B[i*4]=nr[i*3];B[i*4+1]=nr[i*3+1];} B[i*4+2]=arm?arm[i*3+1]:rough?rough[i]:200; const a=arm?arm[i*3]:ao?ao[i]:255; B[i*4+3]=o.rings?230:Math.max(3,a);}
  if(o.rings||o.birch){for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;const dx=(H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N]),dy=(H[((y+1)%N)*N+x]-H[((y+N-1)%N)*N+x]);if(o.rings){B[i*4]=Math.min(255,Math.max(0,128-dx*500));B[i*4+1]=Math.min(255,Math.max(0,128+dy*500));}}}
  let ra=0;for(let i=0;i<N*N;i+=16)ra+=B[i*4+2];
  await enc(A,O+name+'_a.webp',90); await enc(B,O+name+'_n.webp',88);
  console.log('packed',name,'rough',(ra/(N*N/16)/255).toFixed(2),'normB', nr?'':'none'); }
const list=LAYERS.filter(l=>!l[1].startsWith('(')&&(!only.length||only.includes(l[0]))); let i=0; await Promise.all(Array.from({length:5},async()=>{while(i<list.length){const l=list[i++];try{await pack(l);}catch(e){console.log('FAIL',l[0],e.stack);}}}));
console.log('DONE');
