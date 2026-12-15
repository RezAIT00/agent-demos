const SR=48000, N=40*SR, PI=Math.PI,TAU=2*PI,{sin,cos,sqrt,exp,abs,min,max,pow,floor}=Math;
const clamp=(a,b=0,c=1)=>max(b,min(a,c)),mix=(a,b,f)=>a+(b-a)*f,smooth=(a,b,v)=>{let u=clamp((v-a)/(b-a));return u*u*(3-2*u)};
function noiseGen(s){return ()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296}
const hz=m=>440*2**((m-69)/12),pitch=m=>['C','Cs','D','Eb','E','F','Fs','G','Ab','A','Bb','B'][m%12]+(floor(m/12)-1);
const strings=[36,43,50,57].map((m,i)=>{let T=[13.8,13.4,14,17.9][i]*9.80665;
return {m,name:pitch(m),T,diameter:[1.71,1.17,.98,.75][i],f:hz(m),mu:T/(2*.690*hz(m))**2}});
const tune=[ // onset in quarter notes, pitch, expression, optional second note
[0,36,.80,43],[1.5,43,.67],[2,48,.78],[3,52,.88],
[4,55,.94],[5.5,52,.75],[6,50,.76],[7,48,.67],
[8,45,.68],[9,48,.72],[10,53,.89],[11.5,55,.81],
[12,52,.77,48],[14,50,.68],[15,55,.78],
[16,57,.88],[17.5,60,.94],[18,64,.98],[19.5,62,.86],
[20,60,.88],[21,55,.76],[22,52,.69],[22.5,48,.66],[23,43,.63],
[24,36,.88],[26,43,.87,50],[27.5,40,.68],
[28,41,.74],[29,45,.73],[30,48,.81],[31,50,.82],
[32,52,.86,48],[33.5,55,.91],[34,60,1],[35.5,59,.92],
[36,57,.91],[37,55,.86],[38,52,.76,48],[39.5,50,.7],
[40,48,.74],[41,45,.66],[42,43,.6],[43,40,.58],[43.5,43,.56]];
const timeAt=q=>Math.round(q*2400/44)/60;
let notes=[],strokes=tune.map(([q,m,v,h],i)=>{
 let time=timeAt(q),duration=timeAt(tune[i+1]?.[0]??44)-time,betaDist=49+10*sin(i*1.38),dir=(i%2?1:-1),stroke={time,duration,v,dir,betaDist,voices:[],index:i};
 for(let midi of [m,h].filter(Boolean)){
 let k=strings.findLastIndex(s=>s.m<=midi),s=strings[k],frequency=hz(midi),length=500*sqrt(s.T/s.mu)/frequency;
 let note={time,frame:Math.round(time*60),duration,midi,pitch:pitch(midi),frequency,loudness:v*(midi==m?1:.61),string:s.name,k,length,stop:690-length,event:(dir<0?'down':'up')+' bow '+(length>689?'open':'stopped'),bowDistance:betaDist,stroke:i};
 notes.push(note);stroke.voices.push(note)}
 return stroke
});
function strokeAt(t){return strokes.findLast(o=>o.time<=t)||strokes[0]}
function contact(o,t){let u=clamp((t-o.time)/o.duration),j=o.index;
 let a=(j%2?-.5:.5)*(310+84*sin(j*1.43)),b=(j%2?1:-1)*.5*(310+84*sin((j+1)*1.43));
 if(j==strokes.length-1)b=155;
 return {u,x:mix(a,b,.7*u+.3*u*u*(3-2*u)),speed:abs(b-a)/o.duration*(.7+1.8*u*(1-u))}}
function cents(n,u,t){let i=n.stroke;return n.stop<.01?0: (10+9*n.loudness+3*sin(i*12))*(.74+.26*sin(PI*clamp(u)))*smooth(.032,.26+.06*cos(i),t)*sin(TAU*((4.83+.39*sin(i*3))*t+.27*t*t+.044*sin(13*t))+i*2.82)-(13+7*sin(i*7.31))*exp(-t*(14+6*cos(i)))+3.4*sin(u*5+i)}
const modes=[[102,10,.51],[144,15,.55],[170,15,.76],[205,14,.58],[238,12,.49],[273,17,.73],[318,18,.97],[391,13,.73],[465,19,.96],[535,15,.97],[591,23,.77],[683,16,.98],[761,19,.65],[907,18,.79],[1024,13,.68],[1132,17,.71],[1344,13,.61],[1525,15,.64],[1810,11,.42],[2140,7,.25],[2570,5,.19],[3180,4,.093]];
function filter(x,f,Q,mode=0){
 let y=new Float32Array(x.length),w=TAU*f/SR,c=cos(w),a=sin(w)/(2*Q),k=1/(1+a),b0=k*(mode==0?a:mode==1?(1+c)/2:(1-c)/2),b1=mode==0?0:(mode==1?-2:2)*b0,b2=mode==0?-b0:b0,a1=2*c*k,a2=(a-1)*k,s=0,z=0;
 for(let i=0;i<x.length;i++){let v=x[i]*b0+s;s=b1*x[i]+a1*v+z;z=x[i]*b2+a2*v;y[i]=v}return y}
