/* ============================================================
   ISLAND — irregular oval, layered strata, grass top, Fuji
   ============================================================ */
const island = new THREE.Group();
scene.add(island);

/* coastline shape: irregular oval via harmonic radius */
const COAST = { a: 52, b: 40 };
function coastR(th){
  return 1
    + 0.10*Math.sin(2*th+0.8)
    + 0.07*Math.sin(3*th+2.1)
    - 0.05*Math.sin(5*th+4.0)
    + 0.04*Math.sin(7*th+1.3);
}
function coastPoint(th, scale=1){
  const r = coastR(th)*scale;
  return [ Math.cos(th)*COAST.a*r, Math.sin(th)*COAST.b*r ];
}
function insideCoast(x,z,scale=1){
  const th = Math.atan2(z,x);
  const r = Math.hypot(x,z);
  return r < coastR(th)*Math.min(COAST.a,COAST.b)*scale*1.02;
}

/* terrain height: gentle hills, flattened near landmarks */
const FLATS = [
  { x:-24, z: 16, r: 9, h: 0.0 },   // Sensō-ji
  { x:  14, z:-22, r: 8, h: 0.0 },   // Shibuya
  { x: -6, z: -28, r:10, h: 0.0 },   // Imperial palace
  { x: 26, z:  10, r: 9, h: 0.0 },   // Skytree district
  { x: 14, z: 22, r: 7, h: 0.0 },    // Meiji torii
  { x:  2, z: 30, r: 8, h: 0.0 },    // Fuji base zone handled separately
];
function baseHeight(x,z){
  let h = 1.1
    + 0.9*Math.sin(x*0.11+1.7)*Math.cos(z*0.13+0.4)
    + 0.5*Math.sin(x*0.23+z*0.19)
    + 0.35*Math.sin(x*0.31-0.7)*Math.sin(z*0.27+2.2);
  for (const f of FLATS){
    const d = Math.hypot(x-f.x, z-f.z);
    if (d < f.r) h = lerp(h, f.h + 1.1, smooth(1 - d/f.r));
  }
  return h;
}
/* river: sumida runs roughly N->S with a gentle S-curve */
const RIVER = { w: 7.5 };
function riverX(z){ return 4 + 6*Math.sin(z*0.052+0.6); }
function riverDist(x,z){ return Math.abs(x - riverX(z)); }
function terrainH(x,z){
  let h = baseHeight(x,z);
  const d = riverDist(x,z);
  if (d < RIVER.w){
    const t = smooth(1 - d/RIVER.w);
    h = lerp(h, -1.6, t);   // riverbed
  }
  return h;
}

/* --- build island top + strata cliff + underside with a voxel grid --- */
{
  const B = new Batch();
  const STRATA = [0x4a4644, 0x6b4a36, 0x8a5a3a, 0xb08a5a, 0x5c534c, 0x7a4a34, 0x9a8a70, 0x3f3c3a];
  const MOSS = [0x4f7a3a, 0x5f8a42, 0x446b32];
  const GRASS = [0x55a03c, 0x4c963a, 0x61ad46, 0x59a844];
  const cell = 1.55;
  const halfA = COAST.a*1.18, halfB = COAST.b*1.22;
  const grid = [];
  for (let ix=-Math.ceil(halfA/cell); ix<=Math.ceil(halfA/cell); ix++){
    for (let iz=-Math.ceil(halfB/cell); iz<=Math.ceil(halfB/cell); iz++){
      const x = ix*cell + (hash2(ix,iz)-0.5)*0.5;
      const z = iz*cell + (hash2(iz,ix)-0.5)*0.5;
      const th = Math.atan2(z,x);
      const rEdge = coastR(th);
      const nx = x/(COAST.a*rEdge), nz = z/(COAST.b*rEdge);
      const nr = Math.hypot(nx,nz);
      if (nr > 1.0) continue;
      const hTop = terrainH(x,z);
      const inRiver = riverDist(x,z) < RIVER.w;
      const edgeF = smooth(clamp((1-nr)/0.10, 0, 1));            // 1 inside, ->0 at coast
      const cliffDepth = lerp(7.5, 26, Math.pow(nr,1.6)) + hash2(ix*3,iz*5)*3.2;
      const strataIdx = Math.floor(hash2(ix*5,iz*11)*STRATA.length);
      /* cliff column: stacked strata voxels from top down */
      const depth = cliffDepth * (0.85 + 0.3*hash2(ix*7,iz*13));
      const steps = Math.ceil(depth/1.35);
      for (let s=0;s<steps;s++){
        const y0 = hTop - (s+0.5)*(depth/steps);
        const c = STRATA[(strataIdx + s*3) % STRATA.length];
        const w = cell*(1 - 0.015*s);
        B.add('std', c, x, y0, z, w, depth/steps*1.06, w);
      }
      /* mossy outcrops near rim */
      if (nr > 0.86 && hash2(ix,iz*17) > 0.45){
        const s = 0.9+hash2(ix*19,iz)*1.3;
        B.add('std', MOSS[Math.floor(hash2(ix*23,iz*29)*3)], x+rr(-0.3,0.3), hTop - rr(0.8,2.6), z+rr(-0.3,0.3), s, s*0.8, s);
      }
      /* grass top */
      if (!inRiver){
        const gc = GRASS[Math.floor(hash2(ix*31,iz*37)*GRASS.length)];
        B.add('std', gc, x, hTop+0.28*edgeF, z, cell*1.04, 0.85, cell*1.04);
        if (hash2(ix*41,iz*43) > 0.93) B.add('std', 0x3e7a2e, x, hTop+0.75, z, cell*0.5,0.5,cell*0.5);
      } else {
        /* riverbed sand */
        B.add('std', 0x8a9a8a, x, -1.35, z, cell*1.04, 0.6, cell*1.04);
      }
      grid.push({x,z,nr,hTop,inRiver});
    }
  }
  /* underside stalactites */
  for (let i=0;i<55;i++){
    const th = rr(0,TAU);
    const [px,pz] = coastPoint(th, rr(0.2,0.92));
    const baseY = -rr(12, 22);
    const n = ri(2,4);
    for (let s=0;s<n;s++){
      const w = lerp(4.5, 1.2, s/n) * rr(0.85,1.25);
      B.add('std', STRATA[(i+s)%STRATA.length], px+rr(-0.6,0.6), baseY - s*2.4 - 1, pz+rr(-0.6,0.6), w, 2.8, w);
    }
  }
  /* hanging roots + vines with flowers off the rim */
  for (let i=0;i<130;i++){
    const th = rr(0,TAU);
    const [px,pz] = coastPoint(th, 1.0);
    const ox = Math.cos(th)*0.4, oz = Math.sin(th)*0.4;
    const hTop = terrainH(px*0.985, pz*0.985);
    const len = rr(2.5, 8.5);
    const n = Math.ceil(len/1.0);
    for (let s=0;s<n;s++){
      const yy = hTop - 0.4 - s*0.95;
      B.add('std', s%3===0 ? 0x6a4a30 : 0x3f7a34, px+ox*(s*0.12), yy, pz+oz*(s*0.12), 0.32,1.0,0.32);
      if (hash2(i*7+s*13, i*3) > 0.72){
        B.add('glow', hash2(i+s, i*5)>0.5 ? 0xffb6d1 : 0xfff3f8, px+ox*(s*0.12)+rr(-0.4,0.4), yy-0.3, pz+oz*(s*0.12)+rr(-0.4,0.4), 0.42,0.42,0.42);
      }
    }
  }
  B.build(island);
}

