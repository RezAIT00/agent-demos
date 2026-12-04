/* ============================================================
   LANDMARKS
   ============================================================ */
/* helper: place on terrain */
function onTerrain(g, x, z, dy=0){ g.position.set(x, terrainH(x,z)+dy, z); return g; }

/* --- Tokyo Skytree: white lattice, two ring decks, antenna --- */
{
  const g = new THREE.Group();
  const B = new Batch();
  const H = 54;
  const white = 0xf2f4f6, blue = 0x3a6ea8;
  /* tapered lattice body built from stacked shrinking boxes with cross gaps */
  const levels = 22;
  for (let i=0;i<levels;i++){
    const t0 = i/levels, t1 = (i+1)/levels;
    const w0 = lerp(4.6, 1.5, Math.pow(t0,0.85)), w1 = lerp(4.6, 1.5, Math.pow(t1,0.85));
    const y0 = t0*H, h = H/levels*1.02;
    const yc = (y0 + t1*H)/2;
    /* four corner columns */
    for (const [cx,cz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      B.add('std', i%2? white : 0xdfe4e8, cx*lerp(w0,w1,0.5)/2, yc, cz*lerp(w0,w1,0.5)/2, 0.55, h, 0.55);
    }
    /* horizontal ring beam every other level */
    if (i%2===0){
      const w = lerp(w0,w1,0.5);
      B.add('std', white, 0, yc, -w/2, w, 0.4, 0.4);
      B.add('std', white, 0, yc,  w/2, w, 0.4, 0.4);
      B.add('std', white, -w/2, yc, 0, 0.4, 0.4, w);
      B.add('std', white,  w/2, yc, 0, 0.4, 0.4, w);
    }
  }
  /* observation decks: torus-like rings of boxes */
  function deck(y, R, hgt){
    const n = 22;
    for (let i=0;i<n;i++){
      const a = i/n*TAU;
      B.add('std', white, Math.cos(a)*R, y, Math.sin(a)*R, 1.15, hgt, 1.15, -a);
      B.add('glow', 0xbfe8ff, Math.cos(a)*(R+0.1), y+hgt*0.15, Math.sin(a)*(R+0.1), 0.9, hgt*0.35, 0.9, -a);
    }
    B.add('std', white, 0, y+hgt*0.75, 0, R*2.1, 0.5, R*2.1);
    B.add('std', white, 0, y-hgt*0.6, 0, R*1.9, 0.45, R*1.9);
  }
  deck(H*0.52, 3.6, 2.6);
  deck(H*0.83, 2.3, 2.0);
  /* antenna */
  B.add('std', white, 0, H+3.2, 0, 0.5, 6.4, 0.5);
  B.add('std', white, 0, H+7.2, 0, 0.3, 2.4, 0.3);
  B.add('glow', 0xff5555, 0, H+8.6, 0, 0.42, 0.42, 0.42);
  B.build(g);
  onTerrain(g, 27, 8);
  island.add(g);
}

/* --- Tokyo Tower: red/white lattice, two decks --- */
{
  const g = new THREE.Group();
  const B = new Batch();
  const H = 36;
  const red = 0xe04a2f, white = 0xf5f2ea;
  const levels = 16;
  for (let i=0;i<levels;i++){
    const t0 = i/levels, t1=(i+1)/levels;
    const w0 = lerp(6.2, 1.4, Math.pow(t0,0.8)), w1 = lerp(6.2, 1.4, Math.pow(t1,0.8));
    const yc = (t0+t1)/2*H, h = H/levels*1.02;
    const col = i<4 ? red : (i%2 ? white : red);
    for (const [cx,cz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      B.add('std', col, cx*lerp(w0,w1,0.5)/2, yc, cz*lerp(w0,w1,0.5)/2, 0.6, h, 0.6);
    }
    if (i%2===0){
      const w = lerp(w0,w1,0.5);
      B.add('std', col, 0, yc, -w/2, w, 0.42, 0.42);
      B.add('std', col, 0, yc,  w/2, w, 0.42, 0.42);
      B.add('std', col, -w/2, yc, 0, 0.42, 0.42, w);
      B.add('std', col,  w/2, yc, 0, 0.42, 0.42, w);
    }
    /* X-brace on alternating faces */
    if (i%3===1){
      const w = lerp(w0,w1,0.5)*0.98;
      B.add('std', white, 0, yc, w/2, w*0.9, 0.3, 0.3, 0, 0, 0.7);
    }
  }
  /* main deck */
  const n=20;
  for (let i=0;i<n;i++){
    const a=i/n*TAU, R=3.4;
    B.add('std', white, Math.cos(a)*R, H*0.55, Math.sin(a)*R, 1.1, 1.8, 1.1, -a);
    B.add('glow', 0xffe9b0, Math.cos(a)*(R+0.12), H*0.55, Math.sin(a)*(R+0.12), 0.85, 0.7, 0.85, -a);
  }
  B.add('std', white, 0, H*0.55+1.1, 0, 7.2, 0.5, 7.2);
  /* top deck */
  for (let i=0;i<n;i++){
    const a=i/n*TAU, R=1.9;
    B.add('std', red, Math.cos(a)*R, H*0.86, Math.sin(a)*R, 0.9, 1.2, 0.9, -a);
  }
  B.add('std', white, 0, H*0.86+0.9, 0, 4.4, 0.4, 4.4);
  B.add('std', white, 0, H+2.4, 0, 0.45, 4.8, 0.45);
  B.add('glow', 0xff4444, 0, H+5.0, 0, 0.4,0.4,0.4);
  B.build(g);
  onTerrain(g, 16, 16);
  island.add(g);
}

/* --- Sensō-ji: Kaminarimon gate with swaying lantern, 5-story pagoda, main hall --- */
const lanternPivot = new THREE.Group();
{
  /* main hall */
  const hall = new THREE.Group();
  const B = new Batch();
  B.add('std', 0x8a6a48, 0, 1.9, 0, 13, 3.8, 8.5);
  B.add('std', 0xf0e6cc, 0, 1.9, 4.3, 11, 3.0, 0.25);            // front shoji
  for (let i=-4;i<=4;i++) B.add('std', 0x7a3a2a, i*1.3, 1.9, 4.42, 0.28, 3.0, 0.18);
  /* sweeping curved grey roof: stacked slabs */
  B.add('std', 0x6a7076, 0, 4.15, 0, 15.2, 0.55, 10.4);
  B.add('std', 0x5c6268, 0, 4.6, 0, 13.6, 0.5, 9.2);
  B.add('std', 0x6a7076, 0, 5.0, 0, 11.6, 0.45, 7.8);
  /* upturned eave corners */
  for (const [cx,cz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    B.add('std', 0x6a7076, cx*7.8, 4.5, cz*5.5, 1.6, 0.5, 1.6, 0, 0, cx*0.5);
  }
  B.add('std', 0xd8a83a, 0, 5.35, 0, 2.2, 0.5, 1.2);             // gold ridge ornament
  B.add('std', 0x7a5a3a, 0, 0.35, 5.6, 6, 0.7, 3.0);             // steps
  B.build(hall);
  onTerrain(hall, -24, 16);
  hall.rotation.y = 0.35;
  island.add(hall);

  /* five-story pagoda */
  const pag = new THREE.Group();
  const P = new Batch();
  let y = 0;
  for (let i=0;i<5;i++){
    const w = lerp(7.6, 4.6, i/4);
    const h = 2.35;
    P.add('std', 0xc03a2a, 0, y+h/2, 0, w*0.78, h, w*0.78);
    P.add('std', 0xf0e0c0, 0, y+h*0.55, 0, w*0.8, 0.5, w*0.8);   // white band
    /* curved roof */
    P.add('std', 0x5c6268, 0, y+h+0.32, 0, w*1.35, 0.55, w*1.35);
    P.add('std', 0x51575d, 0, y+h+0.72, 0, w*1.05, 0.42, w*1.05);
    y += h + 0.85;
  }
  P.add('std', 0xd8a83a, 0, y+1.6, 0, 0.35, 3.2, 0.35);          // sōrin spire
  for (let i=0;i<4;i++) P.add('std', 0xd8a83a, 0, y+0.5+i*0.7, 0, 1.0-i*0.18, 0.18, 1.0-i*0.18);
  P.build(pag);
  onTerrain(pag, -33, 24);
  island.add(pag);

  /* Kaminarimon gate */
  const gate = new THREE.Group();
  const G = new Batch();
  G.add('std', 0xc03a2a, -3.4, 2.6, 0, 1.1, 5.2, 1.1);
  G.add('std', 0xc03a2a,  3.4, 2.6, 0, 1.1, 5.2, 1.1);
  G.add('std', 0xc03a2a, 0, 4.9, 0, 8.4, 0.8, 1.0);
  G.add('std', 0x3a3a3a, 0, 5.65, 0, 9.6, 0.6, 2.6);             // dark roof
  G.add('std', 0x4a4a4a, 0, 6.1, 0, 8.4, 0.45, 2.0);
  G.add('std', 0xc03a2a, 0, 4.1, 0, 6.4, 0.55, 0.7);
  G.build(gate);
  /* giant red lantern hangs from the gate — swaying pivot */
  const LB = new Batch();
  LB.add('std', 0x222222, 0, -0.4, 0, 0.16, 0.8, 0.16);
  LB.add('std', 0xd8281e, 0, -1.7, 0, 1.9, 2.2, 1.9);
  LB.add('std', 0x2a1a12, 0, -0.75, 0, 1.5, 0.35, 1.5);
  LB.add('std', 0x2a1a12, 0, -2.7, 0, 1.5, 0.35, 1.5);
  LB.add('glow', 0xff6a50, 0, -1.7, 0, 2.02, 1.5, 2.02);
  LB.build(lanternPivot);
  lanternPivot.position.set(0, 4.7, 0);
  gate.add(lanternPivot);
  onTerrain(gate, -17.5, 12.5);
  gate.rotation.y = 0.35;
  island.add(gate);
}

/* --- Imperial Palace: white keep on stone walls, moat, Nijubashi bridge --- */
{
  const g = new THREE.Group();
  const B = new Batch();
  /* stone base walls (sloped look via stacked slabs) */
  B.add('std', 0x8a8f94, 0, 0.8, 0, 17, 1.6, 13);
  B.add('std', 0x7a8086, 0, 1.9, 0, 15.6, 1.0, 11.8);
  B.add('std', 0x8a8f94, 0, 2.7, 0, 14.6, 0.8, 10.8);
  /* white keep with tiered grey roofs */
  B.add('std', 0xf2efe6, 0, 4.6, 0, 10.5, 3.2, 7.5);
  B.add('std', 0x5c6268, 0, 6.5, 0, 12.0, 0.7, 9.0);
  B.add('std', 0xf2efe6, 0, 7.6, 0, 8.0, 2.2, 5.6);
  B.add('std', 0x51575d, 0, 9.0, 0, 9.6, 0.65, 6.8);
  B.add('std', 0xf2efe6, 0, 10.0, 0, 5.4, 1.8, 4.0);
  B.add('std', 0x5c6268, 0, 11.2, 0, 6.8, 0.6, 5.2);
  B.add('std', 0x464c52, 0, 11.75, 0, 4.6, 0.5, 3.4);
  /* gold shachihoko-ish ornaments */
  B.add('glow', 0xffd050, -2.6, 11.9, 0, 0.5, 0.9, 0.5);
  B.add('glow', 0xffd050,  2.6, 11.9, 0, 0.5, 0.9, 0.5);
  B.build(g);
  onTerrain(g, -6, -28, 1.2);
  island.add(g);
  /* moat ring + Nijubashi double bridge (two arches, one straight) */
  const moat = new THREE.Group();
  const ringG = new THREE.Mesh(new THREE.TorusGeometry(15.5, 2.4, 8, 40), new THREE.MeshStandardMaterial({ color:0x2fb8c9, roughness:0.25 }));
  ringG.rotation.x = -Math.PI/2;
  ringG.scale.set(1.25, 1, 0.95);
  ringG.position.y = 0.15;
  ringG.receiveShadow = true;
  moat.add(ringG);
  const BB = new Batch();
  /* double bridge: straight deck + arch deck side by side */
  BB.add('std', 0x8a6a48, -1.1, 0.8, 14.5, 1.6, 0.35, 12);
  for (let i=0;i<9;i++){
    const t = i/8;
    BB.add('std', 0x8a6a48, 1.5, 0.8+Math.sin(t*Math.PI)*1.1, lerp(9.0, 20.0, t), 1.7, 0.32, 1.5);
    if (i%2===0){
      BB.add('std', 0xd8342a, 2.45, 1.35+Math.sin(t*Math.PI)*1.1, lerp(9.0,20.0,t), 0.18, 0.9, 0.18);
      BB.add('std', 0xd8342a, 0.55, 1.35+Math.sin(t*Math.PI)*1.1, lerp(9.0,20.0,t), 0.18, 0.9, 0.18);
    }
  }
  BB.build(moat);
  onTerrain(moat, -6, -28);
  island.add(moat);
}

/* --- Rainbow Bridge: white suspension bridge across the river --- */
{
  const g = new THREE.Group();
  const B = new Batch();
  const span = 26, deckY = 4.2;
  /* deck */
  B.add('std', 0xf0f2f4, 0, deckY, 0, span*2, 0.55, 3.4);
  B.add('std', 0x3a7d40, 0, deckY-0.4, 0, span*2, 0.3, 3.0);
  /* two big towers with arches */
  for (const tx of [-9, 9]){
    B.add('std', 0xf0f2f4, tx, deckY+5.5, -1.9, 1.0, 12.5, 1.0);
    B.add('std', 0xf0f2f4, tx, deckY+5.5,  1.9, 1.0, 12.5, 1.0);
    B.add('std', 0xf0f2f4, tx, deckY+11.3, 0, 1.2, 1.0, 4.6);
    /* arch under deck */
    for (let i=0;i<7;i++){
      const a = lerp(-0.42, 0.42, i/6);
      B.add('std', 0xf0f2f4, tx+Math.sin(a)*4.2, deckY-1.4+ (1-Math.cos(a))*2.2, 0, 1.1, 2.6, 3.2);
    }
  }
  /* main cable catenary + hangers */
  for (let x=-span; x<=span; x+=1.3){
    const yc = Math.abs(x)<=9 ? deckY + 8.4 + 2.4*Math.pow(Math.abs(x)/9,1.8) : deckY+10.5;
    B.add('std', 0xe8ecef, x, yc, 0, 0.85, 0.28, 0.5);
    if (Math.abs(x)%2.6 < 1.4){
      B.add('std', 0xdde2e6, x, (yc+deckY)/2, 0, 0.12, yc-deckY, 0.12);
    }
  }
  B.build(g);
  /* orient across the river at z where river flows east-west-ish; place at z=2 crossing river */
  const z = 2.5, x = riverX(z);
  g.position.set(x, terrainH(x,z)*0.4, z);
  g.rotation.y = Math.PI/2 * 0.06;
  island.add(g);
}

/* --- Meiji Shrine: giant wooden torii at forest edge --- */
{
  const g = new THREE.Group();
  const B = new Batch();
  const wood = 0x8a6238, woodDark = 0x6a4a28;
  B.add('std', wood, -5.2, 5.5, 0, 1.5, 11, 1.5);
  B.add('std', wood,  5.2, 5.5, 0, 1.5, 11, 1.5);
  /* kasagi (top lintel) with upward curve */
  B.add('std', woodDark, 0, 11.4, 0, 15.5, 1.1, 1.9);
  B.add('std', woodDark, -8.2, 11.7, 0, 1.8, 1.0, 1.9, 0, 0, 0.18);
  B.add('std', woodDark,  8.2, 11.7, 0, 1.8, 1.0, 1.9, 0, 0, -0.18);
  B.add('std', wood, 0, 12.15, 0, 13.5, 0.55, 1.5);
  /* shimaki + nuki */
  B.add('std', wood, 0, 10.4, 0, 13.8, 0.7, 1.6);
  B.add('std', wood, 0, 8.2, 0, 12.6, 0.85, 1.2);
  B.add('std', wood, 0, 9.3, 0, 0.8, 1.6, 0.8);
  B.build(g);
  onTerrain(g, 15, 24);
  g.rotation.y = -0.5;
  island.add(g);
}
