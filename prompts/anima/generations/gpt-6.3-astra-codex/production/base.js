const sim=location.search.includes('render=1'),rng=noiseGen(655902),rr=(a=0,b=1)=>mix(a,b,rng()),pick=a=>a[floor(rng()*a.length)],V=(...a)=>new T.Vector3(...a),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
const renderer=new T.WebGLRenderer({antialias:false,alpha:false,preserveDrawingBuffer:sim,powerPreference:'high-performance'}),canvas=renderer.domElement,gl=renderer.getContext();
document.body.prepend(canvas);
let gpu=gl.getExtension('WEBGL_debug_renderer_info');window.gpu=gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):"unknown";
const scene=new T.Scene(),cam=new T.PerspectiveCamera(70,.8,.12,15000),lean=.395,cs=cos(lean),sn=sin(lean);
function group(parent=scene,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
const hall=group(),village=group(),outside=group(),rig=group(outside),player=group(outside),breath=group(),plates=group(),walls=group();
village.rotation.x=rig.rotation.x=player.rotation.x=lean;
const H=(x,y,z)=>V(x,y*cs-z*sn,y*sn+z*cs),local=v=>v.clone().applyAxisAngle(X,-lean);
const zero=V(),tmp=new T.Object3D(),batches=new Map(),materials={},solids=new T.BoxGeometry(1,1,1),rod=new T.CylinderGeometry(1,1,1,10),orb=new T.SphereGeometry(1,14,10),fine=new T.SphereGeometry(1,48,32),cyl=new T.CylinderGeometry(1,1,1,38),ringGeo=new T.TorusGeometry(1,.05,6,32),colors=new Map();
const col=a=>{if(a.isColor)return a;if(!colors.has(a))colors.set(a,new T.Color(a));return colors.get(a)};
let anim=null,region=0;
function add(parent,g,c,tag=0,xyz=zero,scale=[1,1,1],rot=null){
 let k=parent.id+'/'+g.id+'/'+region+'/'+(anim?1:0),b=batches.get(k);
 if(!b){b={parent,g,m:[],d:[],a:[],mov:!!anim};batches.set(k,b)}
 tmp.position.copy(xyz);tmp.scale.set(...scale);if(rot?.isQuaternion)tmp.quaternion.copy(rot);else tmp.rotation.set(...(rot||[0,0,0]));tmp.updateMatrix();b.m.push(...tmp.matrix.elements);
 let l=col(c);b.d.push(l.r,l.g,l.b,tag);if(anim)b.a.push(...anim);
}
const box=(p,x,y,z,w,h,d,c,k=0,r)=>add(p,solids,c,k,V(x,y,z),[w,h,d],r),
 egg=(p,x,y,z,w,h,d,c,k=0,r,g=orb)=>add(p,g,c,k,V(x,y,z),[w,h,d],r),
 cylinder=(p,x,y,z,r,h,c,k=0,rot,g=cyl)=>add(p,g,c,k,V(x,y,z),[r,h,r],rot);
function line(p,a,b,r,c,k=0,g=rod,d=r){a=Array.isArray(a)?V(...a):a;b=Array.isArray(b)?V(...b):b;let u=b.clone().sub(a),h=u.length();add(p,g,c,k,a.clone().lerp(b,.5),[r,h,d],new T.Quaternion().setFromUnitVectors(Y,u.normalize()))}
function geom(pos,idx){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g}
function grid(nx,ny,f){let a=[],ind=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){a.push(...f(i/nx,j/ny));if(i*j){let v=j*(nx+1)+i;ind.push(v-nx-2,v-nx-1,v,v-nx-2,v,v-1)}}return geom(a,ind)}
function tube(p,points,r,c,k=0,n=24,s=9,closed=false){let path=new T.CatmullRomCurve3(points.map(a=>a.isVector3?a:V(...a)),closed);add(p,new T.TubeGeometry(path,n,r,s,closed),c,k)}
function lathe(data,n=20){return new T.LatheGeometry(data.map(([x,y])=>new T.Vector2(x,y)),n)}
function flush(){
 for(let {parent,g,m,d,a,mov} of batches.values()){
 let geo=g.clone(),num=m.length/16;geo.setAttribute('paint',new T.InstancedBufferAttribute(new Float32Array(d),4));if(mov)geo.setAttribute('action',new T.InstancedBufferAttribute(new Float32Array(a),4));
 let obj=new T.InstancedMesh(geo,mov?moving:standard,num);obj.instanceMatrix.array.set(m);obj.computeBoundingSphere();obj.boundingSphere.radius+=mov?10:0;obj.name='batch';parent.add(obj)
 }batches.clear()
}
function imageData(w,h,f,lin=false){let a=new Uint8Array(w*h*4);for(let j=0,i=0;j<h;j++)for(let x=0;x<w;x++){let b=f(x,ySafe(j));for(let k=0;k<4;k++)a[i++]=clamp(b[k]??255,0,255)}
 function ySafe(j){return j}
 let tx=new T.DataTexture(a,w,h);tx.wrapT=tx.wrapS=T.RepeatWrapping;tx.generateMipmaps=true;tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter;tx.anisotropy=4;tx.needsUpdate=true;return tx}
