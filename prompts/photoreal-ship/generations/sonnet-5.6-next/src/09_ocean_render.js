// ---------------------------------------------------------------------------
// Ocean surface: camera-centred polar grid + the water shader.
// ---------------------------------------------------------------------------
const GLSL_OCEANSAMPLE = `
uniform highp sampler2DArray uDispArr;
uniform vec3 uCascL; uniform vec2 uCascOff[3];
vec3 oceanDisp(vec2 p){
  return textureLod(uDispArr, vec3(p/uCascL.x + uCascOff[0], 0.0), 0.0).xyz + textureLod(uDispArr, vec3(p/uCascL.y + uCascOff[1], 1.0), 0.0).xyz
       + textureLod(uDispArr, vec3(p/uCascL.z + uCascOff[2], 2.0), 0.0).xyz;
}
// Height of the surface above a horizontal position (inverts choppy displacement).
float oceanHeightAt(vec2 p){
  vec2 q = p;
  for(int i=0;i<3;i++){ vec3 d = oceanDisp(q) + focusWave(q); q = p - d.xz; }
  return oceanDisp(q).y + focusWave(q).y;
}
`;

// ship-made water: bow wave, Kelvin wake, turbulent trail, hull wash.
const GLSL_SHIPWATER = `
uniform vec4 uShipState;      // speed, yaw, wake strength, bow wave height
uniform vec4 uHullEnds;       // stem x at waterline, stern x at waterline, half beam, motion splash
uniform sampler2D uHullLUT; uniform vec4 uHullLUTXf;
vec2 toShip2(vec2 p){ float c=cos(uShipState.y), s=sin(uShipState.y); return vec2(c*p.x+s*p.y, -s*p.x+c*p.y); }
float hullHalfAt(float sx, float y){
  vec2 uv = (vec2(sx,y)-uHullLUTXf.xy)/uHullLUTXf.zw;
  if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) return -10.0;
  return textureLod(uHullLUT, uv, 0.0).r;
}
float kelvinSource(vec2 s, float x0, float U, float amp){
  float X = x0 - s.x, Z = abs(s.y);
  if(X < 0.5) return 0.0;
  float r = Z/X;
  float fade = 1.0 - smoothstep(0.27, 0.352, r);
  if(fade <= 0.0) return 0.0;
  float k0 = 9.81/max(U*U, 1.0);
  float rr = max(min(r, 0.352), 0.004);
  float disc = sqrt(max(0.0, 1.0 - 8.0*rr*rr));
  float T1 = (1.0 - disc)/(4.0*rr), T2 = (1.0 + disc)/(4.0*rr);
  float R = sqrt(X*X+Z*Z);
  float decay = amp/sqrt(1.0 + R/9.0)*smoothstep(0.5, 9.0, X)*exp(-R/420.0);
  float h = cos(k0*sqrt(1.0+T1*T1)*(X - Z*T1) + 0.785)*0.75;
  float dw = smoothstep(7.0, 2.6, T2)*smoothstep(0.55, 1.5, 6.2832/(k0*sqrt(1.0+T2*T2)));
  h += dw*cos(k0*sqrt(1.0+T2*T2)*(X - Z*T2) - 0.785)*0.55;
  return h*decay*fade*(1.0 + 0.9*smoothstep(0.24,0.33,r));
}
// returns height; foam in fo, turbulence (for aeration/bioluminescence) in tu
float shipWaterHeight(vec2 p, out float fo, out float tu){
  fo = 0.0; tu = 0.0;
  if(uShipState.x < 0.05 && uHullEnds.w < 0.01) return 0.0;
  vec2 s = toShip2(p);
  if(abs(s.y) > 220.0 || s.x > 45.0 || s.x < -420.0) return 0.0;
  float U = uShipState.x, stem = uHullEnds.x, stern = uHullEnds.y;
  float hb = max(hullHalfAt(clamp(s.x, stern+0.4, stem-0.3), 0.15), 0.12);
  float h = 0.0;
  float d = stem - s.x;
  float az = abs(s.y);
  if(d > -3.0 && d < 70.0){
    float crestZ = hb*(1.0 - smoothstep(0.0, 1.0, (d-34.0)/20.0)*0.35) + max(d,0.0)*0.20 + 0.25;
    float env = smoothstep(-1.2, 1.2, d)*exp(-max(d,0.0)/14.0);
    float lat = (az - crestZ)/(0.55 + 0.055*max(d,0.0));
    h += uShipState.w*env*exp(-lat*lat);
    float dist = az - hb;
    h += uShipState.w*0.75*exp(-max(dist,0.0)/0.55)*smoothstep(-1.0,0.8,d)*exp(-max(d,0.0)/6.0);
    h -= uShipState.w*0.32*exp(-pow((dist-0.6)/1.3,2.0))*smoothstep(5.0,11.0,d)*exp(-max(d-11.0,0.0)/16.0);
    fo += env*exp(-lat*lat*1.7)*smoothstep(0.1,0.55,uShipState.w)*1.15;
    tu += env*exp(-lat*lat);
  }
  if(s.x < stem + 0.8 && s.x > stern - 2.0){
    float dist = az - hb;
    float wash = exp(-max(dist,0.0)/(0.28 + 0.022*max(stem-s.x,0.0)))*smoothstep(-1.3,-0.2,dist);
    float sp = clamp(U/6.0, 0.0, 1.3);
    float along = mix(1.0, 0.55 + 0.45*smoothstep(10.0, 60.0, d), smoothstep(0.0,12.0,d));
    fo += wash*(0.22 + 0.55*sp)*along + wash*uHullEnds.w*0.7;
    tu += wash*sp*0.6;
  }
  float dA = stern + 1.5 - s.x;
  if(dA > 0.0){
    float w = 3.2 + 0.95*sqrt(dA) + 0.032*dA;
    float mz = (textureLod(uNoiseTex, vec2((s.x)*0.0071, 0.31), 0.0).r-0.5)*min(dA*0.06, 6.0);
    float lat = (s.y - mz)/w;
    float age = dA/max(U,1.0);
    float core = exp(-lat*lat*lat*lat);
    float k = clamp(U/5.0, 0.0, 1.2)*smoothstep(0.0, 2.5, dA);
    float trail = core*(exp(-age/7.0)*0.85 + exp(-age/26.0)*0.30);
    float edge = exp(-pow((abs(lat)-1.05)/0.2, 2.0))*exp(-age/15.0)*0.5;
    fo += (trail + edge)*k;
    tu += core*exp(-age/18.0)*k;
    h += core*exp(-age/3.0)*0.12*k*sin(dA*2.1 + s.y*1.7);
  }
  if(U > 1.0){
    float amp = uShipState.z*U*U*0.0065*smoothstep(1.3, 3.6, U);
    h += kelvinSource(s, stem - 1.5, U, amp) - 0.7*kelvinSource(s, stern + 2.0, U, amp);
  }
  fo *= uShipState.z; tu *= uShipState.z;
  return h;
}
`;

