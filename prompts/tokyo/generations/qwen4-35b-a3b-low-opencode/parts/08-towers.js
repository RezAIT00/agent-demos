/* ============================== LATTICE TOWER BUILDER ============================== */
function latticeShaft({height, sides=12, rBase, rTop, waist=0.0, waistAt=0.6, segH=3.2,
                       colorA=0xf2f4f7, colorB=0xd8342c, bands=false, braceEvery=1, thick=0.22}){
  const g=new THREE.Group(); const bm=new Beams();
  const rings=[];
  const nSeg=Math.max(2, Math.round(height/segH));
  for(let s=0;s<=nSeg;s++){
    const t=s/nSeg, y=t*height;
    let r = rBase + (rTop-rBase)*t;
    if(waist>0){
      const w = Math.exp(-Math.pow((t-waistAt)/0.22,2));
      r *= (1-waist*w);
    }
    const ring=[];
    for(let i=0;i<sides;i++){
      const a=i/sides*TAU + (s%2?0.5/sides:0)*0;
      ring.push(new THREE.Vector3(Math.cos(a)*r, y, Math.sin(a)*r));
    }
    rings.push(ring);
  }
  const colAt=(t)=> bands ? (((t*height)|0)%2 ? colorB : colorA) : colorA;
  // verticals
  for(let s=0;s<nSeg;s++){
    for(let i=0;i<sides;i++){
      const a=rings[s][i], b=rings[s+1][i];
      bm.add(a,b, thick*(1.2-0.5*(s/nSeg)), thick*(1.2-0.5*(s/nSeg)), colAt((s+0.5)/nSeg*height));
    }
  }
  // horizontals + diagonals
  for(let s=0;s<=nSeg;s++){
    const c = bands ? (s%2?colorB:colorA) : colorA;
    if(s%braceEvery===0){
      for(let i=0;i<sides;i++) bm.add(rings[s][i], rings[s][(i+1)%sides], thick*0.8, thick*0.8, c);
    }
    if(s<nSeg){
      for(let i=0;i<sides;i++){
        if((i+s)%2===0) bm.add(rings[s][i], rings[s+1][(i+1)%sides], thick*0.55, thick*0.55, c);
        else bm.add(rings[s][(i+1)%sides], rings[s+1][i], thick*0.55, thick*0.55, c);
      }
    }
  }
  g.add(bm.build(std({color:0xffffff, roughness:.5, metalness:.15})));
  g.userData.rings=rings;
  return g;
}
function deckRing(radius, thick, h, mat, glowMat){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius*0.94,h,26,1),mat);
  body.castShadow=true; body.receiveShadow=true; g.add(body);
  const win=new THREE.Mesh(new THREE.CylinderGeometry(radius*1.005,radius*1.005,h*0.42,26,1,true),glowMat);
  win.position.y=h*0.06; g.add(win);
  const rail=new THREE.Mesh(new THREE.TorusGeometry(radius*1.02,thick*0.5,6,26),mat);
  rail.rotation.x=Math.PI/2; rail.position.y=h*0.55; rail.castShadow=true; g.add(rail);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(radius*0.9,radius*1.02,h*0.16,26),mat);
  cap.position.y=h*0.58; cap.castShadow=true; g.add(cap);
  return g;
}

/* ---- TOKYO SKYTREE ---- */
(function skytree(){
  const g=new THREE.Group();
  const shaft=latticeShaft({height:46, sides:12, rBase:5.0, rTop:1.25, waist:0.20, waistAt:0.62,
    segH:3.0, colorA:0xf4f6f9, thick:0.24});
  g.add(shaft);
  // splayed base legs
  const bm=new Beams();
  for(let i=0;i<12;i++){
    const a=i/12*TAU;
    bm.add(new THREE.Vector3(Math.cos(a)*5.0,0,Math.sin(a)*5.0),
           new THREE.Vector3(Math.cos(a)*9.6,-0.2,Math.sin(a)*9.6), 0.5,0.5, 0xe8ecf1);
  }
  g.add(bm.build(std({color:0xffffff,roughness:.5})));
  const base=new THREE.Mesh(new THREE.CylinderGeometry(9.9,10.4,1.1,32),MAT.stone);
  base.position.y=-0.3; base.receiveShadow=true; base.castShadow=true; g.add(base);
  const d1=deckRing(4.3,0.3,2.4,MAT.white,MAT.glass); d1.position.y=30.5; g.add(d1);
  const d2=deckRing(2.5,0.24,1.9,MAT.white,MAT.glass); d2.position.y=42.5; g.add(d2);
  // antenna
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.5,16,10),MAT.white);
  ant.position.y=54; ant.castShadow=true; g.add(ant);
  const tip=new THREE.Mesh(new THREE.ConeGeometry(0.16,2.4,8),std({color:0xff4433,emissive:0xff2211,emissiveIntensity:1.2}));
  tip.position.y=63; g.add(tip);
  const beacon=new THREE.PointLight(0xff5533,1.5,10,2); beacon.position.y=63; g.add(beacon);
  onTick(t=>{ tip.material.emissiveIntensity = 0.6+1.4*Math.pow(0.5+0.5*Math.sin(TAU12*t*4),3); });
  g.position.set(20, 4.0, -20);
  g.userData.grounded = 4.0;
  ISLE.add(g);
})();

