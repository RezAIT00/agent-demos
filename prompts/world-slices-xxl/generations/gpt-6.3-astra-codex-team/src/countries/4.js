;(()=>{
// A folded traverse of the Inner Gorge. The longitudinal coordinate s is the
// radial distance, not Z, so each cross-section ends exactly at the slice.
const hyp=Math.hypot, sq=x=>x*x, bell=(v,d)=>exp(-sq(v/d)),
 n2=(x,y)=>noise(x,y)-.5, zz=(x,s)=>sqrt(max(.01,s*s-x*x)),
 darker=(c,f)=>new T.Color(c).multiplyScalar(f),
 pt=(x,y,s)=>[x,y,zz(x,s)], mlt=(p,d)=>p.map(x=>x*d),
 plus=(a,b)=>a.map((x,i)=>x+b[i]), blend=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k)),
 clay=0xa76441, patina=0x382c32, coal=0x201f24, cork=0xc89c65, rope=0xbeb18e,
 packColors=[0x514540,0x355f68,0xc94a23,0x334969,0xf2af38,0x5d6939],
 shirts=[0xd3562b,0xf0d684,0x668f9a,0x536433,0xdac9b4,0x914244,0x388491],
 skins=[0x915635,0xd48d63,0xaf6642,0x7b4734,0xdf9875,0xbd704a]
function range(t,a,k=0){
 let i=0,j=a.length-1
 while(i+1<j){let n=(i+j)>>1;if(t>=a[n][k])i=n;else j=n}
 return i
}
function sample(t,a,k=0,l=1){
 let i=range(t,a,k),x=a[i],z=a[i+1]
 return mix(x[l],z[l],cl((t-x[k])/(z[k]-x[k])))
}
// The two steep narrows are separated by a pool with a reattachment bar.
const bends=[[500,0],[807,-63],[1160,103],[1530,-185],[1680,-168],[2035,165],[2220,130],[2570,-170],[2700,-182],[2820,-132],[2940,-40],[3040,-2],[3120,1],[3245,0],[3340,2],[3450,-12],[3600,0]]
function river(s){
 const i=range(s,bends),a=bends[i],b=bends[i+1],w=b[0]-a[0],t=cl((s-a[0])/w),
 g=i=>{let x=bends[max(0,i-1)],z=bends[min(bends.length-1,i+1)];return (z[1]-x[1])/(z[0]-x[0])}
 return mix(a[1],b[1],t*t*(3-2*t))+w*t*(1-t)*(g(i)*(1-t)-g(i+1)*t)
}
const rap=3219, rapid=(x,s)=>ss(38,12,abs(s-rap))*ss(39,6,abs(x)),
 beach=(s,k)=>k>0?bell(s-2926,64):0,
 half=(s,k)=>51+7.8*sin(s*.013+.2*k)+8*n2(s*.017,24+k)+4.7*n2(s*.061,5*k)+1.6*n2(s*.24,k)-11*bell(s-rap,27)-6*bell(s-2800,32)-18*beach(s,k)-14*ss(3480,3600,s),
 bank=(s,k)=>river(s)+k*half(s,k),
 // Horizontal recession from toe as a function of stratigraphic height.
 beds=[[0,0],[3,14],[8,23],[12,26],[15,30],[19,32],[24,32.1],[25,34],[29,34.8],[35,35],[38,37],[46,38.5],[47,42],[52,45],[59,45.5],[61,48],[72,51],[73,58],[75,60],[79,63],[79.7,71],[86,83],[89,97],[94,100],[96,106],[101,117],[103,130],[105,138],[113,141],[116,153],[119,168],[121,172],[130,175],[131,178],[143,180],[151,180.5],[159,181.6],[160,187],[170,189],[182,191],[183,194],[188,194.6],[194,197],[198,207],[201,216],[210,229],[215,245],[223,246],[227,255],[230,265],[240,266],[241,272],[245,273.8],[251,289],[254,299],[265,300],[271,310],[276,327],[283,339],[286,350],[290,354],[300,378],[305,382],[306,388],[319,389],[328,392],[331,400],[337,413],[341,415],[348,415.5],[350,424],[354,426],[355,441],[356,458],[357,490],[358,559]],
 twist=(x,s)=>x*.014+(s-3080)*.033+6*sin(s*.0061+x*.0046)+2.2*sin(x*.0102-s*.015),
 // Descend the same rock from the rim to the north abutment without gaps.
 turns=[[3063,12],[3238,37],[3020,66],[3312,104],[2977,143],[3160,170],[2998,196],[3290,231],[3061,263],[3340,302],[3129,330],[3312,355]],
 bridgeEnd=(k)=>k===1?3063:3137,
 crossings=(s,k)=>bell(s-bridgeEnd(k),19),
 apron=(s,k)=>30*beach(s,k)+9*bell(s-2796,28)+11*bell(s-3375,49)+7*n2(s*.031,41+k),
 norm=(x,h,s)=>h+ss(0,88,h)*twist(x,s)
function section(s,k){
 const f=ss(2900,2822,s)+ss(3335,3420,s), b=bank(s,k),
   rough=n2(s*.009,17+k)*.52+.24*n2(s*.022,8*k)+n2(s*.052,0)*.083,
   z1=sin(s*.0074+2*k)*.19+rough, ap=apron(s,k), a0=crossings(s,k),
   pad=ss(2960,3020,s)*ss(3350,3300,s), x0=mix(b+ k*(26+ap),k*78,a0),
   str=ss(2890,2970,s)*ss(3430,3350,s)*(k>0?1:0), w=half(s,k), cen=river(s)
 function side(h){
  let d=sample(h,beds),ht=ss(3,94,h),high=ss(64,286,h),q=ss(6,22,h),
    e=6*n2(s*.054+k,h*.013)+2*n2(s*.169,h*.028+k)+.69*n2(s*.61,h*.19),
    q1=(3+ht*16)*n2(s*.012+k,h*.0035)+(2+ht*9)*n2(s*.035+k,h*.006)+1.2*n2(s*.22,h*.12),
    sx=k>0?1-str*.84:1, f0=(1+z1*.55+high*.21+high*z1*sx),
    // Hanging canyons widen upward, with older cliff bands exposed between.
    wing=0
  if(k<0){
   wing=146*bell(s-2960+28*sin(h*.016),34+h*.26)*ss(22,168,h)+252*bell(s-2530,32+h*.38)*ss(4,142,h)+186*bell(s-1830,46+h*.32)*ss(39,222,h)+89*bell(s-3450,29+h*.2)*ss(25,203,h)
  }else{
   wing=132*bell(s-2801+20*sin(h*.025),26+h*.25)*ss(7,123,h)+278*bell(s-2522,37+h*.41)*ss(42,230,h)+231*bell(s-2104,60+h*.29)*ss(12,241,h)+187*bell(s-3453,33+h*.18)*ss(36,262,h)
  }
  let x=b+k*(d+ap*ss(0,4,h)+q*(e+q1*sx)+(d-26)*(f0-1)*q+wing*(1-str)+h*.015*sin(s*.07+h*.004))+str*.155*max(0,h-12)
  // Short, blunt spurs between incised drainages. The top lip of each
  // escarpment projects just past the deeply weathered joint below it.
  let shoulder=k>0?(ss(2240,2380,s)*ss(2915,2790,s)*(.92+.11*sin(.034*s-.12))):ss(2620,2770,s)*ss(3140,3000,s)*.68
  let throat=n2(s*.019,h*.004+k)*.49+n2(s*.045,9+k)*.30+.19*n2(s*.132,3-k)
  let rib=1.8*abs(throat)-.26
  let push=max(.14,.34+rib*.51)+.08*sin(.005*s+.8)
  x=mix(x,b+k*(31+(d-29)*push+wing*.15+e*2+9*throat),cl(shoulder)*ss(32,98,h))
  let flutes=ss(6,38,h)*(6.1*n2(s*.183,h*.0151)+2.9*n2(s*.49,h*.053)+1.62*n2(s*.87,h*.17)+10*throat)
  x+=k*(1-.61*str)*(flutes+(rib*18+18*n2(s*.026+h*.0006,h*.00043))*ss(13,133,h))
  x+=k*ss(5,19,h)*(.83*sin(h*1.3)+.57*noise(s*.5,h)*sin(h*2.8))*(1-.83*str)
  x+=a0*ss(3,11,h)*ss(33,12,h)*(78*k-b-k*(26+ap))
  if(k<0)x-=8.7*ss(5.1,2.41,abs(s-3138))*ss(11,12,h)*ss(19,15.7,h)
  return x
 }
 return {s,k,side,b,w,f,pad,x0,cen}
}
function roughTrail(s,i){
 let a=turns[i],b=turns[i+1],u=cl((s-a[0])/(b[0]-a[0])),
   h=mix(a[1],b[1],u),c=section(s,1),x=c.side(h)
 return [x,norm(x,h,s)+.14,zz(x,s),h]
}
const trailCache=[]
function trailAt(s,i){
 let b=turns[i+1],a=turns[i],t=cl((s-a[0])/(b[0]-a[0])),key=trailCache[i]
 if(!key){
  let n=Math.ceil(abs(a[0]-b[0])/3)
  key=trailCache[i]=Array.from({length:n+1},(_,j)=>{
   let r=mix(a[0],b[0],j/n),sum=0
   for(let u=-7;u<=7;u++)sum+=roughTrail(r+u,i)[0]*(8-abs(u))/64
   let start=i?ss(46,2,abs(r-a[0]))*ss(0,5,abs(r-a[0])):0,end=i===10?0:ss(46,2,abs(r-b[0]))*ss(0,5,abs(r-b[0]))
   return sum+3.38*(start-end)-(i===0?5.82*bell(r-3185,23)*ss(3214,3199,r):0)
  })
 }
 let n=key.length-1,l=min(n-1,floor(t*n)),x=mix(key[l],key[l+1],t*n-l),h=mix(a[1],b[1],t)
 return [x,mix(norm(x,h,s),baseY,ss(345,355,h)*rimPad(x,zz(x,s)))+.14,zz(x,s),h]
}
function shelves(s){
 let a=[]
 for(let i=0;i<turns.length-1;i++){
  let l=turns[i][0],r=turns[i+1][0]
  if(s<min(l,r)-4||s>max(l,r)+4)continue
  let p=trailAt(s,i)
  if(!a.length||p[3]-a.at(-1)[3]>.2)a.push(p)
 }
 return a
}
// Erosion channels feed the first, second and fourth hanging canyons.
// Outside the main escarpment they split and headcut into the high benches.
function backcountry(x,s,k,h){
 let X=x*k,s2=s+22*n2(x*.017,s*.019)+6*n2(x*.082,s*.088),
 v=1e4
 function wash(z0,x0,l,dr,br,ph){
  let u=(X-x0)/l
  if(u<-.5||u>1.45)return
  let rz=z0+dr*u+br*sin(6*u+ph),d=abs(s2-rz)
  d=min(d,abs(s2-rz-220*(u-.41))+max(0,.41-u)*450+45,abs(s2-rz+147*(u-.66))+max(0,.66-u)*490+57)
  v=min(v,92+u*275+d*1.32+max(0,-u)*1190)
 }
 if(k<0){wash(2500,250,600,153,40,2);wash(1860,240,475,-262,29,.3);wash(2960,130,956,266,40,0);wash(3450,190,790,-91,33,0)}
 else {wash(2510,57,774,-224,41,2);wash(2800,113,905,25,49,0);wash(2130,256,506,-197,32,1);wash(3450,242,666,-79,27,1)}
 return mix(h,min(h,sample(v,beds,1,0)),ss(129,265,h)*ss(2980,2850,s+(k<0?-840:0))+ss(3390,3450,s)*(k>0?1:0))
}
const baseY=365,towerX=723,towerZ=3050,
 rimPad=(x,z)=>ss(52,4,Math.max(0,699-x,x-985,2870-z,z-3210)),
 tier=(x,s,h)=>mix(h,baseY,rimPad(x,zz(x,s))),
 bankSand=(x,s,k)=>ss(87,38,abs(s-2926))*(k>0?1:0)*ss(65,46,x-bank(s,k)),
 campS=2926, campX=bank(campS,1)+22, campZ=zz(campX,campS),
 campArea=(x,s)=>ss(1.2,.87,hyp((x-campX)/11,(s-campS)/17)),
 under=(x,s,k,off)=>-min(16,(-off)*.49+3*ss(-2,-20,off))*(1-.83*rapid(x,s))*(1+.39*n2(x*.047,s*.071)+.19*n2(x*.23,s*.17))
function terrainPoint(c,h,sh=[]){
 let {s,k,b,cen}=c
 if(h<0){
  let x=mix(b,cen,-h/15)
  return [x,under(x,s,k,k*(x-b)),zz(x,s),0]
 }
 let x=c.side(h),y=norm(x,h,s),grain=n2(s*.18,h*.24)*.41+n2(s*.04,h*.051)*1.8+n2(s*.78,h*.88)*.10,
    rawY=y+ss(0,20,h)*grain,flat=0
 if(h<15){
  let m=bankSand(x,s,k)
  rawY=mix(h+ss(0,7,h)*grain,1.44*ss(0,3,h)+.055*h+grain*.17,m)
  rawY=mix(rawY,1.53,campArea(x,s))
  rawY=mix(rawY,h,crossings(s,k)*ss(3,12,h))
 }
 if(h>=126)rawY=norm(x,backcountry(x,s,k,h),s)+grain
 rawY+=ss(7,36,h)*(n2(s*.58,h*.37)*1.68+2.74*n2(s*.052,h*.127))
 if(h>=345)rawY+=ss(345,358,h)*(10*n2(x*.012,s*.009)+32*n2(x*.004,s*.003))
 for(let t of sh){
  let dh=h-t[3],ad=abs(dh)
  if(ad>21)continue
  let f=ss(21,6,ad),limit=2.04*min(ad/.12,1),D=(x-t[0])*Math.sign(dh)
  if(D<limit)x+=Math.sign(dh)*(limit-D)*f
  if(dh<0&&ad<2.32)x=mix(x,t[0]-1.27-.28*ad,ss(2.32,.15,ad))
  let yy=t[1]-.231
  rawY=mix(rawY,yy+dh,ss(7,1.15,ad))
 }
 let z=zz(x,s),d=tier(x,s,rawY)
 return [x,d,z,bankSand(x,s,k)*ss(19+3*grain,6,rawY)]
}

