/* ---- stalactite spikes under the island ---- */
(function stalactites(){
  const g=new THREE.ConeGeometry(1,1,7,1);
  const matNoVC=std({map:TEX.rock, roughness:.95, metalness:0});
  const im=new THREE.InstancedMesh(g,matNoVC,52);
  const c=new THREE.Color();
  for(let i=0;i<52;i++){
    const th=rnd()*TAU, rf=rr(0.15,0.95);
    const [x0,z0]=islandXZ(th,rf);
    const scale=rr(1.6,5.2), len=rr(5,17);
    const y=edgeY(th)-rr(9,20)-len*0.3;
    _m.compose(_v1.set(x0*rf*0.9, y, z0*rf*0.9), _q.setFromEuler(new THREE.Euler(Math.PI+rr(-0.2,0.2),0,rr(-0.2,0.2))), _s.set(scale,len,scale));
    im.setMatrixAt(i,_m);
    c.setHex(pick([0x8e887c,0xa08a6c,0xb07c50,0x928274]));
    im.setColorAt(i,c);
  }
  im.instanceMatrix.needsUpdate=true; im.castShadow=true; im.receiveShadow=true;
  ISLE.add(im);
})();

/* ---- mossy outcrops on the rim ---- */
(function moss(){
  const g=new THREE.IcosahedronGeometry(1,0);
  const im=new THREE.InstancedMesh(g,std({color:0xffffff,roughness:.95,flatShading:true}),150);
  const c=new THREE.Color();
  for(let i=0;i<150;i++){
    const th=rnd()*TAU;
    if(mouthNotch(th)>0.25){ i--; continue; }
    const [x,z]=islandXZ(th,rr(0.90,1.0));
    const s=rr(0.8,2.6);
    _m.compose(_v1.set(x,edgeY(th)+rr(-1.5,0.6),z),_q.setFromEuler(new THREE.Euler(rnd()*3,rnd()*3,rnd()*3)),_s.set(s,s*rr(0.5,0.9),s));
    im.setMatrixAt(i,_m);
    c.setHex(pick([0x4a7a34,0x3d6b2c,0x587f38,0x6b7a3a])); im.setColorAt(i,c);
  }
  im.instanceMatrix.needsUpdate=true; im.castShadow=true; im.receiveShadow=true;
  ISLE.add(im);
})();

/* ---- hanging vines with flowers dripping off the rim ---- */
(function vines(){
  const segs=[], flowers=[];
  const NV=34;
  for(let i=0;i<NV;i++){
    const th=rnd()*TAU;
    if(mouthNotch(th)>0.2){ i--; continue; }
    const [x0,z0]=islandXZ(th,1.0);
    const out=rr(0.94,1.03);
    let px=x0*out, pz=z0*out, py=edgeY(th)-rr(0,1.2);
    const nseg=ri(5,10);
    const drift=rr(0.05,0.3);
    for(let k=0;k<nseg;k++){
      const nx=px+rr(-drift,drift)*(k+1)*0.35, nz=pz+rr(-drift,drift)*(k+1)*0.35, ny=py-rr(0.9,1.7);
      segs.push([new THREE.Vector3(px,py,pz), new THREE.Vector3(nx,ny,nz), rr(0.10,0.20)]);
      px=nx; pz=nz; py=ny;
      if(rnd()<0.34) flowers.push(new THREE.Vector3(px+rr(-0.3,0.3),py+rr(-0.2,0.2),pz+rr(-0.3,0.3)));
    }
  }
  const bm=new Beams();
  for(const [a,b,t] of segs) bm.add(a,b,t,t,0x3f6b32);
  ISLE.add(bm.build(std({color:0xffffff,roughness:.9})));
  const fg=new THREE.IcosahedronGeometry(0.19,0);
  const fm=new THREE.InstancedMesh(fg,std({color:0xffffff,roughness:.7,flatShading:true}),flowers.length);
  const c=new THREE.Color();
  flowers.forEach((p,i)=>{
    _m.compose(p,_q.setFromEuler(new THREE.Euler(rnd()*3,rnd()*3,rnd()*3)),_s.setScalar(rr(0.7,1.3)));
    fm.setMatrixAt(i,_m); c.setHex(rnd()<0.6?0xffc2d8:0xfff4f6); fm.setColorAt(i,c);
  });
  fm.instanceMatrix.needsUpdate=true; fm.castShadow=true;
  ISLE.add(fm);
})();

