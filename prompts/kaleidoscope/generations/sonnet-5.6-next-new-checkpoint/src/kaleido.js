// ---------- kaleidoscope: exact mirror folding + ray-traced object chamber ----------
const PLANE_MAX = 512;

// convex cut from a 2D outline: table at +z, crown, girdle, pavilion, back
function cutPlanes(outline, { h = 1.3, table = 0.72, crownZ = 0.3, back = 0.8, star = true } = {}) {
  const planes = [[0, 0, 1, h], [0, 0, -1, h]];
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n];
    let ex = b[1] - a[1], ey = -(b[0] - a[0]);
    const l = Math.hypot(ex, ey); ex /= l; ey /= l;
    const d = ex * a[0] + ey * a[1];
    planes.push([ex, ey, 0, d]);
    const crown = (rise, run, zg, dd) => { const m = Math.hypot(rise, run); return [(ex * rise) / m, (ey * rise) / m, run / m, (rise * dd + run * zg) / m]; };
    planes.push(crown(h - crownZ, d * (1 - table), crownZ, d));
    const c = crown(h - crownZ, d * (1 - back), crownZ, d); c[2] = -c[2];
    planes.push(c);
  }
  if (star) {
    for (let i = 0; i < n; i++) {
      const v = outline[i];
      const r = Math.hypot(v[0], v[1]), ux = v[0] / r, uy = v[1] / r;
      const rise = (h - crownZ) * 1.25, run = r * (1 - table), m = Math.hypot(rise, run);
      planes.push([(ux * rise) / m, (uy * rise) / m, run / m, (rise * (r * 0.965) + run * crownZ) / m]);
    }
  }
  return planes;
}
const regular = (n, r, rot = 0, sx = 1, sy = 1) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * TAU; return [Math.cos(a) * r * sx, Math.sin(a) * r * sy]; });

function gemShapes() {
  const S = [];
  // 0..7: the eight place gems (large table = window into the place)
  const P = [
    regular(8, 3.72, PI / 8), regular(6, 3.82, PI / 6), [[3.5, -2.0], [3.5, 2.0], [2.0, 3.5], [-2.0, 3.5], [-3.5, 2.0], [-3.5, -2.0], [-2.0, -3.5], [2.0, -3.5]],
    regular(10, 3.7, PI / 10), regular(8, 3.74, 0, 0.97, 1.02), regular(7, 3.78, PI / 2), regular(9, 3.72, PI / 2), regular(6, 3.82, 0, 1.0, 0.98),
  ];
  for (let i = 0; i < 8; i++) S.push(cutPlanes(P[i], { h: 1.35, table: 0.83, crownZ: 0.35, back: 0.8, star: i % 2 === 0 }));
  // 8..15: cut jewels
  S.push(cutPlanes(regular(8, 1, 0), { h: 0.55, table: 0.55, crownZ: 0.06, back: 0.25, star: true }));
  S.push(cutPlanes([[1, -0.42], [1, 0.42], [0.72, 0.68], [-0.72, 0.68], [-1, 0.42], [-1, -0.42], [-0.72, -0.68], [0.72, -0.68]], { h: 0.45, table: 0.58, crownZ: 0.08, back: 0.45, star: false }));
  S.push(cutPlanes([[1.12, 0], [0.55, 0.45], [-0.1, 0.7], [-0.62, 0.55], [-0.85, 0], [-0.62, -0.55], [-0.1, -0.7], [0.55, -0.45]], { h: 0.5, table: 0.5, crownZ: 0.05, back: 0.3 }));
  S.push(cutPlanes([[1.1, 0], [0.12, 0.42], [-0.55, 0.95], [-0.62, 0.0], [-0.55, -0.95], [0.12, -0.42]], { h: 0.48, table: 0.5, crownZ: 0.08, back: 0.35 }));
  S.push(cutPlanes([[1.15, 0], [0.55, 0.45], [0, 0.55], [-0.55, 0.45], [-1.15, 0], [-0.55, -0.45], [0, -0.55], [0.55, -0.45]], { h: 0.45, table: 0.5, crownZ: 0.05, back: 0.3 }));
  { // broken shard: random planes
    const r = rng(404), pl = [[0, 0, 1, 0.34], [0, 0, -1, 0.34]];
    const dirs = [[1, 0.2], [0.35, 0.95], [-0.7, 0.72], [-1, -0.15], [-0.3, -0.96], [0.72, -0.7]];
    for (const [x, y] of dirs) { const l = Math.hypot(x, y), z = r.range(-0.5, 0.5), m = Math.hypot(1, z); pl.push([x / l / m, y / l / m, z / m, r.range(0.55, 1.0)]); }
    S.push(pl);
  }
  S.push(cutPlanes(regular(6, 1, 0, 1.15, 0.6), { h: 0.52, table: 0.3, crownZ: 0.02, back: 0.2, star: false }));
  S.push(cutPlanes([[0.95, -0.6], [0.95, 0.6], [0.6, 0.95], [-0.6, 0.95], [-0.95, 0.6], [-0.95, -0.6], [-0.6, -0.95], [0.6, -0.95]], { h: 0.55, table: 0.52, crownZ: 0.1, back: 0.35 }));
  return S;
}

// transmission colour at 2.5 mm of glass, ior
const JEWEL = {
  ruby: [[0.86, 0.015, 0.1], 1.76], amber: [[0.98, 0.52, 0.012], 1.55], emerald: [[0.012, 0.74, 0.22], 1.58], aqua: [[0.015, 0.76, 0.84], 1.57],
  amethyst: [[0.46, 0.07, 0.92], 1.55], sapphire: [[0.02, 0.17, 0.93], 1.76], rose: [[0.98, 0.15, 0.46], 1.62], tangerine: [[0.98, 0.24, 0.012], 1.6],
  lime: [[0.45, 0.82, 0.015], 1.52], clear: [[0.93, 0.95, 0.97], 1.52], gold: [[0.99, 0.68, 0.04], 1.52], violet: [[0.3, 0.05, 0.9], 1.52],
};
const SHARD_COLORS = ['ruby', 'aqua', 'amber', 'amethyst', 'emerald', 'sapphire', 'rose', 'tangerine'];
const BEAD_COLORS = ['gold', 'ruby', 'aqua', 'emerald', 'violet', 'clear', 'sapphire', 'rose', 'lime'];

