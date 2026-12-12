;(()=>{
// Two migrations. One gallery, two local verticals. +x on either bank is upstream.
const O=3587, A7=(x,y,z)=>[x,y,O+z], B7=(x,y,z)=>[-x,-y,O+z]
const toned=(c,s)=>new T.Color(c).multiplyScalar(s)
const streamCommon=`
 uniform sampler2D seedTex;
 uniform float tm;
 float noise7(vec2 p){return texture2D(seedTex,p/512.).r;}
 float grain7(vec2 p){return .48*noise7(p)+.26*noise7(p*2.72)+.17*noise7(p*6.13)+.09*noise7(p*17.14);}
 float spark(vec3 p){
  vec2 s=p.xz*vec2(1.74,2.26)+p.y*vec2(-.4,.7);
  float a=grain7(s+vec2(tm*1.58,tm*.4));
  float b=grain7(s*1.77+vec2(.4,-.73)*tm);
  return pow(max(0.,1.-5.8*abs(a-b)),4.);
 }`
// Organic meshes share a profile builder. Each segment has its own taper, colour and axis.
function model(){
 let v=[],ix=[],cs=[],mark=[]
 const pt=(a,c,m=0)=>{v.push(...a);new T.Color(c).toArray(cs,cs.length);mark.push(m);return mark.length-1}
 function rings(rows,n,m=0){
  let first=mark.length
  for(let j=0;j<rows.length;j++){
   let [x,y,z,ry,rz,c]=rows[j]
   for(let i=0;i<n;i++){
    let a=i*TAU/n,s=sin(a),t=cos(a),col=typeof c==='function'?c(s,t,x,y):c
    let k=pt([x,y+ry*s,z+rz*t],col,m)
    if(j>0){let l=first+j*n+(i+1)%n;ix.push(k-n,k,l,l,l-n,k-n)}
   }
  }
 }
 function ball(x,y,z,rx,ry,rz,c,n=7,m=0){
  let list=[]
  for(let i=0;i<=n;i++){let a=(i/n-.5)*PI;list.push([x+rx*sin(a),y,z,ry*cos(a),rz*cos(a),c])}
  rings(list,n+1,m)
 }
 function line(points,c,n=6,m=0){
  let first=mark.length
  for(let j=0;j<points.length;j++){
   let p=points[j],A=V(...points[max(0,j-1)]),B=V(...points[min(points.length-1,j+1)]),D=B.sub(A).normalize()
   let u=V().crossVectors(D,abs(D.z)<.87?Z:Y).normalize(),w=V().crossVectors(D,u)
   for(let i=0;i<n;i++){
    let a=TAU*i/n,t=V(...p).addScaledVector(u,p[3]*cos(a)).addScaledVector(w,p[3]*sin(a))
    let k=pt(t.toArray(),p[4]??c,m)
    if(j){let l=first+j*n+(i+1)%n;ix.push(k-n,k,l,l,l-n,k-n)}
   }
  }
 }
 function fin(vertices,color,m=0){
  let start=mark.length
  vertices.forEach((v,i)=>{let k=pt(v.slice(0,3),v[3]??color,m);if(i>1)ix.push(start,k-1,k)})
 }
 function finish(){
  let g=geo(v,ix,cs),h=new T.InstancedBufferGeometry
  g.setAttribute('part',new T.Float32BufferAttribute(mark,1))
  h.index=g.index;h.attributes=g.attributes
  h.boundingSphere=new T.Sphere(V(0,1,-2),39)
  return h
 }
 return {rings,ball,line,fin,finish}
}
function gnu(){
 let {rings,ball,line,fin,finish}=model()
 let coat=0x7a6757,back=0x584943,mane=0x231d20,chalk=0xc3ad84,leg=0xa07b58
 let fur=(s,t,x)=>s<-.61?0x917c63:s>.67?0x534339:x<-.45?0x6c6057:coat
 rings([[-.93,1.01,0,.045,.094,fur],[-.81,.988,0,.203,.203,fur],[-.65,.971,0,.261,.241,fur],[-.43,.986,0,.262,.253,fur],[-.14,1.003,0,.314,.282,fur],[.148,1.073,0,.34,.292,fur],[.39,1.103,0,.372,.284,fur],[.535,1.11,0,.327,.231,fur],[.68,1.147,0,.259,.196,fur],[.82,1.2,0,.203,.126,back],[.906,1.24,0,.117,.122,back]],14)
 rings([[.647,1.181,0,.11,.142,back],[.763,1.232,0,.159,.159,back],[.856,1.23,0,.178,.174,0x584838],[.963,1.139,0,.156,.121,0x483a32],[1.058,1.036,0,.126,.12,0x443733],[1.16,.979,0,.094,.116,mane],[1.205,.973,0,.063,.085,mane],[1.209,.97,0,0,0,mane]],12)
 for(let s of [-1,1]){
  ball(.94,1.232,s*.132,.037,.024,.021,0x211714,5)
  ball(.95,1.24,s*.153,.009,.008,.003,0xffe3bd,4)
  ball(1.168,1.006,s*.092,.024,.018,.017,0x1b1612,5)
  line([[.755,1.277,s*.103,.024],[.693,1.29,s*.192,.054],[.605,1.32,s*.29,.003]],0x826457)
  line([[.83,1.354,s*.045,.076],[.806,1.335,s*.153,.056],[.804,1.287,s*.272,.047],[.819,1.302,s*.377,.035],[.833,1.341,s*.422,.03],[.836,1.418,s*.418,.022],[.849,1.51,s*.358,.016],[.86,1.55,s*.313,.002]],0x221e1e,8)
  for(let i=0;i<7;i++){
   let x=-.322+i*.113
   fin([[x,1.32,s*.184],[x+.049,1.33,s*.19],[x+.067,1.12,s*.295],[x+.048,1.007,s*.306],[x-.037,.848,s*.253],[x+.02,1.092,s*.299]],0x433539)
  }
  for(let j=0;j<2;j++){
   let tag=(j?3:1)+(s>0?0:1),z=s*.146,x=j?-.654:.443,knee=j?x-.046:x+.035
   line([[x,1.062,z,.128,back],[x+.036,.82,z,.116,coat],[x+(j?.142:.028),.655,z,.079,coat],[knee,.46,z,.047],[knee,.41,z,.06],[x-.044,.202,z,.033],[x-.039,.126,z,.044],[x,.068,z,.042,back]],leg,7,tag)
   ball(x+.021,.057,z,.089,.058,.047,mane,5,tag)
  }
 }
 for(let j=0;j<27;j++){
  let x=-.18+j*.037,y=1.47-.193*abs(x-.34)-.077*max(0,x-.5)
  fin([[x-.046,y-.12,-.053],[x+.045,y-.092,.043],[x-.032,y+r(.061,.135),0]],j%3?mane:back)
 }
 for(let j=0;j<14;j++){
  let x=.651+j*.023
  fin([[x-.022,1.08,.03],[x+.053,1.064,-.024],[x-.049,r(.723,.868),.021]],j%4?chalk:0x554637)
 }
 line([[-.867,1.075,0,.058],[-.989,.865,0,.029],[-1.03,.66,0,.038],[-1.122,.47,0,.076],[-1.16,.331,0,.01]],mane,6,5)
 return finish()
}
function herd(p){
 let g=gnu(),members=[]
 for(let lane=0;lane<8;lane++)for(let j=0;j<15;j++){
  let x=j*3.54+r(-.35,.35),z=9.14-lane*1.52+r(-.22,.22),s=rand()<.152?r(.58,.75):r(.914,1.126)
  members.push(x,z,s,r(0,TAU))
 }
 spray(p,members)
 g.setAttribute('animal',new T.InstancedBufferAttribute(new Float32Array(members),4));g.instanceCount=members.length/4
 let m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,
 vertexShader:`
 attribute vec4 animal;
 attribute float part;
 uniform float tm;
 varying vec3 paint,N,pt;
 void main(){
  vec3 v=position;float x=animal.x,z=animal.y,sz=animal.z,ph=animal.w;
  float speed=2.12+floor((9.6-z)/1.52)*.086;
  float t=tm*speed;
  float stepPhase=6.2831853*(t/(1.94*sz));
  float stride=stepPhase+ph;
  if(part>.5&&part<4.5){
   float angle=stride+(part>2.5?2.47:.0)+mod(part,2.)*3.14159;
   float weight=clamp(1.-v.y/.92,0.,1.);
   v.x+=.422*weight*cos(angle);
   v.y+=.229*weight*max(0.,-sin(angle));
   v.x+=.09*max(0.,-sin(angle))*sin(3.2*weight);
  }else if(part>4.5){
   v.z+=.22*sin(6.7*tm+ph)*max(.0,1.-v.y);
  }
  v.y+=.057*sin(2.*stride)*smoothstep(.19,.97,v.y);
  v.y+=.05*cos(stride)*smoothstep(.41,1.18,v.x);
  float dx=mod(t+x,53.1)-26.55;
  v=vec3(dx,1.965,z+.19*sin(.54*tm+ph))+v*sz;
  pt=v;N=normal;paint=color*(.72+.35*sin(ph*56.)+.17*(1.-sz));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
 }`,fragmentShader:streamCommon+`
 varying vec3 paint,N,pt;
 void main(){
  vec3 n=normalize(N);
  float rim=max(dot(n,vec3(-.72,.66,-.2)),0.);
  vec3 c=paint*(vec3(.72,.67,.62)+1.8*rim*vec3(1.,.73,.44));
  c+=vec3(.32,.163,.058)*pow(rim,5.);
  c*=.74+.48*noise7(pt.xy*63.);
  c=mix(vec3(.17,.1,.041),c,smoothstep(1.87,2.28,pt.y));
  gl_FragColor=vec4(mix(c,vec3(.67,.376,.133),.59*(1.-smoothstep(-5.,8.,pt.z))),1.);
 }`})
 p.add(new T.Mesh(g,m))
}

