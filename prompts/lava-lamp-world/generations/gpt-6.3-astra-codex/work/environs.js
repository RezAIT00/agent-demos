const sky=new G.Mesh(new G.SphereGeometry(2350,36,24),new G.ShaderMaterial({
 vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader: shared+`varying vec3 ray;
 void main(){
  vec3 d=normalize(ray);float h=sat(cameraPosition.y/240.),t=tick*.11886;
  float a=atan(d.z,d.x),e=d.y;
  vec2 q=vec2(4.*a,6.*e);
  float mist=noise(q*.74+vec2(sin(t),h*3.))+.45*noise(q*1.4+cos(t));
  float beam=pow(sat(.52+.31*cos(a*13.+mist)+.12*cos(a*41.-e*2.)),5.);
  float r=length(cameraPosition.xz),f=1.-sat(h*.65+e*.38);
  float bend=asin(clamp(sin(a)*1.333/1.52,-1.,1.));
  vec3 col=mix(vec3(.001,.003,.036),vec3(.004,.102,.68),sat(.23+mist*.57+e*.224));
  col=mix(col,vec3(.084,.008,.39),sat(.45+sin(3.*a+e+mist)*.42+.26*mist));
  col*=.39+.79*f+.204*mist;
  col+=vec3(.044,.18,.4)*beam*(.59+f);
  col+=vec3(.138,.002,.09)*exp(-sq((e+.42)*2.3))*f;
  col+=vec3(.37,.034,.009)*pow(f,2.)*sat(-e*1.14);
  col+=vec3(.09,.048,.24)*gauss(26.*cos(bend*5.+.34*e));
  col*=.49+.38*mist;
  if(cameraPosition.y>211.&&e>0.){vec2 cap=cameraPosition.xz+d.xz*(245.-cameraPosition.y)/max(.0001,e);float l=length(cap);float factor=smoothstep(210.,236.,cameraPosition.y)*(1.-smoothstep(19.,30.,l));col=mix(col,vec3(.012,.008,.049)+vec3(.31,.038,.18)*gauss((l-22.)*1.18)+vec3(.05,.016,.066)*sq(sin(l*1.3)),factor);}
  col=mix(col,vec3(.012,.019,.104)+vec3(.12,.041,.24)*sq(mist),smoothstep(.86,1.,h)*.5);
  gl_FragColor=vec4(col*watt,1.);
 }`,side:G.BackSide,uniforms:uni,depthWrite:false}));sky.renderOrder=20;sea.add(sky);
{
 let b=batch(),R=rng(782);
 b.put('pool',40,0xff0088,0,-.45,0,1,1,1);
 for(let j=0;j<1420;j++){let a=R()*TAU,y=R()*245,r=sqrt(R())*(wall(y)-3),d=.035+R()**6*.91;
 b.put('ball',44,cream,r*cos(a),y,r*sin(a),d,d*1.04,d)}
 let prev;
 for(let i=0;i<=4300;i++){
  let a=i/4300*TAU,n=a*137,rr=48+4.1*cos(n),p=[cos(a)*rr,1.29+4.1*sin(n)+.42*sin(a*7),sin(a)*rr];
  if(prev)b.rod(41,0xcf6934,prev,p,1.03);prev=p;
 }
 b.flush(sea)
}
const throats=[];
for(let i=0;i<2;i++){
 let o=islands[3+i],b=batch(),g=new G.Group;
 b.put('plume',47,0xff2266,0,0,0,1,1,1);b.flush(g);sea.add(g);throats.push(g)
}
const interiorUniforms={...uni,image:U(null),glassStrength:U(0),depth:U(null)};
const ordinary=`
varying vec3 wp,N,lp;
varying vec2 st;
void main(){
 wp=(modelMatrix*vec4(position,1.)).xyz;
 N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
 lp=position;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const interior=shared+`
