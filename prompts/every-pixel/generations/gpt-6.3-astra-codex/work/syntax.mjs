
import * as T from 'three';
const opt=new URLSearchParams(location.search), offline=opt.has('render'), W=+(opt.get('w')||1080),H=W*1.25,SS=offline?+(opt.get('ss')||2):1, N=Math.round(H*SS),K=Math.round(W*SS),full=N>=1800;
const {sin,cos,sqrt,abs,exp,floor,pow,PI,min,max}=Math,TAU=PI*2, V=(...a)=>new T.Vector3(...a),C=(a)=>new T.Color(a),mix=(a,b,t)=>a+(b-a)*t,cl=x=>min(max(x,0),1),s=x=>cl(x)**2*(3-2*cl(x)),S=(a,b,x)=>s((x-a)/(b-a));
let seed=921;function rnd(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return mix(a,b,seed/4294967296)}
const pick=a=>a[floor(rnd(0,a.length))],tone=(c,f=rnd(.71,1.21))=>C(c).multiplyScalar(f);
const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:offline,alpha:false,powerPreference:'high-performance'}),gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
window.gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown';console.log(gpu);
renderer.setSize(W,H,false);document.body.appendChild(renderer.domElement);
function target(w,h=w,depth=true,half=false){
 const r=new T.WebGLRenderTarget(w,h,{depthBuffer:depth,type:half?T.HalfFloatType:T.UnsignedByteType});
 if(depth)r.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);return r}
const rt=target(K,N,true,true),child=target(K,N,true,true),shadow=target(offline?3584:1792),layers=[target(K,N,false,true),target(K,N,false,true)],screen=new T.OrthographicCamera(-1,1,1,-1,0,1),plane=new T.Mesh(new T.PlaneGeometry(2,2)),cam=new T.PerspectiveCamera(48,.8,.009,850),lightCam=new T.OrthographicCamera(-15,15,15,-15,.2,400);
const mirror=cam.clone(),glint=target(offline?688:320,offline?860:400,true,true),sub=target(offline?544:256,offline?680:320,true,true);
const farShadow=target(offline?3072:1536);
const shaderExtra={shadeFade:0,innerTiles:null,gatePixels:0,farShadowMap:farShadow.depthTexture,largeView:new T.Matrix4,reflectMap:null,below:null,seaZ:null,reflectMat:new T.Matrix4,clipSea:0,sea:0,farMist:0,brilliance:1,moon:0,phase:0,swatch:V(),matrixRef:new T.Matrix4,origins:new T.Vector2,resolution:new T.Vector2,reference:null,unfold:0,focus:0,macro:0};
// The regional lighting parameters are in linear space.

function noiseTexture(){
 let n=512,data=new Uint8Array(n*n*4),a=new Float32Array(n*n);
 for(let i=0;i<a.length;i++)a[i]=rnd();
 function value(x,y,n){let p=floor(x),q=floor(y),u=s(x-p),v=s(y-q),get=(p,q)=>a[(p%n)+(q%n)*512];return mix(mix(get(p,q),get(p+1,q),u),mix(get(p,q+1),get(p+1,q+1),u),v)}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let p=y*n+x,t=0;for(let i=4;i<=512;i*=2)t+=(value(x*i/n,y*i/n,i)-.5)*pow(4/i,.6);data[p*4]=255*a[p];data[p*4+1]=255*cl(.5+t*.56);data[p*4+2]=rnd(0,256);data[p*4+3]=255}
 let tex=new T.DataTexture(data,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex}
let noise=noiseTexture();
const u=a=>({value:a}),U={time:u(0),sun:u(V()),skyTop:u(C(0)),skyLow:u(C(0)),key:u(C(0)),amb:u(C(0)),fog:u(0),world:u(0),shadowView:u(new T.Matrix4()),sha:u(shadow.depthTexture),grain:u(noise),nextWorld:u(null),tiles:u(null),portal:u(0),little:u(0),aspect:u(.8),expVal:u(1),lens:u(.25),lightPos:u(V()),wat:u(C(0)),irradiance:u(null)};
for(let k in shaderExtra)U[k]=u(shaderExtra[k]);
const lib=`
uniform mat4 largeView;uniform sampler2D farShadowMap;uniform float gatePixels;
uniform float shadeFade,time,world,fog,portal,little,aspect,expVal,lens,sea,clipSea,farMist,brilliance,moon,phase,unfold,focus,macro;
uniform vec3 sun,skyTop,skyLow,key,amb,lightPos,wat,swatch;
uniform vec2 origins,resolution;
uniform mat4 shadowView,reflectMat,matrixRef;
uniform sampler2D grain,sha,nextWorld,tiles,innerTiles,irradiance,reflectMap,below,seaZ,reference;
float sat(float x){return clamp(x,0.,1.);}
float sq(float a){return a*a;}
float h(vec2 uv){return texture(grain,uv).g;}
float hash(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float fb(vec2 p){return h(p)*.58+h(p*2.73+vec2(.32,-.11))*.27+h(p*7.74)*.15;}
vec3 aerial(vec3 v){return mix(skyLow,skyLow*vec3(.49,.73,1.27),.34-.27*dot(v,sun));}
float vapour(vec2 s,float alt,float thickness){
 vec2 p=s*vec2(.00162,.0031)+vec2(.18,.797);
 vec2 tilt=p+vec2(.267,.11)*alt;
 float cells=.42*h(tilt)+.29*h(tilt*2.81)+.17*h(tilt*6.7)+.085*h(tilt*14.23)+.056*h(tilt*27.3)+.04*h(tilt*72.4);
 return smoothstep(.012,.54,alt)*smoothstep(.019,.473,1.-alt)*smoothstep(.489,.721,cells-.44*abs(alt-.536)+thickness);
}
vec3 sky(vec3 v){
 float e=max(0.,v.y),l=max(0.,dot(v,sun)),night=step(4.5,world);
 vec3 c=mix(aerial(v),skyTop,1.-exp(-7.4*e));
 vec2 p=v.xz/(e+.036)*vec2(.047,.113)+vec2(time*.00053,.2*world);
 float t=h(p)*.68+h(p*3.-.2)*.24+h(p*11.)*.14+h(p*31.)*.071;
 float clouds=smoothstep(.511,.74,t)*smoothstep(.006,.14,e);
 if(world==0.){
 c=mix(skyLow,skyTop,smoothstep(.006,.243,e));
 t=.46*h(p*1.38+.183)+.34*h(p*3.01-.13)+.16*h(p*13.4)+.07*h(p*42.7);
 clouds=smoothstep(.543,.736,t)*smoothstep(.019,.134,e); }
 float rim=smoothstep(.02,.08,t-h(p+.006))*.4+.61*pow(l,10.);
 vec3 cloud=mix(skyLow*(1.+rim)+key*.32,amb*.76+skyLow*.28,smoothstep(.57,.91,t));
 c=mix(c,cloud,clouds*(world==0.?.261:.81));
 if((world==0.||world==4.||world==2.)&&e>.018){
  float tr=1.;vec3 radiance=vec3(0.);
  float stepSize=1./${offline?'16.':'8.'};
  for(int j=0;j<${offline?16:8};j++){
   float z=(float(j)+.5)*stepSize;
   float a=.246+.141*z;
   vec2 xy=v.xz*a*231./(e+.018)+vec2(world*118.63+time*.271,39.);
   float rho=vapour(xy,z,world==0.?-.092:world==2.?.033:.021);
   if(rho>.003){
    float trSun=vapour(xy+sun.xz*47.,z+.061,.031)*.81+vapour(xy+sun.xz*132.,z+.196,.039)*.43;
    float irradiance=exp(-trSun*2.06);
    vec3 color=mix(amb*vec3(.52,.552,.574),skyLow*.83+key*(.19+.213*pow(l,7.)),irradiance);
    color+=key*(.17+.09*z)*pow(l,31.)*(1.-rho);
    float density=1.-exp(-rho*stepSize*9.7);
    radiance+=tr*density*color;
    tr*=1.-density;
   }
  }
  c=mix(c,c*tr+radiance,smoothstep(.021,.098,e)*(world==0.?.692:1.));
  clouds=max(clouds,1.-tr);
 }
 c+=key*(pow(l,5.)*(world==0.?.005:.033)+pow(l,49.)*.048+pow(l,420.)*.17+pow(l,1322.)*.24+pow(l,6271.)*.732+smoothstep(.999955,.999978,l)*16.)*(1.-.76*clouds);
 if(night>.5){vec2 a=v.xy*162.;float star=hash(floor(a));c+=vec3(1.,.88,.86)*smoothstep(.993,1.,star)*(1.-smoothstep(.04,.22,length(fract(a)-.5)))*smoothstep(.1,.46,e);}
 return c;
}
float farShade(vec3 p){
 vec3 q=(largeView*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(q.x-.5),abs(q.y-.5))>=.495||little>.5)return 1.;
 vec2 step2=.48/vec2(textureSize(farShadowMap,0));float z=q.z-(world==4.?.00031:.000097);
 return .25*(step(z,texture(farShadowMap,q.xy+step2).x)+step(z,texture(farShadowMap,q.xy-step2).x)+step(z,texture(farShadowMap,q.xy+vec2(step2.x,-step2.y)).x)+step(z,texture(farShadowMap,q.xy+vec2(-step2.x,step2.y)).x));
}
float shadowAt(vec3 p,float nl){
 vec3 q=(shadowView*vec4(p,1.)).xyz*.5+.5;
 float edge=max(abs(q.x-.5),abs(q.y-.5));
 if(edge>.50||little>.5||q.z<0.||q.z>1.)return mix(farShade(p),1.,shadeFade);
 float d=q.z-.000019-(world==4.?.000127:.000036)*(1.-nl),r=0.;
 vec2 inv=1./vec2(textureSize(sha,0));
 vec2 uv=q.xy/inv-.5,fr=fract(uv);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 vec2 o=vec2(i,j);vec2 w=min(vec2(1.),1.5-abs(o+.5-fr));
 r+=step(d,texture(sha,(floor(uv)+o+.5)*inv).r)*w.x*w.y;}
 return mix(edge<.438?r*.25:mix(r*.25,farShade(p),smoothstep(.438,.5,edge)),1.,shadeFade);
}
float crest(vec2 p){return .031*sin(p.x*1.36+p.y*1.95+time*1.55)+.019*sin(-p.x*2.56+p.y*2.71-time*1.8)+.011*cos(3.2*p.x+p.y*4.18+time*1.3);}
`;
const vert=`
attribute vec3 pigment;
attribute float tag;
varying vec3 pos,nrm,col,rest,local;
varying vec2 st;
varying float materialID;
uniform float time,world;
void main(){
 vec3 p=position;st=uv;vec3 n=normal;col=pigment;materialID=tag;
 #ifdef USE_INSTANCING
 vec3 sc=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
 p=(instanceMatrix*vec4(p,1.)).xyz;n=mat3(instanceMatrix)*(n/max(sc,vec3(.000000001)));col=instanceColor;
 #endif
 local=p;rest=pos=(modelMatrix*vec4(p,1.)).xyz;nrm=normalize(mat3(modelMatrix)*n);
 if(tag==4.||tag==8.||tag==21.||tag==34.)pos.x-=(tag==4.?.04:.062)*(world==0.&&tag==21.?1.:uv.y*uv.y)*(.6*sin(pos.z*1.63+pos.x*1.47+time*3.2)+.4*sin(pos.z*4.+pos.x*2.1+time*4.));
 if(tag==35.)pos.z+=.019*uv.y*sin(uv.y*5.+time*6.);
 if(world==0.&&tag==10.)pos.z+=smoothstep(.29,1.67,length(uv))*(.0081*sin(17.*uv.x+9.*uv.y+7.1*time)+.017*sin(6.*uv.y-4.*uv.x+3.93*time));
 if(tag==9.)pos.z+= .068*uv.y*sin(uv.y*7.+pos.x*2.+time*4.);
 if(tag==13.)pos.x+=(world==0.?.042*(1.-smoothstep(-.143,.081,local.y)):.004)*uv.y*uv.y*sin(uv.y*3.+pos.z*2.+time*3.2);
 #ifdef USE_INSTANCING
 if(tag==31.){float y=instanceMatrix[3].y,pct=fract(y/5.39-time*.849);float z=5.39*(1.-pct*pct)-.23;pos=instanceMatrix[3].xyz+(pos-instanceMatrix[3].xyz)*smoothstep(.0,.46,pct);pos.y+=z-y; }
 #endif
 if(tag==33.)pos.y=(world==0.?-13.4:-.52)+.023+.011*sin(time*3.+uv.x*41.+uv.y*4.);
 if(tag==7.||tag==33.)pos.y+=.031*sin(pos.x*1.36+pos.z*1.95+time*1.55)+.019*sin(-pos.x*2.56+pos.z*2.71-time*1.8)+.011*cos(3.2*pos.x+pos.z*4.18+time*1.3);
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`;
const frag=lib+`
varying vec3 pos,nrm,col,rest,local;
varying vec2 st;
varying float materialID;
vec3 seaLight(vec3 v,float dist,float sh){
 vec2 p=pos.xz,w=p*vec2(.033,.083),r=vec2(.0);
 float slope=0.;
 for(int i=0;i<5;i++){float k=float(i);
 vec2 uv=w+vec2(.012*cos(k),-.027)*(time*.56+k*.16);
 vec2 der=(vec2(h(uv),h(uv.yx+.27))-vec2(h(uv+.015),h(uv.yx+.287)))*vec2(.49,.66);
 r+=vec2(der.x+der.y,der.x-der.y*.46)*(.88-.117*k);
 w=mat2(1.64,1.27,-1.27,1.64)*w+vec2(.16,.48);}
 vec3 n=normalize(vec3(r.x+.049*sin(1.36*p.x+1.95*p.y+time*1.55),1.,r.y*1.26));
 vec3 ray=reflect(-v,n);
 float f=.0204+.9796*pow(1.-sat(dot(n,v)),5.);
 vec4 q=reflectMat*vec4(pos,1.);
 vec2 tc=q.xy/q.w*.5+.5;
 vec2 uv=gl_FragCoord.xy/resolution;
 vec3 reflected=texture(reflectMap,clamp(tc+n.xz*vec2(.096,.24),.001,.999)).rgb;
 vec2 rp=uv+refract(-v,n,.7502).xz*(world==3.?.009:.025);
 float depth=.009/(1.00001059-texture(seaZ,rp).r);
 float water=max(.0,depth-1./gl_FragCoord.w);
 if(water<=0.){rp=uv;water=max(.0,.009/(1.00001059-texture(seaZ,rp).r)-1./gl_FragCoord.w);}
 vec3 terrain=texture(below,rp).rgb;
 if(world==2.)terrain+=.083*vec3(.27,.84,.87)*(1.-sh);
 if(world==2.)sh=.527+.473*sh;vec3 pigment=wat*(.36+1.01*fb(pos.xz*.023)+.24*h(pos.xz*.2))*(.49+.51*sh);
 vec3 trans=exp(-water*vec3(.6,.22,.153));
 float caustic=abs(fb(p*.17+r*.069+time*.017)-fb(p.yx*.23-r*.057-time*.013));
 terrain*=.61+.48*sh+sh*.41*(1.-smoothstep(.0,.031,caustic));
 vec3 c=mix(mix(pigment,terrain,trans),reflected,min(.92,f*.82));
 float gleam=sat(dot(ray,sun));
 c+=key*(pow(gleam,4100.)*32.+pow(gleam,347.)*.142)*sh;
 float fg=fb(.52*p+time*.081)+.5*h(p*2.4+time*.211);float foam=(1.-smoothstep(.013,.741,water*2.37+.311*fg))*(.08+.72*smoothstep(.54,.87,fg));
 if(world==3.){
  float edge=h(p*.861+time*.023)*.61+.41*h(p*2.6-time*.126)+.16*h(p*11.);
  float distance=length(vec2((p.x+2.64)*.16,(p.y+11.)*.34));
  foam*=.023+.413*smoothstep(.491,.756,edge);
  foam+=.83*smoothstep(.431,.811,fg+edge*.29)*(1.-smoothstep(.21,1.32,distance+.491*(edge-.53)));
  c+=vec3(.013,.016,.012)*fb(p*1.28+time*.02);
 }
 if(world==2.||world==0.){
  float depthBand=water*(world==2.?1.:.13);
  float tide=sin(9.11*depthBand+.89*sin(3.62*p.y+1.28*p.x)+time*3.18+3.69*fg);
  foam+=.51*smoothstep(.49,1.,tide)*smoothstep(.55,.86,fg)*(1.-smoothstep(.11,1.4,depthBand));
  c+=vec3(.009,.039,.051)*(1.-sh)*(.38+fb(p*.094));
 }
 c+=foam*vec3(.7,.86,.91)*(.42+.51*sh);
 return c;
}
float ageGate(vec2 p){return .56*h(.93*p)+.31*h(12.3*p)+.23*h(.2*p);}
vec3 textile(vec2 xyz,vec3 base){
 vec2 p0=xyz;
 xyz+=vec2(h(xyz*2.34)-.5,h(xyz.yx*2.12)-.5)*.0055+vec2(h(xyz*24.)-.5,h(xyz.yx*24.)-.5)*.00076;
 float a=atan(xyz.y,xyz.x),r=length(xyz),thread=h(xyz*12.);
 if(world==0.){
 float z=abs(xyz.x)+abs(xyz.y)*.82;
 if(z>1.19)base=vec3(.31,.008,.005);
 if(z>1.26&&z<1.337||abs(z-1.12)<.012)base=vec3(.85,.44,.09);
 if(z>1.179)base=vec3(.0002,.125,.251);
 if(z>1.23&&z<1.289)base=vec3(.73,.43,.071);
 if(z>1.501&&z<1.577)base=vec3(.002,.037,.246);
 if(abs(xyz.x)<.004||abs(xyz.y)<.004)base*=.67;
 if(r>.97&&z<1.15&&abs(sin(34.*a+3.*r))>.8)base*=.534;
 float scallop=.71+.073*cos(a*8.);if(abs(r-scallop)<.006)base=vec3(.89,.49,.13);
 if(abs(r-scallop-.04)<.02&&sin(a*54.)>.1)base=vec3(.44,.063,.009);
 }else if(world==1.||world==3.){
 float t=abs(sin(14.*a));
 base*=.88+.1*t;
 if(t<.065)base*=.45;
 if(r>.83&&r<.87||abs(r-.74-.066*cos(28.*a))<.007)base=vec3(.85,.4,.086);
 if(r>.899)base*=vec3(.48,.32,.29);
 }else if(world==2.){
 if(abs(xyz.y+.3*xyz.x+.32)<.009||abs(xyz.x+.51)<.01)base*=.42;
 if(abs(xyz.y+.3*xyz.x+.42)<.038)base=vec3(.73,.47,.23);
 }else if(world==4.){
 vec2 x=xyz*vec2(1.,.89);
 float edge=max(abs(x.x),abs(x.y-.174)*.916);
 vec2 cap=abs(x+vec2(.0,.117));
 x=floor(x*199.)*.005;
 vec2 t=abs(fract(x*vec2(3.41,2.69)+vec2(.5))- .5);
 float d=t.x+t.y;
 vec3 dye=vec3(.281,.038,.019), bone=vec3(.67,.421,.219),amber=vec3(.41,.13,.037);
 float stepped=t.x+t.y+.043*sign(cos(t.y*52.));
 if(d<.471)base=dye;
 if(d<.412)base=bone;
 if(stepped<.352)base=col;
 if(d<.232)base=amber;
 if(d<.186&&min(t.x,t.y)>.036)base=dye;
 if(d<.106)base=col;
 if(max(t.x,t.y)>.43&&abs(d-.683)<.026)base=amber;
 if(d>.837)base=bone;
 if(t.x>.464&&t.y>.463)base=dye;
 if(edge>.578) {
 float l=abs(x.x)>.577?x.y:x.x;
 base=vec3(.017,.038,.097);
 float b=abs(fract(l*9.4)-.5)+abs(fract(edge*9.4)-.5);
 if(b<.469)base=amber;
 if(b<.241)base=col;
 if(edge>.7&&edge<.721||edge<.594)base=bone;
 if(edge>.754)base=edge>.799?col:dye;}
 if(r<.125)base=col;
 }else{base*=.72+.28*thread;if(abs(fract(xyz.y*4.)-.5)>.48)base*=.43;}
 float threadWidth=max(fwidth(xyz.x),fwidth(xyz.y));
 float weave=(sin(xyz.y*1610.)*.073+sin(xyz.x*1541.+.15*sin(xyz.y*1274.))*.097)*(1.-smoothstep(.0004,.0028,threadWidth));
 // The rosette is a woven inlay. Radial threads interrupt the warp and the rim has a braided selvedge.
 float a1=a+.037*sin(3.*a),wr=sin(21.*a+18.*r);
 if(world==0.&&r<.562){
  float scallop=.406+.066*cos(8.*a);
  float fluted=.208+.058*cos(8.*a);
  float cord=abs(sin(12.*a+8.*r));
  if(r>scallop&&r<scallop+.061)base=vec3(.001,.114,.201);
  if(abs(r-scallop)<.012||abs(r-scallop-.046)<.006)base=vec3(.851,.412,.062);
  if(r<scallop&&cord>.67&&r>fluted)base=vec3(.37,.012,.083);
  if(r<fluted&&r>.118+.021*cos(8.*a))base=mix(vec3(.028,.193,.139),vec3(.003,.084,.192),smoothstep(.42,.53,cord));
  if(abs(fluted-r)<.018||abs(r-.114-.021*cos(8.*a))<.011)base=vec3(.82,.371,.044);
  if(r<.113&&r>.062)base=cord>.68?vec3(.96,.419,.034):vec3(.21,.0031,.087);
  if(r<.064)base=vec3(.011,.111,.149);
  if(abs(r-.059)<.006)base=vec3(.84,.22,.032);
 }
 if(world==1.&&r<.612||world==3.&&r<.748){
  float rim=.239+.083*cos(a*14.);
  if(abs(r-rim)<.018||abs(r-rim*1.88)<.012||abs(r-.117)<.011)base=world==1.?vec3(.741,.441,.11):vec3(.021,.128,.158);
  if((r<rim&&wr>.27)||abs(r-.079)<.018)base=world==1.?vec3(.286,.039,.014):vec3(.37,.021,.003);
  if(world==3.&&r<rim*1.81&&r>rim&&wr<-.27)base=vec3(.163,.009,.063);
 }
 if(world==2.){
 float y=xyz.y+.27*xyz.x;
 if(abs(y-.166)<.062||abs(y+.179)<.027)base=vec3(.689,.319,.047);
 if(abs(y+.066)<.044||abs(y-.273)<.043)base=vec3(.006,.091,.174);
 if(abs(y-.494)<.11||abs(y+.53)<.098)base=vec3(.661,.562,.356);
 }
 if(world==5.&&r<.54){
 float rim=.236+.093*cos(9.*a);
 if(abs(r-rim)<.029||abs(r-.105)<.022)base=vec3(.334,.014,.011);
 if((r>rim+.051&&r<rim+.107)||(r<rim-.045&&wr>.01))base=vec3(.007,.071,.123);
 }
 if(world==3.){
  float d=length(xyz);float b=.5+.5*sin(67.*a+8.*d);
  float edge=.172+.005*b+.013*thread;
  base=mix(vec3(.001,.124,.085),vec3(.75,.197,.009),smoothstep(.106,.139,d)+.014*b);
  base=mix(base,vec3(.58,.016,.064),smoothstep(edge-.033,edge,d));
  base*=.73+.47*h(xyz*16.42)+.31*b;
  base*=(.63+.66*thread+.014*weave)*(.81+.38*h(xyz*39.));
 }
 vec2 yarn=p0*(world==4.?vec2(751.,626.):vec2(1521.,1691.));
 yarn+=vec2(.22*h(yarn.yx*.0081),.29*h(yarn.xy*.0076))+.087*sin(yarn.yx*.89);
 vec2 m=fract(yarn)-.5;vec2 q=floor(yarn);
 float top=mod(q.x+q.y,2.);
 float s=mix(m.x,m.y,top),k=mix(m.y,m.x,top);
 float edge=sqrt(max(.0,1.-3.96*s*s)),fuzz=hash(q);
 float twist=cos(s*30.+k*9.+hash(q+.4)*3.)*.096;
 float strength=(.306+edge*.79+twist+.34*(fuzz-.5))*(.98-.33*k*k+.31*s);
 strength=mix(1.,strength,1.-smoothstep(.28,1.03,max(fwidth(yarn.x),fwidth(yarn.y))));
 float fibre=.17*(texture(grain,p0*13.).b-.5)+.12*(texture(grain,p0*8.).r-.5);
 float fold=.83+.25*h(xyz*1.37)+.19*(h(xyz*5.)-.5);
 if(world==0.||world==2.)fold*=.84+.29*ageGate(p0);
 if(world==0.){
  float a=atan(p0.y,p0.x),g=length(p0);
  float along=19.1*a+2.61*sin(g*2.5)+.52*sin(g*8.3+a*3.);
  float seam=min(abs(sin(a*4.)),abs(sin(a*8.)));
  float stitch=(1.-smoothstep(.006,.021,seam*g))*smoothstep(.111,.212,g);
  float d=fb(p0*vec2(.631,1.281));
  float bleached=smoothstep(.591,.764,d+.19*(h(p0*11.)-.5)+.21*stitch);
  base=mix(base,base*vec3(1.12,.976,.91)+vec3(.117,.062,.039),bleached*.611);
  float pleat=sin(along)+.44*sin(2.37*along+.21*cos(g*2.17));
  fold*=(.814+.329*d)+.081*pleat*smoothstep(.08,.53,g)-.15*stitch+.21*stitch*smoothstep(.146,.764,sin(g*641.))+.17*(h(p0*8.11)-.5);
 }
 if(world==3.)strength=.92+.22*h(xyz*87.)+.183*(h(xyz*251.)-.5);
 return base*fold*(.78+.39*thread+.29*weave+fibre)*strength;
}
void main(){
 float id=floor(materialID+.5);vec3 v=cameraPosition-pos;float dist=length(v);v/=dist;vec3 n=normalize(nrm);if(dot(v,n)<0.)n=-n;
 if(id==33.){
   vec2 p=pos.xz*1.87;float a=fb(p*.61+time*.071)+.46*h(p*2.91-time*.17)+.213*h(p*13.39+time*.56);
   float wash=sin(st.y*3.14159)*(.67+.33*cos(st.x*6.283-.73))*(1.-smoothstep(.377,.996,st.x));
   float froth=h(p*.471+vec2(time*.043,0.));
   if(a+wash*.47+.127*cos(st.x*47.+st.y*6.-time*5.)+.34*froth<1.219||wash<.024)discard;
   gl_FragColor=vec4(mix(vec3(.083,.213,.219),vec3(.74,.881,.86),smoothstep(.612,1.164,a)*sqrt(wash))*expVal,1.);return;
 }
 if(id==20.){gl_FragColor=vec4(sky(-v)*expVal,1.);return;}
 if(clipSea==1.&&pos.y<sea-.03)discard;
 ${offline?'':`
 if(world==3.&&(id==4.||id==25.||id==12.||id==16.||id==31.||id==18.)){
  vec2 p=pos.xz+vec2(.417,.24)*pos.y;
  float d=fb(p*.44),grit=h(p*8.3);
  float sunlit=dot(n,sun);
  float shadow=shadowAt(pos+.01*n,max(sunlit,0.));
  float breaks=.19+.81*smoothstep(.293,.637,fb((pos.xz-pos.y*sun.xz/sun.y)*.17));
  vec3 c=col*(.53+.719*d+.31*grit)*(amb*(.364+.261*n.y)+key*shadow*breaks*(max(sunlit,0.)+(id==4.?.316:0.)*max(-sunlit,0.)));
  if(id==4.)c*=.68+.31*st.y+.19*grit;
  if(id==25.||id==16.)c*=vec3(.57,.65,.56)*(.41+.837*d);
  if(id==12.){
    vec2 fall=vec2(pos.x+.41*pos.z,pos.y*.107+time*.893);float ripple=h(fall*2.8)+.43*h(fall*8.41);
    if(ripple<.334+.281*sq(1.-st.y))discard;
    c=col*(.321+.752*ripple*ripple)*(.63+.41*shadow+.113*key);
  }
  if(id==31.||id==18.)c=col*(1.03+.71*shadow);
  float spray=.417*smoothstep(3.,11.,dist)*exp(-max(0.,pos.y)*.27-length(pos.xz+vec2(2.4,11.11))*.111);
  c=mix(c,vec3(.536,.761,.716),spray);
  c=mix(c,aerial(-v)*.532,1.-exp(-fog*max(0.,dist-1.81)));
  gl_FragColor=vec4(c*expVal,1.);return;
 }`}

 vec3 p=rest;vec2 uv=p.xz+p.y*vec2(.37,.95);vec3 base=col;float rough=.78;
 if(id==32.||id==5.||id==6.||id==13.||id==9.||id==10.||id==19.)uv=local.xz+local.y*vec2(.41,1.21);
 float worn=fb(uv*.087),age=h(uv*.86);
 vec3 grit=texture(grain,uv*.37).rgb-.5;
 vec3 fine=texture(grain,uv*2.38).rgb-.5;
 float patina=.21+.89*worn+.58*age+.23*grit.r+.28*fine.z;
 base*=mix(1.,patina,id==6.?.21:id==5.?.52:1.);
 vec3 bump=grit*.21+fine*.17;
 if(id==1.){
 vec2 tr=vec2(.11*uv.y+uv.x*.024,uv.y*.21+uv.x*1.28+.026*worn);
 float ring=h(tr)*.72+.19*h(tr*4.);
 float flake=smoothstep(.56,.63,fb(uv*.772)+.39*(age-.49)+.22*grit.r);
 base*=.38+.94*ring+.27*age; base=mix(base,base*vec3(.61,.739,.827),flake);rough=.69;bump+=vec3(0.,.17,-.17)*(ring-.44);}
 if(id==2.||id==16.||id==25.||id==22.){
 vec2 uv2=vec2(p.x+.42*p.z,p.y+.34*p.z+.051*p.x);
 float streak=h(uv2*vec2(.79,.067)),fault=h(uv2*vec2(.031,.194)),dust=fb(uv2*.023);
 float f=abs(fract(4.7*fault+1.32*age+.43*worn)-.5);
 base*=.29+.51*streak+.51*age+.41*worn;
 if(id==16.||id==25.){bump*=2.16;base*=.43+.63*fault+.44*streak-(1.-smoothstep(.001,.097,f))*.38;
 base=mix(base,base*vec3(.57,1.26,.55),smoothstep(.41,.56,dust)*smoothstep(.26,.95,n.y));}
 if(id==25.){rough=.37+.336*age;base*=vec3(.73,.739,.76);bump*=1.31;
 if(world==3.){float moss=smoothstep(.562,.726,.43*streak+.41*worn+.292*age);base=mix(base,vec3(.037,.112,.019)*(.14+age),moss);bump+=vec3(fine.x,-fine.y,fine.z)*.28*moss;}}
 if(id==22.){vec2 a=vec2(p.x+.41*p.z,p.y*2.9)*vec2(5.,2.5);a.x+=floor(a.y)*.5;
 base*=.532+.633*hash(floor(a))+.218*cos(a.x*6.28);bump.y+=.21*sin(a.x*6.28);base*=.671+.349*smoothstep(.0,.18,fract(a.y));}
 if(id==2.){
  base*=mix(.41,1.13,smoothstep(.23,.64,streak+.37*worn));bump*=1.38;
  vec2 block=vec2((p.x*n.z-p.z*n.x)*1.72,p.y*3.379);
  block.x+=floor(block.y)*.51;vec2 b=abs(fract(block)-.5);
  float mortar=smoothstep(.413,.497,max(b.x,b.y)+.079*(age-.5))*(1.-smoothstep(.13,.55,fwidth(block.y)));
  float scab=smoothstep(.529,.677,fb(uv*.144)+.272*(age-.5)+.17*grit.r);
  base=mix(base,base*vec3(.74,.658,.652)*(.62+.59*hash(floor(block)))+vec3(.114)*mortar,scab);
  bump+=scab*vec3(.14*mortar,.29*grit.y,.26*fine.r);
 }
 }
 if(id==27.){base*=.781+.4*age;bump*=.61;}
 if(id==29.){float vein=sin(131.*st.x+2.*sin(st.y*14.)+age*6.);base*=.823-.21*abs(st.x-.5)+.241*h(uv*13.2)+.067*vein;rough=.58;bump*=.23;bump.x+=.026*vein;}
 if(id==28.){rough=.22;base*=.87+.28*sin(287.*st.x+sin(21.*st.y)*3.)*sin(st.y*463.);bump*=.63;}
 if(id==3.)rough=.26;
 if(id==32.){
 vec2 pattern=st*vec2(11.,9.);vec2 a=floor(pattern),f=fract(pattern)-.5;float k=hash(a);
 f+=.27*vec2(hash(a+1.),hash(a+5.))-.135;
 float angle=atan(f.y,f.x)+k*12.,r=length(f);
 float p=.155+.094*cos(angle*5.)+.009*cos(angle*11.);
 if(k>.59&&r<p)base=mix(base,k>.819?vec3(.87,.49,.138):vec3(.731,.456,.297),.46+.34*cos(62.*r));
 if(k>.57&&abs(r-p)<.025||k>.59&&r<.058)base=mix(base,vec3(.69,.369,.132),.69);
 if(k>.37&&abs(r-.38)<.018&&cos(angle*11.)>.31)base=mix(base,vec3(.74,.56,.13),.39);
 }
 if(id==32.||id==5.||id==9.||id==19.){base*=.87+.25*h(uv*3.44);rough=.81;bump*=.44;
 float twill=sin((uv.y+uv.x*.45)*1261.)*sin(uv.x*1470.);base*=1.+.23*twill*(1.-smoothstep(.0004,.0018,fwidth(uv.x)));}
 if(id==6.){float speck=h(uv*64.3);rough=.421+.129*speck;bump*=.169;base*=.898+.093*h(uv*2.7)+.104*texture(grain,uv*1.369).r+.066*speck;base*=1.-.213*smoothstep(.788,.912,speck); }
 if(id==13.){rough=.647;bump*=.311;base*=.816+.28*age;}
 if(id==10.){
 base=textile(st,col);
 float rad=max(abs(st.x),abs(st.y));
 if(rad<=lens*4.5){vec2 k=floor(st/lens+.5),f=st/lens-k;
 if(max(abs(k.x),abs(k.y))<4.5){
 float edge=max(abs(f.x),abs(f.y));
 if(unfold>0.&&edge<.5*unfold){
 if(dot(k,k)<.25){gl_FragColor=vec4(texture(nextWorld,vec2(.5)+f*vec2(1.+.25*macro,1.)).rgb,0.);return;}
 if(max(abs(k.x),abs(k.y))<1.5&&gatePixels>${offline?'338.':'212.'}){
  float width=float(textureSize(innerTiles,0).x)/3.,lod=max(0.,log2(width/gatePixels));
  float lo=.5-.5*exp2(ceil(lod))/width;
  gl_FragColor=vec4(textureLod(innerTiles,(k+1.5+clamp(f,-lo,lo))/3.,lod).rgb,0.);return;
 }
 float side=float(textureSize(tiles,0).x)/9.;
 float level=max(0.,log2(side/max(1.,gatePixels))),a=floor(level),b=min(a+1.,log2(side));
 float lo=.5-.5*exp2(a)/side,hi=.5-.5*exp2(b)/side;
 vec3 A=textureLod(tiles,(k+4.5+clamp(f,-lo,lo))/9.,a).rgb;
 vec3 B=textureLod(tiles,(k+4.5+clamp(f,-hi,hi))/9.,b).rgb;
 gl_FragColor=vec4(mix(A,B,fract(level)),0.);return;}
 base=texelFetch(reference,ivec2(k)+ivec2(4),0).rgb;
 }}
 }
 if(id==15.){
 vec2 q=vec2(p.x,p.z);
 vec2 rippleDirection=normalize(vec2(.33+.127*h(q*.021),.91));
 float a=dot(q,rippleDirection)+.29*h(q*.128)+.497*fb(q*.035)+.093*sin(q.x*1.63+q.y*.447);
 a*=.861+.015*sin(q.x*.69+q.y*.6);
 a+=.054*h(q*.91)+.14*fb(q*.141)+.04*sin(q.x*2.91+q.y*2.52);float ripple=(sin(a*24.)+.33*sin(a*48.+.5))*(.07+.93*smoothstep(.34,.71,age));float mask=1.-smoothstep(.024,.19,fwidth(a));
 base*=.87+.29*fb(q*.064)+.018*ripple*mask;
 bump=bump*.39+vec3(.014,0.,.016)*ripple*mask*(.49+.68*age);}
 if(id==4.){
 float band=abs(st.x-.5),a=st.y-.63*band;
 float vein=(1.-smoothstep(.009,.029,band))+.5*pow(.5+.5*cos(114.*a),12.);
 float ribs=sin(st.y*165.-band*82.+h(uv*1.57)*6.);
 base*=.616+.33*vein+.49*st.y+.71*(worn-.5)+.18*ribs;
 if(age+.49*h(uv*2.72)>.94)base*=vec3(1.48,.881,.713);
 if(band>.334&&h(uv*2.36)>.673)discard;
 rough=.47;bump*=.81;}
 n=normalize(n+bump);
 vec3 b=normalize(sun+v);
 float nl=sat(dot(n,sun)),nv=max(.02,dot(n,v)),nh=sat(dot(n,b)),vh=sat(dot(v,b));
 float sh=shadowAt(pos+n*(id==15.?.028:.004),nl);
 if(world==3.&&id!=12.){
 vec2 skyXY=(pos.xz-pos.y*sun.xz/sun.y)*.117;
 float break0=.62*h(skyXY)+.29*h(skyXY*2.71)+.16*h(skyXY*6.13);
 sh*=.26+.74*smoothstep(.39,.61,break0);
 }
 float a=rough*rough,a2=a*a,k=(rough+1.)*(rough+1.)*.125;
 float div=nh*nh*(a2-1.)+1.;
 float spec=a2/(3.14159*div*div*4.*mix(nv,1.,k)*mix(nl,1.,k));
 vec3 f0=id==3.?mix(base,vec3(.05),.37):vec3(.033);
 vec3 fres=f0+(1.-f0)*pow(1.-vh,5.);
 float leaf=(id==4.||id==8.||id==21.)?1.:0.;
 float hemi=n.y*.5+.5;
 vec3 indirect=mix(amb*vec3(.224,.144,.119),amb,pow(hemi,1.398));
 vec3 bounce=texture(irradiance,vec2(atan(n.z,n.x)/6.283185+.5,n.y*.5+.5)).rgb;
 indirect=mix(indirect,bounce,.212);
 if(id==6.)indirect+=vec3(.043,.048,.053)*(.33+.67*hemi);
 vec3 c=base*(indirect+key*sh*(nl+.399*leaf*max(0.,-dot(n,sun))))+key*sh*nl*spec*fres;
 if(id==29.)c+=base*key*(.098+.18*sat(-dot(n,sun)))+base*(.31*pow(1.-nv,1.2));
 if(id==10.){
 c+=base*(.161+.261*age+key*(.131+.19*sat(-dot(n,sun))));
 if(world==5.){
  float flame=exp(-2.121*length((st-vec2(.047*sin(time*1.41),-.661))*vec2(1.4,.84)));
  c=base*(.374+.29*age+5.31*flame*(.873+.077*sin(time*3.17)+.102*sin(time*5.123)));
  c*=.83+.237*h(11.*st)+.27*h(vec2(st.x*2.1,st.y*49.11));
 }
 if(max(abs(st.x),abs(st.y))<lens*4.5)c=base*brilliance;
 }
 if(id==6.){float wrap=clamp(dot(n,sun)+.37,0.,1.)-nl; c+=base*key*vec3(.37,.192,.132)*wrap*(.51+.49*sh);
 c+=base*vec3(1.,.683,.517)*key*(.019+.063*pow(1.-nv,2.))*mix(.3,1.,sh);
 c+=base*amb*.169*vec3(1.,.65,.524)*(1.-sh);c+=base*vec3(.161,.141,.112)*pow(1.-nv,2.4); }
 if(id==32.||id==5.||id==8.||id==13.||id==9.||id==21.||id==19.)
 c+=(id==8.?.35:1.)*key*vec3(1.,.66,.36)*pow(1.-nv,id==13.?2.:3.)*sh*(.013+.054*max(dot(-v,sun),0.));
 if(id==8.){c+=base*amb*(.079+.191*st.y);c*=.68+.16*age+.14*fb(pos.xz*.271);}
 if(id==13.&&world==0.)c+=key*vec3(.91,.47,.129)*(.028+.119*pow(1.-nv,2.))*(.01+.99*sh)*pow(max(.0,dot(sun,-v)),3.);
 if(id==13.){float silk=pow(1.-abs(dot(normalize(vec3(n.z,.19,-n.x)),b)),9.);c+=base*key*(.027+.19*sh*pow(nh,13.))+silk*sh*key*.022+amb*(.009+.037*pow(1.-nv,3.));}
 if(id==3.)c+=.51*sky(reflect(-v,n))*f0;
 if(id==28.)c=c*.759+sky(reflect(-v,n))*(.061+.26*pow(1.-nv,3.));
 if(id==14.)c=c*.71+sky(reflect(-v,n))*(.046+.53*pow(1.-nv,3.))*(.75+.51*age);
 if(id==7.)c=seaLight(v,dist,sh);
 if(id==11.||id==26.){c=base*(.27+.071*sin(time*3.+pos.x*7.)+(id==26.?8.4:4.193)*pow(nv,1.92))+c*.129;
 if(id==11.)c*=.448+.692*h(uv*3.8)+.187*sin(2.1*pos.y+6.*pos.x)+.083*h(uv*13.11);}
 if(id==11.&&world==1.){
  float round=pow(max(0.,1.-sq((st.y-.41)*2.)),1.57);
  c*=.41+.36*age+.194*h(pos.xz*.49)+.396*round;
  c*=.972+.039*cos(st.x*50.27);
 }
 if(id==11.&&world==5.){
 float baseHot=exp(-sq((st.y-.161)*1.93));
 c*=vec3(.681,.583,.478)+baseHot*vec3(.572,.554,.449);
 c*=.952+.048*cos(st.x*62.83);
 }
 if(id==12.){
 vec2 a=vec2(rest.x+.42*rest.z,.33*rest.y+time*2.83);float fall=fb(a*.76)*.64+.49*h(a*vec2(4.67,.8))+.21*h(a*11.);
 float spray=fb(a*vec2(2.57,1.12)+.13*sin(6.*a.y));
 if(spray<.349+.177*pow(1.-st.y,2.))discard;
 c=base*((.054+1.44*fall*fall)*(.4+.9*h(a*vec2(2.76,.019))))*(.54+.69*sh+.31*key)*(.55+spray);}
 if(id==12.&&st.y<.76&&fb(vec2(st.x*1.48,st.y*.074+time*.13))<.361*(1.-st.y))discard;
 if(id==31.)c=base*(1.03+.81*sh);
 if(id==18.)c=base*(.69+.46*h(uv*.47+time*.29))*(.46+.54*sh);
 if(world==5.||world==1.){
 vec3 L=lightPos-pos;float r2=dot(L,L);c+=base*vec3(.549,.275,.103)*(.041+max(0.,dot(normalize(L),n)))/(r2+.189);
 float deck=step(4.5,world);
 vec3 dir=vec3(-.42,1.38,.71)-pos;
 if(world==5.)dir=vec3(.54,1.87,-3.78)-pos;
 vec3 lamps=vec3(.743,.408,.201)*(deck+.428);
 c+=lamps*(base*(.123+sat(dot(normalize(dir),n)))+.043*pow(sat(dot(n,normalize(normalize(dir)+v))),23.))/(.189+dot(dir,dir));
 if(id==25.&&world==1.||id==25.&&world==5.){
  vec3 vv=reflect(-v,normalize(n+vec3(grit.x*.061,0.,fine.b*.051)));
  float wet=smoothstep(.318,.692,.4*worn+.5*age+.211*fb(uv*.259));
  if(vv.y>.01){
   vec2 r=pos.xz+vv.xz*(world==5.?1.27:3.46)/vv.y;
   vec2 lampXZ=world==5.?vec2(clamp(round(r.x/1.712),-2.,2.)*1.712,-4.367):vec2(clamp(round(r.x/.704),-4.,4.)*.704,3.8-2.46*round((3.8-r.y)/2.46));
   float near=length((r-lampXZ)*vec2(1.,.61));
   c+=wet*vec3(.321,.091,.027)*(.13+.87*pow(1.-nv,2.))*(.31*exp(-near*2.3)+1.17*exp(-near*6.8));
  }
 }
 if(world==1.){
  float side=pos.x<0.?-1.:1.;
  vec3 nearest=vec3(side*2.343,2.56,.61-4.44*round((.61-pos.z)/4.44))-pos;
  nearest.z-=clamp(round(nearest.z/.68),-2.,2.)*.68;
  float fall=1./(.36+dot(nearest,nearest));
  vec3 glow=vec3(.821,.169,.054)*(.63+.42*h(pos.xz*.3));
  c+=glow*(base*(.18+sat(dot(n,normalize(nearest))))+.18*pow(sat(dot(n,normalize(v+normalize(nearest)))),38.))*fall;
 }
 if(world==5.){
 vec3 s=vec3(clamp(round(pos.x/1.712),-2.,2.)*1.712,1.27,-4.367)-pos;
 c+=lamps*(base*(.164+sat(dot(normalize(s),n)))+.051*pow(sat(dot(n,normalize(normalize(s)+v))),17.))/(.223+dot(s,s));
 }
 }
 float haze=1.-exp(-fog*max(0.,dist-1.9)*(.68+.5*exp(-max(0.,pos.y)*.124)));
 vec3 air=aerial(-v)*(.54+.46*pow(max(0.,dot(-v,sun)),3.));
 if(world==0.&&id==16.&&dist<78.){
 float weed=smoothstep(.38,.78,n.y)*smoothstep(.34,.74,.66*h(p.xz*.61)+.34*h(p.xz*2.33)) *smoothstep(.34,2.64,p.y-sea);
 c=mix(c,c*vec3(1.03,1.53,.692),weed);
 float mark=smoothstep(.17,1.44,p.y-sea+.13*h(p.xz*2.5));
 c*=.63+.37*mark;
 c+=vec3(.12,.121,.113)*(.67+.59*age)*(1.-mark)*sh*pow(1.-nv,3.);
 }
 if(world==0.&&id!=7.&&dist>65.){
  haze+=.109*smoothstep(74.,237.,dist);
  air=mix(air,vec3(.264,.247,.279)*(.821+pow(max(0.,dot(-v,sun)),3.)*.416),.31*smoothstep(76.,218.,dist));
  float g=fb(pos.xz*.012+pos.y*.018);
  c*=.42+1.18*g;
  haze*=.96+.31*(g-.5)-.11*smoothstep(.1,24.,pos.y);
 }
 if(world==5.){
  haze+=.052*smoothstep(4.,31.,dist)*(.57+.69*fb(pos.xz*.092+time*.003));
  if(dist>6.&&id!=11.&&id!=26.){
   float glow=smoothstep(.27,.76,fb(vec2(pos.x+.67*pos.z,pos.y*.87)*.127));
   float port=exp(-.87*abs(pos.y-1.7-.91*sin(pos.z*.37+pos.x*.43)));
   c+=vec3(1.13,.321,.072)*(.12+.74*glow)*(.064+.76*port)*base*(.61-.29*n.y);
   c+=vec3(.064,.02,.012)*glow*(.13+.91*port)*smoothstep(6.,16.,dist);
   c+=base*vec3(.064,.091,.167)*(.83+.86*n.y);
   if(id==2.||id==1.||id==22.){
    float wallBase=1.-smoothstep(.1,.65,abs(n.y));
    float opening=pow(max(0.,sin(pos.y*2.14+.517*floor(pos.z*.143))),2.);
    float warmth=exp(-2.04*abs(sin(pos.x*1.517+.73*pos.z)));
    c+=base*vec3(2.036,.664,.184)*wallBase*opening*warmth*smoothstep(.31,.69,glow);
    c+=vec3(.043,.013,.004)*warmth*opening*glow*wallBase;
   }
  }
 }
 if(world==3.){
  vec2 spray=vec2(pos.x*.149-.049*time,pos.y*.201-time*.027)+.041*pos.z;
  float billow=.63*fb(spray)+.31*h(spray*2.71)+.18*h(spray*13.2);
  float distanceToPool=length((pos.xz+vec2(2.48,11.37))*vec2(.16,.194));
  float mist=.544*exp(-distanceToPool*.729)*smoothstep(3.,9.,dist)*exp(-max(0.,pos.y)*.229)*(.26+billow);
  c=mix(c,vec3(.473,.607,.574)+amb*.21,clamp(mist,0.,.739));
 }
 if(world==4.){
  float dust=fb(vec2(pos.x*.0134-.0131*time,pos.y*.41+.039*pos.z)+.031*h(pos.xy*.471));
  float w=.31*smoothstep(4.,31.,dist)*exp(-max(0.,pos.y-1.)*.174)*smoothstep(.326,.792,dust);
  c=mix(c,skyLow*(.81+.19*sh),w);
 }
 if((world==0.||world==3.||world==4.||world==1.)&&little<.5&&dist>2.4){
 float vis=0.,seed=hash(gl_FragCoord.xy);
 for(int j=0;j<${offline?10:4};j++){
 vec3 P=cameraPosition-v*min(42.,dist)*(float(j)+seed)*${offline?'.1':'.25'};
 vec3 uv=(largeView*vec4(P,1.)).xyz*.5+.5;
 vis+=step(uv.z-.00019,texture(farShadowMap,uv.xy).r);
 }
 vis*=${offline?'1.':'2.5'};
 float glow=pow(max(0.,dot(-v,sun)),4.);
 vec3 scatter=(world==3.?vec3(.79,.91,.79):skyLow);
 air*=.49+vis*.057;
 c+=scatter*(.13+glow*.61)*(.1*vis)*(.05+.95*smoothstep(2.,27.,dist))*(world==3.?.29:.091);
 }
 c=mix(c,air,sat(haze));
 if(id==10.&&max(abs(st.x),abs(st.y))<lens*4.5)c=base*brilliance;
 gl_FragColor=vec4(max(c*expVal,vec3(0.)),id==10.&&max(abs(st.x),abs(st.y))<lens*4.5?2.:1.);
}`;

