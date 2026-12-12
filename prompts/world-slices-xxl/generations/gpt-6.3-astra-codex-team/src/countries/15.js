;(()=>{
// British Columbia | First Narrows and the net loft
const sides=[-1,1], fir=0x214534, cedar=0x594134, fogBlue=0xa3b9bf, chalk=0xece8d9, tar=0x202930,
      verdigris=0x228673, spruce=0x18483e, vermilion=0xc63924, zinc=0xa2a9a2, brass=0xf79632
const gauss=(x,w)=>exp(-x*x/(w*w)), wave=(x,z,s)=>noise(x/s,z/s)-.5
const bridgeZ=2460, spanX=-30, crown=x=>66-.000096*(x-spanX)**2
const stream=z=>-114+61*sin((z-1880)*.009)+25*sin((z-1880)*.016)
const run=z=>max(0,2155-z)*.027+1.35*ss(1880.2,1879.9,z)+max(0,1580-z)*.11
const width=z=>18+ss(1950,2200,z)*124+5*sin(.028*z)+ss(1840,1610,z)*6
const wild=(x,z)=>wave(x+z*.27,z-x*.36,105)*54+wave(x+z*.64,z,32)*12+wave(x,z,14)*5
function mass(x,z){
 const f=wild(x,z), xx=x+f,zz=z+f*.73
 let h=0
 for(let [a,b,c,d,e,j] of summits){
  let dx=xx-a+j*(zz-b), dz=zz-b
  let u=sqrt((dx/c)**2+(dz/d)**2)
  h=max(h,e*max(0,1-u*.84)**1.12)
 }
 const g=abs(wave(xx+zz*.37,zz-xx*.4,132))*.59+abs(wave(xx+zz*.45,zz*.58,45))*.32
 return max(0,h*(1.08-g)+f*.63+wave(x,z,56)*12)
}
const summits=[
 [74,708,445,695,531,.3],[-275,916,314,474,500,-.32],[287,1003,356,533,476,.46],
 [-67,1128,272,426,474,.42],[-362,1364,360,420,608,-.59],[21,1424,292,402,432,.24],
 [339,1525,350,533,531,-.31],[222,1560,183,350,491,.33],[457,1540,220,349,522,-.37],[515,1601,254,316,465,.22],[-485,1748,354,568,498,.21],
 [-643,2057,305,475,441,.71],[-803,2316,294,465,390,.35],[755,2040,489,332,308,-.56],
 [389,2046,442,430,221,.35],[-1107,2676,341,580,307,.59],[-1138,3057,393,377,188,.46],
 [-688,2641,381,319,99,-.4],[981,2811,298,488,115,-.2]
]
function height(x,z){
 let f=wild(x,z),dx=x-stream(z), gap=abs(dx)-width(z)
 // The watercourse opens into tidal flats and two deep sea channels.
 let bankE=300+98*ss(2470,2700,z)+f*ss(2720,2420,z)+70*ss(2950,3225,z)
 let bankW=-341+26*cos(.018*z)+f-148*ss(2510,3020,z)-440*ss(2860,3330,z)
 let inlet=max(bankW-x,x-bankE), inland=ss(2255,2070,z)
 let margin=mix(inlet,gap,ss(2270,2080,z))
 margin=min(margin,(x<0?2970+(-x-670)*.55+f:3160-(x-560)*.26+f)-z)
 if(x<0)margin=max(margin,min(-365-x+f,2890-z+f*.25,x+842))
 let base=run(z), bed=max(-62,margin*.47), m=mass(x,z)
 let rise=4+max(0,margin)*.105+max(-2,f*.22)+m
 let y=mix(bed,rise,ss(-9,117,margin))
 if(z<2255){
  let valley=base+min(gap*.21,4+max(0,gap)*.085)+m*ss(1,180,gap)+f*.09*ss(4,40,gap)
  y=mix(y,valley,inland*ss(1150,1550,z))
 }
 // Level harbour embankments and notch the road through the headland.
 if(x>220){
  let q=min(x-347,3140-z-.15*max(0,x-600))
  let district=ss(2400,2600,z)*ss(1120,944,x)*ss(-51,2,q)
  y=mix(y,5.25,district)
  if(z>2590&&x<944&&q<0)y=mix(y,max(-40,q*.66),ss(2590,2670,z)*ss(-120,-32,q))
 }
 if(x<0)y=mix(y, min(3,max(-7,(2895-z)*.51)),ss(-745,-651,x)*ss(-345,-425,x)*ss(2830,2879,z)*ss(2960,2937,z))
 let road=ss(46,9,abs(z-bridgeZ))*ss(313,454,abs(x-spanX))*ss(863,790,abs(x-spanX))
 let level=x>0?max(5.38,49-(x-393)*.107):max(16,49-(-x-453)*.12)
 return mix(y,level-2.45,road)
}
function color(x,z,h){
 let a=wild(x,z), snow=ss(270,365,h+1.61*a+wave(x,z,64)*44), cliff=ss(112,254,h-a)
 let c=new T.Color(h<0?0x214653:h<3?0x6c6c5f:0x294b38)
 c.lerp(new T.Color(0x627073),cliff).lerp(new T.Color(0xe3f1f8),snow)
 return c.multiplyScalar(.88+.44*wave(x,z,42)+.38*wave(x,z,16))
}
function within(x,z,b=12){return abs(x)<z*.4142-b&&x*x+z*z<(3600-b)**2&&x*x+z*z>(500+b)**2}
function near(p,x,y,z,d){let q=local(p,x,y,z,d);return group(q,-x,-y,-z)}
function timbers(p,a,b,w,h,c=cedar,type='wood'){
 let A=V(...a), B=V(...b), d=B.clone().sub(A)
 box(p,c,...A.lerp(B,.5).toArray(),w,d.length()+.012,h,type,new T.Quaternion().setFromUnitVectors(Y,d.normalize()))
}
function wreath(p,x,y,z,radius,thick,c,type='base',start=0,end=TAU,n=20){
 let pts=[]
 for(let j=0;j<=n;j++){let a=mix(start,end,j/n);pts.push([x+cos(a)*radius,y,z+sin(a)*radius])}
 path(p,c,pts,thick,type)
}
function coneForest(){
 // Wind torn skirt, internal dark core and irregular overhanging fans. Batched as one canopy.
 for(let j=0;j<3;j++){
  const v=[],cs=[],idx=[]
  function pt(a,y,b,c){v.push(a,y,b);cs.push(c*.87,c,c*.91);return v.length/3-1}
  for(let i=0;i<7;i++){
   let t=i/7,y=.075+t*.82,w=(.7+.38*rand())*(1-t*.87), n=i>3?5:7
   let k=pt(.025,y+.24,0,1.13), b=pt(0,y-.018,0,.41),off=rand()*5
   for(let m=0;m<n;m++){
    let angle=m*TAU/n+off,h=w*r(.74,1.14),lo=y+r(-.054,.054)
    let l=pt(h*sin(angle),lo,h*cos(angle),r(.6,.88)),
        d=pt(h*.49*sin(angle+.51),lo+.066,h*.49*cos(angle+.51),r(.78,1.08)),
        e=pt(h*.53*sin(angle-.49),lo+.07,h*.53*cos(angle-.49),r(.72,.93))
    idx.push(k,l,d,k,e,l,l,e,b,l,b,d)
   }
  }
  geos['bcCedar'+j]=geo(v,idx,cs)
 }
}
function landscape(p){
 coneForest()
 let colors=[0x154939,0x113f36,0x27533e,0x214b3e,0x1c4038,0x315341,0x3b603c,0x15392f]
 for(let j=0;j<57100;j++){
  let z=r(854,3230),x=r(-.413*z,.413*z)
  if(!within(x,z,10)||x>311&&x<982&&z>2520&&z<3163||abs(z-bridgeZ)<15&&abs(x-spanX)<851||x>-678&&x<-312&&z>2860)continue
  let y=height(x,z)
  if(y<2||y>r(171,281)||z<2150&&abs(x-stream(z))<width(z)+1)continue
  let h=r(13,31)*(1-.55*ss(130,240,y))*(.9+noise(x*.025,z*.02)*.38),w=h*r(.133,.221)
  let col=pick(colors),lean=r(-.04,.04)
  if(Math.hypot(x+138,z-1880)<25)continue
  add(p,'bcCedar'+j%3,col,x,y-3.25,z,w,h,w,'terrain',[lean,j*.43,-lean*.39])
  if(y<60&&j%3===0)rod(p,cedar,[x,y-3,z],[x,y+h*.51,z],h*.016,'wood')
 }
 for(let j=0;j<4550;j++){
  let z=r(910,3360),x=r(-.41*z,.41*z)
  if(!within(x,z,28)||x>260&&x<1000&&z>2540||abs(z-bridgeZ)<25&&abs(x)<879)continue
  let y=height(x,z)
  if(y>178){
   let a=r(3,15), w=a*r(.37,.91), b=wild(x,z)
   rock(p,y+b>293?pick([0xc2d7df,0xd8e9ec,0xa4c1cd,0xf0f5f8]):pick([0x666969,0x474e52,0x7e8283]),x,y-a*.77,z,w,a*r(1.06,1.78),w*.84,'terrain',[r(-.32,.03),r(-1,1),-.33+b*.004])
  }else if(y>-4&&y<8&&!(x<0&&z>2850&&z<2950)){
   for(let i=0;i<7;i++)rock(p,pick([0x424746,0x484945,0x646158,0x575755]),x+r(-6,6),y-1.4,z+r(-6,6),r(2,6),r(1.7,4.5),r(2,6),'terrain',[j,i,.36])
  }
 }
 // Crevassed hanging tongues descend from the high bowls.
 for(let [x0,z0,d,s] of [[310,1517,285,68],[-388,1379,211,43],[26,1440,203,33],[-510,1730,223,46]]){
  grid(p,30,56,(u,v)=>{
   let x=x0+sin(v*6.4)*s*.31+(u-.5)*s*(1+v),z=z0+d*v+sin(7*u)*6+wave(u*21,v*6,1)*11
   let y=height(x,z)+ss(0,.18,min(u,1-u))*ss(0,.12,v)*(13+4*sin(u*39+v*4)+3*sin(v*69)+wave(u*21,v*44,1)*8)-1.7
   return [x,y,z,sin(v*69+u*12)<-.72?0x89afbe:0xd7edf3]
  },chalk,'snow')
 }
}


// Lions Gate | 472 m between the towers. Spliced box columns and a shallow open truss.
function bridge(p){
 const g=group(p,spanX,0,bridgeZ), rail=0x66bc9c, top=118, deck=x=>abs(x)<423?66-.000096*x*x:max(x<0?16:5.38,48.82-(abs(x)-423)*(x<0?.12:.107))
 let cable=x=>abs(x)<=236?71+47*(x/236)**2:118-(abs(x)-236)*.355
 const end=820
 for(let k of sides){
  let x=236*k
  box(g,0x676f6b,x,-.1,0,21,10,32,'stone')
  box(g,0xa2a8a2,x,6.4,0,18,4.5,29,'terrain')
  let width=y=>11.5-y*.021
  for(let s of sides){
   for(let d of [-1,1]){
    timbers(g,[x+2*d,8,s*width(8)],[x+1.07*d,top,s*width(top)],1.18,1.72,verdigris,iron)
    timbers(g,[x+d*2.56,8,s*(width(8)+.83)],[x+d*1.55,top,s*(width(top)+.83)],.27,.4,rail,iron)
   }
   for(let j=0;j<28;j++){
    let a=8+j*3.89,b=a+3.89
    for(let d of sides)rod(g,spruce,[x+d*(2-a*.008),a,s*width(a)],[x-d*(2-b*.008),b,s*width(b)],.22,iron)
   }
   box(g,verdigris,x,118,width(118)*s,5.2,3.8,3.75,iron)
   box(g,rail,x,120.4,width(118)*s,4.5,1.2,3.3,iron)
   egg(g,0xff3116,x,121.32,width(118)*s,.34,.51,.34,lit)
  }
  for(let [a,b] of [[9,24],[24,40],[40,58],[76,90],[90,104],[104,118]]){
   for(let s of sides){
    timbers(g,[x,s>0?a:b,-width(s>0?a:b)],[x,s>0?b:a,width(s>0?b:a)],.92,.8,verdigris,iron)
   }
   box(g,verdigris,x,b,0,3.5,1.1,width(b)*2,iron)
   for(let z=-9;z<9;z+=2.3)rod(g,rail,[x-1.6,b-.75,z],[x+1.6,b+.75,z+1.96],.18,iron)
  }
  box(g,verdigris,x,76,0,3.45,1.94,20,iron)
  for(let j=0;j<8;j++){
   let z=(j-3.5)*2.05
   box(g,verdigris,x,75-.06*z*z,Math.sign(z)*(9.3-abs(z)*.59),3.12,.7,2.1)
  }
  let a=423*k
  box(g,0x9a9a8b,a,33,0,24,34,19,'terrain')
  for(let s of sides)box(g,0xa2a793,a,51,s*10,21,10.4,4.39,'terrain')
 }
 for(let x=-end;x<end;x+=8){
  let a=deck(x),b=deck(x+8), y=(a+b)/2,yaw=Math.atan((b-a)/8),rot=[0,0,yaw]
  box(g,0x465554,x+4,y-.68,0,8.1,1.34,15.85,'asphalt',rot)
  for(let s of sides){
   let z=s*7.65
   box(g,verdigris,x+4,y-.26,z,8.1,.88,.51,iron,rot)
   box(g,spruce,x+4,y-4,z,8.1,.46,.52,iron,rot)
   for(let d of sides)rod(g,verdigris,[x,a-.44,z],[x+4,b-4,z],.155,iron)
   rod(g,verdigris,[x+4,b-4,z],[x+8,b-.44,z],.19,iron)
   box(g,rail,x+4,y+1.19,z,8.11,.17,.2,iron,rot)
   box(g,rail,x+4,y+.28,s*5.51,8.1,.58,.22,iron,rot)
   box(g,cream,x+3,y+.018,s*1.74,4,.024,.14,'base',rot)
   for(let h=0;h<4;h++)box(g,spruce,x+2*h,mix(a,b,h*.25)+.63,z,.087,1.22,.093)
   if(abs(x+4)<424){
    let k=cable(x),l=cable(x+8),u=s*9.06
    rod(g,0x2a5044,[x,k,u],[x+8,l,u],.499,iron,'c')
    rod(g,0xffdf9b,[x,k+.294,u+.382],[x+8,l+.294,u+.382],.143,lit)
    rod(g,0x498e76,[x,k,u],[x,a,u*.866],.263,iron)
    cyl(g,0x295648,x,k,u,.52,1.02,.52,iron)
    if(x%16===0)egg(g,0xffd997,x,k+.69,u,.262,.299,.262,lit)
   }
  }
  if(abs(x)>421&&x%32===0){
   let y0=height(x-30,bridgeZ)
   for(let s of sides)box(g,0x8d918a,x,(a+y0)*.5-6,s*5,2.9,a-y0+9,3,'terrain')
   box(g,0x8d918a,x,a-3,0,5,3.5,17,'terrain')
  }
  if(x%32===0){
   rod(g,verdigris,[x,a,-5.5],[x,a+7.5,-5.5],.102,iron)
   rod(g,rail,[x,a+7.5,-5.5],[x,a+7.9,-3.3],.11,iron)
   box(g,chalk,x,a+7.9,-3.6,.48,.26,1.5,lit)
  }
 }
 let cars=local(g,0,0,0,2100)
 for(let i=0;i<68;i++){
  let dir=i%2?1:-1, long=i%15===0, col=pick([0xa2b3b6,0x35535d,0xd8ddd3,vermilion,tar,chalk,0x154563])
  let q=group(cars)
  box(q,long?0xffd466:col,0,.67,0,long?10:4.5,1.02,1.89)
  box(q,0x384855,-.28,long?1.88:1.38,0,long?9.73:2.86,long?1.48:.65,1.75)
  box(q,long?chalk:col,-.29,long?2.68:1.71,0,long?9.81:2.68,.1,1.79)
  for(let s of sides)box(q,chalk,dir*(long?5:2.26),.81,s*.61,.08,.26,.47,lit)
  animate(q,t=>{let x=dir*(mod(1328+floor(i/2)*46+t*15.9,1564)-782)
   q.position.set(x,deck(x),3.43*dir);q.rotation.z=Math.atan((deck(x+.5)-deck(x-.5)))})
 }
}
// Waterfront | broken sunrise ribbons, stepped penthouses, projecting bays, roof equipment.
function downtown(p){
 const elevations=[0x6d949f,0x639198,0x527b8b,0x79a0a6,0x5a8291,0x91b1b6,0x81a4a1]
 let fine=near(p,650,60,2800,1520)
 for(let x=381;x<981;x+=60){
  for(let z=2512;z<3108;z+=60){
   if(x>940||z>3090-max(0,x-650)*.18||!within(x,z,53))continue
   if(height(x,z)<2)continue
   let y=5.39
   box(p,0x595e60,x,y-2.44,z,60,4.8,60,'asphalt')
   box(p,0x9b9c94,x,y-.51,z,49,1.35,49)
   let park=x===441&&z===2872||x===381&&(z===2692||z>2970)||rand()<.08
   if(park){
    box(p,0x447342,x,y+.18,z,46,.1,46,'terrain')
    for(let j=0;j<37;j++){
     let a=x+r(-21,21),b=z+r(-21,21),h=r(4,11)
     rod(fine,cedar,[a,y,b],[a,y+h*.7,b],.25,'wood')
     add(p,'e',pick([0x406e3e,0x8a8f49,0x4d6741,0x667942]),a,y+.76*h,b,h*.31,h*.35,h*.32,'leaf')
    }
    continue
   }
   let h=3.22*floor(r(10,51)*(.52+.49*gauss(z-2836,262))*(x>820?.58:1)*(x<420?.68:1))
   let skin=pick(elevations),frame=pick([0x9faaa7,0xbfc6be,0xd6d7c6,0x9caaae,0x4e6671])
   let base=r(8.4,14),a=r(25,38),b=r(25,39),d=rand(),style=rand()
   box(p,frame,x,y+base*.5,z,46,base,44,town)
   box(p,0x787c7b,x,y+base,z,47,.49,45)
   y+=base
   box(p,skin,x,y+h/2,z,a,h,b,town)
   if(x<624&&h>36)facade(fine,x,y,z,a,h,b)
   let face=d<.52?0x64828a:0x2b4a5d
   for(let s of sides){
    for(let k=-2;k<=2;k++){
     box(p,frame,x+a*k*.2,y+h*.5,z+s*(b/2+.06),.43,h,.72,iron)
     box(p,frame,x+s*(a/2+.14),y+h*.5,z+b*k*.2,.81,h,.49,iron)
    }
    if(d>.32){
     box(p,face,x+s*(a*.5-4.2),y+h*.47,z+s*(b*.5+.99),8,h*.94,4.3,town)
     box(p,frame,x+s*(a*.5-8),y+.47*h,z+s*(b*.5+2.91),.58,h*.94,.83)
    }
    box(p,frame,x,y+h+.33,z+s*b*.49,a,.88,.6)
    box(p,frame,x+s*a*.49,y+h+.33,z,.62,.88,b)
   }
   for(let j=1;j*3.22<h;j++){
    let yf=y+j*3.22
    if(style>.44||j%3===0){
     box(p,frame,x,yf,z,a+.95,d<.3?.43:.26,b+.86)
    }
    if(style<.73){
     box(fine,frame,x-a*.29,yf,z+b*.5+1.03,a*.35,.26,2.35)
     box(fine,fogBlue,x-a*.29,yf+.63,z+b*.5+2.13,a*.35,1.01,.12,glass)
     box(fine,frame,x-a*.29,yf+1.13,z+b*.5+2.13,a*.35,.069,.16)
    }
    if(rand()<.35){
     let n=r(-.38,.31)
     box(fine,pick([0xffd39c,0xb9cfd4,0xefbe8a]),x+n*a,yf+1.5,z+b*.5+.06,3.99,1.65,.12,lit)
    }
   }
   let roof=h+y,runoff=rand()<.56
   box(p,frame,x,roof+.39,z,a+.28,.52,b+.27)
   if(runoff){
    box(p,skin,x+2,roof+4,z,a*.74,7.65,b*.65,town)
    box(p,frame,x+2,roof+8,z,a*.78,.67,b*.73)
    roof+=8
   }
   box(p,frame,x+3,roof+1.94,z+3,9.5,3.82,10)
   for(let j=0;j<4;j++){
    let X=x-.28*a,Z=z+(j-1.5)*4
    box(fine,0x9ba3a2,X,roof+1.2,Z,3.05,2.16,3.5,iron)
    cyl(fine,tar,X,roof+2.35,Z,1.18,.16,1.18)
   }
   if(rand()<.23)rod(p,steel,[x,roof,z],[x,roof+r(7,19),z],.23,iron)
  }
 }
 // Harbour Centre, recessed revolving deck above the office shaft
 let x=441,z=2852
 cyl(p,0xc6cac3,x,83,z,8.4,166,8.4)
 for(let j=0;j<32;j++){
  let a=j*PI/16
  rod(p,0xd4d2c0,[x+8*sin(a),80,z+8*cos(a)],[x+8*sin(a),156,z+8*cos(a)],.24)
  rod(p,0xd3d4ca,[x+16*sin(a),157,z+16*cos(a)],[x+23.4*sin(a),171,z+23.4*cos(a)],.32)
 }
 for(let [yy,rr,hh,cc] of [[154,13,4,0x555c5e],[157,16,2,0xddddd3],[160,18,4,0x35515b],[163,21,2,chalk],[167,22,6,0x315063],[171,23,2,chalk],[173,18,2,zinc],[177,10,6,0x898e91],[190,1.36,24,0xc1c1b8],[206,.48,27,0xe5ece8]])cyl(p,cc,x,yy,z,rr,hh,rr,iron)
 egg(p,0xff3616,x,220,z,.47,.6,.47,lit)
 // The five tensile roofs of Canada Place, long axis projecting into the inlet.
 let X=118,Z=2854
 box(p,0x646c70,239,.91,Z,254,6,82,'terrain')
 box(p,chalk,238,4.24,Z,256,.97,84)
 box(p,0x6094a9,239,11,Z,220,13,62,town)
 for(let j=0;j<5;j++){
  let a=X+10+42*j
  let sheet=(u,v)=>[a+42*u+7*(1-v)*sin(PI*u),18+27*pow(max(0,1-u),2.24)*(1-v)**1.43+2.9*sin(v*PI)-4.35*sin(u*PI)*sin(v*PI),Z+31-62*v]
  grid(p,32,24,(u,v)=>sheet(u,v),0xfffbeb,'cloth')
  for(let i=0;i<13;i++){
   let v=i/12
   path(p,i===0||i===12?zinc:0xd3d6d0,Array.from({length:19},(_,j)=>sheet(j/18,v)),i===0||i===12?.28:.085,iron)
  }
  let mast=[a,48,Z+31]
  for(let dx of [-7,7]){
   rod(p,chalk,[a+dx,4,Z+32],mast,.38,iron)
   rod(p,zinc,[a+dx,4,Z+40],mast,.18,iron)
  }
  for(let k=0;k<=4;k++)rod(p,chalk,mast,sheet(.97,k/4),.094)
  box(p,chalk,a+19,17,Z,43,1.28,66)
  for(let k=0;k<7;k++){
   let xx=a+k*6
   box(p,chalk,xx,11.3,Z+31.35,.46,12,.49)
   box(p,0xefefe2,xx,8,Z+33.7,5.96,.35,3.7)
   for(let s of sides)cyl(fine,tar,xx,1.88,Z+41.15*s,.46,5,.46)
   person(fine,xx,4.75,Z+r(35,39),r(.85,1.06))
  }
 }
 // Coal Harbour seawall, ramp, transit and floatplane fingers.
 box(p,0x6c726e,347,1.88,2843,9,7.28,591,'terrain')
 for(let j=0;j<148;j++){
  let z=2553+j*3.96
  box(fine,0x8e999a,341.92,2,z,1.35,6.5,3.73,'terrain')
  if(j%3===0){
   rod(fine,steel,[344,5,z],[344,10,z],.105,iron)
   egg(fine,cream,344,10,z,.27,.41,.27,lit)
  }
  for(let i=0;i<2;i++)person(fine,r(343,348),5.52,z+r(-1.7,1.7),r(.83,1.08))
 }
 for(let j=0;j<42;j++){
  let q=group(fine),bus=j%9===0,dir=j%2?-1:1
  box(q,bus?0x247a8b:pick([tar,cream,chalk,0xba4526,0x538493]),0,.67,0,2.12,1.14,bus?11:4.52)
  box(q,0x283b49,0,bus?1.91:1.34,0,1.99,bus?1.64:.69,bus?10.88:2.83)
  box(q,bus?0xf5cd48:zinc,0,bus?2.79:1.7,0,2.09,.15,bus?11:2.9)
  let a=351+60*(j%8)+dir*2.41
  animate(q,t=>q.position.set(a,5.37,2782+dir*244*sin(t*.046+j*4.9)))
 }
}



// Hydrodynamic silhouettes. The dorsal line, saddle and ventral tongue all follow the same stations.
const bodyPaint=0x10191f
function cloud(p,n,c,type,fn){
 const obj=new T.InstancedMesh(geos.p,mat(type),n)
 obj.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3)
 const data=Array.from({length:n},(_,i)=>{obj.setColorAt(i,new T.Color(pick(c)));return [rand(),rand(),rand(),rand()]})
 obj.frustumCulled=false;p.add(obj)
 let M=new T.Matrix4()
 function put(i,x,y,z,w,h=w,d=w){M.makeScale(w,h,d);M.setPosition(x,y,z);obj.setMatrixAt(i,M)}
 return t=>{for(let i=0;i<n;i++)fn(put,i,t,...data[i]);obj.instanceMatrix.needsUpdate=true}
}
function outline(a,stations){
 for(let i=1;i<stations.length;i++)if(a<=stations[i][0]){
  let b=stations[i-1],d=stations[i],t=cl((a-b[0])/(d[0]-b[0]))
  return b.slice(1).map((v,j)=>mix(v,d[j+1],t))
 }
 return stations.at(-1).slice(1)
}
function orca(p,index,s,dx,dz,delay){
 let calf=index===0
 const g=local(p,0,0,3120,960),waterline=group(g),body=group(waterline),tail=group(body,-2.96,0,0)
 g.position.z=3120
 let ivory=calf?0xffdeb0:0xfdfbf1
 let section=[
 [-3.25,.015,.07,-.08],[-3.06,.12,.103,-.075],[-2.77,.131,.158,-.055],[-2.21,.155,.247,-.019],[-1.72,.247,.37,.012],
 [-1.21,.385,.494,.048],[-.67,.537,.632,.063],[0,.675,.718,.052],[.61,.743,.751,.038],[1.16,.77,.766,.053],
 [1.61,.753,.733,.056],[2.04,.697,.666,.073],[2.35,.624,.572,.063],[2.59,.535,.483,.038],[2.82,.397,.364,-.002],
 [2.99,.281,.233,-.041],[3.09,.136,.122,-.062],[3.119,.004,.008,-.065]]
 function flank(x,a,L=1){
  let [w,h,y]=outline(x,section)
  return [x,y+sin(a)*h*L,cos(a)*w*L]
 }
 let sk=grid(body,94,121,(u,v)=>{
  let a=u*TAU,x=mix(-3.25,3.119,v), shade=sin(a)
  let pale=shade<-.42+.22*ss(2.1,3.1,x)-.47*ss(.8,-.9,x)
  let saddle=false
  return [...flank(x,a),pale?ivory:saddle?0x929fa1:shade>.63?0x20313b:bodyPaint]
 },bodyPaint,iron)
 let rest=sk.geometry.attributes.position.array.slice()
 const strokes=[]
 for(let i=0;i<rest.length&&rest[i]<-.34;i+=95*3)strokes.push([i+1,ss(-.34,-3.19,rest[i])*.47,rest[i]*.5])
 for(let side of sides){
  function face(x,a,bias=.008){let pt=flank(x,a,1+bias);pt[2]*=side;return pt}
  grid(body,25,10,(u,v)=>{
   let x=1.04+1.18*u,a=.255+.184*(1-u)+.037*sin(PI*u)+(v-.5)*.51*pow(max(0,sin(PI*u)),.49)
   return face(x,a,.012)
  },ivory,iron)
  grid(body,23,9,(u,v)=>face(-1.33+1.26*u,.75+.28*u-.34*sin(PI*u)+(v-.5)*.49*sin(PI*u)**.56,.008),0x828f98,iron)
  let eye=face(2.255,.063,.014)
  egg(body,0x030a0c,...eye,.067,.052,.035,iron)
  egg(body,0xe2fdff,eye[0]+.017,eye[1]+.021,eye[2]+.027*side,.012,.01,.008)
  path(body,0x010509,Array.from({length:18},(_,i)=>face(mix(1.87,3.1,i/17),-.21-.069*sin(i*PI/17),.015)),.014)
  // Broad rounded pectorals and lobed horizontal flukes
  grid(body,12,21,(u,v)=>[1.28-v*.76+.61*cos(u*TAU)*(.38+.63*sin(v*PI)**.52)*(1-v**12),-.25-.56*v+.13*sin(u*TAU)*sin(PI*v)**.42,side*(.48+1.12*v)],bodyPaint,iron)
  grid(tail,14,22,(u,v)=>[-.16-.51*v+.47*cos(u*TAU)*(.55+sin(v*PI)*.49)*(1-v**6),.078*sin(u*TAU)+.11*v*v,side*1.22*v],bodyPaint,iron)
 }
 // Falcate dorsal fin, swept back at the top
 grid(body,24,28,(u,v)=>{
  let t=v**.8, w=.582*(1-t)**.87+.041*(1-v**8)
  return [.038-.655*t+.091*sin(v*4)+w*cos(u*TAU),.61+(index===2?1.71:1.205)*v,.128*sin(u*TAU)*(1-v)**.7]
 },bodyPaint,iron)
 egg(body,0x070d11,1.69,.782,0,.105,.029,.09)
 let froth=group(waterline),blow=group(waterline),splash=group(waterline)
 for(let side of sides){
  for(let j=0;j<172;j++){
   let a=r(-4.83,2.74),b=max(0,(2.92-a)/7.8),w=r(.011,.07)
   add(froth,'e',pick([0x96c9d5,0xe3eff0,0x558998,0xe0f3ef]),a,r(-.012,.028),side*(.62+b*.99+r(-.31,.23)),w*1.62,w*.38,w,'foam')
  }
  for(let j=0;j<26;j++){
   let u=rand(),d=.022+.108*u
   add(blow,'e',0xf1f8ff,1.63-.76*u+r(-d,d),.04+u*1.38,side*u*r(.015,.56),d,.087+u*.067,d,mist)
  }
 }
 const burst=cloud(splash,calf?200:114,[0xc1e8ec,0xeaffff,0x89b3bf],'foam',(put,i,t,a,b,c,d)=>{
  let h=mod(a+t*.98,1),dir=i%2?1:-1,sz=(.003+.016*b)*(.92-.4*h)
  put(i,2.6-3.55*h+.31*c,h*(1-h)*2.78*d,dir*(.39+h*(.51+c*1.31)),sz,sz*1.47,sz)
 })
 const plume=cloud(blow,116,[0xdceef0,0xf6fbf6,0xc4dadf],'foam',(put,i,t,a,b,c,d)=>{
  let h=mod(t*.94+a,1),u=.002+b*.009;put(i,1.65-h*(c*1.55-.26),h*(1-h)*8.5*d,(b-.5)*h*1.76,u,u*1.76,u)
 })
 animate(g,t=>{
  let at=t-127,angle=TAU*at/480, phase=mod(at-delay+6,calf?12:24)-6
  // The same closed swimming path is sampled for the wake and both animals.
  waterline.position.set(-21+dx+222*sin(angle),0,-48+dz+104*cos(angle))
  waterline.rotation.y=atan2(104*sin(angle),222*cos(angle));waterline.scale.setScalar(s)
  let pulse=gauss(phase,calf?1.18:1.66),deep=ss(1.17,4,abs(phase))
  body.position.y=mix(-1.76,calf?.047:-.12,pulse)-deep*4
  body.rotation.z=-.44*Math.tanh(phase*1.85)*pulse+.054*sin(t*2.1)
  body.rotation.x=.061*sin(t*1.53+index)
  let a=sk.geometry.attributes.position
  for(let [i,m,k] of strokes){
   let delta=m*sin(t*3.46+k+index)
   for(let j=i;j<i+285;j+=3)a.array[j]=rest[j]+delta
  }
  a.needsUpdate=true;tail.position.y=.47*sin(t*3.46-1.51+index);tail.rotation.z=.19*cos(t*3.46-1.51+index)
  let active=ss(.38,.78,pulse)
  froth.visible=splash.visible=active>.001
  froth.scale.y=max(.001,active);splash.scale.y=max(.001,active);splash.position.y=0
  burst(t)
  let breath=phase+.234
  blow.visible=breath>0&&breath<1.06
  if(blow.visible){
   let h=ss(0,.27,breath)*(1-ss(.49,1.06,breath))
   blow.scale.setScalar(max(.005,h));blow.position.set(1.69*(1-h)-breath*.36,.64+breath*.81,0);plume(t)
  }else{blow.position.set(0,0,0);blow.scale.setScalar(1);plume(0)}
 })
}
function pod(p){
 orca(p,0,.482,0,0,0)
 orca(p,1,1,-3.21,-3.63,-.43)
 orca(p,2,1.12,15.48,-14.3,1.54)
 orca(p,3,.92,-15.8,-5.7,-1.86)
}


// Radial-engine floatplane. Origin on the step, nose towards the wing's +X leading edge.
function aircraft(p,paint=0xd7381c,flying=false){
 let q=group(p), ivory=0xffefcc, smoked=0x183847
 let stations=[[-5.22,.052,.126,2.46],[-4.32,.18,.256,2.39],[-2.43,.399,.516,2.3],[-1.35,.571,.735,2.28],[.95,.62,.82,2.3],[1.53,.58,.69,2.22],[1.83,.6,.61,2.13],[2.86,.617,.643,2.14],[3.17,.561,.557,2.14]]
 grid(q,24,28,(u,v)=>{
  let a=TAU*u,x=-5.22+v*8.39,[w,h,y]=outline(x,stations),b=sin(a)
  return [x,y+b*h,cos(a)*w,x>1.78||b<-.27||x<-3.33?paint:b<-.09?tar:ivory]
 },ivory,iron)
 // Fabric-tipped ailerons, tapered outer panels, strut fittings and navigation lights.
 for(let s of sides){
  grid(q,19,18,(u,v)=>{
   let a=u*TAU,w=(1-.29*v**5)*(1-.76*v**30)
   return [.41+cos(a)*.97*w,3.052+sin(a)*.139*w+.29*v,s*7.31*v,v>.86?paint:ivory]
  },ivory,iron)
  rod(q,zinc,[.72,1.54,s*.472],[.72,3.18,s*4.41],.061,iron)
  rod(q,zinc,[-.56,1.66,s*.51],[.16,3.16,s*4.41],.034,iron)
  rod(q,steel,[-.53,3.08,s*1.2],[-.35,3.31,s*6.77],.026,iron)
  egg(q,s>0?0xd72710:0x33e3a6,.5,3.34,s*7.24,.13,.059,.063,lit)
  for(let j=0;j<3;j++){
   let x=1.045-j*.913,w=[.728,.66,.56][j],z=s*[.616,.634,.589][j]
   box(q,tar,x,2.54,z,w+.074,.706,.04,'base',[0,j===2?s*-.116:0,0])
   box(q,smoked,x,2.54,z+s*.03,w,.624,.031,iron,[0,j===2?s*-.116:0,0])
   rod(q,zinc,[x-w*.45,2.78,z+s*.063],[x+w*.43,2.79,z+s*.063],.018,iron)
   if(j===0)box(q,tar,x-.34,2.08,z,.149,.039,.059)
  }
  box(q,smoked,1.562,2.62,s*.291,.095,.718,.542,iron,[0,s*.1,.392])
  rod(q,tar,[1.34,2.99,s*.53],[1.77,2.26,s*.59],.039)
  for(let a of [-1.44,1.27]){
   rod(q,zinc,[a,1.62,s*.41],[a-.26,.38,s*1.135],.057,iron)
   rod(q,steel,[a,1.62,-s*.33],[a-.26,.38,s*1.135],.019,iron)
   rod(q,tar,[a-.26,.39,-s*1.135],[a-.26,.39,s*1.135],.042,iron)
  }
  let float=[[-3.48,.03,.045,.21],[-2.2,.26,.241,.162],[-.8,.338,.29,.119],[-.67,.36,.383,.086],[1.84,.33,.349,.107],[2.74,.27,.281,.19],[3.32,.14,.183,.311],[3.69,.018,.051,.52]]
  grid(q,16,24,(u,v)=>{
   let a=TAU*u,x=-3.48+v*7.17,[w,h,y]=outline(x,float)
   return [x,y+h*sin(a),s*1.135+w*cos(a),sin(a)<-.2?0x697578:sin(a)>.38?zinc:ivory]
  },chalk,iron)
  box(q,paint,.06,.18,s*1.463,4.54,.104,.035)
  box(q,tar,-3.21,.04,s*1.135,.23,.47,.047,iron,[0,0,-.28])
  rod(q,zinc,[-3.41,.35,s*1.135],[-2.02,1.83,s*.33],.013,iron)
 }
 grid(q,16,16,(u,v)=>[-4.14+cos(u*TAU)*.882*(1-v*v*.33)-v*.33,2.42+1.67*v,.09*sin(u*TAU)*(1-v*.7),v>.83||v<.41?paint:ivory],paint)
 egg(q,paint,-4.56,2.5,0,.71,.081,2.32,iron)
 rod(q,0x282e32,[3.16,2.14,0],[3.21,2.14,0],.486,iron,'c')
 for(let i=0;i<9;i++){
  let a=TAU*i/9
  rod(q,zinc,[3.242,2.14,0],[3.242,2.14+.429*cos(a),.429*sin(a)],.057,iron)
 }
 egg(q,0xc7bcb2,3.42,2.14,0,.39,.176,.176,iron)
 let prop=group(q,3.43,2.14,0)
 for(let s of sides){
  egg(prop,tar,0,s*.72,0,.052,.681,.104,iron)
  egg(prop,brass,0,s*1.34,0,.041,.091,.064)
 }
 if(flying){
  cyl(q,0x545d61,3.43,2.14,0,1.388,.018,1.388,mist,[0,0,PI*.5])
  animate(prop,t=>prop.rotation.x=t*91)
 }
 return q
}
function takeoff(p){
 let flight=aircraft(p,0xd73017,true)
 const w=TAU/87, loc=t=>[-7+397*sin(w*t),3317-180*cos(w*t)]
 let tails=[]
 for(let s of sides){
  let plume=group(local(p,0,0,3144,865)), spray=group(plume)
  for(let i=0;i<185;i++){
   let u=r(.05,1),h=u*(1-u),a=u*.72
   add(spray,'e',pick([0xc0e4eb,0xd8e1db,0x98baca,0x82aaac]),-17*u-.72,h*r(.24,4.62),s*(1.25+u*r(-.51,2.44)),a*r(.34,2.35),a*.42+.04,a*.63,'foam',[.03,0,-.09])
  }
  let droplets=cloud(spray,215,[0xd5e8ed,0xe3efef,0x9fbfc5],'foam',(put,i,t,a,b,c,d)=>{
   let u=mod(a+t*1.6,1),h=u*(1-u),size=.016+.042*b
   put(i,-14*u-.4,h*6*c,s*(1.19+u*(3.58*d-.31)),size*1.89,size,size)
  })
  let wake=grid(plume,5,174,(u,v,k,j)=>[u,0,v, k===0||k===5?0x365c70:hash(j,k)<.36?0x61909c:0xa4c7c7],0xa0c6cb,'foam')
  wake.frustumCulled=false
  tails.push({s,plume,spray,droplets,wake})
 }
 animate(flight,t=>{
  let a=mod(t-127+43.5,87)-43.5,[x,z]=loc(a)
  let airborne=max(0,a+.43)
  let lift=min(171,3.77*airborne**1.23)*ss(43.5,33,airborne)+159*ss(-8,-24,a)
  lift+=171*ss(32,43,a)+12*ss(-35,-43,a)
  lift=min(lift,171)
  flight.position.set(x,.021+lift,z)
  flight.rotation.order='YXZ'
  flight.rotation.y=atan2(-180*sin(a*w),397*cos(a*w))
  flight.rotation.z=.031+.105*ss(-1,.18,a)*(1-ss(2,15,a))-.153*ss(-25,-14,a)*(1-ss(-11,-8,a))
  flight.rotation.x=-.44*ss(2,9,abs(a))*(1-ss(-16,-9,a)*ss(-5,-9,a))-.048*gauss(a+.5,.48)
  for(let {s,plume,spray,droplets,wake} of tails){
   let dt=a+.43+s*.116, fade=ss(-8.3,-6.6,dt)*ss(5,1.5,dt)
   plume.visible=fade>0
   if(!plume.visible){
    spray.position.set(0,0,0);spray.rotation.y=0;spray.scale.y=1;droplets(0)
    wake.geometry.attributes.position.array.fill(0);wake.geometry.attributes.position.needsUpdate=true
    continue
   }
   let end=min(-.43-s*.116,a),start=max(-8.12,a-4.82),L=max(.05,end-start)
   let [xx,zz]=loc(end)
   spray.position.set(xx,0,zz-3144);spray.rotation.y=flight.rotation.y
   let v=ss(-8.24,-5.92,a)*ss(.43,.04,dt)
   spray.visible=v>.01;spray.scale.y=v
   droplets(spray.visible?t:0)
   wake.visible=dt<4.73
   let P=wake.geometry.attributes.position
   // Local wavelets erode the foam left by each float. Feather both ends as the plane rises.
   for(let j=0;j<=174;j++){
    let u=j/174, stamp=end-L*u,[X,Z]=loc(stamp),age=a-stamp
    let chop=sin(X*1.74+s+t*.87)+.61*sin(X*3.73+t*1.72)+.77*sin(X*.55-s*.87)
    let decay=ss(4.72,1.31,age), gap=cl(.96+.38*chop-.58*(1-decay))
    let radius=(.32+min(1.54,age*.78))*ss(1,.78,u)*ss(0,.083,u)*decay*gap*fade
    let centre=1.13+age*1.42+.19*chop+.18*sin(.58*X-t+s)
    for(let k=0;k<6;k++){
     let off=(k*.4-1)*radius*(1+.18*sin(k*1.92+X*2.41-t*1.21))
     P.setXYZ(j*6+k,X,.041+.032*sin(X*.64+t*5+k*.49),Z-3144+s*(centre+off))
    }
   }
   P.needsUpdate=true
  }
 })
}
function pontoon(p,x,z,length,along=false,y=.78){
 let h=along?length:3.6,w=along?3.6:length
 box(p,tar,x,y-.47,z,w,.84,h)
 box(p,0xac9074,x,y-.06,z,w+.14,.13,h+.14,'wood')
 for(let s of sides){
  for(let i=-length/2;i<=length/2;i+=8){
   let a=x+(along?s*1.94:i),b=z+(along?i:s*1.94)
   cyl(p,cedar,a,-.22,b,.24,5.46,.24,'wood')
   cyl(p,chalk,a,2.46,b,.25,.34,.25)
   cyl(p,tar,a,.32,b,.38,.43,.38)
  }
 }
}
function ship(p,paint,heavy=false){
 let g=group(p),n=heavy?1.38:1
 g.scale.setScalar(n)
 for(let s of sides){
  grid(g,17,8,(u,v)=>{
   let x=-6.15+12.6*u,w=1.93*(1-u**4.3)*(.8+.2*sin(u*PI))*(.48+.52*v**.34)
   return [x,-.83+v*(2.1+u**7*.75),s*w,v<.39?vermilion:v>.82?chalk:paint]
  },paint,iron)
  path(g,tar,Array.from({length:17},(_,j)=>{let u=j/16;return[-6.15+12.6*u,1.27+u**7*.75,s*1.93*(1-u**4.3)*(.8+.2*sin(u*PI))]}),.12)
  rod(g,steel,[-4.6,1.39,s*1.28],[1.78,6.9,0],.035)
  for(let j=0;j<5;j++){
   let x=-5+j*1.54
   add(g,'t',tar,x,.83,s*1.78,.413,.413,.73)
   rod(g,tar,[x,1.41,s*1.74],[x,.78,s*1.78],.029)
  }
 }
 box(g,paint,-6.13,.23,0,.19,2.05,3.17)
 box(g,0x6c6d61,-1.72,1.15,0,8.92,.21,2.66)
 box(g,chalk,.68,1.99,0,3.82,1.54,2.89)
 box(g,0x1b3d4c,1.15,3.28,0,2.94,1.14,2.75,iron)
 box(g,paint,1.15,3.89,0,3.42,.25,3.14)
 for(let s of sides){
  for(let j=0;j<4;j++)box(g,chalk,-.34+j,3.28,s*1.39,.114,1.25,.117)
  cyl(g,tar,-1.93,2.43,s*.91,.29,2.64,.29)
  cyl(g,vermilion,-1.93,3.26,s*.91,.304,.48,.304)
 }
 rod(g,steel,[1.37,3.94,0],[1.44,7.21,0],.085)
 box(g,chalk,1.44,6.14,0,.33,.19,1.45)
 egg(g,cream,1.44,7.21,0,.13,.13,.13,lit)
 person(g,-3.51,1.3,-.5,.97,brass)
 return g
}
function harbour(p){
 takeoff(p)
 let g=near(p,262,1,3027,1710)
 pontoon(g,286,3009,118)
 for(let i=0;i<3;i++){
  let x=242+34*i
  pontoon(g,x,3029,38,true)
  for(let s of sides){
   let q=aircraft(g,pick([0xedb722,0x1b5c72,vermilion,0x20528d]))
   q.position.set(x+8.16*s,0,3032);q.rotation.y=-1.51
  }
  person(g,x,.78,3014,.99,brass)
  person(g,x+.32,.78,3037,1,ink)
 }
 timbers(g,[265,.8,3008],[345,5.56,3008],2.62,2.62,0x9a9a91,iron)
 for(let i=0;i<32;i++)person(g,r(236,314),.79,r(3008,3010),r(.87,1.05))
 // A boom in tow. The half-hitch takes up slack over the first three seconds.
 let tug=ship(p,vermilion,true),raft=group(p),wake=group(p)
 for(let j=0;j<31;j++){
  let z=(j-15)*.53
  for(let k=0;k<3;k++){
   let x=(k-1)*13+r(-.31,.31)
   rod(raft,pick([0x80593e,0x805d40,0x674e34,0x705344]),[x-6.21,.09,z],[x+6.22,.09,z],r(.231,.266),'wood','c')
  }
 }
 for(let s of sides){
  for(let j=0;j<3;j++){
   let x=(j-1)*13
   rod(raft,0x856340,[x-6.52,.15,8.36*s],[x+6.52,.15,8.36*s],.34,'wood')
  }
  rod(raft,tar,[26,.26,0],[19,.38,8.26*s],.093)
  for(let j=0;j<95;j++){
   let a=r(-56,5),w=r(.33,1.32)
   add(wake,'e',pick([0x8ab5bc,0xbcdad9,0x6f96a0]),a,.019,s*(2.5+(5-a)*.24+r(-1,1)),w*1.92,.114,w,'foam',[0,.23*s,0])
  }
 }
 let rope=grid(p,5,25,(u,v)=>[u,1,v],0x352d24)
 rope.frustumCulled=false
 animate(tug,t=>{
  let a=(t-127)*.0155,x=-71+189*sin(a),z=2726+151*(1-cos(a)),theta=atan2(-151*sin(a),189*cos(a)),b=.83+.74*cos((t-124)*1.07)
  tug.position.set(x,.033*sin(1.61*t),z);tug.rotation.y=theta
  wake.position.set(x,0,z);wake.rotation.y=theta
  raft.position.set(x-(58-b)*cos(theta),.032*sin(t*.8),z+(58-b)*sin(theta));raft.rotation.y=theta
  let P=rope.geometry.attributes.position
  for(let j=0;j<=25;j++)for(let k=0;k<=5;k++){
   let u=j/25,d=8+(24-b)*u,w=.077*sin(k*TAU/5)
   P.setXYZ(j*6+k,x-d*cos(theta)+w*sin(theta),1.67-u*1.37-.91*b*sin(PI*u)+.08*cos(k*TAU/5),z+d*sin(theta)+w*cos(theta))
  }
  P.needsUpdate=true
 })
 // Transient dock traffic, mooring buoys and day marks.
 for(let i=0;i<17;i++){
  let x=r(-290,302),z=r(3049,3250)
  if(abs(x)<90||abs(z-3136)<20||abs(z-3176)<13)continue
  let col=i%2?vermilion:verdigris
  cyl(p,col,x,.54,z,.91,1.26,.91,iron)
  cyl(p,chalk,x,.66,z,.94,.37,.94)
  cyl(p,col,x,1.93,z,.19,2.02,.19,iron)
  egg(p,cream,x,3.01,z,.23,.26,.23,lit)
 }
}


// A fishing village assembled around a public planked lane and a still-working net loft.
const paints=[0x87392b,0xa24331,0xc9a975,0x31645e,0x3a5559,0xbcb9a0,0x504139]
const plank=[0x896d53,0x8d7863,0x6c5948,0x8c7355,0x6d5b48,0x877563,0x6f6050]
const buoy=[0xff6721,0xf0ded1,0xcb2e16,0xe6b842,0xe15e2e]
function float(p,x,y,z,col,scale=1){
 let t=scale
 add(p,'e',col,x,y,z,.099*t,.142*t,.099*t,iron)
 cyl(p,0x181f20,x,y+.115*t,z,.047*t,.076*t,.047*t)
 cyl(p,chalk,x,y-.043*t,z,.1001*t,.038*t,.1001*t)
}
function lamp(p,x,y,z,len=.83,shade=0x39514b){
 rod(p,0x342b25,[x,y,z],[x,y-len,z],.013)
 cyl(p,shade,x,y-len,z,.082,.17,.082,iron)
 cone(p,shade,x,y-len-.055,z,.218,.142,.218,iron)
 egg(p,0xffcf76,x,y-len-.149,z,.099,.111,.099,lit)
}
function boxload(p,x,y,z,c,count=1,fish=false){
 for(let j=0;j<count;j++){
  let v=y+.26*j
  box(p,c,x,v+.11,z,.759,.227,.506,'base')
  for(let k of sides){
   box(p,c,x+k*.377,v+.226,z,.034,.061,.54)
   box(p,c,x,v+.226,z+k*.254,.783,.063,.03)
   box(p,tar,x+k*.383,v+.169,z,.016,.052,.183)
   for(let i=0;i<5;i++)box(p,c,x+(i-2)*.155,v+.096,z+k*.255,.02,.189,.025)
  }
 }
 if(fish){
  let yy=y+.26*count
  box(p,0xb4bfc0,x,yy-.023,z,.72,.036,.45)
  for(let j=0;j<39;j++)rock(p,pick([0x85adb1,0xcbe4e8,0xe1ebed]),x+r(-.32,.32),yy,z+r(-.19,.19),.045,.033,.035,iron,[j,.6,j*.7])
  for(let k=-1;k<=1;k++){
   let zz=z+k*.138
   egg(p,0xb9c9c7,x+.027,yy+.056,zz,.292,.057,.058,iron)
   egg(p,0x335661,x+.017,yy+.073,zz-.018,.268,.044,.052,iron)
   for(let s of sides)egg(p,0x39545b,x-.274,yy+.055,zz+s*.037,.081,.019,.024,iron,[0,.51*s,0])
   egg(p,tar,x+.25,yy+.093,zz+.02,.014,.01,.015)
  }
 }
}
function pot(p,x,y,z,col){
 for(let i=0;i<3;i++)wreath(p,x,y+.025+i*.16,z,.445,.014,col,'base',0,TAU,15)
 for(let i=0;i<17;i++){
  let a=i*TAU/17,b=a+.32
  let u=[x+.442*cos(a),y+.023,z+.442*sin(a)],v=[x+.44*cos(b),y+.345,z+.44*sin(b)]
  rod(p,col,u,v,.0063)
  rod(p,col,v,[x+.455*cos(b+.34),y+.023,z+.455*sin(b+.34)],.006)
  rod(p,col,v,[x+.213*cos(a),y+.18,z+.213*sin(a)],.006)
 }
}
function gable(p,X,Y,Z,w,d,h,rise,c,metal,open=false){
 let theta=Math.atan2(rise,w/2)
 for(let s of sides){
  box(p,metal,X+s*w*.25,Y+h+rise*.5,Z,Math.hypot(w*.5,rise)+.91,.185,d+.84,iron,[0,0,-s*theta])
  box(p,0xeee3c2,X+s*(w*.5+.35),Y+h-.131,Z,.19,.29,d+.87,'wood')
  for(let f of sides)timbers(p,[X+s*(w*.5+.42),Y+h-.19,Z+f*(d*.5+.43)],[X,Y+h+rise,Z+f*(d*.5+.43)],.25,.21,0xd3c8ac)
  for(let j=0;j<31;j++){
   let dx=(j/31-.5)*w
   box(p,c,X+dx,Y+h+rise*.48*(1-abs(2*dx/w)),Z+s*d*.5,w/31+.011,max(.04,rise*(1-abs(2*dx/w))),.154,'wood')
  }
  if(!open)box(p,c,X+w*.5*s,Y+h*.5,Z,.158,h,d,'wood')
  for(let j=0;j<14;j++){
   let zz=Z+d*(j/13-.5)
   timbers(p,[X+(w*.5+.43)*s,Y+h-.061,zz],[X,Y+h+rise+.137,zz],.071,.055,0x897d70,iron)
  }
 }
 box(p,metal,X,Y+h+rise+.111,Z,.26,.219,d+.84,iron)
}
function gull(p,x,y,z,a){
 let g=group(p,x,y,z);g.rotation.y=a
 for(let s of sides){
  rod(g,brass,[s*.047,0,.06],[s*.047,.136,.02],.009)
  rod(g,brass,[s*.047,.013,.029],[s*.047,.006,.11],.013)
  egg(g,0xabb6b7,s*.069,.189,-.034,.049,.076,.19,'base',[.207,0,0])
  egg(g,tar,s*.063,.221,-.197,.032,.042,.119,'base',[.35,0,0])
 }
 egg(g,white,0,.171,0,.098,.112,.192)
 egg(g,white,0,.29,.131,.076,.076,.094)
 for(let s of sides)egg(g,ink,.062*s,.31,.169,.009,.01,.01)
 rod(g,0xd48e24,[0,.284,.174],[0,.269,.307],.018)
}
function market(g,detail,x,z,s,j){
 let wall=pick(paints),w=r(9.1,12.86),d=r(8.4,11.6),h=pick([4.5,6.25,5.09,7.34]),rise=r(1.8,3.51),front=z+s*.015
 gable(g,x,0,z-s*d*.5,w,d,h,rise,wall,pick([0x535b5a,0x4f5250,0x923e2e,0x354743]))
 box(g,wall,x,.5*h,z-s*d,w,h,.187,'wood')
 box(g,0x493a31,x,3.14,z-s*d*.5,w,.31,d)
 for(let k of sides){
  let u=x+k*(w/2-.149)
  box(g,0xcfc7ae,u,1.62,z,.275,3.24,.26,'wood')
  box(g,wall,u-k*.62,h*.5,z,1.41,h,.193,'wood')
  box(g,0x463327,u,1.49,z+1.88*s,.17,3,.169,'wood')
  timbers(detail,[u,2.16,z+1.89*s],[u,2.97,z+.99*s],.092,.095)
  rod(detail,zinc,[u,2.62,z+.24*s],[u,2.71,z+1.83*s],.024)
  if(j%2)for(let i=0;i<4;i++){
   let v=i*.22
   float(detail,u+.127,2.05-v,z+1.88*s,pick(buoy),.97)
  }
 }
 box(g,wall,x,(h+3.06)*.5,z,w,h-3.06,.189,'wood')
 box(g,0x5b4537,x,2.88,z+s*1.02,w+.23,.184,2.24,'wood',[.16*s,0,0])
 let canopy=pick([0xad3323,0x26665c,0x394c5c,0xda9f38])
 for(let k=0;k<27;k++){
  let X=x+w*(k/27-.482)
  box(detail,k%3===0?0xe6dcc1:canopy,X,2.95,z+s*1.12,w/27+.006,.113,2.27,'cloth',[.16*s,0,0])
  box(detail,k%3===0?0xe9dac2:canopy,X,2.61,z+s*2.2,w/27+.002,.249,.047,'cloth')
 }
 for(let k=0;k<floor(w*4);k++){
  let X=x+k*.25-w/2+.127
  box(detail,wall,X,(h+3.18)*.5,z+s*.096,.239,h-3.18,.044,'wood')
 }
 for(let k=-1;k<2;k++){
  let u=x+k*w*.284
  box(g,0x202f35,u,3.91,front+s*.139,2.34,1.26,.111)
  box(detail,fogBlue,u,3.91,front+s*.225,2.31,1.24,.051,glass)
  for(let f of [-1,0,1]){
   box(g,chalk,u,3.91+f*.635,front+s*.243,2.47,.074,.083)
   box(g,chalk,u+f*1.173,3.91,front+s*.243,.083,1.29,.081)
  }
  for(let m=0;m<3;m++){
   box(detail,cedar,u,.52+m*.54,z-s*1.92,2.46,.073,.62,'wood')
   for(let i=0;i<7;i++)cyl(detail,pick([0x364a3d,0x3d6171,0x97522d,vermilion,cream]),u+(i-3)*.29,.742+m*.54,z-s*1.85,.092,.364,.091)
  }
  lamp(detail,u,2.89,z+s*.42,.385)
 }
 let col=pick([0x1b6353,0x37596a,0xf1d29b,0xbb4730])
 box(g,cedar,x,.43,z,6.21,.853,1.06,'wood')
 box(g,0xa79b86,x,.898,z,6.38,.113,1.19,iron)
 for(let i=0;i<6;i++)boxload(detail,x+(i-2.5)*.948,.957,z+s*.14,i%2?col:0xd3cdc3,1,j%3===0)
 for(let i=0;i<2;i++){
  let X=x+(i?2:-2)
  person(g,X,0,z-s*.79,.98,pick([0xe08826,0xe8decd,0x406457]),undefined,s===1?0:PI)
  for(let k=0;k<2;k++)person(g,X+r(-.72,.72),0,z+s*r(1.12,1.94),r(.82,1.07),undefined,undefined,(s>0?PI:0)+r(-.26,.26))
 }
 for(let i=0;i<3;i++)boxload(detail,x-w*.37+i*.79,0,z+s*2.73,col,1+floor(rand()*4),j%2===1)
 let x2=x+w*.405
 if(j%2===0){
  for(let i=0;i<3;i++)pot(detail,x2,.36*i,z+s*2.74,0x2a5947)
  float(detail,x2,1.246,z+s*2.74,vermilion)
 }else{
  cyl(detail,0x49616c,x2,.48,z+s*2.62,.343,.96,.343)
  for(let i=0;i<3;i++)cyl(detail,tar,x2,.25+i*.271,z+s*2.62,.352,.03,.352)
 }
 if(j%3===0)gull(detail,x2+.35,2.825,z+s*2.18,r(-1.2,1.2))
}
function wharf(p){
 let g=local(p,-453,3.25,2924,1830),fine=local(g,0,0,0,208)
 box(g,0x533c2d,-85,-.36,-12.1,202,.54,38.7,'wood')
 for(let i=0;i<53;i++){
  let x=14.52-i*3.85
  for(let j=0;j<10;j++){
   let z=7.16-j*4.18
   cyl(g,0x443933,x,-3.36,z,.258,6.56,.258,'wood')
   if(j%3===0)rod(g,cedar,[x,-3.73,z],[x+3.86,-.69,z],.111,'wood')
  }
  box(g,cedar,x,-.68,-12,.32,.46,38.78,'wood')
 }
 for(let i=0;i<143;i++){
  let z=7.1-i*.27
  for(let j=0;j<24;j++){
   let x=12.5-j*8.21+(i%3)*.57
   box(fine,pick(plank),x,-.064+r(-.003,.002),z,8.186,.122,.259,'wood')
   if(x>-38&&z>-22)for(let k of sides)for(let a of sides)cyl(fine,0x44413c,x+3.97*k,-.003,z+.067*a,.012,.009,.012,iron)
  }
 }
 for(let j=0;j<12;j++){
  let x=-j*15
  if(j>0&&j!==4&&j!==9)market(g,fine,x,-6.14,-1,j)
  if(j!==3&&j!==8)market(g,fine,x-4,-19.26,1,j+3)
  if(j%2===1){
   for(let s of sides){
    let z=-12.81+4.29*s
    cyl(g,cedar,x+7.4,2.92,z,.137,5.87,.137,'wood')
    box(fine,cedar,x+7.4,5.26,z,.149,.132,1.38,'wood')
    for(let i of [-1,0,1])cyl(fine,0x4e777c,x+7.42,5.39,z+.521*i,.063,.18,.063)
    for(let i of [-1,0,1]){
     path(fine,0x242627,Array.from({length:16},(_,t)=>[x+7.4-t*2,5.46-.59*sin(t/15*PI),z+.521*i]),.019)
    }
    for(let k=0;k<3;k++)wreath(fine,x+7.4,.028+k*.043,z,.25+.04*k,.023,0xb49361,'wood')
   }
   let cord=Array.from({length:25},(_,i)=>[x+7.4-i*.44,4.49-.95*sin(i*PI/24),-8.62-i*.35])
   path(fine,tar,cord,.012)
   for(let i=1;i<24;i+=2){
    let [a,b,c]=cord[i]
    cyl(fine,tar,a,b-.069,c,.032,.13,.032)
    egg(fine,0xffc071,a,b-.163,c,.057,.079,.057,lit)
   }
  }
 }
 // Walkers pass the stalls in both directions. Back stairs lead to the float.
 for(let i=0;i<36;i++){
  let x=r(-168,-8),z=pick([-11.2,-14.4])+r(-.54,.53)
  person(g,x,0,z,r(.85,1.05),undefined,undefined,r(-PI,PI))
 }
 for(let i=0;i<3;i++){
  let k=i%2?1:-1,L=8.54+i*11,q=figure(fine,0,0,0,{shirt:[0xe0a236,0x296f76,0xae3e2d][i],pants:0x2a3841,scale:.99})
  animate(q.root,t=>{
   let a=t*.075+i*2.4-9.14
   q.root.position.set(-L-8*sin(a),0,-12.74+1.017*cos(a)+k*.22)
   q.root.rotation.y=atan2(-8*cos(a),-1.017*sin(a));q.walk(8*sin(a)*Math.sign(cos(a)))
  })
 }
 for(let i=0;i<88;i++){
  let x=-rand()*162,z=r(6.4,7.19)
  if(x<-8){
   rod(g,tar,[x,.71,z],[x,-2.38,z],.046)
   float(g,x,-1.52,z+.14,pick(buoy),r(1.51,2.42))
  }
 }
 pontoon(g,-82,14,180,false,-2.51)
 for(let j=0;j<8;j++){
  let x=1-j*22
  let boat=ship(g,pick([vermilion,tar,spruce,0x2e586a]))
  boat.position.set(x,-3.26,18.21)
  animate(boat,t=>{boat.position.y=-3.23+.052*sin(1.62*t+j);boat.rotation.x=.042*sin(1.71*t+j)})
  for(let s of sides)rod(fine,cream,[x+5*s,-2,17.5],[x+8*s,-2.51,15.15],.023)
 }
 for(let x of [-60,-135]){
  timbers(g,[x,-.24,6.44],[x,-2.51,13.4],2.21,.125,0x837868)
  for(let s of sides)rod(g,steel,[x+s,1,6.4],[x+s,-1.54,13.4],.042)
 }
 netloft(g,fine)
 quayLife(fine)
 seal(g)
}


function netloft(shell,p){
 const beam=0x61412b,h=4.65,d=11.87,w=13.54
 gable(shell,0,0,0,w,d,h,2.61,0x7c3c2e,0x4f5d58,true)
 for(let s of sides){
  let z=s*5.92
  box(shell,0x824333,0,4.08,z,w,1.14,.168,'wood')
  box(shell,0x804333,0,.523,z,w,1.046,.172,'wood')
  box(shell,0x523629,0,1.057,z,w,.123,.322,'wood')
  box(shell,beam,0,3.51,z,w,.18,.339,'wood')
  for(let j=0;j<=6;j++){
   let x=-6.72+j*2.24
   box(shell,beam,x,2.32,z,.199,4.64,.273,'wood')
   if(j===6)continue
   box(p,fogBlue,x+1.12,2.28,z,2.1,2.34,.026,glass)
   for(let i=0;i<4;i++)box(p,0xc3b696,x+.56*i,2.28,z,.049,2.42,.164,'wood')
   for(let i=0;i<=3;i++)box(p,0xc3b696,x+1.12,1.1+i*.793,z,2.26,.061,.169,'wood')
  }
  for(let j=0;j<5;j++){
   let x=-6.65+j*3.33
   box(shell,beam,0,h-.3,x*.885,13.53,.24,.23,'wood')
   if(j!==2)timbers(shell,[s*6.65,3.03,x*.885],[s*4.89,4.42,x*.885],.177,.217,beam)
   timbers(shell,[s*6.65,4.48,x*.885],[0,7.2,x*.885],.18,.21,beam)
   timbers(shell,[s*3.8,4.42,x*.885],[s*2.86,5.81,x*.885],.135,.161,beam)
   box(p,0x302921,x,4.31,z-s*.26,.283,.309,.142,iron)
   for(let k of sides)cyl(p,zinc,x+k*.068,4.167,z-s*.261,.025,.066,.025,iron)
  }
  for(let j=0;j<29;j++){
   let z=s*(3.02+j*.102)
   box(shell,pick([0x8b5534,0x845231,0x72452e,0x794c30]),6.69,h*.5,z,.18,h,.098,'wood')
  }
  box(shell,beam,6.61,2.19,s*3.12,.32,4.38,.263,'wood')
  box(shell,0x6a3632,6.83,1.86,s*4.58,.13,3.79,2.61,'wood')
  timbers(p,[6.56,.29,s*3.41],[6.56,3.49,s*5.77],.127,.16)
  box(p,brass,6.49,1.27,s*3.32,.053,.428,.088,iron)
  for(let j=0;j<3;j++)box(p,tar,6.475,.48+j*1.46,s*3.66,.072,.064,.81,iron)
 }
 box(shell,beam,6.68,4.18,0,.312,.491,12,'wood')
 box(shell,0x804132,-6.77,h*.5,1.59,.18,h,8.8,'wood')
 box(shell,0x804132,-6.77,h*.5,-5.54,.18,h,.8,'wood')
 box(shell,0x804132,-6.77,3.67,0,.18,1.96,d,'wood')
 for(let x of [-4,-1.47,1.2,4.08]){
  for(let z of [-2.51,2.51])lamp(p,x,4.31,z,r(.56,.79),0x355446)
  for(let z of [-4.51,0,4.51])box(p,0x544135,x,4.907,z,2.61,.088,.079,'wood')
 }
 for(let i=0;i<4;i++){
  let z=(i-1.5)*.07
  path(p,tar,Array.from({length:24},(_,n)=>[-6.73+n*.567,4.14-.23*abs(sin(n*PI/8)),z-2.54]),.012)
 }
 // Locker wall, half-coils on pins, salt-stained weather gear and floats.
 for(let s of sides){
  for(let j=0;j<7;j++){
   let x=j*1.52-4.8,z=5.49*s
   box(p,beam,x,.53,z,.083,1.05,.52,'wood')
   box(p,0x916b46,x+.758,.98,z,1.532,.111,.615,'wood')
   if(j<6)boxload(p,x+.75,.011,z,pick([0x74513b,0x7a8653,0x3d6c73,0xa6a79c]),2)
   for(let l=0;l<3;l++){
    let X=x+.25+l*.373
    cyl(p,pick([0x225552,0xb0613e,0x716546,0xc6b187]),X,1.213,z,.13,.339,.13,'cloth')
    cyl(p,0x9a7248,X,1.412,z,.053,.091,.053,'wood')
   }
   if(j%2===0){
    let z1=4.98*s
    rod(p,tar,[x,4.45,z1],[x,3.2,z1],.018)
    for(let j=0;j<6;j++)add(p,'t',pick([0x90794d,0x977b45,0x736139]),x,2.87+j*.009,z1+j*.024,.232,.341,.34,'cloth')
    for(let j=0;j<4;j++)float(p,x+.54,3.11-j*.276,z1,pick(buoy),1)
    rod(p,tar,[x+.54,4.24,z1],[x+.54,2.14,z1],.017)
   }
  }
  for(let f of [4.67,-4.21]){
   box(p,beam,f,.42,s*4.31,1.49,.163,.56,'wood')
   for(let k of sides)box(p,beam,f+k*.58,.21,s*4.31,.16,.42,.53,'wood')
  }
 }
 // Twine spindles, threaded needle, enamel mug, pegboard, slat benches.
 for(let [x,z,w] of [[-.48,-1.48,3.19],[-.75,3.18,2.81],[3.42,-3.61,2.3]]){
  for(let s of sides){
   for(let k of sides)box(p,beam,x+s*(w*.5-.14),.417,z+k*.404,.124,.834,.124,'wood')
   box(p,0x845d39,x,.687,z+.415*s,w,.22,.08,'wood')
   box(p,beam,x+s*(w*.5-.16),.19,z,.114,.142,.99,'wood')
  }
  for(let j=0;j<5;j++)box(p,pick(plank),x,.875,z+(j-2)*.211,w+.08,.097,.205,'wood')
  for(let i=0;i<7;i++){
   let u=x-w*.44+i*.21,v=z+Math.sign(z)*r(.08,.33),h=r(.16,.39)
   cyl(p,pick([0x29595f,0xb18053,0xb03b28,0xe0ad51,0x4c604a]),u,.931+h*.5,v,.086,h,.086,'cloth')
   for(let k of [0,h])cyl(p,0xd5b47c,u,.935+k,v,.098,.026,.098,'wood')
   cyl(p,0x433326,u,.951+h,v,.035,.006,.035)
  }
  for(let j=0;j<8;j++)wreath(p,x+.61,.938+.017*j,z-.16,.201+.02*sin(j),.013,0xb38d57,'wood',0,TAU,21)
  path(p,cream,[[x+.62,1.061,z-.34],[x+.35,.932,z-.417],[x-.65,.938,z-.46],[x-1.06,.9,z-.56],[x-1.09,.6,z-.61]],.004)
  cyl(p,chalk,x-.4,1.012,z-.18,.072,.171,.072)
  cyl(p,0x246173,x-.4,1.093,z-.18,.075,.019,.075)
  cyl(p,0x391e13,x-.4,1.105,z-.18,.061,.005,.061)
  add(p,'t',chalk,x-.4,1.018,z-.255,.105,.061,.048,'base',[0,PI*.5,0])
 }
 let shade=0x224e48
 for(let i=0;i<4;i++){
  let x=.71+i*.88
  for(let j=0;j<2;j++)pot(p,x,.36*j,-2.57,shade)
 }
 // Knotted diamond mesh bows under its own weight. The headrope moves with the winch.
 function seine(g,X,Y,Z,w,h,n,m,c){
  function knot(i,j){let u=i/n,v=j/m
   return [X-.064*sin(PI*u)+.088*sin(24*u)*v,Y-h*v-.283*sin(u*PI)+.091*v*sin(u*6),Z+w*(u-.5)+.026*sin(PI*v*2+u*8)]}
  for(let j=0;j<=m;j++)for(let i=j%2;i<=n;i+=2){
   for(let k of sides)if(j&&i+k>=0&&i+k<=n)rod(g,c,knot(i,j),knot(i+k,j-1),.0062)
   if(!j&&i%4===0){
    let [x,y,z]=knot(i,j)
    add(g,'e',i%8?0xef6a29:0xf8cf7a,x,y,z,.063,.057,.121)
    rod(g,tar,[x,y,z-.028],[x,y,z+.028],.069)
   }
  }
  for(let j of [0,m])path(g,j?0x403f34:0xbc8857,Array.from({length:n+1},(_,i)=>knot(i,j)),.021,'cloth')
 }
 let sheet=group(p,0,0,0)
 seine(sheet,3.53,2.15,.07,4.91,1.78,62,36,0x164b46)
 for(let z of [-3.95,3.95])seine(p,.03,3.86,z,1.58,2.09,24,36,0x235954)
 for(let s of sides){
  let z=2.47*s+.07
  box(p,tar,3.51,4.11,z,.141,.473,.079,iron)
  cyl(p,0xc59048,3.51,3.93,z,.152,.106,.152,iron,[0,0,PI/2])
  let end=group(p,3.51,4.061,z)
  rod(end,0xb8995c,[0,-1.924,0],[0,0,0],.021,'cloth')
  animate(end,t=>{let v=ss(0,1.72,t-operatedAt[15]);end.scale.y=1-.689*(operated[15]?v:1-v)})
  rod(p,0xa88757,[3.51,4.041,z],[.61,3.83,1.78],.017,'cloth')
 }
 // Large spoked handwheel and iron winch bed face the operator.
 let wheel=group(p,.28,1.151,1.93)
 for(let z of [1.58,2.23]){
  box(p,0x2c4948,.75,.095,z,1.24,.182,.136,iron)
  for(let k of sides)timbers(p,[.75+k*.47,.14,z],[.75,1.18,z],.089,.117,0x32534d,iron)
 }
 rod(p,tar,[.2,1.15,1.93],[1.15,1.15,1.93],.063,iron)
 for(let k of sides)cyl(p,0x245651,.8+k*.244,1.151,1.93,.352,.064,.352,iron,[0,0,PI*.5])
 for(let j=0;j<23;j++)cyl(p,0x99875d,.58+j*.0195,1.151,1.93,.207+.013*sin(j*.69),.019,.207,'cloth',[0,0,PI*.5])
 rod(p,0xb6935c,[.66,1.23,1.72],[.61,3.83,1.78],.017,'cloth')
 add(wheel,'t',0xbc361b,0,0,0,.456,.456,.456,iron,[0,PI*.5,0])
 cyl(wheel,brass,0,0,0,.093,.197,.093,iron,[0,0,PI*.5])
 for(let j=0;j<8;j++){
  let a=j*PI/4
  rod(wheel,0xb3361a,[0,0,0],[0,.45*sin(a),.45*cos(a)],.017,iron)
 }
 rod(wheel,0x815536,[0,.411,0],[-.212,.411,0],.038,'wood','c')
 let worker=figure(p,3.13,0,-.24,{yaw:.85,shirt:0xf4ab2e,pants:0x1c3643,hairStyle:'crop',skin:0xb9825f,hair:0x3b271a})
 egg(worker.head,0xb34423,0,.105,-.014,.116,.117,.137,'cloth')
 cyl(worker.head,0xd45124,0,.068,-.003,.129,.051,.132,'cloth')
 for(let k of sides){
  worker.leg(k,[k*.139,.49,.086],[k*.19,0,k*.128])
  rod(worker.root,0x28404a,[.172*k,1.46,.035],[.135*k,1.1,.146],.027,'cloth')
 }
 egg(worker.root,0x214551,0,1.065,.058,.226,.248,.143,'cloth')
 animate(wheel,t=>{
  let a=ss(0,1.72,t-operatedAt[15]),lift=operated[15]?a:1-a
  wheel.rotation.x=lift*TAU*1.16
  sheet.position.y=1.334*lift+.008*sin(t*1.67);sheet.rotation.z=.007*sin(t*1.87)
  let phase=sin(t*3.27), pull=.065*phase
  worker.head.rotation.set(.244+.112*lift+.047*phase,-.48+.146*sin(t*2.28),.021*sin(t))
  worker.arm(-1,[-.21,1.171,.207],[-.093,1.153+lift*.49,.552+pull])
  worker.arm(1,[.235,1.217,.225],[.117,1.369+.134*lift+pull,.412])
 })
}
// A harbour seal comes back under the floor, tilts its head and studies the visitor.
function seal(g){
 let q=local(g,5.61,-3.19,7.63,160),skull=group(q,0,.184,0)
 egg(q,0x4c504b,0,-.284,-.115,.224,.526,.249,'base',[.3,0,0])
 egg(skull,0x696b60,0,0,0,.201,.197,.219,'base')
 for(let s of sides){
  egg(skull,0x2b2c29,.111*s,.036,.147,.043,.041,.045)
  egg(skull,0x0d1011,.111*s,.041,.167,.035,.037,.036,iron)
  egg(skull,0xd5e1e1,.098*s,.057,.196,.005,.005,.004,lit)
  egg(skull,0xa59c84,.054*s,-.025,.181,.077,.069,.078)
  egg(skull,0x191b19,.026*s,.012,.244,.021,.024,.016,'base',[0,0,.82*s])
  for(let i=0;i<12;i++){
   let x=s*r(.064,.113),y=r(-.061,-.009)
   egg(skull,0x363630,x,y,.239,.006,.005,.006)
   path(skull,0xe3d5b7,[[x,y,.239],[x+.085*s,y-.006,.304],[x+.162*s,y+r(-.049,.027),.328]],.0011)
  }
 }
 for(let i=0;i<64;i++){
  let a=r(-PI,PI),b=r(.18,1.39)
  egg(skull,pick([0x57574d,0x8d8e80,0x41443e]),.191*sin(a)*cos(b),.184*sin(b),.207*cos(a)*cos(b),.012,.011,.011)
 }
 for(let i=0;i<42;i++){
  let a=TAU*rand(),d=r(.205,.57)
  add(g,'e',0xa1bfbd,5.61+d*cos(a),-3.244,7.63+d*sin(a),.013,.003,.021,'foam')
 }
 animate(q,t=>{q.position.y=-3.22+.044*sin(t*2.11)-.78*gauss(mod(t-123,12)-8,1.45)
  skull.rotation.z=.25*sin(t*1.43);skull.rotation.y=.22*cos(t*1.69)+.084})
}


// The spawning channel. All coordinates within the rapids are relative to the lower pool.
const fallX=-114,fallZ=1880,fallY=7.425
function sockeye(p,l,alive=true){
 let g=group(p),tail=group(g,0,0,.201)
 g.scale.setScalar(l/.697)
 let fish=grid(g,21,31,(u,v)=>{
  let a=TAU*u,z=-.32+.625*v,w=sin(v*PI)**.62*(1.24-.65*v),x=.055*w*cos(a)
  let y=.087*w*sin(a)+.054*gauss(v-.41,.215)-.008*v
  let col=v<.212?(sin(a)<-.33?0x9b9d74:0x575e37):sin(a)>.8?0x8e2419:sin(a)<-.84?0xe27552:v>.81?0x7a281d:0xdf3723
  return [x,y,z,col]
 },0xe14732,iron)
 let base=fish.geometry.attributes.position.array.slice()
 for(let s of sides){
  egg(g,0x8b8451,.024*s,.023,-.264,.022,.042,.046)
  egg(g,0xeeb85f,.039*s,.033,-.246,.013,.013,.014)
  egg(g,0x070a0a,.047*s,.033,-.249,.009,.009,.009)
  rod(g,0x212020,[.019*s,.002,-.312],[.049*s,-.004,-.227],.004)
  egg(g,0x7d432f,.051*s,-.026,-.113,.013,.025,.066,'base',[.41,.23*s,0])
  egg(tail,0x66392f,0,s*.036,.108,.009,.026,.081,'base',[-s*.53,0,0])
 }
 egg(g,0x743226,0,.112,.023,.012,.042,.061,'base',[.48,0,0])
 egg(tail,0x4b3734,0,.042,-.017,.011,.026,.027)
 return [g,t=>{
  let a=.067*sin(t)
  tail.position.x=a*ss(-.065,.328,.201);tail.rotation.y=.39*sin(t+.32)
  let P=fish.geometry.attributes.position
  for(let i=0;i<P.count;i++)P.array[i*3]=base[i*3]+a*ss(-.065,.328,base[i*3+2])
  P.needsUpdate=true
 }]
}
function bear(p){
 let q=group(p,1.293,.542,.47),fur=0x44372d,dark=0x322c29,hands=0x534336,snout=0x9a6848
 let head=group(q,-.691,.732,0),paw=group(q,-.388,.597,.246)
 egg(q,fur,.117,.685,0,.713,.464,.387,'cloth',[0,0,.16])
 egg(q,dark,.427,.662,0,.42,.47,.399,'cloth')
 egg(q,fur,-.403,.769,0,.398,.397,.341,'cloth',[0,0,.31])
 egg(head,dark,0,.01,0,.275,.261,.251,'cloth')
 egg(head,snout,-.186,-.072,0,.229,.126,.146,'cloth',[0,0,.22])
 egg(head,0x161413,-.374,-.065,0,.082,.064,.088,iron)
 egg(head,0x533423,-.227,-.164,0,.137,.051,.102)
 for(let s of sides){
  egg(head,fur,.009,.209,.171*s,.077,.098,.069,'cloth')
  egg(head,0x73513b,-.032,.213,.194*s,.051,.05,.027)
  egg(head,0x0a0908,-.189,.069,.148*s,.028,.027,.031,iron)
  egg(head,cream,-.206,.077,.173*s,.005,.006,.006,lit)
  let z=s*.217
  egg(q,dark,.445,.4,z,.239,.391,.203,'cloth',[0,0,-.07])
  egg(q,fur,.349,.096,z,.218,.125,.141,'cloth')
  for(let j=0;j<5;j++)egg(q,hands,.179,.065,z+.047*(j-2),.069,.067,.038)
 }
 egg(q,fur,-.347,.385,-.183,.167,.39,.146,'cloth')
 egg(q,hands,-.425,.085,-.194,.186,.094,.137)
 egg(paw,fur,-.145,-.147,0,.146,.321,.138,'cloth',[0,0,-.65])
 egg(paw,dark,-.369,-.32,0,.252,.139,.125,'cloth',[0,0,.36])
 egg(paw,hands,-.552,-.417,0,.124,.112,.105,'cloth')
 for(let i=-2;i<=2;i++){
  egg(paw,0x413326,-.609,-.464,i*.046,.063,.049,.036)
  rod(paw,0x95877a,[-.639,-.47,i*.046],[-.699,-.499,i*.046],.011)
 }
 for(let j=0;j<173;j++){
  let a=r(-.75,1.31),b=r(0,TAU)
  let u=.118+.679*sin(b)*cos(a),v=.701+.45*sin(a),w=.373*cos(b)*cos(a)
  rod(q,pick([0x302720,0x32291f,0x2b241f]),[u,v,w],[u+.018,v-.032,w*1.042],.003)
 }
 let shake=group(p)
 let spray=cloud(shake,96,[0xc4e6eb,0xe4f8f9,0x759cb0],'foam',(put,i,t,a,b,c,d)=>{
  let f=t-.21*a
  put(i,.48+(b-.59)*1.28*f,.806+f*(1.16+c*1.55)-4.91*f*f,.673+(d-.4)*f*1.71,.005+a*.015,.009+a*.019,.006+a*.011)
 })
 animate(q,t=>{
  let dt=mod(t-127+1.84,3.68)-1.84,swipe=gauss(dt-.117,.201),tremble=gauss(dt-.56,.232)
  head.rotation.z=.294+.31*swipe+.068*cos(t*2.7);head.rotation.y=.56+.25*sin(dt*2.7)
  head.position.y=.793-.11*swipe+.04*sin(t*3.08)
  paw.rotation.z=-.2+.539*swipe-.32*tremble+.241*tremble*sin(dt*41)
  paw.position.y=.602-.28*swipe-.043*tremble
  paw.rotation.x=.129+.184*tremble*sin(dt*52)
  shake.visible=dt>.19&&dt<.91;spray(shake.visible?dt-.19:0)
 })
}
function salmonRun(p){
 // At the foot of a hanging trough the stream braids around willow and cobble bars.
 grid(p,47,308,(u,v)=>{
  let z=1410+469.912*v,x=stream(z)+(u-.5)*width(z)*2.33
  return [x,run(z)+.047*sin(v*303+u*8),z]
 },0x246975,water)
 grid(p,49,197,(u,v)=>{
  let z=1880.24+275*v,x=stream(z)+(u-.5)*width(z)*2.31
  return [x,run(z)+.027*sin(v*138+u*9)+.015,z]
 },0x17616a,water)
 let mid=near(p,-106,6,1856,930)
 for(let [z0,len,w,o,k] of [[2129,89,24,.026,38],[2080,45,8,.029,-17],[2118,52,18,.021,-74],[2038,41,5,.031,11],[1973,29,4,.061,3],[1829,62,5,.032,-6],[1682,87,6,.043,6],[1613,43,4,.062,-7]]){
  let bar=t=>{let z=z0+t*len;return [stream(z)+sin(t*len*o)*w*.68+k,run(z),z]}
  grid(p,19,35,(u,v)=>{
   let [x,y,z]=bar(v*2-1),h=sin(PI*v)*sin(PI*u),a=(u-.5)*w*2.38*pow(max(.001,sin(v*PI)),.53)
   return [x+a,y-2.38+4.98*h+wave(x+a,z,7)*.66,z,h>.54?0x63703d:0x777369]
  },cedar,'terrain')
  for(let i=0;i<232;i++){
   let t=r(-.96,.96),[x,y,z]=bar(t),s=r(-.86,.86),d=cos(t*PI*.5)*cos(s*PI*.5)
   let h=y-2.53+d*4.91
   if(d>.64&&jitter(i)<.44){
    add(mid,'bcCedar0',pick([fir,0x294b3a,0x46633a]),x+s*w,h,z,1.12,5+4*rand(),1.12,'leaf')
   }else rock(mid,pick([0x514d48,0x6c6556,0x4b5555]),x+s*w,h,z,r(.1,.49),r(.14,.46),r(.12,.49),'terrain',[t,i,s])
  }
  function jitter(i){return hash(i,z0)}
 }
 for(let i=0;i<3120;i++){
  let z=r(1496,2170),a=sign()*width(z)*r(.76,1.14),x=stream(z)+a,y=height(x,z)
  let w=r(.26,1.57)
  rock(mid,pick([0x4d524b,0x3c433c,0x4b514d,0x6b6351]),x,y-.29,z,w,w*r(.44,1.14),w*.88,'terrain',[r(-1,1),i*.76,-.16])
  if(y<run(z)&&y+w>run(z)&&Math.hypot(x+138,z-1880)>13)add(mid,'e',0x80a3a8,x,run(z)+.025,z+w*.8,w*.16,.021,w*.63,'foam')
 }
 let g=local(p,fallX,fallY,fallZ,570),q=local(g,0,0,0,130)
 // Undercut lip, aerated plunge pool and loose riprap at its foot
 for(let i=0;i<70;i++){
  let x=-21+i*.604,h=1.14+.067*sin(x*2)
  rock(g,pick([0x353731,0x474644,0x414c45]),x,-.172,-.755,.84,1.54,1.01,'terrain',[.11,x,.073])
  if(abs(x)<2.4)continue
  if(rand()<.41)rock(g,0x37413d,x,1.136,-.315,.374,r(.163,.86),.64,'terrain',[.52,x,.25])
  if(rand()<.44)rock(g,0x36413d,x,-.181,1.31,.77,r(.43,1.51),.86,'terrain',[.72,x,.27])
 }
 grid(g,490,29,(u,v)=>{
  let x=-21+42*u,f=sin(19*x+v*3)*.018+sin(7*x)*.084
  return[x,1.345-1.46*v*v+f,-.136+.708*v+f*.91,0x589496]
 },0x61989b,water)
 for(let i=0;i<350;i++){
  let x=r(-20.8,20.8),w=r(.0025,.012),e=.085*sin(7*x)
  let pts=Array.from({length:8},(_,j)=>{let t=j/7;return [x+.087*sin(11*x)*t+.03*sin(x*31+j*.88),1.35-1.41*t*t+e,-.163+.79*t+e+.13*w+.036*sin(42*x+j)]})
  path(g,pick([0x91b2ba,0x709197,0x9dbbc1,0x547e86]),pts,w,'foam')
 }
 for(let i=0;i<836;i++){
  let x=r(-20,20),z=r(.37,1.57),w=r(.024,.079)
  add(g,'e',pick([0xa7cecf,0x749fa1,0xdcdee1]),x,r(.02,.176),z,w*1.62,w*.58,w*1.85,'foam',[.07,r(-.2,.2),.01])
 }
 let cascade=cloud(q,640,[0xabc7c4,0xe0f0e7,0x8eb8bf],'foam',(put,i,t,a,b,c,d)=>{
  let u=mod(a+1.64*t,1),s=.002+.009*c
  put(i,(b-.5)*10,1.44-u*u*1.57+.117*c,.12+.74*u+.122*d,s,s*(1+2.96*u),s)
 })
 let spray=cloud(q,572,[0xbfd4d9,0xd7e7eb,0x8dabb1],'foam',(put,i,t,a,b,c,d)=>{
  let u=mod(a+1.57*t,1),s=.002+.006*c
  put(i,(b-.5)*7,u*(1-u)*1.98*d,.62+u*c*1.34,s,s*1.13,s)
 })
 animate(q,t=>{cascade(t);spray(t)})
 for(let j=0;j<8;j++){
  let [fish,waveTail]=sockeye(q,j?r(.499,.648):.697),X=j?(j%2===1?-1:1)*r(2.5,12.36):-.568,delay=j*.471
  let ripples=group(q)
  for(let i=0;i<37;i++){
   let a=i/37*TAU
   add(ripples,'e',0xe8eee9,.29*cos(a),.049,.29*sin(a),.062,.037,.049,'foam')
  }
  animate(fish,t=>{
   let dt=mod(t-127+1.84-delay,3.68)-1.84,u=(dt+.378)/.934
   let y=max(-1.66,-.197+7.85*u-6.82*u*u),z=1.905-2.925*u
   fish.position.set(X+.059*sin(dt*11),y,z)
   fish.rotation.x=Math.atan2(7.85-13.64*u,2.925)
   fish.rotation.y=.167*sin(t*7.68+X)
   fish.rotation.z=.168*sin(dt*12+delay)
   waveTail(24.86*dt+.87+2.75*gauss(dt+.283,.069))
   let a=dt<.107?dt+.39:dt-.446
   ripples.visible=a>0&&a<.62
   ripples.position.set(X,dt<.107?0:1.344,dt<.107?1.88:-.76)
   ripples.scale.set(.5+a*2,max(.01,1-a*1.6),.5+a*2)
  })
 }
 for(let j=0;j<469;j++){
  let z=r(1607,2070),x=stream(z)+r(-.76,.76)*width(z),y=run(z)-r(.1,.42)
  add(mid,'e',pick([0xb14132,0x8b4434,0x626d63,0xa32e1f]),x,y,z,.056,.082,.32,iron,[0,.37*cos(z*.01),.1])
  add(mid,'e',0x455237,x-.036,y,z-.249,.049,.066,.083)
 }
 rock(q,0x494845,1.441,-.02,.59,1.24,.749,.894,'terrain',[.023,.33,.06])
 rock(q,0x525940,1.61,.14,.45,.84,.57,.8,'terrain',[.22,.58,.081])
 rock(q,0x414334,.947,.096,.361,.656,.581,.735,'terrain',[.19,1.86,.041])
 bear(q)
 rainforest(g)
}


// Under the cedar canopy, a cut log supports sword ferns, mycelium and a spotted Ariolimax.
const logY=10.39
function frond(p,base,angle,length,high,down,n,c){
 let [x,y,z]=base,dx=cos(angle),dz=sin(angle)
 function point(u,s=0,w=0,lift=0){
  let x1=length*u+s*w*.33,z1=w*s
  return [x+x1*dx-z1*dz,y+high*u+down*u*(1-u)+lift,z+x1*dz+z1*dx]
 }
 path(p,c,Array.from({length:n+1},(_,i)=>point(i/n)),length*.0051,'leaf')
 for(let k of sides){
  for(let j=2;j<n;j++){
   let t=(j+.177*k)/n,a=point(t),w=length*.137*pow(sin(t*PI),.72)*(.8+.31*rand())
   let b=point(t,k,w,w*(-.32+.43*sin(j*.65))),D=V(...b).sub(V(...a)),m=V(...a).lerp(V(...b),.5)
   add(p,'e',new T.Color(c).multiplyScalar(.81+rand()*.36),...m.toArray(),.014*length,.003*length,D.length()*.592,'leaf',new T.Quaternion().setFromUnitVectors(Z,D.normalize()))
  }
 }
 return point(1)
}
function rainforest(g){
 let p=local(g,-24,logY-fallY,0,145),stand=[]
 // Uneven fluting and a buttressed footing distinguish the old trees from the young stand.
 for(let j=0;j<92;j++){
  let z=r(-42,17),x=j%2?r(-2.5,8.1):r(-18,-1.83),w=r(.46,1.54),h=r(26,49)
  let X=x-138,Z=z+1880,y=height(X,Z)-logY
  if(abs(x)<5.1&&abs(z)<4.09||y< -2.12||abs(X-stream(Z))<width(Z)+1)continue
  if(Math.hypot(x,z)<30)stand.push([x,y,z,w,h])
  rod(p,0x583c2c,[x,y-4,z],[x+.71,y+h,z-.43],w,'wood','c')
  for(let k=0;k<12;k++){
   let a=k*TAU/12,b=r(.76,1.01),v=x+w*b*sin(a),u=z+w*b*cos(a)
   rod(p,pick([0x453024,0x654633,0x523324,0x3d3429]),[v,y-.88,u],[v+.44,y+h*.68,u-.35],w*r(.075,.2),'wood')
   if(Math.hypot(x,z)>=30)rod(p,0x503725,[v,y+2.66,u],[x+w*2.21*sin(a),y-2.02,z+w*2.21*cos(a)],w*.23,'wood')
  }
  add(p,'bcCedar1',0x2d4e37,x,y+h*.33,z,w*4.6,h*.83,w*4.6,'leaf')
  for(let k=0;k<13;k++){
   let a=rand()*TAU,Y=y+h*r(.13,.61),R=r(2,6)
   rod(p,0x493325,[x,Y,z],[x+R*cos(a),Y+1,z+R*sin(a)],r(.041,.163),'wood')
   if(k%3)rock(p,0x234c34,x+R*cos(a),Y+1,z+R*sin(a),1.51,.52,1.48,'leaf')
  }
 }
 for(let i=0;i<48;i++){
  let x=r(-7,5),z=r(-5,4),y=height(x-138,1880+z)-logY
  if(y<-2.3||abs(x)<1.4&&abs(z)<1.5)continue
  for(let j=0;j<6;j++)frond(p,[x,y-.09,z],r(-PI,PI),r(.3,.96),r(.18,.51),r(.48,1.31),12,pick([0x37582a,0x496429,0x436332]))
 }
 let q=local(p,0,0,0,21)
 // Peeling longitudinal bark scales cross the cylindrical log, a wet ridge catching sky light.
 grid(p,78,170,(u,v)=>{
  let x=-4.31+8.28*v,a=u*TAU,d=.571+.015*sin(a*36+x*1.6)+.008*sin(a*83+x*5)+.018*wave(x*4,u*160,1)
  let flat=ss(.36,.12,abs(sin(a)))*ss(2,1.6,abs(x))
  return [x,d*cos(a)-.571-flat*(d-.57),d*sin(a),pick([0x483022,0x573522,0x493224,0x5f4131])]
 },cedar,'wood')
 for(let k of sides){
  let x=k>0?3.97:-4.31
  rod(p,0x8b5d39,[x-.004,-.57,0],[x+.004,-.57,0],.57,'wood','c')
  for(let j=0;j<18;j++)add(p,'t',0x604035,x+.005*k,-.57,0,.032+j*.028,.032+j*.028,.028,'wood',[0,PI/2,0])
 }
 for(let i=0;i<1200;i++){
  let x=r(-.49,.49),z=r(-.32,.32),y=sqrt(.57**2-z*z)-.571
  let col=pick([0x55331d,0x70432a,0x5b3925,0x3a251c,0x825738,0x734a2c])
  let th=abs(z)<.026?.001:r(.0011,.0081)
  rock(q,col,x,y+.0008,z,r(.007,.066),th,r(.0018,.0086),'wood',[z*1.42,r(-.126,.135),r(-.039,.039)])
  if(i%7===0)egg(q,0x88b1b7,x,y+th*.81,z,.0018,.0014,.0018,'glass')
 }
 for(let i=0;i<490;i++){
  let x=r(-1.52,1.46),z=r(-.47,.51),y=sqrt(.57**2-z*z)-.575
  if(abs(x)<.124&&z>-.048&&z<.17)continue
  let w=r(.036,.133)
  add(q,'e',pick([0x2c572e,0x355124,0x446027,0x537128]),x,y,z,w,w*.241,w*.42,'leaf',[z*1.47,.14,.04])
 }
 for(let i=0;i<1120;i++){
  let x=r(-.25,.22),z=r(-.12,.152),y=sqrt(.57**2-z*z)-.569
  if(abs(x)<.12&&z>-.028&&z<.131)continue
  let u=r(.001,.004),h=u*r(1,4)
  add(q,'e',pick([0x91ac48,0x556e20,0x699737,0x476b2a,0x567526]),x,y+h,z,u,h,u,'leaf',[r(-1,1),r(-.3,.3),r(-1,1)])
 }
 for(let i=0;i<13;i++){
  let x=i%2?-.136-r(.006,.08):.163+r(0,.07),z=r(-.13,-.041),h=r(.026,.084),y=sqrt(.57**2-z*z)-.576
  rod(q,0xddbd91,[x,y,z],[x+.011,y+h,z],.0031,'base','c')
  egg(q,pick([0xdc8e3d,0xb16c2e,0xc78743]),x+.011,y+h,z,h*.31,h*.193,h*.31)
  for(let j=0;j<17;j++)rod(q,cream,[x+.011,y+h*.9,z],[x+.011+h*.29*cos(j),y+h*.93,z+h*.29*sin(j)],.00041)
 }
 for(let j=0;j<26;j++){
  let t=rand()*TAU,x=sign()*r(.21,.62),z=r(-.41,-.24)
  frond(q,[x,-.09,z],t,r(.17,.48),r(.097,.331),r(.27,.59),18,pick([0x376334,0x417224,0x61913b]))
 }
 // A curled frond dips over the track. Water builds, necks, falls and flattens on impact.
 let leaf=group(q,-.249,-.041,-.098)
 let tip=frond(leaf,[0,0,0],.481,.242,.116,.308,19,0x84b536)
 let drop=group(q)
 egg(drop,0x79bdd8,0,0,0,.0034,.0049,.0034,'glass')
 egg(drop,0xd8e6df,-.00088,.0011,.0028,.00071,.00079,.00062,lit)
 egg(drop,0xacc4c3,.00049,-.0023,.0021,.0014,.00057,.00051)
 for(let i=0;i<21;i++){
  let u=r(.75,1),d=.00061+.00088*rand()
  egg(leaf,0xb8d2ce,tip[0]*u,tip[1]*u+.365*u*(1-u)-.0012,tip[2]*u,d,d,d,iron)
 }
 animate(leaf,t=>{
  let u=mod(t-127+1.87,2.7),load=ss(.02,1.91,u),fall=max(0,u-1.94)
  leaf.rotation.z=-.035*load*(1-ss(1.951,2.25,u))+.005*sin(8*t)
  drop.visible=fall<.141
  drop.position.set(-.249+tip[0]-.003*leaf.rotation.z,tip[1]-.045+.217*leaf.rotation.z-4.905*fall**2,-.098+tip[2])
  drop.scale.setScalar(max(.001,load))
 })
 slug(q)
 understory(p,stand)
}
function slug(p){
 let g=group(p,0,.00011,0)
 const stations=[[-.088,.0001,.0002],[-.067,.005,.0069],[-.051,.0084,.012],[-.022,.012,.019],[.001,.013,.023],[.019,.0143,.0259],[.046,.0149,.023],[.061,.0117,.019],[.071,.008,.015],[.074,.0005,.001]]
 function body(x,a,noiseY=0,wScale=1){
  let [w,h]=outline(x,stations),y=(sin(a)*.56+.44)*h,wrinkle=x<.004?.00043*sin(x*1812+sin(a*8)):0
  return [x,max(.00011,y+noiseY+wrinkle)+.0033*ss(.035,.074,x),wScale*cos(a)*(w+wrinkle)+.00124*sin(73*x)]
 }
 let skin=grid(g,72,142,(u,v)=>{
  let x=-.088+.162*v,a=TAU*u,wave=.00032*rand(),blotch=noise(x*111,cos(a)*2.4+v*2.71)
  let c=new T.Color(sin(a)<-.41?0xead380:sin(a)>.85?0xe3aa23:0xeabc34).lerp(new T.Color(0x4d4020),ss(.646,.813,blotch)*ss(.053,.038,x))
  return [...body(x,a,wave),c]
 },0xe0b502,'wet')
 let base=skin.geometry.attributes.position.array.slice()
 // Raised oval mantle and the pneumostome on its right.
 grid(g,82,76,(u,v)=>{
  let x=-.001+.055*v,a=u*PI-.17,b=sin(PI*v)**.57,d=.00019*sin(49*v+sin(a*3))+.00035
  return [...body(x,a,.0033*b+d,1+.072*b),new T.Color(0xf3c43b).lerp(new T.Color(0x4d3521),ss(.602,.854,noise(146*x,cos(a)*2.61)+.132*wave(x*423,a*5,1)))]
 },0xfbc334,'wet')
 egg(g,0x5d4617,.037,.014,.0163,.0025,.00165,.0012)
 egg(g,0x231d0d,.0378,.0144,.0171,.0016,.00092,.0008)
 for(let s of sides){
  let stalk=group(g,.06,.017,s*.006)
  path(stalk,0xb38724,[[0,0,0],[.005,.007,s*.004],[.011,.015,s*.008],[.017,.018,s*.011]],.00167,iron)
  egg(stalk,0x392d16,.017,.018,.011*s,.00231,.00217,.00207,iron)
  egg(stalk,0x181a10,.0178,.0187,.012*s,.00117,.00114,.00119)
  egg(stalk,cream,.0187,.0192,.0128*s,.00043,.00042,.00039,lit)
  path(g,0xb9932d,[[.067,.008,.004*s],[.074,.009,.009*s],[.08,.01,.011*s]],.00107)
  animate(stalk,t=>{stalk.rotation.z=.151*sin(t*1.68+s);stalk.rotation.y=.164*cos(t*1.94+s)})
  for(let i=0;i<120;i++){
   let x=r(-.059,.061)
   let pt=body(x,r(-.52,.67),r(.0001,.00042),1.015)
   egg(g,pick([0xcca832,0xefa938,0xe4b548]),pt[0],pt[1],s*pt[2],.00126,.00061,.00048)
  }
 }
 animate(g,t=>{
  let a=(t-127)*.00107
  g.position.x=1.3*sin(a)
  g.rotation.y=PI*ss(.029,-.029,cos(a))
  let P=skin.geometry.attributes.position
  for(let j=0;j<P.count;j++){
   let x=base[3*j];P.array[3*j+1]=base[3*j+1]+.00047*sin(397*x-t*4.71)*(1-ss(-.021,.015,x))
  }
  P.needsUpdate=true
 })
}


// A pocket of marine air at the river mouth. The thickness goes continuously to zero at the edges.
function valleyAir(p){
 const shader=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.FrontSide,
  vertexShader:`
    varying vec3 v,viewDir;
    void main(){
     v=position;
     vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
     viewDir=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz-cameraPosition;
     gl_Position=projectionMatrix*eye;
    }`,
  fragmentShader:`
    uniform float tm;
    uniform sampler2D seedTex;
    varying vec3 v,viewDir;
    float layer(vec2 p){return texture2D(seedTex,p/512.).g;}
    void main(){
     vec2 q=v.xy*vec2(12.,3.5)+v.z*vec2(5.,1.2)+vec2(tm*.082,tm*.013);
     float n=layer(q)*.56+layer(q*2.41)*.27+layer(q*5.22)*.17;
     float soft=1.-smoothstep(.04,.98,length(v.xy)+.26*(.48-n));
     float thick=soft*smoothstep(50.,390.,length(viewDir))*(.052+.167*n);
     gl_FragColor=vec4(vec3(.251,.389,.536)+.094*n,thick);
    }`
 })
 const g=new T.InstancedMesh(new T.SphereGeometry(1,20,13),shader,28)
 let a=new T.Matrix4()
 for(let i=0;i<28;i++){
  let l=i%2===0,x=r(-545,468)
  a.makeScale(r(142,335),l?r(67,108):r(58,103),r(80,149))
  a.setPosition(x,l?r(42,87):r(98,161),l?r(2193,2234):r(1900,2140))
  g.setMatrixAt(i,a)
 }
 g.renderOrder=3;g.computeBoundingSphere();p.add(g)
}
// Morning catches the alternating faces of the mullions on the northwest curtain walls.
function facade(p,x,y,z,w,h,d,f){
 for(let k of sides){
  let m=3.19
  for(let i=0;i<4;i++){
   let width=w*(.085+.052*hash(i,x)),u=x+w*(i*.223-.335),v=z+d*(i*.23-.325)
   let c=pick([0x86acba,0x759eab,0x8fbac8,0xb8d0d1,0x6e9fa6])
   let area=h*pick([.4,.54,.84,.92])
   box(p,c,u,y+h-area*.5,z+k*(d*.5+.14),width,area,.16,iron)
   box(p,c,x+k*(w*.5+.14),y+h-area*.5,v,.16,area,width,iron)
   if(k<0&&hash(x+z,i)>.7){
    let g=group(p,x-w*.5-.251,y+h,v)
    let bars=2+floor(hash(x+z*i,i)*7)
    for(let j=0;j<bars;j++){
     let dy=m*(j-bars)
     box(g,pick([0xf1bf85,0xeac798,0xa9babe,0x95847a]),0,dy,0,.057,2.39,width*.81,lit)
     box(g,0x6d7d86,-.034,dy,0,.05,2.44,.12)
    }
    animate(g,t=>{g.position.y=y+h-(h-m*bars)*(.5+.49*sin((t-126)*.23+x*.04+z*.021+i))})
   }
  }
 }
}
function ferry(p){
 let g=local(p,0,0,3291,1700),deck=group(g),swell=group(g)
 for(let side of sides){
  let Z=side*4.61
  grid(deck,30,10,(u,v)=>{
   let x=mix(-16.94,16.94,u),a=abs(x/16.94),w=(1.35+.31*v)*(1-a**6)
   return [x,-1.12+v*(2.76+1.06*a**5),Z+w, v<.44?0x933e26:0x133553]
  },0x253745,iron)
  grid(deck,30,10,(u,v)=>{
   let x=mix(-16.94,16.94,u),a=abs(x/16.94),w=(1.35+.31*v)*(1-a**6)
   return [x,-1.12+v*(2.76+1.06*a**5),Z-w,v<.44?0x933e26:0x173852]
  },0x253745,iron)
  box(deck,0xe5e3d1,0,1.54,Z,30.35,.35,3.24)
  box(deck,0x164467,0,2.17,Z+side*1.06,29.49,.96,.39)
  box(deck,0xebad31,0,2.55,Z+side*1.31,29,.24,.16)
  for(let i=0;i<17;i++){
   let x=(i-8)*1.64
   box(deck,0x2a4e5b,x,3.34,side*5.57,1.56,1.27,.11,iron)
   box(deck,0xe4e7dc,x+.8,3.34,side*5.61,.112,1.42,.15)
   box(deck,0x38404b,x,.864,side*6.008,.57,.39,.33)
   if(i%3)person(deck,x+rand()*.45,1.69,side*4.59,.96)
  }
  for(let x of [-14.61,14.61]){
   box(deck,0xe6e6db,x,3.03,side*4.56,1.52,2.53,2.39)
   box(deck,0x244252,x,3.49,side*5.79,.81,.74,.056)
   egg(deck,0xffbf3f,x,4.66,side*4.87,.139,.17,.139,lit)
  }
  for(let i=0;i<21;i++){
   let x=1.39*(i-10)
   rod(deck,0xa6a89b,[x,4.412,Z],[x,5.26,Z],.046,iron)
  }
  rod(deck,chalk,[-14.2,5.21,Z],[14.2,5.21,Z],.041,iron)
  for(let j=0;j<330;j++){
   let a=rand(),x=16-a*105,w=a*r(.31,1.51)+.144
   let z=side*(4.7+a*24+r(-1.3,1.6))
   add(swell,'e',pick([0x789aa5,0xbee7eb,0xe9faf3,0x77959b]),x,.036,z,w*2.52,w*.104,w*.81,'foam',[.02,.22*side,.015])
  }
  grid(swell,6,51,(u,v)=>{
   let x=15-101*v
   return [x,.014+.049*sin(u*4+v*52)-.067*v*v,side*(4.65+24*v+(.83+v*2.91)*(u-.5)+sin(v*11)),0x75adbb]
  },0x6594a5,'foam').frustumCulled=false
 }
 box(deck,tar,0,1.56,0,30.32,.41,10.43)
 box(deck,0x1b394c,0,2.17,0,29.74,.92,11.14)
 box(deck,0xe6ded0,0,3.39,0,29.6,1.82,10.81)
 box(deck,0xdadfd8,0,4.36,0,31.04,.311,11.84)
 box(deck,0xf6b638,0,4.53,0,30.6,.218,11.65)
 box(deck,0x254662,0,4.91,0,19.1,.62,5.1)
 box(deck,white,0,5.34,0,16.02,.53,4.26)
 for(let k of sides){
  let x=k*11.78
  box(deck,chalk,x,5.19,0,4.66,1.28,5.23)
  box(deck,0x173b57,x,6.21,0,4.86,1.03,5.47,iron)
  box(deck,chalk,x,6.87,0,5.37,.25,5.85)
  for(let s of sides){
   for(let j=0;j<5;j++)box(deck,white,x+(j-2)*1.174,6.22,2.758*s,.074,1.12,.081)
   cyl(deck,0x858985,x*.63,5.91,1.52*s,.56,1.1,.56)
  }
  rod(deck,zinc,[x,7,0],[x,9.26,0],.064)
  box(deck,chalk,x,8.52,0,.36,.152,1.47)
 }
 animate(g,t=>{
  let a=(t-127)*.0328-.639,x=-19+306*sin(a),z=3269+64*cos(a),theta=atan2(64*sin(a),306*cos(a))
  deck.position.set(x,.069*sin(t*1.47),z-3291);deck.rotation.set(.016*sin(t*1.62),theta,.008*sin(1.17*t),'YXZ')
  swell.position.set(x,0,z-3291);swell.rotation.y=theta
 })
}