// Cross-sections are sampled more densely on the floor, skyline breaks and
// trail. Keep the exact rows for placing roots, footfalls and live walking.
const survey=[],cache=[[],[]],levels=[]
for(let s=500;s<3600;){survey.push(s);s+=s<2200?11:s<2760?4:s<3370?1.25:4}
survey.push(3600)
for(let i=-15;i<0;i+=1.5)levels.push(i)
for(let i=0;i<beds.length-1;i++){
 let [h,d]=beds[i],[h1,d1]=beds[i+1],n=Math.ceil(max((h1-h)/(h<84?2.9:5),(d1-d)/(h<84?4:11)))
 for(let j=0;j<n;j++)levels.push(mix(h,h1,j/n))
}
levels.push(358)
function line(j,k){
 let data=cache[k>0?1:0]
 if(data[j])return data[j]
 let s=survey[j],c=section(s,k),edge=sin(A)*s,sh=k<0?[]:shelves(s),v=[],bound=false
 let heights=levels
 if(k>0){
  let h2=[]
  for(let i=0;i<turns.length-1;i++){let h=trailAt(s,i)[3];h2.push(h-.15,h+.15)}
  heights=levels.concat(h2).sort((a,b)=>a-b)
 }
 for(let h of heights){
  let a=terrainPoint(c,h,sh)
  if(k*a[0]>=edge){
   let u=v.at(-1),f=cl((edge*k-u[0])/(a[0]-u[0]))
   a=[edge*k,mix(u[1],a[1],f),s*cos(A),0];bound=true
  }
  v.push(a)
  if(bound)break
 }
 if(!bound){
  let a=v.at(-1)
  for(let i=1;i<=36;i++){
   let x=mix(a[0],edge*k,i/36),z=zz(x,s),h=backcountry(x,s,k,358)
   let y=norm(x,h,s)+10*n2(x*.012,s*.009)+32*n2(x*.004,s*.003)+2.2*n2(x*.071,s*.06)
   v.push([x,tier(x,s,y),z,0])
  }
 }
 for(let i=v.length-1;i<heights.length+35;i++)v.push(v.at(-1))
 return data[j]=v
}
function bracket(s){
 let i=0,j=survey.length-1
 while(i+1<j){let n=(i+j)>>1;if(s>=survey[n])i=n;else j=n}
 return i
}
function height(x,z){
 let s=hyp(x,z),j=bracket(s),k=x>=river(s)?1:-1,L=line(j,k),R=line(j+1,k),t=cl((s-survey[j])/(survey[j+1]-survey[j])),
 i=0,m=L.length-1
 while(i+1<m){let n=(i+m)>>1;if((x-mix(L[n][0],R[n][0],t))*k>0)i=n;else m=n}
 let a=L[i],b=R[i],c=L[m],d=R[m],u=mix(a[0],b[0],t),v=mix(c[0],d[0],t),
   w=cl((x-u)/(v-u||1)),h=mix(mix(a[1],b[1],t),mix(c[1],d[1],t),w)
 if(k>0&&s>=2973&&s<=3344&&x>56&&x<800){
  // Both treads can overlap at a hairpin. Pick the nearest centreline
  // for walking, even where the mesh combines them into one cut.
  let nearest=1.51
  for(let t=0;t+1<turns.length;t++){
   let a=turns[t][0],b=turns[t+1][0]
   if(s<min(a,b)-4||s>max(a,b)+4)continue
   let e=trailAt(s,t),d=abs(x-e[0])
   if(d<nearest){nearest=d;h=e[1]}
  }
 }
 return h
}
// Reconstruct folded bedding in object space. Jointing and little cross beds
// have separate scales in the metamorphic basement, sandstone and limestone.
const waveBlocks=[],creekBoat={value:new T.Vector3()},heel={value:new T.Vector3()},flotilla={value:Array.from({length:3},()=>new T.Vector3())},raftUniform={value:new T.Vector3()},birdUniform={value:new T.Vector3()}
function materials(){
 const baseMat=mat('terrain'),main=baseMat.fragmentShader,head=main.slice(0,main.lastIndexOf('void main()'))
 const land=new T.ShaderMaterial({uniforms:{...uniforms,colorado:raftUniform,raptor:birdUniform,convoy:flotilla,creek:creekBoat,heel:heel},side:T.DoubleSide,vertexColors:true,vertexShader:baseMat.vertexShader,fragmentShader:head+`
 uniform vec3 colorado,raptor,convoy[3],creek,heel;
 float zband(float a,float b,float h,float t){return smoothstep(a-t,a+t,h)-smoothstep(b-t,b+t,h);}
 void main(){
  vec3 ray=wp-cameraPosition;float D=length(ray);ray/=D;
  vec3 cr=cross(dFdx(wp),dFdy(wp)),N=normalize(no);
  vec3 fn=dot(cr,cr)>1.e-19?normalize(cr):N;
  N=normalize(mix(dot(N,fn)<0.?-N:N,fn,.34));
  vec2 uv=lp.xz;
  float s=length(uv),x=uv.x,y=lp.y;
  float level=y-smoothstep(0.,88.,y)*(.014*x+(s-3080.)*.033+6.*sin(s*.0061+x*.0046)+2.2*sin(x*.0102-s*.015));
  vec2 p=vec2(x*.775+uv.y,level+.022*x);
  vec2 p2=vec2(uv.y*.53-x,y);
  float dents=fb(p*.45)+.58*fb(p2*.92);
  float tiny=fb((p+p2*.29)*4.2);
  float joint=fb(uv*.128+p.y*.015),v=fb(vec2(p2.x*.16,y*.015));
  float h=level+(dents-.78)*1.08+(joint-.5)*2.26;
  float beds=fb(vec2(p.x*.018,h*.48));
  float cut=fb(vec2(p.x*.31+joint*.6,h*2.8));
  float q=1.-smoothstep(.08,.24,abs(fract(h*.34+.2*beds)-.5));
  float joint2=fb(vec2(uv.y*.52+.20*x+dents*.21,p.y*.024)+17.);
  vec3 rock=vec3(.38,.129,.065);
  rock=mix(rock,vec3(.28,.069,.041),zband(14.,24.,h,1.1));
  rock=mix(rock,vec3(.435,.167,.075),zband(45.,70.,h,2.7));
  rock=mix(rock,vec3(.666,.327,.15),zband(70.,78.,h,1.35));
  rock=mix(rock,vec3(.286,.23,.155),zband(78.,104.,h,1.5));
  rock=mix(rock,vec3(.415,.245,.174),zband(104.,121.,h,.69));
  rock=mix(rock,vec3(.579,.085,.043),zband(121.,198.,h,2.));
  rock=mix(rock,vec3(.62,.14,.058),zband(197.,289.,h,2.));
  rock=mix(rock,vec3(.64,.232,.116),zband(289.,306.,h,1.6));
  rock=mix(rock,vec3(.84,.611,.375),zband(306.,331.,h,1.1));
  rock=mix(rock,vec3(.613,.362,.205),zband(331.,339.,h,1.4));
  rock=mix(rock,vec3(.715,.51,.318),smoothstep(338.,341.,h));
  float chalk=zband(79.,83.,h,.8)+zband(129.,131.,h,.7)+zband(198.,204.,h,1.1)+zband(223.,226.,h,.82)+zband(244.,247.,h,.54)+zband(268.,271.,h,1.1)+zband(294.,298.,h,1.);
  rock=mix(rock,vec3(.725,.376,.204),chalk*.75);
  float bas=1.-smoothstep(10.,14.,h);
  float schist=fb(p2*vec2(.13,.5)+x*.24);
  float slip=abs(fract(.16*x-.29*y+.05*uv.y+schist*1.9)-.5);
  rock=mix(rock,mix(vec3(.121,.071,.087),vec3(.43,.21,.141),.5*smoothstep(.68,.86,schist)+.45*(1.-smoothstep(.0,.044,slip))),bas);
  float scarp=clamp(1.-N.y,0.,1.);
  float dryness=fb(uv*.022);
  rock=mix(rock,vec3(.53,.269,.142),.47*smoothstep(.71,.93,N.y)*smoothstep(7.,28.,y));
  rock=mix(rock,vec3(.269,.237,.091),smoothstep(.35,.71,dryness)*smoothstep(340.,357.,h)*smoothstep(.51,.94,N.y));
  rock=mix(rock,vec3(.839,.488,.245),col.r);
  float f=1.21*(dents-.78)+.96*(v-.5)+.79*(tiny-.5)+.44*(joint-.5);
  float chisel=fb(p*.71+vec2(5.6,.82)*dents);
  float fault=abs(chisel-.436);
  f-=.24*(1.-smoothstep(.0,.025,fault))+.17*smoothstep(.576,.712,cut);
  f+=.33*(fb(p2*vec2(.11,.23))-.53);
  f+=scarp*(.79*(beds-.5)+.55*(cut-.5)-.085*q+.4*(joint2-.5));
  f-=scarp*(.29*smoothstep(.66,.76,v)+.23*smoothstep(.664,.778,joint2));
  rock*=clamp(1.+f,.2,1.72);
  rock*=mix(.58,1.,smoothstep(.16,.85,y+.18*f));
  if(D>1.28)N=relief(N,.51*joint+.23*chisel+.13*cut+.17*v+.03*tiny-.12*(1.-smoothstep(.0,.05,fault)),.68);
  float sh=shade(wp+N*detail*.00042);
  float light=max(0.,dot(sun,N))*sh;
  float high=smoothstep(19.,292.,y),ao=clamp(.35+.65*col.g,.28,1.);
  float day=smoothstep(-.34,.38,up.y);
  vec3 sky=mix(vec3(.145,.185,.27),vec3(.45,.43,.49),day);
  vec3 fill=sky*(.83+.25*N.y)+vec3(.26,.085,.034)*(.4+high*.58)*day;
  float face=clamp(.67+.29*N.x-.32*N.z,.21,.98);
  vec3 c=rock*(fill*face+vec3(.91,.59,.43)*light*(.48+.41*high))*ao;
  float wallShade=smoothstep(97.,154.,level)*(1.-smoothstep(275.,342.,level))*exp(-sqr((x+12.+14.*sin(level*.027)+14.*v)/23.))*smoothstep(2490.,2630.,s)*(1.-smoothstep(2780.,2850.,s));
  float faultShade=exp(-sqr((x+34.+5.*sin(h*.049)+5.*(joint-.5)+9.*(v-.5))/11.6))*zband(102.,242.,h,21.)*zband(2719.,2831.,s,48.);
  c*=1.-min(.69,.59*wallShade+.55*faultShade);
  c*=1.-.26*scarp*smoothstep(.47,.73,v)*smoothstep(.43,.68,joint2);
  c+=vec3(.08,.019,.005)*high*max(0.,N.y)*day;
  c+=vec3(.014,.018,.024)*(1.-day);
  c+=vec3(.83,.306,.046)*exp(-.01*dot(lp-vec3(8.68,2.7,2923.52),lp-vec3(8.68,2.7,2923.52)));
  float drop=raptor.y-lp.y;
  if(drop>0.){
   vec2 across=lp.xz-raptor.xz+vec2(1.098,1.294)*drop;
   float r=0.067*(tm-46.);
   vec2 bearing=normalize(vec2(-267.*sin(r),189.*cos(r)));
   across=mat2(bearing.y,bearing.x,-bearing.x,bearing.y)*across;
   float d=abs(across.x),pen=clamp(.012+.000279*drop,.021,.179);
   float vane=.051*sin(37.*across.y+5.*d)*smoothstep(1.1,1.29,d);
   float feather=abs(across.y+.125*d+.06*smoothstep(.84,1.32,d));
   float wing=max(d-1.427+vane+.49*feather,feather-.263+.087*d);
   float trunk=length((across-vec2(0.,.045))*vec2(1.,.344))-.142;
   float head=length((across-vec2(0.,.395))*vec2(1.,.74))-.076;
   float tail=max(abs(across.y+.382)-.176,d-.144+.212*(across.y+.38));
   float silhouette=min(min(wing,trunk),min(head,tail));
   c*=1.-.673*(1.-smoothstep(-pen,pen,silhouette));
  }
  if(y<0.){
   vec2 delta=uv-colorado.xy-vec2(.76,.86)*y;
   float ca=cos(colorado.z),sa=sin(colorado.z);delta=mat2(ca,sa,-sa,ca)*delta;
   float silt=length(delta*vec2(.83,.4));
   float ripple=fb(uv*1.8-tm*vec2(.1,1.4))-.53;
   c=mix(c,vec3(.073,.255,.211)*(.64+tiny+.26*exp(-abs(ripple)*32.)),.7)*(.3+.7*smoothstep(.56,1.32,silt));
  }
  float haze=1.-exp(-D*.000114*fog);
  vec3 horizon=mix(vec3(.28,.358,.485),air(ray),.14);
  haze=mix(haze,max(haze,smoothstep(1580.,3100.,D)),smoothstep(1.,2.3,fog));
  gl_FragColor=vec4(mix(c,horizon,haze),1.);
 }`})
 return land
}
function canyon(p){
 const land=materials()
 for(let k of [-1,1]){
  let w=levels.length+36+(k===1?22:0)
  for(let range of [[0,bracket(2500)],[bracket(2500),bracket(2950)],[bracket(2950),bracket(3290)],[bracket(3290),survey.length-1]]){
   let v=[],ix=[],col=[]
   for(let j=range[0];j<=range[1];j++){
    let row=line(j,k),lo=line(max(0,j-5),k),hi=line(min(survey.length-1,j+5),k)
    for(let i=0;i<w;i++){
     let [x,y,z,bar]=row[i],a=k*(lo[i][0]+hi[i][0]-2*x),
      b=row[min(i+2,w-1)][1]+row[max(0,i-2)][1]-2*y
     let ao=.92+.053*max(-9,min(2,a))-.048*max(0,min(5,b))
     v.push(x,y,z);col.push(bar,ao,0)
     if(i+1<w&&j<range[1]){
      let u=(j-range[0])*w+i
      if(k>0)ix.push(u,u+w,u+1,u+1,u+w,u+w+1)
      else ix.push(u,u+1,u+w,u+1,u+w+1,u+w)
     }
    }
   }
   let m=new T.Mesh(geo(v,ix,col),land);p.add(m)
  }
 }
}

const crest=(x,z)=>z-rap-.22*x+.68*sin(x*.53)+.19*sin(1.35*x),
 wave=(x,z)=>{
 let q=crest(x,z)
 return .026*sin(x*1.44+z*1.8)+.032*sin(z*3.23-x*.52)+
  rapid(x,z)*(1.04*bell(q,1.36)+.5*bell(q-5.9,1.88)-.36*bell(q-2.4,1.4)+.23*bell(q-11.9,2.1)+.1*sin(q*2+x*.47))+
  .32*bell(z-2808,18)*sin(z*1.85+x*.8)
}
function colorado(p){
 const core=mat(water),main=core.fragmentShader
 const m=new T.ShaderMaterial({uniforms:{...uniforms,colorado:raftUniform,raptor:birdUniform,convoy:flotilla,creek:creekBoat,heel:heel},transparent:true,depthWrite:true,forceSinglePass:true,side:T.DoubleSide,vertexColors:true,vertexShader:core.vertexShader,fragmentShader:main.slice(0,main.lastIndexOf('void main()'))+`
 uniform vec3 colorado,raptor,convoy[3],creek,heel;
 void main(){
  vec3 ray=wp-cameraPosition;
  float D=length(ray);ray/=D;
  vec2 q=lp.xz,t=q-vec2(0.,tm*2.82);
  float tuft=fb(t*vec2(.52,.26)+.002*tm);
  float low=fb(vec2(q.x*.086-tm*.037,t.y*.134)),g=fb(vec2(q.x*.92+tm*.36,t.y*1.2));
  float broken=col.g;
  vec2 tiny=vec2(fb(t*vec2(.7,2.61)+.43*tm),fb(t*vec2(.55,1.85)-tm))-.5;
  float rip=fb(t*vec2(.145,.43)-.16*tm);
  vec3 N=normalize(no);if(dot(N,up)<0.)N=-N;
  N=normalize(N+vec3(tiny.x+g-.94+tuft,0.,tiny.y+rip-.5)*(1.03+broken*.85));
  vec3 R=reflect(ray,N);
  float fd=pow(1.-clamp(dot(N,-ray),0.,1.),3.);
  float sh=shade(wp+N*.12);
  float ss=col.r;
  vec3 c=mix(vec3(.008,.047,.063),vec3(.019,.233,.174),ss*.69+.52*low);
  float ga=fb(t*vec2(2.65,4.32)+2.2*g);
  c*=.37+.56*rip+.25*smoothstep(.34,.68,low);
  float sideRock=clamp(.9-abs(R.y)*1.5+.4*abs(R.x),0.,1.);
  vec3 refl=mix(air(R),mix(vec3(.147,.067,.045),vec3(.48,.197,.081),tuft)*(.58+.87*g),sideRock);
  vec2 screen=gl_FragCoord.xy/pix;
  float here=1./gl_FragCoord.w,thickness=max(.0,bedZ(screen)-here);
  vec2 offset=(mat3(viewMatrix)*(N-up)).xy*lensScale*.145*min(.45,thickness/max(here,.001));
  vec2 tap=bedZ(screen+offset)>here?screen+offset:screen;
  float path=hasBed>.5?max(.0,bedZ(tap)-here):28.;
  float rapidZone=1.-smoothstep(18.,34.,abs(lp.z-3219.));
  vec3 bottom=texture(bed,tap).rgb;
  float rays=1.-smoothstep(.008,.051,abs(.41*ga+.57*rip-.56));
  bottom*=.95+.69*rays;
  c=mix(c,bottom,exp(-path*vec3(.72,.432,.481))*hasBed);
  c=mix(c,traceReflection(R,refl,D),.035+fd*.47);
  c+=vec3(1.,.795,.52)*pow(max(dot(R,sun),0.),196.)*.83*sh;
  vec2 delta=q-colorado.xy;
  float ca=cos(colorado.z),sa=sin(colorado.z);
  delta=mat2(ca,sa,-sa,ca)*delta;
  vec2 off=delta+vec2(1.46,1.24);
  float shadeBoat=1.-smoothstep(.78,1.18,length(off*vec2(.8,.4))+.22*(g-.5));
  c*=1.-.74*shadeBoat;
  float wake=abs(abs(delta.x)-1.+.28*delta.y);
  float fork=(1.-smoothstep(.01,1.36,wake+.65*(g-.55)))*smoothstep(-14.,-3.,delta.y)*(1.-smoothstep(-1.9,1.,delta.y));
  if(ray.y<0.&&lp.y>heel.x-heel.y*delta.y+heel.z*delta.x&&length(delta*vec2(1.39,.51))<.985)discard;
  float escort=0.;
  for(int j=0;j<3;j++){
   vec3 boat=convoy[j];
   float ca2=cos(boat.z),sa2=sin(boat.z);
   vec2 d=mat2(ca2,sa2,-sa2,ca2)*(q-boat.xy);
   if(ray.y<0.&&lp.y>.25&&length(d*vec2(1.39,.51))<.985)discard;
   float span=j==0?19.2:j==1?11.05:25.7;
   float curve=.089*(j==1?-1.:1.)*d.y*(1.-low);
   d.x+=curve+.12*sin(d.y*1.35+tm*.78+float(j));
   float trail=abs(abs(d.x)-.89+(.135+float(j)*.024)*d.y+1.12*(g-.4)+.821*(low-.31));
   float wings=(1.-smoothstep(.03,1.34,trail))*smoothstep(-span*(1.+.27*sign(d.x)),-1.67,d.y)*(1.-smoothstep(-1.2,1.7,d.y));
   wings*=.61+.59*tuft+.41*(ga-.44);
   wings=max(wings,.59*exp(-.39*d.x*d.x)*smoothstep(-span-.82,-.8,d.y)*(1.-smoothstep(-1.6,-.8,d.y)));
   escort=max(escort,wings);
  }
  vec2 creekGap=q-creek.xy;
  if(dot(creekGap,creekGap)<90.){
   float cc=cos(creek.z),sc=sin(creek.z);
   vec2 a=mat2(cc,sc,-sc,cc)*creekGap;
   float slip=abs(abs(a.x)-.28+.144*a.y+.546*(g-.49));
   float eddy=1.-smoothstep(.021,.43,slip);
   escort=max(escort,eddy*smoothstep(-8.2,-1.71,a.y)*(1.-smoothstep(.25,1.36,a.y)));
   c*=.72+.28*smoothstep(.11,.85,length(a*vec2(1.,.366)));
  }
  float coast=smoothstep(.69,1.02,ss);
  float cells=fb(t*vec2(8.,13.)+vec2(low,rip)*3.6);
  float foam=smoothstep(.61,.94,coast*.92+broken*.81+escort*.86+.45*(g-.5)+.81*(tuft-.48)+.5*(rip-.52)+.89*fork+.77*(ga-.49)+.77*(cells-.52));
  foam=max(foam,.65*(1.-smoothstep(.04,.61,path))*(.76+tuft*.31));
  c=mix(c,vec3(.75,.885,.887)*(.56+.45*g+.14*sh),foam);
  c+=.092*pow(ga*1.77,5.)*smoothstep(.57,.76,g);
  float haze=1.-exp(-D*.00014*fog);
  c=mix(c,air(ray),haze);
  gl_FragColor=vec4(c,1.);
 }`})
 m.onBeforeRender=core.onBeforeRender
 let samples=[]
 for(let s=500;s<3600;s+=s<2660?11:s<3050?2:s<razor?3:s<rap+23?.31:3)samples.push(s)
 samples.push(3600)
 for(let band of [[0,samples.indexOf(samples.find(v=>v>=razor)),30],[samples.indexOf(samples.find(v=>v>=razor)),samples.findIndex(v=>v>rap+23),202],[samples.findIndex(v=>v>rap+23),samples.length-1,30]]){
  let [a,b,w]=band
  let g=grid(p,w,b-a,(u,v,I,J)=>{
   let s=samples[a+J],x=mix(bank(s,-1)-1.7,bank(s,1)+1.7,u),z=zz(x,s),y=wave(x,z),
     shore=1-min(1,max(0,min(x-bank(s,-1),bank(s,1)-x))*.14),
     f=rapid(x,z),spume=cl(f*(.97*bell(crest(x,z)-.55,1.16)+.66*bell(crest(x,z)-6,2)+.4*n2(x*.4,s*.31)+.14)+bell(s-2808,14)*.87)
   if(abs(x)>4.5&&abs(z-rap)<34)for(let [ax,az,R] of waveBlocks){
    let dx=abs(x-ax),dz=z-az
    if(dx>R*2.12||dz< -2*R||dz>6*R)continue
    let edge=dz<0?hyp(dx*.819,dz):dx*.819+dz*.125
    let curl=bell(edge-R,.59*R)*ss(6*R,0,dz)*.96
    spume=max(spume,curl)
    y+=.085*curl
   }
   return [x,y,z,new T.Color(shore,spume,max(shore,f))]
  },white,water)
  g.material=m;g.renderOrder=2
 }
 for(let s of [500,3600]){
  grid(p,64,4,(u,v)=>{
   let x=mix(bank(s,-1),bank(s,1),u),z=zz(x,s)
   return[x,mix(min(0,height(x,z)),wave(x,z),v),z]
  },0x187d79,water)
 }
}
const razor=rap-26
// The Kaibab crossing is skewed to the current and braced in both planes.
function backpack(p,x,y,z,angle=0,sz=1,c=pick(shirts)){
 let bag=pick(packColors),hat=pick([0xf2d7a0,0x564e44,0xc69351,0xd6d2be]),skin=pick(skins)
 function t(u,v,w){return[x+sz*(u*cos(angle)+w*sin(angle)),y+sz*v,z+sz*(w*cos(angle)-u*sin(angle))]}
 person(p,x,y,z,sz,c,skin,angle)
 let rot=[0,angle,0]
 add(p,'e',bag,...t(0,1.24,-.216),sz*.214,sz*.37,sz*.146,cloth,rot)
 box(p,bag,...t(0,1.145,-.29),sz*.3,sz*.38,sz*.165,cloth,rot)
 rod(p,cork,t(-.225,1.54,-.25),t(.225,1.54,-.25),sz*.079,'cloth')
 cyl(p,hat,...t(0,1.69,0),.204*sz,.018*sz,.204*sz,cloth)
 cyl(p,hat,...t(0,1.737,0),.128*sz,.094*sz,.131*sz,cloth)
 rod(p,steel,t(-.255,1,-.21),t(-.255,1.26,-.21),sz*.049,iron)
 if(rand()<.55)rod(p,patina,t(.29,1.13,.08),t(.33,0,.281),sz*.014)
}
function bridge(p){
 let g=local(p,0,12.16,3099.02,2310);g.rotation.y=atan2(74,156)
 let ox=0x342f2c,flange=0x635650,deck=x=>-.79*(1-sq(x/86.58)),sag=x=>3.29+13.2*sq(x/67),joint=[-67,67],width=1.02
 for(let i=0;i<658;i++){
  let x=mix(-86.58,86.58,(i+.5)/658)
  box(g,darker(0xa17952,r(.62,1.18)),x,deck(x)-.093,0,.258,.18,1.996,'wood')
 }
 for(let k of [-1,1]){
  for(let i=0;i<86;i++){
   let x=mix(-86.58,86.58,i/86),xx=x+2.014
   box(g,flange,x+1,deck(x+1)-.33,k*.94,2.027,.38,.147,iron)
   rod(g,ox,[x,deck(x),k*.97],[x,deck(x)+1.28,k*.97],.043,iron)
   for(let h of [.2,.65,1.26])rod(g,ox,[x,deck(x)+h,k*.97],[xx,deck(xx)+h,k*.97],h>1?.048:.026,iron)
   if(i%3===0){
    rod(g,flange,[x,deck(x)-.236,k*1.39],[x,deck(x)+.84,k*.97],.052,iron)
    if(k===1)box(g,ox,x,deck(x)-.279,0,.213,.16,2.83,iron)
   }
  }
  for(let i=0;i<42;i++){
   let x=mix(-67,67,i/42),xx=mix(-67,67,(i+1)/42)
   rod(g,ox,[x,sag(x),k*1.48],[xx,sag(xx),k*1.48],.087,iron)
   rod(g,ox,[x,sag(x),k*1.48],[x,deck(x)-.32,k*1.034],.034,iron)
   box(g,flange,x,sag(x),k*1.48,.15,.3,.21,iron)
   rod(g,ox,[x,-.15,k*(2.7-1.68*sq(x/67))],[xx,-.15,k*(2.7-1.68*sq(xx/67))],.048,iron)
   rod(g,ox,[x,-.15,k*(2.7-1.68*sq(x/67))],[x,deck(x)-.25,k*1.0],.027,iron)
  }
  for(let xx of joint){
   box(g,0x9e8371,xx,-7,k*1.49,1.16,14,1.18,stone)
   box(g,ox,xx,6,k*1.49,.41,21.34,.39,iron)
   for(let m of [-1,1]){
    box(g,flange,xx+.215*m,6,k*1.49,.045,21.38,.53,iron)
    rod(g,ox,[xx+.23*m,15.4,k*1.5],[xx+1.56*m,.1,k*1.24],.079,iron)
   }
   for(let j=0;j<8;j++)box(g,flange,xx,2*j+.32,k*1.49,.54,.148,.53,iron)
   box(g,flange,xx,16.53,k*1.49,.84,.35,.68,iron)
   if(k>0){
    box(g,flange,xx,16.19,0,.41,.34,3.59,iron)
    box(g,ox,xx,14.79,0,.23,.21,3.05,iron)
    for(let m of [-1,1]){
     rod(g,flange,[xx,14.86,m*1.48],[xx,16.13,0],.094,iron)
     rod(g,flange,[xx,12.85,m*1.48],[xx,14.91,0],.1,iron)
    }
   }
   let j=Math.sign(xx)
   rod(g,ox,[xx,16.5,k*1.48],[xx+42*j,23.1,k*1.56],.09,iron)
   box(g,0x795c4c,86*j,-.77,k*1.0,2.4,1.63,.66,stone)
  }
 }
 for(let x of [-81,-73,-69,-66,-42,-38,-20,4,7.3,22,46,54,61,64,72,73,74,83]){
  backpack(g,x,deck(x),r(-.41,.41),sign()*PI/2,r(.89,1.05))
 }
 // Livestock gates and trail markers by the downstream bank.
 for(let k of [-1,1]){
  box(g,0xb58a55,-85,.8,k*.91,.23,2,.21,'wood')
  rod(g,flange,[-85,1.57,k*.89],[-82,.16,k*.89],.04,iron)
 }
}
function pathwork(p){
 const colors=[0x996247,0xa87049,0xb78258,0xbc8d66,0xc39363,0x865441],curb=[0xe8c191,0xd1a377,0xad795d,0xdbac80]
 for(let i=0;i<turns.length-1;i++){
  let s0=turns[i][0],s1=turns[i+1][0],nn=Math.ceil(abs(s1-s0)*2.4),width=1.448
  let pts=Array.from({length:nn+1},(_,j)=>trailAt(mix(s0,s1,j/nn),i))
  grid(p,8,nn,(u,v,I,J)=>{
   let [x,y,z]=pts[J],a=u*2-1,o=a*(width+.12*noise(z*1.93,i))
   return [x+o,y+.014-.01*sq(a)+n2(z*3.3,u*9)*.042,z-o*x/z,darker(0xd79e68,.96+.24*n2(z*1.19,u*7)-.21*sq(a))]
  },cork,'sand')
  grid(p,4,nn,(u,v,I,J)=>{
   let [x,y,z]=pts[J],o=-width-.018-.072*u+.672*u*u+.041*n2(z*1.4,i)
   return [x+o,y-.009-u*(1.17+.473*noise(i,z)),z-o*x/z,darker(0x985338,1.06-u*.17+.29*n2(i+u,z*2))]
  },clay,stone)
  for(let j=0;j<nn;j++){
   let [x,y,z]=pts[j],b=pts[j+1],lx=hyp(b[0]-x,b[2]-z),yaw=atan2(b[0]-x,b[2]-z)
   let h=r(.099,.17)
   rock(p,pick(curb),x-1.397,y+h*.42,z+1.397*x/z,.228,h,.84*lx,stone,[r(-.18,.18),yaw,r(-.14,.14)])
   if(j%2===0)rock(p,pick(colors),x-1.476,y-r(.165,.34),z+1.477*x/z,.317,.34,lx*1.37,stone,[r(-.08,.08),yaw,r(-.14,.14)])
   if(rand()<.25)rock(p,pick(colors),x+1.32,y+.082,z-x/z,.22,r(.06,.23),.2,stone)
   if(j%14===3)rod(p,0x845938,[x-1.29,y+.013,z+1.25*x/z],[x+1.33,y+.013,z-1.3*x/z],.047,'wood')
   if(j%68===21&&!(i===0&&z>3190||i===1&&z>3190)){
    backpack(p,x-.19,y+.02,z,yaw,r(.91,1.05))
    if(rand()<.48){let t=pts[max(0,j-4)];backpack(p,t[0]+.15,t[1]+.018,t[2],yaw,.935)}
   }
  }
 }
 // A cut-in descent along the first dark terrace to the rafts below.
 for(let i=0;i<=143;i++){
  let s=3063-i*.92,x=bank(s,1)+25-7*ss(3063,3014,s),z=zz(x,s),y=height(x,z)
  if(y<.1||y>13)continue
  rock(p,0xaf7f59,x,y-.12,z,1.04,.26,.94,stone,[r(-.1,.1),0,.1])
  if(i%31===5)backpack(p,x,y+.13,z,PI)
 }
}

