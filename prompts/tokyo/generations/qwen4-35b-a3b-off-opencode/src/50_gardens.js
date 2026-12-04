/* ============================================================
   Parks, gardens and small life
   ============================================================ */
function scatterOnIsland(count, fn, avoidRiver=true, avoidList=FLATS){
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count*40){
    const th = rr(0,TAU);
    const scale = Math.sqrt(rnd())*0.92;
    const [x,z] = coastPoint(th, scale);
    if (avoidRiver && riverDist(x,z) < RIVER.w + 2.5) continue;
    let bad = false;
    for (const f of avoidList){ if (Math.hypot(x-f.x,z-f.z) < f.r*0.75){ bad = true; break; } }
    if (bad) continue;
    if (Math.hypot(x-2, z+30) < 20) continue;    // fuji zone
    if (Math.hypot(x-14, z+22) < 12) continue;   // shibuya
    fn(x, z, terrainH(x,z));
    placed++;
  }
}
/* --- trees --- */
{
  const B = new Batch();
  const cherry = [0xffb6d1, 0xffa0c4, 0xffc8dc];
  const maple  = [0xd84a2a, 0xe8762a, 0xc03a2a];
  const pine   = [0x2e6b34, 0x3a7d40, 0x27602e];
  function tree(x,z,h, kind, s=1){
    B.add('std', 0x6a4a30, x, h+1.1*s, z, 0.5*s, 2.2*s, 0.5*s);
    if (kind==='cherry'){
      const c = cherry[Math.floor(rnd()*3)];
      for (let i=0;i<5;i++){
        B.add('std', c, x+rr(-1.1,1.1)*s, h+2.4*s+rr(-0.4,0.9)*s, z+rr(-1.1,1.1)*s, rr(1.4,2.4)*s, rr(1.1,1.9)*s, rr(1.4,2.4)*s);
      }
    } else if (kind==='maple'){
      const c = maple[Math.floor(rnd()*3)];
      for (let i=0;i<4;i++){
        B.add('std', c, x+rr(-0.9,0.9)*s, h+2.3*s+rr(-0.3,0.8)*s, z+rr(-0.9,0.9)*s, rr(1.3,2.1)*s, rr(1.2,1.8)*s, rr(1.3,2.1)*s);
      }
    } else if (kind==='pine'){
      for (let i=0;i<3;i++){
        B.add('std', pine[i%3], x, h+(1.8+i*1.15)*s, z, lerp(2.6,1.2,i/2)*s, 1.25*s, lerp(2.6,1.2,i/2)*s);
      }
    } else if (kind==='bamboo'){
      const n = ri(4,6);
      for (let i=0;i<n;i++){
        const bx = x+rr(-1.2,1.2)*s, bz = z+rr(-1.2,1.2)*s;
        B.add('std', 0x7cb84a, bx, h+2.4*s, bz, 0.28*s, 4.8*s, 0.28*s);
        B.add('std', 0x8cc85a, bx, h+4.4*s, bz, 0.9*s, 0.9*s, 0.9*s);
      }
    }
  }
  scatterOnIsland(85, (x,z,h)=>{
    const r = rnd();
    const kind = r<0.34?'cherry': r<0.58?'maple': r<0.8?'pine':'bamboo';
    tree(x,z,h,kind, rr(0.8,1.35));
  });
  B.build(island);
}
/* --- zen gravel gardens with rocks --- */
{
  const B = new Batch();
  for (let i=0;i<7;i++){
    scatterOnIsland(1, (x,z,h)=>{
      const w = rr(7,11), d = rr(5,8);
      B.add('std', 0xe8e2d0, x, h+0.12, z, w, 0.28, d);
      /* rake lines */
      for (let k=-3;k<=3;k++) B.add('std', 0xd8d2c0, x, h+0.3, z+k*d/8, w*0.92, 0.1, 0.22);
      /* rocks */
      const nr = ri(2,4);
      for (let r=0;r<nr;r++){
        const rx = x+rr(-w/2+1,w/2-1), rz = z+rr(-d/2+1,d/2-1);
        B.add('std', 0x7a7f84, rx, h+0.55, rz, rr(0.8,1.6), rr(0.7,1.3), rr(0.8,1.6), rr(0,1));
        B.add('std', 0x6a6f74, rx+rr(-0.4,0.4), h+0.35, rz+rr(-0.4,0.4), rr(0.5,0.9), rr(0.4,0.7), rr(0.5,0.9));
      }
    }, true, FLATS.concat([{x:riverX(10),z:10,r:6},{x:riverX(-14),z:-14,r:6}]));
  }
  B.build(island);
}
/* --- koi ponds with red arched bridges (on island) --- */
{
  const B = new Batch();
  for (let i=0;i<5;i++){
    scatterOnIsland(1, (x,z,h)=>{
      B.add('std', 0x2fb8c9, x, h+0.14, z, rr(5,8), 0.3, rr(4,6.5));
      /* arch bridge */
      const bw = rr(4,6);
      for (let k=0;k<7;k++){
        const t=k/6;
        B.add('std', 0xd8342a, x+lerp(-bw/2,bw/2,t), h+0.5+Math.sin(t*Math.PI)*0.9, z, 1.15, 0.3, 1.6);
        if (k%2===0){
          B.add('std', 0xd8342a, x+lerp(-bw/2,bw/2,t), h+0.95+Math.sin(t*Math.PI)*0.9, z-0.7, 0.16, 0.75, 0.16);
          B.add('std', 0xd8342a, x+lerp(-bw/2,bw/2,t), h+0.95+Math.sin(t*Math.PI)*0.9, z+0.7, 0.16, 0.75, 0.16);
        }
      }
      B.add('std', 0xff8c42, x+rr(-1,1), h+0.32, z+rr(-1,1), 0.5, 0.2, 0.45, rr(0,3));
      B.add('std', 0xff8c42, x+rr(-1,1), h+0.32, z+rr(-1,1), 0.5, 0.2, 0.45, rr(0,3));
    }, true, FLATS.concat([{x:2,z:-30,r:16}]));
  }
  B.build(island);
}
/* --- stone lanterns + vending machines along river + koinobori poles --- */
const koiPoles = [];
{
  const B = new Batch();
  for (let i=0;i<14;i++){
    scatterOnIsland(1,(x,z,h)=>{
      B.add('std', 0x9aa0a2, x, h+0.8, z, 0.55, 1.5, 0.55);
      B.add('std', 0x9aa0a2, x, h+1.75, z, 1.0, 0.4, 1.0);
      B.add('glow', 0xffd98a, x, h+2.2, z, 0.65, 0.65, 0.65);
      B.add('std', 0x9aa0a2, x, h+2.7, z, 1.1, 0.32, 1.1);
      B.add('std', 0x9aa0a2, x, h+3.0, z, 0.4, 0.4, 0.4);
    }, false, FLATS.concat([{x:2,z:-30,r:16},{x:14,z:-22,r:11}]));
  }
  for (let i=0;i<10;i++){
    const z = lerp(-30, 30, i/9) + rr(-2,2);
    const side = i%2? 1:-1;
    const x = riverX(z) + side*(RIVER.w+2.2);
    B.add('glow', 0xe83a3a, x, terrainH(x,z)+1.35, z, 1.15, 2.7, 0.95, side>0?-0.3:0.3);
    B.add('glow', 0xfff2d0, x+side*0.5, terrainH(x,z)+1.6, z, 0.12, 1.7, 0.7, side>0?-0.3:0.3);
  }
  B.build(island);
}
/* koinobori carp streamers: poles + animated flag meshes */
{
  const poleB = new Batch();
  const flagGeo = new THREE.PlaneGeometry(3.4, 1.0, 10, 3);
  flagGeo.translate(1.7, 0, 0);
  const cols = [0x2d5bff, 0x35d0ff, 0xd8342a, 0xffc93a, 0x2ecc71, 0xff8a2d];
  for (let i=0;i<9;i++){
    scatterOnIsland(1,(x,z,h)=>{
      poleB.add('std', 0x8a8f94, x, h+3.4, z, 0.28, 6.8, 0.28);
      poleB.add('std', 0x8a8f94, x+0.9, h+6.6, z, 1.8, 0.22, 0.22);
      const fm = new THREE.MeshStandardMaterial({ color: cols[i%cols.length], roughness:0.85, side:THREE.DoubleSide });
      const flag = new THREE.Mesh(flagGeo, fm);
      flag.position.set(x+1.6, h+6.3, z);
      flag.castShadow = false;
      island.add(flag);
      koiPoles.push({ mesh: flag, base: flagGeo.attributes.position.array.slice(), ph: rr(0,TAU) });
      /* small fish body bulge */
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshStandardMaterial({ color: cols[i%cols.length], roughness:0.85 }));
      body.scale.set(1.5,1,0.8);
      body.position.set(x+2.0, h+6.3, z);
      island.add(body);
      koiPoles.push({ mesh: body, ph: rr(0,TAU) });
    }, true, FLATS.concat([{x:2,z:-30,r:16}]));
  }
  B2build(poleB);
}
function B2build(B){ B.build(island); }
function poseKoi(t){
  for (const k of koiPoles){
    if (k.base){
      const pos = k.mesh.geometry.attributes.position;
      for (let i=0;i<pos.count;i++){
        const x = k.base[i*3], y = k.base[i*3+1];
        pos.array[i*3+2] = Math.sin(x*1.4 - LP(t)*3 + k.ph) * 0.28 * (x/3.4);
      }
      pos.needsUpdate = true;
      k.mesh.geometry.computeVertexNormals();
    }
  }
}