/* ---- TOKYO TOWER ---- */
(function tokyoTower(){
  const g=new THREE.Group();
  // four splayed legs converging
  const bm=new Beams();
  const legN=4, legR=6.4;
  const prof=[[0,legR],[6,legR*0.86],[12,legR*0.66],[17,legR*0.46],[21,legR*0.34],[26,legR*0.25],[31,legR*0.19]];
  // build legs as chains
  for(let i=0;i<legN;i++){
    const a=i/legN*TAU+Math.PI/4;
    let prev=new THREE.Vector3(Math.cos(a)*legR, 0, Math.sin(a)*legR);
    for(let k=1;k<prof.length;k++){
      const [y,r]=prof[k];
      const cur=new THREE.Vector3(Math.cos(a)*r, y, Math.sin(a)*r);
      const t=(k)/ (prof.length-1);
      const col = (Math.floor(y/3.4)%2)?0xd8342c:0xf4f6f9;
      bm.add(prev,cur,0.42-0.16*t,0.42-0.16*t,col);
      prev=cur;
    }
  }
  // lattice between adjacent legs, per band
  const levels=[0,3.4,6.8,10.2,13.6,17,21,24,27.5,31];
  const radAt=(y)=>{ for(let k=1;k<prof.length;k++){ if(y<=prof[k][0]){ const [y0,r0]=prof[k-1],[y1,r1]=prof[k];
      const t=(y-y0)/(y1-y0); return r0+(r1-r0)*t; } } return prof[prof.length-1][1]; };
  const ptAt=(y,i)=>{const a=i/legN*TAU+Math.PI/4, r=radAt(y); return new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);};
  for(let k=0;k<levels.length-1;k++){
    const y0=levels[k], y1=levels[k+1];
    const col=(k%2)?0xd8342c:0xf4f6f9;
    for(let i=0;i<legN;i++){
      bm.add(ptAt(y1,i), ptAt(y0,(i+1)%legN), 0.17,0.17, col);
      bm.add(ptAt(y1,(i+1)%legN), ptAt(y0,i), 0.17,0.17, col);
    }
  }
  for(let k=1;k<levels.length;k++){
    const col=(k%2)?0xd8342c:0xf4f6f9;
    for(let i=0;i<legN;i++) bm.add(ptAt(levels[k],i), ptAt(levels[k],(i+1)%legN), 0.2,0.2, col);
  }
  g.add(bm.build(std({color:0xffffff,roughness:.5,metalness:.15})));
  const base=new THREE.Mesh(new THREE.CylinderGeometry(7.6,8.2,1.0,4),MAT.stone);
  base.position.y=-0.3; base.rotation.y=Math.PI/4; base.receiveShadow=true; base.castShadow=true; g.add(base);
  // main observation deck (octagonal)
  const md=new THREE.Mesh(new THREE.CylinderGeometry(3.5,3.2,2.6,8),std({color:0xf4f6f9,roughness:.5}));
  md.position.y=22.2; md.rotation.y=Math.PI/8; md.castShadow=true; g.add(md);
  const mw=new THREE.Mesh(new THREE.CylinderGeometry(3.52,3.52,1.1,8,1,true),MAT.glass);
  mw.position.y=22.4; mw.rotation.y=Math.PI/8; g.add(mw);
  const mr=new THREE.Mesh(new THREE.CylinderGeometry(3.7,3.5,0.5,8),std({color:0xd8342c,roughness:.5}));
  mr.position.y=23.7; mr.rotation.y=Math.PI/8; mr.castShadow=true; g.add(mr);
  // top deck
  const td=new THREE.Mesh(new THREE.CylinderGeometry(1.7,1.6,1.6,8),std({color:0xf4f6f9,roughness:.5}));
  td.position.y=31.5; td.rotation.y=Math.PI/8; td.castShadow=true; g.add(td);
  const tw=new THREE.Mesh(new THREE.CylinderGeometry(1.72,1.72,0.8,8,1,true),MAT.glass);
  tw.position.y=31.6; tw.rotation.y=Math.PI/8; g.add(tw);
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.34,10,8),std({color:0xf4f6f9}));
  ant.position.y=37.5; ant.castShadow=true; g.add(ant);
  const tip=new THREE.Mesh(new THREE.SphereGeometry(0.3,8,6),std({color:0xff4433,emissive:0xff2211,emissiveIntensity:1.4}));
  tip.position.y=42.8; g.add(tip);
  onTick(t=>{ tip.material.emissiveIntensity=0.5+1.6*Math.pow(0.5+0.5*Math.sin(TAU12*t*4+1.2),3); });
  g.position.set(-2, 4.2, 16);
  g.userData.grounded = 4.2;
  ISLE.add(g);
})();