// Ballistic spray starts at the individual leg entering the water.
function spray(p,members){
 let v=[],dye=[],size=[]
 for(let i=0;i<members.length;i+=4)for(let foot=1;foot<=4;foot++)for(let j=0;j<13;j++){
  v.push(foot,hash(foot+7*i,j+59),hash(foot+173*i,j+594))
  dye.push(...members.slice(i,i+4));size.push(hash(foot+53*i,j+128))
 }
 let mist7=new T.BufferGeometry()
 mist7.setAttribute('position',new T.Float32BufferAttribute(v,3));mist7.setAttribute('herd7',new T.Float32BufferAttribute(dye,4))
 mist7.setAttribute('spray7',new T.Float32BufferAttribute(size,1));mist7.boundingSphere=new T.Sphere(V(0,2,3),32)
 let hoof=new T.Points(mist7,new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,vertexShader:`
 attribute vec4 herd7;attribute float spray7;uniform float tm;uniform vec2 pix;
 varying float alpha;
 void main(){
  float foot=position.x,x=herd7.x,z=herd7.y,sz=herd7.z,ph=herd7.w;
  float speed=2.12+floor((9.6-z)/1.52)*.086,t=tm*speed,cycle=1.94*sz;
  float angle=t/cycle*6.2831853+ph+(foot>2.5?2.47:.0)+mod(foot,2.)*3.14159;
  float u=fract((angle+.56)/6.2831853-.062*position.z)*cycle/speed;
  float height=1.26+.88*spray7;
  float dx=mod(t+x-speed*u,53.1)-26.55;
  float px=dx+sz*((foot>2.5?-.633:.464)+.361);
  float pz=z+.19*sin(.54*(tm-u)+ph)+sz*(mod(foot,2.)-.5)*.292;
  vec3 pt=vec3(px+u*(1.12*cos(position.y*6.28)-.52),2.246+height*u-4.905*u*u,pz+u*sin(position.y*6.28));
  alpha=smoothstep(.0,.041,u)*(1.-smoothstep(.16,.36,u))*.84;
  vec4 eye=modelViewMatrix*vec4(pt,1.);
  gl_PointSize=clamp(pix.y*(.006+.016*position.z)/max(-eye.z,.31),.68,11.);
  gl_Position=projectionMatrix*eye;
 }`,fragmentShader:`varying float alpha;
 void main(){float f=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.84,.56,alpha*(1.-smoothstep(.18,.48,f)));}`}))
 hoof.renderOrder=5;p.add(hoof)
}
function coho(){
 let {rings,ball,line,fin,finish}=model()
 let slate=0x293f55,silver=0xc3dade,ice=0xe6ebe3,finColor=0x4b6677
 const scales=(s,t,x)=>s>.57?slate:s>.29?0x5f8493:s<-.52?ice:s<-.14?0xd2dcd4:silver
 const profile=[[-.263,.0,.019,.009],[-.236,.0,.022,.013],[-.192,.001,.033,.016],[-.137,.002,.052,.025],[-.061,.0,.068,.035],[.026,.0,.077,.039],[.096,.002,.075,.038],[.168,.002,.064,.035],[.206,.008,.054,.032],[.238,.009,.05,.029],[.271,.012,.041,.021],[.322,.012,.022,.012],[.336,.011,.014,.006],[.339,.011,0,0]]
 rings(profile.map(([x,y,a,b])=>[x,y,0,a,b,scales]),18)
 fin([[-.241,0,0],[-.26,.028,.001],[-.342,.086,0],[-.358,.085,0],[-.343,.021,0],[-.333,0,.003],[-.345,-.043,0],[-.351,-.075,0],[-.342,-.077,0],[-.267,-.026,0]],finColor)
 for(let i=0;i<12;i++){
  let s=(i-5.5)/5.5
  line([[-.25,s*.019,.001,.0015],[-.332-.014*abs(s),s*.077,.001,.0006]],0x84a6a9,3)
 }
 fin([[-.09,.049,0],[-.076,.087,0],[-.082,.13,0],[-.052,.132,0],[.044,.061,0]],slate)
 fin([[-.207,.028,0],[-.185,.053,0],[-.177,.054,0],[-.144,.04,0]],slate)
 fin([[-.198,-.026,0],[-.183,-.078,0],[-.121,-.058,0],[-.104,-.04,0]],finColor)
 for(let s of [-1,1]){
  line([[.324,.011,s*.011,.002],[.29,.007,s*.018,.0024],[.261,-.004,s*.027,.0035],[.241,-.01,s*.03,.001]],0x102330,4)
  line([[.222,.039,s*.025,.001],[.21,.027,s*.032,.003],[.202,.001,s*.034,.004],[.209,-.021,s*.032,.0025],[.218,-.029,s*.027,.001]],0x688596,5)
  ball(.265,.029,s*.022,.0125,.0125,.0055,0xc3ab65,6)
  ball(.267,.029,s*.026,.008,.008,.005,0x142235,6)
  ball(.269,.032,s*.03,.0023,.0023,.0016,0xfdf6c5,4)
  fin([[.177,-.014,s*.034],[.14,-.039,s*.061],[.052,-.056,s*.083],[.082,-.03,s*.062],[.158,-.011,s*.035]],finColor)
  fin([[-.038,-.062,s*.017],[-.119,-.105,s*.041],[-.089,-.062,s*.021]],finColor)
  // Pigment is evaluated in the undeformed skin frame rather than as raised spots.
  // Keep downstream layout seeds independent of the number of rendered scales.
  for(let i=0;i<99;i++)rand()
 }
 return finish()
}
function run(p){
 let g=coho(),data=[]
 for(let i=0;i<9;i++)for(let j=0;j<34;j++){
  let t=j*.984+r(-.094,.094),z=10.98-1.1*i+r(-.31,.31),y=2.99+1.26*sin(t*.63+i*1.32)*.65+r(-.45,.45)
  data.push(t,y,z,r(.82,1.16))
 }
 let lead=mod(16.64-130.53*1.21,33.46)
 for(let j=0;j<34;j++)if(abs(data[j*4]-lead)<.77)data[j*4+1]=3.89
 data.push(lead,2.57,11.08,1.08)
 for(let j=0;j<112;j++)data.push(r(0,33.46),r(.04,1.23),r(-3.8,2.59),r(.81,1.11))
 for(let j=0;j<190;j++)data.push(r(0,33.46),r(1.75,4.1),r(-14,.5),r(.75,1.14))
 let m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,
 vertexShader:`
 uniform float tm;
 attribute vec4 fish;
 varying vec3 paint,N,pt,bodyPt;
 varying float gloss;
 void main(){
  vec3 v=position;
  float f=fish.w,x=fish.x,y=fish.y,z=fish.z;
  float dt=mod(tm-74.21+2.8,8.)-2.8;
  float shock=smoothstep(.0,.29,dt)*(1.-smoothstep(.45,1.03,dt));
  float ph=x*3.3+z*1.23;
  float t=tm*(1.21+.043*floor((11.31-z)/1.1));
  float beat=tm*(15.6+f*2.45)+ph;
  float rx=mod(x+t,33.46)-16.73;
  float ca=cos(beat+v.x*8.);
  float tail=max(0.,.145-v.x);
  float yaw=sin(3.1*tm+ph)*.074+shock*.83;
  float tilt=.19*sin(.65*tm+x*.5+z)+.29*shock;
  bodyPt=v;
  v.z+=tail*tail*.35*ca;
  v.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*v.xy;
  v.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*v.xz;
  v=v*f+vec3(rx,y+.12*sin(.71*rx+ph)+.24*shock,z+.14*cos(rx*.5+ph)+.33*shock);
  pt=v;N=normal;paint=color;gloss=.5+.5*sin(beat*.33);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
 }`,fragmentShader:streamCommon+`
 varying vec3 paint,N,pt,bodyPt;
 varying float gloss;
 void main(){
  vec3 n=normalize(N);
  float k=spark(pt);
  vec2 cells=vec2(bodyPt.x*146.,bodyPt.y*205.);
  cells.x+=mod(floor(cells.y),2.)*.5;
  float scales=pow(1.-length(fract(cells)-.5),2.)*(1.-smoothstep(.15,.25,abs(bodyPt.x)));
  float spec=pow(max(0.,dot(n,normalize(vec3(gloss*.34-.25,.34,.91)))),18.);
  vec3 c=paint*(vec3(.34,.71,.81)*(.59+.33*n.y+.41*scales)+k*vec3(.63,1.16,1.22));
  float pigment=noise7((bodyPt.xy+vec2(.13,.17))*vec2(103.,131.));
  float back=smoothstep(.011,.029,bodyPt.y)*(1.-smoothstep(.16,.206,bodyPt.x));
  c*=1.-.94*back*smoothstep(.704,.804,pigment);
  c+=spec*vec3(.49,.73,.91)*(.51+1.18*gloss);
  float f=1.-exp(-.107*max(0.,(pt.y<1.54?3.28:11.24)-pt.z));
  gl_FragColor=vec4(mix(c,vec3(.027,.185,.214),f),1.);
 }`})
 g.setAttribute('fish',new T.InstancedBufferAttribute(new Float32Array(data),4));g.instanceCount=data.length/4
 p.add(new T.Mesh(g,m))
}
function veil(p,side){
 // Water boundary, directional shafts, two scattering depths and an amber backlit bank.
 let mesh7=grid(p,216,36,(u,v)=>{
  let x=u*43-21.5,h=side?3.23:1.98,z=11.74
  return [x,side?1.44+v*3.22:1.93+v*.337,z+.014*sin(x*11)+.017*noise(x*4,v*2.31)]
 },0xffffff)
 let curtain=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:`
 varying vec3 pt;
 void main(){pt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:streamCommon+`
 varying vec3 pt;
 void main(){
  float x=pt.x+.39*pt.y;
  float ray=noise7(vec2(x*3.7+tm*.26,tm*.07))*.56+.44*noise7(vec2(x*1.56,.09*tm));
  float w=grain7(pt.xy*vec2(3.1,7.)+vec2(tm*.66,tm*.12));
  `+(side?`
  float h=smoothstep(1.37,4.81,pt.y);
  vec3 c=mix(vec3(.014,.119,.16),vec3(.067,.71,.86),h*ray);
  c+=vec3(.35,.72,.73)*smoothstep(4.56,4.82,pt.y+.06*w);
  float a=.105+.061*h+.18*pow(ray,2.)+.014*w;
  `:`
  vec3 c=vec3(.49,.24,.069)*(.73+.49*w)+vec3(.52,.31,.15)*smoothstep(2.22,2.28,pt.y+.066*w);
  float a=.46;
  `)+`
  gl_FragColor=vec4(c,a);
 }`})
 mesh7.material=curtain;mesh7.renderOrder=3
 let rear=grid(p,119,41,(u,v)=>[u*58-29,side?-.91+5.79*v:1.91+9.55*v,-17+noise(u*8,v*4)*1.17],0)
 rear.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
 varying vec3 pt;void main(){pt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:streamCommon+`varying vec3 pt;
 void main(){
  float s=grain7(pt.xy*.49);
  `+(side?`
  vec3 c=mix(vec3(.002,.048,.071),vec3(.013,.51,.59),smoothstep(.73,4.93,pt.y)*(.58+.71*s));
  `:`
  vec3 c=mix(vec3(.54,.19,.037),vec3(1.62,.88,.39),smoothstep(1.94,5.64,pt.y+s));
  `)+`
  gl_FragColor=vec4(c,1.);
 }`})
 if(side){
  let surface=grid(p,213,72,(u,v)=>[u*51-25.5,4.63+.13*noise(u*46,v*19),11.79-29.4*v],0x68b7bb)
  surface.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
   varying vec3 pt;void main(){pt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:streamCommon+`
   varying vec3 pt;void main(){
   float h=grain7(pt.xz*vec2(1.2,3.1)+tm*.76);
   gl_FragColor=vec4(mix(vec3(.004,.142,.19),vec3(.396,.68,.78),h*h+spark(pt)*.3),1.);}`})
 }else{
  grid(p,150,46,(u,v)=>[46*u-23,2.246+.069*noise(u*36,v*17),11.65-24*v],0xa77338,water)
 }
}

function gorge(p){
 // The cross section has a continuous, eroded lip with pinching seams and a return.
 function rim(u){
  let s=sin(u*TAU),c=cos(u*TAU)
  return [Math.sign(c)*pow(abs(c),.46)*(20.6+.55*sin(36*u)),Math.sign(s)*pow(abs(s),.57)*(s>0?8.7+.87*cos(u*49):5.64+.34*sin(u*52))]
 }
 let band=grid(p,294,91,(u,v)=>{
  let [x,y]=rim(u),k=mix(1,min(110.3/max(.01,abs(x)),70.21/max(.01,abs(y))),v)
  x*=k;y*=k
  let h=y-.019*x+1.17*sin(x*.231)+1.4*noise(x*.119,y*.15),a=noise(x*.49,y*1.1),b=noise(x*3.68,y*4.6)
  let z=12.9-x*x/7030-.37*b-.83*a-.16*sin(h*2.11)
  let c=y<0?(h<-39?0x292f3a:h<-27?0x4a5663:h<-18?0x575151:h<-12?0x34494b:0x45534f):h<14?0x453b39:h<21?0x58463b:h<26?0x9a4e2a:h<48?0xa44620:h<55?0x70351c:0xc66e35
  return [x,y,z,toned(c,(.44+.46*a+.47*b+.19*sin(h))*1.41)]
 },0,stone)
 grid(p,238,48,(u,v)=>{
  let [x,y]=rim(u),n=noise(u*86,v*16)
  return [x*(1+.043*n),y*(1+.13*n),12.94-38*v,toned(y>0?0x844524:0x29414a,.38+n)]
 },0,stone)
 for(let i=0;i<1930;i++){
  let [x,y]=rim(rand()),f=r(.94,1.45),d=r(.07,1.07)
  rock(p,pick(y>0?[0x783719,0x8f5042,0x472b24,0x412e2b,0x753e27]:[0x313d3f,0x4c575c,0x485055,0x235451]),x*f,y*f,r(10.3,12.14),1.41*d,.55*d,d,stone,[r(-.6,.3),x,.26])
 }
 for(let side of [-1,1]){
  for(let i=0;i<510;i++){
   let x=side*r(15.5,22.17),z=r(-15,11.5),d=r(.27,1.53),y=r(-4.7,7.51)
   rock(p,pick(y>1?[0x702715,0x9c5729,0x69331a,0x542f1e]:[0x203e43,0x383239,0x384751,0x444554]),x,y,z,d,d*1.625,d,stone,[.27,x*.77,.339])
  }
 }
 // Silhouettes of the further bank in suspended red dust.
 for(let j=0;j<11;j++){
  let x=r(-18,17),z=r(-15,-7),h=r(2.2,4.7)
  let fork=[x-.54,2.2+h*.53,z]
  rod(p,0x653c1d,[x,1.94,z],fork,.163,'wood')
  for(let i=0;i<13;i++){
   let tip=[x+r(-3.32,3.7),2.14+h+r(-.52,.41),z+r(-2,2)]
   rod(p,0x75431c,fork,tip,.06,'wood')
   for(let j=0;j<6;j++)rock(p,pick([0x936523,0x553315,0x73531e,0x6b431a]),tip[0]+r(-.77,.75),tip[1]+r(-.31,.29),tip[2],r(.6,1.66),r(.23,.48),1.35,'leaf')
  }
 }
 let bank=grid(p,160,36,(u,v)=>[u*42-21,2.11+.91*noise(u*11,v*4)+.34*noise(u*72,v*51),-17+12*v],0xae7837,'sand')
 for(let i=0;i<1500;i++){
  let x=r(-21,21),z=r(-10,-5.6),y=2.6
  rod(p,pick([0xd79936,0xdeb966,0xcb8a3c,0xffcc67]),[x,y,z],[x+.21,y+r(.41,1.12),z],r(.014,.034),'leaf')
 }
}
function ford(p){
 // Two stones make a sill with a skylight cut clean through the centre.
 for(let s of [-1,1]){
  let a=s<0?-19:1.36,b=s<0?-1.36:19
  grid(p,164,48,(u,v)=>{
   let x=mix(a,b,u),z=11.89-27*v
   return [x,1.943+.029*noise(x*3,z*4),z,toned(0x973911,.68+.63*noise(x*.71,z*.46))]
  },0,'wet')
 }
 for(let i=0;i<3200;i++){
  let x=r(-18,18),z=r(-6.5,11.28),d=r(.018,.122)
  if(abs(x)<1.4&&z>4.1&&z<10)continue
  rock(p,pick([0x91491c,0x7c5029,0xba6032,0x63432f,0xd79b5b]),x,1.936,z,d*1.62,d*.47,d,'wet',[0,x,.3])
 }
 // Cap above the span tapers at the lens cut.
 for(let k=0;k<2;k++){
  let a=k?13.85:-20,b=k?20:9.16
  grid(p,202,12,(u,v)=>{
   let x=mix(a,b,u),d=noise(x*1.91,v*9),y=1.99-.32*v-.39*v*abs(sin(x*.528))**3+.079*d
   return [x,y,11.51+.205*d,toned(v<.23?0xbb6f39:v<.61?0x91421c:0x6a301c,.61+.91*d)]
  },0,stone)
 }
 // Red hanging taproots and fine rootlets.
 for(let j=0;j<133;j++){
  let x=r(-17,17),z=r(9.1,11.46),d=r(.39,1.18)*(.46+.65*abs(sin(x*.528))),w=r(.011,.061)
  if(abs(x)<1.42||x>9&&x<14)continue
  let q=[x,1.84,z]
  for(let i=1;i<=8;i++){
   let end=[q[0]+r(-.11,.11),1.84-i*d/8,z+.08*sin(i*.91)]
   rod(p,0x54321b,q,end,w*(1-i*.102),'wood')
   if(i%2===1){
    let dx=r(-.22,.24)
    path(p,0x794621,[end,[end[0]+dx,end[1]-.11,z],[end[0]+1.43*dx,end[1]-.24,z+.034]],.007,'wood')
   }
   q=end
  }
 }
 for(let i=0;i<1303;i++){
  let x=r(-18,18),y=1.87-.28*abs(sin(.529*x)),s=r(.027,.18)
  if(x>9&&x<14)continue
  rock(p,pick([0x793618,0x99421f,0x4b2c1e,0x73382b,0xbf6435]),x,y+r(-.103,.099),r(11.51,11.73),s*1.3,s*.87,s,stone,[x*.86,1,r(-.17,.37)])
 }
 grid(p,24,5,(u,v)=>[u*2.8-1.4,1.951,v*26-14.33],0xaec9c9,glass)
 // The long skylight, glazing bars and bronze tie plates sit just under the ford.
 for(let k of [-1,1]){
  box(p,0x413a31,1.42*k,1.88,.09,.09,.1,23,iron)
  for(let j=0;j<15;j++)box(p,0x74562e,1.42*k,1.79,11-j*1.65,.18,.077,.16,iron)
 }
 for(let j=0;j<8;j++)box(p,0x5f4d37,0,1.91,11.31-j*2.1,2.9,.064,.051,iron)
}
function station(p){
 // Riveted, open-web bridge. Sidewalk and service lamps continue behind the cut.
 let paint=0x265153,dark=0x1a3439,bolt=0xc99049
 for(let i=-97;i<=97;i++){
  let x=.19*i
  box(p,pick([0x915535,0xa76440,0xb48050,0x925734,0x9c633b]),x,-1.012,7.27,.181,.108,2.63,'wood')
  for(let z of [6.15,8.36])cyl(p,0x573522,x,-.955,z,.014,.009,.014,iron)
 }
 for(let z of [6.04,8.48]){
  box(p,dark,0,-1.159,z,37,.224,.145,iron)
  for(let k of [-1,1])box(p,paint,0,-1.159+.103*k,z,37,.042,.284,iron)
  for(let j=-113;j<=113;j++)add(p,'e',bolt,j*.161,-1.16,z+.069,.019,.019,.018,iron)
 }
 for(let j=-3;j<=3;j++){
  let cx=j*5.88
  for(let z of [6.12,8.54]){
   for(let n=0;n<=28;n++){
    let angle=n*PI/28,d=cos(angle),h=sin(angle)
    let pos=(a,f)=>[cx+cos(a)*2.846*f,-.679+sin(a)*2.404*f,z]
    let u=pos(angle,1),v=pos(angle,.927)
    if(n>0){
     for(let f of [1,.927])rod(p,f===1?paint:dark,pos(angle-PI/28,f),pos(angle,f),f===1?.077:.043,iron,'c')
     rod(p,0x55726b,pos(angle-PI/28,n%2?1:.927),pos(angle,n%2?.927:1),.027,iron)
    }
    if(n%2===0){
     rod(p,paint,u,v,.029,iron)
     add(p,'e',bolt,u[0],u[1],z+.062,.032,.032,.024,iron)
    }
   }
   for(let s of [-1,1]){
    let x=cx+s*2.846
    box(p,dark,x,-.72,z,.197,.54,.194,iron)
    box(p,paint,x,-.906,z,.34,.099,.377,iron)
    for(let k of [-1,1])cyl(p,bolt,x+k*.109,-.839,z+.129,.025,.068,.025,iron)
   }
   // Fitted porcelain insulator and the wire cage around a glowing filament.
   if(z>7)for(let s of [-1,1]){
    let x=cx+s*2.18,y=.886
    rod(p,bolt,[x+.11*s,.69,z],[x,.882,z+.24],.025,iron)
    cyl(p,dark,x,y+.143,z+.23,.11,.081,.11,iron)
    cyl(p,0xffd178,x,y+.018,z+.23,.081,.206,.081,lit)
    cyl(p,dark,x,y-.111,z+.23,.102,.047,.102,iron)
    for(let k=0;k<6;k++)rod(p,0x50412c,[x+.092*cos(k*PI/3),y-.114,z+.23+.092*sin(k*PI/3)],[x+.092*cos(k*PI/3),y+.135,z+.23+.092*sin(k*PI/3)],.009,iron)
   }
  }
  for(let x of [-2.79,-2.16,-1.42,0,1.42,2.16,2.79]){
   let y=2.395*sqrt(max(0,1-(x/2.846)**2))-.635
   rod(p,paint,[cx+x,y,6.093],[cx+x,y,8.566],.043,iron)
  }
 }
 for(let j=-13;j<=13;j++){
  let x=j*1.381
  rod(p,paint,[x,-.96,6.09],[x,.124,6.09],.034,iron)
  if(abs(x)>2.32)rod(p,paint,[x,-.96,8.4],[x,.048,8.4],.031,iron)
  rod(p,paint,[x,-1.37,5.99],[x,-1.37,3.33],.086,iron)
 }
 for(let h of [-.67,-.39,.111]){
  rod(p,0x886a3f,[-18,h,6.1],[18,h,6.1],h>0?.047:.017,iron)
  for(let s of [-1,1])rod(p,0x966d41,[2.75*s,h-.052,8.39],[18*s,h-.052,8.39],h>0?.043:.011,iron)
 }
 grid(p,45,12,(u,v)=>[36*u-18,-1.381,10.3-6.97*v],0x69acc1,glass)
 for(let x=-18;x<=18;x+=2.76){
  box(p,dark,x,-1.402,7,.064,.088,7.4,iron)
  for(let j=0;j<3;j++)box(p,paint,x+j*.15,-1.454,8.1,.027,.028,5.8,iron)
 }
 // Sloping windows into the Canadian run behind the path.
 for(let j=0;j<12;j++){
  let x=-16.5+3*j
  box(p,paint,x,-.345,3.29,.11,2.18,.135,iron)
  box(p,paint,x+1.5,-.993,3.3,3,.12,.13,iron)
  // The continuous pane is fitted into these frames in strata().
 }
}

function service(p){
 // Air around the caged filaments. The falloff also warms the wood immediately below each one.
 let lamps=new T.InstancedMesh(new T.PlaneGeometry(1.34,1.42),new T.ShaderMaterial({side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`varying vec2 v;
   void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;
   void main(){float r=length(v-.5);float f=max(0.,exp(-11.4*r)-.004);gl_FragColor=vec4(1.,.513,.115,.77*f);}`}),14)
 let it=0,o=new T.Object3D
 for(let i=-3;i<=3;i++)for(let side of [-1,1]){
  let x=i*5.88+side*2.18;o.position.set(x,.904,8.914);o.updateMatrix();lamps.setMatrixAt(it++,o.matrix)
 }
 lamps.renderOrder=6;lamps.computeBoundingSphere();p.add(lamps)
 // Contact darkening on the planks. The brass flask and the resting knee cast different footprints.
 let contact=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:`
   varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;
   void main(){float r=length(v-.5);float f=1.-smoothstep(.02,.49,r);gl_FragColor=vec4(.023,.013,.009,.78*f);}`}),5)
 let dark=[[.17,7.816,.68,.87],[.419,8.278,.131,.231],[.034,7.844,.179,.149],[.061,7.482,.138,.219],[-.429,8.104,.125,.113]]
 dark.forEach(([x,z,w,d],i)=>{o.position.set(x,-.9563,z);o.scale.set(w,d,1);o.rotation.x=-PI*.5;o.updateMatrix();contact.setMatrixAt(i,o.matrix)})
 contact.renderOrder=1;contact.computeBoundingSphere();p.add(contact)
 for(let s of [-1,1]){
  // Insulated power line, loops of slack cable and a covered junction.
  for(let i=-3;i<3;i++){
   let pts=[]
   for(let j=0;j<=16;j++){
    let u=j/16
    pts.push([(i+u)*5.88,1.583-.41*sin(PI*u),5.32+s*.052])
   }
   path(p,0x221e1c,pts,.017,iron)
   box(p,0x716245,i*5.88,1.596,5.327,.158,.223,.178,iron)
   rod(p,0x5a4129,[i*5.88,1.606,5.327],[i*5.88,1.91,5.327],.018,iron)
  }
 }
}
function ranger(p){
 let r0=figure(p,.184,-1.385,7.79,{hairStyle:'crop',shirt:0x969250,trim:0x454d29,skin:0x814128,pants:0x565638,shoes:0x402f23,grip:.69,hair:0x1e1713,seed:79})
 let g=r0.root,h=group(r0.head,0,-.037,-.009)
 let fill=new T.ShaderMaterial({uniforms,vertexColors:true,side:T.DoubleSide,
 vertexShader:`varying vec3 pt,np,col;
 void main(){pt=position;np=normal;col=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:streamCommon+`
 varying vec3 pt,np,col;
 void main(){
  vec3 n=normalize(np);float key=max(0.,dot(n,normalize(vec3(-.56,.27,.79))));
  float rim=max(0.,dot(n,normalize(vec3(.8,.29,-.3))));
  float tex=grain7((pt.xy-.64*pt.z)*542.);
  vec3 c=col*(vec3(.24,.31,.39)+vec3(.936,.782,.572)*key+.82*vec3(.44,.74,.91)*rim);
  c*=.86+.29*tex;
  c+=vec3(.055,.043,.027)*pow(max(0.,dot(n,normalize(vec3(-.378,.28,.851)))),32.);
  gl_FragColor=vec4(c,1.);
 }`})
 g.traverse(obj=>{if(obj.isMesh)obj.material=fill})
 r0.leg(-1,[-.15,.495,.053],[-.129,.433,-.419],-.19)
 r0.leg(1,[.237,.941,.392],[.241,.427,.433])
 r0.arm(-1,[-.277,1.119,.077],[-.182,1.144,.407],.76)
 r0.arm(1,[.31,1.111,.099],[.213,1.035,.385],.28)
 // Sun-faded bush hat and braided leather cord.
 cyl(h,0x897344,0,.108,0,.175,.017,.172,cloth)
 egg(h,0x88733d,0,.153,-.013,.116,.069,.117,cloth)
 cyl(h,0x8f814b,0,.149,-.011,.114,.077,.115,cloth)
 cyl(h,0x44341e,0,.135,-.011,.119,.029,.119,'wood')
 for(let k=0;k<72;k++){
  let a=k*TAU/72
  rod(h,0xb6ac6b,[.173*sin(a),.109,.171*cos(a)],[.173*sin(a+.063),.109,.171*cos(a+.063)],.0017,cloth)
 }
 for(let s of [-1,1]){
  box(g,0x797747,s*.101,1.296,.135,.112,.112,.036,cloth)
  box(g,0xaa9e5f,s*.101,1.329,.16,.119,.038,.014,cloth)
  egg(g,0xc09b66,s*.101,1.327,.171,.008,.008,.003,iron)
  box(g,0x474627,s*.166,1.445,.012,.092,.019,.179,cloth)
  box(g,0xc3a34f,s*.166,1.456,.058,.073,.006,.012,cloth)
 }
 // Shoulder radio, coil, belt pouches and map case.
 box(g,0x282c23,.126,1.394,.152,.065,.112,.04,iron)
 cyl(g,0x111918,.144,1.498,.146,.005,.111,.005)
 for(let j=0;j<6;j++)box(g,0x6b6954,.126,1.401-.008*j,.176,.049,.003,.005)
 egg(g,0xff6730,.106,1.43,.174,.005,.005,.003,lit)
 for(let j=0;j<28;j++){
  let a=j*.258
  egg(g,0x171d1d,.164+.032*sin(a),1.344-.013*j,.136+.023*cos(a),.008,.008,.009)
 }
 for(let k of [-1,1]){
  box(g,0x664227,k*.168,1.004,.03,.096,.139,.124,'wood')
  box(g,0x814f2e,k*.168,1.044,.096,.102,.062,.016)
  egg(g,0xd9aa6e,k*.168,1.031,.105,.008,.008,.003,iron)
 }
 // The rim chip has a dark metal core, exposed enamel and discontinuous rust.
 let mug=group(g,-.067,1.143,.419)
 let ceramic=0xe5e4c1,navy=0x182c34
 let pattern=[[0,-.054,navy],[.044,-.054,navy],[.047,-.053,navy],[.048,-.05,navy],[.048,-.048,navy],[.0479,-.047,ceramic],[.0479,.0369,ceramic],[.048,.039,ceramic],[.05,.04,navy],[.051,.043,navy],[.0503,.046,navy],[.047,.0471,navy],[.0447,.044,navy],[.044,.04,ceramic],[.044,-.042,ceramic],[0,-.042,ceramic]]
 let cup=grid(mug,144,pattern.length-1,(u,v,i,j)=>{
  let a=u*TAU,[d,y,c]=pattern[j]
  let k=ss(.176,.033,abs(sin(a+.213)))*ss(.0385,.046,y)*ss(.4,.9,cos(a))
  return [d*sin(a),y-k*.0029,d*cos(a),k>.21?0x4a2a1c:c]
 },0,iron)
 cup.material=new T.ShaderMaterial({uniforms,vertexColors:true,side:T.DoubleSide,
 vertexShader:`varying vec3 pt,col,np;void main(){pt=position;col=color;np=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:streamCommon+`
 varying vec3 pt,col,np;
 void main(){
  vec3 n=normalize(np); if(dot(n,vec3(.0,.3,.88))<.0)n=-n;
  float rim=grain7(pt.xy*1684.);float drip=grain7(pt.xy*583.);
  float ellipse=length((pt.xy-vec2(-.009,.044))*vec2(148.,112.))+.63*(drip-.52);
  vec3 c=col;
  if(ellipse<1.31&&pt.z>.03)c=mix(vec3(.046,.025,.017),vec3(.34,.095,.029),.59*rim+smoothstep(.79,1.27,ellipse));
  float corrode=(1.-smoothstep(.038,.041,pt.y))*smoothstep(.016,.03,.042-pt.y)*step(.74,rim)*smoothstep(.81,1.26,ellipse)*(1.-smoothstep(1.44,1.91,ellipse));
  c=mix(c,vec3(.357,.076,.023),corrode*.87);
  float a=pow(max(.0,dot(n,normalize(vec3(.39,.17,1.)))),29.);
  gl_FragColor=vec4(c*(.45+.48*abs(n.x)+.07*rim)+a*.31*vec3(.59,.82,.98),1.);
 }`})
 let tea=mesh(mug,new T.CylinderGeometry(.044,.044,.002,86),0x783313,'iron',0,.036,0)
 tea.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`varying vec3 pt;void main(){pt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:streamCommon+`
 varying vec3 pt;
 void main(){
  float r=length(pt.xz);
  float t=mod(tm-74.26,2.1),a=sin(783.*r-38.*t)*exp(-180.*abs(r-.052*t));
  float spec=smoothstep(.033,.034,pt.z+pt.x*.23);
  vec3 c=mix(vec3(.124,.044,.011),vec3(.331,.118,.021),smoothstep(.014,.044,r));
  c+=vec3(.12,.173,.182)*(spec+.48*a+.29*grain7(pt.xz*306.));
  gl_FragColor=vec4(c,1.);
 }`})
 let points=[]
 for(let i=0;i<=14;i++){let a=i/14*PI;points.push([-.042-.045*sin(a),.03*cos(a)-.002,0])}
 path(mug,ceramic,points,.006)
 for(let i=0;i<2;i++){
  let q=group(mug)
  add(q,'t',0xffce87,0,.03715,0,.034,.034,.012,iron,[PI/2,0,0])
  animate(q,t=>{let u=mod(t-74.27-i*.19,2.1);q.scale.setScalar(.04+cl(2*u));q.visible=u<.53})
 }
 // A simple field flask and folded survey on the planks.
 for(let [y,r0,h,c] of [[.148,.059,.286,0x536d5f],[.315,.044,.048,0xa1aea5],[ .345,.05,.034,0x202726],[.019,.061,.028,0x252625]])cyl(p,c,-.429,-.954+y,8.104,r0,h,r0,iron)
 for(let i=0;i<4;i++)box(p,i%2?0xe6c581:0xceaf71,-.303+i*.074,-.949+.003*(i%2),8.236,.074,.003,.219,'base',[0,.02,.039*(i%2?1:-1)])
 for(let i=0;i<4;i++){
  let line=[]
  for(let k=0;k<22;k++)line.push([-.326+.013*k,-.943,8.16+.051*i+.011*sin(k*.61+i)])
  path(p,i===2?0x21648a:0x76532f,line,.0017)
 }
 animate(g,t=>{
  let focus=sin(1.3*t),u=ss(.03,.36,mod(t-74.19,8))*(1-ss(1.3,2.01,mod(t-74.19,8)))
  r0.head.rotation.set(.193+.067*focus-u*.39,-.245+.107*cos(t*.776)+.157*u,.031*sin(t*.89))
  mug.rotation.z=.035*sin(3.58*t)
 })
}
function den(p){
 const d=group(p,11.54,.902,11.461)
 let bed=grid(d,135,31,(u,v)=>{
  let x=(u-.5)*5.68,f=1-smooth(x),q=noise(16*u,4*v)
  return [x,-.25+.067*q+1.31*v, -.77+.77*f+.092*q,toned(0x8b351a,(.49+.51*f+.61*q)*(.71+.31*sin(17*v)))]
  function smooth(x){return ss(2.56,.73,abs(x))}
 },0,stone)
 grid(d,78,21,(u,v)=>{
  let x=u*5.54-2.77,y=-.08+.04*sin(17*u)+.42*max(0,x-1.15)+.38*max(0,-x-1.54)
  return [x,y,.46-v*1.3,toned(0x964322,.55+.81*noise(u*41,v*11))]
 },0,stone)
 for(let j=0;j<490;j++){
  let x=r(-2.65,2.66),y=-.164+.421*max(0,x-1.26)+.38*max(0,-x-1.38),z=r(.03,.55),s=r(.017,.115)
  if(j%2===1)y=1.023-.38*max(0,abs(x)-1.39)+r(-.056,.075)
  rock(d,pick([0x6f2a16,0x934527,0xa14a1e,0x51291a]),x,y,z,s*1.26,s,s,stone,[x,y,z])
 }
 for(let j=0;j<348;j++){
  let x=r(-1.62,1.39),z=r(-.51,.44),pebble=r(.008,.037)
  rock(d,pick([0x8d4c2a,0xbc7442,0xb15123,0x793918]),x,-.015+.027*sin(6*x),z,pebble*1.53,pebble,pebble,stone)
 }
 for(let j=0;j<28;j++){
  let x=r(-2.56,2.42)
  path(d,0x53351e,[[x,1.09,.21],[x-.104,.942,.242],[x+.046,r(.714,.87),.28]],.008,'wood')
 }
 let hide=0xab7758,ear=0xc58866,tip=0x4f2e22
 egg(d,hide,-.064,.255,.048,.468,.27,.234,'base',[0,0,-.115])
 egg(d,0x94634b,-.304,.23,.046,.281,.262,.213)
 egg(d,hide,.257,.249,.05,.222,.186,.142)
 for(let s of [-1,1]){
  egg(d,hide,-.239,.161,.048+s*.157,.119,.167,.076)
  egg(d,hide,.171,.12,.048+s*.102,.076,.153,.061)
  for(let x of [-.25,.23]){
   egg(d,tip,x,-.002,.046+s*.114,.083,.041,.045)
   for(let k=-1;k<=1;k++)egg(d,0xc69967,x+.08,.001,.046+s*.114+.019*k,.031,.011,.01)
  }
 }
 let tail=[[-.36,.28,.055],[-.562,.201,.044],[-.705,.126,.056],[-.859,.083,.14],[-1.012,.055,.166],[-1.226,.06,.216]]
 for(let i=1;i<tail.length;i++){let w=.116-.018*i;rod(d,hide,tail[i-1],tail[i],w,'base','c');egg(d,hide,...tail[i],w,w,w)}
 let head=group(d,.319,.282,.071)
 egg(head,0xb07957,.081,.013,0,.143,.132,.12)
 egg(head,0xb0815f,.209,-.048,.016,.13,.071,.077,'base',[0,0,-.38])
 egg(head,0xdf9978,.295,-.079,.018,.044,.047,.065)
 for(let s of [-1,1]){
  egg(head,tip,.325,-.066,.018+s*.029,.012,.014,.012)
  egg(head,0x221813,.148,.044,s*.098,.017,.016,.013)
  egg(head,0xffe5c3,.153,.051,s*.11,.004,.004,.003,lit)
  let q=group(head,.05,.088,s*.064)
  egg(q,hide,0,.112,0,.051,.144,.032)
  egg(q,0x764239,.009,.12,s*.012,.041,.107,.025)
  egg(q,ear,.013,.119,s*.026,.03,.092,.016)
  animate(q,t=>q.rotation.set(.268*s+.17*sin(4*t+s),.52*s,.36+.196*s+.05*cos(t*3.8)))
 }
 animate(head,t=>head.rotation.set(.1*sin(1.07*t),-.247-.091*sin(.87*t),.087*cos(2.51*t)))
}

