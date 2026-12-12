
// Two lenses on the same encounter. Portrait seconds 12..18 map to world seconds 98..104.
const eclipseKeys=[
 [97.5,[105,365,473],[0,0,18],68],
 [98.19,[37,83,353],[5,1,80],65],
 [98.49,[15,54.3,340],[2,49,116],60],
 [98.71,[9,45.5,355],[0,33,151],59],
 [98.88,[5,25.7,366],[0,6,235],58],
 [99.27,[2,3,374],[0,0,333],53],
 [99.85,[-.8,1,367],[.3,0,332],48],
 [100.46,[-.9,.96,360.7],[0,.1,345],51],
 [101.13,[-.3,1.41,355.84],[.17,.77,347],61],
 [101.52,[.55,1.43,355.72],[.64,.97,343],62],
 [102.28,[1.73,.29,357.5],[2.2,-.38,342],52],
 [102.95,[.8,1,364],[5,-.6,339],51],
 [103.55,[-10,12,381.4],[5,1,318],61],
 [104.24,[-87,95,468],[30,18,112],68],
 [104.94,[-291,176,799],[2820,20,-2940],73]
],eclipsePortrait=[
 [12,[8,28,394],[-8,0,330],67],
 [12.71,[1.8,5.4,379],[-3,-2,342],64],
 [13.66,[-4,.24,369],[-2,-1.4,343],61],
 [14.41,[-1.26,.87,362],[-.3,.3,348],62],
 [15.04,[-.41,1.43,357.46],[-.27,.75,348],69],
 [15.51,[.64,1.44,357.19],[.84,.48,346],71],
 [16.29,[1.96,.51,357.5],[2.35,-1,343],63],
 [17.03,[5.37,-.45,355.8],[5.65,-2.2,339],56],
 [17.63,[8.58,-2.75,346.73],[8.58,-3.24,338],59],
 [18,[10.2,-2.57,339.31],[10.12,-2.81,336],64]
]
const core=group(scene)

