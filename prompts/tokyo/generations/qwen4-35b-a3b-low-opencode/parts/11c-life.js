/* ============================== LIFE: people, cars, boats, birds, petals, balloons, clouds ============================== */
/* ---- walkers ---- */
(function walkers(){
  const N=320;
  const bodyG=new THREE.BoxGeometry(0.32,0.6,0.24);
  const headG=new THREE.SphereGeometry(0.14,7,6);
  const umbG=new THREE.ConeGeometry(0.4,0.28,8);
  const bodyIM=new THREE.InstancedMesh(bodyG,std({color:0xffffff,roughness:.8}),N);
  const headIM=new THREE.InstancedMesh(headG,std({color:0xf0c9a0,roughness:.8}),N);
  const umbIM=new THREE.InstancedMesh(umbG,MAT.umbrella,N);
  const pal=[0xe8452c,0x2f6fb0,0xf2c14e,0x7cb342,0x8e44ad,0xe67e22,0x16a085,0xe8e8e8,0x2c3e50,0xff8fa3,0xd35400,0x27ae60];
  const c=new THREE.Color();
  const P=[];
  for(let i=0;i<N;i++){
    // path: a closed loop around the island at a random radius, or along the river
    const alongRiver = rnd()<0.3;
    let path;
    if(alongRiver){
      const side=rnd()<0.5?1:-1;
      path={type:'river', side, off:rnd(), speed:rr(0.5,1.1)*(rnd()<0.5?1:-1)};
    } else {
      path={type:'ring', r:rr(0.3,0.88), a0:rnd()*TAU, spin:(rnd()<0.5?1:-1), arc:rr(0.7,1.7), wob:rr(0.02,0.09), ph:rnd()};
    }
    P.push({path, hue:pal[(rnd()*pal.length)|0], umb:rnd()<0.28, ph:rnd(), sp:2+((rnd()*3)|0)});
    bodyIM.setColorAt(i,c.set(P[i].hue));
  }
  bodyIM.castShadow=true; headIM.castShadow=true;
  ISLE.add(bodyIM,headIM,umbIM);
  const tmp=new THREE.Vector3();
  onTick(t=>{
    for(let i=0;i<N;i++){
      const p=P[i], pa=p.path;
      let x,z,ang;
      if(pa.type==='river'){
        let s=(cyc(t, Math.max(1,Math.round(Math.abs(pa.speed))), pa.off)*2-1);
        x=s*50; z=riverZ(x)+pa.side*(HW+rr(0,0.001)+1.9);
        ang=pa.side>0?0:Math.PI;
      } else {
        const a=pa.a0 + pa.spin*tri(t)*pa.arc;
        const rr2=coast(a)*pa.r*(1+pa.wob*Math.sin(TAU12*t*2+pa.ph*TAU));
        x=Math.cos(a)*rr2*RX; z=Math.sin(a)*rr2;
        ang=a+Math.PI/2;
      }
      if(riverD(x,z)<HW-0.5){ // keep out of the water
        if(pa.type==='river') z=riverZ(x)+pa.side*(HW+1.9);
      }
      const gy=Math.max(groundH(x,z),0.4);
      const bob=Math.abs(Math.sin(TAU12*t*7*p.sp+p.ph*TAU))*0.08;
      _m.compose(_v1.set(x,gy+0.4+bob,z),_q.setFromEuler(new THREE.Euler(0,ang,0)),_s.setScalar(1));
      bodyIM.setMatrixAt(i,_m);
      headIM.setMatrixAt(i,_m.clone().setPosition(x,gy+0.86+bob,z));
      if(p.umb){
        _m.compose(_v1.set(x,gy+1.12+bob,z),_q.setFromEuler(new THREE.Euler(0,0,Math.sin(TAU12*t*2+p.ph)*0.07)),_s.setScalar(1));
        umbIM.setMatrixAt(i,_m);
      } else { _m.makeScale(0,0,0); umbIM.setMatrixAt(i,_m); }
    }
    bodyIM.instanceMatrix.needsUpdate=true; headIM.instanceMatrix.needsUpdate=true; umbIM.instanceMatrix.needsUpdate=true;
  });
})();

