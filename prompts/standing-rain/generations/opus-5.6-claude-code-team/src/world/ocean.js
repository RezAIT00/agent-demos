import * as THREE from 'three';
// Storm sea: eight Gerstner swells on a camera-centred polar grid, per-pixel normals, crest foam, wind streaks, lit-through tops, and one rogue wave.
const W = [[128, 4.0, .10], [87, 2.9, -.32], [58, 2.0, .42], [37, 1.25, -.12], [23, .78, .75], [14.5, .47, -.62], [9.1, .28, .25], [5.7, .16, -.95]], S = .72, wind = Math.atan2(.48, -.87);
const wv = W.map(([l, a, d]) => { const k = 2 * Math.PI / l, th = wind + d; return { k, a, x: Math.cos(th), z: Math.sin(th), w: Math.sqrt(9.81 * k) * 1.06 }; });
const f = x => { const s = x.toFixed(5); return s.includes('.') ? s : s + '.'; };
// the rogue wave's cross-section, unbroken and fully curled: [metres behind the crest, height], back trough -> crest -> lip -> under the lip -> face -> front trough
const FLAT = [[70, 0], [52, 1.2], [36, 5], [23, 13.5], [12, 25], [5, 34], [0, 38], [-1.6, 37.4], [-2.8, 35.8], [-3.6, 34], [-4.2, 32.3], [-5, 30], [-6.2, 26], [-7.8, 20], [-9.8, 13.5], [-13, 7], [-19, 2.4], [-28, .4], [-38, 0]];
const CURL = [[70, 0], [52, 1.2], [36, 5], [23, 13.5], [12, 25], [4.5, 34.4], [-1.5, 38.4], [-7, 38.2], [-11.6, 35.4], [-14.4, 30.6], [-13.1, 32.4], [-9.6, 34.6], [-5.4, 33.6], [-1.6, 28.6], [0, 20.5], [-2.6, 11], [-10, 4], [-21, .8], [-34, 0]];
const vs2 = a => a.map(q => new THREE.Vector2(q[0], q[1]));
const WAVE = /* glsl */`uniform vec4 uRogue; uniform vec2 PF[19],PC[19];
vec2 cr(vec2 a,vec2 b,vec2 c,vec2 d,float t){ return .5*((2.*b)+(-a+c)*t+(2.*a-5.*b+4.*c-d)*t*t+(-a+3.*b-3.*c+d)*t*t*t); }
vec3 wave(float v,float z,out float rel){ float zz=(z+30.)/(z>-30.?30.:25.); float z2=zz*zz; float pk=exp(-z2*z2*z2),sh=(z+30.)/66.; sh*=sh; sh=.55*exp(-sh*sh*sh); float rag=.018*sin(z*.17+1.)+.015*sin(z*.41+2.+uTime*.3)+.012*sin(z*.93+uTime*.7+sin(z*.3))+.006*sin(z*2.3+uTime*1.3); float e=(pk+sh*(1.-pk))*(1.+rag); float x=v*18.; int i=int(min(floor(x),17.)); float t=x-float(i); int a=max(i-1,0),c=i+1,d=min(i+2,18); float cu=clamp(uRogue.z*(smoothstep(.55,.95,e)*1.05+rag*2.6),0.,1.);
 vec2 q=mix(cr(PF[a],PF[i],PF[c],PF[d],t),cr(PC[a],PC[i],PC[c],PC[d],t),cu); float tip=smoothstep(.30,.5,v)*smoothstep(.60,.5,v),t2=smoothstep(.44,.5,v)*smoothstep(.53,.5,v); q+=vec2(-1.,-.55)*cu*(tip*(.7*sin(z*.23+.4)+.35*sin(z*.71+uTime*.6))+t2*(.30*sin(z*1.7+2.*sin(z*.6)+uTime)+.20*sin(z*4.3+3.*sin(z*1.1))+.10*sin(z*9.7+2.*sin(z*2.3)))); rel=q.y/38.*e; return vec3(uRogue.x+q.x*mix(.55,1.,clamp(uRogue.y/30.,0.,1.))+4.*min(z2,1.8)+15.*smoothstep(-17.,-5.,z)+.9*sin(z*.13+.6),rel*uRogue.y,z); }`;
