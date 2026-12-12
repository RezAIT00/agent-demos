;(()=>{
// France · La première note. Local metres above the Seine.
const S=2810, E=3035, M=139, H=7, signs=[-1,1], brass=0xd59f55,crimson=0x9f2031, petrol=0x135951, walnut=0x743727, pewter=0x506070, coal=0x242733, chalk=0xffefd7
const river=x=>S+ss(250,1070,abs(x))*155*sin(x*.0057), shore=x=>82+ss(330,1100,abs(x))*12*sin(x*.017)
const plateau=(x,z)=>7+ss(2670,2360,z)*24+ss(2340,1700,z)*(34*noise(x*.003,z*.004)+10*noise(x*.006,z*.01))+
 ss(1690,900,z)*(32+37*sin(x*.007+.004*z)+101*noise(.005*x,.002*z)+22*noise(x*.016,z*.015)+10*noise(x*.029,z*.032))
function height(x,z){
 let dz=abs(z-river(x))-shore(x)
 return mix(-6-3*noise(x*.05,z*.06),plateau(x,z),ss(-1,15,dz))
}
const color=(x,z,y)=>y<1?0x54645b:z<1680?0x436337:abs(x)<266&&z>2300&&z<2680?0x678346:z<2080?[0x89914a,0xb9ac5e,0x7e9c53,0x516a37][floor(hash(floor((x+.4*z)/68),floor(z/84))*4)]:abs(x)<119&&z>2895?0x718945:0x878684
const stoneColors=[0xebd4ad,0xdac5a7,0xe8dcc7,0xf5e2bb,0xddd4c2,0xc9baa8]
const zinc=[0x657284,0x647385,0x516173,0x8693a3,0x6d7780],foliage=[0x477339,0x687d2d,0x667e39,0x859642,0x45623a,0x758f43,0x406140]
const ring=(p,c,x,y,z,w,d=w,type=iron,a=0)=>add(p,'t',c,x,y,z,w,d,w,type,[PI/2+a,0,0])
const seg=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
const lintel=(p,c,a,b,w,h,type=iron)=>{
 let D=V(...b).sub(V(...a)),mid=V(...a).addScaledVector(D,.5)
 box(p,c,...mid.toArray(),w,D.length(),h,type,new T.Quaternion().setFromUnitVectors(Y,D.normalize()))
}
function tower(p){
 const g=group(p,0,H,E),near=local(g,0,0,0,385)
 const oxide=0x745140, bronze=0x9c7150, dark=0x513b36, edge=0xc29263, light=0xffac45
 const levels=[[0,53.4,15],[6,50.7,15],[18,45.3,15],[30,39.9,15],[42,34.5,15],[48,31.8,15],[57.63,27.8,14.8],[69,23.3,14.2],[80,19.6,13.3],[91,16.3,12.4],[103,13.1,11.4],[115.73,10.645,10.41]]
 function coords(y){
  let i=1;while(i<levels.length-1&&levels[i][0]<y)i++
  let a=levels[i-1],b=levels[i],t=cl((y-a[0])/(b[0]-a[0]))
  return [mix(a[1],b[1],t),mix(a[2],b[2],t)]
 }
 function trellis(a,b,c,d,w,h,z,frame=g){ // lower edge, upper edge
   const interp=(x,y,f)=>x.map((v,i)=>mix(v,y[i],f))
   for(let [P,Q] of [[a,d],[b,c]]){
    rod(frame,h?bronze:oxide,P,Q,w,iron)
    if(h){
     let A=interp(a,b,P==a?.06:.94),B=interp(c,d,Q==c?.06:.94)
     rod(g,dark,A,B,w*.64,iron)
     for(let i=0;i<12;i++)rod(near,bronze,interp(P,Q,i/12),interp(A,B,(i+1)/12),w*.18,iron)
    }
   }
   rod(frame,bronze,c,d,w*.88,iron)
   if(z)rod(frame,oxide,interp(a,c,.5),interp(b,d,.5),w*.55,iron)
 }
 for(let i of signs)for(let j of signs){
  let x=i*50.7,z=j*50.7
  for(let [w,y,h,c] of [[23.6,1.35,2.7,0xb59a75],[21,3.8,2.2,0xe1bf90],[19.5,5.1,.5,0x8b6d50],[18.8,5.62,.62,0xccac82]])box(g,c,x,y,z,w,h,w)
  for(let n=1;n<levels.length-1;n++){
   let [y,u,b]=levels[n],[y2,v,b2]=levels[n+1], pt=(y,s,t)=>{let [a,w]=coords(y);return [i*(a+s*w/2),y,j*(a+t*w/2)]}
   for(let s of signs)for(let t of signs){
    let a=pt(y,s,t),b=pt(y2,s,t)
    lintel(g,oxide,a,b,1.14,1.14)
    for(let side of signs){
     let shift=v=>[v[0]+side*.57,v[1],v[2]+ .46*j]
     rod(g,bronze,shift(a),shift(b),.12,iron)
    }
    if(s===1||t===1)egg(g,light,...a,.18,.19,.18,lit)
    for(let k=0;k<7;k++)if(n<6)for(let m of signs){
     let v=pt(mix(y,y2,k/7),s,t);add(near,'e',edge,v[0]+m*.4,v[1],v[2]+j*.58,.048,.048,.048,iron)
    }
   }
   for(let s of signs){
    trellis(pt(y,-1,s),pt(y,1,s),pt(y2,-1,s),pt(y2,1,s),.29,true,true)
    trellis(pt(y,s,-1),pt(y,s,1),pt(y2,s,-1),pt(y2,s,1),.29,true,true)
   }
  }
  if(i==1||j==-1){
   // Stair-step double cabin, running between rails on the outside of the rake.
   const track=(y,d=0)=>{let [x,w]=coords(y);return [i*(x+w*.5+1.3),y,j*(x+d)]}
   for(let k=1;k<levels.length-1;k++)for(let s of signs){
    let y=levels[k][0],end=levels[k+1][0]
    rod(g,coal,track(y,2*s),track(end,2*s),.21,iron)
    rod(g,edge,track(y,1.75*s),track(end,1.75*s),.088,iron)
    if(s===1)for(let q=y;q<end;q+=1.36)rod(near,bronze,track(q,-2.2),track(q,2.2),.084,iron)
    let rail=track(end,2*s)
    rod(g,oxide,rail,[rail[0]-i*1.3,end,rail[2]+j*s*(coords(end)[1]/2-2)],.17,iron)
   }
   let car=local(g,0,0,0,2080),offset=2.86*i
   // The running frame rides behind the glass, with two pairs of guide rollers.
   for(let s of signs){
    for(let k=0;k<2;k++){
     let a=[-offset,0,s*2],b=[-1.08*i*k,2.63*k-1.35,s*1.61]
     rod(car,coal,a,b,.11,iron)
     rod(car,pewter,a,[-1.54*i+b[0],b[1],s*1.61],.11,iron)
    }
    cyl(car,coal,-offset+.24*i,0,s*2,.31,.22,.31,iron,[PI/2,0,0])
    cyl(car,brass,-offset+.24*i,0,s*2,.17,.254,.17,iron,[PI/2,0,0])
   }
   for(let k=0;k<2;k++){
    let a=-1.08*i*k,y=2.63*k
    box(car,0x94332a,a,y-.97,0,3.15,.68,3.78,iron)
    box(car,0x344551,a,y+.24,0,2,1.62,2.3)
    box(car,0x90b4c3,a,y+.24,0,3.27,1.65,3.86,glass)
    for(let s of signs)for(let l=-2;l<=2;l++){
     box(car,crimson,a+1.65*s,y+.23,l*.925,.09,1.78,.086,iron)
     box(car,crimson,a+l*.78,y+.23,s*1.93,.084,1.78,.098,iron)
    }
    for(let h of [-1.26,1.23])box(car,brass,a,y+h,0,3.38,.13,4,iron)
    for(let s of signs)for(let l=-1;l<=1;l++){
      add(car,'e',pick([chalk,ink,petrol]),a+1.39*s,y+.04,l*1.57,.16,.32,.21)
      add(car,'e',0xca8f66,a+1.39*s,y+.43,l*1.57,.115,.15,.115);add(car,'e',coal,a+1.39*s,y+.506,l*1.57,.127,.091,.121)
    }
   }
   liftTrim(car,i);animate(car,t=>{let y=56+46*sin((t-137.1)*.066-.37+(i+j-2)*1.4);car.position.set(...track(y));car.position.x+=offset})
  }
 }
 // Basket of nested open arches, punched spandrels, a deep riveted belt.
 for(let i=0;i<4;i++){
  let m=group(g);m.rotation.y=i*PI/2
  let arch=(u,k=0)=>[sin(u)*37.6,6.3+(33.65+k)*cos(u),46.8-14.3*cos(u)]
  for(let n=0;n<56;n++){
   let a=PI*(n/56-.5),b=PI*((n+1)/56-.5)
   for(let v of [0,2.4])rod(m,v?oxide:bronze,arch(a,v),arch(b,v),v?.47:.68,iron)
   rod(m,oxide,arch(a),arch(b,2.4),.17,iron)
   rod(m,oxide,arch(a,2.4),arch(b),.17,iron)
   if(abs(a)<1.04){
    let V=arch(a,2.4),W=arch(b,2.4)
    rod(m,oxide,V,[V[0]*.94,50,35],.14,iron)
    rod(m,bronze,V,[W[0]*.94,50,35],.12,iron)
    if(n%2===0)add(m,'e',light,...arch(a),.15,.15,.15,lit)
   }
  }
  for(let [y,span,h] of [[57.63,35.36,7.8],[115.73,19.9,5.2],[276.13,8.3,3.6]]){
   let count=y<90?36:y<250?24:12,w=span*2/count
   for(let [yy,z,d,c] of [[-h,span-.73,.75,oxide],[-h+.62,span-.72,.33,edge],[-1.7,span,.86,bronze],[-1,span,.6,dark],[-.41,span,.33,edge],[.01,span,.32,bronze],[1.28,span,.13,dark]]){
    box(m,c,0,y+yy,z,span*2,.99*d,d,iron)
   }
   for(let k=0;k<count;k++){
    let x=-span+(k+.5)*w
    rod(m,bronze,[x-w*.5,y-h,span-.8],[x+w*.5,y-2,span],.15,iron)
    rod(m,oxide,[x+w*.5,y-h,span-.8],[x-w*.5,y-2,span],.15,iron)
    box(m,bronze,x,y-.99,span+.32,.23,.74,.26,iron)
    box(m,dark,x,y+.65,span,.056,1.31,.054,iron)
    add(m,'e',light,x,y-.88,span+.49,.092,.095,.092,lit)
    if(rand()<.5)person(m,x,y+.17,span-.65,r(.85,1))
   }
   let w2=y<90?21:y<250?11:5
   box(m,0x614333,0,y-.4,span-w2/2,2*span,.7,w2,iron)
   let vw=span*1.46
   box(m,dark,0,y+1.96,span-4,vw,3.93,4)
   for(let a=0;a<floor(vw/1.7);a++){
    let x=(a+.5)*1.7-vw/2
    box(m,pick([0x526477,0x455166,0x26354a,0x5d5958,0xffcb87]),x,y+2.25,span-1.96,1.53,2.48,.12,rand()<.14?lit:iron)
   }
   box(m,bronze,0,y+4,span-3.9,vw+.5,.44,5.3,iron)
  }
  // One much lighter shaft above the second level.
  const radius=y=>5+10.85*(.105*((276.13-y)/160.4)+.895*pow(max(0,(276.13-y)/160.4),2.35))
  let bands=[115.73,132,147,161,175,188,201,214,226,237,247,257,267,276.13]
  for(let k=1;k<bands.length;k++){
   let a=bands[k-1],b=bands[k],A=radius(a),B=radius(b)
   for(let j of signs){
    let pt=(y,d)=>[j*(radius(y)-d),y,radius(y)]
    for(let d of [0,max(.88,A*.14)])rod(m,d===0?bronze:oxide,pt(a,d),pt(b,d),.36,iron)
    for(let n=0;n<6;n++)rod(m,bronze,pt(mix(a,b,n/6),n%2?0:max(.88,A*.14)),pt(mix(a,b,(n+1)/6),n%2?max(.88,A*.14):0),.14,iron)
   }
   trellis([-A,a,A],[A,a,A],[-B,b,B],[B,b,B],.34,false,true,m)
   for(let j of signs){rod(m,bronze,[j*.51*A,a,A],[j*.51*B,b,B],.124,iron);rod(m,bronze,[j*A,a,A],[j*.51*B,b,B],.135,iron)}
   for(let l of [0,.33,.66])add(m,'e',light,...[mix(A,B,l),mix(a,b,l),mix(A,B,l)],.15,.175,.15,lit)
  }
  for(let x of [-1.78,-.97,.97,1.78])box(m,bronze,x,197,1.7,.22,159,.25,iron)
  for(let h=118;h<274;h+=4)rod(m,dark,[-1.72,h,1.7],[1.72,h+4,1.7],.12,iron)
  for(let k=0;k<6;k++){
   let a=TAU*k/6
   rod(m,edge,[4.6*cos(a),277,4.6*sin(a)],[1.42*cos(a),295,1.42*sin(a)],.14,iron)
  }
 }
 for(let [y,h,w,c] of [[278,6,6,oxide],[282,2,7.8,dark],[285,4.5,5.4,bronze],[288,1.4,6,edge],[292,5.9,3.07,bronze],[296,2.35,3.88,dark],[298,1.8,3.98,light],[301,4.7,2.53,oxide],[306,7.8,1.8,0xd7d2bd],[314,9,.9,0xc9c6b8],[324,11.9,.42,0xd9dad5]]){
  cyl(g,c,0,y,0,w,h,w,c===light?lit:iron)
 }
 for(let y of [287,289,292,300,305,308,312,314,318,321,324])cyl(g,edge,0,y,0,y<301?4.68:1.23,.35,y<301?4.68:1.23,iron)
 egg(g,0xff4826,0,329.65,0,.45,.36,.45,lit)
 let beacon=group(g,0,298,0)
 for(let s of signs){
  let beam=grid(beacon,14,9,(u,v)=>[s*v*485,v*(1.75+sin(u*TAU)*9),v*8*cos(u*TAU)],0xffdf99,mist)
  let m=mat(mist);beam.material=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,vertexColors:true,vertexShader:m.vertexShader,fragmentShader:m.fragmentShader.replace("gl_FragColor=","a*=(1.-smoothstep(61.,484.,abs(lp.x)))*.84;gl_FragColor=")})
 }
 animate(beacon,t=>beacon.rotation.y=t*.25)
}

