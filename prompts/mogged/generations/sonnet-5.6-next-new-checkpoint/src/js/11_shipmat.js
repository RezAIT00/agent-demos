// ---------- shared uniforms ----------
const U = {
  uSunDir: { value: v3(-0.36, 0.89, 0.18).normalize() },
  uSunCol: { value: v3(1.0, 0.955, 0.9).multiplyScalar(PI * 1.55) },
  uShadow0: { value: null }, uShadow1: { value: null },
  uShadowMat0: { value: new M4() }, uShadowMat1: { value: new M4() },
  uShadowInfo: { value: new V4(0.01, 0.1, 0, 0) },
  uOcc: { value: new V4(0, 0, 0, 1) }, uFillDir: { value: v3(0.25, -0.75, -0.62).normalize() }, uFillCol: { value: v3(0.26, 0.19, 0.2) },
  uEnv: { value: null }, uSH: { value: Array.from({ length: 9 }, () => v3()) }, uEnvScale: { value: 1.25 },
  uPL: { value: Array.from({ length: 10 }, () => new V4()) }, uPLC: { value: Array.from({ length: 10 }, () => v3()) }, uPLN: { value: 0 },
  uSampleRot: { value: 0 }, uTime: { value: 0 }, uDrive: { value: 0 }, uDriveD: { value: 0 }, uCamPos: { value: v3() },
};

// material ids
const MAT = {
  CERAMIC: 0, ORANGE: 1, TEAL: 2, BLACKTILE: 3, GOLD: 4, SILVER: 5, METAL: 6, YELLOW: 7, DARK: 8, FROST: 9,
  RADIATOR: 10, SUIT: 12, SUITSTRIPE: 13, VISOR: 15, RUBBER: 16, COIL: 17, GLASS: 18, CARGO: 19,
  L_WARM: 20, L_RED: 21, L_GREEN: 22, L_AMBER: 23, L_CYAN: 24, L_WHITE: 25, L_BLUE: 26, L_STROBE: 27, L_BEACON: 28,
  DECKLIT: 29, DREAD: 30, DREADDARK: 31, DRAD: 32, DWINDOW: 33, FURNACE: 34, DORANGE: 35, DTEAL: 36, DGOLD: 37,
};

