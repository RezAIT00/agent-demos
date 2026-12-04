/* ---- shared small props used on islets, parks and landmarks ---- */
function archedBridge(span, rise, mat, width=2.2){
  const g=new THREE.Group();
  const N=16;
  for(let i=0;i<N;i++){
    const t0=i/N, t1=(i+1)/N;
    const y0=Math.sin(t0*Math.PI)*rise, y1=Math.sin(t1*Math.PI)*rise;
    const x0=(t0-0.5)*span, x1=(t1-0.5)*span;
    const b=new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1-x0)+0.12, 0.28, width), mat);
    b.position.set((x0+x1)/2, (y0+y1)/2, 0);
    b.rotation.z=Math.atan2(y1-y0, x1-x0);
    b.castShadow=true; b.receiveShadow=true; g.add(b);
  }
  for(const sz of [-1,1]){
    for(let i=0;i<N;i+=2){
      const t0=i/N,t1=(i+1)/N;
      const y0=Math.sin(t0*Math.PI)*rise, y1=Math.sin(t1*Math.PI)*rise;
      const x0=(t0-0.5)*span, x1=(t1-0.5)*span;
      const r=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.9,0.14),mat);
      r.position.set((x0+x1)/2,(y0+y1)/2+0.5,sz*width*0.5); r.castShadow=true; g.add(r);
      const rail=new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1-x0)+0.1,0.12,0.14),mat);
      rail.position.set((x0+x1)/2,(y0+y1)/2+0.95,sz*width*0.5);
      rail.rotation.z=Math.atan2(y1-y0,x1-x0); rail.castShadow=true; g.add(rail);
    }
  }
  return g;
}
function koiPond(r){
  const g=new THREE.Group();
  const w=makeWater(r*2.4, r*2.4, 14, 14); w.position.y=0.02; addWater(w);
  const bank=new THREE.Mesh(new THREE.TorusGeometry(r*0.98, r*0.16, 6, 28), MAT.stone);
  bank.rotation.x=Math.PI/2; bank.position.y=0.16; bank.castShadow=true; bank.receiveShadow=true;
  g.add(bank);
  for(let i=0;i<7;i++){
    const a=rnd()*TAU, d=r*rr(0.5,0.9);
    const rk=new THREE.Mesh(new THREE.IcosahedronGeometry(rr(0.3,0.7),0), MAT.stone);
    rk.position.set(Math.cos(a)*d,0.2,Math.sin(a)*d); rk.rotation.set(rnd()*3,rnd()*3,rnd()*3);
    rk.castShadow=true; g.add(rk);
  }
  return g;
}
function vendingMachine(h=2.6){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.BoxGeometry(h*0.52,h,h*0.4),std({map:TEX.vending,roughness:.4,
    emissive:0x223344, emissiveIntensity:.55, emissiveMap:TEX.vending}));
  body.position.y=h*0.5; body.castShadow=true; body.receiveShadow=true; g.add(body);
  const glow=new THREE.PointLight(0x88ddff, 2.2, h*4, 2); glow.position.set(0,h*0.6,h*0.3); g.add(glow);
  return g;
}
function teaHouse(s=1){
  const g=new THREE.Group();
  const base=new THREE.Mesh(new THREE.BoxGeometry(s*2.6,s*0.3,s*2.2),MAT.stone);
  base.position.y=s*0.15; base.receiveShadow=true; base.castShadow=true; g.add(base);
  const walls=new THREE.Mesh(new THREE.BoxGeometry(s*2.2,s*1.3,s*1.8),MAT.cream);
  walls.position.y=s*0.95; walls.castShadow=true; walls.receiveShadow=true; g.add(walls);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const p=new THREE.Mesh(new THREE.CylinderGeometry(s*0.09,s*0.09,s*1.3,6),MAT.darkWood);
    p.position.set(sx*s*1.05,s*0.95,sz*s*0.85); p.castShadow=true; g.add(p);
  }
  const engawa=new THREE.Mesh(new THREE.BoxGeometry(s*3.1,s*0.12,s*2.7),MAT.wood);
  engawa.position.y=s*0.34; engawa.receiveShadow=true; g.add(engawa);
  const roof=makeRoof(s*3.6,s*3.2,s*1.15,MAT.tile,{k:1.9});
  roof.position.y=s*1.6; g.add(roof);
  const ridge=new THREE.Mesh(new THREE.BoxGeometry(s*1.2,s*0.16,s*0.2),MAT.black);
  ridge.position.y=s*2.72; g.add(ridge);
  for(const sx of [-1,1]){
    const lant=new THREE.Mesh(new THREE.SphereGeometry(s*0.22,10,8),MAT.emitRed);
    lant.scale.y=1.3; lant.position.set(sx*s*1.25,s*1.35,s*1.0); g.add(lant);
  }
  return g;
}
function bonsaiPine(s=1){
  const g=new THREE.Group();
  const pot=new THREE.Mesh(new THREE.CylinderGeometry(s*0.75,s*0.6,s*0.4,10),std({color:0x4a3a52,roughness:.6}));
  pot.position.y=s*0.2; pot.castShadow=true; g.add(pot);
  const soil=new THREE.Mesh(new THREE.CylinderGeometry(s*0.7,s*0.7,s*0.1,10),std({color:0x4a3b2c,roughness:1}));
  soil.position.y=s*0.42; g.add(soil);
  let px=0,pz=0,py=s*0.45;
  const pts=[new THREE.Vector3(0,s*0.45,0)];
  for(let i=0;i<5;i++){
    px+=rr(-0.16,0.2)*s; pz+=rr(-0.14,0.14)*s; py+=s*rr(0.3,0.44);
    pts.push(new THREE.Vector3(px,py,pz));
  }
  const bm=new Beams();
  for(let i=0;i<pts.length-1;i++) bm.add(pts[i],pts[i+1], s*(0.20-i*0.028), s*(0.20-i*0.028), 0x6b4a30);
  g.add(bm.build(std({color:0xffffff,roughness:.9})));
  for(let i=1;i<pts.length;i++){
    const p=pts[i];
    const n=2+((rnd()*2)|0);
    for(let k=0;k<n;k++){
      const pad=new THREE.Mesh(new THREE.IcosahedronGeometry(s*rr(0.3,0.5),0), k%2?MAT.pine:MAT.pineDk);
      pad.position.set(p.x+rr(-s*0.3,s*0.3), p.y+s*0.1, p.z+rr(-s*0.3,s*0.3));
      pad.scale.y=0.55; pad.castShadow=true; g.add(pad);
    }
  }
  return g;
}
/* ---- place the six islets ---- */
placeIslet(0.35, 64, 6.5, (g)=>{ const t=torii(6.0,MAT.vermil,MAT.black); t.position.y=0.6; g.add(t);
  for(let i=0;i<4;i++){const c=cherryTree(rr(1.4,2.0)); c.position.set(rr(-4,4),0.6,rr(-4,4)); g.add(c);} });
