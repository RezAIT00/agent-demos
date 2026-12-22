// AUDIO — owned by agent MOTION. Score and sound, all synthesised. The beat IS the stride: every note sits on RUN.clock phase, so the music slows and races with the horse.
//   schedule(actx, dest, t0) → {stop()}      play the film's sound from film time t0
//   render(sampleRate) → Promise<AudioBuffer> 90 s stereo, mastered, loops without a seam        renderWav(sampleRate) → Promise<ArrayBuffer>
(() => {
const {clock,lerp,clamp}=RUN,TOT=clock.strides,DUR=90,PI2=Math.PI*2;
const memo=new Map(),TP=p=>{const k=Math.round(p*960);if(memo.has(k))return memo.get(k);const w=Math.floor(p/TOT),r=w*DUR+clock.timeOfPhase(p-w*TOT);memo.set(k,r);return r}; // stride → seconds
const mtof=m=>440*Math.pow(2,(m-69)/12),H=RUN.hash;

// =================================================================== one-shots, written sample by sample
const svf=(sr,f,q)=>{let a=0,b=0,g=0,k=1/q,a1,a2,a3;const set=f=>{g=Math.tan(Math.PI*Math.min(f,sr*.46)/sr);a1=1/(1+g*(g+k));a2=g*a1;a3=g*a2};set(f);const o={set,lp:0,bp:0,hp:0,go(x){const v3=x-b,v1=a1*a+a2*v3,v2=b+a2*a+a3*v3;a=2*v1-a;b=2*v2-b;o.lp=v2;o.bp=v1*k;o.hp=x-k*v1-v2;return o}};return o};
const bank=new Map();
// make(key, seconds, channels, (L,R,sr,rng)=>…) → {L,R}
const make=(key,secs,ch,fn)=>(sr)=>{const k=key+'@'+sr;let b=bank.get(k);if(!b){const n=Math.ceil(secs*sr),L=new Float32Array(n),R=ch>1?new Float32Array(n):null;let s=7;for(const c of key)s=(s*31+c.charCodeAt(0))>>>0;fn(L,R||L,sr,RUN.rng(s));const f=Math.min(n,Math.floor(.004*sr));for(let i=0;i<f;i++){const g=i/f;L[n-1-i]*=g;if(R)R[n-1-i]*=g}bank.set(k,b={L,R})}return b};
const modes=(L,sr,list,amp=1)=>{for(const[f,a,d,ph=0]of list){if(f>sr*.45)continue;const w=PI2*f/sr,k=Math.exp(-1/(d*sr));let e=a*amp;for(let i=0;i<L.length&&Math.abs(e)>1e-5;i++){L[i]+=Math.sin(w*i+ph)*e;e*=k}}};
const drop=(L,sr,f0,f1,pd,amp,d,drv=0)=>{let ph=0,e=amp;const k=Math.exp(-1/(d*sr));for(let i=0;i<L.length;i++){const f=f1+(f0-f1)*Math.exp(-i/(pd*sr));ph+=PI2*f/sr;const s=Math.sin(ph)*e;L[i]+=drv?Math.tanh(s*drv)/drv:s;e*=k}};
const nburst=(L,sr,r,{f=1000,q=.7,amp=1,a=.001,d=.05,t=0,type='bp',f2,fd=.1})=>{const s=svf(sr,f,q),i0=Math.floor(t*sr);let e=1;const k=Math.exp(-1/(d*sr));for(let i=i0;i<L.length;i++){const x=i-i0;if(f2&&!(x&15))s.set(f2+(f-f2)*Math.exp(-x/(fd*sr)));s.go(r()*2-1);const at=Math.min(1,x/(a*sr+1));L[i]+=s[type]*amp*at*e;if(at>=1)e*=k;if(e<1e-4)break}};
const hoofs={
 water:v=>make('hWater'+v,.95,2,(L,R,sr,r)=>{const M=new Float32Array(L.length);drop(M,sr,118+v*9,44,.028,.95,.085,1.4);nburst(M,sr,r,{f:240,q:.8,amp:.75,d:.035,type:'lp'});for(let i=0;i<L.length;i++)L[i]=R[i]=M[i];
  for(const C of[L,R]){nburst(C,sr,r,{f:2600,f2:850,fd:.10,q:.6,amp:.62,a:.006,d:.085});nburst(C,sr,r,{f:5200,q:.7,amp:.24,a:.02,d:.15,t:.012});for(let j=0;j<16;j++){const t=.05+r()*r()*.6,f=900+r()*2600,i0=Math.floor(t*sr),d=.006+r()*.014,a=.05*(1-t);let ph=0;for(let i=0;i<d*5*sr&&i0+i<C.length;i++){ph+=PI2*f*(1+i/sr*9)/sr;C[i0+i]+=Math.sin(ph)*a*Math.exp(-i/(d*sr))*Math.min(1,i/40)}}}}),
 paper:v=>make('hPaper'+v,.22,1,(L,_,sr,r)=>{drop(L,sr,170+v*12,88,.012,.55,.034);nburst(L,sr,r,{f:1500+v*160,q:.9,amp:.55,d:.016});nburst(L,sr,r,{f:420,q:1.2,amp:.6,d:.022})}),
 wood:v=>make('hWood'+v,.34,1,(L,_,sr,r)=>{const f=172*(1+v*.045);modes(L,sr,[[f,.62,.055],[f*2.31,.34,.034],[f*3.93,.2,.02],[f*6.1,.1,.012]]);drop(L,sr,120,58,.02,.5,.05);nburst(L,sr,r,{f:2300,q:.8,amp:.4,d:.006})}),
 fold:v=>make('hFold'+v,.2,1,(L,_,sr,r)=>{modes(L,sr,[[640+v*70,.3,.014],[1480+v*90,.26,.009],[2550,.12,.006]]);nburst(L,sr,r,{f:3600,q:1,amp:.6,d:.007});drop(L,sr,150,85,.01,.4,.03)}),
 soft:v=>make('hSoft'+v,.4,1,(L,_,sr,r)=>{drop(L,sr,105+v*6,50,.025,.85,.075);nburst(L,sr,r,{f:700,q:.6,amp:.35,a:.004,d:.03})}),
 bit:v=>make('hBit'+v,.12,1,(L,_,sr,r)=>{let h=0,n=0;const per=sr/(4200-v*500);for(let i=0;i<L.length;i++){if(i>=n){h=r()<.5?-1:1;n+=per*(1+i/L.length*5)}L[i]=h*.55*Math.floor(15*Math.exp(-i/(.028*sr)))/15}}),
 block:v=>make('hBlock'+v,.2,1,(L,_,sr,r)=>{modes(L,sr,[[310+v*35,.55,.024],[742+v*50,.28,.013],[1210,.12,.009]]);nburst(L,sr,r,{f:950,q:.8,amp:.7,d:.018});drop(L,sr,130,70,.012,.45,.035)}),
 synth:v=>make('hSynth'+v,.4,1,(L,_,sr,r)=>{drop(L,sr,230-v*10,62,.03,.8,.075,1.6);nburst(L,sr,r,{f:5200,q:.7,amp:.2,d:.012})}),
 glass:v=>make('hGlass'+v,1.2,1,(L,_,sr,r)=>{modes(L,sr,[[1760+v*233,.16,.32],[2790+v*310,.11,.22],[4410+v*170,.07,.12]]);drop(L,sr,90,46,.03,.5,.09)}),
};
const D={
 kick:make('kick',.42,1,(L,_,sr,r)=>{drop(L,sr,165,47,.032,1,.13,1.7);nburst(L,sr,r,{f:3400,q:.7,amp:.25,d:.004})}),
 snare:make('snare',.34,1,(L,_,sr,r)=>{modes(L,sr,[[186,.5,.05],[331,.3,.035]]);nburst(L,sr,r,{f:1700,q:.5,amp:.8,d:.075,type:'hp'})}),
 gated:make('gated',.42,2,(L,R,sr,r)=>{for(const C of[L,R]){modes(C,sr,[[172,.5,.08],[262,.25,.05]]);const s=svf(sr,2300,.5);for(let i=0;i<C.length;i++){const t=i/sr;s.go(r()*2-1);C[i]+=(s.bp*.9+s.hp*.35)*(t<.24?.42+.5*Math.exp(-t/.03):.42*Math.exp(-(t-.24)/.018))}}}),
 hat:make('hat',.09,1,(L,_,sr,r)=>nburst(L,sr,r,{f:8200,q:.7,amp:.5,d:.018,type:'hp'})),
 ohat:make('ohat',.4,1,(L,_,sr,r)=>nburst(L,sr,r,{f:7600,q:.7,amp:.42,d:.1,type:'hp'})),
 ride:make('ride',.8,1,(L,_,sr,r)=>{modes(L,sr,[[3130,.05,.3],[4470,.06,.24],[5230,.05,.2],[7410,.04,.16]]);nburst(L,sr,r,{f:7000,q:.7,amp:.2,d:.05,type:'hp'})}),
 crash:make('crash',2.6,2,(L,R,sr,r)=>{for(const C of[L,R]){nburst(C,sr,r,{f:4200,q:.5,amp:.5,a:.002,d:.55,type:'hp'});for(let i=0;i<26;i++)modes(C,sr,[[2400+r()*7000,.012,.2+r()*.6,r()*6]])}}),
 taiko:make('taiko',1.6,1,(L,_,sr,r)=>{drop(L,sr,112,61,.045,1,.34,1.3);modes(L,sr,[[98,.3,.18],[139,.2,.11],[176,.12,.08]]);nburst(L,sr,r,{f:620,q:.7,amp:.55,d:.018})}),
 rim:make('rim',.1,1,(L,_,sr,r)=>{modes(L,sr,[[1650,.5,.012],[2540,.3,.008]]);nburst(L,sr,r,{f:3000,q:1,amp:.2,d:.004})}),
 timp:make('timp',2.4,1,(L,_,sr,r)=>{modes(L,sr,[[73.4,.8,.6],[110,.34,.42],[146,.22,.3],[180,.12,.2]]);nburst(L,sr,r,{f:300,q:.7,amp:.35,d:.014})}),
 boom:make('boom',3.4,1,(L,_,sr,r)=>{drop(L,sr,92,34,.11,1,.85,1.2);nburst(L,sr,r,{f:160,q:.6,amp:.5,a:.004,d:.12,type:'lp'})}),
 clack:make('clack',.24,1,(L,_,sr)=>modes(L,sr,[[1180,.5,.03],[1870,.35,.022],[3010,.15,.012]])),
 fold:make('foldc',.14,1,(L,_,sr,r)=>{for(let j=0;j<5;j++)nburst(L,sr,r,{f:2200+r()*3800,q:2.4,amp:.5,d:.003+r()*.004,t:j*.006+r()*.006});modes(L,sr,[[1930,.1,.012]])}),
 heart:make('heart',.9,1,(L,_,sr)=>{const A=new Float32Array(L.length),B=new Float32Array(L.length);drop(A,sr,72,41,.04,1,.075);drop(B,sr,62,37,.04,.75,.085);const o=Math.floor(.27*sr);for(let i=0;i<L.length;i++)L[i]=A[i]+(i>=o?B[i-o]:0)}),
 snort:make('snort',.62,1,(L,_,sr,r)=>{const F=[svf(sr,520,3),svf(sr,1150,4),svf(sr,2500,4)],b=svf(sr,17,1);for(let i=0;i<L.length;i++){const t=i/sr,x=r()*2-1,e=Math.min(1,t/.05)*Math.exp(-Math.max(0,t-.08)/.13);b.go(r()*2-1);const fl=1+b.lp*5;L[i]=(F[0].go(x).bp*.8+F[1].go(x).bp*.55+F[2].go(x).bp*.3)*e*fl}}),
 splat:make('splat',1.3,2,(L,R,sr,r)=>{const M=new Float32Array(L.length);drop(M,sr,150,40,.05,1,.14,1.4);for(const C of[L,R]){for(let i=0;i<C.length;i++)C[i]=M[i];nburst(C,sr,r,{f:1900,f2:420,fd:.13,q:.7,amp:1,a:.004,d:.12});for(let j=0;j<34;j++){const t=.03+r()*r()*.9,f=240+r()*900,i0=Math.floor(t*sr),d=.012+r()*.03;let ph=0;for(let i=0;i<d*5*sr&&i0+i<C.length;i++){ph+=PI2*f*(1+i/sr*14)/sr;C[i0+i]+=Math.sin(ph)*.13*Math.exp(-i/(d*sr))*Math.min(1,i/60)}}}}),
 flip:make('flip',.62,2,(L,R,sr,r)=>{[L,R].forEach((C,c)=>{const s=svf(sr,900,.8),m=svf(sr,38,1);for(let i=0;i<C.length;i++){const t=i/sr,u=t/.62;if(!(i&15))s.set(700+5200*Math.pow(Math.sin(Math.PI*Math.min(1,u*1.15)),1.6));m.go(r()*2-1);const e=Math.pow(Math.sin(Math.PI*Math.min(1,u)),1.4)*(c?u*.6+.6:1.2-u*.6);C[i]=s.go(r()*2-1).bp*e*(.75+m.lp*7)}nburst(C,sr,r,{f:700,q:.8,amp:1.1,d:.02,t:.5});nburst(C,sr,r,{f:190,q:1,amp:1.1,d:.03,t:.5})})}),
 tear:make('tear',1.5,2,(L,R,sr,r)=>{for(const C of[L,R]){const s=svf(sr,2600,.9);let g=0;for(let i=0;i<C.length;i++){const u=i/C.length,den=(.012+.05*u)*Math.sin(Math.PI*Math.pow(u,.7));if(r()<den)g=.4+r()*.9;g*=.982;if(!(i&31))s.set(1500+3600*u);C[i]=s.go((r()*2-1)*g).bp*1.5*(.55+.6*u)}}}),
 smash:make('smash',2.8,2,(L,R,sr,r)=>{for(const C of[L,R]){nburst(C,sr,r,{f:3300,q:.4,amp:1.5,d:.05,type:'hp'});nburst(C,sr,r,{f:5200,q:.5,amp:.6,d:.35,type:'hp'});drop(C,sr,130,38,.06,1.1,.3,1.3);for(let j=0;j<230;j++){const t=-Math.log(1-r()*.985)*.42,f=2000+Math.pow(r(),1.5)*9500,i0=Math.floor(t*sr),d=.012+r()*.10,a=.12*(1-Math.min(.8,t*.4))*r();const w=PI2*f/sr,w2=w*(1.47+r()*.3);for(let i=0;i<d*6*sr&&i0+i<C.length;i++)C[i0+i]+=(Math.sin(w*i)+.5*Math.sin(w2*i))*a*Math.exp(-i/(d*sr))}}}),
 crack:make('crack',.5,2,(L,R,sr,r)=>{for(const C of[L,R])for(let j=0;j<9;j++)nburst(C,sr,r,{f:2600+r()*5000,q:1.2,amp:1.2,d:.003+r()*.01,t:j?r()*.13:0})}),
 whoosh:make('whoosh',1.5,2,(L,R,sr,r)=>{[L,R].forEach((C,c)=>{const s=svf(sr,400,.9);for(let i=0;i<C.length;i++){const u=i/C.length;if(!(i&15))s.set(260+2600*Math.pow(Math.sin(Math.PI*u),2));C[i]=s.go(r()*2-1).bp*Math.pow(Math.sin(Math.PI*Math.pow(u,.8)),2)*(c?.5+u:1.5-u)}})}),
 riser:make('riser',3,2,(L,R,sr,r)=>{for(const C of[L,R]){const s=svf(sr,300,1.4);let ph=r();for(let i=0;i<C.length;i++){const u=i/C.length;if(!(i&15))s.set(300*Math.pow(24,u));C[i]=s.go(r()*2-1).bp*u*u*.9*Math.min(1,(1-u)*60)}}}),
 wave:v=>make('wave'+v,8,2,(L,R,sr,r)=>{for(const C of[L,R]){const s=svf(sr,500,.5),h=svf(sr,3200,.6);let b=0;for(let i=0;i<C.length;i++){const u=i/C.length,x=r()*2-1;b+=.02*(x-b);if(!(i&63))s.set(260+1500*Math.pow(Math.sin(Math.PI*Math.pow(u,.8)),3));const e=Math.pow(Math.sin(Math.PI*u),2);C[i]=(b*1.3+s.go(x).bp*.95+h.go(x).bp*.30*e)*e}}}),
};
const scratch=(v,len)=>make('scr'+v+'_'+len,len,1,(L,_,sr,r)=>{const s=svf(sr,3100+v*420,1.1),b=svf(sr,760+v*60,1.6),g=svf(sr,95+v*14,1.2);for(let i=0;i<L.length;i++){const u=i/L.length,x=r()*2-1;g.go(r()*2-1);const e=Math.pow(Math.sin(Math.PI*Math.pow(u,.6)),.7);if(!(i&31))s.set((2700+v*420)*(1+.5*Math.sin(Math.PI*u)));L[i]=(s.go(x).bp*.8+b.go(x).bp*.4)*e*Math.max(0,.55+g.bp*2.6)}});
// plucked string (Karplus-Strong, fractional delay)
const pluck=(m,br=.5,d=.996,secs=1.3)=>make(`pl${m}_${br}_${d}`,secs,1,(L,_,sr,r)=>{const f=mtof(m),per=sr/f-.5,n=Math.floor(per),fr=per-n,B=new Float32Array(n+2);let lp=0;for(let i=0;i<=n+1;i++){lp+=(br)*((r()*2-1)-lp);B[i]=lp}const pk=Math.max(1,Math.floor(n*.22));const E=B.slice();for(let i=0;i<=n+1;i++)B[i]=E[i]-E[(i+pk)%(n+1)];
 let w=0,z=0;const N=n+2,dd=Math.pow(d,220/f*1.6);for(let i=0;i<L.length;i++){const a=B[w],b=B[(w+1)%N],y=a+(b-a)*(1-fr);const o=(y+z)*.5*dd;z=y;L[i]=y*.9;B[w]=o;w=(w+1)%N}let mx=0;for(const x of L)mx=Math.max(mx,Math.abs(x));for(let i=0;i<L.length;i++)L[i]*=.7/mx});
const mbox=m=>make('mb'+m,2.2,1,(L,_,sr,r)=>{const f=mtof(m);modes(L,sr,[[f,.42,.62],[f*2.003,.13,.3],[f*3.01,.07,.17],[f*5.43,.075,.06],[f*8.2,.04,.025]]);nburst(L,sr,r,{f:5200,q:1,amp:.12,d:.004})});
const marim=m=>make('ma'+m,.9,1,(L,_,sr,r)=>{const f=mtof(m);modes(L,sr,[[f,.6,.17],[f*3.98,.17,.05],[f*9.4,.06,.016]]);nburst(L,sr,r,{f:1800,q:1,amp:.14,d:.005})});
const spark=m=>make('sp'+m,1.4,1,(L,_,sr)=>{const f=mtof(m);modes(L,sr,[[f,.3,.26],[f*2.76,.13,.14],[f*5.4,.05,.06]])});

// =================================================================== the score: a list of events in film seconds
let EV=null,KICKS=null,GR='mus';
const score=()=>{if(EV)return EV;EV=[];KICKS=[];
 const smp=(b,t,v,o={})=>EV.push({g:GR,k:'s',b,t,v,d:o.d||2.5,r:o.r||1,p:o.p||0,bus:o.bus||'dry',lp:o.lp});
 const syn=(k,m,t,d,v,o={})=>EV.push({g:GR,k,m,t,d,v,p:o.p||0,bus:o.bus||'hall',...o});
 const kick=(t,v=1,b=D.kick,bus='dry')=>{smp(b,t,v,{bus});KICKS.push([t,Math.min(1,v)])};
 // the tune, in strides, D minor (69 = A4). A asks, B answers. chords change every two strides
 const A=[[0,1,69],[1,1,74],[2,1,77],[3,.5,76],[3.5,.5,74],[4,1,72],[5,.5,69],[5.5,.5,72],[6,1.5,76],[7.5,.5,74]];
 const B=[[0,1,74],[1,1,77],[2,1.5,81],[3.5,.5,79],[4,1,76],[5,.5,79],[5.5,.5,76],[6,2,74]];
 const dm=[50,57,62,65,69],bb=[46,53,58,62,65],fa=[41,53,57,60,65],cc=[48,55,60,64,67],gm=[43,55,58,62,67],a7=[45,52,57,61,64];
 const CA=[dm,bb,fa,cc],CB=[bb,fa,cc,dm];
 const SC=[0,2,3,5,7,8,10],dia=(m,n)=>{const d=m-62,o=Math.floor(d/12);let i=SC.indexOf(((d%12)+12)%12);if(i<0)return m-3;i+=n;const w=Math.floor(i/7);return 62+(o+w)*12+SC[i-w*7]};   // n scale steps away, in D minor
 const each=(s0,mel,fn,sh=0,to=99)=>mel.forEach(([b,d,m],i)=>{if(b<to)fn(TP(s0+b),TP(s0+b+Math.min(d,to-b))-TP(s0+b),m+sh,i,b)});
 const chord=(s0,C,fn,sh=0,to=99)=>C.forEach((c,i)=>{if(i*2<to){const a=TP(s0+i*2),z=TP(s0+Math.min(to,i*2+2));fn(c.map(x=>x+sh),a,z-a,i)}});
 const S={beach:0,pencil:20,ink:31,comic:40,anime:49,page:59,fold:64,oil:76,enter:91,pixel:93,voxel:103,neon:114,burst:125};
 const beats=(s,n,step,fn)=>{for(let i=0;i<n/step-1e-6;i++)fn(TP(s+i*step),i*step,i)};

 // ------------------------------------------------ hoofbeats: every strike of the film, at the clock's own times
 const F=RUN.Horse?.FALLS||{hhoofL:0,hhoofR:.10,fhoofL:.30,fhoofR:.42};
 const lands=(n,p,t)=>{try{const h=RUN.Horse.pose(p+.03,{leap:RUN.leap(t+.02),t:t+.02}).hooves.find(h=>h.name===n);return h.contact>0}catch(e){return RUN.leap(t)<.2}};
 GR='hoof';let ix=0;for(let s=0;s<TOT;s++)for(const n in F){const p=s+F[n],t=TP(p);if(t>=DUR)continue;const v4=(ix*7+s*3)%4;ix++;if(!lands(n,p,t)||RUN.lift(t)>.06)continue;
  const rt=clock.rate(t),hind=n[0]==='h',lead=n==='fhoofR',ac=(hind?1:.86)*(lead?1.1:1)*(.92+.16*H(ix)),pan=(n.endsWith('L')?-.14:.14)+(hind?-.10:.10),pr=.94+.12*H(ix+50);
  const w=(k,v,o={})=>smp(hoofs[k](v4),t,v*ac,{r:pr*(o.r||1),p:pan,bus:o.bus||'room',d:1.4});
  if(t<18||t>=85){const g=t>=85?RUN.ss(85,89,t):1-RUN.ss(17.2,18.3,t);if(g>.02){w('water',.50*g*lerp(1.12,.9,rt),{r:lerp(.62,1.02,rt),bus:'hoof'});if(rt<.5)smp(D.boom,t,.17*g*ac,{r:1.35,bus:'dry',d:1.3})}if(t>17.2&&t<18)w('paper',.5*(1-g))}
  else if(t<25)w('paper',.88);else if(t<30)w('paper',.9,{r:.8});else if(t<35)w('paper',1.0,{r:1.1});else if(t<40.3)w('soft',.66,{r:1.1});
  else if(t<42.4)w('paper',.7,{r:.9});else if(t<46)w('wood',.72,{r:lerp(.8,1,rt)});else if(t<53.5){w('fold',.72);w('wood',.36)}else if(t<62.5)w('soft',.56);
  else if(t<69)w('bit',.36,{bus:'dry'});else if(t<74.5)w('block',.78);else if(t<81)w('synth',.55);
  else w('glass',.2*(1-RUN.ss(84,87,t)),{bus:'far',r:.8});}

 // ------------------------------------------------ BEACH  0–18  sea, low strings, a horn far off
 GR='sea';for(let i=0;i<12;i++){const t=i*7.5,g=u=>u<0?0:Math.max(1-RUN.ss(13.5,18.2,u),RUN.ss(82,88,u));const v=Math.max(g(t+3.7),g(t+2));for(const[o,p,m]of[[0,-.35,0],[3.75,.35,1]]){const tt=t+o,vv=g(tt+4);if(vv>.02&&(tt<17||tt>78))smp(D.wave((i*2+m)%3),tt,.25*vv*(tt+8>18&&tt<18?.6:1),{p,bus:'dry',d:8})}}
 GR='mus';smp(D.boom,0,.55,{bus:'hall',d:3.4});smp(D.timp,0,.5,{bus:'hall'});
 for(const[m,v]of[[38,.17],[45,.11],[50,.10],[57,.07],[62,.05]])syn('str',m,0,TP(4)+1.2,v*.82,{a:.05,rl:2.4,br:900,p:(m%5-2)*.12});
 [[4,CA],[12,CB]].forEach(([s,C],q)=>chord(s,C,(c,t,d,i)=>{const lift=q&&i===3;c.slice(0,4).forEach((m,j)=>syn('str',j?m:m-12,t,d+.5,(j?.06:.12)*(q?1.12:.9),{a:.45,rl:1.1,br:lift?1500:780+q*380,p:(j-1.5)*.24}));if(!lift){smp(D.timp,t,.30+.08*q,{bus:'hall',r:[1,.794,1.189,.891][q?[1,2,3,0][i]:i]})}}));
 each(4,A,(t,d,m)=>syn('horn',m-12,t,d+.12,.25,{p:-.12}));each(4,A,(t,d,m)=>{syn('str',m-12,t,d+.2,.08,{a:.12,rl:.4,br:1900,p:.15});syn('str',m,t,d+.2,.035,{a:.16,rl:.5,br:3000,p:.3})});
 each(12,B,(t,d,m,i,b)=>{if(b<6){syn('str',m,t,d+.2,.085,{a:.1,rl:.5,br:2600,p:.2});syn('str',m-12,t,d+.2,.075,{a:.1,rl:.5,br:1900,p:-.2});syn('horn',m-12,t,d+.1,.15,{p:-.1})}});
 // the leap: everything lets go but one long high note
 for(const[m,v]of[[74,.05],[81,.045],[86,.03]])syn('str',m,15.35,2.6,v,{a:.7,rl:1.0,br:3600,bus:'big',p:(m%3-1)*.3});syn('str',38,15.35,2.0,.10,{a:.3,rl:.9,br:500});smp(D.whoosh,15.0,.22,{r:.62,bus:'hall',d:3});
 for(let s=6;s<18;s++){smp(D.snort,TP(s+.56),.12+.05*H(s),{bus:'room',p:.18,r:.86+.1*H(s+9)})}
 // ------------------------------------------------ 17–18.4 the pencil draws the world
 for(let i=0;i<15;i++){const u=i/15,t=17.0+1.35*u+.05*H(i+3),l=[.16,.24,.34][i%3];smp(scratch(i%4,l),t,.34*(.7+.5*H(i)),{p:Math.sin(i*2.1)*.55,r:.85+.4*H(i+20),bus:'room',d:.8})}
 smp(hoofs.water(2),17.42,.62,{bus:'hoof',r:.6,d:1.5});smp(hoofs.water(0),17.45,.4,{bus:'hoof',r:.7,p:.2,d:1.4});smp(D.boom,17.42,.3,{r:1.2,bus:'room'});   // landing
 // ------------------------------------------------ PENCIL 18–25  pizzicato
 {const s=S.pencil,z=S.ink-s;each(s,A,(t,d,m)=>{smp(pluck(m,.6,.9945),t,.78,{bus:'hall',p:.12});smp(pluck(m-12,.42,.994),t,.44,{bus:'hall',p:-.1})});
  each(s+8,[[0,.5,79],[.5,.5,77],[1,.5,74],[1.5,.5,77],[2,.5,76],[2.5,.25,73],[2.75,.25,76]],(t,d,m)=>{smp(pluck(m,.55,.9945),t,.56,{bus:'hall',p:.12});smp(pluck(m-12,.42,.994),t,.3,{bus:'hall',p:-.1})});
  chord(s,[...CA,gm,a7],(c,t,d,i)=>{for(let b=0;b<(i<5?2:1);b++){smp(pluck(c[0]-(c[0]>47?12:0),.35,.9965,1.6),TP(s+i*2+b),.62,{bus:'room'});for(const o of[.5,.75])[1,2,3].forEach(j=>smp(pluck(c[j],.38,.992),TP(s+i*2+b+o)+j*.007,.17*(o>.6?.75:1),{bus:'hall',p:(j-2)*.4}))}});
  chord(s,[...CA,gm,a7],(c,t,d,i)=>{if(i>=2)c.slice(1,4).forEach((m,j)=>syn('str',m,t,d+.3,.028+.006*i,{a:.5,rl:.6,br:1300,p:(j-1)*.4}))},0,11);
  beats(s+.0,z,.25,(t,b,i)=>{if(i%4!==0||i%8===4)smp(scratch(i%4,i%4===2?.13:.07),t,(i%4===2?.19:.11),{p:.35*Math.sin(i),bus:'dry',d:.4,r:1.1+.2*H(i)})})}
 for(const t of[25,30,35,40.3]){smp(D.flip,t-.36,.55,{bus:'room',d:1,r:.95+.1*H(t)})}
 // ------------------------------------------------ INK 25–30  drum and bamboo
 {const s=S.ink;const hit=(b,v,r=1)=>kick(TP(s+b),v,D.taiko,'hall');[[0,1],[1,.5],[1.5,.42],[2,.85],[3,.5],[3.5,.6],[3.75,.45],[4,1],[5,.5],[5.5,.42],[6,.85],[6.5,.4],[7,.6],[7.5,.6],[8,.8],[8.25,.5],[8.5,.7],[8.75,.8]].forEach(([b,v])=>hit(b,v*.6));
  beats(s,9,.5,(t,b,i)=>{if(i%2)smp(D.rim,t,.2,{bus:'hall',p:.4})});for(const b of[0,4])smp(D.clack,TP(s+b),.32,{bus:'big',p:-.3});
  each(s,A,(t,d,m,i)=>syn('flute',m,t,d*(i===7?.9:1.02),.27,{sc:i%2?-1.2:-2,bus:'big',p:.08}));
  chord(s,[dm,bb,fa,cc,a7],(c,t,d,i)=>{if(i>3)return;[0,.5,.75,1.5].forEach((o,j)=>smp(pluck([c[0],c[1],c[2],c[1]][j]+(j?0:0),.75,.997,2),TP(s+i*2+o),.36,{bus:'hall',p:-.35+.1*j}))});
  syn('str',38,TP(s),TP(s+8)-TP(s),.10,{a:.2,rl:.6,br:420});smp(D.splat,TP(s)+.02,.2,{bus:'hall',r:.7})}
 // ------------------------------------------------ COMIC 30–35  brass
 {const s=S.comic;kick(TP(s),.9);smp(D.crash,TP(s),.34,{bus:'room'});
  each(s,A,(t,d,m,i)=>{const l=Math.min(d*.72,.32);syn('brass',m,t,l,.15,{p:.1});syn('brass',dia(m,-2),t,l,.085,{p:-.2});syn('brass',m-12,t,l,.13,{p:.25});smp(marim(m+12),t,.18,{bus:'room',p:-.3})});
  const walk=[38,41,45,44, 46,50,53,52, 41,45,48,47, 48,52,55,49, 45,49];beats(s,9,.5,(t,b,i)=>smp(pluck(walk[i]-(walk[i]>48?12:0),.5,.9965,1),t,.62,{bus:'dry'}));
  chord(s,CA,(c,t,d,i)=>{for(const o of[.75,1.5])c.slice(1).forEach((m,j)=>syn('brass',m+(j===3?2:0),TP(s+i*2+o),.1,.062,{p:(j-1.5)*.4}))});
  beats(s,9,.25,(t,b,i)=>{if(i%4===0)smp(D.ride,t,.3,{p:.35});if(i%4===3||i%4===2)smp(D.hat,t,i%4===3?.32:.18,{p:.35})});
  beats(s,9,1,(t,b,i)=>{if(i%2)smp(D.snare,t,.44,{bus:'room'});else kick(t,.6)});
  [8,8.33,8.66].forEach((b,j)=>[62,65,69,72].forEach(m=>syn('brass',m+j*2,TP(s+b),.12,.075,{p:(m-67)*.08})));smp(D.snare,TP(s+8.5),.4,{bus:'room'});smp(D.snare,TP(s+8.75),.5,{bus:'room'})}
 // ------------------------------------------------ ANIME 35–40.3  up a tone, strings flying, drums
 {const s=S.anime,u=2;smp(D.crash,TP(s),.42,{bus:'hall'});each(s,B,(t,d,m)=>{syn('str',m+u,t,d+.08,.095,{a:.03,rl:.22,br:5200,p:.2});syn('str',m+u+12,t,d+.08,.05,{a:.03,rl:.22,br:6800,p:-.25});syn('brass',m+u-12,t,d,.095,{p:0,bus:'hall'});smp(mbox(m+u+12),t,.13,{bus:'hall',p:-.2})});
  chord(s,[...CB,cc],(c,t,d,i)=>{syn('bass',c[0]-(c[0]>47?12:0)+u,t,d*.98,.18,{br:700});c.slice(1).forEach((m,j)=>syn('str',m+u,t,d+.15,.042,{a:.06,rl:.3,br:2600,p:(j-1.5)*.35}));
   const ar=[c[2],c[3],c[4],c[3]];for(let j=0;j<8;j++){syn('str',ar[j%4]+u+12,TP(s+i*2+j*.25),TP(s+i*2+j*.25+.2)-TP(s+i*2+j*.25),.042,{a:.008,rl:.06,br:6000,p:-.35})}},0,10);
  beats(s,10,.25,(t,b,i)=>{const m=i%8;if(m===0||m===3||m===6)kick(t,m?.62:.85);if(m===4)smp(D.snare,t,.62,{bus:'room'});if(i%2===0)smp(D.hat,t,.34,{p:.3});if(i===30||i===14)smp(D.ohat,t,.3,{p:.3})});
  [9,9.25,9.5,9.625,9.75,9.875].forEach((b,j)=>smp(D.snare,TP(s+b),.34+.06*j,{bus:'room'}))}
 // ------------------------------------------------ OFF THE PAGE 40.3–46  a breath, the tear, the landing on wood
 {const t0=TP(S.page+.2);[[74,.0],[69,.35],[65,.7],[62,1.05]].forEach(([m,o])=>smp(pluck(m+12,.5,.996,1.6),t0+.35+o,.30,{bus:'big',p:.3-o*.5}));
  for(let i=0;i<7;i++)smp(scratch(i%4,.16),40.75+i*.22,.13,{p:-.5+i*.15,bus:'room',d:.5});
  smp(D.riser,41.2,.30,{r:3/1.25,bus:'hall',d:1.4});smp(D.tear,42.25,.50,{bus:'room',r:.95,d:1.8});kick(42.4,.55,D.boom,'hall');smp(D.whoosh,42.3,.4,{r:.7,bus:'hall',d:2.4});
  for(const[m,v]of[[34,.13],[46,.09],[53,.075],[58,.06],[62,.06],[69,.05],[74,.045],[77,.035]])syn('str',m,42.35,2.0,v,{a:.35,rl:.9,br:m>60?3400:1100,bus:'big',p:(m%5-2)*.2});
  each(0,[[0,1,81],[1,1,77]],()=>{});syn('horn',69,42.5,.85,.15,{bus:'big'});syn('horn',74,43.3,1.15,.17,{bus:'big'});
  for(const[m,v]of[[36,.12],[48,.08],[55,.06],[60,.05],[64,.05],[67,.04]])syn('str',m,44.3,TP(64)-44.3+.15,v,{a:.12,rl:.5,br:1500,p:(m%5-2)*.2});smp(hoofs.wood(1),44.22,.9,{bus:'room',r:.7});smp(hoofs.wood(2),44.25,.7,{bus:'room',r:.75});kick(44.22,.5,D.timp,'hall');
  [[62.6,76],[63,79],[63.33,76],[63.66,72]].forEach(([p,m])=>smp(pluck(m,.5,.995),TP(p),.44,{bus:'hall',p:.15}))}
 // ------------------------------------------------ ORIGAMI 46–53.5  music box and folding paper
 {const s=S.fold;each(s,A,(t,d,m)=>{smp(mbox(m+12),t,.42,{bus:'hall',p:.1});smp(mbox(m),t,.16,{bus:'hall',p:-.15})});each(s+8,[[0,1,79],[1,.5,77],[1.5,.5,74],[2,1,76],[3,.5,73],[3.5,.5,76]],(t,d,m)=>smp(mbox(m+12),t,.42,{bus:'hall',p:.1}));
  chord(s,[...CA,gm,a7],(c,t,d,i)=>{const up=[c[1],c[2],c[3],c[4],c[3],c[2],c[3],c[4]];up.forEach((m,j)=>smp(mbox(m+12),TP(s+i*2+j*.25),.12,{bus:'hall',p:-.4+.1*j}));smp(pluck(c[0]-(c[0]>47?12:0),.3,.997,1.8),t,.55,{bus:'room'});smp(pluck(c[1],.3,.996,1.4),TP(s+i*2+1),.34,{bus:'room'});c.slice(1,4).forEach((m,j)=>syn('str',m,t,d+.3,.026,{a:.4,rl:.6,br:1100,p:(j-1)*.4}))});
  beats(s,12,.25,(t,b,i)=>{const w=[.42,0,.2,.26][i%4];if(w)smp(D.fold,t+.004*(i%3),w*(.8+.4*H(i)),{p:.5*Math.sin(i*1.7),bus:'dry',d:.3,r:.85+.4*H(i+7)})});
  beats(s,12,1,(t,b,i)=>{if(i%4===3)smp(D.flip,t,.10,{r:1.7,bus:'room',p:.3,d:.6})});smp(D.riser,51.9,.16,{r:3/1.55,bus:'hall',d:1.8})}
 // ------------------------------------------------ OIL 53.5–62  the whole tune, broad and warm
 {const s=S.oil;smp(D.splat,53.5,.75,{bus:'hall'});kick(53.5,.6,D.boom,'hall');
  const C=[[38,57,60,65,69,76],[34,57,62,65,69,74],[41,57,60,64,69,72],[36,55,62,64,67,74],[34,57,62,65,70,74],[33,57,60,65,69,77],[36,58,62,64,69,72],[38,57,62,66,69,76]];
  const mel=[...A,...B.map(([b,d,m])=>[b+8,d,m])];each(s,mel,(t,d,m,i,b)=>{const g=b>=8?1.15:1;syn('str',m,t,d+.22,.10*g,{a:.09,rl:.4,br:4600,p:.18});syn('str',m-12,t,d+.22,.085*g,{a:.09,rl:.4,br:2300,p:-.18});if(b>=8)syn('str',m+12,t,d+.22,.055,{a:.12,rl:.4,br:7000,p:.3});syn('horn',m-12,t,d+.1,.08*g,{p:-.1})});
  chord(s,C,(c,t,d,i)=>{const g=i>3?1.15:1;syn('str',c[0],t,d+.4,.15*g,{a:.16,rl:.7,br:620});c.slice(1).forEach((m,j)=>syn('str',m,t,d+.5,.036*g,{a:.35,rl:.8,br:1700,p:(j-2)*.3}));c.slice(1,4).forEach((m,j)=>syn('choir',m,t,d+.5,.034*g,{a:.5,rl:.9,p:(j-1)*.5}));
   const ar=[c[0]+12,c[1],c[2],c[3],c[4],c[5],c[4],c[3]];ar.forEach((m,j)=>smp(pluck(m,.7,.9985,2.4),TP(s+i*2+j*.25),.20*(j?1:1.3),{bus:'hall',p:-.45+.13*j}))});
  [[4,.22],[8,.42],[12,.26]].forEach(([b,v])=>{smp(D.timp,TP(s+b),v,{bus:'hall',r:b===8?.794:1});});smp(D.crash,TP(s+8),.18,{bus:'big',r:.8});beats(s,15,1,(t,b,i)=>smp(D.ride,t,.10+.03*(i%4===0),{p:.3,bus:'hall',r:.8}));
  smp(D.riser,60.9,.30,{r:3/2.1,bus:'hall',d:2.4})}
 // ------------------------------------------------ INTO THE SCREEN 62–63.5
 {smp(D.whoosh,62.3,.42,{r:1.1,bus:'hall',d:1.6});kick(63.1,.7,D.boom,'hall');for(let i=0;i<14;i++)syn('chip',62+[0,3,7,10,12,15,19][i%7]+12*Math.floor(i/7),63.0+i*.038,.036,.075,{w:i%2?.25:.5,bus:'room',p:Math.sin(i)*.4})}
 // ------------------------------------------------ PIXEL 63.5–69  chiptune
 {const s=S.pixel;each(s,A,(t,d,m,i,b)=>{syn('chip',m+12,t,d*.86,.16,{w:.25,vib:1,p:.05,bus:'dry'});const e=TP(s+b+.75)-t;syn('chip',m+12,t+e,d*.6,.055,{w:.25,p:-.6,bus:'room'})});each(s+8,[[0,.25,81],[.25,.25,79],[.5,.25,77],[.75,.25,79],[1,.25,81],[1.25,.25,83],[1.5,.25,84],[1.75,.25,85]],(t,d,m)=>syn('chip',m+12,t,d*.8,.15,{w:.25,p:.05,bus:'dry'}));
  chord(s,[...CA,a7],(c,t,d,i)=>{for(let j=0;j<16;j++){const a=TP(s+i*2+j*.125);syn('chip',c[1+j%4]+12,a,(TP(s+i*2+j*.125+.11)-a),.055,{w:.125,p:j%2?.5:.1,bus:'dry'})}for(let b=0;b<2;b++)[[0,.42],[.5,.2],[.75,.2]].forEach(([o,l])=>{const a=TP(s+i*2+b+o);syn('tri',c[0]-(c[0]>47?12:0)+(o===.75?12:0),a,TP(s+i*2+b+o+l)-a,.25,{bus:'dry'})})});
  beats(s,10,.25,(t,b,i)=>{if(i%4===0)smp(hoofs.bit(3),t,.24,{r:.36});if(i%8===4)smp(hoofs.bit(0),t,.36,{r:.8,p:.1});if(i%2)smp(hoofs.bit(1),t,.09,{r:2.2,p:-.2})});KICKS.push()}
 // ------------------------------------------------ VOXEL 69–74.5  blocks
 {const s=S.voxel;for(let i=0;i<13;i++)smp(marim([50,53,57,60,62,65,69,72,74,77,81,84,86][i]),69.0+i*.066,.34,{bus:'room',p:-.6+i*.1});
  each(s,B,(t,d,m,i,b)=>{syn('blk',m,t,Math.min(d,.9),.145,{p:.05,bus:'room'});syn('blk',m+12,t,Math.min(d,.6),.07,{p:-.2,bus:'room'});smp(marim(m),t,.35,{bus:'room',p:.2});syn('blk',m,TP(s+b+.75),.25,.05,{p:-.55,bus:'room'})});each(s+8,[[0,.5,77],[.5,.5,79],[1,.5,81],[1.5,.5,79],[2,.5,76],[2.5,.5,79]],(t,d,m)=>{syn('blk',m,t,d,.14,{bus:'room'});smp(marim(m),t,.35,{bus:'room',p:.2})});
  chord(s,[...CB,gm,a7],(c,t,d,i)=>{for(let b=0;b<(i<5?2:1);b++){[[0,.4],[.5,.2],[.75,.2]].forEach(([o,l])=>{const a=TP(s+i*2+b+o);syn('blk',c[0]-(c[0]>47?12:0)+(o===.5?12:0),a,TP(s+i*2+b+o+l)-a,.21,{bus:'dry',lo:1})});for(const o of[.25,.5])c.slice(1,4).forEach((m,j)=>smp(marim(m+(o<.4?0:12)),TP(s+i*2+b+o),.15,{bus:'room',p:(j-1)*.5}))}c.slice(1,4).forEach((m,j)=>syn('pad',m,t,d,.03,{a:.05,rl:.2,br:1500,p:(j-1)*.5}))},0,11);
  beats(s,11,.25,(t,b,i)=>{if(i%4===0)kick(t,.72);if(i%8===4)smp(D.clack,t,.42,{bus:'room',p:.15});if(i%8===4)smp(hoofs.block(2),t,.6,{r:1.5});if(i%4===2)smp(D.ohat,t,.26,{p:.3,d:.2});if(i%2)smp(D.hat,t,.2,{p:-.3});if(i%8===7)smp(D.rim,t,.2,{p:-.4})})}
 // ------------------------------------------------ NEON 74.5–80  synthwave, up a tone
 {const s=S.neon,u=2;smp(D.crash,TP(s),.36,{bus:'hall'});smp(D.whoosh,74.2,.3,{r:1.5,bus:'hall'});
  each(s,A,(t,d,m,i,b)=>{syn('lead',m+u,t,d*.98,.135,{p:0,bus:'hall',sc:i?0:-2});syn('lead',m+u+12,t,d*.98,.035,{p:.2,bus:'hall'});for(const[o,v]of[[.75,.04],[1.5,.022]])syn('lead',m+u,TP(s+b+o),d*.7,v,{p:o<1?-.6:.6,bus:'hall'})});
  each(s+8,[[0,1,81],[1,1,83],[2,.96,85]],(t,d,m)=>{syn('lead',m+u,t,d*.98,.13,{bus:'hall'});syn('lead',m+u-12,t,d*.98,.07,{bus:'hall'})});
  chord(s,[...CA,[43,55,59,62,67],a7],(c,t,d,i)=>{const n=i<5?2:1;c.slice(1).forEach((m,j)=>syn('pad',m+u,t,TP(s+i*2+n)-t,.05,{a:.04,rl:.25,br:2400,p:(j-1.5)*.5,bus:'hallD'}));
   for(let j=0;j<n*4;j++){const a=TP(s+i*2+j*.25),r=c[0]-(c[0]>47?12:0)+u;syn('bass',r+(j%4===3?12:0),a,TP(s+i*2+j*.25+.21)-a,.24,{br:j%4?900:1700,bus:'dryD'});const ar=[c[1],c[2],c[3],c[4],c[3]+12,c[4],c[3],c[2]];syn('arp',ar[j%8]+u+12,a,TP(s+i*2+j*.25+.16)-a,.075,{p:j%2?.5:-.5,bus:'hallD'})}});
  beats(s,11,.25,(t,b,i)=>{if(i%4===0)kick(t,.95);if(i%8===4)smp(D.gated,t,.55,{bus:'room'});if(i%4===2)smp(D.ohat,t,.22,{p:.25});else smp(D.hat,t,.18,{p:.25})});
  for(let j=0;j<8;j++)smp(D.snare,TP(s+9.0+j*.25),.14+.05*j,{bus:'room'});smp(D.riser,77.9,.34,{r:3/2.1,bus:'hall',d:2.2})}
 // ------------------------------------------------ BURST 80–90  the tape runs down, the glass goes, a heart, and the horse comes back
 {for(const[m,v]of[[40,.16],[52,.07],[59,.055],[64,.045]])syn('fall',m,80.0,.97,v,{bus:'hall',p:(m%5-2)*.2});smp(D.crack,80.95,.55,{bus:'hall'});smp(D.smash,81.05,.85,{bus:'hall',d:3});kick(81.05,.6,D.boom,'room');
  [126.0,126.5,127,127.5,128,128.5].forEach((p,i)=>{const t=TP(p);if(t>81.7&&t<87.6)smp(D.heart,t,.44*(1-.4*RUN.ss(85,87.5,t)),{bus:'room',d:1})});
  const sc=[86,88,91,93,98,100,103,105,110];for(let i=0;i<74;i++){const u=H(i+300),t=82.1+6.6*Math.pow(u,.85),k=RUN.ss(82,87,t);smp(spark(sc[Math.floor(H(i+77)*sc.length)]-(H(i+5)<.35?12:0)),t,(.035+.055*k)*(1-RUN.ss(87.6,89,t)),{p:(H(i+9)*2-1)*lerp(.95,.2,k),bus:'big',d:1.6})}
  // VI – VII – I, home to the opening bar
  const sw=(list,t,d,v,br)=>list.forEach((m,j)=>syn('str',m,t,d,v*(m<45?1.7:1),{a:d*.55,rl:.7,br:br*(m>60?1.8:1),bus:'hall',p:((j*2)%5-2)*.2}));
  sw([34,46,53,58,62,65,69],83.6,2.9,.036,1000);sw([36,48,55,60,64,67,74],86.3,2.2,.062,1500);sw([36,43,55,60,64,67,72,76],88.2,1.75,.082,2300);
  each(0,[],()=>{});[[86.35,1.0,69],[87.35,.95,74],[88.25,.85,76],[89.1,.85,79]].forEach(([t,d,m])=>{syn('horn',m-12,t,d+.12,.15,{p:-.1});syn('str',m,t,d+.2,.06,{a:.15,rl:.5,br:3200,p:.2})});
  smp(D.timp,88.2,.3,{bus:'hall',r:.891});for(let i=0;i<14;i++)smp(D.timp,88.75+i*.088,.05+.02*i,{bus:'hall',r:1.5*.891,d:1});smp(D.riser,87.4,.26,{r:3/2.6,bus:'hall',d:2.7})}
 EV=EV.filter(e=>e.t<DUR&&e.v>1e-4&&e.t>=0).sort((a,b)=>a.t-b.t);KICKS=KICKS.filter(k=>k[0]!==undefined).sort((a,b)=>a[0]-b[0]);return EV};

// =================================================================== the band: turns events into nodes
const BUS={dry:[1,0,0],dryD:[1,0,0,1],room:[1,0,.30],hoof:[1,.10,.12],hall:[1,.34,0],hallD:[1,.28,0,1],big:[.75,.75,0],far:[.35,.9,0]};
const irs=new Map();
const ir=(ac,secs,dark,seed,pre)=>{const k=[ac.sampleRate,seed].join();let d=irs.get(k);if(!d){const sr=ac.sampleRate,n=Math.floor(secs*sr);d=[0,1].map(c=>{const r=RUN.rng(seed+c*7919),x=new Float32Array(n),p=Math.floor((pre+c*.0013)*sr);let a=0,b=0,E=0;for(let i=p;i<n;i++){const t=(i-p)/sr,u=t/secs,co=lerp(.75,.10,Math.min(1,u*dark));const w=(r()*2-1);a+=co*(w-a);b+=.012*(a-b);x[i]=(a-b)*Math.exp(-6.2*u)*Math.min(1,t/.012+.25)/Math.sqrt(co)}
   for(let j=0;j<9;j++){const i=p+Math.floor((.006+r()*.055)*sr);x[i]+=(r()<.5?-1:1)*1.6*(1-j/12)}for(const v of x)E+=v*v;const g=1/Math.sqrt(E);for(let i=0;i<n;i++)x[i]*=g;return x});irs.set(k,d)}
 const B=ac.createBuffer(2,d[0].length,ac.sampleRate);B.copyToChannel(d[0],0);B.copyToChannel(d[1],1);return B};
const band=(ac,dest,t0,base,evs,tEnd)=>{ // film time t plays at context time base+(t-t0)
 const at=t=>base+(t-t0),cur=t0,nodes=[],bus={},abuf=new Map(),waves={};
 const mix=ac.createGain();mix.connect(dest);
 const conv=(s,dk,seed,pre,g)=>{const c=ac.createConvolver();c.normalize=false;c.buffer=ir(ac,s,dk,seed,pre);const o=ac.createGain();o.gain.value=g;c.connect(o).connect(mix);return c};let hall,room;
 const duckP=p=>{p.setValueAtTime(1,at(t0));let last=-1;for(const[t,v]of KICKS){if(t<cur||t>tEnd||t<62)continue;p.setValueAtTime(1,Math.max(at(t)-.001,at(t0)));p.linearRampToValueAtTime(1-.62*v,at(t)+.012);p.linearRampToValueAtTime(1,at(t)+.30)}};
 const out=n=>{if(bus[n])return bus[n];const[d,h,r,dk]=BUS[n],g=ac.createGain();let tail=g;if(dk){const k=ac.createGain();duckP(k.gain);g.connect(k);tail=k}const dr=ac.createGain();dr.gain.value=d;tail.connect(dr).connect(mix);if(h){hall=hall||conv(3.1,1.5,11,.018,1);const s=ac.createGain();s.gain.value=h;tail.connect(s).connect(hall)}if(r){room=room||conv(.75,1.1,23,.006,1);const s=ac.createGain();s.gain.value=r;tail.connect(s).connect(room)}return bus[n]=g};
 const pan=(n,e)=>{if(e.p){const p=ac.createStereoPanner();p.pan.value=clamp(e.p,-1,1);n.connect(p);p.connect(out(e.bus))}else n.connect(out(e.bus))};
 const env=(p,t,P)=>{let i=0;if(t+P[0][0]>=cur){p.setValueAtTime(P[0][1],at(t+P[0][0]));i=1}else{while(i<P.length&&t+P[i][0]<=cur)i++;const a=P[i-1],b=P[i];p.setValueAtTime(b?a[1]+(b[1]-a[1])*(cur-t-a[0])/(b[0]-a[0]):a[1],at(cur))}for(;i<P.length;i++)p.linearRampToValueAtTime(P[i][1],at(t+P[i][0]))};
 const wave=n=>{if(waves[n])return waves[n];const N=n==='choir'?24:48,re=new Float32Array(N),im=new Float32Array(N);if(typeof n==='number')for(let k=1;k<N;k++)im[k]=2/(k*Math.PI)*Math.sin(Math.PI*k*n);else for(let k=1;k<N;k++)im[k]=1/Math.pow(k,1.7);return waves[n]=ac.createPeriodicWave(re,im,{disableNormalization:false})};
 const osc=(ty,f,t,e,det=0)=>{const o=ac.createOscillator();typeof ty==='string'&&ty!=='choir'?o.type=ty:o.setPeriodicWave(wave(ty));o.frequency.value=f;o.detune.value=det;o.start(at(Math.max(t,cur)));o.stop(at(Math.max(e,cur+.01)));nodes.push(o);return o};
 const flt=(ty,f,q=.7)=>{const b=ac.createBiquadFilter();b.type=ty;b.frequency.value=Math.min(f,ac.sampleRate*.45);b.Q.value=q;return b};
 let lfo;const vib=(o,c)=>{if(!lfo){lfo=ac.createOscillator();lfo.frequency.value=5.3;lfo.start(at(t0));nodes.push(lfo)}const g=ac.createGain();g.gain.value=c;lfo.connect(g).connect(o.detune);return g};
 const noise=()=>{const k='nz';if(!abuf.has(k)){const n=ac.sampleRate*2,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0),r=RUN.rng(5);for(let i=0;i<n;i++)d[i]=r()*2-1;abuf.set(k,b)}const s=ac.createBufferSource();s.buffer=abuf.get(k);s.loop=true;nodes.push(s);return s};
 const play={
  s(e){const raw=e.b(ac.sampleRate);let b=abuf.get(raw);if(!b){b=ac.createBuffer(raw.R?2:1,raw.L.length,ac.sampleRate);b.copyToChannel(raw.L,0);if(raw.R)b.copyToChannel(raw.R,1);abuf.set(raw,b)}
   const off=Math.max(0,cur-e.t)*e.r;if(off>=b.duration)return;const s=ac.createBufferSource();s.buffer=b;s.playbackRate.value=e.r;const g=ac.createGain();g.gain.value=e.v;s.connect(g);pan(g,e);s.start(at(Math.max(e.t,cur)),off);nodes.push(s)},
  str(e){const f=mtof(e.m),a=e.a||.1,rl=e.rl||.4,E=e.t+e.d+rl,g=ac.createGain(),l=flt('lowpass',e.br,.5);env(g.gain,e.t,[[0,0],[a*.4,e.v*.55],[a,e.v],[Math.max(a+.01,e.d),e.v*.92],[e.d+rl*.35,e.v*.3],[e.d+rl,0]]);env(l.frequency,e.t,[[0,e.br*.55],[a*1.3,e.br*1.05],[Math.max(a*1.3+.02,e.d),e.br*.85]]);
   const L=ac.createStereoPanner(),R=ac.createStereoPanner(),p=e.p||0;L.pan.value=clamp(p-.45,-1,1);R.pan.value=clamp(p+.45,-1,1);const n=e.d<.35?[[-7,L],[8,R]]:[[-11,L],[-4,R],[5,L],[12,R]];for(const[d,c]of n){const o=osc('sawtooth',f,e.t,E,d+(H(e.m+e.t*3+d)-.5)*5);if(d>0&&e.d>.4)vib(o,3.5);const lf=flt('lowpass',e.br,.5);env(lf.frequency,e.t,[[0,e.br*.5],[a*1.2,e.br*1.05],[Math.max(a*1.2+.02,e.d),e.br*.85]]);const gg=ac.createGain();env(gg.gain,e.t,[[0,0],[a*.4,e.v*.5],[a,e.v],[Math.max(a+.01,e.d),e.v*.92],[e.d+rl*.35,e.v*.3],[e.d+rl,0]]);o.connect(lf).connect(gg).connect(c)}L.connect(out(e.bus));R.connect(out(e.bus))},
  horn(e){const f=mtof(e.m),E=e.t+e.d+.35,g=ac.createGain(),l=flt('lowpass',f*3,.6);env(g.gain,e.t,[[0,0],[.05,e.v*.7],[.14,e.v],[Math.max(.16,e.d),e.v*.85],[e.d+.1,e.v*.3],[e.d+.34,0]]);env(l.frequency,e.t,[[0,f*1.3],[.12,f*4.2],[.4,f*3],[Math.max(.42,e.d),f*2.6]]);for(const d of[-4,4]){const o=osc('sawtooth',f,e.t,E,d);if(d>0)vib(o,5);o.connect(l)}osc('sine',f,e.t,E).connect(l);l.connect(g);pan(g,e)},
  brass(e){const f=mtof(e.m),E=e.t+e.d+.12,g=ac.createGain(),l=flt('lowpass',f*4,.9);env(g.gain,e.t,[[0,0],[.018,e.v],[.06,e.v*.8],[Math.max(.07,e.d),e.v*.72],[e.d+.09,0]]);env(l.frequency,e.t,[[0,f*1.6],[.03,Math.min(9000,f*9)],[.12,Math.min(7000,f*6)],[Math.max(.14,e.d),f*4]]);for(const d of[-8,0,9]){const o=osc('sawtooth',f,e.t,E,d);env(o.detune,e.t,[[0,d-55],[.035,d]]);o.connect(l)}l.connect(g);pan(g,e)},
  flute(e){const f=mtof(e.m),E=e.t+e.d+.3,g=ac.createGain();env(g.gain,e.t,[[0,0],[.07,e.v*.8],[.2,e.v],[Math.max(.22,e.d),e.v*.75],[e.d+.28,0]]);[[1,.8,'sine'],[2,.2,'sine'],[3,.08,'sine']].forEach(([k,a,ty])=>{const o=osc(ty,f*k,e.t,E),h=ac.createGain();h.gain.value=a;env(o.detune,e.t,[[0,(e.sc||0)*100],[.09,0]]);if(e.d>.4)vib(o,14);o.connect(h).connect(g)});const n=noise(),b=flt('bandpass',f*1.6,1.4),h=ac.createGain();env(h.gain,e.t,[[0,0],[.03,.5],[.12,.17],[Math.max(.14,e.d),.14],[e.d+.2,0]]);n.connect(b).connect(h).connect(g);n.start(at(Math.max(e.t,cur)),H(e.t)*1.5);n.stop(at(Math.max(E,cur+.01)));pan(g,e)},
  choir(e){const f=mtof(e.m),E=e.t+e.d+e.rl,g=ac.createGain();env(g.gain,e.t,[[0,0],[e.a,e.v],[Math.max(e.a+.01,e.d),e.v],[e.d+e.rl,0]]);const F=[[620,.9,5],[1080,.55,6],[2500,.25,7]].map(([q,a,Q])=>{const b=flt('bandpass',q,Q),h=ac.createGain();h.gain.value=a*2.2;b.connect(h).connect(g);return b});for(const d of[-9,7]){const o=osc('sawtooth',f,e.t,E,d);vib(o,9);F.forEach(b=>o.connect(b))}pan(g,e)},
  chip(e){const f=mtof(e.m),E=e.t+e.d+.012,g=ac.createGain();env(g.gain,e.t,[[0,e.v],[Math.min(.05,e.d*.5),e.v*.8],[e.d,e.v*.55],[e.d+.008,0]]);const o=osc(e.w,f,e.t,E);if(e.vib&&e.d>.3)vib(o,16);o.connect(g);pan(g,e)},
  tri(e){const E=e.t+e.d+.012,g=ac.createGain();env(g.gain,e.t,[[0,0],[.003,e.v],[e.d,e.v*.9],[e.d+.01,0]]);osc('triangle',mtof(e.m),e.t,E).connect(g);pan(g,e)},
  blk(e){const f=mtof(e.m),E=e.t+e.d+.08,g=ac.createGain(),l=flt('lowpass',f*4,2.2);env(g.gain,e.t,[[0,0],[.004,e.v],[Math.max(.02,e.d*.5),e.v*.6],[e.d,e.v*.35],[e.d+.07,0]]);const k=e.lo?5:7;env(l.frequency,e.t,[[0,f*k],[.09,f*2.6],[Math.max(.1,e.d),f*1.7]]);osc('square',f,e.t,E,-4).connect(l);osc(.3,f,e.t,E,6).connect(l);if(e.lo){const h=ac.createGain();h.gain.value=.6;osc('sine',f,e.t,E).connect(h).connect(g)}l.connect(g);pan(g,e)},
  bass(e){const f=mtof(e.m),E=e.t+e.d+.05,g=ac.createGain(),l=flt('lowpass',e.br,3);env(g.gain,e.t,[[0,0],[.004,e.v],[Math.max(.01,e.d),e.v*.75],[e.d+.045,0]]);env(l.frequency,e.t,[[0,e.br*1.8],[.11,e.br*.55],[Math.max(.12,e.d),e.br*.4]]);osc('sawtooth',f,e.t,E,-5).connect(l);osc('sawtooth',f,e.t,E,5).connect(l);const h=ac.createGain();h.gain.value=.75;osc('sine',f,e.t,E).connect(h).connect(g);l.connect(g);pan(g,e)},
  arp(e){const f=mtof(e.m),E=e.t+e.d+.12,g=ac.createGain(),l=flt('lowpass',f*4,3);env(g.gain,e.t,[[0,0],[.003,e.v],[.05,e.v*.55],[e.d+.1,0]]);env(l.frequency,e.t,[[0,Math.min(9000,f*7)],[.09,f*1.6]]);osc(.35,f,e.t,E).connect(l);l.connect(g);pan(g,e)},
  pad(e){const f=mtof(e.m),E=e.t+e.d+e.rl,g=ac.createGain(),l=flt('lowpass',e.br,.7);env(g.gain,e.t,[[0,0],[e.a,e.v],[Math.max(e.a+.01,e.d),e.v*.9],[e.d+e.rl,0]]);for(const d of[-14,-5,6,15])osc('sawtooth',f,e.t,E,d).connect(l);l.connect(g);pan(g,e)},
  lead(e){const f=mtof(e.m),E=e.t+e.d+.16,g=ac.createGain(),l=flt('lowpass',f*5,1.2);env(g.gain,e.t,[[0,0],[.012,e.v],[.12,e.v*.8],[Math.max(.13,e.d),e.v*.74],[e.d+.15,0]]);env(l.frequency,e.t,[[0,f*3],[.03,Math.min(9500,f*8)],[.3,Math.min(8000,f*5)]]);for(const[ty,d]of[['sawtooth',-7],['sawtooth',7],['square',0]]){const o=osc(ty,f,e.t,E,d);if(e.sc)env(o.detune,e.t,[[0,d+e.sc*100],[.06,d]]);if(e.d>.3)vib(o,9);o.connect(l)}l.connect(g);pan(g,e)},
  fall(e){const f=mtof(e.m),E=e.t+e.d+.05,g=ac.createGain(),l=flt('lowpass',2600,1);env(g.gain,e.t,[[0,e.v],[e.d*.7,e.v*.8],[e.d,0]]);env(l.frequency,e.t,[[0,2600],[e.d,220]]);for(const d of[-9,9]){const o=osc('sawtooth',f,e.t,E,d);env(o.detune,e.t,[[0,d],[e.d*.35,d-260],[e.d,d-2400]]);o.connect(l)}l.connect(g);pan(g,e)},
 };
 for(const e of evs)play[e.k](e);
 return{stop(){for(const n of nodes)try{n.stop()}catch(e){}mix.disconnect()}}};
const life=e=>e.k==='s'?e.d:e.d+(e.rl||.5);

// =================================================================== mastering, on the finished loop: glue, then a look-ahead limiter that runs round the seam
const CEIL=.88;
const master=(L,R,sr)=>{const n=L.length;
 let hL=0,hR=0,xL=0,xR=0;const k=Math.exp(-PI2*26/sr);for(let q=0;q<2;q++)for(let i=q?0:n-sr;i<n;i++){const a=L[i],b=R[i];hL=k*(hL+a-xL);hR=k*(hR+b-xR);xL=a;xR=b;if(q){L[i]=hL;R[i]=hR}}
 // loudness ride: evens the worlds out a little, over seconds
 const hop=Math.floor(sr*.05),m=Math.ceil(n/hop),E=new Float32Array(m);for(let j=0;j<m;j++){let s=0,c=0;for(let i=j*hop;i<Math.min(n,(j+1)*hop);i++){s+=L[i]*L[i]+R[i]*R[i];c+=2}E[j]=s/c}
 const G=new Float32Array(m);for(let j=0;j<m;j++){let s=0,w=0;for(let i=-24;i<=24;i++){const a=Math.exp(-(i/11)*(i/11));s+=E[(j+i+m)%m]*a;w+=a}const db=10*Math.log10(s/w+1e-9);const over=db+RIDE.thr;G[j]=RIDE.gain*Math.pow(10,-(over>0?over*(1-1/RIDE.ratio):0)/20)}
 for(let i=0;i<n;i++){const x=i/hop-.5,a=Math.floor(x),f=x-a,g=G[(a+m)%m]*(1-f)+G[(a+1)%m]*f;L[i]*=g;R[i]*=g;}
 for(const C of[L,R])for(let i=0;i<n;i++){const x=C[i],a=Math.abs(x);if(a>.6)C[i]=Math.sign(x)*(.6+.55*Math.tanh((a-.6)/.55))}
 const la=Math.floor(sr*.005),rel=Math.exp(-1/(sr*.11)),need=new Float32Array(n);for(let i=0;i<n;i++){const p=Math.max(Math.abs(L[i]),Math.abs(R[i]),Math.abs((L[i]+L[(i+1)%n])*.5)*1.02,Math.abs((R[i]+R[(i+1)%n])*.5)*1.02);need[i]=p>CEIL?CEIL/p:1}
 // sliding minimum over the look-ahead, then smooth
 const mn=new Float32Array(n),dq=new Int32Array(n+la+2);let h=0,t=0;const at=i=>need[i%n];for(let i=0;i<n+la;i++){while(t>h&&at(dq[t-1])>=at(i))t--;dq[t++]=i;if(i>=la){while(dq[h]<i-la)h++;mn[i-la]=at(dq[h])}}
 let g=1;const box=new Float32Array(n);for(let q=0;q<2;q++)for(let i=q?0:n-sr;i<n;i++){g=mn[i]<g?mn[i]:1-(1-g)*rel;if(g>mn[i])g=mn[i];if(q)box[i]=g}
 let s=0;for(let i=0;i<la;i++)s+=box[(n-la+i)%n];const o=new Float32Array(n);for(let i=0;i<n;i++){s+=box[i]-box[(i-la+n)%n];o[i]=s/la}
 for(let i=0;i<n;i++){const a=Math.min(o[i],1);L[i]=clamp(L[i]*a,-.95,.95);R[i]=clamp(R[i]*a,-.95,.95)}};
const RIDE={thr:20,ratio:1.7,gain:1.28};
const cache={},ready={};
const mixdown=async(ev,sr)=>{const n=Math.round(DUR*sr),L=new Float32Array(n),R=new Float32Array(n),step=5,TAIL=3.4,OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 // each five seconds of the film is its own small graph; their tails are summed, and the last ones fold over into the opening
 const part=async a=>{const evs=ev.filter(e=>e.t>=a&&e.t<a+step);if(!evs.length)return;const end=Math.max(...evs.map(e=>e.t+Math.min(9,life(e))))+TAIL-a,len=Math.ceil(end*sr);const oc=new OAC(2,len,sr);band(oc,oc.destination,a,0,evs,a+end);const b=await oc.startRendering(),x=b.getChannelData(0),y=b.getChannelData(1),o=Math.round(a*sr);for(let i=0;i<len;i++){const j=(o+i)%n;L[j]+=x[i];R[j]+=y[i]}};
 const todo=[];for(let a=0;a<DUR;a+=step)todo.push(a);const run=async()=>{while(todo.length){await part(todo.shift());await new Promise(r=>setTimeout(r,0))}};await Promise.all([run(),run(),run(),run()]);return[L,R]};
const render=(sr=48000)=>cache[sr]||(cache[sr]=(async()=>{const[L,R]=await mixdown(score(),sr);master(L,R,sr);const b=new AudioBuffer({length:L.length,numberOfChannels:2,sampleRate:sr});b.copyToChannel(L,0);b.copyToChannel(R,1);return ready[sr]=b})());
const wav=(b)=>{const n=b.length,sr=b.sampleRate,A=new ArrayBuffer(44+n*4),v=new DataView(A),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n*4,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,sr,true);v.setUint32(28,sr*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*4,true);const L=b.getChannelData(0),R=b.getChannelData(1),r=RUN.rng(3),S=new Int16Array(A,44);for(let i=0;i<n;i++){S[i*2]=Math.round(clamp(L[i]*32767+r()-r(),-32768,32767));S[i*2+1]=Math.round(clamp(R[i]*32767+r()-r(),-32768,32767))}return A};
RUN.audio={render,renderWav:(sr=48000)=>render(sr).then(wav),score,mixdown,master,
 schedule(ac,dest,t0=0){t0=((t0%DUR)+DUR)%DUR;const base=ac.currentTime+.05;const b=ready[ac.sampleRate];
  if(b){const s=ac.createBufferSource();s.buffer=b;s.loop=true;s.connect(dest);s.start(base,t0);return{stop(){try{s.stop()}catch(e){}s.disconnect()}}}
  const c=ac.createDynamicsCompressor();c.threshold.value=-9;c.ratio.value=16;c.attack.value=.002;c.release.value=.14;c.knee.value=6;const g=ac.createGain();g.gain.value=.8;c.connect(g).connect(dest);
  // built in windows of four seconds, a little ahead of time: thousands of idle nodes would otherwise be walked for every block
  const ev=score(),W=4,live=!('startRendering' in ac),end=live?DUR:Math.min(DUR,t0+ac.length/ac.sampleRate),hs=[];let k=0,timer=0,over=false;
  const next=()=>{const a=t0+k*W,b=a+W;if(a>=end)return false;const evs=ev.filter(e=>k?e.t>=a&&e.t<b:e.t<b&&e.t+life(e)>t0);if(evs.length){const till=Math.max(...evs.map(e=>e.t+life(e)))+3.4;hs.push([till,band(ac,c,a,base+a-t0,evs,till)])}
   while(hs.length&&base+hs[0][0]-t0<ac.currentTime)hs.shift()[1].stop();k++;return true};
  next();if(live){next();timer=setInterval(()=>{while(!over&&base+k*W<ac.currentTime+W)if(!next()){clearInterval(timer);break}},500)}
  else for(let i=1;i*W<end-t0;i++)ac.suspend(i*W).then(()=>{if(!over)next();ac.resume()});
  return{stop(){over=true;clearInterval(timer);hs.forEach(h=>h[1].stop());g.disconnect()}}}};
// main.js boots before 95-player.js has been parsed, so hand over as soon as the document is complete
RUN.startPlayer=(cv,q)=>{document.addEventListener('DOMContentLoaded',()=>RUN.startPlayer(cv,q));return true};
})();
