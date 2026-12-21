import * as THREE from 'three';
import { rng, clamp, noise3, smooth } from '../../engine/util.js';
import { SUN } from './sky.js';

/* Midtown Manhattan, as it would be seen from a 17th floor rooftop near the Flatiron looking uptown.
 * Every building is a stack of tiers (real setbacks). Each tier is one instance of a moulded box: walls, cornice, coping,
 * parapet and sunken roof are geometry; bays, piers, reveals, sashes, blinds, rooms and glass are resolved per pixel with
 * exact ray/recess intersections, so every window has depth, its own shadow, its own blind and its own tilt of glass. */
export const AVE = 250, AVX = 27, STREET = 80, ST0 = -46, ROOFY = 62;

// ---------------------------------------------------------------- facade shader
export const FACADE = /* glsl */`
float sty(vec4 S){ return floor(S.x+.5); }
bool recess(inout vec2 q,vec2 c,vec2 h,float dep,vec2 r,out vec2 sn,out float k){ vec2 sr=vec2(r.x<0.?-1.:1.,r.y<0.?-1.:1.); vec2 m=(sr*h+c-q)/(r+1e-5*sr); float t=min(m.x,m.y); if(t>=dep){ q+=r*dep; k=dep; sn=vec2(0.); return true; } t=max(t,0.); q+=r*t; k=t; sn=m.x<m.y?vec2(-sr.x,0.):vec2(0.,-sr.y); return false; }
float sunIn(vec2 q,float k,vec2 c,vec2 h,vec2 ls){ vec2 e=q+ls*k; vec2 a=h-abs(e-c); return smoothstep(-.03,.03,min(a.x,a.y)); }
// what the glass mirrors below the skyline: the buildings across the street
vec3 cityMirror(vec3 p,vec3 R,vec3 sky,float seed){ float az=atan(R.z,R.x)*5.+seed*3.; float b=floor(az*1.7); float hp=.10+.55*h11(b+floor(seed*90.))*h11(b*3.7+1.)+.02; float el=R.y+.02; if(el>hp) return sky; float lit=sat(dot(normalize(vec3(-R.x,0.,-R.z)),uSunDir)*1.5+.3)*smoothstep(hp*.15,hp*.7,el); vec3 wall=mix(vec3(.16,.17,.23),vec3(1.5,.95,.5),lit)*mix(.6,1.15,h11(b*1.3+7.)); vec2 g=vec2(az*14.,el*60.); float w=step(.35,fract(g.x))*step(.4,fract(g.y)); return wall*(1.-.55*w)+sky*.10*w; }
void facade(inout Surf s,vec3 L,vec3 D,vec4 S,vec4 C,float seed,vec3 Nw,vec3 Tw){
  float side=abs(Nw.x)>.0?0.:0.; float W=abs(dot(Nw,vec3(0.)))<1.?D.x:D.x; float st=sty(S),flh=S.y,bayT=S.z; float y=L.y,u=L.x; W=D.x; // L.x along the face, D.x face width
  float nb=max(1.,floor(W/bayT+.5)); float bw=W/nb; float bi=floor(u/bw),fi=floor(y/flh); vec2 q=vec2(u-(bi+.5)*bw,y-(fi+.5)*flh); float fid=h13(vec3(bi,fi,seed*91.7)),fid2=h13(vec3(bi+57.,fi,seed*37.1));
  vec3 d=-s.V; float dn=max(dot(d,-Nw),.04); vec2 r=vec2(dot(d,Tw),d.y)/dn; float ln=max(dot(uSunDir,Nw),1e-3); vec2 ls=vec2(dot(uSunDir,Tw),uSunDir.y)/ln;
  float px=length(s.pos-uCam)*uView.z; float nearK=1.-smoothstep(.02,.09,px),far=smoothstep(.12,.9,px);
  vec3 base=C.rgb; float gr=tfbm(vec3(u,y*.35,seed*50.)*.06); float streak=tfbm(vec3(u*1.1,y*.05,seed*9.)); base*=.86+.22*gr-.16*C.w*smoothstep(0.,.8,streak); base*=mix(.72,1.,smoothstep(0.,14.,s.pos.y)); base*=.93+.14*h12(vec2(fi,seed*61.)); { float y0=s.pos.y-y; float dt=D.y-y; float dr=.5+.5*gn2(vec2(u*.9,seed*40.)); base*=1.-.26*C.w*exp(-dt/(1.5+5.*dr*dr))*(.35+.65*dr); if(y0>3.) base*=mix(.66,1.,smoothstep(0.,4.5,y)); } /* each floor its own tone, rain stains below the ledges, grime and shade where a tier stands on the setback */
  // masonry
  vec3 alb=base; float rough=.86; vec3 N=Nw; float ao=1.; vec3 em=vec3(0.); float sunv=1.; float glass=0.; float bump=0.;
  bool brick=st<.5||st>3.5&&st<4.5; if(brick&&nearK>0.){ vec2 bq=vec2(u/.215,y/.075); float row=floor(bq.y); bq.x+=.5*mod(row,2.); vec2 f=fract(bq); float m=smoothstep(.0,.06,f.x)*smoothstep(1.,.94,f.x)*smoothstep(0.,.14,f.y)*smoothstep(1.,.86,f.y); float bh=h12(vec2(floor(bq.x),row)+seed*100.); vec3 bc=base*(.72+.5*bh); alb=mix(alb,mix(base*1.25+.03,bc,m),nearK); bump+=m*.006*nearK; }
  else if(nearK>0.){ float jy=abs(fract(y/(flh*.5))-.5)*flh*.5; float jx=abs(fract(u/1.4+.5*mod(floor(y/(flh*.5)),2.))-.5)*1.4; float j=min(flh*.25-jy,.7-jx); alb*=mix(1.,smoothstep(0.,.012,j)*.25+.75,nearK); }
  if(bump>0.){ N=bumpN(Nw,s.pos,bump,1.); if(!(dot(N,N)>.5)) N=Nw; }
  // geometry of one bay per style: pier recess P(half width, depth), window half size W, depth
  vec2 pc=vec2(0.),ph=vec2(bw*.5-.0,flh),wc=vec2(0.,.05),wh; float pd=0.,wd=.22; float mull=0.; vec3 span=base*.8; float blindP=.65;
  if(st<.5){ wh=vec2(min(bw*.30,.62),flh*.29); wd=.24; }                                         // brick, double hung
  else if(st<1.5){ pd=.45; ph.x=bw*.5-max(.28,bw*.14); wh=vec2(ph.x-.10,flh*.30); wd=.18; span=mix(base*.45,vec3(.10,.10,.11),.35+.4*step(.5,fract(seed*7.))); wc.y=.12; mull=1.; } // limestone piers
  else if(st<2.5){ wh=vec2(bw*.5-.035,flh*.5-.04); wd=.05; blindP=.35; }                           // curtain wall
  else if(st<3.5){ wc.y=.1; wd=.18; if(bayT>4.5){ wc.y=0.; wh=vec2(bw*.5-.80,flh*.5-.80); wd=.55; } else if(fract(seed*7.31)>.30){ pd=.22; ph.x=bw*.5-mix(.16,.34,fract(seed*3.7)); wh=vec2(ph.x-.05,flh*mix(.25,.33,fract(seed*5.3))); span=mix(base*.62,vec3(.13,.135,.14),.55*step(.55,fract(seed*17.))); } else wh=vec2(bw*.5-.06,flh*.27); }                           // ribbon windows
  else if(st<4.5){ pd=.35; ph.x=bw*.5-.32; wh=vec2(ph.x-.12,flh*.36); wd=.3; span=base*.9; mull=1.; } // loft, cast iron
  else { pd=.12; ph.x=bw*.5-.05; wh=vec2(bw*.5-.09,flh*.36); wd=.10; span=vec3(.045,.036,.028); blindP=.4; }     // bronze and glass
  float nf=floor(D.y/flh),mp=15.+floor(fract(seed*41.)*9.); bool mech=st>.5&&D.y>52.&&fi>4.&&fi<nf-1.&&mod(fi+floor(seed*23.),mp)<(st>2.5?1.:2.); // plant floors: louvres instead of windows
  bool ground=s.pos.y<5.2&&fi<1.5; if(ground){ wh=vec2(bw*.42,flh*.40); wd=.5; pd=0.; }
  float depth=0.; vec2 sn; float k; bool open=true; ph.y=1e5; if(mech){ open=false; pd=0.; float lv=.5+.5*sin(y*TAU/.42); alb=mix(base*.55,vec3(.085,.085,.09),.62)*(.72+.45*mix(.5,lv,nearK)); alb*=1.-.45*step(bw*.5-.09,abs(q.x)); rough=.6; ao*=.75; }
  if(pd>0.&&!mech){ if(abs(q.x)<ph.x){ if(recess(q,vec2(0.),ph,pd,r,sn,k)){ depth=pd; alb=span*(.9+.2*gr); ao*=.45+.55*smoothstep(0.,pd*1.6,ph.x-abs(q.x)); sunv*=sunIn(q,pd,vec2(0.),ph,ls); if(st>.5&&st<1.5){ float rib=sin(q.x*TAU/.16); N=normalize(N+Tw*rib*.18*nearK); rough=.5; } } else { N=sn.x*Tw; alb=base*.95; ao*=.55+.45*(1.-k/pd); sunv*=sunIn(q,k,vec2(0.),ph,ls)*step(0.,dot(uSunDir,N)); open=false; } } else open=false; }
  if(open){ vec2 e=abs(q-wc)-wh; float edge=max(e.x,e.y);
    if(st<.5&&edge>0.){ // lintel and sill in stone
      float sill=step(abs(q.x-wc.x),wh.x+.12)*step(abs(q.y-(wc.y-wh.y-.07)),.07),lin=step(abs(q.x-wc.x),wh.x+.14)*step(abs(q.y-(wc.y+wh.y+.11)),.11); float tr=max(sill,lin*step(.35,fract(seed*13.))); alb=mix(alb,mix(vec3(.46,.42,.35),base*1.2,.2),tr); if(sill>0.) N=normalize(Nw+vec3(0.,.35,0.)); ao*=1.-.35*step(abs(q.x),wh.x+.1)*smoothstep(.5,0.,(wc.y-wh.y-.14)-q.y)*step(q.y,wc.y-wh.y-.14); }
    if(edge<0.){ vec2 q0=q; if(recess(q,wc,wh,wd,r,sn,k)){ // reached the glass plane
        vec2 g=(q-wc)/wh; sunv*=sunIn(q,wd+depth*.0,wc,wh,ls); vec2 a=wh-abs(q-wc); ao*=.5+.5*smoothstep(0.,wd*1.3,min(a.x,a.y));
        float fr=st>1.5&&st<2.5?.03:.055; float bar=min(a.x,a.y); if(st<.5) bar=min(bar,abs(q.y-wc.y)); if(mull>.5&&wh.x>.75) bar=min(bar,abs(abs(q.x)-wh.x*.34)); if(st>2.5&&st<3.5) bar=min(bar,abs(fract(q.x/1.1+.5)-.5)*1.1); if(ground) bar=min(bar,min(abs(q.x),abs(q.y-wh.y*.45)));
        float bw2=max(fr,px*.5); float fm=(1.-smoothstep(bw2*.7,bw2*1.3,bar))*min(1.,fr/(px*.5)+.2); vec3 frameC=st<.5?mix(vec3(.5,.48,.42),vec3(.07,.09,.08),step(.5,fract(seed*23.))):st>4.5?vec3(.05,.04,.03):st>3.5?vec3(.08,.12,.11):vec3(.16,.16,.17);
        // room behind the glass: 1-point parallax box, blind, curtain, lamp
        vec2 rh=vec2(bw*.5,flh*.45); float rdp=mix(3.,6.5,fid2); vec2 qr=q; vec2 rs; float rk; bool bk=recess(qr,vec2(0.),rh+.3,rdp,r,rs,rk); float on=step(.91-.04*step(1.5,st),fid); vec3 wallc=mix(vec3(.55,.5,.42),vec3(.5,.55,.6),fid2); vec3 lampC=mix(vec3(1.,.62,.28),vec3(1.,.82,.58),fract(fid*17.)); float lampA=on*(.45+1.1*fract(fid*31.))*mix(1.,.5,far); float sh=bk?.55:(rs.y<0.?1.2:(rs.y>0.?.35:.75)); vec3 room=wallc*(lampC*lampA*sh*(.5+.5*exp(-length(qr-vec2(0.,rh.y*.6))*.5))+vec3(.035,.04,.05)*(1.-rk/rdp*.6)); if(bk){ float f1=step(abs(qr.x-(fid-.5)*bw*.8),.5)*step(qr.y,-.1+fid2*.8); room*=1.-.6*f1; }
        float by=wc.y+wh.y-2.*wh.y*(fid2<blindP?fract(fid*53.)*fract(fid*53.)*.95:0.); float blind=mix(smoothstep(-.01,.01,q.y-by),.30,far*.65); float slat=.85+.15*sin(q.y*TAU/.05)*nearK; vec3 bc=mix(vec3(.66,.62,.54),vec3(.75,.75,.74),fract(seed*5.+fid))*slat; vec3 blindL=bc*(lampC*lampA*.35+uSunCol*sat(dot(uSunDir,Nw))*sunv*.09+irr(Nw)*.35); room=mix(room,blindL,blind*.96);
        if(ground){ room=mix(room,vec3(1.,.72,.4)*(.5+1.4*h11(bi+seed*40.))*(.4+.6*step(.3,h12(floor(qr*2.5)))),.75*step(.25,fid2)); }
        // glass: slight tilt and waviness of every pane
        vec2 pane=vec2(bi,fi+(st<.5?step(wc.y,q.y)*.5:0.)); vec2 tl=(h22(pane+seed*77.)-.5)*(st>1.5&&st<2.5?.019:.048)+(vec2(tn(vec3(q*1.1,fid*40.)).r,tn(vec3(q*1.1,fid*40.+9.)).r)-.5)*(st>1.5&&st<2.5?.018:.05); tl*=mix(1.,.30,far); if(st>1.5&&st<2.5){ float f3=smoothstep(.06,.26,px); tl*=mix(1.,.22,f3); tl+=(vec2(tn(vec3(u*.028,y*.020,seed*30.)).r,tn(vec3(u*.028+5.,y*.020,seed*30.+4.)).r)-.5)*.040*f3; } /* from far the panes are one slightly warped mirror, not confetti */ vec3 gN=normalize(Nw+Tw*tl.x+vec3(0.,tl.y,0.)); float nv=max(dot(gN,s.V),.05); float F=.045+.955*pow(1.-nv,5.); if(st>1.5&&st<2.5) F=mix(F,1.,.22+.16*fract(seed*3.)); else if(st>4.5) F=mix(F,1.,.14); else F=mix(F,1.,.05); vec3 Rf=reflect(-s.V,gN); vec3 rc=cityMirror(s.pos,Rf,envSpec(Rf,.06),seed+floor(bi*.2)); vec3 tint=st>1.5&&st<2.5?mix(vec3(.55,.8,.82),vec3(.6,.7,.9),fract(seed*11.)):vec3(.9,.95,.93); if(st>4.5) tint=vec3(.75,.55,.35);
        float spandrel=0.; if(st>1.5&&st<2.5) spandrel=step(q.y,-flh*.5+flh*.24); room=mix(room,vec3(.03,.045,.055)*irr(Nw)*3.,spandrel);
        em=mix(room*tint*(1.-F)+rc*F,vec3(0.),fm); glass=1.-fm; alb=mix(vec3(.0),frameC,fm); rough=mix(.05,.5,fm); N=mix(gN,Nw,fm);
        // sun glint from the pane itself
        float gd=pow(max(dot(reflect(-uSunDir,gN),s.V),0.),2600.); em+=uSunCol*gd*60.*F*sunv*glass;
      } else { N=sn.x!=0.?sn.x*Tw:vec3(0.,sn.y,0.); alb=mix(base,vec3(.5,.47,.4),.3)*.9; ao*=.5+.5*(1.-k/wd); sunv*=sunIn(q,k,wc,wh,ls)*step(0.,dot(uSunDir,N)); if(sn.y<0.) ao*=.7; } } }
  // awnings and shop fronts stay plain shapes of colour
  if(ground&&s.pos.y>3.9){ vec3 aw=hsv(h11(floor(u/ (bw*2.))+seed*33.),.55,.35); alb=mix(alb,aw,step(.4,h11(floor(u/(bw*2.))+seed*71.))*(1.-glass)); }
  s.albedo=alb; s.rough=rough; s.N=normalize(N); s.ao*=ao; s.emit+=em; s.spec=mix(.04,.0,glass); gSun=sunv; gGlass=glass;
}`;