// Carved monoliths use a plan with clipped corners, recessed vertical joints,
// shelves, talus aprons and a cap of broken bedrock. No rotationally swept peaks.
function escarpment(p){
 const land=materials(),v=[],ix=[],c=[]
 function block(x,z,y,h,rx,rz,lean,seedN,plan=1){
  if(abs(x)+rx*1.56>.41*(z-rz*1.7)||hyp(x,z)+1.67*max(rx,rz)>3597)return
  let sides=h>90?36:h>41?19:10, rows=h>90?32:h>41?13:6,
    t=seedN*1.39,top=y+h,cx=sin(t),cz=cos(t)
  for(let j=0;j<=rows+1;j++){
   let u=min(1,j/rows),a=mix(y,top,u),
    slope=plan===1?sample(u,[[0,1.27],[.26,1.01],[.39,.99],[.45,.84],[.61,.82],[.67,.9],[.702,.76],[.83,.74],[.86,.615],[.96,.583],[1,.556]]):1.07-.19*u+.1*sin(.74*j),
    l=j===rows+1?.001:slope+(.053*sin(a*.24)+.021*sin(.46*a))*min(1,h/24)
   for(let i=0;i<sides;i++){
    let theta=TAU*i/sides,dx=cos(theta),dz=sin(theta),
     k=l*(.84+.2*noise(dx*4+seedN,dz*5)+.1*n2(dx*8+seedN,u*4)+.19*n2(dx*1.64+u*.39,dz*1.93+seedN)),
     x1=x+lean*u+rx*(Math.sign(dx)*pow(abs(dx),.65)*k+.092*sin(u*5+t)),
     z1=z+rz*(Math.sign(dz)*pow(abs(dz),.71)*k+.098*cos(u*6+t)),
     y1=a+min(2.95,h*.18)*n2(x1*.19+seedN,z1*.21)+min(5,h*.16)*n2(dx*2+seedN,dz*2)
    if(j===rows+1)y1=top
    if(j===0)y1=min(y1,height(x1,z1)-1.1)
    let o=v.length/3,b=i===sides-1?o+1-sides:o+1
    v.push(x1,y1,z1);c.push(0,.67+.21*u+.24*n2(x1*.16,z1*.16),0)
    if(j<=rows)ix.push(o,o+sides,b,b,o+sides,b+sides)
    if(j===0&&i>0&&i<sides-1)ix.push(o-i,o,b)
   }
  }
 }
 for(let a of [
  [-76,2628,58,240,47,64,25],[-98,2597,62,178,28,52,13],[-32,2719,86,194,58,55,36],
  [14,2763,106,216,50,53,19],[66,2795,134,185,51,37,18],
  [-55,2704,80,137,37,36,17],[115,2840,163,169,51,52,14],
  [-285,2746,29,188,29,48,-20],[-334,2850,104,160,41,58,-14],[-285,2912,125,101,40,48,-21],
  [-62,2790,58,147,28,31,15],[-193,2941,68,106,31,42,-25],
  [284,2210,80,197,47,65,17],[321,2115,97,192,60,55,32],
  [-424,2098,132,147,92,73,26],[55,1647,67,189,59,72,18],
  [41,1455,86,170,74,55,25],[-252,1070,118,113,47,33,-14]
 ])block(...a,rand()*110)
 for(let i=0;i<516;i++){
  let k=sign(),s=r(2240,3460),h=pick([24,59,138,165,231,262,310]),sz=r(6,23)
  if(k===1&&s>2953&&s<3356)continue
  if(k<0&&abs(s-3137)<31)continue
  if(abs(s-2926)<47&&h<35)continue
  let x=section(s,k).side(h),z=zz(x,s)
  if(h>height(x+k*sz,z)+36)continue
  let idx=rand()*118
  if(k>0&&abs(s-2926)<94&&h<77)continue
  block(x+k*sz*.26,z,h-sz*1.2,sz*2.38,sz*.55,sz*.65,k*sz*.18,idx,0)
 }
 let m=new T.Mesh(geo(v,ix,c),land);p.add(m)
 // Open adit under the western anchorage. Alternating stone voussoirs and
 // the battered steel jambs continue around the bend of the timber deck.
 const mouth=group(p,-78,12.18,3136.04);mouth.rotation.y=atan2(74,156)
 grid(mouth,24,12,(u,w)=>[-7.4*w,2.34+1.49*sin(u*PI),1.72*cos(u*PI)],0x4b2b26,stone)
 for(let k of [-1,1]){
  box(mouth,0x422c26,-3.7,1.19,1.75*k,7.4,2.44,.41,stone)
  for(let i=0;i<3;i++)box(mouth,0x785237,-i*2.38,1.18,1.58*k,.28,2.42,.22,'wood')
 }
 box(mouth,0x89533a,-3.64,-.24,0,7.5,.51,3.46,stone)
 box(mouth,0x160f13,-6.91,1.55,0,.5,4.6,3.8)
 for(let i=0;i<12;i++){
  let a=PI*(i+.5)/12
  box(mouth,darker(0x976342,r(.65,1.19)),.06,2.33+1.87*sin(a),2*cos(a),.89,.58,.58,stone,[-a,0,0])
 }
}
function scrub(p,x,y,z,h,full=1,dark=0){
 const c=pick(dark?[0x273f2e,0x34412a,0x2a462c,0x314327]:[0x375934,0x405c35,0x376339,0x66692c,0x36583e]),lean=r(-.22,.22)
 let trunk=[x+lean*h,y+h*.49,z],w=h*r(.48,.83)
 rod(p,0x613e2e,[x,y-h*.169,z],trunk,h*.062,'wood')
 for(let i=0;i<full+2;i++){
  let a=TAU*(i*.383+hash(floor(x),floor(z))),s=w*(i===0?.11:.59),
    qx=x+lean*h+s*cos(a),qy=y+h*(i===0?.85:r(.37,.81)),qz=z+s*sin(a)
  if(i>0&&full>1)rod(p,0x603e2f,[x+lean*h*.6,y+h*.31,z],[qx,qy,qz],h*.034,'wood')
  rock(p,darker(c,r(.68,1.32)),qx,qy,qz,w*.64,h*r(.32,.53),w*r(.43,.64),full>1?'leaf':terrain,[r(-.52,.52),a,r(-.37,.31)])
  if(full>3){
   for(let j=0;j<2;j++){
    let f=r(0,TAU),d=r(.19,.32)*h
    rock(p,darker(c,r(.75,1.54)),qx+d*sin(f),qy+d*r(.36,1.3),qz+d*cos(f),d*1.08,d*1.04,d*1.11,'leaf',[r(-1,1),f,0])
   }
  }
 }
}
function yucca(p,x,y,z,h){
 const pal=[0x567147,0x87915c,0x717f58,0x405e48]
 for(let i=0;i<13;i++){
  let a=i*2.4,f=h*sqrt(i/18)*r(.73,1.14),
    end=[x+sin(a)*f,y+h*r(.92,1.19)-f*.78,z+cos(a)*f]
  rod(p,pick(pal),[x,y-.046,z],end,h*.029,'leaf')
 }
}
function wild(p){
 // Pinon and juniper concentrate on the cooler plateau. Cottonwoods and
 // arrowweed take root along the waterline and behind sheltered bars.
 for(let i=0;i<12580;i++){
  let s=r(1040,3594),k=sign(),x=k*r(175,s*.377),z=zz(x,s)
  if(rimPad(x,z)>.12||noise(x*.014,z*.011)<.39||x>0&&s>2940&&s<3360&&x<761)continue
  let y=height(x,z)
  if(y<285||abs(y-height(x+2.4,z+1))>2.8)continue
  scrub(p,x,y-.17,z,r(1.15,5.4),1,1)
 }
 const stones=riverStoneBank(p)
 let bl=[0x543936,0x673a35,0x7a5144,0x4c3b3c,0x35282b,0x815448]
 for(let i=0;i<1610;i++){
  let s=r(2190,3528),k=sign(),off=r(1.6,25),x=bank(s,k)+k*off,z=zz(x,s),y=height(x,z)
  if(abs(s-bridgeEnd(k))<8||k>0&&abs(s-2926)<29||abs(y-height(x+k,z))>1.84||y<.21||y>15.8)continue
  if(rand()<.118&&noise(s*.063,x*.091)>.21)scrub(p,x,y-.16,z,r(.58,3.52),4)
  else if(rand()<.156)yucca(p,x,y-.093,z,r(.3,1.07))
  else rock(p,pick(bl),x,y-.16,z,r(.38,2.9),r(.19,1.24),r(.51,2.19),stone,[r(-.42,.42),r(-1,1),r(-.33,.41)])
 }
 for(let k of [-1,1]){
  for(let i=0;i<96;i++){
   let ss0=r(2520,3560),f0=r(1.1,4.1),d0=r(-3,22)
   if(k===1&&abs(ss0-2926)<28||abs(ss0-bridgeEnd(k))<10)continue
   for(let j=0;j<14;j++){
    let s=ss0+r(-7,7),x=bank(s,k)+k*(d0+r(-4.24,5.23)),z=zz(x,s),y=height(x,z),
      a=f0*r(.2,1.1)*(j===0?1.1:.47)
    if(y>16)continue
    rock(p,pick(bl),x,y,z,a,a*r(.52,1.01),a*.88,stone,[r(-.48,.49),r(-.77,.72),r(-.33,.42)])
   }
  }
  for(let s0 of [3240,3209,3219,2812,2786,3377]){
   let count=58
   for(let i=0;i<count;i++){
    let z=s0+r(-9,8),x=river(z)+k*r(9.6,37),a=r(.35,2.44)*(i===0?1.48:1),y=wave(x,z)-a*r(.18,1.04)
    if(height(x,z)>2)continue
    stones.addRock(darker(pick(bl),.63),x,y-a*.115,z,a*1.23,a*r(.75,1.1),a*.98)
    if(y>-.68*a)waveBlocks.push([x,z,a])
   }
  }
 }
 stones.end()
 for(let j=0;j<6100;j++){
  let s=pick([r(2800,3362),r(650,3500)]),k=sign(),h=pick([3,7,78.5,83,87,102,104,118,205,238,276,328,350]),
    x=section(s,k).side(h)+k*r(-4,7),z=zz(x,s)
  if(k>0&&s>2940&&s<3350||abs(x)>s*.37||h<8&&k>0&&abs(s-2926)<45)continue
  let y=height(x,z)
  if(y>350||abs(y-height(x+1,z))>2.56||y<1)continue
  if(rand()<.14)scrub(p,x,y-.17,z,r(.81,2.59),2,1)
  else{
   let f=r(.33,2.86)
   rock(p,darker(h<10?pick(bl):h>149?0xa74628:0x996241,r(.61,1.3)),x,y-.13,z,f,f*r(.18,.81),f*r(.42,1.81),stone,[r(-.21,.21),r(-1,1),r(-.38,.37)])
  }
 }
}

