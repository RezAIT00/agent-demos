// Twelve bars of ten-thirds seconds. All tails wrap around the score.
let sound;
async function renderAudio(){
 if(sound)return sound.slice(0);
 const rate=48000,n=40*rate,beat=5/6,R=rng(1791),left=new Float32Array(n),right=new Float32Array(n);
 function note(offset,midi,dur,amp,pan,kind=0){
  let start=Math.round(offset*rate),hz=440*2**((midi-69)/12),omega=TAU*hz/rate,
  dl=sqrt((1-pan)*.5)*amp,dr=sqrt((1+pan)*.5)*amp,phi=kind===1?R()*TAU:0;
  for(let i=0;i<dur*rate;i++){
   let j=(start+i+n)%n,t=i/rate,a=i*omega+phi,s=0;
   if(kind===1){
    let e=sm(0,.83,t)*sm(dur,dur-1.73,t);
    s=e*(sin(a)+.27*sin(2*a)+.115*sin(3*a)+.23*sin(a*.9984));
   }else if(kind===2){
    let e=sm(0,.68,t)*sm(dur,dur-1.16,t)*(.64+.31*sin(PI*t/dur));
    s=e*(sin(a)+.18*sin(2*a)+.046*sin(3*a));
   }else{
    let tau=kind===3?.47:1.15,env=sm(0,kind===3?.008:.029,t)*sm(dur,dur-.39,t)*exp(-t/tau);
    s=env*(sin(a+.08*exp(-5*t)*sin(2*a))+.28*sin(2.001*a)*exp(-t*1.8)+.102*sin(3.003*a)*exp(-t*3.)+.027*sin(4.012*a)*exp(-t*9.))
   }
   left[j]+=s*dl;right[j]+=s*dr
  }
 }
 let harmony=[[38,50,57,62,66],[33,49,52,57,64],[35,47,54,59,62],[31,47,50,55,62],[38,50,57,62,66],[33,45,52,57,61],[35,47,54,59,62],[31,43,50,55,59],[38,50,57,62,66],[31,47,50,55,62],[33,45,52,57,64],[38,50,57,62,66]];
 let tune=[[69,74,76,78],[76,73,69],[66,71,74,78],[79,74,71],[69,66,62,69],[64,69],[66,71,74],[71,67,62,66],[69,74,78,76],[74,71,67],[69],[]];
 for(let b=0;b<harmony.length;b++){
  let at=b*beat*4,notes=harmony[b],gain=b===10?.56:b===11?.68:1;
  let y=read(big,clock(at)+40.8)[0],swell=.128+.064*(1-y/240);
  const root=notes[0],bass=root<35?root+12:root;
  note(at-.21,bass,4.01,swell*gain*(bass!==root?.64:1),0,2);
  for(let j=1;j<5;j++)note(at-.49+j*.078,notes[j],4.5,.073*gain*(1-j*.064),j%2?.24:-.23,1);
  tune[b].forEach((p,i)=>note(at+[0,1.02,1.51,2.97][i]*beat,p,3.75,gain*(.114-.011*i),.29*sin(i+b)));
  if(b<10)for(let j=0;j<4;j++)note(at+(.46+j)*beat,notes[[1,3,2,3][j]],2.33,.043,.3*cos(j-b));
 }
 for(let [j,m] of [50,57,62,66,69].entries())note(.29+.087*j,m,3.28,.055,j%2?-.15:.15);
 note(.05,26,3.24,.09,0,2);note(18.6,81,2.46,.158,-.06,3);
 for(let st of [2.26,7.24,8.88,15.42,17.06,22.74,25.83,27.21]){
  for(let j=0;j<3;j++)note(st+j*.34,[74,69,66][j],2.31,.012,.52*sin(st+j),3)
 }
 // Air moving through the arcades. No recorded signals.
 let hiss=0,warm=0;
 for(let i=0;i<n;i++){
  let t=i/rate,x=R()-.5;hiss+=.099*(x-hiss);warm+=.028*(hiss-warm);
  let q=(hiss-warm)*.059*(gaussian(t-2.25)+gaussian(t-8.47)+gaussian(t-16.96)+gaussian(t-24.6));
  left[i]+=q;right[i]+=q*.81
 }
 function gaussian(z){return exp(-z*z*.36)}
 for(let j=0;j<5;j++){
  let l=left.slice(),r=right.slice(),delay=Math.round([.193,.327,.509,.694,.875][j]*rate);
  for(let i=0;i<n;i++){
   let ix=(i+delay)%n,k=[.095,.064,.048,.039,.027][j];left[ix]+=r[i]*k;right[ix]+=l[i]*k;
  }
 }
 for(let ch of [left,right]){
  for(let filter=0;filter<2;filter++){
   let low=0,sub=0;
   for(let j=-9600;j<n;j++){let i=(j+n)%n;
    low+=.176*(ch[i]-low);sub+=.0064*(low-sub);
    if(j>=0)ch[i]=low-sub
   }
  }
 }
 const master=2.227;
 let buf=new ArrayBuffer(44+n*4),D=new DataView(buf),ascii=(i,s)=>[...s].forEach((c,j)=>D.setUint8(i+j,c.charCodeAt(0)));
 ascii(0,'RIFF');D.setUint32(4,n*4+36,true);ascii(8,'WAVEfmt ');D.setUint32(16,16,true);D.setUint16(20,1,true);D.setUint16(22,2,true);D.setUint32(24,rate,true);D.setUint32(28,rate*4,true);D.setUint16(32,4,true);D.setUint16(34,16,true);ascii(36,'data');D.setUint32(40,n*4,true);
 let peak=0;
 for(let i=0;i<n;i++)for(let j=0;j<2;j++){
  let v=(j?right:left)[i]*master;peak=max(peak,abs(v));D.setInt16(44+i*4+j*2,Math.round(32767*clamp(v,-1,1)),true)
 }
 console.log('master peak',peak);sound=buf;return buf.slice(0)
}
window.renderAudio=renderAudio;
