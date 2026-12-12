;(()=>{
// Two water tables, one trench. All coordinates in metres in the rotating blade.
const brine='straitSubmerged', timbers=[0x9c5a32,0x713f2c,0xa16b48,0x663f2d,0x976547,0xa77342]
const deepUniforms={tm:uniforms.tm,seedTex:uniforms.seedTex,invBlade:{value:new T.Matrix4()},fin:{value:V(9,198,3596)}}
const oceanLight=`
uniform float tm;
uniform mat4 invBlade;
uniform sampler2D seedTex;
uniform vec3 fin;
float nz(vec2 uv){return texture(seedTex,uv/512.).r;}
float fBm(vec2 uv){return .51*nz(uv)+.28*nz(uv*2.21)+.14*nz(uv*5.02)+.07*nz(uv*10.6);}
float rays(vec3 p){
 float l=p.x+.31*p.y-.52*p.z;
 vec2 q=vec2(l*.24+1.1*sin(.27*tm+.016*l),p.y*.003+tm*.055);
 float t=.52*nz(q*.48)+.22*nz(q*2.1)+.18*nz(q*5.6)+.08*nz(q*10.8);
 return smoothstep(.36,.89,t)*(.65+.35*sin(.082*l+tm*.13));
}
float ripple(vec2 uv){
 float w=nz(uv*2.63-tm*.18);
 float v=nz(uv*.67+vec2(.09,-.19)*tm+w*.39)-nz(uv*.81+tm*.14);
 return pow(max(0.,1.-abs(v)*3.),6.);
}
vec3 waterlight(vec3 p){
 float surface=smoothstep(29.,467.,abs(p.y));
 float flare=exp(-pow(abs((p.y-210.)*.0059),2.));
 vec3 c=mix(vec3(.001,.011,.047),vec3(.007,.405,.48),surface);
 c+=vec3(.0,.122,.193)*flare;
 c+=vec3(.055,.345,.337)*rays(p)*(.26+surface*.61+flare*.34);
 return c*(1.-.58*smoothstep(35.,110.,abs(p.x)));
}`
function ocean(p){
 const U=deepUniforms
 animate(p,t=>{
   U.invBlade.value.copy(blades[0].matrixWorld).invert()
   if(typeof mother!=='undefined'&&mother?.position)U.fin.value.copy(mother.position)
 })
 // Independent light response for immersed objects. Optical length is measured from
 // the closer of the water boundary or the eye, so the dive works from either side.
 mats[brine]=new T.ShaderMaterial({uniforms:U,vertexColors:true,side:T.DoubleSide,
 vertexShader:`
 uniform mat4 invBlade;
 varying vec3 P,N,C;
 void main(){
   vec4 v=vec4(position,1.);
   vec3 no=normal; C=color;
   #ifdef USE_INSTANCING
     mat3 im=mat3(instanceMatrix);
     no=im*(no/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
     v=instanceMatrix*v;
     #ifdef USE_INSTANCING_COLOR
       C*=instanceColor;
     #endif
   #endif
   P=(invBlade*modelMatrix*v).xyz;
   N=normalize(mat3(invBlade)*(normalize(normalMatrix*no)*mat3(viewMatrix)));
   gl_Position=projectionMatrix*modelViewMatrix*v;
 }`,fragmentShader:oceanLight+`
 varying vec3 P,N,C;
 void main(){
   vec3 eye=(invBlade*vec4(cameraPosition,1.)).xyz;
   vec3 ray=P-eye;
   float D=length(ray);
   float depth=clamp(min(min((3599.-P.z)/max(.18,-ray.z/D),450.-abs(P.y)),D),0.,180.);
   vec3 nn=normalize(N)*sign(dot(N,-ray));
   float fres=pow(1.-abs(dot(nn,ray/D)),4.);
   vec2 q=P.xy+.57*P.z;
   float large=fBm(q*.92),dust=nz(q*16.);
   float sheen=ripple((P.xz+vec2(.35,.12)*P.y)*.59);
   vec3 l=normalize(vec3(-.47,.78,.45));
   float sunlight=max(0.,dot(nn,l));
   vec3 c=C*((.37+.64*large+.46*dust)*(.6+.72*fBm(q*7.5)))*(.25+sunlight*1.91);
   c*=mix(vec3(1.),vec3(.29,.73,.89),smoothstep(0.,33.,depth)*.85);
   c+=vec3(.1,.48,.51)*(.23+sunlight)*sheen*(.09+.68*large)*(.54+.85*rays(P));
   c+=vec3(.13,.52,.63)*fres*.31;
   vec2 f=P.xy-fin.xy+vec2(.15,.45)*(fin.z-P.z);
   float sh=length(f*vec2(.52,.144));
   sh=min(sh,length((f+vec2(0.,1.5))*vec2(.17,.79)));
   c*=1.-.78*(1.-smoothstep(.64,1.43,sh))*smoothstep(0.,5.,fin.z-P.z);
   float tr=exp(-depth*mix(.013,.025,smoothstep(24.,70.,depth)));
   vec3 col=mix(waterlight(P),c,tr);
   col=mix(col,vec3(.42,.64,.75),1.-exp(-max(D-depth,0.)*.000197));
   gl_FragColor=vec4(col,1.);
 }`})
 grid(p,67,145,(u,v)=>{
   let x=220*(u-.5),cut=ss(96,47,abs(x)),depth=450-cut*(109-14*noise(.035*x,14)),y=depth*(2*v-1)
   return [x,y,3372+noise(x*.018,y*.018)*33+noise(x*.05,y*.1)*7,0x184042]
 },white,brine)
 // Clear moving boundary. A narrow air slot follows both rail transition curves.
 let skin=grid(p,124,200,(u,v)=>{
   let x=Math.sign(u-.5)*110*pow(abs(u*2-1),1.67),y=(v-.5)*900
   let lip=3381+sqrt(max(0,220**2-max(0,abs(y)-237)**2))
   return [x,y,mix(3599-x*x/8700,min(3599,lip),ss(38,3.25,abs(x)))]
 },white)
 skin.material=mats.straitSkin=new T.ShaderMaterial({uniforms:{...U,bed:uniforms.bed,bedDepth:uniforms.bedDepth,hasBed:uniforms.hasBed,pix:uniforms.pix,clip:uniforms.clip},side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,allowOverride:false,
 vertexShader:`
 uniform float tm;
 varying vec3 P,N;
 void main(){
   P=position;
   P.z+=.127*sin(.7*P.x+.88*P.y+tm)+.053*cos(.99*P.y-tm*.78)+.04*sin(2.36*P.x+tm*1.78);
   N=normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
 }`,fragmentShader:oceanLight+`
 uniform sampler2D bed,bedDepth;uniform float hasBed;uniform vec2 pix,clip;
 varying vec3 P,N;
 void main(){
   vec3 ray=P-(invBlade*vec4(cameraPosition,1.)).xyz;
   float D=length(ray);
   vec2 q=(P.xy+vec2(1.,.32)*P.z);
   vec2 uv=q*vec2(.41,1.32);
   float w=fBm(uv+vec2(.16,.3)*tm),g=fBm(uv*3.82-tm*.57);
   float rain=nz(uv*11.8+vec2(.0,tm));
   vec3 nn=normalize(N+vec3(.16*(w-.5),.42*(g-.5),0.));
   float fres=pow(1.-abs(dot(nn,ray/D)),3.6);
   float foam=1.-smoothstep(.03,.56,450.-abs(P.y));
   float spec=smoothstep(.683,.89,w*.54+g*.35+rain*.11);
   float light=rays(P);
   float shade=1.-.63*(1.-smoothstep(1.8,2.1,abs(P.x-.95+.19*w)))*(1.-smoothstep(263.,311.,abs(P.y)));
   vec3 c=waterlight(P)*(.74+.41*w)+vec3(.035,.15,.14)*light;
   c+=vec3(.44,.68,.87)*fres*.58+vec3(.34,.68,.70)*(spec+.73*foam);
   float a=.10+.26*fres+.32*foam+.046*light+.14*spec;
   c*=shade;
   if(hasBed>.5){
    vec2 uv=gl_FragCoord.xy/pix;
    vec2 off=vec2(g-.5,w-.5)*(.00082+.0018*fres)*(1.-smoothstep(90.,410.,D));
    vec2 bend=uv+off;
    float backZ=clip.x/(1.-texture(bedDepth,bend).r*(1.-clip.x/clip.y));
    if(backZ>1./gl_FragCoord.w){
      vec3 tr=texture(bed,bend).rgb;
      float st=.15+.125*fres;
      c=(c*a+tr*(1.-a)*st)/(a+(1.-a)*st);
      a+=(1.-a)*st;
    }
   }
   // The immersed half of the bend is seen edge on. Fade the outer
   // skin under its spray so the near rail is legible against the water.
   float openArc=smoothstep(216.,302.,abs(P.y))*(1.-smoothstep(8.,62.,abs(P.x)));
   float slant=1.-smoothstep(.02,.48,abs(dot(normalize(N),ray/D)));
   a*=1.-.95*openArc;
   a*=1.-.48*slant*smoothstep(212.,232.,abs(P.y));
   gl_FragColor=vec4(c,a);
 }`})
 skin.material.onBeforeRender=readRiverBed;skin.renderOrder=4
 // Looking up along the rail, the water column filters the undersides of
 // the fishing hulls. Scatter only between the eye and the upper water table.
 for(let h of [301,416]){
   let volume=grid(p,16,24,(u,v)=>[220*(u-.5),h,3373+226*v],white)
   volume.material=mats['straitUplight'+h]=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
   vertexShader:`varying vec3 P;void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:oceanLight+`
   varying vec3 P;
   void main(){
    vec3 eye=(invBlade*vec4(cameraPosition,1.)).xyz;
    float lip=3381.+sqrt(max(0.,48400.-pow(P.y-237.,2.)));
    float shore=mix(3599.,min(3599.,lip),1.-smoothstep(3.25,38.,abs(P.x)));
    float span=smoothstep(0.,29.,shore-P.z)*smoothstep(0.,12.,P.z-3373.)*(1.-smoothstep(79.,109.,abs(P.x)));
    float a=span*smoothstep(.5,49.,P.y-eye.y);
    float w=fBm(P.xz*.27+vec2(-.37,.18)*tm),streak=rays(P);
    vec3 colour=vec3(.003,.274,.345)*(.65+.53*w)+vec3(.029,.38,.40)*streak;
    colour+=.041*ripple(P.xz*.113);
    gl_FragColor=vec4(colour,a*(.15+.078*streak));
   }`})
   volume.renderOrder=3
 }
 // Shafts separated in space give parallax among the fish, shore and timbers.
 for(let z of [3458,3526,3565,3585]){
  let layer=grid(p,6,18,(u,v)=>[220*(u-.5),900*(v-.5),z],white)
  layer.material=mats['straitVolume'+z]=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,depthWrite:false,allowOverride:false,transparent:true,forceSinglePass:true,
   vertexShader:`varying vec3 P;void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);}`,
   fragmentShader:oceanLight+`
   varying vec3 P;
   void main(){
    float far=length(P-(invBlade*vec4(cameraPosition,1.)).xyz);
    float lip=3381.+sqrt(max(0.,48400.-pow(max(0.,abs(P.y)-237.),2.)));
    float shore=mix(3599.,min(3599.,lip),1.-smoothstep(3.25,38.,abs(P.x)));
    float fade=smoothstep(0.,25.,shore-P.z)*(1.-smoothstep(395.,450.,abs(P.y)));
    float intensity=rays(P);
    vec3 c=waterlight(P)*.73+vec3(.07,.43,.54)*intensity;
    gl_FragColor=vec4(c,fade*(.047+.21*intensity)*(1.-.65*smoothstep(200.,360.,abs(P.y))*(1.-smoothstep(12.,58.,abs(P.x))))*smoothstep(.6,12.,far));
   }`})
  layer.renderOrder=1
 }
}
function marineSnow(p){
 let pts=[],attr=[]
 function cloud(n,x,y,z,w,h,d,s){
  for(let i=0;i<n;i++){
   pts.push(x+r(-w,w),y+r(-h,h),z+r(-d,d))
   attr.push(r(0,TAU),r(.006,.027)*s,r(.11,.78))
  }
 }
 cloud(16800,0,0,3561,101,442,37,2.4)
 cloud(5000,3,187,3592,21,19,6,.66)
 cloud(3700,-52,136,3575,28,18,20,1.15)
 for(let [x,y,z] of [[-56,137,3579],[-72,135,3581],[33,194,3586],[-94,361,3592],[56,-375,3573]])cloud(272,x,y,z,1.5,8,1.4,2)
 let g=new T.BufferGeometry
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 g.setAttribute('drift',new T.Float32BufferAttribute(attr,3))
 let mat=mats.straitSnow=new T.ShaderMaterial({uniforms:{...deepUniforms,pix:uniforms.pix},allowOverride:false,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float tm;uniform vec2 pix;
   attribute vec3 drift;varying float value;
   void main(){
    float a=drift.x+tm*.4;
    vec3 p=position+vec3(.61*sin(a+.13*position.y),2.6*sin(a*.59),.42*cos(a));
    vec4 v=modelViewMatrix*vec4(p,1.);
    float pixels=drift.y*pix.y*projectionMatrix[1][1]/max(.1,-v.z);
    value=(.43+.53*drift.z)*smoothstep(.12,1.,pixels)*(.71+.21*sin(3.*a));
    gl_PointSize=clamp(pixels,1.,8.);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`varying float value;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.62,.95,1.,value*(1.-smoothstep(.16,.5,d)));}`})
 let s=new T.Points(g,mat);s.name='Strait marine snow'
 s.renderOrder=3;p.add(s)
}

// A school is a single draw. Each fish flexes its own forked tail and banks
// away from the moving whale, then drifts back into its place in the current.
function sardines(p){
 let verts=[],ix=[],colors=[],count=0,origins=[],motion=[]
 for(let [i,x] of [-.11,-.078,-.024,.058,.099,.126].entries()){
  for(let j=0;j<6;j++){
   let t=TAU*j/6,w=[.002,.009,.023,.027,.018,.004][i]
   verts.push(x,w*sin(t),w*.59*cos(t))
   colors.push(...(sin(t)>.11?[.045,.20,.29]:[.67,.96,1.]))
   if(i){let a=i*6+j,b=i*6+(j+1)%6;ix.push(a-6,a,b,b,b-6,a-6)}
  }
 }
 verts.push(-.151,.032,0,-.132,0,0,-.151,-.032,0)
 colors.push(.21,.5,.49,.86,.78,.45,.21,.53,.61)
 ix.push(0,36,37,37,38,0)
 for(let [n,x,y,z,w,h,d,size] of [[1020,10,197,3595,12,3.9,2.3,.93],[670,5,176,3594,19,2.7,3.1,1.12],[1560,-54,143,3571,19,6,7,1.13],[900,-43,122,3582,16,2.9,5,1.38],[550,54,243,3576,21,4,7,1.1],[1340,30,-202,3561,44,11,13,1.73],[920,-12,383,3554,44,6,22,1.7],[1380,23,-426,3500,40,5.8,33,1.33]]){
  for(let i=0;i<n;i++){
    let u=r(-1,1),q=r(0,TAU),radius=sqrt(rand()*(1-u*u)),dx=u*w
    origins.push(x+dx,y+h*(radius*sin(q)+.56*sin(4*u)+.13*cos(8*u)),z+d*cos(q)*radius)
    motion.push(r(.64,1.28)*size,r(0,TAU),u,dx/w)
    count++
  }
 }
 let g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('tone',new T.Float32BufferAttribute(colors,3));g.setIndex(ix)
 g.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(origins),3))
 g.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array(motion),4))
 g.instanceCount=count;g.boundingSphere=new T.Sphere(V(0,0,3550),475)
 let shoal=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:deepUniforms,allowOverride:false,
 vertexShader:`
 attribute vec3 origin,tone;
 attribute vec4 motion;
 uniform float tm;uniform vec3 fin;
 varying vec3 col;
 void main(){
  float a=motion.y+tm*12.;
  float b=origin.y*.23+origin.x*.18+tm*.62;
  vec3 v=position;
  v.z+=sin(a+v.x*24.)*max(0.,.044-v.x)*.18;
  v*=motion.x;
  vec3 c=origin+vec3(3.52*sin(.29*tm+.32*motion.z),.58*cos(b)+.33*cos(a*.18),.26*cos(a*.06));
  vec3 q=c-fin;
  float nearWhale=1.-smoothstep(.36,1.32,length(q*vec3(.158,.081,.194)));
  float flee=sign(q.x)*nearWhale;
  c+=vec3(5.65*flee,.91*sign(q.y)*nearWhale,-.64*nearWhale);
  float theta=.21*cos(b)+.28*sin(a*.24)+.68*flee;
  v.xy=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*v.xy;
  float yaw=1.57-1.57*tanh(9.*cos(.29*tm+.32*motion.z))+.27*sin(a*.17);
  v.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*v.xz;
  col=tone*(.17+.86*pow(max(0.,cos(b+motion.y*.21)),5.))+vec3(.03,.08,.12);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(c+v,1.);
 }`,fragmentShader:`varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}`}))
 shoal.name='Sardine ribbons';p.add(shoal)
}
function molas(p){
 for(let [x,y,z,scale,yaw] of [[-54,133.4,3582.6,1,-.18],[-60,135,3581.8,.74,2.9],[-49,137,3578.7,.79,.53],[-46,132.8,3584,.51,3.3]]){
 let a=local(p,x,y,z,530),fin=[]
 a.scale.setScalar(scale)
 // Blunt nose, laterally compressed barrel and scalloped clavus.
 grid(a,28,30,(u,v)=>{
   let t=TAU*u,b=pow(sin(v*PI),.62),s=sin(t),j=.82*b*s
   let c=new T.Color(0xd5dbce).lerp(new T.Color(0x4c6468),ss(-.59,.52,j)).multiplyScalar(.76+.38*noise(32*u,27*v))
   return [1.12-v*(2.04-.065*s),j,.29*b*cos(t),c]
 },white,brine)
 grid(a,9,29,(u,v)=>[-.52-u*(.49+.061*cos(44*v)-.22*(2*v-1)**2),1.05*(v-.5),.05*sin(v*3.1),u<.84?0x738788:0x425656],white,brine)
 for(let side of [-1,1]){
  let g=group(a,-.32,.55*side,0)
  grid(g,14,20,(u,v)=>[-.27*v+.24*(u-.5)*(2.7-2.4*v),side*v*(.91+.29*u),.037*sin(u*PI),v>.89?0x5b7279:0x6c888e],white,brine)
  fin.push(g)
  egg(a,0xcead72,.84,.13,side*.173,.086,.086,.045,brine)
  egg(a,0x131b24,.85,.13,side*.211,.059,.061,.025,brine)
  egg(a,white,.86,.15,side*.235,.011,.01,.007,lit)
  egg(a,0x4b6467,.33,-.058,side*.266,.234,.071,.035,brine,[0,.18*side,.45])
  path(a,0x425054,[[.546,.076,.24*side],[.515,-.01,.257*side],[.539,-.128,.236*side]],.013,brine)
 }
 egg(a,0x273738,1.106,-.056,0,.032,.041,.05,brine)
 animate(a,t=>{let w=t*.37+x;a.position.set(x+1.36*sin(w),y+.39*sin(.7*w),z+.54*cos(w));a.rotation.set(.19*sin(w),yaw+.28*cos(w),.13*cos(.67*w));fin[0].rotation.x=.43*sin(1.83*t+x);fin[1].rotation.x=-.43*sin(1.83*t+x+.7)})
 }
}

// Incised tephra beds, folded ash, storm-weathered alluvium and the near rim.
const ash=[0x363337,0x493e3a,0x282b34,0x46404a,0x573a35,0x605956,0x2c2731,0x70615b]
const mud=[0x655447,0x736150,0x8f7a60,0x95826b,0x8b664b,0x54493c,0x6f5647,0x5b4947]
function banks(p){
 for(let s of [-1,1]){
  let swell=(y,z)=>noise(y*.013,z*.022)*16+5*sin(y*.024+s*1.3+z*.018)+noise(y*.1,z*.051)*4
  grid(p,73,302,(u,v,I,J)=>{
   let y=886*(v-.5),z=mix(3370,3597,u),d=swell(y,z),n=noise(z*.09,y*.07)
   let c=new T.Color((y>0?ash:mud)[floor(.1*y+4+.87*sin(.04*z+.07*y)+n*.59)&7])
   c.multiplyScalar(.62+.58*n+.3*noise(15*u,71*v))
   return [s*(104-d+rand()*2.7),y,z,c]
  },white,brine)
  // A vertical section in the foreground with broken horizontal flow bands.
  grid(p,38,337,(u,v)=>{
    let y=(v-.5)*878,x=mix(91-swell(y,3597),132,u),rim=sqrt(3600*3600-x*x)
    let a=y+.092*x+2.3*sin(x*.085+.022*y)+.91*noise(3*u,y*.22)
    let b=noise(y*.11,u*7),c=new T.Color((y>0?ash:mud)[floor(a*.18)&7])
    return [s*x,y,rim+(b-.67)*3.4+rand()*.82,c.multiplyScalar(.76+.61*b)]
  },white,stone)
  for(let i=0;i<3700;i++){
   let y=r(-426,425),w=.24+7.8*rand()**2,d=r(.26,1.34),z=r(3410,3595),x=104-swell(y,z),c=pick(y>0?ash:mud)
   let breadth=w*r(.6,2.7)
   rock(p,c,s*x,y,min(z,3597-max(breadth,w*1.55)),w*1.55,w*d,breadth,brine,[r(-.2,.2),r(-1,1),r(-.26,.26)])
  }
  for(let i=0;i<1300;i++){
   let y=r(-429,429),w=r(.48,6),x=r(94-swell(y,3597),126)
   rock(p,pick(y>0?ash:mud),s*x,y,sqrt(3600**2-x*x)+r(-.72,1.34)-.72*w,w*r(.7,1.7),w*r(.22,1.1),w*.89,stone,[r(-.5,.5),r(-.5,.5),r(-.32,.32)])
  }
 }
 // The break exposes patches of madieri and dense foundation piles in the mud.
 for(let s of [-1,1]){
  let q=local(p,s*84,-420,3587,860);q.rotation.z=PI
  for(let k=0;k<4;k++){
   let dx=9*s*k,dy=2.3*k,cz=-12+k*3
   for(let i=0;i<23;i++){
    for(let j=0;j<13;j++){
     let x=dx+.36*i,z=cz+.37*j,y=dy+r(-.11,.12),rad=r(.118,.177),len=r(1.4,4.8)
     let pt=[x+r(-.18,.18),y-len,z+r(-.11,.11)]
     rod(q,pick(timbers),[x,y,z],pt,rad,brine,'c')
     cyl(q,0xc39d70,...pt,rad*.84,.025,rad*.84,brine)
     if(j===12)for(let n=0;n<5;n++)add(q,'e',pick([0x887758,0xd8d4bb,0xbdb395]),x+r(-.073,.073),y-r(.18,1.45),z+rad,.067,.1,.034,brine,[r(-.4,.4),0,r(-.7,.7)])
    }
    box(q,pick(timbers),dx+.36*i,dy+.1,cz+2.16,.346,.19,5.07,brine)
   }
   for(let j=0;j<4;j++)for(let i=0;i<8;i++)box(q,0xc4b69a,dx+i+(.47*(j%2)),dy+.48+j*.46,cz+2.15,.979,.451,4.98,brine)
   for(let i=0;i<12;i++)rock(q,pick(mud),dx+r(-.4,8),dy-3.5,r(cz-.36,cz+4.1),r(2,7),r(1,3.3),r(2,5),brine)
  }
 }
}
function shrine(p){
 let g=local(p,12,186.3,3577,1200)
 // The collapsed tiled approach remains directly behind the whale's path.
 for(let i=0;i<65;i++){
  let x=r(-6,65),w=r(3.8,9.1)
  rock(g,pick(ash),x,-11.6-w*.57-x*.067-r(0,4),-8+r(-6,4),w*1.9,w*1.3,w*1.22,brine,[.17,r(0,1),r(-.4,.34)])
 }
 // Sediment wall sheared away under the approach. Keep all stone below the tile bed.
 for(let i=0;i<700;i++){
   let x=r(-7,78),y=-6.4-.14*x-r(0,5)-max(0,x)*r(0,.42),z=r(-16,4),w=r(.38,3.45)
   rock(g,pick(ash),x,y-w*.6,z,w*1.98,w*.85,w*1.34,brine,[r(-.23,.22),r(-.57,.65),-.23])
 }
 for(let i=0;i<58;i++)box(g,pick([0x868477,0x65645b,0xb6a577]),r(-6.4,6.4),-6-r(0,.7),r(-5,5),1.58,.68,1.48,brine,[0,r(-.26,.26),r(-.034,.034)])
 for(let x of [-5.4,-3.1,3.1,5.4])for(let z of [-3.7,3.7]){
   cyl(g,0x933c20,x,-2,z,.233,8.27,.233,brine)
   cyl(g,0xbb9b67,x,1.36,z,.287,.26,.287,brine)
   box(g,0x643d2a,x,1.82,z,1.48,.54,.66,brine)
   box(g,0x723d20,x,2.32,z,1.13,.49,2.47,brine)
   for(let t of [-1,1])rod(g,0xaf5321,[x,.45,z],[x+1.26*t,1.87,z],.122,brine)
 }
 box(g,0x512a1b,0,-1.73,-1.72,7.96,6.88,3.49,brine)
 for(let x=-3.3;x<=3.31;x+=.185)box(g,0x9d5022,x,-1.4,.051,.083,4.9,.107,brine)
 for(let j=0;j<4;j++)box(g,0x9d4b29,0,.93-j*1.37,.077,7.8,.094,.105,brine)
 for(let i=0;i<78;i++){
  let x=r(-7.1,7.1),y=r(-5.4,-5.16),z=r(3.9,4.79)
  for(let j=0;j<5;j++)rod(g,pick([0x449364,0x598b49,0xd3793e]),[x,y,z],[x+r(-.17,.17),y+r(.14,.88),z+r(-.26,.26)],.049,brine)
 }
 for(let s of [-1,1]){
  for(let i=-37;i<=37;i++){
   let x=i*.202,up=.012*x*x
   let last
   for(let j=0;j<=5;j++){
    let y=5.25-.86*j+.043*j*j+up*j*.2,z=s*j*1.19
    if(j)rod(g,pick([0x46616c,0x5a6d6d,0x3e545b]),last,[x,y,z],.122,brine)
    last=[x,y,z]
   }
  }
  box(g,0x91361e,0,1.89,4.7*s,13.52,.25,.34,brine)
 }
 rod(g,0x2e4a58,[-7.9,5.23,0],[7.9,5.23,0],.24,brine,'c')
 box(g,0x631e13,0,-5.37,0,14.6,.61,9.98,brine)
 for(let i=0;i<5;i++)box(g,0x8a8975,0,-5.65-i*.32,5.2+i*.51,4.11,.36,.61,brine)
}
function wreck(p){
 let g=local(p,-52,127,3574,1160)
 // Follow the masonry courses down through the collapsed quay to the keel.
 for(let i=0;i<72;i++){
  let x=r(-49,24),h=1.8+11.2*ss(-18,-48,x)
  rock(g,pick([0x615f55,0x6d6357,0x594946,0x80796a]),x,-11+h*.48,r(-14,3),r(5,14),r(4,9),r(4,12),brine,[0,r(-1,1),r(-.21,.22)])
 }
 for(let j=0;j<7;j++)for(let i=0;i<41;i++){
  let x=-46.5+1.87*i+.82*(j%2),fallen=ss(-31,-18,x),d=ss(-30,-22,x)-ss(-22,-12,x)
  if(fallen*rand()>.77)continue
  box(g,pick([0xb1a48f,0x958c7a,0x7a7663,0xd0bf9d]),x,7.6-j*.73-9.6*fallen+r(-.7,.8)*d,-1.5+j*1.03+r(-1,1)*d,1.82,.78,4.78,brine,[r(-.37,.37)*fallen,r(-.6,.6)*fallen,-.39*d+r(-.25,.25)*fallen])
 }
 for(let i=0;i<420;i++){
  let x=r(-42,20)
  rock(g,pick([0x7e735c,0x736752,0xa4937e,0x504942]),x,-4+7*ss(-19,-40,x)+r(-1.64,.49),r(1,12),r(.24,2.9),r(.29,1.95),r(.26,2.31),brine,[r(-.46,.4),r(0,3),r(-.27,.36)])
 }
 for(let i=0;i<253;i++){
   let x=r(-23,-6),z=r(-3.9,2.7),w=r(.31,2.5)
   rock(g,pick([0x784c3b,0x73664c,0x5c5e46,0x84755e]),x,-.13-.115*x-w*.84-r(.1,2.27),z,w*1.48,w,w*1.63,brine,[.21,r(-1,1),r(-.57,.31)])
 }
 let h=group(g);h.rotation.set(.28,-.19,-.093)
 const section=(i,j,s,out=.02)=>{
  let u=i/21,flare=pow(max(0,1-u**4),.64),raise=j/13
  return [u*(14.38+1.87*raise),-.94+5.19*raise+.77*u*u+1.12*u**6,s*(.27+(3.53+out)*flare*pow(raise,.49))]
 }
 for(let s of [-1,1]){
  for(let i=-21;i<=21;i++){
   let limit=(s>0&&i>-5&&i<14)?floor(r(4,14)):floor(r(12,16))
   for(let j=0;j<limit;j++)rod(h,pick(timbers),section(i,j,s),section(i,j+1,s),.138,brine,'l')
   if(i===21)continue
   for(let j=0;j<13;j++){
    if(s>0&&j>3&&(i>-6&&i<13||i>-9&&i<17&&rand()<.46))continue
    if(rand()<.041)continue
    let a=V(...section(i,j,s,.17)),b=V(...section(i+1,j,s,.17)),c=a.clone().lerp(b,.5),v=b.clone().sub(a)
    box(h,j===11?0x8b2719:pick(timbers),...c.toArray(),v.length()+.04,.386,.182,brine,new T.Quaternion().setFromUnitVectors(X,v.normalize()))
    if(j===11||j===3)rod(h,j===11?0xd8aa65:0x303332,a.toArray(),b.toArray(),.077,brine)
   }
   if(s<0&&(abs(i)>8||rand()<.33))rod(h,pick(timbers),section(i,11,s),section(i,11,-s),.145,brine)
   else if(s===1&&abs(i)<=9&&rand()<.77){let a=section(i,11,-1);rod(h,pick(timbers),a,[a[0]+r(-.34,.35),a[1]-r(.32,1.53),r(-1.8,2.4)],.108,brine)}
   if(abs(i)>11)for(let k=0;k<3;k++){
    let v=section(i,11.46,s)
    box(h,pick(timbers),v[0]-.267+k*.216,v[1],v[2]*.49,.21,.1,abs(v[2]),brine,[0,0,i*.012])
   }
  }
 }
 rod(h,0x61351e,[-15.92,-.78,0],[15.48,-.76,0],.36,brine)
 // Snapped mizzen, leaning mast, yards and catenaries.
 for(let [x,height,dx] of [[-7,18,-3.4],[3.4,11,.77],[10.5,7.56,1.13]]){
  let head=[x+dx,height,-.55]
  rod(h,0x9a6b46,[x,-.5,0],head,.289,brine,'c')
  for(let i=0;i<4;i++){
   let offset=i*.235/height
   rod(h,0x574231,[x+dx*(1-offset),height-i*.235,-.55],[x+dx*(1-offset-.006),height-i*.235-.11,-.55],.328,brine)
  }
  for(let s of [-1,1]){
   for(let j=0;j<4;j++){
    let end=section(Math.round(x*1.16)+j-2,11,s)
    let a=V(...head),b=V(...end),pts=[]
    for(let k=0;k<=10;k++){let u=k/10,pt=a.clone().lerp(b,u);pt.y-=sin(PI*u)*(.37+.27*j);pt.z+=.22*sin(PI*u);pts.push(pt.toArray())}
    path(h,0x625340,pts,.031,brine)
   }
  }
 }
 rod(h,0x654732,[-15.47,14.2,-1.84],[-3.29,14.62,1.01],.189,brine,'c')
 rod(h,0x9c6d42,[10.33,4.4,0],[21.92,9.31,0],.213,brine,'c')
 rod(h,0x6e5946,[21.92,9.31,0],[3.43,11,-.55],.046,brine)
 for(let j=0;j<3;j++){
  let span=[.32,.16,.27][j],start=[0,.4,.73][j]
  grid(h,31,8,(u,v)=>{
    let t=start+u*span,l=.7+sin(PI*u)*1.77+3*(1-u)+.43*sin(u*18)+.22*rand()
    return [mix(-15.47,-3.29,t)+v*.36,mix(14.19,14.61,t)-v*l,mix(-1.84,1.01,t)+.73*sin(PI*v)+.23*sin(44*t),v>.91?0xb29563:0xc3bca1]
  },white,brine)
 }
 // Fractured deck, sea fans and tube clusters along the shaded side.
 for(let i=0;i<63;i++){
   let x=r(-12,12),y=r(.19,.88),z=r(-.87,1.5)
   box(h,pick(timbers),x,y,z,r(.48,4.25),r(.117,.208),r(.14,.33),brine,[r(-.27,.42),r(-.65,.45),r(-.35,.29)])
 }
 for(let i=0;i<100;i++){
  let u=r(-19,19),j=u> -6&&u<14?3:r(6,12),base=section(u,j,1,.27),c=pick([0xe0713e,0xf5a74b,0xb83e32,0xa4484a,0x997448])
  let twig=(x,y,z,h0,a,n)=>{
   let tip=[x+h0*sin(a),y+h0*cos(a),z+.11*h0]
   rod(h,c,[x,y,z],tip,.069*h0,brine)
   if(n>0)for(let side of [-1,1])twig(...tip,h0*r(.47,.84),a+side*r(.32,.84),n-1)
  }
  twig(...base,r(.12,.41),r(-.41,.42),3)
 }
 for(let i=0;i<1290;i++){
  let u=r(-19,19),j=u>-6&&u<14?r(.8,3):r(.74,11.87),base=section(u,j,1,.27),w=r(.029,.107)
  rock(h,pick([0xb5b287,0xd0c49e,0x7c805c,0x944534]),...base,w,w*.77,w*.65,brine)
 }
 for(let j=0;j<33;j++){
  let a=r(0,TAU),x=r(-14,15),z=r(4.1,9),len=r(.18,1.28)
  for(let i=0;i<8;i++)rod(g,pick([0x42694b,0x587347,0x746e35]),[x,-2,z],[x+cos(a+i)*len*.4,-2+len*r(.6,1.5),z+sin(a+i)*len*.41],.064,brine)
 }
 for(let i=0;i<147;i++){
  let x=r(-15.8,16.2),y=-2.57+r(-.28,.33),z=r(5.4,10),c=pick([0xe4683b,0xc9452c,0xe6a251,0xa35138,0xb5384b])
  for(let j=0;j<5;j++)rod(g,c,[x,y,z],[x+r(-.23,.26),y+r(.15,.7),z+r(-.18,.22)],r(.053,.12),brine)
 }
}

function spring(p){
 let g=local(p,102,319,3603.4,820)
 // A little fumarole in a scalloped ledge, just outboard of the waterline.
 grid(g,79,14,(u,v)=>{
   let a=TAU*u,rad=.76+v*.67+.064*sin(8*a)+r(-.065,.065)
   return [rad*8.2*cos(a),rad*4.82*sin(a)+1.96,4.62-10*v*v+rand()*.73,pick(ash)]
 },ink,stone)
 for(let i=0;i<358;i++){
  let a=r(0,TAU),rad=r(.74,1.34),sz=r(.29,1.39)
  rock(g,pick(ash),8.7*rad*cos(a),4.9*rad*sin(a)+2.3,r(.18,4.23),sz*r(.8,2.37),sz,sz*r(1,2.1),stone,[r(-.47,.47),r(-1,1),r(-.3,.3)])
 }
 for(let i=0;i<120;i++)rock(g,pick(ash),r(-7,7),r(-2.82,-1.32),r(-1,4),r(.7,2.2),r(.46,1.3),r(.54,2.6),stone)
 let y=.05
 egg(g,0x237f79,0,y-.26,2.27,5.36,.42,2.95,lit)
 egg(g,0x33c4be,0,y,2.27,5.33,.19,2.92,water)
 for(let i=0;i<155;i++){
  let t=r(0,TAU),v=r(.9,1.12),w=r(.097,.62),x=5.25*cos(t)*v,z=2.39+2.82*sin(t)*v
  rock(g,pick([0x8e806a,0x564e46,0x282727,0xa89768]),x,y+.016,z,w*1.64,w*r(.65,1.11),w*1.16,'wet',[0,t,.25])
  rock(g,pick([0xe1ac45,0xeee0a5,0xe6cc85]),x*.98,y+.071,z-.07*sin(t),w*1.47,w*.64,w,'sand')
 }
 mats.straitSteam=new T.ShaderMaterial({uniforms:deepUniforms,transparent:true,depthWrite:false,
 vertexShader:`
 varying vec3 N,P;
 void main(){vec4 v=instanceMatrix*vec4(position,1.);P=v.xyz;N=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*v;}`,
 fragmentShader:oceanLight+`
 varying vec3 N,P;
 void main(){
   float n=fBm(P.xy*vec2(5.,2.5)+vec2(.5*P.z,-tm*1.29));
   float d=max(0.,normalize(N).z);
   gl_FragColor=vec4(.79,.89,.87,.085*d*d*d*n*(1.-smoothstep(1.4,2.93,P.y)));
 }`})
 let steam=group(g)
 for(let i=0;i<11;i++){
  let x=r(-3.89,3),z=2.54+r(-1.24,.71),phase=r(0,TAU)
  let plume=group(steam,x,0,z)
  for(let j=0;j<28;j++){
   let h=r(.03,2.33),rad=.061+h*.189
   add(plume,'e',0xece7d8,r(-rad,rad),h,r(-rad,rad),rad*1.72,.26+rad*1.36,rad,'straitSteam')
  }
  animate(plume,t=>{plume.position.y=.26+.163*sin(t*2.1+phase);plume.rotation.z=.082+.22*sin(t*.69+phase);plume.scale.y=.94+.28*cos(t*.93+phase)})
 }
 for(let i=0;i<6;i++){
  let o=group(g,r(-3.31,3.31),.257,r(1.3,3.51))
  add(o,'t',0xd9feef,0,0,0,.27,.27,.27,lit,[PI/2,0,0])
  animate(o,t=>{let f=mod(.91*t+i/6,1);o.scale.set(f,1-f,f);o.position.y=.24-f*.07})
 }
}
function fishing(p){
 for(let [x,z,yaw] of [[48,3567,.23],[-35,3546,-.29],[-61,3498,.61]]){
  let g=local(p,x,450,z,1570),color=pick([0xcb4e31,0x284b6c,0x236b77])
  grid(g,32,12,(u,v)=>{
   let a=TAU*u
   return [6.8*cos(a)*(.57+.43*v),-1.08+v*2.15+.66*max(0,cos(a))**5,1.91*sin(a)*(.48+.52*v),v<.5?0x65281d:v>.83?white:color]
  },white,iron)
  egg(g,0xbda885,0,.89,0,6.31,.18,1.69)
  box(g,white,-1.8,1.81,0,3.5,1.5,2.77,iron)
  box(g,color,-1.8,2.59,0,3.91,.19,3.05,iron)
  for(let s of [-1,1]){
   for(let i=0;i<4;i++)box(g,0x24404b,-3.1+i*.826,2.04,s*1.39,.7,.61,.041,iron)
   for(let i=0;i<5;i++)add(g,'t',ink,-3.9+i*1.73,.74,s*1.82,.41,.41,.4,'base')
   rod(g,white,[0,1,s*1.21],[3.48,5.7,0],.035)
  }
  rod(g,white,[3.48,1,0],[3.48,6.17,0],.067,iron)
  rod(g,white,[-2,2.51,0],[-2,4.61,0],.046,iron)
  rod(g,ink,[-2,4.61,0],[3.48,6.17,0],.016)
  for(let i=0;i<7;i++)box(g,pick([0xe59338,0xb35231,0x729fbb]),r(.22,3),1.22,r(-1.07,.42),.67,.38,.5)
  person(g,2.5,1.01,.84,1,0xe1982a)
  animate(g,t=>{g.position.y=450+.119*sin(t*.91+x);g.rotation.set(.064*sin(1.83*t+z),yaw,.036*sin(.94*t+x))})
 }
}
registerSection(0,{
 build(p){ocean(p);banks(p);shrine(p);wreck(p);molas(p);sardines(p);marineSnow(p);spring(p);fishing(p)},
 views:{
   section:[[-34,138.3,3618],[-51,133.4,3574],38,2.8],
   strait:[[121,201,3829],[0,167,3583],56,1],
   mola:[[-51.1,134.26,3587.7],[-54,133.7,3582],36,1.7],
   spring:[[99,322.6,3616],[102,320,3606],43,32],
   shoal:[[22,190,3614],[12,189,3595.3],48,0],
   air:[[34,204,3608.5],[5,194,3602],50,0],
   rise:[[25,164,3605.5],[4,189,3602.7],61,0],
   sweep:[[38,213,3609.3],[6,194,3602],46,0],
   fall:[[31,186,3607.6],[4,193,3602],52,0],
   edge:[[51,238,3608],[4,191,3599],49,0],
   gap:[[30,195,3608.2],[4,193,3603],55,0],
   wake:[[33,196,3604.2],[4,189,3602.2],53,0],
   wing:[[34,190,3603.8],[4,189,3602.7],49,0],
   low:[[32,182,3604.3],[4,190,3602.1],52,0],
   over:[[43,209,3604.8],[4,184.3,3603.4],47,0],
   quay:[[-76,-418.45,3584],[-79,-420,3579],43,173],
   below:[[-20,145,3584],[-51,133,3574],43,4.9],
   temple:[[26,191,3599],[12,189,3577],37,1.4]
 }
})
})();
