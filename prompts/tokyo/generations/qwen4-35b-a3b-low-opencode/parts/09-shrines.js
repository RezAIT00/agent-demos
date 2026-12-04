/* ============================== SENSO-JI ============================== */
(function sensoji(){
  const g=new THREE.Group();
  const plaza=new THREE.Mesh(new THREE.BoxGeometry(30,0.5,22),MAT.stone);
  plaza.position.y=0.25; plaza.receiveShadow=true; g.add(plaza);
  // approach path
  const path=new THREE.Mesh(new THREE.BoxGeometry(4.2,0.56,20),std({color:0xcfc7b4,roughness:.95}));
  path.position.set(0,0.28,-2); path.receiveShadow=true; g.add(path);

  /* --- Kaminarimon gate with the giant swaying lantern --- */
  const gate=new THREE.Group();
  const bm=new Beams();
  for(const sx of [-1,1]){
    const p=new THREE.Mesh(new THREE.CylinderGeometry(0.85,1.0,7.2,14),MAT.vermil);
    p.position.set(sx*4.2,3.6,0); p.castShadow=true; gate.add(p);
  }
  const lintel=new THREE.Mesh(new THREE.BoxGeometry(11.6,0.9,1.5),MAT.darkWood);
  lintel.position.y=7.3; lintel.castShadow=true; gate.add(lintel);
  const beam2=new THREE.Mesh(new THREE.BoxGeometry(10.4,0.6,1.2),MAT.vermil);
  beam2.position.y=6.3; beam2.castShadow=true; gate.add(beam2);
  const roof=makeRoof(13.5,5.2,2.6,MAT.tile,{k:1.9}); roof.position.y=7.8; gate.add(roof);
  const ridge=new THREE.Mesh(new THREE.BoxGeometry(3.0,0.5,0.7),MAT.black); ridge.position.y=10.3; gate.add(ridge);
  for(const sx of [-1,1]){
    const statue=new THREE.Mesh(new THREE.BoxGeometry(1.5,2.0,1.4),MAT.darkWood);
    statue.position.set(sx*5.6,1.0,1.6); statue.castShadow=true; gate.add(statue);
  }
  // giant lantern
  const lantern=new THREE.Group();
  const lb=new THREE.Mesh(new THREE.SphereGeometry(2.0,20,16),std({map:TEX.lantern,roughness:.6,
    emissive:0xff3a18, emissiveIntensity:0.75, emissiveMap:TEX.lantern}));
  lb.scale.set(1,1.18,1); lb.castShadow=true; lantern.add(lb);
  const capT=new THREE.Mesh(new THREE.CylinderGeometry(0.9,1.0,0.5,16),MAT.black); capT.position.y=2.35; lantern.add(capT);
  const capB=new THREE.Mesh(new THREE.CylinderGeometry(1.0,0.9,0.5,16),MAT.black); capB.position.y=-2.35; lantern.add(capB);
  const rope=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,1.4,6),MAT.darkWood); rope.position.y=3.0; lantern.add(rope);
  lantern.position.set(0,4.6,0);
  gate.add(lantern);
  const lamp=new THREE.PointLight(0xff6a3a,2.6,16,2); lamp.position.set(0,4.6,0); gate.add(lamp);
  onTick(t=>{
    const a=Math.sin(TAU12*t*2)*0.11 + Math.sin(TAU12*t*3+1.0)*0.05;
    lantern.rotation.z=a; lantern.position.x=Math.sin(a)*4.6*0.0 + Math.sin(a)*0.55;
    lamp.position.x=lantern.position.x;
  });
  gate.position.set(0,0,-9.5);
  g.add(gate);

  /* --- five-story pagoda --- */
  const pag=new THREE.Group();
  let y=0;
  const widths=[5.6,5.3,5.0,4.7,4.4];
  for(let i=0;i<5;i++){
    const w=widths[i], hh=2.5;
    const body=new THREE.Mesh(new THREE.BoxGeometry(w*0.82,hh,w*0.82),std({color:0xc0392b,roughness:.6}));
    body.position.y=y+hh*0.5; body.castShadow=true; body.receiveShadow=true; pag.add(body);
    // balcony railing
    const rail=new THREE.Mesh(new THREE.BoxGeometry(w*0.98,0.28,w*0.98),MAT.darkWood);
    rail.position.y=y+hh*0.92; rail.castShadow=true; pag.add(rail);
    const rf=makeRoof(w*1.42,w*1.42,1.5,MAT.tile,{k:1.8}); rf.position.y=y+hh*1.0; pag.add(rf);
    // white wall band + windows
    const band=new THREE.Mesh(new THREE.BoxGeometry(w*0.84,0.5,w*0.84),MAT.cream);
    band.position.y=y+hh*0.28; pag.add(band);
    y+=hh+1.15;
  }
  const spire=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.2,5.5,8),MAT.gold);
  spire.position.y=y+2.2; spire.castShadow=true; pag.add(spire);
  for(let i=0;i<7;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.5-i*0.04,0.07,6,14),MAT.gold);
    ring.rotation.x=Math.PI/2; ring.position.y=y+0.4+i*0.62; pag.add(ring);
  }
  const finial=new THREE.Mesh(new THREE.SphereGeometry(0.32,10,8),MAT.gold); finial.position.y=y+5.0; pag.add(finial);
  const pbase=new THREE.Mesh(new THREE.CylinderGeometry(4.6,5.0,1.0,8),MAT.stone);
  pbase.position.y=0.5; pbase.receiveShadow=true; pbase.castShadow=true; pag.add(pbase);
  pag.position.set(-8.5,0.4,3.0);
  g.add(pag);

  /* --- main hall with sweeping roofs --- */
  const hall=new THREE.Group();
  const hb=new THREE.Mesh(new THREE.BoxGeometry(17,4.2,10),std({color:0xb8452f,roughness:.65}));
  hb.position.y=2.1; hb.castShadow=true; hb.receiveShadow=true; hall.add(hb);
  const plinth=new THREE.Mesh(new THREE.BoxGeometry(18.4,1.0,11.4),MAT.stone);
  plinth.position.y=0.5; plinth.receiveShadow=true; hall.add(plinth);
  const eng=new THREE.Mesh(new THREE.BoxGeometry(19.6,0.3,12.6),MAT.wood);
  eng.position.y=1.05; eng.receiveShadow=true; hall.add(eng);
  const roof1=makeRoof(20.5,13.0,4.4,MAT.tile,{k:1.75}); roof1.position.y=4.3; hall.add(roof1);
  const roof2=makeRoof(13.0,9.0,2.4,MAT.tile,{k:1.75}); roof2.position.y=8.2; hall.add(roof2);
  const ridge1=new THREE.Mesh(new THREE.BoxGeometry(9.0,0.55,0.8),MAT.black); ridge1.position.y=8.6; hall.add(ridge1);
  for(const sx of [-1,1]){
    const shimen=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,3.0,8),MAT.wood);
    shimen.position.set(sx*3.2,2.2,6.0); hall.add(shimen);
    const lant=new THREE.Mesh(new THREE.SphereGeometry(0.62,12,10),std({color:0xffe9b0,emissive:0xffb040,emissiveIntensity:0.9}));
    lant.scale.y=1.3; lant.position.set(sx*6.4,3.2,5.4); hall.add(lant);
  }
  // pillars along the front
  for(let i=-4;i<=4;i++){
    const p=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,4.0,8),MAT.vermil);
    p.position.set(i*1.9,2.0,5.05); p.castShadow=true; hall.add(p);
  }
  hall.position.set(6.5,0.4,3.5);
  g.add(hall);
  // side buildings
  for(const [px,pz,w] of [[-14,-4,6],[13,-6,5.5],[-15,8,5]]){
    const b=new THREE.Group();
    const bb=new THREE.Mesh(new THREE.BoxGeometry(w,2.6,w*0.8),MAT.cream); bb.position.y=1.3; bb.castShadow=true; b.add(bb);
    const rf=makeRoof(w*1.35,w*1.15,1.7,MAT.tile,{k:1.8}); rf.position.y=2.7; b.add(rf);
    b.position.set(px,0.4,pz); g.add(b);
  }
  g.position.set(-28, 4.0, 20);
  g.rotation.y = -0.55;
  g.userData.grounded = 4.0;
  ISLE.add(g);
})();