;(()=>{


// Isolate identity & distribution from country build order and from the shared rig's random details.
const previousSeed=seed
seed=283761
const sRand=(a,b)=>r(a,b)
const seaCritters=local(core,0,0,0,1420)
const fxUniforms={tm:uniforms.tm,sun:uniforms.sun,seedTex:uniforms.seedTex}
const field=`
 uniform float tm;
 uniform vec3 sun;
 uniform sampler2D seedTex;
 float noise3(vec3 p){
  float h=floor(p.z);
  vec2 uv=(p.xy+vec2(67.,157.)*h+.5)/512.;
  return mix(textureLod(seedTex,uv,0.).g,textureLod(seedTex,uv+vec2(67.,157.)/512.,0.).g,smoothstep(0.,1.,fract(p.z)));
 }
 float grit(vec3 p){return .50*noise3(p)+.28*noise3(p.zxy*2.12)+.15*noise3(p.yzx*4.45)+.07*noise3(p*8.96);}
`
function shader(parent,g,order,vertexShader,fragmentShader,props={}){
 const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:fxUniforms,transparent:order>0,depthWrite:order===0,forceSinglePass:true,
   allowOverride:order===0,vertexShader:field+vertexShader,fragmentShader:field+fragmentShader,...props})
 const m=new T.Mesh(g,material)
 parent.add(m);m.renderOrder=order
 return m
}
const worldVert=`
 varying vec3 pos;
 void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
const fire=shader(core,new T.SphereGeometry(85,208,124),0,`
 varying vec3 p,wp;
 void main(){
  p=position;
  float h=grit(position*.144+vec3(.17,.21,-.1)*tm);
  wp=(modelMatrix*vec4(position+normal*4.4*(h-.50),1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,`
 varying vec3 p,wp;
 void main(){
  vec3 a=normalize(p)*85.;
  float rim=1.-clamp(dot(normalize(wp),normalize(cameraPosition-wp)),0.,1.);
  vec3 t=vec3(.32,-.5,.13)*tm;
  vec3 adv=vec3(grit(a*.059+t*.24),grit(a.yzx*.043-t*.18),grit(a.zxy*.055+t*.17));
  vec3 flow=a*.087+adv*2.74+t*.12;
  float f=grit(flow),rip=grit(flow*3.79-t*.31);
  float curl=grit(flow*1.33+1.62*vec3(f,rip,f)-t*.17);
  float line=abs(f+.16*rip-.575);
  float grain=grit(a*.79+adv*4.82+t*1.34);
  float cells=abs(grain-.49+.09*(rip-.5));
  float fine=1.-smoothstep(.003,.074,cells);
  float vein=(1.-smoothstep(.002,.030,line))*(.78+2.4*fine);
  float hot=smoothstep(.32,.72,curl+.13*(grain-.48)+.14*(rip-.5)+.13*rim);
  float raft=1.-smoothstep(.38,.48,f+.083*rip+.068*grain);
  vec3 carbon=mix(vec3(.026,.004,.002),vec3(.3,.027,.001),smoothstep(.33,.66,grain));
  vec3 c=mix(vec3(.54,.041,.006),vec3(1.44,.48,.026),hot);
  c=mix(c,vec3(1.55,1.2,.54),hot*hot*hot*(.55+.55*grain));
  c*=.8+.43*grain;
  c=mix(c,carbon,raft*.95);
  c+=vec3(1.1,.49,.136)*(vein*(.24+.56*hot)+.36*fine*fine*hot);
  c+=vec3(1.48,.58,.176)*pow(rim,3.)*(.62+1.27*fine);
  gl_FragColor=vec4(c,1.);
 }`,{side:T.FrontSide})
animate(fire,t=>fire.rotation.set(.016*t,.036*t,.011*t))
// The shell integrates only the column seen beside the limb. Occlusion is by ordinary depth.
shader(core,new T.SphereGeometry(179,96,52),1,worldVert,`
 varying vec3 pos;
 void main(){
  vec3 dir=normalize(pos-cameraPosition);
  float a=dot(-cameraPosition,dir);
  vec3 impact=cameraPosition+max(0.,a)*dir;
  float h=length(impact)-85.;
  float plumes=grit(normalize(impact)*29.-tm*.12);
  float energy=exp(-max(0.,h)*.051)*(.46+plumes*.7)+exp(-max(0.,h)*.22)*1.23;
  energy*=smoothstep(-3.,1.,h)*(1.-smoothstep(46.,91.,h));
  gl_FragColor=vec4(vec3(1.28,.45,.10),energy*.81);
 }`,{side:T.BackSide,blending:T.AdditiveBlending})
// Arch bundles start and end under the photosphere. Successive magnetic strands share a spine.
{
 let vs=[],ids=[],att=[]
 for(let j=0;j<32;j++){
  let a=sRand(0,TAU),b=Math.asin(sRand(-1,1)),L=sRand(14,48),H=sRand(8,31),twist=sRand(-.8,.8),rot=new T.Quaternion().setFromEuler(new T.Euler(b,a,sRand(0,TAU),'YXZ'))
  for(let h=0;h<6;h++){
   let base=vs.length/3,w=h===0?sRand(.45,1.12):sRand(.1,.48)
   let offset=sRand(-4.5,4.5)
   for(let k=0;k<=48;k++){
    let u=k/48,arc=sin(PI*u),x=L*(u-.5)-sin(u*TAU)*L*.127
    for(let d=0;d<4;d++){
     let angle=d*PI/2
     let v=V(x+w*cos(angle)*cos(u*PI)+sin(12*u+j)*.55,
      twist*H*arc+w*sin(angle)+offset+sin(22*u+h)*arc*.61,
      80+arc*(H+offset)+.88*sin(19*u+j)+w*cos(angle)*sin(u*PI)).applyQuaternion(rot)
     vs.push(...v.toArray());att.push(u,j*3+h*.47,w)
     if(k){let p=base+k*4+d,q=base+k*4+(d+1)%4;ids.push(p,p-4,q,q,q-4,p-4)}
    }
   }
  }
 }
 const geom=geo(vs,ids);geom.setAttribute('thread',new T.Float32BufferAttribute(att,3))
 const arcs=shader(core,geom,1,`
  attribute vec3 thread;
  varying vec3 v;
  void main(){
   v=thread;
   float pulse=.72+.28*sin(tm*.62+thread.y*.27);
   vec3 p=position+normalize(position)*sin(thread.x*3.14159)*((pulse-.7)*9.+1.5*sin(thread.x*22.-tm*1.51+thread.y));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,`
  varying vec3 v;
  void main(){
   float a=sin(v.x*13.37-tm*1.81+v.y);
   gl_FragColor=vec4(vec3(1.36,.214+.29*a*a,.05)*(.63+.76*v.z),.54+.32*a);
  }`,{blending:T.AdditiveBlending})
 animate(arcs,t=>arcs.rotation.copy(fire.rotation))
}


// Wet basalt at the root of each cut. Follow the blade's matrix without modifying
// the country, the sea level or the surveyed outer silhouette of the wedge.
for(let j=0;j<8;j++){
 let vertices=[],cells=[],n=72,h=119
 for(let v=0;v<=h;v++)for(let u=0;u<=n;u++){
  let a=(2*u/n-1)*PI/8,y=(v/h-.5)*760
  let apron=ss(0,3,min(u,v,n-u,h-v))
  let seam=noise(u*.099+j*8,v*.056+j)
  let d=500.83-apron*(1.8+seam*12+noise(u*.42+71*j,v*.123)*6.3+hash(u+j,v+j*9)*3.6)
  vertices.push(sin(a)*d,y,cos(a)*d)
  if(v<h&&u<n){let k=v*(n+1)+u;cells.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}
 }
 let rind=shader(core,geo(vertices,cells),0,`
  varying vec3 lp,wp,sn;
  void main(){
   lp=position;
   wp=(modelMatrix*vec4(position,1.)).xyz;
   sn=mat3(modelMatrix)*normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,`
  varying vec3 lp,wp,sn;
  void main(){
   vec3 N=normalize(sn),view=normalize(cameraPosition-wp);
   if(dot(N,view)<0.)N=-N;
   vec3 heat=-normalize(wp);
   float depth=length(wp-cameraPosition);
   vec3 p=lp*.034;
   float rough=grit(p*11.38);
   float ridge=grit(p+grit(p.zxy*2.6));
   float rip=grit(p.zxy*1.57+vec3(ridge,rough*.15,0.));
   float shard=abs(rip-.5+.21*(ridge-.5));
   float vein=exp(-76.*shard)*smoothstep(.49,.71,ridge);
   float glass=smoothstep(.52,.77,rough)*(.3+.7*smoothstep(.43,.67,rip));
   float incident=pow(max(0.,dot(reflect(-view,N),heat)),18.);
   float energy=min(1.,312000./dot(wp,wp));
   vec3 dark=vec3(.036,.029,.049)*(.58+rough*.79+ridge*.65);
   dark+=vec3(.133,.047,.023)*max(0.,dot(heat,N))*energy*(.53+rough*.57);
   dark+=vec3(.066,.069,.08)*max(0.,dot(sun,N));
   dark+=vec3(1.71,.58,.109)*glass*incident*energy;
   dark+=vec3(3.1,.64,.092)*energy*vein*(.71+.29*sin(1.64*tm+14.*ridge));
   float mist=1.-exp(-depth*.000077);
   gl_FragColor=vec4(mix(dark,vec3(.49,.56,.61),mist),1.);
  }`,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 rind.matrixAutoUpdate=false
 animate(rind,()=>{rind.matrix.copy(blades[j].matrixWorld);rind.matrixWorldNeedsUpdate=true})
}


// Render the far arc, exit surface, animals, then the entry surface. Two framebuffer copies
// preserve the actual changing world behind the waves, including transparencies and the other arc.
const shell=new T.TorusGeometry(325,55,88,592).rotateX(-PI/2)
const surfaceVertex=`
 varying vec3 pos,restN;
 varying float swell;
 void main(){
  if(projectionMatrix[2][3]==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float a=atan(position.x,position.z);
  float b=atan(position.y,length(position.xz)-325.);
  float wave=a*92.+sin(b*9.+tm*.47)*.55-tm*1.44;
  swell=.59*sin(wave+4.*b)+.32*sin(a*146.-b*13.-tm*2.11)+.16*sin(211.*a+30.*b+tm*2.52);
  pos=position+normal*swell;
  restN=normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`
const ripple=`
 vec3 waves(vec3 p,vec3 nor,float dist){
  vec3 along=normalize(vec3(p.z,0.,-p.x));
  vec3 side=normalize(cross(nor,along));
  float u=atan(p.x,p.z),v=atan(p.y,length(p.xz)-325.);
  vec2 w=vec2(u*326.,v*55.);
  vec2 q=w*vec2(.41,.235)+vec2(-.76,.21)*tm;
  vec2 eddy=(texture(seedTex,.001953125*(q*.295+tm*.068)).gb-.5);
  vec2 slopes=(texture(seedTex,.001953125*(q+eddy*1.2)).rg-.5)*.185;
  slopes+=(texture(seedTex,.001953125*(w*vec2(.94,2.76)-tm*vec2(.53,1.64)+eddy*1.87)).rg-.5)*.086;
  slopes+=(texture(seedTex,.001953125*(w*vec2(5.14,8.21)+tm*vec2(-2.32,.56)+eddy*2.6)).gb-.5)*.052;
  slopes+=(texture(seedTex,.001953125*(w*vec2(14.2,21.1)-tm*vec2(.76,2.07)+eddy*3.2)).ra-.5)*.028;
  slopes+=vec2(.107,.031)*cos(u*92.+sin(v*9.+tm*.47)*.55-tm*1.44+4.*v);
  slopes+=vec2(.087,-.043)*cos(u*146.-v*13.-tm*2.11);
  return normalize(nor-(along*slopes.x+side*slopes.y)*mix(.9,.33,smoothstep(400.,1700.,dist)));
 }
 float heat(vec3 p,vec3 ray){return max(0.,dot(-normalize(p),ray));}
 vec3 wetSky(vec3 dir){
  float l=abs(dir.y);
  vec3 c=mix(vec3(.36,.59,.68),vec3(.048,.18,.33),smoothstep(.04,.58,l));
  c+=vec3(.96,.74,.42)*pow(max(0.,dot(dir,sun)),68.);
  return c;
 }`
const copy={value:null}
const inversePose=blades.map(()=>new T.Matrix4())
animate(core,()=>{for(let i=0;i<8;i++)inversePose[i].copy(blades[i].matrixWorld).invert()})
const lens={...fxUniforms,bladesInverse:{value:inversePose},through:copy,onLens:{value:0},fLength:{value:new T.Vector2()}}
const seaGlass=`
 varying vec3 pos,restN;
 varying float swell;
 uniform sampler2D through;
 uniform float onLens;
 uniform vec2 fLength;
 uniform mat4 bladesInverse[8];
 ${ripple}

// At grazing incidence a facet can see a wedge entirely outside the picture.
// Intersect in each moving local frame, clipping both tapered sides and both decks.
// This is the distant reflection proxy only. The exit lens reads current scene pixels.
vec3 horizon(vec3 o,vec3 d,vec3 sky){
 if(abs(d.y)>.76||length(cameraPosition)>1600.)return sky;
 float first=13000.;
 vec3 c=sky;
 for(int i=0;i<8;i++){
  vec3 p=(bladesInverse[i]*vec4(o,1.)).xyz,v=mat3(bladesInverse[i])*d;
  if(v.z<.001)continue;
  float start=(484.-p.z)/v.z,stop=(3590.-p.z)/v.z;
  if(start>=first)continue;
  vec4 side=vec4(.41421356*p.z-p.x,.41421356*p.z+p.x,450.-p.y,450.+p.y);
  vec4 delta=vec4(.41421356*v.z-v.x,.41421356*v.z+v.x,-v.y,v.y);
  vec4 values=-side/(delta+vec4(1.e-8));
  vec4 front=mix(vec4(-1.e7),values,greaterThan(delta,vec4(0.)));
  vec4 rear=mix(values,vec4(1.e7),greaterThan(delta,vec4(0.)));
  float hit=max(start,max(max(front.x,front.y),max(front.z,front.w)));
  float leave=min(stop,min(min(rear.x,rear.y),min(rear.z,rear.w)));
  if(hit>0.&&hit<leave&&hit<first){
   first=hit;
   vec3 q=p+v*hit;
   float mountain=smoothstep(403.,448.,abs(q.y));
   float stripes=grit(q*.033);
   vec3 cliff=vec3(.037,.028,.041)*(.64+1.37*stripes);
   c=mix(cliff,vec3(.065,.174,.131)*(.59+.73*stripes),mountain);
   c=mix(c,sky,.56*(1.-exp(-first*.000121)));
  }
 }
 return c;
}

 void main(){
  vec3 i=pos-cameraPosition;
  float d=length(i);i/=d;
  vec3 radial=normalize(pos),base=normalize(restN);
  float distant=smoothstep(525.,1850.,d);
\x20\x20
  float opposite=dot(normalize(pos.xz),cameraPosition.xz);
  float nearArc=smoothstep(-87.,72.,opposite);
  nearArc=mix(1.,nearArc,smoothstep(142.,278.,length(cameraPosition.xz)));
  #ifdef SECONDARY
   if(nearArc>.999||onLens==0.)discard;
  #else
   if(nearArc<.001&&onLens>0.)discard;
  #endif
  vec3 m=waves(pos,base,d);
  float mu=clamp(abs(dot(i,m)),0.,1.);
  vec3 r=reflect(i,m);
  float fres=.022+.978*pow(1.-mu,4.8);
  float blaze=smoothstep(.902,.989,heat(pos,r));
  vec3 amber=vec3(1.23,.515,.073);
  float spec=pow(max(0.,dot(r,sun)),225.);
  vec3 reflectedSky=wetSky(r);
  if(mu<.61)reflectedSky=horizon(pos,r,reflectedSky);
  vec3 reflection=reflectedSky+blaze*amber*1.49+vec3(1.,.92,.71)*spec*4.7;
  float ember=max(0.,dot(-radial,base));
  float warm=smoothstep(-.76,.2,base.y)*(.17+ember*.61);
  vec3 tide=mix(vec3(.005,.066,.125),vec3(.03,.46,.48),.58+.33*m.y+.18*swell);
  float glass=grit(pos*.21+tm*.16);
  float inLight=smoothstep(-.47,.94,dot(m,-radial));
  float lip=pow(1.-mu,2.6);
  vec3 back=mix(tide,amber*(.89+.42*glass),smoothstep(.02,.95,inLight));
  vec3 belt=mix(back,amber*(.56+.31*glass+.32*swell),distant*.74);
  belt+=vec3(1.,.62,.24)*(.54*lip+.22*inLight)*(glass*1.86);
  belt+=vec3(2.91,1.21,.28)*pow(smoothstep(.52,.92,glass+.11*swell),3.)*(inLight+.36*warm);
  belt=mix(belt,reflection,clamp(.07+fres*.53,0.,1.));
  #ifdef SECONDARY
   gl_FragColor=vec4(mix(tide,belt,.68)+reflection*fres*.48,(.70+.24*fres)*(1.-nearArc));
   return;
  #endif
  if(onLens==0.){
   gl_FragColor=vec4(belt,.70+fres*.24);return;
  }
  #ifdef EXIT
   vec3 refr=refract(i,-m,1.333);
   float tir=1.-smoothstep(.637,.696,mu);
   float bend=.077+.51*smoothstep(.084,.48,1.-mu);
  #else
   vec3 refr=refract(i,m,1./1.333);
   float tir=0.;
   float bend=.39;
  #endif
  vec3 viewI=mat3(viewMatrix)*i,viewT=mat3(viewMatrix)*refr;
  vec2 shift=(viewT.xy/max(.21,-viewT.z)-viewI.xy/max(.21,-viewI.z))*fLength*.5;
  vec2 uv=gl_FragCoord.xy/vec2(textureSize(through,0));
  // A wave has sharper optical power close to its crest. Long swells carry the
  // planetary silhouette, capillary waves only ripple the transmitted image.
  vec2 refUV=uv+clamp(shift*bend,vec2(-.22),vec2(.22));
  float edge=smoothstep(0.,.035,min(min(refUV.x,refUV.y),min(1.-refUV.x,1.-refUV.y)));
  vec3 farColour=wetSky(refr);
  if(edge<1.&&tir<.94)farColour=horizon(pos,refr,farColour);
  vec3 col=mix(mix(farColour,tide,.57),texture(through,refUV).rgb,edge);
  float grazing=1.-mu;
  float sunbeam=heat(pos,mix(i,refr,bend));
  float facing=smoothstep(.88,.988,sunbeam);
  float bright=smoothstep(.44,.86,col.r)*smoothstep(.04,.34,col.r-col.b)*facing;
  #ifdef EXIT
   float deep=clamp(d/84.,.1,1.);
   vec3 inscatter=vec3(.012,.092,.159)+.068*vec3(.05,.85,1.)*(.61+base.y*.3+swell*.26);
   vec3 atten=exp(-deep*vec3(3.77,1.19,.91));
   vec3 transmitted=col*atten+inscatter*(1.-atten);
   float downward=smoothstep(-.32,.48,i.y);
   transmitted*=.43+downward*.42;
   // Inclined shafts in the scattering column. Coarse and fine bands move independently.
   vec3 q=normalize(vec3(i.x-.37*i.y,i.y*.21,i.z+.29*i.y));
   float ray=.67*grit(q*46.+tm*.11)+.33*grit(q*118.-tm*.09);
   transmitted+=vec3(.021,.34,.48)*pow(smoothstep(.35,.79,ray),2.)*(.12+downward*downward);
   transmitted+=vec3(.012,.24,.22)*pow(smoothstep(-.11,.72,i.y),2.);
   transmitted*=.72+.28*pow(abs(mu),.48);
   transmitted=mix(transmitted,col*vec3(1.19,.88,.66)+vec3(.012,.054,.061),bright);
   transmitted+=vec3(.295,.108,.016)*pow(sunbeam,22.)*mix(.41,1.36,ray);
   vec3 deepReflect=mix(vec3(.008,.052,.111),vec3(.026,.22,.226),.48+.31*m.y+.17*swell);
   deepReflect+=amber*blaze*.61+vec3(1.,.84,.49)*spec*1.8;
   transmitted=mix(transmitted,deepReflect,clamp(tir+fres,0.,1.));
  #else
   vec3 transmitted=col*vec3(.77,.95,.96)+tide*.089;
   transmitted+=amber*inLight*.21+amber*pow(sunbeam,24.)*.07;
   float spangle=smoothstep(.47,.89,glass+swell*.15);
   transmitted+=vec3(.63,.91,1.23)*spangle*spangle*(fres+.069)*smoothstep(.16,.89,base.y);
   transmitted+=amber*pow(blaze,3.)*(.14+.93*spangle);
   transmitted+=vec3(1.37,.46,.044)*warm*(.52+.95*spangle)*smoothstep(15.,330.,d);
   transmitted=mix(transmitted,reflection,clamp(fres+.048,0.,1.));
   transmitted+=vec3(1.,.93,.75)*spec*.37;
  #endif
  transmitted=mix(transmitted,belt,distant*.96);
  gl_FragColor=vec4(transmitted,nearArc);
 }`
for(let pass=0;pass<3;pass++){
 const mesh=shader(core,shell,[2.7,3,7][pass],surfaceVertex,seaGlass,{
   uniforms:lens,side:pass===1?T.BackSide:T.FrontSide,
   defines:[{SECONDARY:1},{EXIT:1},{}][pass],depthWrite:pass!==0})
 mesh.onBeforeRender=(renderer,scene,camera)=>{
  const target=renderer.getRenderTarget()
  const near=target&&!scene.overrideMaterial&&camera.position.length()<1780
  lens.onLens.value=near?1:0
  if(pass===0||!near)return
  const {width,height}=target
  if(!copy.value||copy.value.image.width!==width||copy.value.image.height!==height||copy.value.type!==target.texture.type){
   copy.value?.dispose()
   copy.value=new T.FramebufferTexture(width,height)
   copy.value.type=target.texture.type
   copy.value.minFilter=copy.value.magFilter=T.LinearFilter
  }
  lens.fLength.value.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5])
  renderer.copyFramebufferToTexture(copy.value)
 }
}


const shafts=`
 float caustics(vec3 p){
  vec2 m=p.xz*vec2(1.06,.83)+p.y*vec2(.49,.93);
  m+=.73*vec2(sin(2.22*m.y-tm*.67),cos(1.57*m.x+tm*.44));
  vec2 w=vec2(tm*.25,-tm*.143);
  vec2 a=texture(seedTex,(m*.32-w)/512.).rg;
  vec2 b=texture(seedTex,(m*.68+w+a)/512.).rg;
  vec2 c=texture(seedTex,(m*1.06-w+b*.59+a)/512.).rg;
  float e=abs(((b.x+b.y)*.23+(c.x+c.y)*.34)-.541);
  float f=abs(c.r*.77+b.g*.64-.67);
  return (.79*exp(-e*31.)+.57*exp(-f*28.))*(b.r+.27);
 }
 vec3 absorb(vec3 c,vec3 wp,float scale){
  float d=length(wp-cameraPosition)*scale;
  vec3 tint=vec3(.009,.081,.152)+.028*vec3(0.,.75,1.)*clamp(wp.y*.03+.3,0.,1.);
  return mix(tint,c,exp(-d*vec3(.043,.023,.019)));
 }
`
const cetacean=new T.ShaderMaterial({
 uniforms:fxUniforms,vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:true,forceSinglePass:true,
 vertexShader:`
 varying vec3 wp,nrm,hue,tex;
 void main(){
  hue=color;vec4 p=vec4(position,1.);vec3 n=normal;
  #ifdef USE_INSTANCING
   mat3 m=mat3(instanceMatrix);
   n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
   p=instanceMatrix*p;
   #ifdef USE_INSTANCING_COLOR
    hue*=instanceColor;
   #endif
  #endif
  tex=p.xyz;
  wp=(modelMatrix*p).xyz;
  nrm=normalize(normalMatrix*n)*mat3(viewMatrix);
  gl_Position=projectionMatrix*modelViewMatrix*p;
 }`, fragmentShader:field+shafts+`
 varying vec3 wp,nrm,hue,tex;
 void main(){
  vec3 d=normalize(wp-cameraPosition),n=normalize(nrm);
  if(dot(n,d)>0.)n=-n;
  float rim=pow(1.-abs(dot(n,d)),3.);
  vec3 light=-normalize(wp);
  float back=max(0.,dot(n,light)),up=max(0.,dot(n,sun));
  float skin=grit(tex*6.11);
  float stripes=grit(tex*vec3(48.,66.,4.3));
  float glow=caustics(wp)+.84*caustics(wp*.55+vec3(.0,0.,8.17));
  float brine=pow(max(.0,dot(reflect(d,n),sun)),19.);
  float flecks=smoothstep(.71,.92,skin+.17*(stripes-.5));
  vec3 c=hue*(.46+skin*.49+.22*stripes)*vec3(.39,.69,.98)*(.37+up*.67+1.39*back);
  c+=vec3(.012,.055,.082)*(.66+stripes)*(.31+1.42*grit(tex*2.4))*max(.08,.3+.56*n.y);
  c+=vec3(.12,.26,.32)*flecks*.39;
  c+=vec3(.084,.55,.76)*glow*(.4+.62*up)*(hue.r+.35);
  c+=vec3(.29,.65,.66)*brine*.52;
  c+=vec3(.95,.46,.12)*(rim*(.17+.83*back)+.072*back);
  c+=vec3(.024,.23,.32)*rim*.88;
  gl_FragColor=vec4(absorb(c,wp,.65),1.);
 }`})
function swim(g,t,j){
 const dt=t-101.12,small=j===1
 if(j<2){
  const stroke=ss(.04,1.9,dt),dive=sin(.22*dt)
  const R=small?340.2-5.9*dive:350-10.5*dive
  const a=(small?(-4.85+4.1*dt+2.32*stroke):(6.66+4.32*dt))/350
  const y=small?-2.48+.32*sin(2.33*dt)-.64*stroke:.33*sin(.85*dt)+.09
  g.position.set(R*sin(a),y,R*cos(a))
  g.rotation.set((small?-.073*cos(2.33*dt):-.055*cos(.85*dt)),a+PI/2+atan2((small?1.3:2.31)*cos(.22*dt),small?4.1:4.32),
   small?.22+.27*sin(dt*.74):.105+1.14*exp(-.62*(dt-.18)**2),'YXZ')
 }else {
  let a=[0,0,-.104,-.13,.21,.26,.27,1.8,1.78,1.75,4.17,4.3,5.18][j]+dt*.0107
  let R=[0,0,303,312,315,306,327,311,329,349,335,317,354][j]+5.1*sin(t*.19+j)
  let y=[0,0,10,8,-12,-17,-8,16,18,0,0,8,-12][j]+1.68*sin(t*.79+j)
  g.position.set(R*sin(a),y,R*cos(a))
  g.rotation.set(-.12*cos(t*.79+j),a+PI/2+.16*sin(t*.32+j),.28*cos(t*.41+j),'YXZ')
 }
}

// Keep the railway's shared body and stroke. Add continuous rounded edges to the fins
// on the low-resolution version of the rig; leave the higher-detail rig intact.
function fluke(v,k){
 let edge=(.038*sin(73*v+.43*k+.75*sin(16*v))+.019*sin(126*v+k))*sin(PI*v)**.44
 let lead=.69-.86*v-1.54*v**4+.094*sin(v*PI)
 return [lead,(.985+1.11*sin(PI*v)**.81+edge)*(1.-v**4)]
}
function skinFins(g,s){
 const finRoot=g.children.find(m=>m.isGroup&&abs(m.position.z+6.7)<.001)
 const stock=g.children.some(m=>m.geometry?.attributes?.position?.count===37*63)
 if(!stock||!finRoot)return
 const cover=(m,at)=>{
  let vs=[],ind=[],cs=[],N=22,M=pod.length<=2?156:55
  for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
   let [x,y,z,c]=at(TAU*i/N,j/M)
   vs.push(x,y,z);new T.Color(c).toArray(cs,cs.length)
   let k=j*(N+1)+i
   if(j<M&&i<N)ind.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1)
  }
  m.geometry=geo(vs,ind,cs)
 }
 for(let fin of finRoot.children){
  if(fin.geometry?.attributes?.position?.count!==10*29)continue
  let k=Math.sign(fin.geometry.attributes.position.getX(20))
  cover(fin,(a,v)=>{
   let [lead,w]=fluke(v,k),chord=.5-.5*cos(a)
   let accent=chord>.975&&v>.07&&v<.95
   let patch=sin(a)<0&&chord>.55+.18*sin(v*9)+.24*v
   return [k*3.22*v,(.128*sin(a)+.089*sin(PI*chord))*(1.-v**3)+.27*v*v,
    lead-w*chord,accent?0x54636c:patch?0x495761:0x162536]
  })
 }
 for(let fin of g.children){
  if(fin.geometry?.attributes?.position?.count!==11*19)continue
  let k=Math.sign(fin.geometry.attributes.position.getX(0))
  cover(fin,(a,v)=>{
   let width=(.63+.046*cos(v*49.)+.03*sin(v*67))*(.35+.65*sin(v*PI)**.84)*(1.-v**10)**.54
   return [k*(1.05+4.32*v),-.15-v*1.28+.51*sin(PI*v)+.086*sin(a)*(1.-v**5),
    1.18-v*2.3-.54*v**4+cos(a)*width,v<.11||v>.99?0x8195a2:0xe4f2f2]
  })
 }
 let dorsal=grid(g,16,15,(u,v)=>{
  let a=TAU*u,w=1.-v**.66
  return [.142*sin(a)*w,.89+.57*v-.06*v*v,-2.25+.72*cos(a)*w-.52*v,0x18293b]
 },ink)
 animate(dorsal,t=>dorsal.position.y=.37*sin(t*(s<.7?2.15:1.27)-.50))
 for(let k of [-1,1]){
  let line=[],lip=[]
  for(let i=0;i<=44;i++){
   let u=i/44,z=3.11+3.885*u,v=(z+7)/14,w=1.73*pow(sin(v*PI),.46)*(.33+.92*v)
   let a=-.097+.14*sin(PI*u)+.27*u*u
   let x=k*1.005*w*cos(a),y=.18*sin(v*PI)+sin(a)*w*(.89+.08*sin(v*PI))
   line.push([x,y,z]);lip.push([x,y-.042,z])
  }
  path(g,0x050a12,line,.031)
  path(g,0x697c84,lip,.014)
  egg(g,0x091522,k*1.584,.077,2.79,.078,.091,.131)
  egg(g,0xe7dbb6,k*1.661,.092,2.823,.008,.012,.016)
 }
 g.userData.rolledEdges=true
}