function tree(p,x,y,z,h=12,hero=false){
 let R=h*r(.245,.377),tr=[x,y,z],fork=[x+r(-.35,.35),y+h*.42,z+r(-.3,.3)],c=pick(foliage)
 rod(p,0x756147,tr,fork,h*.024,'wood')
 let n=hero?11:3
 for(let k=0;k<n;k++){
  let a=k*2.4,b=cos(a)*R*.58,d=sin(a)*R*.58,v=k===0?[x,y+h*.837,z]:[x+b,y+r(.57,.81)*h,z+d]
  let f=pick([c,c,pick(foliage)])
  if(!hero)rod(p,0x77644f,fork,v,h*.013,'wood')
  if(hero){
   let q=[x+b*.86,y+h*.53,z+d*.81]
   rod(p,0x83684c,fork,q,h*.012,'wood')
   rod(p,0x735b44,q,v,h*.008,'wood')
   for(let j=0;j<6;j++){
    let u=v[0]+r(-.48,.48)*R,v1=v[1]+r(-.42,.42)*R,w=v[2]+r(-.48,.48)*R
    rock(p,pick([c,f,pick(foliage)]),u,v1,w,R*.38,R*.31,R*.43,'leaf',[r(-1,1),a,r(-1,1)])
   }
  }
  rock(p,f,...v,R*.8,R*.84,R*.83,'leaf',[r(-1,1),a,r(-1,1)])
 }
}
let promenade
function passerby(p,x,y,z,...dress){person(promenade,x,y,z-2870,...dress)}
function paris(p){
 promenade=local(p,0,0,2870,1430)
 // Contour-bound copses above the cultivated plateau
 for(let k=0;k<5280;k++){
  let z=r(544,2030),x=r(-1,1)*(.414*z-14),h=height(x,z)
  if(z>1480&&noise(x*.009,z*.011)<.16+.81*ss(1520,2060,z))continue
  let a=r(5,11);rock(p,pick(foliage),x,h+a*.48,z,a*.87,a,a*.86,'leaf',[0,r(0,3),r(-.4,.4)])
 }
 for(let j=0;j<7;j++){
  let z=1660+j*62
  for(let k=-17;k<=17;k++){
   let x=k*30+sin(j)*45
   for(let m=0;m<5;m++){
    let u=x+m*6;rod(p,0xbeab7c,[u,height(u,z)+.6,z],[u+6,height(u+6,z)+.6,z],1.12,'sand')
   }
   if(k%5===0)for(let m=0;m<6;m++){
    let v=z+m*10;tree(p,x,height(x,v)-1,v,9)
   }
   if(rand()<.054){
    box(p,0xe8d1aa,x,height(x,z)+1,z-12,19,9,10,town)
    add(p,'roof',0x934731,x,height(x,z)+7,z-12,14,4,8,'tile')
   }
  }
 }
 const roofBase=new T.BoxGeometry(1,1,1,1,2,1),pos=roofBase.attributes.position
 for(let i=0;i<pos.count;i++){
  let y=pos.getY(i),q=y<0?1:y===0?.78:.46
  pos.setXYZ(i,pos.getX(i)*(1-(1-q)*.33),y===0?.21:y,pos.getZ(i)*q)
 }
 roofBase.computeVertexNormals();geos.parisRoof=roofBase
 function parcel(x,z,w,d,angle){
  let cosA=cos(angle),sinA=sin(angle),px=(a,b)=>x+cosA*a+sinA*b,pz=(a,b)=>z-sinA*a+cosA*b
  const part=(a,b,width,depth,rot)=>{
   let h=r(13.2,25.1),c=pick(stoneColors),y=plateau(px(a,b),pz(a,b)),size=rot?depth:width,fat=rot?width:depth
   let B=(k,c,u,v,q,w,h,d,t)=>add(p,k,c,px(a+(rot?q:u),b+(rot?-u:q)),v+y,pz(a+(rot?q:u),b+(rot?-u:q)),w,h,d,t,[0,angle+(rot?PI/2:0),0])
   B('b',c,0,h/2-3,0,size,h+6,fat,town)
   let roofHeight=3.43+hash(floor(x+a),floor(z+b))*2.47
   B('parisRoof',pick(zinc),0,h+roofHeight/2,0,size+.72,roofHeight,fat+.57,'iron')
   if(z>2654&&abs(x)<700){
    B('b',0x5b6171,0,h+roofHeight+.047,0,size*.83,.27,.78,'iron')
    B('b',0x293541,0,h-1.01,0,size+.39,.23,fat+.65,'iron')
    for(let i of signs){
     B('b',0xc3bca1,0,h-4.44,i*(fat*.5+.37),size+.12,.25,.97)
     B('b',0x3c4346,0,h-3.71,i*(fat*.5+.76),size+.12,.18,.12,iron)
    }
    let q=hash(floor(x*2+a),floor(b+z*2))
    if(q>.67){
     let t=(size*.5-4)*Math.sign(q-.81)
     B('c',c,t,h*.51,fat*.288,3.19,h,3.19,town)
     B('c',0xd5c6b4,t,h,fat*.288,3.53,.674,3.53)
     B('s',0x566377,t,h+1.17,fat*.288,3.31,4.56,3.31,iron)
     B('k',0x37414c,t,h+5.56,fat*.288,1.61,4.22,1.61,iron)
     B('c',0xab8b45,t,h+7.86,fat*.288,.095,1.115,.095,iron)
    }
   }
   B('b',pick(stoneColors),0,h-.4,0,size+.73,.65,fat+.83)
   if(z>2280&&abs(x)<710){
    for(let l of [7.5,h-3.76])B('b',0x948983,0,l,0,size+.62,.31,fat+1)
    for(let q=-size/2+2;q<size/2-1;q+=5.05){
     let v=sign()
     B('b',0xbebdba,q,h+1.21,fat*.462*v,1.76,2.45,1.9)
     B('b',coal,q,h+1.26,(fat*.462+.98)*v,1.1,1.77,.08)
    }
   }
   for(let j=0;j<(size>39?3:1);j++){
    let q=r(-.42,.42)*size,b=r(-.26,.26)*fat,H=r(4.9,6.7)
    B('b',pick([0xb49071,0xbb7859,c]),q,h+H-1.64,b,2.11,3.28,1.01,'brick')
    B('b',0x5b5453,q,h+H,b,2.45,.23,1.22)
    if(abs(x)<549&&z>2250)for(let sign of signs)B('c',0x8c4b34,q+sign*.58,h+H+.42,b,.26,.68,.26)
   }
  }
  part(0,-(d-13)/2,w,13,false)
  part(0,(d-13)/2,w,13,false)
  for(let s of signs)part(s*(w-13)/2,0,13,d-26,true)
  tree(p,x,plateau(x,z),z,r(10,17))
 }
 for(let s of signs)for(let j=0;j<15;j++)for(let k=0;k<13;k++){
  let x=s*(191+j*78),z=2100+k*77+(j>1?river(x)-S:0)
  if(k>7)z+=282
  if(abs(x)>z*.414-59||Math.hypot(abs(x)+46,z+52)>3597||abs(z-river(x))<150)continue
  if(abs(x)<272&&z<2670&&z>2260)continue
  if(x>0&&x<240&&z>2920)continue
  if(x<0&&x>-240&&z>2920&&z<3054)continue
  let theta=(river(x+7)-river(x-7))/14
  parcel(x,z,63+r(-4,4),58+r(-5,6),-.47*theta+r(-.067,.067))
 }
 for(let z=2080;z<2330;z+=78)for(let x=-110;x<120;x+=76)parcel(x,z,61,57,.085)
 for(let s of signs)for(let k=0;k<5;k++)for(let j=0;j<21;j++){
  let x=s*(62+k*11),z=3123+j*20
  tree(p,x,H,z,r(10,18),k===1&&j<7)
 }
 for(let z of [3152,3256,3360,3464]){
  box(p,0xa6b554,0,7.075,z,90,.15,94,terrain)
  for(let s of signs){
   box(p,0xe1c494,s*49,7.08,z,7,.16,104,'sand')
   box(p,0x405f30,s*43,7.49,z,1.34,.94,94,'leaf')
   box(p,0xe8d7aa,0,7.08,z+51,117,.16,6,'sand')
   for(let k=0;k<18;k++)passerby(p,r(46,52)*s,7.16,z+r(-45,44),r(.77,1.12))
  }
 }
 box(p,0xceb891,0,7.01,E,157,.15,155,'sand')
 for(let i=0;i<206;i++){
  let x=r(-75,75),z=E+r(-72,72)
  if(abs(x)>39&&abs(z-E)>38)continue
  passerby(p,x,7.1,z,r(.6,1.08))
 }
 for(let s of signs){
  for(let k=0;k<18;k++)for(let j=0;j<4;j++){
   let x=(80+j*11.4)*s,z=2944+k*9.9
   if(s===1&&z>3077)continue
   tree(p,x,H,z,r(9,15),s===1&&k>=11)
  }
  for(let n=0;n<37;n++){
   let z=2415+n*6.5
   for(let k=0;k<4;k++){
    let x=(45+k*10+(2670-z)*.11)*s
    tree(p,x,plateau(x,z)-.22,z,r(8,15))
   }
   let y=plateau(0,z)
   box(p,0x95a35c,s*31,y,z,40,1.35,6.74,terrain)
   for(let w of [17,42])box(p,0xe3cca1,s*w,y+.48,z,4,1.03,6.8,'sand')
  }
  for(let k=0;k<19;k++){
   let t=k/18,x=s*(61+165*t),z=2403+135*t*t,a=-s*Math.atan(270*t/165)
   let B=(c,y,w,h,d,b=0,type='base')=>box(p,c,x+b*sin(a),y,z+b*cos(a),w,h,d,type,[0,a,0])
   B(0xe9d4ae,31,18,39,29,0,town)
   B(0xf6e9cb,50.3,18,1.9,31)
   B(0x9b9b97,51.5,18,.65,28)
   for(let k of [-1,1])B(0xf4e3bd,40,1.36,19,2.3,k*15)
  }
  box(p,0xe8d1ad,s*64,39,2408,45,35,48,town)
  box(p,0xf4e7cc,s*64,56,2408,48,1.8,50)
  for(let k=0;k<9;k++)box(p,0xf1e8c8,s*(45+k*4.5),45,2433,1.8,20,2.1)
 }
 // Terraced fountains, jets and separate retaining walls at Chaillot.
 for(let j=0;j<10;j++){
  let z=2454+22*j,y=plateau(0,z-11)+.7
  box(p,0xd7c9b1,0,y-3,z,30,6.8,22.3)
  box(p,0x399698,0,y+.44,z,27,.24,21,'wet')
  for(let s of signs){
   for(let i=0;i<2;i++){
    let x=s*10,q=z+i*9-6
    path(p,0xbbe4e6,seg(8,v=>[x*(1-v*.4),y+.62+3.8*4*v*(1-v),q+2.8*v]),.11,'foam')
    add(p,'e',0xe3f6e9,6*s,y+.59,q+2.8,.87,.22,1.12,'foam')
   }
   for(let k=0;k<5;k++)passerby(p,r(15,19)*s,y+.34,z+r(-10,8),r(.8,1.07))
  }
 }
}

