// ---------- windows with ray-traced rooms and crew (interior mapping) ----------
// win: {c: centre, n: outward normal, u: right axis, w, h, seed, depth}
function buildWindowGeometry(wins) {
  const n = wins.length;
  const pos = new Float32Array(n * 4 * 3), nor = new Float32Array(n * 4 * 3), uv = new Float32Array(n * 4 * 2);
  const tan = new Float32Array(n * 4 * 3), win = new Float32Array(n * 4 * 4);
  const idx = new Uint32Array(n * 6);
  wins.forEach((w, i) => {
    const nn = vn(w.n), uu = vn(vsub(w.u, vmul(nn, w.u.dot(nn)))), vv = new V3().crossVectors(nn, uu);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    corners.forEach(([a, b], k) => {
      const p = w.c.clone().addScaledVector(uu, a * w.w / 2).addScaledVector(vv, b * w.h / 2);
      const o = i * 4 + k;
      pos.set([p.x, p.y, p.z], o * 3); nor.set([nn.x, nn.y, nn.z], o * 3);
      uv.set([(a + 1) / 2, (b + 1) / 2], o * 2); tan.set([uu.x, uu.y, uu.z], o * 3);
      win.set([w.w, w.h, w.seed, w.depth ?? 3.2], o * 4);
    });
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aTan', new THREE.BufferAttribute(tan, 3));
  g.setAttribute('aWin', new THREE.BufferAttribute(win, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

const windowMaterial = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms: U,
  vertexShader: /* glsl */`
  in vec3 aTan; in vec4 aWin;
  out vec3 vW; out vec3 vN; out vec3 vT; out vec2 vUv; out vec4 vWin;
  void main(){
    vec4 w = modelMatrix*vec4(position,1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vT = normalize(mat3(modelMatrix)*aTan);
    vUv = uv; vWin = aWin;
    gl_Position = projectionMatrix*viewMatrix*w;
  }`,
  fragmentShader: /* glsl */`
  precision highp float; precision highp int; precision highp sampler2DShadow;
  in vec3 vW; in vec3 vN; in vec3 vT; in vec2 vUv; in vec4 vWin;
  uniform float uTime;
  ${GLSL_COMMON}
  ${GLSL_NOISE}
  ${GLSL_LIGHT}
  ${GLSL_OUT}
  float sdCircle(vec2 p, float r){ return length(p)-r; }
  float sdCapsule(vec2 p, vec2 a, vec2 b, float r){ vec2 pa=p-a, ba=b-a; float h=sat(dot(pa,ba)/dot(ba,ba)); return length(pa-ba*h)-r; }
  float smin(float a, float b, float k){ float h = sat(0.5+0.5*(b-a)/k); return mix(b,a,h)-k*h*(1.0-h); }
  // human silhouette, p in metres, feet at y=0
  float person(vec2 p, float s, float armPose){
    float d = sdCircle(p - vec2(0.0, 1.60), 0.115);
    d = min(d, sdCapsule(p, vec2(0.0,1.42), vec2(0.0,1.55), 0.055));
    d = smin(d, sdCapsule(p, vec2(-0.14,1.30), vec2(0.14,1.30), 0.10), 0.07);
    d = smin(d, sdCapsule(p, vec2(0.0,0.92), vec2(0.0,1.27), 0.145), 0.08);
    d = min(d, sdCapsule(p, vec2(-0.09,0.9), vec2(-0.12,0.05), 0.075));
    d = min(d, sdCapsule(p, vec2(0.09,0.9), vec2(0.13,0.05), 0.075));
    vec2 e = mix(vec2(-0.3,1.0), vec2(-0.36,1.18), armPose);
    d = smin(d, sdCapsule(p, vec2(-0.21,1.31), e, 0.055), 0.04);
    d = min(d, sdCapsule(p, e, mix(vec2(-0.3,0.72), vec2(-0.16,1.42), armPose), 0.045));
    d = smin(d, sdCapsule(p, vec2(0.21,1.31), vec2(0.30,1.02), 0.055), 0.04);
    d = min(d, sdCapsule(p, vec2(0.30,1.02), vec2(0.27,0.74), 0.045));
    return d;
  }
  void main(){
    vec3 N = normalize(vN); vec3 T = normalize(vT); vec3 B = cross(N,T);
    vec3 V = normalize(-vW);
    vec3 d = -V;
    vec3 rd = vec3(dot(d,T), dot(d,B), -dot(d,N));
    if(rd.z < 1e-4) rd.z = 1e-4;
    float w = vWin.x, h = vWin.y, seed = floor(vWin.z + 0.5), D = vWin.w;
    vec2 pw = (vUv-0.5)*vec2(w,h);
    vec3 ro = vec3(pw, 0.0);
    float W = w*1.9 + 0.8, floorY = -1.45, ceilY = max(h*0.5+0.35, 1.05);
    float t = D/rd.z; int face = 0;
    float tx = rd.x > 0.0 ? (W*0.5-ro.x)/rd.x : (-W*0.5-ro.x)/min(rd.x,-1e-5);
    float ty = rd.y > 0.0 ? (ceilY-ro.y)/rd.y : (floorY-ro.y)/min(rd.y,-1e-5);
    if(tx < t){ t = tx; face = 1; }
    if(ty < t){ t = ty; face = rd.y > 0.0 ? 2 : 3; }
    vec3 q = ro + rd*t;
    float kind = h11(seed+1.0);
    bool hero = seed >= 9000.0;
    if(hero) kind = seed < 9001.5 ? 0.1 : seed < 9002.5 ? 0.8 : 0.3;
    vec3 lamp = kind<0.42 ? vec3(1.0,0.66,0.34) : kind<0.62 ? vec3(0.86,0.93,1.0) : kind<0.74 ? vec3(1.0,0.36,0.72) : kind<0.88 ? vec3(0.45,0.86,0.95) : vec3(1.0,0.48,0.16);
    float fw = length(fwidth(pw));
    float aaw = max(fw*1.3, 0.006);
    vec3 col = vec3(0.0);
    if(face==0){
      // back wall: padded panels, stowage shelves, soft screens, plants
      vec2 pl = vec2(q.x*1.15 + seed*0.37, (q.y-floorY)*1.05);
      vec2 cell = floor(pl), f = fract(pl);
      col = mix(vec3(0.56,0.52,0.46), vec3(0.34,0.37,0.40), h21(cell+seed));
      col *= 0.72 + 0.28*smoothstep(0.0, 0.06, min(min(f.x,1.0-f.x), min(f.y,1.0-f.y)));
      float band = smoothstep(0.075+aaw, 0.075, abs(q.y - floorY - 0.98));
      col = mix(col, mod(seed,2.0)<1.0 ? vec3(0.75,0.24,0.03) : vec3(0.02,0.33,0.36), band);
      float kindC = h21(cell+seed+4.0);
      if(kindC < 0.27 && cell.y > 0.5){
        // shelf of soft stowage bags
        vec2 g = f*vec2(3.0, 2.0); vec2 gi = floor(g), gf = fract(g) - 0.5;
        float bag = smoothstep(0.42+aaw, 0.42-aaw, max(abs(gf.x), abs(gf.y)*1.1));
        float hb = h21(gi + cell*7.0 + seed);
        vec3 bc = hb<0.4 ? vec3(0.72,0.7,0.64) : hb<0.6 ? vec3(0.7,0.28,0.05) : hb<0.78 ? vec3(0.05,0.3,0.38) : hb<0.9 ? vec3(0.62,0.5,0.1) : vec3(0.35,0.08,0.18);
        col = mix(vec3(0.06,0.05,0.05), bc*(0.65+0.7*sat(gf.y+0.5)), bag);
      } else if(kindC > 0.80 && cell.y > 0.5 && cell.y < 2.5){
        // screen: orbits and soft colour fields, no characters
        vec2 c = (f-0.5)*vec2(1.0,0.82);
        float inside = smoothstep(0.37+aaw, 0.37-aaw, max(abs(c.x), abs(c.y)*1.3));
        float r = length(c*vec2(1.0,1.5));
        float arcs = smoothstep(0.012+aaw, 0.004, abs(r-0.16)) + smoothstep(0.012+aaw, 0.004, abs(r-0.27));
        vec2 dot_ = vec2(cos(uTime*0.785+kindC*30.0), sin(uTime*0.785+kindC*30.0)*0.66)*0.16;
        vec3 sc = vec3(0.01,0.05,0.11) + vec3(0.05,0.55,0.8)*arcs + vec3(1.0,0.55,0.1)*smoothstep(0.045,0.02,length(c-dot_))*2.0 + vec3(0.1,0.6,0.5)*smoothstep(0.09,0.0,r)*0.8;
        col = mix(col*0.25, sc*2.2/max(lamp, vec3(0.4)), inside);
      }
      if((kind>=0.62 && kind<0.74) || (h11(seed+4.0) < 0.35 && q.x > W*0.14)){
        float leaf = smoothstep(0.02,0.16, noise2(q.xy*8.0+seed) + noise2(q.xy*19.0)*0.5 - (q.y-floorY-0.55)*0.8 - 0.05);
        col = mix(col, vec3(0.06,0.42,0.05)*(0.45+1.1*h21(floor(q.xy*17.0))), leaf*step(abs(q.x - W*0.26), 0.55));
      }
    } else if(face==1){
      col = vec3(0.46,0.43,0.39)*(0.82+0.3*h21(floor(q.zy*vec2(1.4,1.1))+seed));
      col *= 0.7+0.3*smoothstep(0.0,0.05,abs(fract(q.z*1.4)-0.5));
      col = mix(col, vec3(0.75,0.5,0.05), smoothstep(0.03+aaw,0.03,abs(q.y-floorY-1.05)));
    } else if(face==2){
      float strip = smoothstep(0.34,0.26,abs(abs(q.x)-W*0.22))*smoothstep(0.1,0.35,q.z)*smoothstep(D-0.1,D-0.4,q.z)*smoothstep(0.04,0.1,abs(fract(q.z*0.9)-0.5));
      col = vec3(0.5) + strip*3.2;
    } else {
      col = vec3(0.17,0.13,0.10)*(0.9+0.14*step(0.5,fract(q.x*1.3))) ;
      float rug = max(abs(q.x + (h11(seed+21.0) < 0.5 ? -1.0 : 1.0)*0.1)-W*0.2, abs(q.z-D*0.45)-D*0.22);
      col = mix(col, mod(seed,2.0)<1.0 ? vec3(0.02,0.12,0.14) : vec3(0.22,0.05,0.03), smoothstep(0.02,-0.02,rug));
      col = mix(col, vec3(0.5,0.38,0.12), smoothstep(0.03+aaw,0.02,abs(rug+0.07)));
    }
    // lamp falloff from ceiling
    float ld = length(q - vec3(0.0, ceilY, D*0.45));
    col *= lamp*(0.5 + 1.6/(1.0 + ld*ld*0.45));
    col *= 0.6+0.4*smoothstep(0.0,0.45,min(min(W*0.5-abs(q.x), D-q.z)+0.02, q.y-floorY+0.05));
    // work table with a warm lamp
    {
      float zt = D*0.6; float tp = zt/rd.z;
      if(tp < t){
        vec3 qp = ro + rd*tp;
        float tx0 = (h11(seed+21.0) < 0.5 ? -1.0 : 1.0)*W*0.27;
        vec2 pp = vec2(qp.x - tx0, qp.y - floorY);
        float top = max(abs(pp.x)-0.55, abs(pp.y-0.80)-0.035);
        float legs = max(abs(abs(pp.x)-0.44)-0.035, abs(pp.y-0.4)-0.4);
        float mon = max(abs(pp.x+0.1)-0.24, abs(pp.y-1.05)-0.16);
        float d_ = min(top, legs);
        col = mix(col, vec3(0.09,0.06,0.04)*lamp, smoothstep(aaw,-aaw,d_));
        col = mix(col, vec3(0.04,0.3,0.45)*(0.6+0.8*sat(pp.y-0.9)), smoothstep(aaw,-aaw,mon)*0.9);
        float bulb = length(pp - vec2(0.34, 1.02));
        col += vec3(1.0,0.55,0.2)*(smoothstep(0.075,0.04,bulb)*2.4 + exp(-bulb*7.0)*0.35);
      }
    }
    // crew
    for(int i=1;i>=0;i--){
      float hs = h11(seed*3.0+float(i)*17.0+5.0);
      if(!hero && hs > (i==0 ? 0.6 : 0.3)) continue;
      if(hero && i==1 && seed > 9001.5) continue;
      float zp = i==0 ? (hero ? 1.05 : D*0.4) : D*0.74;
      float tp = zp/rd.z; if(tp > t) continue;
      vec3 qp = ro + rd*tp;
      float cx = (h11(seed+float(i)*9.0+2.0)-0.5)*W*0.5;
      if(hero) cx = i==0 ? (seed < 9001.5 ? -0.22 : seed < 9002.5 ? 0.18 : 0.0) : 0.62;
      cx += 0.07*sin(uTime*1.5708*0.5 + hs*20.0);
      float sc = 0.94 + 0.12*h11(seed+float(i)+8.0);
      vec2 pp = vec2(qp.x - cx, qp.y - floorY - 0.02 + (hero && i==0 ? -0.06 : 0.0))/sc;
      float wave = (hero && i==0 && seed < 9001.5) ? 1.0 : step(0.72,h11(seed+float(i)*5.0+12.0));
      float arm = wave*(0.78+0.22*sin(uTime*6.2832*0.75+hs*9.0));
      float pd = person(pp, 1.0, arm);
      float aa = max(fw*0.7, 0.003);
      float m = 1.0 - smoothstep(-aa, aa, pd*sc);
      if(m > 0.0){
        vec2 gr = vec2(person(pp+vec2(0.006,0.0), 1.0, arm) - pd, person(pp+vec2(0.0,0.006), 1.0, arm) - pd);
        gr /= max(length(gr), 1e-5);
        float bulge = sat(-pd/0.085);
        vec3 nn = normalize(vec3(gr*(1.0-bulge), 0.25+bulge));
        float suitK = h11(seed+float(i)*31.0);
        if(hero) suitK = seed < 9001.5 ? 0.1 : seed < 9002.5 ? 0.6 : 0.9;
        vec3 cloth = suitK < 0.3 ? vec3(0.50,0.14,0.012) : suitK < 0.55 ? vec3(0.025,0.05,0.15) : suitK < 0.8 ? vec3(0.012,0.13,0.15) : vec3(0.40,0.40,0.38);
        float aw = max(fw, 0.006);
        // seams, collar, belt, zip, patches, gloves and boots
        float inner = smoothstep(0.018+aw, 0.004, abs(abs(pp.x) - 0.165 - max(1.28-pp.y,0.0)*0.12))*step(0.8,pp.y)*step(pp.y,1.28);
        cloth *= 1.0 - 0.55*inner;
        cloth = mix(cloth, cloth*0.25, smoothstep(0.004+aw, 0.003, abs(pp.x))*step(0.96,pp.y)*step(pp.y,1.4));
        cloth = mix(cloth, vec3(0.045,0.04,0.035), smoothstep(0.03+aw, 0.03, abs(pp.y-0.935)));
        cloth = mix(cloth, vec3(0.75,0.74,0.7), smoothstep(0.045+aw, 0.04, length(pp-vec2(0.215,1.255))));
        cloth = mix(cloth, vec3(0.6,0.45,0.1), smoothstep(0.014+aw, 0.012, abs(pp.y - 1.425))*step(abs(pp.x),0.11));
        if(pp.y < 0.17) cloth = vec3(0.03);
        cloth *= 1.0 - 0.45*smoothstep(0.02+aw, 0.006, abs(pp.x))*step(pp.y,0.86);
        float fold = 0.75 + 0.5*noise2(pp*vec2(15.0,8.0) + seed) + 0.18*noise2(pp*vec2(40.0,30.0));
        vec3 skin = h11(seed+float(i)*13.0+3.0) < 0.4 ? vec3(0.45,0.22,0.13) : h11(seed+float(i)*13.0+3.0) < 0.7 ? vec3(0.20,0.09,0.045) : vec3(0.62,0.36,0.23);
        vec2 hp = pp - vec2(0.0, 1.60);
        if(length(hp) < 0.118){
          vec3 hair = h11(seed+float(i)*23.0+9.0) < 0.5 ? vec3(0.018,0.011,0.007) : vec3(0.13,0.05,0.012);
          float hairline = 0.045 + 0.018*sin(hp.x*55.0+seed) - abs(hp.x)*0.75;
          cloth = hp.y > hairline ? hair : skin; fold = 1.0;
          if(hp.y <= hairline) cloth *= 1.0 - 0.6*smoothstep(0.016+aw*0.5, 0.008, length(vec2(abs(hp.x)-0.036, hp.y+0.004)*vec2(1.0,1.8)));
        }
        if(length(pp - vec2(0.27,0.73)) < 0.055) { cloth = skin; fold = 1.0; }
        float key = sat(dot(nn, normalize(vec3(0.45,0.75,0.35))));
        float edge_ = pow(1.0 - bulge, 2.0)*sat(gr.x*0.8*sign(h11(seed+3.0)-0.5) + gr.y*0.6 + 0.2);
        vec3 pc = cloth*fold*lamp*(0.07 + 1.05*key*key + 0.25*sat(nn.z)) + lamp*edge_*0.20;
        col = mix(col, pc, m);
        t = min(t, tp);
      }
    }
    // console desk just inside the glass
    if(rd.y < -1e-4){
      float deskY = floorY + 0.66;
      float td = (deskY - ro.y)/rd.y;
      if(td > 0.0 && td < t){
        vec3 qd = ro + rd*td;
        float x0 = (h11(seed+31.0)-0.5)*0.3;
        if(qd.z > 0.1 && qd.z < 0.62 && abs(qd.x - x0) < W*0.36){
          vec2 g = vec2((qd.x - x0)*3.1 + seed, (qd.z-0.1)*3.8);
          vec2 gi = floor(g), gf = fract(g) - 0.5;
          float hh = h21(gi + seed);
          float aw = max(fw*3.5, 0.02);
          vec3 dc = vec3(0.065,0.06,0.058)*lamp*(1.2 - qd.z*0.5);
          float scr = smoothstep(0.38+aw, 0.38-aw, max(abs(gf.x), abs(gf.y)*1.15));
          if(hh < 0.55){
            vec3 hue = hh<0.18 ? vec3(0.02,0.75,0.9) : hh<0.34 ? vec3(1.0,0.45,0.05) : hh<0.45 ? vec3(0.75,0.1,0.8) : vec3(0.1,0.85,0.35);
            float pat = 0.22 + 0.5*smoothstep(0.35,0.0,length(gf)) + 0.8*smoothstep(0.03+aw,0.01,abs(length(gf-vec2(0.1,0.0))-0.2)) + 0.6*smoothstep(0.035+aw,0.0,abs(gf.y + 0.12*sin(gf.x*11.0+uTime*3.14159+hh*30.0)));
            dc = mix(dc, hue*pat*0.85, scr);
          } else {
            vec2 k = fract(g*4.0)-0.5;
            dc += vec3(0.5,0.36,0.2)*smoothstep(0.2,0.1,length(k))*step(0.65,h21(floor(g*4.0)))*scr;
          }
          dc += lamp*0.25*smoothstep(0.03,0.0,abs(qd.z-0.62));
          col = dc; t = td;
        }
      }
    }
    // when tiny, fall back to the room's average radiance
    col = mix(col, lamp*0.62, smoothstep(0.25*h, 0.75*h, fw));
    // a soft mullion
    if(w > 1.8) col *= mix(1.0, smoothstep(0.018, 0.03, abs(pw.x + w*0.16)), 0.92*step(fw, 0.06));
    // frame gasket and glass
    vec2 e = (0.5 - abs(vUv-0.5))*vec2(w,h);
    float edge = min(e.x,e.y);
    col *= smoothstep(0.0, 0.09, edge);
    float fres = 0.05 + 0.95*pow(1.0 - sat(dot(N,V)), 5.0);
    vec3 R = reflect(-V,N);
    vec3 refl = textureLod(uEnv, R, 0.5).rgb*fres;
    vec3 sunSpec = ggx(N,V,uSunDir,0.08,vec3(0.05))*uSunCol*sunVisibility(vW,N);
    gDirect = vec4(col*1.9 + sunSpec, 1.0);
    gAmbient = vec4(refl*uEnvScale, 1.0);
    gNormal = vec4(N,1.0);
  }`,
});
