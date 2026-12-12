function refPose(ref,eye,target,fov=52,up=Y){
 cam.userData.range=V(...eye).distanceTo(V(...target));cam.position.copy(place(ref,eye));cam.up.copy(up).transformDirection(ref.matrixWorld);cam.lookAt(place(ref,target));cam.fov=fov
}
function specialPose(i,k,offset){
 const isS=typeof i==='string'&&i[0]==='s',n=isS?Number(i.slice(1)):+i,c=isS?junctions[n]:countries[n],g=isS?blades[n]:faces[n]
 if(!c)throw Error('Country or section unavailable '+i)
 if(['proof','bus'].includes(k)&&Array.isArray(c[k])){
 let pts=c[k],a=offset||0,j=0
 while(j<pts.length-2&&pts[j+1][0]<a)j++
 let seg=pts[j],end=pts[j+1],u=cl((a-seg[0])/(end[0]-seg[0])),interp=key=>new T.CatmullRomCurve3(pts.map(p=>V(...p[key])),false,'catmullrom',.36).getPoint((j+u)/(pts.length-1)).toArray()
 state((c[k+'Start']??visitTime(n))+a,n<8?0:1);refPose(g,interp(1),interp(2),mix(seg[3]||52,end[3]||52,u))
 }else{
 let v=c.views?.[k]
 if(!v)throw Error('No '+k+' for '+i+' (available '+Object.keys(c.views||{})+')')
 let [a,b,f,t=visitTime(n)+3]=v
 state(offset??t,n>=8||isS&&t>=124?1:0)
 refPose(g,a,b,f,isS&&t>=124?V(0,-1,0):Y)
 }
}
window.book=(i,k='match',offset)=>{specialPose(i,k,offset);draw(cam.userData.range)}
window.previewPose=(i,v,t)=>{state(t,i>=8?1:0);refPose(faces[i],...v);draw()}


if(capture)window.railTest=(t,local,eye,look,fov,override)=>{
 state(t)
 let ref=local?railCars[0]:rail
 if(override)for(let k=0;k<2;k++){
 let m=k===0?mother:small;m.position.set(...override[k]);m.updateMatrixWorld(true)
 }
 cam.position.copy(place(ref,eye));cam.up.copy(Y);cam.lookAt(place(ref,look));cam.fov=fov;draw()
}
