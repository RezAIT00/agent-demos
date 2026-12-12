;window.footLevel=(i,key)=>{
 const [v,b,f,t]=countries[i].views[key]
 window.book(i,key)
 const down=V(0,-1,0).transformDirection(faces[i].matrixWorld)
 const samples=[]
 for(let [x,z] of [[0,0],[-.16,-.1],[.16,-.1],[-.16,.1],[.16,.1]]){
 let point=place(faces[i],[v[0]+x,v[1],v[2]+z])
 let hit=intersectScene(new T.Raycaster(point,down,.005,5),faces[i],true)
 samples.push(hit?+hit.distance.toFixed(5):null)
 }
 let sorted=samples.filter(n=>n!=null).sort((a,b)=>a-b),h=samples[0]??sorted[floor(sorted.length/2)]
 return {i,key,samples,h,v,b,f,t}
}
