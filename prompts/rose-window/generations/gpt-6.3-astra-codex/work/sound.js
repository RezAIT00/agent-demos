// Evensong in D. Forty seconds, continuous circular sample domain.
let soundtrack
async function renderAudio(){
 if(soundtrack)return soundtrack
 const hz=48000,n=hz*40,stereo=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:hz})
 let L=stereo.getChannelData(0),R=stereo.getChannelData(1),send=new Float32Array(n),u=17512713
 const rnd=()=>((u=(Math.imul(u,1664525)+1013904223)>>>0)/2147483648-1)
 const pitch=m=>440*2**((m-69)/12),wave=new Float32Array(65536)
 for(let i=0;i<wave.length;i++)wave[i]=sin(tau*i/65536)
 let sine=p=>wave[floor(p*65536)&65535]
 function voice(t,d,m,g,pan=0,kind=0,reverb=.53,attack=.19,end=.33){
  let freq=pitch(m),period=freq/hz,start=Math.round((t+40)*hz)%n,a=Math.round(d*hz),seed=rnd(),x=0,v=0
  let left=g*sqrt(1-pan),right=g*sqrt(1+pan)
  const partials=[[1,.26,.11,.075,.032,.018],[.77,.4,.36,.21,.14,.065,.055],[.78,.51,.24,.08,.06],[1,.31,.27,.23,.14,.086,.048,.032],[.64,.31,.53,.28,.15,.047]][kind]
  let tab=new Float32Array(4096)
  for(let k=1;k<=partials.length;k++){
   let f=k*freq,amp=partials[k-1]*(1-sm(1280,2010,f))
   if(kind===1||kind===4)amp*=.77+.69*exp(-(((f-(kind==1?591:410))/186)**2))+.34*exp(-(((f-1080)/226)**2))
   for(let j=0;j<4096;j++)tab[j]+=amp*sine(k*j/4096+seed*.13*(k-1))
  }
  for(let j=0;j<a;j++){
   let s=j/hz,env=sm(0,attack,s)*sm(d,d-end,s),i=(start+j)%n
   let y=tab[floor(x*4096)&4095]*env
   x+=period*(1+(kind===3?.00118:kind===1?.00051:0)*sine(4.8*s+seed))
   L[i]+=left*y;R[i]+=right*y;send[i]+=g*y*reverb
  }
 }
 const changes=[
 [50,57,62,66,69],[47,54,62,66,71],[43,55,59,62,69],[45,52,57,61,69],
 [47,54,59,62,66],[43,50,55,59,62],[38,50,57,62,66],[45,52,57,61,64],
 [47,54,59,62,66],[43,50,55,59,67],[50,57,62,66,69],[45,52,57,61,64],
 [43,50,55,59,62],[45,52,57,61,69],[38,50,57,62,66],[43,50,55,59,62],
 [47,54,59,62,66],[43,50,55,59,62],[45,52,57,62,64],[45,52,57,61,64]]
 const melody=[[74,76,78],[78,76,74],[71,74,76],[73,71,69],[71,73,74],[74,76,79],[78,76,74],[73,76,69],[71,69,66],[67,71,74],[74,76,78],[76,73,69],[71,74,79],[81,79,76],[78,81,78],[79,74,71],[71,69,66],[67,71,74],[69,71,74],[73,71,69]]
 const gains=[.86,.9,.99,.8,.79,.86,1,.83,.54,.57,.55,.63,.87,1.11,1.21,.97,.53,.43,.57,.72]
 for(let b=0;b<20;b++){
  let t=b*2,v=gains[b],c=changes[b]
  voice(t-.135,2.48,c[0],.116*v,0,0,.47,.32,.58)
  for(let j=1;j<5;j++){
   voice(t-.092+j*.012,2.33,c[j],.051*v,(j%2?.34:-.34),0,.61,.22,.489)
   voice(t+.009*j,2.44,c[j]+(j==1?12:0),.044*v,(j-2.5)*.36,j%2?1:4,.71,.35,.514)
  }
  let tune=melody[b]
  for(let j=0;j<3;j++){
   let k=j===0?1:.5
   voice(t+[0,1,1.5][j],k+.21,tune[j],.041*v,-.09,4,.616,.113,.263)
   if(b<8||b>11&&b<16)voice(t+[0,1,1.5][j],k+.12,tune[j]-12,.037*v,.23,1,.65,.095,.21)
  }
  if(b>=12&&b<=15){
   voice(t,2.26,c[0]-12,.081*v,0,0,.36,.33,.44)
   voice(t,2.36,c[3]+12,.036*v,-.45,2,.735,.18,.41)
  }
 }
 // A direct aperture test keeps hidden quarters quiet.
 let imgs=[rose,panes].map(t=>t.image.getContext('2d',{willReadFrequently:true}).getImageData(0,0,2048,2048).data)
 function gate(t,x,z,y=level(z)){
  let {dir:d}=skyAt(t),X=d.x>0?8:-8,Z=d.z>0?22:-14,s=(X-x)/d.x,r=(Z-z)/d.z,side=s<r
  if(d.y<.001)return 0
  let u=side?z+s*d.z:x+r*d.x,v=y+min(s,r)*d.y,a=0
  if(side&&abs(u)>6){u=((u+42)%4)-2+3.78;v-=3.6;a=1}
  else if(!side&&v<5.06)a=1
  if(a)v-=.22
  else v+=8-(side?7.36:10.61)
  let j=floor(1024+128*u),k=floor(2048-v*128)
  if(j<0||j>2047||k<0||k>2047)return 0
  return imgs[a][4*(k*2048+j)+3]/255
 }
 function point(t,x,z,size=.076){
  let p=pose(t),a=x-p.pos.x,b=z-p.pos.z,d=Math.hypot(a,b,p.pos.y-level(z)),pan=(a*cos(p.yaw)+b*sin(p.yaw))/max(d,.0001)
  return [gate(t,x,z)*min(1,1.9*size/(size+d)),pan*.89]
 }
 function bell(t,m,amp,x,z,r=.62){
  let [g,pan]=point(t,x,z,r)
  for(let [ratio,vol,d] of [[.5,.34,3.33],[1,1,2.68],[1.5,.288,2.12],[2,.267,1.43],[2.51,.12,.74],[3.01,.049,.365]]){
   let f=pitch(m)*ratio;if(f>2030)continue
   let start=Math.round(hz*t),gain=g*vol*amp
   for(let i=0;i<d*hz;i++){let q=i/hz,j=(start+i)%n,y=gain*sine(q*f)*exp(-4.7*q/d)*sm(0,.009,q)*sm(d,d*.76,q)
    L[j]+=y*sqrt(1-pan);R[j]+=y*sqrt(1+pan);send[j]+=.69*y}
  }
 }
 for(let [t,m,a] of [[.11,62,.133],[.73,69,.091],[1.34,66,.073],[1.96,62,.067],[34.61,57,.053],[39.35,69,.045]])bell(t,m,a,ox-.093,oz-.1)
 for(let [t,m] of [[13.91,71],[14.51,74],[15.26,69],[18.42,62],[19.4,69],[20.11,66],[26,62],[27,69],[28,74],[29,69]])bell(t,m,.064,-.112,.245,t>25?9:.33)
 function sound(t,d,amp,x,z,shape,size=.09){
  let h=0,lo=0,slow=0,g=0,p=0,e=0,pan=0
  for(let i=0;i<hz*d;i++){
   let s=i/hz,j=(Math.round(t*hz)+i)%n
   if(i%1120===0)[e,pan]=point(t+s,x,z,size)
   p+=.0025*(pan-p);g+=.0025*(e-g)
   h+=.184*(rnd()-h);lo+=.116*(h-lo);slow+=.026*(lo-slow)
   let y=0
   if(shape==0)y=(lo-slow)*(.64+.19*sine(3.27*s)+.17*sine(s*1.43))+.053*sine(612*s+.32*sine(21*s))
   if(shape==1)y=(slow*1.3+.57*sine(137*s+1.5*(1-exp(-92*s))))*exp(-34*s)
   if(shape==2)y=(.54*sine(881*s)+.22*sine(1319*s)+.42*lo)*exp(-15*s)
   if(shape==3)y=slow*(.72+.28*sine(s*9))+.101*sine(221*s+.4*sine(4*s))
   if(shape==4)y=(.17*sine(292*s+.8*sine(2.6*s))+.11*sine(441*s+1.31*sine(4*s))+.22*slow)*(.77+.23*sine(4.6*s))
   y*=amp*g*sm(0,min(.07,d*.076),s)*sm(d,d-min(.18,d*.2),s)
   L[j]+=sqrt(1-p)*y;R[j]+=sqrt(1+p)*y;send[j]+=.142*y
  }
 }
 for(let i=0;i<22;i++){
  let t=16.13+i*.334,z=1.037-.085*i
  sound(t,.16,.103,i%2?.021:-.022,z,1)
  if(i%4==0)sound(t,.53,.093,.027,z,4)
 }
 for(let j of [0,.314,.948])sound(16.39+j,.31,.076,-.038,.849,2)
 for(let j of [0,.567,1.486])sound(18.02+j,.24,.048,.049,.396,2)
 for(let i=0;i<12;i++){
  let t=17.67+i*.25,[g,pan]=point(t,-.048,.277,.28)
  voice(t,.328,[69,71,74,76,74,71,67,69,71,74,78,76][i],.035*g,pan,3,.16,.036,.129)
  if(i%2===0)sound(t,.205,.111,-.041,.28,1,.28)
 }
 for(let [t,d,g,x,z,k,r] of [[0,2.6,.107,ox,oz,0,.59],[8.72,1.305,.243,-.27,-1.45,0,.58],[8.94,1.17,.141,-.3,-1.48,3,.59],[16.06,1.17,.121,-.019,.953,3,.124],[17.6,2.7,.17,-.026,.25,4,.13],[18.34,2.22,.123,.023,.24,0,.141],[20,2.38,.073,.015,-.194,0,.22],[22.04,2.76,.248,0,-.921,0,.21],[22.5,2,.135,.043,-.947,3,.23]])sound(t,d,g,x,z,k,r)
 // Orthogonal feedback delay network. The pre-roll is circular so the tail never resets.
 let delays=[1787,2039,2437,2741,3049,3413,3821,4283],taps=delays.map(d=>new Float32Array(d)),states=new Float64Array(8),idx=new Int32Array(8),gain=delays.map(d=>10**(-3*d/(7*hz)))
 for(let i=-hz*8;i<n;i++){
  let j=(n+i)%n,total=0
  for(let k=0;k<8;k++){states[k]+=.24*(taps[k][idx[k]]-states[k]);total+=states[k]}
  let dry=sm(15,16.45,j/hz)*sm(24.9,23.1,j/hz)
  for(let k=0;k<8;k++){
   taps[k][idx[k]]=(.25*total-states[k])*gain[k]+send[j]*(k%2?-.3:.3)*(1-dry*.71)
   idx[k]=(idx[k]+1)%delays[k]
  }
  if(i>=0){
   let wet=.293*(1-.79*dry)
   L[i]+=(states[0]+states[3]+states[4]-states[6])*wet
   R[i]+=(states[1]+states[2]-states[5]+states[7])*wet
  }
 }
 for(let out of [L,R]){
  let a=0,b=0,c=0,u=0
  for(let i=-9600;i<n;i++){
   let j=(i+n)%n,x=out[j],f=.0091-.0058*sm(23.72,25,i/hz)*sm(32.1,30.97,i/hz)
   a+=f*(x-a);x-=a;b+=f*(x-b);x-=b;c+=.24*(x-c);u+=.27*(c-u)
   if(i>=0)out[i]=.937*Math.tanh(1.74*u)
  }
 }
 soundtrack=stereo;return stereo
}
