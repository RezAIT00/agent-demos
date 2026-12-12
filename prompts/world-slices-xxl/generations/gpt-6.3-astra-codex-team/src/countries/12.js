;(()=>{
// Vilcanota. Survey coordinates in metres, with a second origin in the great plaza.
const O=-40, Z0=2740, H=311, hyp=Math.hypot,
 N=(x,z,s)=>noise(x/s+6.34,z/s-17.3)-.5,
 rgb=(hex,n=1)=>new T.Color(hex).multiplyScalar(n),
 E=(p,...a)=>add(p,'e',...a),
 shade=[0x244e33,0x163f2e,0x475b23,0x385627,0x3f642e,0x537030,0x405735,0x28573a],
 stones=[0xb7ad98,0x8f8b7d,0x847f70,0x928c78,0x9f9786,0xb3a897,0x8d9283],
 sage=[0x9ca84f,0x93a540,0x969f4b,0x80943d,0x849d3b],
 shirts=[0xede4cb,0xdd4419,0x4e7c91,0x1b3547,0x129a99,0xffb622,0xb73243],
 peak=(x,z,a,b,w,d,k=0)=>hyp((x-a+(z-b)*k)/w,(z-b)/d),
 railX=z=>398+112*ss(2780,3210,z)-28*ss(2530,2100,z)+19*sin(.011*z)*ss(2800,3130,z),
 east=z=>railX(z)-57+9*sin(z*.015),west=z=>-421+68*sin(z*.0072)+440*ss(3150,3570,z),
 waterD=(x,z)=>z>=2110?max(x-east(z),west(z)-x):hyp((x-(east(2110)+west(2110))/2),.56*(z-2110))-(east(2110)-west(2110))/2,
 farm=z=>z<55?0:min(19,1+floor((z-55)/6.4)),
 width=(s,z)=>71+((s<0?7:-3)*sin(.023*z)+5*sin(.055*z+1))*ss(36,125,abs(z))-17*ss(-130,-198,z)-23*ss(68,182,z),
 siteD=(x,z)=>max(abs(x)-width(Math.sign(x),z),-191-z,z-181),
 townMix=z=>ss(2410,2520,z)*ss(2870,2760,z),
 lane=x=>5.72+.27*max(0,x-421),
 city=(x,z)=>max(abs(x-449)-76,abs(z-2650)-119),
 Vp=(x,y,z)=>[x+O,y+H,z+Z0]
function highland(x,z){
 const dl=waterD(x,z),d=abs(dl)-26,n=N(x,z,99),f=N(x,z,34),b=N(x,z,11),
 w=x+37*n+8*f+3*b,v=z+28*N(x+110,z,63),scarp=(1-abs(N(w*1.3,v,79)*2)),rough=78*n+22*f+10*b
 let h
 if(dl<0){
  // Multiple interlocking spurs. The eastern wall of the fin is the steepest.
  const fin=peak(w,v,4,2057,195,324,.23),shoulder=peak(w,v,126,2057,173,242,-.28),
  saddle=peak(w,v,-167,2290,89,145,-.19),nose=peak(w,v,-76,2288,53,110,.34),
  r=hyp((w*.81+28+60*sin(v/210))*.0045,max(0,2365-v)*.0032),
  mount=max(0,595-341*pow(fin,1.56),455-320*pow(shoulder,1.89),425-160*pow(saddle,1.58),367-105*pow(nose,1.8)),
  folds=pow(1-abs(N(w+.33*v,v*.29,47)*2),2)
  h=max(0,mount+rough+43*(folds-.42),318-163*r*r+rough+58*scarp-31+75*ss(2940,3220,z))
  const ln=siteD(x-O,z-Z0)
  h=mix(H+farm(z-Z0)*1.87-8-.525*max(0,ln)-.6*max(0,z-Z0-181),h,ss(86,180,ln))
 }else{
  const crest=1-abs(N(w,v,274)*2),ridge=1-abs(N(w+f*34,v,136)*2),
  elev=245+154*crest+65*ridge+29*scarp+rough*.61+150*N(w,v,210)
  h=elev*ss(-80,394,d)+30*scarp+max(0,186-peak(w,v,-348,1140,3,2))+72*ss(1580,740,z)
  h=max(h,307-1.1*peak(w,v,658,2490,1.4,1.1),482-peak(w,v,-916,2510,.91,.73))
  h*=1-.42*ss(2940,3500,z)
 }
 // Gravel shoulder and alluvium around a single horseshoe channel.
 const slope=(d+f*9+5*b)*(dl<0?2.56:1.67)+max(0,d)*(.31*n+.33*scarp)
 h=max(-12,min(h,slope,max(0,d)*1.25+max(0,d-86)*2.36+12*n+14*f))
 h=mix(h,-6.5+3*b,ss(3,-12,d))
 if(z>2020&&x>150){
  let w=abs(x-railX(z)),t=ss(31,6,w)*ss(2060,2210,z)*ss(3430,3180,z)
  h=mix(h,5.6,t)
  h=mix(h,lane(x)-.15,ss(50,-3,city(x,z))*townMix(z)*ss(21,36,dl))
 }
 return h*mix(1,.1,ss(3490,3600,z)*ss(185,70,abs(x)))
}
function height(x,z){
 let nx=x-O,nz=z-Z0,ln=siteD(nx,nz)
 if(ln>0&&ln<=88&&nz>=55&&nz<=181)return H-2.45*Math.ceil(ln/5.5-(nz-55)/9)
 if(ln<70){
  let base=H+farm(nz)*1.87
  if(nz<55&&nz>=-191&&ln<=0)base+=nx< -50?6.6:nx< -30?4.4:nx< -15?2.2:nx>48?3.6:nx>22?1.8:0
  return base-max(0,Math.ceil(ln/5.5))*2.45
 }
 if(city(x,z)<-4)return lane(x)
 return highland(x,z)
}
function color(x,z,h){
 let d=abs(waterD(x,z)),a=N(x,z,24),b=N(x,z,89),
 c=rgb(0x284f35).lerp(rgb(0x62752e),cl(.57+1.4*b+.81*a))
 c.lerp(rgb(0x5b6055),ss(.26,.5,N(x+z*.19,z*.27,46))*.9)
 if(h>550)c.lerp(rgb(0x57696b),ss(550,824,h))
 if(d<48)c.lerp(rgb(h<0?0x305246:0xa39782),ss(48,26,d))
 return c.multiplyScalar(.83+.48*a+.38*b)
}
function mountains(p){
 // Use four-metre cells around the saddle. The radial rows terminate on both actual cuts.
 const ground=grid(p,444,506,(u,v)=>{
  let a=2*(u-.5)*A,d=500+3100*v,x=d*sin(a),z=d*cos(a),h=highland(x,z)
  return [x,h,z,color(x,z,h)]
 },0,terrain)
 let m=derive(ground.material);ground.material=m
 // Fissures extend vertically, vegetation clings to shelves and the grooves between buttresses.
 m.fragmentShader=m.fragmentShader.replace('vec3 c=col;',`vec3 c=col;
 vec2 rockUV=lp.xy*vec2(.17,.042)+lp.zy*vec2(.132,.012);
 float streak=fb(rockUV+fb(lp.xz*.055)*1.65);
 float bracken=fb(lp.xz*.29+lp.y*.071);
 float bare=smoothstep(.5,.84,1.-abs(dot(N,up))+1.14*(streak-.58)+.71*(bracken-.5));
 vec3 gran=mix(vec3(.052,.045,.047),vec3(.245,.223,.175),smoothstep(.29,.76,streak));
 c=mix(c*(.13+bracken*1.61),gran,bare*.9);
 c*=.36+1.13*fb(rockUV*5.2)+.15*streak;
 float buttress=(1.-smoothstep(100.,216.,abs(lp.x)))*smoothstep(375.,456.,lp.y)*(1.-smoothstep(214.,401.,abs(lp.z-2056.)));
 vec2 spur=lp.xy*vec2(.057,.006)+lp.zy*vec2(.016,.001);
 spur.x+=.24*fb(spur*3.1)+.46*fb(spur*.77);
 float striation=fb(spur);
 c=mix(c,gran*(.46+.94*streak),buttress*smoothstep(.52,.71,striation+.071*bracken)*.76);
 c*=.81+.34*fb(lp.xz*.085+lp.y*.103);
 c=mix(c,vec3(.064,.114,.122),.44*smoothstep(730.,1310.,D));
 `)
 for(let i=0;i<48400;i++){
  let z=r(575,3530),x=r(-.407,.407)*z
  if(x*x+z*z>3570*3570||siteD(x-O,z-Z0)<75||city(x,z)<39||z>2040&&abs(x-railX(z))<12)continue
  const h=highland(x,z),dh=h-highland(x+4,z+2),w=r(1.01,3.72)
  if(h<3)continue
  if(abs(dh)>5.3&&rand()<.13){
   rock(p,pick([0x545348,0x73715d,0x606454,0x37523a,0x706659]),x,h-4,z,w*.75,w*r(1.2,3.2),w,terrain,[.13,r(-.49,.59),r(-.42,.06)])
  }else{
   rock(p,rgb(pick(shade),r(.62,1.3)),x,h-.58,z,w,w*r(.7,1.54),w*.86,terrain,[r(-1,1),x,0])
  }
 }
 // The near tree line has a denser canopy than the broken granite above it.
 for(let i=0;i<11280;i++){
  let z=r(1805,3030),x=r(-313,305)
  let y=highland(x,z)
  if(y<27||siteD(x-O,z-Z0)<76)continue
  let w=r(.88,3.37)
  if(i<1730)rock(p,pick(shade),x,y-.14,z,w*1.12,w*1.51,w,'leaf',[.24,i,.02])
  else rock(p,rgb(pick(shade),r(.67,1.2)),x,y-.31,z,w,w*1.09,w,terrain,[.38,i,.36])
 }
 for(let i=0;i<1450;i++){
  let z=r(1690,3430),x=(rand()>.5?west(z):east(z))+sign()*r(17,31),y=highland(x,z),w=r(.38,3.1)
  if(y>3||y< -3)continue
  rock(p,pick(stones),x,y,z,w,w*r(.39,1.1),w*1.4,terrain,[x,z,.4])
  if(y<.3)rock(p,0xcae1d6,x,.064,z,w*1.06,.086,w*2,'foam')
 }
}

// Construction surfaces. Each face has its own edge colours so the bottom of a retaining
// wall stays in shade at long range when the rest of the earth is in daylight.
function faceset(){
 let v=[],i=[],cs=[]
 const q=(a,b,c,d,col,shade=1,light=1)=>{
  const j=v.length/3;v.push(...a,...b,...c,...d);i.push(j,j+1,j+2,j,j+2,j+3)
  for(let r of [shade,shade,light,light])rgb(col,r).toArray(cs,cs.length)
 }
 return {q,make(p,type='terrain',tess=0){
  let obj=mesh(p,geo(v,i,cs),0,type)
  if(tess){
   let base=obj.material,mt=derive(base);obj.material=mt
   mt.fragmentShader=mt.fragmentShader.replace('vec3 c=col;',`vec3 c=col;
    vec2 uv=vec2(lp.x+lp.z,lp.y)*vec2(1.94,3.5);uv+=.11*fb(uv*1.71)+.15*fb(uv*4.7);
    float row=floor(uv.y);uv.x*=.91+.29*n(vec2(row,.5));uv.x+=43.*n(vec2(12.,row));
    vec2 id=floor(uv),dist=abs(fract(uv)-.5);
    float joint=max(dist.x+.27*dist.y*dist.y,dist.y);
    float weather=fb((lp.xy+lp.zy)*3.27);
    c*=(1.-.68*smoothstep(.425,.51,joint))*(.65+.52*n(id+.5)+.16*weather);
    c=mix(c,c*vec3(.43,.57,.24),.67*smoothstep(.49,.8,weather));
   `)
  }
  return obj}}
}
function citadel(p){
 const s=group(p,O,H,Z0),turf=faceset(),wall=faceset()
 let map=x=>x
 const q=(a,b,c,d,...rest)=>wall.q(map(a),map(b),map(c),map(d),...rest)
 const bed=(x0,x1,z0,z1,y,c=pick(sage))=>turf.q([x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0],c,.94)
 function face(a,b,yt,bottom=-10,c=pick(stones)){
  q([a[0],bottom,a[1]],[b[0],bottom,b[1]],[b[0],yt,b[1]],[a[0],yt,a[1]],c,.35,.97)
 }
 function bench(a,b,c,d,y,y0,col){
  turf.q([a[0],y,a[1]],[b[0],y,b[1]],[c[0],y,c[1]],[d[0],y,d[1]],col,.97,.69)
  face(c,d,y,y0)
 }
 const st=(x,y,z,ax,az,count,unit=.2,w=1.6,t=.32)=>{
  for(let k=0;k<count;k++)box(s,pick(stones),x+ax*t*(k+.5),y+unit*(k+1)/2,z+az*t*(k+.5),ax?t+.009:w,unit*(k+1),az?t+.009:w,'terrain')
 }
 // The central lawn and parallel descending districts.
 let edges=[-50,-30,-15,22,48],levels=[6.6,4.4,2.2,0,1.8,3.6]
 for(let k=0;k<6;k++){
  let y=levels[k],x=edges[k-1],x1=edges[k]
  for(let z=-191;z<55;z+=6){
   let a=x??-width(-1,z),b=x1??width(1,z),c=x1??width(1,z+6),d=x??-width(-1,z+6)
   turf.q([a,y,z],[b,y,z],[c,y,z+6],[d,y,z+6],rgb(k===3?0x94aa4c:0x888e47,r(.91,1.06)),.93)
   if(!k||k===5)face(k?[b,z]:[a,z],k?[c,z+6]:[d,z+6],y,-4)
   if(z===-191)face([a,z],[b,z],y)
   if(z===49)face([c,z+6],[d,z+6],y)
  }
  if(k>0){
   let hi=max(y,levels[k-1]),lo=min(y,levels[k-1])
   face([x,-191],[x,55],hi,lo-.8)
   for(let z of [-145,-58,8,29])st(x+(y>lo?-3.2:3.2),lo,z,Math.sign(y-levels[k-1]),0,10,(hi-lo)/10,1.68)
  }
 }
 for(let n=0;n<20;n++){
  let z=55+n*6.4,z1=min(181,z+6.4),y=1.87*min(n+1,19),a=width(-1,z),b=width(1,z),c=width(1,z1),d=width(-1,z1)
  turf.q([-a,y,z],[b,y,z],[c,y,z1],[-d,y,z1],pick(sage),1,.77)
  face([-a,z],[b,z],y,y-3.5);face([b,z],[c,z1],y,y-7);face([-a,z],[-d,z1],y,y-7)
  if(n<18)for(let x of [-24,32])st(x,y,z+3.12,0,1,10,.187,1.34,.328)
  if(n===19)face([-d,z1],[c,z1],y,y-14)
 }
 for(let side of [-1,1]){
  let point=(k,z)=>[side*(width(side,z)+5.5*k),z]
  for(let k=1;k<17;k++){
   let z=-191,oldY
   const col=rgb(pick(sage),1-k*.012)
   while(z<181){
    let z1=z<55?min(55,z+6):min(181,z+6.4),
    y=1.87*farm(z+.08)-2.45*k,a=point(k-1,z),b=point(k-1,z1),c=point(k,z1),d=point(k,z)
    // Below the guardhouse the contours turn diagonally across the slope. A course
    // begins at the inner wall and runs level all the way to the forest edge.
    if(z<55){
     bench(a,b,c,d,y,y-(k<16?3.2:19),col)
     if(oldY!==y)face(a,d,y,y-5)
    }else{
     const cladding=pick(stones),cap=oldY!==y?pick(stones):cladding,end=z1===181?pick(stones):cladding
     const at=(u,t)=>[side*(mix(width(side,z),width(side,z1),(t-z)/(z1-z))+5.5*max(0,min(16,u+(t-55)/9))),t]
     let t=z
     while(t<z1-1e-6){
      const j=floor((t-55)/9+1e-8),next=min(55+9*(j+1),z1)
      for(let v=k===1?0:k;v<=k;v++){
       const u=v-j,h=-2.45*u,P=at(u-1,t),Q=at(u-1,next),R=at(u,next),S=at(u,t)
       const lawn=rgb(sage[floor(hash(45+u,side)*sage.length)],.96-.007*v)
       turf.q([P[0],h,t],[Q[0],h,next],[R[0],h,next],[S[0],h,t],lawn,.97,.69)
       face(R,S,h,h-(v===16?22:3.2),v===16?cap:cladding)
       if(next===181)face(Q,R,h,h-20,end)
      }
      t=next
     }
    }
    // Rubble, stone capping and long grass tufts punctuate each terrace lip.
    for(let j=0;j<4;j++){
     let u=rand(),x=mix(c[0],d[0],u),z2=mix(z1,z,u)
     const turn=z<55?0:(z2-55)/9,h=z<55?y:-2.45*(k-1-floor(turn))
     if(z>=55)x+=5.5*side*(turn-floor(turn)-1)
     rock(s,pick(stones),x,h-.22,z2,.28,r(.22,.46),r(.3,.95),terrain,[.09,r(-.35,.35),.22])
    }
    if(k>6&&rand()<.18){
     const hue=pick(shade),x=c[0]-side*r(.2,4),h=z<55?y:-2.45*Math.ceil((abs(x)-width(side,z1))/5.5-(z1-55)/9)
     rock(s,hue,x,h,c[1],r(.6,1.7),r(.6,2.4),1,terrain)
    }
    if(z===-119||z===7)st(d[0],y,z,-side,0,12,.204,1.2,.455)
    oldY=y;z=z1
   }
  }
 }
 // A tapering, pierced wall. Widths of light openings are independent at sill and lintel.
 function run(x,z,dx,dz,L,y,h,open=[],th=.68,c=pick(stones)){
  const at=(u,v,t)=>[x+dx*u+dz*t,y+v,z+dz*u-dx*t]
  function part(l,r,b,t,l2=l,r2=r){
   if(t-b<.01)return
   let w=th/2,top=w-.031*t
   for(let s of [-1,1])q(at(l,b,s*(w-.031*b)),at(r,b,s*(w-.031*b)),at(r2,t,s*top),at(l2,t,s*top),c,.64,.99)
   for(let [u,v] of [[l,l2],[r,r2]])q(at(u,b,-w+.031*b),at(u,b,w-.031*b),at(v,t,top),at(v,t,-top),c,.55,.94)
   q(at(l2,t,-top),at(r2,t,-top),at(r2,t,top),at(l2,t,top),c,1,1.15)
   if(b>.01)q(at(l,b,-w),at(r,b,-w),at(r,b,w),at(l,b,w),c,.46,.61)
  }
  let u=0
  for(let [m,w,b,t] of open){
   part(u,m-w/2-.21,0,h)
   part(m-w/2-.21,m+w/2+.21,0,b)
   part(m-w/2-.21,m-w/2,b,t,m-w/2-.21,m-w/2+.15)
   part(m+w/2,m+w/2+.21,b,t,m+w/2-.15,m+w/2+.21)
   part(m-w/2-.21,m+w/2+.21,t,h);u=m+w/2+.21
  }
  part(u,L,0,h)
 }
 function room(x,y,z,w,d,roof=0,ht=r(2.36,3.49)){
  // Courtyards turn with their ridgeline. The battered jambs are laid out in the local frame.
  const theta=roof===2?0:.13*sin(x*.27+floor((z+9)*.026)*3.1)+.042*sin(z)
  const x0=x+.5*w,z0=z+.5*d
  map=([u,v,w])=>[x0+(u-x0)*cos(theta)+(w-z0)*sin(theta),v,z0-(u-x0)*sin(theta)+(w-z0)*cos(theta)]
  let c=pick(stones),lintel=min(ht-.26,2.1)
  let shade=rgb(0x575630,.49)
  turf.q(...[[x,y+.019,z],[x+w,y+.019,z],[x+w,y+.019,z+d],[x,y+.019,z+d]].map(map),shade,.59,.93)
  for(let i of [-1,1]){
   const xx=x0+i*w*.5,zz=z0+i*d*.5
   turf.q(map([xx,y+.025,z]),map([xx,y+.025,z+d]),map([xx+.63*i,y+.018,z+d]),map([xx+.63*i,y+.018,z]),0x8f9248,.42,1)
   turf.q(map([x,y+.024,zz]),map([x+w,y+.024,zz]),map([x+w,y+.02,zz+.66*i]),map([x,y+.02,zz+.66*i]),0x8f9345,.41,1)
  }
  run(x,z,1,0,w,y,ht,[[w*.47,1.28,0,lintel]])
  run(x,z+d,1,0,w,y,ht,ht<2?[]:w>7?[[w*.28,.94,.94,lintel],[w*.72,.94,.94,lintel]]:[[w*.5,.86,1,lintel]])
  for(let s of [0,1]){
   let u=x+s*w
   run(u,z,0,1,d,y,ht,d>8?[[d*.41,1.15,0,lintel]]:[])
   if(roof){
    let e=ht+y,hh=d*(roof===1?.51:.45)
    for(let k of [-1,1])q([u+.26*k,e,z-.18],[u+.26*k,e,z+d+.18],[u+.26*k,e+hh,z+d/2+.08],[u+.26*k,e+hh,z+d/2-.08],c)
    for(let k of [-1,1]){
     let u2=z+d/2,t=u2+k*(d*.5+.18)
     q([u-.26,e,t],[u+.26,e,t],[u+.26,e+hh,u2],[u-.26,e+hh,u2],c)
     if(roof===2&&s===0){
      let a=Math.atan2(hh,d/2)
      box(ruin,0xb58c41,x+w/2,e+hh*.43,u2+k*d*.27,w+1.5,.38,hyp(hh,d/2)+1.25,'wood',[a*k,0,0])
      for(let j=0;j<w+1;j+=.21)rod(ruin,pick([0x947441,0x9d7534,0xd6aa5b]),[x+j-.5,e+hh+.27,u2],[x+j-.5,e-.27,t+.39*k],.13,'wood')
     }
    }
   }
  }
  if(rand()<.55)for(let i=0;i<7;i++)rock(ruin,pick(stones),...map([r(x,x+w),y+ht-.1,z]),r(.12,.44),r(.1,.32),.31,terrain)
  if(roof<2&&hash(floor(x),floor(z))>.59&&d>8.6)
   run(x,z+d*.52,1,0,w,y,ht*.79,[[w*.31,1.08,0,min(1.64,ht*.62)]])
  map=a=>a
 }
 const ruin=s
 for(let [x,y,dx,a,b] of [[-66,6.6,13,-109,45],[-48,4.4,15,-61,-7],[-49,4.4,17,16,49],[-28,2.2,11,-62,39],[23.1,1.8,10,-160,-108],[24,1.8,21,-104,-71],[23.8,1.8,10,-62,9],[35.3,1.8,12,-163,-115],[36,1.8,10,-69,-19],[34,1.8,13,-11,49],[50,3.6,12,-146,-38],[52.9,3.6,9,-24,45],[4,0,13,-175,-141]]){
  let z=a
  while(z+7<b){
   const d=6.26+pow(rand(),1.37)*10.6
   if(z+d>b)break
   room(x+r(.1,1.49),y,z,dx-r(1.47,4.1),d,rand()<.51?1:0,rand()<.16?r(1.13,1.71):r(2.64,3.87))
   z+=d+pick([1.1,1.7,2.8,4.5,11.7])
  }
 }
 // An open kancha at the east end of the precinct and a sunken yard further west.
 for(let [x,y,z,w,d] of [[-48,4.4,-6,16.5,19],[22.8,1.8,11,10,28],[49,3.6,-39,15.1,14],[23,1.8,-71,24,7.5],[-49,4.4,-68,18,6.8]]){
  run(x,z,1,0,w,y,2.48,[[w*.3,1.47,0,2.09]])
  run(x+w,z,0,1,d,y,2.12)
  run(x,z,0,1,d*.67,y,1.67)
  run(x,z+d,1,0,w,y,1.1)
  run(x+w*.47,z+d*.57,1,0,w*.53,y,2.73)
  run(x+w*.47,z+d*.57,0,1,d*.42,y,1.76)
 }
 // Small rooms extend down into the declining east and west precincts.
 for(let [x,y,z,w,d] of [[-11,0,-89,11,7.3],[-12,0,-76,11,9],[7,0,-149,9,6.2],[-13,0,-23,12,8.2],[2,0,15,11,8.5],[3,0,27,7,5.6],[50,3.6,46,9,6.6],[26,1.8,40,7,9]]){
  room(x,y,z,w,d,Number(d<8),1.96+.73*hash(x,z))
 }
 // Sacred plaza and the exposed granite knoll beyond it.
 run(-19,-99,0,1,19,2.2,3.45,[[4,2.5,1,2.96],[9.5,2.5,1,2.96],[15,2.5,1,2.96]],1)
 run(-29,-99,1,0,10,2.2,3.41,[],1);run(-29,-80,1,0,10,2.2,2.4)
 for(let k=0;k<9;k++){
  let y=6.61+k*1.68,rx=25-1.95*k,rz=34-2.72*k
  for(let j=0;j<13;j++){
   const xz=(i,r)=>[-40+(rx+r)*(1+.15*sin(i*TAU*3/13)+.033*k)*cos(i*TAU/13)-.5*k,-133+(rz+r)*sin(i*TAU/13)+.97*k]
   bench(xz(j,-rx),xz(j+1,-rx),xz(j+1,0),xz(j,0),y,y-5,pick(sage))
  }
  st(-40-.5*k,y,-133+rz+.97*k,0,-1,8,.21,1.16,.325)
 }
 rock(s,0x999780,-40,20.6,-133,4.9,2.7,4.1,terrain)
 box(s,0xaaa58e,-40,23,-133,1.34,1.61,1.3,terrain,[0,.4,0])
 room(-15,0,-184,12,6,2);room(6,0,-184,12,6,2)
 room(-41,33.66,164,9.8,5.6,2)
 for(let [x,y,z,d,w] of [[-13,0,34,9,13],[3,0,37,12,11],[-11,0,-139,17,10],[2,0,-128,11,15],[3,0,-111,14,13],[12,0,-71,7,5]]){
  run(x,z,1,0,w,y,2.32,[[w*.45,1.2,0,2.07]])
  run(x,z,0,1,d,y,1.44);run(x+w,z,0,1,d,y,1.44)
 }
 for(let z of [-95,-16,25]){
  run(-44,z,1,0,10,4.4,1.55)
  run(33,z,0,1,12,1.8,1.78)
 }
 for(let a=0;a<4;a++)room(39,1.87*(a*2+3),68+12.8*a,8,5.2,a<2?2:1)
 for(let i=0;i<98;i++)rock(s,pick(stones),r(-54,-27),r(3.9,5.1),r(-102,-70),r(.8,3.3),r(1,4.3),r(.84,2.6),terrain,[.43,i,r(-.7,.7)])
 // Curved tower of the sun, fitted to the outcrop.
 rock(s,0xa49b89,-8,.35,22,7.6,3.65,7.3,terrain)
 for(let i=0;i<17;i++){
  let a=i*.225,b=a+.225,px=j=>-8+5.4*cos(j),pz=j=>22+5.4*sin(j)
  run(px(a),pz(a),(px(b)-px(a))/1.213,(pz(b)-pz(a))/1.213,1.22,2.26,3.15,[4,11].includes(i)?[[.61,.73,.96,2.68]]:[],.77)
 }
 for(let i=0;i<190;i++){
  let x,z,y
  if(i<92){
   z=r(-137,39);x=z< -93?r(-15,-13):z< -50?r(.2,10):z<9?r(.91,19):r(14.5,19.7);y=0
   if(abs(x-16)<2.7&&abs(z-28)<5)continue
  }
  else if(i<155){x=pick([-23,31])+r(-1.4,1.4);z=r(64,167);y=farm(z)*1.87}
  else {x=r(-36,36);z=r(171,179);y=farm(z)*1.87}
  person(s,x,y,z,r(.82,1.09),pick(shirts),undefined,r(0,TAU))
 }
 for(let [x,y,z] of [[16,0,-49],[18,0,-45],[-8,0,-154],[67,3.6,21],[-65,6.6,-118]]){
  rod(s,0x61452e,[x,y,z],[x+.2,y+6.2,z],.27)
  for(let i=0;i<31;i++){
   let a=i*2.4,b=r(.3,3.7),X=x+cos(a)*b,Z=z+sin(a)*b,Y=y+8+r(-1.1,1)-b*.47
   rod(s,0x6c543b,[x,y+3.84,z],[X,Y,Z],.1);rock(s,pick(shade),X,Y,Z,1.62,1.39,1.61,terrain,[i,a,b])
  }
 }
 turf.make(s);wall.make(s,'terrain',1)
 return s
}

function derive(base){
 return new T.ShaderMaterial({vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,
  uniforms:base.uniforms,side:T.DoubleSide,vertexColors:true})
}
function weather(p){
 // Animated cloud banks. Inside each ellipsoid, integrate varying wind-blown density
 // along the visible chord. Tangential wisps are less opaque than the body of the veil.
 let shells=[],bank=(x,y,z,w,h,d,gain)=>{
  let available=(z-d)*.41-w
  x=Math.sign(x)*min(abs(x),max(0,available));w=min(w,.41*(z-d)-abs(x))
  shells.push({x,y,z,w,h,d,gain})
 }
 for(let k=0;k<19;k++){
  let a=k*2.4,s=sign(),z=r(1160,2125),x=s*r(134,396)
  if(abs(x)>.383*z)x*=.73
  bank(x,r(175,437),z,r(95,194),r(37,66),r(97,209),r(.38,.94)*(s>0?.53:1))
 }
 for(let k=0;k<19;k++)bank(r(-245,245),r(383,576),r(815,1610),r(140,285),r(15,71),179,.73)
 for(let [x,y,z,w,h,d] of [[-352,259,2350,129,41,94],[-214,328,2269,87,32,57],[-314,333,2103,124,42,68],[-448,251,2780,87,31,75],[363,188,2129,108,29,97],[281,354,2212,141,38,96],[268,411,2050,69,31,107]])bank(x,y,z,w,h,d,.61)
 bank(125,426,3085,215,42,84,.85);bank(-35,443,3040,178,39,74,.47)
 let mt=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,uniforms,
  vertexShader:`attribute float peakDensity;
   varying vec3 uvw,center,axis;varying float amp;
   void main(){
    vec4 a=instanceMatrix*vec4(position*1000.,1.);
    uvw=position;axis=1000.*vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    center=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-instanceMatrix[3].xyz;
    amp=peakDensity;
    gl_Position=projectionMatrix*modelViewMatrix*a;
   }`,
  fragmentShader:common+`
   varying vec3 uvw,center,axis;varying float amp;
   void main(){
    vec3 c=center/axis,d=normalize(uvw-c);
    float t=max(.0,dot(uvw,d)),h=min(t,distance(c,uvw)*.5);
    vec3 f=uvw-d*h;
    float w=max(.0,.91-dot(f,f));
    vec3 m=f*axis*.061+axis.zxy+vec3(tm*.112,0.,0.);
    float u=n(m.xy*.41)+n(m.zy*.71);
    vec2 q=vec2(m.x+.71*m.z,m.y-.53*m.x+.19*m.z)+u;
    float v=.57*fb(q*.67)+.44*fb(m.zy*.54+.47*m.x)+.17*fb(m.zy*1.63)+.09*fb(m.xy*2.5+tm*.02);
    float a=.651*amp*smoothstep(.0,.66,w)*smoothstep(.34,.91,v+.049*w)*min(1.,h*2.6);
    vec3 k=mix(vec3(.37,.48,.59),vec3(.92,.908,.81),clamp(.29+.46*f.y+.36*v,.0,1.));
    gl_FragColor=vec4(k,a);
   }`})
 let g=geos.s.clone();g.setAttribute('peakDensity',new T.InstancedBufferAttribute(Float32Array.from(shells,a=>a.gain),1))
 let clouds=new T.InstancedMesh(g,mt,shells.length);clouds.renderOrder=5
 shells.forEach(({x,y,z,w,h,d},i)=>clouds.setMatrixAt(i,new T.Matrix4().makeScale(.001*w,.001*h,.001*d).setPosition(x,y,z)))
 clouds.computeBoundingSphere();clouds.boundingSphere.radius+=310;p.add(clouds)
}
function gate(s){
 // Polygonal joints shared by adjacent stones. Inset the faces a few millimetres at a
 // time then round off the high points. The return is a second wall on the same joint.
 let cut=faceset(),q=cut.q
 function panel(origin,t,depth,len,rows,color){
  const A=(x,y,z)=>[origin[0]+x*t[0]+(z-.049*y)*t[1],origin[1]+y,origin[2]+x*t[1]-(z-.049*y)*t[0]]
  const levels=rows.map((r,i)=>r.map((x,j)=>[x[0],x[1]]))
  for(let j=1;j<levels.length;j++)for(let i=0;i<len;i++){
   let poly=[levels[j-1][i],levels[j-1][i+1],levels[j][i+1],levels[j][i]],
   cx=poly.reduce((a,b)=>a+b[0]/4,0),cy=poly.reduce((a,b)=>a+b[1]/4,0),c=pick(color),dz=r(-.014,.013),
   ring=(w,z)=>poly.map(([x,y])=>A(x+w*Math.sign(cx-x),y+w*Math.sign(cy-y),z))
   let prev=ring(.001,-depth)
   q(...prev,c,.67)
   for(let [w,z,k] of [[.002,-.055+dz,.54],[.012,dz-.009,.85],[.028,dz,1.05]]){
    const g=ring(w,z)
    for(let k0=0;k0<4;k0++){
     let k1=(k0+1)%4;q(prev[k0],prev[k1],g[k1],g[k0],c,k*.73,k)
    }
    prev=g
   }
   q(...prev,c,.86,1)
  }
 }
 const joints=[[[0,-.03],[1.79,-.03],[3.6,-.03],[5.15,-.03],[7.66,-.03],[9.5,-.03],[12.59,-.03]],
 [[0,1.22],[1.77,1.18],[3.21,.88],[5.43,.9],[7.43,1.32],[9.73,1.21],[12.59,1.13]],
 [[0,1.79],[1.35,1.88],[3.4,1.93],[5.22,1.63],[7.02,1.67],[9.5,2.2],[12.59,2.25]],
 [[0,2.71],[1.42,2.6],[3.24,2.75],[5.26,2.77],[7.59,2.42],[9.74,2.64],[12.59,2.7]],
 [[0,3.28],[1.21,3.32],[3.61,3.38],[5.1,3.26],[7.73,3.19],[9.64,3.31],[12.59,3.29]]]
 panel([18.05,0,42.4],[0,1],1.04,6,joints,stones)
 panel([18.05,0,42.4],[1,0],1.02,3,joints.map((a,j)=>[[-5,a[0][1]],[j%2?-3.64:-3.3,a[1][1]],[-1.06,a[0][1]],[0,a[0][1]]]),stones)
 panel([20.99,0,38.33],[0,1],.38,4,[
 [[0,-.03],[1.5,-.03],[2.9,-.03],[4.4,-.03],[6.32,-.03]],
 [[0,.44],[1.66,.46],[3.12,.38],[4.3,.51],[6.32,.42]],
 [[0,1.01],[1.6,.95],[3.1,.99],[4.22,.98],[6.32,.98]]],stones)
 const g=cut.make(s),material=derive(g.material)
 material.fragmentShader=material.fragmentShader.replace('vec3 c=col;',`vec3 c=col;
 vec2 l=lp.zy+lp.xy*vec2(.997,.14);
 float jointGrit=fb(l*106.)+.26*fb(l*13.)+.27*fb(l*542.);
 float stain=fb(l*vec2(5.,1.16)+.47*fb(l*17.));
 c*=.38+.66*jointGrit+.19*stain;
 c*=mix(vec3(.35,.47,.21),vec3(1.),smoothstep(.05,.35,lp.y-.22*stain));
 c*=1.-.46*smoothstep(.58,.77,stain);
 `)
 g.material=material
 // Rill along the foot of the wall. Water is 115 mm wide, with a stone lip on either side.
 box(s,0x534f3d,18.204,.076,48.65,.342,.15,12.62,'wet')
 for(let k=0;k<14;k++)for(let u of [-1,1])
  box(s,pick(stones),18.204+.116*u,.146,42.85+.9*k,.115,r(.21,.255),.896,'wet')
 box(s,0x1d6c60,18.204,.18,48.65,.12,.025,12.62,water)
 box(s,0x18413d,18.204,.169,48.65,.119,.017,12.62,'base')
 const close=local(s,18.15,.253,45.16,55)
 for(let j=0;j<73;j++){
  let x=.009+hash(j,713)*.098,z=(hash(j,715)-.5)*.45,a=hash(j,113)
  rock(close,[0x32514b,0x87794a,0x2f5051,0x677057][j%4],x,-.077,z,.006+a*.005,.002+a*.008,.012,terrain,[a,j,.61])
 }
 for(let j=0;j<85;j++){
  let x=r(-.035,.003),z=r(-.36,.36),m=r(.009,.026),y=r(-.003,.013)
  E(close,pick(shade),x,y,z,m,m*.63,m*1.91,'leaf')
  for(let k=0;k<9;k++){
   let a=r(-.96,1.29),b=r(-.43,.7),d=r(.005,.024)
   E(close,pick([0x80a826,0x768d1a,0x627f1b,0x344715,0xb0bc3f]),x+r(-m,m),y+m*.64,z+r(-m,m),d*.22,d,d*.27,'leaf',[b,0,-a])
  }
 }
 // Lens-sized drops catch the sun. One drains off a pendant moss stem into a spreading ripple.
 for(let j=0;j<39;j++){
  let z=r(-.303,.29),size=r(.001,.0048),x=r(-.019,.003),y=r(.021,.03)
  egg(close,0x7dcfd4,x,y,z,size,size*1.08,size,glass)
  E(close,white,x+size*.63,y+size*.61,z,size*.28,size*.19,size*.19,lit)
 }
 let bridge=group(close,0,0,0)
 path(bridge,0x909d21,[[-.012,0,.012],[.007,.033,.012],[.032,.028,.012],[.043,.009,.012]],.00173)
 for(let j=0;j<11;j++)E(bridge,j%2?0x8aba2a:0x618e1d,.004+.0027*j,.034-.00007*j*j,.012+(j%2?-.007:.007),.0036,.0018,.012,'leaf',[r(-.6,.6),r(-.7,.7),0])
 let drip=group(close,.043,.003,.012),ring=group(close,.043,-.059,.012)
 egg(drip,0x85beb5,0,.006,0,.0027,.006,.0026,glass)
 egg(drip,0x238999,0,0,0,.0067,.0084,.0068,glass)
 egg(drip,0x67bfc0,.002,-.002,.001,.0047,.0058,.005,'wet')
 egg(drip,white,.0049,.0021,.0017,.00138,.00166,.00142,lit)
 egg(drip,0xbdeefa,.002,-.005,.0042,.0028,.001,.0017,glass)
 for(let i=0;i<26;i++){
  let x=r(-.014,.001),z=r(-.147,.165),h=r(.025,.068),dx=r(.009,.031)
  let a=[x,.006,z],b=[x+dx,h,z+.001]
  rod(close,0x9caa2a,a,b,.00069)
  for(let k=0;k<18;k++){
   let e=k/18,u=k%2===0?1:-1,l=.0062*(1-e*.71)
   E(close,pick([0x3e7026,0x9db63c,0x879325]),mix(x,x+dx,e)+l*.31,mix(.006,h,e),z+u*l*.78,l*.41,.001,l,'leaf',[.42*u,.31*u,.15])
  }
  E(close,0xc8ac40,...b,.0011,.00267,.0012,'leaf',[0,.1,.63])
 }
 add(ring,'t',0x9bdbca,0,0,0,.024,.024,.005,'foam',[PI/2,0,0])
 animate(drip,t=>{
  let a=mod(t-151.5+.89,1.72),b=cl((a-1.02)/.118)
  drip.scale.setScalar(.17+.83*ss(0,.94,a));drip.scale.y*=1+.34*ss(.91,1.048,a)
  drip.position.y=.003-.068*b*b;drip.visible=a<1.14
  ring.scale.setScalar(.074+1.1*ss(1.115,1.67,a));ring.visible=a>1.115&&a<1.64
 },60)
 let foot=local(s,19,0,44,114)
 for(let i=0;i<4600;i++){
  let x=r(-1,4),z=r(-8,10),v=abs(x-.21)
  if((v<.60&&rand()<.94)||x<-.61&&z>-1.6)continue
  let h=r(.02,.118),a=r(-.76,.76)
  rock(foot,pick([0x496520,0x718823,0xb9b841,0x8a9837]),x,h*.38,z,.012,h*.61,.019,'leaf',[r(-.47,.36),z,a])
  if(rand()<.146)rock(foot,pick(stones),x,.005,z,.04,.022,.026,terrain)
 }
 for(let i=0;i<22;i++)box(s,pick(stones),19.48+r(-.03,.05),.005,43.7+i*.51,r(1.16,1.57),r(.019,.071),.505,'wet',[0,r(-.021,.021),0])
 llama(s)
}
function llama(s){
 const body=local(s,21.63,0,41.66,215),flax=0xead8b2,creamW=0xfff0ce,brown=0x86513a,boot=0x473529
 // The axis of the animal is -X. The rump is a little higher than the shoulder.
 for(let x of [-.29,.29])for(let k of [-1,1]){
  let z=.128*k,a=x+.046*k,b=a+(x<0?.038:.108)
  egg(body,x<0?flax:brown,x,.689,z,.18,.28,.129,'cloth',[0,.03,k*.17])
  rod(body,flax,[x,.64,z],[b,.356,z],.083)
  egg(body,flax,b,.35,z,.078,.089,.062)
  rod(body,0xb8a181,[b,.34,z],[a,.093,z],.041)
  E(body,boot,a-.022,.049,z,.069,.053,.048)
 }
 egg(body,flax,.01,.882,0,.604,.32,.282,'cloth')
 egg(body,brown,.282,.915,.049,.339,.31,.259,'cloth')
 egg(body,creamW,-.305,.938,0,.268,.33,.263,'cloth')
 let tail=group(body,.468,.963,0)
 egg(tail,brown,.103,-.01,0,.161,.074,.078,'cloth',[0,0,-.48])
 const collar=group(body,-.36,1.02,0),head=group(collar,0,.724,0)
 egg(collar,flax,0,.293,0,.137,.44,.143,'cloth')
 egg(collar,creamW,-.012,.58,0,.107,.26,.109,'cloth')
 egg(head,creamW,-.027,0,0,.164,.137,.117,'cloth')
 egg(head,flax,-.165,-.047,0,.132,.079,.08,'cloth',[0,0,.26])
 egg(head,0xceb692,-.254,-.07,0,.066,.054,.074)
 egg(head,boot,-.293,-.069,0,.034,.024,.061)
 let jaw=group(head,-.196,-.1,0)
 E(jaw,0x745242,-.024,-.002,0,.077,.014,.057)
 egg(jaw,flax,-.012,-.024,0,.071,.031,.063,'cloth')
 let ears=[]
 for(let k of [-1,1]){
  let e=group(head,.018,.108,.061*k);ears.push(e)
  egg(e,brown,.018,.085,0,.041,.11,.036,'cloth',[.231*k,0,-.29])
  egg(e,0xc48773,-.004,.092,.019*k,.016,.084,.019,'cloth',[.17*k,0,-.29])
  E(head,brown,-.092,.011,k*.094,.071,.068,.029)
  egg(head,0x211311,-.109,.014,k*.114,.0305,.022,.013)
  egg(head,0xfffff0,-.117,.023,k*.125,.006,.005,.003,lit)
  for(let i=-3;i<=3;i++)rod(head,0x311b14,[-.11+.007*i,.033,k*.117],[-.11+.009*i,.043,k*.13],.00145)
  egg(head,0x24150e,-.293,-.068,.052*k,.013,.013,.009)
 }
 // The fleece sits on the three overlapping masses of the shoulders, flank and haunch.
 // Curl each lock down the body, splitting its tip into the light. The neck has its own
 // direction of growth in the moving collar frame.
 function fleece(p,fill){
  const xyz=[],ix=[],cs=[]
  function lock(pos,n,fall,w,c,j){
   let s=V().crossVectors(n,fall).normalize(),turn=w*(hash(j,31)-.5),g=xyz.length/3
   for(let k=0;k<4;k++){
    let h=k/3,dl=[-.009,.006,.012,.016][k],width=w*[.51,1,.77,.035][k]
    for(let side=-1;side<=1;side++){
     let point=pos.clone().addScaledVector(fall,h).addScaledVector(n,dl-(side?.32*w:0))
      .addScaledVector(s,side*width+turn*sin(h*4))
     xyz.push(point.x,point.y,point.z)
     rgb(c,(.69+h*.36)*(side?.98:1.07)).toArray(cs,cs.length)
     if(k&&side>-1){
      let u=g+3*k+side+1
      ix.push(u-4,u-3,u,u-4,u,u-1)
     }
    }
   }
  }
  fill(lock)
  mesh(local(p,0,0,0,67),geo(xyz,ix,cs),0,'cloth')
 }
 fleece(body,lock=>{
  function coat(u,a,j,x,y,z,rx,ry,rz,c){
   let f=sqrt(1-u*u),n=V(u/rx,sin(a)*f/ry,cos(a)*f/rz).normalize()
   const w=.013+.009*hash(j,91)
   lock(V(x+rx*u,y+ry*sin(a)*f,z+rz*cos(a)*f),n,V(.015+hash(j,12)*.022,-.049-.027*hash(j,11),.009*(hash(j)-.5)),w,c,j)
  }
  for(let i=0;i<710;i++){
   let u=r(-.9,.9),a=r(0,TAU),x=.56*u,c=x>.13?brown:pick([0xf1dfbe,flax,0xe3d0ac])
   coat(u,a,i,.01,.882,0,.604,.32,.282,c)
   coat(u,a+.037,i+712,.01,.882,0,.604,.32,.282,c)
  }
  for(let j=0;j<1400;j++){
   const u=hash(j,343)*2-1,a=hash(j,38)*TAU
   if(j<800)coat(u,a,1500+j,-.305,.938,0,.268,.33,.263,j%2?creamW:0xf8e7c5)
   else coat(u,a,1500+j,.282,.915,.049,.339,.31,.259,j%3?brown:0x85533a)
  }
 })
 fleece(collar,lock=>{
  for(let i=0;i<1380;i++){
   let a=r(0,TAU),h=r(-.067,.688),c=pick([0xe8d5b3,0xf5e3c1,0xeddab5]),len=r(.043,.087)
   let u=sqrt(max(0,1-((h-.293)/.44)**2)),v=sqrt(max(0,1-((h-.58)/.26)**2))
   let upper=.107*v-.012*cos(a)>.137*u
   let x=upper?.107*v*cos(a)-.012:.137*u*cos(a),z=(upper?.109*v:.143*u)*sin(a)
   lock(V(x,h,z),V(cos(a),0,sin(a)),V(.009,-len,.008*sin(i)),.009+hash(i,4)*.007,upper?creamW:c,i)
  }
 })
 for(let i=0;i<41;i++)E(head,pick([flax,creamW]),r(-.112,-.044),r(.09,.125),r(-.063,.069),.02,r(.018,.043),.023,'cloth',[.14,i,.23])
 // The highest seed head moves out of reach and springs back, shaking seeds loose.
 const tuft=group(body,-1.52,.008,0)
 for(let i=0;i<12;i++){
  let x=r(-.08,.05),z=r(-.13,.22),h=r(.77,1.27)
  rod(tuft,0x757417,[x,0,z],[x+.059,h,z],.005)
  E(tuft,pick([0xe1b943,0xe88e1b,0xe9ad2e]),x+.05,h,z,.023,.11,.022,'leaf',[.23,0,.23])
  for(let k=0;k<3;k++)E(tuft,0x64922e,x+.027,h*(.27+k*.21),z,.027,.17,.017,'leaf',[k*.5,0,k%2?.44:-.51])
 }
 let motes=group(body,-1.48,1.23,0)
 for(let j=0;j<12;j++)rock(motes,0xffc040,r(-.11,.06),r(-.07,.04),r(-.15,.15),.005,.011,.008)
 animate(body,t=>{
  let b=mod(t-151.46+2.16,5.23),reach=ss(.56,2.09,b)-ss(2.48,3.93,b),
  gust=ss(1.83,2.21,b)-ss(2.35,2.84,b)
  collar.rotation.z=.24+1.06*reach+.025*sin(t*3)
  head.rotation.z=-collar.rotation.z+.08+.16*reach
  head.rotation.y=.28*(1-reach)+.038*sin(6*t)
  ears[0].rotation.z=-.05+.25*sin(3*t);ears[1].rotation.z=.2*sin(2*t+.6)
  tail.rotation.y=.49*sin(2.81*t)
  jaw.rotation.z=.29*(1+sin(t*13))*.5*reach
  tuft.rotation.z=-.068+.17*gust+.034*sin(t*6.1)+.059*sin(b*21)*exp(-3*max(0,b-2.38))*ss(2.25,2.44,b)
  let fall=cl((b-2.09)/.93);motes.visible=fall>0&&fall<1
  motes.position.set(-1.45-.42*fall,1.19+.24*sin(PI*fall)-1.38*fall*fall,.07+.183*fall)
  motes.rotation.z=b*3
 },280)
}
const TX=398,TZ=2650,TY=5.72,brass=0xd0a046,ironblue=0x17436b,plaster=[0xc87246,0xfbd693,0xc58366,0xd1bb90,0xf4ebd2,0x54a99b,0xa4baa7,0xeda947],roofs=[0xb46240,0x58767d,0x827e65,0x6c8586,0x72868c]
function railway(p){
 // Narrow gauge, independently solved bogie positions on the two easing curves.
 const train=group(p),track=local(p,TX,TY,TZ,820)
 for(let z=2120;z<3300;z+=2){
  let x=railX(z+1),a=Math.atan((railX(z+2)-railX(z))*.5),n=hyp(2,railX(z+2)-railX(z))
  box(p,0x655e53,x,TY-.44,z+1,3.14,.69,n+.045,terrain,[0,a,0])
  for(let k of [-.46,.46])box(p,0x6b655c,x+k*cos(a),TY+.028,z+1-k*sin(a),.074,.124,n+.012,iron,[0,a,0])
  for(let i=0;i<3;i++){
   let dz=z+.24+i*.673
   box(track,0x624939,railX(dz)-TX,-.097,dz-TZ,1.83,.113,.184,'wood',[0,a,0])
   if(abs(dz-TZ)<68)for(let k of [-1,1])box(track,0x3c3430,.558*k,-.02,dz-TZ,.146,.065,.104,iron)
  }
 }
 const railCars=[]
 for(let i=0;i<6;i++){
  let car=group(train),locomotive=i===0,blue=locomotive?0x0d4774:0x12588a,yellow=0xffb313
  railCars.push(car)
  box(car,ink,0,.746,0,2.38,.44,13)
  box(car,blue,0,1.27,0,2.57,.73,13)
  for(let k of [-1,1]){
   for(let z of [-4.66,4.66]){
    box(car,0x28343e,k*.63,.432,z,.4,.57,2.39)
    for(let d of [-.77,.77])rod(car,0x403d37,[k*.33,.421,z+d],[k*.768,.421,z+d],.34,iron,'c')
   }
   box(car,yellow,1.289*k,1.411,0,.015,.133,13)
   box(car,blue,0,2.21,k*6.32,2.53,1.26,.34)
   box(car,0x202b32,0,.712,k*6.56,.66,.21,.62)
  }
  if(locomotive){
   box(car,blue,0,2.236,-1.52,2.11,1.62,9.55)
   box(car,yellow,0,1.86,4.85,2.51,.71,3.18)
   box(car,blue,0,2.87,4.85,2.52,1.39,3.03)
   box(car,0xe1dccb,0,3.591,4.73,2.73,.155,3.44)
   box(car,yellow,0,.64,6.58,2.48,.36,.17)
   for(let k of [-1,1]){
    box(car,0x133f48,k*.59,2.81,6.381,.993,.797,.053)
    box(car,0xa9dcef,k*.59,2.81,6.419,1,.807,.015,glass)
    box(car,0x173c45,k*1.263,2.8,5.18,.035,.79,1.93)
    box(car,yellow,k*1.15,2.137,6.48,.15,.67,.17)
    for(let j=0;j<23;j++)box(car,0x242f37,k*1.06,2.434,-4.76+.28*j,.06,.891,.173)
    rod(car,yellow,[1.19*k,1.61,-6],[1.19*k,1.61,3.19],.043)
    for(let z=-6;z<3;z++)rod(car,0xeddbac,[k*1.24,1.525,z],[k*1.24,2.102,z],.024)
    egg(car,0xffdd81,.822*k,1.834,6.47,.116,.11,.053,lit)
    egg(car,0xffecb3,.119*k,3.361,6.419,.096,.096,.059,lit)
   }
   box(car,0x17446b,0,1.769,6.53,1.1,.398,.079)
   for(let k of [-1,1]){
    rod(car,yellow,[k*1.11,1.1,6.666],[k*1.11,2.446,6.666],.023)
    rod(car,yellow,[k*1.11,2.446,6.666],[k*.392,2.446,6.666],.024)
    rod(car,0x0f1e28,[k*.29,2.44,6.462],[k*.87,2.67,6.462],.024)
    rod(car,0x0f1e28,[k*.286,2.44,6.467],[k*.39,2.87,6.467],.016)
    rod(car,0x171c21,[k*.151,.878,6.52],[k*.492,.457,6.638],.051)
    box(car,0x111929,k*.23,.746,6.613,.316,.267,.273,iron)
    for(let j=0;j<5;j++)box(car,0x674e32,k*(.475+j*.174),.563,6.684,.05,.28,.028,iron,[0,0,.42*k])
   }
   box(car,blue,0,1.13,6.655,2.56,.15,.33)
   box(car,yellow,0,2.29,6.443,2.438,.077,.043)
   rod(car,ironblue,[.73,3.71,4.8],[.73,3.71,5.29],.08,iron,'c')
   for(let j=-2;j<3;j++)box(car,cream,0,1.77+j*.061,6.58,.9,.021,.022)
   for(let j=-4;j<=0;j+=2)cyl(car,0x1c2633,0,3.08,j,.67,.2,.67)
  }else{
   box(car,0x2b4754,0,2.244,0,2.411,1.001,12.4)
   box(car,blue,0,2.887,0,2.59,.38,13)
   box(car,0xe9e2c9,0,3.23,0,2.24,.21,13)
   for(let s of [-1,1]){
    for(let j=0;j<10;j++){
     let z=-5.46+j*1.202
     box(car,0x6da5ae,s*1.267,2.22,z,.044,1.14,1.10,glass)
     box(car,0x317184,s*1.11,3.147,z,.5,.076,1.09,iron,[0,0,-.61*s])
     box(car,blue,s*1.213,2.221,z+.592,.17,1.31,.13)
     if(j%3===1)box(car,0xe49a46,s*1.221,2.34,z,.026,.88,.29,cloth)
    }
    box(car,0xffc537,s*1.307,2.907,0,.017,.13,12.94)
   }
  }
 }
 animate(train,t=>{
  let z=2700+445*sin((t-175)*.023)
  for(let i=0;i<railCars.length;i++){
   let a=railX(z+4.66),b=railX(z-4.66),f=(a-b)/9.32
   railCars[i].position.set((a+b)/2,TY,z)
   railCars[i].rotation.y=Math.atan(f)
   z-=13.38/sqrt(1+f*f)
  }
 })
}
function townscape(p){
 railway(p)
 let t=group(p,TX,TY,TZ),street=local(t,0,0,0,246)
 box(t,0x887865,0,-.38,0,48,.591,211,terrain)
 for(let dir of [-1,1]){
  box(t,0x83786b,dir*8,-.14,0,12.95,.262,191,'tile')
  for(let j=-56;j<=56;j++){
   for(let i=0;i<10;i++)box(street,pick([0x948875,0x796f66,0x968d7c,0x928570,0xb3a699]),dir*(1.747+i*.532),-.038,j*.67+(i%2?.34:0),.525,.08,.657,'tile')
   box(street,0xbfb096,dir*1.47,.005,.67*j,.13,.081,.657,terrain)
   for(let k=0;k<9;k++)rock(street,pick(stones),dir*r(.81,1.39),-.051,.67*j+r(-.3,.3),.069,.06,.073)
  }
 }
 // Hillside barrios climb the cross streets. Service courts, water storage and tin roofs.
 for(let i=0;i<7;i++)for(let j=-10;j<=10;j++){
  let z=j*9.88+(i%2)*1.34,x=23.82+i*14.8,y=lane(x+TX)-TY,w=r(9.4,13.8),d=r(7.1,9.6),h=r(6.68,14.25)
  if(j===2||j===-6)continue
  box(t,pick(plaster),x,y+h*.5-1.2,z,w,h+2.4,d,town)
  for(let s of [-1,1])box(t,pick(roofs),x,y+h+.396,z+s*d*.25,w+1.2,.179,d*.551,iron,[s*.17,0,0])
  if(rand()>.54)cyl(t,0x243e4c,x+2,y+h+1.18,z+1,.719,1.27,.719)
 }
 for(let z of [-58.92,20.28]){
  for(let j=0;j<119;j++)box(t,pick(stones),23+j*.78,j*.21-.2,z,.789,.432,5.9,terrain)
  for(let k=0;k<31;k++){
   let x=r(24,112)
   person(t,x,.21*floor((x-23)/.78),z+r(-2,2),r(.84,1.07),pick(shirts),undefined,r(-1,1))
  }
 }
 for(let side of [-1,1])for(let j=-11;j<=11;j++){
  let z=8.28*j,h=3.18*pick([2,3,3,3,4]),c=pick(plaster),roof=pick(roofs),trim=pick([0x106d79,0x7b381d,0x364536,0x164074,0xd87b2b,0x4d171c]),x=7.04*side
  if(j===-7||j===3||side<0&&j===-5)continue
  let main=abs(z)<39
  if(!main){
   box(t,c,x+side*4.76,h*.5-.35,z,9.52,h+.7,8,town)
  }else{
   box(t,c,x+side*9.16,h*.5,z,1,h,8.13,town)
   box(t,0x622e1a,x+side*7.97,h*.49,z,.85,h,7.73,'wood')
   for(let k of [-1,1]){
    box(t,c,x+4.49*side,h*.5,z+k*3.999,9.36,h,.241,town)
    box(t,trim,x-.115*side,h*.5,z+k*3.946,.326,h,.316,'wood')
   }
   for(let f=1;f<h/3.18-.01;f++){
    let y=f*3.18
    box(street,0xb7a086,x+side*4.14,y,z,9.36,.21,8.15)
    box(t,c,x+.22*side,y+.48,z,.53,.97,8.08)
    box(t,c,x+.22*side,y+2.96,z,.53,.43,8.08)
    for(let k of [-1,0,1]){
     box(street,0x172e35,x+1.17*side,y+1.845,z+k*2.54,.329,1.831,2.41)
     box(street,0x70a5ac,x+.196*side,y+1.845,z+k*2.54,.033,1.807,2.25,glass)
     for(let m of [-1,0,1])box(street,trim,x+.12*side,y+1.841,z+k*2.54+m*1.23,.16,1.96,m===0?.08:.18,'wood')
     if(rand()>.4)box(street,pick([0xc3ac70,0xebe3bd,0x875432]),x+.652*side,y+1.85,z+k*2.54+.34,.028,1.72,1.32,cloth)
    }
    for(let k of [.91,2.776])box(street,trim,x-.07*side,y+k,z,.187,.134,7.9,'wood')
    if(f===1||rand()<.64){
     box(t,trim,x-.64*side,y,z,1.37,.16,7.71,'wood')
     box(street,trim,x-1.23*side,y+1.04,z,.083,.097,7.81,'wood')
     for(let k=-16;k<=16;k++)box(street,trim,x-1.23*side,y+.55,z+k*.239,.05,.944,.056,'wood')
     for(let k of [-3,-.7,1.54]){
      box(street,0x94523a,x-1.38*side,y+1,z+k,.263,.248,1.153)
      for(let n=0;n<16;n++){
       let zz=z+k+r(-.62,.62)
       rock(street,pick(shade),x-1.455*side,y+1.16,zz,.18,.2,.179)
       E(street,pick([0xf05a33,0xf68b91,0x996ace]),x-1.59*side,y+1.272,zz,.058,.049,.06)
      }
     }
    }
   }
   if(j||side<0){
    // Open front dining counter with woven runners, lamps and produce.
    for(let k of [-1,1]){
     box(street,trim,x+.49*side,1.152,z+k*3.125,1.16,2.313,1.67,'wood')
     for(let n=0;n<8;n++)box(street,pick(shirts),x-.138*side,.43+n*.216,z+k*3.11,.19,.172,1.51,cloth)
     person(street,x+1.69*side,0,z+k*1.22,.93,pick(shirts),undefined,-side*1.595)
     rod(street,bark,[x+2*side,3.02,z+2*k],[x+2*side,2.46,z+2*k],.021)
     E(street,0xffbc50,x+2*side,2.45,z+2*k,.19,.28,.19,lit)
    }
    box(street,trim,x-.22*side,.49,z-.79,.91,.98,3.21,'wood')
    box(street,0xc88542,x-.22*side,.996,z-.79,1.09,.098,3.33,'wood')
    for(let n=0;n<56;n++)E(street,pick([0xfa9823,0xeabb40,0x668427]),x+side*r(-.56,0),r(1.09,1.173),z+r(-2.04,.45),.116,.122,.101)
   }
   let clothColor=pick([0xed8d20,0xd4452d,0xe94719,0x23858d,0xf9b010,0xc63841])
   for(let k=-8;k<=8;k++){
    let col=k%5===1?0xffdfa0:clothColor
    box(street,col,x-.93*side,2.79,z+k*.46,2.17,.069,.461,cloth,[0,0,side*.248])
    box(street,col,x-1.969*side,2.426,z+k*.46,.061,.286,.464,cloth)
    E(street,col,x-1.975*side,2.306,z+k*.46,.047,.141,.232,cloth)
   }
   for(let k of [-3.31,3.34])rod(street,steel,[x,1.78,z+k],[x-1.944*side,2.49,z+k],.021,iron)
   for(let k of [-1,1])rod(street,0x555452,[x-.357*side,0,z+3.748*k],[x-.357*side,h,z+3.748*k],.065,iron)
  }
  for(let k of [-1,1]){
   box(t,roof,x+4.47*side,h+.414,z+k*2.063,10.68,.15,4.527,iron,[.19*k,0,0])
   if(main)for(let i=0;i<50;i++)box(street,rgb(roof,1.17),x-.71*side+i*.21*side,h+.497,z+k*2.063,.052,.061,4.53,iron,[.19*k,0,0])
  }
 }
 for(let z=-85;z<84;z+=13){
  for(let k of [-1,1]){
   rod(t,0x7d6f5c,[3.93*k,0,z],[3.98*k,7.2,z],.111)
   box(t,0x584b3d,3.98*k,6.62,z,1.26,.119,.118)
   for(let d of [-1,0,1]){
    let a=[],h=6.68+.2*d
    for(let i=0;i<=9;i++)a.push([3.98*k+d*.42,h-.45*sin(PI*i/9),z+13*i/9])
    path(street,0x232524,a,.017)
   }
  }
  let strand=[]
  for(let k=-9;k<=9;k++){
   let x=k*.44,y=5.11+.043*x*x
   strand.push([x,y,z])
   if(k%2===0)cone(street,pick([0xf47623,0xd92f32,0xdf2b56,0xf2c63b,0x0e7e96]),x,y-.229,z,.211,.464,.034,cloth,[.05,.2,PI])
  }
  path(street,0x322c27,strand,.011)
 }
 for(let i=0;i<169;i++){
  let z=r(-88,88),x=sign()*r(2.38,5.28)
  if(hyp(x+2.5,z-10)<2.8||abs(x-3.94)<.43&&abs(z%13)<1)continue
  let scale=r(.81,1.04),ang=r(-PI,PI)
  if(z>1.9&&z<7.36&&x<0)continue
  person(t,x,0,z,scale,pick(shirts),undefined,ang)
  if(i%5===0){
   E(street,pick(shirts),x-.188*sin(ang),1.15*scale,z-.188*cos(ang),.191*scale,.32*scale,.149*scale,cloth,[0,ang,0])
   cyl(street,0xd4b074,x,1.67*scale,z,.208*scale,.032,.208*scale)
   cyl(street,0xc19b57,x,1.714*scale,z,.135*scale,.095,.135*scale)
  }
 }
 juice(t)
}
const dyes=[0xc52e3c,0xe6850d,0x203645,0xf3cc69,0x941536,0x1f7990,0xe7c5a6]
function runner(p,x,y,z,n,w,color=0xb33523){
 // Woven stepped lozenges, lint and fringes. Warp is parallel with the z axis.
 const tile=w/n
 box(p,color,x,y,z,.032,w*.8,w,cloth)
 for(let i=0;i<n;i++){
  const u=z+(i-n/2+.5)*tile,bh=.8*w
  let k=abs(3-i%6)
  for(let d of [-1,1]){
   for(let j=0;j<3;j++)box(p,[0x8d162b,0xffdf89,0x203953][j],x+.017,y+d*(k*tile*.77+j*.026),u,.006,.03,tile*1.003,cloth)
  }
  box(p,i%2?0xf5b525:0xe59e31,x+.019,y,u,.005,.027,tile)
  rod(p,pick(dyes),[x,y-bh*.5,u],[x+.004,y-bh*.5-r(.07,.124),u],.006,cloth)
 }
 for(let d of [-1,1])for(let i=0;i<4;i++)box(p,dyes[i],x+.021,y+d*(.4*w-.018*i),z,.005,.016,w,cloth)
}
function juice(t){
 const p=local(t,0,0,0,102),pine=0x7b472c,teal=0x087370,blue=0x005458,tile=0xf8e4b2,bronze=0xa56134
 // A market juice bar open to the railway. There is a gap in the counter at the south end.
 box(p,0x645444,11.41,-.17,0,8.8,.318,7.93,'tile')
 box(p,teal,8.45,.431,-.46,.91,.86,5.96,'wood')
 box(p,0xdaa76e,8.45,.898,-.46,1.02,.084,6.12,'wood')
 box(p,blue,8.91,.775,-.46,.061,.099,6,'wood')
 for(let i=0;i<6;i++)runner(p,8.921,.513,-2.95+i*.973,24,.958,pick(dyes))
 for(let k of [-1,1]){
  let z=k==1?2.38:-2.14
  box(p,teal,8.17,1.68,z,.18,3.34,.18,'wood')
  box(p,blue,8.17,1.01,z,.23,.28,.23,'wood')
  box(p,cream,8.17,2.47,z,.26,.21,.26,'wood')
  rod(p,teal,[8.17,1.86,z],[8.17,2.67,z-k*.61],.083,'wood')
  box(p,teal,9.95,1.36,3.777*k,5.81,2.78,.289,'wood')
  for(let i=0;i<12;i++)for(let j=0;j<8;j++)box(p,(i+j)%7===1?0x159292:0xf4d6a4,7.26+i*.31,.173+j*.31,3.604*k,.298,.297,.061,'tile')
  for(let lvl=0;lvl<3;lvl++){
   let h=1+lvl*.514
   box(p,pine,9,h,3.36*k,3.54,.059,.473,'wood')
   for(let i=0;i<17;i++){
    let x=7.44+i*.185,c=pick([0x694239,0xf2c248,0x75a352,0xd67131])
    cyl(p,c,x,h+.139,k*3.37,.067,.228,.067)
    cyl(p,cream,x,h+.161,k*3.37,.069,.059,.069)
    cyl(p,0x864228,x,h+.263,k*3.37,.073,.03,.073,iron)
   }
  }
 }
 box(p,blue,8.17,2.685,0,.227,.213,7.76,'wood')
 for(let j=0;j<26;j++)box(p,j%3===1?0x994728:0x875338,11.31,3.019,-3.697+j*.292,8.31,.035,.287,'wood')
 for(let j=0;j<5;j++)box(p,0x5e3925,11.31,2.905,-3.497+j*1.71,8.31,.177,.128,'wood')
 for(let i=0;i<6;i++)runner(p,8.23,2.513,-2.751+1.127*i,24,1.129,pick([0xb1282b,0xa32e37,0x8f192a]))
 for(let k of [-1,1]){
  rod(p,ink,[9.148,2.877,k*1.561],[9.148,2.286,k*1.561],.009)
  cone(p,0xcb541e,9.148,2.262,k*1.561,.235,.27,.235,iron)
  egg(p,0xffdb87,9.148,2.144,k*1.561,.08,.12,.08,lit)
 }
 for(let z of [-2.99,1.88]){
  for(let k of [-1,1])for(let j of [-1,1])rod(p,pine,[9.5+.19*k,.024,z+.19*j],[9.5+.116*k,.673,z+.116*j],.034,'wood')
  cyl(p,pine,9.5,.652,z,.267,.071,.267,'wood')
  cyl(p,0xcc5432,9.5,.692,z,.263,.044,.263,cloth)
 }
 const cart=group(p,8.46,.94,0)
 function crate(x,z,type=0){
  let rind=type?[0x47842a,0xb0b632,0x629421]:[0xfd8808,0xfbb111,0xe85e0a,0xffab1c]
  for(let k of [-1,1])for(let j of [0,1]){
   box(cart,bronze,x+.235*k,.037+.075*j,z,.026,.06,.622,'wood')
   box(cart,bronze,x,.037+.075*j,z+.306*k,.476,.06,.026,'wood')
  }
  for(let layer=0;layer<4;layer++)for(let j=0;j<6-layer;j++)for(let k=0;k<4-layer;k++){
   let a=x+(k-1.5+layer*.5)*.106,b=.061+.082*layer,d=z+(j-2.5+layer*.5)*.102
   egg(cart,pick(rind),a,b,d,.054,.052,.052)
   if(rand()>.66)E(cart,0x447628,a+.006,b+.049,d,.016,.005,.033,'leaf',[.3,j*.8,.7])
  }
 }
 crate(.198,1.023);crate(.204,-1.38,1)
 for(let i=0;i<3;i++){
  let x=-.242,z=.954+.194*i
  E(cart,0xcb8a2d,x,.18,z,.097,.159,.098)
  for(let j=0;j<36;j++){
   let a=j*2.4,h=j/36
   E(cart,j%2?0xb6a323:0xc79a2a,x+.09*sin(a),.054+.267*h,z+.09*cos(a),.022,.029,.023)
  }
  for(let j=0;j<11;j++)E(cart,pick(shade),x+.044*sin(j*2.4),.366,z+.044*cos(j*2.4),.018,.131,.032,'leaf',[.42*sin(j*2.4),j*2.4,.51*cos(j*2.4)])
 }
 // Two bunches of hanging fruit with a curled spine and the dried end of each flower.
 for(let k of [-1,1]){
  let x=8.29,z=k*1.35
  rod(p,pine,[x,2.31,z],[x,1.86,z],.016)
  for(let j=0;j<22;j++){
   let a=j*2.4,dx=cos(a),dz=sin(a),y=1.812+j*.0126
   let pts=Array.from({length:7},(_,i)=>[x+dx*(.057+.126*sin(i*.31)),y-i*.027,z+dz*(.057+.126*sin(i*.31))])
   path(p,pick([0xfab817,0xeaca14,0xe8ab18]),pts,.024)
   E(p,pine,...pts[6],.013,.013,.013)
  }
 }
 // Metal lever press. The ram descends with the handle, juice runs, then the full glass stays.
 const g=group(cart,.105,0,.236),polish=0xb7c4bd,red=0xd4432b
 box(g,blue,0,.025,0,.294,.048,.276,iron)
 for(let k of [-1,1])box(g,ink,0,.013,k*.108,.286,.029,.04)
 for(let [y,a,h] of [[.075,.042,.084],[.28,.025,.397],[.462,.047,.103]])cyl(g,a<.03?polish:teal,-.104,y,0,a,h,a,iron)
 box(g,teal,-.035,.479,0,.206,.074,.094,iron)
 box(g,teal,-.036,.277,0,.152,.037,.053,iron)
 rod(g,polish,[.012,.492,-.073],[.012,.492,.074],.031,iron,'c')
 cyl(g,polish,.032,.278,0,.098,.042,.098,iron)
 cyl(g,teal,.032,.262,0,.076,.025,.076,iron)
 cyl(g,polish,.032,.238,0,.015,.048,.015,iron)
 let orange=group(g,.032,.295,0)
 egg(orange,0xfe9812,0,.026,0,.069,.05,.069)
 let lever=group(g,.012,.492,0),piston=group(g,.032,.418,0)
 for(let k of [-1,1])rod(lever,red,[0,.005,.052*k],[.193,.115,.012*k],.018,iron)
 rod(lever,polish,[.135,.082,0],[.364,.236,0],.015,iron,'c')
 rod(lever,red,[.29,.181,0],[.412,.267,0],.03,'wood','c')
 egg(lever,red,.412,.267,0,.03,.03,.03)
 cyl(piston,polish,0,.096,0,.018,.198,.018,iron)
 cyl(piston,red,0,.011,0,.083,.044,.083,iron)
 egg(piston,red,0,.024,0,.074,.046,.074,iron)
 cyl(g,0xa7d9df,.032,.132,0,.057,.161,.057,glass)
 add(g,'t',0xdcf6e8,.032,.212,0,.056,.056,.048,glass,[PI/2,0,0])
 let level=group(g,.032,.054,0),stream=group(g,.032,.212,0)
 cyl(level,0xff9705,0,.068,0,.05,.136,.05)
 cyl(level,0xffdb6a,0,.141,0,.05,.012,.05)
 cyl(stream,0xffaa13,0,-.08,0,.004,.166,.004,lit)
 for(let j=0;j<32;j++)E(level,0xfff2a0,r(-.034,.034),.147,r(-.034,.034),.005,.002,.005)
 animate(g,t=>{
  let u=operated[12],a=t-operatedAt[12],s=u?ss(.02,.68,a):1-ss(.02,.69,a),f=u?ss(.37,1.61,a):1-ss(.09,.72,a)
  lever.rotation.z=-1.061*s;piston.position.y=.418-.087*s
  orange.scale.y=1-.79*s;level.scale.y=.07+.93*f
  stream.visible=u&&a>.33&&a<1.61;stream.scale.y=1-.83*f
 },160)
 // Stacked saucers, a blender, folded paper cones, striped drinking straws.
 for(let j=0;j<7;j++)cyl(cart,j%2?cream:teal,.276,.011+.017*j,-.534,.114,.022,.114,'tile')
 cyl(cart,teal,.315,.085,-.121,.051,.17,.051,'tile')
 for(let j=0;j<21;j++){
  let x=.315+r(-.03,.03),z=-.121+r(-.03,.03)
  rod(cart,pick(dyes),[x,.12,z],[x+r(-.038,.038),r(.217,.299),z+r(-.032,.032)],.004)
 }
 cyl(cart,red,-.182,.113,-.911,.104,.226,.104,iron)
 cyl(cart,0x8ac2c1,-.182,.369,-.911,.106,.29,.106,glass)
 cyl(cart,ink,-.182,.527,-.911,.116,.036,.116)
 cyl(cart,0xc34d58,-.182,.277,-.911,.101,.1,.101)
 let f=figure(p,7.735,0,-.589,{yaw:1.29,shirt:0x28a99a,pants:0x323346,skin:0xbc754c,hair:0x261711,hairStyle:'bun',scale:.974,grip:.69})
 let knife=group(cart,-.197,.09,-.323)
 box(knife,polish,0,0,0,.031,.024,.134,iron)
 rod(knife,pine,[-.1,0,0],[-.004,0,0],.018)
 box(cart,0xc99953,-.205,.012,-.352,.374,.022,.404,'wood')
 egg(cart,0xeba12d,-.19,.05,-.349,.069,.051,.071)
 animate(f.root,t=>{
  let y=.037*sin(4*t)
  f.head.rotation.x=.258+.05*sin(t*2);f.head.rotation.y=-.168+.086*sin(t*.65)
  f.arm(-1,[-.23,1.11,.18],[-.054,1.074+y,.493]);f.arm(1,[.297,1.11,.128],[.008,1.081,.529])
  knife.position.y=.082+y
 },110)
}
function birds(p){
 for(let i=0;i<2;i++){
  const g=group(p),dark=0x202128,cape=0xbabbb8
  egg(g,dark,0,0,0,.149,.136,.42,'cloth')
  egg(g,0xe2d8c8,0,.027,.293,.126,.117,.118)
  egg(g,0x703632,0,.029,.411,.069,.079,.119)
  egg(g,0xc5a775,0,.006,.522,.036,.045,.06)
  for(let k=-4;k<=4;k++)E(g,dark,.045*k,0,-.472,.044,.014,.24,'cloth',[0,-k*.071,0])
  for(let side of [-1,1]){
   let wing=group(g)
   egg(wing,dark,side*.47,.037,.024,.53,.066,.227,'cloth',[0,.08*side,.09*side])
   for(let j=0;j<18;j++){
    let x=.241+j*.055
    E(wing,dark,x*side,.082,-.146-.038*x,.071,.021,.168,'cloth',[0,-.27*side,0])
    E(wing,i?0x908578:cape,x*side,.107,.03-.044*x,.069,.017,.116,'cloth',[0,-.28*side,0])
   }
   for(let j=0;j<8;j++)E(wing,dark,(1.276+.043*sin(j*.61))*side,.114+j*.003,.189-j*.079,.284,.018,.05,'cloth',[0,(j-2)*.127*side,.081*side])
   animate(wing,t=>wing.rotation.z=side*(.053+.04*sin(2*t+i)+.128*sin(t*4)*ss(.75,1,sin(t*.71))),880)
  }
  animate(g,t=>{
   let a=2.45+i*.485+(t-153.91)*.383,r=25.6-i*3.3
   g.position.set(191+r*cos(a),432.5+3.5*i+3*sin(.6*t),2944+r*sin(a))
   g.rotation.set(.02*cos(a),-a,.31+.07*sin(2*a),'YXZ')
  })
 }
}
function riverfront(p){
 const t=group(p,TX,TY,TZ),d=local(t,0,0,0,490)
 // The rail terrace turns into a riverside promenade at both bridge streets.
 for(let i=-53;i<53;i++){
  let z=i*2,u=east(z+TZ)-TX+26.6
  box(t,0x82715f,u*.5-9,-2.87,z,-u-16,5.56,2.07,'terrain')
  box(t,0xbca887,u,-.089,z,.553,.225,2.08,'wet')
  if(abs(z-25)>2.82&&abs(z+58)>2.92){
   rod(d,0x354241,[u,0,z],[u,.96,z],.055,iron)
   for(let h of [.41,.91])rod(d,ironblue,[u,h,z],[east(z+TZ+2)-TX+26.6,h,z+2],.041,iron)
  }
  if(i%5===0&&abs(z-25)>4&&abs(z+58)>4){
   let x=max(u+1,-22)
   cyl(t,0x866046,x,-.13,z,.86,.75,.86,'brick')
   rod(t,0x57341c,[x,.14,z],[x+.29,4.74,z],.159,'wood')
   for(let j=0;j<11;j++){
    let a=j*2.397,dx=cos(a)*1.16,dz=sin(a)*1.16,h=r(3.14,5.37)
    rock(t,pick(shade),x+dx,h,z+dz,1.33,1.63,1.37,'leaf',[a,.47,0])
    rod(t,bark,[x,2.73,z],[x+dx,h,z+dz],.071)
   }
   if(i%10===0)for(let j=0;j<3;j++)box(d,pick([0x386063,0x35716b]),x+1.45,-.011+j*.218,z+1.25,1.03,.205,.592,'wood')
  }
  if(i%2===0)person(t,mix(u,-17,.67),0,z,.94,pick(shirts),undefined,r(0,TAU))
 }
 for(let z of [-57.96,24.84]){
  let x0=east(TZ+z)-TX-30.5,x1=-15,L=x1-x0,steel=z>0?0xb4422a:0x367479
  let h=x=>3.42+3.55*4*x*(1-x)
  box(t,0x655744,(x0+x1)/2,-.206,z,L,.399,3.24,'wood')
  for(let j=0;j<201;j++)box(d,pick([0x91614b,0x8d693f,0xa98557]),x0+L*j/201,-.017,z,L/201-.018,.042,3.16,'wood')
  for(let k of [-1,1]){
   let a=z+k*1.55
   box(t,steel,(x0+x1)/2,.036,a,L,.23,.198,iron)
   box(t,steel,(x0+x1)/2,1.11,a,L,.077,.091,iron)
   for(let j=0;j<=16;j++){
    let x=mix(x0,x1,j/16),u=h(j/16)
    rod(t,steel,[x,0,a],[x,u,a],.094,iron)
    if(j<16){
     let xx=x+L/16,v=h((j+1)/16)
     rod(t,steel,[x,u,a],[xx,v,a],.147,iron)
     rod(t,steel,[x,j%2?u:0,a],[xx,j%2?0:v,a],.09,iron)
     if(k===1)rod(t,steel,[x,u,z-1.55],[x,u,z+1.55],.089,iron)
     for(let n=1;n<10;n++)rod(d,steel,[x+L*n/160,0,a],[x+L*n/160,1.08,a],.021)
    }
   }
  }
  for(let k of [0,.94]){
   let x=mix(x0,x1,k)
   box(t,0x716252,x,-4.81,z,3,9.18,3.5,terrain)
   box(t,0xa79980,x,-.609,z,4,.738,3.83,terrain)
  }
  for(let j=0;j<24;j++)person(t,r(x0+2,x1-1),0,z+r(-1.08,1.08),r(.82,1.04),pick(shirts),undefined,sign()*PI/2)
 }
 for(let i=0;i<510;i++){
  let z=r(2410,2940),x=east(z)+r(-22,19),b=r(.09,1.11)
  if(i%5===0)rock(p,pick(stones),x,-.57,z,b,b*1.14,b*1.26,terrain,[.26,z,1])
  rock(p,i%4?0x8bb8ac:0xe5f0d9,x,.067,z+.62,b*.25,.034,b*2.66,'foam',[0,.19+.09*cos(z*.015),0])
 }
 // A siding, sheds and a back lane. The baggage trolley has a pair of fixed handles.
 for(let side of [-1,1])for(let i=0;i<27;i++){
  let z=side*r(108,151),x=r(10,56),y=highland(x+TX,z+TZ)-TY
  if(y>12||abs(z)>134||abs(x+TX-railX(TZ+z))<6.8)continue
  let h=r(2.8,5.53)
  box(t,pick(plaster),x,y+h*.5-4,z,5.7,h+8,5.54,town)
  box(t,pick(roofs),x,y+h,z,6.3,.194,6.34,iron,[r(-.18,.18),0,.026])
 }
 let cart=group(d,3.43,0,0),load=group(cart,0,.36,.32),wheels=[]
 for(let k of [-1,1]){
  let g=group(cart,.416*k,.272,.34);wheels.push(g)
  add(g,'t',0x23242a,0,0,0,.263,.263,.384,'base',[0,PI/2,0])
  for(let a=0;a<PI;a+=PI/5)rod(g,steel,[0,.262*cos(a),.262*sin(a)],[0,0,0],.016)
  rod(cart,ironblue,[.3*k,.468,.85],[.283*k,.97,-.86],.027,iron)
 }
 box(load,0x735128,0,0,0,.725,.135,1.01,'wood')
 for(let i=0;i<3;i++){
  box(load,pick([0xd19440,0x237f7c,0x805036]),0,.231+.346*i,0,.669,.33,.817,'wood')
  for(let k of [-1,1])for(let j=0;j<3;j++)box(load,0x342920,.34*k,.188+.345*i+j*.065,0,.017,.029,.694)
 }
 for(let k of [-1,1])box(load,cream,.345*k,.538,-.06,.028,1.08,.06,cloth)
 let worker=figure(cart,0,0,-1.255,{shirt:0xc84a24,pants:0x28526a,skin:0xb87452,grip:.76})
 animate(cart,t=>{
  const u=.092*(t-160),z=-6+14.86*sin(u),v=1.367*cos(u)
  cart.position.z=z
  worker.walk(z+22)
  for(let k of [-1,1])worker.arm(k,[.31*k,1.094,.068],[.284*k,.973,.403])
  for(let wheel of wheels)wheel.rotation.x=z/.263
  load.rotation.x=.028*sin(z*3.9)+.017*v
 },320)
}
function peopleAtGate(s){
 const p=local(s,0,0,0,272)
 let guide=figure(p,15.85,0,27.14,{shirt:0x097d7a,pants:0x4b432e,yaw:.34,scale:1.015}),
 hiker=figure(p,16.41,0,28.61,{shirt:0xdc7528,pants:0x363845,yaw:-2.8,hair:0x6e4626}),
 porter=figure(p,14.89,0,28.33,{shirt:0x982e26,pants:0x2e3d4e,yaw:1.34,scale:.945,grip:.62})
 for(let f of [guide,porter]){
  cyl(f.head,0xb88a4b,0,.104,0,.225,.03,.225,'cloth')
  cyl(f.head,0xad7641,0,.155,0,.141,.12,.141,'cloth')
  cyl(f.head,0x643723,0,.139,0,.149,.036,.149,'cloth')
 }
 for(let f of [hiker,porter]){
  egg(f.root,f===hiker?0xb74a1a:0xc97527,0,1.226,-.224,.214,.323,.164,'cloth')
  egg(f.root,0x713822,0,1.154,-.336,.166,.16,.073,'cloth')
  for(let k of [-1,1])path(f.root,0x463833,[[k*.126,.98,-.24],[k*.074,1.171,-.405],[k*.124,1.466,-.316],[k*.112,1.47,-.22]],.014,cloth)
  egg(f.root,0xcf6530,0,1.43,-.25,.223,.10,.18,'cloth')
  for(let side of [-1,1])path(f.root,0x632c23,[[.14*side,1.036,-.32],[.193*side,1.139,.068],[.151*side,1.458,.101],[.143*side,1.49,-.264]],.033,cloth)
 }
 let strap=group(porter.root,.139,1.416,.128)
 for(let i=0;i<23;i++)box(strap,dyes[i%7],0,-i*.023,0,.059,.024,.021,cloth)
 for(let j=0;j<8;j++)box(porter.root,dyes[j%7],0,1.29+.058*j,-.253,.476,.057,.416,cloth)
 animate(p,t=>{
  let b=mod(t,6),lift=ss(.24,1.72,b)-ss(3.3,4.73,b),pull=ss(2.14,2.76,b)-ss(4.32,5.96,b)
  hiker.head.rotation.x=.32+.09*sin(3*t)+.17*lift
  hiker.head.position.y=1.581+.026*sin(3*t)
  guide.head.rotation.y=.37*sin(t)
  guide.arm(-1,[-.32,1.22,.04],[-.36-.28*lift,1.02+.26*lift,.19])
  hiker.arm(-1,[-.23,1.13,.083],[-.168,1.019,.132])
  hiker.arm(1,[.23,1.23,.17],[.058,1.311,.17])
  strap.rotation.x=-.41*pull-.034*sin(3*t)
  porter.arm(1,[.391,1.166,.134],[.158,1.346-pull*.173,.166+pull*.082])
  porter.arm(-1,[-.338,1.156,.111],[-.11,1.333,.155])
 },304)
}
function grove(s){
 // A wet patch further down the eastern terrace. Forks catch litter and orchid roots.
 const g=group(s,142,-31.85,-81),small=local(g,0,0,0,130)
 for(let i=0;i<69;i++){
  let x=r(-9,6),z=r(-12,13)
  if(x>-3.3&&x<1.9&&z>-2.18&&z<11)continue
  let y=-max(-2,min(1,Math.floor((142+x-width(1,z-81))/5.5)-12))*2.45
  let h=r(3,7)
  rod(g,pick([0x695441,0x503621,0x694d2d]),[x,y-.3,z],[x+.64,y+h,z],.157,'wood')
  for(let k=0;k<7;k++){
   let a=k*2.4,x1=x+.64+1.2*sin(a),y1=y+h+r(.47,2.17),z1=z+1.7*cos(a)
   rod(g,bark,[x+.43,y+h*.67,z],[x1,y1,z1],.061,'wood')
   rock(g,pick(shade),x1,y1,z1,1.5,1.56,1.82,'leaf',[a,k,.13])
  }
 }
 const trunk=[[-.46,-.19,-.49],[-.3,1.09,-.122],[-.24,1.36,-.131],[-.382,2.49,-.3],[-.52,4.21,-.11]]
 path(g,0x54452c,trunk,.131,'wood')
 path(g,0x594433,[trunk[1],[-.21,1.238,-.09],[.09,1.56,-.27],[.819,2.6,-.611],[1.23,3.61,-1.11]],.084,'wood')
 for(let i=0;i<11;i++){
  let a=i*.16
  path(small,0x413b28,trunk.map(([x,y,z])=>[x+.134*sin(a),y,z+.134*cos(a)]),.009,'wood')
 }
 for(let i=0;i<420;i++){
  let u=rand(),x=-.26+.24*u,y=1.237+.318*u,z=-.071-.161*u
  E(small,pick([0x344c26,0x51671e,0x98a63c]),x+r(-.047,.05),y+r(-.028,.045),z+r(-.021,.046),.011,.022,.014,'leaf',[.23,u,.47])
 }
 for(let j=0;j<27;j++){
  let x=r(-.171,-.119),z=r(-.077,-.036),y=r(1.353,1.418)
  let a=r(-1.66,1.44)
  E(small,pick([0x2e713d,0x468a2d,0x799b39]),x+.079*sin(a),y+.062*cos(a),z,.022,.141,.019,'leaf',[r(-.6,.6),0,-a])
  let pts=[[x,y,z]]
  for(let k=1;k<8;k++)pts.push([x-.016*k+r(-.009,.009),y-.042*k,z+r(-.014,.014)+.008*k])
  path(small,0x988956,pts,.0026)
 }
 const bloom=(x,y,z,col)=>{
  let g=group(small,x,y,z)
  g.rotation.y=.64
  for(let i=-2;i<=2;i++){
   let a=i*1.26
   egg(g,i%2?0xb6206a:col,.028*sin(a),.028*cos(a),0,.013,.033,.0055,'cloth',[.17,a*.07,-a])
   for(let j=-2;j<=2;j++)rod(g,0xf79db8,[.007*sin(a),.007*cos(a),.0035],[.046*sin(a)+.003*j*cos(a),.046*cos(a)-.003*j*sin(a),.009],.00052)
  }
  egg(g,0xfef0ce,0,-.011,.014,.014,.016,.013)
  E(g,0xf7a210,0,-.009,.023,.008,.009,.007)
  E(g,0x90144f,0,-.021,.024,.011,.006,.006)
  for(let j=-2;j<=2;j++)E(g,0xae1738,j*.003,-.014,.026,.00088,.00186,.0011)
 }
 for(let [x,y,z] of [[-.047,1.51,-.014],[-.106,1.571,-.006],[-.154,1.539,.011],[-.172,1.464,.027]]){
  rod(small,0x768923,[-.146,1.331,-.032],[x,y,z],.003)
  bloom(x,y,z,pick([0xf44888,0xe53d82,0xf66999]))
 }
 const hum=group(small)
 egg(hum,0x158078,.022,-.013,0,.029,.014,.015,'iron',[0,0,-.64])
 egg(hum,0x185c57,0,0,0,.0152,.014,.014,'iron')
 egg(hum,0xa14d94,.002,-.012,.004,.012,.009,.012,'iron')
 for(let k of [-1,1]){
  E(hum,ink,-.005,.003,.0125*k,.0035,.0035,.002)
  E(hum,white,-.005,.004,.0146*k,.001,.001,.0008,lit)
  E(hum,cream,.002,.006,.0123*k,.004,.001,.001)
  E(hum,0x164b66,.058,-.037,.005*k,.027,.003,.004,'iron',[0,k*.17,-.58])
  E(hum,ink,.022,-.026,k*.005,.005,.002,.002)
  for(let i=0;i<3;i++)rod(hum,0x4e3a31,[.021,-.026,.005*k],[.017,-.027,.005*k+i*.001],.00041)
  let wing=group(hum,.02,0,.009*k)
  for(let j=0;j<8;j++)E(wing,j<2?0x397a72:0x253e52,.009+j*.004,.002,.032*k,.004,.0012,.034,'iron',[k*.13,j*.076*k,.1])
  animate(wing,t=>{wing.rotation.x=-k*(.46+1.03*sin(175*t));wing.rotation.z=.22*cos(175*t)},75)
 }
 rod(hum,ink,[-.011,.001,0],[-.039,.0003,0],.001)
 animate(hum,t=>{
  let u=mod(t-154.15,3.8),a=ss(.12,.64,u)-ss(2.08,3.28,u)
  hum.position.set(.009+.124*a,1.501+.041*a+.006*sin(t*7),.005+.016*a+.009*sin(t*9))
  hum.rotation.y=.019+.16*cos(4*t)
 },126)
 // Understorey of sword ferns on each side of a gap in the trees.
 for(let j=0;j<104;j++){
  let x=r(-3.24,1.61),z=r(-6.4,11)
  if(abs(x+1.19)<.866&&z>-.3&&z<9)continue
  if(x<-.6&&z>2&&rand()<.5)continue
  const y=height(O+142+x,Z0-81+z)-H+31.85
  for(let k=0;k<8;k++){
   let a=k*2.4,h=r(.3,.7),dx=.38*sin(a),dz=.38*cos(a)
   E(small,pick(shade),x+dx*.6,y+h*.46,z+dz*.6,.058,h*.64,.08,'leaf',[dz*2.81,a,-dx*2.53])
  }
 }
 const bear=group(small),fur=0x28211d,tawny=0xd2b98b
 egg(bear,fur,0,.631,0,.339,.411,.601,'cloth')
 egg(bear,0x241f1b,0,.698,.238,.334,.377,.359,'cloth')
 let head=group(bear,0,.753,.509)
 egg(head,fur,0,0,0,.206,.222,.201,'cloth')
 egg(head,tawny,0,-.064,.152,.114,.079,.131,'cloth')
 egg(head,0x131416,0,-.045,.268,.074,.041,.048)
 for(let k of [-1,1]){
  egg(head,fur,k*.128,.172,0,.069,.078,.058,'cloth')
  E(head,0x784f36,k*.132,.179,.026,.039,.041,.037)
  add(head,'t',tawny,k*.094,.013,.171,.074,.072,.217,cloth,[0,k*.448,0])
  E(head,0x120f0e,k*.088,.013,.18,.021,.021,.016)
  E(head,0xf4d68a,k*.088,.022,.192,.007,.006,.007,lit)
  for(let j of [-1,1]){
   let limb=group(bear,.193*k,.479,.352*j)
   E(limb,fur,0,-.15,.01,.122,.311,.144,cloth)
   E(limb,fur,0,-.401,.061,.104,.087,.149)
   animate(limb,t=>limb.rotation.x=.261*k*j*sin(t*4.23),135)
  }
 }
 animate(bear,t=>{
  let q=.25*(t-152),a=q-.39
  bear.position.set(-1.24+.8*sin(a),.026*abs(sin(4.23*t)),3.5+3.31*sin(q));bear.rotation.y=atan2(.8*cos(a),3.31*cos(q))
  head.rotation.y=.247*sin(2*t);head.rotation.x=.123+.053*sin(4.23*t)
 },140)
}
function railsideMarket(p){
 const g=local(p,TX,TY,TZ,116),plum=0x84243b,wood=0x74452a
 for(let [x,z,k] of [[-5.86,2.08,1],[-5.86,-6.38,1],[5.74,5.73,-1],[5.74,-12.2,-1]]){
  for(let end of [-1,1])rod(g,wood,[x,0,z+end*.88],[x,2.08,z+end*.88],.037)
  rod(g,wood,[x,2.047,z-.91],[x,2.047,z+.91],.042)
  for(let j=-1;j<2;j++){
   let zz=z+j*.561,c=[0xa13525,0x17394c,0xf59710][j+1]
   let r=group(g,x,1.424,zz);r.rotation.y=k===1?0:PI
   add(r,'t',brass,0,.573,0,.063,.071,.061,iron,[0,PI/2,0])
   for(let s of [-1,1]){
    rod(r,wood,[0,.513,0],[0,.412,s*.268],.013)
    box(r,c,0,.317,s*.255,.102,.143,.238,cloth,[.47*s,0,0])
   }
   box(r,c,0,0,0,.097,.9,.468,cloth)
   runner(r,.04,.112,0,17,.54,c)
   for(let n=0;n<7;n++)box(r,dyes[(n+j+10)%7],.054,-.369+.028*n,0,.014,.019,.47,cloth)
   for(let n=0;n<16;n++)rod(r,pick(dyes),[.04,-.45,-.22+.029*n],[.042,-.51-rand()*.032,-.22+.029*n],.005,cloth)
  }
  box(g,wood,x,.288,z,.627,.58,1.88,'wood')
  for(let k=0;k<4;k++){
   let x1=x+r(-.06,.05),z1=z-.66+k*.45,c=pick([0xdca550,0xc08e54,0x83562c,0xba855b])
   cyl(g,c,x1,.614,z1,.21,.04,.21,cloth);cyl(g,c,x1,.672,z1,.137,.108,.137,cloth)
   cyl(g,plum,x1,.658,z1,.14,.041,.14,cloth)
  }
 }
 for(let z of [3.2,-4.6,-13.8,11.47]){
  let x=-4.64
  for(let j=0;j<3;j++){
   box(g,j%2?0x914929:0xb6723f,x,.187+j*.37,z,.883,.321,.651,'wood')
   for(let k=0;k<4;k++)box(g,0x512e20,x,.102+.05*k+j*.37,z+.328,.754,.022,.022,'wood')
  }
  for(let j=0;j<32;j++)E(g,pick([0xe97717,0xedc03d,0xe7ad48]),x+r(-.32,.32),1.127+r(.01,.091),z+r(-.255,.255),.077,.08,.069)
 }
 for(let z of [-2.24,-17.13,14.5]){
  let x=4.93
  cyl(g,0xa74628,x,.271,z,.253,.54,.253,'tile')
  cyl(g,0xd26932,x,.53,z,.297,.073,.297,'tile')
  for(let i=0;i<29;i++){
   let a=i*2.41,h=r(.32,.68)
   E(g,pick(shade),x+.21*sin(a),.585+h*.39,z+.21*cos(a),.057,h*.6,.076,'leaf',[.84*cos(a),.23,-.72*sin(a)])
  }
 }
}
register(12,{height,color,ground:false,seaColor:0x178079,
 build(p){
  mountains(p)
  const ruins=citadel(p)
  gate(ruins)
  townscape(p)
  riverfront(p)
  weather(p)
  peopleAtGate(ruins)
  grove(ruins)
  birds(p)
  railsideMarket(p)
 },
 interact:'Pull the citrus press',
 views:{
  match:[Vp(-93,119,230),Vp(-13,62,-92),49,153],
  back:[Vp(-159,152,-295),Vp(-6,15,23),49,153],
  street:[[395.31,7.37,2658.49],[398.53,9.08,2639],59,168.14],
  inside:[[407.88,7.23,2650.79],[406.32,7.01,2649.99],49,155.8],
  press:[[407.44,7.091,2650.67],[406.57,7.009,2650.24],43,155.8],
  macro:[Vp(18.355,.432,45.258),Vp(18.191,.239,45.173),35,151.5],
  action:[Vp(19.33,1.36,43.51),Vp(21.3,1.34,41.64),36,151.4],
  stone:[Vp(19.24,1.49,48.63),Vp(18.61,1.38,45.1),53,151.2],
  bridge:[[334,8.35,2673.86],[378,9.66,2674.9],52,153],
  river:[[270,92,2861],[389,19,2644],43,154.2],
  thermal:[[161,443,2981],[170.5,430.89,2954.8],25.2,153.9],
  orchid:[Vp(142.083,-30.31,-80.641),Vp(142.037,-30.336,-80.99),32,154.56],
  bear:[Vp(141.66,-30.26,-72.34),Vp(140.8,-31.28,-76),38,153.6],
  guide:[Vp(18.56,1.66,30.68),Vp(15.98,1.22,28.36),42,152.68],
  plaza:[Vp(-15,34,62),Vp(-16,11,-108),46,152],
  high:[Vp(82,109,217),Vp(5,53,-70),49,152.6],
  vista2:[Vp(148,97,193),Vp(10,56,-74),49,153],
  vista3:[Vp(-165,116,194),Vp(-3,62,-67),49,153],
  view:[Vp(-105,115,235),Vp(-3,81,-79),47,153],
 },
 keys:[
 [1,Vp(70,137,414),Vp(-20,27,-50),53],
 [1.64,Vp(29,63,169),Vp(13,4,2),49],
 [2.26,Vp(19,5.72,61),Vp(18,1.8,39),52],
 [2.8,Vp(18.89,1.66,49),Vp(18.19,1.42,45),54],
 [3.57,Vp(19.21,1.43,45.12),Vp(21.28,1.35,41.54),42],
 [4.04,Vp(19.48,1.67,44.24),Vp(21.3,1.34,41.54),44],
 [4.67,Vp(45,37,63),Vp(0,13,-73),53],
 [5.39,Vp(82,109,217),Vp(5,53,-70),49],
 [6.07,Vp(232,153,299),Vp(239,-89,-164),54],
 [6.64,Vp(257,203,537),Vp(150,-70,-178),52]
 ]
})
})();
