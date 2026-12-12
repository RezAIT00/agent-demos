;(()=>{
// Kenya | buffalo grass and river clay. Metres, Y up, animals' noses along +Z.
const forks=new Map()
const hoofprint=Array.from({length:8},()=>V(0,-90,0))
const R=3160, VX=-212,VZ=2938, HUT=6.26,
 C=c=>new T.Color(c),tau=2*PI,hy=Math.hypot,both=[-1,1],honey=0xeab151,hide=0x39261e,
 river=x=>R-51*sin(x*.012)-.12*x+85*sin(x*.007)*ss(80,300,abs(x)),
 width=x=>20+.82*sin(.36*x)+.34*sin(1.1*x)+ss(40,400,abs(x))*(12+11*sin(x*.017)),
 lake=(x,z)=>hy((x-20)/267,(z-1020)/338)+.045*sin(x*.036+sin(z*.022))+.038*sin(z*.032),
 md=(x,z)=>hy(x-710,(z-1960)*.84),
 village=(x,z)=>hy(x-VX,z-VZ),
 trail=x=>R-63-.15*x-15*sin(x*.015),
 fine=(x,z)=>max(abs(x)/(x<0?148:122),abs(z-R)/120),
 noises=(x,z)=>noise(x,z)-.5
function height(x,z){
 // These three influence masks are identically zero throughout the near ford.
 let crossing=z>2890&&x>-110&&x<150
 let d=z-river(x),a=abs(d)-width(x),m=crossing?1000:md(x,z)
 let ford=ss(16,5,abs(x-(d<0?-10:12)))*.95+ss(12,3,abs(x-(d<0?20:40)))*.9
 let bed=-1.054+.52*noise(x*.27,z*.27)+ss(8,1,abs(x+.44*-d))*.315+.18*sin(.51*x+.33*d)
 let plain=3.25+1.35*noise(x*.035,z*.041)+2.5*noises(x*.013,z*.011)
 let bank=ss(-5,mix(4,14,ford),a)*plain
 // A narrow shelf against which the second flow backs up.
 let h=bed*ss(1,-6,a)+bank+.18*noises(x*.71,z*.69)+.062*noises(x*3.1,z*3.2)
 if(a>10)h+=ss(10,120,a)*(.015*min(hy(x,z-R),500)+9*noises(x*.007,z*.006)+3*noises(x*.03,z*.024))
 if(a>110)h+=ss(110,540,a)*(36*noise(x*.0038,z*.004)+12*noise(x*.008,z*.013)+ss(100,730,-x)*93*noise(x*.002,z*.003))
 if(m<845){
  let u=x-710,v=z-1960,o=atan2(u,v),t=noises(u*.013,v*.013),f=noises(u*.053,v*.05)
  let w=m*(1+.13*sin(11*o+2*t)+.062*sin(24*o+f)+.06*sin(39*o+.007*m))
  let peak=max(135-hy(u+26,v-12)*1.32,150-hy(u-13,v+11)*1.13,99-hy(u-81,v-68)*1.22,0)
  h+=ss(823,590,m)*max(0,1-w/793)**2*(255+t*57+f*39+19*noises(u*.085,v*.084))+peak
 }
 if(crossing)return mix(-.69+.21*noise(x*.022,z*.038),h,1)
 h=mix(h,HUT+.075*noises(x*.71,z*.81)+.017*noises(x*3,z*3),ss(98,65,village(x,z)))
 return mix(-.69+.21*noise(x*.022,z*.038),h,ss(.88,1.36,lake(x,z)))
}
function color(x,z,h){
 let d=z-river(x),a=abs(d)-width(x),n=noise(x*.069,z*.09),v=noise(x*.32,z*.3),u=noise(x*.013,z*.011),
  c=C(0xae712f).lerp(C(0xffdb7b),cl(.47*n+.53*u+.4*v-.18))
 if(md(x,z)<780){
  let k=noise(x*.018,z*.012)
  c.lerp(C(0x375237).lerp(C(0x687c43),v),ss(23,66,h+k*42))
  c.lerp(C(0x735f5b).lerp(C(0x353442),n),ss(135,181,h+24*k))
  let a=atan2(z-1960,x-710)
  let rib=sin(38*a+1.16*u+.022*h),gully=noise(13.21*a,h*.012)
  let cover=ss(252,307,h+57*gully+56*rib-27*k)
  c.multiplyScalar(.71+.34*n+.227*rib)
  c.lerp(C(0xfff6e4).multiplyScalar(1.09+.21*gully),cover)
 }
 if(a<44){
  let worn=max(ss(13,4,abs(x-.48*d)),ss(10,2,abs(x-30-.48*d)))
  let dirt=C(0x5e3423).lerp(C(0xb47750),cl(.59*v+.48*n))
  dirt.lerp(C(0x452927),ss(1.32,.14,h)*.72)
  c.lerp(dirt,ss(8+worn*23,2+worn*9,a+6*(v-.5)))
  if(a>2&&a<15)c.lerp(C(0x858039),ss(8,3,abs(a-9))*(1-worn)*n)
 }
 if(abs(x+128)<10&&abs(z-3081)<8){
  let shade=ss(7.4,2.81,hy(x+128.1,z-3081.45)+.86*v)
  c.lerp(C(0x524e58),shade*.49)
 }
 if(z<1550)c.lerp(C(0xf2dbba),ss(1.19,.93,lake(x,z)))
 let q=village(x,z),j=abs(z-trail(x))
 c.lerp(C(0xb87549).lerp(C(0xe1a869),v),max(ss(58,46,q+v*4),ss(4,1,j)*ss(525,440,abs(x))))
 if(j<1.5)c.lerp(C(0x704122),ss(.61,.082,abs(j-.84))*.67)
 return c.multiplyScalar(.68+.43*v+.18*n)
}
// Offset the coarse patch at its seam. River-bed is continuous under the water.
function plains(p){
 let warp=t=>{let k=2*t-1;return k*(49+94*k*k)}
 // Carry the same fine ground under the den to the west.
 let clay=grid(p,426,392,(u,v,i)=>{
  let x=warp((i-18)/408),z=R+warp(v),h=height(x,z),e=fine(x,z)
  return [x,h+.016-ss(1.046,1.15,e)*6,z,color(x,z,h)]
 },honey,'terrain')
 // The two protagonists darken alluvial soil at the actual foot contacts.
 let clayMaterial=clay.material
 let contact=new T.ShaderMaterial({
  uniforms:{...clayMaterial.uniforms,kenyaHooves:{value:hoofprint}},
  side:T.DoubleSide,vertexColors:true,vertexShader:clayMaterial.vertexShader,
  fragmentShader:'uniform vec3 kenyaHooves[8];\n'+clayMaterial.fragmentShader.replace('gl_FragColor=vec4(max(c',`
   if(D < 80.){
    float shadeK=1.;
    for(int i=0;i<8;i++){
     vec3 stepK=lp-kenyaHooves[i];
     vec2 offsets=stepK.xz;
     float gapK=clamp(-stepK.y,0.,.25);
     float distK=dot(offsets,offsets);
     shadeK*=1.-(.63*exp(-distK*79.-gapK*21.)+.22*exp(-distK*6.17-gapK*3.7));
    }
    c*=max(.18,shadeK);
   }
   gl_FragColor=vec4(max(c`)
 })
 clay.material=contact
 let g=group(p,0,0,R)
 for(let i=0;i<1600;i++){
  let x=r(-95,100),a=r(-2,6),z=river(x)+sign()*(width(x)+a),h=height(x,z),s=r(.055,.46)*(abs(x)<18?.25:1)
  rock(g,pick([0x543828,0x7a4d36,0x94644a,0x683f31]),x,h-.32*s,z-R,s*r(.9,2.4),s,s,'stone',[r(-.39,.39),rand()*6,.15])
 }
 // Quartz grains, churned clay, cloven impressions, reed stems
 for(let j=0;j<1800;j++){
  let x=r(-16,-2),z=river(x)-width(x)+r(-9,.4),s=r(.009,.067)
  rock(g,pick([0x653d2c,0x854a2d,0x452720,0xa77658]),x,height(x,z)+.012,z-R,s,s*.68,1.6*s,'wet',[0,r(-.2,1.4),0])
 }
 for(let j=0;j<700;j++){
  let k=sign(),d=r(21,41)*k,x=d*.48+r(-6,6),z=river(x)+d
  for(let b of both)add(g,'e',0x46271e,x+.027*b,height(x,z)+.018,z-R,.029,.011,.066,'base',[-k*.34,.37,0,'YXZ'])
 }
}
class Shape{
 constructor(){this.v=[];this.c=[];this.i=[]}
 patch(n,m,fn){
  let k=this.v.length/3
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   let [x,y,z,c]=fn(i/n,j/m,i,j)
   this.v.push(x,y,z);C(c).toArray(this.c,this.c.length)
   if(i<n&&j<m)this.i.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
   k++
  }return this
 }
 oval(c,x,y,z,w,h,l,a=0,b=0,n=9,m=6){
  return this.patch(n,m,(u,v)=>{let f=(v-.5)*PI,t=tau*u,X=w*cos(f)*cos(t),Y=h*sin(f),Z=l*cos(f)*sin(t)
   let B=Y*cos(a)-Z*sin(a)
   return [x+X*cos(b)-B*sin(b),y+B*cos(b)+X*sin(b),z+Z*cos(a)+Y*sin(a),typeof c==='function'?c(X,Y,Z):c]})
 }
 stem(c,pts,n=6){
  let dirs=pts.map(([x,y,z,w,d],i)=>{
   let a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],dir=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),e=V().crossVectors(abs(dir.x)>.96?Y:X,dir).normalize()
   return [V().crossVectors(dir,e).multiplyScalar(w),e.multiplyScalar(d??w)]
  })
  return this.patch(n,pts.length-1,(u,v,i,j)=>{
   let a=u*tau,[x,y,z]=pts[j],[b,e]=dirs[j],s=sin(a),t=cos(a)
   return [x+s*b.x+t*e.x,y+s*b.y+t*e.y,z+s*b.z+t*e.z,typeof c==='function'?c(v,u,j):c]
  })
 }
 geom(){return geo(this.v,this.i,this.c)}
 send(p,type='base'){return mesh(p,this.geom(),white,type)}
}
function inst(p,g,n,t='base'){
 let obj=new T.InstancedMesh(g,mat(t),n)
 obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
 p.add(obj);obj.frustumCulled=false;obj.count=0
 if(mat(t).transparent)obj.renderOrder=3
 return obj
}
const moveObj=new T.Object3D()
function pose(g,x,y,z,w,h,d,a=0,b=0,c=0,col){
 moveObj.position.set(x,y,z);moveObj.scale.set(w,h,d);moveObj.rotation.set(a,b,c,'YXZ')
 moveObj.updateMatrix();g.setMatrixAt(g.count,moveObj.matrix)
 if(col)g.setColorAt(g.count,col)
 g.count++
}
function updateAll(objs){
 for(let g of objs){g.instanceMatrix.needsUpdate=true;if(g.instanceColor)g.instanceColor.needsUpdate=true}
}
function skin(c1,c2,t){return C(c1).lerp(C(c2),cl(t))}

