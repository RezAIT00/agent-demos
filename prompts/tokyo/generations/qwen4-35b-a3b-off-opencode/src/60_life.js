/* ============================================================
   Moving life: cars, boats, balloons, birds, petals, clouds, cyclists
   ============================================================ */
/* --- cars: black taxis + small buses on ring roads --- */
const cars = [];
{
  const roadB = new Batch();
  const roadCurve = (()=> {
    const pts = [];
    for (let i=0;i<22;i++){
      const a = i/22*TAU;
      const [px,pz] = coastPoint(a, 0.55);
      pts.push(new THREE.Vector3(px, 0, pz));
    }
    return new THREE.CatmullRomCurve3(pts, true);
  })();
  for (let i=0;i<60;i++){
    const p = roadCurve.getPointAt(i/60);
    roadB.add('std', 0x4a4d52, p.x, terrainH(p.x,p.z)+0.07, p.z, 2.6, 0.18, 1.9);
  }
  roadB.build(island);
  const carGroup = new THREE.Group();
  island.add(carGroup);
  const CB = new Batch();
  for (let i=0;i<26;i++){
    const bus = i%5===0;
    const col = bus? 0x2d8a4a : 0x17181c;
    CB.add('std', col, 0, 0, 0, bus?1.5:1.3, bus?1.5:0.95, bus?4.6:2.6);
    CB.add('std', 0x22303c, 0, bus?0.45:0.35, bus?0:0.2, bus?1.54:1.1, 0.55, bus?3.6:1.4);
    if (!bus) CB.add('std', 0xffd050, 0, 0.62, 0, 0.9, 0.3, 1.0);   // taxi sign
  }
  CB.build(carGroup);
  /* each car gets its own mesh clone? No — build one template mesh per car type via group of instances is complex;
     instead create individual small groups */
  carGroup.clear();
  for (let i=0;i<26;i++){
    const bus = i%5===0;
    const g = new THREE.Group();
    const col = bus? 0x2d8a4a : 0x17181c;
    const body = box(g, col, 0, bus?0.75:0.5, 0, bus?1.5:1.3, bus?1.4:0.9, bus?4.4:2.5);
    box(g, 0x22303c, 0, bus?0.95:0.72, bus?0:0.15, bus?1.54:1.12, 0.5, bus?3.4:1.5, {shadow:false});
    if (!bus) box(g, 0xffd050, 0, 1.05, 0, 0.85, 0.28, 0.9, {shadow:false});
    for (const [wx,wz] of [[-0.65,0.9],[0.65,0.9],[-0.65,-0.9],[0.65,-0.9]]){
      box(g, 0x0a0a0a, wx*(bus?1.1:1), 0.24, wz*(bus?1.9:1), 0.24, 0.42, 0.42, {shadow:false});
    }
    carGroup.add(g);
    cars.push({ g, u: i/26 + hash1(i*3.7)*0.02, speed: 1, curve: roadCurve });
  }
}
function poseCars(t){
  for (const c of cars){
    const u = mod1(c.u + t/T * 2 * (c.speed));   // 2 laps per loop
    const p = c.curve.getPointAt(u);
    const tan = c.curve.getTangentAt(u);
    const side = 0.75;
    const nx = -tan.z, nz = tan.x;
    c.g.position.set(p.x + nx*side, terrainH(p.x,p.z)+0.16, p.z + nz*side);
    c.g.rotation.y = Math.atan2(tan.x, tan.z);
  }
}

/* --- yakatabune boats on the river --- */
const boats = [];
{
  for (let i=0;i<5;i++){
    const g = new THREE.Group();
    const B = new Batch();
    B.add('std', 0x7a5a38, 0, 0.35, 0, 1.7, 0.7, 4.6);
    B.add('std', 0x5c4228, 0, 0.1, 0, 1.9, 0.35, 5.0);
    B.add('std', 0xf0e6cc, 0, 1.05, -0.4, 1.5, 1.0, 2.8);     // cabin
    B.add('std', 0x4a3a28, 0, 1.62, -0.4, 1.8, 0.22, 3.2);    // roof
    B.add('glow', 0xff5a3a, 0, 1.35, 1.5, 0.55, 0.7, 0.55);   // red lantern
    B.add('std', 0x2a2a2a, 0, 1.8, 1.5, 0.08, 0.5, 0.08);
    B.build(g);
    island.add(g);
    boats.push({ g, z0: rr(-30,28), speed: rr(0.7,1.3)*(i%2?1:-1), ph: rr(0,TAU) });
  }
}
function poseBoats(t){
  for (const b of boats){
    const z = mod1(b.z0/70 + t/T * b.speed * 2) * 70 - 35;
    const x = riverX(z);
    b.g.position.set(x, 0.12 + Math.sin(LP(t)*4+b.ph)*0.08, z);
    b.g.rotation.y = b.speed>0 ? 0.06 : Math.PI+0.06;
    b.g.rotation.z = Math.sin(LP(t)*5+b.ph)*0.03;
  }
}

