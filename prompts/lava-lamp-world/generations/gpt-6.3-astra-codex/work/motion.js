// Thermal tracks. Millimetres, absolute °C, seconds. The phase offsets seed convection cells.
const big=orbit(14.5,.16),cycle=big.period;
const knots=[[0,0,.39],[4.6,1.65,.46],[6.45,5.7,.48],[9.6,6.93,.52],[12,9.55,.76],[13.65,10.76,.59],[15.3,11.41,.15],[18.6,11.90,.23],[20.1,14.0,2.5],[22.6,24.65,3.3],[24.4,27.61,.56],[26.7,29.72,.99],[28,30.97,1.18],[30,35.64,2.9],[34,44.61,2.35],[37,49.63,1.76],[39.4,cycle-.24,.41],[40,cycle,.39]];
function clock(t){
 let i=1;while(i<knots.length-1&&knots[i][0]<t)i++;
 let [a,f,u]=knots[i-1],[b,g,v]=knots[i],l=b-a,s=clamp((t-a)/l);
 return mix(f,g,s*s*(3-2*s))+s*(1-s)*l*((1-s)*u-s*v)
}
const wrap=(s,c=cycle)=>(s%c+c)%c;
function read(o,p){let k=wrap(p,o.period)/dt,i=floor(k),a=o.arr[i%o.arr.length],b=o.arr[(i+1)%o.arr.length];return a.map((v,j)=>mix(v,b[j],k-i))}
const islands=[],seed=rng(8831);
function isle(r,x,z,offset,name,style){
 let id=islands.length,ref=id<5?big:orbit(r,.16*sqrt(14.5/r)),obj=new G.Group,far=new G.Group,near=new G.Group;
 obj.add(far,near);sea.add(obj);
 let state=U(new G.Vector4()),info=U(new G.Vector4(id,r,0,0));
 islands.push({r,x,z,id,offset,name,style,ref,obj,far,near,state,info,pos:obj.position,buildings:0,people:0,ships:0})
}
isle(14.5,-14.6,5,40.8,'Citrine','ribbed domes');
isle(14.5,14.6,5,40.8,'Indigo','needle roofs');
isle(14.5,-5,-30,38.65,'Pomelo','garden campaniles');
isle(14.5,-14.6,10,cycle-3.25,'Aster','copper observatories');
isle(14.5,14.6,10,cycle-3.25,'Cove','stilted quays');
for(let i=0;i<30;i++){
 let a=i*2.4+.1,r=rs(seed,4.1,8.7),R=rs(seed,26,49);
 isle(r,R*cos(a),R*sin(a),(i+.25)*cycle/30,'Islet '+i,'outer')
}
function wall(y){return min(73,61+(y+10)*.29,73-(y-36)*.215)}
function locate(s){
 const ph=wrap(s),late=ph>cycle-5?ph-cycle:ph;
 let film=.08*14.5*.001/sigma,meet=sm(-.63+film,1.36,late)*(1-sm(11.8,14,late)),crack=wrap(s-11.9+cycle/2)-cycle/2;
 let a=.0045, tau=Math.sqrt(987.7*a**3/sigma)+mu*a/sigma, duration=5.3*tau;
 const split=sm(-.015,.92,crack),thin=pow(clamp(-crack/duration),2/3);
 uni.join.value=meet;uni.neck.value=thin;uni.snap.value=split;uni.tick.value=s;
 for(let o of islands){
  let {id,r,offset,ref}=o,q=wrap(offset+s),[y,T,v]=read(ref,q*ref.period/cycle);
  let ang=TAU*ph/cycle,sc=sm(.05,r*1.16,y),x=o.x,z=o.z;
  if(id<2){x=(id?1:-1)*(14.66-1.57*meet+3.2*sm(-.31,-3.2,late)*(1-sm(-4,-5,late)));z+=1.7*sin(ang);if(q>=big.events[3][1]){x*=sc;z-=26*(1-sc)}}
  if(id===2){x+=3.4*sin(ang);z+=3*sin(ang)}
  if(id===3||id===4){
    let part=sm(9,11.87,ph)*(1-sm(25,38,ph));
    x=(id===3?-1:1)*(14.6+part*(.26+3.2*(1-thin)+7*split)+3*(1-part));
    z+=3*sin(ang-1.5);
    if(id===4){let lag=sm(11.91,18,ph)*(1-sm(29,41,ph))*3.8;[y,T,v]=read(ref,q-lag)}
  }
  if(id>=5){
   let swirl=.35*sin(ang+id);x=o.x*cos(swirl)-o.z*sin(swirl);z=o.z*cos(swirl)+o.x*sin(swirl);
   if(z<-28&&abs(x)<15&&y<81)x-=24*sm(81,40,y)*sm(-28,-34,z)*sm(15,8,abs(x));
   if(z>0&&abs(x)<24&&y>50&&y<190)x+=Math.sign(x||1)*17*sm(50,80,y)*sm(190,160,y);
  }
  if(id===3||id===4)x*=mix(.26,1.,sm(.0,.98,sc))*(1.-.22*sm(210,241,y));
  let maxR=wall(y)-r-.85,D=Math.hypot(x,z),m=min(1,maxR/D);
  o.pos.set(x*m,y-(1-sc)*4,z*m);
  o.obj.visible=y>.08;o.obj.scale.setScalar(max(.0001,sc));
  o.T=T;o.speed=v;o.state.value.set(T,v,sc,ph);o.info.value.set(id,r,o.pos.x,o.pos.z);
 }
}
const timed=Array.from({length:41},(_,i)=>[i,clock(i),(clock(min(40,i+.0001))-clock(max(0,i-.0001)))/(i===0||i===40?.0001:.0002)]);

