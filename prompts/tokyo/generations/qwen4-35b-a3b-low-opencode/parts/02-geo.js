/* ============================== GEOMETRY HELPERS ============================== */
const _v1=new THREE.Vector3(), _v2=new THREE.Vector3(), _q=new THREE.Quaternion(),
      _s=new THREE.Vector3(), _m=new THREE.Matrix4(), _up=new THREE.Vector3(0,1,0);

/* Collects box "beams" between points and emits one InstancedMesh. */
class Beams {
  constructor(geo){ this.geo=geo||new THREE.BoxGeometry(1,1,1); this.items=[]; }
  add(a,b,thick,thickZ,color){
    const A=_v1.copy(a), B=_v2.copy(b);
    const dir=B.clone().sub(A); const len=dir.length();
    if(len<1e-5) return;
    const q=new THREE.Quaternion().setFromUnitVectors(_up, dir.normalize());
    const mid=A.clone().add(B).multiplyScalar(0.5);
    this.items.push({p:mid,q,len,t:thick,tz:thickZ===undefined?thick:thickZ,c:color===undefined?0xffffff:color});
  }
  build(mat,{castShadow=true,receiveShadow=true}={}){
    const im=new THREE.InstancedMesh(this.geo,mat,this.items.length);
    const col=new THREE.Color();
    this.items.forEach((it,i)=>{
      _m.compose(it.p,it.q,_s.set(it.t,it.len,it.tz));
      im.setMatrixAt(i,_m);
      im.setColorAt(i,col.set(it.c));
    });
    im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true;
    im.castShadow=castShadow; im.receiveShadow=receiveShadow;
    return im;
  }
}

