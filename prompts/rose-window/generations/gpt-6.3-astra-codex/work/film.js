// The nave of Saint Alix. World metres. -Z east, +X south.
const search=new URLSearchParams(location.search),offline=search.has('render'),w=+(search.get('w')||(offline?1620:1080)),h=w*1.25
const canvas=document.createElement('canvas'),R=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:offline}),C=new T.PerspectiveCamera(54,.8,.001,75),scene=new T.Scene()
document.body.appendChild(canvas);R.setSize(w,h,false);R.autoClear=true
const {sin,cos,abs,PI,min,max,sqrt,pow,atan2,floor,exp}=Math,tau=2*PI,D=PI/180,V=(...a)=>new T.Vector3(...a),mix=(a,b,t)=>a+(b-a)*t,sat=x=>min(1,max(0,x)),sm=(a,b,x)=>{let v=sat((x-a)/(b-a));return v*v*(3-2*v)}
let seed=947127,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),pick=a=>a[floor(rand()*a.length)],range=(a,b)=>mix(a,b,rand())
function spline(keys,t,j=1,m=1){
 let i=0;while(i<keys.length-2&&keys[i+1][0]<t)i++
 let a=keys[i],b=keys[i+1],p=keys[max(0,i-1)],q=keys[min(i+2,keys.length-1)],d=b[0]-a[0],k=sat((t-a[0])/d),s=(b[j]-a[j])/d
 function slope(x,y,z){if(x==y||y==z)return 0;let u=(y[j]-x[j])/(y[0]-x[0]),v=(z[j]-y[j])/(z[0]-y[0]);return u*v<=0?0:2*u*v/(u+v)}
 return mix(a[j],b[j],k*k*(3-2*k))+d*k*(1-k)*m*((1-k)*slope(p,a,b)-k*slope(a,b,q))
}
const times=[[0,6.49029475],[1,6.526],[2.5,6.63],[4.7,6.896],[6.5,7.15],[8,7.36],[9.55,7.61],[10.85,10.54],[12.6,11.87],[15.8,12.14],[18,12.31],[20,12.53],[22,12.8],[23.8,13.16],[25.6,15.22],[27.5,16.70],[29.2,17.25],[30.8,17.72],[31.55,17.91],[32.65,18.65],[34.1,19.22],[34.98,19.73],[36.04,24.6],[36.97,29.35],[37.7,30.06],[39.1,30.405],[39.984,30.48441684],[40,30.48441684]]
function celestial(hour,day=0,moon=false){
 let i=hour*30,k=floor(i),a=sky[k],b=sky[k+1],l=moon?3:0
 if(!day)return V(...[l,l+1,l+2].map(j=>mix(a[j],b[j],i-k))).normalize()
 let [decl,eq]=dates[day+366],H=(hour+eq-12)*15*D,d=decl*D,f=49*D
 if(moon){let jd=2455462.5+day+hour/24-2451543.5,M=(115.3654+13.06499295*jd)*D,F=(93.272+13.22935*jd)*D,L=(218.316+13.176396*(jd-1.5))*D+6.289*D*sin(M),lat=5.128*D*sin(F),e=23.439*D;d=Math.asin(sin(lat)*cos(e)+cos(lat)*sin(e)*sin(L));H=(280.46061837+360.98564736*(jd-1.5))*D-atan2(sin(L)*cos(e)-Math.tan(lat)*sin(e),cos(L))}
 return V(sin(f)*cos(d)*cos(H)-cos(f)*sin(d),sin(f)*sin(d)+cos(f)*cos(d)*cos(H),cos(d)*sin(H))
}
function skyAt(t,manual,day=0){
 let hour=manual??spline(times,t),s=celestial(hour,day),l=celestial(hour,day,true),raw=s.clone()
 if(manual==null)s.lerp(celestial(times[0][1]),sm(38.15,39.97,t)).normalize()
 let night=1-sm(-.078,.025,s.y),moon=night>.52,dir=moon?l:s,EV=night*Math.log2(400000)
 return {s,l,dir,raw,hour,night,EV}
}
// Optical density, approximate readings at 400:20:720 nm. Normalized effective paths.
const filters=[
[1.13,1.09,1.06,1.02,.957,.9,.87,.86,.94,1,.68,.32,.17,.105,.073,.051,.042],
[.84,.98,.96,.87,.76,.62,.52,.46,.41,.36,.32,.304,.293,.284,.274,.265,.26],
[3.35,2.32,2,1.88,2.35,3.6,4.65,4.91,4.36,6.8,7.6,7.4,7.9,6.87,4.95,3.11,2.08],
[1.14,1.21,1.18,1.11,1.04,1.01,.995,.98,.985,1.01,1.07,1.14,1.21,1.29,1.38,1.48,1.59],
[4.45,4.15,5.07,6.68,7.85,8.22,8,7.48,6.7,6,5.55,5.12,4.78,4.43,4.2,3.93,3.65],
[1.41,1.28,1.13,1,.92,.88,.84,.86,.88,.92,.97,1.06,1.13,1.22,1.36,1.48,1.66]]
function spectrum(n,temp=5550){
 let X=0,Y=0,Z=0
 for(let i=0;i<=64;i++){
  let a=i/4,j=floor(a),w=400+i*5,T=filters[n],A=mix(T[j],T[min(j+1,16)],a-j)
  let e=pow(560/w,5)/(exp(14387800/(temp*w))-1)*pow(10,-A*[2.6,3.36,.46,4.5,.37,.21][n])
  let g=(c,b,d)=>exp(-.5*((w-c)*(w<c?b:d))**2)
  X+=e*(.362*g(442,.0624,.0374)+1.056*g(599.8,.0264,.0323)-.065*g(501.1,.049,.0382))
  Y+=e*(.821*g(568.8,.0213,.0247)+.286*g(530.9,.0613,.0322))
  Z+=e*(1.217*g(437,.0845,.0278)+.681*g(459,.0385,.0725))
 }
 let c=[3.2406*X-1.5372*Y-.4986*Z,-.9689*X+1.8758*Y+.0415*Z,.0557*X-.204*Y+1.057*Z],top=max(...c)
 return c.map(x=>max(.0025,x/top))
}
const pigments=filters.map((_,i)=>spectrum(i))
console.log('glass',JSON.stringify(pigments))
function paint(N){
 let c=document.createElement('canvas');c.width=c.height=N;let a=c.getContext('2d',{willReadFrequently:true});return [c,a]
}
function glassWindow(){
 const [can,g]=paint(2048),u=128
 g.translate(1024,1024);g.scale(u,-u);g.lineJoin='round';g.lineCap='round'
 const col=(p,l=1)=>'rgb('+pigments[p].map(v=>floor(255*v*l)).join(',')+')'
 const draw=(p,w=.014,l=range(.62,1))=>{if(p>=0){g.fillStyle=col(p,l);g.fill()}if(w>0){g.lineWidth=w;g.strokeStyle='black';g.stroke()}}
 function disk(x,y,r,p,w){g.beginPath();g.arc(x,y,r,0,tau);draw(p,w)}
 function line(x,y,X,Y,w){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);draw(-1,w)}
 function almond(y,b,h,p,w=.028){
  g.beginPath();g.moveTo(0,y-h);g.bezierCurveTo(b*1.34,y-h*.44,b*1.34,y+h*.44,0,y+h);g.bezierCurveTo(-b*1.34,y+h*.44,-b*1.34,y-h*.44,0,y-h);draw(p,w)
 }
 function ring(x,y,r,p,count,k=0){
  g.save();g.translate(x,y);g.scale(r,r);disk(0,0,1,p,.072)
  disk(0,0,.915,k,.032);disk(0,0,.83,p,.04)
  for(let j=0;j<count;j++){g.rotate(tau/count);almond(.53,1.39/count,.336,j%2?k:1,.026);disk(0,.595,.074,p,.024)}
  disk(0,0,.219,1,.04);disk(0,0,.126,5,.028);g.restore()
 }
 disk(0,0,5.83,2,.14)
 for(let i=0;i<24;i++){
  g.save();g.rotate((i+.5)*tau/24)
  let p=[2,0,1,3,2,4,0,2,3,0,4,1,2,0,3,1,4,2,0,3,2,1,0,4][i]
  g.beginPath();g.moveTo(0,0);g.arc(0,0,5.74,PI/2-PI/24,PI/2+PI/24);g.closePath();draw(p,.095)
  for(let j=0;j<18;j++){let y=1+j*.25;line(-y*.127,y,y*.127,y+.07,.012)}
  almond(3.46,.43,1.24,p,.07);almond(3.53,.345,.984,i%3?p:4,.035)
  for(let k=-1;k<=1;k++){disk(.156*k,3.59-.17*abs(k),.105,1,.02);disk(.156*k,3.59-.17*abs(k),.058,5,.01)}
  almond(2.95,.14,.37,1)
  ring(0,5.1,.565,i%2?1:p,8,i%3?2:0)
  g.rotate(PI/24);ring(0,4.36,.266,p,6,5)
  for(let j=0;j<5;j++)disk(0,5.57-.172*j,.064,1,.016)
  g.restore()
 }
 for(let i=0;i<12;i++){
  g.save();g.rotate((i+.5)*tau/12);let p=[0,2,3,4,2,0,3,0,2,4,1,0][i]
  almond(1.59,.41,1.15,p,.105);almond(1.57,.349,.97,p,.025);ring(0,1.875,.32,2,7,1)
  disk(0,1.17,.167,1,.025);g.restore()
 }
 ring(0,0,.8,0,12,2)
 for(let i=0;i<180;i++){g.save();g.rotate(i*tau/180);disk(0,5.77,.073,i%2?1:0,.018);g.restore()}
 // Three lancets. The last 4.8m of the atlas is wrapped into corner strips in a separate texture.
 // A foiled strip crossing a petal in the south-facing sector.
 g.save();g.translate(0,-.44)
 for(let i=0;i<9;i++){let x=1.31+i*.19;g.beginPath();g.rect(x,-.181,.19,.362);draw([2,0,4,1,3,2,0,1,2][i],.021);disk(x+.095,.121,.038,1,.014)}
 g.clearRect(1.665,-.42,.162,.326);g.clearRect(2.09,.109,.159,.264)
 g.clearRect(2.531,-.422,.158,.319)
 g.restore()
 let data=g.getImageData(0,0,2048,2048)
 for(let i=0;i<data.data.length;i+=4){let d=data.data,v=range(.68,1.17);for(let l=0;l<3;l++)d[i+l]*=v;d[i+3]=min(255,4*max(d[i],d[i+1],d[i+2]))}g.putImageData(data,0,0)
 let tex=new T.CanvasTexture(can)
 g.clearRect(-8,-8,16,16)
 // snapshot rose before reusing the drawing tools
 g.putImageData(data,0,0);let [rose,rctx]=paint(2048);rctx.drawImage(can,0,0);tex.image=rose;tex.needsUpdate=true
 g.clearRect(-8,-8,16,16)
 for(let i=-1;i<=1;i++){
  g.save();g.translate(3.78*i,-8)
  g.beginPath();g.moveTo(-1.76,0);g.lineTo(1.76,0);g.lineTo(1.76,3.24);g.quadraticCurveTo(1.64,4.24,0,4.85);g.quadraticCurveTo(-1.64,4.24,-1.76,3.24);g.closePath();g.clip()
  for(let j=-5;j<=5;j++)for(let k=0;k<13;k++){
   let x=j*.32,y=k*.39
   g.beginPath();g.rect(x-.16,y,.32,.39);draw(pick([0,0,1,2,2,3,4,5]),.016)
   if(k%3===2&&j%2)ring(x,y+.195,.153,2,6,1)
  }
  for(let j=-1;j<=1;j++){ring(j*1.066,2.45,.502,[2,0,3][j+1],8,1);ring(j*1.066,1.38,.47,[1,2,0][j+1],8,4)}
  ring(0,3.98,.721,0,12,2)
  if(!i){
   g.beginPath();g.rect(-1.81,2.08,1.41,2.38);draw(2,.037,.97)
   for(let row=0;row<9;row++){line(-1.8,2.08+row*.27,-.41,2.08+row*.27,.018);disk(-1.10,2.21+row*.27,.126,row%2?4:1,.015)}
   g.clearRect(-.76,.05,1.52,.91)
   for(let j=-1;j<=2;j++){
    let x=j*.142
    g.beginPath();g.moveTo(x-.071,.376-.024*j);g.lineTo(x-.071,.845)
    g.quadraticCurveTo(x,.99,x+.071,.845);g.lineTo(x+.071,.376-.024*j);g.closePath()
    draw([0,1,2,4][j+1],.009,.99);disk(x,.84,.049,j%2?1:5,.009)
   }
  }
  for(let j=-4;j<=4;j++){
   let x=j*.35
   if(j%3==0&&i!==0){
    g.save();g.translate(x,1.12)
    disk(0,1.61,.18,1,.024);disk(0,1.57,.096,5,.017)
    almond(1.057,.169,.43,j===0?0:4)
    almond(.643,.167,.42,2)
    for(let s of [-1,1]){g.save();g.translate(s*.19,1.19);g.rotate(s*.46);almond(0,.074,.236,5);g.restore()}
    g.restore()
   }
  }
  for(let j=1;j<7;j++)line(-1.83,j*.67,1.83,j*.67,.018)
  g.restore()
 }
 return [tex,new T.CanvasTexture(can)]
}
let [rose,panes]=glassWindow()
const makeNoise=()=>{let n=512,b=new Uint8Array(n*n*4);for(let i=0;i<b.length;i++)b[i]=floor(rand()*256)
 let tex=new T.DataTexture(b,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex}
const noise=makeNoise()

const uniforms={},U=(n,v)=>uniforms[n]={value:v}
for(let [n,v] of Object.entries({rose,panes,noise,nearZ:.001,clock:0,sun:V(),moon:V(),dir:V(),night:0,illum:1,shad:null,smat:new T.Matrix4(),span:1}))U(n,v)
const optics=`
uniform sampler2D rose,panes,noise;
uniform vec3 dir,sun,moon;
uniform float clock,night,illum,nearZ;
float hi(vec3 v){return max(max(v.r,v.g),v.b);}
float sq(float x){return x*x;}
vec3 heat(){return mix(vec3(1.29,.68,.53),vec3(1.,1.,1.),smoothstep(.0,.41,dir.y)+night*.43);}
vec4 glass(vec2 p,bool flank,float pen){
 float x=p.x,y=p.y;
 if(flank&&abs(x)>6.){x=mod(x+2.,4.)-2.;y-=3.6;if(abs(x)>1.67||y<.24||y>5.08)return vec4(0);return textureLod(panes,vec2(x+3.78,y-.24)/16.+vec2(.5,0),pen);}
 vec2 a=vec2(x,y-(flank?7.36:10.61));
 if(dot(a,a)<sq(5.96))return textureLod(rose,a/16.+.5,pen);
 if(!flank&&abs(x)<5.72&&y>.22&&y<5.09)return textureLod(panes,vec2(x,y-.22)/16.+vec2(.5,0),pen);
 return vec4(0);
}
vec4 tracePane(vec3 p,vec3 d,float spread){
 vec2 rem=vec2(d.x>0.?8.:-8.,d.z>0.?22.:-14.);
 vec2 tr=(rem-p.xz)/(sign(d.xz)*max(abs(d.xz),vec2(1e-5))+vec2(1e-8));
 float t=min(tr.x,tr.y);vec3 q=p+t*d;
 bool flank=tr.x<tr.y;
 float blur=max(.0,log2(max(.001,128.*(.0093*t+spread))));
 return glass(vec2(flank?q.z:q.x,q.y),flank,blur);
}
vec4 beam(vec3 p){
 vec4 lamp=tracePane(p,dir,0.)*smoothstep(.0,.036,dir.y);
 if(dir.x!=0.){
  for(int i=0;i<2;i++){
   float x=i==0?-4.64:4.64;
   float t=(x-p.x)/dir.x;
   float z=4.*floor((p.z+t*dir.z)*.25+.5);
   if(t>0.&&z!=0.&&z>=-12.&&z<=20.){
    vec2 delta=vec2(x,z)-p.xz;
    float alongRay=dot(delta,dir.xz)/dot(dir.xz,dir.xz);
    float blur=alongRay*.00465;
    if(alongRay>.53&&p.y+alongRay*dir.y<14.4)lamp*=smoothstep(.54-blur,.54+blur,length(delta-dir.xz*alongRay));
   }
  }
 }
 return lamp;
}
float hash(vec2 p){vec3 t=fract(vec3(p.xyx)*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
`
const vert=optics+`
attribute vec4 loc,rot,dim,anchor,pig;
varying vec3 P,N,Q,B,A,M;
varying vec4 F,G;
vec3 turn(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
 vec3 l=position*dim.xyz;
 vec3 p=turn(l,rot)+loc.xyz;
 float kind=loc.w;
 vec3 a=anchor.xyz;
 float move=anchor.w;
 vec3 shift=vec3(0.);
 float t=clock*6.2831853;
 if(move==1.)shift.x=.0037*sin(t*.275+pig.a);
 if(move==2.)shift.z=.042*sin(t*.025+pig.a);
 if(move==3.||move==4.){float phi=move==3.?1.06*sin(t*.825):t*.175;vec2 q=p.xy-a.xy;p.xy=a.xy+mat2(cos(phi),sin(phi),-sin(phi),cos(phi))*q;}
 if(move==5.){float f=fract(clock*.15+pig.a);shift=vec3(.012*f+.003*sin(t*.2+pig.a*8.),.108*f,.01*f);}
 if(move==6.){float f=fract(clock*.275+pig.a);shift=vec3(sin(t*.1+pig.a)*.009+.017*f,.061*f,0.);}
 if(move==7.)shift=vec3(cos(t*.075+pig.a)*.13,sin(t*.45+pig.a)*.012,.12*sin(t*.075+pig.a));
 if(move==8.)shift.z=.023*sin(t*.05+pig.a);
 if(kind==8.){
  float stepCycle=t*(move==8.?.95:.575)+pig.a*8.;
  float dh=loc.y-a.y;
  float leg=step(.0028,dh);
  float signSide=sign(loc.x-a.x);
  float walk=sin(stepCycle)*signSide*(move==8.?1.:.37);
  float anim=(leg>.5?-1.:1.)*walk;
  if(dh<.0028||abs(loc.x-a.x)>.00098){
   float hinge=loc.y+dim.y*.45;
   p.z+=anim*(hinge-p.y)*.387;
   p.y+=max(.0,anim)*.00043;
  }
  shift.y+=.00018*(.5+.5*cos(2.*stepCycle));
 }
 if(move==9.)shift.y=.073*sin(t*.05);
 if(move==11.)shift=vec3(sin(t*.05+pig.a)*.021,.073*sin(t*.025+pig.a),.016*sin(t*.075+pig.a));
 if(move==12.)shift=vec3(.0015*sin(t*1.5+pig.a),.0011*sin(t*2.+pig.a),.00046*cos(t*.85+pig.a));
 if(move==13.)shift.z=.079*sin(t*.05+pig.a*.24+2.27);
 if(move==14.){float phi=.75*sin(t*1.2);vec2 q=p.yz-a.yz;p.yz=a.yz+mat2(cos(phi),sin(phi),-sin(phi),cos(phi))*q;}
 if(move==10.)shift.y=-.046*fract(t*.32+pig.a);
 a+=shift;p+=shift;
 Q=l;M=dim.xyz;B=p;A=a;
 vec4 f=vec4(0);float rise=1.;
 if(kind>=0.){
  f=beam(a);
  float light=max(hi(f.rgb),.39*f.a);
  rise=smoothstep(.056,kind==0.?.175:(kind==7.||kind==8.?.451:.385),light);
  if(kind==0.||kind==5.)rise=smoothstep(.015,.08,light);
  p.y=mix(a.y-.002,p.y,rise);
 }
 N=turn(normal/dim.xyz,rot);F=vec4(pig.rgb,kind);G=vec4(f.rgb,rise);P=p;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 if(projectionMatrix[2][3]==0.&&kind==-1.)gl_Position=vec4(2.,2.,2.,1.);
 if(rise<=.001||distance(cameraPosition,p)>dim.w)gl_Position=vec4(2.,2.,2.,1.);
}`
const frag=optics+`
varying vec3 P,N,Q,B,A,M;
varying vec4 F,G;
uniform sampler2D shad;
uniform mat4 smat;
uniform sampler2D mirrorTexture;
uniform vec2 pix;
uniform float mirrorCut, mirrorHeight;
uniform vec3 punts[12];
vec3 reflected(vec2 slopes){
 vec2 q=gl_FragCoord.xy*pix;
 q.y=1.-q.y;
 vec2 tc=clamp(q+slopes,.002,.998);
 return texture2D(mirrorTexture,tc).rgb;
}
uniform float span;
float shade(vec3 p,vec3 n){
 vec3 v=(smat*vec4(p+n*span*.00042,1.)).xyz*.5+.5;
 if(max(abs(v.x-.5),abs(v.y-.5))>.499)return 1.;
 float f=0.;for(int i=0;i<4;i++){vec2 o=vec2(i%2,i/2)-.5;f+=smoothstep(-.000006,.000006,texture2D(shad,v.xy+o*.0005).r-v.z+span*.000019);}
 return .23+.77*f*.25;
}
float grout(vec2 u,float m){
 vec2 v=.5-abs(fract(u)-.5);
 return smoothstep(0.,m+min(.15,length(fwidth(u))*.33),min(v.x,v.y));
}
float block(vec2 p,float m,float vary){
 p.x+=.47*mod(floor(p.y),2.);
 return mix(.28,.8+vary*(hash(floor(p))-.5),grout(p,m));
}
vec3 candle(vec3 c,float x){return c+vec3(1.,.324,.052)*x;}
void main(){
 if(mirrorCut>.5&&P.y<mirrorHeight+.00004)discard;
 float k=floor(F.w+.5);
 bool town=k>=0.;
 vec3 delta=cameraPosition-P;float dist=length(delta);
 vec3 v=delta/dist,n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec2 u=abs(n.y)>.64?P.xz:vec2(abs(n.x)>.64?P.z:P.x,P.y);
 vec3 alb=F.rgb,em=vec3(0);float wet=.0,ao=1.,trim=1.;
 vec4 lit=town?G:beam(P);
 if(k==-1.){
  bool side=abs(P.x)>7.999&&abs(n.x)>.8;
  vec2 a=vec2(side?P.z:P.x,P.y);
  vec4 g=glass(a,side,clamp(log2(max(.001,dist*.19)),0.,3.));
  if(g.a>.06||length(a-vec2(0.,side?7.36:10.61))<5.83){
   float light=max(.0,-dot(n,dir)),glint=max(0.,dot(-v,dir));
   vec2 uv=vec2(a.x,a.y)+.006*texture2D(noise,a*.21).xy;float came=grout(uv*vec2(3.31,4.81),.038);vec3 col=g.rgb*mix(.17,1.,came)*(.75+.36*texture2D(noise,a*.041).r)*(.57+light*1.53+pow(glint,96.)*3.24)*heat();
   col+=mix(vec3(1.,.73,.31),vec3(.72,.88,1.23),night)*(pow(glint,2800.)*1.95+smoothstep(.999978,.999995,glint)*16.);
   if(side&&P.x<0.&&dir.x>0.)col=mix(col,vec3(.22,.34,.55),.27);
   gl_FragColor=vec4(col*mix(1.,.62,night)+.004,1.);return;
  }
  lit*=.035;
 }
 float scale=town?165.:1.;
 vec3 gr=texture2D(noise,u*scale*.048).rgb,mid=texture2D(noise,u*scale*.75).rgb,micro=texture2D(noise,u*scale*5.3).rgb;
 float mottled=dot(gr,vec3(.16,.11,.07))+.21*mid.x+.14*micro.z;
 n=normalize(n+(mid-.5)*.073+(gr-.5)*.058);
 vec3 luminous=lit.rgb*heat()*illum;
 if(!town){
  vec2 stone=u+vec2((mid.r-.5)*.0012+(gr.r-.5)*.003);
  float relief=block(stone*(k==-3.?vec2(1.35,2.28):vec2(1.32,2.89)),.019,.32);
  trim=.57+mottled*.78;
  if(k==-3.){
   trim*=relief;wet=.14;
   vec2 q=P.xz-vec2(-2.,3.);float r=length(q);if(r<2.1){
    float a=atan(q.y,q.x),d=abs(fract(r*6.4)-.5);
    if(d<.092&&abs(sin(3.*a+floor(r*6.4)*1.049))>.13)alb*=vec3(.22,.266,.32);
    if(abs(r-2.04)<.024)alb*=vec3(.8,.52,.21);
   }
  }
  if(k==-1.||k==-2.)trim*=relief;
  if(k==-4.){trim*=.64+.27*sin(u.x*199.+gr.x)+.35*mid.g;alb*=vec3(.93,1.34,1.32);}
  if(k==-2.&&abs(abs(P.x)-4.64)<.905&&P.y<1.6){
    float band=2.-smoothstep(.05,.076,abs(P.y-.42))-smoothstep(.02,.043,abs(P.y-.29));
    em+=vec3(.286,.102,.012)*band*(.72+gr.g*.47);
   }
   if(k==-6.)em=vec3(5.,1.64,.13);
  ao=.49+.51*smoothstep(.0,2.7,P.y);
  if(k==-3.)ao=.85;
  float grime=texture2D(noise,.002*P.xy+.00035*P.z).x;
  trim*=.78+.29*grime+.13*mid.g;
 }else{
  float local=B.y-A.y;
  ao=.46+.54*smoothstep(.0,.041,local);
  trim=.63+.75*mottled;
  if(k==0.){
    vec2 cob=u*vec2(647.,868.)+gr.rg*.11+mid.rg*.069;
    vec2 bevel=fract(cob+vec2(.47*mod(floor(cob.y),2.),0.))-.5;
    float cut=1.-smoothstep(.24,1.18,length(fwidth(cob)));
    n=normalize(n+vec3(bevel.x,0.,bevel.y)*(.18+.72*pow(2.*max(abs(bevel.x),abs(bevel.y)),5.))*cut);
    trim*=mix(.708,block(cob,.122,.52),cut);wet=.33;ao=.85;
    float pools=smoothstep(1.25,1.53,gr.r+gr.g+.115*mid.r);
    if(P.z>-.059&&P.z<1.35&&abs(P.x)<.047){
     float r=abs(P.x)+.002*(gr.x-.5)+.0013*sin(P.z*34.);
     float track=exp(-sq((r-.0063)*437.))*(.28+.68*gr.g);
     float bank=smoothstep(.018,.034,r);
     pools=clamp(pools+.21*track+.22*bank,0.,1.);
     trim*=(1.-.17*track-.32*bank)*(.77+.5*gr.x);
     alb=mix(alb,vec3(.179,.126,.083),bank*.45+.29*track);
    }
    wet=.19+.64*pools;
    trim*=1.12-.48*pools;
    if(mirrorCut<.5&&abs(P.y-mirrorHeight)<.0012&&n.y>.75){
     vec3 skyPatch=reflected(n.xz*.097+vec2(0.,.001));
     em+=skyPatch*(.016+.24*pools)*(.32+.75*pow(1.-abs(v.y),3.));
    }
  }
  if((k==1.||k==11.)&&abs(n.y)<.25){
    trim*=.84+.18*mid.r+.15*gr.b;
    trim*=1.-.27*smoothstep(.24,.52,abs(Q.y/M.y));
  }
  if(k==1.&&abs(n.y)<.25){
   vec2 coord=vec2(abs(n.x)>.58?Q.z:Q.x,Q.y);
   vec2 size=vec2(abs(n.x)>.58?M.z:M.x,M.y);
   vec2 uv=(coord/size+.5)*max(vec2(1.),floor(size/vec2(.010,.014)));
   vec2 c=abs(fract(uv)-.5);float rnd=hash(floor(uv)+floor(A.xz*42.+.001));
   if(c.x>.443||c.y>.449||abs(c.x-c.y)<.028&&rnd>.69)alb=vec3(.082,.041,.021);
   if(c.x<.23&&c.y<.291&&rnd>.085){
    alb=vec3(.036,.042,.057);
    if(c.x<.028||c.y<.022)alb*=2.2;
    else if(rnd<.48+night*.355)em=vec3(1.,.389,.061)*(.275+night*.81)*(.68+.5*rnd);
   }
   ao*=.77+.23*sin(PI_CONST*(Q.y/M.y+.5));
  }
  if(k==2.){
    vec2 tile=vec2(abs(n.x)>abs(n.z)?P.z:P.x,P.y)*vec2(516.,802.);
    tile.x+=.5*mod(floor(tile.y),2.);
    trim*=.7+.49*fract(tile.y);
    trim*=mix(.72,block(tile,.101,.34),1.-smoothstep(.49,1.75,length(fwidth(tile))));wet=.13;
    alb=mix(alb,vec3(.143,.173,.077),.26*smoothstep(.73,1.,gr.x));
  }
  if(k==3.)trim*=.83+.135*sin(dot(u,vec2(18200.,1524.))+gr.b*2.);
  if(k==4.)wet=.6;
  if(k==11.){
    trim*=.81+.23*gr.r+.11*mid.g;
    if(min(M.x,M.z)>.0025&&M.y>.003&&max(M.x,M.z)>.0075&&abs(n.y)<.6)
      trim*=mix(.91,block(u*vec2(373.,721.)+gr.xy*.053,.065,.34),.78);
  }
  if(k==14.){float froth=texture2D(noise,vec2(1.25*P.x,P.y*.37+clock*.075)).r;alb=vec3(.23,.49,.68);em=(.14+.49*froth)*vec3(.58,.77,.98);wet=.85;}
  if(k==13.){trim*=.85+.21*gr.z;trim*=.69+.31*grout(P.xy*vec2(228.,52.),.045);}
  if(k==5.){
    vec2 uv=P.xz;
    
    float tide=6.28318531*clock*.025;
    vec2 flow=texture2D(noise,uv*vec2(.053,.145)+vec2(sin(tide),cos(tide))*.0051).rg-.5;
    vec2 capillary=texture2D(noise,uv*vec2(.277,.54)+vec2(sin(2.*tide),cos(2.*tide))*.0066+.002*flow).rg-.5;
    vec2 breeze=texture2D(noise,uv*vec2(.716,1.178)+vec2(cos(3.*tide),sin(3.*tide))*.0095+.001*capillary).rg-.5;
    float wake=0.;
    if(dist<1.1)for(int i=0;i<12;i++){
     vec3 o=punts[i];
     float phase=.157079633*clock+o.z;
     vec2 q=uv-o.xy-vec2(.0,.042*sin(phase));
     q.y*=cos(phase)>0.?1.:-1.;
     float path=abs(q.x)-.37*(.018-q.y);
     float width=exp(-abs(path)*135.-abs(q.y)*25.)*(1.-smoothstep(.006,.022,q.y))*abs(cos(phase));
     wake+=width*sin(path*993.+phase*5.);
    }
    vec2 slope=flow*.048+capillary*.031+breeze*.018+wake*vec2(.032,.041);
    n=normalize(vec3(slope.x,1.,slope.y));
    float fresnel=.046+.89*pow(1.-max(.0,dot(n,v)),4.);
    float canal=1.-smoothstep(.77,1.61,dist);
    float realReflection=(1.-mirrorCut)*(1.-smoothstep(.001,.004,abs(mirrorHeight-P.y)));
    vec3 ray=reflect(-v,n);
    vec3 skyReflection=ray.y>0.?tracePane(P,ray,.33).rgb:vec3(0.);
    vec3 reflectedLight=skyReflection;
    if(realReflection>.01){
     vec2 delta=slope*vec2(.46,.71);
     reflectedLight=mix(skyReflection,reflected(delta)+.17*skyReflection,realReflection);
    }
    alb*=vec3(.51,.46,.57)*(.8+flow.y*.42+capillary.x*.4);
    wet=.54;ao=1.;
    em+=reflectedLight*(.145+.47*fresnel+.032*canal)+vec3(.001,.024,.035)+vec3(.07,.18,.22)*pow(abs(wake),3.);
  }
  if(k==7.){
    float glass=grout((P.xy+vec2(P.z,0.))*vec2(940.,641.),.085);
    em+=F.rgb*(1.12+night)*(.58+.25*glass+.42*gr.r);
   }
  if(k==12.)em+=1.17*lit.rgb;
  if(k==9.){if(hash(gl_FragCoord.xy)>.165)discard;em+=.09;}
 }
 vec3 light=normalize(dir);
 float direct=max(.0,dot(light,n)),sky=.5+.5*n.y;
 float sh=shade(P,n);
 vec3 bounce=mix(vec3(.041,.042,.09),vec3(.089,.166,.317),sky)*mix(1.,.53,night);
 if(!town){
  bounce+=vec3(.292,.174,.058)*(.65+.35*sin(P.z*1.57))*max(.0,.47+.46*n.x+.22*n.y)*mix(1.,.55,night);
  bounce+=vec3(.027,.134,.445)*(.38+.62*max(.0,cos(P.y*3.7+P.z*.75)))*max(.0,1.-abs(abs(P.x)-4.64)*.79);
  bounce+=vec3(.12,.035,.074)*max(.0,sin(P.x*1.69+P.z*.42));
  bounce+=tracePane(P,dir,.91).rgb*.105*illum;
 }else bounce+=vec3(.187,.087,.024)*(.55+1.2*night)*exp(-max(0.,P.y-A.y)*38.);
 if(town){
   float bank=length(vec2(abs(P.x+.863)-.051,mod(P.z+7.05,.1)-.05));
   float street=length(vec2(abs(P.x)-.032,mod(P.z-.154,.092)-.046));
   float r=min(street,bank);
   bounce+=vec3(1.,.315,.042)*(.91+1.4*night)/(1.+sq(r*164.)+sq((P.y-A.y-.013)*135.));
   if(k==0.||k==5.) bounce+=vec3(.07,.126,.232);
  }
 vec3 rad=bounce+luminous*(.41+sh*(.44+3.06*direct));
 vec3 rgb=ao*alb*trim*rad;
 vec3 halfDir=normalize(v+light);
 rgb+=wet*(.16+.84*sh)*luminous*(pow(max(.0,dot(n,halfDir)),32.)*.93+.21*pow(1.-abs(dot(v,n)),3.));
 rgb+=em;
 float mist=1.-exp(-dist*.006);
 rgb=mix(rgb,vec3(.046,.088,.17)*mix(1.,.51,night),mist);
 gl_FragColor=vec4(rgb,1.);
}`.replace('PI_CONST','3.141593')
const mat=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide})
const depthMat=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',side:T.DoubleSide})
const targets=(x,y,depth=true)=>{let r=new T.WebGLRenderTarget(x,y,{type:T.HalfFloatType,depthBuffer:depth});if(depth)r.depthTexture=new T.DepthTexture(x,y,T.UnsignedIntType);return r}
const mirror=targets(Math.round(w*.56),Math.round(h*.56)),reflectionCam=C.clone()
U('mirrorTexture',null);U('mirrorCut',0);U('mirrorHeight',0);U('punts',Array.from({length:12},()=>V(90,90,0)))
const shadow=targets(2048,2048),S=new T.OrthographicCamera(-1,1,1,-1,.01,68),frame=targets(w,h),lightmap=targets(w/2|0,h/2|0,false),lens=targets(w,h,false),prev=targets(w,h,false)
uniforms.shad.value=shadow.depthTexture
const post=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);post.add(quad);quad.frustumCulled=false
const pass=code=>new T.ShaderMaterial({uniforms,vertexShader:'varying vec2 uvp;void main(){uvp=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:optics+`
varying vec2 uvp;
uniform sampler2D image,depth,vol,previous,lensed;
uniform mat4 rayMat;
uniform vec3 eye;
uniform vec2 pix;
uniform float focus,coef,weight,grain,ev,stage;
float zeye(float z){return (nearZ*75.)/(75.-z*(75.-nearZ));}
vec3 worldRay(vec2 q){return (rayMat*vec4(q*2.-1.,1.,1.)).xyz;}
`+code,depthWrite:false,depthTest:false})
for(let [n,v] of Object.entries({image:frame.texture,depth:frame.depthTexture,vol:lightmap.texture,previous:prev.texture,lensed:lens.texture,rayMat:new T.Matrix4(),eye:V(),pix:new T.Vector2(1/w,1/h),focus:1,coef:1,weight:1,grain:0,ev:1,stage:1}))U(n,v)
const scatter=pass(`
void main(){
 vec3 ray=worldRay(uvp);
 float z=min(43.,zeye(texture2D(depth,uvp).r));
 vec3 sum=vec3(0.);float j=hash(gl_FragCoord.xy);
 for(int i=0;i<24;i++){
  float t=(float(i)+j)/24.;
  vec3 p=eye+ray*(z*t);
  vec4 glass=tracePane(p,dir,.043);
  float smoke=texture2D(noise,p.xy*.0071+vec2(clock*.0008,p.z*.004)).x;
  sum+=glass.rgb*(.33+smoke*1.12);
 }
 float angle=pow(max(.0,dot(normalize(ray),dir)),8.);
 vec3 shafts=sum*heat()*illum*(.007+.013*angle)*(z+1.85*(1.-exp(-z*13.)))/24.;
 vec3 glow=vec3(0.);
 for(int k=0;k<13;k++){float a=float(k)*2.39996;vec2 off=vec2(cos(a),sin(a))*float(k)*pix*2.25;glow+=max(vec3(0.),texture2D(image,uvp+off).rgb-.515);}
 gl_FragColor=vec4(shafts+glow*.018,1.);
}`)
const finish=pass(`
float blur(vec2 uv){float d=zeye(texture2D(depth,uv).r);return min(19.,coef*abs(1.-focus/d));}
void main(){
 float r=blur(uvp);
 vec3 col=texture2D(image,uvp).rgb;
 if(r>.48){
  float total=1.;float j=hash(gl_FragCoord.xy)*6.28;
  for(int k=1;k<=19;k++){float a=float(k)*2.39996+j;float f=sqrt(float(k)/19.);vec2 q=uvp+r*pix*f*vec2(cos(a),sin(a));
  float b=blur(q);float wt=smoothstep(-.6,.6,b-r*f);col+=texture2D(image,q).rgb*wt;total+=wt;}
  col/=total;
 }
 float z=zeye(texture2D(depth,uvp).r);
 vec3 ray=worldRay(uvp);
 vec3 pos=z*ray;
 vec3 norm=normalize(cross(dFdx(pos),dFdy(pos)));
 float blocked=0.;float rnd=hash(gl_FragCoord.xy)*6.28;
 for(int i=0;i<18;i++){
  float a=rnd+float(i)*2.39996;float r=.0018+.067*sq(float(i)/18.);
  vec2 q=uvp+vec2(cos(a),sin(a)) * r;
  float d=zeye(texture2D(depth,q).r);vec3 dd=worldRay(q)*d-pos;
  blocked+=max(0.,dot(normalize(dd),norm)-.065)*(1.-smoothstep(.007,.119,length(dd)/z));
 }
 col*=max(.24,1.-blocked*.108);
 vec3 haze=texture2D(vol,uvp).rgb;
 for(int i=0;i<6;i++){float a=float(i)*1.0472;haze+=texture2D(vol,uvp+vec2(cos(a),sin(a))*pix*3.7).rgb;}
 col+=haze/7.;
 col*=ev*(1.-.93*dot(uvp-.5,uvp-.5));
 gl_FragColor=vec4(col,1.);
}`)
const accumulator=pass(`
 void main(){gl_FragColor=mix(texture2D(previous,uvp),texture2D(lensed,uvp),weight);}
`)
const scratch=offline?targets(w,h,false):null
const output=pass(`
void main(){
 vec3 c=texture2D(lensed,uvp).rgb;
 if(weight<.99)c=mix(texture2D(previous,uvp).rgb,c,weight);
 c=max(vec3(0.),c-.005);
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
 c=mix(vec3(dot(c,vec3(.225,.69,.085))),c,1.11);
 c=pow(clamp(c,0.,1.),vec3(.4545));
 c+=.014*(hash(gl_FragCoord.xy+grain)-.5);
 gl_FragColor=vec4(c,1.);
}`)

