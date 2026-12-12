;(()=>{
 // Lazy survey in face-local metres. Never reorient the scene, call a renderer,
 // advance an actor or consult the current drawing range or visibility masks.
 const round=x=>Math.round(x*100)/100
 const pack=values=>{
  // Browser / Playwright transfer is much cheaper for one string per grid.
  // Signed little-endian 16-bit heights in 5 cm units, radial rows first.
  const bytes=new Uint8Array(values.length*2),view=new DataView(bytes.buffer)
  for(let j=0;j<values.length;j++){
   const h=Math.round(values[j]*20)
   if(!Number.isFinite(h)||h< -32768||h>32767)throw Error('Atlas height out of range at sample '+j)
   view.setInt16(2*j,h,true)
  }
  let s=''
  for(let j=0;j<bytes.length;j+=8192)s+=String.fromCharCode(...bytes.subarray(j,j+8192))
  return btoa(s)
 }
 function landscape(i,c){
  const h=[],axis=[],n=256,m=314
  for(let j=0;j<=m;j++){
   const d=500+3100*j/m
   for(let k=0;k<=n;k++){
    const a=A*(2*k/n-1)
    h.push(Ht(i,Math.sin(a)*d,Math.cos(a)*d))
   }
  }
  // The section follows x=0 and retains narrow cuts missed by the base grid.
  for(let z=500;z<=3600;z+=2)axis.push(Ht(i,0,z))
  const [x,,z]=c.views.street[0],detail=[]
  for(let v=-120;v<=120;v+=1.5)for(let u=-120;u<=120;u+=1.5){
   let X=x+u,Z=z+v,d=Math.hypot(X,Z)
   detail.push(d>=500&&d<=3600&&Math.abs(Math.atan2(X,Z))<=A?Ht(i,X,Z):0)
  }
  return {rows:m+1,cols:n+1,h:pack(h),axis:pack(axis),detail:pack(detail),sea:c.seaLevel??0}
 }
 function layers(root,moving,materials,face){
  const footprints=[],roads=[],islands=[],trees=new Map(),o=new T.Matrix4(),world=new T.Matrix4(),v=new T.Vector3()
  // Asphalt laid as a warped strip, rather than a box. Retain the actual
  // triangles so a bend, a median and a grade change are never straightened.
  function roadMesh(m,frame){
   const p=m.geometry.attributes.position,idx=m.geometry.index
   function point(j){
    v.fromBufferAttribute(p,idx?idx.getX(j):j).applyMatrix4(frame)
    return [round(v.x),round(v.z)]
   }
   for(let j=0;j<(idx?.count??p.count);j+=3){
    const [x,z]=point(j),[a,b]=point(j+1),[u,t]=point(j+2)
    if(Math.abs((a-x)*(t-z)-(b-z)*(u-x))>.35)roads.push([x,z,a,b,u,t])
   }
  }
  function read(m,frame){
   const type=materials.get(m.material),k=m.userData.kind,road=type==='asphalt'
   if(!m.isInstancedMesh){
    if(road)roadMesh(m,frame)
    return
   }
   const field=face===13&&type==='terrain'&&k==='b'
   const crown=type==='leaf'&&(k==='clump'||k==='k')
   if(!crown&&!(k==='b'||(road&&k==='q')))return
   if(!field&&!road&&!crown&&!['base','wood','brick','tile','town','iron','glass','marble','stone','wet','snow'].includes(type))return
   const a=m.instanceMatrix.array
   for(let j=0;j<a.length;j+=16){
    o.fromArray(a,j)
    const e=world.multiplyMatrices(frame,o).elements,x=e[12],z=e[14],d=k==='q'?4:8
    const w=Math.hypot(e[0],e[2]),l=Math.hypot(e[d],e[d+2])
    if(crown){
     if(w<1.15||l<1.15||Math.abs(e[5])<.8)continue
     const key=Math.floor(x/9)*1000+Math.floor(z/9),radius=round(Math.sqrt(w*l))
     if((trees.get(key)?.[2]??0)<radius)trees.set(key,[round(x),round(z),radius])
     continue
    }
    if(w<(road?1.2:2.1)||l<(road?1.2:2.1))continue
    const area=Math.abs(e[0]*e[d+2]-e[2]*e[d]),height=Math.abs(e[5])
    if(field){
     // The chinampas are actual islands on top of the drowned terrain.
     if(z>3060&&w>17&&w<41&&l>=24&&l<122&&Math.abs(e[13]-height/2+.68)<.01)
      islands.push([x,z,w,l].map(round))
     continue
    }
    if(road?area<8:area<14||height<1.9||height<.85*Math.hypot(e[4],e[6])||area>40000)continue
    const p=[]
    for(const [u,t] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){
     p.push(round(x+u*e[0]+t*e[d]),round(z+u*e[2]+t*e[d+2]))
    }
    if(road)roads.push(p)
    else footprints.push([...p,round(e[13]-height/2),round(e[13]+height/2),type])
   }
  }
  function visit(g,parent){
   if(moving.has(g))return
   const local=g.matrixAutoUpdate?new T.Matrix4().compose(g.position,g.quaternion,g.scale):g.matrix
   const f=new T.Matrix4().multiplyMatrices(parent,local)
   if(g.isMesh)read(g,f)
   for(const child of g.children)visit(child,f)
  }
  const identity=new T.Matrix4()
  for(const g of root.children)visit(g,identity)
  return {footprints,roads,trees:[...trees.values()],islands}
 }
 function marks(views){
  return Object.fromEntries(Object.entries(views).filter(([,a])=>Array.isArray(a?.[0])&&Array.isArray(a[1]))
   .map(([k,[eye,target]])=>[k,[eye.slice(0,3).map(round),target.slice(0,3).map(round)]]))
 }
 window.getAtlas=()=>{
  const moving=new Set(actors.map(a=>a.g))
  const materials=new Map(Object.entries(mats).map(([k,m])=>[m,k]))
  const plans=Array.from({length:16},(_,i)=>{
   const c=countries[i]
   if(!c?.height||!c.views?.street)throw Error('Full scene needed for atlas. Missing '+names[i])
   return {name:names[i],views:marks(c.views),...landscape(i,c),...layers(faces[i],moving,materials,i)}
  })
  const rail=[]
  for(let s=0;s<circuit;s+=4)rail.push(track(s).slice(1,3).map(round))
  return {schema:1,plans,rail,sections:Array.from({length:8},(_,i)=>marks(junctions[i].views))}
 }
})();