/* ---- cyclists ---- */
(function cyclists(){
  const N=22;
  const frameG=new THREE.BoxGeometry(0.5,0.34,0.16);
  const whG=new THREE.TorusGeometry(0.2,0.05,5,10);
  const fIM=new THREE.InstancedMesh(frameG,std({color:0xffffff,roughness:.5}),N);
  const wIM=new THREE.InstancedMesh(whG,std({color:0x1a1a1a,roughness:.6}),N*2);
  const pal=[0xe74c3c,0x3498db,0xf1c40f,0x2ecc71,0xecf0f1];
  const c=new THREE.Color(); const P=[];
  for(let i=0;i<N;i++){
    P.push({r:rr(0.34,0.86), a0:rnd()*TAU, spin:(rnd()<0.5?1:-1), arc:rr(2.0,3.4), ph:rnd(), col:pal[(rnd()*pal.length)|0]});
    fIM.setColorAt(i,c.set(P[i].col));
  }
  fIM.castShadow=true; ISLE.add(fIM,wIM);
  onTick(t=>{
    for(let i=0;i<N;i++){
      const p=P[i];
      const a=p.a0+p.spin*tri(t)*p.arc;
      const r=coast(a)*p.r;
      const x=Math.cos(a)*r*RX, z=Math.sin(a)*r;
      const gy=Math.max(groundH(x,z),0.4);
      const ang=a+(p.spin>0?Math.PI/2:-Math.PI/2);
      _m.compose(_v1.set(x,gy+0.5,z),_q.setFromEuler(new THREE.Euler(0,ang,0.12*p.spin)),_s.setScalar(1));
      fIM.setMatrixAt(i,_m);
      for(let k=0;k<2;k++){
        const off=(k?0.28:-0.28);
        _m.compose(_v1.set(x+Math.sin(ang)*off, gy+0.22, z+Math.cos(ang)*off),
          _q.setFromEuler(new THREE.Euler(0,ang,Math.PI/2)),_s.setScalar(1));
        wIM.setMatrixAt(i*2+k,_m);
      }
    }
    fIM.instanceMatrix.needsUpdate=true; wIM.instanceMatrix.needsUpdate=true;
  });
})();

/* ---- vehicles on ring roads ---- */
(function vehicles(){
  const N=26;
  const bodyG=new THREE.BoxGeometry(1.5,0.55,0.78);
  const topG=new THREE.BoxGeometry(0.85,0.32,0.72);
  const bIM=new THREE.InstancedMesh(bodyG,std({color:0xffffff,roughness:.35,metalness:.45}),N);
  const tIM=new THREE.InstancedMesh(topG,std({color:0xffffff,roughness:.4}),N);
  const pal=[0x101216,0x101216,0x101216,0x2f7fd0,0xe8e8e8,0xc0392b,0xf39c12,0x16a085];
  const c=new THREE.Color(); const P=[];
  for(let i=0;i<N;i++){
    P.push({r:rr(0.36,0.84), a0:rnd()*TAU, spin:(rnd()<0.5?1:-1), arc:rr(2.6,4.2),
      col:pal[(rnd()*pal.length)|0], bus:rnd()<0.18});
    bIM.setColorAt(i,c.set(P[i].col)); tIM.setColorAt(i,c.set(0x22262c));
  }
  bIM.castShadow=true; ISLE.add(bIM,tIM);
  onTick(t=>{
    for(let i=0;i<N;i++){
      const p=P[i];
      const a=p.a0+p.spin*tri(t)*p.arc;
      const r=coast(a)*p.r;
      const x=Math.cos(a)*r*RX, z=Math.sin(a)*r;
      const gy=Math.max(groundH(x,z),0.4);
      const ang=a+(p.spin>0?Math.PI/2:-Math.PI/2);
      const sc=p.bus?1.5:1;
      _m.compose(_v1.set(x,gy+0.42*sc,z),_q.setFromEuler(new THREE.Euler(0,ang,0)),_s.set(sc,sc,sc));
      bIM.setMatrixAt(i,_m);
      _m.compose(_v1.set(x,gy+0.85*sc,z),_q.setFromEuler(new THREE.Euler(0,ang,0)),_s.set(sc,sc,sc));
      tIM.setMatrixAt(i,_m);
    }
    bIM.instanceMatrix.needsUpdate=true; tIM.instanceMatrix.needsUpdate=true;
  });
})();

