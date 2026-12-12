;(()=>{
// Hong Kong, 05:47. All values in metres. The north-facing waterfront is -z.
const datum=3.6, M=3000, slate=0x28373e, jade=0x12685c, rice=0xffefd2, coal=0x161c20, zinc=0xa1adb0, brass=0xc79853, vermilion=0xd13724
const wall=[0xd6ccba,0xaaa79d,0xbfb5a5,0x85a7a3,0xbbafa2,0xbb8f81,0xbcbc9b,0xa0a6a1,0xd0ccbf]
const neon=[0xffad48,0xe23527,0xe64243,0x32d5be,0xf96a2b,0xffd9ab,0xc7213a]
const plane=(p,c,x,y,z,w,d,type='base')=>add(p,'q',c,x,y,z,w,d,1,type,[-PI/2,0,0])
const oval=(p,c,x,y,z,w,h,d,type='base',rot)=>add(p,'e',c,x,y,z,w,h,d,type,rot)
const tor=(p,c,x,y,z,a,b=a,rot=[PI/2,0,0],ty='base')=>add(p,'t',c,x,y,z,a,b,a,ty,rot)
const focus=(x,z,a,b)=>exp(-(x*x/(a*a)+z*z/(b*b)))
const quay=x=>2570+46*sin(x*.006)+140*ss(440,1020,abs(x))-80*focus(x-330,0,142,1)
const tsim=x=>1770+64*cos(.011*x)+37*sin(.023*x)-122*ss(480,805,abs(x))
const baseRelief=(x,z)=>{
 let south=z>2160,u=south?z-quay(x):tsim(x)-z
 if(u<0)return max(-38,datum+u*.94+min(1,-u*.018)*12*noise(x*.009,z*.015))
 let a=abs(x),h=south?z-(3100+178*focus(x,0,302,1)-199*ss(550,1150,a)):1330+110*sin(x/175)-z
 let w=ss(0,280,h)
 if(!w)return datum
 let f=noise(x/180,z/249),n=noise(x*.014,z*.009),j=noise(x*.036,z*.032)
 let ridge=(1-abs(f*2-1))**1.7,gully=sin(x*.026+z*.014+n*2.8)*13
 let sum=south?355*focus(x+456,z-3420,332,387)+245*focus(x-921,z-3230,312,328)+190*focus(x+1070,z-3290,280,381):231*focus(x-44,z-899,535,299)+85*focus(x+255,z-1202,85,184)
 let gap=south?ss(118,326,a):ss(490,790,z)
 if(south&&a<92)return mix(datum,.09,ss(3450,3578,z))
 return datum+w*(14*ss(92,165,a+(south?0:180))+gap*(sum+ridge*130+56*n+21*j+gully+22*noise(x*.09,z*.05)+52*focus(x-117,z-798,81,290)))
}
const height=(x,z)=>{
 let h=baseRelief(x,z),a=abs(x)
 if(z<2240&&z>930&&a>323){
  let u=a-495-171*ss(1330,2010,z)
  let cusp=1-abs(2*noise(x/155,z/116)-1)
  let soft=ss(-144,49,u)*ss(2180,1730,z)*ss(930,1460,z)
  let rise=soft*(144+cos(z*.014+x*.01)*43+80*cusp*cusp+23*noise(x/39,z/35)+19*noise(x/14,z/14))*(.53+.47*ss(0,82,.4142*z-a))
  h+=rise
 }
 return h
}
const color=(x,z,h)=>h<0?0x315864:h<=datum?0x7f8380:new T.Color(h>355&&noise(x/42,z/50)>.52?0x6b7369:0x315934).multiplyScalar(.5+.85*noise(x*.008,z*.007)+.47*noise(x*.035,z*.021))
function highlands(p){
 // Interlocking crowns follow local drainage and leave bare-rock ribs at the summits.
 for(let i=0;i<31500;i++){
  let z=rand()<.61?r(2870,3585):r(547,1480),x=r(-1,1)*min(.413*z-22,sqrt(3585**2-z*z)),y=height(x,z)
  if(y<9||z>M&&abs(x)<130)continue
  let steep=Math.hypot(height(x+4,z)-y,height(x,z+4)-y)/4,L=r(2.8,8)
  if(steep>1.86||y>385&&noise(x/42,z/50)>.52){
   let mineral=pick([0x58645a,0x65736a,0x858376,0x424e49])
   let seam=noise(x*.021,z*.016)
   if(seam>.44&&steep<3.55)rock(p,seam>.67?0x335339:0x385d39,x,y+L*.26,z,L*1.23,L*1.51,L*1.46,'leaf',[.09,x*.16,r(-.28,.26)])
   else rock(p,mineral,x,y-4,z,L,L*1.82,L*1.34,stone,[.09,x*.16,r(-.28,.26)])
  }else{
   let c=new T.Color(pick([0x1f4b38,0x385c35,0x496f3c,0x1d4b34,0x628142,0x274a37])).multiplyScalar(.63+noise(x*.023,z*.019)*.66)
   rock(p,c,x,y+L*.43,z,L*1.19,L*r(.88,1.54),L,i%4===0?'leaf':'base',[r(-.45,.45),z,.1])
   if(i%3===0)rock(p,c.multiplyScalar(1.28),x+1.9,y+L*1.17,z-.4,L*.73,L*.86,L*.81,'base',[.9,x,-.2])
  }
 }
 for(let k of [-1,1])for(let j=0;j<2900;j++){
  let z=r(1280,2167),x=k*r(max(335,z*.29),.414*z-19),y=height(x,z)
  if(y<11||abs(x)+16>.414*(z-13))continue
  let d=r(3,9),q=noise(x/68,z/51)
  rock(p,q>.46?0x47703f:0x315539,x,y+d*.46,z,d*1.24,d*1.14,d,j%8?'base':'leaf',[.23,x,.41])
 }
 // Isolated service masts crowning the peak.
 for(let [x,z,h] of [[-485,3420,71],[-528,3382,38],[697,3295,49],[151,930,62]]){
  let y=height(x,z);box(p,slate,x,y,z,25,19,16,town)
  for(let j=0;j<10;j++){
   let b=y+8+j*h*.1,a=3-.25*j,c=j%2?rice:vermilion
   for(let k of [-1,1]){
    rod(p,c,[x+k*a,b,z],[x+k*(a-.25),b+h*.1,z],.24)
    rod(p,c,[x-k*a,b,z],[x+k*(a-.25),b+h*.1,z],.125)
   }
  }
  oval(p,red,x,y+8+h,z,.48,.52,.48,lit)
 }
}
// Unwrapped elevations in metres. One buffer for all the folded curtain walls.
function facades(p){
 let v=[],idx=[],rgb=[],uv=[],tags=[]
 function panel(a,b,h,k,t,style,c,lift=0){
  let [x,z]=a,[X,Z]=b,d=Math.hypot(X-x,Z-z),i=v.length/3
  v.push(x,h,z,X,h,Z,X,t,Z,x,k,z);idx.push(i,i+1,i+2,i,i+2,i+3)
  uv.push(0,0,d,0,d,t-h,0,k-h)
  let col=new T.Color(c)
  for(let j=0;j<4;j++){col.toArray(rgb,rgb.length);tags.push(style,lift)}
 }
 function finish(){
  let g=geo(v,idx,rgb);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('hk',new T.Float32BufferAttribute(tags,2))
  let m=mesh(p,g,white)
  m.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
    attribute vec3 color;attribute vec2 hk;
    varying vec3 w,n,C;varying vec2 U,M;
    void main(){vec4 a=modelMatrix*vec4(position,1.);w=a.xyz;n=mat3(modelMatrix)*normal;U=uv;M=hk;C=color;gl_Position=projectionMatrix*viewMatrix*a;}`,
   fragmentShader:`
    uniform vec3 sun;uniform sampler2D seedTex;uniform float fog;
    varying vec3 w,n,C;varying vec2 U,M;
    float rnd(vec2 v){return textureLod(seedTex,(v+.5)/512.,0.).x;}
    void main(){
     vec3 ray=w-cameraPosition;float D=length(ray);ray/=D;
     vec3 N=normalize(n);if(dot(ray,N)>0.)N=-N;
     vec3 R=reflect(ray,N);
     float day=smoothstep(-140.,200.,w.y);
     float office=step(1.5,M.x),res=1.-step(.5,M.x);
     float cat=fract(M.y*.483);
     vec2 P=U/(res>.0?vec2(2.5+cat,3.11):vec2(1.51,4.01));
     vec2 k=floor(P),j=fract(P);float v=rnd(k+floor(M.y));
     vec2 aa=min(vec2(.23),fwidth(P)*.68+.003);
     vec2 edge=min(j,1.-j);
     vec2 rim=mix(vec2(.026,.046+step(.75,cat)*.12),vec2(.142,.147),res);
     vec2 f=smoothstep(rim-aa,rim+aa,edge);
     float room=f.x*f.y,slab=smoothstep(.15-aa.y,.15+aa.y,j.y);
     float beam=max(1.-smoothstep(.018,.018+aa.x,edge.x),1.-smoothstep(.018,.018+aa.y,edge.y));
     float l=max(0.,dot(sun,N));
     float pane=rnd(vec2(floor(P.x*.27),floor(P.y))+floor(M.y));
     float ridge=smoothstep(-.08,.18,R.y-.19*sin(R.x*9.+w.y*.004)-.24*rnd(vec2(floor(R.z*26.),floor(R.x*14.))));
     vec3 sky=mix(vec3(.051,.112,.13),vec3(.36,.58,.74),ridge);
     sky+=vec3(1.,.63,.26)*(.65*pow(max(0.,dot(R,sun)),4.)+1.45*pow(max(0.,dot(R,sun)),63.));
     vec3 base=C*(.27+.58*l)*(.66+.17*pane+.17*slab)*(.84+.15*cat);
     vec3 gls=sky*(.33+.4*pane+.08*v)*(.56+.44*slab)*mix(.47,1.,1.-res);
     gls*=mix(vec3(.67,.84,1.),vec3(1.13,.95,.72),step(2.5,M.x));
     float group=fract(M.y*.17134);
     vec3 tint=mix(vec3(.37,.68,.66),vec3(1.18,.79,.54),smoothstep(.31,.77,group));
     tint=mix(tint,vec3(.54,.85,1.21),step(.78,group));
     gls*=mix(vec3(.37), (.25+1.37*C)*tint,office);
     gls+=.065*l*vec3(1.,.72,.39);
     gls*=1.-.23*step(.5,rnd(vec2(floor(P.x/7.),floor(P.y/16.))+floor(M.y)));
     gls+=vec3(1.,.58,.24)*step(.843+.084*day,pane)*(.23+.51*v)*smoothstep(.05,.35,j.y);
     vec3 finalColor=mix(base,gls,room*.93);
     finalColor+=beam*vec3(.048,.061,.062)*(.38+l);finalColor*=mix(.53,1.,smoothstep(.0,.15,j.y)+.0);
     finalColor*=.54+.46*smoothstep(-8.,52.,U.y);
     finalColor=mix(finalColor,vec3(.64,.75,.81),1.-exp(-D*(.000108+.000034*fog)));
     gl_FragColor=vec4(finalColor,1.);
    }`})
 }
 return {panel,finish}
}
function towers(p,skin){
 const steelBlue=0x486179
 let panels=[],triangles=[],tints=[]
 function skylight(a,b,c,tint){
  let row=panels.length/3,shade=new T.Color(tint)
  panels.push(...a,...b,...c)
  for(let k=0;k<3;k++)shade.toArray(tints,tints.length)
  triangles.push(row,row+1,row+2)
 }
 // IM Pei's rising bamboo: square divided into four triangular shafts. Each cut is a skylight.
 let x=-183,z=2832,y=datum,orient=.37
 let pt=(u,v)=>[x+cos(orient)*u+sin(orient)*v,z+cos(orient)*v-sin(orient)*u]
 let a=[pt(-26,-26),pt(26,-26),pt(26,26),pt(-26,26)],o=pt(0,0)
 let elev=(b,h)=>[b[0],y+h,b[1]],lerp=(b,d,t)=>b.map((v,j)=>mix(v,d[j],t))
 let beam=(a,b,w=.79)=>{rod(p,0xd9e5e3,a,b,w,iron,'b');rod(p,0xbce3eb,a,b,w*.63,lit,'b')}
 let spans=[2,4,6,3],step=51.1
 for(let i=0;i<4;i++){
  let b=a[i],d=a[(i+1)%4],h=spans[i]*step,peak=min(315,h+26)
  skin.panel(b,d,y,h+y,h+y,2,steelBlue,i+48)
  for(let side of [b,d]){
   skin.panel(side,o,y+.1,h+y,peak+y,2,steelBlue,71+i)
   beam(elev(side,h),elev(o,peak))
   beam(elev(side,0),elev(side,h),1.73)
  }
  skylight(elev(b,h),elev(d,h),elev(o,peak),0x688bab)
  for(let j=0;j<=spans[i];j++){
   let H=j*step;beam(elev(b,H),elev(d,H),.85)
   if(j===spans[i])continue
   beam(elev(b,H),elev(d,H+step),1.66);beam(elev(d,H),elev(b,H+step),1.66)
   for(let side of [b,d])if(j>=2){
    beam(elev(side,H),elev(o,H+step),1.11);beam(elev(o,H),elev(side,H+step),1.11)
   }
  }
  for(let j=1;j<12;j++)beam(elev(lerp(b,d,j/12),h),elev(o,peak),.28)
 }
 for(let s of [-1,1]){
  let [u,v]=pt(s*4,10)
  cyl(p,0xebf1ea,u,y+335,v,.73,59,.73,iron);cyl(p,rice,u,y+365,v,.31,4.8,.31)
  oval(p,red,u,y+367.4,v,.55,.55,.55,lit)
 }
 box(p,0x968c7d,x,y+2,z,88,4,88,'marble')
 for(let s of [-1,1])for(let j=0;j<6;j++)box(p,0x22777a,x+s*(30+j*2),y+4.2-.22*j,z,2.2,.51,47-j*2,water)
 // Central Plaza: clipped triangle, bronze uprights, neon time mast and stepped crown.
 x=292;z=2708;orient=-.1
 let corners=[pt(0,-42),pt(-36.4,21),pt(36.4,21)]
 let hex=corners.flatMap((k,i)=>[lerp(k,corners[(i+1)%3],.105),lerp(k,corners[(i+1)%3],.895)])
 for(let i=0;i<6;i++){
  let b=hex[i],d=hex[(i+1)%6],top=307.5
  skin.panel(b,d,y+4,y+top,y+top,3,0xbc9663,50+i)
  beam(elev(b,1),elev(b,top),1.66)
  let num=i%2===0?12:2
  for(let j=0;j<num;j++){
   let v=lerp(b,d,j/num),v2=lerp(b,d,(j+1)/num)
   rod(p,brass,elev(v,1),elev(v,top),.88,iron,'b')
   let a=elev([x,z],335);rod(p,0xe6af66,elev(v,top),a,.65,iron,'b')
   skylight(elev(v,top),elev(v2,top),a,0x788893)
  }
  for(let h of [10,14,18,112,115,211,214,302,305,307])rod(p,h===307?gold:brass,elev(b,h),elev(d,h),1.08,h===307?lit:iron,'b')
 }
 box(p,0x918673,x,y+3,z,87,6,87,town)
 for(let i=0;i<5;i++)cyl(p,[0xf9a64a,0xfda972,0xc9546c,0x79e1f1,0xebede6][i],x,y+337.55+8*i,z,1.29-.18*i,8.1,1.29-.18*i,lit)
 mesh(p,geo(panels,triangles,tints),0x7e8989,iron)
 // Two IFC, tapering silver bundles and comb parapet.
 x=-541;z=2677
 for(let i=-3;i<=3;i++){
  let H=398-3.4*i*i,d=58-1.81*i*i
  for(let s of [-1,1]){
   let a=[x+i*10-5,z+d*s/2],b=[a[0]+10,a[1]]
   skin.panel(a,b,y,y+H,y+H,2,0xb8c6cb,i+213)
   for(let j=0;j<4;j++)rod(p,0xd4e0e4,elev(lerp(a,b,j*.25),0),elev(lerp(a,b,j*.25),H+14-abs(i)*2),.62,iron,'b')
   if(i!==0)skin.panel(s<0?a:b,[s<0?a[0]:b[0],z-s*d/2],y,y+H,y+H,2,0xb8c6cb,105+i)
  }
  box(p,slate,x+i*10,y+H-2,z,10,4,d)
 }
}

function skyline(p){
 const skin=facades(p)
 towers(p,skin)
 function block(x,z,y,w,d,h,c,style,t){
  let corner=min(w,d)*(rand()<.74?.015:r(.08,.21))
  let u=w*.5,v=d*.5,k=corner,pts=[[-u,-v+k],[-u+k,-v],[u-k,-v],[u,-v+k],[u,v-k],[u-k,v],[-u+k,v],[-u,v-k]]
  pts=pts.map(([i,j])=>[x+i*cos(t)+j*sin(t),z+j*cos(t)-i*sin(t)])
  let q=r(0,500)
  for(let i=0;i<8;i++)skin.panel(pts[i],pts[(i+1)%8],y,y+h,y+h,style,c,q)
  box(p,0x687372,x,y+h-.83,z,w-2*k,1.61,d,'base',[0,t,0])
  box(p,0x8d8f88,x,y+h-.81,z,w,1.62,d-2*k,'base',[0,t,0])
  box(p,c,x,y+h+1.62,z,w*r(.29,.71),3.88,d*.46,'base',[0,t,0])
  if(style===0){
   for(let s of [-1,1])box(p,c,x+s*w*.365*cos(t),y+h*.49,z-s*w*.365*sin(t),.044*w,h*1.03,d*1.035,'base',[0,t,0])
  }else{
   for(let j=29;j<h;j+=51)box(p,c,x,y+j,z,w+.24,1.05,d+.24,iron,[0,t,0])
  }
  if(style===2){
   let styleNumber=hash(Math.round(x),Math.round(z)),accent=styleNumber>.75?0xb9afa0:styleNumber>.45?0xb8bab7:0x344e58
   if(styleNumber>.5){
    for(let b of [-1,1])for(let j=0;j<5;j++){
     let dx=(j-2)*.217*w,dz=b*(d*.5+.11)
     box(p,accent,x+dx*cos(t)+dz*sin(t),y+h*.51,z+dz*cos(t)-dx*sin(t),.53,h*1.032,1.36,iron,[0,t,0])
    }
   }else{
    for(let j=8;j<h;j+=8.021)box(p,accent,x,y+j,z,w+.69,.69,d+.72,iron,[0,t,0])
   }
   if(styleNumber>.82)box(p,c,x,y+h+3.51,z,w*.77,8.64,d*.82,town,[0,t,0])
  }
  if(h>40){
   for(let j=0;j<4;j++){
    let a=r(-.31,.31)*w,b=r(-.28,.28)*d
    box(p,pick([slate,zinc,0x738888]),x+a,y+h+r(3,6),z+b,r(1,4),2,4)
   }
   if(rand()<.39){cyl(p,steel,x,y+h+9,z,.19,17,.19);oval(p,red,x,y+h+17.5,z,.34,.32,.32,lit)}
  }
 }
 for(let bank of [-1,1]){
  let pitch=bank>0?55:43
  for(let j=-21;j<=21;j++){
   let x=(j+.5)*pitch
   for(let i=0;i<15;i++){
    let z=bank>0?2635+49*i:1742-i*42
    if(abs(x)+36>.412*(z-39)||Math.hypot(x,z)>3545||height(x,z)>15||z<quay(x)+51&&z>tsim(x)-49)continue
    if(bank>0&&(abs(x)<51&&z>=2630||abs(x+183)<71&&abs(z-2832)<68||abs(x-292)<71&&abs(z-2708)<78||abs(x+541)<64&&abs(z-2677)<72||abs(x)<139&&z>=3280))continue
    if(i%4===2||rand()<.064){
     if(height(x,z)<=datum)plane(p,0x4c5354,x,datum+.023,z,pitch,bank>0?49:42,'asphalt')
     continue
    }
    let a=x+r(-2.2,2.2),b=z+r(-3,3),y=height(a,b),w=r(.51,.79)*pitch,d=r(20,pitch*.69),t=r(-.055,.055)
    let commercial=bank>0&&abs(x)<670&&z<2910&&rand()<.628||bank<0&&i<4&&rand()<.31
    let scale=bank>0?1:1.18,h=commercial?r(36,194):r(14,132)*scale
    if(abs(x)<210&&z>2880)h*=.81; if(bank<0&&i<3)h*=.45
    if(bank<0&&abs(x)>438)h*=1.16
    if(bank<0&&h>48&&i>=3){
     // Two offset clusters with lower roofs through the valley axis.
     let spire=focus(a-265,b-1580,112,88)+.76*focus(a+334,b-1524,94,128)
     h=h*(.944+.711*spire)+43*spire
    }
    let c=pick(wall),pod=r(6,18)
    box(p,pick(wall),a,y+pod*.5-3,b,w*1.08,pod+6,d*1.08,town,[0,t,0])
    if(!commercial&&rand()<.46){
     block(a-w*.25,b,y+pod,w*.46,d,h,c,0,t)
     block(a+w*.22,b+4,y+pod,w*.42,d*.72,h*.94,c,0,t)
    }else block(a,b,y+pod,w,d,h,commercial?pick([0xc5bfaa,0x517390,0x8d979b,0x638381,0x364b57]):c,commercial?2:0,t)
    if(bank>0&&i<10)for(let k=0;k<3;k++){
     box(p,pick([red,cream,slate,steel]),x+pitch*.458,datum+.65,z+k*9,1.8,1.24,4.2)
    }
   }
  }
 }
 skin.finish()
 for(let side of [-1,1]){
  let edge=side>0?quay:tsim,span=side>0?991:479
  for(let x=-span;x<span;x+=12){
   let z=edge(x),s=(edge(x+6)-edge(x-6))/12,t=-Math.atan(s),len=12.35*Math.hypot(1,s)
   for(let [offset,w,c,y] of [[-2,12,0x4f5e64,2.84],[4,16,0xc4b499,3.88],[17,12,0x515656,3.78],[17,.18,rice,3.825]]){
    box(p,c,x,offset===-2?y-4:y-.16,z+offset*side,len,offset===-2?8:.36,w,'base',[0,t,0])
   }
   box(p,zinc,x,4.8,z-2*side,len,.16,.16,iron,[0,t,0])
   for(let j=-2;j<2;j++){cyl(p,slate,x+j*3,4.21,z+(j*3*s-2*side),.082,1.26,.082)}
   let sz=r(2.46,4.78)
   cyl(p,bark,x,6.48,z+10*side,.22,5.87,.22)
   for(let j=0;j<5;j++)rock(p,pick([0x42713c,0x31583d,0x5c783d]),x+r(-2,2),r(7,9),z+10*side+r(-1,1),sz,sz*.84,sz,'leaf',[.26,rand(),.14])
   if(rand()<.7)box(p,pick([red,slate,rice,zinc]),x,4.5,z+side*(rand()<.5?14:20),4.42,1.32,1.77,'base',[0,t,0])
   if(rand()<.45)person(p,x,4.06,z+3*side,r(.85,1.08))
  }
 }
 // Reclamation: fingers of promenade, covered ferry piers, covered loading bays.
 for(let [x,s] of [[-353,1],[-279,1],[-203,1],[-65,-1],[16,-1],[282,-1],[534,1]]){
  let z=s>0?quay(x):tsim(x)
  box(p,slate,x,2.42,z-44*s,33,1.5,110)
  for(let k of [-1,1]){
   for(let j=0;j<10;j++){
    cyl(p,0x584e43,x+14*k,1.1,z-j*10*s,.94,10,.94)
    box(p,rice,x+10*k,6.3,z-j*10*s,.6,6.9,.6)
   }
   box(p,0x6b857d,x+6.1*k,10,z-44*s,13.1,.68,97,iron,[0,0,-.23*k])
   for(let j=0;j<7;j++)box(p,0xe0dfd2,x+13*k,6.2,z-j*10*s,1.44,6.1,9,town)
  }
  box(p,cream,x,9,z,26,17,12,town)
  add(p,'roof',0x39715e,x,20,z,20,6,11)
 }
 clockTower(p)
 // The scalloped eaves of the convention hall over the reclaimed promontory.
 let x=324,z=2459
 box(p,0x536869,x,1.5,z+8,207,5,116)
 for(let i=0;i<3;i++){
  let offset=48*i-48
  box(p,0x477386,x+offset,17,z,58,28,81,town)
  grid(p,20,22,(u,v)=>[x+offset+(u-.5)*65,31+11*sin(PI*u)+6*cos(v*PI)+4*cos(u*4.1),z+(v-.5)*97-12*sin(PI*u)],0x8eaaa8,iron)
  for(let k=0;k<=22;k++){
   let u=k/22
   let pt=v=>[x+offset+(u-.5)*65,31.32+11*sin(PI*u)+6*cos(v*PI)+4*cos(u*4.1),z+(v-.5)*97-12*sin(PI*u)]
   for(let l=0;l<12;l++)rod(p,k%4?0x657f88:0xc5d1c8,pt(l/12),pt((l+1)/12),.24,iron)
  }
  for(let j=0;j<11;j++)rod(p,white,[x+offset+(j-5)*5,3,z-42],[x+offset+(j-5)*5,36,z-46],.47)
 }
}
function clockTower(p){
 // Tsim Sha Tsui. A square shaft in red brick under an eight-sided lantern.
 const x=-25,z=tsim(x)-29,redBrick=0xa94c33,granite=0xe8d9c0,frames=0x334745
 box(p,redBrick,x,datum+16.92,z,8.82,33.84,8.82,'brick')
 for(let [y,h,w] of [[.4,.8,11.64],[1.14,.7,10.47],[2.64,2.4,9.81],[7.01,.33,9.51],[9.61,.21,9.14],[24.43,.61,9.61],[25,.22,9.81],[31.32,.32,9.56],[33.066,.43,10.04],[33.61,.41,10.47]]){
  box(p,granite,x,datum+y,z,w,h,w)
 }
 for(let k of [-1,1])for(let a of [-1,1]){
  box(p,granite,x+4.05*k,datum+17.52,z+4.05*a,.97,29.11,.97)
  for(let y=4;y<25;y+=1.01)box(p,granite,x+3.94*k,datum+y,z+3.94*a,1.32,.51,1.32)
 }
 for(let i=0;i<4;i++){
  let t=PI*.5*i,dx=cos(t),dz=-sin(t),px=sin(t),pz=cos(t)
  let pos=(a,b,c)=>[x+dx*a+px*c,datum+b,z+dz*a+pz*c]
  for(let j=0;j<4;j++){
   let y=6.22+j*5.13
   box(p,granite,...pos(0,y,4.42),2.46,3.73,.24,'base',[0,t,0])
   box(p,frames,...pos(0,y,4.568),1.9,3.14,.14,'base',[0,t,0])
   for(let k=-1;k<=1;k++)box(p,granite,...pos(k*.59,y,4.68),.076,3.12,.082,'base',[0,t,0])
   box(p,granite,...pos(0,y+.67,4.69),2.25,.101,.05,'base',[0,t,0])
   box(p,granite,...pos(0,y+1.87,4.58),3.12,.32,.54,'base',[0,t,0])
  }
  oval(p,0xf4e3bb,...pos(0,28.17,4.4),2.462,2.462,.139,lit,[0,t,0])
  tor(p,frames,...pos(0,28.17,4.573),2.423,2.423,[0,t,0],iron)
  for(let k=0;k<12;k++){
   let a=TAU*k/12
   rod(p,coal,pos(1.889*sin(a),28.17+1.889*cos(a),4.602),pos(2.24*sin(a),28.17+2.24*cos(a),4.602),.078,'base','b')
  }
  for(let [a,l] of [[TAU*47/60,1.84],[TAU*(5+47/60)/12,1.422]])rod(p,coal,pos(0,28.17,4.685),pos(l*sin(a),28.17+l*cos(a),4.685),.11)
  oval(p,brass,...pos(0,28.17,4.737),.24,.24,.12,iron)
 }
 for(let i=0;i<8;i++){
  let a=i*PI*.25,b=a+PI*.125,dx=sin(a),dz=cos(a)
  box(p,redBrick,x+3.04*dx,datum+37.143,z+3.04*dz,2.531,6.61,.31,'brick',[0,a,0])
  box(p,0x533b31,x+3.235*dx,datum+37.72,z+3.235*dz,1.39,3.773,.31,'base',[0,a,0])
  cyl(p,granite,x+3.559*sin(b),datum+37.32,z+3.559*cos(b),.301,6.628,.301)
  for(let h of [34.586,35.32,39.697,40.091])box(p,granite,x+3.13*dx,datum+h,z+3.13*dz,2.829,.221,.75,'base',[0,a,0])
  rod(p,granite,[x+4.78*sin(b),datum+33.76,z+4.78*cos(b)],[x+3.52*sin(b),datum+35.29,z+3.52*cos(b)],.391)
 }
 cyl(p,granite,x,datum+40.549,z,3.922,.514,3.922)
 oval(p,0x5e7a70,x,datum+40.741,z,3.467,3.259,3.467,iron)
 cyl(p,slate,x,datum+47.5,z,.088,7,.088,iron)
}
function harbour(p){
 // Double-ended ferry, frame stations and double-deck salon.
 let boat=group(p);vessels.push(boat)
 let green=0x135542
 function width(t){return 4.37*(1-.74*pow(abs(t),3.38))}
 grid(boat,44,10,(u,v)=>[width(2*u-1)*cos(v*TAU),.2+1.61*sin(v*TAU)+.36*pow(2*u-1,4),33.76*(u-.5)],green)
 for(let h of [1.48,3.88,6.15]){
  grid(boat,4,36,(u,v)=>[width(2*v-1)*(2*u-1),h+.13*sin(PI*u),33.76*(v-.5)],h>3.9?0xb4bfb7:0xc8a16d)
  for(let s of [-1,1]){
   for(let k=0;k<24;k++){
    let v=k/12-1,q=(k+1)/12-1,y=h>6?.19:h===1.48?.48:.42
    let pt=(a,b)=>[s*width(a),h+b,a*16.88]
    rod(boat,h===1.48?green:rice,pt(v,0),pt(q,0),y,'base','b')
    if(h<6){
     rod(boat,h===1.48?green:rice,pt(v,0),pt(v,2.31),.064)
     for(let b of [.74,.96])rod(boat,h===1.48?green:rice,pt(v,b),pt(q,b),.039)
     if(h>3&&k%6===3)tor(boat,0xe65228,s*(width(v)+.116),h+.77,v*16,.35,.35,[0,PI*.5,0])
    }
   }
  }
 }
 for(let s of [-1,1]){
  box(boat,green,0,4.435,12.8*s,4,.852,3.04)
  box(boat,rice,0,6.036,12.8*s,4,.219,3.04)
  for(let j=-2;j<3;j++){
   box(boat,0x598594,j*.744,5.394,14.37*s,.739,1.081,.016,glass)
   box(boat,green,j*.744+.371,5.394,14.37*s,.071,1.11,.081)
  }
  for(let k of [-1,1]){
   box(boat,green,1.944*k,4.85,12.8*s,.108,1.916,3.04)
   box(boat,0xa7c1c7,1.989*k,5.34,12.8*s,.021,.772,2.84,glass)
   box(boat,rice,k*1.232,4.982,11.276*s,1.5,1.958,.066)
   box(boat,0x699397,k*1.233,5.37,11.211*s,1.37,.68,.045,glass)
   rod(boat,slate,[k*1.859,4.423,14.54*s],[k*1.859,6.074,14.54*s],.065)
  }
  box(boat,0x81512d,.526,4.901,13.553*s,2.4,.237,.694,'wood')
  for(let j=0;j<5;j++){
   let x=.156+j*.287
   cyl(boat,slate,x,5.041,13.589*s,.114,.056,.114)
   cyl(boat,rice,x,5.084,13.589*s,.088,.042,.088,lit)
   for(let n=0;n<16;n++){let a=n*.32-.84;rod(boat,n===14?red:slate,[x+.067*cos(a),5.108,13.589*s+.067*sin(a)],[x+.081*cos(a),5.108,13.589*s+.081*sin(a)],.0024)}
   rod(boat,red,[x,5.11,13.589*s],[x+.067*cos(j),5.11,13.589*s+.067*sin(j)],.006)
  }
  tor(boat,bark,.471,4.86,13.19*s,.283,.283,[0,0,0],'wood')
  for(let j=0;j<8;j++)rod(boat,bark,[.471,4.86,13.19*s],[.471+.337*cos(j*PI/4),4.86+.337*sin(j*PI/4),13.19*s],.017,'wood')
  person(boat,-.574,4.025,12.437*s,.949,rice,0xb9764d,s>0?0:PI)
  for(let h of [4.41,4.63,4.84])rod(boat,rice,[-width(1),h,s*16.88],[width(1),h,s*16.88],.041)
  for(let k of [-1,0,1])rod(boat,green,[k*width(1),3.88,s*16.88],[k*width(1),4.891,s*16.88],.045)
  cyl(boat,rice,0,7.89,s*11,.065,4.52,.065)
  rod(boat,steel,[0,9.8,s*11],[0,6.12,s*16],.028)
  for(let j=0;j<2;j++)for(let i=0;i<17;i++){
   let z=i*1.29-10.4,y=1.59+j*2.4
   box(boat,bark,2.22*s,y+.39,z,2.27,.1,.37)
   box(boat,bark,2.22*s,y+.69,z-.17,2.27,.55,.08)
   if(rand()<.73)person(boat,r(1.28,3.42)*s,y-.33,z,.94)
  }
  for(let k=-1;k<=1;k++)oval(boat,0xe3e5d4,2.24*s,6.58,k*5,.68,.47,1.73)
 }
 cyl(boat,0x191e22,0,7.36,0,1.14,2.96,1.25);cyl(boat,rice,0,7.51,0,1.17,1.8,1.29)
 for(let k of [-1,1]) {
   let vv=[k*1.212,7.52,0],ii=[]
   for(let j=0;j<10;j++){
    let a=j*TAU/10,w=j%2?.299:.774
    vv.push(k*(1.18*sqrt(1-(sin(a)*w/1.3)**2)+.027),7.52+cos(a)*w,sin(a)*w)
    ii.push(0,j+1,(j+1)%10+1)
   }
   mesh(boat,geo(vv,ii),green)
  }
 let position=t=>{
  let a=(t-161)*.027+1.86,b=(t-161)*.235
  return [330*cos(a)+135,2203+184*sin(a)+12.6*(cos(b)-1),atan2(-8.91*sin(a),4.968*cos(a)-2.961*sin(b))]
 }
 animate(boat,t=>{let [x,z,a]=position(t);boat.position.set(x,.13*sin(2.86*t),z);boat.rotation.set(.011*sin(t),a,.024*cos(t*1.68),'YXZ')})
 // The vertices trace earlier stern locations. Central churn and two bow shoulders
 // advect separately, using world-space noise to break up their outer edges.
 for(let k of [-1,0,1]){
  let trail=grid(p,10,100,()=>[0,0,0],0x71b6af,water)
  let uv=[]
  for(let j=0;j<=100;j++)for(let i=0;i<=10;i++)uv.push(i/10,j/100)
  trail.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  trail.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
   vertexShader:`varying vec2 U,W;void main(){U=uv;W=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 U,W;uniform sampler2D seedTex;uniform float tm;
   float n(vec2 v){return texture2D(seedTex,v/512.).x;}
   void main(){
    vec2 a=W*vec2(.69,1.94)+vec2(.47,.23)*tm;
    float q=n(a)*.4+.35*n(a*2.13)+.25*n(a*5.5);
    float D=abs(2.*U.x-1.+(q-.5)*.5);
    float edge=1.-smoothstep(.32,.984,D);
    float froth=smoothstep(.326,.692,q)*edge;
    vec3 base=mix(vec3(.026,.284,.299),vec3(.94,.96,.86),froth*${k?'1.':'.51'});
    float fade=smoothstep(.0,.044,U.y)*(1.-smoothstep(.22,.99,U.y));
    gl_FragColor=vec4(base,edge*fade*(.31+.62*froth));
   }`})
  trail.frustumCulled=false;trail.renderOrder=4
  animate(trail,t=>{
   let attr=trail.geometry.attributes.position
   for(let j=0;j<=100;j++){
    let l=j/100,[x,z,a]=position(t-(k?-.59:1.66)-18*l)
    for(let i=0;i<=10;i++){
     let w=k*(4+l*29)+(i/10-.5)*(k?2.7+l*8:6+10*l)+sin(j*.63+t*2.3)*.26
     attr.setXYZ(j*11+i,x+w*cos(a),.175+.045*sin(i*2+j*1.91+t*4.8),z-w*sin(a))
    }
   }
   attr.needsUpdate=true
  })
 }
 let boil=group(boat)
 for(let j=0;j<260;j++){
  let a=r(0,1)
  oval(boil,pick([0xd3e6e1,0x76bdbb,0xafd4cc]),sign()*(3.7+2.14*a+r(-1,1)),r(.023,.244),12-a*35,r(.02,.2),.074,r(.1,.69),'foam')
 }
 const crew=local(boat,0,0,0,201)
 {
 let hauler=figure(crew,3.91,3.95,3.2,{skin:0xcb8d5c,shirt:rice,pants:0x233550,yaw:PI*.5})
 cyl(hauler.head,rice,0,.157,0,.149,.105,.15);cyl(hauler.head,slate,0,.112,0,.166,.04,.17)
 let fender=group(crew);tor(fender,coal,0,0,0,.41,.41,[0,PI*.5,0]);let rope=group(fender);cyl(rope,0xd1be92,0,.5,0,.021,1,.021)
 animate(crew,t=>{let f=ss(.1,3,mod(t-158,11))-ss(7,10.7,mod(t-158,11)),a=sin(9*t)*.065
  for(let s of [-1,1])hauler.arm(s,[s*.29,1.03,.32],[s*.082,1+f*.28+a*s,.56])
  fender.position.set(4.58+.09*cos(3*t),1.34+2.59*f,3.2)
  rope.position.y=.38;rope.scale.y=4.95+f*.28-(fender.position.y+.38);rope.rotation.z=(fender.position.x-4.476)/rope.scale.y
 },230)

 }
 const kite=group(p)
 oval(kite,0x362724,0,0,0,.103,.093,.28)
 for(let s of [-1,1]){
  let wing=grid(kite,7,6,(u,v)=>[s*(.056+u*.71),.05*sin(u*PI),.17-v*(.25-.185*u**4)-.105*u**3],0x382c27)
  animate(wing,t=>wing.rotation.z=s*(.13+.3*sin(t*5)*ss(.2,.72,sin(1.24*t))))
  for(let j=0;j<5;j++)oval(wing,0x251d1d,s*.732,0,.083-j*.045,.116,.012,.038,'base',[0,.34*s,0])
  oval(kite,0x43312a,s*.06,0,-.27,.06,.035,.15,'base',[0,-s*.45,0])
 }
 animate(kite,t=>{let [x,z,a]=position(t-3.27);kite.position.set(x+6*cos(.7*t),6.15+1.14*sin(t),z+9*sin(.7*t));kite.rotation.set(0,a+.6*sin(t*.71),.5*cos(t*.71))})
 // Harbour lighters, small sampans and a pair of red battened junks.
 for(let i=0;i<39;i++){
  let s=i%2?1:-1,x=r(-690,690),z=s===1?r(1975,2070):r(2235,2345)
  if(abs(x)<306&&z>2000||height(x,z)>-6)continue
  let junk=i%6===1,len=junk?9:r(3.4,9),g=local(p,x,0,z,junk?2360:1580)
  oval(g,junk?0x813626:pick([0x295851,0x42545b,0x827052]),0,.29,0,len*.237,1.16,len)
  box(g,junk?0xbb743e:rice,0,1.46,-.15*len,len*.31,1.42,len*.81)
  box(g,slate,0,1.75,-.14*len,len*.32,.46,len*.74)
  if(junk)for(let j=-1;j<2;j++){
   let h=10-abs(j)*2.4
   cyl(g,bark,0,h*.51+1,4*j,.09,h+2,.09)
   grid(g,7,8,(u,v)=>[sin(u*PI)*.58,2.52+v*h+u*v,4*j-.2+u*3.8*(1-v*.41)],0xae331d,cloth)
   for(let k=0;k<=8;k++)rod(g,0x713125,[0,2.52+k/8*h,4*j-.2],[0,2.52+k/8*(h+1),4*j-.2+3.8*(1-k/8*.41)],.044)
  }
  let a=r(0,6.28)
  animate(g,t=>{g.position.y=.14*cos(1.9*t+i);g.rotation.set(.038*cos(t+i),a+.11*sin(.18*t),.047*sin(t*1.4+i))})
 }
}

const sideX=10.28,FLOOR=4.44,curb=.195
function roads(s){
 grid(s,1,1,(u,v)=>[(u-.5)*12.45,.045,(v-.5)*640-40],0x434956,'wet')
 // The wet shader in the shared renderer traces the actual tram and market fronts.
 for(let k of [-1,1]){
  box(s,0x676360,k*8.33,.111,-40,4.36,.15,640,'wet')
  for(let j=-360;j<280;j+=2)box(s,0x9c9e96,k*6.24,.137,j,.24,.115,1.979,'wet')
  for(let i=0;i<2;i++)box(s,0xebca61,k*(5.89+.15*i),.052,-40,.082,.012,640)
  for(let delta of [-.5335,.5335]){
   box(s,0x202124,k*1.48+delta,.05,-40,.21,.017,640)
   box(s,0xa8adb0,k*1.48+delta,.067,-40,.073,.018,640,iron)
  }
  for(let j=-348;j<276;j+=6.5){
   box(s,rice,k*2.98,.051,j,.106,.01,2.15)
  }
  for(let x=-5.3;x<5.5;x+=.79)for(let z of [-15,21])box(s,0xe3bd49,x,.059,z,.42,.012,3.8)
  for(let j=-344;j<277;j+=24){
   cyl(s,slate,k*6.52,3.56,j,.084,6.89,.084,iron)
   for(let h of [1.24,1.7,5.93])cyl(s,zinc,k*6.52,h,j,.113,.09,.113,iron)
   path(s,steel,[[6.5*k,6.71,j],[5.86*k,7.45,j],[4.6*k,7.51,j]],.053,iron)
   box(s,slate,k*4.41,7.42,j,.91,.17,.42)
   box(s,rice,k*4.41,7.31,j,.67,.062,.33,lit)
   if(k>0)rod(s,slate,[-6.5,6.49,j],[6.5,6.49,j],.02)
   rod(s,slate,[k*1.48,5.95,j],[k*1.48,6.49,j],.022)
  }
  rod(s,coal,[k*1.48,5.95,-360],[k*1.48,5.95,280],.026)
  for(let j=-160;j<148;j+=7){
   if(j>-8&&j<9||abs(j+15)<4||abs(j-21)<4)continue
   for(let i=0;i<6;i++)cyl(s,0x7a8986,6.42*k,.66,j+i*.23,.024,.94,.024,iron)
   for(let h of [.31,1.1])rod(s,zinc,[6.42*k,h,j-.15],[6.42*k,h,j+1.32],.037,iron)
  }
 }
 for(let z of [-15,21]){
  for(let k of [-1,1])for(let h of [0,.44]){
   rod(s,steel,[k*1.48+h-.22,5.94,z-4],[k*1.48+h-.22,5.94,z+4],.021)
   rod(s,steel,[k*1.48+h-.22,5.94,z+4],[k*1.48,5.95,z+6],.022)
  }
  rod(s,coal,[-10.36,5.95,z],[10.36,5.95,z],.023)
  for(let k of [-1,1]){
   cyl(s,slate,k*6.55,1.97,z+2.57,.094,3.74,.094)
   box(s,coal,k*6.32,3.41,z+2.57,.45,1.13,.4)
   for(let h=0;h<3;h++)oval(s,h!==2?0x293030:0x63f786,k*6.32,3.74-.34*h,z+2.788,.134,.133,.049,h===2?lit:'base')
  }
 }
 for(let [z,y] of [[-31,8.04],[-62,14.28],[-105,19.92],[66,9.8]]){
  box(s,0x738181,0,y,z,21,.57,3.5,iron)
  box(s,0x849893,0,y+3.41,z,22,.24,3.59,iron)
  for(let k of [-1,1]){
   box(s,0x93b4b8,0,y+1.84,z+k*1.53,20.65,3.2,.025,glass)
   for(let x=-10;x<=10;x+=1.25)box(s,slate,x,y+1.78,z+k*1.61,.076,3.31,.075)
   for(let b of [.41,.9,1.16,3.32])box(s,b===.41?0xffd58e:zinc,0,y+b,z+k*1.6,21,.097,.084,b===.41?lit:iron)
   for(let i=0;i<4;i++)rod(s,0xc6d3cb,[5*i-10,y+.23,z+k*1.62],[5*i-5,y+3.31,z+k*1.62],.087)
  }
  for(let j=0;j<12;j++)person(s,r(-9.9,9.9),y+.29,z+r(-1,1),r(.83,1.01),undefined,undefined,sign()*PI/2)
 }
}
function flats(s){
 const near=local(s,0,15,0,275);near.position.y=0
 const roomPal=[0xffb259,0xffcd89,0xecd9ac,0xe1a279,0x7cd2cc],concrete=[0xb49b7e,0xbcd2c2,0xc3ab99,0x759b93,0xbbc1b1,0xe6c5b2,0xc19b84]
 for(let k of [-1,1]){
  let slot=(j)=>j*8.8
  for(let j=-36;j<=30;j++){
   let z=slot(j),dy=3.12,N=floor(r(8,27)),h=FLOOR+dy*N,c=pick(concrete),trim=pick([slate,0x385f57,0x5d514a,0x743b37])
   let detailed=j>=-11&&j<=8
   if(!detailed&&j%6===0)continue
   if(j===0&&k===1){N=13;h=FLOOR+dy*N}
   if(j===0&&k===1){
    // The cook's stair opens into a service passage behind the counter.
    box(s,c,sideX+9.3,(h+7.6)*.5,z,12.24,h-7.6,8.76,town)
    box(s,c,sideX+10.5,3.72,-1.58,9.84,7.55,5.44,town)
    box(s,c,sideX+10.5,3.72,3.89,9.84,7.55,.94,town)
    box(s,c,sideX+10.5,5.27,2.26,9.84,4.72,2.26,town)
    box(s,slate,sideX+10.11,.083,2.29,10.63,.218,2.36,'wet')
    for(let n=0;n<23;n++){
     let y=FLOOR-(n+1)*(FLOOR-curb)/23,Z=-.429+.141*n
     box(near,0x9a8673,sideX+4.416,y-.097,Z,1.476,.194,.143,'stone')
     box(near,0xcaa35e,sideX+4.416,y,Z+.05,1.443,.01,.043)
     if(n%3===0)cyl(near,slate,sideX+3.722,y+.467,Z,.024,.95,.024)
    }
    rod(near,slate,[sideX+3.722,FLOOR+.849,-.429],[sideX+3.722,1.092,2.673],.039)
   }else box(s,c,k*(sideX+9.3),h/2,z,12.24,h,8.76,town)
   box(s,trim,k*(sideX+7.48),h+.12,z,15.46,.42,8.8)
   box(s,c,k*(sideX+8.4),h+1.79,z,4,3.26,3.61,town)
   cyl(s,zinc,k*(sideX+3.4),h+1.5,z-2,1.17,2.54,1.17,iron)
   for(let L of [1,2,2.84])cyl(s,steel,k*(sideX+3.4),h+L,z-2,1.21,.087,1.21)
   for(let v of [-1,1])box(s,c,k*(sideX+1.61),h*.5,z+v*4.32,3.37,h,.15)
   if(!detailed){
    box(s,c,k*(sideX+1.75),h*.5,z,3.1,h,8.75,town)
    box(s,trim,k*(sideX-.93),3.67,z,2.42,.37,8.57)
    continue
   }
   box(s,0x574c44,k*(sideX+1.9),2.21,z,3.67,4.42,8.74,town)
   // A recessed service wall holds the stacks, leaving real depth behind the windows.
   for(let dz of [-4.14,-3.96,4.02]){
    let a=dz===4.02?.084:.063
    cyl(near,dz===-3.96?0x7e644e:0x838c85,k*(sideX-.23),h*.5,z+dz,a,h,a,iron)
    for(let i=0;i<N;i++)cyl(near,zinc,k*(sideX-.23),FLOOR+i*dy+.4,z+dz,a+.023,.105,a+.023,iron)
   }
   for(let i=0;i<N;i++){
    let y=FLOOR+i*dy
    if(j===0&&k===1&&i===0)continue
    let close=abs(j)<6&&i<10
    box(s,c,k*(sideX+1.53),y+.06,z,3.86,.21,8.64)
    box(s,trim,k*(sideX-.34),y-.067,z,.15,.18,8.69)
    box(s,c,k*(sideX+1.53),y+1.58,z,3.11,3.11,.184)
    for(let signZ of [-1,1]){
     let a=z+signZ*2.16,depth=r(.18,1.52),warm=rand()<.38,c2=warm?pick(roomPal):pick([0x1b3038,0x192b30,0x263437,0x293d3e])
     let practice=k<0&&i===2&&j===-1&&signZ===1
     if(practice){depth=.61;warm=true;c2=0xffb161}
     let x=k*(sideX+depth)
     box(s,c2,k*(sideX+3.06),y+1.61,a,.12,2.93,4.22,warm?lit:'base')
     box(s,warm?pick(roomPal):0x3c4743,k*(sideX+1.76),y+3.02,a,3,.13,4.25)
     if(practice){
      for(let side of [-1,1])box(s,trim,x,y+.51,a+side*1.55,.135,1,1.12)
      // The aluminium sashes are drawn aside over the lit room's outer panes.
      for(let side of [-1,1])box(s,0x628b99,x,y+1.8,a+side*1.56,.023,1.69,1.15,glass)
      box(s,0x628b99,x,y+2.39,a,.023,.35,1.88,glass)
     }else box(s,trim,x,y+.51,a,.135,1,4.24)
     box(s,c,x,y+2.83,a,.13,.54,4.27)
     if(!practice)box(s,0x628b99,x,y+1.8,a,.023,1.69,4.15,glass)
     for(let f=-1;f<=1;f++)if(f||!practice)box(s,zinc,x,y+(practice?1.37:1.83),a+f*.975,.086,practice?2.59:1.85,.061,iron)
     box(s,zinc,x,y+2.18,a,.078,.063,4.17,iron)
     let blinds=rand()<.56?floor(r(2,10)):0; if(practice)blinds=0
     if(close){
      for(let f=0;f<blinds;f++)box(near,0xd2c5ad,x+k*.1,y+2.47-f*.13,a-.99,.071,.115,1.86,'base',[0,0,.28])
      if(warm){
       cyl(near,0xffefd0,k*(sideX+1.94),y+2.84,a,.18,.091,.18,lit)
       if(i!==2||j!==-1)box(near,pick(wall),k*(sideX+2.18),y+.84,a,.51,1.6,.94)
      }
      if(rand()<.22&&!practice)person(near,k*(sideX+1.31),y+.166,a+.66,.94,undefined,0xbf845a,-k*PI/2)
     }
     if(depth>.63){
      for(let b of [.21,.98])box(near,trim,k*(sideX-.27),y+b,a,.046,.061,4.12)
      if(close)for(let b=0;b<14;b++)box(near,trim,k*(sideX-.27),y+.61,a+1.95-b*.3,.028,.84,.025)
      if(close&&rand()<.51){
       rod(near,steel,[k*(sideX-.37),y+2.41,a-1.81],[k*(sideX-.37),y+2.41,a+1.81],.029)
       for(let f=0;f<5;f++)box(near,pick([jade,rice,0xbb3732,0xe09941,0x6c86a4,0xd58181]),k*(sideX-.37),y+2.015,a-1.27+f*.63,.037,r(.68,1.04),.54,cloth,[r(-.1,.11),.11,r(-.082,.082)])
      }
     }
     // Condensers, bracket feet, louvres, discoloured fan blades.
     for(let b of [-1,1]){
      let X=k*(sideX-.43),Z=a+b*1.25
      box(s,0xb9bbb1,X,y+.51,Z,.47,.61,.87,iron)
      box(near,slate,X-.238*k,y+.51,Z+.09,.047,.48,.52)
      if(close){
       tor(near,0xd1d6ce,X-.273*k,y+.51,Z+.09,.219,.219,[0,PI/2,0],iron)
       for(let f=0;f<6;f++)box(near,zinc,X-.277*k,y+.34+.066*f,Z+.09,.013,.012,.43)
       box(near,trim,X-.21*k,y+.19,Z,.69,.044,1.08)
       box(near,0x236e80,X-.244*k,y+.61,Z-.29,.024,.07,.13)
      }
     }
    }
   }
  }
 }
}

function transport(p){
 function coach(k,d0,bus,c){
  let g=group(p,k*(bus?4.53:1.48),.066,d0)
  let w=bus?1.22:.989,l=bus?5.64:4.439,cap=bus?0xf1a536:0xffdea4
  box(g,coal,0,.42,0,w*1.71,.39,l*1.84)
  box(g,c,0,.81,0,w*2,.72,l*2)
  box(g,c,0,2.52,0,w*2,.67,l*2)
  box(g,cap,0,4.139,0,w*2.03,.3,l*2.008)
  box(g,slate,0,4.326,0,w*1.87,.094,l*1.96,iron)
  box(g,0xe5b463,0,2.46,0,w*2.006,.071,l*2.006,lit)
  if(!bus)tramDetails(g,l,w,cap,c)
  for(let side of [-1,1]){
   for(let d of [1.18,2.88]){
    let n=bus?11:9,L=l*2/n
    box(g,0xaed4e1,side*(w-.016),d+.522,0,.018,1.047,l*1.99,glass)
    box(g,0x8597aa,0,d+.52,l*side,w*2,1.02,.022,glass)
    for(let j=0;j<n;j++){
     let z=-l+L*j
     box(g,cap,side*(w-.01),d+.53,z,.094,1.11,.078)
     box(g,0x614944,side*(w-.242),d+.19,z+.16,.45,.46,.069)
     if(j!==8&&rand()<.74)person(g,side*(w-.37),d-.91,z+.55,.98,pick([0xa0504a,0x58444c,0x8d6560,0xbd7c3c,0x756b64,0xbcb8ad]),0xd49573)
    }
    for(let j of [-1,1])box(g,cap,j*w*.415,d+.52,side*(l+.013),.065,1.084,.067)
    box(g,cap,0,d+.85,side*(l+.012),2*w,.045,.062)
    box(g,cap,w*side,d+.85,0,.047,.049,2*l)
    box(g,cap,side*w,d+.52,l,.112,1.24,.11)
    box(g,0xffdc95,side*w*.51,d+1.037,0,.062,.068,2*l-.25,lit)
   }
   box(g,coal,0,4.12,side*(l+.062),1.26,.29,.086)
   for(let j=-3;j<4;j++)box(g,0xffab54,j*.134,4.12,side*(l+.12),.076,.132,.024,lit)
   box(g,slate,0,.46,side*(l+.087),1.89,.185,.18,iron)
   box(g,zinc,0,.563,side*(l+.087),1.91,.06,.19)
   for(let i of [-1,1]){
    let x=side*(w-.18)
    if(bus)oval(g,i>0?rice:red,x,.78,i*(l+.02),.13,.097,.048,lit)
    for(let v of bus?[-3.81,-2.48,3.69]:[-1.3,1.3]){
     let ax=bus?w-.17:.54
     cyl(g,coal,i*ax,.34,v,.337,.31,.337,'base',[0,0,PI*.5])
     cyl(g,steel,i*(ax+.161),.34,v,.192,.044,.192,iron,[0,0,PI*.5])
    }
    box(g,coal,i*(w+.105),1.83,l-.12,.116,.33,.19)
   }
   if(!bus){
    tor(g,brass,0,.926,side*(l+.036),.189,.189,[0,0,0],iron)
    egg(g,side>0?0xffefbf:0xf22a18,0,.926,side*(l+.04),.164,.164,.056,lit)
    for(let a=-3;a<=3;a++)box(g,cap,a*.25,.276,side*(l+.13),.039,.42,.046,'base',[-side*.38,0,0])
    box(g,slate,0,.096,side*(l+.22),1.66,.071,.076,iron)
    box(g,jade,0,2.766,side*(l+.023),1.59,.082,.03)
   }
   for(let z of [-l+1,l-1]){
    box(g,slate,w*side,1.03,z,.058,1.12,.92)
    for(let j of [-1,1]){box(g,cap,w*side,1.09,z+.21*j,.079,1.39,.036);box(g,brass,w*side,1.09,z+.41*j,.079,1.48,.038)}
   }
   box(g,0x2e3532,0,1.011,0,1.57,.23,1.76*l)
  }
  if(!bus){
   box(g,zinc,0,4.39,0,.56,.12,3.88)
   for(let z of [-1.8,-.78,.86,1.91])box(g,slate,0,4.48,z,.37,.12,.43)
   rod(g,coal,[0,4.49,.28],[0,5.779,-4.02],.037,iron)
   rod(g,slate,[0,4.5,-.45],[0,5.16,-1.69],.041,iron)
   rod(g,coal,[0,5.779,-4.02],[0,3.99,-4.47],.01)
   cyl(g,0xad7a4d,0,5.779,-4.02,.079,.132,.079,iron,[0,0,PI/2])
  }
  plane(g,0x13181d,0,.012,0,w*2.05,l*1.98)
  let speed=bus?6.75:4.3;g.rotation.y=k>0?0:PI
  animate(g,t=>g.position.z=mod(d0+k*speed*(t-159.5)+338,586)-338)
 }
 coach(1,-6,false,0xd53623);coach(-1,-25,false,0x157257)
 coach(1,-60,true,0x273c71);coach(-1,-42,true,0xab2733)
 for(let k of [-1,1])for(let i=0;i<7;i++){
  let g=group(p,k*4.5,.069,0),c=i%3!==2?0xb72722:pick([rice,0x427b85,0x152434])
  box(g,c,0,.57,0,1.792,.51,4.61)
  box(g,c,0,.835,.097,1.84,.135,4.41)
  box(g,0x819295,0,.979,-.12,1.69,.21,2.91)
  box(g,0x243944,0,1.15,-.11,1.62,.54,2.31)
  box(g,0xc6cbc8,0,1.47,-.14,1.61,.138,2.21,iron)
  if(i%3!==2)box(g,rice,0,1.625,-.04,.52,.209,.165,lit)
  for(let s of [-1,1]){
   box(g,0x496671,0,1.18,s*1.331-.125,1.618,.714,.045,iron,[-s*.67,0,0])
   box(g,zinc,s*.815,1.22,-.2,.056,.51,.074)
   box(g,steel,0,.471,s*2.344,1.825,.143,.145,iron)
   for(let q of [-1,1]){
    box(g,q===1?rice:0xf43524,s*.617,.734,q*2.319,.379,.136,.055,lit)
    cyl(g,coal,s*.839,.31,q*1.493,.307,.19,.307,'base',[0,0,PI/2])
    cyl(g,zinc,s*.947,.31,q*1.493,.176,.046,.176,iron,[0,0,PI/2])
   }
   box(g,c,s*.946,1.071,.69,.166,.114,.219)
  }
  box(g,coal,0,.703,2.316,.754,.178,.065)
  for(let j=-5;j<=5;j++)box(g,steel,j*.059,.711,2.358,.025,.119,.038,iron)
  for(let k of [-1,1]){
   box(g,slate,k*.838,.898,-.09,.068,.054,3.321,iron)
   box(g,c,k*.629,.967,1.639,.48,.192,.655,'base',[.165,0,0])
   box(g,steel,k*.372,1.015,1.506,.523,.029,.021,iron,[0,0,k*.13])
   box(g,0xff8431,k*.787,.732,2.361,.071,.099,.026,lit)
   for(let i of [-1,1])box(g,zinc,k*.943,.795,.793*i,.031,.038,.188,iron)
  }
  box(g,gold,0,.39,-2.401,.511,.118,.056)
  g.rotation.y=k>0?0:PI
  let a=[-16,27,74,122,183,-114,-215][i]
  animate(g,t=>g.position.z=mod(a+(k<0?5:0)+k*6.75*(t-159.5)+338,586)-338)
 }
}
function district(s){
 roads(s);flats(s);transport(local(s,0,0,0,600));turnout(s)
 shops(s)
}
function shops(s){
 const p=local(s,0,0,0,245)
 let paint=[0x156857,0xb73428,0xd28937,0x32557a,0x923131,0x086969,0x604239]
 for(let k of [-1,1])for(let j=-11;j<=8;j++){
  let z=j*8.8,right=j===0&&k===1,hero=abs(j)<5,c=pick(paint),cc=pick(neon),type=mod(j+(k<0?2:0),5)
  box(p,0x223034,k*10.182,1.784,z,.189,3.34,8.47)
  box(p,c,k*10.08,3.57,z,.4,.74,8.64)
  for(let b of [3.33,3.89])box(p,cc,k*9.856,b,z,.058,.065,8.57,lit)
  for(let i=-3;i<=3;i++){
   let Z=z+i*1.125
   box(p,pick([0xfbc789,0xac8660,0x975324,0x82a494]),k*10.063,1.72,Z,.034,2.73,1.061,lit)
   box(p,zinc,k*10.041,1.72,Z+.551,.062,2.78,.061,iron)
   if(type===1||type===4||type===2){
    if(type===1){
     box(p,0x304541,k*10.012,1.52,Z,.088,2.73,1.14)
     for(let q=0;q<19;q++)box(p,q%3?0x617576:0x536665,k*9.96,.26+.144*q,Z,.056,.104,1.11,iron)
    }else if(type===2){
     box(p,0x28463b,k*9.964,.656,Z,.089,.92,1.11)
     rod(p,0xbfb1a0,[k*9.75,2.751,Z-.575],[k*9.75,2.751,Z+.574],.023,iron)
     for(let u of [-1,1]){
      let a=Z+.267*u,h=r(1.9,2.31),C=pick([0x893011,0xbc4616,0xa02a0c])
      rod(p,zinc,[k*9.75,2.751,a],[k*9.75,h,a],.006)
      oval(p,C,k*9.75,h-.188,a,.125,.242,.132,'base',[.11,.1,-.18])
      for(let side of [-1,1])oval(p,0xb34419,k*9.71,h-.358,a+side*.087,.045,.128,.049,'base',[side*.44,0,0])
      path(p,C,[[k*9.73,h-.083,a],[k*9.76,h+.077,a+.038],[k*9.74,h+.151,a+.051]],.038)
      oval(p,C,k*9.744,h+.137,a+.066,.052,.071,.04)
     }
    }else{
     box(p,0x513926,k*9.953,1.04,Z,.26,1.558,1.166,'wood')
     for(let a=0;a<3;a++)for(let b=0;b<3;b++){
      let L=Z+.347*(a-1),v=.66+.53*b
      box(p,0x856140,k*9.789,v,L,.194,.464,.318,'wood')
      oval(p,brass,k*9.68,v,L,.029,.034,.038)
     }
     for(let a=0;a<4;a++){
      let L=Z+.269*(a-1.5)
      cyl(p,0x955528,k*9.82,2.124,L,.116,.524,.116)
      cyl(p,0xba8754,k*9.82,2.37,L,.121,.066,.121)
      cyl(p,0xb5a078,k*9.82,2.162,L,.117,.129,.117)
     }
    }
   }else for(let b=0;b<4;b++){
    let y=.47+b*.57
    box(p,0x57362a,k*9.91,y,Z,.36,.081,1.109,'wood')
    if(hero)for(let a=-2;a<=2;a++){
     let d=r(.22,.48),C=pick([0xa14519,0x57181a,0x48411a,0x854522,0xb66a32])
     cyl(p,C,k*9.92,y+d*.5,Z+a*.194,.078,d,.078)
     cyl(p,pick([rice,0xffba43,red]),k*9.92,y+d*.49,Z+a*.194,.079,d*.37,.079)
     cyl(p,zinc,k*9.92,y+d,Z+a*.194,.049,.064,.049,iron)
    }
   }
  }
  if(!right){
   let h=r(2.92,3.72),d=r(1.66,2.31)
   for(let u=-8;u<=8;u++){
    let q=u%2===0?c:rand()<.53?rice:c,Z=z+.496*u
    box(p,q,k*(10.2-d*.5),h,Z,d+.06,.061,.502,'cloth',[0,0,k*.24])
    box(p,q,k*(10.2-d),h-d*.122-.12,Z,.043,.27,.504,'cloth')
   }
   for(let a of [-1,1])rod(p,slate,[k*10.2,h-.95,z+a*4.13],[k*(10.2-d),h-d*.122,z+a*4.13],.034)
  }
  // Enamel projecting signs. Tube pictograms only: a steaming bowl, an amber fish or a flower.
  let x=k*r(7.33,8.21),Z=z-3.54,y=right?7.7:r(5.4,8.4),w=r(.92,1.42),h=r(1.94,3.51)
  let board=pick([0x306055,0x74261f,0x3e5c6d,0x302b31]),bulb=pick(neon)
  if(board===0x74261f&&bulb!==0xffad48)bulb=0xffd18c
  box(p,board,x,y,Z,w,h,.251,iron)
  for(let a of [-1,1]){
   rod(p,slate,[k*10.39,y+a*h*.34,Z],[x,y+a*h*.34,Z],.064)
   box(p,bulb,x+a*(w/2-.061),y,Z,.048,h-.084,.298,lit)
   box(p,bulb,x,y+a*(h*.5-.064),Z,w-.11,.043,.298,lit)
   let f=(u,v)=>[x+u*w,y+v*w,Z+a*.152]
   if(j%3===0){
    for(let u of [-.18,0,.18])path(p,rice,[f(u,.08),f(u+.061,.19),f(u-.021,.28),f(u+.052,.39)],.024,lit)
    path(p,bulb,[f(-.34,0),f(-.27,-.18),f(-.13,-.24),f(.13,-.24),f(.27,-.18),f(.34,0),f(-.34,0)],.044,lit)
    rod(p,rice,f(-.2,-.31),f(.2,-.31),.03,lit)
   }else if(j%3===1){
    tor(p,bulb,x,y,Z+a*.156,w*.237,w*.142,[0,0,-.38],lit)
    path(p,rice,[f(-.22,.08),f(-.34,.238),f(-.31,.034),f(-.22,.08)],.028,lit)
    oval(p,rice,...f(.104,-.046),.032,.032,.03,lit)
   }else{
    for(let i=0;i<6;i++){let t=i*PI/3;tor(p,bulb,...f(.184*sin(t),.184*cos(t)),.087,.142,[0,0,-t],lit);rod(p,bulb,...[f(.133*sin(t),.133*cos(t)),f(.278*sin(t),.278*cos(t))],.019,lit)}
    tor(p,rice,...f(0,0),.071,.071,[0,0,0],lit)
   }
   for(let m of [-1,1])box(p,rice,x,y+m*(h*.5-.24),Z+a*.154,w*.49,.03,.035,lit)
  }
  if(hero){
   if(type!==1&&type!==4)for(let i=-2;i<=2;i++){
    if(right&&i===0)continue
    let Z=z+i*1.73,X=k*9.19
    cyl(p,0x222522,X,3.1,Z,.012,1.24,.012)
    egg(p,0xd63219,X,2.58,Z,.164,.235,.16,lit)
    for(let i=-2;i<=2;i++)cyl(p,i===0?0xfa6d2a:0xa21415,X,2.58+i*.089,Z,.169-.021*i*i,.013,.169-.021*i*i)
    for(let b of [-1,1])cyl(p,brass,X,2.58+b*.224,Z,.084,.047,.084)
    cyl(p,red,X,2.25,Z,.018,.183,.018)
   }
   for(let i=-3;i<=3;i++){
    let Z=z+i*1.034,X=k*(r(8.91,9.18)),t=r(.55,.92)
    if(type===1)continue
    if(right&&abs(i)<=1)continue
    box(p,pick(paint),X,t*.5+curb,Z,.84,t,.97,'wood')
    for(let a of [-1,1])for(let u=0;u<4;u++)box(p,0xad7951,X+a*.46,t*.5+curb-.09+.122*u,Z,.044,.062,.969,'wood')
    let fruit=pick([0xf49929,0xe35621,0xd33418,0x517a27,0xb4ad3c,0xe39121])
    if(type===2){
     box(p,0x816a4b,X,t+curb+.04,Z,.87,.061,.92,'wood')
     for(let b=0;b<4;b++)cyl(p,0xc48643,X,t+curb+.129+b*.125,Z,.31,.122,.31,'wood')
     cyl(p,0xac7336,X,t+curb+.578,Z,.322,.042,.322,'wood')
    }else if(type===4){
     cyl(p,0x98392b,X,curb+t+.182,Z,.247,.34,.247)
     for(let b=0;b<15;b++){
      let a=b*2.4,L=r(.28,.543)
      oval(p,pick([0x497939,0x608f43,0x315937]),X+.21*cos(a),curb+t+.47,Z+.21*sin(a),.092,L,.069,'leaf',[sin(a)*.67,a,-cos(a)*.69])
     }
    }else for(let a=0;a<27;a++)oval(p,fruit,X+r(-.32,.32),t+curb+r(.041,.134),Z+r(-.39,.39),.073,.076,.073)
    for(let l of [-1,1])box(p,brass,X+l*.42,t+curb+.066,Z,.058,.13,1.012,'wood')
   }
  }
  for(let v=0;v<(hero?6:4);v++){
   let Z=z+r(-4,4),X=k*r(6.8,8.37)
   if(k===1&&Z>-6&&Z<15)continue
   person(p,X,curb,Z,r(.83,1.03),pick([0xb3472d,0xb26e35,0xa19074,0x726a8d,0xa94e62,0xc5baa8,0x1d4940,0x202430]),pick([0xd1966f,0xbe8358,0xd2a67e]),pick([-1,0,1,PI]))
   if(hero&&rand()<.26){
    let q=pick(paint)
    cyl(p,zinc,X+.13,1.61,Z,.017,1.21,.017)
    cone(p,q,X,2.18,Z,.57,.224,.57,cloth)
    for(let i=0;i<8;i++)rod(p,slate,[X,2.277,Z],[X+.568*sin(i*PI/4),2.071,Z+.568*cos(i*PI/4)],.012)
   }
  }
 }
 // Granite pavers beside the gutter. Paired yellow no-waiting lines on the carriageway.
 for(let j=-49;j<49;j++)for(let k=0;k<8;k++){
  let x=6.575+k*.489,z=.427*j+.208*(k%2)
  box(p,pick([0x5e6664,0x6f6961,0x6e6b63,0x69726f]),x,.191,z,.482,.011,.418,'wet')
 }
 for(let j=-4;j<5;j++){
  let z=3.53*j
  box(p,coal,6.376,.2,z,.39,.029,.68)
  for(let q=-4;q<5;q++)box(p,0x62676a,6.376,.223,z+q*.071,.382,.029,.025,iron)
 }
 awning(p)
}
function awning(p){
 let frame=group(p,10.024,3.355,-.49),length=2.441
 for(let j=-8;j<=8;j++){
  let z=j*.402,c=abs(j)%3===0?0xffedd2:0xda371f
  box(frame,c,-length*.5,0,z,length,.057,.404,'wet')
  box(frame,c,-length,-.089,z,.034,.207,.406,'cloth')
  oval(frame,c,-length,-.182,z,.024,.085,.201,'cloth')
 }
 for(let z of [-3.4,-.31,1.89,3.39])rod(frame,slate,[0,-.062,z],[-length,-.062,z],.031,iron)
 rod(frame,zinc,[-length,-.045,-3.4],[-length,-.045,3.4],.049,iron)
 rod(frame,0xffad54,[-length+.106,-.064,-3.14],[-length+.106,-.064,3.14],.024,lit)
 let pivot=t=>.154+.237*(ss(158.69,159.04,mod(t-157,19)+157)-ss(160.1,161.5,mod(t-157,19)+157))
 animate(frame,t=>{frame.rotation.z=pivot(t);frame.rotation.x=.027*sin(2*t)})
 let line=group(p,8.55,2.72,.36)
 cyl(line,0x977b4c,0,-.443,0,.021,.928,.021,'wood');cyl(line,0x4c3020,0,-.94,0,.037,.161,.037)
 animate(line,t=>{line.position.y=3.29-1.52*sin(pivot(t))})
 // Individual streaks leave the low point of the fabric. Their arrival times
 // drive the splash sheet, secondary droplets and the dark wet patch.
 const flood=group(p), count=420,inst=new T.InstancedMesh(geos.e,mat('glass'),count)
 let splash=new T.InstancedMesh(geos.e,mat('lit'),count),q=new T.Object3D
 flood.add(inst,splash)
 for(let m of [inst,splash]){m.frustumCulled=false;for(let j=0;j<count;j++)m.setColorAt(j,new T.Color(pick([0x99c7ca,0xdefbfc,0xacc8cb,0x92c8df])))}
 let pool=group(p,7.53,.205,-.49),rings=group(pool)
 for(let j=0;j<6;j++)oval(pool,0x3f565b,r(-.34,.34),0,r(-.29,.29),r(.21,.53),.005,r(.24,.46),'wet')
 for(let j=0;j<8;j++)tor(rings,0x647a7a,r(-.3,.3),.008,r(-.22,.22),r(.09,.28),r(.07,.23),[PI/2,0,0],iron)
 let drops=Array.from({length:count},(_,i)=>[r(158.91,159.49)+.08*sin(i),r(-.47,-.03),r(-.21,.21),r(.004,.019),r(.44,2.87),r(-.39,.39)])
 const dormant=inst.instanceMatrix.array.slice()
 let dry=false
 animate(flood,t=>{
  let time=mod(t-157,19)+157,patch=ss(159.51,160.12,time)
  pool.scale.setScalar(max(.002,patch*max(.001,1-ss(171,175,time))));rings.visible=time<160.35
  flood.visible=time>158.78&&time<161
  if(!flood.visible){
   if(!dry)for(let m of [inst,splash]){m.instanceMatrix.array.set(dormant);m.instanceMatrix.needsUpdate=true}
   dry=true;return
  }
  dry=false
  for(let i=0;i<count;i++){
   let [start,v,z,w,vy,u]=drops[i],a=time-start,b=pivot(start),h=3.186-length*sin(b),x=10.024-length*cos(b)
   let hit=(-.79+sqrt(.79*.79+19.62*(h-.204)))/9.81
   let dt=a-hit
   if(a<0||dt>vy/4.905){q.position.set(0,-10,0);q.rotation.z=0;q.scale.setScalar(.0001)}
   else if(dt<=0){
    q.position.set(x+v*a,h-.79*a-4.905*a*a,-.49+z*(.46+a))
    q.rotation.z=v*.204;q.scale.set(w,w*(8+6*a),w)
   }else{
    q.position.set(x+v*hit+u*dt*3,.22+dt*vy-4.905*dt*dt,-.49+z*(.46+a)+z*dt*4)
    q.rotation.z=u*1.76;q.scale.set(w*.75,w*1.95,w*.75)
   }
   q.updateMatrix();inst.setMatrixAt(i,q.matrix);q.scale.multiplyScalar(i%4===0?.66:.234);q.updateMatrix();splash.setMatrixAt(i,q.matrix)
  }
  inst.instanceMatrix.needsUpdate=true;splash.instanceMatrix.needsUpdate=true
 },154)
 characters(p,pivot)
}
function characters(p,pivot){
 const porter=figure(p,8.95,curb,.56,{skin:0xc78a61,shirt:0xf0d5b5,hair:0x232025,pants:0x273547,hairStyle:'crop',yaw:-PI/2,build:1.04,grip:.9,seed:713})
 let q=porter.root
 box(q,jade,0,1.027,.151,.368,.58,.023,cloth)
 for(let k of [-1,1])rod(q,0x304a4b,[k*.13,1.277,.15],[k*.101,1.487,.031],.023,cloth)
 box(q,0x2d584e,0,.885,.173,.24,.132,.024,'cloth')
 oval(porter.head,0xd6cfbd,0,.126,-.009,.133,.065,.139,cloth)
 oval(porter.head,0x787760,0,.095,.122,.115,.014,.102)
 let walker=figure(p,6.675,curb,0,{skin:0xe2a580,shirt:0xe4a839,pants:0x173842,hairStyle:'bun',longSleeves:true,hair:0x231917,seed:311,grip:.72,scale:.95})
 let a=walker.root
 contact(a,[[0,.006,0,.35,.62]]);contact(porter.root,[[0,.006,0,.39,.33]])
 for(let k of [-1,1]){
  path(a,0x493833,[[k*.104,1.21,-.188],[k*.15,1.447,-.07],[k*.162,1.42,.096],[k*.168,1.26,.147],[k*.204,1.097,-.139]],.023)
  tor(walker.head,brass,.104*k,-.024,.018,.021,.026,[0,PI*.5,0],iron)
 }
 box(a,0x456262,0,1.132,-.203,.334,.440,.183,'cloth')
 box(a,0xb26334,0,1.06,-.293,.28,.175,.056,'cloth')
 oval(a,0xdda032,0,1.422,-.123,.186,.091,.16,'cloth')
 path(a,0x2f271d,[[.236,.806,.047],[.237,.84,.065],[.237,.844,.094],[.237,.798,.106],[.237,.074,.169]],.011)
 cone(a,0x1e605a,.237,.451,.13,.051,.64,.051,'cloth',[PI-.11,0,0])
 // A four-count rehearsal in the third flat upstairs, with a cassette player, tea and a wall barre.
 const studio=local(p,-12.01,FLOOR+6.402,-6.64,84)
 box(studio,0x866242,0,.004,0,2.49,.022,4.11,'wood')
 for(let i=0;i<17;i++)box(studio,[0x936550,0x8f6046,0x986e4d][i%3],0,.017,(i-8)*.24,2.489,.015,.237,'wood')
 box(studio,0x547261,-1.245,.398,0,.055,.76,4.11)
 box(studio,0x614132,-1.206,.773,0,.077,.044,4.11,'wood')
 for(let k of [-1,1]){
  for(let v=0;v<8;v++){
   let z=k*(1.86-v*.059)
   box(studio,v%2?0x8b3327:0xad4937,-.313+.038*(v%2),1.363,z,1.89,2.64,.053,cloth,[0,k*(.066+.013*v),0])
  }
  rod(studio,slate,[-1.217,.928,k*.86],[-1.03,.98,k*.86],.022)
  box(studio,slate,-1.21,1.82,k*1.04,.063,.78,.524,'wood')
  box(studio,0xd0b38a,-1.174,1.82,k*1.04,.024,.727,.478)
  oval(studio,0xcb553a,-1.157,1.934,k*1.076,.006,.126,.126)
  for(let b=0;b<8;b++)rod(studio,0x586842,[-1.15,1.481,k*(.87+.043*b)],[-1.15,1.94-.074*(b%4),k*(.92+.035*b)],.008)
 }
 rod(studio,0xb07035,[-1.03,.99,-1.28],[-1.03,.99,1.28],.031,'wood')
 for(let i=0;i<3;i++){
  box(studio,0x77442d,-.66,.163+i*.269,-1.106,.637,.253,.75,'wood')
  box(studio,0xb88553,-.322,.166+i*.269,-1.106,.049,.23,.699,'wood')
  oval(studio,brass,-.275,.176+i*.269,-1.106,.027,.027,.027,iron)
 }
 box(studio,0x263535,-.611,.944,-1.14,.225,.236,.512)
 for(let k of [-1,1]){
  oval(studio,coal,-.488,.936,-1.14+k*.153,.019,.086,.086)
  tor(studio,zinc,-.469,.936,-1.14+k*.153,.078,.078,[0,PI/2,0],iron)
 }
 box(studio,0xeda546,-.488,.985,-1.14,.012,.031,.117,lit)
 for(let i=0;i<6;i++)box(studio,i?zinc:vermilion,-.582,1.069,-1.231+i*.031,.067,.03,.027,iron)
 cyl(studio,0x4c8676,-.333,.945,-.863,.052,.265,.052)
 cyl(studio,zinc,-.333,1.094,-.863,.036,.047,.036)
 cyl(studio,0x9b5029,-.455,.213,1.12,.14,.349,.14)
 for(let i=0;i<15;i++)oval(studio,i%2?0x407a51:0x629358,-.455+.132*cos(4*i),.549+.037*(i%5),1.12+.187*sin(4*i),.043,.285,.073,'leaf',[sin(4*i),i,cos(4*i)])
 contact(studio,[[-.57,.029,-1.091,.59,.65],[-.44,.028,1.12,.317,.326],[.04,.03,-.018,.34,.482]])
 let dancer=figure(p,-12.01,FLOOR+6.429,-6.64,{shirt:0x9a3b39,pants:slate,skin:0xe1a780,hair:0x2d1d18,sleeveless:true,yaw:PI/2,hairStyle:'bun',scale:.93,seed:836})
 const beats=[[-.31,.05,.109,-.035],[-.31,.05,.357,.072],[-.028,-.029,.357,.072],[-.028,-.029,.109,-.035]]
 animate(q,t=>{
  let time=mod(t-157,19)+157,b=pivot(time),grab=2.2-1.52*sin(b)
  porter.head.rotation.set(-.39+.25*ss(159.15,159.62,time),.31+.11*cos(2.1*t),.04)
  porter.arm(-1,[-.319,1.54,.212],[-.197,grab-.012,.41],-.6)
  porter.arm(1,[.268,1.15,.17],[.142,1.17,.35])
  let u=mod(t-149.5,19)-9.13,travel=1.34*u
  a.position.z=.09+travel
  walker.walk(travel/.95);walker.arm(1,[.237,1.11,-.025],[.235,.816,.034])
  let glance=ss(159.17,159.75,time)-ss(160.07,160.47,time)
  walker.head.rotation.y+=glance*1.02;walker.head.rotation.x=glance*.08
  const phase=mod((t-157)*1.39,4),bar=floor(phase),f=phase-bar,l=ss(.09,.79,f)
  const A=beats[bar],B=beats[(bar+1)%4],v=phase*PI*.5
  let shift=.033-.137*cos(v),lift=sin(PI*l)
  dancer.root.position.z=-6.64-.93*shift
  dancer.root.position.y=FLOOR+6.429-.029*lift
  dancer.head.rotation.set(.128+.17*cos(v),.196*sin(v),.074*sin(v))
  for(let k of [-1,1]){
   let a=cos(v-.6*k),b=sin(v-.6*k)
   dancer.arm(k,[k*(.43+.057*b),1.38+.21*a,.131],[k*(.433+.224*b),1.386+.484*a,.238],.46*b)
   let I=k+1,ground=mix(A[I],B[I],l)-shift,stride=mix(A[I+1],B[I+1],l)
   let up=abs(A[I]-B[I])>.1?lift:0
   dancer.leg(k,[k*.068+ground*.47,.47,.098+up*.14],[ground,.105*up+.031*lift,stride],up*.28)
  }
 },196)
 for(let k of [-1,1])for(let j=0;j<7;j++){
  let crowd=group(p,k*r(6.82,7.69),curb,0),vel=r(.76,1.35)*sign(),z=k>0?-9-9*j:-12+j*4
  crowd.rotation.y=vel<0?PI:0
  person(crowd,0,0,0,r(.9,1.04),pick([slate,rice,0x985339,0x4c6969]),0xca936b,0,{walk:abs(vel)})
  animate(crowd,t=>crowd.position.z=mod(z+(t-159.5)*vel+130,205)-130)
 }
}
const kitchenZ=-2.38
function kitchen(s){
 const p=local(s,sideX,FLOOR,kitchenZ,118),kitchenWhite=0xdcd2ba,tile=0x78a69c,sink=0x829593
 box(p,slate,2.83,-.073,0,5.81,.151,3.82)
 box(p,0xd9c8a4,2.87,3.086,0,5.81,.106,3.85)
 box(p,0x766650,5.29,1.5,0,.12,3.1,3.86,'wood')
 for(let j=0;j<22;j++)for(let i=0;i<16;i++)box(p,(i+j)%2?0x614b40:0x6e574a,.121+.238*j,.014,(i-7.5)*.235,.231,.037,.227,'tile')
 for(let k of [-1,1]){
  // Grouted celadon and ivory tiles, interrupted at the passage to the stair landing.
  for(let j=0;j<23;j++)for(let i=0;i<13;i++){
   if(j>=16&&j<22&&i<10&&k>0)continue
   let glaze=i===6||i===9?0x407969:i<6?pick([tile,0x8ab4a7,0x92b2a6]):pick([0xe3d8c1,0xf2e2c6,0xd7d0b8])
   box(p,glaze,.116+j*.23,.118+i*.233,k*1.833,.226,.23,.091,'tile')
  }
  box(p,slate,.031,1.55,k*1.77,.14,3.11,.115,iron)
  box(p,0x627065,.036,.269,0,.13,.57,3.58)
 }
 // Open steel casements, rain on the lights, weighted roll-up bamboo blind.
 for(let h of [.52,2.56,2.97])box(p,0x466559,.038,h,0,.114,.071,3.51,iron)
 for(let j=-3;j<=3;j++){
  let z=j*.438
  box(p,jade,.041,2.778,z,.071,.41,.035)
  if(j!==0)box(p,0x99b4bf,.086,2.78,z-.18,.011,.36,.394,glass)
 }
 for(let z of [-1.37,.8]){
  box(p,jade,.049,1.55,z,.083,2.08,.053)
 }
 for(let k of [-1,1]){
  let q=group(p,-.031,1.54,k===-1?-1.34:.77)
  q.rotation.y=k<0?-1.09:1.32
  box(q,0x95a5a4,0,0,-k*.493,.021,1.98,.986,glass)
  for(let i of [0,1])box(q,jade,0,0,-k*.98*i,.059,2.02,.034)
  for(let i of [-1,1])box(q,jade,0,.992*i,-k*.493,.049,.04,1.014)
  for(let i=0;i<98;i++)oval(q,0xa0cfdb,.022,r(-.95,.95),r(-.972,-.027)*k,.004,r(.003,.019),.005,glass)
 }
 let blind=group(p,.198,2.86,-.23)
 for(let i=0;i<24;i++)box(blind,i%2?0xa77746:0x8f6036,0,-i*.029,0,.018,.026,2.94,'wood')
 for(let k of [-1,1])cyl(blind,0x2e251e,.024,-.341,k*1.17,.008,.732,.008)
 cyl(blind,0x794729,.012,-.704,0,.042,2.94,.042,'wood',[PI/2,0,0])
 cyl(p,0x9b7a44,.21,2.07,1.31,.006,1.51,.006)
 const pull=group(p,.21,1.28,1.31)
 oval(pull,vermilion,0,0,0,.027,.059,.029);tor(pull,brass,0,-.052,0,.031,.031,[0,PI/2,0],iron)
 animate(blind,t=>{
  let f=ss(0,.814,t-operatedAt[11]);f=operatedAt[11]<-900?0:operated[11]?f:1-f
  blind.scale.y=1-.921*f;pull.position.y=1.28-.28*f
 })
 // Hood with faceted duct, baffle filters, edge light and stained rim.
 box(p,slate,1.675,2.87,1.498,.815,.387,.421,iron)
 mesh(p,geo([.527,2.305,.688,1.293,2.74,.688,2.016,2.74,.688,2.74,2.305,.688],[0,1,2,0,2,3]),0x859393,iron)
 for(let j=0;j<11;j++)box(p,steel,1.675,2.694+.029*j,1.268,.85,.009,.049,iron)
 for(let k of [-1,1]){
  box(p,0x6b7c7f,1.654+k*.702,2.519,1.245,.837,.052,1.116,iron,[0,0,-k*.53])
  box(p,sink,1.63+k*1.086,2.193,1.245,.057,.234,1.181,iron)
 }
 box(p,0x7f908d,1.63,2.218,1.217,2.253,.245,1.038,iron)
 box(p,coal,1.63,2.065,1.221,2.11,.052,.952)
 for(let j=-12;j<=12;j++)box(p,0x6c7a78,1.63+j*.079,2.034,1.249,.04,.068,.754,iron,[0,0,-.31])
 box(p,0xffdf99,1.61,2.061,.76,1.837,.042,.039,lit)
 for(let i=0;i<3;i++)oval(p,i===0?0x47ee81:0x202825,2.48+i*.051,2.216,.693,.014,.014,.009,i===0?lit:'base')
 box(p,0x4f6768,1.691,.426,1.28,2.367,.801,.982,iron)
 box(p,0xa7b5ad,1.816,.853,1.296,3.53,.09,.981,iron)
 for(let j=0;j<7;j++){
  box(p,slate,.81+j*.317,.494,.765,.286,.496,.035)
  cyl(p,j%2===0?0x722d21:coal,.803+j*.317,.755,.712,.049,.053,.049,'base',[PI/2,0,0])
  box(p,rice,.804+j*.317,.776,.682,.009,.018,.009)
 }
 for(let i=0;i<3;i++){
  box(p,0x9f6338,3.251,.31+i*.23,1.304,.841,.217,.959,'wood')
  box(p,slate,3.251,.31+i*.23,.813,.38,.054,.051,iron)
 }
 // Pairs of hot water feeds, swivel tap, hanging strainers and ladles.
 for(let i=0;i<3;i++){
  let h=1.32+i*.135
  path(p,i===1?0x965337:steel,[[.21,h,1.671],[3.32,h,1.671],[3.398,h-.09,1.671],[3.398,.914,1.671]],.021,iron)
  for(let t of [.348,1.539,2.54])rod(p,zinc,[t,h,1.671],[t+.062,h,1.671],.037,iron)
 }
 path(p,zinc,[[2.12,.914,1.555],[2.12,1.315,1.555],[2.042,1.4,1.525],[1.795,1.4,1.31],[1.77,1.331,1.29]],.022,iron)
 rod(p,0x8b2e20,[2.12,1.218,1.557],[2.26,1.218,1.537],.022)
 for(let j=0;j<5;j++){
  let x=2.51+.227*j,h=1.558+r(-.16,.07)
  tor(p,brass,x,1.919,1.573,.03,.034,[0,0,0],iron)
  rod(p,0x8d633b,[x,h,1.573],[x,1.92,1.573],.017,'wood')
  egg(p,j%2===0?zinc:0xb88344,x,h-.029,1.565,.071,.09,.031,iron)
 }
 let pot=(x,y,z,a,h)=>{
  cyl(p,sink,x,y+h/2,z,a,h,a,iron)
  tor(p,zinc,x,y+h,z,a,a,[PI/2,0,0],iron)
  cyl(p,0x573216,x,y+h-.008,z,a*.93,.021,a*.93)
  for(let k of [-1,1])tor(p,slate,x+k*a,y+h*.66,z,.052,.044,[PI*.5,0,0])
 }
 pot(2.39,.902,1.219,.204,.172);pot(.687,.901,1.306,.185,.261)
 for(let j=0;j<8;j++){
  let x=2.871+j*.092,h=r(.152,.304),c=pick([0x582017,0x944920,0x3a301a])
  cyl(p,c,x,.901+h*.5,1.553,.041,h,.041)
  cyl(p,pick([rice,jade,vermilion]),x,.901+h*.46,1.553,.042,h*.41,.042)
  cyl(p,pick([red,coal,jade]),x,.908+h,1.553,.024,.072,.024)
 }
 // Butcher block with a worn edge and a row of green onions.
 cyl(p,0xb88046,3.19,.961,1.145,.322,.128,.322,'wood')
 for(let i=0;i<21;i++){
  let a=i*.006
  rod(p,0xe2e0b5,[3.05,.1+ .944+a*.16,1.02+a],[3.152,1.037+a*.23,1.049+a],.009)
  rod(p,0x628742,[3.152,1.037+a*.23,1.049+a],[3.39,1.061+a*.25,1.178+a],.008)
 }
 box(p,zinc,3.067,1.067,1.317,.174,.079,.011,iron,[.043,.41,0])
 rod(p,bark,[3.135,1.095,1.286],[3.27,1.095,1.233],.017,'wood')
 // Service bench at the window. Shared with the macro.
 box(p,0x86502d,.438,.444,-.843,.681,.87,1.796,'wood')
 box(p,0xc6b594,.447,.88,-.844,.799,.069,1.804,'marble')
 for(let i=0;i<5;i++){
  let x=.29+i*.123,h=.942
  cyl(p,0x344e51,x,h+.077,-1.561,.054,.188,.054,iron)
  for(let j=0;j<11;j++)rod(p,j%3?bark:0xa34a25,[x,1.006,-1.561],[x+r(-.049,.049),r(1.174,1.247),-1.56+r(-.04,.04)],.0035,'wood')
 }
 // A stool beside the landing door, shade and tube.
 cyl(p,vermilion,1.387,.521,-1.11,.206,.071,.206)
 for(let i=0;i<4;i++)rod(p,steel,[1.387+.181*cos(i*PI/2),.04,-1.11+.181*sin(i*PI/2)],[1.387+.108*cos(i*PI/2),.514,-1.11+.108*sin(i*PI/2)],.018,iron)
 box(p,0x5a7374,2.67,2.956,-.4,1.36,.11,.21,iron)
 box(p,rice,2.67,2.872,-.4,1.21,.055,.156,lit)
 dimsum(p)
 cook(p)
 fittings(p)
}
function cook(p){
 const g=figure(p,1.268,.037,.458,{skin:0xd19365,shirt:0xebe3d8,pants:0x202932,hair:0x211e1d,hairStyle:'crop',build:1.06,seed:81,grip:.81,yaw:.49})
 cyl(g.head,0xe2ddc6,0,.117,0,.122,.139,.127,cloth)
 tor(g.head,0xac3421,0,.084,0,.122,.13)
 oval(g.head,0xf1e8d0,0,.194,0,.123,.027,.13,cloth)
 for(let k of [-1,1]){
  rod(g.root,0x435454,[k*.146,1.299,.125],[k*.135,1.483,.022],.02,cloth)
  box(g.root,0x4b6061,k*.166,1.006,0,.052,.117,.256,cloth)
 }
 box(g.root,0x3b5050,0,1.023,.148,.361,.537,.033,cloth)
 box(g.root,0xb33921,0,.99,-.137,.353,.064,.031,cloth)
 box(g.root,0xefdfcb,.148,.863,-.146,.137,.351,.043,cloth,[.14,.16,.077])
 let x=1.557,z=1.174,pan=group(p,x,1.02,z)
 contact(g.root,[[0,.002,0,.347,.303]])
 cyl(p,coal,x,.895,z,.256,.118,.256,iron)
 tor(p,0x323538,x,.971,z,.221,.221,[PI/2,0,0],iron)
 grid(pan,40,13,(u,v)=>[.257*v*cos(TAU*u),.135*v*v,.257*v*sin(TAU*u)],0x1b2226,iron)
 tor(pan,slate,0,.135,0,.257,.257,[PI/2,0,0],iron)
 rod(pan,slate,[-.144,.131,-.193],[-.232,.153,-.285],.029)
 rod(pan,0x8d532a,[-.21,.153,-.273],[-.367,.185,-.41],.024,'wood')
 tor(pan,slate,0,.132,.281,.065,.051,[PI/2,0,0],iron)
 let fire=group(p,x,.962,z)
 for(let b of [0,1]){
  let flare=grid(fire,68,11,(u,v)=>{
    let a=u*TAU,w=(b?.173:.211)+.079*v+.015*sin(a*8.5+v*6)*v
    return [w*cos(a),v*.319,w*sin(a)]
  },0xd95318,mist)
  flare.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,depthWrite:false,transparent:true,
   vertexShader:`varying vec3 U;void main(){U=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 U;uniform float tm;uniform sampler2D seedTex;
    float n(vec2 v){return texture2D(seedTex,v/512.).r;}
    void main(){
     float a=atan(U.x,U.z);float v=U.y*3.135;
     vec2 p=vec2(4.87*a+.54*sin(16.*v+tm*11.),4.*v-tm*8.);
     float q=.61*n(p)+.27*n(1.83*p)+.12*n(3.98*p);
     float alpha=1.-smoothstep(q-.16,q+.31,v);
     vec3 c=mix(vec3(.109,.41,1.29),vec3(1.78,.52,.017),smoothstep(.038,.25,v+(q-.5)*.19));
     c=mix(c,vec3(2.2,.154,.001),smoothstep(.18,.73,v));
     gl_FragColor=vec4(c,(.53+.43*q)*alpha);
    }`})
  flare.renderOrder=3
 }
 let spoon=group(p)
 rod(spoon,steel,[0,0,0],[-.253,-.18,.286],.012,iron)
 rod(spoon,bark,[.06,.043,-.071],[-.07,-.047,.076],.017,'wood')
 oval(spoon,0xa5b3b0,-.271,-.196,.306,.056,.023,.054,iron)
 let toss=group(p)
 for(let i=0;i<96;i++){
  let a=r(0,TAU),v=r(.02,.132)
  oval(toss,pick([0xb05e23,0xe58e34,0xdfbc68,0x75932e,0xf1d482,0x4f6e24,0x93211a]),cos(a)*v,r(.015,.101),sin(a)*v,r(.004,.017),.008,r(.012,.033),'base',[r(-1,1),a,0])
 }
 let steam=group(p,x,1.191,z)
 // A thin turbulent plume drawn on crossing ribbons trails into the baffles.
 for(let k=0;k<3;k++){
  let puff=grid(steam,10,15,(u,v)=>[(u-.5)*.47-.07*v,.861*v,.01*v],rice,mist)
  puff.rotation.y=k*PI/3
  puff.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
   vertexShader:`varying vec2 U;
    void main(){U=vec2(position.x/.47+.5,-position.y/.86);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 U;uniform sampler2D seedTex;uniform float tm;
    float noiseTex(vec2 p){return texture2D(seedTex,p/512.).g;}
    void main(){vec2 p=U*vec2(3.,5.)+vec2(0.,tm*3.);
     float n=noiseTex(p)*.51+noiseTex(p*2.)*.31+noiseTex(p*5.)*.18;
     float alpha=smoothstep(0.,.25,-U.y)*(1.-smoothstep(.69,1.,-U.y));
     alpha*=smoothstep(.27,.74,n)*(1.-smoothstep(.05,.52,abs(U.x-.5+.086*sin(U.y*17.+tm*3.))));
     gl_FragColor=vec4(1.,.94,.75,alpha*.48);}`})
 }
 steam.renderOrder=4
 animate(g.root,t=>{
  let u=mod(t-159.99,2.18),f=ss(0,.208,u)-ss(.25,.54,u),back=ss(.36,.56,u)-ss(.58,.91,u)
  let w=ss(.31,.56,u)-ss(.66,1.38,u),a=cl((u-.12)/.503),v=4*a*(1-a)
  let reach=.071*cos(TAU*(u-1.33))*(1-f)
  g.head.rotation.set(.266-.13*f+.028*sin(t*4),-.216+.11*sin(t*2),.035)
  let h=1.02+.079*f+.032*back,zz=z-.11*f+.055*back
  pan.position.set(x,h,zz);pan.rotation.x=-.23*f+.136*back
  toss.position.set(x,h+.029+v*.303,zz+.092*sin(a*TAU))
  toss.rotation.set(.144+.27*v,v*.52,.18*f)
  fire.scale.y=.29+f*.53+.082*sin(t*27)
  steam.rotation.z=.13*sin(4.3*t);steam.scale.y=.91+v*.169
  let wrist=[.206+.037*cos(t*4),1.189+.138*f+reach,.491+reach]
  g.arm(-1,[-.281,1.124,.038-.076*f],[-.18,h+.13+pan.rotation.x*.41,zz-.943],.31)
  g.arm(1,[.291,1.09+.169*f,.168],wrist,-.4)
  spoon.position.set(1.268+wrist[0]*cos(.49)+wrist[2]*sin(.49),wrist[1]+.021,.458+wrist[2]*cos(.49)-wrist[0]*sin(.49))
  spoon.rotation.set(-.176*w,.413+.18*sin(5.3*t),-.36*f)
 },110)
}
// Hand-pleated har gow on a perforated paper liner. Reed binders alternate directions.
function dimsum(p){
 let q=local(p,.398,.915,-.874,26)
 const split=0xb57235,stem=0xe7ad57,dough=0xffe8c6
 function basket(x,z,h,lid=false){
  let g=group(q,x,h,z)
  for(let k=0;k<4;k++){
   let rad=.089+k*.00161
   grid(g,64,1,(u,v)=>[rad*cos(u*TAU),.047*v,rad*sin(u*TAU),new T.Color(k%2?0xc58746:0xc69251).multiplyScalar(.86+.21*noise(30*u,k))],stem,'wood')
  }
  for(let i=0;i<32;i++){
   let u=i/32*TAU
   for(let k of [0,.039]){
    let x=.096*cos(u),z=.096*sin(u)
    box(g,i%2?0xd7994c:0xe5a552,x,k+.004,z,.002,.007,.0189,'wood',[0,-u,.04])
   }
   if(i%5===0)for(let j=0;j<4;j++)box(g,0xdebc78,.0961*cos(u+.037*j),.022,.0961*sin(u+.037*j),.0015,.024,.00196,'wood',[0,-u,-.058])
  }
  for(let j=0;j<20;j++){
   let v=j*.00226
   for(let k of [0,.92,1.83,3.11,4.22,5.26]){
    let b=k+j*.041
    let pt=u=>[.094*cos(u),v+.002*noise(8*u,j),.094*sin(u)]
    for(let a=0;a<5;a++)rod(g,j%2?0xaf733d:0xe8a35b,pt(b+a*.063),pt(b+(a+1)*.063),.00021,'wood')
   }
  }
  for(let j=0;j<=16;j++){
   let a=(j-8)*.01,len=sqrt(.089**2-a*a)*2
   box(g,j%2?stem:split,a,.013,0,.0082,.002,len,'wood')
   if(lid)box(g,0xd29c55,0,.015,a,len,.002,.0078,'wood')
  }
  cyl(g,0xeae2ca,0,.016,0,.087,.002,.087)
  for(let i=-6;i<7;i++)for(let j=-6;j<7;j++)if(i*i+j*j<44)cyl(g,0x774e29,i*.012,.0175,j*.012,.00147,.00038,.00147)
  if(lid){
    for(let i=-9;i<=9;i++){
     let a=.0094*i,l=2*sqrt(.089**2-a*a)
     box(g,i%2?0xc58846:0xa86832,a,.046,0,.0084,.003,l,'wood')
     for(let j=-9;j<=9;j++)if(i*i+j*j<=84&&(i+j)%2===0)box(g,0xd4a461,a,.048,j*.0094,.0092,.002,.0082,'wood')
    }
    tor(g,bark,0,.05,0,.022,.018,[0,0,0])
   }
  return g
 }
 basket(0,0,0)
 basket(-.143,.17,0,true)
 contact(q,[[0,.00004,0,.114,.114],[-.143,.00004,.17,.11,.11],[.106,.00004,.141,.057,.057],
 [.002,.01724,-.048,.039,.026,.16],[.046,.01724,.002,.038,.022,-1.22],[-.006,.01724,.036,.039,.028,.17],[-.044,.01724,-.013,.036,.021,-1.22]])
 function shrimp(x,z,a){
  let g=group(q,x,.018,z);g.rotation.y=a
  let phase=rand()*TAU
  // Closed cross-sections give a soft translucent belly, narrow pinched top and
  // a fan of thirteen pleats whose folds taper back into the skin.
  function skin(u,v){
   let a=v*TAU,t=2*u-1,b=pow(max(0,1-t*t),.53),h=.5+.5*cos(a),f=sin(a)
   let seam=sin(26*PI*u+f*2.14+phase),crimp=(.5+.5*seam)*pow(h,3.17)
   let z=.011*(t*t-.47)+.021*b*f*(1-.48*h)+(.0019*f-.001)*crimp
   let y=.00084+b*(.033*h+.0019*crimp)+.0085*t*t+.00052*cos(a*5.2)
   let x=.032*t+.0018*sin(a)*h*b
   return [x,y,z]
  }
  grid(g,112,44,(u,v)=>{
    let [x,y,z]=skin(u,v),w=sin(v*TAU),b=sin(u*PI)
    let vein=.36*abs(w)*b+.134*sin(u*23+phase+v*17)*b
    let c=new T.Color(0xfff2d1).lerp(new T.Color(0xec8746),vein)
    c.multiplyScalar(1.21+.23*noise(u*18,v*10)+.16*sin(u*26*PI+w*2.14+phase)*ss(.009,.038,y))
    return [x,y,z,c]
  },dough,'wet')
  for(let i=0;i<26;i++){
   let [x,y,z]=skin(r(.14,.83),r(-.18,.22)),a=r(.00021,.00093)
   oval(g,0xf1f8f0,x,y+.00007,z,a,a*.71,a,glass)
  }
 }
 shrimp(.002,-.048,.16);shrimp(.046,.002,-1.22);shrimp(-.006,.036,.17);shrimp(-.044,-.013,-1.22)
 // Blue-and-white dipping dish with oil blooms, red chilli, spring onion rings and sesame.
 let plate=group(q,.106,.002,.141)
 cyl(plate,rice,0,.003,0,.035,.006,.035)
 grid(plate,64,12,(u,v)=>[cos(TAU*u)*.061*v,.026*v*v,sin(TAU*u)*.061*v],0xf0eee6)
 tor(plate,0x254582,0,.0257,0,.061,.061,[PI/2,0,0]);tor(plate,0x284a8e,0,.0224,0,.057,.057,[PI/2,0,0])
 grid(plate,72,4,(u,v)=>[.052*v*cos(u*TAU),.019-.0007*sin(v*PI),.052*v*sin(u*TAU)],0x712416,'wet')
 for(let i=0;i<11;i++){
  let j=i*.0018
  rod(plate,0xffd983,[-.018+j,.021,-.043+j*.69],[-.029+.003*i,.0215,-.019+j*.39],.00067)
 }
 for(let i=0;i<44;i++){
  let a=r(0,TAU),v=r(.006,.044),w=r(.0014,.0041)
  oval(plate,pick([0xf4b442,0xc03116,0xe35424]),v*sin(a),.0192,v*cos(a),w,.0005,w,'wet')
  if(i%4===0)tor(plate,0x829b3b,v*cos(a),.0201,v*sin(a),.0038,.0039,[PI/2,.39,.17])
  else oval(plate,0xffdeb0,v*cos(a),.0199,v*sin(a),.00065,.00049,.00181,'base',[0,a,.219])
 }
 for(let k=0;k<2;k++)rod(q,0x873b23,[.143, .007,-.123+k*.017],[-.091,.007,-.151+k*.017],.0042,'wood')
}
function tramDetails(g,l,w,body,c){
 for(let k of [-1,1]){
  for(let z of [-3,-1.7,-.53,.54,1.74,3]){
   cyl(g,brass,k*.476,1.646,z,.018,1.49,.018,iron)
   cyl(g,brass,k*.476,3.448,z,.018,1.41,.018,iron)
   tor(g,rice,k*.476,1.99,z,.059,.074,[0,0,0])
  }
  for(let j=0;j<6;j++)box(g,body,k*(w+.009),.598+.044*j,0,.019,.013,4.88)
  for(let j=-4;j<=4;j++)box(g,0x9a2519,k*(w+.012),2.594,j*.686,.036,.184,.013)
  for(let x of [-.79,.79]){
   cyl(g,body,x,2.596,k*l,.038,.174,.038)
   oval(g,0xa04232,x,.753,k*(l+.062),.084,.084,.023)
   oval(g,0xfba54a,x,.753,k*(l+.092),.061,.061,.016,lit)
  }
  for(let j of [.634,1.091,2.26,2.771,3.99])box(g,body,0,j,k*(l+.044),1.94,.033,.051)
  for(let x of [-.3,.36])rod(g,slate,[x,1.181,k*(l+.067)],[x+.19,1.88,k*(l+.066)],.018)
  for(let j=0;j<10;j++)box(g,j%2?0xc39f6c:0x653f27,0,3.889+j*.004,k*(l+.067),1.53,.004,.042)
  rod(g,brass,[-.792,2.611,k*(l+.032)],[.792,2.611,k*(l+.032)],.024,iron)
  box(g,0x273334,0,2.634,k*(l+.054),.706,.202,.044)
  for(let i=-2;i<=2;i++)oval(g,0xffd882,i*.089,2.638,k*(l+.085),.026,.031,.018,lit)
  for(let i=0;i<4;i++)box(g,0xbfa889,k*.715,4.371,-2.62+i*1.481,.229,.081,1.25,iron)
 }
}
function approach(p){
 // Tram depot and gently descending village lane to the inland edge of the public lift.
 let q=local(p,0,0,3410,1120)
 let pt=(z,dx)=>{let x=23*ss(-134,113,z)+dx;return [x,height(x,z+3410),z]}
 grid(q,1,96,(u,v)=>{let [x,y,z]=pt(v*313-141,(u-.5)*14.3);return [x,y+.073,z]},0x4e5654,'asphalt')
 for(let s of [-1,1]){
  for(let j=0;j<29;j++){
   let [x,y,z]=pt(-131+j*10.64,5.44*s)
   for(let b of [0,.16])box(q,0xdfba57,x+s*b,y+.114,z,.083,.022,10.72,'base',[0,.174*ss(-136,-43,z)*ss(123,31,z),0])
   if(j%2===0&&j>4){
    cyl(q,slate,x,y+2.28,z,.074,4.54,.074)
    oval(q,0xffcd89,x,y+4.48,z,.231,.327,.231,lit)
   }
   if(j%4===1)person(q,x,y+.085,z,.94,undefined,undefined,s*PI/2)
  }
  for(let j=0;j<17;j++){
   let [x,y,z]=pt(-102+j*15.5,21*s),h=r(5,18)
   if(j===0)continue
   if(j%5===1){
    for(let i=0;i<6;i++){
     cyl(q,bark,x+(i%2-.5)*5,y+2.1,z+(floor(i/2)-1)*4,.21,4.23,.21)
     rock(q,0x37633e,x+(i%2-.5)*5,y+4.8,z+(floor(i/2)-1)*4,3.61,3.05,3.06,'leaf')
    }
    continue
   }
   box(q,pick(wall),x,y+h/2-.55,z,19,h+1.1,13,town)
   box(q,0x5d746a,x,y+h,z,19.85,.55,13.51)
   box(q,0x536762,x-s*9.56,y+1.88,z,.75,3.62,12.81)
   for(let i=-6;i<=6;i++)box(q,i%2?rice:vermilion,x-11.1*s,y+3.215,z+i*.966,2.804,.082,.96,cloth,[0,0,.24*s])
   for(let i=-4;i<=4;i++)box(q,pick(wall),x-9.9*s,y+.56,z+i*1.224,1.39,1.173,1.12,'wood')
  }
 }
 for(let z of [-142,-111]){
  box(q,0x2c453e,0,10.735,z,26,.64,16)
  for(let k of [-1,1]){
   box(q,0x9e917f,k*11.28,7.12,z,2.6,7.47,16,town)
   for(let j=0;j<6;j++)box(q,slate,k*9.487,7.32,z-7+j*2.6,.237,7.64,.247)
  }
 }
}
function crossStreets(p){
 let q=local(p,0,datum,2895,1620)
 for(let k of [-1,1]){
  let x=52.7*k
  box(q,0x41474b,x,.037,8,11.13,.065,646,'asphalt')
  for(let b of [-1,1])box(q,0xe4b73e,x+b*5,.08,8,.171,.063,620)
  for(let i=0;i<53;i++){
   let z=12.11*i-304
   box(q,0xd9d6be,x,.09,z,.16,.048,6.24)
   let g=x+4.83*k
   cyl(q,zinc,g,3.517,z,.094,7.04,.094)
   box(q,rice,g-k,7,z,2.16,.137,.36,lit)
   if(i%4!==1){
    let h=r(7,31),u=35.97*k
    box(q,pick(wall),u,h*.5,z,18.43,h,11.7,town)
    box(q,slate,u,h+.14,z,18.71,.53,11.94)
    for(let j=0;j<4;j++)box(q,j===1?zinc:slate,u+r(-6,6),h+1.01,z+r(-3,3),r(1,3),1.55,r(1,2.6))
    for(let j=2;j<h;j+=3.61)box(q,0xbab29e,u+k*9.05,j,z,1.66,.184,11.7)
    box(q,pick([0x226c6e,0xc93d28,0xd1782b]),u+k*10.07,3.75,z,2.32,.248,11.65,'cloth',[0,0,-.22*k])
   }else{
    for(let m=0;m<6;m++){
     let a=r(29,46)*k,b=z+r(-4,4)+(i===21?8:0)
     cyl(q,bark,a,2.8,b,.19,6,.19)
     rock(q,pick([0x355f39,0x4a6a3c]),a,6.7,b,3.22,3,3.47,'leaf')
    }
   }
   if(i%5!==1){
    let a=x+2.17*sign()
    box(q,pick([red,slate,steel,rice,0x1f4c59]),a,.631,z,1.94,1.18,4.53)
    box(q,0x364451,a,1.202,z,1.76,.66,2.7)
    box(q,zinc,a,1.55,z,1.77,.076,2.74)
   }
  }
 }
 for(let j=0;j<135;j++){
  let x=r(-608,638),z=quay(x)+r(24,41)
  if(abs(x)<56)continue
  rock(p,pick([0x2c523e,0x365b3c,0x61813d]),x,9.24,z,r(3.2,5.7),r(3.1,6.27),r(3.1,5.47),'leaf')
  cyl(p,bark,x,6.51,z,.42,7,.42)
 }
 // Low swept roof on the old ferry terminal. Preserve an open termination to the tram vista.
 for(let k of [-1,1]){
  box(p,0x6c837d,k*29,7.9,2618,19.8,9.1,32,town)
  box(p,0x90725c,k*29,12.36,2618,21,.78,33)
 }
}
function fittings(p){
 // Drops gather on the cold copper feed before a single larger drop breaks away.
 for(let j=0;j<13;j++){
  let x=.798+.182*j,y=1.319+j%3*.135
  for(let i=0;i<5;i++)oval(p,0xcadad7,x+.027*i,y-.021,1.659,.003,.0031+.001*i,.0032,glass)
  let bead=group(p,x,y-.024,1.662)
  oval(bead,0xe6f2e0,0,0,0,.006,.011,.006,glass)
  oval(bead,white,.003,.001,-.004,.001,.003,.001,lit)
  animate(bead,t=>{
   let a=mod(t+j*.483,3.91),b=ss(.21,2.94,a)
   bead.position.x=x+.104*b;bead.position.y=y-.017-b*.012-4.905*max(0,a-2.94)**2
   bead.scale.setScalar(.071+b);bead.visible=bead.position.y>.916
  },22)
 }
 // Blue border prescription of the ordinary restaurant plates, and an order rail.
 for(let j=0;j<5;j++){
  let y=.927+j*.022
  cyl(p,0xdce4df,.435,y,-.318,.122,.016,.122)
  tor(p,0x12538b,.435,y+.009,-.318,.117,.117)
 }
 for(let k=0;k<2;k++)rod(p,bark,[.342,1.045,-.403+k*.021],[.529,1.049,-.246+k*.021],.0041,'wood')
 rod(p,brass,[.79,1.879,1.742],[2.129,1.879,1.742],.012,iron)
 for(let i=0;i<6;i++){
  let a=i*.097+.887
  box(p,i%3===0?0xe3a87f:rice,a,1.786,1.728,.082,.174,.004,'base',[.058,0,.064*sin(i)])
  box(p,jade,a,1.865,1.712,.022,.025,.011)
 }

 for(let b of [-1,1]){
  let x=2.13+.172*b
  cyl(p,zinc,x,.937,.972,.069,.071,.069,iron)
  cyl(p,b===1?0x8b2a1e:0x336126,x,.978,.972,.065,.016,.065)
  for(let j=0;j<36;j++){
   let a=j*2.39,v=.051*sqrt(j/36)
   oval(p,b===1?0xa8411e:0x648241,x+sin(a)*v,.987,.972+cos(a)*v,.0062,.004,.008)
  }
 }
}
function contact(p,spots){
 const v=[],st=[],indices=[]
 for(let [x,y,z,w,d,angle=0] of spots){
  let b=v.length/3
  for(let k of [-1,1])for(let i of [-1,1]){
   v.push(x+i*w*cos(angle)+k*d*sin(angle),y,z+k*d*cos(angle)-i*w*sin(angle))
   st.push(i,k)
  }
  indices.push(b,b+2,b+1,b+1,b+2,b+3)
 }
 let g=geo(v,indices);g.setAttribute('uv',new T.Float32BufferAttribute(st,2))
 let sh=mesh(p,g,0x221818,mist);sh.renderOrder=6
 sh.material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:`
  varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,fragmentShader:`varying vec2 U;void main(){float a=dot(U,U);gl_FragColor=vec4(.018,.009,.003,.56*(1.-smoothstep(.15,.97,a)));}`})
}
function turnout(p){
 // Crossover between running lines. The ceramic frogs sit on the two through wires.
 for(let z of [-15,-158.4]){
  for(let offset of [-.5335,.5335,0]){
   let pts=Array.from({length:37},(_,j)=>[mix(1.48,-1.48,ss(0,36,j))+offset,offset?.079:5.965,z+j*.55-10.1])
   if(offset){
    path(p,0x212226,pts,.069)
    path(p,0x8f9b99,pts.map(([x,y,v])=>[x,y+.026,v]),.037,iron)
   }else path(p,slate,pts,.021,iron)
  }
  for(let k of [-1,1]){
   box(p,0x6c746e,1.48*k,6.012,z-9.91*k,.252,.09,.541,iron)
   for(let n=-1;n<=1;n++)cyl(p,0xd0c5ab,1.48*k,6.22+n*.048,z-9.91*k,.066,.032,.066)
  }
 }
 // Open arcade between the market and the two parallel service streets.
 const z=-158.4
 for(let k of [-1,1]){
  box(p,0x494e51,k*29.58,.127,z,47,.194,8.38,'asphalt')
  for(let j=0;j<6;j++)box(p,0xcdc5a6,k*(10+j*7),.231,z,2.9,.012,.098)
  for(let s of [-1,1]){
   box(p,0xc99d34,k*29.58,.23,z+s*3.82,47,.012,.091)
   box(p,0x958f7d,k*16.82,3.36,z+s*4.249,13,6.08,.29,'tile')
   for(let j=0;j<6;j++)box(p,j%2===1?slate:rice,k*(11+j*2.24),5.82,z+s*4.02,.69,.17,.23,j%2===1?'base':lit)
  }
  box(p,0x938576,k*16.81,8.23,z,13.88,3.77,8.78,town)
 }
}
// END BUILD
register(11,{
 height,color,seaColor:0x1b7580,
 build(p){
  highlands(p);skyline(p);approach(p);crossStreets(p)
  harbour(p)
  let street=group(p,0,datum,M)
  district(street)
  kitchen(street)
 },
 views:{
  match:[[-31,354,3254],[24,179,2661],42.25,161.9],
  peak:[[-161,426,3283],[-11,175,2700],44,161.35],
  victoria:[[-12,345,3234],[17,185,2657],41,161.35],
  back:[[8,13,2107],[21,139,2712],48,161],
  street:[[5.42,5.3,3008.61],[1.29,7.47,2991],58,159.62],
  action:[[6.23,5.12,3005.03],[7.53,5.20,3000],47,159.65],
  inside:[[13.311,10.188,2996.53],[11.187,9.343,2998.12],62,160.24],
  macro:[[10.872,9.171,2996.625],[10.694,8.993,2996.77],43,160.6],
  wok:[[13.186,9.972,2997.45],[11.799,9.31,2998.538],54,160.3],
  dancer:[[-9.41,15.58,2993.51],[-12.09,15.33,2993.35],46,159.81],
  clock:[[-42,16.2,tsim(-25)+40],[-25,27.64,tsim(-25)-29],44,161.06],
  wheelhouse:[[28.419,5.727,2378.446],[2.233,5.527,2374.061],54,161],
  ferry:[[37,8.3,2419],[40,3.5,2379],38,161]
 },
 keys:[
  [.95,[30,221,3282],[0,89,2893],54],[1.39,[5,82,3102],[2,18,2995],61],
  [1.83,[5.14,25,3026],[2,7,2994],61],[2.19,[5.46,8.1,3012.5],[2.5,6,2995],61],
  [2.71,[5.94,5.78,3007],[5.07,5.59,2999],54],[3.19,[6.07,5.44,3005],[7,5.39,2999.7],48],
  [3.77,[6.27,5.08,3004.5],[7.7,5.19,3000],48],[4.2,[6.45,5.59,3004.76],[7.57,5.04,3000],50],
  [4.63,[5.74,10.04,3006],[3.4,5.52,2999],55],[5.06,[3.23,82,2969],[1,5,2895],60],
  [5.39,[3,129,2740],[17,38,2452],51],[5.79,[17,51,2464],[27,5,2377],41],[6.04,[29,31,2437],[36,4,2378],38],[6.33,[1,152,2642],[36,12,2345],46],[6.65,[-84,388,3277],[62,103,2390],48]
 ],
 interact:'Raise the bamboo blind'
})
})();
