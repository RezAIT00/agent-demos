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
