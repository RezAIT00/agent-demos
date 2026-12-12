const rail=blades[0],R=220,S=PI*R/2,M=474,end=2*S+M
const tunnelStart=end+1969,tunnelEnd=tunnelStart+PI*457,circuit=tunnelEnd+1969
function track(s){
 if(s>=tunnelStart){
 if(s<tunnelEnd){let a=PI+(s-tunnelStart)/457;return [0,457*cos(a),1420+457*sin(a),a]}
 s-=circuit
 }
 let a=cl(s/S)*PI/2+cl((s-S-M)/S)*PI/2
 let y=s<0?457:s<S?237+R*cos(a):s<S+M?237-s+S:s<end?-237+R*cos(a):-457
 let z=s<0?3389+s:s<S?3389+R*sin(a):s<S+M?3609:s<end?3389+R*sin(a):3389-s+end
 return [0,y,z,a]}
function service(t){
 if(t<55)return 390+292*(1-(1-t/55)**2)
 if(t<148)return 682
 let h=t-148,s=max(0,h-28)
 return 682+(h<10?1.3*h*h:26*(h-5))-(s<10?1.02*s*s:20.4*(s-5))
}
const carSpace=25.2
function placeTrain(t){
 let d=service(t)
 if(t>192){
 let start=service(192),run=(circuit-start+390)/18.4,elapsed=mod(t-192,192+run)
 if(elapsed>=run)d=service(elapsed-run)
 else{let q=elapsed/run;d=start+(circuit-start+390)*q+run*q*(1-q)*((1-q)*(5.6-18.4)-q*(584/55-18.4))}
 }
 for(let i=0;i<8;i++){let s=d-i*carSpace,a=track(s-8.75),b=track(s+8.75),g=railCars[i];g.position.set(0,(a[1]+b[1])/2,(a[2]+b[2])/2);g.rotation.x=atan2(a[1]-b[1],b[2]-a[2])
 for(let j=0;j<2;j++){let p=j?b:a,bog=g.userData.bog[j];bog.position.set(...p);bog.rotation.x=p[3]}}
 for(let car of railCars)car.updateWorldMatrix(true,false)
}
function buildRail(){

 const navy=0x113c70,skyBlue=0x2b76ad,snow=0xf5f5ee,rubber=0x1b2530,graphite=0x35414a,aluminium=0xacb6bc
 const sides=[-1,1],cabindark=0x1a2533,bluecloth=0x315574,umber=0x69423b
 const keepSeed=seed;seed=983474
 const railPoint=(s,x,h)=>{let [,y,z,a]=track(s);return [x,y+cos(a)*h,z+sin(a)*h]}
 const first=-1969,n=Math.ceil((tunnelEnd-first)/4),step=(tunnelEnd-first)/n
 function contactHeight(car){
  // Recover distance from the forward bogie. This also works in free ride after
  // the credits, where the leading car traverses a separate easing curve.
  let f=car.userData.bog[1],a=f.rotation.x,y=f.position.y,z=f.position.z
  let s=(a>PI?tunnelStart+(a-PI)*457:a===PI?end+3389-z:a>PI/2?S+M+(a-PI/2)*R:a===PI/2?S+237-y:a>0?R*a:z-3389)-8.75
  let j=floor(mod(s-first,circuit)/step),b=car.rotation.x
  const at=i=>{
   let [,y,z]=railPoint(first+mod(i,n)*step,0,5.85)
   y-=car.position.y;z-=car.position.z
   return [y*cos(b)+z*sin(b),-y*sin(b)+z*cos(b)]
  }
  let l=at(j),r=at(j+1)
  if(l[1]>0){r=l;l=at(j-1)}
  else if(r[1]<0){l=r;r=at(j+2)}
  return mix(l[0],r[0],-l[1]/(r[1]-l[1]))
 }
 // Sample the same track function for the elevated structure, both rails, the
 // contact line and the feeders. Each four-metre chord carries six concrete ties.
 function way(){
  let hv=(i)=>6.02+.48*(2*mod(i,11)/11-1)**2
  let region=rail,tiny=rail
  for(let i=0;i<n;i++){
   let s=first+(i+.5)*step,[,y,z,q]=track(s),tunnel=s>=tunnelStart
   let bank=s<0||s>end&&s<tunnelStart
   if(i%72===0){
    region=group(rail)
    let [,cy,cz]=track(s+35*step)
    tiny=group(local(rail,0,cy,cz,373),0,-cy,-cz)
   }
   let block=(x,h,w,H,c,d=step+.008,type='base',u=0)=>box(d<.25&&w<2.5?tiny:region,c,x,y+h*cos(q)-u*sin(q),z+h*sin(q)+u*cos(q),w,H,d,type,[q,0,0])
   let link=(x,h,x1,h1,r,c,t='base')=>rod(region,c,railPoint(s-step/2,x,h),railPoint(s+step/2,x1,h1),r,t)
   block(0,-.703,5.62,.81,0xdadad1)
   block(0,-1.522,3.92,.97,0xb6b8b1)
   block(0,-2.129,3.2,.26,0x8f999d)
   block(0,-.29,2.68,.071,0x656864)
   if(i%7===3&&bank){
    block(0,-7.04,2.37,9.88,0xc2bfb3,2.5)
    block(0,-2.64,4.2,.51,0xb9bcb6,3.13)
    block(0,-3.06,2.99,.52,0xd3d0c6,2.63)
    block(0,-7.25,3.42,.56,0x787e7f,3.31)
    block(1.27,-5.13,.13,5.5,0x828984,.16)
    for(let k of sides){
     block(k*1.09,-2.34,.74,.18,ink,1.63)
     block(k*1.42,-6.71,.136,8.28,0x646e6e,.23)
    }
   }
   if(!tunnel&&s>16&&s<end-16&&i%12===0&&(s<365||s>434)){
    block(0,-2.456,4.47,.68,0x89949a,1.63)
    for(let k of sides){
     let a=railPoint(s,k*1.66,-2.69)
     // The braces land behind the outer face. Preserve the open slit between sea and viaduct.
     let dist=Math.hypot(a[1],a[2]-3389),dx=max(4,min(12,dist/30))
     rod(rail,0x818d92,a,railPoint(s+3.25,k*2,-dx),.34,iron)
     rod(rail,0xa5b2b3,railPoint(s+6.5,k*1.36,-2.1),railPoint(s+3.25,k*2,-dx),.27,iron)
    }
   }
   for(let k of sides){
    block(k*.72,-.1,.107,.185,0x54585a,step+.023,iron)
    block(k*.72,-.018,.091,.039,0xbcc6c9,step+.025,iron)
    block(k*2.17,-.19,1.16,.22,0xacaea9)
    block(k*2.69,.045,.233,.534,0xe2e5dc)
    block(k*2.237,-.076,.059,.019,0xf3bf4b)
    block(k*2.71,-.977,.226,.124,0x89969a)
    block(k*2.804,-.51,.052,.14,steel)
    block(k*2.866,-.742,.113,.079,graphite)
    if(i%3===0){
     block(k*2.687,.505,.071,.447,0x95a0a3,.084)
     block(k*2.822,-.553,.074,.763,0x596871,.123)
     block(k*2.729,.35,.113,.119,0xffb86b,.32,lit)
    }
    link(k*2.687,.704,k*2.687,.704,.037,steel)
    if(i%10===0){
     block(k*2.17,-.054,.52,.042,0x394549,.51)
     for(let j=-3;j<=3;j++)block(k*2.17,-.029,.525,.016,0x838b89,.031,iron,.066*j)
    }
   }
   if(!tunnel&&i%32===6&&(s<454||s>714)){
    block(-3.38,-.245,1.39,.33,0xb5beb9,3.67)
    block(-4.03,.451,.081,1.36,steel,3.61)
    block(-3.87,.951,.043,.073,gold,3.62)
    block(-3.75,.44,.46,1.05,0x626f73,1.34)
    for(let k of sides)block(-3.4,.47,1.27,.88,steel,.077,'base',1.79*k)
   }
   let near=s>-645&&s<end+550
   if(near){
    for(let l=0;l<6;l++){
     let u=(l-2.5)*step/6
     block(0,-.207,2.32,.13,0x8a8980,.232,'base',u)
     for(let k of sides){
      block(k*.72,-.137,.34,.04,0x383a3d,.19,'base',u)
      for(let d of [-1,1])block(k*.72+d*.112,-.091,.062,.078,0x7b513d,.114,iron,u)
     }
    }
   }else block(0,-.217,2.22,.129,0x888883)
   let x=j=>.153*cos(PI*j/11)
   link(x(i),5.85,x(i+1),5.85,.022,0x4d4b42)
   link(x(i),hv(i),x(i+1),hv(i+1),.022,0x4b4e50)
   if(i%2===0)rod(rail,0x544d41,railPoint(s-.5*step,x(i),5.85),railPoint(s-.5*step,x(i),hv(i)),.011)
   if(i%11===0){
    let mast=-2.43,platform=s>473&&s<692
    if(platform)mast=-8.04
    block(mast,3.53,.189,7.1,0x637384,.173,iron)
    block(mast,.34,.332,.72,0x78796e,.39)
    block((mast+.57)/2,6.86,.57-mast,.123,0x394954,.117)
    rod(rail,steel,railPoint(s,mast,5.48),railPoint(s,mast+1.42,6.83),.056)
    block(x(i),6.57,.066,.59,0x515550,.059)
    for(let m=0;m<5;m++)block(x(i),6.51+.065*m,.191,.028,0xc0c9c3,.171,iron)
    if(!platform){
     block(mast-.21,6.34,.692,.063,steel,.075)
     block(mast-.48,6.482,.126,.29,0x6c8472,.118)
    }
   }
  }
  // The return loop is lined inside both shoulders. Cross-ribs and narrow pools of
  // light give the live passenger a sense of speed even below the terrain.
  grid(rail,32,196,(u,v)=>{let a=u*PI
   return railPoint(tunnelStart+(tunnelEnd-tunnelStart)*v,4.92*cos(a),-.41+8.51*sin(a))
  },0x3a4345)
  for(let j=0;j<=99;j++){
   let s=tunnelStart+(tunnelEnd-tunnelStart)*j/99
   for(let k of sides){
    rod(rail,0xffd895,railPoint(s,3.584*k,4.92),railPoint(s+2.7,3.584*k,4.92),.067,lit)
    rod(rail,0x7a746b,railPoint(s,4.125*k,1.015),railPoint(s+14.64,4.125*k,1.015),.095)
   }
   for(let i=0;i<20;i++){
    let p=m=>railPoint(s,4.84*cos(m*PI/20),-.41+8.43*sin(m*PI/20))
    rod(rail,0x454b50,p(i),p(i+1),j%99===0?.32:.11)
   }
  }
 }
 // A midpoint platform. Its local Y points radially into the sky, along the same
 // gravity vector as the stopped cars. It is built in place, never camera-relative.
 function midway(){
  let deck=group(rail,0,0,3609);deck.rotation.x=PI/2
  let p=local(deck,0,0,0,480)
  box(deck,steel,-5.3,.49,0,7,.84,219)
  box(deck,0xece5ce,-5.3,1.1,0,7,.407,219)
  box(deck,0x81c9cb,-5.1,6.728,0,6.94,.095,219,glass)
  box(deck,0x8db0ba,-8.627,3.782,0,.041,4.85,218,glass)
  box(deck,0xd98e19,-2.22,1.312,0,.282,.028,219)
  box(deck,0xeae0c7,-1.857,1.307,0,.097,.03,219)
  for(let i=-15;i<=15;i++){
   let z=i*7
   box(deck,aluminium,-8.06,3.88,z,.237,5.37,.218,iron)
   box(deck,aluminium,-5.086,6.63,z,7.21,.195,.157,iron)
   box(p,0x454d4e,-5.341,6.387,z,5.479,.286,.121)
   box(p,0x738580,-8.61,3.85,z,.181,4.989,.068)
   rod(p,aluminium,[-8.04,4.733,z],[-4.94,6.644,z],.081,iron)
   box(p,cream,-3.65,6.308,z,2.76,.072,.143,lit)
   box(p,0x687378,-5.83,1.309,z,4.97,.012,.021)
   for(let j=-10;j<=10;j++)box(p,0xffca60,-2.22,1.334,z+j*.33,.204,.016,.03)
   for(let j=0;j<6;j++)box(p,0xf2dfc0,-6.8+j*.177,1.307,z,.019,.01,6.946)
   if(i%4===0){
    let g=group(p,-6.68,1.307,z)
    for(let k of [-1,1]){
     box(g,ink,0,.213,1.405*k,.498,.43,.083)
     box(g,0x67514a,-.267,.55,1.405*k,.072,.884,.061)
    }
    for(let j=-2;j<=2;j++){
     box(g,0xa56943,j*.091,.452,0,.078,.077,3.18,'wood')
     box(g,0xb3734c,-.269,.768+j*.095,0,.072,.078,3.18,'wood')
    }
    box(p,ink,-3.71,5.33,z,.113,.083,.067)
    box(p,ink,-4.71,5.33,z,.113,.083,.067)
    box(p,ink,-4.22,4.93,z,2.25,.642,.164)
    for(let k of sides)for(let j=0;j<6;j++)box(p,j>2?0xfdbf6d:0x92e3d4,-4.98+j*.283,4.967,z+k*.085,.127,.056,.012,lit)
   }
   if(i%4===2||i%4===-2){
    let g=group(p,-6.67,1.304,z)
    box(g,0x4c6468,0,.95,0,.95,1.9,1.33)
    box(g,0x34414a,.492,1.31,0,.044,.937,1.19)
    box(g,0xc1ebe2,.514,1.74,0,.042,.117,1.1,lit)
    for(let q=0;q<3;q++)for(let j=0;j<6;j++){
     cyl(g,[0xf5b54d,0xdd5e39,0x689e77,cream,0x919db2][(j+q)%5],.522,1.556-q*.249,-.443+.18*j,.061,.171,.058)
     box(g,cream,.527,1.446-q*.249,-.443+.18*j,.062,.018,.143,lit)
    }
    box(g,ink,.497,.332,0,.046,.242,.817)
   }
   for(let j=0;j<(i%3===0?5:2);j++){
    let x=-r(2.969,5.756),a=z-2.52+j*1.16,v=r(.88,1.09)
    person(p,x,1.309,a,v,pick([0xaa5240,0x476f72,ink,0x567990,cream,0x9a5b38]),pick([0xd89867,0xf0b88d,0xbb7353,0x855840]),r(.33,2.8))
    if(hash(i,j)>.48){
     let tone=pick([0x856750,navy,0xd69b41,0x913c34])
     box(p,tone,x+.298,1.63,a+.279,.29,.527,.341)
     for(let k of sides){
      box(p,graphite,x+.32,1.995,a+.279+k*.086,.017,.238,.016,iron)
      egg(p,ink,x+.32,1.352,a+.279+k*.129,.04,.044,.027)
     }
     box(p,ink,x+.32,2.121,a+.279,.03,.041,.201)
    }
   }
  }
  for(let h of [1.637,2.34,5.922,6.659])box(deck,aluminium,-8.622,h,0,.11,.079,218.13,iron)
  for(let h of [-1.839,-5.65,-8.427])box(deck,steel,h,6.637,0,.141,.146,219)
  // Station clock and a folded work bicycle leaning on the electrical cabinet.
  let duty=local(deck,-4.61,1.307,-2.61,92)
  box(duty,aluminium,-1.54,.722,.148,.919,1.442,1.38,iron)
  box(duty,steel,-1.068,.711,.154,.034,1.291,1.237)
  for(let j=0;j<7;j++)box(duty,graphite,-1.031,1.075+j*.031,.118,.013,.013,.91)
  let bike=group(duty,-.68,0,.01);bike.rotation.z=.13
  for(let k of sides){
   let z=.512*k
   add(bike,'t',ink,0,.321,z,.306,.306,.306,'base',[0,PI/2,0])
   for(let j=0;j<14;j++)rod(bike,aluminium,[0,.321,z],[0,.321+.285*cos(j*TAU/14),z+.285*sin(j*TAU/14)],.003)
   cyl(bike,steel,0,.321,z,.039,.109,.039,iron,[0,0,PI/2])
  }
  path(bike,0x4c8c91,[[0,.321,-.512],[0,.733,-.218],[0,.793,.345],[0,.321,.512]],.028)
  path(bike,0x4c8c91,[[0,.321,-.512],[0,.298,-.045],[0,.793,.345]],.024)
  rod(bike,steel,[0,.298,-.045],[0,.892,-.236],.022)
  rod(bike,steel,[0,.793,.345],[0,.974,.292],.024)
  box(bike,graphite,0,.894,-.256,.174,.058,.275)
  box(bike,ink,0,.982,.293,.481,.038,.039)
  let clockFace=group(deck,-3.18,4.69,0)
  box(clockFace,graphite,0,1.102,0,.078,1.315,.07)
  cyl(clockFace,graphite,0,0,0,.516,.177,.516,iron,[0,0,PI/2])
  cyl(clockFace,0xeadec6,.095,0,0,.471,.047,.471,lit,[0,0,PI/2])
  for(let j=0;j<12;j++)box(clockFace,ink,.123,.412*cos(j*PI/6),.412*sin(j*PI/6),.014,.055,.023,'base',[j*PI/6,0,0])
  let seconds=group(clockFace,.156,0,0)
  box(seconds,red,0,.145,0,.018,.511,.015)
  rod(clockFace,ink,[.14,0,0],[.14,.261,.062],.02)
  rod(clockFace,ink,[.14,0,0],[.14,-.083,-.187],.025)
  animate(seconds,t=>{seconds.rotation.x=t*TAU/60})
  let officer=group(p,-2.745,1.312,3.75)
  const uniform=0x1d3650
  egg(officer,uniform,0,1.15,0,.234,.361,.154,cloth)
  egg(officer,0xe5aa7d,0,1.577,0,.117,.157,.119)
  egg(officer,ink,0,1.629,-.054,.126,.123,.104)
  for(let k of sides){
   rod(officer,ink,[k*.108,.935,0],[k*.118,.079,.075*k],.095,cloth)
   egg(officer,ink,k*.118,.059,.066+k*.075,.082,.064,.149)
   egg(officer,ink,.043*k,1.588,.107,.01,.009,.007)
  }
  rod(officer,uniform,[-.184,1.37,0],[-.28,.892,.043],.067,cloth)
  egg(officer,cream,-.28,.841,.047,.047,.08,.052)
  cyl(officer,uniform,0,1.754,0,.151,.092,.147)
  cyl(officer,ink,0,1.702,.076,.126,.023,.14)
  box(officer,gold,0,1.736,.158,.068,.045,.014)
  let arm=group(officer,.207,1.392,0)
  rod(arm,uniform,[0,0,0],[0,-.45,.182],.072)
  rod(arm,cream,[0,-.42,.18],[0,-.545,.207],.048)
  rod(arm,white,[0,-.51,.196],[0,-.627,.204],.018)
  animate(arm,t=>arm.rotation.x=-1.93*(ss(37,40,t)-ss(54,57,t)+ss(143,144.5,t)-ss(151,152,t)))
 }

 function bogie(g,i){
  let b=group(rail);g.userData.bog.push(b)
  let detail=local(b,0,0,0,140)
  box(b,graphite,0,.561,0,2.286,.332,3.632,iron)
  for(let k of sides){
   box(b,0x33424a,1.088*k,.454,0,.204,.277,3.357,iron)
   cyl(b,0x4e5451,.821*k,.821,0,.302,.288,.302,iron)
   for(let h=0;h<5;h++)cyl(detail,ink,.821*k,.702+h*.054,0,.313,.022,.313)
   for(let e of sides){
    cyl(b,0x343a41,.72*k,.398,1.28*e,.396,.174,.396,iron,[0,0,PI/2])
    cyl(detail,0x6d7073,.64*k,.399,1.28*e,.421,.032,.421,iron,[0,0,PI/2])
    cyl(detail,steel,1.149*k,.427,1.28*e,.211,.195,.211,iron,[0,0,PI/2])
    cyl(detail,graphite,1.26*k,.427,1.28*e,.145,.096,.145,iron,[0,0,PI/2])
    for(let j=0;j<6;j++)cyl(detail,aluminium,1.308*k,.427+.096*sin(j*PI/3),1.28*e+.096*cos(j*PI/3),.024,.018,.024,iron,[0,0,PI/2])
    rod(detail,0xa56c37,[1.265*k,.341,.85*e],[1.275*k,.679,.272*e],.059)
    rod(detail,steel,[1.248*k,.383,.049*e],[1.276*k,.801,.842*e],.041,iron)
    for(let j=0;j<6;j++)cyl(detail,ink,1.067*k,.512+j*.051,1.44*e,.135,.034,.135)
   }
   cyl(b,ink,0,.391,k*1.28,.118,2.36,.118,iron,[0,0,PI/2])
  }
 }
 function pickup(g){
  let p=group(g)
  box(g,steel,0,3.864,0,1.412,.202,2.94,iron)
  box(p,0xabb3ba,0,3.843,0,1.738,.184,3.72,iron)
  for(let k of sides){
   box(p,aluminium,k*.967,4.001,0,.118,.436,3.498,iron)
   for(let j of sides){
    for(let i=0;i<6;i++)cyl(p,i%2?0x56636d:0x829394,.447*k,3.934+i*.047,.786*j,i%2?.125:.078,.054,i%2?.125:.078,iron)
    box(p,ink,.335*k,4.264,.623*j,.2,.143,.609,iron)
   }
   rod(p,ink,[k*.295,4.233,.712],[k*.126,5.11,-.591],.065,iron)
   rod(p,steel,[k*.155,5.13,-.621],[k*.224,5.738,.031],.039,iron)
   rod(p,ink,[k*.373,4.177,.478],[k*.325,5.09,-.698],.028,iron)
   path(p,graphite,[[k*.656,5.808,0],[k*.842,5.714,0],[k*.916,5.61,0]],.033,iron)
   box(p,0x343a3e,0,5.82,k*.086,1.357,.061,.059,iron)
  }
  cyl(p,ink,0,5.084,-.61,.118,.581,.118,iron,[0,0,PI/2])
  box(p,steel,0,5.761,0,1.101,.064,.296,iron)
  animate(p,()=>p.position.y=contactHeight(g)-5.85)
 }
 // Blended nose sections. Body corners disappear into the rounded shoulder,
 // leaving a low duckbill in front of a genuinely open glazed driving compartment.
 function cab(g,sign){
  let f=group(g,0,0,4.623*sign);if(sign<0)f.rotation.y=PI
  let panel=local(f,0,0,0,95)
  function profile(u,a,offset=0){
   let neck=ss(.015,.745,u),tip=pow(max(.0003,1-u**3.5),.48)
   let w=(1.674-.421*neck)*tip
   let roof=3.813-1.731*neck-.341*ss(.61,.992,u),bottom=.536+.301*neck+.235*ss(.72,1,u)
   let h=(roof-bottom)*.5*pow(max(.0002,1-u**11),.53),mid=(roof+bottom)*.5
   let n=.469+.448*ss(.035,.762,u),f=v=>Math.sign(v)*pow(abs(v),n)
   let x=(w+offset)*f(cos(a)),y=mid+(h+offset)*f(sin(a))
   if(u<.109){
    let wall=[[.533,1.341],[.611,1.47],[.778,1.592],[1.02,1.651],[1.374,1.677],[3.009,1.676],[3.235,1.655],[3.412,1.602],[3.556,1.511],[3.694,1.337],[3.779,1.038],[3.814,.473],[3.824,0]]
    let i=0;while(i<wall.length-2&&wall[i+1][0]<y)i++
    let [y0,a0]=wall[i],[y1,a1]=wall[i+1],half=mix(a0,a1,cl((y-y0)/(y1-y0)))
    let width=min(half+offset,abs(x)+.16*ss(.08,.72,abs(x)))
    x=mix(Math.sign(x)*width,x,ss(0,.109,u))
   }
   return [x,y,u*7.917]
  }
  // Separate windscreen strips keep the forward view through the nose clear.
  let start=.124,stop=.494,upper=u=>.216+.193*ss(start,stop,u)
  const surf=(s,e,left,right,c,type=iron,n=42,m=15)=>grid(f,n,m,(u,v)=>{
   let t=mix(s,e,v),a=mix(left(t),right(t),u)
   return profile(t,a)
  },c,type)
  surf(0,start,()=>0,()=>TAU,snow,iron,128,12)
  // A closing return folds around the shoulder seam and seals the cabin ends.
  for(let k of sides){
   grid(f,24,3,(u,v)=>{
    let x=1.678-.17*ss(.858,1,u),y=.528+(3.528-.528)*u
    if(y<1.37)x-=.327*(1-ss(.514,1.357,y))
    return [k*x*(1-.061*v),y,-.026]
   },snow,iron)
  }
  surf(start,stop,t=>PI-upper(t),t=>TAU+upper(t),snow,iron,52,18)
  surf(start,stop,upper,t=>PI-upper(t),0x15394c,glass,42,23)
  surf(stop,1,()=>0,()=>TAU,snow,iron,64,32)
  for(let k of sides){
   let point=(u,a,w)=>profile(u,k>0?a:PI-a,w)
   let seam=(a,b,angle,c,r)=>path(f,c,Array.from({length:20},(_,j)=>{let t=mix(a,b,j/19);return point(t,angle(t),.006)}),r,iron)
   seam(start,stop,upper,ink,.047)
   seam(start,stop,t=>upper(t)+.135,graphite,.025)
   // Paint follows the loft, starting at the exact heights of the side stripes.
   for(let [height,width,tint] of [[1.329,.289,navy],[1.559,.066,skyBlue]]){
    grid(f,3,60,(u,v)=>{
     let t=.858*v,top=point(t,PI/2,0)[1],base=point(t,-PI/2,0)[1]
     let e=ss(.08,.887,t),n=.469+.448*ss(.035,.762,t)
     let h=mix(height,(base+top)*.5+(height-1.329)*.48,e)+(u-.5)*width*(1-.73*e)
     let y=2*(h-base)/(top-base)-1,a=Math.asin(Math.sign(y)*pow(abs(y),1/n))
     return point(t,a,.014)
    },tint,iron)
   }
   // Wheel fairings taper inboard and overlap the lower shell without hiding the axles.
   grid(f,5,45,(u,v)=>{
    let t=.033+.827*v,w=point(t,0,0)[0]*k,blend=sin(PI*v)**.48
    let x=mix(w*.55,1.361+.047*sin(PI*v),u),h=mix(.924,.894-.287*blend,u)
    return [k*x,h,t*7.917]
   },0x4b555e,iron)
   grid(f,4,36,(u,v)=>[k*(1.36+.048*sin(PI*v)-.021*u),.414-.083*sin(v*PI)+.356*u,2.085+4.29*v],0x394652,iron)
   path(panel,0x677782,Array.from({length:16},(_,j)=>[k*(1.378+.048*sin(PI*j/15)),.446-.083*sin(j*PI/15),2.085+4.29*j/15]),.017,iron)
   for(let b=0;b<15;b++)box(panel,0x212f3c,k*1.415,.513,3.716+b*.094,.02,.112,.032)
   for(let q of [start,stop]){
    path(f,ink,Array.from({length:16},(_,j)=>point(q,mix(upper(q),PI/2,j/15),.009)),.051,iron)
   }
   path(panel,ink,[point(.484,.916,.024),point(.431,1.133,.033),point(.32,1.31,.028)],.013)
   path(panel,ink,[point(.398,1.19,.024),point(.328,1.237,.033),point(.27,1.294,.035)],.022)
   grid(f,16,8,(u,v)=>point(.561+.185*u,.376+.522*v*pow(max(0,sin(PI*u)),.52)+.07*u,.018),0x16283b,iron)
   for(let j=0;j<3;j++){
    let t=.613+j*.036
    egg(f,sign>0?0xffdc8d:0xff4232,...point(t,.606,.041),.079,.074,.112,lit)
   }
   box(panel,graphite,k*1.195,1.892,1.131,.221,.715,2.083)
   box(panel,steel,k*.84,1.665,1.694,.697,.431,1.03)
   box(panel,0x132336,k*.844,2.102,1.96,.928,.413,.415,'base',[-.16,0,0])
   for(let j=0;j<4;j++){
    let x=k*(.605+j*.161)
    box(panel,0x6c777a,x,2.168,1.723,.142,.165,.026,iron)
    box(panel,0x18272f,x,2.172,1.704,.121,.141,.021)
    for(let a=0;a<7;a++)box(panel,a===3?0xfaaa45:0x76cabc,x-.045+.015*a,2.151+.002*a,1.686,.008,.018+.051*hash(j+4,a),.008,lit)
    box(panel,0xccdddc,x,2.214,1.685,.08,.008,.009,lit)
   }
   for(let j=0;j<7;j++)cyl(panel,j===1?red:0x50636f,k*(.586+j*.106),2.054,1.579,.032,.032,.031)
   box(panel,steel,k*1.325,2.527,.729,.091,1.91,.109)
  }
  box(f,0x243c4c,0,1.488,1.447,2.58,.152,3.005)
  box(panel,0x212931,0,2.126,2.155,2.67,.432,.683)
  box(panel,0x394653,0,2.284,2.064,1.128,.247,.495,'base',[-.29,0,0])
  let gauges=group(panel,0,2.284,1.785)
  gauges.rotation.x=.22
  box(gauges,graphite,0,0,0,1.113,.256,.065,iron)
  box(gauges,0x10181f,0,0,-.038,1.069,.231,.026)
  for(let k of sides){
   cyl(gauges,0x809090,.379*k,0,-.059,.105,.016,.105,iron,[PI/2,0,0])
   cyl(gauges,0x17272f,.379*k,0,-.069,.096,.013,.096,'base',[PI/2,0,0])
   for(let j=-9;j<=9;j++){
    let a=j*.241
    box(gauges,j>6?0xe96f42:0xf4ecd8,.379*k+.08*sin(a),.08*cos(a),-.079,.0036,j%3?.009:.019,.004,lit,[0,0,-a])
   }
   let needle=group(gauges,.379*k,0,-.082)
   box(needle,0xe77131,0,.032,0,.005,.084,.006,lit)
   animate(needle,t=>needle.rotation.z=1.4-(service(min(t+.04,192))-service(min(t,191.96)))*3.2+k*.32+.01*sin(t*6))
   cyl(gauges,aluminium,.379*k,0,-.091,.013,.01,.013,iron,[PI/2,0,0])
  }
  for(let j=-2;j<=2;j++){
   box(gauges,0x24424c,0,.033*j,-.058,.49,.022,.01)
   box(gauges,j===2?0xdda45e:0x67ad9e,-.22+.023*(j+2),.033*j,-.066,.02+.046*(j+2),.009,.012,lit)
   for(let a=0;a<6;a++)box(gauges,a+j===3?0xebad55:0x7c9394,.072+.03*a,.033*j,-.066,.015,.009,.009,lit)
  }
  for(let k of sides){
   egg(panel,0xc08a68,-.59+k*.117,2.682,.912,.016,.025,.012)
   egg(panel,ink,-.59+k*.052,2.692,1.033,.011,.009,.012)
   rod(panel,ink,[-.59+k*.042,2.709,1.03],[-.59+k*.083,2.714,1.022],.007)
   egg(panel,0xdec988,-.59+k*.131,2.475,.822,.01,.025,.072)
  }
  egg(panel,0xb07552,-.591,2.657,1.05,.023,.022,.026)
  egg(panel,0x5b3b30,-.59,2.62,1.034,.027,.005,.012)
  box(panel,0xe2cc8d,-.591,2.835,1.061,.061,.032,.011,iron)
  box(panel,graphite,-.632,2.091,.472,.673,1.21,.217,'cloth',[.137,0,0])
  box(panel,bluecloth,-.632,1.878,.771,.632,.192,.684,'cloth')
  egg(panel,0x203b55,-.613,2.264,.827,.236,.37,.175,cloth)
  egg(panel,0xc08a68,-.591,2.679,.906,.126,.16,.141)
  egg(panel,0x302424,-.591,2.729,.876,.134,.13,.133)
  cyl(panel,navy,-.591,2.842,.893,.164,.092,.17)
  cyl(panel,ink,-.591,2.798,.982,.14,.021,.172)
  for(let k of sides){
   path(panel,navy,[[-.615+k*.17,2.447,.818],[-.615+k*.248,2.184,1.048],[-.615+k*.195,2.194,1.399]],.076,cloth)
   egg(panel,cream,-.615+k*.195,2.19,1.45,.053,.053,.091)
  }
 }
 // Accordion folds interpolate the actual pair of end frames, not just the car centres.
 function joint(a,b){
  let p=group(a),loop=[]
  for(let k=0;k<=24;k++){
   let t=k*TAU/24
   loop.push([1.47*Math.sign(cos(t))*pow(abs(cos(t)),.42),1.381*Math.sign(sin(t))*pow(abs(sin(t)),.42)])
  }
  let skin=grid(p,24,12,(u,v,i,j)=>[loop[i][0],2.143+loop[i][1],-12.294-.613*v,j%2===0?0x57606b:0x222933],ink,iron)
  let attr=skin.geometry.attributes.position,pt=V(),M=new T.Matrix4()
  animate(p,()=>{
   a.updateMatrix();b.updateMatrix();M.copy(a.matrix).invert().multiply(b.matrix)
   for(let j=0;j<=12;j++)for(let i=0;i<=24;i++){
    let t=j/12,s=j%2===1?.956:1,x=loop[i][0]*s,y=2.143+loop[i][1]*s
    pt.set(x,y,12.279).applyMatrix4(M)
    attr.setXYZ(j*25+i,mix(x,pt.x,t),mix(y,pt.y,t),mix(-12.279,pt.z,t))
   }
   attr.needsUpdate=true;skin.geometry.computeVertexNormals()
  })
 }
 // One instanced moulding per aperture, including the recess, brass highlight,
 // black gasket and outer enamel. The clear pane itself stays exactly at x=1.653.
 const windowFrame='railAperture'
 {
  let shapes=[[.921,.657,.192,1.669,snow],[.85,.637,.166,1.679,0xe4e7e6],[.837,.618,.156,1.689,0xa5b4ba],
              [.816,.609,.154,1.686,0x435361],[.796,.59,.143,1.686,0x1f2a33],[.759,.558,.128,1.67,0x121d28],
              [.729,.526,.115,1.65,0x2f4146],[.721,.519,.115,1.578,0xb2a08c],[.766,.577,.139,1.498,0xefe1be],
              [.918,.646,.181,1.489,0xbba984]]
  let v=[],ind=[],cs=[],n=36
  for(let j=0;j<shapes.length;j++)for(let i=0;i<=n;i++){
   let [w,h,r,x,c]=shapes[j],q=mod(i,n),corner=floor(q/9),a=(corner+mod(q,9)/8)*PI/2
   let z=(w-r)*[1,-1,-1,1][corner]+r*cos(a),y=(h-r)*[1,1,-1,-1][corner]+r*sin(a)
   v.push(x,y,z);new T.Color(c).toArray(cs,cs.length)
   if(j<shapes.length-1&&i<n){let k=j*(n+1)+i;ind.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}
  }
  geos[windowFrame]=geo(v,ind,cs)
 }
 function coach(g,i,dir){
  let lo=dir===-1?-4.632:-12.336,hi=dir===1?4.632:12.336,L=hi-lo,m=(hi+lo)/2
  let p=local(g,0,0,0,153),riders=local(g,0,0,0,105)
  // Swept underside and rolled roof shoulder. No solid block through the seat row.
  let section=[[-1.677,1.808],[-1.677,1.374],[-1.651,1.02],[-1.592,.778],[-1.47,.611],[-1.341,.538],
      [-1.327,1.03],[1.327,1.03],[1.341,.538],[1.47,.611],[1.592,.778],[1.651,1.02],[1.677,1.374],[1.677,1.808]]
  let roof=[[-1.676,3.009],[-1.655,3.235],[-1.602,3.412],[-1.511,3.556],[-1.337,3.694],[-1.038,3.779],[-.473,3.814],[0,3.824],[.473,3.814],[1.038,3.779],[1.337,3.694],[1.511,3.556],[1.602,3.412],[1.655,3.235],[1.676,3.009]]
  for(let profile of [section,roof])grid(g,profile.length-1,2,(u,v,j)=>[...profile[j],mix(lo,hi,v)],snow,iron)
  box(g,graphite,0,1.164,m,3.23,.325,L)
  box(p,0x293342,0,1.349,m,2.993,.068,L,'cloth')
  box(p,0x664139,0,1.392,m,.649,.025,L,'cloth')
  for(let s of sides){
   box(p,0xc8a879,s*.306,1.406,m,.018,.003,L,'cloth')
   box(p,0x9d7b51,s*.279,1.406,m,.008,.003,L,'cloth')
   box(p,steel,s*.263,3.184,m,.023,.045,L)
   for(let j=0;j<5;j++)box(p,j%2===0?0x6e6657:0x3c3934,s*(.614+.022*j),3.245,m,.02,.024,L)
  }
  for(let z=lo+.547;z<hi;z+=1.85){
   box(p,0x877963,0,3.239,z,1.84,.018,.018)
   box(p,0xe3d0a4,0,3.134,z,.436,.021,.034)
   for(let k of sides){
    cyl(p,0x777169,k*.474,3.233,z,.058,.032,.058)
    cyl(p,0xffd692,k*.474,3.211,z,.042,.011,.042,lit)
   }
  }
  box(g,0xd8c5a0,0,3.326,m,2.98,.155,L)
  box(g,0xead6a4,0,3.215,m,.49,.117,L)
  box(g,0xffcf8b,0,3.161,m,.394,.048,L,lit)
  for(let side of sides){
   box(g,navy,side*1.682,1.329,m,.031,.289,L)
   box(g,skyBlue,side*1.684,1.559,m,.031,.066,L)
   box(g,0xd4dcd9,side*1.605,1.779,m,.153,.095,L)
   box(g,0x939da2,side*1.662,3.065,m,.048,.089,L,iron)
   box(g,0x97acb7,side*1.52,.71,m,.119,.076,L,iron)
   box(g,0x92a2a8,side*1.311,3.722,m,.063,.049,L,iron)
   box(g,0x5c5450,side*1.234,3.018,m,.623,.093,L)
   box(g,0xffc371,side*1.461,2.927,m,.094,.042,L,lit)
   box(p,0xb59d76,side*1.456,1.571,m,.089,.443,L,'wood')
   box(p,0xd3b589,side*1.516,1.793,m,.29,.094,L,'wood')
   box(p,0x855738,side*1.4,1.812,m,.071,.079,L,'wood')
   box(p,0xd0b692,side*.941,3.112,m,.053,.248,L)
   box(p,0xffdd8c,side*.908,3.071,m,.018,.055,L,lit)
   for(let j=Math.round(lo/1.85);j<=Math.round(hi/1.85);j++){
    let z=j*1.85
    if(z+.881>hi||z-.881<lo)continue
    let door=abs(j)===6,hero=i===0&&side>0&&j===0
    box(g,snow,side*1.578,2.414,z-.881,.184,1.24,.127)
    box(g,snow,side*1.578,2.414,z+.881,.184,1.24,.127)
    if(door){
     box(g,0xb5c2c8,side*1.609,2.405,z,.15,1.29,1.722,iron)
     box(g,0x1a293b,side*1.694,2.451,z,.032,.97,.718)
     box(g,0x356074,side*1.707,2.451,z,.024,.866,.614,iron)
     box(p,0xcadadd,side*1.72,2.51,z-.302,.024,.728,.026,iron)
     for(let k of sides){
      box(g,steel,side*1.706,2.041,z+k*.69,.022,2.569,.024)
      box(p,0xa5adb0,side*1.702,.748,z,.017,.031,1.333)
     }
     box(p,0x687987,side*1.717,1.817,z-.493,.028,.216,.094,iron)
     box(g,0xffcb67,side*1.702,3.239,z,.033,.071,.266,lit)
     continue
    }
    add(g,windowFrame,white,0,2.41,z,1,1,1,iron,[0,side>0?0:PI,0])
    if(!hero){
     box(g,0xb3976d,side*1.637,2.41,z,.023,1.12,1.53,glass)
     box(g,0xe59942,side*1.614,2.41,z,.009,1.067,1.467,'readingLight')
     box(g,0xfab96a,side*1.477,2.876,z,.053,.031,1.448,lit)
     let shade=hash(i*88+side*3,j),h=shade<.3&&abs(j)>1?.3+shade*2:.068
     box(p,0xbda47d,side*1.486,2.972-h/2,z,.034,h,1.514,'cloth')
     box(p,0x8d7a5c,side*1.484,2.967-h,z,.043,.032,1.508,iron)
    }
    box(p,0x3d494e,side*1.416,2.415,z-.88,.089,1.143,.051)
    box(p,0xeece97,side*1.433,2.411,z+.877,.098,1.154,.113,'wood')
    box(p,0xffda8e,side*1.418,2.881,z+.847,.097,.079,.051,lit)
    for(let k=0;k<2;k++){
     let x=side*(1.135-.522*k)
     let lead=i===0&&side>0&&j===0
     let zSeat=z-(lead?.628:.244)
     if(lead&&k||i===0&&j===0&&side<0)continue
     seat(p,x,zSeat,side,k,lead)
     if(!lead&&!(i===1&&j===1&&side>0)&&!(i===0&&j===0&&side<0)&&(hash(i*41+side*7+j,k)>.27||i===0&&side>0&&abs(j)===1&&!k))rider(riders,x,zSeat,side,j,k,i)
    }
    // Reserve the rear of the near window for the sleeping companion.
    if(hero){
     let companion=group(riders,1.21,0,.17);companion.rotation.y=PI
     seat(companion,.602,-.48,1,1)
     sleeper(companion)
    }
   }
   for(let z=lo+.54;z<hi-.5;z+=1.559){
    if(z<lo+1.66||z>hi-1.56)continue
    box(p,0x62676a,side*1.423,.838,z,.229,.194,1.43,iron)
    box(p,0x424b53,side*1.534,.854,z,.059,.141,1.306)
    for(let a=-5;a<=5;a++)box(p,aluminium,side*1.564,.85,z+.105*a,.024,.112,.038)
   }
   for(let z=lo+.946;z<hi;z+=3.47){
    box(p,0xd4cdb4,side*1.089,3.123,z,.222,.2,.086)
    if(hash(floor(z*10),side)>.37){
     let w=r(.344,.635)
     box(p,pick([0x734936,0x8e9a98,0x926e4d,navy]),side*1.198,3.135,z+.542,.339,.171,w)
     for(let k of sides)box(p,0xdbc090,side*1.004,3.131,z+.542+k*w*.335,.033,.163,.023)
    }
   }
  }
  for(let z of [lo,hi]){
   if(dir>0&&z===hi||dir<0&&z===lo)continue
   let d=z===lo?1:-1
   for(let k of sides)box(g,0xcbbda2,k*.973,2.424,z+d*.089,1.25,2.234,.171)
   box(g,steel,0,1.062,z+d*.079,3.015,.517,.157)
   box(g,0x38515d,0,2.37,z+d*.061,.701,1.95,.044,glass)
   box(g,steel,0,3.433,z+d*.083,2.95,.384,.166)
   for(let k of sides)box(g,snow,k*1.571,2.427,z+d*.176,.2,1.349,.352)
   for(let k of sides)box(p,umber,k*.351,2.36,z+d*.214,.068,2.127,.102,'wood')
   box(p,0xffde9d,0,3.154,z+d*.241,.559,.081,.143,lit)
  }
  for(let z=lo+1.849;z<hi-1.649;z+=4.474){
   box(g,0xb1bac0,0,3.822,z,1.662,.094,1.651,iron)
   for(let j=-5;j<=5;j++)box(p,graphite,0,3.871,z+j*.135,1.343,.021,.049)
  }
  if(dir)cab(g,dir)
  if(i===2||i===5)pickup(g)
 }

 // Rows of woven blue seats with shell backs, bone-coloured covers, fold-down
 // trays, outlets and warm cove lighting, all in the correct car-local gravity.
 // Soft corners on the blue shell and the woven headrest wrap.
 const seatBlock=new T.BoxGeometry(1,1,1,8,8,4)
 {
  let a=seatBlock.attributes.position,v=V(),d=V()
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i)
   d.copy(v).clampScalar(-.395,.395);v.sub(d).normalize().multiplyScalar(.105).add(d)
   a.setXYZ(i,...v.toArray())
  }
  seatBlock.computeVertexNormals()
  geos.railCushion=seatBlock
 }
 function seat(p,x,z,side,k,lead=false){
  const rot=[-.127,0,0],c=k?0x31546e:0x28465e
  let soft=(...attrs)=>add(p,'railCushion',...attrs)
  box(p,graphite,x,1.558,z+.17,.366,.302,.278)
  box(p,0x97a5a8,x,1.704,z+.177,.473,.095,.476)
  soft(c,x,1.771,z+(lead?.354:.223),.485,.132,lead?.725:.525,'cloth')
  soft(0x243645,x,2.161,z-.077,.491,.836,.137,'cloth',rot)
  soft(0x3c6684,x,2.15,z-.011,.436,.798,.158,'cloth',rot)
  soft(c,x,2.481,z-.039,.452,.232,.179,'cloth',rot)
  soft(0xeadfc0,x,2.531,z+.003,.339,.169,.134,'cloth',rot)
  soft(0xa9b9bc,x,2.128,z-.181,.354,.359,.054,'base',rot)
  soft(0xd4c9ad,x,2.562,z-.131,.323,.078,.169,'cloth',rot)
  soft(0xe2d5ba,x,2.521,z-.202,.291,.118,.029,'cloth',rot)
  box(p,0xc1a583,x,2.468,z-.216,.27,.009,.017)
  for(let s of sides){
   box(p,0x2d4b66,x+.205*s,2.229,z-.164,.015,.592,.014,'cloth',rot)
   box(p,0x707c7e,x+.128*s,1.964,z-.208,.059,.017,.031)
  }
  if(k){
   let X=x-.18*side
   path(p,0x706252,[[X,2.408,z-.198],[X,2.412,z-.251],[X+.087*side,2.417,z-.251],[X+.087*side,2.43,z-.2]],.012)
  }
  box(p,0x46525a,x,2.322,z-.219,.122,.026,.034,'base',rot)
  for(let e of sides){
   box(p,0x36576f,x+e*.206,2.234,z+.022,.049,.74,.163,'cloth',rot)
   if((k===0||e===-side)&&!(lead&&e===side)){
    box(p,0x2c4252,x+e*.247,1.875,z+.186,.039,.292,.373)
    box(p,0x887061,x+e*.247,2.019,z+.221,.052,.048,.457,'wood')
    box(p,0x17191e,x+e*.247,1.962,z+.386,.024,.031,.019)
   }
  }
 }
 // The two closest other windows contain an absorbed reader and a photographer.
 // Their hands remain registered to the book and camera while they turn their heads.
 function neighbours(p,x,z,reader){
  let height=reader?.965:1.018,hip=1.93-height*.92
  let q=figure(p,x,hip,z+.153,{scale:height,build:.962,hairStyle:reader?'long':'part',skin:reader?0xe3a783:0xb77852,
   hair:reader?0x351f23:0x24171e,shirt:reader?0xa93623:0x276264,pants:reader?0x3f3031:0x263445,
   grip:reader?.41:.66,longSleeves:true,seed:reader?53189:44279})
  q.root.userData.sitter=true
  for(let k of sides){
   q.leg(k,[k*.102,.899,.423],[.11*k,(1.393-hip)/height,.421+.037*k])
   if(reader)q.arm(k,[k*.189,1.105,.104],[k*.145,1.164,.376],.2*k)
   else q.arm(k,[k*.183+.052,1.154,.136],[k*.097+.084,1.469,.265],.273*k)
  }
  if(reader){
   for(let k of sides){
    let book=group(q.root,k*.082,1.189,.385)
    book.rotation.set(-.54,.32*k,0)
    box(book,0x413729,0,0,.01,.166,.213,.016,'wood')
    box(book,0xf1d5a4,0,0,-.004,.159,.201,.017)
    for(let j=0;j<9;j++)box(book,0x534236,.009,.064-j*.016,-.014,j%4===2?.081:.109,.0021,.001)
   }
   for(let k of sides){
    egg(q.head,0x9a5a27,.091*k,0,0,.027,.049,.038)
    egg(q.head,0xd6a150,.103*k,0,0,.032,.045,.036,iron)
    egg(q.head,0x4b4237,.129*k,0,0,.009,.027,.023)
   }
   path(q.head,ink,Array.from({length:18},(_,j)=>[.106*cos(PI*j/17),.148*sin(PI*j/17),0]),.011)
   animate(q.head,t=>{q.head.rotation.set(.397+.058*sin(t*1.237),.184+.031*sin(t*.817),-.095)})
  }else{
   let cameraBody=group(q.root,.088,1.511,.273)
   cameraBody.rotation.y=.528
   box(cameraBody,graphite,0,0,0,.182,.128,.101,iron)
   box(cameraBody,ink,0,.067,0,.072,.034,.079)
   cyl(cameraBody,0x1c2633,0,0,.083,.066,.121,.066,iron,[PI/2,0,0])
   cyl(cameraBody,0x465966,0,0,.15,.057,.018,.057,iron,[PI/2,0,0])
   cyl(cameraBody,ink,0,0,.165,.048,.013,.048,'base',[PI/2,0,0])
   for(let k of sides){
    add(q.head,'t',0x50392d,k*.034,0,.089,.025,.019,.022,iron,[0,k*.19,0])
    path(q.root,umber,[[k*.104,1.453,.035],[k*.15,1.271,.191],[k*.09+.076,1.457,.255]],.006)
   }
   rod(q.head,graphite,[-.016,.002,.091],[.016,.002,.091],.002)
   animate(q.head,t=>{q.head.rotation.set(.218+.047*cos(t*.87),.47+.127*sin(t*.693),-.069)})
  }
 }
 function rider(p,x,z,side,j,k,i){
  let special=i===0&&!k&&side===1&&abs(j)===1
  if(special){neighbours(p,x,z,j===1);return}
  let shirt=pick([0x674643,0xc05938,0x6c8683,0x7f613e,0x245556,0xb39374,0x953832,0x414453,0x334859])
  let skin=pick([0xe7a77f,0x9a6346,0xf4b992,0xc98a6a,0xb67853])
  let hair=pick([0x241d23,0x38252a,0x716865,0x3a2522,0x4e312b,0x151425])
  let pants=pick([0x2b3844,0x4c3e3c,0x182b49,0x64463a]),book=rand()<.23
  let device=!book&&rand()<.23
  let h=2.529+r(-.055,.065),look=r(-.38,.79)*side,tilt=book?.35:device?.14:r(-.125,.12)
  let X=x+r(-.031,.013),Z=z+r(.123,.198)
  let pt=(a,b,c)=>[X+a*cos(look)+(c*cos(tilt)+b*sin(tilt))*sin(look),h+b*cos(tilt)-c*sin(tilt),Z-a*sin(look)+(c*cos(tilt)+b*sin(tilt))*cos(look)]
  egg(p,shirt,x,2.122,z+.141,.183,.327,.129,cloth,[-.117,0,0])
  egg(p,shirt,x,2.299,z+.119,.212,.118,.141,cloth)
  cyl(p,skin,X,2.389,Z,.064,.164,.065)
  egg(p,skin,X,h,Z,.108,.144,.113)
  egg(p,hair,...pt(0,.055,-.018),.116,.106,.12,'base',[tilt,look,0])
  egg(p,hair,...pt(0,.012,-.065),.113,.103,.079)
  if(hash(floor(x*1e2),j)>.66)egg(p,hair,...pt(0,-.029,-.124),.072,.066,.079)
  egg(p,skin,...pt(0,-.024,.105),.018,.021,.023)
  egg(p,0x903e35,...pt(0,-.062,.094),.025,.007,.009,'base',[tilt,look,0])
  for(let e of sides){
   egg(p,skin,...pt(e*.099,-.019,0),.017,.031,.023)
   egg(p,0xf4d5ba,...pt(e*.043,0,.103),.019,.009,.007,'base',[tilt,look,0])
   egg(p,ink,...pt(e*.043,-.001,.108),.008,.009,.006)
   rod(p,hair,pt(e*.021,.023,.108),pt(e*.061,.024,.092),.005)
   rod(p,pants,[x+.092*e,1.923,z+.139],[x+.092*e,1.867,z+.563],.087,cloth)
   rod(p,pants,[x+.092*e,1.895,z+.56],[x+.106*e,1.473,z+.487],.072,cloth)
   egg(p,0x241d23,x+.106*e,1.45,z+.56,.074,.061,.143)
   let aim=[x+e*.13,book?2.172:device?2.297:2.017,z+(book?.532:device?.473:.453)]
   path(p,shirt,[[x+e*.145,2.321,z+.108],[x+e*.197,2.064,z+.269],aim],.058,cloth)
   egg(p,skin,...aim,.042,.052,.066)
  }
  if(device){
   box(p,ink,x,2.33,z+.472,.221,.141,.014,'base',[-.184,0,0])
   box(p,0xf8efd6,x,2.348,z+.459,.19,.101,.007,lit,[-.184,0,0])
   egg(p,0x596169,x+.057,2.369,z+.474,.016,.016,.016)
  }else if(book){
   for(let e of sides){
    box(p,0x6d4838,x+e*.079,2.184,z+.543,.176,.214,.024,'base',[-.55,-e*.34,0])
    box(p,0xe5cc9d,x+e*.079,2.194,z+.529,.158,.193,.014,'base',[-.55,-e*.34,0])
   }
  }
 }
 function sleeper(p){
  let coat=0x355164,hair=0x372731,skin=0xd59a74
  let chest=group(p,.597,1.889,-.32),head=group(chest,-.027,.607,-.006)
  egg(chest,coat,0,.211,0,.19,.324,.146,cloth)
  egg(chest,0x8d6443,0,.415,.029,.183,.056,.154,cloth)
  for(let i=0;i<7;i++)egg(chest,i%2?0x9d6c46:0xb8865a,0,.368+.012*i,.022,.164,.018,.156,cloth)
  egg(head,skin,0,0,0,.119,.15,.124,'portraitSkin')
  egg(head,hair,-.028,.057,-.008,.132,.12,.127,'portraitHair')
  egg(head,hair,-.063,-.011,-.019,.078,.123,.12,'portraitHair')
  egg(head,hair,-.13,.019,-.02,.073,.072,.074,'portraitHair')
  for(let i=-8;i<=8;i++){
   let q=i/8,a=q*1.2
   egg(head,i%2?0x472b2b:hair,.097*cos(a)-.016,.098-.018*abs(q),.106*sin(a),.028,.059+.008*cos(i*2),.035,'portraitHair',[q*.39,-a,-.19])
  }
  egg(head,skin,.11,-.025,0,.022,.016,.013,'portraitSkin')
  egg(head,0x863f3a,.109,-.066,0,.008,.004,.021,'portraitSkin')
  for(let k of sides){
   egg(head,skin,0,-.015,k*.113,.027,.037,.016,'portraitSkin')
   path(head,0x341c21,[[.116,.005,k*.023],[.113,-.001,k*.038],[.106,-.001,k*.054],[.097,.005,k*.073]],.0033,'portraitHair')
   path(head,0x4e2b25,[[.111,.026,k*.023],[.103,.033,k*.053],[.09,.027,k*.076]],.0041,'portraitHair')
   egg(head,0xead9a2,.016,-.046,k*.113,.007,.008,.008,iron)
   egg(head,hair,.03,-.022,k*.113,.034,.086,.017,'portraitHair')
   path(head,0x5e3e38,[[.111,.005,k*.084],[.071,.006,k*.109],[.012,.014,k*.127]],.0027,iron)
   add(head,'t',0xa77948,.124,.001,k*.046,.038,.029,.034,iron,[0,PI/2+k*.19,0])
   path(chest,coat,[[k*.161,.306,0],[k*.205,.141,.106],[k*.011,.122,.214]],.066,cloth)
   egg(chest,skin,.025*k,.132,.218,.078,.049,.05)
   path(p,0x373b47,[[.59+k*.101,1.922,-.346],[.59+k*.086,1.888,.076],[.59+k*.113,1.48,.126]],.076,cloth)
   egg(p,umber,.59+.113*k,1.461,.18,.07,.065,.147)
  }
  rod(head,0xca9858,[.129,.009,-.016],[.129,.009,.016],.0028,iron)
  // A folded newspaper slowly rises with her breathing.
  box(chest,0xdfd2ac,0,.121,.198,.343,.023,.239,'base',[.26,.17,-.036])
  for(let j=-2;j<=2;j++)box(chest,0x71634e,.072+.004*j,.16,.256+j*.013,.127,.007,.006,'base',[.26,.17,-.036])
  animate(chest,t=>{
   chest.scale.y=1+.012*sin(t*1.86)
   chest.rotation.z=.029+.012*sin(t*1.2)+.018*sin(t*3.61)
   head.rotation.set(-.248,PI+.561,.029*sin(t*1.7)-.214,'YZX')
  })
 }
 function weather(){
  // A low stream of wheel spray and a few loose flowers travel with the lead car.
  let g=local(railCars[0],0,0,0,162)
  let spray=new T.BufferGeometry(),seeds=[],centres=[]
  for(let j=0;j<2200;j++){
   seeds.push(hash(j,701),hash(j,196),hash(j,332),hash(j,486))
   centres.push(j%2?-1.14:1.14,.13,j%5===0?-8.75:8.75)
  }
  spray.setAttribute('position',new T.Float32BufferAttribute(centres,3))
  spray.setAttribute('stream',new T.Float32BufferAttribute(seeds,4))
  const droplets=mats.railMist=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tm:uniforms.tm,pix:uniforms.pix},vertexShader:`
   uniform float tm;uniform vec2 pix;
   attribute vec4 stream;varying vec2 mist;
   void main(){
    float t=fract(stream.x+tm*(.64+.64*stream.z));
    vec3 p=position+vec3(sign(position.x)*(.41+stream.y*(.22+1.26*t)),t*(1.-t)*stream.z*3.12+.1*stream.w,-t*(7.+9.*stream.y));
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    float fine=step(.23,stream.w);
    gl_PointSize=clamp(mix(.14+.45*t,.005*stream.z+.009,fine)*projectionMatrix[1][1]*pix.y/max(.5,-eye.z),1.,96.);
    float speed=(1.-smoothstep(5.,50.,tm))+smoothstep(148.,159.,tm);
    mist=vec2(mix(.081,.46,fine)*smoothstep(0.,.16,t)*(1.-smoothstep(.38,1.,t))*speed,fine);
   }`,fragmentShader:`
    varying vec2 mist;
    void main(){
     vec2 uv=gl_PointCoord*2.-1.;
     float a=max(0.,1.-dot(uv,uv));
     gl_FragColor=vec4(mix(vec3(.68,.84,.91),vec3(1.25,1.17,.89),mist.y),mist.x*a*a);
    }`})
  let sprayCloud=new T.Points(spray,droplets)
  sprayCloud.frustumCulled=false;sprayCloud.renderOrder=2;g.add(sprayCloud)
  let petals=local(g,0,0,0,64)
  for(let j=0;j<17;j++){
   let bit=group(petals),s=.011+hash(j,713)*.014
   egg(bit,j%3?0xffc2c9:0xff91b2,0,0,0,s,.002,s*.62)
   animate(bit,t=>{
    let p=mod(hash(j,32)+.43*t,1)
    bit.visible=t<6
    bit.position.set(1.94+hash(j,45)*2.39+.46*sin(t*2.12+j),.62+hash(j,11)*3.458+.19*cos(t*3.3+j),8.42-18*p)
    bit.rotation.set(t*(5+hash(j,8))+j,t*3.885+j,t*2.63+2*j)
   })
  }
 }
 way();midway()
 for(let i=0;i<8;i++){
  let g=group(rail);railCars.push(g);g.userData.bog=[]
  bogie(g,0);bogie(g,1);coach(g,i,i===0?1:i===7?-1:0)
  if(i>0)joint(railCars[i-1],g)
 }
 weather();seed=keepSeed
}