// A saddle of cross-sections, not decals. Stripe paths split round the haunch.
function ungulate(zebra,calf,variant=0){
 let body=new Shape,head=new Shape,tail=new Shape,leg=new Shape,shin=new Shape
 let black=0x1d1718, light=0xf4e7cd,coat=calf?0xad6f40:0x62463a,deep=calf?0x774122:0x33252a,pale=calf?0xfad292:0xb79c79
 let back=zebra?1.41:1.36
 let rings=[[-.91,.99,.018,.03],[-.86,1.015,.137,.216],[-.74,1.016,.239,.317],[-.6,1.026,.276,.342],[-.44,1.03,.266,.324],[-.29,1.014,.26,.323],[-.05,.998,.297,.352],[.13,.99,.311,.378],[.32,1.01,.304,.394],[.49,1.055,.275,.371],[.61,1.08,.235,.327],[.72,1.07,.19,.263],[.793,1.043,.103,.162],[.81,1.04,.015,.04]]
 function trunk(u,v){
  let k=min(rings.length-2,floor(v*(rings.length-1))),w=v*(rings.length-1)-k
  let [z,y,b,h]=rings[k].map((x,i)=>mix(x,rings[k+1][i],w))
  let a=u*tau,X=b*cos(a),Y=h*sin(a),S=sin(a)
  let t=(z+.13*sin(a*2.1+variant)*.2+.12*sin(z*5+variant)*S+.12*S*S+.45*ss(-.2,-.73,z)*S)
  let pattern=sin(t*42+1.2*sin(t*10+variant)+.88*sin(a*5+z*2))
  let c=zebra?skin(black,light,ss(-.19,.23,pattern)):
   skin(deep,coat,.23+.64*(S+.5)+.21*sin(z*37+.85*S+variant)*ss(-.4,.31,z)+.11*sin(11*a))
  if(S<-.72)c.lerp(C(zebra?light:pale),ss(-.7,-1,S)*(calf?.8:.44))
  if(zebra&&S>.95)c.lerp(C(black),ss(.95,1,S))
  return [X,y+Y+(zebra?.04:0)+.077*ss(.1,.6,z)*max(0,S),z,c]
 }
 body.patch(zebra?28:16,zebra?152:46,trunk)
 let nz=zebra?.88:.94,ny=zebra?1.688:1.365
 // Neck, crest and bristles
 body.patch(19,zebra?52:16,(u,v)=>{
  let a=tau*u,W=(1-.54*v),y=mix(1.12,ny,v),z=mix(.46,nz,v)
  let q=sin(a),C1=zebra?skin(black,light,ss(-.19,.24,sin(v*32+q*1.88+variant))):skin(deep,coat,.49+.25*q+.26*sin(v*16))
  return [.221*W*cos(a),y+q*.302*W*(zebra?.59:.96),z-q*.266*W*(zebra?.97:.51),C1]
 })
 for(let i=0;i<(calf?82:31);i++){
  let u=i/(calf?82:31),y=mix(1.431,ny+.11,u)+.025*sin(PI*u),z=mix(.21,zebra?.803:.919,u)
  let c=zebra&&sin(32*u+variant)>.08?light:black
  body.stem(c,[[0,y-.085,z,.04],[.022*sin(17*i),y+.036,z-.037,.022],[.041*sin(i*11),y+.078+.041*sin(29*i),z-.112+.019*cos(i*7),.001]],4)
 }
 let front=zebra?.348:.384,drop=zebra?.331:.383
 // Head local origin at the poll.
 head.stem((v,u,j)=>zebra?(j<5?(sin(v*28+cos(u*tau)*3)>0?light:black):black):skin(coat,black,.22+.7*v),
  [[0,-.047,-.117,.072,.113],[0,-.072,-.035,.151,.184],[0,-.066,.055,.157,.214],[0,-.104,.127,.141,.17],[0,-.19,.205,.119,.147],[0,-.292,.288,.106,.102],[0,-drop,front,.111,.078],[0,-drop-.038,front+.043,.055,.05]],14)
 head.oval(zebra?0x302c2d:0x30231f,0,-drop,front,.119,.085,.118,.33)
 head.oval(0x140f12,0,-drop-.041,front+.038,.107,.018,.079,.28)
 head.oval(calf?0xac693b:0x44302a,0,-drop-.06,front-.018,.098,.041,.068,.2)
 if(!zebra){
  if(calf){
   for(let i=0;i<2120;i++){
    let a=i*2.39997,v=hash(i,24),uv=[a/tau%1,v]
    let [x,y,z,c]=trunk(...uv)
    if(abs(x)<.137)continue
    let k=x>0?1:-1
    body.stem(c.multiplyScalar(.59+.74*hash(i,23)),[[x-.009*k,y,z,.0038],[x+.005*k,y-.005,z-.009,.0018],[x+.005*k,y-.009,z-.017,.0001]],3)
   }
  }
  head.oval(calf?0x82482a:0x241a1b,0,-.141,.222,.086,.19,.064,-.76)
  for(let i=0;i<24;i++){
   let x=.052*sin(23*i),z=.031+.147*(i/24),y=-.124-z*.75
   let len=calf?.119+.042*hash(i,54):.267+.049*sin(i),w=calf?.008:.014
   head.stem(i%4?(calf?0xa05c32:0x533928):calf?0xc07c40:pale,[[x,y,z,w*1.31],[x,y-len*.55,z-.034,w],[x,y-len,z-.081+.023*sin(i),.0001]],4)
  }
 }
 for(let k of both){
  head.oval(0x100c0a,k*.091,-drop+.024,front+.059,.021,.026,.046,.68)
  head.oval(zebra?light:deep,k*.139,-.054,.13,.026,.047,.059,.27)
  head.oval(0x221917,k*.148,-.059,.135,.024,.039,.052,.27)
  head.oval(0x884921,k*.164,-.057,.147,.014,.026,.027)
  head.oval(0x120e11,k*.171,-.056,.147,.012,.02,.022)
  head.oval(0xfff9de,k*.181,-.047,.157,.004,.006,.006)
  if(calf){
   for(let i=0;i<8;i++){
    let l=i-4,h=-.027-.0006*l*l
    head.stem(0x443029,[[k*.154,h,.145+.009*l,.0035],[k*(.185-.001*l*l),h+.012,.143+.012*l,.0007]],3)
    head.stem(0xc89b79,[[k*.081,-.407+.003*l,.426+.009*l,.0018],[k*(.133-.001*l*l),-.426+.004*l,.444+.011*l,.0001]],3)
   }
   head.stem(0x5c301e,[[k*.148,-.088,.166,.004],[k*.142,-.11,.173,.006],[k*.125,-.174,.211,.001]],5)
  }
  head.oval(zebra?black:deep,k*.144,-.021,.139,.027,.014,.071,.35)
  let ex=zebra?.111:.223,ey=zebra?.157:.044,b=-k*(zebra?.24:1.17)
  head.oval(zebra?light:coat,k*ex,ey,-.044,.056,.133,.04,-.17,b)
  head.oval(zebra?black:0x67392c,k*ex,ey,-.02,.038,.111,.024,-.17,b)
  if(!zebra){
   let horns=calf?[[.091,.059,.02,.035],[.13,.117,.031,.025],[.144,.179,.071,.002]]:
    [[.04,.064,.086,.072],[.147,.079,.087,.067],[.261,.023,.079,.048],[.327,.036,.076,.039],[.363,.099,.11,.026],[.35,.164,.162,.016],[.322,.22,.202,.001]]
   head.stem((v)=>skin(0x322d2b,0xd3b381,v*v*.8),horns.map(([x,y,z,w])=>[x*k,y,z,w]),10)
   for(let i=0;i<14;i++)head.stem(i%3?black:deep,[[k*.093*sin(i),.035,.042+.01*i,.018],[.11*k*sin(i),.14+.023*sin(i),.071+.009*i,.003]],4)
  }
 }
 tail.stem(zebra?light:deep,[[0,0,0,.041],[0,-.12,-.087,.03],[0,-.351,-.153,.022],[0,-.64,-.2,.018]],6)
 for(let i=0;i<7;i++)tail.stem(black,[[0,-.367,-.154,.022],[.03*sin(i*9),-.62,-.22,.031],[.058*sin(i*9),-.858+.046*sin(i),-.26+.046*cos(i*9),.002]],4)
 let limb=(t,u,i)=>zebra?(i%2?light:black):skin(deep,coat,1-t*(calf?.86:1))
 leg.stem(limb,[[0,.172,0,.022,.022],[0,.104,0,.101,.127],[0,.016,0,.138,.171],[0,-.113,0,.137,.162],[0,-.224,0,.097,.116],[0,-.297,0,.088,.093],[0,-.353,0,.066,.075],[0,-.403,0,.054,.063],[0,-.477,0,.036,.049],[0,-.528,0,.047,.061],[0,-.56,0,.005,.005]],9)
 shin.stem(zebra?limb:(v=>skin(deep,black,v)),[[0,.074,0,.002],[0,.047,0,.031],[0,0,0,.051],[0,-.049,0,.041],[0,-.117,0,.036],[0,-.179,0,.031],[0,-.246,0,.029],[0,-.302,0,.029],[0,-.36,0,.043],[0,-.403,.017,.036],[0,-.44,.04,.052]],8)
 for(let k of both)shin.oval(0x241918,k*.022,-.444,.055,.032,.047,.082,.24)
 return [body,head,tail,leg,shin].map(q=>q.geom())
}
function animalBatch(p,zebra,calf,n,variant){
 let obs=ungulate(zebra,calf,variant).map((q,i)=>inst(p,q,n*(i>2?4:1),i<2?'cloth':'base'))
 let [body,head,tail,leg,shin]=obs
 // Use the interpolated pattern as a mask. Keep the edges sharp near the lens
 // while returning to linear interpolation once the pattern falls below a pixel.
 if(zebra)for(let piece of [body,head,leg,shin]){
  let m=piece.material
  piece.material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:m.uniforms,
   vertexShader:m.vertexShader,fragmentShader:m.fragmentShader.replace('vec3 c=col;',`
    vec3 c=col;
    float band=clamp(.13+.56*fwidth(col.g),.1,.49);
    float edge=smoothstep(.383-band,.383+band,col.g);
    vec3 stripes=mix(vec3(.012,.0095,.009),vec3(1.025,.947,.794),edge);
    c=mix(c,stripes*(.85+.196*clamp(col.r,0.,1.)),.91*(1.-smoothstep(47.,122.,D)));
   `)})
 }
 let root=new T.Object3D,part=new T.Object3D
 function mount(ob,x,y,z,w,h,d,a,b,c,col){
  part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(a,b,c,'YXZ');part.updateMatrix()
  part.matrix.premultiply(root.matrix);ob.setMatrixAt(ob.count,part.matrix);ob.setColorAt(ob.count,col);ob.count++
 }
 return {obs,put(x,y,z,yaw,s,gait,pitch,pace,col,slip=0,look=0,shake=0,stamp=-1){
  let bounce=abs(cos(gait))*.087*pace,headH=zebra?1.688:1.365
  root.position.set(x,y+s*(bounce-.22*slip),z)
  root.rotation.set(pitch+.028*sin(gait*2)*pace+.163*slip,yaw,.21*slip+.097*shake,'YXZ')
  root.scale.setScalar(s);root.updateMatrix()
  mount(body,0,0,0,1,1,1,0,0,0,col)
  mount(head,0,headH,zebra?.88:.94,calf?1.14:1,calf?1.1:1,calf?1.1:1,.082*sin(2*gait+.82)+.195*slip-.14*abs(look),look+.18*shake,.21*shake,col)
  mount(tail,0,1.19,-.789,1,1,1,.25+.39*pace+.22*cos(gait+.36),.23*sin(gait),.55*sin(gait*.5),col)
  for(let fore of both)for(let k of both){
   let u=gait+(fore<0?2.61:0)+(k<0?PI:0),ox=k*(calf?.151:.174),oz=fore*.499,oy=1.013
   let lift=max(0,sin(u)),stride=-.376*pace*cos(u),down=.19*lift*pace
   let tz=oz+stride+k*.042+fore*.065+slip*(fore>0?.134:-.107)
   let ty=down-.005-bounce+slip*.22+(tz*.159+k*.029)*slip
   if(calf||abs(z-R)<48&&abs(x)<31&&y>.02){
    let e=root.matrix.elements
    for(let i=0;i<2;i++){
     let wx=x+ox*e[0]+ty*e[4]+tz*e[8],wz=z+ox*e[2]+ty*e[6]+tz*e[10]
     let ground=height(wx,wz)+s*down-.008
     ty+=max(-.25,min(.25,(ground-e[13]-ox*e[1]-ty*e[5]-tz*e[9])/e[5]))
    }
   }
   if(stamp>=0)hoofprint[stamp+(fore>0?2:0)+(k>0?1:0)].set(ox,ty,tz).applyMatrix4(root.matrix)
   let delta=tz-oz,dh=oy-ty,D=hy(delta,dh),A=atan2(-delta,dh)
   let hock=(fore>0?-1:1)*(.12+lift*pace*.34+.22*slip),long=D/(2*cos(hock))
   let a=A+hock,b=A-hock,py=oy-long*cos(a),pz=oz-long*sin(a)
   mount(leg,ox,oy,oz,fore>0?.88:1.11,long/.52,fore>0?.83:1.07,a,0,0,col)
   mount(shin,ox,py,pz,1,long/.485,1,b,0,0,col)
  }
 }}
}

