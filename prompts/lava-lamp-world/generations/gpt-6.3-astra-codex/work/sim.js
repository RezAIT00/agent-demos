const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,f)=>a+(b-a)*f,sm=(a,b,t)=>{let s=clamp((t-a)/(b-a));return s*s*(3-2*s)};
const dt=.02,sigma=.008,mu=.00342;
function orbit(r,wall=.41,power=40){
 let y=0,T=50,v=0,P=.04,free=false,arr=[],events=[];
 const top=242-r*.2,base=r*1.18,rr=r*.001;
 for(let i=0;i<60000;i++){
  let bath=57-14*y/top,bot=sm(base+6,base,y),cap=sm(top-12,top,y),target=mix(mix(bath,49+19*power/40,bot),32,cap);
  T+=(target-T)*dt/(24-20*Math.max(bot,cap));
  let rho=987.7/(1+.000456*(bath-50)),wax=987.7/(1+.00090*(T-50)),d=rho-wax;
  let b=12*.00055/(2*rr*rho),a=.25,c=8/3*rr*9.81*Math.abs(d)/rho;
  let u=wall*Math.sign(d)*1000*(Math.sqrt(b*b+2*a*c)-b)/(2*a);
  if(!free){
    let k=2*Math.PI/.105;
    let growth=Math.sqrt(Math.max(0,(9.81*d*k-sigma*k*k*k)/(rho+wax)));
    P*=Math.exp(growth*dt);
    y=base*Math.min(1,P);
    if(P>=1){free=true;events.push(['up',arr.length*dt,T])}
  }else{
    v+=(u-v)*dt/.38;
    y+=v*dt;
    if(y>top)y=top;
    if(y===top&&arr.at(-1)?.[0]!==top)events.push(['top',arr.length*dt,T]);
    if(y<top&&arr.at(-1)?.[0]===top)events.push(['down',arr.length*dt,T]);
    if(y<base && v<0){
      events.push(['bottom',arr.length*dt,T]);free=false;P=.999;
      for(let j=0;j<120;j++)arr.push([base*(1-sm(0,120,j)),T,0]);
      if(i>8000)return {arr,events,period:arr.length*dt};
      arr=[];events=[];P=.001;y=0;v=0;
    }
  }
  arr.push([y,T,v]);
 }
}