const texNoise=imageData(512,512,()=>[rng()*256,rng()*256,rng()*256,rng()*256]);
const env=imageData(512,256,(x,y)=>{let u=x/512,v=y/256,a=exp(-((v-.64)**2)*35),b=(abs(v-.55)<.075&&x%107<13)?1:0,h=(abs(v-.68)<.04&&x%66<22)?.7:0;
 return [12+76*a+200*b+145*h,9+31*a+120*b+124*h,19+65*a+94*b+195*h]});
let uniforms={};const U=(k,v)=>uniforms[k]={value:v};
U('tm',0);U('pump',0);U('sky',0);U('day',0);U('ext',0);U('randomMap',texNoise);U('envMap2',env);U('shadowTex',null);U('shadowMat',new T.Matrix4());U('depth2',null);U('hdr',null);U('bright',null);U('resolution',new T.Vector2());U('lens',0);U('focus',200);U('nearFar',new T.Vector2(.12,15000));U('aperture',0);
const common=`
 uniform float tm,pump,sky,day,ext,lens,focus,aperture;
 uniform sampler2D randomMap,envMap2,shadowTex;
 uniform mat4 shadowMat;
 uniform vec2 resolution,nearFar;
 varying vec3 P,Nm,Lp;varying vec4 colorTag;
 float sat(float x){return clamp(x,0.,1.);}
 float sq(float x){return x*x;}
 float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){return textureLod(randomMap,(p+.5)/512.,0.).r;}
 float fb(vec2 p){return noise(p)*.56+noise(p*2.07)*.27+noise(p*4.1)*.13+noise(p*8.3)*.04;}
 mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
`;
const vertexShader=common+`
 attribute vec4 paint;
 #ifdef MOVE
 attribute vec4 action;
 #endif
 void main(){
 colorTag=paint;Lp=position;
 mat3 m=mat3(instanceMatrix);
 Nm=normalize(mat3(modelMatrix)*(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))));
 vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
 #ifdef MOVE
 float a=action.w,q=abs(a),ph=action.x;
 if(q>=100.){ // suspended lantern
 float s=.075*sin(tm*3.14159+ph)*(.63+pump);p.xy=vec2(action.y,action.z)+rot(s)*(p.xy-vec2(action.y,action.z));
 }else if(q>=70.){p.z+=.095*sin(tm*3.14159265+ph+p.x*2.8)*(action.z-p.y);p.y+=.022*sin(tm*4.71+p.x*4.);}
 else if(q>=50.){p.x+=2.5*sin(ph+tm*.471);p.z+=.045*sin(ph+tm*2.51);}
 else{
 float dir=sign(a),cycle=floor(q)*.15707963*tm+ph,s=sin(cycle);
 float stride=action.z;
 float offset=stride*sin(.314159*tm+ph);
 float amp=smoothstep(0.,.3,abs(stride*cos(.314159*tm+ph)));
 p.x+=offset;p.y+=.033*amp*abs(s);
 float h=p.y-action.y;
 float type=fract(q);
 if(type>.05&&type<.35){
 float swing=dir*(amp*.47*s*cos(.314159*tm+ph)+(1.-amp)*.11*sin(cycle*.25));
 p.xy=vec2(p.x,h)+vec2(-h*sin(swing),h*(cos(swing)-1.)+action.y);
 }else if(type>.35){p.x+=.218*dir*sin(ph+tm*1.5707963)*h;p.z+=.14*cos(ph+tm*1.099557)*h;}
 }
 #endif
 P=(modelMatrix*vec4(p,1.)).xyz;
 if(paint.a==1.||paint.a==2.||paint.a==3.)P.z+=.019*pump*sin(P.y*.014)*cos(.025*P.x);
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`;