/* --- hot-air balloons (3) + voxel clouds --- */
const balloons = [];
{
  for (let i=0;i<3;i++){
    const g = new THREE.Group();
    const B = new Batch();
    /* envelope: stacked square rings alternating red/white, voxel style */
    const layers = [
      [ 0.9, -3.2], [2.2, -2.2], [3.1, -0.9], [3.5, 0.5], [3.3, 1.9], [2.6, 3.1], [1.5, 4.0],
    ];
    for (let r=0;r<layers.length;r++){
      const [rad, y] = layers[r];
      const col = r%2 ? 0xf5f2ea : 0xd8342a;
      const n = Math.max(4, Math.round(rad*2.2));
      for (let k=0;k<n;k++){
        const a = k/n*TAU;
        B.add('std', col, Math.cos(a)*rad, y, Math.sin(a)*rad, rad*0.75, 1.5, rad*0.75, -a);
      }
    }
    B.add('std', 0xd8342a, 0, 4.6, 0, 1.8, 0.9, 1.8);
    B.add('std', 0x8a6a48, 0, -0.4, 0, 1.15, 0.9, 1.15);       // basket
    B.add('std', 0x6a4a30, -0.5, 0.5, 0, 0.08, 1.6, 0.08);
    B.add('std', 0x6a4a30, 0.5, 0.5, 0, 0.08, 1.6, 0.08);
    B.add('glow', 0xffa040, 0, 0.9, 0, 0.35, 0.4, 0.35);       // burner flame
    B.build(g);
    island.add(g);
    balloons.push({ g, a0: i/3*TAU + 0.9, r0: rr(112,132), y0: rr(34,50), ph: rr(0,TAU) });
  }
}
function poseBalloons(t){
  for (const b of balloons){
    const ang = b.a0 + Math.sin(LP(t)+b.ph)*0.3 + LP(t)*0.5;
    b.g.position.set(Math.cos(ang)*b.r0, b.y0 + Math.sin(LP(t)*2+b.ph)*1.2, Math.sin(ang)*b.r0*0.9);
    b.g.rotation.y = LP(t)*0.5 + b.ph;
  }
}
const clouds = [];
{
  for (let i=0;i<10;i++){
    const g = new THREE.Group();
    const B = new Batch();
    const n = ri(4,7);
    for (let k=0;k<n;k++){
      B.add('basic', 0xfdfefe, rr(-4,4), rr(-0.8,0.8), rr(-2.5,2.5), rr(2.5,5.5), rr(1.4,2.4), rr(2,4));
    }
    B.build(g);
    g.traverse(o=>{ if(o.isMesh){ o.castShadow=false; o.receiveShadow=false; } });
    const a = rr(0,TAU), r = rr(95,150);
    g.position.set(Math.cos(a)*r, rr(-15, 42), Math.sin(a)*r*0.85);
    scene.add(g);
    clouds.push({ g, x0: g.position.x, z0: g.position.z, ph: rr(0,TAU) });
  }
}
function poseClouds(t){
  for (const c of clouds){
    c.g.position.x = c.x0 + Math.sin(LP(t)+c.ph)*3;
    c.g.position.y += 0; 
  }
}

/* --- birds (crows/cranes): simple V flaps circling --- */
const birds = [];
{
  for (let i=0;i<12;i++){
    const g = new THREE.Group();
    const white = i%3===0;
    const body = box(g, white?0xf0f0f0:0x1a1a1e, 0,0,0, 0.5,0.35,1.4, {shadow:false});
    const wl = box(g, white?0xe8e8e8:0x26262c, -0.8,0.1,0, 1.2,0.1,0.5, {shadow:false});
    const wr = box(g, white?0xe8e8e8:0x26262c, 0.8,0.1,0, 1.2,0.1,0.5, {shadow:false});
    if (white) box(g, 0xd8342a, 0, 0.32, 0.45, 0.2, 0.18, 0.3, {shadow:false});
    scene.add(g);
    birds.push({ g, wl, wr, a0: rr(0,TAU), r0: rr(45,80), y0: rr(18,40), sp: rr(0.6,1.4)*(i%2?1:-1), ph: rr(0,TAU) });
  }
}
function poseBirds(t){
  for (const b of birds){
    const a = b.a0 + LP(t)*b.sp;
    const x = Math.cos(a)*b.r0, z = Math.sin(a)*b.r0*0.9;
    b.g.position.set(x, b.y0 + Math.sin(LP(t)*2+b.ph)*1.5, z);
    b.g.rotation.y = -a - Math.PI/2 * Math.sign(b.sp);
    const flap = Math.sin(LP(t)*14 + b.ph)*0.7;
    b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
  }
}