const make=(v,f,us=U)=>new T.ShaderMaterial({uniforms:us,vertexShader:v,fragmentShader:f,side:T.DoubleSide});
const mat=make(vert,frag),depth=make(vert,'void main(){gl_FragColor=vec4(1.);}');
const quad='varying vec2 tx;void main(){tx=uv;gl_Position=vec4(position.xy,0.,1.);}';
// Preserve scene radiance for a lens scatter pyramid. Designated film exposures are resolved before a nested exposure is inserted.
const scatter=target(Math.ceil(K/2),Math.ceil(N/2),false,true);
scatter.texture.generateMipmaps=true;
scatter.texture.minFilter=T.LinearMipmapLinearFilter;
const bright=make(quad,`varying vec2 tx;uniform sampler2D img;
 void main(){
  vec4 c=texture(img,tx);vec3 a=max(c.rgb-.394,0.);
  gl_FragColor=vec4(a*smoothstep(.33,1.55,max(c.g,max(c.r,c.b))),1.);
 }`,{img:u(rt.texture)});
const fx=make(quad,`
 varying vec2 tx;uniform sampler2D img,zbuf,shine;uniform float sceneId,nearPlane,scaleY;uniform vec2 size;uniform float grainT;
 vec3 sampleShine(float level){
   vec2 d=vec2(.69,.369)*exp2(level)*2./size;
   vec2 e=vec2(-.369,.69)*exp2(level)*2./size;
   return .25*(textureLod(shine,tx+d,level).rgb+textureLod(shine,tx-d,level).rgb+textureLod(shine,tx+e,level).rgb+textureLod(shine,tx-e,level).rgb);
 }
 float z(vec2 p){return nearPlane/(1.+nearPlane/850.-texture(zbuf,p).r);}
 vec3 aces(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
 void main(){
 vec4 rgba=texture(img,tx);if(rgba.a<.5){gl_FragColor=vec4(rgba.rgb,1.);return;}
 vec3 c=rgba.rgb;float d=z(tx);
 float obscurance=0.;vec3 bloom=vec3(0.);
 float rot=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28318;
 vec2 dd=1./size;
 float focal=size.y*scaleY;
 vec3 ray=vec3((tx-.5)*size/focal,-1.);
 vec3 P=ray*d;
 float dl=z(tx-vec2(dd.x,0.)),dr=z(tx+vec2(dd.x,0.)),du=z(tx+vec2(0.,dd.y)),db=z(tx-vec2(0.,dd.y));
 vec3 U=abs(dl-d)<abs(dr-d)?P-(ray-vec3(1./focal,0.,0.))*dl:(ray+vec3(1./focal,0.,0.))*dr-P;
 vec3 V=abs(db-d)<abs(du-d)?P-(ray-vec3(0.,1./focal,0.))*db:(ray+vec3(0.,1./focal,0.))*du-P;
 vec3 n=normalize(cross(U,V));
 float rad=clamp(focal*.198/(d+.09),6.,98.);
 if(d<96.){
 for(int i=0;i<${offline?23:9};i++){
  float fi=(float(i)+.57)/${offline?'23.':'9.'},a=float(i)*2.39996+rot;
  vec2 off=round(vec2(cos(a),sin(a))*(1.62+rad*fi*fi));
  float depth=z(tx+off*dd);
  vec3 delta=(ray+vec3(off/focal,0.))*depth-P;
  float l=length(delta);
  obscurance+=max(0.,dot(delta,n)/max(l,.00001)-.097)*(1.-smoothstep(.032,.151+.021*d,l));
 }
 c*=exp(-2.68*obscurance/${offline?'23.':'9.'}*(.72*(1.-smoothstep(4.,14.,d))+.28*(1.-smoothstep(11.,56.,d))));
 }
 float s=log2(size.y/1350.);
 bloom=.28*sampleShine(1.19+s)+.31*sampleShine(2.61+s)+.26*sampleShine(4.01+s)+.15*sampleShine(5.52+s);
 float level=sceneId==5.?.167:sceneId==1.?.112:.042;
 if(rgba.a<1.5)c+=bloom*level;
 else c=rgba.rgb;
 c=aces(c);
 gl_FragColor=vec4(c,1.);
 }`,{img:u(rt.texture),zbuf:u(rt.depthTexture),size:u(new T.Vector2(K,N)),grainT:u(0),shine:u(scatter.texture),sceneId:u(0),nearPlane:u(.009),scaleY:u(.952)});

const output=make(quad,`
 varying vec2 tx;uniform sampler2D a,b;uniform vec2 px;uniform float offset;
 vec3 tap(vec2 q){return (texture(a,q).rgb+texture(b,q).rgb)*.5;}
 void main(){
 vec2 p=px*.25;vec3 c=(tap(tx+p)+tap(tx-p)+tap(tx+vec2(p.x,-p.y))+tap(tx+vec2(-p.x,p.y)))*.25;
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+offset,vec2(.06711056,.00583715))))-.5;
 c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
 gl_FragColor=vec4(c+.009*grain,1.);
 }`,{a:u(layers[0].texture),b:u(layers[1].texture),px:u(new T.Vector2(1/W,1/H)),offset:u(0)});
function show(m,to){renderer.setRenderTarget(to);plane.material=m;renderer.render(plane,screen)}


// Geometry workshop. All dimensions are metres.
const worlds=[],stats=[],geom=new Map(),pool=new Map(),M=new T.Matrix4(),Q=new T.Quaternion(),A=new T.Euler(),up=V(0,1,0);
let root,sc,ix,acts,batches,stat,rich=true;
function geo(type){
 if(geom.has(type))return geom.get(type);
 let g=type==='b'?new T.BoxGeometry():type==='e'?new T.SphereGeometry(1,16,11):type==='l'?new T.SphereGeometry(1,7,5):type==='i'?new T.IcosahedronGeometry(1,1):type==='d'?new T.CylinderGeometry(1,1,1,12):type==='r'?new T.CylinderGeometry(.02,1,1,16):type==='t'?new T.CylinderGeometry(.77,1,1,9):type==='w'?new T.CylinderGeometry(1,1,1,5):type==='h'?new T.SphereGeometry(1,24,17,0,TAU,0,PI/2):new T.TorusGeometry(1,.035,6,28);
 geom.set(type,g);return g
}
function place(type,x,y,z,sx,sy,sz,c,id=0,rx=0,ry=0,rz=0){
 let k=type+':'+id;if(!batches.has(root))batches.set(root,new Map);
 let group=batches.get(root);
 if(!group.has(k))group.set(k,{type,id,ms:[],cs:[]});let o=group.get(k);
 if(rx?.isQuaternion)Q.copy(rx);else Q.setFromEuler(A.set(rx,ry,rz,'YXZ'));
 M.compose(V(x,y,z),Q,V(sx,sy,sz));o.ms.push(...M.elements);let color=C(c);o.cs.push(color.r,color.g,color.b)
}
function attr(g,id,c){
 let n=g.attributes.position.count;
 g.setAttribute('tag',new T.Float32BufferAttribute(new Float32Array(n).fill(id),1));
 let p=new Float32Array(n*3);if(c){let a=C(c);for(let i=0;i<n;i++)a.toArray(p,3*i)}
 g.setAttribute('pigment',new T.BufferAttribute(p,3));return g
}
function flush(){
 // Fuse parts with a static object transform into common draw lists.
 sc.updateMatrixWorld(true);
 const fixed=batches.get(sc)||new Map;
 for(let [r,parts] of batches)if(r!==sc&&r.userData.fixed){
   for(let [k,o] of parts){if(!fixed.has(k))fixed.set(k,{type:o.type,id:o.id,cs:[],ms:[]});let dest=fixed.get(k);
    for(let j=0;j<o.ms.length;j+=16){M.fromArray(o.ms,j).premultiply(r.matrixWorld);dest.ms.push(...M.elements)}
    dest.cs.push(...o.cs)
   }
   batches.delete(r)
 }
 batches.set(sc,fixed);
 for(let [r,parts] of batches)for(let [k,o] of parts){
 if(!pool.has(k))pool.set(k,attr(geo(o.type).clone(),o.id));
 let mesh=new T.InstancedMesh(pool.get(k),mat,o.cs.length/3);mesh.instanceMatrix.array.set(o.ms);
 mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(o.cs),3);r.add(mesh)
 }
 batches.clear()
}
function at(x,y,z,ry,fn,scale=1){const old=root,g=new T.Group;old.add(g);g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(scale);root=g;fn(g);root=old;return g}
function mesh(g,c,id=0){let o=new T.Mesh(attr(g,id,c),mat);root.add(o);return o}
function grid(w,h,fn,c,id=0){
 let g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position,t=g.attributes.uv;
 for(let i=0;i<p.count;i++){let u=t.getX(i),v=t.getY(i),a=fn(u,v,i);p.setXYZ(i,...a);if(a.length>3)t.setXY(i,a[3],a[4]);}
 g.computeVertexNormals();return mesh(g,c,id)
}
function box(x,y,z,a,b,d,c,tag=0,rx=0,ry=0,rz=0){place('b',x,y,z,a,b,d,c,tag,rx,ry,rz)}
function egg(x,y,z,a,b,d,c,tag=0,rx=0,ry=0,rz=0){place('e',x,y,z,a,b,d,c,tag,rx,ry,rz)}
function ball(x,y,z,a,b,d,c,tag=0,rx=0,ry=0,rz=0){place('l',x,y,z,a,b,d,c,tag,rx,ry,rz)}
function rod(a,b,r,c,id=1,type='w'){let v=V(...a),e=V(...b),l=v.distanceTo(e);let q=new T.Quaternion().setFromUnitVectors(up,e.clone().sub(v).normalize());v.lerp(e,.5);place(type,v.x,v.y,v.z,r,l,r,c,id,q)}
function rope(a,b,sag,r,c,id=1,n=14){let p=a;for(let i=1;i<=n;i++){let t=i/n,q=a.map((x,j)=>mix(x,b[j],t)-(j==1?sag*sin(t*PI):0));rod(p,q,r,c,id);p=q}}
function lathe(x,y,z,rows,c,id=5,depth=.84,pleat=.02,seg=28){
 let g=grid(seg,rows.length-1,(u,v)=>{let [h,r,x1=0,z1=0]=rows[Math.round(v*(rows.length-1))],a=u*TAU,l=r*(1+pleat*sin(a*9+v)*sin(a*3.5+1));return [x+x1+l*cos(a),y+h,z+z1+l*sin(a)*depth]},c,id);return g
}
const gold=0xf6ac38,wood=0x663d26,dark=0x392028,linen=0xffe6b1,red=0xd62722,teal=0x067d88,blue=0x174565,leaf=0x467b2b,cream=0xfff0cb;
// Sculpted sweeps and ribbons. Parallel transport keeps folds continuous across a bend.
const hypot=Math.hypot, rgb=(a,b,t)=>C(a).lerp(C(b),t);
function patch(g,fn){let a=g.geometry.attributes;for(let i=0;i<a.position.count;i++)fn(a,i,a.uv.getX(i),a.uv.getY(i));g.geometry.computeVertexNormals();return g}
function sweep(points,radii,c,id=1,rad=10,steps=points.length*2,shape=null,axis=null){
 const path=new T.CatmullRomCurve3(points.map(p=>V(...p))),tans=[],rings=[],pnts=[],rs=[];
 let axis0=axis?V(...axis):null;
 for(let i=0;i<=steps;i++){
  let t=i/steps,p=path.getPoint(t),v=path.getTangent(t);
  let a=axis0||V(1,0,0);
  if(abs(a.dot(v))>.99)a=V(0,0,1);
  let b=v.clone().cross(a).normalize();axis0=b.clone().cross(v).normalize();
  let s=t*(radii.length-1),k=floor(s);rs.push(mix(radii[k],radii[min(k+1,radii.length-1)],s-k));rings.push([axis0,b]);pnts.push(p);tans.push(v);
 }
 return grid(rad,steps,(u,t)=>{
  let j=Math.round(t*steps),a=u*TAU,r=rs[j],p=pnts[j].clone(),[x,y]=rings[j],k=shape?shape(a,t,r):[r,r];
  p.addScaledVector(x,cos(a)*k[0]).addScaledVector(y,sin(a)*k[1]);if(k[2])p.addScaledVector(tans[j],k[2]);return p.toArray();
 },c,id);
}
function strand(path,r,c,id=1,n=6,j=path.length*3){return sweep(path,[r,r,r*.71,r*.09],c,id,n,j)}
function bend(points,r,c,id=1,sides=7){return sweep(points,[r,r],c,id,sides,points.length*3)}
function surf(type,w,h,fn){
 const g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position,t=g.attributes.uv;
 for(let i=0;i<p.count;i++){let u=t.getX(i),v=t.getY(i),a=fn(u,v,i);p.setXYZ(i,...a);if(a.length>3)t.setXY(i,a[3],a[4]);}
 g.computeVertexNormals();geom.set(type,g);return type;
}
// Merge immutable geometry in the coordinates of its animation root, preserving per-vertex surface attributes.
function compact(parent){
 let pieces=[],count=0,length=0;
 for(let a of parent.children.slice()){
 if(a.isGroup){compact(a);continue}
 if(a.isInstancedMesh||!a.isMesh||a.userData.live||a.material!==mat||a.geometry.attributes.tag.getX(0)===20||a.geometry.attributes.tag.getX(0)===7)continue;
 pieces.push(a);count+=a.geometry.attributes.position.count;length+=a.geometry.index?.count||a.geometry.attributes.position.count;
 }
 if(pieces.length<2)return;
 let g=new T.BufferGeometry,idx=new Uint32Array(length),k=0,l=0;
 for(let name of ['position','normal','uv','pigment','tag']){let n=pieces[0].geometry.attributes[name].itemSize;g.setAttribute(name,new T.BufferAttribute(new Float32Array(n*count),n))}
 for(let a of pieces){
 a.updateMatrix();let b=a.geometry;b.applyMatrix4(a.matrix);
 for(let name in g.attributes){let z=g.attributes[name];z.array.set(b.attributes[name].array,k*z.itemSize)}
 for(let j=0;j<(b.index?.count||b.attributes.position.count);j++)idx[l++]=k+(b.index?b.index.getX(j):j);
 parent.remove(a);k+=b.attributes.position.count;b.dispose();
 }
 g.setIndex(new T.BufferAttribute(idx,1));parent.add(new T.Mesh(g,mat));
}
function fixed(x,y,z,ry,fn,scale=1){return at(x,y,z,ry,g=>{g.userData.fixed=root.parent===sc;fn(g)},scale)}
function inRoot(g,fn){const old=root;root=g;fn();root=old}
function run(s0,fn){let old=seed;seed=s0>>>0;fn();seed=old}
function blacken(g,f){
 let a=g.geometry.attributes;for(let i=0;i<a.position.count;i++){
 let k=f(a.uv.getX(i),a.uv.getY(i),i);
 a.pigment.setXYZ(i,a.pigment.getX(i)*k,a.pigment.getY(i)*k,a.pigment.getZ(i)*k)
 }return g}
function fbn(x,y,z=0){
 let a=0,amp=.54;
 for(let i=0;i<6;i++){
  a+=amp*(sin(x*.86+y+z)*.39+sin(x*1.31-y*.7-z)*.32+sin(x*.81+y*1.43+z)*.29);
  let t=x*1.49-y*1.61+1.74;x=y*1.56+x*1.45+.413;y=t;z*=1.75;amp*=.536;
 }return a
}

// These six positions are the stitched centres of a kite, parasol, lateen, travelling shade, indigo saddle blanket and sky lantern.
const P=[[1.19,3.04,-7.4],[.83,1.71,-5.43],[.91,2.43,-3.4],[.91,1.42,-3.72],[.7,1.52,-3.22],[.62,2.29,-3.71]];
const durations=[0,6,12.8,19.6,26.4,33.2,40];
const palette=[
 [0x0751a4,0xffbd7c,0xffc472,0xc9dcf3,0x015474,.00171,.723,.306,.093,-.97,5.31,.779,-13.4],
 [0x324a73,0xf4ad93,0xffb05b,0xc5d6ed,0x1d493e,.026,.82,-.36,.98,-.35,4.48,.68,-10],
 [0x0068ad,0xc7eef5,0xfff3cf,0xa9d9fa,0x007b8c,.007,.69,-.61,.94,-.37,3.46,.49,-.52],
 [0x2d6942,0xb9e3df,0xffebb8,0x9fdac9,0x02554a,.012,.81,-.48,1.24,.238,3.59,.933,-.208],
 [0x467daf,0xffd597,0xffb361,0xa1bbfc,0x5d7851,.006,.74,-.71,.31,-.62,5.19,.74,-4],
 [0x171e4d,0x563e91,0x626fc5,0x947ef3,0x281c57,.016,.946,-.68,.71,-.64,.68,.36,-10]];
const fovs=[50,51,61,60,55,54],moves=[
[[0,-.12,1.53,2.69, .03,1.21,-1.44],[.53,.03,1.62,2.15, .14,1.42,-1.95],[1.23,.42,1.95,1.25, .42,1.98,-2.8],[1.96,.73,2.41,.24, .96,2.71,-5.67],[2.65,1.111,2.968,-2.16, 1.19,3.04,-7.4]],
[[0,-1.04,1.47,3.84, -.18,1.59,-1.08],[1.24,-.23,1.31,2.65, -.49,1.41,-.17],[2.36,.254,1.36,1.43, -.31,1.32,-.86],[3.46,.31,1.64,-.69, .47,1.67,-3.71],[4.12,.82,1.73,-2.28, .83,1.71,-5.43]],
[[0,-5.96,19.21,10.86, 2.36,1.46,-4.64],[.76,-3.91,9.43,6.94, .76,.8,-1.87],[1.65,-1.75,3.54,3.91, .31,1.06,-.79],[2.68,-.21,1.68,2.02, -.38,1.29,-.69],[3.53,.51,1.5,.52, .43,1.72,-2.41],[4.16,.87,2.38,-.93, .91,2.43,-3.4]],
[[0,2.82,7.53,8.49, -1.36,4.76,-8.41],[.82,1.27,4.79,5.24, -1.62,2.87,-6.72],[1.84,-.83,1.91,3.28, -.54,1.13,-2.27],[2.77,-.814,1.539,1.92, -.19,1.02,-.73],[3.66,.054,1.65,.19, .57,1.46,-2.83],[4.19,.89,1.46,-1.08, .91,1.42,-3.72]],
[[0,4.7,8.51,9.63, -.95,.39,-5.91],[.74,2.33,5.28,6.51, -.35,1.21,-3.09],[1.62,.84,2.91,3.89, -.44,1.68,-.61],[2.45,.22,1.73,2.53, -.26,1.58,-.61],[3.53,.31,1.848,.62, .25,1.59,-2.57],[4.18,.68,1.53,-.73, .7,1.52,-3.22]],
[[0,-3.11,3.43,5.63, .37,2.78,-4.21],[1.03,-1.67,2.42,3.45, -.04,1.72,-1.59],[2.3,-.11,1.41,2.25, -.49,1.41,-.61],[3.26,.21,1.61,.85, .04,1.74,-2.1],[4.19,.61,2.27,-1.17, .62,2.29,-3.71]]
];
const cells=[],pixels=[],frameQuaternion=[],slips=[];
function axisPos(i){
 const f=fovs[i],m=moves[i][0],e=V(...m.slice(1,4)),p=V(...P[i]);
 cam.aspect=.8;cam.position.copy(e);cam.lookAt(...m.slice(4));cam.fov=f;cam.updateMatrixWorld();cam.updateProjectionMatrix();
 let t=p.clone().project(cam),x=(t.x*.5+.5)*1080,y=(t.y*.5+.5)*1350;
 let d=-p.clone().applyMatrix4(cam.matrixWorldInverse).z;
 cells.push(2*d*Math.tan(f*PI/360)/1350);pixels.push([floor(x),1349-floor(y)]);
 slips.push([(x%1-.5)*2/1080,(y%1-.5)*2/1350]);frameQuaternion.push(cam.quaternion.clone());
}
for(let i=0;i<6;i++)axisPos(i);
function travel(i,q){
 let m=moves[i],k=m.findIndex(([t])=>t>q);
 if(k<0)return m.at(-1).slice(1);if(k===0)return m[0].slice(1);
 let [a,b,c,d]=[m[max(k-2,0)],m[k-1],m[k],m[min(k+1,m.length-1)]],u=(q-b[0])/(c[0]-b[0]);
 return b.slice(1).map((v,j)=>{let r=j+1;return mix(v,c[r],s(u))+(c[0]-b[0])*u*(1-u)*((1-u)*(c[r]-a[r])/(c[0]-a[0])-u*(d[r]-b[r])/(d[0]-b[0]))})
}
const zoomStart=[2.53,4.02,4.09,4.1,4.07,4.05],baseDistance=[5.34,3.31,2.67,2.77,2.61,2.74];
function zoomTime(i,end){if(i===5)end=max(0,end-1/60);return end<.14?end*s(end/.14):end}
function slope(i){return Math.log(baseDistance[i]*2*Math.tan(fovs[i]*PI/360)/cells[i])/(durations[i+1]-durations[i]-zoomStart[i])}
function coverage(i,end){return exp(-zoomTime(i,end)*slope(i))}
const stamp=[0x95100e,0x275e6e,0x4d9453,0xdf8534,0x33275d,0xfbb057];
const prototypes=[0xcd2411,0x187289,0x516b37,0xd98931,0x3c2a66,0xe9ab69];

const env=[];
function lightProbe(i){
 let data=new Uint8Array(64*32*4),a=palette[i],s=V(...a.slice(7)).normalize(),horizon=C(a[1]),blue=C(a[0]),light=C(a[2]),fill=C(a[3]),rays=[];
 for(let k=0;k<128;k++){
 let y=(k+.5)/64-1,r=sqrt(1-y*y),d=V(r*cos(k*2.39996),y,r*sin(k*2.39996));

 let radiance=y>0?horizon.clone().lerp(blue,1-exp(-7*y)).lerp(fill,.54).multiplyScalar(.82):fill.clone().multiply(C(0x866d57));
 radiance.add(light.clone().multiplyScalar(pow(max(0,d.dot(s)),12)*.74));rays.push([d,radiance])
 }
 for(let y=0;y<32;y++)for(let x=0;x<64;x++){
 let v=(y+.5)/16-1,r=sqrt(1-v*v),q=(x+.5)*TAU/64-PI,n=V(r*cos(q),v,r*sin(q)),p=4*(x+y*64),b=[0,0,0];
 for(let [d,c] of rays){let w=max(0,d.dot(n))/32;b[0]+=w*c.r;b[1]+=w*c.g;b[2]+=w*c.b}
 for(let j=0;j<3;j++)data[p+j]=cl(b[j])*255;data[p+3]=255
 }
 let map=new T.DataTexture(data,64,32);map.minFilter=map.magFilter=T.LinearFilter;map.wrapS=T.RepeatWrapping;map.needsUpdate=true;return map
}
let lensShift=0;
function setup(i,salt=0){
 env[i]??=lightProbe(i);seed=512+i*137+salt;ix=i;root=sc=new T.Scene;acts=[];batches=new Map;stat={buildings:0,people:0,boats:0,birds:0};stats[i]=stat;
 let dome=mesh(new T.SphereGeometry(588,44,26),0xffffff,20);
 const sea=palette[i][12];let water;
 if(i!==1&&i!==4)water=grid(149,153,(u,v)=>{let x=u*2-1,z=v*2-1;return [x*(12+218*x*x),sea,z*(12+265*z*z)]},teal,7);
 [coast,lanternDistrict,lagoon,cascade,sahara,festival][i]();
 let panel=gate(i);
 flush();compact(sc);
 worlds[i]={sc,acts,panel,dome,water,salt};
}
function pose(i,t){
 let w=worlds[i],a=palette[i],q=t-durations[i],end=durations[i+1]-t;
 let wind=i===0?.345*sin(5.67*q)*exp(-.68*q)*(1-S(1.14,2.73,q)):0;
 let [x,y,z]=P[i];y-=wind;x-=wind*.54;
 w.panel.position.set(x,y,z);
 let settle=1-S(.03,i?3.43:2.77,q);
 w.panel.quaternion.identity().slerp(frameQuaternion[i],settle);
 if(i===0){w.panel.rotateZ((-.153*sin(q*3.1))*settle);w.panel.rotateY(.13*sin(q*3.77)*settle)}
 if(i===5){
 let rise=S(1.41,4.27,q);
 w.panel.position.y+=.021*sin(q*2)*settle+.69*rise;
 w.panel.position.x+=.143*rise;
 w.panel.rotateZ(.046*sin(q*2.7)*settle);w.panel.rotateY(.264*sin(q*1.383)*settle);
 if(q>0){x=w.panel.position.x;y=w.panel.position.y}
 }
 for(let fn of w.acts)fn(q,t,x,y,z);
 let m=travel(i,q),pos=V(...m.slice(0,3)),aim=V(...m.slice(3));
 if(i===5){pos.y+=.69*S(1.51,4.27,q);aim.y+=.69*S(1.51,4.27,q);pos.x+=.143*S(1.51,4.27,q);aim.x+=.143*S(1.51,4.27,q)}
 let f=fovs[i],r=coverage(i,end),d=cells[i]/(2*Math.tan(f*PI/360)*r);
 let k=zoomStart[i],join=S(k-.15,k+.54,q);
 let adv=q-k;
 if(q>k-.15&&q<k+.54){
 let base=baseDistance[i];d=base*exp(-slope(i)*adv);
 }
 pos.lerp(V(x,y,z+d),join);aim.lerp(V(x,y,z),join);
 cam.position.copy(pos);cam.lookAt(aim);cam.fov=f;
 cam.near=min(.009,.24*cam.position.distanceTo(aim));cam.updateProjectionMatrix();
 cam.projectionMatrix.elements[8]+=slips[i][0]*settle;
 cam.projectionMatrix.elements[9]+=slips[i][1]*settle;
 if(lensShift){
 let focus=pos.distanceTo(aim),focal=.036/(2*Math.tan(f*PI/360)),offset=lensShift*focal/(2*11)*min(1,focus/.21);
 cam.translateX(offset);cam.translateY(.45*offset);cam.projectionMatrix.elements[8]-=offset*cam.projectionMatrix.elements[0]/focus;cam.projectionMatrix.elements[9]-=.45*offset*cam.projectionMatrix.elements[5]/focus;
 }
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
 w.dome.position.copy(cam.position);
 U.irradiance.value=env[i];U.time.value=q;U.world.value=i;U.lens.value=cells[i];
 U.skyTop.value.set(a[0]);U.skyLow.value.set(a[1]);U.key.value.set(a[2]).multiplyScalar(a[10]);
 U.amb.value.set(a[3]).multiplyScalar(a[11]);U.wat.value.set(a[4]);U.sun.value.set(...a.slice(7,10)).normalize();U.fog.value=a[5];U.expVal.value=a[6];U.sea.value=a[12];
 U.lightPos.value.set(...(i==1?[-.404,1.27,.087]:[-.146,1.47,.04]));U.reference.value=paintSamples[i];U.brilliance.value=1;
 U.macro.value=cl((r-.8)*5);U.shadeFade.value=i===3?S(zoomStart[3]+.5,zoomStart[3]+1.06,q):0;U.unfold.value=0;U.phase.value=q;
 return w;
}