// Salt on decking, a landing gull and a market porter moving an iced catch.
function quayLife(g){
 let porter=group(g,-6,0,-10.84),frame=group(porter)
 let hand=figure(porter,-.928,0,0,{yaw:PI/2,shirt:0x245950,skin:0xaf7758,hairStyle:'crop',pants:0x293039,shoes:0x242c2a})
 egg(hand.head,0xbb3d20,0,.109,-.013,.116,.096,.137,'cloth')
 cyl(hand.head,0x9f321c,0,.072,-.008,.125,.067,.134,'cloth')
 for(let k of sides){
  box(frame,0x444a48,0,.276,k*.329,1.231,.07,.061,iron)
  rod(frame,zinc,[-.531,.243,k*.331],[-.434,1.101,k*.331],.033,iron)
  rod(frame,tar,[-.454,1.082,k*.331],[-.642,1.075,k*.331],.041)
  box(frame,0x939387,0,.234,k*.312,1.119,.085,.173,iron)
  for(let s of sides){
   cyl(frame,tar,.418*s,.121,k*.306,.121,.076,.121,'base',[PI*.5,0,0])
   cyl(frame,zinc,.418*s,.121,k*.351,.045,.016,.045,iron,[PI*.5,0,0])
  }
 }
 box(frame,0x7d684f,.05,.296,0,1.18,.05,.782,'wood')
 boxload(frame,.116,.322,.013,0xd7662f,2,true)
 boxload(frame,.08,.84,.026,0xe0dec7,1,true)
 for(let s of sides)rod(frame,0x41575a,[-.258,.315,.222*s],[-.26,1.14,.221*s],.019)
 animate(porter,t=>{
  let dist=2.1*sin((t-127)*.51)
  porter.position.x=-5.86+dist
  hand.walk(dist)
  hand.head.rotation.y=-.48*sin(t*.65)
  hand.head.rotation.x=.14+.086*cos(t*.75)
  for(let s of sides)hand.arm(s,[s*.256,1.145,.121],[s*.328,1.081,.398])
 })
 // Dock puddles collect between worn planks and along the edges of the lane.
 for(let j=0;j<31;j++){
  let x=r(-74,1),z=r(-16.4,-9.41),w=r(.16,1.21)
  for(let i=0;i<11;i++)add(g,'e',pick([0x584b3d,0x53483c,0x4a473e]),x+r(-.52,.52)*w,.0014,z+r(-.22,.22),r(.18,.76)*w,.0028,r(.04,.22),'wet',[0,.042,0])
 }
 for(let i=0;i<175;i++){
  let z=r(-17,-9),x=r(-26,-1)
  rock(g,pick([0xc3914b,0xa2673d,0x6b4f33,0x4d4224]),x,.005,z,.038,.005,.022,'leaf',[0,i*.78,.034])
 }
 for(let i=0;i<9;i++){
  let x=-7.6-i*15,s=i%2?1:-1,z=-12.81+4.31*s
  if(i%3===0){
   box(g,0x974636,x,1.41,z-s*.22,.75,.872,.184,'wood')
   add(g,'t',0xf75b2a,x,1.46,z-s*.414,.353,.353,1.59,'base')
   for(let j=0;j<4;j++){
    let a=j*PI/2+.441
    egg(g,chalk,x+.349*sin(a),1.46+.349*cos(a),z-s*.414,.066,.061,.066)
   }
  }
  for(let j=0;j<2;j++)pot(g,x-.74,.366*j,z-s*.65,0x3e4b46)
  for(let j=0;j<5;j++)wreath(g,x-.74,.813+j*.036,z-s*.65,.219+j*.014,.022,0xa77139,'wood')
  float(g,x-.72,1.073,z-s*.67,vermilion,1.42)
  let X=x+2.18
  rod(g,0x46321f,[X,2.224,z+.14*s],[X,3.486,z+.14*s],.063)
  timbers(g,[X,3.36,z-.621*s],[X,3.36,z+1.66*s],.09,.111,cedar)
  for(let k of sides)rod(g,tar,[X,3.39,z+.045*s+k*.23],[X,3.02,z+.045*s+k*.23],.011)
  egg(g,0xc28042,X,2.994,z+.06*s,.052,.146,.414,iron)
  for(let k of sides)egg(g,0x8d6134,X,2.99+.071*k,z-.333*s,.034,.054,.149,iron,[.52*k*s,0,0])
  egg(g,tar,X+.047,3.039,z+.335*s,.011,.021,.022)
 }
 for(let j=0;j<9;j++){
  let x=-10-j*15,z=j%2?-16.8:-8.22
  for(let k of sides)path(g,tar,[[x+k*.273,3.91,z],[x+k*.282,3.46,z],[x,3.035,z]],.01)
  cyl(g,0x87492d,x,3.031,z,.288,.286,.288,'wood')
  for(let k=0;k<91;k++){
   let a=rand()*TAU,b=r(.089,.39),y=r(2.867,3.321)
   add(g,'e',pick([0x27973f,0x335d23,0x446421,0x528b31,0xb52e55,0xcd2144,0xee7284,0xf6d8bb]),x+cos(a)*b,y,z+sin(a)*b,.059,.05,.052,'leaf')
  }
 }
 let gullBody=group(g)
 egg(gullBody,chalk,0,.141,0,.094,.102,.209)
 egg(gullBody,chalk,0,.227,.163,.078,.078,.094)
 rod(gullBody,brass,[0,.214,.229],[0,.198,.318],.022)
 for(let s of sides){
  let wing=group(gullBody,.055*s,.166,0)
  egg(gullBody,tar,s*.061,.241,.195,.008,.011,.009)
  rod(gullBody,brass,[s*.048,0,.037],[s*.049,.102,.017],.008)
  grid(wing,11,12,(u,v)=>[s*v*.57,.079*sin(v*PI)-.021*v,.127*cos(u*TAU)*(1-v**3)-.2*v*v],0xaebbbf)
  for(let j=0;j<6;j++)egg(wing,j<3?0x3b4650:0x7d8e99,s*(.54-j*.041),.005+j*.008,-.173+j*.003,.147,.012,.023,'base',[0,.61*s,0])
  animate(wing,t=>{
   let d=mod(t-126.8+6,12)-6,close=gauss(d,1.11)
   wing.rotation.z=s*(.379+sin(t*18)*.635)*(1-close)+s*close*.067
   wing.rotation.y=s*close*1.24
  })
 }
 animate(gullBody,t=>{
  let angle=(t-126.8)*TAU/12
  gullBody.position.set(-5.18-6.38*(1-cos(angle)),.003+2.71*(1-cos(angle)),-14.65-1.93*sin(angle))
  gullBody.rotation.y=-1.1-.53*sin(angle)
 })
}


