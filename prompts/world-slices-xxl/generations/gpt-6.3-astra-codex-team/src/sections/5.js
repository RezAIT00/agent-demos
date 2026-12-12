;(()=>{
// Marigold passage. Relative metres from the vertical axis through the pool.
const O=3584, A5=(x,y,z)=>[x,y,O+z], B5=(x,y,z)=>[-x,-y,O+z]
const shade=(c,s)=>new T.Color(c).multiplyScalar(s)
const V5=`
varying vec3 P,N,C,R;
void main(){
 vec4 v=vec4(position,1.);vec3 n=normal;
 #ifdef USE_INSTANCING
 v=instanceMatrix*v;
 mat3 im=mat3(instanceMatrix);
 n=im*(n/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
 C=instanceColor;
 #else
 C=color;
 #endif
 N=normalize(n);P=v.xyz;R=P-(vec4(cameraPosition-modelMatrix[3].xyz,0.)*modelMatrix).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*v;
}`
const F5=`
uniform sampler2D seedTex;
uniform float tm;
varying vec3 P,N,C,R;
float f(vec2 p){return texture2D(seedTex,p/512.).g;}
float grain(vec2 p){return .44*f(p)+.26*f(p*2.52)+.18*f(p*6.76)+.12*f(p*14.65);}
float sq(float x){return x*x;}
`
function mineral(){
 return new T.ShaderMaterial({uniforms,vertexColors:true,side:T.DoubleSide,vertexShader:V5,fragmentShader:F5+`
 void main(){
  vec3 d=normalize(R),n=normalize(N);if(dot(n,d)>0.)n=-n;
  vec2 u=vec2(P.x+P.z*.679,P.y-P.z*.122);
  float a=grain(u*vec2(1.15,2.37)),b=grain(u*vec2(.14,.3)),g=grain(u*vec2(43.,56.));
  n=normalize(n+.24*vec3(g-.5,a-.5,f(u*91.)-.5));
  float sun=max(0.,dot(n,normalize(vec3(-.72,.97,.34))));
  float cut=1.-smoothstep(.04,.16,distance(fract(u.y*3.07+.1*b),.0));
  float scale=.13+.54*b+.37*a+.93*g-.14*cut;
  float open=smoothstep(-24.,12.,P.z);
  if(P.y>0.&&P.y<20.4&&P.z<11.&&P.x<12.){
   float j=floor(P.y/2.04);
   bool ret=P.x+4.<P.z;
   float xx=ret?P.z-4.:P.x;
   float pos=abs(mod(xx-j*3.12+3.12,6.24)-3.12);
   float shadow=clamp((1.-pos/3.12-fract(P.y/2.04))*6.,0.,1.);
   float facet=step(.0,mod(xx-j*3.12+3.12,6.24)-3.12);
   float offs=(ret?P.x+4.:P.z)+1.52*j+6.;
   scale*=mix(.44,1.,smoothstep(-.94,.19,offs))*(1.-.42*facet*shadow)*(1.-.17*exp(-31.*abs(fract(P.y/.17)-.15)));
  }
  float cool=exp(-.019*abs(P.x-7.)-.34*abs(P.y));
  float shaft=sq(P.x-.46*P.y+5.+.1*P.z);
  float lit=(.28+1.81*exp(-.011*shaft))*(.64+.63*open);
  float wet=exp(-1.8*max(0.,abs(P.y)-.13));
  vec3 c=C*scale*(vec3(.25,.265,.31)*(.73+.28*n.y)+lit*sun*vec3(1.14,.84,.52)+cool*vec3(.0,.51,.4)*(.8-.43*n.y));
  c*=1.-.46*wet;
  c+=wet*.065*pow(1.-abs(dot(d,n)),3.)*vec3(.55,1.,.9);
  float q=mix(.58,1.,smoothstep(-21.,-1.,P.z));
  c*=q;
  gl_FragColor=vec4(mix(c,vec3(.46,.55,.62),1.-exp(-.00016*length(R))),1.);
 }`})
}
function cavern(p,mat5){
 const edge=a=>1+.037*sin(5*a)+.045*sin(9*a)+.028*cos(16*a)+.015*sin(33*a)
 const rim=(a,f=0)=>{
  let x=cos(a),y=sin(a),d=edge(a)
  return [x*d*(33+f),y*d*((y>0?32:22)+f)+1]
 }
 let face=grid(p,312,82,(s,t)=>{
  let a=TAU*s,[x,y]=rim(a),scale=min(110.1/max(.01,abs(x)),70.1/max(.01,abs(y)))
  x*=mix(1,scale,t);y*=mix(1,scale,t)
  let h=y+.056*x+2.9*sin(x*.072)+noise(x*.087,y*.068)*3,n=noise(x*.4,y*.92),fine=noise(x*2.48,y*4)
  let z=15.85-x*x/7170-.76*noise(x*.63,y*.73)-2.2*(1-n)*sin(t*PI)-1.8*(1-t)**3
  let c=y>0?(h<5?0x835034:h<14?0xca8851:h<19?0xe9bb7c:h<29?0x985734:h<42?0xd09860:h<48?0xaa583a:h<63?0xe0ae73:0x8b4c35):(h<-42?0x554344:h<-27?0xd2b17c:h<-15?0x90826a:0xa68c60)
  return [x,y,z,shade(c,(.37+.55*n+.38*fine+.19*sin(h*4))*1.29)]
 },0,stone);face.material=mat5
 let passage=grid(p,264,38,(u,v)=>{
  let [x,y]=rim(u*TAU,1.3*noise(u*159,v*6)-1.86*sin(v*PI))
  return [x,y,14.81-v*61,shade(y>6?0x93664a:0x71634d,.23+noise(u*98,v*13))]
 },0,stone);passage.material=mat5
 grid(p,110,88,(u,v)=>[82*u-41,64*v-26,-44+noise(u*12,v*16)*3,shade(0x34413c,.17+noise(u*22,v*22))],0,stone)
 for(let j=0;j<1610;j++){
  let a=r(0,TAU),[x,y]=rim(a,r(.05,5)),s=r(.22,1.59),z=r(9.2,14.1)
  rock(p,pick(y>0?[0xaa7355,0x78412e,0xa58862,0xd09666]:[0x51483f,0x716148,0x786464,0x5e5a50]),x,y,z,s*1.5,s*r(.45,1.16),s*1.52,stone,[r(0,1),r(0,1),a*.29])
 }
 for(let j=0;j<2700;j++){
  let a=r(0,TAU),[x,y]=rim(a,r(1,24)),s=r(.025,.26)
  rock(p,pick([0x714333,0xc5a672,0x874121,0xa47962]),x,y,15.11-x*x/7170,s*1.5,s*.49,s,stone,[.32,a,.1])
 }
}
// Freestanding returns with alternating paired stair flights. All stonework shares a single draw.
function baori(p,m){
 let blocks=[],col=[],o=new T.Object3D
 function slab(c,x,y,z,w,h,d,ret=false){
  o.position.set(ret?z-4:x,y,ret?x+4:z)
  o.scale.set(ret?d:w,h,ret?w:d);o.updateMatrix()
  blocks.push(...o.matrix.elements);new T.Color(c).toArray(col,col.length)
 }
 const sand=()=>shade(pick([0xcf9865,0xd6a672,0xc89762,0xddae7b,0xc98e60,0xdba570]),r(.85,1.15))
 for(const ret of [false,true]){
  for(let j=0;j<10;j++){
   let y=2.04*j,z=-6-j*1.52,first=-10-j*1.52,last=ret?7:12
   if(!ret)slab(0x935c37,first-1.14,y+1.018,z-1.19,2.38,2.037,2.41)
   let half=(last-first)*.5
   slab(0x764433,first+half,y+1,z-3.19,half*2,2.08,4.32,ret)
   // Face-dressed blocks behind the flights, deliberately uneven joints.
   for(let h=0;h<6;h++){
    let xx=first
    while(xx<last-.002){
     let w=min(last-xx,r(.47,1.17))
     slab(shade(sand(),.57),xx+w*.5,y+h*.34+.168,z-.986,w-.009,.331,.151,ret);xx+=w
    }
   }
   for(let x=first;x<last;x+=1.07){
    slab(sand(),x+.53,y-.1,z-.43,1.06,.216,1.46,ret)
    slab(shade(0x95603f,.7),x+.53,y-.244,z-.48,1.066,.076,1.445,ret)
   }
   let pitch=6.24,off=(j%2)*pitch*.5
   for(let b=-6;b<4;b++){
    let cx=off+b*pitch
    for(let k of [-1,1])for(let i=0;i<12;i++){
     let x=cx+k*(i+.5)*.26,h=(12-i)*.17
     if(x<first-.03||x>last+.03)continue
     slab(shade(sand(),.69),x,y+h*.5-.017,z-.45,.261,h-.035,1.19,ret)
     slab(sand(),x,y+h-.047,z-.43,.26,.095,1.254,ret)
     slab(shade(0xb1764f,.47),x,y+h-.137,z+.14,.259,.06,.066,ret)
    }
    if(!ret&&cx>first&&cx<last&&j%2===0){
     slab(0x62351f,cx,y+1.99,z-.424,.52,.178,1.331)
     slab(sand(),cx,y+2.06,z-.424,.56,.086,1.37)
    }
   }
  }
 }
 // Carved arcades and recessed upper galleries.
 for(let level=0;level<2;level++){
  let y=20.4+level*3.84,z=-21.16
  slab(0x352422,-5,y+1.8,z-3.41,39.6,3.96,.86)
  slab(0xae6944,-5,y-.12,z-1.32,39.65,.32,4.35)
  for(let j=-6;j<=3;j++){
   let x=j*3.94
   for(let k of [0,1]){
    let depth=z-k*2.51
    slab(0xb97a4b,x,y+1.78,depth,.368,3.56,.39)
    for(let [h,w,b] of [[.13,.79,.26],[.32,.61,.124],[.57,.51,.29],[2.75,.51,.14],[2.94,.64,.25],[3.18,1,.19],[3.39,1.49,.26],[3.61,2.17,.2]])slab(sand(),x,y+h,depth,w,b,k?.47:.61)
    for(let f of [-1,1])slab(0x8c5430,x+.205*f,y+1.69,depth+.205,.049,2.08,.067)
   }
   if(j<3)for(let f of [-1,1])for(let i=0;i<20;i++){
    let t=(i+.5)/20,xx=x+1.97+f*1.97*t
    let a=2.27+1.29*sqrt(1-t*t)-.073*abs(sin(t*16))
    slab(0xba7b49,xx,y+(3.86+a)*.5,z,.101,3.86-a,.49)
    slab(sand(),xx,y+a,z+.12,.105,.176,.41)
   }
   if(j<3)for(let i=0;i<17;i++)slab(i%2?0xa75930:0xcc7d45,x+i*.233,y+3.73,z+.3,.138,.14,.25)
  }
  slab(0xd6965d,-5,y+3.84,z,39,.29,1.1)
 }
 let lump=new T.InstancedMesh(geos.b,m,col.length/3);lump.instanceMatrix.array.set(blocks)
 lump.instanceColor=new T.InstancedBufferAttribute(new Float32Array(col),3);lump.computeBoundingSphere();p.add(lump)
 let occupied=[]
 for(let i=0;i<96;i++){
  let j=floor(r(0,10)),z=-6-1.52*j-.53,x=r(-9.2-1.52*j,10.8)
  let at=mod(x-(j%2)*3.12+3.12,6.24)-3.12,y=j*2.04+.17*(12-floor(abs(at)/.26))
  if((i%3===0&&abs(at)<2.85)||abs(x+6)<.89||x>9.27)continue
  let c=pick([0xff430d,0xb22741,0x218275,0xea7732,0x4e5465,0xffd07c]),h=r(.88,1.04)
  x=x-at+Math.sign(at)*(.13+.26*floor(abs(at)/.26))
  if(occupied.some(([a,b])=>abs(a-x)<.61&&abs(b-z)<.4))continue
  occupied.push([x,z])
  let yaw=sin(i*4.81)<0?-1.38:1.38
  person(p,x,y,z,h,c,0x995b39,yaw,{style:i%2===0?'sari':'pants',pose:i%5===0?'phone':i%6===0?'hip':'idle'})
  add(p,'e',0x483220,x,y+.007,z,.111,.006,.225,'base')
  if(i%4===0){
   egg(p,c,x-.047*sin(yaw),y+1.633*h,z-.013,.132*h,.144*h,.12*h,cloth)
   rod(p,0xe7ab45,[x-.07,y+1.49*h,z+.12],[x+.081,y+.973*h,z+.142],.013,cloth)
  }
 }
}

function votives(p){
 // Rows of small unglazed oil lamps and garlands at the elevated resting places.
 for(let j=0;j<10;j++){
  for(let b=-4;b<=1;b++){
   let x=b*6.24+(j%2)*3.12
   if(x<-9.64-j*1.52||x>10||j===0&&b===-1)continue
   let y=(j+1)*2.04+(j%2?.005:.065),z=-6-j*1.52
   egg(p,0x9a4920,x,y+.043,z,.145,.052,.113,'wet')
   egg(p,0xff841a,x,y+.118,z,.026,.077,.025,lit,[0,0,-.17])
   egg(p,0xffda87,x,y+.102,z+.019,.017,.046,.015,lit)
   if(j%2===0&&hash(b,j)>.21)for(let i=0;i<=38;i++){
    let u=i/38,w=x+.31*cos(u*PI),h=y-(.48+.49*hash(b+371,j))*sin(u*PI)-.05
    rock(p,i%5===1?0xad3203:0xe48506,w,h,z+.281,.049,.053,.048,lit,[i,0,i*.19])
   }
  }
 }
 for(let j=0;j<7;j++){
  let x=(j-4)*3.94,y=23.81,z=-20.71
  for(let i=0;i<72;i++){
   let u=i/71,xx=x+u*3.94,hh=y-.937*sin(PI*u)
   rock(p,(i>>2)%2?0xdf500c:0xffaf10,xx,hh,z,.059,.08,.056,lit,[u,i,i])
  }
 }
 for(let i=0;i<26;i++){
  let j=i%9,u=(i*4.229)%15-7,x=-10.46-j*1.52,z=u+4
  let y=j*2.04+.17*(12-floor(abs(mod(u-(j%2)*3.12+3.12,6.24)-3.12)/.26))
  add(p,'e',0x382820,x,y+.007,z,.204,.006,.105,'base')
  person(p,x,y,z,.94,pick([0xfd6821,0xe0b66c,0x079580,0xb32342]),0x955334,.19*sin(8*i),{style:i%3?'sari':'pants'})
 }
}
function pool(p){
 let top=grid(p,3,2,(u,v)=>[27*u-11,0,13.64-29*v],0x2dbba5)
 top.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,vertexShader:V5,fragmentShader:F5+`
 void main(){
  vec3 I=normalize(R);
  vec2 x=P.xz;
  float t=mod(tm-1.69,2.3);
  float l=length(x-vec2(-3.,-3.1));
  float a=grain(x*vec2(1.8,5.)+tm*.18);
  float b=grain(x*vec2(.52,1.94)-tm*.28);
  float w=exp(-6.*abs(l-t*1.62-.15))*sin((l-t*1.62)*31.)*exp(-1.5*t);
  vec3 n=normalize(vec3(.044*(a-.5),1.,.047*(b-.5))+vec3(.14*w,0.,.23*w));
  vec3 r=reflect(I,n);float k=-r.z-.745*r.y;
  vec3 c=vec3(.012,.205,.158)*(.57+.46*b);
  if(k>.001&&r.y>0.){
   float s=(6.+P.z)/k;
   vec3 m=P+r*s;
   float row=floor(m.y/2.04);
   s=(6.+1.52*row+P.z)/max(.00001,-r.z);
   m=P+r*s;
   float q=abs(mod(m.x-3.12*row+3.12,6.24)-3.12);
   float h=(m.y-2.04*row)/2.04;
   float stepLight=.34+.67*step(h,1.-q/3.12);
   stepLight*=.58+.55*step(.24,fract(q/.26));
   if(m.x<12.&&m.x>-23.&&m.y<20.4)c=mix(c,vec3(.34,.219,.109)*stepLight,.59);
  }
  float caustic=pow(max(0.,.97-abs(a+b-1.)*3.9),9.);
  c+=.2*vec3(.24,.73,.63)*caustic+.1*max(0.,w);
  c+=vec3(.024,.19,.14)*exp(-.022*sq(P.x-4.));
  c+=.125*pow(1.-abs(I.y),4.)*vec3(.8,1.,.85);
  gl_FragColor=vec4(c,1.);
 }`})
 for(let i=0;i<40;i++){
  let x=r(-9,9),z=r(-5.74,6.5)
  if(i<21){x=r(-7,-3.7);z=r(-4.97,-2.77)}
  for(let j=0;j<12;j++)rock(p,pick([0xffb510,0xf37002,0xe44806,0xf59a0b]),x+r(-.059,.059),.013+r(0,.018),z+r(-.04,.04),.021,.017,.029,lit,[r(-.8,.8),r(-2,2),0])
  if(i%4===0){
   egg(p,0x813e28,x,.029,z,.136,.039,.088)
   egg(p,0xffb428,x,.086,z,.027,.054,.028,lit)
   egg(p,0xffed9d,x,.083,z,.017,.034,.018,lit)
  }
 }
 let drop=group(p,-3,2,-3.1)
 egg(drop,0x7ce4cf,0,0,0,.024,.046,.024,glass);egg(drop,0xd3fff4,.009,.009,.012,.009,.018,.009,lit)
 animate(drop,t=>{let u=mod(t-1.69,2.3);drop.position.y=11.2*max(0,1-(u/1.39)**2);drop.visible=u<1.39})
}
function banks(p,mat5){
 // Breccia behind the stair returns and a wet sill visible along the cut.
 for(let side of [-1,1]){
  let wall=grid(p,92,64,(u,v)=>{
   let z=13.7-54*u,y=-20+49*v,b=noise(z*.31,y*.31),a=noise(z*.117,y*.081),d=noise(z*1.53,y*1.19)
   let x=side<0?-10.65-.739*max(0,y)-3.8*a-1.13*b-.41*d:13+5.4*a+1.2*b+.54*d
   return [x,y,z,shade(side<0?0xa85932:0x675744,.14+.87*b+.4*d)]
  },0,stone);wall.material=mat5
  let front=grid(p,88,82,(u,v)=>{
   let y=-25+53*v,x=mix(side<0?-10.35-.742*max(0,y):14.1,side*36,u),z=12.99+.82*noise(x*.16,y*.35)+.51*noise(x*1.4,y)+.14*noise(x*3.8,y*4)
   return [x,y,z,shade(side<0?0x98542e:0x786955,.35+.84*noise(x*.43,y*.52)+.22*sin(y*4))]
  },0,stone);front.material=mat5
 }
 let sill=grid(p,106,17,(u,v)=>{
  let x=-13+30*u,n=noise(x*.49,v*5)
  return [x,-1.05+.99*v+.11*n,13.61+.23*n,shade(0x386654,.8+.27*n)]
 },0,stone);sill.material=mat5
 for(let j=0;j<390;j++){
  let x=r(-16,16),d=r(.08,.5)
  rock(p,pick([0x4a5540,0x725738,0x28432e,0x5b6732]),x,r(-1.36,-.49),13.43+r(-.43,.14),d*1.47,d,d,stone,[0,x,.35])
 }
 for(let j=0;j<300;j++){
  let x=r(-15,16),z=r(-17,6)
  rock(p,pick([0x413129,0x584c3d,0x615039]),x,-1.33,z,r(.58,3.47),r(.27,1.18),r(.84,4.9),stone,[0,x,.16])
 }
}
// Anchoring taproots split into hair roots with bifurcating sprays of glossy blades.
function karst(p){
 for(let i=0;i<710;i++){
  let a=r(-.6,1.1),x=20+9*sin(a)+r(-2,4),y=r(-21,24),s=r(.44,3.26),z=r(-33,5)
  rock(p,pick([0x605342,0x485443,0x746855,0x534838,0x3c4937]),x,y,z,s*1.09,s*1.67,s*1.78,stone,[r(-.58,.58),a,a*.4])
 }
 for(let j=0;j<17;j++){
  let x=r(6.6,21),z=r(-14,5),hh=r(20,27)
  for(let i=0;i<24;i++){
   let h=r(.7,11.7),d=r(.067,.61)
   cone(p,pick([0xb9a579,0xa0855e,0xe2be87,0x71684e]),x+r(-2,2),hh-h*.5,z+r(-1.2,1.4),d,h,d*1.26,stone,[PI+r(-.09,.09),0,r(-.09,.09)])
  }
  rock(p,0x67553a,x,hh+3.2,z,3.2,5.7,5.5,stone)
 }
 for(let i=0;i<35;i++){
  let px=r(9,25),z=r(-13,6),ph=r(0,10),drift=r(-.53,.53),h= r(13,29),width=r(.16,.65)
  let pos=t=>[px+drift*7*t+1.46*sin(6*t+ph),24-h*t,z+1.06*sin(7*t+ph)]
  let tip=pos(0)
  for(let j=1;j<=38;j++){
   let u=j/38,next=pos(u),w=width*(1-.84*u)
   rod(p,j%6===1?0x634932:0x473628,tip,next,w,'wood','c')
   add(p,'e',0x4b3829,...next,w,w*1.33,w,'wood')
   if(j%4===1)for(let k=0;k<3;k++){
    let ptr=next,s=r(.54,2.6),dx=r(-1,1)
    for(let a=1;a<=6;a++){
     let pt=[next[0]+dx*a*.25+.18*sin(a),next[1]-a*s*.32,next[2]+.11*a]
     rod(p,pick([0x524736,0x392f24,0x68462d]),ptr,pt,(7-a)*.009,'wood')
     if(k===0||j<9)for(let side of [-1,1]){
      let l=r(.097,.26)
      add(p,'p',pick([0x3b6e31,0x91ae3c,0x537425,0x213d22]),pt[0]+l*.61*side,pt[1]+.039,pt[2],l,.022,l*.36,'leaf',[.3,k,.54*side])
     }
     ptr=pt
    }
   }
   tip=next
  }
 }
 // Shaft volume, tapered transmittance across the real openings.
 let rays=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,vertexShader:`
  varying vec2 v;
  void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;uniform float tm;
 void main(){float h=pow(1.-abs(v.x*2.-1.),2.)*sin(v.y*3.14159);
 gl_FragColor=vec4(vec3(.87,.93,.63),.068*h*(.8+.2*sin(16.*v.x+.5*tm)));}`})
 for(let i=0;i<26;i++){
  let g=new T.Mesh(new T.PlaneGeometry(r(.44,5.1),32),rays)
  p.add(g);g.position.set(r(-5,13),13,r(-12,4));g.rotation.z=-.44+r(-.035,.035);g.renderOrder=3
 }
}
function marigolds(p){
 // Single buoyant ribbon. The hero follows its own eddy on the descent.
 let paths=[],dummy=new T.Object3D
 let flotilla=new T.InstancedMesh(geos.e,mat(lit),272)
 for(let j=0;j<136;j++){
  let c=pick([0xf64e04,0xffae05,0xff8305,0xffcb24]),scale=r(.65,1.2)
  for(let k of [0,1])flotilla.setColorAt(j*2+k,new T.Color(c))
  paths.push({scale,a:r(0,TAU),x:r(-9,5),z:r(-5,10),v:r(.52,1.06),h:r(-6,6)})
 }
 flotilla.boundingSphere=new T.Sphere(V(0,0,0),19);p.add(flotilla)
 animate(flotilla,t=>{
  let i=0
  for(let {scale,a,x,z,v,h} of paths){
   let f=t*v+a
   for(let k of [0,1]){
    dummy.position.set(x+1.39*sin(f)+.008*k,h+4.3*sin(f*.47)+.002*k,z+.9*cos(f*.95))
    dummy.rotation.set(f*2.2,f*2+.43*k,f*.83+.29*k);dummy.scale.set(scale*(.012-k*.004),.002,scale*(.022-k*.004))
    dummy.updateMatrix();flotilla.setMatrixAt(i++,dummy.matrix)
   }
  }
  flotilla.instanceMatrix.needsUpdate=true
 })
 let petal=group(p)
 grid(petal,32,33,(u,v)=>{
  let w=2*u-1,k=v*v,d=.0024*(1-v)+.012*pow(max(.0,sin(v*PI*.723)),1.3)
  let edge=(.00106*sin(17*u)+.00053*sin(u*35))*k
  let z=(v-.5)*.038+edge-.0041*w*w*k
  let y=.0034*w*w*v+.00064*cos(21*u)*v+.0041*cos(v*4.1)+.00036*sin(48*u)*v*v
  let c=new T.Color(0xda3907).lerp(new T.Color(0xffbe09),.14+v*.79+.052*cos(u*37))
  return [w*d,y,z,c.multiplyScalar(.63+.27*noise(u*42,v*9)+.23*cos(w*13)**2)]
 },0xff920c,lit)
 for(let j=-3;j<=3;j++){
  let pts=[]
  for(let k=0;k<11;k++){
   let v=k*.083,w=j/4,d=.0024*(1-v)+.012*pow(max(.0,sin(v*PI*.723)),1.3)
   pts.push([w*d,.0034*w*w*v+.00067*cos(21*(w+1)*.5)*v+.0041*cos(v*4.1),.038*(v-.5)])
  }
  path(petal,0xe76b0c,pts,.00011,lit)
 }
 animate(petal,t=>{
  let u=t-58.54
  petal.position.set(-5.96+.36*sin(u*3.15),2.46-1.67*sin(u*1.3),-4.83-.4*sin(u*2.71))
  petal.rotation.set(.73+.48*cos(6*u),u*4.85,.5*sin(8*u))
 })
}