/* ============================== IMPERIAL PALACE ============================== */
(function palace(){
  const g=new THREE.Group();
  // moat
  const moat=makeWater(42,42,34,34); moat.position.y=-0.55; addWater(moat);
  const bankO=new THREE.Mesh(new THREE.RingGeometry(14,19.5,48,1),std({color:0x8fae5a,roughness:.95}));
  bankO.rotation.x=-Math.PI/2; bankO.position.y=0.5; bankO.receiveShadow=true; g.add(bankO);
  // high stone walls (frustum)
  function stoneWall(w,d,h,tilt){
    const gg=new THREE.CylinderGeometry(1,1.35,1,4,1,true);
    return gg;
  }
  const wallGeo=new THREE.BoxGeometry(1,1,1);
  const walls=new THREE.Group();
  const wallMat=std({map:TEX.stone,roughness:.95,vertexColors:false});
  function wallSeg(w,h,d,x,y,z,ry){
    const geo=new THREE.CylinderGeometry(0.62,1.0,h,4,1);
    geo.rotateY(Math.PI/4);
    geo.scale(w/1.414, 1, d/1.414);
    const m=new THREE.Mesh(geo,wallMat);
    m.position.set(x,y+h*0.5,z); m.rotation.y=ry; m.castShadow=true; m.receiveShadow=true;
    return m;
  }
  const W=24,D=18.5,H=7.0;
  g.add(wallSeg(W,H,2.2, 0,H*0.5, D*0.5, 0));
  g.add(wallSeg(W,H,2.2, 0,H*0.5,-D*0.5, 0));
  g.add(wallSeg(2.2,H,D,  W*0.5,H*0.5,0, 0));
  g.add(wallSeg(2.2,H,D, -W*0.5,H*0.5,0, 0));
  // corner bastions
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const b=new THREE.Mesh(new THREE.CylinderGeometry(3.2,4.2,H*1.05,10),wallMat);
    b.position.set(sx*W*0.5, H*0.52, sz*D*0.5); b.castShadow=true; b.receiveShadow=true; g.add(b);
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.4,0.5,10),MAT.stone);
    cap.position.set(sx*W*0.5,H*1.05,sz*D*0.5); g.add(cap);
  }
  // keep: white walls + tiered grey roofs
  const keep=new THREE.Group();
  const tiers=[[16,11,5.0],[13,9,4.4],[10,7,3.8]];
  let ky=0;
  for(const [w,d,h] of tiers){
    const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),MAT.cream);
    body.position.y=ky+h*0.5; body.castShadow=true; body.receiveShadow=true; keep.add(body);
    const band=new THREE.Mesh(new THREE.BoxGeometry(w*1.02,0.7,d*1.02),std({color:0x2b2f36,roughness:.7}));
    band.position.y=ky+h*0.86; keep.add(band);
    const rf=makeRoof(w*1.3,d*1.34,h*0.62,MAT.tile,{k:1.85}); rf.position.y=ky+h*0.98; keep.add(rf);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const tipM=new THREE.Mesh(new THREE.ConeGeometry(0.4,1.1,4),MAT.black);
      tipM.position.set(sx*w*0.62, ky+h*1.02, sz*d*0.64); keep.add(tipM);
    }
    ky+=h*0.72;
  }
  const topRidge=new THREE.Mesh(new THREE.BoxGeometry(4.5,0.6,0.8),MAT.black); topRidge.position.y=ky+2.6; keep.add(topRidge);
  for(const sx of [-1,1]){
    const onigawara=new THREE.Mesh(new THREE.TorusGeometry(0.5,0.18,6,10,Math.PI),MAT.gold);
    onigawara.position.set(sx*2.2,ky+2.9,0); onigawara.rotation.y=Math.PI/2; keep.add(onigawara);
  }
  keep.position.y=H*0.9;
  g.add(keep);
  // Nijubashi double bridge (two arched orange bridges)
  const b1=archedBridge(11,2.6,MAT.vermil,2.6); b1.position.set(-4.5,0.4,D*0.5+3.0); b1.rotation.y=Math.PI/2; g.add(b1);
  const b2=archedBridge(9,2.2,MAT.vermil,2.4); b2.position.set(3.5,0.4,D*0.5+3.0); b2.rotation.y=Math.PI/2; g.add(b2);
  for(const sx of [-1,1]){
    const stone=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.6,3.2),MAT.stone);
    stone.position.set(sx*7.5,0.8,D*0.5+3.0); stone.castShadow=true; g.add(stone);
  }
  g.position.set(24, 4.4, -14);
  g.rotation.y=-0.35;
  g.userData.grounded = 4.4;
  ISLE.add(g);
})();