const KALEIDO_FRAG = /* glsl */`
precision highp float; precision highp int;
varying vec2 vNdc;
uniform mat4 uCamM;
uniform vec4 uProj;            // tanX, tanY, shiftX, shiftY
uniform vec2 uJit, uRes;
uniform vec4 uLens;            // aperture jitter x,y (mm), focus distance, unused
uniform float uTheta0, uL, uMirrors, uRho, uRoll, uCell, uTime, uProof, uSeed, uWedge, uSide, uTri, uTriA, uTriC;
uniform int uTriIt;
uniform int uBounces, uTIR, uDustN, uZero;
uniform vec4 uChamber;         // centre x, centre y, radius, z of back window (positive)
uniform vec4 uPl[512];
uniform int uN;
uniform int uPlaneN[16], uPlaneO[16];
uniform vec4 uPos[25], uQuat[25], uInfo[25], uCol[25];
uniform sampler2D uP0,uP1,uP2,uP3,uP4,uP5,uP6,uP7;
uniform vec4 uMap[8];          // place texture mapping: scale.xy, offset.xy
uniform float uTexSize[8];
uniform vec4 uPortal;          // place index, alpha, 0, 0
uniform sampler2D uWinTex; uniform float uWinMix, uWinLod, uWinScreen; // blurred outside world behind the frosted window
uniform vec3 uExposureTint;
${GLSL_COMMON}

float gPixAng; vec2 gScreenUv;

vec3 qinv(vec4 q, vec3 v){ return qrot(vec4(-q.xyz,q.w), v); }

// frosted end window: soft daylight carrying the blurred colours of the world outside
vec3 windowRad(vec2 p){
  float n=fbm_(p*0.11+vec2(3.1,1.7));
  float n2=fbm_(p*0.16+vec2(11.3,7.9));
  // soft uneven bands of colour about the apex, so every part of the mandala carries several jewel
  // hues however the tube is turned
  float rr=length(p)+(n-0.5)*6.5+(n2-0.5)*4.0;
  vec3 aqua=vec3(0.015,0.66,0.86), violet=vec3(0.34,0.045,0.95), emer=vec3(0.015,0.70,0.17), rose=vec3(1.12,0.035,0.34), gold=vec3(1.38,0.66,0.05), cream=vec3(1.45,1.18,0.76);
  float early=1.0-smoothstep(1.0,1.9,uTime);
  emer=mix(emer, vec3(0.045,0.75,0.05), early);
  aqua=mix(aqua, vec3(0.012,0.55,0.98), early);
  vec3 c=aqua;
  c=mix(c, violet, smoothstep(3.4,5.4,rr));
  c=mix(c, emer,   smoothstep(6.8,8.8,rr));
  c=mix(c, rose,   smoothstep(10.6+early,12.6+early,rr));
  c=mix(c, gold,   smoothstep(13.6,15.4,rr));
  c=mix(c, aqua,   smoothstep(16.4,18.4,rr));
  c=mix(c, violet, smoothstep(20.0,22.5,rr));
  // patches of plain daylight
  c=mix(c, cream, smoothstep(0.6,0.8,fbm_(p*0.22-vec2(5.0,13.0)))*0.4);
  // soft out-of-focus lights of the world beyond the frosting
  vec2 g0=p*0.23+vec2(uTime*0.02,0.0); vec2 id=floor(g0);
  for(int j=0;j<2;j++){
    vec2 cell=id+vec2(float(j), float(j)*0.0)-vec2(0.5*float(j),0.0);
    vec3 h=hash33(vec3(floor(g0+float(j)*0.5), 7.0+float(j)*11.0));
    vec2 f=fract(g0+float(j)*0.5)-0.5-(h.xy-0.5)*0.35;
    float disc=smoothstep(0.3+0.12*h.z,0.2+0.12*h.z,length(f))*step(0.45,h.z);
    vec3 bc= h.x<0.33 ? vec3(2.0,1.1,0.08) : (h.x<0.66 ? vec3(0.05,1.1,1.45) : vec3(1.7,0.08,0.9));
    c=mix(c, bc, disc*0.45);
  }
  // frosted-glass grain, fixed to the tube
  float a=uRoll+uCell, cs=cos(-a), sn=sin(-a); vec2 t=vec2(cs*p.x-sn*p.y, sn*p.x+cs*p.y);
  float g=vnoise2(t*5.3)*0.6+vnoise2(t*13.0)*0.4;
  c*=0.9+0.2*g;
  if(uWinMix>0.0){
    vec2 uv=mix(vec2(0.5)+p*vec2(0.022,0.018)+vec2(0.0,0.1), gScreenUv, uWinScreen);
    c=mix(c, textureLod(uWinTex, uv, uWinLod).rgb*1.25*(1.0+0.07*(g-0.5)*(1.0-uWinScreen)), uWinMix);
  }
  return c*0.8;
}
// light pooled on the window below the jewels (coloured light passing through glass)
vec3 jewelGlow(vec2 p){
  vec3 acc=vec3(0.0); float w=0.0;
  for(int i=0;i<uN;i++){
    if(uInfo[i].y<0.5) continue;
    vec2 d=p-uPos[i].xy-vec2(0.9,-1.2); float r=uPos[i].w*1.15;
    float k=exp(-dot(d,d)/(r*r))*0.85;
    acc+=uCol[i].rgb*k; w+=k;
  }
  float a=min(w,1.0);
  return mix(vec3(1.0), (acc/max(w,1e-4))*1.35+0.08, a);
}
vec3 envLight(vec3 d){
  vec3 side=vec3(0.50,0.31,0.10)*(0.55+0.45*vnoise(d*5.0));
  vec3 front=vec3(0.10,0.075,0.06);
  vec3 back=vec3(1.5,1.3,1.05);
  vec3 c=mix(side, back, smoothstep(-0.15,-0.75,d.z));
  c=mix(c, front, smoothstep(0.25,0.85,d.z));
  // small bright openings that make facets flash
  c+=vec3(7.0,6.4,5.4)*pow(max(dot(d,vec3(-0.45,0.62,0.64)),0.0),260.0);
  c+=vec3(2.5,4.2,6.0)*pow(max(dot(d,vec3(0.72,0.36,0.59)),0.0),420.0);
  c+=vec3(6.0,3.2,2.2)*pow(max(dot(d,vec3(0.25,-0.78,0.57)),0.0),340.0);
  c+=vec3(3.0,3.0,3.0)*pow(max(dot(d,vec3(-0.8,-0.2,0.56)),0.0),700.0);
  return c;
}

// exit facet for a ray already inside a convex gem
void exitPoly(int shape, vec3 ro, vec3 rd, out float t1, out vec3 n1){
  t1=1e9; n1=vec3(0,0,-1); int n=uPlaneN[shape], o0=uPlaneO[shape];
  for(int k=0;k<n;k++){ vec4 pl=uPl[o0+k]; float den=dot(pl.xyz,rd);
    float t=(pl.w-dot(pl.xyz,ro))/(den>1e-6?den:1e-6);
    if(den>1e-6 && t<t1){t1=t; n1=pl.xyz;} }
}

// brass wall of the chamber: a polished ring that catches the window light
vec3 wallRad(vec3 p){
  vec2 nr=normalize(p.xy-uChamber.xy);
  float depth=clamp((-p.z-125.0)/9.5,0.0,1.0);
  float ang=atan(nr.y,nr.x);
  float brush=0.8+0.4*vnoise2(vec2((ang+uCell)*90.0, p.z*1.5));
  vec3 gold=vec3(1.0,0.66,0.2);
  vec3 col=gold*(0.18+0.9*depth*depth+0.55*pow(max(sin(ang+2.2),0.0),6.0))*brush;
  col+=vec3(1.2,0.9,0.5)*smoothstep(0.93,1.0,depth);
  return col*mix(vec3(1.0), vec3(1.1,0.75,0.9), smoothstep(0.4,1.0,sin(ang*3.0)));
}

bool hitPoly(int shape, vec3 ro, vec3 rd, out float tIn, out float tOut, out vec3 nIn, out vec3 nOut){
  tIn=-1e9; tOut=1e9; nIn=vec3(0,0,1); nOut=vec3(0,0,-1); bool ok=true;
  int n=uPlaneN[shape], o0=uPlaneO[shape];
  for(int k=0;k<n;k++){
    vec4 pl=uPl[o0+k];
    float den=dot(pl.xyz,rd), dist=pl.w-dot(pl.xyz,ro);
    float sden=abs(den)<1e-7 ? 1e-7 : den;
    float t=dist/sden;
    if(sden<0.0){ if(t>tIn){tIn=t; nIn=pl.xyz;} } else { if(t<tOut){tOut=t; nOut=pl.xyz;} }
    if(abs(den)<1e-7 && dist<0.0) ok=false;
  }
  return ok && tIn<=tOut;
}
// distance from a surface point to the nearest facet edge (for polished-edge glints)
float edgeDist(int shape, vec3 x, vec3 n){
  float e=1e9; int cnt=uPlaneN[shape], o0=uPlaneO[shape];
  for(int k=0;k<cnt;k++){
    vec4 pl=uPl[o0+k];
    float c=dot(pl.xyz,n);
    float s=max(sqrt(max(1.0-c*c,0.0)),0.08);
    e=min(e, c>0.999 ? 1e9 : (pl.w-dot(pl.xyz,x))/s);
  }
  return e;
}

// nearest piece along a ray (world units mm). Returns index or -1; local data of the hit in out params
int tracePieces(vec3 ro, vec3 rd, int skip, out float tBest, out vec3 xL, out vec3 nL, out vec3 rL){
  tBest=1e9; int best=-1; xL=vec3(0); nL=vec3(0,0,1); rL=vec3(0,0,-1);
  for(int i=0;i<uN;i++){
    vec3 oc=ro-uPos[i].xyz; float R=uPos[i].w;
    float b=dot(oc,rd), c=dot(oc,oc)-R*R, h=b*b-c;
    if(i==skip || h<0.0) continue;
    float sh=sqrt(h);
    if(-b+sh<0.0 || -b-sh>tBest) continue;
    int type=int(uInfo[i].y+0.5);
    vec4 qi=vec4(-uQuat[i].xyz, uQuat[i].w);
    vec3 o=qrot(qi,oc), d=qrot(qi,rd);
    float sc=uInfo[i].w;
    float t0=-1.0; vec3 n0=vec3(0,0,1); bool hit=false;
    if(type>=2){
      float c2=dot(o,o)-sc*sc, h2=b*b-c2;
      if(h2>0.0){ t0=-b-sqrt(h2); hit=true; n0=(o+d*t0)/sc; }
    } else {
      float t1; vec3 n1;
      hit=hitPoly(int(uInfo[i].x+0.5), o/sc, d, t0, t1, n0, n1);
      t0*=sc;
    }
    if(hit && t0>0.02 && t0<tBest){ tBest=t0; best=i; xL=o+d*t0; nL=n0; rL=d; }
  }
  return best;
}

vec3 samplePlace(int idx, vec2 tc, float lod){
  vec3 c;
  if(idx==0) c=textureLod(uP0,tc,lod).rgb; else if(idx==1) c=textureLod(uP1,tc,lod).rgb;
  else if(idx==2) c=textureLod(uP2,tc,lod).rgb; else if(idx==3) c=textureLod(uP3,tc,lod).rgb;
  else if(idx==4) c=textureLod(uP4,tc,lod).rgb; else if(idx==5) c=textureLod(uP5,tc,lod).rgb;
  else if(idx==6) c=textureLod(uP6,tc,lod).rgb; else c=textureLod(uP7,tc,lod).rgb;
  return c;
}
vec2 mirrorWrap(vec2 t){ return 1.0-abs(1.0-mod(t,2.0)); }

// a place gem: polished glass over a living window. Texture lookups are deferred until after
// the path loop (FXC cannot sample inside it).
struct Win { int idx; int taps; vec2 a, b, c; float lod; vec3 mul, add; };
void shadePlace(int i, vec3 x, vec3 n, vec3 d, float dist, bool primary, out Win w){
  int idx=int(uInfo[i].z+0.5);
  vec4 m=uMap[idx];
  float rimg=3.15, zimg=-0.9;
  float cosi=max(-dot(d,n),0.0);
  float F=0.04+0.96*pow(1.0-cosi,5.0);
  float table=step(0.995,n.z);
  float texel=2.0*rimg/(uTexSize[idx]*2.0*m.x);
  float portal = (int(uPortal.x+0.5)==idx) ? uPortal.y : 0.0;
  w.idx=idx; w.lod=max(log2(dist*gPixAng/texel),0.0)*(1.0-portal);
  w.taps = (table>0.5 || !primary) ? 1 : 3;
  vec3 ra=refract(d,n,1.0/(w.taps==1?1.52:1.505)), rb=refract(d,n,1.0/1.52), rc=refract(d,n,1.0/1.537);
  vec2 ua=(x.xy + ra.xy*max((zimg-x.z)/min(ra.z,-0.2),0.0))/rimg;
  vec2 ub=(x.xy + rb.xy*max((zimg-x.z)/min(rb.z,-0.2),0.0))/rimg;
  vec2 uc=(x.xy + rc.xy*max((zimg-x.z)/min(rc.z,-0.2),0.0))/rimg;
  float sa=w.taps==1?1.0:0.912;
  w.a=mirrorWrap(mix(vec2(0.5)+m.zw+ua*sa*m.xy, gScreenUv, portal));
  w.b=mirrorWrap(mix(vec2(0.5)+m.zw+ub*0.9*m.xy, gScreenUv, portal));
  w.c=mirrorWrap(mix(vec2(0.5)+m.zw+uc*0.889*m.xy, gScreenUv, portal));
  vec3 mul=vec3(1.0-F*(1.0-portal)), add=vec3(0.0);
  if(w.taps==3){
    float f=fract(atan(n.y,n.x)*1.91+n.z*2.0);
    mul*=0.72+0.62*f; add+=vec3(0.06,0.05,0.045)*f;
  }
  add+=envLight(qrot(uQuat[i], reflect(d,n)))*F*mix(1.0,0.35,table)*(1.0-portal);
  if(primary){
    float sc=uInfo[i].w;
    float e=edgeDist(int(uInfo[i].x+0.5), x/sc, n)*sc;
    float wd=max(0.045, dist*gPixAng*0.9);
    float k=exp(-e*e/(wd*wd));
    vec3 wn=qrot(uQuat[i], n);
    add+=k*(vec3(0.3,0.24,0.15)+envLight(reflect(vec3(0.19,-0.28,-0.94), wn))*0.16)*(0.5+0.5*(1.0-table))*(1.0-portal);
  }
  w.mul=mix(mul, vec3(1.0), portal); w.add=add*(1.0-portal);
}

float fres(float cosi, float eta){ float r0=(1.0-eta)/(1.0+eta); r0*=r0; return r0+(1.0-r0)*pow(1.0-clamp(cosi,0.0,1.0),5.0); }

// follow a ray through the chamber: up to three glass pieces, then a place gem or the window
vec4 traceChamber(vec3 ro, vec3 rd, float travelled){
  vec3 col=vec3(0.0), thr=vec3(1.0);
  float depth=-1.0; int skip=-1; bool done=false;
  Win win; win.idx=-1; win.taps=1; win.a=vec2(0.5); win.b=vec2(0.5); win.c=vec2(0.5); win.lod=0.0; win.mul=vec3(1.0); win.add=vec3(0.0);
  vec3 winThr=vec3(0.0);
  for(int bounce=0; bounce<uBounces; bounce++){
    float t; vec3 x,n,d;
    int i=tracePieces(ro,rd,skip,t,x,n,d);
    if(i<0) break;
    if(depth<0.0) depth=travelled+t;
    int type=int(uInfo[i].y+0.5);
    float dist=travelled+t;
    if(type==0){
      shadePlace(i,x,n,d,dist,bounce==0,win);
      winThr=thr; thr=vec3(0.0); done=true; break;
    }
    vec4 q=uQuat[i];
    float sc=uInfo[i].w;
    vec3 c=uCol[i].rgb;
    vec3 sigma=-log(clamp(c,0.004,0.995))/2.5;
    vec3 dout; vec3 pexit;
    if(type==1){
      // cut jewel: refraction, total internal reflection, absorption, dispersion
      float ior=uCol[i].a; int shp=int(uInfo[i].x+0.5);
      float F=fres(-dot(d,n), ior);
      col+=thr*envLight(qrot(q,reflect(d,n)))*F;
      vec3 di=refract(d,n,1.0/ior);
      vec3 p=x+di*0.002;
      float path=0.0, lastF=0.0, bounces=0.0; bool out_=false; vec3 nface=n; dout=di;
      for(int b=0;b<uTIR;b++){
        float t1; vec3 n1;
        exitPoly(shp, p/sc, di, t1, n1);
        float tx=max(t1*sc,0.0);
        p+=di*tx; path+=tx; nface=n1;
        vec3 r=refract(di,-n1,ior);
        if(dot(r,r)>0.0){ out_=true; dout=r; lastF=fres(dot(r,n1), 1.0/ior); break; }
        di=reflect(di,-n1); p+=di*0.002; bounces+=1.0;
      }
      vec3 trans=exp(-sigma*(path*0.9+0.25));
      float fk=fract(nface.x*4.7+nface.y*7.3+nface.z*3.1 + bounces*0.37);
      col+=thr*(1.0-F)*trans*envLight(qrot(q,reflect(di,-nface)))*(0.12+lastF*0.6+0.1*bounces);
      col+=thr*c*0.07*(0.5+fk);
      {
        vec3 wr=qrot(q, reflect(di,-nface));
        float flash=pow(max(dot(wr,vec3(-0.45,0.62,0.64)),0.0),18.0)+pow(max(dot(wr,vec3(0.72,0.36,0.59)),0.0),24.0)+pow(max(dot(wr,vec3(0.1,-0.5,-0.86)),0.0),14.0);
        col+=thr*(c*1.5+0.12)*flash*(0.5+fk)*0.9;
        col+=thr*c*smoothstep(0.8,0.98,fk)*0.5;
      }
      if(bounce==0){
        float e=edgeDist(shp, x/sc, n)*sc;
        float w=max(0.035, dist*gPixAng*0.85);
        col+=exp(-e*e/(w*w))*(c*0.6+0.25)*(0.25+envLight(reflect(rd,qrot(q,n)))*0.2);
      }
      thr*=(1.0-F)*trans*(1.0-lastF)*(0.34+1.5*fk*fk+0.12*fk);
      vec3 wd=qrot(q, out_?dout:di);
      if(out_){
        vec3 r1=refract(di,-nface,ior-0.045), r2=refract(di,-nface,ior+0.045);
        if(dot(r1,r1)>0.0 && dot(r2,r2)>0.0){
          float g0=max(envLight(wd).r,0.05);
          thr.r*=clamp(envLight(qrot(q,r1)).r/g0,0.6,1.7);
          thr.b*=clamp(envLight(qrot(q,r2)).b/max(envLight(wd).b,0.05),0.6,1.7);
        }
      }
      pexit=uPos[i].xyz+qrot(q,p); dout=wd;
    } else {
      // glass bead: solid marble with cased swirls (type 2) or hollow shell (type 3)
      float r=sc; float ior = type==3 ? 1.1 : 1.52;
      float cosi=max(-dot(d,n),0.0);
      float F=fres(cosi, 1.52);
      col+=thr*envLight(qrot(q,reflect(d,n)))*F;
      vec3 wn=qrot(q,n), wr=qrot(q,reflect(d,n));
      col+=thr*(c*1.3+0.08)*pow(max(dot(wn, vec3(0.42,-0.56,0.71)),0.0),14.0)*1.2;
      col+=thr*vec3(7.0,6.5,5.6)*pow(max(dot(wr,vec3(-0.5,0.6,0.62)),0.0),90.0);
      col+=thr*vec3(1.2,1.7,2.4)*pow(max(dot(wr,vec3(0.7,0.3,0.65)),0.0),40.0)*0.45;
      col+=thr*vec3(1.3,1.0,0.7)*pow(1.0-cosi,3.0)*0.55*(0.5+0.5*wn.y);
      thr*=mix(0.28,1.12,smoothstep(0.05,0.62,cosi));
      vec3 di=refract(d,n,1.0/ior);
      float L=max(-2.0*dot(x,di),0.0);
      vec3 p2=x+di*L; vec3 n2=p2/r;
      vec3 dl=refract(di,-n2,ior); if(dot(dl,dl)<0.001) dl=reflect(di,-n2);
      thr*=1.0-F;
      if(type==2){
        float sw=0.0; vec3 swc=vec3(0.0);
        for(int k=0;k<3+uZero;k++){
          vec3 m=x+di*L*(0.25+0.25*float(k));
          float a=atan(m.y,m.x)+m.z*2.2/r+length(m.xy)*2.4/r;
          float s=smoothstep(0.55,0.95,sin(a*3.0+float(k)))*smoothstep(0.85,0.2,length(m)/r);
          swc+=mix(vec3(1.2,1.05,0.8), c.gbr*1.1+0.1, step(0.0,sin(a*2.0)))*s; sw+=s;
        }
        thr*=exp(-sigma*L*0.75);
        float op=min(sw*0.55,0.8);
        if(sw>0.0) col+=thr*(swc/sw*0.75)*op;
        thr*=1.0-op;
      } else {
        float shell=1.0-cosi*cosi;
        col+=thr*c*0.12*shell;
        thr*=exp(-sigma*r*(0.35+1.6*shell*shell));
      }
      pexit=uPos[i].xyz+qrot(q,p2); dout=qrot(q,dl);
    }
    ro=pexit+dout*0.02; rd=dout; skip=i;
    travelled+=t;
  }
  if(!done){
    // the chamber wall and the frosted window behind
    vec2 o2=ro.xy-uChamber.xy;
    float a=dot(rd.xy,rd.xy), b=dot(o2,rd.xy), cc=dot(o2,o2)-uChamber.z*uChamber.z;
    float tc=a>1e-9 ? (-b+sqrt(max(b*b-a*cc,0.0)))/a : 1e9;
    float tw=rd.z<-1e-4 ? (-uChamber.w-ro.z)/rd.z : 1e9;
    vec3 bg;
    if(tw<tc && tw>0.0){ vec2 p=ro.xy+rd.xy*tw; bg=windowRad(p)*mix(jewelGlow(p), vec3(1.0), uWinMix); }
    else if(tc>1e8) bg=envLight(rd)*0.4;
    else bg=wallRad(ro+rd*tc);
    col+=thr*bg;
    if(depth<0.0) depth=travelled+max(min(tc,tw),0.1);
  }
  if(win.idx>=0){
    vec3 img=samplePlace(win.idx, win.a, win.lod);
    if(win.taps==3){ img.g=samplePlace(win.idx, win.b, win.lod+0.3).g; img.b=samplePlace(win.idx, win.c, win.lod+0.3).b; }
    col+=winThr*(img*win.mul+win.add);
  }
  return vec4(col,depth);
}

void main(){
  vec2 ndc=vNdc+uJit*2.0/uRes;
  gScreenUv=vNdc*0.5+0.5;
  vec3 dc=normalize(vec3(ndc.x*uProj.x+uProj.z, ndc.y*uProj.y+uProj.w, -1.0));
  gPixAng=2.0*uProj.y/uRes.y;
  mat3 R=mat3(uCamM);
  vec3 ro=uCamM[3].xyz;
  vec3 rd=normalize(R*dc);
  if(uLens.z>0.0){ vec3 fp=ro+rd*(uLens.z/max(-dc.z,0.1)); ro+=R*vec3(uLens.xy,0.0); rd=normalize(fp-ro); }

  float atten=1.0, travelled=0.0, seam=1.0, k=0.0; vec3 dust=vec3(0.0);
  vec3 o=ro, d=rd; int mode=0; vec3 flatCol=vec3(0.0); float flatDepth=0.0;
  if(uMirrors>0.5 && uTri>0.5 && ro.z>-uL && rd.z<-1e-4){
    // three mirrors in an equilateral triangle: reflect the far point back inside, edge by edge
    float tm=(-uL-ro.z)/rd.z;
    vec2 p=ro.xy+rd.xy*tm;
    float cr=cos(uRoll), sr=sin(uRoll);
    vec2 c=vec2(sr,-cr)*uTriC;
    vec2 n0=vec2(sr,-cr);
    vec2 n1=vec2(cos(uRoll+PI/6.0), sin(uRoll+PI/6.0));
    vec2 n2=vec2(cos(uRoll+PI*5.0/6.0), sin(uRoll+PI*5.0/6.0));
    vec2 q=p-c, dd=rd.xy;
    for(int it=0; it<uTriIt; it++){
      float d0=dot(q,n0)-uTriA, d1=dot(q,n1)-uTriA, d2=dot(q,n2)-uTriA;
      float mx=max(d0,max(d1,d2));
      if(mx<=0.0) break;
      vec2 n = mx==d0 ? n0 : (mx==d1 ? n1 : n2);
      q-=2.0*mx*n; dd-=2.0*dot(dd,n)*n; k+=1.0;
    }
    o=vec3(c+q,-uL); d=normalize(vec3(dd, rd.z));
    travelled=tm; atten=pow(uRho,k);
    if(uProof<0.5){
      float de=uTriA-max(dot(q,n0),max(dot(q,n1),dot(q,n2)));
      float w=0.075+0.0015*length(p);
      seam=1.0-0.3*exp(-de*de/(w*w));
    }
    if(length(o.xy-uChamber.xy)>uChamber.z){
      float rr=length(o.xy-uChamber.xy)-uChamber.z;
      flatCol=vec3(1.0,0.64,0.18)*(0.75*exp(-rr*2.2)+0.12)*atten*seam; mode=1; flatDepth=tm;
    }
  } else if(uMirrors>0.5 && ro.z>-uL && rd.z<-1e-4){
    float tm=(-uL-ro.z)/rd.z;
    vec2 p=ro.xy+rd.xy*tm;
    float W=uWedge;
    float rp=length(ro.xy);
    float xo=W*0.5;
    if(rp>0.02){ xo=mod(atan(ro.y,ro.x)-uTheta0+PI, 2.0*PI)-PI; xo=clamp(xo,0.0,W); }
    float xp=atan(p.y,p.x)-uTheta0;
    float dx=mod(xp-xo+PI, 2.0*PI)-PI;
    float au=xo+dx;
    float m=floor(au/W);
    float odd=mod(m,2.0);
    float af= odd<0.5 ? au-m*W : (m+1.0)*W-au;
    k=abs(m);
    float len=length(p);
    // fold the point and the direction with the same isometry
    vec2 pf=len*vec2(cos(uTheta0+af), sin(uTheta0+af));
    float ad=atan(rd.y,rd.x)-uTheta0;
    float adf= odd<0.5 ? ad-m*W : (m+1.0)*W-ad;
    vec2 df=length(rd.xy)*vec2(cos(uTheta0+adf), sin(uTheta0+adf));
    o=vec3(pf,-uL); d=normalize(vec3(df, rd.z));
    travelled=tm;
    atten=pow(uRho,k);
    if(uProof<0.5){
      // soft edges where mirrors meet: the bevelled join scatters a little
      float de=min(af, W-af)*len;
      float w=0.075+0.0015*len;
      seam=1.0-0.3*exp(-de*de/(w*w));
      dust+=vec3(0.55,0.47,0.34)*exp(-(de-w*1.4)*(de-w*1.4)/(w*w*0.12))*0.13*step(0.5,k+step(de,w*3.0));
      seam*=1.0-0.35*exp(-len*len/0.35);
      // dust specks on the two mirrors, seen where the ray meets them
      vec2 eo=ro.xy+vec2(cos(uTheta0+W*0.5), sin(uTheta0+W*0.5))*1.6;
      for(int jj=1;jj<=uDustN;jj++){
        float j=float(jj);
        if(j>k) break;
        float ang=uTheta0 + (m>0.0 ? j*W : (1.0-j)*W);
        vec2 e=vec2(cos(ang), sin(ang));
        float den=rd.x*e.y-rd.y*e.x; den=abs(den)<1e-6?1e-6:den;
        float tt=-(eo.x*e.y-eo.y*e.x)/den;
        if(tt<4.0||tt>uL) continue;
        vec2 hp=eo+rd.xy*tt; float s=dot(hp,e); float z=ro.z+rd.z*tt;
        vec2 uv=vec2(-z*0.35, s*1.6) + vec2(mod(j,2.0)*37.0,0.0);
        vec2 cell=floor(uv); vec3 h=hash33(vec3(cell, 3.0+mod(j,2.0)));
        if(h.x>0.965){ vec2 q=(uv-cell-0.2-0.6*h.yz); float rr=length(q*vec2(1.0/0.35,1.0/1.6));
          float sz=0.035+0.07*h.y; dust+=vec3(1.0,0.9,0.7)*smoothstep(sz*1.6,sz*0.2,rr)*0.22*pow(uRho,j); }
      }
    }
    // outside the mirrors' width: the black third side of the prism
    float side=len*cos(af-W*0.5);
    if(side>uSide){ mode=1; flatCol=vec3(0.02,0.012,0.008)+vec3(0.25,0.16,0.05)*exp(-(side-uSide)*2.0); flatDepth=tm; }
    // the chamber's brass surround
    else if(length(pf-uChamber.xy)>uChamber.z){
      float rr=length(pf-uChamber.xy)-uChamber.z;
      flatCol=vec3(1.0,0.64,0.18)*(0.75*exp(-rr*2.2)+0.12)*(0.8+0.4*vnoise2(pf*3.0))*atten*seam; mode=1; flatDepth=tm;
    }
  }
  vec3 col; float depth;
  if(mode==0){
    vec4 r=traceChamber(o,d,travelled);
    col=r.rgb*atten*seam + dust*atten; depth=r.a;
  } else { col=flatCol; depth=flatDepth; }
  if(uProof>1.5){ col=vec3(k/6.0); }
  gl_FragColor=vec4(col, depth);
}
`;

