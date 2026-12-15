// Six twelve-beat phrases. Oscillator and delay writes wrap through the splice.
async function renderAudio(){
 const sr=48000,N=40*sr,L=new Float32Array(N),R=new Float32Array(N),{sin,cos,PI,pow,exp,min,max,floor,sqrt}=Math,twopi=2*PI;
 let seed=37001;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
 const starts=[0,6,12.8,19.6,26.4,33.2,40],root=[60,55,62,57,62,53],timbres=[[1,.27,.16,.039,.033],[1,.31,.05,.118],[1,.141,.052,.03],[1,.32,.14,.038],[1,.42,.273,.122,.061],[1,.23,.18,.09]],piano=[1,.34,.137,.076,.043],pad=[1,.21,.171,.055],harp=[1,.18,.12,.095,.03];
 function note(t,p,d,g,pan,att,tail,harm,vib=0,dec=0){
 let freq=440*pow(2,(p-69)/12),omega=twopi*freq/sr,at=floor(t*sr)+N;
 let count=floor(sr*(d+tail)),left=g*sqrt(.5-.43*pan),right=g*sqrt(.5+.43*pan),phase=random()*3;
 let partials=harm.map((v,i)=>freq*(i+1)>1850?0:v),a=0;
 for(let j=0;j<count;j++){
 let tt=j/sr,r=min(1,tt/att),k=max(0,(tt-d)/tail),env=r*r*(3-2*r)*(1-k*k*(3-2*k))*exp(-tt*dec);
 a+=omega*(1+vib*sin(30.11*tt+phase)*min(1,tt*4));
 let wave=sin(a),da=2*cos(a),prev=0,sm=0;
 for(let b of partials){sm+=b*wave;let tmp=wave;wave=da*wave-prev;prev=tmp}
 let ix=(at+j)%N;
 L[ix]+=sm*env*left;R[ix]+=sm*env*right;
 }}
 const phrase=[[0,0,1.24],[1.5,4,.42],[2,7,1.21],[3.5,9,.41],[4,12,1.06],[5.5,9,.42],[6,7,.84],[7,4,.83],[8,2,1.1],[9.5,4,.45],[10,7,1.42]];
 for(let w=0;w<6;w++){
 let r=root[w],s=starts[w],b=(starts[w+1]-s)/12,mode=w===3||w===4,third=mode?3:4,six=mode?8:9;
 let chords=[[0,third,7,12],[5,six,12,16-(mode?1:0)],[7,12,14,19]];
 for(let bar=0;bar<3;bar++){
 let base=s+bar*b*4,c=chords[bar];
 for(let j=0;j<4;j++)note(base+.025*j,r+c[j]-12,3.76*b,.075-j*.007,[-.21,.29,-.54,.62][j],.24,.56,pad,.00098);
 let bass=r+c[0]-24;while(bass<41)bass+=12;
 note(base,bass,2.72*b,.072,0,.08,.47,[1,.31,.15],0,.36);
 for(let j=0;j<8;j++){let n=[0,1,2,3,2,1,3,2][j];note(base+b*j/2+.008*random(),r+c[n]-(n===3?0:0),.45*b,j%2?.043:.062,.39*sin(j*1.4),.016,.381,harp,0,2.83)}
 }
 for(let [t,x,len] of phrase){
 let pitch=x===4?third:x===9?six:x;
 if(w%2===1&&t===5.5)pitch=12;
 if(w===5&&t>=9.5)pitch=t===9.5?2:7;
 let lift=r<=55?12:0;
 note(s+b*t,r+pitch+lift,len*b,.139,.08,.045,.26,timbres[w],w===1?0:.00183,w===1?1.85:.44);
 if(w>=2&&t%2===0)note(s+b*t+.026,r+pitch+lift-12,len*b,.058,-.34,.086,.23,piano,.0011,1.4);
 }
 let end=starts[w+1];for(let j=0;j<8;j++){let p=r+[0,7,12,14,19,24,26,31][j];note(end-1.22+j*.139,p,.089,.028-j*.0025,-.6+j*.15,.039,.51,[1,.2],0,2.2)}
 // Response of a wooden resonator changes with the length of the bar.
 if(w===1||w===4)for(let k=0;k<12;k+=3){
  let shift=k%2?.31:0;
  note(s+b*(k+shift),r+[12,7,12,7][k/3],.142,.023,-.66,.012,.236,[1,.053,.021,.067],0,6.11)
 }
 // The roof has a high counter-line, ending in the dominant of the first bar.
 if(w===5)for(let [q,n] of [[.5,7],[3,12],[6,12],[8,9],[10,7]])note(s+b*q,r+n,1.37*b,.028,-.53,.194,.401,[1,.27,.063,.011],.0012,.51);
 let a=0,c=0,hp=0,x=0,y=0;
 let corner=[.071,.037,.054,.103,.026,.034][w],buffet=[.59,.39,.63,.76,.36,.265][w];
 let air=0,gust=0,side=0,low=0;
 for(let j=0;j<(12*b+1)*sr;j++){
 let time=j/sr,i=(floor((s-.5)*sr)+j+N)%N;
 a+=corner*(random()-a);c+=corner*(a-c);hp+=.017*(c-hp);
 x+=.044*(random()-x);y+=.08*(x-y);
 air+=.0065*(x-air);gust+=.014*(air-gust);
 let surf=.093*(buffet+.196*sin(time*(w===3?4.4:w===4?1.16:2.35)+w)+.079*cos(time*8.3))*min(1,time,max(0,12*b+1-time));
 if(w===4||w===0||w===2)surf*=1+.26*sin(time*2.1+.95)+.19*cos(time*4.5+.51);
 if(w===1||w===5){L[i]+=gust*surf*.27;R[i]+=air*surf*.23}
 low+=.123*(c-hp-low);side+=.092*(y-side);
 L[i]+=surf*(low+.28*side);R[i]+=surf*(low-.29*side)
 }
 if(w===3||w===1)for(let k=0;k<67;k++){
   let at=s+b*(.31+(random()+1)*5.31),p=r+[0,7,12,19,24][k%5];
   note(at,p,.029,.0029+.0012*random(),.84*random(),.011,.105,[1,.23,.048],0,12.1)
 }
 if(w===0||w===2||w===3)for(let j=0;j<3;j++)note(s+1.86+j*.21,r+24+[7,12,7][j],.081,.009,.61,.028,.09,[1],.007,1.7);
 }
 // Early reflections and a short, cross-fed diffuse tail, periodic at sample N.
 let l=L.slice(),r=R.slice();
 for(let i=0;i<22;i++){
 let d=floor(sr*(.029+.0148*i+random()*.011)),a=.043*exp(-i*.04);
 for(let j=0;j<N;j++){let p=(j+N-d)%N;L[j]+=a*(i%2?r[p]:l[p]);R[j]+=a*(i%2?l[p]:r[p])}
 }
 for(let channel of [L,R])for(let hz of [62,58]){
 let acc=0,k=1-exp(-twopi*hz/sr);
 for(let j=N-12000;j<N;j++)acc+=k*(channel[j]-acc);
 for(let j=0;j<N;j++){acc+=k*(channel[j]-acc);channel[j]-=acc}
 }
 let bytes=new ArrayBuffer(44+N*8),v=new DataView(bytes),out=new Float32Array(bytes,44);
 function string(offset,s){for(let j=0;j<s.length;j++)v.setUint8(offset+j,s.charCodeAt(j))}
 let i16=(p,x)=>v.setUint16(p,x,true),i32=(p,x)=>v.setUint32(p,x,true);
 string(0,'RIFF');i32(4,36+N*8);string(8,'WAVEfmt ');i32(16,16);i16(20,3);i16(22,2);i32(24,sr);i32(28,sr*8);i16(32,8);i16(34,32);string(36,'data');i32(40,N*8);
 const gain=1.754;
 for(let j=0;j<N;j++){out[j*2]=.86*Math.tanh(gain*L[j]/.86);out[j*2+1]=.86*Math.tanh(gain*R[j]/.86)}
 for(let channel=0;channel<2;channel++){
  let sum=0;for(let j=channel;j<out.length;j+=2)sum+=out[j];
  const dc=sum/N;for(let j=channel;j<out.length;j+=2)out[j]-=dc
 }
 return bytes
}
window.renderAudio=renderAudio;



