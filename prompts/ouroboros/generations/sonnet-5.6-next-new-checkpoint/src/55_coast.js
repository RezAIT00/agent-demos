// ---------------------------------------------------------------------------
// World 4: the coastline at dusk. Units: kilometres. Origin = the site on top of
// the blue world; -z is inland (north), +z the open sea.
// ---------------------------------------------------------------------------
const COAST = {};
const COAST_RADIUS_KM = 700;
const CITY_X0 = -0.62, CITY_X1 = 0.66, CITY_Z0 = -4.52, CITY_Z1 = -3.5;   // city footprint (coast km)

const SHORE = [[-70, -9], [-40, -5], [-30, -7], [-17, -3.8], [-11, -5.6], [-7, -4.0], [-4.8, -1.6], [-3.2, -1.9], [-2.3, -1.4], [-1.7, -1.72], [-1.06, -1.84], [-0.87, -2.14], [-1.02, -2.55], [-0.96, -3.0], [-0.74, -3.40], [-0.62, -3.5],
  [0.66, -3.5], [0.97, -3.46], [1.04, -3.3], [1.19, -3.0], [1.08, -2.56], [1.30, -2.36], [1.76, -2.46], [2.3, -1.7], [2.18, -0.8], [2.9, 0.1], [3.8, -0.3], [4.6, -1.4], [6.2, -1.0], [8, 0.9], [10.5, 0.4], [13, -2.0], [18, 0.8], [26, -1.5], [38, -2.5], [70, -3]];
const RIVER = [[0.82, -3.30], [0.84, -3.7], [0.98, -4.2], [0.90, -4.75], [1.16, -5.4], [1.72, -6.0], [2.35, -6.7], [2.22, -7.8], [3.05, -9.4], [3.7, -11.6], [4.3, -14.5], [4.0, -19], [5.2, -26], [4.8, -33]];

function fractalLine(pts, amp, depth, seed, keep) {
  const R = mulberry32(seed);
  const out = [pts[0]];
  const sub = (a, b, d) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (d === 0 || len < 0.02) { out.push(b); return; }
    const k = keep && keep(a, b) ? 0 : amp;
    const off = (R() - 0.5) * len * k;
    const m = [(a[0] + b[0]) / 2 - dz / len * off, (a[1] + b[1]) / 2 + dx / len * off];
    sub(a, m, d - 1); sub(m, b, d - 1);
  };
  for (let i = 1; i < pts.length; i++) sub(pts[i - 1], pts[i], depth);
  return out;
}

function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
function edt(mask, N, want) {           // squared distance (texels) to the nearest texel with mask==want
  const g = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) g[i] = mask[i] === want ? 0 : 1e10;
  const f = new Float64Array(N), d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) f[y] = g[y * N + x]; edt1d(f, N, d, v, z); for (let y = 0; y < N; y++) g[y * N + x] = d[y]; }
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) f[x] = g[y * N + x]; edt1d(f, N, d, v, z); for (let x = 0; x < N; x++) g[y * N + x] = d[x]; }
  return g;
}

// signed distance to the shore in km (+ inland), rasterised over a square region
function shoreSDF(N, cx, cz, size, shore, river) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const px = x => (x - (cx - size / 2)) / size * N, pz = z => (z - (cz - size / 2)) / size * N;
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#fff'; g.beginPath();
  g.moveTo(px(shore[0][0]), pz(shore[0][1]));
  for (const p of shore) g.lineTo(px(p[0]), pz(p[1]));
  g.lineTo(px(90), pz(-120)); g.lineTo(px(-90), pz(-120)); g.closePath(); g.fill();
  g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 1; i < river.length; i++) {
    const s = i / river.length;
    g.lineWidth = Math.max(1.2, (0.17 * (1 - s) * (1 - s) + 0.028) / size * N);
    g.beginPath(); g.moveTo(px(river[i - 1][0]), pz(river[i - 1][1])); g.lineTo(px(river[i][0]), pz(river[i][1])); g.stroke();
  }
  const img = g.getImageData(0, 0, N, N).data;
  const mask = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) mask[i] = img[i * 4] > 127 ? 1 : 0;
  const toWater = edt(mask, N, 0), toLand = edt(mask, N, 1);
  const out = new Float32Array(N * N * 4);
  const km = size / N;
  for (let i = 0; i < N * N; i++) {
    out[i * 4] = mask[i] ? (Math.sqrt(toWater[i]) - 0.5) * km : -(Math.sqrt(toLand[i]) - 0.5) * km;
    out[i * 4 + 3] = 1;
  }
  return dataTexture(out, N, N, { float: true });
}

const NEAR_C = [0.0, -3.0], NEAR_S = 9.0, FAR_S = 64.0;

function buildCoastMaps() {
  const shore = fractalLine(SHORE, 0.34, 7, 21, (a, b) => a[1] === -3.5 && b[1] === -3.5);
  const river = fractalLine(RIVER, 0.30, 5, 5);
  const sdfNear = shoreSDF(1536, NEAR_C[0], NEAR_C[1], NEAR_S, shore, river);
  const sdfFar = shoreSDF(1536, NEAR_C[0], NEAR_C[1], FAR_S, shore, river);
  COAST.shorePts = shore; COAST.riverPts = river;

  const mat = fsMaterial(GLSL_NOISE + /* glsl */`
    uniform sampler2D uSdf; uniform vec2 uC; uniform float uS; varying vec2 vUv;
    float box(vec2 p, vec2 a, vec2 b, float f){ vec2 d=max(a-p,p-b); return 1.0-smoothstep(0.0,f,max(d.x,d.y)); }
    void main(){
      vec2 q=uC+(vUv-0.5)*uS;             // q = (x,z) km
      float s=texture2D(uSdf,vUv).r;
      vec3 P=vec3(q.x,0.0,q.y);
      float headland=max(smoothstep(0.55,0.95,abs(q.x-0.05)), 0.0);
      float beach=smoothstep(0.18,0.45,snoise(P*0.85+3.0));
      float cliff=headland*(1.0-beach*0.85)*box(q,vec2(-40.0,-5.0),vec2(40.0,3.0),1.0);
      float wob=fbm3(P*38.0)*0.012+fbm3(P*9.0)*0.025;
      float si=s+wob*smoothstep(0.0,0.03,s)*0.8;
      float h;
      if(s<=0.0){ h=max(-0.06,s*0.10)-0.0015; }
      else {
        float ch=cliff*(0.070+0.050*snoise(P*2.3));
        h=ch*smoothstep(0.002,0.034,si)+(1.0-cliff)*min(s*0.07,0.007)+0.0012;
        float roll=fbm5(P*1.35+7.0);
        h+=smoothstep(0.04,0.9,s)*max(0.0,roll*0.24+0.075);
        h+=smoothstep(0.02,0.3,s)*fbm5(P*7.0)*0.018;
        float m=ridged(P*0.16+fbm3(P*0.3)*0.5);
        h+=smoothstep(1.6,9.0,s)*smoothstep(0.25,1.1,m)*0.85*smoothstep(3.0,10.0,length(q-vec2(0.0,-3.5)));
        h-=smoothstep(0.0,0.2,s)*cliff*pow(max(0.0,1.0-abs(snoise(P*6.5))*3.0),2.0)*0.035;
        h=max(h,0.001);
      }
      float city=box(q,vec2(${(CITY_X0 - 0.02).toFixed(3)},${(CITY_Z0 - 0.02).toFixed(3)}),vec2(${(CITY_X1 + 0.02).toFixed(3)},${(CITY_Z1 + 0.05).toFixed(3)}),0.30);
      if(s>0.0) h=mix(h,0.002,city);
      float forest=smoothstep(-0.05,0.18,fbm5(P*2.1+13.0)+fbm3(P*9.0)*0.35)*smoothstep(0.025,0.08,s)*(1.0-city);
      gl_FragColor=vec4(h,s,cliff,forest);
    }`, { uSdf: { value: null }, uC: { value: new THREE.Vector2(...NEAR_C) }, uS: { value: 1 } });

  const make = (sdf, S) => {
    const N = 1536;
    const rt = makeRT(N, N, { type: THREE.FloatType });
    mat.uniforms.uSdf.value = sdf; mat.uniforms.uS.value = S;
    fsPass(mat, rt);
    return rt;
  };
  COAST.nearRT = make(sdfNear, NEAR_S);
  COAST.farRT = make(sdfFar, FAR_S);
  sdfNear.dispose(); sdfFar.dispose();

  const N = 1536;
  COAST.nearData = new Float32Array(N * N * 4);
  renderer.readRenderTargetPixels(COAST.nearRT, 0, 0, N, N, COAST.nearData);

  // long dusk shadows: march the height field towards the sun once
  const sm = fsMaterial(/* glsl */`
    uniform sampler2D uH; uniform vec3 uSun; uniform float uS; varying vec2 vUv;
    void main(){
      float h0=texture2D(uH,vUv).r;
      vec2 dir=normalize(uSun.xz); float slope=uSun.y/length(uSun.xz);
      float sh=1.0;
      float t=uS/1536.0*1.5;
      for(int i=0;i<90;i++){
        vec2 uv=vUv+dir*t/uS;
        if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) break;
        float h=texture2D(uH,uv).r;
        float ray=h0+0.002+t*slope;
        sh=min(sh,clamp((ray-h)/(t*0.03)+0.5,0.0,1.0));
        t*=1.06;
      }
      gl_FragColor=vec4(sh,0.0,0.0,1.0);
    }`, { uH: { value: null }, uSun: { value: SUN_DIR }, uS: { value: 1 } });
  const shadow = (rt, S) => { const o = makeRT(1024, 1024, { type: THREE.UnsignedByteType }); sm.uniforms.uH.value = rt.texture; sm.uniforms.uS.value = S; fsPass(sm, o); return o; };
  COAST.nearShadow = shadow(COAST.nearRT, NEAR_S);
  COAST.farShadow = shadow(COAST.farRT, FAR_S);
  renderer.setRenderTarget(null);
}

