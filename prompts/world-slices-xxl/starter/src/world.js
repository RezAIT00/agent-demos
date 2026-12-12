import * as T from 'three'
const {sin,cos,abs,sqrt,atan2,pow,min,max,floor,exp,PI}=Math,TAU=2*PI,rad=PI/180,
V=(...p)=>new T.Vector3(...p),Y=V(0,1,0),Z=V(0,0,1),X=V(1,0,0),
cl=x=>min(1,max(0,x)),ss=(a,b,t)=>{let x=cl((t-a)/(b-a));return x*x*x*(10+x*(6*x-15))},mix=(a,b,f)=>a+(b-a)*f,mod=(x,n)=>((x%n)+n)%n
let seed=776381,rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),r=(a,b)=>mix(a,b,rand()),pick=a=>a[floor(rand()*a.length)],sign=()=>rand()<.5?-1:1
const hash=(i,j=0)=>{let n=Math.imul(i,1597334677)^Math.imul(j,3812015801);n=Math.imul(n^n>>>16,2246822519);return ((n^n>>>13)>>>0)/4294967296}
function noise(x,y){let i=floor(x),j=floor(y),a=ss(0,1,x-i),b=ss(0,1,y-j);return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b)}
const start=performance.now(),params=new URLSearchParams(location.search),capture=params.has('render'),scene=new T.Scene,cam=new T.PerspectiveCamera(52,16/9,.05,46000),renderer=new T.WebGLRenderer({powerPreference:'high-performance',preserveDrawingBuffer:capture,antialias:false})
document.body.prepend(renderer.domElement)
const canvas=renderer.domElement,gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
window.gpu=gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
let W,H,clock=0,phase=0,portrait=false,readyResolve
window.ready=new Promise(resolve=>readyResolve=resolve)
const group=(p,x=0,y=0,z=0)=>{let g=new T.Group;p.add(g);g.position.set(x,y,z);return g}
const water='water',lit='lit',glass='glass',lava='lava',stone='stone',cloth='cloth',mist='mist',town='town',iron='iron',terrain='terrain',windowPane='window',sun=V(-.56,.51,-.66).normalize()
let sz=2048,shadow=new T.WebGLRenderTarget(sz,sz,{depthTexture:new T.DepthTexture(sz,sz)}),lightCam=new T.OrthographicCamera(-1,1,1,-1,1,4200),depth=new T.MeshDepthMaterial({side:T.DoubleSide}),rt=new T.WebGLRenderTarget(2,2,{depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType)}),sm=new T.Matrix4(),res=new T.Vector2()
const uniforms={tm:{value:0},sun:{value:sun},mapS:{value:shadow.depthTexture},sm:{value:sm},fog:{value:1},detail:{value:1},side:{value:1},seedTex:{value:null},pix:{value:res},sceneMap:{value:rt.texture},zMap:{value:rt.depthTexture},clip:{value:new T.Vector2()},glow:{value:0},drawMap:{value:null},reflection:{value:null},mirrorMatrix:{value:new T.Matrix4()}}
let texBytes=new Uint8Array(512*512*4);for(let k=0;k<texBytes.length;k++)texBytes[k]=rand()*256
let noiseTex=new T.DataTexture(texBytes,512,512);noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping;noiseTex.generateMipmaps=true;noiseTex.minFilter=T.LinearMipMapLinearFilter;noiseTex.magFilter=T.LinearFilter;noiseTex.needsUpdate=true;uniforms.seedTex.value=noiseTex
let common=`
uniform float tm,fog,detail,side,glow;
uniform vec2 pix;
uniform vec3 sun;
uniform sampler2D seedTex;
float n(vec2 p){return texture(seedTex,p/512.).r;}
float fb(vec2 p){return n(p)*.54+n(p*2.1)*.26+n(p*4.2)*.13+n(p*8.9)*.07;}
vec3 air(vec3 d){
 float s=max(0.,dot(d,sun)),e=abs(d.y);
 vec3 c=mix(vec3(.80,.83,.78),d.y>0.?vec3(.065,.26,.50):vec3(.086,.20,.32),smoothstep(0.,.84,e));
 c+=vec3(1.,.49,.19)*(.48*pow(s,7.)+1.9*pow(s,90.)+4.*pow(s,1600.));
 return c;
}
`
let mats={}
function mat(type='base'){
 if(mats[type])return mats[type]
 let trans=[water,glass,mist,windowPane].includes(type)
 return mats[type]=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:trans,depthWrite:!trans,forceSinglePass:true,vertexColors:true,vertexShader:`
 varying vec3 wp,lp,no,col,up;varying vec2 st;
 void main(){
 vec4 v=vec4(position,1.);vec3 nor=normal;col=color;st=uv;
 #ifdef USE_INSTANCING
 mat3 im=mat3(instanceMatrix);nor=im*(nor/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));v=instanceMatrix*v;
 #ifdef USE_INSTANCING_COLOR
 col*=instanceColor;
 #endif
 #endif
 up=normalize(mat3(modelMatrix)[1]);lp=v.xyz;wp=(modelMatrix*v).xyz;no=normalize(normalMatrix*nor)*mat3(viewMatrix);gl_Position=projectionMatrix*modelViewMatrix*v;
 }`,fragmentShader:common+`
 uniform mat4 sm,mirrorMatrix;uniform sampler2D mapS,drawMap,reflection;
 varying vec3 wp,lp,no,col,up;varying vec2 st;
 float shade(vec3 p){
 vec3 q=(sm*vec4(p,1.)).xyz*.5+.5;
 float k=max(abs(q.x-.5),abs(q.y-.5));
 if(k>.5||q.z<0.||q.z>1.||detail<.01)return 1.;
 float z=q.z-.000029-detail*.000000145;float s=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=step(z,textureLod(mapS,q.xy+vec2(i,j)/2048.,0.).r);
 return mix(s/9.,1.,smoothstep(.43,.5,k));}
 void main(){
 vec3 N=normalize(no)*(gl_FrontFacing?1.:-1.),ray=wp-cameraPosition;float D=length(ray);ray/=max(.001,D);
 if(dot(ray,N)>0.)N=-N;
 vec3 c=col;float a=1.;vec2 p=lp.xz+lp.y*vec2(.73,.91);
 float g=fb(p*2.8),v=fb(p*.057);
 float sh=shade(wp+N*detail*.00042);
 float nl=max(dot(N,sun),0.)*sh;
 float day=smoothstep(-.32,.35,up.y);
 vec3 lc=vec3(.38,.49,.675)*(.65+.32*N.y)+vec3(1.,.8,.55)*nl*1.35;
 lc+=vec3(1.,.31,.07)*min(1.,90000./max(dot(wp,wp),1000.))*max(0.,dot(N,-normalize(wp)));
 float fres=pow(1.-max(0.,dot(-ray,N)),4.);
 c*=.76+.23*g+.24*v;
 `+(type===stone?`
 float l=lp.y+sin(lp.x*.01+lp.z*.004)*10.+sin(lp.z*.018+lp.y*.002)*4.+v*3.;
 float b=fb(vec2(l*.43,p.x*.016));c*=.48+.72*b+.35*sin(l*.15)+.2*v;
 c=mix(c,vec3(.28,.14,.068),.22*smoothstep(.50,.68,b));
 c*=.76+.24*smoothstep(.0,.17,fract(l*.12));
 `:type===town?`
 vec2 grid=vec2((lp.x+lp.z)*.345,lp.y*.302);vec2 u=fract(grid);
 float id=n(floor(grid)+.5);float win=step(.20,u.x)*step(.29,u.y)*step(u.x,.82)*step(u.y,.88)*(1.-step(.85,abs(dot(N,up))));
 c=mix(c,c*.35+vec3(.04,.10,.14)*(.26+id+fres),win*.87);
 c*=.71+.29*smoothstep(.02,.14,u.y);c+=win*step(id,.48)*vec3(1.,.46,.13)*(1.-.93*day);
 `:type===terrain?`
 c*=.42+.7*fb(p*.014)+.43*fb(p*.17)+.21*g;
 `:'')+`
 c=c*lc+vec3(.035,.052,.072)*fres;
 `+(type===lit?`c=col*(1.47-day*.33);`:type===iron?`c+=vec3(.9,.76,.54)*sh*pow(max(0.,dot(reflect(ray,N),sun)),35.)*.93;`:type===lava?`
 float f=fb(p*.48+tm*.79)+.2*n(lp.xy*.16-tm);
 c=mix(vec3(.32,.022,.002),vec3(2.5,1.49,.42),smoothstep(.21,.79,f))+vec3(1.,.26,.045)*fres;
 `:type===water?`
 vec2 w=lp.xz+lp.y*vec2(.33,.92);float h=fb(w*vec2(.24,.95)+vec2(.36,.78)*tm)+.22*fb(w*2.-tm*.58);
 vec3 norm=normalize(N+vec3(h-.62,0.,n(w*.73-tm*.42)-.5)*.21);vec3 R=reflect(ray,norm);
 float ff=pow(1.-abs(dot(norm,ray)),3.);
 c=mix(col*(.44+h)*(.55+.45*day)+col*nl*.43,air(R),.08+.53*ff);
 c+=vec3(1.,.81,.57)*pow(max(dot(R,sun),0.),170.)*sh*2.4;
 c+=vec3(.09,.16,.19)*smoothstep(.73,.83,h);
 a=col.b>.59?.18+.19*ff:.79+.2*ff;
 `:type===glass?`c=mix(col,air(reflect(ray,N)),.5);a=.18+.59*fres;`:type===mist?`a=.16*(1.-fres);c=col;`:type===windowPane?`
 vec4 dr=texture(drawMap,vec2(1.-st.x,st.y));
 vec4 pr=mirrorMatrix*vec4(wp,1.);vec2 uv=pr.xy/pr.w*.5+.5;
 vec3 ref=texture(reflection,uv).rgb;
 float wet=n(st*vec2(600.,376.));c=mix(ref,vec3(.61,.83,.89),.038+.07*wet);
 a=.27+.22*fres+.084*wet;
 c=mix(c,dr.rgb*1.5,dr.a);a=mix(a,1.,dr.a);
 `:'')+`
 float density=.000153*fog;
 float haze=1.-exp(-D*density*(.62+.38*smoothstep(-.4,.2,ray.y)));
 vec3 cloud=mix(vec3(.48,.62,.69),vec3(.99,.73,.45),pow(max(0.,dot(sun,ray)),5.));
 haze=mix(haze,max(haze,smoothstep(1580.,3100.,D)),smoothstep(1.,2.3,fog));c=mix(c,mix(cloud,air(ray),.76),haze);gl_FragColor=vec4(c,a);
 }`})
}
const sky=new T.Mesh(new T.SphereGeometry(32000,40,24),new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999999;}`,fragmentShader:common+`
varying vec3 dir;
void main(){
vec3 d=normalize(dir);vec3 c=air(d);
float s=dot(sun,d);
if(d.y<-.006){
 vec2 p=(cameraPosition.xz+d.xz*max(0.,cameraPosition.y+5100.)/(-d.y));
 vec2 u=p*.00029+tm*.0022;
 float v=fb(u)+.34*fb(u*5.2)+.082*fb(u*33.);
 float lit=fb(u+sun.xz*.25)-fb(u);
 vec3 m=mix(vec3(.105,.206,.34),vec3(.89,.83,.77),smoothstep(.38,1.015,v-lit*1.06));
 m*=1.-.36*(1.-smoothstep(2900.,4600.,length(p+sun.xz*7900.)))*smoothstep(500.,1250.,length(p+sun.xz*7900.));
 m=mix(vec3(.03,.09,.175),m,smoothstep(1150.,4350.,length(p)));c=mix(c,m,smoothstep(.01,.42,-d.y));
}else{
 vec2 q=d.xz*4./max(.07,d.y)+.004*tm;float v=fb(q*1.8)+.21*fb(q*11.);
 c=mix(c,vec3(1.1,1.,.9),smoothstep(.59,.84,v)*.76*smoothstep(.04,.24,d.y));
}
c+=vec3(1.,.67,.36)*smoothstep(.99981,.99988,s);
gl_FragColor=vec4(c,1.);}`}))
scene.add(sky);sky.renderOrder=-1000;sky.frustumCulled=false
const post=new T.Scene,pcam=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:common+`
varying vec2 u;uniform sampler2D sceneMap,zMap;uniform vec2 clip;
float z(vec2 p){float d=texture(zMap,p).x;return clip.x/(1.-d*(1.-clip.x/clip.y));}
void main(){
vec2 v=u-.5;vec3 c=texture(sceneMap,u).rgb;
float D=z(u);float oc=0.;vec3 b=vec3(0.);
for(int j=0;j<10;j++){
 float a=float(j)*2.4;vec2 o=vec2(cos(a),sin(a))*float(j+1)*.00096;
 float dx=(D-z(u+o))/D;
 oc+=smoothstep(.001,.008,dx)*(1.-smoothstep(.012,.085,dx));b+=max(vec3(0.),texture(sceneMap,u+o*2.).rgb-.72);
}
c*=1.-.045*oc;c+=b*.045;
c=mix(c,c*vec3(.32,.77,.91)+vec3(.001,.084,.12)*smoothstep(6.,160.,D),glow*(1.-smoothstep(.45,.99,c.r)));c*=1.14-.59*dot(v,v);c=mix(vec3(dot(c,vec3(.21,.71,.08))),c,1.13);
c=pow(max(vec3(0.),c),vec3(.46));
c+=.013*(texture(seedTex,u*pix/512.).r-.5);
gl_FragColor=vec4(c,1.);
}`}))
post.add(quad)
function resize(w,h){W=w;H=h;renderer.setSize(w,h,false);rt.setSize(w,h);res.set(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
window.size=resize
resize(innerWidth,innerHeight)
const geos={b:new T.BoxGeometry,c:new T.CylinderGeometry(1,1,1,12),k:new T.CylinderGeometry(.01,1,1,9),s:new T.SphereGeometry(1,16,10),e:new T.SphereGeometry(1,8,6),p:new T.IcosahedronGeometry(1,0),l:new T.CylinderGeometry(1,1,1,5),q:new T.PlaneGeometry,t:new T.TorusGeometry(1,.07,8,32),roof:new T.CylinderGeometry(0,1,1,4).rotateY(PI/4)}
const batches=new Map(),objects=[],actors=[],lods=[],tmp=new T.Object3D
function mesh(parent,geo,color,type='base',x=0,y=0,z=0){
 let m=new T.Mesh(geo,mat(type));if(!geo.attributes.color){let arr=new Float32Array(geo.attributes.position.count*3),c=new T.Color(color);for(let i=0;i<arr.length;i+=3)c.toArray(arr,i);geo.setAttribute('color',new T.BufferAttribute(arr,3))}
 parent.add(m);m.position.set(x,y,z);if(m.material.transparent)m.renderOrder=type===windowPane?9:2;return m
}
function add(p,k,c,x,y,z,w,h,d,type='base',rot){
 let key=p.id+':'+k+':'+type;let set=batches.get(key)
 if(!set){set={p,k,type,ms:[],cs:[]};batches.set(key,set)}
 tmp.position.set(x,y,z);tmp.scale.set(w,h,d)
 if(rot?.isQuaternion)tmp.quaternion.copy(rot);else tmp.rotation.set(...(rot||[0,0,0]))
 tmp.updateMatrix();set.ms.push(...tmp.matrix.elements);new T.Color(c).toArray(set.cs,set.cs.length)
}
function flush(){
 for(let {p,k,type,ms,cs} of batches.values()){
 let m=new T.InstancedMesh(geos[k],mat(type),cs.length/3);m.instanceMatrix.array.set(ms);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cs),3);p.add(m);if(m.material.transparent)m.renderOrder=2;m.computeBoundingSphere()
 }batches.clear()
}
const box=(p,c,...a)=>add(p,'b',c,...a),egg=(p,c,...a)=>add(p,'s',c,...a),rock=(p,c,...a)=>add(p,'p',c,...a),cyl=(p,c,...a)=>add(p,'c',c,...a),cone=(p,c,...a)=>add(p,'k',c,...a)
function rod(p,c,a,b,w,type='base',k='l'){let A=V(...a),B=V(...b),C=A.clone().lerp(B,.5),D=B.sub(A);if(D.length()<.00001)return;add(p,k,c,...C.toArray(),w,D.length(),w,type,new T.Quaternion().setFromUnitVectors(Y,D.normalize()))}
function path(p,c,points,w,type){for(let i=1;i<points.length;i++)rod(p,c,points[i-1],points[i],w,type)}
function geo(v,idx,colors){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g}
function grid(p,n,m,fun,c,type){let v=[],ind=[],cs=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){let a=fun(i/n,j/m,i,j);v.push(...a.slice(0,3));if(a.length>3)new T.Color(a[3]).toArray(cs,cs.length)
 if(i<n&&j<m){let k=j*(n+1)+i;ind.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}}
 return mesh(p,geo(v,ind,cs.length?cs:null),c,type)
}
function animate(g,fn,dist=0){actors.push({g,fn,dist});return g}
function local(p,x,y,z,d){let g=group(p,x,y,z);lods.push([g,d]);return g}
const ink=0x192435,bark=0x734936,red=0xd63f26,cream=0xffedc8,white=0xf9fbf7,gold=0xffb43a,green=0x426c40,sea=0x167e91,steel=0x637383
const names=['Japan','Egypt','Iceland','Brazil','United States','India','Australia','Kenya','Italy','Norway','Indonesia','China','Peru','Mexico','France','Canada']
let blades=[],faces=[],hubs=[],cabins=[],vessels=[],sections=[],railCars=[],people=[],buildings=[]
const A=PI/8
for(let i=0;i<8;i++){let q=group(scene);q.rotation.y=-2*A*i;let b=group(q);blades.push(b);for(let j=0;j<2;j++){let f=group(b,0,j?-450:450,0);f.rotation.z=PI*j;faces[i+8*j]=f}}
function turnShape(t){return t<88?.27*ss(72,88,t):t<96?.27+.23*(t-88)/8:t<106?.5:t<116?.5+.23*(t-106)/10:.73+.27*ss(116,124,t)}
function turn(t,u){for(let i=0;i<8;i++){let b=blades[i],s=min(u,1-u),out=cl(s/.27),roll=ss(.27+.005*i,.5,u)+ss(.5,.73-.004*(7-i),u);b.position.z=mix(104+32*sin(t*.135+i*2),3400,out);b.rotation.z=PI*.5*roll;b.updateWorldMatrix(true,true)}}

const rail=blades[0],R=220,S=PI*R/2,M=474,end=2*S+M
const tunnelStart=end+1969,tunnelEnd=tunnelStart+PI*457,circuit=tunnelEnd+1969
function track(s){
 if(s>=tunnelStart){
 if(s<tunnelEnd){let a=PI+(s-tunnelStart)/457;return [0,457*cos(a),1420+457*sin(a),a]}
 s-=circuit
 }
 let a=cl(s/S)*PI/2+cl((s-S-M)/S)*PI/2
 let y=s<0?457:s<S?237+R*cos(a):s<S+M?237-s+S:s<end?-237+R*cos(a):-457
 let z=s<0?3389+s:s<S?3389+R*sin(a):s<S+M?3609:s<end?3389+R*sin(a):3389-s+end
 return [0,y,z,a]}
function service(t){
 if(t<55)return 390+292*(1-(1-t/55)**2)
 if(t<148)return 682
 let h=t-148,s=max(0,h-28)
 return 682+(h<10?1.3*h*h:26*(h-5))-(s<10?1.02*s*s:20.4*(s-5))
}
const carSpace=25.2
function placeTrain(t){
 let d=service(t)
 if(t>192){
 let start=service(192),run=(circuit-start+390)/18.4,elapsed=mod(t-192,192+run)
 if(elapsed>=run)d=service(elapsed-run)
 else{let q=elapsed/run;d=start+(circuit-start+390)*q+run*q*(1-q)*((1-q)*(5.6-18.4)-q*(584/55-18.4))}
 }
 for(let i=0;i<8;i++){let s=d-i*carSpace,a=track(s-8.75),b=track(s+8.75),g=railCars[i];g.position.set(0,(a[1]+b[1])/2,(a[2]+b[2])/2);g.rotation.x=atan2(a[1]-b[1],b[2]-a[2])
 for(let j=0;j<2;j++){let p=j?b:a,bog=g.userData.bog[j];bog.position.set(...p);bog.rotation.x=p[3]}}
 rail.updateWorldMatrix(true,true)
}
function buildRail(){
 for(let i=-2250;i<tunnelEnd;i+=4){
 let a=track(i),b=track(i+4),q=(a[3]+b[3])/2,y=(a[1]+b[1])/2,z=(a[2]+b[2])/2
 let beam=(x,h,w,l,c,d=4.04)=>box(rail,c,x,y+h*cos(q),z+h*sin(q),w,l,d,'base',[q,0,0])
 beam(0,-1.23,5.7,1.94,0xd5d5ce);beam(0,-2.64,3.85,1.03,0x929c9c)
 for(let k of [-1,1]){beam(.72*k,-.09,.14,.19,steel);beam(k*2.63,.05,.28,.65,white);beam(k*1.93,-.12,.07,.13,gold)}
 if(i%44===-2||i%44===42){beam(-2.39,3.6,.21,7.06,steel);beam(-1.19,6.96,3.7,.16,ink);beam(.02,6.48,.11,.9,ink);if(i<0||i>end)beam(0,-10,2.3,14,steel,3.25)}
 if(i>-750&&i<end+720){beam(0,5.85,.042,.042,ink);beam(0,6.21+cos(i*TAU/44)*.21,.036,.036,steel)
 for(let j=0;j<6;j++)box(rail,0x706a64,0,y+(2-j*.67)*sin(q)-.22*cos(q),z-(2-j*.67)*cos(q)-.22*sin(q),2.25,.13,.21,'base',[q,0,0])}
 }
 let platform=group(rail,0,0,3609);platform.rotation.x=PI/2
 box(platform,steel,-5.3,.16,0,7,.37,219);box(platform,0xa6e9ec,-5.3,6.9,0,7,.12,218,glass)
 for(let i=-105;i<106;i+=7){box(platform,cream,-8,3.5,i,.25,7,.25);box(platform,cream,-5,6.7,i,7,.23,.23);person(platform,-r(3,7),.36,i+r(-2,2),1)}
 for(let i=0;i<8;i++){
 let g=group(rail);railCars.push(g);g.userData.bog=[]
 for(let j=0;j<2;j++){let bog=group(rail);g.userData.bog.push(bog);box(bog,ink,0,.37,0,2.58,.5,3.8);for(let s of [-1,1])for(let k of [-1,1])cyl(bog,0x313843,k*.74,.34,s*1.31,.38,.24,.38,iron,[0,0,PI/2])}
 const nose=i===0?1:i===7?-1:0,len=nose?17.8:24.7,off=-nose*3.45
 box(g,0xe5edf2,0,1.17,off,3.34,1.25,len,iron);box(g,0xf8f7f4,0,3.39,off,3.34,.71,len,iron);box(g,0xdde3e9,0,3.76,off,2.75,.17,len,iron)
 box(g,0x154884,0,1.29,off,3.38,.29,len);box(g,0x347fb8,0,1.57,off,3.37,.066,len)
 for(let j=-11.1;j<(nose?4.8:12);j+=1.85){
 let z=j*(nose||1)
 for(let k of [-1,1]){
 let hero=i===0&&abs(z)<.1&&k>0
 box(g,white,k*1.586,2.41,z-.927*(nose||1),.18,1.32,.34,iron)
 box(g,ink,k*1.61,1.825,z,.09,.078,1.54)
 box(g,ink,k*1.61,3.007,z,.092,.071,1.54)
 if(!hero)box(g,0x8ad4ed,k*1.64,2.41,z,.028,1.12,1.53,glass)
 box(g,0x31475d,k*.99,2.02,z-.56,.94,.99,.19)
 box(g,0x818077,k*.99,1.88,z,.88,.21,.87)
 if(!hero&&rand()<.78){let x=k*r(.93,1.23),c=pick([0x3f363b,0x213352,0xba6647,0x83949a]),lean=i===0&&z<0?.17:0
 egg(g,c,x,2.19,z,.225,.31,.16);egg(g,0xe1ac8a,x+lean,2.57-lean,z,.15,.182,.141);egg(g,0x372428,x+lean,2.66-lean,z,.154,.139,.145)
 if(lean)rod(g,ink,[x+lean+.139,2.46,z-.062],[x+lean+.139,2.454,z+.063],.009)}
 }}
 box(g,0xffbf63,0,2.981,off,.13,.1,len,lit);box(g,ink,0,2.1,off-len/2*(nose||1),3,.0+2.86,.53)
 if(nose){
 grid(g,36,42,(u,v)=>{let a=u*TAU,q=ss(0,1,v),p=pow(1-v**3,.43);return [1.678*p*cos(a),mix(2.15,1.28,q)+sin(a)*p*(1.63-1.07*q),(5.3+7.25*v)*nose,(sin(a)>.48&&v>.13&&v<.49)?0x152d46:sin(a)<-.52&&sin(a)>-.72?0x15509f:0xf5f8f9]},white,iron)
 for(let k of [-1,1])egg(g,0xfff7b4,k*.86,1.79,nose*10.6,.208,.112,.53,lit)
 }
 }
}
function person(p,x,y,z,s=1,c=pick([0xb83d30,0xe1b751,0x476281,0x4b6848,0x543749,cream]),skin=pick([0xb27551,0xf1b088,0x965437,0x623c2d])){
 let pt=(a,b,d)=>[x+a*s,y+b*s,z+d*s]
 add(p,'e',c,...pt(0,1.13,0),s*.239,s*.385,s*.156)
 add(p,'e',skin,...pt(0,1.578,0),s*.124,s*.166,s*.138)
 add(p,'e',ink,...pt(0,1.661,-.018),s*.132,s*.103,s*.141)
 for(let k of [-1,1]){rod(p,ink,pt(k*.113,.035,k*.08),pt(k*.105,.93,0),.088*s);rod(p,c,pt(k*.21,1.356,0),pt(k*.29,.86,k*.09),.067*s);add(p,'e',skin,...pt(k*.29,.84,k*.09),.055*s,.09*s,.062*s)}
}
let pane,girl,hand,face,forearm,drCanvas=document.createElement('canvas'),dctx=drCanvas.getContext('2d',{willReadFrequently:true})
drCanvas.width=1024;drCanvas.height=768;uniforms.drawMap.value=new T.CanvasTexture(drCanvas)
let refl=new T.WebGLRenderTarget(896,576),rcam=new T.PerspectiveCamera()
uniforms.reflection.value=refl.texture
function child(){
 girl=group(railCars[0],0,0,0)
 let coat=0xffb90d,skin=0xffbb90,hair=0x301e21
 egg(girl,coat,1.12,2.18,-.14,.213,.311,.238);egg(girl,0xe0920a,1.04,2.38,-.16,.246,.128,.227)
 face=group(girl,1.266,2.556,-.097)
 egg(face,skin,0,0,0,.154,.184,.158)
 egg(face,hair,-.04,.057,0,.17,.171,.174);egg(face,hair,-.121,-.044,0,.103,.19,.157)
 for(let k of [-1,1]){
 egg(face,0xf49b74,.001,-.019,.149*k,.033,.049,.024);egg(face,hair,.025,.038,k*.139,.046,.143,.039)
 egg(face,0xffecd4,.139,.005,k*.064,.018,.022,.033)
 egg(face,0x3c201d,.155,.006,k*.064,.01,.022,.02)
 egg(face,0x17121d,.163,.005,k*.064,.006,.013,.011)
 egg(face,white,.169,.015,k*.061,.004,.005,.005,lit)
 rod(face,hair,[.144,.038,k*.038],[.123,.046,k*.092],.006)
 egg(face,hair,-.072,-.154,k*.119,.056,.086,.061);egg(face,red,-.077,-.116,k*.132,.057,.016,.066)}
 for(let j=0;j<19;j++)egg(face,hair,.122-.038*abs(j-9)/9,.119+rand()*.011,(j-9)*.013,.025,r(.046,.079),.022)
 egg(face,skin,.151,-.029,0,.018,.021,.017);egg(face,0xb45447,.14,-.077,0,.006,.009,.034)
 hand=group(girl);egg(hand,skin,-.05,-.039,0,.033,.038,.048)
 for(let j=0;j<4;j++){let l=j===0?.069:.036;rod(hand,skin,[-.047,-.032,j*.014-.018],[-.048+l*.68,-.036+l*.53,j*.014-.018],.009);egg(hand,skin,-.048+l*.68,-.036+l*.53,j*.014-.018,.01,.01,.01)}
 forearm=group(girl);egg(forearm,coat,0,.5,0,.061,.478,.064)
 egg(girl,coat,1.27,2.21,.064,.124,.162,.088)
 pane=mesh(girl,new T.PlaneGeometry(1.53,1.12),white,windowPane,1.653,2.41,0);pane.rotation.y=PI/2
}
function drawing(t){
 let d=dctx;d.clearRect(0,0,1024,768)
 d.lineCap=d.lineJoin='round'
 for(let i=0;i<940;i++){let x=hash(i,23)*1024,y=mod(hash(2,i)*768+tmDrop(i,t),768),s=.5+hash(i,98)**4*4.1;d.fillStyle='rgba(180,224,243,.38)';d.beginPath();d.ellipse(x,y,s,s*1.32,0,0,TAU);d.fill();d.fillStyle='rgba(255,255,233,.78)';d.fillRect(x,y+.58*s,s*.68,s*.53)}
 let finger=[520,390]
 function whale2(x,y,s,u){
 let pts=[[0,0],[5,28],[27,57],[74,76],[138,87],[201,78],[257,54],[290,25],[313,-16],[354,-18],[370,-40],[328,-43],[309,-34],[292,-60],[269,-68],[277,-31],[285,-10],[250,12],[190,8],[167,-21],[139,-28],[147,-8],[83,-29],[38,-29],[13,-19],[0,0]]
 d.beginPath();d.moveTo(x,y);for(let i=1;i<pts.length;i++){let q=cl(u*(pts.length-1)-i+1);if(!q)break;finger=[x+s*mix(pts[i-1][0],pts[i][0],q),y+s*mix(pts[i-1][1],pts[i][1],q)];d.lineTo(...finger)}
 d.strokeStyle='rgba(7,47,62,.72)';d.lineWidth=11*s+4;d.stroke();d.lineWidth=6*s+1;d.strokeStyle='rgba(255,249,202,.97)';d.stroke()
 if(u>.91){d.fillStyle='#fff8c8';d.beginPath();d.arc(x+s*45,y+8*s,7*s,0,TAU);d.fill()}
 }
 whale2(255,376,1.2,.21+.14*ss(.2,2,t)+.65*ss(15,169,t))
 if(t>187.1)whale2(573,480,.58,ss(187.1,191.62,t))
 let f=ss(186.8,187.1,t)-ss(187.1,187.4,t)
 hand.position.set(1.637-.12*ss(191.59,192,t)-.05*f,2.41+(.5-finger[1]/768)*1.12,.018+(finger[0]/1024-.5)*1.53)
 let elbow=V(1.305,2.21,.051),v=hand.position.clone().sub(elbow);forearm.position.copy(elbow);forearm.scale.y=v.length();forearm.quaternion.setFromUnitVectors(Y,v.normalize())
 face.rotation.y=-.27-.33*ss(186.9,188.4,t)+sin(t*.71)*.042;face.position.x=1.262+.047*ss(187,189,t);face.rotation.z=.034*sin(t*1.47)-.062*ss(187.3,188.5,t)
 uniforms.drawMap.value.needsUpdate=true
}
function tmDrop(i,t){return (hash(i,74)>.92?1:.035)*t*hash(i,547)*27}
function whale(p,s,mark=false){
 let g=group(p);g.scale.setScalar(s)
 let body=grid(g,36,62,(u,v)=>{let a=u*TAU,z=v*14-7,w=1.73*pow(max(0,sin(v*PI)),.46)*(.33+.92*v),h=w*(.89+.08*sin(v*PI))
 return [w*cos(a),sin(a)*h+.18*sin(v*PI),z,sin(a)<-.31&&v>.49?0xc5d6d7:sin(a)>.12?0x111d2a:0x243344]},ink,iron)
 let orig=body.geometry.attributes.position.array.slice()
 for(let k of [-1,1]){
 grid(g,10,18,(u,v)=>[k*(1.05+4.5*v),-.16-v*1.28+.41*sin(PI*v)+.057*sin(v*48),1.2-v*2.42+(u-.45)*1.39*pow(max(0,sin(v*PI)),.39)],0xe7efec)
 egg(g,ink,k*1.57,.08,2.78,.07,.064,.12)
 for(let j=0;j<33;j++){let z=r(3.6,6.62),a=r(.21,1.3),v=(z+7)/14,w=1.73*pow(sin(v*PI),.46)*(.33+.92*v);add(g,'e',pick([0x64737a,0x859997,0x172733]),k*w*cos(a),sin(a)*w*.93+.18*sin(v*PI),z,.049,.047,.048)}
 }
 let tail=group(g,0,0,-6.7)
 for(let k of [-1,1])grid(tail,9,28,(u,v)=>[k*3.22*v,.13*sin(PI*u)+.27*v*v,-v*1.16+.67-u*(.98+1.05*sin(PI*v)+.057*sin(v*47))*(1-v**5),mark&&k<0&&v>.62&&v<.74&&u>.71?white:0x233b4b],ink)
 for(let j=-8;j<=8;j++){
 let pts=[];for(let i=0;i<=19;i++){let v=.49+.46*i/19,a=j*.112,w=1.73*pow(sin(v*PI),.46)*(.33+.92*v);pts.push([w*sin(a),-cos(a)*w*(.89+.08*sin(v*PI))+.18*sin(v*PI),v*14-7])}path(g,0x607984,pts,.016)}
 animate(g,t=>{let phase=t*(s<.7?2.15:1.27),a=body.geometry.attributes.position
 for(let i=0;i<a.count;i++){let z=orig[3*i+2];a.array[i*3+1]=orig[3*i+1]+1.07*ss(1,-7,z)*sin(phase+z*.22)}a.needsUpdate=true;tail.position.y=1.07*sin(phase-1.48);tail.rotation.x=-.35*cos(phase-1.46)})
 return g
}
let mother=whale(rail,1,true),small=whale(rail,.51)
function whales(t){
 let q=ss(117,191,t),z=3596-5.93*max(0,t-117),y=max(-448.9,198-5.08*t)+1.17*sin(1.21*t+.65);z=mix(z,track(service(t))[2]+1,ss(177,186,t));y=mix(y,-448-2.88*ss(184,187,t)+.47*sin(t*1.86),ss(180,184,t))
 for(let i=0;i<2;i++){let g=i?small:mother;g.position.set(9+9*q+i*5,y+5*i*(1-q)+i*(3-3.1*ss(187,188.9,t)),z-4*i+13*i*q)
 g.rotation.order='YXZ';g.rotation.y=PI;g.rotation.x=PI/2*(1-ss(112,146,t));if(t>192){let a=(t-192)*.057;g.position.set(18+5*i+98*(1-cos(a)),-448.85+.95*sin(a*4+i),track(service(192))[2]+1+9*i-98*sin(a));g.rotation.y=PI-a}g.rotation.z=.22*sin(.64*t)+2.53*(1-q)}
}
const core=group(scene)
egg(core,0xf19d1f,0,0,0,85,85,85,lava)
mesh(core,new T.TorusGeometry(325,55,54,244),0x39aee1,water).rotation.x=PI/2
for(let j=0;j<58;j++){let a=r(0,TAU),b=r(-.98,.98),q=group(core);q.rotation.set(b,a,0,'YXZ')
 let ps=[];for(let k=0;k<19;k++){let u=k/18;ps.push([38*(u-.5),sin(u*PI)*9,81+sin(u*PI)*r(5,21)])}path(q,0xff9931,ps,r(.4,1.64),lit)}
for(let j=0;j<9;j++){let g=whale(core,j===1||j===5?.48:1)
 animate(g,t=>{let a=(j===0?0:j===1?-.032:j*.73)+(t-101)*.0122;let R=j===1?320:336+6*sin(j);g.position.set(R*sin(a),j===0?.34*sin(t):j===1?-1.7+.44*cos(t*2):15*sin(t*.22+j),R*cos(a));g.rotation.y=PI/2+a;g.rotation.z=.25*sin(a*2)})}
let school=group(core)
for(let i=0;i<7800;i++){let a=pick([.13,.8,2.1,3.2,4.81,5.96])+r(-.068,.068),R=r(300,356);add(school,'p',pick([0xcdf2fc,0x82d8e8,0xb4ffe5]),R*sin(a),r(-13,13)+sin(a*16)*8,R*cos(a),.41,.086,.12,'base',[0,a,0])}
animate(school,t=>school.rotation.y=.004*t)
buildRail();child()

// Survey in local metres. The rim is the approach lane for the camera.
const climates=[
 [0x517442,0x1b6468,0x1e4e3a,0x333843,0x373535,0xeee9db],
 [0xd59b55,0x277778,0x577332,0xa6562e,0xad764e,0xd49569],
 [0x444a43,0x268592,0x486237,0xb54832,0x424853,0xe3e0cf],
 [0x387342,0x1497ac,0x1d5c3d,0xcc7945,0x5b5053,0xeabda5],
 [0xc46a3b,0x138577,0x808048,0xaf4d2b,0xaf5032,0xbd7b52],
 [0x89a654,0x338c85,0x467538,0xb8412d,0xb56c3e,0xe09865],
 [0xc36b38,0x166f8f,0x596639,0xa15030,0x943e27,0xbbbab2],
 [0xcf9138,0x377969,0x405328,0x9f512b,0x89432b,0xc88248],
 [0x917b47,0x1a897d,0x406633,0xad4828,0x6d5350,0xe5ac7b],
 [0x4e5c44,0x205266,0x234133,0xb73c31,0x435461,0xbd3022],
 [0x5e913b,0x318c88,0x324f27,0x432f2b,0x54443e,0xe5cda3],
 [0x344f44,0x1f7686,0x144f39,0x5b6670,0x51414a,0x83afbb],
 [0x67833d,0x247b71,0x354e29,0x7a766b,0x68634d,0xa6a799],
 [0x728648,0x328780,0x43703e,0xb64426,0x9c6e51,0xe1a662],
 [0x859252,0x336e77,0x3c623d,0x4c5663,0x797069,0xf4d8b7],
 [0x295741,0x20596d,0x153d30,0x637780,0x465065,0x85aab6]]
function coast(i,x){return 3074+sin(.009*x+i*2)*72*ss(100,350,abs(x))+90*(noise(x*.004,i)-.5)*ss(60,290,abs(x))}
function Ht(i,x,z){
 let u=coast(i,x)-z
 if(u<0)return max(-43,u*.81)
 let steep=[1,.11,1,.85,.67,.17,.26,.13,.025,1.34,1.05,1,1.16,.54,.09,1.31][i]
 let f=noise(x*.0024+19*i,z*.0021),n=noise(x*.0062,z*.0075),s=noise(x*.016,z*.019)
 let rid=(1-abs(2*f-1))**1.86*.62+n*.26+s*.09
 let h=steep*640*rid*ss(0,700,2420-z+max(0,abs(x)-500)*.64)*ss(450,920,Math.hypot(x,z))
 if(i===0||i===10){let R=Math.hypot(x+(i?142:250),z-1495),d=R*(.95+.09*n+.048*sin(23*atan2(x+(i?142:250),z-1495)));h=h*.39+max(0,1-d/955)**1.77*(i?640:885);h-=ss(65,0,R)*114}
 if(i===4){h=floor(h*.068)*14+(s-.5)*8;h*=ss(55,190,abs(x-117*sin(z*.009)))}
 return ss(0,15,u)*(3.4+max(0,h)+ss(50,510,abs(x))*(n*12+s*4)*ss(0,210,u))
}
function arch(p,x,z,h,r1,c){for(let i=0;i<22;i++){let a=i*PI/22,b=(i+1)*PI/22;rod(p,c,[x+r1*cos(a),h+r1*sin(a),z],[x+r1*cos(b),h+r1*sin(b),z],1.6)}}
function land(i){
 let p=faces[i],b=blades[i%8],pal=climates[i],C=pal.map(x=>new T.Color(x))
 grid(p,138,169,(u,v,I,J)=>{
 let a=(u-.5)*2*A,d=500+3100*v,x=sin(a)*d,z=cos(a)*d,h=Ht(i,x,z),n=noise(x/110,z/92),s=noise(x/62,z/62)
 let c=C[0].clone().multiplyScalar(.72+.41*n+.24*s)
 if(h>114)c.lerp(C[4],cl((h-114)/185)*.66)
 if(i===0||i===2||i===9||i===15)c.lerp(new T.Color(0xe5f3ff),ss(i===0?423:254,i===0?570:390,h+s*128))
 if(h<2)c.lerp(new T.Color(i===2?0x242427:0xe1c493),.76)
 return [x,h,z,c]},white,terrain)
 grid(p,120,8,(u,v)=>{let a=(u-.5)*2*A,d=2895+705*v;return [sin(a)*d,-.14,cos(a)*d]},pal[1],water)
 for(let k of [-1,1])grid(p,180,10,(u,v)=>{let d=500+3100*u,x=k*d*sin(A),z=d*cos(A);return[x,mix(-450,Ht(i,x,z),v),z]},pal[4],stone)
 grid(p,68,9,(u,v)=>{let a=(u-.5)*2*A;return [500*sin(a),mix(-450,Ht(i,500*sin(a),500*cos(a)),v),500*cos(a)]},0x4c3024,stone)
 if(i>7)return
 for(let k of [-1,1]){
 grid(b,100,48,(u,v)=>{let a=k*(.029+(A-.029)*u),h=v*814-407,d=3600-ss(0,.06,u)*ss(1,.94,u)*(14*noise(32*u,21*v)+31*noise(u*14,v*6)+5*rand())
 return [d*sin(a),h,d*cos(a),v>.51?pal[4]:climates[i+8][4]]},pal[4],stone)
 for(let j=0;j<720;j++){let a=k*r(.037,A-.009),d=r(3575,3601),h=r(-382,385),s=r(3,26);rock(b,h>0?pal[4]:climates[i+8][4],d*sin(a),h,d*cos(a),s,s*r(.64,3.1),s*.78,stone,[0,a,r(-.27,.27)])}
 }
 for(let k of [-1,1]){
 grid(b,30,26,(u,v)=>{let x=(u-.5)*210;return [x,k*(61+v*346),sqrt(3600**2-x*x)-((i===0)?30:0)]},i===0?0x0b8eae:pal[4],i===0?'base':stone)
 if(k>0)for(let side of [-1,1])grid(b,112,3,(u,v)=>{let a=(u-.5)*2*A;return [3600*sin(a),side*(407+v*43),3600*cos(a)]},0x198d9e,water)
 }
 if(i===0)grid(b,42,46,(u,v)=>[210*(u-.5),v*900-450,3599],0x17cdee,water)
 box(b,pal[4],0,0,3405,214,141,33,stone)
 for(let k of [-1,1]){box(b,pal[4],0,k*63,3505,210,7,178,stone);box(b,pal[4],k*104,0,3498,5,124,192,stone)}
 let h=group(b,0,0,3568);sections.push(h)
 for(let j=0;j<3;j++){arch(h,0,-68*j,-53,81,pal[4]);for(let k of [-1,1])box(h,pal[4],81*k,-25,-68*j,4,61,5)}
 box(h,steel,0,-8,-13,191,1.4,13)
 for(let k of [-1,1]){rod(h,bark,[-98,-6.4,-13+k*6],[98,-6.4,-13+k*6],.13)
 for(let j=-90;j<96;j+=5)box(h,steel,j,-7,-13+k*6,.12,1.46,.12)}
 for(let j=0;j<8;j++){let x=r(-70,70);person(h,x,-7.3,-12,1);egg(h,gold,x,-5,-16,.25,.3,.25,lit)}
}
for(let i=0;i<16;i++)land(i)
