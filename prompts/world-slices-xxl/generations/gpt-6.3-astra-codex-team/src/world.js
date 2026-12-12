const geos={b:new T.BoxGeometry,c:new T.CylinderGeometry(1,1,1,12),k:new T.CylinderGeometry(.01,1,1,9),s:new T.SphereGeometry(1,16,10),e:new T.SphereGeometry(1,8,6),p:new T.IcosahedronGeometry(1,0),l:new T.CylinderGeometry(1,1,1,5),q:new T.PlaneGeometry,t:new T.TorusGeometry(1,.07,8,32),roof:new T.CylinderGeometry(0,1,1,4).rotateY(PI/4)}
// Crown clusters use lobed forms with self-shaded interiors, built from the same
// three meshes across all deciduous forests. Colour follows branch tips.
function crownMesh(seedIndex){
 let src=geos.p.attributes.position,verts=[],colors=[],norms=[],v=V(),n=V(),d=V()
 for(let j=0;j<10;j++){
 let a=2.39996*j+seedIndex*1.74,alt=(j-4)*.184,R=sqrt(1-alt*alt)
 d.set(cos(a)*R,alt,sin(a)*R)
 let reach=j?.63+.09*hash(j+1,seedIndex):0,size=j?.32+hash(j,seedIndex+4)*.17:.82
 for(let i=0;i<src.count;i++){
 v.fromBufferAttribute(src,i);let q=hash(floor(900*v.x+45*v.z),floor(v.y*200+j)+seedIndex)
 n.copy(v).addScaledVector(d,j?.62:.12).normalize();norms.push(n.x,n.y,n.z)
 v.multiplyScalar(size*(.82+.32*q)).addScaledVector(d,reach)
 let f=(j?.52:.36)+.32*max(-.73,v.y)+.45*q
 verts.push(v.x,v.y,v.z);colors.push(f*(.89+.14*q),f,f*(1.1-.24*q))
 }
 }
 let g=new T.BufferGeometry
 for(let [key,v] of [['position',verts],['normal',norms],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(v,3))
 g.computeBoundingSphere();return g
}
geos.clump=crownMesh(1)
const batches=new Map(),objects=[],actors=[],lods=[],tmp=new T.Object3D
function mesh(parent,geo,color,type='base',x=0,y=0,z=0){
 let m=new T.Mesh(geo,mat(type));if(!geo.attributes.color){let arr=new Float32Array(geo.attributes.position.count*3),c=new T.Color(color);for(let i=0;i<arr.length;i+=3)c.toArray(arr,i);geo.setAttribute('color',new T.BufferAttribute(arr,3))}
 parent.add(m);m.position.set(x,y,z);if(m.material.transparent)m.renderOrder=type===windowPane?9:2;return m
}
function add(p,k,c,x,y,z,w,h,d,type='base',rot){
 if(type==='leaf'&&(k==='p'||k==='e')&&w>.57&&h>.3&&d>.57&&h<w*2.1)k='clump'
 let key=p.id+':'+k+':'+type;let set=batches.get(key)
 if(!set){set={p,k,type,ms:[],cs:[]};batches.set(key,set)}
 tmp.position.set(x,y,z);tmp.scale.set(w,h,d)
 if(rot?.isQuaternion)tmp.quaternion.copy(rot);else tmp.rotation.set(...(rot||[0,0,0]))
 tmp.updateMatrix();set.ms.push(...tmp.matrix.elements);new T.Color(c).toArray(set.cs,set.cs.length)
}
function flush(){
 for(let {p,k,type,ms,cs} of batches.values()){
 let m=new T.InstancedMesh(geos[k],mat(type),cs.length/3);m.instanceMatrix.array.set(ms);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cs),3);p.add(m);if(m.material.transparent)m.renderOrder=2;m.computeBoundingSphere();m.userData.batch=true;m.userData.kind=k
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
function turn(t,u){for(let i=0;i<8;i++){let b=blades[i],s=min(u,1-u),out=cl(s/.27),roll=ss(.27+.005*i,.5,u)+ss(.5,.73-.004*(7-i),u);b.position.z=mix(104+32*sin(t*.135+i*2),3400,out);b.rotation.z=PI*.5*roll;b.updateWorldMatrix(true,false)}}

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
