// ---------------------------------------------------------------------------
// World 5: the harbour city at dusk. Units: metres. y = 0 is the sea, the quay
// runs along z = 0, +z is the sea and -z is inland. The block with the child's
// window faces the water at z = -34.
// ---------------------------------------------------------------------------
const CITY = {};
const GY = 2.0;                                          // ground level
const HERO = { x0: 8, x1: 38, z0: -48, z1: -34, bay: 3.2, floor: 3.1, winW: 1.4, winH: 1.5, top: 36.6 };
const NSX = i => 2 + 42 * i;                              // north-south streets
const EWZ = j => -56 - 52 * j;                            // east-west streets
const cityDy = (x, z) => { const cx = x / 1000, cz = z / 1000 + P4.z; return -((cx * cx + cz * cz) - P4.z * P4.z) / (2 * PLANET_KM) * 1000; };
const inOldTown = (x, z) => x < -84 && x > -430 && z > -330;
const inTowers = (x, z) => x > 80 && x < 420 && z < -165 && z > -560;

const GLSL_CITY = /* glsl */`
uniform float uTau, uFlip, uSunUp; uniform vec3 uCam; uniform float uFogK;
vec3 skyAmb(vec3 n){ return mix(vec3(0.105,0.080,0.125), vec3(0.20,0.23,0.46), n.y*0.5+0.5); }
float sunVis(vec3 p){
  // beyond the town the hills are already in shadow
  float inTown=(1.0-smoothstep(560.0,680.0,abs(p.x-20.0)))*smoothstep(-1080.0,-960.0,p.z);
  return smoothstep(9.0,30.0, p.y + 5.0*sin(p.x*0.071+p.z*0.053) + 4.0*sin(p.z*0.113))*(0.18+0.82*inTown);
}
vec3 cityLit(vec3 alb, vec3 n, vec3 p){
  vec3 sun=sunThroughAir(uSunDir.y)*3.6;
  vec3 col=alb*sun*max(dot(n,uSunDir),0.0)*1.5*sunVis(p);
  col+=alb*skyAmb(n)*0.80;
  col+=alb*vec3(1.0,0.50,0.17)*0.30*exp(-max(p.y-${GY.toFixed(1)},0.0)/4.5);
  col+=alb*vec3(0.55,0.22,0.12)*max(dot(n,normalize(vec3(uSunDir.x,0.35,uSunDir.z))),0.0)*0.35;
  return col;
}
vec3 cityFog(vec3 col, vec3 p){
  vec3 Vv=uCam-p; float d=length(Vv);
  return mix(col, aerialFog(col,-Vv/d, d*0.001, max(uCam.y,0.0)*0.001, max(p.y,0.0)*0.001), uFogK);
}
float boxCov(float x,float a,float b,float w){ w=max(w,1e-4); return clamp((min(x+w*0.5,b)-max(x-w*0.5,a))/w,0.0,1.0); }
`;

function cityUniforms(extra = {}) {
  return { uSunDir: { value: SUN_DIR }, uTau: CITY.tau, uCam: CITY.cam, uFlip: CITY.flip, uFogK: CITY.fogK, uSunUp: { value: 1 }, ...extra };
}
const cityVertPos = `gl_Position=projectionMatrix*viewMatrix*vec4(wp.x, wp.y*uFlip, wp.z, 1.0);`;

// ------------------------------------------------------------------ facades ---
const GLSL_FACADE = /* glsl */`
// light state of one window: windows switch on one by one as the evening deepens
float windowLit(float h){
  if(h<0.30) return 1.0;
  if(h>0.74) return 0.0;
  float on=14.5+(h-0.30)/0.44*17.5;
  return smoothstep(on,on+0.16,uTau)*(1.0-smoothstep(36.6,37.8,uTau));
}
float litFraction(){ return 0.30+0.44*clamp((uTau-14.5)/17.5,0.0,1.0); }
vec3 lampColor(float h){
  vec3 c=h<0.62?vec3(1.0,0.56,0.20):(h<0.86?vec3(1.0,0.74,0.44):(h<0.95?vec3(0.80,0.87,1.0):vec3(0.35,0.52,1.0)));
  return c;
}
// a lit (or dark) room seen through its window, by ray-box intersection
vec3 roomInterior(vec3 p, vec3 d, vec2 lo, vec2 hi, float seed, vec3 lamp, float lit){
  float depth=3.6;
  d.z=max(d.z,0.05);
  float tx=((d.x>0.0?hi.x:lo.x)-p.x)/(abs(d.x)<1e-4?1e-4:d.x);
  float ty=((d.y>0.0?hi.y:lo.y)-p.y)/(abs(d.y)<1e-4?1e-4:d.y);
  float tz=(depth-p.z)/d.z;
  float t=min(min(tx,ty),tz);
  vec3 h=p+d*t;
  vec2 sz=hi-lo;
  vec2 q=(h.xy-lo)/sz;
  float hs=hash11(seed*91.7);
  vec3 wall=mix(vec3(0.55,0.38,0.25),vec3(0.42,0.46,0.50),step(0.7,hs));
  wall=mix(wall,vec3(0.60,0.30,0.22),step(0.87,hs));
  vec3 alb=wall;
  if(t==tz){
    float shelf=step(abs(q.x-0.25-hs*0.3),0.13)*step(q.y,0.55);
    float books=step(0.5,fract(q.x*38.0))*step(0.5,fract(q.y*7.0));
    alb=mix(alb,vec3(0.10,0.055,0.03)+books*vec3(0.10,0.05,0.02),shelf);
    float pic=step(abs(q.x-0.78+hs*0.1),0.09)*step(abs(q.y-0.62),0.12);
    alb=mix(alb,vec3(0.12,0.2,0.28)+0.3*hash12(floor(q*14.0)+seed),pic);
  } else if(t==ty){ alb=d.y>0.0?vec3(0.70,0.62,0.50):vec3(0.20,0.11,0.055)*(0.8+0.4*step(0.5,fract(h.x*3.0))); }
  else alb=wall*0.82;
  vec3 lp=vec3(mix(lo.x,hi.x,0.3+0.4*hash11(seed*7.3)), mix(lo.y,hi.y,0.70), 1.7+hs);
  vec3 L=lp-h;
  float fall=1.0/(1.0+dot(L,L)*0.42);
  vec3 col=alb*lamp*(fall*2.4+0.12)*lit+alb*vec3(0.010,0.013,0.028);
  // the lamp itself, and now and then somebody's silhouette
  vec3 oc=lp-p; float tl=dot(oc,d)/dot(d,d); vec3 near=p+d*tl-lp;
  if(tl<t) col+=lamp*lit*(smoothstep(0.030,0.012,dot(near,near))*2.6+exp(-dot(near,near)*14.0)*0.55);
  float tp=(1.6-p.z)/d.z;
  if(hash11(seed*3.1)>0.80&&tp<t){
    vec2 hp=(p+d*tp).xy-vec2(mix(lo.x,hi.x,0.68),lo.y);
    float body=step(length((hp-vec2(0.0,1.25))*vec2(1.0,1.0)),0.15)+step(length((hp-vec2(0.0,0.62))*vec2(2.3,1.05)),0.52);
    col*=1.0-0.82*clamp(body,0.0,1.0);
  }
  return col;
}
`;

const FACADE_FRAG = (extraDecl) => /* glsl */`
  ${extraDecl}
  void main(){
    vec3 n=normalize(vN);
    vec3 V=normalize(uCam-vW);
    float style=floor(vInfo.x+0.5), seed=vInfo.y;
    if(n.y>0.5){
      vec2 q=vL.xz;
      float edge=min(vSize.x*0.5-abs(q.x), vSize.z*0.5-abs(q.y));
      vec3 alb=vec3(0.085,0.08,0.078)*(1.0+0.35*snoise(vec3(vW.xz*0.9,seed)));
      alb=mix(vTint*0.8,alb,smoothstep(0.25,0.45,edge));
      vec3 col=cityLit(alb,n,vW);
      gl_FragColor=vec4(cityFog(col,vW),1.0); return;
    }
    bool side=abs(n.x)>0.5;
    float faceW=side?vSize.z:vSize.x;
    float u=side? -vL.z*sign(n.x)+faceW*0.5 : vL.x*sign(n.z)+faceW*0.5;
    float v=vL.y;
    float faceId=side?(n.x>0.0?0.0:1.0):(n.z>0.0?2.0:3.0);
    vec3 tu=side?vec3(0.0,0.0,-sign(n.x)):vec3(sign(n.z),0.0,0.0);
    bool round_=style>5.5;
    if(round_){ faceW=3.14159*vSize.x; u=(atan(vL.x,vL.z)+3.14159)*vSize.x*0.5; faceId=4.0; tu=vec3(n.z,0.0,-n.x); style=2.0; }
    bool glassy=style==2.0;
    float fh=vInfo.z;
    float bays=max(1.0,floor(faceW/vInfo.w+0.5));
    float bw=faceW/bays;
    float floors=max(1.0,floor((vSize.y-0.5)/fh));
    vec2 g=vec2(u/bw, v/fh);
    vec2 cell=floor(g), f=g-cell;
    vec2 fw=fwidth(g);
    vec2 a=vec2(0.25,0.27), b=vec2(0.75,0.81);
    if(style==1.0){ a=vec2(0.23,0.24); b=vec2(0.77,0.83); }
    if(style==2.0){ a=vec2(0.035,0.07); b=vec2(0.965,0.90); }
    if(style==3.0){ a=vec2(0.0,0.34); b=vec2(1.0,0.80); }
    if(style==4.0){ a=vec2(0.31,0.30); b=vec2(0.69,0.74); }
    bool shop=cell.y<0.5&&style<1.5;
    if(shop){ a=vec2(0.07,0.04); b=vec2(0.93,0.74); }
    float cov=boxCov(f.x,a.x,b.x,fw.x)*boxCov(f.y,a.y,b.y,fw.y);
    if(cell.y>floors-0.5) cov=0.0;
    float lod=smoothstep(0.30,0.85,max(fw.x,fw.y));
    float avgCov=(b.x-a.x)*(b.y-a.y)*step(g.y,floors);
    cov=mix(cov,avgCov,lod);

    // ---- wall ----
    float px=max(fwidth(u),fwidth(v));
    vec3 alb=vTint;
    alb*=1.0+0.16*snoise(vec3(u*0.35,v*0.35,seed*13.0))*(1.0-lod)+0.07*snoise(vec3(u*3.0,v*0.4,seed))*smoothstep(0.2,0.03,px);
    if(style==1.0||style==4.0&&seed>0.5){
      float k=smoothstep(0.045,0.012,px);
      float row=floor(v/0.085);
      float bx=u/0.23+0.5*mod(row,2.0);
      float mortar=max(1.0-smoothstep(0.03,0.09,fract(v/0.085)), 1.0-smoothstep(0.015,0.05,fract(bx)));
      float tone=hash12(vec2(floor(bx),row)+seed*31.0);
      vec3 brick=alb*(0.72+0.6*tone);
      alb=mix(alb, mix(brick,vec3(0.34,0.31,0.27),mortar*0.85), k);
    }
    // floor lines, sills, cornice
    float band=boxCov(f.y,0.955,1.0,fw.y)*(1.0-lod);
    alb=mix(alb,alb*1.5+0.02,band*step(style,1.5));
    if(style!=2.0&&style!=3.0&&!shop){
      float sill=boxCov(f.x,a.x-0.04,b.x+0.04,fw.x)*boxCov(f.y,a.y-0.055,a.y,fw.y);
      float lintel=boxCov(f.x,a.x-0.03,b.x+0.03,fw.x)*boxCov(f.y,b.y,b.y+0.05,fw.y);
      alb=mix(alb,vec3(0.40,0.36,0.30),clamp(sill+lintel,0.0,1.0)*(1.0-lod));
      alb*=1.0-0.25*boxCov(f.x,a.x,b.x,fw.x)*boxCov(f.y,a.y-0.2,a.y-0.055,fw.y)*(1.0-lod);
    }
    if(glassy) alb=vTint*0.30;
    float top=smoothstep(vSize.y-0.5,vSize.y-0.35,v);
    alb=mix(alb,vTint*1.35+0.03,top*(style==2.0?0.3:1.0));
    vec3 col=cityLit(alb,n,vW);

    // ---- windows ----
    float h=hash13(vec3(cell,seed*517.0+faceId*7.31));
    float h2=hash13(vec3(cell.yx+11.0,seed*213.0+faceId));
    float h3=hash13(vec3(cell+29.0,seed*97.0+faceId*3.0));
    if(style==3.0) h=mix(h,hash13(vec3(cell.y,floor(cell.x/3.0),seed*77.0+faceId)),0.65);
    if(glassy) h=clamp(hash13(vec3(cell.y,floor(cell.x/5.0),seed*77.0+faceId))*0.86+h*0.30,0.0,1.0);
    float lit=windowLit(h);
    if(shop) lit=step(0.18,h);
    vec3 lamp=lampColor(h2);
    if(glassy) lamp=mix(lamp,mix(vec3(1.0,0.78,0.50),vec3(0.75,0.88,1.0),step(0.66,hash11(seed*31.0))),0.7);
    if(shop) lamp=mix(vec3(1.0,0.62,0.28),vec3(1.0,0.80,0.55),h2);
    float power=(0.55+1.5*h3*h3)*(shop?1.25:1.0)*(glassy?0.52:1.0);

    vec3 R=reflect(-V,n);
    float fres=0.04+0.96*pow(1.0-max(dot(V,n),0.0),5.0);
    if(style==2.0||style==3.0) fres=min(1.0,fres*1.6+0.12);
    vec3 rd=R; rd.y=abs(rd.y)*0.9+0.02;
    vec3 refl=duskSky(rd)*(R.y<0.0?0.35:1.0);
    refl*=0.9+0.2*snoise(vec3(R*7.0+seed*5.0));
    if(glassy){ refl*=0.45+vTint*4.6; refl*=1.0-0.45*boxCov(f.y,0.90,1.0,fw.y)*(1.0-lod); }
    vec3 glass=refl*fres*0.9+vec3(0.006,0.009,0.018);

    vec3 wcol;
    float closeK=smoothstep(0.085,0.030,max(fw.x,fw.y));
    vec3 flatLit=lamp*power*(0.75+0.35*smoothstep(a.y,b.y,f.y));
    // curtains and blinds
    float wx=(f.x-a.x)/(b.x-a.x), wy=(f.y-a.y)/(b.y-a.y);
    float cur=0.0;
    if(style!=2.0&&!shop){
      float cw=h3>0.55?0.30:0.14;
      cur=max(1.0-smoothstep(cw-0.04,cw,wx+0.03*sin(wy*9.0)), smoothstep(1.0-cw,1.04-cw,wx-0.03*sin(wy*7.0)))*step(0.35,hash11(h*57.0));
      if(h2>0.78&&h3<0.6) cur=max(cur,step(0.62-h3*0.4,wy));
    }
    if(style==2.0) cur=step(0.6,hash11(h*19.0))*step(0.72,wy);
    float folds=0.65+0.35*sin(wx*52.0+h*40.0);
    vec3 curCol=mix(vec3(0.9,0.55,0.35),vec3(0.55,0.68,0.75),step(0.6,h3));
    if(closeK>0.0){
      vec3 d=-V;
      vec3 ld=vec3(dot(d,tu),d.y,-dot(d,n));
      vec3 inner=roomInterior(vec3(u,v,0.0),ld,vec2(cell.x*bw,cell.y*fh+0.05),vec2((cell.x+1.0)*bw,(cell.y+1.0)*fh-0.15),h*313.0+seed,lamp*power*0.85,lit);
      inner=mix(inner,curCol*lamp*power*0.55*folds*lit+vec3(0.01),cur);
      vec3 detailed=inner*(1.0-fres*0.6)+refl*fres*0.55;
      vec3 simple=mix(glass, mix(flatLit,curCol*lamp*power*0.5,cur*0.8)+refl*fres*0.25, lit);
      wcol=mix(simple,detailed,closeK);
      // frames and mullions
      vec2 pw=vec2(bw,fh);
      vec2 dd=min(f-a,b-f)*pw;
      float fr=1.0-smoothstep(0.05,0.065,min(dd.x,dd.y));
      fr=max(fr,1.0-smoothstep(0.018,0.030,abs(wx-0.5)*(b.x-a.x)*bw));
      if(style!=2.0) fr=max(fr,1.0-smoothstep(0.016,0.028,abs(wy-0.68)*(b.y-a.y)*fh));
      vec3 frameCol=cityLit(style==2.0?vec3(0.05,0.06,0.07):(seed>0.4?vec3(0.55,0.52,0.47):vec3(0.06,0.05,0.045)),n,vW)+lamp*lit*0.03;
      wcol=mix(wcol,frameCol,fr*closeK);
      // the reveal shades the top of the opening
      wcol*=1.0-0.45*closeK*smoothstep(0.88,1.0,wy);
    } else {
      wcol=mix(glass, mix(flatLit,curCol*lamp*power*0.5,cur*0.8)+refl*fres*0.2, lit);
    }
    // far away a cell holds many windows: use their average
    float lf=litFraction();
    vec3 avg=mix(glass, vec3(1.0,0.64,0.30)*1.05, lf*(0.75+0.5*hash12(floor(cell*0.34)+seed*9.0)));
    if(glassy){
      // towers keep some bands of lit floors from afar instead of going flat grey
      float band=mix(hash12(vec2(floor(cell.y/5.0),seed*31.0)),0.5,smoothstep(1.5,4.0,fw.y));
      avg=mix(glass*0.62, vec3(0.95,0.56,0.22)*(0.15+1.7*band*band), lf*0.62);
    }
    wcol=mix(wcol,avg,lod);

    col=mix(col,wcol,cov);
    // light spilling onto the wall around bright windows
    col+=lamp*lit*power*0.012*(1.0-cov)*(1.0-lod);
    // vertical fins and crown lights on the towers
    if(glassy&&seed<0.45){ float fin=boxCov(fract(g.x*0.5),0.0,0.09,fw.x*0.5); col=mix(col,cityLit(vec3(0.36,0.33,0.29),n,vW),fin*(1.0-lod*0.6)); }
    if(glassy&&seed>0.55) col+=mix(vec3(1.0,0.55,0.2),vec3(0.3,0.6,1.0),step(0.8,seed))*smoothstep(vSize.y-2.6,vSize.y-2.2,v)*(1.0-smoothstep(vSize.y-1.0,vSize.y-0.6,v))*1.6;
    gl_FragColor=vec4(cityFog(col,vW),1.0);
  }`;

