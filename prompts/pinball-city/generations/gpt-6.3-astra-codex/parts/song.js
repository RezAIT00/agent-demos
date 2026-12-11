const sr=48000,samples=40*sr,hertz=n=>440*2**((n-69)/12);
let mixdown=null;
function voice(id,n,duration,level,start,pan,Lt,Rt,seedNo,kind='hit'){
 let freq=hertz(n),len=floor(sr*duration),position=roundTime(start);
 const pop=id.startsWith('crown'),bar=id.startsWith('spire'),gate=id.startsWith('gate'),snare=id=='sling'||id=='catapult',wind=id=='turbine',rise=id=='highway',pad=kind==='pad',bass=kind==='bass',air=kind==='air';
 const gainL=level*sqrt(1-pan),gainR=level*sqrt(1+pan),size=Lt.length;
 let phase=0,seed=4713+311*seedNo,noise=0,smear=0,body=0;
 let att=pad||bass?.19:air?.29:rise?.026:bar?.004:.006;
 for(let i=0;i<len;i++){
 let s=i/sr,u=i/len,k=(position+i+size)%size;
 let atk=smooth(0,att,s),rel=smooth(0,pad?.33:air?.5:rise?.29:.072,duration-s);
 phase+=tau*freq/sr*(rise?1+u*u*1.002:1);
 let h=phase,signal=0;
 if(pad||bass){
 let q=.88+.12*cos(2*PI*(start+s)*.5+seedNo*.71);
 signal=(sin(h)+.25*sin(2*h)+.114*sin(3*h)+.054*sin(4*h)+(freq<320?.022*sin(6*h):0))*q;
 }else{
 let z=((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
 noise+=.21*(z-noise);smear+=.055*(noise-smear);body+=.017*(smear-body);
 if(air){signal=body*4.25+smear*.53;}
 else if(pop||bar){
 signal=sin(h)*exp(-3.8*u)+.41*sin(2*h)*exp(-6.2*u)+.21*sin(3*h)*exp(-11*u)+.11*sin(4.012*h)*exp(-17*u)+.26*sin(.5*h)*exp(-5*u);
 if(pop)signal+=.57*sin(.25*h)*exp(-5.7*s);
 }else if(gate||snare){
 signal=sin(h*.5+3.7*(1-exp(-40*s)))*exp(-8.8*s)+.65*sin(h)*exp(-5.8*s)+.2*sin(h*2)*exp(-11*s);
 if(snare)signal=signal*.46+(noise-smear)*3.5*exp(-19*s)+smear*3.1*exp(-14*s)
 }else if(wind){
 let spin=(1-exp(-s*1.69))*7.2,q=spin%1;
 signal=(.58+.42*cos(tau*spin))*exp(-1.82*s)*(sin(h)+.51*sin(h*1.5)+.15*sin(h*2));
 }else if(rise){
 signal=(.4+.6*sin(u*PI))*(sin(h)+.41*sin(h*2)+.16*sin(h*3))+smear*.46;
 }else{
 signal=(sin(h)+.3*sin(2*h)*exp(-6*u)+.13*sin(3*h)*exp(-11*u)+.31*sin(.5*h))*exp(-5*u);
 }
 if(!air)signal+=(smear*1.95+noise*.34)*exp(-42*s);
 }
 let m=signal*atk*rel;Lt[k]+=gainL*m;Rt[k]+=gainR*m
 }}
function roundTime(s){return Math.round(s*sr)}
function profile(id){
 if(id.startsWith('crown'))return [2.18,.42];
 if(id.startsWith('spire'))return [1.14,.36];
 if(id.startsWith('gate'))return [.96,.29];
 if(id==='sling'||id==='catapult')return [.52,.25];
 if(id==='turbine')return [1.31,.23];
 if(id==='highway')return [2.98,.15];
 if(id==='stadium')return [2.24,.37];
 if(id==='orbit'||id==='gallery')return [.62,.134];
 if(id.startsWith('arch'))return [1.21,.307];
 if(id==='duet')return [.84,.196];
 return [.89,.172]
}
function compose(){
 if(mixdown)return mixdown;
 let l=new Float32Array(samples),r=new Float32Array(samples);
 let first=0;
 changes.forEach(([g,n,m],i)=>{
 let t=i?film(g):0,d=(i+1<changes.length?film(changes[i+1][0]):40)-t;
 let boost=(g>3&&g<4.5?1.14:1)*(g>=4.6?.83:1);
 for(let [j,p]of [n-12,n,n+m,n+7,n+12].entries()){
 let v=[.098,.066,.054,.048,.025][j];
 voice('',p,d+.31,v*boost,t-.12,[0,-.14,.29,-.33,.19][j],l,r,i*6+j,j?'pad':'bass')}
 });
 for(let [j,e] of hits.entries()){
 let [dur,gain]=profile(e.id);
 let dist=smooth(35,37,e.film)*(1-smooth(38.5,39.9,e.film));
 let emph=e.film>27&&e.film<35?1.1:1;
 if(j&&e.id===hits[j-1].id&&e.film-hits[j-1].film<.24)gain*=.52;
 voice(e.id,e.note,dur,gain*emph*(1-.31*dist),e.frame/60,cl(e.x/460,-.38,.38),l,r,42+j);
 }
 for(let [t,d,gain,p] of [[-.23,3.5,.021,-.2],[3.3,3.1,.036,.16],[5.5,5.77,.045,-.12],[10.3,6.45,.027,.11],[16.1,3.2,.035,.13],[21.85,4,.035,-.13],[25.3,2.35,.069,.1],[26.8,8.3,.054,-.18],[38.61,1.65,.037,.11]])
 voice('',55,d,gain,t,p,l,r,++first,'air');
 let out=[new Float32Array(samples),new Float32Array(samples)];
 for(let k=0;k<2;k++){
 let a=k?r:l,b=k?l:r,q=out[k],memory=0,high=0,low=0,mid=0;
 let delays=(k?[.052,.108,.173,.294,.431,.619,.93]:[.044,.094,.191,.267,.389,.663,.88]).map(roundTime);
 for(let j=-9600;j<samples;j++){let i=(j+samples)%samples;
 let z=0,t=i/sr;for(let f=0;f<7;f++)z+=(f%2?b:a)[(i+samples-delays[f])%samples]*[.147,.115,.09,.078,.062,.042,.027][f];
 let room=smooth(34.7,37,t)*(1.-smooth(38.4,39.88,t));
 low+=.17*(z-low);let x=a[i]+low*(1-room*.86);
 memory+=.0067*(x-memory);
 let dc=x-memory;mid+=.38*(dc-mid);high+=.45*(mid-high);
 let y=.7*high+.30*mid;
 if(j>=0)q[i]=.690*Math.tanh(y*1.97)
 }
 for(let pass=0;pass<5;pass++){
 let hold=0;for(let j=-40;j<0;j++)hold+=.62*(q[samples+j]-hold);
 for(let j=0;j<samples;j++){hold+=.62*(q[j]-hold);q[j]=hold}
 }
 let av=q.reduce((a,b)=>a+b,0)/samples;for(let i=0;i<samples;i++)q[i]-=av
 }
 return mixdown=out
}
window.renderAudio=async()=>{let a=compose(),buf=new ArrayBuffer(44+samples*8),d=new DataView(buf),write=(o,s)=>{for(let i=0;i<s.length;i++)d.setUint8(o+i,s.charCodeAt(i))};
 write(0,'RIFF');d.setUint32(4,buf.byteLength-8,true);write(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,3,true);d.setUint16(22,2,true);d.setUint32(24,sr,true);d.setUint32(28,sr*8,true);d.setUint16(32,8,true);d.setUint16(34,32,true);write(36,'data');d.setUint32(40,samples*8,true);
 let data=new Float32Array(buf,44);for(let i=0;i<samples;i++){data[i*2]=a[0][i];data[i*2+1]=a[1][i]}return buf};

