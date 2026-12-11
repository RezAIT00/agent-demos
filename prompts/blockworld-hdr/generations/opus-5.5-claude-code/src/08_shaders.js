// ------------------------------------------------------ shared uniforms -----
const U = {
  uTime: { value: 0 }, uSunDir: { value: SUN.clone() }, uSunColor: { value: new THREE.Vector3(1, 1, 1) }, uSH: { value: [] },
  uShadow0: { value: null }, uShadow1: { value: null }, uShadow2: { value: null },
  uShadowM0: { value: new THREE.Matrix4() }, uShadowM1: { value: new THREE.Matrix4() }, uShadowM2: { value: new THREE.Matrix4() },
  uShadowP0: { value: new THREE.Vector4() }, uShadowP1: { value: new THREE.Vector4() }, uShadowP2: { value: new THREE.Vector4() },
  uVolA: { value: null }, uVolB: { value: null }, uVolC: { value: null },
  uVolMin: { value: new THREE.Vector3(OX, 0, OZ) }, uVolSize: { value: new THREE.Vector3(WX, WY, WZ) },
  uEnv: { value: null }, uWorldMap: { value: null }, uWM: { value: new THREE.Vector4(OX, OZ, WX, WZ) },
  uFlicker: { value: 1 }, uBounceDef: { value: new THREE.Vector3(0.05, 0.05, 0.04) }, uBounceMul: { value: 1.0 },
  uSunSoft: { value: 0.012 }, uSkyMul: { value: 1.0 }, uWind: { value: 1.0 },
  uAlbArr: { value: null }, uNrmArr: { value: null },
  uRes: { value: new THREE.Vector2(RW, RH) }, uCopy: { value: null }, uNear: { value: 0.08 }, uFar: { value: 3000 },
  uFallTop: { value: new THREE.Vector3(-20.5, 69.5, -71.5) },
};

