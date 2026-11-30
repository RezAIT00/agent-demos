/* Timing and drawing for blade light, travelling air pressure, broken porcelain and water. */
(function(F){
  const {g,draw,line,seg,inkLine,poly,ellipse,rect,radial,at,save,alpha,rand,hash,mix,clamp,ease,smooth,TAU}=F;
  function maple(x,y,s,a,c){
    at(x,y,s,s,a,()=>{draw('M-1 1 L-10 -2 L-6 -3 L-12 -10 L-4 -7 L-4 -15 L0 -9 L3 -21 L5 -10 L8 -13 L7 -5 L17 -10 L12 -3 L16 -4 L8 2 L12 3 L2 5 L-2 11 L-1 5 L-8 6Z',c);line('M1 3 L4 -9 M1 3 L-5 -4 M1 3 L10 -3','#f7b978',.6);});
  }
  function drifting(t,name,amount=21,near=false){
    const tones=name==='jade'?['#a9504a','#b8584a','#c87d55','#6f4542']:['#c66d55','#c58b69','#e3ad77','#874747'];
    for(let i=0;i<amount;i++){
      let x=((rand(i+571,0,1800)+t*rand(i+395,25,72))%1840)-120;
      let y=rand(i+923,20,810)+Math.sin(t*rand(i+86,.7,1.4)+i)*rand(i+713,9,52);
      let scale=rand(i+883,.16,.57)*(near?2.3:1),a=t*rand(i+428,-1.8,1.8)+i;
      at(x,y,1,.37+Math.abs(Math.sin(a*.81))*.64,0,()=>maple(0,0,scale,a,tones[i%4]));
    }
  }
  function ripples(x,y,t,extent,p,scale=1){
    for(let i=0;i<7;i++){const z=(t*.37+i/7)%1,r=(17+z*extent)*scale;
      alpha((1-z)*.55,()=>{const c=g();c.strokeStyle=p;c.lineWidth=1+1.5*(1-z);c.beginPath();c.ellipse(x,y,r,r*.105,0,.06+i*.43,Math.PI*1.44+i*.4);c.stroke();});
    }
  }
  function shards(x,y,t,amount=100,scale=1,ink=false){
    if(t<=0)return;
    const col=ink?['#211c23','#494249','#0f1820','#60575a']:['#f8d7a0','#da976e','#ffefb9','#b45450','#402332'];
    for(let i=0;i<amount;i++){const delay=rand(i+15,0,.25),u=t-delay;if(u<=0)continue;
      let a=rand(i+327,-Math.PI,Math.PI);if(i%3===0)a=rand(i+119,-.85,.25);if(i%7===0)a=rand(i+441,-3.1,-2.27);
      const sp=rand(i+510,100,680),drag=(1-Math.exp(-u*1.65))/1.65;
      const xx=x+Math.cos(a)*sp*drag*scale, yy=y+Math.sin(a)*sp*drag*scale+u*u*rand(i+929,44,135)*scale;
      const sz=rand(i+735,1.1,6.6)*(i%13===0?2.2:1)*scale;const life=1-smooth(1.0,2.4,u);
      alpha(life,()=>at(xx,yy,1,1,a+u*rand(i+382,-8,8),()=>{
        const w=sz*(.22+Math.abs(Math.cos(u*4+i))*.78);
        poly([-sz,-w*.35,sz*.65,-w*.7,sz*1.65,-w*.14,sz*.58,w*.55,-sz*.53,w*.82],col[i%5],col[4],sz>.9?.75:.25);
        if(sz>2.7)poly([-sz,-w*.35,sz*.65,-w*.7,sz*1.65,-w*.14,sz*.25,-w*.07],col[2]);
      }));
    }
  }
  function actionLines(cx,cy,t,amount,color,intensity=1){
    const frame=Math.floor(t*15);alpha(intensity,()=>{
      for(let i=0;i<amount;i++){
        const a=rand(i+736,-Math.PI,Math.PI),length=rand(i+111,25,255),end=rand(i+199,470,1160)+rand((frame%4)*4+i,-13,13);
        const dx=Math.cos(a),dy=Math.sin(a)*.8;
        inkLine(cx+dx*(end-length),cy+dy*(end-length),cx+dx*end,cy+dy*end,rand(i+222,.7,8.9),color,rand(i+342,-2,2));
      }
    });
  }
  function burst(cx,cy,t,inverted=false){
    const c=inverted?['#181e24','#252025','#777163']:['#fff4bd','#ffc472','#f27144'];
    const u=clamp(t/.54),length=ease(0,.11,t),fade=1-smooth(.16,.62,t);
    alpha(fade,()=>{
      /* Uneven wedges collect along the blade's trajectory. */
      for(let i=0;i<49;i++){let ang=rand(i+3211,-Math.PI,Math.PI);if(i%3===0)ang=rand(i+1091,-.58,-.37);
        const dx=Math.cos(ang),dy=Math.sin(ang),ln=(rand(i+486,31,164)*(i%8===0?2.6:1))*(.36+.64*length),w=rand(i+180,.8,4.8),start=u*35*hash(i+221);
        const ex=cx+dx*ln,ey=cy+dy*ln,nx=-dy,ny=dx;
        poly([cx+dx*start,cy+dy*start,cx+dx*ln*.24+nx*w,cy+dy*ln*.24+ny*w,ex,ey,cx+dx*ln*.29-nx*w*.52,cy+dy*ln*.29-ny*w*.52],c[i%4===0?2:i%3===0?1:0]);
      }
      at(cx,cy,1,1,-.51,()=>{draw('M-164 -1 L-29 -4 L-15 -10 L-2 -6 L12 -48 L7 -9 L28 -14 L18 -6 L146 -2 L34 2 L11 8 L4 28 L2 11 L-10 14 L-7 6 L-47 8 L-30 3Z',c[0]);});
    });
  }
  function slash(cx,cy,t,ink=false){
    if(t<0||t>1.7)return;const k=ease(0,.44,t),fade=1-smooth(.43,1.52,t);
    const cols=ink?['#151a20','#474249','#a2998e']:['#fff3be','#ffc675','#ec6246'];
    alpha(fade,()=>at(cx,cy,1,1,0,()=>{
      const c=g();c.scale(.5+.5*k,.6+.4*k);
      draw('M-981 457 Q-762 510 -493 349 Q-280 217 -46 32 L-5 2 Q-247 212 -467 363 Q-705 534 -905 504 Q-754 490 -622 426 Q-843 517 -981 457Z',cols[2]);
      draw('M-966 472 Q-752 511 -492 353 Q-270 211 -14 6 Q-188 157 -450 338 Q-739 538 -966 484 Q-913 493 -871 490Z',cols[1]);
      draw('M-918 486 Q-713 493 -512 370 Q-263 216 4 -4 Q-259 225 -514 380 Q-741 514 -918 486Z',cols[0]);
      for(let i=0;i<11;i++){
        const yy=rand(i+42,-24,40),xx=rand(i+71,-28,46);
        save(()=>{c.translate(xx,yy);line('M-866 497 Q-648 493 -363 280',i%3?cols[2]:cols[0],rand(i+100,.6,2.4));});
      }
      /* Split entry and exit marks draw the eye through the struck cheek. */
      inkLine(-54,40,260,-164,6.1,cols[0],-4.5);inkLine(44,-25,442,-277,2.8,cols[1],-9);
    }));
  }
  function pressure(cx,cy,t){
    if(t<.09||t>2)return;for(let j=0;j<3;j++){
      const u=t-.09-j*.128;if(u<=0)continue;const r=58+445*u,opacity=(1-smooth(.38,1.6,u))*(.68-j*.13);
      alpha(opacity,()=>at(cx+u*92,cy-u*14,1,1,-.48,()=>{
        const c=g(),rx=r*.42,ry=r;
        for(let i=0;i<16;i++){const a=i/16*TAU+rand(i+83,-.1,.1),ext=rand(i+81,.10,.43);
          c.beginPath();c.ellipse(0,0,rx,ry,0,a,a+ext);c.strokeStyle=i%3===0?'#fff2bb':'#f3b079';c.lineWidth=rand(i+458,1.1,4.8)*(1-u*.45);c.stroke();
          if(i%3===0){c.beginPath();c.ellipse(-5,1,rx*.992,ry*.986,0,a,a+ext*.7);c.lineWidth=1;c.stroke();}}
      }));
    }
  }
  /* Hand-shaped water crowns and little hooked crests. The wall of displaced water
     travels out from the paired feet several frames after the blade has stopped. */
  function surf(x,y,s,t,p,flip=1){
    if(t<=0||t>3.5)return;const u=ease(0,.43,t),fall=smooth(.44,2.9,t),life=1-smooth(1.9,3.1,t);
    alpha(life,()=>at(x,y,s*flip*(.48+.58*u+.33*fall),s*(.025+.975*u)*(1-.79*fall),0,()=>{
      const body='M-152 3 Q-172 -4 -191 -8 Q-155 -13 -130 -7 Q-138 -27 -174 -43 Q-151 -43 -127 -32 Q-149 -62 -173 -92 Q-153 -85 -142 -74 Q-128 -126 -165 -162 Q-178 -173 -187 -163 Q-182 -189 -158 -178 Q-116 -159 -108 -103 Q-106 -129 -123 -151 Q-98 -141 -88 -107 Q-74 -57 -39 -41 Q-64 -74 -65 -101 Q-51 -77 -30 -69 Q-8 -59 9 -33 L30 -20 L25 -41 Q41 -24 65 -20 Q86 -16 122 -7 L150 -2 Q41 9 -20 7 Q-75 13 -152 3Z';
      draw(body,p.ridge[2],p.near,1.55);
      draw('M-191 -8 Q-155 -13 -130 -7 Q-142 -29 -169 -41 Q-135 -36 -116 -17 Q-116 -43 -143 -73 Q-118 -58 -101 -28 Q-109 -69 -125 -94 Q-115 -148 -158 -171 Q-178 -184 -187 -163 Q-182 -187 -160 -180 Q-116 -162 -108 -107 Q-106 -129 -122 -150 Q-103 -143 -91 -111 Q-82 -73 -63 -61 Q-48 -40 -21 -31 L-31 -49 Q-8 -23 17 -18 Q-60 -19 -99 -7Z',p.foam);
      draw('M-148 -161 Q-129 -144 -126 -123 L-129 -118 Q-133 -139 -148 -151 Q-161 -162 -171 -160 Q-168 -173 -148 -161Z',p.shine);
      line('M-146 -47 Q-117 -31 -111 -17 M-110 -80 Q-92 -41 -76 -34 M-58 -29 Q-36 -14 -4 -13 M-25 -72 Q-13 -53 -2 -48',p.foam,2.5);
      for(let i=0;i<15;i++){const xx=rand(i+249,-130,85),yy=rand(i+159,-14,2);inkLine(xx,yy,xx+rand(i+15,8,32),yy+1,1.3,p.foam);}
    }));
    for(let i=0;i<35;i++){const u=t-rand(i+631,0,.24);if(u<=0||u>1.85)continue;const vx=rand(i+116,-163,75),vy=rand(i+972,95,280),xx=x+vx*u*s*flip,yy=y+(-vy*u+129*u*u)*s;if(yy>y+1)continue;
      const d=rand(i+901,.7,3.9)*s;ellipse(xx,yy,d,d*(1.2+Math.abs(vy-258*u)/85),i%5?p.foam:p.shine,null,0,-.53*flip);}
  }
  function smoke(x,y,t,scale,p){
    if(t<0)return;const life=(1-smooth(.95,3.5,t))*smooth(0,.34,t);if(life<=0)return;
    alpha(life*.66,()=>at(x,y,scale,scale,0,()=>{
      for(let i=0;i<11;i++){const xx=(i-5)*22+Math.sin(i*3)*15,dy=(8+rand(i,2,15))*t,rad=rand(i+72,13,32)*(1+t*.31);
        at(xx*(1+t*.28),-dy-rad*.55,rad/34,rad/34,rand(i+146,-.55,.55),()=>{
          draw('M-37 19 Q-48 11 -40 1 Q-45 -9 -33 -15 Q-32 -25 -19 -24 Q-13 -39 2 -33 Q14 -36 20 -22 Q33 -25 37 -11 Q49 -6 43 7 L37 19Z',p.ridge[2]);
          line('M-37 0 Q-39 -10 -29 -13 Q-29 -24 -17 -21 Q-12 -32 0 -29 M13 -19 Q24 -23 30 -13',p.cliff[1],2.6);
        });
      }
    }));
  }
  Object.assign(F,{maple,drifting,ripples,shards,actionLines,burst,slash,pressure,surf,smoke});
})(Film);