// ---------------------------------------------------------------- moulded box: rings of (inset flag, level)
function towerGeometry() { // position.xz = corner sign, position.y = ring id; uv = (edge parameter, ring)
  const p = [], uv = [], n = [], ix = []; const ring = 9; const faces = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]]; let v = 0;
  // sides: for each face two corners per ring, so normals stay sharp at corners
  for (const f of faces) { const t = [f[2], 0, -f[0]]; for (let r = 0; r < ring; r++) for (const e of [-1, 1]) { p.push(f[0] + t[0] * e, r, f[2] + t[2] * e); n.push(...f); uv.push(e * .5 + .5, r); } for (let r = 0; r < ring - 1; r++) { const a = v + r * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } v += ring * 2; }
  // roof plane
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { p.push(x, 8, z); n.push(0, 1, 0); uv.push(x * .5 + .5, 20); } ix.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}

export function makeLayout() { // deterministic list of tiers, plus roofs for clutter
  const R = rng(11), T = [], roofs = [], lots = []; const sunAz = Math.atan2(SUN[0], -SUN[2]);
  const pal = { 0: [[.38, .16, .10], [.30, .13, .09], [.46, .27, .17], [.50, .38, .26], [.26, .12, .10], [.42, .22, .15]], 1: [[.60, .50, .31], [.64, .55, .36], [.52, .42, .25], [.58, .46, .27]], 2: [[.10, .13, .15]], 3: [[.62, .57, .46], [.45, .42, .36], [.54, .46, .31]], 4: [[.57, .51, .36], [.36, .30, .24], [.50, .36, .26], [.30, .32, .33]], 5: [[.05, .04, .03], [.04, .045, .05]] };
  const tier = (x, y0, z, w, h, d, st, seed, col, o = {}) => { T.push({ x, y0, z, w, h, d, st, seed, col, fl: o.fl || [3.1, 3.7, 3.9, 3.4, 4.2, 3.8][st], bay: o.bay || [2.1, 1.9, 1.55, 3.3, 2.9, 1.5][st], cor: o.cor ?? [.45, .15, 0, 0, .7, 0][st], age: o.age ?? R.range(.3, 1), yaw: o.yaw || 0 }); };
  const building = (x, z, w, d, h, st, o = {}) => { const seed = R(), col = R.pick(pal[st]).map(c => c * R.range(.85, 1.15)); let y = 0, cw = w, cd = d, cx = x, cz = z; const big = h > 70 && st !== 2 && st !== 5 && st !== 3; if (!big) { tier(cx, 0, cz, cw, h, cd, st, seed, col, o); if (h > 60 && R() < .6) { const ph = R.range(5, 11); tier(cx, h, cz, cw * R.range(.4, .7), ph, cd * R.range(.4, .7), 3, seed + .1, col.map(c => c * .8), { ...o, cor: 0 }); } roofs.push({ x: cx, z: cz, y: h, w: cw, d: cd, st, seed }); return; }
    const n = R.int(3, 6); let left = h; const fr = [R.range(.28, .42)]; for (let i = 1; i < n; i++) fr.push(R.range(.08, .28)); const sum = fr.reduce((a, b) => a + b, 0); for (let i = 0; i < n; i++) { const th = Math.round(h * fr[i] / sum / 3.7) * 3.7; tier(cx, y, cz, cw, th, cd, st, seed, col, o); roofs.push({ x: cx, z: cz, y: y + th, w: cw, d: cd, st, seed, ring: i < n - 1 ? [cw, cd] : null }); y += th; const k = R.range(.74, .9); cx += (R() - .5) * cw * (1 - k) * .6; cz += (R() - .5) * cd * (1 - k) * .6; cw *= k; cd *= R.range(.74, .92); if (cw < 8 || cd < 8) break; }
    if (R() < .5) tier(cx, y, cz, cw * .6, R.range(6, 14), cd * .6, st, seed, col, { ...o, cor: .1 }); };
  // keep-outs: our own building, the landmarks, the sun corridor to the roof
  const marks = [{ x: 205, z: -760, r: 75, k: 'empire' }, { x: -330, z: -980, r: 48, k: 'chrysler' }];
  const cap = (x, z) => { const dx = x, dz = z, dist = Math.hypot(dx, dz), az = Math.atan2(dx, -dz); let da = Math.abs(az - sunAz); da = Math.min(da, Math.PI * 2 - da); let c = 1e3; if (da < .55) c = Math.min(c, 56 + dist * .075); else if (da < .8) c = Math.min(c, 70 + dist * .16); // the line of sight up the avenue to the zipper
    const fa = Math.abs(az); if (dz < 0 && fa < .10 && dist < 1700) c = Math.min(c, 40 + dist * .045); else if (dz < 0 && fa < .42 && dist < 420) c = Math.min(c, 46 + dist * .10); if (dist < 75) c = Math.min(c, 52); return c; };
  for (let a = -7; a <= 6; a++) for (let b = -3; b < 35; b++) {
    const x0 = AVX + a * AVE + 15.5, x1 = AVX + (a + 1) * AVE - 15.5, z1 = ST0 - b * STREET - 9, z0 = z1 - STREET + 18; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dist = Math.hypot(cx, cz); if (dist > 2760 || dist > 1780 && Math.abs(cx) > -cz * .72) continue; if (cz > 60 && dist > 520) continue; if (Math.abs(cx) > 1300 && cz > -900) continue;
    const mid = Math.exp(-(((cz + 900) / 520) ** 2)) * Math.exp(-((cx / 900) ** 2)); // the midtown massif
    for (const row of [0, 1]) { let x = x0; while (x < x1 - 7) { let w = Math.min(x1 - x, R() < .25 ? R.range(28, 62) : R.range(8, 24)); if (x1 - x - w < 8) w = x1 - x; const z = row ? z0 + 15.4 : z1 - 15.4, d = R.range(27, 30.6); const px = x + w / 2; x += w;
      const own = px > -30 && px < 13 && z > -12 && z < 40; if (own) continue; if (marks.some(m => Math.hypot(px - m.x, z - m.z) < m.r)) continue; const tall = R() < .10 + .42 * mid; let h = tall ? R.range(85, 130 + 170 * mid) : R.range(16, 34) + R() * R() * 42 + 34 * mid; if (w < 14) h = Math.min(h, R.range(15, 48)); h = Math.min(h, cap(px, z) * R.range(.82, 1)); h = Math.max(h, 12);
      let st; if (h > 95) st = R.pick([1, 1, 1, 2, 2, 5, 3]); else if (w < 16) st = R.pick([0, 0, 0, 4]); else st = R.pick([0, 0, 4, 1, 3, 4, 2]); const gz = row ? z0 + d / 2 : z1 - d / 2; building(px, gz, w - .0, d, h, st); lots.push({ x: px, z: gz, w, d, h, st }); } }
  }
  tier(-8.5, 0, 18.4, 42, 61.2, 41, 0, .43, [.33, .145, .095], { cor: 0 }); landmarks(tier, marks, roofs);
  return { T, roofs, lots, marks };
}
function landmarks(tier, marks, roofs) {
  const L = [.64, .545, .335]; // Indiana limestone
  { const { x, z } = marks[0]; const S = [[129, 57, 24], [110, 52, 62], [98, 46, 24], [84, 43, 28], [66, 41, 182], [56, 36, 14], [46, 31, 14]]; let y = 0; for (const [w, d, h] of S) { tier(x, y, z, w, h, d, 1, .317, L, { bay: 2.85, fl: 3.66, cor: .12, age: .35 }); y += h; } roofs.push({ x, z, y: 86, w: 110, d: 52, st: 1, seed: .3, ring: [110, 52] }); marks[0].top = y; }
  { const { x, z } = marks[1]; const S = [[62, 60, 54], [52, 50, 32], [44, 42, 20], [33, 33, 106], [30, 30, 12]]; let y = 0; for (const [w, d, h] of S) { tier(x, y, z, w, h, d, 1, .713, [.66, .62, .52], { bay: 2.5, fl: 3.6, cor: .1, age: .3 }); y += h; } marks[1].top = y; }
  // slender residential tower and two slabs, for a recognisable midtown profile
  tier(70, 0, -1420, 28, 400, 28, 3, .55, [.72, .69, .60], { bay: 9.3 / 2, fl: 4.7, cor: 0, age: .1 });
  tier(-120, 0, -1250, 92, 238, 36, 3, .21, [.57, .50, .34], { bay: 2.2, fl: 3.9, cor: 0, age: .4 });
  tier(330, 0, -1180, 60, 210, 44, 5, .81, [.05, .04, .03], {}); tier(-560, 0, -1120, 48, 245, 48, 2, .37, [.1, .13, .15], {}); tier(-470, 0, -760, 40, 190, 46, 2, .62, [.1, .13, .15], {});
}

