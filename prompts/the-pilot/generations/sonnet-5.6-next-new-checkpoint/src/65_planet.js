// ---------------------------------------------------------------------------
// the planet: R = 6371 km, spectral Rayleigh + Mie + ozone atmosphere to
// 100 km, clouds at 2-12 km, auroras at 100-600 km. Planet space: radius 1.
// ---------------------------------------------------------------------------
const PL_NORTH = V3(0.34, 0.80, -0.50).normalize(); // geomagnetic north (centre of the auroral oval)
const PL_GEO_NORTH = V3(-0.354, 0.766, -0.54).normalize(); // geographic north: the giant stands near 50 N

const GLSL_PNOISE = `
float h31(vec3 p){ p = fract(p*0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
float pn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0 - 2.0*f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
// the bound is a uniform so the D3D compiler cannot unroll 25 copies of this loop (16 s of start-up when it did)
uniform int uOctCap;
float pfbm(vec3 p, int oct){ float a = 0.5, s = 0.0; int n = min(oct, uOctCap); for (int i = 0; i < n; i++){ s += a*pn(p); p = p*2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
`;

function makePlanetTextures(renderer) {
  const size = 2048;
  const mk = (mode) => {
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    rt.texture.anisotropy = 8;
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { uFace: { value: 0 }, uMode: { value: mode }, uNorth: { value: PL_GEO_NORTH }, uOctCap: { value: 12 } },
      vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        precision highp float; uniform int uFace, uMode; uniform vec3 uNorth; layout(location=0) out vec4 o;
        ${GLSL_PNOISE}
        vec3 faceDir(int f, vec2 c){
          if (f == 0) return vec3(1.0, -c.y, -c.x); if (f == 1) return vec3(-1.0, -c.y, c.x);
          if (f == 2) return vec3(c.x, 1.0, c.y); if (f == 3) return vec3(c.x, -1.0, -c.y);
          if (f == 4) return vec3(c.x, -c.y, 1.0); return vec3(-c.x, -c.y, -1.0); }
        float blob(vec3 d, vec2 c, vec2 r, float rot){
          vec2 p = d.xz - c; float cs = cos(rot), sn = sin(rot); p = vec2(cs*p.x - sn*p.y, sn*p.x + cs*p.y);
          return exp(-dot(p/r, p/r))*step(0.0, d.y); }
        float height(vec3 d){
          vec3 w = vec3(pfbm(d*5.0 + 3.1, 6), pfbm(d*5.0 + 11.7, 6), pfbm(d*5.0 + 23.3, 6)) - 0.5;
          vec3 q = d + w*0.16;
          float h = pfbm(q*3.1, 10) - 0.545;
          h += blob(q, vec2(-0.20, -0.30), vec2(0.20, 0.30), 0.55)*0.30;
          h += blob(q, vec2(-0.55, -0.12), vec2(0.20, 0.16), -0.3)*0.20;
          h += blob(q, vec2(0.44, -0.20), vec2(0.20, 0.26), -0.5)*0.27;
          h += blob(q, vec2(0.36, 0.40), vec2(0.24, 0.17), 0.7)*0.26;
          h += blob(q, vec2(-0.48, 0.46), vec2(0.16, 0.22), 0.2)*0.2;
          h += blob(q, vec2(0.27, -0.05), vec2(0.20, 0.15), 0.25)*0.52; // the land the shadow crosses
          h += blob(q, vec2(0.135, -0.055), vec2(0.075, 0.065), -0.4)*0.40;
          h += blob(q, vec2(-0.155, -0.17), vec2(0.075, 0.16), 0.35)*0.44; // the western land the camera looks across
          h += blob(q, vec2(0.20, -0.17), vec2(0.15, 0.09), -0.25)*0.30;
          h -= blob(q, vec2(0.02, 0.22), vec2(0.20, 0.24), 0.0)*0.17;
          h -= blob(q, vec2(0.06, -0.02), vec2(0.12, 0.10), 0.0)*0.05;
          h += (pfbm(q*23.0, 8) - 0.5)*0.09;
          return h;
        }
        float cyclone(vec3 d, vec2 c, float rad, float turn, float seed){
          if (d.y < 0.3) return 0.0;
          vec2 p = (d.xz - c)/rad; float r = length(p); if (r > 2.2) return 0.0;
          float a = atan(p.y, p.x);
          vec3 q = d*38.0 + seed;
          float warp = (pfbm(q, 6) - 0.5)*1.9;
          float arms = 0.5 + 0.5*sin(a*2.0 + turn*log(r + 0.06)*4.4 + warp*2.2);
          float bands = 0.5 + 0.5*sin(a*5.0 + turn*log(r + 0.06)*9.0 + warp*4.0);
          float s = smoothstep(0.18, 0.85, arms*0.78 + bands*0.22 + warp*0.25)*exp(-r*r*0.85) + exp(-pow((r - 0.17)*7.5, 2.0))*0.9 + exp(-r*r*7.0)*0.55;
          s *= smoothstep(0.035, 0.10, r);
          return s*(0.72 + 0.55*pfbm(q*3.0, 6));
        }
        void main(){
          vec2 c = gl_FragCoord.xy/${size}.0*2.0 - 1.0;
          vec3 d = normalize(faceDir(uFace, c));
          float lat = asin(clamp(dot(d, uNorth), -1.0, 1.0));
          float h = height(d);
          if (uMode == 0) {
            float al = abs(lat);
            float moist = pfbm(d*6.3 + 40.0, 7);
            float dry = exp(-pow((al - 0.40)*5.2, 2.0)) + smoothstep(0.54, 0.40, moist)*0.55;
            dry += exp(-dot(d.xz - vec2(0.40, 0.34), d.xz - vec2(0.40, 0.34))*16.0)*step(0.0, d.y)*0.9;
            dry += exp(-dot(d.xz - vec2(-0.34, -0.38), d.xz - vec2(-0.34, -0.38))*40.0)*step(0.0, d.y)*0.7;
            // western desert with a green seaboard
            dry += exp(-dot(d.xz - vec2(-0.165, -0.19), d.xz - vec2(-0.165, -0.19))*95.0)*step(0.0, d.y)*(0.55 + 1.0*smoothstep(0.42, 0.6, pfbm(d*17.0 + 55.0, 6)));
            // ochre uplands on the continent that carries the shadow
            dry += exp(-dot(d.xz - vec2(0.30, -0.07), d.xz - vec2(0.30, -0.07))*55.0)*step(0.0, d.y)*(0.35 + 1.1*smoothstep(0.45, 0.62, pfbm(d*15.0 + 90.0, 6)));
            vec3 col; float water = 0.0;
            if (h < 0.0) {
              water = 1.0;
              float depth = -h;
              vec3 deep = vec3(0.004, 0.022, 0.078), mid = vec3(0.004, 0.065, 0.16), shelf = vec3(0.002, 0.24, 0.27), reef = vec3(0.06, 0.46, 0.40);
              col = mix(mid, deep, smoothstep(0.03, 0.11, depth));
              col = mix(shelf, col, smoothstep(0.004, 0.040, depth + (pfbm(d*90.0, 5) - 0.5)*0.02));
              col = mix(reef, col, smoothstep(0.0, 0.010, depth + (pfbm(d*260.0, 4) - 0.5)*0.012));
              col *= 0.85 + 0.3*pfbm(d*14.0, 5);
            } else {
              vec3 forest = vec3(0.012, 0.072, 0.018), grass = vec3(0.060, 0.155, 0.022), sav = vec3(0.22, 0.17, 0.035), ochre = vec3(0.52, 0.255, 0.055), red = vec3(0.36, 0.095, 0.025), rock = vec3(0.13, 0.085, 0.06);
              col = mix(forest, grass, smoothstep(0.40, 0.62, pfbm(d*31.0, 6)));
              col = mix(col, sav, smoothstep(0.30, 0.55, dry));
              vec3 des = mix(ochre, red, smoothstep(0.45, 0.62, pfbm(d*19.0 + 5.0, 7)));
              des = mix(des, vec3(0.66, 0.46, 0.2), smoothstep(0.52, 0.68, pfbm(d*47.0 + 9.0, 5)));
              col = mix(col, des, smoothstep(0.55, 0.85, dry));
              float ridge = 1.0 - abs(pfbm(d*17.0 + 2.0, 8)*2.0 - 1.0);
              float mount = smoothstep(0.80, 0.97, ridge)*smoothstep(0.02, 0.09, h);
              col = mix(col, rock, mount*0.8);
              col = mix(col, vec3(0.72, 0.76, 0.82), smoothstep(0.92, 1.02, ridge + h*0.8 + (al - 0.9)*0.6)*smoothstep(0.24, 0.38, h));
              col = mix(col, vec3(0.5, 0.36, 0.18), smoothstep(0.008, 0.0, h)*0.7);
              col *= 0.78 + 0.44*pfbm(d*120.0, 5);
              // river valleys
              float riv = 1.0 - smoothstep(0.0, 0.018, abs(pfbm(d*26.0 + 7.0, 6) - 0.5));
              col = mix(col, vec3(0.01, 0.08, 0.09), riv*smoothstep(0.012, 0.03, h)*(1.0 - smoothstep(0.55, 0.8, dry))*0.8);
            }
            col = mix(col, vec3(0.78, 0.82, 0.88), smoothstep(1.14, 1.28, al + (pfbm(d*40.0, 5) - 0.5)*0.25));
            o = vec4(pow(col, vec3(1.0/2.2)), water);
          } else {
            // clouds
            vec3 w = vec3(pfbm(d*7.0 + 1.0, 6), pfbm(d*7.0 + 8.0, 6), pfbm(d*7.0 + 19.0, 6)) - 0.5;
            vec3 q = d + w*0.22;
            vec3 stretched = q + uNorth*dot(q, uNorth)*1.6;
            float cov = pfbm(stretched*7.5, 9);
            float zone = 0.5 + 0.5*sin(lat*9.0 + w.x*6.0);
            float cl = smoothstep(0.50, 0.74, cov + zone*0.07 - 0.035);
            cl *= 0.5 + 0.8*pfbm(q*52.0, 6);
            float cumul = smoothstep(0.62, 0.80, pfbm(d*75.0 + w*3.0, 6))*smoothstep(0.42, 0.62, pfbm(d*9.0 + 77.0, 4));
            cl = max(cl, cumul*0.75);
            // the giant parts the weather a little, then storms wrap its ankles
            float clearing = exp(-dot(d.xz - vec2(0.10, 0.12), d.xz - vec2(0.10, 0.12))*22.0)*step(0.0, d.y);
            cl *= 1.0 - clearing*0.5;
            // clear skies over the land that carries the shadow, and over the western desert
            cl *= 1.0 - 0.8*exp(-dot(d.xz - vec2(0.22, -0.09), d.xz - vec2(0.22, -0.09))*34.0)*step(0.0, d.y);
            cl *= 1.0 - 0.85*exp(-dot(d.xz - vec2(-0.16, -0.18), d.xz - vec2(-0.16, -0.18))*40.0)*step(0.0, d.y);
            cl = max(cl, cyclone(d, vec2(-0.030, 0.004), 0.085, 1.0, 3.0));
            cl = max(cl, cyclone(d, vec2(0.040, 0.012), 0.046, -1.15, 17.0)*0.95);
            cl = max(cl, cyclone(d, vec2(0.34, 0.12), 0.095, 1.0, 31.0)*0.9);
            cl = max(cl, cyclone(d, vec2(-0.30, 0.30), 0.075, 1.2, 47.0)*0.85);
            // city lights: clusters near coasts and along roads
            float city = 0.0;
            if (h > 0.0) {
              float coast = smoothstep(0.05, 0.004, h);
              float region = smoothstep(0.50, 0.72, pfbm(d*21.0 + 60.0, 5));
              float dots = smoothstep(0.66, 0.86, pfbm(d*420.0, 4));
              float core = smoothstep(0.72, 0.86, pfbm(d*120.0 + 4.0, 4));
              float road = 1.0 - smoothstep(0.0, 0.012, abs(pfbm(d*58.0 + 13.0, 5) - 0.5));
              city = region*(0.35 + coast)*(dots*0.7 + core*1.2) + road*region*dots*0.9;
            }
            o = vec4(clamp(cl, 0.0, 1.0), clamp(city, 0.0, 1.0), clamp(h*3.0 + 0.5, 0.0, 1.0), 1.0);
          }
        }`,
      depthTest: false, depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    const sc = new THREE.Scene(); sc.add(quad);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const T = 512; // tile so no single submission runs long
    const gl = renderer.getContext();
    renderer.initRenderTarget(rt); // allocate the mip chain before tiling
    rt.scissorTest = true;
    for (let f = 0; f < 6; f++) {
      mat.uniforms.uFace.value = f;
      for (let ty = 0; ty < size / T; ty++) for (let tx = 0; tx < size / T; tx++) {
        rt.scissor.set(tx * T, ty * T, T, T);
        rt.texture.generateMipmaps = f === 5 && tx === size / T - 1 && ty === size / T - 1;
        renderer.setRenderTarget(rt, f);
        renderer.render(sc, cam);
        gl.finish();
      }
    }
    rt.scissorTest = false;
    renderer.setRenderTarget(null);
    mat.dispose();
    return rt.texture;
  };
  return { surface: mk(0), extra: mk(1) };
}

// ---------------------------------------------------------------- atmosphere
const GLSL_ATMO = `
const float PR = 6371000.0;
const float ATM_TOP = 1.0 + 100000.0/6371000.0;
const vec3 BETA_R = vec3(5.802e-6, 13.558e-6, 33.1e-6)*6371000.0;
const float BETA_MS = 3.996e-6*6371000.0;
const float BETA_ME = 4.440e-6*6371000.0;
const vec3 BETA_O = vec3(0.650e-6, 1.881e-6, 0.085e-6)*6371000.0;
const float HR = 8000.0/6371000.0, HM = 1200.0/6371000.0;
vec2 raySphere(vec3 ro, vec3 rd, float r){
  float b = dot(ro, rd);
  vec3 q = ro - rd*b;
  float h = r*r - dot(q, q);
  if (h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}
vec3 densities(float alt){
  return vec3(exp(-max(alt, 0.0)/HR), exp(-max(alt, 0.0)/HM), max(0.0, 1.0 - abs(alt*PR - 25000.0)/15000.0));
}
`;
function makeTransmittanceLUT(renderer) {
  const rt = new THREE.WebGLRenderTarget(256, 64, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `precision highp float; layout(location=0) out vec4 o; ${GLSL_ATMO}
      void main(){
        vec2 uv = gl_FragCoord.xy/vec2(256.0, 64.0);
        float mu = uv.x*1.5 - 0.5;
        float alt = uv.y*uv.y*(ATM_TOP - 1.0);
        vec3 ro = vec3(0.0, 1.0 + alt, 0.0), rd = vec3(sqrt(max(0.0, 1.0 - mu*mu)), mu, 0.0);
        float t1 = raySphere(ro, rd, ATM_TOP).y;
        vec3 od = vec3(0.0);
        const int N = 96;
        for (int i = 0; i < N; i++){
          float u = (float(i) + 0.5)/float(N);
          float t = t1*u*u, dt = t1*2.0*u/float(N);
          od += densities(length(ro + rd*t) - 1.0)*dt;
        }
        vec3 tau = BETA_R*od.x + BETA_ME*od.y + BETA_O*od.z;
        o = vec4(exp(-tau), 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const sc = new THREE.Scene(); sc.add(quad);
  renderer.setRenderTarget(rt);
  renderer.render(sc, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(null);
  return rt.texture;
}

const GLSL_ATMO_MARCH = `
uniform sampler2D uTrans;
uniform vec3 uPSun;
vec3 sunTrans(vec3 p){
  float r = length(p);
  float mu = dot(p, uPSun)/r;
  // planet shadow with a soft terminator
  float horizon = -sqrt(max(0.0, 1.0 - 1.0/(r*r)));
  float vis = smoothstep(horizon - 0.006, horizon + 0.006, mu);
  vec2 uv = vec2((mu + 0.5)/1.5, sqrt(clamp((r - 1.0)/(ATM_TOP - 1.0), 0.0, 1.0)));
  return texture(uTrans, uv).rgb*vis;
}
// single scattering along ro + t*rd for t in [0, tmax]; returns inscatter, sets transmittance
vec3 atmosphere(vec3 ro, vec3 rd, float tmax, int steps, out vec3 trans){
  trans = vec3(1.0);
  vec2 hit = raySphere(ro, rd, ATM_TOP);
  float t0 = max(hit.x, 0.0), t1 = min(hit.y, tmax);
  if (t1 <= t0) return vec3(0.0);
  float tc = clamp(-dot(ro, rd), t0, t1); // closest approach: put samples there
  float mu = dot(rd, uPSun);
  float phR = 3.0/(16.0*3.14159265)*(1.0 + mu*mu);
  float g = 0.8;
  float phM = 3.0/(8.0*3.14159265)*((1.0 - g*g)*(1.0 + mu*mu))/((2.0 + g*g)*pow(1.0 + g*g - 2.0*g*mu, 1.5));
  vec3 L = vec3(0.0);
  int half_ = steps/2;
  for (int seg = 0; seg < 2; seg++){
    float a = seg == 0 ? tc : tc, b = seg == 0 ? t0 : t1;
    float prevT = tc;
    vec3 segTrans = vec3(1.0), segL = vec3(0.0);
    // march from the far end of this half toward the other so transmittance composes in order
    float s0 = seg == 0 ? t0 : tc, s1 = seg == 0 ? tc : t1;
    float len = s1 - s0;
    if (len <= 0.0) continue;
    for (int i = 0; i < half_; i++){
      float u0 = float(i)/float(half_), u1 = float(i + 1)/float(half_);
      float f0 = seg == 0 ? 1.0 - (1.0 - u0)*(1.0 - u0) : u0*u0;
      float f1 = seg == 0 ? 1.0 - (1.0 - u1)*(1.0 - u1) : u1*u1;
      float ta = s0 + len*f0, tb = s0 + len*f1, dt = tb - ta;
      vec3 p = ro + rd*(0.5*(ta + tb));
      vec3 d = densities(length(p) - 1.0);
      vec3 ext = BETA_R*d.x + BETA_ME*d.y + BETA_O*d.z;
      vec3 st = exp(-ext*dt);
      vec3 sT = sunTrans(p);
      vec3 S = sT*(BETA_R*d.x*phR + BETA_MS*d.y*phM) + (BETA_R*d.x + BETA_MS*d.y)*0.016*smoothstep(-0.15, 0.25, dot(normalize(p), uPSun));
      vec3 integ = (S - S*st)/max(ext, vec3(1e-5));
      segL += segTrans*integ;
      segTrans *= st;
    }
    L += trans*segL;
    trans *= segTrans;
  }
  return L;
}
`;

const PLANET_FRAG = `
precision highp float;
precision highp sampler3D;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform samplerCube uSurf, uExtra;
uniform sampler3D uNoise;
uniform sampler2D uShadow;
uniform mat4 uShadowM;
uniform float uShadowDepth, uShadowOnP;
uniform vec3 uCam, uR, uU, uF;
uniform vec2 uTan, uShift;
uniform vec3 uSunColor;
uniform float uTimeP;
uniform vec3 uNorthP;
${GLSL_ATMO}
${GLSL_ATMO_MARCH}

// shadow of the giant falling on the planet (soft, with true sun-disc penumbra)
float giantShadow(vec3 p){
  if (uShadowOnP < 0.5) return 1.0;
  vec4 c = uShadowM*vec4(p, 1.0);
  vec3 u = vec3(c.xy*0.5 + 0.5, c.z);
  if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return 1.0;
  float zr = u.z;
  float blocker = texture(uShadow, u.xy).r;
  float s = 0.0;
  float pen = clamp((zr - min(blocker, zr))*0.0047*uShadowDepth, 0.0012, 0.012);
  for (int i = 0; i < 12; i++){
    float a = float(i)*2.39996; float r = sqrt((float(i) + 0.5)/12.0)*pen;
    s += step(zr - 0.002, texture(uShadow, u.xy + vec2(cos(a), sin(a))*r).r);
  }
  return s/12.0;
}
float cloudAt(vec3 d){
  float c = texture(uExtra, d).r;
  vec4 n = texture(uNoise, d*95.0);
  vec4 n2 = texture(uNoise, d*340.0);
  c = c*(0.72 + 0.62*n.r) - (1.0 - c)*0.10*n2.g;
  c += (n2.r - 0.5)*0.16*smoothstep(0.05, 0.4, c);
  return clamp(c, 0.0, 1.0);
}
void main(){
  vec2 ndc = vUv*2.0 - 1.0 + uShift;
  vec3 rd = normalize(uF + uR*ndc.x*uTan.x + uU*ndc.y*uTan.y);
  vec3 ro = uCam;
  vec3 col = vec3(0.0);
  vec2 gh = raySphere(ro, rd, 1.0);
  bool ground = gh.x > 0.0 && gh.x < 1e8;
  float tmax = ground ? gh.x : 1e9;
  if (ground) {
    vec3 p = ro + rd*gh.x;
    vec3 N = normalize(p);
    vec4 s = texture(uSurf, N);
    vec4 e = texture(uExtra, N);
    vec3 alb = pow(s.rgb, vec3(2.2));
    float water = s.a;
    vec4 d1 = texture(uNoise, N*260.0), d2 = texture(uNoise, N*820.0);
    alb *= mix(0.78 + 0.44*d1.r + (d2.b - 0.5)*0.2, 0.95 + 0.1*d1.a, water);
    alb = mix(vec3(dot(alb, vec3(0.2126, 0.7152, 0.0722))), alb, mix(1.32, 1.0, water));   // vivid land
    // relief from the height channel
    vec3 t1 = normalize(cross(N, vec3(0.13, 0.99, 0.0))), t2 = cross(N, t1);
    float e1 = texture(uExtra, normalize(N + t1*0.0016)).b, e2 = texture(uExtra, normalize(N + t2*0.0016)).b;
    vec3 Nr = normalize(N - (1.0 - water)*((e1 - e.b)*t1 + (e2 - e.b)*t2)*3.0 + (1.0 - water)*(d1.rgb - 0.5)*0.22);
    float NoL = dot(Nr, uPSun);
    float gs = giantShadow(p);
    // cloud shadows
    vec3 cs = normalize(p + uPSun*(8000.0/PR)/max(dot(N, uPSun), 0.12));
    float cshadow = 1.0 - 0.62*cloudAt(cs);
    vec3 sT = sunTrans(p*1.00002);
    vec3 sun = uSunColor*sT*max(NoL, 0.0)*gs*cshadow;
    vec3 skyAmb = vec3(0.12, 0.24, 0.55)*uSunColor*0.11*smoothstep(-0.12, 0.35, dot(N, uPSun));
    col = alb*(sun/3.14159 + skyAmb*mix(0.28, 1.0, gs));
    if (water > 0.01) {
      vec4 w1 = texture(uNoise, N*900.0 + vec3(0.0, uTimeP*0.002, 0.0)), w2 = texture(uNoise, N*140.0);
      vec3 Nw = normalize(N + (w1.rgb - 0.5)*0.10 + (w2.rgb - 0.5)*0.05);
      vec3 H = normalize(uPSun - rd);
      float nh = max(dot(Nw, H), 0.0);
      float al2 = 0.018 + 0.03*w2.r;
      float D = al2/(3.14159*pow(nh*nh*(al2 - 1.0) + 1.0, 2.0));
      float F = 0.02 + 0.98*pow(1.0 - max(dot(-rd, H), 0.0), 5.0);
      col += uSunColor*sT*D*F*0.25/max(dot(-rd, N), 0.12)*gs*cshadow*water*smoothstep(0.0, 0.1, dot(N, uPSun));
    }
    // city lights on the night side
    float night = smoothstep(0.09, -0.10, dot(N, uPSun));
    float spark = 0.55 + 0.9*texture(uNoise, N*1500.0).b;
    vec3 cityCol = mix(vec3(1.0, 0.52, 0.16), vec3(1.0, 0.86, 0.62), smoothstep(0.45, 0.85, e.g));
    col += cityCol*pow(e.g, 1.25)*night*spark*2.6;
  }
  // cloud deck as a thin shell with relief shading
  vec2 ch = raySphere(ro, rd, 1.0 + 8000.0/PR);
  float tc = ch.x > 0.0 ? ch.x : ch.y;
  if (tc > 0.0 && tc < min(tmax, 1e8)) {
    vec3 p = ro + rd*tc;
    vec3 N = normalize(p);
    float c = cloudAt(N);
    if (c > 0.002) {
      vec3 sd = normalize(uPSun - N*dot(uPSun, N));
      float c1 = cloudAt(normalize(N + sd*0.0022)), c2 = cloudAt(normalize(N + sd*0.0070));
      float self = exp(-max(0.0, c1 - c*0.55)*1.9 - max(0.0, c2 - c*0.6)*1.4);
      float NoL = dot(N, uPSun);
      float gs = giantShadow(p);
      vec3 sT = sunTrans(p);
      float diffuse = clamp(NoL*0.8 + 0.2, 0.0, 1.0)*smoothstep(-0.07, 0.06, NoL);
      vec3 lit = uSunColor*sT*diffuse*gs*(0.30 + 0.70*self)*0.30;
      lit += vec3(0.16, 0.28, 0.55)*uSunColor*0.035*smoothstep(-0.1, 0.3, NoL)*mix(0.3, 1.0, gs);
      // city glow seen through night cloud
      lit += vec3(1.0, 0.5, 0.2)*texture(uExtra, N, 3.0).g*smoothstep(0.05, -0.1, NoL)*0.22;
      float alpha = smoothstep(0.0, 0.85, c);
      col = mix(col, lit, alpha);
    }
  }
  // lightning inside the cyclones around the giant's feet, as seen from orbit
  if (tc > 0.0 && tc < min(tmax, 1e8)) {
    vec3 N = normalize(ro + rd*tc);
    const vec4 FL[7] = vec4[7](vec4(-0.052, 0.020, 28.45, 1.0), vec4(0.046, 0.030, 29.05, 0.8), vec4(-0.018, -0.044, 29.7, 1.0),
      vec4(0.020, 0.004, 30.25, 0.7), vec4(-0.070, -0.016, 30.9, 0.9), vec4(0.058, -0.012, 31.45, 0.8), vec4(-0.040, 0.036, 27.9, 0.8));
    for (int i = 0; i < 7; i++) {
      float dt = uTimeP - FL[i].z;
      if (dt < 0.0 || dt > 0.7) continue;
      float env = exp(-dt/0.13) + 0.5*step(0.17, dt)*exp(-(dt - 0.17)/0.09);
      vec2 q = N.xz - FL[i].xy;
      float g = exp(-dot(q, q)/0.000035)*(0.25 + cloudAt(N));
      col += vec3(0.62, 0.52, 1.0)*g*env*FL[i].w*5.0*step(0.0, N.y);
    }
  }
  vec3 trans;
  vec3 L = atmosphere(ro, rd, tmax, 40, trans);
  // the 100 km of air inside the giant's shadow volume is unlit too
  if (ground) L *= mix(0.34, 1.0, giantShadow(ro + rd*gh.x));
  col = col*trans + L*uSunColor;

  // auroral curtains: green 557.7 nm at 100-200 km, red 630 nm up to 600 km
  vec2 a0 = raySphere(ro, rd, 1.0 + 600000.0/PR);
  float s0 = max(a0.x, 0.0), s1 = min(a0.y, tmax);
  if (s1 > s0) {
    vec3 au = vec3(0.0);
    const int NA = 56;
    float dt = (s1 - s0)/float(NA);
    float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int i = 0; i < NA; i++){
      vec3 p = ro + rd*(s0 + dt*(float(i) + jit));
      float r = length(p);
      float alt = (r - 1.0)*PR/1000.0;
      if (alt < 95.0 || alt > 600.0) continue;
      vec3 n = p/r;
      float colat = acos(clamp(dot(n, uNorthP), -1.0, 1.0));
      float night = smoothstep(0.18, -0.12, dot(n, uPSun));
      if (night < 0.001) continue;
      vec3 q = n*14.0;
      float wob = (texture(uNoise, q*0.23 + uTimeP*0.0015).r - 0.5)*0.17 + (texture(uNoise, q*0.9).a - 0.5)*0.045;
      float band = exp(-pow((colat + wob - 0.40)/0.013, 2.0)) + 0.7*exp(-pow((colat + wob*1.4 - 0.47)/0.009, 2.0)) + 0.4*exp(-pow((colat - wob - 0.335)/0.006, 2.0));
      if (band < 0.002) continue;
      float rays = texture(uNoise, vec3(n.x*38.0, n.z*38.0, uTimeP*0.01)).r;
      float folds = smoothstep(0.32, 0.75, rays);
      float green = smoothstep(95.0, 115.0, alt)*exp(-max(alt - 115.0, 0.0)/70.0);
      float red = smoothstep(150.0, 260.0, alt)*exp(-max(alt - 260.0, 0.0)/130.0);
      float violet = smoothstep(95.0, 102.0, alt)*exp(-max(alt - 102.0, 0.0)/9.0);
      au += (vec3(0.07, 1.0, 0.30)*green + vec3(1.0, 0.05, 0.12)*red*0.45 + vec3(0.45, 0.12, 1.0)*violet*0.8)*band*(0.35 + folds)*night*dt;
    }
    col += au*150.0;
  }
  // the sun disc
  float mu = dot(rd, uPSun);
  if (!ground) col += uSunColor*trans*(smoothstep(0.999985, 0.999995, mu)*60.0 + pow(max(mu, 0.0), 3000.0)*0.25);
  outColor = vec4(col, 65000.0);
}
`;

function makePlanetPass(textures, transLUT) {
  const uniforms = {
    uSurf: { value: textures.surface }, uExtra: { value: textures.extra }, uNoise: G_UNI.uNoise,
    uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowDepth: { value: 1 }, uShadowOnP: { value: 0 },
    uTrans: { value: transLUT }, uPSun: { value: SUN.clone() },
    uCam: { value: V3() }, uR: { value: V3(1, 0, 0) }, uU: { value: V3(0, 1, 0) }, uF: { value: V3(0, 0, -1) },
    uTan: { value: new THREE.Vector2(1, 1) }, uShift: { value: new THREE.Vector2() },
    uSunColor: { value: V3(10.8, 10.2, 9.4) }, uTimeP: G_UNI.uTime, uNorthP: { value: PL_NORTH },
  };
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms,
    vertexShader: `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: PLANET_FRAG, depthTest: false, depthWrite: false,
  });
  return { mat, uniforms };
}