// The calf takes one more complete beat than the mother across 99–103 s.
// Body, flexible trailing edges and the emitted wake all sample the same stroke.
const calfBeat=t=>t+((TAU-4*(2.15-1.27))/2.15)*ss(100.34,102.95,t)
const pod=[]
for(let j=0;j<13;j++){
 const s=[1,.47,.93,.37,.88,1,.41,1,.44,.86,.84,1,.77][j]
 const firstAction=actors.length
 const g=whale(seaCritters,s)
 pod.push(g)
 skinFins(g,s)
 if(j===1){
  for(let k=firstAction;k<actors.length;k++){
   const cycle=actors[k].fn
   actors[k].fn=t=>cycle(calfBeat(t))
  }
 }
 let first=true
 animate(g,t=>{
  if(first){g.traverse(m=>{
   if(!m.isMesh)return
   if(!m.geometry.attributes.color&&!m.isInstancedMesh)return
   m.material=cetacean;m.renderOrder=4
  });first=false}
  swim(g,t,j)
 })
}



// One GPU batch per species. Local X is forward, Z is the span. Each animal has
// its own beat, bank, depth, pigmentation and glint angle.
function flotilla(mode,makeShape,members){
 const vertices=[],tri=[],albedo=[]
 function patch(n,m,at){
  let first=vertices.length/3
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   let [x,y,z,c]=at(i/n,j/m)
   vertices.push(x,y,z);new T.Color(c).toArray(albedo,albedo.length)
   if(i<n&&j<m){let k=first+j*(n+1)+i;tri.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}
  }
 }
 makeShape(patch)
 let g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('tint',new T.Float32BufferAttribute(albedo,3))
 g.setIndex(tri);g.computeVertexNormals()
 g.setAttribute('site',new T.InstancedBufferAttribute(new Float32Array(members.flat()),4))
 g.setAttribute('pulse',new T.InstancedBufferAttribute(new Float32Array(members.flatMap(()=>[rand(),rand(),rand(),rand()])),4))
 g.instanceCount=members.length
 let pod=shader(seaCritters,g,mode===2?4.6:4.2,`
  varying vec3 wp,lamp;
  varying float alpha;
  attribute vec4 site,pulse;
  attribute vec3 tint;
  void main(){
   if(projectionMatrix[2][3]==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
   float t=tm-101.,p=pulse.x*6.283,spin=0.,pitch=0.;
   vec3 hub=site.xyz;
   vec3 v=position,n=normal;
   lamp=tint;alpha=1.;
   #if ANIMAL==0
    float tail=t*(11.+pulse.z*7.)+p;
    float turn=sin(hub.x*41.+t*.71+hub.z*.057);
    hub.x+=t*.0023+.0016*sin(t*.67+p);
    hub.y+=.93*sin(hub.x*62.+t*.79)+.35*sin(t*.55+p);
    hub.z+=1.73*turn+.47*cos(t*.74+p);
    v.z+=sin(tail+v.x*6.)*.086*(1.-smoothstep(-.52,.08,v.x));
    spin=.19*sin(t*2.7+p)+.23*turn;
    pitch=.18*cos(t*.92+p*.26)+.23*cos(hub.x*61.+t*.81);
    float flash=pow(max(0.,sin(pulse.w*7.+t*3.08+hub.x*28.)),9.);
    lamp=lamp*(.78+3.42*flash)+vec3(.091,.21,.28);
   #elif ANIMAL==1
    float beat=t*(1.1+pulse.w*.64)+p;
    float amp=abs(v.z);
    hub.x+=t*.0053;
    hub.y+=1.83*sin(t*.51+p);
    hub.z+=2.14*cos(t*.41+p);
    v.y+=sin(beat-3.*amp+v.x*1.74)*amp*amp*.91;
    v.z*=1.-.083*abs(cos(beat));
    v.y+=.042*sin(beat*1.92+v.x*13.)*(1.-smoothstep(-.66,-.21,v.x));
    pitch=.23*cos(t*.51+p);
    spin=.83+.36*sin(t*.44+p);
   #else
    float beat=t*(2.43+pulse.y*.8)+p;
    hub.x+=t*.00067;
    hub.y+=.5*sin(t*.41+p)-.067*cos(beat);
    hub.z+=1.42*sin(t*.23+p);
    v.xz*=1.+.125*sin(beat+v.y*3.);
    v.y*=1.-.19*sin(beat);
    v.xz+=vec2(sin(4.*v.y+beat*.65),cos(6.*v.y+beat*.49))*.128*(1.-smoothstep(-1.,.12,v.y));
    spin=.39*sin(t*.29+p);pitch=.27*cos(t*.23+p);
    alpha=.29+.25*cos(beat)+.39*(1.-smoothstep(-.18,.08,v.y))+.18*abs(sin(v.y*62.));
    lamp*=.77+.47*abs(n.z);
   #endif
   v*=site.w;
   v.yz=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*v.yz;
   v.xy=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*v.xy;
   wp=vec3(sin(hub.x)*(hub.z+v.z)+cos(hub.x)*v.x,hub.y+v.y,cos(hub.x)*(hub.z+v.z)-sin(hub.x)*v.x);
   float d=length(cameraPosition-wp);
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   if(d>620.)gl_Position=vec4(2.,2.,2.,1.);
  }`,shafts+`
  varying vec3 wp,lamp;
  varying float alpha;
  void main(){
   vec3 c=lamp;
   #if ANIMAL==1
    vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
    float fres=pow(1.-clamp(abs(dot(n,normalize(cameraPosition-wp))),0.,1.),3.);
    c=c*vec3(.25,.49,.65)*(.64+max(0.,dot(sun,n)))+vec3(.03,.41,.43)*caustics(wp)*.48+vec3(.23,.48,.47)*fres;
   #endif
   gl_FragColor=vec4(absorb(c,wp,.82),alpha);
  }`,{defines:{ANIMAL:mode},depthWrite:mode!==2})
 pod.frustumCulled=false
}
const bait=[]
for(let [x,y,z,n,len,h] of [[-28,-10,315,1400,39,3],[25,10,317,1760,47,3.3],[34,-18,326,740,27,3],[-7,6,308,710,27,1.7],[286,18,323,1800,67,10],[465,-13,341,1200,37,6],[770,3,308,2540,88,12],[950,-8,338,1290,66,12],[1443,5,322,2240,51,13],[1767,-9,306,1840,54,6]]){
 for(let i=0;i<n;i++){
  let u=r(-1,1),radius=sqrt(1-u*u)*sqrt(rand()),a=r(0,TAU),s=sin(u*3.44+z)
  bait.push([(x+u*len*.5)/325,y+h*(s+.51*radius*cos(a)),z+2*s+1.3*h*radius*sin(a),r(.153,.31)])
 }
}
flotilla(0,patch=>{
 patch(6,5,(u,v)=>{
  let s=sin(v*PI)**.71*(.56+.8*v),a=u*TAU
  return [(v-.38)*.83,.112*cos(a)*s,.058*sin(a)*s,cos(a)>.26?0x144050:cos(a)<-.69?0x6e9aab:0xb2d7df]})
 for(let k of [-1,1])patch(1,1,(u,v)=>[-.24-.153*v-.11*u*v,.032*(u-.5)+k*(.073+.051*u)*v,0,0x62909a])
},bait)
let rays=[]
for(let [x,y,z] of [[12,5.6,337],[-15,-5,324],[42,-11,310],[68,-7,305],[174,9,302],[186,17,308],[565,-11,326],[581,-14,331],[915,28,319],[1241,-26,334],[1735,4,355],[1881,-18,312]])rays.push([x/325,y,z,r(3.2,5.1)])
flotilla(1,patch=>{
 // Manta forewings, pale throat, rolled cephalic lobes and trailing whip.
 for(let k of [-1,1]){
  patch(28,30,(u,v)=>{
   let a=u*TAU,lead=.217-.31*v,back=-.249+.167*v+.067*sin(v*PI),x=mix(back,lead,.5+.5*cos(a))
   let h=(.056*exp(-v*5.)+.014)*(1.-v**3)
   return [x,sin(a)*h+.063*v*v,k*.5*v,sin(a)<0?0xbacdd0:x>.09&&v<.35&&v>.108?0x537583:0x0a1b2c]})
  patch(8,8,(u,v)=>[.173+.117*v,.036*sin(v*PI)+.016*sin(u*TAU),k*(.072+.016*cos(u*TAU)+.02*v),0x213847])
  patch(8,8,(u,v)=>[.17+.016*cos(u*TAU)*sin(v*PI),.021+.014*sin(u*TAU)*sin(v*PI),k*(.083+.018*cos(v*PI)),0x071126])
 }
 patch(5,16,(u,v)=>[-.21-v*.53,.006*(1.-v*.87)*sin(u*TAU),.006*(1.-v*.87)*cos(u*TAU),0x111925])
},rays)
let jellies=[]
for(let [x,y,z,count] of [[7.7,-2.6,348,9],[-12,4,339,16],[68,-22,325,26],[440,9,342,49],[885,-9,335,52],[1442,15,302,47]]){
 for(let i=0;i<count;i++)jellies.push([(x+r(-3,3))/325,y+r(-2.4,2.4),z+r(-3.2,3.2),r(.14,.41)])
}
flotilla(2,patch=>{
 patch(28,12,(u,v)=>{
  let a=u*TAU,b=v*1.94,h=(.47+.018*cos(a*8))*sin(b)
  return [h*cos(a),.257*cos(b),h*sin(a),v>.84?0x85f4ff:0x985fc5]})
 for(let i=0;i<4;i++){
  let a=i*PI/2
  patch(12,2,(u,v)=>{
   let b=u*PI*1.74-a,h=.103+.018*v
   return [.171*cos(a)+h*cos(b),.15-.038*v,.171*sin(a)+h*sin(b),0xc3edff]})
  for(let k=0;k<3;k++){
   let b=a+k*.54,h=k?.41:.21
   patch(1,12,(u,v)=>[cos(b)*(h-.037*v)+(.5-u)*(.031+.021*cos(v*31.)),-.02-v*(k?.68:.97),sin(b)*h+.042*sin(v*16.+a),0x82dbff])
  }
 }
},jellies)


