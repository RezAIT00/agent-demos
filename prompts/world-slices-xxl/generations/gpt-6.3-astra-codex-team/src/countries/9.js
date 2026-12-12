;(()=>{
// Reinefjord, B side. Survey origin at the landing, +z to open sea.
const O=3120, sides=[-1,1], bright=0xffdf9c, snow=0xe1edf7, tar=0x172333, pine=0x986c4b, rope=0x12b077, brass=0xd99242
const rocks=[0x414451,0x3f424a,0x59575a,0x404750,0x302f37,0x696568], paint=[0xb11f13,0xbb2c20,0x9f2116,0xdf3e24,0x961911], shirts=[0xc22816,0xe37216,0x284654,0x205776,0xeeb433,0x325a57]
const c3=(n,s=1)=>new T.Color(n).multiplyScalar(s), ring=(p,c,x,y,z,w,h=w,d=w,m='base',rot)=>add(p,'t',c,x,y,z,w,h,d,m,rot)
const fb=(x,y)=>noise(x,y)-.5
// Cross sections of the arêtes. Unequal dips, truncated buttresses and a deep cross sound.
const ridges=[
 [[-1230,2310,-48],[-930,2400,208],[-775,2280,193],[-680,2160,370],[-610,2140,355],[-537,2110,430],[-497,2070,555],[-431,2100,383],[-403,2110,404],[-365,2040,222],[-213,2110,32],[-170,2120,-110]],
 [[-285,1810,-99],[-125,1810,182],[-52,1960,272],[30,1930,478],[88,1920,431],[126,1970,495],[174,1960,522],[217,1990,601],[279,2010,555],[305,2020,511],[368,2010,453],[419,2020,277],[537,2170,185],[625,2210,336],[690,2210,421],[795,2220,291],[923,2240,318],[1150,2190,-44]],
 [[-800,1300,190],[-510,1280,448],[-380,1450,518],[-325,1412,382],[-204,1310,491],[-152,1400,485],[-115,1430,535],[-25,1400,418],[67,1450,567],[225,1370,382],[333,1310,516],[428,1360,422],[608,1220,451],[800,1340,175]],
 [[-510,910,212],[-257,965,367],[-182,930,321],[-52,889,453],[37,933,313],[119,912,357],[197,887,304],[341,938,357],[510,970,189]]
]
function mountain(x,z) {
 let a=x+81*fb(x*.004,z*.0028)+30*fb(x*.011,z*.007)+9*fb(.033*x,.015*z),
 b=z+85*fb(.0042*x+.74,.0048*z)+21*fb(.013*x,.012*z)
 let h=-100
 for(let k=0;k<ridges.length;k++){
  let xx=a+(k===0?-.26:k===1?.19:.06)*(b-(k<2?2090:1340)), list=ridges[k]
  if(xx<list[0][0]||xx>list[list.length-1][0])continue
  for(let j=1;j<list.length;j++){
   let l=list[j-1],u=list[j];if(xx>u[0])continue
   let t=(xx-l[0])/(u[0]-l[0]),dz=b-mix(l[1],u[1],t),fall=abs(dz)
   let dip=k>1?1.16:dz>0?1.48+.29*sin(.021*xx):1.67
   let y=mix(l[2],u[2],t)-fall*dip, apron=y<128?128+(y-128)*.52:y
   h=max(h,apron);break
  }
 }
 let fin=abs(fb((a-.22*b)*.013,.0037*b)),gully=abs(fb((a-.27*b)*.033,.0087*b))
 let ripple=124*(fin-.19)+62*(gully-.2)+25*fb(.067*x,.029*z)+8*fb(.188*x,.11*z)
 return (h+ripple*ss(-94,112,h))*ss(490,750,Math.hypot(x,z))
}
const isles=[[-162,-103,166,106,13],[-252,-154,196,48,21],[-384,-90,119,100,33],[-197,36,63,103,11],[311,-130,130,96,10],[462,-242,174,147,64],[730,-155,170,216,74],[838,-45,110,75,32],[670,150,69,65,17],[-619,-38,141,95,73],[-773,102,158,71,47],[-856,-346,194,188,114],[873,-413,230,165,102],[1150,-203,89,166,43],[-433,219,98,52,27],[-334,192,41,22,13],[-116,222,36,46,14],[218,196,88,56,23],[328,244,43,41,15],[-388,-410,64,42,26],[176,-381,53,31,11],[-268,-690,12,31,9]]
function harbour(x,z){
 let b=fb(.018*x,.022*z),jag=fb(.067*x,.05*z),rough=b*12+jag*5+2*fb(x*.18,z*.28)
 let h=-61+27*b
 for(let [cx,cz,w,d,t] of isles){
  let dx=abs(x-cx),dz=abs(z-cz);if(dx>w*1.65+50||dz>d*1.65+50)continue
  let v=1-(dx/w)**2-(dz/d)**2
  h=max(h,t*v+rough*(.66+t*.014))
 }
 // Two flat sites quarried into opposing low skerries, a spit to the western shed.
 const slab=(x1,x2,z1,z2,H)=>{
   let d=min(x-x1,x2-x,z-z1,z2-z)
   h=mix(max(h,H+min(d,0)*.74),H,ss(-18,0,d))
 }
 slab(-146,-31,-68,-14,2.23)
 slab(219,325,-164,-100,3.6)
 slab(-255,-53,-139,-123,6)
 h=min(h,-5+.89*max(0,abs(x+1)-126,-z-2,z-30))
 return max(-67,h)
}
const height=(x,z)=>max(z<2830?mountain(x,z):-72,z>2320?harbour(x,z-O):-65)
function custom(vs,fs,more={},trans=false){
 return new T.ShaderMaterial({side:T.DoubleSide,transparent:trans,depthWrite:!trans,forceSinglePass:true,uniforms:{...uniforms,...more},vertexShader:vs,fragmentShader:fs})
}
const vertex=`varying vec3 xyz,rw,nm;varying float sunSide;
void main(){xyz=position;nm=normal;vec4 w=modelMatrix*vec4(position,1.);rw=w.xyz-cameraPosition;
sunSide=modelMatrix[1].y;gl_Position=projectionMatrix*viewMatrix*w;}`
const shared=`varying vec3 xyz,rw,nm;varying float sunSide;
uniform float tm,fog;
uniform sampler2D seedTex;
float nr(vec2 p){return texture(seedTex,p*(1./512.)).g;}
float rockN(vec2 p){return nr(p)*.51+nr(p*2.32)*.26+nr(p*5.1)*.15+nr(p*12.5)*.08;}
vec3 haze(vec3 c,float day){
 float d=length(rw);float a=1.-exp(-d*.000072*fog);
 return mix(c,mix(vec3(.09,.145,.24),vec3(.49,.62,.78),day),a);
}`
const cliff=shared+`
void main(){
 vec3 N=normalize(nm);if(N.y<0.)N=-N;
 vec3 p=xyz;
 float day=smoothstep(-.25,.34,sunSide);
 vec2 t=vec2(p.x+.32*p.z-.19*p.y,p.y+.12*p.z);
 float strata=rockN(t*vec2(.115,.021));
 float speck=rockN((t+p.zx*.49)*.59);
 float ridge=rockN((t+strata*vec2(3.,1.5))*vec2(.054,.014));
 float high=smoothstep(20.,420.,p.y+125.*ridge);
 float incline=.63*N.y+.18*normalize(cross(dFdx(p),dFdy(p))).y;
 float ledge=incline+.58*strata+.58*ridge+.31*speck-.14*nr(t*.0035);
 float ice=smoothstep(1.10,1.21,ledge+.15*high+.035*smoothstep(2.,36.,p.y));
 ice*=smoothstep(.82,3.2,p.y+(strata-.5)*2.);
 vec3 rock=mix(vec3(.025,.033,.046),vec3(.166,.154,.163),clamp(strata*1.2+speck-.59,0.,1.));
 rock*=.47+.54*smoothstep(.25,.6,ridge)+.23*speck;
 rock*=mix(.55,1.,smoothstep(.25,1.15,p.y));
 vec3 col=mix(rock,vec3(.78,.875,1.)*(.64+.44*speck+.2*strata),ice);
 float sunlit=max(0.,dot(N,normalize(vec3(-.76,.41,.36))));
 float light=smoothstep(260.,530.,p.y-35.*N.x+79.*(ridge-.5));
 vec3 bounce=vec3(.27,.39,.61)*(.41+.54*N.y+.32*ridge);
 col*=bounce+vec3(.83,.82,.76)*sunlit*.34+vec3(1.,.365,.14)*light*(.63+1.06*sunlit);
 col=mix(col*vec3(.105,.15,.25)+vec3(.20,.049,.034)*light*sunlit,col,day);
 gl_FragColor=vec4(haze(col,day),1.);
}`

function relief(p){
 // Pack samples around the two wharves without opening a seam at the rim.
 const land=grid(p,464,428,(u,v)=>{
  let a=(u-.5)*2,th=A*(a*.43+a*a*a*.57),d=v<.695?500+2350*v/.695:2850+(v-.695)*750/.305
  let x=d*sin(th),z=d*cos(th),h=height(x,z)
  return [x,h,z]
 },0x394153,terrain)
 land.material=custom(vertex,cliff)
 const q=local(p,0,0,O,1700)
 for(let i=0;i<13300;i++){
  let x=r(-1070,1070),z=r(-820,344); if(x*x+(z+O)**2>3580**2||abs(x)>.395*(z+O))continue
  let h=height(x,O+z)
  if(h>-.7&&h<7&&!(z>-162&&x>-280&&x<342&&z<13)){
   let s=r(.32,2.9)
   rock(q,pick(rocks),x,h-.42*s,z,1.41*s,s*.93,.91*s,stone,[r(-.3,.3),r(0,6),-.31])
   if(h>.37)rock(q,snow,x,h+.26*s,z,s*1.1,s*.4,.73*s,'snow',[0,r(0,3),-.11])
  }
 }
 for(let i=0;i<3450;i++){
  let x=r(-807,807),z=r(1740,2720)
  if(abs(x)>.39*z)continue
  let y=height(x,z)
  if(y<5||height(x,z-14)-height(x,z+14)<32)continue
  let s=r(.85,3.6)
  rock(p,pick(rocks),x,y-s*.41,z,s*.76,s*1.99,s*.67,terrain,[r(-.48,-.05),-.22,r(-.38,.14)])
 }
}

// Board-and-batten rorbuer. The cabins with their backs on the service lane share a timber catwalk.
function village(p){
 const near=local(p,-52,0,-21,248),q=local(p,0,0,0,750)
 const prism=geo([-.5,0,-.5,.5,0,-.5,0,1,-.5,-.5,0,.5,.5,0,.5,0,1,.5],[0,2,1,3,4,5,0,3,5,0,5,2,1,2,4,4,2,5,0,1,3,3,1,4])
 geos.n9gable=prism.toNonIndexed();geos.n9gable.computeVertexNormals()
 let roofColors=[0x303338,0x414345,0x55443b]
 function home(x,z,y,w,d,h,col,angle=0,detail=false){
  let C=cos(angle),S=sin(angle),top=w*r(.30,.41),slope=atan2(top,w/2),ext=.41,len=(w/2+ext)/cos(slope),roof=pick(roofColors)
  const item=(dest,k,c,a,b,e,W,H,D,m='wood',turn=0,tilt=0)=>add(dest,k,c,x+a*C+e*S+(dest===near?52:0),y+b,z-a*S+e*C+(dest===near?21:0),W,H,D,m,new T.Quaternion().setFromEuler(new T.Euler(tilt,angle,turn,'YXZ')))
  const B=(...args)=>item(p,'b',...args),D=(...args)=>item(near,'b',...args)
  B(col,0,h/2,0,w,h,d)
  item(p,'n9gable',col,0,h,0,w,top,d)
  for(let k of sides){
   let X=k*(w/4+ext/2),Y=h+top/2-.12
   B(roof,X,Y,0,len,.21,d+.91,'iron',-k*slope)
   B(snow,X,Y+.128,0,len-.08,r(.135,.23),d+.87,'snow',-k*slope)
   for(let s of sides)B(cream,X,Y-.01,s*(d/2+.47),len+.07,.235,.094,'wood',-k*slope)
   B(c3(col,.9),k*(w/2+.022),h/2,0,.108,h,d+.06)
  }
  B(0x564740,w*.22,h+top*.68,-d*.19,.57,1.55,.65,'brick')
  B(tar,w*.22,h+top*.68+.8,-d*.19,.76,.115,.84,'iron')
  if(!detail){
   B(0x756e69,0,-4.5,0,w*.98,9,d*.98,stone)
   for(let k of sides){
    item(q,'e',snow,k*w*.23,-1.28,d*.38,w*.537,1.22,d*.51,'snow',-.137*k)
    item(q,'e',snow,k*w*.334,-1.27,-d*.27,w*.413,1.18,d*.54,'snow',-.133*k)
   }
   for(let s of sides)for(let k of [-1,0,1]){
    B(cream,s*(w*.5+.095),1.7,k*d*.31,.1,1.55,1.39)
    B(k===0?bright:0x395168,s*(w*.5+.159),1.71,k*d*.31,.07,1.37,1.17,k===0?lit:iron)
    B(white,s*(w*.5+.202),1.71,k*d*.31,.064,1.37,.06)
   }
   for(let k of sides)for(let s of sides){
    let litOn=rand()<.4
    B(cream,k*w*.22,1.63,s*(d/2+.04),1.45,1.55,.12)
    B(litOn?bright:0x254050,k*w*.22,1.63,s*(d/2+.11),1.25,1.32,.05,litOn?lit:'iron')
   }
   return
  }
  let bays=Math.ceil(w/.166)
  for(let s of sides){
   for(let j=0;j<bays;j++){
    let a=(j+.5)*w/bays-w/2,b=h+top*(1-abs(a)/(w/2))
    D(c3(col,r(.76,1.18)),a,b/2,s*(d/2+.03),w/bays*.976,b,.059)
    if(j%2===0)D(c3(col,.72),a+w/bays*.5,b*.5,s*(d/2+.06),.036,b,.044)
   }
   for(let a of sides){
    D(cream,a*w*.5,h*.5,s*(d/2+.08),.14,h,.117)
    D(0x414044,a*(w*.5+.19),h*.48,s*(d/2-.24),.11,h+.16,.11,'iron')
   }
   for(let j=-d*.5;j<d*.5;j+=.24)D(c3(col,r(.85,1.24)),s*(w*.5+.092),h/2,j,.05,h,.039)
   for(let j=0;j<37;j++){
    let e=r(-d*.5-.36,d*.5+.36)
    item(near,'e',snow,s*(w/2+.29),h-.10,e,r(.10,.2),r(.05,.115),r(.15,.65),'snow')
    if(j%3==0)item(near,'k',0xe0effc,s*(w/2+.31),h-.39,e,.035,r(.13,.52),.035,'glass',PI)
   }
   function sash(a,b,e,W,H,side=false){
    let on=rand()<.62,cc=on?pick([0xffd179,0xffb15e,0xffe6b5,0xff9851]):pick([0x274053,0x7996a2])
    // Lights and dark reveals must survive the detail cutoff on the aerial approach.
    function pane(c,A,B,E,w,h,d,m,far=false){item(far?q:near,'b',c,a+(side?s*E:A),b+B,e+(side?A:s*E),side?d:w,h,side?w:d,m)}
    pane(tar,0,0,.13,W+.2,H+.23,.08,'wood',true)
    pane(cc,0,0,.18,W,H,.02,on?lit:iron,true)
    for(let k of sides){
     pane(cream,k*(W/2+.044),0,.223,.114,H+.29,.17)
     pane(cream,0,k*(H/2+.058),.23,W+.36,.113,.22)
     pane(white,0,k*H/6,.203,W,.03,.07)
     pane(on?0xffc36e:0x678595,k*W*.38,0,.196,W*.18,H,.015,on?lit:iron)
    }
    pane(cream,0,0,.218,.063,H,.087)
    pane(snow,0,H/2+.148,.233,W+.39,.058,.27,'snow')
    pane(snow,0,-H/2+.045,.33,W+.16,.067,.17,'snow')
    if(on&&rand()<.3){pane(0x705345,.22,-.25,.208,.32,.51,.019);pane(0x452f29,.23,.055,.21,.17,.18,.022)}
   }
   for(let k of sides){
    if(s===-1&&k===1){
     let dx=w*.21
     D(cream,dx,1.14,-d/2-.14,1.28,2.3,.15)
     D(tar,dx,1.07,-d/2-.23,1.01,2.14,.084)
     D(0xa9c1bd,dx,1.64,-d/2-.28,.67,.58,.045,iron)
     D(brass,dx+.32,1.04,-d/2-.33,.176,.038,.072,iron)
     D(0x79604b,dx,.045,-d/2-.53,1.44,.09,.68)
     D(0xfcd39a,dx,2.47,-d/2-.22,.29,.22,.25,lit)
    }else sash(k*w*.221,1.61,s*d/2,1.18,1.36)
    sash(s*w/2,1.58,k*d*.24,1.36,1.34,true)
   }
   sash(0,h+.59,s*d/2,.83,.86)
   D(tar,0,h-.17,s*(d*.5+.12),w-.2,.077,.081)
   B(0x593c30,0,-.18,s*(d*.5-.2),w+.52,.36,.38)
   for(let a=-1;a<=1;a++)item(p,'l',0x50362b,a*(w/2-.25),-4.36,s*(d/2-.22),.19,8.5,.19,'wood')
   for(let j=-1;j<=1;j+=2)D(0x86624c,j*w*.217,-1.17,s*d/2,w*.53,.19,.21,'wood',j*.54)
  }
 }
 // Main waterfront and taller net sheds.
 for(let i=0;i<12;i++){
  let x=-8-i*11.35,z=-10.6+1.24*sin(i*1.5),w=r(6.6,8.85),d=r(9.4,12.68)
  home(x,z,2.56,w,d,i%4===2?4.8:r(3.02,3.66),pick(paint),r(-.066,.066),true)
 }
 for(let i=0;i<10;i++){
  if([2,3,7].includes(i))continue
  home(-28-i*12.19,-36.4,2.45,r(7.7,9.36),r(10,13),i%3?3.2:5.3,pick([...paint,0xe4a33a,0xf8edd1]),PI+r(-.055,.055),true)
 }
 for(let [x,z,w,d,n] of [[-115,-81,102,53,21],[-263,-121,147,76,26],[-382,-55,126,83,23],[380,-136,163,124,42],[302,-219,86,82,12],[499,-236,92,92,14],[-186,41,85,60,10],[-851,-339,118,80,12]]){
  let nx=floor(w/20)
  for(let j=0;j<n;j++){
   let a=x+(j%nx)*20-w/2+r(-2,2),b=z+floor(j/nx)*22-d/2+r(-2,2),y=harbour(a,b)
   if(y<1.5||b>-49&&a>-148&&a<0||abs(b+131)<11&&a>-266&&a<340||a>211&&a<268&&b< -145&&b> -185)continue
   home(a,b,y+.54,r(6.6,9.4),r(8.4,13.4),pick([3.1,3.6,5.3]),pick([...paint,0xeaa637,0xfff0cb,0xfff5e6,0xe6e1c5,0xbbccc4]),pick([0,PI/2])+.18*sin(b*.03))
  }
 }
 // Floating and driven timber structure, steel fittings and a return walk to the lane.
 box(p,0x3b2f29,-54,2.18,-4,150,.36,8,'wood')
 box(p,0x605247,-66,2.13,-13,137,.4,11,'wood')
 for(let i=0;i<75;i++){
  let x=-128+i*2
  cyl(p,0x533a30,x,-2.16,-.21,.165,9.1,.165,'wood')
  box(q,0x453739,x,1.18,-.065,.28,2.11,.19,'iron')
  if(i%3===0){
   cyl(q,tar,x,2.56,-.63,.129,.36,.129,iron);cyl(q,0xccc8b9,x,2.75,-.63,.178,.057,.178,iron)
   for(let s of sides)box(q,0x503931,x+s*.91,.96,-.26,2.88,.18,.17,'wood', [0,0,-s*.78])
  }
 }
 box(p,0x70523b,-54,2.18,-.04,150,.33,.28,'wood')
 for(let i=0;i<798;i++){
  let x=-128.9+i*.18765
  box(q,c3(pick([0x91765a,0x957b65,0x867569,0x8f7d66]),r(.78,1.2)),x,2.37,-4,.182,.074,7.91,'wood')
  if(x< -17)continue
  for(let j=0;j<6;j++)cyl(q,0x3b3631,x,2.408,-.23-j*1.48,.013,.007,.013,iron)
 }
 for(let i=0;i<95;i++){
  let x=r(-126,17),z=r(-4.4,-1.5)
  if(x> -7&&x<8)continue
  if(rand()<.65)crate(q,x,2.41,z)
  else crew(q,x,2.41,z,r(0,5))
 }
 // Return gangways, supply sheds.
 box(q,0x72645b,8,2.12,-66,5,.36,119,'wood')
 for(let j=0;j<30;j++)for(let k of sides){
  cyl(q,0x493634,8+2.28*k,-1.72,-8-4*j,.141,9.78,.141,'wood')
  box(q,0xa47959,8+2.28*k,3.13,-8-4*j,.146,.11,4.01,'wood')
 }
 for(let j=0;j<7;j++){
  let z=-17-15*j
  home(-4,z-10,2.49,r(8.6,10.3),r(13.5,15),r(3.6,5.6),pick([...paint,0xe6ac41]),PI/2,true)
  box(q,0x605146,-2,2.27,z-10,16.6,.39,12.3,'wood')
  for(let k of sides)for(let s of sides)cyl(q,0x4f3e34,-2+s*7,-2,z-10+k*5,.26,8.3,.26,'wood')
 }
 street(p)
 outfits(p)
 frost(p)
}
function crew(q,x,y,z,yaw=0,s=r(.91,1.07)){
 let outfit=pick(shirts)
 if(x< -46&&x> -55&&z> -24&&z< -19)outfit=0xe09422
 person(q,x,y,z,s,outfit,pick([0xf3b381,0xd9976b,0xdfa87b,0xb67755]),yaw)
 add(q,'e',pick([tar,tar,red,0x8b7256]),x,y+1.69*s,z,.137*s,.109*s,.14*s,cloth)
 cyl(q,tar,x,y+1.648*s,z,.145*s,.042,.144*s,cloth)
}
function crate(q,x,y,z,c=pick([0x28789b,0x247875,0xe4922a,0x537e86,0xa8422d]),full=false){
 box(q,c,x,y+.152,z,.79,.299,.52)
 box(q,c3(c,.53),x,y+.303,z,.759,.018,.493)
 for(let k of sides){
  box(q,c,x,y+.32,z+k*.25,.82,.051,.041)
  box(q,c,x+k*.389,y+.32,z,.042,.05,.538)
  box(q,tar,x+k*.393,y+.233,z,.012,.046,.16)
  for(let l of sides)box(q,c3(c,1.35),x+k*.36,y+.176,z+l*.257,.043,.3,.032)
 }
 if(full)for(let j=0;j<8;j++)add(q,'e',pick([0xb9b9a8,0xc3c8bf,0xb4c5c7]),x+r(-.12,.12),y+.33+r(.01,.052),z+r(-.17,.17),r(.146,.246),.044,.05,'wet',[0,r(-.32,.32),0])
}

function street(p){
 const q=local(p,0,0,0,390)
 box(p,0x53565b,-82,2.275,-24.46,129,.17,7.92,'asphalt')
 box(p,0x837e74,-82,2.255,-24.46,129,.14,16,'stone')
 for(let k of sides)for(let j=0;j<350;j++){
  let x=r(-146,-23),z=-24.46+k*r(2.9,5.6),s=r(.25,1.58)
  add(q,'e',pick([snow,0xabb6bb,0xd8e0e1]),x,2.3,z,s,r(.13,.36),r(.36,1.23),'snow')
  if(j%10===0){
   add(q,'e',0x373f43,x,2.36,-24.46+r(-2.5,2.5),s,.008,r(.15,.42),'wet')
   for(let l=0;l<5;l++)rock(q,0x504d43,x+r(-1,1),2.37,z-k*1.37,.047,.03,.036)
  }
 }
 for(let s of sides){
  for(let k of sides)for(let j=0;j<93;j++)
   box(q,0x313842,-144+j*1.28,2.36,-24.46+s*1.36+k*.81+.12*sin(j*.24+s),1.34,.009,r(.14,.265),'wet',[0,-.022*cos(j*.24+s),0])
  for(let j=0;j<55;j++){
   let x=-138+j*2.06,z=-24.46+s*4.68
   if(j%3===1)crate(q,x,2.4,z,undefined,j%2===1)
   if(j%4===1)crew(q,x+.79,2.43,z-s*r(.6,1.38),s<0?.75:2.54)
   if(j%7===2){
    cyl(q,0x6a5748,x,5.57,z,.095,6.57,.095,'wood')
    path(q,tar,[[x,7,z],[x,7.62,z-s*1.35],[x,7.62,z-s*1.94]],.064,iron)
    box(q,steel,x,7.51,z-s*1.89,.61,.16,.42,iron)
    box(q,bright,x,7.419,z-s*1.89,.51,.041,.36,lit)
    box(q,tar,x,8.65,z,.15,.107,1.31)
    if(j<49)for(let d of [-.51,0,.51]){
     path(q,0x282b30,Array.from({length:9},(_,i)=>[x+i*14.42/8,8.81-.68*sin(i*PI/8),z+d]),.021)
    }
   }
  }
 }
 for(let [x,z] of [[-56,-31.05],[-65.44,-31.05],[-112,-31.05],[-111,-52],[-101,-52],[-91,-52],[-81,-52],[-71,-52],[-61,-52],[-51,-52],[-41,-52]]){
  for(let s of sides){
   for(let j=-4;j<=4;j+=2){
    rod(q,pine,[x+j,1.7,z+s*2.3],[x+j,6.97,z-s*.19],.092,'wood')
    rod(q,0x573f2d,[x+j,4,z+s*1.24],[x+j,4,z],.055,'wood')
   }
   for(let n=0;n<4;n++){
    let y=4.3+n*.75,w=z+s*(1.27-n*.36)
    rod(q,0x805436,[x-4.5,y,w],[x+4.5,y,w],.079,'wood')
    if(z===-52&&n%2===0)continue
    for(let j=0;j<24;j++){
     if(rand()<.16)continue
     let X=x-4.12+j*.353,L=r(.58,.84),c=pick([0xdacaac,0xbaa380,0xa7825a,0xb1936f,0x78695b])
     for(let k of sides){
      let a=X+k*.059,b=w+k*.084
      rod(q,0x755a43,[X,y+.089,w],[a,y-.119,b],.012)
      cone(q,c,a,y-.12-L*.39,b,.086,L,.065,'cloth',[.18*k,0,.07*k])
      if(z!==-52){
       add(q,'e',c3(c,.68),a+k*.021,y-.09-L*.61,b-k*.04,.043,.26,.071,'cloth',[.18*k,0,.077*k])
       cone(q,c3(c,.75),a,y-.09,b,.065,.138,.026,'cloth',[0,0,PI])
      }
     }
    }
   }
  }
 }
 // A small work cart rolls under the racks. A gull hops off the lid, checks its speed and settles on the lamp.
 let cart=group(q)
 for(let k of sides){
  box(cart,0x247478,0,.37,k*.54,1.67,.22,.108,iron)
  for(let a of sides){
   cyl(cart,tar,a*.61,.242,k*.55,.242,.146,.242,'base',[PI/2,0,0])
   cyl(cart,steel,a*.61,.242,k*.55,.136,.157,.136,iron,[PI/2,0,0])
  }
 }
 box(cart,0x325f60,0,.444,0,1.72,.12,1.13,iron)
 box(cart,0x22605c,-.63,.84,0,.42,.74,1.11,iron)
 for(let j=0;j<2;j++)for(let k of sides)crate(cart,.34,.50+j*.346,k*.274,0x1c7786,true)
 crew(cart,-.12,.49,0,-PI/2,.94)
 animate(cart,t=>cart.position.set(-55-29*Math.tanh((t-175)*.077),2.37,-24.03+.4*sin(t*.3)))
 const gull=group(q)
 egg(gull,white,0,0,0,.24,.107,.113)
 egg(gull,white,.17,.11,0,.089,.091,.084)
 box(gull,gold,.276,.091,0,.107,.03,.031)
 let wings=sides.map(k=>{let w=group(gull);add(w,'e',0xc1c6cc,-.059,.02,k*.28,.132,.036,.336,'cloth');add(w,'e',tar,-.14,.039,k*.53,.095,.026,.14);return w})
 animate(gull,t=>{let u=ss(174,177,t)
  gull.position.set(mix(cart.position.x+.28,-47.36,u),mix(3.67,7.8,u)+2.4*sin(PI*u),mix(cart.position.z,-27.25,u))
  wings.forEach((w,i)=>w.rotation.x=(i*2-1)*(.23+.76*sin(16*t)*sin(PI*u)))
 })
}
function frost(p){
 const q=local(p,-12,2.41,0,120)
 for(let j=0;j<=12;j++){
  let x=-24+j*2
  cyl(q,steel,x,.51,-.19,.043,1.02,.043,'iron')
  box(q,tar,x,.019,-.19,.23,.06,.2,iron)
  rod(q,0x7d898a,[x,.55,-.19],[x+2,.55,-.19],.025,iron)
  rod(q,0x708189,[x,1.03,-.19],[x+2,1.03,-.19],.049,'iron','c')
  if(j<11)rod(q,snow,[x,1.075,-.19],[x+2,1.075,-.19],.027,'snow')
 }
 let m=local(q,0,1.03,-.19,16)
 for(let j=-160;j<160;j++){
  let x=j*.004,d=abs(x+.072)
  if(d<.047||x>.058&&x<.163)continue
  let amount=ss(.046,.074,d)*(.33+.63*noise(x*47,.623))
  for(let i=0;i<9;i++){
   let a=r(-1.14,1.2),R=.048+r(0,.01)*amount,z=sin(a)*R,y=cos(a)*R,s=r(.003,.011)*amount
   rock(m,pick([0xffffff,snow,0xa9c7d9,0xf8fdff]),x,y,z,s,s*1.23,s*.94,'snow',[a,r(0,4),r(0,2.7)])
   if(i===0&&abs(x)<.21&&rand()<.59){
    let len=r(.008,.025)*amount
    rod(m,white,[x,y,z],[x+.005,y+len,z+.005],.00054,'snow')
    for(let k of sides)for(let j=1;j<4;j++)rod(m,0xe2f0fb,[x+.005*j/4,y+len*j/4,z+.00125*j],[x+k*.006+.005*j/4,y+len*(j+.8)/4,z+.00125*j],.00039,'snow')
   }
  }
 }
 // Split steel saddle, copper pits, triple lay painter and pendant beads.
 for(let x of [.008,.05]){
  cyl(m,0x47535a,x,0,0,.058,.027,.058,'iron',[0,0,PI/2])
  box(m,0x765531,x,-.022,.057,.024,.036,.035,'iron')
  cyl(m,0x9f6837,x,-.012,.075,.011,.003,.011,iron,[PI/2,0,0])
  cyl(m,brass,x,-.012,.077,.008,.016,.008,iron,[PI/2,0,0])
  box(m,0x523721,x,-.012,.085,.012,.0016,.0009,iron,[0,0,x*75])
  for(let i=0;i<18;i++){
   let a=i*TAU/18
   box(m,0x8b5f33,x+.0096*cos(a),-.012+.0096*sin(a),.07694,.0015,.00038,.001,iron,[0,0,a])
  }
 }
 for(let j=0;j<126;j++){
  let a=r(.21,2.74)
  rock(m,pick([0x644432,0xb3804b,0x433630]),r(-.12,.08),.049*cos(a),.049*sin(a),r(.00051,.0036),.00092,.0008,'iron')
 }
 for(let k=0;k<3;k++){
  let points=[]
  for(let i=0;i<=1215;i++){
   let a=i*.0182,b=a*17+k*TAU/3,R=.060+.00355*cos(b)
   points.push([.076+.00341*a+.0038*sin(b),R*cos(a),R*sin(a)])
  }
  mesh(m,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(x=>V(...x  ))),1114,.0059,9,false),[0x17655a,0x2b9482,0x53ada1][k],'wet')
 }
 for(let j=0;j<64;j++){
  let a=r(.62,3.17),x=r(-.16,.09),R=.049,s=r(.00084,.00375)
  egg(m,0x88b6c1,x,R*cos(a),R*sin(a),s,s*1.41,s,iron)
  egg(m,0xd1f3ff,x-.24*s,R*cos(a)+s*.42,R*sin(a)+.77*s,s*.26,s*.27,s*.21,lit)
 }
 let bead=group(m,-.073,-.049,.009)
 egg(bead,0x74a3c1,0,-.008,0,.006,.011,.0065,iron)
 egg(bead,white,-.001,-.005,.0056,.0016,.0029,.00091,lit)
 animate(bead,t=>{let a=mod(t+.7,3.5);bead.position.y=-.049-4.905*max(0,a-2.87)**2;bead.scale.setScalar(min(1,.07+.38*a))})
}