const VS_OCEAN = GLSL_PREC + GLSL_COMMON + `
in vec3 position;   // x,z offset ; y = local cell size
uniform mat4 viewMatrix, projectionMatrix;
uniform vec2 uGridCenter;
uniform sampler2D uNoiseTex;
${GLSL_FOCUS}
${GLSL_OCEANSAMPLE}
${GLSL_SHIPWATER}
out vec3 vWorld; out vec2 vP; out float vShipH;
void main(){
  vec2 p = position.xz + uGridCenter; float cell = position.y;
  vec3 D = vec3(0.0);
  float N = float(textureSize(uDispArr,0).x);
  vec3 lod = max(log2(vec3(cell)*N/uCascL) + 0.35, vec3(0.0));
  D += textureLod(uDispArr, vec3(p/uCascL.x + uCascOff[0], 0.0), lod.x).xyz;
  D += textureLod(uDispArr, vec3(p/uCascL.y + uCascOff[1], 1.0), lod.y).xyz*(1.0-smoothstep(6.0,16.0,cell));
  D += textureLod(uDispArr, vec3(p/uCascL.z + uCascOff[2], 2.0), lod.z).xyz*(1.0-smoothstep(0.9,2.4,cell));
  D += focusWave(p);
  float fo, tu; float sh = shipWaterHeight(p, fo, tu)*(1.0-smoothstep(2.0,6.0,cell));
  vec3 w = vec3(p.x + D.x, D.y + sh, p.y + D.z);
  float curv = dot(w.xz, w.xz)/(2.0*6360000.0);
  vP = p; vShipH = sh;
  vWorld = w;
  gl_Position = projectionMatrix*viewMatrix*vec4(w.x, w.y - curv, w.z, 1.0);
}`;

