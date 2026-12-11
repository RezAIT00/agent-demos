const {cos,sin,PI,abs,sqrt,exp,hypot,max,min,floor,atan2}=Math,cl=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,S=x=>(x=cl(x),x*x*(3-2*x)),smooth=(a,b,x)=>S((x-a)/(b-a)),tau=2*PI;
const dt=.0005,R=13.49375,g=9806.65,slope=6.5*PI/180,G=g*sin(slope),F=.105*g*cos(slope),W=514.35,L=1066.8;
let ex=-805,ez=1740,hx=1790,hz=-720,pl=3230,tip=615;
const cup=[-26,617],launch=[235,957],lock=[-173,512],stadium=[27,161],pops=[[-100,377],[76,435],[80,210]],powers=[860,910,1590],angle=-.204,velocity=1710;
const rails=[],drops=[],gateX=[-94,-20,54],piv=91,bat=66,pivotZ=941;
function wall(id,x,z,a,b,r=2,e=.45){rails.push({id,x,z,a,b,r,e})}
for(let i=0;i<5;i++)drops.push([187,400+i*42]);
wall('west',-236,166,-236,982,3,.4);wall('east',203,162,203,667);wall('launch edge',253,166,253,982,3,.4);
function arch(id,x,z,r,a,b,n){for(let i=0;i<n;i++){let A=mix(a,b,i/n),B=mix(a,b,(i+1)/n);wall(id,x+r*cos(A),z+r*sin(A),x+r*cos(B),z+r*sin(B))}}
arch('orbit',-103,169,133,PI,PI*1.5,24);wall('orbit',-103,36,70,36);arch('orbit',70,169,133,-PI/2,0,24);
wall('catapult',-231,206,-112,267,3,.80);
wall('gallery',-103,87,70,87);arch('gallery',70,169,82,-PI/2,0,19);wall('gallery',152,169,152,611);
for(let s of [-1,1]){
 wall('canal',s*204,690,s*204,803,3);wall('feed',s*204,803,s*piv,pivotZ,8);
 wall('sling',s*113,721,s*66,837,4,.8);wall('breakwater',s*113,721,s*124,785,3);wall('jetty',s*124,785,s*66,837,3);
}
const lower=rails.filter(r=>max(r.z,r.b)>174);
function orb(x,z,v=0,w=0){return {x,z,v,w,y:R,rx:0,rz:0,spin:0,h:0,ax:0,az:0,alive:true,prior:{}}}
function roll(b,ax=0,az=G){
 b.v+=ax*dt;b.w+=az*dt;
 const sx=b.v-b.rx,sz=b.w-b.rz,k=min(1/3.5,F*dt/(sqrt(sx*sx+sz*sz)||1e-10));
 b.v-=sx*k;b.w-=sz*k;b.rx+=2.5*sx*k;b.rz+=2.5*sz*k;b.ax+=b.rz*dt/R;b.az-=b.rx*dt/R;b.x+=b.v*dt;b.z+=b.w*dt
}
function init(film=true){
 let A=orb(...cup,velocity*sin(angle),-velocity*cos(angle));
 return {t:0,balls:film?[A]:[orb(...launch)],film,events:[],bank:[0,0,0,0,0],reset:0,flips:[0,0],keys:[false,false],tilt:0,peak:0}}
function logHit(a,b,id,energy=0){
 if(a.t-(b.prior[id]??-1)<.016)return;
 b.prior[id]=a.t;
 a.events.push({id,t:a.t,i:a.balls.indexOf(b),x:b.x,z:b.z,v:b.v,w:b.w,energy})}
function hit(a,b,id,dx,dz,r,e,u=0,v=0){
 let d2=dx*dx+dz*dz;if(d2>r*r)return false;
 let d=sqrt(d2)||1,n=dx/d,m=dz/d;b.x+=n*(r-d);b.z+=m*(r-d);
 let vn=(b.v-u)*n+(b.w-v)*m;if(vn>=0)return false;
 let k=-(1+(vn<-60?e:0))*vn,ft=cl((-(b.v-u)*m+(b.w-v)*n-b.spin)/3.5,-k*.13,k*.13);
 b.v+=k*n+ft*m;b.w+=k*m-ft*n;b.spin+=2.5*ft;
 if(-vn>58)logHit(a,b,id,-vn);return true
}
function line(a,b,id,x,z,u,v,r,e,omega=0){
 let X=u-x,Z=v-z,p=cl(((b.x-x)*X+(b.z-z)*Z)/(X*X+Z*Z)),dx=b.x-x-p*X,dz=b.z-z-p*Z;
 return hit(a,b,id,dx,dz,R+r,e,-omega*p*Z,omega*p*X)
}
function batPose(i,q){
 let s=i*2-1,A=.49-1.06*q;return [s*piv,pivotZ,s*(piv-bat*cos(A)),pivotZ+bat*sin(A)]}