/* ---- yakatabune boats on the river ---- */
(function boats(){
  const NB=5;
  for(let i=0;i<NB;i++){
    const g=new THREE.Group();
    const hull=new THREE.Mesh(new THREE.BoxGeometry(4.2,0.7,1.7),MAT.wood);
    hull.position.y=0.35; hull.castShadow=true; g.add(hull);
    const deck=new THREE.Mesh(new THREE.BoxGeometry(3.6,0.16,1.5),std({color:0xc9a26a,roughness:.8}));
    deck.position.y=0.75; g.add(deck);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.12,1.6),std({color:0x8a5a30,roughness:.8}));
    roof.position.y=1.5; roof.castShadow=true; g.add(roof);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const post=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,0.75,5),MAT.darkWood);
      post.position.set(sx*1.4,1.12,sz*0.7); g.add(post);
    }
    for(const sx of [-1.2,0,1.2]){
      const l=new THREE.Mesh(new THREE.SphereGeometry(0.2,8,6),std({color:0xff5a3a,emissive:0xff3a18,emissiveIntensity:1.3}));
      l.scale.y=1.25; l.position.set(sx,1.28,0.85); g.add(l);
      const l2=l.clone(); l2.position.z=-0.85; g.add(l2);
    }
    const off=rnd(), sp=rr(0.5,1.0)*(rnd()<0.5?1:-1), side=rnd()<0.5?1:-1;
    onTick(t=>{
      const s=(cyc(t,Math.max(1,Math.round(sp)),off)*2-1)*52;
      g.position.set(s, 0.12+Math.sin(TAU12*t*3+off*TAU)*0.08, riverZ(s)+side*1.6);
      g.rotation.y = sp>0?0:Math.PI;
      g.rotation.z = Math.sin(TAU12*t*2+off*TAU)*0.03;
    });
    ISLE.add(g);
  }
})();

/* ---- birds / cranes ---- */
(function birds(){
  const N=14;
  const bodyG=new THREE.ConeGeometry(0.16,0.9,5);
  const wingG=new THREE.BoxGeometry(0.9,0.05,0.3);
  const bIM=new THREE.InstancedMesh(bodyG,std({color:0xf2f4f6,roughness:.7}),N);
  const wIM=new THREE.InstancedMesh(wingG,std({color:0xf2f4f6,roughness:.7,side:THREE.DoubleSide}),N*2);
  const P=[];
  for(let i=0;i<N;i++) P.push({r:rr(40,86), h:rr(38,72), a0:rnd()*TAU, spin:(rnd()<0.5?1:-1), arc:rr(1.6,3.0), ph:rnd(), flap:2+((rnd()*3)|0)});
  bIM.castShadow=true; ISLE.add(bIM,wIM);
  onTick(t=>{
    for(let i=0;i<N;i++){
      const p=P[i];
      const a=p.a0+p.spin*tri(t)*p.arc;
      const x=Math.cos(a)*p.r, z=Math.sin(a)*p.r*0.9;
      const y=p.h+Math.sin(TAU12*t*2+p.ph*TAU)*3;
      const ang=a+(p.spin>0?Math.PI/2:-Math.PI/2);
      _m.compose(_v1.set(x,y,z),_q.setFromEuler(new THREE.Euler(0,ang,0)),_s.setScalar(1));
      bIM.setMatrixAt(i,_m);
      const fl=Math.sin(TAU12*t*p.flap+p.ph*TAU)*0.7;
      for(let k=0;k<2;k++){
        const s=k?1:-1;
        _m.compose(_v1.set(x+Math.cos(ang)*s*0.5, y+Math.sin(fl)*0.25, z-Math.sin(ang)*s*0.5),
          _q.setFromEuler(new THREE.Euler(0,ang,s*fl)),_s.setScalar(1));
        wIM.setMatrixAt(i*2+k,_m);
      }
    }
    bIM.instanceMatrix.needsUpdate=true; wIM.instanceMatrix.needsUpdate=true;
  });
})();

/* ---- cherry blossom petals ---- */
(function petals(){
  const N=300;
  const g=new THREE.PlaneGeometry(0.42,0.34);
  const im=new THREE.InstancedMesh(g,std({color:0xffffff,roughness:.8,side:THREE.DoubleSide,transparent:true,opacity:0.95}),N);
  const c=new THREE.Color(); const P=[];
  for(let i=0;i<N;i++){
    P.push({x:rr(-66,66), z:rr(-56,56), y0:rr(8,46), sp:1+((rnd()*2)|0), ph:rnd(), rx:rnd()*3, rz:rnd()*3, sw:1+((rnd()*2)|0)});
    im.setColorAt(i,c.setHex(rnd()<0.75?0xffb3cf:0xfff0f4));
  }
  im.castShadow=false; ISLE.add(im);
  onTick(t=>{
    for(let i=0;i<N;i++){
      const p=P[i];
      const fall=((t/LOOP)*p.sp + p.ph)%1;
      const y=p.y0 - fall*(p.y0+16);
      const drift=Math.sin(TAU12*t*p.sw+p.ph*TAU)*2.2;
      _m.compose(_v1.set(p.x+drift, y, p.z+Math.cos(TAU12*t*p.sw+p.ph*TAU)*1.6),
        _q.setFromEuler(new THREE.Euler(p.rx+Math.sin(TAU12*t+p.ph)*0.9, p.rz+Math.sin(TAU12*t*2+p.ph)*0.7, Math.sin(TAU12*t+p.ph*2)*0.8)),_s.setScalar(1));
      im.setMatrixAt(i,_m);
    }
    im.instanceMatrix.needsUpdate=true;
  });
})();

