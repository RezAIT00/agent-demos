/* The porcelain fox guardian. Its fracture cells use the same painted cel as its intact face. */
(function(F){
  const {g,draw,line,seg,inkLine,poly,rect,ellipse,grad,at,save,alpha,clip,plate,rand,hash,mix,clamp,ease,smooth,TAU}=F;
  const palettes={
    jade:{ink:'#1e3039',mane:'#213e47',mane2:'#3f646a',wisp:'#93b7aa',paper:'#ded9bf',bone:'#eeead1',light:'#fff2cf',sh:'#bdc5af',deep:'#849b96',black:'#35484b',red:'#a84645',red2:'#d26b5a',redD:'#773a40',gold:'#b99864',goldHi:'#f0d59c',eye:'#ffe7a6'},
    cinnabar:{ink:'#321d30',mane:'#462536',mane2:'#80414b',wisp:'#f4986a',paper:'#e7c39a',bone:'#ffe0ac',light:'#fff5c9',sh:'#daa384',deep:'#b27d75',black:'#59333d',red:'#b9373b',red2:'#e75c48',redD:'#832d3a',gold:'#c17d50',goldHi:'#ffdb83',eye:'#fff8b7'},
    ash:{ink:'#302b38',mane:'#41404e',mane2:'#696672',wisp:'#c1a99b',paper:'#dfc4a5',bone:'#f1d9b3',light:'#ffebbd',sh:'#c3aea0',deep:'#948b8e',black:'#514754',red:'#a54d4d',red2:'#d5725b',redD:'#743e48',gold:'#bc9270',goldHi:'#f1ce92',eye:'#ffe8a5'}
  };
  const outline='M-153 -63 Q-164 -96 -166 -145 Q-172 -180 -175 -207 Q-152 -205 -123 -177 Q-95 -154 -70 -116 Q-29 -128 18 -125 Q41 -130 70 -122 Q86 -165 122 -207 L151 -234 Q158 -194 150 -141 Q151 -98 133 -59 Q149 -32 130 7 L123 24 L136 18 Q122 43 102 63 Q94 83 75 100 Q53 121 34 126 Q14 156 -11 169 Q-26 174 -53 156 Q-76 142 -90 113 Q-114 103 -125 83 L-116 83 Q-136 65 -136 46 Q-150 26 -149 6 L-142 14 Q-160 -16 -153 -63Z';
  function porcelain(p){
    draw(outline,p.bone,p.ink,4.3);
    clip(outline,()=>{
      /* Sharp baked shadows separate the muzzle, eye ridge and ear cartilage. */
      draw('M-175 -208 Q-162 -161 -155 -121 Q-151 -79 -130 -55 Q-157 -21 -135 21 L-145 7 Q-143 47 -107 70 L-126 65 Q-117 87 -91 95 Q-68 113 -62 140 Q-36 161 -12 168 L-53 173 L-148 121 L-177 9Z',p.deep);
      draw('M150 -227 Q151 -180 134 -139 Q129 -107 109 -81 L111 -66 L129 -56 Q143 -85 147 -119Z',p.sh);
      draw('M51 -105 Q13 -67 -34 -39 L-52 -12 Q-33 -22 -17 -22 Q11 -25 36 -50 L64 -70 Q53 -47 37 -37 Q63 -43 83 -64 L105 -81 Q89 -86 73 -78Z',p.sh);
      draw('M2 -120 Q-12 -98 -38 -83 L-61 -70 L-73 -43 L-81 -65 L-72 -86 Q-37 -93 -23 -116Z',p.sh);
      draw('M-134 -73 Q-117 -89 -100 -72 Q-88 -68 -81 -47 L-64 -34 L-65 -15 L-78 -19 Q-105 -27 -136 -58Z',p.sh);
      draw('M110 0 Q89 14 80 29 Q56 47 32 58 L16 73 L38 63 Q49 67 67 56 Q37 85 10 95 L-6 130 L-24 153 Q20 149 44 113 Q75 103 97 68 Q113 52 124 29 L114 33 L132 6Z',p.sh);
      draw('M-109 24 Q-91 32 -77 39 L-64 58 L-58 82 Q-48 94 -47 111 L-35 137 L-44 147 L-65 128 L-82 100 L-101 83 L-120 57Z',p.sh);
      /* Sunlit perimeter and glaze gleams. */
      line('M-169 -198 Q-138 -183 -111 -148 M-144 -70 Q-143 -85 -136 -89 M-60 -110 Q-23 -122 12 -119 M88 -151 Q120 -203 147 -222 M146 -185 L140 -153',p.light,4.4);
      draw('M-63 -56 Q-55 -37 -56 -17 Q-68 18 -75 38 L-64 43 Q-47 22 -39 2 L-45 21 L-34 11 Q-15 1 1 -5 Q-30 -5 -37 -14Z',p.light);
      draw('M-15 37 Q12 10 41 4 Q28 12 13 26 L24 24 L-1 41Z',p.light);
      /* Ear cavities, vermilion lacquer receding into oxblood. */
      draw('M-166 -191 Q-133 -169 -102 -130 L-85 -105 Q-101 -93 -122 -90 Q-143 -114 -151 -143Z',p.red,p.ink,1.6);
      draw('M-158 -179 Q-129 -151 -103 -117 L-94 -107 L-109 -105 Q-133 -141 -151 -150Z',p.redD);
      draw('M-151 -166 L-137 -150 L-121 -122 L-135 -129Z',p.red2);
      draw('M141 -211 Q139 -163 124 -126 L106 -99 L82 -110 Q92 -149 118 -180Z',p.red,p.ink,2.2);
      draw('M138 -202 Q127 -163 111 -141 L95 -119 L84 -109 L88 -131 L111 -166Z',p.redD);
      draw('M131 -177 Q124 -141 110 -122 L103 -115 L112 -139Z',p.red2);
      /* Painted brush markings have a separate lighter edge and a taper. */
      draw('M-126 -76 Q-105 -81 -90 -57 L-78 -37 Q-96 -54 -107 -58 L-114 -58 L-110 -51 Q-122 -57 -130 -69Z',p.red);
      draw('M-23 -47 Q-8 -59 10 -78 Q34 -104 57 -100 Q75 -99 85 -89 Q59 -94 47 -83 L53 -83 Q22 -71 4 -55 L-20 -42Z',p.red);
      draw('M1 -62 Q26 -94 49 -96 L60 -96 Q35 -90 18 -73Z',p.red2);
      draw('M-59 -100 Q-52 -96 -44 -93 Q-50 -83 -61 -76 Q-65 -87 -72 -88Z',p.red);
      draw('M-54 -108 Q-47 -113 -39 -113 Q-44 -106 -51 -102Z',p.gold);
      draw('M-19 -88 Q-4 -102 10 -109 L2 -98 L-12 -89Z',p.gold);
      /* Left eye is foreshortened. The near eye is a deep carved aperture. */
      draw('M-140 -49 Q-115 -42 -92 -27 Q-82 -22 -72 -18 L-77 -6 Q-94 0 -112 -12 Q-127 -21 -140 -49Z',p.ink);
      draw('M-130 -39 Q-111 -33 -86 -18 Q-91 -8 -104 -15 Q-123 -24 -130 -39Z',p.gold);
      draw('M-125 -34 Q-111 -29 -93 -20 Q-100 -14 -112 -22Z',p.eye);
      draw('M-113 -31 L-106 -29 L-103 -18 L-108 -21Z',p.ink);
      draw('M-26 -22 Q2 -38 32 -43 Q73 -51 100 -72 Q90 -50 68 -31 Q42 -9 18 -7 Q-4 -5 -26 -15 L-34 -13Z',p.ink,p.ink,1.5);
      draw('M-14 -18 Q15 -31 39 -34 Q63 -39 77 -48 Q59 -25 33 -17 Q9 -9 -14 -18Z',p.gold);
      draw('M-9 -18 Q17 -29 38 -30 L62 -38 Q46 -23 29 -18 Q10 -13 -9 -18Z',p.eye);
      draw('M30 -31 L39 -34 L33 -18 L27 -16Z',p.ink);
      line('M-16 -7 Q16 6 53 -16 M-131 -19 Q-116 3 -99 4',p.deep,1.5);
      draw('M12 -1 Q45 -1 78 -28 Q65 -11 46 -3 L53 -4 Q37 7 17 10Z',p.red);
      draw('M41 12 Q74 3 108 -24 Q101 -6 90 4 Q96 0 106 -4 Q94 11 70 26 L44 35 Q62 18 77 10 Q56 19 33 24Z',p.red);
      draw('M60 37 Q88 25 111 5 Q102 26 76 42 L62 48 L71 38Z',p.red2);
      draw('M-137 -4 Q-119 7 -98 9 L-86 23 Q-112 21 -130 11Z',p.red);
      draw('M-129 13 Q-112 25 -88 31 L-81 42 Q-107 38 -120 28Z',p.red2);
      /* Long fox muzzle and its deliberate, unsettling smile. */
      draw('M-68 -7 Q-61 8 -65 24 L-76 47 Q-82 56 -73 64 Q-66 70 -54 66 Q-44 60 -36 53 L-43 51 Q-55 55 -59 50 Q-64 45 -59 32 L-52 11Z',p.sh);
      draw('M-83 53 Q-75 48 -66 51 Q-58 48 -44 51 L-36 55 Q-40 66 -57 74 Q-63 78 -69 71 Q-75 66 -83 61Z',p.black,p.ink,2.2);
      draw('M-78 55 Q-69 52 -61 55 L-55 54 L-48 54 Q-57 58 -63 60Z',p.deep);
      line('M-62 73 Q-62 85 -55 90',p.ink,2.8);
      draw('M-98 73 Q-79 95 -61 90 Q-47 89 -36 83 Q-11 83 15 66 Q0 90 -22 99 Q-42 110 -57 108 Q-82 107 -98 73Z',p.ink);
      draw('M-83 88 Q-72 94 -64 94 L-66 102Z',p.bone);
      draw('M-39 88 Q-29 86 -19 84 L-31 99Z',p.light);
      draw('M-55 110 Q-39 116 -19 103 Q-29 117 -48 121Z',p.sh);
      for(let i=0;i<16;i++){const x=rand(i+50,-98,-66),y=rand(i+84,68,78);ellipse(x,y,rand(i+352,.38,1.05),.65,p.deep);}
      /* A pair of old seams repaired with powdered gold. */
      const seams=['M101 -91 L91 -80 L94 -70 L81 -56 L85 -47 L75 -39','M128 -138 L120 -137 L111 -119 L103 -116 L101 -91 L88 -94','M-126 46 L-112 51 L-108 60 L-94 64','M67 90 L54 88 L48 98 L38 100 L30 115 L20 120'];
      for(const d of seams){line(d,p.deep,2.7);line(d,p.goldHi,1.25);}
      for(let i=0;i<290;i++){
        const x=rand(i+2356,-168,148),y=rand(i+9482,-209,168),size=rand(i+370,.26,.84);
        alpha(rand(i+1912,.09,.44),()=>inkLine(x,y,x+size*rand(i+36,1,3.6),y+size,size*.68,p.deep));
      }
    });
    /* Tiny metallic staples left by a shrine restorer. */
    for(const [x,y,a] of [[96,-84,-.42],[88,-65,.25],[-109,57,-.8],[48,97,-.6]])at(x,y,1,1,a,()=>{rect(-3.6,-1.05,7.2,2.1,p.gold,p.ink);seg(-2.7,-.65,2.4,-.65,p.goldHi,.8);});
  }
  const site=[[-67,31],[-87,29],[-62,9],[-41,26],[-67,57],[-98,6],[-24,-7],[-29,61],[-106,73],[-39,96],[-138,-42],[-126,-136],[-158,-180],[-75,-87],[-41,-64],[12,-94],[13,-42],[53,-52],[78,-98],[119,-153],[139,-207],[107,-1],[45,18],[61,64],[14,96],[-6,144],[-72,130],[-127,9],[-4,39]];
  function cellFor(index){
    const [x,y]=site[index];let verts=[[-181,-242],[161,-242],[161,180],[-181,180]];
    site.forEach(([ox,oy],j)=>{if(j===index)return;const nx=ox-x,ny=oy-y,mid=(ox*ox+oy*oy-x*x-y*y)/2;let out=[];
      for(let i=0;i<verts.length;i++){const a=verts[i],b=verts[(i+1)%verts.length],da=a[0]*nx+a[1]*ny-mid,db=b[0]*nx+b[1]*ny-mid;if(da<=0)out.push(a);if((da<0)!==(db<0)){const r=da/(da-db);out.push([mix(a[0],b[0],r),mix(a[1],b[1],r)]);}}verts=out;});
    return verts;
  }
  const shards=site.map((v,i)=>({v,edges:cellFor(i)}));
  const texScale=2,ox=184,oy=246;
  function maskPlate(name){return plate('porcelain-'+name,704,866,()=>{g().scale(texScale,texScale);g().translate(ox,oy);porcelain(palettes[name]);});}
  function ceramicPiece(name,index,back){
    const mesh=shards[index],xs=mesh.edges.map(a=>a[0]),ys=mesh.edges.map(a=>a[1]);
    const x=Math.floor(Math.min(...xs))-1,y=Math.floor(Math.min(...ys))-1;
    const w=Math.ceil(Math.max(...xs))-x+1,h=Math.ceil(Math.max(...ys))-y+1;
    const image=plate('piece-'+name+'-'+index+'-'+back,w*2,h*2,()=>{
      const c=g();c.scale(2,2);c.translate(-x,-y);c.beginPath();c.moveTo(...mesh.edges[0]);mesh.edges.slice(1).forEach(a=>c.lineTo(...a));c.closePath();c.clip();
      const face=maskPlate(name);c.drawImage(face,-ox,-oy,face.width/2,face.height/2);
      if(back){c.globalCompositeOperation='source-in';rect(x,y,w,h,index%4===0?palettes[name].gold:palettes[name].deep);c.globalCompositeOperation='source-over';}
    });
    return {image,x,y,w,h};
  }
  function paintMask(name,fracture,t){
    const image=maskPlate(name),p=palettes[name],ctx=g(),paint=()=>ctx.drawImage(image,-ox,-oy,image.width/texScale,image.height/texScale);
    if(fracture<=0){paint();return;}
    for(let i=0;i<shards.length;i++){
      const {v,edges}=shards[i],dx=v[0]+67,dy=v[1]-31,dist=Math.hypot(dx,dy)||1,force=.4+rand(i+32,.02,.79);
      const phase=clamp((fracture-.00035*dist)/.99),offset=phase*phase*115*force+phase*4;
      const xx=(dx/dist*.80+.39)*offset,yy=(dy/dist*.8-.30)*offset+phase*phase*22,ang=phase*phase*rand(i+946,-.60,.63);
      save(()=>{
        ctx.translate(v[0]+xx,v[1]+yy);ctx.rotate(ang);
        const turn=phase*phase*rand(i+738,-1.07,1.07);ctx.scale(Math.cos(turn),1+.045*phase*Math.sin(i));ctx.translate(-v[0],-v[1]);
        const front=ceramicPiece(name,i,false);
        if(phase>.055){const back=ceramicPiece(name,i,true);ctx.drawImage(back.image,back.x+Math.sin(turn)*7+phase,back.y+phase*3.6,back.w,back.h);}
        ctx.drawImage(front.image,front.x,front.y,front.w,front.h);
      });
    }
  }
  function halo(p,t,loss=0){
    const c=g();at(4,-15,1,.93,-.22,()=>{
      const radius=207;alpha(.75*(1-loss*.7),()=>{
        ellipse(0,0,radius,radius,null,p.gold,1.65);ellipse(0,0,200,200,null,p.goldHi,1);ellipse(0,0,191,191,null,p.mane2,2);
        for(let i=0;i<84;i++){const a=TAU*i/84+t*.026,cs=Math.cos(a),sn=Math.sin(a);seg(cs*(i%7===0?196:202),sn*(i%7===0?196:202),cs*(i%7===0?215:207),sn*(i%7===0?215:207),i%7===0?p.goldHi:p.gold,i%7===0?2:1);}
        for(let i=0;i<12;i++){const a=i*TAU/12+t*.026;at(Math.cos(a)*208,Math.sin(a)*208,1,1,a,()=>{poly([0,-4,10,0,0,4,-4,0],p.gold);ellipse(0,0,2,2,p.light);});}
      });
    });
  }
  function guardian(x,y,s,t,name,fracture=0,opts={}){
    const p=palettes[name],tick=F.cel(t,15),float=Math.sin(t*1.28)*4*(1-fracture);
    at(x,y+float,s,s,(opts.angle||0)+.013*Math.sin(t*.97),()=>{
      const aura=1-smooth(.24,.87,fracture);
      alpha(aura*.8,()=>{for(let i=0;i<8;i++){
        const a=-2.48+i*.667+Math.sin(t*.4+i)*.07;
        at(Math.cos(a)*135,Math.sin(a)*123,1,1,a,()=>{
          const c=g(),length=rand(i+290,37,90),wave=Math.sin(t*2.2+i)*11;
          c.scale(length/88,rand(i+143,.58,1.12));c.transform(1,wave*.002,.02,1,0,0);
          draw('M-12 -4 Q12 -12 30 -22 Q53 -37 64 -28 Q73 -19 63 -10 Q60 -17 56 -16 Q48 -14 43 -4 Q58 -13 66 -6 Q77 1 87 -12 Q84 5 67 7 Q56 3 40 12 Q18 24 -11 13Z',p.mane2);
          draw('M8 6 Q35 -9 41 -17 Q52 -30 60 -23 Q50 -24 42 -9 Q31 7 8 10Z',p.wisp);
          line('M17 11 Q44 -4 56 0 Q75 7 87 -15',p.wisp,1);
        });
      }});
      halo(p,t,fracture);
      /* Brush-shaped tufts reach behind the hard ceramic silhouette. */
      for(let j=0;j<39;j++){
        const a=-2.8+j/38*5.72,cs=Math.sin(a),sn=Math.cos(a);
        const jitter=Math.sin(tick*2.1+j*1.96)*7,ext=rand(j+472,26,77),sx=cs*105,sy=sn*117+3,ex=cs*(143+ext)+jitter+15,ey=sn*(140+ext)+jitter;
        const b=Math.atan2(ey-sy,ex-sx),len=Math.hypot(ex-sx,ey-sy);
        at(sx,sy,len/100,rand(j+952,.67,1.25),b,()=>{
          draw('M-12 -13 Q18 -24 47 -13 Q63 -8 76 -12 L68 -6 Q83 -2 101 -10 Q87 5 61 8 L75 11 Q57 15 35 12 L45 17 Q11 19 -12 7Z',j%4===0?p.mane2:p.mane,p.ink,1.1);
          line('M5 -8 Q27 -16 50 -7 Q65 -1 78 -4',j%4===0?p.wisp:p.mane2,1.05);
        });
      }
      /* Prayer rope, braided in alternating straw, two bronze bells. */
      const ropeCurve=u=>[-141+u*278,36+112*Math.sin(Math.PI*u)+u*4];
      for(let i=0;i<61;i++){const [a,b]=ropeCurve(i/61),[x2,y2]=ropeCurve((i+1)/61);seg(a,b,x2,y2,p.ink,11);seg(a,b,x2,y2,i%2?p.gold:p.goldHi,7.8);seg(a,b-1,x2-1,y2+3,p.deep,1.2);}
      for(let j=0;j<6;j++){
        const [sx,sy]=ropeCurve((j+.5)/6);at(sx,sy,1,1,.18*Math.sin(tick*2.1+j)+fracture*.35,()=>{
          const len=rand(j+254,25,45);line('M0 0 Q-3 14 3 23',p.red,2.7);
          if(j===1||j===4){at(2,26,1,1,0,()=>{ellipse(0,0,12,13,p.gold,p.ink,1.8);draw('M-10 -2 Q-7 -11 0 -11 L-3 -4Z',p.goldHi);line('M-10 5 Q0 2 10 4 M1 5 L0 11',p.ink,1.6);});}
          else{poly([-5,12,7,13,5,24,9,23,7,len+8,-6,len+12,-2,31,-8,32],p.paper,p.ink,1.2);for(let i=0;i<3;i++)inkLine(-3,18+i*5,3,19+i*5,1,p.red);}
        });
      }
      if(fracture>0){const spirit=(1-smooth(.66,.97,fracture))*smooth(0,.1,fracture);
        alpha(spirit,()=>{
          draw('M-95 -70 Q-115 -106 -128 -112 Q-119 -70 -125 -43 Q-137 -3 -112 27 Q-115 49 -93 71 L-94 57 Q-63 83 -50 108 Q-27 146 -3 147 Q-17 127 -3 106 Q29 111 71 72 L55 77 Q101 40 112 -9 Q123 -44 108 -81 L108 -117 Q78 -98 66 -76 Q24 -104 -12 -96 Q-56 -101 -95 -70Z',p.mane,p.ink,2.2);
          for(let j=0;j<13;j++){const a=j/13*TAU+t*.22;at(Math.cos(a)*49-17,Math.sin(a)*61,1,1,a,()=>{
            draw('M-21 -7 Q8 -18 26 -4 Q39 6 52 -2 Q45 15 29 7 Q13 -1 -7 9Z',j%3?p.mane2:p.redD);
          });}
          const pulse=1+.08*Math.sin(t*16);at(-37,20,pulse,pulse,-.32,()=>{
            draw('M-23 0 Q-5 -11 4 -24 Q6 -13 11 -12 Q20 -21 24 -22 Q16 3 0 16 Q-11 23 -28 22Z',p.red2);
            draw('M-16 7 Q-5 -1 7 -14 Q5 1 -11 16Z',p.goldHi);});
        });
      }
      paintMask(name,fracture,t);
    });
  }
  Object.assign(F,{guardian,paintMask,maskPalette:palettes,halo});
})(Film);