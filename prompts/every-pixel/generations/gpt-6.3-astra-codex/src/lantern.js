function paper(x,y,z,r,c=0xd9320f,dangle=true){
 stat.lanterns=(stat.lanterns||0)+1;
 let g=at(x,y,z,0,()=>{
 let round=(ix===1?1.013:1.21)*(dangle?1+.127*sin(x*1.671+z*2.851):1);
 if(!geom.has('lamp'))surf('lamp',26,37,(u,v)=>{
 let a=TAU*u,p=(v-.5)*2.38,r=cos(p)*(.986+.014*cos(v*PI*36));return [r*sin(a),sin(p)*1.166,r*cos(a)]});
 place('lamp',0,0,0,1,round,1,c,11);
 for(let j of [-1,1]){
 let b=j*1.071*round;
 place('d',0,b,0,.456,.166,.456,0x4f2114,1);
 place('d',0,b+j*.091,0,.42,.024,.42,0xb67a34,3);
 }
 for(let k=-6;k<=6;k+=2){let b=k*.158;
 place('o',0,1.16*round*sin(b),0,cos(b),cos(b),.42,0x7d3818,5,PI*.5)}
 if(dangle){
 rod([0,1.026*round,0],[0,1.681,0],.019,0x473024);
 for(let m=-1;m<=1;m++)rod([0,-1.06*round,0],[m*.062,-1.93,.03*m],.035,0xad421c,5,'t');
 }
 },r);
 if(dangle){let phase=rnd(0,TAU);acts.push(t=>{g.rotation.z=.106*sin(t*2+phase);g.position.x=x+1.681*r*sin(g.rotation.z);g.position.y=y+1.681*r*(1.-cos(g.rotation.z))})}
 return g
}
function lanternDistrict(){
 heights(1);
 for(let j=0;j<7;j++)for(let m of [-1,1])townHouse(m*(5.2+rnd(-.194,.126)),0,3.2-j*5.5,rnd(5.01,5.43),4.31,rnd(5.84,9.43),-PI*.5*m,j<4?1:0);
 for(let k=0;k<4;k++)townHouse(-4.81+k*3.33,-.15,-31,4.63,4.4,rnd(9.44,17.62),0);
 for(let j=-10;j<53;j++)for(let k=-5;k<=5;k++){
 let t=k*.694+(j%2)*.347,z=.514*(-j);
 box(t,-.113+rnd(-.007,.006),z,rnd(.667,.691),.238,rnd(.494,.512),tone(pick([0x785040,0x664838,0x815043,0x9c6652])),25,0,rnd(-.016,.016))
 }
 box(0,-.184,-12.3,7.6,.28,39,0x3e3131,16);
 for(let k=0;k<13;k++){
 let z=3.8-2.46*k,y=rnd(4.17,6.3);
 rope([-3.5,y,z],[3.5,y,z],.774,.011,wood);
 for(let j=-4;j<=4;j++){
 let x=.704*j;let r=rnd(.187,.309);
 paper(x,y-.774*cos(PI*x/7)-1.681*r,z,r,pick([0xbc1209,0xce2809,0xf15c21,0xd52c07]))
 }}
 for(let k=0;k<4;k++)for(let m of [-1,1]){
 let x=m*2.343,z=.61-k*4.44;
 for(let y of [.18,.67,.816])box(x,y,z,.824,.076,3.49,0x60321e,1);
 for(let j of [-1,1])rod([x,.014,z+1.67*j],[x,3.69,z+1.67*j],.041,wood);
 grid(33,15,(u,v)=>[x+m*(.691-1.42*v),3.31-.46*v-.186*sin(v*PI)-.086*sin(u*PI)+.016*cos(76*u),z+(u-.5)*4.48],pick([0xa2311a,0x8d1b14,0x611613]),5);
 for(let j=0;j<7;j++){
 let h=rnd(.187,.437),r=rnd(.104,.182);
 lathe(x+rnd(-.22,.2),.86,z+j*.438-1.33,[[0,r*.57],[h*.24,r*.87],[h*.68,r],[h*.84,r*.56],[h,r*.69]],pick([0x356259,0x7c341c,0x92533b,0x507376]),3,1,.019,19)
 }
 rod([x,3.165,z-2.23],[x,3.165,z+2.23],.029,0x642712);
 for(let j=0;j<5;j++){
 let Z=z+j*.68-1.39,Y=2.496+rnd(-.191,.12);
 rod([x,3.165,Z],[x,Y+1.67*.242,Z],.0089,0x512722);
 paper(x,Y,Z,.242,pick([0xd52612,0xf15726,0xb6170e]));
 }
 }
 actor(-.817,0,-.031,-1.48,{hero:true,woman:true,job:'lamp',color:0x2c8590,turn:-.357,tilt:-.243,lean:-.047});
 actor(1.164,0,-.89,1.43,{hero:true,job:'bow',color:0x624464,tilt:-.254});
 actor(-.934,0,-2.69,-.719,{hero:true,woman:true,job:'fan',tilt:.29,turn:.24,color:0x1b5ea8});
 actor(1.099,0,-3.651,-.253,{woman:true,walk:.457,job:'rest',color:0x176e98});
 for(let j=0;j<11;j++)actor(pick([-1,1])*rnd(.68,1.51),.002,-6.13-j*.872,rnd(-.54,.53),{walk:j%3?.56:0,woman:j%2===0,job:j%3?'rest':'lamp'});
 run(553871,()=>{
 for(let m of [-1,1])for(let j=0;j<5;j++){
 let x=m*1.988,z=1.44-j*3.91;
 for(let k=0;k<8;k++){
  let Z=z+(k%4)*.247,X=x+m*.193*floor(k/4),r=rnd(.076,.111);
  lathe(X,.843,Z,[[0,r*.62],[r*.42,r],[r*.731,r*.927],[r*.86,r],[r*.89,r*.87],[r*.473,r*.61],[r*.316,0]],tone(pick([0x613138,0x426256,0xad903c,0x602d24])),3,1,.023,28);
  if(k%2)for(let n=0;n<15;n++){
   let X1=X+rnd(-.05,.06),Z1=Z+rnd(-.05,.06),Y=.83+r+rnd(-.016,.013);
   egg(X1,Y,Z1,.017,.01,.023,tone(pick([0xa84926,0x7f270d,0xd29131])),2,0,n*2.49)
  }
 }
 for(let k=0;k<6;k++){
  let t=z-k*.489;
  let y=rnd(2.51,2.72);
  rod([x,2.909,t],[x,y,t],.0068,0x674336);
  rod([x,2.909,t],[m*2.343,3.165,t],.014,0x81421e);
  egg(x,y,t,.018,.026,.018,0xbd7f28,3);
  for(let j=0;j<6;j++){
   let a=j*.173-.467;
   rod([x,y,t],[x+.081*m,y-.148,t+a*.1],.0047,0xb78347);
   for(let k=0;k<5;k++)rod([x+.06*m,y-.148,t+a*.1],[x+.111*m,y-rnd(.268,.406),t+a*.124+k*.002],.0024,0xb03619,5)
  }
 }
 for(let k=0;k<3;k++){
  let X=x+.253*m,Z=z-.44*k;
  box(X,.478,Z,.611,.451,.386,tone(0x6f3a1a),1);
  for(let n=0;n<4;n++)box(X-.293*m,.341+n*.094,Z,.086,.081,.393,tone(0x583219),1)
 }
 }
 });
 for(let k=0;k<37;k++){
 let x=rnd(-2.61,2.61),y=rnd(-.1,4.2),z=rnd(-8.4,.73),r=rnd(.001,.009);
 let b=at(x,y,z,0,()=>ball(0,0,0,r,r*1.32,r,0xff9421,11));acts.push(t=>b.position.set(x+.17*sin(t*1.32+z),y+.21*t,z+.24*cos(y+t)))}
}