// All marks are drawn around actual radial cells. A small chip breaks the apex on one side.
function wingMap(torn){
 const cv=document.createElement('canvas');cv.width=cv.height=512
 const ctx=cv.getContext('2d')
 let poly=(pts,c)=>{
  ctx.beginPath()
  pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
  ctx.closePath();ctx.fillStyle=c;ctx.fill()
 }
 let spot=(x,y,s,h,c,a=0)=>{ctx.beginPath();ctx.ellipse(x,y,s,h,a,0,TAU);ctx.fillStyle=c;ctx.fill()}
 let base='#171016'
 let field=ctx.createLinearGradient(18,230,402,175)
 field.addColorStop(0,'#7f300d');field.addColorStop(.32,'#ff7416');field.addColorStop(.79,'#ff8f23');field.addColorStop(1,'#ed5213')
 // Hindwing and scalloped margin.
 poly([[2,191],[110,196],[245,225],[284,255],[314,298],[323,335],[318,374],[296,405],[270,429],[242,455],[193,475],[142,478],[103,468],[65,435],[34,381],[8,323]],base)
 let rim=[[280,265],[292,314],[286,357],[261,393],[226,418],[178,441],[126,437],[87,415],[52,377],[29,321],[26,239]]
 function cells(rim,x,y){
  for(let i=1;i<rim.length;i++){
   let [a,b]=rim[i-1],[c,d]=rim[i]
   poly([[x,y],[a*.9+c*.1,b*.9+d*.1],[(a+c)*.51,(b+d)*.51],[a*.1+c*.9,b*.1+d*.9]],field)
  }
 }
 cells(rim,35,243)
 for(let [a,b] of rim.slice(1,9)){
  let angle=atan2(b-237,a)
  for(let d of [15,26])for(let k of [-8,9])spot(a+d*cos(angle)-k*sin(angle),b+d*sin(angle)+k*cos(angle),d===15?4:2.7,d===15?5.6:3,'#fff3c9',angle)
 }
 poly([[1,203],[94,147],[194,96],[292,62],[384,36],[451,26],[489,33],[504,50],[492,82],[456,138],[398,206],[329,260],[254,291],[190,290],[6,238]],base)
 let panels=[[303,78],[325,114],[361,141],[340,179],[293,215],[249,247],[190,268],[124,258],[61,240]]
 cells(panels,31,215)
 poly([[36,211],[150,152],[249,118],[288,118],[274,139],[181,182],[122,194]],base)
 poly([[44,209],[143,162],[249,126],[269,126],[173,175]],field)
 for(let j=0;j<5;j++)spot(328+j*22,78+3.36*j,11-j*.8,6.8,'#ffc160',-.6)
 for(let j=0;j<18;j++){
  let u=j/17,a=475-227*u,b=65+205*u+27*sin(PI*u)
  spot(a,b,4.6,3.3,'#fff3d9',-.71)
  spot(a-13,b-5,5.7,4.29,'#fff4dc',-.54)
 }
 for(let i=0;i<9;i++)spot(347+16*i,57-15*sin(i*.34),4.3,3,'#fef1cf')
 if(torn){ctx.globalCompositeOperation='destination-out';poly([[510,42],[451,79],[426,80],[431,99],[410,110],[437,117],[434,141],[478,134],[512,139]],base)}
 let tex=new T.CanvasTexture(cv);tex.anisotropy=4;return tex
}
function colony(p,tex){
 // The wall is in the B frame. Closely packed resting swarms hang down different trunks.
 let sites=[]
 for(let k=0;k<11;k++){
  let x=-8.5+1.65*k,z=6.43+1.21*sin(k*1.7),w=r(.39,.79),h=r(6.2,14.7),ph=r(0,7)
  let stem=y=>[x+.29*sin(y*.55+ph),y,z+.18*sin(y*.58+ph)]
  for(let j=0;j<22;j++){
   let u=.26+h*j/22
   rod(p,0x422d23,stem(u),stem(u+h/22+.1),w*(.72+.38*u/h),'wood','c')
  }
  for(let j=0;j<32;j++){
   let a=TAU*j/32,s=r(.8,1.05)*w
   let pt
   for(let f=0;f<=21;f++){
    let y=.18+h*f/21,base=stem(y),t=a+.08*sin(f*.5+j),d=s*(.68+.47*y/h)
    let q=[base[0]+d*cos(t),y,base[2]+d*sin(t)]
    if(pt)rod(p,pick([0x392620,0x724a32,0x553d2d,0x4c3628]),q,pt,.067,'wood')
    pt=q
   }
  }
  for(let b=0;b<12;b++){
   let y=r(3.2,h),pt=stem(y),end=[pt[0]+r(-2.7,2.7),y-r(.71,2.62),pt[2]-r(.34,3.2)]
   rod(p,0x4f3221,pt,end,.108,'wood')
   for(let f=0;f<26;f++){
    let u=f/26
    rock(p,pick([0x355629,0x33442f,0x546a29,0x4a6047]),mix(pt[0],end[0],u),mix(pt[1],end[1],u),mix(pt[2],end[2],u),r(.18,.6),r(.08,.24),r(.28,.6),'leaf',[r(-.6,.6),b,u])
   }
  }
  let n=k>=3&&k<=7?3400:1350
  for(let j=0;j<n;j++){
   let y=r(.474,min(10,h)),q=stem(y),a=r(-.24,PI+.24),s=(w+.054+r(0,.076))*(.71+.43*y/h)
   sites.push(q[0]+s*cos(a),y,q[2]+s*sin(a),r(0,1))
  }
 }
 let base=new T.InstancedBufferGeometry()
 base.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 0,-1,0, 0,1,0,-1,1,0, 1,-1,0,1,1,0],3))
 base.setIndex([0,1,2,0,2,3,1,4,5,1,5,2])
 base.setAttribute('site',new T.InstancedBufferAttribute(new Float32Array(sites),4))
 base.instanceCount=sites.length/4
 let swarm=new T.Mesh(base,new T.ShaderMaterial({uniforms:{tm:uniforms.tm,atlas:{value:tex}},side:T.DoubleSide,vertexShader:`
 attribute vec4 site;
 uniform float tm;
 varying vec2 st;
 varying vec3 col;
 void main(){
  vec3 s=site.xyz;
  float a=site.w,b=fract(241.34*a),c=fract(745.41*a);
  float time=mod(tm-145.82+7.,16.)-7.;
  float elapsed=time-.28*a-.037*abs(s.x)-.016*s.y;
  float moving=step(.05,c)*smoothstep(0.,1.85,elapsed)*(1.-smoothstep(5.,8.,elapsed));
  float flapping=smoothstep(-.25,.12,elapsed)*(1.-smoothstep(6.8,8.1,elapsed));
  float q=tm*(.55+b)+27.*a;
  float flap=(.56+.22*sin(q*3.))*(1.-flapping)+flapping*(.34+1.02*sin(q*33.));
  float ca=cos(flap);
  vec3 v=vec3(position.x*ca,position.y,abs(position.x)*sin(flap))*.047*(.91+.28*c);
  float rot=a*6.28+.56*sin(q);
  v.xy=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*v.xy;
  vec3 path=vec3(sin(q)*5.+(a-.48)*9.,2.+3.1*cos(q*.91),4.3+5.1*b+2.*sin(q*1.3));
  s+=moving*path;
  vec2 gap=s.xy-vec2(.0,3.25);
  float safe=smoothstep(8.4,9.85,s.z)*(1.-smoothstep(.0,1.23,length(gap)));
  s.xy+=safe*normalize(gap+vec2(.0001))*1.31;
  col=vec3(1.45,1.07,.77)*(.51+.55*b+.28*flapping)*(.83+.23*ca);
  col*=mix(1.,.21,smoothstep(.48,.79,elapsed)*(1.-smoothstep(.88,1.2,elapsed))*smoothstep(5.,11.,s.z));
  st=vec2(abs(position.x),position.y*.5+.5);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(s+v,1.);
 }`,fragmentShader:`
 uniform sampler2D atlas;varying vec2 st;varying vec3 col;
 void main(){vec4 b=texture2D(atlas,st); if(b.a<.38)discard;gl_FragColor=vec4(col*pow(b.rgb,vec3(2.15)),1.);}`}))
 swarm.geometry.boundingSphere=new T.Sphere(V(0,5,9),25)
 p.add(swarm)
}
function landing(p,tex){
 let q=group(p,0,3.25,10.4)
 // A small projecting lookout, cut into the B-side roots.
 let wood=0x815439
 for(let j=-5;j<=7;j++)box(q,j%2?wood:0x986144,.14,-1.309,j*.194,4.64,.136,.187,'wood')
 for(let i of [-1,1]){
  rod(q,0x4a3426,[i*2.1,-1.52,1.35],[i*2.1,-1.52,-2.2],.136,'wood','c')
  rod(q,0x463421,[i*2.1,-1.52,1.31],[i*2.1,-3.23,-1.3],.096,'wood')
  for(let j of [-1,0,1])rod(q,wood,[i*2.1,-1.31,j*1.2],[i*2.1,-.25,j*1.2],.062,'wood')
  rod(q,wood,[i*2.1,-.25,-1.2],[i*2.1,-.25,1.24],.084,'wood')
 }
 let skin=0xdc9063,shirt=0x236361
 let visitor=figure(q,.64,-1.24,0,{skin,shirt,hair:0x251510,hairStyle:'bun',seed:521,pants:0x314347})
 visitor.arm(-1,[-.312,1.084,-.043],[-.471,1.157,-.006],1.49)
 visitor.arm(1,[.241,1.115,.049],[.166,.827,.182])
 visitor.leg(-1,[-.118,.49,.031],[-.149,0,.083])
 visitor.leg(1,[.108,.489,-.043],[.139,0,-.078])
 animate(q,t=>visitor.head.rotation.set(.406+.067*sin(2*t),-.836+.052*cos(2*t),-.146))
 egg(q,skin,.112,-.063,0,.065,.038,.047,'base',[0,0,-.22])
 for(let j=0;j<3;j++){
  let x=.066+.017*j,y=-.074-.01*j
  egg(q,skin,x,y,-.029+j*.019,.039,.011,.012,'base',[0,0,.38])
  egg(q,skin,x-.029,y-.014,-.029+j*.019,.014,.022,.011,'base',[0,0,.41])
 }
 egg(q,skin,.104,-.024,.04,.037,.017,.017,'base',[0,-.25,-.77])
 let index=[[-.0123,-.012,0,.0003],[-.011,-.012,0,.005],[-.008,-.012,0,.008],[-.004,-.012,0,.0107],[.003,-.012,.001,.0111],[.018,-.013,.004,.0109],[.026,-.014,.006,.0119],[.027,-.014,.006,.0115],[.036,-.017,.01,.012],[.053,-.025,.013,.0126],[.072,-.036,.014,.0131],[.099,-.055,.008,.0194],[.115,-.067,.002,.016]]
 let finger=grid(q,32,index.length-1,(u,v,i,j)=>{
  let a=u*TAU,[x,y,z,d]=index[j]
  return [x,y+d*sin(a),z+d*cos(a),skin]
 },skin)
 finger.material=new T.ShaderMaterial({uniforms,vertexColors:true,vertexShader:V5,side:T.DoubleSide,fragmentShader:F5+`
 void main(){
  vec3 n=normalize(N);if(dot(n,R)>0.)n=-n;
  float ridges=sin(12617.*length(P.xy+vec2(.007,.013))+.9*sin(P.z*201.));
  float wrinkle=.35*exp(-2600.*abs(P.x-.027+.0016*cos(P.y*164.)));
  float a=.54+.14*f(P.xy*4690.)+.027*ridges-wrinkle;
  vec3 c=C*a*vec3(.83,.83,.91)*(.65+.76*max(.0,dot(n,normalize(vec3(-.73,.92,.61)))));
  c=mix(c,vec3(.166,.069,.047)*(.81+.18*n.y+.11*n.z),smoothstep(.012,.077,P.x));
  gl_FragColor=vec4(c,1.);
 }`})
 egg(q,0xbb8068,.001,-.00465,.0043,.0092,.0032,.0066,lit,[.43,.11,-.081])
 for(let i=0;i<26;i++){
  let x=r(-.008,.047),y=-.0035-.19*x,z=.006+r(-.002,.005),d=r(.00054,.0024)
  egg(q,0xacf9ec,x,y,z,d,d,d,glass)
  egg(q,0xfffae6,x-.21*d,y+.35*d,z+.68*d,d*.29,d*.24,d*.24,lit)
 }
 let moth=group(q),wings=[]
 for(let side of [-1,1]){
  let pivot=group(moth,0,.004,0)
  let g=new T.PlaneGeometry(.051,.068,7,12).translate(.0255,0,0)
  let w=new T.Mesh(g,new T.ShaderMaterial({
   uniforms:{atlas:{value:side===1?wingMap(true):tex},seedTex:uniforms.seedTex},side:T.DoubleSide,
   vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform sampler2D atlas,seedTex;varying vec2 st;
   void main(){
    vec4 c=texture2D(atlas,st);if(c.a<.46)discard;
    float scales=texture2D(seedTex,st*1.45).r;
    vec3 paint=pow(c.rgb,vec3(2.15))*vec3(1.9,1.19,.82);
    paint*=.69+.59*scales+.094*sin(48.*st.y*st.x);
    gl_FragColor=vec4(paint,1.);
   }`
  }))
  w.scale.x=side;pivot.add(w);wings.push(pivot)
  let a=[side*.0018,.012,.001],b=[side*.0064,.024,.005],end=[side*.011,.031,.006]
  path(moth,0x120d13,[a,b,end],.00029)
  egg(moth,0x231518,...end,.00061,.00148,.00068)
  for(let i=0;i<3;i++){
   path(moth,0x24151b,[[0,.006-i*.002,0],[side*.007,.009-i*.002,.006-i*.003],[side*.005,-.014,.008-i*.003]],.00031)
   egg(moth,0xeee5cb,side*.0019,.008-.002*i,.00141,.00053,.00064,.00067,lit)
  }
 }
 egg(moth,0x191319,0,.0104,0,.0027,.00282,.00265)
 egg(moth,0x21101c,0,.0033,0,.00255,.00638,.00272)
 egg(moth,0x241519,0,-.006,0,.00192,.00686,.002)
 animate(moth,t=>{
  let u=mod(t-146.57+7,16)-7,v=ss(-.74,0,u),depart=ss(1.87,3.2,u)
  let h=(1-v)+depart
  u=t-146.57
  moth.position.set(-.22*h+.099*sin(u*13)*h, .0119+h*(.47+.077*cos(10*u)),-h*1.86+.005)
  moth.rotation.set(.309+.52*h,.08+.59*h,-.13+.17*h)
  let angle=.31+.115*sin(8*u)+h*(.21+.71*sin(51*u))
  wings.forEach((g,i)=>g.rotation.y=i?-angle:angle)
 })
}

registerSection(5,{
 build(blade){
  let p=group(blade,0,0,O),m=mineral(),detail=local(p,0,0,0,580)
  cavern(p,m);baori(local(p,0,0,0,1210),m);pool(detail);karst(detail);marigolds(detail)
  let mex=group(detail);mex.rotation.z=PI
  let atlas=wingMap(false)
  colony(mex,atlas);landing(mex,atlas);banks(p,m);votives(detail)
 },
 views:{
  section:[A5(4.7,8.7,21.9),A5(-5,8.4,-8),53,58.12],
  well:[A5(6,4.4,6),A5(-9,6.2,-10),57,58.45],
  petal:[A5(-5.86,2.5,-4.53),A5(-5.96,2.46,-4.83),39,58.54],
  cave:[B5(-5.4,6.7,20),B5(0,4.3,6),55,146.1],
  burst:[B5(-1.77,4.13,12.4),B5(-1,4,8),52,146.41],
  wing:[B5(-.042,3.276,10.556),B5(0,3.261,10.4),34,146.73],
  entry:[A5(-23,8,96),A5(2,0,0),52,58]
 },
 keys:[
  [5.55,A5(36,163,299),A5(0,8,-5),54],
  [5.92,A5(9,19,48),A5(-5,10,-8),52],
  [6.12,A5(4.7,8.7,21.9),A5(-5,8.4,-8),53],
  [6.35,A5(-3.7,4.41,-.88),A5(-6,3.6,-5.8),51],
  [6.48,A5(-5.96,2.689,-4.1),A5(-6.03,2.59,-4.755),42],
  [6.54,A5(-5.86,2.5,-4.53),A5(-5.96,2.46,-4.83),39],
  [6.67,A5(-5.732,2.25,-4.34),A5(-5.82,2.18,-4.96),43],
  [6.88,A5(-2.16,3.56,4.76),A5(-6.5,6.8,-11),56],
  [7.06,A5(1.7,8.6,28),A5(-5,7,-8),53],
  [7.30,A5(-22,93,292),A5(0,0,0),55]
 ],
 reverse:[
  [5.55,B5(22,164,280),B5(1,0,-4),55],
  [5.88,B5(-5,12,49),B5(0,5,5),51],
  [6.11,B5(-3.3,5.2,16.3),B5(-1,4.2,7),52],
  [6.33,B5(-1.77,4.13,12.4),B5(-1,4,8),52],
  [6.48,B5(-.14,3.337,10.91),B5(-.025,3.29,10.31),39],
  [6.59,B5(-.052,3.285,10.58),B5(0,3.264,10.4),35],
  [6.74,B5(-.042,3.276,10.556),B5(0,3.261,10.4),34],
  [6.88,B5(.012,3.385,11.01),B5(0,3.251,10.41),43],
  [7.10,B5(3,6.6,26),B5(0,3.2,7),52],
  [7.30,B5(23,121,282),B5(0,0,0),55]
 ]
})
})();
