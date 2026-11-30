/* Thirteen seconds, five camera setups. Times are in seconds. */
(function(F){
  const {g,draw,line,seg,inkLine,poly,ellipse,rect,grad,radial,at,save,alpha,clip,plate,rand,hash,mix,clamp,smooth,ease,curve,TAU}=F;
  const DURATION=13.4, HIT=6.10;
  function matte(name,t,ox=0,oy=0,zoom=1,blur=0){
    const base=F.scenery(name);
    const img=blur?plate('defocus-'+name+'-'+blur,1800,1000,()=>{g().filter='blur('+blur+'px)';g().drawImage(base,0,0);g().filter='none';}):base;
    at(800+ox,440+oy,zoom,zoom,0,()=>g().drawImage(img,-900,-490));
    if(Math.abs(zoom-1)<.04)F.waterlines(name,t);
  }
  function skyDust(t,name){
    for(let i=0;i<50;i++){
      const x=((rand(i+489,-15,1800)+t*(7+i%9))%1700)-35,y=rand(i+584,58,741)+Math.sin(t+i)*7,r=rand(i+458,.45,1.63);alpha(rand(i+554,.12,.46),()=>ellipse(x,y,r,r*.65,name==='jade'?'#f7eac0':'#fff0b7'));
    }
  }
  function reeds(t,p){
    for(let i=0;i<17;i++){const x=-33+i*5+Math.sin(i)*28,h=rand(i+853,40,208);inkLine(x,918,x+27*Math.sin(i+1)-8+Math.sin(t*1.7+i)*6,920-h,2.4,p.near,18);}
  }
  function reflection(x,y,rx,name){
    const p=F.schemes[name];for(let i=0;i<30;i++){const u=i/30,xx=x+Math.sin(i*17)*6,yy=y+u*rx*.32,w=rx*(1-u*.81)*rand(i+555,.3,.94);alpha(.15*(1-u*.67),()=>inkLine(xx-w,yy,xx+w,yy+Math.sin(i)*2,1.5+u*2,p.near));}
  }
  function opening(t){
    const p=F.schemes.jade;
    matte('jade',t,-t*2.4,t*.55,1.01+t*.004);
    F.drifting(t,'jade',12);
    const zoom=1.028+.083*smooth(0,2.53,t);
    at(800,492,zoom,zoom,-.006,()=>{g().translate(-800,-492);
      reflection(1096,671,154,'jade');F.ripples(1094,666,t,160,p.shine);
      F.guardian(1110-t*4,419-t*2,.96+.015*t,t,'jade');
      reflection(352,767,89,'jade');F.ripples(352,767,t+.4,97,p.shine);
      F.hero(352+Math.sin(t)*3,590+Math.sin(t*1.9)*1.4,.91,.035+.08*smooth(1.8,2.53,t),t,'jade',{blade:305});
    });
    F.branch('jade',t,.92);F.foreground('jade',-t*8,t);skyDust(t,'jade');F.drifting(t+.7,'jade',7,true);reeds(t,p);
  }
  function closeCoat(p,t){
    draw('M-59 69 Q-47 80 -28 86 Q-3 92 29 79 L45 104 Q69 118 90 153 L112 228 L-218 228 L-221 163 Q-204 128 -161 117 L-99 98Z',p.coat,p.ink,2.1);
    draw('M-216 172 Q-181 131 -143 126 L-108 115 L-100 126 Q-133 155 -164 198 L-171 233 L-222 231Z',p.shade);
    draw('M-58 88 Q-40 112 -6 119 L30 99 L38 113 L22 149 L-27 207 L-46 194 L-8 135 Q-48 123 -74 96Z',p.cream,p.ink,1.7);
    draw('M36 89 L50 109 L31 148 L-18 204 L-32 201 L12 142Z',p.shade,p.ink,2);
    line('M44 105 L29 139 L-19 196',p.gold,1.4);
    draw('M-90 87 Q-74 75 -62 75 Q-39 88 -3 90 Q12 91 30 80 L37 90 L29 103 Q12 109 -9 107 Q-49 109 -86 92Z',p.red,p.ink,2.15);
    draw('M-73 83 Q-48 92 -25 94 Q-5 98 24 90 Q-3 101 -32 99Z',p.redLit);
    line('M-57 95 Q-28 105 -5 102 M6 104 Q20 102 29 97',p.redDark,1.25);
    for(let i=0;i<5;i++){let x=-179+18*i,y=151-i*4;at(x,y,.65,.65,-.4,()=>{line('M-8 8 Q0 -8 10 9 M-5 8 Q0 -1 6 8',p.rim,1.3);});}
  }
  function eyeShot(t){
    const u=t-2.53,p=F.heroColors.jade;
    matte('jade',t,-105-u*3,67,1.45,5);
    alpha(.22,()=>rect(-5,0,1610,900,'#2e495b'));
    /* Deep focus on the eye, with a tiny soft silhouette behind the shoulder. */
    F.branch('jade',t,1.62,'right');
    const zoom=3.30+.78*ease(0,1.99,u),xx=744+u*13,yy=480+u*17;
    at(xx,yy,zoom,zoom,-.05-.012*smooth(0,2,u),()=>{
      F.scarfTail(-70,82,191,9,t,p,.6,.1);F.scarfTail(-72,84,169,6,t,p,2.1,-.02);
      closeCoat(p,t);F.portrait(p,t,.93);
      /* The red scarf is on the near side of the neck. */
      draw('M-72 77 Q-53 79 -44 84 Q-12 91 21 83 L27 81 L21 91 Q-2 99 -25 96 Q-56 92 -77 84Z',p.red,p.ink,1.25);
      line('M-63 81 Q-30 93 -8 91',p.redLit,1.1);
    });
    F.drifting(t+2,'jade',6,true);
    if(u>1.34){alpha(Math.sin(clamp((u-1.34)/.55)*Math.PI)*.76,()=>at(xx+44*zoom,yy-27*zoom,1,1,-.17,()=>{inkLine(-79,0,72,0,1.3,'#fff4cc');inkLine(0,-10,0,10,1,'#fff4cc');}));}
  }
  function hiltShot(t){
    const u=t-4.53,p=F.heroColors.jade,q=ease(0,.64,u);
    matte('jade',t,-160,5,1.52,11);
    F.branch('jade',u,.75,'right');
    rect(0,0,1600,900,grad(0,0,1470,760,[[0,'#122b38dc'],[.62,'#17374798'],[1,'#2f46591c']]));

    at(819-q*31,449+10*q,3.46+q*.20,3.46+q*.20,-.235,()=>{
      /* An extreme insert of the gripping hand. The sleeve runs out of frame. */
      draw('M-295 126 Q-225 57 -162 30 L-119 13 L-94 34 L-86 64 Q-149 100 -192 153 L-271 171Z',p.coat,p.ink,2.5);
      draw('M-250 119 L-146 54 L-114 42 L-119 60 L-168 91 L-196 126Z',p.fold);
      draw('M-115 -4.3 L-42 -4.3 L-42 4.8 L-114 5.2 Q-121 2 -115 -4.3Z',p.deep,p.ink,1.5);
      for(let j=0;j<12;j++)poly([-116+j*6,-3.7,-113+j*6,-3.7,-106+j*6,4,-110+j*6,4],j%2?p.cream:p.red);
      F.katana(0,0,0,297,p);
      draw('M-168 28 Q-144 20 -128 6 L-104 -11 Q-91 -24 -79 -24 L-48 -23 Q-34 -26 -27 -19 L-19 -10 Q-13 -4 -18 4 Q-25 10 -34 6 L-37 13 Q-44 20 -52 16 Q-57 26 -71 21 Q-77 29 -90 26 Q-106 31 -118 45 L-147 64Z',p.skin,p.ink,2.35);
      draw('M-130 15 Q-111 9 -99 -3 L-88 -15 L-78 -15 Q-88 -1 -96 5 Q-105 14 -102 22 L-119 32 L-136 46Z',p.skinLo);
      draw('M-87 -23 Q-78 -30 -68 -30 L-44 -33 Q-30 -31 -25 -23 L-16 -12 Q-11 -4 -19 1 Q-26 6 -34 0 L-45 -14 L-63 -12 L-80 -5Z',p.skinHi,p.ink,2);
      draw('M-42 -19 Q-33 -17 -29 -10 L-22 -5 Q-17 -6 -18 -10 L-25 -21 L-35 -25Z',p.skin);
      line('M-82 -11 Q-77 -17 -69 -19 M-62 -12 Q-53 -5 -46 5 Q-42 12 -37 11 M-74 -6 Q-67 3 -60 10 Q-56 15 -51 15 M-88 0 Q-77 12 -70 15 M-100 16 L-89 13 M-37 -26 Q-33 -22 -34 -20',p.skinDeep,1.4);
      for(let i=0;i<12;i++){const x=rand(i+451,-109,-73),y=rand(i+656,7,17);seg(x,y,x+2.8,y-2.2,p.skinLo,.65);}
      draw('M-168 23 L-140 9 Q-125 19 -118 41 L-133 57 L-151 66Z',p.deep,p.ink,2);
      for(let j=0;j<5;j++){seg(-161+j*5,27-j*2,-145+j*5,60-j*2,j%2?p.gold:p.rim,1.65);}
      /* The engraved handguard and the ray-skin grip each have different highlights. */
      at(1,-.5,1,1,0,()=>{ellipse(0,0,6.3,19,p.gold,p.ink,1.4);ellipse(1,0,3.6,14,p.shade,p.goldHi,1);ellipse(1,-6,1.25,3,p.goldHi);ellipse(1,7,1.3,3,p.goldHi);});
      for(let j=0;j<9;j++){const xx=35+j*26;line('M'+xx+' 0 q6 -2 13 -1 q5 0 12 -2',p.rim,.37);}
      for(let j=0;j<6;j++){const xx=9+j*2.5;seg(xx,-3,xx+.8,2.5,p.bright,.39);}
      let gl=clamp((u-.22)/.48),gx=20+gl*222;alpha(Math.sin(gl*Math.PI),()=>{inkLine(gx-33,-2,gx+40,-3,1.5,'#fff6c9');inkLine(gx,-9,gx+1,6,.9,'#fff6c9');});
    });
    F.drifting(t,'jade',5,true);
  }
  function shake(u,peak){if(u<=0)return [0,0,0];const f=Math.floor(u*30),e=Math.exp(-5.3*u);return [(hash(f+321)*2-1)*peak*e,(hash(f+852)*2-1)*peak*.68*e,(hash(f+318)*2-1)*.014*e];}
  function combat(t){
    const u=t-HIT,hot=u>=0,name=hot?'cinnabar':'jade',p=F.schemes[name],q=clamp((t-5.35)/.75);
    const tick=F.cel(t,15),r=hot?1:smooth(.29,.99,q),stop=clamp((u-.13)/.72),fol=smooth(.25,1.32,u);
    const kick=shake(u-.133,23), cam=1.015+.047*r+.126*Math.exp(-Math.max(0,u-.14)*4.1)*(u>.14?1:0);
    at(785+kick[0],460+kick[1],cam,cam,-.018-.044*r+kick[2],()=>{
      g().translate(-785,-460);
      matte(name,t,-(1-q)*22,0,1.05);
      if(hot){rect(-140,-80,1880,1090,grad(0,20,0,870,[[0,'#88163636'],[.52,'#ef624700'],[1,'#2b192126']]));}
      else F.drifting(t,'jade',10);
      const wind=hot?0:1-smooth(.46,.995,q),stride=hot?0:Math.sin(q*Math.PI)*smooth(0,.24,q);
      let hx=mix(167,458,r)+fol*27,hy=mix(673,702,r)+fol*5+Math.sin(q*Math.PI)*32;
      const gx=1079+curve([[0,0],[.133,0],[.38,82],[.68,69],[1.90,112]],u),
            gy=341+curve([[0,0],[.133,0],[.4,-22],[.70,-15],[1.90,3]],u);
      const contact=[1004,379],fracture=hot?curve([[0,0],[.15,.035],[.766,.35],[1.9,.52]],u):0;
      reflection(1097,701,139,name);F.ripples(1100,700,t,164,p.shine);
      if(hot){F.smoke(979,724,u-.32,1.13,p);F.surf(1150+Math.max(0,u)*130,727,.98,u-.30,p,-1);F.surf(442-Math.max(0,u)*64,825,.87,u-.18,p,1);}
      F.guardian(gx,gy,1.18,t,name,fracture,{angle:fol*.045});
      if(!hot&&q>.4){for(let i=2;i>0;i--){alpha((1-r*.5)*.11/i,()=>F.hero(hx-i*45,hy+i*3,.99,r,t-.05*i,name,{blade:335,windup:clamp(wind+i*.055),stride:stride}));}}
      if(hot){F.ignition(...contact,u);F.slash(...contact,u);}
      const tip=F.hero(hx,hy,1,r,hot?HIT+Math.max(0,u-.145):tick,name,{blade:335,windup:wind,stride:stride,carry:fol*.55,follow:fol*.13});
      if(!hot){
        F.surf(hx-120,831,.59,Math.max(0,(q-.39)*.7),p,1);
        if(q>.46&&q<.975){const b=clamp((q-.46)/.515);alpha(Math.sin(b*Math.PI)*.85,()=>at(hx+136,hy-87,1,1,-.10,()=>{
          draw('M-290 167 Q-45 407 233 74 Q14 382 -221 261 Q-268 231 -290 167Z','#b9d0bc');
          draw('M-279 190 Q-72 406 196 121 Q-59 414 -262 227Z','#f3e6bd');
        }));}
        F.actionLines(1004,379,t,44,'#20333f',r*.68);
        if(q>.80) alpha(smooth(.8,.99,q)*.8,()=>inkLine(tip[0]-85,tip[1]+55,tip[0]+52,tip[1]-34,3,'#fff2c6'));
      }else{
        const glow=(1-smooth(.29,.93,u));if(glow>0)alpha(glow,()=>rect(contact[0]-180,contact[1]-180,360,360,radial(...contact,179,[[0,'#fff4b6c2'],[.12,'#ffc3787d'],[.47,'#ff774334'],[1,'#ff663000']])));
        F.whiteHeat(...contact,u);F.blastBill(...contact,u);F.pressure(...contact,u);F.brokenLightning(...contact,u);F.burst(...contact,u);
        F.shards(...contact,u,103,1.14);
        F.surf(819-Math.max(0,u)*45,832,1.05,u-.44,p,-1);
        F.waterWall(1030,778,u-.27,p);
        F.surf(1386+Math.max(0,u)*48,815,1.34,u-.57,p,-1);
        F.actionLines(...contact,t,151,'#3b1d31',(1-smooth(.25,.86,u))*.95);
      }
      skyDust(t,name);
    });
    if(u>=0&&u<.1){
      /* Photochemical impact cels. Two graphic exposures use the camera drawing. */
      const c=g(),w=c.canvas.width,h=c.canvas.height,img=c.getImageData(0,0,w,h),b=img.data,frame=Math.floor((u+.00001)*30);
      for(let i=0;i<b.length;i+=4){const l=.29*b[i]+.52*b[i+1]+.19*b[i+2];const rgb=frame===0?(l>124?[253,239,196]:l>84?[159,64,53]:[21,27,33]):(l>173?[255,229,167]:l>112?[170,49,54]:[34,23,37]);b[i]=rgb[0];b[i+1]=rgb[1];b[i+2]=rgb[2];}
      c.putImageData(img,0,0);
    }
  }
  function shatterClose(t){
    const u=t-8.0,p=F.schemes.cinnabar,fract=.50+.44*ease(0,1.75,u);
    matte('cinnabar',t,-140,50,1.33,6);
    rect(0,0,1600,900,grad(0,0,1500,800,[[0,'#47172a83'],[.8,'#ffb76019'],[1,'#72233640']]));
    const zoom=2.23-.22*smooth(0,1.73,u),cx=909+ease(0,1.73,u)*17,cy=457+u*8;
    F.actionLines(692,493,t,79,'#7e3844',.45*(1-u/2.2));
    F.guardian(cx,cy,zoom,t,'cinnabar',fract,{angle:-.092+u*.049});
    F.shards(772,472,.46+u*.64,116,1.91);
    /* Slow ceramic flecks crossing the lens in the foreground. */
    for(let i=0;i<19;i++){
      const a=rand(i+329,-Math.PI,Math.PI),d=(rand(i+456,220,550)+u*rand(i+376,80,244)),x=760+Math.cos(a)*d,y=470+Math.sin(a)*d+u*u*27,sz=rand(i+901,5,13);
      at(x,y,sz,sz,a+u*(i%3-1)*2,()=>{poly([-1,-.12,-.34,-.53,1.1,-.20,.64,.39,-.84,.26],i%4?'#f8d3a1':'#b34f45','#6a3a46',.08);poly([-1,-.12,-.34,-.53,1.1,-.20,-.29,-.12],'#ffeabd');});
    }
    F.drifting(t,'cinnabar',8);
  }
  function aftermath(t){
    const u=t-9.8,p=F.schemes.ash,q=ease(0,3.6,u);
    matte('ash',t,12-u*1.8,4,1.025);
    skyDust(t,'ash');reflection(1125,704,134,'ash');F.ripples(1125,704,t,154,p.shine);
    /* The surviving cheek sinks below the waterline. A real clip keeps the contact exact. */
    save(()=>{const c=g();c.beginPath();c.rect(0,0,1700,709);c.clip();
      const y=651+q*37+Math.sin(t*1.35)*2;
      at(1092+q*13,y,.85,.85,.24+q*.045,()=>{
        clip('M-16 -233 L164 -244 L172 183 L7 184 L-31 117 L-15 88 L-35 56 L-18 32 L-37 -5 L-16 -31 L-26 -61 L-9 -98Z',()=>F.paintMask('ash',0,t));
        line('M-9 -98 L-26 -61 L-16 -31 L-37 -5 L-18 32 L-35 56',p.shine,1.5);
      });
    });
    for(let i=0;i<23;i++){const x=rand(i+653,1016,1197),y=709+rand(i+234,0,21),w=rand(i+146,6,39);inkLine(x-w,y,x+w,y,rand(i+753,.6,1.8),i%4?p.shine:p.near);}
    F.surf(1140+u*27,712,.53,u+.11,p,-1);F.smoke(982,729,u+.48,.84,p);
    F.ripples(1100,710,u+.33,141,p.shine);
    const phase=.74-.31*q,xx=510+4*q,yy=653-10*q;reflection(xx+20,810,89,'ash');
    const tip=F.hero(xx,yy,.86,phase,t,'ash',{blade:328,lower:1.22*q});
    if(u>2.25)F.ripples(tip[0],tip[1]+2,u-2.25,54,p.shine,.68);
    F.ripples(535,804,u+.42,93,p.shine);
    F.branch('ash',u,.84);F.foreground('ash',-8+q*3,t);F.drifting(t+.4,'ash',24);F.drifting(t+1.1,'ash',5,true);
    /* A single maple leaf finds the surface after the heavy fragments. */
    const leafU=clamp((u-.24)/2.7),x=882+Math.sin(leafU*8)*28+leafU*43,y=400+leafU*373;
    F.maple(x,y,.77,.35+Math.sin(leafU*9)*1.24,'#bc5550');
    if(u>2.94)F.ripples(x,y+3,u-2.94,37,p.shine,.5);
  }
  function finish(t){
    const c=g(),grain=plate('grain',423,269,()=>{const cx=g(),img=cx.createImageData(423,269),b=img.data;for(let i=0;i<b.length;i+=4){const z=hash(i+119);b[i]=b[i+1]=b[i+2]=z>.5?255:11;b[i+3]=Math.round(4+Math.abs(z-.5)*29);}cx.putImageData(img,0,0);});
    save(()=>{const off=Math.floor(t*12)%5;c.translate(-off*23,-off*11);c.fillStyle=c.createPattern(grain,'repeat');c.globalAlpha=.57;c.fillRect(-2,-2,1790,1050);});
    const v=plate('lens',1600,900,()=>{const shade=g().createRadialGradient(805,432,292,805,431,932);shade.addColorStop(0,'#10142300');shade.addColorStop(.71,'#10142309');shade.addColorStop(1,'#10142366');rect(0,0,1600,900,shade);});c.drawImage(v,0,0);
    rect(0,0,1600,36,'#12191d');rect(0,864,1600,36,'#12191d');
  }
  function render(t){
    t=clamp(t,0,DURATION-1/10000);const c=g();c.save();c.setTransform(c.canvas.width/1600,0,0,c.canvas.height/900,0,0);c.lineCap='round';c.lineJoin='round';rect(0,0,1600,900,'#233844');
    if(t<2.53)opening(t);else if(t<4.53)eyeShot(t);else if(t<5.35)hiltShot(t);else if(t<8.0)combat(t);else if(t<9.8)shatterClose(t);else aftermath(t);
    finish(t);c.restore();
  }
  Object.assign(F,{render,DURATION,HIT});
})(Film);