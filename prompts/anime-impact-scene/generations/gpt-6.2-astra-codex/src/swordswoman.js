/* Shigure. Portrait cel, hair overlaps, patterned travel clothes and the blade rig. */
(function(F){
  const {g,draw,line,rect,poly,ellipse,grad,at,save,alpha,clip,seg,inkLine,rand,hash,mix,clamp,smooth,TAU}=F;
  const colors={
    jade:{ink:'#182b35',deep:'#142b38',shade:'#2d4350',coat:'#355665',fold:'#456d77',rim:'#9ab4a3',cream:'#c7d0ba',gold:'#ccab72',bright:'#f4d497',red:'#ae3c43',redLit:'#ec6555',redDark:'#662735',skin:'#e9b99c',skinHi:'#ffdec0',skinLo:'#c38e82',skinDeep:'#996d70',hair:'#d2dcd3',hairHi:'#f4efd8',hairLo:'#8da7a9',hairDeep:'#5c7985',iris:'#d9803e'},
    cinnabar:{ink:'#321f30',deep:'#271b2a',shade:'#4e2c3a',coat:'#653e48',fold:'#8c5753',rim:'#d7a47f',cream:'#e8c8a0',gold:'#edac5d',bright:'#ffe7a1',red:'#bf3737',redLit:'#ff7551',redDark:'#6b2335',skin:'#f3b387',skinHi:'#ffdc9a',skinLo:'#cd7d6b',skinDeep:'#994f57',hair:'#f1cfab',hairHi:'#fff2ca',hairLo:'#c99586',hairDeep:'#986973',iris:'#ff8e35'},
    ash:{ink:'#2a2a39',deep:'#242a3b',shade:'#434456',coat:'#515968',fold:'#727b80',rim:'#c0b6a1',cream:'#d6c8ad',gold:'#d4ad78',bright:'#f7d695',red:'#a34247',redLit:'#e26c58',redDark:'#663342',skin:'#e6b69c',skinHi:'#ffdeba',skinLo:'#bf8e84',skinDeep:'#926e73',hair:'#dcd6c9',hairHi:'#f8eed5',hairLo:'#aaadb0',hairDeep:'#787e8d',iris:'#d99554'}
  };
  function lock(d,p,shadow=false,w=1.8){draw(d,shadow?p.hairLo:p.hair,p.ink,w);}
  function scarfTail(x,y,length,wide,t,p,phase,tilt){
    save(()=>{g().translate(x,y);g().rotate(tilt);const c=g(),samples=24;const ys=[],width=[];
      for(let i=0;i<=samples;i++){const u=i/samples;ys.push(Math.sin(u*7.4-t*3.3+phase)*u*26+Math.sin(u*13+t*2+phase)*u*5-u*14);width.push(wide*(1-.86*u)*(.84+.16*Math.cos(u*8)));}
      const vertices=[];for(let i=0;i<=samples;i++)vertices.push(-length*i/samples,ys[i]-width[i]);for(let i=samples;i>=0;i--)vertices.push(-length*i/samples,ys[i]+width[i]);
      poly(vertices,p.red,p.ink,2.1);for(let i=0;i<samples;i++){const u=i/samples;seg(-length*u,ys[i]-width[i]+1,-length*(i+1)/samples,ys[i+1]-width[i+1]+1,p.redLit,2*(1-u)+.45);if(Math.cos(u*9+phase)<-.15)poly([-length*u,ys[i]+width[i],-length*(i+1)/samples,ys[i+1]+width[i+1],-length*(i+1)/samples,ys[i+1]-.3*width[i+1]],p.redDark);}
    });
  }
  function portrait(p,t,focus=0){
    const h=2.6*Math.sin(t*2.7), drift=Math.sin(t*2.2)*.024;
    /* Back of the high ponytail, bound by lacquered cord. */
    at(-68,-65,1,1,drift,()=>{
      lock('M9 -5 C-14 -33 -37 -32 -61 -18 Q-88 2 -127 -5 Q-109 9 -88 7 Q-119 27 -154 15 Q-137 39 -101 35 Q-119 60 -155 61 Q-126 77 -88 53 Q-97 80 -119 88 Q-89 91 -65 65 Q-57 47 -28 31 Q-5 19 9 -5Z',p,true);
      draw('M-2 -5 Q-22 -20 -41 -13 Q-71 2 -91 2 Q-62 8 -42 -2 Q-57 14 -81 23 Q-47 21 -28 4 Q-37 27 -61 40 Q-33 35 -10 13Z',p.hairHi);
      for(let i=0;i<12;i++){const u=i/12;inkLine(-10-i*1.3,-9+i*2,-75-i*4,5+u*54,1.1,p.hairDeep,13+u*6);}
    });
    draw('M-67 -79 Q-78 -85 -84 -74 L-78 -53 Q-71 -52 -64 -64Z',p.red,p.ink,2);
    for(let i=0;i<4;i++)seg(-81+i*3,-76,-75+i*2,-58,p.gold,.9);
    /* Neck and jaw silhouette. */
    draw('M-44 14 Q-50 48 -58 79 L-79 109 Q-42 133 18 114 L29 84 L49 69 L18 23Z',p.skinLo,p.ink,2.25);
    draw('M-39 29 L17 46 L32 77 L11 98 L-11 99 L-38 116 L-48 102Z',p.skinDeep);
    draw('M-56 90 Q-43 85 -38 73 L-46 96 L-67 109Z',p.skinHi);
    const face='M-66 -65 Q-40 -106 2 -101 Q54 -105 68 -71 Q79 -48 70 -21 Q69 -10 76 -2 L83 9 Q89 15 83 19 L73 22 L73 31 Q77 35 70 39 Q75 45 66 48 Q63 65 51 72 Q44 79 35 78 Q6 75 -19 58 Q-41 46 -54 21 Q-74 -7 -66 -65Z';
    draw(face,p.skin,p.ink,2.55);
    clip(face,()=>{
      draw('M-68 -85 Q0 -117 70 -77 L79 -49 L59 -66 L63 -39 L52 -51 L42 -32 L32 -28 L29 -7 L17 -17 L-3 5 L-7 27 L-24 13 L-22 53 Q-48 42 -64 17Z',p.skinLo);
      draw('M-61 -13 Q-38 -1 -27 27 Q-15 55 13 66 L50 77 L29 86 L-49 54Z',p.skinLo);
      draw('M76 -11 L87 15 L78 21 L69 19 L75 14Z',p.skinHi);
      draw('M37 13 Q50 10 65 4 L57 17 L39 22 L31 21Z',p.skinHi);
      for(let i=0;i<20;i++){const xx=rand(156+i,11,52),yy=rand(217+i,18,33);seg(xx,yy,xx+2.6,yy-2,p.skinLo,.52);}
      draw('M74 36 Q67 35 60 38 L53 38 Q65 38 71 41Z',p.skinDeep);
      draw('M57 49 Q62 49 67 46 L65 50 L57 51Z',p.skinHi);
    });
    draw('M-37 -14 Q-53 -28 -60 -10 Q-63 8 -47 21 Q-35 30 -30 15Z',p.skin,p.ink,1.6);
    line('M-53 -9 Q-49 -15 -42 -6 L-47 -3 Q-53 0 -45 11 M-45 14 Q-41 17 -37 13',p.skinDeep,1.4);
    line('M72 21 Q68 19 66 21 M74 33 Q67 35 62 34 L57 36 M68 40 L64 41 M39 66 Q47 70 52 64',p.ink,1.05);
    F.glazePortrait(p,t);
    /* The eyelid rides over the iris as the runner locks onto the mask. */
    const blink=1-.97*Math.pow(Math.max(0,1-Math.abs(t-2.87)/.115),1.8);
    at(0,-14,1,1,0,()=>at(0,0,1,blink,0,()=>{
      const eye='M8 -7 Q24 -21 53 -18 L64 -19 Q58 -7 50 -1 Q34 7 19 2Z';
      draw(eye,'#fff0d7',p.ink,.85);
      clip(eye,()=>{
        const xx=42+focus*4;ellipse(xx,-8,11.7,15,p.ink);ellipse(xx+.7,-7,9.7,13.4,p.iris);
        draw('M21 -21 L68 -24 L63 -13 Q43 -17 25 -10Z',p.skinDeep);
        ellipse(xx+.5,-9,4.4,10.5,p.ink);
        for(let i=0;i<17;i++){const a=i/17*TAU;seg(xx+Math.cos(a)*6,-7+Math.sin(a)*8,xx+Math.cos(a)*9,-7+Math.sin(a)*12,'#ffe9ae',.5);}
        ellipse(xx-3.5,-13.4,3.3,2.6,'#fffbde');ellipse(xx+4.7,-1.3,1.5,1.6,'#fff9d8');
        line('M15 1 Q34 7 50 0','#fffdee',1.35);
      });
      draw('M3 -11 L12 -10 Q31 -24 55 -20 Q62 -19 68 -25 L64 -18 Q61 -14 53 -15 Q30 -17 14 -5 L19 2 Q11 -1 7 -5 L1 -8 L9 -7Z',p.ink);
      draw('M17 2 Q32 7 46 3 L39 6 Q28 8 17 2Z',p.skinDeep);
      line('M12 -16 Q30 -27 49 -23 M19 7 Q26 10 34 9',p.skinDeep,.75);
    }));
    draw('M10 -44 Q22 -49 40 -42 Q54 -36 64 -39 Q59 -33 51 -33 Q33 -39 14 -40 L4 -36Z',p.ink);
    draw('M13 -43 Q25 -46 40 -40 L19 -42Z',p.hairLo);
    /* Main hair cap and the long locks that cross the cheek. */
    lock('M-73 -41 Q-94 -62 -77 -91 Q-92 -84 -95 -75 Q-91 -98 -67 -111 Q-74 -111 -84 -108 Q-55 -128 -36 -125 Q-32 -136 -15 -140 Q-17 -133 -11 -130 Q28 -140 46 -122 Q66 -116 71 -98 Q82 -89 78 -65 Q75 -47 64 -35 Q70 -51 63 -65 Q57 -45 44 -39 Q49 -51 47 -63 Q38 -44 21 -31 Q31 -52 27 -59 Q18 -40 0 -23 L-7 -11 Q-5 -29 -9 -33 Q-17 -11 -32 -1 Q-40 8 -35 35 Q-52 25 -51 8 Q-61 15 -58 27 Q-68 20 -70 4 Q-84 -9 -73 -41Z',p);
    draw('M-80 -86 Q-62 -109 -32 -112 Q5 -121 43 -113 Q27 -128 -13 -125 Q-49 -126 -68 -106Z',p.hairHi);
    draw('M-76 -61 Q-65 -80 -41 -87 Q-60 -71 -60 -54 Q-38 -79 -20 -84 Q-46 -61 -44 -27 Q-37 -49 -19 -60 Q-32 -40 -31 -18 Q-47 0 -43 20 Q-53 9 -49 -12 L-60 4 Q-67 -4 -66 -23 L-75 -10Z',p.hairLo);
    draw('M-55 -54 Q-53 -81 -20 -98 Q-35 -85 -38 -80 Q-19 -96 6 -99 Q-24 -89 -44 -64Z',p.hairHi);
    draw('M-26 -68 Q-9 -91 20 -94 Q-5 -79 -12 -57 L2 -70 Q-8 -46 -27 -31 Q-15 -52 -15 -65Z',p.hairHi);
    draw('M21 -43 Q33 -65 30 -77 Q17 -57 5 -48 Q15 -69 20 -80 L31 -91 Q40 -84 35 -70Z',p.hairLo);
    draw('M45 -46 Q50 -61 46 -76 L41 -86 Q54 -79 54 -64 Q55 -56 58 -60Z',p.hairLo);
    draw('M60 -103 Q69 -98 73 -88 L75 -72 L72 -62 Q73 -82 63 -91Z',p.hairHi);
    const wisps=[
      'M-87 -77 Q-72 -112 -29 -117','M-70 -100 Q-49 -123 -9 -122','M-46 -114 Q-16 -132 10 -126','M-4 -124 Q20 -130 42 -116',
      'M-84 -41 Q-77 -70 -59 -83','M-75 -38 Q-64 -70 -44 -83','M-71 -22 Q-63 -48 -48 -66','M-55 -28 Q-51 -57 -28 -73',
      'M-45 -13 Q-45 -37 -28 -56','M-21 -98 Q2 -108 28 -101','M-13 -85 Q4 -95 19 -96','M-4 -50 Q13 -67 20 -87',
      'M34 -92 Q51 -79 49 -62','M52 -106 Q69 -93 68 -71','M61 -108 Q79 -94 77 -72','M-68 -88 Q-49 -103 -34 -106'];
    wisps.forEach((v,i)=>line(v,i%4===0?p.ink:p.hairDeep,i%4===0?.85:.62));
    at(-32,-8,1,1,drift*1.7,()=>{
      lock('M9 -47 Q7 -23 -5 -5 Q-18 16 -10 38 Q-26 24 -21 5 Q-34 18 -33 34 Q-42 10 -24 -16 Q-7 -33 9 -47Z',p,false,1.3);
      draw('M-25 1 Q-20 -11 -8 -22 Q-24 3 -20 15Z',p.hairHi);
    });
    at(2,-67,1,1,drift,()=>{
      line('M33 -36 Q48 -23 49 -2 Q47 18 35 34 Q39 24 39 15',p.hairDeep,.85);
      line('M-2 -49 Q-13 -61 -32 -57 M-15 -50 Q-41 -60 -59 -46',p.hairHi,1.1);
    });
    /* Earring in front of the throat, free to lag the moving head. */
    ellipse(-44,18,2.8,3.1,p.gold,p.ink,.8);at(-44,20,1,1,-.08+.08*Math.sin(t*3),()=>{
      seg(0,0,0,13,p.gold,1.5);draw('M-3 12 L2 11 L4 31 L0 36 L-4 32Z',p.red,p.ink,.8);seg(-2,14,0,28,p.bright,.65);
    });
  }
  function ties(x,y,w,len,p,t){
    for(let i=0;i<2;i++)at(x+i*7,y,1,1,-.10+i*.23+.04*Math.sin(t*4+i),()=>{
      line('M0 0 Q-3 13 0 25 L2 33',p.ink,3);line('M0 0 Q-3 13 0 25 L2 33',p.gold,1.5);
      for(let j=0;j<6;j++)inkLine(2,30,2+(j-2.5)*1.4,len+Math.sin(j*2)*2,1.8,p.redLit,1);
    });
  }
  function garment(p,t,wind){
    /* The haori layer stays fitted around the collar and flares at the hem. */
    draw('M-25 -169 Q-56 -164 -72 -139 Q-91 -107 -82 -71 L-68 -50 L-59 0 L-83 51 Q-55 48 -39 58 L9 26 L38 31 L49 6 Q30 -47 39 -85 Q53 -117 36 -149 L12 -169Z',p.coat,p.ink,3.4);
    draw('M-56 -150 Q-78 -118 -75 -85 L-58 -65 L-51 -24 L-63 18 L-33 6 L-32 -42 L-54 -93 L-44 -127Z',p.shade);
    draw('M-69 -139 Q-49 -156 -28 -157 L-20 -146 Q-39 -138 -57 -119Z',p.fold);
    draw('M-25 -167 L1 -169 L25 -145 L16 -107 L-10 -62 L-23 -63 L-2 -129Z',p.cream,p.ink,1.8);
    draw('M-14 -163 L-4 -162 L7 -136 L-14 -87 L-13 -105 L0 -134Z',p.gold);
    draw('M16 -171 L34 -154 L32 -137 L-14 -65 L-26 -66 L12 -139Z',p.shade,p.ink,1.8);
    line('M29 -152 L21 -137 L-19 -66',p.rim,2.2);
    /* Overlapping lamellar plates, and five pairs of silk laces per row. */
    for(let row=0;row<4;row++){
      const y=-74+row*16,w=70-row*2;
      at(-8,y,1,1,-.09,()=>{
        draw('M-44 -7 Q-8 -1 34 -10 L37 3 Q1 13 -43 7Z',row%2?p.shade:p.deep,p.ink,1.4);
        line('M-40 -5 Q-6 1 31 -7',p.rim,1);
        for(let j=0;j<8;j++){const xx=-37+j*9;seg(xx,0,xx+2.2,4,j%3===0?p.gold:p.redLit,1.35);seg(xx+3.2,-.7,xx+5.4,3.2,p.ink,1.2);}
      });
    }
    draw('M-53 -9 Q-13 -1 36 -15 L41 -3 Q6 11 -50 6Z',p.red,p.ink,2);
    line('M-47 0 Q-4 5 36 -8',p.gold,2.1);
    ties(-22,2,6,49,p,t);
    /* Hem embroidery is clipped to the moving cloth, including a wave border. */
    for(let j=0;j<3;j++)seg(-58+j*9,27,-40+j*9,11,p.rim,.9);
  }
  function limb(a,b,c,width,p,kind){
    const isLeg=kind==='leg',hand=kind==='arm';const ax=a[0],ay=a[1],bx=b[0],by=b[1],cx=c[0],cy=c[1];
    function sleeve(x,y,u,v,top,bottom,fill){
      const dx=u-x,dy=v-y,l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l;
      const pts=[x+nx*top,y+ny*top,x+dx*.46+nx*(top+2),y+dy*.46+ny*(top+2),u+nx*bottom,v+ny*bottom,u+dx*.045,v+dy*.045,u-nx*(bottom+2),v-ny*(bottom+2),x+dx*.59-nx*(top*.73),y+dy*.59-ny*(top*.73),x-nx*top*.85,y-ny*top*.85];
      const ctx=g(),k=kind==='leg'?1.28:1.04;
      ctx.beginPath();ctx.moveTo(x+nx*top*.79,y+ny*top*.79);
      ctx.bezierCurveTo(x+dx*.22+nx*top*k,y+dy*.22+ny*top*k,x+dx*.64+nx*top*.81,y+dy*.64+ny*top*.81,u+nx*bottom,v+ny*bottom);
      ctx.quadraticCurveTo(u+dx*.09,v+dy*.09,u-nx*bottom*.88,v-ny*bottom*.88);
      ctx.bezierCurveTo(x+dx*.67-nx*top*.69,y+dy*.67-ny*top*.69,x+dx*.20-nx*top*k,y+dy*.20-ny*top*k,x-nx*top*.73,y-ny*top*.73);
      ctx.quadraticCurveTo(x-dx*.09,y-dy*.09,x+nx*top*.79,y+ny*top*.79);
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=p.ink;ctx.lineWidth=2.7;ctx.stroke();
      poly([x+nx*top*.7,y+ny*top*.7,u+nx*bottom,v+ny*bottom,u+nx*bottom*.35,v+ny*bottom*.35,x+dx*.45,y+dy*.45],p.shade);
      inkLine(x+dx*.33-nx*top*.4,y+dy*.33-ny*top*.4,u+nx*3,v+ny*3,2.1,p.ink,2);
      inkLine(x+dx*.15-nx*top*.76,y+dy*.15-ny*top*.76,x+dx*.62-nx*top*.62,y+dy*.62-ny*top*.62,2,p.fold);
      for(let j=0;j<4;j++){
        const v=.18+j*.185, side=j%2?1:-1;
        inkLine(x+dx*v+nx*top*.49*side,y+dy*v+ny*top*.49*side,x+dx*(v+.12)+nx*top*.15*side,y+dy*(v+.12)+ny*top*.15*side,1.2,p.fold,2.2*side);
      }
    }
    sleeve(ax,ay,bx,by,width,width*(isLeg?.86:.75),isLeg?p.deep:p.coat);
    sleeve(bx,by,cx,cy,width*.75,width*.48,isLeg?p.shade:p.shade);
    const ang=Math.atan2(cy-by,cx-bx);
    at(cx,cy,1,1,ang,()=>{
      const len=Math.min(Math.hypot(cx-bx,cy-by)*.78,isLeg?65:40),w=width*.49;
      const cuff='M'+(-len)+' '+(-w*1.22)+' Q'+(-len+3)+' 0 '+(-len+4)+' '+(w*1.32)+' Q'+(-len*.49)+' '+(w*.98)+' 1 '+w+' L2 '+(-w)+' Q'+(-len*.35)+' '+(-w*.81)+' '+(-len)+' '+(-w*1.22)+'Z';
      draw(cuff,p.deep,p.ink,1.8);
      inkLine(-len*.92,-w*.9,-2,-w*.67,1.25,p.fold,-1);
      for(let j=0;j<4;j++){const xx=-len*.85+j*len*.21;ellipse(xx,-w*.75,1.15,1.1,p.gold);}
      for(let i=0;i<5;i++){const xx=-len+7+i*(len-11)/5;seg(xx,-w*1.12,xx+5,w*1.06,i%2?p.fold:p.rim,1.7);}
      if(hand){draw('M-3 -7 L7 -10 L13 -7 L18 -5 L21 0 L18 7 L12 10 L2 8 L-3 5Z',p.skin,p.ink,1.75);line('M8 -7 L16 0 L13 6 M5 -4 L12 3 L10 7',p.skinDeep,.85);}
    });
    if(isLeg){at(cx,cy,1,1,0,()=>{draw('M-12 -7 Q-3 -12 8 -8 L17 0 L29 5 Q32 10 25 12 L-14 11 L-16 4Z',p.deep,p.ink,2.4);line('M-13 8 Q7 10 26 8',p.gold,1.5);draw('M1 -6 L7 -6 L14 1 L10 4Z',p.cream);});}
  }
  function katana(x,y,angle,length,p){
    at(x,y,1,1,angle,()=>{
      draw('M-62 -4 L4 -4 L7 3 L-60 5 Q-65 3 -62 -4Z',p.deep,p.ink,2.1);
      for(let i=0;i<8;i++)poly([-59+i*7,-3,-55+i*7,-3,-50+i*7,3,-54+i*7,3],i%2?p.red:p.cream);
      ellipse(-61,0,3,5,p.gold,p.ink,1);
      ellipse(3,-.4,5,15,p.gold,p.ink,2.1);ellipse(4,-1,2.1,10,p.ink);
      const u=length;poly([7,-3.6,u*.66,-5.2,u*.94,-11.5,u,-17,u-12,-6.2,u*.65,1.6,7,4.5],p.cream,p.ink,1.8);
      poly([10,1.3,u*.66,-.9,u*.96,-10,u,-17,u-12,-6.2,u*.65,1.6,8,4.5],'#fff2d0');
      poly([8,-3.6,27,-3.7,28,3.6,8,4.6],p.gold,p.ink,.9);
    });
  }
  function hero(x,y,s,phase,t,scheme='jade',opts={}){
    const p=colors[scheme],v=clamp(phase),q=smooth(0,1,v),extra=opts.follow||0;
    /* Pelvis is the root. The planted leg rolls forward as the sword clears. */
    const neck=[mix(2,108,q),mix(-156,-139,q)],head=[neck[0]+7,neck[1]-28];
    const backK=[mix(-50,-114,q),mix(97,83,q)],backF=[mix(-79,-237,q),mix(192,142,q)];
    const frontK=[mix(35,148,q),mix(89,33,q)],frontF=[mix(47,111,q),mix(192,150,q)];
    const sh=[neck[0]-14,neck[1]+21],el=[mix(17,148,q),mix(-57,-83,q)],hand=[mix(68,248,q),mix(-58,-142,q)];
    const rearEl=[mix(-43,94,q),mix(-70,-52,q)],rearHand=[mix(20,209,q),mix(-43,-122,q)];
    let bladeAng=mix(-.23,-.512,q)-extra*.12;
    const wind=opts.windup||0, stride=opts.stride||0, carry=opts.carry||0;
    hand[0]-=wind*92;hand[1]+=wind*41;el[0]-=wind*66;el[1]+=wind*18;
    rearHand[0]-=wind*49;rearHand[1]+=wind*25;rearEl[0]-=wind*25;
    hand[0]+=carry*10;hand[1]-=carry*15;rearHand[0]+=carry*10;rearHand[1]-=carry*14;
    bladeAng+=wind*3.03-carry*.19+(opts.lower||0);
    backK[0]-=stride*33;backK[1]-=stride*32;backF[0]-=stride*54;backF[1]-=stride*55;
    frontK[0]+=stride*29;frontK[1]-=stride*16;frontF[0]+=stride*25;frontF[1]-=stride*10;
    at(x,y,s,s,0,()=>{
      limb([-18,1],backK,backF,32,p,'leg');
      /* Split rear coat tails flick upward after the front foot lands. */
      for(let j=0;j<2;j++)at(-28+j*13,0,1,1,mix(.09,1.00,q)+Math.sin(t*4+j)*.03,()=>{
        const tail='M-18 -13 Q-33 23 -50 51 Q-69 78 -91 110 Q-67 102 -57 113 L-31 98 L-30 108 Q-5 90 9 64 L26 -1Z';
        draw(tail,j?p.coat:p.shade,p.ink,3);clip(tail,()=>{draw('M-27 0 Q-18 26 -70 101 L-40 83 L-8 28Z',p.fold);for(let i=0;i<3;i++)line('M-95 '+(104-i*4)+' Q-61 '+(87-i*4)+' -46 '+(98-i*4)+' L-15 '+(70-i*4),i===1?p.gold:p.rim,1.1);});
      });
      limb([12,4],frontK,frontF,34,p,'leg');
      /* The empty scabbard tracks the belt. */
      at(-24,1,1,1,mix(-.37,-.22,q),()=>{draw('M-6 -5 L-157 4 Q-188 6 -229 -2 Q-225 4 -213 8 Q-143 17 -3 5Z',p.deep,p.ink,2.4);seg(-203,7,-188,9,p.gold,2.5);rect(-10,-4,8,9,p.gold);});
      limb([sh[0]-13,sh[1]+2],rearEl,rearHand,24,p,'arm');
      F.cloak(neck[0]-16,neck[1]+19,q,t,p);
      save(()=>{const c=g();c.transform(1,.01,-neck[0]/156,1,0,0);garment(p,t,q);});
      scarfTail(neck[0]-17,neck[1]+5,117+q*94,9,t,p,.4,mix(.22,.03,q));
      scarfTail(neck[0]-20,neck[1]+4,96+q*87,6,t,p,2.6,mix(-.07,.13,q));
      at(head[0],head[1],.50,.50,mix(-.015,.066,q),()=>portrait(p,t,q));
      at(neck[0],neck[1]+3,1,1,mix(-.065,.12,q),()=>{draw('M-30 -10 Q-8 1 21 -11 L24 -1 L17 9 Q-8 14 -32 1Z',p.red,p.ink,2.3);draw('M-26 -8 Q-3 1 17 -8 L9 -2 L-4 2Z',p.redLit);line('M-21 0 Q-7 4 7 1',p.redDark,1.4);});
      katana(hand[0]+12,hand[1]-3,bladeAng,opts.blade||335,p);
      limb(sh,el,hand,26,p,'arm');
      /* Circular three-comma crest on the leading shoulder. */
      at(sh[0]+3,sh[1]+14,.82,.82,-.1,()=>{ellipse(0,0,14,13,p.deep,p.gold,1.1);for(let i=0;i<3;i++)at(0,0,1,1,i*TAU/3,()=>draw('M1 -9 Q9 -9 7 -3 Q6 1 2 0 Q-1 -1 1 -5 Q2 -7 -2 -8Z',p.cream));});
    });
    return [x+s*(hand[0]+12+Math.cos(bladeAng)*(opts.blade||335)+Math.sin(bladeAng)*17),y+s*(hand[1]-3+Math.sin(bladeAng)*(opts.blade||335)-Math.cos(bladeAng)*17)];
  }
  Object.assign(F,{portrait,hero,katana,heroColors:colors,scarfTail,garment});
})(Film);