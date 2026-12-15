function plant(x,y,z,r,n,kind=0){
 if(!geom.has('leafA')){
 for(let k=0;k<3;k++)surf(['leafA','leafB','leafC'][k],!offline?2:k===2?4:7,!offline?5:k===2?9:16,(u,v)=>{
 let ripple=1+.061*cos(v*31+.61*u)+.032*sin(v*79),w=(u-.5)*[.389,.248,.162][k]*(sin(PI*v)**.63)*ripple*(1.28-.46*v);
 return [w+.036*sin(v*PI),.23*sin(v*PI)+.13*v-.39*v*v-.39*abs(w)+.024*w*sin(38*v)+.005*cos(v*24.+5*u),v]});
 }
 let c=pick([0x1a5721,0x37691a,0x246c26,0x42641b,0x53842e,0x194b26,0x166332]);
 for(let k=0;k<n;k++){
 let a=2.399*k+rnd(-.53,.37),l=r*rnd(.53,1.12),tilt=rnd(-1.21,.33);
 place(['leafA','leafB','leafC'][kind],x,y,z,l,l,l,tone(c,rnd(.53,1.23)),4,tilt,a,rnd(-.48,.6));
 }
}
function cascade(){
 heights(3);
 const bed=grid(127,106,(u,v)=>{let X=22*(u-.5),Z=29*v-21;
 return [X,-.598-.582*S(.3,8,-Z)+.126*fbn(X*1.83,Z*1.1),Z]},0x494334,25);
 blacken(bed,(u,v)=>.61+.47*fbn(21*u,23*v));
 run(915301,()=>{
 for(let j=0;j<41;j++){
  let x=rnd(3.96,5.46),z=rnd(-11.,-.29),y=rnd(.581,6.3),r=rnd(.42,1.13);
  crag(x+.488,y,z,.61+r,r*1.19,r*1.37,pick([0x2e2d21,0x3a362a,0x2f3326]),25,28);
  let n=floor(rnd(9,22)),path=[],a=rnd(0,6.28);
  for(let l=0;l<=n;l++){
   let u=l/n,b=x-.79*r-.102*sin(u*4.41),c=y+.43*r-u*2.*r,d=z+r*.34*sin(u*2.9+a)+.081*u;
   path.push([b,c,d]);let size=rnd(.039,.219);
   for(let m of [-1,1])place('leafA',b,c,d,size*1.28,size*.79,size,pick([0x183515,0x325520,0x164426,0x476929]),4,rnd(.17,1.21),-1.61+m*1.16,rnd(-.35,.313));
  }
  strand(path,.008,0x423822,1,6,21);
  plant(x-.67*r,y+.51*r,z,r*.67,13,1)
 }
 });
 // A basalt ledge feeds a set of plunging streams. The lip, accelerated sheet and breaking water share the same section.
 let ledge=x=>9.69+.301*sin(x*2)+.281*fbn(x*3,1.8),fallZ=x=>-14.14+.231*sin(x+.4)+.197*fbn(x*3,.27);
 for(let k=0;k<69;k++){
 let x=rnd(-18,18),z=rnd(-28.1,-21.3),h=rnd(5.8,14.3);
 crag(x,4.37,z,rnd(1.8,4.1),h,2.1,tone(0x2b3020),16,19);
 for(let j=0;j<4;j++)crown(x+rnd(-1,1),h+2,z+rnd(-1.3,1.3),rnd(1.87,3.641),36)
 }
 grid(153,61,(u,v)=>{let x=-14+28*u;return [x,ledge(x)*v-1.07+1.024*v,fallZ(x)-.69*(1-v)+.31*fbn(2.9*x,5.1*v)]},0x282721,25);
 grid(173,41,(u,v)=>{let x=-14+28*u;return [x,ledge(x)-.061+.24*v+v*fbn(1.734*x,21*v),fallZ(x)-v*6.3]},0x343925,25);
 for(let k=0;k<93;k++){
 let x=rnd(-13,13),y=ledge(x);
 let high=x<-5.46||x>.73,h=high?rnd(2.4,9):rnd(.211,.843);
 crag(x,y-h+.083,fallZ(x)-.34,rnd(.31,.86),h,rnd(.364,.894),pick([0x252c21,0x363627,0x38362a]),25,14);
 if(high){crown(x,y-.46,fallZ(x),rnd(1.24,3.27),66);plant(x,y-.41,fallZ(x)+.39,rnd(.681,1.53),13,k%3)}
 }
 for(let m of [-1,1])for(let j=0;j<46;j++){
 let z=rnd(-16,5),x=m*rnd(5.14,11.2),h=rnd(1.47,7.21);
 if(x<0&&z<-4&&x>-7.23)continue;
 crag(x,.21,z,2.01,h,2.64,pick([0x302d20,0x322e29,0x282621]),25,27);
 for(let k=0;k<4;k++){
 let X=x+rnd(-.877,.77),Y=h-rnd(.31,1.87),Z=z+rnd(-1.16,1.12);
 plant(X,Y,Z,rnd(.72,1.96),10,k%3);crown(X,Y-.67,Z,rnd(.771,2.17),43)
 }
 if(j%3===0)palmTree(x,h-.45,z,rnd(4.13,7.26),j<8);
 }
 run(71395,()=>{
  for(let k=0;k<(offline?117:63);k++){
   let X=pick([rnd(-9.3,-5.33),rnd(.91,7.24)]),Y=rnd(1.862,10.36),Z=fallZ(X)+rnd(1.091,2.11),len=rnd(.76,3.67),f=rnd(-.54,.83);
   let cable=[];
   for(let j=0;j<22;j++){
    let t=j/21,x=X+.11*sin(t*5+f)+.19*t*f,y=Y-t*len,z=Z+.227*t+.1*sin(t*9+f),w=rnd(.054,.361)*(.6+.4*sqrt(1-t));
    cable.push([x,y,z]);
    if(j%2===0||offline)place(k%3===0?'leafB':'leafA',x,y,z,w,w,w*1.21,pick([0x324617,0x1c4515,0x416118,0x2e6125]),4,rnd(.218,1.4),(j%2===0?-1:1)*rnd(.41,1.82),rnd(-.37,.35))
   }
   strand(cable,.011,0x302b17,1,5,21)
  }
 });
 let filaments=[];
 run(3892,()=>{for(let k=0;k<85;k++){
 let x=pick([rnd(-9.1,-4.87),rnd(.52,6.73)]),z=fallZ(x)+rnd(.337,1.24),y=rnd(.68,9.07);
 let w=rnd(.42,1.81);crag(x,y,z,w,rnd(.97,3.31),w*.76,0x4b4a36,25,33);
 plant(x,y+.07,z+.71*w,rnd(.42,1.16),11,k%3);
 }});
 for(let k=0;k<31;k++){
 let x=-5.24+5.53*k/30+rnd(-.12,.097),w=rnd(.101,.746),v0=rnd(1.63,3.28),tint=k%4?0xa4bbb5:0x5d8f85;
 let pt=(u,v)=>{
 let a=x+w*(u-.5),b=1-v,dx=a+.169*sin(7*b+x)*b+(.96*b*b)*(u-.5)+b*.156*fbn(9.12*a,b*26.28);
 let y=ledge(a)+.16-b*b*(ledge(a)+.89)+.053*fbn(u*9,v*8);
 let z=fallZ(a)-.27+b*v0+.137*fbn(u*19,b*9)+.186*sin(u*24.+b*4)*b+.32*b*b*fbn(9*a,b*18);
 return [dx,y,z,u,v]};
 grid(offline?37:18,offline?94:42,pt,tone(tint),12);
 for(let j=0;j<9;j++){
 let u=rnd(.043,.93),old=pt(u,1).slice(0,3),r=rnd(.0017,.0099);
 filaments.push([Array.from({length:16},(_,a)=>{let q=pt(u,1-a/15);return [q[0],q[1],q[2]+.039+.137*a/15]}),r,0xd7e7da])
 }
 for(let j=0;j<58;j++){
 let a=rnd(0,TAU),r=rnd(.01,1.09),d=rnd(.002,.021),X=x+cos(a)*r,Z=fallZ(x)+v0+sin(a)*r;
 let Y=-.317+.91*(1-r)*rnd(.1,1.3),glint=tone(0xbdd1bc);if(offline||j%4===0)ball(X,Y,Z,d*.8,d*1.16,d,glint,18)
 }}
 fibres(filaments,18,4);
 run(62379,()=>{
 for(let k=0;k<(offline?5631:779);k++){
 let x=rnd(-5.14,.291),z=fallZ(x)+rnd(1.01,2.31),y=rnd(.063,6.81),r=rnd(.0023,.0161),q=(1.-y/7);
 ball(x+q*rnd(-.69,.51),y-.24,z+.4*q,r,r*rnd(1.3,3.2),r,tone(0xacb9a8),31)
 }
 });
 for(let j=0;j<20;j++){
 let x=pick([rnd(-7.9,-5.3),rnd(.54,4.9)]),b=rnd(2.12,8.4),z=fallZ(x)+.55;
 for(let k=0;k<18;k++){
 let Y=mix(b,10.1,k/18),xx=x+.083*sin(Y+x);
 rod([xx,Y,z],[x+.083*sin(Y+.7+x),Y+.672,z],.0088,0x2f3b22);
 if(k%2===0)plant(xx,Y,z,rnd(.154,.48),5,1)
 }}
 for(let j=0;j<66;j++){
 let z=rnd(-5.65,3.68),x=pick([-1,1])*rnd(2.907,4.78),y=rnd(-.36,1.48);
 crag(x,y-.76,z,rnd(.61,1.36),rnd(.631,1.34),1.006,0x36362a,25,17);
 plant(x,y+.1,z,rnd(.64,1.748),14,j%3)
 }
 for(let j=0;j<8;j++)for(let k=-1;k<=1;k++){
 let x=.819*k+.148*sin(j*.7)+rnd(-.23,.29),z=1.29-j*.834+rnd(-.321,.22);
 crag(x,-.361,z,rnd(.235,.597),rnd(.181,.404),rnd(.24,.516),tone(0x595348),25,42)
 }
 for(let k=0;k<17;k++){
 let x=rnd(-.91,.96),z=rnd(-9.03,-5.9),r=rnd(.18,.81);
 crag(x,-.584,z,r,rnd(.181,.66),r*1.33,0x414438,25,12)
 }
 for(let k=0;k<38;k++){
 let x=pick([-1,1])*rnd(1.37,4.62),z=rnd(-6.63,.13);
 plant(x,.032,z,rnd(.36,.93),13,k%3);
 if(k%3===0)for(let j=0;j<8;j++){
 let a=2.4*j;
 place('leafB',x+.021*sin(a),.253+.051*j,z+.031*cos(a),.19,.242,.214,j<5?0xbe2810:0xeb8213,21,-1.09,a)
 }
 }
 for(let k=0;k<5;k++){
 let X=[-3.41,-3.47,4.93,5.41,-1.49][k],Y=[6.31,5.145,5.871,5.58,7.4][k],Z=[5.1,2.3,5.61,3.11,1.3][k];
 plant(X,Y,Z,2.571,17,k%3)
 }
 run(842619,()=>{
 crag(-.783,-.388,-.421,.518,.443,.493,0x554b38,25,49);
 crag(-1.331,-.481,-4.786,.59,.352,.578,0x38392e,25,39);
 for(let k=0;k<318;k++){
 let x=rnd(-4.19,4.77),z=rnd(-5.14,1.8),r=rnd(.026,.264),y=-.516+.083*fbn(x,z);
 crag(x,y,z,r*1.36,r*.77,r,pick([0x574d3b,0x39352b,0x302f2a,0x363d29]),25,13)
 }
 for(let j=0;j<51;j++){
 let x=pick([-1,1])*rnd(1.02,2.73),z=rnd(-5.88,1.427),y=rnd(-.279,-.186),r=rnd(.13,.573);
 crag(x,y-.16,z,r,.206,r*.72,0x555045,25,21);
 plant(x,y+.093,z,rnd(.196,.524),11,j%3);
 for(let l=0;l<9;l++){
 let a=2.4*l+j,b=rnd(.184,.616),c=pick([0x19481b,0x205222,0x285028,0x578632]);
 let path=Array.from({length:14},(_,i)=>{let t=i/13;return [x+b*t*cos(a),y+.093+b*(1.38*t-.914*t*t),z+b*t*sin(a)]});
 strand(path,.0027,c,4,4,14);
 for(let u=3;u<14;u++)for(let m of [-1,1]){
 let size=.112*b*pow(sin(PI*(u-2)/12),.65);
 if(offline||u%2===1)place('leafB',...path[u],size*.698,size,size*1.32,c,4,-.39,PI/2-a+1.21*m,.283*m)
 }
 }
 }
 });
 actor(-.852,.029,-.421,-1.648,{hero:true,job:'bow',skin:0x97654b,color:0xb04b18,tilt:-.211,lean:-.177,sash:0x6f281b});
 crag(1.614,-.398,-1.847,.738,.446,.724,0x554939,25,39);
 actor(1.566,.031,-1.807,1.153,{hero:true,job:'prayer',color:0xdf7716,tilt:-.097,turn:.149,lean:-.137,sash:0x6e3421});
 actor(-1.319,-.164,-4.782,-.96,{skin:0x905f4d,job:'bow',lean:-.36,tilt:-.324,color:0x942716});
 for(let k=0;k<12;k++){
 let x=rnd(-1.57,1.44),y=rnd(.76,2.67),z=rnd(-4.61,-.67),a=rnd(0,TAU);
 let g=at(x,y,z,a,()=>{
 for(let m of [-1,1]){
 let wing=at(0,0,0,0,()=>{
 for(let h=0;h<2;h++){
 let wing=grid(11,16,(u,v)=>[m*v*(h?.047:.065),.011*sin(v*PI),.049*pow(sin(v*2.89),.639)*(u-.54)*1.153+(h?.033:-.023)*v],0x22758b,3);
 patch(wing,(a,k,u,v)=>{let c=rgb(0x0399ce,0x181825,S(.71,.94,v)+.21*sin(33*u+v*4));a.pigment.setXYZ(k,c.r,c.g,c.b)});
 let p=(u,v)=>[m*v*(h?.047:.065),.011*sin(v*PI)+.00017,.049*pow(sin(v*2.89),.639)*(u-.54)*1.153+(h?.033:-.023)*v];
 for(let j=0;j<6;j++){
 let a=.08+.16*j;
 strand([p(.52,.02),p(.51+(a-.51)*.66,.56),p(a,.94)],.000671,0x182034,3,4,7);
 egg(...p(a,.847),.00197,.00094,.00171,0xd7e1c2,3)
 }
 }
 egg(0,0,.002,.003,.004,.029,0x302326);
 rod([0,0,0],[m*.051,.004,-.043],.0012,0x121827,1)
 });acts.push(t=>wing.rotation.z=m*(.49+.96*sin(t*23+a)))}
 });
 acts.push(t=>g.position.set(x+.51*sin(t+a),y+.28*sin(t*1.87+a),z+.637*cos(t+a)))
 }
 stat.butterflies=12
}