const GLSL_COMMON = /* glsl */`
precision highp float;
precision highp sampler3D;
precision highp sampler2DArray;
${LAYER_DEFINES}
${GLSL_NOISE}
uniform float uTime;
uniform vec3 uSunDir; uniform vec3 uSunColor;
uniform vec3 uSH[9];
uniform sampler2D uShadow0; uniform sampler2D uShadow1; uniform sampler2D uShadow2;
uniform mat4 uShadowM0; uniform mat4 uShadowM1; uniform mat4 uShadowM2;
uniform vec4 uShadowP0; uniform vec4 uShadowP1; uniform vec4 uShadowP2;
uniform sampler3D uVolA; uniform sampler3D uVolB; uniform sampler3D uVolC;
uniform vec3 uVolMin; uniform vec3 uVolSize;
uniform sampler2D uEnv;
uniform sampler2D uWorldMap; uniform vec4 uWM;
uniform float uFlicker; uniform vec3 uBounceDef; uniform float uBounceMul; uniform float uSunSoft; uniform float uSkyMul; uniform float uWind;

vec3 shIrr(vec3 n){
  return uSH[0]*0.282095 + uSH[1]*0.488603*n.y + uSH[2]*0.488603*n.z + uSH[3]*0.488603*n.x
    + uSH[4]*1.092548*n.x*n.y + uSH[5]*1.092548*n.y*n.z + uSH[6]*0.315392*(3.0*n.z*n.z - 1.0)
    + uSH[7]*1.092548*n.x*n.z + uSH[8]*0.546274*(n.x*n.x - n.y*n.y);
}
vec2 equirectUV(vec3 d){ return vec2(atan(d.x, -d.z)*(0.5/PI) + 0.5, asin(clamp(d.y, -1.0, 1.0))/PI + 0.5); }
vec3 envLod(vec3 d, float lod){ return textureLod(uEnv, equirectUV(d), lod).rgb; }
float IGN(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }

const vec2 POISSON16[16] = vec2[16](
  vec2(-0.94201624, -0.39906216), vec2(0.94558609, -0.76890725), vec2(-0.094184101, -0.92938870), vec2(0.34495938, 0.29387760),
  vec2(-0.91588581, 0.45771432), vec2(-0.81544232, -0.87912464), vec2(-0.38277543, 0.27676845), vec2(0.97484398, 0.75648379),
  vec2(0.44323325, -0.97511554), vec2(0.53742981, -0.47373420), vec2(-0.26496911, -0.41893023), vec2(0.79197514, 0.19090188),
  vec2(-0.24188840, 0.99706507), vec2(-0.81409955, 0.91437590), vec2(0.19984126, 0.78641367), vec2(0.14383161, -0.14100790));

float shadowTap(sampler2D sm, vec2 uv, float zr){
  ivec2 isz = textureSize(sm, 0);
  vec2 tc = uv*vec2(isz) - 0.5; vec2 f = fract(tc); ivec2 i0 = ivec2(floor(tc));
  ivec2 mx = isz - 1;
  float a = step(zr, texelFetch(sm, clamp(i0, ivec2(0), mx), 0).r);
  float b = step(zr, texelFetch(sm, clamp(i0 + ivec2(1, 0), ivec2(0), mx), 0).r);
  float c = step(zr, texelFetch(sm, clamp(i0 + ivec2(0, 1), ivec2(0), mx), 0).r);
  float d = step(zr, texelFetch(sm, clamp(i0 + ivec2(1, 1), ivec2(0), mx), 0).r);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float pcss(sampler2D sm, vec3 c, vec4 P, float rot, int quality){
  float texUV = 1.0/float(textureSize(sm, 0).x);
  mat2 R = mat2(cos(rot), sin(rot), -sin(rot), cos(rot));
  float zr = c.z;
  float sr = 12.0*texUV;
  float bs = 0.0, bc = 0.0;
  for (int i = 0; i < 12; i++){ float d = textureLod(sm, c.xy + R*POISSON16[i]*sr, 0.0).r; if (d < zr){ bs += d; bc += 1.0; } }
  if (bc < 0.5) return 1.0;
  float dist = (zr - bs/bc)*P.y;
  float pen = dist*uSunSoft + 0.012;
  float rad = clamp(pen/P.x, 1.0, 22.0)*texUV;
  float lit = 0.0;
  int n = quality > 0 ? 16 : 8;
  for (int i = 0; i < 16; i++){ if (i >= n) break; lit += shadowTap(sm, c.xy + R*POISSON16[i]*rad, zr); }
  return lit/float(n);
}
vec3 shadowCoord(mat4 M, vec4 P, vec3 Pw, vec3 Ng){
  vec3 c = (M*vec4(Pw + Ng*P.z + uSunDir*P.z*0.5, 1.0)).xyz;
  c.z -= P.w;
  return c;
}
float sunShadow(vec3 Pw, vec3 Ng, float rot, int quality){
  vec3 c0 = shadowCoord(uShadowM0, uShadowP0, Pw, Ng);
  float e0 = max(abs(c0.x - 0.5), abs(c0.y - 0.5));
  if (e0 < 0.49 && c0.z < 1.0 && c0.z > 0.0){
    float s0 = pcss(uShadow0, c0, uShadowP0, rot, quality);
    float w0 = 1.0 - smoothstep(0.40, 0.49, e0);
    if (w0 >= 0.999) return s0;
    vec3 c1 = shadowCoord(uShadowM1, uShadowP1, Pw, Ng);
    float s1 = (max(abs(c1.x - 0.5), abs(c1.y - 0.5)) < 0.5) ? pcss(uShadow1, c1, uShadowP1, rot, 0) : 1.0;
    return mix(s1, s0, w0);
  }
  vec3 c1 = shadowCoord(uShadowM1, uShadowP1, Pw, Ng);
  if (max(abs(c1.x - 0.5), abs(c1.y - 0.5)) < 0.499 && c1.z < 1.0) return pcss(uShadow1, c1, uShadowP1, rot, quality);
  vec3 c2 = shadowCoord(uShadowM2, uShadowP2, Pw, Ng);
  if (max(abs(c2.x - 0.5), abs(c2.y - 0.5)) < 0.499 && c2.z < 1.0) return pcss(uShadow2, c2, uShadowP2, rot, 0);
  return 1.0;
}
float sunShadowFast(vec3 Pw){
  vec3 c0 = (uShadowM0*vec4(Pw, 1.0)).xyz;
  if (max(abs(c0.x - 0.5), abs(c0.y - 0.5)) < 0.495 && c0.z < 1.0) return shadowTap(uShadow0, c0.xy, c0.z - uShadowP0.w*2.0);
  vec3 c1 = (uShadowM1*vec4(Pw, 1.0)).xyz;
  if (max(abs(c1.x - 0.5), abs(c1.y - 0.5)) < 0.499 && c1.z < 1.0) return shadowTap(uShadow1, c1.xy, c1.z - uShadowP1.w*2.0);
  vec3 c2 = (uShadowM2*vec4(Pw, 1.0)).xyz;
  if (max(abs(c2.x - 0.5), abs(c2.y - 0.5)) < 0.499 && c2.z < 1.0) return shadowTap(uShadow2, c2.xy, c2.z - uShadowP2.w*2.0);
  return 1.0;
}

struct Amb { float sky; float sunVis; vec3 bounce; vec3 emis; };
Amb ambientAt(vec3 P){
  vec3 uvw = (P - uVolMin)/uVolSize;
  Amb a;
  if (uvw.x < 0.0 || uvw.x > 1.0 || uvw.z < 0.0 || uvw.z > 1.0 || uvw.y > 1.0){ a.sky = 1.0; a.sunVis = 1.0; a.bounce = uBounceDef; a.emis = vec3(0.0); return a; }
  vec4 A = texture(uVolA, uvw);
  a.sky = A.g; a.sunVis = A.r;
  a.bounce = texture(uVolB, uvw).rgb;
  a.emis = texture(uVolC, uvw).rgb*uFlicker;
  float edge = smoothstep(0.0, 0.02, min(min(uvw.x, 1.0 - uvw.x), min(uvw.z, 1.0 - uvw.z)));
  a.sky = mix(1.0, a.sky, edge); a.bounce = mix(uBounceDef, a.bounce, edge);
  return a;
}
vec3 envBRDFApprox(vec3 f0, float rough, float NoV){
  const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
  const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = rough*c0 + c1;
  float a004 = min(r.x*r.x, exp2(-9.28*NoV))*r.x + r.y;
  vec2 AB = vec2(-1.04, 1.04)*a004 + r.zw;
  return f0*AB.x + AB.y;
}
// full surface lighting
vec3 lighting(vec3 P, vec3 N, vec3 Ng, vec3 V, vec3 alb, float rough, float metal, float ao, float sunSh, float wrap, vec3 transCol, out Amb am){
  vec3 L = uSunDir;
  float NoL = dot(N, L);
  float NoLw = clamp((NoL + wrap)/(1.0 + wrap), 0.0, 1.0);
  float NoV = clamp(dot(N, V), 1e-3, 1.0);
  vec3 H = normalize(L + V);
  float NoH = clamp(dot(N, H), 0.0, 1.0), VoH = clamp(dot(V, H), 0.0, 1.0);
  float a = max(rough*rough, 0.0025), a2 = a*a;
  float dd = NoH*NoH*(a2 - 1.0) + 1.0; float D = a2/(PI*dd*dd);
  float k = (rough + 1.0)*(rough + 1.0)/8.0;
  float nl = max(NoL, 0.0);
  float G = (NoV/(NoV*(1.0 - k) + k))*(nl/(nl*(1.0 - k) + k));
  vec3 f0 = mix(vec3(0.04), alb, metal);
  vec3 F = f0 + (1.0 - f0)*pow(1.0 - VoH, 5.0);
  vec3 spec = D*G*F/max(4.0*NoV*max(nl, 1e-3), 1e-3)*nl;
  vec3 kd = (1.0 - F)*(1.0 - metal);
  float geo = smoothstep(-0.03, 0.08, dot(Ng, L) + wrap*0.5);
  vec3 sun = uSunColor*sunSh*geo;
  vec3 col = (kd*alb/PI*NoLw + spec)*sun;
  col += transCol*uSunColor*sunSh*(pow(clamp(dot(-V, L), 0.0, 1.0), 5.0)*0.8 + 0.12);
  am = ambientAt(P + Ng*0.55);
  vec3 skyE = shIrr(N)*am.sky*uSkyMul;
  vec3 diffAmb = (skyE + am.bounce*PI*uBounceMul + am.emis)*alb/PI*(1.0 - metal)*ao;
  vec3 R = reflect(-V, N);
  float horizon = clamp(1.0 + dot(R, Ng), 0.0, 1.0);
  vec3 env = envLod(R, rough*7.0)*am.sky*horizon*horizon;
  col += diffAmb + env*envBRDFApprox(f0, rough, NoV)*ao;
  // glints from local emitters (lava / ore): cheap specular approximation from the light volume
  col += am.emis*f0*(1.0 - rough)*0.25*ao;
  return col;
}
`;