function gate(i){
 const [x,y,z]=P[i],c=stamp[i],cell=cells[i],l=cell*4.5;
 const panel=at(x,y,z,0,()=>{
 // Flat optical weave in the centre, surrounded by individually tensioned panels.
 let knot=(a,b)=>{
 let r=hypot(a,b),d=Math.atan2(b,a);
 let h=-.109*(a*a+b*b*.67)+.008*sin(a*31+b*4)+.004*cos(b*71+4*a)+.004*sin(49*a+19*b)*cos(r*5);
 if(i===0) {
 let angle=Math.atan2(abs(a)+.001,b+.002);
 let tension=sin(14.2*angle+1.32*sin(3.9*r))+.32*cos(31.21*angle-r*3.2);
 h+=S(.169,1.24,r)*(.058*tension+.024*sin(23*a+11*b+.51*cos(b*17))-.037*cos(5.*b));
 }
 if(i===1)h=-.29*r-.021*abs(sin(14*d))*r+.003*sin(53*d)*r;
 if(i===3)h=-.53*r*r-.005*sin(37*d)*r;
 if(i===2)h=-.132*a*a-.054*b*b+.096*sin(3.6*b+a*.52)+.021*cos(14*a-3*b);
 if(i===4)h=.068*sin(a*12+b*1.6)+.042*cos(b*6-a*5)+.019*sin(24*a+b);
 if(i===5)h=.003*sin(51*a+5*b)-.616*a*a-.041*b*b+.006*sin(43*b)+.029*(1-cos(b*4))*(abs(a)+.41)+.004*fbn(a*26,b*21);
 if(i===5)a*=1.+S(l*1.63,l*2.41,r)*(-.14*(b/.87)**2+.009*cos(17*b));
 let twist=i===0?-.133*S(l*2.61,l*13,r):0;
 return [cos(twist)*a-sin(twist)*b,cos(twist)*b+sin(twist)*a,h*S(l*2.61,l*3.81,r),i===5?a/(1.+S(l*1.63,l*2.41,r)*(-.14*(b/.87)**2+.009*cos(17*b))):a,b]};
 let tx=i===3?.269:i===0?1.558:i===2?1.69:i===4?.84:i===5?.59:1.01;
 let bot=i===3?.269:i===0?2.133:i===2?1.59:i===4?.78:i===5?.817:1.01;
 let top=i===3?.269:i===0?1.424:i===2?2.61:i===4?1.21:i===5?.858:1.01;
 let half=(y)=>tx*(i===0?1-max(y/top,-y/bot):i===2?1-y/top:i===1||i===3?sqrt(max(.00001,1-(y/top)**2)):1.);
 grid(172,186,(u,v)=>{let b=v*(bot+top)-bot;return knot((u*2-1)*half(b),b)},c,10);
 // Looped hand-stitching just outside the active sensor area, with bright and shaded plies.
 if(i!==3){
 let loops=[],rad=l*1.683+.002,count=floor(TAU*rad/.0031);
 for(let j=0;j<count;j++){
 let a=TAU*j/count;
 let dye=pick([0xe6b661,0xd69745,0x94622f,0xf1d48d]);
 for(let m of [-1,1]){
 let p=[];
 for(let k=0;k<7;k++){
 let u=k/6,theta=a+(.85+.142*m)*u*TAU/count;
 let r=rad+.0017*sin(u*PI)*m+.00046*cos(2*a)+.00032*sin(137*a);
 let pt=knot(r*sin(theta),r*cos(theta)).slice(0,3);
 pt[2]+=.00017+.00112*sin(u*PI);p.push(pt)}
 loops.push([p,.00051,tone(dye,.91+.18*m)])
 }}
 fibres(loops,5,6)
 }
 let thread=(a,b,r,clr,id=5,gap=.004)=>{
 let p=Array.from({length:83},(_,j)=>{let [x,y,z]=knot(mix(a[0],b[0],j/82),mix(a[1],b[1],j/82));return [x,y,z+gap]});
 sweep(p,Array.from({length:p.length},(_,j)=>r*(.03+.97*S(0,.014,min(j/(p.length-1),1-j/(p.length-1))))),clr,id,7,p.length*3)};
 if(!i){
 let pt=[[0,top],[tx,0],[0,-bot],[-tx,0]];
 for(let j=0;j<4;j++){
 let aa=pt[j],bb=pt[(j+1)%4];
 thread(aa,bb,.013,0x833026);thread(aa.map(v=>v*.972),bb.map(v=>v*.972),.003,0xdaa052);
 thread(aa,[.08*aa[0],.08*aa[1]],.0051,0x912d17,1,-.013);
 for(let k=1;k<4;k++){
 let b=aa.map((v,i)=>mix(v,bb[i],k/4));
 thread(b,b.map(v=>v*.12),.0029,k==2?0xc97348:0x9d291b)}
 }
 for(let i=0;i<3;i++){
 let a=grid(7,96,(u,v)=>{
 let t=v*2.83,tail=knot(0,-bot);
 return [tail[0]-t*(.36+i*.203)+.27*sin(t*2.76+i)*v*1.76+.089*(u-.5)*cos(t*6+i),tail[1]-t+.41*v*sin(t*2+i)+.027*u,tail[2]+.46*sin(t*3.+i)*v+.069*(u-.5)*sin(t*6+i)]},[0xc42013,0xefad45,0xa52121][i],9);
 acts.push(q=>a.rotation.y=sin(4*q+i)*.067)
 }
 for(let j of [-1,1])rope([j*.98,0,-.07],[0,-.386,.54],.024,.0027,0xebcc8d,5,17)
 }else if(i===3){
 // A water lily on a long stem. Petals are fluted, asymmetrical surfaces, open toward the stream.
 sweep([[.13,-1.93,-.41],[.21,-1.21,-.417],[.082,-.41,-.39],[0,0,-.18],[0,0,-.061]],[.038,.031,.023,.023,.037],0x476a23,4,15,41);
 for(let h=0;h<4;h++)for(let j=0;j<16+h*2;j++){
 let a=j*TAU/(16+h*2)+h*1.233+.026*sin(j*19),len=(.753-h*.129)*rnd(.936,1.134),w=rnd(.248,.326)-.024*h,cu=rnd(.027,.053);
 let taper=(u,t)=>{
 let d=(u-.5)*2,b=sin(t*PI)**.671,xx=t*len+.081+.066*b*d*d,yy=.5*d*w*b*(1.27-.61*t)+.031*sin(PI*t*1.31);
 let xx0=xx*cos(a)-yy*sin(a),yy0=yy*cos(a)+xx*sin(a);
 let depth=-.246+.057*h+.124*t+(.168-.039*h)*t*t+cu*b+.026*b*d*d+.006*b*sin(21*t+a)*d+.002*b*cos(59*u+t*5)+.087*d*b;
 return [xx0,yy0,depth]};
 let g=grid(29,42,taper,pick([0xec5c27,0xab281b,0xfdbe45]),29);
 patch(g,(a,j,u,t)=>{let vein=.86+.14*cos(101*u+t*6),core=rgb(0xeb882c,0xffb6c3,S(.011,.379,t));
 let c=core.lerp(C(0xca1642),S(.53,1,t+.19*abs(u-.5))).multiplyScalar(vein);
 a.pigment.setXYZ(j,c.r,c.g,c.b)});
 }
 for(let j=0;j<481;j++){
 let a=j*2.399,r=rnd(.208,.333),d=rnd(.017,.116),p=[r*sin(a),r*cos(a),-.045];
 let tip=[(r+.014)*sin(a),(r+.011)*cos(a),d];
 rod(p,tip,.0036,0xad5e0b,5);ball(...tip,.006,.009,.013,pick([0xef9b0a,0xeb7320,0xffc722]),5)
 }
 for(let j=0;j<673;j++){
 let a=2.399*j,r=.078+.132*sqrt(j/673),q=rnd(.0016,.0047),c=pick([0x746520,0x67431b,0x8e582d,0xad9423]);
 let x=r*cos(a),y=r*sin(a),z=-.006+rnd(.002,.007);
 rod([x*.98,y*.98,-.011],[x,y,z+.004],.00097,0x997917,6);
 egg(x,y,z+.004,q,q*.61,q*.87,tone(c),29,.71,a,1.09*sin(a))
 }
 }else if(i==1){
 for(let k=0;k<28;k++){
 let a=k*PI/14,e=[cos(a),sin(a)];
 thread(e.map(x=>x*.174),e,.005,0x633826,1,-.026);
 thread(e.map(x=>x*.18),e,.002,0xf0c195);
 let p=knot(e[0],e[1]).slice(0,3);
 if(k%2){for(let d of [-1,0,1])strand([p,[p[0]+.006*d,p[1]-.038,p[2]],[p[0]+.016*d,p[1]-.11,p[2]-.012]],.006,0xc36b19,5,5,6)}
 }
 rod([-.06,-1.94,-.82],[0,-.041,-.349],.024,wood);
 }else if(i===2){
 for(let k=-2;k<=4;k++){
 let b=k*.58+.26;
 thread([-.99*half(b),b],[.99*half(b),b],.006,0xb39c63);
 thread([-.99*half(b),b+.019],[.99*half(b),b+.019],.002,0x425031);
 }
 for(let j of [-1,1]){
 thread([j*half(-bot),-bot],[0,top],.014,0xc3ac6d);
 rope([0,top,-.421],[j*2.804,-1.59,-.257],.036,.008,linen);
 }
 rod([1.12,.817,-.058],[0,top-.09,-.48],.014,0xbdb080);
 egg(1.12,.817,-.058,.065,.081,.059,0x5c3c24,1);
 rod([0,-2.51,-.48],[0,top+.32,-.48],.046,wood);
 rod([-3.15,-bot-.048,-.29],[3.15,-bot-.048,-.29],.047,wood);
 }else if(i===4){
 rod([-1.01,top,-.14],[1.01,top,-.14],.036,wood);
 for(let k=-7;k<8;k++){
 let p=knot(k*.111,top).slice(0,3);p[1]-=.039;
 bend([p,[p[0],top+.024,p[2]],[p[0],top+.061,-.11],[p[0],top+.026,-.19],[p[0],top-.037,-.17]],.011,0x8a482b,5)
 }
 for(let j of [-1,1])rod([j*.931,-1.82,-.14],[j*.931,top+.14,-.14],.039,wood);
 for(let k=0;k<117;k++){
 let a=mix(-tx,tx,k/116),[x,y,z]=knot(a,-bot);
 strand([[x,y,z],[x-.001,y-.038,z],[x-.023,y-rnd(.103,.17),z+.018]],.006,k%3?0xa95b27:0xd6b570,5,5,6)}
 }else{
 for(let j of [-1,1]){
 for(let h of [-bot,top]){
 let tip=knot(j*tx,h).slice(0,3);rod(tip,[j*.509,h,-.79],.009,wood);
 }
 let p=(u,v)=>{
  let z=mix(-bot,top,v),a=knot(j*tx,z);
  return [a[0]+j*.034*sin(PI*u),z,a[2]-(.609+.031*sin(z*3.14))*u]
 };
 grid(38,52,p,0xdf7a1a,11);
 for(let u of [0,.48,1])bend(Array.from({length:21},(_,k)=>p(u,k/20)),.0073,0x582910,1,7);
 for(let d of [0,.043,.082,.122])thread([j*tx*(1-d),-bot],[j*tx*(1-d),top],d==0?.007:.003,d==0?0x621b08:0xb46d21,d===0?1:3,.0061);
 }
 for(let b of [-bot,top]){
  thread([-tx,b],[tx,b],.013,wood,1);
  rod([-.526,b,-.802],[.526,b,-.802],.011,wood);
  for(let d of [.016,.036,.066])thread([-tx,b*(1-d)],[tx,b*(1-d)],d<.02?.0045:.0023,0x7f3113,1,.0064)
 }
 for(let j=-5;j<6;j++)if(j!=0){
  let y=j*.147;thread([-tx,y],[tx,y],.0027,0xb66322,1,.0032)
 }
 for(let d of [.467,.485]){
 let pts=Array.from({length:133},(_,j)=>{let a=j*TAU/132,p=knot(d*cos(a),d*sin(a));return [p[0],p[1],p[2]+.008]});
 bend(pts,.0031,d<.48?0x7f2515:0xca7a1a,3)
 }
 for(let m of [-1,1]){
 let p=knot(m*tx,-bot);
 bend([p.slice(0,3),[m*.294,-.819,-.291],[0,-.846,-.466]],.0032,0x54312a,1);
 for(let h=0;h<9;h++){
 let a=h*2.399;strand([p.slice(0,3),[p[0]+.009*sin(a),-.86,p[2]+.003],[p[0]+.023*sin(a),-1.049+.027*sin(h*9),p[2]+.044+.022*cos(a)]],.0068,h%2?0x882717:0xae4a21,9,5)
 }
 egg(p[0],-.876,p[2],.021,.027,.021,0xcd8e1b,3);
 }
 box(0,.022,-.86,1.039,1.67,.01,0xde692e,11);
 egg(0,-.77,-.38,.072,.176,.072,0xffae32,26)
 }
 });
 return panel;
}

function townHouse(x,y,z,w,d,h,yaw=0,detail=0){
 let i=ix,japan=i===1||i===5,glow=i===1||i===5;
 stat.buildings++;
 const wall=tone(pick(i==0?[0xe3c596,0xb98566,0xb66c46,0xecc487,0xe3c692,0xdcd4b3,0xc89159]:i==1?[0x953e2d,0xbc562e,0x7e291e,0xd1824e]:i==5?[0x4a3549,0x533747,0x934452,0x373142,0x5a3846]:[0xce9052,0xe4bc75,0x9e612f])),trim=japan?0x421e19:tone(pick([0x425451,0x314641,0x644432,0x264443])),roof=tone(pick(i===1?[0x4b332e,0x542620,0x342724]:i===5?[0x2c2832,0x302a35,0x492837]:[0xa84a28,0x80422d,0xc46e44,0xae5131,0x8d4329]));
 fixed(x,y,z,yaw,g=>{
 box(0,h*.5-1,0,w,h+2,d,wall,2);box(0,h-.134,0,w+.11,.14,d+.12,trim,1);
 if(japan){
 let n=i===5&&rnd()<.173&&w<9?floor(rnd(2,6)):1;
 for(let j=0;j<n;j++){
 let W=w*(1-.113*j),D=d*(1-.119*j),Y=h+j*1.94;
 if(j){box(0,Y-.85,0,W*.91,1.83,D*.91,trim,1);
 box(0,Y-.36,0,W*.924,.367,D*.929,0xff5919,11);
 for(let k=-5;k<=5;k++)for(let m of [-1,1]){box(W*.09*k,Y-.39,D*.472*m,.104,.69,.092,trim,1);box(W*.47*m,Y-.39,D*.09*k,.103,.69,.112,trim,1)}}
 for(let m of [-1,1]){
 let eave=(u,v)=>[(u-.5)*(W+.53+v*.79),Y+(.88-1.21*v+.32*v*v)*min(1,D*.294)+.41*pow(abs(u*2-1),5)*v,m*(.5*D+.799)*v];
 grid(detail?28:10,detail?12:5,eave,roof,22);
 if(detail)for(let k=0;k<=38;k++)bend([0,.3,.64,1].map(v=>eave(k/38,v)),.047,tone(roof),1,6);
 for(let k=0;k<10;k++)rod(eave(k*.1,1),eave((k+1)*.1,1),.076,trim,1);
 }
 rod([-W*.5-.32,Y+.88,0],[W*.5+.32,Y+.88,0],.118,roof,1)
 }
 }else if(i===4){
 for(let j of [-1,1]){box(0,h+.19,j*d*.486,w,.5,.194,wall,2);box(j*w*.48,h+.19,0,.16,.5,d,wall,2)}
 if(rnd()<.29){let r=min(w,d)*.39;place('d',0,h+.31,0,r,.63,r,wall,2);place('h',0,h+.61,0,r,r*.81,r,wall,2)}
 }else{
 let ht=d*rnd(.165,.29);
 for(let side of [-1,1]){
 let dz=(d+.346)*.5,ang=Math.atan2(ht,dz);
 box(0,h+ht*.5,side*dz*.5,w+.39,.14,hypot(dz,ht)+.124,roof,22,side*ang);
 rod([-w*.5-.21,h,side*dz],[w*.5+.21,h,side*dz],.066,0x644433);
 if(detail)for(let k=0;k<w*4;k++){let a=-w*.5+.25*k;rod([a,h+ht+.084,0],[a,h+.079,dz*side],.061,tone(roof),22)}
 }
 for(let s of [-1,1])grid(2,1,(u,v)=>[s*w*.5,h+ht*v,(u-.5)*d*(1-v)],wall,2);
 rod([-w*.5-.21,h+ht+.085,0],[w*.5+.21,h+ht+.085,0],.116,roof,22);
 let cx=rnd(-.32,.34)*w,cy=h+ht+.17;
 box(cx,cy-.347,-.347,.491,1.37,.46,wall,2);box(cx,cy+.39,-.347,.61,.147,.62,roof,22)
 }
 let floors=max(1,floor(h/2.73)),Y=h/floors;
 for(let face of (detail?[0,1,-1,2]:[0,1,-1])){
 let a=face*PI/2,width=abs(face)===1?d:w;
 fixed(sin(a)*w*.5,0,cos(a)*d*.5,a,gg=>{
 gg.userData.fixed=true;
 let columns=max(2,floor(width/(japan?1.426:1.78)));
 for(let row=0;row<floors;row++){
 let bal=(japan||rnd()<.35)&&(face===0||detail&&face===1)&&row>0;
 for(let j=0;j<columns;j++){
 let X=((j+.5)/columns-.5)*width,f=(row+.498)*Y,door=j===0&&row===0,hh=door?2.13:rnd(.97,1.4),ww=door?.89:.727,c=glow&&rnd()<.721;
 if(door)f=hh*.5;
 box(X,f,.036,ww+.147,hh+.128,.118,trim,1);
 box(X,f,.108,ww,hh,.053,door?wood:c?pick([0xed8a2b,0xfcc765,0xa54f1a,0xab340b]):0x121817,door?1:c?11:14);
 box(X,f-hh*.5-.046,.128,ww+.22,.11,.354,tone(wall,1.16),2);
 if(detail||face===0){
 box(X,f+.5*hh+.101,.115,ww+.24,.174,.221,glow?trim:tone(wall,1.46),2);
 if(!door){box(X,f,.153,.043,hh,.052,trim,1);box(X,f+.113,.146,ww,.049,.035,trim,1);
 for(let m of [-1,1]){
 if(!japan){
 let theta=m*rnd(.006,.67),shade=tone(trim);
 box(X+m*.613,f,.149,.34,hh+.063,.066,shade,1,0,theta);
 if(i===0&&detail){
 for(let l=0;l<8;l++)box(X+m*.613-.044*sin(theta),f+(.5-(l+.5)/8)*hh,.223,.311,.084,.061,tone(shade,.52+.079*l),1,.34,theta);
 for(let h of [-1,1])box(X+m*.58,f+.411*h*hh,.243,.357,.056,.068,shade,1,0,theta);
 }
 }
 else if(detail){for(let n=1;n<4;n++)box(X+m*n*.102,f,.156,.015,hh,.052,wood,1);for(let n=-2;n<3;n++)box(X,f+.202*n,.154,ww,.022,.041,wood,1)}
 }}
 }
 }
 if(i===0&&detail&&row>0&&face===0&&sin(x*42+y*3+row*4.6)>.34)run((x*6675+z*119+row*667)>>>0,()=>{
 let side=width*.5;
 let awning=pick([0x41585b,0x802414,0xba5a25,0x847544,0x624c38]);
 for(let k=0;k<12;k++){
 let pt=(u,v)=>[(u+k-6)*width/12,row*Y+.814*Y-v*.57-.092*sin(v*PI),.114+.798*v];
 grid(4,9,pt,k%2?awning:0xd0b98e,5);
 grid(7,4,(u,v)=>{let [x,y,z]=pt(u,1);return [x,y-v*(.186+.036*sin(u*PI)),z+.027*v]},k%2?awning:0xd0b98e,5)
 }
 for(let m of [-1,1])rod([side*m,row*Y+.81*Y,.121],[side*m,row*Y+.81*Y-.57,.913],.025,0x362821)
 });
 if(i===0&&detail&&row>0&&face===0&&!bal){
 rope([-width*.48,row*Y+1.94,.51],[width*.47,row*Y+1.61,.51],.247,.012,0x392116);
 for(let t=0;t<6;t++){
 let X=t*.612-width*.381,f=(X/width+.48)/.95,yy=row*Y+1.94-.33*f-.247*sin(PI*f);
 let len=rnd(.641,1.261);
 grid(9,9,(u,v)=>[X+.526*(u-.5)+.077*v,yy-v*len-.06*u,.512+.067*sin(u*18)+.171*v],pick([0xe2c7a4,0x4a675c,0xb8401a,0x67687d]),9)
 }}
 if(bal){
 box(0,row*Y+.031,.39,width,.167,.86,trim,1);box(0,row*Y+.89,.773,width,.083,.071,trim,1);
 for(let k=0;k<width/.214;k++)box(k*.214-width*.5,row*Y+.431,.773,.049,.879,.043,trim,1);
 if(detail)for(let k=0;k<3;k++){
 let x=rnd(-.39,.37)*width;
 place('t',x,row*Y+.321,.591,.207,.423,.21,0x924632,2);copse(x,row*Y+.34,.601,rnd(.38,.91))
 }
 }
 if(japan){
 if(i===5&&(detail||face===0))run((x*5719+z*1981+row*716+face*911)>>>0,()=>{
 let shade=pick([0x2d1821,0x52302f,0x321722,0x491b26]);
 for(let k=0;k<columns;k++){
 let X=((k+.5)/columns-.5)*width;
 let upper=row*Y+.73*Y;
 for(let a=0;a<3;a++)box(X,upper-.062*a,.223,.93,.032,.253,shade,1);
 if(rnd()<.58){
 let ht=rnd(.091,.821);
 for(let j=0;j<8;j++)box(X,upper-.16-j*ht*.125,.205,.845,ht*.112,.046,shade,1)
 }
 }
 });
 box(0,row*Y,.183,width+.117,.174,.39,trim,1);
 for(let m of [-1,1])box(m*(width*.5-.071),row*Y+Y*.5,.143,.177,Y,.205,tone(trim),1)
 }
 }
 })
 }
 });
}

function fibres(paths,id=13,sections=4){
 let v=[],n=[],c=[],uv=[],idx=[];
 for(let [points,r,clr] of paths){
 let a=C(clr),off=v.length/3,N=points.length;
 for(let k=0;k<N;k++){
 let t=k/(N-1),p=V(...points[k]),d=V(...points[min(k+1,N-1)]).sub(V(...points[max(k-1,0)])).normalize(),s=V(0,0,1).cross(d).normalize(),b=s.clone().cross(d);
 for(let j=0;j<sections;j++){
 let angle=TAU*j/sections,normal=s.clone().multiplyScalar(cos(angle)).addScaledVector(b,sin(angle));
 v.push(...p.clone().addScaledVector(normal,r*(1-.9*t*t)).toArray());n.push(...normal.toArray());uv.push(j/sections,t);c.push(a.r,a.g,a.b);
 if(k){let i=off+k*sections+j,l=off+k*sections+(j+1)%sections;idx.push(i,l,l-sections,i,l-sections,i-sections)}
 }}}
 if(!v.length)return;let g=new T.BufferGeometry;
 for(let [type,arr,s] of [['position',v,3],['normal',n,3],['uv',uv,2]])g.setAttribute(type,new T.Float32BufferAttribute(arr,s));
 g.setIndex(idx);let o=mesh(g,wood,id);g.attributes.pigment.array.set(c);return o;
}
function headStudy(i,skin,hair,female,kid,hero){
 const width=rnd(.938,1.033),lip=rgb(skin,0x7c2627,female?.63:.42),lidphase=seed%61*.37;
 let profile=[[0,.008,-.071,.013],[.005,.023,-.056,.037],[.013,.035,-.038,.059],[.022,.046,-.029,.067],[.038,.056,-.018,.081],[.054,.061,-.014,.085],[.072,.066,-.01,.09],[.084,.071,-.008,.092],[.098,.074,-.004,.1],[.113,.074,.002,.1],[.132,.075,.006,.104],[.147,.075,.008,.102],[.17,.073,.012,.096],[.192,.065,.015,.089],[.211,.054,.017,.079],[.223,.043,.018,.06],[.231,.029,.018,.038],[ .235,.012,.015,.017],[.236,.0002,.018,.002]];
 function line(h){
 let j=profile.findIndex(p=>p[0]>=h);if(j<=0)return profile[j<0?profile.length-1:0];
 let a=profile[j-1],b=profile[j],u=(h-a[0])/(b[0]-a[0]),p=profile[max(0,j-2)],q=profile[min(profile.length-1,j+1)];
 return a.map((v,k)=>mix(v,b[k],s(u))+u*(1-u)*(b[0]-a[0])*((1-u)*(b[k]-p[k])/(b[0]-p[0])-u*(q[k]-a[k])/(q[0]-a[0])))}
 function sculpt(x,y){
 let a=abs(x);const b=(px,py,w,h)=>exp(-(((a-px)/w)**2+((y-py)/h)**2));
 return  (female?.0095:.0072)*b(.043,.081,.027,.024)-.0068*b(.031,.113,.022,.015)+.0047*b(.032,.131,.024,.012)+(female?.0115:.0137)*b(0,.096,.0108,.028)+.0105*b(0,.079,.0121,.0122)+.0068*b(.012,.075,.009,.007)-.0027*b(.016,.068,.005,.003)+.0049*b(0,.046,.029,.013)+.0028*b(.017,.046,.023,.023)-.0017*b(.021-.5*(y-.06),.057,.004,.021)+.0024*b(.036,.091,.036,.027)-.0031*b(0,.053,.003,.014)+(female?.0041:.0063)*b(0,.016,.024,.011)-.0027*b(0,.027,.024,.007)-.0027*b(.055,.05,.021,.016)+.0021*b(.021,.063,.009,.012)+.0016*b(.035,.099,.014,.004)-.0014*b(.024,.095,.017,.003)+.0024*b(.011,.055,.006,.011);
 }
 let face=(x,y)=>{let [h,w,z,d]=line(y);return z-d*sqrt(max(0,1-(x/(w*width))**2))-sculpt(x,y)};
 let g=grid(hero?106:43,hero?86:34,(u,t)=>{
 let y=.236*t,[h,w,z,d]=line(y),a=u*TAU,x=w*width*sin(a);
 if(!female&&i===3){
  let q=S(.127,.236,y);
  z-=.003*q;d*=1.-.119*q;x*=1.-.043*q;
  y-=.008*q
 }
 return [x,y,z-d*cos(a)-sculpt(x,y)*max(0,cos(a))]},skin,6);
 patch(g,(a,j,u,t)=>{let h=.236*t,x=abs(a.position.getX(j)),flush=exp(-(((x-.046)/.028)**2+((h-.081)/.026)**2))*max(0,cos(u*TAU));
 let orbital=exp(-(((x-.03)/.024)**2+((h-.113)/.012)**2))*max(0,cos(u*TAU));
 let a0=exp(-(((x-.009)/.014)**2+((h-.068)/.008)**2))*max(0,cos(u*TAU));
 let folds=exp(-(((x-.021+.5*(h-.06))/.005)**2+((h-.057)/.018)**2))*max(0,cos(u*TAU));
 let c=C(skin).lerp(C(0xc44835),flush*.209).multiplyScalar((1-.329*orbital)*(1-.37*a0)*(.754+.246*S(.011,.068,h))*(1-.157*folds));
 if(!female&&i===3)c.lerp(C(0x493c38),.14*(1.-S(.026,.067,h)));a.pigment.setXYZ(j,c.r,c.g,c.b)});
 // Stitch the normals at the sagittal meridian, including the bridge and lips.
 let normals=g.geometry.attributes.normal,columns=hero?106:43;
 for(let j=0;j<normals.count;j+=columns+1){
 let n=V().fromBufferAttribute(normals,j).add(V().fromBufferAttribute(normals,j+columns)).normalize();
 for(let k of [j,j+columns])normals.setXYZ(k,n.x,n.y,n.z)
 }
 for(let m of [-1,1]){
 let x=.0305*m;
 let outer=width*.069+.003;
 egg(outer*m,.091,.006,.011,.027,.016,skin,6,-.14,0,.12*m);
 egg((outer+.0078)*m,.092,.006,.0041,.017,.0098,rgb(skin,0x592019,.37),6);
 if(hero){
 let shell=(a,f)=>[(outer+f+.003*cos(a))*m,.094+.024*cos(a),.006+.013*sin(a)+.0026*cos(a)];
 strand(Array.from({length:22},(_,j)=>shell(-1.55+.269*j,.011)),.0035,tone(skin,1.154),6,8,26);
 strand([[m*(outer+.013),.078,.004],[m*(outer+.018),.091,.004],[m*(outer+.014),.108,-.004]],.0027,rgb(skin,0xc69776,.21),6,8,9);
 egg((outer+.014)*m,.083,-.008,.0038,.0057,.0049,skin,6)
 }
 if(female&&!kid){egg(.081*m,.066,-.004,.004,.006,.005,gold,3);place('o',.081*m,.057,-.003,.012,.014,.013,gold,3,0,.77*m)}
 let brow=[],lower=[],lash=[];
 for(let k=-6;k<=6;k++){
 let t=k/6,X=x+m*t*.015,H=.11+.001*t;
 let y=H+(i===3?.00351:.00584)*(1-t*t);lower.push([X,H-.00416*(1-t*t),face(X,H)-.0022]);
 lash.push([X,y,face(X,y)-.0028]);
 let xx=x+.020*m*t,yy=.126+.0032*cos((t-.071)*2)-t*.0022;
 brow.push([xx,yy,face(xx,yy)-.0016]);
 }
 strand(brow,.0024,tone(hair,1.672),13,6,14);
 if(hero){
  for(let k=1;k<12;k++){
   let [x,y,z]=brow[k];strand([[x,y-.002,z],[x+.003*m,y+.0004,z-.0008],[x+.004*m,y+.002,z-.0002]],.00062,tone(hair,1.38),13,4,4)
  }
  let c0=rgb(skin,0x853823,.51);
  strand(lash.map(([x,y,z],i)=>[x,y+.0035*sin(PI*i/12),z+.00029]),.00058,c0,6,6,14);
  strand(lower.map(([x,y,z],i)=>[x,y-.0041*sin(PI*i/12),z+.0011]),.00059,rgb(skin,0x752d24,.37),6,6,14);
  if(female&&!kid)for(let j=2;j<12;j++){
  let [u,v,w]=lash[j];
  strand([[u,v,w],[u+.00057*m,v-.0004,w-.00239],[u+.00149*m,v+.00157,w-.00437]],.00029,0x361d14,13,4,5);
  }
 }
 strand(lower,.0013,rgb(skin,0x963e32,.25),6,5,11);strand(lash,.00075,0x321719,0,5,14);
 grid(22,6,(u,v)=>{let t=2*u-1,X=x+m*t*.015,H=.11+.001*t+(v*.01031-.00416)*(1-t*t);return [X,H,face(X,H)-.00132]},0xaf9887,6);
 if(hero){
 let lid=grid(26,7,(u,v)=>[u,v,0],tone(skin,.891),6);lid.userData.live=true;lid.frustumCulled=false;
 acts.push(q=>{
 let blink=1.-S(0,.117,abs((q+lidphase+12.84)%3.21-1.414)),a=lid.geometry.attributes;
 for(let k=0;k<a.position.count;k++){
 let t=a.uv.getX(k)*2-1,X=x+m*t*.015,U=a.uv.getY(k),H=.11+t*.001+(1-t*t)*(.0097-U*(.00483+blink*.0094));
 a.position.setXYZ(k,X,H,face(X,H)-(.002+.00621*blink)*pow(max(0,1-t*t),.49));
 }
 a.position.needsUpdate=true;lid.geometry.computeVertexNormals();
 })
 }
 egg(x,.1109,face(x,.11)-.0017,.00607,.00506,.0031,0x3a241d,6);
 egg(x,.1109,face(x,.11)-.0041,.00327,.00325,.0021,0x161014);
 if(hero)egg(x+.0013,.1124,face(x,.11)-.0062,.00076,.00072,.00071,0xd9c0ad,11);
 let z=face(.011,.075);egg(.011*m,.074,z+.0043,.0057,.0051,.0057,skin,6);
 egg(m*.009,.0718,z-.0001,.0032,.0013,.0017,0x69352c);
 }
 for(let m of [-1,1])grid(28,5,(u,v)=>{
 let t=u*2-1,x=t*.024,y=.045+(i===5?.0061:.0039)*t*t+.00051*sin(t*3)+m*(1-t*t)*v*(m===1?.0048+.0025*sin(abs(t)*4):.0065);
 return [x,y,face(x,y)-(.0013+.0026*sin(PI*v))*(1-t*t)]},lip,6);
 strand(Array.from({length:13},(_,k)=>{let t=k/6-1,x=t*.024,y=.045+(i===5?.0061:.0039)*t*t+.00051*sin(t*3);return [x,y,face(x,y)-.0023]}),.0008,0x4a241d,0,6,16);
 if(i===3&&!female){patch(g,(a,j,u,t)=>{let h=.236*t,q=S(.067+.083*cos(u*TAU)+.009*sin(u*TAU*7),.138+.047*cos(u*TAU),h),c=C(skin).lerp(C(0x3f312a),q*(.691+.039*cos(u*73)*sin(t*58)));if(q>.001)a.pigment.setXYZ(j,c.r,c.g,c.b)});
 if(hero)run(2347+Math.floor(width*71),()=>{
  let stubble=[];
  for(let j=0;j<5173;j++){
   let a=rnd(0,TAU),h=rnd(.063,.235);
   if(h<.104+.067*cos(a)+.0063*cos(4*a))continue;
   let [_,w,z,d]=line(h),q=S(.127,.236,h),r=rnd(.00035,.0021);
   let X=w*width*sin(a)*(1-.043*q),Y=h-.008*q,Z=z-.003*q-d*(1-.119*q)*cos(a);
   stubble.push([[[X,Y,Z],[X+r*sin(a),Y+r*.41,Z-r*cos(a)]],rnd(.00026,.00067),tone(0x302721)])
  }
  fibres(stubble,13,3)
 });
 return}
 let cap=(a,t,k=0)=>{
 let limit=2.056-.785*cos(a)+.061*sin(a*5)+.067*cos(a*9);
 let ang=t*limit,l=sin(ang);
 return [(.082*width+.004+k)*l*sin(a),.121+(.129+k)*cos(ang),.014-(.123+.006*S(.14,.91,-cos(a))+k)*l*cos(a)]};
 grid(71,42,(u,t)=>cap(u*TAU,t),hair,13);
 let locks=[];
 for(let j=0;j<(kid?1180:hero?334:37);j++){
 let a=rnd(-PI,PI),t=rnd(.01,1.039),phase=rnd(0,6),rad=rnd(.0001,.0065),strand0=[],drift=rnd(.17,.61);
 for(let k=0;k<=10;k++){
 let v=k/10,b=a+(a>0?1:-1)*v*drift;
 let p=cap(b,t*(1-v*.48)+v*.266,rad+.0007*sin(phase+v*9));
 if(female){let q=S(.41,1,v);p[0]=mix(p[0],-.006+.025*sin(phase),q);p[1]=mix(p[1],.177+.027*cos(phase),q);p[2]=mix(p[2],.151,q)}
 strand0.push(p)}
 locks.push([strand0,kid?rnd(.00022,.0011):rnd(.00048,.00127),tone(hair,rnd(.581,1.67))])
 }
 if(female){
 if(kid){
 for(let j=0;j<734;j++){
 let ph=rnd(0,6.283),d=rnd(.004,.047),l=.447*rnd(.769,1.127),a=rnd(.256,.511),c=rnd(-.36,.24);
 let arr=[];
 for(let k=0;k<19;k++){
 let v=k/18,r=d*(.42+sin(v*PI*.657))+.004*sin(v*12);
 arr.push([-.015-a*l*v-v*v*.086+.033*sin(v*7+ph*.048)*v+r*cos(ph+4*v)+.011*sin(v*9),.178+l*(.081*sin(v*PI)-.91*v*v)+.038*sin(v*6.7+1.)*v+r*sin(ph+5*v),.144+.083*v+.107*v*v+c*l*v+.034*sin(v*6)+r*cos(ph+5*v)]);
 }
 locks.push([arr,rnd(.00062,.00248),tone(hair,rnd(.37,2.57))])
 }
 egg(-.024,.176,.157,.031,.032,.031,0xa52019,5);
 }else{
 egg(-.006,.174,.146,.064,.062,.046,hair,13);
 for(let k=0;k<34;k++){
 let z=rnd(.118,.159),a=rnd(0,TAU);
 locks.push([Array.from({length:12},(_,j)=>[.055*sin(a+j*.29),.175+.052*cos(a+j*.29),z+.037*sin(j*.25)]),.004,tone(hair)])
 }
 if(i==1||i==5)for(let j=0;j<2;j++)rod([-.06,.148+j*.023,.159],[.114,.214+j*.019,.137],.0027,gold,3)
 }
 }
 if(hero)run(1889+(kid?17:i),()=>{
  for(let j=0;j<143;j++){
   let m=pick([-1,1]),a=rnd(.422,1.74)*m,t=rnd(.68,1.01),w=rnd(.008,.026),phase=rnd(0,TAU);
   let line=[];
   for(let k=0;k<15;k++){
    let v=k/14;
    let [X,Y,Z]=cap(a+m*v*.46,t*(1-.21*v),.003+w*sin(PI*v));
    line.push([X+.0016*sin(phase+v*7.),Y-.0061*sin(phase+v*5.),Z+.0023*sin(phase+v*11.)]);
   }
   locks.push([line,rnd(.00016,.00061),tone(hair,rnd(.63,2.73))])
  }
 });
 if(hero)for(let j=0;j<39;j++){
 let side=pick([-1,1]),a=rnd(1.06,1.86)*side,p=cap(a,.76),l=rnd(.023,female?.143:.059),w=rnd(.003,.016);
 locks.push([Array.from({length:12},(_,k)=>{let v=k/11;return [p[0]+side*w*v,p[1]-v*l,p[2]-.019*sin(v*4.1)]}),.00063,tone(hair)])
 }
 if(!female&&i!==2&&i!==3&&rnd()<.75){
 for(let j=0;j<226;j++){
 let x=rnd(-.057,.057),h=rnd(.014,.062)*(.32+abs(x)*16);
 if(abs(x)<.028&&h>.03)continue;
 let z=face(x,h);
 locks.push([[[x,h,z],[x,h-.011,z+.0009],[x*.95,h-.025,z+.01]],.0016,tone(hair)])
 }}
 fibres(locks);
}
const costumes=[[0xeea426],[0xffe2aa,0xa91b1b,0x133842,0x661929,0x916445,0xb73816],[0xf8e5c9,0x113754,0xd3ad74,0xc73416],[0xe37e17,0xa32b12,0xd1a232,0x783318],[0x1f4872,0x24335b,0xe6c695,0x433064],[0x7b2853,0x175568,0xe8ba95,0x341e44]];

