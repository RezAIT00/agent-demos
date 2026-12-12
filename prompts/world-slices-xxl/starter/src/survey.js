window.survey=function(){
 state(0);let bounds=[],maps=[],invs=[],dyn=new Set([...actors.map(a=>a.g),...railCars,...railCars.flatMap(c=>c.userData.bog),mother,small,hand,face,forearm])
 let tmp=new T.Matrix4,world=new T.Matrix4,pt=V(),P=V(),Q=V(),R=V(),nearP=V(),tri=new T.Triangle(P,Q,R),probe=V(),box=new T.Box3
 let stride=32,id=(x,y,z)=>x+2048*y+4194304*z
 function closest(m,p,mat){
 let geom=m.geometry,a=geom.attributes.position,idx=geom.index?.array,d=100
 let q=new T.Matrix4().copy(mat).invert(),local=p.clone().applyMatrix4(q)
 if(geom===geos.b&&geom.boundingBox.containsPoint(local))return 0
 for(let j=0;j<(idx?idx.length:a.count);j+=3){
 P.fromBufferAttribute(a,idx?idx[j]:j).applyMatrix4(mat)
 Q.fromBufferAttribute(a,idx?idx[j+1]:j+1).applyMatrix4(mat)
 R.fromBufferAttribute(a,idx?idx[j+2]:j+2).applyMatrix4(mat)
 d=min(d,tri.closestPointToPoint(p,nearP).distanceTo(p))
 }return d}
 for(let i=0;i<8;i++){
 let b=blades[i],inv=b.matrixWorld.clone().invert(),map=new Map,margin=1e9,rolling=1e9,items=0
 maps.push(map);invs.push(new T.Matrix4())
 function scan(x,y,z){margin=min(margin,((z+72)*Math.tan(A)-abs(x))*cos(A));rolling=min(rolling,((z+3400)*Math.tan(A)-Math.hypot(x,y))*cos(A))}
 b.traverse(m=>{
 if(!m.isMesh)return
 let movable=false;for(let p=m;p&&p!==b;p=p.parent)if(dyn.has(p))movable=true
 let g=m.geometry;if(!g.boundingBox)g.computeBoundingBox()
 let a=g.attributes.position
 for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
 world.multiplyMatrices(inv,m.matrixWorld)
 if(m.isInstancedMesh){m.getMatrixAt(j,tmp);world.multiply(tmp)}
 box.copy(g.boundingBox).applyMatrix4(world);let lo=box.min,hi=box.max
 if(!m.isInstancedMesh){for(let j=0;j<a.count;j++){pt.fromBufferAttribute(a,j).applyMatrix4(world);scan(pt.x,pt.y,pt.z)}}
 else scan(max(abs(lo.x),abs(hi.x)),max(abs(lo.y),abs(hi.y)),lo.z)
 items++
 if(movable||hi.z<2350||!m.isInstancedMesh&&a.count>5000)continue
 if((hi.x-lo.x)*(hi.z-lo.z)>450000)continue
 let obj=[m,world.clone(),box.clone()]
 for(let x=floor((lo.x-2)/stride);x<=floor((hi.x+2)/stride);x++)for(let y=floor((lo.y-2)/stride);y<=floor((hi.y+2)/stride);y++)for(let z=floor((lo.z-2)/stride);z<=floor((hi.z+2)/stride);z++){
 let key=id(x,y,z);if(!map.has(key))map.set(key,[]);map.get(key).push(obj)}
 }
 })
 bounds.push({i,margin,rolling,items})
 }
 let report={}
 for(let mode of ['wide','vertical']){
 let seconds=mode==='wide'?192:24,near=[],hits=[],worst=[],lastT=-1,chunk={}
 for(let f=0;f<seconds*60;f++){
 let t=f/60,v=mode==='vertical',time=v?vtime(t):t
 // All film poses depend only on the train and the rigid frames.
 let phase=turnShape(time)
 for(let i=0;i<8;i++){
 let b=blades[i],s=min(phase,1-phase)
 b.position.z=mix(104+32*sin(time*.135+i*2),3400,cl(s/.27));b.rotation.z=PI*.5*(ss(.27+.005*i,.5,phase)+ss(.5,.73-.004*(7-i),phase));b.updateWorldMatrix(true,false)
 faces[i].updateWorldMatrix(false,false);faces[i+8].updateWorldMatrix(false,false);invs[i].copy(b.matrixWorld).invert()
 }
 let a=track(service(time)-8.75),b=track(service(time)+8.75),g=railCars[0];g.position.set(0,(a[1]+b[1])/2,(a[2]+b[2])/2);g.rotation.x=atan2(a[1]-b[1],b[2]-a[2]);g.updateWorldMatrix(true,false)
 route(t,v);let d=100,kind='none',i0=-1
 for(let i=0;i<8;i++){
 let p=pt.copy(cam.position).applyMatrix4(invs[i])
 if(p.z<2200||abs(p.x)>1600||abs(p.y)>1200)continue
 let k=id(floor(p.x/stride),floor(p.y/stride),floor(p.z/stride)),arr=maps[i].get(k)||[]
 for(let [m,mat,bb] of arr)if(bb.distanceToPoint(p)<min(2,d)){
 let dd=closest(m,p,mat)
 if(dd<d){d=dd;kind=m.geometry.type+'#'+m.id;i0=i}}
 if(p.z<=3600&&Math.hypot(p.z,p.x)<3600&&abs(p.x)<p.z*Math.tan(A)&&abs(p.y)>80){let ground=abs(p.y)-450-Ht(i+(p.y<0?8:0),p.x*(p.y<0?-1:1),p.z)
 if(ground<d){d=ground;kind='ground';i0=i}}
 }
 let trainCam=cam.position.clone().applyMatrix4(tmp.copy(g.matrixWorld).invert())
 if(abs(trainCam.z)<12&&trainCam.y>0&&trainCam.y<4&&abs(trainCam.x)-1.69<d){d=abs(trainCam.x)-1.69;kind='car';i0=0}
 if(d<.39&&t-lastT>.08){hits.push([t,d,kind,i0]);lastT=t}
 let sec=floor(t);if(!chunk[sec]||chunk[sec][1]>d)chunk[sec]=[t,d,kind,i0]
 }
 report[mode]={hits,seconds:chunk}
 }
 return {bounds,report}
}