function instancedBoxes(list, mat, geometry) {
  // list entries: [x, yBase, z, w, h, d, style, seed, floorH, bayW, r, g, b]
  const base = geometry || new THREE.BoxGeometry(1, 1, 1);
  base.translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('normal', base.attributes.normal);
  const n = list.length;
  const aPos = new Float32Array(n * 3), aSize = new Float32Array(n * 3), aInfo = new Float32Array(n * 4), aTint = new Float32Array(n * 3);
  list.forEach((b, i) => {
    aPos.set([b[0], b[1], b[2]], i * 3); aSize.set([b[3], b[4], b[5]], i * 3);
    aInfo.set([b[6], b[7], b[8], b[9]], i * 4); aTint.set([b[10], b[11], b[12]], i * 3);
  });
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 3));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 3));
  g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 4));
  g.setAttribute('aTint', new THREE.InstancedBufferAttribute(aTint, 3));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

function facadeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `attribute vec3 aPos, aSize, aTint; attribute vec4 aInfo; uniform float uFlip;
      varying vec3 vN, vW, vL, vSize, vTint; varying vec4 vInfo;
      void main(){ vec3 l=position*aSize; vec3 wp=aPos+l; vL=l; vW=wp; vN=normal; vSize=aSize; vTint=aTint; vInfo=aInfo; ${cityVertPos} }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + GLSL_FACADE +
      FACADE_FRAG('varying vec3 vN, vW, vL, vSize, vTint; varying vec4 vInfo;'),
    side: THREE.DoubleSide,
  });
}

// pitched, tiled roofs: aInfo.x = 1 turns the ridge to run north-south
function roofMesh(list) {
  const pos = [], nrm = [], par = [];
  const tri = (a, b, c, n, pa, pb, pc) => { pos.push(...a, ...b, ...c); nrm.push(...n, ...n, ...n); par.push(...pa, ...pb, ...pc); };
  const h = 0.5;
  const s = 1 / Math.hypot(1, h);
  // slopes (kind 0) and gables (kind 1)
  tri([-h, 0, h], [h, 0, h], [h, 1, 0], [0, h * s, s], [0, 0, 0], [1, 0, 0], [1, 1, 0]);
  tri([-h, 0, h], [h, 1, 0], [-h, 1, 0], [0, h * s, s], [0, 0, 0], [1, 1, 0], [0, 1, 0]);
  tri([h, 0, -h], [-h, 0, -h], [-h, 1, 0], [0, h * s, -s], [0, 0, 0], [1, 0, 0], [1, 1, 0]);
  tri([h, 0, -h], [-h, 1, 0], [h, 1, 0], [0, h * s, -s], [0, 0, 0], [1, 1, 0], [0, 1, 0]);
  tri([h, 0, h], [h, 0, -h], [h, 1, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1], [0.5, 1, 1]);
  tri([-h, 0, -h], [-h, 0, h], [-h, 1, 0], [-1, 0, 0], [0, 0, 1], [1, 0, 1], [0.5, 1, 1]);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('par', new THREE.Float32BufferAttribute(par, 3));
  const n = list.length;
  const aPos = new Float32Array(n * 3), aSize = new Float32Array(n * 3), aInfo = new Float32Array(n * 4), aTint = new Float32Array(n * 3);
  list.forEach((b, i) => {
    aPos.set([b[0], b[1], b[2]], i * 3); aSize.set([b[3], b[4], b[5]], i * 3);
    aInfo.set([b[6], b[7], 0, 0], i * 4); aTint.set([b[8], b[9], b[10]], i * 3);
  });
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 3));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 3));
  g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 4));
  g.setAttribute('aTint', new THREE.InstancedBufferAttribute(aTint, 3));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `attribute vec3 aPos, aSize, aTint, par; attribute vec4 aInfo; uniform float uFlip;
      varying vec3 vN, vW, vPar, vTint; varying vec2 vTile; varying float vSeed;
      void main(){
        // aSize = (length along the ridge, rise, span)
        vec3 l=position*aSize;
        vec3 nn=normalize(normal/aSize);
        if(aInfo.x>0.5){ l=vec3(l.z,l.y,-l.x); nn=vec3(nn.z,nn.y,-nn.x); }
        vec3 wp=aPos+l; vW=wp; vN=nn; vPar=par; vTint=aTint; vSeed=aInfo.y;
        vTile=vec2(par.x*aSize.x, par.y*length(vec2(aSize.y,aSize.z*0.5)));
        ${cityVertPos}
      }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + /* glsl */`
      varying vec3 vN, vW, vPar, vTint; varying vec2 vTile; varying float vSeed;
      void main(){
        vec3 n=normalize(vN);
        vec3 col;
        if(vPar.z<0.5){
          float px=max(fwidth(vTile.x),fwidth(vTile.y));
          float k=smoothstep(0.16,0.05,px);
          float row=floor(vTile.y/0.30);
          float tx=vTile.x/0.24+0.5*mod(row,2.0);
          float curve=sin(fract(tx)*3.14159);
          float lap=smoothstep(0.0,0.22,fract(vTile.y/0.30));
          float tone=hash12(vec2(floor(tx),row)+vSeed*17.0);
          vec3 alb=vTint*(1.0+0.22*snoise(vec3(vTile*0.6,vSeed*9.0)));
          alb*=mix(1.0,(0.55+0.7*tone)*(0.45+0.55*lap)*(0.7+0.45*curve),k);
          alb=mix(alb,vec3(0.09,0.10,0.055),smoothstep(0.25,0.7,snoise(vec3(vW*0.45+3.0)))*0.45);
          vec3 bn=normalize(n+vec3(cos(fract(tx)*3.14159),0.0,0.0)*0.35*k);
          col=cityLit(alb,bn,vW);
          // the damp tiles catch the sky
          vec3 V=normalize(uCam-vW); vec3 R=reflect(-V,bn); R.y=abs(R.y);
          col+=duskSky(R)*(0.015+0.10*pow(1.0-max(dot(V,bn),0.0),4.0));
          col*=1.0+0.35*(1.0-smoothstep(0.0,0.05,1.0-vPar.y));
        } else col=cityLit(vTint.bgr*0.4+vec3(0.12,0.10,0.08),n,vW);
        gl_FragColor=vec4(cityFog(col,vW),1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- city plan ---
const WALLS = [[0.46, 0.31, 0.19], [0.55, 0.43, 0.29], [0.40, 0.17, 0.10], [0.58, 0.53, 0.44], [0.20, 0.23, 0.28], [0.48, 0.25, 0.17], [0.30, 0.36, 0.38], [0.52, 0.36, 0.30], [0.34, 0.30, 0.22]];
const TILES = [[0.34, 0.085, 0.040], [0.42, 0.14, 0.060], [0.26, 0.075, 0.045], [0.38, 0.19, 0.085], [0.12, 0.11, 0.12]];

function planCity() {
  const R = mulberry32(4242);
  const boxes = [], roofs = [], clutter = [], trees = [], towers = [];
  const wall = () => WALLS[(R() * WALLS.length) | 0];
  const house = (x, z, w, d, floors, tileIdx) => {
    const fh = 2.85, h = floors * fh + 0.35, y = GY + cityDy(x, z) - 0.05;
    const c = wall(), seed = R();
    boxes.push([x, y, z, w, h, d, 4, seed, fh, 2.3 + R() * 0.7, c[0] * 1.05, c[1] * 1.05, c[2] * 1.05]);
    const t = TILES[tileIdx ?? ((R() * TILES.length) | 0)];
    const along = w >= d ? 0 : 1;
    const len = along ? d : w, span = along ? w : d;
    const rise = span * (0.28 + R() * 0.14);
    roofs.push([x, y + h, z, len + 0.5, rise, span + 0.7, along, seed, t[0], t[1], t[2]]);
    if (R() < 0.6) {
      const cx = x + (R() - 0.5) * w * 0.6, cz = z + (R() - 0.5) * d * 0.3;
      clutter.push([cx, y + h + rise * 0.35, cz, 0.55, rise * 0.75 + 0.5, 0.55, 5, R(), 9, 9, 0.22, 0.10, 0.07]);
    }
  };
  const block = (x, z, w, d, floors, style) => {
    const fh = style === 2 ? 3.5 : 3.1, h = floors * fh + 0.9, y = GY + cityDy(x, z) - 0.05;
    const c = style === 2 ? [0.10, 0.12, 0.15] : wall();
    boxes.push([x, y, z, w, h, d, style, R(), fh, style === 2 ? 1.9 : style === 3 ? 4.0 : 2.7 + R() * 0.8, c[0], c[1], c[2]]);
    // roof furniture
    const n = 1 + ((R() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const s = 1.2 + R() * 2.2;
      clutter.push([x + (R() - 0.5) * (w - 4), y + h, z + (R() - 0.5) * (d - 4), s, 0.7 + R() * 1.8, s * (0.6 + R() * 0.7), 5, R(), 9, 9, 0.16, 0.15, 0.15]);
    }
    return y + h;
  };

  // ---- the old quarter: dense, small, irregular ----
  for (let z = -37; z > -330; z -= 13.5) {
    let x = -428 + R() * 5;
    while (x < -86) {
      const w = 6.5 + R() * 6.5, d = 8 + R() * 3.5;
      const lane = R() < 0.10;
      const church = Math.hypot(x + w / 2 + 232, z + 170) < 30;
      if (!lane && !church) house(x + w / 2 + (R() - 0.5), z - d / 2 + (R() - 0.5) * 2.2 + Math.sin(x * 0.045) * 3.5, w, d, 2 + ((R() * 2.6) | 0));
      x += w + (lane ? 0 : 0.25 + (R() < 0.12 ? 3 : 0));
    }
  }

  // ---- the modern grid ----
  for (let i = -16; i <= 15; i++) {
    for (let j = -1; j < 19; j++) {
      const bx0 = NSX(i) + 5, bx1 = NSX(i + 1) - 5;
      const bz1 = j < 0 ? -34 : EWZ(j) - 6, bz0 = j < 0 ? -50 : EWZ(j) - 46;
      const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
      if (bx1 > 655 || bx0 < -615 || bz0 < -1015) continue;
      if (inOldTown(cx, cz) || inOldTown(bx0, cz) || inOldTown(bx1, cz)) continue;
      if (i === 0 && j < 0) continue;                              // the block with our window
      const outer = Math.abs(cx - 20) > 440 || cz < -760;
      if (R() < (outer ? 0.12 : 0.045) && j >= 0) {                 // a park
        for (let k = 0; k < 40; k++) trees.push([bx0 + R() * (bx1 - bx0), bz0 + R() * (bz1 - bz0), 2.2 + R() * 2]);
        continue;
      }
      if (inTowers(cx, cz) && R() < 0.78 && j >= 0) { towers.push([cx + (R() - 0.5) * 4, cz + (R() - 0.5) * 4, R(), R()]); continue; }
      const northView = cx > -45 && cx < 150 && cz > -300;         // keep the view from the window open
      if (outer) {
        for (let a = 0; a < 3; a++) for (let b = 0; b < (j < 0 ? 1 : 3); b++) {
          if (R() < 0.18) continue;
          const w = 7 + R() * 3, d = 7 + R() * 3;
          house(bx0 + 5 + a * 11 + R(), bz1 - 5 - b * 13.5, w, d, 1 + ((R() * 2.4) | 0));
        }
        continue;
      }
      if (j < 0) {                                                  // the waterfront row
        let x = bx0;
        while (x < bx1 - 6) {
          const w = Math.min(bx1 - x, 10 + R() * 14);
          if (R() < 0.35) house(x + w / 2, -41, w - 0.4, 13, 3 + ((R() * 2) | 0));
          else block(x + w / 2, -41, w - 0.5, 14, 4 + ((R() * 4.5) | 0), R() < 0.5 ? 1 : 0);
          x += w;
        }
        continue;
      }
      const nx = R() < 0.5 ? 1 : 2, nz = R() < 0.35 ? 1 : 2;
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        const w = (bx1 - bx0) / nx - 1.5, d = (bz1 - bz0) / nz - 2;
        const x = bx0 + (a + 0.5) * (bx1 - bx0) / nx, z = bz0 + (b + 0.5) * (bz1 - bz0) / nz;
        const central = Math.exp(-((cx - 60) ** 2 + (cz + 260) ** 2) / (280 * 280));
        let floors = 2 + Math.floor(R() * 4 + central * 6 * R());
        if (northView) floors = Math.min(floors, 3 + ((R() * 3) | 0));
        const style = R() < 0.4 ? 1 : R() < 0.75 ? 0 : 3;
        if (northView && R() < 0.4) house(x, z, Math.min(w, 14), Math.min(d, 11), 2 + ((R() * 3) | 0));
        else block(x, z, w, d, floors, style);
      }
    }
  }

  // ---- towers: five kinds of silhouette ----
  CITY.beacons = [];
  const rounds = [];
  const GLASS = [[0.09, 0.13, 0.18], [0.07, 0.16, 0.15], [0.19, 0.12, 0.07], [0.14, 0.14, 0.17], [0.08, 0.10, 0.20]];
  towers.forEach(([x, z, r1, r2], idx) => {
    const centre = Math.exp(-((x - 215) ** 2 + (z + 350) ** 2) / (150 * 150));
    const h = 38 + centre * 150 * (0.5 + 0.6 * r1) + r2 * 34;
    const w = 17 + r2 * 8, d = 17 + r1 * 9;
    const y = GY + cityDy(x, z);
    const seed = fract(r1 * 7.77 + r2 * 3.1);
    const tint = GLASS[(idx * 3 + 1) % GLASS.length];
    const kind = (idx * 7 + 2) % 5;
    const fh = 3.6;
    block(x, z, w + 6, d + 6, 3, 3);                                // podium
    let top = y + 10;
    const mast = (len) => { clutter.push([x, top, z, 0.5, len, 0.5, 5, r1, 9, 9, 0.2, 0.2, 0.22]); CITY.beacons.push([x, top + len + 0.5, z, idx]); };
    if (kind === 0) {                       // glass slab with a setback
      boxes.push([x, top, z, w, h * 0.72, d, 2, seed, fh, 1.8, ...tint]); top += h * 0.72;
      boxes.push([x, top, z, w * 0.72, h * 0.28, d * 0.72, 2, fract(seed + 0.37), fh, 1.8, ...tint]); top += h * 0.28;
      clutter.push([x, top, z, w * 0.3, 3, d * 0.3, 5, r1, 9, 9, 0.12, 0.12, 0.13]); top += 3;
      if (h > 100) mast(15);
    } else if (kind === 1) {                // round glass tower
      rounds.push([x, top, z, w, h, w, 6, seed, fh, 1.7, ...tint]); top += h;
      rounds.push([x, top, z, w * 0.78, 5, w * 0.78, 6, 0.9, 5, 1.7, ...tint]); top += 5;
      mast(h > 100 ? 18 : 6);
    } else if (kind === 2) {                // stepped stone tower
      const stone = [[0.45, 0.35, 0.24], [0.52, 0.46, 0.36], [0.36, 0.20, 0.13]][idx % 3];
      const steps = [[1.0, 0.50], [0.80, 0.24], [0.60, 0.16], [0.40, 0.10]];
      for (const [s2, f] of steps) {
        boxes.push([x, top, z, w * s2, h * f, d * s2, 0, fract(seed + s2), 3.3, 2.4, ...stone]); top += h * f;
        boxes.push([x, top, z, w * s2 + 0.9, 0.7, d * s2 + 0.9, 5, seed, 999, 999, stone[0] * 1.2, stone[1] * 1.2, stone[2] * 1.2]); top += 0.7;
      }
      roofs.push([x, top, z, w * 0.38, 9, d * 0.38, 0, seed, 0.07, 0.20, 0.17]); top += 8;
      mast(9);
    } else if (kind === 3) {                // slender, with a pitched glass crown
      const ww = w * 0.8, dd = d * 0.8;
      boxes.push([x, top, z, ww, h * 1.05, dd, 2, seed, fh, 1.5, ...tint]); top += h * 1.05;
      roofs.push([x, top, z, ww, ww * 0.9, dd, 0, seed, 0.10, 0.14, 0.17]); top += ww * 0.9;
      mast(8);
    } else {                                // a pair of ribbon-window slabs
      const stone = [0.50, 0.50, 0.50];
      boxes.push([x - w * 0.27, top, z, w * 0.46, h * 0.92, d * 1.1, 3, seed, fh, 4.0, ...stone]);
      boxes.push([x + w * 0.27, top, z - 3, w * 0.46, h * 0.70, d, 3, fract(seed + 0.5), fh, 4.0, ...stone]);
      top += h * 0.92;
      clutter.push([x - w * 0.27, top, z, w * 0.2, 2.5, d * 0.3, 5, r1, 9, 9, 0.2, 0.2, 0.2]);
    }
  });

  // ---- church ----
  {
    const x = -232, z = -170, y = GY + cityDy(x, z);
    const stone = [0.50, 0.42, 0.30];
    boxes.push([x + 16, y, z, 24, 13, 13, 4, 0.2, 9, 4.0, ...stone]);
    roofs.push([x + 16, y + 13, z, 24.8, 6.5, 14, 0, 0.3, 0.12, 0.11, 0.12]);
    boxes.push([x, y, z, 9, 32, 9, 5, 0.1, 9, 9, ...stone]);
    boxes.push([x, y + 32, z, 10, 1.0, 10, 5, 0.1, 9, 9, 0.35, 0.30, 0.22]);
    boxes.push([x, y + 33, z, 7.4, 6.5, 7.4, 4, 0.05, 6.0, 2.4, ...stone]);
    CITY.church = [x, y, z];
  }
  // ---- thin out the edges so the town frays instead of ending in a line ----
  const ragged = townEdgeCPU;
  const keep = b => ragged(b[0], b[2]) > 0 || b[2] > -45;
  const out = { boxes: boxes.filter(keep), roofs: roofs.filter(keep), clutter: clutter.filter(keep), trees, rounds };
  for (let i = 0; i < 520; i++) {
    const x = -640 + R() * 1320, z = -1040 + R() * 1000;
    const e = ragged(x, z);
    if (e < 0 && e > -75 && z < -60) out.trees.push([x, z, 2.0 + R() * 2.2]);
  }
  // suburbs on the surrounding land
  let placed = 0, guard = 0;
  while (placed < 900 && guard++ < 30000) {
    const x = -1250 + R() * 2500, z = -1750 + R() * 1720;
    if (x > -628 && x < 668 && z > -1028) continue;
    const kx = x / 1000, kz = z / 1000 + P4.z;
    const [h, sdf] = coastAt(kx, kz);
    if (sdf < 0.035) continue;
    const slope = Math.hypot(coastAt(kx + 0.012, kz)[0] - h, coastAt(kx, kz + 0.012)[0] - h) / 0.012;
    if (slope > 0.45) continue;
    const dist = Math.hypot(Math.max(0, Math.abs(x - 20) - 640), Math.max(0, -1020 - z));
    if (R() > Math.exp(-dist / 230) * clamp01(fbm2(x * 0.006, z * 0.006, 3) * 2.5 + 0.55)) continue;
    const w = 6 + R() * 5, d = 7 + R() * 3, floors = 1 + ((R() * 2.2) | 0), hh = floors * 2.85 + 0.35;
    const y = h * 1000 + cityDy(x, z) - 0.8;
    const c = WALLS[(R() * WALLS.length) | 0], t = TILES[(R() * TILES.length) | 0];
    out.boxes.push([x, y, z, w, hh + 0.8, d, 4, R(), 2.85, 2.5, c[0], c[1], c[2]]);
    out.roofs.push([x, y + hh + 0.8, z, w + 0.5, d * 0.34, d + 0.7, 0, R(), t[0], t[1], t[2]]);
    placed++;
  }
  return out;
}

// the town's outline on the CPU, matching townEdge in shape if not in detail
function townEdgeCPU(x, z) {
  const r = 470, dx = Math.abs(x - 20) - 640 + r, dz = Math.abs(z + 380) - 640 + r;
  const inside = -(Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r);
  return inside - 45 - 240 * fbm2(x * 0.0052, z * 0.0052, 3) - 70 * noise2(x * 0.019, z * 0.019);
}

// --------------------------------------------------------------- ground ------
function buildGround(scene) {
  const g = new THREE.PlaneGeometry(1290, 1030, 129, 103);
  g.rotateX(-Math.PI / 2);
  g.translate(20, 0, -515);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, GY + cityDy(p.getX(i), Math.min(p.getZ(i), -0.1)));
  const mat = new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `uniform float uFlip; varying vec3 vW; void main(){ vec3 wp=position; vW=wp; ${cityVertPos} }`,
    fragmentShader: GLSL_NOISE + GLSL_TOWN + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + /* glsl */`
      varying vec3 vW;
      float glowAt(vec2 d, float k){ return exp(-dot(d,d)*k); }
      void main(){
        float x=vW.x, z=vW.z;
        vec2 q=vec2(x,z);
        float px=max(fwidth(x),fwidth(z));
        float dNS=abs(mod(x-2.0+21.0,42.0)-21.0);
        float dEW=abs(mod(z+56.0+26.0,52.0)-26.0);
        bool old=x<-84.0&&x>-430.0&&z>-330.0;
        bool grid=!old&&z<-30.0;
        float road=0.0, walk=0.0;
        if(z>-8.0) walk=1.0;
        else if(z>-24.0) road=1.0;
        else if(grid){
          road=max(boxCov(dNS,-1.0,3.8,px), (z<-40.0?boxCov(dEW,-1.0,4.5,px):0.0));
          walk=max(boxCov(dNS,3.8,5.6,px), (z<-40.0?boxCov(dEW,4.5,6.5,px):0.0))*(1.0-road);
        }
        float n=snoise(vec3(q*0.17,1.0)), n2=snoise(vec3(q*1.9,3.0));
        vec3 alb=vec3(0.060,0.052,0.045)*(1.0+0.35*n);
        if(old){
          vec3 v=voronoi3(vec3(q*3.6,0.5));
          float cob=smoothstep(0.02,0.14,v.y-v.x);
          alb=vec3(0.085,0.070,0.055)*mix(1.0,0.45+0.75*cob+0.2*v.z,smoothstep(0.2,0.05,px))*(1.0+0.3*n);
        }
        // paving slabs
        vec2 slab=q/vec2(0.9,0.6); slab.x+=0.5*mod(floor(slab.y),2.0);
        float joint=max(1.0-smoothstep(0.01,0.045,fract(slab.x)),1.0-smoothstep(0.02,0.07,fract(slab.y)));
        vec3 pav=vec3(0.17,0.135,0.105)*(0.85+0.3*hash12(floor(slab)))*(1.0-0.5*joint*smoothstep(0.12,0.03,px));
        pav=mix(vec3(0.16,0.13,0.10),pav,smoothstep(0.5,0.1,px));
        alb=mix(alb,pav,walk);
        vec3 asphalt=vec3(0.028,0.028,0.032)*(1.0+0.25*n2*smoothstep(0.4,0.1,px)+0.2*n);
        alb=mix(alb,asphalt,road);
        // markings and tram rails on the waterfront road
        if(z<-8.0&&z>-24.0){
          float dash=step(0.5,fract(x/6.0));
          float mark=boxCov(z,-11.9,-11.75,px)*dash+boxCov(z,-20.1,-19.95,px)*dash+boxCov(z,-16.05,-15.95,px);
          alb=mix(alb,vec3(0.42,0.38,0.28),clamp(mark,0.0,1.0)*0.7);
          float rail=boxCov(z,-13.78,-13.66,px)+boxCov(z,-12.38,-12.26,px)+boxCov(z,-18.28,-18.16,px)+boxCov(z,-19.68,-19.56,px);
          alb=mix(alb,vec3(0.22,0.22,0.24),clamp(rail,0.0,1.0));
        } else if(grid&&road>0.5){
          float mk=boxCov(dNS,-0.07,0.07,px)*step(0.5,fract(z/5.0))*step(6.0,dEW)+boxCov(dEW,-0.07,0.07,px)*step(0.5,fract(x/5.0))*step(5.0,dNS);
          alb=mix(alb,vec3(0.36,0.33,0.25),clamp(mk,0.0,1.0)*0.6);
          float zebra=step(0.5,fract(x/1.1))*boxCov(dEW,5.2,7.6,px)*step(dNS,3.6);
          alb=mix(alb,vec3(0.45,0.42,0.36),zebra*0.6*smoothstep(0.6,0.2,px));
        }
        // ragged edge: gardens and fields instead of paving
        float edge=townEdge(vec2(x,z));
        if(edge<0.0&&z<-30.0) discard;                 // beyond the ragged edge the land itself shows
        float country=(1.0-smoothstep(-12.0,16.0,edge))*step(z,-30.0);
        vec3 fieldCol=mix(vec3(0.045,0.070,0.026),vec3(0.115,0.090,0.040),smoothstep(-0.2,0.5,snoise(vec3(floor(q/34.0)*0.7,1.0))))*(1.0+0.35*n2*smoothstep(0.7,0.2,px)+0.25*n);
        alb=mix(alb,fieldCol,country);
        road*=1.0-country; walk*=1.0-country;
        vec3 N=vec3(0.0,1.0,0.0);
        vec3 col=cityLit(alb,N,vW)*0.75;
        // wet from the evening shower: puddles mirror the sky
        float puddle=smoothstep(0.08,0.45,snoise(vec3(q*0.23,5.0))+0.4*snoise(vec3(q*0.9,9.0)));
        float wet=clamp(0.25+puddle*0.9,0.0,1.0)*mix(0.45,1.0,road);
        wet*=1.0-country*0.85;
        vec3 V=normalize(uCam-vW);
        vec3 bn=normalize(vec3(snoise(vec3(q*2.2,0.0))*0.035*(1.0-puddle),1.0,snoise(vec3(q*2.2,4.0))*0.035*(1.0-puddle)));
        vec3 R=reflect(-V,bn); R.y=abs(R.y);
        float fres=0.02+0.98*pow(1.0-max(V.y,0.0),5.0);
        col+=duskSky(R)*fres*wet*0.8;
        // pools of lamplight (same positions as the lamp posts)
        float light=0.0, streak=0.0;
        if(z>-34.0){
          vec2 a=vec2(mod(x+8.0,16.0)-8.0, z+7.4);
          vec2 b=vec2(mod(x,16.0)-8.0, z+24.6);
          vec2 c=vec2(mod(x+8.0,32.0)-16.0, z+0.9);
          light+=glowAt(a,0.055)+glowAt(b,0.055)+glowAt(c,0.075)*0.8;
          vec2 vd=normalize((uCam-vW).xz);
          for(int i=0;i<3;i++){ vec2 e=i==0?a:(i==1?b:c); vec2 rel=-e; float along=dot(rel,vd), across=abs(rel.x*vd.y-rel.y*vd.x);
            streak+=exp(-across*across*3.0)*smoothstep(0.0,1.5,along)*exp(-along*0.18); }
        } else if(grid){
          vec2 a=vec2(mod(x-2.0+21.0,42.0)-21.0-4.5, mod(z+40.0+11.0,22.0)-11.0);
          vec2 b=vec2(mod(x+12.0,24.0)-12.0, mod(z+56.0+26.0,52.0)-26.0-5.5);
          light+=glowAt(a,0.07)+glowAt(b,0.07)*step(z,-40.0);
        } else {
          vec2 c=floor(q/17.0);
          vec2 o=(vec2(fract(c.x*0.7548776662+c.y*0.5698402910), fract(c.x*0.5698402910+c.y*0.3141592653))*0.6+0.2)*17.0;
          light+=glowAt(q-c*17.0-o,0.07)*1.1;
        }
        vec3 warm=vec3(1.0,0.52,0.17);
        float far=smoothstep(2.0,8.0,px);
        light=mix(light,0.14,far)*(1.0-country*0.9);
        col+=warm*light*(alb*5.0+0.012);
        col+=warm*streak*wet*puddle*0.11;
        // shop windows spill onto the pavement
        if(z<-30.0&&z>-34.0) col+=warm*alb*1.3*smoothstep(-30.0,-34.0,z);
        gl_FragColor=vec4(cityFog(col,vW),1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  scene.add(m);
  CITY.ground = m;
}

// a lit, textured box helper for hand-built things; material by "kind"
function propMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `attribute vec3 color; attribute vec2 emis; uniform float uFlip; varying vec3 vW, vN, vC; varying vec2 vE;
      void main(){ vec4 w=modelMatrix*vec4(position,1.0); vec3 wp=w.xyz; vW=wp; vN=normalize(mat3(modelMatrix)*normal); vC=color; vE=emis; ${cityVertPos} }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + /* glsl */`
      varying vec3 vW, vN, vC; varying vec2 vE;
      void main(){
        vec3 n=normalize(vN); if(!gl_FrontFacing&&uFlip>0.0) n=-n;
        vec3 alb=vC*(1.0+0.18*snoise(vW*1.7)+0.12*snoise(vW*11.0));
        vec3 col=cityLit(alb,n,vW)+vC*vE.x;
        gl_FragColor=vec4(cityFog(col,vW),1.0);
      }`,
    side: THREE.DoubleSide,
  });
}

// merged geometry builder: add(geometry, matrix, [r,g,b], emissive)
function Merger() {
  const pos = [], nrm = [], col = [], emi = [];
  return {
    add(geo, m, c, e = 0) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (m) g.applyMatrix4(m);
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nrm.push(n[i], n[i + 1], n[i + 2]); col.push(c[0], c[1], c[2]); emi.push(e, 0); }
      g.dispose();
    },
    box(x0, x1, y0, y1, z0, z1, c, e = 0) {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      this.add(g, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, e);
      g.dispose();
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('emis', new THREE.Float32BufferAttribute(emi, 2));
      return g;
    },
    mesh(mat) { const m = new THREE.Mesh(this.geometry(), mat); m.frustumCulled = false; return m; },
  };
}
const M4 = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ry), V3(s, s, s));

// ------------------------------------------------------- the block we enter ---
const heroCols = () => Array.from({ length: 9 }, (_, i) => 22 + 3.2 * (i - 4));
const heroRows = () => Array.from({ length: 9 }, (_, j) => 28.3 + 3.1 * (j - 6));    // window centre heights

function buildHero() {
  const g = new THREE.Group();
  const wallM = Merger(), trim = Merger();
  const cols = heroCols(), rows = heroRows();
  const hw = HERO.winW / 2, hh = HERO.winH / 2;
  const z1 = HERO.z1, zb = HERO.z1 - 0.30;
  const white = [1, 1, 1];
  // wall pieces around the openings
  let yPrev = 5.6;
  for (const yc of rows) {
    wallM.box(HERO.x0, HERO.x1, yPrev, yc - hh, zb, z1, white);
    let x = HERO.x0;
    for (const xc of cols) { wallM.box(x, xc - hw, yc - hh, yc + hh, zb, z1, white); x = xc + hw; }
    wallM.box(x, HERO.x1, yc - hh, yc + hh, zb, z1, white);
    yPrev = yc + hh;
  }
  wallM.box(HERO.x0, HERO.x1, yPrev, HERO.top, zb, z1, white);
  // sills, lintels, cornices, drainpipes, balconies
  const stone = [0.46, 0.40, 0.32];
  for (const yc of rows) for (const xc of cols) {
    trim.box(xc - hw - 0.12, xc + hw + 0.12, yc - hh - 0.09, yc - hh, z1 - 0.06, z1 + 0.11, stone);
    trim.box(xc - hw - 0.08, xc + hw + 0.08, yc + hh, yc + hh + 0.16, z1 - 0.02, z1 + 0.045, stone);
  }
  trim.box(HERO.x0 - 0.1, HERO.x1 + 0.1, 5.45, 5.75, z1 - 0.1, z1 + 0.28, stone);
  trim.box(HERO.x0 - 0.2, HERO.x1 + 0.2, HERO.top - 0.45, HERO.top, z1 - 0.3, z1 + 0.42, stone);
  trim.box(HERO.x0 - 0.1, HERO.x1 + 0.1, HERO.top, HERO.top + 0.55, z1 - 0.3, z1 + 0.05, [0.32, 0.18, 0.12]);
  const pipe = new THREE.CylinderGeometry(0.07, 0.07, HERO.top - 2, 10);
  for (const x of [HERO.x0 + 0.45, 24.2 + 3.2 * 2 + 0.0, HERO.x1 - 0.45]) trim.add(pipe, M4(x, (HERO.top + 2) / 2, z1 + 0.09), [0.07, 0.09, 0.10]);
  const iron = [0.035, 0.035, 0.040];
  for (const [i, j] of [[1, 6], [7, 7], [2, 3], [6, 2], [0, 4], [8, 5], [3, 8], [5, 4], [6, 8]]) {
    const xc = cols[i], y = rows[j] - hh - 0.12;
    trim.box(xc - 1.15, xc + 1.15, y - 0.09, y, z1, z1 + 0.85, stone);
    for (let k = 0; k <= 16; k++) { const x = xc - 1.1 + k * 0.1375; trim.box(x - 0.012, x + 0.012, y, y + 0.95, z1 + 0.80, z1 + 0.82, iron); }
    trim.box(xc - 1.13, xc + 1.13, y + 0.93, y + 0.99, z1 + 0.77, z1 + 0.85, iron);
  }
  // flower boxes and air-conditioning units
  const Rf = mulberry32(77);
  for (let k = 0; k < 14; k++) {
    const i = (Rf() * 9) | 0, j = (Rf() * 9) | 0;
    if (Math.abs(i - 4) <= 1 && Math.abs(j - 6) <= 1) continue;
    const xc = cols[i], y = rows[j] - hh;
    trim.box(xc - 0.55, xc + 0.55, y, y + 0.17, z1 + 0.0, z1 + 0.2, [0.28, 0.11, 0.06]);
    for (let f = 0; f < 22; f++) {
      const s = 0.05 + Rf() * 0.06;
      const leaf = Rf() < 0.72 ? [0.045, 0.12, 0.03] : [0.55, 0.07 + Rf() * 0.2, 0.08];
      trim.add(new THREE.IcosahedronGeometry(s, 0), M4(xc - 0.5 + Rf(), y + 0.19 + Rf() * 0.09, z1 + 0.04 + Rf() * 0.15), leaf);
    }
  }
  for (let k = 0; k < 9; k++) {
    const i = (Rf() * 8) | 0, j = (Rf() * 9) | 0;
    if (Math.abs(i - 4) <= 1 && Math.abs(j - 6) <= 1) continue;
    const x = cols[i] + 1.6, y = rows[j] - 0.55;
    trim.box(x - 0.36, x + 0.36, y, y + 0.46, z1, z1 + 0.27, [0.36, 0.37, 0.36]);
    trim.box(x - 0.24, x + 0.1, y + 0.07, y + 0.39, z1 + 0.27, z1 + 0.275, [0.06, 0.06, 0.06]);
  }
  // roof things
  trim.box(11, 15, HERO.top, HERO.top + 2.6, -45, -41, [0.30, 0.22, 0.17]);
  for (const [x, z, h] of [[18, -40, 1.2], [19.2, -40, 1.2], [29, -43, 1.0], [33, -38, 1.5]]) trim.box(x - 0.35, x + 0.35, HERO.top, HERO.top + h, z - 0.35, z + 0.35, [0.30, 0.13, 0.09]);
  const antenna = new THREE.CylinderGeometry(0.03, 0.03, 3.2, 6);
  trim.add(antenna, M4(26, HERO.top + 1.6, -41), iron);
  trim.box(25.4, 26.6, HERO.top + 2.9, HERO.top + 2.95, -41.02, -40.98, iron);

  // brick material for the front wall
  const brick = new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `attribute vec3 normal2; uniform float uFlip; varying vec3 vW, vN; void main(){ vec3 wp=position; vW=wp; vN=normal; ${cityVertPos} }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + /* glsl */`
      varying vec3 vW, vN;
      void main(){
        vec3 n=normalize(vN);
        vec2 p=abs(n.z)>0.5?vW.xy:(abs(n.x)>0.5?vW.zy:vW.xz);
        float px=max(fwidth(p.x),fwidth(p.y));
        float row=floor(p.y/0.0775);
        float bx=p.x/0.2255+0.5*mod(row,2.0);
        float fy=fract(p.y/0.0775), fx=fract(bx);
        float mw=px/0.0775;
        float mort=max(1.0-smoothstep(0.06,0.14+mw,min(fy,1.0-fy)*1.0+0.02), 1.0-smoothstep(0.02,0.05+px/0.2255,min(fx,1.0-fx)));
        float tone=hash12(vec2(floor(bx),row));
        float tone2=hash12(vec2(floor(bx),row)+7.0);
        float k=smoothstep(0.05,0.014,px);
        vec3 base=vec3(0.285,0.105,0.062);
        vec3 b=base*(0.70+0.62*tone);
        b=mix(b,vec3(0.16,0.075,0.06),step(0.86,tone2));
        b*=1.0+0.35*snoise(vec3(p*42.0,2.0))*smoothstep(0.012,0.003,px)+0.18*snoise(vec3(p*9.0,7.0))*smoothstep(0.06,0.02,px);
        vec3 alb=mix(base*0.95+0.015, mix(b,vec3(0.33,0.29,0.24)*(1.0+0.3*snoise(vec3(p*130.0,1.0))*smoothstep(0.006,0.002,px)),mort), k);
        alb*=1.0+0.18*snoise(vec3(p*0.45,3.0))-0.16*smoothstep(0.0,0.6,snoise(vec3(p.x*2.7,p.y*0.35,9.0)));
        vec3 bn=normalize(n+vec3(snoise(vec3(p*60.0,4.0)),snoise(vec3(p*60.0,8.0)),0.0)*0.12*k+vec3(0.0,(fy<0.12?-0.5:(fy>0.88?0.5:0.0)),0.0)*k);
        vec3 col=cityLit(alb,bn,vW);
        // rain-darkened and faintly glossy
        vec3 V=normalize(uCam-vW);
        col+=duskSky(reflect(-V,bn))*0.012*(1.0-mort);
        // warm spill from the child's window
        vec2 d=max(abs(vW.xy-vec2(22.0,28.3))-vec2(0.7,0.75),0.0);
        col+=alb*vec3(1.0,0.52,0.18)*exp(-dot(d,d)*9.0)*0.16*step(0.5,n.z);
        gl_FragColor=vec4(cityFog(col,vW),1.0);
      }`,
  });
  g.add(wallM.mesh(brick), trim.mesh(CITY.propMat));

  // sides, back and roof (never behind the front wall, where the room is)
  const sideM = Merger();
  sideM.box(HERO.x0, HERO.x0 + 0.2, GY, HERO.top, HERO.z0, zb, [0.24, 0.10, 0.065]);
  sideM.box(HERO.x1 - 0.2, HERO.x1, GY, HERO.top, HERO.z0, zb, [0.24, 0.10, 0.065]);
  sideM.box(HERO.x0, HERO.x1, GY, HERO.top, HERO.z0, HERO.z0 + 0.2, [0.22, 0.09, 0.06]);
  sideM.box(HERO.x0, HERO.x1, HERO.top - 0.15, HERO.top - 0.05, HERO.z0, zb, [0.09, 0.08, 0.075]);
  sideM.box(HERO.x0, HERO.x1, GY, 2.15, zb, z1 + 0.02, [0.18, 0.15, 0.12]);
  CITY.heroSides = sideM.mesh(CITY.propMat);
  g.add(CITY.heroSides);

  // glazing: one quad per opening with a room behind it
  const gp = [], gi = [], gidx = [];
  let n = 0;
  const R = mulberry32(303);
  const quad = (x0, x1, y0, y1, z, seed, litState, warm) => {
    gp.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) gi.push(seed, litState, warm, a, b, x1 - x0, y1 - y0);
    gidx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  };
  rows.forEach((yc, j) => cols.forEach((xc, i) => {
    if (i === 4 && j === 6) return;                       // our window: the room itself is behind it
    // neighbours of the target stay quiet so the eye finds the right window
    let h = R();
    h *= 0.82;
    if (Math.abs(i - 4) + Math.abs(j - 6) === 1) h = j > 6 ? 0.9 : (i === 3 ? 0.448 : (i === 5 ? 0.476 : 0.489));
    quad(xc - hw, xc + hw, yc - hh, yc + hh, z1 - 0.22, R(), h, R() * 0.95);
  }));
  // shop windows along the pavement
  for (let i = 0; i < 7; i++) {
    const x0 = HERO.x0 + 0.5 + i * 4.2;
    quad(x0, x0 + 3.6, 2.35, 5.0, z1 - 0.12, R(), 0.1, R() * 0.7);
  }
  const shopWall = Merger();
  shopWall.box(HERO.x0, HERO.x1, 5.0, 5.6, zb, z1, [0.07, 0.10, 0.11]);
  shopWall.box(HERO.x0, HERO.x1, 2.0, 2.35, zb, z1, [0.12, 0.09, 0.07]);
  for (let i = 0; i <= 7; i++) { const x = HERO.x0 + 0.25 + i * 4.2; shopWall.box(x - 0.25, x + 0.25, 2.35, 5.0, zb, z1 + 0.04, [0.20, 0.16, 0.12]); }
  for (let i = 0; i < 7; i++) {
    const x0 = HERO.x0 + 0.5 + i * 4.2;
    const cl = [[0.35, 0.05, 0.04], [0.03, 0.14, 0.18], [0.30, 0.18, 0.04], [0.05, 0.14, 0.07]][i % 4];
    for (let s = 0; s < 8; s++) shopWall.box(x0 + s * 0.45, x0 + s * 0.45 + 0.45, 4.78 - 0.0, 4.84, z1, z1 + 1.1, s % 2 ? cl : [0.45, 0.40, 0.30]);
  }
  g.add(shopWall.mesh(CITY.propMat));

  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  gg.setAttribute('info', new THREE.BufferAttribute(new Float32Array(gi.filter((_, k) => k % 7 < 4)), 4));
  gg.setAttribute('wsize', new THREE.BufferAttribute(new Float32Array(gi.filter((_, k) => k % 7 >= 4)), 3));
  gg.setIndex(gidx);
  const glass = new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `attribute vec4 info; attribute vec3 wsize; uniform float uFlip; varying vec3 vW; varying vec4 vInfo; varying vec3 vWs;
      void main(){ vec3 wp=position; vW=wp; vInfo=info; vWs=wsize; ${cityVertPos} }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + GLSL_FACADE + /* glsl */`
      varying vec3 vW; varying vec4 vInfo; varying vec3 vWs;
      void main(){
        float seed=vInfo.x, h=vInfo.y, warm=vInfo.z;
        vec2 uv=vec2(vInfo.w, vWs.x); vec2 size=vWs.yz;
        vec2 p=uv*size;
        vec3 V=normalize(uCam-vW);
        float lit=windowLit(h);
        vec3 lamp=lampColor(warm);
        bool shop=size.x>2.0;
        vec3 d=-V; vec3 ld=vec3(d.x,d.y,-d.z);
        vec3 inner=roomInterior(vec3(p,0.0),ld,vec2(-0.7,shop?0.0:-0.8),vec2(size.x+0.7,size.y+0.6),seed*313.0,lamp*(shop?1.5:0.9+seed*0.8),lit);
        if(shop){
          float tp=1.0/max(ld.z,0.05); vec2 s=(vec3(p,0.0)+ld*tp).xy;
          float shelf=step(fract(s.y*1.5),0.09);
          float goods=step(0.42,hash12(floor(s*vec2(4.2,1.5))+seed*40.0))*step(0.1,fract(s.y*1.5))*step(fract(s.y*1.5),0.62)*step(0.12,fract(s.x*4.2));
          vec3 gc=0.5+0.45*cos(vec3(0.0,2.1,4.2)+hash12(floor(s*vec2(4.2,1.5)))*6.28);
          gc=mix(vec3(0.42,0.26,0.14),gc,0.30)*(0.45+0.5*hash12(floor(s*vec2(21.0,9.0))));
          if(s.y<size.y*0.8) inner=mix(inner, mix(vec3(0.42,0.24,0.12), gc, goods)*0.75, max(goods,shelf));
        }
        // curtains
        float wx=uv.x, wy=uv.y;
        if(!shop){
          float cw=0.10+0.22*hash11(seed*5.0);
          float cur=max(1.0-smoothstep(cw-0.03,cw,wx+0.035*sin(wy*8.0+seed*9.0)), smoothstep(1.0-cw,1.03-cw,wx-0.03*sin(wy*6.0)))*step(0.28,hash11(seed*57.0));
          if(hash11(seed*23.0)>0.78) cur=max(cur,step(0.66,wy));
          vec3 cc=mix(vec3(0.85,0.40,0.22),vec3(0.45,0.60,0.70),step(0.6,hash11(seed*3.0)));
          cc=mix(cc,vec3(0.80,0.70,0.50),step(0.82,hash11(seed*11.0)));
          float folds=0.55+0.45*sin(wx*70.0+seed*40.0+sin(wy*3.0));
          inner=mix(inner,cc*lamp*0.62*folds*lit+vec3(0.008),cur);
        }
        float fres=0.04+0.96*pow(1.0-max(V.z,0.0),5.0);
        vec3 R=reflect(-V,vec3(0.0,0.0,1.0)); R.y=R.y*0.9;
        vec3 refl=duskSky(normalize(vec3(R.x,abs(R.y)+0.02,R.z)))*(R.y<-0.05?0.3:1.0);
        vec3 col=inner*0.93+refl*(fres+0.03)*0.75;
        // joinery
        float px=max(fwidth(p.x),fwidth(p.y));
        float edge=min(min(p.x,size.x-p.x),min(p.y,size.y-p.y));
        float fr=1.0-smoothstep(0.075,0.075+px,edge);
        fr=max(fr,1.0-smoothstep(0.022,0.022+px,abs(p.x-size.x*0.5)));
        fr=max(fr,1.0-smoothstep(0.016,0.016+px,abs(p.y-size.y*0.70)));
        vec3 frameAlb=shop?vec3(0.06,0.10,0.11):vec3(0.58,0.54,0.47);
        col=mix(col,cityLit(frameAlb,vec3(0.0,0.0,1.0),vW)+lamp*lit*0.025,fr);
        col*=1.0-0.35*smoothstep(0.86,1.0,uv.y);
        // beads of rain
        if(!shop){
          vec2 c=floor(p/0.045); vec2 o=hash22(c+seed*31.0)*0.5+0.25; float r=length(p/0.045-c-o);
          float drop=smoothstep(0.30,0.20,r)*step(0.55,hash12(c+seed))*smoothstep(0.012,0.004,px)*(1.0-fr);
          col+=drop*(refl*0.12+inner*0.35)*smoothstep(0.0,0.25,(p/0.045-c-o).y*-1.0+0.1);
        }
        gl_FragColor=vec4(cityFog(col,vW),1.0);
      }`,
    side: THREE.DoubleSide,
  });
  g.add(new THREE.Mesh(gg, glass));

  // our window's own stone, drawn with the hero wall; the joinery belongs to the room
  g.traverse(o => { o.frustumCulled = false; });
  return g;
}

// ------------------------------------------------------- lamps and street life
function lampPositions() {
  const list = [];
  for (let x = -608; x <= 640; x += 16) { list.push([x, -7.4, 1]); list.push([x - 8, -24.6, 1]); if (x % 32 === 0) list.push([x + 8, -0.9, 0.8]); }
  // away from the front, streets differ: a few bright avenues, many dim lanes, gaps — so the
  // town doesn't read as a printed lattice from the air
  const R = mulberry32(4711);
  const streetClass = () => { const r = R(); return r < 0.18 ? 1.25 : (r < 0.55 ? 0.62 : 0.26); };
  for (let i = -14; i <= 15; i++) {
    const cls = streetClass();
    for (let z = -62; z > -1000; z -= 22) {
      const x = NSX(i) + 4.5;
      const zz = -40 - Math.round((-40 - z) / 22) * 22;
      const near = zz > -130, gap = R() < 0.22;
      if (!inOldTown(x, zz) && (near || !gap)) list.push([x, zz + (near ? 0 : (R() - 0.5) * 9), near ? 0.75 : cls * (0.6 + 0.8 * R())]);
    }
  }
  for (let j = 0; j < 18; j++) {
    const cls = streetClass();
    for (let x = -600; x < 650; x += 24) {
      const z = EWZ(j) + 5.5, near = z > -130, gap = R() < 0.22;
      if (!inOldTown(x, z) && (near || !gap)) list.push([x + (near ? 0 : (R() - 0.5) * 10), z, near ? 0.75 : cls * (0.6 + 0.8 * R())]);
    }
  }
  // two winding roads that ignore the grid, and a loose scatter of yard lights
  for (let u = 0; u < 1; u += 0.011) list.push([-520 + 1000 * u + 60 * Math.sin(u * 9), -170 - 640 * Math.pow(u, 1.5) + 25 * Math.sin(u * 17), 1.0]);
  for (let u = 0; u < 1; u += 0.014) list.push([430 - 760 * u + 40 * Math.sin(u * 7 + 1), -150 - 560 * u * (1.4 - 0.4 * u), 0.9]);
  for (let n = 0; n < 900; n++) { const x = -590 + 1200 * R(), z = -140 - 840 * R(); if (!inOldTown(x, z)) list.push([x, z, 0.2 + 0.7 * R() * R()]); }
  for (let cx = -26; cx < -4; cx++) for (let cz = -20; cz < -2; cz++) {
    const x = (cx + 0.2 + 0.6 * fract(cx * 0.7548776662 + cz * 0.5698402910)) * 17;
    const z = (cz + 0.2 + 0.6 * fract(cx * 0.5698402910 + cz * 0.3141592653)) * 17;
    if (inOldTown(x, z) && z < -36) list.push([x, z, 0.6]);
  }
  return list;
}

function buildStreetFurniture(scene) {
  const lamps = lampPositions();
  const pos = [], col = [];
  const post = new THREE.CylinderGeometry(0.07, 0.11, 4.4, 8);
  const head = new THREE.SphereGeometry(0.21, 12, 8);
  const posts = Merger();
  const iron = [0.030, 0.035, 0.040];
  for (const [x, z, s] of lamps) {
    if (z < -45 && townEdgeCPU(x, z) < 0) continue;
    const y = GY + cityDy(x, z);
    pos.push(x, y + 4.55, z);
    col.push(1.0, 0.56 + 0.06 * Math.sin(x), 0.20, s * 1.5);
    if (z > -62 && Math.abs(x) < 330) {
      posts.add(post, M4(x, y + 2.2, z), iron);
      posts.add(head, M4(x, y + 4.55, z), [1.0, 0.62, 0.26], 3.4);
    }
  }
  CITY.lampPts = makeCityLights(new Float32Array(pos), new Float32Array(col), 0.75);
  scene.add(CITY.lampPts);
  // railing along the quay
  for (let x = -300; x <= 300; x += 2.0) posts.box(x - 0.04, x + 0.04, GY, GY + 1.05, -0.55, -0.47, iron);
  posts.box(-300, 300, GY + 1.0, GY + 1.08, -0.55, -0.47, iron);
  posts.box(-300, 300, GY + 0.55, GY + 0.58, -0.53, -0.50, iron);
  // benches
  for (let x = -280; x < 280; x += 27) {
    posts.box(x - 1.0, x + 1.0, GY + 0.42, GY + 0.50, -4.5, -3.9, [0.22, 0.11, 0.05]);
    posts.box(x - 1.0, x + 1.0, GY + 0.62, GY + 0.95, -4.55, -4.47, [0.22, 0.11, 0.05]);
    posts.box(x - 0.9, x - 0.8, GY, GY + 0.42, -4.45, -3.95, iron); posts.box(x + 0.8, x + 0.9, GY, GY + 0.42, -4.45, -3.95, iron);
  }
  const furn = posts.mesh(CITY.propMat);
  scene.add(furn);
  CITY.furniture = furn;

  // quay wall and jetties
  const q = Merger();
  for (let x = -620; x < 660; x += 4) {
    const t = 0.85 + 0.3 * fract(Math.sin(x * 12.9) * 43758.5);
    q.box(x, x + 3.96, -2.0, 0.55, -0.45, 0.02, [0.055 * t, 0.060 * t, 0.050 * t]);
    q.box(x, x + 1.98, 0.57, GY - 0.2, -0.45, 0.0, [0.19 * t, 0.15 * t, 0.11 * t]);
    q.box(x + 2.0, x + 3.96, 0.57, GY - 0.2, -0.45, 0.01, [0.17 * t, 0.14 * t, 0.10 * t]);
  }
  q.box(-620, 660, GY - 0.2, GY + 0.04, -0.7, 0.18, [0.30, 0.25, 0.19]);
  const wood = [0.15, 0.085, 0.045];
  for (const x of [-250, -205, -160, -118, 150, 205]) {
    q.box(x - 1.6, x + 1.6, 0.55, 0.85, 0, 46, wood);
    for (let z = 4; z < 47; z += 7) for (const dx of [-1.45, 1.45]) q.box(x + dx - 0.18, x + dx + 0.18, -1.5, 1.15, z - 0.18, z + 0.18, [0.07, 0.045, 0.03]);
  }
  scene.add(q.mesh(CITY.propMat));
}

function makeCityLights(pos, col, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('col', new THREE.BufferAttribute(col, 4));
  const mat = pointMaterial({
    uniforms: { uSize: { value: size }, uFocal: { value: 1500 }, uGain: { value: 1 }, uFlip: CITY.flip },
    vertex: `attribute vec4 col; uniform float uSize, uFocal, uPx, uGain, uFlip; varying vec3 vC; varying float vCore;
      void main(){ vec4 mv=viewMatrix*vec4(position.x, position.y*uFlip, position.z, 1.0); gl_Position=projectionMatrix*mv;
        float s=uSize*uFocal/max(-mv.z,1e-6);
        float px=clamp(s*4.0,2.4*uPx,90.0*uPx);
        gl_PointSize=px;
        float energy=clamp(s*4.0/px,0.2,1.0);
        vCore=clamp(1.0-(px-6.0*uPx)/(40.0*uPx),0.0,1.0);
        vC=col.rgb*col.a*uGain*mix(1.0,1.9,vCore)*mix(0.45,1.0,energy); }`,
    fragment: `varying vec3 vC; varying float vCore; void main(){ vec2 d=gl_PointCoord-0.5; float r=dot(d,d);
        float a=exp(-r*60.0)*vCore+0.16*exp(-r*14.0);
        gl_FragColor=vec4(vC*a*smoothstep(0.25,0.12,r),1.0); }`,
  });
  const p = new THREE.Points(g, mat);
  p.frustumCulled = false;
  return p;
}

function buildTrees(scene, parkTrees) {
  const R = mulberry32(1212);
  const spots = parkTrees.map(t => [t[0], t[1], t[2]]);
  for (let x = -300; x < 310; x += 11) if (Math.abs(x - 22) > 14) spots.push([x + (R() - 0.5) * 2, -5.6, 1.5 + R() * 0.5]);
  const base = new THREE.IcosahedronGeometry(1, 3);
  const p = base.attributes.position, v = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const k = 1 + 0.45 * fbm2(v.x * 3.1 + v.z * 2.3, v.y * 3.1 - v.z * 1.9, 4);
    p.setXYZ(i, v.x * k, v.y * k * 0.9, v.z * k);
  }
  base.computeVertexNormals();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('normal', base.attributes.normal);
  g.index = base.index;
  const data = new Float32Array(spots.length * 4);
  spots.forEach(([x, z, r], i) => data.set([x, GY + cityDy(x, z) + r * 1.55, z, r], i * 4));
  g.setAttribute('off', new THREE.InstancedBufferAttribute(data, 4));
  g.instanceCount = spots.length;
  const mat = new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `attribute vec4 off; uniform float uFlip; varying vec3 vW, vN, vL; void main(){ vec3 wp=off.xyz+position*off.w; vW=wp; vN=normal; vL=position+off.x; ${cityVertPos} }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + `varying vec3 vW, vN, vL; void main(){
      float a=snoise(vL*5.0), b=snoise(vL*11.0+4.0);
      if(a*0.6+b*0.4<-0.32) discard;
      vec3 n=normalize(vN+vec3(a,b,snoise(vL*7.0+9.0))*0.8);
      vec3 alb=vec3(0.030,0.062,0.022)*(1.0+0.7*b);
      vec3 col=cityLit(alb,n,vW)*(0.55+0.45*clamp(n.y+0.6,0.0,1.0));
      col+=vec3(1.0,0.5,0.15)*alb*max(-n.y,0.0)*2.2;
      gl_FragColor=vec4(cityFog(col,vW),1.0); }`,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  scene.add(m);
  const trunks = Merger();
  const trunk = new THREE.CylinderGeometry(0.11, 0.18, 2.2, 7);
  for (const [x, z] of spots) if (z > -10) trunks.add(trunk, M4(x, GY + 1.0, z), [0.07, 0.045, 0.03]);
  scene.add(trunks.mesh(CITY.propMat));
  CITY.trees = m;
}