function drape(rows,c,depth=.76,amount=.062,freq=14,detail=1,tag=5){
 let phase=rnd(0,TAU),n=detail?63:31;
 return grid(n,detail?47:18,(u,v)=>{
 let t=v*(rows.length-1),k=min(rows.length-2,floor(t)),s=t-k;
 let [y,r,dx,dz]=[0,1,2,3].map(j=>mix(rows[k][j]||0,rows[k+1][j]||0,s));
 let a=u*TAU,A=a+.19*sin(v*4.+a)+.034*sin(8*a+v*7);
 let radial=sin(A*freq+phase)+.45*cos(A*(freq+4)-v*3)+.26*sin(a*29+11*v);
 let wrinkle=sin(v*49+4*sin(a*3+v*7)+2.4*sin(a*6))*.63+.34*cos(v*63+a*6);
 let w=amount*(.56*radial+.19*wrinkle)+.006*fbn(sin(a)*7,v*9,cos(a)*5);
 return [dx+r*(1+w)*sin(a),y+r*amount*(.51*sin(a*4+v*3)+.37*sin(9*a-v*5)),dz+r*(1+w)*depth*cos(a)]
 },c,tag)
}
function hand(p,j,skin,job,hero){
 // The metacarpals form a shallow arch. Flex the fingers independently about their three joints.
 let [x,y,z]=p,upward=job==='prayer'||job==='raise',relaxed=job==='rest'||job==='watch';
 let dir=upward?1.19:relaxed?-1.19:job==='fan'?.18:job==='bow'?-.12:job==='spool'?.11:job==='lamp'?.018-.141*j:.081;
 let roll=job==='bow'?1.31*j:job==='prayer'?.04*j:job==='fan'?-.073*j:.174*j;
 at(x,y,z,0,g=>{
 g.rotation.set(dir,0,roll);
 egg(0,0,-.009,.0225,.039,.037,skin,6,.048,0,.167*j);
 egg(-.012*j,.014,-.007,.016,.023,.024,tone(skin,1.05),6,.11);
 let flex=upward?.08:relaxed?.34:job==='lamp'?.454:job==='bow'?.22:job==='net'?.66:.96;
 for(let k=0;k<4;k++){
 let a=(k-1.5)*.0171,l=[.054,.064,.073,.068][k],r=[.0073,.0089,.0092,.0081][k];
 if(job==='lamp')flex=.281+.123*(1.+cos(k*.94));
 let d=(k-1.76)*.079*(upward?1.91:job==='lamp'?1.87:1)*(1-flex);
 let start=[.002*j,a,-.013-.011*cos(a*45)],joint=[.010*j,a+.001*sin(k*2),start[2]-.013],pts=[start,joint];
 let orient=0;
 for(let b=0;b<3;b++){
 orient+=flex*[.561,1.497,.817][b]+.073*sin(k+1.6*b)-.043+.036*(3-k);
 let len=l*[.456,.303,.241][b];
 let a1=[joint[0]-len*sin(orient)*j,joint[1]+len*d,joint[2]-len*cos(orient)];
 if(b===2&&hero){
 let center=V(...a1).lerp(V(...joint),.37);
 egg(center.x+.72*r*j*cos(orient),center.y,center.z-.72*r*sin(orient),.0023,r*.638,.0068,rgb(skin,0xe7b4a1,.34),6,0,j*orient,0)}
 pts.push(a1);joint=a1;
 }
 sweep(pts,[r*1.113,r*1.081,r,r*.9,r*.675],skin,6,hero?11:5,hero?18:6,(a,t,r)=>[r*.996,r*(1+.059*cos(t*19))]);
 if(hero)egg(...joint,.68*r,.714*r,.688*r,skin,6);
 }
 let thumb=[[-.011*j,.014,.006],[-.028*j,.028,-.013],[-.031*j,.043,-.033],[-(.034-.021*flex)*j,.039,-.052]];
 sweep(thumb,[.016,.0123,.0105,.0087],skin,6,hero?11:6,12);
 egg(...thumb[3],.009,.0082,.0085,skin,6)
 })
}
function actor(x,y,z,yaw,opt={}){
 let i=ix,num=stat.people++,kid=!!opt.kid,walk=opt.walk||0,woman=kid||!!opt.woman,job=opt.job||'watch',hero=!!opt.hero;
 let skin=opt.skin||pick(i===2||i===4?[0x92604b,0x915d49,0x714435,0x95634f]:[0xbc8871,0xb57d69,0xcd9780,0x965c45]),hair=kid?0x583222:pick([0x34251f,0x352724,0x49332a,0x211d1e]),shirt=opt.color||pick(costumes[i]),belt=opt.sash||pick([0xac6021,0x7c211c,0x542d25,0x144343]),pants=kid?0x305775:pick([0x2c3540,0x413733,0x362624,0x303543]),ph=rnd(0,6.28);
 let scale=opt.scale||(kid?.792:rnd(.93,1.06)),robe=(woman&&!kid&&i!==2)||i===3||i===4,lean=opt.lean||0;
 let grp=at(x,y,z,yaw,g=>{
 const stride=walk?walk*3.95/scale:0;
 for(let j of [-1,1]){
 let leg=at(j*.085,.882,j*(kid?.029:.012),0,()=>{
 let calf=at(0,-.429,0,0,()=>{
 if(!robe) drape([[-.355,.059,0,.018],[-.342,.061,0,.015],[-.312,.063,0,.014],[-.298,.069,0,.016],[-.277,.063,0,.012],[-.215,.074,0,.019],[-.133,.079,0,.018],[-.061,.071,0,.009],[-.029,.077,0,-.002],[.018,.071,0,-.011],[.048,.066,0,-.003]],pants,1.146,.107,9,hero);
 else sweep([[0,-.36,.02],[0,-.21,.025],[0,0,0]],[.043,.064,.061],i===3?skin:pants,i===3?6:5,12,8);
 let shoe=i===3?skin:0x3c281e;
 egg(0,-.383,-.031,.055,.054,.125,shoe,1,-.067);
 egg(0,-.401,-.106,.057,.034,.079,shoe,1);
 egg(0,-.429,-.05,.059,.016,.143,0x1a1211,1);
 if(kid){
 let hem=drape([[-.348,.061,0,.01],[-.337,.062,0,.01],[-.313,.069,0,.009]],tone(pants,.78),1.17,.037,7,hero);
 for(let s of [-1,1])bend([[s*.053,-.329,.012],[s*.061,-.21,.017],[s*.068,-.123,.017],[s*.069,-.063,.022],[s*.066,.011,0]],.0028,0x71706a,5,5)
 }
 if(hero&&i!==3)for(let k=0;k<5;k++)rod([-.035,-.347-k*.004,.012-k*.021],[.036,-.347-k*.004,-.01-k*.021],.0023,0x916442,1)
 });
 if(!robe)drape([[-.471,.069,0,.006],[-.449,.076,0,.004],[-.428,.073,0,-.002],[-.389,.071],[-.346,.074],[-.281,.079],[-.172,.083],[-.089,.082],[.002,.067]],pants,1.13,.07,9,hero);
 if(walk)acts.push(q=>{let a=ph+q*stride*1.44;calf.rotation.x=-.051-(robe?.19:.62)*max(0,-cos(a)*j)**2})
 else calf.rotation.x=-.064*(1+j)
 });
 if(walk)acts.push(q=>{let a=ph+q*stride*1.44;leg.rotation.x=.049+(robe?.165:.321)*sin(a)*j;leg.position.y=.863+.023*cos(2*a)})
 else{leg.rotation.z=j*(kid?.159:.056+.033*sin(ph));leg.rotation.x=j*(kid?.206:robe?.081:.143+.086*sin(ph))+(kid?.109:robe?.024:.071)}
 }
 if(robe){
 let skirt=drape([[.027,.306],[.075,.294],[.216,.286],[.38,.256],[.61,.229],[.798,.218],[.936,.206],[.991,.186],[1.022,.163]],tone(shirt,i===3?.71:.936),.859,.142,13,hero,(i===5||i===1)?32:5);
 if(walk)patch(skirt,(a,k,u,v)=>{
 let s=1.-S(.04,.73,v);a.position.setZ(k,a.position.getZ(k)*(1+.284*s)+.013*s)
 });
 acts.push(q=>{skirt.rotation.x=.017*sin(2*q+ph);skirt.rotation.y=(walk?.132:.033)*sin(2.21*q+ph)})
 }
 let upper=at(0,.914,0,0,body=>{
 let shift=.914;
 let rows=[[kid?.704:.811,kid?.273:.211],[kid?.73:.842,kid?.272:.209],[.938,kid?.236:.196],[.985,kid?.222:.186],[1.027,kid?.217:.169],[1.064,kid?.211:.164],[1.124,kid?.205:.156],[1.191,kid?.199:.169],[1.238,.177,0,woman?-.016:0],[1.285,.185,0,-.013],[1.321,.192],[1.349,.187],[1.373,.154],[1.401,.107],[1.43,.058]].map(([y,r,x,z])=>[y-shift,r*(woman&&!kid?.931:1)*(.994+.039*sin(ph)),x,z]);
 if(robe)rows=rows.slice(4).map(([y,r,...rest])=>[y,r,...rest]);
 let gala=(i===5||i===1)&&woman;
 let torso=drape(rows,shirt,kid?.779:woman?.738:.709,kid?.115:i===4?.099:.079,kid?9:13,hero,gala?32:5);
 if(kid)patch(torso,(a,k,u,v)=>{
 let x=a.position.getX(k),y=a.position.getY(k),z=a.position.getZ(k),d=sin(u*TAU*5+v*4),r=sin(u*TAU*12+v*6);
 let wind=.029*(1-S(.012,.443,y));
 a.position.setXYZ(k,x-wind*(.57+.37*d),y+.008*d,z+wind*(.31+.28*r)+.009*sin(v*23+u*12.56637)+.017*(1-v));
 });
 if(!kid&&robe){
 // A second, bias-cut length of cloth wraps one shoulder.
 let edge=i===3?tone(shirt,.623):tone(belt,1.327);
 let shawl=(u,v)=>{let t=v*PI,r=.056+.043*sin(t),a=.169-.287*v,j=.11*sin(t);
 let X=(i===3?1:-1)*(a+r*(u-.5)*1.41);
 let Y=.496-.403*v+.022*sin(PI*u)*sin(t)+.012*sin(14*u+5*v);
 let Z=-.034-.117*sin(t*.827)-.012*sin(9*u+v*3.72);
 return [X,Y,Z]};
 grid(19,43,shawl,i===3?tone(shirt,.738):tone(shirt,1.12),5);
 for(let a of [.02,.924,.994])bend(Array.from({length:19},(_,j)=>shawl(a,j/18)),a<.1?.006:.003,edge,5,5);
 if(i===3){
 let fold=(u,v)=>{let t=PI*v;return [.158-.214*v-.189*u-.031*sin(t*2),.493-.439*v+.023*sin(t*1.53+u*3)+.01*sin(u*19+v*3),.016+.113*pow(sin(PI*.71*v),.58)+.012*sin(18*u+v*6)]};
 grid(26,32,fold,tone(shirt,.872),5);
 for(let j=0;j<6;j++)bend(Array.from({length:14},(_,l)=>fold(.019+.048*j,l/13)),.0045,tone(shirt,.623),5,5)
 }
 if(i===5||i===1){
 let bow=at(0,.135,.163,0,()=>{
 for(let j of [-1,1]){
 let k=grid(28,21,(u,v)=>[j*(.024+.13*sin(v*PI)+.027*cos(u*PI)),.139*(u-.5)*(.41+.68*sin(PI*v))-.037*sin(v*PI),.063*sin(v*2*PI)+.009*sin(u*16+v*3)+.013*cos(v*5.*PI+u*1.7)],belt,5);
 let tail=grid(11,29,(u,t)=>[j*(.009+.039*u+.111*t+.009*sin(u*7+t*11)),.012-t*.29+.046*sin(PI*u)*t,.028+.043*sin(t*3.29)+.018*cos(u*8+t*6)],belt,5);
 }
 egg(0,.011,.045,.051,.044,.056,tone(belt),5)
 });bow.rotation.z=.12
 }
 }
 if(kid){
 // Both fell seams follow actual vertices of the moving drape and turn under the hem.
 let a=torso.geometry.attributes.position;
 let pt=(j,k)=>V().fromBufferAttribute(a,(47-k)*64+j).toArray();
 for(let x of [9,54]){
 let p=Array.from({length:35},(_,k)=>pt(x,k));
 bend(p,.0029,0xc37d19,5,6);
 let p2=p.map(([x,y,z])=>[x+.0021,y,z+.001]);
 for(let i=0;i<31;i+=2)rod(p2[i],p2[i+1],.00082,0xf1b538,5)
 }
 let tab=(t,u)=>{let y=18+t*4.4,k=floor(y),x=(u-.5)*12+(u<.5?63:0);
 let j=floor(x),a=V(...pt(j,k)).lerp(V(...pt((j+1)%63,k)),x-j),b=V(...pt(j,k+1)).lerp(V(...pt((j+1)%63,k+1)),x-j);let pos=a.lerp(b,y-k);
 pos.z+=.011+.004*sin(PI*u);
 return pos.toArray()};
 grid(39,7,(u,v)=>tab(v,u),0xc2831f,5);
 for(let h of [.06,.94])bend(Array.from({length:24},(_,j)=>tab(h,j/23)),.00161,0xe7bb65,5);
 for(let h of [.109,.891]){let [x,y,z]=tab(.51,h);egg(x,y,z+.006,.012,.012,.0047,0x845127,3)}
 for(let h of [0,1,2])bend(Array.from({length:64},(_,j)=>pt(j,h)),h===0?.0047:.0023,h===1?0xea9e1f:0xb87315,5,5);
 }else if(i!==2){
 drape([[.039,.231],[.076,.227],[.126,.208],[.151,.202],[.186,.191]],belt,.901,.025,12,hero);
 for(let j=0;j<2;j++)bend([[(j===1?.152:-.143),.478,-.046],[.009,.36,-.154],[-.066,.286,-.147],[-.133,.171,-.093]],.0096,j?shirt:belt,5)
 }else for(let j=0;j<6;j++)egg(.011,.122+j*.049,-.132,.007,.008,.005,0xc3ab80,3);
 sweep([[0,.427,.004],[0,.469,.001],[0,.49,-.002],[0,.517,-.009],[0,.551,-.013],[0,.582,-.02],[0,.612,-.023]],[.068,.067,.058,.051,.049,.052,.045],skin,6,31,23,(a,t,r)=>{
 let muscle=.0013*cos(a*3+.63*sin(t*3))+.0026*pow(max(0,cos(a*4.-.73*t)),3)*sin(t*PI);
 return [(r+muscle)*(woman?.867:1.022),(r+muscle)*1.033]});
 if(i===3)run(6167+num,()=>{
 let edge=tone(shirt,.947),fold=drape([[.406,.164],[.433,.151],[.451,.138],[.476,.103],[.497,.083],[.518,.068]],edge,.934,.077,8,hero);
 fold.rotation.z=.13;
 bend([[-.072,.509,.043],[-.086,.478,-.061],[-.046,.419,-.129],[.018,.365,-.146],[.085,.282,-.138]],.0118,tone(shirt,.803),5,7);
 });
 if(kid){
 grid(49,27,(u,t)=>{
 let a=(u-.5)*2.48,b=.178+.078*sin(t*PI);
 return [b*sin(a),.511-.202*t+.097*(1-cos(a))*t+.017*sin(a*6+t*5),(.117+.118*sin(t*PI*.83))*cos(a)+.036+.017*sin(a*4+t*6)]},tone(shirt,.77),5);
 for(let k=0;k<2;k++)bend(Array.from({length:35},(_,j)=>{let a=(j/34-.5)*2.48;return [.174*sin(a),.316+.098*(1-cos(a))+.017*sin(a*6+5)+k*.009,.176*cos(a)+.036+.017*sin(a*4+6)]}),.004,0xb9761a,5)
 }
 if(gala){
 let collar=drape([[.417,.133],[.442,.127],[.465,.114],[.503,.082],[.521,.078]],tone(shirt,.87),.948,.031,6,hero);collar.position.z=-.009;
 for(let j of [-1,1])bend([[.069*j,.503,-.071],[.083*j,.421,-.118],[.022*j,.364,-.163],[-.099*j,.251,-.126]],.0047,0xb98a46,5,6)
 }
 if(kid||i===4){
 let cloth=kid?0xb21611:[0x182948,0x955f39,0xaf9b73,0x253c71][num%4];
 for(let k=0;k<3;k++){
 let loop=drape([[.458+k*.018,.13-k*.008],[.511+k*.019,.146-k*.012],[.55+k*.016,.101-k*.008]],tone(cloth),.91,.066,11,hero);loop.rotation.z=.067*(k-1)
 }
 for(let m=0;m<(kid?2:1);m++){
 let tail=grid(9,56,(u,t)=>[-.023-t*(kid?.704+m*.158:.49),.538-t*.147-.061*sin(t*7+m)+.029*cos(12*t+3*u)+(u-.5)*(.087+.032*sin(t*6)),.113+.131*t+.069*sin(t*10+m)+.043*sin(u*4.+t*11)],cloth,9);
 acts.push(q=>tail.rotation.x=.096*sin(q*3+m))
 }}
 let head=at(0,kid?.574:i===3?.516:.531,-.025,0,()=>{
 headStudy(i,skin,hair,woman,kid,hero);
 if(i===4||opt.wrap){
 let dye=opt.wrap||[0x242c4a,0xbe9866,0xcdbea0,0x2a435d,0x702e23][num%5];
 for(let k=0;k<5;k++){let g=drape([[.149,.096],[.16,.107],[.189,.102],[.201,.087]],k===4?0xbaa17b:dye,1.19,.051,11,hero);g.position.y=k*.017;g.rotation.z=.142*sin(k*4+num*.57)}
 egg(0,.242,0,.093,.045,.108,dye,5);
 if(i==4&&num%3!==1)for(let k=0;k<3;k++)egg(0,.033+k*.014,-.016,.09,.039,.128,tone(dye,.737),5,.173);
 }
 },kid?1.319:1);
 acts.push(q=>{head.rotation.y=(opt.turn||0)+.17*sin(q*1.79+ph)+.058*sin(q*3.71+ph);head.rotation.x=kid?.294+.11*sin(q*5.67):(.018+(opt.tilt||0)+.068*cos(q*1.67+ph)+(job==='bow'?-.132*S(1.22,2.78,q):0));head.rotation.z=.039*sin(q*2+ph)});
 for(let j of [-1,1]){
 let shoulder=[j*(woman?.144:.166),.407,.007],elbow=[j*(.217+.036*sin(j+ph)),.116+j*.024,-.059+.043*sin(ph)],wrist=[j*.224,.014+.07*j*sin(ph),-.283+.019*j];
 if(walk||job==='rest')wrist=[j*.218,-.127,-.091];
 if(kid){elbow=j>0?[.318,.476,-.21]:[-.387,.279,-.053];wrist=j>0?[.351,.716,-.466]:[-.572,.124,-.195]}
 if(job==='lamp'||job==='net'){elbow=[j*.228,.167+j*.024,-.159];wrist=[j*.136,.312+j*.068,-.411]}
 if(job==='raise'){elbow=[j*.251,.531+.036*j,-.213];wrist=[j*.213,.732+.031*j,-.346]}
 if(job==='staff'&&j>0){elbow=[.267,.193,-.163];wrist=[.316,.289,-.416]}
 if(job==='fan'){elbow=j>0?[ .268,.341,-.171]:[-.255,.118,-.001];wrist=j>0?[.261,.503,-.341]:[-.089,.115,-.203]}
 if(job==='haul'){elbow=j>0?[.216,.322,-.243]:[-.212,.179,-.17];wrist=j>0?[.141,.542,-.462]:[.082,.333,-.407]}
 if(job==='prayer'){elbow=[j*.217,.137,-.129];wrist=[j*.024,.381,-.276]}
 if(job==='bow'){elbow=[j*.265,.176,-.171];wrist=[j*.073,.107,-.422]}
 if(job==='point'&&j<0){elbow=[-.31,.538,-.232];wrist=[-.37,.68,-.46]}
 let arm=at(...shoulder,0,()=>{
 let e=elbow.map((v,k)=>v-shoulder[k]),w=wrist.map((v,k)=>v-shoulder[k]),L=(t)=>e.map((v,k)=>v*t),F=t=>e.map((v,k)=>mix(v,w[k],t));
 let short=i===2||i===3&&job==='bow',rolled=i===2;
 const end=short?.017:.87;
 let sleeve=sweep([[-.048*j,.006,-.013],[-.024*j,.008,.003],[0,0,0],L(.15),L(.47),L(.8),L(.947),e,F(.13),F(.38),F(.61),F(.81),F(.86),F(.89)],short?[.048,.063,.072,.074,.069,.066,.057,.053,.047,.045,.035,.029,.029,.03]:[.052,.061,.068,.073,.067,.062,.06,.059,.064,.062,.055,.048,.045,.044],shirt,gala?32:5,hero?28:14,hero?47:19,(a,t,r)=>{
 let wrinkle=.061*sin(9*a+2*sin(t*11.))+.052*sin(48*t+sin(3*a+t*5)*2)+.037*sin(34*t+2*cos(4*a))+.079*sin(75*t+4*cos(2*a+t*5))*exp(-((t-.61)**2)*36);
 if(short&&t>.55)wrinkle=.041*wrinkle+.081*cos(a*2+t*4)+.052*sin(a*3+t*8)+.043*sin(t*15.);
 return [r*(1+wrinkle),r*(1.036+wrinkle),.005*sin(a*7+6*t)]
 });
 if(gala||i===3&&!short){
 let a=sleeve.geometry.attributes;
 for(let k=0;k<a.position.count;k++){
 let t=a.uv.getY(k),d=sin(PI*S(.26,1,t));
 let lo=max(0,(mix(e[1],w[1],S(.49,.94,t))-a.position.getY(k))/.094);
 a.position.setY(k,a.position.getY(k)-min(1,lo)*.11*d);
 }
 sleeve.geometry.computeVertexNormals()
 }
 if(short){
 let a=sleeve.geometry.attributes,pt=a.position;
 for(let k=0;k<pt.count;k++){let t=a.uv.getY(k);if(t>.572){let color=C(skin);a.pigment.setXYZ(k,color.r,color.g,color.b);a.tag.setX(k,6)}}
 sweep([F(.832),F(.921),w],[.029,.027,.028],skin,6,17,9);
 sweep([L(.838),L(.94),e,F(.048),F(.123),F(.177),F(.178)],[.068,.069,.073,.069,.071,.062,.038],tone(shirt,.787),5,32,14,(a,t,r)=>[r*(1+.037*sin(a*6+t*3)),r*(1+.042*cos(4*a+t*16))]);
 }else{
 sweep([F(.81),F(.83),F(.93),F(.948)],[.046,.048,.045,.041],tone(shirt,.79),5,23,7);
 sweep([F(.91),w],[.041,.031],skin,6,14,7);
 }
 hand(w,j,skin,kid?(j===1?'spool':'rest'):walk?'rest':job==='fan'&&j<0?'lamp':job,hero);
 if(kid&&j==1){
 for(let k=0;k<12;k++)place("o",w[0]-.006,w[1]-.033+k*.007,w[2]-.044,.022,.021,.123,0xe2cca5,5,PI*.5);
 rod([w[0]-.019,w[1]-.052,w[2]-.041],[w[0]+.006,w[1]+.074,w[2]-.049],.013,0xc28a61);
 for(let a of [-1,1])egg(w[0],w[1]+.056*a,w[2]-.044,.03,.006,.031,0x834622,1)
 }
 if(job==='fan'&&j>0){
 for(let k=0;k<26;k++){
 let a=(k-12.5)*.081,b=a+.081,p=(a,r,z)=>[w[0]+r*sin(a),w[1]+r*cos(a),w[2]-.04+z];
 let d=.349+.005*sin(k*.72);rod(p(a,.013,0),p(a,d,.003),.00241,0xbd8d5e,1);
 grid(2,8,(u,v)=>p(mix(a,b,u),mix(.113,d,v),.009*sin(u*PI)),k%2?0xd12612:0xe35c22,5)
 }
 }
 if(i==5&&hero&&woman&&j>0)at(w[0],w[1]-.024,w[2]+.013,0,g=>{place('o',0,0,0,.044,.041,.29,0xc3964b,3,1.112);g.rotation.z=.16});
 if(job==='prayer'||i===3&&job==='bow'){
 let a=F(.78);
 for(let k=0;k<21;k++){
 let t=k*TAU/21;
 let pt=[a[0]+.051*sin(t),a[1]+.054*cos(t)*(job==='prayer'?.225:1),a[2]+.052*cos(t)*(job==='prayer'?1:.11)];
 egg(...pt,.0081,.0085,.0082,k%7===0?0x996b2b:0x523522,1)
 }
 }
 if(job==='bow'&&j>0){
 let c=w[0]-.073,d=w[1]+.017,z=w[2]-.046;
 for(let k=0;k<9;k++)place('o',c,d+k*.009,z,.156+k*.004,.146+k*.004,.067,tone(0x986036),1,PI*.5,0,.21*k);
 egg(c,d+.042,z,.166,.052,.157,0x764527,1);
 run(8327+i*432+num*789,()=>{
 if(!geom.has("aster"))surf("aster",6,10,(u,t)=>{
 let r=sin(t*PI)**.6;
 return [(u-.5)*.0197*r,.0067*sin(t*PI)+.012*t*t+.0028*abs(u-.5),.026*t+.007*r]});
 for(let k=0;k<28;k++){
 let a=k*2.39,t=.157*sqrt(k/28),X=c+t*sin(a),Z=z+t*cos(a),Y=d+.068+rnd(.002,.041);
 let petal=pick([0xe28216,0xffa649,0xd2230e,0xffc9aa,0xe7d0a3,0xb3200e]);
 let r=rnd(.614,1.26);
 for(let j=0;j<19;j++)place('aster',X,Y,Z,r,.749*r,r,tone(petal,rnd(.747,1.1)),29,-.721+.037*j,j*2.4+.34*k,.084*sin(j*2.3));
 for(let j=0;j<9;j++)ball(X+.006*cos(j*2.399),Y+.015,Z+.006*sin(j*2.399),.0035,.006,.0038,tone(0xc05c0d),6);
 if(k%3===0)place('aster',X,Y-.018,Z,r*1.84,1.4,r*3.1,tone(0x406828),4,-.211,a)
 }
 });
 // Keep the stochastic stream of the other actors independent of this higher-detail LOD.
 for(let k=0;k<180;k++)rnd();
 }
 if(job==='staff'&&j>0)rod([w[0]-.034,w[1]-1.464,w[2]-.021],[w[0]+.029,w[1]+.712,w[2]-.027],.012,0x593316);
 if(job==='lamp'&&j===1)paper(w[0]-.137,w[1]-.044,w[2]-.053,.132,i==1?0xff5020:0xff9d35,false);
 if(job==='net'&&j>0){
 let cord=(u,v)=>[w[0]-.34+u*.364+(.5-u)*.15*cos(v*7)+.085*sin(5*v+u*3),w[1]-.124+.137*u-v*(.996+.15*u),w[2]-.043-.26*v-.05*sin(u*5+v*3)];
 for(let k=-12;k<=30;k++)for(let m of [-1,1]){
 let line=[];
 for(let j=0;j<=25;j++){let v=j/25,u=(k+m*j*.46)/17;if(u>=0&&u<=1)line.push(cord(u,v))}
 if(line.length>1)bend(line,.0021,tone(0x9b8668),1,4)
 }
 for(let k=0;k<9;k++)egg(...cord(k/8,.01),.016,.023,.016,0xb07442,1,.62)
 }
 });
 acts.push(q=>{arm.rotation.x=walk?j*.286*sin(ph+q*stride*1.44):kid?(j===1?.142:.177)*sin(q*5.67):job==='fan'&&j>0?.164*sin(q*3+ph):job==='prayer'?.067*sin(q*2.16+ph):job==='lamp'?.089*sin(q*1.36+ph):job==='raise'?.019*(1-S(.53,1.998,q))-.789*S(1.78,3.681,q):.067*sin(q*(1.72+j*.13)+ph);arm.rotation.z=(job==='lamp'?.018:.044)*j*cos(q*2.52+ph)+(job==='raise'?-j*.278*S(1.73,3.734,q):0)+(job==='fan'&&j===1?.183*sin(q*2.61+ph):0)});
 if(kid&&j===1||job==='haul')g.userData[j===1?'grip':'follower']=[arm,wrist.map((v,k)=>v-shoulder[k])]
 }
 });
 acts.push(q=>{upper.rotation.z=(kid?-.074:.04*sin(ph))+.017*sin(q*2+ph);upper.rotation.x=lean+(job==='haul'?.147:job==='prayer'?.092:job==='bow'?.083:.042)*sin(q*2.11+ph);upper.rotation.y=walk?.14*cos(q*stride*1.44+ph):.052*sin(q*1.41+ph);upper.position.y=.914+(job==='haul'?.042*sin(q*2.38+ph):0)+(walk?.019*sin(2*(ph+q*stride*1.44)):.006*sin(q*2.5+ph))});
 },scale);
 if(walk)acts.push(q=>grp.position.set(x-q*walk*sin(yaw),y,z-q*walk*cos(yaw)));
 return grp
}

function crag(x,y,z,w,h,d,c,tag=16,n=29){
 let p=rnd(-13,13),a=rnd(-.39,.39),b=rnd(-.56,.56);
 if(!offline)n=Math.max(7,Math.round(.63*n));
 let geo=grid(n,Math.ceil(n*.76),(u,v)=>{
 let s=sin(PI*v),f=cos(TAU*u)*s,g=sin(TAU*u)*s,q=-cos(PI*v);
 let r=1+.51*fbn(f*4.6+p,g*5.1,q*3.1)+.148*fbn(g*12,q*17+p,f*11)+.051*fbn(q*32,f*33,g*34);
 let lift=.14*fbn(f*5.71+p,g*6.3+p,q*2);
 return [x+(f*r+a*q)*w,y+(q*(1+.19*(r-1))+lift)*h,z+(g*r+b*q)*d]},c,tag);
 blacken(geo,(u,v)=>.27+.61*v+.29*fbn(7*v,2*sin(u*TAU),p))
}
function heights(i){
 const water=palette[i][12];
 for(let j=0;j<4;j++){
 let r=106+j*62;
 let peak=(a)=>{let f=fbn(8*cos(a),6*sin(a),j+2.61),g=fbn(33*cos(a)+j,31*sin(a));
 if(i===0)return 1.2+j*2+max(0,-a-.09)*33+S(.25,.67,a)*(.19*r)+f*9+g*3.6+.83*fbn(187*cos(a),173*sin(a),j);
 if(i===4)return 4.91+3.1*j+12.7*f+7.1*g+5.71*pow(abs(cos(8*a+j)),3.7)+1.3*fbn(239*cos(a),271*sin(a),j);if(i===2)return 8.5+1.6*j+f*8+g*4;return (i===5?13:22)+r*(.1+.1*f)+f*18+g*8};
 let g=grid(offline?1128:428,offline?39:21,(u,v)=>{
 let a=(u-.5)*TAU,x=sin(a),z=-cos(a),p=peak(a),k=fbn(x*23,z*21,v*4.7+j);
 let d=r+v*23+15*k+10*sin(a*9+j);
 let y=water-5+v*(p+5)+3.3*k;
 return [x*d,y,z*d]},[0x263f48,0x69292a,0x46685e,0x274c37,0x835336,0x302742][i],16);
 blacken(g,(u,v)=>.57+.69*v)
 }}
function meadow(){
 let floorY=(x,z)=>.056*sin(2.48*x+z)+.018*cos(4*x-z*2)-.23*max(0,-z-1.05);
 grid(96,63,(a,b)=>{let x=a*14-7,z=b*7-3;return [x,floorY(x,z),z]},0x596021,2);
 let p=[],uv=[],ind=[],cols=[],spikes=[];
 for(let j=0;j<36700;j++){
 let x=rnd(-3.5,3.5),z=rnd(-2.78,2.1),a=rnd(.1,TAU),r=rnd(.002,.009),y=floorY(x,z)-.012;
 let lush=.94+.42*sin(x*2.6+z)+.21*sin(z*5.03+x*1.32)+.18*fbn(x*3,z*2);
 let h=rnd(.091,.354)*(lush+.157*cos(x*9.751+z*6.11)+.113*sin(z*9+x*3)),k=rnd(-.12,.087);
 let dry=rnd()<.136;
 if(dry){h*=1.33;r*=.54}
 let c=C(pick(dry?[0xb98b3a,0xcfa951,0xdeb363]:[0x688d26,0x66862b,0x2a5826,0x5b7e1b,0x88822d,0x88a637])).multiplyScalar(rnd(.48,1.36)),v=p.length/3;
 let tip;
 for(let m=0;m<=3;m++)for(let sign of [-1,1]){
 let t=m/3,xx=x-k*t-h*.386*t*t,zz=z+.16*t*sin(a),w=r*(1-.982*t*t);
 p.push(xx+w*cos(a)*sign,y+h*t,zz+w*sin(a)*sign);uv.push(.5+.5*sign,t);
 let f=.176+.89*t;cols.push(c.r*f,c.g*f,c.b*f);
 if(m===3)tip=[xx,y+h,zz];
 }
 for(let m=0;m<3;m++,v+=2)ind.push(v,v+1,v+2,v+1,v+3,v+2);
 if(dry&&j%5===0){
 let [xx,yy,zz]=tip;
 spikes.push([[[xx,yy,zz],[xx-.021,yy+.06,zz],[xx-.064,yy+.106,zz]],rnd(.002,.006),tone(0xcd9147)]);
 }
 }
 let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();let blades=mesh(g,leaf,8);g.attributes.pigment.array.set(cols);
 let heads=fibres(spikes,8,4);
 if(heads){let uv=heads.geometry.attributes.uv;for(let k=0;k<uv.count;k++)uv.setY(k,1+.17*uv.getY(k))}
 surf('poppy',10,9,(u,v)=>{
 let r=.006*(.19+.94*v)*sin(u*PI);
 return [(u-.5)*.029*(.26+.74*v)*sin(PI*v*.801),.007*v+.013*v*v+.005*sin(9*u)*v+.009*(u-.5)**2,.028*v+r+.006*sin(PI*v*1.6)]});
 for(let j=0;j<864;j++){
 let x=rnd(-3.32,3.27),z=rnd(-2.7,1.648),y=floorY(x,z),h=rnd(.119,.45),r=rnd(.35,1.18),a=rnd(0,TAU),c=pick([0xd53212,0xba1d0c,cream,0xe6a112,0xfff0c7,0x77529a]);
 if(hypot(x+.44,z)<.36||z>.4&&abs(x)<.672)continue;
 rod([x+.086,y-.028,z],[x,y+h,z],.0016,0x577324,34);
 for(let k=0;k<6;k++){let f=a+TAU*k/6;place('poppy',x,y+h,z,r*.811,r*.823,r*.783,tone(c),21,rnd(-.271,.49)-.32*sin(a+1.171),f,.21*sin(2*a))}
 ball(x,y+h+.003,z,r*.0058,r*.0043,r*.0058,c===cream?gold:dark,21);
 }
}
function flock(n,range=1){
 for(let j=0;j<n;j++){
 let x=rnd(-23,19)*range,y=rnd(-1.47,7.48),z=rnd(-39,-11)*range,a=rnd(0,TAU),c=ix===3?0x27261f:0xded8c4;stat.birds++;
 let g=at(x,y,z,rnd(-.97,.68),()=>{
 ball(0,0,0,.139,.038,.044,c);ball(.114,.016,0,.041,.036,.039,c);
 rod([.137,.016,0],[.199,.009,0],.012,0xc09237,1,'t');
 for(let m of [-1,1]){
 let wing=at(0,0,0,0,()=>{
 grid(7,16,(u,t)=>[-.143*u*(1-t)+.061*sin(t*PI)-.096*t*t,.121*sin(t*PI)-.067*t*t+.029*sin(u*PI)*(1-t),m*t*.536],c,5);
 for(let k=0;k<4;k++)ball(-.073+k*.023,-.022,.49*m,.011,.012,.081,0x342d2a,5,m*.72,m*.28)
 });
 acts.push(q=>wing.rotation.x=m*(.43*sin(q*3.27+a)+.12))
 }},rnd(.71,1.24));
 acts.push(q=>{g.position.x=x+q*2.43;g.position.y=y+.37*cos(q*2.04+a)})
 }}
function copse(x,y,z,h,tree=false){
 if(!geom.has('sprig'))surf('sprig',3,4,(u,v)=>[(u-.5)*.61*sqrt(sin(PI*v)),v,.17*sin(v*PI)+.26*abs(u-.5)]);
 let c=pick([0x304521,0x374820,0x3e5522,0x5b6126,0x293b1e]);
 if(tree)rod([x,y,z],[x+.03*h,y+.81*h,z],h*.034,wood,1,'t');
 for(let j=0;j<(tree?139:46);j++){
 let a=rnd(0,TAU),p=rnd(.024,1),r=tree?.093:.61;
 let d=h*r*rnd(.22,1)*sin(p*PI)**.58;
 let xx=x+cos(a)*d,zz=z+sin(a)*d,yy=y+h*(.09+p*.83);
 let q=h*(tree?.076:.337);
 for(let k=0;k<3;k++)place('sprig',xx,yy,zz,q,q,q,tone(c),4,rnd(-.68,.91),a+k*2.17,rnd(-1.2,1.2))
 }
}

