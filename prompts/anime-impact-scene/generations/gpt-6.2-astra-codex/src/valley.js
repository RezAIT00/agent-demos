/* Matte paintings for the flooded mountain sanctuary. All marks are drawn here. */
(function(F){
  const {g,draw,line,seg,inkLine,poly,rect,ellipse,grad,radial,at,save,clip,alpha,plate,hash,rand,mix,TAU}=F;
  const schemes={
    jade:{sky:['#233a50','#47737d','#abd0b9','#e7d5a3'],moon:'#f4ecd0',moonmark:'#bfd2b7',cloud:'#b3c5b2',ridge:['#85a59e','#628b89','#3a686e','#204b52'],cliff:['#b5c6ab','#87a7a0','#578785','#346360'],tree:'#203e43',gate:'#713f36',edge:'#bea77e',wood:'#302f35',water:['#8da99e','#466d70','#23484f','#112e37'],shine:'#c2d6bd',near:'#122e36',foam:'#c9ddd0'},
    cinnabar:{sky:['#330f22','#942638','#ee573c','#ffd099'],moon:'#fff2bf',moonmark:'#f5b679',cloud:'#f68e63',ridge:['#e19b79','#ba6257','#863842','#502738'],cliff:['#f5b791','#d98363','#b35a58','#793849'],tree:'#481f2f',gate:'#a24234',edge:'#f7ae62',wood:'#351b28',water:['#e4a077','#a05250','#572a3d','#2d172b'],shine:'#ffc595',near:'#2c192c',foam:'#ffe0a4'},
    ash:{sky:['#39384e','#85676c','#cc9680','#f1c895'],moon:'#fff0be',moonmark:'#ebc698',cloud:'#e0b9a1',ridge:['#bc9f90','#9b8580','#766c73','#585564'],cliff:['#e1bea0','#bb9b8a','#987e78','#766b71'],tree:'#393a49',gate:'#7b4441',edge:'#e4aa7d',wood:'#3c3139',water:['#b49e90','#827d80','#515865','#303745'],shine:'#ead3b3',near:'#272c3c',foam:'#efe1ca'}
  };
  function ridge(y,amplitude,seed,level,p){
    let heights=[],pts=[];
    const variation=(x)=>Math.sin(x*.0069+seed)*.28+Math.sin(x*.013+seed*2)*.19+Math.sin(x*.0028+seed*.9)*.48;
    for(let i=0;i<142;i++){let x=-250+i*16, h=y+amplitude*variation(x)+rand(seed*12+i,-13,13);heights.push(h);pts.push(x,h);}
    poly([...pts,2050,840,-250,840],p.ridge[level]);
    for(let i=1;i<heights.length-1;i++){
      const x=-250+i*16,h=heights[i],len=rand(i+seed*7,35,160)*(1-level*.08);
      if(heights[i]<=heights[i-1] || i%5===0){
        alpha(rand(i+43,.18,.64),()=>poly([x,h,x+16,heights[i+1],x+rand(i+257,6,21),h+len*.2,x+rand(i,2,11),h+len*.34,x-len*rand(i+345,.21,.61),h+len,x-len*.19,h+len*.43],p.cliff[level]));
        for(let k=0;k<5;k++)inkLine(x+rand(k*12+i,2,17),h+k*3,x-len*.5+k*5,h+len*rand(k+i,.35,.93),rand(k+i,.6,2.1),p.ridge[level],4);
      }
    }
  }
  function fir(x,y,h,c,seed){
    const k=rand(seed,.18,.32);poly([x,y-h,x+h*.025,y,x-h*.024,y],c);
    for(let j=1;j<=7;j++){const z=j/7,dy=y-h+h*z*.87,w=h*k*z;poly([x,dy-h*(.15+.14*z),x+w*.25,dy-h*.062,x+w*rand(seed+j,.65,1.1),dy+h*.025,x+w*.42,dy,x+w*.7,dy+h*.053,x,dy+h*.019,x-w*.85,dy+h*.045,x-w*.6,dy,x-w*1.02,dy+h*.016,x-w*.3,dy-h*.06],c);}
  }
  function torii(x,y,s,p){
    at(x,y,s,s,-.014,()=>{
      draw('M-142 -170 Q0 -144 145 -175 L139 -160 Q8 -131 -138 -153Z',p.wood);
      draw('M-139 -171 Q-2 -148 146 -177 L145 -170 Q-1 -141 -139 -165Z',p.edge);
      draw('M-122 -153 Q0 -139 126 -157 L127 -145 Q0 -131 -125 -143Z',p.gate,p.wood,2);
      for(const x of [-85,83]){poly([x-8,-146,x+7,-146,x+13,0,x-14,0],p.gate,p.wood,2);poly([x-8,-144,x-4,-144,x-6,0,x-13,0],p.edge);rect(x-14,-20,28,22,p.wood);}
      draw('M-112 -119 L110 -122 L110 -111 L-113 -108Z',p.gate,p.wood,2);
      draw('M-11 -145 L12 -146 L11 -116 L-12 -116Z',p.wood,p.edge,2);
      line('M-83 -113 Q-1 -69 84 -115',p.wood,3);
      for(let i=0;i<7;i++){const u=(i+.5)/7,xx=mix(-82,83,u),yy=-113+87*u*(1-u);poly([xx-2,yy,xx+3,yy+2,xx+1,yy+9,xx+4,yy+8,xx,yy+17,xx-3,yy+17,xx-2,yy+11,xx-5,yy+11],p.moon);}
    });
  }
  function pagoda(x,y,s,p){
    at(x,y,s,s,0,()=>{
      rect(-49,-36,100,36,p.wood);rect(-44,-35,3,35,p.edge);
      for(let k=0;k<4;k++){
        const yy=-k*26-29,w=64-k*10;
        rect(-w*.46,yy-18,w*.92,23,p.wood);
        for(let i=-2;i<=2;i++)rect(i*w*.16-1,yy-15,2,12,p.edge);
        save(()=>{g().translate(0,yy);g().scale(w/64,1);draw('M-72 3 Q-33 -2 -20 -19 L18 -19 Q37 -1 73 1 Q70 10 61 9 Q0 4 -63 12Z',p.wood);line('M-72 4 Q-46 4 -19 -17 M20 -18 Q41 2 72 2',p.edge,1.8);for(let i=0;i<20;i++){const q=(i-10)/10;seg(q*17,-15,q*60,4+Math.abs(q)*2,p.ridge[2],.75);}});
      }
      seg(0,-128,0,-166,p.wood,2);for(let i=0;i<5;i++)ellipse(0,-132-i*4,5-i*.6,1.8,p.wood);
    });
  }
  function clouds(p){
    const yBands=[95,167,254,333];
    for(let i=0;i<175;i++){
      const y=yBands[i%4]+Math.sin(i*.34)*20+rand(i+197,-10,10),x=rand(i+20,-260,1720),w=rand(i+126,35,320),h=rand(i+131,1,8);
      alpha(rand(i+8,.07,.36),()=>{inkLine(x,y,x+w,y+rand(i+245,-9,9),h,p.cloud,rand(i+389,-6,6));});
    }
    for(let i=0;i<11;i++){let x=rand(i+742,-120,1560),y=rand(i+812,180,340),w=rand(i+912,80,220);alpha(.33,()=>{at(x,y,w/200,rand(i+1009,.5,1),0,()=>{draw('M-40 9 Q-12 2 12 2 Q6 -1 25 -3 Q48 -8 59 -6 Q64 -16 78 -16 Q95 -20 103 -13 Q112 -14 119 -9 Q143 -13 153 -6 Q163 -9 176 -4 L211 0 Q171 5 139 4 L173 6 Q119 9 75 5 Q38 11 -1 8Z',p.cloud);});});}
  }
  function shrine(p){
    /* Far terraces and lanterns break up the horizontal waterline. */
    poly([-90,624,10,582,104,576,168,558,264,604,344,590,399,608,478,600,554,620,633,625,700,646,-90,660],p.tree);
    for(let i=0;i<84;i++){const x=rand(i+220,-90,665),base=601+Math.max(0,x-180)*.08+rand(i+225,0,15);fir(x,base,rand(i+325,14,56),p.tree,i+485);}
    F.ledges(148,631,1.68,p);F.ledges(1383,625,1.04,p);pagoda(253,600,.99,p);pagoda(331,600,.36,p);
    torii(119,649,.94,p);torii(1400,603,.48,p); 
    for(let i=0;i<9;i++){const x=387+i*24, y=620+i*.95;rect(x-1.2,y-12,2.4,12,p.wood);rect(x-2.6,y-16,5.2,4,p.moon);poly([x-5,y-16,x,y-20,x+5,y-16],p.wood);}
  }
  function scenery(name){
    const p=schemes[name];
    return plate('valley-'+name,1800,1000,()=>{g().translate(100,50);
      rect(-100,-50,1800,1000,grad(0,-55,0,630,[[0,p.sky[0]],[.38,p.sky[1]],[.73,p.sky[2]],[1,p.sky[3]]]));
      const moonX=1030,moonY=210,r=115;
      rect(moonX-270,moonY-270,540,540,radial(moonX,moonY,266,[[0,'#fff1b929'],[.44,'#fff2bf1c'],[1,'#fff2bf00']]));
      ellipse(moonX,moonY,r,r,p.moon);
      save(()=>{g().beginPath();g().arc(moonX,moonY,r,0,TAU);g().clip();for(let i=0;i<430;i++){
        const x=moonX+rand(i+21,-r,r),y=moonY+rand(i+470,-r,r);if(Math.sin(x*.033)+Math.cos(y*.04)>.12)alpha(rand(i+900,.08,.25),()=>ellipse(x,y,rand(i+419,.5,11),rand(i+985,.4,2.6),p.moonmark));
      }});
      clouds(p);
      for(let k=0;k<2400;k++){
        const x=rand(k+4512,-100,1700),y=rand(k+7711,5,600),value=Math.sin(x*.013+y*.061)*.2+Math.sin(x*.004-y*.030)*.64+Math.sin(y*.109+x*.021)*.16;
        if(value>.24)alpha((value-.23)*.11,()=>inkLine(x,y,x+rand(k+668,10,107),y+rand(k+876,-3,1),rand(k+439,.8,3.8),p.sky[3],-.8));
      }
      ridge(404,151,51,0,p);ridge(439,145,42,1,p);ridge(508,105,84,2,p);ridge(575,66,19,3,p);
      for(let i=0;i<320;i++){const x=rand(i+548,-120,1750),h=rand(i+1191,6,24),y=591+16*Math.sin(x*.014+.8)+14*Math.sin(x*.004);fir(x,y,h,p.ridge[3],i);}
      F.haze(p,name);
      rect(-100,633,1800,340,grad(0,633,0,950,[[0,p.water[0]],[.2,p.water[1]],[.62,p.water[2]],[1,p.water[3]]]));
      /* Shattered reflections form horizontal brush marks in the lake. */
      for(let i=0;i<1980;i++){
        const dep=Math.pow(hash(i+1044),1.4),x=rand(i+5921,-150,1680),y=634+dep*330,w=rand(i+2021,3,37)*(1+dep*1.8);
        const moon=Math.abs(x-1030)<(30+dep*160)*hash(i+627);
        alpha(rand(i+18361,.1,moon?.86:.48),()=>inkLine(x,y,x+w,y+rand(i+596,-1.4,1.4),(.45+dep*1.8)*(moon?1.8:1),moon?p.moon:(i%4===0?p.water[3]:p.shine)));
      }
      shrine(p);
      for(let i=0;i<9;i++){const x=rand(i+1235,10,1550),y=rand(i+752,678,840),w=rand(i+922,12,42),h=w*.29;poly([x-w,y,x-w*.5,y-h*.75,x+w*.2,y-h,x+w*.77,y-h*.43,x+w,y],p.tree);poly([x-w,y,x-w*.5,y-h*.75,x+w*.2,y-h,x,y-h*.46],p.cliff[2]);inkLine(x-w*1.8,y+2,x+w*1.9,y+2,1.3,p.shine);}
    });
  }
  function foreground(name,shift,t){
    const p=schemes[name];save(()=>{g().translate(shift,0);
      for(const side of [0,1]){const x=side?1555:-45;
        for(let j=0;j<40;j++){const xx=x+rand(119*j+side,-110,110),y=920+rand(155*j+side,-7,34),h=rand(j*11+side,28,119),sway=13*Math.sin(t*1.4+j*.57);inkLine(xx,y,xx+rand(j*18+side,-49,49)+sway,y-h,rand(j+71,2,5),p.near,8);}
      }
    });
  }
  function waterlines(name,t){
    const p=schemes[name];
    for(let i=0;i<80;i++){const dep=hash(i+932),x=rand(i+211,-44,1590)+Math.sin(t*.5+i)*12,y=645+dep*238,w=rand(i+115,9,56)*(1+dep*.6);alpha((.2+.16*Math.sin(t*1.25+i))*(1-dep*.3),()=>inkLine(x,y,x+w,y-1,.65+dep*.7,p.shine));}
  }
  Object.assign(F,{schemes,scenery,foreground,waterlines,torii});
})(Film);