function simpleGnu(zebra,beat){
 let g=new Shape,c=zebra?0xf7ebd3:0x48342d,m=0x201b1c
 g.oval(zebra?((x,y,z)=>cos(z*25+1.9*y)>0?m:c):c,0,1.004,0,.29,.387,.89,-.055,0,zebra?24:7,4)
 g.stem(c,[[0,1.06,.439,.25],[0,zebra?1.61:1.36,.93,.147]],5)
 g.oval(m,0,zebra?1.49:1.19,1.096,.146,.146,.31,.832,0,5,4)
 if(!zebra)g.stem(m,[[-.35,1.55,1,.01],[-.26,1.382,1,.036],[0,1.45,1,.068],[.26,1.382,1,.036],[.35,1.55,1,.01]],3)
 for(let k of both)for(let b of both){
  let a=beat*k*b
  g.stem(m,[[k*.161,.901,b*.504,.092],[k*.18,.5,b*.42+a*.15,.052],[k*.18,.013,b*.46+a*.344,.034]],4)
 }
 g.stem(m,[[0,1.205,-.718,.04],[0,.4,-1.13,.036]],4)
 return g.geom()
}
function family(t){
 let dt=t-70.1,fall=ss(-.13,.234,dt)*(1-ss(.26,.73,dt)),turn=ss(.85,1.22,dt),meet=ss(1.12,2.52,dt)
 let d=-21.5+max(-4,min(9,-3.7*dt))+1.93*fall-.6*meet
 let x=-7.82+.45*(d+21.5)-2.94*meet+.15*fall
 if(dt< -2.4){d+=min(111,(-dt-2.4)*1.92);x+=.55*(d+12.5)}
 if(dt>2.8){let a=min(86,(dt-2.8)*1.25);x-=.68*a;d-=a}
 let z=river(x)+d
 return {x,z,d,y:height(x,z)+.021,fall,turn,meet,dt}
}
function migration(p){
 // A flowing circuit with two parallel chutes. Arclength is compressed at the waiting bank.
 let g=group(p),hero=animalBatch(g,false,true,2,0),cows=animalBatch(g,false,false,420,0),
 zebras=[0,1,2].map(k=>animalBatch(g,true,false,96,k)),distant=[]
 for(let i=0;i<4;i++)distant.push(inst(g,simpleGnu(i>1,i%2?1:-1),2400))
 let farParts=[...hero.obs,...cows.obs,...zebras.flatMap(b=>b.obs)]
 let dust=inst(g,geos.e,380,'mist'),drops=inst(g,geos.p,9600,'foam'),froth=inst(g,geos.e,2900,'foam'),marks=inst(g,geos.e,560,'wet')
 let all=[...farParts,...distant,dust,drops,froth,marks]
 for(let b of all){
  let a=distant.includes(b)
  b.frustumCulled=true;b.boundingSphere=new T.Sphere(V(0,0,a?R-105:R),a?735:195)
 }
 let lines=[],stride=1480,beasts=[]
 // Cache fixed slope and heading once per segment. Each distant animal still
 // has its own translation, stride phase, gait, colour and scale.
 let directions=new Float64Array(11*stride*16),unit=new T.Object3D,stature=V()
 for(let j=0;j<11;j++){
  let second=j>=7,slot=second?j-8.5:j-3.15
  let path=[],phase=r(0,6.28),w=slot*1.34,offset=second?30:0
  for(let s=-108;s<=112;s++){
   let d=s-ss(18,45,s)*4.6+ss(52,94,s)*4.6
   if(!second&&j%2===0)d+=5.37*ss(19+j,28+j,s)*ss(63,42,s)
   if(!second&&j%2)d+=2.08*ss(15,29,s)*ss(53,41,s)
   let x=.54*d+offset+w*(1.095+.72*ss(25,85,abs(d))+.34*ss(17,28,d)*ss(53,42,d))+.245*sin(phase+s*.23)+.68*sin(.081*s+.45*j)
   if(!second&&d<0)x-=ss(-6,-15,d)*ss(-55,-29,d)*7.15
   let z=river(x)+d
   path.push([x,height(x,z),z])
  }
  let q=offset+w*1.6
  let more=new T.CatmullRomCurve3([path[214],path[220],[115+q,0,R+149],[219+q,0,R+230],[466+.6*q,0,R+213],[573+q,0,R+71],[524+q,0,R-199],[261+q,0,R-381],[-13+q,0,R-377],[-111+q,0,R-205],path[0],path[6]].map(v=>V(...v)))
  for(let s=113;s<stride-108;s++){
   let v=more.getPoint((1+9*(s-112)/(stride-220))/11)
   path.push([v.x,height(v.x,v.z),v.z])
  }
  // Groups spread on reaching the open plain. Long bends are shared by
  // neighbours, the shorter deviations vary within each group.
  for(let i=0;i<stride;i++){
   let [x,y,z]=path[i],fade=ss(43,117,min(abs(i-108),abs(i-stride-108)))
   if(!fade)continue
   let side=sin(.061*x+.037*z+.49*j),trail=cos(.082*z-.047*x+.73*j)
   let width=1.12+.59*sin(.034*x+.053*z)
   x+=fade*(width*(1.74*side+2.42*trail)+.95*cos(1.9*j+x*.27))
   z+=fade*(1.38*side-1.49*trail+.74*sin(.166*z+1.23*j))
   path[i]=[x,height(x,z),z]
  }
  for(let i=0;i<stride;i++){
   let A=path[i],B=path[(i+1)%stride]
   let yaw=atan2(A[0]-B[0],A[2]-B[2]),pitch=Math.atan((B[1]-A[1])/hy(A[0]-B[0],A[2]-B[2]))
   unit.rotation.set(pitch,yaw,0,'YXZ');unit.updateMatrix()
   unit.matrix.toArray(directions,(j*stride+i)*16)
  }
  lines.push(path)
  let s=-107+r(0,3),count=0
  while(s<stride-108){
   let zebra=rand()<.162||(j===1&&s>=28&&s<35)
   let warm=r(.69,1.43)
   beasts.push({j,s,zebra,variant:floor(rand()*3),size:r(.87,1.08)*(rand()<.061?.78:1),phase:r(0,6.28),color:C(0xffffff).multiplyScalar(zebra?r(.85,1.16):warm),seed:r(0,6.28)})
   s+=r(3.58,5.54)+(rand()<.12?r(5,26):0)*(abs(s)<56?.48:1)
   count++
  }
 }
 let earth=[0x693526,0x7e4b32,0x522c22,0x9c623f].map(C),ivory=[0xffeccc,0xbabfbd,0xe8d4c4,0xb5a195,0xf0e8da].map(C)
 let smoke=[0xb78e5c,0xc99761,0xcca676].map(C)
 let droplets=Array.from({length:82},()=>[rand(),r(.11,.81),r(-1.63,1.63),r(.005,.024),pick(ivory),r(-.52,.76)])
 function splash(x,z,gait,yaw,power,size){
  let sn=sin(yaw),cs=cos(yaw)
  for(let f of both)for(let k of both){
   let age=mod(gait+(f<0?2.61:0)+(k<0?PI:0)-PI,tau)/tau
   let base=(f*.51+.35)*size-1.48*age,lateral=k*.19
   let hx=x+sn*base+cs*lateral,hz=z+cs*base-sn*lateral
   for(let j=0;j<17;j++){
    let [a,b,c,s,col,v]=droplets[j+(k>0?17:0)+(f>0?34:0)],u=age*(1.02+.86*a)
    if(u>1)continue
    let h=4*u*(1-u)*power*(f>0?1.04:.69)
    let offset=(u+.16)*k*(.28+b*.32),drift=u*(c*.39+.043)
    let xx=hx+cs*offset+sn*drift,zz=hz-sn*offset+cs*drift
    if(j%4===0)pose(froth,xx,.014+.02*b,zz,b*.108,.011,.064,.03,c,0,col)
    let w=s*(1.06+.23*b)
    pose(drops,xx,.027+b*h,zz,w,s*(1.23+3.37*abs(u-.5)),w,k*(1.47*u-.59),yaw,k*(u-.5),col)
    if(j%4===2&&u<.56&&power>.689){
     // The first crown tears away from the hoof in a radial fan.
     pose(drops,xx-.41*cs*offset,.027+.66*b*h,zz+.41*sn*offset,w*.79,w*2.51,w*.81,.16+c*.36,yaw,k*.54,ivory[j%5])
     pose(froth,xx-.32*cs*offset,.034,zz+.32*sn*offset,w*3.41,w*.72,w*2.13,.05,c,.014,ivory[j%5])
    }
   }
  }
 }
 let shadow=C(0x33231e)
 let scars=Array.from({length:122},(_,j)=>[r(-.076,.076),r(-.064,.064),r(.015,.053),pick(earth)])
 let cn=C(0xffffff)
 animate(g,t=>{
  for(let b of all)b.count=0
  for(let i=0;i<beasts.length;i++){
   let o=beasts[i],a=lines[o.j],b=mod(o.s+108-(t-70)*3.48+.43*sin(.91*t+o.seed)+.17*cos(o.phase+1.28*t),stride)
   let approach=b-108,eddy=o.j===6||o.j===10,reverse=eddy?ss(6.8,1.62,abs(approach-33)):0
   if(eddy)b-=6.1*sin(.29*(approach-33))*ss(12,7,abs(approach-33))
   let I=floor(b),f=b-I,A=a[I],B=a[(I+1)%stride],x=mix(A[0],B[0],f),z=mix(A[2],B[2],f),y=mix(A[1],B[1],f)
   let gait=t*(10.49+.74*sin(o.seed))+o.phase
   let q=b>stride-130?b-stride-108:b-108
   if(abs(q)>74){
    let step=cos(gait),batch=distant[(o.zebra?2:0)+(step<0?1:0)]
    unit.matrix.fromArray(directions,(o.j*stride+I)*16).scale(stature.setScalar(o.size)).setPosition(x,y+.037*abs(step),z)
    batch.setMatrixAt(batch.count,unit.matrix);batch.setColorAt(batch.count++,o.color)
    continue
   }
   let yaw=atan2(A[0]-B[0],A[2]-B[2])
   let shore=ss(9,3,abs(q-31)),halt=ss(.34,1,sin(o.seed+t*1.48))*shore
   let retreat=reverse
   if(eddy){let side=ss(16,6,abs(approach-33))*(2.8+2.3*sin(.252*(approach-33)));x+=side;z-=.61*side}
   yaw+=.41*sin(o.phase+q*.26)*shore+PI*retreat
   let pace=1-.59*halt-.17*shore
   let dip=height(x,z),headroom=o.size*(o.zebra?1.42:1.057)
   y=max(dip,-headroom+.31)
   if(q>12&&q<46)y+=.14*ss(4,0,abs(q-22))
   let ang=Math.atan((height(x-.38*sin(yaw),z-.38*cos(yaw))-height(x+.38*sin(yaw),z+.38*cos(yaw)))/.76)
   let limit=.29+.224*(.5+.5*cos(o.phase*1.3))+.054*cos(gait)
   ;(o.zebra?zebras[o.variant]:cows).put(x,y+.024,z,yaw,o.size,gait,max(-limit,min(.51,ang)),pace,o.color,0,halt*.73*sin(t+o.seed))
   if(y<.059)splash(x,z,gait,yaw,(1.12+.31*sin(o.seed))*ss(.15,-.37,y),o.size)
   else if(y>1.05&&abs(q)<58&&(q<0||o.j%2===0)){
    let u=mod(.59*t+o.phase,1),s=sin(u*PI)*(.54+u)
    let wx=x+.48-1.5*u,wz=z+.55+1.67*u,hy=height(wx,wz)+.057+.33*u
    pose(dust,wx,hy,wz,s*1.46,s*.27,s*.815,.035,u*.43,.04,smoke[i%3])
    if(q< -22&&o.j%2===1&&i%3!==1){
     let drift=mod(t*.397+o.phase*.69,1),f=sin(PI*drift),a=1.06+.33*sin(o.seed)
     let ex=x+.63-drift*3.87,ez=z+1.36+drift*.571
     let rise=height(ex,ez)+.25+drift*1.79
     pose(dust,ex,rise,ez,f*(a+drift*1.34),f*(.214+.72*drift),f*a,.057,drift,-.17,smoke[i%3])
     pose(dust,ex+.62*a,rise*.96,ez+.15,f*(a+.86*drift),f*(.233+.56*drift),f*.95,.052,drift,.08,smoke[(i+1)%3])
    }
   }

  }
  let {x,z,d,y,fall,turn,meet,dt}=family(t),shake=sin(37*dt)*ss(.44,.72,dt)*ss(1.23,.88,dt)
  let yaw=-2.49-.16*fall+1.38*ss(.85,1.58,dt)*(1-ss(2.18,2.9,dt))
  let pitch=Math.atan((height(x+.42*sin(yaw),z+.42*cos(yaw))-height(x-.42*sin(yaw),z-.42*cos(yaw)))/.84)
  let walk=max(0,min(68,dt-2.9)),gait=13*min(dt,2.23)+walk*6.32+3.802,pace=(1-.85*ss(2.07,2.56,dt)+.49*ss(2.75,3.4,dt))*ss(69,67,walk)
  hero.put(x,max(y,-.46),z,yaw,.715,gait,-pitch,pace,cn,fall,.35*turn*(1-ss(2,2.6,dt)),shake,0)
  if(y<.15)splash(x,z,gait,yaw,.59,.715)
  if(abs(shake)>.005){for(let j=0;j<40;j++){let u=mod(3.2*t+.43*j,1),a=j*2.41,w=.009+.005*cos(j);pose(drops,x+.51*u*sin(a),y+.77+.34*sin(PI*u)-u*u, z+.53*u*cos(a),w,w*1.2,w,a,0,u,ivory[j%4])}}
  let mtime=min(2.8,dt),mx=-13.28-.36*mtime-.85*walk,md=-26.14-.92*mtime-1.25*walk
  if(dt< -4){mx+=.52*(-dt-4);md+=(-dt-4)*.8}
  let mz=river(mx)+md,my=height(mx,mz)
  let calls=ss(-.02,.86,dt)*(1-ss(2.32,3.17,dt))
  let ma=-2.63+2.92*calls,mp=Math.atan((height(mx-.47*sin(ma),mz-.47*cos(ma))-height(mx+.47*sin(ma),mz+.47*cos(ma)))/.94)
  cows.put(mx,my+.016,mz,ma,1.05,6*min(t,140),mp,(.17+.53*(1-calls))*ss(69,67,walk),cn,0,.56*calls,0,4)
  if(dt>-.12){
   for(let j=0;j<scars.length;j++){
    let [ox,oz,w,c]=scars[j],f=j/scars.length
    if(f>ss(-.12,.286,dt))continue
    let sx=-8.12+f*.69+ox+(j%2?-.13:.13),sz=river(sx)-22.11+f*1.36+oz,h=height(sx,sz)
    pose(marks,sx,h+.033,sz,w,w*.46,w*2,.22,.51,0,j%5?shadow:c)
    let u=cl((dt-.16*f+.05)/.64)
    if(u<1)pose(marks,sx+u*ox*8,h+.76*u*(1-u)+.044,sz+.74*u,w*.75,w,w,u*7,j,0,c)
   }
  }
  updateAll(all)
 })
}