// A 3D trail of the animated fluke edges, sampled at the emission time, survives scrubbing.
// Each column carries a different part of the tip. Rolling eddies diffuse across the trail.
const trailData=new Float32Array(8*128*4)
const trail=new T.DataTexture(trailData,8,128,T.RGBAFormat,T.FloatType)
trail.minFilter=trail.magFilter=T.NearestFilter
const dummy=new T.Object3D,wing=V(),trailQ=new T.Quaternion
animate(seaCritters,time=>{
 for(let j=0;j<2;j++){
  let s=pod[j].scale.x
  for(let k=0;k<128;k++){
   let t=time-4*k/127,beat=j===1?calfBeat(t)*2.15:t*1.27,dy=1.07*sin(beat-1.48)
   swim(dummy,t,j)
   trailQ.setFromAxisAngle(X,-.35*cos(beat-1.46))
   for(let l=0;l<4;l++){
    let x=[-2.87,-1.28,1.28,2.87][l],u=abs(x)/3.22
    let [lead,w]=fluke(u,Math.sign(x))
    let z=pod[j].userData.rolledEdges?lead-w:-u*1.16+.67-(.98+1.05*sin(PI*u))*(1-u**5)
    wing.set(x,.27*u*u,z).applyQuaternion(trailQ)
    wing.y+=dy;wing.z-=6.7
    wing.multiplyScalar(s).applyQuaternion(dummy.quaternion).add(dummy.position)
    let i=4*(k*8+4*j+l)
    wing.toArray(trailData,i)
    let impulse=ss(.18,1.13,abs(dummy.rotation.z))
    trailData[i+3]=(.84+.32*abs(cos(beat-1.46)))*(j===0?.23+1.22*impulse:.85)
   }
  }
 }
 trail.needsUpdate=true
})
const particleShader=`
 uniform sampler2D trail;
 uniform vec2 pix;
 attribute vec4 seed;
 varying vec3 light;
 varying float weight;
 void main(){
  if(projectionMatrix[2][3]==0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
  vec4 rn=seed;
  vec3 p=position;
  float TAU=6.2831853;
  float alpha=1.,diam=.03;
  light=vec3(.78,.91,1.);
  #if MODE==0
   // Emission from cooling spicules above the flame.
   float v=fract(rn.x+tm*(.044+.14*rn.y));
   float a=p.x+v*(.3+rn.z);
   float d=(88.+v*p.z)*cos(p.y);
   p=vec3(sin(a)*d,sin(p.y)*(88.+v*p.z)+v*v*183.,cos(a)*d);
   diam=.16+.86*pow(rn.w,3.);
   alpha=sin(3.14159*v)*(.71+.48*sin(v*26.+rn.y*TAU));
   light=vec3(3.3,1.37,.35);
  #elif MODE==1
   // Inner splash leaves with the crest, describes a parabola, then rejoins the moving boundary.
   float t=fract(rn.x+tm/(1.2+3.7*rn.w));
   float a=p.x+tm*.0069+t*.032;
   float b=p.y+.059*t;
   float h=54.21+4.*t*(1.-t)*p.z;
   float r=325.+h*cos(b);
   p=vec3(sin(a)*r,h*sin(b),cos(a)*r);
   diam=.059+.32*pow(rn.z,2.6);
   alpha=smoothstep(0.,.1,t)*(1.-smoothstep(.88,1.,t))*(.41+.36*rn.y);
   light=mix(vec3(.48,1.,1.21),vec3(2.72,1.26,.32),smoothstep(-.34,.64,-cos(b)));
  #elif MODE==2
   // Strings of drifting plankton.
   float a=p.x+tm*.00084;
   float b=p.y+.24*sin(tm*.36+a*20.)+.1*sin(a*118.);
   float h=p.z+1.48*sin(16.*a+tm*.5);
   float r=325.+h*cos(b);
   p=vec3(sin(a)*r,h*sin(b),cos(a)*r);
   diam=.012+.095*rn.z*rn.z;
   alpha=(.42+.31*sin(a*53.+tm*2.37+rn.w*2.))*(.15+.65*rn.x);
   light=mix(vec3(.04,.67,1.68),vec3(1.29,.86,.27),smoothstep(.72,1.,rn.z));
  #elif MODE==3
   // Bubbles rise along the shortest local normal.
   float t=fract(rn.x+tm*(.012+.019*rn.w));
   float a=p.x+tm*.00039+.0008*sin(23.*t+rn.y);
   float h=mix(p.z,55.,t);
   float b=p.y+.016*sin(28.*t+rn.z);
   float r=325.+h*cos(b);
   p=vec3(sin(a)*r,h*sin(b),cos(a)*r);
   diam=.021+.094*rn.z*rn.z;
   alpha=smoothstep(.0,.18,t)*(1.-smoothstep(.91,1.,t))*(.26+.33*rn.z);
   light=vec3(.64,1.17,1.34);
  #else
   float age=fract(rn.x+tm*.25);
   float scale=p.y;
   float a=age*127.;
   float k=floor(a);
   vec4 e=mix(texelFetch(trail,ivec2(p.x,k),0),texelFetch(trail,ivec2(p.x,k+1.),0),fract(a));
   float r=scale*(.025+age*1.87)*(.47+.41*rn.z+.84*rn.y);
   float phi=p.z*(age*17.+rn.w*5.-tm*1.93)+rn.z*4.26+age*8.22;
   float eddy=sin(phi*1.49+rn.w*3.)*.33;
   vec3 normal=normalize(vec3(e.x,0.,e.z));
   vec3 tangent=vec3(normal.z,0.,-normal.x);
   p=e.xyz+r*(normal*cos(phi)+vec3(0.,1.,0.)*(sin(phi)+eddy)+tangent*(.43*sin(phi*1.88)+.9*(rn.y-.5)));
   p.y+=age*age*1.68;
   p+=normal*.24*age;
   float flare=sin(1.3*phi+tm*3.41+rn.w*19.7);
   diam=scale*(.011+.035*rn.y*rn.y+.079*pow(rn.w,5.));
   alpha=smoothstep(.0005,.026,age)*(1.-smoothstep(.12,.9,age))*
      (.52+.61*flare*flare)*e.w*mix(.39,.96,rn.y);
   if(position.x==1.||position.x==2.){diam*=.78;alpha*=.55;}
   light=mix(vec3(.008,.52,1.86),vec3(.12,2.4,3.8),rn.z*rn.z*rn.z);
  #endif
  vec4 cam=viewMatrix*vec4(p,1.);
  float size=diam*pix.y*projectionMatrix[1][1]/max(.02,-cam.z);
  float range=length(cam.xyz);
  weight=alpha*smoothstep(.15,.83,range)*min(1.,size*.42);
  #if MODE>1
   weight*=exp(-.021*range);
  #endif
  gl_PointSize=clamp(size,1.34,39.);
  gl_Position=projectionMatrix*cam;
  if(weight<.009)gl_Position=vec4(2.,2.,2.,1.);
 }`
