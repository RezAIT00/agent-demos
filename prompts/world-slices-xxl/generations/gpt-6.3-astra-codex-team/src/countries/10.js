;(()=>{
// Bali | watered steps below Gunung Agung. Local metres. Paddies run *across* the slope.
const sq=x=>x*x, fall=x=>exp(-x*x), hyp=Math.hypot, N=(x,z,d=1)=>noise(x/d+71.23,z/d+29.75)-.5,
 C=(c,v=1)=>new T.Color(c).multiplyScalar(v), dot=(p,c,...a)=>add(p,'e',c,...a), line=(a,b,n,f)=>Array.from({length:n+1},(_,i)=>f(mix(a,b,i/n),i)),
 soil=0x755338, stonework=0x42413e, basalt=0x303539, palmwood=0xb67942, teak=0x603327, ebony=0x211819, leaf=0x52842c,
 honey=0xf6b02f, saffron=0xffc117, coral=0xbf3924, ivory=0xffefcd, night=0x172534, skin=0xa85939,
 rice=[0x859e34,0xa0b53b,0xbfa842,0xcbb344,0x6b9a34,0x739b24], fern=[0x135b36,0x5c942e,0x4b7621,0x7fa128,0x366931,0x2a6332], djungle=[0x295230,0x2a5e2a,0x234e2e,0x4f7f32,0x354e24,0x316c37,0x5c7727],
 roofTiles=[0xa35134,0x633027,0x6d443a,0xa64025,0x462e27,0x2f2d29,0x5d5046,0xbc6138],
 GZ=2840,GY=43,VX=248,VY=56,VZ=2790,TX=42,TZ=2766,TY=58,
 zT=i=>GZ+i*16+sin(i*1.23)*2.25+2.3*sin(i*.49),
 yT=i=>GY-1.48*i-(i===-1?.97:0),
 nearPlain=x=>ss(4,63,abs(x))*(1-ss(135,219,x)),
 warp=(x,t)=>t+nearPlain(x)*(42*sin(.019*x+.004*(t-GZ)) + 18*sin(.045*x-.01*(t-GZ))+8*sin(.091*x+.013*(t-GZ)) + 35*sin(.0091*x+2.3+.003*(t-GZ)) + 2.8*sin(.165*x-.0096*(t-GZ))),
 inv=(x,z)=>{let t=z;for(let i=0;i<4;i++){let w=warp(x,t);t-=cl((w-z)/(warp(x,t+.25)-w)*.00125+.5)*200-100}return t},
 edgeL=-462,edgeR=218,first=-45,last=20, coast=x=>3302-.000134*sq(x)+49*sin(x*.009)+34*cos(x*.018)+58*N(x,12,104)+ss(850,513,abs(x))*(105-45*fall((x+305)/105)),
 apron=(x,z)=>{let t=coast(x)-z;return mix(.117,.35,ss(320,620,abs(x)))*t+ss(14,160,t)*ss(460,1000,abs(x))*48*N(x,z,65)},
 agung=(x,z)=>{let u=x+68,v=z-1380,a=atan2(u,v),q=hyp(u,v),ring=hyp((u-24)*.89,v+3),
 bend=sin(q*.024+7*a)*.42+N(x,z,71)*.65,
 ridge=(1-abs(sin(14*a+bend)))*.71+(1-abs(sin(27*a+bend*1.81)))*.32+(1-abs(sin(57*a+2.4*bend)))*.18,
 fold=(ridge-.51)*(.098*q+9)*ss(3,130,q)*ss(740,290,q),
 block=N(x,z,68)*26+N(x,z,24)*12+N(x,z,9)*5,
 d=q+sin(6*a+q*.009)*q*.05+sin(a*3+.4)*q*.062,
 cone=563*pow(max(0,1-max(d-45,0)/882),1.7)+103+fold+block-115*ss(76,29,ring)+33*fall(hyp(u+51,v)/43);
 return cone},
 ridgeHeight=(x,z)=>{let q=hyp(x+68,z-1380),j=coast(x)-z;
 let h=94+N(x,z,224)*73+N(x,z,97)*32+N(x,z,31)*11+32*(1-abs(N(x,z,450)*2));
 h+=ss(430,840,abs(x))*118+58*fall((z-1880)/260);
 h=mix(h,max(h,agung(x,z)),ss(895,357,q));
 return max(-52,mix(apron(x,z),h,ss(3290,2100,z)*ss(109,395,j)))},
 templePad=(x,z)=>max(abs(x-TX)-21,abs(z-TZ)-29),
 fields=(x,z)=>{let t=inv(x,z),i=Math.round((t-GZ)/16);if(zT(i)>t)i--;else if(zT(i+1)<=t)i++;
 return yT(i)+.23*ss(1.6,.66,zT(i+1)-t)},
 village=(x,z)=>max(abs(x-VX)-30,abs(z-VZ)-203),
 height=(x,z,sub=false)=>{
 let farm=ss(-538,-446,x)*ss(260,199,x)*ss(1830,2130,z)*ss(116,6,z-warp(x,zT(last+1)));
 let h=farm<1?ridgeHeight(x,z):0;
 if(farm)h=mix(h,sub?(GY-(inv(x,z)-GZ)*.0925-3.45):fields(x,z),farm);
 if(!sub&&x>=39.9&&x<=220){let t=(x-42)/178,dz=abs(z-mix(warp(x,zT(-5))+.94,VZ,ss(.66,.99,t)));h=mix(h,52.43+3.99*ss(.801,1,t),ss(2.8,1.28,dz))}
 if(x>194&&x<325)h=mix(h,VY-(sub?.075:0),ss(32,0,village(x,z)));
 h=mix(h,TY-(sub?1.5:0),ss(7,0,templePad(x,z)));
 if(sub){
  h-=ss(445,400,hypotM(x,z))*42
  if(abs(x+305)<172&&z>3180)h-=2.4*ss(172,133,abs(x+305))*ss(64,38,abs(coast(x)-z))
 }
 return h},
 hypotM=(x,z)=>hyp(x+68,z-1380),
 landColor=(x,z,h)=>{
 let n=N(x,z,53),v=N(x,z,18),s=N(x,z,130),w=hypotM(x,z);
 let c=C(0x2f5023).lerp(C(0x688634),cl(.63+1.33*n+.6*s)).multiplyScalar(.96+.36*v);
 if(h<7)return C(h<-3?0x1d3e3f:0x383635,.94+v*.45);
 if(w<704)c.lerp(C(0x403839).lerp(C(0x887469),cl(.48+v+.56*n)).multiplyScalar(1+.47*N(x,z,5)),ss(239,364,h+n*74+s*36));
 return c
}
// Shared strips on a single indexed mesh, with a separate normal across the lip.
function sheet(){
 let v=[],cs=[],idx=[];
 const point=(x,y,z,c)=>{v.push(x,y,z); (c.isColor?c:C(c)).toArray(cs,cs.length);return v.length/3-1};
 return {point,quad:(a,b,c,d)=>idx.push(a,b,c,b,d,c),tri:(a,b,c)=>idx.push(a,b,c),join:(old,row)=>{if(old)for(let i=1;i<row.length;i++)idx.push(old[i-1],row[i-1],old[i],old[i],row[i-1],row[i])},finish:(p,t='base')=>idx.length?mesh(p,geo(v,idx,cs),white,t):null,geom:()=>geo(v,idx,cs)}
}
function landscape(p){
 grid(p,196,282,(u,v)=>{
  let theta=(u-.5)*PI*.25,d=500+v*3100,x=sin(theta)*d,z=cos(theta)*d,y=height(x,z,true);
  return [x,y,z,landColor(x,z,y)]},white,'terrain')
 grid(p,251,100,(u,v)=>{
  let a=TAU*u,d=v*444,x=sin(a)*d-68,z=cos(a)*d+1380,y=height(x,z)-ss(.932,1,v)*8;
  return [x,y,z,landColor(x,z,y)]},white,'terrain')
 for(let i=0;i<2800;i++){
  let x=r(-464,337),z=r(1040,1790),y=height(x,z),h=r(.45,3.4);
  if(y<267||abs(x)>.409*z-6)continue
  rock(p,landColor(x,z,y).multiplyScalar(r(.49,.96)),x,y-.67*h,z,h*.85,h,h*r(.67,1.7),'terrain',[r(-.51,.51),atan2(x+68,z-1380),r(-.4,.4)])
 }
 for(let k=0;k<5;k++){
  let g=group(p,-391+162*k,272+r(-20,26),1620+r(-54,143));
  for(let i=0;i<11;i++)dot(g,0xf2e5d4,r(-95,95),r(-7,7),r(-21,21),r(37,86),r(6,21),r(9,37),mist)
  animate(g,t=>g.position.x=-391+162*k+54*sin(t*.049+2*k))
 }
}

// The t axis is a contour parameter, not a height field texture. Every step has
// an upstream puddle, a mud floor, relief on both sides and a walkable spine.
function sawah(p){
 let land=sheet(),wet=sheet(),corn=sheet(),cut=sheet();
 const patch=local(p,0,GY,GZ,165);
 for(let j=first;j<=last;j++){
  let y=yT(j),hi=yT(j-1),z=zT(j),far=zT(j+1),x=edgeL,lots=[];
  while(x<edgeR){
   let a=x,b=min(edgeR,x+r(25,79)),kind=rand()<.64?0:(rand()<.22?1:2);
   if(edgeR-b<21)b=edgeR;
   if(abs(j)<=3&&a<22&&b>-37){kind=0;if(b<22)b=23}
   if(j===0&&a<0&&b>0)b=11;
   if(j===0&&a===11)kind=1;
   lots.push({a,b,kind});x=b;
  }
  for(let {a,b,kind} of lots){
   let hue=pick([0x46766b,0x446972,0x497983,0x396561,0x698277,0x537d77,0x446c65,0x637675]),grass=pick(rice),ear=kind===2?r(.47,.82):.12,
   n=Math.ceil((b-a)/(abs(j)<=7?1.9:3.9)),xs=line(a,b,n,u=>u),row,top,prior,f,
   stage=rand(),pad=C(kind===2?grass:kind===1?0xa2864f:0x534329,.82);
   if(a<-.44&&b>.44&&j===0)xs=xs.filter(u=>abs(u)>.441).concat([-.44,.44]).sort((u,v)=>u-v)
   for(let u of xs){
    let start=warp(u,z),end=warp(u,far),t=nearPlain(u),isCut=j===0&&abs(u)<=.441,spread=(1.03+t*.27*sin(u*.43+j))*(j===0?1.17:.87),
     step=hi+.222+r(-.055,.055)*(isCut?0:1),grassC=C(pick([0x567f22,0x598a21,0x7d9b2a,0x49702b]),r(.82,1.08)),wC=C(hue,r(.84,1)),
     foot=kind===2?y+ear-.083:kind===1?y-.022:y-.142;
    let ridge=[
     land.point(u,hi-.22,start-1.47,soil),land.point(u,hi+.068,start-spread,0x446422),
     land.point(u,step-.02,start-spread*.41,grassC),
     land.point(u,step,start+.06,0x927c3b),land.point(u,step-.057,start+.42*spread,grassC),
     land.point(u,step-.35,start+.69*spread,0x638738),
     land.point(u,y+.116,start+spread,0x875f32),land.point(u,y-.151,start+spread*1.19,0x644831)
    ]
    if(!isCut||u<0)land.join(row,ridge);
    row=ridge;
    let bed=[land.point(u,foot,start+.80,pad),land.point(u,foot,end-.77,pad)];
    land.join(prior,bed);prior=bed;
    if(kind===0){
     let w=[wet.point(u,y,start+1.015*spread,wC),wet.point(u,y,end-.965,wC)];
     wet.join(top,w);top=w
    }
    if(kind===2){
     let crop=[corn.point(u,foot-.23,start+.64,C(grass,.8)),corn.point(u,y+ear+.032*sin(u),start+1.41,C(grass,1.12)),corn.point(u,y+ear,end-1.42,C(grass,1.02)),corn.point(u,foot-.18,end-.61,C(grass,.72))];
     corn.join(f,crop);f=crop;
    }
   }
   let s=warp(a,z)+.32,e=warp(a,far)-.21,k=(s+e)*.5;
   if(a>edgeL){
    let w=r(.35,.63);
    box(p,0x5b7923,a,y+.024,k,w,.37,e-s,'terrain')
    box(p,0x917939,a,y+.217,k,w*.69,.044,e-s,'sand')
    if(rand()<.26&&abs(a)>14&&templePad(a,s)>8&&abs(a-VX)>47)palm(p,a,y,s+1.4,r(6,13),false)
   }
   for(let i=0;i<11;i++){
    let q=r(a,b),zt=warp(q,z);
    if(abs(q)<3&&j===0||templePad(q,zt)<2)continue;
    add(p,'baliWild',pick(fern),q,hi+.13,zt+r(-.19,.68),r(.28,1.37),r(.18,.46),r(.33,.84),'leaf',[0,r(0,2),0])
   }
   // Furrows, low stubble and ripening crops seen edge on.
   if(kind!==0||stage<.35&&abs(j)>1){
    for(let l=0;l<(kind===2?9:5);l++){
     let old=null,t=(l+.5)/(kind===2?9:5);
     for(let x of xs){
      let v=mix(warp(x,z)+1.25,warp(x,far)-1.25,t);
      let c=kind===0?0x7ba432:kind===1?0xd6bc73:grass,oy=y+(kind===2?ear:0);
      let row=[cut.point(x,oy-.05,v,C(c,.51)),cut.point(x,oy+(kind===0?.15:kind===1?.09:.125)+.05*sin(x*l),v+.11,C(c,1.13))];
      cut.join(old,row);old=row
     }
    }
   }
  }
 }
 // Retain the exposed ends of the outermost plots against the lower,
 // coarser mountain and coastal meshes. There is earth under the water.
 for(let edge of [edgeL,edgeR])for(let j=first;j<=last;j++){
  let top=yT(j),z=warp(edge,zT(j)),end=warp(edge,zT(j+1)),k=edge===edgeL?-1:1;
  let walls=[[-.11,-.18,soil],[0,.152,0x5e8628],[.92,.092,0x899338],[4.72,-8.37,0x483625]]
  let strip=d=>walls.map(([dx,dy,c])=>land.point(edge+k*dx,top+dy,d,c))
  land.join(strip(z-.32),strip(end+.091))
 }
 for(let j of [first,last+1]){
  let old=null,s=j===first?-1:1,h=yT(j===first?first-1:last);
  for(let x=edgeL;x<=edgeR;x+=2){
   let z=warp(x,zT(j)),row=[[-1.516,-.23,soil],[-.615,.19,0x546c23],[1.718,.157,0x8b9134],[7.55,-9.31,0x483623]].map(([d,k,c])=>land.point(x,h+k,z+s*d,c));
   land.join(old,row);old=row
  }
 }
 land.finish(p,'terrain');wet.finish(p,'pool');corn.finish(p,'terrain');cut.finish(p,'leaf')
 // Real sheaves and young rows at the irrigation gate.
 let clumps=sheet();
 for(let j=-3;j<=1;j++)for(let i=-85;i<86;i++){
  let x=i*.255+r(-.028,.028),y=yT(j)-GY,u=warp(x,zT(j))-GZ,v=warp(x,zT(j+1))-GZ;
  for(let z=u+1.68+rand()*.25;z<v-1.42;z+=.289){
   if(j===0&&abs(x)<1.73&&z<4.2||abs(x)<3&&z< -1.4&&z>-4.64||j===0&&z>7&&x<6||j===0&&x<5.1&&x>-.7&&z<6.6)continue
   if(abs(x)>14&&rand()<.71||abs(j)>1&&rand()<.57)continue
   let dry=j===0&&z<7,q=dry?pick([0xe3b257,0xc99c3e,0xa48747]):pick([0x6db639,0x78ac23,0x88c128,0x63982e]),h=dry?r(.11,.24):r(.14,.4);
   for(let l=0;l<4;l++){
    let a=l*1.58+rand(),b=x+r(-.026,.026),d=z+r(-.035,.035);
    clumps.tri(clumps.point(b-.018,y-.03,d,C(q,.42)),clumps.point(b+.018,y-.035,d+.008,C(q,.52)),clumps.point(b+cos(a)*.113,y+h*r(.66,1.15),d+sin(a)*.1,C(q,1.24)))
   }
  }
 }
 clumps.finish(patch,'leaf')
 for(let i=0;i<3800;i++){
  let x=r(-30,30),z=warp(x,GZ)-GZ+r(-1.11,1.33),dz=z-warp(x,GZ)+GZ;
  if(abs(x)<.49||abs(x)<1.41&&dz<.52&&dz>-.87)continue
  let h=.707-max(0,abs(dz)-.39)*(dz>0?.84:.29),s=r(.034,.158);
  rock(patch,abs(dz)>.38?pick(fern):pick([0x928648,0x9b8d61,soil,0x6f5a3b]),x,h,z,s*1.44,s*r(.4,1.2),s*.92,'terrain')
 }
}
function foliageGeos(){
 const frond=sheet(),pinna=sheet();
 for(let tab of [frond,pinna]){
  let last;
  for(let i=0;i<=8;i++){
   let t=i/8,w=.14*pow(max(0,sin(t*PI)),.75),y=.36*sin(t*PI)-.22*t*t,
   row=[tab.point(t,y-w, -w,0x9caf86),tab.point(t,y,0,0xffffc8),tab.point(t,y-.78*w,w,0xdbdfaa)];
   tab.join(last,row);last=row
   if(tab===pinna)for(let h of [-1,1])for(let j=0;j<3;j++){
    let a=(i+j*.333)/8,b=.36*sin(a*PI)-.22*a*a,l=max(.006,.18*pow(max(0,sin(a*PI)),.66));
    tab.tri(tab.point(a,b-.02,0,0xffffe9),tab.point(a+.039,b-.019,.015*h,0xd7ebd4),tab.point(a+l*.72,b-l*1.51,l*h,0xb4cc9d))
   }
  }
 }
 geos.baliFrond=frond.geom();geos.baliCoco=pinna.geom()
 let forest=sheet()
 for(let i=0;i<5;i++){
  let a=i*2.4,x=.58*cos(a),z=.58*sin(a),h=i===4?.69:.32*sin(a*5),old;
  for(let side=0;side<6;side++){
   let k=side*(TAU/5);
   let row=[forest.point(x*.87,h-.7,z*.82,0x6c9078),forest.point(x+cos(k)*.66,h+.17+.13*cos(k*2.0+i),z+sin(k)*.69,0xcae692),forest.point(x*.86,h+.72,z*.83,0xf2ffb2)];
   forest.join(old,row);old=row
  }
 }
 geos.baliCrown=forest.geom()
 geos.baliBroad=geos.clump||geos.baliCrown
 geos.baliWild=geos.p;geos.baliStem=new T.CylinderGeometry(.67,1,1,5,1,true)
}
function palm(p,x,y,z,h,detail=true){
 let a=r(0,TAU),dx=cos(a)*h*.16,dz=sin(a)*h*.16,n=detail?5:2,q=[x,y-.71,z];
 for(let i=1;i<=n;i++){
  let t=i/n,u=t*(1.6-.6*t),b=[x+u*dx,y+h*t,z+u*dz];
  rod(p,0x736143,q,b,(.106+.116*(1-t))*max(.73,h*.082),'wood');q=b
 }
 x+=dx;y+=h;z+=dz;
 for(let i=0;i<(detail?16:10);i++){
  let s=r(.24,.39)*min(h,13),th=a+i*2.399;
  add(p,detail?'baliCoco':'baliFrond',i<3?0x807533:pick(fern),x,y,z,s,s*.74,s,'leaf',[0,th,-.48+i*(detail?.073:.11)+r(-.08,.09),'YXZ'])
 }
 if(detail)for(let i=0;i<6;i++)dot(p,i%2?0x717623:0x5c6132,x+.25*cos(i),y-.17,z+.25*sin(i),.162,.205,.178,'leaf')
}
function forest(p){
 for(let i=0;i<35400;i++){
  let z=r(549,3350),x=r(-1,1)*min(z*.41-12,sqrt(3591*3591-z*z)-8),y=height(x,z);
  if(abs(x+305)<123&&z>coast(x)-52||y>317+N(x,z,103)*59||y<3.3||village(x,z)<5||x>edgeL-2&&x<edgeR+4&&z>warp(x,zT(first))-6&&z<warp(x,zT(last+1))+7)continue
  let s=r(2.8,8.9),n=N(x,z,65),t=r(.73,1.35),h=s*(.86+t);
  if(y>218)s*=.79;
  let c=C(pick(djungle),1+.36*n);
  if(i%27===0&&z>1920&&y<114){palm(p,x,y,z,h,false);continue}
  add(p,'baliStem',0x473729,x,y-1.3+h*.39,z,s*.098,h*.78+2.6,s*.098,'wood');
  add(p,z>2390&&abs(x)<596?'baliBroad':z>1510&&i%3===0?'baliCrown':'baliWild',c,x,y+h*.69,z,s*1.18,s*t*1.04,s*1.25,'leaf',[0,x*.5,.14*sin(z)])
 }
 for(let i=0;i<145;i++){
  let x=r(-313,155),j=pick([-41,-36,-27,-25,-19,-10,-8,-5,-1,2,5,13,18]),z=warp(x,zT(j)),y=yT(j-1);
  if(abs(x)<25&&j>-10&&j<8||templePad(x,z)<5)continue
  if(i%3===0)palm(p,x,y,z,r(7,16),abs(x)<75&&abs(j)<9)
  else add(p,'baliBroad',pick(djungle),x,y+2.07,z,3.5,3.7,3.8,'leaf',[0,x*.5,.1])
 }
 for(let [x,j,h] of [[-17,-1,14],[-14,-1,10],[-24,1,14],[19,-2,13],[27,1,9],[-34,-5,13],[16,-7,15],[-8,-13,16],[-29,5,18],[31,3,14]])palm(p,x,yT(j-1),warp(x,zT(j)),h)
}
// The temple's access lane follows the top of a bund. The channel parallels
// it before turning into the village. Open field huts stand on raised feet.
function footpaths(p){
 let lane=sheet(),rill=sheet(),prior,prior2
 for(let j=0;j<=168;j++){
  let t=j/168,x=42+178*t,z=mix(warp(x,zT(-5))+.94,VZ,ss(.66,.99,t)),y=mix(52.16,VY+.18,ss(.801,1,t)),
  row=[[-1.85,-4.8],[-1.24,.12],[-1.05,.27],[.54,.27],[.76,.12],[1.28,.12],[1.55,.27],[2.38,-4.8]]
   .map(([w,h],i)=>lane.point(x,y+h,z+w,[0x524328,0x686e31,0xc49b65,0xac804b,0x57432d,0x615535,0x8f9134,0x38331e][i])),
  b=[rill.point(x,y+.217,z+.635,0x277562),rill.point(x,y+.217,z+1.43,0x3f7773)]
  lane.join(prior,row);rill.join(prior2,b);prior=row;prior2=b
  if(j%7===3){
   let k=sign();
   rod(p,teak,[x,y-.21,z-1.2],[x,y+1.14,z-1.2],.067,'wood')
   box(p,k===-1?honey:ivory,x,y+1.14,z-1.2,.207,.136,.216,'cloth')
   if(j<47||j%23===3)person(p,x,y+.273,z-.131,.91,pick([honey,ivory,coral]),skin,-PI*.51,{style:'skirt',pants:pick([white,night,coral])})
  }
 }
 lane.finish(p,'sand');rill.finish(p,'pool')
 for(let i=0;i<124;i++){
  let k=sign(),x=TX+r(-22,22),z=TZ+r(-28,28)
  if(i%2===0)x=TX+k*r(20.45,21.96)
  else z=TZ+k*r(28.73,30.363)
  if(abs(x-TX)<2.84||i%4===0)continue
  let w=r(1.2,2.82),y=TY-r(1.4,6.34)
  add(p,'baliBroad',pick(djungle),x,y,z,w,w*1.28,w*1.29,'leaf',[0,x,.19])
 }
 for(let i=0;i<98;i++){
  let x=r(-423,182),j=floor(r(-42,17)),z=warp(x,zT(j)),y=yT(j-1)+.214
  if(i===0){x=-29;j=-4;z=warp(x,zT(j));y=yT(j-1)+.213}
  if(abs(x)<20&&abs(j)<11||templePad(x,z)<12||j===-5||j===-6)continue
  if(i%3===0){
   box(p,0x855733,x,y+.335,z,3.44,.19,2.81,'wood')
   for(let a of [-1,1])for(let b of [-1,1])rod(p,0x815832,[x+1.49*a,y-3.42,z+b*1.17],[x+1.49*a,y+2.55,z+b*1.17],.074,'wood')
   roof(p,x,y+2.56,z,4.67,1.47,3.79,pick([0x75623b,0x45382d,0xa7492c]))
   box(p,0xa66c3d,x,y+.72,z-1.18,3.11,.74,.126,'wood')
   box(p,pick([ivory,honey,0x733840,0xca4231]),x-.96,y+1.789,z+1.14,.81,1.23,.041,'cloth')
   if(i%2===0)palm(p,x+2.88,y-.5,z,r(7,13),false)
  }else{
   let s=r(.826,1);
   person(p,x,y,z,s,pick([0x234871,0x42757e,0xe4c681,0xc35227]),skin,PI*.42)
   cone(p,0xd6ae67,x,y+s*1.791,z,.37,.24,.37,'wood')
   for(let t of [-1,1])cyl(p,0x976332,x+t*.62,y+.171,z,.236,.367,.236,'wood')
  }
 }
 // Seedling trays, field shrines and flags in the second plane of the gate shot.
 for(let k of [-1,1])for(let i=0;i<7;i++){
  let x=k*(5.36+i*3.77),j=i%2?-2:-1,y=yT(j-1)+.214,z=warp(x,zT(j));
  if(i===0||i===5){
   box(p,basalt,x,y+.58,z,.58,1.19,.581,'brick')
   box(p,0xc1935e,x,y+1.141,z,.829,.103,.79,'wood')
   for(let u of [-1,1])box(p,teak,x+.231*u,y+1.442,z,.071,.59,.372,'wood')
   roof(p,x,y+1.779,z,1.11,.676,.974,0x332c25,true)
   box(p,honey,x+.101,y+.961,z+.27,.41,.45,.088,'cloth')
   rod(p,0x885734,[x+.73,y,z],[x+.73,y+3.873,z],.028,'wood')
   box(p,k===1?ivory:honey,x+.936,y+3.236,z,.396,1.13,.023,'cloth',[.07,.031,.17])
   person(p,x-.94,y,z,.94,ivory,skin,k*PI*.39,{style:'skirt',pants:0x853c2b})
  }else{
   add(p,'baliBroad',pick(fern),x,y+.51,z,.791,.891,.856,'leaf')
   for(let l=0;l<9;l++)add(p,'baliFrond',pick(fern),x,y+.123,z,1.31,1.482,1.84,'leaf',[0,2.34*l,.12*l,'YXZ'])
  }
 }
 let g=local(p,0,GY,GZ,181);
 for(let i=0;i<1430;i++){
  let x=r(-44,44),z=warp(x,zT(-1))-GZ,h=r(.072,.305),t=r(0,1),y=3.012-2.539*t
  if(abs(x)>32&&rand()<.56)continue
  if(t>.26&&t<.73)continue
  let zd=z+.56+.31*t
  for(let k=0;k<5;k++)add(g,'baliFrond',fern[(i+k)%6],x,y-.061,zd,h*1.51,h*1.08,h,'leaf',[0,k*-1.73+x,t>.73?.9:-.427,'YXZ'])
 }
 for(let i=0;i<225;i++){
  let x=r(187,217),z=r(2584,3002)
  if(abs(z-VZ)<4)continue
  let y=height(x,z)
  if(i%11===0)palm(p,x,y,z,r(7.11,12.32),false)
  else add(p,'baliCrown',pick(djungle),x,y+1.26,z,r(3.08,4.4),r(2.93,6.3),r(2.91,5.29),'leaf',[0,z,.05])
 }
 for(let i=0;i<27;i++){
  let x=r(-283,159),z=r(2051,2448),y=height(x,z)+r(3,16);
  dot(p,0xf0dfc1,x,y,z,r(19,71),r(1.2,4.6),r(6,18),mist)
 }
}
// Registered locations and the film path. Relative to 164 seconds.
const G=(x,y,z)=>[x,GY+y,GZ+z],townPoint=(x,y,z)=>[VX+x,VY+y,VZ+z];
register(10,{height,ground:false,seaColor:0x15545c,
 build(p){foliageGeos();landscape(p);sawah(p);forest(p);temple(p);subak(p);kampung(p);macro(p);jukung(p);footpaths(p)},
 views:{
 match:[[-23,67,2910],[-6,82,2679],46,169.4],
 street:[townPoint(-2.153,1.65,-7.692),townPoint(.82,1.629,-.243),51,167],
 inside:[townPoint(-13.239,1.56,11.07),townPoint(-14.091,1.336,9.3),49,167],
 macro:[G(-5.077,1.368,-1.528),G(-5.2,1.206,-1.706),26,168.1],
 action:[G(.939,1.628,1.74),G(-.286,1.031,-.612),46,166.89],
 back:[[18,95,2660],[26,53,2844],47,168],
 meru:[[3,68,2888],[11,76,2660],47,169.4],
 broad:[[-27,67,2917],[-9,82,2681],46,169.4],
 lotus:[[-11,61.3,2872],[1.6,74,2674],46,169.4],
 valley:[[-78,166,3092],[0,39,2590],48,169.4],
 cove:[[-310,2.24,coast(-305)+27],[-302,1.85,coast(-305)+9],44,168],
 gate:[[42.69,60.54,2793],[40.7,63,2775],46,168],
 ducks:[G(2.4,.67,6.34),G(.29,.23,4.14),39,168]
 },
 interact:'Roll the bamboo screen',
 keys:[
 [.97,[32,102,3012],[0,79,2760],53],
 [1.53,G(5,4.2,12),G(-.23,1.09,-.66),47],
 [1.99,G(1.19,1.88,2.71),G(-.24,1.15,-.62),43],
 [2.54,G(.839,1.637,1.894),G(-.27,1.046,-.64),44],
 [3.11,G(.409,1.114,1.452),G(-.01,.582,-.294),43],
 [3.55,G(.252,.78,2.495),G(-.02,.242,.872),45],
 [4.04,G(.431,.918,6.123),G(.14,.33,3.91),43],
 [4.55,G(.144,1.193,8.091),G(-.25,.48,4.39),45],
 [5.08,G(-1.53,5.81,19),G(1.5,8,-33),48],
 [5.65,[-23,67,2910],[-6,82,2679],46],
 [6.17,[-29,139,3066],[-1,126,2580],49],
 [6.65,[-41,203,3218],[-8,126,2560],52]
 ]})
// A deep hip roof has a visible underside, a rolled eave, a low concave
// section and a ridge tile. Dark ijuk and pitched clay share the same framing.
function roofGeometry(){
 for(let mode of ['baliHip','baliMeru']){
  let g=sheet(),meru=mode==='baliMeru',pitch=meru?.03:.36;
  for(let side=0;side<4;side++){
   let prev
   for(let [q,y,col] of [[.03,-.135,.39],[.973,-.135,.47],[1,.045,.86],[.96,.137,1],[.46,.532,1.03],[.01,1,1.21]]){
    let u=q*(1-pitch)+pitch,w=q,a=side===0?[[u,w],[-u,w]]:side===1?[[-u,w],[-u,-w]]:side===2?[[-u,-w],[u,-w]]:[[u,-w],[u,w]],
    row=a.map(([x,z])=>g.point(x*.5,y,z*.5,C(0xffffff,col)));
    g.join(prev,row);prev=row
   }
  }
  geos[mode]=g.geom()
 }
}
function roof(p,x,y,z,w,h,d,c,meru=false,fine=false){
 add(p,meru?'baliMeru':'baliHip',c,x,y,z,w,h,d,meru?'wood':'tile')
 if(!meru)box(p,C(c,1.22),x,y+h+.024,z,w*.395,.124,.19,'tile')
 if(fine){
  for(let i of [-1,1])for(let j of [-1,1]){
   let x0=x+i*(meru?.015:.18)*w;
   path(p,C(c,1.44),[[x+i*w*.495,y+.07,z+j*d*.495],[mix(x0,x+i*w*.5,.47),y+h*.527,z+j*d*.237],[x0,y+h,z]],meru?.047:.079,'tile')
   if(meru)continue
   path(p,C(c,1.21),[[x0-i*.1,y+h,z],[x0+i*.17,y+h+.16,z],[x0+i*.24,y+h+.34,z]],.075,'tile')
  }
  if(meru)for(let i=0;i<120;i++){
   let j=i%4,u=r(-.5,.5),s=j<2?(j-.5)*2:2*(j-2.5);
   rod(p,C(c,r(.54,1.45)),[x+w*(j<2?u:s*.491),y+.075,z+d*(j<2?s*.491:u)],[x+w*(j<2?u:s*.498),y-r(.093,.206),z+d*(j<2?s*.498:u)],.019,'wood')
  }
 }
}
function meru(p,x,y,z,n){
 let h=0;
 for(let [w,l,c] of [[5.45,.29,stonework],[5,.24,0x211e1d],[4.68,1.02,0x4f5045],[4.92,.19,0x736653],[4.52,.16,night],[4.33,.28,0x665749]]){
  box(p,c,x,y+h+l/2,z,w,l,w,'brick');h+=l
 }
 for(let a of [-1,1])for(let b of [-1,1]){
  box(p,teak,x+1.65*a,y+h+1.4,z+1.65*b,.23,2.8,.23,'wood')
  for(let o of [.19,1.9,2.2])box(p,honey,x+1.65*a,y+h+o,z+1.65*b,.28,.142,.28,'wood')
 }
 box(p,0x3a1a16,x,y+h+1.18,z,2.71,2.36,2.71,'wood')
 for(let k of [-1,1]){
  box(p,0x913424,x+k*.423,y+h+1.02,z+1.373,.792,1.93,.08,'wood')
  for(let i=0;i<7;i++)box(p,honey,x+k*.423,y+h+.27+i*.244,z+1.426,.64,.044,.04,'wood')
 }
 h+=2.48
 for(let i=0;i<n;i++){
  let w=(n>7?7.81:6.4)*(1-.677*i/n),d=i===n-1?2:1.45-.42*i/n;
  box(p,ebony,x,y+h-.18,z,.61*w,.32,w*.61,'wood')
  box(p,0x614328,x,y+h+.47,z,w*.41,1.52,w*.41,'wood')
  roof(p,x,y+h,z,w,d,w,0x211f1c,true,true)
  h+=d+.29
 }
 rod(p,ebony,[x,y+h-.7,z],[x,y+h+1.13,z],.097,'wood')
 for(let i=0;i<5;i++)dot(p,i%2?ebony:0x9e7338,x,y+h-.23+i*.226,z,.276-.042*i,.172,.276-.042*i,'iron')
}
function split(p,x,y,z,s,face=1){
 for(let k of [-1,1]){
  let oy=0
  for(let [w,h,c] of [[3.8,.45,0x5b5448],[3.45,.51,0x453f36],[3.66,.28,0x746451],[3.43,.27,basalt],[3.22,2.51,0x554b3b],[3.52,.26,0x77715e],[3.18,.35,0x413a32],[3.4,.23,0x6b5f55],[2.895,.76,0x57473a],[3.08,.23,0x342e25],[2.56,.85,0x494638],[2.74,.19,0x655e4b],[2.14,.76,0x444039],[2.29,.17,0x716256],[1.77,.72,0x433d38],[1.93,.18,0x746654],[1.26,.56,0x373730],[1.4,.17,0x5d5545],[.87,.61,0x403933],[.54,.54,0x625241],[.32,.45,0x42392e]]){
   let a=x+k*s*(1.38+w*.5),d=.89*w*s;
   box(p,c,a,y+s*(oy+h*.5),z,w*s,h*s,d,'brick')
   if(h>.5)for(let b of [-1,1]){
    box(p,C(c,.82),a,y+s*(oy+h*.5),z+d*.498*b,w*s*.74,h*s*.85,.2*s,'brick')
    for(let i=0;i<5;i++)rock(p,C(c,1.31),a+(i-2)*.12*w*s,y+s*(oy+h*.5),z+b*(d*.51+.1*s),w*.079*s,min(w,h)*s*.37,.155*s,'brick')
   }
   if(w>1.2&&h<.32)for(let b of [-1,1])for(let i=0;i<3;i++)rock(p,c,x+s*k*(1.38+w-.16+.11*i),y+s*(oy+.17*i),z+b*(d*.42+.04*i),.19*s,.26*s,.156*s,'brick')
   oy+=h
  }
 }
}
function penjor(p,x,y,z,side=1,zoom=1){
 let len=r(6.2,8.1)*zoom,w=r(2.31,3.34)*zoom,pt=t=>[x+side*w*pow(t,3.22),y+len*(1.55*t-.65*pow(t,5)),z+.42*t*t],u=pt(1);
 let c=pick([0xc78b3b,0xae7533,0xd89534])
 path(p,c,line(0,1,17,pt),.043,'wood')
 for(let i=0;i<19;i++){
  let [a,b,d]=pt(.47+i*.029),col=i%3?0xf7c437:ivory;
  rod(p,col,[a,b,d],[a+.18*side,b-r(.32,.79),d+.104*sin(i)],.021,'cloth')
  dot(p,col,a,b,d,.087,.072,.089,'cloth')
 }
 rod(p,c,u,[u[0],u[1]-1.75,u[2]],.011)
 for(let i=0;i<4;i++){
  let h=u[1]-1.3-i*.195;
  add(p,'roof',i%2?honey:ivory,u[0],h,u[2],.34-.051*i,.31,.34-.051*i,'cloth')
 }
 for(let i=0;i<16;i++)rod(p,i%2?honey:ivory,[u[0],u[1]-1.92,u[2]],[u[0]+.111*cos(i),u[1]-r(2.31,2.64),u[2]+.11*sin(i)],.014,'cloth')
 box(p,0xb67d41,x,y+1.72,z,.45,.19,.31,'wood')
}
function temple(p){
 roofGeometry()
 let q=group(p,TX,TY,TZ)
 box(q,0x464133,0,-6.36,0,41,12.53,57,'brick')
 box(q,0x6f7243,0,-.107,0,40.8,.214,56.7,'terrain')
 for(let i=0;i<3;i++)box(q,[0x443c2d,0x755d4c,0x322f2a][i],0,-.45-i*.62,0,41.34,.191,57.3,'brick')
 for(let k of [-1,1]){
  for(let [h,d,t] of [[1,.42,.64],[.19,.61,1.21],[.12,.66,1.39]]){
   box(q,stonework,k*20,t,0,d,h,56,'brick')
   for(let b of [-1,1])box(q,0x5f5143,k*12,t,28*b,16,h,d,'brick')
  }
  for(let i=0;i<17;i++){
   let z=-27+i*3.38;
   box(q,0x635248,k*20,.73,z,.75,1.45,.68,'brick')
   add(q,'roof',basalt,k*20,1.69,z,.63,.56,.65,'tile')
   if(i%4===0)palm(q,k*19,-.02,z,r(8,15))
   add(q,'baliBroad',pick(fern),k*19,1.03,z,1.32,1.65,1.91,'leaf')
  }
  for(let i=0;i<56;i++)box(q,0x9c9179,k*.76,.03,-25+i*.928,1.48,.071,.901,'stone')
  penjor(q,k*5.6,0,23,-k,1.25)
  for(let i=0;i<7;i++)person(q,k*r(.72,2.7),.08,r(3,15),r(.9,1.01),i%3?ivory:honey,skin,PI,{style:'skirt',pants:pick([ivory,coral,ebony])})
 }
 split(q,0,0,19,1.09)
 meru(q,-11,0,-7,11);meru(q,9,0,-15,9);meru(q,11,0,3,5);meru(q,-12,0,10,3)
 for(let j=0;j<38;j++){
  box(q,0x7a6b54,0,-.134-j*.24,28.2+j*.38,4.32,.251,.39,'brick')
  for(let k of [-1,1])box(q,0x514439,k*2.3,-.59-j*.24,28.2+j*.38,.49,2.35,.421,'brick')
 }
 for(let i=0;i<8;i++)dot(q,0xc1d2ba,r(-7,7),r(.24,.98),r(-9,12),r(3.7,6.31),r(.61,1.47),3.47,mist)
 // Houses trace the hillside instead of ending the paddies on a straight line.
 for(let j=0;j<2;j++)for(let i=0;i<92;i++){
  let x=r(-427,174),n=pick([-46,-43,-40,-36,-29]),z=warp(x,zT(n)),y=height(x,z+2);
  if(j===0){add(p,'baliBroad',pick(djungle),x,y+3,z,r(5,14),r(5,11),r(4,12),'leaf');continue}
  box(p,pick([0xb68657,0xd5b793,0x915737]),x,y+1.32,z,8.5,4.6,6.41,'brick')
  roof(p,x,y+3.73,z,10.4,2.95,7.99,pick(roofTiles))
 }
 for(let i=0;i<900;i++){
  let x=i%3===0?r(-502,213):i%3===1?r(-496,-433):r(219,337),z=i%3===0?r(1940,2170):r(2100,3180);
  if(village(x,z)<4)continue
  let y=height(x,z)
  add(p,'baliBroad',pick(djungle),x,y+3.05,z,r(3,10),r(3,8),r(5,13),'leaf')
 }
}
// Palm fibre hat, rolled sleeves, heel and feet fitted to the bund.
// Limbs run between animated contact points in parent space, all poses seekable.
function reach(p,c,w,type='base',radius=.9){
 let q=group(p)
 egg(q,c,0,0,0,w,.57,w*radius,type)
 return (a,b)=>{let u=V(...a),v=V(...b);q.position.copy(u).lerp(v,.5);q.scale.y=max(.001,u.distanceTo(v));q.quaternion.setFromUnitVectors(Y,v.sub(u).normalize())}
}
function visage(p,hair,complexion,female){
 let g=group(p)
 egg(g,complexion,0,-.017,.011,.109,.131,.115)
 egg(g,complexion,0,-.072,.025,.091,.091,.092)
 egg(g,hair,0,.034,-.033,.122,.129,.125)
 if(female){
  egg(g,hair,0,.085,-.131,.078,.075,.092)
  for(let i=0;i<8;i++)egg(g,i%2?honey:ivory,.103,.04+.028*sin(i),-.044+.028*cos(i),.012,.017,.017)
 }
 for(let k of [-1,1]){
  egg(g,complexion,.105*k,-.034,0,.018,.033,.023)
  egg(g,0xeacb9f,k*.044,-.028,.115,.023,.0065,.007)
  egg(g,ebony,k*.044,-.028,.121,.0085,.0085,.006)
  egg(g,ivory,k*.043,-.025,.126,.002,.002,.001)
  path(g,hair,[[k*.023,-.013,.123],[k*.045,-.007,.121],[k*.07,-.012,.105]],.005)
  path(g,0x6b3526,[[k*.021,-.024,.12],[k*.044,-.021,.122],[k*.068,-.026,.108]],.0028)
 }
 egg(g,C(complexion,1.06),0,-.046,.12,.014,.026,.018)
 dot(g,complexion,0,-.061,.126,.018,.012,.015)
 if(female)path(g,0x7e3a2e,[[-.031,-.084,.112],[0,-.09,.116],[.031,-.084,.112]],.0051);else egg(g,0x76392e,0,-.089,.116,.03,.006,.007)
 egg(g,0xb86648,0,-.095,.115,.024,.005,.006)
 return g
}
function topi(p){
 let g=group(p,0,.017,-.015);g.rotation.x=-.322
 let base=0xd09343;
 grid(g,64,11,(u,v)=>{
  let a=TAU*u,w=.014+v*.364;
  return[w*cos(a),.205-.208*v+.006*sin(3*a)*v,w*sin(a),C(base,.91+.10*sin(a*7)+.11*sin(u*74+98*v))]
 },base,'wood')
 for(let i=0;i<53;i++){
  let a=i*TAU/53;rod(g,i%3?0xf3c975:0x996126,[.036*cos(a),.198,.036*sin(a)],[.375*cos(a),.006*sin(3*a),.375*sin(a)],.0025,'wood')
 }
 for(let i of [1,4,8,11,13,13.3])path(g,i===13?0x6d381f:0xe8b86a,line(0,TAU,49,a=>[(.016+.0276*i)*cos(a),.206-.0158*i+.006*sin(3*a)*(i/13),(.016+.0276*i)*sin(a)]),i===13?.007:.0032,'wood')
 cyl(g,0x7b4328,0,.201,0,.032,.033,.032,'wood')
 for(let k of [-1,1])rod(g,0x4b332a,[k*.141,.027,-.04],[k*.024,-.224,.046],.004,'cloth')
}
function farmer(q,lift){
 let coat=0x256486,deep=0x182838,brown=0xac5f3a
 let body=group(q,-.835,1.014,-.66);body.rotation.y=1.47;
 for(let k of [-1,1]){
  let x=-.865+k*.065,z=-.666-k*.135;
  let knee=[-.551,.983,z-k*.064],foot=[x-.107,.79,z];
  egg(q,deep,(x+knee[0])*.5,.996,(z+knee[2])*.5,.244,.136,.122,'cloth')
  rod(q,brown,foot,knee,.075,'base','c');dot(q,brown,...knee,.089,.089,.088)
  egg(q,brown,foot[0]+.07,.768,foot[2],.15,.054,.077)
  egg(q,night,foot[0]+.074,.731,foot[2],.167,.013,.089)
  rod(q,ebony,[foot[0]+.07,.764,z-.068],[foot[0]+.147,.804,z+.064],.016)
 }
 let torso=group(body)
 egg(torso,coat,0,.228,0,.218,.313,.149,'cloth')
 egg(torso,coat,0,.415,0,.252,.121,.153,'cloth')
 cyl(torso,0x174266,0,.082,0,.22,.091,.157,'cloth')
 for(let i=0;i<5;i++)dot(torso,0xe8c7a3,0,.161+.067*i,.145,.008,.008,.009)
 for(let k of [-1,1]){
  rod(torso,0x1e4767,[k*.1,.511,.003],[k*.032,.381,.151],.026,'cloth','c')
  box(torso,C(coat,.85),k*.115,.312,.126,.091,.078,.021,'cloth')
 }
 cyl(torso,brown,0,.515,0,.081,.146,.082)
 let head=visage(torso,ebony,brown,false);head.position.set(0,.661,.043);topi(head)
 let upper=reach(q,coat,.088,'cloth'),lower=reach(q,brown,.06),grip=group(q);
 egg(grip,brown,-.018,.025,0,.063,.036,.051)
 for(let i=0;i<4;i++){
  let x=.018-.019*i;
  path(grip,C(brown,1.14),[[x,.04,.027],[x+.018,.025,.054],[x+.016,-.017,.05],[x+.012,-.031,.026]],.0105);
  egg(grip,brown,x+.018,.021,.05,.012,.016,.014)
 }
 rod(grip,brown,[-.066,.043,-.017],[-.011,-.012,-.047],.016)
 let far=reach(q,coat,.082,'cloth'),left=reach(q,brown,.057)
 animate(body,t=>{
  let u=lift(t),bend=.39-.23*u+.021*sin(t*4);
  torso.rotation.x=bend;head.rotation.x=.103+.17*u+.036*sin(2*t);head.rotation.y=-.37+.091*sin(t*2.4)
  let h=[-.168,1.165+u*.326,-.737],el=[-.457,1.131+.191*u,-.39],sh=[-.835+.438*sin(bend),1.014+.438*cos(bend),-.446];
  upper(sh,el);lower(el,h);grip.position.set(...h)
  far([sh[0],sh[1],-.859],[-.621,1.158,-1.078]);left([-.621,1.158,-1.078],[-.427,1.051,-.868])
 },140)
 egg(q,brown,-.429,1.04,-.855,.07,.042,.061)
}
function birdLine(q){
 for(let i=0;i<13;i++){
  let duck=group(q),plumage=pick([0xe1bf84,0xedddba,0x8c6344,0xfcf5dc,0xf4e6c6]),c=i===6||i===3?0x226052:plumage,
   body=group(duck),head=group(body,0,.125,.11),wings=[],feet=[],s=r(.79,1.12)
  duck.scale.setScalar(s)
  egg(body,plumage,0,.146,0,.093,.117,.192,'cloth',[-.41,0,0])
  egg(body,C(plumage,.68),0,.142,-.16,.041,.05,.129,'cloth',[.522,0,0])
  egg(head,c,0,.135,.017,.046,.146,.055,'cloth',[.15,0,0])
  egg(head,c,0,.267,.046,.067,.067,.084,'cloth')
  egg(head,0xe39429,0,.251,.141,.036,.016,.067)
  dot(head,0x402725,0,.251,.204,.021,.008,.009)
  for(let k of [-1,1]){
   dot(head,0x190f0b,k*.057,.279,.082,.011,.011,.011)
   dot(head,white,k*.065,.283,.086,.0032,.0032,.0032)
   let wing=group(body,k*.076,.193,.034),leg=group(duck,k*.037,.087,0);
   egg(wing,C(plumage,.73),0,-.022,-.059,.031,.065,.155,'cloth',[-.225,0,0])
   for(let m=0;m<7;m++)egg(wing,m%2?0x615148:0x433627,k*.015,-.056+m*.011,-.14+m*.011,.012,.009,.082,'cloth',[-.26,0,0])
   rod(leg,0xc97321,[0,0,0],[0,-.091,-.021],.011);dot(leg,0xec8720,0,-.095,.019,.028,.009,.047)
   for(let l=0;l<12;l++)egg(wing,C(plumage,(l%3===0)?.68:.89),k*.022,-.045+(l%4)*.012,.022-floor(l/4)*.049,.011,.025,.053,'cloth',[.13,0,0])
   wings.push(wing);feet.push(leg)
  }
  let wake=group(duck)
  add(wake,'t',0x849d82,0,0,0,.156,.241,.157,'glass',[PI*.5,0,0])
  for(let k of [-1,1])for(let i=0;i<6;i++)dot(wake,0x536e69,k*(.091+i*.02),0,-i*.064,.018,.006,.062,'glass',[0,-k*.32,.076])
  animate(duck,t=>{
   let u=t-168,step=t*15+i*2.1,theta=u*.086+(6-i)*.095,shy=ss(.056,.237,u-i*.032)*ss(1.18,.4,u-i*.032);
   duck.position.set(8.42*sin(theta),-.082+.009*abs(cos(step))+.022*shy,6.33-2.07*cos(theta)+i%3*.22)
   duck.rotation.y=atan2(8.42*cos(theta),2.07*sin(theta))+.087*sin(step*.39)
   wake.position.y=(.008-duck.position.y)/s;wake.scale.x=1+.156*sin(step)
   body.rotation.z=.087*sin(step);head.rotation.x=-.06+.218*sin(step*.44)+.28*pow(.5+.5*sin(t*2+i),15)-.26*shy
   head.rotation.y=.173*sin(step*.21)+shy*.33
   for(let j=0;j<2;j++){feet[j].rotation.x=(1-j*2)*.57*cos(step);wings[j].rotation.z=(j*2-1)*(.1+shy*(1.05+.61*sin(step*1.67)))}
  },140)
 }
}
function subak(p){
 let q=local(p,0,GY,GZ,227),metal=0x35332c,wood=0x965029,wetWood=0x633b23;
 // Silt and stones under the farmer, worn footboard on the dry side.
 box(q,0x705032,-.974,.563,-.738,1.076,.259,.832,'terrain')
 box(q,0x796044,-.974,.699,-.738,1.058,.043,.76,'wood')
 let clock10=t=>mod(t-166+6,18)-6, lift=t=>ss(.204,.869,clock10(t))*ss(9.65,8.2,clock10(t));
 for(let k of [-1,1]){
  for(let i=0;i<10;i++){
   let z=-1.46+i*.297,h=.789-.159*(z+1.48);
   box(q,pick([0x73624c,0x524635,0x645e46,0x594536]),k*.459,h*.5,z,.229,h,.303,'stone',[0,r(-.026,.026),r(-.026,.026)])
   for(let j=0;j<8;j++)rock(q,pick([0x6f7640,0x49601d,0x302822,0x776952]),k*r(.376,.536),h+r(-.017,.021),z+r(-.141,.141),r(.012,.061),r(.02,.052),r(.022,.054),'terrain')
  }
  for(let z of [-.852,-.63])box(q,wetWood,k*.358,.88,z,.122,1.187,.119,'wood',[0,0,k*.016])
  for(let y of [.714,1.252,1.312,1.374]){
   for(let dz of [-.83,-.655]){
    add(q,'t',0xcea76d,k*.357,y,dz,.091,.091,.091,'wood',[PI*.5,.05,0])
   }
  }
  for(let i=0;i<5;i++)rod(q,i===1?0xd3a66a:0xb2844d,[k*.461,1.266+i*.022,-.567],[k*.257,1.286+i*.021,-.566],.011,'wood')
  // Rice plants, sedge, root fibres and the wet toes of the bank.
  let sedge=sheet()
  for(let i=0;i<475;i++){
   let x=k*r(.38,6.2),z=r(.42,1.25),y=.642-max(z-.51,0)*.79;
   if(x<1.45&&x>-.87&&z<.74)continue
   for(let j=0;j<7;j++){
    let a=r(0,6.3),h=r(.052,.313),c=pick(fern),dx=cos(a)*h*.74,dz=sin(a)*h*.68;
    let b=sedge.point(x-.01,y-.07,z,C(c,.47)),d=sedge.point(x+.01,y-.07,z,C(c,.66)),e=sedge.point(x+dx*.41-.008,y+h*.71,z+dz*.34,c),f=sedge.point(x+dx*.41+.008,y+h*.71,z+dz*.34,c)
    sedge.quad(b,d,e,f);sedge.tri(e,f,sedge.point(x+dx,y+h*.86,z+dz,C(c,1.23)))
   }
  }
  sedge.finish(q,'leaf')
 }
 let channelHeight=z=>.355-(z+.77)*.124;
 for(let i=0;i<13;i++){
  let z=-1.53+.202*i;
  box(q,i<6?wetWood:0x966b43,0,channelHeight(z)-.041,z,.756,.082,.21,'wood',[.123,0,0])
 }
 box(q,0x693618,0,.375,-.646,.697,.075,.123,'wood')
 box(q,0x9b7442,0,.403,-.602,.719,.075,.088,'wood')
 box(q,0x4b321f,-.006,.35,-1.07,.701,.211,.916,'wood')
 box(q,0x467575,0,.456,-1.21,.656,.104,.888,'pool')
 let gate=group(q,0,0,-.735);
 for(let i=0;i<5;i++)box(gate,i===0?0x472719:i===1?wetWood:wood,0,.427+i*.124,0,.667,.122,.073,'wood')
 for(let k of [-1,1]){
  box(gate,0xbc773e,k*.221,.802,.053,.072,.725,.052,'wood')
  for(let i=0;i<3;i++)rod(gate,metal,[k*.224,.539+i*.251,.071],[k*.224,.539+i*.251,.09],.018,'iron','c')
 }
 rod(gate,0xaf7040,[-.29,1.165,0],[.29,1.165,0],.034,'wood','c')
 let waterhead=group(q,0,.415,-.663)
 box(waterhead,0x437883,0,.018,.063,.576,.119,.113,'water')
 let apron=group(q),flow=grid(apron,17,42,(u,v)=>[u,0,v],0x68aabc,'pool'),wetting=grid(apron,8,35,(u,v)=>[u,0,v],0x453425,'wet'),torrent=grid(apron,17,42,(u,v)=>[u,0,v,(u<.1||u>.9||v>.872)?0x90d3cd:0x388186],'wet')
 flow.renderOrder=4
 // Fine streaming filaments over the moving wet bed. A standing crest below the
 // notch, carried bubbles and the aerated fall each have their own phase.
 torrent.material=new T.ShaderMaterial({uniforms:{tm:uniforms.tm,seedTex:uniforms.seedTex},side:T.DoubleSide,
  vertexShader:`varying vec3 pt,nr,view;void main(){
   pt=position;nr=normalize(normalMatrix*normal);vec4 a=modelViewMatrix*vec4(position,1.);
   view=normalize(-a.xyz);gl_Position=projectionMatrix*a;
  }`,fragmentShader:`uniform sampler2D seedTex;uniform float tm;
   varying vec3 pt,nr,view;
   float value(vec2 p){return texture2D(seedTex,p/512.).r;}
   void main(){
    float x=pt.x,z=pt.z,u=z-tm*1.54;
    vec2 a=vec2(51.*x+1.23*sin(11.*u+9.*x),7.*u);
    float cell=value(a),m=value(a*vec2(2.67,1.31)+cell*.7);
    float v=value(a*.53+.6*m+vec2(1.,tm*.78));
    float grain=value(vec2(290.*x,221.*u)+cell*1.5);
    float foam=smoothstep(.53,.88,m*.39+cell*.14+v*.21+grain*.36);
    float edge=smoothstep(.207,.32,abs(x)+v*.027);
    float turn=smoothstep(.971,1.53,z);
    float light=.82+.22*dot(normalize(nr),normalize(view))+.17*grain;
    vec3 body=mix(vec3(.068,.102,.082),vec3(.136,.248,.237),.19+.81*(.68*cell+.35*v));
    vec3 sky=vec3(.277,.39,.42);
    vec3 c=mix(body,sky,clamp(.12+.34*m+.29*(1.-abs(dot(nr,view)))+.35*turn,0.,1.));
    float glint=smoothstep(.83,.969,m*.5+grain*.36+cell*.31);
    float bubbles=clamp(foam*(.34+.86*edge+1.4*turn+.37*(1.-smoothstep(-.503,-.044,z)))+.51*glint,0.,.96);
    gl_FragColor=vec4(light*mix(c,vec3(.91,.94,.86),bubbles),1.);
   }`})
 animate(gate,t=>{
  let a=clock10(t),f=lift(t),rise=ss(.267,.71,a)*ss(10.46,9.13,a),front=ss(.508,1.68,a),drain=ss(9.25,10.52,a)
  gate.position.y=.326*f;waterhead.scale.y=max(.04,rise);waterhead.visible=rise>.05
  apron.visible=front>0&&drain<.996
  if(!apron.visible)return
  for(let [m,n,o,wet] of [[flow,17,42,false],[wetting,8,35,true],[torrent,17,42,false]]){
   let g=m.geometry.attributes.position;
   for(let j=0;j<=o;j++)for(let i=0;i<=n;i++){
    let u=i/n-.5,v=j/o,l=cl(mix(drain,front,v)+(wet?.052:0)+v*v*(.021*sin(19*u+3*t)-u*u*.317+.012*sin(u*48+t))*ss(.994,.825,front)),z=mix(-.869,wet?1.06:1.431,l),w=(wet?.727:.63)+.03*sin(41*l+u*11-t*13)+.019*sin(t*31+89*l),
    y=channelHeight(z)+(wet?.007:.087)+.061*ss(-.178,-.56,z)-.196*sq(max(0,z-1.009)/.42);
    if(!wet)y+=.006*sin(30*l-21*t+u*8)+.008*sin(50*l-7*t-11*u)+.005*sin(98*l-53*t+22*u)-.044*ss(.39,.5,abs(u))-.079*ss(.88,1,v)*ss(.995,.876,front)
    if(m===torrent)y-=.015
    g.setXYZ(j*(n+1)+i,w*u,y,z)
   }
   g.needsUpdate=true;m.geometry.computeVertexNormals()
  }
 },245)
 for(let i=0;i<7;i++){
  let ring=group(q,0,.014,1.406)
  add(ring,'t',i%2?0x4e9396:0x709d8c,0,0,0,1,1,.112,'glass',[PI*.5,0,0])
  animate(ring,t=>{
   let a=clock10(t),f=mod((a-1.616)*.51+i/7,1)
   ring.visible=a>1.62&&a<11&&f<(a-1.62)*.51&&f>.008
   ring.scale.set(f*2.48+.01,.29*(1-f)+.006,f*2.39+.01)
  },125)
 }
 let splashes=group(q)
 for(let i=0;i<67;i++){
  let x=r(-.342,.342),s=r(.008,.031),z=r(1.384,1.666);
  dot(splashes,i%5?0xb9e2dd:white,x,r(.008,.066),z,s*1.43,s,s,'foam')
 }
 animate(splashes,t=>{let a=clock10(t);splashes.visible=a>1.447&&a<10.49;splashes.scale.y=.99+.55*sin(36*t)},86)
 farmer(q,lift);birdLine(q)
}
// Village spine runs through a succession of roofed gateways. The open yard between
// sleeping rooms, kitchen and bale remains usable. Except for the thresholds, all
// house locations are in village coordinates, with the road along z.
function frangipani(q,x,y,z,s,fine=false){
 let crown=pick([0x41591b,0x366520,0x335020,0x264c1f])
 for(let i=0;i<5;i++){
  let a=i*2.4,w=cos(a)*s*.58,d=sin(a)*s*.62;
  path(q,0x6e5643,[[x,y,z],[x+w*.18,y+s*.92,z+d*.16],[x+w,y+s*1.52,z+d]],s*.06,'wood')
  add(q,'baliBroad',crown,x+w,y+s*1.54,z+d,s*.713,s*.631,s*.764,'leaf',[0,a,0])
  if(fine)for(let j=0;j<42;j++){
   let t=r(0,TAU),b=r(.12,1.62),v=x+w+s*cos(t)*.68*sin(b),l=y+s*(1.65+.48*cos(b)),u=z+d+s*sin(t)*.67*sin(b);
   dot(q,pick(fern),v,l,u,.178,.046,.088,'leaf',[.22,-t,.48])
   if(j%4===0)for(let k=0;k<5;k++)dot(q,k===1?honey:ivory,v+.034*cos(k*1.256),l+.037,u+.034*sin(k*1.256),.034,.017,.028)
  }
 }
}
function canang(q,x,y,z,s=1){
 box(q,0xa9be50,x,y+.014*s,z,.174*s,.026*s,.162*s,'leaf')
 for(let k of [-1,1]){
  box(q,0x8f9f3f,x+k*s*.085,y+.03*s,z,.009*s,.05*s,.17*s,'leaf')
  box(q,0xafbd52,x,y+.03*s,z+k*s*.087,.175*s,.05*s,.009*s,'leaf')
 }
 for(let i=0;i<31;i++)dot(q,pick([0xffb900,0xffe79a,0xc32f53,0xfaa228,0xffffff]),x+r(-.063,.063)*s,y+.054*s+r(0,.031)*s,z+r(-.059,.059)*s,.024*s,.013*s,.014*s,'cloth',[0,i,.27])
 rod(q,0x50382f,[x,y+.03,z],[x+s*.101,y+s*.212,z],.0016*s)
}
function leafBasket(q,x,y,z,s=1,full=true){
 let g=group(q,x,y,z);g.scale.setScalar(s)
 for(let j=0;j<9;j++){
  let b=j*.013,d=.132+b*.35;
  for(let h of [-1,1]){
   box(g,j%2?0xd9b44e:0xe6cc79,h*d,b,0,.005,.0122,2*d,'wood',[0,0,-h*.31])
   box(g,j%2?0xb88a38:0xdab455,0,b,h*d,2*d,.0122,.005,'wood',[h*.31,0,0])
   box(g,j%2?0x9da83e:0xc9bf4d,h*.014*j,.001,-.002,.013,.006,.26,'wood')
   for(let i=-7;i<=7;i+=2){
    let o=h*(d+.0045*(j%2?1:-1));
    box(g,0xeee396,o,b,i*.016,.004,.014,.012,'wood')
    box(g,0xe6cc79,i*.016,b,o,.012,.014,.004,'wood')
   }
  }
 }
 if(full)egg(g,0x958133,0,.089,0,.148,.069,.143,'leaf')
 if(full)for(let i=0;i<44;i++){
  let a=r(0,TAU),w=r(.007,.131)
  dot(g,pick([honey,0xf77813,ivory,0xb72741]),w*cos(a),.139-.34*w+r(0,.04),w*sin(a),.031,.026,.027,'leaf')
 }
}
function atelier(p){
 let q=local(p,VX-14,VY,VZ+9,118)
 // Stone plinth, feet capped in gilt wood, mortised inner posts and open rafters.
 box(q,0x706152,0,.23,0,7.45,.46,6.37,'brick')
 box(q,0x93623b,0,.489,0,7.61,.108,6.59,'wood')
 for(let j=0;j<28;j++)box(q,C(0xa66433,r(.61,1.15)),0,.558,-3.19+.23*j,7.46,.051,.227,'wood')
 for(let k of [-1,1]){
  for(let i of [-3.24,0,3.24]){
   if(k===1&&i===0)continue
   for(let [w,t,h,c] of [[.47,.35,.74,0x463b34],[.37,.15,.949,0x86502e],[.226,2.51,2.11,teak],[.36,.25,3.15,0x9a4925],[.435,.177,3.39,honey]])
    box(q,c,i,h,k*2.831,w,t,w,'wood')
   for(let j=0;j<9;j++)box(q,j%2?0x7f2d1c:0xd59d35,i,1.024+.046*j,k*2.831,.257,.019,.257,'wood')
   for(let a of [-1,1])rod(q,teak,[i,2.977,k*2.831],[i+a*.62,3.5,k*2.83],.083,'wood')
  }
  box(q,teak,0,3.48,k*2.831,7.48,.22,.232,'wood')
  box(q,teak,k*3.24,3.47,0,.212,.22,6.62,'wood')
  for(let i=0;i<19;i++)rod(q,0x67412e,[i*.39-3.51,3.58,k*2.88],[(i*.39-3.51)*.38,5.12,0],.05,'wood')
 }
 roof(q,0,3.76,0,8.68,1.69,7.79,0x7e4228,false,true)
 for(let i=0;i<3;i++)box(q,stonework,0,.085+i*.166,3.88-i*.28,2.56,.19,.29,'brick')
 box(q,0xc29663,3.21,1.93,0,.145,2.66,5.57,'wood')
 box(q,0x9d4929,0,.876,-2.865,6.47,.592,.176,'brick')
 box(q,0x992b1f,0,1.219,-2.86,6.47,.088,.248,'wood')
 for(let j=0;j<23;j++){
  box(q,0xd2af67,3.112,1.58+j*.063,-.56,.069,.052,3.94,'wood')
  if(j%2===0)box(q,0x8b4a2b,3.07,2.26,-2.55+j*.188,.044,1.42,.071,'wood')
 }
 let screen=group(q,-1.57,3.339,-2.75)
 for(let i=0;i<46;i++){
  rod(screen,i%4?0xc39652:0xd6b873,[-1.459,-i*.0433,0],[1.459,-i*.0433,0],.0213,'wood','c')
 }
 for(let k of [-1,1])rod(screen,0x52422a,[k*1.11,0,.036],[k*1.11,-1.986,.032],.008,'wood')
 let handle=group(q,-1.57,1.344,-2.75)
 rod(handle,0x98612f,[-1.49,0,0],[1.49,0,0],.065,'wood','c')
 rod(handle,0xb36b32,[-1.24,.02,0],[-1.24,-.53,.11],.012)
 egg(handle,honey,-1.24,-.57,.111,.046,.064,.046,'wood')
 animate(screen,t=>{
  let elapsed=t-operatedAt[10],s=ss(0,.835,elapsed),a=operated[10]?s:1-s;
  screen.scale.y=1-.93*a;handle.position.y=3.339-1.995*screen.scale.y;handle.rotation.x=.071*sin(t*2.11)
 },165)
 // Room contents. A spool, palm ribbons, a ceramic water jar, flowers and baskets.
 box(q,0x884022,1.88,.856,-2.17,2.25,.38,.81,'wood')
 for(let i=0;i<4;i++)leafBasket(q,.983+i*.555,1.058,-2.14,1.26,i!==2)
 for(let i=0;i<3;i++){
  let x=2.42-i*.14;
  egg(q,i%2?0x664029:0x365e58,x,.899,-1.04+.63*i,.246,.388,.244,'wet')
  cyl(q,0x826340,x,1.216,-1.04+.63*i,.154,.106,.154,'wood')
  for(let a=0;a<11;a++)path(q,pick([0xd4bc4c,0xf6d972,0x7d9823]),[[x,1.26,-1.05+.63*i],[x+r(-.24,.24),1.52,-1.02+.63*i],[x+r(-.46,.46),r(1.84,2.51),-1.08+.63*i+r(-.297,.294)]],.016,'leaf')
 }
 for(let i=0;i<5;i++){
  let x=1.21+i*.336;
  rod(q,0x874e2c,[x,3.44,-1.99],[x,2.78,-1.99],.009)
  add(q,'t',0xc69248,x,2.64,-1.99,.167,.167,.19,'wood')
  for(let j=0;j<9;j++)rod(q,j%2?0xd6b55f:0xc69444,[x+r(-.08,.08),2.52,-1.99],[x+r(-.136,.136),r(1.88,2.34),-1.957],.014,'wood')
 }
 let artisan=group(q,0,.605,0),body=group(artisan)
 egg(body,0x70331f,0,.168,.06,.382,.152,.338,'cloth')
 for(let k of [-1,1]){
  egg(body,0x572d2c,k*.258,.132,.203,.179,.118,.286,'cloth',[0,k*.74,0])
  for(let i=0;i<6;i++)dot(body,i%2?honey:0x99402d,k*(.16+.032*i),.215,.34,.026,.022,.026,'cloth')
 }
 egg(body,0xbc2637,0,.394,0,.196,.31,.137,'cloth')
 cyl(body,0xf39521,0,.289,0,.202,.104,.149,'cloth')
 for(let k of [-1,1]){
  path(body,0xfdbf50,[[k*.094,.609,.074],[k*.055,.512,.121],[0,.441,.149]],.006,'cloth')
  for(let j=0;j<7;j++){
   let y=.467+.054*sin(j*.898),x=k*(.106+.015*cos(j*.898))
   dot(body,0xe3583f,x,y,.119,.009,.013,.012,'cloth')
  }
 }
 for(let j=0;j<5;j++)dot(body,honey,0,.42-.02*j,.148,.007,.007,.004,'iron')
 rod(body,skin,[0,.611,.008],[0,.716,.023],.079)
 let face=visage(body,0x211110,0xb26f47,true);face.position.set(0,.789,.041)
 for(let k of [-1,1]){
  egg(body,0xcee469,k*.119,.443,.11,.028,.017,.009,'cloth')
  dot(face,honey,k*.113,-.064,.013,.013,.029,.012,'iron')
 }
 box(q,0x82482a,0,.881,.612,2.66,.094,.648,'wood')
 for(let i of [-1,1])box(q,teak,i*1.174,.726,.612,.106,.271,.511,'wood')
 leafBasket(q,0,.936,.517,1.16,false);leafBasket(q,-.719,.936,.5,1.37,true)
 canang(q,.841,.934,.705,1.42)
 for(let i=0;i<19;i++){
  let x=r(.13,.416)
  box(q,pick([0xbac94e,0xe3cb63,0xeabf59]),x+.411,.943+.0035*i,.529+r(-.16,.16),r(.52,.921),.004,.036,'leaf',[0,.195*sin(i),0])
 }
 for(let k of [-1,1]){
  let sleeve=reach(artisan,0xc32438,.071,'cloth'),arm=reach(artisan,0xb26f47,.046),palm=group(artisan)
  egg(palm,0xac6744,0,0,0,.043,.027,.054)
  for(let i=0;i<4;i++)rod(palm,0xb26f47,[(i-1.5)*.017,0,.033],[(i-1.5)*.017,-.026,.081],.009)
  rod(palm,0xb26f47,[-k*.032,0,.012],[-k*.047,-.018,.052],.013)
  add(palm,'t',honey,0,-.001,-.025,.041,.026,.036,'iron')
  let strip=group(artisan)
  box(strip,k===1?0xadc644:0xdfc559,0,0,.066,.028,.004,.318,'leaf')
  animate(palm,t=>{
   let f=sin(t*3.17+k),g=cos(t*3.17+k),h=[k*(.128+.051*g),.512+.043*f,.41+.062*g],el=[k*.262,.4+.032*f,.174];
   sleeve([k*.159,.57,0],el);arm(el,h);
   palm.position.set(...h);palm.rotation.set(.16*f,-k*.416,0)
   strip.position.set(h[0],h[1]-.028,h[2]+.038);strip.rotation.set(.213+.112*f,-k*.48,.19)
   face.rotation.x=.377+.052*f;face.rotation.y=.079*g
  },85)
 }
 // Pots on the sunlit corner visible across the working pavilion.
 for(let j=0;j<4;j++){
  let x=-4.97+j*.83,z=-3.92-j*.21
  egg(q,j%2?0x92462d:0x714325,x,.336,z,.391,.509,.393,'wood')
  cyl(q,0xb25a31,x,.664,z,.335,.093,.335,'wood')
  for(let k=0;k<14;k++)add(q,'baliFrond',fern[k%6],x,.679,z,.867,1.036,.846,'leaf',[0,2.22*k+j,.085*k,'YXZ'])
 }
 // Loom stool and mat outside the maker's reach.
 for(let i=0;i<82;i++)box(q,i%11<2?0x743a22:0xb08449,-.42,.592,.35+i*.025,3.65,.009,.024,'wood')
 leafBasket(q,-1.44,.605,1.57,1.64,true)
 leafBasket(q,-1.83,.605,.34,1.36,false)
 cyl(q,0x94592f,1.64,.817,1.46,.237,.436,.237,'wood')
}
function kampung(p){
 let q=group(p,VX,VY,VZ),garden=local(q,0,0,0,359);
 box(q,0x8d7d52,0,-.24,0,60,.48,407,'terrain')
 box(q,0x494441,0,-.038,0,5.96,.112,408,'asphalt')
 for(let k of [-1,1]){
  box(q,0x494441,k*16,-.031,0,28,.094,5.91,'asphalt')
  for(let m of [-1,1]){
   box(q,0x48372b,k*3.14,.066,m*102.8,.37,.089,199,'stone')
   box(q,0x91846c,k*4.11,.112,m*102.8,1.66,.199,199,'stone')
   box(q,0x433f32,k*28,1.016,m*102.8,.431,2.02,199,'brick')
   for(let i=0;i<9;i++){
    let z=m*(14.09+22*i),fine=i<2,special=i===0&&k===-1&&m===1;
    for(let a of [-1,1]){
     let x=k*5.87;
     for(let [w,t,h,c] of [[.51,.513,.266,0x4c3a28],[.361,1.33,1.151,0xa54925],[.528,.136,1.875,0x6a452e],[.641,.143,2.02,0x665343]])
      box(q,c,x,h,z+a*6.374,w,t,9.33,'brick')
     box(q,0xb55e31,x,1.33,z+a*1.323,1.41,2.63,.81,'brick')
     for(let j=0;j<5;j++)box(q,j%2?0x56341e:0xd38943,x,2.42+.109*j,z+a*1.32,1.65+j*.062,.093,.96,'brick')
     if(fine){
      for(let n=0;n<8;n++)box(q,n%2?0xcc6b35:0x753c25,x-k*.689,.513+.22*n,z+a*1.31,.121,.151,.55,'brick')
      box(q,teak,k*5.62,1.44,z+a*.976,.51,2.41,.18,'wood')
      if(i===0)canang(q,k*4.611,.279,z+a*1.23,1.03)
     }
     for(let d of [2.01,4.83,8.3]){
      let h=r(.48,1.19);
      add(q,'baliBroad',pick(fern),k*4.972,h*.83,z+a*d,1.02,h*1.07,1.172,'leaf')
      if(fine)for(let b=0;b<38;b++)dot(garden,pick([0xc52048,0xff604c,honey,0xe4548d]),k*r(4.33,4.92),h*r(1.01,1.54),z+a*d+r(-.491,.491),.065,.081,.076,'leaf')
     }
    }
    roof(q,k*5.88,3.031,z,3.121,1.58,4.62,pick(roofTiles),false,fine)
    box(q,0x846b52,k*4.82,.216,z,1.52,.119,3.6,'stone')
    box(q,0x9a8c6e,k*8.62,.083,z,6.52,.17,2.21,'stone')
    for(let v of [-1,1]){
     box(q,0x945338,k*16.81,.825,z+v*10.92,22.31,1.65,.22,'brick')
     if(!(special&&v<0)){
      let a=k*14.12,d=z+v*6.064;
      box(q,pick([0xd59458,0xce9e72,0xbc6c41]),a,1.58,d,9.32,3.13,5.64,'brick')
      roof(q,a,3.11,d,10.52,2.83,7.36,pick(roofTiles),false,fine)
      for(let i of [-3,0,3]){
       box(q,teak,a+i,1.43,d-2.81*v,1.67,i?1.86:2.81,.19,'wood')
       box(q,i?0x416564:0xa9552d,a+i,1.43,d-2.932*v,1.45,i?1.62:2.54,.055,i?'glass':'wood')
       box(q,teak,a+i,1.43,d-2.98*v,.068,i?1.73:2.58,.081,'wood')
      }
     }
    }
    box(q,0x99603a,k*24,1.43,z,6.37,2.89,13.21,'brick')
    roof(q,k*24,2.94,z,8.22,2.76,14.76,pick(roofTiles))
    if(fine||i%2===0)penjor(garden,k*4.62,.18,z-2.67,-k,.98)
    if(fine)frangipani(garden,k*5.14,0,z+6.74,2.45,true)
    palm(q,k*r(7.1,7.57),.18,z-6.55,r(7,13),fine)
    if(!special)frangipani(q,k*15,.12,z,1.97)
    for(let h=0;h<2;h++)person(q,k*4,.231,z+r(-6,6),r(.84,1.01),pick([honey,ivory,coral,0x297085]),skin,r(0,6.28),{style:'skirt'})
   }
  }
 }
 for(let i=-5;i<=5;i++){
  let z=i*38+8
  rod(q,0x6b6961,[-3.381,0,z],[-3.381,7.56,z],.112,'stone','c')
  box(q,night,-3.38,7.021,z,1.25,.056,.078,'iron')
  if(i<5)for(let b=0;b<4;b++)path(q,night,line(0,1,9,u=>[-3.91+b*.349,7.17-.84*sin(u*PI)+b*.026,z+38*u]),.013,'iron')
 }
 festival(q)
 atelier(p)
}
function scooter(q,x,z,paint,moving){
 let bike=group(q,x,.043,z);
 for(let k of [-1,1]){
  let d=.593*k
  add(bike,'t',0x16191e,0,.295,d,.251,.251,.711,'base',[0,PI/2,0])
  rod(bike,0x60686c,[-.077,.295,d],[.077,.295,d],.114,'iron','c')
  for(let j=0;j<11;j++)rod(bike,steel,[0,.295,d],[0,.295+.228*sin(j*.571),d+.228*cos(j*.571)],.012,'iron')
  for(let h of [-1,1])rod(bike,night,[h*.081,.295,d],[h*.081,.723,k*.362],.037,'iron','c')
  egg(bike,paint,0,.562,d,.116,.051,.235,'iron')
  rod(bike,steel,[k*.28,1.036,.365],[k*.336,1.258,.494],.012,'iron')
  egg(bike,ebony,k*.338,1.274,.492,.088,.05,.023)
  egg(bike,steel,k*.338,1.274,.471,.076,.044,.012,'iron')
  dot(bike,0xe58318,k*.151,.693,-.749,.035,.026,.061,'lit')
 }
 egg(bike,paint,0,.581,-.326,.217,.211,.469,'iron')
 egg(bike,0x21191c,0,.785,-.264,.196,.083,.397)
 egg(bike,paint,0,.681,.395,.191,.362,.112,'iron',[-.09,0,0])
 box(bike,0x2a2926,0,.34,.049,.359,.116,.592)
 rod(bike,0x252526,[-.371,1.046,.327],[.371,1.046,.327],.033,'iron')
 egg(bike,paint,0,1.031,.401,.167,.126,.121,'iron')
 egg(bike,0xffedb2,0,1.051,.496,.113,.084,.062,'lit')
 egg(bike,0xfc3319,0,.665,-.773,.113,.057,.026,'lit')
 box(bike,0x1f2526,0,.537,-.857,.241,.126,.019,'iron',[-.227,0,0])
 for(let i=0;i<7;i++)box(bike,0xe6deca,(i-3)*.027,.555,-.874,.014,.031,.005)
 if(!moving){bike.rotation.y=-1.43;bike.rotation.z=.143;return}
 let rider=figure(bike,0,-.048,-.143,{skin:0x955534,shirt:0x2a5c64,hair:0x221416,pants:0x263045,longSleeves:true,scale:.967})
 egg(rider.head,0xffbd28,0,.051,.006,.158,.154,.172,'iron')
 egg(rider.head,0x211e1a,0,.009,.019,.172,.099,.173,'iron')
 egg(rider.head,0x60848b,0,-.007,.119,.156,.136,.103,'glass')
 for(let k of [-1,1]){
  rider.arm(k,[k*.263,1.172,.133],[k*.323,1.123,.499])
  rider.leg(k,[k*.196,.603,.339],[k*.19,.439,.291])
 }
 animate(bike,t=>{
  // Wait for the rear parasol to clear the front wheel.
  let a=mod(t-167+53,106)-53,f=1-ss(8,10.4,abs(a)),d=max(0,abs(a)-8.5),m=(d-1.94*(1-exp(-d*.516)))*4.41;
  bike.position.z=z+Math.sign(a)*m
  rider.leg(-1,[-.233,.562,.301],[-.327,.405-.37*f,.233-.13*f])
  rider.head.rotation.y=f*(.44*sin(t*.93)-.14)
 },335)
}
function gebogan(p){
 cyl(p,0xeead2b,0,.192,0,.215,.071,.212,'wood')
 cyl(p,0xc6791f,0,.25,0,.249,.051,.248,'iron')
 for(let i=0;i<4;i++){
  let n=10-i*2,radius=.166-i*.032
  for(let j=0;j<n;j++){
   let a=TAU*j/n+.43*i
   dot(p,[0xf99917,0x87a243,0xcf2924,0xeed445][i],cos(a)*radius,.312+i*.094,sin(a)*radius,.057,.058,.057)
  }
 }
 for(let i=0;i<18;i++){
  let a=TAU*i/18
  rod(p,i%2?ivory:honey,[.039*cos(a),.537,.039*sin(a)],[.23*cos(a),.741+.11*sin(i*2.03),.23*sin(a)],.012,'leaf')
  dot(p,i%3?honey:coral,.142*cos(a),.636,.142*sin(a),.042,.038,.043,'leaf')
 }
}
function festival(q){
 let f=local(q,0,0,0,191)
 for(let i=0;i<14;i++){
  let x=(3-floor(i/2))*1.29,z=i%2?.511:-.498,colour=pick([0xe7492b,0xe6bf42,0xf2ece2,0x8a3257,0x2d8281]),s=r(.881,.98),man=i%6===1,
   rig=figure(f,0,.016,z,{scale:s,yaw:PI*.5,skin:pick([0x9c5639,0xb36e4b,0x8b4227]),shirt:man?ivory:colour,hairStyle:man?'crop':'bun',hair:0x211312,pants:man?ivory:0x632535,longSleeves:!man})
  let sarong=group(rig.root)
  cyl(sarong,man?ivory:0x672938,0,.726,0,.221,.502,.209,'cloth')
  cyl(sarong,man?honey:0xed6929,0,.998,0,.208,.111,.173,'cloth')
  for(let j=0;j<7;j++)cyl(sarong,j%2?honey:man?0xc78131:0x272c3f,0,.371+.022*j,0,.238,.016,.225,'cloth')
  cyl(sarong,man?ivory:0x652c33,0,.462,0,.234,.233,.221,'cloth')
  for(let j=0;j<14;j++){
   let a=j*TAU/14
   for(let n=0;n<4;n++)box(sarong,n%2?0xe5af47:0xa96028,.217*sin(a),.566+n*.094,.207*cos(a),.041,.047,.021,'cloth',[0,a,.785,'YXZ'])
  }
  if(man){
   egg(rig.head,ivory,0,.081,0,.138,.097,.155,'cloth')
   egg(rig.head,ivory,.061,.117,.111,.049,.091,.04,'cloth',[0,0,-.67])
   rod(rig.root,palmwood,[.261,.464,.319],[.261,2.467,.319],.022,'wood','c')
   let c=i===1?honey:ivory
   cone(rig.root,c,.261,2.516,.319,.63,.343,.63,'cloth')
   dot(rig.root,0xbe701e,.261,2.74,.319,.042,.098,.042,'iron')
   for(let j=0;j<36;j++){
    let a=j*TAU/36,q=.613*cos(a)+.261,d=.613*sin(a)+.319
    rod(rig.root,j%2?honey:c,[q,2.355,d],[q,2.227,d],.013,'cloth')
   }
  }else gebogan(rig.head)
  animate(rig.root,t=>{
   let a=mod(t-167+x+22,44)-22;
   rig.root.position.x=a
   rig.walk(a/s)
   if(man)rig.arm(1,[.266,1.137,.119],[.263,1.318,.32])
   else if(i%3===0)rig.arm(1,[.377,1.582,.014],[.193,1.871,.038])
  },234)
 }
 scooter(f,.52,-4.345,0xc52d1a,true)
 for(let i of [-1,1])for(let j=0;j<5;j++)scooter(f,i*2.436,j*1.16+9.48,pick([0x2a6962,0x363839,ivory,0x993123]),false)
 for(let k of [-1,1])for(let i=0;i<2;i++){
  let z=(i?1:-1)*16.4
  for(let j=0;j<18;j++)box(f,j%3?0x555351:0x35302a,3.146*k,.138,z+.068*j,.291,.036,.039,'iron')
  for(let j=0;j<86;j++)dot(f,pick([0xd15126,0x9f8a33,0xecc544,0xb4291e]),k*r(1.76,3.29),.025,z+r(-10,6),.038,.007,.017,'leaf',[0,j,.16])
 }
 for(let k of [-1,1])for(let m of [-1,1]){
  let x=k*5.421,z=3.88*m
  for(let y of [.214,.724,1.472,1.75])box(f,y>1.5?0xb07033:0x784231,x,y,z,.89,.193,.853,'brick')
  box(f,0xa8562b,x,.97,z,.717,1.688,.71,'brick')
  roof(f,x,1.921,z,1.02,.764,1.01,0x433c32,true)
  for(let j=0;j<7;j++)box(f,j%2?ivory:0x302b25,x,.771+.069*j,z,.731,.068,.719,'cloth')
  for(let j=0;j<6;j++){
   let d=1.69+.84*j
   cyl(f,0x85462a,x+k*d,.235,m*3.031,.302,.456,.301,'wood')
   for(let n=0;n<10;n++)add(f,'baliFrond',pick(fern),x+k*d,.459,m*3.03,.883+.11*sin(d),1.11,.969,'leaf',[0,2.11*n+j*1.39,.139*n,'YXZ'])
  }
  canang(f,x-k*.62,.091,z,1.68)
 }
 for(let i=0;i<9;i++)add(f,'baliBroad',pick(fern),r(-7,7),r(3,7),190+r(-2,2),5.9,7.3,6.9,'leaf')
}
// A rain bead tracks the trough of a large blade, loads the tip and is released.
// Radius cubed is conserved at coalescence. The ribs and smaller beads follow the same bend.
const leafBase=[-5.2,1.18,-2.36],bladeCoord=(v,y,t)=>[v,y+.181*sin(t*PI)-.21*t+abs(v)*.276+.0075*(1-cos(v*49))*sin(t*6),t];
function macro(p){
 let patch=local(p,...G(...leafBase),50),q=group(patch)
 rod(patch,0x508833,[.12,-.73,-.26],[0,.011,.026],.031,'leaf','c')
 for(let i=0;i<28;i++){
  let a=i*2.4,s=r(.37,1.02)
  add(patch,'baliFrond',pick(fern),.07,-.48,-.18,s,s*.97,s*1.24,'leaf',[0,a,r(-.08,1.1),'YXZ'])
 }
 let breadth=t=>.266*pow(max(0,sin(PI*t)),.75)*(.92+.078*sin(t*17));
 for(let side of [-1,1]){
  grid(q,41,254,(u,t)=>{
   let w=side*breadth(t)*u,k=t-u*abs(w)*.48,d=58*k*PI,v=sin(d)*.5+.5;
   return [...bladeCoord(w,.0019*(v-.5),t),C(0x37782b,.86+.14*cos(d*1.04)+.065*sin(k*2358)+.076*sin(k*619)+.16*v+.31*ss(.9,1,v))]
  },fern[0],'wet')
  for(let i=1;i<26;i++){
   let t=i/28;
   path(q,i%4?0x679743:0x92ab4c,line(.004,.973,9,u=>{
    let v=t+.116*u*u*min(1,(1-t)*5);
    return bladeCoord(side*u*breadth(v),.0017,v)
   }),.00078,'leaf')
  }
 }
 path(q,0xb9cf63,line(0,1,72,t=>bladeCoord(0,.0022,t)),.00213,'leaf')
 for(let i=0;i<305;i++){
  let t=r(.03,.99),w=breadth(t)*r(-.91,.91),s=r(.00062,.0034);
  if(abs(w)<.012&&t>.51)continue
  let a=bladeCoord(w,.001+s*.48,t);
  egg(q,i%3?0x6dae74:0x78b349,...a,s,s*.74,s*1.15,'wet')
  dot(q,white,a[0]-.28*s,a[1]+.51*s,a[2]+.39*s,s*.24,s*.146,s*.232,'lit')
 }
 function bead(s){
  let b=group(q)
  egg(b,0x537233,0,s*.254,0,s*1.03,s*.37,s*1.13,'wet')
  egg(b,0x93ece9,0,s*.65,0,s,s*.86,s*1.1,'glass')
  egg(b,0x376452,0,s*.747,-s*.137,s*.88,s*.62,s*.94,'wet')
  for(let [x,y,z,w] of [[-.31,1.231,.447,.217],[-.606,1.12,.422,.076],[.671,.813,.517,.119],[.394,.68,.839,.153]])
   egg(b,0xfffee1,x*s,y*s,z*s,w*s,.078*s,w*s,'lit')
  return b
 }
 let a=bead(.0045),b=bead(.0058)
 animate(q,t=>{
  let u=mod(t-167,6),v=.526+.145*ss(0,1.61,u),d=.678+.378*ss(1.87,3.04,u),f=ss(1.41,1.79,u);
  a.visible=f<.998;a.scale.setScalar(max(.002,(1-f)**(1/3)));a.position.set(...bladeCoord(.0051,.0021,v))
  b.visible=d<1.023;b.scale.setScalar((1+.467*f)**(1/3));b.position.set(...bladeCoord(.0042,.0021,d))
  q.rotation.x=.0051*f*ss(3.47,2.91,u)+.0025*sin(t*3.083)+.00311*ss(2.63,3.21,u)*exp(-max(0,u-3)*2.8)*sin((u-3)*19)
 },105)
}
// Jukung. Long carved dugout with double bamboo outrigger, eyes and raised prow.
function jukung(p){
 const cx=-305,cz=coast(cx),q=local(p,cx,0,cz,561),hull=sheet(),sail=sheet();
 {
  let row
  for(let i=0;i<=24;i++){
   let t=i/12-1,w=.397*pow(max(.002,1-t*t),.72),h=.408*pow(abs(t),3)+.224*pow(max(0,t),6),v=t*3.46,c=pick([0xefe9d6,0xfff2d9,0xfff4d9]);
   let next=[[-w,.41,0xf7e6cc],[-w*.962,.285,0x174464],[-w*.92,.251,0xea4b1e],[-w*.89,.134,c],[-w*.633,-.144,c],[0,-.224,0x532e1f],[w*.633,-.144,c],[w*.89,.134,c],[w*.92,.251,0xea4b1e],[w*.962,.285,0x174464],[w,.41,0xf7e6cc]].map(([a,b,d])=>hull.point(a,h+b,v,d))
   hull.join(row,next);row=next
  }
 }
 geos.baliBoat=hull.geom();
 let old
 for(let i=0;i<16;i++){
  let t=i/16,w=(1-t)*3.931,row=line(0,1,7,u=>sail.point(.39*sin(PI*u)*w*.29,.87+t*4.11+u*w*.153,t*1.022-w*(u-.274),i%4===0?0xffdc7b:0xfff8ce));sail.join(old,row);old=row
 }
 geos.baliSail=sail.geom()
 for(let i=-16;i<=16;i++){
  let x=i*6.13+(i%2)*1.32,u=x+cx,z=coast(u)-cz+(abs(i)<4?(i===0?12:19+abs(i)*3):r(5,16)),beach=i%4===1;
  if(beach)z=coast(u)-cz-r(3,8)
  let paint=pick([0x14799b,0xd62727,0x006854,honey,0xf96419]),far=i< -7||i>9,
  root=far?q:group(q,x,beach?height(u,z+cz)+.21:0,z),dx=far?x:0,dz=far?z:0,dy=far&&beach?height(u,z+cz)+.19:0;
  add(root,'baliBoat',white,dx,dy,dz,1,1,1,'wood')
  for(let k of [-1,1]){
   rod(root,0xdbc892,[dx+k*1.69,dy+.096,dz-2.79],[dx+k*1.69,dy+.074,dz+2.965],.084,'wood','c')
   rod(root,paint,[dx+k*1.69,dy+.09,dz+2.718],[dx+k*1.69,dy+.106,dz+3.098],.091,'wood','c')
   for(let s of [-1,1]){
    path(root,paint,[[dx,dy+.411,dz+s*1.607],[dx+k*1.171,dy+.465,dz+s*1.637],[dx+k*1.685,dy+.126,dz+s*1.689]],.049,'wood')
    for(let j=0;j<3;j++)rod(root,0x4b3727,[dx+k*1.657,dy+.061,dz+s*(1.647+j*.043)],[dx+k*1.711,dy+.171,dz+s*(1.679+j*.043)],.013,'wood')
   }
   egg(root,paint,dx+k*.133,dy+.665,dz+3.042,.046,.115,.24,'wood',[-.677,0,0])
   dot(root,ivory,dx+k*.177,dy+.685,dz+3.036,.022,.058,.091)
   dot(root,night,dx+k*.194,dy+.689,dz+3.037,.014,.039,.05)
   if(k===1)for(let t of [-.64,.37,1.61])box(root,0x875435,dx,dy+.287,dz+t,.682,.054,.25,'wood')
  }
  path(root,paint,[[dx,dy+.697,dz+3.041],[dx,dy+.99,dz+3.461],[dx,dy+1.162,dz+3.907]],.089,'wood')
  rod(root,paint,[dx,dy+.551,dz-3.086],[dx,dy+.974,dz-3.58],.073,'wood')
  for(let t of [2.2,-2.33])box(root,paint,dx,dy+.361,dz+t,.477,.071,.443,'wood')
  if(i%3===0){
   rod(root,0xa17644,[dx,dy+.237,dz+.93],[dx,dy+5.046,dz+.97],.034,'wood')
   for(let k of [-1,1])rod(root,0x443524,[dx,dy+4.881,dz+.947],[dx,dy+.784,dz+k*3.187],.009,'wood')
   if(i%2===0)add(root,'baliSail',i%4?paint:ivory,dx,dy,dz,1,1,1,'cloth',[0,.469,0])
  }
  if(!far){
   if(i%3===0&&!beach)person(root,0,-.147,-.467,.878,pick([ivory,coral,honey]),skin,PI*.62)
   root.rotation.y=r(-.263,.29);
   if(!beach)animate(root,t=>{root.position.y=.023+.061*sin(1.65*t+i*.9);root.rotation.z=.052*sin(t*1.73+i);root.rotation.x=.032*sin(t*1.14+i*2)},642)
   else root.rotation.x=.103
  }
 }
 grid(p,139,56,(u,v)=>{
  let x=(u-.5)*362,z=coast(cx+x)-cz+v*139-72,h=height(x+cx,z+cz),edge=min(u,1-u,v,1-v);
  return [x+cx,h-3*ss(.047,0,edge),z+cz,landColor(x+cx,z+cz,h)]
 },0x373337,'terrain')
 for(let i=0;i<2340;i++){
  let x=r(-139,137),z=coast(cx+x)-cz+r(-22,1.4),y=height(cx+x,cz+z),s=r(.044,.316)
  rock(q,pick([0x423e38,0x383234,0x535354,0x2d3031,0x191e22]),x,y,z,s*1.25,s*.61,s,z>1?'wet':'terrain',[r(-.24,.24),i,0])
 }
 for(let i=0;i<840;i++){
  let x=r(-1131,1155),z=coast(x)+r(-14,42),y=height(x,z),s=r(1.06,8.05);
  if(abs(x-cx)<106||hyp(x,z)>3582||abs(x)>.401*z)continue
  rock(p,pick([0x242424,0x353536,0x383434,0x49443c]),x,y-.5,z,s,s*r(.49,1.82),s*1.46,'stone',[r(-.24,.24),i,.214])
 }
 for(let i=0;i<273;i++){
  let x=r(-119,119),z=coast(cx+x)-cz-r(31,53),y=height(x+cx,z+cz),s=r(1.29,4.31);
  if(i%17===3)palm(q,x,y,z,r(9,16),true)
  else add(q,'baliBroad',pick(djungle),x,y+.69*s,z,s*1.12,s*1.14,s,'leaf',[0,x,.14])
 }
 for(let i=0;i<77;i++){
  let x=r(-99,99),z=coast(cx+x)-cz-r(12,18),y=height(x+cx,z+cz)
  if(i%6===3)palm(q,x,y,z,r(7,12),true)
  else rock(q,pick([0x242227,0x3b373c,0x2a2929]),x,y-.24,z,r(.51,1.82),r(.37,1.46),r(.68,1.43),'terrain',[.37,x,.164])
 }
 for(let i=0;i<23;i++){
  let x=9.19*(i-11)+2.33*sin(i*3.4),z=coast(cx+x)-cz-r(22,31),y=height(x+cx,z+cz);
  if(i%2===0)palm(q,x,y,z,r(8,15))
  else{
   box(q,0xb77a4f,x,y+1.03,z,6.26,3.87,5.35,'brick')
   roof(q,x,y+2.98,z,7.426,2.13,6.52,pick(roofTiles))
   let col=pick([0x486a66,0x254863,0xa44829])
   // The shallow shore drops away under the market shed.
   box(q,0x413830,x,y-1.126,z,6.41,2.215,5.451,'stone')
   box(q,0x805330,x,y-.107,z+3.587,6.456,.213,2.159,'wood')
   for(let k of [-1,1])for(let j=0;j<3;j++)rod(q,0x61412a,[x+k*(.74+j*1.036),y-2.28,z+4.44],[x+k*(.74+j*1.036),y-.156,z+4.44],.087,'wood')
   for(let j=0;j<8;j++)box(q,0x615344,x,y-.165-j*.161,z+4.741+j*.295,1.715,.241,.315,'stone')
   box(q,col,x,y+1.104,z+2.74,2.03,2.348,.144,'wood')
   box(q,0x2b2119,x,y+1.049,z+2.831,1.809,2.214,.04,'wood')
   box(q,0x815837,x,y+2.359,z+3.726,6.56,.102,2.337,'wood',[.142,0,0])
   for(let k of [-1,1]){
    box(q,col,x+k*2.169,y+1.314,z+2.811,1.273,1.046,.092,'wood')
    for(let j=0;j<6;j++)box(q,0x5a462e,x+k*2.169,y+.93+j*.158,z+2.899,1.153,.091,.08,'wood',[.2,0,0])
    rod(q,palmwood,[x+k*2.83,y-.79,z+4.57],[x+k*2.83,y+2.23,z+4.57],.075,'wood')
    for(let j=0;j<4;j++)box(q,0xa67545,x+k*(1.614+.429*(j%2)),y+.132+.361*floor(j/2),z+4,.349,.336,.426,'wood')
   }
   for(let j=0;j<9;j++)dot(q,j%2?0xf6771b:ivory,x+1.26+j*.128,y+1.998-.251*sin(j*.36),z+4.658,.072,.111,.072)
   for(let j=0;j<8;j++)rod(q,0xaab396,[x+1.26+j*.131,y+1.966-.251*sin(j*.36),z+4.674],[x+1.19+j*.121,y+.574,z+4.731],.009)
   for(let j=0;j<12;j++)rod(q,0x728b85,[x+1.19,y+.574+j*.111,z+4.731],[x+2.263,y+.574+j*.111,z+4.731],.009)
  }
  person(q,x+3.2,height(x+3.2+cx,z+2.3+cz),z+2.3,.96,pick([honey,ivory,coral]),skin,r(0,6.28))
 }
}
})();