/* ============================== RAINBOW BRIDGE ============================== */
(function rainbowBridge(){
  const g=new THREE.Group();
  const span=30, deckY=5.2, halfSpan=15;
  const deck=new THREE.Mesh(new THREE.BoxGeometry(span*2.2,0.7,5.2),std({color:0xeef2f6,roughness:.5}));
  deck.position.y=deckY; deck.castShadow=true; deck.receiveShadow=true; g.add(deck);
  const railM=std({color:0xdfe6ee,roughness:.5});
  for(const sz of [-1,1]){
    const r=new THREE.Mesh(new THREE.BoxGeometry(span*2.2,0.5,0.28),railM);
    r.position.set(0,deckY+0.75,sz*2.5); r.castShadow=true; g.add(r);
    const girder=new THREE.Mesh(new THREE.BoxGeometry(span*2.2,0.9,0.4),std({color:0x2f6fb0,roughness:.5}));
    girder.position.set(0,deckY-0.6,sz*2.2); g.add(girder);
  }
  // towers
  for(const sx of [-1,1]){
    const t=new THREE.Group();
    for(const sz of [-1,1]){
      const leg=new THREE.Mesh(new THREE.BoxGeometry(1.5,deckY+13,1.5),std({color:0xf2f5f8,roughness:.45}));
      leg.position.set(0,(deckY+13)*0.5-1.5,sz*3.0); leg.castShadow=true; t.add(leg);
    }
    for(const yy of [deckY+3, deckY+8.5, deckY+12]){
      const cross=new THREE.Mesh(new THREE.BoxGeometry(1.2,1.1,7.4),std({color:0xf2f5f8,roughness:.45}));
      cross.position.y=yy; cross.castShadow=true; t.add(cross);
    }
    t.position.x=sx*halfSpan; g.add(t);
  }
  // main cables (catenary) + hangers
  const cablePts=[];
  for(let i=0;i<=40;i++){
    const t=i/40, x=(t-0.5)*span*2;
    const ax=Math.abs(x)/halfSpan;
    const y = ax<=1 ? (deckY+12.6) - (12.6-  (deckY+1.2))*(1-ax*ax) : (deckY+12.6) - (deckY+11.0)*Math.pow((ax-1)/0.9,2);
    cablePts.push(new THREE.Vector3(x,y,0));
  }
  const bm=new Beams();
  for(const sz of [-1,1]){
    const pts=cablePts.map(p=>new THREE.Vector3(p.x,p.y,sz*3.0));
    for(let i=0;i<pts.length-1;i++) bm.add(pts[i],pts[i+1],0.34,0.34,0xf6f8fb);
    for(let i=2;i<pts.length-2;i+=3){
      bm.add(new THREE.Vector3(pts[i].x,deckY+0.4,pts[i].z), pts[i], 0.14,0.14,0xdfe6ee);
    }
  }
  g.add(bm.build(std({color:0xffffff,roughness:.4,metalness:.2})));
  // piers into the water
  for(const sx of [-1,1]){
    const pier=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.8,deckY+2,12),std({color:0xd8dee6,roughness:.6}));
    pier.position.set(sx*halfSpan,(deckY+2)*0.5-1.5,0); pier.castShadow=true; g.add(pier);
  }
  g.position.set(12, 0.2, riverZ(12));
  g.rotation.y = Math.PI/2;   // span across the river (z direction)
  ISLE.add(g);
})();

