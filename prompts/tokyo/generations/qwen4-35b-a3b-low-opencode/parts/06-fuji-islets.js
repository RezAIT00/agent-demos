/* ============================== MOUNT FUJI ============================== */
(function fuji(){
  const g=new THREE.Group();
  const prof=[];
  for(let i=0;i<=18;i++){
    const t=i/18;
    const r = 16.5*Math.pow(1-t, 1.6) + 0.9;
    const y = t*29;
    prof.push(new THREE.Vector2(r,y));
  }
  const geo=new THREE.LatheGeometry(prof, 40);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const a=Math.atan2(z,x);
    const n=(fbm(a*2.2, y*0.09, 3)-0.5)*2.4*(1-y/31);
    const s=1+n*0.06;
    pos.setXYZ(i, x*s, y, z*s);
  }
  geo.computeVertexNormals();
  const body=new THREE.Mesh(geo, MAT.mountain); body.castShadow=true; body.receiveShadow=true;
  g.add(body);
  // snow cap
  const sp=[];
  for(let i=0;i<=14;i++){
    const t=0.50+ (i/14)*0.50;
    const r = 16.5*Math.pow(1-t,1.6)+0.9;
    sp.push(new THREE.Vector2(r*1.02, t*29+0.02));
  }
  const snowG=new THREE.LatheGeometry(sp,40);
  const spos=snowG.attributes.position;
  for(let i=0;i<spos.count;i++){
    const x=spos.getX(i),y=spos.getY(i),z=spos.getZ(i);
    const a=Math.atan2(z,x);
    const n=(fbm(a*2.2,y*0.09,3)-0.5)*2.4*(1-y/31);
    const s=1+n*0.06; spos.setXYZ(i,x*s,y,z*s);
  }
  snowG.computeVertexNormals();
  // jagged snow line
  const snowMat = MAT.snow.clone(); snowMat.flatShading=true;
  const snow=new THREE.Mesh(snowG, snowMat); snow.castShadow=true; snow.receiveShadow=true;
  g.add(snow);
  // ridge ribs
  for(let i=0;i<9;i++){
    const a=i/9*TAU+0.2;
    const rib=new THREE.Mesh(new THREE.ConeGeometry(1.5,9,4), MAT.mountain);
    rib.position.set(Math.cos(a)*10.0, 11, Math.sin(a)*10.0);
    rib.rotation.z=Math.cos(a)*0.3; rib.rotation.x=-Math.sin(a)*0.3;
    rib.castShadow=true; g.add(rib);
  }
  g.position.set(-26, 3.6, -34);
  g.userData.grounded = 3.6;
  ISLE.add(g);
})();

/* ============================== FLOATING ISLETS ============================== */
const islets=[];
function miniIsland(r, opts={}){
  const g=new THREE.Group();
  // top disc
  const seg=40, rings=6;
  const pos=[],col=[],idx=[];
  const c=new THREE.Color();
  for(let j=0;j<=rings;j++){
    const rho=j/rings;
    for(let i=0;i<=seg;i++){
      const th=i/seg*TAU;
      const wob=1+0.14*Math.sin(3*th+1.1)+0.07*Math.sin(5*th);
      const x=Math.cos(th)*r*rho*wob, z=Math.sin(th)*r*rho*wob;
      const y=1.0-rho*rho*0.5 + (fbm(th*2,rho*3,2)-0.5)*0.5;
      pos.push(x,y,z); c.setRGB(0.85,0.95,0.8); col.push(c.r,c.g,c.b);
    }
  }
  for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){
    const a=j*(seg+1)+i,b=a+1,cc=a+seg+1,d=cc+1; idx.push(a,b,cc, b,d,cc);
  }
  const tg=new THREE.BufferGeometry();
  tg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  tg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const uvs=[]; for(let j=0;j<=rings;j++)for(let i=0;i<=seg;i++) uvs.push(i/seg*6, j/rings*6);
  tg.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  tg.setIndex(idx); tg.computeVertexNormals();
  const top=new THREE.Mesh(tg,MAT.grass); top.castShadow=true; top.receiveShadow=true; g.add(top);
  // tapered bottom
  const bp=[],bc=[],bi=[];
  const prof=[[0,1.0],[2.2,0.97],[4.5,0.86],[7.0,0.68],[9.5,0.46],[12,0.24],[14,0.06]];
  const bands=[[0,0x3b3a38],[2.0,0x6d4a33],[4.0,0xa8794a],[6.5,0x7a5236],[9.5,0x4a3f38],[14,0x2a2523]];
  for(let k=0;k<prof.length;k++){
    const [dy,rf]=prof[k]; const sc=r/9;
    for(let i=0;i<=seg;i++){
      const th=i/seg*TAU;
      const wob=1+0.14*Math.sin(3*th+1.1)+0.07*Math.sin(5*th);
      pos.length; // noop
      bp.push(Math.cos(th)*r*rf*wob*sc*1.0, 0.6-dy*sc, Math.sin(th)*r*rf*wob*sc);
      let cc2=bands[0][1]; for(const [d,col2] of bands) if(dy*sc>=d) cc2=col2;
      c.setHex(cc2); const sh=0.8+0.2*(1-dy/14); bc.push(c.r*sh,c.g*sh,c.b*sh);
    }
  }
  for(let k=0;k<prof.length-1;k++)for(let i=0;i<seg;i++){
    const a=k*(seg+1)+i,b=a+1,cc=a+seg+1,d=cc+1; bi.push(a,b,cc, b,d,cc);
  }
  const bg=new THREE.BufferGeometry();
  bg.setAttribute('position',new THREE.Float32BufferAttribute(bp,3));
  bg.setAttribute('color',new THREE.Float32BufferAttribute(bc,3));
  const buvs=[]; for(let k=0;k<prof.length;k++)for(let i=0;i<=seg;i++) buvs.push(i/seg*6, k*0.4);
  bg.setAttribute('uv',new THREE.Float32BufferAttribute(buvs,2));
  bg.setIndex(bi); bg.computeVertexNormals();
  const bot=new THREE.Mesh(bg,MAT.rock); bot.castShadow=true; bot.receiveShadow=true; g.add(bot);
  return g;
}
function placeIslet(ang, dist, r, build, bobAmp=0.9){
  const g=miniIsland(r);
  const th=ang;
  g.position.set(Math.cos(th)*dist*RX, rr(-3,3), Math.sin(th)*dist);
  build(g,r);
  g.userData.ph=rnd(); g.userData.baseY=g.position.y; g.userData.bobAmp=bobAmp;
  scene.add(g); islets.push(g);
  return g;
}
onTick(t=>{
  for(const g of islets){
    g.position.y = g.userData.baseY + Math.sin(TAU12*t*1 + g.userData.ph*TAU)*g.userData.bobAmp;
    g.rotation.z = Math.sin(TAU12*t + g.userData.ph*TAU)*0.012;
    g.rotation.x = Math.cos(TAU12*t + g.userData.ph*TAU*0.7)*0.012;
  }
});