const SHIP_VERT = /* glsl */`
in vec2 aMat;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec2 vMat; out vec3 vObj; out vec3 vInstCol; out vec3 vObjN;
uniform float uTime;
void main(){
  vec4 p = vec4(position,1.0); vec3 n = normal; vec3 ic = vec3(0.0); float seedAdd = 0.0;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix)*n;
    seedAdd = float(gl_InstanceID)*7.31;
  #endif
  #ifdef USE_INSTANCING_COLOR
    ic = instanceColor;
  #endif
  vec4 w = modelMatrix*p;
  vW = w.xyz; vN = normalize(mat3(modelMatrix)*n);
  vUv = uv; vMat = vec2(aMat.x, aMat.y + seedAdd); vObj = position; vObjN = normal;
  vInstCol = ic;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;

const SHIP_FRAG = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec2 vMat; in vec3 vObj; in vec3 vInstCol; in vec3 vObjN;
uniform float uTime; uniform float uDrive, uDriveD; uniform float uDetail; uniform float uWear; uniform float uFlood;
${GLSL_COMMON}
${GLSL_NOISE}
${GLSL_LIGHT}
${GLSL_OUT}

// seam grid: returns distance (m) to nearest seam and its gradient direction
vec3 seamDist(vec2 uv, vec2 cell, float brick, out vec2 id){
  float row = floor(uv.y/cell.y);
  float x = uv.x + brick*cell.x*mod(row, 2.0);
  id = vec2(floor(x/cell.x), row);
  vec2 f = vec2(x, uv.y) - id*cell;
  vec2 d = min(f, cell - f);
  vec2 s = vec2(f.x < cell.x*0.5 ? 1.0 : -1.0, f.y < cell.y*0.5 ? 1.0 : -1.0);
  return d.x < d.y ? vec3(d.x, s.x, 0.0) : vec3(d.y, 0.0, s.y);
}
float aaLine(float d, float w, float fw){ return 1.0 - smoothstep(w - fw, w + fw, d); }

void main(){
  vec3 p = vW;
  vec3 Ng = normalize(vN);
  vec3 V = normalize(-vW);
  if(!gl_FrontFacing) Ng = -Ng;
  vec3 N = Ng;
  vec2 uv = vUv;
  int mat = int(vMat.x + 0.5);
  float seed = vMat.y;
  float fw = max(length(vec2(dFdx(uv.x), dFdy(uv.x))), length(vec2(dFdx(uv.y), dFdy(uv.y))));
  fw = max(fw, 1e-5);
  float detail = uDetail;

  vec3 albedo = vec3(0.7); float rough = 0.45; float metal = 0.0; vec3 emis = vec3(0.0); vec3 F0d = vec3(0.04);
  vec2 dh = vec2(0.0);
  float sh = h11(floor(seed*13.0)+3.0);

  if(mat == 0 || mat == 1 || mat == 2 || mat == 35 || mat == 36){
    vec2 cell = vec2(1.9 + 1.1*h11(floor(seed)+11.0), 1.2 + 0.6*h11(floor(seed)+23.0))*detail;
    vec2 id; vec3 sd = seamDist(uv + h22(vec2(seed, 1.0))*7.0*detail, cell, 0.5, id);
    float hs = h21(id + floor(seed*3.7)); float hs2 = h21(id*1.7 + 91.0 + floor(seed));
    vec3 base = mat==0 ? vec3(0.74,0.735,0.72) : (mat==1||mat==35) ? vec3(0.80,0.235,0.025) : vec3(0.012,0.31,0.33);
    albedo = base*(0.9 + 0.17*hs);
    rough = 0.42 + 0.16*hs2;
    // replaced / repaired panels
    if(hs2 < 0.05){ albedo = mat==0 ? mix(vec3(0.52,0.53,0.55), vec3(0.86,0.84,0.8), step(0.025,hs2)) : albedo*0.72; rough = 0.3; }
    // sun-aged yellowing and blotches
    vec3 q = vObj/(detail*6.0) + seed;
    float age = sat(fbm3(q, 3)*1.6+0.2);
    if(mat==0) albedo *= mix(vec3(1.0), vec3(0.93,0.86,0.72), age*0.55*uWear);
    albedo *= 1.0 - 0.18*uWear*sat(fbm3(q*3.1+4.0, 3)*2.0);
    // seams
    float gw = 0.012*detail;
    float seam = aaLine(sd.x, gw, fw);
    seam = mix(seam, gw*2.0*(1.0/cell.x+1.0/cell.y), smoothstep(0.03*detail, 0.09*detail, fw));
    albedo *= 1.0 - 0.8*seam;
    rough = mix(rough, 0.8, seam);
    float bw = 0.045*detail;
    float edge = 1.0 - smoothstep(0.0, bw, sd.x);
    float bumpFade = 1.0 - smoothstep(bw*0.4, bw*1.6, fw);
    dh += sd.yz * (edge*(1.0-edge)*4.0*0.55) * bumpFade;
    // paint chipping along edges
    if(mat != 0){
      float chip = smoothstep(0.35, 0.55, noise3(vObj*14.0/detail + seed)*0.5+0.5 + (1.0-smoothstep(0.0,0.12*detail,sd.x))*0.35 - 0.35);
      chip *= 1.0 - smoothstep(0.02, 0.08, fw/detail);
      albedo = mix(albedo, vec3(0.55,0.52,0.48), chip*0.8*uWear); metal = chip*0.7*uWear;
    }
    // fasteners along seams
    float fk = 1.0 - smoothstep(0.006*detail, 0.02*detail, fw);
    if(fk > 0.0){
      vec2 f = (uv + h22(vec2(seed,1.0))*7.0*detail);
      float along = abs(sd.y) > 0.5 ? f.y : f.x;
      float sp = 0.22*detail;
      float a = (fract(along/sp)-0.5)*sp;
      float across = sd.x - 0.055*detail;
      float rr = length(vec2(a, across));
      float bolt = aaLine(rr, 0.013*detail, fw);
      albedo = mix(albedo, vec3(0.34,0.32,0.29), bolt*fk);
      metal = mix(metal, 0.9, bolt*fk); rough = mix(rough, 0.3, bolt*fk);
      vec2 g = vec2(abs(sd.y)>0.5 ? across*sd.y : a, abs(sd.y)>0.5 ? a : across*sd.z);
      dh += -g/(0.013*detail) * bolt * fk * 0.5;
    }
    // slight warping of each panel
    dh += (h22(id+seed*5.0)-0.5)*0.035;
    dh += vec2(noise2(uv*1.3/detail+seed), noise2(uv*1.3/detail+seed+7.0))*0.018;
    // micrometeoroid pits
    float pk = 1.0 - smoothstep(0.008*detail, 0.03*detail, fw);
    if(pk>0.0){
      vec2 cp = uv/(0.31*detail); vec2 ci = floor(cp); vec2 cf = cp - ci;
      float hp = h21(ci + seed*3.0);
      if(hp > 0.72){
        vec2 c = h22(ci + 5.0)*0.6+0.2; float r = (0.015 + 0.05*h21(ci+9.0)*h21(ci+9.0));
        float d = length(cf - c);
        float pit = aaLine(d, r*0.55, fw/(0.31*detail));
        float rim = aaLine(abs(d - r), r*0.28, fw/(0.31*detail));
        albedo = mix(albedo, vec3(0.06), pit*pk*0.85); albedo = mix(albedo, vec3(0.9), rim*pk*0.35);
        dh += normalize(cf-c+1e-4)*(rim*0.4 - pit*0.2)*pk;
      }
    }
    // grime / scorch streaks
    float streak = sat(noise2(vec2(uv.x*2.7, uv.y*0.12)/detail + seed*2.0)*1.7 - 0.55);
    albedo *= 1.0 - 0.32*streak*uWear*sat(fbm3(vObj*0.15/detail+2.0,2)*3.0+0.3);
  }
  else if(mat == 3){
    float t = 0.34*detail; vec2 id; vec3 sd = seamDist(uv, vec2(t), 0.5, id);
    float hs = h21(id+seed);
    albedo = vec3(0.022) * (0.7 + 0.8*hs); if(hs > 0.96) albedo = vec3(0.09,0.085,0.08);
    albedo *= 1.0 + 0.5*noise3(vObj*6.0/detail);
    rough = 0.62 + 0.2*h21(id*3.1);
    float seam = mix(aaLine(sd.x, 0.006*detail, fw), 0.07, smoothstep(0.01*detail,0.05*detail,fw));
    albedo = mix(albedo, vec3(0.13,0.1,0.07), seam);
    float bw = 0.03*detail; float edge = 1.0 - smoothstep(0.0,bw,sd.x);
    dh += sd.yz*edge*(1.0-edge)*2.0*(1.0-smoothstep(bw*0.4,bw*1.5,fw));
    dh += (h22(id)-0.5)*0.07;
    dh += vec2(noise2(uv*25.0/detail), noise2(uv*25.0/detail+3.0))*0.12*(1.0-smoothstep(0.01,0.04,fw/detail));
  }
  else if(mat == 4 || mat == 5 || mat == 37){
    // crinkled multilayer insulation
    metal = 1.0;
    albedo = mat==5 ? vec3(0.91,0.9,0.87) : vec3(1.0,0.69,0.25);
    float s1 = 0.30*detail, s2 = 0.85*detail;
    vec2 warp = vec2(noise2(uv*2.1/detail), noise2(uv*2.1/detail+19.0))*0.12*detail;
    vec3 v1 = vor2((uv+warp)/s1); vec3 v2 = vor2((uv-warp*1.7)/s2 + 3.0);
    vec2 t1 = h22(vec2(v1.z*977.0, seed))-0.5; vec2 t2 = h22(vec2(v2.z*613.0, seed+1.0))-0.5;
    float k1 = 1.0 - smoothstep(s1*0.15, s1*0.7, fw), k2 = 1.0 - smoothstep(s2*0.15, s2*0.7, fw);
    dh += t1*0.30*k1 + t2*0.24*k2;
    dh += vec2(noise2(uv*9.0/detail), noise2(uv*9.0/detail+5.0))*0.065*k1;
    // creases between facets
    float cr = (1.0 - smoothstep(0.0, 0.09, v1.y - v1.x))*k1;
    albedo *= 1.0 - 0.25*cr;
    rough = 0.24 + (1.0-k1)*0.2 + (1.0-k2)*0.12 + 0.06*noise2(uv*3.0/detail);
    vec2 id; vec3 sd = seamDist(uv, vec2(0.9,0.75)*detail, 0.5, id);
    float stitch = aaLine(sd.x, 0.008*detail, fw)*step(0.45, fract((uv.x+uv.y)/(0.045*detail)));
    stitch *= 1.0 - smoothstep(0.012*detail, 0.04*detail, fw);
    albedo = mix(albedo, vec3(0.25,0.2,0.14), stitch*0.8);
    dh += sd.yz*(1.0-smoothstep(0.0,0.07*detail,sd.x))*0.5*(1.0-smoothstep(0.02,0.08,fw/detail));
    if(h21(id+seed+3.0) > 0.9){ albedo = mix(albedo, vec3(0.85,0.83,0.8), 0.5); rough += 0.1; }
  }
  else if(mat == 6){
    albedo = vec3(0.56,0.52,0.47); metal = 1.0;
    float brush = noise2(vec2(uv.x*60.0, uv.y*2.0)/detail);
    rough = 0.32 + 0.12*brush*(1.0-smoothstep(0.004,0.015,fw/detail)) + 0.15*sat(fbm3(vObj/detail*1.3+seed,3));
    albedo *= 0.85 + 0.25*h11(floor(seed)+3.0) + 0.1*noise3(vObj*2.0/detail);
    vec2 id; vec3 sd = seamDist(uv, vec2(1.1,0.7)*detail, 0.0, id);
    float seam = aaLine(sd.x, 0.006*detail, fw)*(1.0-smoothstep(0.01,0.04,fw/detail));
    albedo *= 1.0 - 0.6*seam;
  }
  else if(mat == 7){
    albedo = vec3(0.86,0.55,0.015); rough = 0.38;
    float worn = smoothstep(0.35, 0.65, noise3(vObj*5.0 + seed));
    albedo = mix(albedo, vec3(0.5,0.47,0.42), worn*0.55*uWear); metal = worn*0.5*uWear;
  }
  else if(mat == 8 || mat == 31){
    albedo = vec3(0.055,0.058,0.065)*(0.8+0.5*h11(floor(seed)+5.0)); rough = 0.46; metal = 0.25;
    vec2 w = uv/(0.04*detail);
    float k = 1.0 - smoothstep(0.004*detail, 0.015*detail, fw);
    dh += vec2(sin(w.x*3.14159)*step(0.5,fract(w.y*0.5)), sin(w.y*3.14159)*step(0.5,fract(w.x*0.5+0.5)))*0.15*k;
    albedo *= 1.0 + 0.4*fbm3(vObj*0.9/detail+seed, 3);
  }
  else if(mat == 9){
    // cryogenic tank: white foam with frost blooms
    float f = fbm3(vObj*0.23 + seed, 5);
    float fine = fbm3(vObj*3.1, 3);
    float frost = smoothstep(-0.06, 0.2, f + fine*0.25);
    albedo = mix(vec3(0.62,0.55,0.45), vec3(0.86,0.89,0.93), frost);
    rough = mix(0.5, 0.78, frost);
    vec3 vv = vor3(vObj*9.0).xyz;
    float k = 1.0 - smoothstep(0.02, 0.09, fw);
    albedo += frost*0.12*(vv.z-0.5)*k;
    dh += vec2(noise3(vObj*11.0), noise3(vObj*11.0+5.0))*0.35*frost*k;
    if(frost>0.5 && h31(vObj*23.0) > 0.975) rough = 0.12;
    vec2 id; vec3 sd = seamDist(uv, vec2(3.2,2.6), 0.0, id);
    float seam = mix(aaLine(sd.x, 0.03, fw), 0.04, smoothstep(0.05,0.15,fw));
    albedo = mix(albedo, albedo*vec3(0.7,0.62,0.5), seam*(1.0-frost*0.5));
  }
  else if(mat == 10 || mat == 32){
    // radiator: carbon panels with sodium heat pipes, temperature 1100 K at root to 750 K at tip
    albedo = vec3(0.03); rough = 0.55; metal = 0.1;
    float sc = mat == 32 ? 90.0 : 1.0;
    vec2 id; vec3 sd = seamDist(uv, vec2(7.0,4.6)*sc, 0.0, id);
    float span = sat(vObj.x*0.0 + fract(seed*0.0173)); // set per fin
    float T = 965.0 - 235.0*pow(sat(uv.y/(mat==32? 3200.0 : 46.0)), 0.8) + 34.0*h21(id+seed);
    float pipeD = abs(fract(uv.x/(0.9*sc))-0.5)*0.9*sc;
    float pipe = mix(aaLine(pipeD, 0.11*sc, fw), 0.24, smoothstep(0.15*sc,0.5*sc,fw));
    T += pipe*120.0;
    float cross_ = mix(aaLine(abs(fract(uv.y/(2.3*sc))-0.5)*2.3*sc, 0.04*sc, fw), 0.035, smoothstep(0.1*sc,0.4*sc,fw));
    T -= cross_*90.0;
    float frame = mix(aaLine(sd.x, 0.09*sc, fw), 0.065, smoothstep(0.2*sc,0.7*sc,fw));
    if(h21(id+seed+7.0) < 0.035) T -= 160.0;
    T += 25.0*noise2(uv*0.35/sc + seed);
    float G = T < 800.0 ? mix(0.0, 0.011, sat((T-700.0)/100.0)) : T < 1000.0 ? mix(0.011, 0.05, (T-800.0)/200.0) : mix(0.05, 0.095, sat((T-1000.0)/200.0));
    float I = exp((T - 900.0)/70.0)*0.105;
    emis = vec3(1.0, G*1.1, 0.004)*I*(1.0 - frame*0.92);
    albedo = mix(albedo, vec3(0.2,0.19,0.18), frame); metal = mix(metal, 0.8, frame);
    dh += sd.yz*(1.0-smoothstep(0.0,0.25*sc,sd.x))*0.35*(1.0-smoothstep(0.08*sc,0.3*sc,fw));
    // coolant manifolds along the root and spars; replaced panels are newer foil
    float man = max(mix(aaLine(abs(uv.y-1.2*sc), 0.9*sc, fw), 0.04, smoothstep(0.6*sc,2.0*sc,fw)), mix(aaLine(abs(fract(uv.x/(28.0*sc)+0.5)-0.5)*28.0*sc, 0.45*sc, fw), 0.032, smoothstep(0.6*sc,2.5*sc,fw)));
    albedo = mix(albedo, vec3(0.55,0.5,0.4), man); metal = mix(metal, 0.9, man); rough = mix(rough, 0.34, man); emis *= 1.0 - man*0.9;
    float patched = step(h21(floor(id*0.999)+seed+19.0), 0.045)*(1.0-frame);
    albedo = mix(albedo, vec3(0.5,0.52,0.56), patched); metal = mix(metal, 0.95, patched); rough = mix(rough, 0.28, patched); emis *= 1.0 - patched*0.93;
  }
  else if(mat == 12 || mat == 13){
    albedo = mat == 12 ? vec3(0.78,0.77,0.74) : (h11(floor(seed)) < 0.5 ? vec3(0.8,0.2,0.02) : vec3(0.01,0.3,0.32));
    rough = 0.82; F0d = vec3(0.05);
    float k = 1.0 - smoothstep(0.0012, 0.005, fw);
    vec2 w = uv*820.0;
    albedo *= 1.0 - 0.06*k*(step(0.5,fract(w.x))*0.5 + step(0.5,fract(w.y))*0.5);
    // soft folds
    vec3 q = vObj*vec3(13.0, 21.0, 13.0);
    float e = 0.06;
    float f0 = fbm3(q,3);
    vec3 grad = vec3(fbm3(q+vec3(e,0,0),3)-f0, fbm3(q+vec3(0,e,0),3)-f0, fbm3(q+vec3(0,0,e),3)-f0)/e;
    vec3 gw = grad - vObjN*dot(grad, vObjN);
    N = normalize(Ng - gw*0.16);
    albedo *= 0.94 + 0.12*noise3(vObj*7.0);
    albedo = mix(albedo, albedo*vec3(0.78,0.74,0.7), sat(fbm3(vObj*4.5+9.0,4)*2.0 - 0.1)*0.55);
  }
  else if(mat == 15){
    albedo = vec3(1.0,0.72,0.33); metal = 1.0; rough = 0.035;
    N = normalize(Ng + 0.004*vec3(noise3(vObj*9.0), noise3(vObj*9.0+3.0), noise3(vObj*9.0+7.0)));
  }
  else if(mat == 16){ albedo = vec3(0.028); rough = 0.6; albedo *= 0.8+0.4*noise3(vObj*40.0); }
  else if(mat == 17){
    // magnetic nozzle coil: copper-clad superconductor winding glowing from plasma heating
    albedo = vec3(0.45,0.3,0.22); metal = 1.0; rough = 0.34;
    float wind = abs(fract(uv.x/0.55)-0.5);
    float k = 1.0 - smoothstep(0.12,0.45,fw);
    albedo *= 0.7 + 0.5*mix(0.5, wind*2.0, k);
    dh.x += (fract(uv.x/0.55)-0.5)*1.2*k;
    float band = smoothstep(0.55, 0.95, 0.5+0.5*sin(uv.y*3.2));
    emis = mix(vec3(1.0,0.12,0.55), vec3(0.55,0.35,1.0), band)*uDrive*(0.35+2.4*band*mix(0.6, wind*2.0, k));
  }
  else if(mat == 18){ albedo = vec3(0.015,0.018,0.03); rough = 0.04; F0d = vec3(0.09,0.07,0.1); }
  else if(mat == 19){
    float h = h11(floor(seed)+17.0);
    albedo = h<0.3 ? vec3(0.72,0.2,0.02) : h<0.55 ? vec3(0.02,0.26,0.3) : h<0.8 ? vec3(0.66,0.65,0.62) : vec3(0.75,0.52,0.05);
    albedo *= 0.85+0.3*noise3(vObj*1.3+seed);
    rough = 0.48;
    float c = fract(uv.x/0.42);
    float k = 1.0 - smoothstep(0.03,0.15,fw);
    dh.x += (c<0.5 ? 1.0 : -1.0)*smoothstep(0.12,0.0,abs(c-0.5)-0.0)*0.7*k;
    vec2 id; vec3 sd = seamDist(uv, vec2(3.0,2.4), 0.0, id);
    albedo *= 1.0 - 0.6*mix(aaLine(sd.x,0.04,fw), 0.04, smoothstep(0.1,0.3,fw));
  }
  else if(mat >= 20 && mat <= 28){
    vec3 col = mat==20 ? vec3(1.0,0.62,0.28) : mat==21||mat==27 ? vec3(1.0,0.03,0.015) : mat==22 ? vec3(0.05,1.0,0.3) :
      mat==23||mat==28 ? vec3(1.0,0.42,0.01) : mat==24 ? vec3(0.12,0.75,1.0) : mat==25 ? vec3(1.0,0.93,0.84) : vec3(0.08,0.2,1.0);
    float I = mat==25 ? 5.0 : 3.2;
    if(mat==27 || mat==28){ float ph = fract(uTime/1.6 + h11(floor(seed)+2.0)); I = 0.25 + 6.0*smoothstep(0.0,0.06,ph)*(1.0-smoothstep(0.1,0.24,ph)); }
    albedo = vec3(0.05); rough = 0.2; emis = col*I*(0.8+0.4*h11(floor(seed*7.0)));
  }
  else if(mat == 29){
    // lit hangar deck: panels with guide lights
    albedo = vec3(0.32,0.31,0.3); rough = 0.55;
    vec2 id; vec3 sd = seamDist(uv, vec2(9.0,6.0), 0.5, id);
    albedo *= 0.7 + 0.5*h21(id+seed);
    albedo *= 1.0 - 0.6*mix(aaLine(sd.x, 0.1, fw), 0.05, smoothstep(0.2,1.0,fw));
    float warm = h11(floor(seed)+31.0);
    vec3 lc = warm<0.4 ? vec3(1.0,0.62,0.25) : warm<0.7 ? vec3(0.2,0.75,1.0) : vec3(1.0,0.85,0.65);
    vec2 g = abs(fract(uv/vec2(26.0,18.0))-0.5)*vec2(26.0,18.0);
    float strip = aaLine(g.y, 0.8, fw)*step(g.x, 8.0);
    strip = mix(strip, 0.03, smoothstep(1.5,6.0,fw));
    emis = lc*(strip*3.0 + 0.09) * (0.6+0.8*h21(floor(uv/vec2(26.0,18.0))+seed));
  }
  else if(mat == 30){
    // dreadnought hull: 60 m plating, windows by the thousand, livery stripes
    vec2 id; vec3 sd = seamDist(uv + h22(vec2(seed,2.0))*300.0, vec2(92.0,58.0), 0.5, id);
    float hs = h21(id+floor(seed)); float hs2 = h21(id*3.0+17.0);
    albedo = vec3(0.6,0.6,0.585)*(0.72+0.45*hs)*(0.82+0.36*h11(floor(seed*0.137)+41.0));
    if(hs2<0.09) albedo = vec3(0.34,0.35,0.37); else if(hs2<0.13) albedo = vec3(0.75,0.22,0.03); else if(hs2<0.17) albedo = vec3(0.02,0.27,0.3); else if(hs2<0.19) albedo = vec3(0.045);
    else if(hs2<0.21){ albedo = vec3(1.0,0.7,0.28); metal = 1.0; rough = 0.3; }
    if(metal < 0.5) rough = 0.5;
    vec2 id2; vec3 sd2 = seamDist(uv, vec2(18.4,14.5), 0.5, id2);
    albedo *= 1.0 - 0.18*(h21(id2+9.0)-0.5)*(1.0-smoothstep(4.0,14.0,fw));
    float seam = mix(aaLine(sd.x, 0.8, fw), 0.045, smoothstep(2.0,8.0,fw));
    float seam2 = mix(aaLine(sd2.x, 0.22, fw), 0.05, smoothstep(0.6,2.5,fw));
    albedo *= (1.0 - 0.65*seam)*(1.0-0.35*seam2);
    dh += sd.yz*(1.0-smoothstep(0.0,3.0,sd.x))*0.35*(1.0-smoothstep(1.0,4.0,fw));
    dh += (h22(id+3.0)-0.5)*0.08*(1.0-smoothstep(10.0,40.0,fw));
    albedo *= 1.0 - 0.3*sat(fbm3(vObj/420.0+seed,4)*2.0)*uWear;
    albedo *= 1.0 - 0.25*sat(noise2(vec2(uv.x/14.0, uv.y/260.0))*2.0-0.8)*(1.0-smoothstep(5.0,20.0,fw));
    // windows: rows of lights, denser in districts
    float district = smoothstep(0.02, 0.28, noise3(vObj/900.0 + 3.0));
    vec2 wc = vec2(7.0, 11.0); vec2 wi = floor(uv/wc); vec2 wf = uv/wc - wi;
    float on = step(0.7 - 0.35*district, h21(wi*1.0+seed*5.0)) * step(0.55, h21(floor(uv/vec2(63.0,22.0))+11.0));
    float win = on * step(0.18,wf.x)*step(wf.x,0.72)*step(0.35,wf.y)*step(wf.y,0.6);
    float avg = 0.12*0.32*(0.3+0.7*district);
    win = mix(win, avg, smoothstep(1.5,6.0,fw));
    float night = 1.0 - smoothstep(-0.05, 0.25, dot(Ng, uSunDir)*occluderShadow(p));
    float hw = h21(floor(uv/vec2(63.0,22.0))+4.0);
    vec3 wcol = hw<0.6 ? vec3(1.0,0.6,0.24) : hw<0.82 ? vec3(0.35,0.8,1.0) : vec3(1.0,0.86,0.66);
    emis = wcol*win*(0.5 + 2.6*night);
  }
  else if(mat == 33){
    // window strips on distant hulls
    albedo = vec3(0.03); rough = 0.1;
    float on = step(0.3, h21(floor(uv/vec2(3.0,2.0))+seed));
    float hw = h21(floor(uv/vec2(24.0,2.0))+4.0);
    emis = (hw<0.65 ? vec3(1.0,0.62,0.28) : vec3(0.4,0.82,1.0))*mix(on*step(0.2,fract(uv.x/3.0)), 0.55, smoothstep(0.8,3.0,fw))*1.8;
  }
  else if(mat == 34){
    // interior glow of an engine bell (argon discharge)
    albedo = vec3(0.08); rough = 0.5; metal = 0.8;
    float rad = uv.y;
    float rib = abs(fract(uv.x/55.0)-0.5);
    emis = mix(vec3(0.42,0.07,1.0), vec3(0.8,0.6,1.0), exp(-rad/260.0))*uDriveD*(exp(-rad/700.0)*4.0 + 0.25)*(0.75 + 0.5*mix(0.25, rib, 1.0-smoothstep(8.0,30.0,fw)));
  }
  // distance-based specular antialiasing
  N = bumpUV(p, N, uv, dh);
  vec3 dnx = dFdx(N), dny = dFdy(N);
  float var = min(0.25, 0.35*(dot(dnx,dnx)+dot(dny,dny)));
  rough = clamp(sqrt(rough*rough + var), 0.03, 1.0);

  vec3 direct, ambient;
  shadeSurface(p, N, Ng, V, albedo, rough, metal, F0d, direct, ambient);
  if(mat == 12 || mat == 13){ ambient += albedo*pow(1.0-sat(dot(N,V)),3.0)*irradianceSH(N)*0.5; }
  if(uFlood > 0.0){
    // yard floodlights clamped to the scaffold cage (hull-local coordinates, lamps at x = +-118 m)
    vec3 no = normalize(vObjN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 fl = vec3(0.0);
    for(int i = 0; i < 12; i++){
      float sx = i < 6 ? -1.0 : 1.0; int k = i - (i < 6 ? 0 : 6);
      vec3 lp = vec3(sx*118.0, (k < 3 ? -92.0 : 74.0), float(k - (k < 3 ? 1 : 4))*150.0);
      vec3 L = lp - vObj; float d2 = dot(L,L);
      vec3 col = sx < 0.0 ? vec3(1.0,0.56,0.19) : vec3(0.36,0.70,1.0);
      fl += col * max(dot(no, L)*inversesqrt(d2), 0.0) / (1.0 + d2/6400.0);
    }
    direct += (albedo*(1.0 - 0.5*metal) + 0.12*metal) * fl * uFlood;
  }
  gDirect = vec4(direct + emis, 1.0);
  gAmbient = vec4(ambient, 1.0);
  gNormal = vec4(Ng, 1.0);
}
`;

function makeShipMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.assign({
      uDetail: { value: opts.detail ?? 1 }, uWear: { value: opts.wear ?? 1 }, uFlood: { value: opts.flood ?? 0 },
    }, U),
    vertexShader: SHIP_VERT, fragmentShader: SHIP_FRAG,
    side: opts.side ?? THREE.FrontSide,
  });
}

const DEPTH_VERT = /* glsl */`
void main(){
  vec4 p = vec4(position,1.0);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  gl_Position = projectionMatrix*viewMatrix*modelMatrix*p;
}`;
const depthMaterial = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: DEPTH_VERT,
  fragmentShader: 'precision highp float; out vec4 o; void main(){ o = vec4(1.0); }',
  side: THREE.DoubleSide, colorWrite: false,
});
