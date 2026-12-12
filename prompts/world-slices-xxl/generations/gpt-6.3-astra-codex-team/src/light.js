// Lighting is linear through the transparent pass. The film response is applied once, on the quad.
const lightHDR=!!gl.getExtension('EXT_color_buffer_float')
if(lightHDR)rt.texture.type=T.HalfFloatType
shadow.depthTexture.compareFunction=T.LessEqualCompare
shadow.depthTexture.minFilter=shadow.depthTexture.magFilter=T.LinearFilter
depth.colorWrite=false
// Take one immutable copy at the opaque/transparent boundary. Water can now read depth, the
// river bed and reflected geometry without drawing the entire world again or sampling itself.
const submerged=new T.WebGLRenderTarget(2,2,{type:rt.texture.type,depthTexture:new T.DepthTexture(2,2,rt.depthTexture.type)})
const cloudTexture=new T.Data3DTexture(new Uint8Array(texBytes.buffer,0,64*64*64),64,64,64)
cloudTexture.format=T.RedFormat
cloudTexture.minFilter=cloudTexture.magFilter=T.LinearFilter
cloudTexture.wrapS=cloudTexture.wrapT=cloudTexture.wrapR=T.RepeatWrapping
cloudTexture.needsUpdate=true
const lightAxes=Array.from({length:8},()=>new T.Matrix4())
Object.assign(uniforms,{
 bed:{value:submerged.texture},bedDepth:{value:submerged.depthTexture},hasBed:{value:0},
 lensScale:{value:new T.Vector2()},shadeAxes:{value:lightAxes},sunrise:{get value(){return 4*phase*(1-phase)}},
 lensEV:{value:1},cumulus:{value:cloudTexture}
})
// Pick practical lights directly from the visible emissive geometry. Five scores define
// four continuously weighted lights and a falloff threshold. There is no frame history.
const sampleLamps=(()=>{
 const point=V(),loc=Array.from({length:5},()=>new T.Vector4()),rgb=Array.from({length:5},()=>V())
 const sphere=new T.Sphere(),lamps=[],rank=new Float32Array(5)
 let collected=false
 uniforms.lampPosition={value:loc.slice(0,4)}
 uniforms.lampColor={value:rgb.slice(0,4)}
 uniforms.lampCount={value:0}
 return function(active){
  uniforms.lampCount.value=0
  if(!active)return
  if(!collected){
   scene.traverse(o=>{
    if(o.isInstancedMesh&&o.material===mats[lit]){
     if(!o.boundingSphere)o.computeBoundingSphere()
     lamps.push(o)
    }
   })
   collected=true
  }
  const eye=cam.position
  rank.fill(0)
  for(const m of lamps){
   if(!m.count||!m.instanceColor)continue
   sphere.copy(m.boundingSphere).applyMatrix4(m.matrixWorld)
   if(sphere.center.distanceToSquared(eye)>(sphere.radius+17)**2)continue
   let j=m;while(j&&j.visible)j=j.parent
   if(j)continue
   const a=m.instanceMatrix.array,c=m.instanceColor.array
   for(let i=0;i<m.count;i++){
    let v=i*16,k=3*i
    point.fromArray(a,v+12).applyMatrix4(m.matrixWorld)
    let d2=point.distanceToSquared(eye)
    if(d2>=289)continue
    let sizeX=a[v]*a[v]+a[v+1]*a[v+1]+a[v+2]*a[v+2]
    let sizeY=a[v+4]*a[v+4]+a[v+5]*a[v+5]+a[v+6]*a[v+6]
    let sizeZ=a[v+8]*a[v+8]+a[v+9]*a[v+9]+a[v+10]*a[v+10]
    let area=sqrt(max(max(sizeX*sizeY,sizeX*sizeZ),sizeY*sizeZ))
    if(area<.0021)continue
    let w=min(2.72,5.3*sqrt(area))*(1-ss(81,289,d2))
    let q=w*(.29*c[k]+.62*c[k+1]+.09*c[k+2])/(2.2+d2)
    if(q<=rank[4])continue
    let slot=4
    while(slot>0&&q>rank[slot-1]){
     rank[slot]=rank[slot-1]
     loc[slot].copy(loc[slot-1]);rgb[slot].copy(rgb[slot-1]);slot--
    }
    rank[slot]=q
    loc[slot].set(point.x,point.y,point.z,w)
    rgb[slot].fromArray(c,k)
   }
  }
  for(let i=0;i<4&&rank[i]>0;i++){
   loc[i].w*=ss(.0,.447,1-rank[4]/rank[i])
   uniforms.lampCount.value++
  }
 }
})()
const priorLightHook=scene.onBeforeRender
scene.onBeforeRender=function(renderer,s,camera,target){
 priorLightHook.call(this,renderer,s,camera,target)
 // Bind lens and depth inputs before any opaque, mirrored or transparent material runs.
 // A lake may be visible without the sky in a previous view.
 uniforms.hasBed.value=0
 const e=camera.projectionMatrix.elements
 uniforms.lensScale.value.set(e[0]*.5,e[5]*.5)
 if(!s.overrideMaterial)for(let i=0;i<8;i++)lightAxes[i].copy(blades[i].matrixWorld).invert()
 sampleLamps(camera===cam&&target===rt&&!s.overrideMaterial)
}
let litFrame=-1
function readRiverBed(renderer,scene,camera){
 const main=camera===cam&&renderer.getRenderTarget()===rt
 uniforms.hasBed.value=main?1:0
 if(!main||litFrame===renderer.info.render.frame)return
 litFrame=renderer.info.render.frame
 if(submerged.width!==rt.width||submerged.height!==rt.height){
  submerged.setSize(rt.width,rt.height)
  renderer.initRenderTarget(submerged)
 }
 renderer.copyTextureToTexture(rt.texture,submerged.texture)
 renderer.copyTextureToTexture(rt.depthTexture,submerged.depthTexture)
 renderer.setRenderTarget(rt)
}
let common=`
uniform float tm,fog,detail,side,glow,sunrise;
uniform vec2 pix,lensScale,clip;
uniform vec3 sun;
uniform sampler2D seedTex;
vec4 tex4(vec2 p){return texture(seedTex,p*(1./512.));}
float n(vec2 p){return tex4(p).r;}
float cell(vec2 g){return textureLod(seedTex,(floor(g)+.5)/512.,0.).r;}
const mat2 spin=mat2(.8,.6,-.6,.8);
float fb(vec2 p){
 vec2 q=spin*p;
 return n(p)*.494+n(q*2.09+42.1)*.271+n(p*4.41-13.7)*.151+n(q*9.23)*.084;
}
float sqr(float x){return x*x;}
float five(float x){float s=x*x;return s*s*x;}
float linearZ(float d){return clip.x/(1.-d*(1.-clip.x/clip.y));}
vec3 air(vec3 d){
 float h=abs(d.y),s=clamp(dot(sun,d),0.,1.);
 float morning=smoothstep(-.28,.11,d.y);
 vec3 horizon=mix(vec3(.375,.449,.578),vec3(.756,.494,.277),s*s*s*s);
 vec3 zenith=mix(vec3(.014,.046,.115),vec3(.018,.073,.261),morning);
 vec3 c=mix(horizon,zenith,1.-exp(-h*5.95));
 c+=morning*(vec3(.008,.04,.091)*smoothstep(.08,.48,h)
   +vec3(1.,.603,.283)*(.11*five(s)+.46*pow(s,39.)+1.9*pow(s,440.)));
 return c;
}
`
const lightVertex=`
varying vec3 wp,lp,no,col,up,rightDir,surface,localN,eyeOffset;
varying float plantRadius,objectSize;
varying vec2 st;
void main(){
 vec4 v=vec4(position,1.);vec3 nor=normal;col=color;st=uv;
 surface=position;localN=normal;plantRadius=0.;objectSize=0.;
 #ifdef USE_INSTANCING
  mat3 im=mat3(instanceMatrix);
  vec3 scale2=max(vec3(.000000001),vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
  nor=im*(nor/scale2);
  surface=position*sqrt(scale2);
  plantRadius=sqrt(min(scale2.x,min(scale2.y,scale2.z)));
  objectSize=sqrt(max(scale2.x,max(scale2.y,scale2.z)));
  v=instanceMatrix*v;
  #ifdef USE_INSTANCING_COLOR
   col*=instanceColor;
  #endif
 #endif
 mat3 frame=mat3(modelMatrix);
 up=normalize(frame[1]);rightDir=normalize(frame[0]);
 lp=v.xyz;wp=(modelMatrix*v).xyz;
 // Keep the final subtraction of world and camera translations on the CPU in double precision.
 no=normalize(normalMatrix*nor)*mat3(viewMatrix);
 eyeOffset=(modelViewMatrix*v).xyz*mat3(viewMatrix);
 gl_Position=projectionMatrix*modelViewMatrix*v;
}`
const lightSurface=`
uniform mat4 sm,mirrorMatrix;
uniform int lampCount;
uniform vec4 lampPosition[4];
uniform vec3 lampColor[4];
uniform highp sampler2DShadow mapS;
uniform sampler2D drawMap,reflection;
varying vec3 wp,lp,no,col,up,rightDir,surface,localN,eyeOffset;
varying float plantRadius,objectSize;
varying vec2 st;
// During the roll the terrain spans a much larger region than the local depth map.
 // Clip a ray toward the fixed sun against all eight moving slabs in their local frames.
 // The rim is circular and the hub is approximated by a short chord. Sky and rock
 // share the same inverse transforms, evaluated before any opaque surface is drawn.
uniform mat4 shadeAxes[8];
float bladeTransmission(vec3 point,vec3 direction){
 float blocked=0.;
 for(int i=0;i<8;i++){
  vec3 o=(shadeAxes[i]*vec4(point,1.)).xyz;
  vec3 v=mat3(shadeAxes[i])*direction;
  vec4 p=vec4(o.x,-o.x,o.y,-o.y)-vec4(.41421356*o.z,.41421356*o.z,450.,450.);
  vec4 d=vec4(v.x,-v.x,v.y,-v.y)-vec4(.41421356*v.z,.41421356*v.z,0.,0.);
  vec4 signMask=step(vec4(0.),d);
  vec4 at=-p*(signMask*2.-1.)/max(abs(d),vec4(.00005));
  vec4 a=mix(at,vec4(-3.e4),signMask),b=mix(vec4(3.e4),at,signMask);
  float entry=max(7.5,max(max(a.x,a.y),max(a.z,a.w)));
  float exitAt=min(min(b.x,b.y),min(b.z,b.w));
  float inner=(477.-o.z)*(v.z<0.?-1.:1.)/max(.00005,abs(v.z));
  if(v.z<0.)exitAt=min(exitAt,inner);else entry=max(entry,inner);
  float k=dot(v.xz,v.xz)+.0000001;
  float m=dot(o.xz,v.xz);
  float chord=sqrt(max(0.,m*m-k*(dot(o.xz,o.xz)-12960000.)));
  entry=max(entry,(-m-chord)/k);
  exitAt=min(exitAt,(-m+chord)/k);
  blocked=max(blocked,smoothstep(0.,93.+.012*entry,exitAt-entry));
 }
 return 1.-.936*blocked;
}
float shadeNormal(vec3 N){
 float visibility=1.;
 if(detail>0.){
  float tx=1./float(textureSize(mapS,0).x),m=tx*2.*detail;
  float c=clamp(dot(N,sun),0.,1.);
  vec3 P=wp+N*m*(.262+.629*sqrt(1.-c*c))+sun*(m*.154+.00094);
  vec3 q=(sm*vec4(P,1.)).xyz*.5+.5;
  float k=max(abs(q.x-.5),abs(q.y-.5));
  if(k<.5&&q.z>0.&&q.z<1.){
   // Four hardware bilinear comparisons give a continuous penumbra without a moving noise pattern.
   vec2 o=vec2(.51,-.51)*tx;
   float f=texture(mapS,vec3(q.xy+o.xy,q.z))+texture(mapS,vec3(q.xy+o.yx,q.z))
         +texture(mapS,vec3(q.xy+o.xx,q.z))+texture(mapS,vec3(q.xy+o.yy,q.z));
   visibility=mix(f*.25,1.,smoothstep(.417,.5,k));
  }
 }
 if(detail<=0.||(sunrise>.66&&sunrise<.8)){
  float weight=detail<=0.?1.:smoothstep(.66,.786,sunrise);
  visibility=min(visibility,mix(1.,bladeTransmission(wp,sun),weight));
 }
 return visibility;
}
// Public position-based shadow helper used by custom river and cliff programs.
float shade(vec3 pos){
 vec3 bias=pos-wp;
 return shadeNormal(dot(bias,bias)>.00000001?normalize(bias):normalize(no));
}
// Perturb the surface normal from a height in metres. The basis is formed from the
// actual surface derivatives, which keeps grain attached when a continent rolls.
vec3 relief(vec3 N,float h,float limit){
 vec3 dx=dFdx(eyeOffset),dy=dFdy(eyeOffset),x=cross(dy,N),y=cross(N,dx);
 float det=dot(dx,x);
 vec3 g=(x*dFdx(h)+y*dFdy(h))*sign(det)/max(abs(det),1.e-10);
 return normalize(N-g*min(1.,limit*inversesqrt(max(dot(g,g),1.e-7))));
}
vec2 facespace(vec3 p,vec3 normal){
 vec3 w=abs(normal);
 return w.y>max(w.z,w.x)?p.xz:(w.x>w.z?p.zy:p.xy);
}
float joints(vec2 p,vec2 halfWidth){
 vec2 f=max(vec2(.0001),.65*fwidth(p));
 vec2 edge=abs(fract(p+.5)-.5);
 vec2 coverage=clamp((halfWidth+f-edge)/(2.*f),0.,1.)*min(vec2(1.),1.55*halfWidth/f);
 return max(coverage.x,coverage.y);
}
// Sky, terrain bounce and the small hot core all contribute to unlit faces.
vec3 indirect(vec3 N,float day){
 vec3 bounce=mix(vec3(.137,.173,.242),vec3(.237,.224,.233),day);
 vec3 dome=mix(vec3(.247,.337,.485),vec3(.291,.361,.525),day);
 return mix(bounce,dome,clamp(.22+.71*abs(N.y)+.105*N.x-.06*N.z,0.,1.));
}
float smithGGX(float nl,float nv,float nh,float rough){
 float a2=sqr(rough*rough);
 float f=sqr(nh)*(a2-1.)+1.;
 float v=nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2);
 return a2/(max(v,.001)*f*f*2.);
}
`