// CPU lookup into the near map: returns [height km, sdf km, cliff, forest]
function coastAt(x, z) {
  const N = 1536;
  const u = (x - NEAR_C[0]) / NEAR_S + 0.5, v = (z - NEAR_C[1]) / NEAR_S + 0.5;
  const fx = clamp(u * N - 0.5, 0, N - 1.001), fy = clamp(v * N - 0.5, 0, N - 1.001);
  const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j;
  const d = COAST.nearData, out = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    const p = (x2, y2) => d[(y2 * N + x2) * 4 + c];
    out[c] = lerp(lerp(p(i, j), p(i + 1, j), a), lerp(p(i, j + 1), p(i + 1, j + 1), a), b);
  }
  return out;
}
const curveDrop = (x, z) => { const r2 = x * x + z * z; return r2 / (PLANET_KM + Math.sqrt(PLANET_KM * PLANET_KM - r2)); };

const GLSL_COASTMAP = /* glsl */`
uniform sampler2D uNearH, uFarH, uNearSh, uFarSh;
const vec2 NC=vec2(${NEAR_C[0].toFixed(2)},${NEAR_C[1].toFixed(2)});
const float NS=${NEAR_S.toFixed(2)}, FS=${FAR_S.toFixed(2)};
float nearW(vec2 q){ vec2 d=abs(q-NC)/(NS*0.5); return 1.0-smoothstep(0.86,0.97,max(d.x,d.y)); }
float farW(vec2 q){ return 1.0-smoothstep(22.0,31.0,length(q-NC)); }
vec4 coastData(vec2 q){
  float wn=nearW(q);
  vec4 a=vec4(0.0), b=vec4(0.0);
  if(wn>0.0) a=textureLod(uNearH,(q-NC)/NS+0.5,0.0);
  if(wn<1.0) b=textureLod(uFarH,(q-NC)/FS+0.5,0.0);
  return mix(b,a,wn);
}
float cloudShade(vec2 q){
  float n=sin(q.x*0.83+sin(q.y*0.47)*2.2)*sin(q.y*0.61+sin(q.x*0.29)*1.7+1.1)+0.5*sin(q.x*2.1-q.y*1.3)*sin(q.y*1.9+q.x*0.7);
  return 1.0-0.38*smoothstep(0.15,0.75,n);
}
float coastShadow(vec2 q){
  float wn=nearW(q);
  float a=textureLod(uNearSh,(q-NC)/NS+0.5,0.0).r, b=textureLod(uFarSh,(q-NC)/FS+0.5,0.0).r;
  return mix(mix(1.0,b,farW(q)),a,wn);
}
`;

function coastUniforms() {
  return {
    uNearH: { value: COAST.nearRT.texture }, uFarH: { value: COAST.farRT.texture },
    uNearSh: { value: COAST.nearShadow.texture }, uFarSh: { value: COAST.farShadow.texture },
    uSunDir: { value: SUN_DIR }, uFogMix: COAST.fogMix, uCityOn: COAST.cityOn, uCamAlt: COAST.camAlt,
    uAlb: { value: PLANET.albedo }, uAux: { value: PLANET.aux }, uCloud: { value: PLANET.cloud },
    uSun: { value: SUN_DIR }, uCloudRot: { value: new THREE.Matrix3() }, uPx: COAST.px, uRelief: COAST.relief,
  };
}