// Oar raft. A patchwork hull follows a rounded rectangular keel. Top seam,
// chafe strip, valves, thwarts and straps follow the local tube section.
const fetchTime=47.58,hullColor=0xffae16
function tubePoint(a,b,extra=0){
 const sinA=sin(a),cosA=cos(a),z=Math.sign(cosA)*pow(abs(cosA),.72),x=Math.sign(sinA)*pow(abs(sinA),.74),
  swell=.223+.047*sq(z)+extra,shape=z>0?.31:.18,
  e=atan2(sinA*2.32,cosA)
 return [.891*x+swell*cos(b)*sin(e),.179+pow(abs(z),5)*shape+sin(b)*swell,2.12*z+swell*cos(b)*cos(e)]
}
function rubber(g,hue,detail=true){
 grid(g,detail?22:10,detail?88:40,(u,v,I,J)=>{
  let a=v*TAU,b=u*TAU,c=cos(b)>.85&&sin(b)<.01?0x313536:sin(b)<-.58?0x342b28:hue
  return [...tubePoint(a,b),darker(c,.975+.045*noise(14*u,32*v))]
 },hue,'base')
 add(g,'e',0x434346,0,.04,0,.89,.153,2.14)
 for(let z of [-1.11,-.37,.86]){
  rod(g,z===-.37?0x423833:hue,[-.814,.303,z],[.814,.303,z],z===-.37?.166:.174,'base','c')
 }
 for(let k of [-1,1]){
  let line=[]
  for(let i=0;i<=30;i++){
   let a=k*(i*PI/30),q=tubePoint(a,.34,.011)
   q[1]-=.048*sin(i*PI/5)**2;line.push(q)
   if(i%5===0)egg(g,0x272c33,...q,.056,.052,.053)
  }
  path(g,0xf4e8c0,line,.011,'cloth')
  if(!detail)continue
  for(let j=1;j<6;j++){
   grid(g,14,1,(u,v)=>tubePoint(k*(j*PI/6+.016*v),u*TAU,.0035),darker(hue,.67))
  }
  for(let z of [-1.38,-.68,.74,1.38]){
   cyl(g,0x343135,k*.883,.451+.052*abs(z),z,.047,.022,.047)
   cyl(g,0x766854,k*.883,.47+.052*abs(z),z,.026,.018,.026)
  }
  rod(g,0xd3cbbb,[k*.814,.46,-.95],[k*.814,.46,.49],.035,iron,'c')
  rod(g,0x848d8a,[k*.814,.45,-.13],[k*.981,.716,.021],.035,iron,'c')
  rod(g,0x848d8a,[k*.814,.45,.21],[k*.981,.716,.021],.032,iron,'c')
  for(let u of [-1,1])rod(g,0xafa186,[k*.977,.715,.018+u*.025],[k*.977,.812,.018+u*.064],.015,iron)
  for(let i=0;i<3;i++){
   let z=-1.47+i*.3
   box(g,0x3e4d4e,k*.725,.418,z,.047,.061,.045,iron)
   rod(g,coal,[k*.719,.42,z],[k*1.034,.26,z],.019,'cloth')
  }
 }
 for(let z of [-.827,.38])rod(g,steel,[-.87,.46,z],[.87,.46,z],.032,iron)
 box(g,0xb9c5bf,0,.449,-.449,1.23,.32,.572)
 box(g,0xd9d2ae,0,.625,-.449,1.27,.062,.603)
 for(let k of [-1,1])box(g,coal,.431*k,.667,-.45,.044,.023,.62,cloth)
 for(let j=0;j<3;j++){
  let x=.413*(j-1),c=[0x228590,0xcf4925,0x3587ba][j],z=-1.388+.09*abs(j-1)
  rod(g,c,[x-.19,.48,z],[x+.19,.48,z],.221,cloth,'c')
  for(let k of [-1,1]){
   egg(g,c,x+.17*k,.476,z,.061,.222,.216,cloth)
   path(g,coal,[[x+k*.12,.3,z-.169],[x+k*.12,.62,z-.17],[x+k*.12,.706,z],[x+k*.12,.62,z+.17],[x+k*.12,.3,z+.163]],.017,cloth)
  }
 }
}
function boater(g,x,seat,z,shirt,skin,helmet,vest,seedN){
 let f=figure(g,x,seat-.92,z,{shirt,skin,pants:0x273547,seed:seedN,grip:.91,shorts:true,hairStyle:'crop',longSleeves:true,beard:seedN===742}),p=f.root
 // Horseshoe-shaped buoyancy aid, black webbing and reflective patches.
 for(let k of [-1,1]){
  egg(p,vest,k*.108,1.239,.127,.119,.213,.083,cloth,[0,0,-k*.046])
  rod(p,vest,[k*.136,1.384,.131],[k*.136,1.394,-.121],.062,cloth,'c')
  box(p,cream,k*.11,1.34,.2,.1,.028,.012)
  for(let j of [1.107,1.25])box(p,0x262a2b,k*.11,j,.196,.223,.037,.023,cloth)
  egg(f.head,helmet,k*.114,.016,.006,.023,.047,.037)
  path(f.head,coal,[[k*.118,.021,.03],[k*.08,-.093,.042],[0,-.122,.062]],.008,cloth)
  f.leg(k,[k*.127,1.034,.32],[k*.109,seat<.63?.694:.57,.353],-.11)
 }
 egg(p,vest,0,1.211,-.121,.219,.223,.074,cloth)
 egg(f.head,helmet,0,.085,0,.14,.106,.161)
 egg(f.head,helmet,0,.074,.11,.133,.014,.072)
 for(let k of [-1,1])for(let n=0;n<3;n++){
  let a=.42*n-.53
  egg(f.head,coal,.131*k*cos(a),.102,.151*sin(a),.012,.014,.024)
 }
 return f
}
function sweep(g,k){
 const hub=group(g,k*.977,.765,.019),oar=grid(hub,12,44,(u,v,I,J)=>{
  let a=u*TAU,t=v*3.04-.772,blade=ss(1.57,1.736,t),taper=1-ss(2.192,2.289,t)*.54
  let c=t<-.541?coal:t<-.174?0xb77835:t<.222?0x25282c:t<1.532?0xeab765:t<1.699?0xc3632b:t<2.13?0x237979:0xede3be
  return [t*k,sin(a)*mix(.024,.122,blade)*taper,cos(a)*mix(.026,.019,blade)*taper,c]
 },0xeac989,'wood'),attr=oar.geometry.attributes.position,initial=attr.array.slice()
 for(let a of [-.566,-.189,.237,1.473])rod(hub,steel,[k*a,0,0],[k*(a+.043),0,0],.03,iron,'c')
 return (tm,pull,surge)=>{
  let osc=tm*3.7+1.32,theta=.32*sin(osc)-.15*k*surge+.09
  hub.rotation.order='YZX'
  hub.rotation.y=-k*theta
  hub.rotation.z=-k*(.259+.177*pull+.145*surge+.082*sin(osc+.65))
  for(let j=0;j<attr.count;j++){
   let b=sq(cl(k*initial[3*j]/2.26))
   attr.array[j*3+1]=initial[3*j+1]+b*(.026+.165*surge+.034*pull)
   attr.array[j*3+2]=initial[3*j+2]+b*(.07*pull+.226*surge)
  }
  attr.needsUpdate=true
  return V(-k*.658,.008,0).applyQuaternion(hub.quaternion).add(hub.position)
 }
}
function raftState(t,delay=0){
 let dt=t-fetchTime-delay,runout=85.4-delay*.67,d=dt<20?dt*4.66:93.2+runout*(1-exp(-(dt-20)*4.66/runout)),
    s=rap+d,x=river(s)+1.32*sin(d*.074)+.16*d*bell(d,11)+1.9*sin(d*.033)+delay*.009,
    z=zz(x,s),yaw=atan2(river(s+2)-river(s-2),4)+.326*bell(d-.6,3)-.209*bell(d-5,2.54)+.082*sin(1.18*t+delay),
    front=wave(x+1.38*sin(yaw),z+1.38*cos(yaw)),aft=wave(x-1.38*sin(yaw),z-1.38*cos(yaw)),
    y=.086+.51*wave(x,z)+.25*(aft+front)+.11*bell(d-1.22,2.58),
    pitch=atan2(aft-front,2.91)+.017*sin(t*3),roll=-.207*bell(d-.27,1.85)+.167*bell(d-2.46,2.28)+.039*sin(t*3.8)
 return {d,s,x,y,z,yaw,pitch,roll}
}
function boat(p,delay,c){
 let path=local(p,0,0,0,delay?505:860)
 rubber(path,c,delay===0)
 let driver=boater(path,0,.772,-.47,0x125573,0xc17548,0xf8df9c,0xff5224,742),
   pair=[-1,1].map((k,i)=>{
    let r=boater(path,k*.498,.566,.831,i?0x53375f:0x107d92,i?0x9b5336:0xdf976b,i?0xe35123:0xffb326,i?0xf7a226:0xe2491f,1041+33*i+delay)
    let bat=group(path,k*.791,1.01,1.213)
    rod(bat,0xc58c52,[0,.49,0],[0,-.892,0],.018,'wood','c')
    rod(bat,coal,[-.075,.503,0],[.075,.503,0],.021)
    egg(bat,i?0xdf5424:0x2e80a3,0,-.947,0,.103,.291,.023)
    return {k,r,bat,sw:sweep(path,k)}
   })
 function lean(f,x,y,z,a,b){
  f.root.rotation.set(a,0,b)
  f.root.position.set(x,y,z).sub(V(0,.92,0).applyQuaternion(f.root.quaternion))
  f.head.rotation.set(-a*.36,.021,-b*.45)
 }
 function contact(f,k,v,e){
  let w=v.clone().sub(f.root.position).applyQuaternion(f.root.quaternion.clone().invert())
  f.arm(k,e,w.toArray(),k*.626)
 }
 animate(path,t=>{
  let {d,x,y,z,yaw,pitch,roll}=raftState(t,delay)
  path.position.set(x,y,z);path.rotation.set(pitch,yaw,roll,'YXZ')
  if(!delay){raftUniform.value.set(x,z,yaw);heel.value.set(y,pitch,roll)}
  else flotilla.value[delay===13?0:delay===26?1:2].set(x,z,yaw)
  let a=t-fetchTime-delay,pull=.5+.5*cos(a*3.7),crash=bell(d-.8,1.78),recoil=bell(d-2.58,2.64)
  lean(driver,0,.772,-.47,.136*sin(a*3.7-.34)+.16*crash-.17*recoil,-roll*.91)
  driver.head.rotation.y=.16*sin(t*.76)-crash*.36
  for(let {k,r,bat,sw} of pair){
   let u=sw(a,pull,crash*(k>0?1:.37))
   contact(driver,k,u,[.32*k,1.16+.097*pull,.111+.12*sin(a*3.7)])
   let phase=a*4.37+.7*k
   lean(r,k*.498,.566,.831,.177+.135*cos(phase)+.088*crash,-roll-.087*k)
   r.head.rotation.y=k*(.26*sin(phase*.52)-.52*recoil)
   bat.rotation.set(-.51*sin(phase)+crash*.22,.09*k,k*(.46+.24*crash+.1*cos(phase)),'ZXY')
   bat.position.y=1.029+.14*cos(phase)-crash*.056
   bat.position.z=1.282+max(0,-bat.rotation.x)*.31
   for(let hand of [-1,1]){
    let hi=hand!==k
    let v=V(0,hi?.49:-.187,0).applyQuaternion(bat.quaternion).add(bat.position)
    contact(r,hand,v,[hand*(hi?.16:.34),hi?1.38:1.144,.155])
   }
  }
 })
}
function whitewater(p){
 for(let [lag,col] of [[0,hullColor],[13,0xffbb14],[26,0xe25325],[58,0xff9426]])(lag===0?boat:seatedParty)(p,lag,col)
 // Exposed boulders flank the tongue. Underwater shoals provide a textured
 // receiver for the raft's moving shadow.
 for(let i=0;i<334;i++){
  let x=r(-8.3,8.3),z=rap+r(-15,16),size=r(.18,.89),y=height(x,z)
  rock(p,pick([0x3d6765,0x33484c,0x59725e,0x8d8871]),x,y+.024,z,size,size*r(.43,.97),size*r(.74,1.56),'wet',[r(-.42,.31),r(-1,1),r(-.29,.37)])
 }
 // Ballistic water beads originate on the glancing face of the standing
 // wave and jump higher where the starboard blade catches the lip.
 let bubbles=[],count=1240
 for(let j=0;j<count;j++)bubbles.push([r(-15,15),r(.03,1),r(.28,.82),r(-1.86,2.11),r(1.11,3.36),r(.009,.047)])
 let mistMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,vertexColors:true,vertexShader:mat('foam').vertexShader,
   fragmentShader:common+`
    varying vec3 wp,no;
    void main(){
     vec3 N=normalize(no),dir=normalize(cameraPosition-wp);
     float rim=1.-abs(dot(dir,N)),sunlit=pow(max(dot(N,normalize(dir+sun)),0.),18.);
     vec3 tint=vec3(.547,.767,.78)+.85*rim+vec3(.85,.76,.45)*sunlit;
     gl_FragColor=vec4(tint,.23+.48*rim+.28*sunlit);
    }`})
 let spray=new T.InstancedMesh(new T.SphereGeometry(1,6,5),mistMat,count)
 spray.renderOrder=4
 spray.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
 spray.instanceColor.array.fill(.841)
 let tw=new T.Object3D
 local(p,0,0,rap,440).add(spray);spray.frustumCulled=false
 animate(spray,t=>{
  let a=raftState(t),hit=bell(a.d-1.1,2.56)
  for(let j=0;j<count;j++){
   let [x,b,l,v,w,f]=bubbles[j],u=mod(t/l+b,1),dt=u*l,xx=x+v*dt,z=rap+.22*x-.68*sin(.53*x)-.19*sin(1.35*x)+.6+w*dt,
    burst=hit*bell(x-2.9,1.12),y=.75+(2.08+burst*2.3+b)*dt-4.905*dt*dt+.16*b
   if(j<620){
    let k=j%2?1:-1
    xx=a.x+k*(.74+.29*b+abs(v)*dt)+.51*a.yaw
    z=a.z+1.96-3.74*dt-b*.74
    y=a.y+.14+(1.04+b+hit*2.67)*dt-4.905*dt*dt
   }
   let size=f*sin(u*PI)*(.59+.77*burst)
   tw.position.set(xx,y,z-rap);tw.scale.set(size,1.49*size,.87*size);tw.rotation.set(dt,-u,v);tw.updateMatrix();spray.setMatrixAt(j,tw.matrix)
  }
  spray.instanceMatrix.needsUpdate=true
 })
}

// A mule stands just under 1.5 m at the withers. Curves below are lofts,
// ordered tail to nose. All appendages are modelled in the animal's frame.
const harness=0x43271e,brass=0xd89d51,pelt=0x77503b
function longitudinal(g,stations,color,type='base',n=21){
 return grid(g,n,stations.length-1,(u,v,I,J)=>{
  let [z,y,rx,ry,x=0,shade=1]=stations[J],a=TAU*u
  return [x+rx*cos(a),y+ry*sin(a),z,darker(color,shade*(.88+.18*sin(a)+.042*noise(u*32,v*13)))]
 },color,type)
}
function mule(p,j,stall=false){
 let fur=[0x98613d,0x68554a,0xb16c41,0x49302a,0x8b7c62][j],body=local(p,0,0,0,j===0?620:350),torso=group(body),muzzle=group(torso,0,1.63,.842),load=group(torso,0,1.462,-.078),tail=group(torso,0,1.31,-.704),
  bags=[0xaf7842,0x657270,0x93815f,0x87533b,0x544837][j],saddle=[0x295657,0x9f4c38,0x366a72,0x5b3222,0xb56437][j]
 longitudinal(torso,[
  [-.765,1.21,.03,.052],[-.72,1.228,.123,.168],[-.62,1.225,.212,.239],[-.48,1.199,.265,.298],[-.27,1.159,.28,.29],[-.08,1.13,.317,.347],[.13,1.147,.312,.339],[.32,1.184,.263,.312],[.466,1.206,.223,.31],[.569,1.181,.202,.229],[.651,1.246,.149,.169],[.678,1.27,.023,.072]
 ],fur,cloth)
 longitudinal(torso,[[.268,1.339,.052,.11],[.4,1.36,.187,.201],[.527,1.404,.184,.234],[.68,1.502,.154,.209],[.727,1.593,.133,.181],[.86,1.676,.109,.11],[.96,1.703,.043,.052]],fur,cloth)
 // Upright hogged mane and a two-tone muzzle with a thin nose strap.
 for(let i=0;i<36;i++){
  let u=i/35,y=1.476+.291*u,z=.218+.59*u
  egg(torso,darker(0x32201a,r(.6,1.34)),0,y+.038,z,.039,.083,.029,cloth,[r(-.64,-.31),0,r(-.11,.12)])
 }
 longitudinal(muzzle,[[-.071,-.05,.073,.094],[.019,-.006,.127,.175],[.13,.005,.118,.15],[.231,-.058,.092,.123],[.292,-.121,.088,.093],[.344,-.176,.091,.094],[.381,-.192,.029,.051]],fur,cloth)
 egg(muzzle,0xcda67b,0,-.188,.339,.102,.085,.1,cloth,[.28,0,0])
 egg(muzzle,0x453129,0,-.21,.367,.091,.036,.085,cloth)
 egg(muzzle,0xb69572,0,-.234,.35,.089,.032,.077,cloth)
 let ears=[]
 for(let k of [-1,1]){
  egg(muzzle,0x59382c,k*.108,.038,.139,.021,.025,.041)
  egg(muzzle,0x171516,k*.12,.044,.146,.014,.018,.022,'wet')
  egg(muzzle,0xe3cc9c,k*.13,.049,.151,.004,.004,.004)
  egg(muzzle,0x483330,k*.06,-.16,.399,.022,.012,.023)
  let ear=group(muzzle,k*.056,.124,.032)
  ears.push([ear,k])
  grid(ear,14,16,(u,v)=>{
   let a=TAU*u,d=.024+.028*sin(PI*v)-.023*pow(v,5)
   return [d*cos(a),v*.259,d*.62*sin(a)-.047*v+.051*v*v,sin(a)>.65?0xbb8662:v>.81?0x34231f:fur]
  },fur,cloth)
  path(muzzle,harness,[[.101*k,-.132,.268],[.13*k,.003,.097],[k*.101,.132,.023],[k*.067,.142,-.046],[0,.159,-.052]],.012)
  rod(muzzle,harness,[k*.101,-.132,.268],[k*.026,-.056,.326],.016)
  rod(muzzle,harness,[k*.101,-.132,.268],[k*.026,-.215,.221],.012)
  egg(muzzle,brass,k*.111,-.132,.27,.018,.023,.023,iron)
  path(torso,0x684833,[[k*.104,1.489,1.12],[k*.159,1.242,.97],[k*.164,1.201,.71],[k*.221,1.265,.547],[k*.199,1.41,.381]],.009,cloth)
  for(let u of [-1,1])path(torso,harness,[[k*.192,1.43,u*.212],[k*.282,1.312,u*.224],[k*.294,.993,u*.224],[k*.233,.877,u*.21],[0,.833,u*.21]],.021)
 }
 for(let i=0;i<9;i++){
  let x=r(-.043,.043)
  path(tail,i===4?fur:0x32211e,[[x,.089,.06],[x*.9,-.124,-.079],[x*1.18,-.322,-.145],[x*1.29,-.54,-.123],[x*1.75,-.692+r(-.06,.06),-.089]],.019,cloth)
 }
 egg(load,saddle,0,-.074,0,.391,.144,.457,cloth)
 for(let k of [-1,1]){
  box(load,saddle,k*.311,-.166,.01,.138,.354,.772,cloth,[0,0,k*.13])
  for(let z of [-.265,.265]){
   rod(load,0x815333,[k*.314,-.291,z],[-k*.124,.198,z],.027,'wood','c')
   rod(load,0x905f39,[k*.199,.05,z],[k*.492,.05,z],.023,'wood','c')
  }
  box(load,bags,k*.417,-.228,0,.218,.367,.663,cloth,[0,0,-k*.03])
  box(load,darker(bags,1.28),k*.424,-.027,0,.249,.077,.697,cloth)
  box(load,darker(bags,.91),k*.551,-.11,-.01,.021,.096,.675,cloth)
  for(let y of [-.41,-.12,.006])rod(load,darker(bags,.63),[k*.535,y,-.327],[k*.535,y,.32],.01,cloth)
  for(let s of [-1,1]){
   path(load,harness,[[k*.257,.054,s*.191],[k*.545,.027,s*.191],[k*.546,-.403,s*.191],[k*.308,-.421,s*.191]],.019)
   box(load,brass,k*.555,-.144,s*.191,.015,.048,.054,iron)
   rod(load,rope,[k*.558,-.336,s*.292],[k*.211,.165,-s*.211],.01,cloth)
  }
 }
 rod(load,0x78928a,[-.307,.111,0],[.307,.111,0],.146,cloth,'c')
 for(let k of [-1,1]){
  let line=[]
  for(let i=0;i<=20;i++){let a=i*TAU/20;line.push([k*.173,.11+.149*sin(a),.149*cos(a)])}
  path(load,rope,line,.011,'cloth')
 }
 let legs=[]
 // Loft every articulated leg as one mesh with a knee, fetlock, pastern and
 // squared hoof. The hoof's footprint remains fixed through its stance.
 for(let k of [-1,1])for(let fore of [-1,1]){
  const ctr=(fore===1?.409:-.481),w=fore===1?.128:.168
  let sizes=[w*.61,w,w*.79,.071,.058,.048,.033,.043,.038,.057,.067,.071],joints=[1.307,1.089,.92,.75,.568,.498,.31,.194,.133,.091,.051,.013]
  let leg=grid(body,11,sizes.length-1,(u,v,I,J)=>{
   let a=TAU*u,w=sizes[J],c=J>=9?0x322825:J>=7&&j%2===0?0xd3b188:fur
   return [k*.16+w*cos(a),joints[J],ctr+1.16*w*sin(a),c]
  },fur,cloth)
  let ap=leg.geometry.attributes.position,pos=ap.array.slice()
  legs.push((metres,tilt,bob,walk)=>{
   let phase=mod(metres/1.24+(k>0?.5:0)+(fore>0?.217:0),1),lift=cl((phase-.62)/.38),
    foot=.384-1.24*phase+1.24*lift*lift*(3-2*lift),up=.153*sin(PI*lift)*walk,
    drop=tilt*(ctr+foot)
   for(let l=0;l<joints.length;l++){
    let y=joints[l],f=1-ss(.091,1.15,y),knee=bell(y-.57,.174),
     dz=f*foot+knee*(fore===1?.074+.78*up:-.133-.24*up)+(l>9?.027:0)
    for(let i=0;i<12;i++){
     let n=3*(l*12+i)
     ap.array[n+1]=pos[n+1]+(drop+up)*f+bob*(1-f)
     ap.array[n+2]=pos[n+2]+dz
    }
   }
   ap.needsUpdate=true
  })
 }
 animate(body,t=>{
  let stop=45.38+.28*j,dt=t-stop,hold=1.44+.16*(3-j),move=dt<0?dt+.17*ss(-.54,0,dt):.17+max(0,dt-hold)*ss(hold,hold+.79,dt),
   met=1.02*move,walk=1-ss(-.37,.08,dt)+ss(hold,hold+.53,dt),
   at=3217.68+3.72*j-met,loc=u=>u>3238?trailAt(6476-u,1):trailAt(max(3063.5,u),0),
   [x,y,z]=loc(at),a=loc(at+.72),b=loc(at-.72),yaw=atan2(b[0]-a[0],b[2]-a[2]),tilt=(b[1]-a[1])/max(.1,hyp(b[0]-a[0],b[2]-a[2])),
   stride=met*TAU/1.24,bob=.022*sin(2*stride)*walk,swing=sin(max(0,dt)*8.76)*exp(-2.62*max(0,dt))
  if(stall){x=.318;y=-.106;z=-7.422;yaw=1.335;bob=0;met=.274;tilt=0;walk=0;swing=0;load.visible=false}
  body.position.set(x,y+.026,z);body.rotation.y=yaw
  torso.position.y=bob
  torso.rotation.x=-tilt*.53
  load.rotation.x=-.054*cos(stride)*walk-.37*swing
  load.position.z=-.078+.154*swing
  load.rotation.z=.047*sin(stride)*walk+.025*sin(t*1.68)
  muzzle.rotation.x=.087*sin(2*stride+.72)*walk+.22*swing+.037*sin(t*1.48)
  muzzle.rotation.y=.134*sin(t*.84+j)
  for(let [ear,k] of ears){
   ear.rotation.z=-k*(.279+.43*pow(abs(sin(t*.91+j+.34*k)),10))
   ear.rotation.x=.11*sin(t*2.2+k)
  }
  tail.rotation.z=.15*sin(2.56*t+j)+.39*sin(t*6.67)*pow(abs(sin(t*.57+j)),12)
  for(let pose of legs)pose(met,tilt,bob,walk)
 })
}
function trailLife(p){
 for(let i=0;i<4;i++)mule(p,i)
 // Broken gravel, brush, hoof cups and water bars on the walking line.
 let place=local(p,70,38,3219,155)
 for(let j=0;j<1450;j++){
  let s=r(3186,3238),q=trailAt(s,0),u=sign()*r(.66,1.49),d=r(.017,.102)
  rock(place,pick([0x976445,0x9a6755,0xc28b61,0x814d32,0x633824]),q[0]+u-70,q[1]+.018-38,q[2]-3219,d,d*r(.21,.6),d*.94,stone,[r(-.24,.24),r(0,TAU),.15])
 }
 for(let i=0;i<90;i++){
  let s=3192+.323*i,q=trailAt(s,0)
  add(place,'e',0x936040,q[0]-70+(i%2?-.21:.21)+r(-.02,.02),q[1]-38+.02,q[2]-3219,.061,.005,.085,'sand',[-.19,0,0])
 }
 for(let j=0;j<29;j++){
  let s=r(3186,3236),q=trailAt(s,0),d=sign()
  yucca(place,q[0]+1.34*d-70,q[1]-38-.08,q[2]-3219,r(.14,.49))
 }
}

