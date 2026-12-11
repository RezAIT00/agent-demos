const R=seed(1825),rr=(a,b)=>mix(a,b,R()),pick=a=>a[floor(R()*a.length)],V=(...a)=>new T.Vector3(...a),C=x=>new T.Color(x),M=()=>new T.Matrix4(),vY=V(0,1,0),S=new T.Scene(),cam=new T.PerspectiveCamera(56,.8,.14,18000)
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true,logarithmicDepthBuffer:true}),canvas=renderer.domElement
document.body.prepend(canvas)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
const world=new T.Group();S.add(world)
let sky=new Float32Array(512*256*4)
for(let y=0;y<256;y++)for(let x=0;x<512;x++){
 let a=(x/512-.5)*TAU,h=(y/256-.5)*PI, u=cos(a)*cos(h),v=sin(h),z=sin(a)*cos(h)
 let sun=max(0,-.61*u+.66*v-.44*z)**44*13,ice=max(0,.74*u+.52*v+.43*z)**70*9
 let panel=((abs(v-.43)<.075&&abs(sin(a*3))<.74)||abs(u-.11)<.021&&v>.15)?4:0
 let rim=max(0,1-abs(v+.09)*3)**3*(.26+.7*sin(11*a)**6)
 let light=max(.01,.21+.16*v+panel)
 sky.set([light+sun+ice*.23+rim*1.7,light+sun*.59+ice*.63+rim*.55,light*1.24+sun*.25+ice+rim*.17,1],4*(512*y+x))
}
let skyTex=new T.DataTexture(sky,512,256,T.RGBAFormat,T.FloatType);skyTex.mapping=T.EquirectangularReflectionMapping;skyTex.needsUpdate=true
let pm=new T.PMREMGenerator(renderer);S.environment=pm.fromEquirectangular(skyTex).texture;pm.dispose();S.environmentIntensity=.69
S.background=C(0x11152b);S.fog=new T.FogExp2(0x57506a,.00121)
let sun=new T.DirectionalLight(0xffd596,4.3),blue=new T.DirectionalLight(0x57baff,1.68),edge=new T.DirectionalLight(0xff963d,2.6)
S.add(sun,sun.target,blue,edge,new T.HemisphereLight(0x859bff,0xf98c40,.22))
blue.position.set(5,2,3);edge.position.set(-1,1,-4)
sun.castShadow=true;const realTime=!offline||new URLSearchParams(location.search).has('test');sun.shadow.mapSize.setScalar(realTime?1536:3072);sun.shadow.bias=-.000085;sun.shadow.normalBias=.025;sun.shadow.radius=2
let texData=new Uint8Array(512*512*4);for(let i=0;i<texData.length;i++)texData[i]=R()*256
let grit=new T.DataTexture(texData,512,512);grit.wrapS=grit.wrapT=T.RepeatWrapping;grit.minFilter=T.LinearMipMapLinearFilter;grit.magFilter=T.LinearFilter;grit.generateMipmaps=true;grit.needsUpdate=true
function material(m,r,kind=0){
 let mat=new T.MeshStandardMaterial({metalness:m,roughness:r})
 mat.customProgramCacheKey=()=>'mat'+kind
 mat.onBeforeCompile=s=>{
 s.uniforms.grit={value:grit}
 s.vertexShader='varying vec3 vObj; varying vec3 vW;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 vObj=position;
 #ifdef USE_INSTANCING
 vW=(instanceMatrix*vec4(transformed,1.)).xyz;
 #else
 vW=transformed;
 #endif
 `)
 s.fragmentShader='uniform sampler2D grit;varying vec3 vObj;varying vec3 vW;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 gu=vec2(vW.x+vW.y*.57,vW.z+vW.y*1.21);
 vec3 gr=texture2D(grit,gu*.069).rgb-.5;
 float g2=texture2D(grit,gu*.0037).x-.5;
 normal=normalize(normal+gr*${kind===1?'.26':kind===2?'.069':kind===4?'.009':'.05'});
 diffuseColor.rgb*=1.+(gr.g+g2)*${kind===1?'.41':kind===4?'.013':'.15'};
 roughnessFactor=clamp(roughnessFactor+gr.r*.1+g2*.12,.065,1.);
 ${kind===3?`float a=gu.x+.36*gu.y+g2*.053;
 float phase=a*3.41+.6*sin(.082*gu.y)+3.*sin(.12*a);
 float row=smoothstep(.6,1.,sin(phase))*(1.-smoothstep(.3,3.,fwidth(phase)));
 diffuseColor.rgb*=1.-.19*row-.12*texture2D(grit,vec2(.013*a,gu.y*.00008)).x;`:''}
 ${kind===1?`diffuseColor.rgb*=1.-.32*smoothstep(.44,.5,abs(vObj.x));`:''}
 `)
 }
 return mat
}
const paint=material(.08,.52),gold=material(.72,.24,2),metal=material(.91,.23,2),wool=material(0,.87,1),timber=material(.035,.54,3),ebony=material(.39,.16,4),glow=new T.MeshBasicMaterial(),dark=new T.MeshBasicMaterial({transparent:true,opacity:.22,depthWrite:false})
const boxG=new T.BoxGeometry(),roundG=new RoundedBoxGeometry(1,1,1,1,.1),ballG=new T.SphereGeometry(.5,14,10),miniG=new T.SphereGeometry(.5,realTime?5:7,realTime?4:5),tubeG=new T.CylinderGeometry(.5,.5,1,realTime?10:16),fineG=new T.CylinderGeometry(.5,.5,1,7),coneG=new T.CylinderGeometry(.08,.5,1,12),ringG=new T.TorusGeometry(.44,.06,7,32),roofG=new T.CylinderGeometry(.01,.71,1,4).rotateY(PI/4),diskG=new T.CircleGeometry(.5,14).rotateX(-PI/2)
const gilt=0xffb636,brass=0xe28a26,chrome=0xd9e8f6,ink=0x0c1120,ruby=0xc41637,linen=0xffeed1,walnut=0x793622
let groups=[],batch,root
function cluster(x=0,y=0,z=0,yaw=0,parent=null){return {x,y,z,yaw,parent,rx:0,rz:0,w:M(),m:M(),on:true}}
let nodes=[],node=(...args)=>{let n=cluster(...args);nodes.push(n);return n}
const temp=new T.Object3D(),tmpM=M()
function start(){batch=new Map()}
function obj(g,m,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,n=null){
 temp.position.set(x,y,z);temp.scale.set(w,h,d)
 if(rx?.isQuaternion)temp.quaternion.copy(rx);else temp.rotation.set(rx,ry,rz,'YXZ')
 temp.updateMatrix()
 let key=g.id+'-'+m.id;if(!batch.has(key))batch.set(key,{g,m,rows:[]})
 batch.get(key).rows.push([temp.matrix.clone(),c,n])
}
function bake(range=0,center=null){
 for(let {g,m,rows} of batch.values()){
 let o=new T.InstancedMesh(g,m,rows.length),moving=[]
 for(let i=0;i<rows.length;i++){
 let [a,c,n]=rows[i];o.setMatrixAt(i,a);o.setColorAt(i,c?.isColor?c:C(c));if(n)moving.push([i,a,n])
 }
 o.castShadow=m!==glow&&m!==dark&&g.type!=="ExtrudeGeometry";o.receiveShadow=m!==glow;o.frustumCulled=!moving.length
 if(!moving.length)o.computeBoundingSphere()
 world.add(o);groups.push({o,moving,range,center})
 }start()
}
function box(x,y,z,w,h,d,m,c,n,ry=0,rx=0,rz=0,g=boxG){obj(g,m,c,x,y,z,w,h,d,rx,ry,rz,n)}
function pillow(x,y,z,w,h,d,m,c,n,ry=0,rx=0,rz=0){box(x,y,z,w,h,d,m,c,n,ry,rx,rz,roundG)}
function ball(x,y,z,w,h,d,m,c,n,ry=0,rx=0,rz=0,g=ballG){box(x,y,z,w,h,d,m,c,n,ry,rx,rz,g)}
function cyl(x,y,z,w,h,m,c,n,g=tubeG){box(x,y,z,w,h,w,m,c,n,0,0,0,g)}
function rod(a,b,d,m,c,n,g=fineG){
 let v=V(...b).sub(V(...a)),len=v.length(),rot=new T.Quaternion().setFromUnitVectors(vY,v.normalize())
 obj(g,m,c,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,d,len,d,rot,0,0,n)
}
function hoop(x,y,z,w,m,c,n,rx=0,ry=0){obj(ringG,m,c,x,y,z,w,w,w,rx,ry,0,n)}
function lamp(x,y,z,size,col=0xffbc52,n,g=miniG){ball(x,y,z,size,size*1.22,size,glow,C(col).multiplyScalar(4.2),n,0,0,0,g)}
function arch(x,y,z,r,depth,mat,col,n,ry=0){
 let sh=new T.Shape();sh.moveTo(-r*1.31,0);sh.lineTo(-r,0);sh.absarc(0,0,r,PI,0,true);sh.lineTo(r*1.31,0);sh.lineTo(r*1.31,r*1.28);sh.lineTo(-r*1.31,r*1.28);sh.closePath()
 let g=new T.ExtrudeGeometry(sh,{depth,bevelSegments:3,bevelSize:r*.034,bevelThickness:r*.034,curveSegments:14}).translate(0,0,-depth/2)
 obj(g,mat,col,x,y,z,1,1,1,0,ry,0,n)
}
const nearPos=(q,l,off=0)=>[q.x+off*cos(q.ang)+l*sin(q.ang),q.y,off*sin(q.ang)-l*cos(q.ang)]
const wirePos=(s,l)=>nearPos(s.q,l,s.dx)
let party=[0xff3347,0x029db3,0xffb314,0x31dfae,0xb43c83,0x3565c9,0xef5b29,0xa765db],bulbs=[0xffbe4a,0x67faff,0xff4327,0xff9e18,0xffe3a1]
function syncGroups(eye){
 for(let n of nodes){
 temp.position.set(n.x,n.y,n.z);temp.rotation.set(n.rx,n.yaw,n.rz,'YXZ');temp.scale.set(1,n.length||1,1);if(!n.on)temp.scale.setScalar(1e-7);temp.updateMatrix()
 if(n.parent)n.w.multiplyMatrices(n.parent.w,temp.matrix);else n.w.copy(temp.matrix)
 }
 for(let {o,moving,range,center} of groups){
 o.visible=!range||eye.distanceToSquared(center)<range*range
 if(realTime&&eye.length()>1150&&range>0&&range<=920)o.visible=false
 if(realTime&&range&&range<=920&&center&&eye.distanceToSquared(center)>480**2)o.visible=false
 if(o.visible&&moving.length){for(let [i,a,n] of moving)o.setMatrixAt(i,tmpM.multiplyMatrices(n.w,a));o.instanceMatrix.needsUpdate=true}
 }}
start()