function boatBreak(x,y,z,l,a,width,rx=0){
 // A hollow bow wave parts at the stem. Turbulent water trails behind the transom.
 const wake=at(x,y,z,a,()=>{
  for(let m of [-1,1]){
  grid(76,9,(u,v)=>{
   let run=.497-u*1.85,swash=(.01+.027*sin(PI*u)+.117*u*u)*(.91+.29*sin(31*u+x)+.21*sin(72*u+z));
   let flank=width*sqrt(max(0,1-pow(2*run,2)))+.086*pow(u,1.53);
   let r=max(flank,width*(1.-exp(-u*8.))+.236*pow(u,1.53));
   let fringe=r+swash*(v-.25)+u*.012*sin(19*u+v*3.71)+.0031*cos(61*u+v+z);
   return [run,.004+m*.0002,m*fringe]
  },0xd3f0e5,33)
  }
 },l);
 wake.userData.foam=true;
 acts.push(t=>{wake.position.x=x+t*rx*cos(a);wake.position.z=z-t*rx*sin(a)})
}
function cutter(x,y,z,l,a,c,fast=false){
 stat.boats++;
 let wid;let g=at(x,y,z,a,()=>{
 let beam=rnd(.107,.163),aft=rnd(-.21,-.06),f=rnd(.691,1.01);
 wid=beam;let hull=(u,v)=>{let t=u*2-1;return [t*.5,.054+t*t*.063-.124*sin(v*PI),cos(PI*v)*beam*pow(sin(u*PI),.73)]};
 grid(25,12,hull,pick([0x642c19,0x314448,0xe6daba,0xc27235]),1);
 for(let s of [0,1]){
 for(let j=0;j<18;j++)rod(hull(j/18,s),hull((j+1)/18,s),.006,0xd6ae74,1)
 }
 box(0,.048,0,.72,.015,beam*1.381,0x916d41,1);box(.121,.077,0,.18,.052,beam*1.05,0xcbb892,1);
 rod([aft,.051,0],[aft,f+.034,0],.0071,wood,1);
 if(!fast){
 if(ix===0){
  let pennant=sin(z*1.79)>.03?0xaa3614:0x173d52;
  grid(3,11,(u,v)=>[aft-.193*v,f+.014-.073*u*(1.-.84*v)-.031*v,.023*v*sin(11*v+x)],pennant,35);
  let dressing=sin(z*3.17);
  if(dressing>.216)for(let k=0;k<5;k++){
   let t=.109*k-.232;
   rod([t,.063,-beam*.774],[t,.119,-beam*.774],.0029,wood);
   if(k>0)rod([t,.119,-beam*.774],[t-.109,.119,-beam*.774],.0027,linen)
  }
 }
 for(let k of [-1,1]){
 rope([.483*k,.113,0],[aft,f,0],.006,.0019,linen,1,8);
 let b=.46*k-aft,lo=.13+rnd(0,.11),sail=k>0?c:(ix===2&&x<0?0xe39851:0xe8d9b9);
 let sailPt=(u,v)=>{let t=u*(1-v),x=aft+b*t;return [x,lo+v*(f-lo-.012)+.036*t-.029*sin(u*PI)*(1-v), .049*sin(PI*v)*sin(PI*u*.701)+.089*sin(PI*u)*(1-v)+.102*t+.0031*sin(67*v+u*5)*sin(u*PI)]};
 let linenPanel=grid(19,32,sailPt,sail,19);
 if(ix===0&&sin(x*1.57+z)>.31){
 let c=C(cos(z*4.)>.17?0x214e5c:0xae381c);
 patch(linenPanel,(a,j,u,v)=>{if(v>.212&&v<.274||v>.299&&v<.324)a.pigment.setXYZ(j,c.r,c.g,c.b)})
 }
 for(let j=0;j<6;j++)bend(Array.from({length:9},(_,k)=>sailPt(k/8,j/6)),.00138,0xb8a789,19,4);
 for(let j=0;j<4;j++){
 let t=j*.14-.25;box(t,.069,beam*.49*k,.096,.059,.026,0x60321b,1);box(t,.081,beam*.512*k,.079,.023,.031,0x222121,14)
 }
 rope([0,.093,k*beam],[aft,f*.85,0],.004,.00146,0xc2b492,1,9)
 }
 }else{
 box(-.124,.093,0,.33,.111,.162,0xd5cbb2,1);box(-.124,.129,0,.336,.034,.17,0x16454c,14)
 }
 if(!fast&&ix===2||ix===0&&l>4.46){
  run(floor(19723+l*572),()=>{
    let s=1/l;
    actor(-.267,.038,-beam*.422,rnd(-2.9,-.9),{scale:s*.8,job:'watch',tilt:rnd(-.28,.114),lean:-.214,color:pick([0xe2caa4,0x6c3015,0x325264]),woman:false});
    rope([-.327,.164,-beam*.619],[aft,f*.54,0],.032,.00128,0x926142,1,9);
    rod([-.416,.083,-beam*.377],[-.326,.262,-beam*.324],.008,0x6c3617)
   })
 }
 },l);
 if(ix!==5)boatBreak(x,y,z,l,a,wid,.146);
 acts.push(t=>{g.position.set(x+t*.146*cos(a),y+.039*sin(t*1.78+z),z-t*.146*sin(a));g.rotation.z=.029*sin(1.94*t+x);g.rotation.x=.079*sin(1.71*t+z)})
}
function beacon(x,y,z,scale=1){
 stat.buildings++;
 fixed(x,y,z,.13,()=>{
 let stone=0xdfcab4;
 place('d',0,.25,0,2.31,1.035,2.31,0x65584e,2);
 lathe(0,0,0,[[.68,1.58],[1.03,1.52],[1.35,1.42],[4.88,1.174],[7.2,.973],[7.52,1.01],[7.61,1.23],[7.832,1.34]],stone,2,1,0,43);
 for(let k=0;k<2;k++)lathe(0,0,0,[[2.22+k*3,1.405-.209*k],[3.37+3*k,1.323-.209*k]],0x86402e,2,1,0,43);
 place('d',0,7.89,0,1.402,.214,1.402,0x303132,1);
 place('d',0,8.61,0,.611,1.24,.611,0xff9b35,11);
 for(let j=0;j<15;j++){
 let a=TAU*j/15;
 rod([.87*sin(a),7.98,.87*cos(a)],[.87*sin(a),9.3,.87*cos(a)],.026,0x2a2521,3);
 rod([.691*sin(a),7.99,.691*cos(a)],[.691*sin(a+.41),9.23,.691*cos(a+.41)],.012,0x9c7857,3)
 }
 place('d',0,9.33,0,1.063,.186,1.063,dark,1);
 place('r',0,9.824,0,1.121,.95,1.121,0x557363,3);
 rod([0,10,0],[0,11.28,0],.031,dark);
 for(let j=0;j<21;j++){
 let a=j*TAU/21,b=a+TAU/21;
 rod([1.33*sin(a),7.96,1.33*cos(a)],[1.33*sin(a),8.58,1.33*cos(a)],.023,0x312628);
 rod([1.33*sin(a),8.58,1.33*cos(a)],[1.33*sin(b),8.58,1.33*cos(b)],.031,dark);
 if(j%2===0)rod([.821*sin(a),7.98,.821*cos(a)],[.821*sin(a),9.37,.821*cos(a)],.043,dark);
 }
 for(let j=0;j<3;j++){
 let y=j*1.81+2.13,z=1.401-.142*j;
 box(.061,y,z,.378,.817,.167,0x152024,1,.072);
 box(.061,y,z+.097,.347,.756,.061,0x141d21,0,.072);
 box(.061,y-.416,z,.537,.095,.389,0x7f6145,2);
 for(let h of [-1,1])box(.061+.19*h,y,z+.055,.051,.889,.156,0xcfb18b,2,.072);
 for(let h of [-1,1])box(.061,y+h*.189,z+.132,.372,.026,.042,0x856344,1);
 bend(Array.from({length:15},(_,n)=>[.061+.186*cos(n*PI/14),y+.34+.19*sin(n*PI/14),z+.067]),.064,0xdbc8ac,2)
 }
 for(let h of [1.113,7.61,7.75,9.26]){
 let r=h===1.113?1.52:h===7.61?1.227:h===7.75?1.352:1.114;
 place('o',0,h,0,r,r,.83,0x483924,1,PI/2);
 }
 egg(0,10.32,0,.099,.187,.096,0x866034,3);
 rod([-.396,10.94,0],[.591,10.94,0],.027,dark,3);
 },scale)
}
function coast(){
 meadow();heights(0);
 const sea=-13.4;
 for(let j=0;j<10;j++)for(let k=0;k<10;k++){
 let x=-8.36-k*5.46+j*.11+1.21*sin(j*.735),z=-29.7-j*5.06+rnd(-.63,.63),d=rnd(3.51,4.986),w=rnd(4.06,5.328);
 let y=sea-3.4+1.32*k+.522*j+rnd(-1.42,1.12);
 if(k===0&&j<2)continue;
 townHouse(x,y,z,w,d,rnd(4.72,9.74),rnd(-.34,.17),j<7&&k<4?1:0);
 if(k<7)crag(x,y-4.6,z,4.91,6.116,4.1,tone(0x796050),16,12);
 if(k<5)copse(x+2.83,y+1.91,z+1.74,rnd(3.31,8.35),true)
 }
 for(let j=0;j<28;j++){
 let t=j/27,x=-23+27.8*t,z=-24-14.6*t*t;
 crag(x,sea-1.31,z,rnd(1.75,3.7),rnd(2,4.03),rnd(1.65,3.62),tone(0x5c4e43),16,22);
 if(j>11)box(x,sea+.58,z,1.79,1.54,2.15,0xa08a71,2,0,.83)
 }
 beacon(4.51,sea+1.85,-38.06,.773);
 run(816,()=>{
 for(let k=0;k<53;k++){let a=rnd(0,TAU),r=rnd(1.3,4.8),size=rnd(.52,1.44);
 crag(4.51+cos(a)*r,sea+2.01-.52*r,-38.06+sin(a)*r,size,size*.91,size,tone(0x615748),16,24)}
 for(let j=0;j<13;j++){box(2.94-.267*j,sea+2.34-.147*j,-37.91+j*.31,1.86,.427,.752,0x826957,2,0,-.671)}
 });
 for(let j=0;j<24;j++){
 let d=rnd(-88,-29),x=13.1+(-d-28)*.32+rnd(.085,6);
 let ht=rnd(2.26,8.2);
 crag(x,sea-1.16,d,rnd(2.2,6.94),ht,rnd(3.54,7.2),tone(0x6c5f4e),16,53);
 }
 run(8921,()=>{
 let flotilla=[[9.61,-45,4.07,.27],[15.18,-54.87,4.69,-.768],[19.02,-72.01,6.13,.38],[4.51,-69,3.72,-1.211],[2.17,-53.2,5.11,1.206],[10.54,-33.14,3.84,-.489],[11.13,-49.2,3.31,.816],[8.48,-78.51,5.7,-.87],[-2.23,-58,3.82,.97],[6.27,-43.6,2.04,-.351],[-1.8,-46.33,3.61,-.21],[12.79,-82,3.11,.87],[8.83,-59.43,2.27,.57],[17.89,-92.56,5.57,.96],[7.81,-93.47,4.17,-1.37],[23.71,-88.26,4.29,.74]];
 for(let [x,z,l,a] of flotilla)cutter(x,sea,z,l,a,pick([0xe9dbbf,0xcc5020,0xfaecd4,0xd3c099]),l<3.6)
 });
 for(let j=0;j<22;j++){let x=rnd(-6.51,18.7),z=rnd(-79,-26);
 if(x<0&&z<-31||hypot(x-4,z+38)<5.8)continue;
 rnd();rnd();rnd();let fast=rnd()<.27;for(let j=0;j<(fast?4:6);j++)rnd()
 }
 flock(14);
 run(1937,()=>{
 for(let j=0;j<3261;j++){
 let x=rnd(-1.73,1.94),z=rnd(.015,1.08),r=rnd(.027,.18);
 let h=rnd(.106,.363)*(.89+.68*fbn(x*1.37,3.6*z)+.25*cos(x*6.9));
 let c=pick([0x576a26,0x677623,0x899c39,0x6f632d,0xd5a855]);
 let p=(u,v)=>[x-r*v*v+.0048*(u-.5)*2*(1-v),.049*sin(x*3.1+z)-.036+v*h,z-.037*v+.0018*cos(u*3.1)];
 grid(1,5,p,c,8)
 }
 });
 let kid=actor(-.412,-.041,-.199,-.352,{kid:true,hero:true,skin:0xd58a60});
 let line=grid(1,39,(u,v)=>[u,v,0],0xffdfa2,5);line.userData.live=true;line.frustumCulled=false;
 acts.push((q,t,x,y,z)=>{
 let [arm,local]=kid.userData.grip;
 let p=arm.localToWorld(V(...local).add(V(0,.056,-.044))),panel=worlds[0].panel;
 let end=panel.localToWorld(V(0,-.386,.54)),data=line.geometry.attributes;
 for(let j=0;j<data.position.count;j++){
 let v=data.uv.getY(j),a=p.clone().lerp(end,v);a.y-=(.167+.059*cos(q*4.62))*sin(v*PI);a.x+=.0063*(j%2-.5)-.086*sin(v*PI);
 data.position.setXYZ(j,...a.toArray())
 }data.position.needsUpdate=true;line.geometry.computeVertexNormals()
 });
}

function paper(x,y,z,r,c=0xd9320f,dangle=true){
 stat.lanterns=(stat.lanterns||0)+1;
 let g=at(x,y,z,0,()=>{
 let round=(ix===1?1.013:1.21)*(dangle?1+.127*sin(x*1.671+z*2.851):1);
 if(!geom.has('lamp'))surf('lamp',26,37,(u,v)=>{
 let a=TAU*u,p=(v-.5)*2.38,r=cos(p)*(.986+.014*cos(v*PI*36));return [r*sin(a),sin(p)*1.166,r*cos(a)]});
 place('lamp',0,0,0,1,round,1,c,11);
 for(let j of [-1,1]){
 let b=j*1.071*round;
 place('d',0,b,0,.456,.166,.456,0x4f2114,1);
 place('d',0,b+j*.091,0,.42,.024,.42,0xb67a34,3);
 }
 for(let k=-6;k<=6;k+=2){let b=k*.158;
 place('o',0,1.16*round*sin(b),0,cos(b),cos(b),.42,0x7d3818,5,PI*.5)}
 if(dangle){
 rod([0,1.026*round,0],[0,1.681,0],.019,0x473024);
 for(let m=-1;m<=1;m++)rod([0,-1.06*round,0],[m*.062,-1.93,.03*m],.035,0xad421c,5,'t');
 }
 },r);
 if(dangle){let phase=rnd(0,TAU);acts.push(t=>{g.rotation.z=.106*sin(t*2+phase);g.position.x=x+1.681*r*sin(g.rotation.z);g.position.y=y+1.681*r*(1.-cos(g.rotation.z))})}
 return g
}
function lanternDistrict(){
 heights(1);
 for(let j=0;j<7;j++)for(let m of [-1,1])townHouse(m*(5.2+rnd(-.194,.126)),0,3.2-j*5.5,rnd(5.01,5.43),4.31,rnd(5.84,9.43),-PI*.5*m,j<4?1:0);
 for(let k=0;k<4;k++)townHouse(-4.81+k*3.33,-.15,-31,4.63,4.4,rnd(9.44,17.62),0);
 for(let j=-10;j<53;j++)for(let k=-5;k<=5;k++){
 let t=k*.694+(j%2)*.347,z=.514*(-j);
 box(t,-.113+rnd(-.007,.006),z,rnd(.667,.691),.238,rnd(.494,.512),tone(pick([0x785040,0x664838,0x815043,0x9c6652])),25,0,rnd(-.016,.016))
 }
 box(0,-.184,-12.3,7.6,.28,39,0x3e3131,16);
 for(let k=0;k<13;k++){
 let z=3.8-2.46*k,y=rnd(4.17,6.3);
 rope([-3.5,y,z],[3.5,y,z],.774,.011,wood);
 for(let j=-4;j<=4;j++){
 let x=.704*j;let r=rnd(.187,.309);
 paper(x,y-.774*cos(PI*x/7)-1.681*r,z,r,pick([0xbc1209,0xce2809,0xf15c21,0xd52c07]))
 }}
 for(let k=0;k<4;k++)for(let m of [-1,1]){
 let x=m*2.343,z=.61-k*4.44;
 for(let y of [.18,.67,.816])box(x,y,z,.824,.076,3.49,0x60321e,1);
 for(let j of [-1,1])rod([x,.014,z+1.67*j],[x,3.69,z+1.67*j],.041,wood);
 grid(33,15,(u,v)=>[x+m*(.691-1.42*v),3.31-.46*v-.186*sin(v*PI)-.086*sin(u*PI)+.016*cos(76*u),z+(u-.5)*4.48],pick([0xa2311a,0x8d1b14,0x611613]),5);
 for(let j=0;j<7;j++){
 let h=rnd(.187,.437),r=rnd(.104,.182);
 lathe(x+rnd(-.22,.2),.86,z+j*.438-1.33,[[0,r*.57],[h*.24,r*.87],[h*.68,r],[h*.84,r*.56],[h,r*.69]],pick([0x356259,0x7c341c,0x92533b,0x507376]),3,1,.019,19)
 }
 rod([x,3.165,z-2.23],[x,3.165,z+2.23],.029,0x642712);
 for(let j=0;j<5;j++){
 let Z=z+j*.68-1.39,Y=2.496+rnd(-.191,.12);
 rod([x,3.165,Z],[x,Y+1.67*.242,Z],.0089,0x512722);
 paper(x,Y,Z,.242,pick([0xd52612,0xf15726,0xb6170e]));
 }
 }
 actor(-.817,0,-.031,-1.48,{hero:true,woman:true,job:'lamp',color:0x2c8590,turn:-.357,tilt:-.243,lean:-.047});
 actor(1.164,0,-.89,1.43,{hero:true,job:'bow',color:0x624464,tilt:-.254});
 actor(-.934,0,-2.69,-.719,{hero:true,woman:true,job:'fan',tilt:.29,turn:.24,color:0x1b5ea8});
 actor(1.099,0,-3.651,-.253,{woman:true,walk:.457,job:'rest',color:0x176e98});
 for(let j=0;j<11;j++)actor(pick([-1,1])*rnd(.68,1.51),.002,-6.13-j*.872,rnd(-.54,.53),{walk:j%3?.56:0,woman:j%2===0,job:j%3?'rest':'lamp'});
 run(553871,()=>{
 for(let m of [-1,1])for(let j=0;j<5;j++){
 let x=m*1.988,z=1.44-j*3.91;
 for(let k=0;k<8;k++){
  let Z=z+(k%4)*.247,X=x+m*.193*floor(k/4),r=rnd(.076,.111);
  lathe(X,.843,Z,[[0,r*.62],[r*.42,r],[r*.731,r*.927],[r*.86,r],[r*.89,r*.87],[r*.473,r*.61],[r*.316,0]],tone(pick([0x613138,0x426256,0xad903c,0x602d24])),3,1,.023,28);
  if(k%2)for(let n=0;n<15;n++){
   let X1=X+rnd(-.05,.06),Z1=Z+rnd(-.05,.06),Y=.83+r+rnd(-.016,.013);
   egg(X1,Y,Z1,.017,.01,.023,tone(pick([0xa84926,0x7f270d,0xd29131])),2,0,n*2.49)
  }
 }
 for(let k=0;k<6;k++){
  let t=z-k*.489;
  let y=rnd(2.51,2.72);
  rod([x,2.909,t],[x,y,t],.0068,0x674336);
  rod([x,2.909,t],[m*2.343,3.165,t],.014,0x81421e);
  egg(x,y,t,.018,.026,.018,0xbd7f28,3);
  for(let j=0;j<6;j++){
   let a=j*.173-.467;
   rod([x,y,t],[x+.081*m,y-.148,t+a*.1],.0047,0xb78347);
   for(let k=0;k<5;k++)rod([x+.06*m,y-.148,t+a*.1],[x+.111*m,y-rnd(.268,.406),t+a*.124+k*.002],.0024,0xb03619,5)
  }
 }
 for(let k=0;k<3;k++){
  let X=x+.253*m,Z=z-.44*k;
  box(X,.478,Z,.611,.451,.386,tone(0x6f3a1a),1);
  for(let n=0;n<4;n++)box(X-.293*m,.341+n*.094,Z,.086,.081,.393,tone(0x583219),1)
 }
 }
 });
 for(let k=0;k<37;k++){
 let x=rnd(-2.61,2.61),y=rnd(-.1,4.2),z=rnd(-8.4,.73),r=rnd(.001,.009);
 let b=at(x,y,z,0,()=>ball(0,0,0,r,r*1.32,r,0xff9421,11));acts.push(t=>b.position.set(x+.17*sin(t*1.32+z),y+.21*t,z+.24*cos(y+t)))}
}

function palmTree(x,y,z,h,dense=false){
 let tilt=rnd(-.37,.36),shift=rnd(-.17,.12);
 let p=t=>[x+tilt*h*t*t,y+t*h,z+shift*h*t*t];let top=p(1);
 sweep([p(0),p(.32),p(.71),p(1)],[.027*h,.017*h,.015*h,.014*h],0x66422d,1,9,10);
 if(!geom.has('palmLeaf')){
 surf('palmLeaf',2,4,(u,v)=>[(u-.5)*.079*sqrt(sin(v*PI)),.11*sin(v*PI)-.47*v*v,v]);
 // Each row alternates between a long pinna and a notch near the rachis.
 surf('palmFan',2,35,(u,v)=>{let w=(u-.5)*.41*sqrt(sin(v*PI))*(Math.round(v*35)%2?.19:1);return [w,.26*sin(v*PI)-.25*v*v-.45*abs(w),v+.54*abs(w)]})
 }
 for(let k=0;k<14;k++){
 let a=k*2.399,r=rnd(.294,.517)*h,tilt=rnd(-.51,.62),clr=tone(pick([0x345b21,0x587522,0x234925,0x406322]));
 if(!dense)place('palmFan',...top,r,r,r,clr,4,tilt,a);
 else{
 let pt=(t,m=0)=>[top[0]+r*(sin(a)*t+m*cos(a)),top[1]+r*(-tilt*t+.29*sin(t*PI)-t*t*.29-abs(m)*.4),top[2]+r*(cos(a)*t-m*sin(a))];
 strand([pt(0),pt(.29),pt(.69),pt(1)],r*.0093,0x536224,4,5,9);
 for(let b=0;b<19;b++)for(let m of [-1,1]){
 let t=.074+b*.047,d=r*.23*sin(PI*(t+.011))**.51;
 place('palmLeaf',...pt(t),d,d,d,tone(clr),4,.05+t*.52+tilt*.69,a+m*(1.17-.43*t),m*.83)
 }
 }}
}
// Emergent bank over a submerged reef. The same elevation function seats the vegetation.
function island(x,z,w,h,d,trees){
 let sea=-.52,k=rnd(1,10);
 function pt(a,t){
 let r=1-t,dx=r*cos(a),dz=r*sin(a),f=fbn(4*dx+k,5*dz),j=fbn(9*dx,9*dz,k);
 let swash=1+.17*f+.138*sin(a*3+k)+.053*j;
 let y=sea-8*(1-S(0,.21,t))-.46+1.29*S(.19,.49,t)+h*S(.39,.97,t)*(1+.26*f+.26*j)+.21*j;
 return [x+dx*w*swash,y,z+dz*d*swash]}
 let g=grid(183,91,(u,t)=>pt(u*TAU,t),0xb9966a,27);
 patch(g,(a,k,u,v)=>{let c=rgb(0xbca075,0x254129,S(.405,.543,v+.087*fbn(14*u,v*11)));a.pigment.setXYZ(k,c.r,c.g,c.b)});
 for(let j=0;j<39;j++){
 let [X,Y,Z]=pt(rnd(0,TAU),rnd(.39,.87)),r=rnd(.04,.226)*w;
 crag(X,Y-.61,Z,r,r*rnd(.7,1.82),r*rnd(.76,1.34),pick([0x4e5246,0x544a3e,0x394133]),16,z>-36?41:21);
 }
 for(let j=0;j<trees;j++){
 let [X,Y,Z]=pt(rnd(0,TAU),rnd(.324,.621));
 palmTree(X,Y-.147,Z,rnd(2.36,4.47),j%3===0&&z>-35)
 }
 for(let j=0;j<(z>-35?183:62);j++){
 let [X,Y,Z]=pt(rnd(0,TAU),rnd(.41,.882));crown(X,Y-.253,Z,rnd(1.17,3.43),z>-35?59:32)
 }
}
function crown(x,y,z,r,n){
 if(!geom.has('crown'))surf('crown',offline?2:1,offline?5:3,(u,v)=>[(u-.5)*sin(PI*v)**.63*.613,.59*v+.23*sin(v*PI)+.16*abs(u-.5),v*.75]);
 let clr=pick([0x52661a,0x253c16,0x233914,0x254729,0x3d6023]);
 for(let k=0;k<n;k++){
 let a=rnd(0,TAU),b=rnd(-.57,1),t=r*.47*sqrt(1-b*b),h=r*rnd(.126,.283);
 let X=x+t*sin(a),Y=y+r*.63+r*b*.43,Z=z+t*cos(a),c=tone(clr,.72+.56*b);
 place('crown',X,Y,Z,h,h,h,c,4,rnd(-.266,.87),a,rnd(-1.29,.75))
 if((offline||ix!==3)&&k%2==0){place('crown',X,Y,Z,h*.9,h*.9,h*.9,c,4,.38,a+1.7,.43);place('crown',X,Y,Z,h*.91,h*.91,h*.9,c,4,-.15,a-1.79,-.38)}
 }
}
function catchFish(x,y,z,s,a,m){
 fixed(x,y,z,a,()=>{
 let skin=pick([0x405977,0x565947,0x364b51,0x435652]);
 let path=[[-.01,0,-.212],[0,0,-.182],[.007,.007,-.09],[.009,.001,.014],[-.007,0,.113],[-.016,.005,.172]];
 let g=sweep(path,[.005,.028,.043,.04,.022,.008],skin,28,14,17,(a,t,r)=>[r,r*.688]);
 patch(g,(a,k,u,v)=>{let c=rgb(skin,0x939989,S(-.012,.017,a.position.getX(k)*m));a.pigment.setXYZ(k,c.r,c.g,c.b)});
 for(let j of [-1,1])grid(3,5,(u,v)=>[-.016+j*.051*v,.006+.006*sin(v*PI),.147+v*.053+.033*u],skin,28);
 egg(-.004,.021,-.164,.009,.0046,.009,0xddc193,3);egg(-.004,.025,-.164,.0058,.004,.0062,0x111017,3);
 strand([[-.022,.011,-.116],[.011,.031,-.12],[.029,.011,-.14]],.002,0x573925,1);
 grid(4,5,(u,v)=>[.014*v,.026+.008*sin(v*PI),-.112+v*.078+u*.024*(1-v)],0x687969,28);
 },s)
}
function lagoon(){
 heights(2);
 let reef=grid(268,242,(u,v)=>{
 let x=(u-.5)*153,z=v*131-87,k=fbn(x*.127,z*.127);
 return [x,-5.38+2.31*k+1.4*sin(x*.184+z*.212)+.796*fbn(x*.54,z*.51),z]},0xdec484,27);
 patch(reef,(a,k,u,v)=>{
 let x=a.position.getX(k),z=a.position.getZ(k),r=fbn(x*.41,z*.36);
 let c=rgb(0xe7c785,0x174542,S(-.17,.188,r));
 a.pigment.setXYZ(k,c.r,c.g,c.b)
 });
 for(let j=0;j<9;j++){
 let x=j<2?[-18.36,17.93][j]:rnd(-51,57),z=j<2?[-17,-12.09][j]:rnd(-74,-41);
 island(x,z,rnd(8.34,12.44),rnd(3.16,10.89),rnd(9.71,14.56),j<2?28:12)
 }
 let fleet=[[-6.6,-4.1,5.3,-.84],[-10.82,1.5,5.2,.35],[7.45,1.93,4.96,1.11],[3.84,-10.3,4.13,-1.94],[-3.52,-14.04,6.15,.12],[4.14,-18.4,4.34,-1.42],[-1.08,-24,5.1,1.33],[6.02,-28,4.96,.98],[-8.41,-28,5.36,-.71],[-2.371,-32,4.74,.821]];
 for(let [x,z,l,a] of fleet)cutter(x,-.52,z,l,a,pick([0x9e2a14,0xc64b21,0xbe3b1e,0xdd6533]));
 stat.boats++;
 boatBreak(0,-.52,0,11.1,PI*.5,.141);
 for(let m of [-1,1]){
 let beam=(z)=>1.56*sqrt(max(0,1-(z/5.59)**2));
 for(let k=0;k<9;k++){
 grid(59,4,(u,v)=>{
 let z=11.18*(u-.5),a=(v+k)/9,r=beam(z);
 return [r*m*(1-.46*a*a),.352+.46*(z/5.59)**2-a*1.29,z]},k===1?0x18858b:k===2?0xecc696:k>6?0x923323:tone(0x6b391d),1)}
 for(let l=0;l<3;l++)bend(Array.from({length:23},(_,j)=>{let z=-5.56+j*11.12/22;return [beam(z)*m,.356+.46*(z/5.59)**2-.224*l,z]}),l?.021:.061,l?0xb2a07f:wood,1,7);
 for(let k=0;k<14;k++){
 let z=k*.71-4.71,x=beam(z)*m;
 rod([x*.971,.001,z],[x,.32+.46*(z/5.59)**2,z],.046,wood)
 }
 }
 for(let k=-10;k<=10;k++){
 let x=k*.14;
 box(x,-.051,0,.136,.105,10.9*sqrt(1-(x/1.569)**2),tone(0x815133,rnd(.46,1.14)),1);
 for(let z=-3;z<=3;z+=2)ball(x,.005,z,.009,.003,.009,0x301911,3)
 }
 run(61274,()=>{
 for(let m of [-1,1]){
  rod([0,-.41,m*5.465],[0,1.026,5.62*m],.112,wood);
  for(let k=0;k<6;k++)bend([[0,.718,m*5.576],[m*.38,.71,5.37*m],[m*.62,.67,5.03*m]],.01+k*.006,k%2?wood:0xb1774a,1,7);
  for(let n=0;n<27;n++){
   let z=-4.34+n*.33,x=m*1.516*sqrt(1-(z/5.62)**2);
   for(let j=0;j<3;j++)egg(x,.31+.46*(z/5.59)**2-.11*j,z,.014,.014,.014,0x442b17,3)
  }
 }
 box(.394,.046,-1.21,.249,.094,.371,0x703e21,1);rod([.416,0,-1.21],[.416,.331,-1.21],.049,wood);
 rod([.416,.274,-1.38],[.416,.274,-1.05],.029,0x714429);
 for(let j=0;j<7;j++)place('o',.416,.124+j*.023,-1.21,.057,.069,.219,0x975e37,5,PI*.5);
 bend(Array.from({length:58},(_,j)=>[.416+.057*cos(.513*j),.239-.0021*j,-1.223+.072*sin(.513*j)]),.0091,0xb1905b,5,7);
 let line=Array.from({length:21},(_,j)=>[.373+.112*sin(j*.341),.03+.102*exp(-j*.6),-1.21+j*.083]);
 bend(line,.011,0x906b42,5,9);
 for(let j=0;j<12;j++)bend(Array.from({length:22},(_,k)=>{let a=k*TAU/21;return [.29+(.21-.01*j)*cos(a),.027+.019*j,.341+.236*sin(a+j*.027)]}),.012,tone(0x8e6d4b),5,6);
 for(let j=0;j<5;j++){let z=-4.193+.192*j;box(.02,.091,z,1.674,.187,.17,tone(0x715134),1)}
 for(let k=0;k<8;k++){
 let x=.78+.054*k,z=-3.51+.11*k;
 rod([x,.11,z],[x,.65,z],.048,wood);
 egg(x,.51,z,.113,.071,.081,tone(0x945a32),1)
 }
 });
 // Wet hatch boards, coiled line, cork floats, caulk, flaked battens and fishing gear.
 for(let k=0;k<11;k++)box(.29,.041,.79+k*.069,1.08,.079,.064,tone(0x532e18),1);
 for(let m of [-1,1]){
 box(.29+m*.57,.063,1.12,.089,.129,.917,wood,1);
 for(let j=0;j<9;j++)ball(.29+m*.57,.126,.761+.09*j,.013,.006,.013,0x261813,3);
 for(let l of [1.79,-1.15,3.31]){
 let x=1.34*m;
 rod([x,0,l],[x,.513,l],.054,0x41221a);
 rod([x,.459,l-.178],[x,.459,l+.178],.034,0x2f211b);
 rope([x,.471,l],[x-m*.51,.04,l+.67],.13,.014,0xbc9569,5,16)
 }}
 for(let j=0;j<16;j++)place('o',1.036+.021*sin(j),.027+j*.019,-.504,.247,.351,.178,tone(0x96734b),5,PI*.5,.01,.174*j);
 for(let k=0;k<3;k++){
 let z=1.26+.47*k,x=-1.07+.227*k;
 for(let j=0;j<19;j++)place('o',x,.036+j*.017,z,.19+j*.003,.19+j*.003,.11,tone(0x88532c),1,PI*.5,0,j*.13);
 for(let j=0;j<14;j++){let a=j*TAU/14;rod([x+.176*sin(a),.006,z+.176*cos(a)],[x+.23*sin(a),.349,z+.23*cos(a)],.007,0x4d2417)}
 }
 let cord=(u,v)=>[-1.48-.16*sin(PI*v)+.036*sin(u*12+4*v),.431-v*.978+.127*sin(5*u+2*v),-1.32+2.61*u+.127*sin(5*v+.1+u*11)];
 for(let k=-13;k<46;k++)for(let m of [-1,1]){
 let line=[];
 for(let j=0;j<21;j++){let v=j/20,u=(k+.5*m*j)/33;if(u>=0&&u<=1)line.push(cord(u,v))}
 if(line.length>1)bend(line,.0038,tone(0x635536),1,4)
 }
 for(let j=0;j<23;j++)egg(...cord(j/22,0),.041,.043,.054,j%3?0x9c5523:0xd07132,1,-.37);
 for(let j=0;j<3;j++){
 let x=-.866+.056*sin(j),z=-1.64-j*.743;
 box(x,.103,z,.669,.166,.674,0x43261b,1);
 for(let m of [-1,1]){
 for(let k=0;k<4;k++){
 box(x+m*.336,.109+k*.061,z,.041,.053,.682,tone(0xa26a32),1);
 box(x,.111+k*.061,z+m*.341,.667,.053,.041,tone(0x76401c),1);
 }
 for(let n of [-1,1])box(x+m*.308,.176,z+n*.297,.049,.303,.057,0x603a20,1);
 }
 for(let k=0;k<13;k++){
 let a=x-.242+(k%7)*.079+rnd(-.026,.018),b=z+rnd(-.081,.096);
 catchFish(a,.213+.049*floor(k/7),b,rnd(.681,1.124),pick([0,PI])+rnd(-.391,.41),pick([-1,1]))
 }}
 actor(-.826,.004,-.243,1.326,{hero:true,job:'net',tilt:-.28,color:0xdac7a1,lean:-.23,turn:-.42});
 let skipper=actor(1.024,.004,-1.826,1.32,{hero:true,job:'haul',color:0x124b55,tilt:.236,wrap:0x9c381b,lean:.077});
 let rig=grid(9,66,(u,v)=>[u,v,0],0xb1905b,1);rig.frustumCulled=false;rig.userData.live=true;
 acts.push(t=>{
  let block=worlds[2].panel.localToWorld(V(1.12,.817,-.058));
  let grab=name=>{let [arm,a]=skipper.userData[name];return arm.localToWorld(V(...a).add(V(0,0,-.038)))};
  let a=grab('grip'),b=grab('follower'),c=V(.473,.239,-1.223);
  let p=rig.geometry.attributes;
  for(let j=0;j<p.position.count;j++){
   let v=p.uv.getY(j),angle=p.uv.getX(j)*TAU;
   let pt=v<.5?block.clone().lerp(a,v*2):v<.576?a.clone().lerp(b,(v-.5)/.076):b.clone().lerp(c,(v-.576)/.424);
   if(v>.576)pt.y-=.109*sin((v-.576)*PI/.424);
   p.position.setXYZ(j,pt.x+.009*cos(angle),pt.y,pt.z+.009*sin(angle))
  }
  p.position.needsUpdate=true;rig.geometry.computeVertexNormals();
 });

 flock(19)
}

