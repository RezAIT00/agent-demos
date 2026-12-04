/* ============================================================
   Waterfalls off the island edges + mist
   ============================================================ */
const fallMats = [];
function makeWaterfall(x, z, topY, width, drop, seed){
  const g = new THREE.Group();
  const n = Math.ceil(drop/0.8);
  for (let s=0;s<n;s++){
    const t = s/n;
    const w = width*lerp(1.0, 1.55, t) * (0.85+0.3*hash2(seed,s));
    const m = new THREE.MeshStandardMaterial({ color:0x9fe8f2, roughness:0.2, transparent:true, opacity:0.85 - t*0.35, emissive:0x2a6a72, emissiveIntensity:0.25 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, width*0.34), m);
    b.position.set(rr(-0.3,0.3), topY - s*0.8 - 0.4, rr(-0.25,0.25));
    g.add(b);
    fallMats.push({ m, seed: seed*7+s, base: m.opacity });
  }
  /* foam at bottom */
  for (let i=0;i<9;i++){
    const fm = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:1, transparent:true, opacity:0.8 });
    const f = new THREE.Mesh(new THREE.BoxGeometry(rr(0.8,2.2),rr(0.5,1.1),rr(0.8,2.0)), fm);
    f.position.set(rr(-width, width), topY-drop+rr(-0.5,1.2), rr(-width*0.7,width*0.7));
    g.add(f);
    fallMats.push({ m: fm, seed: seed*11+i, base:0.8, foam:true });
  }
  g.position.set(x, 0, z);
  island.add(g);
  return g;
}
/* two big ones where the river meets the coast + smaller rim falls */
{
  /* find river exit points */
  let zE = COAST.b*0.98, zW = -COAST.b*0.98;
  /* push out slightly past the coast so it pours off */
  const [sx, sz] = [riverX(zE), zE];
  makeWaterfall(sx*1.02, sz*1.02, 0.4, 6.5, 24, 1);
  makeWaterfall(riverX(zW)*1.02, zW*1.02, 0.4, 6.5, 24, 2);
  for (const th of [0.7, 2.4, 3.9, 5.3]){
    const [px,pz] = coastPoint(th, 1.005);
    makeWaterfall(px, pz, terrainH(px*0.97,pz*0.97)-1.0, rr(1.6,2.6), rr(10,16), th*10);
  }
}
/* mist puffs at the bottom of each fall (animated) */
const mists = [];
{
  const mm = new THREE.MeshStandardMaterial({ color:0xeef8ff, transparent:true, opacity:0.5, roughness:1 });
  for (let i=0;i<40;i++){
    const th = [0, Math.PI, 0.7, 2.4, 3.9, 5.3][i%6];
    let px, pz, py;
    if (i<12){ const s = i<6?1:-1; px = riverX(s*COAST.b*0.98)*1.02; pz = s*COAST.b*0.98*1.02; py = -23+rr(0,4); }
    else { const [a,b] = coastPoint(th,1.0); px=a; pz=b; py = -rr(9,15); }
    const puff = new THREE.Mesh(new THREE.BoxGeometry(rr(1.5,3.5),rr(1,2),rr(1.5,3.5)), mm.clone());
    puff.position.set(px+rr(-2,2), py, pz+rr(-2,2));
    island.add(puff);
    mists.push({ mesh: puff, i });
  }
}

/* ============================================================
   Floating islets (6) with props, gentle bobbing
   ============================================================ */