/* --- river water: ribbon following riverX(z), animated waves --- */
const waterUniforms = { uT: { value: 0 } };
let waterMesh;
{
  const segs = 120;
  const pos = [], idx = [], uvs = [];
  for (let i=0;i<=segs;i++){
    const z = lerp(-COAST.b*1.05, COAST.b*1.05, i/segs);
    const cx = riverX(z);
    const th = Math.atan2(z/COAST.b, cx/COAST.a);
    const halfW = RIVER.w*1.06;
    pos.push(cx-halfW, 0.05, z, cx+halfW, 0.05, z);
    uvs.push(0,i/segs, 1,i/segs);
    if (i<segs){ const a=i*2; idx.push(a,a+1,a+2, a+1,a+3,a+2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color:0x2fb8c9, roughness:0.25, metalness:0.05, transparent:true, opacity:0.92 });
  m.onBeforeCompile = (sh)=>{
    sh.uniforms.uT = waterUniforms.uT;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT;\nvarying vec2 vWuv;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWuv = uv;
        transformed.y += 0.10*sin(uv.y*60.0 - uT*2.0) + 0.08*sin(uv.y*23.0 + uv.x*9.0 - uT*3.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uT;\nvarying vec2 vWuv;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float w = sin(vWuv.y*140.0 - uT*6.0)*0.5+0.5;
        gl_FragColor.rgb += vec3(0.10,0.16,0.16)*pow(w,3.0)*0.6;`);
  };
  waterMesh = new THREE.Mesh(g, m);
  waterMesh.receiveShadow = true;
  island.add(waterMesh);
}

/* --- Mount Fuji at far end (north, -z) --- */
{
  const fuji = new THREE.Group();
  const H = 27, R = 30;
  const SNOW_Y = H*0.6;           // snow line height
  const rockR = R*(1-SNOW_Y/H);   // radius of cone at snow line
  /* rock body: truncated cone (cylinder-like frustum) from base to snow line */
  const rockMat = new THREE.MeshStandardMaterial({ color:0x6a7d8e, roughness:0.95, flatShading:false });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(rockR, R, SNOW_Y, 48, 3, true), rockMat);
  body.position.y = SNOW_Y/2;
  body.castShadow = false; body.receiveShadow = true;
  fuji.add(body);
  /* snow cap: cone from snow line to apex */
  const snowMat = new THREE.MeshStandardMaterial({ color:0xf7faff, roughness:0.85, flatShading:false });
  const cap = new THREE.Mesh(new THREE.ConeGeometry(rockR*1.02, H-SNOW_Y, 48, 3), snowMat);
  cap.position.y = SNOW_Y + (H-SNOW_Y)/2;
  cap.castShadow = false; cap.receiveShadow = true;
  fuji.add(cap);
  fuji.position.set(0, 0.5, -34);
  island.add(fuji);
}