// ------------------------------------------------------- terrain shader -----
const TERRAIN_VERT = /* glsl */`
in vec4 aInfo; in float aAO;
flat out vec4 vInfo; out float vAO; out vec3 vWorld; out float vViewZ;
void main(){
  vInfo = aInfo; vAO = aAO;
  vec4 wp = modelMatrix*vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix*wp; vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
}
`;

const GLSL_FACE = /* glsl */`
void faceFrame(int f, out vec3 N, out vec3 T, out vec3 Bv){
  if (f == 0){ N = vec3(1,0,0); T = vec3(0,0,-1); Bv = vec3(0,1,0); }
  else if (f == 1){ N = vec3(-1,0,0); T = vec3(0,0,1); Bv = vec3(0,1,0); }
  else if (f == 2){ N = vec3(0,1,0); T = vec3(1,0,0); Bv = vec3(0,0,-1); }
  else if (f == 3){ N = vec3(0,-1,0); T = vec3(1,0,0); Bv = vec3(0,0,1); }
  else if (f == 4){ N = vec3(0,0,1); T = vec3(1,0,0); Bv = vec3(0,1,0); }
  else { N = vec3(0,0,-1); T = vec3(-1,0,0); Bv = vec3(0,1,0); }
}
float caustic(vec2 p, float t){
  vec3 w1 = worley(p + vec2(0.0, t*0.32) + 0.25*vec2(sin(t*0.7 + p.y*1.3), cos(t*0.6 + p.x*1.1)));
  vec3 w2 = worley(p*1.37 + vec2(t*0.27, -t*0.21) + 0.25*vec2(cos(t*0.8 + p.y), sin(t*0.5 + p.x*0.9)));
  float c1 = pow(1.0 - smoothstep(0.0, 0.22, w1.y - w1.x), 3.0);
  float c2 = pow(1.0 - smoothstep(0.0, 0.22, w2.y - w2.x), 3.0);
  return c1*0.65 + c2*0.65;
}
`;