const islets = [];
function makeIslet(angle, dist, scale, prop){
  const g = new THREE.Group();
  const B = new Batch();
  const cell = 1.15*scale;
  const R = 6.2*scale;
  const STRATA = [0x4a4644, 0x6b4a36, 0x8a5a3a, 0xb08a5a, 0x5c534c];
  for (let ix=-5;ix<=5;ix++) for (let iz=-5;iz<=5;iz++){
    const x = ix*cell + (hash2(ix,iz)-0.5)*0.4;
    const z = iz*cell + (hash2(iz,ix)-0.5)*0.4;
    const nr = Math.hypot(x/(R*1.05), z/(R*0.95));
    if (nr>1) continue;
    const hTop = 0.8*scale + hash2(ix*3,iz*5)*0.5;
    const depth = lerp(9,3.2*scale, nr) * (0.8+0.4*hash2(ix*5,iz*11));
    const steps = Math.ceil(depth/1.1);
    for (let s=0;s<steps;s++){
      B.add('std', STRATA[(Math.floor(hash2(ix*7,iz*9)*5)+s*2)%5], x, hTop-(s+0.5)*(depth/steps), z, cell*0.98, depth/steps*1.1, cell*0.98);
    }
    B.add('std', 0x55a03c, x, hTop+0.3, z, cell*1.02, 0.8, cell*1.02);
  }
  /* stalactite */
  for (let s=0;s<3;s++) B.add('std', STRATA[s%5], rr(-1,1), -9*scale-s*1.8, rr(-1,1), lerp(2.4,0.8,s/3)*scale, 2.1, lerp(2.4,0.8,s/3)*scale);
  B.build(g);
  prop(g, scale);
  const px = Math.cos(angle)*COAST.a*dist, pz = Math.sin(angle)*COAST.b*dist;
  g.position.set(px, rr(-8,10), pz);
  scene.add(g);
  islets.push({ g, baseY: g.position.y, ph: rr(0,TAU) });
  return g;
}
/* prop builders */
function propTorii(g,s){
  const B = new Batch();
  const red = 0xd8342a;
  B.add('std', red, -1.6*s, 1.6*s, 0, 0.7*s, 4.6*s, 0.7*s);
  B.add('std', red,  1.6*s, 1.6*s, 0, 0.7*s, 4.6*s, 0.7*s);
  B.add('std', red, 0, 3.9*s, 0, 5.4*s, 0.55*s, 0.8*s);
  B.add('std', 0x2a2a2a, 0, 4.25*s, 0, 5.8*s, 0.35*s, 0.95*s);
  B.add('std', red, 0, 3.1*s, 0, 4.4*s, 0.4*s, 0.6*s);
  B.build(g);
  g.children[g.children.length-1].position.y = 0.9*s;
}
function propLantern(g,s){
  const B = new Batch();
  const st = 0x9aa0a2;
  B.add('std', st, 0, 1.0*s, 0, 0.7*s, 1.6*s, 0.7*s);
  B.add('std', st, 0, 2.0*s, 0, 1.2*s, 0.5*s, 1.2*s);
  B.add('glow', 0xffd98a, 0, 2.65*s, 0, 0.8*s, 0.8*s, 0.8*s);
  B.add('std', st, 0, 3.25*s, 0, 1.35*s, 0.4*s, 1.35*s);
  B.add('std', st, 0, 3.6*s, 0, 0.5*s, 0.45*s, 0.5*s);
  B.build(g);
  g.children[g.children.length-1].position.y = 0.9*s;
}
function propKoiBridge(g,s){
  const B = new Batch();
  B.add('std', 0x2fb8c9, 0, 0.95*s, 0, 5.2*s, 0.35*s, 3.4*s);          // pond
  B.add('std', 0xd8342a, 0, 1.5*s, 0, 1.0*s, 0.5*s, 4.4*s);            // arch deck
  B.add('std', 0xd8342a, 0, 1.9*s, -1.8*s, 1.0*s, 0.9*s, 0.35*s);
  B.add('std', 0xd8342a, 0, 1.9*s,  1.8*s, 1.0*s, 0.9*s, 0.35*s);
  for (const zz of [-1.9,1.9]) B.add('std', 0xd8342a, 0, 1.35*s, zz*s/s, 1.15*s, 0.75*s, 0.3*s);
  B.add('std', 0xff8c42, 0.8*s, 1.15*s, 0.6*s, 0.5*s, 0.25*s, 0.5*s);  // koi
  B.add('std', 0xff8c42, -0.7*s, 1.15*s, -0.8*s, 0.5*s, 0.25*s, 0.5*s);
  B.build(g);
  g.children[g.children.length-1].position.y = 0.9*s;
}
function propVending(g,s){
  const B = new Batch();
  B.add('glow', 0xff4757, 0, 2.4*s, 0, 2.0*s, 3.0*s, 1.4*s);           // glowing red body
  B.add('glow', 0xfff6d8, 0, 2.9*s, 0.72*s, 1.5*s, 1.4*s, 0.06*s);     // light panel
  B.add('std', 0x333333, 0, 1.15*s, 0.7*s, 1.6*s, 0.5*s, 0.1*s);       // slot
  B.build(g);
  g.children[g.children.length-1].position.y = 0.9*s;
}
function propBonsai(g,s){
  const B = new Batch();
  B.add('std', 0x8a5a3a, 0, 1.3*s, 0, 2.6*s, 0.8*s, 2.0*s);            // pot
  B.add('std', 0x6a4a30, 0, 2.2*s, 0, 0.5*s, 1.6*s, 0.5*s);            // trunk
  B.add('std', 0x2e6b34, -0.7*s, 3.1*s, 0.2*s, 1.8*s, 0.9*s, 1.5*s);   // foliage pads
  B.add('std', 0x3a7d40, 0.8*s, 3.6*s, -0.2*s, 1.5*s, 0.8*s, 1.3*s);
  B.add('std', 0x2e6b34, 0.1*s, 4.2*s, 0.1*s, 1.2*s, 0.7*s, 1.1*s);
  B.build(g);
  g.children[g.children.length-1].position.y = 0.9*s;
}
function propTeaHouse(g,s){
  const B = new Batch();
  B.add('std', 0x8a6a48, 0, 2.1*s, 0, 3.4*s, 2.4*s, 3.0*s);            // walls
  B.add('std', 0x5a4632, 0, 3.45*s, 0, 4.6*s, 0.5*s, 4.2*s);           // curved roof slab 1
  B.add('std', 0x5a4632, 0, 3.9*s, 0, 3.2*s, 0.45*s, 2.9*s);           // roof slab 2
  B.add('std', 0x6a5238, 0, 4.25*s, 0, 1.6*s, 0.4*s, 1.5*s);           // roof top
  B.add('std', 0xf5ead0, 0, 2.1*s, 1.53*s, 2.6*s, 1.6*s, 0.08*s);      // shoji wall
  B.add('std', 0x6a4a30, 0, 0.95*s, 0, 4.0*s, 0.35*s, 3.6*s);          // deck
  B.build(g);
  g.children[g.children.length-1].position.y = 0.9*s;
}
function propMiniFall(g,s){
  propKoiBridge(g, s*0.8);
  const B = new Batch();
  for (let k=0;k<10;k++){
    const m = new THREE.MeshStandardMaterial({ color:0x9fe8f2, roughness:0.2, transparent:true, opacity:0.8 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1*s, 0.9, 0.5*s), m);
    b.position.set(2.8*s, -0.5-k*0.85, 2.2*s);
    g.add(b);
    fallMats.push({ m, seed: 50+k, base:0.8 });
  }
  B.build(g);
}
makeIslet(0.5, 1.55, 1.0, propTorii);
makeIslet(1.6, 1.75, 0.9, propLantern);
makeIslet(2.7, 1.6, 1.05, propKoiBridge);
makeIslet(3.9, 1.7, 0.9, propVending);
makeIslet(4.9, 1.6, 0.95, propBonsai);
makeIslet(5.9, 1.8, 1.0, propTeaHouse);
makeIslet(2.15, 1.95, 0.8, propMiniFall);