function condor(p,index){
 let g=local(p,0,0,0,1170),plume=0x292528,vanes=[],nape=0xd3633d
 longitudinal(g,[[-.497,-.008,.037,.016],[-.261,0,.111,.084],[-.054,.013,.145,.131],[.131,0,.112,.104],[.29,.012,.096,.08],[.365,.004,.052,.053]],plume,cloth)
 egg(g,0x534542,0,.018,.272,.099,.102,.112,cloth)
 egg(g,nape,0,.047,.381,.068,.066,.094)
 egg(g,0xf5d5af,0,.037,.458,.034,.033,.056)
 egg(g,0x332d24,0,.022,.493,.021,.029,.019)
 for(let k of [-1,1]){
  egg(g,coal,k*.062,.068,.41,.009,.009,.01)
  for(let j=0;j<4;j++)egg(g,0x231f1e,k*(.018+j*.024),-.001,-.408,.041,.012,.196,cloth,[.135,-k*j*.101,0])
  let a=group(g,k*.08,0,0),b=group(a,.588*k,.027,.039)
  vanes.push({a,b,k})
  grid(a,12,16,(u,v)=>{
   let f=TAU*u
   return [k*.591*v,(.068-.04*v)*sin(f)+.027*v,.012+.05*v+(.26-.071*v)*cos(f),sin(f)<-.26&&v>.44?0xe5e0ce:plume]
  },coal,cloth)
  grid(b,12,14,(u,v)=>{
   let f=TAU*u
   return [k*.648*v,.036*(1-.78*v)*sin(f)-.08*v+.118*sq(v),-.045*v+(.218-.094*v)*cos(f),sin(f)<-.16&&v<.68?0xeee7d7:plume]
  },coal,cloth)
  for(let j=0;j<8;j++){
   let a=j/7
   egg(b,j%2?0x211f22:0x2e2b2e,(.591-.18*a)*k,.011+.015*a,.073-.35*a,.215,.011,.037,cloth,[0,k*(.16+a*.64),k*.17])
  }
  for(let j=0;j<11;j++)egg(a,0x29262a,k*(.03+j*.058),-.02,-.14+.021*sin(j),.06,.012,.128,cloth,[0,-k*.134,0])
 }
 animate(g,t=>{
  let q=.655+(t-46.3)*.508+index*1.7,f=index?1.1:.74,flap=.19*sin(t*4.3+index)*pow(abs(sin(.516*t+index)),9)
  if(index===0){
   g.position.set(4+56*cos(q),31+21*cos(q+.92),3188+39*sin(q))
   g.rotation.set(.275*sin(q+.92),atan2(-56*sin(q),39*cos(q)),-.226+.13*sin(2*q),'YXZ')
  }else if(index===1){
   let a=(t-46)*.067
   g.position.set(139+267*cos(a),432+17*sin(a*1.36),2860+189*sin(a))
   g.rotation.set(.016,atan2(-267*sin(a),189*cos(a)),.19,'YXZ')
   birdUniform.value.copy(g.position)
  }else{
   g.position.set(-25+76*cos(q*.46),124+32*sin(.46*q+.73),2935+53*sin(q*.46))
   g.rotation.set(-.19*cos(.46*q+.73),atan2(-76*sin(q*.46),53*cos(q*.46)),.28,'YXZ')
  }
  for(let {a,b,k} of vanes){
   a.rotation.z=k*(.068+flap)
   b.rotation.z=k*(.031+.76*flap+.049*sin(4*t+index+k*.8))
  }
 })
}
const routeKeys=[
 [.95,[68,91,3351],[16,22,3101],54],
 [1.22,[63,46,3243],[63,37,3209],54],
 [1.38,[67.76,40.37,3221.18],[68.46,39.13,3216.61],53],
 [1.64,[67.82,40.08,3218.8],[68.66,39.49,3216.41],48],
 [1.87,[67.49,39.88,3217.13],[67.78,39.34,3214.17],48],
 [2.08,[63.7,37.6,3215],[50.6,33.3,3208.1],49],
 [2.31,[53.5,33.42,3213.6],[48.05,30.78,3211.9],44],
 [2.53,[46.11,31.81,3212.62],[44,28.48,3215.14],51],
 [2.81,[24,18.9,3215.84],[0,1,3216.34],54],
 [3.11,[6.71,4.46,3220.4],[-.27,1.02,3216.82],45],
 [3.45,[5.17,3.05,3222.56],[.04,1.01,3218.55],44],
 [3.79,[4.2,4.66,3223.55],[.03,.83,3220.12],45],
 [4.06,[2.91,6.85,3224.69],[.23,.41,3221.5],47],
 [4.36,[1.87,14.07,3242],[.2,.13,3222.3],51],
 [4.82,[4,51,3328],[21,47,3028],46],
 [5.15,[-3,99,3434],[5,52,2987],55]
]

// Reattachment bar. A three-hoop tent can be struck from the back without
// collapsing the vestibule. The fly has real eaves, webbing and guylines.
function flyTent(g,x,y,z,angle,clothColor,low=0){
 let h=local(g,x,y,z,831);h.rotation.y=angle
 function at(u,v,extra=0){
  let a=u*PI,t=v*2-1,foot=1.19-.32*sq(t),rise=(1.33-.37*sq(t))*(1-low*ss(-.91,.47,t))
  return [(foot+extra)*cos(a),.043+(rise+extra)*sin(a)+.028*sin(7*a)*sin(v*TAU*3),t*1.29]
 }
 grid(h,25,21,(u,v)=>[...at(u,v),u<.095||u>.917?0x33363a:darker(clothColor,.89+.152*cos(v*TAU*2))],clothColor,cloth)
 box(h,coal,0,.009,0,1.98,.076,2.528)
 for(let i of [0,.48,1]){
  let q=[]
  for(let j=0;j<=21;j++)q.push(at(j/21,i,.023))
  path(h,0xbeb298,q,.016,iron)
 }
 for(let k of [-1,1]){
  grid(h,17,6,(u,v)=>{
   let a=at(.5+u*.5*k,1)
   return [a[0]*v,a[1]*v,1.284,abs(a[0]*v)<.48&&!low?0x292324:clothColor]
  },clothColor,cloth)
  for(let j of [-1,1]){
   let end=[k*1.51,.014,j*1.67]
   rod(h,cream,at(k>0?.3:.7,j>0?1:0),end,.0047,cloth)
   rod(h,steel,end,[k*1.59,.16,j*1.71],.012,iron)
  }
 }
}
function lizard(p){
 const g=local(p,campX,1.548,campZ,94),golden=0xc8a257,slate=0x544f42,tan=0xb9a075
 const skin=mat('base'),finish=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,vertexShader:skin.vertexShader,
 fragmentShader:common+`
 varying vec3 wp,lp,no,col;
 void main(){
  vec3 n=normalize(no),view=normalize(cameraPosition-wp);
  if(dot(n,view)<0.)n=-n;
  vec3 e=lp*1100.;
  vec2 uv=vec2(e.z+.18*e.x,e.y+.59*e.x);
  float shingle=fb(uv*.146),fleck=fb(uv*2.11);
  vec2 tile=uv*vec2(.74,1.03);
  tile.x+=mod(floor(tile.y),2.)*.51;
  vec2 d=fract(tile)-.5;
  float edge=smoothstep(.367,.54,length(d*vec2(.84,1.)));
  float ring=fb(uv*.037+shingle*.1);
  vec3 c=col*(.56+.54*shingle+.39*fleck+.49*(ring-.5)-edge*.235);
  c*=.66+.38*max(dot(n,vec3(-.52,.765,-.37)),0.);
  c+=vec3(.051,.047,.032)*pow(1.-abs(dot(n,view)),3.);
  gl_FragColor=vec4(c,1.);
 }`})
 function skinMesh(mesh){mesh.material=finish;return mesh}
 const profiles=[[-.145,.004,.0004,.0005,.037],[-.121,.005,.002,.0018,.036],[-.093,.005,.004,.004,.019],[-.072,.008,.006,.006,-.003],[-.055,.012,.008,.007,-.008],[-.044,.017,.012,.01,-.006],[-.026,.022,.015,.012,0],[-.006,.024,.019,.014,0],[.016,.029,.018,.014,0],[.021,.031,.013,.012,0],[.027,.033,.012,.011,0],[.034,.036,.016,.011,0],[.041,.037,.015,.011,0],[.045,.037,.014,.011,0],[.052,.036,.012,.009,0],[.062,.034,.009,.006,0],[.068,.032,.005,.004,0],[.07,.032,.0003,.0006,0]]
 skinMesh(grid(g,78,196,(u,v,I,J)=>{
  let z=mix(-.145,.07,v),a=u*TAU,y=sample(z,profiles,0,1),w=sample(z,profiles,0,2),h=sample(z,profiles,0,3),o=sample(z,profiles,0,4)
  let dorsal=sin(a),band=sin(z*437+1.83*cos(a)*sin(a)+.63*n2(I*.14,J*.36)),
    shade=(band>.48?1.28:band<-.52?.48:.86)*(.83+.39*hash(I,J)),
    c=dorsal<-.486?0xcbae7f:dorsal<-.27?0x738378:dorsal<.47?0x74634c:dorsal<.729?0x594d38:0xa78449
  if(z>.029)c=dorsal<-.2?0xd7b889:dorsal>.62?0x886f45:0x89724e
  if(z>.021&&z<.031&&abs(cos(a))>.61)c=z<.026?0x252622:0xdec491
  let t=1+.037*n2(I*.59,J*.49)
  return [o+w*cos(a)*t,y+h*sin(a)*t,z,darker(c,mix(shade,.89+.27*hash(I,J),ss(.023,.031,z)))]
 },tan))
 let feet=[]
 for(let k of [-1,1]){
  path(g,0x493931,[[k*.014,.032,.037],[k*.0147,.033,.049],[k*.009,.031,.061],[0,.031,.069]],.00051)
  egg(g,0x6a593f,k*.0136,.041,.046,.0031,.0044,.0052)
  egg(g,0xb89c63,k*.015,.0415,.0468,.0019,.0031,.0038)
  egg(g,0x0e1517,k*.01625,.0416,.047,.0013,.0023,.0024,'wet')
  egg(g,white,k*.0172,.0429,.0479,.00029,.00028,.00032,lit)
  egg(g,0x3e3629,k*.0087,.036,.062,.001,.00067,.0014)
  egg(g,0x47382a,k*.01555,.036,.034,.0013,.0027,.0021)
  for(let i=0;i<21;i++){
   let a=TAU*i/21
   egg(g,darker(0x9e8055,r(.64,1.32)),k*.01596,.041+.00382*sin(a),.046+.00481*cos(a),.000676,.00064,.00096)
  }
  for(let front of [-1,1]){
   let joint=group(g,k*.011,front>0?.024:.019,front*.024)
   let elbow=[k*(front>0?.018:.023),-.014,-front*.012],end=[k*.024,front>0?-.025:-.02,front*.005]
   let a=V(),b=V(),c=V(),c2=V(),line=new T.CatmullRomCurve3([V(0,0,0),V(...elbow),V(...end)])
   skinMesh(grid(joint,12,21,(u,v)=>{
    line.getPoint(v,a);line.getTangent(v,b);c.crossVectors(b,Z).normalize();c2.crossVectors(c,b)
    let radius=(.0056-.00305*v)*(.88+.18*cos(v*TAU*2))
    a.addScaledVector(c,radius*sin(u*TAU)).addScaledVector(c2,radius*cos(u*TAU))
    return [...a.toArray(),sin(v*27)>.54?0x4d4333:0xa58a58]
   },slate))
   egg(joint,0x876947,...end,.0032,.0012,.0026)
   for(let j=0;j<5;j++){
    let u=(j-2)*.528,len=[.0056,.0089,.0114,.0123,.0067][j],
      a=[k*(.024+len*cos(u)),end[1],end[2]+len*sin(u)]
    rod(joint,0xa27d43,end,a,.00064)
    rod(joint,slate,a,[a[0]+k*.0021,a[1]-.00045,a[2]+.0026*sin(u)],.00038)
   }
   feet.push([joint,k*front])
  }
 }
 // Backward-facing keels on the dorsal scales catch only the grazing light.
 let verts=[],cols=[],ix=[]
 for(let j=0;j<53;j++)for(let i=-12;i<=12;i++){
  let z=-.052+j*.00151,a=(i+.5*(j%2))*.112,w=sample(z,profiles,0,2),y=sample(z,profiles,0,1),
    h=sample(z,profiles,0,3),o=sample(z,profiles,0,4),
    c=abs(i)<4?pick([0x977646,0x98814c,0x997536,0xc6a665]):pick([0x625746,0x796748,0x453f2f,0x716349]),
    f=sin(j*.79+.83*sin(3*a))<-.21?.54:1.16,offset=verts.length/3
  for(let [k,l,d] of [[-.062,-.0005,0],[0,.00083,.00004],[.062,-.0005,0],[0,-.00174,.00075]]){
   verts.push(o+(w+d)*sin(a+k),y+(h+d)*cos(a+k),z+l)
   darker(c,f*(.87+220*d)).toArray(cols,cols.length)
  }
  ix.push(offset,offset+1,offset+3,offset+1,offset+2,offset+3)
 }
 skinMesh(mesh(g,geo(verts,ix,cols),golden))
 let grit=local(p,campX,1.535,campZ,31)
 grid(grit,53,61,(u,v)=>{
  let x=(u-.5)*.76,z=(v-.5)*.81
  return [x,-.003+.0019*n2(u*24,v*26)-.007*ss(.255,.386,hyp(x,z)),z,
    darker(0xe0a56c,.88+.24*n2(u*29,v*24)-.6*bell(x+.019, .043)*bell(z-.011,.068))]
 },0xc78c5e,'sand')
 // The coarse sand darkens subtly under the resting animal.
 for(let j=0;j<1453;j++){
  let a=r(-.5,.5),z=r(-.39,.62),d=r(.00042,.006)
  if(abs(a)<.046&&abs(z)<.116)continue
  rock(grit,pick([0x84593c,0x91623f,0xb8824d,0xd6995e,0xcfb681,0xefbe8d]),a,-.004,z,d,d*.76,d*.82,'sand',[r(0,1.6),r(0,1),r(0,2)])
 }
 // The runner breaks cover, pauses at the warm stone, then darts beneath
 // the raised cooler. The outward and return pauses are level with the sand.
 animate(g,t=>{
  let dt=mod(t-44,12),out=ss(.37,1.46,dt),run=ss(3.92,4.77,dt),step=sin(PI*out)+sin(PI*run)
  g.position.set(campX+.016*step*sin(41*t),1.534+.00027*sin(5*t),campZ-.554+.554*out-.554*run)
  g.rotation.y=-.705+.14*sin(3*t)+PI*ss(3.67,3.98,dt)-PI*ss(5.7,6.2,dt)
  g.rotation.x=-.024*sin(4.6*t)
  for(let [f,k] of feet){f.rotation.y=.46*k*step*sin(48*t);f.rotation.z=.11*k*step*cos(48*t)}
 })
}
function campsite(p){
 const g=local(p,campX,1.53,campZ,1140),ground=(x,z)=>height(campX+x,campZ+z)-1.53
 let tents=[[-11,-17,.3,0x239398],[-3.5,-13,.74,0xe27732],[7,-7,-.74,0xdfaf47],[8.5,-1,-1.65,0xd64d26,.72],[8.4,6,-.9,0x319d89],[6,11,-1.36,0xede0b3],[2,-9,.18,0xfad272]]
 for(let [x,z,yaw,c,d] of tents)flyTent(g,x,ground(x,z)-.027,z,yaw,c,d)
 let cooler=0x26646a
 for(let k of [-1,1]){
  for(let j of [-1,1])box(g,patina,j*.349,.074,-.529+k*.174,.046,.303,.046,iron)
  box(g,cream,k*.459,.39,-.53,.027,.064,.277)
 }
 box(g,cooler,0,.355,-.53,.89,.372,.498)
 box(g,0xe0d4b6,0,.558,-.53,.923,.069,.53)
 for(let k of [-1,1]){
  box(g,0x342e28,k*.269,.516,-.247,.057,.142,.021)
  box(g,steel,k*.269,.477,-.233,.039,.065,.017,iron)
 }
 // Canvas cook fly, mess kit, thermos, camp stools and the stove's warm light.
 let stove=group(g,-2.16,0,-2.45)
 for(let k of [-1,1]){
  for(let j of [-1,1]){
   rod(stove,steel,[k*.942,.744,j*.364],[k*.738,.013,-j*.376],.019,iron)
   rod(stove,0xd3cfc7,[k*2.25,-.131,j*1.62],[k*2.25,2.22,j*1.62],.026,iron)
   rod(stove,cream,[k*2.25,2.15,j*1.62],[k*2.93,0,j*2.33],.006)
  }
  box(stove,0x454131,k*.57,.872,0,.576,.157,.516,iron)
  cyl(stove,0xfdaa38,k*.57,.969,0,.178,.033,.178,lit)
  cyl(stove,0xc7bfb2,k*.57,1.083,0,.154,.21,.154,iron)
  cyl(stove,steel,k*.57,1.192,0,.17,.013,.17,iron)
  cyl(stove,coal,k*.57,1.21,0,.043,.037,.043)
 }
 grid(stove,13,12,(u,v)=>[(u-.5)*4.6,2.21+.54*(1-abs(u*2-1))-.106*sin(v*PI),(v-.5)*3.42],0xe09742,cloth)
 for(let j=0;j<8;j++)box(stove,0xa27741,0,.762,(j-3.5)*.109,2.07,.059,.108,'wood')
 for(let i=0;i<6;i++)cyl(stove,pick([0xd4ccc1,0x3a736e,0x457087]),-.12+.12*(i%3),.85,-.21+floor(i/3)*.187,.046,.117,.046,iron)
 for(let j=0;j<5;j++){
  let x=-5.4+.29*j,z=1.71+j*1.53,c=pick(packColors)
  for(let k of [-1,1])for(let m of [-1,1])rod(g,0x57524c,[x+k*.236,.41,z+.29*m],[x-k*.241,ground(x-k*.241,z+.29*m)-.017,z+.29*m],.016,iron)
  box(g,c,x,.418+min(.01,ground(x,z)),z,.58,.042,.59,cloth)
  box(g,c,x-.303,.641,z,.058,.491,.607,cloth,[0,0,.21])
 }
 for(let z of [-5,6])rod(g,0x765135,[3,0,z],[3,1.88,z],.045,'wood')
 let clothes=group(g,3,0,0),rig=[]
 for(let j=0;j<=21;j++)rig.push([0,1.88-.27*sin(PI*j/21),-5+j*11/21])
 path(clothes,rope,rig,.007)
 for(let i=0;i<9;i++){
  let z=i*1.08-4.21,h=1.88-.27*sin(PI*(z+5)/11),c=pick(shirts),w=r(.37,.724)
  let clothLine=grid(clothes,7,9,(u,v)=>[v*.19+.056*sin(u*PI*4+v*2),h-v*.74,z+w*(u-.5)],c,cloth),
    ap=clothLine.geometry.attributes.position,src=ap.array.slice()
  for(let k of [-1,1])box(clothes,cork,0,h+.01,z+k*w*.44,.05,.076,.018,'wood')
  animate(clothLine,t=>{for(let q=0;q<ap.count;q++)ap.array[q*3]=src[q*3]+.15*(h-src[q*3+1])*sin(3.4*t+2*src[q*3+2]+src[q*3+1]*4);ap.needsUpdate=true})
 }
 for(let [x,z] of [[-3.16,-1.38],[-2.01,-3.41],[-.74,-2.92],[2.58,1.19],[3.61,.14],[6.6,4.62],[5.39,6.46],[-7.2,5.7],[-6.96,4.11],[-2.74,6.94],[-9,-14],[-7,-15],[11,-2],[-12,1],[-14,-1],[2.56,-6.3]])backpack(g,x,ground(x,z),z,r(-PI,PI),r(.88,1.02))
 for(let j=0;j<4;j++){
  let s=campS-14+j*8.8,x=bank(s,1)-1.58,z=zz(x,s),q=group(p,x,.128,z)
  rubber(q,[0xe75b25,0xf6af1f,0x3f858b,0xe5702d][j],false)
  rod(p,rope,[x,.43,z+1.4],[x+6.6,height(x+6.6,z)+.22,z],.018)
  animate(q,t=>{q.position.y=.136+.037*sin(3*t+j);q.rotation.set(.018*sin(4*t+j),.55+.055*sin(2*t+j),.035*cos(t*3))})
 }
 // A double line of heel prints leads down the sand slope to the boats.
 for(let j=0;j<31;j++){
  let x=-1.12-j*.627,z=1.16+.39*sin(j*.42)+(j%2?.138:-.13),y=ground(x,z)
  if(y<-1.22)continue
  for(let a=0;a<6;a++)box(g,0xb67143,x+(a-3)*.04,y+.019,z,.029,.018,.113,'sand',[0,0,.12])
 }
 lizard(p)
}