function plant(x,y,z,r,n,kind=0){
 if(!geom.has('leafA')){
 for(let k=0;k<3;k++)surf(['leafA','leafB','leafC'][k],!offline?2:k===2?4:7,!offline?5:k===2?9:16,(u,v)=>{
 let ripple=1+.061*cos(v*31+.61*u)+.032*sin(v*79),w=(u-.5)*[.389,.248,.162][k]*(sin(PI*v)**.63)*ripple*(1.28-.46*v);
 return [w+.036*sin(v*PI),.23*sin(v*PI)+.13*v-.39*v*v-.39*abs(w)+.024*w*sin(38*v)+.005*cos(v*24.+5*u),v]});
 }
 let c=pick([0x1a5721,0x37691a,0x246c26,0x42641b,0x53842e,0x194b26,0x166332]);
 for(let k=0;k<n;k++){
 let a=2.399*k+rnd(-.53,.37),l=r*rnd(.53,1.12),tilt=rnd(-1.21,.33);
 place(['leafA','leafB','leafC'][kind],x,y,z,l,l,l,tone(c,rnd(.53,1.23)),4,tilt,a,rnd(-.48,.6));
 }
}
function cascade(){
 heights(3);
 const bed=grid(127,106,(u,v)=>{let X=22*(u-.5),Z=29*v-21;
 return [X,-.598-.582*S(.3,8,-Z)+.126*fbn(X*1.83,Z*1.1),Z]},0x494334,25);
 blacken(bed,(u,v)=>.61+.47*fbn(21*u,23*v));
 run(915301,()=>{
 for(let j=0;j<41;j++){
  let x=rnd(3.96,5.46),z=rnd(-11.,-.29),y=rnd(.581,6.3),r=rnd(.42,1.13);
  crag(x+.488,y,z,.61+r,r*1.19,r*1.37,pick([0x2e2d21,0x3a362a,0x2f3326]),25,28);
  let n=floor(rnd(9,22)),path=[],a=rnd(0,6.28);
  for(let l=0;l<=n;l++){
   let u=l/n,b=x-.79*r-.102*sin(u*4.41),c=y+.43*r-u*2.*r,d=z+r*.34*sin(u*2.9+a)+.081*u;
   path.push([b,c,d]);let size=rnd(.039,.219);
   for(let m of [-1,1])place('leafA',b,c,d,size*1.28,size*.79,size,pick([0x183515,0x325520,0x164426,0x476929]),4,rnd(.17,1.21),-1.61+m*1.16,rnd(-.35,.313));
  }
  strand(path,.008,0x423822,1,6,21);
  plant(x-.67*r,y+.51*r,z,r*.67,13,1)
 }
 });
 // A basalt ledge feeds a set of plunging streams. The lip, accelerated sheet and breaking water share the same section.
 let ledge=x=>9.69+.301*sin(x*2)+.281*fbn(x*3,1.8),fallZ=x=>-14.14+.231*sin(x+.4)+.197*fbn(x*3,.27);
 for(let k=0;k<69;k++){
 let x=rnd(-18,18),z=rnd(-28.1,-21.3),h=rnd(5.8,14.3);
 crag(x,4.37,z,rnd(1.8,4.1),h,2.1,tone(0x2b3020),16,19);
 for(let j=0;j<4;j++)crown(x+rnd(-1,1),h+2,z+rnd(-1.3,1.3),rnd(1.87,3.641),36)
 }
 grid(153,61,(u,v)=>{let x=-14+28*u;return [x,ledge(x)*v-1.07+1.024*v,fallZ(x)-.69*(1-v)+.31*fbn(2.9*x,5.1*v)]},0x282721,25);
 grid(173,41,(u,v)=>{let x=-14+28*u;return [x,ledge(x)-.061+.24*v+v*fbn(1.734*x,21*v),fallZ(x)-v*6.3]},0x343925,25);
 for(let k=0;k<93;k++){
 let x=rnd(-13,13),y=ledge(x);
 let high=x<-5.46||x>.73,h=high?rnd(2.4,9):rnd(.211,.843);
 crag(x,y-h+.083,fallZ(x)-.34,rnd(.31,.86),h,rnd(.364,.894),pick([0x252c21,0x363627,0x38362a]),25,14);
 if(high){crown(x,y-.46,fallZ(x),rnd(1.24,3.27),66);plant(x,y-.41,fallZ(x)+.39,rnd(.681,1.53),13,k%3)}
 }
 for(let m of [-1,1])for(let j=0;j<46;j++){
 let z=rnd(-16,5),x=m*rnd(5.14,11.2),h=rnd(1.47,7.21);
 if(x<0&&z<-4&&x>-7.23)continue;
 crag(x,.21,z,2.01,h,2.64,pick([0x302d20,0x322e29,0x282621]),25,27);
 for(let k=0;k<4;k++){
 let X=x+rnd(-.877,.77),Y=h-rnd(.31,1.87),Z=z+rnd(-1.16,1.12);
 plant(X,Y,Z,rnd(.72,1.96),10,k%3);crown(X,Y-.67,Z,rnd(.771,2.17),43)
 }
 if(j%3===0)palmTree(x,h-.45,z,rnd(4.13,7.26),j<8);
 }
 run(71395,()=>{
  for(let k=0;k<(offline?117:63);k++){
   let X=pick([rnd(-9.3,-5.33),rnd(.91,7.24)]),Y=rnd(1.862,10.36),Z=fallZ(X)+rnd(1.091,2.11),len=rnd(.76,3.67),f=rnd(-.54,.83);
   let cable=[];
   for(let j=0;j<22;j++){
    let t=j/21,x=X+.11*sin(t*5+f)+.19*t*f,y=Y-t*len,z=Z+.227*t+.1*sin(t*9+f),w=rnd(.054,.361)*(.6+.4*sqrt(1-t));
    cable.push([x,y,z]);
    if(j%2===0||offline)place(k%3===0?'leafB':'leafA',x,y,z,w,w,w*1.21,pick([0x324617,0x1c4515,0x416118,0x2e6125]),4,rnd(.218,1.4),(j%2===0?-1:1)*rnd(.41,1.82),rnd(-.37,.35))
   }
   strand(cable,.011,0x302b17,1,5,21)
  }
 });
 let filaments=[];
 run(3892,()=>{for(let k=0;k<85;k++){
 let x=pick([rnd(-9.1,-4.87),rnd(.52,6.73)]),z=fallZ(x)+rnd(.337,1.24),y=rnd(.68,9.07);
 let w=rnd(.42,1.81);crag(x,y,z,w,rnd(.97,3.31),w*.76,0x4b4a36,25,33);
 plant(x,y+.07,z+.71*w,rnd(.42,1.16),11,k%3);
 }});
 for(let k=0;k<31;k++){
 let x=-5.24+5.53*k/30+rnd(-.12,.097),w=rnd(.101,.746),v0=rnd(1.63,3.28),tint=k%4?0xa4bbb5:0x5d8f85;
 let pt=(u,v)=>{
 let a=x+w*(u-.5),b=1-v,dx=a+.169*sin(7*b+x)*b+(.96*b*b)*(u-.5)+b*.156*fbn(9.12*a,b*26.28);
 let y=ledge(a)+.16-b*b*(ledge(a)+.89)+.053*fbn(u*9,v*8);
 let z=fallZ(a)-.27+b*v0+.137*fbn(u*19,b*9)+.186*sin(u*24.+b*4)*b+.32*b*b*fbn(9*a,b*18);
 return [dx,y,z,u,v]};
 grid(offline?37:18,offline?94:42,pt,tone(tint),12);
 for(let j=0;j<9;j++){
 let u=rnd(.043,.93),old=pt(u,1).slice(0,3),r=rnd(.0017,.0099);
 filaments.push([Array.from({length:16},(_,a)=>{let q=pt(u,1-a/15);return [q[0],q[1],q[2]+.039+.137*a/15]}),r,0xd7e7da])
 }
 for(let j=0;j<58;j++){
 let a=rnd(0,TAU),r=rnd(.01,1.09),d=rnd(.002,.021),X=x+cos(a)*r,Z=fallZ(x)+v0+sin(a)*r;
 let Y=-.317+.91*(1-r)*rnd(.1,1.3),glint=tone(0xbdd1bc);if(offline||j%4===0)ball(X,Y,Z,d*.8,d*1.16,d,glint,18)
 }}
 fibres(filaments,18,4);
 run(62379,()=>{
 for(let k=0;k<(offline?5631:779);k++){
 let x=rnd(-5.14,.291),z=fallZ(x)+rnd(1.01,2.31),y=rnd(.063,6.81),r=rnd(.0023,.0161),q=(1.-y/7);
 ball(x+q*rnd(-.69,.51),y-.24,z+.4*q,r,r*rnd(1.3,3.2),r,tone(0xacb9a8),31)
 }
 });
 for(let j=0;j<20;j++){
 let x=pick([rnd(-7.9,-5.3),rnd(.54,4.9)]),b=rnd(2.12,8.4),z=fallZ(x)+.55;
 for(let k=0;k<18;k++){
 let Y=mix(b,10.1,k/18),xx=x+.083*sin(Y+x);
 rod([xx,Y,z],[x+.083*sin(Y+.7+x),Y+.672,z],.0088,0x2f3b22);
 if(k%2===0)plant(xx,Y,z,rnd(.154,.48),5,1)
 }}
 for(let j=0;j<66;j++){
 let z=rnd(-5.65,3.68),x=pick([-1,1])*rnd(2.907,4.78),y=rnd(-.36,1.48);
 crag(x,y-.76,z,rnd(.61,1.36),rnd(.631,1.34),1.006,0x36362a,25,17);
 plant(x,y+.1,z,rnd(.64,1.748),14,j%3)
 }
 for(let j=0;j<8;j++)for(let k=-1;k<=1;k++){
 let x=.819*k+.148*sin(j*.7)+rnd(-.23,.29),z=1.29-j*.834+rnd(-.321,.22);
 crag(x,-.361,z,rnd(.235,.597),rnd(.181,.404),rnd(.24,.516),tone(0x595348),25,42)
 }
 for(let k=0;k<17;k++){
 let x=rnd(-.91,.96),z=rnd(-9.03,-5.9),r=rnd(.18,.81);
 crag(x,-.584,z,r,rnd(.181,.66),r*1.33,0x414438,25,12)
 }
 for(let k=0;k<38;k++){
 let x=pick([-1,1])*rnd(1.37,4.62),z=rnd(-6.63,.13);
 plant(x,.032,z,rnd(.36,.93),13,k%3);
 if(k%3===0)for(let j=0;j<8;j++){
 let a=2.4*j;
 place('leafB',x+.021*sin(a),.253+.051*j,z+.031*cos(a),.19,.242,.214,j<5?0xbe2810:0xeb8213,21,-1.09,a)
 }
 }
 for(let k=0;k<5;k++){
 let X=[-3.41,-3.47,4.93,5.41,-1.49][k],Y=[6.31,5.145,5.871,5.58,7.4][k],Z=[5.1,2.3,5.61,3.11,1.3][k];
 plant(X,Y,Z,2.571,17,k%3)
 }
 run(842619,()=>{
 crag(-.783,-.388,-.421,.518,.443,.493,0x554b38,25,49);
 crag(-1.331,-.481,-4.786,.59,.352,.578,0x38392e,25,39);
 for(let k=0;k<318;k++){
 let x=rnd(-4.19,4.77),z=rnd(-5.14,1.8),r=rnd(.026,.264),y=-.516+.083*fbn(x,z);
 crag(x,y,z,r*1.36,r*.77,r,pick([0x574d3b,0x39352b,0x302f2a,0x363d29]),25,13)
 }
 for(let j=0;j<51;j++){
 let x=pick([-1,1])*rnd(1.02,2.73),z=rnd(-5.88,1.427),y=rnd(-.279,-.186),r=rnd(.13,.573);
 crag(x,y-.16,z,r,.206,r*.72,0x555045,25,21);
 plant(x,y+.093,z,rnd(.196,.524),11,j%3);
 for(let l=0;l<9;l++){
 let a=2.4*l+j,b=rnd(.184,.616),c=pick([0x19481b,0x205222,0x285028,0x578632]);
 let path=Array.from({length:14},(_,i)=>{let t=i/13;return [x+b*t*cos(a),y+.093+b*(1.38*t-.914*t*t),z+b*t*sin(a)]});
 strand(path,.0027,c,4,4,14);
 for(let u=3;u<14;u++)for(let m of [-1,1]){
 let size=.112*b*pow(sin(PI*(u-2)/12),.65);
 if(offline||u%2===1)place('leafB',...path[u],size*.698,size,size*1.32,c,4,-.39,PI/2-a+1.21*m,.283*m)
 }
 }
 }
 });
 actor(-.852,.029,-.421,-1.648,{hero:true,job:'bow',skin:0x97654b,color:0xb04b18,tilt:-.211,lean:-.177,sash:0x6f281b});
 crag(1.614,-.398,-1.847,.738,.446,.724,0x554939,25,39);
 actor(1.566,.031,-1.807,1.153,{hero:true,job:'prayer',color:0xdf7716,tilt:-.097,turn:.149,lean:-.137,sash:0x6e3421});
 actor(-1.319,-.164,-4.782,-.96,{skin:0x905f4d,job:'bow',lean:-.36,tilt:-.324,color:0x942716});
 for(let k=0;k<12;k++){
 let x=rnd(-1.57,1.44),y=rnd(.76,2.67),z=rnd(-4.61,-.67),a=rnd(0,TAU);
 let g=at(x,y,z,a,()=>{
 for(let m of [-1,1]){
 let wing=at(0,0,0,0,()=>{
 for(let h=0;h<2;h++){
 let wing=grid(11,16,(u,v)=>[m*v*(h?.047:.065),.011*sin(v*PI),.049*pow(sin(v*2.89),.639)*(u-.54)*1.153+(h?.033:-.023)*v],0x22758b,3);
 patch(wing,(a,k,u,v)=>{let c=rgb(0x0399ce,0x181825,S(.71,.94,v)+.21*sin(33*u+v*4));a.pigment.setXYZ(k,c.r,c.g,c.b)});
 let p=(u,v)=>[m*v*(h?.047:.065),.011*sin(v*PI)+.00017,.049*pow(sin(v*2.89),.639)*(u-.54)*1.153+(h?.033:-.023)*v];
 for(let j=0;j<6;j++){
 let a=.08+.16*j;
 strand([p(.52,.02),p(.51+(a-.51)*.66,.56),p(a,.94)],.000671,0x182034,3,4,7);
 egg(...p(a,.847),.00197,.00094,.00171,0xd7e1c2,3)
 }
 }
 egg(0,0,.002,.003,.004,.029,0x302326);
 rod([0,0,0],[m*.051,.004,-.043],.0012,0x121827,1)
 });acts.push(t=>wing.rotation.z=m*(.49+.96*sin(t*23+a)))}
 });
 acts.push(t=>g.position.set(x+.51*sin(t+a),y+.28*sin(t*1.87+a),z+.637*cos(t+a)))
 }
 stat.butterflies=12
}

function sandHeight(x,z){
 let d=Math.hypot(x,z),r=(z+18)*.132+x*.083+1.16*sin(.18*x+.21*z)+1.41*fbn(x*.054,z*.082);
 let ridge=pow(max(.0001,.5+.5*sin(r)),.65)+.115*sin(2*r-.931);
 let wave=.48+1.1*fbn(.039*x,.043*z)+sin(x*.128-z*.071)*.36;
 return S(3.62,17.86,d)*(.031*d+(.71+3.75*S(7,33,d))*ridge+wave-.924)
}
function dromedary(x,y,z,angle,size,close=false,pace=.376){
 stat.camels=(stat.camels||0)+1;
 let c=tone(pick([0x915431,0xb17b47,0x9f6e50,0x834825])),f=tone(c,.47),tack=pick([0x813218,0x263448,0x671c0d,0xd39a4b]),ph=rnd(0,TAU);
 let g=at(x,y,z,angle,()=>{
 // Hump and flanks share one loft.
 grid(43,54,(u,v)=>{
 let a=u*TAU,t=2*v-1,b=sin(PI*v)**.417;
 let y=1.413+b*.482*cos(a)+.451*exp(-((t-.19)**2)*8.4)*pow(max(0,cos(a)),2.18);
 return [sin(a)*.352*b,y,t*.927]},c,5);
 if(close||z>-21)run(9412+stat.camels,()=>{
 let fur=[];
 function tuft(p,r,l){
 let a=rnd(0,TAU),x=r*sin(a),z=r*cos(a);
 fur.push([[p,[p[0]+x*.51,p[1]-l*.29,p[2]+z*.51],[p[0]+x,p[1]-l,p[2]+z]],rnd(.0009,.0023),tone(c,rnd(.46,1.4))])
 }
 for(let k=0;k<921;k++){
 let a=rnd(.03,6.25),t=rnd(-.893,.884),b=sin(PI*.5*(t+1))**.417;
 let y=1.413+b*.481*cos(a)+.451*exp(-((t-.19)**2)*8.4)*pow(max(0,cos(a)),2.18);
 tuft([sin(a)*.351*b,y,t*.927],rnd(.004,.041),rnd(.018,.071))
 }
 fibres(fur,5,3)
 });
 let neck=at(0,1.33,-.684,0,()=>{
 sweep([[0,.15,.111],[0,.007,-.003],[0,.015,-.21],[0,.189,-.406],[0,.481,-.534],[0,.819,-.613],[0,1.007,-.713]],[.257,.243,.196,.164,.133,.113,.1],c,5,24,31);
 egg(0,1.049,-.753,.129,.152,.187,c,5,-.127);
 if(close||z>-22)run(6128+stat.camels,()=>{
 let fibres0=[];
 for(let k=0;k<415;k++){
 let a=rnd(0,TAU),r=rnd(.008,.106),p=[r*cos(a),1.174-.041*r/.106,-.75+r*sin(a)],l=rnd(.051,.117);
 fibres0.push([[p,[p[0]+.009,p[1]+l*.48,p[2]+.006],[p[0]+rnd(-.023,.027),p[1]+l*.56,p[2]-.051]],rnd(.0012,.0024),tone(f,rnd(.63,1.87))])
 }
 for(let k=0;k<847;k++){
 let v=rnd(.023,.77),a=rnd(0,TAU),rad=.171-.088*v,X=sin(a)*rad,Y=.152+v,Z=-.41-.34*sqrt(v)+rad*cos(a),len=rnd(.017,.081);
 fibres0.push([[[X,Y,Z],[X*1.01,Y-.44*len,Z-.01],[X*1.024,Y-len,Z+rnd(-.021,.014)]],.0021,tone(c,rnd(.61,1.19))])
 }
 fibres(fibres0,5,3)
 });
 sweep([[0,1.057,-.795],[0,1.048,-.934],[0,.982,-1.054],[0,.965,-1.181]],[.116,.106,.079,.066],c,5,24,18);
 egg(0,.941,-1.167,.085,.062,.083,f,5);egg(0,.914,-1.076,.071,.058,.137,c,5);
 for(let j of [-1,1]){
 egg(.081*j,1.191,-.691,.033,.103,.041,c,5,.475,.17,-.211*j);
 egg(.113*j,1.083,-.868,.019,.014,.021,0x180f0f,6);
 egg(.117*j,1.108,-.857,.021,.017,.054,f,5);
 egg(.056*j,.98,-1.192,.017,.011,.034,0x29190e);
 bend([[.086*j,.933,-1.137],[.089*j,1.048,-1.112],[.01*j,1.07,-1.106]],.014,tack,5,6);
 bend([[.081*j,.93,-1.139],[.119*j,1.019,-.961],[.125*j,1.081,-.714],[.081*j,1.199,-.688]],.011,tack,5);
 rope([.082*j,.94,-1.133],[.19*j,.264,.634],.369,.008,wood,1,17)
 }
 });acts.push(q=>{neck.rotation.x=.113*sin(q*2.61+ph)+.156*cos(2.73*ph);neck.rotation.y=.227*sin(.81*q+ph)+.168*cos(ph*1.71)});
 for(let m of [-1,1])for(let j of [-1,1]){
 let low,leg=at(.192*j,1.389,.55*m,0,()=>{
 sweep([[0,.134,0],[0,-.061,0],[0,-.27,.061*m],[0,-.483,.097*m],[0,-.672,.033*m]],[.159,.148,.106,.082,.073],c,5,13,14);
 let lower=at(0,-.648,.034*m,0,()=>{
 sweep([[0,.02,0],[0,-.076,.017],[0,-.416,.028],[0,-.566,.006],[0,-.661,-.031]],[.069,.076,.046,.061,.052],c,5,12,8);
 egg(0,-.684,-.065,.086,.064,.148,f,1);
 });low=lower
 });
 acts.push(q=>{
  let a=q*3.11+ph+(m===1?.731:0)+(j===1?PI:0),swing=.236*sin(a);
  let u=cos(angle),v=sin(angle),z0=m*.55-sin(swing)*.963;
  let X=x-q*pace*v,Z=z-q*pace*u;
  let slope=(sandHeight(X+size*(u*.192*j+v*z0),Z+size*(u*z0-v*.192*j))-sandHeight(X,Z))/size;
  let flex=max(0,-cos(a))**2;
  leg.rotation.x=swing;low.rotation.x=-.323*flex+.033;
  leg.position.y=1.377+slope-.03*abs(cos(a))-.033*abs(sin(a))+.093*flex;
 })
 }
 for(let j of [-1,1]){
 let rug=grid(27,33,(u,v)=>{
 let d=(v-.5)*1.04;
 return [j*(.124+.29*sin(u*1.54)+.011*cos(34*v)),2.183-u*.824-.19*abs(d),d+.091]},tack,5);
 blacken(rug,(u,v)=>.56+.72*abs(cos(33*u+sin(v*61))));
 egg(j*.397,1.575,.119,.207,.311,.398,pick([0x715234,0x49275f,0x464172,0x172f59,0x693127]),5);
 for(let k=0;k<5;k++){let b=k*.121-.136;
 bend([[j*.192,2.074,b],[j*.522,1.842,b],[j*.587,1.573,b],[j*.451,1.287,b]],.014,k%2?0xc19a65:tack,5)}
 if(close)for(let k=0;k<39;k++){
 let z=k*.027-.47;
 strand([[.407*j,1.364,z],[.422*j,1.218,z],[.426*j,1.14+rnd(-.071,.036),z+.043]],.008,k%2?gold:tack,5)
 }}
 strand([[0,1.574,.816],[0,1.138,1.006],[-.12,.769,1.026]],.026,f,13,7,19)
 },size);
 acts.push(q=>{let a=x-q*pace*sin(angle),b=z-q*pace*cos(angle);g.position.set(a,sandHeight(a,b)+y+.021*abs(cos(q*3.71+ph)),b)})
}
function sahara(){
 heights(4);
 let d=grid(347,336,(u,v)=>{let x=(u-.5)*202,z=58-v*191;return [x,sandHeight(x,z),z]},0xd89d59,15);
 blacken(d,(u,v)=>.79+.37*sin(v*17+sin(u*22))**2);
 for(let k=0;k<17;k++){
 let x=-5.62-.59*k+3.72*sin(k*.511),z=-3.79-3.46*k;
 dromedary(x+.266*sin(k),-.015,z,-2.91-.357*cos(.466*k)+.19*sin(k*1.983),rnd(.876,1.06),false,.512)
 }
 dromedary(-3.85,-.015,-.711,-.54,.94,true,.067);
 dromedary(4.11,-.015,-2.331,.361,1.039,true,.106);
 // Cloth shelters on the sheltered face of the dune and travellers' baggage.
 for(let k=0;k<6;k++){
  let x=3.72+k*.89,z=-7.65-4.41*k,y=sandHeight(x,z),w=rnd(2.61,3.33);
  let dye=pick([0x142496,0x1f2687,0x232686]);if(k>0)dye=[0x765035,0x441929,0x3a3146,0xa47042,0x952a12][k-1];
  grid(34,23,(u,v)=>[x+(u-.5)*2*w,y+2.74-1.41*abs(u*2.-1.)-.31*sin(PI*v)+.036*sin(v*27),z+(v-.5)*3.71],dye,5);
  for(let j of [-1,1]){rod([x,y-.28,z+1.86*j],[x,y+2.84,z+1.86*j],.041,wood);
  for(let m of [-1,1]){rod([x+w*m,y-.6,z+1.86*j],[x+w*m,y+1.42,z+1.86*j],.032,wood);rope([x,y+2.74,z+1.86*j],[x+w*1.46*m,y-.31,z+2.61*j],.037,.009,wood)}}
 }
 for(let j=0;j<6;j++){
 let x=(j%2?-2.17:2.712)+.19*sin(j*2),z=1.28-floor(j/2)*3.94+.13*cos(j*3.67),clr=pick([0x142b91,0x242784,0x171688]);
 if(j>1)clr=[0x242452,0x26317b,0x233588,0x522336,0x54251d,0x5e251d][j];
 let rug=grid(142,174,(u,v)=>{let X=x+2.34*(u-.5),Z=z+2.97*(v-.5);return [X,sandHeight(X,Z)+.058+.017*sin(v*21+u*18)+.004*cos(88*u),Z]},clr,5);
 patch(rug,(a,k,u,v)=>{let ax=abs((v*(8+j%4)%1)-.5),ay=abs((u*(5+j%5)%1)-.5),r=(j%3===2?max(ay,ax)*1.55:ax+ay);
 let e=min(u,v,1-u,1-v);let c=C(e<.019||e>.051&&e<.065||abs(r-.27)<.051||abs(r-.82)<.034?[0x945d31,0xd6a470,0xc68132,0xc58943,0xb47738,0xc28b5a][j]:e<.059||r<.113?(j%2?0x762715:0x602923):clr);
 if(e>.064&&e<.129&&abs(sin((u+v)*161.))>.81)c=C(0xa47d53);
 a.pigment.setXYZ(k,c.r,c.g,c.b)});
 for(let m of [-1,1])for(let k=0;k<83;k++){
 let X=x+2.34*(k/82-.5),Z=z+1.48*m,Y=sandHeight(X,Z)+.053;
 rod([X,Y,Z],[X+.046,Y-.017,Z+m*rnd(.081,.192)],.0067,0xdfb475,5)
 }
 if(j!==2)for(let k=0;k<2+(j*3+1)%4;k++){
 let a=x+((k%3)-1)*.49+rnd(-.02,.04),b=z+rnd(-.41,.41)+.647*(floor(k/3)-.46),r=rnd(.098,.221);
 lathe(a,sandHeight(a,b)+.056,b,[[0,r*.67],[r*.29,r],[r*1.47,r*.997],[1.87*r,.41*r],[2.18*r,.36*r],[2.22*r,.511*r]],tone(k%3===1?0x411917:0x934f37),2,1,.014,27);
 for(let s of [-1,1])bend([[a+s*r*.41,sandHeight(a,b)+r*2,b],[a+s*r*1.23,sandHeight(a,b)+r*1.69,b],[a+s*r*.9,sandHeight(a,b)+r*1.31,b]],.013,0x73391d,2,7)
 }}
 run(28761,()=>{
 for(let j=0;j<5;j++){
  let x=4.06+j*.972,z=-8.71-4.33*j,y=sandHeight(x,z);
  for(let m of [-1,1]){
   let c=pick([0x4c3620,0x43281f,0x563928]);
   grid(24,22,(u,v)=>[x+2.53*m+.061*cos(u*37+v),y+1.39*v-.27-.137*sin(u*PI)+.031*sin(u*13),z+(u-.5)*3.38],c,5)
  }
  for(let k=0;k<8;k++){
   let X=x+rnd(-1.98,1.27),Z=z+rnd(-1.18,1.489),Y=sandHeight(X,Z);
   lathe(X,Y,Z,[[0,.26],[.21,.298],[.544,.302],[.721,.212],[.754,.051],[.802,.114]],tone(0xa18052),5,1,.132,21);
   place("o",X,Y+.752,Z,.107,.108,.114,0x6a421d,1,PI*.5)
  }
 }
 for(let j=0;j<36;j++){
  let x=-2.31+.328*sin(j*.19)+.286*(j%2),z=1.97-.424*j;
  let Y=sandHeight(x,z);
  for(let m of [-1,1])egg(x+m*.048,Y+.0041,z,.041,.009,.114,tone(0xb4743f),15,-.031,0,.01);
 }
 });
 actor(-.934,0,-.34,-.491,{hero:true,job:'staff',color:0x112578,lean:-.034,turn:-.416});
 actor(1.964,0,-1.644,1.418,{hero:true,job:'watch',color:0xc99549,tilt:-.149});
 actor(-1.221,0,-2.59,.573,{job:'rest',color:0xb1885a});
 for(let i=0;i<6;i++){
 let x=-4.29-i*2.76+2.83*sin(i*1.38),z=-4.74-10.32*i;
 actor(x,sandHeight(x,z),z,-1.347,{job:'staff',color:pick(costumes[4])})
 }
 for(let k=0;k<22;k++){
 let x=12.41+(k%6)*3.826,z=-55.25-floor(k/6)*4.91;
 townHouse(x,sandHeight(x,z)-1.93,z,4.03,4.34,rnd(4.31,11.24),rnd(-.67,.337))
 }
 for(let j=0;j<101;j++){
 let x=rnd(-8.1,8.17),z=rnd(-11.24,1.679),y=sandHeight(x,z);
 if(hypot(x,z)<3.4)continue;
 let r=rnd(.031,.19);
 crag(x,y-.641*r,z,r,r,r,tone(0x956443),16,8)
 }
}

function festival(){
 heights(5);
 for(let m of [-1,1])for(let j=0;j<10;j++)for(let k=0;k<5;k++){
 let w=rnd(4.03,6.174),x=m*(10.9+k*5.77+.337*j*1.06)+3.08*sin(j*.837+.46),z=-8.21-6.22*j;
 let y=-11+.43*k+.061*j,h=rnd(6.43,16.6)+k*.92;
 townHouse(x,y,z,w,rnd(4.14,5.83),h,rnd(-.326,.346),k<1&&j<3?1:0)
 }
 for(let k=0;k<11;k++)townHouse(k*6.17-32.7,-10,-73.6,5.75,5.71,rnd(11.9,34.69),rnd(-.19,.291));
 townHouse(0,-11,.631,11.31,10,10.31,0);
 for(let j=-9;j<=13;j++)for(let k=-5;k<=5;k++)box(k*.868,-.14,j*.543,.863,.264,.54,tone(0x543746),25);
 box(0,-.41,.62,10.42,.523,12.61,0x3e2425,2);
 for(let i of [-1,1]){
 for(let j=0;j<9;j++){
 let z=2.67-j*.87;
 rod([i*3.89,-.17,z],[i*3.89,.92,z],.081,0x702519);
 if(j%2)paper(i*3.89,1.24,z,.227,0xff812b,false)
 }
 rod([i*3.89,.856,2.67],[i*3.89,.856,-4.37],.068,0x631515)
 }
 for(let j=-9;j<=9;j++){
 let x=j*.428;
 rod([x,-.45,-4.361],[x,.921,-4.361],.042,0x5d1c1a);
 if(j%4===0){paper(x,1.27,-4.367,.211,0xff6d1a,false);place("d",x,.958,-4.367,.121,.087,.121,0x8b592b,3)}
 }
 for(let j of [-1,1]){
 box(0,.38+j*.16,-4.356,8.02,.066,.08,0xa33b1c,1);
 for(let k=0;k<8;k++){
 let x=j*(.22+k*.46);
 place('d',x,.939,-4.361,.061,.055,.061,0x946020,3);egg(x,.996,-4.36,.039,.069,.039,0xb88e47,3);
 }
 }
 box(0,.86,-4.367,8.19,.109,.145,0x932612,1);
 if(!geom.has('skyLamp'))surf('skyLamp',41,18,(u,v)=>{
 let w=.734+.219*sin(v*PI)+.031*cos(u*25.133+v*3.19)+.051*cos(62.832*u)+.022*sin(119.38*u+v)+.031*fbn(51*u,17*v);return [w*cos(TAU*u),v*2.31+.019*sin(u*21.),w*sin(TAU*u)]});
 for(let band=0;band<8;band++){
 const flock=at(0,0,0,0,()=>{
 for(let k=0;k<(band<4?79:78);k++){
 let x=rnd(-38,37),y=rnd(-5.34,23.97),z=rnd(-58.19,-6.71),r=rnd(.068,.381);
 let c=pick([0xe67220,0xf1401c,0xff8727,0xf0a451,0xe96f29]);
 place('skyLamp',x,y,z,r,r*(1+.131*sin(x+z)),r,c,11,rnd(-.089,.086),rnd(-.33,.29),rnd(-.143,.132));
 ball(x,y+.167*r,z,.13*r,.31*r,.13*r,0xffb851,26);place('o',x,y,z,.836*r,.836*r,.27*r,0xa34d0a,1,PI*.5)
 }
 });
 acts.push(q=>flock.position.set((.121+.018*band)*q+.186*(sin(q+band)-sin(band)),(.382+.071*band)*q+.093*(cos(q*1.24+band*3.61)-cos(band*3.61)),.139*q*cos(band)));
 }
 stat.skyLanterns=629;
 for(let j=0;j<17;j++){
 let x=pick([-1,1])*rnd(2.45,7.3),z=rnd(-16.62,1.46),y=rnd(1.69,8.78);
 let pos=at(x,y,z,0,()=>{let r=rnd(.193,.471);
 place('skyLamp',0,0,0,r,r,r,0xf37724,11);
 place('o',0,0,0,.77*r,.77*r,.14*r,0x6a3317,1,1.57);
 for(let j of [0,1])rod([-.75*r*j,0,-.75*r*(1-j)],[.75*r*j,0,.75*r*(1-j)],.006,0x672b0a,3);
 egg(0,.26*r,0,.193*r,.356*r,.187*r,0xffb546,26)
 });stat.skyLanterns++;
 acts.push(q=>pos.position.set(x+.46*sin(q*.731+j),y+.29*q+.127*sin(q+j),z+.2*sin(j+q)))
 }
 actor(-.793,.003,-.147,-.961,{hero:true,woman:true,job:'fan',color:0x973450,sash:0xd79b51,tilt:.24,turn:-.891});
 actor(1.324,.003,-.682,1.16,{hero:true,job:'lamp',color:0x295466,tilt:.431});
 actor(.47,.003,-3.17,-.295,{hero:true,woman:true,job:'raise',color:0xe79b61,tilt:.467});
 for(let i of [-1,1])for(let k=0;k<3;k++)actor(i*rnd(2.1,3.27),.01,-.67-k*1.33,rnd(-.7,.89),{woman:k%2===0,job:['watch','lamp',i>0?'point':'fan'][k],tilt:.25});
 for(let j=0;j<11;j++)cutter(rnd(-6.33,5.81),-10,rnd(-62,-18),rnd(3.6,6.29),rnd(-1.8,1.6),0x874b51,true)
}

