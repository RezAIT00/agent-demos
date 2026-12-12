// Work against a real triangle close to the pointer. A cluster index is built
// lazily on the largest instance sets. The geometry and matrices remain shared.
const pickIndex=new WeakMap,probeMesh=new T.Mesh(),probeWorld=new T.Matrix4(),probeInv=new T.Matrix4(),probeRay=new T.Ray(),probeBound=new T.Sphere,probePoint=V()
function intersectScene(ray,root=scene,solid=false){
 let best=null,far=ray.far,results=[]
 function test(m){
  if(!m.isMesh||m===sky||m.material===mats.mist||m.material===mats.foam||!m.material.visible)return
  if(solid&&m.material.transparent&&m.material!==mats.glass&&m.material!==mats.window)return
  let geom=m.geometry
  if(!geom.boundingSphere)geom.computeBoundingSphere()
  if(m.isInstancedMesh&&!m.boundingSphere)m.computeBoundingSphere()
  probeBound.copy(m.isInstancedMesh?m.boundingSphere:geom.boundingSphere).applyMatrix4(m.matrixWorld)
  if(probeBound.distanceToPoint(ray.ray.origin)>ray.far||!ray.ray.intersectsSphere(probeBound))return
  results.length=0
  if(m.isInstancedMesh&&m.userData.batch&&m.count>100){
   let tree=pickIndex.get(m)
   if(!tree){
    let map=new Map
    for(let i=0;i<m.instanceMatrix.count;i++){
     m.getMatrixAt(i,probeWorld);probeBound.copy(geom.boundingSphere).applyMatrix4(probeWorld)
     let v=probeBound.center,id=floor(v.x/24)+floor(v.z/24)*811+floor(v.y/24)*201733
     let cell=map.get(id);if(!cell){cell={bound:new T.Sphere,index:[]};map.set(id,cell)}
     cell.bound.union(probeBound);cell.index.push(i)
    }
    tree=[...map.values()];pickIndex.set(m,tree)
   }
   probeRay.copy(ray.ray).applyMatrix4(probeInv.copy(m.matrixWorld).invert())
   probeMesh.geometry=geom;probeMesh.material=m.material
   for(let {bound,index} of tree){
    if(!probeRay.intersectsSphere(bound))continue
    probeBound.copy(bound).applyMatrix4(m.matrixWorld)
    if(probeBound.distanceToPoint(ray.ray.origin)>ray.far)continue
    for(let i of index){
     if(i>=m.count)continue
     m.getMatrixAt(i,probeWorld);probeMesh.matrixWorld.multiplyMatrices(m.matrixWorld,probeWorld)
     probeMesh.raycast(ray,results)
    }
   }
  }else m.raycast(ray,results)
  for(let h of results)if(h.distance>.004&&h.distance<ray.far){
   h.object=m;best=h;ray.far=h.distance
  }
 }
 root.traverseVisible(test);ray.far=far;return best
}