function bridge(p){
 const q=local(p,0,0,0,1180)
 // 60 / 120 / 60 m curved cantilever, with deep haunches above the pair of piers.
 let H=x=>6.41+12.5*(1-ss(0,171,abs(x-95)))
 for(let j=0;j<117;j++){
  let a=-258+j*5,x=a+2.5,y=H(x),pitch=atan2(H(a+5)-H(a),5)
  // Main girder is a continuous loft below the carriageway.
  box(p,0xb2afb1,x,y-.42,-131,5.12,.727,8.8,'base',[0,0,pitch])
  box(q,0x52525a,x,y-.036,-131,5.13,.075,8.36,'asphalt',[0,0,pitch])
  box(q,0xffb552,x,y+.038,-131,3.06,.018,.102,lit,[0,0,pitch])
  for(let s of sides){
   box(q,white,x,y,-131+3.78*s,5.11,.08,.11,'base',[0,0,pitch])
   box(q,snow,x,y+.126,-131+4.21*s,5.13,.24,.47,'snow',[0,0,pitch])
   for(let k of [.56,1.1])box(q,steel,x,y+k,-131+s*4.22,5.14,.082,.082,iron,[0,0,pitch])
   for(let k of [-1,1])box(q,tar,x+1.25*k,y+.57,-131+s*4.22,.087,1.1,.096,iron)
  }
  if(j%5===1){
   let z=-135.2
   path(q,steel,[[x,y,z],[x,y+6.3,z],[x,y+6.9,z+.86],[x,y+6.9,z+2.1]],.08,iron)
   box(q,bright,x,y+6.77,z+1.76,.38,.113,.78,lit)
  }
 }
 const base=x=>H(x)-1.53-5.08*max(0,1-abs(abs(x-95)-60)/59)**2
 for(let s of sides){
  grid(p,262,2,(u,v)=>{
   let x=-258+585*u
   return [x,mix(base(x),H(x)-.5,v),-131+s*(2.66+v*.38),c3(0xb8b1a8,.82+.13*sin(u*PI*57)**22)]
  },0xbcbab8,'base')
 }
 grid(p,262,1,(u,v)=>{let x=-258+585*u;return [x,base(x),-131+(v-.5)*5.32]},0x777a7c,'base')
 for(let x of [-58,-25,35,155,215,245]){
  let h=H(x)
  cyl(p,0x807e77,x,-4,-131,4.88,11.7,4.88,stone)
  cyl(p,0xcac4b9,x,1.78,-131,4.97,.42,4.97)
  box(p,0xa9a7a5,x,h*.5,-131,3.2,h-2,5.66,'base')
  if(x===35||x===155)for(let s of sides){
   rod(p,0xb7b9b5,[x,h-10.8,-131+s*1.17],[x+4.35*s,h-5.62,-131+s*1.17],1.27)
   box(p,red,x,3.1,-131+s*4.1,.36,2.61,.42)
   cyl(p,s>0?0xe9542f:0x52c58e,x,4.58,-131+s*4.1,.23,.24,.23,lit)
  }
 }
 for(let i=0;i<13;i++){
  let sign=i%2===0?1:-1,van=i%3===0,c=pick([white,red,0xe1ae59,tar,0x486c82,0xbcc0c0]),g=group(q)
  box(g,c,0,.731,0,4.51,.77,1.89,iron)
  box(g,0x1b3441,0,1.29,0,3.31,.61,1.81,iron)
  box(g,snow,0,1.606,0,3.29,.093,1.87,'snow')
  box(g,c,.47,1.36,0,.13,.64,1.87)
  if(van)box(g,c,-.987,1.5,0,2.97,1.64,2)
  for(let k of sides)for(let s of sides){
   cyl(g,tar,1.54*k,.36,.88*s,.363,.283,.363,'base',[PI*.5,0,0])
   box(g,k>0?bright:red,k*2.26,.78,s*.667,.075,.23,.395,lit)
  }
  animate(g,t=>{let x=-252+mod(46*i+t*sign*(van?8:8.5),569)
   g.position.set(x,H(x),-131+1.84*sign)
   g.rotation.set(0,sign>0?0:PI,sign*atan2(H(x+1)-H(x-1),2),'YXZ')
  })
 }
 // Armour stone, a service path and the lantern. The clear approach runs below the southern tip.
 for(let j=0;j<=110;j++){
  let a=j/110,x=268-184*a,z=-85+136*a+27*sin(PI*a),ang=atan2(136+85*cos(PI*a),184)
  for(let l=-6;l<=6;l++){
   let u=l*1.21+r(-.42,.42),h=3.55-abs(u)*.58,r1=r(1.03,2.49),rx=x+u*sin(ang),rz=z+u*cos(ang)
   rock(p,pick(rocks),rx,h-.82,rz,r1,r1*.86,r1*.86,stone,[r(-.62,.61),ang,r(-.73,.69)])
   if(rand()<.75&&h>.49)rock(q,snow,rx,h-.64+r1*.67,rz,r1*.81,.34,r1*.61,'snow',[r(-.23,.23),ang,r(-.32,.32)])
   if(abs(l)===6&&rand()<.75)add(q,'e',0xb5d6de,rx,.024,rz,r(1.3,2.19),.047,r(.72,1.56),'foam')
  }
  box(p,0x635957,x,3.59,z,3.14,.59,2.7,stone,[0,ang,0])
  box(q,snow,x,3.92,z,3.04,.08,2.6,'snow',[0,ang,0])
 }
 const beacon=group(p,84,3.9,51)
 cyl(beacon,0x676262,0,-1.16,0,3.81,2.97,3.81,stone)
 mesh(beacon,new T.CylinderGeometry(1.65,2.44,10.8,24),0xf2ebdb,'brick',0,5.62,0)
 for(let j=0;j<3;j++){
  mesh(beacon,new T.CylinderGeometry(2.391-j*.319,2.456-j*.319,.88,24),0xc9281b,iron,0,1.1+4.36*j,0)
  let W=2.35-j*.23,Y=2.66+j*3.11
  box(beacon,0x294054,0,Y,W,.58,1.16,.23)
  box(beacon,0x698394,0,Y,W+.12,.46,1.04,.036,iron)
  box(beacon,cream,0,Y,W+.146,.046,1.07,.054)
  box(beacon,cream,0,Y,W+.146,.5,.065,.054)
  for(let k of sides){
   box(beacon,cream,k*.298,Y,W+.104,.078,1.17,.131)
   box(beacon,cream,0,Y+.59*k,W+.073,.74,.094,.23)
  }
  box(beacon,snow,0,Y+.657,W+.083,.76,.04,.25,'snow')
 }
 cyl(beacon,tar,0,11,0,2.72,.32,2.72,iron)
 cyl(beacon,0xffdf97,0,12.27,0,1.30,2.24,1.3,lit)
 cone(beacon,0xb3231b,0,14.06,0,1.92,1.64,1.92,iron)
 rod(beacon,tar,[0,14,0],[0,16.14,0],.07)
 for(let j=0;j<22;j++){
  let a=j*TAU/22
  cyl(beacon,tar,2.52*sin(a),11.55,2.52*cos(a),.04,1.09,.04,iron)
  if(j%2===0)cyl(beacon,tar,1.32*sin(a),12.23,1.32*cos(a),.072,2.4,.072,iron)
 }
 for(let y of [11.53,12.08])ring(beacon,tar,0,y,0,2.54,2.54,.54,iron,[PI/2,0,0])
 let spin=group(beacon,0,12.27,0)
 for(let s of sides){
  egg(spin,c3(bright,7),0,0,1.33*s,.58,.76,.214,lit)
  // Tangent rays cross less illuminated air. Fade both the sides and the far
  // reach of each beam, leaving no circular end plate against the mountains.
  for(let j=0;j<2;j++){
   const light=grid(spin,32,1,(u,v)=>{
    let r=.37+.087*j+(2.46+1.34*j)*v
    return [r*sin(u*TAU),r*cos(u*TAU),s*(1.48+43*v)]
   },bright,mist)
   light.material=custom(`
    varying vec3 normalV,eyeV; varying float reach;
    void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     normalV=normalMatrix*normal; eyeV=-p.xyz;
     reach=(abs(position.z)-1.48)/43.;
     gl_Position=projectionMatrix*p;
    }`,`
    varying vec3 normalV,eyeV; varying float reach;
    void main(){
     float path=abs(dot(normalize(normalV),normalize(eyeV)));
     float amount=smoothstep(.02,.83,path)*(1.-smoothstep(.02,.98,reach));
     gl_FragColor=vec4(1.,.748,.392,amount*.229);
    }`,{},true)
   light.renderOrder=6
  }
 }
 animate(spin,t=>spin.rotation.y=t*.931)
 for(let j=0;j<28;j++){
  let u=r(.24,.91)
  crew(q,268-184*u,3.96,-85+136*u+27*sin(PI*u),-1.24)
 }
 // Wind-sculpted birch, small spruce groves and salt-burnt heath between the cottages.
 for(let j=0;j<4200;j++){
  let x=r(-660,756),z=r(-437,185),h=harbour(x,z)
  if(h<3||h>43||x>-155&&x<29&&z>-119&&z<6||abs(z+131)<6||x>218&&x<330&&z<-111&&z>-179)continue
  let w=r(.43,2.32),f=noise(x*.051,z*.032)
  if(f<.34)continue
  if(f>.62){
   cyl(q,bark,x,h+w,z,w*.084,3.3*w,w*.084,'wood')
   for(let l=0;l<3;l++){
    let b=w*(.932-l*.21),y=h+(l*.79+.99)*w
    cone(q,0x203b39,x,y,z,b,2*w,b,'leaf')
    cone(q,snow,x-.047*w,y+.276*w,z,b*.887,1.74*w,b*.88,'snow')
   }
  }else{
   rod(q,0x453532,[x,h-.75,z],[x+w*.42,h+2.43*w,z],w*.045,'wood')
   for(let l=0;l<6;l++)rod(q,0x4a3d36,[x+w*.21,h+1.28*w,z],[x+r(-.6,1.28)*w,h+r(1.92,2.7)*w,z+r(-1,1)*w],.043*w,'wood')
  }
 }
 // Rescue skiffs behind the harbour turn.
 for(let i=0;i<18;i++){
  if([1,4,5,6,7,8,10,13,16].includes(i))continue
  let x=14+r(1,4),z=-14-i*5.96
  add(q,'e',tar,x,.38,z,3.54,.83,1.45,iron)
  add(q,'e',pick([white,0xd8c9b0,red]),x,.69,z,3.5,.56,1.38,iron)
  add(q,'e',0x414852,x,1.03,z,2.92,.3,1.05)
  for(let k of [-1,0,1])box(q,pine,x+k*1.29,1.34,z,.32,.098,1.91,'wood')
  rod(q,0x9b8f72,[x-3.06,1.03,z],[10,2.61,z+.68],.025)
 }
}