/* Japanese curved (concave) hipped roof. Returns geometry + helper group. */
function roofGeo(w,d,h,{k=1.7,segs=14,thick=0}={}){
  const N=segs, pos=[], nor=[], uv=[], idx=[];
  const hw=w*0.5, hd=d*0.5;
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const u=(i/N)*2-1, v=(j/N)*2-1;
    const m=Math.max(Math.abs(u),Math.abs(v));
    const y=h*Math.pow(Math.max(0,1-m),k);
    // flick at the eaves
    const fl=m>0.9?(m-0.9)/0.1:0;
    pos.push(u*hw, y+fl*fl*h*0.22, v*hd);
    nor.push(0,1,0); uv.push(i/N,j/N);
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const a=j*(N+1)+i, b=a+1, c=a+N+1, dd=c+1;
    idx.push(a,c,b, b,c,dd);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function makeRoof(w,d,h,mat,opts){
  const g=roofGeo(w,d,h,opts);
  const m=new THREE.Mesh(g,mat); m.castShadow=true; m.receiveShadow=true;
  return m;
}
/* torii gate */
function torii(hgt,mat,capMat){
  const g=new THREE.Group(); const s=hgt;
  const pillarR=s*0.055, spread=s*0.42;
  for(const sx of [-1,1]){
    const p=new THREE.Mesh(new THREE.CylinderGeometry(pillarR*0.82,pillarR,s*0.9,12),mat);
    p.position.set(sx*spread,s*0.45,0); p.castShadow=true; g.add(p);
  }
  const kasagi=new THREE.Mesh(new THREE.BoxGeometry(s*1.24,s*0.075,s*0.15),capMat||MAT.black);
  kasagi.position.y=s*0.94; kasagi.castShadow=true; g.add(kasagi);
  const shimaki=new THREE.Mesh(new THREE.BoxGeometry(s*1.12,s*0.07,s*0.13),mat);
  shimaki.position.y=s*0.865; shimaki.castShadow=true; g.add(shimaki);
  const nuki=new THREE.Mesh(new THREE.BoxGeometry(s*1.02,s*0.06,s*0.1),mat);
  nuki.position.y=s*0.7; nuki.castShadow=true; g.add(nuki);
  const gaku=new THREE.Mesh(new THREE.BoxGeometry(s*0.1,s*0.13,s*0.06),capMat||MAT.black);
  gaku.position.y=s*0.79; g.add(gaku);
  return g;
}
/* stone lantern */
function stoneLantern(s=1){
  const g=new THREE.Group();
  const base=new THREE.Mesh(new THREE.CylinderGeometry(s*0.3,s*0.36,s*0.16,8),MAT.stone); base.position.y=s*0.08;
  const post=new THREE.Mesh(new THREE.CylinderGeometry(s*0.13,s*0.15,s*0.5,8),MAT.stone); post.position.y=s*0.4;
  const plat=new THREE.Mesh(new THREE.CylinderGeometry(s*0.34,s*0.26,s*0.1,8),MAT.stone); plat.position.y=s*0.68;
  const box=new THREE.Mesh(new THREE.BoxGeometry(s*0.4,s*0.3,s*0.4),MAT.emitWarm); box.position.y=s*0.86;
  const roof=new THREE.Mesh(new THREE.ConeGeometry(s*0.46,s*0.26,4),MAT.stone); roof.position.y=s*1.13; roof.rotation.y=Math.PI/4;
  const top=new THREE.Mesh(new THREE.SphereGeometry(s*0.09,8,6),MAT.stone); top.position.y=s*1.3;
  [base,post,plat,roof].forEach(m=>{m.castShadow=true;m.receiveShadow=true;g.add(m);});
  g.add(box,top);
  return g;
}
/* tree factory */
function cherryTree(s=1){
  const g=new THREE.Group();
  const t=new THREE.Mesh(new THREE.CylinderGeometry(s*0.09,s*0.14,s*0.7,7),MAT.trunk);
  t.position.y=s*0.35; t.castShadow=true; g.add(t);
  const blobs=5+((rnd()*3)|0);
  for(let i=0;i<blobs;i++){
    const r=s*rr(0.24,0.4);
    const b=new THREE.Mesh(new THREE.IcosahedronGeometry(r,0), rnd()<0.62?MAT.leafPink:MAT.leafDeep);
    b.position.set(rr(-s*0.3,s*0.3), s*rr(0.62,1.0), rr(-s*0.3,s*0.3));
    b.rotation.set(rnd()*3,rnd()*3,rnd()*3); b.castShadow=true; g.add(b);
  }
  return g;
}
function mapleTree(s=1){
  const g=new THREE.Group();
  const t=new THREE.Mesh(new THREE.CylinderGeometry(s*0.08,s*0.13,s*0.65,7),MAT.trunk);
  t.position.y=s*0.32; t.castShadow=true; g.add(t);
  const m=rnd()<0.5?MAT.leafRed:MAT.leafOrg;
  for(let i=0;i<4;i++){
    const b=new THREE.Mesh(new THREE.IcosahedronGeometry(s*rr(0.22,0.36),0),m);
    b.position.set(rr(-s*0.22,s*0.22),s*rr(0.6,0.95),rr(-s*0.22,s*0.22));
    b.rotation.set(rnd()*3,rnd()*3,rnd()*3); b.castShadow=true; g.add(b);
  }
  return g;
}
function pineTree(s=1){
  const g=new THREE.Group();
  const t=new THREE.Mesh(new THREE.CylinderGeometry(s*0.07,s*0.1,s*0.5,6),MAT.trunk);
  t.position.y=s*0.25; t.castShadow=true; g.add(t);
  const n=3;
  for(let i=0;i<n;i++){
    const r=s*(0.4-i*0.09), h=s*(0.34-i*0.05);
    const c=new THREE.Mesh(new THREE.ConeGeometry(r,h,7), i%2?MAT.pine:MAT.pineDk);
    c.position.y=s*(0.42+i*0.22); c.castShadow=true; g.add(c);
  }
  return g;
}
function bambooGroove(n=14,rad=2.2,h=4.2){
  const g=new THREE.Group();
  for(let i=0;i<n;i++){
    const a=rnd()*TAU, r=Math.sqrt(rnd())*rad;
    const hh=h*rr(0.75,1.2);
    const c=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.07,hh,6),MAT.bamboo);
    c.position.set(Math.cos(a)*r,hh*0.5,Math.sin(a)*r); c.castShadow=true; g.add(c);
    const leaf=new THREE.Mesh(new THREE.IcosahedronGeometry(0.34,0),MAT.pine);
    leaf.position.set(c.position.x,hh*rr(0.82,1.02),c.position.z); leaf.scale.set(1,0.6,1);
    leaf.castShadow=true; g.add(leaf);
  }
  return g;
}
