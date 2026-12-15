function sandHeight(x,z){
 let d=Math.hypot(x,z),r=(z+18)*.132+x*.083+1.16*sin(.18*x+.21*z)+1.41*fbn(x*.054,z*.082);
 let ridge=pow(max(.0001,.5+.5*sin(r)),.65)+.115*sin(2*r-.931);
 let wave=.48+1.1*fbn(.039*x,.043*z)+sin(x*.128-z*.071)*.36;
 return S(3.62,17.86,d)*(.031*d+(.71+3.75*S(7,33,d))*ridge+wave-.924)
}
function dromedary(x,y,z,angle,size,close=false,pace=.376){
 stat.camels=(stat.camels||0)+1;
 let c=tone(pick([0x915431,0xb17b47,0x9f6e50,0x834825])),f=tone(c,.47),tack=pick([0x813218,0x263448,0x671c0d,0xd39a4b]),ph=rnd(0,TAU);
 let g=at(x,y,z,angle,()=>{
 // Hump and flanks share one loft.
 grid(43,54,(u,v)=>{
 let a=u*TAU,t=2*v-1,b=sin(PI*v)**.417;
 let y=1.413+b*.482*cos(a)+.451*exp(-((t-.19)**2)*8.4)*pow(max(0,cos(a)),2.18);
 return [sin(a)*.352*b,y,t*.927]},c,5);
 if(close||z>-21)run(9412+stat.camels,()=>{
 let fur=[];
 function tuft(p,r,l){
 let a=rnd(0,TAU),x=r*sin(a),z=r*cos(a);
 fur.push([[p,[p[0]+x*.51,p[1]-l*.29,p[2]+z*.51],[p[0]+x,p[1]-l,p[2]+z]],rnd(.0009,.0023),tone(c,rnd(.46,1.4))])
 }
 for(let k=0;k<921;k++){
 let a=rnd(.03,6.25),t=rnd(-.893,.884),b=sin(PI*.5*(t+1))**.417;
 let y=1.413+b*.481*cos(a)+.451*exp(-((t-.19)**2)*8.4)*pow(max(0,cos(a)),2.18);
 tuft([sin(a)*.351*b,y,t*.927],rnd(.004,.041),rnd(.018,.071))
 }
 fibres(fur,5,3)
 });
 let neck=at(0,1.33,-.684,0,()=>{
 sweep([[0,.15,.111],[0,.007,-.003],[0,.015,-.21],[0,.189,-.406],[0,.481,-.534],[0,.819,-.613],[0,1.007,-.713]],[.257,.243,.196,.164,.133,.113,.1],c,5,24,31);
 egg(0,1.049,-.753,.129,.152,.187,c,5,-.127);
 if(close||z>-22)run(6128+stat.camels,()=>{
 let fibres0=[];
 for(let k=0;k<415;k++){
 let a=rnd(0,TAU),r=rnd(.008,.106),p=[r*cos(a),1.174-.041*r/.106,-.75+r*sin(a)],l=rnd(.051,.117);
 fibres0.push([[p,[p[0]+.009,p[1]+l*.48,p[2]+.006],[p[0]+rnd(-.023,.027),p[1]+l*.56,p[2]-.051]],rnd(.0012,.0024),tone(f,rnd(.63,1.87))])
 }
 for(let k=0;k<847;k++){
 let v=rnd(.023,.77),a=rnd(0,TAU),rad=.171-.088*v,X=sin(a)*rad,Y=.152+v,Z=-.41-.34*sqrt(v)+rad*cos(a),len=rnd(.017,.081);
 fibres0.push([[[X,Y,Z],[X*1.01,Y-.44*len,Z-.01],[X*1.024,Y-len,Z+rnd(-.021,.014)]],.0021,tone(c,rnd(.61,1.19))])
 }
 fibres(fibres0,5,3)
 });
 sweep([[0,1.057,-.795],[0,1.048,-.934],[0,.982,-1.054],[0,.965,-1.181]],[.116,.106,.079,.066],c,5,24,18);
 egg(0,.941,-1.167,.085,.062,.083,f,5);egg(0,.914,-1.076,.071,.058,.137,c,5);
 for(let j of [-1,1]){
 egg(.081*j,1.191,-.691,.033,.103,.041,c,5,.475,.17,-.211*j);
 egg(.113*j,1.083,-.868,.019,.014,.021,0x180f0f,6);
 egg(.117*j,1.108,-.857,.021,.017,.054,f,5);
 egg(.056*j,.98,-1.192,.017,.011,.034,0x29190e);
 bend([[.086*j,.933,-1.137],[.089*j,1.048,-1.112],[.01*j,1.07,-1.106]],.014,tack,5,6);
 bend([[.081*j,.93,-1.139],[.119*j,1.019,-.961],[.125*j,1.081,-.714],[.081*j,1.199,-.688]],.011,tack,5);
 rope([.082*j,.94,-1.133],[.19*j,.264,.634],.369,.008,wood,1,17)
 }
 });acts.push(q=>{neck.rotation.x=.113*sin(q*2.61+ph)+.156*cos(2.73*ph);neck.rotation.y=.227*sin(.81*q+ph)+.168*cos(ph*1.71)});
 for(let m of [-1,1])for(let j of [-1,1]){
 let low,leg=at(.192*j,1.389,.55*m,0,()=>{
 sweep([[0,.134,0],[0,-.061,0],[0,-.27,.061*m],[0,-.483,.097*m],[0,-.672,.033*m]],[.159,.148,.106,.082,.073],c,5,13,14);
 let lower=at(0,-.648,.034*m,0,()=>{
 sweep([[0,.02,0],[0,-.076,.017],[0,-.416,.028],[0,-.566,.006],[0,-.661,-.031]],[.069,.076,.046,.061,.052],c,5,12,8);
 egg(0,-.684,-.065,.086,.064,.148,f,1);
 });low=lower
 });
 acts.push(q=>{
  let a=q*3.11+ph+(m===1?.731:0)+(j===1?PI:0),swing=.236*sin(a);
  let u=cos(angle),v=sin(angle),z0=m*.55-sin(swing)*.963;
  let X=x-q*pace*v,Z=z-q*pace*u;
  let slope=(sandHeight(X+size*(u*.192*j+v*z0),Z+size*(u*z0-v*.192*j))-sandHeight(X,Z))/size;
  let flex=max(0,-cos(a))**2;
  leg.rotation.x=swing;low.rotation.x=-.323*flex+.033;
  leg.position.y=1.377+slope-.03*abs(cos(a))-.033*abs(sin(a))+.093*flex;
 })
 }
 for(let j of [-1,1]){
 let rug=grid(27,33,(u,v)=>{
 let d=(v-.5)*1.04;
 return [j*(.124+.29*sin(u*1.54)+.011*cos(34*v)),2.183-u*.824-.19*abs(d),d+.091]},tack,5);
 blacken(rug,(u,v)=>.56+.72*abs(cos(33*u+sin(v*61))));
 egg(j*.397,1.575,.119,.207,.311,.398,pick([0x715234,0x49275f,0x464172,0x172f59,0x693127]),5);
 for(let k=0;k<5;k++){let b=k*.121-.136;
 bend([[j*.192,2.074,b],[j*.522,1.842,b],[j*.587,1.573,b],[j*.451,1.287,b]],.014,k%2?0xc19a65:tack,5)}
 if(close)for(let k=0;k<39;k++){
 let z=k*.027-.47;
 strand([[.407*j,1.364,z],[.422*j,1.218,z],[.426*j,1.14+rnd(-.071,.036),z+.043]],.008,k%2?gold:tack,5)
 }}
 strand([[0,1.574,.816],[0,1.138,1.006],[-.12,.769,1.026]],.026,f,13,7,19)
 },size);
 acts.push(q=>{let a=x-q*pace*sin(angle),b=z-q*pace*cos(angle);g.position.set(a,sandHeight(a,b)+y+.021*abs(cos(q*3.71+ph)),b)})
}
function sahara(){
 heights(4);
 let d=grid(347,336,(u,v)=>{let x=(u-.5)*202,z=58-v*191;return [x,sandHeight(x,z),z]},0xd89d59,15);
 blacken(d,(u,v)=>.79+.37*sin(v*17+sin(u*22))**2);
 for(let k=0;k<17;k++){
 let x=-5.62-.59*k+3.72*sin(k*.511),z=-3.79-3.46*k;
 dromedary(x+.266*sin(k),-.015,z,-2.91-.357*cos(.466*k)+.19*sin(k*1.983),rnd(.876,1.06),false,.512)
 }
 dromedary(-3.85,-.015,-.711,-.54,.94,true,.067);
 dromedary(4.11,-.015,-2.331,.361,1.039,true,.106);
 // Cloth shelters on the sheltered face of the dune and travellers' baggage.
 for(let k=0;k<6;k++){
  let x=3.72+k*.89,z=-7.65-4.41*k,y=sandHeight(x,z),w=rnd(2.61,3.33);
  let dye=pick([0x142496,0x1f2687,0x232686]);if(k>0)dye=[0x765035,0x441929,0x3a3146,0xa47042,0x952a12][k-1];
  grid(34,23,(u,v)=>[x+(u-.5)*2*w,y+2.74-1.41*abs(u*2.-1.)-.31*sin(PI*v)+.036*sin(v*27),z+(v-.5)*3.71],dye,5);
  for(let j of [-1,1]){rod([x,y-.28,z+1.86*j],[x,y+2.84,z+1.86*j],.041,wood);
  for(let m of [-1,1]){rod([x+w*m,y-.6,z+1.86*j],[x+w*m,y+1.42,z+1.86*j],.032,wood);rope([x,y+2.74,z+1.86*j],[x+w*1.46*m,y-.31,z+2.61*j],.037,.009,wood)}}
 }
 for(let j=0;j<6;j++){
 let x=(j%2?-2.17:2.712)+.19*sin(j*2),z=1.28-floor(j/2)*3.94+.13*cos(j*3.67),clr=pick([0x142b91,0x242784,0x171688]);
 if(j>1)clr=[0x242452,0x26317b,0x233588,0x522336,0x54251d,0x5e251d][j];
 let rug=grid(142,174,(u,v)=>{let X=x+2.34*(u-.5),Z=z+2.97*(v-.5);return [X,sandHeight(X,Z)+.058+.017*sin(v*21+u*18)+.004*cos(88*u),Z]},clr,5);
 patch(rug,(a,k,u,v)=>{let ax=abs((v*(8+j%4)%1)-.5),ay=abs((u*(5+j%5)%1)-.5),r=(j%3===2?max(ay,ax)*1.55:ax+ay);
 let e=min(u,v,1-u,1-v);let c=C(e<.019||e>.051&&e<.065||abs(r-.27)<.051||abs(r-.82)<.034?[0x945d31,0xd6a470,0xc68132,0xc58943,0xb47738,0xc28b5a][j]:e<.059||r<.113?(j%2?0x762715:0x602923):clr);
 if(e>.064&&e<.129&&abs(sin((u+v)*161.))>.81)c=C(0xa47d53);
 a.pigment.setXYZ(k,c.r,c.g,c.b)});
 for(let m of [-1,1])for(let k=0;k<83;k++){
 let X=x+2.34*(k/82-.5),Z=z+1.48*m,Y=sandHeight(X,Z)+.053;
 rod([X,Y,Z],[X+.046,Y-.017,Z+m*rnd(.081,.192)],.0067,0xdfb475,5)
 }
 if(j!==2)for(let k=0;k<2+(j*3+1)%4;k++){
 let a=x+((k%3)-1)*.49+rnd(-.02,.04),b=z+rnd(-.41,.41)+.647*(floor(k/3)-.46),r=rnd(.098,.221);
 lathe(a,sandHeight(a,b)+.056,b,[[0,r*.67],[r*.29,r],[r*1.47,r*.997],[1.87*r,.41*r],[2.18*r,.36*r],[2.22*r,.511*r]],tone(k%3===1?0x411917:0x934f37),2,1,.014,27);
 for(let s of [-1,1])bend([[a+s*r*.41,sandHeight(a,b)+r*2,b],[a+s*r*1.23,sandHeight(a,b)+r*1.69,b],[a+s*r*.9,sandHeight(a,b)+r*1.31,b]],.013,0x73391d,2,7)
 }}
 run(28761,()=>{
 for(let j=0;j<5;j++){
  let x=4.06+j*.972,z=-8.71-4.33*j,y=sandHeight(x,z);
  for(let m of [-1,1]){
   let c=pick([0x4c3620,0x43281f,0x563928]);
   grid(24,22,(u,v)=>[x+2.53*m+.061*cos(u*37+v),y+1.39*v-.27-.137*sin(u*PI)+.031*sin(u*13),z+(u-.5)*3.38],c,5)
  }
  for(let k=0;k<8;k++){
   let X=x+rnd(-1.98,1.27),Z=z+rnd(-1.18,1.489),Y=sandHeight(X,Z);
   lathe(X,Y,Z,[[0,.26],[.21,.298],[.544,.302],[.721,.212],[.754,.051],[.802,.114]],tone(0xa18052),5,1,.132,21);
   place("o",X,Y+.752,Z,.107,.108,.114,0x6a421d,1,PI*.5)
  }
 }
 for(let j=0;j<36;j++){
  let x=-2.31+.328*sin(j*.19)+.286*(j%2),z=1.97-.424*j;
  let Y=sandHeight(x,z);
  for(let m of [-1,1])egg(x+m*.048,Y+.0041,z,.041,.009,.114,tone(0xb4743f),15,-.031,0,.01);
 }
 });
 actor(-.934,0,-.34,-.491,{hero:true,job:'staff',color:0x112578,lean:-.034,turn:-.416});
 actor(1.964,0,-1.644,1.418,{hero:true,job:'watch',color:0xc99549,tilt:-.149});
 actor(-1.221,0,-2.59,.573,{job:'rest',color:0xb1885a});
 for(let i=0;i<6;i++){
 let x=-4.29-i*2.76+2.83*sin(i*1.38),z=-4.74-10.32*i;
 actor(x,sandHeight(x,z),z,-1.347,{job:'staff',color:pick(costumes[4])})
 }
 for(let k=0;k<22;k++){
 let x=12.41+(k%6)*3.826,z=-55.25-floor(k/6)*4.91;
 townHouse(x,sandHeight(x,z)-1.93,z,4.03,4.34,rnd(4.31,11.24),rnd(-.67,.337))
 }
 for(let j=0;j<101;j++){
 let x=rnd(-8.1,8.17),z=rnd(-11.24,1.679),y=sandHeight(x,z);
 if(hypot(x,z)<3.4)continue;
 let r=rnd(.031,.19);
 crag(x,y-.641*r,z,r,r,r,tone(0x956443),16,8)
 }
}