// Working boats. Coordinates aboard ship run aft along x. A common root pitches the hatch, feet and loose gear.
function trawlers(port){
 function vessel(hero,berthed=false){
  const body=local(port,0,0,0,1800),q=local(body,0,0,0,hero?228:380),hull=hero?0x99201a:berthed?0xbd5b1d:0x0b4656
  const beam=u=>2.93*(1-(1-u)**4.4)*(1-.166*u**8)
  const sheer=u=>2.25+.94*(1-u)**4+.19*u*u
  for(let k of sides){
   grid(body,66,14,(u,v)=>{
    let flare=.52+.48*Math.sin(1.57*v**.52)
    let x=-9.75+19*u+.97*(1-v)**2
    return [x,-1.73+v*(sheer(u)+1.73),k*beam(u)*flare,v<.45?0x2b3437:v<.53?0xf2e5b9:v>.94?0xdfd8b9:hull]
   },hull,iron)
   const line=(n,y,z)=>Array.from({length:n+1},(_,i)=>[-9.75+19*i/n,sheer(i/n)+y,k*(beam(i/n)+z)])
   path(body,tar,line(32,-.25,.008),.083,'base')
   path(q,0xf6eedf,line(40,.026,0),.054,iron)
   for(let i=1;i<24;i++){
    let u=i/24,x=-9.75+19*u,y=sheer(u),z=k*beam(u)
    box(q,0xeae5db,x,(1.638+y)*.5,z*.969,.119,y-1.60,.15,iron)
    if(i%2===0)box(q,tar,x,y-.534,z*.999,.316,.096,.052,iron,[0,-k*.14,0])
    if(i<7||i>20){
     rod(q,cream,[x,y,z],[x,y+.59,z],.033,iron)
     if(i!==6&&i<23)rod(q,cream,[x,y+.59,z],[x+19/24,sheer(u+1/24)+.59,k*beam(u+1/24)],.035,iron)
    }
    for(let j=0;j<8;j++){
     let dz=r(-.21,.21)
     box(q,pick([0x813527,0xba482e,0xada38d]),x+dz,y-r(.29,.54),z*.996,r(.006,.026),r(.017,.21),.024)
    }
   }
  }
  grid(body,66,3,(u,v)=>[-9.75+19*u,1.65,(v*2-1)*beam(u)*.994],0x53625d,'wet')
  grid(body,32,1,(u,v)=>[-9.75+19*u,-1.73,(2*v-1)*beam(u)*.52],tar,iron)
  box(body,hull,9.21,.63,0,.16,3.62,4.87,iron)
  box(body,cream,9.24,2.4,0,.23,.101,4.89,iron)
  for(let j=0;j<39;j++)box(q,0x4e5551,-.574+j*.25,1.656,0,.014,.006,4.71,iron)
  // Flared wheelhouse, forward slanting glazing, rubber glazing beads, canted bridge wings.
  // The deck narrows toward the stem. Keep the lower trunk inside the sheer
  // and carry the wider wheelhouse on a cantilever with triangular brackets.
  box(body,0xeeeadb,-3.36,2.39,0,5.38,1.48,3.38,iron)
  box(body,cream,-3.37,3.005,0,5.43,.089,4.56,iron)
  box(body,hull,-3.42,3.13,0,5.39,.21,4.47,iron)
  box(body,0xeee9d5,-3.38,4.94,0,5.94,.27,4.94,iron)
  box(body,hull,-3.37,5.08,0,6.05,.12,5.11,iron)
  for(let k of sides){
   for(let j=0;j<5;j++){
    let x=-5.5+j*1.07
    box(body,0x3a5362,x,4.02,2.229*k,1.04,1.61,.035,glass,[.105*k,0,0])
    box(q,tar,x-.53,4.02,2.23*k,.149,1.625,.145,iron,[.105*k,0,0])
    box(body,cream,x-.56,4.02,2.245*k,.081,1.7,.172,iron,[.105*k,0,0])
    box(q,0xe8eded,x,4.7,k*2.318,1.016,.061,.046,iron)
    rod(q,tar,[x-.26,3.27,k*2.29],[x+.15,4.23,k*2.39],.015)
    rod(q,tar,[x-.22,4.2,k*2.39],[x+.46,4.24,k*2.39],.018)
   }
   for(let j=-2;j<=2;j++){
    box(body,0x38596a,-3.36+k*2.733,4.02,j*.88,.05,1.61,.861,glass,[0,0,-k*.117])
    box(body,cream,-3.36+k*2.732,4.02,(j+.5)*.88,.163,1.6,.102,iron,[0,0,-k*.117])
   }
   for(let j=0;j<6;j++)rod(q,cream,[-5.995+1.046*j,2.565,k*1.687],[-5.995+1.046*j,2.977,k*2.161],.039,iron)
   box(q,0x21333b,-2.59,2.579,k*1.704,1.17,.553,.09)
   box(q,0x688fa0,-2.59,2.579,k*1.761,1.01,.431,.04,iron)
   box(q,0xefe9d4,-4.8,2.35,k*1.725,1.11,1.34,.08)
   for(let j=0;j<3;j++)box(q,0x393e40,-4.8,2.477+j*.105,k*1.778,.88,.054,.046)
   box(q,hull,-3.72,4.99,2.69*k,.8,.47,.56,iron)
   egg(q,k>0?0xe71912:0x22f183,-3.77,4.98,2.94*k,.123,.134,.17,lit)
   for(let j=0;j<8;j++)rod(q,cream,[-.54,1.78+j*.39,.84*k],[-.54,1.78+j*.39,1.32*k],.029,iron)
   rod(q,steel,[-.54,1.68,k*.84],[-.54,4.95,k*.84],.044,iron)
   box(q,0x483f36,-.62,2.407,.04,.12,1.48,.799,'wood')
   box(q,brass,-.543,2.36,.29,.086,.071,.175,iron)
   box(q,tar,-.504,4.52,1.61*k,.316,.24,.461,iron,[0,0,-.44])
   box(q,c3(bright,3),-.404,4.419,1.61*k,.164,.068,.341,lit,[0,0,-.44])
   cyl(q,tar,-5.66,3.62,k*.93,.18,.86,.18)
   box(q,0x144f64,-5.64,4.03,k*.93,.11,.34,.51,lit)
   egg(q,bright,-1.55,4.76,1.09*k,.27,.057,.27,lit)
   // Stern gantry and rolled trawl.
   box(body,0xe4d8b7,7.29,4.14,k*2.19,.29,5.1,.29,iron,[0,0,-.145])
   rod(body,0x81776b,[5.64,1.69,k*2.16],[7.49,6.44,k*2.16],.101,iron)
   rod(body,tar,[7.62,6.56,k*2.13],[-2.32,8.76,0],.021,iron)
   rod(body,tar,[-2.26,8.34,0],[-7.77,3.17,k*.82],.022)
   cyl(q,0xd77522,6.85,2.72,1.77*k,.942,.105,.942,iron,[PI*.5,0,0])
   cyl(q,steel,6.85,2.72,1.93*k,.287,.48,.287,iron,[PI*.5,0,0])
   ring(q,0xee5524,-1.49,2.535,k*1.802,.339,.339,.35)
   for(let j=0;j<6;j++)ring(q,j<4?0xf04216:cream,-1.49,2.535,k*(1.81+j*.018),.32-.018*j,.32-.018*j,.36)
   for(let i=0;i<4;i++){
    let a=i*PI*.5
    box(q,white,-1.49+.28*sin(a),2.535+.28*cos(a),k*1.877,.081,.134,.093,'base',[0,0,-a])
   }
  }
  box(body,0xd7b789,7.63,6.58,0,.36,.34,4.71,iron)
  for(let i=-15;i<=15;i++)cyl(q,pick([0x18564b,0x21665e,0x28483c]),6.87,2.74,i*.113,r(.708,.817),.123,.77,'cloth',[PI/2,0,0])
  for(let i=0;i<86;i++){
   let a=r(-1.5,1.48)
   add(q,'e',pick([0xd66423,0xdba534,0xefa042]),6.87+.8*sin(a),2.74+.79*cos(a),r(-1.6,1.6),.083,.079,.084,'wet')
  }
  for(let k of sides)for(let i=0;i<3;i++){
   let x=(k>0?4.3:4.89)+i*.59,z=1.85*k
   add(q,'e',i%2?0xb5562a:0xe4c27b,x,2.01,z,.279,.373,.279)
   cyl(q,tar,x,2.36,z,.091,.134,.091)
  }
  box(q,0x403832,-3.43,3.23,0,5.15,.09,4.24)
  crew(q,-4.39,3.275,1.18,-PI*.427,.826)
  // Sloping chart table and binnacle, helm chair, engine repeater and radio leads.
  box(q,0x413225,-5.39,3.558,0,.91,.561,3.66,'wood')
  box(q,0x24303b,-5.21,3.89,.73,.57,.136,2.172,iron,[0,0,-.32])
  for(let j=0;j<5;j++){
   cyl(q,tar,-5.096,3.906,.086+j*.364,.094,.036,.094,iron,[0,0,-.32])
   cyl(q,0x90b4a5,-5.085,3.928,.086+j*.364,.079,.016,.079,lit,[0,0,-.32])
  }
  cyl(q,steel,-3.915,3.493,1.175,.063,.428,.063,iron)
  box(q,tar,-3.915,3.71,1.175,.518,.101,.564,'cloth')
  box(q,tar,-3.696,3.988,1.175,.123,.576,.545,'cloth',[0,0,-.116])
  for(let i=0;i<2;i++){
   let z=.87+1.07*i
   box(q,0x574237,-1.674,3.609,z,.913,.651,.802,'wood')
   box(q,0xe4d9be,-1.708,3.942,z,.787,.013,.764)
   box(q,tar,-1.73,4.173,z-.155,.619,.408,.088,iron,[.126,0,0])
   box(q,0x318489,-1.73,4.18,z-.098,.517,.342,.016,lit,[.126,0,0])
   for(let j=0;j<4;j++)box(q,0xa6e5a2,-1.856,4.253-j*.052,z-.069,.18+.073*(j%2),.015,.018,lit)
  }
  box(q,tar,-2.89,4.691,1.63,.54,.189,.33)
  path(q,tar,[[-3.06,4.7,1.78],[-3.07,4.51,1.79],[-2.916,4.286,1.82],[-2.787,4.316,1.82],[-2.733,4.69,1.81]],.012)
  cyl(body,cream,-2.35,7.03,0,.107,4.02,.107,iron)
  cyl(body,steel,-2.35,9.26,0,.028,2.84,.028,iron)
  for(let j=0;j<3;j++){
   let y=6.15+j*.91
   box(body,0xeae1c9,-2.35,y,0,.139,.106,3.02-j*.58,iron)
   for(let k of sides){
    cyl(q,tar,-2.35,y+.79,k*(1.4-.29*j),.021,1.57,.021,iron)
    cyl(q,bright,-2.35,y+.139,k*(1.4-.29*j),.065,.176,.065,lit)
   }
  }
  let radar=group(q,-3.94,5.91,0)
  box(radar,white,0,0,0,2.13,.17,.23,iron)
  animate(radar,t=>radar.rotation.y=t*2.33)
  cyl(body,white,-3.94,5.49,0,.203,.79,.203)
  cyl(body,tar,-1.31,5.77,-1.14,.3,1.56,.3,iron)
  cyl(body,0xbe7232,-1.31,5.94,-1.14,.313,.19,.313,iron)
  // Tyres hang from their own painter and react to the hull coming alongside.
  let tyres=[]
  for(let x of [-4.72,-.39,4.83])for(let k of sides){
   let u=(x+9.75)/19,b=beam(u),g=group(q,x,sheer(u),k*(b+.139))
   for(let h=0;h<7;h++){
    let a=.237+h*.017
    ring(g,0x181a1e,0,-.793,k*.022,a,a,.97)
   }
   for(let j=0;j<22;j++){
    let a=j*TAU/22
    box(g,0x282a2b,.36*sin(a),-.793+.36*cos(a),k*.034,.064,.023,.16,'base',[0,.23,-a])
   }
   for(let k of sides)rod(g,0xab996e,[0,0,0],[k*.116,-.58,.005],.023)
   tyres.push([g,x,k])
  }
  const glint=group(q,-5.51,4.36,2.324)
  egg(glint,c3(0xffd699,11.7),0,0,0,.107,.10,.047,lit)
  for(let j=0;j<3;j++)egg(glint,c3(0xffedcc,3),0,0,0,.49,.008,.015,lit,[0,0,j*PI/3+.12])
  animate(body,t=>{
   let d=t-174.68,v=hero?0:1
   if(berthed){
    body.position.set(14.5+.17*sin(t*.87),.067*cos(2.28*t),-45+.18*sin(t*.98))
    body.rotation.set(.021*sin(2*t),PI*.5+.075+.012*sin(t*1.3),.008*cos(2*t))
    glint.scale.setScalar(.021)
    for(let [g,x,k] of tyres)g.rotation.x=k*(-.106+.09*sin(2*t+x))
    return
   }
   body.position.set(hero?-.76*Math.tanh(d*.65)+.019*min(93,max(0,-d-2))**1.63:32-110*Math.tanh(d*.025),.059*sin(2.32*t+v*4.94),hero?3.37+.61*ss(1,-2.6,d)+.075*sin(t*2.93):16+.043*max(0,-d)**1.39)
   body.rotation.set(.024*sin(t*2.73+v),hero?-.014*sin(t*1.8):-.04,.009*sin(t*1.8+v))
   for(let [g,x,k] of tyres)g.rotation.x=k*(-.114+.088*sin(t*2.12+x)-.26*exp(-d*d*3.4)*abs(sin(6*d+1)))
   glint.scale.setScalar(.012+exp(-((d-1.285)**2)*52))
  })
  if(berthed){
   crew(q,1.12,1.65,.72,.58)
   crew(q,3.45,1.65,.017,-1.26)
   for(let k of sides)path(port,0xc5a46c,[[11.86,2.42,-45+k*5.72],[10.96,2.17,-45+k*6.56],[10.32,2.74,-45+k*8.01]],.044)
   for(let i=0;i<4;i++)crate(q,2.75,1.65,-1.65+i*.56,0x8a9886,true)
   return
  }
  let wash=local(port,0,0,0,680)
  for(let k of sides)for(let j=0;j<356;j++){
   let s=r(0,1),x=-8+s*37,z=k*(min(3.15,1.3+.35*(x+8))+max(0,x-4)*r(.07,.31)+r(-.24,.47))
   add(wash,'e',pick([0x97babb,0x9ebcbe,0x698a92,0xeffafa]),x,r(0,.06),z,r(.21,.96),r(.02,.11),r(.032,.18),'foam',[0,-k*.204,0])
  }
  animate(wash,t=>{wash.position.set(body.position.x,0,body.position.z);wash.scale.x=hero?.36+.64*ss(176,172,t):1;wash.scale.y=hero?.22+.38*ss(176,172,t):1})
  if(hero)workdeck(body,q)
  else{crew(q,1.4,1.65,.52,.35);crew(q,3.56,1.65,1.13,-.6)}
 }
 vessel(true);vessel(false);vessel(false,true)
 cyl(port,tar,6,2.62,-.63,.184,.45,.184,iron)
 cyl(port,0x7e8a89,6,2.868,-.63,.234,.071,.234,iron)
 for(let j=0;j<3;j++)ring(port,rope,6,2.59+j*.06,-.63,.208,.208,.41,'wet',[PI/2,0,0])
}