function savanna(p){
 let broad=[0x7c8632,0x605d1d,0x495725,0x556626,0x707c26]
 let dry=[0xeab040,0xffd15c,0xe9c166,0xa16527,0xc29439,0xe7b74b]
 let dark=[0x2b3d14,0x4d5820,0x3f5919,0x56501a]
 let jade=[0x8c9830,0x838b1a,0xa9aa24,0xb6b837]
 // Acacia tortilis. Crown fans start above the browse line. Dust beneath each.
 function tree(g,x,y,z,s,close){
  let u=r(-.58,.58),v=r(-.44,.45),f=pick([0x4b3429,0x402f26,0x73513c])
  let fork=[x+s*u,y+2.83*s,z+s*v]
  rod(g,f,[x,y-.46*s,z],fork,.177*s,'wood')
  if(close){
   forks.set(x+','+z,fork)
   for(let i=0;i<7;i++){
    let a=i*tau/7
    rod(g,f,[x+cos(a)*s*.68,y-.12*s,z+sin(a)*s*.68],[x+.31*s*u,y+.77*s,z+.31*s*v],s*r(.058,.14),'wood')
   }
  }
  let count=close?8:4,h=r(4.92,7.36),w=r(2.74,4.82)
  for(let i=0;i<count;i++){
   let a=i*2.41+u*4,d=i?w*r(.39,1.07):.24
   let tx=fork[0]+s*d*cos(a),ty=y+s*(h+r(-.43,.43)-d*.17),tz=fork[2]+s*d*sin(a)
   let joint=[mix(fork[0],tx,.66),mix(fork[1],ty,.72),mix(fork[2],tz,.66)]
   rod(g,f,fork,joint,s*.097,'wood');rod(g,f,joint,[tx,ty,tz],s*.065,'wood')
   let tone=pick(dark)
   rock(g,tone,tx,ty,tz,s*r(1.48,2.36),s*r(.51,.94),s*r(1.68,2.92),'leaf',[.06,a,r(-.14,.11)])
   if(close){
    for(let j=0;j<9;j++){
     let b=j*2.332+a,q=s*r(.62,2.18),ax=tx+q*cos(b),ay=ty+s*r(-.28,.59),az=tz+q*sin(b)
     rod(g,f,joint,[ax,ay,az],s*r(.022,.051),'wood')
     rock(g,j%3?pick(broad):tone,ax,ay,az,s*r(.6,1.3),s*r(.22,.56),s*r(.72,1.69),'leaf',[r(-.16,.14),b,r(-.14,.17)])
     for(let l=0;l<4;l++)rock(g,pick(broad),ax+s*r(-.84,.84),ay+s*r(.03,.38),az+r(-.77,.81)*s,s*r(.28,.74),s*r(.12,.31),s*r(.24,.98),'leaf',[0,a+l,r(-.22,.16)])
    }
   }
  }
 }
 let here=group(p)
 for(let [x,z,s] of [[-29,-27,1.04],[-45,-65,1.41],[-58,-74,.92],[-30,-101,.73],[0,-64,.86],[16,-76,.77],[44,-83,1.25],[53,-83,.92],[65,-117,1.15],[19,-99,.66],[27,22,1.31],[-56,93,.94],[-79,-35,1.08],[65,12,.91],[-77,20,1.23]]){
  z+=R;tree(here,x,height(x,z),z,s,true)
 }
 for(let [x,z] of [[-111,3053],[-130,3080],[-195,2947],[-249,2959],[-237,2922],[-175,2916],[-209,2894],[-256,2945],[-194,2975]])tree(here,x,height(x,z),z,r(.84,1.31),true)
 // Vary density with clay pans and the humid flank of the mountain
 for(let j=0;j<4700;j++){
  let a=r(-.386,.386),d=sqrt(r(530**2,3583**2)),x=d*sin(a),z=d*cos(a),h=height(x,z)
  if(h<3.36||h>114||village(x,z)<56||max(abs(x)/122,abs(z-R)/120)<.83||abs(z-trail(x))<6||noise(x*.01,z*.013)<.278)continue
  tree(here,x,h-.35,z,min(r(.45,1.64),(.4142*z-abs(x))*.087),false)
 }
 for(let j=0;j<7600;j++){
  let x=r(95,995),z=r(1310,2730),m=md(x,z)
  if(x>.41*z||m>722)continue
  let h=height(x,z),s=min(r(1.9,5.89),(.4142*z-x)*.208)
  if(h>175||h<42||noise(x*.024,z*.025)*.7+noise(x*.01,z*.011)*.3<.23)continue
  rock(here,pick([0x172e24,0x233923,0x355026,0x3f602d,0x29452b]),x,h+s*.46,z,s,s*r(1.31,2.53),s*.92,'leaf',[r(-.16,.16),x,.1])
 }
 let blade=local(p,0,0,R,310),grass=new Shape
 function fan(x,z,y,s,reed=false){
  let main=reed?pick(jade):pick(dry),shade=reed?0x404f0d:0x845525
  let n=reed?15:7
  for(let j=0;j<n;j++){
   let a=2.4*j+s*3,b=s*r(.17,.89),u=s*r(.54,1.26),sx=x+b*.27*cos(a),sz=z+b*.27*sin(a)
   let e=(reed?.053:.067)*s
   let q=grass.v.length/3
   grass.v.push(sx-e,y-.038,sz-.27*e,sx+e,y-.038,sz+.27*e,sx+b*cos(a)+.18*s,y+u,sz+b*sin(a))
   grass.i.push(q,q+1,q+2)
   let c=C(shade);c.toArray(grass.c,grass.c.length);c.toArray(grass.c,grass.c.length);C(j%3?main:reed?0xffe467:0xffdb84).toArray(grass.c,grass.c.length)
  }
 }
 for(let j=0;j<33900;j++){
  let x=j<14300?r(-24,28):r(-92,88),z=R+(j<14300?r(20,49):r(-94,69)),d=z-river(x),a=abs(d)-width(x),y=height(x,z)
  let worn=min(abs(x-.54*d),abs(x-30-.54*d))
  if(y<.28||abs(z-trail(x))<3.18||a<4+17*ss(12,3,worn)||a<3+noise(x*.7,z*.4)*5)continue
  fan(x,z-R,y,(.136+noise(x*.37,z*.32)*.40)*r(.42,1.28))
 }
 for(let j=0;j<185;j++){
  let x=r(-63,65),z=river(x)+sign()*(width(x)+r(.23,6))
  let worn=min(abs(x-.54*(z-river(x))),abs(x-30-.54*(z-river(x))))
  if(worn<8)continue
  for(let k=0;k<15;k++){
   let a=x+r(-.74,.74),b=z+r(-.43,.43)
   fan(a,b-R,height(a,b),r(.34,1),true)
  }
 }
 grass.send(blade,'leaf')
 for(let i=0;i<280;i++){
  let x=r(-530,570),z=r(2370,3500),h=height(x,z)
  if(h<3||village(x,z)<51)continue
  let c=pick([0xab5b35,0x7d4129,0x9e5b2f]),s=r(.29,1.17)
  for(let j=0;j<7;j++){
   let a=j*2.39,u=r(.17,.84)*s
   let S=r(.74,2.42)*s
   rock(here,c,x+cos(a)*u,h+.054*s,z+sin(a)*u,s*.58,S,s*.53,'terrain',[0,a,.153*sin(a)])
   rock(here,c,x+.67*cos(a)*u,h-.078,z+.67*sin(a)*u,s*.89,.49*S,s*.9,'terrain',[0,a,.14*cos(a)])
  }
 }
}
function flight(t){
 return [29+(t-70)*.62,28.5+2.2*sin((t-70)*.128),R-272+10*sin((t-70)*.082)]
}
function balloon(p){
 let root=group(p),weave=local(root,0,0,0,112)
 let ribbon=0xa82718,lemon=0xffbb24,linen=0xfff3d4
 let prof=[[3.82,1.99],[5.54,2.74],[8.81,5.13],[12,7.62],[15.1,9.47],[17.84,10.13],[20.3,9.84],[23.34,8.6],[25.51,6.79],[27.08,4.39],[27.83,2.21],[28.04,.055]]
 let q=new T.CatmullRomCurve3(prof.map(([y,x])=>V(x,y,0)))
 let shell=new Shape
 for(let k=0;k<24;k++){
  let primary=[ribbon,lemon,linen,lemon,ribbon,0xd95619][k%6]
  shell.patch(10,42,(u,v)=>{
   let a=(u+k)*tau/24,o=q.getPoint(v),b=o.x*(1+.021*sin(PI*u))
   let c=primary
   if(abs(v-.482)*11+abs(u-.5)*1.67<1)c=k%3===2?ribbon:linen
   return [b*cos(a),o.y,b*sin(a),C(c).multiplyScalar(1.23+.29*sin(u*PI))]})
  let arr=[]
  for(let j=0;j<23;j++){let v=q.getPoint(j/22),a=k*tau/24;arr.push([v.x*cos(a),v.y,v.x*sin(a)])}
  path(root,0x934920,arr,.017,'cloth')
 }
 shell.send(root,'cloth')
 box(root,0x483024,0,.079,0,4.44,.15,1.79,'wood')
 for(let b of both){
  box(root,0x99562b,0,.61,b*.854,4.42,1.05,.071,'wood')
  box(root,0x99562b,b*2.18,.61,0,.072,1.05,1.7,'wood')
  box(root,hide,0,1.16,b*.857,4.49,.13,.116,'cloth')
  box(root,hide,b*2.176,1.16,0,.13,.13,1.71,'cloth')
  for(let j=-1;j<2;j++)box(root,0x6d422b,j*1.34,.57,0,.1,1.03,1.73,'wood')
  for(let j=0;j<23;j++){
   let y=.159+.042*j
   for(let k=0;k<2;k++){
    let w=k?1.76:4.42,n=k?18:44,pts=[]
    for(let l=0;l<=n;l++){
     let v=mix(-.5,.5,l/n)*w,f=.89+.014*cos(PI*(j+l))
     pts.push(k?[b*(1.33+f),y,v]:[v,y,b*f])
    }
    path(weave,pick([0xc08143,0xb1743e,0xe6aa61,0xa66735]),pts,.022,'wood')
   }
  }
  for(let k of both){
   rod(root,hide,[k*1.32,1,b*.69],[k*.97,2.52,b*.49],.054)
   rod(root,ink,[k*1.32,1,b*.69],[k*1.54,4.04,b*1.09],.015,iron)
   rod(root,ink,[k*1.32,1,b*.69],[k*.54,4.04,b*1.83],.017,iron)
   rod(root,steel,[k*.97,2.52,b*.49],[-k*.97,2.52,b*.49],.038,iron)
   add(weave,'t',steel,k*1.25,1.44,b*.796,.047,.087,.062,iron,[0,.21,.32])
  }
  cyl(root,0x403939,b*.442,2.65,0,.29,.46,.29,iron)
  for(let j=0;j<7;j++)add(weave,'t',steel,b*.442,2.58+.054*j,0,.296,.296,.296,iron,[PI/2,0,0])
  cyl(root,0x984526,b*.37,.59,0,.178,.81,.178,iron)
 }
 for(let j=0;j<8;j++){
  let x=[-1.75,-.91,.88,1.76][j%4],z=j<4?.42:-.43
  let skin=pick([0x8e503a,0xc7895e,0xe3a57f,0xf2c499,0x6c3724])
  let stature=r(.9,1.012)
  person(root,x,.13,z,stature,pick([0xdf672e,0x33475a,0x9b2622,0x4e5841,0xfce4a5]),skin,(j<4?0:PI)+r(-1.15,1.08))
  if(j%3===1){
   cyl(root,0xcdab67,x,.13+1.671*stature,z,.196,.021,.196)
   cyl(root,0xd7b973,x,.13+1.736*stature,z,.139,.12,.139)
   cyl(root,0x614132,x,.13+1.705*stature,z,.142,.041,.142,'cloth')
  }
 }
 let pilot=figure(root,0,.13,.247,{skin:0x855238,shirt:0xaa9759,pants:0x4f4437,yaw:.18})
 pilot.arm(1,[.29,1.67,.11],[.36,2.029,.116]);pilot.arm(-1,[-.291,1.108,.244],[-.136,1.105,.474])
 rod(root,0x544329,[.38,2.178,.293],[.38,2.522,.293],.024,'iron')
 box(root,ink,0,1.301,.812,.384,.24,.12,'iron')
 for(let b of both){
  cyl(root,cream,b*.089,1.319,.88,.067,.019,.067,'base',[PI/2,0,0])
  rod(weave,red,[b*.089,1.303,.898],[b*.092+.026,1.341,.898],.007)
 }
 let fire=group(root,0,2.813,0)
 for(let k of both){
  egg(fire,0xffbe51,k*.442,.583,0,.163,.704,.161,'lava')
  egg(fire,0xffddad,k*.442,.34,0,.198,.439,.177,'lit')
 }
 for(let i=0;i<15;i++)egg(fire,i%3?0xffb51f:0xffeec2,(i%3?-.442:.442)+r(-.109,.109),r(1.239,1.74),r(-.13,.13),r(.09,.29),r(.51,1.22),r(.1,.29),i%2?'lava':'lit',[.12*sin(i),0,.08*cos(i)])
 animate(root,t=>{
  root.position.set(...flight(t));root.rotation.y=.28*sin(t*.19)
  fire.scale.y=.04+(1.08+.13*sin(t*51)+.09*sin(17*t))*max(ss(.25,.8,sin(t*1.37)),ss(69.28,69.8,t)*ss(70.73,70.31,t),ss(73,74.3,t)*ss(76.6,76,t))
 })
}