// --- people: instanced figures that walk, legs and arms swinging --------------
function buildPeople(scene) {
  const parts = [];
  const add = (geo, m, part) => { const g = geo.toNonIndexed(); g.applyMatrix4(m); parts.push([g, part]); };
  const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  add(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10), T(0, 1.18, 0), 0);
  add(new THREE.SphereGeometry(0.12, 12, 10), T(0, 1.65, 0), 1);
  add(new THREE.CapsuleGeometry(0.075, 0.68, 3, 8), T(0, 0.42, 0.10), 2);
  add(new THREE.CapsuleGeometry(0.075, 0.68, 3, 8), T(0, 0.42, -0.10), 3);
  add(new THREE.CapsuleGeometry(0.05, 0.52, 3, 6), T(0, 1.13, 0.23), 4);
  add(new THREE.CapsuleGeometry(0.05, 0.52, 3, 6), T(0, 1.13, -0.23), 5);
  const pos = [], nrm = [], part = [];
  for (const [g, id] of parts) {
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nrm.push(n[i], n[i + 1], n[i + 2]); part.push(id); }
  }
  const R = mulberry32(2718);
  const data = [], info = [];
  const N = 620;
  for (let i = 0; i < N; i++) {
    const where = R();
    let x, z, axis = 0;
    if (where < 0.45) { x = -170 + R() * 340; z = -6.6 + R() * 5.4; }
    else if (where < 0.65) { x = -90 + R() * 200; z = -33.4 + R() * 7.5; }
    else if (where < 0.85) { x = -420 + R() * 330; z = -37 - Math.floor(R() * 20) * 13.5 - 0.6; }
    else { const i2 = -3 + ((R() * 9) | 0); x = NSX(i2) + (R() < 0.5 ? -4.6 : 4.6); z = -62 - R() * 300; axis = 1; }
    data.push(x, GY + cityDy(x, z), z, (R() < 0.5 ? -1 : 1) * (0.7 + R() * 0.7));
    info.push(R() * TAU, axis, R(), 0.9 + R() * 0.18);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array(data), 4));
  g.setAttribute('inf', new THREE.InstancedBufferAttribute(new Float32Array(info), 4));
  g.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `attribute float part; attribute vec4 off, inf; uniform float uFlip, uTau; varying vec3 vW, vN, vC;
      void main(){
        float speed=off.w; float dir=sign(speed);
        float phase=inf.x+uTau*abs(speed)*4.4;
        vec3 p=position; vec3 n=normal;
        float swing=0.0, pivot=0.0;
        if(part==2.0){ swing=sin(phase)*0.5; pivot=0.82; }
        if(part==3.0){ swing=-sin(phase)*0.5; pivot=0.82; }
        if(part==4.0){ swing=-sin(phase)*0.4; pivot=1.40; }
        if(part==5.0){ swing=sin(phase)*0.4; pivot=1.40; }
        if(swing!=0.0){ float c=cos(swing), s=sin(swing); vec2 q=vec2(p.x,p.y-pivot); p.xy=vec2(c*q.x-s*q.y, s*q.x+c*q.y+pivot); }
        p.y+=abs(cos(phase))*0.035;
        p*=inf.w;
        // they stroll back and forth over a stretch of pavement
        float L=36.0; float s=mod(uTau*abs(speed)+inf.z*L*2.0, L*2.0); float run=s<L?s:2.0*L-s; float face=(s<L?1.0:-1.0)*dir;
        p.x*=face; n.x*=face;
        vec3 wp=off.xyz;
        if(inf.y>0.5){ p=vec3(p.z,p.y,p.x); n=vec3(n.z,n.y,n.x); wp.z+=dir*(run-L*0.5); } else wp.x+=dir*(run-L*0.5);
        wp+=p; vW=wp; vN=n;
        float h=inf.z;
        vec3 coat=0.5+0.5*cos(vec3(0.0,2.1,4.2)+h*23.0); coat=mix(vec3(0.035,0.038,0.05),mix(vec3(0.10,0.08,0.065),coat*0.16,0.55),step(0.6,fract(h*7.0)));
        vC=part==1.0?vec3(0.30,0.16,0.10):(part==2.0||part==3.0?vec3(0.035,0.040,0.055):coat);
        ${cityVertPos}
      }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + `varying vec3 vW, vN, vC; void main(){
      vec3 n=normalize(vN); vec3 col=cityLit(vC,n,vW)+vC*vec3(1.0,0.55,0.2)*0.35*(0.5+0.5*abs(n.x));
      gl_FragColor=vec4(cityFog(col,vW),1.0); }`,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  scene.add(m);
  CITY.people = m;
}

// --- vehicles ----------------------------------------------------------------
function buildTraffic(scene) {
  const R = mulberry32(911);
  const profile = new THREE.Shape();
  profile.moveTo(-2.15, 0.38); profile.lineTo(-2.2, 0.82); profile.quadraticCurveTo(-2.1, 0.98, -1.55, 1.0);
  profile.quadraticCurveTo(-1.0, 1.46, -0.35, 1.48); profile.lineTo(0.45, 1.46); profile.quadraticCurveTo(0.9, 1.38, 1.25, 1.02);
  profile.quadraticCurveTo(1.95, 0.95, 2.16, 0.78); profile.lineTo(2.18, 0.40); profile.closePath();
  const body = new THREE.ExtrudeGeometry(profile, { depth: 1.62, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 3, curveSegments: 8 });
  body.translate(0, 0, -0.81);
  const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16); wheel.rotateX(Math.PI / 2);
  const win = new THREE.Shape();
  win.moveTo(-1.38, 1.03); win.quadraticCurveTo(-0.95, 1.37, -0.35, 1.39); win.lineTo(0.42, 1.37); win.quadraticCurveTo(0.8, 1.3, 1.08, 1.04); win.closePath();
  const glass = new THREE.ExtrudeGeometry(win, { depth: 1.84, bevelEnabled: false });
  glass.translate(0, 0, -0.92);
  const cols = [[0.30, 0.02, 0.02], [0.02, 0.06, 0.18], [0.45, 0.45, 0.46], [0.03, 0.03, 0.035], [0.55, 0.34, 0.03], [0.04, 0.16, 0.10], [0.30, 0.31, 0.34]];
  const meshes = cols.map(c => {
    const m = Merger();
    m.add(body, null, c);
    m.add(glass, null, [0.012, 0.016, 0.028]);
    for (const [x, z] of [[-1.35, 0.8], [-1.35, -0.8], [1.35, 0.8], [1.35, -0.8]]) m.add(wheel, M4(x, 0.34, z), [0.010, 0.010, 0.011]);
    return m.geometry();
  });
  const cars = [];
  const addLane = (axis, fixed, dir, lo, hi, spacing, speed) => {
    const L = hi - lo;
    for (let s = R() * spacing; s < L - 8; s += spacing * (0.55 + R() * 0.9)) cars.push({ axis, fixed, dir, lo, L, s, speed, c: (R() * cols.length) | 0 });
  };
  addLane(0, -10.4, 1, -420, 430, 34, 8.5);
  addLane(0, -21.6, -1, -420, 430, 38, 9.0);
  for (const i of [-5, -3, -2, -1, 0, 1, 2, 3, 5, 7]) {
    const x = NSX(i);
    if (inOldTown(x, -100)) continue;
    addLane(1, x - 1.9, 1, -900, -34, 85, 7.5);
    addLane(1, x + 1.9, -1, -900, -34, 85, 7.0);
  }
  for (const j of [0, 1, 2, 4, 6, 9]) {
    addLane(0, EWZ(j) + 2.2, 1, -80, 520, 70, 7.5);
    addLane(0, EWZ(j) - 2.2, -1, -80, 520, 70, 7.0);
  }
  const per = cols.map(() => []);
  cars.forEach(c => { c.idx = per[c.c].length; per[c.c].push(c); });
  const paint = carMaterial();
  CITY.carMeshes = meshes.map((g, k) => {
    const m = new THREE.InstancedMesh(g, paint, Math.max(1, per[k].length));
    m.frustumCulled = false;
    m.count = per[k].length;
    scene.add(m);
    return m;
  });
  CITY.cars = cars;
  CITY.carLightPos = new Float32Array(cars.length * 12);
  const cc = new Float32Array(cars.length * 16);
  for (let i = 0; i < cars.length; i++) cc.set([1.0, 0.92, 0.74, 1.5, 1.0, 0.92, 0.74, 1.5, 1.0, 0.05, 0.02, 0.9, 1.0, 0.05, 0.02, 0.9], i * 16);
  CITY.carLights = makeCityLights(CITY.carLightPos, cc, 0.22);
  scene.add(CITY.carLights);
  // headlight patches on the wet road
  const quad = new THREE.PlaneGeometry(9, 3.4); quad.rotateX(-Math.PI / 2); quad.translate(6.6, 0, 0);
  const beam = new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vU; void main(){ float y=abs(vU.y-0.5)*2.0; float x=vU.x;
      float a=smoothstep(0.0,0.25,x)*(1.0-smoothstep(0.35,1.0,x))*(1.0-smoothstep(0.2+x*0.5,0.5+x*0.5,y));
      gl_FragColor=vec4(vec3(1.0,0.85,0.60)*a*0.085,1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  CITY.beams = new THREE.InstancedMesh(quad, beam, cars.length);
  CITY.beams.frustumCulled = false;
  scene.add(CITY.beams);
}

function carMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: cityUniforms(),
    vertexShader: `attribute vec3 color; uniform float uFlip; varying vec3 vW, vN, vC;
      void main(){ vec4 w=instanceMatrix*vec4(position,1.0); vec3 wp=w.xyz; vW=wp; vN=normalize(mat3(instanceMatrix)*normal); vC=color; ${cityVertPos} }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + `varying vec3 vW, vN, vC; void main(){
      vec3 n=normalize(vN); vec3 V=normalize(uCam-vW); if(dot(n,V)<0.0) n=-n;
      vec3 R=reflect(-V,n);
      vec3 env=R.y>0.0?duskSky(normalize(R+vec3(0.0,0.03,0.0))):vec3(0.05,0.03,0.02);
      float fr=0.05+0.95*pow(1.0-max(dot(n,V),0.0),5.0);
      vec3 col=cityLit(vC,n,vW)+env*fr*0.8;
      col+=vec3(1.0,0.55,0.2)*pow(max(sin(R.x*9.0)*sin(R.z*7.0),0.0),12.0)*0.5*step(0.0,R.y);
      gl_FragColor=vec4(cityFog(col,vW),1.0); }`,
    side: THREE.DoubleSide,
  });
}

