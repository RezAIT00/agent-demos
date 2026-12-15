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