function tick(a){
 a.t+=dt;
 for(let i=0;i<2;i++){let old=a.flips[i];a.flips[i]=cl(old+dt*(a.keys[i]?1/.031:-1/.057))}
 if(a.reset&&a.t>a.reset){a.bank.fill(0);a.reset=0}
 for(let b of a.balls){
 if(!b.alive){if(b.y>-R){b.h-=g*dt;b.x+=b.v*dt;b.z+=b.w*dt;b.y+=b.h*dt}continue;}
 if(b.held){
 if(a.t<b.held){if(b.caught){b.v=(cup[0]-b.x)*210;b.w=(cup[1]-b.z)*210;b.x+=b.v*dt;b.z+=b.w*dt}continue;}
 b.held=0;
 if(b.caught){Object.assign(b,orb(...cup,velocity*sin(angle),-velocity*cos(angle)));logHit(a,b,'relay')}
 else {b.v=ex;b.w=ez;b.h=0;b.fall=true;logHit(a,b,'eject');if(a.balls.filter(q=>q.alive).length==1){let c=orb(...lock,hx,hz),d=orb(...launch,0,-pl);a.balls.push(c,d);logHit(a,c,'hangar');logHit(a,d,'launch')}}
 }
 if(b.fire){if(a.t<b.fire)continue;let [x,z]=pops[b.tower],nx=(b.x-x)/36,nz=(b.z-z)/36;
 b.v+=nx*powers[b.tower];b.w+=nz*powers[b.tower];b.fire=0;logHit(a,b,'crown'+b.tower,powers[b.tower])}
 let oldx=b.x,oldz=b.z;
 if(b.waiting)continue;
 roll(b,0,G+(b.ramp&&b.z>272?g*.15:0));
 if(b.x>215&&b.z<700&&b.w<0){line(a,b,'shooter',209,tip,256,664,3,.75)}
 if(b.z<672&&oldz>=672&&abs(b.x-37)<20){b.ramp=true;logHit(a,b,'highway')}
 if(b.ramp){
 b.y=R+cl((672-b.z)*.15,0,60);
 if(b.z>672)b.ramp=false;
 else{
 line(a,b,'wire',13,672,2,168,1.8,.42);line(a,b,'wire',61,672,52,168,1.8,.42);
 if(b.z<174){logHit(a,b,'stadium');b.w=b.v=0;b.ramp=false;b.held=a.t+.15;b.y=R+53}
 continue}}
 if(b.fall){b.h-=g*dt;b.y+=b.h*dt;if(b.y>R)continue;b.fall=false;b.y=R;logHit(a,b,'landing')}
 if(b.z<626&&oldz>=626&&abs(b.x-cup[0])<15&&b.w<0){
 b.held=a.t+.04;b.caught=true;b.v=b.w=0;logHit(a,b,'socket');continue}
 
 for(let j=0;j<pops.length;j++){
 let [x,z]=pops[j],dx=b.x-x,dz=b.z-z,d=dx*dx+dz*dz;
 if(d<=36*36&&dx*b.v+dz*b.w<0){
 let m=sqrt(d);dx/=m;dz/=m;b.x=x+36*dx;b.z=z+36*dz;
 let vn=b.v*dx+b.w*dz;
 b.v-=1.12*vn*dx;b.w-=1.12*vn*dz;b.fire=a.t+.018;b.tower=j;
 }}
 for(let r of (b.z>193?lower:rails)){
 if(r.id==='east'&&b.w<0&&b.z>555)continue;
 if(b.z<min(r.z,r.b)-R-r.r||b.z>max(r.z,r.b)+R+r.r||b.x<min(r.x,r.a)-R-r.r||b.x>max(r.x,r.a)+R+r.r)continue;
 if(line(a,b,r.id,r.x,r.z,r.a,r.b,r.r,r.e)&&a.t-(b.slung||-1)>.1){
 if(r.id=='sling'){b.v-=Math.sign(r.x)*1380;b.w-=560;b.slung=a.t}
 if(r.id=='catapult'){b.v+=590;b.w-=1080;b.slung=a.t}}}
 for(let j=0;j<drops.length;j++){
 let [x,z]=drops[j];if(!a.bank[j]&&line(a,b,'spire'+j,x-12,z,x+12,z,2.5,-.81)){
 a.bank[j]=a.t;if(a.bank.every(Boolean))a.reset=a.t+.27}}
 for(let i=0;i<2;i++){let pose=batPose(i,a.flips[i]),o=(!a.keys[i]&&a.flips[i]>0?1.06/.057:a.keys[i]&&a.flips[i]<1?-1.06/.031:0)*(1-i*2);
 line(a,b,'gate'+i,...pose,10,a.flips[i]===1?.14:.55,o)}
 if(b.z<104)gateX.forEach((x,j)=>{if((b.x-x)*(oldx-x)<=0)logHit(a,b,'arch'+j)});
 if(b.x>154&&b.x<211&&oldz<312&&b.z>=312){logHit(a,b,'turbine');b.w*=.88}
 for(let c of a.balls){if(c===b||!c.alive||c.held||c.waiting||abs(c.y-b.y)>2*R)continue;
 let dx=b.x-c.x,dz=b.z-c.z,d=hypot(dx,dz);if(d<2*R){let j=-.89*((b.v-c.v)*dx+(b.w-c.w)*dz)/d;
 if(j>0){b.v+=j*dx/d;b.w+=j*dz/d;c.v-=j*dx/d;c.w-=j*dz/d;logHit(a,b,'duet',j)}}}
 a.peak=max(a.peak,hypot(b.w,b.v));if(b.z>1050){b.alive=false;logHit(a,b,'drain')}
 }
}

