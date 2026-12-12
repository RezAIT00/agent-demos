;(()=>{
// Mexico | from the flower canal to the fir line
const id=13, mar='marble',wood='wood',tile='tile',leaf='leaf',black=0x231d20,verde=0x077e70,
 ochre=0xe29a35,sunflower=0xffbf19,chilli=0xe63422,rosa=0xe32765,turq=0x14b3bd,lapis=0x164487,
 lime=0x88ad34,plum=0x943876,cobalt=0x223b84,barro=0xae4b30,cantera=0x98756b,
 bronze=0x3d473f,frame=0x25302f,marfil=0xffefd6,basalt=0x595256,skin=[0xc88357,0xa26341,0xca8c5e,0xdd9f75,0x915638],
 dye=[rosa,chilli,turq,verde,sunflower,0x875396,0xff7235],wear=[0xe9dcd0,0xf1c183,0xf7e7bb,0x33677c,0xa33940,0x356353,0x332c43,0x9c5341,0xc86e41,0xa56da7,0x2759a6,0x5a8785,0xd43862],
 both=[-1,1],tint=(c,s)=>new T.Color(c).multiplyScalar(s),ell=(p,...a)=>add(p,'e',...a),
 ag=(p,x,y,z,angle)=>{let g=group(p,x,y,z);g.rotation.y=angle;return g},
 seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)),ring=(p,c,x,y,z,R,w,ty='base')=>path(p,c,seq(21,i=>[x+R*cos(TAU*i/20),y,z+R*sin(TAU*i/20)]),w,ty),
 sq=x=>x*x
// Indexed ribbons and coloured triangles allow pierced sheet, relief, vault and blossom detail to batch.
function folio(p,ty){
 const v=[],ind=[],cs=[]
 function pt(a,c){let i=v.length/3;v.push(a[0],a[1],a[2]);(c.isColor?c:new T.Color(c)).toArray(cs,3*i);return i}
 const tri=(a,b,d,c)=>ind.push(pt(a,c),pt(b,c),pt(d,c))
 function panel(a,b,d,e,c){let i=pt(a,c);ind.push(i,pt(b,c),pt(d,c),i,i+2,pt(e,c))}
 function surface(n,m,fn,c){
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   let a=fn(i/n,j/m,i,j),k=pt(a,a[3]??c)
   if(i<n&&j<m)ind.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
  }}
 function finish(){if(ind.length)return mesh(p,geo(v,ind,cs),white,ty)}
 return {tri,panel,surface,finish}
}
const px=-65,pz=2890,pa=.44,level=2.45
function at(x,y,z){return [px+x*cos(pa)+z*sin(pa),level+y,pz+z*cos(pa)-x*sin(pa)]}
const canal=3190, mx=174,sz0=3011, tort=(x,y,z)=>[mx-10+z,level+y,sz0-x]
function edge(x){return 3064+(32*sin(x*.013)+24*cos(x*.025))*ss(185,430,abs(x))}
const ox=-145,oz=1635,oy=209
function height(x,z){
 let u=edge(x)-z
 if(u<11)return mix(-1.46,2.32,ss(-4,11,u))
 let across=abs(x)+45*sin(z*.017)+36*cos(x*.012)
 let hill=ss(2390,1540,z-155*sin(.005*x)-.45*max(0,across-330))
 let side=ss(660,1240,across)*ss(35,279,u)
 if(!hill&&!side)return 2.32
 let m=noise(.0044*x+19,.0039*z+6),a=noise(x*.0123,z*.0094),b=noise(x*.025+2,z*.032)
 let cleft=abs(x-67*sin(.007*z)-42*sin(.015*z))
 let crag=1-abs(2*noise(x*.0035+1.4*a,z*.0039+.26*m)-1)
 let ridge=(.53+.36*ss(80,534,x+310))*ss(485,1020,z)*(.52+.48*ss(0,190,cleft))*(215+205*m+95*sq(crag)+39*a+15*b)
 return mix(2.32+hill*(ridge+10*b+12*a)+side*(65+96*m+77*a+37*b),oy,ss(111,29,Math.hypot(x-ox,z-oz)))
}
function color(x,z,h){
 if(z>edge(x)-7)return 0x544f33
 let v=noise(.008*x+13,z*.009)
 if(h<2.4)return abs(x)<675&&z>2350?0x98877a:0x75804e
 return new T.Color(0x79864f).lerp(new T.Color(0x183936),ss(16,245,h+v*124)).lerp(new T.Color(0x6e6559),ss(420,629,h+v*70))
}
function build(p){
 const startSeed=seed;seed=13057313
 metropolis(p)
 palace(p)
 garden(p)
 chinampas(p)
 channel(p)
 market(p)
 forest(p)
 waterfront(p)
 latino(p)
 seed=startSeed
}
function palace(p){
 const a=ag(p,px,level,pz,pa),g=local(a,0,0,0,460),f=folio(a,mar),fine=folio(g,mar)
 const snow=0xfff7ed,pale=0xe5dad1,iv=0xf3e5d8,gray=0xb6a699,archgray=0xbfb1a7,ironwork=0x292625
 let B=(x,y,z,w,h,d,c=iv,q=a)=>box(q,c,x,y,z,w,h,d,mar)
 // South portico, shadowed vestibule, projecting corner returns and set-back stage block.
 B(0,12.6,-13,62,25.22,80)
 B(0,12.5,-10,68,25,49)
 B(0,13,21.1,61,26,11.8)
 B(0,16.5,7.2,28,33,39.8)
 B(0,13,0,72,26,23)
 B(0,12,-39.5,62.3,24,30)
 B(0,14,-22.5,47,28,31)
 B(0,19.1,-33,34,38,16)
 for(let s of both){
  B(s*23.4,12.2,26.3,14.9,24.4,5.9,pale)
  B(s*12.6,13.6,25.25,6.7,27.2,5.4,snow)
  B(s*26,11,-51,8.25,22,7)
  for(let xx of [19.4,26.8]){
   let x=s*xx;B(x,12.6,28.4,3.3,25.2,4.1)
   for(let y of [1.8,9.95,23.5,24.4,25.1])B(x,y,28.34,3.8,.36,4.67,snow)
  }
  B(s*16,19.45,-33,3.3,38.9,17.4,pale)
  for(let h of [35.2,37.8,38.5])B(s*16,h,-33,3.8,.41,18.2,snow)
 }
 // Rounded arch extrados with articulated joints, actual reveal depth and inset glazing
 function arch(F,x,y,z,ri,ro,d,c,t=1,n=38){
  let point=(v,w,j)=>[x+w*cos(v),y+t*w*sin(v),z+j]
  for(let i=0;i<n;i++){
   let h=PI*i/n,k=PI*(i+1)/n,cc=tint(c,i%2?.967:1)
   F.panel(point(h,ri,0),point(k,ri,0),point(k,ro,0),point(h,ro,0),cc)
   if(d){
    F.panel(point(h,ri,0),point(k,ri,0),point(k,ri,-d),point(h,ri,-d),tint(c,.75))
    F.panel(point(h,ro,0),point(k,ro,0),point(k,ro,-d),point(h,ro,-d),c)
   }
  }
 }
 function windowAt(q,x,y,z,w,h,m=2,bars=true){
  box(q,0x1b2327,x,y,z,w+.26,h+.31,.13)
  box(q,pick([0x37464a,0x53616a,0x353738,0x3b4b55]),x,y,z+.079,w,h,.06,iron)
  for(let i of both){
   box(q,ironwork,x+i*w/2,y,z+.15,.128,h+.24,.14,iron)
   box(q,ironwork,x,y+i*h/2,z+.18,w,.14,.13,iron)
   box(q,i<0?snow:archgray,x,y+i*(h/2+.2),z+.19,w+.52,.22,.37,mar)
  }
  if(bars){
   for(let i=1;i<m;i++)box(q,ironwork,x-w/2+i*w/m,y,z+.16,.093,h,.12)
   for(let i=1;i<4;i++)box(q,ironwork,x,y-h/2+h*i*.24,z+.14,w,.085,.09)
  }
 }
 function col(q,x,y,z,h,r0=1,flute=0){
  cyl(q,iv,x,y+h*.495,z,r0*.78,h-.35,r0*.78,mar)
  for(let [sy,w,t] of [[.15,1.13,.28],[.44,1,.34],[.81,.87,.14],[h-.86,.85,.21],[h-.54,1,.45],[h-.25,1.18,.15]]){
   if(sy==.15||w>1.17)box(q,pale,x,y+sy,z,w*r0*2,t,w*r0*2,mar)
   else cyl(q,sy==.44?gray:snow,x,y+sy,z,w*r0,t,w*r0,mar)
  }
  if(flute)for(let j=0;j<12;j++){
   let h0=j*TAU/12,xx=x+cos(h0)*r0*.766,zz=z+sin(h0)*r0*.766
   cyl(g,pale,xx,y+h*.495,zz,r0*.055,h-1.79,r0*.055,mar)
   ell(g,snow,xx,y+h-.71,zz,.22,.35,.21,mar)
  }
 }
 for(let y of [.58,1,9.68,10,10.53,11.05,22.8,23.2,23.62,24.28,24.78]){
  let w=y==10||y==24.28?.68:.24
  for(let s of both){
   B(18.96*s,y,27.44,25.1,w,2+(y>23?.6:0),y==23.62||y==9.68?gray:snow)
   B(23.45*s,y,29.6,11.49,w,2.6,snow)
   B(31.1*s,y,20,1.1,w,18)
   B(34*s,y,-12.5,1.19,w,54)
   B(36.35*s,y,0,1.2,w,23.7,snow)
  }
  B(0,y,-54.67,59.6,w,1.23)
 }
 for(let s of both){
  // Portals with ornamental framework
  let x=23.32*s
  windowAt(g,x,3.31,29.39,4.73,5.93,6)
  arch(f,x,6.28,29.54,.01,2.42,.12,0x1f2227)
  for(let j=0;j<4;j++)arch(f,x,6.28,30.30-j*.22,2.4+.24*j,2.61+.24*j,1.01,[pale,gray,snow,pale][j])
  for(let i=-5;i<=5;i++)rod(g,bronze,[x,6.28,29.65],[x+2.35*sin(.29*i),6.28+2.35*cos(.29*i),29.65],.057,iron)
  for(let d of both)B(x+d*2.92,3.2,29.73,.86,6.35,1.09,snow)
  B(x,9.21,30.46,.7,1,.51,snow)
  for(let xx of [11.62,14.48]){
    col(a,s*xx,.16,28.66,9.55,.54)
    col(a,s*xx,10.94,28.93,11.75,.69,1)
  }
  windowAt(g,13.05*s,4.63,28.04,4.4,8.49,3)
  for(let xx of [12.09,14.55,21.84,24.37]){
   let z=xx>19?29.33:28.06
   windowAt(g,xx*s,14.52,z,1.58,5.73,2)
   windowAt(g,xx*s,19.52,z,1.59,2.92)
  }
  for(let xx of [6.21,8.16,16.4,18.3,27.64,29.51,31.66])col(a,xx*s,10.86,xx>16&&xx<30?30.7:28.66,11.91,xx<10?.92:.82,1)
  for(let xx of [7.48,9.32,16.24,30.7]){
   B(xx*s,5,28.8,1.42,9.88,1.91)
   for(let k=0;k<14;k++)B(xx*s,.4+k*.678,29.8,1.48,.628,.139,k%3===0?pale:iv,g)
  }
  // Attic windows and radial lunettes over corner entries
  B(x,25.24,28.78,10.68,2.6,3.89)
  B(x,24.82,31.08,11.83,.31,.44,snow)
  arch(f,x,26.42,30.63,0,2.91,.37,0x38444b,.58)
  arch(f,x,26.42,31.05,2.72,3.55,1.2,snow,.64)
  arch(f,x,26.42,31.22,3.36,3.73,.32,archgray,.65)
  for(let i=-6;i<7;i++)B(x+i*.384,26.49+.5*cos(i*.21),30.72,.064,.93*cos(i*.21),.075,frame,g)
  for(let j=0;j<14;j++){
   let k=.21+j*.21
   ell(g,pale,x+3.83*cos(k),26.47+2.53*sin(k),31.03,.44,.32,.42,mar)
  }
  windowAt(g,10.85*s,28.88,27.12,2.21,4.05,4)
  B(s*13.36,29.72,27.08,1.42,7.69,1.62,snow)
  egg(a,iv,13.36*s,33.56,27,.71,.57,.8,mar)
 }
 for(let j=-1;j<=1;j++){
  windowAt(g,j*2.94,14.74,27.12,2.15,5.82,3)
  windowAt(g,j*2.94,20.08,27.12,2.15,2.42,3)
  windowAt(g,j*3.56,4.36,27.21,3.44,8.21,4)
  B(j*3.56,4.49,27.43,3.64,8.86,.13,0x19181a)
  for(let d=-2;d<=2;d++)B(j*3.56+d*.64,4.41,27.54,.083,8.86,.08,bronze,g)
  for(let j0=1;j0<9;j0++)B(j*3.56,j0,27.56,3.46,.064,.1,bronze,g)
 }
 for(let y of [11.12,17.95,18.25,21.79,22.06])B(0,y,27.42,13,.25,.91,snow)
 // Barrel roof joins the glazed elliptical dome, never a circular onion cap
 arch(f,0,22,29.08,.001,5.56,2.04,pale)
 arch(f,0,22,29.48,4.47,5.18,2,gray)
 for(let j=0;j<8;j++)arch(f,0,22,29.39+.31*j,5+j*.58,5.63+j*.58,j==7?16:1.23,[iv,pale,snow,iv,pale,snow,gray,snow][j],1.07)
 for(let i=-18;i<=18;i++){
  let k=i*.078
  box(g,i%4?iv:pale,8.69*sin(k),22+9.22*cos(k),31.67,.46,.5,.62,mar,[0,0,-k])
  ell(g,snow,6.73*sin(k),22+7.21*cos(k),30.41,.265,.26,.23,mar)
 }
 for(let j=0;j<7;j++){
  let q=j/6*PI-PI*.5
  for(let d of [-1,0,1])ell(g,d?iv:snow,3.4*sin(q)+.39*d,22.5+cos(q)*(d?1.27:1.94),29.2,.41,d?.81:1.31,.57,mar,[0,0,q*.53-d*.35])
  ell(g,snow,3.5*sin(q),23.17+cos(q)*2.56,29.33,.39,.5,.49,mar)
 }
 // Bistolfi reliefs: draped human figures and rising feathers
 function statue(x,y,z,s,wings){
  let k=Math.sign(x)
  ell(g,snow,x,y+s*2.73,z,.38*s,.47*s,.38*s,mar)
  ell(g,iv,x,y+s*1.79,z,.65*s,.98*s,.42*s,mar,[0,0,k*.31])
  for(let j=0;j<8;j++){
   let v=j/8*TAU
   ell(g,j%2?pale:snow,x+.48*s*cos(v),y+.88*s,z+.48*s*sin(v),.29*s,1.14*s,.23*s,mar,[0,0,.21*cos(v)])
   if(wings)ell(g,snow,x+k*(1.01+j*.06)*s,y+(3.49-j*.18)*s,z-.28,.27*s,1.4*s,.17*s,mar,[0,0,k*(.4+j*.13)])
  }
  for(let u of both)path(g,snow,[[x,y+2.09*s,z],[x+.88*u*s,y+1.69*s,z+.47*s],[x+.45*u*s,y+1.23*s,z+.61*s]],.16*s,mar)
 }
 for(let s of both){
  statue(13.2*s,3.07,30.22,1.04,false)
  B(13.2*s,1.5,30.18,2.17,2.96,1.78,snow)
  statue(s*5.61,30.01,31.01,.95,true)
  statue(s*6.84,29.52,30.91,.77,false)
  for(let i=0;i<12;i++){let u=i*.58;ell(g,snow,(4.83+.53*i)*s,30.78-.28*i+.44*sin(u),31,.42,.65,.36,mar,[0,0,s*.75])}
 }
 // Two nested arcs of the entrance porch and the projecting carved balustrade
 for(let [y,w,h,d,c] of [[.16,9.41,.32,6.55,gray],[.37,9.01,.22,6.18,pale],[9.28,8.78,.41,5.84,pale],[9.59,9,.29,6,gray],[9.97,9.11,.56,6.1,snow],[10.39,9.29,.27,6.23,pale],[10.73,9.31,.22,6.31,snow]]){
  f.surface(36,1,(u,v)=>[w*cos(u*PI),y+h*(v-.5),27+d*sin(u*PI)],c)
  for(let side of both)f.surface(36,1,(u,v)=>[w*v*cos(u*PI),y+h*side*.5,27+d*v*sin(u*PI)],c)
 }
 for(let i=0;i<8;i++){let v=PI*(.041+.918*i/7);col(a,8.08*cos(v),.47,27+5.38*sin(v),8.82,.615,1)}
 for(let i=0;i<32;i++){let v=PI*i/31;B(8.61*cos(v),11.22,27+5.99*sin(v),i%4?.22:.58,1,.48,snow,g)}
 path(g,iv,seq(32,i=>[8.68*cos(PI*i/31),11.73,27+6*sin(PI*i/31)]),.16,mar)

 // Side bays, semi-elliptical colonnades and rear carriage entrance
 for(let s of both){
  let wing=ag(g,0,0,0,s*PI/2)
  for(let j=-4;j<13;j++){
   let x=s*(j*4.29+2),z=x*s>=15?34.06:abs(x)<11.5?36.06:31.06
   if(abs(x)>11.5&&abs(x)<15)z=34.06
   if(x*s>34.55)z=31.27
   for(let [y,h] of [[5.09,6.22],[15.14,6.74],[20.79,2.45]])windowAt(wing,x,y,z,2.23,h,3)
   if(abs(x)>12)box(wing,iv,x+1.99,16.77,z+.3,1.03,11.3,1,mar)
  }
  for(let i=-3;i<3;i++)col(a,36*s,.32,3.84*(i+.5),9,.73)
  for(let i=0;i<6;i++){
   let v=.25+.53*i
   col(a,s*(35.06+3.02*sin(v)),10.83,10.12*cos(v),11.9,.85)
   col(a,s*(35.06+3.02*sin(v)),.16,10.12*cos(v),9.4,.75)
  }
  for(let y of [.24,9.61,10.05,10.56,23.31,24.36,25.08,25.74])
   cyl(a,iv,35*s,y,0,4.24,.5,11.92,mar)
 }
 let rear=ag(g,0,0,0,PI)
 for(let i=-7;i<=7;i++){
  let x=i*3.74
  for(let [y,h] of [[1.55,1.45],[6.53,4.51],[13.87,4.52],[17.74,2.37],[21.23,2.03]])windowAt(rear,x,y,54.61,1.97,h,3)
  for(let [y,h] of [[5,9.74],[16.55,11.57]])box(rear,pale,x+1.85,y,54.65,1.15,h,1.09,mar)
 }
 B(0,4.14,-55.42,8.93,8.42,1.48,0x222426)
 for(let s of both){
  B(5.51*s,5.35,-55.37,2,10.7,4.15,snow)
  for(let i=0;i<4;i++)B(s*(1.9+i*4.21),31.3,-41.33,.55,13.38,1.2,pale)
 }
 for(let k=-1;k<=1;k++){
  path(a,k===0?snow:pale,seq(29,j=>[j-14,10.58+k*.29+1.44*sq(cos((j-14)*.207)),-57.2]),.27,mar)
  path(a,iv,seq(29,j=>[j-14,38.19+.42*k+2.73*sq(cos((j-14)*.112)),-41.37]),.34,mar)
 }
 f.surface(32,4,(u,v)=>[28*u-14,37.6+(1+2.65*sq(sin(u*PI)))*v,-41],pale)
 f.surface(32,4,(u,v)=>[28*u-14,38.53+2.65*sq(sin(u*PI)),-41+16*v],iv)
 f.surface(32,2,(u,v)=>[28*u-14,37.6+(1+2.65*sq(sin(u*PI)))*v,-25],iv)
 for(let k of both){
   f.surface(24,6,(u,v)=>[k*(24+6*u),24.83-4.57*u*u,-54+12*v],gray)
   if(k===1)for(let j=-4;j<=4;j++)windowAt(rear,j*3.48,26.26,41.07,2.14,2.03)
 }
 f.surface(16,5,(u,v)=>[30*u-15,28.45+2.64*sin(PI*u),-26+15*v],pale)
 // Steam exhaust, zinc ducts, railings and light wells
 for(let s of both){
  for(let j=0;j<6;j++){
   B(s*(20.4+j%2*2.1),26,-19-floor(j/2)*3,1.95,1.86,2.34,gray)
   cyl(g,0x333435,s*(20.4+j%2*2.1),26.97,-19-floor(j/2)*3,.65,.16,.65,iron)
  }
  for(let j=0;j<3;j++)path(g,0x968e84,[[30*s,25.73,-28+j],[25*s,25.73,-28+j],[25*s,25.73,-16+j],[21*s,25.73,-16+j]],.29,iron)
  for(let j=0;j<10;j++)B(s*30.7,24.86,-40+j*3,.09,1.27,.09,bronze,g)
  rod(g,bronze,[s*30.7,25.46,-40],[s*30.7,25.46,-13],.083,iron)
 }
 // Veined ceramic sunburst. Elliptical centre has 24 ribs with a bronze-and-glass crown.
 const tiles=folio(a,tile),palette=[0xfff3c1,0xfce99d,0xffca54,0xffa324,0xff7312,0xe94811,0xb12b11,0x9b231c]
 function cupola(cx,y,rx,rz,H,side){
  let N=side?12:24,rows=18
  const pos=(u,v,off=0)=>{
   let t=PI*(side?u-.5:2*u),b=1.5*v
   return [cx+(side||1)*cos(t)*(rx+off)*cos(b),y+(H+off)*sin(b),(rz+off)*cos(b)*sin(t)]
  }
  for(let i=0;i<N;i++){
   let u=i/N
   for(let j=0;j<rows;j++){
    let c=side?(j>13?0x7d998f:palette[min(7,floor(j*.59))]):(j>12?0x7c9292:palette[min(7,floor(j*.548))])
    for(let k=0;k<5;k++){
     let d=(i+k/5)/N,w=d+.2/N
     tiles.panel(pos(d,j/rows),pos(w,j/rows),pos(w,(j+1)/rows),pos(d,(j+1)/rows),tint(c,r(.88,1.13)))
    }
   }
   path(a,0x483933,seq(19,j=>pos(u,j/rows,.11)),side?.123:.197,iron)
   for(let k=1;k<5;k++)path(g,0x925131,seq(15,j=>pos((i+k*.2)/N,j/14,.045)),.032,iron)
   for(let v of [.031,.69,.768,.967])path(a,bronze,seq(4,j=>pos(u+j/(N*3),v,.072)),.097,iron)
   let [x,yy,z]=pos(u,0)
   box(a,pale,x,yy,z,.71,1.39,.76,mar)
  }
 }
 for(let k of both){
  B(k*23.5,27.84,0,14.7,4.41,22.3,pale)
  B(k*23.8,30.13,0,15.3,.6,23.56,snow)
  cupola(16*k,30.41,14.48,11.66,6.82,k)
  for(let j=0;j<=4;j++)windowAt(g,(17.42+abs(j)*2.37)*k,27.65,11.17,1.32,2.86)
 }
 B(0,29.84,0,32.9,7.77,26.15)
 B(0,33.88,0,33.85,.56,26.71,snow)
 cupola(0,34.09,16.52,12.98,10.07,0)
 for(let [h,w,e] of [[44.18,3.5,.49],[44.6,3.03,.36],[45.13,2.45,1.09],[46.66,1.59,3.14],[48.43,1.39,.6],[49.05,.99,.7]])cyl(a,bronze,0,h,0,w,e,w,iron)
 for(let i=0;i<8;i++){
  let u=TAU*i/8,x=cos(u),z=sin(u)
  ell(a,bronze,x*2,46.43,z*2,.63,1.53,.59,iron,[z*.28,0,-x*.28])
  ell(a,bronze,x*2.26,47.8,z*2.26,.39,.49,.37,iron)
  path(a,bronze,[[x*2,46.4,z*2],[x*2.84,47.7,z*2.45],[x*1.68,48.46,z*1.68]],.18,iron)
 }
 ell(a,bronze,0,49.8,0,.8,1.18,.71,iron)
 ell(a,bronze,.27,50.85,.3,.46,.48,.52,iron)
 for(let k of both)for(let j=0;j<7;j++)ell(a,bronze,k*(.764+.216*j),50.39+.19*j,.26-.16*j,.265,1.32,.22,iron,[.03,0,-k*(.44+.029*j)])
 tiles.finish();f.finish();fine.finish()
}