function sparks(mode,count,locate,order){
 const g=new T.BufferGeometry,v=[],seeds=[]
 for(let i=0;i<count;i++){
  v.push(...locate(i))
  seeds.push(rand(),rand(),rand(),rand())
 }
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4))
 const m=new T.ShaderMaterial({uniforms:{...fxUniforms,pix:uniforms.pix,trail:{value:trail}},defines:{MODE:mode},allowOverride:false,
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:field+particleShader,
   fragmentShader:`
    varying vec3 light;
    varying float weight;
    void main(){
     vec2 uv=gl_PointCoord*2.-1.;
     float d=dot(uv,uv);
     float body=exp(-d*17.)+.12*exp(-d*3.1);
     #if MODE==3
      body=.07*exp(-d)+.44*exp(-abs(d-.52)*16.)+.94*exp(-pow(length(uv+vec2(.21,.37))*6.,2.));
     #endif
     gl_FragColor=vec4(light,weight*body);
    }`})
 const pts=new T.Points(g,m);core.add(pts)
 pts.frustumCulled=false;pts.renderOrder=order
 return pts
}
sparks(0,5400,()=>[r(0,TAU),Math.asin(r(-1,1)),r(22,106)],1.2)
const jets=Array.from({length:140},()=>[r(0,TAU),PI+r(-1.27,1.27),r(2.8,18.8)])
sparks(1,8600,i=>{let [a,b,h]=jets[i%jets.length];return [a+r(-.017,.017),b+r(-.058,.058),h*r(.31,1.31)]},1.5)
const strings=Array.from({length:360},(_,i)=>[i<89?r(-.24,.086):r(0,TAU),r(0,TAU),r(8,44)])
sparks(2,18000,i=>{let [a,b,h]=strings[i%360],v=floor(i/360)/50;return [a+.019*v+r(-.00037,.00037),b+.082*sin(4*v+a*8)+r(-.012,.012),h+1.4*sin(9*v+a)+r(-.11,.11)]},5)
const bubbles=Array.from({length:96},(_,i)=>[i<24?r(-.085,.03):r(0,TAU),r(0,TAU),r(1,24)])
sparks(3,6800,i=>{let [a,b,h]=bubbles[i%96];return [a+r(-.002,.002),b+r(-.057,.057),h]},5.2)
sparks(4,16384,i=>[i%8,i%8<4?1:.47,i%4<2?1:-1],5.4)
seed=previousSeed

})();