export function buildCity(E, W) {
  const lay = makeLayout(), T = lay.T, n = T.length; const A = { iP: new Float32Array(n * 4), iD: new Float32Array(n * 4), iS: new Float32Array(n * 4), iC: new Float32Array(n * 4) };
  // chunk by distance ring / cell for culling
  const cells = new Map(); T.forEach(t => { const k = `${Math.floor((t.x + 1500) / 420)},${Math.floor((t.z + 2000) / 420)}`; (cells.get(k) || cells.set(k, []).get(k)).push(t); });
  const base = towerGeometry(); const mat = W.material({ name: 'facade', attribs: 'in vec4 iP; in vec4 iD; in vec4 iS; in vec4 iC;', varyings: ['vec3 vL', 'flat vec4 vDm', 'flat vec4 vS', 'flat vec4 vC', 'flat vec3 vFN', 'float vRing'], defines: { SUN_MOD: 1 },
    common: 'float gSun=1.,gGlass=0.; vec3 sunMod(vec3 p,vec3 n){ return vec3(gSun)*(1.-gGlass); }\n#ifndef VERT\n' + FACADE + '\n#endif\n',
    vert: /* glsl */`void vert(inout vec3 p,inout vec3 n){ vec2 sg=p.xz; float r=p.y; float h=iD.y,c=iS.w; float ch=c>0.?1.1+c*1.2:.0; float y,o; // profile: wall, cornice (bed mould, soffit, corona), coping, inner parapet, roof
      if(r<.5){ y=0.; o=0.; } else if(r<1.5){ y=h-ch; o=0.; } else if(r<2.5){ y=h-ch*.62; o=c*.30; } else if(r<3.5){ y=h-ch*.55; o=c; } else if(r<4.5){ y=h-ch*.18; o=c*1.08; } else if(r<5.5){ y=h-ch*.12; o=c*.45; } else if(r<6.5){ y=h; o=c*.4+.04; } else if(r<7.5){ y=h; o=-.38; } else { y=h-1.05; o=-.38; }
      vec3 q=vec3(sg.x*(iD.x*.5+o),y,sg.y*(iD.z*.5+o)); vFN=n; vRing=r; bool zf=abs(n.z)>.5; float fw=zf?iD.x:iD.z; vL=vec3((uv.x-.5)*(fw+2.*o)+fw*.5,y,o); if(n.y>.5) vL=vec3(q.x,y,q.z); vDm=vec4(fw,h,h-ch,iD.w); vS=iS; vC=iC; p=q+iP.xyz; }`,
    surf: /* glsl */`void surf(inout Surf s,vec2 uv){ vec3 Nw=vFN; gSun=1.; gGlass=0.;
      if(Nw.y>.5){ // roof: gravel, tar seams, ponding stains, duckboards
        vec2 q=s.pos.xz; float n1=tfbm(vec3(q*.35,vDm.w*9.)),n2=gn2(q*9.); vec3 tar=mix(vec3(.10,.10,.11),vec3(.34,.32,.29),smoothstep(.2,.8,fract(vDm.w*17.))); float seam=smoothstep(.06,.02,abs(fract(q.x/1.0+.02*n1)-.5)*1.0); s.albedo=tar*(.8+.35*n1+.18*n2)*(1.-.25*seam); s.albedo=mix(s.albedo,vec3(.05,.055,.06),smoothstep(.25,.5,tfbm(vec3(q*.12,3.+vDm.w)))*.7); s.rough=.9; vec2 ed=vDm.xy*0.+vec2(1.); s.ao=.9; return; }
      vec3 Tw=normalize(vec3(Nw.z,0.,-Nw.x)); s.N=Nw; if(vRing>1.02||vL.y>vDm.z){ // cornice and coping: stone or painted metal, with dentils
        vec3 b=mix(vC.rgb,vec3(.5,.47,.4),.35); float dt=step(.45,fract(vL.x/.42)); float lo=step(vL.y,vDm.y-.9); s.albedo=b*(.85+.2*tfbm(s.pos*.5))*(1.-.35*dt*lo*step(.2,vS.w)); s.rough=.8; s.N=normalize(vN)*gFace; s.N=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(s.N,s.V)<0.) s.N=-s.N; s.ao=mix(1.,.6,lo); return; }
      facade(s,vL,vec3(vDm.x,vDm.y,0.),vS,vC,vDm.w,Nw,Tw); }` });
  for (const list of cells.values()) { const g = new THREE.InstancedBufferGeometry(); g.setIndex(base.index); for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, base.attributes[a]); const m = list.length, p = new Float32Array(m * 4), d = new Float32Array(m * 4), s = new Float32Array(m * 4), c = new Float32Array(m * 4); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; list.forEach((t, i) => { p.set([t.x, t.y0, t.z, t.yaw], i * 4); d.set([t.w, t.h, t.d, t.seed], i * 4); s.set([t.st, t.fl, t.bay, t.cor], i * 4); c.set([...t.col, t.age], i * 4); lo = [Math.min(lo[0], t.x - t.w), 0, Math.min(lo[2], t.z - t.d)]; hi = [Math.max(hi[0], t.x + t.w), Math.max(hi[1], t.y0 + t.h), Math.max(hi[2], t.z + t.d)]; }); for (const [k, a] of [['iP', p], ['iD', d], ['iS', s], ['iC', c]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = m; const C = [(lo[0] + hi[0]) / 2, hi[1] / 2, (lo[2] + hi[2]) / 2]; W.add({ geometry: g, material: mat, bounds: [...C, Math.hypot(hi[0] - C[0], hi[1] - C[1], hi[2] - C[2]) + 2] }); }
  buildStreet(E, W);
  return lay;
}

function buildStreet(E, W) {
  const g = new THREE.PlaneGeometry(7600, 7600); g.rotateX(-Math.PI / 2); W.add({ geometry: g, shadow: false, material: W.material({ name: 'street', shadow: false, surf: /* glsl */`
void surf(inout Surf s,vec2 uv){ vec2 p=s.pos.xz; float ax=mod(p.x-${AVX.toFixed(1)}+${AVE / 2}.,${AVE}.)-${AVE / 2}.; float sz=mod(p.y-(${ST0.toFixed(1)})+${STREET / 2}.,${STREET}.)-${STREET / 2}.; bool av=abs(ax)<9.6,stt=abs(sz)<5.2; bool road=av||stt; float n=tfbm(vec3(p*.22,1.)),f=gn2(p*7.);
  vec3 asph=vec3(.055,.056,.062)*(1.+.45*n+.25*f); asph=mix(asph,vec3(.035),smoothstep(.3,.55,tfbm(vec3(p*.05,7.)))*.5); vec3 walk=vec3(.34,.33,.31)*(.9+.2*n+.1*f); vec2 jt=abs(fract(p/1.52)-.5)*1.52; walk*=mix(1.,.72,step(.735,max(jt.x,jt.y)));
  s.albedo=road?asph:walk; s.rough=road?.62+.2*n:.85; float curb=min(abs(abs(ax)-9.6),abs(abs(sz)-5.2)); if(!road) s.albedo=mix(s.albedo,vec3(.42,.41,.39),step(min(abs(ax)-9.6,1e3),.18)*step(0.,abs(ax)-9.6));
  if(av&&!stt){ float lane=abs(fract((ax+9.6)/3.2)-.5)*3.2; float dash=step(fract(p.y/12.),.28); float ln=step(1.52,lane)*dash*step(abs(ax),8.); float cw=step(abs(abs(sz)-8.),1.6)*step(fract(p.x/1.2),.5); float stopL=step(abs(abs(sz)-11.2),.25); float wear=.55+.45*smoothstep(-.2,.3,n+.4*f); s.albedo=mix(s.albedo,vec3(.62,.61,.57),max(max(ln,cw),stopL)*wear); float bus=step(6.4,ax); s.albedo=mix(s.albedo,s.albedo*vec3(1.7,.75,.6),bus*.6); }
  if(stt&&!av){ float cw=step(abs(abs(ax)-12.2),1.6)*step(fract(p.y/1.2),.5); s.albedo=mix(s.albedo,vec3(.6,.59,.56),cw*(.6+.4*n)); }
  vec2 mh=vec2(ax-1.7,mod(p.y,37.)-18.); float md=length(mh); if(md<.42) { s.albedo=vec3(.07)*(1.+.4*step(.5,fract(atan(mh.y,mh.x)*3.))); s.metal=.6; s.rough=.45; }
  s.N=normalize(s.N+vec3(gn2(p*13.),0.,gn2(p*13.+5.))*.05); }` }) });
}