// Fluted, outward-growing cedar buttresses. Flat-cut tube ends would show on the downhill side.
function understory(p,trees){
 const verts=[],rgb=[],idx=[],n=64
 const levels=[-4.2,-1.51,-.96,-.56,-.24,.06,.33,.72,1.35,2.2,3.9,6.7,10,15,24]
 for(let [x,y,z,w,h] of trees){
  let start=verts.length/3
  for(let j=0;j<levels.length;j++)for(let i=0;i<=n;i++){
   let a=i/n*TAU,t=levels[j],growth=ss(5.9,-.89,t),ridge=pow(.51+.49*cos(9*a+x*.576+.43*sin(3*a-z*2.35+t*.3)),2.8)
   let wrinkle=sin(21*a+1.5*cos(a*4)+t*.17)*.023+wave(sin(a)*13,x+cos(a)*13+t*.11,1)*.097
   let d=w*(1.093+wrinkle+growth*(.142+ridge*.74)+ss(1.61,-1.17,t)*(.55*ridge+.43+.11*cos(3*a)))
   let xx=x+d*sin(a)+.64*t/h,zz=z+d*cos(a)-.42*t/h
   let thick=ss(.27,1.66,noise(i*.28+x,t*.5)*1.43-.27*t)
   let c=new T.Color(0x7b4931).multiplyScalar(.71+.35*ridge+wrinkle*4.32+wave(x+cos(a)*67,sin(a)*67+t*.4,1)*.64)
   c.lerp(new T.Color(0x345222),thick*.87)
   verts.push(xx,y+t+.081*sin(a*11)*growth,zz);c.toArray(rgb,rgb.length)
   if(i<n&&j<levels.length-1){
    let k=start+j*(n+1)+i;idx.push(k,k+1,k+n+1,k+n+1,k+1,k+n+2)
   }
  }
 }
 mesh(p,geo(verts,idx,rgb),cedar,'wood')
 for(let i=0;i<1235;i++){
  let x=r(-14,7),z=r(-14,6),y=height(x-138,z+1880)-logY
  if(y< -2.32||Math.hypot(x,z)<1.21||abs(x-2.79)<.84&&abs(z-3.09)<.9)continue
  let w=r(.13,.65)
  rock(p,pick([0x3d4029,0x444637,0x39522c,0x435330,0x38442b,0x534435]),x,y-.09,z,w,w*r(.52,.91),w*.816,'terrain',[r(-.3,.3),r(-2.6,2.6),r(-.58,.58)])
  if(i%7===0){
   let a=x+r(-.48,.48),b=z+r(-.54,.54)
   rod(p,0x5b402b,[x,y+.04,z],[a,y+.108,b],r(.017,.057),'wood')
  }
  for(let j=0;j<3;j++){
   let a=r(0,6.28),b=r(.1,.3)
   add(p,'e',pick([0x386532,0x536d31,0x274b26,0x47703a]),x+b*cos(a),y+.071,z+b*sin(a),.052,.026,b,'leaf',[r(.26,1.02),-a+.91,.22])
  }
 }
 for(let i=0;i<37;i++){
  let x=r(-9,4),z=r(-9,5),y=height(x-138,z+1880)-logY
  if(y< -2.24||Math.hypot(x,z)<1.91||Math.hypot(x-2.79,z-3.09)<1.6)continue
  for(let j=0;j<9;j++){
   let a=j*2.4
   frond(p,[x,y-.12,z],a,r(.46,1.12),r(.34,.71),r(.89,1.64),17,pick([0x366838,0x5e9037,0x61853f]))
  }
 }
 for(let i=0;i<13;i++){
  let x=r(-3.2,3.26)
  rock(p,0x424a37,x,-1.48,r(-.5,.53),r(.35,.86),r(.26,.49),.47,'terrain',[.37,.27,.12])
 }
}