function floodplain(p){
 // Low noses precede the backs. The crocodile's two converging keel rows run down its tail.
 for(let [x,z,a] of [[-10.2,R+7.21,1.72],[-24,R+19,1.39],[15,R-7,.84]]){
  let g=group(p,x,.03,z),q=new Shape,olive=0x3b3929,black=0x171717;g.rotation.y=a
  q.stem((v,u)=>skin(0x312a1a,0x625938,.36+.34*sin(71*v)+.18*cos(19*u)),[[.2,0,-2.67,.013],[.14,0,-2.26,.093],[0,0,-1.76,.19],[-.036,0,-1.15,.235],[0,0,-.55,.31],[0,0,.12,.338],[0,0,.69,.232],[0,0,.92,.175],[0,0,1.13,.177],[0,0,1.43,.093],[0,0,1.64,.127],[0,0,1.74,.018]],12)
  for(let k of both){
   for(let j=0;j<23;j++){
    let v=j/22,z=.62-2.92*v,y=.29*ss(1.2,.45,v)+.027*sin(j)
    q.stem(j%3?olive:0x716043,[[k*.138*(1-v),y-.092,z,.069],[k*.156*(1-v),y+.072,z-.064,.006]],5)
   }
   q.oval(olive,k*.107,.134,1.01,.065,.078,.103)
   q.oval(0xe7ce59,k*.128,.172,1.04,.036,.027,.034)
   q.oval(black,k*.142,.179,1.065,.009,.02,.012)
   q.oval(black,k*.061,.106,1.609,.024,.024,.038)
  }
  q.send(g,'wet');animate(g,t=>{g.position.y=-.112+.034*sin(t+x);g.rotation.y=a+.052*sin(.31*t)})
 }
 for(let i=0;i<7;i++){
  let x=65+3.3*i,z=river(x)+r(-6,8),g=group(p,x,0,z),q=new Shape
  g.rotation.y=r(-2,2);g.scale.setScalar(r(.71,1.14))
  let c=pick([0x69514b,0x56433f,0x574a47])
  q.oval(c,0,-.49,0,.76,.81,1.46)
  q.oval(c,0,-.075,1.35,.43,.43,.64)
  q.oval(0x774e48,0,.003,1.82,.454,.244,.383)
  for(let k of both){
   q.oval(c,k*.348,.241,1.095,.085,.125,.072,.1,-k*.48)
   q.oval(c,k*.271,.273,1.52,.101,.121,.103)
   q.oval(ink,k*.299,.311,1.591,.037,.038,.037)
   q.oval(c,k*.187,.208,1.97,.089,.084,.092)
   q.oval(ink,k*.187,.263,2.012,.039,.036,.043)
  }
  q.send(g,'wet')
  animate(g,t=>g.position.y=-.078+.111*sin(t*.83+x))
 }
 // White egrets hovering over the sprays.
 let birds=group(p),fly=[],wing=new Shape
 wing.patch(5,8,(u,v)=>[.457*v,.16*sin(v*PI)-.021*v*v,(.13-u*.249)*(1-v**3)-.156*v-.026*(u>.8?cos(24*v):0),v>.91?0xe3ddce:white])
 let b=new Shape
 b.oval(0xf5e9de,0,0,0,.066,.061,.16)
 b.stem(white,[[0,.011,.05,.054],[0,.12,.094,.029],[0,.139,.061,.022],[0,.185,.147,.032]])
 b.oval(white,0,.18,.15,.038,.042,.072)
 b.stem(0xfbb234,[[0,.18,.194,.021],[0,.161,.328,.002]])
 for(let k of both)b.stem(ink,[[.032*k,-.019,-.061,.009],[.028*k,-.132,-.148,.007],[k*.017,-.221,-.149,.004]],4)
 let main=inst(birds,b.geom(),44),feather=inst(birds,wing.geom(),88)
 for(let q of [main,feather]){q.frustumCulled=true;q.boundingSphere=new T.Sphere(V(0,0,R),96)}
 for(let i=0;i<44;i++)fly.push([r(-24,36),r(-16,16),r(0,tau),r(.5,2.75)])
 animate(birds,t=>{
  main.count=feather.count=0
  for(let [x,d,a,dy] of fly){
   let o=a+t*.43,X=x+cos(o)*3.42,z=river(x)+d+sin(o)*3,y=.25+dy*ss(-.56,.29,sin(o+1.2)),yaw=-o
   pose(main,X,y,z,1,1,1,.014,yaw)
   for(let k of both)pose(feather,X,y,z,k,1,1,.03,yaw,k*(.08+.92*sin(16*t+a)))
  }
  updateAll([main,feather])
 })
}
// A small workshop on the edge of the stock enclosure. The working side faces the cattle lane.
const dye=[0xc5211f,0xf5e3c3,0x1569a2,0xef9c24,0x15192a,0xf1eadb,0x25988c,0xcd2817]
const skinTones=[0x512718,0x6d3823,0x7b4231,0x633329,0x48251a]
function beadColor(i,j,n=12){
 let unit=mod(i,n),edge=min(unit,n-unit),line=j%10
 if(line===0||line===9)return dye[4]
 if(line===1||line===8)return dye[5]
 if(edge<1.2)return dye[1]
 if(edge<=line*.68)return dye[2]
 if(edge<=line*.68+1)return dye[3]
 return dye[0]
}
function neckpiece(g,x,y,z,s,rows){
 let q=new Shape
 for(let j=0;j<rows;j++){
  let rad=s*(.126+.012*j)
  for(let i=0;i<76;i++){
   let a=tau*i/76
   q.oval(beadColor(i,j,13),x+rad*sin(a),y-.007*j*s-.013*s*cos(a),z+rad*cos(a),.0085*s,.0081*s,.0085*s,0,0,5,3)
  }
 }
 q.send(g,'iron')
}
function fabric(g,x,y,z,w,h,d,c){
 box(g,c,x,y,z,w,h,d,'cloth')
 let border=c===dye[0]?0x1f2342:dye[3]
 for(let i=0;i<=4;i++){
  let a=i/5-.4
  box(g,border,x+a*w,y,z+.001,w*.039,h,d+.002,'cloth')
  box(g,border,x,y+a*h,z-.001,w,h*.032,d+.003,'cloth')
  box(g,cream,x+(a+.04)*w,y,z,w*.009,h,d+.004,'cloth')
 }
}
function artisan(g){
 // Seated craft worker in a checked wrap, left hand steadying the leather, right hand threading.
 const m=group(g,-.62,.022,-1.445),skin=0x905136,pattern=0xbc2c24
 egg(m,pattern,0,.813,0,.23,.372,.189,'cloth',[.13,0,0])
 egg(m,0x233263,0,.538,.174,.284,.185,.389,'cloth')
 for(let s of both){
  rod(m,pattern,[s*.167,1.018,.036],[s*.031,.65,.125],.066,'cloth')
  rod(m,skin,[s*.139,.54,.364],[s*.177,.078,.39],.069)
  egg(m,0x3c231c,s*.183,.051,.43,.073,.037,.151)
  for(let j=0;j<7;j++)rod(m,j%3?0x6d2635:0xebad34,[s*.212,1.027-.036*j,.069],[s*.063,.86-.029*j,.155],.0068,'cloth')
 }
 cyl(m,skin,0,1.154,.039,.084,.197,.087)
 neckpiece(m,0,1.115,.047,1,8)
 let face=group(m,0,1.309,.077)
 egg(face,skin,0,0,0,.127,.166,.14)
 egg(face,skin,0,-.062,.039,.107,.109,.117)
 egg(face,0x281416,0,-.104,.145,.046,.012,.016)
 egg(face,0x8f4139,0,-.113,.139,.04,.011,.017)
 egg(face,0x7a412d,0,-.039,.145,.022,.042,.034)
 for(let s of both){
  egg(face,skin,.021*s,-.065,.149,.018,.013,.018)
  egg(face,0x381811,.019*s,-.07,.156,.009,.005,.008)
  egg(face,skin,s*.123,-.019,0,.024,.046,.033)
  egg(face,0xf6d4b3,s*.054,-.019,.13,.031,.01,.011)
  egg(face,0x1b0c0c,s*.051,-.021,.139,.012,.011,.008)
  egg(face,0x281719,s*.055,.005,.131,.037,.006,.008,'base',[0,-s*.24,.079*s])
  egg(face,0x1c1210,s*.054,-.012,.139,.032,.004,.008,'base',[0,-s*.24,.04*s])
  egg(face,cream,s*.046,-.016,.146,.002,.002,.002,'lit')
  add(face,'t',gold,s*.135,-.08,.008,.019,.033,.028,iron)
  for(let j=0;j<8;j++)add(face,'e',dye[j],s*.135,-.105-.006*j,.008,.007,.006,.007,iron)
 }
 egg(face,0x1f1213,0,.064,-.039,.147,.149,.157)
 egg(face,0x151820,.015,.137,-.157,.118,.102,.111)
 for(let j=0;j<6;j++)add(face,'t',dye[[2,1,0,3,1,2][j]],0,.067+.013*j,-.02,.14,.159,.152,'cloth',[PI/2+.24,.07,.033])
 for(let j=0;j<31;j++)egg(face,0x1a1014,.13*sin(j*.43),.143+.02*sin(j*5.68),-.027+.123*cos(j*.43),.028,.044,.03,'cloth')
 box(m,0x795233,0,.444,0,.477,.064,.45,'wood')
 for(let b of both)for(let s of both)rod(m,0x5e3827,[b*.165,.44,s*.168],[b*.206,.023,s*.205],.034,'wood')
 for(let s of both){
  let wrist=group(m,s*.268,.908,.276)
  rod(m,pattern,[s*.174,1.026,.036],[s*.271,.902,.275],.077,'cloth','c')
  egg(m,skin,s*.265,.905,.272,.065,.069,.066)
  rod(wrist,skin,[0,0,0],[-s*.13,.011,.318],.048,'base','c')
  egg(wrist,skin,-s*.139,.011,.34,.057,.032,.081,'base',[0,-s*.45,0])
  for(let j=0;j<4;j++){
   let x=-s*(.12+j*.02),l=.082-.012*abs(1-j)
   rod(wrist,skin,[x,.014,.371],[x-.028*s,.011,.371+l*.7],.011,'base','c')
   rod(wrist,skin,[x-.028*s,.011,.371+l*.7],[x-.041*s,-.009,.371+l],.01,'base','c')
  }
  rod(wrist,skin,[-s*.165,.006,.349],[-s*.219,-.009,.393],.014)
  for(let j=0;j<7;j++){
   let z=.157+j*.014
   for(let k=0;k<28;k++){
    let a=k*tau/28
    add(wrist,'e',beadColor(k,j,7),-.4*s*z+.053*cos(a),.011+.054*sin(a),z+.014*cos(a)*s,.0067,.0067,.0067,iron)
   }
  }
  if(s===1)rod(wrist,steel,[-.18,-.009,.428],[-.25,-.035,.493],.0012,iron)
  animate(wrist,t=>{wrist.rotation.x=s===1?-.115-.154*cos(3.31*t):.043*sin(3.31*t+.6);wrist.rotation.y=s*.05*sin(t*3.31)})
 }
 let leather=group(m,0,.859,.738)
 box(leather,0x5c2e1e,0,0,0,.274,.018,.127,'wood')
 for(let j=0;j<10;j++)for(let i=0;i<28;i++)add(leather,'e',beadColor(i,j,13),-.126+i*.009,.012,(j-4.5)*.009,.0048,.0042,.0048,iron)
 let threaded=group(m,.017,.868,.731)
 for(let i=0;i<11;i++)add(threaded,'e',dye[i%8],-.006*i,i*.01,.011*sin(i*.42),.005,.006,.005,iron)
 rod(threaded,0xf3d9a4,[0,0,0],[-.072,.119,-.004],.0012)
 animate(threaded,t=>{threaded.scale.y=.763+.42*sin(3.31*t+1.58)})
 animate(face,t=>{face.rotation.x=.417+.071*sin(t*1.72);face.rotation.y=.21*sin(t*.83)})
}
function beads(g){
 // A strip being sewn, individual barrel beads, pierced centres, taut cord and brass catch.
 let bench=local(g,.42,.869,-.478,18),c=0x602c1c
 box(bench,c,0,.004,0,.217,.0076,.088,'wood')
 let seedBead=new Shape,ring=[[.00099,-.00253],[.00193,-.00271],[.00242,-.00261],[.00273,-.0023],[.00283,-.0014],[.00286,.00039],[.00281,.00193],[.0026,.00241],[.00226,.00268],[.00138,.00268],[.00094,.00247],[.00091,.00191],[.00091,-.00193],[.00099,-.00253]]
 seedBead.patch(14,ring.length-1,(u,v,i,j)=>{
  let [r,y]=ring[j],a=u*tau
  return [r*cos(a),y,r*sin(a),j===11||j===12?0x684031:j===8||j===9?0xf1daca:0xfff9f6]
 })
 let pieces=inst(bench,seedBead.geom(),610,'iron')
 function bead(color,x,y,z,a,b,d){
  pose(pieces,x,y,z,1,1,1,a,b,d,C(color).multiplyScalar(.81+.79*hash(x*180000,z*614000)))
 }
 for(let k of both)rod(bench,0xbb8455,[-.109,.009,k*.041],[.108,.009,k*.041],.0018,'cloth')
 for(let j=0;j<13;j++){
  let finish=29+floor(8*sin(j*.32))+floor(r(-2,2))
  let z=(j-6)*.00562
  rod(bench,0xf1d29b,[-.108,.011,z],[.109,.011,z],.00037,'cloth')
  for(let i=0;i<finish;i++){
   let x=-.102+.00555*i,y=.0118+r(-.00025,.00034),color=beadColor(i,j,14)
   if(j>=9)color=beadColor(i+3,12-j,14)
   bead(color,x,y-.00081,z,r(-.052,.052),r(-.042,.042),1.57+r(-.045,.045))
  }
 }
 let loose=[]
 for(let j=0;j<58;j++){
  let a=rand()*tau,u=r(.057,.115),x=.063+u*cos(a)*1.09,z=u*sin(a)
  if(abs(z)<.046&&x<.116)continue
  let c=pick(dye),flat=rand()<.42
  if(loose.every(([u,v])=>hy(x-u,z-v)>.0084)&&!(x>.02&&z>.042&&z<.072)){
   bead(c,x,.00286,z,0,a,flat?PI/2:0);loose.push([x,z])
  }
 }
 for(let i=0;i<5;i++){
  let x=-.111-.006*i
  rod(bench,i%2?0xbb7736:0xdeb451,[x,.007,-.043],[x,.007,.043],.0027,iron,'c')
 }
 let beadCord=[]
 for(let i=0;i<=54;i++){
  let u=i/54
  beadCord.push([.078+.057*u+.057*sin(2*PI*u),.001+.01*ss(.45,.27,u),.014+.04*u+.045*(1-cos(2*PI*u))])
 }
 path(bench,0xf1dea9,beadCord,.00063,'cloth')
 rod(bench,0xeee5cb,[.038,.003,.064],[.132,.0028,.055],.00068,iron,'c')
 add(bench,'t',steel,.135,.0029,.0547,.0034,.0014,.0061,iron,[PI/2,.095,0])
 for(let k of both)for(let j=0;j<32;j++){
  let x=j*.00655-.103
  rod(bench,0xd89947,[x,.008,k*.038],[x+.0036,.0083,k*.044],.00046,'cloth')
 }
 updateAll([pieces])
}
function workshop(g){
 let brown=0x73452b,creamwall=0xc9955e
 box(g,0x875e3f,0,-.003,0,6.91,.11,5.14,'terrain')
 // Open doorway, deep serving window, two windows over the worktop.
 for(let k of both){
  box(g,creamwall,3.36*k,1.37,0,.149,2.78,5.1,'terrain')
  box(g,creamwall,2.67*k,1.36,-2.47,1.4,2.74,.173,'terrain')
  box(g,creamwall,2.007*k,1.34,2.47,2.913,2.72,.164,'terrain')
  box(g,brown,2.04*k,1.55,-2.36,.125,1.85,.154,'wood')
  box(g,brown,.555*k,1.185,2.44,.102,2.33,.194,'wood')
 }
 for(let [y,h] of [[.396,.806],[2.605,.309]])box(g,creamwall,0,y,-2.47,4.15,h,.185,'terrain')
 box(g,creamwall,0,2.56,2.48,1.2,.44,.169,'terrain')
 box(g,brown,0,.808,-2.476,4.13,.114,.361,'wood')
 box(g,brown,0,2.454,-2.476,4.26,.12,.265,'wood')
 for(let x of [-.086,1.28,-1.298])box(g,0x304336,x,1.64,-2.472,.053,1.57,.067,'iron')
 for(let x of [-3.28,3.28])for(let z of [-2.44,2.48])box(g,brown,x,1.346,z,.171,2.8,.171,'wood')
 let hood=group(g,0,2.416,-2.59)
 for(let j=0;j<19;j++)box(hood,j%4?0x3b7468:0x2a594c,-1.895+j*.211,-.792,0,.208,1.59,.073,'wood')
 for(let k of both){
  box(hood,brown,1.625*k,-.8,.074,.082,1.573,.065,'wood')
  rod(hood,0xd9caa1,[k*1.3,-1.432,.052],[k*1.3,-1.348,.166],.016,iron)
 }
 animate(hood,t=>{let amt=ss(0,1.24,t-operatedAt[7])
  hood.rotation.x=mix(.087,1.365,operated[7]?1-amt:amt)})
 for(let i=0;i<10;i++){
  let x=-3.14+.695*i
  for(let k of both)rod(g,brown,[x,2.63,k*2.78],[x,3.37,0],.066,'wood')
 }
 for(let k of both){
  box(g,0x84654d,0,3.022,1.44*k,7.52,.048,3.02,'iron',[k*.246,0,0])
  for(let j=-39;j<=39;j++)rod(g,j%6?0x8b7966:0xa17455,[j*.094,3.436,0],[j*.094,2.69,2.921*k],.028,'iron')
  box(g,brown,0,2.678,2.891*k,7.529,.151,.079,'wood')
  for(let j=0;j<12;j++)box(g,creamwall,k*3.349,2.744+j*.054,0,.15,.057,4.84-.387*j,'terrain')
 }
 // PV modules, connectors and the lead to the light over the bench.
 for(let x of [-1.13,0,1.13]){
  box(g,0x152e4a,x,3.136,1.412,1.096,.077,1.919,iron,[.246,0,0])
  for(let j=-3;j<=3;j++)box(g,0xbac1c3,x+.175*j,3.178,1.427,.007,.009,1.907,iron,[.246,0,0])
  for(let j=-5;j<=5;j++)box(g,0xc3c4be,x,3.181-j*.0451,1.427+j*.18,1.087,.009,.008,iron,[.246,0,0])
 }
 for(let x of [-.9,.96]){
  rod(g,ink,[x,3.24,-.5],[x,2.241,-.416],.009)
  box(g,0x345952,x,2.192,-.43,.67,.097,.214,iron)
  box(g,0xffdf8e,x,2.132,-.43,.611,.036,.18,lit)
 }
 // Shelving, cloth bolts and finished bead collars.
 for(let k of both){
  for(let i=0;i<4;i++)box(g,brown,k*2.936,.31+.519*i,.022,.702,.057,3.82,'wood')
  for(let j=0;j<26;j++){
   let c=pick(dye),z=-1.73+j%9*.425,h=.52*floor(j/9)
   cyl(g,c,k*2.94,.523+h,z,.153,.633,.153,'cloth',[0,0,PI/2])
   cyl(g,0xc5a681,k*2.614,.523+h,z,.069,.036,.069,'wood',[0,0,PI/2])
  }
  for(let j=0;j<4;j++)fabric(g,2.681*k,2.06,.85-j*.529,.376,.72,.157,dye[(j+(k>0?0:2))%8])
 }
 for(let k of [-1,1])for(let l of [-1,1])box(g,brown,k*1.417,.439,-.61+.33*l,.077,.838,.077,'wood')
 for(let j=0;j<5;j++)box(g,j%2?0x985835:0x9b603e,0,.826,-1.026+.209*j,3.33,.086,.206,'wood')
 fabric(g,-1.313,.877,-.625,.69,.01,1.014,dye[0])
 for(let i=0;i<7;i++){
  let x=-1.452+.379*i+(i>1?.462:0),z=-.906+.079*sin(i)
  cyl(g,i%2?0xb37740:0x7f4621,x,.917,z,.121,.094,.121,'wood')
  cyl(g,dye[i],x,.962,z,.108,.036,.108,iron)
  for(let j=0;j<121;j++){let a=j*2.372,d=.099*sqrt(j/121)
   add(g,'e',j%10?dye[i]:dye[(i+1)%8],x+d*sin(a),.982+r(-.003,.003),z+d*cos(a),.007,.005,.007,iron)}
 }
 for(let k of both){
  let collar=group(g,k*1.683,1.829,-2.245)
  rod(g,0xcfaa65,[k*1.683,2.517,-2.248],[k*1.683,1.984,-2.245],.005)
  collar.rotation.x=1.24
  neckpiece(collar,0,0,0,1.343,10)
 }
 let b=group(g,1.223,.884,-.388)
 cyl(b,0xf3e8ce,0,.075,0,.081,.148,.082,iron)
 add(b,'t',0x245469,0,.151,0,.082,.082,.082,iron,[PI/2,0,0])
 cyl(b,0x451c0a,0,.153,0,.074,.003,.074)
 add(b,'t',0xf7e9cc,.083,.082,0,.061,.052,.071,iron)
 artisan(g);beads(g)
}
function cow(g,x,z,s,a,coat){
 let root=group(g,x,0,z),q=new Shape,d=0x34261e,shade=skin(coat,hide,.38)
 root.scale.setScalar(s);root.rotation.y=a
 q.oval(coat,0,1.085,0,.356,.433,.96)
 q.oval(coat,0,1.357,.545,.249,.248,.34)
 q.oval((x,y,z)=>z>.05?shade:coat,0,1.205,.737,.206,.317,.536,-.282)
 q.oval(shade,0,.989,.923,.075,.227,.194)
 q.stem(d,[[0,1.33,-.72,.036],[-.072,1.05,-.98,.033],[-.084,.568,-1.09,.021],[-.092,.366,-1.11,.058]])
 let head=group(root,0,1.404,1.063),h=new Shape
 h.oval(coat,0,-.129,.161,.172,.161,.295,.68)
 h.oval(0x584038,0,-.288,.359,.14,.11,.099)
 for(let k of both){
  h.oval(ink,.143*k,-.078,.206,.026,.027,.029)
  h.oval(ink,.062*k,-.271,.442,.026,.019,.025)
  h.oval(shade,.21*k,-.084,.036,.077,.174,.061,0,-1.931*k)
  h.stem(0xdac799,[[k*.084,.038,.045,.054],[k*.177,.079,.058,.046],[k*.31,.143,.095,.026],[k*.369,.26,.154,.008]],8)
  for(let v of both){
   let xx=k*.196,zz=.583*v
   q.stem(coat,[[xx*.87,1.166,zz,.141,.229],[xx,.88,zz,.139,.14],[xx,.576,zz-.094,.066],[xx,.213,zz+.046*k,.04],[xx,.097,zz+.053*k,.048]],8)
   q.oval(d,xx,.059,zz+.059*k,.06,.061,.085)
  }
 }
 q.send(root);h.send(head)
 animate(head,t=>{head.rotation.y=.32*sin(.83*t+x);head.rotation.x=.51*ss(.35,.92,cos(t*.88+z))})
}
function herder(g,x,z,a,repair=false){
 let m=group(g,x,0,z),skin=pick(skinTones)
 m.rotation.y=a
 let q=new Shape
 for(let k of both){
  q.stem(skin,[[k*.095,.851,.012,.084],[k*.092,.533,.068,.075],[k*.113,.324,.021,.063],[k*.122,.086,.03+k*.064,.041]])
  q.oval(0x35201b,k*.122,.056,.072+k*.064,.062,.03,.132)
 }
 q.oval(skin,0,1.603,.023,.105,.151,.119)
 q.oval(0x1c1314,0,1.682,.004,.112,.094,.121)
 q.oval(skin,0,1.592,.126,.025,.041,.029)
 q.oval(skin,0,1.478,.013,.074,.115,.071)
 for(let k of both){
  q.oval(0x150c0d,k*.042,1.61,.132,.021,.008,.006)
  q.oval(skin,k*.109,1.57,.019,.019,.046,.026)
 }
 q.send(m)
 let wrap=new Shape
 wrap.patch(54,54,(u,v)=>{
  let t=tau*u,a=.176+.044*cos(t*8)*(.75-v*.58)+.05*(1-v),b=.13+.025*sin(t*7)+.045*(1-v)
  return [a*sin(t)+.036*sin(3*v),.566+.896*v+.047*sin(t-.32)+.013*sin(7*t),b*cos(t),v>.96?0xc72a27:floor(17*u)%4===1||floor(33*v)%5===1?0x66192a:floor(33*v)%5===0?0xdd512a:0xd42b1e]
 })
 wrap.send(m,'cloth')
 neckpiece(m,0,1.463,.012,.742,5)
 let hand=group(m,.185,1.357,0)
 path(hand,skin,[[0,0,0],[.046,-.273,.093],[.04,-.195,.389]],.051)
 egg(hand,skin,.038,-.188,.409,.053,.071,.057)
 for(let j=0;j<6;j++)add(hand,'t',dye[j],.041,-.221+.002*j,.307+.012*j,.053,.053,.058,iron,[-.207,0,0])
 if(!repair)rod(hand,0x7a512b,[.09,-1.346,.45],[.043,.431,.378],.017,'wood')
 else {
  for(let j=0;j<8;j++)rod(hand,0x684828,[.04,-.19,.413],[r(-.54,.6),r(-.51,.15),r(.74,1.15)],.013,'wood')
  animate(hand,t=>{hand.rotation.x=.23*sin(2.4*t);hand.rotation.y=.2*cos(2.4*t)})
 }
 path(m,skin,[[-.17,1.39,0],[-.23,1.06,.065],[-.183,.829,.17]],.055)
}
function homestead(p){
 let villageGroup=group(p,VX,HUT,VZ)
 let g=local(villageGroup,0,0,0,380)
 workshop(g)
 const hutShells=new Shape
 function hut(x,z,a,s){
  let m=group(g,x,.014,z),mud=pick([0xaa7148,0xb77846,0x9d5f34,0xbc7949,0x8d5c43])
  m.scale.setScalar(s);m.rotation.y=a
  let q=new Shape
  q.patch(68,12,(u,v)=>{
   let f=mix(.208,tau-.208,u),w=.043*sin(11*f+v)+.056*sin(19*f)
   return [(2.766+w)*sin(f),-.116+2.321*v+.049*sin(f*5+v), (2.296+w)*cos(f),skin(mud,0x482a1a,ss(.31,0,v)*.421+.073*sin(17*f))]
  })
  q.patch(66,8,(u,v)=>{
   let a=u*tau,w=1-v
   return [2.993*w*sin(a),2.158+.337*sqrt(v)+.083*sin(7*a)*w,2.536*w*cos(a),skin(mud,0x542f23,.37+.126*sin(71*a))]
  })
  // Keep the skyline of the entire boma visible from high above in one mesh.
  let p0=V(),first=hutShells.v.length/3
  m.updateMatrix()
  for(let i=0;i<q.v.length;i+=3)p0.fromArray(q.v,i).applyMatrix4(m.matrix).toArray(hutShells.v,hutShells.v.length)
  hutShells.c.push(...q.c)
  for(let i of q.i)hutShells.i.push(first+i)
  for(let k of both){
   rod(m,hide,[k*.535,0,2.211],[k*.535,2.122,2.234],.087,'wood')
   for(let j=0;j<10;j++)rod(m,pick([0x684336,0x836148,0x7f5333]),[-2.12+.457*j,2.074,k*1.031],[-2.17+.457*j,2.182,k*(2.61-.017*(j-4.5)**2)],.05,'wood')
  }
  for(let j=0;j<21;j++){
   let b=.307+j*.282
   rod(m,0x513222,[2.72*sin(b),.03,2.25*cos(b)],[2.744*sin(b),2.28,2.277*cos(b)],.043,'wood')
  }
  box(m,hide,0,1.962,2.245,1.251,.376,.21,'wood')
  fabric(m,.306,.914,2.15,.388,1.818,.026,pick(dye))
  box(m,0x60412c,-1,.419,.064,1.09,.62,2,'wood')
  for(let j=0;j<6;j++)rock(m,0x443328,.53+.24*cos(tau*j/6),.047,.139+.22*sin(tau*j/6),.129,.138,.156)
  egg(m,0xe57f26,.524,.123,.129,.163,.297,.161,'lava')
  for(let j=0;j<4;j++){
   cyl(m,0x9d673d,.942+.144*j,2.49,-.508,.04,2.24,.041,'wood',[1.54,.096*j,.1])
  }
  if(rand()>.46){
   box(m,0x163451,-.63,2.523,0,1.36,.069,.984,iron,[.233,0,0])
   for(let j=-4;j<=4;j++)box(m,steel,-.63+.166*j,2.564,0,.013,.014,.981,iron,[.233,0,0])
  }
 }
 for(let c of [[-9,-.59,2.91,.93],[8,1.3,-2.46,1.07],[15,-3.3,-2.84,.85],[-19.7,-3.3,2.45,1.26],[-26,-9,1.31,.97],[-22,-18,.59,1.16],[-14,-23,.35,.92],[1,-25,.27,1.07],[12,-22,-.59,1.24],[21,-14,-1.64,1.08],[22,1,-1.76,.83],[-24,8,1.36,.87],[14,11,-1.92,1.12],[-14,16,2.94,.96],[-5,23,2.87,1.16]])hut(...c)
 hutShells.send(villageGroup,'terrain')
 // A woven hedge with two gates, and the inner night pen.
 function hedge(cx,cz,rx,rz,n){
  for(let j=0;j<n;j++){
   let a=j*tau/n
   if(abs(sin(a-.27))<.119)continue
   let x=cx+rx*cos(a),z=cz+rz*sin(a),s=r(.71,1.26),f=pick([0x5e4428,0x442a21,0x977242,0x7a4c25])
   rod(g,f,[x,0,z],[x+.169*cos(a),1.264*s,z+.19*sin(a)],r(.033,.064),'wood')
   for(let l=0;l<10;l++){
    let h=r(.153,1.041)*s,w=r(-.39,.39),len=r(.48,1.03)
    let tx=x+w*cos(a)-len*sin(a),tz=z+w*sin(a)+len*cos(a)
    rod(g,f,[x,h,z],[tx,h+.39,tz],.021,'wood')
    rod(g,f,[(x+tx)*.5,h+.195,(z+tz)*.5],[tx+.29*cos(a),h+r(.122,.821),tz+.31*sin(a)],.012,'wood')
    if(rand()<.19){
      let tone=pick([0x554716,0x535122,0x827237])
      for(let i=0;i<6;i++){
       let ax=tx+.091*cos(i*2),az=tz+.091*sin(i*2)
       rock(g,tone,ax,h+.36+.066*sin(i*3),az,.08,.018,.029,'leaf',[.266,i*2,cos(j+i)*.54])
       if(i%2===0)rod(g,0x94745a,[tx,h+.39,tz],[ax,h+.441,az],.005)
      }
     }
   }
  }
 }
 hedge(0,0,32,31,340);hedge(-9,-12,7.4,6.12,91)
 for(let i=0;i<14;i++){
  let x=-13.48+i%5*2.212,z=-15.18+floor(i/5)*2.84
  cow(g,x,z,r(.61,1.09),r(-1.148,1.282),pick([0x553730,0xf4d6b1,0xd7975d,0xe6bd94,0xa6552f]))
 }
 for(let c of [[-1.1,-6.11,1.51],[2.43,-6.761,-1.09],[7.1,-8.9,-.83],[4,-11,.047],[10,-11.7,.662]])cow(g,c[0],c[1],r(.83,1.04),c[2],pick([0xe6caa9,0x482d21,0x874829,0xb55c30]))
 herder(g,-2.931,-7.01,-2.626,true);herder(g,1.043,-8.761,1.536);herder(g,9.411,-10.29,.236)
 for(let j=0;j<29;j++){
  let a=r(.2,6.2),x=18.65*cos(a),z=17.522*sin(a)
  person(g,x,0,z,r(.75,1.05),pick(dye),pick(skinTones),r(-2.6,2.6))
 }
 let haze=group(g)
 for(let j=0;j<34;j++)add(haze,'e',0xb88454,r(-6,10),r(.16,.71),r(-14,-7),r(.4,1.46),r(.31,.71),r(.32,.97),'mist')
 animate(haze,t=>{haze.position.x=1.06*sin(.88*t);haze.position.y=.094*sin(2.67*t)})
 for(let j=0;j<1750;j++){
  let x=r(-31,31),z=r(-30,31)
  if(abs(x)<3.49&&abs(z)<2.59)continue
  let s=r(.021,.13)
  rock(g,pick([0x764326,0xa96f4a,0xa75f38,0xd4965f]),x,.006,z,s,s*.51,s*.71,'terrain')
 }
 for(let k of both){
  let x=k*4.179
  cyl(g,0x54452e,x,1.167,-3.42,.061,2.36,.055,'wood')
  for(let j=0;j<3;j++){
   let color=pick([0xdf9a28,0xb13e2a,0xeddcad])
   box(g,color,x+.28*j,.267,-4.121+.28*j,.296,.511,.187)
   box(g,color,x+.28*j,.56,-4.121+.28*j,.151,.067,.079)
  }
 }
 path(g,hide,[[-4.179,2.25,-3.421],[-6.1,2.084,-3.53],[-8,2.246,-3.69]],.012)
 for(let j=0;j<4;j++)fabric(g,-4.694-.88*j,1.611,-3.428-.057*j,.738,.981,.012,dye[(j+2)%6])
}
function uplands(p){
 const animals=local(p,-108,0,3054,555),base=group(animals,108,0,-3054)
 for(let [x,z,yaw,size] of [[-111,3059,3.01,1],[-115.4,3058,2.48,.85],[-124,3055,1.3,1.06],[40,3077,1.3,.91],[38,3079,1.6,.79]]){
  let g=group(base,x,height(x,z),z),q=new Shape,spots=0x884421,light=0xedad56
  g.rotation.y=yaw;g.scale.setScalar(size)
  function rosette(a,b){
   let cell=Infinity,next=Infinity
   for(let i=floor(a)-1;i<=floor(a)+1;i++)for(let j=floor(b)-1;j<=floor(b)+1;j++){
    let f=hy(a-i-.17-.66*hash(i,j),b-j-.17-.66*hash(i,j+4))
    if(f<cell){next=cell;cell=f}else if(f<next)next=f
   }
   return skin(light,spots,ss(.036,.18,next-cell))
  }
  let rug=(x,y,z)=>rosette(1.31*x+3.73*z,3.5*y)
  q.oval(rug,0,2.322,0,.362,.521,1.084,-.131,0,67,41)
  q.stem((v,u)=>rosette(8*v,6*u),Array.from({length:63},(_,i)=>[0,2.464+i*.0348,.638+.01369*i,.304-i*.00287]),47)
  for(let j=0;j<34;j++){
   let a=j/34,z=.38+.94*a,h=2.659+a*1.969
   q.stem(0x432c1c,[[0,h,z+.067,.033],[0,h+.091,z-.099,.009]],4)
  }
  for(let k of both)for(let l of both){
   let u=k*.229,v=l*.667
   q.stem((t)=>t<.44?spots:light,[[u,2.351,v,.203,.26],[u,1.913,v-.11,.139],[u,1.142,v-.064,.087],[u,1.029,v-.059,.1],[u,.205,v+.14*k,.059],[u,.064,v+.168*k,.075]],8)
   q.oval(hide,u,.078,v+.211*k,.078,.08,.119)
  }
  q.stem(hide,[[0,2.445,-1,.033],[.06,1.873,-1.151,.037],[.042,1.292,-1.197,.082],[.081,1.238,-1.207,.019]])
  q.send(g)
  let head=group(g,0,4.604,1.477),h=new Shape
  h.oval(light,0,.035,.091,.211,.226,.296)
  h.oval(0xd59648,0,.014,.383,.174,.137,.293)
  h.oval(0x67422b,0,.018,.577,.15,.115,.113)
  for(let k of both){
   h.oval(hide,k*.189,.102,.158,.037,.05,.052)
   h.oval(cream,k*.21,.124,.179,.011,.013,.011)
   h.oval(light,k*.242,.101,-.065,.168,.092,.044,.13,k*.46)
   h.stem(spots,[[k*.092,.142,0,.05],[k*.111,.39,-.016,.033]])
   h.oval(hide,k*.111,.39,-.016,.049,.054,.057)
  }
  h.send(head)
  if(x===-111||x===-115.4||x===40){
   let fork=forks.get(x<0?'-111,3053':'44,3077')
   let tip=[x+2.38*size*sin(yaw),height(x,z)+4.89*size,z+2.38*size*cos(yaw)]
   let arch=[mix(fork[0],tip[0],.64),max(fork[1],tip[1])+.42,mix(fork[2],tip[2],.64)]
   rod(base,0x49351f,fork,arch,.065,'wood')
   rod(base,0x624425,arch,tip,.031,'wood')
   for(let j=0;j<26;j++){
    let u=.2+.78*hash(j,x),a=2.4*j,off=hash(j,30)*.45+.085
    let start=tip.map((v,k)=>mix(arch[k],v,u))
    let leaf=[start[0]+off*cos(a),start[1]+.051+.17*sin(j),start[2]+off*sin(a)]
    rod(base,0x6c4f2b,start,leaf,.012,'wood')
    for(let b of both)for(let l=1;l<6;l++){
     let p=leaf.map((v,k)=>mix(start[k],v,l*.2))
     rock(base,b>0?0x788a36:0x556528,p[0]-.056*b*sin(a),p[1],p[2]+b*.056*cos(a),.055,.017,.101,'leaf',[.17,-a+.25*b,.07*j])
    }
   }
  }
  let leaves=group(head,0,-.018,.716)
  for(let j=0;j<12;j++)rock(leaves,0x627329,r(-.132,.131),r(-.069,.039),r(-.111,.089),.098,.036,.047,'leaf')
  animate(g,t=>{head.rotation.x=-.18+.192*sin(t*1.17+x);head.rotation.y=.18*sin(.61*t+x);leaves.rotation.x=.46*sin(t*6)})
 }
 for(let [x,z,yaw,size] of [[-108,3064,2.35,1],[-105.2,3062,2.32,.51],[-100,3069,1.425,.86],[-102,3060,2.51,.85],[-133,3091,-.99,1.112]]){
  let g=group(base,x,height(x,z),z),q=new Shape,c=0x746965
  g.rotation.y=yaw;g.scale.setScalar(size)
  q.oval(c,0,1.87,-.27,.956,1.185,1.793,-.061,0,18,14)
  q.oval(c,0,2.15,1.206,.744,.908,.882,-.158,0,18,14)
  for(let k of both){
   for(let v of both){
    let xx=.488*k,zz=.891*v
    q.stem(c,[[xx,1.727,zz,.36],[xx,1.077,zz,.298],[xx,.718,zz,.261],[xx,.313,zz+.084,.229],[xx,.027,zz+.142,.281]],12)
    for(let j=-1;j<=1;j++)q.oval(0xb4a190,xx+j*.111,.092,zz+.362,.081,.096,.066)
   }
   q.oval(0x211618,k*.561,2.226,1.739,.051,.056,.051)
   if(size>.6)q.stem(cream,[[k*.36,1.796,1.79,.103],[k*.491,1.521,2.201,.089],[k*.59,1.48,2.631,.053],[k*.681,1.565,2.978,.007]],9)
   let ear=group(g,k*.494,2.413,1.449),part=new Shape
   part.oval(0x625754,k*.509,-.18,0,.707,.896,.133,.09,-.34*k,17,16)
   part.oval(0x806459,k*.48,-.128,.047,.531,.737,.098,.107,-.47*k,12,8)
   part.send(ear,'terrain')
   animate(ear,t=>ear.rotation.y=k*(.227+.3*sin(1.86*t+x)))
  }
  q.stem(c,[[0,2.53,-1.656,.078],[0,1.471,-2.095,.049],[.123,.728,-2.231,.046]])
  q.send(g,'terrain')
  let trunk=group(g,0,2.215,1.926),joints=[]
  for(let j=0;j<11;j++){
   let u=group(j?joints[j-1]:trunk,0,j?-.21:0,0),s=.264-j*.0159
   egg(u,c,0,-.083,.006,s,.241,s,'terrain')
   joints.push(u)
  }
  animate(trunk,t=>{
   let curl=.21+.79*ss(-1,1,sin(t*(size<.7?1.939:.58)+x))
   for(let j=0;j<joints.length;j++){
    joints[j].rotation.x=-.112+.026*j-.258*curl*ss(1,8,j)
    joints[j].rotation.z=.049*cos(t*1.41+x+j*.439)*(size<.7?2:1)
   }
  })
 }
 for(let i=0;i<5;i++){
  let x=-129.44+1.024*i,z=3081.13+1.471*sin(3.41*i),g=group(base,x,height(x,z),z),q=new Shape
  let size=i<2?1:.453,yaw=sin(i*2),href=(u,v)=>height(x+size*(u*cos(yaw)+v*sin(yaw)),z+size*(v*cos(yaw)-u*sin(yaw)))
  g.scale.setScalar(size)
  g.rotation.set(Math.atan((href(0,-.65)-href(0,.84))/(1.49*size)),yaw,Math.atan((href(.27,0)-href(-.27,0))/(.54*size)),'YXZ')
  let c=0xbc7e3c
  let fur=i<2?c:(u,v,w)=>{
   let marks=sin(w*35+sin(18*v+i))+sin(v*56+sin(13*w+i))
   return skin(0xc48542,0x764023,ss(1.22,1.74,marks)*ss(.66,.39,abs(w)))
  }
  q.oval(fur,0,.327,-.141,.34,.313,.774,0,0,36,27)
  q.oval(c,0,.45,.433,.242,.318,.328)
  if(!i)q.oval(0x633717,0,.629,.577,.433,.511,.37)
  q.oval(c,0,.677,.74,.275,.288,.29)
  for(let k of both){
   q.oval(c,k*.189,.865,.66,.078,.112,.063)
   q.oval(0x352111,k*.103,.701,.997,.037,.024,.021)
   q.oval(cream,k*.065,.592,1,.09,.074,.076)
   q.oval(c,k*.188,.132,.621,.111,.096,.49)
   q.oval(c,k*.256,.195,-.576,.187,.162,.331)
  }
  if(!i)for(let n=0;n<68;n++){
   let a=n*2.4,xx=.342*sin(a),yy=.664+.356*cos(a),v=hash(n,9)
   q.stem(skin(0x3b2517,0x8d5627,v),[[xx*.53,.692+.18*cos(a),.56,.109],[xx,yy,.631+.082*v,.068],[xx*1.09,yy-.149-.083*v,.63,.001]],6)
  }
  for(let k of both){
   q.oval(0x593221,k*.195,.884,.704,.056,.063,.034)
   q.oval(0x9b5b2a,k*.1,.74,.974,.071,.023,.021,.09,k*.18)
   q.oval(0xf5c464,k*.107,.702,1.014,.021,.021,.009)
   q.oval(ink,k*.105,.703,1.021,.008,.012,.007)
   for(let j=0;j<4;j++)q.oval(0xc99059,k*(.113+j*.048),.077,1.014,.042,.074,.103)
   for(let j=0;j<7;j++)q.stem(0xd7bb92,[[k*.108,.599,1.052,.004],[k*.204,.589+.018*sin(j),1.104,.002],[k*(.253+j*.011),.55+.01*j,1.132,.0003]],3)

  }
  q.oval(0x271812,0,.642,1.038,.064,.032,.047)
  q.stem(c,[[0,.296,-.693,.054],[.283,.126,-1.041,.034],[.66,.072,-1.018,.03],[.85,.072,-.811,.061]])
  q.send(g,'cloth')
  animate(g,t=>g.scale.y=(i<2?1:.453)*(1+.019*cos(t*2+i)))
 }
 for(let j=0;j<15;j++){
  let high=j>6,x=high?-45+r(-2.44,2.48):r(-112,-92),z=high?R-65+r(-1.71,1.74):r(3048,3065)
  let rise=height(x,z)
  if(high){
   // Bare lower limbs of the acacia provide roosts below its thorn crown.
   let start=forks.get('-45,3095')
   x=-47.99+.83*(j-7)+.06*sin(x);z=3097.51+.56*cos(z)
   rise=start[1]+.79+.28*cos(j*3.45)
   let joint=[mix(start[0],x,.78),rise-.31,mix(start[2],z,.59)]
   rod(base,0x583a28,start,joint,.095,'wood')
   rod(base,0x68472e,joint,[x,rise-.046,z],.059,'wood')
   let branch=new Shape,wood=0x523025,dl=.15*sin(j*4.47)
   for(let k of both){
    let dx=k*(.26+.26*hash(j,k)),dy=.012+.258*hash(j,k+7),dz=.137*sin(j+k)
    let fork=[x+dx,rise+dy,z+dz]
    branch.stem(wood,[[x,rise-.041,z,.056],[x+.12*k,rise-.054,z+dl*.23,.043],[x+.81*dx,rise+.56*dy-.04,z+dz*.67,.023],[...fork,.008],[x+1.13*dx,rise+.029+1.08*dy,z+dz,.001]],7)
    for(let n=0;n<4;n++){
     let ax=fork[0]-.19*k+.074*k*n,ay=rise+.132*sin(j)+.061*n,az=z+.169*cos(j*n)+.18
     branch.stem(wood,[[x+.81*dx,rise+.56*dy-.04,z+dz*.67,.013],[ax,ay,az,.003],[ax+.03*k,ay+.071,az+.04,.0007]],5)
     if(hash(j,n)<.22)continue
     for(let b=0;b<8;b++)branch.oval(b%2?0x6b8033:0x52622d,ax+.049*cos(b),ay+.058*sin(b),az+.028*b,.045,.012,.099,-.4+.1*b,.65*sin(b),5,3)
    }
   }
   branch.send(base,'wood')
  }
  let g=group(base,x,rise,z),q=new Shape,c=high?0x47332e:0xb5aca2
  q.oval(c,0,.756,0,.132,.166,.289,-.312)
  q.stem(high?0xba8776:0xd4bca1,[[0,.807,.124,.09],[0,1.143,.163,.066],[0,1.274,.201,.048]])
  q.oval(c,0,1.281,.246,.087,.093,.123)
  q.oval(0xe45320,0,1.289,.313,.077,.044,.08)
  q.stem(0x231817,[[0,1.282,.347,.037],[0,1.261,.421,.032],[0,1.204,.42,.006]])
  for(let k of both){
   q.oval(0x2a211e,k*.112,.746,-.066,.031,.114,.298,-.45)
   q.stem(0x3b2922,[[k*.047,.683,0,.023],[k*.049,.324,-.065,.018],[k*.047,.036,.024,.015]])
   q.oval(0x1e1818,k*.047,.019,.078,.027,.017,.082)
   q.oval(0x151011,k*.072,1.306,.288,.012,.013,.013)
   if(!high)for(let i=0;i<4;i++)q.stem(ink,[[k*.041,1.328,.206,.013],[.021*i*k,1.481-i*.036,.004,.009]],4)
  }
  g.rotation.y=r(-2,2)
  if(high){
   g.scale.set(.836,.59,.82)
   q.oval(0x483832,0,.711,.023,.211,.346,.323,-.34)
   q.oval(0xebd6b9,0,.994,.133,.175,.092,.169)
   q.oval(0xba8776,0,1.259,.256,.083,.113,.11)
   for(let k of both)for(let i=0;i<9;i++){
    q.oval(i%2?0x372921:0x221d1d,k*(.16+.015*sin(i)),.72-.019*i,.119-.039*i,.055,.184,.149,-.76)
   }
  }
  q.send(g);animate(g,t=>g.rotation.x=.318*ss(.64,1,sin(t*1.52+x)))
 }
}
function safari(p){
 let car=group(p),olive=0x5c5b38,trim=0xd5b582,rubber=0x201f1a
 box(car,rubber,0,.536,0,1.68,.223,4.51)
 box(car,olive,0,.894,0,1.79,.581,4.841,iron)
 box(car,olive,0,1.222,1.734,1.837,.156,1.372,iron)
 box(car,ink,0,.942,2.432,1.287,.29,.073,iron)
 box(car,0x483a31,0,.682,2.501,1.984,.13,.2,iron)
 box(car,0x46513a,0,1.341,-2.372,1.843,.36,.108,iron)
 let wheels=[]
 for(let j=-7;j<=7;j++)box(car,steel,j*.08,.934,2.472,.019,.26,.021,iron)
 for(let s of both){
  for(let k of both){
   let wheel=group(car,s*.865,.456,k*1.514)
   wheels.push(wheel)
   cyl(wheel,rubber,0,0,0,.426,.301,.426,'base',[0,0,PI/2])
   cyl(wheel,steel,s*.159,0,0,.231,.071,.231,iron,[0,0,PI/2])
   cyl(wheel,olive,s*.189,0,0,.109,.1,.109,iron,[0,0,PI/2])
   for(let j=0;j<27;j++){
    let a=j*tau/27
    box(wheel,0x332c25,0,.429*cos(a),.429*sin(a),.319,.053,.076,'base',[a,.13,.02])
   }
  }
  box(car,olive,s*.884,1.282,-.636,.093,.241,3.444,iron)
  box(car,trim,s*.942,1.253,-.624,.028,.083,3.49)
  box(car,0xe3c476,s*.742,1,2.453,.213,.16,.101,lit)
  box(car,rubber,s*.906,.54,0,.216,.077,1.789)
  box(car,0x952a20,s*.766,1.093,-2.453,.172,.292,.055,iron)
  box(car,hide,s*1.021,1.592,.868,.09,.203,.28)
  for(let z of [-2.301,-1.06,.09,.938])rod(car,olive,[s*.858,1.354,z],[s*.847,2.143,z],.039,iron)
  for(let z of [-2.224,.72])rod(car,ink,[s*.827,2.13,z],[s*.827,2.66,z],.035,iron)
  rod(car,rubber,[s*.866,1.318,1.17],[s*.849,2.13,.798],.072,iron)
  rod(car,olive,[s*.851,2.122,-2.389],[s*.851,2.122,.938],.061,iron)
  for(let z of [-1.959,-.909,.217]){
   box(car,rubber,s*.944,1.274,z,.052,.047,.213)
   rod(car,rubber,[s*.935,.69,z-.105],[s*.935,1.37,z-.105],.009)
  }
 }
 box(car,0x53676a,0,1.728,.986,1.624,.838,.027,glass,[-.391,0,0])
 box(car,trim,0,2.659,-.741,1.955,.118,3.571,'cloth')
 for(let k of both)box(car,olive,k*.877,2.131,-.755,.139,.073,3.482,iron)
 cyl(car,rubber,0,1.178,-2.579,.442,.226,.442,'base',[PI/2,0,0])
 person(car,.397,.267,.433,.951,olive,0x5c3124,.1)
 for(let [x,z,a] of [[-.406,.42,-.48],[.39,-1.84,1.343],[-.38,-.588,-.414],[-.41,-1.783,-1.294]])
  person(car,x,.381,z,1.016,pick([0x7e4323,0xf7e2a6,0x235553]),pick([0xcf8860,0x61341f,0xe1b07e]),a,{pose:'phone'})
 let photographer=figure(car,.413,.402,-.682,{scale:1,shirt:0xb2a161,skin:0xa05e39,yaw:1.531})
 let body=photographer.root
 photographer.arm(-1,[-.218,1.305,.306],[-.087,1.537,.374])
 photographer.arm(1,[.328,1.354,.228],[.135,1.571,.213])
 box(body,ink,0,1.606,.228,.272,.164,.125,iron)
 cyl(body,rubber,0,1.606,.419,.086,.333,.086,'base',[PI/2,0,0])
 cyl(body,0x385170,0,1.606,.584,.073,.013,.073,iron,[PI/2,0,0])
 for(let z of [.32,.46,.547])cyl(body,steel,0,1.606,z,.088,.013,.088,iron,[PI/2,0,0])
 let grit=group(car)
 for(let j=0;j<26;j++)add(grit,'e',0xc7905d,r(-1.1,1.1),r(.2,.92),r(-7.8,-2),r(.511,1.83),r(.264,1.046),r(.426,1.238),'mist')
 for(let k of both){
  for(let j=0;j<16;j++){
   let a=(j+.5)*.182-.115
   for(let v of both){
    let x=k*.971,y=.468+.544*sin(a),z=v*1.514+.544*cos(a)
    box(car,0x393626,x,y,z,.185,.082,.139,iron,[PI*.5-a,0,0])
   }
  }
  for(let j=0;j<7;j++){
   box(car,0x28251d,k*.937,1.143,1.41+.09*j,.022,.074,.032,iron,[.27,0,0])
  }
  for(let z of [-1.834,-.738,.36]){
   box(car,0x8f7145,k*.413,1.28,z-.244,.743,.646,.118,'cloth',[.084,0,0])
   box(car,0xb39b63,k*.413,1.571,z-.268,.364,.225,.13,'cloth')
  }
  rod(car,olive,[k*.89,1.26,.66],[k*1.04,1.59,.89],.029,iron)
  rod(car,ink,[k*.53,.438,2.534],[k*.53,1.113,2.55],.035,iron)
  rod(car,rubber,[k*.37,1.262,1.23],[k*.63,1.542,1.064],.014,iron)
  rod(car,rubber,[k*.29,1.491,1.086],[k*.767,1.564,1.036],.012,iron)
 }
 rod(car,ink,[-.52,1.113,2.55],[.52,1.113,2.55],.039,iron)
 for(let [i,w] of wheels.entries())for(let j=0;j<6;j++){
  let t=j*PI/3
  cyl(w,0xc9ba95,i<2?-.199:.199,.148*cos(t),.148*sin(t),.024,.044,.024,iron,[0,0,PI/2])
 }
 animate(car,t=>{
  let a=(t-70)*.0122,x=12+261*sin(a),z=trail(x)
  car.position.set(x,height(x,z)+.038+.021*sin(19*t),z)
  car.rotation.set(-.27*(height(x+2,trail(x+2))-height(x-2,trail(x-2))),atan2(2,trail(x+1)-trail(x-1)),.017*sin(t*13),'YXZ')
  grit.scale.y=.64+.16*sin(4*t);body.rotation.y=1.526+.329*sin(.7*t)
  for(let w of wheels)w.rotation.x=x/.455
 })
}
function soda(p){
 // The takeoff moves like a zipper along the shallows. Each stroke carries the wingtip past the wrist.
 let sock=local(p,0,0,1020,5600),count=407,rose=0xeb6b73,pale=0xffcab9,black=0x221725
 let body=new Shape,wing=new Shape,feet=new Shape
 body.oval(pale,0,0,0,.123,.139,.263,.037,0,9,5)
 body.stem(pale,[[0,-.011,.182,.081],[0,.105,.247,.044],[0,.227,.271,.026],[0,.273,.194,.027],[0,.433,.193,.029],[0,.528,.273,.038]])
 body.oval(pale,0,.543,.316,.046,.053,.083)
 body.stem(black,[[0,.546,.363,.032],[0,.524,.41,.034],[0,.448,.418,.011]])
 wing.patch(7,9,(u,v)=>[v*.656,.13*sin(v*PI),(.5-u)*.356*(1.04-v**4)-.133*v-.042*sin(53*v)*u,u>.66?black:u<.241?rose:0xff8898])
 feet.stem(rose,[[0,0,0,.019],[0,-.29,-.042,.015],[0,-.59,.036,.011],[0,-.599,.121,.016]],4)
 let torso=inst(sock,body.geom(),count),wings=inst(sock,wing.geom(),count*2),legs=inst(sock,feet.geom(),count*2),ripples=inst(sock,geos.p,count*10,'foam'),targets=[torso,wings,legs,ripples]
 for(let q of targets){q.frustumCulled=true;q.boundingSphere=new T.Sphere(V(0,0,0),360)}
 let flock=[]
 for(let i=0;i<count;i++){
  let j=floor(i/9)
  flock.push([r(-114,-32)+.62*j+23*sin(.172*j),-92+j*4.23+r(-1,1),r(.869,1.09),r(0,tau),r(.13,1.34)+.076*j])
 }
 animate(sock,t=>{
  for(let m of targets)m.count=0
  for(let [sx,sz,s,a,delay] of flock){
   let v=13.5*sin((t-84.2-delay)*PI/42),run=ss(-.7,2.5,v),rise=ss(4.1,13.1,v)
   let x=sx+max(0,v)**1.31*4.92,z=sz+run*1.39*sin(t*.71+a),y=.475*s+rise*(18+6*sin(a))+.074*run*(1+.6*sin(t*16+a))
   let flap=sin(t*6.56+a),flying=ss(4,6,v)
   pose(torso,x,y,z,s,s,s,.19*flying,1.55,0)
   for(let k of both){
    pose(wings,x,y+.049,z+k*.063,s*k,s,s,0,1.55,k*mix(-1.33,flap*.925,run))
    pose(legs,x,y-.021,z+k*.037,s,s,s,1.5*flying+.62*run*(1-flying)*k*sin(17*t+a),1.55,0)
   }
   if(v>.05&&v<9.38)for(let i=0;i<10;i++){
    let u=mod(i*.1+t*.63+a,1),f=ss(.13,1,v)*ss(9.38,5.44,v)
    pose(ripples,x-u*8,.039,z+.094*sin(31.4*u),(.127+.211*u)*f,.123*(1-u)*f,.069+.155*u,.015,.56*sin(i),0)
   }
  }
  updateAll(targets)
 })
}
function thickets(p){
 let detail=local(p,0,0,R,350),f=new Shape
 function leaf(x,y,z,a,h,w,b,c){
  let q=f.v.length/3,cs=cos(a),sn=sin(a),u=b*cs,v=b*sn
  f.v.push(x,y,z,x+.51*u+w*sn,y+.55*h,z+.51*v-w*cs,x+.51*u-w*sn,y+.56*h,z+.51*v+w*cs,x+u,y+h,z+v)
  f.i.push(q,q+1,q+2,q+2,q+1,q+3)
  C(c).multiplyScalar(.51).toArray(f.c,f.c.length);for(let i=0;i<3;i++)C(c).toArray(f.c,f.c.length)
 }
 // The green riverine fringe is interrupted at the cattle cuts.
 for(let j=0;j<96;j++){
  let x=r(-93,98),z=river(x)-width(x)-r(9.4,20.5),s=r(.54,1.81),y=height(x,z)
  if(abs(x-.54*(z-river(x))+5)<13||abs(x-30-.54*(z-river(x)))<10||abs(z-trail(x))<3)continue
  let top=y+s*r(.65,1.33)
  for(let i=0;i<8;i++){
   let u=x+s*r(-.78,.78),v=z+s*r(-.71,.71),h=top+s*r(-.32,.48)
   rod(detail,0x5e4226,[x,y-.23,z-R],[u,h,v-R],s*.023,'wood')
   rock(detail,pick([0x344619,0x4e651e,0x647831,0x41542a]),u,h,v-R,.71*s,.5*s,.629*s,'leaf')
   for(let l=0;l<24;l++){
    let a=l*2.42,d=r(.16,.73)*s
    leaf(u+d*cos(a),h+s*r(-.17,.35),v-R+d*sin(a),a,r(.07,.36)*s,.089*s,.24*s,pick([0x718638,0x737d2f,0x96a041,0x325526]))
   }
  }
 }
 for(let i=0;i<21500;i++){
  let x,z,s
  if(i<8400){x=r(-18,23);z=R+r(23,46);s=r(.16,.497)}
  else if(i<14700){x=r(-150,-84);z=r(3045,3092);s=r(.098,.366)}
  else{x=r(-182,173);z=r(2976,3126);s=r(.15,.494)}
  let d=z-river(x),a=abs(d)-width(x),worn=min(abs(x-.54*d),abs(x-30-.54*d)),y=height(x,z)
  if(a<5+19*ss(13,6,worn)||abs(z-trail(x))<2.428||y<.16||village(x,z)<42)continue
  let c=pick([0xb4882a,0xc0903a,0xcc9a2e,0xbf8426,0xf2c25b,0xffdd83])
  for(let j=0;j<6;j++)leaf(x,y-.029,z-R,j*2.4+.39*i,s*r(.58,1.27),.017*s,r(.4,.89)*s,c)
  if(i<8400&&i%5===0){
   let h=s*r(1.11,1.61)
   rod(detail,0xdbac44,[x,y-.02,z-R],[x+.13*h,y+h,z-R-.24*h],.0035,'leaf')
   rod(detail,0xffda8b,[x+.13*h,y+h,z-R-.24*h],[x+.16*h,y+1.17*h,z-R-.284*h],.012,'leaf')
  }
 }
 // A sunlit verge between lens and hoof track. Fine stems read separately against water.
 for(let i=0;i<5100;i++){
  let x=r(-12,15),z=R+r(24,39),y=height(x,z),s=r(.156,.57)
  if(y<1.6||abs(x-.54*(z-river(x)))<10.23)continue
  let c=pick([0xd49d3d,0xfad977,0xffcd52,0xcc9330,0xffe798])
  for(let j=0;j<6;j++){
   let a=j*2.41+.8*i
   leaf(x,y-.018,z-R,a,s*r(.85,1.48),s*.023,s*r(.14,.64),c)
  }
  if(i%6===0){
   let h=s*r(1.2,1.72),a=.116*h,b=-.151*h
   rod(detail,0xffd266,[x,y,z-R],[x+a,y+h,z-R+b],.0031,'cloth')
   for(let j=0;j<4;j++)leaf(x+a,y+h*.98,z-R+b,j*1.82,.096,.007,.027,cream)
  }
 }
 // Churned ground gives way to taller bronze tussocks on the far bank.
 for(let i=0;i<2100;i++){
  let x=r(-132,129),z=R-r(35,228),d=z-river(x),a=abs(d)-width(x)
  if(a<14||abs(z-trail(x))<3.6||noise(x*.074,z*.058)<.289)continue
  let s=r(.21,.618),c=pick([0xc29c46,0xf4d663,0xa48128,0xb8933a,0xb6931e,0xf2c45b])
  for(let j=0;j<9;j++){
   let tx=x+r(-2.7,2.7),tz=z+r(-1.4,1.4),y=height(tx,tz),v=r(.63,1.16)*s
   for(let k=0;k<4;k++)leaf(tx,y-.102,tz-R,2.41*k+.73*j,v*r(.88,1.45),v*.149,v*r(.39,.88),c)
  }
 }
 let grass=f.send(detail,'leaf'),base=grass.material
 grass.material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:base.uniforms,fragmentShader:base.fragmentShader,
  vertexShader:'uniform float tm;\n'+base.vertexShader.replace('vec4 v=vec4(position,1.);','vec4 v=vec4(position,1.);v.x+=.024*sin(position.x*.81+position.z*1.1+tm*2.15)*color.r;')})
 // Repeated blocks of closed-canopy forest, denser through the shoulders than the talus.
 for(let j=0;j<13200;j++){
  let x=r(173,1016),z=r(1370,2581)
  if(x>.405*z||md(x,z)>597)continue
  let h=height(x,z)
  if(h<35||h>173||noise(x*.011,z*.012)<.24)continue
  let s=min(r(1.921,5.938),(.4142*z-x)*.343),a=r(0,6.28)
  rock(p,pick([0x183924,0x253f24,0x27502a,0x355828,0x547539]),x,h+s*.35,z,s*1.43,1.33*s,s*1.47,'leaf',[.09,a,.14*sin(a)])
  rock(p,pick([0x41662d,0x49652d,0x638533]),x+s*.409,h+s*1.38,z,s*.951,.761*s,s*.976,'leaf',[.174,a,-.16])
 }
}
function chase(a,dist=3.38,raise=1.08,view=.1,f=38){
 let {x,y,z,fall,meet}=family(68+a)
 return [a,[x+dist,y+raise,z+dist*view],[x-.19,y+.665-fall*.116,z-.21],f]
}
register(7,{height,color,seaColor:0x6e4733,cut:(x,z)=>fine(x,z)<.959,
 build(p){plains(p);migration(p);savanna(p);balloon(p);floodplain(p);homestead(p);uplands(p);safari(p);soda(p);thickets(p)},
 views:{
  match:[[3.48,7.52,R+42],[4.95,7.95,R],38,69.65],
  sweep:[[2.72,8.9,R+39.2],[3.81,9.024,R],40,69.65],
  bend:[[-.41,7.46,R+43],[1.25,7.97,R],37,70.18],
  reach:[[5.57,7.08,R+43],[6.54,7.71,R],38,71.29],
  action:[...chase(2.39,3.75,1.28,-.4,37).slice(1),70.39],
  back:[[36,8,R-51],[0,1,R+9],40,69.47],
  basket:[[32.15,30.88,R-266.81],[29,30.81,R-272],45,70],
  street:[[VX-4.67,HUT+1.65,VZ-4.072],[VX-1.72,HUT+1.288,VZ-9.24],54,70],
  inside:[[VX+.574,HUT+1.42,VZ+1.245],[VX-.057,HUT+1.199,VZ-1.375],49,70],
  pride:[[-124.472,height(-127,3081)+1.592,3086.85],[-127.55,height(-127,3081)+.414,3081.1],35,70],
  roost:[[-42.49,height(-45,3095)+6.35,3104.42],[-45.08,height(-45,3095)+5.01,3097.33],34,70],
  ridge:[[-90,12.51,3072],[-108,height(-108,3064)+1.93,3061],27,70],
  safari:[[21,height(12,trail(12))+1.75,trail(12)-7.2],[12,height(12,trail(12))+1.32,trail(12)],24,70],
  lake:[[-3,3.47,1096],[-18,1.98,1022],32,93.5],
  pen:[[VX+23,HUT+32,VZ+27],[VX,HUT,VZ],53,68],
  macro:[[VX+.526,HUT+1.039,VZ-.258],[VX+.427,HUT+.879,VZ-.465],33,70]
 },interact:'Tilt the workshop shutter',
 keys:[[.95,[9,18,R+77],[-2,3,R-8],42],[1.22,[-1.5,4.35,R+17],[-7,.6,R-14],42],
 chase(1.64,4.33,1.4,.47,39),chase(1.97,3.86,1.25,-.17),chase(2.38,3.45,1.22,-.37),
 chase(2.96,3.72,1.35,-.28),chase(3.42,3.94,1.49,.13),[3.76,[-8.47,3.23,R-13.51],[-11.08,2.41,R-17.29],41],[4.04,[-10.19,3.44,R-13.01],[-12.84,2.76,R-17.02],40],
 [4.39,[-11.67,3.27,R-13.61],[-13.59,2.93,R-17.56],38],[4.76,[4,10,R+10],[-8,3,R-23],49],[5.14,[27,91,R+114],[-6,27,R-144],54]]
})
})();