function lamp(p,x,y,z,h=4.2){
 cyl(p,coal,x,y+h*.42,z,.072,h*.84,.072,iron)
 for(let [v,w,l] of [[.062,.17,.122],[.148,.14,.062],[.775,.126,.047],[.811,.17,.045],[.978,.34,.038]])cyl(p,coal,x,y+h*v,z,w,h*l,w,iron)
 cyl(p,0xffcd84,x,y+h*.89,z,.215,h*.14,.215,lit)
 for(let a=0;a<4;a++)rod(p,coal,[x+.19*cos(a*PI/2),y+.82*h,z+.19*sin(a*PI/2)],[x+.335*cos(a*PI/2),y+.97*h,z+.335*sin(a*PI/2)],.024,iron)
 cone(p,coal,x,y+h*1.02,z,.33,h*.096,.33,iron)
}
function quay(p){
 const width=10.5
 for(let j=-95;j<=95;j++){
  let x=j*width,z=river(x),a=-Math.atan((river(x+4)-river(x-4))/8)
  for(let side of signs){
   let l=z+side*shore(x),B=(c,b,y,d,h,t)=>box(p,c,x+b*side*sin(a),y,l+b*side*cos(a),width/Math.cos(a)+.4,h,d,t,[0,a,0])
   B(0x938571,4,-2,8,7,'brick')
   B(0x574c43,.1,.21,.44,.77,'wet')
   B(0xd5c7b3,4,1.6,8.48,.34)
   B(0xb5a28f,12,3.42,9,7.13,'brick')
   B(0xd5c4a7,7.6,7.1,.72,.62)
   B(0xb7ae9e,13.8,7,12,.23)
   B(0x514e50,25,7,12,.16,'asphalt')
   let h=abs(x)
   if(h>23&&abs(x-M)>14){
    B(0x9e9483,7.6,7.49,.6,.8)
    B(0xd1bd9c,7.6,7.96,.78,.2)
    if(j%2===0)lamp(p,x,7.1,l+side*9.22)
    tree(p,x,7.09,l+side*17,r(10,17),h<110)
    if(h<440){
     if(side===1||j%2===0)passerby(p,x,7.12,l+side*10.8)
     if(j%2===0)passerby(p,x,1.78,l+side*4.2)
     for(let s of signs){
      cyl(p,coal,x+s*3.1,2,l+.7*side,.22,.49,.22,iron)
      cyl(p,coal,x+s*3.1,2.27,l+.7*side,.29,.11,.29,iron)
     }
    }
   }
  }
 }
 // Five elliptical masonry spans, clear at waterline
 const archSurfaces=strips(p,1,32,'brick')
 for(let i=-2;i<=2;i++){
  let z=S+i*33
  archSurfaces((u,v)=>[(u-.5)*32,.98+4.73*sin(PI*v),z-15*cos(v*PI)],0xb09c87)
  for(let s of signs){
   archSurfaces((u,v)=>[16*s,mix(.98+4.73*sin(PI*v),6.64,u),z-15*cos(v*PI)],0xdcc7aa)
   path(p,0xd8ba92,seg(32,v=>[s*16.12,.97+4.73*sin(PI*v),z-15*cos(v*PI)]),.32)
   let q=z+s*16.5
   box(p,0xcab08c,0,2,q,32,9,3,'brick')
   cyl(p,0xb89a72,16*s,2,q,1.92,8,1.87,'brick')
   lamp(p,15.3*s,7.16,q)
   for(let k=0;k<7;k++)passerby(p,s*r(9.3,14.5),7.18,z+r(-14,14),r(.75,1.08))
  }
 }
 archSurfaces.end()
 box(p,0xc3b8a3,0,6.82,S,33,.72,191)
 for(let s of signs)box(p,0x9b8a78,s*16,7.5,S,.62,1.1,183)
 for(let i=0;i<8;i++){
  let g=local(p,0,0,0,2850),boat=(i===0||i===1),side=i%2?-1:1
  if(!boat)g.position.set((i<5?-1:1)*(79+(i%3)*75),0,S+side*75)
  if(i===2||i===4||i===5){riverCraft(g,i);continue}
  grid(g,30,11,(u,v)=>{let l=2*u-1,a=v*PI-PI*.5,f=pow(max(0,1-l**8),.38)
   return [19.25*l,1.47-2.97*cos(a)+.14*l**8,2.525*f*sin(a),v<.19||v>.82?0x212931:0x8a3821]},ink,iron)
  add(g,'e',0x413d40,0,1.31,0,19.14,.54,2.36,iron)
  box(g,0xb8b4a4,-1,1.37,0,31,.62,4.21)
  box(g,pick([0x873f35,0x25616b,0x576782]),1,1.91,0,21,.68,3.94,iron)
  for(let j=0;j<16;j++)box(g,0x878379,j*1.3-8.8,2.25,0,.069,.063,3.92)
  box(g,chalk,-12.3,2.11,0,5.8,1.42,4.17)
  box(g,0x1d3544,-12.3,3.25,0,5.9,1.1,4.2)
  box(g,chalk,-12.3,3.84,0,6.38,.27,4.52)
  for(let s of signs){
   for(let j=0;j<6;j++)box(g,chalk,-15+j*1.07,3.26,2.13*s,.11,1.21,.14)
   for(let j=0;j<10;j++)add(g,'t',coal,j*3.26-14,1.25,2.36*s,.42,.42,.59)
   for(let j=0;j<18;j++)cyl(g,0x9ca3a2,j*1.73-14,1.87,s*2.26,.027,.86,.027,iron)
   rod(g,0xbabdbc,[-14,2.33,s*2.26],[15.41,2.33,s*2.26],.04,iron)
  }
  person(g,13.17,1.71,.31,1,0xef6e2c)
  cyl(g,coal,15.55,2.53,0,.056,2.41,.056)
  box(g,crimson,15.17,3.6,0,.71,.42,.07,cloth)
  if(boat){
   for(let s of signs){
    grid(g,40,3,(u,v)=>[18.75-58*u,.093+.052*sin(u*23+v),s*(1.51+u*14+v*(.625+u*2.13))],0xbac9c6,'foam')
    for(let j=0;j<76;j++){
     let q=j/76
     add(g,'e',pick([0xa5c6c1,0xf0ffff,0xdbe8e2]),19.05-7.6*q,.158+.21*sin(q*PI),s*(.58+3.17*sqrt(q)),.263,.121,.194,'foam')
    }
   }
   for(let s of signs)for(let j=0;j<3;j++){
    for(let k=0;k<94;k++){
     let v=k/95,x=18.62-58*v,z=s*(1.58+v*14+r(-1,1)*v+j*.78)
     add(g,'e',pick([0xaac3bd,0xf3f0da,0x769b98]),x,.081+r(0,.069),z,r(.27,1.24),.043,r(.045,.29),'foam',[0,s*.24,0])
    }
   }
   animate(g,t=>{
    let x=685*sin((t-135)*(i?-.0049:.0049)+(i?.52:-.463))
    g.position.set(x,.046*sin(t*1.62+i),river(x)+side*31.1)
    g.rotation.y=(i?PI:0)-Math.atan((river(x+1)-river(x-1))/2)
   })
  }
 }
}
function metro(p){
 const g=group(p,M,7,3100),c=0x345250
 box(g,0x4a494d,0,.03,-122,24,.13,852,'asphalt')
 for(let j=-33;j<=18;j++){
  let z=j*16
  for(let s of signs){
   let x=3*s
   cyl(g,c,x,3,z,.24,6,.24,iron)
   for(let [y,w,h] of [[.4,.44,.7],[.81,.35,.19],[1.02,.285,.21],[4.15,.33,.21],[5.43,.51,.35],[5.8,.67,.18]])cyl(g,c,x,y,z,w,h,w,iron)
   for(let k of signs){
    path(g,c,seg(7,u=>[x,3.97+2.4*sin(u*PI/2),z+(1-cos(u*PI/2))*4.3*k]),.17,iron)
    path(g,c,seg(6,u=>[x*(.33+.67*cos(u*PI/2)),4+2.22*sin(u*PI/2),z]),.12,iron)
    rod(g,c,[x,5.28,z],[x,6.02,z+3.43*k],.071,iron)
   }
   box(g,c,3.82*s,6.68,z,1.24,1.45,16,iron)
   for(let y of [6.01,7.32])box(g,0x769188,3.92*s,y,z,1.35,.15,16,iron)
   box(g,coal,s*4.18,7.95,z,.064,.068,16,iron)
   for(let j=-7;j<9;j+=1.05){
    box(g,c,s*4.18,7.62,z+j,.061,.75,.062,iron)
    if(abs(z)<95){
     for(let yy of [6.2,7.1])add(g,'e',0x93a598,s*4.48,yy,z+j,.062,.061,.06,iron)
    }
   }
   for(let u of [-.735,.735])box(g,pewter,s*(1.86+u),7.44,z,.16,.19,16,iron)
   for(let n=-7;n<9;n+=4)box(g,0xb3a691,s*8,.105,z+n,.12,.02,2)
   if(z<-199&&z>-389&&j%3===0){
    box(g,0x9c8775,0,-4.9,z,19,9.66,4.9,'brick')
    cyl(g,0x8c796d,s*9,-4.9,z,3.3,9.67,2.9,'brick')
   }
  }
  box(g,c,0,6.87,z,8,.85,16,iron)
  box(g,coal,0,6.09,z,7.84,.53,.9,iron)
  for(let k=-7;k<=7;k++)box(g,0x335450,0,6.37,z+k,7.7,.42,.23,iron)
  rod(g,coal,[0,6,z],[0,5.21,z],.057)
  egg(g,0xffca76,0,5.15,z,.35,.38,.35,lit)
  ring(g,c,0,5.1,z,.37)
 }
 for(let s of signs){
  let train=local(g,s*1.86,7.53,0,2890)
  for(let k=-2;k<=2;k++){
   let z=k*15.4
   box(train,coal,0,.47,z,2.22,.94,14.9)
   box(train,0xd8e1e1,0,1.82,z,2.53,2.47,15.08)
   box(train,0x40ad9d,0,1.51,z,2.57,1.53,15.1)
   box(train,0x263a43,0,2.23,z,2.61,1.03,15.16)
   box(train,pewter,0,3.1,z,2.28,.21,14.93)
   for(let a of signs){
    for(let j=0;j<14;j++){
     box(train,j%4===0?0x338977:0xe1d9bf,1.32*a,2.19,z+j*1.066-7,.09,1.22,.113)
     if(j%4===0)box(train,0x23816c,1.32*a,1.52,z+j*1.066-7,.1,1.46,.08)
    }
    if(k===2||k===-2)add(train,'e',0xffebac,a*.98,1.29,z+Math.sign(k)*7.6,.15,.13,.095,lit)
   }
  }
  transportTrim(train,null,s);animate(train,t=>{train.position.z=-113+s*391*sin((t-133.6)*.031+(s===1?.51:1.11))})
  for(let i=0;i<4;i++){
   let car=local(g,s*(5.9+i%2*4),.1,0,1790),c=pick([0xa31c30,0x8e9897,0x22282c,0x264050,0xd4cab0])
   box(car,c,0,.58,0,1.76,.78,4.1,iron)
   box(car,0x2d3947,0,1.1,-.21,1.58,.69,2.69)
   box(car,c,0,1.48,-.23,1.56,.11,2.37,iron)
   for(let l of signs){
    for(let k of signs)cyl(car,coal,.86*l,.32,k*1.23,.31,.159,.31,'base',[0,0,PI/2])
    box(car,0xffdbab,.54*l,.56,s*2.06,.39,.17,.05,lit)
   }
   transportTrim(null,car,s);animate(car,t=>{car.position.z=-121+s*392*sin((t-136)*.021+i*1.62+1.83*s)})
  }
 }
}

