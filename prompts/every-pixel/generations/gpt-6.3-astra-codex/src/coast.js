function boatBreak(x,y,z,l,a,width,rx=0){
 // A hollow bow wave parts at the stem. Turbulent water trails behind the transom.
 const wake=at(x,y,z,a,()=>{
  for(let m of [-1,1]){
  grid(76,9,(u,v)=>{
   let run=.497-u*1.85,swash=(.01+.027*sin(PI*u)+.117*u*u)*(.91+.29*sin(31*u+x)+.21*sin(72*u+z));
   let flank=width*sqrt(max(0,1-pow(2*run,2)))+.086*pow(u,1.53);
   let r=max(flank,width*(1.-exp(-u*8.))+.236*pow(u,1.53));
   let fringe=r+swash*(v-.25)+u*.012*sin(19*u+v*3.71)+.0031*cos(61*u+v+z);
   return [run,.004+m*.0002,m*fringe]
  },0xd3f0e5,33)
  }
 },l);
 wake.userData.foam=true;
 acts.push(t=>{wake.position.x=x+t*rx*cos(a);wake.position.z=z-t*rx*sin(a)})
}
function cutter(x,y,z,l,a,c,fast=false){
 stat.boats++;
 let wid;let g=at(x,y,z,a,()=>{
 let beam=rnd(.107,.163),aft=rnd(-.21,-.06),f=rnd(.691,1.01);
 wid=beam;let hull=(u,v)=>{let t=u*2-1;return [t*.5,.054+t*t*.063-.124*sin(v*PI),cos(PI*v)*beam*pow(sin(u*PI),.73)]};
 grid(25,12,hull,pick([0x642c19,0x314448,0xe6daba,0xc27235]),1);
 for(let s of [0,1]){
 for(let j=0;j<18;j++)rod(hull(j/18,s),hull((j+1)/18,s),.006,0xd6ae74,1)
 }
 box(0,.048,0,.72,.015,beam*1.381,0x916d41,1);box(.121,.077,0,.18,.052,beam*1.05,0xcbb892,1);
 rod([aft,.051,0],[aft,f+.034,0],.0071,wood,1);
 if(!fast){
 if(ix===0){
  let pennant=sin(z*1.79)>.03?0xaa3614:0x173d52;
  grid(3,11,(u,v)=>[aft-.193*v,f+.014-.073*u*(1.-.84*v)-.031*v,.023*v*sin(11*v+x)],pennant,35);
  let dressing=sin(z*3.17);
  if(dressing>.216)for(let k=0;k<5;k++){
   let t=.109*k-.232;
   rod([t,.063,-beam*.774],[t,.119,-beam*.774],.0029,wood);
   if(k>0)rod([t,.119,-beam*.774],[t-.109,.119,-beam*.774],.0027,linen)
  }
 }
 for(let k of [-1,1]){
 rope([.483*k,.113,0],[aft,f,0],.006,.0019,linen,1,8);
 let b=.46*k-aft,lo=.13+rnd(0,.11),sail=k>0?c:(ix===2&&x<0?0xe39851:0xe8d9b9);
 let sailPt=(u,v)=>{let t=u*(1-v),x=aft+b*t;return [x,lo+v*(f-lo-.012)+.036*t-.029*sin(u*PI)*(1-v), .049*sin(PI*v)*sin(PI*u*.701)+.089*sin(PI*u)*(1-v)+.102*t+.0031*sin(67*v+u*5)*sin(u*PI)]};
 let linenPanel=grid(19,32,sailPt,sail,19);
 if(ix===0&&sin(x*1.57+z)>.31){
 let c=C(cos(z*4.)>.17?0x214e5c:0xae381c);
 patch(linenPanel,(a,j,u,v)=>{if(v>.212&&v<.274||v>.299&&v<.324)a.pigment.setXYZ(j,c.r,c.g,c.b)})
 }
 for(let j=0;j<6;j++)bend(Array.from({length:9},(_,k)=>sailPt(k/8,j/6)),.00138,0xb8a789,19,4);
 for(let j=0;j<4;j++){
 let t=j*.14-.25;box(t,.069,beam*.49*k,.096,.059,.026,0x60321b,1);box(t,.081,beam*.512*k,.079,.023,.031,0x222121,14)
 }
 rope([0,.093,k*beam],[aft,f*.85,0],.004,.00146,0xc2b492,1,9)
 }
 }else{
 box(-.124,.093,0,.33,.111,.162,0xd5cbb2,1);box(-.124,.129,0,.336,.034,.17,0x16454c,14)
 }
 if(!fast&&ix===2||ix===0&&l>4.46){
  run(floor(19723+l*572),()=>{
    let s=1/l;
    actor(-.267,.038,-beam*.422,rnd(-2.9,-.9),{scale:s*.8,job:'watch',tilt:rnd(-.28,.114),lean:-.214,color:pick([0xe2caa4,0x6c3015,0x325264]),woman:false});
    rope([-.327,.164,-beam*.619],[aft,f*.54,0],.032,.00128,0x926142,1,9);
    rod([-.416,.083,-beam*.377],[-.326,.262,-beam*.324],.008,0x6c3617)
   })
 }
 },l);
 if(ix!==5)boatBreak(x,y,z,l,a,wid,.146);
 acts.push(t=>{g.position.set(x+t*.146*cos(a),y+.039*sin(t*1.78+z),z-t*.146*sin(a));g.rotation.z=.029*sin(1.94*t+x);g.rotation.x=.079*sin(1.71*t+z)})
}
function beacon(x,y,z,scale=1){
 stat.buildings++;
 fixed(x,y,z,.13,()=>{
 let stone=0xdfcab4;
 place('d',0,.25,0,2.31,1.035,2.31,0x65584e,2);
 lathe(0,0,0,[[.68,1.58],[1.03,1.52],[1.35,1.42],[4.88,1.174],[7.2,.973],[7.52,1.01],[7.61,1.23],[7.832,1.34]],stone,2,1,0,43);
 for(let k=0;k<2;k++)lathe(0,0,0,[[2.22+k*3,1.405-.209*k],[3.37+3*k,1.323-.209*k]],0x86402e,2,1,0,43);
 place('d',0,7.89,0,1.402,.214,1.402,0x303132,1);
 place('d',0,8.61,0,.611,1.24,.611,0xff9b35,11);
 for(let j=0;j<15;j++){
 let a=TAU*j/15;
 rod([.87*sin(a),7.98,.87*cos(a)],[.87*sin(a),9.3,.87*cos(a)],.026,0x2a2521,3);
 rod([.691*sin(a),7.99,.691*cos(a)],[.691*sin(a+.41),9.23,.691*cos(a+.41)],.012,0x9c7857,3)
 }
 place('d',0,9.33,0,1.063,.186,1.063,dark,1);
 place('r',0,9.824,0,1.121,.95,1.121,0x557363,3);
 rod([0,10,0],[0,11.28,0],.031,dark);
 for(let j=0;j<21;j++){
 let a=j*TAU/21,b=a+TAU/21;
 rod([1.33*sin(a),7.96,1.33*cos(a)],[1.33*sin(a),8.58,1.33*cos(a)],.023,0x312628);
 rod([1.33*sin(a),8.58,1.33*cos(a)],[1.33*sin(b),8.58,1.33*cos(b)],.031,dark);
 if(j%2===0)rod([.821*sin(a),7.98,.821*cos(a)],[.821*sin(a),9.37,.821*cos(a)],.043,dark);
 }
 for(let j=0;j<3;j++){
 let y=j*1.81+2.13,z=1.401-.142*j;
 box(.061,y,z,.378,.817,.167,0x152024,1,.072);
 box(.061,y,z+.097,.347,.756,.061,0x141d21,0,.072);
 box(.061,y-.416,z,.537,.095,.389,0x7f6145,2);
 for(let h of [-1,1])box(.061+.19*h,y,z+.055,.051,.889,.156,0xcfb18b,2,.072);
 for(let h of [-1,1])box(.061,y+h*.189,z+.132,.372,.026,.042,0x856344,1);
 bend(Array.from({length:15},(_,n)=>[.061+.186*cos(n*PI/14),y+.34+.19*sin(n*PI/14),z+.067]),.064,0xdbc8ac,2)
 }
 for(let h of [1.113,7.61,7.75,9.26]){
 let r=h===1.113?1.52:h===7.61?1.227:h===7.75?1.352:1.114;
 place('o',0,h,0,r,r,.83,0x483924,1,PI/2);
 }
 egg(0,10.32,0,.099,.187,.096,0x866034,3);
 rod([-.396,10.94,0],[.591,10.94,0],.027,dark,3);
 },scale)
}
function coast(){
 meadow();heights(0);
 const sea=-13.4;
 for(let j=0;j<10;j++)for(let k=0;k<10;k++){
 let x=-8.36-k*5.46+j*.11+1.21*sin(j*.735),z=-29.7-j*5.06+rnd(-.63,.63),d=rnd(3.51,4.986),w=rnd(4.06,5.328);
 let y=sea-3.4+1.32*k+.522*j+rnd(-1.42,1.12);
 if(k===0&&j<2)continue;
 townHouse(x,y,z,w,d,rnd(4.72,9.74),rnd(-.34,.17),j<7&&k<4?1:0);
 if(k<7)crag(x,y-4.6,z,4.91,6.116,4.1,tone(0x796050),16,12);
 if(k<5)copse(x+2.83,y+1.91,z+1.74,rnd(3.31,8.35),true)
 }
 for(let j=0;j<28;j++){
 let t=j/27,x=-23+27.8*t,z=-24-14.6*t*t;
 crag(x,sea-1.31,z,rnd(1.75,3.7),rnd(2,4.03),rnd(1.65,3.62),tone(0x5c4e43),16,22);
 if(j>11)box(x,sea+.58,z,1.79,1.54,2.15,0xa08a71,2,0,.83)
 }
 beacon(4.51,sea+1.85,-38.06,.773);
 run(816,()=>{
 for(let k=0;k<53;k++){let a=rnd(0,TAU),r=rnd(1.3,4.8),size=rnd(.52,1.44);
 crag(4.51+cos(a)*r,sea+2.01-.52*r,-38.06+sin(a)*r,size,size*.91,size,tone(0x615748),16,24)}
 for(let j=0;j<13;j++){box(2.94-.267*j,sea+2.34-.147*j,-37.91+j*.31,1.86,.427,.752,0x826957,2,0,-.671)}
 });
 for(let j=0;j<24;j++){
 let d=rnd(-88,-29),x=13.1+(-d-28)*.32+rnd(.085,6);
 let ht=rnd(2.26,8.2);
 crag(x,sea-1.16,d,rnd(2.2,6.94),ht,rnd(3.54,7.2),tone(0x6c5f4e),16,53);
 }
 run(8921,()=>{
 let flotilla=[[9.61,-45,4.07,.27],[15.18,-54.87,4.69,-.768],[19.02,-72.01,6.13,.38],[4.51,-69,3.72,-1.211],[2.17,-53.2,5.11,1.206],[10.54,-33.14,3.84,-.489],[11.13,-49.2,3.31,.816],[8.48,-78.51,5.7,-.87],[-2.23,-58,3.82,.97],[6.27,-43.6,2.04,-.351],[-1.8,-46.33,3.61,-.21],[12.79,-82,3.11,.87],[8.83,-59.43,2.27,.57],[17.89,-92.56,5.57,.96],[7.81,-93.47,4.17,-1.37],[23.71,-88.26,4.29,.74]];
 for(let [x,z,l,a] of flotilla)cutter(x,sea,z,l,a,pick([0xe9dbbf,0xcc5020,0xfaecd4,0xd3c099]),l<3.6)
 });
 for(let j=0;j<22;j++){let x=rnd(-6.51,18.7),z=rnd(-79,-26);
 if(x<0&&z<-31||hypot(x-4,z+38)<5.8)continue;
 rnd();rnd();rnd();let fast=rnd()<.27;for(let j=0;j<(fast?4:6);j++)rnd()
 }
 flock(14);
 run(1937,()=>{
 for(let j=0;j<3261;j++){
 let x=rnd(-1.73,1.94),z=rnd(.015,1.08),r=rnd(.027,.18);
 let h=rnd(.106,.363)*(.89+.68*fbn(x*1.37,3.6*z)+.25*cos(x*6.9));
 let c=pick([0x576a26,0x677623,0x899c39,0x6f632d,0xd5a855]);
 let p=(u,v)=>[x-r*v*v+.0048*(u-.5)*2*(1-v),.049*sin(x*3.1+z)-.036+v*h,z-.037*v+.0018*cos(u*3.1)];
 grid(1,5,p,c,8)
 }
 });
 let kid=actor(-.412,-.041,-.199,-.352,{kid:true,hero:true,skin:0xd58a60});
 let line=grid(1,39,(u,v)=>[u,v,0],0xffdfa2,5);line.userData.live=true;line.frustumCulled=false;
 acts.push((q,t,x,y,z)=>{
 let [arm,local]=kid.userData.grip;
 let p=arm.localToWorld(V(...local).add(V(0,.056,-.044))),panel=worlds[0].panel;
 let end=panel.localToWorld(V(0,-.386,.54)),data=line.geometry.attributes;
 for(let j=0;j<data.position.count;j++){
 let v=data.uv.getY(j),a=p.clone().lerp(end,v);a.y-=(.167+.059*cos(q*4.62))*sin(v*PI);a.x+=.0063*(j%2-.5)-.086*sin(v*PI);
 data.position.setXYZ(j,...a.toArray())
 }data.position.needsUpdate=true;line.geometry.computeVertexNormals()
 });
}
