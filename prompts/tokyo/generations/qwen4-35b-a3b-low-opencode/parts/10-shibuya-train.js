/* ============================== SHIBUYA CROSSING ============================== */
const SHIBUYA = new THREE.Vector3(-10, 4.0, -22);
(function shibuya(){
  const g=new THREE.Group();
  const S=17;   // half size of the block
  // asphalt with the scramble pattern
  const tex = makeTex(512,512,(c,w,h)=>{
    c.fillStyle='#2a2c31'; c.fillRect(0,0,w,h);
    for(let i=0;i<2500;i++){c.fillStyle=`rgba(${(40+rnd()*40)|0},${(42+rnd()*40)|0},${(48+rnd()*40)|0},.5)`;c.fillRect(rnd()*w,rnd()*h,3,3);}
    c.strokeStyle='rgba(240,240,235,0.9)'; c.lineWidth=7;
    const zebra=(x0,y0,x1,y1,n)=>{ for(let i=0;i<n;i++){ const t0=i/n, t1=(i+0.55)/n;
      c.beginPath(); c.moveTo(x0+(x1-x0)*t0, y0+(y1-y0)*t0); c.lineTo(x0+(x1-x0)*t1, y0+(y1-y0)*t1); c.stroke(); } };
    const cx=w*0.5, cy=h*0.5;
    // four straight crosswalks
    zebra(cx-150,cy-190,cx-150,cy+190,16);
    zebra(cx+150,cy-190,cx+150,cy+190,16);
    zebra(cx-190,cy-150,cx+190,cy-150,16);
    zebra(cx-190,cy+150,cx+190,cy+150,16);
    // diagonal scramble
    c.lineWidth=6;
    zebra(cx-118,cy-118,cx+118,cy+118,14);
    zebra(cx+118,cy-118,cx-118,cy+118,14);
    // centre island markings
    c.strokeStyle='rgba(240,240,235,0.55)'; c.lineWidth=4;
    c.strokeRect(cx-108,cy-108,216,216);
  });
  const road=new THREE.Mesh(new THREE.PlaneGeometry(S*2.35,S*2.35),std({map:tex,roughness:.9}));
  road.rotation.x=-Math.PI/2; road.position.y=0.06; road.receiveShadow=true; g.add(road);
  // kerbs / sidewalks around the block
  const kerb=new THREE.Mesh(new THREE.BoxGeometry(S*2.5,0.5,S*2.5),std({color:0x9aa0a6,roughness:.9}));
  kerb.position.y=-0.16; kerb.receiveShadow=true; g.add(kerb);

  /* ---- surrounding buildings with glowing billboards ---- */
  const bld=[[-1,-1,11,19],[ 1,-1,10,15],[ 1, 1,12,22],[-1, 1,9,13],
             [ 0,-1.6,8.5,11],[1.6,0,9,16],[0,1.6,10,13],[-1.6,0,8.5,10]];
  for(const [bx,bz,bw,bh] of bld){
    const b=new THREE.Group();
    const w=bw, d=bw*rr(0.8,1.1);
    const body=new THREE.Mesh(new THREE.BoxGeometry(w,bh,d),std({color:0x596270,roughness:.65,metalness:.1}));
    body.position.y=bh*0.5; body.castShadow=true; body.receiveShadow=true; b.add(body);
    // billboard faces on two sides
    const bt=makeTex(256,256,(c,ww,hh)=>{
      c.fillStyle='#05070e'; c.fillRect(0,0,ww,hh);
      const cols=['#ff2d6f','#20e0ff','#ffd23f','#7CFF6B','#ff7a18','#b06bff','#ffffff'];
      for(let i=0;i<34;i++){ c.fillStyle=cols[(rnd()*cols.length)|0]; c.globalAlpha=rr(.55,1);
        c.fillRect(rnd()*ww,rnd()*hh,rr(14,110),rr(8,46)); }
      c.globalAlpha=1;
      for(let i=0;i<9;i++){ c.fillStyle='rgba(255,255,255,0.92)'; c.fillRect(18+rnd()*(ww-70), 20+rnd()*(hh-60), rr(24,60), rr(6,14)); }
    });
    const bbMat=std({map:bt, emissive:0xffffff, emissiveMap:bt, emissiveIntensity:1.15, roughness:.5});
    const f1=new THREE.Mesh(new THREE.PlaneGeometry(w*0.92,bh*0.62),bbMat);
    f1.position.set(0,bh*0.62,d*0.5+0.06); b.add(f1);
    const f2=new THREE.Mesh(new THREE.PlaneGeometry(w*0.92,bh*0.5),bbMat);
    f2.position.set(w*0.5+0.06,bh*0.55,0); f2.rotation.y=Math.PI/2; b.add(f2);
    // window grid
    for(let r=0;r<Math.floor(bh/2.2);r++){
      const win=new THREE.Mesh(new THREE.PlaneGeometry(w*0.9,0.7),std({color:0x101820,emissive:0x88bbff,emissiveIntensity:0.35}));
      win.position.set(0,1.4+r*2.2,-d*0.5-0.06); win.rotation.y=Math.PI; b.add(win);
    }
    b.position.set(bx*S*1.12, 0, bz*S*1.12);
    g.add(b);
  }
  /* ---- crowd ---- */
  const NPEOPLE=150;
  const lanes=[];
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(let i=0;i<8;i++){
    if(i<4){ // straight crossings
      const a=corners[i], b=corners[(i+1)%4];
      lanes.push([new THREE.Vector3(a[0]*S*0.86,0,a[1]*S*0.86), new THREE.Vector3(b[0]*S*0.86,0,b[1]*S*0.86)]);
    } else {  // diagonals
      const D=[[0,2],[1,3],[2,0],[3,1]][i-4];
      lanes.push([new THREE.Vector3(corners[D[0]][0]*S*0.8,0,corners[D[0]][1]*S*0.8),
                  new THREE.Vector3(corners[D[1]][0]*S*0.8,0,corners[D[1]][1]*S*0.8)]);
    }
  }
  const bodyG=new THREE.BoxGeometry(0.34,0.62,0.26);
  const headG=new THREE.SphereGeometry(0.15,7,6);
  const umbG=new THREE.ConeGeometry(0.42,0.3,8);
  const peopleIM=new THREE.InstancedMesh(bodyG,std({color:0xffffff,roughness:.8}),NPEOPLE);
  const headIM=new THREE.InstancedMesh(headG,std({color:0xf0c9a0,roughness:.8}),NPEOPLE);
  const umbIM=new THREE.InstancedMesh(umbG,MAT.umbrella,NPEOPLE);
  const col=new THREE.Color();
  const palette=[0xe8452c,0x2f6fb0,0xf2c14e,0x7cb342,0x8e44ad,0xe67e22,0x16a085,0xdfe4ea,0x2c3e50,0xff8fa3];
  const pdata=[];
  for(let i=0;i<NPEOPLE;i++){
    const li=i%8;
    pdata.push({lane:lanes[li], off:rnd(), speed:2+((rnd()*3)|0), hue:palette[(rnd()*palette.length)|0],
      umbrella:rnd()<0.3, side:rnd()<0.5?1:-1, ph:rnd()});
    peopleIM.setColorAt(i,col.set(pdata[i].hue));
  }
  peopleIM.castShadow=true; headIM.castShadow=true; umbIM.castShadow=true;
  g.add(peopleIM,headIM,umbIM);
  const CYC=6.0;   // 6 s light cycle => 2 cycles per 12 s loop
  onTick(t=>{
    const cycle=((t%CYC)/CYC);
    for(let i=0;i<NPEOPLE;i++){
      const p=pdata[i];
      const [A,B]=p.lane;
      let pos;
      if(cycle<0.46){
        const k=clamp((cycle - p.off*0.10)/0.40,0,1);
        const e=smooth(k);
        pos=new THREE.Vector3().lerpVectors(A,B,e);
        pos.x+=p.side*0.9*Math.sin(e*Math.PI); pos.z+=p.side*0.5*Math.sin(e*Math.PI);
      } else {
        // walk back around the block on a bezier bulge
        const k=clamp((cycle-0.50 - p.off*0.08)/0.44,0,1);
        const e=smooth(k);
        const mid=new THREE.Vector3().addVectors(A,B).multiplyScalar(0.5);
        const out=mid.clone().normalize().multiplyScalar(S*1.55);
        const C=out;
        const ia=1-e;
        pos=new THREE.Vector3(
          ia*ia*B.x+2*ia*e*C.x+e*e*A.x, 0,
          ia*ia*B.z+2*ia*e*C.z+e*e*A.z);
      }
      const bob=Math.abs(Math.sin(TAU12*t*8*p.speed + p.ph*TAU))*0.09;
      _m.compose(_v1.set(pos.x, 0.42+bob, pos.z), _q.setFromEuler(new THREE.Euler(0, Math.atan2(B.x-A.x,B.z-A.z),0)), _s.setScalar(1));
      peopleIM.setMatrixAt(i,_m);
      headIM.setMatrixAt(i,_m.clone().setPosition(pos.x,0.90+bob,pos.z));
      if(p.umbrella){
        _m.compose(_v1.set(pos.x,1.16+bob,pos.z),_q.setFromEuler(new THREE.Euler(0,0,Math.sin(TAU12*t*3+p.ph)*0.06)),_s.setScalar(1));
        umbIM.setMatrixAt(i,_m);
      } else {
        _m.makeScale(0,0,0); umbIM.setMatrixAt(i,_m);
      }
    }
    peopleIM.instanceMatrix.needsUpdate=true; headIM.instanceMatrix.needsUpdate=true; umbIM.instanceMatrix.needsUpdate=true;
  });
  /* ---- cars ---- */
  const NCARS=16;
  const carG=new THREE.BoxGeometry(1.5,0.6,0.8);
  const carIM=new THREE.InstancedMesh(carG,std({color:0xffffff,roughness:.35,metalness:.4}),NCARS);
  const topG=new THREE.BoxGeometry(0.9,0.34,0.75);
  const topIM=new THREE.InstancedMesh(topG,std({color:0xffffff,roughness:.4}),NCARS);
  const cdata=[]; const ccol=new THREE.Color();
  for(let i=0;i<NCARS;i++){
    const axis=i%2, dir=(i<NCARS/2?1:-1);
    cdata.push({axis,dir,off:rnd(),speed:rr(0.9,1.15),col: i%5===0?0x101216:(i%7===0?0x2f7fd0:pick([0xe8e8e8,0xc0392b,0x2c3e50,0xf39c12,0x16a085]))});
    carIM.setColorAt(i,ccol.set(cdata[i].col)); topIM.setColorAt(i,ccol.set(0x22262c));
  }
  carIM.castShadow=true; topIM.castShadow=true;
  g.add(carIM,topIM);
  onTick(t=>{
    const cycle=((t%CYC)/CYC);
    const walking = cycle<0.46;
    for(let i=0;i<NCARS;i++){
      const c=cdata[i];
      let s=(cyc(t, 2*c.dir, c.off)*2-1)*S*1.25;
      if(walking){ s = clamp(s, -S*0.62, S*0.62); if(Math.abs(s)>S*0.6) s=Math.sign(s)*S*0.62; }
      const x=c.axis? s : S*0.42*c.dir, z=c.axis? S*0.42*c.dir : s;
      _m.compose(_v1.set(x,0.42,z),_q.setFromEuler(new THREE.Euler(0, c.axis?0:Math.PI/2,0)),_s.set(1,1,1));
      carIM.setMatrixAt(i,_m);
      _m.compose(_v1.set(x,0.86,z),_q.setFromEuler(new THREE.Euler(0, c.axis?0:Math.PI/2,0)),_s.set(1,1,1));
      topIM.setMatrixAt(i,_m);
    }
    carIM.instanceMatrix.needsUpdate=true; topIM.instanceMatrix.needsUpdate=true;
  });
  // traffic lights
  for(const [lx,lz] of [[S*0.95,S*0.95],[-S*0.95,S*0.95],[S*0.95,-S*0.95],[-S*0.95,-S*0.95]]){
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,2.6,6),MAT.black);
    pole.position.set(lx,1.3,lz); g.add(pole);
    const box=new THREE.Mesh(new THREE.BoxGeometry(0.36,0.9,0.36),MAT.black);
    box.position.set(lx,2.7,lz); g.add(box);
    const gr=new THREE.Mesh(new THREE.SphereGeometry(0.14,8,6),std({color:0x33ff66,emissive:0x22ff55,emissiveIntensity:1.4}));
    gr.position.set(lx,2.55,lz+0.2); g.add(gr);
    const rd=new THREE.Mesh(new THREE.SphereGeometry(0.14,8,6),std({color:0xff3322,emissive:0xff2211,emissiveIntensity:0.2}));
    rd.position.set(lx,2.9,lz+0.2); g.add(rd);
    onTick(t=>{ const w=((t%CYC)/CYC)<0.46;
      gr.material.emissiveIntensity = w?1.8:0.1; rd.material.emissiveIntensity = w?0.1:1.8; });
  }
  g.position.copy(SHIBUYA);
  g.userData.grounded=4.0;
  ISLE.add(g);
})();