// Weathered, joint-bounded schist blocks. The same irregular cross sections
// are shared by chips at the water line and house-sized stranded blocks.
function riverStoneBank(p){
 let m=[],colors=[],pos=[],idx=[],N=11
 for(let j=0;j<=6;j++){
  let [y,scale]=[[-.94,.14],[-.71,.77],[-.37,.958],[.21,1.03],[.66,.872],[.912,.529],[.994,.053]][j]
  for(let i=0;i<N;i++){
   let a=TAU*i/N,base=j*N+i,next=i+1===N?base+1-N:base+1,
    sc=scale*(.76+hash(i,11)*.41+n2(i*.83,j*.73)*.165),
    x=Math.sign(cos(a))*pow(abs(cos(a)),.77)*sc,z=Math.sign(sin(a))*pow(abs(sin(a)),.747)*sc
   pos.push(x+y*.141,y+.188*x+.13*n2(i,j),z+.12*y)
   colors.push(.72+.32*hash(i,j),.716+.31*hash(i,j),.68+.32*hash(i,j))
   if(j<6)idx.push(base,base+N,next,next,base+N,next+N)
  }
 }
 const rockGeo=geo(pos,idx,colors)
 function addRock(c,x,y,z,w,h,d){
  let a=new T.Object3D
  a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.set(r(-.43,.42),r(-PI,PI),r(-.4,.41));a.updateMatrix()
  m.push([a.matrix,c])
 }
 function end(){
  let m1=new T.InstancedMesh(rockGeo,mat(stone),m.length)
  for(let j=0;j<m.length;j++){
   m1.setMatrixAt(j,m[j][0]);m1.setColorAt(j,new T.Color(m[j][1]))
  }
  m1.computeBoundingSphere();p.add(m1)
 }
 return {addRock,end}
}
function seatedParty(p,delay,c){
 let g=local(p,0,0,0,760)
 rubber(g,c,false)
 for(let k of [-1,1])for(let f of [-1,1]){
  const x=k*.59,z=f*.809,helm=pick([0xffbc13,0xd54123,0xe5e8df]),top=pick([0x195e87,0x2b5753,0x583d41]),color=f>0?0xe05b1c:0xecaf29,tone=pick(skins)
  egg(g,0x3b3731,x,.518,z,.174,.135,.21)
  egg(g,color,x,.832,z,.231,.31,.19)
  egg(g,tone,x,1.249,z+.061,.115,.168,.124)
  egg(g,helm,x,1.337,z+.046,.149,.107,.159)
  for(let h of [-1,1]){
   rod(g,top,[x+.21*h,.976,z],[x+.25*h,.793,z+.09],.076)
   rod(g,tone,[x+.25*h,.793,z+.09],[x+.17*h,.917+.28*(h!==k),z+.33],.052)
   rod(g,0x373337,[x+.092*h,.532,z],[x+.07*h,.53,z+.34],.089)
   rod(g,tone,[x+.07*h,.535,z+.34],[x+.069*h,.224,z+.408],.062)
   rod(g,coal,[x-.16,.89+h*.092,z+.144],[x+.16,.89+h*.092,z+.144],.014)
  }
  rod(g,cork,[x-k*.19,1.179,z+.327],[x+k*.968,-.021,z+.33],.022,'wood')
  egg(g,0xbf5225,x+k*.857,.082,z+.33,.074,.259,.033,'base',[0,0,k*.75])
 }
 animate(g,t=>{
  let {x,y,z,pitch,yaw,roll}=raftState(t,delay)
  g.position.set(x,y,z);g.rotation.set(pitch,yaw,roll,'YXZ')
  flotilla.value[delay===13?0:delay===26?1:2].set(x,z,yaw)
 })
}

// The work room belongs to the trail string. Its long door and the gear pegs
// are west-facing. The hand pump works on an independent stand through the
// floor and feeds a galvanised pail. The valve state survives leaving the room.
const shedX=707,shedZ=3033,oak=0x92603a,pine=0xbd8450,oxblood=0x873e28,paint=0x26736b,linen=0xd8c59e,
 shedWorld=(x,y,z)=>[shedX+z,365.074+y,shedZ-x]
function rimSite(p,x,z,y=365.074){
 let h=local(p,x,y,z,2450)
 h.rotation.y=PI/2
 return h
}
function roof(g,y,w,d,ratio=.4,c=0x704735){
 let len=hyp(w*.5,w*.5*ratio),slope=Math.atan(ratio)
 for(let k of [-1,1]){
  box(g,c,k*w*.25,y+w*ratio*.25,0,len,.169,d,'wood',[0,0,-k*slope])
  for(let z=-d*.5;z<d*.5+.043;z+=.482){
   box(g,0x59473c,k*w*.25,y+w*ratio*.25+.09,z,len,.064,.034,iron,[0,0,-k*slope])
  }
  box(g,oak,k*w*.5,y,0,.124,.273,d,'wood')
  for(let m of [-1,1])box(g,pine,k*w*.25,y+w*ratio*.25,m*d*.5,len,.215,.1,'wood',[0,0,-k*slope])
 }
 rod(g,0xa08160,[0,y+.5*w*ratio,-d*.5],[0,y+.5*w*ratio,d*.5],.136,iron)
}
function handpump(g){
 const h=group(g,-.87,0,-.462),aqua=0x378477,chrome=0xb6afa2,bronze=0xc1924f,seal=0x332422,steel=0x7d8583
 for(let k of [-1,1]){
  for(let j of [-1,1])box(h,0x604532,k*.524,.326,j*.268,.084,.661,.095,'wood')
  box(h,pine,0,.451,k*.266,1.214,.091,.106,'wood')
 }
 for(let i=0;i<5;i++)box(h,0x99582f,0,.691,(i-2)*.142,1.33,.106,.139,'wood')
 // Flanged castings, chipped paint, piston seal, hinged lever and tapered spout.
 for(let [y,rr,hh,c] of [[.776,.164,.052,aqua],[.817,.124,.041,bronze],[.977,.081,.298,aqua],[1.116,.129,.039,seal],[1.134,.147,.034,aqua],[1.282,.116,.29,aqua],[1.402,.124,.046,paint],[1.44,.142,.051,aqua],[1.482,.073,.058,bronze]]){
  cyl(h,c,-.35,y,0,rr,hh,rr,iron)
 }
 for(let i=0;i<8;i++){
  let a=i*PI*.25
  for(let y of [.804,1.166,1.47])cyl(h,chrome,-.35+.122*cos(a),y,.122*sin(a),.012,.017,.012,iron)
 }
 for(let i=0;i<46;i++){
  let a=r(.17,2.94)
  rock(h,pick([0x69422e,0xb37249,0xcd8256]),-.35+.117*cos(a),r(1.16,1.41),.117*sin(a),.009,.004,.008,iron)
 }
 path(h,aqua,[[-.29,1.231,0],[-.136,1.239,0],[.032,1.327,0],[.145,1.332,0],[.177,1.284,0]],.054,iron)
 cyl(h,bronze,.178,1.274,0,.059,.039,.059,iron)
 cyl(h,seal,.178,1.254,0,.044,.009,.044,iron)
 for(let k of [-1,1]){
  rod(h,paint,[-.471,1.342,k*.051],[-.558,1.538,k*.051],.034,iron)
  rod(h,bronze,[-.558,1.539,k*.071],[-.558,1.539,0],.026,iron)
 }
 const arm=group(h,-.558,1.539,0),plunger=group(h,-.352,1.526,0)
 rod(plunger,chrome,[0,-.169,0],[0,.178,0],.023,iron)
 path(arm,aqua,[[.245,.135,0],[.088,.077,0],[0,0,0],[-.21,-.12,0],[-.366,-.313,0],[-.387,-.719,0]],.031,iron)
 rod(arm,0x612d17,[-.386,-.49,0],[-.387,-.705,0],.049,'wood','c')
 for(let y of [-.494,-.699])cyl(arm,bronze,-.386,y,0,.051,.023,.051,iron)
 egg(arm,bronze,.209,.126,0,.051,.047,.041,iron)
 // The pail is open at the top, with a folded rim and its wire bail folded down.
 grid(h,36,5,(u,v)=>[.193+(.127+.03*v)*sin(u*TAU),.75+.272*v,.018+(.127+.03*v)*cos(u*TAU)],steel,iron)
 cyl(h,0x55534b,.193,.753,.018,.126,.013,.126,iron)
 for(let y of [.756,.808,.998,1.022]){
  let q=[],rr=.13+.03*(y-.75)/.272
  for(let i=0;i<=31;i++)q.push([.193+rr*cos(i*TAU/31),y,.018+rr*sin(i*TAU/31)])
  path(h,chrome,q,.007,iron)
 }
 let wire=[]
 for(let i=0;i<23;i++)wire.push([.193+.173*cos(i*PI/22),.984-.071*sin(i*PI/22),.018+.167*sin(i*PI/22)])
 path(h,chrome,wire,.005,iron)
 let flow=group(h,.178,1.251,0),pool=group(h,.193,.772,.018)
 cyl(pool,0x357475,0,0,0,.131,.015,.131,water)
 cyl(flow,0x9fdbda,0,-.5,0,.012,1,.012,water)
 for(let i=0;i<29;i++){
  let a=r(0,TAU),y=r(0,1)
  egg(flow,0xcdeddd,.011*cos(a),-y,.011*sin(a),.004,.017,.003,glass)
 }
 animate(h,t=>{
  let on=operated[4],dur=max(0,t-operatedAt[4]),level=on?ss(.15,4.05,dur):operatedAt[4]<0?0:1-ss(0,2.67,dur),
    lever=on?ss(0,.58,dur):operatedAt[4]<0?0:1-ss(0,.45,dur)
  arm.rotation.z=-.113-lever*(.639+.142*sin(dur*6.1)*ss(4.05,2.6,dur))
  plunger.position.y=1.526-.146*lever
  pool.position.y=.772+.232*level
  pool.scale.set(1+.168*level,1,1+.168*level)
  flow.visible=on&&dur>.25&&dur<4.21
  flow.scale.set(.91+.13*sin(dur*14),1.249-pool.position.y,.9+.17*sin(dur*11))
 })
}
function tackRoom(p){
 const g=rimSite(p,shedX,shedZ),walnut=0x563627
 box(g,0xa16b4d,0,-.139,0,7.44,.167,6.48,stone)
 for(let i=0;i<35;i++){
  box(g,darker(0x936342,r(.75,1.14)),(i-17)*.206,-.036,0,.204,.072,6.417,'wood')
 }
 for(let k of [-1,1]){
  for(let j=0;j<21;j++){
   let y=j*.157+.075
   if(j<6||j>15)box(g,oak,k*3.56,y,0,.217,.158,6.4,'wood')
   else{
    box(g,oak,k*3.56,y,2.14,.217,.158,2.09,'wood')
    box(g,oak,k*3.56,y,-2.15,.217,.158,2.09,'wood')
   }
   box(g,darker(0x97704b,r(.81,1.1)),0,y,3.145,7.22,.151,.16,'wood')
  }
  box(g,0x86a09d,k*3.55,1.71,0,.014,1.56,2.21,glass)
  for(let i=-1;i<=1;i++)box(g,pine,k*3.45,1.73,i*1.076,.13,1.64,.089,'wood')
  box(g,pine,k*3.45,1.75,0,.12,.087,2.25,'wood')
  box(g,walnut,k*3.46,.934,0,.42,.089,2.47,'wood')
  for(let z of [-3.14,-1.07,1.07,3.14]){
   box(g,walnut,k*3.391,1.63,z,.216,3.26,.229,'wood')
   rod(g,pine,[0,4.735,z],[k*3.86,3.183,z],.107,'wood','c')
   rod(g,pine,[k*3.39,2.45,z],[k*2.41,3.16,z],.096,'wood','c')
  }
 }
 for(let i=0;i<36;i++){
  let x=(i-17.5)*.2,h=4.61-abs(x)*.40,base=x>-.6&&x<1.8?2.69:x>-2.85&&x<=-.6?1.03:0
  let c=darker(0x98613b,r(.75,1.17))
  if(base===1.03){
   box(g,c,x,.495,-3.14,.198,1.0,.171,'wood')
   base=2.445
  }
  box(g,c,x,(base+h)*.5,-3.14,.197,h-base,.168,'wood')
 }
 for(let x of [-2.84,-.615,1.825]){
  box(g,walnut,x,1.536,-3.049,.153,3.21,.214,'wood')
 }
 box(g,oak,-1.71,1,-3.044,2.39,.083,.411,'wood')
 box(g,oak,-1.71,2.49,-3.044,2.39,.083,.248,'wood')
 box(g,0x889f9f,-1.715,1.73,-3.138,2.152,1.41,.015,glass)
 for(let x of [-2.11,-1.378])box(g,walnut,x,1.73,-3.056,.048,1.46,.065,'wood')
 box(g,walnut,-1.719,1.738,-3.043,2.21,.047,.107,'wood')
 for(let z of [-3.144,-1.07,1.07,3.124])box(g,walnut,0,3.127,z,7.31,.181,.211,'wood')
 roof(g,3.19,8.13,8.13,.399,0x694337)
 let room=local(g,0,0,0,122)
 handpump(room)
 // Western saddle on timber trestle, blanket, coiled latigo and hanging stirrups.
 const saddle=group(room,1.62,0,-.549)
 saddle.rotation.y=-.64
 for(let k of [-1,1]){
  for(let z of [-.29,.29])rod(saddle,oak,[k*.334,.012,z],[0,.882,z],.054,'wood','c')
  box(saddle,0x23555a,k*.218,.726,0,.077,.577,.868,cloth,[0,0,.29*k])
  for(let j of [-1,1])box(saddle,j===1?0xe2aa58:0xb24723,k*.298,.553+j*.048,0,.087,.037,.878,cloth,[0,0,.29*k])
  egg(saddle,0x793d22,k*.219,.829,.025,.103,.29,.344,'base',[.14,0,k*.33])
  path(saddle,0x3d251c,[[.144*k,1.069,-.011],[k*.364,.69,.056],[k*.369,.361,.128]],.029)
  let stir=[]
  for(let i=0;i<=14;i++)stir.push([.373*k,.342+.102*sin(i*TAU/14),.131+.073*cos(i*TAU/14)])
  path(saddle,0xcf954b,stir,.014,iron)
  for(let i=0;i<8;i++)egg(saddle,brass,.323*k,.866,-.19+.058*i,.011,.012,.012,iron)
 }
 egg(saddle,0x753f22,0,.98,0,.29,.147,.411)
 egg(saddle,0x68351e,0,1.091,.261,.272,.128,.136)
 egg(saddle,0x98562d,0,1.106,-.277,.231,.165,.13)
 cyl(saddle,0x562e22,0,1.278,-.263,.053,.133,.053)
 cyl(saddle,0xa0663e,0,1.354,-.262,.081,.029,.081)
 for(let i=0;i<8;i++){
  let q=[]
  for(let j=0;j<=34;j++)q.push([-.116+.2*cos(TAU*j/34),1.202+.182*sin(TAU*j/34),-.38+.008*i])
  path(saddle,0xe1bc79,q,.009,cloth)
 }
 for(let i=0;i<4;i++){
  let x=2.10+i*.365,s=r(.89,1.17)
  rod(room,brass,[x,2.2,-3.05],[x,2.2,-2.862],.024,iron)
  for(let q of [-1,1]){
   let strap=[]
   for(let j=0;j<=30;j++)strap.push([x+.098*cos(TAU*j/30),2.216-s*(.52+.52*sin(TAU*j/30)),-2.89+q*.03])
   path(room,i%2?oxblood:walnut,strap,.014)
  }
  box(room,brass,x+.079,1.537,-2.837,.048,.078,.024,iron)
 }
 // Warm bulb under a green metal shade. A bench and a stool look through the door.
 for(let x of [-1.67,1.72]){
  rod(room,coal,[x,3.16,-1.08],[x,2.63,-1.08],.015)
  egg(room,0xffca79,x,2.553,-1.08,.104,.138,.104,lit)
  grid(room,26,4,(u,v)=>[x+(.31-.225*v)*sin(TAU*u),2.55+.147*v,-1.08+(.31-.225*v)*cos(TAU*u)],paint,iron)
 }
 box(room,pine,-2.99,.472,.18,.653,.084,2.271,'wood')
 for(let k of [-1,1]){
  box(room,walnut,-2.99,.23,.18+k*.93,.571,.468,.087,'wood')
  for(let j of [-1,1])rod(room,oak,[-2.13+k*.195,.021,.766+j*.185],[-2.13+k*.11,.59,.766+j*.11],.028,'wood')
 }
 cyl(room,pine,-2.13,.594,.766,.255,.083,.255,'wood')
 for(let j=0;j<6;j++){
  box(room,pick([0x7a8a83,0x935237,0xc69666,0x3c584d]),-2.931,.555+j*.094,-.466,.521,.092,.64,cloth,[0,r(-.053,.1),0])
 }
 // The worn threshold, open stable door and arched steel strap hinges.
 for(let j=0;j<7;j++)box(g,0x915231,.1+j*.337,.004,-3.9,.334,.097,1.49,'wood')
 let door=group(g,1.818,0,-3.246);door.rotation.y=-1.64
 for(let i=0;i<12;i++)box(door,darker(0x904d2c,r(.71,1.21)),-.10-.19*i,1.342,0,.189,2.61,.121,'wood')
 for(let y of [.39,2.4])box(door,0x372b27,-1.18,y,.09,2.34,.079,.045,iron)
 rod(door,oak,[-.063,.416,.074],[-2.235,2.354,.074],.076,'wood')
 wranglerGear(room,saddle)
}

