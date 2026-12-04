/* ============================== PARKS & GARDENS ============================== */
const LM = [ // landmark exclusion zones {x,z,r}
  {x:20,z:-20,r:13},{x:-10,z:-22,r:15},{x:-2,z:16,r:10},{x:-28,z:20,r:17},
  {x:24,z:-14,r:16},{x:30,z:22,r:15},{x:-26,z:-34,r:15},{x:12,z:riverZ(12),r:9},
];
const inLM=(x,z)=>{ for(const l of LM){ if(Math.hypot(x-l.x,z-l.z)<l.r) return true; } return false; };
function spotOnIsland(){
  for(let k=0;k<40;k++){
    const th=rnd()*TAU, rho=Math.sqrt(rnd())*0.92;
    const [x,z]=islandXZ(th,rho);
    if(riverD(x,z)<HW+2.2) continue;
    if(inLM(x,z)) continue;
    return [x,z];
  }
  return null;
}
/* ---- tree scattering ---- */
(function trees(){
  const spots=[];
  for(let i=0;i<300;i++){ const s=spotOnIsland(); if(s) spots.push(s); }
  // dense forest near Meiji
  for(let i=0;i<70;i++){
    const a=rnd()*TAU, r=rr(6,17);
    spots.push([30+Math.cos(a)*r, 22+Math.sin(a)*r]);
  }
  const trunkG=new THREE.CylinderGeometry(0.13,0.2,1,6);
  const blobG=new THREE.IcosahedronGeometry(1,0);
  const coneG=new THREE.ConeGeometry(1,1,7);
  const blobs=[], cones=[], bamboos=[];
  const c=new THREE.Color();
  const trunkIM=new THREE.InstancedMesh(trunkG,std({color:0xffffff,roughness:.95}),spots.length*2);
  let ti=0;
  const blobIM=new THREE.InstancedMesh(blobG,std({color:0xffffff,roughness:.9,flatShading:true}),spots.length*4);
  let bi=0;
  const coneIM=new THREE.InstancedMesh(coneG,std({color:0xffffff,roughness:.95,flatShading:true}),spots.length*3);
  let ci=0;
  for(const [x,z] of spots){
    const gy=groundH(x,z);
    const kind=rnd();
    const s=rr(1.5,3.0);
    if(kind<0.34){            // cherry
      _m.compose(_v1.set(x,gy+s*0.34,z),_q.identity(),_s.set(s*0.5,s*0.7,s*0.5)); trunkIM.setMatrixAt(ti++,_m);
      const n=3+((rnd()*2)|0);
      for(let k=0;k<n && bi<blobIM.count;k++){
        const r=s*rr(0.26,0.42);
        _m.compose(_v1.set(x+rr(-s*0.3,s*0.3), gy+s*rr(0.62,1.0), z+rr(-s*0.3,s*0.3)),
          _q.setFromEuler(new THREE.Euler(rnd()*3,rnd()*3,rnd()*3)), _s.set(r,r*0.85,r));
        blobIM.setMatrixAt(bi,_m);
        c.setHex(rnd()<0.6?0xffb0cd:0xef8fb6); blobIM.setColorAt(bi,c); bi++;
      }
    } else if(kind<0.56){     // maple
      _m.compose(_v1.set(x,gy+s*0.32,z),_q.identity(),_s.set(s*0.5,s*0.65,s*0.5)); trunkIM.setMatrixAt(ti++,_m);
      const n=2+((rnd()*2)|0);
      for(let k=0;k<n && bi<blobIM.count;k++){
        const r=s*rr(0.24,0.4);
        _m.compose(_v1.set(x+rr(-s*0.24,s*0.24), gy+s*rr(0.6,0.95), z+rr(-s*0.24,s*0.24)),
          _q.setFromEuler(new THREE.Euler(rnd()*3,rnd()*3,rnd()*3)), _s.set(r,r*0.8,r));
        blobIM.setMatrixAt(bi,_m);
        c.setHex(rnd()<0.5?0xd63a22:0xef7a1e); blobIM.setColorAt(bi,c); bi++;
      }
    } else if(kind<0.82){     // pine
      _m.compose(_v1.set(x,gy+s*0.24,z),_q.identity(),_s.set(s*0.4,s*0.5,s*0.4)); trunkIM.setMatrixAt(ti++,_m);
      for(let k=0;k<3 && ci<coneIM.count;k++){
        const r=s*(0.42-k*0.1), h=s*(0.4-k*0.06);
        _m.compose(_v1.set(x, gy+s*(0.42+k*0.24), z), _q.identity(), _s.set(r,h,r));
        coneIM.setMatrixAt(ci,_m);
        c.setHex(k%2?0x2f6b3a:0x1f4d2c); coneIM.setColorAt(ci,c); ci++;
      }
    } else {                  // bamboo groove
      const n=6+((rnd()*6)|0);
      for(let k=0;k<n;k++){
        const a=rnd()*TAU, r=Math.sqrt(rnd())*1.6;
        const bx=x+Math.cos(a)*r, bz=z+Math.sin(a)*r;
        const hh=s*rr(1.1,1.7);
        if(bi<blobIM.count){
          _m.compose(_v1.set(bx,groundH(bx,bz)+hh*0.5,bz),_q.identity(),_s.set(0.09,hh,0.09));
          blobIM.setMatrixAt(bi,_m); c.setHex(0x8fbf46); blobIM.setColorAt(bi,c); bi++;
        }
      }
    }
  }
  trunkIM.count=ti; blobIM.count=bi; coneIM.count=ci;
  trunkIM.instanceMatrix.needsUpdate=true; blobIM.instanceMatrix.needsUpdate=true; coneIM.instanceMatrix.needsUpdate=true;
  if(trunkIM.instanceColor) trunkIM.instanceColor.needsUpdate=true;
  if(blobIM.instanceColor) blobIM.instanceColor.needsUpdate=true;
  if(coneIM.instanceColor) coneIM.instanceColor.needsUpdate=true;
  trunkIM.castShadow=true; trunkIM.receiveShadow=true;
  blobIM.castShadow=true; blobIM.receiveShadow=true;
  coneIM.castShadow=true; coneIM.receiveShadow=true;
  ISLE.add(trunkIM,blobIM,coneIM);
})();