/* ============================== RIVER + WATERFALLS ============================== */
const RIVER_W = 144;
(function river(){
  const w = makeWater(RIVER_W, HW*2.06, 240, 4);
  const g = w.geometry;
  const p = g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i); const zz=p.getZ(i);
    const t=clamp((Math.abs(x)-52)/20,0,1);       // taper + dip past the rim
    p.setZ(i, riverZ(x)+zz*(1-0.5*t*t));
    p.setY(i, -t*t*2.6);
  }
  g.computeVertexNormals();
  w.position.y = 0.0;
  addWater(w);
})();

/* waterfall sheet + mist */
function waterfall(width, topY, drop, x, z, ry, strength=1){
  const grp = new THREE.Group();
  const tex = makeTex(64,256,(g,w,h)=>{
    g.clearRect(0,0,w,h);
    for(let i=0;i<90;i++){
      const xx=rnd()*w, ww=rr(1,5);
      g.fillStyle=`rgba(255,255,255,${rr(.25,.95)})`;
      g.fillRect(xx,rnd()*h,ww,rr(30,150));
    }
    for(let i=0;i<400;i++){g.fillStyle=`rgba(255,255,255,${rr(.1,.5)})`;g.fillRect(rnd()*w,rnd()*h,rr(1,3),rr(1,4));}
  });
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.repeat.set(2,1);
  const mat = std({map:tex, transparent:true, opacity:1.0, side:THREE.DoubleSide,
    roughness:.2, metalness:0, depthWrite:false, emissive:0xbfeaf2, emissiveIntensity:0.35});
  const geo = new THREE.PlaneGeometry(width, drop, 1, 1);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(0, topY-drop*0.5, 0);
  grp.add(m);
  // mist puff at the bottom
  const mtex = makeTex(128,128,(g,w,h)=>{
    const gr=g.createRadialGradient(w/2,h/2,2,w/2,h/2,w/2);
    gr.addColorStop(0,'rgba(255,255,255,0.85)'); gr.addColorStop(0.45,'rgba(255,255,255,0.30)');
    gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr; g.fillRect(0,0,w,h);
  });
  const mm = new THREE.MeshBasicMaterial({map:mtex,transparent:true,opacity:0.7,depthWrite:false});
  for(let i=0;i<6;i++){
    const s=new THREE.Mesh(new THREE.PlaneGeometry(width*rr(1.2,2.2),width*rr(0.55,1.0)),mm);
    s.position.set(rr(-width*0.45,width*0.45), topY-drop+rr(-1,5), rr(-2.5,2.5));
    s.userData.ph=rnd(); grp.add(s); s.userData.mist=true;
  }
  grp.position.set(x,0,z); grp.rotation.y=ry;
  grp.userData.tex=tex; grp.userData.drop=drop; grp.userData.strength=strength;
  scene.add(grp);
  waterfalls.push(grp);
  return grp;
}
const waterfalls=[];
onTick(t=>{
  for(const w of waterfalls){
    const off = (t/LOOP)* (w.userData.drop>26?3:2);
    w.userData.tex.offset.y = -off;
    w.children.forEach(ch=>{
      if(ch.userData.mist){
        const s = 0.75+0.35*Math.sin(TAU12*t*2 + ch.userData.ph*TAU);
        ch.scale.setScalar(s);
        ch.lookAt(camera.position);
      }
    });
  }
});
waterfall(15, 0.4, 32, -63.0, riverZ(-62), Math.PI/2, 1);
waterfall(15, 0.4, 32,  63.0, riverZ(62), Math.PI/2, 1);
// three smaller rim waterfalls
(function rimFalls(){
  const spots=[0.9, 2.55, 4.35];
  for(const a of spots){
    const th=a+rr(-0.15,0.15);
    const [x,z]=islandXZ(th,1.0);
    waterfall(rr(6,8.5), 1.8, rr(22,29), x*1.0, z*1.0, Math.atan2(z,x)+Math.PI/2, 0.8);
  }
})();