function polarGrid(nr, na, r0, r1, cx, cz) {
  const pos = new Float32Array((nr + 1) * (na + 1) * 3);
  const idx = [];
  const k = Math.log(r1 / r0) / (nr - 1);
  for (let i = 0; i <= nr; i++) {
    const r = i === 0 ? 0 : r0 * Math.exp(k * (i - 1));
    for (let j = 0; j <= na; j++) {
      const a = j / na * TAU;
      const p = (i * (na + 1) + j) * 3;
      pos[p] = cx + r * Math.cos(a); pos[p + 1] = 0; pos[p + 2] = cz + r * Math.sin(a);
      if (i < nr && j < na) {
        const v = i * (na + 1) + j;
        idx.push(v, v + 1, v + na + 1, v + 1, v + na + 2, v + na + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function buildCoast() {
  COAST.fogMix = { value: 1 };
  COAST.cityOn = { value: 1 };
  COAST.camAlt = { value: 1 };
  COAST.px = { value: 0.001 };
  COAST.relief = { value: 1 };
  buildCoastMaps();
  const scene = new THREE.Scene();
  COAST.scene = scene;

  // ---- land ----
  COAST.landMat = new THREE.ShaderMaterial({
    uniforms: coastUniforms(),
    vertexShader: GLSL_COASTMAP + /* glsl */`
      uniform float uRelief;
      varying vec3 vP; varying vec3 vW;
      void main(){
        vec2 q=position.xz;
        vec4 d=coastData(q);
        float far=farW(q);
        float r=length(q-NC);
        float h=mix(0.0015, d.r*(1.0-smoothstep(12.0,30.0,r)), far);
        h=mix(0.0015, h, uRelief);
        float r2=q.x*q.x+q.y*q.y;
        vec3 p=vec3(q.x, h-r2/(${PLANET_KM.toFixed(1)}+sqrt(${(PLANET_KM * PLANET_KM).toFixed(1)}-r2)), q.y);
        vP=vec3(q.x,h,q.y);
        vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: GLSL_NOISE + GLSL_TOWN + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_GLOBE + GLSL_COASTMAP + /* glsl */`
      uniform float uFogMix, uCityOn, uCamAlt, uRelief;
      varying vec3 vP, vW;
      void main(){
        vec2 q=vP.xz;
        vec4 d=coastData(q);
        float far=farW(q);
        vec3 sp=normalize(vec3(vW.x,vW.y+${PLANET_KM.toFixed(1)},vW.z));
        vec4 pa=textureCube(uAlb,sp);
        float s=d.g, pland=pa.a;
        if(far>0.5){ if(s<-0.0015) discard; } else { if(pland<0.5) discard; }
        if(uCityOn>0.5 && q.x>${CITY_X0.toFixed(3)} && q.x<${CITY_X1.toFixed(3)} && q.y>${CITY_Z0.toFixed(3)} && q.y<${CITY_Z1.toFixed(3)} && s>-0.002 && d.r<0.012){
          // cut away exactly the ragged patch that the town's own ground covers
          vec2 m=vec2(q.x*1000.0,(q.y+3.5)*1000.0);
          if(townEdge(m)>=0.0||m.y>=-30.0) discard;
        }
        float dist=length(cameraPosition-vW);
        vec3 V=normalize(cameraPosition-vW);
        float blend=max(smoothstep(9.0,32.0,length(q)), 1.0-uRelief);
        float urban=0.0;
        vec3 col=vec3(0.0);
        if(blend<1.0){
        float foot=max(dist*0.0006,0.0004);
        float e=max(0.006,foot);
        float h0=d.r;
        float hx=coastData(q+vec2(e,0.0)).r, hz=coastData(q+vec2(0.0,e)).r;
        vec3 n=normalize(vec3(-(hx-h0)/e*far, 1.0, -(hz-h0)/e*far));
        vec3 P=vec3(q.x,h0*3.0,q.y);
        float w1=smoothstep(0.02,0.004,foot), w2=smoothstep(0.004,0.0009,foot);
        vec3 bump=vec3(snoise(P*38.0),0.0,snoise(P*38.0+19.0))*0.30*w1+vec3(snoise(P*190.0),0.0,snoise(P*190.0+7.0))*0.28*w2;
        float slope=1.0-n.y;
        float rock=smoothstep(0.22,0.50,slope+fbm3(P*21.0)*0.10);
        float forest=d.a*(1.0-rock);
        // fields: an irregular patchwork
        vec3 v=voronoi3(vec3(q.x*7.5,0.3,q.y*7.5)+fbm3(P*3.0)*0.7);
        vec3 field=mix(vec3(0.075,0.105,0.030),vec3(0.230,0.170,0.062),smoothstep(0.35,0.75,v.z));
        field=mix(field,vec3(0.040,0.080,0.028),step(0.78,v.z));
        float edge=smoothstep(0.0,0.055,v.y-v.x);
        field*=mix(0.55,1.0,mix(1.0,edge,w1));
        float furrow=sin((q.x*cos(v.z*12.0)+q.y*sin(v.z*12.0))*900.0);
        field*=1.0+furrow*0.12*w2;
        field*=1.0+fbm3(P*62.0)*0.45*w1;
        vec3 alb=field;
        float canopy=voronoi3(vec3(q.x*95.0,0.0,q.y*95.0)).x;
        vec3 fcol=mix(vec3(0.016,0.042,0.018),vec3(0.044,0.070,0.026),smoothstep(-0.3,0.5,fbm3(P*14.0)));
        fcol*=mix(1.0,1.55-canopy*1.25,w1);
        alb=mix(alb,fcol,forest);
        float strata=snoise(vec3(h0*190.0+snoise(P*14.0)*0.8, q.x*5.0, q.y*5.0));
        vec3 rc=mix(vec3(0.115,0.085,0.064),vec3(0.205,0.150,0.103),smoothstep(-0.5,0.6,strata));
        rc*=0.85+0.4*fbm3(P*vec3(75.0,30.0,75.0))*w1;
        rc*=0.75+0.55*ridged(P*vec3(46.0,16.0,46.0))*w1+0.3*(1.0-w1);
        // scrub clinging to the ledges breaks up the face
        float ledge=smoothstep(0.10,0.55,snoise(vec3(h0*85.0+snoise(P*9.0)*1.3,q.x*11.0,q.y*11.0)))*smoothstep(-0.35,0.30,snoise(P*55.0));
        rc=mix(rc,vec3(0.030,0.052,0.020)*(1.0+snoise(P*300.0)*0.6*w1),ledge*0.88);
        alb=mix(alb,rc,rock);
        float sand=(1.0-smoothstep(0.012,0.032,s+fbm3(P*40.0)*0.008))*(1.0-smoothstep(0.25,0.5,d.b))*step(h0,0.012);
        alb=mix(alb,vec3(0.34,0.245,0.14)*(1.0+snoise(P*700.0)*0.18*w2),sand);
        alb=mix(alb,rc*0.45,(1.0-smoothstep(0.0,0.014,s))*(1.0-sand));
        // urban ground near the city centre
        urban=1.0-smoothstep(0.25,0.7,length((q-vec2(0.05,-4.05))*vec2(0.75,1.0)));
        urban*=0.55+0.45*smoothstep(-0.2,0.4,snoise(P*11.0));
        alb=mix(alb,vec3(0.060,0.052,0.050)*(1.0+snoise(P*260.0)*0.5*w1),urban*(1.0-rock)*(1.0-forest*0.5));
        vec3 gn=sp;
        vec3 bn=normalize(n+vec3(gn.x,0.0,gn.z)+bump*(1.0+rock));
        float sh=coastShadow(q)*cloudShade(q);
        float lights=textureCube(uAux,sp).g*smoothstep(3.0,14.0,length(q));
        float spk=0.4+1.6*smoothstep(0.2,0.7,snoise(sp*5200.0));
        col=planetShade(alb,0.0,gn,bn,V,uSunDir,lights,sh,spk);
        // the town trails off into outlying streets and farms: scattered lamps
        float te=townEdge(vec2(q.x*1000.0,(q.y+3.5)*1000.0));
        float sprawl=exp(min(te,0.0)/330.0)*smoothstep(-0.25,0.45,snoise(vec3(q*3.1,2.0))+0.3*snoise(vec3(q*9.0,5.0)))*step(0.015,s)*(1.0-rock)*(1.0-forest*0.6);
        if(sprawl>0.003){
          vec2 cm=q*1000.0/19.0; vec2 id=floor(cm);
          // a lamp stays a pin up close, never a soft disc on the hillside
          float rp=max(mix(0.065,0.2,smoothstep(0.0006,0.0032,foot)),foot*42.0);
          float pin=smoothstep(rp*1.5,rp*0.5,length(fract(cm)-0.5-(hash22(id)-0.5)*0.6))*step(0.74,hash12(id+3.1));
          float lamp=mix(pin*2.2*clamp(0.2/rp,0.35,1.2),0.075,smoothstep(0.005,0.018,foot));
          col+=mix(vec3(1.0,0.50,0.16),vec3(1.0,0.80,0.55),step(0.8,hash12(id+9.0)))*lamp*sprawl*0.55;
          col+=vec3(0.050,0.036,0.026)*sprawl*sh*0.5;
        }
        }
        urban*=1.0-blend;
        if(blend>0.0) col=mix(col, globeColor(sp,V,dist/${PLANET_KM.toFixed(1)}), blend);
        // warm glow of the town spilling onto the ground
        col+=vec3(1.0,0.50,0.18)*urban*urban*0.016*uFogMix;
        vec3 fogged=aerialFog(col,-V,dist,uCamAlt,vP.y);
        col=mix(col,fogged,uFogMix);
        gl_FragColor=vec4(col,1.0);
      }`,
  });
  const land = new THREE.Mesh(polarGrid(760, 1152, 0.012, COAST_RADIUS_KM, 0.0, -3.0), COAST.landMat);
  land.frustumCulled = false;
  scene.add(land);

  // ---- sea ----
  COAST.waterMat = new THREE.ShaderMaterial({
    uniforms: {
      ...coastUniforms(), uTime: { value: 0 }, uNoise: { value: ASSETS.noise3 },
      uReflect: { value: null }, uReflectOn: { value: 0 }, uRes: { value: new THREE.Vector2(RW, RH) },
    },
    vertexShader: /* glsl */`
      varying vec3 vP, vW;
      void main(){
        vec2 q=position.xz;
        float r2=q.x*q.x+q.y*q.y;
        vec3 p=vec3(q.x, -r2/(${PLANET_KM.toFixed(1)}+sqrt(${(PLANET_KM * PLANET_KM).toFixed(1)}-r2)), q.y);
        vP=vec3(q.x,0.0,q.y);
        vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      ${GLSL_NOISE} ${GLSL_SKY} ${GLSL_PLANET_SHADE} ${GLSL_GLOBE} ${GLSL_COASTMAP}
      uniform float uFogMix, uCityOn, uCamAlt, uTime, uReflectOn, uRelief; uniform sampler3D uNoise; uniform sampler2D uReflect; uniform vec2 uRes;
      varying vec3 vP, vW;
      // periodic in 30 s: each layer advances a whole number of tiles
      vec2 grad(vec2 q,float scale,vec2 cycles,float slice){
        vec3 uv=vec3(q*scale+cycles*uTime/30.0, slice);
        float e=0.018;
        float c=texture(uNoise,uv).r;
        return vec2(texture(uNoise,uv+vec3(e,0,0)).r-c, texture(uNoise,uv+vec3(0,e,0)).r-c)/e;
      }
      void main(){
        vec2 q=vP.xz;
        vec3 sp=normalize(vec3(vW.x,vW.y+${PLANET_KM.toFixed(1)},vW.z));
        vec4 pa=textureCube(uAlb,sp);
        float far=farW(q);
        vec4 d=coastData(q);
        float s=far>0.5?d.g:(pa.a>0.5?0.2:-1.0);
        if(s>0.004) discard;
        vec3 Vv=cameraPosition-vW; float dist=length(Vv); vec3 V=Vv/dist;
        float foot=dist*0.00065/max(V.y,0.08);
        vec2 g=vec2(0.0);
        float rough=0.0;
        float k;
        k=smoothstep(0.10,0.02,foot); g+=grad(q,2.1,vec2(2.0,3.0),0.13)*0.030*k;
        k=smoothstep(0.03,0.006,foot); g+=grad(q,7.3,vec2(-5.0,7.0),0.37)*0.045*k; rough+=(1.0-k)*0.3;
        k=smoothstep(0.009,0.0018,foot); g+=grad(q,23.0,vec2(11.0,17.0),0.61)*0.055*k; rough+=(1.0-k)*0.3;
        k=smoothstep(0.0028,0.0005,foot); g+=grad(q,79.0,vec2(-31.0,43.0),0.83)*0.055*k; rough+=(1.0-k)*0.4;
        k=smoothstep(0.0009,0.0001,foot); g+=grad(q,277.0,vec2(97.0,113.0),0.27)*0.040*k;
        float sheltered=1.0-0.55*smoothstep(0.9,0.2,length((q-vec2(0.0,-3.2))*vec2(1.0,1.4)));
        g*=sheltered*(0.7+0.6*texture(uNoise,vec3(q*0.37,0.5)).r);
        vec3 n=normalize(vec3(-g.x,1.0,-g.y)+vec3(sp.x,0.0,sp.z));
        float slick=texture(uNoise,vec3(q*0.093+0.31,0.9)).r*0.62+texture(uNoise,vec3(q*0.41,0.2)).r*0.38;
        float slick2=smoothstep(0.42,0.62,texture(uNoise,vec3(q*vec2(0.9,1.9)+0.7,0.55)).r);
        vec3 R=reflect(-V,n); R.y=abs(R.y)+rough*0.055+(slick-0.5)*0.22+(slick2-0.5)*0.05;
        R=normalize(R);
        float fres=0.02+0.98*pow(1.0-clamp(dot(n,V)+rough*0.06,0.0,1.0),5.0);
        vec3 sky=duskSky(R);
        vec3 body=mix(vec3(0.004,0.016,0.028),vec3(0.006,0.045,0.052),exp(min(s,0.0)*14.0))*(0.55+slick*0.9);
        body+=vec3(0.010,0.008,0.020)*(slick2*0.8+smoothstep(0.35,0.7,slick));
        float sh=coastShadow(q)*cloudShade(q);
        vec3 col=mix(body,sky*0.92,fres*(0.8+slick2*0.35));
        // the low sun's glitter path
        vec3 H=normalize(uSunDir+V);
        float nh=max(dot(n,H),0.0);
        float spec=pow(nh,mix(900.0,90.0,clamp(rough,0.0,1.0)))*mix(14.0,1.6,clamp(rough,0.0,1.0));
        col+=sunThroughAir(dot(sp,uSunDir))*spec*sh*0.55*uRelief*uRelief;
        if(uReflectOn>0.5){
          vec2 uv=gl_FragCoord.xy/uRes;
          vec2 off=vec2(g.x*0.10, abs(g.y)*0.45+0.0)*clamp(0.5/(dist+0.3),0.05,0.7);
          vec3 rc=vec3(0.0); float wsum=0.0;
          for(int i=0;i<9;i++){ float fi=float(i)-4.0; float w=1.0-abs(fi)/5.0;
            vec4 t=texture2D(uReflect,vec2(uv.x+off.x, uv.y+off.y*0.5+fi*0.0042*(0.35+rough)));
            rc+=t.rgb*w; wsum+=w; }
          rc/=wsum;
          col+=rc*clamp(fres*2.2+0.12,0.0,0.85);
        }
        // surf: lines of breakers rolling in, white water under the cliffs
        float off=max(-s,0.0);
        if(off<0.16 && far>0.5){
          float nz=texture(uNoise,vec3(q*9.0,0.2)).r*2.0-1.0;
          float nz2=texture(uNoise,vec3(q*47.0,0.4+0.05*sin(uTime*6.2831853/30.0*4.0))).g;
          float phase=off/0.030+nz*1.3+uTime*7.0/30.0;
          float band=smoothstep(0.70,0.98,fract(phase))*(1.0-smoothstep(0.98,1.0,fract(phase)));
          float exposed=1.0-smoothstep(0.7,0.2,length((q-vec2(0.0,-3.2))*vec2(1.0,1.5)))*0.8;
          float foam=band*smoothstep(0.12,0.02,off)*smoothstep(0.35,0.75,nz2+nz*0.3);
          float wash=smoothstep(0.014+0.009*sin(uTime*6.2831853*5.0/30.0+nz*5.0),0.0,off)*smoothstep(0.2,0.65,nz2+0.2);
          foam=clamp((foam*1.2+wash*(0.6+d.b*0.5))*exposed,0.0,1.0);
          vec3 fc=sunThroughAir(dot(sp,uSunDir))*0.22*sh+vec3(0.12,0.17,0.30);
          col=mix(col,fc,foam*0.92);
        }
        float blend=max(smoothstep(14.0,60.0,length(q)), 1.0-uRelief);
        if(blend>0.0) col=mix(col, globeColor(sp,V,dist/${PLANET_KM.toFixed(1)}), blend);
        vec3 fogged=aerialFog(col,-V,dist,uCamAlt,0.0);
        col=mix(col,fogged,uFogMix);
        gl_FragColor=vec4(col,1.0);
      }`,
  });
  const water = new THREE.Mesh(polarGrid(300, 480, 0.02, COAST_RADIUS_KM, 0.0, -3.0), COAST.waterMat);
  water.frustumCulled = false;
  scene.add(water);

  buildForest(scene);
  buildCoastRoads(scene);
  buildBoats(scene);
  buildLighthouse(scene);
  buildSkyAndClouds();
}

function lambertDusk(extra = '') {
  return /* glsl */`
    ${GLSL_SKY} ${GLSL_PLANET_SHADE}
    uniform float uFogMix, uCamAlt;
    vec3 duskLit(vec3 alb, vec3 n, vec3 wp, float sh){
      vec3 V=normalize(cameraPosition-wp);
      vec3 col=alb*sunThroughAir(uSunDir.y)*3.6*max(dot(n,uSunDir),0.0)*1.3*sh+alb*mix(vec3(0.07,0.09,0.18),vec3(0.20,0.26,0.46),n.y*0.5+0.5)*0.55;
      return col;
    }
    vec3 fogIt(vec3 col, vec3 wp){
      vec3 Vv=cameraPosition-wp; float d=length(Vv);
      return mix(col,aerialFog(col,-Vv/d,d,uCamAlt,max(wp.y,0.0)),uFogMix);
    }
    ${extra}`;
}

function buildForest(scene) {
  const R = mulberry32(808);
  const base = new THREE.IcosahedronGeometry(1, 2);
  {
    const p = base.attributes.position, v = V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n = 1 + 0.55 * fbm2(v.x * 2.4 + v.z * 1.7, v.y * 2.4 - v.z, 3);
      p.setXYZ(i, v.x * n * 0.85, (v.y * n + 0.65) * 1.0, v.z * n * 0.85);
    }
    base.computeVertexNormals();
  }
  const data = [];
  let n = 0, guard = 0;
  while (n < 70000 && guard++ < 900000) {
    const x = -3.6 + R() * 7.2, z = -6.2 + R() * 5.4;
    const [h, s, , forest] = coastAt(x, z);
    if (s < 0.03 || forest < 0.45 || R() > forest) continue;
    if (x > CITY_X0 - 0.03 && x < CITY_X1 + 0.03 && z > CITY_Z0 - 0.03 && z < CITY_Z1 + 0.03) continue;
    const h2 = coastAt(x + 0.01, z)[0], h3 = coastAt(x, z + 0.01)[0];
    if (Math.hypot(h2 - h, h3 - h) / 0.01 > 0.9) continue;
    data.push(x, h - curveDrop(x, z), z, 0.0045 + R() * R() * 0.0055);
    n++;
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('normal', base.attributes.normal);
  g.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array(data), 4));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: coastUniforms(),
    vertexShader: GLSL_COASTMAP + /* glsl */`
      attribute vec4 off; varying vec3 vN, vW, vL; varying float vSh, vV;
      void main(){
        vec3 p=off.xyz+position*off.w*vec3(1.0,1.15,1.0);
        vN=normal; vL=position; vV=fract(off.x*437.1+off.z*91.7);
        vSh=coastShadow(off.xz);
        vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: GLSL_NOISE + lambertDusk() + /* glsl */`
      varying vec3 vN, vW, vL; varying float vSh, vV;
      void main(){
        float nz=snoise(vL*4.0+vV*40.0);
        vec3 n=normalize(vN+vec3(nz,snoise(vL*4.0+9.0),snoise(vL*4.0+17.0))*0.55);
        vec3 alb=mix(vec3(0.014,0.036,0.018),vec3(0.050,0.072,0.022),vV)*(0.85+0.5*nz);
        float ao=clamp(0.35+vL.y*0.45,0.15,1.0);
        vec3 col=duskLit(alb,n,vW,vSh)*ao;
        gl_FragColor=vec4(fogIt(col,vW),1.0);
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  scene.add(m);
  COAST.trees = m;
}

function roadPath(points, closed) {
  const pts = points.map(([x, z]) => V3(x, 0, z));
  return new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
}

function buildCoastRoads(scene) {
  const R = mulberry32(909);
  const paths = [
    [[-0.66, -3.62], [-0.9, -3.45], [-1.12, -3.0], [-1.18, -2.55], [-1.05, -2.2], [-1.16, -1.98]],
    [[-1.18, -2.55], [-1.6, -2.15], [-2.4, -1.9], [-3.4, -2.35], [-4.6, -2.2], [-5.6, -3.6], [-7.4, -4.5], [-10, -6.2], [-14, -5.6], [-19, -5.2]],
    [[0.70, -3.66], [1.1, -3.58], [1.36, -3.1], [1.32, -2.66], [1.62, -2.62], [2.1, -2.35], [2.6, -1.6], [2.5, -1.0], [3.0, -0.4], [3.9, -0.7], [4.7, -1.8], [6.4, -1.5], [8.4, 0.3], [11, -0.4], [14, -2.8], [19, -0.6]],
    [[-0.1, -4.55], [-0.2, -5.0], [0.1, -5.7], [-0.15, -6.5], [0.3, -7.4], [-0.2, -9.0], [0.5, -11], [0.0, -14]],
    [[0.7, -4.15], [1.5, -4.3], [2.2, -5.0], [2.9, -5.1], [3.9, -5.9], [5.5, -6.2]],
    [[-0.66, -4.2], [-1.4, -4.4], [-2.3, -4.0], [-3.1, -4.6], [-4.4, -4.4], [-6, -5.6]],
  ];
  const verts = [], idx = [], lampP = [], lampC = [], carA = [], carB = [];
  const heightAt = (x, z) => {
    const inNear = Math.abs(x - NEAR_C[0]) < NEAR_S * 0.47 && Math.abs(z - NEAR_C[1]) < NEAR_S * 0.47;
    return (inNear ? Math.max(coastAt(x, z)[0], 0.001) : 0.03) - curveDrop(x, z);
  };
  COAST.roads = [];
  let base = 0;
  for (const path of paths) {
    const c = roadPath(path);
    const len = c.getLength();
    const n = Math.ceil(len / 0.012);
    const samples = [];
    for (let i = 0; i <= n; i++) {
      const p = c.getPointAt(i / n), tg = c.getTangentAt(i / n);
      p.y = heightAt(p.x, p.z) + 0.0016;
      samples.push(p.clone());
      const sx = -tg.z, sz = tg.x, w = 0.0048;
      verts.push(p.x + sx * w, heightAt(p.x + sx * w, p.z + sz * w) + 0.0016, p.z + sz * w, p.x - sx * w, heightAt(p.x - sx * w, p.z - sz * w) + 0.0016, p.z - sz * w);
      if (i < n) idx.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
      if (i % 5 === 0) { lampP.push(p.x + sx * 0.007, p.y + 0.009, p.z + sz * 0.007); lampC.push(1.0, 0.55, 0.16, 0.8 + R() * 0.5); }
    }
    base += (n + 1) * 2;
    // vehicles: positions are looped in whole numbers per 30 s
    const cars = Math.ceil(len / 0.16);
    for (let i = 0; i < cars; i++) {
      const dir = R() < 0.5 ? 1 : -1;
      carA.push({ path: samples, phase: R(), loops: 30 * (0.014 + R() * 0.008) / len, dir });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: coastUniforms(),
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: lambertDusk() + `varying vec3 vW; void main(){ vec3 col=duskLit(vec3(0.05,0.046,0.045),vec3(0,1,0),vW,0.7); gl_FragColor=vec4(fogIt(col,vW),1.0); }`,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const road = new THREE.Mesh(g, mat);
  road.frustumCulled = false;
  scene.add(road);

  // houses' windows scattered in villages
  for (let i = 0; i < 2600; i++) {
    const hub = [[-1.3, -3.1], [-1.5, -2.3], [1.5, -3.3], [-0.3, -4.9], [0.6, -4.9], [-1.2, -4.2], [1.3, -4.5], [2.5, -1.5], [-3.2, -2.5]][(R() * 9) | 0];
    const x = hub[0] + gauss(R) * 0.2, z = hub[1] + gauss(R) * 0.2;
    const [h, s] = coastAt(x, z);
    if (s < 0.03) continue;
    if (x > CITY_X0 && x < CITY_X1 && z > CITY_Z0 && z < CITY_Z1) continue;
    lampP.push(x, h - curveDrop(x, z) + 0.006, z);
    lampC.push(1.0, 0.62 + R() * 0.2, 0.28 + R() * 0.25, 0.25 + R() * R() * 0.8);
  }
  COAST.lampPts = makeLightPoints(lampP, lampC, 0.0022);
  scene.add(COAST.lampPts);

  COAST.cars = carA;
  const n = carA.length;
  const cp = new Float32Array(n * 12), cc = new Float32Array(n * 16);
  for (let i = 0; i < n; i++) {
    cc.set([1.0, 0.93, 0.78, 1.5, 1.0, 0.93, 0.78, 1.5, 1.0, 0.07, 0.03, 0.9, 1.0, 0.07, 0.03, 0.9], i * 16);
  }
  COAST.carPos = cp;
  COAST.carPts = makeLightPoints(cp, cc, 0.0016);
  scene.add(COAST.carPts);
}

// Soft light sources with a minimum on-screen size, so far towns still twinkle
// as steady points. size is in world units.
function makeLightPoints(pos, col, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos instanceof Float32Array ? pos : new Float32Array(pos), 3));
  g.setAttribute('col', new THREE.BufferAttribute(col instanceof Float32Array ? col : new Float32Array(col), 4));
  const mat = pointMaterial({
    uniforms: { uSize: { value: size }, uFocal: { value: 1500 }, uGain: { value: 1 } },
    vertex: `attribute vec4 col; uniform float uSize, uFocal, uPx, uGain; varying vec3 vC;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv;
        float s=uSize*uFocal/max(-mv.z,1e-6);
        float px=clamp(s,2.2*uPx,7.0*uPx);
        gl_PointSize=px;
        float energy=clamp(s*s/(px*px),0.10,1.0);
        vC=col.rgb*col.a*uGain*pow(energy,0.55)*1.9; }`,
    fragment: `varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; float r=dot(d,d); gl_FragColor=vec4(vC*(exp(-r*30.0)+0.10*exp(-r*9.0))*smoothstep(0.25,0.15,r),1.0); }`,
  });
  const p = new THREE.Points(g, mat);
  p.frustumCulled = false;
  return p;
}

function updateCoastCars(t) {
  const tau = mod(t - 8, 30) + 8;
  const cp = COAST.carPos;
  COAST.cars.forEach((c, i) => {
    const n = c.path.length - 1;
    const u = mod(c.phase + c.dir * c.loops * tau / 30, 1);
    const f = u * n, k = Math.min(n - 1, f | 0), a = f - k;
    const p = c.path[k], q = c.path[k + 1];
    let tx = (q.x - p.x), tz = (q.z - p.z); const l = Math.hypot(tx, tz) || 1; tx *= c.dir / l; tz *= c.dir / l;
    const x = lerp(p.x, q.x, a) + tz * 0.0022, y = lerp(p.y, q.y, a) + 0.0012, z = lerp(p.z, q.z, a) - tx * 0.0022;
    let o = i * 12;
    for (const [fw, side] of [[0.0025, 0.0009], [0.0025, -0.0009], [-0.0025, 0.0009], [-0.0025, -0.0009]]) {
      cp[o++] = x + tx * fw - tz * side; cp[o++] = y; cp[o++] = z + tz * fw + tx * side;
    }
  });
  COAST.carPts.geometry.attributes.position.needsUpdate = true;
}

function buildBoats(scene) {
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1, -0.28); hullShape.lineTo(0.45, -0.28); hullShape.quadraticCurveTo(0.85, -0.2, 1.05, 0); hullShape.quadraticCurveTo(0.85, 0.2, 0.45, 0.28); hullShape.lineTo(-1, 0.28); hullShape.closePath();
  const hull = new THREE.ExtrudeGeometry(hullShape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  hull.rotateX(-Math.PI / 2);
  const cabin = new THREE.BoxGeometry(0.5, 0.26, 0.34); cabin.translate(-0.35, 0.42, 0);
  const mast = new THREE.CylinderGeometry(0.02, 0.025, 1.2, 6); mast.translate(0.15, 0.85, 0);
  const boom = new THREE.CylinderGeometry(0.014, 0.014, 0.75, 6); boom.rotateZ(1.0); boom.translate(0.45, 0.75, 0);
  const mk = (alb) => new THREE.ShaderMaterial({
    uniforms: { ...coastUniforms(), uAlbC: { value: new THREE.Color(alb) } },
    vertexShader: `varying vec3 vN, vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: lambertDusk() + `uniform vec3 uAlbC; varying vec3 vN, vW; void main(){ gl_FragColor=vec4(fogIt(duskLit(uAlbC,normalize(vN),vW,1.0),vW),1.0); }`,
    side: THREE.DoubleSide,
  });
  const mats = [mk(0x5a2218), mk(0x1d3a52), mk(0x2f4a38), mk(0x76716a)];
  const white = mk(0xa8a29a), dark = mk(0x302a26);
  const wakeGeo = new THREE.PlaneGeometry(1, 1, 24, 6);
  wakeGeo.rotateX(-Math.PI / 2);
  wakeGeo.translate(-0.5, 0, 0);
  const wakeMat = new THREE.ShaderMaterial({
    uniforms: { ...coastUniforms(), uNoise: { value: ASSETS.noise3 }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vU; varying vec3 vW; void main(){ vU=vec2(-position.x, position.z); vec3 p=position; p.z*=0.12+(-position.x)*0.95;
      vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp sampler3D;\n` + lambertDusk() + `uniform sampler3D uNoise; uniform float uTime; varying vec2 vU; varying vec3 vW;
      void main(){ float x=vU.x, y=abs(vU.y)*2.0;
        float arm=exp(-pow((y-0.88)/0.12,2.0)); float core=exp(-pow(y/0.22,2.0))*exp(-x*3.0);
        float n=texture(uNoise,vec3(x*5.0-uTime*0.5,vU.y*3.0,0.3)).g; float n2=texture(uNoise,vec3(x*17.0-uTime*1.5,vU.y*9.0,0.7)).r;
        float a=(arm*0.75+core*1.5)*(1.0-x)*(1.0-x)*smoothstep(0.3,0.75,n*0.6+n2*0.5);
        vec3 col=vec3(0.20,0.24,0.34)+sunThroughAir(uSunDir.y)*0.16;
        gl_FragColor=vec4(fogIt(col,vW),clamp(a,0.0,0.85)); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  COAST.wakeMat = wakeMat;
  const boats = [
    [-0.30, -1.75, 2.3, 0.018], [0.38, -2.35, -1.9, 0.014], [0.12, -1.05, 1.25, 0.022], [-0.62, -2.75, 0.5, 0.012], [0.62, -2.95, -2.6, 0.011], [-1.55, -0.9, 0.2, 0.024],
    [1.55, -1.2, 2.9, 0.016], [-0.45, 0.35, -0.7, 0.02], [0.9, 0.2, 1.9, 0.017], [-2.4, 0.1, 0.9, 0.025], [0.15, -2.9, 3.6, 0.01], [-0.12, -2.45, -0.9, 0.013], [2.1, 0.8, 2.4, 0.02],
  ];
  COAST.boats = [];
  const lp = [], lc = [];
  boats.forEach(([x, z, head, size], i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(hull, mats[i % 4]), new THREE.Mesh(cabin, white), new THREE.Mesh(mast, dark), new THREE.Mesh(boom, dark));
    g.scale.setScalar(size * 0.75);
    g.rotation.y = head;
    scene.add(g);
    const w = new THREE.Mesh(wakeGeo, wakeMat);
    w.scale.set(size * 9, 1, size * 3.2);
    w.rotation.y = head;
    scene.add(w);
    COAST.boats.push({ g, w, x, z, head, size, speed: 0.0028 + (i % 3) * 0.0012 });
    lp.push(0, 0, 0, 0, 0, 0); lc.push(1.0, 0.7, 0.35, 1.3, 1.0, 0.85, 0.6, 0.8);
  });
  COAST.boatPos = new Float32Array(lp);
  COAST.boatPts = makeLightPoints(COAST.boatPos, new Float32Array(lc), 0.0017);
  scene.add(COAST.boatPts);
}

function updateBoats(t) {
  const tau = mod(t - 8, 30) + 8;
  COAST.wakeMat.uniforms.uTime.value = tau;
  COAST.boats.forEach((b, i) => {
    const dx = Math.cos(b.head), dz = -Math.sin(b.head);
    const x = b.x + dx * b.speed * (tau - 17), z = b.z + dz * b.speed * (tau - 17);
    const y = -curveDrop(x, z);
    b.g.position.set(x, y + 0.0004 * Math.sin(TAU * (tau * 9 / 30) + i), z);
    b.g.rotation.z = 0.04 * Math.sin(TAU * (tau * 7 / 30) + i * 2);
    b.w.position.set(x - dx * b.size * 0.6, y + 0.0004, z - dz * b.size * 0.6);
    COAST.boatPos.set([x + dx * b.size * 0.1, y + b.size * 1.1, z + dz * b.size * 0.1, x - dx * b.size * 0.35, y + b.size * 0.42, z - dz * b.size * 0.35], i * 6);
  });
  COAST.boatPts.geometry.attributes.position.needsUpdate = true;
}

function buildLighthouse(scene) {
  const x = -0.99, z = -1.99;
  let h = 0;
  for (let dx = -0.01; dx <= 0.01; dx += 0.005) h = Math.max(h, coastAt(x + dx, z)[0]);
  const base = h - curveDrop(x, z) - 0.002;
  const mat = new THREE.ShaderMaterial({
    uniforms: coastUniforms(),
    vertexShader: `varying vec3 vN, vW, vL; void main(){ vL=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + lambertDusk() + `varying vec3 vN, vW, vL; void main(){
      float band=step(0.5,fract(vL.y/0.0105));
      vec3 alb=mix(vec3(0.62,0.58,0.52),vec3(0.34,0.045,0.03),band);
      if(vL.y>0.0322) alb=vec3(0.05,0.05,0.055);
      alb*=0.9+0.2*snoise(vL*900.0);
      gl_FragColor=vec4(fogIt(duskLit(alb,normalize(vN),vW,1.0),vW),1.0); }`,
  });
  const g = new THREE.Group();
  const tower = new THREE.CylinderGeometry(0.0035, 0.0052, 0.030, 24); tower.translate(0, 0.015, 0);
  const gallery = new THREE.CylinderGeometry(0.0048, 0.0048, 0.0012, 24); gallery.translate(0, 0.0306, 0);
  const roof = new THREE.ConeGeometry(0.0038, 0.0035, 24); roof.translate(0, 0.0382, 0);
  const house = new THREE.BoxGeometry(0.016, 0.007, 0.009); house.translate(0.012, 0.0035, 0.004);
  g.add(new THREE.Mesh(tower, mat), new THREE.Mesh(gallery, mat), new THREE.Mesh(roof, mat), new THREE.Mesh(house, mat));
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.0027, 0.0027, 0.0052, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.4, 1.2) }));
  lantern.position.y = 0.0338;
  g.add(lantern);
  g.position.set(x, base, z);
  scene.add(g);
  // the sweeping beam, as light scattered in the sea haze
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uNoise: { value: ASSETS.noise3 }, uTime: { value: 0 }, uGain: { value: 1 } },
    vertexShader: `varying vec3 vL, vN, vV; void main(){ vL=position; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D uNoise; uniform float uTime, uGain; varying vec3 vL, vN, vV;
      void main(){ float s=clamp(vL.x/1.1,0.0,1.0);
        float edge=pow(abs(dot(normalize(vN),normalize(vV))),1.6);
        float n=0.7+0.6*texture(uNoise,vec3(vL.x*3.0,vL.y*8.0,vL.z*8.0)).r;
        float a=edge*pow(1.0-s,2.2)*smoothstep(0.0,0.015,s)*n;
        gl_FragColor=vec4(vec3(1.0,0.86,0.62)*a*0.12*uGain,1.0); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.CylinderGeometry(0.032, 0.0025, 1.1, 32, 24, true);
  cone.rotateZ(-Math.PI / 2);
  cone.translate(0.55, 0, 0);
  const pivot = new THREE.Group();
  const b1 = new THREE.Mesh(cone, beamMat);
  const b2 = new THREE.Mesh(cone, beamMat); b2.rotation.y = Math.PI;
  pivot.add(b1, b2);
  pivot.position.set(x, base + 0.0338, z);
  scene.add(pivot);
  COAST.beam = pivot;
  COAST.beamMat = beamMat;
}

function buildSkyAndClouds() {
  // dusk sky dome, laid under all geometry
  COAST.skyMat = new THREE.ShaderMaterial({
    uniforms: { ...RAY_UNIFORMS(), uSunDir: { value: SUN_DIR }, uMix: { value: 1 }, uNoise: { value: ASSETS.noise3 }, uCamAlt: COAST.camAlt },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.99999999,1.0); }`,
    fragmentShader: `precision highp sampler3D;\n` + GLSL_HASH + GLSL_RAY + GLSL_SKY + /* glsl */`
      uniform float uMix, uCamAlt; uniform sampler3D uNoise; varying vec2 vUv;
      void main(){
        vec3 rd=viewRay(vUv);
        vec3 o=uCamPos+vec3(0.0,${PLANET_KM.toFixed(1)},0.0);
        float b=dot(o,rd), c=dot(o,o)-${(PLANET_KM * PLANET_KM).toFixed(1)}; float h=b*b-c;
        float ground=(h>0.0&&-b-sqrt(max(h,0.0))>0.0)?1.0:0.0;
        float dip=sqrt(max(2.0*max(uCamPos.y,0.0)/${PLANET_KM.toFixed(1)},0.0));
        vec3 d=normalize(vec3(rd.x, rd.y+dip*(1.0-smoothstep(0.0,0.4,rd.y)), rd.z));
        vec3 col=duskSky(ground>0.5?normalize(vec3(d.x,0.002,d.z)):d);
        // high cirrus catching the last light
        if(d.y>0.015){
          vec2 q=d.xz/(d.y+0.12);
          float n=texture(uNoise,vec3(q.x*0.07,q.y*0.20,0.3)).r*0.65+texture(uNoise,vec3(q.x*0.31,q.y*0.62,0.7)).r*0.35;
          float ci=smoothstep(0.52,0.78,n)*smoothstep(0.015,0.07,d.y)*(1.0-smoothstep(0.35,0.8,d.y));
          float tw=pow(clamp(dot(normalize(d.xz),normalize(uSunDir.xz))*0.5+0.5,0.0,1.0),2.0);
          col=mix(col,mix(vec3(0.34,0.17,0.30),vec3(1.35,0.46,0.24),tw),ci*0.75);
          // first stars
          vec3 cell=floor(d*420.0);
          float st=step(0.9975,hash13(cell));
          vec3 f=fract(d*420.0)-0.5;
          col+=vec3(0.7,0.8,1.0)*st*smoothstep(0.16,0.0,dot(f,f))*smoothstep(0.18,0.55,d.y)*hash13(cell+3.0)*0.9;
        }
        float alt=smoothstep(30.0,7.0,uCamPos.y);
        gl_FragColor=vec4(col,uMix*(ground>0.5?alt:1.0));
      }`,
    transparent: true, depthTest: true, depthWrite: false,
  });

  // volumetric cloud decks we fall through
  COAST.cloudMat = new THREE.ShaderMaterial({
    uniforms: { ...RAY_UNIFORMS(), uSunDir: { value: SUN_DIR }, uNoise: { value: ASSETS.noise3 }, uCloud: { value: PLANET.cloud }, uGain: { value: 1 }, uTime: { value: 0 }, uCamAlt: COAST.camAlt, uSeed: { value: 0 }, uDepth: { value: null } },
    vertexShader: FS_VERT,
    fragmentShader: `precision highp sampler3D;\n` + GLSL_HASH + GLSL_RAY + GLSL_SKY + GLSL_PLANET_SHADE + /* glsl */`
      uniform sampler3D uNoise; uniform samplerCube uCloud; uniform float uGain, uTime, uCamAlt, uSeed; uniform sampler2D uDepth; varying vec2 vUv;
      const float R=${PLANET_KM.toFixed(1)};
      float coverage(vec3 p,vec3 punch){
        vec2 q=p.xz;
        float wx=textureCube(uCloud,normalize(vec3(q.x/R,1.0,q.y/R))).r;
        float local=texture(uNoise,vec3(q*0.047+0.21,0.4)).r;
        float local2=texture(uNoise,vec3(q*0.139+0.63,0.8)).r;
        float c=wx*0.30+local*0.75+local2*0.40-0.20;
        c+=0.30*exp(-dot(q-punch.xy,q-punch.xy)/(punch.z*punch.z));
        // open air over the bay and the city so the view arrives clear
        c-=0.16*(1.0-smoothstep(1.5,7.0,length(q-vec2(-0.3,-2.5))));
        return clamp(c,0.0,1.0);
      }
      float density(vec3 p,float lo,float hi,float amt,vec3 punch,bool fine){
        float alt=length(p+vec3(0.0,R,0.0))-R;
        float h=(alt-lo)/(hi-lo);
        if(h<0.0||h>1.0) return 0.0;
        float cov=coverage(p,punch);
        vec3 w=p+vec3(uTime*0.012,0.0,uTime*0.005);
        float shape=texture(uNoise,w*vec3(0.19,0.36,0.19)).r*0.62+texture(uNoise,w*vec3(0.55,0.8,0.55)+0.4).g*0.38;
        float prof=smoothstep(0.0,0.25,h)*(1.0-smoothstep(0.45,1.0,h));
        float d=shape*prof-(1.0-cov*amt);
        if(d>-0.08&&fine){
          float det=texture(uNoise,w*2.1+0.13).g*0.65+texture(uNoise,w*6.7+0.57).b*0.35;
          d-=(1.0-det)*0.20;
        }
        d*=4.2;
        return clamp(d,0.0,1.0);
      }
      vec2 shell(vec3 o,vec3 d,float r){ float b=dot(o,d), c=dot(o,o)-r*r; float h=b*b-c; if(h<0.0) return vec2(-1.0); h=sqrt(h); return vec2(-b-h,-b+h); }
      void march(vec3 ro,vec3 rd,float lo,float hi,float amt,float sigma,vec3 punch,float tMax,inout vec3 col,inout float T){
        vec3 o=ro+vec3(0.0,R,0.0);
        float alt=length(o)-R;
        vec2 so=shell(o,rd,R+hi), si=shell(o,rd,R+lo);
        float t0, t1;
        if(alt>hi){ if(so.x<0.0) return; t0=so.x; t1=si.x>0.0?si.x:so.y; }
        else if(alt<lo){ vec2 g=shell(o,rd,R); if(g.x>0.0) return; t0=si.y; t1=so.y; }
        else { t0=0.0; t1=si.x>0.0?si.x:so.y; }
        t0=max(t0,0.0); t1=min(min(t1,t0+55.0),tMax);
        if(t1<=t0||t0>140.0) return;
        const int N=56;
        float len=t1-t0;
        float jit=hash12(gl_FragCoord.xy+uSeed);
        float prevT=t0;
        vec3 sunC=vec3(3.9,1.75,0.78);
        float mu=dot(rd,uSunDir);
        float phase=0.55+0.9*pow(max(mu,0.0),6.0)+0.18*max(-mu,0.0);
        for(int i=0;i<N;i++){
          float u=(float(i)+jit)/float(N);
          float t=t0+len*mix(u,u*u,clamp(len/12.0,0.0,0.85));
          float dt=t-prevT; prevT=t;
          if(dt<=0.0) continue;
          vec3 p=ro+rd*t;
          float d=density(p,lo,hi,amt,punch,t<40.0);
          if(d<=0.001) continue;
          float s1=density(p+uSunDir*0.14,lo,hi,amt,punch,false), s2=density(p+uSunDir*0.45,lo,hi,amt,punch,false);
          float up=density(p+vec3(0.0,0.22,0.0),lo,hi,amt,punch,false);
          float lt=exp(-(s1*2.0+s2*2.8));
          vec3 amb=mix(vec3(0.045,0.040,0.105),vec3(0.19,0.16,0.34),clamp((length(p+vec3(0.0,R,0.0))-R-lo)/(hi-lo),0.0,1.0))*(1.0-up*0.55);
          vec3 L=sunC*lt*phase*0.52+amb;
          vec3 hd=normalize(vec3(rd.x,max(rd.y,0.0)*0.5+0.012,rd.z));
          L=mix(L,duskSky(hd)*0.86,1.0-exp(-t*0.016));
          float a=1.0-exp(-d*sigma*dt);
          col+=T*a*L;
          T*=1.0-a;
          if(T<0.015) break;
        }
      }
      void main(){
        vec3 rd=viewRay(vUv);
        vec3 col=vec3(0.0); float T=1.0;
        float alt=uCamPos.y;
        // stop at whatever solid thing is already there
        float z=texture2D(uDepth,vUv).r;
        float tMax=1e9;
        if(z<0.9999999){ vec4 pv=uProjInv*vec4(vUv*2.0-1.0,z*2.0-1.0,1.0); tMax=length(pv.xyz/pv.w); }
        const vec3 PU=vec3(2.9,11.8,5.5), PL=vec3(1.0,5.2,2.6);
        if(alt>6.0){ march(uCamPos,rd,7.7,11.2,0.97,1.45,PU,tMax,col,T); march(uCamPos,rd,2.7,3.7,0.97,4.6,PL,tMax,col,T); }
        else { march(uCamPos,rd,2.7,3.7,0.97,4.6,PL,tMax,col,T); march(uCamPos,rd,7.7,11.2,0.97,1.45,PU,tMax,col,T); }
        gl_FragColor=vec4(col*uGain,mix(1.0,T,uGain));
      }`,
    depthTest: false, depthWrite: false,
  });
  COAST.cloudRT = makeRT(RW >> 1, RH >> 1);
  const comp = extra => fsMaterial(`uniform sampler2D tex; uniform vec2 uTexel; varying vec2 vUv;
    void main(){ vec4 s=texture2D(tex,vUv)*0.36;
      s+=(texture2D(tex,vUv+vec2(uTexel.x,uTexel.y))+texture2D(tex,vUv+vec2(-uTexel.x,uTexel.y))+texture2D(tex,vUv+vec2(uTexel.x,-uTexel.y))+texture2D(tex,vUv-uTexel))*0.16;
      gl_FragColor=s; }`, { tex: { value: COAST.cloudRT.texture }, uTexel: { value: new THREE.Vector2(2 / RW, 2 / RH) } },
    { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, ...extra });
  COAST.cloudComp = comp({});
  // same, drawn at the far plane so it only lands where the depth buffer is still empty
  COAST.cloudCompBehind = comp({ vertexShader: FS_VERT.replace('0.0,1.0', '1.0,1.0'), depthTest: true });
}

function coastPrepare(camera, t, low) {
  COAST.camAlt.value = (camera.position.clone().add(V3(0, PLANET_KM, 0)).length() - PLANET_KM);
  COAST.fogMix.value = low;
  COAST.relief.value = smooth(Math.log(240), Math.log(28), Math.log(Math.max(COAST.camAlt.value, 0.05)));
  COAST.px.value = camera.fov * Math.PI / 180 / OUT_H;
  COAST.waterMat.uniforms.uTime.value = t;
  updateBoats(t);
  updateCoastCars(t);
  const focal = RH / 2 / Math.tan(camera.fov * Math.PI / 360);
  const lightGain = smooth(150, 25, COAST.camAlt.value);
  for (const p of [COAST.lampPts, COAST.carPts, COAST.boatPts]) { p.material.uniforms.uFocal.value = focal; p.material.uniforms.uGain.value = lightGain; p.visible = lightGain > 0.01; }
  COAST.beam.rotation.y = TAU * 6 * t / 30;
  COAST.beamMat.uniforms.uGain.value = low;
  COAST.beam.visible = low > 0.05;
  COAST.trees.visible = COAST.camAlt.value < 30;
}

function drawSkyDome(target, camera, mix) {
  if (mix < 0.002) return;
  const u = COAST.skyMat.uniforms;
  setRayUniforms(u, camera);
  u.uMix.value = mix;
  fsMesh.material = COAST.skyMat;
  renderer.setRenderTarget(target);
  renderer.render(fsScene, FS_CAM);
}

function marchClouds(target, camera, t) {
  const alt = COAST.camAlt.value;
  const gain = smooth(Math.log(260), Math.log(45), Math.log(Math.max(alt, 0.1)));
  if (gain < 0.002) return false;
  const u = COAST.cloudMat.uniforms;
  setRayUniforms(u, camera);
  u.uGain.value = gain;
  u.uTime.value = mod(t - 8, 30) + 8;
  u.uSeed.value = Math.round(t * 600) % 977;
  u.uDepth.value = target.depthTexture;
  fsPass(COAST.cloudMat, COAST.cloudRT);
  return true;
}

// `behind`: only where nothing nearer has been drawn since the depth was cleared (the town,
// seen from under the cloud base).
function compositeClouds(target, behind) {
  fsMesh.material = behind ? COAST.cloudCompBehind : COAST.cloudComp;
  renderer.setRenderTarget(target);
  renderer.render(fsScene, FS_CAM);
}

function drawClouds(target, camera, t) {
  if (marchClouds(target, camera, t)) compositeClouds(target, false);
}

// Under the sky (coast and city segments, and the view from the bedroom).
function drawCoast(target, cam, t, anim, near, far, opts = {}) {
  const w = inWorld(cam, 4);
  const camera = setCam(WORLD_CAMS[4], w.pos, cam.quat, cam.fov, near / w.scale, far / w.scale);
  const alt = camera.position.y;
  const low = opts.low ?? lowSky(alt);
  coastPrepare(camera, anim, low);
  const cityOn = has('city') && (t >= 14.0 || t < 3);   // the room still looks out on it at the seam
  COAST.cityOn.value = cityOn ? 1 : 0;
  // mirror image of the city for the harbour
  let reflect = null;
  if (cityOn && W.city.reflect && alt < 3.5 && !opts.noReflect) reflect = W.city.reflect(cam, anim);
  COAST.waterMat.uniforms.uReflect.value = reflect;
  COAST.waterMat.uniforms.uReflectOn.value = reflect ? 1 : 0;
  if (!opts.noSky) drawSkyDome(target, camera, 1);
  renderer.setRenderTarget(target);
  renderer.render(COAST.scene, camera);
  COAST.cloudPending = false;
  if (!opts.noClouds) {
    // when the town is drawn after us, the decks have to go over it afterwards
    if (opts.deferClouds) COAST.cloudPending = marchClouds(target, camera, t);
    else drawClouds(target, camera, t);
  }
  return camera;
}

// The patch seen from space, sharing depth with the globe.
function drawCoastFromOrbit(target, cam, t, anim, nearA, farA) {
  const w = inWorld(cam, 4);
  const camera = setCam(WORLD_CAMS[4], w.pos, cam.quat, cam.fov, nearA / w.scale, farA / w.scale);
  const alt = camera.position.clone().add(V3(0, PLANET_KM, 0)).length() - PLANET_KM;
  coastPrepare(camera, anim, lowSky(alt));
  COAST.cityOn.value = 0;
  COAST.waterMat.uniforms.uReflectOn.value = 0;
  renderer.setRenderTarget(target);
  renderer.render(COAST.scene, camera);
}

W.coast = {
  build: () => buildCoast(),
  draw: drawCoast,
  finishClouds: target => { if (COAST.cloudPending) compositeClouds(target, COAST.camAlt.value < 2.7); COAST.cloudPending = false; },
  drawFromOrbit: drawCoastFromOrbit,
  // dusk sky taking over from space, then the cloud decks, on top of the globe
  drawLowAtmosphere: (target, cam, t, anim, low) => {
    const w = inWorld(cam, 4);
    const alt = w.pos.clone().add(V3(0, PLANET_KM, 0)).length() - PLANET_KM;
    if (alt > 260) return;
    const camera = setCam(WORLD_CAMS[4], w.pos, cam.quat, cam.fov, 0.1, 2000);
    COAST.camAlt.value = alt;
    drawSkyDome(target, camera, low);
    drawClouds(target, camera, t);
  },
};