/* ---- hot air balloons ---- */
(function balloons(){
  const cols=[[0xe8452c,0xf7f9fb],[0xf7f9fb,0xe8452c],[0xe8452c,0xf2c14e]];
  for(let i=0;i<3;i++){
    const g=new THREE.Group();
    g.scale.setScalar(0.5);
    const env=new THREE.Mesh(new THREE.SphereGeometry(3.0,18,14),std({color:cols[i][0],roughness:.6}));
    env.scale.set(1,1.18,1); env.castShadow=true; g.add(env);
    // gores
    for(let k=0;k<8;k++){
      const a=k/8*TAU;
      const st=new THREE.Mesh(new THREE.SphereGeometry(3.02,4,14, a, TAU/8),std({color:cols[i][1],roughness:.6}));
      st.scale.set(1,1.18,1); g.add(st);
    }
    const skirt=new THREE.Mesh(new THREE.ConeGeometry(1.5,1.6,12),std({color:cols[i][0],roughness:.6}));
    skirt.position.y=-3.4; skirt.rotation.x=Math.PI; g.add(skirt);
    const basket=new THREE.Mesh(new THREE.BoxGeometry(1.0,0.8,1.0),MAT.wood);
    basket.position.y=-4.6; basket.castShadow=true; g.add(basket);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const rope=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,1.2,4),MAT.darkWood);
      rope.position.set(sx*0.45,-3.9,sz*0.45); g.add(rope);
    }
    const flame=new THREE.Mesh(new THREE.ConeGeometry(0.3,0.7,8),std({color:0xffb347,emissive:0xff8c1a,emissiveIntensity:2.0}));
    flame.position.y=-3.0; g.add(flame);
    const R=rr(112,140), a0=rnd()*TAU, h=rr(30,58), spin=(rnd()<0.5?1:-1), arc=rr(0.9,1.6);
    onTick(t=>{
      const a=a0+spin*tri(t)*arc;
      g.position.set(Math.cos(a)*R, h+Math.sin(TAU12*t*1+i)*2.2, Math.sin(a)*R*0.92);
      g.rotation.y=a;
      g.rotation.z=Math.sin(TAU12*t+i)*0.03;
      flame.scale.y=0.8+0.4*Math.abs(Math.sin(TAU12*t*6+i));
    });
    ISLE.add(g);
  }
})();

/* ---- voxel clouds ---- */
(function clouds(){
  const g=new THREE.BoxGeometry(1,1,1);
  const clusters=[];
  for(let i=0;i<11;i++){
    const n=4+((rnd()*4)|0);
    const baseA=rnd()*TAU;
    const baseR=rr(96,150);
    const baseY=rr(-46,58);
    for(let k=0;k<n;k++){
      const a=baseA+rr(-0.24,0.24);
      clusters.push({
        x:Math.cos(a)*baseR+rr(-9,9), y:baseY+rr(-2.5,2.5), z:Math.sin(a)*baseR*0.9+rr(-8,8),
        s:rr(3.0,6.2), ph:rnd()
      });
    }
  }
  const im=new THREE.InstancedMesh(g,std({color:0xffffff,roughness:1,transparent:true,opacity:0.9}),clusters.length);
  const c=new THREE.Color();
  clusters.forEach((p,i)=>{ _m.compose(_v1.set(p.x,p.y,p.z),_q.identity(),_s.set(p.s,p.s*0.55,p.s*0.8)); im.setMatrixAt(i,_m);
    c.setScalar(0.95+0.05*rnd()); im.setColorAt(i,c); });
  im.instanceMatrix.needsUpdate=true;
  scene.add(im);
  onTick(t=>{
    clusters.forEach((p,i)=>{
      const dx=Math.sin(TAU12*t+p.ph*TAU)*2.5;
      _m.compose(_v1.set(p.x+dx,p.y+Math.sin(TAU12*t+p.ph)*0.9,p.z),_q.identity(),_s.set(p.s,p.s*0.55,p.s*0.8));
      im.setMatrixAt(i,_m);
    });
    im.instanceMatrix.needsUpdate=true;
  });
})();