// Height terms are in metres. Noise uses a mip pyramid, pattern edges integrate the pixel footprint.
const lightSurfaces={
 base:`
  vec4 finish=tex4(p*51.);
  c*=.928+.116*n(p*3.4)+.028*finish.g;
  rough=.59+.19*finish.a;
  h=.00057*finish.r;
  if(objectSize>2.75){
   // Broad plaster and concrete have fine aggregate under longer rain streaks.
   float facade=1.-smoothstep(.39,.83,abs(dot(N,up)));
   float streak=fb(p*vec2(2.59,.227));
   float plaster=fb(p*.376);
   c*=.741+.189*plaster+.191*streak+.117*finish.g;
   c*=1.-facade*.189*pow(1.-streak,3.);
   h+=.0064*streak+.00164*finish.a;
  }
 `,
 iron:`
  vec4 brushed=tex4(p*vec2(13.,362.));
  float oil=fb(p*3.5);
  c*=.916+.103*oil+.068*brushed.a;
  metal=.52;rough=.229+.143*oil+.09*brushed.r;
  h=.000112*brushed.b;
 `,
 cloth:`
  vec2 thread=p*720.;
  vec4 fibre=tex4(thread*.72);
  vec2 weave=sin(thread*6.283185)*exp(-sqr(max(fwidth(thread.x),fwidth(thread.y)))*8.);
  float folds=fb(p*vec2(26.,8.));
  c*=.787+.281*folds+.15*(fibre.b-.5)+.048*(weave.x+weave.y);
  h=.0022*folds+.000084*(weave.x+weave.y+fibre.r);
  rough=.88;fuzz=.088;
 `,
 wood:`
  vec2 board=p*vec2(1.,.147);
  float curl=fb(board*7.);
  float knot=n(board*vec2(4.,11.));
  float phase=board.x*265.+curl*13.+knot*9.;
  float vein=sin(phase)*exp(-.31*sqr(fwidth(phase)));
  vec4 fibre=tex4(board*vec2(335.,73.)+curl*5.);
  float stain=fb(board*vec2(39.,12.)+knot*1.8);
  c*=vec3(.73,.64,.558)+vec3(.474,.607,.69)*stain+.231*(fibre.g-.5)+.071*vein;
  h=.00044*vein+.0028*stain+.00056*fibre.a;
  rough=.52+.27*fibre.r;
 `,
 brick:`
  // 23 cm header, 77 mm course, recessed and weathered mortar.
  vec2 bond=p/vec2(.23,.077);
  bond.x+=.5*mod(floor(bond.y),2.);
  vec4 fines=tex4(p*116.);
  float id=cell(bond),dust=n(p*1.8);
  float joint=joints(bond+.026*(fines.gb-.5),vec2(.019,.055));
  float glaze=n(p*23.);
  c*=.62+.34*id+.21*dust+.22*glaze+.297*(fines.r-.5);
  c=mix(c,c*.412+vec3(.116,.101,.083),joint*.815);
  h=.00135*fines.a+.002*glaze-.0063*joint;
  rough=.72+.22*dust;
 `,
 tile:`
  vec2 course=p/.133;
  float b=cell(course);
  float joint=joints(course,vec2(.012));
  vec4 clay=tex4(p*96.);
  c*=(.898+b*.153+clay.g*.062)*(1.-.61*joint);
  h=.000235*clay.r+.00049*b-joint*.0028;
  rough=.246+.17*b+.376*joint;
 `,
 marble:`
  vec2 vein=spin*p*1.38;
  float swirl=fb(vein*1.7);
  float band=abs(fb(vec2(vein.x*2.,vein.y*.53)+swirl*2.9)-.51);
  float mineral=1.-smoothstep(.006,.039+fwidth(band),band);
  vec2 block=p/vec2(.884,.39);
  block.x+=.5*mod(floor(block.y),2.);
  float joint=joints(block,vec2(.0025,.0059));
  vec4 grain=tex4(p*262.);
  c*=(.93+.081*swirl+.082*cell(block)+.091*(grain.g-.5))*(1.-joint*.31);
  c*=1.-vec3(.135,.095,.061)*mineral;
  h=.00013*grain.a-.0026*joint-.00014*mineral;
  rough=.282+.155*swirl+.28*joint;
  fuzz=.033;
 `,
 sand:`
  vec2 wind=spin*lp.xz+lp.y*vec2(.33,.88);
  float dunes=fb(wind*.053);
  float track=fb(wind*vec2(.85,2.7));
  float ripple=wind.y*35.+5.*track+sin(wind.x*.73);
  float ridge=sin(ripple)*exp(-.29*sqr(fwidth(ripple)));
  vec4 coarse=tex4(wind*15.),grit=tex4(wind*161.);
  float shell=smoothstep(.671,.893,coarse.r)*smoothstep(.299,.53,track);
  vec4 scattered=tex4(wind*6.81+track*.437);
  float divot=smoothstep(.686,.95,scattered.b)*.083;
  float glint=smoothstep(.65,.939,scattered.r)*smoothstep(.45,.61,scattered.a);
  float finedust=n(wind*796.);
  c*=(.77+.22*dunes+.21*track+.31*(coarse.a-.5)+.062*ridge+.158*(scattered.g-.5)-divot
     +.368*(grit.r-.5)+.41*(finedust-.5))*(1.-shell*.43-.32*glint);
  h= .014*coarse.r+.015*track+.0023*grit.g+.00026*finedust+.0025*ridge+shell*.015+.043*glint;
  rough=.77+.14*grit.b;
 `,
 asphalt:`
  vec4 chip=tex4(p*155.);
  float old=fb(p*vec2(.64,.42)),tar=fb(p*vec2(6.,.93)+old*.62);
  float line=abs(n(p*.92+tar*.21)-.52);
  float crack=1.-smoothstep(.0015,.006,line);
  c*=(.62+.47*old+.25*tar+.52*(chip.g-.5))*(1.-crack*.37);
  c+=vec3(.043,.039,.034)*smoothstep(.76,.97,chip.r);
  rough=.52+.28*tar;h=.0028*chip.g+.0053*tar-crack*.0035;
 `,
 wet:`
  vec4 grit=tex4(p*104.);
  float pool=smoothstep(.345,.619,fb(p*1.31));
  float ripple=fb(p*vec2(4.,18.)+tm*.154);
  c*=(.632+.23*grit.r+.146*pool);
  rough=.18+.233*(1.-pool)+.092*grit.g;
  film=.37+.61*pool;
  h=.00052*ripple+.00151*grit.a*(1.-.86*pool);
 `,
 snow:`
  float ice=fb(lp.xz*.153+lp.y*.092),blow=fb(p*vec2(3.,.73));
  vec4 frost=tex4(p*83.);
  c*=vec3(.815,.872,.91)+vec3(.235,.192,.149)*ice+.18*(blow-.42)+.14*(frost.r-.5);
  h=.015*blow+.0016*frost.b;
  rough=.64+.15*ice;fuzz=.11;
 `,
 leaf:`
  vec4 blades=tex4(p*9.8),veins=tex4(p*vec2(116.,54.));
  float crown=fb(p*1.72);
  float breakUp=smoothstep(.23,.764,blades.r*.61+crown*.39);
  c*=mix(vec3(.391,.501,.557),vec3(1.476,1.41,1.114),breakUp);
  c*=.79+.43*veins.r;
  rough=.505+.29*veins.b;
  h=.035*blades.g+.0011*veins.a+.095*crown;
  if(plantRadius>.455){
   vec2 cluster=surface.xz+surface.y*vec2(.433,.79);
   float edge=1.-clamp(dot(-ray,N),0.,1.);
   float crowns=fb(cluster*(4.83/plantRadius));
   vec4 tips=tex4(cluster*(19./plantRadius));
   float volume=smoothstep(.263,.693,.564*crowns+.436*tips.r);
   if(.52*crowns+.48*tips.g<.182+.273*sqr(edge))discard;
   c*=vec3(.321,.406,.455)+vec3(1.188,1.01,.81)*volume;
   h+=(.131*crowns+.036*tips.r)*plantRadius;
  }
  leafWrap=.486;limit=.647;
 `,
 terrain:`
  vec2 ground=lp.xz+lp.y*vec2(.679,-.39);
  float beds=fb(ground*.0138);
  float run=fb(ground*vec2(.066,.099)+3.2*beds);
  float turf=fb(ground*.74+run*2.6);
  vec4 clod=tex4(ground*6.84+run),grit=tex4(ground*69.);
  float lichen=clamp(.42*beds+.71*run+.34*turf-.195,0.,1.);
  c*=mix(vec3(.408,.497,.492),vec3(1.43,1.35,1.218),lichen);
  c*=.735+.428*turf+.101*clod.b+.39*(clod.r-.5)+.364*(grit.r-.5);
  float exposed=1.-abs(dot(N,up));
  h=.96*run+.19*turf+.042*clod.r+.004*grit.g+.0021*n(ground*233.);
  rough=.885-.18*exposed;limit=.51;
 `,
 stone:`
  vec2 face=vec2(lp.x+.767*lp.z,lp.y);
  vec2 cut=lp.xz+lp.y*vec2(.834,-.663);
  float rock=fb(cut*.047);
  float seam=lp.y+sin(lp.x*.009+lp.z*.004)*8.+sin(lp.z*.019)*4.+rock*2.7;
  float layer=fb(vec2(face.x*.015,seam*.462));
  float crack=fb(vec2(face.x*.23,lp.y*.12)+rock*3.);
  float wash=fb(vec2(face.x*.611,lp.y*.081)+crack*1.41);
  vec4 grit=tex4(cut*42.);
  float chipped=fb(cut*2.42+wash);
  float fault=abs(crack-.474);
  float fissure=(1.-smoothstep(.004,.025+fwidth(fault),fault))*(1.-smoothstep(.012,.08,fwidth(fault)));
  float joint=joints(vec2(.5,seam*.289+crack*.055),vec2(0.,.023));
  c*=mix(vec3(.516,.48,.497),vec3(1.476,1.449,1.324),layer);
  c*=(.477+.43*chipped+.347*wash+.264*crack+.426*(grit.r-.5))*(1.-.329*fissure-.218*joint);
  c*=1.+.81*(rock-.5);
  h=.97*rock+.32*crack+.21*wash+.058*chipped+.0074*grit.b-.057*fissure-.033*joint;
  rough=.684+.21*layer;limit=.682;
  float heat=1.-smoothstep(560.,960.,length(wp));
  float hotLine=1.-smoothstep(.001,.019,abs(chipped+layer*.31-.61));
  emission+=vec3(1.42,.327,.031)*heat*heat*(.015+hotLine*smoothstep(.43,.68,rock));
 `,
 town:`
  vec2 g=p/vec2(2.895,3.19);
  vec2 footprint=fwidth(g);
  vec2 uv=fract(g);
  vec4 room=textureLod(seedTex,(floor(g)+.5)/512.,0.);
  float mask=(1.-smoothstep(.29,.743,max(footprint.x,footprint.y)))*(1.-smoothstep(.35,.82,abs(dot(N,up))));
  float aperture=mask*step(.158,uv.x)*step(uv.x,.827)*step(.278,uv.y)*step(uv.y,.857);
  float frame=step(abs(uv.x-.48),.014)+step(abs(uv.y-.68),.012);
  float pane=aperture*(1.-min(1.,frame));
  float blinds=smoothstep(.01,.033,uv.y-room.r*.38-.36)*step(.55,room.a);
  vec3 city=mix(vec3(.021,.043,.067),vec3(.118,.235,.291),room.g);
  city=mix(city,c*.61,blinds*.73);
  c=mix(c,city,pane)*(.756+.244*smoothstep(.027,.171,uv.y)*mask+.244*(1.-mask));
  rough=mix(.78,.28,pane);film=.5*pane;
  emission+=pane*step(.59,room.b)*mix(vec3(.71,.294,.087),vec3(.839,.632,.421),room.g)
       *(.031+.963*(1.-day))*(.64+.68*room.r);
  h=-.046*aperture;
 `
}

