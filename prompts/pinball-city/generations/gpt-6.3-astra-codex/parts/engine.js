const query=new URLSearchParams(location.search),offline=query.has('render'),fast=query.has('draft'),width=+(query.get('w')||(offline?1620:1080)),height=width*1.25;
const rr=new T.WebGLRenderer({powerPreference:'high-performance',antialias:false,preserveDrawingBuffer:offline});rr.setSize(width,height,false);document.body.prepend(rr.domElement);
let scene=new T.Scene(),cam=new T.PerspectiveCamera(46,.8,.55,6000),V=T.Vector3,v3=(...a)=>new V(...a),O=new T.Object3D(),group=()=>new T.Group();
scene.background=new T.Color(.009,.016,.063);
let seed=37439,rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[floor(rnd()*a.length)],ran=(a,b)=>mix(a,b,rnd());
let pink=0xff1262,peach=0xff7231,gold=0xffae28,ice=0x1af1ff,blue=0x1572ff,lime=0x10ff9b,violet=0x9e42ff,white=0xffe7c4,steel=0x9cadcc,dark=0x151530,black=0x06091b,teal=0x007997,red=0xfa1b42,palette=[pink,ice,gold,lime,blue,violet,peach],metal=-1,facade=-2,rubber=-3,screen=-4,ground=-5,skin=-6,cloth=-7,glass=-8;
const U={tm:{value:0},gt:{value:0},keyC:{value:v3()},ballP:{value:[v3(),v3(),v3()]},power:{value:v3()},road:{value:null},warning:{value:0}};
const vert=`
attribute vec4 ink;
attribute vec3 dim;
varying vec4 col;
varying vec3 N,P,local,sz;
varying vec2 tuv;
uniform float tm;
uniform vec3 ballP[3];
void main(){
 vec3 p=position;col=ink;tuv=uv;sz=dim;
 mat4 M=modelMatrix*instanceMatrix;
 if(col.a<=-10.){
 float a=dot(floor(M[3].xz*.25),vec2(1.45,4.37));float walk=sin(tm*3.7+a);
 float away=1.-smoothstep(14.,31.,distance(M[3].xz,ballP[0].xz));
 if(col.a<-10.5){float swing=(p.y-.5)*walk*sign(col.a+11.5);p.z+=swing*1.7;p.y+=abs(swing)*.10;}
 M[3].y-=away*.23;M[3].x+=.16*walk+away*sign(M[3].x-ballP[0].x)*1.5;
 col.a=-7.;
 }
 N=normalize(mat3(M)*(normal/(dim*dim)));P=(M*vec4(p,1.)).xyz;local=position*dim;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const noise=`
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float sq(float x){return x*x;}
vec3 env(vec3 r,vec3 p){
 vec2 d=vec2(atan(r.z,r.x),r.y);
 vec3 c=mix(vec3(.025,.042,.13),vec3(.064,.135,.27),smoothstep(.05,.91,r.y));
 float window=hash(floor(d*vec2(32.,25.)));
 c+=vec3(.94,.4,.12)*smoothstep(.68,.97,window)*(1.-smoothstep(.1,.6,abs(r.y)));
 c+=mix(vec3(0.,.75,1.),vec3(1.,.03,.24),step(0.,sin(4.*d.x)))*(.15+2.*pow(abs(sin(d.x*9.)),30.))*(1.-smoothstep(.1,.55,abs(r.y)));
 c+=vec3(1.6,2.,2.8)*(1.-smoothstep(.001,.036,abs(r.y-.44-.26*r.x)));
 c+=vec3(3.,1.,.75)*(1.-smoothstep(.0,.03,abs(r.y+.42)));
 return c;
}`;
const frag=`
varying vec4 col;varying vec3 N,P,local,sz;varying vec2 tuv;
uniform float tm,gt,warning;uniform vec3 keyC,power,ballP[3];uniform sampler2D road;
`+noise+`
void main(){
 vec3 n=normalize(N),view=normalize(cameraPosition-P),r=reflect(-view,n);float f=pow(1.-max(0.,dot(n,view)),4.);
 float k=col.a<0.?floor(col.a+.5):col.a;vec3 base=col.rgb;
 vec3 glow=vec3(0.),li=vec3(.125,.157,.266)+vec3(.58,.71,.85)*max(0.,dot(n,normalize(vec3(-1.,2.,-.6))));
 float ao=1.;float dist=distance(cameraPosition,P);
 for(int i=0;i<3;i++){
 vec3 u=(i==0?vec3(-100,31,377):i==1?vec3(76,30,435):vec3(80,35,210))-P;
 vec3 tint=i==0?vec3(1.,.055,.19):i==1?vec3(.012,.7,1.):vec3(1.,.32,.03);
 float a=900./(300.+dot(u,u));
 li+=tint*a*(.55+1.6*max(0.,dot(n,normalize(u))))*(1.+power[i]*2.);
 glow+=tint*a*pow(max(0.,dot(r,normalize(u))),10.)*3.;
 float bd=distance(P.xz,ballP[i].xz);
 ao*=.025+.975*smoothstep(5.,23.,bd+abs(ballP[i].y-13.5)*.25);
 }
 li+=vec3(.05,.54,1.5)*(.24+.24*sin(P.z*.041+P.x*.065))*(.5+.5*n.x);
 li+=vec3(1.5,.11,.24)*(.36+.33*cos(P.z*.067-P.x*.034))*(.6-.4*n.x);
 vec3 c=base*li+glow*.14;
 if(k>0.){
 if(k>49.){
 float radius=length(local.xz)/(sz.x+.001),a=atan(local.x,local.z),fres=pow(1.-abs(dot(view,n)),3.);
 c=mix(base*1.9+keyC*.71,vec3(.045,.095,.135),smoothstep(.78,.99,radius));
 c*=.73+.17*cos(radius*47.)+.28*pow(.5+.5*sin(a*31.),3.);
 c+=fres*.18+vec3(.5)*pow(max(0.,dot(r,normalize(vec3(-.13,.96,.17)))),46.);
 }else{
 if(k>39.)c=base*(k-40.)*(.86+.14*sin(tm*3.+P.z*.11))+keyC*1.;
 else if(k>29.)c=mix(base,vec3(1.,.01,.001),warning)*(k-30.);
 else if(k>19.)c=base*(k-20.)*(1.+1.2*power.z);
 else if(k>9.)c=base*(k-10.)*(1.+1.2*power.y);
 else c=base*k*(1.+1.2*power.x*(1.-smoothstep(20.,50.,length(P.xz-vec2(-100,377)))));
 c*=.62+.38*max(0.,n.y)+.22*f;c+=vec3(.015)+base*(.5*f+.15*sin(local.y*22.));
 }}else if(k==-1.){
 c=env(r,P)*base*(.86+f)+glow+.048*li;
 c+=vec3(.44,.66,.8)*pow(max(0.,r.y),24.);
 float grain=hash(floor(vec2(P.x+P.z,P.y*22.)*5.));
 vec2 weld=vec2(local.y,abs(n.x)>.5?local.z:local.x);
 float edge=min((sz.y*.5-abs(local.y)),(abs(n.x)>.5?sz.z*.5:sz.x*.5)-abs(weld.y));
 vec3 ribbon=mix(vec3(.085,.072,.20),vec3(.41,.48,.60),smoothstep(.35,1.,r.y));
 float nearby=1.-smoothstep(31.,73.,length(P.xz-vec2(76.,435.)));
 ribbon=mix(ribbon,vec3(.71,.346,.051),nearby*.87);
 ribbon=mix(ribbon,vec3(.34,.052,.175),.58*smoothstep(657.,824.,P.z));
 c+=ribbon*(.08+.42*pow(.5+.5*sin(15.*r.y+7.*n.x+.027*P.x+.02*P.z),8.)+.22*pow(.5+.5*sin(32.*r.y+.04*P.x-.025*P.z),13.));
 c+=.23*ribbon*exp(-max(0.,edge)*6.);
 c*=.90+.18*grain;
 }else if(k==-2.){
 vec2 uv=vec2(abs(n.x)>.55?local.z:local.x,local.y)+vec2(sz.x*5.,sz.y*.5);
 vec2 d=uv/vec2(1.27,2.05),ix=floor(d),q=fract(d);
 float a=hash(ix+floor(sz.xy*16.+.353));float lit=smoothstep(.32,.44,a);
 float mask=smoothstep(.04,.17,q.x)*smoothstep(.04,.17,1.-q.x)*smoothstep(.16,.33,q.y)*smoothstep(.08,.22,1.-q.y);
 mask=mix(mask,.43,smoothstep(.4,2.,fwidth(d.x)+fwidth(d.y)));
 c=base*.075+vec3(.017,.033,.072)*li+f*.12*env(r,P);
 vec3 bulb=mix(vec3(1.,.46,.105),base,step(.37,hash(ix.yx+vec2(22.,floor(sz.y+.34)))));
 float nearDetail=1.-smoothstep(.1,.44,max(fwidth(d.x),fwidth(d.y)));
 float blinds=step(.83,hash(ix.yx+6.))*step(.33,q.y)*(.42+.27*cos(q.y*56.));
 float frame=1.-smoothstep(.014,.054,abs(q.x-.51));
 float interior=1.-blinds-.62*frame;
 float silhouette=1.-smoothstep(.04,.09,length(vec2((q.x-.27)*.67,q.y-.33)));
 interior*=1.-.89*step(.77,hash(ix+17.))*silhouette;
 c+=bulb*mask*lit*(.37+3.*a*a)*(.62+.38*q.y)*step(abs(n.y),.65)*mix(1.,max(.08,interior),nearDetail);
 c+=vec3(.27,.31,.39)*nearDetail*exp(-abs(q.y-.04)*76.)*step(abs(n.y),.65);
 }else if(k==-3.){float grit=hash(floor(P.xy*18.+P.z*12.));c+=(.052+.14*f)*env(r,P)+vec3(.018,.019,.023)*grit;c*=.9+.19*grit;}
 else if(k==-4.){
 vec2 d=tuv*vec2(128,32);vec2 p=floor(d)/vec2(64,16)-1.;
 float m=.13+1.6*exp(-5.*abs(p.y-.53*sin(p.x*5.+tm*2.)))+2.*exp(-18.*abs(length(p)-fract(tm*.4)));
 c=vec3(.014,.008,.023)+mix(vec3(1.,.02,.3),vec3(.04,.65,1.),.5+.5*p.x)*m*(1.-smoothstep(.22,.48,length(fract(d)-.5)));
 }else if(k==-5.){
 vec2 uv=vec2(P.x/514.35+.5,1.-P.z/1066.8);
 vec3 b=texture2D(road,uv).rgb;
 c=pow(b,vec3(1.86))*(1.2+li*.32)+env(r,P)*(.045+f*.24)+glow*.44;
 vec2 grid=fract(P.xz*.35);float seam=min(min(grid.x,grid.y),min(1.-grid.x,1.-grid.y));
 float close=1.-smoothstep(.12,1.2,length(fwidth(P.xz)));
 float grit=hash(floor(P.xz*12.25)),scale=hash(floor(P.xz*.35));
 float groove=(1.-smoothstep(.004,.022,seam))*.29;
 float scuff=step(.965,hash(floor(vec2(P.x*.89+P.z*2.,P.z*15.+P.x*1.4))));
 c*=ao*.633*(1.+close*((grit-.5)*.37+.16*(scale-.5)-groove));
 c+=close*(vec3(.024,.009,.026)*(grit*grit+scuff*1.53)+vec3(.5,.7,.95)*step(.996,grit)*.14);
 for(int i=0;i<3;i++){vec3 h=ballP[i]-P;float dh=length(h.xz);float q=max(0.,dot(r,normalize(h)));c=mix(c,vec3(.005,.011,.025)+.025*env(r,P),.59*smoothstep(.71,.99,q)*(1.-smoothstep(17.,57.,dh)));c+=vec3(.012,.077,.114)*exp(-sq((dh-18.)*.12));}
 }else if(k==-6.||k==-7.){
 vec3 lamp=normalize(vec3(-P.x*.55,85.-P.y,835.-P.z));
 vec3 neon=mix(vec3(.04,.55,1.4),vec3(1.3,.045,.19),smoothstep(-200.,180.,P.x));
 c=base*(vec3(.10,.103,.19)+max(0.,dot(n,lamp))*neon*2.+vec3(.27,.05,.16)*max(n.z,0.));
 c+=f*vec3(.09,.24,.46)+pow(max(0.,dot(n,normalize(vec3(-1.,.3,1.)))),5.)*vec3(.11,.75,1.2);
 if(k==-6.)c+=vec3(.65,.23,.15)*pow(max(0.,dot(r,lamp)),14.);
 }else if(k==-8.){
 float a=hash(floor(P.xz*14.));c=env(r,P);
 gl_FragColor=vec4(c,.023+.13*f+.11*step(.995,a));return;
 }
 c*=1.+(hash(floor(P.xz*25.+P.y*31.))-.5)*.024;
 c=mix(c,vec3(.018,.037,.117),min(.58,1.-exp(-dist*.00038)));
 gl_FragColor=vec4(c,1.);
}`;
let mat=new T.ShaderMaterial({uniforms:U,vertexShader:vert,fragmentShader:frag}),glMat=new T.ShaderMaterial({uniforms:U,vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false});
let cache=new Map(),bins=new Map(),parent=scene;
function shape(geo,x,y,z,a,b,c,col,k=0,rot=0){
 O.position.set(x,y,z);O.scale.set(a,b,c);
 if(typeof rot=='number')O.rotation.set(0,rot,0);else if(rot.isQuaternion)O.quaternion.copy(rot);else O.rotation.set(...rot);
 O.updateMatrix();
 let name=parent.id+'-'+geo+(k===glass?'g':'');if(!bins.has(name))bins.set(name,{geo,par:parent,m:[],ink:[],dim:[],k});
 let h=bins.get(name);h.m.push(O.matrix.clone());let color=new T.Color(col);h.ink.push(color.r,color.g,color.b,k);h.dim.push(a,b,c)
}
function compile(){
 for(let {geo,par,m,ink,dim,k} of bins.values()){
 if(!cache.has(geo)){let [type,s,t]=geo.split(':');cache.set(geo,type=='b'?new T.BoxGeometry():type=='c'?new T.CylinderGeometry(1,1,1,+s):type=='s'?new T.SphereGeometry(1,+s,+t):new T.TorusGeometry(1,+s,8,+t))}
 let geo2=cache.get(geo).clone();geo2.setAttribute('ink',new T.InstancedBufferAttribute(new Float32Array(ink),4));geo2.setAttribute('dim',new T.InstancedBufferAttribute(new Float32Array(dim),3));
 let mesh=new T.InstancedMesh(geo2,k===glass?glMat:mat,m.length);m.forEach((mm,i)=>mesh.setMatrixAt(i,mm));par.add(mesh)
 }bins.clear()
}
function sub(x,y,z){let q=group();parent.add(q);q.position.set(x,y,z);return q}
function build(q,fn){let p=parent;parent=q;fn();parent=p;return q}
const box=(...p)=>shape('b',...p),cy=(x,y,z,r,h,c,k=0,n=32,rot=0)=>shape('c:'+n,x,y,z,r,h,r,c,k,rot),egg=(x,y,z,a,b,d,c,k=0,rot=0,n=16)=>shape('s:'+n+':'+(n/2),x,y,z,a,b,d,c,k,rot),
ring=(x,y,z,r,w,c,k=0,n=48,rot=[PI/2,0,0])=>shape('t:'+(w/r).toFixed(4)+':'+n,x,y,z,r,r,r,c,k,rot),
rod=(x,y,z,a,b,d,r,c,k=0,n=8)=>cy((x+a)/2,(y+b)/2,(z+d)/2,r,hypot(x-a,y-b,z-d),c,k,n,new T.Quaternion().setFromUnitVectors(v3(0,1,0),v3(a-x,b-y,d-z).normalize()));
function beam(x,z,a,b,y,h,w,c,k=0){box((x+a)/2,y,(z+b)/2,w,h,hypot(a-x,b-z),c,k,atan2(a-x,b-z))}