/* ============================== SHINKANSEN ============================== */
(function shinkansen(){
  const pts=[];
  const NP=28;
  for(let i=0;i<NP;i++){
    const th=i/NP*TAU;
    const r=coast(th)*0.80;
    pts.push(new THREE.Vector3(Math.cos(th)*r*RX, 0, Math.sin(th)*r));
  }
  const curve=new THREE.CatmullRomCurve3(pts,true,'catmullrom',0.5);
  const LEN=curve.getLength();
  const NS=220;
  // viaduct deck
  const deckG=new THREE.BoxGeometry(1,1,1);
  const deckIM=new THREE.InstancedMesh(deckG,std({color:0xc3cad2,roughness:.6}),NS);
  const railIM=new THREE.InstancedMesh(deckG,std({color:0x9aa3ad,roughness:.5}),NS);
  const pilG=new THREE.BoxGeometry(1,1,1);
  const pilIM=new THREE.InstancedMesh(pilG,std({map:TEX.stone,roughness:.9}),Math.ceil(NS/5));
  let pi=0;
  const up=new THREE.Vector3(0,1,0);
  for(let i=0;i<NS;i++){
    const t=i/NS;
    const p=curve.getPointAt(t), tan=curve.getTangentAt(t);
    const gy=groundH(p.x,p.z);
    const y=Math.max(gy+7.0, 11.0);
    const len=LEN/NS*1.12;
    const ang=Math.atan2(tan.x,tan.z);
    _m.compose(_v1.set(p.x,y,p.z),_q.setFromEuler(new THREE.Euler(0,ang,0)),_s.set(3.9,0.62,len));
    deckIM.setMatrixAt(i,_m);
    _m.compose(_v1.set(p.x,y+0.46,p.z),_q.setFromEuler(new THREE.Euler(0,ang,0)),_s.set(3.3,0.26,len));
    railIM.setMatrixAt(i,_m);
    if(i%5===0 && pi<pilIM.count){
      const h=y-gy+0.5;
      _m.compose(_v1.set(p.x,gy+h*0.5-0.4,p.z),_q.setFromEuler(new THREE.Euler(0,ang,0)),_s.set(1.6,h,2.2));
      pilIM.setMatrixAt(pi++,_m);
    }
  }
  pilIM.count=pi;
  deckIM.castShadow=true; deckIM.receiveShadow=true; railIM.castShadow=true; pilIM.castShadow=true;
  ISLE.add(deckIM,railIM,pilIM);
  // side girders
  const girderIM=new THREE.InstancedMesh(deckG,std({color:0x5b7fa6,roughness:.5}),NS*2);
  let gi=0;
  for(const sz of [-1,1]){
    for(let i=0;i<NS;i++){
      const t=i/NS, p=curve.getPointAt(t), tan=curve.getTangentAt(t);
      const gy=groundH(p.x,p.z); const y=Math.max(gy+7.0,11.0);
      const nx=-tan.z, nz=tan.x;
      const ang=Math.atan2(tan.x,tan.z);
      _m.compose(_v1.set(p.x+nx*sz*2.7, y-0.55, p.z+nz*sz*2.7),_q.setFromEuler(new THREE.Euler(0,ang,0)),_s.set(0.5,1.5,LEN/NS*1.12));
      girderIM.setMatrixAt(gi++,_m);
    }
  }
  girderIM.castShadow=true; ISLE.add(girderIM);

  // train
  const train=new THREE.Group();
  const cars=[];
  const bodyMat=std({color:0xf7f9fb,roughness:.28,metalness:.25});
  const stripeMat=std({color:0x1f5fa8,roughness:.35,metalness:.2});
  for(let i=0;i<4;i++){
    const c=new THREE.Group();
    const L=9.5;
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(1.25,L-2.5,6,14),bodyMat);
    body.rotation.x=Math.PI/2; body.position.y=1.5; body.castShadow=true; c.add(body);
    const stripe=new THREE.Mesh(new THREE.CapsuleGeometry(1.28,L-3.2,4,14,1),stripeMat);
    stripe.rotation.x=Math.PI/2; stripe.position.y=1.15; stripe.scale.set(1,1,0.35); c.add(stripe);
    const win=new THREE.Mesh(new THREE.BoxGeometry(2.6,0.5,L-3.6),std({color:0x1a2733,roughness:.2,metalness:.4}));
    win.position.y=1.95; c.add(win);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(1.5,0.3,L-3.0),std({color:0xdfe5ea,roughness:.4}));
    roof.position.y=2.6; c.add(roof);
    if(i===0){
      const nose=new THREE.Mesh(new THREE.ConeGeometry(1.25,4.6,14),bodyMat);
      nose.rotation.x=-Math.PI/2; nose.position.set(0,1.5,L*0.5+1.4); nose.scale.set(1,1,0.62);
      nose.castShadow=true; c.add(nose);
      const cockpit=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.55,1.5),std({color:0x16222e,roughness:.2}));
      cockpit.position.set(0,2.25,L*0.5+0.4); c.add(cockpit);
    }
    if(i===3){
      const nose=new THREE.Mesh(new THREE.ConeGeometry(1.25,3.2,14),bodyMat);
      nose.rotation.x=Math.PI/2; nose.position.set(0,1.5,-L*0.5-0.9); nose.scale.set(1,1,0.62); c.add(nose);
    }
    train.add(c); cars.push({g:c,off:i*0.0265});
  }
  ISLE.add(train);
  onTick(t=>{
    const s0=cyc(t,1,0);          // exactly one lap per loop => seamless
    for(const c of cars){
      let s=(s0 - c.off); s-=Math.floor(s);
      const p=curve.getPointAt(s), tan=curve.getTangentAt(s);
      const gy=groundH(p.x,p.z); const y=Math.max(gy+7.0,11.0)+0.9;
      c.g.position.set(p.x,y,p.z);
      c.g.rotation.y=Math.atan2(tan.x,tan.z);
    }
  });
})();