function updateTraffic(tau) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(1, 1, 1), p = V3(), up = V3(0, 1, 0);
  const lp = CITY.carLightPos;
  CITY.cars.forEach((c, i) => {
    const along = c.lo + mod(c.s + c.dir * c.speed * tau, c.L);
    const x = c.axis === 0 ? along : c.fixed, z = c.axis === 0 ? c.fixed : along;
    const y = GY + cityDy(x, z) + 0.02;
    const hx = c.axis === 0 ? c.dir : 0, hz = c.axis === 1 ? c.dir : 0;
    q.setFromAxisAngle(up, Math.atan2(-hz, hx));
    m.compose(p.set(x, y, z), q, s);
    CITY.carMeshes[c.c].setMatrixAt(c.idx, m);
    CITY.beams.setMatrixAt(i, m.compose(p.set(x, y + 0.03, z), q, s));
    let o = i * 12;
    for (const [fw, side] of [[2.22, 0.58], [2.22, -0.58], [-2.24, 0.62], [-2.24, -0.62]]) {
      lp[o++] = x + hx * fw - hz * side; lp[o++] = y + 0.72; lp[o++] = z + hz * fw + hx * side;
    }
  });
  CITY.carMeshes.forEach(m2 => { m2.instanceMatrix.needsUpdate = true; });
  CITY.beams.instanceMatrix.needsUpdate = true;
  CITY.carLights.geometry.attributes.position.needsUpdate = true;
}