const projectiveTrace=(colorMap,depthMap)=>`
float bedZ(vec2 uv){return linearZ(textureLod(${depthMap},uv,0.).r);}
// Projective traversal: reciprocal eye depth is affine along the line on the image plane.
// At an edge, or for an off-screen ray, fall back continuously to the sky radiance.
vec3 traceViewRay(vec3 d,float z0,vec3 skyColor,float distanceToEye){
 if(distanceToEye>830.)return skyColor;
 vec2 start=gl_FragCoord.xy/pix;
 float reach=min(max(60.,distanceToEye*10.),.93*z0/max(.0001,d.z));
 float z1=z0-d.z*reach;
 vec2 delta=((start-.5)*z0+d.xy*lensScale*reach)/z1+.5-start;
 vec2 bounds=(step(vec2(0.),delta)-start)/(delta+vec2(.000001));
 float endT=clamp(min(bounds.x,bounds.y),0.,1.);
 float inv=1./z0,slope=1./z1-inv;
 if(dot(delta,delta)*endT*endT<.000008)return skyColor;
 float prevT=0.,confidence=0.;
 vec2 where=start;
 for(int i=1;i<=15;i++){
  float t=endT*sqr(float(i)/15.);
  vec2 p=start+t*delta;
  float z=1./(inv+slope*t);
  float err=z-bedZ(p);
  if(err>max(.004,.00031*z)){
   float lo=prevT,hi=t;
   for(int j=0;j<4;j++){
    float m=.5*(lo+hi);
    float hit=bedZ(start+m*delta);
    if(hit>1./(inv+slope*m))lo=m;else hi=m;
   }
   where=start+hi*delta;
   float at=1./(inv+slope*hi);
   float thick=max(.16,.047*at+abs(at-1./(inv+slope*lo)));
   float error=at-bedZ(where);
   confidence=1.-smoothstep(thick*.28,thick,error);
   break;
  }
  prevT=t;
 }
 vec2 edge=min(where,1.-where);
 confidence*=smoothstep(0.,.034,min(edge.x,edge.y))*(1.-smoothstep(395.,830.,distanceToEye));
 vec2 offset=vec2(.43,.79)/pix;
 vec3 mirror=textureLod(${colorMap},where,0.).rgb*.57+
   (textureLod(${colorMap},where-offset,0.).rgb+textureLod(${colorMap},where+offset,0.).rgb)*.215;
 return mix(skyColor,mirror,confidence);
}
`
const lightTrace=`
uniform sampler2D bed,bedDepth;
uniform float hasBed;
${projectiveTrace('bed','bedDepth')}
vec3 traceReflection(vec3 R,vec3 skyColor,float distanceToEye){
 if(hasBed<.5)return skyColor;
 return traceViewRay(mat3(viewMatrix)*R,1./gl_FragCoord.w,skyColor,distanceToEye);
}`
const lightLiquid=`
 float ring=1.-smoothstep(393.,437.,length(wp));
 vec3 tangent=rightDir,bitangent=normalize(cross(rightDir,up));
 float sidewall=(1.-smoothstep(.24,.68,abs(dot(N,up))))*(1.-ring);
 #ifdef CUT_SEA
 sidewall=1.;
 #endif
 vec2 w=mix(lp.xz,vec2(lp.x+lp.z*.72,lp.y),sidewall);
 bitangent=mix(bitangent,up,sidewall);
 if(ring>.5){
  tangent=normalize(vec3(wp.z,0.,-wp.x));bitangent=normalize(cross(N,tangent));
  w=vec2(atan(wp.x,wp.z)*325.,atan(wp.y,length(wp.xz)-325.)*55.);
 }
 float calm=0.;
 #ifdef STILL_POOL
 calm=1.;
 #elif !defined(OPEN_WATER)
 // The default is sheltered for greens, rougher in blue open water.
 calm=.57*(1.-smoothstep(-.038,.085,col.b-col.g));
 #endif
 vec2 swell=spin*w;
 vec4 chop=tex4(swell*vec2(.31,.94)+tm*vec2(.204,.744));
 vec4 cap=tex4(spin*swell*vec2(1.7,3.8)+tm*vec2(-.651,1.46));
 // Retain wind-driven glints on an oblique footprint. The mip pyramid still filters
 // the last octave at long range.
 vec4 ripple=texture(seedTex,(swell*vec2(6.3,13.4)-tm*vec2(.46,3.33))/512.,-.72);
 vec4 micro=texture(seedTex,(w*vec2(21.,46.)-tm*vec2(2.8,4.05))/512.,-.46);
 vec2 wave=(chop.rg-.5)*vec2(.096,.151)+(cap.ra-.5)*vec2(.133,.175)
          +(ripple.bg-.5)*vec2(.131,.196)+(micro.ga-.5)*vec2(.071,.119);
 float roll=n(swell*vec2(.075,.159)-tm*vec2(.121,.171));
 vec2 breaker=spin*vec2(w.y,w.x)*vec2(.276,.393)+tm*vec2(.31,-.218);
 wave+=.079*(tex4(breaker+roll*1.51).ba-.5);
 wave.y+=.026*sin(dot(w,vec2(.23,.83))-.94*tm+roll*5.4+chop.a*1.6)*exp(-.29*sqr(length(fwidth(w))));
 wave*=mix(1.,.102,calm)*mix(1.,.19,sidewall)*mix(1.,1.56,ring);
 vec3 tilt=tangent*wave.x+bitangent*wave.y;
 vec3 nf=normalize(N+tilt);
 vec3 I=reflect(ray,nf);
 float face=clamp(dot(nf,-ray),0.,1.);
 float fres=.024+.976*five(1.-face);
 float s=clamp(dot(sun,I),0.,1.);
 vec3 reflectionSky=air(I)*mix(vec3(.51,.707,.872),vec3(.72,.889,1.),day);
 vec3 reflected=traceReflection(I,reflectionSky,D);
 reflected=mix(reflected,mix(reflectionSky,reflected*vec3(.863,.936,1.),.856),1.-calm);
 // In shallow water, retain the real bottom. Reject refraction taps crossing a foreground object.
 vec2 uv=gl_FragCoord.xy/pix;
 float here=1./gl_FragCoord.w;
 float opacity=1.;
 float path=hasBed>.5?max(0.,bedZ(uv)-here):20.;
 vec2 offset=(mat3(viewMatrix)*tilt).xy*lensScale*.39*min(.64,path/max(here,.001));
 vec2 refracted=uv+offset;
 if(hasBed>.5&&bedZ(refracted)<here)refracted=uv;
 // Reflected cut walls have no primary-camera bed. Their scattering
 // term must never sample the colour attachment from a different view.
 vec3 bottom=hasBed>.5?texture(bed,refracted).rgb:col*vec3(.176,.324,.42);
 float depth=hasBed>.5?max(.0,bedZ(refracted)-here):28.;
 float sub=clamp(depth*(.43+.57*face),0.,86.);
 float shafts=fb(vec2(w.x*.31-.055*w.y,w.y*.011)+tm*vec2(.046,.015));
 vec3 tint=mix(vec3(.012,.121,.174),col,.813);
 vec3 body=tint*(.213+.205*roll+.117*day+.189*sh)*mix(vec3(.79,1.,1.17),vec3(.69,.73,.825),smoothstep(4.,38.,sub));
 body+=vec3(.003,.038,.044)*(1.-smoothstep(.2,5.,sub))*day;
 float caustic=1.-smoothstep(.01,.052,abs(chop.r+.38*cap.a-.67));
 bottom*=1.+caustic*sh*.465;
 vec3 transmission=exp(-sub*vec3(.594,.307,.241))*hasBed;
 vec3 c=mix(body,bottom,transmission);
 // Light shafts and suspended matter are strongest at the exposed ocean wall.
 float curtain=max(sidewall,ring);
 if(curtain>.01){
  float rays=pow(smoothstep(.24,.82,shafts),2.);
  vec3 scatter=mix(col*.294,vec3(.004,.144,.224),smoothstep(1.,60.,sub));
  scatter+=vec3(.004,.241,.259)*rays*(.35+.65*sh);
  scatter+=vec3(.198,.488,.493)*smoothstep(.845,.99,micro.r)*smoothstep(.52,.82,ripple.b);
  vec3 veil=mix(bottom*vec3(.62,.95,.986),scatter,.19+.65*smoothstep(3.,93.,sub));
  c=mix(c,veil,curtain);
  opacity=mix(1.,.398+.178*face+.14*fres,curtain);
 }
 float spec=mix(.039+.885*fres,.077+.651*fres,calm);
 spec*=1.-.69*curtain;
 c=mix(c,reflected,spec);
 c+=vec3(1.,.764,.413)*sh*day*(.38*pow(s,103.)+4.5*pow(s,1437.)+6.*pow(s,7222.));
 // Depth along a short ring around each water sample identifies a nearby hull or bank.
 // Reject objects far in front of this patch rather than darkening distant water.
 if(hasBed>.5&&D<495.&&curtain<.5){
  float contact=0.;
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<6;i++){
   vec2 q=uv+dir*vec2(pix.y/pix.x,1.)*.00315;
   float dz=(here-bedZ(q))/max(.23,.055*here);
   contact+=smoothstep(0.,.108,dz)*(1.-smoothstep(.52,1.39,dz));
   dir=mat2(.5,.866,-.866,.5)*dir;
  }
  c*=1.-min(.277,contact*.083)*(1.-smoothstep(225.,495.,D));
 }
 float lace=smoothstep(.37,.684,.56*cap.b+.44*ripple.g);
 float rim=(1.-smoothstep(.014,.205+chop.a*.18,sub))*lace;
 c=mix(c,vec3(.729,.84,.865)*(.49+.48*sh),rim*(1.-calm)*(1.-curtain)*.88);
 // A tangent through the torus can cross two arcs. Preserve the next boundary with alpha.
 vec3 heart=-normalize(wp);
 float halo=pow(max(dot(I,heart),0.),11.);
 c+=ring*vec3(1.34,.534,.089)*(.09+.44*halo+.26*fres)*(1.-glow*.67);
 a=opacity;
`
const lightShaders={
 lava:`
  vec2 p=lp.xy+lp.z*vec2(.719,.337);
  float g=fb(p*.072+vec2(.081,-.097)*tm);
  vec2 advect=vec2(g,n(p*.123-tm*.17));
  float mag=fb(p*.338+advect*3.9+vec2(.23,.19)*tm);
  float flake=fb(p*1.953+advect*3.11-tm*.378);
  float fissure=abs(mag+.32*g+.14*flake-.717);
  float edge=1.-smoothstep(.005,.054,fissure);
  float corona=pow(1.-clamp(dot(-ray,N),0.,1.),1.43);
  vec3 c=mix(vec3(.153,.012,.002),vec3(2.557,.548,.029),smoothstep(.38,.716,mag*.353+g*.354+flake*.293));
  c+=vec3(4.92,2.07,.518)*edge*(.22+.98*flake)+vec3(2.62,.81,.132)*corona;
 `,
 lit:`
  vec3 c=col*(2.09-.79*day);
 `,
 mist:`
  vec2 p=lp.xz+lp.y*vec2(.493,.75);
  float w=fb(.27*p-tm*vec2(.12,.43));
  float front=clamp(dot(-ray,N),0.,1.);
  a=(.036+.177*w)*smoothstep(0.,.813,front);
  vec3 c=col*(.688+.447*day+.59*pow(max(0.,dot(ray,sun)),8.));
 `,
 foam:`
  vec2 p=lp.xz+lp.y*vec2(.47,.913);
  vec4 effervesce=tex4(p*29.-tm*vec2(.47,.96));
  float swirl=fb(p*1.7+vec2(.14,.31)*tm);
  float lace=fb(spin*p*5.7+swirl*3.-tm*.562);
  float suds=smoothstep(.234,.681,swirl*.43+lace*.42+.15*effervesce.g);
  a=.087+.882*suds;
  vec3 c=mix(col,vec3(.896,.959,.943),.37)*(.573+.344*day+.236*sh+.242*(effervesce.r-.5));
 `,
 glass:`
  vec3 R=reflect(ray,N);
  float f=five(1.-clamp(dot(-ray,N),0.,1.));
  vec3 facing=traceReflection(R,air(R),D);
  float film=n((lp.xz+lp.y*vec2(.339,.452))*vec2(55.,8.));
  vec3 c=mix(col*vec3(.307,.439,.489),facing*vec3(.789,.902,.979),.539+.382*f);
  c+=vec3(1.,.727,.438)*sh*pow(max(0.,dot(R,sun)),432.)*2.;
  a=.254+.54*f+.064*film;
 `,
 window:`
  vec4 dr=texture(drawMap,vec2(1.-st.x,st.y));
  vec4 pr=mirrorMatrix*vec4(wp,1.);
  vec2 uv=pr.xy/max(pr.w,.00001)*.5+.5;
  vec2 film=st*vec2(1.53,1.12);
  vec4 wet=tex4(film*488.);
  float breath=smoothstep(.211,.758,fb(film*4.3)+.12*(wet.r-.5));
  float f=five(1.-clamp(dot(-ray,N),0.,1.));
  vec3 ref=texture(reflection,uv+(wet.gb-.5)*.00167).rgb;
  vec3 c=mix(ref,vec3(.441,.639,.691),.019+.067*breath);
  a=.276+.32*f+.076*breath+.031*wet.a;
  c=mix(c,dr.rgb*1.253,dr.a);a=mix(a,1.,dr.a);
 `,
 water:lightLiquid,
 pool:'#define STILL_POOL\n'+lightLiquid,
 ocean:'#define OPEN_WATER\n'+lightLiquid,
 aquarium:'#define CUT_SEA\n'+lightLiquid
}