function workdeck(body,q){
 const g=local(body,0,0,0,62)
 // Capstan, banded drum, clutches, boss bolts and worn non-slip hatch.
 let winch=group(g,2.86,1.66,.71)
 box(g,0x2f4847,2.86,1.73,.71,.96,.13,.96,iron)
 for(let [h,w,d,c] of [[.13,.39,.19,tar],[.27,.336,.16,0xb26427],[.38,.404,.09,0xbac3bf],[.54,.26,.31,0x707d7e],[.73,.388,.099,steel],[.80,.28,.071,tar],[.86,.17,.13,0xc2793e]])cyl(winch,c,0,h,0,w,d,w,iron)
 for(let z of [.751,.785,.835])ring(winch,z>.8?0xf3a75a:0xa3aead,0,z,0,z>.8?.177:.375,z>.8?.177:.375,.137,iron,[PI/2,0,0])
 cyl(winch,0x664c32,0,.931,0,.141,.01,.141,iron)
 cyl(winch,0x9c9279,0,.941,0,.056,.022,.056,iron)
 box(winch,tar,0,.956,0,.071,.007,.014)
 for(let j=0;j<14;j++){
  let a=TAU*j/14
  cyl(winch,0xa4a492,.316*sin(a),.789,.316*cos(a),.026,.034,.026,iron)
  box(winch,0x495454,.35*sin(a),.282,.35*cos(a),.061,.153,.024,iron,[0,a,0])
 }
 for(let j=0;j<4;j++)ring(winch,j%2?0x168566:rope,0,.439+j*.064,0,.284,.284,.52,'wet',[PI/2,0,0])
 for(let s of sides)for(let k of sides)cyl(g,steel,2.86+s*.4,1.81,.71+k*.4,.032,.078,.032,iron)
 for(let j=0;j<5;j++)ring(g,0x268769,2.18,1.691+j*.051,1.19,.386-j*.019,.315,.391,'wet',[PI*.5,0,0])
 box(g,tar,.936,1.724,.773,1.32,.132,1.08,iron)
 box(g,0x86a49e,.936,1.805,.773,1.238,.054,1,iron)
 for(let i=0;i<16;i++)box(g,0x667976,.35+i*.078,1.837,.773,.018,.016,.95,iron)
 for(let s of sides){
  box(g,0xaf722f,.94+s*.44,1.811,1.293,.148,.06,.09,iron)
  for(let j=0;j<2;j++)crate(g,3.16,j*.344+1.67,-1.69+s*.29,0xc26228,true)
 }
 for(let j=0;j<3;j++)crate(g,-.066,1.65+j*.336,-1.65,0x296f8c,j===2)
 const man=figure(g,.93,1.66,-.15,{shirt:0xffa42a,pants:0xf77a12,shoes:0x273741,hair:0x664532,hairStyle:'crop',skin:0xf6b387,beard:true,build:1.06,longSleeves:true})
 // Knitted watch cap, turned-up brim, storm hood, reflective braces and buckles.
 egg(man.head,0x102939,0,.119,-.012,.137,.108,.152,cloth)
 cyl(man.head,0x203c4a,0,.097,-.006,.146,.061,.144,cloth)
 for(let i=0;i<45;i++){
  let a=i*TAU/45
  cyl(man.head,0x314753,.145*sin(a),.097,.144*cos(a)-.006,.003,.062,.003,cloth)
 }
 egg(man.root,0xe57316,0,1.385,-.134,.231,.114,.147,'cloth')
 for(let k of sides){
  path(man.root,tar,[[k*.129,1.36,-.106],[k*.137,1.472,0],[k*.128,1.406,.099],[k*.112,1.31,.13],[k*.098,1.19,.148]],.026,'cloth')
  rod(man.root,0xffe794,[k*.122,1.39,.116],[k*.111,1.316,.151],.021,'cloth')
  box(man.root,0x36352c,k*.104,1.23,.164,.057,.062,.018)
 }
 box(man.root,0xe9650c,0,1.086,.134,.289,.265,.048,cloth)
 box(man.root,0x9e421c,0,1.103,.163,.195,.088,.018,cloth)
 box(man.root,0xffa032,0,1.164,.174,.201,.04,.012,cloth)
 let start=174.39
 animate(g,t=>{
  let d=t-start,up=ss(-.47,-.11,d)*ss(.75,.27,d),kick=ss(-.12,.19,d)*ss(.68,.19,d),lean=ss(-.55,.02,d)*ss(.83,.22,d)
  man.root.position.set(.93-.116*lean,1.66-.043*up,-.15)
  man.root.rotation.z=.036*lean+.012*sin(t*2.6)
  man.head.rotation.set(.197+.114*up+.041*sin(t*3.1),.57-.39*ss(-.88,-.31,d)+.37*ss(.44,1.15,d),.026*sin(3*t))
  man.leg(-1,[-.145+.078*lean,.493,.068+.036*lean],[-.199+.116*lean,.043*up,-.012])
  man.leg(1,[.161,.493+.124*up,.11+.168*up+.099*kick],[.175+.115*lean,.244*up+.166*kick,.13-.199*up+.79*kick],-.28*kick)
  man.arm(-1,[-.299-.119*lean,1.14+.074*up,.053],[-.367-.228*lean,.906+.241*lean,.149+.19*up])
  man.arm(1,[.294+.089*lean,1.137+.075*up,-.103],[.37+.192*lean,.912+.164*lean,.106-.255*up])
  winch.rotation.y=9*ss(-.63,.81,d)+.14*sin(t*2.8)
 })
 const ice=new T.InstancedMesh(geos.p,mat('snow'),194),drops=new T.InstancedMesh(geos.e,mat('iron'),86)
 g.add(ice,drops)
 let chips=Array.from({length:ice.count},(_,j)=>{
  let x=r(.66,1.455),z=r(.34,.94),a=r(-.61,.64),s=r(.021,.061)
  ice.setColorAt(j,new T.Color(pick([0xffffff,0xa8cfe0,0x91c3d9,snow])))
  return [x,z,a,s,r(1.06,3.27),r(1.1,2.67),.013+(z-.31)*.24,r(.03,.11)]
 })
 let spray=Array.from({length:drops.count},(_,j)=>{
  drops.setColorAt(j,c3(pick([0x9ecddd,white,0xc3efff]),1.3))
  return [r(-.41,.43),r(0,TAU),r(.7,2.3),r(.005,.015)]
 })
 ice.frustumCulled=drops.frustumCulled=false
 animate(ice,t=>{
  const d=t-start
  chips.forEach(([x,z,a,s,v,w,offset,h],j)=>{
   // Include the step down to the deck in the ballistic flight. The boot's
   // impulse must clear the raised lip before a chip can fall below the cover.
   let u=max(0,d-offset),rise=1.85+h,rest=1.658+s*.68
   let v0=(w+sqrt(w*w+19.62*(rise-rest)))/9.81,t0=min(u,v0),t1=cl((u-v0)*5)
   let clear=(w+sqrt(w*w+19.62*(rise-1.84-s*.6)))/9.81
   let speed=max(v,(1.347+s-z)/(cos(a)*clear))
   let f=speed*(t0+.072*(1-(1-t1)**2)),X=x+sin(a)*f,Z=z+cos(a)*f
   let y=rise+w*t0-4.905*t0*t0+.038*sin(PI*t1)
   if(Z<1.64&&X>1.77)X=1.77-.26*(X-1.77)
   if(Z>2.61){Z=2.61-(Z-2.61)*.24}
   if(X<.11)X=.11
   tmp.position.set(X,y,Z);tmp.rotation.set(a+t0*19,j+t0*16,h*42-t0*24);tmp.scale.set(s,s*.81,s*1.19);tmp.updateMatrix();ice.setMatrixAt(j,tmp.matrix)
  })
  spray.forEach(([offset,a,v,s],j)=>{
   let age=d-offset,u=min(.557,max(0,age)),w=.36+v*u
   tmp.position.set(2.86+sin(a)*w,2.343+1.58*u-4.905*u*u,.71+cos(a)*w)
   tmp.rotation.set(.51,a,0);tmp.scale.setScalar(age>=0&&age<.557?s:.00001);tmp.scale.y*=1.8
   tmp.updateMatrix();drops.setMatrixAt(j,tmp.matrix)
  })
  ice.instanceMatrix.needsUpdate=drops.instanceMatrix.needsUpdate=true
 })
 // A travelling loop comes off the green coil, snaps clear of the hatch and tightens to the bollard.
 const N=146,cord=new T.InstancedMesh(geos.l,mat('wet'),N*3)
 g.add(cord);cord.frustumCulled=false
 for(let j=0;j<N*3;j++)cord.setColorAt(j,new T.Color([0x45d197,0x078b59,0x20aa81][j%3]))
 const pt=V(),delta=V(),last=[V(),V(),V()],boll=V(),quat=new T.Quaternion()
 animate(cord,t=>{
  let d=t-start,pull=ss(-.34,.44,d),recoil=sin(max(0,d-.245)*23)*exp(-6*max(0,d-.245)),lift=sin(PI*pull)
  boll.set(6,2.68,-.63).sub(body.position).applyQuaternion(quat.copy(body.quaternion).invert()).lerp(pt.set(4.6,2.52,-2.79),ss(171,168,t))
  for(let i=0;i<=N;i++){
   let s=i/N
   if(s<.66){
    let f=s/.66,a=f*TAU*(1.4-.94*pull),u=ss(.15,1,f),w=(1-.71*pull)*sin(PI*f)
    pt.set(mix(2.475,3.17,f)+.47*w*sin(a),mix(1.91,2.26,u)+sin(PI*f)*(.76*lift+.142*recoil-.13*(1-pull)),mix(1.172,.71,f)+.8*w*cos(a))
   }else if(s<.86){
    let f=(s-.66)/.2
    pt.set(mix(3.17,4.66,f),mix(2.26,2.52,f)+(.35*lift-.146)*sin(PI*f),mix(.71,-2.87,f))
   }else {
    let f=(s-.86)/.14
    pt.set(mix(4.66,boll.x,f),mix(2.52,boll.y,f)-(.37-.31*pull)*sin(f*PI),mix(-2.87,boll.z,f))
   }
   for(let j=0;j<3;j++){
    let a=i*.86+j*TAU/3
    delta.set(pt.x+.019*sin(a),pt.y+.018*cos(a),pt.z+.012*sin(a))
    if(i){
     let prev=last[j],l=prev.distanceTo(delta)
     tmp.position.lerpVectors(prev,delta,.5);tmp.scale.set(.023,l+.009,.023)
     tmp.quaternion.setFromUnitVectors(Y,delta.sub(prev).normalize());tmp.updateMatrix()
     cord.setMatrixAt((i-1)*3+j,tmp.matrix)
    }
    last[j].set(pt.x+.019*sin(a),pt.y+.018*cos(a),pt.z+.012*sin(a))
   }
  }
  cord.instanceMatrix.needsUpdate=true
 })
}