// two articulated trams on the waterfront, and the ferry crossing the harbour
function buildTrams(scene) {
  const make = () => {
    const m = Merger();
    const cream = [0.55, 0.44, 0.22], red = [0.30, 0.035, 0.028], dark = [0.02, 0.02, 0.025];
    for (let c = 0; c < 3; c++) {
      const x = (c - 1) * 7.4;
      m.box(x - 3.5, x + 3.5, 0.45, 1.35, -1.25, 1.25, red);
      m.box(x - 3.5, x + 3.5, 1.35, 1.5, -1.27, 1.27, cream);
      m.box(x - 3.45, x + 3.45, 1.5, 2.65, -1.16, 1.16, [1.0, 0.70, 0.36], 1.15);
      for (let k = 0; k <= 6; k++) { const wx = x - 3.45 + k * 1.15; m.box(wx - 0.07, wx + 0.07, 1.5, 2.65, -1.2, 1.2, cream); }
      m.box(x - 3.5, x + 3.5, 2.65, 3.05, -1.25, 1.25, cream);
      m.box(x - 3.0, x + 3.0, 3.05, 3.3, -0.8, 0.8, [0.20, 0.20, 0.21]);
      // passengers
      const R = mulberry32(61 + c);
      for (let k = 0; k < 5; k++) {
        const px = x - 3.0 + k * 1.3 + R() * 0.3;
        for (const side of [-1.17, 1.17]) if (R() < 0.7) { m.box(px - 0.17, px + 0.17, 1.5, 1.92, side - 0.01, side + 0.01, dark); m.box(px - 0.1, px + 0.1, 1.93, 2.18, side - 0.01, side + 0.01, dark); }
      }
      for (const dx of [-2.4, 2.4]) m.box(x + dx - 0.55, x + dx + 0.55, 0.0, 0.5, -1.15, 1.15, dark);
      if (c < 2) m.box(x + 3.5, x + 3.9, 0.6, 2.9, -1.0, 1.0, dark);
    }
    m.box(-0.05, 0.05, 3.3, 4.5, -0.05, 0.05, dark);
    m.box(-0.7, 0.7, 4.5, 4.56, -0.06, 0.06, dark);
    return m.mesh(CITY.propMat);
  };
  CITY.trams = [make(), make()];
  CITY.trams.forEach(t => scene.add(t));
  // overhead wires
  const w = Merger();
  for (const z of [-13.0, -19.0]) w.box(-420, 430, GY + 4.58, GY + 4.595, z - 0.008, z + 0.008, [0.02, 0.02, 0.02]);
  scene.add(w.mesh(CITY.propMat));
  CITY.tramLights = new Float32Array(8 * 3);
  const tc = new Float32Array(8 * 4);
  for (let i = 0; i < 2; i++) tc.set([1.0, 0.9, 0.7, 1.6, 1.0, 0.9, 0.7, 1.6, 1.0, 0.1, 0.05, 1.0, 1.0, 0.1, 0.05, 1.0], i * 16);
  CITY.tramPts = makeCityLights(CITY.tramLights, tc, 0.28);
  scene.add(CITY.tramPts);
}

