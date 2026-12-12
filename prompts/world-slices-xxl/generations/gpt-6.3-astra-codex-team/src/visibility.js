// Vary the submitted prefix of an immutable instance buffer. Largest pieces go
// first. Small parts stop being submitted when their footprint is subpixel.
const visibility=(()=>{
 let hidden=[],groups=[],save=[],s=new T.Sphere
 function cluster(m){
  const a=m.instanceMatrix.array,c=m.instanceColor.array,order=[],sizes=[],n=m.count
  const bb=m.geometry.boundingBox||((m.geometry.computeBoundingBox()),m.geometry.boundingBox)
  let dims=bb.getSize(V())

  for(let i=0;i<n;i++){
   let j=16*i,x=sqrt(a[j]**2+a[j+1]**2+a[j+2]**2)*dims.x,y=sqrt(a[j+4]**2+a[j+5]**2+a[j+6]**2)*dims.y,z=sqrt(a[j+8]**2+a[j+9]**2+a[j+10]**2)*dims.z
   let size=sqrt(max(x*y,y*z,x*z))
   sizes.push(size);order.push(i)
  }
  order.sort((x,y)=>sizes[y]-sizes[x])
  let A=a.slice(),C=c.slice(),d=new Float32Array(n)
  for(let i=0;i<n;i++){
   let src=order[i];d[i]=sizes[src]
   for(let j=0;j<16;j++)a[i*16+j]=A[src*16+j]
   for(let j=0;j<3;j++)c[i*3+j]=C[src*3+j]
  }
  m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true
  return d
 }
 scene.updateMatrixWorld()
 for(let i=0;i<8;i++){
  let b=blades[i],grp=[]
  b.traverse(m=>{
   if(!m.isMesh||m.isSkinnedMesh||m.userData.keep)return
   let geo=m.geometry
   if(!geo.boundingSphere)geo.computeBoundingSphere()
   if(m.isInstancedMesh&&!m.boundingSphere)m.computeBoundingSphere()
   let sphere=m.isInstancedMesh?m.boundingSphere:geo.boundingSphere
   let k=m.userData.kind,batch=m.userData.batch,small=null
   if(!sphere||sphere.radius<0||!Number.isFinite(sphere.radius))return
   if(batch){
    m.matrixAutoUpdate=false;m.updateMatrix()
    if(k==='clump')small=geos.p
    if(k==='e'||k==='s')small=geos.p
    if(k==='c')small=geos.l
   }
   if(m.frustumCulled===false&&!batch)return
   let d=batch&&m.count>3?cluster(m):null
   grp.push({m,geo,small,d,sphere,count:m.count,k})
  })
  groups.push(grp)
 }
 function select(){
  let t=2*Math.tan(cam.fov*rad*.5)/(capture?max(1260,H):max(810,H))
  let pixel=t*(capture?1.05:1.84)
  if(!capture&&cam.position.length()>6100)pixel*=1.53
  let v=cam.position
  // At a high plan view keep the underside relief, skip its streets.
  if(!capture&&v.y>3000&&(phase<.20||phase>.80)){
   let side=phase<.2?8:0
   for(let i=0;i<8;i++){
    let f=faces[side+i]
    for(let j=f.userData.surfaceCount;j<f.children.length;j++){
     let g=f.children[j]
     if(g.visible){g.visible=false;hidden.push(g)}
    }
   }
  }
  for(let i=0;i<8;i++){
   if(!blades[i].parent.visible)continue
   for(let o of groups[i]){
    let {m,sphere,d,small,count,k}=o
    if(!m.visible||m.layers.mask!==1)continue
    s.copy(sphere).applyMatrix4(m.matrixWorld)
    let near=max(0,v.distanceTo(s.center)-s.radius)
    if(near<42)continue
    let cutoff=near*pixel
    if(s.radius<cutoff*.66){m.layers.mask=0;save.push(o);continue}
    if(d&&d[d.length-1]<cutoff){
     let a=0,b=d.length
     while(a<b){let mid=(a+b)>>1;if(d[mid]>=cutoff)a=mid+1;else b=mid}
     if(a===0){m.layers.mask=0;save.push(o);continue}
     m.count=a
    }
    if(small&&d&&d[0]<(k==='clump'?10:7)*cutoff&&near>260)m.geometry=small
    if(m.count!==count||m.geometry!==o.geo)save.push(o)
   }
  }
 }
 function restore(){
  for(let o of save){o.m.layers.mask=1;if(o.d)o.m.count=o.count;if(o.small)o.m.geometry=o.geo}
  for(let g of hidden)g.visible=true
  save.length=hidden.length=0
 }
 return {select,restore}
})()