// The upper room of the net loft on the eastern island.
// Facing the sound with the E10 at the back. Ground positions here are measured from the window wall.
function kitchen(port){
 const shell=group(port,231,3.88,-168),p=local(shell,0,0,0,84)
 let ochre=0xbf401d,navy=0x265361,honey=0xe7aa6d,ivory=0xffeac4
 const B=(...args)=>box(p,...args),W=(...args)=>box(p,...args,'wood')
 box(shell,0x685645,0,-.19,3.28,6.62,.33,6.81,'wood')
 box(shell,ochre,0,.443,0,6.58,.886,.165,'wood')
 box(shell,ochre,0,2.69,0,6.58,.72,.165,'wood')
 for(let k of sides){
  box(shell,ochre,k*2.365,1.609,0,1.85,1.46,.165,'wood')
  box(shell,ochre,k*3.237,1.51,3.31,.156,3.02,6.77,'wood')
  box(shell,ochre,k*1.934,1.51,6.6,2.75,3.02,.19,'wood')
  box(shell,0x34383e,k*1.815,4,3.29,4.37,.21,7.5,iron,[0,0,-k*.574])
  box(shell,snow,k*1.815,4.16,3.29,4.38,.156,7.55,'snow',[0,0,-k*.574])
  for(let i=0;i<3;i++)cyl(shell,0x483935,k*2.97,-4.8,.22+3*i,.174,9.32,.174,'wood')
 }
 add(shell,'n9gable',ochre,0,3,3.3,6.46,2.14,6.65,'wood')
 box(shell,ochre,0,2.58,6.6,1.13,.91,.19,'wood')
 box(shell,0x993c1d,.523,1.04,7.14,.086,2.08,1.11,'wood')
 box(shell,0x96785f,0,-.085,7.56,2.52,.165,2.11,'wood')
 for(let j=0;j<3;j++)box(shell,0x9c8061,0,-.154-j*.098,8.61+j*.28,2.18,.156,.32,'wood')
 for(let j=0;j<22;j++){
  let y=.071+j*.136,c=c3(honey,r(.85,1.28))
  for(let k of sides)W(c,k*3.13,y,3.29,.061,.133,6.48)
  if(y>.918&&y<2.32){for(let k of sides)W(c,k*2.29,y,.106,1.70,.132,.055)}else W(c,0,y,.106,6.27,.132,.055)
 }
 for(let j=0;j<32;j++)W(c3(0xb57747,r(.83,1.28)),-3.06+j*.197,-.029,3.33,.194,.059,6.58)
 W(0x784329,0,2.99,3.3,6.37,.101,6.63)
 for(let i=0;i<6;i++)W(0x804729,0,2.83,.241+i*1.2,6.31,.23,.16)
 for(let k of sides){
  W(0x8a492e,k*3.01,1.46,.234,.18,2.91,.171)
  W(0x8e4d30,k*1.61,1.53,.194,.18,2.36,.14)
  W(ivory,k*1.469,1.6,.104,.12,1.642,.265)
 }
 W(ivory,0,2.35,.129,3.09,.126,.249)
 W(ivory,0,.896,.158,3.2,.11,.376)
 W(ivory,0,1.62,.053,.078,1.45,.181)
 // Hinged casement, the sash stays open until closed. The right pane is fogged on the kitchen side.
 let sash=group(p,-1.416,0,.021)
 for(let j=0;j<2;j++){
  let a=j?p:sash,c=.704
  for(let k of sides){
   box(a,ivory,c+k*.663,1.616,.026,.058,1.39,.096,'wood')
   box(a,ivory,c,1.613+.674*k,.026,1.37,.049,.097,'wood')
  }
  box(a,ivory,c,2.016,.027,1.36,.045,.099,'wood')
  box(a,ivory,c,2.161,.027,.035,.263,.08,'wood')
 }
 box(sash,0x91b8c9,.701,1.624,0,1.29,1.31,.018,glass)
 box(sash,brass,1.326,1.44,.111,.054,.163,.095,iron)
 rod(sash,brass,[1.326,1.48,.166],[1.192,1.48,.17],.023,iron)
 const pane=new T.Mesh(new T.PlaneGeometry(1.32,1.34),custom(`
 varying vec2 uvP;void main(){uvP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`
 varying vec2 uvP;uniform float tm;uniform sampler2D seedTex;
 void main(){
 vec2 v=uvP+vec2(.141,.096);
 float t=mod(tm-173.57,18.);
 float w=smoothstep(0.,1.65,t);float a=mod(atan(v.y,v.x)+1.571,6.28318);
 float rough=texture2D(seedTex,uvP*.574).r;
 float sweep=smoothstep(a-.38,a+.04,w*6.284);
 float edge=length(v)+.012*(rough-.5)+.0013*sin(a*149.);
 float wipe=(1.-smoothstep(.185,.224,edge))*sweep*(1.-smoothstep(6.,17.,t));
 float smudge=.081*sin(length(v)*812.)*wipe;
 float rim=smoothstep(.216,.22,edge)*(1.-smoothstep(.22,.229,edge))*sweep;
 float opacity=.54+.087*rough+.18*smoothstep(.43,.65,max(abs(uvP.x),abs(uvP.y)));
 gl_FragColor=vec4(vec3(.54,.688,.732)+.13*rim,opacity*(1.-.91*wipe)+.051*smudge+.29*rim);
 }`,{},true))
 p.add(pane);pane.position.set(.703,1.616,.044);pane.renderOrder=5
 let drops=group(p)
 for(let i=0;i<348;i++){
  let a=r(0,TAU),d=r(.226,.649),s=r(.00095,.0047)
  let x=.562+d*cos(a),y=1.52+d*sin(a);if(x<.087||y<1.006)continue
  add(drops,'e',0xd2e9ea,x,y,.058,s,s*1.52,s,'glass')
 }
 let cook=figure(p,1.08,.008,.622,{yaw:-2.86,shirt:0xa9381d,skin:0xffbf8b,pants:0x254754,hair:0x72412d,hairStyle:'bun',longSleeves:true,build:1.06})
 let patch=group(p)
 egg(patch,0xd4bf8e,0,0,0,.092,.109,.024,'cloth')
 for(let k of sides)box(patch,0xb7432a,.054*k,0,.016,.01,.157,.017,cloth)
 let running=group(p)
 egg(running,0xb7dcea,0,0,0,.0049,.012,.0043,iron)
 for(let k of sides){
  path(cook.root,0xffdfac,[[k*.141,1.427,-.075],[k*.132,1.472,-.048],[k*.088,1.402,-.121],[k*.03,1.271,-.147],[-k*.046,1.143,-.159],[-k*.097,1.028,-.167]],.017,cloth)
  ring(cook.root,0xffe7bb,k*.042,1.023,-.186,.044,.025,.093,cloth,[0,0,k*.41])
  rod(cook.root,0xffdfac,[0,1.034,-.197],[.074*k,.881,-.191],.014,cloth)
  box(cook.root,0xffdfac,k*.111,1.032,-.146,.192,.05,.033,cloth)
 }
 // Red gingham curtains drawn towards the frame, turned rings on the rod.
 rod(p,0x633523,[-1.92,2.54,.314],[1.92,2.54,.314],.029,'wood','c')
 for(let k of sides){
  egg(p,brass,k*1.949,2.54,.314,.067,.067,.067,iron)
  let curtain=group(p,k*1.45,2.48,.31)
  for(let i=0;i<7;i++)ring(p,brass,k*1.45+(i-3)*.085,2.5,.31,.064,.064,.061,iron,[0,PI/2,0])
  grid(curtain,70,56,(u,v,i,j)=>{
   let w=1-.59*sin(PI*v),x=(u-.5)*w*.71+k*.097*sin(PI*v)
   return [x,-v*1.64+.019*cos(u*TAU*6)*v,.063*sin(u*TAU*6)*w,(floor(i/4)+floor(j/3))%2?0xa82221:i%8<4?0xffe5be:0xd95435]
  },red,cloth)
  rod(p,0x8b3836,[k*1.39,1.61,.37],[k*1.73,1.61,.37],.039,cloth)
  animate(curtain,t=>{let flow=operated[9]?ss(0,1,t-operatedAt[9]):0
   curtain.rotation.x=-(.007+flow*(k<0?.129:.033))*(1.2+.6*sin(8.31*t)+.2*sin(13*t))
  })
 }
 animate(sash,t=>{
  let st=operatedAt[9],open=operated[9]?ss(0,1.25,t-st):st<0?0:ss(1.25,0,t-st)
  sash.rotation.y=-open*1.23
  let u=mod(t-173.57,18),w=ss(0,1.65,u),a=w*TAU-PI/2,dist=.148
  let x=.562+cos(a)*dist,y=1.52+sin(a)*dist,hold=ss(17.1,17.89,u)+ss(2.77,1.68,u)
  x=mix(.76,x,hold);y=mix(1.082,y,hold)
  patch.position.set(x,y,.089+.346*(1-hold));patch.rotation.z=a*.55
  let dx=x-1.08,dz=patch.position.z+.069-.622,C=cos(-2.86),S=sin(-2.86)
  cook.arm(1,[.353+.039*sin(a),1.237+.13*sin(a),.191],[C*dx-S*dz,y-.021,S*dx+C*dz],.43)
  cook.arm(-1,[-.281,1.18,.113],[-.34,.956,.349])
  cook.head.rotation.set(.18+.075*cos(a),.285+.17*hold,.036*sin(t*2))
  running.position.set(.458,1.316-.346*ss(.83,2,u),.069)
  running.scale.setScalar(.018+ss(.26,.81,u)*ss(2.25,1.94,u))
 })
 // Narrow cast-iron range, enamelled kettle, open firebox, cod stew.
 let ironBlue=0x283038
 B(ironBlue,-2.34,.433,.722,1.1,.742,.86,iron)
 B(0x454340,-2.34,.825,.705,1.16,.081,.89,iron)
 B(0x140f0b,-2.34,.524,1.18,.851,.434,.05)
 B(c3(0xff6715,1.36),-2.34,.525,1.213,.72,.303,.036,lit)
 for(let i=0;i<16;i++)cone(p,pick([0xffba48,0xf1430c,0xfe971d]),-2.66+i*.041,.487,1.239,.047,r(.112,.32),.025,lit,[0,0,r(-.23,.23)])
 for(let i=-3;i<=3;i++)B(ironBlue,-2.34+i*.097,.505,1.251,.017,.366,.021,iron)
 for(let i=-1;i<=1;i++)cyl(p,brass,-2.32+.28*i,.734,1.204,.044,.084,.044,iron,[PI/2,0,0])
 cyl(p,ironBlue,-2.68,1.995,.409,.128,2.29,.128,iron)
 for(let y of [1.121,1.72,2.21,2.8])cyl(p,brass,-2.68,y,.409,.145,.045,.145,iron)
 cyl(p,0xb32216,-2.11,1.003,.755,.204,.276,.204,iron)
 cyl(p,white,-2.11,1.148,.755,.215,.023,.215,iron)
 cyl(p,0xe9c388,-2.11,1.164,.755,.189,.024,.189)
 for(let i=0;i<33;i++){
  let a=r(0,TAU),d=r(0,.146)
  rock(p,pick([0xe97432,ivory,0xfbd696,0x40672f]),-2.11+d*cos(a),1.186,.755+d*sin(a),.025,.014,.031)
 }
 rod(p,pine,[-2.15,1.13,.74],[-2.01,1.47,.65],.02,'wood')
 egg(p,0x559387,-2.56,.997,.828,.173,.137,.168,iron)
 cyl(p,tar,-2.56,1.13,.828,.113,.041,.113,iron)
 ring(p,tar,-2.56,1.14,.828,.133,.179,.153,iron)
 rod(p,0x589587,[-2.697,1,.828],[-2.849,1.13,.828],.041,iron)
 steamPot(p)
 // Tin sink, copper tap and crocks.
 W(navy,2.22,.431,.598,1.69,.86,.896)
 W(honey,2.22,.881,.589,1.76,.094,.939)
 for(let i=0;i<3;i++){
  W(0x366473,1.671+i*.55,.462,1.07,.524,.74,.069)
  rod(p,brass,[1.703+i*.55,.68,1.125],[1.831+i*.55,.68,1.125],.019,iron)
 }
 B(steel,2.22,.932,.59,1.02,.033,.674,iron)
 B(0x4c6463,2.22,.954,.59,.93,.018,.581,iron)
 path(p,brass,[[2.27,.95,.291],[2.27,1.31,.291],[2.27,1.36,.346],[2.27,1.36,.54],[2.27,1.28,.56]],.026,iron)
 for(let i=0;i<2;i++){
  let y=1.59+i*.557
  W(0x904d29,2.421,y,.343,1.19,.061,.367)
  for(let j=0;j<5;j++){
   let x=1.977+j*.22,h=r(.1,.25)
   cyl(p,pick([0xfadbab,0x87a99c,0xdb6742,0x8099ab]),x,y+.03+h/2,.329,.079,h,.079,iron)
   cyl(p,brass,x,y+.044+h,.329,.082,.028,.082,iron)
   cyl(p,ivory,x,y+.031+h/2,.329,.081,.068,.081)
  }
 }
 // Corner bench and a table for two, inlaid stars, breadboard and coffee.
 W(0x904e2c,-.413,.445,.477,2.18,.098,.49)
 for(let x of [-1.309,.471])W(0x73432d,x,.233,.477,.108,.45,.441)
 for(let i=0;i<3;i++)B(i%2?0xaa3e2a:navy,-1.097+.652*i,.536,.481,.603,.094,.423,cloth)
 W(0x9d552d,-.62,.783,1.928,2.11,.108,1.02)
 for(let k of sides)for(let s of sides)W(0x8e522b,-.62+.919*k,.382,1.92+.403*s,.098,.746,.114)
 for(let i=0;i<31;i++){
  let x=-1.13+.021*i,cc=i%7<3?0x982b23:0xe3c6a2
  B(cc,x,.842,1.922,.0212,.008,1.034,cloth)
  B(cc,x,.737,2.438,.0212,.213,.01,cloth)
 }
 for(let i=0;i<12;i++)B(0xc8644a,-.814,.848,1.422+.088*i,.644,.004,.018,cloth)
 W(0xd1a069,-.84,.868,1.991,.558,.037,.29)
 egg(p,0xb36424,-.94,.951,1.977,.154,.092,.119)
 for(let j=0;j<6;j++)add(p,'e',0xf0bc73,-.817+.038*j,.924,1.995,.022,.073,.086,'base',[0,0,-.51])
 for(let x of [-1.34,.006]){
  cyl(p,ivory,x,.86,1.859,.147,.021,.147,iron)
  cyl(p,x<0?red:ivory,x,.938,1.859,.079,.136,.079,iron)
  cyl(p,0x48271a,x,1.008,1.859,.069,.003,.069)
  ring(p,ivory,x+.077,.946,1.859,.047,.044,.13,iron)
 }
 rod(p,tar,[-.64,2.861,1.909],[-.64,2.16,1.909],.008)
 cone(p,0xb32f21,-.64,2.063,1.909,.251,.184,.251,iron)
 cyl(p,c3(0xffd48a,2.34),-.64,1.965,1.909,.227,.019,.227,lit)
 egg(p,c3(0xffe5ad,3.25),-.64,1.923,1.909,.061,.079,.061,lit)
}

function weather(p){
 // Two banks of breaking maritime cloud. Curl noise is advected along the wall of peaks.
 function veil(x,y,z,w,h,a,alpha,drift){
  let m=custom(`
  varying vec2 at;
  void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`
  uniform sampler2D seedTex;
  uniform float tm,amount,rate,seed;
  varying vec2 at;
  float N(vec2 v){return texture2D(seedTex,v/512.).r;}
  void main(){
   vec2 uv=at-.5;
   vec2 q=uv*vec2(11.,4.1)+seed+vec2(-.088, .034)*tm*rate;
   float a=N(q*.47)+.5*N(q)+.23*N(q*2.21)+.115*N(q*4.35)+.061*N(q*8.81);
   float w=smoothstep(.68,1.32,a)*smoothstep(.0,.38,.5-abs(uv.x))*smoothstep(.0,.4,.5-abs(uv.y));
   vec3 color=mix(vec3(.179,.253,.347),vec3(.62,.72,.84),smoothstep(.62,1.45,a));
   gl_FragColor=vec4(color,amount*w);
  }`,{amount:{value:alpha},rate:{value:drift},seed:{value:r(0,256)}},true)
  let patch=new T.Mesh(new T.PlaneGeometry(w,h),m)
  m.name="mist-snow";patch.renderOrder=3;p.add(patch);patch.position.set(x,y,z);patch.rotation.y=a
 }
 veil(-381,146,-566,1260,178,-.15,.64,.66)
 veil(166,273,-773,1190,182,.21,.49,1)
 veil(302,68,-447,1107,156,.14,.59,.45)
 veil(-116,32,-145,359,107,-.4,.32,2.4)
 veil(-118,16,-18,335,43,-.27,.22,4.1)
 // A sheared, narrow snow shower crosses the fishing station. World coordinates determine every flake.
 const count=15950,field=new T.BufferGeometry(),pos=new Float32Array(count*3)
 for(let i=0;i<count;i++){pos[3*i]=rand();pos[3*i+1]=rand();pos[3*i+2]=rand()}
 field.setAttribute('position',new T.BufferAttribute(pos,3))
 let flakes=new T.Points(field,custom(`
 uniform float tm;
 varying float op;
 void main(){
  float t=tm-174.;
  vec3 r=position;
  vec3 q=fract(r+t*vec3(.071,-.057,.046));
  vec3 p=q*vec3(165.,40.,79.)-vec3(126.,.18,50.);
  p.x+=sin(p.z*.91+tm)*.43;
  p.z+=p.y*.28+2.6*sin(2.*r.z+r.x*8.+tm*.93);
  vec4 v=modelViewMatrix*vec4(p,1.);
  op=(.33+.53*r.y)*smoothstep(.0,.21,q.z)*smoothstep(.0,.21,1.-q.z)*smoothstep(.0,.15,q.x)*smoothstep(.0,.17,1.-q.x);
  op*=smoothstep(.76,5.,-v.z)*(1.-smoothstep(115.,220.,-v.z));
  gl_PointSize=clamp((11.+64.*r.y)/(-v.z),1.,9.);
  gl_Position=projectionMatrix*v;
 }`,`
 varying float op;
 void main(){
  vec2 p=gl_PointCoord-.5;
  float f=length(vec2(p.x,p.y*1.73-.79*p.x));
  gl_FragColor=vec4(.77,.88,.982,op*(1.-smoothstep(.1,.51,f)));
 }`,{},true))
 flakes.frustumCulled=false;flakes.renderOrder=8;local(p,0,0,0,297).add(flakes)
 // White-tailed sea eagle. From shoulder through elbow and wrist to staggered primaries.
 let bird=local(p,0,0,0,800),chest=0x503927
 egg(bird,chest,0,0,0,.136,.13,.341,'cloth')
 egg(bird,0x8d714f,0,.063,.264,.109,.111,.179,cloth)
 egg(bird,0xd59226,0,.053,.421,.049,.042,.089)
 cone(bird,0xc88423,0,.029,.487,.025,.071,.023,'base',[PI,0,0])
 for(let j=-4;j<=4;j++)add(bird,'e',0xede7d4,j*.028,-.016,-.325,.047,.025,.216-abs(j)*.011,'cloth',[0,-j*.074,0])
 let wings=[]
 for(let s of sides){
  egg(bird,0x1a1913,.088*s,.087,.332,.014,.015,.017)
  let arm=group(bird,.092*s,.037,.063),elbow=group(arm,.34*s,0,-.027),wrist=group(elbow,.354*s,.009,.079)
  add(arm,'e',0x533926,.177*s,0,-.072,.235,.066,.237,cloth)
  add(elbow,'e',0x634832,.181*s,0,-.047,.236,.054,.252,cloth,[0,-s*.24,0])
  add(wrist,'e',0x59412c,.144*s,0,-.096,.212,.042,.196,cloth,[0,s*.27,0])
  for(let j=0;j<10;j++)add(j<5?arm:elbow,'e',j%2?0x46332a:0x382723,s*(.037+(j%5)*.068),-.011,-.193,.058,.018,.175,cloth,[0,-s*.19,0])
  for(let j=0;j<9;j++)add(wrist,'e',0x2c2422,(.10+.017*j)*s,-.022,-.238+.035*j,.047,.017,.232+.025*sin(j*.51),cloth,[0,-s*(.09+j*.19),0])
  wings.push([s,arm,elbow,wrist])
 }
 animate(bird,t=>{
  let d=mod(t-171.91,34),a=TAU*d/34,phase=TAU*3*cl(d/2.46),lift=ss(0,.12,d)*ss(2.46,2.31,d)
  bird.position.set(-7+58*sin(a-.26),5.1+4.4*ss(0,2.46,d)*ss(34,29,d)+8.34*(1-cos(a))-.137*lift*sin(phase),24+48*(1-cos(a-.26)))
  bird.rotation.set(-.126*lift,atan2(58*cos(a-.26),48*sin(a-.26)),-.22+.14*lift)
  for(let [s,arm,elbow,wrist] of wings){
   arm.rotation.z=s*(.129+lift*.849*cos(phase))
   elbow.rotation.z=s*(.043+.33*lift*cos(phase-.91))
   wrist.rotation.z=s*(-.114+.47*lift*cos(phase-1.42))
   wrist.rotation.y=s*(.11+.26*lift*sin(phase))
  }
 })
 const flock=local(p,0,0,0,1280)
 for(let j=0;j<5;j++){
  let mass=group(flock)
  for(let i=0;i<11;i++){
   let x=r(-38,38),y=r(-4,13),z=r(-23,23)
   add(mass,'e',white,x,y,z,.113,.099,.298)
   for(let k of sides)add(mass,'e',0xd1d4d5,x+k*.286,y+.081,z,.372,.037,.151,'cloth',[0,k*.177,r(-.24,.24)+.245*k])
  }
  animate(mass,t=>{let a=t*.069+j*1.26;mass.position.set(187*sin(a),22+6.5*sin(a*3.08),-83-107*cos(a));mass.rotation.y=PI/2-a})
 }
}