// Independently seeded landscape cameras. One instanced draw list per primitive.
// The clip-space viewport transform packs the square frusta without sharing their depth.
const tileSide=offline?256:128,atlas=target(tileSide*9,tileSide*9,true,true);
atlas.texture.generateMipmaps=true;atlas.texture.minFilter=T.LinearMipmapLinearFilter;
const nearAtlas=target(offline?2304:768,offline?2304:768,true,true);
nearAtlas.texture.generateMipmaps=true;nearAtlas.texture.minFilter=T.LinearMipmapLinearFilter;
const pigmentBook=[[0.15306498,0.08265047,0.11570283,0.31700066,0.14555702,0.08687886,0.14042595,0.16230285,0.17406274,0.30684009,0.18636154,0.26511922,0.14433831,0.17598715,0.25616488,0.12006451,0.14015648,0.15551353,0.27026865,0.13423896,0.16847008,0.06929263,0.08920319,0.13292973,0.16323134,0.06024932,0.05248635,0.42501399,0.25675803,0.18817735,0.12832421,0.16081084,0.17236221,0.34720793,0.18661268,0.22576523,0.25166038,0.1034829,0.06567056,0.12932685,0.20517913,0.27305794,0.29933324,0.16163787,0.16498527,0.12330084,0.14978351,0.20723544,0.23587687,0.14598879,0.19184737,0.29095429,0.17233562,0.11461876,0.12931004,0.17072724,0.2690075,0.17961103,0.10411955,0.12758192,0.25047305,0.19515784,0.22745337,0.0746301,0.14573012,0.18051401,0.20647444,0.12047988,0.14314614,0.09947518,0.13880438,0.2051506,0.23838463,0.15457043,0.24283911,0.14823781,0.07559239,0.09028661,0.1252809,0.17396209,0.2788496,0.13538001,0.09636304,0.10936332,0.3086817,0.23180133,0.24074736,0.15099399,0.20427762,0.24573696,0.18425395,0.10301833,0.13596338,0.24344824,0.19254228,0.20929904,0.1978281,0.18598489,0.16279426,0.15980302,0.08704716,0.09893869,0.07724437,0.10189765,0.15001267,0.18102302,0.11942046,0.17078477,0.19942917,0.15813202,0.18458888,0.11868936,0.17019568,0.21739128,0.17704532,0.12235066,0.16714005,0.29685584,0.18115592,0.1623272,0.23396631,0.09475461,0.05473773,0.18873984,0.08839801,0.06678364,0.11532678,0.1407752,0.21670933,0.24161088,0.12359387,0.13137147,0.2406996,0.09059571,0.0715334,0.14725547,0.16827165,0.22840233,0.24721991,0.10419526,0.0996791,0.23422062,0.1449759,0.15885502,0.14805621,0.16653869,0.16936247,0.19437534,0.08126239,0.06791183,0.12420262,0.17641024,0.30746868,0.13710262,0.19906268,0.26202467,0.26333565,0.13798745,0.2009203,0.06816742,0.0941842,0.14766482,0.20511183,0.13022518,0.18380393,0.21246599,0.14932388,0.13094473,0.16280684,0.19406013,0.21584524,0.16603954,0.06934615,0.05994968,0.2710855,0.20042786,0.21546936,0.08154174,0.13522744,0.2043746,0.33919832,0.16709578,0.19259004,0.07499564,0.09774494,0.16052547,0.17148806,0.06456162,0.08211482,0.27138618,0.07827871,0.07039215,0.0708558,0.08887132,0.12683104,0.26997,0.14782129,0.2023311,0.27941355,0.18560936,0.20660116,0.12771258,0.20989048,0.31505725,0.29635376,0.17282994,0.20341906,0.11552053,0.12000541,0.1472273,0.14479864,0.21025872,0.26633817,0.2511493,0.12582898,0.1117547,0.10957582,0.10390101,0.10809354,0.18552145,0.09410723,0.11738338,0.29527727,0.25442752,0.33134863,0.10406988,0.1402957,0.1572693,0.15585931,0.08302071,0.09375151,0.2734907,0.20492001,0.21796787,0.06318972,0.10355184,0.13739282,0.22605616,0.11557503,0.1133412,0.09574857,0.13026676,0.22646809],[0.20857036,0.15211268,0.15170899,0.20260893,0.13938729,0.17470324,0.22773667,0.33688065,0.44923294,0.1166838,0.13238318,0.16159929,0.11915548,0.176717,0.25174037,0.20086981,0.30593002,0.37785459,0.10294277,0.10532881,0.11595359,0.08067593,0.14363553,0.19716617,0.27968231,0.22112224,0.21891415,0.13767521,0.11176611,0.14629051,0.28199297,0.34472194,0.46350345,0.36555815,0.30161396,0.33336335,0.20073494,0.09537373,0.08107707,0.20653898,0.35549995,0.49593732,0.10399397,0.11745355,0.15771006,0.0609872,0.11503358,0.1628986,0.17855063,0.15585983,0.19641054,0.19204707,0.13892348,0.16669634,0.0972621,0.16600576,0.26286972,0.22051014,0.1419815,0.09685197,0.1808304,0.12661554,0.15101939,0.19826721,0.37627056,0.59949696,0.10704212,0.11650569,0.14936501,0.134166,0.14836402,0.15953995,0.16500558,0.2735157,0.36810482,0.08692962,0.11481326,0.15214933,0.07645612,0.15926348,0.23901351,0.33613482,0.2711916,0.28544456,0.18518892,0.14367473,0.18977827,0.17410532,0.29234675,0.36403617,0.12714651,0.11479507,0.12891093,0.20217411,0.14657836,0.21026792,0.1729956,0.24125703,0.29161572,0.0457593,0.07492144,0.10976569,0.12072344,0.13187949,0.1487544,0.31548592,0.1814028,0.11543588,0.17998017,0.1125626,0.14500965,0.09844497,0.0978208,0.1154935,0.26551533,0.17005078,0.09684753,0.20347042,0.14503597,0.16435783,0.11660155,0.23056702,0.22212794,0.06229985,0.09172311,0.14111561,0.15364297,0.16968276,0.18024343,0.23148438,0.16651393,0.13895251,0.06212912,0.07501793,0.09584517,0.13816549,0.18332276,0.22705258,0.3120158,0.24090807,0.23505127,0.14925839,0.10062363,0.09643067,0.18655947,0.33875892,0.56533736,0.06854511,0.08550815,0.12264479,0.08917512,0.0526723,0.05547887,0.17356342,0.31958008,0.51802367,0.08311763,0.08393497,0.09249543,0.10801841,0.12395089,0.15555356,0.32159472,0.26414251,0.30734235,0.1626737,0.11706214,0.13885681,0.09141989,0.1394776,0.18199943,0.25918055,0.22684087,0.23597036,0.2174637,0.13823296,0.13213542,0.16457014,0.21302116,0.28422907,0.06630425,0.07221466,0.09777956,0.09216528,0.08875149,0.09033263,0.31188694,0.25462881,0.26604995,0.12490621,0.11519591,0.13795276,0.09114933,0.13309251,0.16215517,0.56321448,0.3351739,0.24207878,0.13814846,0.10631293,0.12762128,0.14167984,0.19228204,0.26110637,0.09795006,0.12560314,0.17361404,0.23013358,0.14771488,0.19142044,0.14931485,0.22223438,0.35114858,0.08760539,0.08593147,0.09472528,0.15247539,0.1385411,0.12921165,0.23839845,0.18345375,0.18092771,0.2383406,0.14181328,0.17448166,0.22875792,0.33887389,0.42226183,0.41256914,0.27079162,0.1908036,0.15270108,0.10693469,0.11813831,0.18624929,0.23317435,0.29728669,0.07974716,0.09082281,0.10527854,0.14990184,0.17889325,0.2324224],[0.16693175,0.15770666,0.12199132,0.15058872,0.14484291,0.15777458,0.15940543,0.11358287,0.0992141,0.07500947,0.09701563,0.10839906,0.06829119,0.07298112,0.08689974,0.17751071,0.13859473,0.15593754,0.10375113,0.13043348,0.16831577,0.40501907,0.29156926,0.19270976,0.15572813,0.23338726,0.24556924,0.13091913,0.13649105,0.16270801,0.19238846,0.14217705,0.14875631,0.12886542,0.12351824,0.07502906,0.09088032,0.10425775,0.13371813,0.19127463,0.17829821,0.2279648,0.1032275,0.12358801,0.14405942,0.22044079,0.12621197,0.07164348,0.16420877,0.22869858,0.25925359,0.06514334,0.1128996,0.14587875,0.3552371,0.24190058,0.1402415,0.20013207,0.17569777,0.12080865,0.13071059,0.11292344,0.13668506,0.11544902,0.10365932,0.10270832,0.07656992,0.11944105,0.12632258,0.2501078,0.20972705,0.17093495,0.15385325,0.12234978,0.1203174,0.11148316,0.1524111,0.16602243,0.20032687,0.14939971,0.10042175,0.12813963,0.14237012,0.1431696,0.08015388,0.09428774,0.12779073,0.15599209,0.11424845,0.10208049,0.13664559,0.1578768,0.14781964,0.1292419,0.13491388,0.15223125,0.1977212,0.14364533,0.15016894,0.1078448,0.14053166,0.16658582,0.30129009,0.30552676,0.30244017,0.16673522,0.17438182,0.17005634,0.09104255,0.11574896,0.15181357,0.33909547,0.337455,0.34904099,0.13504298,0.14737336,0.12794009,0.10709827,0.11972755,0.14034078,0.13911766,0.20332526,0.17004193,0.07957505,0.09975243,0.1073912,0.38818982,0.39283147,0.39772093,0.12936059,0.08808868,0.08246314,0.0604277,0.07433509,0.06909933,0.26396117,0.28016621,0.29529375,0.12265561,0.16514575,0.16995551,0.08833226,0.07108574,0.10942375,0.18670692,0.13631773,0.11727332,0.1272554,0.20075993,0.20972769,0.08374579,0.124626,0.16615772,0.1377155,0.10389755,0.09766558,0.0756482,0.12780975,0.16182943,0.387018,0.40298867,0.40583563,0.12766066,0.13429737,0.12017738,0.09407933,0.09285142,0.10883033,0.36439699,0.36923683,0.38264635,0.07334966,0.14417671,0.15332222,0.1056109,0.11170478,0.14480299,0.17079711,0.13992411,0.15849215,0.11419553,0.1217335,0.11733521,0.22117043,0.20175643,0.17473695,0.16078943,0.10200071,0.07573919,0.09722824,0.11870985,0.13794754,0.22068886,0.19367039,0.2005876,0.13887304,0.14352547,0.12095046,0.07500625,0.07652469,0.11243254,0.12176012,0.11170763,0.13459788,0.14470841,0.17158462,0.20699827,0.11064859,0.14186475,0.20851634,0.16820653,0.14320248,0.17060065,0.10122088,0.13515988,0.14406258,0.2484345,0.23430894,0.20607495,0.1441545,0.20167588,0.22944869,0.11500808,0.13283339,0.17551932,0.27039883,0.3069047,0.35283464,0.15122174,0.21964166,0.2292176,0.07175124,0.08535183,0.10946679,0.10971715,0.09299561,0.09759178,0.09335046,0.12095112,0.15755354,0.30097008,0.29077768,0.28218418],[0.14500852,0.1687438,0.21110126,0.18808143,0.1240944,0.12274784,0.2445666,0.19984688,0.21424708,0.13770494,0.12172904,0.13770153,0.24931818,0.16064888,0.1450883,0.13665588,0.10923377,0.10900309,0.12697089,0.0922091,0.07190578,0.18844335,0.16826601,0.21607356,0.10200684,0.18428479,0.27728742,0.30695418,0.21336971,0.25278291,0.19693357,0.16681227,0.17454094,0.14238904,0.14612585,0.13409632,0.27262184,0.13105154,0.09440515,0.36737275,0.28985122,0.28955445,0.1256696,0.10861427,0.12497132,0.22711504,0.1400781,0.09805565,0.06536729,0.11198872,0.13614418,0.11960679,0.10214946,0.10355452,0.21536805,0.16162749,0.16109729,0.10412361,0.12437242,0.12456508,0.17484453,0.11492152,0.13022225,0.31722271,0.17585227,0.10255776,0.07447111,0.07909898,0.09154985,0.40488386,0.20971256,0.18783042,0.32419294,0.27989885,0.29770806,0.11401487,0.08490258,0.06718399,0.12872984,0.09763373,0.09934171,0.13552965,0.19928335,0.26592028,0.20209064,0.14442238,0.16186707,0.23045558,0.19920583,0.20863554,0.07147492,0.11489851,0.13598342,0.20673846,0.1266979,0.0985742,0.24337688,0.21443278,0.24916145,0.12518232,0.10885254,0.11146517,0.14990097,0.07973256,0.0389522,0.10077602,0.2255429,0.30239794,0.1563783,0.1124109,0.1006775,0.17033036,0.13460158,0.14182229,0.13707094,0.15314317,0.16201882,0.16433588,0.09846307,0.11567097,0.37933567,0.21747716,0.10752755,0.11521684,0.10782532,0.13239963,0.17977208,0.10183833,0.09683276,0.34840125,0.29764616,0.32137695,0.12217124,0.11195508,0.11899213,0.14844839,0.11502898,0.11391296,0.07454198,0.14836162,0.19973941,0.1420422,0.07420602,0.05858404,0.27896577,0.20227587,0.18121092,0.13350795,0.13688959,0.14489076,0.30813947,0.1665239,0.11023972,0.2321706,0.18699111,0.18390767,0.1087477,0.10936321,0.14217144,0.19907083,0.16977338,0.19952539,0.13900673,0.1273213,0.11126084,0.13169284,0.10806182,0.1178466,0.1943443,0.16304581,0.17507592,0.09049433,0.16447896,0.19430043,0.20375432,0.14106435,0.17850932,0.27583021,0.20940417,0.23425041,0.07619645,0.0695589,0.08081677,0.19475551,0.11345717,0.09234939,0.25821438,0.21950363,0.220753,0.11956197,0.09833045,0.09940445,0.12005604,0.09824649,0.10133491,0.10022762,0.1621909,0.20799056,0.23321053,0.14692241,0.17564347,0.41697851,0.22157562,0.14578675,0.07512085,0.11665727,0.16398542,0.23811571,0.15423952,0.15078573,0.25284374,0.23851597,0.28355148,0.12050516,0.10267759,0.10138743,0.18911883,0.12649442,0.11291598,0.11025761,0.20552309,0.27278703,0.1774708,0.10267113,0.10791012,0.15774208,0.10507846,0.09680714,0.11014236,0.1296536,0.14547314,0.2822122,0.15305308,0.17082833,0.24425381,0.18859257,0.18231834,0.13299301,0.11781038,0.13381633,0.16311502,0.1125939,0.08659279],[0.08414455,0.06045933,0.09168537,0.11233247,0.05799237,0.06076012,0.08636446,0.09190505,0.19200948,0.11008988,0.09497519,0.15181935,0.13602537,0.0719863,0.07976168,0.08652764,0.08515771,0.13456212,0.12658694,0.08246538,0.12462939,0.30184725,0.2593222,0.3010456,0.12277425,0.0945113,0.12606281,0.16435862,0.09268628,0.10924038,0.35959756,0.23859154,0.22056879,0.09794591,0.08555049,0.15103132,0.15707307,0.07551795,0.09244123,0.14955628,0.10829652,0.14871809,0.18635306,0.11651721,0.14676003,0.29242289,0.13927777,0.09973799,0.06671274,0.06076251,0.10392336,0.20121038,0.10647079,0.13363837,0.23151375,0.18322226,0.19571638,0.05014811,0.05730838,0.11316068,0.2178598,0.13721113,0.1331041,0.07384194,0.04789057,0.08464893,0.20085822,0.12851462,0.15372349,0.1876304,0.11326814,0.13120368,0.12522855,0.09215995,0.13278426,0.1392163,0.10555437,0.1588217,0.35646352,0.27345034,0.28996429,0.13606365,0.12714495,0.20073853,0.16258129,0.08343663,0.10484611,0.25047296,0.19363338,0.21096279,0.05588398,0.05574966,0.10409677,0.16175984,0.0989925,0.10188591,0.14754167,0.11764922,0.17464627,0.13572884,0.10575785,0.14588451,0.36502016,0.27269745,0.29593137,0.11074989,0.09270662,0.17168908,0.19181137,0.14633027,0.23027572,0.28607365,0.24301076,0.28451282,0.09968212,0.08036286,0.11891045,0.15407334,0.08929776,0.10175046,0.1660686,0.08787171,0.12069546,0.22336294,0.16927855,0.26461291,0.14883965,0.05376592,0.0420272,0.1314325,0.11087368,0.19925204,0.20205301,0.14564571,0.23440796,0.24504048,0.18571757,0.17776336,0.12443671,0.11681568,0.18935366,0.14965503,0.09487967,0.087061,0.39860901,0.28907278,0.31154898,0.08278972,0.07008202,0.1422424,0.16845122,0.1024193,0.07287737,0.11095744,0.11034076,0.24097893,0.12624028,0.08626891,0.11410438,0.23006423,0.20962788,0.26132131,0.10445932,0.08027042,0.12724712,0.20502634,0.13903792,0.16019636,0.32535866,0.23793766,0.25404665,0.10343329,0.08605095,0.14135614,0.19493176,0.10767552,0.09412926,0.1137548,0.12480862,0.18404458,0.19690929,0.11320548,0.13199151,0.19566047,0.08184667,0.06902187,0.08017564,0.07832356,0.13470644,0.18715321,0.12549497,0.21234198,0.27998424,0.19350864,0.17721844,0.10377659,0.0950302,0.20462219,0.22367443,0.14102834,0.1723443,0.06319673,0.05664793,0.10989429,0.10635161,0.1055429,0.20135307,0.15449691,0.09748938,0.10606312,0.08405823,0.0798159,0.12282289,0.16387072,0.12877041,0.1864955,0.21467441,0.19175223,0.22098796,0.11841494,0.09314086,0.12488328,0.13845101,0.08859316,0.12707748,0.44618723,0.22672637,0.10906915,0.10309719,0.06881911,0.0602414,0.13966843,0.09756266,0.09892578,0.11768694,0.11759677,0.23060335,0.23832484,0.1389301,0.1936475,0.32307655,0.19860396,0.15050776],[0.10815283,0.09598426,0.15825589,0.08118005,0.09064005,0.11071447,0.39451453,0.22688676,0.14358604,0.12175204,0.09892316,0.15390177,0.07451764,0.13644378,0.21148181,0.27142984,0.27080557,0.29959881,0.10395556,0.06844493,0.06761253,0.16565646,0.08939286,0.09825458,0.12578724,0.09926923,0.14950323,0.13740005,0.08579475,0.07539169,0.15893352,0.092764,0.10980801,0.11418137,0.075023,0.11637808,0.09680938,0.11163814,0.13206352,0.22723472,0.21721059,0.239573,0.17646039,0.08834297,0.06471431,0.177028,0.1391314,0.18520746,0.30071497,0.28898883,0.32124531,0.21889025,0.1342244,0.10719014,0.10870644,0.07430347,0.07659744,0.09695534,0.06830931,0.08408347,0.1035946,0.15340941,0.21397977,0.15944457,0.15295745,0.16672039,0.09834973,0.07061276,0.13858709,0.10192555,0.13591014,0.16507216,0.38478047,0.30356261,0.25572217,0.20123957,0.14170702,0.12908539,0.19251733,0.12122151,0.12982327,0.13308038,0.07955635,0.13204399,0.22857864,0.13624464,0.11412708,0.11119463,0.06751598,0.06139422,0.1001807,0.05837655,0.09780523,0.07168233,0.07096522,0.07477883,0.29145983,0.27825853,0.29516232,0.17232054,0.12064977,0.13470347,0.21205714,0.12349793,0.11869899,0.51973629,0.38425604,0.31850028,0.19884562,0.13368459,0.17322767,0.12504998,0.09503356,0.09781741,0.08834656,0.06140554,0.08615588,0.11875352,0.14726715,0.1844026,0.20853168,0.14947316,0.13314864,0.11768012,0.09447057,0.16317198,0.07664343,0.09126157,0.11562491,0.20306373,0.20530207,0.23437043,0.15676832,0.12840733,0.16860077,0.23267615,0.11065547,0.09213246,0.09552751,0.07492368,0.12847866,0.05240957,0.07309812,0.10960774,0.15930279,0.11090966,0.12840572,0.13336104,0.11230109,0.21058559,0.06743988,0.09575343,0.13664344,0.17827003,0.16686086,0.1596695,0.20145603,0.17470835,0.22751614,0.29004169,0.11145681,0.0614398,0.18061057,0.19611767,0.24816388,0.17536408,0.10837144,0.09458306,0.22051808,0.11742983,0.08307426,0.09213912,0.07212295,0.13057491,0.0880469,0.15394618,0.22100972,0.23075622,0.21351719,0.25209355,0.09683774,0.08097841,0.08819333,0.07403473,0.13239813,0.2074874,0.36222482,0.25053743,0.18992689,0.10180865,0.07042596,0.07608305,0.2062781,0.11039902,0.07998437,0.12097899,0.08049876,0.09299164,0.09463211,0.10585531,0.13143629,0.18272205,0.11315721,0.12158589,0.09743828,0.07869336,0.10335573,0.05753164,0.10271748,0.14765348,0.47684851,0.38734701,0.35402319,0.23880275,0.14611152,0.13313492,0.15574355,0.11549803,0.1398624,0.11414465,0.09101801,0.11624569,0.10896334,0.07902434,0.08087187,0.1911951,0.12476443,0.12096253,0.12463764,0.12171525,0.23524855,0.12610751,0.14336315,0.18323478,0.33301136,0.33387941,0.36166236,0.12814361,0.08965037,0.07291713,0.09574252,0.14789321,0.21378541]];
const paintSamples=prototypes.map((c,i)=>{
 let a=new Float32Array(9*9*4);for(let j=0;j<81;j++)if(pigmentBook)a.set(pigmentBook[i].slice(j*3,j*3+3),j*4);else C(c).toArray(a,j*4);
 let tex=new T.DataTexture(a,9,9,T.RGBAFormat,T.FloatType);tex.needsUpdate=true;return tex
});
const smallShadow=target(offline?2484:900),smallReflection=target(offline?2304:792,offline?2304:792,true,true);
const miniWorlds=[],miniCam=new T.OrthographicCamera(-1,1,1,-1,.1,100),mdata={mode:u(0),reflective:u(null),shadows:u(null),grain:u(noise),clock:u(0),index:u(0),size:u(tileSide)};
const miniMaterial=make(`
attribute vec4 address,offset,scaleRot,tint;
attribute vec3 terrainLight;
uniform float clock,index,mode;
varying vec3 lightSpace;
varying vec3 point,nor,color,skyColor;
varying vec4 info;
varying vec2 cell;
varying vec3 toward;
float height(vec2 p,float phase,float kind){
 float x=p.x,y=p.y;
 x+=.48*sin(y*.39+phase)+.23*cos(y*1.49+x*1.11);y+=.29*cos(x*1.9+y*.83+phase);
 float b=sin(x*.273+phase)*cos(y*.2148+phase*1.9);
 float e=sin(y*.77+x*.49+phase*.69)*.27+sin(x*.81-y*.87+phase)*.196+cos(y*1.41+phase+x*1.93)*.1;
 float ridges=(.43+b*.71+e*.49)*smoothstep(6.,37.,length(p-vec2(0.,6.)));
 float f=(abs(p.x+.69*sin(phase+y*.53))-3.74)*.095;
 return -1.+(4.5+4.*fract(phase))*ridges+f+sin(x*2.41-y*3.3+phase)*.091+.091*cos(x*5.1+y*4.73+phase);
}
void main(){
 float slot=address.x,kind=address.y,phase=address.z,tag=offset.w;
 cell=vec2(mod(slot,9.),floor(slot/9.));
 float a=scaleRot.w;
 mat3 M=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));
 point=offset.xyz+M*(position*scaleRot.xyz);
 nor=normalize(M*(normal/max(scaleRot.xyz,.00001)));
 if(tag==0.){
 point.y=height(point.xz,phase,kind);
 vec2 delta=vec2(.083,0.);
 nor=normalize(vec3(height(point.xz-delta,phase,kind)-height(point.xz+delta,phase,kind),.166,height(point.xz-delta.yx,phase,kind)-height(point.xz+delta.yx,phase,kind)));
 }
 if(tag==2.||tag==6.)point.x+=.087*sin(clock*.72+phase+offset.z);
 if(tag==6.)point.y+=.093*sin(.83*clock+phase+offset.x);
 if(tag==8.){point.x+=.63*clock;point.y+=.13*sin(clock*10.+offset.x*2.)*abs(position.x);}
 if(tag==9.||tag==10.){
 float h=sin(point.x*7.12+point.y*4.48+phase)*sin(point.z*4.87+phase+point.y*3.8);
 if(tag==9.){
 point+=nor*(.103*h+.058*sin(point.z*13.1+point.y*6.21+point.x*8.47));
 point.x+=.11*sin(point.z*1.6+point.y*2.71+phase);
 }else point+=nor*min(.041,scaleRot.x*.15)*(h+sin(point.y*27.51))*smoothstep(.0,.31,1.-position.y);
 }if(tag==12.){
 float wave=cos(position.y*42.+position.z*8.13+phase);
 point+=nor*.047*wave;
 point.x+=.193*sin(phase+position.y*1.6);
 }
 vec3 sun=normalize(vec3(.56*sin(phase*1.71),.13+.51*fract(phase*1.11),-.92));
 vec3 lx=normalize(cross(vec3(0.,1.,0.),sun)),ly=cross(sun,lx);
 vec3 r=point+vec3(0.,0.,4.);
 lightSpace=vec3(dot(r,lx)/12.,dot(r,ly)/12.,-dot(r,sun)/56.);
 vec3 eye=vec3(2.47*sin(phase),3.77+1.91*cos(phase*2.14)+6.31*pow(max(0.,sin(phase*1.73)),4.),8.3+2.43*cos(phase));
 if(mode==2.)point.y=-.28-point.y;
 vec3 look=vec3(.53*cos(phase),1.11+sin(phase*.721)*.831,-2.);
 vec3 z=normalize(eye-look),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);
 toward=eye-point;
 float f=1.42+.48*sin(phase*.82);
 vec3 p=vec3(dot(-toward,x),dot(-toward,y),dot(toward,z));
 vec2 loc=p.xy*f;
 float w=p.z,depth=1.0013*p.z-.16;
 if(tag==1.){loc=position.xy*2.;depth=.99989;w=1.;toward=z-x*loc.x/f-y*loc.y/f;}
 if(mode==1.){loc=lightSpace.xy;w=1.;depth=lightSpace.z;}
 color=tint.rgb;skyColor=terrainLight;
 info=vec4(phase,kind,tag,address.w);
 gl_Position=vec4(((cell+.5)/9.*2.-1.)*w+loc/9.,depth,w);
 if(mode==3.)gl_Position.xy*=3.;
}`,`
uniform sampler2D grain;
uniform float size,clock,mode;
uniform sampler2D shadows,reflective;
varying vec3 lightSpace;
varying vec3 point,nor,color,skyColor;
varying vec4 info;
varying vec2 cell;
varying vec3 toward;
float sat(float x){return clamp(x,0.,1.);}
float h(vec2 uv){return texture(grain,uv).g;}
void main(){
 if(any(notEqual(floor(gl_FragCoord.xy/size)+(mode==3.?vec2(3.):vec2(0.)),floor(cell+.01))))discard;
 if(mode==1.){if(info.z==3.||info.z==1.)discard;gl_FragColor=vec4(1.);return;}
 if(mode==2.&&(info.z==3.||(info.z!=1.&&point.y>-.141)))discard;
 float p=info.x,t=floor(info.z+.5);
 vec3 ray=-normalize(toward);if(mode==2.)ray.y=-ray.y;
 vec3 sun=normalize(vec3(.56*sin(p*1.71),.13+.51*fract(p*1.11),-.92));
 // The sky of each small world follows its own sun height; the pigment keeps only a share of the air colour.
 float lum0=dot(skyColor,vec3(.2126,.7152,.0722));
 vec3 natural=mix(vec3(1.,.5,.26),vec3(.32,.6,1.),smoothstep(.1,.38,sun.y));
 natural*=max(lum0,.03)/dot(natural,vec3(.2126,.7152,.0722));
 vec3 atmosphere=mix(natural,skyColor,.42);
 float m=sat(dot(ray,sun));
 vec3 c=vec3(0.);
 vec3 key=mix(vec3(1.,.59,.24),vec3(1.,.92,.81),fract(p));
 float bright=info.w;
 if(t==1.){
  vec2 uv=ray.xz/(max(0.,ray.y)+.091)*vec2(.081,.171)+vec2(p,clock*.0021);
  float cloud=h(uv)*.64+.291*h(uv*2.71)+.135*h(uv*11.4)+.096*h(uv*33.);
  c=mix(atmosphere*(1.1+.78*cloud),atmosphere*vec3(.28,.68,1.51),smoothstep(.0,.41,ray.y));
  float stratus=smoothstep(.565,.724,cloud)*smoothstep(.025,.08,ray.y);
 c=mix(c,(atmosphere*.92+key*.21)*(1.32-.69*cloud+pow(m,6.)),stratus*.89);
 c+=key*(.15*pow(m,17.)+.47*pow(m,302.)+1.47*pow(m,3682.)+17.*smoothstep(.99979,.99993,m))*(1.-stratus*.634);
 }else{
 vec3 n=normalize(nor);
 if(t==9.||t==12.){vec3 f=normalize(cross(dFdx(point),dFdy(point)));if(dot(f,n)<0.)f=-f;n=normalize(n+.49*f);}
 if(dot(n,ray)>0.)n=-n;
 vec2 v=point.xz*.113+point.y*vec2(.03,.11);
 float ht=h(v),grain0=h(v*6.9);
 n=normalize(n+.27*(texture(grain,v*.72).rgb-.5));
 vec3 q=lightSpace*.5+.5;
 float sh=1.;
 if(max(abs(lightSpace.x),abs(lightSpace.y))<.989){
  vec2 tc=(cell+q.xy)/9.;
  float a=q.z-.00132;
  vec2 f=.47/vec2(textureSize(shadows,0));
  if(t==3.)tc+=(vec2(h(point.xz*.82+clock*.064),h(point.zx*1.31-clock*.059))-.5)*.00311;
  sh=.25*(step(a,texture(shadows,tc+f).r)+step(a,texture(shadows,tc-f).r)+step(a,texture(shadows,tc+vec2(-f.x,f.y)).r)+step(a,texture(shadows,tc+vec2(f.x,-f.y)).r));
 }
 if(t==3.)sh=.44+.56*sh;
 float nl=sat(dot(n,sun))*sh;
 c=color*(.25+.59*ht+.73*grain0)*(atmosphere*(.53+.42*n.y)+key*(.081+nl)*2.74*bright+vec3(.012,.021,.026));
 if(t==9.||t==10.||t==12.){
  float crevice=abs(fract(2.27*h(v*2.17)+.713*h(v*.282)+.29*h(v*10.33))-.5);
  c*=.31+.773*h(v*1.8)+.41*h(v*11.71)+.16*h(v*41.31);
  if(t!=10.)c*=.79+.22*smoothstep(.011,.084,crevice)+.161*(h(v*7.)-.5);
  if(t==10.){
  float limb=fract(14.7*point.y+2.31*h(point.xz*2.)+h(point.zx*8.17));
  if(limb>.964&&grain0>.37)discard;
  c*=.61+.74*limb+.19*h(point.zy*2.47);
  c+=color*(.087+sat(-dot(sun,n))*.14)*key;
 }
 if(t==9.)c=mix(c,c*vec3(.51,1.18,.52),smoothstep(.131,.633,n.y+.33*grain0-.13));
 }
 if(t==3.){
  vec2 pos=point.xz*vec2(.143,.31);
  pos+=.011*vec2(sin(point.x*4.1+point.z*2.7-clock),cos(point.z*7.6+point.x*11.5+clock*1.43));
  vec3 ref=reflect(ray,normalize(vec3((h(pos+clock*.017)-.5)*.279,1.,(h(pos*1.721-clock*.035)-.5)*.472)));
  c=mix(color*(.38+.3*ht),atmosphere*(.38+.6*grain0),.43+.39*ref.y)+key*pow(sat(dot(ref,sun)),1800.)*4.4;
  vec2 uv=gl_FragCoord.xy/size-cell+(mode==3.?3.:0.);
  vec2 ripples=(vec2(h(point.xz*.71+.036*clock),h(point.zx*vec2(.64,1.24)-clock*.041))-.5);
  vec2 rr=clamp(uv+ripples*vec2(.035,.114),.006,.994);
  vec3 view=texture(reflective,(cell+rr)/9.).rgb;
  c=c*(.397+.431*sh)+view*(.29+pow(1.-abs(ray.y),4.))*.74;
  c+=c*(.127*sin(point.z*18.+point.x*5.98+clock*1.28+28.*h(point.xz*.69))+.23*(h(pos*8.)-.5));
  c+=vec3(.121,.173,.161)*smoothstep(.44,.64,h(pos*3.68+clock*.038))*.11;
 }
 if(t==12.||t==0.||t==9.){
  float scree=.52*h(v*.57)+.28*h(v*3.81)+.31*h(v*9.43);
  float snow=step(7.95,info.y)*(1.-step(8.09,info.y))+step(1.95,info.y)*(1.-step(2.09,info.y));
  c*=.45+1.14*scree;
  c=mix(c,vec3(.73,.846,.923)*(.16+.48*atmosphere+nl*key*1.21),snow*smoothstep(.181,.38,point.y*.139+.8*n.y-.89*scree));
 }
 if(t==4.){
  vec2 st=vec2(point.x+.79*point.z,point.y);
  float rain=.53*h(st*vec2(3.12,.121))+.42*h(st*vec2(8.,.321));
  float crust=.62+h(st*.21)*.67+.31*(h(st*5.)-.5);
  c*=crust*(.59+rain)+vec3(.087);
  float splash=exp(-abs(point.y+.067)*7.3);
  c*=1.-splash*.51;
 }
 if(t==7.)c+=color*(.956+1.34*h(point.xy*.427))*(.74+.232*sin(point.y*44.)+.26*h(point.xy*8.));
 if(t==11.)c*=.94+.26*cos(22.*atan(n.x,n.z));
 c=mix(c,atmosphere,.931*(1.-exp(-max(0.,length(toward)-5.)*.041)));
 }
 if(mode==2.){gl_FragColor=vec4(c,1.);return;}
 gl_FragColor=vec4(clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.),1.);
}`,mdata);
function smallWorlds(i){
 let stage=new T.Scene(),batches=new Map,slot,k,p,sky,power;
 function item(key,tag,x,y,z,sx,sy,sz,yaw,c){
 if(tag===10&&key==='cedar'&&Math.abs(slot%9-4)<=1&&Math.abs(Math.floor(slot/9)-4)<=1){
 for(let j=0;j<9;j++){
  let w=.98*(1.-j/10)**.742,angle=j*2.399+x*z,puf=.31+.121*sin(angle*3.5);
  item('pine',10,x+sx*w*.47*sin(angle),y+sy*j*.081,z+sz*w*.47*cos(angle),sx*w*1.47,sy*puf,sz*w*1.47,angle,tone(c,.87+.24*sin(j+z*3)));
 }
 }
 if(!batches.has(key))batches.set(key,{address:[],offset:[],scaleRot:[],tint:[],terrainLight:[]});
 let b=batches.get(key);b.address.push(slot,k,p,power);b.offset.push(x,y,z,tag);b.scaleRot.push(sx,sy,sz,yaw);b.tint.push(...C(c).toArray(),1);b.terrainLight.push(...sky.toArray())
 }
 const rock=[0x875745,0x1b4b51,0x39492e,0x95502b,0x36304c,0x665332];
 let ranges=[[0xc24121,0xc57842,0x265880,0x0b7680,0x9e3146],[0x127287,0x83b0be,0xda9139,0x1d536e,0x9f4a32],[0x407151,0x0e6368,0x205572,0xb2974f,0x784c33],[0xcc652d,0x965b20,0xd59352,0x28787d,0x634841],[0x463283,0x343780,0x8f4279,0x932d25,0xca8138],[0xb06437,0x186c81,0xbb5c26,0xd8ae78,0x704586]];
 if(!geom.has('earth')){
 surf('earth',offline?136:76,offline?115:67,(u,v)=>[(u-.5)*49,0,13.-v*(32.+34.*v*v)]);
 surf('clouds',1,1,(u,v)=>[u-.5,v-.5,0]);
 surf('pool',1,1,(u,v)=>[(u-.5)*48,0,14.-v*69.]);
 surf('bank',18,14,(u,v)=>[cos(u*TAU)*sin(v*PI),cos(v*PI),sin(u*TAU)*sin(v*PI)]);
 surf('cedar',13,25,(u,v)=>{let r=(1-v)**.74*(.821+.239*sin(v*61.+u*6.283)+.146*sin(u*31.416+v*20.)+.19*fbn(29*u,47*v));return [cos(u*TAU)*r,v,sin(u*TAU)*r]});
 surf('gable',4,4,(u,v)=>[(u-.5)*1.13,1-abs(v-.5)*2,(v-.5)*1.12]);
 surf('skiff',12,6,(u,v)=>[u*2-1,.77-1.31*sin(v*PI)+.491*abs(u-.5),sin(u*PI)*cos(v*PI)]);
 surf('jib',11,13,(u,v)=>[u*(1-v)+.04*sin(v*PI),v+.058*sin(PI*u)*(1.-v),(.21*sin(u*PI)+.19*u)*sin((v+.21)*PI*.82)+.013*cos(31*u+v*11.)]);
 surf('sheet',5,5,(u,v)=>[(1.-v)*.932+.006*cos(TAU*u),v*1.96+.049*sin(v*PI),.007*sin(TAU*u)]);
 surf('gull',10,4,(u,v)=>{let x=abs(u*2-1);return [u*2-1,.273*sin(PI*x),.25*x*x+(.5-v)*(.26-.24*x)]});
 surf('pagoda',24,9,(u,v)=>{let a=(u*2-1),b=(v*2-1);return [a,.47*b*b+.74*(1-abs(b))+.33*a**6+.24*a*a*b*b,b]});
 surf('arch',21,4,(u,v)=>{let a=u*PI;return [(1.-.088*v)*cos(a),(.99-.12*v)*sin(a),.006*cos(9*a)]});
 surf('knoll',offline?33:21,offline?32:23,(u,v)=>{let a=u*TAU,r=(1-v)**.52*(.87+.121*sin(a*4.+v*4.3)+.054*cos(v*17.-a*6)+.148*fbn(8*cos(a),9*sin(a),v*5.1));return [cos(a)*r+.173*v,v+.026*fbn(cos(a)*15,sin(a)*15,v*8.)*(1-v),sin(a)*r]});
 surf('pine',9,4,(u,v)=>{let a=TAU*u,w=(1-v)*(.63+.19*sin(a*4+v*8)+.16*cos(3*a-v*2));return [w*sin(a),v+.27*sin(a*4)*(1-v),w*cos(a)]});
 surf('guy',23,3,(u,v)=>[(u-.5)*2,(u-.5)**2*4+v*.021,0]);
 surf('arcade',16,9,(u,v)=>[(u*2-1)*(.71+.29*v),v,cos(u*PI)*.13]);
 surf('orb',11,13,(u,v)=>{let r=sin(PI*v)**.66*(.53+.47*v);return [r*cos(u*TAU),v*2.5,r*sin(u*TAU)]})
 }
 for(slot=0;slot<81;slot++){
 if(slot===40)continue;
 let token=0xc824a+9247*i+6113*slot;
 run(token,()=>{
 let pigment=pick(ranges[i]),e=C(pigment);seed=(token^pigment)>>>0;
 p=rnd(1,49);k=floor(rnd(0,12));sky=e.clone().multiplyScalar(rnd(.45,1.214));power=rnd(.291,1.14);
 const ring=[30,31,32,41,50,49,48,39].indexOf(slot);
 if(ring>=0)k=[0,4,2,6,7,5,3,10,9,8,1,11][(ring*5+i*3)%12];
 let sand=rgb([0x6c5346,0x827363,0x716e63,0x84593e,0xb0845a,0x584f3e,0x763e24,0xa55237,0x636664,0x4e5538,0x565035,0x5e5137][k],pigment,.29);
 item('clouds',1,0,0,0,1,1,1,0,pigment);item('earth',0,0,0,0,1,1,1,0,sand);
 item('pool',3,0,-.14,0,1,1,1,0,rgb(pigment,pick([0x1b655b,0x105561,0x256d91]),.69));
 let wall=pick([0xe3bc72,0xac794b,0x8b361b,0x92756a,0xf0d09a]),roof=pick([0xad411c,0x653834,0x91341c,0x1c5d6b]);
 function house(x,y,z,w,h,n){
 let r=w*.52;n=max(1,floor(h/1.12));
 item('b',4,x,y+h*.5,z,w,h,w*.91,0,tone(wall));
 item('gable',4,x,y+h,z,w,.36*w,w,0,tone(roof));
 item('b',4,x+w*.19,y+h+.32*w,z-.07*w,.128*w,.57*w,.134*w,0,tone(wall));
 for(let m of [-1,1]){
 item('b',4,x,y+h-.064,z+m*.47*w,w*1.113,.116,.21,0,tone(roof));
 for(let j=0;j<3;j++){
 let s=(j+.5)*.12;item('b',4,x+w*.461*m,y+h+s*w,z,.08*w,.128*w,w*(1-2.62*s),0,tone(wall))
 }}
 item('b',4,x,y+.58,z+r*.92,.267*w,1.16,.051,0,0x46221b);
 for(let a=0;a<n;a++)for(let m of [-1,1]){
 let glow=rnd()<.46;
 item('b',glow?7:4,x+.226*m*w,y+h*(a+.5)/n,z+r*.896,w*.143,h*.435/n,.076,0,glow?0xf78432:0x211d1c);
 let X=x+.226*m*w,Y=y+h*(a+.5)/n;
 item("b",4,X,Y,z+r*.937,.029,h*.46/n,.064,0,0x48211b);
 item("b",4,X,Y-.256*h/n,z+r*.958,w*.237,.062,.147,0,0x502915);
 item("b",4,x+.501*w*m,Y,z,w*.04,.37*h/n,.344,0,0x221b14);
 }
 item('b',4,x,y+h-.03,z,w*1.12,.078,w*1.07,0,0x4e3021);
 item('b',4,x,-.174,z,w*1.28,.76,w*1.163,0,0x493928);
 if(Math.abs(slot%9-4)<=1&&Math.abs(Math.floor(slot/9)-4)<=1){
 for(let a=0;a<n;a++)for(let m of [-1,1]){
 let X=x+.226*m*w,Y=y+h*(a+.5)/n;
 for(let d of [-1,1]){
 item('b',4,X+w*.099*d,Y,z+r*.942,.04,h*.489/n,.102,0,wood);
 item('b',4,X,Y+h*.247*d/n,z+r*.942,w*.226,.064,.111,0,wood);
 item('b',4,X+w*.151*d,Y,z+r*.947,w*.087,h*.451/n,.047,d*.39,0x324239);
 }
 item('b',4,X,Y,z+r*.942,.183*w,.029,.106,0,wood)
 }
 for(let j=0;j<7;j++){
 let a=j/6-.5;
 item('b',4,x+w*a,y+.26,z+.56*w,.042,.21,.06,0,wood)
 }
 }
 if(h>2.73){item('b',4,x,y+h*.49,z+r*1.111,w*.97,.121,.47,0,0x553925);
 item('b',4,x,y+h*.49+.386,z+r*1.248,w*.969,.063,.071,0,0x61422b);
 for(let j=0;j<7;j++)item('b',4,x+(j-3)*w*.146,y+h*.49+.18,z+r*1.248,.039,.39,.038,0,0x32241c)}
 
 }
 for(let m of [-1,1])for(let j=0;j<14;j++){
 let x=m*(j%2?rnd(5.11,7.31):rnd(3.36,4.47)),z=2.29-j*1.649+rnd(-.48,.41),h=rnd(1.994,5.06);
 if(k===1||k===6||k===9&&j>2||k===4&&j>5)house(x,-.81,z,rnd(1.21,2.82),h,3);
 else{
 let cliff=k===7||k===8||k===10||k===3,sy=k===3?.44:k===5?.33:k===9?.57:k===11?.26:k===8?1.48:1;
 item(cliff?'knoll':'bank',cliff?12:9,x,-.79,z,rnd(.879,2.231),sy*h,rnd(.983,2.31),rnd(0,TAU),tone(sand));
 if(k!==7&&k!==8)for(let j=0;j<(k===11?11:4);j++){let r=rnd(.111,.436);item('cedar',10,x+rnd(-.651,.651),sy*h*.56-.79,z+rnd(-.68,.62),r,r*rnd(4,7),r,rnd(0,TAU),tone(pick([0x20341d,0x2f4e2b,0x3b5534,0x294539])))}
 }}
 if(k===2||k===4||k===5||k===1||k===11){
 for(let m of [-1,1])for(let j=0;j<28;j++){
 let x=(2.6+rnd(-.37,.87))*m,z=4.11-j*.91,r=rnd(.137,.497);
 if(k===2||k===5||k===11){
 item('bank',9,x,-.217,z,r*1.128,r*1.59,r*1.41,p,tone(0x635044));
 item('cedar',10,x+.32*m,.15,z,r*.81,rnd(.48,2.34),r*.81,p,tone(0x1a3220))
 }else{
 item('b',4,3.21*m,-.051,z,2.01,.72,1.02,0,0x594131);
 item('d',4,2.29*m,.347,z,.057,.842,.057,0,0x35271e)
 }
 }}
 if(k===5||k===6||k===9){
 const x=k===5?rnd(-.91,.91):k===6?-1.98:1.97,z=k===5?-1.81:k===6?-.37:-3.4;
 const h=k===5?4:k===6?3:1;
 item('bank',9,x,-.21,z,1.77,.561,1.94,p,sand);
 for(let j=0;j<h;j++){
 let w=(k===6?1.01:1.746)-j*.212,b=j*(k===6?1.81:1.14)+.241;
 item('b',4,x,b+.443,z,w*1.28,1.073,w*1.32,0,wall);
 item('b',4,x,b+.089,z,w*1.911,.124,w*1.827,0,wood);
 for(let m of [-1,1])for(let l=-3;l<=3;l++){
 let a=x+l*w*.181;
 item('b',4,a,b+.54,z+m*.671*w,.119*w,.49,.116,0,wood);
 if(l%2===0)item('b',7,a,b+.572,z+m*.701*w,.131*w,.369,.092,0,k===5?0xfaa238:0xffc370);
 item('b',4,a,b+.485,z+m*.829*w,.047*w,.793,.051*w,0,k===5?0x9a260b:wood);
 }
 if(k===6){
 item('b',4,x,b+1.22,z,w*1.467,.478,w*1.414,0,wall);
 item('b',4,x,b+1.58,z,w*1.018,.467,w*1.022,0,wall);
 item('r',4,x,b+2.17,z,w*1.014,1.13,w,0,0x397c65)
 }else item('pagoda',4,x,b+.781,z,w,.633,w*.91,0,k===5?0x272223:roof)
 }
 if(k===5){
 item('d',4,x,5.36,z,.041,1.99,.041,0,0x342c22);
 for(let j=0;j<5;j++)item('l',4,x,5.28+j*.154,z,.202-j*.033,.052,.187-j*.033,0,0xd7a035)
 }}
 if(k===4||k===10){
 let z=k===4?-2.23:-4.47,y=k===4?2.09:1.277;
 let woodwork=k===4?0xab896d:0x58261d;
 for(let m of [-1,1]){
 item('b',4,m*2.096,y*.654-.071,z,.529,1.65*y,1.05,0,woodwork);
 if(k===4){
 for(let j=0;j<5;j++)item('b',4,m*2.096,j*.51,z,.657,.191,1.12,0,0x795141);
 for(let a of [-1,1])item('arch',4,a*4.173,y*.51,z+.457*m,2.046,y*.622,1,0,woodwork)
 }else{
 item('b',4,m*2.096,y*1.286,z,.17,2.397*y,.21,0,woodwork);
 item('guy',4,0,1.92,z+.32*m,2.1,1.13,1,0,0x52332a)
 }
 item('arch',4,0,y*.42,z+.416*m,2.06,y*.61,1,0,woodwork);
 item('b',4,0,y+.56,z+.419*m,13.78,.06,.073,0,woodwork);
 for(let j=-25;j<=25;j++){
 let x=j*.257;
 item('b',4,x,y+.321,z+.413*m,.042,.52,.05,0,woodwork);
 if(k===10&&abs(x)<2.1){let h=1.92+(x/2.1)**2*1.13-y;
 item('b',4,x,y+h*.5,z+.32*m,.026,h,.027,0,woodwork)}
 }
 }
 item('b',4,0,y+.061,z,14,.23,1.017,0,woodwork)
 }
 if(k===9||k===11){
 for(let j=0;j<29;j++){
 let z=5.4-j*.346;
 item('b',4,-1.76,.34,z,1.17,.097,.331,0,tone(0x603e24));
 if(j%4===0)for(let m of [-1,1])item('d',4,-1.76+.52*m,.167,z,.057,1.131,.057,0,wood)
 }}
 if(k===0){
 let h=rnd(3.14,5.27),x=rnd(-1.52,1.41);
 item('bank',9,x,-.17,-1,2.14,.67,2.21,p,sand);
 for(let j=0;j<17;j++){let a=TAU*j/17;item('bank',9,x+1.8*sin(a),-.27,-1+1.83*cos(a),.53,rnd(.31,1.02),.68,a,sand)}
 for(let j=0;j<10;j++){let a=j*TAU/10;
 item('d',4,x+.46*sin(a),h+.64,-1+.46*cos(a),.032,.51,.032,0,0x201913);
 item('d',4,x+.69*sin(a),h+.41,-1+.69*cos(a),.021,.49,.016,0,0x2a1716)
 }
 item('d',4,x,h+.19,-1,.762,.11,.762,0,0x302023);
 for(let j=0;j<3;j++)item('b',4,x,h*(.26+j*.27),-.344,.13,h*.103,.221,0,0x291c18);
 
 item('t',4,x,h*.5,-1,.70,h,.7,0,0xe5cc9c);
 for(let a of [.31,.67])item('d',4,x,h*a,-1,.731-.144*a,h*.13,.731-.144*a,0,0xad3321);
 item('d',4,x,h+.25,-1,.551,.55,.551,0,0x622b15);
 item('d',7,x,h+.64,-1,.427,.391,.427,0,0xffb22c);
 item('r',4,x,h+1.136,-1,.671,.64,.671,0,roof);
 }
 if(k===3||k===2||k===6||k===1||k===8||k===10||k===11)for(let j=0;j<5;j++){
 let s=rnd(.39,1.09),x=(j%2?1:-1)*rnd(.468,1.88)+(k===11?.946:0),z=-8.24+j*2.59+rnd(-.3,.3);
 if(k===1||k===6)x*=.546;
 if(k===11)x=.48+.64*x;
 let yaw=.964*sin(j*1.419+p*2.11),length=1.141-.193*cos(j*2.971+p),rig=1.18+.212*sin(j+p);
 let lx=(m,t)=>x+s*(length*m*cos(yaw)+t*sin(yaw)),lz=(m,t)=>z+s*(t*cos(yaw)-length*m*sin(yaw));
 item('skiff',2,x,-.057,z,s*length,.203*s,.327*s,yaw,0x4c2919);
 item('b',2,lx(.023,0),.109*s,lz(.023,0),length*s*1.397,.091*s,.372*s,yaw,0xb28a52);
 item('b',2,lx(-.283,0),.176*s,lz(-.283,0),length*s*.463,.187*s,.37*s,yaw,0x522a17);
 item('b',2,lx(-.283,0),.256*s,lz(-.283,0),length*s*.516,.036*s,.424*s,yaw,0xcaaa73);
 item('d',2,x,1.038*s*rig,z,.0161*s,2.069*s*rig,.0161*s,yaw,0x853729);
 for(let m of [0,PI]){
  item('sheet',2,x,.131*s,z,s*length,s*.963*rig,s,m+yaw,0xb59f77);
  item('jib',2,x,.25*s,z,s*length*(m?.69:.8),s*1.726*rig,s,m+yaw,m?(k===2?0xe6dfc1:0xeac579):pick([0xb42f12,0xd29c49,0x177272]));
  item('d',2,lx(-.25,.205*cos(m)),.302*s,lz(-.25,.205*cos(m)),.021*s,.251*s,.023*s,yaw,0x614133)
 }
 }
 if(k===3||k===7||k===11)for(let j=0;j<(k===3?9:4);j++){
 let x=-3.19+(j%5)*1.57+rnd(-.24,.29),z=rnd(-8.42,-1.14),y=rnd(2.19,5.31),s=rnd(.15,.564);
 item('orb',6,x,y,z,s,s,s,p,pick([0xe36f24,0xa52610,0x246386,0xffaf38]));
 item('b',6,x,y-.18*s,z,.36*s,.37*s,.35*s,0,wood)
 }
 for(let j=0;j<10;j++)item('gull',8,rnd(-6.8,2.4),rnd(2.17,5.3),rnd(-9.8,-1),.218,.171,.21,.21*sin(j),0xe1d7c6)
 })
 }
 for(let [key,b] of batches){
 let g=new T.InstancedBufferGeometry().copy(geo(key));
 for(let name in b)g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(b[name]),name==='terrainLight'?3:4));
 g.instanceCount=b.address.length/4;let obj=new T.Mesh(g,miniMaterial);obj.frustumCulled=false;stage.add(obj)
 }
 return stage
}
let nearOwner=-1;
function mosaic(i,t){
 let detailed=coverage(i,durations[i+1]-t)*N>(offline?338:212);
 if(!offline&&mdata.index.value===i&&performance.now()-atlasStamp<69&&(!detailed||nearOwner===i))return;
 atlasStamp=performance.now();miniWorlds[i]??=smallWorlds(i);
 mdata.index.value=i;mdata.clock.value=1.82+.23*sin((t-durations[i]-4)*1.62);
 let expose=(a,mode)=>{mdata.size.value=a.width/(mode===3?3:9);mdata.mode.value=mode;renderer.setRenderTarget(a);renderer.render(miniWorlds[i],miniCam)};
 mdata.reflective.value=null;mdata.shadows.value=null;
 expose(smallShadow,1);mdata.shadows.value=smallShadow.depthTexture;
 expose(smallReflection,2);mdata.reflective.value=smallReflection.texture;expose(atlas,0);
 if(detailed){expose(nearAtlas,3);nearOwner=i}else nearOwner=-1
}

