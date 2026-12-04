/* ---- more generated textures ---- */
TEX.latticeWhite = makeTex(128,256,(g,w,h)=>{
  g.clearRect(0,0,w,h); g.fillStyle='#f2f4f7'; g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(120,130,145,0.55)'; g.lineWidth=3;
  for(let i=-6;i<12;i++){g.beginPath();g.moveTo(i*22,0);g.lineTo(i*22+h*0.5,h);g.stroke();
    g.beginPath();g.moveTo(i*22,0);g.lineTo(i*22-h*0.5,h);g.stroke();}
});
TEX.latticeRed = makeTex(128,256,(g,w,h)=>{
  g.fillStyle='#d8342c'; g.fillRect(0,0,w,h);
  g.fillStyle='rgba(255,255,255,0.9)'; g.fillRect(0,0,w,h*0.34); g.fillRect(0,h*0.68,w,h*0.32);
  g.strokeStyle='rgba(90,20,16,0.5)'; g.lineWidth=3;
  for(let i=-6;i<12;i++){g.beginPath();g.moveTo(i*22,0);g.lineTo(i*22+h*0.5,h);g.stroke();
    g.beginPath();g.moveTo(i*22,0);g.lineTo(i*22-h*0.5,h);g.stroke();}
});
TEX.lantern = makeTex(128,128,(g,w,h)=>{
  const grd=g.createRadialGradient(w*0.5,h*0.45,4,w*0.5,h*0.5,w*0.6);
  grd.addColorStop(0,'#ff6a4a'); grd.addColorStop(0.6,'#e0261c'); grd.addColorStop(1,'#8e120c');
  g.fillStyle=grd; g.fillRect(0,0,w,h);
  g.fillStyle='#1a0d08'; g.font='bold 62px serif'; g.textAlign='center'; g.textBaseline='middle';
  g.fillText('雷',w*0.5,h*0.5);
  g.strokeStyle='rgba(20,10,6,0.5)'; g.lineWidth=2;
  for(let y=10;y<h;y+=16){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
});
TEX.vending = makeTex(128,192,(g,w,h)=>{
  g.fillStyle='#101820'; g.fillRect(0,0,w,h);
  g.fillStyle='#e8f4ff'; g.fillRect(6,6,w-12,h*0.52);
  for(let r=0;r<4;r++)for(let c=0;c<5;c++){
    g.fillStyle=`hsl(${(rnd()*360)|0},85%,${55+rnd()*15}%)`;
    g.fillRect(10+c*22,10+r*24,18,20);}
  g.fillStyle='#20262e'; g.fillRect(6,h*0.58,w-12,h*0.2);
  g.fillStyle='#7fe3ff'; g.fillRect(10,h*0.6,30,26);
  g.fillStyle='#ffcf4a'; g.fillRect(w-42,h*0.6,32,26);
});
TEX.billboard = makeTex(256,256,(g,w,h)=>{
  g.fillStyle='#0b1020'; g.fillRect(0,0,w,h);
  const cols=['#ff2d6f','#20e0ff','#ffd23f','#7CFF6B','#ff7a18','#b06bff'];
  for(let i=0;i<26;i++){
    g.fillStyle=cols[(rnd()*cols.length)|0]; g.globalAlpha=rr(.5,1);
    g.fillRect(rnd()*w,rnd()*h,rr(12,90),rr(6,40));
  }
  g.globalAlpha=1;
  g.fillStyle='#ffffff'; g.beginPath(); g.arc(w*0.5,h*0.42,34,0,TAU); g.fill();
  g.fillStyle='#ff2d6f'; g.beginPath(); g.arc(w*0.5,h*0.42,18,0,TAU); g.fill();
  g.fillStyle='#ffffff';
  for(let i=0;i<5;i++) g.fillRect(20+i*46,h-40,32,10);
});
TEX.roofTile = makeTex(128,128,(g,w,h)=>{
  g.fillStyle='#5c6470'; g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(30,34,42,0.6)'; g.lineWidth=2;
  for(let y=0;y<h;y+=12){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
  for(let x=0;x<w;x+=10){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}
});
TEX.wood = makeTex(128,128,(g,w,h)=>{
  g.fillStyle='#8a5a30'; g.fillRect(0,0,w,h);
  for(let i=0;i<70;i++){g.strokeStyle=`rgba(${(60+rnd()*70)|0},${(35+rnd()*40)|0},${(15+rnd()*25)|0},${rr(.2,.55)})`;
    g.lineWidth=rr(1,3); g.beginPath(); g.moveTo(0,rnd()*h); g.bezierCurveTo(w*0.3,rnd()*h,w*0.7,rnd()*h,w,rnd()*h); g.stroke();}
});
TEX.stone = makeTex(128,128,(g,w,h)=>{
  g.fillStyle='#8d8a82'; g.fillRect(0,0,w,h);
  for(let i=0;i<900;i++){g.fillStyle=`rgba(${(110+rnd()*80)|0},${(108+rnd()*78)|0},${(100+rnd()*70)|0},${rr(.25,.7)})`;
    g.fillRect(rnd()*w,rnd()*h,rr(3,10),rr(3,8));}
});
TEX.koi = makeTex(128,128,(g,w,h)=>{
  g.fillStyle='#1d6f8c'; g.fillRect(0,0,w,h);
  for(let i=0;i<22;i++){g.fillStyle=rnd()<0.5?'#ff5a2a':'#ffffff';
    g.beginPath();g.ellipse(rnd()*w,rnd()*h,rr(4,10),rr(3,6),rnd()*TAU,0,TAU);g.fill();}
});

/* ============================== MATERIALS ============================== */
const MAT = {};
const std = (o)=>new THREE.MeshStandardMaterial(o);
MAT.grass   = std({map:TEX.grass, roughness:.95, metalness:0, vertexColors:true});
MAT.rock    = std({map:TEX.rock, roughness:.95, metalness:0, vertexColors:true});
MAT.gravel  = std({map:TEX.gravel, roughness:1, metalness:0});
MAT.wood    = std({map:TEX.wood, roughness:.85, metalness:0});
MAT.stone   = std({map:TEX.stone, roughness:.92, metalness:0});
MAT.tile    = std({map:TEX.roofTile, roughness:.72, metalness:.05});
MAT.white   = std({color:0xf3f5f8, roughness:.55, metalness:.05});
MAT.cream   = std({color:0xf6efdf, roughness:.8});
MAT.redWood = std({color:0xd0392b, roughness:.6});
MAT.vermil  = std({color:0xe8452c, roughness:.5});
MAT.darkWood= std({color:0x3a2a1e, roughness:.85});
MAT.gold    = std({color:0xe8b23a, roughness:.3, metalness:.85});
MAT.black   = std({color:0x181a1e, roughness:.6});
MAT.glass   = std({color:0x9fd8ff, roughness:.15, metalness:.3, transparent:true, opacity:.55});
MAT.leafPink= std({color:0xffb7d2, roughness:.9, flatShading:true});
MAT.leafDeep= std({color:0xe98bb4, roughness:.9, flatShading:true});
MAT.leafRed = std({color:0xd8402a, roughness:.9, flatShading:true});
MAT.leafOrg = std({color:0xef7a22, roughness:.9, flatShading:true});
MAT.pine    = std({color:0x2f6b3a, roughness:.95, flatShading:true});
MAT.pineDk  = std({color:0x1f4d2c, roughness:.95, flatShading:true});
MAT.bamboo  = std({color:0x8fbf46, roughness:.85});
MAT.trunk   = std({color:0x5a4030, roughness:.95});
MAT.snow    = std({color:0xfbfdff, roughness:.75, flatShading:true});
MAT.mountain= std({color:0x66748c, roughness:.95, flatShading:true});
MAT.emitRed = std({color:0xff3a24, emissive:0xff2a10, emissiveIntensity:1.5, roughness:.5});
MAT.emitWarm= std({color:0xffd9a0, emissive:0xffb455, emissiveIntensity:1.6, roughness:.5});
MAT.emitCool= std({color:0xbfe9ff, emissive:0x66d6ff, emissiveIntensity:1.2, roughness:.4});
MAT.taxi    = std({color:0x14161a, roughness:.35, metalness:.4});
MAT.bus     = std({color:0x2f7fd0, roughness:.45, metalness:.2});
MAT.umbrella= std({color:0xffffff, roughness:.7, side:THREE.DoubleSide});