function steamPot(p){
 // Nested filaments with independent rise and curl. The open window shears them towards the stove.
 const wind={value:0}
 for(let j=0;j<3;j++){
  const g=grid(p,24,26,(u,v)=>[cos(u*TAU),v,sin(u*TAU)],white,mist)
  g.position.set(-2.11,1.184,.755)
  g.material=custom(`
   uniform float tm,breeze,off;
   varying vec3 fil;
   void main(){
    fil=position;float v=position.y;
    float a=v*8.-tm*2.2+off;
    float rad=(.044+.094*v)*(.86+.24*sin(a*1.11));
    vec3 q=vec3(position.x*rad-v*(.11+.41*breeze)+.044*cos(a)+.039*sin(off*3.),.722*v,
     position.z*rad+.044*sin(a)+.126*breeze*v);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
   }`,`
   varying vec3 fil;uniform sampler2D seedTex;uniform float tm,off;
   void main(){
    float i=texture2D(seedTex,(fil.xy*vec2(1.7,4.1)+fil.z*.66+vec2(off,-tm*1.46))/512.).g;
    float A=(1.-smoothstep(.085,1.,fil.y))*smoothstep(.02,.13,fil.y);
    gl_FragColor=vec4(vec3(.81,.765,.719),(.033+.145*i)*A*(1.-abs(fil.x)));
   }`,{breeze:wind,off:{value:2.09*j}},true)
  g.renderOrder=7
 }
 animate(p,t=>{wind.value=operated[9]?ss(0,1,t-operatedAt[9]):0})
 // Brass hook rail, ladle bowls and shallow copper pan.
 rod(p,brass,[-2.53,2.28,.236],[-1.72,2.28,.236],.017,iron,'c')
 for(let j=0;j<4;j++){
  let x=-2.461+j*.188,y=1.89-.098*(j%2)
  ring(p,brass,x,2.284,.237,.034,.034,.052,iron,[0,PI/2,0])
  rod(p,j===3?0xcc8c4c:steel,[x,2.265,.252],[x,y,.266],j===3?.024:.013,iron)
  egg(p,j===3?0xc47839:0x88989c,x,y-.064,.26,j===3?.132:.057,j===3?.131:.071,.038,iron)
 }
 for(let j=0;j<108;j++){
  let a=r(0,TAU),u=r(-1,1),f=sqrt(1-u*u)
  add(p,'e',pick([0xffdf95,0xe8b56c,0x8c4b20]),-.94+.154*cos(a)*f,.951+.091*sin(a)*f,1.977+.119*u,.006,.0025,.0029,'wood',[0,a,a])
 }
 for(let x of [-1.34,.006])for(let i=0;i<5;i++){
  ring(p,x<0?0xffeac4:0x265361,x,.959+i*.003,1.859,.08,.08,.028,iron,[PI/2,0,0])
 }
}