const TERRAIN_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_FACE}
uniform sampler2DArray uAlbArr; uniform sampler2DArray uNrmArr;
uniform float uIsFar;
flat in vec4 vInfo; in float vAO; in vec3 vWorld; in float vViewZ;

bool rotOK(int L, bool topF){
  if (L == L_STONE || L == L_STONE2 || L == L_GRAVEL || L == L_SAND || L == L_COBBLE || L == L_BASALT || L == L_MOSSY ||
      L == L_ORE_B || L == L_ORE_R || L == L_ORE_G || L == L_SNOW || L == L_DIRT) return true;
  if (topF && (L == L_GRASS_TOP || L == L_LOG_TOP || L == L_PATH)) return true;
  return false;
}
float pomDepth(int L){
  if (L == L_COBBLE) return 0.055;
  if (L == L_STONE || L == L_STONE2 || L == L_MOSSY || L == L_BASALT || L == L_ORE_B || L == L_ORE_R || L == L_ORE_G) return 0.04;
  if (L == L_GRAVEL || L == L_FARM) return 0.035;
  if (L == L_BARK || L == L_PINEBARK) return 0.045;
  if (L == L_DIRT || L == L_PATH || L == L_GRASS_SIDE) return 0.03;
  if (L == L_PLANKS || L == L_ROOF || L == L_DOOR || L == L_GRASS_TOP || L == L_SNOW || L == L_SNOW_SIDE) return 0.022;
  return 0.0;
}
float porosity(int L){
  if (L == L_DIRT || L == L_SAND || L == L_FARM || L == L_PATH || L == L_GRASS_SIDE) return 1.0;
  if (L == L_GRAVEL || L == L_COBBLE || L == L_MOSSY || L == L_GRASS_TOP) return 0.85;
  if (L == L_STONE || L == L_STONE2 || L == L_BASALT) return 0.65;
  if (L == L_PLANKS || L == L_BARK || L == L_LOG_TOP || L == L_TIMBER) return 0.7;
  return 0.3;
}

vec3 windowInterior(vec3 P, vec3 V, vec3 N0, vec3 T0, vec3 B0, vec2 lc, float rnd){
  vec3 vin = -V;
  vec3 rd = vec3(dot(vin, T0), dot(vin, B0), dot(vin, -N0));
  vec3 ro = vec3(lc.x - 0.5 + (rnd - 0.5)*0.6, P.y - 42.0, 0.0);
  float W = 1.7, Hc = 3.6, D = 3.2;
  float tx = ((rd.x > 0.0 ? W : -W) - ro.x)/rd.x;
  float ty = ((rd.y > 0.0 ? Hc : 0.0) - ro.y)/rd.y;
  float tz = (D - ro.z)/max(rd.z, 1e-3);
  float t = min(tx, min(ty, tz));
  vec3 hp = ro + rd*t;
  vec3 alb; vec3 n;
  if (t == tz){ alb = vec3(0.55, 0.42, 0.30); n = vec3(0, 0, -1); float beam = step(0.88, fract(hp.x*0.6 + 0.3)); alb = mix(alb, vec3(0.18, 0.11, 0.06), beam);
    float shelf = step(abs(hp.y - 1.6), 0.05)*step(abs(hp.x), 1.0); alb = mix(alb, vec3(0.2, 0.12, 0.07), shelf); }
  else if (t == ty){ if (rd.y < 0.0){ alb = vec3(0.30, 0.18, 0.10)*(0.8 + 0.4*step(0.5, fract(hp.z*2.0))); n = vec3(0, 1, 0); } else { alb = vec3(0.16, 0.10, 0.06); n = vec3(0, -1, 0); } }
  else { alb = vec3(0.50, 0.38, 0.27); n = vec3(-sign(rd.x), 0, 0); }
  // table block silhouette near the back
  vec3 lamp = vec3((rnd - 0.5)*1.4, 2.3, 1.6 + rnd*0.8);
  vec3 dl = lamp - hp; float d2 = dot(dl, dl);
  float irr = 3.2/(d2 + 0.4)*max(dot(n, normalize(dl)), 0.0) + 0.35;
  vec3 col = alb*irr*vec3(1.0, 0.62, 0.30);
  // the lamp itself
  float lampD = length(cross(rd, lamp - ro));
  col += vec3(1.0, 0.7, 0.4)*14.0*smoothstep(0.12, 0.05, lampD)*step(0.0, dot(rd, lamp - ro));
  return col*1.25;
}