/* --- cherry blossom petals: instanced, falling + swirling (above the island) --- */
let petals;
{
  const N = 260;
  const geo = new THREE.PlaneGeometry(0.32, 0.24);
  const m = new THREE.MeshStandardMaterial({ color:0xffb6d1, roughness:0.9, side:THREE.DoubleSide, transparent:true, opacity:0.95 });
  petals = new THREE.InstancedMesh(geo, m, N);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const data = [];
  for (let i=0;i<N;i++){
    data.push({
      a: rr(0,TAU), r: Math.sqrt(rnd())*48, y0: rr(0,26), fall: rr(2.2,4.5),
      swirl: rr(0.5,1.5), ph: rr(0,TAU), cx: rr(-6,6), cz: rr(-6,6)
    });
  }
  island.add(petals);
  petals.userData.data = data;
}
const _dummy = new THREE.Object3D();
function posePetals(t){
  const data = petals.userData.data;
  const span = 26;
  for (let i=0;i<data.length;i++){
    const p = data[i];
    /* fall from y=26 down to y=2, then wrap — stays above the grass */
    const y = 2 + ((p.y0 - t*p.fall*(span/26)) % span + span) % span;
    const a = p.a + LP(t)*p.swirl*0.3;
    _dummy.position.set(p.cx + Math.cos(a)*p.r + Math.sin(LP(t)*2+p.ph)*1.2, y, p.cz + Math.sin(a)*p.r*0.85);
    _dummy.rotation.set(LP(t)*3+p.ph, a, Math.sin(LP(t)*4+p.ph)*0.8);
    _dummy.updateMatrix();
    petals.setMatrixAt(i, _dummy.matrix);
  }
  petals.instanceMatrix.needsUpdate = true;
}

/* --- cyclists --- */
const cyclists = [];
{
  for (let i=0;i<8;i++){
    const g = new THREE.Group();
    box(g, 0x333338, 0, 0.35, 0, 0.12, 0.5, 1.5, {shadow:false});            // frame
    box(g, 0x111114, 0, 0.3, 0.62, 0.1, 0.6, 0.6, {shadow:false});           // wheels
    box(g, 0x111114, 0, 0.3, -0.62, 0.1, 0.6, 0.6, {shadow:false});
    box(g, [0xd8342a,0x2d5bff,0xffc93a,0x2ecc71][i%4], 0, 1.0, -0.1, 0.5, 0.7, 0.4, {shadow:false}); // rider
    box(g, 0xf0c8a0, 0, 1.5, -0.05, 0.34, 0.34, 0.34, {shadow:false});       // head
    island.add(g);
    cyclists.push({ g, u: i/8, dir: i%2?1:-1, lane: rr(-0.4,0.4) });
  }
}
function poseCyclists(t){
  for (const c of cyclists){
    const u = mod1(c.u + t/T * c.dir * 1);
    const a = u*TAU;
    const [px,pz] = coastPoint(a, 0.68 + c.lane*0.05);
    const x = px, z = pz;
    c.g.position.set(x, terrainH(x,z)+0.1, z);
    const ta = a + Math.PI/2 * c.dir;
    c.g.rotation.y = Math.atan2(Math.cos(ta)* -Math.sin(a)*0 -Math.cos(a)*0 + Math.cos(ta)*0 + (c.dir>0? -Math.sin(a)*-1: Math.sin(a)), 0); // placeholder
    /* heading along ellipse tangent */
    const tx = -Math.sin(a)*COAST.a*coastR(a+0.01)/coastR(a), tz = Math.cos(a)*COAST.b;
    c.g.rotation.y = Math.atan2(tx*c.dir, tz*c.dir);
    c.g.rotation.z = Math.sin(LP(t)*8+c.u*20)*0.04;
  }
}
