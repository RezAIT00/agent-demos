// A through-composed electroacoustic miniature for sixteen harbours. All sources are oscillators or seeded noise.
function score(mode){
 const vertical=mode==='vertical',seconds=vertical?24:192,sr=48000,N=seconds*sr,L=new Float32Array(N),R=new Float32Array(N)
 const {min,max,abs,sqrt,cos,sin,exp,PI,floor}=Math,cl=x=>max(0,min(1,x)),freq=n=>440*Math.pow(2,(n-69)/12),tau=2*PI
 let rng=2718281;const rand=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296)
 let table=new Float32Array(65536)
 for(let j=0;j<65536;j++)table[j]=sin(j*tau/65536)
 let osc=x=>table[x&65535],pitch=n=>freq(n)*65536/sr
 function note(start,dur,midi,vol,pan=0,voice='bow',gliss=0){
 let j=Math.round(start*sr),end=min(N,j+Math.round(dur*sr)),w=pitch(midi),p=rand()*65536,b=rand()*65536,v=rand()*65536,s=pitch(74)/freq(74),l=vol*sqrt((1-pan)*.5),r=vol*sqrt((1+pan)*.5)
 let pluck=voice==='lyre',gong=voice==='bell',wheel=voice==='wheel',bass=voice==='wood',whale=voice==='call',tube=voice==='flute',f=voice==='wire'
 let att=sr*(pluck?.006:gong?.016:wheel?.003:bass?.17:whale?.46:f?.024:tube?.11:min(.73,dur*.31))
 let release=sr*min(dur*.4,wheel?.019:pluck?.21:.72)
 let damp=exp(-(wheel?6:pluck?4.3:gong?3:f?3.2:.12)/(dur*sr)),env=1,dt=1/(dur*sr)
 for(let i=j;i<end;i++){
 let a=(i-j)*dt,sh=cl((i-j)/att)*cl((end-i)/release)*env
 sh=sh*(2-sh);env*=damp
 let modulation=osc(v);v+=s*(whale?.55:4.76+.11*pan)
 let rate=w*(1+gliss*a+(whale?.093:.0018)*modulation)
 p+=rate;b+=rate*(f?2.005:1.0038)
 let t1=osc(p),t2=osc(2*p),t3=osc(3*p)
 let val=wheel?(t1+.71*t2+.41*osc(p*3.37)+.21*osc(p*7.11))*(1-a):
 pluck?t1+.36*t2+.23*t3+.11*osc(p*4.003)+.08*osc(p*5.06):
 gong?t1+.38*osc(p*2.01)+.21*osc(p*3.86)+.14*osc(p*5.41):
 bass?.81*t1+.38*t2+.16*t3+.13*osc(b):
 whale?.76*t1+.31*osc(p*2+2048*modulation)+.093*osc(b*3):
 tube?.92*t1+.19*t2+.09*t3:
 f?.76*t1+.31*osc(b)+.23*osc(3.017*p)+.08*osc(7.18*p):
 .68*t1+.34*osc(b)+.21*t2+.16*osc(b*2)+.136*t3+.09*osc(p*4)+.048*osc(b*5)
 val*=sh*(.95+.05*modulation)
 if(i>=0){L[i]+=l*val;R[i]+=r*val}
 }
 }
 function hush(t,dur,amp,pan,cut,atk=.2,band=.02){
 let j=Math.round(t*sr),end=min(N,j+Math.round(sr*dur)),p=0,q=0,z=0,dt=1/(sr*dur),l=amp*sqrt((1-pan)*.5),r=amp*sqrt((1+pan)*.5)
 for(let i=j;i<end;i++){
 let u=(i-j)*dt;p+=cut*((rand()*2-1)-p);q+=band*(p-q);z+=cut*(p-q-z)
 let a=min(1,u/atk,(1-u)/(1-atk)),sample=z*(a*a*(3-2*a))
 if(i>=0){L[i]+=sample*l;R[i]+=sample*r}
 }
 }
 let motif=[62,57,64,66],beat=[0,.31,.98,1.53]
 function phrase(t,size,vol,voice,shift=0,pan=0){
 for(let i=0;i<4;i++)note(t+beat[i]*size,(voice==='wheel'?.18:1.42)*size,motif[i]+shift,vol*(i===1?.7:1),pan+(i-1.5)*.125,voice)
 }
 function rails(t,dur,vol){
 for(let j=0;j<dur;j+=2.04){phrase(t+j,1,vol,'wheel',-12,-.26)
 for(let b of beat)hush(t+j+b,.155,vol*.75,.19,.32,.045,.06)}
 hush(t,dur,.39,-.53,.077,.23,.013)
 }
 let chords=[[38,45,52,57,66],[35,42,50,54,61],[31,43,50,59,62],[33,40,52,57,64],[40,47,55,62,66],[38,45,54,61,69],[31,43,50,57,66],[33,45,52,59,62]]
 function harmony(t,d,i,lift=1,spread=.58){
 let chord=chords[i%8]
 chord.forEach((n,k)=>note(t+k*.035,d,n,[.16,.095,.064,.061,.042][k]*lift,spread*cos(k*2.513+i*.67),k<2?'wood':'bow'))
 }
 function breeze(t,d,a){hush(t,d,a,-.77,.075,.3,.004);hush(t+.19,d,a*.88,.74,.046,.46,.003)}
 function pulse(t,amp){hush(t,.83,amp,-.31,.42,.22,.11);hush(t+.17,1.51,amp*.82,.44,.21,.32,.018)}
 function glass(t){note(t,.18,80,.016,.24,'call',.51);hush(t,.27,.047,.19,.69,.22,.46)}
 if(!vertical){
 rails(.04,5.95,.111);glass(1.01);glass(1.65);harmony(2.4,6.35,0,.71);breeze(0,10,.23)
 note(3.7,5.7,45,.087,.19,'call',-.23);phrase(6.33,2.1,.069,'bell',0,.07)
 harmony(7.83,5.21,1,.79);phrase(12.27,1.8,.115,'bow')
 for(let i=0;i<16;i++){
 let t=i<8?12+i*8:124+(i-8)*8,k=i<8?i:15-(i-8),h=i<8?i:i+2,c=chords[h%8]
 harmony(t-.36,4.95,h,.88);harmony(t+3.58,4.74,h+1,.75)
 breeze(t-.31,8.29,.26);hush(t+5.08,2.7,.51,.12,.042,.44,.002)
 for(let j=0;j<10;j++){
 let n=c[[2,3,4,1,2,3,4,2,1,3][j]]+(j%5===4?12:0)
 note(t+(.66*j)+.16*(j%2),1.73,n,.037+.028*(j%3===0),.61*sin(j*2+i),i%3===2?'wire':'lyre')
 }
 if(k===0){for(let j=0;j<7;j++)note(t+2+rand()*2,.17,79+rand()*7,.015,rand()-.5,'flute',.14)}
 if(k===1){pulse(t+2.28,.12);note(t+3.36,1.11,52,.07,-.4,'wood',-.07);note(t+6.17,2.47,66,.049,.31,'bell')}
 if(k===2){breeze(t+1.2,4.84,.81);hush(t+4.19,1.77,.43,0,.23,.33,.018)}
 if(k===3){hush(t+2.85,.89,.16,.41,.59,.32,.09);note(t+3.12,.23,51,.083,-.28,'wheel');note(t+3.15,1.32,76,.03,.32,'wire')}
 if(k===4)for(let j=0;j<13;j++){note(t+2.15+j*.186,.127,41+j%3,.088,.11,'wheel');hush(t+2.16+j*.186,.127,.09,.1,.22,.04,.012)}
 if(k===5){phrase(t+1.25,1.41,.057,'lyre',12,.14);for(let j=0;j<40;j++)hush(t+5.83+rand()*1.6,.16,.041,rand()*1.84-.92,.62,.5,.14)}
 if(k===6){phrase(t+2.13,1.41,.078,i<8?'wire':'bow',i<8?0:12);note(t+3.34,2.9,62,.053,.4,'bow',.023)}
 if(k===7){pulse(t+2.67,.21);pulse(t+3.61,.12);breeze(t+4.11,3.76,.61)}
 }
 for(let k=0;k<8;k++){
 let pan=(k-3.5)/3.65
 note(74.22+k*.27,13.06-k*.25,[26,33,38,45,50,54,57,64][k],.092,pan,k<4?'wood':'bow',(.5-rand())*.014)
 note(85+k*.35,10.87-k*.34,[26,33,38,45,52,57,64,66][k],.093,-pan,'wire',.14)
 hush(75.17+k*2.46,5,.58,pan,.019,.49,.0011)
 }
 phrase(88.1,2.21,.083,'bow',0,.31);breeze(87,11.3,.43);note(93.22,5.26,38,.073,-.16,'wood',-.36)
 pulse(98.88,.17);hush(99.21,4.79,.47,0,.019,.38,.0012)
 note(99.74,3.16,46,.091,.22,'call',-.26);hush(101.17,1.88,.057,.21,.27,.63,.022)
 note(101.61,3.88,54,.049,-.56,'call',.28)
 for(let j=0;j<5;j++){let t=103.6+j*4;harmony(t,5.35,[2,3,1,6,0][j],.58+.156*j,.82);breeze(t,5.21,.37)
 if(j>1)phrase(t+.24,1.43,.046,'bell',0,.34)}
 note(111,9.77,38,.088,0,'wood')
 harmony(179.62,5.84,0,.87);rails(180.09,4.1,.065);breeze(180,6.68,.31)
 note(184.2,7.46,50,.068,-.31,'wood');note(184,7.46,57,.046,.3,'bow')
 note(186.45,.27,50,.083,-.37,'wheel');note(186.76,.28,45,.072,-.37,'wheel')
 for(let j=0;j<6;j++)glass(187.36+j*.67)
 note(188.82,1.33,64,.058,.21,'flute',.015);pulse(188.79,.07)
 note(189.72,2.15,66,.068,.28,'flute',-.019);hush(189.65,1.31,.071,.26,.15,.36,.012)
 }else{
 rails(.028,4.12,.105);harmony(0,6.5,0,.8);breeze(0,6.25,.3);phrase(2.5,1.52,.077,'bow')
 harmony(5.31,4.2,2,1.17,.88);harmony(8.67,4.1,3,1.26,.93);phrase(6.53,1.64,.084,'wire')
 for(let k=0;k<8;k++){note(6+k*.25,5.4,[26,33,38,45,50,54,59,64][k],.089,(k-3.5)/4,'wood',.04);hush(6+k*.44,3,.39,(k-3.5)/4,.036,.41,.002)}
 pulse(12.24,.28);note(12.36,4.7,47,.12,.12,'call',-.24)
 note(15.32,3.12,54,.074,-.26,'call',.12);breeze(13.46,4.98,.31)
 harmony(17.5,6.37,0,.69);note(18.68,.25,50,.094,-.23,'wheel');note(18.99,.25,45,.087,-.23,'wheel')
 for(let j=0;j<5;j++)glass(19.18+.75*j)
 pulse(20.36,.07);note(20.77,1.25,64,.067,.24,'flute');note(21.51,2.12,66,.081,.3,'flute',-.018)
 }
 // Feedback reflections and a soft, linked saturator.
 let a=0,b=0,pk=0
 for(let i=0;i<N;i++){
 a+=(.39*((L[i-8159]||0)+(R[i-13051]||0))-a)*.26
 b+=(.39*((R[i-7079]||0)+(L[i-14051]||0))-b)*.26
 L[i]+=.51*a;R[i]+=.51*b
 let fade=cl(i/650)*cl((N-i)/32140),amp=vertical?1.39:1.45
 let gain=vertical?1.555:1.562
 let l=.81*Math.tanh(L[i]*amp)*gain,r=.81*Math.tanh(R[i]*amp)*gain
 let peak=max(abs(l),abs(r)),lim=peak>.709?(.709+.108*Math.tanh((peak-.709)/.108))/peak:1
 L[i]=l*lim*fade;R[i]=r*lim*fade
 }
 return [L,R]
}
let musicCache={}
window.renderAudio=async function(mode='wide'){
 if(!musicCache[mode])musicCache[mode]=new Promise((resolve,reject)=>{
 let url=URL.createObjectURL(new Blob(['const score='+score.toString()+';onmessage=e=>{let a=score(e.data);postMessage(a,a.map(x=>x.buffer))}'],{type:'text/javascript'}))
 let worker=new Worker(url)
 worker.onerror=reject;worker.onmessage=({data:[l,r]})=>{let out=new AudioBuffer({numberOfChannels:2,length:l.length,sampleRate:48000});out.copyToChannel(l,0);out.copyToChannel(r,1);worker.terminate();URL.revokeObjectURL(url);resolve(out)};worker.postMessage(mode)
 })
 return musicCache[mode]
}