export function makeOcean(ctx, T, { sky, legs, flamePos }) {
  const { scene, L, uniforms: U, events } = ctx, rogue = { value: new THREE.Vector4(60, 0, 0, 0) }, Y = L.oceanY;
  // polar grid
  const rings = [], seg = 420; { let r = 0, d = .42; while (r < 3600) { rings.push(r); r += d; if (r > 34) d *= 1.034; } } const nr = rings.length, P = new Float32Array(nr * (seg + 1) * 3), I = new Uint32Array((nr - 1) * seg * 6); let q = 0; for (let i = 0; i < nr; i++) for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; P[q++] = Math.cos(a) * rings[i]; P[q++] = 0; P[q++] = Math.sin(a) * rings[i]; } q = 0; for (let i = 0; i < nr - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I[q++] = a; I[q++] = a + 1; I[q++] = b; I[q++] = a + 1; I[q++] = b + 1; I[q++] = b; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const lg = legs.slice(0, 14).map(l => new THREE.Vector3(...l)); while (lg.length < 14) lg.push(new THREE.Vector3(1e5, 1e5, 1));
  const disp = wv.map((v, i) => `{ float ph=dot(vec2(${f(v.x)},${f(v.z)}),p)*${f(v.k)}-uTime*${f(v.w)}; float A=${f(v.a)}*smoothstep(${f(W[i][0] * 62)},${f(W[i][0] * 22)},dist); d+=vec3(${f(-v.x * S)}*A*sin(ph),A*cos(ph),${f(-v.z * S)}*A*sin(ph)); }`).join('\n');
  const nrm = wv.map((v, i) => `{ float ph=dot(vec2(${f(v.x)},${f(v.z)}),p)*${f(v.k)}-uTime*${f(v.w)}; float A=${f(v.a * v.k)}*smoothstep(${f(W[i][0] * 62)},${f(W[i][0] * 22)},dist); float s=sin(ph),c=cos(ph); sl+=vec2(${f(v.x)},${f(v.z)})*A*s; J-=${f(S)}*A*c; J2-=${f(S)}*A*cos(ph+${f(.55 + i * .12)}); }`).join('\n');
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uLightning: U.uLightning, uLightningPos: U.uLightningPos, uFlare: U.uFlare, uCamPos: U.uCamPos, uRogue: rogue, PF: { value: vs2(FLAT) }, PC: { value: vs2(CURL) }, tNoise: { value: T.noise }, tNrm: { value: T.nrm }, tSky: { value: sky.cube }, uFire: { value: flamePos }, uLegs: { value: lg } },
    vertexShader: `uniform float uTime; uniform vec3 uCamPos; varying vec3 vW,vRN,vB; varying vec2 vP; varying float vR,vH,vV;
#ifdef WAVE
${WAVE}
#endif
    void main(){
#ifdef WAVE
 float rel,r2; float vv=position.x,z=position.z; vec3 a=wave(vv,z,rel),b=wave(min(vv+.004,1.),z,r2),b0=wave(max(vv-.004,0.),z,r2),c=wave(vv,z+.35,r2); vec2 p=a.xz; float dist=length(p-uCamPos.xz); vec3 d=vec3(0.); ${disp} float k=1.-smoothstep(0.,.45,rel*uRogue.y/38.); vec3 w=a+vec3(d.x,d.y,d.z)*k; w.y+=${f(Y)}-1.6*(1.-smoothstep(0.,.10,rel)); vB=normalize(b-b0+1e-5); vRN=normalize(cross(vB,c-a)); vR=rel; vV=vv; vH=d.y*k; vP=p; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
#else
 vec2 p=position.xz+uCamPos.xz; float dist=length(position.xz); vec3 d=vec3(0.); ${disp} vRN=vec3(0.,1.,0.); vB=vec3(0.); vV=0.; vR=0.; vH=d.y; d.y*=1.+1.1*smoothstep(260.,800.,dist); vP=p; vec3 w=vec3(p.x+d.x,${f(Y)}+d.y,p.y+d.z); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
#endif
 }`,
    fragmentShader: `precision highp float; uniform float uTime,uLightning,uFlare; uniform vec3 uLightningPos,uFire,uLegs[14]; uniform vec4 uRogue; uniform sampler2D tNoise,tNrm; uniform samplerCube tSky; varying vec3 vW,vRN,vB; varying vec2 vP; varying float vR,vH,vV;
    float ggx(vec3 n,vec3 h,float a){ float d=max(dot(n,h),0.); a*=a; float q=d*d*(a*a-1.)+1.; return a*a/(3.1416*q*q); }
    void main(){ vec2 p=vP; vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 sl=vec2(0.); float J=1.,J2=1.; ${nrm}
      vec2 wd=vec2(-.876,.483),wp=vec2(.483,.876); vec2 st=vec2(dot(p,wd),dot(p,wp));
      vec2 r1=texture2D(tNrm,vW.xz*.045+wd*uTime*.05).xy*2.-1.,r2=texture2D(tNrm,vW.zx*.17-wd*uTime*.12).xy*2.-1.,r3=texture2D(tNrm,vW.xz*.6+wd*uTime*.3).xy*2.-1.; float nf=smoothstep(900.,30.,dist);
      vec2 rip=(r1*.75+r2*.55*nf+r3*.30*smoothstep(70.,8.,dist)); vec3 N=normalize(vec3(sl.x*1.05+rip.x*.42,max(.25,1.-(1.-J)*.6),sl.y*1.05+rip.y*.42));
      
#ifdef WAVE
      vec3 wn=normalize(vRN); if(dot(wn,V)<0.) wn=-wn; vec3 Tz=normalize(cross(wn,normalize(vB))); float sv=vV*95.; vec2 q1=texture2D(tNrm,vec2(vW.z*.060,sv*.012-uTime*.03)).xy*2.-1.,q2=texture2D(tNrm,vec2(vW.z*.23,sv*.05-uTime*.10)).xy*2.-1.,q3=texture2D(tNrm,vec2(vW.z*.7,sv*.3-uTime*.4)).xy*2.-1.; vec2 qq=q1*.8+q2*.65+q3*.35; vec3 wN=normalize(wn+Tz*qq.x*.85+normalize(vB)*qq.y*.5); float rw=smoothstep(.0,.12,vR); N=normalize(mix(N,wN,rw));
#endif
      if(dot(N,V)<0.) N=normalize(N-1.02*dot(N,V)*V);
      // foam: torn crests, old foam dragged into streaks down the wind, collars at the legs
      vec2 sw=vec2(st.x*.018,st.y*.085)+rip*.012; float s1=texture2D(tNoise,sw+vec2(uTime*.003,0.)).g,s2=texture2D(tNoise,vec2(st.x*.05,st.y*.21)+.4).g,s3=texture2D(tNoise,vW.xz*.11+rip*.03).g,s4=texture2D(tNoise,vW.xz*.43).r;
      float lace=s3*.6+s4*.4; float crest=smoothstep(.70,.22,J); float old=smoothstep(1.02,.42,J2); float foam=crest*smoothstep(.95-crest*.8,1.05-crest*.55,lace+.25); foam+=old*smoothstep(.50,.82,s1*.6+s2*.45)*smoothstep(.28,.66,lace)*.95; foam+=smoothstep(.62,.95,s1*.7+s2*.35)*.42*lace;
#ifndef WAVE
      for(int i=0;i<14;i++){ float d=length(vW.xz-uLegs[i].xy)-uLegs[i].z; foam+=smoothstep(4.5+2.*s4,0.,d)*smoothstep(.25,.75,lace+.32*smoothstep(2.5,0.,d))*1.2; vec2 dw=vW.xz-uLegs[i].xy; float al=dot(dw,wd),ac=dot(dw,wp); foam+=smoothstep(20.,2.,al)*step(0.,al)*smoothstep(2.6,.2,abs(ac+(s3-.5)*3.))*smoothstep(.4,.75,lace)*.7; }
#endif
      
#ifdef WAVE
      float v1=texture2D(tNoise,vec2(vW.z*.040+q1.x*.02,sv*.016-uTime*.03)).r,v2=texture2D(tNoise,vec2(vW.z*.11+q2.x*.012,sv*.045-uTime*.09)).r,v3=texture2D(tNoise,vec2(vW.z*.05,sv*.006-uTime*.02)).a,v4=texture2D(tNoise,vec2(vW.z*.33,sv*.13-uTime*.2)).g; float v5=texture2D(tNoise,vec2(vW.z*.53+q1.y*.16+q2.x*.07,sv*.21+q1.x*.10-uTime*.3)).r,v6=texture2D(tNoise,vec2(vW.z*1.07+q2.y*.22+q1.x*.31,sv*.43+vW.z*.19+q2.x*.2-uTime*.5)).r; lace=mix(lace,v5*.55+v6*.45,rw); float vein=smoothstep(.05,.0,abs(v1-.5))*.8+smoothstep(.045,0.,abs(v2-.5))*.6; float front=smoothstep(.50,.60,vV),tipf=smoothstep(.36,.47,vV)*smoothstep(.60,.51,vV);
      float tb=smoothstep(.030,.0,abs(vV-.5))*uRogue.z; if(tb>.02&&v5*.6+v6*.3+v2*.2<tb*.66) discard; if(dist<13.*uRogue.w*(v5*.8+v6*.5)) discard; foam*=1.-rw; float wf=vein*(.25+.55*v4)*smoothstep(.95,.35,vR)*rw; float tp=smoothstep(.435,.49,vV)*smoothstep(.55,.505,vV); wf+=tp*smoothstep(.2,.6,v4*.6+tp*.35)*uRogue.z+tipf*smoothstep(.60,.85,v4*.35+v3*.65)*.55; wf+=(1.-front)*smoothstep(.3,1.,vR)*smoothstep(.72,.98,v3*.8+v4*.3)*.35; wf+=front*smoothstep(.70,.95,v3*.8+v4*.3)*.45*smoothstep(.2,.8,vR); wf+=smoothstep(.16,.02,vR)*smoothstep(.3,.6,v4)*.9; wf=mix(wf,.55+.6*v4,uRogue.w*smoothstep(.12,.40,vR)); wf+=smoothstep(.33,.40,vV)*smoothstep(.47,.41,vV)*smoothstep(.55,.85,vR)*(.35+.6*v3); foam+=smoothstep(.22,.95,wf*.95+(v5-.5)*.75+(v6-.5)*.4)*min(1.,wf*3.);
#endif
      // far field: rolling whitecaps on the big crests, sampled sharp because the view is almost flat to the water
      float far=smoothstep(110.,420.,dist); float w1=texture2D(tNoise,st*vec2(.0042,.0105)+vec2(uTime*.004,0.),-3.).g,w2=texture2D(tNoise,st*vec2(.013,.034)+vec2(uTime*.007,.3),-3.).r; float cap=smoothstep(.8,5.5,vH+(w2-.5)*4.); float vf=smoothstep(350.,800.,dist); foam+=far*cap*smoothstep(.46-.045*vf,.66-.05*vf,w1*.6+w2*.45)*1.1; lace=mix(lace,max(lace,.85),far);
      foam=clamp(foam,0.,1.);
      float ndv=clamp(dot(N,V),0.,1.); float F=.02+.98*pow(1.-ndv,5.)*mix(1.,.62,smoothstep(50.,600.,dist)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.02; vec3 refl=textureCube(tSky,R,mix(1.2,3.2,smoothstep(40.,900.,dist))).rgb;
      vec3 Lf=uFire-vW; float df=length(Lf); Lf/=df; vec3 Ll=normalize(uLightningPos-vW); float Ef=22000./(df*df)*uFlare; vec3 fc=vec3(1.,.225,.034);
      float ro=mix(.17,.32,smoothstep(20.,500.,dist)); vec3 spec=fc*Ef*ggx(N,normalize(Lf+V),ro)*.045*max(dot(N,Lf),0.)*min(1.,F*12.+.35); spec+=vec3(.6,.75,1.)*uLightning*ggx(N,normalize(Ll+V),.26)*.5;
      // light through the thin tops
      float hgt=clamp((vH+3.)/9.5,0.,1.35); float thin=pow(hgt,1.6)*(.35+.65*(1.-ndv)); float bf=pow(max(dot(-V,normalize(Lf+N*.35)),0.),2.5),bl=pow(max(dot(-V,normalize(Ll+N*.35)),0.),2.); vec3 teal=vec3(.018,.30,.265);
      vec3 body=vec3(.0022,.013,.016)+vec3(.005,.056,.058)*hgt*hgt; body+=teal*thin*(.055+Ef*.085*(bf+.10)+uLightning*(1.6*bl+.28)); 
#ifdef WAVE
      float up2=smoothstep(.10,1.,vR),tk=.45+.75*v1+.35*(v4-.5); float bk=pow(max(dot(-V,Lf),0.),1.5); body=mix(body,vec3(.003,.020,.024),rw); float dk=smoothstep(.25,.85,v3*.6+v1*.5); body+=rw*(vec3(.007,.066,.074)*up2*up2*.5*tk+mix(vec3(.012,.19,.185),vec3(.06,.25,.20),pow(up2,3.)*.7)*pow(up2,3.6)*tk*(.2+1.1*dk)*(.05+Ef*(.02+.20*bk))+teal*up2*tk*uLightning*1.3);
#endif
      body+=fc*Ef*.0035*max(dot(N,Lf),0.); body*=1.-F;
      vec3 col=body+refl*F+spec; float nf2=max(dot(N,Lf),0.)*.85+.10; vec3 fcL=vec3(.12,.18,.19)*1.75+vec3(1.,.40,.15)*Ef*.15*nf2+vec3(.6,.75,1.)*uLightning*2.; col*=mix(1.,.45+1.25*smoothstep(-5.,6.,vH),far*.9); col=mix(col,fcL*(.42+.58*lace)*(1.+.9*far+.5*vf),foam*.92);
      vec3 hz=textureCube(tSky,normalize(vec3(-V.x,.035,-V.z)),1.5).rgb; col=mix(col,hz,1.-exp(-pow(dist/2100.,1.5)));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'ocean'; scene.add(o);
  const nz = 440, nv = 190, wp = new Float32Array((nz + 1) * (nv + 1) * 3), wi = []; q = 0; for (let i = 0; i <= nz; i++) for (let j = 0; j <= nv; j++) { wp[q++] = j / nv; wp[q++] = 0; wp[q++] = -112 + 160 * i / nz; } for (let i = 0; i < nz; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; wi.push(a, a + 1, b, a + 1, b + 1, b); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setIndex(wi); const wm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader }); wm.defines = { WAVE: 1 }; const wo = new THREE.Mesh(wg, wm); wo.frustumCulled = false; wo.name = 'rogue'; scene.add(wo);
  // height at a fixed world point: undo the horizontal shift with a few fixed-point steps
  function height(x, z) { const t = U.uTime.value; let px = x, pz = z, y = 0; for (let k = 0; k < 4; k++) { let dx = 0, dz = 0; y = 0; for (const v of wv) { const ph = (v.x * px + v.z * pz) * v.k - t * v.w, s = Math.sin(ph); dx -= v.x * S * v.a * s; dz -= v.z * S * v.a * s; y += v.a * Math.cos(ph); } px = x - dx; pz = z - dz; } const r = rogue.value; if (r.y > .01) { const zz = (pz + 30) / (pz > -30 ? 30 : 25), pk = Math.exp(-(zz ** 6)), e = pk + .55 * Math.exp(-(((pz + 30) / 66) ** 6)) * (1 - pk), d = px - r.x - 4 * Math.min(zz * zz, 1.8) - 15 * sm(-17, -5, pz), q = d > 0 ? 38 * Math.exp(-d * d / 480) : 38 * Math.exp(-d * d / 105); y = y * (1 - Math.min(1, q / 17)) + q / 38 * r.y * e; } return Y + y; }
  let rt = -1, broke = false, spr = 0, warm = 20; const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function rogueWave() { rt = 0; broke = false; }
  function update(dt) { wo.visible = rogue.value.y > .3 || warm-- > 0; if (rt < 0) return; rt += dt; const r = rogue.value, rise = sm(0, 2.6, rt), fall = sm(3.05, 4.7, rt); r.x = 64 - 47 * sm(-.8, 3.1, rt) - 22 * sm(2.9, 4.6, rt); r.y = 38 * rise * (1 - fall); r.z = sm(1.5, 2.95, rt) * (1 - .5 * sm(3.3, 4.2, rt)); r.w = sm(2.95, 3.5, rt); spr -= dt; if (rt > 1.7 && rt < 3.1 && spr < 0) { spr = .035; const z = -30 + (ctx.rand() - .5) * 34, zz = (z + 30) / 22; events.emit('splash', { pos: new THREE.Vector3(r.x - 13.5 * r.z + 6 * zz * zz, Y + r.y * (r.z > .5 ? .84 : .98), z), power: .7 + ctx.rand() * .8, fine: true }); }
    if (!broke && rt > 3) { for (let k = 0; k < 9; k++) events.emit('splash', { pos: new THREE.Vector3(3 - ctx.rand() * 5, 4.3, -15 - k * 2.2), power: 2 }); broke = true; events.emit('waveBreak', { pos: new THREE.Vector3(2, 6, -25), power: 1.6 }); ctx.shake(.9); } if (rt > 5) { rt = -1; r.set(60, 0, 0, 0); } }
  return { mesh: o, height, rogueWave, update, get wave() { return rt; } };
}
