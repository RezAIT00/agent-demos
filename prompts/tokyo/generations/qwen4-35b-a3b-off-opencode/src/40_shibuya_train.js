/* --- Shibuya Crossing: scramble with billboard buildings + crowd waves --- */
const shibuya = new THREE.Group();
const crowdGroup = new THREE.Group();
let crowdMesh;
{
  const B = new Batch();
  const cx = 14, cz = -22;
  /* dark asphalt base */
  B.add('std', 0x3a3d42, cx, terrainH(cx,cz)+0.06, cz, 21, 0.22, 21);
  /* zebra stripes: 4 arms x crosswalks */
  const stripeC = 0xe8ecef;
  for (let side=0; side<4; side++){
    for (let i=-4;i<=4;i++){
      if (side<2){
        const z = cz + (side===0? 8.6 : -8.6);
        B.add('std', stripeC, cx + i*1.05, terrainH(cx,cz)+0.2, z, 0.62, 0.1, 3.4);
      } else {
        const x = cx + (side===2? 8.6 : -8.6);
        B.add('std', stripeC, x, terrainH(cx,cz)+0.2, cz + i*1.05, 3.4, 0.1, 0.62);
      }
    }
  }
  /* diagonal scramble stripes */
  for (let i=-5;i<=5;i++){
    B.add('std', stripeC, cx+i*1.6, terrainH(cx,cz)+0.2, cz+i*1.6, 0.55, 0.1, 3.0, Math.PI/4);
    B.add('std', stripeC, cx+i*1.6, terrainH(cx,cz)+0.2, cz-i*1.6, 0.55, 0.1, 3.0, -Math.PI/4);
  }
  /* surrounding buildings with glowing billboard screens */
  const boards = [
    { x:-1, z:-1, w:4.5, h:11, col:0x35d0ff, txt:0xff2d78 },
    { x: 1, z:-1, w:5, h:13, col:0xffc93a, txt:0x2d5bff },
    { x:-1, z: 1, w:4.5, h:10, col:0x7cff5a, txt:0xff8a2d },
    { x: 1, z: 1, w:4, h:12, col:0xff5ad0, txt:0x3affd8 },
  ];
  for (const b of boards){
    const bx = cx + b.x*14.5, bz = cz + b.z*14.5;
    const by = terrainH(bx,bz);
    B.add('std', 0x6a707a, bx, by + b.h/2, bz, b.w*2, b.h, b.w*2);
    B.add('std', 0x4a505a, bx, by + b.h + 0.4, bz, b.w*2.1, 0.8, b.w*2.1);
    /* bright billboard panels wrapping two faces */
    B.add('glow', b.col, bx - b.x*b.w*1.02, by + b.h*0.66, bz, 0.3, b.h*0.5, b.w*1.8);
    B.add('glow', b.txt, bx, by + b.h*0.6, bz - b.z*b.w*1.02, b.w*1.8, b.h*0.42, 0.3);
    B.add('glow', b.col, bx, by + b.h*0.22, bz - b.z*b.w*1.02, b.w*1.6, b.h*0.2, 0.3);
    /* neon trim strips */
    B.add('glow', 0xffffff, bx, by + b.h*0.95, bz, b.w*2.05, 0.25, b.w*2.05);
  }
  B.build(shibuya);
  shibuya.position.y = 0.02;
  island.add(shibuya);
}
/* crowd: instanced tiny people crossing diagonally in waves */
{
  const N = 220;
  const geo = new THREE.BoxGeometry(0.34, 0.75, 0.34);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  crowdMesh = new THREE.InstancedMesh(geo, m, N);
  crowdMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crowdMesh.castShadow = false;
  crowdMesh.receiveShadow = false;
  const colArr = new Float32Array(N*3);
  const palette = [0xd8342a, 0x2d5bff, 0xffc93a, 0x35d0ff, 0xff8a2d, 0x7c5aff, 0x2ecc71, 0xf0f0f0, 0x333333, 0xff5ad0];
  const c = new THREE.Color();
  for (let i=0;i<N;i++){ c.setHex(palette[i%palette.length]); colArr[i*3]=c.r; colArr[i*3+1]=c.g; colArr[i*3+2]=c.b; }
  geo.setAttribute('color', new THREE.InstancedBufferAttribute(colArr,3));
  m.vertexColors = true;
  island.add(crowdMesh);
}
const crowdData = [];
{
  const cx = 14, cz = -22;
  for (let i=0;i<220;i++){
    /* each pedestrian walks corner-to-corner with random corner + phase offset */
    const corner = i%8;
    const dirs = [
      [-1,-1,1,1],[1,-1,-1,1],[-1,1,1,-1],[1,1,-1,-1],
      [-1,0,1,0],[1,0,-1,0],[0,-1,0,1],[0,1,0,-1]
    ];
    const [dx0,dz0,dx1,dz1] = dirs[corner];
    crowdData.push({
      ax: cx + dx0*9.5, az: cz + dz0*9.5,
      bx: cx + dx1*9.5, bz: cz + dz1*9.5,
      phase: hash1(i*7.3), speed: 2 + hash1(i*3.1)*1.5,
      off: (hash1(i*11.7)-0.5)*7
    });
  }
}
function poseCrowd(t){
  const dummy = new THREE.Object3D();
  const cyc = mod1(t/6);  // 2 crossing waves per loop
  for (let i=0;i<crowdData.length;i++){
    const p = crowdData[i];
    /* walk in bursts: 0..0.7 crossing, 0.7..1 waiting at corner */
    let u;
    if (cyc < 0.7) u = smooth(cyc/0.7);
    else u = 1;
    /* stagger start per person */
    const stagger = mod1(cyc + p.phase*0.25);
    if (stagger < 0.7) u = smooth(stagger/0.7); else u = 1;
    const x = lerp(p.ax, p.bx, u) + p.off*0.4;
    const z = lerp(p.az, p.bz, u) + p.off*0.4;
    const walking = stagger < 0.7;
    const bob = walking ? Math.abs(Math.sin(t*10*p.speed + p.phase*20))*0.09 : 0;
    const hide = (!walking && u===1 && stagger>0.92) ? 1 : 0;   // briefly "off" at end
    dummy.position.set(x, terrainH(x,z)+0.55+bob - hide*2, z);
    dummy.rotation.y = Math.atan2(p.bx-p.ax, p.bz-p.az);
    dummy.scale.setScalar(walking?1:0.001);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(i, dummy.matrix);
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
}

/* --- Shinkansen on elevated looping track --- */
const train = new THREE.Group();
const trackCurve = (()=> {
  const pts = [];
  const n = 26;
  for (let i=0;i<n;i++){
    const a = i/n*TAU;
    const [px,pz] = coastPoint(a, 0.82);
    pts.push(new THREE.Vector3(px, terrainH(px,pz)+6.5, pz));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
})();
{
  const B = new Batch();
  const tube = new THREE.TubeGeometry(trackCurve, 220, 0.55, 8, true);
  const tm = new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ color:0xb8c2c8, roughness:0.6 }));
  tm.castShadow = true; tm.receiveShadow = true;
  island.add(tm);
  /* piers */
  for (let i=0;i<26;i++){
    const p = trackCurve.getPointAt(i/26);
    B.add('std', 0x8a9298, p.x, (p.y+terrainH(p.x,p.z))/2, p.z, 0.9, p.y-terrainH(p.x,p.z), 0.9);
    B.add('std', 0x6a7278, p.x, p.y-0.7, p.z, 2.2, 0.5, 1.4);
  }
  B.build(island);
  /* train cars */
  const TB = new Batch();
  const carLen = 7.2, cars = 4;
  for (let c=0;c<cars;c++){
    const nose = c===0 ? 2.6 : 0;
    TB.add('std', 0xf5f7f8, 0, 0.95, 0, 2.5, 2.1, carLen);
    TB.add('std', 0x2d5bff, 0, 0.55, 0, 2.56, 0.6, carLen);          // blue stripe
    TB.add('std', 0x22303c, 0, 1.55, carLen*0.18, 2.3, 0.75, carLen*0.5); // window band
    if (nose) TB.add('std', 0xf5f7f8, 0, 0.8, nose+carLen*0.42, 1.9, 1.5, 2.8); // nose tip
    if (nose) TB.add('std', 0x22303c, 0, 1.5, nose*0.7+carLen*0.3, 1.7, 0.6, 2.2);
  }
  TB.build(train);
  train.children.forEach(()=>{});
  island.add(train);
}
function poseTrain(t){
  const u = mod1(t/T * 1 + 0.13);
  const p = trackCurve.getPointAt(u);
  const tan = trackCurve.getTangentAt(u);
  train.position.set(p.x, p.y+0.35, p.z);
  train.rotation.y = Math.atan2(tan.x, tan.z);
  /* cars extend backwards along tangent: rebuild as one group — simpler: place whole train, offset cars along local -z handled by geometry */
}
/* restructure: put cars spaced along local Z inside train group */
{
  train.clear();
  const TB = new Batch();
  const carLen = 7.0, gap = 1.0, cars = 4;
  for (let c=0;c<cars;c++){
    const zOff = -c*(carLen+gap) + (cars-1)*(carLen+gap)/2;
    const nose = c===cars-1;
    TB.add('std', 0xf5f7f8, 0, 1.0, zOff, 2.5, 2.0, carLen);
    TB.add('std', 0x2d5bff, 0, 0.62, zOff, 2.58, 0.55, carLen);
    TB.add('std', 0x22303c, 0, 1.62, zOff, 2.3, 0.7, carLen*0.55);
    if (nose){
      TB.add('std', 0xf5f7f8, 0, 0.85, zOff+carLen/2+1.4, 1.8, 1.3, 3.0);
      TB.add('std', 0xf5f7f8, 0, 1.35, zOff+carLen/2+2.6, 1.2, 0.9, 1.6);
      TB.add('std', 0x22303c, 0, 1.62, zOff+carLen/2+1.0, 1.6, 0.62, 1.8);
    }
  }
  TB.build(train);
  island.add(train);
}