function outfits(p){
 const q=local(p,0,0,0,218)
 // Snow sloughs, drainage marks and a spread of gravel along both wheel tracks.
 for(let j=0;j<1850;j++){
  let x=r(-108,-38),s=sign(),z=-24.46+s*r(2.21,4.11),w=r(.012,.111)
  rock(q,pick([0x46473e,0x525047,0x6e6256,0xc2cdc9,0xedf4f7]),x,2.367,z,w,.32*w,w*.73,'terrain',[0,r(0,5),r(-.2,.2)])
 }
 for(let s of sides)for(let j=0;j<335;j++){
  let x=r(-112,-35),z=-24.46+s*r(3.12,4.15),w=r(.096,.48)
  rock(q,pick([0xc0cbd2,snow,0xdfe9ea]),x,2.38,z,w,w*.39,w*1.23,'snow',[r(-.3,.3),r(0,5),r(-.3,.3)])
 }
 // A worker heads up the lane, stepping out of the wheel rut. The heel and
 // tread of each boot share the same heading, with a gap at the instep.
 for(let i=0;i<44;i++){
  let k=i%2?1:-1,phase=.297*i+.37
  let x=-49.93-.596*i+.073*sin(i*.71),z=-25.97+k*(.118+.018*sin(1.79*i))+.224*sin(phase)
  let a=.113*cos(phase)+k*.109+.04*sin(i*2.28)
  const X=d=>x+d*cos(a),Z=d=>z-d*sin(a)
  add(q,'e',0x504a44,X(-.052),2.364,Z(-.052),.087,.003,.056,'asphalt',[0,a,0])
  add(q,'e',0x4d4641,X(.086),2.364,Z(.086),.048,.003,.046,'asphalt',[0,a,0])
  for(let t of [-.105,-.074,-.043,-.012,.067,.099])box(q,0x373331,X(t),2.368,Z(t),.015,.002,t>.04?.071:.085,'asphalt',[0,a,0])
 }
 // Firewood under the eaves and green wheelie bins on collection day.
 for(let i=0;i<10;i++){
  let x=-37.9-i*10.88,z=-18.97
  for(let a=0;a<9;a++)for(let b=0;b<5;b++){
   let X=x+a*.128+.056*(b%2),d=r(.046,.067),Z=z+r(-.06,.06),y=2.438+.112*b
   cyl(q,pick([0x603d27,0x643d24,0x483427]),X,y,Z,d,.48,d,'wood',[PI/2,0,0])
   cyl(q,0xdca466,X,y,Z-.242,d*.79,.012,d*.84,'wood',[PI/2,0,0])
  }
  for(let k of sides){
   let X=x+1.9+.316*k,Z=z-.226
   box(q,0x30605a,X,2.852,Z,.525,.933,.574)
   box(q,k<0?0x264044:0x236f6a,X,3.347,Z,.581,.084,.606)
   box(q,0xe4dac2,X,3.13,Z-.292,.221,.112,.014)
   for(let s of sides)cyl(q,tar,X+.227*s,2.429,Z+.244,.096,.103,.096,'base',[0,0,PI/2])
  }
 }
 // Timber rack splices, lower ties and salt-white knots at the tail ends.
 for(let x of [-56,-65.44,-112]){
  for(let j=0;j<5;j++)for(let k of sides){
   let X=x-4+j*2,Z=-31.05+k*1.485
   for(let h=0;h<4;h++)ring(q,0xb8a989,X,3.538+h*.027,Z-k*.012*h,.106,.106,.203,'cloth',[1.15*k,0,0])
  }
  for(let k of sides)for(let s of sides)rod(q,0x805637,[x+s*4,2.53,-31.05+k*1.935],[x,3.905,-31.05+k*1.34],.053,'wood')
 }
 // Dockside hose station and gantry scales, yellow bump posts, three pallets of insulated tubs.
 for(let [x,z] of [[-3.85,-2.56],[4.3,-4.9],[-28,-2.14],[-74,-3.2],[7.96,-37],[7.96,-66]]){
  for(let i=0;i<8;i++)box(q,pine,x-.663+i*.19,2.522,z,.153,.065,1.104,'wood')
  for(let i of [-.395,0,.395])box(q,0x62432c,x,2.446,z+i,1.55,.103,.123,'wood')
  for(let j=0;j<2;j++)for(let k of sides){
   let X=x+.371*k,Y=2.553+j*.519
   box(q,0x358799,X,Y+.258,z,.708,.509,.99)
   for(let s of sides){
    box(q,0x8ab0b8,X,Y+.443,z+s*.497,.71,.064,.017)
    box(q,0xdcd3ad,X,Y+.265,z+s*.505,.342,.17,.021)
    box(q,0x275764,X+s*.319,Y+.216,z,.049,.419,1.026)
   }
   box(q,0xcfcebd,X,Y+.517,z,.72,.057,1.009)
  }
 }
 for(let j=0;j<4;j++){
  let x=-4+j*7
  cyl(q,0xc07e2a,x,2.924,-.94,.102,1.023,.102,iron)
  for(let k=0;k<3;k++)cyl(q,tar,x,2.925+.138*k,-.94,.107,.069,.107,iron)
 }
 // Mark the handling bay with stair rails, a life buoy and coiled hose on its bracket.
 for(let x of [-2.46,8.47]){
  box(q,tar,x,3.19,-6,.107,1.62,.107,iron)
  for(let j=0;j<9;j++)ring(q,x<0?0xe95521:0x478578,x,3.56,-5.87,.376-.011*j,.376-.011*j,.422,'wet')
  for(let j=0;j<4;j++){
   let a=j*PI/2
   box(q,0xf1e5cc,x+.33*sin(a),3.56+.33*cos(a),-5.839,.066,.143,.068,'cloth',[0,0,-a])
  }
 }

 // Norwegian ensign, sewn from three cloths on the return pier.
 let mast=group(q,9.8,2.4,-18)
 cyl(mast,white,0,4.56,0,.073,9.12,.073,iron)
 egg(mast,gold,0,9.14,0,.097,.095,.097)
 for(let [x0,x1,y0,y1,c,dz] of [[0,22,0,16,0xb52b21,0],...sides.flatMap(s=>[[6,10,0,16,white,s*.009],[0,22,6,10,white,s*.009],[7,9,0,16,0x163f6d,s*.017],[0,22,7,9,0x163f6d,s*.017]])]){
  let flag=grid(mast,24,10,(u,v)=>{let X=mix(x0,x1,u)*.117,Y=mix(y0,y1,v)*.117
   return [X,8.91-Y-.17*X,.14*sin(5.11*X+Y)*X*.51+dz]},c,cloth)
  let pos=flag.geometry.attributes.position,orig=pos.array.slice()
  animate(flag,t=>{for(let j=0;j<pos.count;j++)pos.setZ(j,orig[3*j+2]+sin(t*6.1-orig[j*3]*4.3)*.061*orig[j*3]);pos.needsUpdate=true})
 }
 // Marine walk under the arched road and up to the next hamlet.
 for(let j=0;j<31;j++){
  let z=-133+j*2.19,x=-93+.12*j+.023*j*j,y=harbour(x,z)
  box(q,0x685d52,x,y+.073,z,3.74,.121,2.42,'asphalt',[0,atan2(.143+.046*j,2.19),0])
  if(j%3===1){
   for(let s of sides)cyl(q,0x836447,x+2.3*s,y+.45,z,.063,1.56,.063,'wood')
  }
 }
 // Rime on the landing and windrows behind insulated fish totes.
 for(let j=0;j<188;j++){
  let x=r(-110,5),z=r(-4.74,-3.82),w=r(.21,.61)
  add(q,'e',snow,x,2.394,z,w,.153*w,.58*w,'snow')
 }
 // A crewman checks his watch and follows the trawler in past the steps.
 let worker=figure(q,2.64,2.41,-2.63,{shirt:0xb8381b,pants:0x20394b,hair:0x795239,hairStyle:'crop',skin:0xd59670,beard:true})
 egg(worker.head,0x253c51,0,.117,-.017,.128,.105,.153,'cloth')
 animate(worker.root,t=>{
  let u=ss(172.88,173.82,t)*ss(176.3,174.55,t)
  worker.head.rotation.set(.041+.44*u,-.36+.24*u,.04)
  worker.arm(-1,[-.301,1.111,.081],[-.32+.31*u,.819+.492*u,.096+.27*u])
  worker.arm(1,[.266+.067*u,1.127,.02],[.291-.23*u,.83+.38*u,.068+.219*u])
 })
}