// Colter's Desert View ensemble. The tapered shaft is 70 feet high,
// 30 feet wide at grade and 24 feet wide under its flat parapet.
function watchtower(p){
 let g=rimSite(p,towerX,towerZ),detail=local(g,0,0,0,530)
 const kaibab=[0xa87753,0x9c6845,0xb88c63,0xc28d58,0x845739,0xad7851,0xbd936e,0x8f6047,0xd0a376],tf=21.336
 function masonry(cx,Y,H,wide,narrow,courses,kind){
  let R=y=>mix(wide,narrow,cl(y/H))
  for(let j=0;j<courses;j++){
   let y=(j+.5)*H/courses,hh=H/courses,n=kind===0?48:66,step=TAU/n,
    open=kind===0?y>18.9&&y<20.14:kind===1&&y>1.01&&y<3.33
   for(let l=0;l<n;l++){
    let a=step*(l+.5*(j%2)),dx=sin(a),dz=cos(a),cx0=cx+R(y)*dx,
      slit=kind===0&&[4.91,8.66,12.14,15.67].some((f,i)=>abs(y-f)<.421&&cos(6*a+i*1.13)>.943),
      view=open&&(kind===0?cos(10*a+.55)>.22:cos(10*a-.36)>-.79),
      door=y<2.73&&((kind===0&&abs(dx)<.214&&dz>0)||(kind===1&&abs(dx)<.194&&dz>0))
    if(door)continue
    if(view||slit){
     box(detail,0x4e6a6a,cx+(R(y)-.167)*dx,Y+y,(R(y)-.167)*dz,R(y)*step+.02,hh+.012,.044,glass,[0,a,0])
     if(j%4===1)box(detail,0x35211c,cx+(R(y)-.125)*dx,Y+y-hh*.5,(R(y)-.125)*dz,R(y)*step+.03,.049,.075,'wood',[0,a,0])
     continue
    }
    let rr=R(y)-.092+r(-.049,.044),cap=j===courses-1
    box(g,darker(pick(kaibab),cap?1.08:1-.16*ss(5,1,y)),cx+rr*dx,Y+y+r(-.012,.012),rr*dz,
     step*(R(y)+.142),hh+r(.001,.024),cap?.67:r(.386,.538),stone,[r(-.046,.046),a,r(-.021,.02)])
    if(rand()<.29){
     let q=R(y)+r(.16,.246)
     box(detail,pick(kaibab),cx+dx*q,Y+y+r(-.03,.03),q*dz,step*R(y)*r(.35,.96),hh*r(.43,.83),.077,stone,[r(-.08,.08),a,r(-.066,.059)])
    }
   }
  }
 }
 masonry(0,0,tf,4.572,3.6576,83,0)
 masonry(12.07,0,4.61,6.59,6.52,20,1)
 for(let h of [.018,4.05,7.93,11.42,14.931,18.55,20.58]){
  cyl(g,0x4e3729,0,h,0,4.391-.042*h,.141,4.391-.042*h,'wood')
  if(h<19&&h>3.9)for(let i=0;i<12;i++){
   let a=i*PI/6,rr=4.848-.042*h
   rod(detail,0x503226,[0,h-.12,0],[rr*sin(a),h-.12,rr*cos(a)],.117,'wood','c')
  }
 }
 cyl(g,0x88633f,12.07,.003,0,6.52,.11,6.52,stone)
 cyl(g,0xbb956e,12.07,3.771,0,6.47,.138,6.47,stone)
 for(let i=0;i<26;i++){
  let a=i*TAU/26
  rod(detail,0x69412d,[12.07+4.1*cos(a),3.56,4.1*sin(a)],[12.07+6.91*cos(a),3.56,6.91*sin(a)],.112,'wood','c')
  if(i%2===0)rod(detail,oak,[12.07+4.29*cos(a),0,4.29*sin(a)],[12.07+4.29*cos(a),3.67,4.29*sin(a)],.129,'wood','c')
 }
 for(let k of [-1,1])for(let j=0;j<13;j++){
  for(let i=0;i<9;i++)box(g,pick(kaibab),2.65+i*.64,j*.293+.15,3.11*k,.647,.297,.4,stone)
 }
 box(g,0x73452f,5.61,3.84,0,6.27,.277,6.47,'wood')
 box(g,0x73452f,5.67,.087,3.91,6.67,.229,2.43,'wood')
 for(let x of [-.953,.953,10.89,13.25]){
  let z=x>2?6.33:4.421
  rod(detail,0x402918,[x,0,z],[x,2.71,z],.139,'wood','c')
  if(x>0&&x!==10.89)box(g,oak,x-(x>2?1.18:.95),2.76,z,3.23,.233,.57,'wood')
 }
 for(let i=0;i<6;i++){
  let a=2.34+i*.61
  backpack(g,12.07+4.81*cos(a),3.853,4.81*sin(a),.5*PI-a,r(.89,1.055))
 }
 for(let i=0;i<29;i++){
  let x=r(-6,20),z=r(8.65,21)
  if(hyp(x-12,z)<7.44)continue
  if(planted(towerX+z,towerZ-x,.36))z=7.44+.089*i
  person(g,x,.09,z,r(.86,1.07),pick(shirts),pick(skins),r(0,TAU))
 }
 // Break in the old stone wall for a pair of pedestal viewers. The left
 // scope settles behind a visitor at the rail and swings back on its yoke.
 for(let i=0;i<72;i++){
  let z=3014+i*.74,x=693.41+1.7*sin(i*.113),y=height(x,z)
  if(i!==0&&i!==71&&i%7===0)continue
  for(let j=0;j<3;j++)box(p,pick(kaibab),x,y+.112+j*.207,z,.61,.21,.749,stone,[.02,.09*sin(i*.11),.01])
  if(i%3===0)rod(p,0x47342d,[x,y+.55,z],[x,y+1.124,z],.051,iron)
  if(i<71)rod(p,0x544337,[x,y+1.12,z],[693.41+1.7*sin((i+1)*.113),height(693.41+1.7*sin((i+1)*.113),z+.74)+1.12,z+.74],.059,iron)
 }
 for(let j=0;j<3;j++){
  let x=695.46+1.7*sin((3019+7*j-3014)*.113/.74),z=3019+j*7,y=height(x,z)
  cyl(p,0x1e342e,x,y+.063,z,.23,.123,.23,iron)
  cyl(p,0x405951,x,y+.714,z,.067,1.35,.067,iron)
  let h=local(p,x,y+1.44,z,370)
  for(let k of [-1,1]){
   rod(h,0x879497,[-.33,.04,.074*k],[.149,.04,.074*k],.068,iron,'c')
   rod(h,coal,[.148,.042,.074*k],[.216,.042,.074*k],.032,'base','c')
   rod(h,0x143141,[-.344,.04,.074*k],[-.33,.04,.074*k],.057,glass,'c')
  }
  animate(h,t=>{h.rotation.y=.43*sin(.46*t+j);h.rotation.z=.177+.071*sin(.61*t)})
  backpack(p,x+.59,y,z,-PI*.5,.97)
 }
 for(let j=0;j<18;j++){
  let z=r(3018,3064),x=r(696,700)
  if(abs(z-3033)<4.4)x=696+.07*(j%6)
  if(planted(x,z,.12))x-=1.45
  person(p,x,height(x,z),z,r(.84,1.08),pick(shirts),pick(skins),-PI*.5+r(-.35,.42))
 }
 for(let j=0;j<93;j++){
  let z=r(3010,3071),x=r(711,747),y=height(x,z)
  if(abs(x-towerX)<13)continue
  rock(p,pick(kaibab),x,y-.13,z,r(.22,.58),r(.12,.23),r(.27,.7),stone)
 }
}
function pickup(g,x,z,c,rv=false){
 let w=rv?2.35:1.88,h=rv?2.9:1.61,l=rv?7.61:4.64,d=rv?.396:.33
 box(g,coal,x,.368,z,w*.93,.225,l-.16)
 box(g,c,x,.721,z,w,.646,l,rv?'base':iron)
 box(g,c,x,h-.039,z+(rv?0:-.22),w*.88,.124,l*(rv?.985:.494),iron)
 box(g,0x1d3035,x,h*.5+.45,z+(rv?0:-.25),w*.84,h-.995,l*(rv?.986:.54))
 for(let k of [-1,1]){
  box(g,0x9db0ab,x,h*.5+.46,z+(rv?l*.486*k:-.25+l*.27*k),w*.847,h-1.08,.039,glass,[k*(rv?.08:-.334),0,0])
  box(g,c,x,.477,z+l*.5*k,w*.981,.123,.115,iron)
  for(let m of [-1,1]){
   rod(g,coal,[x+w*.39*k,d,z+m*l*.302],[x+w*.525*k,d,z+m*l*.302],d,'base','c')
   rod(g,steel,[x+w*.529*k,d,z+m*l*.302],[x+w*.532*k,d,z+m*l*.302],d*.551,iron,'c')
   box(g,m>0?0xf2d194:0x8d2515,x+w*.333*k,.829,z+l*.504*m,.331,.129,.036,iron)
  }
  box(g,c,x+k*w*.414,h*.5+.465,z,w*.049,h-1,.124,iron)
  box(g,coal,x+k*w*.531,1.214,z+.86,.187,.127,.2)
  if(rv){
   box(g,c,x+.421*w*k,1.94,z,.049,1.88,l-.246)
   for(let j=0;j<3;j++){
    box(g,0x223337,x+.441*w*k,2.122,z+2.74-j*2.46,.072,.564,1.42)
    box(g,0x689492,x+.455*w*k,2.122,z+2.74-j*2.46,.047,.51,1.314,glass)
   }
   box(g,0x417076,x+k*.507*w,.873,z,.029,.15,l*.93)
   box(g,0xd3d5c8,x,2.981,z+k*1.64,1.24,.27,1.03)
  }
 }
}
function lodge(g,x,z,n){
 let w=n*3.58,d=9.67,front=z+d*.5
 box(g,0x79583e,x,.289,z,w+.29,.578,d+.34,stone)
 box(g,0x67432d,x,2.399,z,w,3.802,d,'wood')
 for(let h=0;h<17;h++){
  for(let k of [-1,1])rod(g,darker(0x8d5736,.74+.138*(h%3)),[x-w*.5-.39,.62+.225*h,z+k*d*.5],[x+w*.5+.39,.62+.225*h,z+k*d*.5],.137,'wood','c')
 }
 let r0=local(g,x,4.164,z,2430);r0.rotation.y=PI*.5
 roof(r0,0,d+2.01,w+2.273,.586,0x49564e)
 for(let i=0;i<n;i++){
  let xx=x+(i-(n-1)/2)*3.58
  for(let k of [-1,1]){
   let zz=z+k*d*.5,door=i===floor(n/2)
   box(g,0x402c21,xx,2.307,zz+.132*k,2.352,door?3.56:1.84,.132,'wood')
   for(let a of [-1,1]){
    box(g,0x326064,xx+.53*a,2.33,zz+.221*k,1.013,1.58,.045,glass)
    box(g,pine,xx+1.168*a,2.33,zz+.26*k,.139,1.981,.161,'wood')
    box(g,0x654a2e,xx,2.33+.922*a,zz+.28*k,2.53,.152,.174,'wood')
    rod(g,0xbe9361,[xx+a*1.401,.328,zz+1.84*k],[xx+a*1.401,3.536,zz+1.84*k],.133,'wood','c')
   }
   box(g,0xc29260,xx,2.302,zz+.264*k,2.27,.082,.071)
  }
  if(rand()<.5)backpack(g,xx,.269,front+1.172,0,r(.865,1.01))
 }
 for(let k of [-1,1]){
  for(let i=0;i<8;i++)box(g,darker(0x896049,r(.75,1.127)),x,.16,z+k*(4.86+.28*i),w+.19,.201,.275,'wood')
  box(g,0x524635,x,3.735,z+k*5.833,w+.445,.14,2.864,'wood',[k*.245,0,0])
  box(g,0xb4815b,x+k*(w*.5-.713),4.326,z-.597,1.479,8.658,1.394,stone)
  box(g,0x73503d,x+k*(w*.5-.713),8.72,z-.597,1.575,.212,1.49,stone)
 }
}
function southRim(p){
 let g=group(p,0,365.028,0)
 box(g,0xaa8156,766,.016,3042,118,.058,68,'sand')
 box(g,0x686364,849,.025,3033,68,.061,117,'asphalt')
 box(g,0x716865,816,.021,3089,193,.057,8.66,'asphalt')
 box(g,0x615d5d,909,.026,3015,8.71,.071,156,'asphalt')
 box(g,0x726969,877,.022,2940,71,.061,8.89,'asphalt')
 box(g,0x746563,847,.017,2956,8.26,.051,39,'asphalt')
 for(let z of [2992,3020,3048,3075]){
  for(let j=0;j<19;j++){
   let x=821+j*3.13
   box(g,0xd0bf9c,x,.064,z,.109,.014,6.12)
   if(j<18&&(j<7||j>9)&&rand()<.71)pickup(g,x+1.56,z,pick([0xc1beb7,0x456a71,0x2c3544,0xb44327,0x73533c,0xd8c99c,0x989da3]),z===3075&&j===4)
  }
 }
 pickup(g,874,3005,0xd8ccae,true)
 let vehicle=local(p,0,0,0,700)
 pickup(vehicle,0,0,0xc69958)
 const loop=new T.CatmullRomCurve3([[847,2952],[847,2981],[847,3023],[847,3079],[850,3086],[860,3089],[897,3089],[907,3085],[909,3076],[909,3016],[909,2952],[905,2941],[894,2940],[859,2940],[851,2942]].map(([x,z])=>V(x,365.111,z)),true)
 animate(vehicle,t=>{
  let a=mod(t*.01363,1),dir=loop.getTangentAt(a)
  vehicle.position.copy(loop.getPointAt(a))
  vehicle.rotation.y=atan2(dir.x,dir.z)
 })
 for(let [x,z,n] of [[785,3027,12],[759,3000,6],[759,3072,6],[770,2935,7],[813,2935,7],[783,3139,6],[820,3139,6],[861,3139,6],[931,3000,4],[931,3058,4]])lodge(g,x,z,n)
 for(let j=0;j<1207;j++){
  let x=r(700,977),z=r(2889,3196)
  if(abs(z-3036)<64&&x<918||x<742&&z>2991||abs(z-3139)<12&&x<885||x>737&&x<844&&abs(z-2935)<12||abs(x-908)<7||abs(z-2940)<7||abs(x-930)<12||abs(z-3089)<9||abs(x-845)<6)continue
  scrub(p,x,365,z,r(1.24,5.025),rand()<.064?5:1,1)
 }
 let guests=[]
 for(let j=0;j<67;j++){
  let x=r(733,813),z=r(3039,3062)
  for(let n=0;n<31;n++){
   if(!planted(x,z,.49)&&abs(z-3042)>1.66&&abs(z-3056)>1.66&&!guests.some(([a,b])=>hyp(a-x,b-z)<.876))break
   x=734+77*hash(j*3,n+8);z=3038+24*hash(n*11,j+7)
  }
  guests.push([x,z])
  person(g,x,.051,z,r(.79,1.087),pick(shirts),pick(skins),r(-PI,PI))
 }
 for(let j=0;j<18;j++){
  let x=[737.98,757,741,760,744.02,763,760.86,773.8,764.07,777.06,780.84,782.96,799.61,786.01,812.13,789.02,807.78,798.4][j]+r(-.06,.06),z=3042+14*(j%2)
  cyl(g,0x966e4b,x,.79,z,.723,.099,.723,'wood')
  cyl(g,0x674130,x,.412,z,.114,.83,.117,'wood')
  for(let i of [-1,1])box(g,0xb18655,x,.477,z+i*.98,1.58,.108,.36,'wood')
  for(let k of [-1,1])for(let i of [-1,1])box(g,0x614532,x+k*.51,.244,z+i*.98,.117,.488,.277,'wood')
 }
}

function ravens(p){
 const feathers=0x25222a
 for(let j=0;j<7;j++){
  let x=j<2?696+j*1.71:j===2?-65:j===3?701:bank(2830+j*10,-1)-6,
    z=j<2?3044+j*1.69:j===2?3176:j===3?3034:2830+j*10,
    y=height(x,z),h=local(p,x,y,z,337),head=group(h,0,.238,.123)
  h.rotation.y=1.17*j
  egg(h,feathers,0,.178,0,.098,.131,.173,cloth,[-.34,0,0])
  egg(head,0x1c2029,0,.011,.038,.076,.073,.072)
  egg(head,0x383b42,0,.014,.133,.022,.021,.068)
  for(let k of [-1,1]){
   let wing=0x1d2330
   egg(head,coal,k*.061,.028,.062,.009,.009,.012,'wet')
   egg(h,wing,k*.062,.186,-.06,.048,.091,.198,cloth,[-.45,0,0])
   egg(h,feathers,.023*k,.173,-.219,.038,.022,.122,cloth,[.067,-k*.12,0])
   rod(h,0x3a3032,[.045*k,.121,.015],[.042*k,.008,.014],.008)
   for(let a of [-1,1])rod(h,0x362d2e,[.042*k,.009,.014],[k*.037+a*.021,.002,.072],.004)
  }
  animate(h,t=>{
   let lift=sin(PI*cl((mod(t+3.36*j,8)-2.7)*2.2)),peck=pow(abs(sin(t*1.43+.73*j)),13)
   h.position.y=y+.133*lift
   h.rotation.x=.487*peck
   head.rotation.y=.86*sin(t*1.31+j)
   head.rotation.x=.29*peck
  })
 }
}