const FS_OCEAN = GLSL_PREC + GLSL_COMMON + GLSL_ATM + GLSL_SKY + `
in vec3 vWorld; in vec2 vP; in float vShipH;
layout(location=0) out vec4 oColor;
uniform vec3 uCamPos;
uniform highp sampler2DArray uMomArr;
uniform sampler2D uFoamHist, uFoamTex, uNoiseTex, uRippleTex;
uniform sampler2D uSceneColor, uSceneDepth, uReflTex;
uniform vec2 uRes; uniform vec2 uNearFar; uniform mat4 uInvViewProj, uViewProj;
uniform vec3 uSunLight, uMoonLight, uKeyDir, uKeyColor, uBoltDir, uBoltLight;
uniform vec2 uOceanOrigin, uWindDir; uniform float uWindSpeed, uTime, uRain, uBiolum, uHs, uPixelAngle;
uniform vec4 uSeaLook;   // foam amount, streak amount, calm-slick amount, reflection strength
uniform vec4 uSurfA;     // headland origin (render space), enabled
// signed distance (m) seaward of the headland's shoreline, in its own frame
float shoreDist(vec2 q){
  float along = q.x/208.0; float spine = max(0.0, 1.0 - pow(abs(along), 2.6));
  float coast = -24.0 + 52.0*pow(spine, 0.45) + 9.0*sin(q.x*0.047) + 6.0*sin(q.x*0.113 + 2.0);
  float dz = q.y - coast;
  float dx = max(abs(q.x) - 205.0, 0.0);
  return length(vec2(dx, max(dz, 0.0))) + min(dz, 0.0)*0.0;
}
uniform mat4 uShipMat;
uniform float uOceanMask; uniform vec4 uSection;
${GLSL_FOCUS}
${GLSL_OCEANSAMPLE}
${GLSL_SHIPWATER}
${GLSL_SHADOW}
${GLSL_CLOUDSHADOW}
${GLSL_LIGHTS}
${GLSL_IBL}

float linDepth(float d){ return uNearFar.x*uNearFar.y/(uNearFar.y - d*(uNearFar.y-uNearFar.x)); }
vec4 mom(float layer, vec2 uv){ return texture(uMomArr, vec3(uv, layer)); }

// rain rings on the surface, closed form in time
vec2 rainRipples(vec2 wp, float t){
  vec2 g = vec2(0.0);
  for(int L=0; L<2; L++){
    float sc = L==0 ? 2.6 : 4.3;
    vec2 q = wp*sc + float(L)*17.7; vec2 c = floor(q);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 cc = c + vec2(x,y); vec3 h = hash33(vec3(mod(cc,997.0), float(L)));
      float ph = fract(t*(1.1+h.z*0.6) + h.x*7.0);
      vec2 d = q - (cc + h.xy); float r = length(d);
      float R = ph*0.9;
      float ring = exp(-pow((r-R)*11.0,2.0))*(1.0-ph)*(1.0-ph);
      g += (r>1e-3? d/r : vec2(0.0))*ring*sin((r-R)*34.0);
    }
  }
  return g;
}

float beckmann(float NoH, float m2){ float c2 = max(NoH*NoH, 1e-4); return exp((c2-1.0)/(c2*m2))/(PI*m2*c2*c2); }
vec3 waterSpec(vec3 N, vec3 V, vec3 L, float m2, vec3 E){
  float NoL = dot(N,L); if(L.y < -0.02) return vec3(0.0);
  NoL = max(NoL, 0.0); if(NoL<=0.0) return vec3(0.0);
  vec3 H = normalize(V+L); float NoH = max(dot(N,H),0.0), VoH = max(dot(V,H),0.0), NoV = max(dot(N,V), 0.05);
  float F = 0.02 + 0.98*pow(1.0-VoH,5.0);
  float D = beckmann(NoH, m2);
  float G = min(1.0, 2.0*NoH*min(NoV,NoL)/max(VoH,1e-3));
  return E*min(D*F*G/(4.0*NoV), 260.0);
}

void main(){
  vec3 toCam = uCamPos - vWorld; float dist = length(toCam); vec3 V = toCam/dist;
  // never draw water inside the hull
  vec3 sl = (uShipInv*vec4(vWorld,1.0)).xyz;
  float hbIn = hullHalfAt(sl.x, sl.y);
  if(hbIn > 0.0 && abs(sl.z) < hbIn - 0.05) discard;
  if(uSection.w > 0.5 && uSection.x*sl.x + uSection.y*sl.z > uSection.z) discard;
  if(uOceanMask > 0.5){ oColor = vec4(1.4, 0.0, 1.4, 1.0); return; }

  vec2 uv0 = vP/uCascL.x + uCascOff[0], uv1 = vP/uCascL.y + uCascOff[1], uv2 = vP/uCascL.z + uCascOff[2];
  vec2 wp = vP + uOceanOrigin;
  // gust patches ("cat's paws") and slicks drifting down wind
  vec2 gp = wp - uWindDir*uTime*uWindSpeed*0.55;
  float gust = textureLod(uNoiseTex, gp/610.0, 0.0).r*0.62 + textureLod(uNoiseTex, gp/173.0, 0.0).g*0.38;
  float gm = mix(1.0, clamp(0.35 + 1.3*smoothstep(0.34,0.68,gust), 0.2, 1.65), 0.75);
  float slick = smoothstep(0.52,0.74, textureLod(uNoiseTex, vec2(wp.x*0.8+wp.y*0.6, (-wp.x*0.6+wp.y*0.8)*3.2)/920.0, 0.0).g)*uSeaLook.z;
  gm *= 1.0 - 0.82*slick;

  vec4 m0 = mom(0.0,uv0), m1 = mom(1.0,uv1), m2t = mom(2.0,uv2);
  vec2 slope = m0.xy + m1.xy*mix(1.0,gm,0.5) + m2t.xy*gm;
  float var = max(m0.z-m0.x*m0.x,0.0) + max(m0.w-m0.y*m0.y,0.0) + (max(m1.z-m1.x*m1.x,0.0) + max(m1.w-m1.y*m1.y,0.0))*mix(1.0,gm,0.6)
             + (max(m2t.z-m2t.x*m2t.x,0.0) + max(m2t.w-m2t.y*m2t.y,0.0))*gm*gm;
  // capillary ripples below the finest cascade
  float cap = smoothstep(0.8, 9.0, uWindSpeed)*gm*(0.6+0.4*smoothstep(9.0,20.0,uWindSpeed)) + 0.05;
  vec2 wdir = uWindDir, wperp = vec2(-wdir.y, wdir.x);
  vec2 ra = vec2(dot(wp,wdir), dot(wp,wperp));
  vec4 r1 = texture(uRippleTex, vec2(ra.x - uTime*0.62, ra.y*0.8 + uTime*0.03)/2.9);
  vec4 r2 = texture(uRippleTex, vec2(ra.x*0.92 + ra.y*0.39 - uTime*0.37, ra.y*0.92 - ra.x*0.39)/0.93);
  vec2 rs = (r1.xy*0.62 + r2.xy*0.45)*cap*0.115;
  slope += wdir*rs.x + wperp*rs.y;
  var += 0.00018 + 0.00019*uWindSpeed*(1.0-0.65*slick);
  // rain
  if(uRain > 0.01){
    float nearF = 1.0 - smoothstep(25.0, 90.0, dist);
    if(nearF > 0.0) slope += rainRipples(wp, uTime)*uRain*0.32*nearF;
    var += uRain*0.006;
  }
  // ship-made water: normals from finite differences
  float foShip, tuShip, fa, ta, fb, tb;
  float h0 = shipWaterHeight(vP, foShip, tuShip);
  float e = clamp(dist*0.0016, 0.07, 1.2);
  float hx = shipWaterHeight(vP+vec2(e,0.0), fa, ta), hz = shipWaterHeight(vP+vec2(0.0,e), fb, tb);
  slope += vec2(hx-h0, hz-h0)/e;
  // staged wave group
  if(uFocus.w > 0.0){
    vec3 f0 = focusWave(vP), fx = focusWave(vP+vec2(0.5,0.0)), fz = focusWave(vP+vec2(0.0,0.5));
    slope += vec2(fx.y-f0.y, fz.y-f0.y)/0.5;
  }
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

  bool below = !gl_FrontFacing;
  // clouds shade the sea
  float cs = cloudShadowAt(vWorld, uKeyDir);
  float rot = ign(gl_FragCoord.xy + uSubSample*vec2(31.0,17.0))*TAU;
  float sh = keyShadow(vWorld, vec3(0.0,1.0,0.0), rot, 10);
  vec3 skyUp = shIrradiance(vec3(0.0,1.0,0.0));

  if(below){
    // the surface seen from underneath: Snell window and total internal reflection
    vec3 Nd = -N; if(dot(Nd,V) < 0.0) Nd = normalize(Nd - V*(dot(Nd,V)-0.03));
    vec3 I = -V; vec3 T = refract(I, Nd, 1.333);
    vec3 deep = (skyUp/PI*0.55 + uKeyColor*max(uKeyDir.y,0.0)*0.015*cs)*vec3(0.05,0.30,0.33);
    vec3 col;
    float cosi = clamp(dot(V,Nd),0.0,1.0);
    if(dot(T,T) < 0.5){ col = deep*(0.75+0.5*pow(1.0-cosi,2.0)); }
    else {
      T = normalize(T);
      float F = 0.02 + 0.98*pow(1.0-clamp(T.y,0.0,1.0),5.0);
      vec3 sky = skyEnv(T, 1.5);
      sky += uSunLight*pow(max(dot(T,uSunDir),0.0), 900.0)*14.0*cs;
      col = mix(sky*0.92, deep, F);
    }
    // foam seen from below blocks light
    float fh = texture(uFoamHist, uv0).g;
    col *= 1.0 - 0.4*clamp(fh + foShip, 0.0, 1.0);
    oColor = vec4(col, 1.0);
    return;
  }

  if(dot(N,V) < 0.012) N = normalize(N + V*(0.012 - dot(N,V)));
  float NoV = clamp(dot(N,V), 0.0, 1.0);
  float sig = sqrt(var);
  float F = 0.02 + 0.98*pow(1.0-NoV, 5.0*exp(-2.69*sig))/(1.0+22.7*pow(sig,1.5));

  // reflection of the sky, clouds and ship
  vec3 R = reflect(-V, N);
  float occl = 1.0;
  if(R.y < 0.02){ occl = mix(0.55, 1.0, smoothstep(-0.25, 0.02, R.y)); R.y = abs(R.y)*0.55 + 0.015; R = normalize(R); }
  float texPerRad = float(textureSize(uCloudDome,0).x)/TAU;
  float lod = clamp(log2(1.0 + sig*1.35*texPerRad) - 0.6, 0.0, 7.0);
  vec3 Rb = normalize(vec3(R.x, R.y + sig*0.55, R.z));
  vec3 refl = skyEnv(Rb, lod)*occl;
  // moonlit/lightning-lit moon and bolt as soft sources
  vec2 suv = gl_FragCoord.xy/uRes;
  vec2 dstr = N.xz*clamp(14.0/(dist+8.0), 0.035, 0.55)*(0.62 + sig*2.6);
  float rlod = clamp(sig*22.0 - 0.8, 0.0, 5.0);
  float smear = 0.006 + sig*0.075;
  vec4 sref = vec4(0.0);
  for(int k=0;k<5;k++){
    float o_ = (float(k) + ign(gl_FragCoord.yx + uSubSample*vec2(17.0,41.0)) - 2.5)/2.5;
    sref += textureLod(uReflTex, clamp(vec2(suv.x, 1.0 - suv.y) + vec2(dstr.x*0.9 + o_*smear*0.12, dstr.y*2.3 + o_*smear), 0.001, 0.999), rlod);
  }
  sref *= 0.2;
  float ra_ = clamp(sref.a, 0.0, 1.0)*uSeaLook.w;
  refl = refl*(1.0-ra_) + sref.rgb*uSeaLook.w;

  // water body: single-scattered sky and sun, deep blue-green-black
  float sunNo = max(uKeyDir.y, 0.0);
  vec3 keyE = uKeyColor*cs*mix(1.0, sh, 0.85);
  vec3 scatterC = vec3(0.0021, 0.0112, 0.0172);
  vec3 body = (keyE*(0.25+0.75*sunNo) + skyUp)*scatterC/PI*2.1;
  // light leaking through thin crests toward a low light
  float crestH = clamp((vWorld.y - vShipH)/max(uHs*0.55, 0.35) , -0.6, 2.0);
  vec3 Lh = normalize(vec3(uKeyDir.x, 0.0, uKeyDir.z)+1e-5);
  vec3 Vh = normalize(vec3(V.x, 0.0, V.z)+1e-5);
  float toward = pow(max(dot(Lh, -Vh), 0.0), 3.0);
  float steep = pow(clamp(0.5 - 0.5*dot(uKeyDir, N), 0.0, 1.0), 2.0);
  float low = 1.0 - smoothstep(0.25, 0.85, uKeyDir.y);
  float sss = max(crestH, 0.0)*toward*steep*(0.35+0.65*low)*1.9 + max(crestH+0.1,0.0)*NoV*NoV*0.10*(0.3+toward);
  body += vec3(0.010, 0.120, 0.104)*keyE*sss*0.52;
  body += scatterC*keyE*max(dot(N,uKeyDir),0.0)*0.12;

  // refraction: hull, rudder and anything else under the surface
  vec3 trans = body;
  float waterZ = 1.0/gl_FragCoord.w;
  float sz = linDepth(textureLod(uSceneDepth, suv, 0.0).r);
  float thick = sz - waterZ;
  if(thick > 0.0 && thick < 40.0){
    vec2 off = N.xz*min(thick,2.0)*0.035/max(waterZ*0.12,1.0);
    float sz2 = linDepth(textureLod(uSceneDepth, suv+off, 0.0).r);
    if(sz2 > waterZ) thick = sz2 - waterZ; else off = vec2(0.0);
    vec3 behind = textureLod(uSceneColor, suv+off, 0.0).rgb;
    vec3 Ta = exp(-vec3(0.52, 0.125, 0.105)*thick*1.35);
    trans = behind*Ta*0.85 + body*(1.0-Ta);
  }

  vec3 col = trans*(1.0-F) + refl*F;

  // sun, moon, lightning glitter
  float m2 = clamp(var*1.0 + 0.00006, 0.00006, 0.55);
  col += waterSpec(N, V, uSunDir, m2 + 0.00004, uSunLight*cs*sh);
  col += waterSpec(N, V, uMoonDir, m2 + 0.00008, uMoonLight*cs*sh);
  if(uBoltI_ > 0.0){}
  col += waterSpec(N, V, uBoltDir, m2 + 0.002, uBoltLight);
  // lanterns, windows and the lighthouse broken up across the waves
  vec3 lightDiff = vec3(0.0);
  for(int i=0;i<uNumLights;i++){
    if(uLightMeta[i].x > 0.5) continue;
    vec3 d = uLightPos[i].xyz - vWorld; float d2 = dot(d,d); float rg = uLightPos[i].w;
    if(d2 > rg*rg*4.0) continue;
    float msk = lightMask(i, -d); if(msk <= 0.0) continue;
    vec3 L = d/sqrt(d2);
    float sz_ = uLightMeta[i].z;
    vec3 Ei = uLightCol[i].rgb*msk*lightAtten(d2, sz_, rg*2.0);
    col += waterSpec(N, V, L, m2 + sz_*sz_/(d2+1.0)*0.35 + 0.003, Ei);
    lightDiff += Ei*max(L.y,0.05);
  }
  col += lightDiff*scatterC*0.8;

  // ---------------- foam -------------------------------------------------
  vec2 fshift = vec2(0.5/float(textureSize(uFoamHist,0).x) - 0.5/float(textureSize(uDispArr,0).x));
  vec2 fuv0 = uv0 + fshift, fuv1 = uv1 + fshift;
  vec4 f0h = texture(uFoamHist, fuv0), f1h = texture(uFoamHist, fuv1);
  float crestBoost = clamp(0.55 + crestH*0.75, 0.0, 1.7);
  float fresh = clamp(f0h.r*1.0 + f1h.b*crestBoost*0.85, 0.0, 1.0);
  float aged = clamp(f0h.g*0.9 + f1h.a*crestBoost*0.9, 0.0, 1.0);
  float foamAmt = uSeaLook.x;
  fresh *= smoothstep(0.0, 0.08, foamAmt); aged *= smoothstep(0.0, 0.12, foamAmt);
  float gale = smoothstep(0.45, 0.8, foamAmt);
  if(gale > 0.001){
    float lee = smoothstep(-0.04, 0.2, 0.05 - dot(slope, uWindDir));
    float patchN = textureLod(uNoiseTex, (wp - uWindDir*uTime*7.0)/53.0, 0.0).r*0.62 + textureLod(uNoiseTex, (wp - uWindDir*uTime*9.0)/19.0, 0.0).g*0.38;
    float breaking = smoothstep(0.30, 0.74, crestH)*smoothstep(0.43, 0.60, patchN)*(0.40 + 0.60*lee);
    // torn into lace: no two metres of a breaking crest are alike
    float torn = texture(uFoamTex, wp/6.1 + uWindDir*uTime*0.21).r*0.55 + texture(uFoamTex, wp/2.2 - uWindDir*uTime*0.12).g*0.45;
    fresh = clamp(fresh + breaking*gale*(0.35 + 1.55*smoothstep(0.18, 0.82, torn)), 0.0, 1.2);
  }
  // wind-aligned streaks of spindrift in a gale
  vec2 sp_ = vec2(dot(wp,wdir) - uTime*uWindSpeed*0.18, dot(wp,wperp));
  float warpN = textureLod(uNoiseTex, sp_/vec2(260.0, 90.0), 0.0).r - 0.5;
  vec4 stA = texture(uFoamTex, vec2(sp_.x/95.0, (sp_.y + warpN*9.0)/21.0));
  vec4 stB = texture(uFoamTex, vec2(sp_.x/41.0 + 0.37, (sp_.y + warpN*5.0)/8.5));
  float streak = smoothstep(0.50, 0.68, stA.b*0.60 + stB.b*0.40) * uSeaLook.y * smoothstep(0.36,0.60, textureLod(uNoiseTex, sp_/vec2(430.0,170.0),0.0).g + crestH*0.12);
  {
    vec4 brk = texture(uFoamTex, vec2(sp_.x/11.0, sp_.y/6.3) + warpN*0.7);
    streak *= 0.62*smoothstep(0.30, 0.72, brk.r*0.6 + brk.g*0.5)*smoothstep(0.32, 0.66, textureLod(uNoiseTex, sp_/vec2(41.0, 13.0), 0.0).b + 0.04);
  }
  // lacy texture carried by the water
  vec2 fl = wp + vec2(slope.x, slope.y)*0.35;
  vec4 la = texture(uFoamTex, fl/9.7), lb = texture(uFoamTex, fl/3.1 + vec2(0.31,0.57) + uWindDir*uTime*0.01);
  float lace = la.r*0.55 + lb.g*0.45;
  float shipFoam = clamp(foShip, 0.0, 1.35);
  float surf = 0.0;
  if(uSurfA.z > 0.5){
    vec2 q = vP - uSurfA.xy;
    if(abs(q.x) < 320.0 && q.y > -60.0 && q.y < 230.0){
      float sdist = shoreDist(q);
      float jag = textureLod(uNoiseTex, q/71.0, 0.0).g;
      float roll = fract(sdist/27.0 + uTime*0.19 + jag*1.4);
      float lines = pow(roll, 5.0)*exp(-sdist/52.0);
      float wash = exp(-sdist/(7.0 + 11.0*jag))*(0.75 + 0.25*sin(uTime*1.7 + q.x*0.13));
      surf = clamp((lines*1.1 + wash)*(0.45 + 0.6*clamp(uHs*0.5, 0.0, 1.0)), 0.0, 1.25);
    }
  }
  float cov = clamp(fresh*1.25 + aged*0.62 + shipFoam*0.95 + surf, 0.0, 1.25);
  float aa = clamp(fwidth(lace)*0.9, 0.02, 0.4);
  float foamA = smoothstep(1.04 - cov - aa, 1.30 - cov + aa, lace + (la.a-0.5)*0.35);
  float holes = smoothstep(0.16, 0.62, lb.g*0.65 + la.r*0.35);
  foamA = max(foamA*smoothstep(0.02,0.16,cov), smoothstep(0.78, 1.25, fresh + shipFoam*0.55 + surf*0.8)*(0.50 + 0.46*holes));
  foamA *= 0.80 + 0.20*holes;
  foamA = max(foamA, streak*0.62*smoothstep(0.22,0.72, lb.g + 0.18));
  // far field: converge to mean coverage
  float farF = smoothstep(250.0, 900.0, dist);
  foamA = mix(foamA, clamp(cov*cov*0.55 + streak*0.28, 0.0, 0.8), farF);
  // aerated water under old foam turns pale green
  float aer = clamp(aged*0.5 + tuShip*0.75 + fresh*0.3, 0.0, 1.0)*(1.0-foamA*0.8);
  col = mix(col, col*0.6 + (keyE*(0.3+0.7*sunNo) + skyUp)*vec3(0.030,0.155,0.150)/PI, aer*0.55*(1.0-F)*(1.0-farF));
  if(foamA > 0.001){
    vec3 Nf = normalize(mix(N, vec3(0.0,1.0,0.0), 0.35) + vec3(lb.g-0.5, 0.0, la.g-0.5)*0.55);
    vec3 irr = shIrradiance(Nf) + uKeyColor*cs*sh*(max(dot(Nf,uKeyDir),0.0)*0.85+0.08) + uBoltLight*max(dot(Nf,uBoltDir),0.0);
    for(int i=0;i<uNumLights;i++){
      if(uLightMeta[i].x > 0.5) continue;
      vec3 d = uLightPos[i].xyz - vWorld; float d2 = dot(d,d); float rg = uLightPos[i].w; if(d2 > rg*rg) continue;
      float mk = uLightCol[i].w > 1.5 && uLightCol[i].w < 2.5 ? 0.35 : 1.0;
      irr += uLightCol[i].rgb*mk*lightMask(i,-d)*lightAtten(d2, uLightMeta[i].z + 1.4, rg)*max(dot(Nf, d*inversesqrt(d2)),0.0);
    }
    float bubbleShade = 0.72 + 0.38*lb.g - 0.12*(1.0-la.r);
    vec3 foamC = irr*vec3(0.84,0.87,0.88)/PI*bubbleShade;
    col = mix(col, foamC, clamp(foamA*(0.80+0.2*fresh), 0.0, 0.96));
  }
  // bioluminescence in the broken water of the wake
  if(uBiolum > 0.01){
    vec2 bq = wp*1.0;
    float n1 = texture(uNoiseTex, bq/13.0 + uTime*0.006).b, n2 = texture(uNoiseTex, bq/3.7 - uTime*0.011).a;
    float spark = pow(texture(uNoiseTex, bq/1.7 + vec2(uTime*0.021, -uTime*0.017)).a, 7.0)*18.0;
    // plankton flashes where the water is torn: knots and filaments, never an even wash
    float n3 = texture(uNoiseTex, bq/1.15 + vec2(-uTime*0.019, uTime*0.027)).b;
    float knots = pow(smoothstep(0.44,0.74,n1*0.45+n2*0.55), 2.0)*(0.35 + 1.3*smoothstep(0.45,0.75,n3));
    float torn = clamp(tuShip*0.9 + foShip*0.45, 0.0, 1.3);
    float glow = torn*torn*knots*1.15 + clamp(tuShip*0.8 + foShip,0.0,1.0)*spark*0.50;
    glow += fresh*knots*0.05;
    col += vec3(0.010, 0.155, 0.215)*glow*uBiolum*0.36;
  }
  oColor = vec4(col, 1.0);
}`.replace('  if(uBoltI_ > 0.0){}\n', '');