function outskirts(p){
 for(let s of sides)grid(p,314,1,(u,v)=>{let d=500+3100*u,x=sin(s*A)*d,z=cos(A)*d;return [x,v*min(0,height(x,z)),z]},0x154660,water)
 for(let d of [500,3600])grid(p,300,1,(u,v)=>{let a=A*(2*u-1),x=d*sin(a),z=d*cos(a);return [x,v*min(0,height(x,z)),z]},0x17465b,water)
}
register(9,{height,ground:false,ocean:false,seaColor:0x123c52,interact:'Open the kitchen casement',build(p){
 relief(p);outskirts(p)
 const port=group(p,0,0,O)
 grid(p,145,32,(u,v)=>{let a=(u-.5)*2*A,d=500+3100*v;return [sin(a)*d,0,cos(a)*d]},0x113f51,'ocean')
 village(port)
 bridge(port)
 trawlers(port)
 kitchen(port)
 weather(port)
},views:{
 match:[[15.6,15.4,3186],[-4,21.4,3059],53,174.35],
 lookout:[[93,11,3191],[76,11,3164],56,174.23],
 eagle:[[.58,10.31,3148.66],[-4.1,9.25,3144.05],24,173.56],
 wide:[[96,92,3384],[-45,94,2930],51,174.15],
 street:[[-46.65,4.02,3093.48],[-60,4.28,3094.1],56,174.3],
 inside:[[231.34,5.43,2955.63],[230.96,5.21,2952.61],57,174.55],
 macro:[[-11.794,3.566,3120.07],[-12.014,3.458,3119.82],35,174],
 action:[[3.33,3.49,3127.28],[1.67,2.47,3123.88],43,174.69],
 back:[[43,13,3029],[-22,3,3139],49,174.58]},
 keys:[
 [0.95,[50,66,3311],[-37,51,2995],53],
 [1.4,[13,18,3183],[-20,15,3059],54],
 [1.88,[6.9,5.4,3134],[1.7,2.7,3123.8],52],
 [2.4,[4.9,3.55,3128.3],[1.68,2.58,3123.75],48],
 [3.13,[3.25,3.19,3127.7],[1.23,2.55,3123.93],47],
 [3.68,[.85,3.67,3129.15],[.36,2.9,3123.45],47],
 [4.3,[-9,10,3151],[-24,11,3082],50],
 [5.15,[-21,82,3279],[-26,33,3096],55]
 ]})
})();