function renderAudio(){
 const mono=new Float32Array(N),noise=noiseGen(1523);
 // Rounded Helmholtz corner. Tabulate periodic bridge force at two bow pressures.
 const size=8192;
 for(let n of notes){
 let i=n.stroke,beg=n.frame*800,len=Math.round(n.duration*SR),p=n.frequency,v=n.loudness;
 let soft=new Float32Array(size),hard=new Float32Array(size);
 for(let h=1;h<min(64,9500/p);h++){
 let freq=h*p,coef=(1+.11*cos(h*1.7+i*.37))*(1-.23*cos(TAU*h*n.bowDistance/n.length))/h;
 let a=coef*exp(-((freq/(1420+630*v))**1.45)),b=coef*exp(-((freq/(3230+1170*v))**1.27));
 for(let j=0;j<size;j++){let z=sin(TAU*j*h/size);soft[j]+=a*z;hard[j]+=b*z}}
 let bowDrive=contact(strokes[i],n.time+.5*n.duration).speed*n.length/(n.bowDistance*3800);
 let phase=noise(),rough=0,force=0,drift=0,last=0,slow=0,lp=0,acc=0;
 let open=n.stop<.1,pluck=cos(3.85*i),bowDir=strokes[i].dir,bright=.12+.11*pluck,firstTurn=0,corner=0,turb=0,releaseRate=open?20:33;
 let buf=new Float32Array(len+8500);
 for(let j=0;j<buf.length;j++){
 let u=j/len,t=j/SR,d=(len-j)/SR,bow=noise()-.5;
 rough=.83*rough+.17*bow;force=.985*force+.015*bow;slow=.9998*slow+.0002*bow;
 drift=.999*drift+.001*(noise()-.5);
 let scrape=exp(-t*(26+6*pluck)),wobble=cents(n,u,t)+201*slow+(129+1880*scrape)*drift+.49*sin(57*t+3*i);
 if(open)wobble+=1.72*sin(9*t+.64*i)+1.34*sin(t*17.12+i);
 let speedFactor=(.7+1.8*clamp(u)*(1-clamp(u)))/1.15;
 phase=(phase+p/SR*2**(wobble/1200))%1;
 let z=phase*size,o=floor(z),q=(o+1)%size;
 let pressure=clamp(.026+.229*v+.207*bowDrive*speedFactor+.17*sin(u*4-.68)+.051*sin(23*t+3*i)+7*slow+.107*scrape+bright*.43);
 if(open)pressure*=.39+.61*exp(-t*12);
 let val=mix(mix(soft[o],soft[q],z-o),mix(hard[o],hard[q],z-o),pressure);
 // Vary the rounding of the corner over the first several trips and with the changing bow load.
 let stiff=.39+.29*pressure+.094*sin(t*16.6+i*.37),step=val-last;last=val;
 firstTurn+=stiff*(step-firstTurn);corner+=.53*(firstTurn-corner);
 turb=.947*turb+.053*bow;
 val=bowDir*(val+(step-corner)*(.18+1.26*scrape+1.68*turb)+corner*.54*turb);
 let env=(1-exp(-t*(34+18*v+7*pluck+12*n.k)))*smooth(0,.006,t)*(.684+.224*sin(clamp(u)*PI)+.075*sin(u*PI+i*.53)+.04*sin(10*t+i*9)+2.17*slow)*(.33+.67*smooth(-.013,.063+.017*pluck,d))*exp(min(0,d)*releaseRate);
 let grain=(rough-.95*force)*(.088+.14*pressure+1.28*scrape)*(.93+.09*val)+.038*force;
 lp+=.46*(grain-lp);
 buf[j]=(val*(1+.046*rough+.46*force)*env+lp*smooth(0,.004,t)*(.3+.7*smooth(-.005,.03,d))*exp(min(0,d)*65));
 acc+=buf[j]**2
 }
 let g=v*sqrt(len/acc)*.67;
 for(let j=0;j<buf.length;j++)mono[(beg+j)%N]+=buf[j]*g
 }
 // pre-roll one second across the splice
 let src=new Float32Array(N+SR);src.set(mono.subarray(N-SR));src.set(mono,SR);
 let dry=filter(filter(src,71,.62,1),5750,.68,2),out=dry.map(x=>x*.26);
 for(let [f,q,g] of modes){let a=filter(dry,f,q);for(let i=0;i<a.length;i++)out[i]+=a[i]*g}
 for(let s of strings){let resonator=filter(dry,s.f,31);for(let j=0;j<out.length;j++)out[j]+=.08*resonator[j]}
 let signal=filter(filter(out,57,.75,1),6060,.72,2).subarray(SR);
 for(let o of strokes){let a=Math.round(o.time*SR),l=Math.round(o.duration*SR),sum=0;for(let i=a;i<a+l;i++)sum+=signal[i]**2;
 o.gain=pow(o.v/sqrt(sum/l),.84)}
 for(let o of strokes){let a=Math.round(o.time*SR),l=Math.round(o.duration*SR),pr=strokes[(o.index+strokes.length-1)%strokes.length];for(let j=0;j<l;j++)signal[a+j]*=mix(pr.gain,o.gain,smooth(0,1600,j))}
 let L=new Float32Array(N),R=new Float32Array(N);
 // diffuse eight-line orthogonal feedback delay network
 let lines=[1543,1999,2203,2719,2969,3407,3943,4451].map(n=>new Float32Array(n)),hist=new Float64Array(8),z=new Float64Array(8);
 for(let t=-SR*3;t<N;t++){
 let i=(N+t)%N,sum=0;
 for(let j=0;j<8;j++){let d=lines[j],v=d[(t+3*SR)%d.length];hist[j]+=.52*(v-hist[j]);sum+=(z[j]=hist[j])}
 for(let j=0;j<8;j++){let d=lines[j];d[(t+3*SR)%d.length]=signal[i]*(j&1?-.30:.30)+(z[j]-.25*sum)*(.828-.000022*d.length)}
 if(t<0)continue;
 let hall=smooth(28,31,i/SR)*smooth(38,35,i/SR),wet=.239+.129*hall;
 L[i]=(1-hall*.12)*signal[i]+.096*signal[(i+N-667)%N]+wet*(z[0]+z[5]-z[6]+z[3]);
 R[i]=(1-hall*.12)*signal[i]+.092*signal[(i+N-937)%N]+wet*(z[1]-z[2]+z[4]+z[7])
 }
 // Open strings have no finger vibrato. Soften exposed upper partials during the sustain.
 for(let a of [L,R]){
 for(let i=0;i<N;i++)a[i]=Math.tanh(a[i]*.594);
 function softBand(hz){
 let b=filter(filter(a,hz,.5412,2),hz,1.30656,2);
 return filter(filter(b.reverse(),hz,.5412,2),hz,1.30656,2).reverse()
 }
 let rounded=softBand(1580),edge=softBand(4350);
 for(let stroke of strokes){
 if(!stroke.voices.some(n=>n.stop<.01)||stroke.duration<.5)continue;
 let offset=Math.round(stroke.time*SR),length=Math.round(stroke.duration*SR);
 for(let j=0;j<length;j++){
 let amount=.94*smooth(.063,.241,j/SR)*smooth(.002,.2,(length-j)/SR);
 a[offset+j]+=amount*(rounded[offset+j]-edge[offset+j])
 }}
 let dc=0;for(let i=0;i<N;i++)dc+=a[i];dc/=N;for(let i=0;i<N;i++)a[i]=(a[i]-dc)*.452
 }
 return [L,R]
}
function wave(audio){let size=N*8+44,b=new ArrayBuffer(size),d=new DataView(b),u=new Float32Array(b,44);
 let str=(i,s)=>{for(let c of s)d.setUint8(i++,c.charCodeAt(0))},w=(i,x)=>d.setUint32(i,x,true);
 str(0,'RIFF');w(4,size-8);str(8,'WAVEfmt ');w(16,16);w(20,2*65536+3);w(24,SR);w(28,8*SR);w(32,32*65536+8);str(36,'data');w(40,N*8);
 for(let i=0;i<N;i++){u[2*i]=audio[0][i];u[2*i+1]=audio[1][i]}
 return b}