// Portrait study. All positions are in the lead car's frame, with +X out of the glass.
// This small light rig represents the honey-coloured reading lamps and cool window bounce.
let pane,girl,hand,face,forearm,passengerPose
let drCanvas=document.createElement('canvas'),dctx=drCanvas.getContext('2d',{willReadFrequently:true})
drCanvas.width=1536;drCanvas.height=1152;uniforms.drawMap.value=new T.CanvasTexture(drCanvas)
let refl=new T.WebGLRenderTarget(896,576),rcam=new T.PerspectiveCamera()
uniforms.reflection.value=refl.texture
function child(){
 // Light from cove luminaires catches the top of ordinary passenger windows.
 mats.readingLight=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 chart;void main(){
   chart=position.zy;
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`,fragmentShader:`varying vec2 chart;void main(){
   float glow=.029+.169*pow(chart.y+.5,3.)+.052*smoothstep(.29,.5,abs(chart.x));
   gl_FragColor=vec4(1.,.449,.127,glow);
  }`})
 const coat='rainShell',skin='portraitSkin',hair='portraitHair',cotton='portraitCotton',eyes='portraitEye'
 const toCar=new T.Matrix3(),portraitUniforms={carBasis:{value:toCar},tm:uniforms.tm,gaze:{value:new T.Vector2()}}
 for(let id of [coat,skin,hair,cotton,eyes]){
  mats[id]=new T.ShaderMaterial({uniforms:portraitUniforms,side:T.DoubleSide,vertexColors:true,defines:{
   RAIN:id===coat?1:0,SKIN:id===skin?1:0,HAIR:id===hair?1:0,EYES:id===eyes?1:0
  },vertexShader:`
  uniform mat3 carBasis;
  varying vec3 N,E,C,L,P;
  void main(){
   vec4 p=vec4(position,1.);
   vec3 norm=normal;
   C=color;
   #ifdef USE_INSTANCING
    mat3 M=mat3(instanceMatrix);
    norm=M*(norm/vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2])));
    p=instanceMatrix*p;
    #ifdef USE_INSTANCING_COLOR
     C*=instanceColor;
    #endif
   #endif
   vec4 eye=modelViewMatrix*p;
   N=carBasis*(normalize(normalMatrix*norm)*mat3(viewMatrix));
   E=carBasis*(-eye.xyz*mat3(viewMatrix));
   P=p.xyz;
   L=carBasis*((modelMatrix*p).xyz-modelMatrix[3].xyz);
   gl_Position=projectionMatrix*eye;
  }`,fragmentShader:`
   uniform float tm;uniform vec2 gaze;
   varying vec3 N,E,C,L,P;
   float grain(vec2 p){return fract(52.982*fract(dot(floor(p),vec2(.06711,.005837))));}
   void main(){
    vec3 n=normalize(N),v=normalize(E);
    if(dot(n,v)<0.)n=-n;
    vec3 key=normalize(vec3(.83,.69,.42)),lamp=normalize(vec3(-.62,.99,-.44));
    float q=dot(n,key),k=max(dot(n,lamp),0.);
    float edge=1.-clamp(dot(n,v),0.,1.);
    float caustic=1.-smoothstep(.19,.42,abs(tm-1.23-L.z*.7+L.y*.55));
    float sheen=pow(max(0.,dot(n,normalize(key+v))),34.);
    float rim=pow(edge,2.9)*max(0.,.75+n.y*.5);
    vec3 base=C;
    vec3 bounce=vec3(.48,.44,.46)+vec3(.09,.14,.19)*n.y+vec3(.18,.081,.012)*max(-n.y,0.);
    vec3 a=base*(bounce+vec3(.83,.71,.57)*max(0.,q)*(1.-caustic*.93)+vec3(.73,.48,.22)*k);
    a+=vec3(.13,.08,.047)*rim;
    #if SKIN
     a+=base*vec3(.22,.075,.042)*(1.-smoothstep(.01,.91,abs(q)))+vec3(.051,.032,.025)*sheen;
     a+=vec3(.062,.017,.012)*rim;
    #elif RAIN
     vec2 seam=P.xy*890.;
     a+=vec3(.22,.2,.17)*sheen+.093*pow(max(0.,dot(n,normalize(lamp+v))),29.);
     a+=vec3(.23,.22,.2)*rim;
     a*=.984+.032*grain(seam+P.z*842.);
    #elif HAIR
     a+=vec3(.068,.04,.032)*pow(max(0.,dot(n,normalize(key+v))),15.);
     a+=vec3(.16,.067,.027)*pow(k,5.);
     a+=rim*vec3(.1,.037,.01);
    #elif EYES
     // Iris, limbal ring, reflected highlights from the two cabin lights. Shade
     // per-pixel so an eyelid can partly obscure the highlight at close range.
     vec2 xy=vec2(P.z-sign(P.z)*.045,P.y-.001)-gaze;
     float d=length(xy);
     float fibre=.12*sin(67.*atan(xy.y,xy.x)+d*290.);
     vec3 iris=mix(vec3(.028,.006,.003),vec3(.34,.095,.022),clamp(.39-xy.y*32.+fibre,0.,1.));
     iris=mix(vec3(.007,.002,.009),iris,smoothstep(.0094,.0107,d)*(1.-smoothstep(.0149,.0164,d)));
     vec3 sclera=vec3(.953,.809,.653)*(.89-.25*smoothstep(.005,.014,P.y));
     a=mix(iris,sclera,smoothstep(.0163,.01695,d));
     a=mix(a,vec3(1.42,1.32,1.14),1.-smoothstep(.003,.00365,length(xy-vec2(-.005,.005))));
     a=mix(a,vec3(.95,.575,.224),1.-smoothstep(.0013,.00190,length(xy-vec2(.005,-.006))));
    #endif
    gl_FragColor=vec4(a,1.);
   }`})
 }
 railCars[0].traverse(g=>{
  if(g.userData.sitter)g.traverse(m=>{if(m.isMesh)m.material=mats[m.name==='Portrait'?skin:cotton]})
 })
 girl=group(railCars[0])
 // The phone shot begins 42 m from the child and recedes beyond the glass pass.
 // Keep her silhouette visible through the pullback along with the rest of the riders.
 const doll=local(girl,1.25,2.43,-.17,112)
 // Use a child origin at [0,0,0] for all arm constraints. Keep the window rigidly on the car.
 const body=group(doll,-1.25,-2.43,.17)
 const honey=0xffbc0c,saffron=0xde7905,lemon=0xffd930,shadow=0x964008,scarf=0xa13c30
 const peach=0xf5b38c,rose=0xdb7859,sable=0x221620,umber=0x392129,chestnut=0x58302a
 const mixColor=(a,b,q)=>new T.Color(a).lerp(new T.Color(b),q)
 const curve=(pts)=>new T.CatmullRomCurve3(pts.map(a=>V(...a)))
 function cord(o,c,pts,w,id=hair){
  let samples=curve(pts).getPoints(max(8,(pts.length-1)*4))
  for(let j=1;j<samples.length;j++)rod(o,c,samples[j-1].toArray(),samples[j].toArray(),typeof w==='function'?w((j-.5)/(samples.length-1)):w,id,'c')
 }
 // Cross-section lofts use centred radii and offset the crown/seat between levels.
 function loft(o,levels,c,id,fx=null,n=36){
  let count=levels.length-1
  return grid(o,n,count,(u,v,i,j)=>{
   let [y,x,z,a,b,tint]=levels[j],ang=TAU*u,q=[x+a*cos(ang),y,z+b*sin(ang),tint??c]
   return fx?fx(q,ang,v,j):q
  },c,id)
 }
 function turnPart(o,a,b){let d=b.clone().sub(a);o.position.copy(a);o.scale.y=d.length();o.quaternion.setFromUnitVectors(Y,d.normalize())}
 const torso=group(body,1.17,1.99,-.20),breath=group(torso)
 // Quilted hem, biased seam, hood, drawstrings, chest zip, snaps.
 loft(breath,[
  [-.046,-.034,.017,.178,.194,shadow],[-.031,-.017,.016,.212,.217,saffron],[-.019,-.012,.018,.217,.219],
  [-.007,-.011,.018,.202,.215],[.016,-.009,0,.159,.184],[.046,-.008,.002,.149,.186,0xf3a00a],
  [.066,-.019,.005,.162,.191],[.105,-.015,.002,.143,.18],[.19,.018,0,.149,.177],
  [.24,.039,0,.157,.191],[.293,.061,0,.15,.178],[.331,.078,0,.136,.14],[.36,.081,0,.095,.097,saffron]
 ],honey,coat,([x,y,z,c],a,f)=>[x+.007*sin(11*a+f*4)+.004*sin(17*a-5*f),y+.006*sin(a*5),z,c])
 loft(breath,[[.277,.054,0,.095,.119],[.341,.075,0,.081,.094],[.416,.085,0,.063,.064],[.473,.09,0,.059,.062]],0xd88860,skin)
 for(let k of [-1,1]){
  let a=[.191,-.026,k*.034],b=[.151,.129,k*.029],c=[.22,.268,k*.018],e=[.198,.34,k*.035]
  cord(breath,saffron,[a,b,c,e],.009,coat)
  cord(breath,lemon,[a,b,c,e].map(([x,y,z])=>[x+.007,y,z]),.004,coat)
  cord(breath,0xffde79,[[.2,.325,k*.078],[.208,.275,k*.084],[.20,.224,k*.068],[.184,.183,k*.093]],.0038,cotton)
  egg(breath,0x8c431c,.184,.193,k*.093,.009,.018,.01,cotton)
  egg(breath,cream,.182,.174,k*.093,.005,.008,.005,cotton)
 }
 cord(breath,0x8d3b13,[[.201,-.021,0],[.142,.034,0],[.17,.168,0],[.223,.292,0],[.21,.325,0]],.006,coat)
 for(let j=0;j<5;j++)egg(breath,0xf3cb74,.141+.019*j,.019+.052*j,-.028,.008,.009,.009,coat)
 egg(breath,scarf,.079,.37,0,.122,.06,.135,cotton)
 for(let i=0;i<6;i++)egg(breath,i%2?0xd84f36:0xa8302c,.079+.002*i,.342+i*.012,0,.127-.004*i,.016,.138-.003*i,cotton)
 let hood=group(breath,-.045,.275,0)
 loft(hood,[[-.127,-.068,0,.064,.107],[-.083,-.04,0,.12,.186],[-.018,-.031,0,.138,.221],[.049,.002,0,.159,.227],[.084,.025,0,.167,.199],[.098,.025,0,.149,.185,saffron],[.033,.023,0,.132,.163,shadow]],honey,coat,([x,y,z,c],a)=>[x,y+.042*cos(a)+.012*cos(3*a),z,c])
 for(let k of [-1,1]){
  const foot=[1.03,1.917,-.19+.158*k]
  egg(body,0x284465,1.165,1.909,-.19+.101*k,.218,.074,.094,cotton)
  egg(body,0xe48a41,...foot,.106,.064,.061,cotton)
  egg(body,cream,1.006,1.908,-.19+.157*k,.096,.035,.068,cotton)
 }
 // Non-drawing hand stays curled around the ledge.
 let rest=group(body,1.49,1.862,-.368);rest.rotation.y=-.21
 let restingSleeve=curve([[1.195,2.283,-.337],[1.27,2.185,-.397],[1.394,2.06,-.433],[1.417,1.99,-.416],[1.47,1.906,-.37]])
 grid(body,28,36,(u,v)=>{
  let a=TAU*u,center=restingSleeve.getPoint(v),axis=restingSleeve.getTangent(v),b=axis.clone().cross(Z).normalize(),d=axis.clone().cross(b)
  let r=(.052+.017*cos(PI*v*.75))*(1+.044*sin(4*a+v*5)+.065*cos(33*v+sin(3*a))+ .03*sin(44*v))
  center.addScaledVector(b,r*cos(a)).addScaledVector(d,r*sin(a))
  return [...center.toArray(),v>.955||v>.8&&v<.85?saffron:honey]
 },honey,coat)
 egg(body,honey,1.208,2.269,-.344,.082,.077,.072,coat)
 egg(body,0xd99465,1.478,1.902,-.37,.036,.033,.034,skin)
 egg(rest,peach,0,.025,0,.054,.03,.041,skin)
 for(let j=0;j<4;j++){
  let z=.017*(j-1.5),l=[.072,.079,.074,.062][j],bend=[.003,-.006,-.004,.007][j]
  let p=[[.027,.029,z],[l-.014,.023+.003*sin(j*2),z*1.09],[l,.011+.32*bend,z*1.17],[l-.002,bend,z*1.25]]
  cord(rest,peach,p,.0077,skin)
  egg(rest,peach,...p[3],.0076,.0076,.0076,skin)
  egg(rest,0xffdbbd,l+.005,bend+.004,z*1.25,.0018,.0052,.0045,skin)
 }
 egg(rest,peach,.005,.019,.038,.022,.014,.021,skin)
 egg(rest,peach,.023,.012,.054,.021,.012,.013,skin,[0,-.52,-.28])
 face=group(body,1.278,2.567,-.224)
 // A smooth skull, narrower under the jaw. Heights, cheek widths and facial depths in metres.
 let skull=[[-.132,.002,.023,.061],[-.126,.039,.055,.047],[-.112,.065,.083,.029],[-.079,.095,.11,.012],[-.045,.111,.124,.002],[-.009,.117,.127,-.002],[.035,.119,.132,-.007],[.075,.115,.127,-.012],[.118,.092,.106,-.017],[.145,.059,.063,-.019],[.157,.002,.003,-.017]]
 function skullDim(y,k){
  let j=0
  while(j<skull.length-2&&skull[j+1][0]<y)j++
  let a=skull[j],b=skull[j+1],c=skull[max(0,j-1)],d=skull[min(skull.length-1,j+2)],h=b[0]-a[0],q=cl((y-a[0])/h)
  return mix(a[k],b[k],q*q*(3-2*q))+h*q*(1-q)*((1-q)*(b[k]-c[k])/(b[0]-c[0])-q*(d[k]-a[k])/(d[0]-a[0]))
 }
 const bell=(x,w)=>exp(-x*x/(w*w))
 function contour(y,z){
  let cheek=bell(abs(z)-.065,.03)*bell(y+.038,.034)
  let socket=bell(abs(z)-.048,.034)*bell(y+.001,.022)
  let bridge=bell(z,.014)*bell(y+.014,.038),nose=bell(z,.014)*bell(y+.036,.012)
  let tip=bell(abs(z)-.013,.008)*bell(y+.04,.008)
  let mouth=bell(z,.035)*bell(y+.072,.024)
  return .007*cheek-.008*socket+.009*bridge+.014*nose+.007*tip+.006*mouth
 }
 const skinX=(y,z)=>skullDim(y,3)+skullDim(y,2)*sqrt(max(0,1-(z/skullDim(y,1))**2))+contour(y,z)
 grid(face,120,93,(u,v)=>{
  let a=TAU*u,y=mix(-.132,.157,v),z=sin(a)*skullDim(y,1),q=cos(a),x=skullDim(y,3)+q*skullDim(y,2)
  x+=contour(y,z)*ss(.18,.68,q)
  let blush=.67*bell(abs(z)-.073,.032)*bell(y+.043,.024)+.26*bell(z,.019)*bell(y+.039,.021)
  let tint=mixColor(0xfabf99,0xe56853,blush*cl(q*2))
  tint.lerp(new T.Color(0xb3533e),.28*bell(abs(z)-.048,.033)*bell(y-.014,.022)+.37*ss(.026,.104,y)+.17*ss(-.075,-.13,y))
  return [x,y,z,tint]
 },peach,skin)
 for(let k of [-1,1]){
  egg(face,rose,-.008,-.023,.113*k,.023,.038,.022,skin)
  egg(face,0xab523b,.002,-.023,.124*k,.014,.021,.009,skin)
  egg(face,peach,.012,-.03,.121*k,.007,.011,.01,skin)
  let y=-.044,z=.012*k
  egg(face,0x984630,skinX(y,z)+.0005,y,z,.0017,.0016,.0035,skin,[0,k*.18,k*.08])
  for(let j=0;j<10;j++){
   let z=k*(.047+.035*hash(j,77)),y=-.028-hash(j,9)*.023
   egg(face,0xc77b59,skinX(y,z),y,z,.001,.0009+.0005*hash(j,7),.0011,skin)
  }
 }
 // A cape of hair cut around both ears. Each forelock has a raised ridge and tapered end.
 grid(face,86,44,(u,v)=>{
  let a=TAU*u,j=cos(a),top=.17,bottom=-.143+.209*ss(-.03,.69,j)+.008*sin(12*a),q=v*PI/2
  let y=mix(bottom,top,sin(q)),w=1-ss(.022,.17,y)*.11
  let f=sqrt(max(0,1-((max(y,.018)-.018)/.152)**2))*w
  let ripple=1+.013*sin(a*29+4*v)+.011*cos(a*9-2*v)
  return [-.014+f*j*.158*ripple,y,f*sin(a)*.141*ripple,mixColor(sable,umber,.4+.28*sin(a*29+v*4)+.19*cos(a*13))]
 },sable,hair)
 function tress(pts,w,depth,c){
  let line=curve(pts)
  grid(face,9,17,(u,v)=>{
   let a=TAU*u,P=line.getPoint(v),f=.12+.88*pow(1-v, .38)
   return [P.x+depth*f*cos(a),P.y,P.z+w*f*sin(a),mixColor(c,chestnut,.21*ss(.3,.99,cos(a))+.15*sin(a*4))]
  },c,hair)
  for(let j=-1;j<2;j++){
   let strand=line.getPoints(9).map((p,i)=>[p.x+depth*(1-.047*j*j)*(.12+.88*pow(1-i/9,.38)),p.y,p.z+w*(j*.29+.1*sin(i*.42))*(1-i/9)])
   cord(face,j===0?0x673b2a:umber,strand,.00064,hair)
  }
 }
 for(let j=-5;j<=5;j++){
  let z=j*.016,d=abs(j)/5,tip=j*.019-.012,low=.041+d*.025+.009*sin(j*2.7)
  tress([[.054-.025*d,.14,z*.67],[.107-.029*d,.111,z],[.132-.039*d*d,.071,z-.003],[.134-.044*d*d,low,tip]],.017,.01,j%3?umber:sable)
 }
 const pigtails=[]
 for(let k of [-1,1]){
  for(let j=0;j<4;j++){
   let z=k*(.083+.011*j)
   tress([[.023,.128,.075*k],[.066,.081,z],[.077-j*.01,.02,z+.017*k],[.058-j*.013,-.066-j*.012,z+.02*k]],.016,.012,j%2?sable:umber)
  }
  let tail=group(face,-.065,-.08,k*.119);pigtails.push(tail)
  egg(tail,sable,.002,-.039,k*.026,.052,.078,.045,hair,[k*-.36,0,-.2])
  for(let j=0;j<7;j++){
   let a=j*TAU/7
   cord(tail,j%2?umber:0x281824,[[.006,0,.016*k],[.04*cos(a),-.052,.035*k+.032*sin(a)],[.028*cos(a),-.107,.04*k+.018*sin(a)],[.02+.01*cos(a),-.122,.056*k+.012*sin(a)]],u=>.014*(1-u)+.001,hair)
  }
  egg(tail,0xb8382c,0,0,k*.009,.048,.012,.042,cotton)
  egg(tail,0xff7142,0,-.009,k*.012,.047,.008,.042,cotton)
 }
 // White plum blossom barrette, with a tiny brass middle.
 let pin=group(face,.088,.078,-.095);pin.rotation.y=.76
 for(let j=0;j<5;j++){
  let a=TAU*j/5
  egg(pin,cream,.004,.013*cos(a),.013*sin(a),.006,.014,.009,cotton,[a,0,0])
 }
 egg(pin,0xff9b21,.011,0,0,.006,.009,.009,coat)
 // Dynamic eyelids are surfaces on the face itself. The irises are clipped by both lids,
 // and both lids meet along the same curved line during a blink.
 let features=[]
 function feature(n,m,id,color,fn){
  let obj=grid(face,n,m,()=>[0,0,0],color,id)
  obj.frustumCulled=false
  let g=obj.geometry,xyz=g.attributes.position
  features.push(state=>{
   let l=0
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    let [x,y,z]=fn(i/n,j/m,state)
    xyz.setXYZ(l,x,y,z)
    l++
   }
   xyz.needsUpdate=true;g.computeVertexNormals()
  })
 }
 for(let k of [-1,1]){
  const lid=(u,v,s)=>{
   let w=pow(sin(PI*u),.84),z=(.018+.059*u)*k,y=-.005+u*.001,low=y-w*.0095-.003*w*s.open,high=y+w*(.014+.006*s.open)
   return [mix(low,high,s.lid*v),z,w]
  }
  const bulb=(y,z)=>skinX(y,z)+.001+.012*max(0,1-((abs(z)-.0475)/.031)**2-((y+.001)/.026)**2)
  feature(30,9,eyes,0xfff0cf,(u,v,s)=>{
   let [y,z]=lid(u,v,s)
   return [bulb(y,z),y,z]
  })
  for(let upper of [0,1]){
   feature(32,4,skin,upper?0xc17456:0xe89e79,(u,v,s)=>{
    let [y,z,w]=lid(u,upper,s),yy=y+(upper?1:-1)*v*w*(upper?.012:.007)
    return [mix(bulb(y,z),skinX(yy,z)+.0003,v),yy,z]
   })
   feature(32,2,hair,upper?0x2d1a1d:0x9d5942,(u,v,s)=>{
    let [y,z,w]=lid(u,upper,s)
    return [bulb(y,z)+.0016,y+(v-.26)*(.00045+sqrt(w)*(upper?.0042:-.0018)),z]
   })
  }
  feature(23,3,hair,0x472629,(u,v,s)=>{
   let z=(.016+u*.063)*k,y=.03+.006*sin(PI*u)+(.007+.005*(1-u))*s.open-.009*u+.0015*s.smile*k+(v-.5)*.005*(1-u**3)
   return [skinX(y,z)+.003,y,z]
  })
 }
 for(let part of [0,1,2]){
  feature(32,4,part===0?cotton:skin,[0x542127,0xad503e,0xe57a60][part],(u,v,s)=>{
   let z=(u-.5)*(.047+.014*s.smile-.015*s.open),q=sin(PI*u),y=-.071+.009*s.smile*(1-q)-.002*s.open
   let h=(.001+.009*s.open+.0018*s.smile)*sqrt(q),p=part===0?(2*v-1)*h:part===1?h+v*(.003+.0025*bell(abs(z)-.008,.004))*q:-h-v*.006*q
   return [skinX(y+p,z)+.001+(part?.0028*sin(PI*v):0),y+p,z]
  })
 }
 // Sleeve sections run shoulder to elbow and elbow to wrist. Additional folds and
 // rolled cuff hide the join while the elbow solves against the fingertip target.
 let upperArm=group(body);forearm=group(body)
 function sleeve(o,arm){
  let a=[]
  for(let i=0;i<=24;i++){
   let v=i/24,d=arm?mix(.072,.059,v)+.009*sin(PI*v):mix(.064,.048,v),fold=(arm?.002:.004)*cos(34*v)+.002*sin(56*v)
   a.push([v,0,0,d+fold,d+fold,(i===20||i===4)?0xf7ab05:honey])
  }
  loft(o,a,honey,coat,([x,y,z,c],t,v)=>[x+.003*sin(3*t+v*4),y+.013*sin(t*3+v*12)*sin(v*PI),z,c],23)
 }
 sleeve(upperArm,true);sleeve(forearm,false)
 let elbowJoint=group(body);egg(elbowJoint,honey,0,0,0,.068,.068,.066,coat)
 for(let [y,r,h,c] of [[.82,.055,.12,0xe68508],[.817,.057,.03,lemon],[.94,.053,.105,0xffc31c],[.991,.05,.031,saffron],[1.02,.041,.037,0x943c26]])cyl(forearm,c,0,y,0,r,h,r,coat)
 for(let j=0;j<18;j++)egg(forearm,0xcb7009,.052*cos(j*TAU/18),.945,.052*sin(j*TAU/18),.0033,.023,.0033,coat)
 hand=group(body)
 // The local origin is the pad of the index finger. Flexed fingertips curl inward,
 // leaving visible spaces between the second, third and fourth fingers.
 const joint=(a,b,r,c=peach)=>{
  rod(hand,c,a,b,r,skin,'c');egg(hand,c,...b,r,r,r,skin)
 }
 egg(hand,peach,-.067,-.061,-.006,.030,.044,.038,skin,[0,0,-.55])
 egg(hand,peach,-.089,-.086,-.005,.031,.036,.03,skin,[0,0,-.58])
 joint([-.06,-.041,.011],[-.039,-.026,.006],.0115)
 joint([-.039,-.026,.006],[-.021,-.01,.0015],.0104)
 joint([-.021,-.01,.0015],[-.01,-.001,0],.0091,0xf6a580)
 egg(hand,0xffd8bd,-.016,.006,.001,.009,.0025,.0057,skin,[0,0,.55])
 for(let j=0;j<3;j++){
  let z=-.006-.014*j,y=-.044-j*.009,r=.0096-.00072*j
  let a=[-.058,y,z],b=[-.029-j*.005,y+.004,z],c=[-.021-j*.005,y-.013,z-.001],d=[-.035-j*.005,y-.027,z-.001]
  joint(a,b,r);joint(b,c,r*.92,0xf2a27c);joint(c,d,r*.87)
  egg(hand,0xffd4b3,c[0]+.006,c[1]-.003,c[2],.003,.007,.005,skin,[0,0,-.55])
 }
 joint([-.074,-.071,.014],[-.047,-.068,.031],.013)
 joint([-.047,-.068,.031],[-.029,-.048,.024],.011)
 egg(hand,0xffcda8,-.022,-.046,.025,.003,.008,.005,skin,[0,0,-.62])
 pane=mesh(girl,new T.PlaneGeometry(1.53,1.12),white,windowPane,1.653,2.41,0);pane.rotation.y=PI/2
 // On a wide view the director skips the wet glass pass. Continue to locate
 // the hand and sleeve from the same path when seeking and in the phone shot.
 animate(girl,t=>{
  toCar.setFromMatrix4(railCars[0].matrixWorld).transpose()
  drawing(t,false)
 })
 passengerPose=(t,target,detail=true)=>{
  let breathIn=sin(t*2.32+.5),sway=.004*sin(t*3.1)+.0017*sin(t*8.72)
  let see=ss(187.1,187.34,t),shock=see-ss(187.68,188.45,t),reach=ss(187.28,188.2,t)-.36*ss(191.57,192.08,t)
  let smile=.24+.17*sin(t*1.3)+.53*ss(187.68,188.64,t)+.32*ss(191.52,191.96,t)-shock*.55
  let blink=(at,len=.17)=>ss(at,at+len*.42,t)-ss(at+len*.42,at+len,t)
  let lid=1-max(blink(.55),blink(1.79,.125),blink(186.62),blink(187.69,.118),blink(190.31,.154),t>3&&t<185?blink(t-mod(t,3.89)+1.2):0)
  let observe=ss(186.82,187.16,t)-ss(187.75,188.09,t)
  let glance=ss(.82,1.24,t)-ss(1.48,1.82,t)
  let x=1.275+.054*reach-.014*shock+.004*breathIn,y=2.547+.019*shock+.005*breathIn-.005*reach,z=-.227+.024*reach+sway
  face.position.set(x,y,z)
  let yaw=atan2(target.z-z,target.x-x),pitch=atan2(target.y-y,Math.hypot(target.x-x,target.z-z))
  let look=mix(pitch,-.16,observe)+.36*glance,side=mix(yaw,.22,observe)-.14*glance
  face.rotation.set(.056+.085*shock-.091*reach+.018*sin(t*1.92),-.53*side-.043,.39*look+.026*shock,'YZX')
  let state={open:shock+.17*glance,smile,lid,look:max(-1,min(1,look*1.12)),side:max(-1,min(1,side*.93))}
  portraitUniforms.gaze.value.set(.009*state.side,.007*state.look)
  if(detail)for(let fn of features)fn(state)
  for(let q of pigtails)q.rotation.z=-face.rotation.z*.72+.081*sin(t*2.6)+.126*shock
  torso.position.x=1.17+.021*reach+.0024*breathIn
  torso.rotation.z=-.055*reach+.007*sin(t*1.4)
  breath.scale.y=1+.008*breathIn+.017*shock
  hand.rotation.set(.48+.089*sin(t*1.5),-.167-.048*ss(.14,.37,target.z),-.056+.053*ss(2.23,2.6,target.y),'ZYX')
  // Place the tangent of the curved pad directly at the computed wet pixel.
  // The ring and little fingers fold into the palm, behind the contact plane.
  let pad=V(-.01,-.001,0).applyQuaternion(hand.quaternion)
  hand.position.copy(target).sub(pad);hand.position.x-=.0091
  let wrist=V(-.094,-.086,-.005).applyQuaternion(hand.quaternion).add(hand.position)
  let shoulder=V(1.226+.047*reach+.044*ss(.18,.43,target.z),2.286+.016*reach,-.043+.041*ss(.1,.42,target.z))
  let axis=wrist.clone().sub(shoulder),distance=axis.length()
  axis.normalize()
  let pole=V(-.13,-1,.34).addScaledVector(axis,-V(-.13,-1,.34).dot(axis)).normalize()
  let elbow=shoulder.clone().lerp(wrist,.498).addScaledVector(pole,sqrt(max(.0006,.236**2-(distance*.5)**2)))
  elbowJoint.position.copy(elbow);turnPart(upperArm,shoulder,elbow);turnPart(forearm,elbow,wrist)
 }
 drawing(0)
 uniforms.drawMap.value.userData.init=1
}

// The wet painting lives on the inside of the physical window. Canvas +X is car +Z.
// Resample by arc length to avoid jumping the hand between unevenly spaced knots.
const drawing=(()=>{
 const w=1536,h=1152,d=dctx,dew=document.createElement('canvas')
 dew.width=w;dew.height=h
 const b=dew.getContext('2d')
 function bead(g,x,y,r,a=1,stretch=1.32){
  g.globalAlpha=a
  g.fillStyle='rgba(16,46,58,.37)'
  g.beginPath();g.ellipse(x,y,r,r*stretch,.19,0,TAU);g.fill()
  g.fillStyle='rgba(178,228,250,.48)'
  g.beginPath();g.ellipse(x+.12*r,y+.27*r,r*.91,r*stretch*.73,.14,0,TAU);g.fill()
  g.fillStyle='rgba(255,253,223,.96)'
  g.beginPath();g.ellipse(x-.32*r,y+.59*r,r*.49,r*.34,-.4,0,TAU);g.fill()
  if(r>2){
   g.fillStyle='rgba(245,251,255,.91)'
   g.beginPath();g.arc(x+r*.21,y-r*.75,.24*r,0,TAU);g.fill()
  }
  g.globalAlpha=1
 }
 const mistFilm=b.createRadialGradient(716,509,142,824,500,827)
 mistFilm.addColorStop(0,'rgba(179,214,221,.006)');mistFilm.addColorStop(.57,'rgba(181,221,226,.047)')
 mistFilm.addColorStop(.88,'rgba(158,200,217,.153)');mistFilm.addColorStop(1,'rgba(219,232,231,.27)')
 b.fillStyle=mistFilm;b.fillRect(0,0,w,h)
 for(let i=0;i<42000;i++){
  let x=hash(i,33)*w,y=hash(i,12)*h,a=ss(145,650,Math.hypot(x-582,y-406))
  b.fillStyle=i%2?'rgba(57,94,109,.091)':'rgba(252,255,238,.28)'
  b.globalAlpha=.21+.79*a;b.fillRect(x,y,.44+1.2*hash(i,7),.47+1.72*hash(i,2))
 }
 b.globalAlpha=1
 for(let i=0;i<1430;i++){
  let x=hash(i,81)*w,y=hash(i,15)*h
  if(Math.hypot(x-542,y-414)<161&&hash(i,98)<.77)continue
  bead(b,x,y,.65+3.7*hash(i,25)**6,.36+.49*hash(i,23))
 }
 // Continuous finger line. The first 16 percent is the crescent under the belly.
 const silhouette=[[0,0],[8,28],[28,57],[57,79],[97,95],[143,100],[193,95],
 [210,103],[233,128],[266,138],[261,123],[246,93],[253,85],[315,71],[368,45],[411,14],[441,-24],
 [468,-22],[498,-34],[515,-56],[510,-62],[472,-59],[444,-48],[427,-76],[388,-89],[385,-86],[397,-59],[417,-31],
 [383,-4],[331,7],[290,3],[266,-15],[249,-23],[247,-9],[236,-6],[185,-24],[119,-39],[63,-40],[24,-31],[3,-15],[0,0]]
 const line=new T.CatmullRomCurve3(silhouette.map(([x,y])=>V(x,y,0))).getSpacedPoints(570)
 function whale(x,y,size,roll){
  // Let the mother's fluke curl just short of her cheek in both framings.
  // Warp the tail anchor with the stroke so the falling droplet stays attached.
  const a=cos(roll),b=sin(roll),pt=(u,v)=>[
   x+size*(466-a*u+b*v+(size===1?26:0)*ss(309,502,u)),
   y+size*(b*u+a*v+(size===1?42:0)*ss(325,460,u))
  ]
  const pts=line.map(({x:u,y:v},i)=>{
   if(size<1){v=v*1.066+3.9*sin(u*.017)-7*ss(342,514,u);u+=3*sin(v*.06)}
   return pt(u+.92*sin(i*.135)+.59*sin(i*.26),v+1.71*sin(i*.062)+.61*sin(i*.28))
  })
  const rims=pts.map(([a,b],i)=>{
   let prev=pts[max(0,i-1)],next=pts[min(pts.length-1,i+1)]
   let angle=atan2(next[1]-prev[1],next[0]-prev[0])
   let pressure=1+.191*sin(i*.091)+.093*sin(i*.208)+.127*sin(i*.033)
   let width=(5.45+2.37*size)*pressure*(.93+.12*hash(i,94))
   return [-sin(angle)*width,cos(angle)*width]
  })
  return {pts,rims,eye:pt(53,2),tail:pt(445,-42),size}
 }
 const motherLine=whale(737,527,1,-.065),littleLine=whale(789,704,.526,.055)
 // The wet edges catch the lamp in short streaks. Keep the variation fixed
 // to the pane so highlights never shimmer when a frame is revisited.
 function streak(rgb,low,high,seed,dy){
  let paint=d.createLinearGradient(613,547-dy,1258,547+dy)
  for(let i=0;i<=39;i++){
   let q=.26*(.5+.5*sin(i*.76+seed))+.74*hash(i,seed)
   paint.addColorStop(i/39,'rgba('+rgb+','+mix(low,high,q)+')')
  }
  return paint
 }
 const warmRim=streak('255,249,209',.37,1,53,87)
 const coolRim=streak('204,239,242',.045,.78,92,-146)
 const specular=streak('255,255,251',.16,1,5,122)
 function pathTip(obj,f){
  let j=f*(obj.pts.length-1),n=floor(j),a=obj.pts[n],b=obj.pts[min(n+1,obj.pts.length-1)]
  return [mix(a[0],b[0],j-n),mix(a[1],b[1],j-n)]
 }
 function trace(obj,f,eyeF,pressed,t){
  let {pts,rims,eye,size}=obj,n=floor(f*(pts.length-1)),tip=pathTip(obj,f)
  if(f>0&&n>0){
   function ribbon(a,b,c){
    d.beginPath()
    for(let i=0;i<=n;i++)d.lineTo(pts[i][0]+a*rims[i][0],pts[i][1]+a*rims[i][1])
    d.lineTo(...tip)
    for(let i=n;i>=0;i--)d.lineTo(pts[i][0]+b*rims[i][0],pts[i][1]+b*rims[i][1])
    d.closePath();d.fillStyle=c;d.fill()
   }
   // Pressure changes the wiped width. Clear the diffuse breath in the middle,
   // then darken the meniscus and catch a narrow rim along its lit side.
   d.globalCompositeOperation='destination-out';ribbon(-1.32,1.32,'white');d.globalCompositeOperation='source-over'
   ribbon(-1.19,-.58,'rgba(8,33,43,.82)')
   ribbon(.77,1.19,'rgba(5,36,47,.62)')
   ribbon(-.58,.77,'rgba(9,32,45,.29)')
   ribbon(.21,.82,warmRim)
   ribbon(-.64,-.46,coolRim)
   ribbon(.48,.66,specular)
   d.beginPath()
   for(let i=0;i<=n;i++)d.lineTo(pts[i][0]+rims[i][0]*.65,pts[i][1]+rims[i][1]*.65)
   d.strokeStyle=specular;d.lineWidth=1.13;d.stroke()
   for(let i=3;i<=n;i+=4){
    let a=pts[i],r=(hash(i,38)>.5?1:-1)*(1+.21*hash(i,10))
    bead(d,a[0]+r*rims[i][0],a[1]+r*rims[i][1],.89+hash(i,30)**3*3.14,.88,1.27)
   }
  }
  if(pressed&&n>0){
   let p=pts[n-1],a=atan2(tip[1]-p[1],tip[0]-p[0])
   for(let j=-4;j<=4;j++)bead(d,tip[0]+9*cos(a+j*.32),tip[1]+9*sin(a+j*.32),2.44+.67*cos(j),.72)
  }
  if(eyeF>0){
   d.beginPath();d.arc(...eye,(4.76+2.36*size)*eyeF,0,TAU)
   d.strokeStyle='rgba(13,39,49,.88)';d.lineWidth=4;d.stroke()
   d.fillStyle='#fff5cd';d.fill()
   bead(d,eye[0]-2,eye[1]+6,2,.93)
  }
  return tip
 }
 // Hold the line and move the hand through the air on every pen-up, including the eye dot.
 return (t,paint=true)=>{
  if(paint){d.clearRect(0,0,w,h);d.drawImage(dew,0,0);d.lineCap=d.lineJoin='round'}
  for(let i=0;paint&&i<57;i++){
   let y=mod(hash(i,66)*h+t*(6+34*hash(i,73)),h),x=hash(i,5)*w+4*sin(y*.014+i),r=1.56+2.26*hash(i,26)
   if(x>389&&x<680&&y>259&&y<562)continue
   d.beginPath();d.moveTo(x,y);d.lineTo(x+1,y-47)
   d.strokeStyle='rgba(117,167,181,.16)';d.lineWidth=r*1.51;d.stroke()
   bead(d,x,y,r,.74,1.74)
  }
  let big=.017+.149*ss(.55,2.19,t)+.834*ss(17,167,t)
  let pt=paint?trace(motherLine,big,ss(167.7,167.87,t),t<167,t):pathTip(motherLine,big)
  if(t>166.99){
   let f=ss(167,167.7,t),e=ss(167.9,168.67,t)
   pt=[mix(mix(pt[0],motherLine.eye[0],f),926,e),mix(mix(pt[1],motherLine.eye[1],f),782,e)]
  }
  let lift=.038*(ss(167.01,167.29,t)-ss(167.3,167.72,t))+.078*(ss(167.89,168.31,t)-ss(187.67,188.04,t))
  if(paint&&t>184.6){
   let f=ss(185.8,188.35,t),[x,y]=motherLine.tail
   d.beginPath();d.moveTo(x,y)
   for(let j=1;j<45;j++){
    let a=j/44*f
    d.lineTo(x+4*sin(17*a)*a,y+258*a)
   }
   d.lineWidth=6;d.strokeStyle='rgba(41,71,83,.42)';d.stroke()
   d.lineWidth=2;d.strokeStyle='rgba(232,247,242,.55)';d.stroke()
   bead(d,x+4*sin(17*f)*f,y+258*f,4+f*3,.94,1.83)
  }
  if(t>=187.52){
   let pickup=ss(187.52,188.04,t),stroke=ss(188.04,191.31,t),eye=ss(191.49,191.6,t)
   let pos=paint?trace(littleLine,stroke,eye,t>=188.04&&t<=191.31,t):pathTip(littleLine,stroke)
   pt=[mix(pt[0],mix(pos[0],littleLine.eye[0],eye),pickup),mix(pt[1],mix(pos[1],littleLine.eye[1],eye),pickup)]
   lift+=.022*(ss(191.31,191.4,t)-ss(191.4,191.58,t))+.09*ss(191.63,192.03,t)
   pt[1]+=49*ss(191.65,192.08,t)
  }
  passengerPose(t,V(1.653-lift,2.41+(.5-pt[1]/h)*1.12,(pt[0]/w-.5)*1.53),paint)
  if(paint)uniforms.drawMap.value.needsUpdate=true
 }
})()