uniform sampler2D image;
uniform vec2 pixel;
uniform vec3 base;
uniform float kind,glassStrength;
vec3 env(vec3 d){
 float a=atan(d.x,d.z);
 float hotspot=gauss(a*6.+6.)+gauss(a*11.-9.)*.52;
 return vec3(.1,.068,.17)*(.51+.45*cos(a*5.))+
 vec3(.68,.28,.38)*hotspot*gauss(d.y*1.62)+
 vec3(.19,.091,.33)*gauss((d.y+.31)*18.)+
 vec3(.39,.38,.81)*gauss(17.*(a-1.71));
}
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-wp),l=normalize(vec3(0.,57.,0.)-wp);
 vec3 r=reflect(-v,n);
 float d=length(wp-vec3(0.,65.,0.)),lit=max(0.,dot(l,n)),a=atan(wp.x,wp.z);
 float rough=hash(gl_FragCoord.xy),rim=1.-abs(dot(n,v));
 vec3 col=vec3(0.);
 if(kind==1.){
   vec2 uv=gl_FragCoord.xy*pixel;
   vec3 r1=refract(-v,n,1./1.52),r2=refract(r1,n,1.52/1.333);
   float grazing=sat(dot(n,v)),fr=.0426+.9574*pow(1.-grazing,5.);
   vec2 offset=(mat3(viewMatrix)*(r2+v)).xy*vec2(.132,.071)*glassStrength;
   float radius=1.-grazing;
   vec2 q=uv+offset;vec3 raw=texture2D(image,uv).rgb;
   col=texture2D(image,q).rgb;
   col.r=texture2D(image,q+offset*.019).r;col.b=texture2D(image,q-offset*.025).b;
   col*=vec3(1.,.91,.94);
   col+=vec3(.004,.005,.042)*(.74+radius);
   col+=vec3(1.,.086,.027)*exp(-max(0.,wp.y)*.055);
   col=mix(col,env(r)*1.38,fr*.86);
   col+=vec3(.18,.16,.61)*pow(radius,2.)+vec3(.92,.64,.76)*pow(radius,9.);
   col+=vec3(.62,.65,.96)*(.47*gauss(57.*(dot(n,v)-.41))+.047*gauss((wp.y-39.)*.34));
   col+=vec3(.87,.54,.63)*gauss((a+.57)*45.)*gauss((wp.y-186.)*.017)+vec3(.48,.31,.55)*gauss((a-.994)*24.)*gauss((wp.y-143.)*.012);
   col+=vec3(.7,.36,.31)*gauss((wp.y+3.)*.37);
   gl_FragColor=vec4(mix(raw,col,smoothstep(.0,.8,outside)),1.);return;
 }
 if(kind==2.){
   float brush=hash(vec2(floor(wp.y*7.),floor(a*2.)));
   float streak=gauss((a+.24)*22.)+.38*gauss((a+.32)*51.)+.81*gauss((a-1.016)*23.);
   
   col=env(r)*(.62+.16*brush)+vec3(.034,.02,.067);
   col+=vec3(.93,.085,.086)*exp(-min(abs(wp.y+9.),abs(wp.y-244.))*.062);
   col+=vec3(.48,.24,.51)*gauss((a+.45)*3.5)*.5;
   col+=vec3(.37,.26,.49)*streak*(.8+.2*sin(wp.y*.08));
   col*=base*(.71+rough*.15+.11*brush);
 }else{
   float atten=20600./(d*d+7600.);
   vec3 lamp=mix(vec3(1.,.078,.053),vec3(.33,.091,1.74),sat((wp.y+180.)*.0023));
   vec3 diff=base;
   if(kind==3.){
    vec2 q=wp.xz*vec2(.016,.31);float g=noise(q*.33)+.31*noise(q*1.27)+.12*noise(q*6.);
    diff*=.42+.64*g+.08*sin(wp.z*2.+g*9.);
   }
   if(kind==4.)diff*=.88+.24*rough;
   col=diff*lamp*(lit*1.34+.22)*atten+diff*vec3(.014,.009,.043);
   col+=vec3(.27,.052,.16)*atten*pow(max(0.,dot(r,l)),kind==3.?14.:29.)*.7;
   if(kind==3.){
     float dist=length(wp.xz);
     float contact=.75*gauss(length((wp.xz-vec2(204.,12.))*.024))+.76*gauss(length((wp.xz-vec2(-204.,-175.))*.015));
     contact+=.74*gauss(length(max(vec2(0.),abs(wp.xz-vec2(-213.,12.))-vec2(83.,97.)))*.045);
     col*=1.-min(.89,contact);
     col*=smoothstep(65.,96.,dist);
     col+=vec3(.49,.032,.19)*gauss(wp.x*.008)*gauss(wp.z*.003)*smoothstep(72.,115.,dist)*.29;
   }
   if(kind==5.){float caustic=gauss((wp.x+109.+sin(wp.y*.016)*89.)*.0058);
     col*=.56+.34*noise(wp.xy*.004)+.064*rough;col+=vec3(.08,.015,.11)*caustic*gauss((wp.y-68.)*.0047)*.56;
   }
 }
 gl_FragColor=vec4(col*watt,1.);
}`;
function prop(geom,kind,hex,p=[0,0,0],theta=0,parent=room){
 let obj=new G.Mesh(geom,new G.ShaderMaterial({vertexShader:ordinary,fragmentShader:interior,uniforms:{...interiorUniforms,base:U(rgb(hex)),kind:U(kind)},side:kind===1?G.FrontSide:G.DoubleSide,transparent:kind===1}));
 parent.add(obj);obj.position.set(...p);obj.rotation.y=theta;return obj
}
const lathe=(arr,k,h=0xe5ddff)=>prop(new G.LatheGeometry(arr.map(([x,y])=>new G.Vector2(x,y)),160),k,h);
let glass=lathe([[59,-12],[63,-5],[73,33],[73.6,36],[73.45,39],[30,239],[29,244]],1);
lathe([[0,-127],[73,-127],[74,-125],[74,-122],[53,-63],[53,-60],[64,-10],[64,-7],[61,-7],[0,-8]],2);
lathe([[0,243],[31,243],[31,246],[26.3,285],[25,287],[0,287]],2);
for(let [r,y] of [[73,-123],[53.7,-60],[64,-9],[30.8,245],[26,285]])lathe([[r,y-1],[r+.6,y],[r,y+.66]],2,0x74647d);
const box=(x,y,z,a,b,d,k,h,t=0,round=0)=>prop(round?new RoundedBoxGeometry(a,b,d,4,round):new G.BoxGeometry(a,b,d),k,h,[x,y,z],t);
box(0,-141,-31,645,28,500,3,0xb77a62,0,8);
box(0,-315,-42,616,319,459,3,0x89533c,0,5);
for(let j=0;j<2;j++){box(0,-228-j*150,193,598,145,13,3,0xa66843,0,4);box(0,-209-j*150,209,85,9,26,2,0xe1824a,0,3)}
box(0,280,-340,3100,1700,30,5,0xc7adcc);
box(840,196,-440,1110,788,170,3,0x763744,0,52);
box(732,-132,180,930,225,1250,4,0x654477,0,68);
box(539,35,-77,579,163,290,4,0xead8ff,-.13,78).rotation.x=.41;
box(693,-41,478,814,295,820,4,0x8477ac,-.07,92);
for(let j=0;j<4;j++)box(731,-20,132+j*18,810,228,193,4,j%2?0x8777b2:0xc9b4de,-.09,90);
for(let j=0;j<3;j++){
 let t=[.14,.02,-.19][j];box(-213,-111+32*j,12,161,28,219,4,0xb6947a,t,4);
 for(let d of [-1,1])box(-213,-111+32*j+d*14,12,169,4,224,4,[0x52629b,0x914643,0x436457][j],t,2);
}
box(782,63,-295,870,611,33,4,0x946094,0,14);
 for(let i=0;i<13;i++)box(370+i*68,68,-271,62,560,25,4,0x8a6388,0,12);
 // Quilt, pillow piping, headboard, and book cloth catch the reflected colour.
 box(492,-48,-95,592,199,325,4,0x8c71b6,-.29,70);
 let cushion=box(435,64,-143,449,148,212,4,0xf8d6e7,-.12,71);cushion.rotation.x=.56;cushion.rotation.z=-.14;
 for(let j=0;j<12;j++){
   let q=box(306+j*29,-17,-38,91,113,258,4,j%2?0x7765a7:0x7664a2,.21,45);q.rotation.z=-.21+.21*sin(j*.68)
 }
 let cup=prop(new G.CylinderGeometry(46,34,97,60),4,0xf5bd9a,[204,-78,12]);
prop(new G.CylinderGeometry(43,43,4,60),4,0x321d32,[204,-30,12]);
prop(new G.TorusGeometry(28,6,18,48),4,0xf5bd9a,[250,-73,12]);
prop(new G.TorusGeometry(45,2,12,72),4,cream,[204,-29,12]).rotation.x=PI/2;
let wire=new G.CatmullRomCurve3([[0,-121,-25],[-105,-123,-88],[-148,-123,-162],[7,-123,-222],[135,-128,-286],[143,-330,-305]].map(x=>V(...x)));
prop(new G.TubeGeometry(wire,92,3.2,12),4,black);
for(let j=0;j<24;j++){
 let a=j*2.4,len=rs(seed,92,185),x=cos(a),z=sin(a),y=rs(seed,.44,1.34),p=V(x,y,z).normalize();
 let leaf=prop(new G.SphereGeometry(1,16,12),4,j%2?0x498649:0x1e8348,[-202+x*44,29+y*43,-175+z*44]);
 leaf.scale.set(rs(seed,14,30),len*.68,4);
 let stem=V(-202+x*44,29+y*43,-175+z*44),root=V(-202,-28,-175);let branch=prop(new G.CylinderGeometry(1.45,2.9,stem.distanceTo(root),8),4,0x527143,root.clone().lerp(stem,.5).toArray());branch.quaternion.setFromUnitVectors(up,stem.sub(root).normalize());leaf.quaternion.setFromUnitVectors(up,p)
}
prop(new G.CylinderGeometry(56,38,105,40),4,0xc58e6a,[-202,-74,-175]);
for(let i=0;i<9;i++)box(-520+24*i,301,-181+sin(i*2)*24,61,1390,93,4,0xb5abbc,0,27);

