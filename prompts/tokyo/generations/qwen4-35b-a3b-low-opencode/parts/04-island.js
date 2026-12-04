/* ============================== ISLAND ============================== */
const ISLE = new THREE.Group(); scene.add(ISLE);
const RX = 1.26;
const coast = th => 54*(1 + 0.155*Math.sin(3*th+0.7) + 0.085*Math.sin(5*th-1.2) + 0.05*Math.sin(7*th+2.1));
const angDiff = (a,b)=>{let d=(a-b)%TAU; if(d>Math.PI)d-=TAU; if(d<-Math.PI)d+=TAU; return d;};
const riverZ = x => 3.0*Math.sin(x*0.045);
const riverD = (x,z) => Math.abs(z - riverZ(x));
const HW = 6.4;
const mouthNotch = th => clamp(Math.exp(-Math.pow(angDiff(th,0)/0.20,2)) + Math.exp(-Math.pow(angDiff(th,Math.PI)/0.20,2)),0,1);
const edgeY = th => 2.2 - 7.4*mouthNotch(th);
function hillH(x,z){
  const n = fbm(x*0.021+11.3, z*0.021-4.7, 4);
  return Math.pow(clamp(n*1.35-0.18,0,1), 1.4)*6.4;
}
/* flat building pads so landmarks sit level instead of on hills */
const PADS = [
  {x: 20,z:-20,r:17,h:4.0},   // Skytree
  {x:-10,z:-22,r:18,h:4.0},   // Shibuya
  {x: -2,z: 16,r:14,h:4.2},   // Tokyo Tower
  {x:-28,z: 20,r:20,h:4.0},   // Senso-ji
  {x: 24,z:-14,r:19,h:4.4},   // Imperial Palace
  {x: 30,z: 22,r:19,h:4.2},   // Meiji
  {x:-26,z:-34,r:17,h:3.6},   // Fuji
  {x:  6,z: 30,r:13,h:3.9},   // riverside park
  {x:-44,z:  6,r:12,h:4.0},   // west garden
  {x: 44,z: 10,r:12,h:4.0},   // east garden
];
function groundH(x,z){
  const d = riverD(x,z);
  let y = 2.6 + hillH(x,z) - (d<HW ? (1-Math.pow(d/HW,2))*4.4 : 0);
  for(const p of PADS){
    const dd = Math.hypot(x-p.x, z-p.z);
    if(dd < p.r){
      const w = smooth(1 - dd/p.r);
      y = y*(1-w) + p.h*w;
    }
  }
  return y;
}
function islandXZ(th,rho){ const r=coast(th)*rho; return [Math.cos(th)*r*RX, Math.sin(th)*r]; }

/* ---- terrain top ---- */
(function buildTerrain(){
  const N=200, M=44, pos=[], col=[], uv=[], idx=[];
  for(let j=0;j<=M;j++){
    const rho=j/M;
    for(let i=0;i<=N;i++){
      const th=(i/N)*TAU;
      const [x,z]=islandXZ(th,rho);
      let y=groundH(x,z);
      const e=smooth(clamp((rho-0.80)/0.20,0,1));
      y=y*(1-e)+edgeY(th)*e;
      pos.push(x,y,z); uv.push(x*0.03,z*0.03);
      const d=riverD(x,z);
      let shade = 0.70 + 0.30*smooth(clamp(y/6,0,1));
      if(d<HW) shade *= 0.68+0.32*(d/HW);
      const rim = 1 - 0.32*smooth(clamp((rho-0.86)/0.14,0,1));
      const s = shade*rim;
      col.push(s,s*1.03,s*0.97);
    }
  }
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){
    const a=j*(N+1)+i, b=a+1, c=a+N+1, d=c+1;
    idx.push(a,c,b, b,c,d);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setIndex(idx); g.computeVertexNormals();
  const m=new THREE.Mesh(g,MAT.grass); m.receiveShadow=true; m.castShadow=true;
  ISLE.add(m);
})();

/* ---- layered strata cliff skirt + tapered underside ---- */
(function buildCliff(){
  const N=200, rows=[];
  // vertical profile: y offsets and radius factors
  const prof=[[-0.0,1.00],[2.2,0.995],[5.0,0.95],[7.5,0.885],[10.0,0.80],[12.5,0.70],[15.0,0.585],[17.5,0.45],[20.0,0.30],[22.5,0.17],[25.0,0.07],[26.5,0.0]];
  const bands=[
    [0.0, 0x9a968e],[1.6,0xc99a6a],[3.2,0xe2b27a],[5.0,0xc49c6c],[6.8,0x9c8a7a],
    [8.6,0xd08a52],[10.5,0xac8c68],[12.5,0x8e7e70],[15.0,0xb88452],[18.0,0x8e7e70],
    [21.0,0x7e766c],[26.5,0x6e665e]
  ];
  const bandColor=(depth)=>{
    let c=bands[0][1];
    for(const [d,col] of bands) if(depth>=d) c=col;
    return c;
  };
  const pos=[],col=[],uv=[],idx=[];
  const cTmp=new THREE.Color();
  for(let r=0;r<prof.length;r++){
    const [dy,rf]=prof[r];
    for(let i=0;i<=N;i++){
      const th=(i/N)*TAU;
      const jitter = (fbm(th*3.1+r*0.7, r*1.3, 3)-0.5)*2.4;
      const top=edgeY(th);
      const y=top-dy + jitter*0.35;
      const wob = 1 + (fbm(th*5.0, r*0.9+2.2,3)-0.5)*0.10;
      const [x0,z0]=islandXZ(th,1.0);
      const x=x0*rf*wob, z=z0*rf*wob;
      pos.push(x,y,z); uv.push(th*3.0, r*0.5);
      const depth = dy + jitter;
      cTmp.setHex(bandColor(depth));
      const sh = 0.78 + 0.22*clamp(1-dy/16,0,1);
      col.push(cTmp.r*sh, cTmp.g*sh, cTmp.b*sh);
    }
  }
  const W=N+1;
  for(let r=0;r<prof.length-1;r++)for(let i=0;i<N;i++){
    const a=r*W+i,b=a+1,c=a+W,d=c+1; idx.push(a,b,c, b,d,c);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setIndex(idx); g.computeVertexNormals();
  const m=new THREE.Mesh(g,MAT.rock); m.castShadow=true; m.receiveShadow=true;
  ISLE.add(m);
})();