const lensImage=target(K,N,false,true);
lensImage.texture.generateMipmaps=true;lensImage.texture.minFilter=T.LinearMipmapLinearFilter;
function resolve(src,out){
 bright.uniforms.img.value=src.texture;show(bright,scatter);
 let f=fx.uniforms;f.sceneId.value=U.world.value;f.nearPlane.value=cam.near;f.scaleY.value=.5*cam.projectionMatrix.elements[5];f.img.value=src.texture;f.zbuf.value=src.depthTexture;f.size.value.set(src.width,src.height);show(fx,out)
}
let shadowOwner,lastShadow=-1e5,farOwner,reflectOwner,childOwner=-1,lastChild=-1e6,lastReflect=-1e6;
function lit(w,out,noShadow=false,macro=false){
 const i=U.world.value;
 function scene(view,cam0=cam){
 U.resolution.value.set(view.width,view.height);renderer.setRenderTarget(view);renderer.render(w.sc,cam0)}
 if(macro){
  for(let obj of w.sc.children)obj.visible=obj===w.panel;
  U.little.value=1;scene(out);U.little.value=0;
  for(let obj of w.sc.children)obj.visible=true;return;
 }
 if(w.water){w.water.visible=false;for(let a of w.sc.children)if(a.userData.foam)a.visible=false}
 if(!noShadow){
 if(offline||farOwner!==w||w.farStamp==null||Math.abs(w.farStamp-U.time.value)>2.5){
 let r=i===0?63:i===4||i===5?65:34,a=V(0,i===0?-8:0,i===0?-39:i===5?-43:-14);
 lightCam.left=lightCam.bottom=-r;lightCam.right=lightCam.top=r;lightCam.updateProjectionMatrix();
 lightCam.position.copy(U.sun.value).multiplyScalar(122).add(a);lightCam.lookAt(a);lightCam.updateMatrixWorld();
 U.largeView.value.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse);
 renderer.setRenderTarget(farShadow);w.sc.overrideMaterial=depth;w.dome.visible=false;renderer.render(w.sc,lightCam);w.dome.visible=true;w.sc.overrideMaterial=null;
 farOwner=w;w.farStamp=U.time.value;
 }
 if(offline||shadowOwner!==w||performance.now()-lastShadow>(i===3?43:19)){
 shadowOwner=w;lastShadow=performance.now();
 let r=[7,10,13,14,25,12][i],a=[0,1,-1.24];
 if(i===4)a=[-1,1,-4];
 lightCam.left=lightCam.bottom=-r;lightCam.right=lightCam.top=r;lightCam.updateProjectionMatrix();
 lightCam.position.copy(U.sun.value).multiplyScalar(112).add(V(...a));lightCam.lookAt(...a);lightCam.updateMatrixWorld();
 U.shadowView.value.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse);
 renderer.setRenderTarget(shadow);w.sc.overrideMaterial=depth;w.dome.visible=false;renderer.render(w.sc,lightCam);w.sc.overrideMaterial=null;w.dome.visible=true}}
 U.reflectMap.value=U.below.value=U.seaZ.value=null;
 if(w.water){
 const sea=U.sea.value;
 const refresh=offline||reflectOwner!==w||performance.now()-lastReflect>(i===3?43:23);
 if(refresh){
 lastReflect=performance.now();reflectOwner=w;
 mirror.copy(cam);mirror.position.y=2*sea-cam.position.y;
 let d=cam.getWorldDirection(V());mirror.up.set(0,-1,0);mirror.lookAt(mirror.position.clone().add(d.setY(-d.y)));mirror.updateMatrixWorld();
 U.reflectMat.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
 U.clipSea.value=1;scene(glint,mirror);U.clipSea.value=0;scene(sub);
 }
 U.reflectMap.value=glint.texture;U.below.value=sub.texture;U.seaZ.value=sub.depthTexture;w.water.visible=true;for(let a of w.sc.children)if(a.userData.foam)a.visible=true;
 }
 scene(out)
}
function paint(i,t,out,source=null,unfold=0){
 cam.aspect=.8;let w=pose(i,t),q=t-durations[i];
 U.little.value=0;U.nextWorld.value=source?.texture||null;U.tiles.value=source?atlas.texture:null;U.innerTiles.value=source?nearAtlas.texture:null;U.unfold.value=unfold;U.gatePixels.value=coverage(i,durations[i+1]-t)*N;
 lit(w,out,false,q>zoomStart[i]+1.06);
}
function draw(t,out,force=-1){
 let i=force<0?durations.findIndex(x=>x>t)-1:force;if(i<0)i=0;
 let j=(i+1)%6,dt=durations[i+1]-t,q=t-durations[i];
 let saved=lensShift;
 lensShift*=S(.16,.72,dt)*S(.03,.81,q);
 let r=coverage(i,dt);
 let unfold=r*1350>1.37?1:0;
 if(unfold>0){
 if(r<1.001)mosaic(i,t);
 let tmp=lensShift;lensShift=0;
 if(offline||childOwner!==j||performance.now()-lastChild>(r<.14?98:r<.53?61:33)){
 lastChild=performance.now();childOwner=j;
 paint(j,durations[j]-.008*sin(zoomTime(i,dt)*4.19),child);resolve(child,lensImage);
 }
 lensShift=tmp;
 paint(i,t,rt,lensImage,unfold);
 }else paint(i,t,rt);
 resolve(rt,out);lensShift=saved
}
let atlasStamp=-1e6;
function finish(t,samples=1){
 output.uniforms.b.value=layers[samples-1].texture;
 output.uniforms.offset.value=floor(t*60+.0001)%40;
 show(output,null)
}
window.renderAt=function(t){
 t=(t<0?40+t:t)%40;let samples=full&&opt.get('mb')!=='0'?2:1;
 if(t>39.982)t=0;
 let a=samples>1?.00168:0;
 if(durations.some(v=>abs(v-t)<.002||v>=t&&v-t<1.81))a=0;
 lensShift=a?-.632:0;draw((t-a+40)%40,layers[0]);if(a){lensShift=.632;draw((t+a)%40,layers[1])}
 lensShift=0;finish(t,a?2:1)
};
async function init(){
 for(let i=0;i<6;i++)setup(i);window.stats=stats;window.pixelCoords=pixels;
 renderAt(0);if(!offline)startLive();done();
}

// Six twelve-beat phrases. Oscillator and delay writes wrap through the splice.
async function renderAudio(){
 const sr=48000,N=40*sr,L=new Float32Array(N),R=new Float32Array(N),{sin,cos,PI,pow,exp,min,max,floor,sqrt}=Math,twopi=2*PI;
 let seed=37001;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
 const starts=[0,6,12.8,19.6,26.4,33.2,40],root=[60,55,62,57,62,53],timbres=[[1,.27,.16,.039,.033],[1,.31,.05,.118],[1,.141,.052,.03],[1,.32,.14,.038],[1,.42,.273,.122,.061],[1,.23,.18,.09]],piano=[1,.34,.137,.076,.043],pad=[1,.21,.171,.055],harp=[1,.18,.12,.095,.03];
 function note(t,p,d,g,pan,att,tail,harm,vib=0,dec=0){
 let freq=440*pow(2,(p-69)/12),omega=twopi*freq/sr,at=floor(t*sr)+N;
 let count=floor(sr*(d+tail)),left=g*sqrt(.5-.43*pan),right=g*sqrt(.5+.43*pan),phase=random()*3;
 let partials=harm.map((v,i)=>freq*(i+1)>1850?0:v),a=0;
 for(let j=0;j<count;j++){
 let tt=j/sr,r=min(1,tt/att),k=max(0,(tt-d)/tail),env=r*r*(3-2*r)*(1-k*k*(3-2*k))*exp(-tt*dec);
 a+=omega*(1+vib*sin(30.11*tt+phase)*min(1,tt*4));
 let wave=sin(a),da=2*cos(a),prev=0,sm=0;
 for(let b of partials){sm+=b*wave;let tmp=wave;wave=da*wave-prev;prev=tmp}
 let ix=(at+j)%N;
 L[ix]+=sm*env*left;R[ix]+=sm*env*right;
 }}
 const phrase=[[0,0,1.24],[1.5,4,.42],[2,7,1.21],[3.5,9,.41],[4,12,1.06],[5.5,9,.42],[6,7,.84],[7,4,.83],[8,2,1.1],[9.5,4,.45],[10,7,1.42]];
 for(let w=0;w<6;w++){
 let r=root[w],s=starts[w],b=(starts[w+1]-s)/12,mode=w===3||w===4,third=mode?3:4,six=mode?8:9;
 let chords=[[0,third,7,12],[5,six,12,16-(mode?1:0)],[7,12,14,19]];
 for(let bar=0;bar<3;bar++){
 let base=s+bar*b*4,c=chords[bar];
 for(let j=0;j<4;j++)note(base+.025*j,r+c[j]-12,3.76*b,.075-j*.007,[-.21,.29,-.54,.62][j],.24,.56,pad,.00098);
 let bass=r+c[0]-24;while(bass<41)bass+=12;
 note(base,bass,2.72*b,.072,0,.08,.47,[1,.31,.15],0,.36);
 for(let j=0;j<8;j++){let n=[0,1,2,3,2,1,3,2][j];note(base+b*j/2+.008*random(),r+c[n]-(n===3?0:0),.45*b,j%2?.043:.062,.39*sin(j*1.4),.016,.381,harp,0,2.83)}
 }
 for(let [t,x,len] of phrase){
 let pitch=x===4?third:x===9?six:x;
 if(w%2===1&&t===5.5)pitch=12;
 if(w===5&&t>=9.5)pitch=t===9.5?2:7;
 let lift=r<=55?12:0;
 note(s+b*t,r+pitch+lift,len*b,.139,.08,.045,.26,timbres[w],w===1?0:.00183,w===1?1.85:.44);
 if(w>=2&&t%2===0)note(s+b*t+.026,r+pitch+lift-12,len*b,.058,-.34,.086,.23,piano,.0011,1.4);
 }
 let end=starts[w+1];for(let j=0;j<8;j++){let p=r+[0,7,12,14,19,24,26,31][j];note(end-1.22+j*.139,p,.089,.028-j*.0025,-.6+j*.15,.039,.51,[1,.2],0,2.2)}
 // Response of a wooden resonator changes with the length of the bar.
 if(w===1||w===4)for(let k=0;k<12;k+=3){
  let shift=k%2?.31:0;
  note(s+b*(k+shift),r+[12,7,12,7][k/3],.142,.023,-.66,.012,.236,[1,.053,.021,.067],0,6.11)
 }
 // The roof has a high counter-line, ending in the dominant of the first bar.
 if(w===5)for(let [q,n] of [[.5,7],[3,12],[6,12],[8,9],[10,7]])note(s+b*q,r+n,1.37*b,.028,-.53,.194,.401,[1,.27,.063,.011],.0012,.51);
 let a=0,c=0,hp=0,x=0,y=0;
 let corner=[.071,.037,.054,.103,.026,.034][w],buffet=[.59,.39,.63,.76,.36,.265][w];
 let air=0,gust=0,side=0,low=0;
 for(let j=0;j<(12*b+1)*sr;j++){
 let time=j/sr,i=(floor((s-.5)*sr)+j+N)%N;
 a+=corner*(random()-a);c+=corner*(a-c);hp+=.017*(c-hp);
 x+=.044*(random()-x);y+=.08*(x-y);
 air+=.0065*(x-air);gust+=.014*(air-gust);
 let surf=.093*(buffet+.196*sin(time*(w===3?4.4:w===4?1.16:2.35)+w)+.079*cos(time*8.3))*min(1,time,max(0,12*b+1-time));
 if(w===4||w===0||w===2)surf*=1+.26*sin(time*2.1+.95)+.19*cos(time*4.5+.51);
 if(w===1||w===5){L[i]+=gust*surf*.27;R[i]+=air*surf*.23}
 low+=.123*(c-hp-low);side+=.092*(y-side);
 L[i]+=surf*(low+.28*side);R[i]+=surf*(low-.29*side)
 }
 if(w===3||w===1)for(let k=0;k<67;k++){
   let at=s+b*(.31+(random()+1)*5.31),p=r+[0,7,12,19,24][k%5];
   note(at,p,.029,.0029+.0012*random(),.84*random(),.011,.105,[1,.23,.048],0,12.1)
 }
 if(w===0||w===2||w===3)for(let j=0;j<3;j++)note(s+1.86+j*.21,r+24+[7,12,7][j],.081,.009,.61,.028,.09,[1],.007,1.7);
 }
 // Early reflections and a short, cross-fed diffuse tail, periodic at sample N.
 let l=L.slice(),r=R.slice();
 for(let i=0;i<22;i++){
 let d=floor(sr*(.029+.0148*i+random()*.011)),a=.043*exp(-i*.04);
 for(let j=0;j<N;j++){let p=(j+N-d)%N;L[j]+=a*(i%2?r[p]:l[p]);R[j]+=a*(i%2?l[p]:r[p])}
 }
 for(let channel of [L,R])for(let hz of [62,58]){
 let acc=0,k=1-exp(-twopi*hz/sr);
 for(let j=N-12000;j<N;j++)acc+=k*(channel[j]-acc);
 for(let j=0;j<N;j++){acc+=k*(channel[j]-acc);channel[j]-=acc}
 }
 let bytes=new ArrayBuffer(44+N*8),v=new DataView(bytes),out=new Float32Array(bytes,44);
 function string(offset,s){for(let j=0;j<s.length;j++)v.setUint8(offset+j,s.charCodeAt(j))}
 let i16=(p,x)=>v.setUint16(p,x,true),i32=(p,x)=>v.setUint32(p,x,true);
 string(0,'RIFF');i32(4,36+N*8);string(8,'WAVEfmt ');i32(16,16);i16(20,3);i16(22,2);i32(24,sr);i32(28,sr*8);i16(32,8);i16(34,32);string(36,'data');i32(40,N*8);
 const gain=1.754;
 for(let j=0;j<N;j++){out[j*2]=.86*Math.tanh(gain*L[j]/.86);out[j*2+1]=.86*Math.tanh(gain*R[j]/.86)}
 for(let channel=0;channel<2;channel++){
  let sum=0;for(let j=channel;j<out.length;j+=2)sum+=out[j];
  const dc=sum/N;for(let j=channel;j<out.length;j+=2)out[j]-=dc
 }
 return bytes
}
window.renderAudio=renderAudio;




function startLive(){
 const canvas=renderer.domElement,button=document.querySelector('button'),ring=document.querySelector('#wait');
 let ac,buf,src,mode='idle',elapsed=0,started=0,paused=false,history=[],state,trip,drag,orbitClock=0,last=0,frameTimes=[];
 const eye=target(K,N,false,true);
 const dive=make(quad,`varying vec2 tx;uniform vec2 center;uniform float zoom;uniform sampler2D oldView,newView;
 void main(){vec2 d=(tx-center)*vec2(.8,1.)/zoom;
 if(max(abs(d.x),abs(d.y))<.5)gl_FragColor=vec4(texture(newView,d*vec2(1.25,1.)+.5).rgb,1.);
 else gl_FragColor=texture(oldView,tx);}`,{center:u(new T.Vector2),zoom:u(0),oldView:u(layers[1].texture),newView:u(eye.texture)});
 function stop(){if(src){src.stop();src=null}}
 function sound(){stop();src=ac.createBufferSource();src.buffer=buf;src.connect(ac.destination);src.start(0,elapsed);started=ac.currentTime-elapsed}
 async function play(){
  if(mode==='loading')return;mode='loading';button.hidden=true;
  if(!ac)ac=new AudioContext({sampleRate:48000});
  await ac.resume();if(!buf){ring.hidden=false;await new Promise(r=>requestAnimationFrame(r));buf=await ac.decodeAudioData(await renderAudio());ring.hidden=true}
  elapsed=0;paused=false;reset();frameTimes=[];mode='play';sound()
 }
 function release(st){
 if(!st||!st.own)return;
 st.w.sc.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.geometry)o.geometry.dispose()})
 }
 function reset(){if(trip)release(trip.rev?trip.st:trip.child);trip=null;drag=null;for(let h of history)release(h.st);history=[];release(state);state=null}
 function enter(i,w=worlds[i],own=false,angle=0){
 return {i,w,own,target:V(-.36,1.2,0),theta:angle,phi:.126,dist:3.45,dest:3.45}
 }
 function explore(){
 stop();button.hidden=true;mode='explore';paused=false;orbitClock=0;reset();
 let i=max(0,durations.findIndex(t=>t>elapsed)-1);state=enter(elapsed>=39.96?0:i);
 }
 function paintView(st,to){
 let temp=worlds[st.i];worlds[st.i]=st.w;
 cam.aspect=.8;const w=pose(st.i,durations[st.i]+.8+.71*sin(orbitClock*.57));worlds[st.i]=temp;
 st.dist=mix(st.dist,st.dest,.29);
 let r=st.dist*cos(st.phi);cam.position.set(r*sin(st.theta),st.dist*sin(st.phi),r*cos(st.theta)).add(st.target);
 cam.lookAt(st.target);cam.fov=49;cam.updateProjectionMatrix();cam.updateMatrixWorld();w.dome.position.copy(cam.position);
 U.little.value=0;U.portal.value=0;U.nextWorld.value=U.tiles.value=null;
 lit(w,rt);resolve(rt,to);
 }
 function frame(ms){
 let dt=min(.1,(ms-last)*.001);last=ms;
 if(mode==='play'&&!paused){
 elapsed=ac.currentTime-started;
 if(elapsed>=40){elapsed=40;explore()}else{renderAt(elapsed);frameTimes.push(ms)}
 }else if(mode==='explore'){
 if(!paused)orbitClock+=dt;
 if(trip){
  let p=s((ms-trip.start)/1260);if(trip.rev)p=1-p;
  paintView(trip.st,layers[1]);paintView(trip.child,eye);
  dive.uniforms.center.value.set(mix(trip.x,.5,p),mix(trip.y,.5,p));dive.uniforms.zoom.value=.003*pow(334,p);
  show(dive,layers[0]);
  if(ms-trip.start>=1260){if(trip.rev){release(trip.child);state=trip.st}else state=trip.child;trip=null}
 }else paintView(state,layers[0]);finish(0)
 }
 requestAnimationFrame(frame)
 }
 function next(x,y){
 const rgba=new Uint16Array(4);
 renderer.readRenderTargetPixels(layers[0],min(K-1,floor(x*K)),min(N-1,floor(y*N)),1,1,rgba);
 const color=C(0).setRGB(...Array.from(rgba.slice(0,3),v=>T.DataUtils.fromHalfFloat(v))),hsl={};color.getHSL(hsl);
 let i=hsl.l<.08?5:hsl.s<.2?0:hsl.h<.053||hsl.h>.93?1:hsl.h<.195?4:hsl.h<.451?3:hsl.h<.687?2:5;
 let key=(Math.imul(floor(x*K),9137)^Math.imul(floor(y*N),43229)^color.getHex()^history.length)>>>0;
 let temp=worlds[i],st=stats[i];setup(i,key);
 const child=enter(i,worlds[i],true,(key%200-100)*.0032);
 worlds[i]=temp;stats[i]=st;
 history.push({st:state,x,y});trip={st:state,x,y,start:performance.now(),child}
 }
 canvas.onpointerdown=e=>{if(mode==='explore'&&!trip){drag={x:e.clientX,y:e.clientY,yaw:state.theta,p:state.phi};canvas.setPointerCapture(e.pointerId)}};
 canvas.onpointermove=e=>{if(!drag||!state)return;state.theta=drag.yaw+(drag.x-e.clientX)*.006;state.phi=max(-.36,min(1.42,drag.p+(e.clientY-drag.y)*.006))};
 canvas.onpointerup=e=>{if(drag&&state&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
  let r=canvas.getBoundingClientRect();next(cl((e.clientX-r.left)/r.width),cl(1-(e.clientY-r.top)/r.height))
 }drag=null};
 canvas.onwheel=e=>{if(mode!=='explore'||trip)return;e.preventDefault();
 if(e.deltaY<0&&state.dist>1.35){
 let r=canvas.getBoundingClientRect(),p=new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
 let ray=new T.Raycaster;ray.setFromCamera(p,cam);let hit=ray.intersectObject(state.w.sc,true)[0];
 if(hit&&hit.distance<90)state.target.lerp(hit.point,.17)
 }
 state.dest=min(86,max(.083,state.dest*exp(e.deltaY*.00128)))};
 window.onkeydown=e=>{
 if(e.repeat)return;
 if(e.code==='KeyE')explore();else if(e.code==='KeyT')play();
 else if(e.code==='Backspace'){e.preventDefault();if(mode==='explore'&&!trip&&history.length)trip={...history.pop(),child:state,rev:true,start:performance.now()}}
 else if(e.code==='Space'){e.preventDefault();if(mode==='idle')play();else if(mode==='play'||mode==='explore'){paused=!paused;if(mode==='play'){if(paused)stop();else sound()}}}
 };
 if(opt.has('monitor'))window.observation=()=>({mode,elapsed,paused,depth:history.length,angle:state?.theta,distance:state?.dist,world:state?.i,transition:!!trip,n:frameTimes.length,first:frameTimes[0],last:frameTimes.at(-1),perSecond:Array.from({length:40},(_,j)=>frameTimes.filter(t=>Math.floor((t-frameTimes[0])/1000)===j).length)});
 window.testLive=async()=>{
  const wait=t=>new Promise(r=>setTimeout(r,t));
  await play();await wait(6200);console.log('live',frameTimes.length,1000*(frameTimes.length-1)/(frameTimes.at(-1)-frameTimes[0]));
  onkeydown({code:'Space',preventDefault(){}});console.log('pause',paused);
  explore();await wait(360);next(.4,.51);await wait(1600);console.log('dive',state.i,history.length);
  onkeydown({code:'Backspace',preventDefault(){}});await wait(1450);console.log('return',state.i,history.length)
 };
 button.onclick=play;button.hidden=false;ring.hidden=true;requestAnimationFrame(frame)
}



// Photometry. All sensor reads use the final 8-bit buffer. Calibration is a separate authoring step,
// never called by the finished film. It sets the transmission of actual threads, never the child image.
const lut=Float64Array.from({length:256},(_,j)=>{let x=j/255;return x<=.04045?x/12.92:pow((x+.055)/1.055,2.4)});
const encode=x=>255*(x<=.0031308?12.92*x:1.055*pow(x,1/2.4)-.055);
function take(){let a=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);return a}
function delta(a,b){let s=0;for(let k=0;k<a.length;k++)s+=abs(a[k]-b[k]);return s/(W*H*3)}
function capture(t){renderAt(t);return take()}
function atPixel(p,i,x=0,y=0){
 let [cx,cy]=pixels[i];let j=(cx+x+W*(H-1-cy+y))*4;return Array.from(p.slice(j,j+3))
}
function integrate(a,r=1,dx=0,dy=0,margin=0){
 let tot=[0,0,0],n=0;
 let loX=max(0,Math.round((W-H*r)*.5+H*r*dx)+margin),hiX=min(W,Math.round((W+H*r)*.5+H*r*dx)-margin);
 let loY=max(0,Math.round((H-H*r)*.5+H*r*dy)+margin),hiY=min(H,Math.round((H+H*r)*.5+H*r*dy)-margin);
 for(let y=loY;y<hiY;y++)for(let x=loX;x<hiX;x++){
 let p=(y*W+x)*4;tot[0]+=lut[a[p]];tot[1]+=lut[a[p+1]];tot[2]+=lut[a[p+2]];n++
 }return tot.map(t=>t/n)
}
function unmap(c){let a=2.51-2.43*c,b=.03-.59*c;return (sqrt(b*b+.56*a*c)-b)/(2*a)}
window.calibrate=function(){
 if(W!==1080||H!==1350)throw Error("Use native gate");
 let h=target(9,9,false,true),a=new Uint16Array(81*4),material=make(quad,`varying vec2 tx;uniform sampler2D atlasImg;
 void main(){gl_FragColor=textureLod(atlasImg,tx,float(${Math.log2(tileSide)}));}`,{atlasImg:u(atlas.texture)});
 const guides=durations.slice(0,6).map((t,i)=>integrate(capture(t)));
 let solutions=[];
 for(let i=0;i<6;i++){
 let goal=[],gains=paintSamples[i].image.data;
 const pitch=118/1350,exposure=durations[i+1]+Math.log(pitch)/slope(i)-(i===5?1/60:0);
 let master=capture(exposure);
 show(material,h);renderer.readRenderTargetPixels(h,0,0,9,9,a);
 let t=durations[i],j=(i+1)%6;
 for(let k=0;k<81;k++)for(let m=0;m<3;m++){
 let linear=k===40?guides[j][m]:integrate(master,pitch,k%9-4,floor(k/9)-4)[m];
 goal.push(linear);gains[4*k+m]=unmap(linear)/palette[i][6];
 }
 paintSamples[i].needsUpdate=true;
 let before,after,progress=[],best=1e8,bestThread=gains.slice(),score=new Float64Array(81*4).fill(1e8);
 for(let rep=0;rep<12;rep++){
 let p=capture(t),m=integrate(capture(durations[j])),err=0,peak=0,v=atPixel(p,i);
 if(!rep)before=v;
 let pri=gains.slice(),bad=0;
 for(let k=0;k<81;k++){
 let rgb=atPixel(p,i,k%9-4,floor(k/9)-4);
 for(let b=0;b<3;b++){
 let observed=lut[rgb[b]],target=k===40?m[b]:goal[3*k+b];
 if(k===40)peak=max(peak,abs(encode(target)-rgb[b]));
 err+=abs(target-observed);
 let off=k*4+b,loss=abs(encode(target)-rgb[b]);
 if(loss<score[off]){score[off]=loss;bestThread[off]=pri[off]}
 if(loss>.502){
  bad++;gains[off]=min(2,max(.0001,gains[off]+(unmap(target)-unmap(observed))*(rep%2?.659:.945)/palette[i][6]))
 }
 }}
 progress.push([v,m.map(encode),peak,err/243]);let cost=peak+err*.001;
 if(cost<best){best=cost;after=v}
 paintSamples[i].needsUpdate=true;
 if((!bad&&rep>0)||rep>=7&&peak<.501)break;
 }
 gains.set(bestThread);paintSamples[i].needsUpdate=true;
 console.log("fit",i,JSON.stringify({before,after,pixel:pixels[i],best}));
 solutions.push({progress,pigments:Array.from(gains).filter((_,k)=>k%4!==3).map(x=>+x.toFixed(8))});
 }
 return solutions
}
window.audit=async function(){
 const parents=durations.slice(0,6).map(t=>capture(t));
 let loop=delta(parents[0],capture(40)),last=delta(parents[0],capture(2399/60)),p=capture(14.125);capture(36.4);
 let repeat=delta(p,capture(14.125)),hands=[],random=[];
 function row(i,t,hand=false,dx=0,dy=0){
 let sec=durations[i+1],r=coverage(i,sec-t),color=atPixel(parents[i],i,dx,dy);
 let pic=capture(t),child=integrate(pic,r,dx,dy,0);
 let transmitted=null;
 if(hand){draw(t,layers[0],i);finish(t);transmitted=integrate(take()).map(encode)}
 let err=child.map((v,k)=>abs(encode(v)-color[k])),linearErrors=child.map((v,k)=>255*abs(v-lut[color[k]]));
 return {i,t,refTime:durations[i],pixel:pixels[i].map((v,k)=>k?v-dy:v+dx),scale:r,parent:color,child:child.map(encode),transmitted,err,linearErrors,worst:max(...err),worstLinear:max(...linearErrors)}
 }
 for(let i=0;i<6;i++)hands.push(row(i,durations[i+1],true));
 let k=85471;const rand=()=>((k=Math.imul(1664525,k)+1013904223>>>0)/4294967296);
 for(let j=0;j<10;j++){let i=j<6?j:floor(rand()*6),r=2*(108+floor(rand()*397))/1350;random.push(row(i,durations[i+1]+Math.log(r)/slope(i)-(i===5?1/60:0)))}
 let satellites=[];
 for(let i=0;i<6;i++){
 let r=118/1350,t=durations[i+1]+Math.log(r)/slope(i)-(i===5?1/60:0),a=capture(t);
 for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++){
 if(!dx&&!dy)continue;
 let src=atPixel(parents[i],i,dx,dy),child=integrate(a,r,dx,dy,0).map(encode);satellites.push({i,dx,dy,src,child,error:max(...child.map((v,k)=>abs(v-src[k])))})
 }}
 return {gpu,loop,last,repeat,hands,random,satellites}
}

init().catch(fail);