function tree(p,x,y,z,h,purple,rich=true,F){
 const c0=purple?pick([0x7549ad,0x8f55bc,0x946ac7,0x73599a]):pick([0x365737,0x366135,0x3e712c,0x49642b]),dx=h*.07*sign(),dz=h*r(-.061,.065)
 rod(p,0x52392d,[x,y-.36,z],[x+dx,y+h*.49,z+dz],h*.027,wood)
 for(let j=0;j<(rich?7:4);j++){
  let a=j*2.41+h,u=x+dx+.26*h*cos(a),v=z+dz+.26*h*sin(a),t=y+h*r(.61,.89)
  if(rich)path(p,0x614232,[[x+dx*.74,y+h*.34,z+dz*.74],[u*.67+x*.33,t-.25*h,v*.67+z*.33],[u,t,v]],h*.014,wood)
  let b=purple?.195:.24
  rock(p,tint(c0,r(.51,.96)),u,t,v,h*b,h*b*.76,h*b,leaf,[0,a,r(-.3,.3)])
  if(rich)for(let k=0;k<10;k++){
   let m=r(0,6.28),l=r(.052,b),xx=u+h*l*cos(m),zz=v+h*l*sin(m),yy=t+h*r(-.099,.12)
   rock(p,tint(c0,r(.7,1.62)),xx,yy,zz,h*.097,h*.076,h*.13,leaf,[0,m,0])
   if(F)for(let n=0;n<32;n++){
    let X=xx+r(-.119,.119)*h,Y=yy+r(-.07,.11)*h,Z=zz+r(-.116,.116)*h,I=r(.018,.049)*h,q=r(0,6.28)
    F.tri([X,Y,Z],[X+I*cos(q),Y-I*.44,Z+I*sin(q)],[X-I*sin(q),Y+I*.63,Z+I*cos(q)],tint(c0,r(.47,2.18)))
   }
  }
 }
}
function lamp(p,x,y,z,h=5){
 cyl(p,bronze,x,y+.47,z,.225,.94,.225,iron)
 cyl(p,frame,x,y+h*.5,z,.081,h,.081,iron)
 for(let k of both){
  path(p,frame,[[x,y+h-.86,z],[x+.37*k,y+h-.46,z],[x+.82*k,y+h-.4,z],[x+.92*k,y+h+.06,z]],.054,iron)
  cyl(p,bronze,x+.92*k,y+h-.12,z,.185,.24,.185,iron)
  ell(p,0xffdeb0,x+.92*k,y+h+.21,z,.24,.32,.24,lit)
 }
 for(let j of [.18,1.07,h-1.05,h])cyl(p,bronze,x,y+j,z,.165,.16,.165,iron)
 ell(p,0xffe1ae,x,y+h+.33,z,.3,.4,.3,lit)
}
function garden(p){
 let a=ag(p,px,level,pz,pa),q=local(a,0,0,40,450),g=group(q,0,0,-40),tiles=folio(g,mar),F=folio(g,leaf)
 box(a,0xab9c90,0,-.124,20,95,.24,171,mar)
 for(let j=0;j<65;j++)for(let i=-39;i<39;i++){
  let x=i*1.14+(j%2)*.57,z=28+j*1.14,c=tint(pick([0xe2d1b5,0xcdbca8,0xceb9a7,0xcdc0b2,0xb6a592]),r(.93,1.09))
  tiles.panel([x,.002,z],[x+1.12,.002,z],[x+1.12,.002,z+1.12],[x,.002,z+1.12],c)
 }
 for(let k of both){
  for(let x0 of [10,21.4,34.4])for(let s of both)box(g,cantera,x0*k+s*.22,.015,78,.119,.028,50)
  for(let x0 of [11.9,30.6]){
   let w=x0<19?6.86:8.55,h=16.81,xx=x0*k,zz=x0<19?74:72
   let P=(l,t,y)=>[xx+w*t*Math.sign(cos(l))*pow(abs(cos(l)),.48),y,zz+h*t*Math.sign(sin(l))*pow(abs(sin(l)),.48)]
   tiles.surface(72,1,(u,v)=>P(TAU*u,v,.32),0x355326)
   tiles.surface(72,1,(u,v)=>P(TAU*u,1,v*.33),0xd5c8bb)
   for(let [t,y,c,width] of [[1,.32,0xf8e8d6,.15],[.914,.52,0x365728,.34],[.54,.54,0x496b28,.31]])path(g,c,seq(73,i=>P(i*TAU/72,t,y)),width,leaf)
   for(let j=0;j<24;j++){
    let u=j*TAU/24,V=P(u,.763,.71)
    ell(g,pick([0x285532,0x365224,0x46702f]),...V,.98,.56,1.46,leaf)
   }
   for(let z0 of [zz-7,zz,zz+7]){
    cyl(a,0x253e27,xx,.71,z0,2.06,.74,2.06,leaf)
    for(let j=0;j<14;j++){
     let b=j*TAU/14,x=xx+1.47*cos(b),z=z0+1.47*sin(b)
     rock(g,0x56772f,x,1.06,z,.73,.35,.73,leaf)
    }
   }
   for(let j=0;j<520;j++){
    let l=r(0,TAU),v=r(.59,.91),[x,y,z]=P(l,v,r(.75,1.05)),d=r(.061,.21)
    F.tri([x,y,z],[x+d,y+.17,z],[x,y+.1,z+d],pick([0x629533,0x3c6d34,0x6b8927,0x2e4a20,0x658037]))
   }
  }
  // Twin shell basins, bronze winged Pegasi
  let x=k*37,z=43
  cyl(a,ivory(),x,.24,z,6.36,.48,6.36,mar)
  cyl(g,0x40726b,x,.55,z,5.86,.09,5.86,water)
  for(let j=0;j<3;j++){
   path(g,marfil,seq(73,i=>{
    let t=i*TAU/72,R=(6.12-1.19*j)*(1+.13*j*sin(5*t)*.5)
    return [x+R*cos(t),.54+j*.35,z+R*sin(t)]
   }),.24,mar)
   if(j)cyl(g,0xebdcce,x,.55+.18*j,z,5.37-1.29*j,.34*j,5.37-1.29*j,mar)
  }
  let u=x-5*k
  for(let [y,w,h] of [[.46,4.3,.86],[1.02,3.68,.48],[2.32,2.94,2.4],[3.6,3.41,.37]])box(a,ivory(),u,y,z,w,h,w*.7,mar)
  ell(a,bronze,u,5.37,z,1.58,.77,.66,iron,[0,0,-.48*k])
  ell(a,bronze,u-1.14*k,6.22,z,.49,.99,.43,iron,[0,0,k*.31])
  ell(a,bronze,u-1.51*k,7.05,z,.71,.38,.29,iron,[0,0,k*.54])
  for(let d of both){
   for(let l=0;l<8;l++)ell(g,bronze,u+k*(.71+l*.18),6.65-.084*l,z+d*(.4+l*.061),.245,2.07,.19,iron,[.176*d,0,-k*(.41+.071*l)])
   path(g,bronze,[[u+.76*k,5.13,z+.34*d],[u+k*(.61+d*.18),4.53,z+.39*d],[u+1.01*k,3.74,z+.57*d]],.14,iron)
   path(g,bronze,[[u-.61*k,5.4,z+.37*d],[u-1.96*k,5.46+.24*d,z+.42*d],[u-1.68*k,4.66+.18*d,z+.42*d]],.131,iron)
  }
  for(let zz of [36,57,76,94]){
   lamp(g,k*21.8,0,zz,5.29)
   lamp(g,k*41.6,0,zz,5.49)
  }
  let flag=group(g,15.5*k,0,49)
  cyl(flag,bronze,0,10,0,.086,20,.086,iron)
  cyl(flag,basalt,0,.48,0,.48,.96,.48,mar)
  ell(flag,gold,0,20.15,0,.18,.23,.18,iron)
  for(let i=0;i<3;i++){
   let m=grid(flag,8,6,(u,v)=>[-1.62*(u+i),19.8-2.95*v-(u+i)*.411,.31*sin((u+i)*4.31)*(.65+.4*v)],[0x006446,0xfff4df,0xbf2231][i],cloth)
   let v=m.geometry.attributes.position,orig=v.array.slice()
   animate(m,t=>{for(let j=0;j<v.count;j++){let x=orig[3*j];v.setZ(j,orig[3*j+2]+.12*x*sin(x*2.77+3*t))}v.needsUpdate=true},380)
  }
  for(let e of both){ell(flag,0x865828,-2.43,17.72,e*.17,.26,.27,.153);ell(flag,0x635830,-2.54,17.91,e*.18,.2,.14,.161);for(let j=0;j<9;j++)ell(flag,0x437449,-2.43+.39*cos(j*.3927),17.66-.34*sin(j*.3927),.21*e,.089,.058,.065)}
  for(let j=-4;j<8;j++)tree(a,k*r(42.3,44),0,j*12+r(3,7),r(7,12),j%4!==1,j>2,F)
  for(let j=0;j<14;j++)tree(a,k*r(60,72),0,r(-57,92),r(8.9,14),rand()<.45,false)
 }
 for(let i=0;i<328;i++){
  let z=r(35.3,101),x=r(-41,41)
  if(z<52&&abs(x)>29||z>53&&z<92&&abs(x)>4&&abs(abs(x)-21.53)>1.42&&abs(x)<40)continue
  let u=rand(),c=pick(wear),s=r(.85,1.08)
  let theta=r(-PI,PI)
  person(g,x,.015,z,s,c,pick(skin),theta)
  ell(g,0x96816a,x-.043,.01,z,.286*s,.012,.168*s,mar,[0,theta,0])
  if(u<.34)person(g,x+.77,.016,z+r(-.41,.48),s*r(.61,1),pick(wear),pick(skin),r(-1,1))
  if(u>.91)ell(g,0xb43d47,x-.165*sin(theta),1.235*s,z-.165*cos(theta),.18,.26,.093,cloth,[0,theta,0])
 }
 tiles.finish();F.finish();let oldSeed=seed;paseo(g);seed=oldSeed
 function ivory(){return pick([0xeee1d4,0xe7d1be,0xf2e1d1])}
}
function car(g,x,z,angle,bus=false,detail=false){
 let taxi=rand()<.39,c=bus?0xa91c31:taxi?0xf8efe4:pick([0x344052,0x575e68,0x91393b,0xc59e74,0xb1aea9,0x154f65]),w=bus?2.57:1.75,l=bus?11.5:4.24,h=bus?3.12:1.42
 function block(clr,a,b,v,dx,dy,dz,M='base'){
  box(g,clr,x+a*cos(angle)+v*sin(angle),b,z-a*sin(angle)+v*cos(angle),dx,dy,dz,M,[0,angle,0])
 }
 block(c,0,.62,0,w,.78,l)
 block(0x263a48,0,(h+.93)/2,bus?0:-.09,w*.942,h-.9,bus?l*.99:l*.58,iron)
 block(taxi&&!bus?rosa:c,0,h,0,w*.971,.128,bus?l:l*.57)
 if(taxi&&!bus)block(rosa,0,.79,0,w*1.003,.19,l+.015)
 if(bus||detail){
  for(let i=0;i<(bus?10:3);i++)block(c,0,(h+.89)/2,bus?i*1.17-5.22:i*1.1-1.11,w*.969,h-.92,.099)
  if(bus){block(0xf7e1ad,0,.98,0,w+.02,.23,l+.015);block(0xddd3bd,0,3.39,-1.1,1.45,.32,3.06)}
  for(let k of both)for(let d of both)block(d<0?0xa12e21:0xffcb8a,k*w*.31,.72,d*l*.505,.31,.17,.088,lit)
 }
 for(let k of both)for(let d of both){
  let X=x+cos(angle)*k*.48*w+sin(angle)*d*l*.323,Z=z-sin(angle)*k*.48*w+cos(angle)*d*l*.323
  cyl(g,0x242122,X,bus?.47:.302,Z,bus?.47:.302,.208,bus?.47:.302,'base',[0,angle,PI*.5,'YXZ'])
  if(detail)cyl(g,0x929399,X+cos(angle)*k*.104,bus?.47:.302,Z-sin(angle)*k*.104,bus?.27:.18,.035,bus?.27:.18,iron,[0,angle,PI*.5,'YXZ'])
 }
}
function avenue(g){
 for(let s of both){
  let x=s*52.84
  box(g,0x4e4948,x,-.077,10,11.45,.1,214,'asphalt')
  for(let j=-20;j<26;j++)box(g,0xcbbe9a,x,-.017,j*4,.148,.024,2.1)
  for(let j=-5;j<=5;j++)for(let z of [-58,101])box(g,0xeae5d5,x+j*.95,-.016,z,.58,.022,4.91)
  for(let i=0;i<14;i++)car(g,x+s*4.33,-53+i*11.35,r(-.047,.047))
 }
 for(let z of [-70,112]){
  box(g,0x5b5650,-6,-.084,z,322,.105,13.67,'asphalt')
  for(let j=-41;j<34;j++)box(g,0xefddd2,j*4,-.015,z,2.25,.029,.114)
  for(let j=-5;j<=5;j++)for(let x of [-41,41])box(g,0xf2e9d7,x,-.009,z+.94*j,4.55,.035,.52)
 }
 // Unidirectional flow around the block, rounded turns
 const line=new T.CatmullRomCurve3([[50.1,-52],[50.1,93],[49.6,101],[43,109.1],[35,109.1],[-35,109.1],[-45,108.3],[-50.1,101],[-50.1,93],[-50.1,-53],[-48.6,-62],[-41,-67],[-32,-67],[34,-67],[43,-66.7],[49.43,-61]].map(([x,z])=>V(x,0,z)),true)
 for(let i=0;i<11;i++){
  let q=group(g)
  car(q,0,0,0,i===4||i===12,true)
  animate(q,t=>{let u=mod(i/11+t*.0158,1),w=line.getTangentAt(u);q.position.copy(line.getPointAt(u));q.rotation.y=atan2(w.x,w.z)},750)
 }
}
function metropolis(p){
 let g=ag(p,px,level,pz,pa),q=local(g,0,0,0,680)
 avenue(q)
 let plaster=[0xb58062,0xd2a675,0xc2b5a2,0xab7865,0xd59b7f,0xd69865,0x908f8e,0xaf795d,0xcdc39e,0xbb6f57,0x947269]
 // Dense low-rise fabric in long mixed blocks. Inner courts, cisterns, lift overruns, bike lanes.
 for(let i=-9;i<=9;i++)for(let j=0;j<=9;j++){
  let x=67*i,z=2398+65*j
  if(abs(x-124)<44&&abs(z-2976)<54)continue
  if(height(x,z)>3.4||z+32>edge(x)-12||x>-310&&x<110&&z>2630||x>83&&x<241&&z>2877)continue
  if(i%2===1||j%2===0)box(p,0x615854,x,2.338,z,64,.028,62,'asphalt')
  if(rand()<.11){
   for(let l=0;l<7;l++)tree(p,x+r(-19,19),2.4,z+r(-19,19),r(6,13),rand()<.25,false)
   continue
  }
  let H=r(7,23)*(rand()<.13?2.33:1)
  for(let k of both)for(let j0 of both){
   let u=x+k*14.24,v=z+j0*14.44,h=2.4+H*r(.52,1.42),w=r(21.8,28.6),d=r(20.9,27.4)
   box(p,pick(plaster),u,1.12+h*.5,v,w,h-2.08,d,town)
   box(p,pick([0xaa7763,0x8f7867,0xb4a692]),u,h+.19,v,w+.38,.43,d+.34)
   box(p,pick(plaster),u+4,h+1.63,v-3,5.1,2.79,4.92,town)
   cyl(p,black,u+r(-9,-3),h+1.09,v+r(1,9),.84,1.48,.84)
   if(rand()<.37)box(p,0x73452e,u,h+.56,v-12,19,.82,.29)
  }
 }
 // Centro neighbours with stone banding and tall paired windows
 function block(x,z,yaw,n,H,w,c){
  let m=ag(g,x,0,z,yaw),l=local(m,0,0,0,385)
  box(m,c,0,H/2-.07,-11,w,H+.12,22,town)
  box(m,c,0,H/2,.08,w,H,.22,mar)
  for(let e of [-1,1])box(m,c,e*(w*.5-.25),H*.5,0,.91,H,.95,mar)
  for(let k of [0,4,H-1.4,H-.71,H])box(m,k<.1?basalt:0xe1c9a6,0,k,.24,w+.67,.38,.63,mar)
  for(let i=0;i<n;i++){
   let u=(i-(n-1)*.5)*(w-2)/n
   for(let y=2;y<H-2;y+=4.4){
    let d=y>3?1.77:2.4
    box(l,0x36444b,u,y,.24,d,3.02,.16,iron)
    for(let k of both)box(l,0xe8d6b9,u+k*(d*.5+.15),y,.37,.28,3.4,.44,mar)
    box(l,0x312d30,u,y,.41,.1,3.15,.22)
    box(l,0xdfccab,u,y+1.55,.47,d+.64,.23,.56,mar)
    if(y>5&&y<8){
     box(l,0xb8a084,u,y-1.54,.61,d+1,.17,.95,mar)
     for(let k=0;k<9;k++)box(l,frame,u-1.14+.28*k,y-1,1.02,.041,.95,.053,iron)
     box(l,frame,u,y-.53,1,2.33,.07,.09,iron)
    }
   }
  }
  for(let z0 of [-1,-20.93])box(m,c,0,H+.37,z0,w,.89,.52)
  box(m,0xab8e7d,5,H+1.68,-12,6.2,3.17,7.32,town)
  for(let j=0;j<4;j++)cyl(m,0x443f3a,r(-w*.32,w*.35),H+.79,r(-16,-3),.77,1.55,.77)
 }
 for(let j=-3;j<=2;j++)block(j*31.5+7.1,-82,0,8,14+4.4*(j%2===0?1:2),30.92,pick(plaster))
 for(let j=-1;j<=2;j++)block(65,3+j*41,-PI/2,10,j===0?27.1:18.51,40.72,pick(plaster))
 block(76,123,PI,12,18.4,47.54,pick(plaster))
 for(let j=0;j<9;j++){
  let saveSeed=seed,h=r(6.72,11.2),nextSeed=seed
  seed=saveSeed;tree(g,-103+j*6.41,0,124-2.2*cos(j),h,j%3===0,false);seed=nextSeed
 }
 for(let j=0;j<30;j++){
  let x=r(-124,100),z=r(-167,-125),h=r(11,25)
  if(j<6)x=-125+j*44
  box(g,pick(plaster),x,h*.5,z,27,h,29,town)
  box(g,0xb8a696,x,h,z,27.84,.91,29.51)
 }
 box(g,0x536335,-113,-.084,16,104,.123,157,terrain)
 for(let j=0;j<11;j++)for(let b of both)box(g,0xb59878,-113,.001,-47+14*j,109,.016,2.18,mar,[0,b*.22,0])
 for(let i=0;i<270;i++)tree(g,r(-162,-64),0,r(-56,94),r(8,18),rand()<.14,false)
 for(let j=0;j<9;j++)tree(q,62,0,-56+18*j,r(7,13),j%3===0)
 for(let j=0;j<79;j++)person(q,pick([44.82,60.21,-45.54]),0,r(-61,104),r(.78,1.08),pick(wear),pick(skin),r(-PI,PI))
}
function willow(p,x,z,h,rich,F){
 let X=x+r(-.076,.076)*h,Z=z+r(-.061,.061)*h
 rod(p,0x48321f,[x,-.19,z],[X,h*.83,Z],.017*h,wood)
 for(let i=0;i<(rich?11:4);i++){
  let a=2.4*i,b=i/(rich?11:4),v=h*(.36+.57*b),u=X+cos(a)*h*(.109-.058*b),w=Z+sin(a)*h*(.109-.058*b)
  let c=pick([0x667e37,0x728732,0x3c642b,0x507236,0x46552b])
  if(rich)rod(p,0x6f5533,[X,v*.6,Z],[u,v,w],.052,wood)
  // Ahuejotes in the outer rows keep a tall, narrow crown. The canal banks
  // retain small clusters with branch tips and separate trailing leaf strips.
  let wide=rich||abs(x)<105&&abs(z)<204,ry=.243-.14*b,rx=wide?.104:min(.104,ry*.464)
  rock(p,c,u,v,w,h*rx,h*ry,h*(wide?.102:rx),leaf,[.28*sin(a),a,-.19*cos(a)])
  if(rich)for(let k=0;k<20;k++){
   let j=r(-.11,.11)*h+u,y=v+h*r(-.05,.08),m=w+r(-.09,.09)*h
   for(let l=0;l<6;l++){
    let q=r(-.045,.045)*h,e=r(-.06,.06)*h
    F.tri([j,y,m],[j+q+.2,y-.7,m+e],[j+q,y-h*r(.05,.25),m+e+.15],tint(c,r(.6,1.64)))
   }
  }
 }
}
function flower(q,x,y,z,c,u,detail=false){
 ell(q,tint(c,.81),x,y,z,u,u*.76,u,cloth)
 if(detail)for(let i=0;i<29;i++){
  let a=i*2.4,t=sqrt(i/29)*.93,b=sin(t*1.4),h=cos(t*1.41)
  ell(q,tint(c,r(.83,1.28)),x+u*b*cos(a),y+u*h*.76,z+u*b*sin(a),u*.29,u*.32,u*.26,cloth,[sin(a)*b,a,-cos(a)*b])
 }
}
function chinampas(p){
 let g=group(p,0,0,canal),d=local(g,0,0,0,420),field=folio(g,terrain),flora=folio(d,leaf),broad=folio(g,leaf)
 const crops=[0x53752d,0x959751,0xe78614,0x769b35,0x40703a,0x749a38,0x813352,0x577b32,0x556e30,0x4c6b3b,0x5c6338],plank=0x684431
 let gap=13.26
 for(let k of both){
  for(let j=-1;j<=3;j++){
   let x0=gap+r(0,1.4),zstart=[-105,-22,68,185,291][j+1],zstop=[-35,55,173,276,376][j+1],w0=j%2?29:22
   for(let n=0;n<36;n++){
    let w=w0+r(-4,11),x=k*(x0+w*.5),z1=zstart+r(-4.5,4.5),z2=min(zstop+r(-3,3),sqrt(3591*3591-sq(abs(x)+w*.5))-canal)
    z1=max(z1,edge(x)+12-canal)
    let L=z2-z1,z=(z2+z1)*.5,rich=abs(x)<70&&abs(z)<72
    if(L<24||abs(x)+w*.5>(canal+z1)*.399)break
    let y=r(.56,.83),dark=0x5c4b29
    box(g,dark,x,y*.5-.34,z,w,y+.68,L,terrain)
    for(let i=0;i<7;i++){
     let c=pick(crops),lx=x-w*.5+i*w/7+.72,rx=lx+w/7-1.55
     for(let m=0;m<3;m++){
      let front=z1+m*L/3+1.6,back=front+L/3-2.5,cc=rand()<.44?pick(crops):c
      field.panel([lx,y+.11,front],[rx,y+.11,front],[rx,y+.11,back],[lx,y+.11,back],tint(cc,.82))
      let N=rich?5:2
      for(let o=0;o<N;o++){
       let u=mix(lx,rx,(o+.5)/N),h=y+r(.19,.44),b=(rx-lx)/N*.356
       for(let k1 of both)broad.panel([u,y+.118,front],[u+k1*b,h,front],[u+k1*b,h,back],[u,y+.118,back],tint(cc,r(.79,1.15)))
       if(rich)for(let t=front;t<back;t+=.64){
        let e=t+r(-.13,.13),v=u+r(-.083,.083)
        flora.tri([v,h-.18,e],[v+r(-.31,.31),h+r(.14,.51),e+.2],[v+.19,h+.22,e-.15],pick([0x6a8d24,0x424f17,0x557b26]))
        if(cc===0xe78614||cc===0x813352)rock(d,pick([cc,cc,0xfba119]),v,h+.26,e,.17,.152,.2,leaf)
       }
      }
     }
    }
    for(let side of both){
     let xx=x+side*(w*.5-.33)
     for(let t=z1+3;t<z2-2;t+=r(10,24)){
      if(rand()<.53&&!rich)continue
      willow(g,xx,t,r(6,15),rich,flora)
     }
     if(rich){
      for(let t=z1;t<z2;t+=r(.49,1.4)){
       rod(d,plank,[xx+.29*side,-.2,t],[xx+.41*side,y+r(-.17,.21),t],r(.057,.17),wood)
       for(let j0=0;j0<23;j0++){
        let e=xx+r(.39,1.33)*side,u=t+r(-.42,.47),h=r(.36,1.39)
        flora.tri([e,-.04,u],[e+r(-.39,.39),h,u+.18],[e+.11,.14,u+.019],pick([0x91a342,0x446023,0x435929,0x8a7224]))
       }
      }
      for(let t=0;t<12;t++)person(d,xx-side*(.6+w/7*floor(r(0,5))),y+.12,r(z1+1,z2-1),r(.84,1.06),pick(wear),pick(skin),r(-2,2))
     }
    }
    if(rand()<.154||rich){
     let X=x+w*.21,Z=z1+6
     box(g,pick([barro,0x99835b,0x927059]),X,y+1.24,Z,5.75,2.52,5.38,wood)
     for(let e of both)box(g,pick([0x904337,0x53917d,0x895644]),X+1.63*e,y+2.83,Z,3.54,.21,6.54,iron,[0,0,-e*.28])
     box(g,black,X-.66,y+1.08,Z-2.71,1.23,2.12,.1)
     if(rich){
      for(let l=-1;l<=1;l++)for(let z0 of [Z+3.52,Z-3.49])cyl(d,bark,X+l*3.11,y+1.25,z0,.083,2.71,.083,wood)
      for(let l=0;l<6;l++)box(d,0x865836,X-4,y+.32,Z+l*.6,.75,.61,.54,wood)
     }
    }
    x0+=w+r(5.35,10.34)+(n%6===4?15:0)
   }
  }
 }
 // Local produce landing and a smaller floating nursery at the waterline
 for(let k of both){
  let x=13*k
  for(let i=0;i<26;i++)box(d,tint(plank,r(.84,1.29)),x,.52,-2+i*.36,4.51,.19,.345,wood)
  for(let i=0;i<4;i++)for(let s of both)cyl(d,plank,x+1.93*s,.31,-1.72+i*2.88,.14,1.48,.14,wood)
  for(let i=0;i<7;i++)person(d,x+r(-1.37,1.44),.63,r(-1,6),r(.81,1.03),pick(wear),pick(skin),r(-PI,PI))
  for(let m=0;m<7;m++){
   let X=x+r(-1.19,1.27),z=4.71+r(-1,1)
   box(d,0x845831,X,.85,z,.74,.47,.46,wood)
   for(let j=0;j<24;j++)ell(d,pick([chilli,sunflower,0xfa9124]),X+r(-.28,.28),r(1.1,1.21),z+r(-.19,.19),.085,.09,.09,leaf)
  }
  for(let l=0;l<192;l++){
   let X=r(6.7,11.71)*k,Z=r(-13,21),j=r(.08,.23)
   ell(d,pick([0x77a138,0x639533,0x385821]),X,.036,Z,j,.032,j*.76,leaf,[r(-.17,.17),r(0,3),r(-.17,.17)])
  }
 }
 field.finish();flora.finish();broad.finish()
 // Congested quays beyond the main pair interspersed with slim market canoes
 for(let j=0;j<80;j++){
  let x=pick(both)*r(34,740),z=pick([-29,60,179,284])+(j%2?1.04:-.98)
  if(Math.hypot(x,z+canal)>3582)continue
  box(g,pick([chilli,turq,barro,lapis]),x,.19,z,7.99,.63,2.24,wood)
  if(rand()<.71){
   box(g,pick(dye),x,2.44,z,5.69,.17,2.29)
   for(let h of both)for(let s of both)box(g,0xefa81c,x+h*2.51,1.45,z+s,.092,2.12,.092)
  }
  person(g,x+2.95,.49,z,.93,pick(wear),pick(skin))
 }
}
function trajinera(g,paint,accent,shade,detail=true){
 let F=folio(g,wood),w=1.2
 const hull=(u,k,h)=>[(w-.25*(1-h)-.092*pow(abs(u),6.4))*k,-.24+.69*h+.084*pow(abs(u),8),4.26*u]
 for(let k of both){
  for(let j=0;j<7;j++)F.surface(24,1,(u,v)=>hull(2*u-1,k,(v+j)/7),[black,0x5d271d,0x8f361d,paint,paint,accent,paint][j])
  F.surface(8,1,(u,v)=>hull(k,2*u-1,v),paint)
  for(let h of [.41,.78,1])path(g,h<.5?black:h===1?accent:cream,seq(17,i=>hull(i/8-1,k,h)),.033,wood)
 }
 F.surface(28,2,(u,v)=>hull(2*u-1,2*v-1,.981),0x915738)
 for(let j=-15;j<=15;j++){
  let z=j*.264
  box(g,tint(0xb3744b,r(.86,1.1)),0,.452+.068*pow(abs(z)/4,8),z,2.17,.046,.255,wood)
 }
 for(let k of both){
  box(g,paint,0,.476,k*4.22,2.29,.151,.13,wood)
  for(let j=-2;j<=2;j++){
   let z=j*1.29
   box(g,j%2?accent:shade,k*1.045,1.479,z,.099,2.04,.102,wood)
   box(g,paint,k*1.045,.709,z,.151,.38,.17)
   box(g,paint,k*1.045,2.31,z,.162,.28,.17)
   rod(g,shade,[k*1.053,2.04,z],[k*.58,2.54,z],.062,wood)
   if(detail)for(let h=0;h<4;h++)box(g,pick([paint,accent,shade]),k*1.045,1.97+.081*h,z,.129,.071,.132)
  }
  for(let h of [.78,2.36])box(g,paint,1.048*k,h,0,.117,.113,5.43,wood)
  box(g,accent,1.048*k,2.26,0,.106,.079,5.4)
  box(g,accent,.553*k,.911,0,.42,.063,4.87,wood)
  for(let z of [-1.98,-.87,.16,1.4,2.25])box(g,paint,k*.62,.68,z,.077,.51,.33)
 }
 // Curved painted canopy with scalloped valance
 for(let i=0;i<11;i++)F.surface(20,1,(u,v)=>[(u-.5)*2.35,2.448+.251*sin(PI*u),(i+v)*.495-2.722],i%2?paint:shade)
 for(let k of both){
  for(let j=0;j<22;j++){
   let z=j*.25-2.75
   F.surface(4,1,(u,v)=>[k*1.16,2.47-v*(.124+.078*sin(u*PI)),z+.249*u],j%2?accent:paint)
  }
  box(g,shade,k*1.12,2.501,0,.097,.085,5.49)
 }
 box(g,0xf2c570,0,1.209,0,.77,.069,4.68,wood)
 for(let j of [-2,0,2])box(g,shade,0,.811,j,.23,.75,.25)
 if(detail){
  box(g,0xde3c51,0,1.255,0,.325,.019,4.64,cloth)
  for(let j=0;j<7;j++){
   let z=j*.63-1.78,v=sign()*.18
   cyl(g,cream,v,1.273,z,.148,.026,.148,tile)
   cyl(g,0xd89849,v,1.293,z,.11,.023,.11)
   cyl(g,pick([turq,0x166554,0xc04a2c]),-v,1.356,z,.052,.18,.052,iron)
   cyl(g,0x1d5b4b,-v,1.493,z,.023,.12,.023,iron)
  }
 }
 let z0=2.64
 // Portada, hand-painted rosettes and sun finials in place of lettering.
 const arcPoint=(t,h,off=0)=>[1.13*cos(t),2.43+h+(.49+h*.22)*sin(t),z0+off]
 for(let j=0;j<7;j++){
  let h=.117*j
  F.surface(44,1,(u,v)=>arcPoint(PI*u,h+.118*v),[shade,accent,paint,paint,paint,accent,shade][j])
 }
 for(let k of both){
  box(g,accent,1.086*k,1.79,z0,.226,2.31,.12)
  box(g,shade,1.086*k,1.79,z0+.069,.178,2.31,.048)
  box(g,paint,1.086*k,1.79,z0+.101,.062,2.3,.029)
  for(let j=0;j<6;j++){
   let y=1.067+.34*j
   box(g,j%2?rosa:sunflower,1.086*k,y,z0+.141,.197,.197,.052,wood,[0,0,.78])
   ell(g,cream,1.086*k,y,z0+.177,.062,.062,.026)
  }
 }
 for(let j=0;j<=10;j++){
  let a=PI*(.069+.862*j/10),[x,y,z]=arcPoint(a,.407,.06),c=j%2?sunflower:0xffeee1
  if(detail)for(let i=0;i<8;i++){
   let b=i*TAU/8
   ell(g,c,x+.094*cos(b),y+.094*sin(b),z,.036,.072,.036,cloth,[0,0,b-PI/2])
  }
  ell(g,j%2?rosa:chilli,x,y,z+.051,.071,.071,.037)
  let [u,v]=arcPoint(a,.834)
  ell(g,j%2?paint:accent,u,v,z0,.128,.128,.055)
  ell(g,sunflower,u,v,z0+.046,.067,.067,.036)
 }
 for(let k of both){
  let x=1.041*k
  for(let j=0;j<9;j++){
   let a=j*TAU/9
   ell(g,j%2?paint:accent,x+.165*cos(a),3.2+.179*sin(a),z0+.087,.071,.13,.047,cloth,[0,0,a-PI*.5])
  }
  ell(g,chilli,x,3.19,z0+.13,.141,.139,.055)
 }
 F.finish()
 if(!detail)for(let j=0;j<5;j++)person(g,sign()*.61,.48,-2+j,.84,pick(wear),pick(skin))
}
function passenger(g,k,z,c,scale=1){
 let girl=figure(g,.683*k,.088,z,{scale,shirt:c,hair:0x251e1f,pants:0x27344d,skin:pick(skin),yaw:-k*1.57})
 for(let h of both){
  girl.leg(h,[h*.133,.932,.356],[h*.143,.426,.41])
  girl.arm(h,[h*.275,1.13,.138],[h*.15,1.21,.37])
 }
 animate(girl.root,t=>{girl.head.rotation.y=.26*sin(t*.99+z)+k*.31;girl.head.rotation.x=.069*sin(t*1.3+z)+.085},120)
}
function pole(g,k){
 const x=-.802*k,z=-3.32
 let f=figure(g,x,.471,z,{shirt:k>0?0x288b93:0xffe5c0,skin:0xb86f42,pants:0x24344c,hair:0x332822,grip:.88})
 let h=group(f.head)
 cyl(h,0xcf9b54,0,.145,0,.294,.03,.284,wood)
 cyl(h,0xd8ab71,0,.2,0,.155,.14,.158,wood)
 cyl(h,0x713321,0,.17,0,.161,.049,.164,cloth)
 for(let i=0;i<2;i++)ring(h,0xb0763b,0,.164,0,.231+i*.024,.006)
 for(let s of both)f.leg(s,[.164*s,.49,.068+s*.117],[.236*s,0,s*.228])
 let rods=[]
 for(let i=0;i<10;i++){
  let line=group(g);cyl(line,i<3?0x513822:0xad7949,0,.5,0,.031,1,.031,wood)
  if(i%2)cyl(line,0x775338,0,.97,0,.035,.018,.035)
  rods.push(line)
 }
 animate(g,t=>{
  let u=mod((t-142.49)/4.85+(k===1?.093:0),1),push=ss(0,.64,u),lift=sin(cl((u-.64)/.36)*PI),b=push-ss(.68,.992,u)
  let shift=sin(cl(mod(t-142.45,11)/1.55)*PI),lean=.153*shift
  let down=-1.457-.015*sin(t*2.34)+arrival(t,k)*.42+lift*1.66
  let start=t-u*4.85,delta=sway(start+3.104)-sway(start),bottomZ=u<.64?.965+sway(start)-sway(t):.965-delta*(1-ss(.64,1,u)),topZ=-.43+b*.97
  let pts=(v)=>[x-k*(1.06-.702*v-lean*sin(PI*v)),mix(down,2.91+lift*.57,v),z+mix(bottomZ,topZ,v)-.09*sin(PI*v)]
  for(let i=0;i<10;i++){
   let l=rods[i],a=pts(i/10),b0=pts((i+1)/10),u0=V(...b0).sub(V(...a))
   l.position.set(...a);l.scale.y=u0.length()+.004;l.quaternion.setFromUnitVectors(Y,u0.normalize())
  }
  for(let s of both){
   let y=1.35+s*k*.201+.076*lift,u0=(y+.471-down)/(2.91+lift*.57-down),[X,,Z]=pts(u0)
   f.arm(s,[s*.127-k*.105,y-.131,.183],[X-x+.014*k,y,Z-z+.009],1.27*k)
  }
  f.head.rotation.y=-k*(.18+.38*shift)
 },220)
}
function dog(g){
 let dog=group(g),trunk=group(dog,0,.324,0),head=group(trunk,.287,.158,0),legs=[],tail=group(trunk,-.308,.029,0)
 let tan=0xcb7534,sable=0x8a401c,pale=0xffecd0,dark=0x251b17
 // Compact chest, folded ears, white paws, blue woven collar
 const stations=[[-.36,-.003,.012,.015],[-.342,-.003,.077,.074],[-.314,-.01,.116,.099],[-.272,-.015,.143,.126],[-.202,-.01,.151,.139],[-.158,.009,.137,.131],[-.087,.019,.119,.111],[-.022,.011,.133,.12],[.073,.008,.149,.135],[.131,.006,.171,.148],[.184,.021,.193,.149],[.229,.033,.181,.139],[.269,.043,.14,.115],[.295,.058,.106,.078],[.319,.07,.032,.034]]
 const coat=folio(trunk,'base'),fur=folio(trunk,'base')
 function point(t,a,j){
  let [x,y,h,w]=stations[j],[X,Y,H,W]=stations[j+1]
  return [mix(x,X,t),mix(y,Y,t)+mix(h,H,t)*cos(a),mix(w,W,t)*sin(a)]
 }
 function pattern(x,y,z){
  let blaze=.147+.47*y+.011*cos(54*z)+.022*sin(43*x)
  return x>blaze&&y<.044?0xfde8c5:y>.098+.021*sin(21*x)&&x<.116?0x9d4f21:x<-.233?0xb05c26:tan
 }
 coat.surface(36,stations.length-1,(u,v,i,j)=>{
  let l=min(stations.length-2,j),[x,y,z]=point(j-l,u*TAU,l)
  return [x,y,z,pattern(x,y,z)]
 })
 coat.finish()
 for(let j=0;j<2900;j++){
  let a=TAU*hash(j,523),k=hash(j,193)*(stations.length-1),l=floor(k),s=k-l
  let [x,y,z]=point(s,a,l),L=.009+.005*cos(j*.732),m=.0028+.001*sin(j*9.336)
  fur.tri(point(s,a-.017,l),point(s,a+.017,l),[x-L,y+m*cos(a)-.002,z+m*sin(a)],tint(pattern(x,y,z),.97+.11*cos(57*j)))
 }
 fur.finish()
 egg(trunk,tan,.21,.106,0,.119,.169,.112,'base',[0,0,-.52])
 cyl(trunk,turq,.249,.136,0,.143,.053,.135,cloth,[0,0,-.665])
 egg(trunk,sunflower,.321,.029,-.011,.026,.033,.012,iron)
 egg(head,tan,.023,.053,0,.139,.147,.131)
 egg(head,pale,.124,.018,0,.123,.069,.084)
 egg(head,dark,.214,.049,0,.04,.029,.049)
 egg(head,dark,.142,-.028,0,.074,.028,.064)
 egg(head,0xf87978,.183,-.062,0,.048,.043,.035,'base',[0,0,.3])
 egg(head,pale,.116,.105,0,.033,.074,.024,'base',[0,0,.45])
 for(let side of both){
  let ear=folio(head,'base')
  ear.surface(18,13,(u,v)=>{
   let w=pow(max(.0001,1-v),.52),s=TAU*u,d=.063*w*(1+.27*sin(3.71*v))
   return [-.027-.126*v+.024*cos(s)*w-.035*sin(v*PI),.078+.14*v-.095*v*v+d*sin(s),side*(.079+.067*v+.037*cos(s)*w+.031*sin(PI*v)),cos(s)>.28?0x7b3e23:0xad582b]
  });ear.finish()
  egg(head,0xe59a55,.094,.118,.078*side,.028,.012,.015,'base',[side*.26,0,.26])
  egg(head,0x1b1112,.233,.055,.029*side,.017,.008,.009)
  for(let n=0;n<3;n++)egg(head,0x9a6e44,.155+.011*n,.021+.009*(n%2),(.082-.005*n)*side,.003,.003,.003)
  egg(head,dark,.114,.079,.081*side,.024,.027,.02)
  egg(head,0xfefaff,.127,.095,.089*side,.008,.008,.008)
  for(let end of both){
   let leg=group(trunk,end*.191,-.018,side*.089),paw=group(leg,0,-.145,0)
   egg(leg,end<0?0xb9632a:tan,0,-.061,0,end<0?.079:.051,.121,.046)
   egg(paw,tan,-.005,-.055,0,.036,.088,.033)
   egg(paw,pale,.017,-.131,0,.057,.031,.043)
   for(let d of [-1,0,1])egg(paw,0xffeccb,.051,-.132,.018*d,.028,.022,.014)
   legs.push({leg,paw,end,side})
  }
 }
 let tip=group(tail,-.141,.052,0)
 egg(tail,tan,-.073,.027,0,.12,.047,.044,'base',[0,0,-.33])
 egg(tip,pale,-.061,.043,0,.104,.042,.038,'base',[0,0,-.62])
 animate(dog,t=>{
  let u=mod(t-142.54,22),hop=u>11?u-11:u,k=u>11?-1:1,v=cl((hop-.055)/.68),fly=4*v*(1-v)
  let x=hop<.055?-1.59:hop<.735?mix(-1.59,1.59,v):1.59
  let crouch=.061*exp(-sq((hop-.79)/.094))+.043*exp(-sq((hop-10.87)/.097))
  let roll=arrival(t,k),yaw=PI*ss(6.45,7.04,hop)
  dog.position.set(k*x,.506+.55*fly-crouch+roll*.11+.015*sin(t*2.34)-.014*cos(t*2.26),3.47+sway(t))
  dog.rotation.y=(k<0?PI:0)+yaw
  trunk.rotation.z=(.35-.77*v)*sqrt(fly)-crouch*.6
  head.rotation.y=.14*sin(t*2.8)-.35
  head.rotation.z=.07*sin(t*2.32)+.19*sin(v*PI)
  for(let {leg,paw,end,side} of legs){
   leg.rotation.z=(end*1.11+side*.135)*fly+.013*sin(t*2.87)
   paw.rotation.z=-end*fly*.45+.085*cos(t*3)
  }
  tail.rotation.y=.53*sin(13*t)
  tip.rotation.z=.18*sin(8*t);tail.rotation.z=.23+.2*fly
 },120)
}
function sway(t){return 6.31*sin((t-142.95)*.102)}
function arrival(t,k){let u=mod(t-143.275-(k<0?11:0),22);return .079*sin(10.93*u)*exp(-u*1.73)}
function channel(p){
 let q=local(p,0,0,canal,536)
 for(let k of both){
  let g=group(q,k*2.26,0,0)
  trajinera(g,k>0?0xc61739:0x1657ac,k>0?0xffc715:0xffac14,k>0?0x02765d:0xd02b29)
  for(let s of both)for(let z of [-1.67,.15,1.79])passenger(g,s,z,pick(wear),r(.92,1.02))
  pole(g,k)
  animate(g,t=>{
   let v=arrival(t,k)
   g.position.z=sway(t)
   g.position.y=.015*sin(t*2.34)-v*.42
   g.rotation.z=.012*cos(t*2.12+k)+k*v
   g.rotation.x=.004*cos(t*2.26)-v*.31
  })
  let rip=group(q,k*.996,0,3.41)
  for(let j=0;j<4;j++){
   let ring=group(rip),hiss=folio(ring,'foam')
   // Rough, broken wavefronts. The windward side shows a little more froth.
   hiss.surface(112,2,(u,v)=>{
    let a=u*TAU,w=.003+.009*sq(cos(7*a+j))+.007*sq(sin(a*11-2*j))
    let radius=1+w*(v-.5)+.023*cos(6*a+j)+.011*sin(15*a)
    let ripple=.005+.006*cos(5*a+3*j)+.003*sin(13*a-j)+.002*sin(19*a)+.002*sin(v*PI)
    return [radius*cos(a),ripple,radius*sin(a),v===.5?0xb9ded6:v<.5?0x699c9c:0x467a77]
   });hiss.finish()
   animate(ring,t=>{
    let dt=mod(t-143.28-j*.117-(k<0?11:0),22)
    ring.visible=dt<2.26
    ring.position.y=.0006+.002*sin(dt*8.76)-.009*ss(1.3,2.25,dt)
    ring.scale.set(.106+dt*1.23,ss(2.26,1.32,dt)+.001,.106+dt*1.19)
    ring.position.z=.22-.24*dt
   })
  }
  for(let j=0;j<19;j++){
   let m=group(q),x=k*r(.173,1.24),z=r(4.9,7.72),s=r(.054,.12)
   ell(m,pick([0x789326,0x6d962b,0x506f35]),0,0,0,s,.011,s*.78,leaf)
   for(let j0=-1;j0<=1;j0++)rod(m,0x9eac4a,[-s*.72,.011,0],[s*.76,.011,j0*s*.43],.002)
   if(j%4===0)flower(m,.018,.034,.019,0xb274db,.041)
   animate(m,t=>{
    let cycle=mod(t-143.28,22),d=Math.hypot(x-(cycle<11?.98:-.98),z-3.63)
    let u=mod(cycle,11)-d*.8,v=sin(17*u)*exp(-sq((u-.35)*2.6))
    m.position.set(x+.081*sin(.83*t+s*81),.029+.012*sin(t*4+x*13)+.041*v,z+.13*sin(t*.53+x*2.31)+.046*v)
    m.rotation.x=.196*sin(2.28*t+x)+.44*v
   },75)
  }
 }
 dog(q)
 for(let k of both)for(let j=-2;j<=3;j++){
  let x=k*(j%2===0?6.96:8.38),z=j*16.1+1
  if(j===0)continue
  let g=ag(q,x,0,z,k<0?-.026:PI+.054)
  trajinera(g,pick(dye),sunflower,pick([turq,rosa,chilli,verde]),false)
  person(g,.46,.48,-3.37,1,pick(wear),pick(skin))
  rod(g,0x6d472b,[1.42,-1.44,-4.93],[.34,3,-2.96],.044,wood)
  animate(g,t=>{g.position.z=z+5.4*sin(.09*t+.31*j+k);g.position.y=.039*sin(t*1.74+j);g.rotation.z=.024*sin(1.6*t+k+j)})
 }
}
function papel(p,x,y,z,width,n,fall,rich=false){
 let line=group(p,x,y,z),F=folio(line,cloth),w=width/n
 const at=(u,v,depth=0)=>[width*(u-.5),-fall*sin(u*PI)-v,depth+v*.13*sin(32*u+4)]
 path(line,0x704737,seq(n+1,i=>at(i/n,0)),.009)
 for(let l=0;l<n;l++){
  let c=pick([0xf2b526,0xed2755,0xca362c,0x128877,0x377bad,0xbe4985,0xec6a27]),h=w*.694
  let f=(u,v)=>at((l+.04+.92*u)/n,v*h)
  let N=rich?34:20,M=rich?24:14
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){
   let A=(i+.5)/N,B=(j+.5)/M,x=(A-.5)*1.5,y=B-.48,D=Math.hypot(x,y),theta=atan2(y,x)
   if(B>.92+.065*cos(10*PI*A))continue
   let carved=D<.089||abs(D-.254)<.079&&cos(8*theta)>.02||abs(D-.389)<.038&&cos(12*theta)>.15
   let side=abs(x)>.5&&abs(abs(x)-.582)+.49*abs(y%(.25))<.112
   if(j>0&&j<M-2&&(carved||side||j==M-3&&i%3===0))continue
   F.panel(f(i/N,j/M),f((i+1)/N,j/M),f((i+1)/N,(j+1)/M),f(i/N,(j+1)/M),c)
  }
 }
 F.finish()
 animate(line,t=>{line.rotation.x=.135*sin(2.4*t+z)+.093*sin(4.03*t-z)},120)
}
function pot(g,x,y,z,s,c,decorated=false){
 let F=folio(g,tile)
 let shell=[[0,.65],[.08,.76],[.27,.94],[.64,1],[1.05,.91],[1.29,.59],[1.43,.47],[1.52,.51],[1.61,.55],[1.66,.51],[1.64,.423],[1.13,.4],[.58,.31]]
 for(let j=1;j<shell.length;j++){
  let [a,b]=shell[j-1],[d,e]=shell[j]
  F.surface(20,1,(u,v)=>[x+s*mix(b,e,v)*cos(TAU*u),y+s*mix(a,d,v),z+s*mix(b,e,v)*sin(TAU*u)],j===8?0x693723:j>10?tint(c,.25):c)
 }
 F.finish()
 if(decorated){
  for(let l=0;l<20;l++){
   let t=l*TAU/20
   ell(g,l%2?cream:turq,x+s*cos(t),y+s*.74,z+s*sin(t),s*.087,s*.132,s*.086,tile)
  }
  for(let h of [.43,.973])ring(g,marfil,x,y+h*s,z,.974*s,.021*s,tile)
 }
}
function market(p){
 const m=group(p,mx,level,sz0),g=local(m,0,0,0,175),F=folio(g,tile),foliage=folio(g,leaf)
 let walls=[0xe8be78,0xa34734,0xdd8b3c,0x3e99a3,0xede3bf,0xa43c49,0xd5a981,0x417671]
 box(m,0x73655d,0,-.062,-26,18,.121,136,'asphalt')
 for(let i=-9;i<9;i++)for(let j=-31;j<31;j++){
  let c=tint(pick([0x948982,0x979187,0x7e7875]),r(.86,1.12))
  F.panel([i,.003,j],[i+.991,.003,j],[i+.991,.003,j+.989],[i,.003,j+.989],c)
 }
 for(let k of both){
  for(let j=-9;j<=3;j++){
   let u=k*7.4,z=j*9.78,H=7.92+3.25*floor(r(0,2.5)),c=walls[mod(j*3+k,8)]
   if(j===0&&k<0||j===0&&k>0)continue
   box(m,c,k*15.06,H*.5,z,15.21,H,9.65)
   for(let b of [3.89,H-.41,H])box(m,0xf3dcc1,k*14.78,b,z,15.64,.28,9.8,mar)
   box(m,0x713f36,k*7.45,.44,z,.24,.88,9.69,mar)
   for(let i=-1;i<=1;i++){
    let v=z+i*2.92
    for(let h=2;h<H-1;h+=3.33){
     let U=k*7.42,w=h<3?2.16:1.28
     box(g,0x282b2c,U,h,v,.13,2.58,w)
     box(g,pick([0x324548,0x384045,0x69533d,0x2f3e45]),U-k*.092,h,v,.062,2.32,w-.23,iron)
     for(let dir of both){
      box(g,0xf2dcba,U-.153*k,h,v+dir*(w/2+.11),.31,2.79,.216,mar)
      box(g,0xd6b599,U-.206*k,h+dir*1.32,v,.41,.19,w+.64,mar)
     }
     for(let f=-1;f<2;f++)box(g,black,U-k*.134,h,v+f*.37,.08,2.41,.053)
     if(h>3){
      box(g,0x684949,U-k*.39,h-1.18,v,.71,.17,w+.65)
      box(g,frame,U-k*.65,h-.34,v,.086,.047,w+.48,iron)
      for(let j0=0;j0<=9;j0++)box(g,0x352c2a,U-.66*k,h-.74,v-.88+j0*.194,.034,.84,.035,iron)
      if(rand()<.32){
       box(g,barro,U-.6*k,h-.77,v,.22,.32,1)
       for(let j0=0;j0<6;j0++)rock(g,pick([0x4a7026,0xb72b50,0x6b973b]),U-.81*k,h-.54,v+r(-.48,.48),.19,.28,.176,leaf)
      }
     }
    }
   }
   box(m,c,k*15,H+1.15,z,5.21,2.33,4.76,town)
   cyl(m,black,k*12.24,H+1.04,z+2,.88,1.95,.88)
   cyl(m,black,k*12.24,H+2,z+2,.68,.22,.68)
   if(j%2===0){
    lamp(g,6.28*k,.04,z,4.23)
    tree(g,5.97*k,.01,z+2.31,r(6.54,9.4),j%4===0,true,foliage)
   }
  }
  for(let i=0;i<4;i++){
   let X=k*(6.81+i*.085)
   path(g,frame,seq(63,j=>[X,6.3+i*.18-.58*abs(sin(j*PI/10)),j*1.88-79]),.024)
  }
 }
 for(let j=-5;j<=3;j++){
  papel(g,0,5.08+.43*cos(j*3),j*8.07+1.5,14.71,18,1.17+.34*cos(j*2.5),j>-2&&j<=2)
  for(let i=-9;i<=9;i++){
   let y=5.02+.43*cos(j*3)-(1.17+.34*cos(j*2.5))*cos(PI*i/18)
   ell(g,0xffdda1,i*.817,y,j*8.07+1.48,.046,.084,.046,lit)
  }
 }
 // Tianguis with tiled trays, slat crates and a low avenue of red canvas
 for(let k of both)for(let j=-16;j<=6;j++){
  let x=k*3.9,z=j*4.27+1.09,c=pick([0xcc2b2c,0xe13038,0xd6283c,0xb32238,0xe49522,0x157a7f])
  if(j===0&&k<0||j===-4&&k<0)continue
  for(let h of both){
   box(m,c,x+.81*h,2.61,z,1.84,.072,4.12,cloth,[0,0,-h*.31])
   box(g,c,x+1.674*h,2.26,z,.057,.31,4.17,cloth)
   box(g,cream,x+1.685*h,2.15,z,.069,.044,4.16,cloth)
   for(let z0 of both)rod(g,steel,[x+1.46*h,.005,z+z0*1.94],[x+1.46*h,2.49,z+z0*1.94],.033,iron)
  }
  for(let Z of both){
   path(g,frame,[[x-1.46,2.4,z+Z*1.94],[x,2.88,z+Z*1.94],[x+1.46,2.4,z+Z*1.94]],.035,iron)
   box(g,0xffd784,x,2.45,z+.91*Z,.06,.069,.87,lit)
   rod(g,frame,[x,2.5,z+.91*Z],[x,2.87,z+.91*Z],.014)
  }
  let X=x-.72*k,kind=mod(j*3+k,5)
  box(m,pick([0xc86441,0xc09770,0xa4624e]),X,.52,z,1.18,.86,3.87,wood)
  box(g,pick([0x27685a,cream,0x9c303e,0x682949]),X-.55*k,.61,z,.15,.81,3.79,cloth)
  for(let t=0;t<16;t++)box(g,0xeba35b,X-.646*k,.253,z+t*.24-1.8,.031,.066,.216,cloth)
  for(let v=0;v<4;v++){
   let z0=z+v*.9-1.35,C=pick([chilli,0xe2921c,0x659224,0x982447,0x5b9238,0xfbd14e])
   if(j===3&&k<0)C=[0xf59810,0xf0511a,0x55972f,0xd83519][v]
   box(g,0xab7149,X,1.028,z0,1.05,.15,.85,wood)
   for(let h of both)box(g,0xdfa86c,X+.53*h,1.145,z0,.048,.158,.89,wood)
   if(abs(j)>6)continue
   if(kind===1||j===3&&k===1){
    cyl(g,0x7c4c39,X,1.26,z0,.29,.49,.29,wood)
    for(let l=0;l<24;l++){
     let u=r(-.34,.34),w=r(-.32,.32),y=r(1.49,1.9)
     rod(g,0x43612d,[X,1.29,z0],[X+u,y,z0+w],.014,leaf)
     flower(g,X+u,y,z0+w,v%2?pick([0xff8e16,0xfbd134]):pick([0xce214b,0xf6939d]),.108)
    }
   }else if(kind===3){
    for(let l=0;l<16;l++){
     let h=l%2,X0=X+(h-.5)*.43,Z=z0+(floor(l/2)%2-.5)*.396
     cyl(g,l%4===0?marfil:0xbc6534,X0,1.171+floor(l/4)*.077,Z,.174,.082,.174,tile)
     cyl(g,0x683e36,X0,1.204+floor(l/4)*.077,Z,.14,.031,.14,tile)
    }
   }else for(let l=0;l<57;l++){
    let xx=r(-.42,.42),zz=r(-.34,.34),h=1.18+.18*(1-abs(xx)-abs(zz))+r(-.077,.077)
    ell(g,tint(C,r(.79,1.24)),X+xx,h,z0+zz,.078,kind===4?.055:.082,kind===4?.15:.075,leaf,[0,r(-.61,.91),.4])
   }
  }
  person(g,x+.43*k,.014,z+r(-.7,.71),r(.91,1.03),pick(wear),pick(skin),-k*1.57)
  for(let i=0;i<4;i++){
   let X0=r(1.19,2.12)*k,Z0=z+(i-1.5)*.973+r(-.106,.106)
   if(abs(Z0-11.6)<.98&&k<0||abs(Z0-15)<3.15||abs(Z0-10)<1.22&&k<0)continue
   person(g,X0,.014,Z0,r(.78,1.07),pick(wear),pick(skin),k*1.47+r(-1.28,1.19))
  }
 }
 for(let i=0;i<4;i++){
  let who=figure(g,0,0,0,{shirt:wear[i*3+1],skin:skin[i],hairStyle:i===2?'bun':'part',scale:i===1?.78:.95})
  animate(who.root,t=>{
   let a=t*.069+i*1.57-9.69
   who.root.position.set(.78*sin(a),.005,-8+18*cos(a));who.root.rotation.y=atan2(.78*cos(a),-18*sin(a))
   who.walk((t-143)*1.18+i*5)
  },90)
 }
 for(let j=0;j<412;j++){
  let x=r(-6.49,6.49),z=r(-17,21)
  if(abs(x)<1.4&&rand()>.23)continue
  ell(g,pick([0xd3ad5a,0x746027,0xb088b6,0xa8572c]),x,.009,z,.042,.009,.024,leaf,[0,r(0,6.28),0])
 }
 F.finish();foliage.finish()
 shop(m);ofrenda(m);vendors(g)
}
function shop(m){
 let a=ag(m,-10,0,0,PI/2),g=local(a,0,0,0,76),F=folio(g,tile)
 const glaze=0x16478e,brick0=0xb55f40,pan=0x363638,wash=0xd99142
 box(a,0xe8a241,0,5.89,-3.1,9.6,4.97,11.4)
 box(a,marfil,0,3.45,-2,9.6,.27,9.1)
 box(a,0xde9c42,0,1.76,-3.19,9.51,3.5,.35)
 box(a,0xaa5533,0,.003,-.16,9.64,.038,6.04,tile)
 for(let k of both){
  box(a,wash,k*3.72,1.78,-.34,2.13,3.52,5.42)
  box(a,0x19384a,k*2.35,5.52,2.63,2.1,2.82,.13)
  for(let v of both)box(a,cream,k*2.35+1.11*v,5.52,2.64,.18,3.04,.29)
  box(a,cream,k*2.35,4.13,2.72,2.55,.25,.45)
  box(a,lapis,k*2.67,.91,-.25,.08,1.84,5.54,tile)
  box(a,verde,k*2.47,1.68,2.49,.3,3.32,.36,wood)
 }
 for(let i=-4;i<=4;i++)box(g,0x70412b,i*.65,3.258,-.27,.16,.163,5.47,wood)
 for(let i=-6;i<6;i++)for(let j=0;j<12;j++){
  let x=i*.451,z=j*.471-3
  F.panel([x,.026,z],[x+.444,.026,z],[x+.444,.026,z+.464],[x,.026,z+.464],tint(pick([0xc4714a,0xd48b62,0xba6045]),r(.78,1.06)))
 }
 // Talavera petals and four-leaf corner marks in glazed tiles around three sides
 function tiles(X,Y,Z,n,m,angle,s){
  let P=(u,v,l)=>[X+u*cos(angle)+l*sin(angle),Y+v,Z-u*sin(angle)+l*cos(angle)]
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
   let u=s*(i+.5),v=s*(j+.5),pt=(x,y,z)=>P(u+x*s,v+y*s,z)
   F.panel(pt(-.488,-.488,0),pt(.488,-.488,0),pt(.488,.488,0),pt(-.488,.488,0),j%4===3?0x345385:marfil)
   for(let k=0;k<4;k++){
    let a=k*PI*.5,x=cos(a),y=sin(a)
    F.panel(pt(0,0,.003),pt(.21*x-.104*y,.21*y+.104*x,.003),pt(.458*x,.458*y,.003),pt(.21*x+.104*y,.21*y-.104*x,.003),j%4===3?cream:glaze)
    F.tri(pt(.48*x-.48*y,.48*y+.48*x,.004),pt(.32*x-.48*y,.32*y+.48*x,.004),pt(.48*x-.32*y,.48*y+.32*x,.004),j%4===3?gold:verde)
   }
   F.panel(pt(0,-.13,.006),pt(-.13,0,.006),pt(0,.13,.006),pt(.13,0,.006),ochre)
  }
 }
 tiles(-2.592,0,2.42,24,9,PI/2,.209)
 tiles(-2.6,.04,-2.982,24,8,0,.213)
 tiles(2.59,0,-2.91,24,8,-PI/2,.212)
 for(let y of [1.79,2.29,2.83]){
  box(g,0x663920,-2.35,y,-.15,.51,.074,4.77,wood)
  for(let n=0;n<10;n++){
   let z=-2.27+n*.459,c=pick([0xcc6b37,0xa14f2b,0xf3d2a2,0xae4224,0x93442c,0x325a8d]),s=r(.104,.21)
   if(n%3===0)pot(g,-2.34,y+.038,z,s,c,n===3)
   else{
    cyl(g,c,-2.34,y+.038+s*.72,z,s,s*1.44,s,tile)
    cyl(g,0x572c20,-2.34,y+.041+s*1.44,z,s*.87,.009,s*.87,tile)
    ring(g,cream,-2.34,y+.04+s*1.17,z,s,.009)
   }
  }
 }
 for(let j of [-1,1]){
  let X=1.83*j,Z=.13+j*.88
  rod(g,black,[X,3.38,Z],[X,2.56,Z],.013,iron)
  cone(g,barro,X,2.49,Z,.225,.19,.225,tile)
  egg(g,0xffd8a3,X,2.38,Z,.092,.095,.092,lit)
 }
 // Woven basket, warm griddle and masa counter
 box(g,0x204178,-.19,.466,.028,.97,.92,2.73,tile)
 tiles(.304,.054,1.37,14,4,PI/2,.19)
 box(g,marfil,-.19,.945,.028,1.1,.088,2.81,mar)
 box(g,0x386f7b,-1.17,.48,1.78,2.91,.96,.81)
 box(g,cream,-1.19,.976,1.78,2.87,.07,.86,mar)
 for(let n=0;n<2;n++)pot(g,-1.21+n*.53,1.027,1.84,.193,pick([barro,lapis]),true)
 for(let i=0;i<9;i++)egg(g,0xe5d096,.143+(i%2)*.09,1.033,-1.12+.115*floor(i/2),.051,.046,.054)
 let panX=-.21,panZ=.85
 cyl(g,0x552e25,panX,1.014,panZ,.41,.085,.41,iron)
 ring(g,0xf67620,panX,1.08,panZ,.33,.016,lit)
 cyl(g,pan,panX,1.127,panZ,.445,.056,.445,iron)
 ring(g,0x5d5c58,panX,1.153,panZ,.438,.013,iron)
 function tortilla(x,y,z,s=.104){
  cyl(g,0xe9c47f,x,y,z,s,.008,s)
  ring(g,0xcf9e62,x,y+.003,z,s-.005,.002)
  for(let n=0;n<31;n++){
   let a=n*2.4,t=r(.11,.86)*s
   ell(g,pick([0x915522,0xcb8d42,0xd9ab61]),x+t*cos(a),y+.0047,z+t*sin(a),r(.001,.008),.0012,r(.002,.006))
  }
 }
 for(let j=0;j<5;j++)tortilla(panX+.244*cos(j*1.257),1.162,panZ+.244*sin(j*1.257),.113)
 // The press hinge leaves the flattened disk in view when the lever comes back up
 let press=group(g,-.181,.992,-.68),arm=group(press,-.218,.073,0),lever=group(press,.259,.089,0),masa=group(press,0,.057,0)
 cyl(press,0x343438,0,.031,0,.215,.06,.215,iron)
 cyl(press,0xa59e91,0,.061,0,.187,.007,.187,iron)
 cyl(arm,0x3d413f,.218,.03,0,.21,.036,.21,iron)
 ring(arm,0x747875,.218,.047,0,.197,.009,iron)
 for(let i of [-1,0,1])box(arm,pan,.2,.067,i*.06,.329,.033,.029,iron)
 cyl(arm,0x9a9089,.218,.012,0,.183,.013,.183,iron)
 for(let k of both){
  box(press,pan,.245*k,.079,0,.074,.121,.087,iron)
  rod(press,0x909089,[.239*k,.093,-.068],[.239*k,.093,.068],.018,iron,'c')
 }
 box(lever,0x25433f,-.287,.021,0,.574,.049,.044,iron)
 rod(lever,barro,[-.48,.02,0],[-.735,.02,0],.046,wood,'c')
 egg(masa,0xefd198,0,.04,0,.053,.044,.053)
 animate(press,t=>{
  let u=cl((t-operatedAt[id])/1.92),stroke=ss(0,.35,u)-ss(.58,1,u),flat=operated[id]?ss(.21,.39,u):1-ss(.02,.34,u)
  arm.rotation.z=1.493*(1-stroke)
  lever.rotation.z=-1.14+1.07*stroke
  masa.scale.set(1+flat*1.68,1-flat*.84,1+flat*1.68)
  masa.position.y=.065
 },90)
 // Artisan and steam. Pull a woven cloth over the last tortillas as the warm air changes direction
 let w=figure(g,-.933,.025,-.049,{scale:.96,yaw:PI*.5,hairStyle:'bun',hair:0x301e20,skin:0xb4744c,shirt:marfil,pants:0x392b34})
 box(w.root,0x225c64,0,1.153,.151,.33,.551,.031,cloth)
 for(let h of both)rod(w.root,0x225c64,[.092*h,1.389,.164],[h*.12,1.492,-.036],.019,cloth)
 for(let l=0;l<9;l++)ell(w.root,l%2?ochre:chilli,.042*(l-4),1.347-.034*cos(l*1.57),.171,.018,.025,.011,cloth)
 const X=-.4,Z=.049
 cyl(g,0x935627,X,1.061,Z,.208,.146,.208,wood)
 for(let j=0;j<13;j++)ring(g,j%2?0xa66f35:0xd79d5a,X,1.004+j*.011,Z,.211,.007,wood)
 for(let j=0;j<14;j++)tortilla(X+r(-.006,.006),1.137+j*.008,Z,.142)
 let napkin=grid(g,33,21,(u,v)=>[X+.52*(u-.5),1.28,Z+.53*(v-.5),u<.08||u>.91||v>.92||v<.063?0xa62834:(floor(37*u)%6===0?0x327680:0xe7dbb7)],cream,cloth)
 let v=napkin.geometry.attributes.position
 animate(w.root,t=>{
  let dt=mod(t-142.58,11),fold=ss(0,1.09,dt)-ss(7.34,8.9,dt),move=sin(fold*PI)
  for(let j=0;j<v.count;j++){
   let a=(j%34)/33,b=floor(j/34)/21,xx=X+(a-.5)*.52-.41*(1-fold)*a,zz=Z+(b-.5)*.52
   let dr=Math.hypot(xx-X,zz-Z)
   v.setXYZ(j,xx,1.268-.178*ss(.126,.296,dr)+.016*cos(a*28+b*13)+a*(.27*(1-fold)+.19*move)+.08*move*sin(a*PI),zz+.018*sin(PI*a))
  }
  v.needsUpdate=true;napkin.geometry.computeVertexNormals()
  w.head.rotation.x=.29+.13*move;w.head.rotation.y=.21*cos(t*.8)
  for(let h of both){
   let reach=.38+.25*fold
   w.arm(h,[.367*h-.091,1.134+.133*(1-fold),.196+.083*fold],[h*.264-.102,1.212+.163*(1-fold)+.186*move,reach],h*.63,.68)
  }
 },90)
 for(let j=0;j<12;j++){
  let p0=group(g)
  grid(p0,4,16,(u,v)=>[(u-.5)*.017*pow(max(0,sin(PI*v)),.64)+.025*sin(v*6+j),.23*(v-.5),.011*cos(v*9+j)+.011*(u-.5)],0xf4daba,mist)
  animate(p0,t=>{let a=mod(.64*t+j*.11,1);p0.position.set(panX+.26*cos(j)+a*a*.27,1.197+.61*a,panZ+.23*sin(j*8));p0.scale.setScalar(.001+1.072*sin(a*PI));p0.rotation.z=.09+.25*cos(t*2.91+j)},35)
 }
 for(let i=0;i<4;i++){
  let X=1.91,z=-2+i*1.14
  cyl(g,0x995029,X,.544,z,.286,.061,.286,wood)
  for(let t of both)for(let k of both)rod(g,0x68371e,[X+t*.11,.54,z+.11*k],[X+t*.19,.019,z+.19*k],.031,wood)
 }
 for(let d=0;d<6;d++){
  let X=-2.25+d*.23
  rod(g,0xae8f55,[X,2.32,2.04],[X,3.29,2.04],.008)
  for(let l=0;l<23;l++){
   let a=l*2.413
   ell(g,pick([0xaa261a,0x91241c,0x711814]),X+.053*sin(a),2.256+l*.026,2.04+.053*cos(a),.034,.106,.028,'base',[.76*cos(a),0,.61*sin(a)])
  }
 }
 F.finish()
}
function ofrenda(m){
 const a=group(m,13,0,0),g=local(a,0,0,0,75),F=folio(g,tile)
 // Open-air tiled courtyard entered from the market by a blue zaguan
 box(a,0xd47132,0,3.7,-4.61,11.05,7.61,.52)
 box(a,0xb84d35,6.04,3.7,0,1.78,7.51,9.36)
 box(a,0xda9043,0,3.7,4.54,11.01,7.68,.61)
 box(a,0xe49537,-5.31,5.37,0,.54,4.49,9.54)
 for(let k of both){
  box(a,0xe5ac55,-5.33,1.54,k*3.07,.56,3.22,3.4)
  box(a,lapis,-5.61,1.66,k*1.48,.21,3.33,.28)
  box(a,verde,k*3.04,1.47,-4.24,1.85,2.94,.17,wood)
  box(a,marfil,k*3.04,3.01,-4.09,2.26,.22,.39,mar)
  for(let i=0;i<5;i++)box(g,0x15554c,k*3.04+.356*(i-2),1.45,-4.13,.27,2.75,.08,wood)
  box(a,0xb04a33,0,3.4,3.97*k,11.4,.24,2.29,tile,[-.2*k,0,0])
  for(let i=-6;i<=6;i++){
   box(a,0x66351c,i*.78,3.31,3.63*k,.125,.18,1.46,wood,[-.2*k,0,0])
   if(i%3===0)cyl(a,0x2a5973,i*.78,1.61,3.14*k,.141,3.22,.141,wood)
  }
 }
 box(a,0x724436,0,-.016,0,10.44,.057,9.36,tile)
 box(a,lapis,-5.62,3.18,0,.23,.22,3.21)
 for(let i=-10;i<10;i++)for(let j=-9;j<9;j++){
  let x=i*.495,z=j*.495
  F.panel([x,.021,z],[x+.483,.021,z],[x+.483,.021,z+.482],[x,.021,z+.482],pick([0xaf6035,0xb66542,0xc57748]))
  if(i%2===0&&j%2===0)F.panel([x-.091,.024,z],[x,.024,z-.091],[x+.091,.024,z],[x,.024,z+.091],marfil)
 }
 for(let i=0;i<4;i++)papel(g,.01,3.41,2.72-1.81*i,10.59,17,.64+.24*sin(i*2),true)
 for(let k of both)for(let j=0;j<5;j++){
  let x=4.37*k,z=j*1.42-2.96
  pot(g,x,.024,z,.296,j%2?lapis:barro)
  for(let l=0;l<21;l++){
   let a=l*2.406,u=r(.22,.61),v=r(.52,1.08)
   ell(g,pick([0x3e7133,0x244e36,0x478047]),x+u*.5*sin(a),.46+v*.32,z+u*.5*cos(a),.079,.513,.041,leaf,[.78*cos(a),a,-.66*sin(a)])
  }
 }
 const altar=group(g,0,0,-1.5)
 for(let j=0;j<3;j++){
  let y=.82+j*.255,z=-.432*j
  box(altar,0x69351c,0,y/2,z,2.56-.062*j,y,.46,wood)
  box(altar,0x8a2454,0,y-.08,z,2.62-.056*j,.172,.48,cloth)
  box(altar,0xeddebf,0,y+.012,z,2.67-.061*j,.031,.486,cloth)
  for(let i=-20;i<=20;i++){
   let x=i*.058
   for(let h of [-1,1])box(altar,h<0?0xef8435:0xf0c75c,x,y-.101,z+.253+.006*h,.017,.086,.012,cloth,[0,0,h*.71])
   for(let k=-1;k<=1;k++)path(altar,0xf2d2af,seq(4,j=>[x+.006*k-.002*j+.002*cos(j+k),y-.16-.016*j,z+.24+.004*j-.002*sin(2*j+k)]),.0018,cloth)
  }
 }
 // Sepia family photographs built from a miniature portrait in each bevelled frame
 function photo(q,w,h,j){
  box(q,0x44281d,0,h*.5,0,w,h,.029,wood)
  box(q,marfil,0,h*.5,.018,w-.042,h-.041,.012)
  box(q,j===0?0xa37f60:0x8c766a,0,h*.5,.029,w-.082,h-.074,.009)
  for(let k of both){
   box(q,0xc0803a,k*(w*.5-.017),h*.5,.024,.011,h-.02,.013,iron)
   box(q,0xc0803a,0,h*.5+k*(h*.5-.017),.024,w-.022,.01,.012,iron)
  }
  let headY=h*.618,v=j===1?0xb47244:0xe8bd89
  ell(q,0x50382c,0,headY,.034,w*.233,h*.201,.002)
  ell(q,v,0,headY-.015,.037,w*.162,h*.145,.002)
  ell(q,0x352619,-.018,headY+.047,.039,w*.154,h*.047,.002)
  ell(q,j===1?0xebcf9a:0x493329,0,h*.276,.036,w*.32,h*.164,.003)
  for(let k of both)ell(q,black,.024*k,headY,.041,.009,.004,.001)
  ell(q,0x994c39,0,headY-.049,.041,.019,.005,.001)
 }
 let lifted=group(altar)
 for(let i=-1;i<=1;i++){
  let q=i===1?lifted:group(altar,i*.482,1.361,-.927)
  q.rotation.x=-.1
  photo(q,i===0?.431:.337,i===0?.576:.437,i)
 }
 for(let k of both){
  for(let j=0;j<2;j++){
   let x=k*(1.09+.012*j),z=-.816+.683*j,y=j===0?1.362:.849
   pot(altar,x,y,z,.154,barro,true)
   for(let l=0;l<21;l++){
    let u=x+r(-.149,.149),v=z+r(-.19,.19),h=y+r(.33,.61)
    rod(altar,0x486a27,[x,y+.191,z],[u,h,v],.006,leaf)
    flower(altar,u,h,v,pick([0xf6930d,0xe95013,0xffb522]),.073,l<5)
   }
  }
  for(let j0=0;j0<3;j0++){
   let X=k*(.45+j0*.116),Z=-.399,Y=1.161
   ell(altar,0xeeb563,X,Y,Z,.091,.054,.081)
   for(let a=0;a<2;a++)ell(altar,0xc88c4a,X,Y+.034,Z,.084,.027,.017,'base',[0,a*1.57,0])
  }
 }
 let mother=figure(g,1.32,.025,-2.025,{yaw:-1.81,scale:.98,shirt:0xa72a52,skin:0xbc7b51,hairStyle:'bun',hair:0x2e2120,pants:0x31343d})
 let son=figure(g,-1.52,.025,-1.16,{yaw:1.97,scale:.76,shirt:0x358078,pants:0x303d54,skin:0xb37148,hairStyle:'crop'})
 let bloom=group(g)
 flower(bloom,0,0,0,sunflower,.073,true)
 animate(altar,t=>{
  let dt=mod(t-140,21),place=ss(1.36,3.49,dt)-ss(17.8,20.3,dt),adjust=sin(place*PI)
  lifted.position.set(.773-.106*place,1.296+.065*place+.072*adjust,-.302-.536*place)
  lifted.rotation.y=-.64+.48*place
  mother.head.rotation.y=.42;mother.head.rotation.x=.15
  for(let k of both){
   let dx=lifted.position.x+.105*k-1.32,dz=lifted.position.z+.525-.103*k
   mother.arm(k,[.264*k,1.205+.097*adjust,.266],[dx*cos(1.81)+dz*sin(1.81),lifted.position.y+.096,-dx*sin(1.81)+dz*cos(1.81)])
  }
  let put=ss(1.8,3.08,dt)-ss(18.65,19.91,dt)
  let P=[-.17,1.31-.111*put,.184+.335*put]
  son.arm(-1,[-.27,1.09,.152],P)
  son.head.rotation.x=.19+.17*put
  bloom.position.set(-1.52+.76*(P[0]*cos(1.97)+P[2]*sin(1.97)),.025+.76*P[1],-1.16+.76*(P[2]*cos(1.97)-P[0]*sin(1.97)))
 },81)
 // Warm wax has a high lip, translucent-looking pool, scorched wick and shelves of cooled drips
 function candle(x,y,z,h,R,hero){
  const c=group(altar,x,y,z),J=folio(c,'base'),honey=0xffd18a
  J.surface(hero?72:24,4,(u,v,i,j)=>{
   let R0=[.0001,.059,.075,.084,.085][j]
   return [R0*cos(u*TAU),[.013,.012,.014,.024,.002][j],R0*sin(u*TAU),[0x754432,0x855133,0x955c41,0xd89142,0x69311f][j]]
  })
  if(hero){egg(c,0xe57517,0,h-.02,0,.025,.0042,.027,tile);egg(c,0xffce69,0,h-.018,0,.025,.0016,.023,lit)}
  ring(c,0xebc472,0,.013,0,.071,.005,tile)
  const rim=a=>h+.004*sin(4*a)+.003*cos(9*a)-.012*sq(max(0,sin(a)))
  let shell=[[.83,.006,0xc48248],[.997,.012,0xeeb774],[1,.052,0xffce88],[1,h-.027,0xf5bd69],[.994,0,0xffd386],[.92,.001,0xffdda3],[.77,-.006,0xffbc54],[.72,h-.022,0xf4952e],[.01,h-.025,0xffbd5b]]
  for(let j=0;j<shell.length-1;j++)J.surface(hero?80:26,1,(u,v)=>{
   let a=TAU*u,i=j+v,[s,Y,c]=shell[i],w=R*s*(1+.014*sin(5*a))
   return [w*cos(a),i>=4&&i<=6?rim(a)+Y:Y,w*sin(a),c]
  })
  J.finish()
  for(let l=0;l<(hero?28:8);l++){
   let a=l*2.4,L=r(.009,h-.031),w=r(.0014,.0044)
   if(l%3===0)ell(c,honey,R*cos(a),h-L,R*sin(a),w*3.41,w*.96,w*3.34,'base',[0,-a,.17])
   if(hero){
    let drip=folio(c,"base")
    drip.surface(9,14,(u,v)=>{let s=(1.08+.19*cos(v*11+a)+.75*sq(1-v))*w*sin(PI*pow(v,.65))**.34,t=a+.047*sin(v*5.39+a),b=R+.39*s+s*cos(u*TAU),e=s*sin(u*TAU)
     return [b*cos(t)+e*sin(t),mix(h-L,rim(a)+.001,v),b*sin(t)-e*cos(t),v>.92?0xffdf99:0xffcb85]});drip.finish()
   }else path(c,honey,seq(7,i=>[(R+w*.29)*cos(a+.062*sin(i)),mix(h-L,rim(a)-.002,i/6),(R+w*.29)*sin(a+.062*sin(i))]),w)
   egg(c,0xffd89d,R*cos(a),h-L,R*sin(a),w*1.44,w*1.78,w*1.44)
  }
  path(c,0x342725,[[0,h-.029,0],[0,h-.004,.002],[.004,h+.005,.002]],.00143)
  let flame=group(c,0,h-.003,0)
  if(hero){egg(c,0xffcc71,0,h+.013,0,.022,.041,.02,mist);egg(c,0xffa127,0,h+.011,0,.031,.045,.031,mist)}
  for(let j=0;j<3;j++)grid(flame,18,19,(u,v)=>{
   let a=TAU*u,s=(.0106-j*.0023)*pow(max(.000001,sin(v*PI)),.65)*(1.42-v)
   return [.009*v*v+s*cos(a),v*(.054-.013*j),.005*j+s*sin(a),v<.106?0xe87026:[0xff9c25,0xffdf6e,0xfff5cc][j]]
  },gold,lit)
  animate(flame,t=>{flame.rotation.z=.167*sin(t*16+x)+.079*cos(23*t);flame.scale.y=.96+.056*sin(13*t+7*x)},23)
 }
 for(let k of both)for(let i=0;i<3;i++)candle((.327+.205*i)*k,.851,.046,.115+.083*i,.031,false)
 candle(-.052,.851,.074,.178,.041,true)
 for(let j=0;j<19;j++){
  let a=j*TAU/19
  ell(altar,0xffd08e,-.052+.042*cos(a),.867,.074+.039*sin(a),.012,.0044,.013)
 }
 for(let l=0;l<282;l++){
  let i=l%3,u=r(-1.18,1.17),v=.21-.43*i-r(0,.164),y=.856+.255*i
  ell(altar,pick([0xf8960e,0xe95d09,0xf6c334]),u,y,v,.014,.005,.008,cloth,[r(-.4,.4),r(0,3),.26])
 }
 // Individual marigold florets curl around the head beside the candle
 egg(altar,0xdb690b,.099,.893,.082,.042,.034,.042,cloth)
 let corolla=folio(altar,cloth)
 for(let j=0;j<271;j++){
  let a=2.39996*j,b=1.66*sqrt(j/271),L=r(.053,.064),c=pick([0xfb8510,0xffad19,0xffbb38,0xfa7210,0xffc63b])
  corolla.surface(5,6,(u,v)=>{
   let w=b+.197*v,t=a+.586*(u-.5)+.075*sin(5*v),d=(.034+(L-.034)*v+.003*cos(u*PI*4)*v)*sin(w)
   return [.099+d*cos(t),.89+(.034+v*.032)*cos(w)+.0036*cos(u*PI*4)*v,.082+d*sin(t),tint(c,.36+.74*v)]
  })
 }
 corolla.finish();F.finish()
}
function waterfront(p){
 let g=group(p,0,0,canal),q=local(g,0,0,-102,900),ramp=folio(q,'asphalt')
 // Stepped embarcadero. The spine of the market continues to a quay for flower and produce boats.
 for(let k of both){
  for(let n=0;n<10;n++)box(q,0xb4a99a,k*22,1.96-n*.176,-27.34+n*.41,26,.28,.53,mar)
  for(let i=0;i<13;i++){
   let x=(i*9.3+8)*k
   lamp(q,x,2.34,-35,4.09)
   if(i%3===1)tree(q,x,2.29,-37,r(6,8),i%2===0,true)
   if(i>3){
    let z=-40
    box(q,0x97674c,x,1.18,z+6,5.75,2.49,8.8,wood)
    for(let h of both)box(q,i%3===1?0xc74029:0xad6041,x+1.53*h,5.29,z+5,3.41,.112,8.94,tile,[0,0,-h*.32])
    for(let t of both)for(let h of both)cyl(q,0x6f3c23,x+2.58*t,3.61,z+5+h*3.66,.119,2.79,.119,wood)
   }
  }
 }
 for(let i=0;i<114;i++)person(q,r(-121,120),2.36,r(-56,-34),r(.79,1.06),pick(wear),pick(skin),r(0,TAU))
 for(let j=0;j<9;j++){
  let x=j*12-48
  car(q,x,-48,PI*.5,j===0||j===7)
 }
 for(let j=-30;j<=30;j++){
  let x=j*19,z=edge(x)-34
  let z2=edge(x+19)-34
  ramp.panel([x,2.35,z-4-canal+102],[x+19,2.35,z2-4-canal+102],[x+19,2.35,z2+4-canal+102],[x,2.35,z+4-canal+102],0x675f54)
  for(let i=0;i<2;i++){
   let u=x+9*i
   if(abs(u)<128)continue
   tree(g,u,2.27,edge(u)-22-canal,r(6,10),rand()<.37,false)
  }
 }
 ramp.finish()
 // Narrow plots and sheds along the edge of the causeway, around the park, into the suburbs.
 let C=[0xa55842,0xcd8662,0xc0a180,0x865f56,0xaaa592,0x9b6351,0x8b6452]
 for(let i=-16;i<=13;i++)for(let j=0;j<14;j++){
  let x=i*21,z=2692+j*24,a=(x-px)*cos(pa)-(z-pz)*sin(pa),b=(x-px)*sin(pa)+(z-pz)*cos(pa)
  if(z>edge(x)-49||x<-299||(x>101&&x<231&&z>2900)||x>235&&z<2910)continue
  if(abs(x-124)<26&&abs(z-2976)<28)continue
  if(a>-175&&a<107&&b>-183&&b<122||a>-119&&a<112&&b>119&&b<152&&abs(a)>37||abs(x)<52&&z>2942)continue
  if(rand()<.235){
   for(let t=0;t<5;t++)tree(g,x+r(-7,7),2.26,z-canal+r(-8,8),r(6,11),rand()<.25,false)
   continue
  }
  let h=r(6.6,16.71),w=r(14.74,20),d=r(17.81,21.91)
  box(g,pick(C),x,2.31+h*.5,z-canal,w,h,d,town)
  box(g,0xb4997f,x,2.5+h,z-canal,w+.52,.49,d+.57)
  box(g,pick(C),x-3.23,3.62+h,z-canal+3,4.71,2.41,4.62,town)
  cyl(g,0x382f2b,x+2.91,3.4+h,z-canal-2,.746,1.55,.746)
  for(let k of both)box(g,0xc9ad91,x,3.03+h,z-canal+k*d*.48,w,.8,.19)
 }
 for(let i=0;i<460;i++){
  let x=r(-879,876),z=r(2060,2664)
  if(height(x,z)<3.2||abs(x)>.38*z||height(x,z)>65.22)continue
  let h=r(4.4,12.3),w=r(8,19),d=r(9,18),y=height(x,z)
  box(g,pick(C),x,y+(h-3)*.5,z-canal,w,h+3,d,town)
  box(g,0xac8773,x,y+h,z-canal,w+.24,.37,d+.34)
 }
}
function latino(p){
 // Glazed setbacks and a trussed mast on the other side of the avenue
 let a=ag(p,124,2.32,2976,pa),q=local(a,0,82,0,610),g=group(q,0,-82,0)
 let steelBlue=0x355467,al=0x9aabab
 for(let i=0;i<44;i++){
  let t=i<7?0:i<13?1:i<36?2:i<39?3:i<42?4:5,w=[34,30,24,21,16,12][t],d=[33,27,23,18,15,10][t],y=i*3.15
  box(a,i%4===0?0x496878:steelBlue,0,y+1.56,0,w,3.18,d,iron)
  box(a,al,0,y+.27,0,w+.26,.56,d+.26,iron)
  for(let k of both){
   for(let l=1;l<=w*.48;l++)box(g,0xa8b0a8,-w/2+2*l,y+1.58,k*(d/2+.06),.086,3.16,.066,iron)
   for(let l=1;l<=d*.48;l++)box(g,0x93aaac,k*(w/2+.06),y+1.58,-d/2+2*l,.09,3.15,.13,iron)
   box(g,0xbcbbb1,w*.504*k,y+1.57,0,.073,.081,d)
  }
 }
 for(let y of [133,138.75,145,153,161,170,178.35]){
  let w=y<139?6.42:1.67
  cyl(a,0x93877b,0,y,0,w,.73,w,iron)
 }
 for(let j=0;j<17;j++)for(let k of both){
  let y=138+2.5*j,w=2.53*(1-j/18)
  for(let l of both){
   rod(a,0x82473a,[w*k,y,w*l],[w*k*.93,y+2.5,w*l*.93],.091,iron)
   rod(g,0xf2d9bb,[w*k,y,w*l],[-w*k*.93,y+2.5,w*l*.93],.068,iron)
  }
 }
 cyl(a,0xa78670,0,160,0,.29,42.66,.29,iron)
 ell(a,chilli,0,181.33,0,.13,.14,.13,lit)
}
function vendors(g){
 // Garland maker has hung bunches from a rail at the front of her stall.
 for(let z of [10.43,11.26,12.13,13.25,14.72,15.28]){
  let x=-2.35
  for(let i=0;i<9;i++){
   let u=i*.087
   flower(g,x+.046*cos(i*1.9+z),2.34-u,z+.082*sin(i+z),i<3?0xe85908:i<7?0xf9a817:0xe7551d,.082,i===8)
   if(i%2===0)ell(g,0x50742e,x+.065,2.34-u,z,.047,.109,.063,leaf,[0,0,.72])
  }
 }
 for(let i=0;i<3;i++){
  let x=-2.09,z=12.72+i*.65
  box(g,0x98603f,x,.205,z,.65,.39,.55,wood)
  for(let j=0;j<4;j++)box(g,0xc59457,x+.334,.049+j*.102,z,.02,.066,.53,wood)
  for(let j=0;j<32;j++)ell(g,pick([chilli,0xf2ac2b,0xe9c64a]),x+r(-.246,.241),r(.422,.496),z+r(-.24,.24),.068,.073,.074,leaf)
 }
 let shopper=figure(g,-1.36,.008,11.6,{yaw:-1.4,skin:0xbe8059,hairStyle:'long',pants:0x234357,shirt:0xd1643b,scale:.95})
 shopper.arm(-1,[-.268,1.102,.069],[-.156,1.196,.38])
 shopper.arm(1,[.258,1.105,.068],[.149,1.196,.375])
 let B=group(shopper.root,.015,.841,.389)
 cyl(B,0xa2622e,0,0,0,.261,.269,.261,wood)
 for(let j=0;j<13;j++)ring(B,j%2?0xce9053:0xf3cb8a,0,-.12+.021*j,0,.264,.011,wood)
 path(B,0x824527,seq(18,i=>[.257*cos(i*PI/17),.107+.264*sin(PI*i/17),0]),.019,wood)
 for(let j=0;j<14;j++)ell(B,pick([lime,chilli,sunflower]),r(-.135,.13),.141,r(-.139,.14),.071,.067,.071)
 shopper.head.rotation.x=.21
 for(let side of both)for(let z=8;z<19;z+=1.06){
  let x=2.47*side
  path(g,0xd2a64c,seq(7,j=>[x,2.15-.182*sin(PI*j/6),z+j*.178]),.013)
  for(let j=1;j<=3;j++)ell(g,0xffcd79,x,2.11-.182*sin(PI*j/4),z+.265*j,.038,.063,.038,lit)
 }
}
function paseo(a){
 // Shadow under each threshold and stepped voussoir bands. Soffits face into the arcade.
 let facade=folio(a,mar)
 for(let k of both){
  box(a,0x261d1a,3.48*k,4.66,27.62,3.43,8.9,.065)
  box(a,0x645043,3.48*k,8.91,28.21,3.43,.29,1.36,mar)
  for(let j=-2;j<=2;j++){
   box(a,0x90734e,3.48*k+j*.61,4.65,27.72,.084,8.23,.11,iron)
   for(let h=1;h<8;h++)box(a,0x503d2d,3.48*k+j*.61,1.21+h*.87,27.76,.61,.066,.083,iron)
  }
  for(let n=0;n<5;n++){
   let y=1.26+n*1.41,c=pick([0xfff5de,0xe6d6c0,0xe3d3c8])
   for(let x of [18.49,28.33,30.35])box(a,c,x*k,y,30.6,1.88,1.37,.17,mar)
  }
  for(let x of [20.12,26.33])for(let j=0;j<5;j++){
   let y=5.22+j*.57
   ell(a,marfil,x*k,y,30.83,.245,.4,.179,mar,[0,0,.31*k])
  }
  for(let j=0;j<23;j++){
   let x=(17.55+j*.518)*k
   box(a,0xe8d5c3,x,23.11,31.034,.236,.353,.439,mar)
   box(a,0xe8d5c3,x,9.68,31.013,.239,.202,.301,mar)
  }
  box(a,0xf4e7db,k*23.12,23.48,30.96,12.17,.34,.49,mar)
  for(let j=0;j<14;j++){
   let x=(9.7+j*.471)*k
   box(a,0xe7d8c2,x,25.19,28.93,.229,.346,.264,mar)
  }
  // Carved festoons below the first floor rail
  for(let j=0;j<4;j++){
   let P=u=>[8.86*cos(PI*(j+u)/8)*k,11.46-.39*sin(PI*u),27+6.12*sin(PI*(j+u)/8)]
   path(a,0xffeddd,seq(8,i=>P(i/7)),.099,mar)
   ell(a,marfil,...P(.5),.28,.19,.2,mar)
  }
  // A portrait painter and sitter, a family deciding where to walk next
  let x=k*2.66,z=k<0?67.72:79.96
  for(let j of both){
   rod(a,0x774729,[x+.481*j,.06,z],[x+.089*j,1.986,z-.279],.038,wood)
   rod(a,0x774729,[x+.392*j,1.326,z-.13],[x+.14*j,.02,z-.59],.038,wood)
  }
  box(a,0x592e1b,x,1.217,z,.95,1.06,.112,wood,[-.116,0,0])
  box(a,marfil,x,1.217,z+.064,.844,.946,.023,cloth,[-.116,0,0])
  ell(a,0xa76c44,x,1.335,z+.095,.15,.215,.031,cloth)
  ell(a,0x324b4e,x,1.003,z+.12,.29,.174,.034,cloth)
  ell(a,0x4b3425,x,1.51,z+.09,.181,.091,.035)
  person(a,x+.49,.016,z+.62,.951,0xb05025,pick(skin),3.78,{pose:'point'})
  for(let i=0;i<4;i++){
   let b=i*1.237
   person(a,23.72*k+1.49*cos(b),.018,45.82+1.711*sin(b),i===2?.7:.97,pick(wear),pick(skin),-1.57-b,{pose:['talk','phone','wave','point'][i]})
  }
  for(let j=0;j<3;j++){
   let X=20.59*k,Z=60.55+12.16*j
   for(let s of both){
    box(a,frame,X,.245,Z+1.043*s,.43,.47,.094,iron)
    box(a,frame,X-.25*k,.621,Z+1.043*s,.071,.653,.072,iron)
   }
   for(let t=0;t<6;t++){
    box(a,0x925e39,X+(.161-.073*t)*k,.486,Z,.064,.051,2.431,wood)
    box(a,0x925e39,X-.26*k,.57+.066*t,Z,.049,.051,2.431,wood)
   }
  }
 }
 for(let n=0;n<5;n++){
  let u=group(a),speed=.96+n*.073
  for(let j=0;j<3;j++)person(u,.58*(j-1),0,.251*cos(j*3.14),j===1?.82:.961,pick(wear),pick(skin),0,{walk:speed,phase:r(0,1)})
  animate(u,t=>{
   let h=(t*speed+n*25.4)*.049
   u.position.set(1.27*sin(h),.017,67.2+25.5*cos(h))
   u.rotation.y=atan2(1.27*cos(h),-25.5*sin(h))
  },310)
 }
 for(let j=0;j<76;j++){
  let u=r(-6.53,6.53)
  facade.panel([u,0,28.3],[u+.12,0,28.3],[u+.12,.32,28.3],[u,.32,28.3],0x95806b)
 }
 facade.finish()
}
function understorey(g){
 let bed=folio(g,terrain),barkmesh=folio(g,wood),fronds=folio(g,leaf)
 bed.surface(77,77,(u,v,i,j)=>{let x=u*42-21,z=v*42-21,q=noise(x*.51,z*.64),y=.029+.146*q+.031*hash(i,j)
  return [x,y,z,tint(0x5e4c2e,.53+q*.51+hash(j,i+42)*.23)]})
 for(let i=0;i<1900;i++){
  let x=r(-17,17),z=r(-17,17)
  if(i%8===0)rock(g,pick([0x4e4434,0x67543d,0x503e2d]),x,.15,z,r(.2,.59),r(.08,.37),r(.21,.47),stone,[.13,r(0,PI),.18])
  for(let j=0;j<6;j++){
   let u=x+r(-.35,.38),v=z+r(-.31,.31),w=r(.03,.16)
   fronds.tri([u,.21,v],[u+r(-.14,.14),.218,v+w],[u+.067,.24,v+.073],pick([0x705936,0x978045,0x884e34,0x81613f]))
  }
 }
 for(let i=0;i<175;i++){
  let angle=i*2.4,d=r(1.75,14.6),x=d*cos(angle),z=d*sin(angle)
  for(let j=0;j<6;j++){
   let A=j*1.047+d,L=r(.19,.77),c=pick([0x335e2a,0x506f38,0x738c2d,0x455f28])
   let H=v=>.13+L*v*(1.93-1.44*v)
   for(let n=2;n<11;n++){
    let v=n*.09,X=x+L*v*cos(A),Z=z+L*v*sin(A)
    for(let e of both)fronds.tri([X,H(v),Z],[X+.091*L*cos(A),H(v+.09),Z+.091*L*sin(A)],[X+L*.26*cos(A+e*1),H(v)+.07,Z+L*.26*sin(A+e*1)],c)
   }
  }
 }
 for(let [x,z] of [[-1.29,.02],[2.22,-1.36],[.6,-4.72],[-4.56,-2.6]]){
  for(let n=0;n<560;n++){
   let a=n*2.39,Y=r(.01,6.8),u=x+.344*cos(a),v=z+.344*sin(a),l=r(.072,.39)
   let P=(k,h,d)=>[u+k*sin(a)+d*cos(a),Y+h,v-k*cos(a)+d*sin(a)]
   barkmesh.panel(P(-.035,-.046,0),P(-.047,l*.6,.014),P(.017,l,.025),P(.04,.091,.011),pick([0x603d25,0x805037,0x634333,0x7e6951,0x856c53,0x4f3728]))
  }
  for(let i=0;i<7;i++){
   let a=i*2.4,x0=x+r(.23,1.01)*cos(a),z0=z+r(.23,1.13)*sin(a)
   rock(g,0x52612e,x0,.15,z0,r(.18,.47),.136,.31,terrain)
  }
 }
 for(let i=0;i<60;i++){
  let x=r(-24,24),z=r(-26,-5),h=r(.46,2.23)
  for(let k=0;k<4;k++)rock(g,pick([0x344727,0x35532a,0x566933,0x524a32]),x+r(-1,1),h*r(.13,.91),z+r(-.71,.88),1.48,.89,1.14,terrain,[.37,i,.21])
 }
 bed.finish();barkmesh.finish();fronds.finish()
 // The sunlit face of each forewing has dark veins and two trails of ivory spots.
 for(let j=0;j<7;j++){
  let q=group(g),wings=[]
  let a=j*2.4
  egg(q,black,0,0,0,.003,.004,.022)
  for(let k of both){
   let f=group(q),mat=folio(f,'base')
   wings.push([f,k])
   let p=(u,v,h=0)=>{
    let angle=-1.01+2.51*u,L=(.041+.011*u+.014*sin(PI*u)-.011*exp(-sq((u-.43)*23)))*(1+.018*cos(58*u))
    return [k*(.001+v*L*cos(angle)),h+.005*v*v,-.009+v*L*sin(angle)]
   }
   for(let i=0;i<13;i++)for(let l=0;l<4;l++){
    let at=(u,v)=>p((i+u)/13,(l+v)/4)
    mat.panel(at(0,0),at(1,0),at(1,1),at(0,1),0x30201c)
    if(l<3)for(let signY of both)mat.panel(p((i+.078)/13,l*.25,.00024*signY),p((i+.92)/13,l*.25,.00024*signY),p((i+.92)/13,(l+1)*.25,.00024*signY),p((i+.078)/13,(l+1)*.25,.00024*signY),tint(pick([0xff8b0e,0xffab27,0xf57811]),1.36))
    if(l===3)for(let d of [.815,.92])ell(f,0xffecbd,...p((i+.5)/13,d,.00020),.00126,.00035,.00114)
   }
   mat.finish()
   rod(q,black,[0,0,.017],[k*.009,.007,.035],.00056)
  }
  animate(q,t=>{
   let u=mod(t-143.82-j*.21,18),v=ss(0,1.78,u)-ss(13,16.68,u)
   q.position.set(.75+.27*j+.28*sin(a+u*1.6)*v,2.54+.31*sin(a)-.073*cos(u*4.5)*v,1.85+.2*cos(u*2+a)*v-j*.29)
   q.rotation.set(-.92+.28*sin(u*2.73),a+.57*cos(u*1.8),.09)
   for(let [f,k] of wings)f.rotation.z=k*mix(1.31,.93*sin(20*u+a),v)
  },18)
 }
}
// Oyamel fir forest and the highland colony
function forest(p){
 let far=folio(p,leaf),woods=local(p,ox,oy,oz,340),F=folio(woods,leaf)
 function fir(F,x,y,z,h,c,n=5){
  let theta=(x+z)*3
  for(let t=0;t<n;t++){
   let v=t/n,r=h*(.171-.115*v),m=y+h*(.08+.73*v),top=[x,m+h*(.18+.19*(1-v)),z]
   let u=(t%2)+5
   for(let i=0;i<u;i++){
    let a=theta+i*TAU/u,b=a+TAU/u,R=r*(.75+.35*hash(i,t))
    F.tri(top,[x+R*cos(a),m,z+R*sin(a)],[x+r*cos(b),m+.041*h,z+r*sin(b)],tint(c,.69+.49*hash(i+t,15)+.16*t))
   }
  }
 }
 for(let j=0;j<14800;j++){
  let z=r(531,3012),x=r(-.394,.394)*z,y=height(x,z)
  if(y<5.1||Math.hypot(x-ox,z-oz)<21||noise(x*.017,z*.012)<.13)continue
  let h=r(12,32),c=pick([0x203e2b,0x37522e,0x234737,0x214134,0x334b26])
  fir(far,x,y-3.3,z,h,c,4)
 }
 far.finish()
 for(let j=0;j<132;j++){
  let U=r(0,TAU),R=r(8,56),x=R*cos(U),z=R*sin(U),h=r(13,33),y=height(ox+x,oz+z)-oy
  rod(woods,0x533c2c,[x,y-2,z],[x,y+h,z],r(.166,.47),wood)
  fir(F,x,y+h*.14,z,h*.84,pick([0x1a402c,0x224733,0x456434]),7)
 }
 for(let i=0;i<3300;i++){
  let x=r(-9.6,9.6),z=r(-10.2,10.1),w=r(.04,.36)
  F.tri([x,0,z],[x+w,.018,z+.09],[x+r(-.157,.15),w,z+r(-.36,.33)],pick([0x866136,0x486638,0x688243,0x5a7334,0x3b5230]))
  if(i%12===0)rock(woods,0x554134,x,.01,z,w,.26*w,.41*w,terrain,[0,r(-PI,PI),0])
 }
 for(let j=0;j<7;j++){
  let x=[-1.29,2.22,-4.56,.6,-3.93,4.63,4.07][j],z=[.02,-1.36,-2.6,-4.72,3.85,2.83,-6.02][j],c=0x513723
  cyl(woods,c,x,8.2,z,.31,16.64,.31,wood)
  fir(F,x,6.4,z,19.3,0x2d533b,10)
  for(let i=0;i<18;i++){
   let u=TAU*i/18
   path(woods,pick([0x483326,0x412d24,0x604637]),[[x+.91*cos(u),0,z+.91*sin(u)],[x+.31*cos(u),.55,z+.31*sin(u)],[x+.27*cos(u),9,z+.27*sin(u)]],.065,wood)
  }
  let b=group(woods,x,0,z)
  for(let l=0;l<9;l++){
   let a=j*.85+l*2.4+.18,h=3.11+l*.58,dx=cos(a),dz=sin(a),L=r(1.4,2.8),point=(v,off=0)=>[dx*L*v+dz*off,h-.46*v+.18*sq(v)+.073*sin(v*5),dz*L*v-dx*off]
   path(b,0x5a3c25,seq(9,i=>point(i/8)),.047,wood)
   let G=folio(b,leaf)
   for(let w=0;w<25;w++){
    let l0=r(.19,.96),e=sign(),D=r(.17,.47),[X,Y,Z]=point(l0,e*D)
    rod(b,c,point(l0-.039),[X,Y-.19,Z],.014,wood)
    for(let s=0;s<19;s++){
     let u=cos(s*2.4)*.1,v=sin(s*2.4)*.1
     G.tri([X,Y-.18,Z],[X+u,Y-.27,Z+v],[X+u*2.1,Y-.21,Z+v*.77],pick([0x1f462b,0x406330,0x657447]))
    }
   }
   // Layered, tapering clusters on the underside of the fir bough
   for(let v=0;v<(j<3?520:238);v++){
    let t=r(.09,1.01),m=r(.01,.94)*(.55+.33*cos(7*PI*t-.8)),[X,Y,Z]=point(t,r(-.17,.17)*(1-m*.93))
    let u=r(-.48,.48),d=r(.021,.047),C=pick([0xb24e13,0x8a4621,0xff9719,0xe56513,0xd36e13,0xf0ae31,0x4c3021])
    Y-=m
    for(let e of both){
     let pt=(v,w,o=0)=>[X+d*(e*v+u*w),Y-d*w,Z+d*(u*v-.26*w)+o]
     G.panel(pt(0,0),pt(1.02,-.17),pt(.74,.91),pt(.11,1.46),0x2f231a)
     G.panel(pt(.072,.15,.002),pt(.91,-.02,.002),pt(.62,.78,.002),pt(.15,1.22,.002),C)
    }
   }
   G.finish()
  }
  animate(b,t=>{
   let h=mod(t-141.4-1.93*j,32),w=ss(0,4.5,h)-ss(16,25,h)
   b.rotation.z=.03*w*sin(x)+.007*sin(4*h)*exp(-sq(h-3))
   b.rotation.x=.027*w*cos(z)
  },128)
  // One flock mesh per tree. Wings open in the cluster before the first flights.
  let flights=folio(b,'base'),data=[]
  for(let l=0;l<97;l++){
   let i=l%9,a=j*.85+i*2.4+.18,d=r(.45,1.37),c=pick([0xff8117,0xf38a1b,0xee6115])
   data.push([cos(a)*d,2.46+i*.58+r(-.41,.16),sin(a)*d,r(.06,2.93),r(0,TAU)])
   for(let e of both){
    flights.panel([0,0,0],[e*.052,.005,.03],[e*.044,0,-.026],[e*.011,0,-.039],black)
    flights.panel([e*.004,.002,.001],[e*.045,.002,.023],[e*.036,.002,-.019],[e*.014,.002,-.031],c)
   }
  }
  let bugs=flights.finish(),attr=bugs.geometry.attributes.position,orig=attr.array.slice()
  bugs.frustumCulled=false
  animate(bugs,t=>{
   for(let i=0;i<data.length;i++){
    let [x,y,z,delay,a]=data[i],h=mod(t-141.4-1.93*j-delay,32),w=ss(.51,3.57,h)-ss(14,25,h),open=ss(0,.64,h)-ss(19,26,h)
    let X=x+w*(2.5*sin(h+a)+.68*cos(2*h)),Y=y+w*(2.58*cos(h*.95+a)+.69*sin(h*3.4)+1.31),Z=z+w*(3.08*cos(a+h*.79)+.62*sin(h*1.32))
    let A=mix(1.3,1.1*sin(h*26+a),open),ca=cos(A),sa=sin(A),u=cos(a+.72*h*w),v=sin(a+.72*h*w)
    for(let m=16*i;m<16*(i+1);m++){
     let p=orig[m*3],q=orig[m*3+2]
     attr.setXYZ(m,X+p*u*ca-q*v,Y+abs(p)*sa+orig[m*3+1],Z+p*v*ca+q*u)
    }
   }
   attr.needsUpdate=true
  },80)
 }
 F.finish();let oldSeed=seed;understorey(woods);seed=oldSeed
}
register(id,{height,color,build,seaColor:0x26635a,
 views:{
 match:[at(22,15.3,135),at(0,18.1,10),34,142.4],
 frontal:[at(0,5.3,110),at(0,19,16),36,142],
 back:[at(-74.4,18.54,-77.8),at(-5,19,-28),43,142],
 street:[[173.81,4.1,3026.31],[172.6,4.15,3015.1],55,144],
 inside:[tort(1.637,1.77,-1.08),tort(-.486,1.38,.022),54,143.29],
 macro:[[187.153,3.531,3009.876],[187.022,3.419,3009.564],41,143],
 courtyard:[[186.73,3.915,3012.54],[187.11,3.89,3009.1],49,142.66],
 action:[[.29,.983,3197.63],[0,1.21,3193.42],42,142.94],
 colony:[[ox+1.05,oy+2.29,oz+2.83],[ox+.085,oy+2.48,oz+.54],46,144.8],
 poles:[[.05,1.52,3189.77],[.04,1.21,3187.1],58,143.91],
 landing:[[.29,.96,3196.21],[1.45,.82,3193.64],47,143.49],
 high:[[274,280,3460],[-108,2,2790],52,143]
 },interact:'Press the fresh masa',
 keys:[[1,[40,124,3415],[-37,9,2980],51],[1.71,[5,16,3248],[-3,3,3171],48],[2.37,[.56,1.88,3203],[0,1.53,3193],48],[2.96,[.08,1.04,3198.11],[0,1.28,3193.52],43],[3.32,[.26,1.03,3197.2],[.96,1.05,3193.57],52],[3.84,[.13,1.42,3190.4],[.49,1.39,3186.58],61],[4.01,[.07,1.41,3189.54],[.54,1.52,3186.46],62],[4.22,[-.04,1.53,3184.3],[-3,2.14,3164],55],[4.53,[-4,9,3170],[-50,25,2910],49],[5.14,[-58,108,3275],[-27,31,3010],54]]})
})();