placeIslet(1.42, 61, 6.0, (g)=>{ const l=stoneLantern(2.6); l.position.y=0.6; g.add(l);
  for(let i=0;i<5;i++){const p=pineTree(rr(1.3,1.9)); p.position.set(rr(-3.5,3.5),0.6,rr(-3.5,3.5)); g.add(p);} });
placeIslet(2.35, 66, 7.0, (g)=>{
  const pond=koiPond(3.0); pond.position.set(-1.0,0.55,0.6); g.add(pond);
  const br=archedBridge(6.0,1.7,MAT.vermil,1.8); br.position.set(-1.0,0.6,0.6); br.rotation.y=Math.PI/2; g.add(br);
  const c=cherryTree(1.9); c.position.set(3.4,0.6,-2.6); g.add(c);
  const l=stoneLantern(1.5); l.position.set(3.6,0.6,2.6); g.add(l);
});
placeIslet(3.30, 62, 6.0, (g)=>{
  const v=vendingMachine(3.4); v.position.set(0,0.6,0); g.add(v);
  for(let i=0;i<3;i++){const c=cherryTree(rr(1.2,1.7)); c.position.set(rr(-3.5,3.5),0.6,rr(-3.5,3.5)); g.add(c);}
});
placeIslet(4.30, 65, 6.5, (g)=>{ const b=bonsaiPine(2.4); b.position.y=0.6; g.add(b);
  const l=stoneLantern(1.6); l.position.set(2.8,0.6,1.4); g.add(l); });
placeIslet(5.42, 63, 7.0, (g)=>{
  const h=teaHouse(1.5); h.position.set(0,0.6,0); g.add(h);
  waterfall(3.0, 0.6, 18, 6.4, 0, 0, 0.7);
  const c=cherryTree(1.7); c.position.set(-3.6,0.6,2.4); g.add(c);
});