class Kaleidoscope {
  constructor(sim, rollTrack) {
    this.sim = sim; this.roll = rollTrack;
    const shapes = gemShapes();
    const planes = Array.from({ length: PLANE_MAX }, () => new THREE.Vector4(0, 0, 1, 1));
    this.planeN = new Array(16).fill(0);
    this.planeO = new Array(16).fill(0);
    let off = 0;
    shapes.forEach((pl, s) => {
      this.planeO[s] = off; this.planeN[s] = pl.length;
      for (const p of pl) planes[off++].set(p[0], p[1], p[2], p[3]);
    });
    if (off > PLANE_MAX) throw new Error('too many facet planes ' + off);
    const N = sim.N;
    const mk = () => Array.from({ length: 25 }, () => new THREE.Vector4());
    this.u = {
      uCamM: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Vector4() }, uJit: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() },
      uLens: { value: new THREE.Vector4() }, uTheta0: { value: 0 }, uL: { value: KAL.L }, uMirrors: { value: 1 }, uRho: { value: KAL.RHO_AL },
      uRoll: { value: 0 }, uCell: { value: 0 }, uTime: { value: 0 }, uProof: { value: 0 }, uSeed: { value: 0 }, uWedge: { value: KAL.WEDGE }, uSide: { value: 27 }, uTri: { value: 0 }, uTriA: { value: 5.6 }, uTriC: { value: 7 }, uTriIt: { value: 16 },
      uBounces: { value: 3 }, uTIR: { value: 5 }, uDustN: { value: 3 }, uZero: { value: 0 },
      uChamber: { value: new THREE.Vector4() }, uPl: { value: planes }, uN: { value: N }, uPlaneN: { value: this.planeN }, uPlaneO: { value: this.planeO },
      uPos: { value: mk() }, uQuat: { value: mk() }, uInfo: { value: mk() }, uCol: { value: mk() },
      uP0: { value: WHITE_TEX() }, uP1: { value: WHITE_TEX() }, uP2: { value: WHITE_TEX() }, uP3: { value: WHITE_TEX() },
      uP4: { value: WHITE_TEX() }, uP5: { value: WHITE_TEX() }, uP6: { value: WHITE_TEX() }, uP7: { value: WHITE_TEX() },
      uMap: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0.5, 0.5, 0, 0)) },
      uTexSize: { value: new Array(8).fill(512) },
      uPortal: { value: new THREE.Vector4(-1, 0, 0, 0) },
      uWinTex: { value: WHITE_TEX() }, uWinMix: { value: 0 }, uWinLod: { value: 5 }, uWinScreen: { value: 0 },
      uExposureTint: { value: new THREE.Vector3(1, 1, 1) },
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: SKY_VERT, fragmentShader: KALEIDO_FRAG, depthTest: false, depthWrite: false });
    this.scene = fsqScene(this.material);
    this.assign = this.assignments();
    this.states = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), r: 1 }));
  }

  // which sim body carries which place / colour (bodies of one kind are physically identical)
  assignments() {
    const a = { place: [0, 1, 2, 3, 4, 5, 6, 7], shard: [0, 1, 2, 3, 4, 5, 6, 7], bead: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
    // bodies of one kind are physically identical, so which body carries which place is free.
    // Chosen from the tumbling as the browser computes it (tools/dumpsim.mjs, tools/shotsearch.mjs):
    // the tour sees reef (body 2), lava (4) and the neon street (3) clearly, and the dive into the
    // tulip field (body 6) has nothing in the way.
    a.place = [7, 5, 1, 3, 2, 6, 0, 4];
    const vis = this.openingCover();
    const sOrder = [8, 9, 10, 11, 12, 13, 14, 15].sort((i, j) => vis[j] - vis[i]);
    const sCol = [4, 3, 0, 1, 5, 2, 6, 7];
    sOrder.forEach((body, rank) => (a.shard[body - 8] = sCol[rank]));
    const bOrder = [16, 17, 18, 19, 20, 21, 22, 23, 24].sort((i, j) => vis[j] - vis[i]);
    bOrder.forEach((body, rank) => (a.bead[body - 16] = rank));
    return a;
  }
  apexBody() {
    let best = -1e9, bi = -1;
    for (let i = 0; i < this.sim.N; i++) {
      const s = simSample(this.sim, i, 0), r = this.sim.defs[i].r * 0.8;
      if (Math.hypot(s.p[0], s.p[1]) < r && s.p[2] > best) { best = s.p[2]; bi = i; }
    }
    return bi;
  }
  openingCover() {
    const sim = this.sim, cover = new Array(sim.N).fill(0);
    const roll = this.roll(0), c = Math.cos(roll), sn = Math.sin(roll);
    const st = [];
    for (let i = 0; i < sim.N; i++) { const s = simSample(sim, i, 0); st.push({ x: c * s.p[0] - sn * s.p[1], y: sn * s.p[0] + c * s.p[1], z: s.p[2], r: sim.defs[i].r * (sim.defs[i].kind === 'shard' ? 0.82 : 1) }); }
    const th0 = -PI / 2 - PI / 12 + roll;
    for (let ir = 0; ir < 60; ir++) for (let ia = 0; ia < 30; ia++) {
      const r = ((ir + 0.5) / 60) * 20, ang = th0 + ((ia + 0.5) / 30) * KAL.WEDGE;
      const x = r * Math.cos(ang), y = r * Math.sin(ang);
      let best = -1e9, bi = -1;
      for (let i = 0; i < st.length; i++) { const p = st[i], k = -p.z / KAL.Z0; const dx = x * k - p.x, dy = y * k - p.y; if (dx * dx + dy * dy < p.r * p.r && p.z > best) { best = p.z; bi = i; } }
      if (bi >= 0) cover[bi] += r * (r < 14 ? 1 : 0.45);
    }
    return cover;
  }

  // world-space (camera frame) state of every piece at sim time s
  pose(s) {
    const live = this.live;
    const roll = live ? live.roll : this.roll(s);
    const qr = _q1.setFromAxisAngle(_zAxis, roll);
    const tmp = { p: [0, 0, 0], q: [0, 0, 0, 1] };
    for (let i = 0; i < this.sim.N; i++) {
      if (live) { const b = live.bodies[i]; tmp.p = bodyCentre(b); tmp.q = b.q; }
      else simSample(this.sim, i, s, tmp);
      const st = this.states[i];
      st.p.set(tmp.p[0], tmp.p[1], tmp.p[2]).applyQuaternion(qr);
      st.q.set(tmp.q[0], tmp.q[1], tmp.q[2], tmp.q[3]).premultiply(qr);
    }
    return roll;
  }
  placeBody(placeIdx) { return this.assign.place.indexOf(placeIdx); }

  setState(s) {
    const roll = this.pose(s);
    const u = this.u;
    for (let i = 0; i < this.sim.N; i++) {
      const d = this.sim.defs[i], st = this.states[i];
      let type, shape, col, ior, size, bound, idx = 0;
      if (d.kind === 'place') { idx = this.assign.place[i]; type = 0; shape = idx; size = 1; bound = 4.2; col = [1, 1, 1]; ior = 1.52; }
      else if (d.kind === 'shard') { const j = this.assign.shard[d.idx]; const c = JEWEL[SHARD_COLORS[j]]; type = 1; shape = 8 + j; col = c[0]; ior = c[1]; size = d.r * 0.98; bound = d.r * 1.22; }
      else { const j = this.assign.bead[d.idx]; const c = JEWEL[BEAD_COLORS[j]]; type = (j === 5 || j === 7 || d.rho < 1.2) ? 3 : 2; shape = 0; col = c[0]; ior = c[1]; size = d.r; bound = d.r * 1.02; }
      u.uPos.value[i].set(st.p.x, st.p.y, st.p.z, bound);
      u.uQuat.value[i].set(st.q.x, st.q.y, st.q.z, st.q.w);
      u.uInfo.value[i].set(shape, type, idx, size);
      u.uCol.value[i].set(col[0], col[1], col[2], ior);
    }
    u.uRoll.value = roll;
    u.uCell.value = this.live ? this.live.cell : simCell(this.sim, s);
    u.uTheta0.value = -PI / 2 - u.uWedge.value / 2 + roll;
    const c = Math.cos(roll), sn = Math.sin(roll);
    u.uChamber.value.set(KAL.D * sn, -KAL.D * c, KAL.RC, KAL.Z1);
    return roll;
  }

  // camera: {pos: Vector3, quat: Quaternion, vfov (deg), shiftY (ndc of the optical axis)}
  setCamera(cam, W, H) {
    const u = this.u;
    u.uCamM.value.compose(cam.pos, cam.quat, _one);
    const ty = Math.tan((cam.vfov * DEG) / 2), tx = ty * (W / H);
    u.uProj.value.set(tx, ty, -(cam.shiftX || 0) * tx, -(cam.shiftY || 0) * ty);
    u.uRes.value.set(W, H);
  }

  render(renderer, target, jx = 0, jy = 0) {
    this.u.uJit.value.set(jx, jy);
    renderer.setRenderTarget(target);
    renderer.render(this.scene, FSQ_CAM);
  }
}
const _q1 = new THREE.Quaternion(), _zAxis = new THREE.Vector3(0, 0, 1), _one = new THREE.Vector3(1, 1, 1);
