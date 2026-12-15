let lensShift=0;
function setup(i,salt=0){
 env[i]??=lightProbe(i);seed=512+i*137+salt;ix=i;root=sc=new T.Scene;acts=[];batches=new Map;stat={buildings:0,people:0,boats:0,birds:0};stats[i]=stat;
 let dome=mesh(new T.SphereGeometry(588,44,26),0xffffff,20);
 const sea=palette[i][12];let water;
 if(i!==1&&i!==4)water=grid(149,153,(u,v)=>{let x=u*2-1,z=v*2-1;return [x*(12+218*x*x),sea,z*(12+265*z*z)]},teal,7);
 [coast,lanternDistrict,lagoon,cascade,sahara,festival][i]();
 let panel=gate(i);
 flush();compact(sc);
 worlds[i]={sc,acts,panel,dome,water,salt};
}
function pose(i,t){
 let w=worlds[i],a=palette[i],q=t-durations[i],end=durations[i+1]-t;
 let wind=i===0?.345*sin(5.67*q)*exp(-.68*q)*(1-S(1.14,2.73,q)):0;
 let [x,y,z]=P[i];y-=wind;x-=wind*.54;
 w.panel.position.set(x,y,z);
 let settle=1-S(.03,i?3.43:2.77,q);
 w.panel.quaternion.identity().slerp(frameQuaternion[i],settle);
 if(i===0){w.panel.rotateZ((-.153*sin(q*3.1))*settle);w.panel.rotateY(.13*sin(q*3.77)*settle)}
 if(i===5){
 let rise=S(1.41,4.27,q);
 w.panel.position.y+=.021*sin(q*2)*settle+.69*rise;
 w.panel.position.x+=.143*rise;
 w.panel.rotateZ(.046*sin(q*2.7)*settle);w.panel.rotateY(.264*sin(q*1.383)*settle);
 if(q>0){x=w.panel.position.x;y=w.panel.position.y}
 }
 for(let fn of w.acts)fn(q,t,x,y,z);
 let m=travel(i,q),pos=V(...m.slice(0,3)),aim=V(...m.slice(3));
 if(i===5){pos.y+=.69*S(1.51,4.27,q);aim.y+=.69*S(1.51,4.27,q);pos.x+=.143*S(1.51,4.27,q);aim.x+=.143*S(1.51,4.27,q)}
 let f=fovs[i],r=coverage(i,end),d=cells[i]/(2*Math.tan(f*PI/360)*r);
 let k=zoomStart[i],join=S(k-.15,k+.54,q);
 let adv=q-k;
 if(q>k-.15&&q<k+.54){
 let base=baseDistance[i];d=base*exp(-slope(i)*adv);
 }
 pos.lerp(V(x,y,z+d),join);aim.lerp(V(x,y,z),join);
 cam.position.copy(pos);cam.lookAt(aim);cam.fov=f;
 cam.near=min(.009,.24*cam.position.distanceTo(aim));cam.updateProjectionMatrix();
 cam.projectionMatrix.elements[8]+=slips[i][0]*settle;
 cam.projectionMatrix.elements[9]+=slips[i][1]*settle;
 if(lensShift){
 let focus=pos.distanceTo(aim),focal=.036/(2*Math.tan(f*PI/360)),offset=lensShift*focal/(2*11)*min(1,focus/.21);
 cam.translateX(offset);cam.translateY(.45*offset);cam.projectionMatrix.elements[8]-=offset*cam.projectionMatrix.elements[0]/focus;cam.projectionMatrix.elements[9]-=.45*offset*cam.projectionMatrix.elements[5]/focus;
 }
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
 w.dome.position.copy(cam.position);
 U.irradiance.value=env[i];U.time.value=q;U.world.value=i;U.lens.value=cells[i];
 U.skyTop.value.set(a[0]);U.skyLow.value.set(a[1]);U.key.value.set(a[2]).multiplyScalar(a[10]);
 U.amb.value.set(a[3]).multiplyScalar(a[11]);U.wat.value.set(a[4]);U.sun.value.set(...a.slice(7,10)).normalize();U.fog.value=a[5];U.expVal.value=a[6];U.sea.value=a[12];
 U.lightPos.value.set(...(i==1?[-.404,1.27,.087]:[-.146,1.47,.04]));U.reference.value=paintSamples[i];U.brilliance.value=1;
 U.macro.value=cl((r-.8)*5);U.shadeFade.value=i===3?S(zoomStart[3]+.5,zoomStart[3]+1.06,q):0;U.unfold.value=0;U.phase.value=q;
 return w;
}
