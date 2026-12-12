
window.auditHandoff=()=>{let records={};for(let mid of [12,20,28,36,44,52,60,68,124,132,140,148,156,164,172,180]){
 let prev=-2;records[mid]=[];for(let k=-120;k<=120;k++){
 let t=mid+k/120;clock=t;phase=turnShape(t);turn(t,phase);placeTrain(t);for(let f of faces)f.updateWorldMatrix(true,false);route(t,false);let id=-1;
 for(let i=0;i<8;i++){let p=cam.position.clone().applyMatrix4(new T.Matrix4().copy(blades[i].matrixWorld).invert());if(p.z>1280&&p.z<3800&&abs(p.x)<p.z*.414-287&&abs(p.y)<1060)id=i}
 if(id!==prev)records[mid].push([k,id]);prev=id}}return records}
