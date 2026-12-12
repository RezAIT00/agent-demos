;(()=>{
// Venice | from the salt marshes to the squeri. Metres, acqua at zero.
const dark=0x241f21, lead=0x697b7d,teal=0x1a4b47,ivo=0xf5e5c6,calc=0xe8d8bd,limestone=0xc9b9a3,rose=0xe8b898,brass=0xcf8d37,
  cotto=0xb85231,clay=[0x9e4329,0xaf4e2f,0xd37547,0xba502d,0x9d4230,0xcb5e33,0xcf734b],
  stucco=[0xc88159,0xda914f,0xebbc78,0xeda670,0xc76448,0xe8b999,0xe8cfaa,0xffda99,0xc17b64,0xab5044,0xc98874,0xeac590],
  pitch=0x17181c,patina=0x40807a,ash=0x48382a,skin=0xd28d64, planks=[0x7b4626,0x894827,0xa3653c,0x613b2a,0x8a5830,0x935434],
  jackets=[0x6c3433,0x194757,0x387375,0xd07e30,0xb62e28,0xd1c3a2,0x40548a,0x182536,0xc18a57,0xededeb],B='brick',M='marble',D='wood',I='iron',TILE='tile',F='foam',W='wet',
  face=(p,x,z,a=0,y=0)=>{let g=group(p,x,y,z);g.rotation.y=a;g.userData.venicePart=true;return g},
  both=[-1,1],b=box,e=(p,...a)=>add(p,'e',...a),c=cyl,
  col=(v,a=1)=>new T.Color(v).multiplyScalar(a),seq=(n,f)=>Array.from({length:n},(_,i)=>f(i/(n-1),i)),
  mark=(p,x,y,z,s=r(.81,1.06),yaw=r(-PI,PI))=>citizen(p,x,y,z,s,yaw),
  crest=(p,x,y,z,s)=>{b(p,brass,x,y,z,.12*s,1.4*s,.12*s,I);b(p,brass,x,y+.18*s,z,.86*s,.1*s,.13*s,I);egg(p,brass,x,y-.56*s,z,.24*s,.24*s,.24*s,I)},
  beam=(p,a,d,w,h,color=ash,type=D)=>{let u=V(...a),v=V(...d).sub(u);add(p,'b',color,...u.addScaledVector(v,.5).toArray(),w,v.length(),h,type,new T.Quaternion().setFromUnitVectors(Y,v.normalize()))}
function shape(key,pts){
 let g=new T.ExtrudeGeometry(new T.Shape(pts.map(a=>new T.Vector2(...a))),{steps:1,depth:1,bevelEnabled:false})
 geos['ve'+key]=g.translate(0,0,-.5)
}
function archForms(){
 let arco=seq(15,t=>[-.5*cos(PI*t),sin(PI*t)]),
 gothic=seq(15,t=>[(t-.5),Math.sqrt(1-(1.5*abs(t-.5)+.25)**2)/.96825]),
 flam=seq(19,t=>{let x=abs(2*t-1);return [t-.5,1-.63*pow(x,.48)-.37*x**5]})
 for(let [k,a] of [['a',arco],['g',gothic],['f',flam]]){
  shape(k,[[-.5,1.07],[.5,1.07],...a.slice().reverse()])
  shape(k+'d',[[.5,-.012],[-.5,-.012],...a])
  shape(k+'r',[...a,...a.slice().reverse().map(([x,y])=>[x*1.24,y*1.15])])
 }
 shape('gable',[[-.5,0],[.5,0],[0,1]])
 geos.vehip=new T.BufferGeometry
 let v=[],P=[[-.5,0,.5],[.5,0,.5],[.5,0,-.5],[-.5,0,-.5],[-.26,1,0],[.26,1,0]]
 for(let i of [0,1,4,1,5,4,1,2,5,2,3,5,3,4,5,3,0,4,3,2,1,3,1,0])v.push(...P[i])
 geos.vehip.setAttribute('position',new T.Float32BufferAttribute(v,3));geos.vehip.computeVertexNormals()
 geos.vebell=new T.CylinderGeometry(.6,1,.88,12)
 geos.vepot=new T.CylinderGeometry(1,.67,1,10)
 geos.vering=new T.TorusGeometry(1,.09,6,20)
 geos.veoct=new T.CylinderGeometry(1,1,1,8).rotateY(PI/8)
}
const form=(p,key,color,...a)=>add(p,'ve'+key,color,...a)
function cap(p,x,y,z,w,d,h,col=pick(clay),a=0,surface=TILE){
 form(p,'hip',col,x,y,z,w,h,d,surface,[0,a,0])
}
function slit(p,x,y,z,w,h,hue=0x2b393e,kind='a',rim=ivo){
 let top=h-w*.58
 b(p,hue,x,y+top*.5,z,w,top,.17)
 form(p,kind+'d',hue,x,y+top,z,w,w*.58,.171)
 form(p,kind+'r',rim,x,y+top,z,w,w*.58,.26,M)
 for(let k of both)b(p,rim,x+k*w*.553,y+top*.5,z,.112*w,top,.25,M)
 b(p,rim,x,y,z,w*1.34,.16*w,.41,M)
}
function loggia(p,x,y,z,n,w,H,kind='g',color=ivo,dep=.85,accent=calc){
 let s=kind==='g'?.65:.49,h=w*s,shaft=H-1.07*h,R=w*.087
 for(let j=0;j<=n;j++){
  let a=x+j*w
  c(p,color,a,y+shaft*.5,z,R,shaft,R,M)
  b(p,accent,a,y+.16,z,R*2.7,.32,R*2.7,M)
  form(p,'pot',accent,a,y+shaft-R*.5,z,R*1.61,1.45*R,R*1.61,M)
  b(p,color,a,y+shaft,z,R*3.23,R*.48,R*3.23,M)
  if(j<n){
   form(p,kind,color,a+w*.5,y+shaft,z,w,h,dep,M)
   form(p,kind+'r',accent,a+w*.5,y+shaft,z,w*.904,h*.91,dep+.09,M)
  }
 }
 b(p,color,x+n*w*.5,y+H,z,n*w+R*2,.31,dep+.37,M)
}
function dome(p,x,y,z,r,h,hue=lead,n=16){
 let a=face(p,x,z,0,y)
 let profile=t=>[r*pow(max(0,cos(t*PI*.5)),.94),h*sin(t*PI*.5)]
 grid(a,n*3,18,(u,v)=>{let [q,j]=profile(v);return [q*cos(u*TAU),j,q*sin(u*TAU)]},hue,I)
 for(let i=0;i<n;i++){
  let A=i*TAU/n
  path(a,col(hue,1.4),seq(12,t=>{let [q,j]=profile(t);return [cos(A)*q,j,sin(A)*q]}),r*.009,I)
 }
 c(a,limestone,0,-.1,0,r*1.04,.4,r*1.04,M)
 c(a,calc,0,h+.24,0,r*.11,.95,r*.11,M)
 cone(a,hue,0,h+1.21,0,r*.13,1.44,r*.13,I)
 crest(a,0,h+2.41,0,1.14)
}
function arcipelago(x,z){
 // Low barene, etched by the tidal drainage. Deeper colour along the boat routes.
 let u=x+26*sin(z*.023)+18*sin(x*.054+z*.027), v=z+56*sin(x*.012)
 let d=min(Math.hypot((u-632)/470,(v-2080)/760),Math.hypot((u+405)/315,(v-1355)/620),Math.hypot((u-130)/470,(v-760)/335),Math.hypot((u-1060)/315,(v-2940)/270),Math.hypot((u+1000)/210,(v-3060)/248))
 let flat=2.4*(1-d)+3.1*(noise(x*.008,z*.009)-.6)+1.3*(noise(u*.031,v*.023)-.5)
 let tide=min(abs(sin((u+.43*v)*.014+sin(v*.028))),abs(cos(v*.017+u*.012)))
 return min(flat-.88*ss(.25,0,tide),1.35, (abs(x)-100)/40,(2360-z)/350+ss(140,555,x)*4+ss(-810,-910,x)*4)-1.68*ss(.92,1.33,d)-6.1*ss(128,32,abs(x))-3.7*ss(3210,3410,z)
}
let quays=[],frontages=[]
const height=(x,z)=>{
 if(quays.length){
  if(abs(x+572)<1.61&&abs(z-3077.5)<10.51)return 4.432-.368*max(0,abs(z-3077.5)-1.31)
  if(abs(z-2860)<11.07&&abs(x+300)<24)return 9.336-.373*max(0,abs(x+300)-2)
  if(x>-557.65&&x< -549.35&&z>3083&&z<3089)return 1.02+(z-3089)*.2
  if(abs(x+221)<12.12&&abs(z-3215.11)<1.83||abs(x+224)<1.18&&abs(z-3209.71)<3.81)return 1.043
  for(let [l,h,A,B,E] of frontages)if(z>=l&&z<=h&&(x-mix(A,B,(z-l)/(h-l)))*(x-E)<=0)return 1.02
  for(let [a,b,c,d,y] of quays)if(x>a&&x<b&&z>c&&z<d)return y
 }
 return arcipelago(x,z)
}
function land(p,x1,x2,z1,z2,y=1.02,color=0x96867a){
 let x=(x1+x2)/2,z=(z1+z2)/2,w=x2-x1,d=z2-z1
 quays.push([x1,x2,z1,z2,y])
 b(p,0x524e42,x,-1.81,z,w,4.76,d,B)
 b(p,0x536445,x,.28,z,w+.07,.53,d+.07,W)
 b(p,color,x,(y+.54)/2,z,w+.06,y-.54,d+.06,B)
 b(p,col(color,1.29),x,y-.078,z,w+.18,.156,d+.18,'base')
}
function bellTower(p,X,Z,s=1){
 let g=face(p,X,Z,0,1.03);g.scale.setScalar(s)
 b(g,0xa64a2c,0,26.875,0,12,53.75,12,B)
 for(let [y,w,h,co] of [[.65,13.2,1.3,limestone],[1.45,12.53,.42,calc],[53.43,12.6,.6,cotto],[54.8,13.35,2.1,ivo],[55.98,14.18,.42,calc],[67.3,13.4,1.63,ivo],[68.22,14.1,.5,calc],[71.48,12.8,6.25,ivo],[74.8,13.6,.74,calc],[75.44,14.3,.61,ivo]])b(g,co,0,y,0,w,h,w,M)
 for(let i=0;i<4;i++){
  let a=face(g,0,0,i*PI/2)
  for(let j=-2;j<=2;j++){
   b(a,0xb95c36,j*2.79,27.24,6.08,j===2||j===-2?.89:.59,51.75,.46,B)
   if(j<2)form(a,'a',0xb95c36,1.395+j*2.79,51.5,6.1,2.79,1.4,.36,B)
  }
  for(let j=0;j<10;j++)b(a,0x3f2821,(i===3?-1:1)*(j%2?4.18:1.39),4.4+j*4.94,6.058,.42,1.06,.12)
  loggia(a,-5.75,56.15,5.72,4,2.875,10.43,'a',ivo,1.02)
  for(let j=0;j<25;j++)b(a,calc,-6.25+j*.52,67.78,6.7,.29,.34,.53,M)
  b(a,0x936246,0,71.63,6.42,9.86,5.16,.12,B)
  b(a,calc,0,70.06,6.56,5.81,.32,.28,M)
  e(a,calc,.13,71.15,6.64,1.52,.66,.18,M)
  for(let k of both){
   e(a,ivo,k*1.23,71.94,6.63,1.43,.39,.17,M,[0,0,k*.51])
   b(a,limestone,k*5.74,71.57,6.48,.53,5.84,.53,M)
   for(let j=0;j<3;j++)b(a,calc,k*(1.25+j*.31),71.58+.12*j,6.69,.39,1.5,.26,M,[0,0,k*.51])
  }
  e(a,ivo,0,72.3,6.78,.56,.65,.23,M)
 }
 for(let k of [-3,0,3]){
  b(g,ash,k,63.1,0,.51,.52,11,D)
  form(g,'bell',0x64522b,k,61.53,.34,1.48,3.25,1.48,I)
  c(g,0x635239,k,60.14,.34,1.72,.24,1.72,I)
  e(g,ash,k,59.96,.34,.39,.61,.39,I)
 }
 add(g,'roof',patina,0,85.47,0,9.29,19.56,9.29,I)
 for(let k of both)for(let j of both)rod(g,calc,[6.57*k,75.61,6.57*j],[0,95.25,0],.18,M)
 c(g,brass,0,95.25,0,.23,1.4,.23,I)
 egg(g,brass,0,95.57,0,.57,.57,.57,I);egg(g,0xffcb55,0,96.9,0,.36,1.14,.26,lit)
 for(let k of both)e(g,0xffcd6c,k*.5,97.33,0,.28,1.12,.19,lit,[0,0,-k*.44])
 egg(g,gold,0,98.26,0,.25,.3,.25,lit)
 b(g,rose,7,4.14,0,2.28,8.28,14.6,M)
 let f=face(g,9,0,PI/2);loggia(f,-6.66,.5,0,3,4.44,5.9,'a')
 b(f,calc,0,7.8,-.48,14.5,2.65,2.13,M)
 b(f,ivo,0,9.18,-.48,15,.32,2.46,M)
}

function ducale(p){
 // U-shaped upper halls over two open orders, pierced tracery, pale chequered Verona stone.
 let g=face(p,-91,3154,0,1.02)
 for(let [x,z,a,n] of [[0,36.5,0,17],[-39.1,0,-PI/2,16],[39.1,0,PI/2,16],[0,-36,PI,17]]){
  let f=face(g,x,z,a),w=n*4.6
  b(f,0xb79073,0,7,-10.75,w,14,13,B)
  b(f,rose,0,20.35,-8.17,w,13.23,17.4,M)
  cap(f,0,26.94,-8.22,w+.4,18.14,3.46,0xab9884)
  for(let i=0;i<n;i++){
   let xx=(i+.5)*4.6-w/2
   b(f,dark,xx,3.14,-4.17,1.64,4.76,.21)
   b(f,calc,xx,11.1,-4.17,1.73,3.16,.21,M)
   b(f,lead,xx,11.16,-4.04,1.43,3.01,.21,I)
  }
  loggia(f,-w/2,0,0,n,4.6,7,'g')
  b(f,calc,0,7.18,-1.23,w+.42,.38,4.22,M)
  loggia(f,-w/2,7.32,0,2*n,2.3,11.91-7.32,'g',ivo,.75)
  b(f,ivo,0,12.71,0,w,1.73,.8,M)
  for(let i=0;i<=n*2;i++){
   let xx=2.3*i-w/2
   for(let k=0;k<4;k++)e(f,0x433830,xx+.32*cos(k*PI/2),12.66+.32*sin(k*PI/2),.42,.31,.31,.041)
   form(f,'ring',calc,xx,12.66,.49,.705,.705,.69,M)
   form(f,'gable',ivo,xx,27.28,.13,1.61,1.41,.78,M)
   e(f,calc,xx,27.68,.32,.32,.32,.38,M)
   if(i%2===0)c(f,ivo,xx,27.88,-.1,.13,1.97,.13,M)
   for(let j=0;j<5;j++)if(i<n*2 && (i>0||j%2))b(f,col(calc,.96),xx+(j%2?1.15:0),15.36+j*2.34,.56,1.46,1.46,.084,M,[0,0,PI/4])
  }
  for(let y of [8.4,13.53,26.89])b(f,ivo,0,y,.08,w+.8,.41,1.64,M)
  for(let k of both)for(let i=1;i<=3;i++){
   let a=k*i*10.26
   slit(f,a,17.12,.71,3.14,5.06,0x333235,'g')
   for(let j=-2;j<=2;j++)b(f,lead,a+j*.5,19.14,.88,.05,3.9,.12,I)
  }
  spit(f)
 }
 function spit(f){
  b(f,calc,0,19.96,.68,6.15,11.82,.54,M)
  slit(f,0,15.13,1.04,4.2,8.53,0x352c2c,'f')
  for(let k of both){c(f,ivo,k*3.19,20.23,.94,.36,12.19,.36,M);cone(f,calc,k*3.19,27.66,.94,.59,3.42,.59,M)}
  b(f,ivo,0,15.12,1.6,7.67,.46,3.41,M)
  b(f,ivo,0,16.52,3.15,7.72,.19,.24,M)
  for(let j=-9;j<=9;j++)c(f,calc,j*.41,15.76,3.15,.085,1.38,.085,M)
  form(f,'gable',ivo,0,24,1.23,6.54,4.7,.61,M)
  crest(f,0,29,1.15,1)
 }
}
function basilica(p){
 let g=face(p,-101,3083,-PI/2,1.02)
 b(g,0xb78668,0,10.86,0,28.5,21.74,72,B)
 b(g,0xc0906d,0,11,0,59,22,26.58,B)
 for(let k of both)for(let j of both){
  b(g,0xc8987c,k*21.36,8.92,j*21,16.03,17.91,17,B)
  cap(g,k*21.36,17.9,j*21,16.2,17.31,2.01,lead)
 }
 for(let i=0;i<3;i++){
  let a=face(g,0,0,[0,PI/2,-PI/2][i]),z=i?30:36
  b(a,calc,0,8,z-3.5,58,16,6.96,M)
  for(let j=-2;j<=2;j++){
   let x=j*11.3,w=j?8.29:10.46,h=j?11.04:12.61
   slit(a,x,0,z,w,h,0x382824,'a',ivo)
   slit(a,x,.5,z+.19,w*.79,h-1.76,0x593c2c,'a',0xb0875c)
   for(let k of both)for(let l=0;l<3;l++){
    let xx=x+k*(w*.48+l*.31)
    c(a,l===1?rose:ivo,xx,3.53,z+.61,.154,6.91,.154,M)
    c(a,calc,xx,6.81,z+.61,.25,.27,.25,M)
   }
   b(a,0x2f2824,x,3.57,z+.32,w*.58,6.87,.28)
   let u=j?5.46:7.21
   form(a,'ad',calc,x,16,z-1.71,11.31,u,3.71,M)
   form(a,'ad',j?0x9c6a32:0x2e3c3c,x,16,z+.23,9.63,u*.86,.19)
   form(a,'ar',ivo,x,16,z+.39,9.63,u*.88,.32,M)
   form(a,'fr',brass,x,16,z+.61,10,u*1.25,.3,I)
   for(let j=-4;j<=4;j++)c(a,j===0?brass:calc,x+j*.93,16+u*(1.31-abs(j)*.15),z+.14,.12,1.61,.13,I)
   for(let k of both){let xx=x+k*5.6;c(a,ivo,xx,18,z,.39,7,.39,M);cone(a,calc,xx,23.18,z,.61,4.29,.61,M);crest(a,xx,25.46,z,.61)}
   crest(a,x,17.24+u*1.42,z,1.31)
  }
  b(a,ivo,0,13.68,z+.36,59,.67,2.86,M)
  b(a,calc,0,14.94,z+1.49,59,.2,.19,M)
  for(let j=-61;j<=61;j++)c(a,calc,j*.48,14.42,z+1.47,.063,1.09,.063,M)
 }
 for(let [x,z,u,y] of [[0,0,11.47,26.5],[0,-22.7,9,24],[0,22.7,9.4,24],[-21,0,8.46,23],[21,0,8.46,23]]){
  c(g,calc,x,y-2.56,z,u,5.42,u,M)
  for(let i=0;i<24;i++){let a=i*PI/12;b(g,0x554940,x+u*sin(a),y-1.79,z+u*cos(a),.89,2.32,.18,'base',[0,a,0])}
  dome(g,x,y,z,u,u*1.05,0x849393,24)
 }
}
function arcades(p,x,z,angle,n,d=15){
 let g=face(p,x,z,angle,1),w=n*4.12
 b(g,0xd2bfa4,0,9,-d*.5-2,w,18,d,M)
 for(let y of [0,6,12]){
  loggia(g,-w/2,y,0,n,4.12,5.6,'a',calc)
  b(g,ivo,0,y+5.87,-.6,w+1,.48,3.67,M)
  for(let j=0;j<n;j++){
   let u=j*4.12-w*.5+2.06
   b(g,0x43332b,u,y+2.7,-1.98,2.52,5,.24)
   if(y)for(let k of both)b(g,calc,u+k*1.61,y+.63,.27,.22,1.26,.35,M)
  }
 }
 cap(g,0,18,-d*.5-1.16,w+.6,d+3.59,3.13)
 for(let i=0;i<n;i++){
  let a=(i+.5)*4.12-w*.5
  e(g,calc,a,18.78,.07,.36,.79,.31,M)
  b(g,ivo,a,18.15,.07,.88,.41,.89,M)
  if(i%3===0)b(g,cotto,a,20,-10,.93,4.27,1.05,B)
 }
}
function lamp(g,x,z,k=1){
 c(g,teal,x,3,z,.092,4.25,.092,I)
 for(let [y,w,h] of [[1.36,.26,.56],[1.81,.15,.8],[4.77,.19,.21]])c(g,teal,x,y,z,w,h,w,I)
 for(let j=-k;j<=k;j++){
  let q=4.8-.43*abs(j),xx=x+j*.55
  rod(g,teal,[x,4.02,z],[xx,q+.13,z],.046,I)
  form(g,'pot',0xffc79c,xx,q+.42,z,.21,.56,.21,lit)
  cone(g,teal,xx,q+.8,z,.27,.26,.27,I)
  c(g,teal,xx,q+.98,z,.054,.23,.054,I)
 }
}
function piazza(p){
 land(p,-320,-46,3027,3206)
 bellTower(p,-160,3130);ducale(p);basilica(p)
 arcades(p,-170.9,3166,PI/2,14,18)
 arcades(p,-242,3118,PI,33,15)
 arcades(p,-233,3049,0,41,15)
 arcades(p,-302.5,3083,PI/2,16,14)
 let g=face(p,-145,3200)
 for(let i=0;i<14;i++)b(g,calc,-5-i*11,1.042,-117,.46,.05,65,M)
 for(let i=0;i<4;i++)b(g,calc,-84,1.04,-138+i*14.2,143,.05,.49,M)
 for(let k of both){
  let x=k*9.6
  for(let j=0;j<3;j++)b(g,calc,x,1.22+j*.41,-4,5.66-j*.64,.41,5.66-j*.64,M)
  c(g,limestone,x,8.74,-4,.84,13.61,.84,M);form(g,'pot',calc,x,15,-4,1.43,1.33,1.43,M)
  b(g,ivo,x,15.83,-4,3.32,.53,3.32,M)
  e(g,k>0?teal:calc,x,17.12,-4,k>0?1.52:.49,k>0?.68:1.38,.61,I)
  if(k>0)for(let j of both)e(g,teal,x+.05,17.97,-4+j*.68,.58,1.05,.13,I,[j*.53,0,.57])
 }
 for(let i=0;i<3;i++){
  c(g,brass,-6-i*17,11.31,-109,.12,20.68,.12,I)
  let f=group(g,-6-i*17,20.64,-109)
  for(let k=0;k<3;k++)b(f,[0x24713e,ivo,0xbc2622][k],k*1.61+.82,-1.46,0,1.63,3,.047,cloth)
  animate(f,t=>{f.rotation.y=.54+.28*sin(t*2+i)})
 }
 for(let i=0;i<24;i++)lamp(p,-314+i*11.24,3204)
 for(let i=0;i<319;i++){
  let z=r(3192,3205),x=r(-312,-48)
  if(i<115){z=r(3051,3114);x=r(-300,-153)}
  else if(i<195){z=r(3121,3190);x=r(-168,-132);if(z<3143)x=r(-151,-132)}
  mark(p,x,1.02,z)
 }
 for(let i=0;i<14;i++){
  let x=-313+i*8.41
  c(p,ash,x,2.46,3188,.055,2.9,.055,D)
  cone(p,i%3?ivo:0x995337,x,3.83,3188,2.82,1.14,2.82,cloth)
  c(p,ivo,x,1.87,3188,.79,.13,.79)
  for(let k of both)mark(p,x+k*1.13,1,3188)
 }
}

// The Grand Canal is laid out by chaining landward and seaward bank surveys.
const delta=[[2250,-322,46],[2350,-376,34],[2450,-491,30],[2540,-542,28],[2620,-519,31],[2700,-425,30],[2780,-332,23],[2842,-300,16],[2860,-300,14.4],[2878,-300,16],[2920,-321,23],[2980,-369,29],[3030,-390,32],[3110,-395,34],[3168,-377,38],[3207,-359,39],[3240,-340,48]]
function canal(z,k=0){
 let i=1;while(i<delta.length-1&&z>delta[i][0])i++
 let [a,x,w]=delta[i-1],[b,u,v]=delta[i]
 return mix(x+k*w,u+k*v,cl((z-a)/(b-a)))
}
function field(p,x1,x2,z1,z2,dx=23,dz=24,sz=1){
 let m=max(1,Math.round((x2-x1)/dx)),n=max(1,Math.round((z2-z1)/dz)),w=(x2-x1)/m,d=(z2-z1)/n
 for(let j=0;j<n;j++)for(let i=0;i<m;i++){
  let h=r(8.8,18.84)*sz,x=x1+w*(i+.5),z=z1+d*(j+.5),W=w-r(.46,3.3),L=d-r(1,4.11),a=r(-.07,.07),top=r(1.37,3.37)
  if(rand()<.061){garden(p,x,z,W*.42);continue}
  b(p,pick(stucco),x,h*.5+.86,z,W,h,L,town,[0,a,0])
  b(p,calc,x,h+.86,z,W+.29,.44,L+.32,'base',[0,a,0])
  cap(p,x,h+.97,z,W+.7,L+.73,top,pick(clay),a,'base')
  if(rand()<.87){
   let X=x+r(-.38,.38)*W,Z=z+r(-.28,.28)*L,y=h+top+1.4
   b(p,pick(stucco),X,y-1.18,Z,1.16,2.8,.88,B,[.082,0,r(-.11,.11)])
   b(p,0x803e29,X,y+.33,Z,1.47,.28,1.21)
  }
  if(rand()<.27)b(p,pick([lead,0x44423d,calc]),x-.21*W,h+1.1+top*.61,z+.19*L,2.27,.31,1.74,I,[.26,a,0])
 }
}
function pine(p,x,y,z,s=1){
 c(p,ash,x,y+2*s,z,.19*s,4*s,.19*s,D)
 for(let j=0;j<3;j++)form(p,'pine',pick([0x334e28,0x335331,0x162f20]),x+r(-.5,.5),y+(4.3+j*1.74)*s,z+r(-.37,.37),s*(1.72-.28*j),s*3.17,s*(1.7-.22*j),'leaf')
}
function garden(p,x,z,radius=6,y=1){
 for(let j=0;j<6;j++){
  let a=r(-PI,PI),X=x+cos(a)*radius*.6,Z=z+sin(a)*radius*.6,h=r(3.52,8.32)
  c(p,ash,X,y+h*.4,Z,.21,h*.8,.21,D)
  for(let k=0;k<6;k++)add(p,k>1?'vebush':'p',pick([0x657034,0x476235,0x475e2d,0x697d45]),X+r(-1.3,1.3),y+h+r(-1.29,1.29),Z+r(-1.3,1.3),r(1.28,2.64),r(1.2,2.6),r(1.5,2.57),'leaf')
 }
}
function chimney(p,x,y,z){
 let g=face(p,x,z,0,y);g.rotation.z=r(-.092,.092)
 b(g,pick(stucco),0,.42,0,.82,2.51,.82,B)
 form(g,'pot',0xb26544,0,2.03,0,.67,.88,.67,B)
 c(g,0x793f30,0,2.54,0,.73,.12,.73,B)
 c(g,pitch,0,2.607,0,.55,.047,.55)
}
function palazzo(p,w=19,d=14,N=4,tone=pick(stucco),fancy=0){
 // Axial water gate, piano nobile, bipartite lancets, eaves, balcony.
 let h=N*3.71+1.18,shutter=pick([teal,0x3a5547,0x505633,0x6c3c2c,0x69322b]),kt=pick(['g','a','f'])
 b(p,tone,0,h*.5+.5,-.5*d-.47,w,h-1,d-.94,town)
 b(p,tone,0,h*.5+.5,-.59,w,h-1,1.18)
 b(p,col(tone,.71),0,1.56,-.17,w,.98,.64,B)
 b(p,calc,0,h-.16,-d/2,w+.41,.46,d+.32,M)
 cap(p,0,h,-d/2,w+.81,d+.93,2.31)
 for(let k of both){
  chimney(p,w*.35*k,h+1.95,-d*r(.32,.55))
  b(p,calc,k*(w/2-.21),h*.5+.5,.07,.28,h-1,.31,M)
 }
 slit(p,0,1,.06,2.47,3.57,0x43322a,'a',limestone)
 let n=max(3,floor(w/3.02)),dx=(w-1.57)/n
 for(let l=0;l<N;l++){
  let y=1.73+3.71*l
  if(l===1||l===N-1)b(p,calc,0,y-.44,.083,w,.19,.4,M)
  for(let j=0;j<n;j++){
   let x=(j-(n-1)*.5)*dx
   if(l===0&&abs(x)<2.26)continue
   let grand=l===1&&abs(x)<w*.29,h=grand?2.91:l===N-1?1.79:2.24,shade=pick([0x35413f,0x6b8586,0x855e46,0x28292b,0x364853,0x443432,0x272123])
   if(grand){
    for(let k of both)slit(p,x+k*.567,y,.127,.943,h,shade,kt)
   }else{
    b(p,limestone,x,y+h/2,.025,1.54,h+.23,.24,M)
    b(p,shade,x,y+h/2,.17,1.32,h,.11)
    b(p,calc,x,y,.26,1.68,.145,.48,M)
    let closed=rand()<.16
    for(let k of both){
     let a=closed?.32:.958,ang=closed?.02:r(-.46,.1)*k
     b(p,shutter,x+a*k,y+h/2,.296,.63,h,.09,D,[0,ang,0])
     if(fancy)for(let u of [-.4,.39])b(p,col(shutter,.6),x+a*k,y+h*(u+.5),.36,.61,.061,.056,D,[0,ang,0])
    }
   }
   if(fancy){
    b(p,calc,x,y+h*.47,.23,.046,h*.96,.063,D)
    b(p,calc,x,y+h*.66,.23,1.32,.057,.065,D)
    if(rand()<.27)planter(p,x,y+.1,.49)
   }
  }
 }
 let bw=w*.55
 b(p,ivo,0,5.34,.63,bw,.24,1.46,M)
 b(p,calc,0,6.19,1.31,bw,.173,.15,M)
 for(let i=-floor(bw*1.13);i<=floor(bw*1.13);i++)c(p,calc,i*.44,5.78,1.3,.068,.84,.068,M)
 if(fancy){
  trim(p,w,d,h)
  for(let i=0;i<48;i++)b(p,calc,(i-23.5)*w/48,h-.45,.18,w/86,.32,.42,M)
  for(let k of both)c(p,0x7b5a3b,k*(w/2-.17),h*.5,.36,.063,h,.063,I)
 }
}
function planter(g,x,y,z){
 b(g,cotto,x,y,z,1.38,.22,.26,B)
 for(let i=0;i<11;i++){
  let q=x+r(-.62,.62),h=r(.23,.42)
  e(g,pick([0x36602b,0x485b27,0x626b23]),q,y+h*.51,z,.19,.21,.22,'leaf')
  e(g,pick([0xbc1a25,0xff5134,0x9d1539,0xffefd1]),q,y+h,z+.087,.104,.094,.105,cloth)
 }
}
let bankTop=[],bankWall=[]
function canalBank(p,k,z1,z2,outer){
 let x1=canal(z1,k),x2=canal(z2,k)
 let f=u=>mix(x1,x2,u);frontages.push([z1,z2,x1,x2,outer])
 let points=[[outer,1.02,z1],[x1,1.02,z1],[x2,1.02,z2],[outer,1.02,z2]]
 for(let a of [0,1,2,0,2,3])bankTop.push(...points[a])
 for(let [x,y,z] of [[x1,-5,z1],[x2,-5,z2],[x1,.97,z1],[x2,-5,z2],[x2,.97,z2],[x1,.97,z1]])bankWall.push(x,y,z)
 let x=f(.5),z=(z1+z2)*.5,g=face(p,x,z,atan2(-k*(z2-z1),k*(x2-x1)))
 let L=Math.hypot(x1-x2,z1-z2),w=abs(x-outer)
 b(g,limestone,0,.89,-.29,L+.18,.27,.82,M)
 b(g,0x39503d,0,.22,.01,L,.41,.14,W)
 if(w>22&&L>14&&!(z1>=3168&&k<0)){
  let n=max(1,Math.round(L/19))
  for(let i=0;i<n;i++){
   let u=L*((i+.5)/n-.5),d=min(18,w-12)
   let a=face(g,u,-r(3,5))
   if(z>2750&&z<2985)palazzo(a,L/n-1.14,d,pick([3,4,4,5]))
   else field(a,-L/n*.46,L/n*.46,-d,0,26,24)
   for(let j=0;j<3;j++)mark(g,u+r(-5,5),1.02,r(-2.63,-.37))
   c(g,ash,u,-.59,1.51,.19,6.38,.19,D)
  }
 }
}
function salute(p){
 let g=face(p,-453,3184,PI/2,1.02)
 form(g,'oct',calc,0,11,0,24,22,24,M)
 form(g,'oct',ivo,0,22,0,25,1.5,25,M)
 c(g,calc,0,29,0,15.5,14,15.5,M)
 for(let j=0;j<8;j++){
  let f=face(g,0,0,j*PI/4)
  b(f,ivo,0,9,22,15.9,18,5,M)
  slit(f,0,4,24.57,6.3,11.7,0x504539)
  form(f,'gable',calc,0,18,24,17.56,3.02,1.8,M)
  form(f,'gable',ivo,0,18,24.98,14,2.36,.32,M)
  for(let k of both){
   c(f,calc,k*6.84,9,24.73,.73,18,.73,M)
   slit(f,k*2.79,24,15.39,3.22,9,0x433b36)
   c(f,ivo,k*5.39,28.47,14.6,.78,13.13,.78,M)
   form(f,'ring',ivo,k*5.42,25.61,19.3,2.74,2.84,4.51,M,[0,PI/2,0])
   beam(f,[k*5.45,28.18,19.21],[k*5.45,33.72,14.31],1.13,1.08,ivo,M)
  }
 }
 dome(g,0,36,0,15.75,15.48,0x889899,24)
 c(g,calc,0,53,0,2.22,4.04,2.22,M)
 dome(g,0,55,0,2.7,2.9)
 b(g,calc,0,11,-32,25,22,28,M)
 dome(g,0,22,-33,10,11.31)
 for(let k of both){
  b(g,calc,k*9,16,-44,5.1,32,5.1,M)
  dome(g,k*9,32,-44,2.8,3.65)
 }
}
function rialto(p){
 let g=face(p,-300,2860)
 // Clear span 28.8 m. The intrados is circular, the flights of shop stairs meet at the central portico.
 let y=x=>sqrt(max(0,18.31**2-x*x))-10.88,deck=x=>9.22-.373*max(0,abs(x)-2)
 for(let j=-64;j<64;j++){
  let x=(j+.5)*.375,h=deck(x),lo=abs(x)<14.4?y(x):-2
  b(g,calc,x,(h+lo)/2,0,.389,h-lo,22,M)
  b(g,ivo,x,h+.054,0,.383,.132,22.37,M)
 }
 for(let k of both){
  for(let i=-23;i<=23;i++){
   let a=.887*i/23,x=18.31*sin(a),h=y(x)
   b(g,i%2?calc:ivo,x,h+.41,11.095*k,.71,.85,.46,M,[0,0,-a])
  }
  let f=face(g,0,k*6.78,k===1?0:PI)
  loggia(f,-2.32,9.26,0,1,4.64,5.06,'a',ivo,3.4,limestone)
  form(f,'gable',calc,0,14.38,0,5.86,2.18,4.01,M)
  form(f,'gable',ivo,0,14.36,2.08,4.59,1.59,.16,M)
  form(f,'ring',limestone,0,15.03,2.2,.387,.387,.81,M)
  for(let d of both){
   for(let j=0;j<6;j++){
    let x=d*(4.27+3.16*j),h=deck(x)
    b(f,calc,x,h+1.95,0,3.17,4.79,3.74,M)
    slit(f,x,h+.49,1.94,1.44,2.79,0x5a4531,'a',ivo)
    b(f,0x36403b,x,h+1.59,-1.92,2.77,3.22,.11)
    b(f,pick([teal,0x8e3828,0xa5522b]),x,h+3.12,-2.34,3.16,.11,1.12,cloth,[-.29,0,0])
    mark(f,x,h+.16,3.08)
   }
   b(f,clay[0],d*12.13,9.89,0,20.81,.41,4.36,TILE,[0,0,-d*.355])
   for(let j=0;j<50;j++){
    let x=(j+.5)*.48*d
    c(f,ivo,x,deck(x)+.62,4.15,.113,1.03,.113,M)
    b(f,ivo,x,deck(x)+1.15,4.15,.54,.24,.34,M,[0,0,abs(x)>2?-d*.35:0])
   }
  }
 }
 for(let k of both){b(g,limestone,k*18.72,.18,0,8.69,1.64,22.12,M);for(let i=0;i<23;i++){let x=r(2,22)*k;mark(g,x,deck(x)+.18,r(-4.21,4.21))}}
}

function sestieri(p){
 for(let k of both)for(let j=1;j<delta.length;j++){
  let z1=delta[j-1][0],z2=delta[j][0],X=canal(z1,k),Z=canal(z2,k)
  if(z1>=3030&&k>0){
   if(z1>=3207)continue
   canalBank(p,k,z1,min(z2,3206),-319.93);continue
  }
  if(z1>=3030&&k<0){
   if(z1>=3207)continue
   canalBank(p,-1,z1,z2,-431);continue
  }
  let outer=k<0?-759-77*sin((z1-2250)*.0034):-64-26*cos(z1*.021)
  let edge=k<0?min(X,Z)-30:max(X,Z)+30
  let l=min(edge,outer),h=max(edge,outer)
  let q=j%2===1&&z2-z1>45?7:1
  canalBank(p,k,z1+q,z2,edge)
  let n=Math.ceil((h-l)/120)
  for(let i=0;i<n;i++){
   let u=mix(l,h,i/n),v=mix(l,h,(i+1)/n)-(i+1<n?7:0)
   land(p,u,v,z1+q,z2)
   field(p,u+1.8,v-1.8,z1+q+.9,z2-1.16,23,21)
   if(i+1<n&&z2-z1>24){
    let z=z1+q+7
    form(p,'a',calc,v+3.5,1.1,z,7,1.6,3.45,M)
    for(let k of both)b(p,calc,v+3.5+5.38*k,1.89,z,4.86,.46,3.52,M,[0,0,-k*.377])
   }
  }
 }
 land(p,-817,-431,3029,3070);land(p,-817,-557.65,3085,3148);land(p,-549.35,-431,3085,3148);land(p,-557.65,-549.35,3089,3148)
 land(p,-782,-506,3156,3214);land(p,-498,-431,3156,3214)
 field(p,-812,-621,3032,3067);field(p,-812,-621,3088,3147)
 field(p,-498,-431,3030,3069);field(p,-498,-431,3089,3147)
 field(p,-777,-511,3159,3210)
 field(p,-617,-502,3030,3051,16,19);field(p,-617,-502,3121,3146,17,18)
 for(let x of [-749,-671,-475]){
  let g=face(p,x,3077.5,PI/2)
  form(g,'a',calc,0,1.06,0,15,2.86,3.87,M)
  for(let k of both)b(g,limestone,k*9.77,2.66,0,6.38,.52,3.87,M,[0,0,-k*.49])
 }
 for(let [v,hue,type] of [[bankTop,0xbda68a,'base'],[bankWall,0x716555,B]])mesh(p,geo(v,Array.from({length:v.length/3},(_,i)=>i)),hue,type)
 salute(p);rialto(p)
 // Royal gardens and the old Zecca are separate from the square-facing Procuratie.
 for(let i=0;i<13;i++)garden(p,-306+i*7,3150+r(-4,7),4.75)
 for(let j=0;j<5;j++)palazzo(face(p,-303+j*19.37,3180),19.22,r(13,15),[4,3,5,3,4][j],pick(stucco),1)
 arcades(p,-202,3192,0,6,15)
 let m=face(p,-182,3195)
 for(let i=-2;i<=2;i++)for(let j=0;j<3;j++)slit(m,i*3.57,1.54+j*5.99,.072,2.23,4.38)
 for(let i=0;i<36;i++)for(let j=0;j<3;j++)slit(p,-309+i*3.83,2.5+j*5.28,3135.03,1.78,3.28,0x433634,'a')
 let side=face(p,-319.61,3083,-PI/2);for(let i=-7;i<=7;i++)for(let j=0;j<3;j++)slit(side,i*4.31,2.34+j*5.19,0,1.76,3.16)
}
function isole(p){
 // Murano glassworks and their loading yards.
 for(let [x,z,w,d] of [[370,2685,221,90],[351,2792,200,82],[546,2711,92,162],[342,2900,186,74],[523,2866,136,105],[155,2774,151,177],[199,2589,184,135],[392,2573,154,94]]){
  land(p,x-w*.5,x+w*.5,z-d*.5,z+d*.5)
  if(z!==2792)field(p,x-w*.5+5,x+w*.5-5,z-d*.5+4,z+d*.5-7,20,21,.83)
  else for(let i=0;i<6;i++){
   let u=x-76+i*30
   b(p,clay[0],u,6,z,27,10,68,B)
   form(p,'gable',cotto,u,11,z,27,4,68,B)
   for(let k of both)b(p,lead,u+k*7,13,z,14.69,.37,69,I,[0,0,-k*.29])
   for(let j=-2;j<=2;j++){
    b(p,pitch,u+j*4.7,4.4,z+34.03,4.19,6.7,.26)
    b(p,0xe87028,u+j*4.7,4.31,z+34.21,3.67,5.91,.15,lava)
    for(let h=0;h<4;h++)b(p,ash,u+j*4.7,2.55+h*1.41,z+34.34,3.75,.09,.18)
   }
   let h=r(17,31)
   c(p,cotto,u-8,h*.51,z-19,1.47,h,1.47,B);c(p,calc,u-8,h,z-19,1.65,1.04,1.65,M)
   for(let j=0;j<8;j++)mark(p,u+r(-12,12),1.02,z+37)
  }
 }
 // Isola di San Michele.
 land(p,124,358,2991,3160)
 for(let k of both){
  b(p,0x9f4a32,241,2.59,3075.5+k*83,231,3.29,1.35,B)
  b(p,calc,241,4.23,3075.5+k*83,232,.26,1.62,M)
  b(p,0xab5c3b,241+k*115,2.59,3075.5,1.6,3.3,166,B)
  b(p,calc,241+k*115,4.23,3075.5,1.8,.26,166,M)
  for(let x=143;x<350;x+=4.68)pine(p,x,1.02,3075.5+k*75,r(.82,1.58))
 }
 for(let i=0;i<19;i++)for(let j=0;j<18;j++){
  let x=153+i*10,z=3016+j*7
  if(i%5===0)pine(p,x,1,z,1.3)
  else {b(p,limestone,x,1.26,z,3,.71,2.45,M);b(p,calc,x,1.84,z+.63,2.38,1.72,.44,M)}
 }
 let ch=face(p,147,3154)
 b(ch,calc,0,6.6,-18,22,11.2,36,M);cap(ch,0,12,-18,23,38,4)
 form(ch,'ad',ivo,0,12,0,21,5,.7,M);slit(ch,0,1.32,.419,4.41,7.24)
 for(let j=-2;j<=2;j++)c(ch,ivo,j*4.8,6.72,.59,.38,11,.38,M)
 // A second cluster tapers to a long low causeway into the station.
 for(let k of both){
  land(p,k<0?-235:7,k<0?-7:246,1434,1672)
  field(p,k<0?-229:73,k<0?-56:239,1440,1665,27,31,.74)
  b(p,limestone,k*13,4,1556,20.18,7.11,213)
  for(let j=0;j<31;j++){
   let z=1451+j*6.89
   b(p,lead,k*11,10.88,z,.39,7,.37,I)
   b(p,calc,k*12.5,14.16,z,18.24,.21,6.81,I,[0,0,k*.12])
   for(let i=0;i<2;i++)mark(p,k*r(4.7,13),7.59,z+r(-3,3))
  }
 }
 for(let i=0;i<2300;i++){
  let z=r(571,3162),x=r(-1,1)*(z*.391-16),y=arcipelago(x,z)
  if(y>.02&&!(z>2250&&abs(x)<854)&&!(z>1425&&z<1678&&abs(x)<255)){
   if(y>.41&&rand()<.35)pine(p,x,y,z,r(.54,1.09))
   else for(let j=0;j<5;j++)form(p,'salt',pick([0x798246,0x646e37,0x988340]),x+r(-2,2),y,z+r(-2,2),r(.65,2.64),r(.37,1.44),r(.97,2.3),'leaf')
  }
 }
}

// Boats are built around their lines. The asymmetric gondola is 10.86 m long.
function hullDesign(){
 function hull(key,N,line){
  let pos=[],idx=[]
  for(let j=0;j<=N;j++){
   let ring=line(j/N)
   for(let i=0;i<ring.length;i++){
    let a=pos.length/3;pos.push(...ring[i])
    if(j>0&&i>0)idx.push(a-1,a-ring.length,a,a-1,a-1-ring.length,a-ring.length)
   }
  }
  geos['ve'+key]=geo(pos,idx)
 }
 hull('gondola',44,t=>{
  let [x,h,z,u]=gond(t),ring=[]
  for(let i=-4;i<=4;i++){
   let k=i/4
   ring.push([x+k*u*(1.5-.5*k*k),h-(.55+.11*cos(t*TAU))*(1-k**4),z])
  }
  return ring
 })
 hull('deck',44,t=>{let [x,h,z,u]=gond(t);return [[x-u,h,z],[x+u,h,z]]})
 hull('boat',36,t=>{
  let z=(t-.5),r=.5*pow(1-(2*t-1)**6,.54),q=.07*(2*t-1)**4
  return [[-r,.5+q,z],[-r,-.18,z],[-r*.68,-.46,z],[r*.68,-.46,z],[r,-.18,z],[r,.5+q,z],[-r,.5+q,z]]
 })
 shape('ferro',[[0,0],[.14,.19],[.15,.52],[.11,.69],[.1,.82],[.18,.94],[.26,.97],[.22,.88],[.19,.86],[.23,.78],[.39,.83],[.49,1.05],[.32,1.21],[.17,1.2],[.08,1.11],[.01,.92],[.065,.54],[.065,.36],[-.02,.18],[-.14,.12],[-.18,.015],[-.05,-.04]])
}
function gond(t){
 let k=2*t-1
 return [.114*(1-k*k),.381+.52*k**4+.21*k**18,k*5.43,.718*max(0,1-k*k)**.76]
}
function gondola(p,details=0,cover=0,working=false){
 form(p,'gondola',pitch,0,0,0,1,1,1,I)
 if(cover)form(p,'deck',cover,0,.025,0,1.012,1.031,.94,cloth)
 else form(p,'deck',0x392519,0,-.159,0,.84,.88,.8,D)
 let fer=face(p,0,5.25,-PI/2,.69)
 form(fer,'ferro',0xc0c7c4,0,0,0,1,1,.035,I)
 for(let j=0;j<6;j++)b(fer,0xb5c0be,.237,.326+j*.082,0,.224,.037,.037,I)
 b(fer,0xa4b6b5,-.026,.492,0,.259,.05,.035,I)
 if(details){
  for(let k of both){
   let ps=seq(45,t=>{let [x,h,z,u]=gond(t);return [x+k*u,h,z]})
   path(p,0x44332a,ps,.044,D)
   path(p,working?0xa96439:brass,ps.map(([x,h,z])=>[x,h-.045,z]),.016,I)
   path(p,0x171418,ps.map(([x,h,z])=>[x*.979,h+.036,z]),.019,W)
  }
  for(let i=0;i<22;i++){
   let [x,h,z,u]=gond((1+i)/24)
   let shade=working?pick(planks):0x392722
   b(p,shade,x,h-.19,z,1.61*u,.081,.078,D)
   for(let k of both)beam(p,[x+k*.63*u,h-.229,z],[x+k*.95*u,h+.016,z],.043,.054,shade)
  }
 }
 if(!cover&&!working){
  for(let j of [-1.07,1.16]){
   b(p,0x8f1b21,.08,.36,j,1.2,.16,.5,cloth)
   b(p,0x9c2029,.08,.61,j-.22,1.13,.51,.14,cloth,[.14,0,0])
   for(let k of both)e(p,brass,k*.47+.08,.87,j-.19,.073,.071,.077,I)
  }
  for(let i=0;i<2;i++)mark(p,.08+(i-.5)*.54,-.031,-.98,.9,0)
  b(p,pitch,0,.397,-3.82,.81,.09,1.33,D)
  person(p,0,.441,-3.71,1,ivo,skin,0)
  c(p,0xd5ad63,0,2.146,-3.71,.29,.043,.29,D)
  c(p,0xd8af5f,0,2.19,-3.71,.16,.11,.16,D)
  c(p,0x9d1b1f,0,2.19,-3.71,.161,.044,.161)
  for(let j=0;j<5;j++)e(p,ink,0,1.36+j*.096,-3.71,.242,.043,.167)
  let f=group(p,.6,1.06,-3.41)
  rod(f,0x985929,[-.46,.55,.16],[1.72,-1.2,1.12],.041,D)
  e(f,0xbb8250,1.59,-1.09,1.04,.102,.37,.051,D,[0,-.43,.87])
  animate(f,t=>{f.rotation.y=.31+.61*sin(t*1.72);f.rotation.z=.12*cos(t*1.72)})
 }
}
function poles(p,x,z,h=3.17,co=0x9e2421,details=false){
 let g=face(p,x,z)
 c(g,co,0,(h-1)*.5,0,.157,h+1,.157,D)
 cone(g,0xbda67b,0,h+.21,0,.197,.43,.197,I)
 c(g,ivo,0,h,0,.194,.079,.194,M)
 c(g,0x3c4b35,0,-.133,0,.17,.79,.17,W)
 if(details){
  form(g,'stripe',ivo,0,.21,0,1,h-.54,1,D)
  for(let j=0;j<6;j++)form(g,'ring',0x9d7545,0,.65+j*.043,0,.191,.19,.2,D,[PI/2,0,0])
 }else for(let j=.41;j<h-.14;j+=.62)c(g,ivo,0,j,0,.162,.25,.162,D,[.39,0,0])
}
let wakeSurface
function wake(p,l,w,s=1){
 // A moving bow wave, overlapping divergent crests and a separate aerated screw race.
 // Retain a foamy core near the boat but tear it into filaments down the wake.
 if(!wakeSurface)wakeSurface=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   uniform float tm;
   attribute vec3 crest;
   varying vec3 q;
   varying vec2 at;
   varying vec3 meta;
   varying float cameraD;
   void main(){
    vec3 v=position;
    float speed=tm*(1.88+crest.x*.53);
    float k=sin(uv.y*52.-speed+crest.x*3.05);
    float breakwater=sin(uv.y*124.-speed*1.63+uv.x*11.4);
    float peak=max(0.,1.-pow(abs(uv.x*2.-1.),.64));
    v.x+=(.08*breakwater+.26*k)*crest.z*(.31+uv.y);
    v.y+=crest.z*(.026+.157*peak*(1.-uv.y)*(.74+.4*k)+.03*breakwater);
    q=v;at=uv;meta=crest;
    vec4 eye=modelViewMatrix*vec4(v,1.);
    cameraD=-eye.z;
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   uniform sampler2D seedTex;
   uniform float tm;
   varying vec3 q;
   varying vec2 at;
   varying vec3 meta;
   varying float cameraD;
   vec3 grain(vec2 p){return texture2D(seedTex,p/512.).rgb;}
   void main(){
    vec2 p=q.xz/max(.44,meta.z);
    float v=at.y,edge=abs(2.*at.x-1.);
    p.y+=tm*3.29;
    vec3 eddy=grain(p*vec2(1.46,.8)+meta.x*.91);
    vec3 ripple=grain(p*vec2(4.14,2.97)+3.89*eddy.br+vec2(tm*.32,0.));
    vec3 flecks=grain(p*vec2(36.,17.)+ripple.gb*2.);
    float noise=.42*eddy.r+.26*ripple.r+.16*flecks.g+.16*flecks.r;
    float coverage=smoothstep(.37,.697,noise+.24-.27*edge-.124*v);
    float seat=1.-smoothstep(.7,1.,edge);
    float froth=(.16+.65*coverage+.35*smoothstep(.61,.93,flecks.b))*seat;
    float fade=1.-smoothstep(.33,1.,v);
    float trail=meta.y*(.075+.82*coverage)*froth*fade*smoothstep(0.,.051,v);
    gl_FragColor=vec4(mix(vec3(.105,.33,.341),vec3(.811,.931,.924),.16+.81*noise),trail);
   }`
 })
 let pos=[],meta=[],uv=[],ix=[]
 function strip(k,j){
  let nx=8,nz=65
  for(let i=0;i<=nz;i++){
   let t=i/nz
   for(let m=0;m<=nx;m++){
    let u=m/nx,z=l*((k?.342:-.39)-t*(k?2.36:2.19))-j*3.7*s
    let edge=k*(w*(.28+.23*ss(.002,.17,t))+t*l*(.535-.074*j))
    let span=k?(1.63+.65*j)*s*(.56+.97*sin(PI*t)):w*(.49+.69*t)
    let a=pos.length/3
    pos.push(edge+(u-.5)*span,-.004+j*.014,z)
    uv.push(u,t);meta.push(j+.3*k,k?(j===0?1.16:.63):.91,s)
    if(i<nz&&m<nx)ix.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2)
   }
  }
 }
 strip(0,0)
 for(let k of both){strip(k,0);strip(k,1)}
 let geometry=geo(pos,ix)
 geometry.setAttribute('crest',new T.Float32BufferAttribute(meta,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 let m=new T.Mesh(geometry,wakeSurface);local(p,0,0,0,4200).add(m);m.renderOrder=3
 let splashes=local(p,0,0,0,455)
 for(let k of both)for(let i=0;i<52*s;i++){
  let z=r(-.63,.29)*l
  add(splashes,'p',pick([0x89c4c0,0xc4e5df,0x74a3a8]),k*(w*.53+r(-.19,.35)*s),r(.067,.27)*s,z,.057*s,r(.035,.14)*s,r(.045,.18)*s,F,[.49,r(-.6,.6),k*.29])
 }
 animate(splashes,t=>{splashes.scale.y=.77+.46*sin(9*t);splashes.position.z=.18*sin(5.3*t)})
}

function vaporetto(p,moving=true){
 let g=group(p),deckhands=local(g,0,2,0,1400)
 form(g,'boat',0x252729,0,.017,0,4.58,1.64,23.87,I)
 form(g,'boat',cream,0,.914,0,4.51,.54,23.55,I)
 form(g,'boat',0xe3ac30,0,.776,0,4.63,.15,23.8)
 b(g,0x383e3e,0,1.83,moving?-2.4:-1.56,4.04,1.6,moving?15.68:14)
 b(g,0x38555c,0,2.33,7.42,3.87,2.34,3.46)
 b(g,0xededdb,0,1.54,7.47,4.01,.86,3.66,I)
 b(g,0xfff1d5,0,3.29,-2.4,4.48,.31,16.46,I)
 b(g,0xfff4df,0,3.62,7.6,4.26,.31,4.18,I)
 for(let k of both){
  b(g,ivo,k*2.04,1.6,moving?-2.4:-1.56,.16,1.31,moving?15.91:14.23,I)
  for(let i=moving?0:2;i<12;i++){
   let z=-10.12+1.39*i
   b(g,calc,k*2.03,2.6,z,.13,1.32,.102,I)
   b(g,0x62929a,k*2.06,2.66,z+.66,.083,1.02,1.22,glass)
   if(rand()<.7)mark(deckhands,k*1.61,-.9,z+.63,1,0)
  }
  for(let j=-3;j<=3;j++){
   b(g,ink,k*2.286,.79,j*2.88,.14,.17,2.84)
   form(g,'ring',0x302827,k*2.311,.99,j*2.88,.235,.235,.67,'base',[0,PI/2,0])
  }
  for(let i=0;i<4;i++)b(g,ivo,k*1.97,2.72,5.9+i*1.05,.16,1.64,.11,I)
  for(let j of [-3,3])form(g,'ring',0xe75021,k*2.14,2.21,j,.351,.351,.95,'base',[0,PI/2,0])
  for(let j=0;j<5;j++){
   let z=9.34+j*.48,x=k*(2-.106*j*j)
   c(g,steel,x,1.61,z,.028,.98,.028,I)
   if(j>0)rod(g,steel,[x,2.1,z],[k*(2-.106*(j-1)**2),2.1,z-.48],.032,I)
  }
  c(g,0xf4a537,k*1.57,3.55,-4,.25,.75,.25,I)
 }
 for(let i=0;i<5;i++)b(g,cream,(i-2)*.946,2.66,9.2,.085,1.49,.13,I)
 b(g,0x324139,0,3.62,9.77,2.91,.46,.17)
 c(g,cream,0,4.53,7.7,.06,1.92,.06,I)
 b(g,calc,0,5.06,7.7,1.71,.09,.14,I)
 e(g,0xffcf97,0,5.51,7.7,.084,.13,.084,lit)
 if(moving){stern(g);wake(p,23.6,4.4)}else{b(g,0xc7a378,0,1.155,-9.53,3.53,.091,2.23,D);b(g,ivo,0,2.08,-8.61,3.97,1.92,.18,I);b(g,teal,0,2.18,-8.77,1.54,2.03,.09,D)}
 animate(g,t=>{g.position.y=.07*sin(1.29*t);g.rotation.x=.008*cos(t*1.29);g.rotation.z=.019*sin(t*.93)})
 return g
}
function taxi(p,s=1){
 let g=group(p);g.scale.setScalar(s)
 form(g,'boat',0x874628,0,.15,0,2.8,1.04,9.4,D)
 form(g,'boat',ivo,0,.55,0,2.83,.17,9.39)
 b(g,0x20383e,0,1.07,-.38,2.37,.97,4.7)
 b(g,ivo,0,1.63,-.38,2.54,.19,4.94,I)
 for(let k of both)for(let i=0;i<5;i++)b(g,0x9f5c33,k*1.2,1.09,-2.47+1.04*i,.081,1.07,.125,D)
 wake(g,9.2,2.7,.57)
 return p
}
function traffic(p){
 // The outer pair straddles the camera corridor at t=182.65.
 for(let i=0;i<2;i++){
  let boat=group(p)
  vaporetto(boat)
  animate(boat,t=>{
   let a=.49+(t-182.65)*.0386,x=126*(sin(a)-sin(.49)),z=55*(cos(.49)-cos(a))-.22*x
   boat.position.set(-121+i*11+x,0,3254+i*26+z)
   boat.rotation.y=atan2(126*cos(a),55*sin(a)-27.72*cos(a))
  })
 }
 for(let j=0;j<9;j++){
  let g=group(p)
  taxi(g,r(.78,1.18))
  animate(g,t=>{
   let a=TAU*j/9+(t-182)*.034,z=2757-458*cos(a),x=canal(z)+7.2*sin(a)
   let z1=2757-458*cos(a+.0001),x1=canal(z1)+7.2*sin(a+.0001)
   g.position.set(x,.04*sin(2*t+j),z);g.rotation.y=atan2(x1-x,z1-z)
  })
 }
 for(let j=0;j<6;j++){
  let g=group(p),q=[.61,1.83,2.41,3.68,4.47,5.53][j]
  taxi(g,r(.78,1.13))
  animate(g,t=>{
   let a=(t-182)*.027+q
   g.position.set(-403+313*sin(a),.042*cos(1.54*t),3384+94*cos(a))
   g.rotation.y=atan2(313*cos(a),-94*sin(a))
  })
 }
 for(let i=0;i<5;i++){
  let g=group(p);gondola(g,i===0)
  animate(g,t=>{let a=i*TAU/5+(t-182)*.017,z=3136-104*cos(a)
   g.position.set(canal(z)+16*sin(a),.067*cos(2.44*t+i),z)
   g.rotation.y=atan2(canal(3136-104*cos(a+.01))-canal(z)+.16*cos(a),1.04*sin(a))
  })
 }
 // The molo, landing bridges on iron-bound piles and tied boats under blue tarps.
 let berth=seq(4,(u,i)=>{let g=group(p);animate(g,t=>{g.position.y=.054*sin(t*1.6+i)+.031*cos(t*3.07+i)});return g})
 for(let i=0;i<7;i++){
  let x=-302+i*39.6
  if(i===2)continue
  b(p,ash,x,.832,3212,2.66,.36,12.7,D)
  for(let j=0;j<6;j++){
   let z=3206.6+2.22*j
   for(let k of both){
    c(p,ash,x+1.43*k,-.72,z,.154,5.62,.154,D)
    c(p,0x37553f,x+1.43*k,.121,z,.17,.57,.17,W)
    if(j>0)b(p,planks[2],x+1.43*k,1.87,z-1.11,.13,.11,2.24,D)
   }
  }
  mark(p,x,1.03,3210.4);mark(p,x,1.03,3215)
  for(let j=-3;j<=3;j++)if(j){
   let X=x+4.23*j;if(abs(X+282)<9.31||abs(X+193)<9.31||abs(X+104)<9.31)continue;let g=face(berth[mod(j+i,4)],X,3212.6,.24)
   gondola(g,0,pick([0x285482,0x175782,0x17456b,0x223854,0x0b1927]))
   poles(p,X+1.81,3217,r(2.58,3.92),j>0?teal:0xb8211f)
   c(p,ash,X-.96,-.91,3207,.142,7.09,.142,D)
   path(p,0x9e8c61,[[X-.96,1.02,3207],[X-1.06,.74,3208.4],[X,.49,3213]],.021,D)

  }
 }
}

function stern(g){
 b(g,ivo,0,1.65,-10.32,4.19,.92,.13,I)
 b(g,0xd7911e,0,1.99,-10.44,4.22,.085,.15)
 b(g,0x416778,0,2.58,-10.328,3.84,1.24,.121,glass)
 for(let k=-2;k<=2;k++)b(g,calc,k,2.67,-10.37,.108,1.2,.107,I)
 b(g,ivo,0,3.14,-10.44,4.2,.148,.27,I)
 for(let k of both){
  c(g,steel,k*1.24,1.49,-11.17,.043,.71,.043,I)
  rod(g,steel,[k*1.24,1.83,-11.17],[k*1.94,1.83,-10.3],.035,I)
  c(g,brass,k*1.72,3.56,-10.22,.1,.25,.1,I)
  b(g,k===1?red:green,k*1.79,3.25,-10.66,.23,.14,.26,lit)
 }
 rod(g,steel,[-1.24,1.83,-11.17],[1.24,1.83,-11.17],.033,I)
 form(g,'ring',0xe94922,.75,1.85,-10.58,.349,.349,1.26)
 b(g,ivo,0,2.06,-10.51,.42,2.04,.14,D)
 c(g,calc,-1.63,3.51,-10.58,.031,1.44,.031,I)
 for(let i=0;i<3;i++)b(g,[0x098347,ivo,0xee281d][i],-1.68,3.97,-10.77-.32*i,.04,.58,.33,cloth,[.12,.15,0])
}

const rio=(p,d)=>d?local(p,-560,0,3070,d):face(p,-560,3070),pt=(x,y,z)=>[x-560,y,3070+z]
function cradle(p,x,y,z,w=.96){
 b(p,0x693e25,x,y+.085,z,w*2.21,.17,.26,D)
 b(p,0x775136,x,y+.27,z,w*1.65,.223,.22,D)
 for(let k of both){
  b(p,0xad6c36,x+k*w*.51,y+.471,z,.329,.206,.247,D,[0,0,k*.21])
  b(p,0x705032,x+k*w*.68,y+.219,z,.141,.451,.284,D,[0,0,k*.147])
  c(p,lead,x+.68*w*k,y+.29,z+.163,.041,.057,.041,I,[PI/2,0,0])
 }
}
function lift(g){
 let z=23.94,x=6.54,a=2.05,v=face(g,x,z,a,1.02)
 let q=group(v,0,.59,0)
 gondola(q,1,0,true)
 let wires=[],wheel=group(g,9.53,4.48,24.09)
 for(let i of [-2.81,2.84]){
  cradle(v,0,0,i)
  let f=group(q,0,0,i)
  for(let j of both){
   let u=.721*j
   beam(f,[0,-.178,0],[u,-.018,0],.084,.125,0xc49059,D)
   beam(f,[u,-.018,0],[u,.68,0],.062,.132,0xdfae6c,D)
   form(f,'ring',steel,u,.707,0,.089,.094,.36,I)
   let chain=group(v,u,3.65,i)
   for(let n=0;n<26;n++){
    form(chain,'ring',n%2?0x665849:0x343433,0,-.083-.085*n,0,.036,.068,.076,I,[0,n%2*1.46,0])
   }
   wires.push(chain)
   rod(v,0x2d2924,[u,3.65,i],[u,4.15,i],.026,I)
   c(v,brass,u,3.8,i,.129,.114,.129,I,[PI/2,0,0])
   b(v,lead,u,3.83,i+.067,.184,.35,.053,I)
  }
 }
 form(wheel,'ring',0x693019,0,0,0,.31,.31,.38,I)
 c(wheel,brass,0,0,0,.172,.22,.172,I,[PI/2,0,0])
 for(let i=0;i<6;i++){
  let u=i*PI/3
  rod(wheel,lead,[0,0,0],[.31*cos(u),.31*sin(u),0],.023,I)
 }
 for(let j of both)for(let i=0;i<25;i++)form(g,'ring',0x6a573d,9.53+.3*j,4.48-.082*i,24.09,.034,.064,.064,I,[0,i%2*1.48,0])
 path(g,0xb6301b,seq(14,t=>[9.53-.296*cos(t*PI),2.472-.29*sin(t*PI),24.09]),.039,D)
 b(g,0x8e4132,9.53,2.16,24.09,.38,.086,.091,D)
 b(g,ash,9.53,4.93,24.09,.16,.9,.16,D)
 animate(q,t=>{
  let u=ss(0,1.86,t-operatedAt[8]),L=(operated[8]?u:1-u)
  if(operatedAt[8]<-990)L=0
  q.position.y=.59+.43*L
  q.rotation.z=.025*sin(t*3)*L
  wheel.rotation.z=3.86*L
  for(let o of wires)o.scale.y=(3.65-q.position.y-.707)/2.23
 })
}
function shelf(g,x,z,n=4){
 for(let h=0;h<n;h++){
  let y=1.53+h*.56
  b(g,planks[h],x,y,z,2.49,.083,.46,D)
  for(let k of both){
   b(g,0x393433,x+1.13*k,y-.09,z,.06,.074,.42,I)
   rod(g,lead,[x+1.13*k,y-.074,z+.14],[x+1.13*k,y-.28,z-.18],.028,I)
  }
  for(let j=0;j<6;j++){
   let u=x+(j-2.5)*.39+r(-.041,.041),H=r(.127,.311),R=r(.061,.134)
   c(g,pick([0x304553,0x997043,0xbb3b21,ivo,0xe9be66,0x675442]),u,y+.044+H*.5,z,R,H,R,I)
   c(g,steel,u,y+H+.045,z,R*1.079,.024,R*1.079,I)
   if(j%3===0)c(g,calc,u,y+.048+.5*H,z,R+.001,H*.42,R+.001)
  }
 }
}
function bench(g,x,z,l=3.5,y=1.92){
 for(let i=0;i<5;i++)b(g,pick(planks),x,y-.067,z+.162*(i-2),l,.134,.159,D)
 for(let k of both)for(let j of both){
  let X=x+(l*.5-.17)*k
  b(g,ash,X,(1.02+y)*.5,z+.297*j,.15,y-1.02,.123,D)
  b(g,planks[1],x,1.34,z+.31*j,l-.124,.113,.073,D)
  b(g,planks[3],X,1.72,z,.167,.15,.97,D)
 }
}
function curl(g,x,y,z,radius,a,N=2){
 let p=face(g,x,z,a,y+radius)
 let hue=pick([0xeebb78,0xe2a558,0xeccc98,0xbf8251,0xfed191])
 grid(p,34,1,(u,v)=>{let t=u*TAU*N,k=(1-.72*u)*radius;return [k*sin(t),-k*cos(t),v*.014+u*.017]},hue,D)
}
function plane(g){
 // Plane, cap iron and turned rosewood handles. Local x is the blade's line of travel.
 let p=face(g,4.12,29.28,-.16,1.93)
 b(p,0x4c4f50,0,.008,0,.253,.013,.064,I)
 b(p,0x292e32,0,.017,0,.251,.0071,.062,I)
 for(let k of both){
  b(p,0x3c483c,-.006,.027,k*.029,.221,.022,.004,I)
  b(p,0x4a4d45,.011,.043,k*.029,.114,.025,.004,I)
  e(p,0x42423e,.011,.048,k*.029,.055,.021,.0023,I)
  b(p,0xc3b49c,.007,.012,k*.0323,.223,.0014,.001,I)
 }
 for(let [x,y,L,co] of [[-.004,.048,.117,0xb5afa0],[.012,.057,.09,0x535047],[.018,.071,.053,0xc5b9a7]])b(p,co,x,y,0,.006,L,.048,I,[0,0,.725])
 b(p,0xaa7a3d,.016,.079,0,.018,.007,.029,I,[0,0,.725])
 c(p,brass,-.05,.05,0,.016,.012,.016,I,[0,0,PI/2])
 c(p,0x582912,.085,.036,0,.013,.028,.013,D)
 egg(p,0x7c3717,.085,.057,0,.018,.021,.018,D)
 c(p,brass,.085,.0778,0,.0055,.0024,.0055,I)
 b(p,pitch,.085,.0792,0,.008,.0004,.0008)
 grid(p,40,30,(u,t)=>{let R=.012+.008*abs(2*t-1)**3;return [-.089+.012*sin(t*PI)+R*cos(u*TAU),.019+.094*t,R*sin(u*TAU),col(0x9c5429,.79+.189*sin(u*TAU*9+3*sin(t*4)))]},ash,D)
 egg(p,0x954418,-.097,.11,0,.024,.009,.018,D,[0,0,.14]);c(p,brass,-.089,.119,0,.0061,.004,.0061,I);b(p,pitch,-.089,.1212,0,.008,.0004,.001)
 for(let i=0;i<95;i++)b(p,pick([0x98917e,0x665742,0x7d624a]),r(-.119,.114),r(.003,.014),.03217,r(.0006,.011),.00052,.00039,I,[0,0,r(-.13,.13)])
 grid(p,68,1,(u,v)=>{let a=u*TAU*1.26-1.21,R=.036-u*.021;return [.046+R*sin(a),.103-R*cos(a),.037*(v-.5)+.016*u]},0xf0c484,D)
 b(g,0xbc8049,4.1,1.926,29.27,.76,.012,.159,D,[0,-.16,0])
 for(let i=0;i<16;i++){
  let x=4.12+r(-.231,.22)
  curl(g,x,1.922,29.27+r(.111,.224),r(.006,.026),r(-1.7,1.7),r(.6,2.6))
 }
 let u=4.32
 c(g,0x983e23,u,1.974,29.174,.071,.108,.071,I)
 c(g,0xd5ae6a,u,2.028,29.174,.074,.004,.074,I)
 c(g,0x302822,u,2.031,29.174,.068,.004,.068,W)
 b(g,0xbca57a,u+.008,2.108,29.16,.029,.201,.01,D,[.11,.12,-.22])
}
function carpenter(g){
 let fig=figure(g,7.67,1.02,24.77,{yaw:PI-.19,shirt:0x306365,pants:0x363534,skin:0xdba176,hair:0x433429,build:1.07})
 let q=fig.root
 b(q,0x62442d,0,1.054,.145,.332,.64,.043,D,[.081,0,0])
 for(let k of both)rod(q,0xc59a61,[k*.112,1.48,.113],[k*.137,1.212,.18],.017,D)
 b(q,0x8e633e,0,.961,.186,.28,.154,.021,D)
 fig.leg(1,[.126,.518,.16],[.172,0,.14])
 fig.leg(-1,[-.15,.49,-.037],[-.19,0,-.181])
 let tool=group(q);b(tool,0x9c6739,0,0,0,.196,.079,.098,D)
 b(tool,steel,0,-.039,0,.204,.014,.093,I)
 animate(q,t=>{
  let s=.159*sin(t*4.23)
  fig.head.rotation.x=.45+.058*sin(4.23*t)
  fig.head.rotation.y=.18*sin(4.23*t-.42)
  q.rotation.x=.124+.027*cos(t*4.23)
  tool.position.set(.05+s,.989,.409)
  for(let k of both)fig.arm(k,[k*.283+s*.36,1.168,.18],[.044+k*.11+s,1.023,.404])
 })
}
function teza(p){
 let g=rio(p)
 // South-bank hall. The tide runs into a cut through the quay between masonry piers.
 for(let k of both){
  let x=6.5+k*5.91
  b(g,0x87472c,x,2.99,27.5,.34,4.16,17.1,B)
  for(let j=0;j<6;j++){
   let z=19.18+j*3.34
   b(g,ash,x-k*.24,3.11,z,.24,4.15,.26,D)
   b(g,0xa87553,x-k*.25,1.48,z,.41,.91,.48,B)
   b(g,calc,x-k*.25,1.97,z,.46,.134,.54,M)
   beam(g,[x-k*.26,3.74,z],[x-k*1.6,5.26,z],.149,.196,planks[1])
  }
  b(g,pick(planks),6.5+k*3.39,6.41,27.49,7.21,.16,18.9,D,[0,0,-k*.326])
  b(g,cotto,6.5+k*3.41,6.55,27.49,7.32,.168,19.06,TILE,[0,0,-k*.326])
 }
 b(g,0x8b5c44,6.5,3.18,35.88,11.68,4.46,.35,B)
 for(let z of [19.14,35.9])form(g,'gable',0x613b25,6.5,5.23,z,11.94,2.23,.25,D)
 for(let j=0;j<16;j++)b(g,pick(planks),6.5,5.21,18.41+j*1.17,12.11,.195,.184,D)
 b(g,ash,6.5,7.43,27.61,.31,.32,18.86,D)
 for(let i=-4;i<=4;i++)b(g,0x643829,6.5+i*1.4,7.42-.462*abs(i),27.61,.18,.23,18.86,D)
 for(let k of both)for(let j=0;j<10;j++){
  let x=6.5+k*(4.18+j*.181)
  b(g,pick(planks),x,3.16,19.07,.178,4.15,.128,D)
 }
 let a=rio(p,114)
 for(let k of both){
  let f=face(a,6.5+k*5.62,27,-k*PI/2)
  for(let j=-3;j<=3;j++){
   b(f,pick(planks),0,4.12+j*.191,0,15.27,.184,.08,D)
   for(let l=0;l<6;l++)c(f,0x372a23,-7.29+l*2.91,4.12+j*.191,.064,.026,.035,.026,I,[PI/2,0,0])
  }
  for(let i=-1;i<2;i++)shelf(f,3.37*i,.18)
  for(let j=0;j<11;j++){
   let x=j*1.05-4.81,y=3.95+r(-.25,.28)
   if(j%2===0){
    for(let l=0;l<4;l++)form(f,'ring',0xb28d57,x,y,.17+.039*l,.243,.32,.39,D)
    rod(f,lead,[x,y+.3,.09],[x,y+.33,.35],.023,I)
   }else{
    b(f,planks[3],x,y,.18,.109,.85,.078,D,[0,0,.23])
    b(f,lead,x-.122,y+.37,.18,.39,.151,.126,I)
   }
  }
 }
 for(let j=0;j<3;j++){
  let z=21.92+j*4.21
  for(let k of both)rod(a,pitch,[5.67+k*.82,4.56,z],[5.67+k*.9,5.17,z],.013,I)
  b(a,steel,5.67,4.56,z,2.13,.083,.27,I)
  b(a,0xffeabc,5.67,4.48,z,2.09,.073,.214,lit)
 }
 for(let j=0;j<25;j++){
  let x=r(1.6,10.92),z=r(31.1,35.54)
  b(a,pick(planks),x,2.54,z,.16,3.02,.13,D,[.13,0,r(-.14,.19)])
 }
 for(let j=0;j<4;j++){
  let x=2.53+j*2.67
  b(a,0x442f29,x,3.92,35.49,2.31,1.85,.18,D)
  for(let k of both)b(a,0x90a1a1,x+k*.51,3.92,35.33,.94,1.55,.15,I)
 }
 bench(g,4.12,29.28);plane(a);lift(g);carpenter(a)
 for(let i=0;i<238;i++){
  let x=r(1.48,11.53),z=r(20,30)
  rock(a,pick([0x64432a,0xcd9d64,0xe4c18c,0x947245]),x,1.037,z,r(.018,.11),.009,r(.012,.037),D,[0,r(0,PI),0])
 }
 for(let i=0;i<14;i++)curl(a,6.5+r(-1.7,2.1),1.033,24.5+r(-.8,1.47),r(.013,.039),r(-3,3))
 for(let j=0;j<10;j++){
  let x=2.03+.99*j
  e(a,0x302b26,x,1.034,23.91-(x-6.54)*.51,1.12,.015,.732,mist,[0,.41,0])
 }
 let ramp=(z)=>1.02+(z-19)*.2
 for(let j=0;j<35;j++){
  let z=19-(j+.5)*.19
  b(g,pick(j>21?[0x50613e,0x365342,0x575e43,0x3f4c41]:[0x98816a,0x86745d,0x675640,0x715e4b]),6.5,ramp(z)-.126,z,8.38,.246,.182,j>19?W:D,[-.197,0,0])
 }
 for(let x of [3.12,5.56,7.44,9.88])b(g,0x59432f,x,.426,15.77,.172,.112,6.69,W,[-.197,0,0])
 for(let k of both){
  let x=6.5+k*4.27
  b(g,0x805639,x,.07,17,.26,1.91,4.3,B)
  poles(g,x,14.55,2.71,k>0?teal:0xad3121,true)
 }
 let wash=group(a,6.5,.063,14.18)
 for(let i=0;i<112;i++)e(wash,pick([0x8daea2,0xacc1b1,0xc8d5c8]),r(-3.86,3.86),r(-.021,.046),r(-.184,.13),r(.036,.233),.039,.043,F)
 animate(wash,t=>{let w=.5+.5*sin(2.25*t);wash.position.z=13.68+w*.58;wash.position.y=.044+w*.058})
}

function crate(g,x,y,z,hue,l=.76,w=.52,food=true){
 b(g,0x7b4829,x,y+.053,z,l,.093,w,D)
 for(let k of both)for(let j=0;j<3;j++){
  let h=y+.061+j*.081
  b(g,0xb98451,x+k*(l-.029)*.5,h,z,.031,.058,w,D)
  b(g,j===0?0x915633:0xb77f48,x,h,z+k*(w-.029)*.5,l,.058,.031,D)
 }
 for(let j of both)for(let k of both)b(g,planks[2],x+k*.425*l,y+.137,z+j*w*.4,.047,.247,.047,D)
 if(food)for(let i=0;i<32;i++)e(g,col(hue,r(.57,1.21)),x+r(-.39,.39)*l,y+r(.126,.26),z+r(-.37,.37)*w,r(.048,.076),.063,.062,'leaf')
}
function stall(g,x,z,co=0xab2921){
 for(let k of both){
  c(g,ash,x+k*2.01,2.18,z,.048,2.35,.048,D)
  rod(g,lead,[x+k*2.01,3.31,z],[x+k*2.01,4.06,z-2.19],.034,I)
 }
 for(let j=0;j<13;j++){
  let hue=j%2?0xfce8bf:co,X=x+(j-6)*.346
  b(g,hue,X,3.701,z-1.07,.347,.036,2.43,cloth,[.339,0,0])
  b(g,hue,X,3.17,z+.063,.348,.263,.055,cloth)
  e(g,hue,X,3.04,z+.065,.172,.113,.032,cloth)
 }
 b(g,0x723d25,x,1.7,z-.68,4.07,.136,1.12,D)
 b(g,co,x,1.385,z-.24,4.04,.611,.127,cloth)
 for(let j=0;j<5;j++)for(let k=0;k<2;k++)crate(g,x+(j-2)*.795,1.772+k*.229,z-.443-k*.54,pick([0xd5381d,0xf6a62d,0xe1cd86,0xa7a72c,0x50802a,0x721944]))
 for(let k of both)for(let j=0;j<2;j++)crate(g,x+k*2.28,1.049+.271*j,z-.68,j?0x94ae3c:0x953233,.46,.54,j!==0)
 person(g,x-.64,1.04,z-1.65,1.025,0xf7e3ca,skin,0)
 let drip=group(g,x+2.16,3.01,z+.19)
 let drops=[]
 for(let j=0;j<4;j++){let d=group(drip);drops.push(d);e(d,0xb5dedd,0,0,0,.009,.018,.009,W)}
 e(g,0x4b504a,x+2.16,1.062,z+.32,.287,.015,.44,W)
 animate(drip,t=>{
  for(let i=0;i<drops.length;i++){
   let phase=mod(t*1.13+i*.4,1.6)
   drops[i].position.set(0,-4.91*phase**2,.25*phase)
   drops[i].visible=phase<.625
  }
 })
}
function bridge(g){
 let x=-12,z=7.5,a=face(g,x,z,PI/2)
 const top=q=>4.39-.368*max(0,abs(q)-1.31)
 for(let j=-30;j<30;j++){
  let u=(j+.5)*.351,h=top(u),v=abs(u)<7.5?.83+2.54*(1-(u/7.55)**2):.93
  b(a,0x9d5838,u,(h+v)*.5,0,.352,h-v,3.15,B)
  b(a,limestone,u,h-.02,0,.363,.133,3.34,M)
 }
 for(let k of both){
  for(let j=-22;j<=22;j++){
   let u=j*.333,v=.83+2.54*(1-(u/7.55)**2)
   b(a,j%3?calc:limestone,u,v+.18,k*1.598,.382,.42,.14,M,[0,0,-Math.atan(.089*u)])
  }
  for(let i=-20;i<=20;i++){
   let u=.51*i
   c(a,0x253d36,u,top(u)+.54,k*1.53,.037,1.17,.037,I)
   if(i<20)for(let y of [.4,1.09])rod(a,teal,[u,top(u)+y,k*1.53],[u+.51,top(u+.51)+y,k*1.53],.035,I)
  }
 }
 // Keep the pedestrians centred on individual marble treads, outside the cart path.
 for(let k of both)for(let i of [13,22]){
  let j=k*(i+.5)*.351
  mark(a,j,top(j)+.051,k*1.13,r(.88,1.04),k*PI/2+.62)
 }
 let rider=group(g),wheels=[],body=group(rider,0,.234,.858)
 b(body,teal,0,.067,-.058,.71,.082,1.12,I)
 for(let k of both){
  let f=group(body,k*.37,0,0);wheels.push(f)
  form(f,'ring',0x2d3231,0,0,0,.216,.216,.418,'base',[0,PI/2,0])
  c(f,steel,0,0,0,.16,.048,.16,I,[0,0,PI/2])
  rod(body,teal,[k*.33,0,-.438],[k*.31,.81,-.588],.033,I)
 }
 rod(body,ash,[-.34,.81,-.588],[.34,.81,-.588],.033,D)
 for(let i=0;i<2;i++)for(let j=0;j<3;j++)crate(body,0,.116+j*.26,.187-.481*i,0xbe5223,.65,.47,j===2)
 let worker=figure(rider,0,0,0,{shirt:0x7e241c,hair:0x36281c,skin:0xbc8461,pants:0x393437})
 // Roll up the nosing of each step. The two treads under the wheels set
 // the axle height. Lift the load just before a higher step.
 const R=.23544,run=.351,arcs=[0],hand=V()
 function axle(z){
  let j=floor(z/run),h=0
  for(let i=j-1;i<=j+1;i++){
   let centre=(i+.5)*run,d=max(0,abs(centre-z)-.1815)
   if(d<R)h=max(h,top(centre)+.0465+sqrt(R*R-d*d))
  }
  return h
 }
 for(let i=0;i<512;i++){
  let a=(i+.5)*TAU/512
  arcs.push(arcs[i]+Math.hypot(.43*sin(a),4.47*cos(a))*TAU/512)
 }
 animate(rider,t=>{
  let phase=.355*(t-182.42),u=4.47*sin(phase)-1.54
  let f=mod(phase,TAU)*512/TAU,j=floor(f),meters=arcs[512]*floor(phase/TAU)+mix(arcs[j],arcs[j+1],f-j)
  let yaw=atan2(-.43*sin(phase),4.47*cos(phase)),cs=cos(yaw),sn=sin(yaw)
  rider.position.set(x+.43*cos(phase),top(u)+.071,7.5+u)
  rider.rotation.y=yaw
  let axleZ=u+cs*.858,dz=sn*.37,L,H,roll=0
  // A banked axle has a shorter horizontal projection. This matters at
  // the turns, where the tyres may be on different treads.
  for(let i=0;i<8;i++){
   let half=dz*cos(roll)
   L=axle(axleZ+half);H=axle(axleZ-half)
   roll=Math.asin((H-L)/.74)
  }
  let slope=top(axleZ)-top(u),up=.092*max(0,cos((axleZ+.132*cs)*TAU/run))*ss(.05,.23,slope)
  body.position.y=(L+H)*.5+up-rider.position.y
  body.rotation.order='ZXY'
  body.rotation.x=-slope*.55-.31*up
  body.rotation.z=roll
  worker.walk(meters);worker.head.rotation.x=.22
  for(let k of both){
   hand.set(.288*k,.81,-.588).applyEuler(body.rotation).add(body.position)
   worker.arm(k,[.24*k,1.14+.05*up,.119],hand.toArray())
  }
  for(let wheel of wheels)wheel.rotation.x=meters/R
 })
}
function bay(g){
 // Upper flat over a water gate. Two independently hinged scuri.
 let x=26.6,f=face(g,x,15,PI)
 b(f,0xcca36d,0,3,-5.95,12,4.54,11.91,B)
 b(f,0xc8804a,0,10.91,-6,12,4.64,12,B)
 for(let k of both){
  b(f,0xda9a5f,3.62*k,6.99,-.28,4.79,3.68,.56,B)
  b(f,0xcd9250,5.85*k,6.92,-6,.28,3.57,12,B)
  b(f,calc,1.314*k,6.75,.032,.177,3.19,.28,M)
  slit(f,3.71*k,5.76,.028,1.26,2.12)
 }
 b(f,0x8e6549,0,6.91,-11.76,12,4,.33)
 b(f,ash,0,5.14,-6,12,.21,12,D)
 b(f,calc,0,8.34,-.24,12,.48,.54,M)
 b(f,calc,0,5.41,.04,3.06,.29,.63,M)
 cap(f,0,13.18,-6,12.7,12.7,2.46)
 for(let j=-2;j<=2;j++)slit(f,j*2.37,9.46,.06,1.25,2.21)
 slit(f,0,1.02,.1,2.72,3.9,0x3f3024)
 for(let i=0;i<7;i++)b(f,i>4?0x475837:limestone,0,.986-.157*i,.21+.28*i,3.57,.251,.436,i>3?W:M)
 let shutters=[],girl=figure(local(f,0,0,0,440),0,5.244,-.419,{shirt:0x96322a,hair:0x4c3025,hairStyle:'bun',pants:0x263b36,skin:0xe5a371})
 for(let k of both){
  let q=group(f,k*1.21,6.812,.164);shutters.push(q)
  for(let i=0;i<7;i++)b(q,col(teal,r(.85,1.21)),-k*(i+.5)*.171,0,0,.17,2.55,.082,D)
  for(let h of [-1,0,1])b(q,0x3b5d4c,-k*.6,h,.05,1.17,.107,.04,D)
 }
 let shimmers=group(f,0,8.54,-2.34)
 for(let i=0;i<45;i++)e(shimmers,0x80bfc4,r(-1.69,1.69),r(-.022,.01),r(-1.8,1.81),r(.06,.37),.017,r(.041,.11),mist)
 animate(f,t=>{
  let u=mod(t-179,14),a=ss(.58,2.19,u)*(1-ss(10.2,12,u)),h=ss(.64,1.54,u)*(1-ss(10.1,12,u)),jiggle=.064*sin(16*u)*ss(1.54,1.79,u)*ss(4.16,3.1,u)
  shutters[0].rotation.y=-2.91*a;shutters[1].rotation.y=h*1.42+jiggle
  girl.head.rotation.y=.41*h+4*jiggle
  shimmers.position.x=sin(t*2.63)*.4;shimmers.rotation.y=.27*cos(3*t)
  for(let k of both)girl.arm(k,[.27*k,1.136,.19],[k*(.24+.29*a),1.41-a*.39,.46-a*.24+(k>0?jiggle:0)])
 })
}
function mercato(p){
 let g=rio(p),q=rio(p,128),neighbors=rio(p,950)
 for(let i=0;i<7;i++){
  let x=-53+i*16.85
  palazzo(face(g,x,-5.67-r(0,1.17)),16.42,11,pick([3,4,4,5]),pick(stucco),1)
 }
 for(let x of [-54,-37,-20,-8,46])palazzo(face(g,x,19.86,PI),x===-8?14.84:16.39,15,pick([3,4,5]),pick(stucco),1)
 palazzo(face(g,16.49,15,PI),7.72,16,4,0xb04f38,1)
 bay(g);bridge(neighbors)
 for(let i=0;i<10;i++){
  let x=-45+i*10+1
  lamp(g,x,-.53,0)
  if(i%2&&(x<1||x>12))lamp(g,x,15.67,0)
  for(let h of [1.02,.61,.42,.28])b(g,h===1.02?calc:h===.61?0x7e6a51:0x525734,x,h-.104,.083,9.97,h===1.02?.19:.124,.28,h>.5?M:W)
 }
 for(let x of [-31,-22,0,6,13,34])stall(q,x,-3.69,pick([0xbb3222,0x9e2418,teal,0x346a62]))
 for(let i=0;i<157;i++){
  let x=r(-51,49),z=r(-2.88,-.64)
  if((x>10&&x<20&&z>-2.29)||abs(x+12)<1.8)continue
  if(i%2===0&&x<0)z=r(15.99,19.24)
  mark(g,x,1.05,z)
 }
 for(let i=0;i<8;i++){
  let x=-36+i*10.96
  let f=group(neighbors,x,1.052,-1.4)
  person(f,0,0,0,.99,pick(jackets),skin,0,{walk:1.16})
  animate(f,t=>{let a=t*.102+i;f.position.x=x+10.18*sin(a);f.position.z=-1.43+.56*cos(a);f.rotation.y=atan2(10.18*cos(a),-.56*sin(a))})
 }
 for(let i=0;i<220;i++){
  let x=-55+i*.5
  for(let z of [-.15,-.62,-1.17,-1.73,-2.27,-2.77,-3.32,-3.88])b(q,0x958171,x+(floor(-z*2)%2)*.25,1.04,z,.49,.038,.51,'base')
  for(let k of both)if(k<0 || x<2.25 || x>10.75)c(q,pick(planks),x,-.596,7.51+7.29*k,.128,2.03,.128,D)
 }
 for(let i=0;i<11;i++){
  let x=-49+i*9.51
  poles(g,i===6?10.12:x,i===6?1.07:.82,r(2.51,3.71),i%3?0x952521:teal,true)
  if(i%2===0&&(x<0||x>12))poles(g,x+1,14.06,3.51,teal,true)
  if(i%3===1){
   for(let j=0;j<3;j++)c(g,planks[j],x+.71+.33*j,-.44,.98,.162,5.28+.27*j,.162,D,[.059,.12,j*.071])
   for(let j=0;j<5;j++)e(g,0x80451c,x+.92,.83+j*.068,1,.61,.048,.284,D)
  }
 }
 for(let [x,z] of [[4,2.12],[-24,12.76],[34,2.27],[-33,1.83]]){
  let f=face(neighbors,x,z,PI/2)
  gondola(f,1,pick([0x1f4267,0x124569,0x173236]))
  animate(f,t=>{f.position.y=.079*sin(1.77*t+x);f.rotation.z=.081*sin(1.89*t+x)})
 }
 for(let j=0;j<5;j++){
  let x=-38+j*22
  path(g,0x302a28,seq(15,t=>[x+t*2,10.3-1.28*sin(PI*t),-5.71+25.77*t]),.021,I)
  for(let i=0;i<7;i++){
   let t=.24+.077*i,l=group(neighbors,x+t*2,10.32-1.28*sin(PI*t),-5.71+25.77*t)
   b(l,pick([0xdfb586,0xf4ebdb,0x445e72,ivo,0xae3a2c]),0,-.72,0,.036,1.44,r(.61,1.63),cloth)
   for(let k of both)b(l,0x81553a,0,0,k*.21,.065,.125,.041,D)
   animate(l,t=>{l.rotation.z=.31+.24*sin(2.43*t+i*.21+j)})
  }
 }
}

function ferryStop(p){
 // A working two-sided pontoon. Local X runs shoreward, local Z toward Ferrovia.
 let world=face(p,-221,3219.62,PI/2),s=local(world,0,0,0,280),boat=vaporetto(world,false)
 let pier=group(world,0,0,0)
 for(let i=0;i<92;i++)b(pier,pick(planks),4.51,.941,-12.06+i*.264,3.69,.201,.256,D)
 for(let k of both){
  b(pier,0x392d23,4.53+k*1.63,.681,0,.238,.42,24.46,D)
  for(let j=-2;j<=2;j++){
   let x=4.59+k*1.88,z=j*5.75
   c(pier,ash,x,-.54,z,.163,5.36,.163,D);c(pier,0x2b442d,x,.148,z,.176,.54,.176,W)
   for(let u=0;u<4;u++)c(pier,steel,x,1.79+.055*u,z,.177,.032,.177,I)
  }
 }
 b(pier,ash,9.91,.92,-3,7.62,.23,2.36,D)
 for(let k of both){
  for(let j=0;j<5;j++)c(pier,teal,6.31+j*1.79,1.59,-3+1.1*k,.048,1.12,.048,I)
  b(pier,teal,9.98,2.1,-3+1.1*k,7.57,.073,.074,I)
 }
 b(pier,cream,4.74,3.7,4.31,3.44,.32,12.83,I)
 b(pier,0xf4af2e,4.74,3.57,4.31,3.47,.26,12.87,I)
 for(let k of both)for(let j=0;j<=5;j++)c(pier,teal,4.74+k*1.33,2.29,-1.71+j*2.39,.054,2.66,.054,I)
 for(let i=0;i<19;i++)mark(pier,r(3.31,5.71),1.042,r(-3.12,9.62),r(.88,1.08),-PI/2)
 let z=-9.4
 b(pier,0x363c3d,3.34,1.069,z,.42,.08,.84,I)
 for(let k of both){
  c(pier,0x475048,3.34,1.21,z+k*.161,.083,.25,.083,I)
  for(let j=0;j<5;j++)c(pier,0x634e36,3.34,1.138+j*.021,z+k*.161,.084,.008,.084,I)
  for(let j of both)c(pier,0xb09465,3.34+.155*j,1.116,z+k*.32,.027,.028,.027,I)
 }
 b(pier,0x3d4441,3.34,1.349,z,.138,.102,.786,I)
 for(let k of both)e(pier,0x3a3e3e,3.34,1.359,z+k*.385,.076,.061,.193,I,[k*-.22,0,0])
 let actor=figure(local(boat,0,0,0,800),1.39,1.207,z,{shirt:0x234354,pants:0x25323c,skin:0xbc7549,hair:0x2b2119,yaw:PI/2,longSleeves:false})
 let hd=actor.head
 e(hd,0x182b34,0,.123,.009,.148,.072,.142,cloth)
 c(hd,0xd99c37,0,.081,.016,.149,.016,.149,I)
 e(hd,0x20272e,0,.059,.138,.126,.019,.081,I,[.13,0,0])
 for(let k of both){
  egg(actor.root,0xe46916,k*.124,1.269,.127,.079,.254,.077,cloth,[.038,0,k*.133])
  b(actor.root,ivo,k*.121,1.298,.202,.081,.043,.014,cloth)
 }
 actor.leg(-1,[-.153,.486,.173],[-.151,0,.162])
 actor.leg(1,[.162,.508,-.024],[.14,0,-.184])
 let cable=group(s),count=66,cord=new T.InstancedMesh(geos.c,mat(D),count),rods=[]
 for(let j=0;j<count;j++){cord.setColorAt(j,col(0xd69f53,r(.86,1.14)));rods.push(V())}
 cable.add(cord);cord.frustumCulled=false
 let trans=new T.Object3D,direction=V(),a0=V()
 animate(cable,t=>{
  let phase=mod(t-180,10),wind=ss(.41,1.11,phase),throwing=ss(1.08,1.74,phase),land=cl((phase-1.58)/.85),taut=ss(2.48,3.76,phase),lift=ss(6.5,7.75,phase),reset=ss(7.35,8.82,phase)
  let r0=wind*(1-throwing),r1=throwing*(1-ss(2.12,3.21,phase))
  actor.root.rotation.order='YXZ';actor.root.rotation.x=.08-.14*r0+.18*r1
  hd.rotation.x=.14+.24*taut-.19*r0;hd.rotation.y=.121*r0-.26*r1
  let px=.271-.13*r1,py=.903+.23*r0+.432*r1,pz=.281-.392*r0+.32*r1
  actor.arm(1,[.326,1.093+.29*r1,.018-.206*r0+.253*r1],[px,py,pz])
  actor.arm(-1,[-.319,1.11,.062],[-.169,1.04,.329])
  actor.root.updateMatrix();boat.updateMatrix()
  a0.set(px,py,pz).applyMatrix4(actor.root.matrix).applyMatrix4(boat.matrix)
  let u=land*(1-reset),l=taut*(1-lift),cx=mix(a0.x+.151,3.34,u),cy=mix(a0.y-.173,1.153,u)+3.53*land*(1-land)+.97*lift*(1-reset),cz=mix(a0.z,z,u)
  let rx=.162+.307*u-.271*l,rz=.171+.439*u-.336*l
  for(let j=0;j<42;j++){
   let v=j*TAU/42
   rods[j].set(cx-rx*cos(v),cy-.089*cos(v)*(1-u)+.19*sin(v)*(1-u)+.065*sin(3*v)*sin(u*PI),cz+rz*sin(v))
  }
  for(let j=42;j<66;j++){
   let v=(j-42)/23
   rods[j].copy(rods[0]).lerp(a0,v)
   rods[j].y-=sin(v*PI)*(.41-.38*l)*u
  }
  for(let j=0;j<66;j++){
   let A=rods[j],B=rods[j===41?0:min(j+1,65)]
   if(j===65)B=a0.clone().addScalar(.019)
   direction.copy(B).sub(A)
   trans.position.copy(A).lerp(B,.5);trans.scale.set(.019,direction.length()+.011,.019)
   trans.quaternion.setFromUnitVectors(Y,direction.normalize());trans.updateMatrix();cord.setMatrixAt(j,trans.matrix)
  }
  cord.instanceMatrix.needsUpdate=true
 })
}

// Molo and Bacino. Break the stone edge with steps, patches of wet brick and pile landings.
function bacino(p){
 let g=face(p,-282,3206)
 for(let q=0;q<3;q++){
  let a=face(g,89*q,0)
  for(let i=0;i<9;i++){
   let co=i>6?0x5b6646:i>4?0x928e6d:0xcabba1
   b(a,co,0,.925-.136*i,.242+i*.345,15.6,.185,.382,i<5?M:W)
   for(let j=0;j<12;j++)b(a,col(co,r(.8,1.03)),(j-5.5)*1.29,.932-.137*i,.387+i*.345,1.259,.186,.127,i<5?M:W)
  }
  for(let k of both){
   b(a,calc,k*7.94,.47,1.89,.52,1.09,4.1,M)
   poles(a,k*7.77,4.47,4.07,q===1?teal:0xc42c1d,true)
   for(let j=0;j<3;j++)c(a,pick(planks),k*(8.37+.32*j),-.82,4.49,.133,6+r(-.83,.62),.133,D,[0,.03,.026*j])
   for(let n=0;n<4;n++)form(a,'ring',0xb29053,k*8.69,1.17+.067*n,4.49,.51,.21,.46,D,[PI/2,0,0])
  }
  let f=group(a)
  for(let j=0;j<109;j++){
   let x=r(-7.55,7.55)
   e(f,pick([0x99beb0,0xd9ead8,0x86c1bb]),x,r(.001,.046),r(2.6,3.19),r(.036,.244),r(.024,.054),r(.038,.093),F)
  }
  animate(f,t=>{
   let u=sin(3.14*t+q)+.5*cos(2*t)
   f.position.z=-.062-.19*u;f.position.y=.063+.052*u
  })
 }
 for(let i=0;i<255;i++){
  let x=-314+i*1.039
  b(p,pick([0x674331,0x473530,0x3f4338]),x,-1.84,3206.12,.188,4.28,.219,D)
  b(p,0x6d684e,x,.442,3206.08,1.033,.31,.134,W)
  b(p,col(limestone,r(.72,1.11)),x,.812,3206.066,1.022,.391,.128,M)
 }
 let ferry=group(p)
 vaporetto(ferry)
 animate(ferry,t=>{
  let a=.33+(t-181.8)*.039
  ferry.position.set(-242-92*sin(a),0,3238+8.03*cos(a))
  ferry.rotation.y=atan2(-92*cos(a),-8.03*sin(a))
 })
 for(let j=0;j<2;j++){
  let rower=group(p);gondola(rower,1)
  let wash=group(rower)
  for(let k of both)for(let i=0;i<34;i++){
   let u=i/33,x=.63+u*2.44
   e(wash,0x8fada3,k*x,.014,-3.07-u*9,.057,.026,.212,F,[0,-k*.26,0])
  }
  animate(rower,t=>{
   let a=(t-181.8)*.053+j*PI
   rower.position.set(-306-j*27-20*sin(a),.078*sin(2.48*t+j),3269+19*j+7.5*cos(a))
   rower.rotation.y=atan2(-20*cos(a),-7.5*sin(a));rower.rotation.z=.041*sin(t*1.7+j)
  })
 }
 let f=face(g,-28.21,-2.54)
 for(let i=0;i<9;i++){
  let x=-4.71+i*.45
  b(f,ash,x,1.08,0,.39,.163,7.04,D)
 }
 for(let k of both)for(let j=0;j<4;j++)poles(f,-2.97+k*2.12,1.86*j-2.45,r(2.9,4),0xbd2720)
 // Varied roof terraces, linen drying lines and planting above the garden walls.
 for(let i=0;i<9;i++){
  let x=-317+i*13.17
  pine(p,x,1.02,3182.61+r(-.39,.39),r(.91,1.27))
 }
 for(let i=0;i<6;i++)garden(p,-325+r(-1.26,.14),3137+7.04*i,3.48)
 for(let i=0;i<5;i++){
  let x=-313+19.4*i
  for(let j=0;j<3;j++)lamp(g,x+285+j*5.63,-21,0)
 }
}
// Combine the stationary facade parts in the coordinates of their district. Moving assemblies,
// local detail tiers and figure joints retain their own axes.
function consolidate(root){
 const anchors=new Set(actors.map(q=>q.g)),xf=new T.Matrix4()
 for(let [key,src] of [...batches]){
  if(!src.p?.userData?.venicePart||!src.ms||anchors.has(src.p))continue
  let q=src.p,world=new T.Matrix4()
  while(q.userData.venicePart&&!anchors.has(q)&&q.parent){
   q.updateMatrix()
   world.premultiply(q.matrix);q=q.parent
  }
  if(q===src.p)continue
  let id=q.id+':'+src.k+':'+src.type,dst=batches.get(id)
  if(!dst){
   dst={...src,p:q,cs:[],ms:[]}
   batches.set(id,dst)
  }
  for(let i=0;i<src.ms.length;i+=16)xf.fromArray(src.ms,i).premultiply(world).toArray(dst.ms,dst.ms.length)
  for(let i=0;i<src.cs.length;i++)dst.cs.push(src.cs[i])
  batches.delete(key)
 }
}

function trim(g,w,d,h){
 // Private roof terrace, flower ledges and flared comignoli visible over the water.
 if(rand()<.52){
  let x=-w*.159,z=-d*.53
  for(let k of both){
   for(let j of both)b(g,0x6d4229,x+k*2.31,h+1.98,z+j*1.321,.147,3.42,.147,D)
   b(g,0x896247,x,h+3.66,z+k*1.31,4.87,.116,.124,D)
   b(g,0x896247,x+k*2.31,h+3.66,z,.126,.116,2.69,D)
   for(let i=0;i<10;i++)c(g,ash,x-2.23+i*.49,h+3.2,z+k*1.3,.035,1,.035,D)
  }
  b(g,ash,x,h+2.65,z,5.08,.24,3.14,D)
  planter(g,x+.21,h+3.74,z+1.35)
 }
 let roof=face(g,w*.31,-d*.36)
 b(roof,limestone,0,h+1.6,0,2.17,2.55,2.2,M)
 b(roof,lead,0,h+2.21,1.13,1.42,1.25,.168,I)
 form(roof,'gable',cotto,0,h+2.74,0,2.76,.931,2.78,TILE)
 for(let j=0;j<3;j++)planter(g,(j-1)*w*.206,6.32,1.31)
}
function campi(p){
 for(let [x,z,h,hue] of [[-625,2872,42,0xaa4f36],[-124,2638,48,0xbc6651],[-685,2406,31,0xb45c39],[410,2585,29,0x965439]]){
  let u=face(p,x,z,0,1.022)
  b(u,hue,0,h*.5,0,6.81,h,6.81,B)
  for(let i=0;i<4;i++){
   let a=face(u,0,0,i*PI/2)
   for(let k of both)b(a,col(hue,1.25),k*2.98,h/2,3.48,.64,h,.29,B)
   loggia(a,-3.04,h,3.04,2,3.04,6.9,'a',calc)
   for(let j=0;j<3;j++)b(a,0x452e22,0,h-4-j*5,3.42,.51,1.29,.109)
  }
  b(u,ivo,0,h-.31,0,7.59,.81,7.59,M)
  b(u,calc,0,h+7.21,0,7.57,.75,7.57,M)
  if(x===-625||x===410){
   form(u,'oct',hue,0,h+9.47,0,3.24,4.12,3.24,B)
   cone(u,0xa05b39,0,h+17.49,0,3.31,12.6,3.31,TILE)
   crest(u,0,h+23.97,0,1.69)
  }else dome(u,0,h+7.55,0,3.72,4.29,lead,12)
 }
}
function yardDetails(g){
 // Repaired plank edges, scoring on the hauling skids, gashed limewash and hand tools.
 for(let i=0;i<318;i++){
  let x=r(2.56,10.44),z=r(13.91,18.95)
  b(g,pick([0x644b32,0x564834,0x929067,0x786c58]),x,1.025+(z-19)*.2,z,r(.023,.24),.009,r(.008,.032),D,[-.197,r(-.027,.027),.008])
 }
 for(let j=0;j<77;j++){
  let x=pick([3.12,5.56,7.44,9.88])+r(-.071,.071),z=r(13.71,18.93)
  b(g,pick([0x553825,0xb89a64,0x8c653f]),x,1.133+(z-19)*.2,z,r(.006,.019),.011,r(.07,.47),W,[-.197,0,0])
 }
 for(let k of both){
  let x=6.5+k*4.99
  for(let j=0;j<3;j++){
   let z=19.32+j*.53,q=group(g,x+k*.19*j,1.033,z)
   form(q,'pot',pick([lead,cotto,0x075156]),0,.246,0,.24,.487,.24,I)
   c(q,0x30251d,0,.483,0,.22,.012,.22,W)
   form(q,'ring',0xd5bc7b,0,.496,0,.24,.24,.151,I,[PI/2,0,0])
   b(q,planks[2],.017,.509,0,.062,.73,.049,D,[.236,.084,-.132])
  }
  e(g,0xffcf7a,x,3.84,19.58,.092,.129,.088,lit)
  cone(g,teal,x,4,19.58,.217,.11,.217,I)
  for(let i=0;i<3;i++)form(g,'ring',0xc79557,x,3.21,18.911-i*.034,.263,.347,.49,D)
 }
 for(let j=0;j<8;j++){
  let z=24.39+j*.25
  b(g,pick(planks),10.96,1.14+j*.046,z,1.92,.047,.191,D,[0,-.286,0])
 }
 for(let j=0;j<4;j++)form(g,'ring',0xd9a66c,9.05,1.077+j*.062,25.62,.47,.432,.56,D,[PI/2,.14,0])
 let desk=face(g,3.52,29.45)
 c(desk,0x23413c,0,1.966,0,.139,.083,.139,I)
 rod(desk,0x405556,[0,2,0],[.07,2.41,.06],.019,I)
 rod(desk,0x405556,[.07,2.41,.06],[.46,2.49,-.03],.018,I)
 cone(desk,teal,.46,2.44,-.03,.124,.13,.124,I)
 c(desk,0xffdfa1,.46,2.368,-.03,.109,.022,.109,lit)
 for(let j=0;j<4;j++){
  let x=4.81+j*.18
  b(g,lead,x,1.944,29.31,.055,.018,.26,I,[0,.096,0])
  c(g,pick(planks),x+.027,1.956,29.53,.031,.24,.031,D,[PI/2,.101,0])
  c(g,brass,x+.015,1.956,29.424,.034,.042,.034,I,[PI/2,.101,0])
 }
 b(g,0x523827,3.15,1.731,29.727,.66,.23,.124,D)
 for(let k of both)c(g,steel,3.15+.189*k,1.746,29.851,.051,.28,.051,I,[PI/2,0,0])
}

// Form independent crowd cells in the unmoving frame. This preserves the pose of passengers
// on moving boats while keeping distant pedestrians out of the overview shadow pass.
let stillPeople
function citizen(parent,x,y,z,s,yaw){
 const v=V(x,y,z)
 while(parent.userData.venicePart){
  parent.updateMatrix()
  v.applyMatrix4(parent.matrix)
  yaw+=parent.rotation.y
  parent=parent.parent
 }
 if(parent===faces[8]){parent=stillPeople;v.sub(stillPeople.position)}
 person(parent,...v.toArray(),s,pick(jackets),pick([skin,0xc37b4d,0xf0b992,0xca916e,0x955736]),yaw)
}
function sculpt(){
 geos.vesalt=geos.p
 let stripe=[],triangles=[]
 for(let i=0;i<90;i++){
  let v=i/89,a=TAU*v*4,n=2*i
  stripe.push(.161*cos(a),v,.161*sin(a),.161*cos(a),v+.111,.161*sin(a))
  if(i<89)triangles.push(n,n+1,n+2,n+2,n+1,n+3)
 }
 geos.vestripe=geo(stripe,triangles)
 geos.vepine=new T.LatheGeometry([[.19,-1],[.74,-.68],[1,-.16],[.88,.28],[.54,.73],[.066,1]].map(a=>new T.Vector2(...a)),7)
 geos.vebush=new T.IcosahedronGeometry(1,0)
}

function orologio(p){
 let g=face(p,-147.4,3049,0,1.02)
 for(let k of both){
  b(g,ivo,k*5.08,4.05,-5.17,3.98,8.15,10.52,M)
  b(g,calc,k*7.69,8.2,-5.19,2.1,16.5,10.5,M)
  for(let j=0;j<4;j++)slit(g,k*7.69,.31+j*4.21,.17,1.01,3.35)
 }
 form(g,'a',ivo,0,5.14,-5.17,6.27,3.12,10.48,M)
 b(g,calc,0,18.13,-5.17,14,19.8,10.54,M)
 for(let y of [8.38,18.8,23.16,28.31])b(g,ivo,0,y,.07,14.4,.46,1.05,M)
 b(g,0x1b3044,0,13.64,.124,9.83,9.87,.16)
 c(g,ivo,0,13.64,.37,4.8,.31,4.8,M,[PI/2,0,0])
 c(g,0x143462,0,13.64,.58,4.07,.18,4.07,I,[PI/2,0,0])
 for(let i=0;i<24;i++){
  let a=i*TAU/24
  b(g,lead,4.37*sin(a),13.64+4.37*cos(a),.57,.21,.46,.14,I,[0,0,-a])
  e(g,brass,3.53*sin(a),13.64+3.53*cos(a),.76,.16,.16,.092,I)
 }
 form(g,'ring',brass,0,13.64,.73,2.24,2.24,1.15,I)
 e(g,brass,0,13.64,.86,.56,.56,.27,I)
 rod(g,brass,[0,13.64,.77],[-2.24,16.64,.77],.109,I)
 for(let k of both){
  for(let j=0;j<3;j++)slit(g,k*5.93,9.26+j*3.24,.24,1.22,2.31)
  b(g,0x164376,k*2.98,21,.25,1.46,2.51,.27,I)
  e(g,brass,k*2.98,21,.58,.51,.48,.27,I)
 }
 slit(g,0,19.1,.21,3.27,3.99,0x664332)
 b(g,0x192f4d,0,25.62,.32,11.4,3.74,.29)
 e(g,brass,0,25.13,.68,2.69,.71,.38,I)
 for(let k of both)e(g,ivo,k*1.09,25.94,.71,1.31,.54,.27,I,[0,0,.39*k])
 form(g,'bell',0x514133,0,29.74,-3.12,1.21,2.82,1.21,I)
 for(let k of both){
  e(g,teal,k*2.65,29.74,-3.12,.41,1.21,.56,I)
  e(g,teal,k*2.65,31.12,-3.12,.33,.41,.36,I)
  rod(g,teal,[k*2.65,30.27,-3],[k*1.14,31.52,-3],.14,I)
 }
}
function mosaici(p){
 let g=local(p,-137,1.03,3083,423);g.rotation.y=-PI/2
 for(let j=-2;j<=2;j++){
  let x=j*11.3,w=j?8.29:10.46,h=j?11.04:12.61,u=j?5.46:7.21
  // Double-leaf bronze doors with small bosses and layered archivolts.
  for(let k of both){
   let X=x+k*w*.145
   b(g,0x503527,X,3.42,.52,w*.277,6.87,.19,D)
   for(let m=0;m<5;m++)for(let n of both){
    let xx=X+n*w*.064,y=.84+m*1.261
    b(g,0x75492c,xx,y,.632,w*.114,1.09,.068,I)
    b(g,0x3f2e24,xx,y,.672,w*.096,.964,.058,I)
    e(g,brass,xx,y,.726,.135,.131,.079,I)
   }
   c(g,0xb6a48d,x+w*.319*k,3.57,.68,.171,7.14,.171,M)
   c(g,ivo,x+w*.319*k,6.9,.68,.271,.28,.271,M)
  }
  let alt=j?2.59:3.71
  form(g,'ad',0xcd8741,x,7.15,.637,w*.698,alt,.22,I)
  form(g,'ar',calc,x,7.17,.68,w*.698,alt,.22,M)
  for(let i=0;i<36;i++){
   let a=PI*i/35
   e(g,i%3?ivo:rose,x+cos(a)*w*.48,h-w*.58+sin(a)*w*.552,.82,.121,.119,.134,M)
   e(g,i%3?calc:brass,x+cos(a)*5.15,16+sin(a)*u*.92,.79,.13,.13,.166,M)
  }
  function tableau(y,z,R,H,num){
   for(let i=-num;i<=num;i++){
    let f=i/(num+.65),X=x+R*f,top=H*sqrt(1-f*f),s=top*r(.54,.81)
    let hue=pick([0x803a24,0x26375f,0x21807c,0xa32a21,0xe5bc73,0x7d483a,0x672222])
    e(g,brass,X,y+s*.82,z,.25*s,.24*s,.092,I)
    e(g,hue,X,y+s*.39,z+.046,.157*s,.41*s,.076)
    e(g,0xcc9b67,X,y+s*.83,z+.105,.108*s,.14*s,.082)
    b(g,pick([0x9c4a22,0x354556,0xbd9529]),X,y+.226,z+.127,R*1.88/num,.21,.063,M)
   }
  }
  tableau(7.1,.786,w*.32,alt,4)
  if(j)tableau(16.05,.382,4.49,u*.83,5)
  else{
   for(let i=-9;i<=9;i++){
    let X=i*.504,H=6.02*sqrt(max(.01,1-(X/4.78)**2))
    b(g,brass,X,16+H*.5,.48,.066,H,.081,I)
   }
   for(let i=0;i<7;i++){
    let y=.45+i*.82
    b(g,brass,0,16+y,.47,9.54*sqrt(1-(y/6.2)**2),.074,.1,I)
   }
  }
  for(let k of both){
   let X=x+k*5.19
   for(let a of [1.4,4.1,6.38,8.62,10.86])e(g,a<6.4?rose:ivo,X,a,.96,.217,.219,.22,M)
  }
 }
 // The four gilded horses are small architectural figures on the loggia.
 for(let x of [-3.65,-1.26,1.26,3.65]){
  let q=face(g,x,1.39,x*.061,14.31)
  b(q,limestone,0,.051,0,1.98,.28,2.23,M)
  e(q,brass,0,1.5,0,.48,.48,1.08,I)
  e(q,brass,0,2.09,.73,.296,.812,.36,I,[.41,0,0])
  e(q,brass,0,2.57,1.16,.28,.36,.52,I,[.46,0,0])
  for(let k of both)for(let j of both){
   let xx=k*.265,z=j*.67
   rod(q,brass,[xx,1.38,z],[xx,.79,z+k*.17],.16,I)
   rod(q,brass,[xx,.8,z+k*.17],[xx,.15,z-.15*k],.103,I)
   cone(q,brass,k*.152,2.98,.982,.075,.36,.074,I)
  }
 }
}
function campoLife(p){
 let g=local(p,-241,0,3083,370)
 for(let k of both){
  for(let i=0;i<8;i++){
   let x=-39+i*9.7,z=k*31
   for(let j=0;j<15;j++)b(g,j%2?ivo:0x943029,x+(j-7)*.577,4.57,z,.577,.081,5.16,cloth,[k*-.27,0,0])
   for(let d of both){
    c(g,ash,x+4.24*d,2.5,z-k*2.41,.049,3.18,.049,D)
    for(let l of both){
     let X=x+d*1.91,Z=z-k*3.25+l*1.18
     c(g,ash,X,1.46,Z,.061,.82,.061,D);c(g,ivo,X,1.84,Z,.664,.092,.664,M)
     for(let h of both){
      b(g,0x945833,X+h*.91,1.49,Z,.456,.125,.46,D)
      b(g,0x935231,X+h*1.15,1.73,Z,.083,.587,.46,D)
      for(let n of both)b(g,0x71462c,X+h*.91,1.22,Z+n*.169,.39,.41,.074,D)
     }
    }
   }
  }
 }
 for(let i=0;i<104;i++){
  let x=17+11.6*sin(i*.39)+r(-1.9,1.9),z=-6+r(-4,4),hue=pick([0x262e37,0x595249,0x4e5867,0x83889a])
  e(g,hue,x,1.203,z,.102,.113,.164)
  e(g,teal,x,1.309,z+.124,.066,.088,.06)
  for(let k of both)rod(g,0xa97349,[x+k*.054,1.139,z],[x+k*.05,1.02,z+.047],.013)
 }
 for(let i=0;i<7;i++){
  let a=group(g)
  for(let n=0;n<3;n++)person(a,n*.67,1.03,.26*cos(n),.971,pick(jackets),skin,0,{walk:1.1})
  animate(a,t=>{let u=t*.064+i;a.position.set(21*cos(u),0,21.2*sin(u));a.rotation.y=-u})
 }
}

register(8,{height,color:(x,z,h)=>h>0?col(h>.48?0x80813c:0x859150,.65+.66*noise(x*.05,z*.04)):h>-.5?0x8c8a63:0x375854,seaColor:0x166f67,
 build(p){stillPeople=local(p,-221,1,2952,3050);sculpt();archForms();hullDesign();piazza(p);sestieri(p);isole(p);traffic(p);teza(p);mercato(p);ferryStop(p);bacino(p);campi(p);yardDetails(rio(p,80));orologio(p);mosaici(p);campoLife(p);consolidate(p)},
 views:{
 match:[[-366,56,3498],[-218,23,3122],26.15,181.8],
 molo:[[-295,25,3442],[-198,26,3150],30,181.8],dogleg:[[-278,93,3498],[-262,14,3081],24,181.8],canal:[[-387,106,3414],[-263,12,3058],30,181.8],rialto:[[-304,4.18,2903],[-300,6.6,2860],35,181.4],facciata:[[-218,3.72,3071],[-137,16.6,3083],32,181.4],back:[[-283,5.2,3074],[-138,38.1,3095],55,181.4],
 street:[pt(15.5,2.67,-1.18),pt(-4,3.79,1.36),56,182.3],
 bridge:[pt(-10.79,5.97,7.97),pt(-11.8,4.21,3.68),46,181.15],shutters:[pt(23.7,5.51,9.51),pt(26.55,6.66,14.9),42,181.48],slip:[pt(3.5,2.67,-.41),pt(6.47,2.78,21.4),39,182],underHull:[pt(7.23,2.67,30.85),pt(6.86,2.34,21.34),53.2,181.7],inside:[pt(5.14,2.67,31.43),pt(5.76,2.33,23.34),54.5,181.7],
 macro:[pt(4.214,2.12,29.51),pt(4.12,1.989,29.28),43,182],
 action:[[-233.62,2.64,3215.51],[-230.44,1.98,3217.19],43,182.2]
 },
 keys:[[.89,[-111,164,3602],[-268,18,3048],48],[1.54,[-217,62,3425],[-201,25,3143],41],[2.16,[-186,11.6,3329],[-128,19,3184],47],[2.65,[-152,2.19,3274],[-75,5.8,3260],51],[3.32,[-76,8.88,3261],[-3,8,3232],50]],
 interact:'Pull the chain hoist'
})
})();
