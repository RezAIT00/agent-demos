/* ---- zen gardens, paths, ponds, lanterns, vending machines, koinobori ---- */
(function gardens(){
  const gardenSpots=[];
  for(let i=0;i<7;i++){ const s=spotOnIsland(); if(s) gardenSpots.push({x:s[0], z:s[1], r:rr(3.2,5.0)}); }
  for(const {gx:gx0, gz:gz0, r:gr} of gardenSpots.map(o=>({gx:o.x, gz:o.z, r:o.r}))){
    const gx=gx0, gz=gz0;
    const gy=groundH(gx,gz);
    // raked gravel
    const grav=new THREE.Mesh(new THREE.CylinderGeometry(gr,gr*1.05,0.35,26),MAT.gravel);
    grav.position.set(gx,gy+0.1,gz); grav.receiveShadow=true; grav.castShadow=true; ISLE.add(grav);
    // rocks
    for(let k=0;k<5;k++){
      const a=rnd()*TAU, r=rnd()*gr*0.7;
      const rk=new THREE.Mesh(new THREE.IcosahedronGeometry(rr(0.5,1.3),0),MAT.stone);
      rk.position.set(gx+Math.cos(a)*r, gy+0.5, gz+Math.sin(a)*r);
      rk.rotation.set(rnd()*3,rnd()*3,rnd()*3); rk.castShadow=true; rk.receiveShadow=true; ISLE.add(rk);
    }
    // border stones
    for(let k=0;k<16;k++){
      const a=k/16*TAU;
      const st=new THREE.Mesh(new THREE.BoxGeometry(0.7,0.5,0.7),MAT.stone);
      st.position.set(gx+Math.cos(a)*gr*1.02, gy+0.25, gz+Math.sin(a)*gr*1.02);
      st.rotation.y=rnd(); st.castShadow=true; ISLE.add(st);
    }
    const lan=stoneLantern(rr(1.3,1.9)); lan.position.set(gx+rr(-gr,gr)*0.5, gy+0.2, gz+rr(-gr,gr)*0.5); ISLE.add(lan);
  }
  // koi ponds on the island with red arched bridges
  const pondSpots=[];
  for(let i=0;i<3;i++){ const s=spotOnIsland(); if(s) pondSpots.push(s); }
  for(const [px,pz] of pondSpots){
    const pond=koiPond(rr(2.6,3.8));
    pond.position.set(px, groundH(px,pz)+0.1, pz); ISLE.add(pond);
    const br=archedBridge(rr(6,8), rr(1.6,2.2), MAT.vermil, 1.9);
    br.position.set(px, groundH(px,pz)+0.15, pz); br.rotation.y=rnd()*TAU; ISLE.add(br);
  }
  // winding stone paths (rings of stones)
  for(let i=0;i<5;i++){
    const th=rnd()*TAU, rho=rr(0.35,0.8);
    let [x,z]=islandXZ(th,rho);
    let a=rnd()*TAU;
    for(let k=0;k<26;k++){
      a+=rr(-0.5,0.5);
      x+=Math.cos(a)*1.5; z+=Math.sin(a)*1.5;
      const [cx,cz]=[x,z];
      if(Math.hypot(cx,cz)>coast(Math.atan2(cz,cx/RX))*0.95) break;
      if(riverD(cx,cz)<HW+1) continue;
      const st=new THREE.Mesh(new THREE.CylinderGeometry(rr(0.6,0.95),rr(0.7,1.05),0.22,7),MAT.stone);
      st.position.set(cx, groundH(cx,cz)+0.08, cz); st.rotation.y=rnd()*3;
      st.receiveShadow=true; st.castShadow=true; ISLE.add(st);
    }
  }
  // vending machines along the riverbanks
  for(let i=0;i<14;i++){
    const x=rr(-52,52);
    const side=rnd()<0.5?1:-1;
    const z=riverZ(x)+side*(HW+rr(1.6,3.2));
    const v=vendingMachine(rr(2.2,3.0));
    v.position.set(x, groundH(x,z), z); v.rotation.y=rnd()*TAU; ISLE.add(v);
  }
  // stone lanterns scattered on the rim
  for(let i=0;i<16;i++){
    const th=rnd()*TAU;
    const [x,z]=islandXZ(th,rr(0.82,0.95));
    if(riverD(x,z)<HW+1) continue;
    const l=stoneLantern(rr(1.2,1.8)); l.position.set(x,groundH(x,z),z); ISLE.add(l);
  }
  // koinobori carp streamers
  const koi=[];
  for(let i=0;i<7;i++){
    let s=spotOnIsland(); if(!s) continue;
    const [x,z]=s; const gy=groundH(x,z);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.12,5.2,6),MAT.white);
    pole.position.set(x,gy+2.6,z); pole.castShadow=true; ISLE.add(pole);
    const ball=new THREE.Mesh(new THREE.SphereGeometry(0.22,8,6),std({color:0xe8452c,emissive:0x661100,emissiveIntensity:.4}));
    ball.position.set(x,gy+5.3,z); ISLE.add(ball);
    // carp streamer: chain of segments
    const segs=[];
    const n=9;
    for(let k=0;k<n;k++){
      const m=new THREE.Mesh(new THREE.BoxGeometry(0.62,0.5,0.06),
        std({color:k===0?0x1a2733:(k%2?0xe8452c:0x2f6fb0),roughness:.7,side:THREE.DoubleSide}));
      m.castShadow=true; ISLE.add(m); segs.push(m);
    }
    koi.push({segs, x, y:gy+4.6, z, ph:rnd(), dir:rnd()<0.5?1:-1});
  }
  onTick(t=>{
    for(const g of koi){
      for(let k=0;k<g.segs.length;k++){
        const f=k/(g.segs.length-1);
        const wave=Math.sin(TAU12*t*3 + g.ph*TAU + f*4.5)*0.55*f;
        const wave2=Math.cos(TAU12*t*2 + g.ph*TAU + f*3.0)*0.35*f;
        g.segs[k].position.set(g.x + g.dir*f*3.4, g.y - f*0.5 + wave2*0.3, g.z + wave);
        g.segs[k].rotation.y = g.dir>0? -f*0.5 : f*0.5;
        g.segs[k].rotation.z = wave*0.35;
      }
    }
  });
})();
