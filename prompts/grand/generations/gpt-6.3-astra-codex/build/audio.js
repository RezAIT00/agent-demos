// Mechanical time is sampled at 48 kHz before the variable-speed read head.
const SR=48000,secs=x=>round(x*SR),F=n=>new Float32Array(n)
function felt(e){
 // Dissipative power-law contact, pulse sampled over the observed contact interval.
 let {q,v,contact}=e,speed=.45+3.86*v*v,m=q.M*.001
 let compression=((q.p+1)*m*speed*speed/(2*q.K))**(1/(q.p+1)),w=[],sum=0
 for(let i=0;i<48;i++){
 let a=(i+.5)/48,x=sin(PI*a)*compression,force=q.K*x**q.p*(1+.26*cos(PI*a));w.push(force);sum+=force
 }
 return f=>{let re=0,im=0;for(let j=0;j<48;j++){let a=TAU*f*contact*(j+.5)/48;re+=cos(a)*w[j];im+=sin(a)*w[j]}
 return sqrt(re*re+im*im)/sum}
}
function bank(e,play){
 let {q,v,u}=e,pulse=felt(e),a=q.H/q.L,impulse=(.26+1.5*v**1.68)*(e.hand==='L'?.73:1)*(u?.74:1)
 for(let s of q.str){
 let struck=e.ids.includes(s.id),amp=impulse/q.N*(struck?1:.145)
 for(let n=1;n<=42;n++){
 let freq=partial(s,n)
 if(freq>6350)break
 // Strike position times modal compliance and a smoothly bandlimited radiation term.
 let radiation=.55+.4*exp(-(((freq-408)/780)**2))+.12*sin(.0171*freq)
 let shape=sin(PI*a*n)/(n**1.35*sin(PI*a))
 let gain=amp*shape*(.12+.88*pulse(freq))*radiation/(1+(freq/1710)**3)
 if(abs(gain)<.000019)continue
 let loss=.49+.00082*freq+.043*n+(freq>1900?10:0)
 play(s,n,freq,gain,loss,struck)
 }}
}
function ringMode(arr,start,duration,hz,amp,loss,release,delay,phase=0){
 let k=secs(start),n=min(arr.length-k,secs(duration));if(n<=0)return
 let r=exp(-loss/SR),a=2*r*cos(TAU*hz/SR),b=-r*r,u=sin(phase)*amp,v=sin(phase-TAU*hz/SR)*amp/r
 let smooth=exp(-1/(delay*SR)),atk=1,drop=1,rel=secs(min(release,duration-.006)),damp=exp(-32/SR)
 for(let i=0;i<n;i++){
 if(i>=rel)drop*=damp
 let next=a*u+b*v;v=u;u=next;arr[k+i]+=u*(1-atk)*drop*min(1,(n-i)/250);atk*=smooth
 }}