function strata(p,b){
 // One continuous bed, leaving glazed strips on the two sides of the path.
 for(let k of [-2,-1,1]){
  let a=k>0?9.09:k===-1?3.34:-17,z1=k>0?11.81:k===-1?5.66:3.27
  grid(b,178,39,(u,v)=>{
   let x=u*39-19.5,z=mix(a,z1,v),n=noise(x*2.1,z),y=1.49+.096*n+.042*noise(x*5,z*6)
   if(z<3.28)y=-.37+.21*n
   return [x,y,z,toned(0x0e4752,.31+n)]
  },0,stone)
  for(let j=0;j<(k===-2?1000:k===-1?920:2270);j++){
   let x=r(-19.1,19.1),z=r(a,z1),d=r(.037,.194)
   if(z<3.26)d*=1.51
   add(b,'p',pick([0x27414a,0x466469,0x345356,0x416368,0x516666,0x243f42]),x,z<3.28?-.29:1.586,z,d*1.53,d*r(.43,.89),d,'base',[r(-.2,.2),r(0,TAU),r(-.29,.29)])
  }
 }
 // Sockets for the girders. This grey-blue seam wraps the rear window well.
 for(let j=0;j<1467;j++){
  let x=r(-18,18),z=r(11.32,11.87),d=r(.025,.12)
  rock(b,pick([0x233643,0x485e62,0x31545c,0x34454a]),x,r(1.22,1.52),z,d*1.52,d,d,stone,[x,z,.33])
 }
 grid(b,210,18,(u,v)=>{
  let x=39*u-19.5,n=noise(x,v*6)
  return [x,1.14+v*.451,11.58+.136*n,toned(0x314147,.59+n)]
 },0,stone)
 for(let k of [-1,1])grid(p,63,16,(u,v)=>{
  let x=k*(1.31+17.69*u),n=noise(x*2.11,v*6)
  return [x,1.886-.134*n+.04*sin(21*x),4.1+7.1*v,toned(0x7f351c,.67+n)]
 },0,stone)
 // Bedrock above the windows and retaining wall behind the overflow.
 grid(p,188,18,(u,v)=>{
  let x=-19+u*38,n=noise(x*1.87,v*6.1)
  return [x,.626+1.281*v,3.11+n*.23,toned(v>.52?0x913919:0x662c16,.76+n)]
 },0,stone)
 grid(p,102,5,(u,v)=>[-19+38*u,.655,3.26-20.2*v,0x0d3036],0,stone)
 // The window well and upper reach share the same continuous underwater haze.
 for(let j=0;j<780;j++){
  let x=r(-17,17),z=r(-12,-6.51),d=r(.1,.71),k=noise(x*.29,z*.25)
  rock(b,pick([0x234751,0x31565b,0x215864,0x1b414b]),x,-.096+k*.59,z,d*1.56,d,d,stone,[r(-.29,.34),x,.14])
 }
 for(let j=0;j<67;j++){
  let x=r(-16,16),z=r(-9.4,-6.41),l=r(.54,1.74),w=r(.012,.043),a=r(-1,1),k=pick([0x1d5150,0x1b373d,0x384c42])
  let start=[x,.12,z]
  for(let i=1;i<=8;i++){
   let pt=[x+.084*i+.18*sin(i*.52+a),.12+i*l/8,z+.27*sin(i*.65)]
   rod(b,k,start,pt,w*(1-.069*i),'wood')
   if(i%2===1)rod(b,k,pt,[pt[0]+.28,pt[1]+.18,pt[2]+.11],w*.41,'wood')
   start=pt
  }
 }
 let marine=grid(p,20,4,(u,v)=>[38*u-19,-1.42+2.118*v,3.24],0)
 marine.material=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,vertexShader:`varying vec3 pt;void main(){pt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:streamCommon+`
 varying vec3 pt;
 void main(){
  float w=grain7(vec2(pt.x*4.+pt.y*1.8+tm*.51,tm*.14));
  float k=w*(1.-smoothstep(-1.51,.22,pt.y));
  vec3 c=mix(vec3(.011,.068,.113),vec3(.157,.598,.669),k);
  gl_FragColor=vec4(c,.17+.26*w);
 }`});marine.renderOrder=4
 for(let j=-6;j<=6;j++){
  let x=j*3
  for(let z of [3.33,3.48]){
   for(let y of [-1.289,.519])box(p,0x213936,x,y,z,3.121,.118,.12,iron)
   for(let s of [-1,1])rod(p,0x7c522c,[x+1.48*s,-1.41,z],[x+1.48*s,.57,z],.081,iron)
   for(let s of [-1,1])for(let f of [-1,1])rod(p,0x315550,[x+1.16*s,f>0?.54:-1.26,z],[x+1.48*s,f>0?.215:-.953,z],.083,iron)
  }
 }
 // Soft shafts across the cold current.
 let light=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float tm;varying vec2 v;
 void main(){float q=1.-abs(2.*v.x-1.); gl_FragColor=vec4(.18,.76,.84,.13*q*q*sin(3.14159*v.y)*(.76+.24*sin(v.x*12.+tm)));}`})
 let beams=new T.InstancedMesh(new T.PlaneGeometry(1,4.1),light,136),axis=new T.Object3D
 for(let j=0;j<136;j++){
  axis.scale.x=r(.051,.78);axis.position.set(r(-16,16),3.077,r(-.71,10.79));axis.rotation.z=-.454+r(-.052,.06)
  axis.updateMatrix();beams.setMatrixAt(j,axis.matrix)
 }
 beams.computeBoundingSphere();beams.renderOrder=4;b.add(beams)
}
function fall(p){
 // Gravity separates the shaken laterite, kicked-up spray and suspended silt.
 const count=2410,points=new T.BufferGeometry,arr=[],phases=[]
 for(let i=0;i<count;i++){
  let layer=i<1340?0:1
  arr.push(r(-16,16),layer===0?r(-4.54,-1.63):layer===1?r(1.41,1.93):2.267,layer===0?r(-5,11.16):layer===1?r(6,11.29):r(-4,10.5))
  phases.push(layer,rand(),rand())
 }
 points.setAttribute('position',new T.Float32BufferAttribute(arr,3));points.setAttribute('phase7',new T.Float32BufferAttribute(phases,3))
 let cloud=new T.Points(points,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:`
 attribute vec3 phase7;uniform vec2 pix;uniform float tm;varying vec4 paint;
 void main(){
  vec3 p=position;float h=phase7.z;float u=fract(tm*(.76+.61*h)+phase7.y);
  float a=sin(u*3.14159);
  float d=.006;
  if(phase7.x<.5){
   p.x+=1.9*sin(u*6.283);p.y+=.18*cos(u*6.283);paint=vec4(.76,1.,1.,.62*a);d=.004+.009*h;
  }else if(phase7.x<1.5){
   p.y-=2.72*u*u;p.x+=.48*h*u;
   a*=.19+.78*(1.-smoothstep(.05,.56,mod(tm-74.16+.07*p.x,1.115)));
   paint=vec4(.82,.33,.091,a);d=.003+.009*h;
  }else{
   p.y+=a*(.076+h*.29);p.x+=u*.61;paint=vec4(1.,.78,.45,.79*a);d=.005+.018*h;
  }
  vec4 view=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*view;
  gl_PointSize=clamp(pix.y*d/max(.1,-view.z),.8,8.);
 }`,fragmentShader:`
 varying vec4 paint;void main(){gl_FragColor=paint*(1.-smoothstep(.24,.51,length(gl_PointCoord-.5)));}`}))
 p.add(cloud);cloud.renderOrder=4
}
registerSection(7,{
 build(blade){
  let p=group(blade,0,0,O),a=local(p,0,0,0,510),b=group(a)
  b.rotation.z=PI
  gorge(p);ford(a);station(a);herd(a);run(b);veil(a,false);veil(b,true);ranger(a);den(a);fall(a);strata(a,b);service(a)
 },
 views:{
  section:[A7(-.78,1.68,20.89),A7(0,-.72,7.72),50,74.36],
  gallery:[A7(-2.54,.123,10.03),A7(.26,-.192,7.697),53,74.55],
  ford:[A7(-4,2.52,12.91),A7(.1,2.92,8.05),45,74.03],
  run:[B7(-.9,3.07,13.1),B7(.1,2.92,9.9),46,130.52],
  ranger:[A7(-.387,.114,9.465),A7(.154,-.162,7.982),48,74.52],
  mug:[A7(.129,-.119,8.404),A7(.12,-.213,8.211),34,74.19],
  den:[A7(12.092,1.32,13.46),A7(11.49,1.21,11.53),41,74.42],
  mouth:[A7(-6,1.9,49.1),A7(0,1,8),45,74.39]
 },
 keys:[
  [5.55,A7(28,151,295),A7(0,4,2),56],
  [5.94,A7(-5.7,8,37),A7(-1.3,1.52,6),49],
  [6.08,A7(-4,2.52,12.91),A7(.1,2.92,8.05),45],
  [6.22,A7(-2.05,.78,12.56),A7(-.18,.02,8.5),52],
  [6.38,A7(-.63,.163,9.85),A7(.181,-.069,7.817),48],
  [6.57,A7(-.387,.114,9.465),A7(.154,-.162,7.982),48],
  [6.76,A7(.62,-.48,10.63),A7(.22,-.369,7.87),51],
  [6.99,A7(-.78,1.68,20.89),A7(0,-.72,7.72),50],
  [7.13,A7(1.6,1.3,30.16),A7(0,1.4,7.8),47],
  [7.30,A7(-23,137,287),A7(0,2,3),54]
 ],
 reverse:[
  [5.55,B7(13,168,286),B7(0,3,5),54],
  [5.92,B7(4.66,8.39,44),B7(-1.5,2.39,5),48],
  [6.12,B7(1.7,2.06,18.8),B7(0,1.62,7.8),52],
  [6.31,B7(-.9,3.07,13.1),B7(.1,2.92,9.9),46],
  [6.47,B7(-.35,2.76,12.77),B7(-.166,2.736,11.48),40],
  [6.68,B7(-.049,2.761,12.58),B7(.096,2.727,11.48),37],
  [6.84,B7(.39,2.54,13.82),B7(.28,2.64,10.91),47],
  [7.07,B7(1.7,.34,22.56),B7(0,.0,8),47],
  [7.30,B7(21,131,284),B7(0,3,2),55]
 ]
})
})();