function updateTrams(tau) {
  const list = [[-13.0, 1, -8 + 6.2 * (tau - 20.4)], [-19.0, -1, 70 - 5.6 * (tau - 21.5)]];
  list.forEach(([z, dir, x], i) => {
    const t = CITY.trams[i];
    t.position.set(x, GY + cityDy(x, z), z);
    t.updateMatrixWorld(true);
    const y = t.position.y + 1.0;
    CITY.tramLights.set([x + dir * 11.0, y, z - 0.8, x + dir * 11.0, y, z + 0.8, x - dir * 11.0, y, z - 0.8, x - dir * 11.0, y, z + 0.8], i * 12);
  });
  CITY.tramPts.geometry.attributes.position.needsUpdate = true;
}

function buildHarbour(scene) {
  // ---- the ferry ----
  const m = Merger();
  const hull = new THREE.Shape();
  hull.moveTo(-17, -4.6); hull.lineTo(10, -4.6); hull.quadraticCurveTo(17, -3.6, 20, 0); hull.quadraticCurveTo(17, 3.6, 10, 4.6); hull.lineTo(-17, 4.6); hull.quadraticCurveTo(-19, 0, -17, -4.6);
  const slab = (y0, y1, s, c, e = 0) => {
    const g = new THREE.ExtrudeGeometry(hull, { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 });
    g.rotateX(-Math.PI / 2);
    m.add(g, new THREE.Matrix4().compose(V3(0, y0, 0), new THREE.Quaternion(), V3(s, 1, s)), c, e);
  };
  slab(0.0, 1.1, 0.98, [0.09, 0.015, 0.012]);
  slab(1.1, 2.5, 1.0, [0.02, 0.05, 0.10]);
  slab(2.5, 2.75, 1.02, [0.55, 0.50, 0.42]);
  const deck = (x0, x1, y, h, w) => {
    m.box(x0, x1, y, y + h, -w, w, [1.0, 0.72, 0.38], 1.25);
    for (let x = x0; x <= x1; x += 1.5) m.box(x - 0.12, x + 0.12, y, y + h, -w - 0.03, w + 0.03, [0.55, 0.52, 0.46]);
    m.box(x0 - 0.3, x1 + 0.3, y - 0.32, y + 0.12, -w - 0.18, w + 0.18, [0.60, 0.56, 0.48]);
    m.box(x0 - 0.5, x1 + 0.5, y + h - 0.1, y + h + 0.28, -w - 0.4, w + 0.4, [0.62, 0.58, 0.50]);
  };
  deck(-13, 10, 3.0, 1.5, 3.8);
  deck(-9, 7, 5.1, 1.4, 3.0);
  m.box(1.5, 6.5, 6.8, 8.4, -2.0, 2.0, [0.60, 0.56, 0.48]);
  m.box(6.5, 6.55, 7.3, 8.0, -1.8, 1.8, [0.4, 0.55, 0.7], 0.5);
  const funnel = new THREE.CylinderGeometry(0.9, 1.15, 3.4, 20);
  m.add(funnel, M4(-4, 8.4, 0), [0.45, 0.07, 0.03]);
  m.add(new THREE.CylinderGeometry(0.93, 0.93, 0.5, 20), M4(-4, 10.1, 0), [0.03, 0.03, 0.03]);
  m.box(3.9, 4.1, 8.4, 13.0, -0.08, 0.08, [0.1, 0.1, 0.1]);
  CITY.ferry = m.mesh(CITY.propMat);
  scene.add(CITY.ferry);
  CITY.ferryLights = new Float32Array(30 * 3);
  const fc = new Float32Array(30 * 4);
  for (let i = 0; i < 30; i++) fc.set(i === 0 ? [1, 1, 0.9, 2] : i === 1 ? [1, 0.05, 0.02, 1.6] : i === 2 ? [0.05, 1, 0.3, 1.6] : [1.0, 0.72, 0.35, 0.8], i * 4);
  CITY.ferryPts = makeCityLights(CITY.ferryLights, fc, 0.3);
  scene.add(CITY.ferryPts);
  // wake
  const wg = new THREE.PlaneGeometry(1, 1, 40, 8); wg.rotateX(-Math.PI / 2); wg.translate(-0.5, 0, 0);
  CITY.wakeMat = new THREE.ShaderMaterial({
    uniforms: cityUniforms({ uNoise: { value: ASSETS.noise3 } }),
    vertexShader: `uniform float uFlip; varying vec2 vU; varying vec3 vW; void main(){ vU=vec2(-position.x, position.z); vec3 p=position; p.z*=9.0+(-position.x)*44.0; p.x*=120.0;
      vec4 w=modelMatrix*vec4(p,1.0); vec3 wp=w.xyz; vW=wp; ${cityVertPos} }`,
    fragmentShader: `precision highp sampler3D;\n` + GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_CITY + `uniform sampler3D uNoise; varying vec2 vU; varying vec3 vW;
      void main(){ float x=vU.x, y=abs(vU.y)*2.0;
        float arm=exp(-pow((y-0.86)/0.10,2.0))*(1.0-x); float core=exp(-pow(y/0.20,2.0))*exp(-x*3.5)*1.6;
        float n=texture(uNoise,vec3(x*9.0-uTau*0.11,vU.y*4.0,0.3)).g, n2=texture(uNoise,vec3(x*33.0-uTau*0.4,vU.y*14.0,0.7)).r;
        float a=(arm+core)*smoothstep(0.32,0.78,n*0.55+n2*0.55)*(1.0-x);
        vec3 col=vec3(0.22,0.24,0.36)+vec3(0.2,0.09,0.05);
        gl_FragColor=vec4(cityFog(col,vW),clamp(a,0.0,0.85)); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  CITY.wake = new THREE.Mesh(wg, CITY.wakeMat);
  CITY.wake.frustumCulled = false;
  scene.add(CITY.wake);

  // ---- moored boats ----
  const boat = Merger();
  const hs = new THREE.Shape();
  hs.moveTo(-3.2, -1.05); hs.lineTo(1.6, -1.05); hs.quadraticCurveTo(3.0, -0.75, 3.8, 0); hs.quadraticCurveTo(3.0, 0.75, 1.6, 1.05); hs.lineTo(-3.2, 1.05); hs.closePath();
  const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2 });
  hg.rotateX(-Math.PI / 2);
  const R = mulberry32(8181);
  const cols = [[0.35, 0.05, 0.03], [0.04, 0.12, 0.25], [0.55, 0.52, 0.46], [0.05, 0.18, 0.13], [0.45, 0.28, 0.04]];
  const moor = [];
  for (const x of [-250, -205, -160, -118, 150, 205]) for (let z = 8; z < 44; z += 9.5) for (const side of [-1, 1]) if (R() < 0.75) moor.push([x + side * 5.6, z + R() * 2, (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.1, 0.85 + R() * 0.35]);
  const lamps = [], lc = [];
  for (const [x, z, ry, s] of moor) {
    const c = cols[(R() * cols.length) | 0];
    const base = M4(x, 0.0, z, ry, s);
    boat.add(hg, base, c);
    const rel = (g, px, py, pz, col, e = 0) => boat.add(g, base.clone().multiply(new THREE.Matrix4().makeTranslation(px, py, pz)), col, e);
    rel(new THREE.BoxGeometry(2.2, 0.75, 1.4), -1.0, 1.35, 0, [0.5, 0.46, 0.38]);
    rel(new THREE.BoxGeometry(1.2, 0.3, 1.42), -0.9, 1.5, 0, [1.0, 0.65, 0.3], R() < 0.4 ? 0.9 : 0.0);
    if (R() < 0.7) { rel(new THREE.CylinderGeometry(0.05, 0.08, 8.5, 6), 0.8, 5.2, 0, [0.35, 0.28, 0.2]); rel(new THREE.BoxGeometry(3.4, 0.1, 0.1), -0.9, 2.5, 0, [0.35, 0.28, 0.2]); }
    if (R() < 0.45) { lamps.push(x, 2.3 * s, z); lc.push(1.0, 0.7, 0.36, 0.8); }
  }
  scene.add(boat.mesh(CITY.propMat));
  scene.add(makeCityLights(new Float32Array(lamps), new Float32Array(lc), 0.2));
}

function updateFerry(tau) {
  const x = 60 - 5.2 * (tau - 20), z = 125 + 6 * Math.sin((tau - 20) * 0.05);
  const head = Math.PI + 0.03 * Math.cos((tau - 20) * 0.05);
  const y = 0.12 + 0.05 * Math.sin(tau * 1.3);
  CITY.ferry.position.set(x, y, z);
  CITY.ferry.rotation.set(0, head, 0);
  CITY.ferry.updateMatrixWorld(true);
  CITY.wake.position.set(x + 17, 0.28, z);
  CITY.wake.rotation.set(0, head, 0);
  CITY.wake.updateMatrixWorld(true);
  const v = V3();
  const put = (i, px, py, pz) => { v.set(px, py, pz).applyMatrix4(CITY.ferry.matrixWorld); CITY.ferryLights.set([v.x, v.y, v.z], i * 3); };
  put(0, 4, 13.1, 0); put(1, 19, 3.2, -1.5); put(2, 19, 3.2, 1.5);
  for (let i = 3; i < 30; i++) { const k = i - 3; put(i, -15 + (k % 14) * 2.2, 2.9, k < 14 ? 4.5 : -4.5); }
  CITY.ferryPts.geometry.attributes.position.needsUpdate = true;
}

function buildChurchTop(scene) {
  const [x, y, z] = CITY.church;
  const m = Merger();
  const cone = new THREE.ConeGeometry(5.2, 17, 8);
  m.add(cone, M4(x, y + 48, z, Math.PI / 8), [0.07, 0.17, 0.14]);
  m.box(x - 0.06, x + 0.06, y + 56, y + 59, z - 0.06, z + 0.06, [0.6, 0.45, 0.15], 0.3);
  const face = new THREE.CircleGeometry(2.1, 40);
  const hand = (a, len, w) => { const g = new THREE.BoxGeometry(w, len, 0.05); g.translate(0, len / 2 - 0.15, 0); g.rotateZ(-a); return g; };
  for (const [dx, dz, ry] of [[0, 4.53, 0], [4.53, 0, Math.PI / 2], [-4.53, 0, -Math.PI / 2]]) {
    const base = M4(x + dx, y + 27, z + dz, ry);
    m.add(face, base, [1.0, 0.80, 0.48], 1.2);
    const up = base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.05));
    for (let k = 0; k < 12; k++) { const g = new THREE.BoxGeometry(0.09, 0.32, 0.03); g.translate(0, 1.76, 0); g.rotateZ(-k / 12 * TAU); m.add(g, up, [0.02, 0.015, 0.01]); }
    m.add(hand(TAU * 0.64, 1.15, 0.15), up, [0.02, 0.015, 0.01]);
    m.add(hand(TAU * 0.17, 1.6, 0.10), up, [0.02, 0.015, 0.01]);
  }
  scene.add(m.mesh(CITY.propMat));
}

function buildCity() {
  CITY.tau = { value: 20 };
  CITY.flip = { value: 1 };
  CITY.cam = { value: V3() };
  CITY.fogK = { value: 1 };
  CITY.propMat = propMaterial();
  const scene = new THREE.Scene();
  CITY.scene = scene;
  const plan = planCity();
  const facade = facadeMaterial();
  // plain boxes (style 5) use a bay and floor so large they have no windows
  for (const b of [...plan.boxes, ...plan.clutter]) if (b[6] === 5) { b[8] = 999; b[9] = 999; }
  CITY.facades = instancedBoxes(plan.boxes, facade);
  CITY.clutter = instancedBoxes(plan.clutter, facade);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 56, 1, false);
  CITY.rounds = instancedBoxes(plan.rounds, facade, cyl);
  scene.add(CITY.facades, CITY.clutter, CITY.rounds);
  CITY.roofs = roofMesh(plan.roofs);
  scene.add(CITY.roofs);
  buildGround(scene);
  buildStreetFurniture(scene);
  buildTrees(scene, plan.trees);
  buildPeople(scene);
  buildTraffic(scene);
  buildTrams(scene);
  buildHarbour(scene);
  buildChurchTop(scene);
  CITY.hero = buildHero();
  CITY.heroScene = new THREE.Scene();
  CITY.heroScene.add(CITY.hero);
  const bp = [], bc = [];
  for (const [x, y, z] of CITY.beacons) { bp.push(x, y, z); bc.push(1.0, 0.08, 0.03, 2.2); }
  CITY.beaconPts = makeCityLights(new Float32Array(bp), new Float32Array(bc), 0.9);
  scene.add(CITY.beaconPts);
  CITY.reflRT = makeRT(Math.round(RW / 2), Math.round(RH / 2), { depth: true });
  CITY.reflCam = new THREE.PerspectiveCamera();
  CITY.lightSets = [];
  scene.traverse(o => { if (o.isPoints) CITY.lightSets.push(o); });
}

function cityPrepare(camera, anim) {
  const tau = mod(anim - 8, 30) + 8;
  CITY.tau.value = tau;
  CITY.cam.value.copy(camera.position);
  CITY.fogK.value = 1;
  updateTraffic(tau);
  updateTrams(tau);
  updateFerry(tau);
  const focal = RH / 2 / Math.tan(camera.fov * Math.PI / 360);
  for (const p of CITY.lightSets) p.material.uniforms.uFocal.value = focal;
  CITY.beaconPts.material.uniforms.uGain.value = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(TAU * anim / 2.0), 3);
}

function drawCity(target, camera, t, anim, cam, opts = {}) {
  cityPrepare(camera, anim);
  CITY.flip.value = 1;
  CITY.people.visible = camera.position.length() < 600;
  CITY.furniture.visible = true;
  renderer.setRenderTarget(target);
  renderer.render(CITY.scene, camera);
  if (!opts.noHero) renderer.render(CITY.heroScene, camera);
}

function drawCityHero(target, camera, t, anim) {
  cityPrepare(camera, anim);
  CITY.flip.value = 1;
  renderer.setRenderTarget(target);
  CITY.heroSides.visible = false;            // from the window onwards only the face of the house
  renderer.render(CITY.heroScene, camera);
  CITY.heroSides.visible = true;
}

// the city mirrored in the harbour
function reflectCity(cam, anim) {
  const w = inWorld(cam, 5);
  const camera = setCam(CITY.reflCam, w.pos, cam.quat, cam.fov, 2, 20000);
  cityPrepare(camera, anim);
  CITY.cam.value.set(camera.position.x, -camera.position.y, camera.position.z);
  CITY.flip.value = -1;
  const hide = [CITY.ground, CITY.people, CITY.wake, CITY.beams];
  hide.forEach(o => { o.visible = false; });
  renderer.setRenderTarget(CITY.reflRT);
  renderer.setClearColor(BLACK, 0);
  renderer.clear(true, true, false);
  renderer.render(CITY.scene, camera);
  renderer.render(CITY.heroScene, camera);
  hide.forEach(o => { o.visible = true; });
  CITY.flip.value = 1;
  renderer.setClearColor(BLACK, 1);
  return CITY.reflRT.texture;
}

W.city = { build: () => buildCity(), draw: drawCity, drawHero: drawCityHero, reflect: reflectCity };