function shapeFilter(arr,freq,Q,gain=1,hp=false){
 let w=TAU*freq/SR,alpha=sin(w)/(2*Q),inv=1/(1+alpha),c=cos(w)
 let b0=hp?(1+c)*.5*inv:alpha*inv,b1=hp?-2*b0:0,b2=hp?b0:-b0
 let a1=-2*c*inv,a2=(1-alpha)*inv,x1=0,x2=0,y1=0,y2=0
 for(let i=0;i<arr.length;i++){
 let x=arr[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2
 x2=x1;x1=x;y2=y1;y1=y;arr[i]=hp?y:x+gain*y
 }}
function board(a){
 for(let [f,q,s] of [[67,1.16,-.21],[114,2.8,.11],[192,4.7,.12],[296,4.8,.146],[433,4.2,.12],[789,3.6,.098],[1017,3.1,.067],[1730,2.2,-.13],[2970,.89,-.42]])shapeFilter(a,f,q,s)
}
function noiseBurst(arr,rand,start,len,level,hz,release=.65){
 let pos=max(0,secs(start)),n=min(arr.length-pos,secs(len)),v=0,l=0,h=0,c=1-exp(-TAU*hz/SR)
 for(let i=0;i<n;i++){
 v+=c*(rand()*2-1-v);l+=c*(v-l);h+=.015*(l-h)
 arr[i+pos]+=(l-h)*level*min(1,i/173)*(1-i/n)**(release*5)
 }}
function reverb(x,side){
 let y=F(x.length)
 for(let d of [1349,1637,1933,2137,2411,2777,3089,3547]){
 let n=d+side*(d%53)*3,a=F(n),p=0,s=0,g=exp(-6.907*n/(SR*1.87))
 for(let i=0;i<x.length;i++){
 let z=a[p];s+=.41*(z-s);a[p]=x[i]+s*g;y[i]+=z*.152
 if(++p===n)p=0
 }}
 for(let n of [493+side*13,193+side*7,71]){
 let a=F(n),p=0
 for(let i=0;i<y.length;i++){let z=a[p]-.57*y[i];a[p]=y[i]+.57*z;y[i]=z;if(++p===n)p=0}
 }
 return y
}
function buildMusic(){
 let rand=seed(761311),N=secs(end+.25),left=F(N),right=F(N),noise=F(N),pedals=F(N),sym=F(N),clap=F(N)
 for(let e of notes){
 let {start,q,free,v,off}=e,rel=free-start,duration=min(5.8,rel+.31)
 let mono=F(secs(duration)+1),pan=.21*q.nx/610
 bank(e,(s,n,freq,g,loss,hit)=>{
 let w=hit?.0027:.022
 ringMode(mono,0,duration,freq,g*.71,loss*1.61,rel,w,.005*n)
 ringMode(mono,0,duration,freq,g*.29,loss*.49,rel,w,.012*n)
 if(n===1&&freq*5<2700)ringMode(mono,0,min(.38,duration),freq*(4.997+q.i*.00016),g*.012,15,rel,.004)
 })
 let k=secs(start)
 for(let j=0;j<mono.length&&k+j<N;j++){left[k+j]+=mono[j]*(1-pan);right[k+j]+=mono[j]*(1+pan)}
 // Project the drive spectrum at the bridge onto each free string.
 for(let s of wires){
 let r=s.q;if(r===q)continue
 let held=r.ev.find(a=>a.start<=start&&a.free>start)
 if(!held&&r.i<71&&!e.pedal)continue
 let harmonic=max(1,round(r.f/q.f)),sub=max(1,round(q.f/r.f))
 let f=partial(s,sub),df=(f-partial(q.str[0],harmonic))/max(2,.005*f)
 let coupling=(.00018+.0048/(1+df*df))/(sqrt(sub*harmonic)*(1+(f/1260)**2))
 let ring=r.i>=71?1.28:max(.06,(held?held.free:free)-start)
 ringMode(sym,start,min(coupling<.000085?.26:.94,ring+.21),f,v*coupling,3.8+.003*f,ring,.027,rand()*TAU)
 }
 noiseBurst(noise,rand,start,.086,.125*v,1170)
 noiseBurst(noise,rand,off,.133,.062*v,632)
 noiseBurst(noise,rand,start-.012,.09,.033*v,799)
 ringMode(noise,start,.109,117,.015*v,42,.074,.005)
 }
 for(let t of [14,18.8,19.5,22.42,22.6,25.56,26,27.38,27.6,28.77,28.85,36.2,38.9,42.35]){
 let broad=t===14||t===18.8
 noiseBurst(pedals,rand,tm(t),broad?.62:.32,broad?.48:.22,broad?248:480)
 ringMode(pedals,tm(t),.31,broad?73:112,broad?.013:.006,16,.23,.014)
 }
 for(let i=0;i<940;i++){
 let t=42.25+rand()*4.27
 let level=span(42.22,43.05,45.35,46.51,t)*(.021+.069*rand())
 noiseBurst(clap,rand,tm(t),.058+.106*rand(),level,690+rand()*1200)
 }
 let air=0,body=0,previous=0,airHF=0,pressure=0
 for(let i=0;i<N;i++){
 air+=.049*(rand()*2-1-air);body+=.016*(air-body)
 let voices=(air-body)*(.029+.013*sin(i/SR*2.37)+.008*cos(i/SR*5))
 let mist=rand()*2-1
 // High-frequency part of the close air/impact field, exposed by the low-speed read head.
 let noiseHF=mist-2*previous+airHF;airHF=previous;previous=mist
 let slow=span(tm(29.845),tm(30.41),tm(34.65),tm(35.157),i/SR)
 let m=noise[i]+pedals[i]+sym[i]+clap[i]*1.86+voices+noiseHF*.103*slow
 left[i]+=m;right[i]+=m
 }
 board(left);board(right)
 let wetL=reverb(left,0),wetR=reverb(right,1)
 let A=F(secs(50)),B=F(A.length)
 let taps=24,table=Array.from({length:1025},(_,i)=>{
 let a=F(taps),sum=0
 for(let k=0;k<taps;k++){
 let p=k-11-i/1024
 a[k]=(abs(p)<1e-8?1:sin(PI*p)/(PI*p))*(.42+.5*cos(PI*p/12)+.08*cos(PI*p/6));sum+=a[k]
 }
 for(let k=0;k<taps;k++)a[k]/=sum
 return a})
 for(let i=0;i<A.length;i++){
 let t=i/SR,a=tm(t)*SR,j=floor(a),w=a-j
 let room=.21+.19*span(36,39,46,48,t)
 let weights=table[round(w*1024)]
 let read=x=>{
 if(j<12||w<.0002)return x[j]
 let a=0;for(let n=0;n<taps;n++)a+=x[j+n-11]*weights[n]
 return a
 }
 A[i]=read(left)+room*read(wetL);B[i]=read(right)+room*read(wetR)
 }
 for(let data of [A,B]){
 shapeFilter(data,56,.68,1,true);shapeFilter(data,42,.71,1,true)
 shapeFilter(data,113,.82,-.135)
 }
 // Stereo-linked soft peak control, then a slow high-pass for residual DC.
 let level=0,ma=0,mb=0
 for(let i=0;i<A.length;i++){
 let a=A[i],b=B[i],peak=max(abs(a),abs(b));level+= (peak-level)*(level<peak?.004:.00022)
 let g=MASTER*(.83+.23/(1+level*3))
 let sat=x=>1.45*Math.tanh(x*g/1.45)
 A[i]=sat(a);B[i]=sat(b)
 }
 for(let data of [A,B]){
 shapeFilter(data,21,.707,1,true)
 for(let i=0;i<data.length;i++)data[i]=.824*Math.tanh(data[i]/.824)*step(0,.021,i/SR)*step(50,49.74,i/SR)
 shapeFilter(data,13,.707,1,true)
 for(let i=data.length-4800;i<data.length;i++)data[i]*=step(data.length-1,data.length-4800,i)
 }
 return [A,B]
}
const MASTER=.334
let stereo
function wav(channels){
 let n=channels[0].length,b=new ArrayBuffer(44+8*n),a=new DataView(b),tag=(k,s)=>{for(let j=0;j<s.length;j++)a.setUint8(k+j,s.charCodeAt(j))}
 tag(0,'RIFF');a.setUint32(4,36+n*8,true);tag(8,'WAVEfmt ');a.setUint32(16,16,true);a.setUint16(20,3,true);a.setUint16(22,2,true);a.setUint32(24,SR,true);a.setUint32(28,SR*8,true);a.setUint16(32,8,true);a.setUint16(34,32,true);tag(36,'data');a.setUint32(40,n*8,true)
 let out=new Float32Array(b,44)
 for(let i=0;i<n;i++){out[2*i]=channels[0][i];out[2*i+1]=channels[1][i]}
 return b
}
window.renderAudio=async()=>wav(stereo??=buildMusic())

