import * as THREE from 'three';
import { clamp } from '../../engine/util.js';
// Terrain of world 2 after Erg Chebbi (Merzouga, Morocco): a seif crest 60 m above its flats, slip faces at the angle of repose,
// barchanoid ridges around it and star dunes on the horizon. Heights are baked on the GPU and read back for placing things.
export const DU0 = -160, DL = 500, DV = 56, ZC = -520;          // zipper start (z), length, sheet half width, where the camera falls through
// Behind the end of the zipper (e > 0) the crest swings out in an S and stays low, with a round shoulder, instead of running up to one straight-edged tip.
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const crestX = z => { const q = z - ZC, e = Math.max(-668 - z, 0); return 13 * Math.sin(q * .0098) + 4.5 * Math.sin(q * .0243) + 17 * ss(0, 70, e) * Math.sin(e * .030); };
export const crestY = z => { const q = z - ZC, e = Math.max(-668 - z, 0); return 24 + 4.2 * (1 - Math.cos(q * .0135)) - 3.2 * (1 - Math.cos(q * .0262)) - ss(0, 80, e) * (11.5 + 3.5 * Math.sin(e * .021 + 1)); };
const f = x => Number(x).toFixed(5);
export const GL_CREST = `float crestX(float z){ float q=z-(${f(ZC)}),e=max(-668.-z,0.); return 13.*sin(q*.0098)+4.5*sin(q*.0243)+17.*smoothstep(0.,70.,e)*sin(e*.030); }`;
export const GL_DUNE = `
uniform int uStar; // 7 star dunes; a uniform bound, because D3D unrolls loops with a constant one
${GL_CREST}
float crestY(float z){ float q=z-(${f(ZC)}),e=max(-668.-z,0.); return 24.+4.2*(1.-cos(q*.0135))-3.2*(1.-cos(q*.0262))-smoothstep(0.,80.,e)*(11.5+3.5*sin(e*.021+1.)); }
float smx(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float smn(float a,float b,float k){ return -smx(-a,-b,k); }
// one transverse dune train: long windward ramp, sharp brink, 32 degree slip face. Wind blows toward +x.
float train(vec2 p,float L,float A,float seed){ vec2 q=p; q.x+=L*.55*gn2(p/L*.62+seed)+L*.20*gn2(p/L*1.7+seed*2.); q.y+=L*.2*gn2(p/L*.8+seed*3.); float n=q.x/L; float i=floor(n),f=n-i; float am=.25+.95*smoothstep(-.35,.45,gn2(vec2(i*7.3+seed,q.y/L*.72))); float H=A*am; float s=clamp(H/(L*.62),.04,.32); float up=smoothstep(0.,1.,f/(1.-s)); up=mix(f/(1.-s),up,.6); float dn=(1.-f)/s; return H*(f<1.-s?up:dn); }
float ridgeArm(vec2 p,vec2 a,vec2 b,float ya,float yb,float k,float bow){ vec2 d=b-a; float l=length(d); vec2 e=d/l; float t=clamp(dot(p-a,e)/l,0.,1.); vec2 c=a+d*t+vec2(-e.y,e.x)*bow*sin(t*PI)*l*.16+vec2(-e.y,e.x)*sin(t*9.)*l*.02; vec2 o=p-c; float s=dot(o,vec2(-e.y,e.x)); float D=length(vec2(s,max(abs(dot(p-a,e)-clamp(dot(p-a,e),0.,l)),0.))); float sl=s*k>0.?.62:.36; return mix(ya,yb,smoothstep(0.,1.,t))-D*sl; }
float duneH(vec2 p){ float z=p.y, v=p.x-crestX(z), y=crestY(z); float sh=smoothstep(-672.,-700.,z)*smoothstep(-760.,-722.,z)*13.,a=sqrt(v*v+sh*sh)-sh; // the round shoulder
  float base=-24.+9.*gn2(p*.0031+2.)+train(p,230.,17.,3.)*.9+train(p*mat2(.96,.28,-.28,.96),92.,5.,8.);
  float wind=y-52.*(1.-exp(-a*.40/52.))-.0; float slip=y-smn(a*.635,46.+a*.03,12.); float m=v<0.?wind:slip; m+=(1.-exp(-a*.06))*(2.2*gn2(p*.021+5.)+.9*gn2(p*.055));
  float end=smoothstep(140.,10.,z)*smoothstep(-1150.,-800.,z); m=mix(base-6.,m,end);
  float h=smx(base,m,9.);
  h=smx(h,ridgeArm(p,vec2(-6.,-205.),vec2(-210.,-330.),18.,-12.,1.,1.),4.); h=smx(h,ridgeArm(p,vec2(8.,-330.),vec2(190.,-470.),17.,-14.,-1.,-1.),4.); h=smx(h,ridgeArm(p,vec2(-10.,-440.),vec2(-180.,-610.),18.,-10.,1.,-1.),4.); h=smx(h,ridgeArm(p,vec2(6.,-640.),vec2(150.,-760.),18.,-12.,-1.,1.),4.);
  float r=length(p-vec2(0.,-450.)); float far=smoothstep(320.,900.,r); if(far>0.){ float big=train(p*.93+40.,620.,74.,11.)+train(mat2(.8,.6,-.6,.8)*p,340.,34.,17.); float star=0.; for(int i=0;i<uStar;i++){ vec2 c=vec2(0.,-450.)+(vec2(cos(float(i)*2.4-1.2),sin(float(i)*2.4-1.2)))*(1050.+430.*float(i)); vec2 d=p-c; float R=length(d),A=atan(d.y,d.x); float arm=.62+.38*cos(A*(3.+float(i%3))+R*.0022+float(i)); star=max(star,(150.+16.*float(i%4))*exp(-R/(330.*arm+60.))); } h=mix(h,-26.+smx(big,star,20.),far); }
  return h; }
`;
// the fine map reaches 246 m further toward the sun (-x) and beyond the end of the crest, by whole texels, so that the sharp brinks of the dunes in view there are not cut into steps
const NX = 700, NZ = 640, TX = 360 / 1023, TZ = 980 / 2559;
export const NEAR = { x0: -180 - NX * TX, x1: 180, z0: -860 - NZ * TZ, z1: 120, w: 1024 + NX, h: 2560 + NZ }, FAR = { c: [0, -450], r: 5200, n: 1536 };
/** Bakes height (r), slope (gb) for the near strip and the far field. */
export function bakeDunes(E) {
  // One small shader with a single height, drawn five times per map (the point and its four neighbours), then put together. With all five heights in one shader D3D needed up to 15 s to compile it.
  // Texel centres sit on the corners of the region, so sampling is exact at the borders.
  const U = { uC: { value: new THREE.Vector2() }, uA: { value: new THREE.Vector4() }, uN: { value: new THREE.Vector2() }, uO: { value: new THREE.Vector2() }, uStar: { value: 7 } }, V = { a: { value: null }, b: { value: null }, c: { value: null }, d: { value: null }, h: { value: null }, e: { value: 1 } };
  const mH = E.makePass(`uniform vec2 uC,uN,uO; uniform vec4 uA; ${GL_DUNE} out vec4 o; void main(){ vec2 p=uC+mix(uA.xy,uA.zw,(vUv*uN-.5)/(uN-1.)); o=vec4(duneH(p+uO)); }`, U, { name: 'dunes' });
  const mS = E.makePass('uniform sampler2D a,b,c,d,h; uniform float e; out vec4 o; void main(){ ivec2 q=ivec2(gl_FragCoord.xy); o=vec4(texelFetch(h,q,0).r,(texelFetch(a,q,0).r-texelFetch(b,q,0).r)/(2.*e),(texelFetch(c,q,0).r-texelFetch(d,q,0).r)/(2.*e),0.); }', V, { name: 'dunes2' });
  const mk = (w, h, cx, cz, x0, z0, x1, z1, e) => { const rt = E.rt(w, h, { type: THREE.FloatType }), T = []; U.uC.value.set(cx, cz); U.uA.value.set(x0, z0, x1, z1); U.uN.value.set(w, h); for (const [k, x, z] of [['a', e, 0], ['b', -e, 0], ['c', 0, e], ['d', 0, -e], ['h', 0, 0]]) { const t = E.rt(w, h, { type: THREE.FloatType, format: THREE.RedFormat }); U.uO.value.set(x, z); E.pass(mH, t); V[k].value = t.texture; T.push(t); } V.e.value = e; E.pass(mS, rt); for (const t of T) t.dispose(); return rt; };
  const near = mk(NEAR.w, NEAR.h, 0, 0, NEAR.x0, NEAR.z0, NEAR.x1, NEAR.z1, .3), far = mk(FAR.n, FAR.n, ...FAR.c, -FAR.r, -FAR.r, FAR.r, FAR.r, 3.5); mH.dispose(); mS.dispose();
  const D = E.readback(near); const { x0, x1, z0, z1, w, h } = NEAR; E.r.setRenderTarget(null);
  const H = (x, z) => { const i = clamp((x - x0) / (x1 - x0)) * (w - 1), j = clamp((z - z0) / (z1 - z0)) * (h - 1); const a = Math.min(Math.floor(i), w - 2), b = Math.min(Math.floor(j), h - 2), u = i - a, v = j - b, k = (b * w + a) * 4; return (D[k] * (1 - u) + D[k + 4] * u) * (1 - v) + (D[k + w * 4] * (1 - u) + D[k + w * 4 + 4] * u) * v; };
  const N = (x, z) => { const e = .8; return new THREE.Vector3((H(x - e, z) - H(x + e, z)) / (2 * e), 1, (H(x, z - e) - H(x, z + e)) / (2 * e)).normalize(); };
  return { near: near.texture, far: far.texture, H, N };
}
export const GL_HMAP = `
uniform sampler2D tNear, tFar; ${GL_CREST}
vec4 hNear(vec2 p){ vec2 q=(p-vec2(${f(NEAR.x0)},${f(NEAR.z0)}))/vec2(${f(NEAR.x1 - NEAR.x0)},${f(NEAR.z1 - NEAR.z0)}); return textureLod(tNear,(q*vec2(${NEAR.w - 1}.,${NEAR.h - 1}.)+.5)/vec2(${NEAR.w}.,${NEAR.h}.),0.); }
vec4 hFar(vec2 p){ vec2 q=(p-vec2(${f(FAR.c[0])},${f(FAR.c[1])}))/${f(FAR.r * 2)}+.5; return textureLod(tFar,(q*${FAR.n - 1}.+.5)/${FAR.n}.,0.); }
bool inNear(vec2 p){ return p.x>${f(NEAR.x0)}&&p.x<${f(NEAR.x1)}&&p.y>${f(NEAR.z0)}&&p.y<${f(NEAR.z1)}; }
`;
/** Tiling wind ripples: rg = slope, b = height, a = lag of fine grains. 8 m tile, wavelength about 15 cm, with real dislocations. */
export function bakeRipples(E) {
  const rnd = (() => { let a = 77; return () => (a = (a * 16807) % 2147483647) / 2147483647; })(); const K = []; while (K.length < 30) { const a = (rnd() - .5) * .62, k = 50 * (1 + (rnd() - .5) * .34); const x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k); if (!K.some(q => q[0] === x && q[1] === y)) K.push([x, y, rnd() * 6.283]); }
  const src = `const vec3 RK[${K.length}]=vec3[${K.length}](${K.map(k => `vec3(${k[0]}.,${k[1]}.,${k[2].toFixed(4)})`).join(',')});
vec2 rw(vec2 u){ float a=0.,b=0.; for(int i=0;i<${K.length};i++){ float p=dot(RK[i].xy,u)*TAU+RK[i].z; a+=cos(p); b+=sin(p); } return vec2(a,b)/sqrt(${K.length}.)*1.0; }
float rh(vec2 u){ vec2 c=rw(u); float A=clamp(length(c),0.,1.5); float ph=atan(c.y,c.x)/TAU+.5; float s=ph<.70?ph/.70:(1.-ph)/.30; s=s*s*(3.-2.*s); return mix(.5,s,smoothstep(0.,.55,A))*(.55+.35*A); }
void main(){ float e=1./2048.; float h=rh(vUv); float hx=(rh(vUv+vec2(e,0.))-rh(vUv-vec2(e,0.)))/(2.*e*8.),hy=(rh(vUv+vec2(0.,e))-rh(vUv-vec2(0.,e)))/(2.*e*8.); o=vec4(hx,hy,h,h12(floor(vUv*1024.))); }`;
  return E.bake2D({ w: 2048, aniso: 12, glsl: src });
}
export const GL_SAND2 = `
uniform sampler2D tRip;
// desert sand. x = world xz, n = undeformed surface normal, slide = how fast the surface is avalanching (0..1)
void duneSurf(inout Surf s,vec2 x,vec3 n,float dist,float slide,float down){
  float steep=sqrt(max(1.-n.y*n.y,0.))/max(n.y,.1); float slip=smoothstep(.50,.60,steep); float px=dist*uView.z;
  vec2 wp=vec2(tn(vec3(x*.021,3.)).r,tn(vec3(x*.021,6.)).r)*9.; vec2 q=x+wp*.35; float a=.30*(tn(vec3(x*.006,9.)).r-.5); q*=rot2(a);
  vec4 r1=texture(tRip,q/8.), r2=texture(tRip,q*rot2(.2)/47.+.3); float k1=1.-slip; k1*=.45+.9*tn(vec3(x*.05,1.)).r; float f1=smoothstep(.16,.03,px), f2=smoothstep(.9,.15,px);
  vec2 g=r1.rg*.0135*k1*mix(.35,1.,f1)+r2.rg*.030*k1*.8; g*=1.-slide;
  // grain flows on slip faces: tongues that run down the slope
  vec2 dn=normalize(-n.xz+1e-4), sd=vec2(-dn.y,dn.x); vec2 fl=vec2(dot(x,sd)*.9,dot(x,dn)*.06); float t1=tfbm(vec3(fl*1.6,2.)), t2=tfbm(vec3(fl*vec2(5.,2.)+9.,4.)); float tong=slip*(1.-slide);
  vec3 N=s.N; float t0=tfbm(vec3(dot(x,sd)*.42,dot(x,dn)*.035,13.)); float gh=(t1*.75+t2*.22+t0*1.6)*tong;
  float fs=0.; if(slide>0.){ vec2 c=vec2(dot(x,sd)*.55,down); fs=tfbm(vec3(c.x*2.2,c.y*.10-uTime*1.7,1.))+.5*tfbm(vec3(c.x*7.,c.y*.22-uTime*3.1,5.)); }
  vec3 tx=normalize(cross(vec3(0.,0.,1.),n)); tx=normalize(vec3(1.,0.,0.)-N*N.x); vec3 tz=normalize(vec3(0.,0.,1.)-N*N.z); s.N=normalize(N-tx*g.x-tz*g.y); s.N=bumpN(s.N,s.pos,gh*.10+fs*slide*.16,1.);
  float big=tfbm(vec3(x*.018,5.)), mid=tfbm(vec3(x*.11,7.)); vec3 c=mix(vec3(.56,.315,.155),vec3(.71,.455,.255),sat(.5+.8*big+.25*mid)); c=mix(c,vec3(.77,.54,.34),(r1.b-.45)*.5*k1*f1); c=mix(c,vec3(.36,.175,.085),smoothstep(.42,.15,r1.b)*.30*k1*f1); c*=1.+.10*t2*tong+.22*fs*slide; float gr=smoothstep(5.,1.,dist); c*=1.+(h12(floor(x*700.))-.5)*.4*gr;
  { float bk=smoothstep(.10,-.14,dot(n,uSunDir)); if(bk>.01){ float foot=smoothstep(.62,.48,steep); vec2 wr=x*rot2(.9); vec4 r3=texture(tRip,wr/10.); s.N=normalize(s.N-(tx*r3.r+tz*r3.g)*.020*bk*(.35+.65*foot)*(1.-slide)*smoothstep(.22,.03,px)); // faint ripples of the eddy behind the crest
   c=mix(c,c*vec3(1.22,1.12,.98),smoothstep(.05,.35,t1+.35*t2)*tong*.8); c*=1.-.22*smoothstep(-.02,-.32,t1)*tong; float d1=sat(dot(s.N,normalize(vec3(.10,.20,-.97)))),d2=sat(dot(s.N,normalize(vec3(.94,.10,.32)))); s.emit+=c*bk*(1.-.4*slide)*(vec3(.30,.26,2.05)*d1*d1*1.75+vec3(1.25,.46,.16)*d2*d2*.50*foot); } }
  s.albedo=c; s.rough=.82; s.spec=.035; s.ao=mix(1.,.80+.25*r1.b,k1*f1); s.sheen=vec3(.05,.03,.02);
  // glitter: a few grains in each cell mirror the sun
  float cs=max(px*1.6,.004); cs=exp2(ceil(log2(cs))); vec2 ce=floor(x/cs); vec3 hh=h33(vec3(ce,cs*1000.)); vec3 m=normalize(s.N+(hh*2.-1.)*.75); vec3 H=normalize(uSunDir+s.V); float gl=smoothstep(.9985-.0007*min(px*8.,1.),.99985,dot(m,H)); s.emit+=uSunCol*gl*.38*smoothstep(0.,.15,dot(n,uSunDir))*smoothstep(90.,12.,dist); }
`;
/** Grid that follows the near height map (the sheet is cut out), in strips along z, and a far field ring. */
export function buildDunes(E, W, D, tRip) {
  const U = { tNear: { value: D.near }, tFar: { value: D.far }, tRip: { value: tRip } }; const xs = []; { const n = E.film ? 150 : 86; for (let i = 0; i <= n; i++) { const q = i / n; xs.push(DV * .55 + (NEAR.x1 - DV * .55) * Math.pow(q, 1.35)); } } const nl = E.film ? 170 : 84, wide = Array.from({ length: nl }, (_, i) => NEAR.x0 + (-NEAR.x1 - NEAR.x0) * i / nl); const X = [...wide, ...xs.slice().reverse().map(v => -v), ...Array.from({ length: 15 }, (_, i) => (i + 1) / 16 * 2 * DV * .55 - DV * .55), ...xs];
  const mat = W.material({ name: 'dune', uniforms: U, common: GL_SAND2, varyings: ['vec3 vGn'], vert: `// a vertex moves, inside its own cell, onto the brink of a slip face if one runs through; a fixed grid would cut the brink into steps
void vert(inout vec3 p,inout vec3 n){ bool far=uv.x>.5; if(!far&&uv.y>0.){ float a=hNear(vec2(p.x-uv.y*.5,p.z)).r,b=hNear(vec2(p.x+uv.y*.5,p.z)).r,m=0.,x=p.x; for(int i=1;i<8;i++){ float k=float(i)/8.,q=p.x+(k-.5)*uv.y,e=abs(hNear(vec2(q,p.z)).r-mix(a,b,k)); if(e>m){ m=e; x=q; } } p.x=mix(p.x,x,smoothstep(.02,.12,m)); } vec4 h=far?hFar(p.xz):hNear(p.xz); p.y=h.r; if(far&&inNear(p.xz+sign(vec2(0.,-450.)-p.xz)*14.)) p.y-=3.; n=normalize(vec3(-h.g,1.,-h.b)); vGn=n; }`,
    cut: `bool cut(vec2 uv){ if(uv.x>.5) return vP.x>${f(NEAR.x0 + 1)}&&vP.x<${f(NEAR.x1 - 1)}&&vP.z>${f(NEAR.z0 + 1)}&&vP.z<${f(NEAR.z1 - 1)}; return abs(vP.x-crestX(vP.z))<${f(DV - .12)}&&vP.z<${f(DU0)}&&vP.z>${f(DU0 - DL)}; }`, surf: `void surf(inout Surf s,vec2 uv){ vec3 gn=normalize(vGn); if(uv.x<.5){ vec4 hq=hNear(s.pos.xz); gn=normalize(vec3(-hq.g,1.,-hq.b)); s.N=gn; } duneSurf(s,s.pos.xz,gn,length(uCam-s.pos),0.,0.); }` });
  const strip = (za, zb, nz) => { const p = [], t = [], ix = [], nx = X.length; for (let j = 0; j <= nz; j++) for (let i = 0; i < nx; i++) { p.push(X[i], 0, za + (zb - za) * j / nz); t.push(0, i && i < nx - 1 ? Math.min(X[i] - X[i - 1], X[i + 1] - X[i]) : 0); if (i < nx - 1 && j < nz) { const a = j * nx + i, b = a + nx; ix.push(a, a + 1, b, a + 1, b + 1, b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); return g; };
  const S = 12, dz = (NEAR.z1 - NEAR.z0) / S; for (let i = 0; i < S; i++) { const zb = NEAR.z0 + dz * i; W.add({ geometry: strip(zb + dz, zb, E.film ? 126 : 112), material: mat, bounds: [(NEAR.x0 + NEAR.x1) / 2, 0, zb + dz / 2, Math.hypot((NEAR.x1 - NEAR.x0) / 2, dz / 2) + 32] }); }
  { const nr = 190, na = 340, p = [], t = [], ix = []; for (let i = 0; i <= nr; i++) { const r = 150 * Math.pow(FAR.r * .985 / 150, i / nr); for (let j = 0; j <= na; j++) { const a = j / na * Math.PI * 2; p.push(FAR.c[0] + Math.cos(a) * r, 0, FAR.c[1] + Math.sin(a) * r); t.push(1, 0); if (i < nr && j < na) { const q = i * (na + 1) + j; ix.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); W.add({ geometry: g, material: mat }); }
  return { mat, U };
}