function makeOceanGrid(segA, sNear, rNear, rMid, rFar, gMid) {
  // radii: uniform near, then geometric (matching angular spacing), then coarser to the horizon
  const radii = [0];
  let r = 0;
  while (r < rNear) { r += sNear; radii.push(r); }
  const g1 = 1 + TAU / segA;
  while (r < rMid) { r *= g1; radii.push(r); }
  while (r < rFar) { r *= gMid; radii.push(r); }
  const R = radii.length;
  const pos = new Float32Array(R * segA * 3);
  for (let j = 0; j < R; j++) {
    const rr = radii[j];
    const cell = Math.max(j > 0 ? rr - radii[j - 1] : sNear, rr * TAU / segA * 0.8);
    for (let i = 0; i < segA; i++) {
      const a = ((i + (j % 2) * 0.5) / segA) * TAU;
      pos.set([Math.cos(a) * rr, cell, Math.sin(a) * rr], (j * segA + i) * 3);
    }
  }
  const idx = new Uint32Array((R - 1) * segA * 6);
  let k = 0;
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < segA; i++) {
    const a = j * segA + i, b = j * segA + ((i + 1) % segA), c = a + segA, d = b + segA;
    idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

class OceanRender {
  constructor() {
    this.extra = {
      uGridCenter: { value: new THREE.Vector2() },
      uSceneColor: { value: blackTex }, uSceneDepth: { value: blackTex }, uReflTex: { value: blackTex },
      uRes: { value: new THREE.Vector2() }, uNearFar: { value: new THREE.Vector2() },
      uInvViewProj: { value: new THREE.Matrix4() }, uViewProj: { value: new THREE.Matrix4() },
      uSeaLook: { value: new THREE.Vector4(0, 0, 0, 1) },
    };
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VS_OCEAN, fragmentShader: FS_OCEAN,
      uniforms: autoUniforms(VS_OCEAN + FS_OCEAN, this.extra), side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.grids = {};
  }
  setDetail(level) {
    if (!this.grids[level]) {
      const spec = { performance: [512, 0.3, 28, 520, 40000, 1.045], high: [768, 0.17, 24, 560, 40000, 1.032], ultra: [960, 0.13, 22, 700, 40000, 1.028], film: [1152, 0.1, 20, 800, 40000, 1.024] }[level];
      this.grids[level] = makeOceanGrid(...spec);
      this.grids[level].userData.near = spec[1];
    }
    this.mesh.geometry = this.grids[level];
  }
  setCamera(camera) {
    const s = this.mesh.geometry.userData.near * 2;
    this.extra.uGridCenter.value.set(Math.round(camera.position.x / s) * s, Math.round(camera.position.z / s) * s);
  }
}
