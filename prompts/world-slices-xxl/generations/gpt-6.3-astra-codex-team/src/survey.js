;(()=>{
// Offline QA only. One record per scene node. No expansion of InstancedMesh into Object3Ds.
// All distances use blade-local metres (world metres for the core). Mesh-local AABBs are
// for rejection only. Final distances use transformed triangles even under affine shear.
const sine=sin(A),cosine=cos(A),closed=72,extended=3400,EPS=1e-7
const round=n=>Math.round(n*1e6)/1e6,xyz=p=>[round(p.x),round(p.y),round(p.z)]
const M=()=>new T.Matrix4, B=()=>new T.Box3, modes=['wide','vertical']
function project(out,box,m){
 const l=box.min,h=box.max,e=m.elements
 const x=(l.x+h.x)*.5,y=(l.y+h.y)*.5,z=(l.z+h.z)*.5,a=h.x-x,b=h.y-y,c=h.z-z
 const X=e[0]*x+e[4]*y+e[8]*z+e[12],Y=e[1]*x+e[5]*y+e[9]*z+e[13],Z=e[2]*x+e[6]*y+e[10]*z+e[14]
 const u=abs(e[0])*a+abs(e[4])*b+abs(e[8])*c,v=abs(e[1])*a+abs(e[5])*b+abs(e[9])*c,w=abs(e[2])*a+abs(e[6])*b+abs(e[10])*c
 out.min.set(X-u,Y-v,Z-w);out.max.set(X+u,Y+v,Z+w)
 return out
}
function intersects(a,b){
 return a.min.x<=b.max.x&&a.max.x>=b.min.x&&a.min.y<=b.max.y&&a.max.y>=b.min.y&&a.min.z<=b.max.z&&a.max.z>=b.min.z
}
// Packed binary bounds, leaves of 16 consecutive primitives. Gridded landscapes and
// strips already have useful order. Spatially sort scattered instances by Morton code
// once on first approach. Moving buffers can be refit in their native order in O(n).
const LEAF=16
function spread(v){
 v=(v|v<<16)&0x030000ff;v=(v|v<<8)&0x0300f00f
 v=(v|v<<4)&0x030c30c3;return (v|v<<2)&0x09249249
}
function indexTree(d,batch){
 let tree=batch?d.batchTree:d.triTree
 const n=batch?d.count:d.n
 if(!tree||tree.size<n){
  let base=1
  while(base*LEAF<n)base*=2
  tree={base,size:base*LEAF,bb:new Float64Array(base*12),order:null,valid:false}
  if(batch)d.batchTree=tree
  else d.triTree=tree
  d.stats.indexBytes+=tree.bb.byteLength
 }
 if(tree.valid)return tree
 const {base,bb}=tree,box=d.work,pt=d.pt
 if(batch&&n>512&&!d.stream&&!d.custom){
  const a=d.m.instanceMatrix.array,l=d.bounds.min,h=d.bounds.max
  const sx=1023/max(1e-8,h.x-l.x),sy=1023/max(1e-8,h.y-l.y),sz=1023/max(1e-8,h.z-l.z)
  const ids=new Float64Array(n)
  for(let j=0,o=12;j<n;j++,o+=16){
  const k=spread(cl((a[o]-l.x)*sx/1023)*1023)|spread(cl((a[o+1]-l.y)*sy/1023)*1023)<<1|spread(cl((a[o+2]-l.z)*sz/1023)*1023)<<2
   ids[j]=k*n+j
  }
  ids.sort()
  tree.order=new Uint32Array(n);d.stats.indexBytes+=4*n
  for(let j=0;j<n;j++)tree.order[j]=ids[j]%n
 }else tree.order=null
 for(let i=0;i<base;i++){
  box.makeEmpty()
  const end=min(n,(i+1)*LEAF)
  if(batch){
   for(let j=i*LEAF;j<end;j++)box.union(instanceBounds(d,tree.order?tree.order[j]:j))
  }else{
   for(let k=d.start+i*LEAF*d.stride;k<d.start+end*d.stride;k++)
    box.expandByPoint(pt.fromBufferAttribute(d.pos,d.idx?d.idx[k]:k))
  }
  let j=(base+i)*6
  box.min.toArray(bb,j);box.max.toArray(bb,j+3)
 }
 for(let i=base-1;i>0;i--){
  let o=i*6,l=o*2,r=l+6
  for(let k=0;k<3;k++){bb[o+k]=min(bb[l+k],bb[r+k]);bb[o+3+k]=max(bb[l+3+k],bb[r+3+k])}
 }
 tree.valid=true
 return tree
}
function query(tree,box,n,visit){
 // Stackless preorder traversal. A rejected subtree is skipped in one step.
 const {bb,base,order}=tree,l=box.min,h=box.max
 let i=1
 do{
  const j=i*6
  if(bb[j]<=h.x&&bb[j+3]>=l.x&&bb[j+1]<=h.y&&bb[j+4]>=l.y&&bb[j+2]<=h.z&&bb[j+5]>=l.z){
   if(i<base){i*=2;continue}
   const start=(i-base)*LEAF,end=min(n,start+LEAF)
   for(let k=start;k<end;k++)visit(order?order[k]:k)
  }
  while(i&1)i>>=1
  i++
 }while(i>1)
}
function instanceBounds(d,j){
 if(d.custom)return d.custom.box(j,d.one)
 d.m.getMatrixAt(j,d.inst)
 const box=project(d.one,d.shape,d.inst)
 return d.offsetPad?box.expandByScalar(d.offsetPad):box
}
function refresh(d){
 const {m,pt,bounds,shape}=d,g=m.geometry,p=g.attributes.position,k=g.index
 const n=m.isInstancedMesh?m.count:d.custom?g.instanceCount:1
 const first=g.drawRange.start,limit=min(k?k.count:p.count,first+g.drawRange.count)
 const posChange=d.pos!==p||d.pv!==p.version||d.ix!==k||d.iv!==k?.version||d.start!==first||d.limit!==limit
 if(!posChange&&n===d.count&&d.buffer===m.instanceMatrix&&d.version===m.instanceMatrix?.version)return false
 if(n>d.peak){d.stats.items+=n-d.peak;d.frame.items+=n-d.peak;d.peak=n}
 if(d.count>=0){
  if(!d.stream)d.stats.streamed++
  d.stream=true
 }
 if(posChange){
  d.pos=p;d.pv=p.version;d.idx=k?.array;d.ix=k;d.iv=k?.version
  d.start=first;d.n=max(0,floor((limit-first)/d.stride));d.limit=limit
  shape.makeEmpty()
  // Unreferenced vertices can expand this broad phase, never the final envelope.
  for(let j=0;j<p.count;j++)shape.expandByPoint(pt.fromBufferAttribute(p,j))
  if(d.batch&&d.pad&&!d.custom)shape.expandByScalar(d.pad)
  if(d.triTree)d.triTree.valid=false
 }
 d.count=n;d.buffer=m.instanceMatrix;d.version=m.instanceMatrix?.version
 if(d.batchTree)d.batchTree.valid=false
 if(d.batch){
  if(!Number.isSafeInteger(n)||n<0||m.isInstancedMesh&&n>m.instanceMatrix.count)throw Error('Invalid instance count on '+d.label+' ('+n+')')
  bounds.makeEmpty()
  for(let j=0;j<n;j++)bounds.union(instanceBounds(d,j))
 }else bounds.copy(shape)
 if(d.pad)bounds.expandByScalar(d.pad)
 if(n&&d.n&&!Number.isFinite(bounds.min.x+bounds.max.x+bounds.min.y+bounds.max.y+bounds.min.z+bounds.max.z))
  throw Error('Non-finite geometry on '+d.label)
 return true
}
function couldLower(s,b){
 const l=b.min,h=b.max,x=max(abs(l.x),abs(h.x)),y=max(abs(l.y),abs(h.y))
 const z=l.z*sine,w=max(s.roll,-extended*sine)
 return z+l.x*cosine<max(s.left,-closed*sine)||z-h.x*cosine<max(s.right,-closed*sine)||
  z<w||cosine*cosine*(x*x+y*y)>(z-w)*(z-w)
}
// The minimum of z sin(A) - cos(A) hypot(x,y) over a triangle is attained at
// a vertex (concavity). The two closed-side supports are linear. Refine boxes
// that can set a minimum against actual referenced vertices, including instances.
function envelope(d,time){
 const s=d.frame
 if(s.i===8||!couldLower(s,d.aabb))return
 const {pt,idx,pos,mat}=d
 const end=d.start+d.n*d.stride
 let left=s.left,right=s.right,roll=s.roll
 for(let j=0;j<d.count;j++){
  let transform=mat
  if(d.batch){
   const b=project(d.work,instanceBounds(d,j),mat)
   if(!couldLower(s,b))continue
   if(d.custom){
    // Enclosures also include shader motion at arbitrary phases.
    for(let k=0;k<8;k++){
     pt.set((k&1?b.max:b.min).x,(k&2?b.max:b.min).y,(k&4?b.max:b.min).z)
     sample(j,-1,true)
    }
    continue
   }
   transform=d.combo.multiplyMatrices(mat,d.inst)
  }
  let pad=0
  if(d.pad){
   const e=transform.elements
   pad=d.pad*sqrt(e[0]**2+e[1]**2+e[2]**2+e[4]**2+e[5]**2+e[6]**2+e[8]**2+e[9]**2+e[10]**2)
  }
  if(d.offsetPad){
   const e=mat.elements
   pad+=d.offsetPad*sqrt(e[0]**2+e[1]**2+e[2]**2)
  }
  for(let k=d.start;k<end;k++){
   const vertex=idx?idx[k]:k
   pt.fromBufferAttribute(pos,vertex).applyMatrix4(transform)
   sample(j,vertex,!!pad,pad)
  }
 }
 function sample(j,vertex,conservative,pad=0){
  const x=pt.x*cosine,z=pt.z*sine-pad
  const a=z+x,b=z-x,r=z-cosine*sqrt(pt.x*pt.x+pt.y*pt.y)
  if(a>=left&&b>=right&&r>=roll&&min(a,b)>=-closed*sine&&r>=-extended*sine)return
  if(a<left){left=s.left=a;witness('left',a,closed,j,vertex,conservative)}
  if(b<right){right=s.right=b;witness('right',b,closed,j,vertex,conservative)}
  if(r<roll){roll=s.roll=r;witness('roll',r,extended,j,vertex,conservative)}
  if(min(a,b)<-closed*sine||r< -extended*sine){
   const side=r+extended*sine<min(a,b)+closed*sine?'roll':a<b?'left':'right'
   const delta=min(r+extended*sine,min(a,b)+closed*sine)
   const prior=s.issues.get(d.m.id)
   if(!prior||delta<prior.margin)s.issues.set(d.m.id,detail(side,delta,j,vertex,conservative))
  }
 }
 function detail(side,margin,j,vertex,conservative){
  return {side,margin,mesh:d.label,instance:d.batch?j:null,vertex,bladeXYZ:xyz(pt),worldTime:round(time),conservative}
 }
 function witness(side,value,travel,j,vertex,conservative){
  s.limits[side]=detail(side,value+travel*sine,j,vertex,conservative)
 }
}

function makeProbe(stats){
 const a=V(),b=V(),c=V(),closest=V(),tri=new T.Triangle(a,b,c),ray=new T.Ray(),cross=V(),oldPoint=V()
 const line=new T.Line3(a,b)
 const frameToLocal=M(),inverse=M(),combined=M(),localEye=V(),localPrev=V(),q=B(),q2=B()
 let d,eye,span,matrix,instance,range,testSegment,time,hit,drop,frameID
 // Candidate BVHs live in mesh/instance space. Invert a metre radius using the
 // norm of each row, so a nonuniform scale cannot shrink the search region.
 function searchBox(out,inv,p,prev,pad){
  const e=inv.elements
  const local=localEye.copy(p).applyMatrix4(inv),other=localPrev.copy(prev).applyMatrix4(inv)
  out.min.copy(local).min(other);out.max.copy(local).max(other)
  for(let i=0;i<3;i++){
   let s=range*sqrt(e[i]**2+e[i+4]**2+e[i+8]**2)+pad
   out.min.setComponent(i,out.min.getComponent(i)-s)
   out.max.setComponent(i,out.max.getComponent(i)+s)
  }
 }
 function vertex(p,k){
  let id=d.idx?d.idx[k]:k
  p.fromBufferAttribute(d.pos,id)
  if(d.displace)d.displace(p,id,time,instance)
  if(d.postInstance){
   p.applyMatrix4(d.inst)
   d.postInstance(p,id,time)
   return p.applyMatrix4(d.mat)
  }
  return p.applyMatrix4(matrix)
 }
 function record(distance,kind,j,point,at=1){
  // One nearest point and one earliest intersection per draw call, per frame.
  const row=kind==='crossing'?drop:kind==='clip'?clipped:hit
  if(kind==='crossing'?at>=row.at:distance>=row.distance)return
  row.distance=distance;row.at=at;row.instance=instance;row.primitive=j
  row.kind=kind;row.point.copy(point)
 }
 function primitive(j){
  let k=d.start+j*d.stride
  vertex(a,k)
  if(d.m.isLine){
   if(k+1>=d.limit&&!d.m.isLineLoop)return
   vertex(b,k+1===d.limit?d.start:k+1)
   line.closestPointToPoint(eye,true,closest)
   record(closest.distanceTo(eye),'line',j,closest)
   if(testSegment&&ray.distanceSqToSegment(a,b,cross,closest)<1e-12&&cross.distanceTo(ray.origin)<=span)
    record(0,'crossing',j,cross,cross.distanceTo(ray.origin)/span)
   return
  }
  if(d.stride===1){
   const len=max(0,a.distanceTo(eye)-d.pointRadius)
   if(len<range)record(len,'particle',j,a)
   return
  }
  vertex(b,k+1);vertex(c,k+2)
  const r=max(lensRadius,min(range,hit.distance))
  if(max(a.x,b.x,c.x)>=eye.x-r&&min(a.x,b.x,c.x)<=eye.x+r&&
     max(a.y,b.y,c.y)>=eye.y-r&&min(a.y,b.y,c.y)<=eye.y+r&&
     max(a.z,b.z,c.z)>=eye.z-r&&min(a.z,b.z,c.z)<=eye.z+r){
   tri.closestPointToPoint(eye,closest)
   const sq=closest.distanceToSquared(eye)
   if(sq<r*r)record(sqrt(sq),'surface',j,closest)
   if(sq<=lensRadius*lensRadius&&sq<clipped.distance**2){
    const view=d.frame.view
    viewTri.a.copy(a).applyMatrix4(view);viewTri.b.copy(b).applyMatrix4(view);viewTri.c.copy(c).applyMatrix4(view)
    if(clipBox.intersectsTriangle(viewTri))record(sqrt(sq),'clip',j,closest)
   }
  }
  if(testSegment&&ray.intersectTriangle(a,b,c,false,cross)){
   const t=cross.distanceTo(ray.origin)/span
   if(t<=1+1e-10)record(0,'crossing',j,cross,min(t,1))
  }
  stats.trianglesTested++
 }
 function testShape(){
  const isBox=d.m.geometry===geos.b
  if(isBox||d.n>48&&!d.custom&&!d.m.isLine&&!d.postInstance){
   inverse.copy(matrix).invert()
   if(inverse.elements[15]!==0){
    searchBox(q2,inverse,eye,oldPoint,d.pad)
    if(!intersects(q2,d.shape))return
    if(isBox&&d.shape.containsPoint(localEye))record(0,'inside',-1,eye)
    if(d.n>48){query(indexTree(d,false),q2,d.n,primitive);return}
   }
  }
  for(let k=0;k<d.n;k++)primitive(k)
 }
 function batchItem(j){
  if(!intersects(q,instanceBounds(d,j)))return
  instance=j
  if(d.custom){
   d.custom.pose(j,time,d.inst)
   if(d.custom.pad!==undefined){
    // Reject a moving instance against its current pose after the coarser motion range.
    project(d.work,d.shape,d.inst).expandByScalar(d.custom.pad)
    if(!intersects(q,d.work))return
   }
  }
  matrix=combined.multiplyMatrices(d.mat,d.inst)
  testShape()
 }
 const nearest={point:V()},first={point:V()},clipped={point:V()},viewTri=new T.Triangle()
 let clipBox,lensRadius
 return function probe(body,frame,cut,radius,emit){
  d=body;eye=d.frame.eye;frameID=frame.f;time=frame.time
  const fixed=!cut&&!d.changed&&!d.displace&&!d.postInstance&&!d.custom&&d.wasVisible
  oldPoint.copy(eye)
  if(fixed){
   oldPoint.copy(d.frame.prev)
   if(d.dirty){
    inverse.copy(d.prev).invert()
    if(inverse.elements[15]!==0)oldPoint.applyMatrix4(inverse).applyMatrix4(d.mat)
    else oldPoint.copy(eye)
   }
  }
  ray.origin.copy(oldPoint);span=ray.direction.subVectors(eye,oldPoint).length()
  testSegment=span>1e-10
  if(testSegment)ray.direction.multiplyScalar(1/span)
  range=radius+EPS+d.pointRadius
  hit=nearest;hit.distance=radius+EPS;drop=first;drop.at=2
  clipBox=frame.lens;lensRadius=frame.lensRadius;clipped.distance=Infinity
  matrix=d.mat;instance=null
  if(d.batch){
   frameToLocal.copy(d.mat).invert()
   if(frameToLocal.elements[15]===0){q.min.setScalar(-Infinity);q.max.setScalar(Infinity)}
   else searchBox(q,frameToLocal,eye,oldPoint,d.pad)
   if(d.count>64&&!d.stream)query(indexTree(d,true),q,d.count,batchItem)
   else for(let j=0;j<d.count;j++)batchItem(j)
  }else testShape()
  if(hit.distance<=radius)emit(d,hit,frameID)
  if(drop.at<=1)emit(d,drop,frameID)
  if(clipped.distance<Infinity)emit(d,clipped,frameID)
 }
}
function collect(mode,threshold,radius){
 const hits=[],seconds={},closest={},recent=new Map,counts={solid:0,water:0,effect:0}
 let frame,frames=0,segments=0
 const lens=B()
 function emit(d,hit,f){
  const key=d.type,second=floor(f/60),near=hit.distance<threshold||hit.kind==='clip',prev=closest[key]
  const column=seconds[second],minRow=column[key]
  if(!near&&minRow&&minRow.distance<=hit.distance)return
  const t=(f+hit.at-1)/60,eye=d.frame.eye
  const row={frame:f,t:round(t),worldTime:round(mode==='vertical'?vtime(t):t),distance:round(hit.distance),
    kind:hit.kind,category:key,blade:d.frame.i===8?null:d.frame.i,mesh:d.label,
    instance:hit.instance,primitive:hit.primitive,point:xyz(hit.point),eye:xyz(eye)}
  if(d.face>=0)row.faceXYZ=[round(eye.x*(d.face<8?1:-1)),round(eye.y*(d.face<8?1:-1)-450),round(eye.z)]
  if(d.motion||d.stream||d.custom||d.displace)row.moving=true
  if(!minRow||minRow.distance>row.distance)column[key]=row
  if(!prev||prev.distance>row.distance)closest[key]=row
  if(!near)return
  const id=d.m.id,old=recent.get(id)
  if(!old||old.lastFrame<f-1||frame.cut&&old.lastFrame!==f){
   const issue={firstFrame:f,lastFrame:f,crossings:0,clippedFrames:0,worst:row}
   recent.set(id,issue);hits.push(issue);counts[key]++
  }
  const issue=recent.get(id)
  issue.lastFrame=f
  if(hit.kind==='crossing')issue.crossings++
  if(hit.kind==='clip'){issue.clippedFrames++;issue.firstClip??=row}
  if(row.distance<issue.worst.distance||row.distance===issue.worst.distance&&row.kind==='crossing'&&issue.worst.kind!=='crossing')issue.worst=row
 }
 return {
  begin(f,time,cut){
   frames++;if(!cut)segments++
   seconds[floor(f/60)]??={}
   const e=cam.projectionMatrix.elements,w=cam.near/e[0],h=cam.near/e[5]
   lens.min.set(-w,-h,-cam.near-EPS);lens.max.set(w,h,-cam.near+EPS)
   return frame={f,time,cut,threshold,column:seconds[floor(f/60)],lens,lensRadius:Math.hypot(w,h,cam.near)}
  },emit,
  finish(){
   return {frames,segments,radius,threshold,minimum:closest.solid||null,closest,counts,hits,seconds}
  }
 }
}
function frameState(i){
 return {i,items:0,eye:V(),prev:V(),path:B(),corridor:B(),inv:M(),view:M(),left:Infinity,right:Infinity,roll:Infinity,issues:new Map,limits:{},
  shifts:new Float64Array(9).fill(Infinity),times:new Float64Array(9)}
}
function phaseIndex(b){return b.rotation.z===0?0:b.rotation.z===PI?2:1}
function travelSamples(frames,time){
 for(let i=0;i<8;i++){
  const a=blades[i],b=blades[(i+1)%8],s=frames[i],index=3*phaseIndex(a)+phaseIndex(b)
  const z=a.position.z+b.position.z
  if(z<s.shifts[index]){s.shifts[index]=z;s.times[index]=time}
 }
}
function sweep(frames,steps){
 // Bearings decrease by 45°: i's -X face is next to (i+1)'s +X face.
 // The projected separation of two support planes is a lower bound on the
 // physical separation. Endpoint and full-roll bounds cover continuous phase,
 // including asynchronous opening, ripple and reversal. Sample the actual turn()
 // in both directions too, retaining its correlated breathing and travel.
 const supports=frames.slice(0,8)
 const bounds=supports.map(s=>({
  i:s.i,items:s.items,margin:round(min(s.left,s.right)+closed*sine),rolling:round(s.roll+extended*sine),
  left:round(s.left+closed*sine),right:round(s.right+closed*sine),
  minimumRollTravel:round(-s.roll/sine),limits:s.limits,issues:[...s.issues.values()].sort((a,b)=>a.margin-b.margin)
 }))
 const pairs=supports.map((s,i)=>{
  const next=(i+1)%8,t=frames[next],a=s.left+t.right+2*closed*sine,b=s.right+t.left+2*closed*sine
  const rolling=s.roll+t.roll+2*extended*sine
  const film={gap:Infinity,worldTime:null}
  for(let k=0;k<9;k++){
   const gap=s.shifts[k]*sine+[s.left,s.roll,s.right][floor(k/3)]+[t.right,t.roll,t.left][k%3]
   if(gap<film.gap){film.gap=gap;film.worldTime=round(s.times[k])}
  }
  film.gap=round(film.gap)
  return {pair:[i,next],closedA:round(a),closedB:round(b),sliding:round(min(a,b)),rolling:round(rolling),
   worst:round(min(a,b,rolling,film.gap)),film,forward:null,backward:null}
 })
 const turnCheck={stepsPerDirection:steps+1,travelMin:Infinity,rollTravelMin:Infinity,maxReversalError:0,violations:[]}
 const signs=[],forward=new Float64Array((steps+1)*16)
 for(const direction of ['forward','backward']){
  for(let k=0;k<=steps;k++){
   const tick=direction==='forward'?k:steps-k,u=tick/steps,t=72+52*u
   turn(t,u)
   for(let i=0;i<8;i++){
    const b=blades[i],r=b.rotation.z,z=b.position.z,s=frames[i],j=16*tick+2*i
    const rolling=r>0&&r<PI
    if(direction==='forward'){forward[j]=z;forward[j+1]=r}
    else turnCheck.maxReversalError=max(turnCheck.maxReversalError,abs(forward[j]-z),abs(forward[j+1]-r))
    turnCheck.travelMin=min(turnCheck.travelMin,z)
    if(rolling)turnCheck.rollTravelMin=min(turnCheck.rollTravelMin,z)
    if(!Number.isFinite(r+z)||r<0||r>PI||z+EPS<(rolling?extended:closed)||abs(b.position.x)>EPS||abs(b.position.y)>EPS){
     if(turnCheck.violations.length<16)turnCheck.violations.push({i,direction,u,z,r})
    }
    signs[2*i]=z*sine+(rolling?s.roll:r===0?s.left:s.right)
    signs[2*i+1]=z*sine+(rolling?s.roll:r===0?s.right:s.left)
   }
   for(let i=0;i<8;i++){
    const gap=signs[2*i]+signs[(2*i+3)%16],pair=pairs[i]
    if(!pair[direction]||gap<pair[direction].gap)pair[direction]={gap,u:round(u)}
   }
  }
 }
 for(const pair of pairs){
  for(const key of ['forward','backward'])pair[key].gap=round(pair[key].gap)
  pair.worst=min(pair.worst,pair.forward.gap,pair.backward.gap)
 }
 return {bounds,pairs,turnCheck}
}

// Known procedural vertex paths, in the object's own coordinate system. The
// broad phase and turn always include their maximum excursions. Other custom
// vertex programs are identified in coverage so a new shader merits review.
function smooth(a,b,t){const u=cl((t-a)/(b-a));return u*u*(3-2*u)}
function shaderGeometry(d,source){
 const g=d.m.geometry,attr=g.attributes
 const center=V()
 function enclose(b,x,y,z,u,v=u,w=u){
  b.min.set(x-u,y-v,z-w);b.max.set(x+u,y+v,z+w);return b
 }
 if(source.includes('grit(position*.144')&&attr.normal){
  const tex=d.m.material.uniforms.seedTex.value.image.data
  const tap=(x,y)=>tex[4*((x&511)+(y&511)*512)+1]/255
  function texture(x,y){
   const i=floor(x),j=floor(y)
   return mix(mix(tap(i,j),tap(i+1,j),x-i),mix(tap(i,j+1),tap(i+1,j+1),x-i),y-j)
  }
  function field(x,y,z){
   const h=floor(z),u=x+67*h,v=y+157*h
   return mix(texture(u,v),texture(u+67,v+157),smooth(0,1,z-h))
  }
  d.pad=2.21
  d.displace=(p,j,t)=>{
   const x=p.x*.144+.17*t,y=p.y*.144+.21*t,z=p.z*.144-.1*t
   const h=.5*field(x,y,z)+.28*field(z*2.12,x*2.12,y*2.12)+.15*field(y*4.45,z*4.45,x*4.45)+.07*field(x*8.96,y*8.96,z*8.96)
   p.addScaledVector(center.fromBufferAttribute(attr.normal,j),4.4*(h-.5))
  }
  return 'photosphere'
 }
 if(attr.thread&&source.includes('normalize(position)*sin(thread.x')){
  d.pad=4.21
  d.displace=(p,j,t)=>{
   const u=attr.thread.getX(j),a=attr.thread.getY(j),pulse=.72+.28*sin(t*.62+a*.27)
   p.addScaledVector(center.copy(p).normalize(),sin(u*3.14159)*((pulse-.7)*9+1.5*sin(u*22-t*1.51+a)))
  }
  return 'prominences'
 }
 if(source.includes('v.x+=.024*sin(position.x*.81')&&attr.color){
  d.pad=.04
  d.displace=(p,j,t)=>{p.x+=.024*sin(p.x*.81+p.z*1.1+t*2.15)*attr.color.getX(j)}
  return 'grass sway'
 }
 if(attr.crest&&attr.uv&&source.includes('breakwater')){
  d.type='water'
  for(let j=0;j<attr.crest.count;j++)d.pad=max(d.pad,abs(attr.crest.getZ(j))*.51)
  d.displace=(p,j,t)=>{
   const x=attr.crest.getX(j),z=attr.crest.getZ(j),u=attr.uv.getX(j),v=attr.uv.getY(j)
   const speed=t*(1.88+x*.53),k=sin(v*52-speed+x*3.05)
   const wave=sin(v*124-speed*1.63+u*11.4),peak=max(0,1-pow(abs(u*2-1),.64))
   p.x+=(.08*wave+.26*k)*z*(.31+v)
   p.y+=z*(.026+.157*peak*(1-v)*(.74+.4*k)+.03*wave)
  }
  return 'lagoon wake'
 }
 if(attr.herd7&&attr.spray7){
  d.pad=34
  d.displace=(p,j,time)=>{
   const o=attr.herd7,foot=p.x,x=o.getX(j),z=o.getY(j),s=o.getZ(j),ph=o.getW(j)
   const speed=2.12+floor((9.6-z)/1.52)*.086,t=time*speed,cycle=1.94*s
   const angle=t/cycle*6.2831853+ph+(foot>2.5?2.47:0)+mod(foot,2)*3.14159
   const u=mod((angle+.56)/6.2831853-.062*p.z,1)*cycle/speed,h=1.26+.88*attr.spray7.getX(j)
   const dx=mod(t+x-speed*u,53.1)-26.55,px=dx+s*((foot>2.5?-.633:.464)+.361)
   const pz=z+.19*sin(.54*(time-u)+ph)+s*(mod(foot,2)-.5)*.292
   p.set(px+u*(1.12*cos(p.y*6.28)-.52),2.246+h*u-4.905*u*u,pz+u*sin(p.y*6.28))
  }
  return 'hoof spray'
 }
 if(attr.stream&&d.m.isPoints&&source.includes('stream.z*3.12')){
  d.pad=16.3
  d.displace=(p,j,t)=>{
   const a=attr.stream,u=mod(a.getX(j)+t*(.64+.64*a.getZ(j)),1)
   p.x+=Math.sign(p.x)*(.41+a.getY(j)*(.22+1.26*u));p.y+=u*(1-u)*a.getZ(j)*3.12+.1*a.getW(j)
   p.z-=u*(7+9*a.getY(j))
  }
  return 'wheel spray'
 }
 if(d.m.isPoints&&source.includes('1.73*cos(a+p.z)')){
  d.pad=2.1
  d.displace=(p,j,t)=>{
   const a=t*.45+p.x
   p.x+=sin(a);p.y+=1.73*cos(a+p.z);p.z+=.51*sin(1.1*a)
  }
  return 'shaft soot'
 }
 if(source.includes('float rad=(.044+.094*v)')){
  d.pad=2.2;d.type='effect'
  d.displace=(p,j,t)=>{
   const off=d.m.material.uniforms.off.value,wind=d.m.material.uniforms.breeze.value
   const v=p.y,a=v*8-t*2.2+off,r=(.044+.094*v)*(.86+.24*sin(a*1.11))
   p.set(p.x*r-v*(.11+.41*wind)+.044*cos(a)+.039*sin(off*3),.722*v,p.z*r+.044*sin(a)+.126*wind*v)
  }
  return 'galley steam'
 }
 if(source.includes('w.x+=.07*sin(dot(w.xz')){
  d.offsetPad=.071
  d.postInstance=(p,j,t)=>{p.x+=.07*sin(p.x*.309+p.z*.071+t*1.12)*attr.uv.getY(j)}
  return 'tree sway'
 }
 if(source.includes('v.x+=.048*sin(2.*position.y')){
  d.pad=.049
  d.displace=(p,j,t)=>{p.x+=.048*sin(2*p.y+p.z*.63+t)*sin(t*1.65+p.x*.196)}
  return 'plant sway'
 }
 if(attr.par&&attr.data&&source.includes('attribute vec4 par,data')){
  const p=attr.par,a=attr.data,kind=d.m.material.defines.KIND,velocity=V(),inverse=M(),view=M()
  const mistScale=source.includes('q.y*=.85')?.85:.75,short=source.includes('mix(1.35,4.3,data.z)')
  d.type='effect'
  d.custom={
   // Entire parabolic flight plus the circumradius of the camera-facing sprite.
   box(j,b){
    const w=kind<2?p.getW(j)*7.5:p.getW(j)*1.9
    if(kind===4)return enclose(b,p.getX(j),p.getY(j),p.getZ(j),w+3.2)
    return kind%2?enclose(b,0,0,-6,14+w,28+w,12+w):enclose(b,0,0,0,37+w,9+w,36+w)
   },
   pose(j,t,m){
    const seed=a.getX(j),s=p.getY(j),k=a.getY(j),w=p.getW(j),z=p.getZ(j)
    let u
    if(kind===0||kind===2){
     u=mod(t*(.49+.17*a.getZ(j))+seed,1)
     const r=1.14+(1-(1-u)**2)*22*s,angle=p.getX(j)+.018*sin(3*u+k)
     center.set(r*cos(angle),z*(.42+u*(5.2-2.8*u))+.53*sin(u*3+k),r*sin(angle))
     if(kind===2){center.y*=mistScale;center.x+=u*1.8}
     velocity.set(cos(angle),.11*z,sin(angle))
    }else if(kind===4){
     u=mod(.18*t+seed,1)
     center.set(p.getX(j)+3.1*sin(k+t*.36),s+3*u-.9,z+u*2)
    }else{
     u=mod(t*.424+seed,1)
     center.set(-6*s*(1-u)+p.getX(j)*(9.65-1.4*u)+.66*u*sin(k+u*3),
      s*27.2*(1-u*u),-12+12*u+z*(.37+u)+.38*sin(4*u+k))
     velocity.set(.09*s,-s*2*u,.42)
    }
    view.multiplyMatrices(cam.matrixWorldInverse,d.m.matrixWorld).setPosition(0,0,0)
    inverse.copy(view).invert()
    if(kind<2){
     velocity.applyMatrix4(view)
     const len=Math.hypot(velocity.x+.0001,velocity.y+.0001),x=w*(velocity.x+.0001)/len,y=w*(velocity.y+.0001)/len
     const stretch=short?mix(1.35,4.3,a.getZ(j)):mix(1.9,6.5,a.getZ(j))
     m.set(y,stretch*x,0,0, -x,stretch*y,0,0, 0,0,1,0, 0,0,0,1)
    }else m.makeScale(w*(.83+.49*u),w*(.83+.49*u),1)
    m.premultiply(inverse).setPosition(center)
   }
  }
  return 'confluence spray'
 }
 if(attr.geology&&source.includes('q.x+=(breath')){
  d.pad=.85;d.type='water'
  d.displace=(p,j,t)=>{
   const x=attr.geology.getX(j),v=attr.geology.getY(j),z=attr.geology.getZ(j),b=2.36*v-t
   const band=sin(21*x+sin(4*b))*cos(b*6+.75*sin(z))
   p.x+=(.29*sin(1.9*t-3*v)+.16*band+.19*cos(b*3+z))*v
   p.z+=v*(.17*sin(x*37+b*5)+.18*band+.12*sin(13*b+x*5))
  }
  return 'confluence falls'
 }
 if(attr.geology&&source.includes('q.y+=sin(r*1.41')){
  d.pad=.59;d.type='water'
  d.displace=(p,j,t)=>{
   const r=Math.hypot(p.x,p.z)
   p.y+=sin(r*1.41-21*t+p.x*.13)*.092+sin(r*.74-t*11+p.z*.11)*.097+
    attr.geology.getY(j)*sin(attr.geology.getX(j)*57+t*2)*.38
  }
  return 'impact sheet'
 }
 if(d.m.isPoints&&source.includes('vec3(165.,40.,79.)')){
  d.pad=142
  d.displace=(p,j,time)=>{
   const t=time-174,x=p.x,z=p.z
   p.set(mod(x+.071*t,1)*165-126,mod(p.y-.057*t,1)*40-.18,mod(z+.046*t,1)*79-50)
   p.x+=sin(p.z*.91+time)*.43;p.z+=p.y*.28+2.6*sin(2*z+x*8+time*.93)
  }
  return 'snow shower'
 }
 if(attr.phase7){
  d.pad=2.85
  d.displace=(p,j,t)=>{
   const o=attr.phase7,h=o.getZ(j),u=mod(t*(.76+.61*h)+o.getY(j),1)
   if(o.getX(j)<.5){p.x+=1.9*sin(u*6.283);p.y+=.18*cos(u*6.283)}
   else if(o.getX(j)<1.5){p.y-=2.72*u*u;p.x+=.48*h*u}
   else{p.y+=sin(u*3.14159)*(.076+h*.29);p.x+=u*.61}
  }
  return 'migration drops'
 }
 if(d.m.isPoints&&source.includes('gl_PointSize')&&!/\btm\b|\btime\b/.test(source))return 'CPU particle centres'
 if(d.m.isInstancedMesh&&source.includes('w.x+=.054*sin')){
  d.offsetPad=.055
  d.postInstance=(p,j,t)=>{p.x+=.054*sin(p.x*.379+p.z*.67+t*2.1)*attr.uv.getY(j)}
  return 'wind displacement'
 }
 if(d.m.isInstancedMesh&&source.includes('instanceMatrix[3].x*1.21')){
  d.pad=.068
  d.displace=(p,j,t,k)=>{
   const a=d.m.instanceMatrix.array,i=16*k
   p.z+=sin(t*11+p.x*8+a[i+12]*1.21+a[i+14])*.067*cl((.08-p.x)/.33)**2
  }
  return 'reef fish'
 }
 if(attr.site&&attr.pulse&&source.includes('ANIMAL')){
  const mode=d.m.material.defines.ANIMAL,o=attr.site,a=attr.pulse
  let beat=0
  d.displace=p=>{
   if(mode===0)p.z+=sin(beat+p.x*6)*.086*(1-smooth(-.52,.08,p.x))
   else if(mode===1){
    p.y+=sin(beat-3*abs(p.z)+p.x*1.74)*p.z*p.z*.91+.042*sin(beat*1.92+p.x*13)*(1-smooth(-.66,-.21,p.x))
    p.z*=1-.083*abs(cos(beat))
   }else{
    const s=1+.125*sin(beat+p.y*3)
    p.y*=1-.19*sin(beat)
    const shift=.128*(1-smooth(-1,.12,p.y))
    p.x=p.x*s+sin(4*p.y+beat*.65)*shift;p.z=p.z*s+cos(6*p.y+beat*.49)*shift
   }
  }
  d.custom={
   pad:mode===0?.04:mode===1?1.6:.22,
   box(j,b){
    const x=o.getX(j),z=o.getZ(j),travel=mode===0?89:mode===1?205:29
    return enclose(b,sin(x)*z,o.getY(j),cos(x)*z,travel,9,travel)
   },
   pose(j,t,m){
    const p=a.getX(j)*6.283,s=o.getW(j)
    let x=o.getX(j),y=o.getY(j),z=o.getZ(j),spin,pitch
    t-=101
    if(mode===0){
     const angle=sin(x*41+t*.71+z*.057)
     beat=t*(11+a.getZ(j)*7)+p
     x+=t*.0023+.0016*sin(t*.67+p);y+=.93*sin(x*62+t*.79)+.35*sin(t*.55+p);z+=1.73*angle+.47*cos(t*.74+p)
     spin=.19*sin(t*2.7+p)+.23*angle;pitch=.18*cos(t*.92+p*.26)+.23*cos(x*61+t*.81)
    }else if(mode===1){
     beat=t*(1.1+a.getW(j)*.64)+p
     x+=t*.0053;y+=1.83*sin(t*.51+p);z+=2.14*cos(t*.41+p)
     spin=.44+.53*sin(t*.44+p);pitch=.23*cos(t*.51+p)
    }else{
     beat=t*(2.43+a.getY(j)*.8)+p
     x+=t*.00067;y+=.5*sin(t*.41+p)-.067*cos(beat);z+=1.42*sin(t*.23+p)
     spin=.39*sin(t*.29+p);pitch=.27*cos(t*.23+p)
    }
    m.makeRotationY(x).multiply(d.workRot.makeRotationZ(pitch)).multiply(d.workRot.makeRotationX(spin))
     .multiply(d.workRot.makeScale(s,s,s)).setPosition(sin(x)*z,y,cos(x)*z)
   }
  }
  return ['silver fish','rays','jellies'][mode]
 }
 if(attr.seed&&d.m.isPoints&&source.includes('texelFetch(trail')){
  const mode=d.m.material.defines.MODE,seeds=attr.seed
  // Position stores emission parameters, not Cartesian positions.
  d.pad=430
  d.displace=(p,j,t)=>{
   const x=seeds.getX(j),y=seeds.getY(j),z=seeds.getZ(j),w=seeds.getW(j)
   let a,b,h
   if(mode===0){
    const f=mod(x+t*(.044+.14*y),1),d=88+f*p.z
    a=p.x+f*(.3+z);b=p.y
    return p.set(sin(a)*d*cos(b),sin(b)*d+f*f*183,cos(a)*d*cos(b))
   }
   if(mode===1){
    const f=mod(x+t/(1.2+3.7*w),1)
    a=p.x+t*.0069+f*.032;b=p.y+.059*f;h=54.21+4*f*(1-f)*p.z
   }else if(mode===2){
    a=p.x+t*.00084;b=p.y+.24*sin(t*.36+a*20)+.1*sin(a*118);h=p.z+1.48*sin(16*a+t*.5)
   }else if(mode===3){
    const f=mod(x+t*(.012+.019*w),1)
    a=p.x+t*.00039+.0008*sin(23*f+y);b=p.y+.016*sin(28*f+z);h=mix(p.z,55,f)
   }else{
    const trail=d.m.material.uniforms.trail.value.image.data
    const age=mod(x+t*.25,1),k=floor(age*127),v=age*127-k,i=4*(k*8+p.x)
    const X=mix(trail[i],trail[i+32],v),Y=mix(trail[i+1],trail[i+33],v),Z=mix(trail[i+2],trail[i+34],v)
    const r=p.y*(.025+age*1.87)*(.47+.41*z+.84*y),phi=p.z*(age*17+w*5-t*1.93)+z*4.26+age*8.22
    const n=Math.hypot(X,Z),along=(r*cos(phi)+.24*age)/n,side=r*(.43*sin(phi*1.88)+.9*(y-.5))/n
    return p.set(X+along*X+Z*side,Y+age*age*1.68+r*(sin(phi)+sin(phi*1.49+w*3)*.33),Z+along*Z-X*side)
   }
   const r=325+h*cos(b)
   p.set(sin(a)*r,h*sin(b),cos(a)*r)
  }
  return 'core particle centres'
 }
 if(attr.animal&&attr.part&&source.includes('stepPhase')){
  const o=attr.animal
  let ph,stride
  d.displace=(p,j,t)=>{
   const part=attr.part.getX(j)
   if(part>.5&&part<4.5){
    const angle=stride+(part>2.5?2.47:0)+mod(part,2)*3.14159,weight=cl(1-p.y/.92),lift=max(0,-sin(angle))
    p.x+=.422*weight*cos(angle)+.09*lift*sin(3.2*weight)
    p.y+=.229*weight*lift
   }else if(part>4.5)p.z+=.22*sin(6.7*t+ph)*max(0,1-p.y)
   p.y+=.057*sin(2*stride)*smooth(.19,.97,p.y)+.05*cos(stride)*smooth(.41,1.18,p.x)
  }
  d.custom={pad:.65,
   box(j,b){return enclose(b,0,3,o.getY(j),29,2,1.3)},
   pose(j,t,m){
    const z=o.getY(j),s=o.getZ(j),v=t*(2.12+floor((9.6-z)/1.52)*.086)
    ph=o.getW(j);stride=6.2831853*v/(1.94*s)+ph
    m.makeScale(s,s,s).setPosition(mod(v+o.getX(j),53.1)-26.55,1.965,z+.19*sin(.54*t+ph))
   }
  }
  return 'section herd'
 }
 if(attr.fish&&source.includes('float shock')){
  const o=attr.fish
  let beat
  d.displace=p=>{p.z+=max(0,.145-p.x)**2*.35*cos(beat+p.x*8)}
  d.custom={pad:.16,
   box(j,b){return enclose(b,0,o.getY(j),o.getZ(j),18,1.3,1.3)},
   pose(j,t,m){
    const x=o.getX(j),y=o.getY(j),z=o.getZ(j),s=o.getW(j),dt=mod(t-74.21+2.8,8)-2.8
    const shock=smooth(0,.29,dt)*(1-smooth(.45,1.03,dt)),ph=x*3.3+z*1.23
    const rx=mod(x+t*(1.21+.043*floor((11.31-z)/1.1)),33.46)-16.73
    beat=t*(15.6+s*2.45)+ph
    const yaw=sin(3.1*t+ph)*.074+shock*.83,tilt=.19*sin(.65*t+x*.5+z)+.29*shock
    m.makeRotationY(-yaw).multiply(d.workRot.makeRotationZ(tilt)).multiply(d.workRot.makeScale(s,s,s))
     .setPosition(rx,y+.12*sin(.71*rx+ph)+.24*shock,z+.14*cos(rx*.5+ph)+.33*shock)
   }
  }
  return 'section salmon'
 }
 if(attr.progress&&source.includes('cos(phase)*1.08')){
  d.type='water';d.pad=1.4
  d.displace=(p,j,t)=>{
   const x=attr.progress.getX(j),z=attr.progress.getY(j),phase=z*21+t*1.73+.53*sin(x*.086+t*.35)+.23*sin(.21*x)
   p.y+=smooth(.08,.28,z)*max(0,sin(phase))**3*(.61+.23*sin(x*.23-t*.36))+.018*sin(x*2.7)
   p.z+=cos(phase)*1.08
  }
  return 'shore swash'
 }
 if(attr.origin&&attr.motion&&source.includes('nearWhale')){
  const o=attr.origin,a=attr.motion
  let wag=0
  d.displace=p=>{p.z+=sin(wag+p.x*24)*max(0,.044-p.x)*.18}
  d.custom={
   box(j,b){return enclose(b,o.getX(j),o.getY(j),o.getZ(j),11,3,2)},
   pose(j,t,m){
    const fin=d.m.material.uniforms.fin.value
    wag=a.getY(j)+t*12
    const phase=o.getY(j)*.23+o.getX(j)*.18+t*.62,r=t*.29+.32*a.getZ(j)
    center.set(o.getX(j)+3.52*sin(r),o.getY(j)+.58*cos(phase)+.33*cos(wag*.18),o.getZ(j)+.26*cos(wag*.06))
    const x=center.x-fin.x,y=center.y-fin.y,z=center.z-fin.z
    const near=1-smooth(.36,1.32,Math.hypot(.158*x,.081*y,.194*z)),flee=Math.sign(x)*near
    center.x+=5.65*flee;center.y+=.91*Math.sign(y)*near;center.z-=.64*near
    const tilt=.21*cos(phase)+.28*sin(wag*.24)+.68*flee,yaw=1.57-1.57*Math.tanh(9*cos(r))+.27*sin(wag*.17)
    m.makeRotationY(-yaw).multiply(d.workRot.makeRotationZ(tilt)).multiply(d.workRot.makeScale(a.getX(j),a.getX(j),a.getX(j))).setPosition(center)
   }
  }
  return 'shoal'
 }
 if(attr.body&&attr.phase&&source.includes('shape*scale')){
  const o=attr.body,a=attr.phase
  const period=Number(source.match(/mod\(f-34\.51\+4\.,([\d.]+)\)/)?.[1]||8)
  let phase=0
  d.type='water'
  d.displace=p=>p.multiplyScalar(1+.021*sin(p.y*5+phase)*sin(p.x*4+phase*.71))
  d.custom={
   box(j,b){return enclose(b,o.getX(j),o.getY(j),o.getZ(j),.55+1.43*o.getW(j))},
   pose(j,t,m){
    phase=t*a.getY(j)+a.getX(j)
    const x=o.getX(j),y=o.getY(j),z=o.getZ(j),s=o.getW(j)
    const tm=mod(t-.002*Math.hypot(x,y,z-39)-34.51+4,period)-4
    const delta=.072*sin(phase)+.19*(exp(-((tm*7.5)**2))-.64*exp(-(((tm-.21)*8)**2)))
    m.makeScale((1.12+delta)*s,(.87-delta)*s,(1.02-.1*delta)*s)
    m.setPosition(x+.39*sin(phase*.39),y+.54*sin(phase*.67),z+.32*cos(phase*.33))
   }
  }
  return 'suspended water'
 }
 if(attr.site&&source.includes('flapping')){
  const o=attr.site
  let flap=0
  d.displace=p=>{p.z=abs(p.x)*sin(flap);p.x*=cos(flap)}
  d.custom={
   box(j,b){return enclose(b,o.getX(j),o.getY(j),o.getZ(j),10,5.3,11.6)},
   pose(j,t,m){
    center.fromBufferAttribute(o,j)
    const a=o.getW(j),b=mod(241.34*a,1),c=mod(745.41*a,1)
    const e=mod(t-145.82+7,16)-7-.28*a-.037*abs(center.x)-.016*center.y
    const go=c<.05?0:smooth(0,1.85,e)*(1-smooth(5,8,e)),f=smooth(-.25,.12,e)*(1-smooth(6.8,8.1,e))
    const q=t*(.55+b)+27*a
    flap=mix(.56+.22*sin(q*3),.34+1.02*sin(q*33),f)
    const size=.047*(.91+.28*c)
    m.makeRotationZ(a*6.28+.56*sin(q)).multiply(d.workRot.makeScale(size,size,size))
    center.x+=go*(sin(q)*5+(a-.48)*9);center.y+=go*(2+3.1*cos(q*.91));center.z+=go*(4.3+5.1*b+2*sin(q*1.3))
    // Same radial clearance field as the monarch shader around the fingertip.
    if(source.includes('vec2 gap=s.xy')){
     const x=center.x,y=center.y-3.25,weight=1.31*smooth(8.4,9.85,center.z)*(1-smooth(0,1.23,Math.hypot(x,y)))/Math.hypot(x+.0001,y+.0001)
     center.x+=weight*(x+.0001);center.y+=weight*(y+.0001)
    }
    m.setPosition(center)
   }
  }
  return 'butterflies'
 }
 if(attr.code&&source.includes('q.z+=.63*u*cos')){
  d.pad=.94;d.type='water'
  d.displace=(p,j,t)=>{
   const u=attr.code.getY(j),a=t*.75+attr.code.getZ(j)*2.3
   p.x+=u*(.43*sin(u*14-a*2)+.25*cos(u*17+a));p.z+=.63*u*cos(3.4*a+u*16)
  }
  return 'fault discharge'
 }
 if(attr.bill&&attr.pk&&source.includes('KIND')){
  const o=attr.bill,a=attr.pk,k=d.m.material.defines.KIND
  d.type='effect'
  d.custom={
   box(j,b){
    if(k===2)return enclose(b,-20,80,100,21,52,14)
    if(k>=4)return o.getY(j)>0?enclose(b,-15,15,92,20,22,26):enclose(b,22,-15,50,21,22,21)
    return enclose(b,o.getX(j),o.getY(j),o.getZ(j),3.8+1.54*o.getW(j))
   },
   pose(j,t,m){
    const phase=t*a.getY(j)+a.getX(j),s=o.getW(j)*(1+.08*cos(phase))
    if(k>=4){
     const u=mod(t*(.34+a.getY(j)*.14)+o.getX(j),1),sign=o.getY(j),angle=o.getZ(j)
     const top=sign>0,r=(top?2:3.8)*a.getY(j)+2.7*u
     center.set((top?-19:28)+r*cos(angle)+(top?9:-12)*u*u,sign*(29.2-u*29),(top?103:55)+r*sin(angle)-u*u*(top?23:10))
    }else if(k===2){
     const y=29+mod(o.getY(j)-29+t*(1.5+a.getY(j)*5),102),r=1+10.5*sqrt(max(0,1-((y-40)/12)**2))
     center.set(-20+3.8*sin(y*.07)+.083*(y-59)+o.getX(j)*r,y,105.15+(.28+.02*o.getZ(j))*r-17*smooth(.77,1,(y-27)/116))
    }else center.set(o.getX(j)+2.8*sin(phase*.43),o.getY(j)+3.7*sin(phase*.26),o.getZ(j)+1.9*cos(phase*.49))
    m.copy(d.m.matrixWorld).invert().multiply(d.workRot.makeRotationFromQuaternion(cam.quaternion))
    m.multiply(d.workRot.makeScale(s,s,s)).setPosition(center)
   }
  }
  return 'steam and drops'
 }
 if(source.includes('swell=.59*sin')&&attr.normal){
  d.pad=1.08;d.type='water'
  d.displace=(p,j,t)=>{
   const a=atan2(p.x,p.z),b=atan2(p.y,Math.hypot(p.x,p.z)-325)
   const h=.59*sin(a*92+sin(b*9+t*.47)*.55-t*1.44+4*b)+.32*sin(a*146-b*13-t*2.11)+.16*sin(211*a+30*b+t*2.52)
   p.addScaledVector(center.fromBufferAttribute(attr.normal,j),h)
  }
  return 'ring waves'
 }
 if(source.includes('shoreWave(')){
  d.pad=1.3;d.type='water'
  d.displace=(p,j,t)=>{
   const x=1840*atan2(p.x+261,4595-p.z),y=1840-Math.hypot(p.x+261,p.z-4595)
   const w=y+.74*sin(x*.18+t*.75)+1.12*sin(.065*x-.77*t)
   const q=.36*w+t*1.35+sin(.31*t+.11*x)*.37,wash=.47+.24*sin(.183*x+.7*t)+.17*sin(.293*x-.43*t)
   p.y=(.29*wash*sin(q)+.88*pow(.5+.5*cos(q),6)*wash*smooth(66,80,w))*(1-smooth(97,163,w))+.087*sin(x*.64+w*.29+t*1.8)+.052*sin(w*.79-.28*x+t*2.7)
  }
  return 'shore waves'
 }
 if(source.includes('P.z+=.127*sin')){
  d.pad=.23;d.type='water'
  d.displace=(p,j,t)=>{p.z+=.127*sin(.7*p.x+.88*p.y+t)+.053*cos(.99*p.y-t*.78)+.04*sin(2.36*p.x+t*1.78)}
  return 'strait waves'
 }
 if(attr.drift&&source.includes('drift.x+tm')){
  d.pad=2.8
  d.displace=(p,j,t)=>{
   const a=attr.drift.getX(j)+t*.4
   p.x+=.61*sin(a+.13*p.y);p.y+=2.6*sin(a*.59);p.z+=.42*cos(a)
  }
  return 'marine snow'
 }
 if(attr.course&&source.includes('wave*1.44')){
  d.pad=5.3;d.type='water'
  d.displace=(p,j,t)=>{
   const x=attr.course.getX(j),u=attr.course.getY(j),k=attr.course.getZ(j)
   const gust=smooth(.69,1,.5+.5*cos((t-31.51)*.897598))
   const wave=sin(12*x-1.4*k+5*u-t*2)*.27+sin(34*x+13*u-3*t)*.106
   p.x+=u*u*(3.2*gust+wave*1.44+.8*sin(k+t*1.42+u*4))
   p.z+=wave*(.41+u)+u*u*(.75*sin(t*1.1+u*2.7+k)-.77*gust)
  }
  return 'falls'
 }
 if(attr.billow&&attr.params){
  d.pad=28;d.type='effect'
  d.displace=(p,j,t)=>{
   const k=attr.params.getY(j),a=attr.params.getX(j),u=mod(a+t*(.279+a*.19),1)
   const gust=smooth(.54,1,.5+.5*cos((t-31.51)*.897598)),s=attr.billow.getZ(j)*(1+.75*u)
   p.x+=mix(8,2,k)*u+gust*mix(3,3.9,k)
   p.y+=mix(7,1,k)*u+.51*gust*mix(3,3.9,k)
   p.z+=mix(2,-.6,k)*u
   d.workRot.copy(d.m.matrixWorld).invert().setPosition(0,0,0)
   p.add(center.set(attr.billow.getX(j)*s,attr.billow.getY(j)*s,0).applyQuaternion(cam.quaternion).applyMatrix4(d.workRot))
  }
  return 'falls mist'
 }
 return null
}

function inventory(frames,stats,coverage){
 const list=[],materialNames=new Map(Object.entries(mats).map(([name,m])=>[m,name]))
 const lodMap=new Map(lods),scratch={pt:V(),work:B(),one:B(),combo:M(),workRot:M(),inst:M()}
 function addNode(m,parent,frame,face,placeName){
  if(m===sky)return
  const blade=blades.indexOf(m),side=faces.indexOf(m),section=sections.indexOf(m),car=railCars.indexOf(m)
  if(blade>=0){frame=frames[blade];placeName='Blade '+blade;parent=null}
  if(side>=0){face=side;placeName=names[side]}
  if(section>=0)placeName='Section '+section
  if(car>=0)placeName='Train '+car
  // Keep the hot loop monomorphic even as animation buffers and spatial trees
  // appear for the first time many minutes into the survey.
  const node={m,parent,frame,face,blade,local:M(),mat:M(),prev:M(),lod:lodMap.get(m),visible:true,dirty:true,mesh:false,
   active:false,wasVisible:false,changed:false,label:'',type:'',stats,shape:null,bounds:null,aabb:null,swept:null,
   pt:scratch.pt,work:scratch.work,one:scratch.one,combo:scratch.combo,workRot:scratch.workRot,inst:scratch.inst,
   count:-1,peak:0,stride:3,pointRadius:0,pad:0,offsetPad:0,batch:false,displace:null,postInstance:null,custom:null,
   motion:false,stream:false,batchTree:null,triTree:null,pos:null,pv:0,idx:null,ix:null,iv:null,
   start:0,limit:0,n:0,buffer:null,version:null}
  list.push(node)
  if(m.isMesh||m.isPoints||m.isLine){
   const g=m.geometry,material=m.material
   if(!g?.attributes.position)throw Error('Missing position buffer on '+m.id)
   const name=materialNames.get(material)||material.name||material.type
   const label=placeName+'/'+(m.name||g.type)+'#'+m.id+'/'+name
   let type=/^(water|pool|ocean|aquarium|iceland-falls)$/.test(name)?'water':
    m.isPoints||/^(mist|foam|iceland-)/.test(name)?'effect':'solid'
   const source=material.vertexShader||''
   if(source.includes('trainLoc')||material.uniforms?.birdMove)type='water'
   if(name==='ShaderMaterial'&&material.transparent&&material.depthWrite===false&&g.type==='PlaneGeometry'&&
    (face<0||material.uniforms?.noiseField||material.uniforms?.strength))type='effect'
   node.mesh=true;node.type=type;node.label=label;node.batch=!!m.isInstancedMesh
   node.shape=B();node.bounds=B();node.aabb=B();node.swept=B()
   node.stride=m.isPoints?1:m.isLineSegments?2:m.isLine?1:3
   node.pointRadius=m.isPoints?(material.size||0)*.5:0
   const mirror=shaderGeometry(node,source)
   if(mirror){
    node.batch||=!!node.custom
    node.label+='/'+mirror
    coverage.mirrored[mirror]=(coverage.mirrored[mirror]||0)+1
   }else if(g.isInstancedBufferGeometry||m.isSkinnedMesh||g.morphAttributes?.position?.length||
       m.isPoints&&material.isShaderMaterial){
    coverage.unsupported.push({label,instances:g.instanceCount,attributes:Object.keys(g.attributes)})
    // Shader instance origins and parameter triples are not positions.
    if(g.isInstancedBufferGeometry||m.isPoints)node.mesh=false
   }else if(source&&source!==mats.base?.vertexShader&&/\btm\b|\btime\b/.test(source.slice(source.indexOf('void main')))){
    coverage.restPose.push(label)
   }
   if(node.mesh)stats.meshes++
  }else if(m.isSprite)coverage.unsupported.push({label:placeName+'/'+m.type+'#'+m.id})
  for(const child of m.children)addNode(child,node,frame,face,placeName)
 }
 addNode(scene,null,frames[8],-1,'World')
 return list
}
function step(nodes,frames,first,frame,radius,probe,emit){
 travelSamples(frames,frame.time)
 for(const s of frames){
  s.prev.copy(s.eye)
  if(s.i<8)s.eye.copy(cam.position).applyMatrix4(s.inv.copy(blades[s.i].matrixWorld).invert())
  else s.eye.copy(cam.position)
  if(frame.cut)s.prev.copy(s.eye)
  s.view.copy(cam.matrixWorldInverse)
  if(s.i<8)s.view.multiply(blades[s.i].matrixWorld)
  s.path.min.copy(s.eye).min(s.prev);s.path.max.copy(s.eye).max(s.prev)
  s.corridor.copy(s.path).expandByScalar(max(radius,frame.lensRadius)+EPS)
 }
 for(let i=0;i<nodes.length;i++){
  const d=nodes[i],obj=d.m,parent=d.parent
  // Local matrices avoid counting breathing/roll as motion of every object in a blade.
  d.dirty=first||d.blade<0&&(!!parent?.dirty||!d.local.equals(obj.matrix))
  if(d.dirty&&d.blade<0){
   d.prev.copy(d.mat);d.local.copy(obj.matrix)
   if(parent)d.mat.multiplyMatrices(parent.mat,d.local)
   else d.mat.copy(d.local)
   if(!first&&d.mesh&&!d.motion){d.motion=true;d.stats.moved++}
  }
  d.wasVisible=d.visible
  d.visible=(!parent||parent.visible)&&obj.visible
  const prior=d.active
  // LOD groups must still fit if visited later. Explicitly deactivated actors
  // (e.g. spent ballistic particles) no longer occupy any volume.
  d.active=(!parent||parent.active)&&(obj.visible||d.lod!=null||typeof pane!=='undefined'&&obj===pane)
  if(!d.mesh)continue
  d.changed=refresh(d)
  if(!d.count||!d.n)continue
  if(d.dirty||d.changed){
   if(d.dirty&&!d.changed)d.swept.copy(d.aabb)
   project(d.aabb,d.bounds,d.mat)
   if(d.pointRadius)d.aabb.expandByScalar(d.pointRadius)
   if(!Number.isFinite(d.aabb.min.x+d.aabb.min.y+d.aabb.min.z+d.aabb.max.x+d.aabb.max.y+d.aabb.max.z))
    throw Error('Non-finite transform at '+frame.time+' on '+d.label)
  }
  if(d.active&&(!prior||d.dirty||d.changed))envelope(d,frame.time)
  if(!d.visible||obj.material.visible===false)continue
  const broad=d.dirty&&!d.changed&&!frame.cut?d.swept.union(d.aabb):d.aabb
  if(!intersects(broad,d.frame.corridor))continue
  const r=max(frame.threshold,frame.column[d.type]?.distance??radius,frame.lensRadius)
  const b=d.frame.path
  if(broad.min.x>b.max.x+r||broad.max.x<b.min.x-r||broad.min.y>b.max.y+r||broad.max.y<b.min.y-r||
     broad.min.z>b.max.z+r||broad.max.z<b.min.z-r)continue
  probe(d,frame,frame.cut,r+EPS,emit)
 }
}
// Keep time, culling and character transforms in sync with renderAt. Running draw()
// without issuing GPU commands also handles the passenger pose written by drawing().
function position(t,vert){
 const time=vert?vtime(t):t
 portrait=vert
 state(time)
 route(t,vert)
 if(!Number.isFinite(cam.position.x+cam.position.y+cam.position.z))throw Error('Invalid camera at '+t)
 draw()
 girl.updateWorldMatrix(true,true)
 return time
}
window.survey=function(options={}){
 const now=()=>performance.now(),started=now(),frames=Array.from({length:9},(_,i)=>frameState(i))
 const radius=options.radius??5,threshold=options.threshold??.39,steps=options.steps??720
 if(!(radius>=threshold&&threshold>0&&Number.isFinite(radius)&&Number.isInteger(steps)&&steps>=4))throw Error('Invalid survey options')
 const stats={meshes:0,items:0,moved:0,streamed:0,indexBytes:0,trianglesTested:0,stateMs:0,geometryMs:0}
 const coverage={mirrored:{},restPose:[],unsupported:[]}
 const report={},probe=makeProbe(stats)
 let nodes
 const old={render:renderer.render,target:renderer.setRenderTarget,cam:cam.clone(),portrait,clock,phase,stats:window.stats}
 try{
  renderer.render=renderer.setRenderTarget=()=>{}
  for(const mode of modes){
   if(options.mode&&options.mode!==mode)continue
   const vert=mode==='vertical',duration=vert?24:192
   const first=max(0,Math.ceil((options.start??0)*60)),end=min(duration*60,Math.ceil((options.end??duration)*60))
   if(!(end>first))throw Error('No frames selected for '+mode)
   const results=collect(mode,threshold,radius)
   cam.aspect=vert?9/16:16/9
   for(let f=first;f<end;f++){
    const startTime=now(),time=position(f/60,vert),at=now()
    stats.stateMs+=at-startTime
    const cut=f===first||vert&&f%360===0
    const frame=results.begin(f,time,cut)
    const initial=!nodes
    if(initial)nodes=inventory(frames,stats,coverage)
    step(nodes,frames,initial,frame,radius,probe,results.emit)
    stats.geometryMs+=now()-at
    if(options.progress&&(f===first||(f+1)%600===0||f===end-1))
     console.log('Survey',mode,f+1,'/',end,Math.round((now()-started)/1000)+'s')
   }
   report[mode]=results.finish()
  }
  if(!nodes)throw Error('Expected wide or vertical')
  const turnResult=sweep(frames,steps)
  stats.elapsedMs=Math.round(now()-started);stats.stateMs=Math.round(stats.stateMs);stats.geometryMs=Math.round(stats.geometryMs)
  return {fps:60,units:'metres',...turnResult,stats,coverage,report,
   interpretation:[
    'Blade supports include all detail levels. Negative single-side margins mean a wedge-envelope violation. Pair gaps are conservative separating-plane lower bounds.',
    'Film uses sampled travel. Worst includes the independent breathing minimum. Forward and backward use the live turn function with identical time and phase in opposite order. Supports use the union of all active sampled poses.',
    'Bounds cover continuous roll at '+extended+' m and closed/sliding states at >= '+closed+' m for the union of sampled poses. Live motion beyond the sampled clocks is not certified.',
    'Flight distances are to the eye at frame times. Rigid surfaces also use straight relative chord intersections between frames, except at portrait cuts. Streamed buffers and shader deformations use frame samples only.',
    'Seconds without a category had no approach within the search radius. The range expands to cover the camera near plane. Clipped frames intersect that rectangle even if farther than the alert threshold.',
    'Each issue groups consecutive frames for one draw call. Points are in blade or world metres. Crossing eye coordinates refer to the ending frame.',
    'Opaque surfaces, glass and unclassified meshes are solid. Water and effects are logged separately. Only the shared boxes also test containment. Point particles use centres or nominal radii. Fragment opacity masks are not evaluated.',
    'See coverage for shader reproductions, unverified rest positions and unsupported draws. The sky and screen passes are excluded.'
   ]}
 }finally{
  try{
   portrait=old.portrait
   cam.copy(old.cam)
   state(old.clock,old.phase)
   draw()
  }finally{
   renderer.render=old.render;renderer.setRenderTarget=old.target
   cam.copy(old.cam);window.stats=old.stats
  }
 }
}
})()