function lightBody(type){
 const wet=type==='wet'
 return `
 vec2 p=facespace(surface,localN);
 vec3 c=col;vec3 emission=vec3(0.);
 float h=0.,limit=.382,rough=.71,metal=0.,film=0.,leafWrap=0.,fuzz=0.;
 ${lightSurfaces[type]||lightSurfaces.base}
 N=relief(N,h,limit);
 vec3 R=reflect(ray,N),H=normalize(sun-ray);
 float nv=clamp(dot(N,-ray),.001,1.);
 float sunSide=dot(sun,N),nl=max(.0,sunSide);
 float nh=max(.0,dot(N,H)),vh=clamp(dot(-ray,H),.0,1.);
 float fr=five(1.-nv);
 vec3 F0=mix(vec3(.033),c,metal);
 vec3 F=F0+(1.-F0)*five(1.-vh);
 vec3 key=vec3(1.814,1.293,.861);
 vec3 hemi=indirect(N,day);
 // Cool bounced light in cast shadows and below eaves. Keep a gentler fill near the eye.
 float shadedKey=(1.-smoothstep(.023,.57,sh))*smoothstep(.0,.59,sunSide);
 float outdoors=day*mix(.37,1.,smoothstep(6.,29.,D));
 float blockedSky=.42*(1.-smoothstep(-.073,.41,sunSide))+.745*shadedKey+.784*max(0.,-N.y);
 hemi*=1.-outdoors*vec3(.318,.224,.127)*min(1.,blockedSky);
 // Cloud shadow drift uses a fixed world plane. The blade and its settlements move through it.
 vec2 clouds=(wp.xz+sun.xz*((1770.-wp.y)/sun.y))*.0018+tm*vec2(.003,.008);
 float direct=sh*(1.-.226*smoothstep(.47,.793,n(clouds)))*mix(.076,1.,day);
 float diffuse=nl+leafWrap*(.162+.273*max(-sunSide,0.));
 vec3 sunlight=key*direct;
 // A standing blade can hide a broad patch of bright, low sky while the sun
 // remains in view. Sample that warm part of the sky separately from the solar disc.
 if(detail<=0.){
  vec3 horizonRay=normalize(vec3(sun.x,sun.y*.48,sun.z));
  float horizonCover=1.-bladeTransmission(wp,horizonRay);
  float facingHorizon=smoothstep(-.68,.64,dot(N,horizonRay));
  hemi*=1.-vec3(.571,.484,.34)*horizonCover*(.41+.59*facingHorizon);
 }
 vec3 reflectionLight=air(R);
 ${wet?'a=.27-.24*film;':''}
 float shininess=smithGGX(nl,nv,nh,max(rough,.18));
 vec3 specular=F*min(17.,shininess)*sunlight*nl;
 vec3 skyF=F0+(1.-F0)*fr;
 vec3 gloss=reflectionLight*skyF*(.123+.544*sqr(1.-rough)+.51*film+.23*metal);
 // Light returning through the gaps is warm at the core, cool in the cloud deck.
 vec3 coreDirection=-wp/max(.1,length(wp));
 float coreStrength=min(1.,96370./max(dot(wp,wp),1.))*max(.0,dot(coreDirection,N));
 vec3 fromCore=vec3(1.81,.527,.104)*coreStrength;
 vec3 moon=vec3(.073,.127,.218)*(1.-day)*max(0.,dot(N,vec3(.642,-.712,.28)));
 vec3 diffuseLight=hemi+sunlight*diffuse+fromCore+moon;
 if(D<25.&&lampCount>0){
  for(int i=0;i<4;i++){
   if(i>=lampCount)break;
   vec3 delta=lampPosition[i].xyz-wp;
   float dist2=dot(delta,delta);
   vec3 L=delta*inversesqrt(max(.0001,dist2));
   float atten=(1.-smoothstep(9.,63.,dist2))*(1.-smoothstep(17.,25.,D))*lampPosition[i].w/(.88+dist2);
   vec3 practical=lampColor[i]*atten;
   diffuseLight+=practical*(.082+.734*max(dot(N,L),0.));
   specular+=practical*(.298+film*.9)*pow(clamp(dot(L,R),0.,1.),mix(94.,9.,rough))*(1.-rough);
  }
 }
 c=(1.-metal*.279)*c*diffuseLight+specular+gloss+emission;
 c+=fuzz*(.29+.71*sh)*pow(1.-nv,2.6)*mix(col,vec3(1.),.35);
 `
}
let mats={}
function mat(type='base'){
 if(mats[type])return mats[type]
 const tracing=['water','pool','ocean','aquarium','glass'].includes(type)
 const trans=tracing||type===mist||type===windowPane||type==='foam'
 const m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:trans,depthWrite:!trans,forceSinglePass:true,vertexColors:true,
  vertexShader:lightVertex,
  fragmentShader:common+lightSurface+(tracing?lightTrace:'')+`
 void main(){
  vec3 ray=eyeOffset;
  float D=length(ray);ray/=max(.0001,D);
  vec3 N=normalize(no);
  if(dot(ray,N)>0.)N=-N;
  float a=1.,sh=shadeNormal(N);
  float day=mix(smoothstep(-.38,.37,wp.y/450.),.795,smoothstep(.74,1.,sunrise));
  ${lightShaders[type]||lightBody(type)}
  // Keep the air clear close to the lens. A deeper layer closes the horizon in the districts.
  float low=smoothstep(.73,2.16,fog);
  float density=.000085*fog;
  float extinction=D*density*mix(.42,1.,low)*(.638+.362*smoothstep(-.69,-.017,ray.y));
  float haze=1.-exp(-extinction);
  // The first ridgeline should survive an elevated approach to the rim.
  float above=smoothstep(556.,1510.,abs(cameraPosition.y));
  vec2 range=mix(vec2(1590.,2780.),vec2(3470.,6940.),above);
  haze=mix(haze,.975,low*smoothstep(range.x,range.y,D));
  vec3 veil=mix(air(ray),vec3(.294,.336,.437),.324*(1.-low));
  c=mix(c,veil,haze);
  gl_FragColor=vec4(max(c,vec3(.0)),a);
 }`})
 if(tracing)m.onBeforeRender=readRiverBed
 return mats[type]=m
}
const sky=new T.Mesh(new T.SphereGeometry(32000,40,24),new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999999;}`,
 fragmentShader:common+`
 varying vec3 dir;
 uniform mat4 shadeAxes[8];
 // Distance to the footprint where the ray from the cloud deck meets a blade.
 // Evaluate in each moving frame so the shadows separate and narrow during the turn.
 float bladeShade(vec2 floorPoint){
  vec3 origin=vec3(floorPoint.x,0.,floorPoint.y)+vec3(sun.x,0.,sun.z)*(5100./sun.y);
  if(dot(origin,origin)>1.3e8)return 1.;
  float edge=9999.;
  for(int i=0;i<8;i++){
   vec3 o=(shadeAxes[i]*vec4(origin,1.)).xyz;
   vec3 v=mat3(shadeAxes[i])*sun;
   float t=clamp(-o.y*v.y/(v.y*v.y+.002),-2120.,2120.);
   vec3 q=o+v*t;
   float r=length(q.xz);
   float sdf=max(max(abs(q.x)-.41421356*q.z,abs(q.y)-450.),max(500.-r,r-3600.));
   edge=min(edge,sdf);
  }
  return .527+.473*smoothstep(-154.,137.,edge);
 }
 uniform highp sampler3D cumulus;
 float mass(vec3 p){
  // Puffy tops with larger-scale topography, eroded at the exposed edge.
  vec3 q=p/64.;
  float a=textureLod(cumulus,q,0.).r;
  float b=textureLod(cumulus,q.yzx*2.16+.19,0.).r;
  float c=textureLod(cumulus,q.zxy*4.47+.39,0.).r;
  float e=textureLod(cumulus,q*9.82+.56,0.).r;
  return a*.529+b*.274+c*.143+e*.054;
 }
 vec3 cloudDeck(vec3 d){
  float down=max(.034,-d.y);
  vec2 floorPoint=cameraPosition.xz+d.xz*(max(0.,cameraPosition.y+5100.)/down);
  float hole=smoothstep(599.,2130.,length(floorPoint));
  float shadow=bladeShade(floorPoint);
  vec3 central=vec3(floorPoint.x,-5100.,floorPoint.y);
  vec3 pp=central*.00102+vec3(.008,.001,-.003)*tm;
  float ridge=fb(floorPoint*.00034+tm*.003);
  vec3 stepP=d*(.116/down);
  float ripple=textureLod(seedTex,gl_FragCoord.xy/512.,0.).g-.5;
  vec3 p=pp-stepP*(5.76-.14*ripple);
  vec3 cloud=vec3(0.);
  float trans=1.;
  // Integrate a finite layer. The second sample measures the light reaching each puff.
  for(int j=0;j<14;j++){
   float altitude=(float(j)+.14*ripple)*.076923;
   float billow=mass(p);
   float density=billow+.648*(ridge-.501)+.568*altitude-.767;
   if(density>0.){
    float lightPath=mass(p+sun*.26);
    float shade=clamp(.389+2.71*(billow-lightPath)+.729*(.56-altitude),0.,1.);
    vec3 lit=mix(vec3(.18,.226,.361),vec3(1.31,1.073,.876),shade);
    lit*=1.106-.464*altitude;
    float scatter=1.-exp(-density*6.14);
    cloud+=lit*(trans*scatter);
    trans*=1.-scatter;
   }
   if(trans<.035)break;
   p+=stepP;
  }
  cloud+=trans*vec3(.116,.127,.205);
  vec3 under=vec3(.033,.067,.143)+.136*ridge;
  cloud=mix(under,cloud,hole);
  return cloud*mix(vec3(.54,.61,.84),vec3(1.),(shadow-.527)/.473);
 }
 void main(){
  vec3 d=normalize(dir);float sunDot=dot(d,sun);
  vec3 c=air(d);
  if(d.y<-.021){
   c=mix(c,cloudDeck(d),smoothstep(.028,.264,-d.y));
  }else if(d.y>.004){
   vec2 q=spin*d.xz/max(.081,d.y+.015);
   vec2 p=q*vec2(.843,5.97)+vec2(.008,.0034)*tm;
   float soft=fb(q*.733);
   float cirrus=fb(p+soft*.91)+.21*fb(p*6.37+soft*3.9);
   float amount=smoothstep(.551,.947,cirrus)*smoothstep(.012,.29,d.y)*smoothstep(.298,.66,soft);
   c=mix(c,vec3(.858,.721,.627)+.19*max(0.,sunDot),amount*.428);
   c+=vec3(6.85,4.23,2.12)*smoothstep(.999879,.999937,sunDot);
  }
  gl_FragColor=vec4(c,1.);
 }`}))
scene.add(sky);sky.renderOrder=1000000;sky.frustumCulled=false
sky.onBeforeRender=(renderer,scene,camera)=>{
 const e=camera.projectionMatrix.elements
 uniforms.lensScale.value.set(e[0]*.5,e[5]*.5)
 const y=camera.position.y
 uniforms.lensEV.value=1.+.159*(1.-ss(-420,291,y))-.046*ss(1100,6400,y)
}

const post=new T.Scene,pcam=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:common+`
 varying vec2 u;
 uniform sampler2D sceneMap,zMap;
 uniform float lensEV;
 ${projectiveTrace('sceneMap','zMap')}
 const vec3 weights=vec3(.2126,.7152,.0722);
 float lum(vec3 c){return sqrt(max(0.,dot(c,weights)));}
 vec3 probe(vec2 uv){return textureLod(sceneMap,uv,0.).rgb;}
 float z(vec2 p){return linearZ(textureLod(zMap,p,0.).x);}
 vec3 screenPos(vec2 p,float D){return vec3((p-.5)*D/lensScale,-D);}
 vec3 brighter(vec3 c){return c*max(0.,1.-.94/max(.01,dot(c,weights)));}
 // A short directional filter leaves fine texture alone while cleaning high contrast steps.
 vec3 antialias(vec3 c,vec2 px){
  float m=lum(c);
  vec3 a=probe(u+vec2(px.x,0.)),b=probe(u-vec2(px.x,0.));
  vec3 d=probe(u+vec2(0.,px.y)),e=probe(u-vec2(0.,px.y));
  vec4 s=vec4(lum(a),lum(b),lum(d),lum(e));
  float high=max(m,max(max(s.x,s.y),max(s.z,s.w)));
  float low=min(m,min(min(s.x,s.y),min(s.z,s.w)));
  float range=high-low;
  if(range<max(.048,high*.158))return c;
  vec2 normal=vec2(s.x-s.y,s.z-s.w);
  vec2 edge=vec2(-normal.y,normal.x)/max(.0001,length(normal));
  vec3 along=.5*(probe(u+px*edge*.686)+probe(u-px*edge*.686));
  float spread=abs(m-dot(s,vec4(.25)))/range;
  return mix(mix(c,along,.497),(a+b+d+e)*.25,.411*smoothstep(.073,.74,spread));
 }
 vec3 response(vec3 c){
  c=max(c,vec3(0.));
  // A restrained ACES fitted curve. Preserve a short linear toe and some colour in deep shade.
  vec3 x=c*.634;
  vec3 film=(x*(2.51*x+.043))/(x*(2.43*x+.59)+.14);
  return max(vec3(.0),mix(film,c/(1.+c),.252));
 }
 void main(){
  vec2 px=1./pix,v=u-.5;
  float D=z(u);
  vec4 sampleColor=textureLod(sceneMap,u,0.);
  vec3 c=antialias(sampleColor.rgb,px),bloom=vec3(.0);
  vec3 p=screenPos(u,D);
  vec2 dx=vec2(px.x,0.)*2.,dy=vec2(0.,px.y)*2.;
  float l=z(u-dx),r=z(u+dx),b=z(u-dy),t=z(u+dy);
  vec3 x=abs(l-D)<abs(r-D)?p-screenPos(u-dx,l):screenPos(u+dx,r)-p;
  vec3 y=abs(b-D)<abs(t-D)?p-screenPos(u-dy,b):screenPos(u+dy,t)-p;
  vec3 N=normalize(cross(x,y));
  // Opaque wet surfaces write depth alongside the bank and bed. Their unused alpha
  // stores a clearcoat weight for this pass, so the surface of the sea always covers them.
  if(sampleColor.a<.61&&D<510.){
   vec3 V=normalize(p);
   vec3 reflected=traceViewRay(reflect(V,N),D,c,length(p));
   float grazing=five(1.-clamp(dot(-V,N),0.,1.));
   c=mix(c,reflected,(1.-sampleColor.a)*(.069+.386*grazing)*(1.-smoothstep(160.,510.,D)));
  }
  float occ=0.;
  float uncertain=smoothstep(.312,1.436,D*min(pix.x,pix.y)*.000000119/clip.x);
  vec2 d=vec2(.983,.184);
  for(int j=0;j<12;j++){
   float k=(float(j)+1.)/12.;
   vec2 o=(1.43+18.2*k*k)*d*px*min(pix.x,pix.y)/1080.;
   vec2 q=u+o;
   vec3 w=screenPos(q,z(q))-p;
   float dist2=max(1.e-9,dot(w,w));
   float range=max(.026,D*.036);
   float dotN=dot(N,w)*inversesqrt(dist2);
   occ+=max(0.,dotN-.107)*(1.-smoothstep(.013,2.4,dist2/(range*range)));
   bloom+=min(vec3(5.),brighter(probe(u+o*1.79)));
   d=mat2(-.737369,.67549,-.67549,-.737369)*d;
  }
  c*=1.-min(.489,occ*.124)*(1.-.95*uncertain)*(1.-smoothstep(6800.,18500.,D))*(1.-smoothstep(.44,1.68,fog)*smoothstep(1340.,3150.,D));
  c+=bloom*.0094;
  vec3 blue=c*vec3(.426,.841,.991)+vec3(.002,.084,.133)*(1.-exp(-D*.029));
  c=mix(c,blue,glow*(1.-smoothstep(.431,1.168,c.r)));
  c*=lensEV*(1.045-.241*dot(v,v));
  c=response(c);
  c=mix(vec3(dot(c,weights)),c,1.043);
  c=pow(max(c,vec3(0.)),vec3(1./2.22));
  c+=.0093*(textureLod(seedTex,gl_FragCoord.xy/512.,0.).r-.5);
  gl_FragColor=vec4(c,1.);
 }`}))
post.add(quad)