register(15,{height,color,seaColor:0x14526a,
 build(p){
  landscape(p);bridge(p);downtown(p);valleyAir(p);ferry(p)
  harbour(p)
  pod(p)
  wharf(p)
  salmonRun(p)
 },
 interact:'Winch up the seine',
 views:{
  rise:[[-22,3.18,3201],[177,65,2605],50,127.09],
  crossing:[[-231,33,3492],[174,88,2603],36,126.98],
  shore:[[11,9,3244],[120,79,2640],39,126.87],
  low:[[-19,4.7,3207],[106,69,2620],39,126.77],
  panorama:[[-132,21,3405],[158,90,2576],39,126.81],
  match:[[-21.2,4.55,3209],[164,70,2601],47,126.95],
  strait:[[300,78,2862],[-145,70,2420],37,126.97],
  harbour:[[-64,31,3142],[327,60,2836],43,127],
  street:[[-454,4.9,2911.21],[-472,4.9,2911.64],56,127],
  inside:[[-456.47,4.9,2925.23],[-449.82,4.77,2924.31],53,127],
  seal:[[-447.19,.335,2933.09],[-447.4,.22,2931.63],32,127],
  quay:[[-410,11,2987],[-510,5.6,2912],44,127],
  macro:[[-137.914,10.50,1880.239],[-138,10.415,1880],29,127],
  action:[[-21.85,1.01,3181.1],[-21.14,.50,3176],34,127.015],
  back:[[681,216,2735],[-193,58,2585],43,129],
  river:[[-116.32,8.95,1883.12],[-113.79,8.55,1880.34],38,126.97],
  bear:[[-115.26,8.48,1883.21],[-113.61,8.56,1880.51],43,126.928],
  forest:[[-135.21,11.33,1883.09],[-139,10.76,1879.4],51,127],
  delta:[[-192,121,2390],[-114,42,1710],42,127],
 },
 keys:[
  [.95,[-152,117,3496],[86,69,2605],43],
  [1.51,[-79,28,3253],[2,19,2884],43],
  [2.08,[-32,3.7,3192],[-25,1.1,3174],41],
  [2.48,[-24.9,1.68,3183],[-22.2,.71,3176],37],
  [2.89,[-22.6,1.09,3180.99],[-21.2,.57,3176],35],
  [3.28,[-20.57,.88,3180.55],[-20.37,.52,3176],36],
  [3.79,[-18.11,1.32,3182.34],[-18.74,.75,3176],40],
  [4.24,[-11,6.85,3193],[2,2.12,3161],43],
  [4.72,[37,41,3212],[-12,19,2920],49],
  [5.13,[65,97,3340],[-14,47,2684],56]
 ]
})
})();
