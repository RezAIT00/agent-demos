;(()=>{
// Estação da Virada, looking radially out over the lip. The lift axle is the local Z axis.
const dark=0x122431, brass=0xca8530, teal=0x087e82, vermilion=0xe04420, rail=0xb7c9c5,
 milk=0xffefcf, blink=0xffad4a, kohl=0x211828,stonegrey=0x65717a,twilight=0x225164,
 slots=(n,f)=>Array.from({length:n},(_,i)=>f(i/n,i)),shade=(a,b)=>new T.Color(a).multiplyScalar(b)
function circle(p,x,y,z,a,b,t,c=rail,m='iron',n=48){
 path(p,c,slots(n+1,(_,i)=>[x+a*cos(TAU*i/n),y+b*sin(TAU*i/n),z]),t,m)}
// A stair street winds up the granite outcrop behind the Rio landing.
function hillStreet(p){
 const q=local(p,0,0,0,950)
 function hill(x,z){
 const X=x+(z+39)*.17,dist=Math.hypot((X-2)/44,(z+63)/47),edge=ss(.69,1.09,dist)
 const road=max(-.26,-z-28)*.249
 let h=road+ss(3,29,abs(X))*(4.1*sin(X*.12+z*.187)+8.67*noise(X*.092,z*.117))
 return mix(h,-49,edge)+edge*(1-edge)*6*sin(x*.48)}
 grid(q,143,159,(u,v)=>{
 let x=110*u-55,z=-9-v*116,h=hill(x,z)
 return [x,h,z,shade(h<-.281?0x343e43:0x52623d,r(.83,1.23))]},ink,'terrain')
 for(let j=0;j<44;j++){
 let z=-28.157-j*1.225,x=-(z+39)*.17
 for(let k=0;k<3;k++){
 let Z=z-k*.408,X=-(Z+39)*.17,y=(j*3+k+1)*.10166
 box(q,0xb9aba0,X,y-.188,Z,5.1,.376,.419,'stone')
 box(q,0xe1d5b6,X,y-.038,Z+.186,5.12,.078,.048,'tile')
 }
 if(j%2===0)for(let k of [-1,1]){
 let a=[x+k*2.33,.305*j+1,z],b=[x+.416+k*2.33,.305*j+1.61,z-2.45]
 rod(q,dark,[a[0],a[1]-1.1,a[2]],a,.025,'iron');rod(q,brass,a,b,.028,'iron')}
 if(j%4===0)person(q,x+r(-1.51,1.51),j*.30498+.106,z,r(.83,1.068),undefined,undefined,pick([0,PI]))
 }
 box(q,0xb58958,0,-.143,-27.71,9,.29,1.12,'stone')
 for(let k of [-1,1]){
 const posts=[]
 for(let i=0;i<6;i++){
 const z=-32-i*8.55,x=-(z+39)*.17+k*6.72,y=hill(-(z+39)*.17,z),story=i%3===2?3:2,h=story*2.89
 const paint=pick([0xb66741,0xd6b97a,0xe29e63,0xf4c69a,0x719e99,0xad674e])
 box(q,0x674f3d,x,y-4.4,z,7.1,8.83,8.1,'stone')
 box(q,paint,x,y+h*.5,z,7.05,h,8.02,i%2===0?'brick':'base')
 for(let l=0;l<=story;l++){
 let Y=y+l*2.89
 box(q,0xb4ac96,x,Y,z,7.24,.154,8.18,'stone')
 if(l===story){
 cyl(q,0x30516d,x+k*.94,Y+.67,z+1,.84,1.31,.84,'iron')
 for(let j of [0,1,2])cyl(q,0x203954,x+k*.94,Y+.386+j*.44,z+1,.878,.045,.878,'iron')
 for(let a of [-1,1])rod(q,steel,[x+a*2.8,Y,z-2.7],[x+a*2.8,Y+.965,z-2.7],.013,'iron')
 for(let j=0;j<9;j++){
 let X=x-2.64+j*.666
 box(q,pick([0xd5877a,0x5c86b9,milk,teal]),X,Y+.61,z-2.65,.47,.664,.037,'cloth',[0,0,.06*sin(j)])}
 rod(q,rail,[x+2.8,Y+.949,z-2.7],[x-2.8,Y+.949,z-2.7],.017)
 continue}
 for(let j=0;j<3;j++){
 const X=x-k*3.542,Z=z-2.64+2.65*j
 if(j===1&&l===0){box(q,dark,X,Y+1.07,Z,.09,2.125,1.22,'wood');continue}
 box(q,dark,X,Y+1.64,Z,.066,1.195,1.49)
 box(q,rand()>.82?0xffbb73:0x33546a,X-k*.029,Y+1.64,Z,.038,1.096,1.32,rand()>.86?'lit':'glass')
 box(q,milk,X-k*.095,Y+1.033,Z,.278,.08,1.65)
 box(q,rail,X-k*.063,Y+1.65,Z,.057,1.133,.045,'iron')
 }
 for(let j=0;j<3;j++){
 const X=x-1.96+j*1.991
 box(q,dark,X,Y+1.619,z+4.03,1.336,1.218,.06)
 box(q,pick([0x33535c,0x30545d,0x876c47]),X,Y+1.632,z+4.067,1.241,1.143,.026,'glass')
 box(q,milk,X,Y+.986,z+4.1,1.537,.059,.178)}
 }
 const X=x-k*4.15
 rod(q,0x644636,[X,y-1,z],[X,y+5.26,z],.079,'wood')
 box(q,steel,X,y+4.86,z,1.13,.114,.097,'iron')
 for(let a of [-1,1])cyl(q,cream,X+a*.44,y+5.154,z,.05,.274,.05)
 if(posts.length)for(let dx of [-.44,0,.44]){
 let [a,b,c]=posts[posts.length-1]
 path(q,0x211f23,slots(9,(_,j)=>[mix(a,X,j/8)+dx,mix(b,y+5.29,j/8)-.339*sin(j*PI/8),mix(c,z,j/8)]),.017,'iron')}
 posts.push([X,y+5.29,z])
 }}
 for(let i=0;i<780;i++){
 const x=r(-44,45),z=r(-108,-16),y=hill(x,z)
 if(y<-16||abs(x+(z+39)*.17)<11.32&&z>-82)continue
 let s=r(.64,3.65)
 if(y<.12||i%4===0)rock(q,pick([0x535751,0x4b504e,0x514840]),x,y-.8,z,1.06*s,s,1.24*s,'stone',[r(-.4,.4),r(-.25,.62),r(-.41,.43)])
 else{
 rod(q,bark,[x,y-.4,z],[x+.42,y+s,z],.109,'wood')
 add(q,'clump',pick([0x456639,0x304e35,0x2a583c,0x588444]),x+.42,y+s*.84,z,.77*s,1.04*s,s*.81,'leaf',[.18,r(0,6.2),0])}}
}
function deck(g,low){
 const base=group(g,0,low?-450:450,0)
 if(low)base.rotation.z=PI
 const q=local(base,0,0,0,940)
 if(!low)hillStreet(q)
 // Both landings have a shallow public square, entered from the street on the inland side.
 box(q,stonegrey,0,-.39,-15,22,.78,25,'stone')
 for(let i=-5;i<=5;i++){
 box(q,dark,i*2,-.62,-7.4,.36,.83,10.5,'iron')
 rod(q,dark,[i*2,-5.7,-10.91],[i*2,-1,-2.84],.214,'iron')
 if(i!==0)cyl(q,low?rail:teal,i*2,.53,-2.6,.036,1.06,.036,'iron')}
 for(let i of [-1,1]){
 rod(q,dark,[i*1.28,1.06,-2.6],[i*10.32,1.06,-2.6],.041,'iron')
 for(let j=0;j<4;j++)cyl(q,teal,i*2.85,1.89,-3.12-j*2.45,.074,3.78,.074,'iron')
 for(let j=0;j<16;j++)box(q,j%2?dark:teal,i*2.8,3.77,-2.62-j*.527,.246,.231,.5,'iron')
 for(let j=0;j<3;j++){
 const x=i*6.64,z=-6.85-j*4.31
 box(q,dark,x,.422,z,4.86,.812,2.11,'wood')
 for(let k of [-1,1])cyl(q,steel,x+k*2,1.46,z-1.05,.042,2.92,.042,'iron')
 const color=low?pick([0x953625,0xd74329,0x109892]):pick([0x167c79,0xea913b,0x409b49])
 for(let k=0;k<16;k++)box(q,k%2?color:milk,x-2.344+k*.312,2.62,z,.316,.039,3.1,'cloth',[.17,0,0])
 for(let k=0;k<4;k++){
 box(q,0x8e5628,x-1.69+k*1.14,.938,z,1.08,.21,1.82,'wood')
 let c=pick([0xc22c22,0xe59b26,0x667d30,0xc34922,0x66ac54])
 for(let h=0;h<75;h++)add(q,'e',shade(c,r(.76,1.16)),x-1.69+k*1.14+r(-.44,.44),1.057+r(0,.118),z+r(-.81,.81),.094,.098,.091)}
 box(q,cream,x,2.304,z+.23,1.38,.046,.077,'lit')
 person(q,x-.6,0,z+1.49,.942)
 if(low){
 for(let j=0;j<5;j++){
 let a=x+(j-2)*.89
 cyl(q,0x87291d,a,2.164,z+1.14,.149,.31,.149)
 egg(q,0xff6837,a,2.163,z+1.14,.184,.146,.184,'lit')}}
 else{
 const u=x+i*3.02
 cyl(q,0xad633d,u,.41,z,.58,.82,.58,'wood')
 rod(q,bark,[u,.71,z],[u+i*.56,3.69,z+.34],.098,'wood')
 for(let m=0;m<16;m++){
 let a=TAU*m/16
 path(q,pick([0x43723b,0x185544,0x568239]),slots(8,b=>[u+i*.56+1.93*b*sin(a),3.69+2.02*b-3.01*b*b,z+.34+1.87*b*cos(a)]),.075,'leaf')}}
 }}
 for(let i=0;i<28;i++)box(q,i%3?rail:teal,-2.7+i*.2,3.82,-6.76,.197,.086,8.5,'iron')
 for(let i=0;i<14;i++)person(q,sign()*r(1.12,2.38),.02,r(-12.1,-4.52),r(.79,1.06))
 for(let k of [-1,1]){
 box(q,teal,k*3.6,2.87,-9.3,.25,5.93,.28,'iron')
 box(q,dark,k*3.6,5.7,-7.01,.41,.54,5.32,'iron')
 rod(q,milk,[k*3.6,3.74,-9.3],[k*3.6,5.57,-5.01],.066,'iron')
 }
 box(q,dark,0,6.5,-4.33,8.2,.29,2.34,'iron')
 box(q,teal,0,6.67,-4.3,8.81,.13,2.72,'iron')
 for(let k=0;k<24;k++)box(q,k%2?teal:dark,-3.85+k*.338,6.23,-3.19,.283,.353,.17,'iron')
 for(let z of [-2.56,-2.41])box(q,brass,0,-.051,z,2.45,.084,.165,'iron')
}
function foundry(g){
 const b=local(g,0,0,-9,2080)
 // Jointed granite escarpment wrapping the ticket concourse. Keep the central slot open.
 for(let side of [-1,1]){
 grid(b,84,46,(u,v)=>{
 let x=side*(22+u*(110-side*(-23)-22)),y=v*142-71,s=noise(x*.13,y*.071)
 return [x,y,3.2*s-6.8*noise(x*.046,y*.049)+1.59*sin(y*.13+x*.35)-.006*x,shade(0x57505c,.31+.63*s)]},dark,'stone')
 for(let j=0;j<23;j++){
 let y=-69+j*6.14
 let x=side*r(20.8,30)
 for(let l=0;l<12;l++){
 const xx=x+side*l*5.7
 rock(b,pick([0x373740,0x595458,0x494948,0x706662]),xx,y+r(-1.75,1.75),r(-5.12,.5),r(3.41,5.94),r(2.59,6.35),r(2.38,4.74),'stone',[r(-.47,.26),r(.29,.65),r(-.31,.25)])}}
 // Arced cladding and two illuminated, inhabited concourse galleries.
 const q=group(b,0,side*-2.35,0)
 if(side<0)q.rotation.z=PI
 box(q,0x444853,0,-.47,-20,46,1,51,'stone')
 for(let j=-11;j<=11;j++){
 const x=j*1.92
 for(let k=0;k<3;k++){
 box(q,0x295061,x,k*5.116+2.32,-19.48,1.89,4.62,.37,'glass')
 box(q,pick([0x374356,0x302b33,0x51453f,0x224649]),x,k*5.116+2.32,-24,1.93,4.62,.17,'tile')
 box(q,teal,x,k*5.116+2.32,-19.263,.109,4.8,.16,'iron')
 if(rand()<.83)box(q,pick([0xd89659,0xffe6ad,0x76caa8]),x+.286,k*5.116+4.52,-21,1.4,.077,.22,'lit')
 if(k===0||rand()<.55)person(q,x,k*5.116+.218,-20.42,r(.85,1.1))}
 }
 for(let k=0;k<4;k++){
 box(q,dark,0,k*5.116,-21.13,47,.38,8.1,'iron')
 box(q,side>0?0xffb142:0x13adb3,0,k*5.116,-17,47,.092,.12,'lit')}
 for(let j=-9;j<=9;j++){
 const x=j*2.33
 box(q,steel,x,10,-24,.41,20,.52,'iron')
 rod(q,dark,[x,.08,-25],[x,32,-31],.19,'iron')
 rod(q,brass,[x,.15,-26],[x,4.38,-21.3],.135,'iron')}
 for(let i=0;i<49;i++){
 const a=PI*i/48
 const x=22.8*cos(a),y=58*sin(a)
 for(let z of [-5,-14,-29]){
 rod(q,teal,[x,y,z],[x,y,z-4],.17,'iron')
 if(i<48)rod(q,dark,[x,y,z],[22.8*cos(a+PI/48),58*sin(a+PI/48),z],.48,'iron')
 if(i%2===0)rod(q,side>0?0xff9a38:0x31c8d6,[x,y,z],[x,y,z-2.85],.078,'lit')}
 }
 for(let j=0;j<36;j++)person(q,r(-18,18),.077,r(-16.83,-6),r(.72,1.05))
 // The two facing levels have distinct light temperatures, an open truss and different counters.
 const accent=side>0?0xe59638:0x34bfbb
 for(let j=-10;j<=10;j++){
 let x=j*2.09
 box(q,0x37393d,x,.052,-2.31,2.077,.031,10.2,'tile')
 rod(q,teal,[x,.053,2.47],[x,.053,-14],.028,'iron')
 box(q,dark,x,.11,-3.23,.21,.08,1.49,'iron')
 if(j%2===0){
 box(q,dark,x,1.19,-12.2,.169,2.31,.136,'iron')
 box(q,accent,x,1.16,-12.11,.033,1.482,.019,'lit')}
 if(j%3===0){
 box(q,0x996345,x,.55,-7.12,3.15,.91,.72,'wood')
 box(q,0xe0b274,x,1.023,-7.12,3.21,.055,.81,'wood')
 for(let m=0;m<8;m++)cyl(q,m%2?0xffbea2:0xbc6740,x-1.15+.31*m,1.162,-7.05,.077,.226,.077,'base')
 for(let a of [-1,1])cyl(q,brass,x+1.46*a,1.1,-7.44,.044,2.1,.044,'iron')
 box(q,teal,x,2.134,-7.11,3.31,.081,.89,'iron')
 box(q,accent,x,2.068,-6.64,3.29,.048,.043,'lit')}
 }
 for(let z of [3,-2,-12]){
 box(q,dark,0,.135,z,44,.198,.2,'iron')
 for(let k=0;k<22;k++)box(q,accent,k*2.04-21.23,.156,z+.107,1.84,.034,.037,'lit')}
 for(let k=0;k<5;k++){
 const x=(k*6+11)*side
 box(q,teal,x,1.11,-3.02,.144,2.24,.153,'iron')
 rod(q,rail,[x,.3,-3.02],[x+2*side,2.3,-3.02],.044,'iron')
 }

 }
 // Rear tunnel wall
 grid(b,58,53,(u,v)=>[(u-.5)*75,(v-.5)*140,-40-4*noise(15*u,9*v)],0x202c3e,'stone')
}
function lift(g){
 deck(g,false);deck(g,true);foundry(g)
 // Guide rails run aft of the cabin, leaving plenty of room for the moving trunnion.
 const structure=group(g)
 for(let k of [-1,1]){
 for(let z of [-3.6,-5.04]){
 box(structure,0x192b36,k*3.6,0,z,.52,912,.36,'iron')
 box(structure,0xf09a4f,k*3.6,0,z+.201,.108,912,.087,'iron')}
 for(let j=0;j<152;j++){
 let y=-456+j*6
 rod(structure,steel,[k*3.6,y,-3.6],[k*3.6,y+6,-5.04],.11,'iron')
 rod(structure,steel,[k*3.6,y,-5.04],[k*3.6,y+6,-3.6],.11,'iron')
 if(abs(y)<449&&(abs(y)>72||j%6===0)){
 box(structure,dark,k*3.6,y,-8.2,.64,.27,7.12,'iron')
 rod(structure,stonegrey,[k*3.6,y-3,-11.1],[k*3.6,y,-5],.191,'iron')}
 if(j%3===0)box(structure,blink,k*3.6,y,-3.35,.162,.69,.054,'lit')}
 for(let a of [-1,1])cyl(structure,dark,k*2.66+a*.155,0,-3.86,.064,913,.064,'iron')
 }
 const slide=group(g),axis=group(slide),cab=hubs[0]=group(axis,0,-2.35,0)
 box(slide,teal,0,0,-3.19,7.53,.39,1.12,'iron')
 rod(slide,steel,[0,0,-3.88],[0,0,-2.14],.257,'iron','c')
 for(let k of [-1,1]){
 box(slide,dark,k*3.56,0,-3.15,.86,7.15,.72,'iron')
 for(let j=-2;j<=2;j++){
 cyl(slide,rail,k*3.58,j*1.28,-3.2,.44,.4,.44,'iron',[PI/2,0,0])
 cyl(slide,brass,k*3.58,j*1.28,-2.96,.23,.18,.23,'iron',[PI/2,0,0])}
 }
 for(let k of [-1,1]){
 for(let rr of [3.39,3.18]){
 circle(axis,0,0,k*2.29,rr,rr,.108,dark,'iron',68)
 circle(axis,0,0,k*2.39,rr,rr,.029,rr>3.2?0xc9f2e7:blink,'lit',68)}
 for(let j=0;j<48;j++){
 let a=TAU*j/48
 rod(axis,brass,[3.19*cos(a),3.19*sin(a),k*2.29],[3.37*cos(a),3.37*sin(a),k*2.29],.027,'iron')}
 for(let j=0;j<7;j++){
 let y=(.5-j/6)*4.58,x=k*sqrt(3.27**2-y*y)
 rod(axis,dark,[x,y,2.29],[x,y,-2.29],.047,'iron')}
 box(axis,dark,0,k*2.45,0,4.8,.2,4.61,'iron')
 box(axis,brass,0,k*2.42,2.327,4.87,.112,.053,'iron')
 box(axis,teal,0,k*2.38,-2.294,4.87,.175,.124,'iron')
 box(axis,dark,k*2.25,0,0,.094,4.7,4.54,'glass')
 box(axis,rail,k*2.25,-1.19,0,.046,.055,4.41,'iron')
 if(k>0)box(axis,rail,0,-1.19,k*2.21,4.56,.055,.046,'iron')
 for(let j=0;j<5;j++)box(axis,teal,k*2.22,0,-2.26+j*1.13,.068,4.78,.068,'iron')
 for(let j=0;j<4;j++){
 if(k<0&&(j===1||j===2)){box(axis,0x8ab5c3,-1.71+j*1.14,1.028,k*2.23,1.13,2.58,.034,'glass');continue}
 box(axis,0x8ab5c3,-1.71+j*1.14,0,k*2.23,1.13,4.71,.034,'glass')
 box(axis,teal,-1.71+j*1.14+.552,0,k*2.25,.046,4.64,.056,'iron')}
 }
 const doors=[]
 for(let k of [-1,1]){
 let panel=group(cab,k*.566,.024,-2.183)
 box(panel,0x88bdb7,0,1.015,0,1.12,2.025,.027,'glass')
 for(let j of [-1,1])box(panel,teal,j*.548,1.02,0,.041,2.042,.062,'iron')
 box(panel,brass,0,1.019,0,1.11,.033,.057,'iron')
 doors.push(panel)}
 box(cab,dark,0,2.041,-2.221,2.33,.084,.154,'iron')
 for(let i=0;i<24;i++)box(cab,i%2?0x735c4c:0x8c6853,-2.195+i*.19,.019,0,.186,.034,4.43,'wood')
 for(let i=0;i<4;i++)box(cab,0xffdea2,-1.58+i*1.04,4.58,.01,.083,.055,4.2,'lit')
 for(let i=0;i<9;i++)person(cab,sign()*r(.65,1.84),.038,-1.46+.38*i,r(.79,1.08),undefined,undefined,r(-1.53,1.53))
 // 34 seconds end-to-centre, a 10 second dwell and slow roll, opposite stroke on the return.
 animate(slide,t=>{
 const f=mod(t-3,180),u=f<=90?f:180-f
 const open=1-ss(.04,1.01,u)+ss(80,81,u)
 doors[0].position.x=-(.566+1.048*open);doors[1].position.x=-doors[0].position.x
 axis.rotation.z=PI*ss(35.8,45.8,u)
 slide.position.y=452.35*(1-ss(1,35,u)-ss(46,80,u))
 })
}

function platforms(g){
 const stage=local(g,0,0,0,610)
 for(let sign of [-1,1]){
 const d=group(stage,11,-2.35*sign,0)
 if(sign<0)d.rotation.z=PI
 box(d,dark,0,-.263,-3.15,14.54,.49,15.22,'iron')
 box(d,sign>0?teal:0x993821,0,-.261,4.477,14.55,.426,.132,'iron')
 for(let j=0;j<18;j++){
 const x=-6.86+j*.802
 box(d,0x596269,x,.013,-4.62,.771,.024,9.58,'tile')
 if(j%2===0){
 box(d,sign>0?0xfabe51:0x79e0d2,x,.026,-4.62,.048,.003,9.57,'lit')
 box(d,brass,x,.048,.165,.183,.094,.12,'iron')}
 }

 for(let j=0;j<30;j++){
 const x=-7.01+j*.484
 box(d,rail,x,-.43,4.58,.033,.072,.023,'iron')
 box(d,sign>0?0xffbf57:0x80e5d9,x,-.166,4.552,.379,.035,.041,'lit')
 for(let k=0;k<15;k++)box(d,shade(sign>0?0xb5a283:0x5c8588,r(.83,1.03)),x,-.017,3.937-k*1.004,.479,.032,.996,'tile')}
 for(let zz of [3.7,3.93])box(d,0xf0b746,0,.008,zz,14.42,.016,.177,'tile')
 for(let j=0;j<140;j++){
 for(let k=0;k<4;k++)cyl(d,0xf9c954,-7.1+j*.102,.021,3.667+k*.101,.022,.014,.022,'iron')}
 for(let k=0;k<6;k++){
 const x=-6.8+k*2.624
 box(d,dark,x,-1.89,-9,.44,3.52,.52,'iron')
 rod(d,steel,[x,-.61,4.28],[x,-3.38,-9],.167,'iron')
 rod(d,teal,[x,-.639,-4.5],[x,-2.2,-4.5],.084,'iron')}
 for(let j=0;j<10;j++){
 let x=sign*(.28+j*.74)
 cyl(d,dark,x,.515,4.28,.031,1.03,.031,'iron')
 if(j>0)for(let h of [.52,1.025])rod(d,h>.7?brass:rail,[x,h,4.28],[x-sign*.74,h,4.28],.03,'iron')}
 for(let j=0;j<6;j++){
 const x=sign*(.66+j*.92)
 box(d,0x603d25,x,.453,-.393,.872,.073,.49,'wood')
 box(d,0x875735,x,.77,-.613,.872,.46,.063,'wood',[-.14,0,0])
 box(d,dark,x,.222,-.455,.081,.449,.098,'iron')
 box(d,rail,x,.031,-.455,.263,.044,.266,'iron')}
 for(let i=0;i<12;i++)person(d,sign*r(.33,6.9),0,r(.34,3.33),r(.72,1.07),undefined,undefined,-sign*r(.46,1.92))
 }
 // A slim safety screen at the exposed side with an uninterrupted throwing lane inboard.
 for(let k of [-1,1]){
 const z=4.28
 box(stage,0x84bed0,7.36,k*1.84,z,7.13,1.02,.014,'glass')
 rod(stage,rail,[3.84,k*2.35,z],[3.84,k*1.33,z],.027,'iron')
 rod(stage,rail,[3.84,k*1.33,z],[10.83,k*1.33,z],.014,'iron')}
}
function exchange(g){
 const play=local(g,0,0,0,320),H=3.55,F=.625,ref=42.14,radius=.113
 const ball=group(play)
 egg(ball,0xff211b,0,0,0,radius,radius,radius,'base')
 for(let k of [-1,1]){
 const z=k*.044,s=sqrt(radius*radius-z*z)
 circle(ball,0,0,z,s,s,.0037,0xffce61,'base',54)
 }
 egg(ball,0xffb66d,0,.1045,0,.039,.009,.039)
 function child(i){
 const who=group(play,i?8.11:5.93,i?2.35:-2.35,3.09),s=i?.947:.824,dir=i?-1:1,yaw=i?.91:.97
 if(i)who.rotation.z=PI
 const body=figure(who,0,0,0,{
 scale:s,yaw,shorts:!i,grip:.62,skin:i?0xf5bd8a:0xbf6e45,hair:i?0x151624:0x23151a,
 hairStyle:i?'part':'bun',shirt:i?0x1eafaf:0xffbe27,pants:i?0x263244:0x377796,shoes:i?0xf39152:milk,seed:i+100})
 // Keep a separate ribbon at the hair tie, plus contrasting seams and a shoulder bag.
 if(!i){
 for(let k of [-1,1])egg(body.head,0xf6a722,.026*k,.102,-.086,.036,.018,.02,'cloth',[0,0,.65*k])
 for(let j=0;j<14;j++){
 let a=TAU*j/14
 egg(body.head,0x281a17,.068*cos(a),.112+.077*sin(a),-.118,.048,.056,.05,'base')}
 egg(body.root,0xd05b31,0,1.198,-.141,.178,.244,.093,'cloth')
 for(let k of [-1,1])path(body.root,0xb35133,[[k*.136,1.19,-.18],[k*.153,1.45,-.052],[k*.15,1.437,.076],[k*.131,1.25,.106],[k*.156,1.149,-.05]],.023,'cloth')
 }else{
 box(body.root,milk,0,1.253,-.144,.245,.122,.021,'cloth')
 for(let j of [-1,1])box(body.root,brass,.087*j,1.3,-.146,.055,.153,.022,'cloth')}
 // The palm target doubles as the trajectory endpoint. Hard plant each foot independently.
 function pose(a){
 let ready=ss(-.31,-.019,a)*(1-ss(.08,.52,a)),
     catchAt=-H+F,receive=ss(catchAt-.48,catchAt-.058,a)*(1-ss(catchAt+.018,catchAt+.51,a)),
     reach=max(ready,receive),loaded=ss(catchAt+.27,catchAt+.38,a)*(1-ss(-.7,-.34,a)),
     flex=.095*exp(-(((a+.29)*7)**2))+.058*exp(-(((a-catchAt-.28)*8)**2)),
     height=1.24+.78*reach-.06*loaded-.42*flex,
     z=.418-.103*reach-.067*loaded,
     grip=ss(catchAt-.06,catchAt+.1,a)*(1-ss(-.056,.081,a)),
     gap=.128/s+.095*(1-grip)
 body.root.position.y=-flex*s
 body.head.rotation.x=-.34-.26*reach-.08*sin(.82*a)
 body.head.rotation.y=.112*sin(PI*a/H)
 for(let k of [-1,1]){
 body.leg(k,[k*.112,.489+.19*flex,.09+.72*flex+.08*k],[k*.138,flex,.13*k])
 // Equal-length links meet on the outside of the plane of the serve.
 let palm=[gap*k,height-.064,z-.018],bend=sqrt(max(.001,.324**2-((palm[1]-1.41)**2+palm[2]**2+(gap-.21)**2)*.25))
 let elbow=[k*((.21+gap)*.5+.74*bend),.5*(1.41+palm[1])-bend*(.58-.17*reach),palm[2]*.5+.12*reach+.09*bend]
 body.arm(k,elbow,palm,-k*(.43+.25*grip))}
 return V(who.position.x+dir*z*s*sin(yaw),who.position.y+dir*s*(height-flex),3.09+z*s*cos(yaw))}
 const release=pose(0),reception=pose(-H+F)
 return {pose,release,reception}}
 const team=[child(0),child(1)],shadow=[]
 for(let i of [-1,1]){
 let s=group(play)
 add(s,'e',0x604f45,0,0,0,.14,.0018,.105)
 shadow.push(s)}
 animate(play,t=>{
 let a=mod(t-ref,2*H),j=a<H?0:1,b=mod(a,H),
 pt=team.map((m,k)=>m.pose(mod(a-k*H+H,2*H)-H)),v=cl(b/F)
 if(b<F){
 const f=v+.30*v*(1-v)*(1-2*v)
 ball.position.lerpVectors(team[j].release,team[1-j].reception,f)
 ball.position.z+=.17*sin(PI*v)
 }else ball.position.copy(pt[1-j])
 ball.rotation.set(2*PI*(j+v),PI*(j+v),.43*PI*sin(PI*v))
 for(let k=0;k<2;k++){
 let h=2.35+(k?-1:1)*ball.position.y
 shadow[k].position.set(ball.position.x+h*.065,k?2.346:-2.346,ball.position.z-.08*h)
 shadow[k].scale.setScalar(max(.035,1-h*.21))}
 },400)
}

// The shoal wraps around a submerged, eroded spur of granite on the Brazil face.
const rz=3557.7380454
function marine(g){
 const bottom=(x,z)=>{
 let surge=.83*sin(.22*x+.44*z)+1.12*noise(x*.265,z*.24)+.53*noise(x*.91,z*.68)
 return -3.29+surge+1.15*sin(.37*x+.031*z)+.42*cos(.91*x)+.62*sin(.61*z+.12*x)+.62*noise(x*2,z*1.6)-2.26*exp(-((x*.23)**2))-.005*max(0,x*x-6800)-1.16*exp(-((x*.089)**4))}
 const bed=grid(g,432,44,(u,v)=>{
 let x=(u-.5)*197,z=-.13-x*x/7200-17*v,y=bottom(x,z)
 return [x,y,z,shade(pick([0x325054,0x3e625c,0x407971,0x2e5963]),.79+.48*noise(.34*x,.81*z))]},ink,'wet')
 const esc=grid(g,480,21,(u,v)=>{
 let x=(u-.5)*197,z=-.13-x*x/7200,
   y=mix(bottom(x,z),-39,v),w=noise(x*.06,y*.46)+.28*sin(y*2+x*.087)
 return [x,y,z-(1.8*noise(.54*x,.26*y)+.48*w)*sin(PI*v),shade(y<-9?0xa48367:0x72684d,.64+w*.38)]},ink,'stone')
 for(let f of [-1,1]){
 grid(g,43,14,(u,v)=>{
 let x=f*98.5,z=-.13-x*x/7200-17*u
 return [x,mix(bottom(x,z),-39,v),z]},0x48696c,'stone')}
 grid(g,158,14,(u,v)=>{
 let x=(u-.5)*197,z=-17.13-x*x/7200
 return [x,mix(bottom(x,z),-39,v),z]},0x405354,'stone')
 // Layered light extinction and suspended detritus across actual water boundaries.
 const curtains=new T.ShaderMaterial({uniforms:{tm:uniforms.tm,seedTex:uniforms.seedTex},side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
 vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 p;uniform sampler2D seedTex;uniform float tm;
 float n(vec2 uv){return texture(seedTex,uv/512.).g;}
 void main(){
 float dep=smoothstep(-12.,10.,p.y),z=abs(p.z);
 vec2 u=vec2(p.x-p.y*.248+p.z*.38+.09*tm,p.y*.022);
 float sha=.55*n(u*vec2(1.62,1.1))+.26*n(5.4*u-.082*tm)+.19*n(12.9*u+.14*tm);
 float glow=pow(sha,2.7);
 vec2 pos=vec2(p.x-.043*tm+.096*sin(tm*.4+p.y),p.y-.088*tm);
 float mote=smoothstep(.92,.99,n(pos*23.3))*.48*smoothstep(.5,.78,n(pos*1.3));
 vec3 col=mix(vec3(.001,.035,.079),vec3(.012,.43,.52),dep*dep)+vec3(.11,.77,.58)*glow*dep+vec3(.47,.85,.82)*mote;
 float dens=mix(.105,.72,smoothstep(3.,26.,z));
 float a=dens+(.62*glow+.31*mote)*(.3+dep*.7);
 a*=1.-smoothstep(83.,102.,abs(p.x));
 gl_FragColor=vec4(col,clamp(a,0.,.97));}`})
 for(let k of [32,18,8,3.3,.27]){
 let m=grid(g,50,1,(u,v)=>[(u-.5)*204,v*23-13,-k-((u-.5)*204)**2/7200],white)
 m.material=curtains;m.renderOrder=2+1/(k+1)}
 const garden=local(g,0,0,0,425),close=local(g,0,0,0,155)
 // Four different growth forms. Each colony takes the slope, orientation and substrate into account.
 function colony(p,x,y,z,h,kind){
 let c=pick([0xf29b55,0xbf5060,0xe66739,0xdcac51,0xe59a78,0x939339,0x59aa86,0xb98ab0])
 c=shade(c,2.1);const b=r(0,PI),fx=cos(b),fz=sin(b)
 if(kind===0){
 // Sea fan. Flattened branching, with a short intervening mesh of anastomoses.
 const grow=(X,Y,Z,a,s,j)=>{
 let d=s*sin(a),w=s*cos(a),p1=[X+fx*d,Y+w,Z+fz*d]
 rod(p,c,[X,Y,Z],p1,(.019+j*.009)*h,'base')
 if(j>0){
 grow(...p1,a+r(-.61,-.21),s*r(.69,.87),j-1)
 grow(...p1,a+r(.23,.62),s*r(.63,.85),j-1)
 }else add(p,'e',shade(c,1.24),...p1,.021*h,.054*h,.017*h)}
 grow(x,y,z,r(-.27,.27),h*.346,4)
 }else if(kind===1){
 for(let i=0;i<10;i++){
 let X=x+r(-.32,.32)*h,Z=z+r(-.32,.32)*h,H=h*r(.31,1),s=h*r(.044,.128)
 cyl(p,shade(c,r(.64,1.34)),X,y+H*.47,Z,s,H,s,'base')
 cyl(p,0x422937,X,y+H*.977,Z,.79*s,.014,.79*s)
 cyl(p,shade(c,1.47),X,y+H*.916,Z,1.077*s,.08*H,1.077*s)}
 }else if(kind===2){
 for(let i=0;i<6;i++){
 let X=x+r(-.26,.26)*h,Z=z+r(-.26,.26)*h,H=h*(.31+i*.125),s=h*r(.17,.5)
 rod(p,0xa46549,[x,y,z],[X,y+H,Z],s*.152)
 add(p,'e',shade(c,.63+.091*i),X,y+H,Z,s,s*.186,s*.78,'base',[r(-.19,.13),b,r(-.22,.25)])
 for(let j=0;j<5;j++){
 let X1=X+r(-.55,.55)*s,Z1=Z+r(-.5,.5)*s
 rod(p,shade(c,1.27),[X1,y+H,Z1],[X1+r(-.045,.045),y+H+s*r(.12,.36),Z1],.024*h)}
 }
 }else{
 for(let i=0;i<19;i++){
 let X=x+r(-.44,.44)*h,Z=z+r(-.36,.36)*h,s=h*r(.104,.29)
 let H=y+h*(.41-.74*(abs(X-x)+abs(Z-z))/h)
 add(p,'e',shade(c,r(.6,1.36)),X,H,Z,s,1.34*s,s*.86,'base')}
 }}
 for(let i=0;i<1967;i++){
 let x=r(-97,97),z=-.81-x*x/7200-r(0,10),y=bottom(x,z),h=r(.13,1.24),s=r(.53,1.2)*h
 rock(garden,pick([0x23494c,0x816955,0x3f6360,0x5f6047,0x49605a]),x,y-.21,z,s,h*.58,s*.77,'stone',[r(-.42,.32),r(0,3.1),r(-.45,.47)])
 if(i%2===0&&z<-.79&&i<1780)colony(garden,x,y-.22+.46*h,z,h*r(.59,1.31),floor(rand()*4))}
 for(let i=0;i<535;i++){
 let x=r(-19,19),z=r(-9.1,-.64),y=bottom(x,z),s=r(.11,.56)
 if(i%3===0)colony(close,x,y-.07,z,s,Math.floor(r(0,4)))
 else for(let j=0;j<8;j++){
 let X=x+r(-.091,.091),Z=z+r(-.086,.086)
 rod(close,pick([0x48885a,0x638342,0x3c9b72]),[X,y-.085,Z],[X+r(.032,.178),y+s*r(.18,1.08),Z+.014],s*.038,'leaf')}
 }
 turtle(close);shoal(garden)
}
function turtle(p){
 const shell=group(p),hide=0x8d9366,wheat=0xe9c781,scutes=[0x815426,0x73532e,0x5a5128,0x936e31,0x776228]
 const carapace=(a,b,lift=0)=>{
 let h=sqrt(max(0,1-a*a)),f=.39+.048*a
 return [a*.544,.009+.221*h*sqrt(max(0,1-b*b))+lift,b*h*f]}
 egg(shell,0xcdba85,0,-.012,0,.542,.117,.386)
 grid(shell,60,38,(u,v)=>[...carapace(2*u-1,2*v-1),shade(pick(scutes),.75+.71*noise(u*5,v*11))],hide)
 // Five vertebral plates, four costal pairs, paired marginal scutes.
 for(let k of [-1,1]){
 path(shell,wheat,slots(65,(_,j)=>carapace(j/32-1,k,.009)),.008)
 path(shell,wheat,slots(65,(_,j)=>carapace(j/32-1,.941*k,.009)),.0048)
 path(shell,wheat,slots(65,(_,j)=>carapace(j/32-1,(.411+.076*cos((j/64)*10*PI))*k,.007)),.0041)
 for(let i=0;i<11;i++){
 const a=-.98+i*.183
 path(shell,wheat,slots(12,(_,j)=>carapace(a+.013*j/11,k*(1-.061*j/11),.011)),.004)}
 for(let i=0;i<4;i++){
 const a=-.8+i*.432
 path(shell,wheat,slots(13,(_,j)=>carapace(a+.115*sin(j*.152),k*(.39+.55*j/12),.007)),.0044)}
 for(let i=0;i<22;i++){
 let a=r(-.95,.93),b=k*r(0,.93)
 add(shell,'e',shade(wheat,r(.78,1.05)),...carapace(a,b,.001),.01,.004,.004)}
 }
 for(let i=0;i<4;i++)path(shell,wheat,slots(25,(_,j)=>carapace(-.6+i*.392+.064*cos(PI*(j/24-.5)),j/24*.88-.44,.007)),.0047)
 const neck=group(shell,.406,.006,0)
 egg(neck,0xb2a978,.113,0,0,.172,.082,.087)
 egg(neck,0x9c9969,.228,.049,0,.139,.097,.095)
 egg(neck,0xe8d9a6,.274,.013,0,.098,.048,.09)
 egg(neck,0xb89652,.333,.05,0,.043,.039,.063)
 for(let k of [-1,1]){
 egg(neck,0x403628,.282,.085,.079*k,.029,.024,.016)
 egg(neck,0xc99c3e,.285,.085,.091*k,.016,.014,.008)
 egg(neck,0x0b1822,.287,.085,.096*k,.012,.012,.007)
 egg(neck,white,.292,.089,.103*k,.0029,.0029,.0028,'lit')
 egg(neck,0x3a3025,.364,.064,.023*k,.007,.006,.006)
 path(neck,0x514634,[[.229,.024,.089*k],[.282,.018,.086*k],[.351,.019,.052*k],[.369,.018,0]],.0031)
 for(let j=0;j<19;j++){
 let a=r(-.82,.56),h=r(-.61,.8),s=sqrt(max(0,1-a*a-h*h))
 if(a>.13&&h>.04)continue
 add(neck,'e',0x4c4c39,.228+.139*a,.049+.097*h,.095*s*k,.017,.013,.005)}
 }
 const limbs=[]
 for(let k of [-1,1])for(let leading of [false,true]){
 const base=group(shell,leading?.287:-.322,-.035,k*(leading?.248:.183))
 const L=leading?.638:.222,W=leading?.125:.097
 const fin=grid(base,16,32,(u,v,i,j)=>{
 const curve=leading?.139*sin(4.31*v)-.071*v:-.181*v
 let w=W*pow(max(.001,sin((.127+.873*v)*PI)),.64)*(1-.32*v)
 return [curve+w*cos(u*TAU),.225*w*sin(TAU*u)-.041*v,v*k*L, sin(TAU*u)<-.25?0xcdb976:(i%4===0||j%6===1)?0xccad76:pick([0x625f3a,0x596145,0x735e42])]},hide)
 let flat=fin.geometry.attributes.position.array.slice()
 limbs.push({base,fin,flat,k,leading,L})}
 animate(shell,t=>{
 let u=(t-39.4)*.141
 shell.position.set(4.72*sin(u),.751+.36*sin(u*2.1)+.076*sin(t*1.44),-3.1+1.83*cos(u))
 shell.rotation.set(.108*sin(t*1.232)-.184,atan2(1.73*sin(u),4.72*cos(u))-.133,.097*cos(t*.843),'YXZ')
 neck.rotation.z=.139+.088*cos(t*.859)
 for(let {base,fin,flat,k,leading,L} of limbs){
 let a=t*1.595+k*.141,weight=leading?1:.34
 base.rotation.x=k*weight*(.18+.731*sin(a))
 base.rotation.y=k*weight*(-.31+.382*cos(a+.45))
 let pos=fin.geometry.attributes.position
 for(let j=0;j<pos.count;j++){
 let v=abs(flat[j*3+2])/L
 pos.setY(j,flat[j*3+1]+.149*weight*v*v*sin(a-1.9*v))}
 pos.needsUpdate=true}
 },185)
}
function shoal(p){
 // Body profiles and fin membranes share a wake. One instanced draw, with lateral flex along the tail stock.
 let v=[],cs=[],ids=[]
 const vertex=(x,y,z,c)=>{v.push(x,y,z);new T.Color(c).toArray(cs,cs.length)}
 for(let j=0;j<=12;j++)for(let i=0;i<12;i++){
 let a=TAU*i/12,x=j/12,y=sin(a)*(.009+.068*pow(sin(x*PI),.78)*(.68+x*.61)),z=.038*cos(a)*sin(PI*x)
 vertex(.333*x-.152,y,z,j===2||j===5||j===8?0x1f424f:sin(a)>.33?0xf5bb49:sin(a)<-.27?0xeef7e5:0x74bdbf)
 if(j<12){let b=j*12+i,n=j*12+(i+1)%12;ids.push(b,b+12,n,n,b+12,n+12)}}
 const tri=(c,...pts)=>{let off=v.length/3;pts.forEach(a=>vertex(...a,c));ids.push(off,off+1,off+2)}
 for(let k of [-1,1]){
 tri(0xebb640,[-.144,0,0],[-.246,.068*k,0],[-.203,0,0])
 tri(0xeebc4a,[.061,.042*k,0],[-.092,.084*k,0],[-.111,.026*k,0])
 tri(0x86ced3,[.054,.013,.028*k],[-.049,-.039,.079*k],[.037,-.029,.039*k])
 for(let j=0;j<8;j++){
 let p=a=>[.116+.013*sin(a),.021+.013*cos(a),.025*k]
 tri(0x122228,[.116,.021,.025*k],p(j*PI/4),p((j+1)*PI/4))}
 }
 const fishGeo=geo(v,ids,cs),mat=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,uniforms:{tm:uniforms.tm},
 vertexShader:`uniform float tm;varying vec3 c;void main(){vec3 p=position;float a=instanceMatrix[3].x*1.21+instanceMatrix[3].z;
 p.z+=sin(tm*11.+p.x*8.+a)*.067*pow(clamp((.08-p.x)/.33,0.,1.),2.);
 c=color*instanceColor*(.64+.18*sin(a+tm*2.4)+.26*normal.y);c+=vec3(.21,.32,.35)*pow(max(0.,cos(a+tm*1.82)),12.)*max(0.,.96-abs(p.y*20.));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}`})
 const n=532,school=new T.InstancedMesh(fishGeo,mat,n)
 p.add(school);school.boundingSphere=new T.Sphere(V(0,1,-4),87)
 const data=slots(n,(u,i)=>{
 const big=i<130,near=i<260,scale=big?r(.59,1.08):r(.42,.83)
 school.setColorAt(i,new T.Color(big?pick([0xffe4ae,0xffeec1,0xeaffff,0xb5dbe7,0xa9ffff]):0x71ddff).multiplyScalar(r(.59,1.12)))
 return [near?0:(i%2?1:-1)*r(15,72),r(0,1.12),r(-1.48,1.49),r(-.74,.74),scale,r(0,TAU)]})
 school.instanceColor.needsUpdate=true
 const obj=new T.Object3D
 animate(school,t=>{
 for(let i=0;i<n;i++){
 const [x,side,h,z,s,k]=data[i],a=(t-39.4)*.253+side*1.4-.72+(i<130?0:i<260?2.1:k)
 const amp=i<130?4.35:6.65,r=amp+h*.79
 obj.position.set(x+r*sin(a),1.59+h+.53*sin(a*1.52+k*.28)+.089*sin(t*2.4+k)+(i>=130?1.83:0),-4.94+.82*z+2.45*cos(a)-x*x/7200)
 let q=ss(2.47,.21,Math.hypot(obj.position.x-4.72*sin((t-39.4)*.141),obj.position.z+3.1-1.83*cos((t-39.4)*.141)))
 obj.position.y+=q*(h>-.75?1.55:-.68)
 obj.rotation.set(.16*cos(a*4),atan2(2.45*sin(a),r*cos(a))+.185*sin(k+3.45*t),.21*cos(1.52*a)+.109*sin(k+t*2.73),'YXZ')
 obj.scale.setScalar(s);obj.updateMatrix();school.setMatrixAt(i,obj.matrix)}
 school.instanceMatrix.needsUpdate=true},370)
}
const X3=-23,Z3=3609
registerSection(3,{
 build(p){
 const g=group(p,X3,0,Z3);lift(g);platforms(g);exchange(g)
 const reef=local(p,550,440,rz,1760);reef.rotation.y=Math.asin(550/3600);marine(reef)
 },
 views:{
 reef:[[545.8,441.62,3563.21],[550,440.97,3555.83],42,39.4],
 turtle:[[551.13,441.78,3558.08],[549.86,440.74,3556.44],39,39.4],
 spur:[[569.61,443.51,3570.42],[536.62,441.72,3559.22],46,39.36],
 stairs:[[-23.82,451.72,3583.14],[-21.29,457.29,3560.1],52,38.9],
 slot:[[-15.32,.18,3607.16],[-16.1,0,3612.18],54,42.45],
 section:[[-12.81,.13,3623.7],[-19.64,.15,3609.38],41,42.45],
 catch:[[-16.68,.05,3616.34],[-15.94,.09,3612.06],51,42.69],
 ball:[[-16.03,-.03,3613.82],[-15.14,.634,3612.23],44,42.81],
 platform:[[-18.68,-1.03,3611.7],[-15.51,.02,3612.12],59,42.55],
 axle:[[-22.1,1,3627.7],[-22.92,0,3609.9],48,42.61],
 terminal:[[-10.5,456.2,3621],[-23,451.27,3605],51,3.21],
 market:[[-13.1,-454,3617.8],[-23,-451.9,3603.9],51,270]
 },
 keys:[
 [5.55,[-8,191,3831],[-21,18,3609],54],
 [5.89,[-11,5.93,3631],[-20.7,.01,3609],48],
 [6.11,[-12.9,-.48,3618.26],[-17.3,-.4,3611.67],46],
 [6.39,[-15.39,-.21,3616.44],[-16.25,-.13,3612.09],48],
 [6.72,[-16.21,-.12,3616.11],[-15.9,.257,3612.18],46],
 [6.9,[-16.52,.25,3616.38],[-15.83,.49,3612.24],49],
 [7.09,[-16.72,.86,3626.83],[-20,.38,3609],45],
 [7.3,[-34,54,3732],[-23,0,3608],54]
 ]})
})();