/* ============================== MEIJI SHRINE ============================== */
(function meiji(){
  const g=new THREE.Group();
  const ground=new THREE.Mesh(new THREE.CylinderGeometry(17,17.5,0.7,32),std({color:0x5d8a3e,roughness:.95}));
  ground.position.y=0.3; ground.receiveShadow=true; g.add(ground);
  const t=torii(13.5, std({color:0x8a5a34,roughness:.7}), MAT.black);
  t.position.set(0,0.6,-11); g.add(t);
  // gravel approach
  const grav=new THREE.Mesh(new THREE.BoxGeometry(6,0.72,22),MAT.gravel);
  grav.position.set(0,0.36,-2); grav.receiveShadow=true; g.add(grav);
  // honden
  const hall=new THREE.Group();
  const hb=new THREE.Mesh(new THREE.BoxGeometry(11,3.4,7),std({color:0x7a5638,roughness:.8}));
  hb.position.y=1.7; hb.castShadow=true; hall.add(hb);
  const roof=makeRoof(14,10,4.2,std({map:TEX.roofTile,color:0x8fa07a,roughness:.85}),{k:1.7});
  roof.position.y=3.5; hall.add(roof);
  const roof2=makeRoof(14,5.0,2.0,std({map:TEX.roofTile,color:0x8fa07a,roughness:.85}),{k:1.7});
  roof2.position.y=6.4; hall.add(roof2);
  for(let i=-3;i<=3;i++){
    const p=new THREE.Mesh(new THREE.CylinderGeometry(0.26,0.26,3.2,8),std({color:0x8a5a34}));
    p.position.set(i*1.6,1.6,3.6); hall.add(p);
  }
  hall.position.set(0,0.6,7); g.add(hall);
  // dense forest ring
  const fg=new THREE.Group();
  for(let i=0;i<70;i++){
    const a=rnd()*TAU, r=rr(9,19);
    const x=Math.cos(a)*r, z=Math.sin(a)*r;
    if(Math.abs(x)<4 && z<2) continue;             // keep the approach clear
    const s=rr(2.2,4.0);
    const tr=rnd()<0.5?pineTree(s):pineTree(s);
    tr.position.set(x,0.5,z); fg.add(tr);
  }
  // a few broadleaf accents
  for(let i=0;i<18;i++){
    const a=rnd()*TAU, r=rr(10,18);
    const x=Math.cos(a)*r, z=Math.sin(a)*r;
    if(Math.abs(x)<4.5 && z<3) continue;
    const c=pineTree(rr(2.6,4.2)); c.position.set(x,0.5,z); fg.add(c);
  }
  g.add(fg);
  // stone lanterns along the path
  for(const sz of [-1,1])for(let i=0;i<3;i++){
    const l=stoneLantern(1.5); l.position.set(sz*3.6,0.6,-8+i*5); g.add(l);
  }
  g.position.set(30, 4.2, 22);
  g.userData.grounded = 4.2;
  ISLE.add(g);
})();