void main(){
  int L = int(vInfo.x + 0.5), face = int(vInfo.y + 0.5), edges = int(vInfo.z + 0.5);
  float rnd = vInfo.w/255.0;
  vec3 N0, T0, B0; faceFrame(face, N0, T0, B0);
  vec3 P = vWorld;
  vec3 V = normalize(cameraPosition - P);
  vec3 cell = floor(P - N0*0.5);
  if (uIsFar > 0.5) rnd = hash13(cell*0.731 + 17.0);
  vec2 uvc = vec2(dot(P, T0), dot(P, B0));
  vec2 org = vec2(dot(cell + 0.5, T0), dot(cell + 0.5, B0)) - 0.5;
  vec2 lc = clamp(uvc - org, 0.0, 1.0);
  bool topF = face == 2 || face == 3;
  int rot = rotOK(L, topF) ? (int(rnd*4.0) & 3) : 0;
  bool flip = !topF && fract(rnd*7.31) > 0.5 && L != L_GLASS && L != L_DOOR && L != L_LANTERN && L != L_GRASS_SIDE && L != L_SNOW_SIDE;
  vec3 Tt = T0, Bt = B0; vec2 uv = lc; vec2 gx = dFdx(uvc), gy = dFdy(uvc);
  if (rot == 1){ uv = vec2(lc.y, 1.0 - lc.x); Tt = B0; Bt = -T0; gx = vec2(gx.y, -gx.x); gy = vec2(gy.y, -gy.x); }
  else if (rot == 2){ uv = 1.0 - lc; Tt = -T0; Bt = -B0; gx = -gx; gy = -gy; }
  else if (rot == 3){ uv = vec2(1.0 - lc.y, lc.x); Tt = -B0; Bt = T0; gx = vec2(-gx.y, gx.x); gy = vec2(-gy.y, gy.x); }
  if (flip){ uv.x = 1.0 - uv.x; Tt = -Tt; gx.x = -gx.x; gy.x = -gy.x; }
  float fl = float(L);
  float pd = pomDepth(L);
  if (pd > 0.0 && vViewZ < 32.0 && uIsFar < 0.5){
    vec3 Vts = vec3(dot(V, Tt), dot(V, Bt), dot(V, N0));
    pd *= 1.0 - smoothstep(16.0, 32.0, vViewZ);
    float nS = mix(24.0, 8.0, clamp(Vts.z, 0.0, 1.0));
    float stepL = 1.0/nS;
    vec2 dUV = -Vts.xy/max(Vts.z, 0.25)*pd*stepL;
    float layerH = 1.0; vec2 cur = uv;
    float hT = textureGrad(uAlbArr, vec3(cur, fl), gx, gy).a;
    float prevH = hT; vec2 prev = cur;
    for (int i = 0; i < 24; i++){
      if (float(i) >= nS || layerH <= hT) break;
      prev = cur; prevH = hT;
      cur = clamp(cur + dUV, vec2(0.002), vec2(0.998));
      layerH -= stepL;
      hT = textureGrad(uAlbArr, vec3(cur, fl), gx, gy).a;
    }
    float after = hT - layerH, before = prevH - (layerH + stepL);
    float w = after/(after - before + 1e-5);
    uv = mix(cur, prev, clamp(w, 0.0, 1.0));
  }
  vec4 A = textureGrad(uAlbArr, vec3(uv, fl), gx, gy);
  vec4 Nt = textureGrad(uNrmArr, vec3(uv, fl), gx, gy);
  vec3 alb = A.rgb;
  float hgt = (L == L_GLASS) ? 1.0 : A.a;
  vec3 nts = vec3(Nt.xy*2.0 - 1.0, 0.0); nts.z = sqrt(max(1.0 - dot(nts.xy, nts.xy), 0.0));
  float rough = Nt.z, emisM = Nt.w, metal = 0.0;
  vec3 N = normalize(nts.x*Tt + nts.y*Bt + nts.z*N0);
  // per-block colour variation (subtle, keeps every cube distinct) + large-scale variation
  float macro = fbm(vec2(P.x + P.y*0.7, P.z - P.y*0.6)*0.035, 3);
  bool rock = L == L_STONE || L == L_STONE2 || L == L_MOSSY || L == L_COBBLE || L == L_BASALT;
  if (rock){
    float m3 = vnoise3(P*0.16 + 3.1)*0.6 + vnoise3(P*0.47 + 7.7)*0.4;
    alb *= (0.94 + 0.12*rnd)*(0.66 + 0.62*m3)*(0.94 + 0.12*macro);
  } else alb *= 0.92 + 0.16*rnd + 0.10*macro;
  if (rock) alb *= mix(vec3(1.04, 1.0, 0.94), vec3(0.94, 0.98, 1.04), hash11(rnd*57.3));
  if (L == L_GRASS_TOP || L == L_GRASS_SIDE){ alb *= mix(vec3(1.0), vec3(1.12, 1.0, 0.72), clamp(fbm(P.xz*0.05 + 3.0, 3)*0.8 + 0.3, 0.0, 1.0)); }

  // ---- bevelled edges ----
  vec2 tilt = vec2(0.0); float seam = 0.0;
  float bscale = (L == L_GRASS_TOP) ? 0.55 : 1.0;
  for (int q = 0; q < 4; q++){
    int e = (edges >> (q*2)) & 3;
    float r = (e == 1 ? 0.06 : (e == 0 ? 0.03 : 0.02))*bscale;
    float s = (e == 1 ? 1.0 : (e == 0 ? 0.6 : 0.3));
    float along = q < 2 ? lc.y : lc.x;
    r *= 0.6 + 0.8*vnoise(vec2(along*7.0, rnd*91.0 + float(q)*13.0));
    float dist = q == 0 ? lc.x : (q == 1 ? 1.0 - lc.x : (q == 2 ? lc.y : 1.0 - lc.y));
    float k = clamp(1.0 - dist/r, 0.0, 1.0); k *= k;
    vec2 dir = q == 0 ? vec2(-1.0, 0.0) : (q == 1 ? vec2(1.0, 0.0) : (q == 2 ? vec2(0.0, -1.0) : vec2(0.0, 1.0)));
    tilt += dir*k*s*1.15;
    if (e != 1) seam = max(seam, k*(e == 0 ? 0.5 : 0.3)*(rock ? 0.45 : 1.0));
    else alb *= 1.0 + 0.12*k;   // worn, lighter edges
  }
  // loose ground (sand, gravel, soil, snow, grass tops) has no hard block seams
  if (topF && (L == L_SAND || L == L_GRAVEL || L == L_DIRT || L == L_GRASS_TOP || L == L_SNOW || L == L_FARM || L == L_PATH)){ seam *= 0.2; tilt *= 0.35; }
  N = normalize(N + T0*tilt.x + B0*tilt.y);
  if (uIsFar > 0.5) N = normalize(mix(N, N0, 0.4));
  // sedimentary strata on rock faces + darker, mineral-stained rock deep in the cave
  if (L == L_STONE || L == L_STONE2 || L == L_MOSSY){
    float sy = P.y + 2.2*fbm(P.xz*0.018, 2);
    float band = smoothstep(0.28, 0.72, fbm(vec2(sy*0.42, 3.7), 3)*0.5 + 0.5);
    float fine = vnoise(vec2(sy*2.6, P.x*0.05 + P.z*0.05));
    vec3 bandCol = mix(vec3(0.74, 0.75, 0.78), vec3(1.14, 1.04, 0.90), band);
    bandCol = mix(bandCol, vec3(1.10, 0.86, 0.68), smoothstep(0.55, 0.68, fbm(vec2(sy*0.21, 9.1), 2)*0.5 + 0.5)*0.7);
    alb *= bandCol*(0.92 + 0.16*fine);
    if (abs(N0.y) < 0.5){
      float u = dot(P, T0);
      float st = fbm(vec2(u*1.7, P.y*0.045 + u*0.05), 3)*0.5 + 0.5;
      float streak = smoothstep(0.53, 0.66, st)*(0.6 + 0.4*vnoise(vec2(u*6.0, P.y*0.3)));
      alb *= 1.0 - 0.42*streak;
    }
    vec3 vuv = (P + N0*0.6 - uVolMin)/uVolSize;
    if (all(greaterThan(vuv, vec3(0.0))) && all(lessThan(vuv, vec3(1.0)))){
      float skyV = texture(uVolA, vuv).g;
      alb *= mix(vec3(0.42, 0.40, 0.40), vec3(1.0), smoothstep(0.0, 0.22, skyV));
    }
  }

  // ---- water: wetness, puddles, caustics ----
  vec2 wmUV = (P.xz - uWM.xy)/uWM.zw;
  bool inMap = wmUV.x > 0.0 && wmUV.x < 1.0 && wmUV.y > 0.0 && wmUV.y < 1.0;
  vec4 wm = inMap ? texture(uWorldMap, wmUV) : vec4(0.0, -100.0, 0.0, 0.0);
  float wet = wm.r*(1.0 - smoothstep(0.5, 2.5, P.y - max(wm.g, 41.0)));
  float dFall = length(P.xz - vec2(-20.0, -71.0));
  wet = max(wet, smoothstep(15.0, 5.0, dFall)*step(P.y, 71.0)*step(40.0, P.y));
  bool under = P.y < wm.g - 0.03;
  if (under) wet = 1.0;
  if (!topF && dFall < 13.0 && !under){
    float streak = smoothstep(0.55, 0.8, vnoise(vec2((P.x + P.z)*2.5, P.y*0.35 + uTime*1.8)));
    wet = max(wet, streak*smoothstep(13.0, 6.0, dFall));
  }
  float por = porosity(L);
  alb *= mix(1.0, 0.45 + 0.35*(1.0 - por), wet*por);
  float puddle = topF ? smoothstep(0.45, 0.7, (1.0 - hgt) + wet*0.35)*wet : 0.0;
  rough = mix(rough, 0.06, max(wet*0.8, puddle));
  N = normalize(mix(N, N0, puddle*0.85));

  // ---- emissive / special materials ----
  vec3 emis = vec3(0.0);
  vec3 trans = vec3(0.0);
  float wrap = 0.0;
  if (L == L_ORE_B || L == L_ORE_R || L == L_ORE_G){
    vec3 oc = L == L_ORE_B ? vec3(0.12, 0.42, 1.0) : (L == L_ORE_R ? vec3(1.0, 0.06, 0.03) : vec3(1.0, 0.48, 0.06));
    float pulse = 0.78 + 0.22*sin(uTime*1.9 + rnd*40.0 + P.y*0.7);
    emis = oc*emisM*emisM*(L == L_ORE_G ? 1.8 : (L == L_ORE_R ? 4.0 : 6.0))*pulse;
    if (L == L_ORE_G && emisM > 0.25){ metal = 1.0; alb = vec3(0.95, 0.60, 0.18); rough = 0.28; }
  }
  if (L == L_LANTERN) emis = vec3(1.0, 0.60, 0.26)*emisM*38.0*(0.93 + 0.07*sin(uTime*11.0 + rnd*20.0));
  if (L == L_SNOW || L == L_SNOW_SIDE){ wrap = 0.25; trans = alb*vec3(0.05, 0.08, 0.12); }
  if (L == L_GLASS){
    if (A.a < 0.5){
      emis = windowInterior(P, V, N0, T0, B0, lc, rnd);
      vec3 wob = vec3(vnoise(lc*9.0 + rnd*10.0), vnoise(lc*9.0 + 5.0), 0.0) - 0.5;
      N = normalize(N0 + (T0*wob.x + B0*wob.y)*0.06);
      alb = vec3(0.0); rough = 0.03; metal = 0.0;
      emis *= 0.9;
    }
  }

  // ---- AO: vertex AO (voxel corners), texture cavity, bevel seams ----
  float aoV = vAO; aoV = aoV*aoV*(3.0 - 2.0*aoV);
  float ao = mix(0.22, 1.0, aoV)*(1.0 - seam)*mix(0.55, 1.0, clamp(hgt*1.3, 0.0, 1.0));
  if (uIsFar > 0.5) ao = 1.0;

  float rotn = IGN(gl_FragCoord.xy)*6.2831;
  float sunSh = sunShadow(P, N0, rotn, vViewZ < 45.0 ? 1 : 0);
  if (under){
    float depth = wm.g - P.y;
    float c = caustic(P.xz*1.25 + wm.ba*uTime*0.6, uTime*1.4);
    sunSh *= (0.30 + c*2.6)*exp(-depth*0.35);
  }
  Amb am;
  vec3 col = lighting(P, N, N0, V, alb, rough, metal, ao, sunSh, wrap, trans, am);
  col += emis;
  gl_FragColor = vec4(col, 1.0);
}
`;

// ------------------------------------------------------- leaves shader ------
const LEAVES_VERT = /* glsl */`
uniform float uTime; uniform float uWind;
in vec4 aInfo; in float aAO;
flat out vec4 vInfo; out float vAO; out vec3 vWorld; out float vViewZ;
vec3 sway(vec3 p){
  float w = sin(uTime*1.7 + p.x*0.37 + p.z*0.29)*0.6 + sin(uTime*2.9 + p.x*0.9 - p.y*0.7 + p.z*0.4)*0.3 + sin(uTime*5.3 + p.y*1.7 + p.z*1.1)*0.1;
  return p + vec3(0.055, 0.02, 0.04)*w*uWind;
}
void main(){
  vInfo = aInfo; vAO = aAO;
  vec4 wp = modelMatrix*vec4(sway(position), 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix*wp; vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
}
`;
const LEAVES_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_FACE}
uniform sampler2DArray uAlbArr; uniform sampler2DArray uNrmArr;
flat in vec4 vInfo; in float vAO; in vec3 vWorld; in float vViewZ;
void main(){
  int L = int(vInfo.x + 0.5), face = int(vInfo.y + 0.5);
  float rnd = vInfo.w/255.0;
  vec3 N0, T0, B0; faceFrame(face, N0, T0, B0);
  vec3 P = vWorld;
  vec3 V = normalize(cameraPosition - P);
  vec3 cell = floor(P - N0*0.5 + 0.0001);
  vec2 uvc = vec2(dot(P, T0), dot(P, B0));
  vec2 org = vec2(dot(cell + 0.5, T0), dot(cell + 0.5, B0)) - 0.5;
  vec2 uv = fract(uvc - org);
  int rot = int(rnd*4.0) & 3;
  vec3 Tt = T0, Bt = B0; vec2 gx = dFdx(uvc), gy = dFdy(uvc);
  if (rot == 1){ uv = vec2(uv.y, 1.0 - uv.x); Tt = B0; Bt = -T0; gx = vec2(gx.y, -gx.x); gy = vec2(gy.y, -gy.x); }
  else if (rot == 2){ uv = 1.0 - uv; Tt = -T0; Bt = -B0; gx = -gx; gy = -gy; }
  else if (rot == 3){ uv = vec2(1.0 - uv.y, uv.x); Tt = -B0; Bt = T0; gx = vec2(-gx.y, gx.x); gy = vec2(-gy.y, gy.x); }
  vec4 A = textureGrad(uAlbArr, vec3(uv, float(L)), gx, gy);
  vec4 Nt = textureGrad(uNrmArr, vec3(uv, float(L)), gx, gy);
  float a = mix(A.a, 1.0, smoothstep(28.0, 110.0, vViewZ)*0.85);   // distant crowns read as solid foliage, not speckle
#ifdef NO_A2C
  if (a < 0.5) discard;
  a = 1.0;
#else
  a = clamp((a - 0.5)/max(fwidth(a), 1e-3)*0.5 + 0.5, 0.0, 1.0);
  if (a < 0.02) discard;
#endif
  vec3 nts = vec3(Nt.xy*2.0 - 1.0, 0.0); nts.z = sqrt(max(1.0 - dot(nts.xy, nts.xy), 0.0));
  vec3 N = normalize(nts.x*Tt + nts.y*Bt + nts.z*N0);
  if (!gl_FrontFacing) N = -N;
  vec3 alb = A.rgb*(0.85 + 0.3*rnd);
  alb *= mix(vec3(1.0), vec3(1.15, 1.05, 0.75), clamp(fbm(P.xz*0.04, 2)*0.8 + 0.2, 0.0, 1.0));
  float aoV = vAO; float ao = mix(0.35, 1.0, aoV*aoV);
  float sunSh = sunShadow(P, N0, IGN(gl_FragCoord.xy)*6.2831, 0);
  Amb am;
  vec3 trans = alb*vec3(1.5, 1.7, 0.7);
  vec3 col = lighting(P, N, N0, V, alb, Nt.z, 0.0, ao, sunSh, 0.45, trans, am);
  gl_FragColor = vec4(col, a);
}
`;

// --------------------------------------------------------- lava shader ------
const LAVA_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_FACE}
flat in vec4 vInfo; in float vAO; in vec3 vWorld; in float vViewZ;
void main(){
  int face = int(vInfo.y + 0.5);
  vec3 N0, T0, B0; faceFrame(face, N0, T0, B0);
  vec3 P = vWorld; vec3 V = normalize(cameraPosition - P);
  bool topF = face == 2;
  float t = uTime;
  vec2 q = topF ? P.xz*0.8 : vec2(dot(P, T0)*0.8, P.y*0.45);
  vec2 flow = topF ? vec2(0.10, 0.06)*t + 0.15*vec2(sin(t*0.3 + P.z*0.2), cos(t*0.25 + P.x*0.2)) : vec2(0.0, 1.5*t);
  vec2 wq = q + flow + 0.35*vec2(fbm(q*1.3 + t*0.08, 3), fbm(q*1.3 + 3.0 - t*0.07, 3));
  vec3 w1 = worley(wq);
  vec3 w2 = worley(wq*2.3 + 7.0 - flow*0.3);
  float crack = 1.0 - smoothstep(0.0, 0.16, w1.y - w1.x);
  float crack2 = 1.0 - smoothstep(0.0, 0.10, w2.y - w2.x);
  float heat = fbm(q*2.0 + flow*0.6 + t*0.07, 4)*0.5 + 0.5;
  float temp = clamp(crack*0.85 + crack2*0.35 + heat*0.55 - 0.28, 0.0, 1.0);
  if (!topF){
    float u = dot(P, T0);
    float s1 = fbm(vec2(u*1.1, P.y*0.16 + t*0.9), 4)*0.5 + 0.5;
    float s2 = fbm(vec2(u*2.7 + 3.0, P.y*0.35 + t*1.6), 3)*0.5 + 0.5;
    float crust = smoothstep(0.50, 0.70, s1)*smoothstep(0.35, 0.6, s2);
    temp = clamp(0.92 - 0.75*crust + 0.12*crack2 - 0.1*s2, 0.0, 1.0);
  }
  vec3 ramp = mix(vec3(0.35, 0.012, 0.0), vec3(1.0, 0.17, 0.008), smoothstep(0.2, 0.6, temp));
  ramp = mix(ramp, vec3(1.0, 0.36, 0.045), smoothstep(0.6, 0.9, temp));
  ramp = mix(ramp, vec3(1.0, 0.55, 0.14), smoothstep(0.95, 1.0, temp));
  vec3 emis = ramp*pow(temp, 1.9)*(topF ? 6.0 : 2.4)*uFlicker;
  vec3 alb = mix(vec3(0.05, 0.035, 0.03), vec3(0.09, 0.05, 0.03), heat);
  vec3 N = normalize(N0 + (T0*(w1.x - 0.5) + B0*(w1.y - 0.5))*0.25*(1.0 - temp));
  Amb am;
  vec3 col = lighting(P, N, N0, V, alb, 0.45, 0.0, 1.0, 1.0, 0.0, vec3(0.0), am);
  gl_FragColor = vec4(col + emis, 1.0);
}
`;