function planter(g,x,y,z,w=1){
 box(g,0x8c4d34,x,y+.119,z,.34,.24,w,'wood')
 box(g,0xa45e3b,x,y+.226,z,.371,.053,w+.038)
 for(let l=0;l<22*w;l++){
  let b=z+r(-.48,.48)*w,a=x+r(-.164,.135),h=y+r(.28,.48)
  add(g,'e',pick(foliage),a,h,b,.11,.064,.078,'leaf',[0,r(0,2),r(-.9,.9)])
  if(rand()<.73)add(g,'e',pick([0xfc3242,0xe44451,0xffcd81,0xf54269]),a,h+.077,b,.044,.051,.043)
 }
}
function district(p){
 const g=group(p,154,7.2,3100),m=local(g,0,0,0,195)
 // The rail boulevard occupies the gap in the masonry blocks. The lane runs beside the garden.
 box(g,0x696569,5,-.185,66,16,.305,485,'asphalt')
 box(g,0x8d8278,-2.84,-.12,67,.34,.24,480)
 for(let j=-230;j<=364;j+=30){
  let z=j+1,main=j===-20
  if(j<-170||j>340)continue
  let y=main?20.29:r(16.4,21.5),c=pick(stoneColors)
  // Keep the first 30 m on either side a separate block for the accessible attic.
  if(j>=-20&&j<=10)continue
  box(g,c,31,y/2,z,54,y,27,town)
  add(g,'parisRoof',pick(zinc),31,y+2.4,z,27.46,4.81,54.3,'tile',[0,PI/2,0])
  // Vary the roofline with clusters of chimney pots.
  for(let n=0;n<6;n++){
   let X=r(7,51),Z=z+r(-10,10)
   box(g,0xb77853,X,y+2.17,Z,1.1,7.23,2.14,'brick')
   for(let s of signs)cyl(g,0x8a493a,X,y+6.23,Z+s*.6,.27,1.32,.27)
  }
  for(let h of [y-3.75,y-.4,7.7,3.8])box(g,0xe1ccb3,3.76,h,z,1.14,.32,27.58)
  for(let k=-3;k<=3;k++){
   let u=z+k*3.71
   box(g,0xebddbe,4.39,y+1.26,u,2.04,2.53,1.91)
   box(g,0x304454,3.35,y+1.34,u,.13,1.86,1.31)
   box(g,pick([0x71202a,0x976635,petrol,0x322c30]),3.11,2.99,u,2.29,.21,3.52,cloth,[0,0,.23])
   box(g,0x2f3d40,3.94,1.54,u,.19,2.69,3.22)
  }
  lamp(g,-2.15,0,z)
  if(abs(z)>28)tree(g,-1,0,z+6,12,abs(z)<73)
 }
 for(let j of [-1,0,1]){
  let z=j*19,wall=pick(stoneColors)
  box(g,wall,32,10.05,z,52,20.1,19,town)
  box(g,0xf5e1bc,5.67,11.97,z,1.35,16.2,19)
  for(let h of [3.86,4.06,6.99,7.24,10.36,13.45,16.53,16.77,19.9,20.14]){
   let d=h===7.24||h===16.77?2.14:1.31
   box(g,0xf2e2cb,4.91-d*.5,h,z,d,.17,19.1)
  }
  for(let n=-3;n<=3;n++){
   let u=z+n*2.701
   box(g,wall,4.44,11.93,u+1.35,1.32,16.1,1.09)
   for(let l=0;l<5;l++){
    let h=5.49+l*3.145
    let litRoom=rand()<.15
    box(g,litRoom?0xf6b767:pick([0x29293a,0x293745,0x405567,0x494334]),4.83,h,u,.25,2.47,1.73,litRoom?lit:'base')
    box(m,0x7196ab,4.12,h,u,.038,2.4,1.62,glass)
    for(let a of [-1,0,1])box(m,chalk,4.05,h,u+a*.784,.08,2.52,a===0?.056:.097)
    box(m,chalk,4.05,h+.44,u,.07,.052,1.56)
    for(let s of signs){
     box(m,wall,4.21,h+s*1.46,u,1.48,.521,2.13)
     box(m,0xebd7b7,3.68,h+s*1.26,u,.57,.17,2.03)
     box(m,0xe9d5b5,3.76,h,u+s*.879,.28,2.47,.124)
    }
    if(l===1||l===4){
     for(let k of [.11,.86,.98])box(m,coal,2.84,h-1.27+k,u,.046,.046,2.74,iron)
     for(let k=-7;k<=7;k++){
      box(m,coal,2.84,h-.78,u+k*.18,.027,.91,.028,iron)
      if(k%2===0)add(m,'t',coal,2.84,h-.72,u+k*.18,.23,.141,.231,iron,[0,PI/2,0])
     }
     if(rand()<.34)planter(m,2.94,h-.96,u,1.25)
    }else {
     box(m,coal,3.46,h-.5,u,.06,.043,1.68,iron)
     for(let k=-4;k<=4;k++)box(m,coal,3.46,h-.86,u+k*.18,.027,.73,.03,iron)
    }
   }
   if(j!==0||abs(n)>1){
    box(g,0x384553,4.48,21.94,u,.22,4,2.712,iron,[0,0,-.34])
    box(g,0xd4cbbd,4.17,21.38,u,1.13,2.48,1.42)
    box(g,0x243444,3.565,21.36,u,.09,1.94,1.05)
    box(g,pewter,4.18,22.61,u,1.55,.23,1.72)
   }
  }
  box(g,pick(zinc),31,23.8,z,52,.36,19,iron)
  box(g,0xe3caad,57.71,21.92,z,.57,3.93,19,town)
  for(let a of [-1,1]){
   box(g,0xbe8e74,8,24,z+7.17*a,1.1,6,2.35,'brick')
   box(g,0x7e7267,8,27,z+7.17*a,1.24,.32,2.61)
   for(let k of [-1,0,1])cyl(g,0x9a4f32,8,27.58,z+7.17*a+k*.74,.238,.92,.238)
   cyl(m,0x534a40,3.38,10,z+a*8.53,.092,20,.092,iron)
  }
  let c=j===0?0x7c1426:j<0?0x174d40:0x263245
  for(let h of [.34,3.48])box(g,c,4,h,z,.43,.69,19,'wood')
  for(let h of [.63,3.2,3.69])box(m,brass,3.774,h,z,.041,.044,19,iron)
  for(let k=-4;k<=4;k++){
   let u=z+k*2.1
   box(m,0x3d211b,5.91,1.53,u,.19,3.37,2.12,'wood')
   for(let n=0;n<3;n++){
    box(m,walnut,5.6,1+n*.74,u,.68,.064,1.9,'wood')
    for(let l=0;l<7;l++){
     let col=pick([0xa5421f,0x2d5552,0x604025,0xf1aa4e]),v=u+l*.262-.79,h=1+n*.74
     cyl(m,col,5.49,h+.17,v,.076,.3,.076)
     cyl(m,col,5.49,h+.35,v,.036,.12,.036)
     cyl(m,0xf3cc98,5.49,h+.177,v,.081,.097,.081)
    }
   }
   box(m,c,3.93,1.92,u+1,.32,3.52,.185,'wood')
   for(let a of [-1,1])box(m,brass,3.76,1.92,u+1+a*.066,.069,3.36,.025,iron)
   if(k!==1)box(m,0x7e918a,3.94,1.8,u,.028,2.53,1.89,glass)
   for(let y of [1.03,2.69])box(m,c,3.82,y,u,.14,.081,2.01,'wood')
   cyl(m,brass,3.32,2.71,u,.023,.67,.023,iron)
   egg(m,0xffbe64,3.32,2.38,u,.14,.16,.14,lit)
   cyl(m,brass,3.32,2.51,u,.15,.047,.15,iron)
  }
  // Retractable scalloped valance. Slider rolls forward after the rain.
  let awning=j===0?group(g,4,3.45,0):m
  for(let n=0;n<96;n++){
   let u=z+(n-47.5)*.196,c1=n%8===7||n%8===0?0xffe8c8:c,X=j===0?-2.12:2.03,Y=j===0?-.406:3.044
   box(awning,c1,X,Y,u,4.35,.045,.198,cloth,[0,0,.192])
   box(awning,c1,X-2.11,Y-.51,u,.056,.229,.198,cloth)
   add(awning,'e',c1,X-2.11,Y-.614,u,.036,.074,.103,cloth)
   if(n%2===0)add(awning,'e',0xffc06b,X-1.98,Y-.592,u,.036,.036,.036,lit)
  }
  if(j===0)animate(awning,t=>{let a=ss(130,134.6,mod(t-125,35)+125)*(1-ss(152,159,mod(t-125,35)+125));awning.scale.x=.54+.46*a})
 }
 // Wet limestone paving. The narrow dark capillary gap remains visible between slabs.
 let floor=local(g,0,0,0,72)
 box(floor,0x42434a,.64,-.034,0,7.02,.059,58,'wet')
 for(let j=-46;j<=46;j++)for(let k=0;k<12;k++){
  let x=k*.55-2.231,z=j*.46+.23*(k%2)
  box(floor,pick([0x988b7d,0x9f968c,0x857c75,0x9f978b,0xaca499]),x,-.018,z,.537,.04,.447,'wet')
 }
 for(let j=-23;j<=23;j++){
  box(floor,0xbbb5af,-2.643,-.013,j*.91,.283,.065,.89)
  if(j%7===3){
   box(floor,0x232830,-2.95,-.092,j*.91,.29,.026,.61,iron)
   for(let k=-5;k<=5;k++)box(floor,pewter,-2.95,-.068,j*.91+k*.05,.26,.027,.014,iron)
  }
 }
 return g
}
function chair(g,x,z,yaw,hero=false,c=crimson){
 let s=sin(yaw),a=cos(yaw),pt=(i,j,k)=>[x+a*i+s*k,j,z-s*i+a*k],amber=0xce8845
 const cane=(u,v,w=.018,col=amber)=>rod(g,col,pt(...u),pt(...v),w,'wood')
 for(let i of signs){
  for(let j of signs){
   cane([.213*i,0,.217*j],[.155*i,.444,.156*j])
   cane([.161*i,.41,.158*j],[.177*i,.34,.176*j],.022,0xe0b066)
   cane([.213*i,.01,.217*j],[.207*i,.055,.21*j],.02,coal)
  }
  cane([i*.158,.375,-.16],[i*.207,.86,-.223],.021)
  cane([.179*i,.24,-.18],[.179*i,.24,.18],.014)
  cane([-.177,.26,i*.173],[.177,.26,i*.173],.014)
 }
 ring(g,amber,x,.44,z,.23,.23,'wood')
 cyl(g,c,x,.446,z,.223,.033,.223,cloth)
 let n=hero?22:11
 for(let i=0;i<n;i++){
  let u=(i+.5)/n-.5,t=u*.413,b=-.26+.185*u*u
  if(hero){
   let size=2*sqrt(.222**2-t*t)
   box(g,i%4<2?chalk:c,...pt(t,.468,0),.413/n,.014,size,cloth,[0,yaw,0])
  }
  for(let l=0;l<n/2;l++){
   let h=.217/(n/2),cc=(i+abs(floor(n/4)-l))%6<3?c:chalk
   box(g,cc,...pt(t,.62+h*l,b),.419/n,h+.0004,.019,cloth,[0,yaw-u*.65,0])
  }
 }
 for(let b of [.61,.846,.879])path(g,amber,seg(12,u=>pt((u-.5)*.424,b,-.264+.18*(u-.5)**2)),.016,'wood')
}
function table(g,x,z,fancy=false){
 let k=fancy?'parisDisc':'c'
 for(let [v,w,h,c,t] of [[.042,.176,.064,coal,iron],[.089,.14,.04,coal,iron],[.375,.041,.596,coal,iron],[.14,.065,.075,brass,iron],[.616,.074,.072,brass,iron],[.692,.204,.045,coal,iron],[.727,.337,.035,brass,iron],[.751,.331,.018,0xf5e7cd,fancy?'base':'marble']])add(g,k,c,x,v,z,w,h,w,t)
 for(let i of signs)for(let j of signs)rod(g,coal,[x,.22,z],[x+.167*i,.046,z+j*.167],.023,iron)
}
function head(g,x,y,z,skin,hair,neat=true){
 let h=group(g,x,y,z)
 egg(h,skin,0,.032,0,.104,.132,.111)
 egg(h,skin,0,-.018,.033,.086,.099,.082)
 egg(h,skin,0,-.08,.062,.054,.044,.042)
 egg(h,hair,0,.102,-.016,.113,.085,.122)
 egg(h,hair,.013,.013,-.059,.1,.129,.071)
 for(let s of signs){
  egg(h,skin,.101*s,0,-.002,.021,.031,.018)
  egg(h,hair,.09*s,.055,.004,.018,.06,.05)
  egg(h,0x995635,s*.041,.027,.102,.025,.012,.006)
  egg(h,0xf2dcbf,s*.041,.022,.104,.02,.008,.006)
  egg(h,0x422623,s*.039,.021,.11,.008,.009,.003)
  egg(h,0xffddb1,s*.041,.025,.113,.0017,.002,.0014,lit)
  rod(h,hair,[s*.016,.048,.11],[s*.062,.054,.09],.006)
  rod(h,0x522a24,[s*.022,.03,.109],[s*.062,.028,.103],.002)
  egg(h,0xb25843,s*.011,-.049,.112,.018,.005,.004)
  if(neat)egg(h,hair,s*.016,-.035,.114,.023,.008,.005,cloth,[0,0,-.165*s])
 }
 egg(h,skin,0,.009,.11,.014,.033,.012)
 egg(h,skin,0,-.014,.121,.019,.014,.014)
 for(let j=0;j<9;j++)egg(h,hair,r(-.076,.076),r(.098,.133),r(.052,.094),.034,.034,.031)
 if(!neat)for(let s of signs)for(let n=0;n<17;n++)egg(h,hair,s*r(.081,.12),r(-.16,.117),r(-.08,.024),.035,.074,.046)
 return h
}
function suit(g,x,y,z,shirt,skin,hair,man=true){
 let h=group(g,x,y,z)
 egg(h,shirt,0,1.205,-.019,.229,.333,.154,cloth)
 egg(h,shirt,0,1.373,.005,.266,.105,.138,cloth)
 egg(h,coal,0,.916,0,.202,.168,.148,cloth)
 cyl(h,skin,0,1.472,0,.067,.167,.067)
 cyl(h,chalk,0,1.432,0,.097,.065,.097,cloth)
 for(let j of signs){
  let p=[.102*j,.9,.011],q=[.12*j,.514,.061],k=[.155*j,.084,j*.102]
  rod(h,coal,p,q,.102,cloth,'c')
  rod(h,coal,q,k,.083,cloth,'c')
  egg(h,0x211e1c,k[0],.064,k[2]+.053,.079,.065,.159,iron)
  if(man){
   egg(h,crimson,j*.035,1.41,.143,.038,.024,.017,cloth)
   rod(h,0x52535b,[j*.085,1.443,.101],[0,1.232,.146],.014,cloth)
  }
 }
 if(man){
  box(h,0xeee6d9,0,.77,.172,.393,.501,.062,cloth,[.064,0,0])
  box(h,0xeee6d9,0,.984,.182,.413,.09,.064,cloth)
  for(let j=0;j<4;j++)egg(h,0xc99861,0,1.087+j*.076,.144,.011,.011,.008,iron)
 }
 return [h,head(h,0,1.605,.035,skin,hair,man)]
}
function serve(g){
 const near=local(g,0,0,0,32),darkBlue=0x173357,silver=0xb6b3af,skin=0xd89069
 // Reflected band of the beacon travels across the cup and the china beneath.
 const base=mat('base'),glaze=new T.ShaderMaterial({vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,side:T.DoubleSide,vertexColors:true})
 glaze.uniforms=uniforms
 glaze.fragmentShader=glaze.fragmentShader.replace('gl_FragColor=',`float stripe14=abs(lp.x+lp.z*.27-.52*(mod(tm-135.46+5.,10.)-5.));
 c+=vec3(1.54,.91,.32)*(1.-smoothstep(.007,.020,stripe14));
 c+=vec3(.17,.12,.065)*pow(max(dot(reflect(normalize(wp-cameraPosition),normalize(no)),normalize(vec3(.23,.61,.65))),0.),14.); gl_FragColor=`)
 const lathe=(p,profile,c,paint=false)=>{
  let m=grid(p,64,profile.length-1,(u,v,i,j)=>{let [r,y,col]=profile[j];return [r*sin(u*TAU),y,r*cos(u*TAU),col||c]},c)
  if(paint)m.material=glaze
  return m
 }
 table(near,0,0,true)
 let stoneTop=grid(near,52,16,(u,v)=>[v*.326*cos(TAU*u),.76023,v*.326*sin(TAU*u)],0xfdeccd)
 stoneTop.material=new T.ShaderMaterial({uniforms,vertexColors:true,side:T.DoubleSide,vertexShader:base.vertexShader,fragmentShader:base.fragmentShader.replace("gl_FragColor=",`vec2 sc=lp.xz;
 float noise14=fb(sc*vec2(19.,28.));float marble14=sin(sc.y*40.+sc.x*14.+noise14*7.8);c*=.91+.105*noise14+.06*fb(sc*836.)-.089*smoothstep(.92,.999,marble14);
 float q14=mod(tm-134.,10.);float settle=smoothstep(.65,1.2,q14)*(1.-smoothstep(7.42,8.15,q14));c*=1.-.48*settle*(1.-smoothstep(.027,.106,length(sc)));
 c+=vec3(.72,.55,.24)*(1.-smoothstep(.006,.025,abs(sc.x+sc.y*.27-.52*(q14-1.46))))*(.21+.79*smoothstep(.071,.116,length(sc)));
 gl_FragColor=`)})
 breakfast(near);let serveware=group(near);serveware.name="Paris saucer"
 lathe(serveware,[[.001,.002],[.041,.001],[.057,.004],[.073,.008],[.087,.015],[.09,.019,brass],[.09,.021,brass],[.088,.022],[.086,.021,darkBlue],[.0845,.020,darkBlue],[.083,.019],[.078,.017],[.062,.012],[.052,.009],[.04,.006],[.001,.006]],chalk,true)
 lathe(serveware,[[.001,.007],[.026,.007],[.027,.012],[.034,.017],[.039,.028],[.043,.046],[.044,.064],[.0445,.068,darkBlue],[.0445,.071,darkBlue],[.0445,.072],[.044,.0735,brass],[.042,.074,brass],[.041,.073],[.041,.066],[.038,.037],[.001,.02]],0xfff9e9,true)
 grid(serveware,18,42,(u,v)=>{
  let a=TAU*u,b=PI*v,R=.004+.00073*cos(b),x=mix(.042,.036,v)+.026*sin(b)
  return [x+R*cos(a)*sin(b),.043+(.018+R*cos(a))*cos(b),R*sin(a)]
 },chalk)

 add(serveware,'parisDisc',0x5a240b,0,.062,0,.0408,.002,.0408)
 let coffee=group(serveware,0,.0632,0)
 for(let j=0;j<2;j++)for(let k=0;k<227;k++){
  let x=r(-.008,.008),z=r(-.008,.008),size=r(.0002,.00073)
  if(k%3===0)x=-.0085
  if(k%3===1)z=.0085
  rock(serveware,pick([0xe5d5bb,0xfff6dc,0xf6e6d3]),-.058+x,k%3===2?.03255:r(.018,.032),-.008+j*.022+z,size,size*.86,size)
 }
 for(let j=0;j<6;j++)path(coffee,pick([0xb77331,0xe7af5e,0xd08f42]),seg(36,u=>{let a=TAU*u,r=.0391-j*.00134+sin(a*6+j*.3)*.00044+.0017*sin(a*3.+.56)*j/5;return [r*sin(a),.00008*(j%3),r*cos(a)]}),.00073)

 for(let n=0;n<110;n++){
  let a=r(0,TAU),d=r(.021,.0395),w=r(.00018,.00131)
  add(coffee,'e',pick([0xf0c48a,0xdaa05b,0x91501e]),d*sin(a),.00059,d*cos(a),w,w*.38,w,'base')
 }
 for(let n=0;n<24;n++){
  let a=TAU*n/24
  egg(serveware,darkBlue,.043*sin(a),.053,.043*cos(a),.0015,.0021,.0015)
 }
 // Spoon and sugar on the near lip. Small wet arcs sit on the marble.
 egg(serveware,silver,.047,.018,.046,.017,.004,.011,iron,[0,-.26,0])
 rod(serveware,silver,[.036,.019,.042],[-.056,.0247,.061],.0027,iron,'c')
 egg(serveware,silver,-.057,.025,.061,.014,.0024,.005,iron,[0,.21,0])
 for(let n=0;n<2;n++)box(serveware,0xf8f1db,-.058,.024,-.008+n*.022,.017,.018,.017,'base',[0,.16+n*.09,0])
 for(let k=0;k<46;k++){
  let a=r(0,6.28),u=r(.095,.305),size=r(.0006,.0038)
  egg(near,0xb0c5c8,u*cos(a),.761,u*sin(a),size,size*.57,size,glass)
  add(near,'e',0xffeedb,u*cos(a)-size*.36,.761+size*.43,u*sin(a),size*.18,size*.16,size*.21,lit)
 }
 let [man,face]=suit(near,.243,0,-.559,coal,skin,0x3a241e)
 let hand=group(near);hand.name="Paris service hand"
 egg(hand,skin,-.067,.038,-.131,.043,.026,.052,cloth,[0,.43,0])
 // Curl the pads under the raised outer rim, clear of the well and the marble.
 for(let n=0;n<4;n++){
  let x=-.060+n*.0155,z=-Math.sqrt(.086**2-x*x)
  let points=[[x-.023,.028,-.123],[x-.012,.013,z-.032],[x-.004,.0085,z-.013],[x,.008,z]]
  path(hand,skin,points,.006)
  for(let [i,j,k] of points)egg(hand,skin,i,j,k,.0072,.0062,.0068)
 }
 path(hand,skin,[[-.056,.045,-.127],[-.041,.039,-.097],[-.031,.031,-.076]],.0105)
 egg(hand,skin,-.03,.031,-.075,.011,.0105,.014)
 egg(hand,0xffb697,-.03,.04,-.073,.0073,.003,.009)
 function limb(c,width){
  let b=group(near)
  cyl(b,c,0,0,0,width,1,width,cloth)
  return (P,Q)=>{let d=V(...Q).sub(V(...P));b.position.copy(V(...P).lerp(V(...Q),.5));b.scale.y=d.length();b.quaternion.setFromUnitVectors(Y,d.normalize())}
 }
 let upper=limb(coal,.081),lower=limb(coal,.068),cuff=limb(chalk,.055)
 rod(man,coal,[.192,1.395,0],[.307,1.044,.047],.083,cloth,'c')
 rod(man,coal,[.307,1.044,.047],[.389,1.174,.366],.068,cloth,'c')
 egg(man,skin,.39,1.194,.406,.061,.031,.084)
 cyl(man,brass,.39,1.224,.414,.184,.019,.184,iron)
 for(let j=0;j<6;j++){
  cyl(man,chalk,.39,1.242+j*.012,.412,.092,.009,.092)
  ring(man,darkBlue,.39,1.248+j*.012,.412,.089)
 }
 let steam=group(serveware)
 {
   let ribbon=grid(steam,5,24,(u,v)=>[-.0075+(u-.5)*.014+sin(v*6)*v*.024,.064+v*.166,.006*cos(8*v)],0xe0e3e4,mist)
   let m=mat(mist)
   ribbon.material=new T.ShaderMaterial({vertexShader:m.vertexShader,uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,fragmentShader:m.fragmentShader.replace('gl_FragColor=', 'float f14=(lp.y-.064)/.166;float sk14=abs(lp.x+.0075-sin(f14*6.)*f14*.024);a*=.76*smoothstep(.065,.081,lp.y)*(1.-smoothstep(.075,.219,lp.y))*(1.-smoothstep(.001,.0068,sk14));gl_FragColor=')})
  }
 animate(near,t=>{
  let q=mod(t-134,10),a=ss(.49,1.20,q)*(1-ss(7.42,8.15,q)),take=ss(1.23,1.82,q)*(1-ss(6.87,7.4,q))
  let w=max(0,q-1.2),bounce=.007*sin(43*w)*exp(-12*w)
  let X=-.079*(1-a),Y0=.759+.267*(1-a)+abs(bounce),Z=-.202*(1-a)
  face.rotation.x=.29+.16*a+.028*sin(2*t)
  face.rotation.y=-.41-.12*take
  serveware.position.set(X,Y0,Z)
  serveware.rotation.z=bounce*3.4
  coffee.rotation.z=.044*sin(34*w)*exp(-4*w)
  steam.rotation.z=.093*sin(t*2)
  hand.position.set(X-.039*take,Y0+.209*ss(.047,1,take),Z-.215*take)
  let wrist=[hand.position.x-.077,hand.position.y+.057,hand.position.z-.164],elbow=[-.151+.059*a,1.068+.107*(1-a)+.09*take,-.405-.164*take]
  let joint=wrist.map((v,i)=>mix(v,elbow[i],.177))
  upper([.045,1.383,-.559],elbow);lower(elbow,joint);cuff(joint,wrist)
 },55)
}
function terrace(g){
 geos.parisDisc=new T.CylinderGeometry(1,1,1,64)
 let near=local(g,0,0,0,93)
 for(let j=-6;j<7;j++){
  let z=j*1.67
  for(let x of [0,2.69]){
   if(j===0&&x===0||j===1&&x>0)continue
   table(near,x,z)
   let col=pick([crimson,petrol,crimson])
   for(let s of signs)chair(near,x+s*.382,z+.244,s===1?-2:-4.2,abs(j)<3&&x===0,col)
   cyl(near,chalk,x,z%1===0?.812:.802,z,.047,.075,.047)
   cyl(near,chalk,x,.77,z,.097,.013,.097)
   if(j%3===0)planter(near,x+.28,0,z+.581,.51)
   if(rand()<.38&&j!==0){
    let shirt=pick([0xbd6f38,0x594739,crimson,petrol,0x877669,0xd3b590]),skin=pick([0x995338,0xe3ae87,0xaa6545]),u=x+.38,v=z+.24
    egg(near,shirt,u,.791,v,.164,.33,.228,cloth)
    let portrait=head(near,u-.043,1.175,v,skin,[0x35241c,0x644434,0xd19562,0x302125,0x423c37][Math.abs(j)%5],j%2===1)
    portrait.rotation.y=j%2===0?-1.37:-1.93;portrait.rotation.x=.13
    cyl(near,skin,u,1.056,v,.071,.117,.071)
    for(let s of signs){
     rod(near,coal,[u,.54,v+s*.129],[u-.358,.532,v+s*.116],.091,cloth)
     rod(near,coal,[u-.358,.532,v+s*.116],[u-.379,.054,v+s*.12],.073,cloth)
     rod(near,shirt,[u,.98,v+s*.161],[u-.21,.849,v+s*.18],.068,cloth)
     rod(near,skin,[u-.21,.849,v+s*.18],[u-.389,.801,v+s*.11-.117],.05)
     egg(near,skin,u-.403,.799,v+s*.11-.138,.065,.032,.041)
    }
   }
  }
 }
 chair(near,.52,.083,-1.51,true,petrol)
 for(let z of [-8.48,-5.57,-2.55,2.51,6.09,9.4])planter(near,-.921,.022,z,1.57)
 for(let j=-18;j<=18;j++)if(abs(j)>5&&j%4!==0){
  person(near,r(-2.31,-1.17),.01,j*1.21+hash(j,2)*.43,r(.88,1.05),undefined,undefined,j%2===0?PI-.51:.39,{style:'coat'})
 }
 // Tilted raindrops grouped by speed so a paused frame can move around the rain.
 let rain=local(g,0,0,0,55)
 for(let i=0;i<4;i++){
  let drops=group(rain)
  for(let j=0;j<339;j++){
   let x=r(-11,-.451),z=r(-25,25),y=r(0,17)
   rod(drops,0xb6c8d7,[x,y,z],[x-.016,y+.093,z-.012],.003,mist)
  }
  animate(drops,t=>{drops.position.y=-mod((4.1+.31*i)*t,8);drops.position.x=-drops.position.y*.139-1.15})
 }
 serve(g)
}
function attic(p){
 // Local +Z points into the room. Dormer and sill are continuous with the terrace cornice.
 let g=local(p,159.18,27.39,3100,196);g.rotation.y=PI/2
 const w=4.05,canvas=0xe4c392,oak=0x804233,oak2=0x65312a,black=0x2b2021
 box(g,walnut,0,-.104,2,8.1,.205,6.8,'wood')
 for(let j=0;j<34;j++)box(g,pick([0x975338,0xab6740,0xb6734e,0xb36841]),0,-.028,-1.5+j*.18,8,.067,.176,'wood')
 box(g,0xd4bc91,0,3.36,1,8.4,.16,5.2)
 for(let i of signs){
  box(g,0xf1d8a7,i*w,1.55,1.27,.16,3.52,5.76)
  box(g,canvas,i*2.96,1.64,-1,2.18,3.35,.26)
  box(g,0x653328,i*2,1.58,-.818,.192,3.64,.22,'wood')
  box(g,oak2,2.8*i,3.1,1,.175,.26,4.46,'wood')
  box(g,oak2,3.98*i,.1,1,.06,.19,5,'wood')
  box(g,0xe7cc9a,i*3.11,2.6,1,2.44,.14,5,'base',[0,0,-i*.51])
  for(let z of [-.54,1.56,3.27])box(g,oak2,i*3.08,2.53,z,2.51,.16,.17,'wood',[0,0,-i*.51])
 }
 box(g,0xbda47c,0,.31,-1.08,4,.61,.35)
 box(g,oak2,0,.64,-1,4.17,.095,.56,'wood')
 box(g,oak,0,2.95,-1.04,4.47,.72,.44,'wood')
 for(let i of [-2,-1,0,1,2]){
  box(g,0xf3ddb3,i*.947,1.61,-1.08,.073,2.28,.09,'wood')
  if(i===2)continue
  box(g,0x8ca9b2,i*.947+.474,1.61,-1.1,.905,2.01,.025,glass)
 }
 for(let h of [.723,1.983,2.57])box(g,0xf2dfc2,0,h,-1.08,3.87,.072,.11,'wood')
 for(let i of signs){
  for(let j=0;j<14;j++)cyl(g,j%2?0x9a4939:0xb7583e,i*(1.83-j*.025),1.59,-.78+.068*cos(j*1.6),.063,2.45,.064,cloth)
  for(let j=0;j<18;j++)add(g,'e',0x597839,i*(1.31+r(-.18,.18)),r(.82,1.23),-.85+r(-.098,.095),.056,.137,.045,'leaf',[r(-.9,.9),0,r(-1,1)])
  cyl(g,0xbe6635,1.32*i,.77,-.845,.122,.19,.122,'tile')
 }
 for(let y of [2.25,2.34,2.47])box(g,brass,0,y,-.73,4,.012,.012,iron)
 box(g,oak2,0,2.82,-.62,4.31,.164,.15,'wood')
 for(let j=0;j<18;j++){
  let z=r(-.692,2.821),x=r(-3.53,-2.46)
  box(g,pick([0x836234,petrol,crimson,0x465175]),x,.8,z,.16,1,.22)
 }
 // Tall library, scores, travel trunk and an amber standing lamp.
 for(let i of signs){
  let x=2.913*i
  for(let n of [-1,1])box(g,oak2,x+n*.704,1.07,-.45,.073,2.1,.48,'wood')
  for(let j=0;j<5;j++){
   let y=.12+j*.385
   box(g,oak,x,y,-.45,1.44,.061,.48,'wood')
   for(let n=0;n<19;n++){
    let h=r(.21,.35),u=x-.63+n*.069
    box(g,pick([petrol,0x863c2a,0x2f464d,0x92663b,0xb08656,0xe4b881]),u,y+h/2+.024,-.401,.064,h,.285,'wood')
    box(g,brass,u,y+.081,-.255,.057,.012,.012)
   }
  }
 }
 cyl(g,oak2,-1.55,.054,.37,.23,.097,.23,iron)
 cyl(g,brass,-1.55,.928,.37,.026,1.8,.026,iron)
 for(let k=0;k<32;k++){
  let a=TAU*k/32
  lintel(g,k%2===0?0xffb657:0xffd07a,[-1.55+.269*cos(a),1.58,.37+.269*sin(a)],[-1.55+.171*cos(a),1.956,.37+.171*sin(a)],.057,.055,lit)
 }
 ring(g,oak,-1.55,1.573,.37,.274)
 ring(g,brass,-1.55,1.964,.37,.178)
 egg(g,0xffc666,-1.55,1.69,.37,.085,.104,.085,lit)
 // Knotted rug, floor stool and amber rosin.
 box(g,0x862e31,0,.019,.73,3.07,.022,2.32,cloth)
 for(let i of signs)for(let k=0;k<4;k++)box(g,k%2?0xcfa968:petrol,0,.032,.73+i*(1.14-.034*k),3,.004,.019,cloth)
 for(let n=0;n<18;n++)for(let i of signs)box(g,0xd39858,-1.38+n*.163,.034,.73+i*.908,.081,.004,.081,cloth,[0,.785,0])
 cyl(g,0x733327,-1.31,.451,1.18,.261,.11,.261,'wood')
 for(let n=0;n<4;n++)rod(g,oak2,[-1.31+.16*cos(n*PI/2),.43,1.18+.16*sin(n*PI/2)],[-1.31+.22*cos(n*PI/2),.034,1.18+.22*sin(n*PI/2)],.028,'wood')
 // Manuscript on an inclined stand.
 let stand=group(g,-.94,.04,.91);stand.rotation.y=.39
 for(let a of [0,2.09,4.18])rod(stand,coal,[0,.21,0],[sin(a)*.27,.01,cos(a)*.27],.011,iron)
 cyl(stand,coal,0,.526,0,.015,1.06,.015,iron)
 let page=group(stand,0,1.094,0);page.rotation.x=-.31
 box(page,oak2,0,-.195,.045,.632,.038,.114,'wood')
 for(let s of signs){
  box(page,chalk,s*.151,0,0,.298,.382,.021)
  for(let j=0;j<7;j++){
   let y=.14-.047*j
   for(let k=0;k<5;k++)box(page,coal,s*.151,y-.005*k,.0112,.251,.001,.001)
   for(let i=0;i<11;i++){
    let x=s*.151-.113+i*.022,b=y-.0025*floor(r(-1,10))
    egg(page,coal,x,b,.012,.0046,.003,.001)
    box(page,coal,x+.004,b+.008,.012,.001,.017,.001)
   }
  }
 }
 let desk=group(g,1.156,.025,.85)
 box(desk,oak,0,.74,0,1.21,.088,.69,'wood')
 box(desk,oak2,0,.641,0,1.11,.171,.6,'wood')
 for(let s of signs){
  box(desk,0xb16639,s*.274,.633,.31,.497,.117,.03,'wood')
  egg(desk,brass,s*.274,.627,.349,.028,.026,.026,iron)
  for(let t of signs)rod(desk,oak2,[s*.493,.01,t*.26],[s*.52,.68,t*.261],.043,'wood')
 }
 for(let i=0;i<4;i++)box(desk,i%2?0xe8d1a8:petrol,.199,.796+i*.019,.082,.37,.019,.292,'base',[0,.15*i,0])
 cyl(desk,0xe2a245,.261,.907,.042,.036,.082,.036,'glass')
 // Mechanical metronome. Hand control starts the swinging weight and sets the bow tempo.
 let met=group(desk,-.31,.795,.191)
 box(met,oak2,0,.02,0,.163,.037,.148,'wood')
 for(let i of signs){
  box(met,0xb35b2a,.053*i,.158,0,.029,.272,.132,'wood',[0,0,i*.206])
  egg(met,brass,i*.079,.066,.046,.013,.013,.013,iron)
 }
 box(met,black,0,.146,0,.081,.274,.116)
 box(met,brass,0,.175,.061,.034,.196,.005,iron)
 for(let n=0;n<18;n++)box(met,black,0,.091+.009*n,.065,n%3?.017:.026,.002,.005)
 let arm=group(met,0,.058,.078);arm.name="Paris metronome pendulum"
 box(arm,brass,0,.095,0,.008,.217,.009,iron)
 box(arm,0xecb352,0,.131,.002,.037,.033,.018,iron)
 egg(arm,0xd08e3e,0,0,0,.019,.019,.019,iron)
 let player=figure(g,-.39,.033,.202,{hairStyle:'bun',hair:0x3e2219,shirt:petrol,skin:0xc68258,pants:0x313340,longSleeves:true})
 let v=group(player.root,.016,1.502,.192)
 v.rotation.order='YXZ';v.rotation.y=-.58;v.rotation.x=.64;v.rotation.z=.016
 // Continuous arched belly, pinched bouts, edge purfling, tuning pegs and strings.
 let profile=[.001,.066,.094,.102,.098,.091,.066,.063,.065,.077,.084,.08,.068,.046,.003]
 for(let s of signs){
  grid(v,20,14,(u,q,i,j)=>{let t=2*u-1
   return [q*.354,s*(.017+.014*(1-t*t)*sin(PI*q)),t*profile[j],abs(t)>.92?0xffb348:0xc45819]},0xc4591a,'wood')
  grid(v,1,14,(u,q,i,j)=>[q*.354,(u-.5)*.034,s*profile[j]],0x893014,'wood')
  path(v,0x422319,seg(14,(q,k)=>[q*.354,.019,s*profile[k]*.937]),.0018)
  path(v,black,seg(18,q=>[.125+q*.073,.031,s*(.039+sin(TAU*q)*.009)]),.0024)
  for(let a of [.126,.198])egg(v,black,a,.032,s*.039,.005,.002,.005)
  for(let i=0;i<2;i++)egg(v,black,.521+i*.029,.029,s*.032,.009,.018,.012)
 }
 box(v,0x993a1e,.43,.011,0,.226,.028,.033,'wood')
 box(v,black,.387,.038,0,.253,.014,.04,'wood')
 box(v,0xf4c66c,.153,.045,0,.007,.033,.037,'wood')
 egg(v,black,.062,.034,.045,.056,.013,.036)
 egg(v,0xb14317,.574,.033,0,.035,.029,.022,'wood')
 for(let k=0;k<4;k++)path(v,0xbdb3a1,[[.033,.032,(k-1.5)*.01],[.153,.061,(k-1.5)*.01],[.542,.042,(k-1.5)*.008]],.00068,iron)
 let bow=group(v,.199,.065,0);bow.name="Paris violin bow"
 rod(bow,oak2,[0,.013,-.389],[0,.013,.344],.0048,'wood')
 rod(bow,0xffedc4,[0,0,-.389],[0,0,.344],.0034)
 box(bow,black,0,.009,.319,.017,.022,.072)
 player.leg(-1,[-.091,.49,.027],[-.114,0,.062]);player.leg(1,[.141,.48,-.018],[.159,0,-.112])
 animate(g,t=>{
  let f=operated[14],a=t-operatedAt[14],u=f?sin(5.23*a):0,j=.123*(f?u:sin(t*2.5))
  arm.rotation.z=f?.52*u:.027
  bow.position.z=j
  player.head.rotation.set(.265+.024*sin(t*2.5),.52+.078*sin(t),-.173)
  const rel=(x,y,z)=>V(x,y,z).applyQuaternion(v.quaternion).add(v.position).toArray()
  player.arm(1,[.285,1.235,.237],rel(.472+.026*sin(t*1.65),-.018,0))
  player.arm(-1,[-.223,1.29,.275],rel(.199,.011,.312+j))
 },45)
}
function bookstall(p){
 let g=local(p,-95,7.125,2900,169),green=0x145143
 let palette=[0xad553b,0xd59742,0x515359,0x25344a,0x6d3334,0x457869,0xe4c993,0x74523e]
 let seller=figure(g,-.553,.006,1.138,{shirt:0x94754c,skin:0xbf8464,hair:0x969389,yaw:PI,longSleeves:true})
 for(let n=-2;n<3;n++){
  let x=2.127*n
  box(g,green,x,.918,0,2.01,.064,.707,iron)
  box(g,green,x,1.143,-.314,2.01,.477,.049,iron)
  box(g,green,x,1.013,.34,2.01,.181,.053,iron)
  for(let j=-3;j<=3;j++)box(g,green,x+j*.329,1.093,.007,.026,.341,.659,iron)
  for(let j=-28;j<29;j++){
   let q=x+.0335*j,h=r(.144,.339),c=pick(palette)
   box(g,c,q,h/2+.941,.161,.031,h,.21,'cloth')
   box(g,0xf5dda3,q,1.164,.267,.022,.013,.003)
   box(g,0xf5dda3,q,.941+h,.161,.026,.004,.183)
  }
  let cover=group(g,x,1.381,-.32)
  box(cover,green,0,.004,.35,2.04,.045,.742,iron)
  box(cover,green,0,-.114,.689,2.05,.262,.062,iron)
  for(let i of signs){
   box(cover,green,.98*i,-.059,.35,.068,.119,.711,iron)
   box(cover,brass,.64*i,-.042,.054,.108,.054,.1,iron)
  }
  for(let j=0;j<6;j++){
   let v=-.782+.314*j
   box(cover,0xe8d1b4,v,-.029,.317,.254,.018,.372)
   box(cover,pick([0x729995,0x884939,0x456277]),v,-.043,.34,.215,.006,.24)
   for(let n=-2;n<=2;n++){
    let h=r(.036,.117)
    box(cover,pick([0xcb9469,0xb0956e,0xe7c181]),v+n*.04,-.049,.227+h*.5,.037,.003,h)
   }
   egg(cover,0xffc44f,v+.053,-.054,.39,.028,.004,.028)
   box(cover,brass,v,-.054,.161,.072,.018,.047,iron)
  }
  cover.rotation.x=n===-2?0:-1.66
  if(n===0)animate(g,t=>{
   let q=mod(t-134,16),a=ss(.13,1.87,q)*(1-ss(13.22,15.6,q)),k=ss(1.45,1.82,q)*(1-ss(13.13,13.45,q))
   cover.rotation.x=-1.66*a
   let Y0=mix(1.28,1.86,a)-k*.49,Z=.38+.133*a
   seller.arm(1,[.267,1.17+.37*a,.19],[.207,Y0,Z])
   seller.arm(-1,[-.232,1.21+.22*a,.19],[-.173,Y0-.067,Z])
   seller.head.rotation.x=.32-.71*a+k*.47
  },200)
 }
 for(let k of [1.17,1.73,2.52]){
  box(g,0x75503c,k,.2,.826,.53,.39,.56,'wood')
  for(let n=0;n<8;n++)box(g,pick(palette),k,.414+.029*n,.84,.326,.027,.39,'cloth',[0,r(-.23,.23),0])
 }
 for(let i=0;i<6;i++)person(g,sign()*r(1.47,5.3),0,r(1.62,2.93),r(.8,1.08),undefined,undefined,PI+.24)
}
function dogwalk(g){
 const root=local(g,-1.79,0,-1.724,70)
 let dog=group(root,0,0,.015),cream=0xf1c892,sable=0xb86b36
 dog.rotation.y=-2.71
 let torso=group(dog,0,.355,0)
 egg(torso,sable,0,.018,-.036,.139,.148,.281)
 egg(torso,cream,0,.031,.113,.117,.152,.137)
 let skull=group(torso,0,.113,.22)
 egg(skull,sable,0,.022,.012,.121,.107,.117)
 egg(skull,cream,0,-.016,.102,.07,.063,.082)
 egg(skull,coal,0,-.014,.181,.036,.026,.024,iron)
 egg(skull,0xe78b7e,.009,-.072,.128,.034,.036,.034)
 for(let s of signs){
  egg(skull,coal,.062*s,.042,.105,.017,.018,.012)
  egg(skull,white,.064*s,.046,.116,.0038,.004,.003)
  egg(skull,0x713b24,.113*s,-.009,.008,.044,.108,.068,'base',[.22,0,s*.214])
  for(let n of signs){
   egg(dog,sable,s*.081,.241,n*.159,.057,.135,.068)
   rod(dog,cream,[s*.081,.193,n*.159],[s*.087,.045,n*.169],.031)
   egg(dog,cream,s*.087,.044,n*.169+.022,.045,.044,.064)
  }
 }
 path(torso,cream,[[0,.059,-.23],[0,.164,-.372],[0,.25,-.39],[0,.259,-.29]],.038)
 ring(torso,0xbf2837,0,.094,.159,.11,.119,'base',.483)
 for(let j=0;j<197;j++){
  let b=r(-.258,.267),a=r(.04,PI),h=r(.008,.022)
  add(torso,'e',pick([cream,0xd98f53,sable]),.123*cos(a),.121*sin(a),b,h,.034,h,cloth,[r(-.58,.08),a,r(-1,1)])
 }
 let owner=figure(root,-.215,0,.755,{shirt:0xd6832a,pants:0x324558,scale:.96,hairStyle:'long',hair:0x603725,skin:0xaf6747,longSleeves:true,yaw:PI})
 let bag=group(owner.root,.26,.796,.124)
 box(bag,petrol,0,-.288,.056,.334,.343,.152,cloth)
 for(let s of signs)path(bag,brass,seg(14,u=>[.112*cos(u*PI),-.128+.13*sin(u*PI),.056+.064*s]),.011,cloth)
 for(let j=-2;j<3;j++)box(bag,chalk,j*.056,-.271,.135,.028,.309,.008,cloth)
 path(root,crimson,seg(14,u=>[-.109+.192*u,.439+.665*u-.152*sin(PI*u),-.119+.532*u]),.008,cloth)
 owner.arm(-1,[-.298,1.155,.149],[-.294,1.148,.356])
 owner.head.rotation.x=.48
 let drops=group(root,0,.419,0)
 for(let i=0;i<119;i++){
  let a=r(0,TAU),l=r(.317,.72)
  add(drops,'e',0xc9e4f4,l*cos(a),r(-.12,.36),l*sin(a),r(.002,.005),.009,.007,glass,[0,a,a])
 }
 animate(root,t=>{
  let q=mod(t-134,9),u=ss(0,.25,q)*(1-ss(1.43,1.61,q)),a=ss(.64,1.46,q)*(1-ss(2.21,3.51,q))
  skull.rotation.z=.55*sin(30*q)*u
  torso.rotation.z=.43*sin(30*q-.68)*u
  torso.rotation.y=.18*sin(8*t)
  drops.visible=q<1.61;drops.scale.setScalar(.24+.79*ss(.07,.9,q));drops.position.y=.4+.26*sin(PI*cl(q/1.16))-.51*ss(.81,1.58,q)
  bag.position.set(.265+.21*a,.836+.5*a,.151+.117*a)
  bag.rotation.z=.14*a
  owner.arm(1,[.343+.174*a,1.124+.04*a,.052],bag.position.toArray())
 },72)
}
function courier(g){
 let p=local(g,-2.027,0,4.17,99),c=0x2b908e
 for(let i of signs){
  let z=i*.602
  add(p,'t',coal,0,.347,z,.349,.349,.438,'base',[0,PI/2,0])
  add(p,'t',pewter,0,.347,z,.317,.317,.29,iron,[0,PI/2,0])
  for(let k=0;k<20;k++)rod(p,pewter,[0,.347,z],[0,.347+.319*cos(k*PI/10),z+.319*sin(k*PI/10)],.003,iron)
 }
 for(let [a,b] of [[[0,.347,-.606],[0,.258,-.044]],[[0,.347,-.606],[0,.822,-.163]],[[0,.258,-.044],[0,.933,-.19]],[[0,.258,-.044],[0,.728,.458]],[[0,.822,-.163],[0,.834,.399]],[[0,.347,.602],[0,1.077,.35]],[[-.296,1.04,.321],[.296,1.04,.321]]])rod(p,c,a,b,.021,iron)
 box(p,0xb14d30,0,.903,-.557,.427,.393,.407,cloth)
 box(p,chalk,0,.934,-.557,.441,.036,.42,cloth)
 egg(p,0x4c392b,0,.927,-.19,.108,.043,.16)
 let cape=group(p,0,.932,-.31)
 egg(cape,0xf1bb36,0,.031,.132,.12,.064,.176,'wet')
 let cyclist=figure(p,.438,0,-.137,{shirt:0x34778c,skin:0x945333,hairStyle:'crop',longSleeves:true,yaw:-PI/2})
 egg(cyclist.head,brass,0,.082,-.016,.132,.092,.146)
 for(let n of [-1,0,1])egg(cyclist.head,coal,n*.052,.159,-.016,.009,.017,.072)
 animate(p,t=>{
   let q=mod(t-134,18),a=ss(.33,1.4,q)*(1-ss(15,17,q))
   cape.scale.z=.24+.76*a;cape.position.y=.932+.082*(1-a)
   cyclist.head.rotation.x=.43-.163*a
   cyclist.arm(1,[.205,1.142,.123],[-.19+.31*a,1.057-.059*a,.401])
   cyclist.arm(-1,[-.29,1.19,.123],[-.224,1.026,.43])
 },115)
}
function gardenFinish(p){
 const walkways=strips(p,2,112,'sand')
 // Curvilinear gravel paths through the planted shoulders of the Trocadéro.
 for(let s of signs){
  let axis=(j,v)=>[s*(86+51*j+(31-j*6)*sin(v*PI*2+j)),2449+217*v]
  for(let j=0;j<4;j++){
   walkways((u,v)=>{
    let [x,z]=axis(j,v);x+=(u-.5)*4.5
    return [x,plateau(x,z)+.235,z]
   },0xe2cba4)
   for(let k=0;k<77;k++){
    let [x,z]=axis(j,r(.02,.99))
    x+=sign()*r(6,17);let h=plateau(x,z)
    if(abs(x)>196&&(z<2558||abs(x)>231)||z<2517&&j>0||abs(x-M)<13)continue
    if(k%5===0)tree(p,x,h-.35,z,r(9,19))
    else rock(p,pick(foliage),x,h+2,z,r(1.6,5.2),r(2,5.5),r(2,6.1),'leaf')
   }
  }
  for(let k=0;k<320;k++){
   let x=s*r(81,269),z=r(2468,2682)
   if(z<2439+.0039*(abs(x)-51)**2||abs(x-M)<16)continue
   tree(p,x,plateau(x,z),z,r(5,14))
  }
  // Low garden walls, sweeping tree avenues and diagonal streets.
  for(let j=0;j<8;j++){
   let x=s*(148+78*j)
   for(let k=0;k<32;k++){
    let z=2955+17.6*k+(j>0?river(x)-S:0)
    if((j===0&&s===1)||Math.hypot(x,z)>3579||abs(z-river(x))<131)continue

    if(j===0){
     box(p,0x55555a,x+10.6,7.045,z,20,.11,17.8,'asphalt')
     box(p,0xd3d5c9,x+10.6,7.112,z,.22,.016,9)
    }
    tree(p,x,H,z,r(8,16))
    if(k%2===0){
     let a=x+(s>0?3.2:-3.2)
     box(p,pick([0xe5decf,0x324856,0x853a37,0x636c70]),a,7.75,z,1.82,1.12,4.2)
     box(p,0x2b3541,a,8.26,z,1.59,.52,2.7)
    }
   }
  }
  // Long oblique footpaths across the Champ de Mars, street access, benches.
  for(let z of [3100,3211,3316,3420]){
   for(let j of signs){
    box(p,0xd2bb90,s*85,7.071,z+j*15,4.1,.118,81,'sand',[0,j*s*1.08,0])
    let q=local(p,s*60,7.08,z+j*7,305)
    for(let h of [0,1,2,3]){
     box(q,0x56624b,h*.13,.48,0,.114,.068,1.86,'wood')
     box(q,0x56624b,.42,.6+h*.107,0,.057,.084,1.86,'wood')
    }
    for(let d of [-.73,.73])rod(q,coal,[.24,.01,d],[.24,.48,d],.049,iron)
   }
  }
  for(let k=0;k<52;k++){
   let x=s*(22+k*13),z=river(x)+shore(x)+26
   if(abs(x-M)<13)continue
   let a=-Math.atan((river(x+3)-river(x-3))/6),c=pick([0x722839,0x284054,0x28464a,0xc1af9c,0xe3dbc7])
   box(p,c,x,7.71,z,4.41,.99,1.84,iron,[0,a,0])
   box(p,0x304451,x,8.37,z,2.79,.61,1.65,'base',[0,a,0])
  }
 }
 walkways.end()
 // Pavilion and passenger queue built into each splayed foot.
 let q=local(p,0,H,E,552)
 for(let i of signs)for(let j of signs){
  let x=50.7*i,z=50.7*j
  for(let k=-3;k<=3;k++){
   let b=z+k*2.41
   box(q,0x4a4a49,x+i*11.91,1.44,b,.077,2.8,2.17,iron)
   box(q,k%2?0x36454f:0x314855,x+i*12,1.5,b,.116,2.55,1.93,iron)
   box(q,0x8d704e,x+i*12.06,1.4,b,.045,2.63,.084,iron)
   box(q,0xf4aa4e,x+i*12.1,2.54,b,.042,.088,1.92,lit)
  }
  box(q,0x714635,x+i*12.78,3.1,z,4.7,.43,19,iron)
  box(q,brass,x+i*15.1,3.1,z,.22,.17,19.1,iron)
  for(let n=0;n<5;n++){
   let u=x+i*(13.34+n*1.41)
   for(let l=-3;l<=3;l++){
    cyl(q,pewter,u,.61,z+l*2,.055,1.06,.055,iron)
    if(l!==3)rod(q,crimson,[u,.99,z+l*2],[u,.99,z+l*2+2],.033)
   }
   for(let l=0;l<4;l++)person(q,u+.46,.1,z-5+l*3.16,r(.88,1.08))
  }
 }
 // Rail and carriageway enter a covered portal in the planted slope.
 box(p,0x5f594f,139,12,2585,19,16,21,'brick')
 box(p,0x203037,139,13.23,2595.9,11.21,9.29,.78)
 for(let s of signs)box(p,0xc9b998,139+s*6.91,14.69,2596,2.1,11.9,1.53)
 box(p,0xd1c6b8,139,19.61,2596,18,2.26,2.5)
}
function transportTrim(train,car,s){
 if(car){
  for(let i of signs){
   for(let n of signs){
    cyl(car,0xb2aeaa,.945*i,.322,1.23*n,.202,.043,.202,iron,[0,0,PI/2])
    cyl(car,coal,.977*i,.322,1.23*n,.061,.022,.061,iron,[0,0,PI/2])
    box(car,coal,.891*i,.571,n*.55,.017,.028,1.01)
    box(car,0xcdbb9f,.894*i,.794,n*.536,.014,.045,.174,iron)
    box(car,0x1a2429,.817*i,1.175,.484*n-.144,.072,.621,.084)
   }
   box(car,0x2d3b43,0,1.13,1.323*i-.159,1.52,.63,.43,'base',[-.77*i,0,0])
   box(car,0x2f3637,0,.39,2.069*i,1.65,.143,.068,iron)
   box(car,0xe5dfb6,0,.56,2.061*i,.442,.124,.021)
   box(car,crimson,i*.549,.643,-s*2.067,.319,.127,.033,lit)
   box(car,0x485568,.824*i,1.142,-.227,.029,.43,2.54,glass)
   egg(car,0x35434a,.934*i,1.019,.637*s,.112,.067,.074,iron)
  }
  return
 }
 for(let k of [-1,1]){
  let z=k*38.39
  box(train,0x354344,0,2.31,z,2.39,1.07,.083,iron)
  box(train,0x4e767f,0,2.31,z+k*.058,2.36,1.04,.056,glass)
  box(train,0x282a31,0,2.81,z+k*.102,.92,.21,.044)
  box(train,0xffcc85,0,2.804,z+k*.127,.58,.076,.021,lit)
  for(let i of signs){
   box(train,0x93a69f,i*.854,1.232,z+k*.104,.521,.324,.124,iron)
   add(train,'e',0xffe496,i*.883,1.24,z+k*.173,.129,.118,.077,lit)
   box(train,0xc2d0c4,i*1.18,2.14,z+k*.061,.072,1.26,.092)
   rod(train,coal,[.52*i,1.76,z+.109*k],[.9*i,2.39,z+.109*k],.017,iron)
  }
 }
 for(let k=-2;k<=2;k++){
  let z=k*15.4
  for(let n of [-1,1]){
   box(train,0x465660,0,3.28,z+n*3.9,1.92,.234,2.43,iron)
   for(let a of signs){
    for(let j=0;j<2;j++)cyl(train,0x1b2328,a*.881,.392,z+n*(4.11+j*1.42),.384,.272,.384,iron,[0,0,PI/2])
    for(let j=0;j<4;j++){
     let v=z+n*(j*1.957+.716)
     box(train,0x558598,a*1.311,2.201,v,.057,.947,1.52,glass)
     box(train,0xc1bbb7,a*1.326,1.568,v,.066,.047,1.66,iron)
    }
   }
  }
 }
}
function liftTrim(g,i){
 for(let s of signs)for(let k=0;k<2;k++){
  let y=k*2.63
  for(let n of signs){
   box(g,0xa73f2e,n*1.315-1.08*i*k,y-.91,s*1.915,.436,.389,.124,iron)
   box(g,0x6d402f,n*1.47-1.08*i*k,y+.07,s*1.94,.087,2.39,.083,iron)
   box(g,0xffd087,n*1.199-1.08*i*k,y-1.317,s*1.63,.16,.058,.16,lit)
   for(let h of [-.61,.88])box(g,brass,n*1.617-1.08*i*k,h+y,0,.078,.041,3.948,iron)
  }
 }
 for(let j=-2;j<=2;j++)box(g,0x62402e,0,-1.357,j*.676,3.37,.154,.182,iron)
}
function breakfast(p){
 const napkin=group(p,.174,.761,-.072);napkin.rotation.y=-.24
 box(napkin,0xfff5d5,0,.003,0,.162,.006,.19,cloth)
 for(let n=-6;n<=6;n++){
  box(napkin,0xbf3a35,n*.012,.0064,0,.004,.00052,.19,cloth)
  if(abs(n)<6)box(napkin,0xb64944,0,.00679,n*.014,.162,.00045,.005,cloth)
  for(let k=-5;k<=5;k++)box(napkin,crimson,n*.012,.00704,k*.014,.004,.00042,.005,cloth)
 }
 let crumb=0xe79736
 // The body is a small loaf bent into a crescent, with individual turned edges.
 grid(napkin,24,124,(u,v,i,j)=>{
  let f=sin(v*PI),a=u*TAU,b=(v-.5)*2.23,r=.003+.029*pow(f,.79),fold=sin(v*PI*19+cos(a)*1.93+sin(12*v)+.28*sin(39*v+2*a))
  r*=1+.064*fold+.019*sin(35*a+v*43)
  let d=.071+r*cos(a)
  return [sin(b)*d,.012+f*.026+r*sin(a),.043-d*cos(b),fold<-.52?0x9a3c14:sin(a)>.58?0xe09030:0xd57724]
 },crumb)
 for(let n=0;n<98;n++){
  let x=r(-.078,.078),z=r(-.08,.08),w=r(.00036,.0024)
  rock(napkin,pick([crumb,0xcf6319,0xf5c67f]),x,.008,z,w*1.33,w*.71,w,cloth,[0,r(0,PI),r(-.46,.44)])
 }
}
function fillTerrace(g){
 let a=local(g,0,0,0,98)
 for(let z of [-15,-12,-7.27,8.93,13.41,17.3]){
  let s=z>0?-1:1
  let x=-1.92
  cyl(a,walnut,x,1.224,z,.014,.302,.014,'wood')
  let c=pick([0xc8382e,0x244e4e,0x2b3d52])
  for(let j=0;j<8;j++){
   let b=j*PI/4
   rod(a,brass,[x,2.019,z],[x+.482*cos(b),1.72,z+.482*sin(b)],.006,iron)
  }
  cyl(a,walnut,x,1.73,z,.012,.718,.012,'wood')
  grid(a,48,8,(u,v)=>{let b=u*TAU,d=(.45+.034*cos(b*8))*v
   return [x+cos(b)*d,2.025-.282*v*v,z+d*sin(b),cos(8*b)>.84?0xf2d299:c]
  },c,cloth)
  person(a,x+.176,.01,z+.083*s,.931,0x6e6c7e,undefined,s>0?PI:0,{style:'coat',pose:'phone'})
 }
 for(let j=0;j<16;j++){
  let z=j*3.5+27
  person(a,r(-1.8,.83),0,z,r(.81,1.036),undefined,undefined,j%2===1?PI:0)
 }
 // Park rail and the taxi lane parallel the edge.
 let edge=local(g,-28,0,0,282)
 box(edge,0x978675,-1,-.108,0,4.91,.183,311,'wet')
 for(let k=0;k<77;k++){
  let z=(k-38)*4
  if(abs(z-4)>7&&abs(z+85)>7){
   cyl(edge,0x274136,-3,.453,z,.058,1.16,.058,iron)
   for(let y of [.136,.856])box(edge,0x324639,-3,y,z+2,.044,.054,4.03,iron)
   for(let n=0;n<12;n++)box(edge,0x324639,-3,.421,z+n/3,.03,1,.031,iron)
  }
  if(k%3===0)person(edge,r(-2.46,.28),-.018,z,r(.88,1.05),undefined,undefined,k%2===1?PI:0)
 }
 for(let n=0;n<9;n++){
  box(a,0xf4eee1,-4.34-1.93*n,-.081,10.1,1.04,.028,3.68,'wet')
 }
 for(let j of [-1,1]){
  for(let k=0;k<5;k++)box(a,0xd8d0c5,-3.47-1.71*k,-.088,j*21,1.12,.019,4.24)
 }
}
function riverCraft(g,i){
 // A short open vedette and two permanently moored residential péniches
 let deck=i===2,d=deck?14:i===4?19:15,w=deck?2.45:2.2
 grid(g,32,12,(u,v)=>{
  let a=v*PI-PI*.5,f=u*2-1
  return [d*f,1.06-2.44*cos(a),w*sin(a)*sqrt(max(.001,1-pow(f,8))),v<.21||v>.79?(deck?0xe9ebde:0x263b41):0x5d2a22]
 },coal,iron)
 box(g,deck?chalk:0xb79572,0,1.01,0,d*1.78,.24,w*1.94)
 for(let s of signs){
  for(let j=-1;j<=1;j++)cyl(g,coal,s*d*.87,1.29,j*1.4,.083,.35,.083,iron)
  rod(g,coal,[s*d*.71,1.27,i===5?-w:w],[s*(d+4),1.85,i===5?-7:7],.039)
  for(let j=-8;j<=8;j++){
   let x=d*j/9.64
   cyl(g,pewter,x,1.49,w*s*.923,.032,.76,.032,iron)
   if(j%3===0)add(g,'t',coal,x,.853,s*w,.367,.367,.422)
  }
  rod(g,0xa9997c,[-d*.82,1.884,w*s*.923],[d*.82,1.884,w*s*.923],.042,iron)
 }
 if(deck){
  box(g,0xdae0dc,-5,2,0,9,1.74,3.88)
  box(g,0x376980,-5,2.44,0,9.21,.93,3.96,iron)
  box(g,0xcccfcf,-5,3,0,9.42,.31,4.16,iron)
  box(g,0xb3312b,-5,3.25,0,8.86,.233,4.28)
  for(let a=0;a<7;a++)for(let k=-2;k<=2;k++){
    box(g,crimson,1+a*1.35,1.45,k*.73,.61,.47,.603)
    if((a+k)%3===0)person(g,1+a*1.35,1.14,k*.73,.897,undefined,undefined,-1.11)
  }
 }else{
  box(g,0xdab891,-3,2.03,0,d*1.04,1.94,3.52,'wood')
  for(let s of signs)for(let n=-5;n<=5;n++){
   box(g,0x35414a,n*1.38-3,2.16,1.79*s,1.09,.934,.082,iron)
   box(g,0xd8d1b3,n*1.38-3,2.16,1.85*s,.06,.938,.048)
  }
  box(g,0x426159,-3,3.146,0,d*1.12,.371,3.88,iron)
  for(let j=0;j<3;j++)box(g,pewter,-8+4.4*j,3.484,0,2.28,.311,1.73,iron)
  for(let s of signs)for(let j=0;j<4;j++)planter(g,7+1.5*j,1.15,s*1.34,.98)
  box(g,0xc78a45,9,1.59,0,3.91,.71,1.39,'wood')
 }
}
function riverside(p){
 // Opening in the rue-side skyline down to a low park pavilion.
 let x=-191,z=2998
 box(p,0x9aa764,x,7.02,z,66,.12,65,terrain)
 for(let s of signs){
  for(let k=-3;k<=3;k++)tree(p,x+k*8.23,7,z+s*25,8.8+1.9*hash(k,s))
  box(p,0xd4bc99,x+s*16,7.106,z,3.93,.1,64,'sand')
 }
 let hall=local(p,x,7.13,z,1330)
 box(hall,0xd9bd97,0,.34,0,21,.76,15)
 box(hall,0xc5a680,0,2.84,0,17,5.21,10,town)
 for(let j of signs)for(let k=-5;k<=5;k++)cyl(hall,0xe1cfb7,k*1.8,2.94,j*6,.264,4.64,.264)
 box(hall,0xecd5af,0,5.08,0,20,.47,13.55)
 add(hall,'parisRoof',0x3f6b68,0,6.75,0,20.24,3.02,13.86,iron)
 box(hall,pewter,0,8.4,0,14.2,.26,6.8,iron)
 for(let s of signs){
  // Two staggered groups turn around a small elongated promenade loop.
  for(let j=0;j<2;j++){
   let patrol=local(p,0,0,0,1200),speed=1.17+j*.14
   for(let i=0;i<3;i++)person(patrol,(i-1)*.57,0,i===1?.5:0,.9+.075*i,undefined,undefined,0,{walk:speed,style:'coat'})
   animate(patrol,t=>{
    let a=(t-135)*speed/19+j*PI+.63+s*.78
    patrol.position.set(x+sin(a)*19,7.136,z+cos(a)*19)
    patrol.rotation.y=PI/2+a
   })
  }
  for(let j=0;j<6;j++){
   let bx=s*(93+j*59),bz=river(bx)+shore(bx)
   if(abs(bx-M)<17||abs(bx+95)<10)continue
   // Passenger access to low landings, overlooking shallow steps in the quay wall.
   let a=-Math.atan((river(bx+3)-river(bx-3))/6),c=cos(a),d=sin(a)
   for(let k=0;k<30;k++){
    let u=k*.34-5,h=1.835+k*.178
    box(p,0xac9e86,bx+u*c+5.8*d,h-.147,bz+5.8*c-u*d,.381,.31,3.38,'brick',[0,a,0])
    if(k%3===0)cyl(p,coal,bx+u*c+4.2*d,h+.453,bz+4.2*c-u*d,.043,.99,.043,iron)
   }
   rod(p,coal,[bx-5*c+4.2*d,2.75,bz+4.2*c+5*d],[bx+4.92*c+4.2*d,7.91,bz+4.2*c-4.92*d],.049,iron)
  }
 }
 // Scullers out before the first tour boat. A pair of oars lift and feather.
 let shell=local(p,0,0,0,1690),paddles=[]
 add(shell,'e',0xe4b849,0,.129,0,7.6,.21,.554,iron)
 for(let j=-1;j<=1;j++){
  let x=j*2.29
  add(shell,'e',j===0?crimson:chalk,x,.614,0,.213,.394,.237,cloth)
  add(shell,'e',0xc47a54,x,.997,0,.121,.155,.128)
  add(shell,'e',coal,x,1.073,0,.138,.095,.151)
  for(let i of signs){
   let paddle=group(shell,x+.37,.462,.51*i);paddles.push([paddle,i])
   rod(paddle,0x80624a,[0,0,-.416*i],[0,0,2.31*i],.038,'wood')
   box(paddle,0xe4cf8a,0,0,2.27*i,.149,.047,.473,'wood')
   rod(shell,0xcc895b,[x,.831,i*.17],[x+.371,.47,.142*i],.056)
  }
 }
 animate(shell,t=>{
   let v=-293+49*sin((t-135)*.064)
   shell.position.set(v,.031*sin(3*t),river(v)-28)
   shell.rotation.y=-Math.atan((river(v+1)-river(v-1))*.5)
   for(let [k,i] of paddles){k.rotation.y=i*.42*sin(2*t);k.rotation.x=i*(.128+.093*cos(2*t))}
 })
}
function terminus(p){
 // Iron-and-glass train shed at the far end of the boulevard.
 const g=group(p,M,H,3360),c=0x345450
 for(let s of signs){
  let x=s*5.89
  box(g,c,x,7.44,0,3.81,1.44,96,iron)
  box(g,0xbab2a1,x,8.19,0,3.79,.147,96)
  box(g,0xe8cb78,4.21*s,8.278,0,.17,.029,96)
  for(let j=-6;j<=6;j++){
   let z=j*7.5
   cyl(g,c,7.42*s,5.66,z,.191,11.46,.191,iron)
   box(g,0x3c655e,7.45*s,10.05,z,1.01,3.6,.368,iron)
   box(g,0x68837e,7.45*s,8.74,z,.12,.92,6.94,iron)
   box(g,0x86afbd,7.45*s,10.24,z,.095,2.13,6.94,glass)
   for(let l=0;l<6;l++)box(g,c,7.45*s,10.24,z-3.1+l*1.12,.138,2.31,.054,iron)
   rod(g,c,[7.45*s,9.5,z],[4.14*s,12.6,z],.144,iron)
   if(s>0)path(g,c,seg(18,u=>[7.63*cos(PI*u),11.13+3.41*sin(PI*u),z]),.158,iron)
   if(j%2===0)box(g,0xf9c874,6.9*s,10.5,z,1.12,.182,.49,lit)
  }
  for(let j=0;j<21;j++){
   let x=s*(4.84+1.77*hash(j,s)),z=83*(hash(s,j+17)-.5)
   person(g,x,8.28,z,.831+.191*hash(s,j+2),undefined,undefined,-s*1.57)
  }
 }
 for(let k=0;k<29;k++){
  let a=k*PI/28
  box(g,c,7.63*cos(a),11.13+3.41*sin(a),0,.116,.174,93,iron)
 }
 grid(g,28,3,(u,v)=>[7.62*cos(PI*u),11.13+3.42*sin(PI*u),v*93-46.5],0x608486,glass)
 for(let i=0;i<38;i++)box(g,0xb39e83,5.61,8.24-i*.213,47.7+i*.305,2.68,.24,.32)
 for(let k of signs)rod(g,c,[5.61+1.3*k,9.24,47.7],[5.61+1.3*k,1.35,59],.066,iron)
}
// Join static ruled surfaces that share a finish. Keep instance groups for everything else.
function strips(p,n,m,type){
 const v=[],cs=[],idx=[]
 function strip(sample,col){
  const start=v.length/3,c=new T.Color(col)
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   v.push(...sample(i/n,j/m));cs.push(c.r,c.g,c.b)
   if(j<m&&i<n){
    let k=start+j*(n+1)+i
    idx.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
   }
  }
 }
 strip.end=()=>mesh(p,geo(v,idx,cs),chalk,type)
 return strip
}
function chaillotAvenues(p){
 // Follow the grade down to the embankment. The two drives continue the tree
 // avenues that frame the central terraces when seen from the iron galleries.
 let road=strips(p,1,100,'asphalt'),pathway=strips(p,1,100,'sand')
 for(let s of signs){
  let drive=v=>[s*(275+9*sin(PI*v)),2302+391*v]
  for(let d of [0,-1,1]){
   (d===0?road:pathway)((u,v)=>{
    let [x,z]=drive(v)
    x+=d*14+(u-.5)*(d===0?18:9)
    return [x,plateau(x,z)+.22,z]
   },d===0?0x615f65:0xc8b79f)
  }
  for(let k=0;k<34;k++){
   let [x,z]=drive((k+.4)/34)
   for(let d of signs){
    tree(p,x+d*12,plateau(x,z)-.26,z,r(10,16))
    if(hash(k,71*s+d)>.53)continue
    let a=x+d*6.1,y=plateau(a,z),c=pick([0xdedbd4,0x415857,0x39475b,0x792e24])
    box(p,c,a,y+.91,z,1.84,1.14,4.47)
    box(p,0x373d45,a,y+1.46,z+.18*d,1.61,.61,2.88)
   }
  }
  for(let k=0;k<66;k++){
   let x=s*r(164,253),z=r(2301,2518)
   if(z>2376+.0042*(abs(x)-65)**2)continue
   tree(p,x,plateau(x,z)-.26,z,r(9,18))
  }
  for(let j=0;j<7;j++)for(let k=0;k<21;k++){
   let x=s*(308+78*j),z=river(x)-187-19*k
   if(z<2150||z>2620||abs(x)>z*.414-8)continue
   tree(p,x,plateau(x,z)-.2,z,r(8,15))
  }
 }
 road.end();pathway.end()
}
register(14,{height,color,seaColor:0x33696e,build(p){tower(p);paris(p);quay(p);metro(p);let g=district(p);terrace(g);attic(p);bookstall(p);courier(g);dogwalk(g);gardenFinish(p);fillTerrace(g);riverside(p);terminus(p);chaillotAvenues(p)},views:{
 match:[[-508,43,2750],[66,108,E],45,135.4],back:[[236,245,3465],[-35,132,3020],48,135],street:[[150.44,8.85,3095.05],[155.25,8.41,3100.6],59,134.9],
 inside:[[161.94,28.83,3100.24],[159.43,28.49,3100],49,134.14],action:[[153.66,8.413,3100.561],[154,8.084,3100],38,135.03],macro:[[153.984,8.153,3100.235],[154.009,7.996,3100],41,135.48],
 quai:[[-97.23,8.72,2903.59],[-95,8.43,2900],44,135.56],dog:[[150.89,7.83,3096.85],[152.11,7.86,3098.51],46,134.8],bike:[[150.5,8.4,3106.2],[152,8.34,3104.09],52,135.1],low:[[-363,5,2807],[0,126,E],45,135],sky:[[10,313,3330],[0,56,2690],65,134],train:[[138,9,3156],[140,11,3105],63,135]
},interact:'Start or stop the metronome',keys:[
 [.96,[148,62,3410],[126,28,3100],56],
 [1.31,[147,12,3208],[140,10,3124],54],
 [1.62,[139,9.4,3150],[140,10,3110],60],
 [1.95,[139.4,9,3115],[153,8.45,3100],56],
 [2.35,[150.3,8.68,3103.27],[154,8.37,3100],48],
 [2.7,[153.57,8.42,3100.89],[154,8.24,3100],42],
 [3.33,[153.70,8.24,3100.574],[154,8.024,3100],39],
 [3.85,[153.58,8.26,3100.544],[154,8.038,3100],41],
 [4.17,[151.8,8.71,3100.91],[151.3,8.59,3098],51],
 [4.5,[136,10.6,3106.2],[51,26,3076],55],
 [4.82,[81,27,3085],[52,43,3077],52],
 [5.15,[56,42,3082],[49.86,46.4,3072],57],
 [5.48,[57,66,3095],[34,75,3065],55],
 [5.96,[97,144,3170],[0,177,3035],56],
 [6.65,[-152,251,3490],[0,136,2980],53]
]})
})();