// The arrival yard reads through the open stall, beyond the working pump.
function wranglerGear(g,saddle){
 const oldSeed=seed;seed=9816741
 for(let i=0;i<4;i++){
  let x=-5.41+i*2.69,z=-8.728
  rod(g,0x775337,[x,-.201,z],[x,1.224,z],.109,'wood','c')
  if(i===3)continue
  rod(g,pine,[x-.05,1.048,z],[x+2.73,1.048,z],.117,'wood','c')
  rod(g,oak,[x-.05,.43,z],[x+2.73,.43,z],.078,'wood','c')
  rod(g,coal,[x,1.063,z+.104],[x,1.063,z+.139],.027,iron,'c')
 }
 mule(g,4,true)
 path(g,rope,[[1.393,1.449,-7.192],[1.58,1.153,-7.44],[1.75,.93,-7.82],[1.941,.881,-8.234],[2.052,1.157,-8.75],[2.157,1.014,-8.842],[2.211,.912,-8.668]],.012,cloth)
 for(let i=0;i<7;i++){
  let q=[]
  for(let j=0;j<=24;j++){
   let a=TAU*j/24
   q.push([2.238+.129*cos(a)+i*.014,.734+.434*sin(a),-8.561-.139*pow(max(0,sin(a)),4)+.007*i])
  }
  path(g,rope,q,.009,cloth)
 }
 for(let [x,z,h] of [[-5.21,-6.75,2.33],[3.75,-7.18,2.31],[-3.24,-8.19,1.37],[-3.047,-5.21,.78]]){
  scrub(g,x,-.071,z,h,6,1)
  for(let j=0;j<9;j++)rock(g,pick([0xae7040,0x825943,0x996338]),x+r(-.84,.84),-.05,z+r(-.74,.74),r(.1,.31),r(.08,.17),r(.099,.37),stone)
 }
 // Reeds in the worn door runner fray where the boots turn.
 let runner=group(g,.54,.012,-1.158);runner.rotation.y=-.048
 for(let j=0;j<119;j++){
  let k=j%37,c=k===1||k===4||k===13||k===23||k===30?0xdeba7a:k<9?0x943e28:k<18||k>24?0x2d5255:0x70402d
  box(runner,darker(c,r(.74,1.14)),r(-.011,.011),0,(j-59)*.025,1.394,.012,.0254,cloth)
 }
 for(let j=0;j<84;j++)for(let k of [-1,1]){
  let x=-.68+j*.0164
  rod(runner,rope,[x,.002,1.476*k],[x+r(-.018,.018),-.004,k*r(1.529,1.623)],.0054,cloth)
 }
 // Steel shoe blanks hung from the lintel, nail holes inset into the flats.
 for(let j=0;j<5;j++){
  let x=-2.58+.416*j,z=-2.944,y=2.776,q=[]
  for(let i=0;i<=24;i++){
   let a=PI*(.753+i/16)
   q.push([x+.073*cos(a),y+.1*sin(a),z])
   if(i%3===0)egg(g,coal,x+.073*cos(a),y+.1*sin(a),z+.014,.005,.005,.003,iron)
  }
  path(g,j===1?0x874a31:0x55524d,q,.016,iron)
  rod(g,brass,[x,y-.077,-3.061],[x,y-.077,z+.035],.007,iron,'c')
 }
 // A brush, tin of saddle soap and a rubbed patch around the pail.
 for(let i=0;i<22;i++){
  let a=r(0,TAU),d=r(.168,.221)
  egg(g,0x754330,-.677+d*cos(a),.744,-.444+d*sin(a),r(.009,.035),.0015,r(.012,.039),'wet')
 }
 let brush=group(g,-1.3,.744,-.208);brush.rotation.y=.157
 for(let i=0;i<20;i++)for(let j=0;j<6;j++)
  rod(brush,pick([0x683e24,0xd19554,0x583724]),[(i-10)*.009,.002,(j-3)*.011],[(i-10)*.008,.042,(j-3)*.01],.004,cloth)
 egg(brush,0xcc7836,0,.048,0,.111,.021,.048,'wood')
 path(brush,harness,[[-.084,.056,0],[-.064,.088,0],[.023,.094,0],[.066,.083,0],[.08,.055,0]],.011)
 for(let [y,c,w,h] of [[.782,0xd79141,.062,.072],[.79,0xdbbc77,.063,.029],[.82,paint,.065,.021]])cyl(g,c,-1.437,y,-.416,w,h,w,iron)
 for(let k of [-1,1]){
  for(let i=0;i<27;i++){
   let z=-.4+i*.031
   path(saddle,i%4===2?cork:0xb76636,[[k*.311,.469,z],[k*.321,.431,z+.003],[k*.318,r(.368,.413),z+r(-.014,.014)]],.006,cloth)
  }
  for(let i=0;i<29;i++){
   let a=PI*i/28
   egg(saddle,0xd5a364,k*.284*cos(a),1.095+.116*sin(a),.335+.031*sin(a),.004,.004,.006)
  }
 }
 seed=oldSeed
}

// The courtyard follows an irregular line of low Kaibab stone. Breaks in
// the planting leave the drinking fountain, horse yard and optics accessible.
const bedsAtRim=[
 [711,3065,5.1,7.1,4.44],[721.56,3071.1,4.1,2.78,3.18],[714.29,3044.6,2.48,2.69,1.41],
 [710.3,3017.4,7.2,4.3,5.88],[728.27,3017.7,7.11,4.76,4.91],[743.8,3030,4.8,7.7,5.81],
 [751,3040.7,6.92,2.95,4.4],[770.9,3047.4,7.09,4.13,4.87],[790.6,3040,6.06,2.65,3.6],
 [803.8,3047.3,4.57,2.24,3.3],[814.73,3058.5,3.81,7.68,4.3],[801.9,3068.3,9.57,5.65,5.31],
 [779.8,3070.9,8.16,3.7,4.12],[744.86,3063,4.54,5.13,4.34],[729.6,3069,4.07,2.16,1.63],
 [702.72,3050,3.2,5.83,3.18],[699.2,3012.35,2.4,4.56,2.58],[700.3,3065.16,3.4,5.17,4.5]
]
function planted(x,z,pad=0){
 return bedsAtRim.some(([a,b,w,d])=>sq((x-a)/(w+pad))+sq((z-b)/(d+pad))<=1.22)
}
function courtyard(p){
 const g=local(p,756,365.071,3040,1100),seedSave=seed
 seed=32472
 function juniper(x,y,z,h){
  let leaf=[0x2c462e,0x2d4c37,0x415738,0x405536,0x536038],bark=0x60412e
  const q=[x+.11*h,y+.266*h,z+.07*h],joint=[x+.035*h,y+.49*h,z+.13*h]
  rod(g,bark,[x,y-.14*h,z],q,h*.059,'wood','c')
  rod(g,0x7b5334,q,joint,h*.048,'wood','c')
  for(let j=0;j<10;j++){
   let t=TAU*j*.3821,a=h*r(.31,.526)*sqrt(1-j/11),
    b=[x+a*cos(t),y+h*(.27+j*.048)+r(-.04,.08)*h,z+a*sin(t)],n=[b[0],b[1]+.149*h,b[2]]
   rod(g,bark,j<4?q:joint,b,h*.023,'wood','c')
   rod(g,0x664430,b,n,h*.018,'wood','c')
   for(let k=0;k<8;k++){
    let w=r(.074,.184)*h,A=TAU*k/7,s=k?1:0
    rock(g,darker(pick(leaf),r(.68,1.34)),n[0]+.147*h*s*cos(A),n[1]+r(-.074,.11)*h,n[2]+.148*h*s*sin(A),w*1.21,w*.93,w,'leaf',[r(-.59,.43),A,r(-.56,.56)])
   }
  }
 }
 for(let [a,b,w,d,h] of bedsAtRim){
  let x=a-756,z=b-3040,y=(a<707?-.06:0)
  let section=TAU*r(0,1),edge=t=>1+.063*sin(5*t+section)+.036*sin(12*t)
  grid(g,54,7,(u,v)=>{
   let t=u*TAU,x1=w*v*edge(t)*cos(t),z1=d*v*edge(t)*sin(t)
   return [x+x1,y+.144*(1-v*v)+.031*noise(x1*.88,z1*.91),z+z1,darker(0x995b35,.69+.49*noise(x1*.75,z1*.71))]
  },clay,'sand')
  let m=Math.ceil(PI*(w+d)/.55)
  for(let j=0;j<m;j++){
   let t=TAU*j/m,x1=w*edge(t)*cos(t),z1=d*edge(t)*sin(t),yaw=atan2(-w*sin(t),d*cos(t))
   rock(g,pick([0xb38a69,0xb07956,0x855638,0xb16e4a]),x+x1,y+r(.035,.116),z+z1,r(.15,.27),r(.13,.285),r(.33,.483),stone,[r(-.28,.24),yaw,r(-.21,.13)])
  }
  juniper(x,y+.07,z,h)
  if(h>3.51)juniper(x-.52*w,y+.061,z+.27*d,h*.62)
  for(let j=0;j<18;j++){
   let a=r(0,TAU),q=r(.25,.84),x1=x+w*q*cos(a),z1=z+d*q*sin(a),yy=y+.13*(1-q*q)
   if(j%4===0)yucca(g,x1,yy,z1,r(.32,.81))
   else if(j%4===1)scrub(g,x1,yy,z1,r(.31,.89),2)
   else rock(g,pick([0x945d3c,0xb18157,0x996844]),x1,yy+.037,z1,r(.17,.44),r(.11,.36),r(.19,.42),stone,[.24,a,0])
  }
 }
 // Restrained log-and-stone shade structures at the picnic tables.
 for(let [x,z] of [[741,3042],[760,3056],[786,3056]]){
  x-=756;z-=3040
  for(let k of [-1,1]){
   for(let m of [-1,1]){
    box(g,0xaa7855,x+4.37*k,.334,z+1.68*m,.491,.72,.496,stone)
    rod(g,oak,[x+4.37*k,.623,z+1.68*m],[x+4.37*k,2.62,z+1.68*m],.133,'wood','c')
    rod(g,oak,[x+4.37*k,1.9,z+1.68*m],[x+3.74*k,2.564,z+1.68*m],.086,'wood','c')
   }
   box(g,0x674532,x,2.641,z+1.68*k,9.42,.196,.184,'wood')
  }
  for(let j=0;j<28;j++)rod(g,0x905834,[x-4.69+.35*j,2.804,z-2.26],[x-4.69+.35*j,2.804,z+2.26],.089,'wood','c')
  for(let j=0;j<5;j++)box(g,0x926d4b,x,2.917,z-1.91+j*.94,9.77,.073,.747,'wood')
 }
 // The deck windows are recessed into their masonry headers.
 for(let i=0;i<10;i++){
  let a=TAU*i/10-.055,v=sin(a),w=cos(a)
  for(let side of [-1,1]){
   box(g,0x422d23,-33+3.73*v+side*.611*w,19.53,10+3.73*w-side*.611*v,.094,1.31,.097,'wood',[0,a,0])
   box(g,0x71452e,-33+3.93*v,19.52+side*.668,10+3.93*w,1.45,.124,.382,'wood',[0,a,0])
  }
 }
 // A short series of broad stone steps at the east-facing entry.
 for(let j=0;j<3;j++)
  for(let i=0;i<8;i++)box(g,0xab774f,-28.32+j*.327,.094-j*.043,8.653+i*.37,.332,.172,.369,stone)
 // Larger juniper thickets break up the plateau beyond the plaza.
 for(let i=0;i<930;i++){
  let x=r(686,951),z=r(2856,3198)
  if(z>2990&&z<3083&&x<818||x>812&&x<889&&z>2964&&z<3106||x<704&&z>3000&&z<3075||abs(z-2938)<11||abs(x-847)<9||abs(x-909)<9||abs(x-930)<14||abs(z-3139)<12||abs(z-3089)<8||noise(x*.031,z*.049)<.423)continue
  let y=height(x,z)
  if(x>719&&x<743&&z>3090)continue
  scrub(g,x-756,y-365.161,z-3040,r(1.5,5.41),x<775&&z<3001?4:1,1)
 }
 seed=seedSave
}

// A short, high-rocker creek boat ferries across the near tongue, then
// slips downriver to the left of the string. The paddler plants alternating
// blades and edges the boat into the curl.
function kayak(p){
 let backup=seed
 const g=local(p,0,0,0,740),poppy=0xe92c16
 longitudinal(g,[[-1.263,.185,.019,.032],[-1.11,.132,.114,.082],[-.92,.066,.221,.143],[-.63,.044,.289,.162],[-.39,.033,.331,.177],[-.09,.027,.354,.191],[.17,.037,.337,.21],[.42,.04,.312,.193],[.661,.053,.276,.187],[.88,.084,.206,.162],[1.12,.146,.119,.099],[1.259,.216,.043,.065],[1.293,.245,.003,.032]],poppy,'base',25)
 for(let i of [-1,1]){
  let line=[]
  for(let j=0;j<24;j++){
   let t=j/23,z=mix(-1.18,1.16,t),w=.359*pow(sin(t*PI),.61)
   line.push([i*w,.081+.101*pow(abs(t-.5)*2,3),z])
  }
  path(g,0xa21e18,line,.012)
  rod(g,coal,[i*.078,.211,1.052],[i*.074,.255,1.146],.012)
  rod(g,coal,[i*.076,.211,1.052],[-i*.073,.211,1.052],.011)
  path(g,0x382325,[[i*.176,.204,-.63],[i*.136,.232,-.72],[i*.091,.209,-.881]],.014)
  rod(g,0xf9c562,[i*.1,.255,.558],[i*.085,.243,.844],.022)
 }
 egg(g,coal,0,.194,-.072,.286,.089,.483,'base')
 egg(g,0x353435,0,.233,-.108,.205,.114,.295,cloth)
 let f=boater(g,0,.174,-.117,0x134886,0xb16b41,0x118a98,0xffad17,1823)
 const paddle=group(g,0,.61,.261)
 rod(paddle,0x2d2a24,[-.976,0,0],[.976,0,0],.018,'base','c')
 for(let k of [-1,1]){
  grid(paddle,13,14,(u,v)=>{
   let a=u*TAU,d=.105*pow(sin(PI*v),.62)*(.69+.63*v)
   return [(v*.453+.572)*k,d*cos(a),.023*sin(a)+.033*v*v,v<.31?0xf2c352:0xe15b24]
  },poppy)
  f.leg(k,[k*.126,.858,.343],[k*.088,.835,.698],-.18)
 }
 animate(g,t=>{
  let off=t-47.42,d=off<19?4.21*off:79.99+86*(1-exp(-4.21*(off-19)/86)),s=3196+d,
    x=river(s)-6.1+.57*sin(.71*t)-2.19*sin(d*.037)*ss(42,91,d),z=zz(x,s),
    yaw=atan2(river(s+2)-river(s-2),4)+.21*cos(t*.71)+.41*bell(d-18.3,6),
    pitch=atan2(wave(x,z-.64)-wave(x,z+.64),1.28),stroke=t*4.83,load=sin(stroke),turn=cos(stroke)
  creekBoat.value.set(x,z,yaw)
  g.position.set(x,wave(x,z)+.056,z)
  g.rotation.set(pitch,yaw,-load*.099-.283*bell(d-19.3,3.6),'YXZ')
  f.root.rotation.set(.142+.05*sin(2*stroke),.26*turn,-.13*load,'YXZ')
  f.root.position.set(0,.174,-.117).sub(V(0,.92,0).applyQuaternion(f.root.quaternion))
  f.head.rotation.set(-.112,-.16*turn,.087*load)
  paddle.position.set(-.089*load,.577+.058*cos(2*stroke),.284)
  paddle.rotation.set(.33*turn,.371*turn,.89*load,'YXZ')
  for(let k of [-1,1]){
   let point=V(.34*k,0,0).applyQuaternion(paddle.quaternion).add(paddle.position).sub(f.root.position).applyQuaternion(f.root.quaternion.clone().invert())
   f.arm(k,[k*.344,1.211+.188*load*k,.093],point.toArray(),.51*k)
  }
 })
 seed=backup
}

// A worn path links the last switchback to the service-road crossing and
// the overlook. Its low parapet opens where the iron trail register hangs.
function trailhead(p){
 const oldSeed=seed;seed=38452641
 const g=local(p,735,365,3138,1390),top=trailAt(3312,10),
   track=new T.CatmullRomCurve3([[top[0],top[2]],[767.72,3223.6],[761.8,3223.7],[755.4,3218.6],[749.3,3203.1],
   [738.7,3192.4],[731.3,3175.9],[726.8,3151.1],[729.3,3132.5],[727.6,3121.85],[730.86,3108],[730.11,3092],[730.21,3084.8],
   [734.64,3075.2],[736.13,3066.66],[734.55,3058.1]].map(([x,z])=>V(x-735,0,z-3138)))
 const N=370
 function point(q,margin){
  let t=track.getPointAt(q),v=track.getTangentAt(q),x=t.x+margin*v.z,z=t.z-margin*v.x
  let y=height(x+735,z+3138)-365
  if(z<69)y=.075
  return [x,y+.022,z]
 }
 for(let [i0,i1] of [[0,284],[284,N]]){
  grid(g,5,i1-i0,(u,v,I,J)=>{
   let t=mix(i0,i1,v)/N,a=(u-.5)*2,arr=point(t,a*(1.41+.21*n2(61*t,23)))
   return [...arr,darker(0xdbaa76,.86+.14*n2(I,3*J)-.31*sq(a))]
  },cork,'sand')
 }
 for(let i=1;i<N;i++){
  let t=i/N
  for(let k of [-1,1]){
   let a=point(t,k*1.421)
   if(abs(a[2]+49)<5)continue
   rock(g,pick([0xa87648,0x906644,0x764f3e,0xad7b4a]),...a,r(.13,.28),r(.073,.198),r(.17,.41),stone,[r(-.14,.16),r(-.3,.4),r(-.2,.14)])
   if(i%17===0){
    let b=point(t,k*r(2.18,3.61))
    yucca(g,...b,r(.29,.811))
   }
  }
  if(i%54===18){
   let [x,y,z]=point(t,.24),v=track.getTangentAt(t)
   backpack(g,x,y,z,atan2(v.x,v.z),r(.91,1.03))
  }
 }
 for(let i=0;i<9;i++)box(g,0xd7ceb0,-4.94,.117,-52.86+i*.937,3.09,.023,.298,'asphalt')
 let post=group(g,-7,.113,-43.3)
 for(let k of [-1,1])rod(post,0x5f3825,[k*.51,-.14,0],[k*.51,1.69,0],.071,'wood','c')
 box(post,0x513323,0,1.238,0,1.052,.818,.101,'wood')
 box(post,0xd0b27d,0,1.244,-.054,.925,.698,.013,cloth)
 let line=[]
 for(let i=0;i<34;i++)line.push([-.33+.021*i+.047*sin(i*.44),1.37-.0086*i+.083*sin(.78*i),-.068])
 path(post,0x953d21,line,.008)
 for(let a of [-1,1])box(post,0x574331,0,1.72,a*.114,1.373,.082,.28,'wood',[a*.43,0,0])
 seed=oldSeed
}

const views={
 match:[[4,50,3340],[21,46,3028],47.35,47.42],
 back:[[758.71,384.84,3078.66],[700,373.1,3034],51,44.7],
 tower:[[707,371.1,3021.63],[722,375.7,3045.4],54,48.6],
 village:[[808,368.9,3055],[779,369,3033],48,47.23],
 high:[[225,688,3597],[-25,122,2437],61,44.4],
 inside:[shedWorld(-.303,1.56,2.28),shedWorld(.021,1.37,-.49),55,47.17],
 pump:[shedWorld(-.359,1.32,.975),shedWorld(-.96,1.217,-.45),42,47.3],
 camp:[[campX-13,5.3,campZ+9],[campX,2.15,campZ-1],55,46.3],
 macro:[[campX+.14726,1.60602,campZ+.181092],[campX+.004,1.562,campZ-.019],34.41,46.75],
 spire:[[115.03,326.72,2870.32],[111.178,321.89,2867.177],30,63],
 ledge:[[241.91,282.32,2654.76],[239.24,279.123,2651.525],25,45],
 kayak:[[-3,1.84,3198.52],[-6,.42,3196],49,47.42],
 shadow:[[1.5,7.1,3220],[-.4,.15,3218.1],52,47.78],
 front:[[-3.25,2.35,3224.7],[0,1.1,3218.8],42,47.45],
 street:[[68.31,40.07301,3220.46],[68.55,39.2,3216.4],55,45.43],
 mule:[[66.36,39.28,3214.48],[68.8,39.08,3216.3],41,45.69],
 action:[[5.2,4,3222.2],[0,1,3219],43,47.6]
}
register(4,{ground:false,ocean:false,height,seaColor:0x128579,views,keys:routeKeys,interact:'Work the tack-room hand pump',
 build(p){
  canyon(p)
  ravens(p)
  watchtower(p);southRim(p);courtyard(p)
  tackRoom(p)
  campsite(p)
  for(let i=0;i<3;i++)condor(p,i)
  trailLife(p)
  whitewater(p);kayak(p)
  escarpment(p);wild(p)
  colorado(p)
  bridge(p);pathwork(p);trailhead(p)
  // Rebuild only the two adjacent survey rows when a walker needs them.
  cache[0].length=cache[1].length=0
 }
})
})();
