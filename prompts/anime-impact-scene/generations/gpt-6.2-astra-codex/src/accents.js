/* Final paint pass: aerial perspective, foliage, textile trim and the ignition cels. */
(function(F){
  const {g,draw,line,seg,inkLine,poly,rect,ellipse,grad,radial,at,save,alpha,plate,rand,hash,mix,clamp,smooth,ease,TAU}=F;
  function pine(name){
    const p=F.schemes[name],c=g();
    return plate('pine-'+name,633,277,()=>{
      /* The heavy bough forks twice before spreading into horizontal fans of needles. */
      draw('M-30 73 Q57 76 109 106 Q153 130 192 121 Q222 119 261 96 Q284 83 321 86 Q353 89 376 78 L395 64 L405 63 Q385 98 342 98 Q305 92 266 111 Q218 142 184 147 Q138 151 98 132 Q35 100 -25 112Z',p.near);
      draw('M3 84 Q55 88 108 116 Q160 145 200 129 Q170 146 137 137 L88 120Z',p.ridge[3]);
      draw('M83 108 Q99 85 128 76 L178 63 Q202 54 211 32 Q211 61 186 71 Q169 78 145 81 Q105 90 98 120Z',p.near);
      draw('M179 131 Q210 139 240 145 Q269 153 292 149 Q324 143 343 123 Q337 146 300 155 Q269 163 240 152 L180 142Z',p.near);
      draw('M316 93 Q326 75 349 67 Q373 55 388 39 Q384 55 367 64 L342 78 L332 95Z',p.near);
      for(let i=0;i<42;i++){
        const anchor=i<16?[rand(i+832,-12,215),82-Math.sin(i)*16]:i<32?[rand(i+623,237,426),76-Math.sin(i*1.6)*21]:[rand(i+443,177,336),134+Math.sin(i)*12];
        const x=anchor[0],y=anchor[1],s=rand(i+978,.5,1.2);
        seg(x-12,y+10,x+10,y-4,p.near,1.6*s);
        for(let j=0;j<32;j++){const a=rand(i*79+j,-2.92,-.17),l=rand(i*127+j,9,25)*s,nx=x+rand(i*37+j,-8,8)*s;
          inkLine(nx,y,nx+Math.cos(a)*l*1.42,y+Math.sin(a)*l,rand(i*101+j,.8,2.5)*s,j%7?p.near:p.tree,(-1+2*hash(i*229+j))*2);}
      }
    });
  }
  function branch(name,t,s=1,side='left'){
    if(side==='left')at(-43-t*2,13,s,s,-.075+Math.sin(t*1.1)*.005,()=>g().drawImage(pine(name),0,0));
    else at(1663+t*2,-8,-s,s,-.13,()=>g().drawImage(pine(name),0,0));
  }
  function haze(p,name){
    const c=g();
    /* Long valley fog banks partially veil the tree line and the feet of the cliffs. */
    for(let i=0;i<52;i++){
      const x=rand(i+1190,-200,1640),y=rand(i+940,424,601),w=rand(i+904,43,244);
      alpha(rand(i+72,.015,.12),()=>{at(x,y,1,rand(i+331,.05,.13),-.016,()=>{rect(-w,-w,w*2,w*2,radial(0,0,w,[[0,p.sky[3]],[1,'#f0dcb200']]));});});
    }
    for(let i=0;i<66;i++){
      const x=rand(i+514,-100,1670),y=607+rand(i+168,-22,16),w=rand(i+187,24,150);
      alpha(rand(i+241,.035,.17),()=>inkLine(x-w,y,x+w,y-2,rand(i+394,1.1,4.2),p.sky[2],rand(i+412,-2,2)));
    }
  }
  function ledges(x,y,s,p){
    at(x,y,s,s,0,()=>{
      const rocks=[[-31,-13,86,29],[48,-5,52,17],[87,0,31,9],[-86,-5,61,20],[-142,-5,44,13],[-54,-22,40,17],[14,-24,46,19]];
      for(let i=0;i<rocks.length;i++){const [xx,yy,w,h]=rocks[i];
        at(xx,yy,w/65,h/25,0,()=>{
          poly([-42,10,-31,-7,-12,-15,20,-13,35,-1,49,8,30,11,-9,14],p.tree,p.wood,.6);
          poly([-42,10,-30,-7,-12,-15,20,-13,6,-8,-13,-7,-29,6],p.cliff[2]);
          poly([-9,-6,6,-8,26,-4,29,1,6,-1,-13,4],p.ridge[2]);
          line('M-25 4 L-13 -4 L0 -5 M11 3 L24 2 L34 6',p.ridge[3],1.2);
        });
      }
    });
  }
  function cloak(x,y,q,t,p){
    at(x,y,1,1,mix(.10,-.035,q)+.027*Math.sin(t*3.1),()=>{
      const c=g();c.scale(1+q*.41,1-q*.16);
      const d='M-3 -7 Q-30 -14 -52 2 Q-78 24 -95 44 Q-118 67 -148 79 Q-166 85 -185 96 Q-152 94 -126 100 Q-136 107 -156 115 Q-126 114 -96 103 Q-72 93 -49 63 Q-49 70 -58 81 Q-36 71 -24 55 Q-6 27 12 13Z';
      draw(d,p.coat,p.ink,2.8);
      F.clip(d,()=>{
        draw('M-9 -12 Q-44 -3 -59 30 Q-80 66 -131 92 Q-99 82 -80 69 Q-99 93 -140 106 Q-95 99 -66 77 Q-35 56 -20 23Z',p.shade);
        draw('M-39 8 Q-63 33 -75 51 Q-58 43 -44 29 L-26 12Z',p.fold);
        for(let i=0;i<3;i++)line('M-186 '+(90+i*4)+' Q-150 '+(85+i*4)+' -127 '+(94+i*4)+' Q-91 '+(89+i*4)+' -70 '+(70+i*4),i===1?p.gold:p.rim,i===1?1.35:.66);
        for(let j=0;j<13;j++){
          let xx=-121+(j%5)*11+(Math.floor(j/5)%2)*5.5,yy=79-Math.floor(j/5)*5.8-(xx+121)*.53;
          at(xx,yy,.65,.65,-.42,()=>{line('M-9 3 Q0 -12 9 3 M-7 3 Q0 -8 7 3 M-4.5 3 Q0 -4 4.5 3',p.rim,.9);});
        }
      });
      line('M-5 1 Q-35 1 -58 27',p.rim,1.2);
    });
  }
  function glazePortrait(p,t){
    /* The cheek marks echo the guardian's vermilion markings. */
    draw('M-6 8 Q3 6 12 4 L7 9 L-10 14Z',p.red);
    draw('M-7 17 L4 12 L1 16 L-8 21Z',p.red);
    line('M-7 10 L8 5',p.redLit,.65);
    for(let i=0;i<7;i++){const x=rand(i+465,13,45),y=rand(i+65,31,41);ellipse(x,y,.35,.28,p.skinDeep);}
  }
  function ignition(cx,cy,t){
    if(t<0||t>1.78)return;
    const k=ease(0,.27,t),f=1-smooth(.52,1.54,t),late=smooth(0,.13,t);
    alpha(f,()=>at(cx,cy,1,1,0,()=>{
      /* The fire is swept up from below the sword. Each mass has a core, a cel
         shadow, and a fingernail of reflected white on its outermost curl. */
      const coils=[
        'M-987 346 Q-882 470 -718 429 Q-664 415 -598 369 Q-663 430 -751 453 Q-699 453 -613 416 Q-434 332 -316 221 Q-439 351 -620 442 Q-794 520 -925 447 Q-865 466 -824 467 Q-930 441 -987 346Z',
        'M-822 450 Q-754 445 -688 395 Q-650 365 -659 343 Q-669 329 -684 343 Q-677 313 -649 328 Q-628 343 -650 375 Q-635 362 -630 351 Q-621 372 -644 393 Q-598 359 -580 325 Q-562 296 -538 300 Q-557 312 -562 337 Q-573 367 -595 385 Q-540 354 -504 319 Q-559 385 -638 430 Q-723 476 -822 450Z',
        'M-556 383 Q-458 335 -405 268 Q-379 238 -389 218 Q-396 205 -413 210 Q-408 190 -389 194 Q-353 203 -372 242 Q-382 260 -395 273 Q-356 251 -339 213 Q-329 188 -307 181 Q-318 201 -318 215 Q-314 229 -330 246 Q-278 211 -240 168 Q-272 225 -349 286 Q-459 369 -556 383Z',
        'M-263 202 Q-185 136 -155 102 Q-143 88 -148 78 Q-151 69 -160 73 Q-154 57 -142 64 Q-127 73 -140 93 Q-114 77 -104 51 Q-97 30 -76 27 Q-90 43 -87 58 Q-84 69 -95 81 L-36 29 Q-91 100 -148 141Z'
      ];
      at(-6*(1-k),3,1+k*.023,.82+.18*k,0,()=>{
        for(let i=0;i<coils.length;i++){
          draw(coils[i],'#9e343e','#682a35',2.1);
          save(()=>{g().translate(3,-4);g().scale(.994,.993);draw(coils[i],'#ef6b43');});
          save(()=>{g().translate(6,-4);g().scale(.973,.965);draw(coils[i],'#ffbc66');});
        }
        line('M-972 372 Q-855 496 -711 445 M-811 449 Q-723 458 -664 400 M-683 341 Q-669 321 -655 337 M-545 378 Q-458 343 -397 268 M-412 207 Q-393 189 -380 210 M-257 200 Q-209 159 -168 117','#fff0a6',3.7);
        /* Branching tongues above the blade are separate from the bright slash. */
        for(let i=0;i<44;i++){
          const z=rand(i+336,.06,.99),xx=-z*927,yy=480*Math.pow(z,1.05)-92*Math.sin(z*4.2),d=rand(i+129,9,61);
          alpha((.3+.66*hash(i+822))*late,()=>inkLine(xx,yy-d*(.3+k),xx+d*.56,yy-d*(1.3+k),rand(i+138,1.1,4.2),i%4?'#fbb762':'#fff5b4',d*.35));
        }
      });
    }));
  }
  function brokenLightning(cx,cy,t){
    if(t<0||t>1.36)return;
    const grow=ease(0,.15,t),fade=1-smooth(.25,1.22,t),tick=Math.floor(t*15);
    alpha(fade,()=>at(cx,cy,1,1,0,()=>{
      for(let i=0;i<13;i++){
        const a=[-.38,-.56,-.92,-1.16,-1.51,-2.03,-2.58,-2.86,.02,.48,.78,1.25,2.49][i],ln=rand(i+331,132,348)*(i<2?1.6:1)*grow,cs=Math.cos(a),sn=Math.sin(a),pts=[[0,0]];
        for(let j=1;j<=11;j++){const z=j/11,dev=rand(i*159+j*21,-29,29)*Math.sin(z*Math.PI)+Math.sin(z*22+i+tick*.65)*6;
          pts.push([z*ln*cs-dev*sn,z*ln*sn+dev*cs]);}
        for(let j=1;j<pts.length;j++){
          const [x,y]=pts[j-1],[u,v]=pts[j],w=(1-j/14)*rand(i+532,1.2,4.3);seg(x,y,u,v,'#ee6e42',w*2.8);seg(x,y,u,v,'#fff0a7',w);
          if(j===5||j===7){const bx=u+37*Math.cos(a+.58),by=v+37*Math.sin(a+.58);inkLine(u,v,bx,by,w*.9,'#ffd481');}
        }
      }
    }));
  }
  function blastBill(cx,cy,t){
    if(t<.095||t>1.75)return;const u=t-.095,progress=ease(0,.59,u),fade=1-smooth(.45,1.38,u);
    alpha(fade,()=>at(cx+32*u,cy-u*25,1,1,-.49,()=>{
      /* A torn elliptical bow wave. The irregular edges are contiguous curved
         masses, which preserve a large readable silhouette through hit stop. */
      for(let j=0;j<10;j++){
        const a=j*TAU/10+.15,arc=rand(j+93,.25,.55),rad=80+progress*276+u*27;
        const points=[];
        for(let k=0;k<=16;k++){const z=k/16,b=a+arc*z,r=rad+Math.sin(z*11+j)*5;points.push(Math.cos(b)*r*.53,Math.sin(b)*r);}
        for(let k=16;k>=0;k--){const z=k/16,b=a+arc*z,r=rad-(Math.sin(z*Math.PI)*rand(j+348,7,23))*(.4+.6*Math.abs(Math.sin(z*10+j)));points.push(Math.cos(b)*r*.53,Math.sin(b)*r);}
        poly(points,j%4===0?'#ffe8a5':'#f4ab73');
      }
    }));
  }
  function whiteHeat(x,y,t){
    if(t<0||t>.83)return;
    const k=ease(0,.10,t),opacity=1-smooth(.19,.80,t);
    alpha(opacity,()=>at(x,y,1,1,-.53,()=>{
      const w=115+k*105;
      rect(-w,-w,w*2,w*2,radial(0,0,w,[[0,'#fffbdccf'],[.08,'#ffecaaac'],[.24,'#ffaf6092'],[.54,'#ff73333b'],[1,'#fc663600']]));
      at(0,0,.7+.3*k,.72+.28*k,0,()=>{
        draw('M-180 1 L-68 -3 L-38 -9 L-24 -8 L-43 -34 L-11 -16 L-18 -43 L-4 -25 L1 -71 L6 -22 L18 -35 L15 -13 L57 -35 L29 -11 L97 -16 L58 -5 L132 -2 L56 2 L25 8 L49 21 L17 14 L21 33 L9 22 L8 53 L1 24 L-13 38 L-11 18 L-43 32 L-23 12 L-71 16 L-47 6Z','#ffbd68');
        draw('M-158 1 L-48 -3 L-25 -6 L-34 -23 L-11 -10 L-9 -27 L0 -15 L2 -51 L7 -13 L16 -23 L13 -10 L45 -25 L23 -6 L81 -10 L49 -3 L108 -1 L36 3 L14 9 L32 17 L11 12 L9 32 L3 15 L-6 25 L-6 12 L-29 22 L-18 7 L-57 11 L-31 4Z','#fff9d4');
        inkLine(-201,1,209,-1,1.65,'#fffce3');inkLine(1,-78,2,55,1.2,'#fffce3');
      });
    }));
  }
  function waterWall(x,y,t,p){
    if(t<=0||t>2.65)return;const rise=ease(0,.53,t),fall=smooth(.55,2.35,t),width=80+340*rise+t*110;
    const h=(.025+.975*rise)*(1-.86*fall),life=1-smooth(1.39,2.61,t),ctx=g();
    alpha(life,()=>at(x,y,width/400,h*.74,0,()=>{
      const bank='M-429 1 Q-338 -12 -300 -32 Q-280 -45 -277 -63 Q-265 -57 -273 -38 Q-246 -53 -235 -83 Q-231 -74 -236 -58 Q-212 -70 -198 -109 Q-189 -132 -176 -144 Q-188 -115 -178 -104 Q-172 -91 -176 -79 Q-149 -86 -119 -125 Q-109 -138 -104 -156 Q-96 -133 -108 -111 Q-87 -119 -71 -141 Q-58 -164 -61 -185 Q-48 -174 -48 -153 Q-35 -173 -33 -218 Q-20 -210 -26 -177 Q-7 -205 -8 -233 Q6 -215 -2 -181 Q14 -191 20 -210 Q29 -195 17 -172 Q44 -195 52 -231 Q61 -210 49 -184 Q75 -199 89 -218 Q90 -200 78 -181 Q112 -194 129 -229 Q132 -214 123 -193 Q147 -202 171 -230 Q159 -200 143 -185 Q175 -188 202 -216 Q194 -195 175 -176 Q215 -174 241 -201 Q217 -171 190 -157 Q219 -160 243 -173 Q231 -150 205 -140 Q249 -145 271 -169 Q259 -142 236 -130 Q267 -129 292 -148 Q273 -120 246 -112 Q276 -113 289 -123 Q282 -105 259 -98 Q296 -100 326 -125 Q305 -97 279 -87 Q325 -86 345 -104 Q323 -77 296 -69 Q346 -70 376 -88 Q371 -68 338 -55 Q377 -57 409 -72 Q390 -49 353 -38 Q394 -39 443 -51 Q412 -30 376 -22 Q413 -22 464 -26 Q404 -4 308 3 Q197 8 86 6 Q-119 15 -278 8Z';
      draw(bank,grad(0,-224,0,15,[[0,p.foam],[.32,p.cliff[1]],[.64,p.water[1]],[1,p.water[2]]]));
      F.clip(bank,()=>{
        for(let j=0;j<18;j++){
          const xx=-368+j*45,hh=46+164*Math.max(0,1-Math.abs((xx-43)/403));
          at(xx,1,1,hh/142,0,()=>{
            draw('M-29 5 Q11 -9 35 -47 Q53 -77 71 -102 Q78 -116 81 -138 Q91 -118 79 -98 Q66 -76 59 -59 Q72 -70 79 -83 Q70 -56 49 -32 Q34 -11 6 3Z',j%3?p.water[1]:p.water[2]);
            draw('M-24 4 Q24 -15 48 -62 Q64 -92 75 -98 Q61 -71 59 -58 Q66 -61 74 -76 Q62 -43 43 -26 Q19 -2 -24 4Z',p.cliff[1]);
            line('M-6 0 Q26 -12 46 -48 M55 -67 Q70 -96 74 -112',p.shine,1.5);
          });
        }
        for(let i=0;i<177;i++){
        const xx=rand(i+699,-396,448),base=-181+85*Math.abs(xx)/365+rand(i+387,-32,61),ln=rand(i+832,12,99);
        inkLine(xx,base,xx-ln*.56,base+ln,rand(i+409,1.6,6.8),i%4?p.cliff[1]:p.foam,rand(i+446,-4,7));
      }});
      line(bank,p.shine,2.2);
      for(let j=0;j<54;j++){const xx=rand(j+999,-430,440),y0=rand(j+171,-6,12);inkLine(xx-17,y0,xx+rand(j+185,16,62),y0-1.2,rand(j+284,.6,2.3),j%3?p.shine:p.foam);}
      for(let i=0;i<77;i++){const xx=rand(i+226,-400,431),hh=185*(1-Math.min(.85,Math.abs(xx-32)/470)),fy=-hh-rand(i+823,13,65)*rise+fall*50;
        at(xx,fy,1,1,.43+Math.sin(i)*.37,()=>ellipse(0,0,rand(i+459,.8,2.9),rand(i+768,2.7,8.6),i%4?p.foam:p.cliff[1]));}
    }));
  }
  Object.assign(F,{pine,branch,haze,ledges,cloak,glazePortrait,ignition,brokenLightning,blastBill,whiteHeat,waterWall});
})(Film);