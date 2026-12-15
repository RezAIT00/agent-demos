// Independently seeded landscape cameras. One instanced draw list per primitive.
// The clip-space viewport transform packs the square frusta without sharing their depth.
const tileSide=offline?256:128,atlas=target(tileSide*9,tileSide*9,true,true);
atlas.texture.generateMipmaps=true;atlas.texture.minFilter=T.LinearMipmapLinearFilter;
const nearAtlas=target(offline?2304:768,offline?2304:768,true,true);
nearAtlas.texture.generateMipmaps=true;nearAtlas.texture.minFilter=T.LinearMipmapLinearFilter;
const pigmentBook=/*CAL*/null;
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
