// ───────────────────────────────────────────────────────────────────────────
// Architecture and prop materials. One vertex stage (static, instanced or
// path-following) and three fragment families, all fully procedural.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_FRAG_HEADER, GLSL_NOISE, GLSL_DITHER } from './glsl.js';
import { material, G, ctx } from './gfx.js';
import { GLSL_PATH } from './paths.js';

export const SHARED_MAT_UNIFORMS = {
  uAtlas: { value: null },
};

const VS = /* glsl */ `
uniform float uTime;
uniform float uWind;
uniform vec3 uCamLocal;
uniform vec3 uViewPos;
uniform float uBake;
in vec4 aColor;
in vec4 aMat;
#ifdef INSTANCED
in vec4 iPos;
in vec4 iScl;
uniform vec4 uLodRange;
#endif
#ifdef PATHED
in vec4 iPath;     // row, start s, speed, lateral
in vec4 iVar;      // scale, flags, tint, seed
uniform vec4 uLodRange;
${GLSL_PATH}
#endif
out vec3 vWorld;
out vec3 vLocal;
out vec3 vObj;
out vec3 vN;
out vec2 vUv;
out vec4 vColor;
flat out ivec4 vMat;
out float vFade;
out float vSeed;
void main(){
  vec3 p = position;
  vec3 n = normal;
  vUv = uv;
  vColor = vec4(aColor.rgb*aColor.rgb, aColor.a);
  vMat = ivec4(aMat + 0.5);
  vFade = 1.0;
  vSeed = 0.0;
  vObj = p;
  int mat = vMat.x;
  // cloth: pennants and banners ripple from their hoist; uv.x is distance from the pole
  if(mat == 17 && aColor.a > 0.001){
    float w = aColor.a*clamp(uv.x, 0.0, 6.0);
    float ph = uTime*5.2 - uv.x*1.5 + float(vMat.z)*0.37 + p.x*0.07 + p.z*0.09;
    p += n*sin(ph)*w*0.34;
    p.y += sin(ph*0.73 + 1.7)*w*0.12;
    n = normalize(n + normalize(cross(n, vec3(0,1,0)) + vec3(1e-4))*cos(ph)*w*0.45);
  }
#ifdef INSTANCED
  {
    float sc = iScl.x;
    vec3 q = p*vec3(sc, sc*iScl.y, sc);
    float c = cos(iPos.w), s = sin(iPos.w);
    p = vec3(c*q.x + s*q.z, q.y, -s*q.x + c*q.z) + iPos.xyz;
    n = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z);
    float d = distance(iPos.xyz, uCamLocal);
    float fin = uLodRange.y > uLodRange.x ? clamp((d - uLodRange.x)/(uLodRange.y - uLodRange.x), 0.0, 1.0) : 1.0;
    float fout = clamp((d - uLodRange.z)/(uLodRange.w - uLodRange.z + 1e-3), 0.0, 1.0);
    vFade = fout > 0.0 ? 1.0 - fout : (fin < 1.0 ? -fin : 1.0);
    if(fin <= 0.0 || fout >= 1.0) vFade = 0.0;
    // near LOD uses the complementary pattern so cross-fades never double up
    if(fout > 0.0 && fout < 1.0) vFade = -(1.0 - fout);
    else if(fin > 0.0 && fin < 1.0) vFade = fin;
    if(uBake > 0.5) vFade = 1.0;
    vSeed = iScl.w;
    vColor.rgb *= 0.82 + 0.36*iScl.z;
  }
#endif
#ifdef PATHED
  {
    float s = iPath.y + iPath.z*uTime;
    if(iVar.y > 0.5) s = iPath.y + signalTravel(uTime, iPath.z);
    vec3 pos, dir, pos2, dir2;
    pathSample(iPath.x, s, pos, dir);
    float sc = iVar.x;
    vec3 q = p*sc;
    vec2 h = normalize(dir.xz + vec2(1e-5));
    float pitch = clamp(dir.y/max(length(dir.xz),0.2), -0.5, 0.5);
    p = pos + vec3(h.x*q.x - h.y*(q.z + iPath.w), q.y + q.x*pitch, h.y*q.x + h.x*(q.z + iPath.w));
    n = vec3(h.x*n.x - h.y*n.z, n.y, h.y*n.x + h.x*n.z);
    float d = distance(pos, uCamLocal);
    float fin = uLodRange.y > uLodRange.x ? clamp((d - uLodRange.x)/(uLodRange.y - uLodRange.x), 0.0, 1.0) : 1.0;
    float fout = clamp((d - uLodRange.z)/(uLodRange.w - uLodRange.z + 1e-3), 0.0, 1.0);
    vFade = fout > 0.0 ? -(1.0 - fout) : fin;
    if(fin <= 0.0 || fout >= 1.0) vFade = 0.0;
    if(uBake > 0.5) vFade = 0.0;      // movers never go into static bakes
    vSeed = iVar.w;
    // per-vehicle paintwork
    if(mat == 44){
      float h6 = iVar.z*6.0;
      vec3 tint = h6 < 1.0 ? vec3(0.55,0.56,0.58) : h6 < 2.0 ? vec3(0.025,0.027,0.032) : h6 < 3.0 ? vec3(0.62,0.62,0.60) : h6 < 4.0 ? vec3(0.30,0.018,0.012) : h6 < 5.0 ? vec3(0.015,0.07,0.22) : vec3(0.12,0.13,0.14);
      if(vColor.a > 0.5) vColor.rgb = tint;
    }
  }
#endif
  // programmable matter: panels breathe and ripple
  if(mat == 38){
    float w = sin(uv.x*0.21 - uTime*1.7 + sin(uv.y*0.093 + uTime*0.6)*2.4)*0.5 + sin(uv.y*0.31 + uTime*1.15)*0.5;
    p += n*w*0.55*float(vMat.w)/255.0*3.0;
  }
  vLocal = p;
  vec4 wp = modelMatrix*vec4(p, 1.0);
  vWorld = wp.xyz;
  vN = mat3(modelMatrix)*n;
  gl_Position = projectionMatrix*viewMatrix*wp;
  // detail layers fade by distance
  if(vMat.y > 0 && uBake < 0.5){
    float range = vMat.y == 1 ? 1500.0 : (vMat.y == 2 ? 420.0 : 140.0);
    float d = distance(wp.xyz, uViewPos);
    vFade = min(vFade, 1.0 - smoothstep(range*0.78, range, d));
    if(vFade <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0);
  }
  if(vFade == 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0);
}
`;

const FS_HEAD = /* glsl */ `
${GLSL_FRAG_HEADER}
${GLSL_DITHER}
uniform sampler2D uAtlas;
uniform mat4 uSliceM;
in vec3 vWorld;
in vec3 vLocal;
in vec3 vObj;
in vec3 vN;
in vec2 vUv;
in vec4 vColor;
flat in ivec4 vMat;
in float vFade;
in float vSeed;
layout(location=0) out vec4 outColor;
float sq(float v){ return v*v; }
// results of the material switch
vec3 gAlb; float gRough; float gMetal; vec2 gSlope; vec3 gEmit; float gAo; float gTrans; float gSpec; vec3 gBump;
vec2 ng(vec2 uv){ return (texture(uNoiseN, uv).rg - 0.5)*2.0; }
// slope of the noise field on the three projection planes, as a normal offset
vec3 rockSlope(vec3 p, vec3 w){
  vec2 gx = ng(p.zy), gy = ng(p.xz + 0.37), gz = ng(p.xy + 0.71);
  return vec3(0.0, -gx.y, -gx.x)*w.x + vec3(-gy.x, 0.0, -gy.y)*w.y + vec3(-gz.x, -gz.y, 0.0)*w.z;
}
// 1D antialiased pulse: returns coverage of the joint of width w at period 1
float joint(float v, float w){ return gridLine(v, w); }
`;

const FS_MAIN_OPEN = /* glsl */ `
void main(){
  if(vWorld.y < uClipY) discard;
  ditherFade(vFade);
  vec2 uv = vUv;
  vec3 Ng = normalize(vN);
  if(!gl_FrontFacing) Ng = -Ng;
  // cotangent frame from derivatives (uniform control flow)
  vec3 dp1 = dFdx(vWorld), dp2 = dFdy(vWorld);
  vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 dp2p = cross(dp2, Ng), dp1p = cross(Ng, dp1);
  vec3 T = dp2p*du1.x + dp1p*du2.x;
  vec3 B = dp2p*du1.y + dp1p*du2.y;
  float invm = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20));
  T *= invm; B *= invm;
  float fp = max(max(length(du1), length(du2)), 1e-4);          // metres of uv per pixel
  float fpw = max(max(length(dp1), length(dp2)), 1e-4);          // metres of world per pixel
  float near1 = 1.0 - smoothstep(0.02, 0.10, fpw);
  float near2 = 1.0 - smoothstep(0.10, 0.6, fpw);
  int mat = vMat.x;
  int p1 = vMat.z, p2 = vMat.w;
  vec3 col = vColor.rgb;
  gAlb = col; gRough = 0.8; gMetal = 0.0; gSlope = vec2(0.0); gEmit = vec3(0.0); gAo = 1.0; gTrans = 0.0; gSpec = 1.0; gBump = vec3(0.0);
  vec2 suv = uv;
  vec3 Vd = normalize(cameraPosition - vWorld);
  float NoVg = max(dot(Ng, Vd), 0.02);
  // height above the ground, for splash dirt and contact shading on walls
  vec2 hu = ((vLocal.xz + 1024.0)*0.5 + 0.5)/1025.0;
  float gh = textureLod(uHeightMap, hu, 0.0).r;
  float hag = vLocal.y - gh;
`;

const FS_MAIN_CLOSE = /* glsl */ `
  float wall = 1.0 - smoothstep(0.35, 0.65, abs(Ng.y));
#ifndef PATHED
  if(wall > 0.0 && hag < 2.6){
    float dirt = (1.0 - smoothstep(0.0, 2.6, hag + (ntex(uv/1.9).r-0.5)*1.4))*wall;
    gAlb = mix(gAlb, gAlb*vec3(0.62,0.55,0.46), dirt*0.8);
    gAo *= mix(1.0, 0.72, (1.0 - smoothstep(0.0, 1.5, hag))*wall);
  }
#endif
  Surf s = newSurf();
  s.albedo = gAlb; s.rough = gRough; s.metal = gMetal; s.emit = gEmit; s.ao = gAo; s.trans = gTrans; s.spec = gSpec;
  s.ng = Ng;
  s.n = normalize(Ng - (gSlope.x*T + gSlope.y*B) + gBump);
  vec3 c = shadeSurface(s, vWorld);
  c = applyAtmosphere(c, vWorld);
#ifdef BACKDBG
  if(!gl_FrontFacing) c = vec3(20.0, 0.0, 20.0);
#endif
  outColor = vec4(c, 1.0);
}
`;

// ── family 0: masonry, timber, metal, cloth, paint ───────────────────────
const FS_BASIC = /* glsl */ `
  float n0 = ntex(uv/5.3).r, n1 = ntex(uv/0.9 + 0.37).g, nm = ntex(uv/23.0 + 0.7).g;
  if(mat == 0){
    gAlb = col*(0.90 + 0.2*mix(0.5,n1,near2)); gRough = 0.75;
    if(p1 == 1){ gRough = 0.45; }
    gSlope = ng(uv/1.7)*0.08*near1;
  } else if(mat == 1){ // mud brick
    float bh = 0.14, bw = 0.40;
    float row = floor(uv.y/bh); float x = uv.x/bw + hash11(row)*0.8;
    vec2 id = vec2(floor(x), row);
    float vis = 1.0 - smoothstep(0.03, 0.11, fp);
    float jy = joint(uv.y/bh, 0.13), jx = joint(x, 0.045);
    float j = max(jx, jy);
    float hv = hash12(id);
    vec3 b = col*(0.80 + 0.42*mix(0.5, hv, vis));
    b *= 0.85 + 0.3*n0;
    float smear = smoothstep(0.52, 0.72, ntex(uv/3.1).r);   // mud render still clinging
    gAlb = mix(mix(b, b*0.62, j), col*1.12*(0.9+0.2*n1), smear*0.75);
    gAlb *= 0.9 + 0.2*mix(0.5, n1, near1);
    gRough = 0.95;
    float fy = fract(uv.y/bh), fx = fract(x);
    gSlope = vec2((fx<0.07?1.0:fx>0.93?-1.0:0.0), (fy<0.16?1.0:fy>0.84?-1.0:0.0))*0.6*(1.0-smear)*vis + ng(uv/0.5)*0.35*near1 + ng(uv/2.3)*0.25;
    gAo = 1.0 - j*0.3*(1.0-smear);
  } else if(mat == 2){ // plaster / render
    float stain = ntex(vec2(uv.x/3.7, uv.y/9.0)).r;
    gAlb = col*(0.88 + 0.2*n0)*mix(1.0, 0.78, smoothstep(0.55, 0.8, stain));
    float flake = smoothstep(0.74, 0.80, ntex(uv/4.1+0.2).g)*float(p1 > 0);
    gAlb = mix(gAlb, vec3(0.30,0.17,0.09)*(0.8+0.4*n1), flake);
    float cr = (1.0-smoothstep(0.0,0.035, ntex(uv/6.7).b))*near2*smoothstep(0.55,0.7,nm);
    gAlb *= 1.0 - cr*0.35;
    gRough = 0.88; gSlope = ng(uv/0.62)*0.16*near1 + ng(uv/3.0)*0.07;
  } else if(mat == 3){ // marble
    float w = ntex(uv/3.3).r;
    float v = 1.0 - smoothstep(0.0, 0.055, abs(ntex(uv/7.0 + w*0.22).r - 0.5));
    float v2 = 1.0 - smoothstep(0.0, 0.03, abs(ntex(uv/2.6 + w*0.4).g - 0.5));
    gAlb = col*(0.93 + 0.12*nm);
    gAlb = mix(gAlb, gAlb*vec3(0.55,0.55,0.60), v*0.55);
    gAlb = mix(gAlb, gAlb*vec3(0.82,0.74,0.62), v2*0.35*near2);
    float blk = float(p1 > 0)*max(joint(uv.y/0.9, 0.012), joint(uv.x/1.8 + floor(uv.y/0.9)*0.5, 0.006));
    gAlb *= 1.0 - blk*0.35;
    gRough = 0.32; gSlope = ng(uv/1.1)*0.025*near1;
  } else if(mat == 4){ // ashlar
    float bh = 0.52, bw = 1.15;
    float row = floor(uv.y/bh); float x = uv.x/bw + hash11(row)*0.9;
    vec2 id = vec2(floor(x), row);
    float vis = 1.0 - smoothstep(0.12, 0.45, fp);
    float jy = joint(uv.y/bh, 0.05), jx = joint(x, 0.022);
    float j = max(jx, jy);
    float hv = hash12(id), hv2 = hash12(id+19.3);
    vec3 b = col*(0.78 + 0.44*mix(0.5, hv, vis))*mix(vec3(1.0), vec3(1.06,0.98,0.90), hv2*vis);
    b *= 0.82 + 0.36*n0;
    float lich = smoothstep(0.62,0.80, ntex(uv/2.9 + 0.5).g);
    b = mix(b, b*vec3(0.75,0.82,0.55), lich*0.45);
    float streak = smoothstep(0.55,0.8, ntex(vec2(uv.x/1.3, uv.y/14.0)).r);
    b *= 1.0 - streak*0.18;
    gAlb = mix(b, b*0.55, j); gAlb *= 0.9+0.2*mix(0.5,n1,near1);
    gRough = 0.9;
    float fy = fract(uv.y/bh), fx = fract(x);
    gSlope = vec2((fx<0.035?1.0:fx>0.965?-1.0:0.0), (fy<0.07?1.0:fy>0.93?-1.0:0.0))*0.7*vis + ng(uv/0.7)*0.30*near2 + ng(uv/3.0)*0.14;
    gAo = 1.0 - j*0.25;
  } else if(mat == 5 || mat == 19){ // rubble stone / cobbles
    float sz = mat == 5 ? 0.42 : 0.26;
    vec2 q = uv/sz; vec2 i = floor(q); float d1 = 9.0, d2 = 9.0; vec2 mc = i; vec2 rel = vec2(0.0);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c = i+vec2(x,y); vec2 o = c + hash22(c)*0.75+0.12; float d = length(q-o);
      if(d<d1){ d2=d1; d1=d; mc=c; rel=q-o; } else if(d<d2) d2=d; }
    float vis = 1.0 - smoothstep(sz*0.18, sz*0.7, fp);
    float jt = smoothstep(0.03, 0.18, d2-d1);
    vec3 st = col*(0.70 + 0.62*hash12(mc));
    gAlb = mix(col*0.9, mix(col*0.42, st, jt), vis)*(0.85+0.3*n0);
    gRough = 0.9; gSlope = -rel*1.1*jt*vis + ng(uv/0.4)*0.22*near1; gAo = mix(1.0, 0.65+0.35*jt, vis);
  } else if(mat == 6){ // fired brick
    float bh = 0.082, bw = 0.235;
    float row = floor(uv.y/bh); float x = uv.x/bw + mod(row,2.0)*0.5;
    vec2 id = vec2(floor(x), row);
    float vis = 1.0 - smoothstep(0.022, 0.075, fp);
    float j = max(joint(uv.y/bh, 0.15), joint(x, 0.055));
    float hv = hash12(id), hv2 = hash12(id+7.7);
    vec3 b = col*(0.72 + 0.5*mix(0.5,hv,vis));
    b = mix(b, col*vec3(0.45,0.40,0.45), step(0.88, hv2)*vis);
    vec3 mortar = vec3(0.34,0.30,0.25);
    float soot = smoothstep(0.35,0.75, ntex(vec2(uv.x/7.0, uv.y/11.0)).r);
    gAlb = mix(mix(col*0.92 + mortar*0.12, mix(b, mortar, j), vis), vec3(0.04,0.032,0.03), soot*(p1==1?0.40:0.10));
    gAlb *= 0.88 + 0.24*mix(0.5,n1,near1);
    gRough = 0.88;
    float fy = fract(uv.y/bh), fx = fract(x);
    gSlope = vec2((fx<0.07?1.0:fx>0.93?-1.0:0.0), (fy<0.18?1.0:fy>0.82?-1.0:0.0))*0.55*vis + ng(uv/0.4)*0.16*near1;
    gAo = 1.0 - j*0.2*vis;
  } else if(mat == 7){ // terracotta tiles (tegulae and imbrices)
    float cw = 0.46, ch = 0.52;
    float x = uv.x/cw; float fx = fract(x); float row = floor(uv.y/ch); float fy = fract(uv.y/ch);
    float vis = 1.0 - smoothstep(0.06, 0.22, fp);
    float ridge = smoothstep(0.34, 0.0, abs(fx-0.5));
    float hv = hash12(vec2(floor(x), row));
    vec3 b = col*(0.74 + 0.5*mix(0.5,hv,vis))*(0.85+0.3*n0);
    b = mix(b, b*vec3(0.62,0.60,0.45), smoothstep(0.6,0.78, ntex(uv/3.9).g));
    gAlb = b*mix(1.0, (0.72 + 0.4*ridge)*(0.72 + 0.28*smoothstep(0.0,0.25,fy)), vis);
    gRough = 0.75;
    gSlope = vec2((fx-0.5 > 0.0 ? -1.0 : 1.0)*step(abs(fx-0.5), 0.34)*1.1, (fy < 0.14 ? 1.2 : 0.0))*vis;
    gAo = mix(1.0, 0.6+0.4*smoothstep(0.0,0.2,fy), vis);
  } else if(mat == 8){ // thatch
    float lay = fract(uv.y/0.55 + ntex(uv/1.3).r*0.25);
    float straw = ntex(vec2(uv.x/0.42, uv.y/3.4)).g;
    float straw2 = ntex(vec2(uv.x/0.11 + 0.2, uv.y/0.9)).r;
    gAlb = col*(0.55 + 0.9*mix(0.5, straw*0.6+straw2*0.4, near2))*(0.72 + 0.28*smoothstep(0.0,0.4,lay));
    gAlb = mix(gAlb, vec3(0.09,0.11,0.04), smoothstep(0.62,0.8, ntex(uv/2.3).r)*0.6);
    gRough = 0.97; gSlope = ng(vec2(uv.x/0.5, uv.y/2.4))*0.8*near2 + vec2(0.0, lay < 0.12 ? 1.2 : 0.0)*near2;
    gAo = 0.65 + 0.35*smoothstep(0.0,0.3,lay);
  } else if(mat == 9){ // timber
    vec2 q = p1 == 1 ? uv.yx : uv;
    float pw = p2 > 0 ? float(p2)*0.01 : 0.22;
    float pid = floor(q.x/pw);
    float grain = ntex(vec2(q.x/0.35 + hash11(pid)*7.0, q.y/3.9)).r;
    float grain2 = ntex(vec2(q.x/0.07, q.y/0.8)).g;
    float j = joint(q.x/pw, 0.06);
    gAlb = col*(0.62 + 0.55*mix(0.5,grain,near2) + 0.25*mix(0.5,grain2,near1))*(0.85+0.3*hash11(pid+3.0))*(1.0 - j*0.45);
    gRough = 0.8; gSlope = vec2((fract(q.x/pw)<0.08?0.7:0.0) - (fract(q.x/pw)>0.92?0.7:0.0), 0.0)*near2 + ng(vec2(q.x/0.3,q.y/2.0))*0.2*near1;
    if(p1 == 1) gSlope = gSlope.yx;
  } else if(mat == 55){ // bark: furrows and plates, mossy toward the ground
    float ridge = ntex(vec2(uv.x/0.11, uv.y/0.9)).r;
    float plate = ntex(vec2(uv.x/0.31 + 0.4, uv.y/0.42)).g;
    float deep = smoothstep(0.40, 0.62, ridge);
    gAlb = col*(0.50 + 0.65*mix(0.5, deep, near1) + 0.30*mix(0.5, plate, near2))*(0.85 + 0.3*n0);
    float moss = float(p1)/255.0*smoothstep(0.42, 0.62, ntex(vec2(uv.x/0.9, uv.y/1.7)).b + (1.0 - smoothstep(0.0, 7.0, vObj.y))*0.25);
    gAlb = mix(gAlb, vec3(0.045, 0.095, 0.012)*(0.7 + 0.8*ridge), clamp(moss, 0.0, 1.0));
    gRough = 0.93;
    gSlope = vec2((ridge - 0.5)*3.0, (plate - 0.5)*1.0)*near2;
  } else if(mat == 10){ // slate
    float cw = 0.32, ch = 0.24; float row = floor(uv.y/ch); float x = uv.x/cw + mod(row,2.0)*0.5;
    float vis = 1.0 - smoothstep(0.05, 0.18, fp);
    float hv = hash12(vec2(floor(x), row));
    gAlb = col*(0.75 + 0.5*mix(0.5,hv,vis))*(0.85+0.3*n0)*(1.0 - max(joint(x,0.04), joint(uv.y/ch,0.08))*0.4);
    gAlb = mix(gAlb, gAlb*vec3(0.8,0.85,0.6), smoothstep(0.62,0.8,nm));
    gRough = 0.74; gSlope = vec2(0.0, fract(uv.y/ch) < 0.12 ? 0.9 : 0.0)*vis;
  } else if(mat == 12){ // concrete
    vec2 q = uv/vec2(2.8, 1.35);
    float j = max(joint(q.x, 0.006), joint(q.y, 0.012));
    vec2 th = (fract(q*vec2(2.0,1.0)) - 0.5)*vec2(1.4, 1.35);
    float hole = (1.0 - smoothstep(0.025, 0.045, length(th)))*near2;
    float stain = ntex(vec2(uv.x/2.3, uv.y/13.0)).r;
    gAlb = col*(0.86 + 0.26*n0)*(0.93+0.14*hash12(floor(q)))*(1.0 - smoothstep(0.55,0.8,stain)*0.2);
    gAlb *= (1.0 - j*0.35)*(1.0 - hole*0.55)*(0.93+0.14*mix(0.5,n1,near1));
    gRough = 0.78; gSlope = ng(uv/0.55)*0.11*near1;
  } else if(mat == 13){ // painted steel (optionally riveted)
    gAlb = col*(0.9 + 0.2*n0);
    float rust = smoothstep(0.66, 0.84, ntex(uv/2.1+0.4).g)*float(p2)/255.0;
    gAlb = mix(gAlb, vec3(0.16,0.062,0.022)*(0.7+0.6*n1), rust);
    gRough = mix(0.42, 0.85, rust); gMetal = 0.15*(1.0-rust);
    if(p1 == 1){
      vec2 q = fract(uv/0.22) - 0.5;
      float r = length(q)*0.22;
      float riv = (1.0 - smoothstep(0.022, 0.034, r))*(1.0 - smoothstep(0.02,0.07,fp));
      gSlope = -q*riv*5.0; gAlb *= 1.0 + riv*0.25;
    }
  } else if(mat == 14){ // iron / dark metal
    gAlb = col*(0.8+0.4*n0); gMetal = 0.75; gRough = 0.48 + 0.2*n1;
    gSlope = ng(uv/0.7)*0.08*near1;
  } else if(mat == 15 || mat == 16){ // bronze / gold
    float pat = smoothstep(0.52, 0.76, ntex(uv/3.0).r*0.6 + ntex(uv/0.7).g*0.4);
    gAlb = col*(0.85+0.3*n1); gMetal = 0.95; gRough = 0.30 + 0.15*n0;
    if(mat == 15){ gAlb = mix(gAlb, vec3(0.05,0.20,0.15), pat*float(p1)/255.0); gRough = mix(gRough, 0.7, pat*float(p1)/255.0); gMetal = mix(gMetal, 0.2, pat*float(p1)/255.0); }
    gSlope = ng(uv/1.3)*0.05*near2;
  } else if(mat == 17 || mat == 52){ // fabric / striped awnings
    float weave = ntex(uv/0.31).g;
    gAlb = col*(0.82 + 0.3*mix(0.5,weave,near1))*(0.9+0.2*n0);
    if(mat == 52 || p1 == 1){ float st = step(0.5, fract(uv.x/0.9)); gAlb = mix(gAlb, vec3(0.75,0.70,0.58), st); }
    gRough = 0.92; gTrans = 0.35;
    gSlope = ng(uv/0.8)*0.15*near2;
  } else if(mat == 18 || mat == 49){ // asphalt and marked road
    float g = ntex(uv/0.8).g;
    gAlb = col*(0.82+0.36*mix(0.5,g,near1))*(0.85+0.3*nm);
    gRough = 0.68; gSlope = ng(uv/0.5)*0.3*near1;
    if(mat == 49){
      // uv.x: metres from centre line, uv.y: metres along. p1: lane count, p2: style
      float x = uv.x, y = uv.y;
      float lanes = float(max(p1, 2));
      float halfW = lanes*1.75;
      float aw = max(fpw, 0.001);
      float lineW = 0.075;
      float edge = 1.0 - smoothstep(lineW, lineW+aw, abs(abs(x) - (halfW - 0.3)));
      float centre = (1.0 - smoothstep(lineW*0.8, lineW*0.8+aw, abs(abs(x) - 0.14)));
      float lane = 0.0;
      for(float k = 1.0; k < 3.5; k += 1.0){
        if(k*3.5 >= halfW - 1.0) break;
        lane = max(lane, (1.0 - smoothstep(lineW, lineW+aw, abs(abs(x) - k*3.5)))*step(fract(y/9.0), 0.45));
      }
      float worn = 0.75 + 0.25*n1;
      float vis = 1.0 - smoothstep(0.35, 1.6, aw);
      gAlb = mix(gAlb, vec3(0.62,0.62,0.58)*worn, max(edge, lane)*vis);
      gAlb = mix(gAlb, vec3(0.60,0.42,0.04)*worn, centre*vis);
      float track = exp(-sq((fract(abs(x)/3.5) - 0.5)*5.5));
      gAlb *= 1.0 - 0.22*(1.0-track)*near2; gRough = mix(0.72, 0.5, track);
      if((p2 & 1) == 1){
        // self-healing: cracks open, then a shimmering seam draws them closed
        float cell = ntex(uv/11.0).b;
        float crack = 1.0 - smoothstep(0.015, 0.05 + aw*0.1, cell);
        float ph = fract(uTime/11.0 - (uv.y/90.0) + ntex(uv/29.0).r*0.6);
        float open = crack*step(ph, 0.45)*smoothstep(0.0,0.1,ph);
        float front = exp(-sq((ph - 0.52)*13.0));
        gAlb *= 1.0 - open*0.8*near2;
        float shimmer = 0.6 + 0.4*sin(uv.x*9.0 + uv.y*7.0 + uTime*11.0);
        gEmit += vec3(0.15,0.95,1.0)*(crack*front*2.6*shimmer + crack*(1.0-smoothstep(0.52,0.8,ph))*step(0.52,ph)*0.9)*(1.0-smoothstep(0.5,3.0,aw))
               + vec3(0.1,0.7,0.8)*front*0.03*smoothstep(0.5,3.0,aw);
        gAlb = mix(gAlb, vec3(0.16,0.20,0.22), 0.35);
        float strip = 1.0 - smoothstep(0.07, 0.07+aw, abs(abs(x) - (halfW - 0.12)));
        gEmit += vec3(0.1,0.8,1.0)*strip*(1.1 + 0.9*sin(uv.y*0.12 - uTime*5.0))*0.8;
      }
    }
  } else if(mat == 20){ // paving flags / sidewalk
    vec2 q = uv/vec2(0.9, 0.6); q.x += mod(floor(q.y),2.0)*0.5;
    float j = max(joint(q.x, 0.025), joint(q.y, 0.035));
    float vis = 1.0 - smoothstep(0.1, 0.4, fp);
    gAlb = col*(0.85+0.3*mix(0.5,hash12(floor(q)),vis))*(0.88+0.24*n0)*(1.0-j*0.4);
    gRough = 0.8; gSlope = ng(uv/0.5)*0.14*near1;
  } else if(mat == 21){ // lamp / emissive
    float fl = p1 == 1 ? 0.75 + 0.25*sin(uTime*13.0 + vLocal.x*3.0 + vLocal.z*5.0)*sin(uTime*7.7 + vLocal.z*2.0) : 1.0;
    if(p1 == 2) fl = step(0.5, fract(uTime*0.75 + float(p2)/255.0))*1.0 + 0.04;   // aircraft warning blink
    if(p1 == 3) fl = 0.6 + 0.4*sin(uTime*2.0 + float(p2)*0.2 + vLocal.y*0.15);
    if(p1 >= 4 && p1 <= 6){ // traffic lamps: 4 red, 5 amber, 6 green; p2 picks the axis
      float f = fract(uTime/24.0 + (p2 > 0 ? 0.5 : 0.0));
      int state = f < 0.40 ? 6 : (f < 0.46 ? 5 : 4);
      fl = p1 == state ? 1.0 : 0.03;
    }
    if(p1 == 7){ // walk / wait figures for pedestrians (opposite to the road they cross)
      float f = fract(uTime/24.0 + (p2 > 0 ? 0.5 : 0.0));
      fl = f < 0.46 ? 1.0 : (fract(uTime*1.8) < 0.5 && f < 0.5 ? 1.0 : 0.05);
    }
    gAlb = col*0.3; gEmit = col*vColor.a*9.0*fl; gRough = 0.4;
  } else if(mat == 24){ // corrugated sheet
    float w = sin(uv.x*6.2831853/0.16);
    float vis = 1.0 - smoothstep(0.03,0.09,fp);
    float rust = smoothstep(0.55,0.78, ntex(uv/2.7).r)*float(p2)/255.0;
    gAlb = mix(col*(0.85+0.3*n0), vec3(0.18,0.07,0.025), rust); gMetal = 0.5*(1.0-rust); gRough = 0.5;
    gSlope = vec2(cos(uv.x*6.2831853/0.16)*0.8*vis, 0.0);
    gAo = 1.0 - (0.5-0.5*w)*0.25*vis;
  } else if(mat == 25){ // photovoltaic panels
    vec2 q = uv/vec2(1.05, 1.7);
    float frame = max(joint(q.x, 0.05), joint(q.y, 0.032));
    vec2 q2 = uv/0.17; float cell = max(joint(q2.x, 0.05), joint(q2.y, 0.05))*(1.0-smoothstep(0.02,0.08,fp));
    gAlb = mix(vec3(0.008,0.018,0.055), vec3(0.45,0.46,0.48), max(frame, cell*0.35));
    gRough = mix(0.10, 0.4, frame); gMetal = frame*0.7; gSpec = 2.2;
  } else if(mat == 26){ // bone and ivory
    gAlb = col*(0.82+0.3*n0)*(0.9+0.2*mix(0.5,n1,near1));
    float cr = (1.0-smoothstep(0.0,0.05, ntex(uv/0.8).b))*near1; gAlb *= 1.0 - cr*0.3;
    gRough = 0.55; gSlope = ng(uv/0.35)*0.18*near1; gTrans = 0.05;
  } else if(mat == 27){ // painted pottery
    float h = vObj.y;
    gAlb = col*(0.85+0.3*ntex(vec2(uv.x/0.5, uv.y/0.5)).r);
    if(p1 > 0){
      float band = step(0.42, fract(uv.y/0.21))*step(fract(uv.y/0.21), 0.62);
      float zig = step(abs(fract(uv.y/0.21) - 0.5 - (abs(fract(uv.x/0.11)-0.5)-0.25)*0.5), 0.07);
      gAlb = mix(gAlb, vec3(0.055,0.02,0.012), max(band*0.55, zig*0.8)*near2);
    }
    gRough = 0.6; gSlope = ng(uv/0.3)*0.1*near1;
  } else if(mat == 28 || mat == 42){ // rock / mossy stone
    // projected in slice space: rock grain keeps its size on any shape
    vec3 Nl = normalize(mat3(uSliceInv)*Ng);
    vec4 ta = triNoise(vLocal, Nl, 19.0);
    vec4 tn = triNoise(vLocal, Nl, 4.3);
    vec4 tn2 = triNoise(vLocal, Nl, 0.9);
    gAlb = col*(0.62 + 0.76*tn.r)*(0.82 + 0.36*mix(0.5, tn2.g, near2));
    gAlb *= 0.76 + 0.48*ta.r;
    gAlb = mix(gAlb, gAlb*vec3(1.28, 0.9, 0.62), smoothstep(0.52, 0.74, ta.g)*0.85);   // iron staining
    float cr = 1.0 - smoothstep(0.0, 0.08, tn.b); gAlb *= 1.0 - cr*0.38*(1.0 - smoothstep(0.3, 1.4, fpw));
    float bed = vLocal.y/0.85 + tn.g*2.2 + ta.r*1.5;
    float bl = (1.0 - smoothstep(0.04, 0.17, abs(fract(bed) - 0.5)))*(1.0 - smoothstep(0.08, 0.4, fpw))*(1.0 - abs(Nl.y));
    gAlb *= 1.0 - bl*0.26;
    float lich = smoothstep(0.62, 0.78, triNoise(vLocal, Nl, 2.7).g)*smoothstep(0.1, 0.7, Ng.y);
    gAlb = mix(gAlb, vec3(0.24, 0.25, 0.14), lich*0.45);
    gRough = 0.9;
    // relief from the noise gradient on the three projection planes
    vec3 w = pow(abs(Nl), vec3(4.0)); w /= (w.x + w.y + w.z);
    vec3 bmp = rockSlope(vLocal/6.1, w)*0.62 + rockSlope(vLocal/1.7 + 0.19, w)*0.5*near2 + rockSlope(vLocal/0.47 + 0.43, w)*0.36*near1;
    gBump = bmp*mat3(uSliceInv);
    if(mat == 42){
      float moss = smoothstep(0.30, 0.72, Ng.y*0.62 + tn.g*0.75 - 0.14 + cr*0.25 + (tn2.r-0.5)*0.35);
      vec3 mc = mix(vec3(0.032,0.085,0.012), vec3(0.13,0.19,0.035), tn2.g);
      gAlb = mix(gAlb, mc, moss); gRough = mix(gRough, 0.97, moss); gTrans = moss*0.25;
      gSlope += ng(uv/0.13)*0.6*moss*near1;
    }
  } else if(mat == 29){ // snow cap
    gAlb = vec3(0.78,0.81,0.87)*(0.93+0.1*n0); gRough = 0.6; gSlope = ng(uv/1.9)*0.16 + ng(uv/0.3)*0.08*near1;
  } else if(mat == 30){ // hide and fur
    float f = ntex(vec2(uv.x/0.19, uv.y/0.75)).g;
    gAlb = col*(0.62+0.75*mix(0.5,f,near2))*(0.8+0.4*n0); gRough = 0.92;
    gSlope = ng(vec2(uv.x/0.4, uv.y/1.4))*0.5*near2; gTrans = p1 > 0 ? 0.4 : 0.08;
  } else if(mat == 31){ // log ends
    vec2 q = fract(uv) - 0.5; float r = length(uv);
    float ring = 0.5 + 0.5*sin(r*140.0 + ntex(uv/0.6).r*8.0);
    gAlb = col*(0.75 + 0.35*mix(0.5,ring,near1)); gRough = 0.85;
  } else if(mat == 40){ gAlb = col*(0.8+0.4*n0); gRough = 0.95; gSlope = ng(uv/0.6)*0.5*near2;
  } else if(mat == 41){ // loose soil / heaps / grain
    float gr = ntex(uv/0.23).g;
    gAlb = col*(0.7 + 0.6*mix(0.5,gr,near1))*(0.85+0.3*n0); gRough = 0.95;
    gSlope = ng(uv/0.9)*0.7*near2 + ng(uv/0.21)*0.7*near1;
  } else if(mat == 43){ // chrome / brushed alloy
    gAlb = col; gMetal = 0.98; gRough = 0.16 + 0.12*ntex(vec2(uv.x/6.0, uv.y/0.4)).r*float(p1);
  } else if(mat == 44){ // glossy paintwork
    gAlb = col; gRough = 0.22; gMetal = 0.28; gSpec = 1.6;
  } else if(mat == 45){ // dark glazing (vehicles, screens, sheds)
    gAlb = vec3(0.012,0.017,0.024); gRough = 0.05; gMetal = 0.0; gSpec = 3.2;
    gEmit = col*vColor.a*(1.5+2.0*float(p1)/255.0);
  } else if(mat == 51){ // living wall foliage
    float leaf = ntex(uv/0.9).b; float leaf2 = ntex(uv/0.29+0.3).g;
    float sway = ntex(uv/3.0 + vec2(uTime*0.012, 0.0)).r;
    gAlb = mix(vec3(0.028,0.075,0.016), vec3(0.14,0.25,0.05), leaf*0.55+leaf2*0.45)*(0.75+0.5*sway);
    vec2 fc = uv*7.0, fid = floor(fc), ff = fract(fc) - 0.5 - (hash22(fid) - 0.5)*0.5;
    gAlb = mix(gAlb, mix(vec3(0.42,0.10,0.20), vec3(0.55,0.42,0.16), step(0.5, hash12(fid + 7.0))), step(0.91, hash12(fid))*(1.0 - smoothstep(0.17, 0.30, length(ff)))*near1);
    gRough = 0.88; gTrans = 0.4; gSlope = ng(uv/0.7)*1.2*near2 + ng(uv/0.2)*0.9*near1; gAo = 0.6+0.4*leaf;
  }
`;

// ── family 1: curtain walls and windows ──────────────────────────────────
export const GLSL_INTERIOR = /* glsl */ `
// Parallax-correct office / apartment rooms behind the glass.
// q: metres on the facade, rd: view ray in facade space (x along, y up, z inward > 0)
vec3 interiorRoom(vec2 q, vec3 rd, float floorH, float roomW, float seed, float residential, out float litOut){
  vec2 cell = vec2(floor(q.x/roomW), floor(q.y/floorH));
  float h1 = hash12(cell + seed*13.1), h2 = hash12(cell*1.7 + seed*5.7 + 3.0), h3 = hash12(cell*2.3 + 11.0 + seed);
  float floorLit = hash12(vec2(cell.y, seed*7.0));
  float lit = step(h1, mix(0.58, 0.40, residential))*0.8 + step(floorLit, 0.30)*0.35;
  lit = clamp(lit, 0.0, 1.0);
  litOut = lit;
  vec3 o = vec3(mod(q.x, roomW), mod(q.y, floorH), 0.0);
  float depth = mix(8.5, 5.5, residential);
  float tx = rd.x > 0.0 ? (roomW - o.x)/rd.x : -o.x/(rd.x - 1e-5);
  float ty = rd.y > 0.0 ? (floorH - o.y)/rd.y : -o.y/(rd.y - 1e-5);
  float tz = (depth - o.z)/max(rd.z, 1e-4);
  float t = min(tz, min(tx, ty));
  vec3 hit = o + rd*t;
  vec3 lamp = mix(vec3(0.95,0.93,0.86), vec3(1.0,0.70,0.40), max(step(0.72, h2), residential*step(0.3,h2)));
  vec3 amb = mix(vec3(0.055,0.065,0.085), lamp*0.60, lit);
  vec3 c;
  if(t == ty && rd.y > 0.0){       // ceiling with luminaires
    vec2 g = fract(vec2(hit.x/1.8, hit.z/2.4)) - 0.5;
    float lum = step(abs(g.x), 0.30)*step(abs(g.y), 0.09);
    c = vec3(0.55,0.55,0.53)*amb + lamp*lum*lit*2.6;
  } else if(t == ty){              // floor
    c = mix(vec3(0.10,0.11,0.13), vec3(0.22,0.14,0.08), max(residential, step(0.7,h3)))*amb*(0.9+0.2*ntex(hit.xz*0.7).g);
  } else if(t == tz){              // back wall: doors, shelves, art
    vec3 wallC = mix(vec3(0.55,0.54,0.50), mix(vec3(0.16,0.30,0.36), vec3(0.50,0.24,0.14), step(0.5,h3)), step(0.74, h2));
    c = wallC*amb;
    float door = step(abs(hit.x - roomW*(0.25+0.5*h3)), 0.55)*step(hit.y, 2.3);
    c = mix(c, vec3(0.13,0.09,0.06)*amb, door);
    float shelf = step(abs(hit.x - roomW*(0.75-0.4*h1)), 0.9)*step(0.6, hit.y)*step(hit.y, 2.0);
    c = mix(c, c*(0.35 + 0.9*hash12(floor(vec2(hit.x*7.0, hit.y*3.2)))), shelf);
  } else {
    c = vec3(0.48,0.46,0.42)*amb*0.8;
  }
  float tBest = t;
  // two rows of furniture and people as depth planes
  for(int k=0;k<2;k++){
    float zp = k == 0 ? 2.1 : 4.6;
    float tp = zp/max(rd.z, 1e-4);
    if(tp >= tBest) continue;
    vec3 hp = o + rd*tp;
    if(hp.x < 0.05 || hp.x > roomW-0.05 || hp.y < 0.0 || hp.y > floorH) continue;
    float deskPitch = 1.9;
    float idx = floor(hp.x/deskPitch);
    float dx = mod(hp.x, deskPitch) - deskPitch*0.5;
    float hd = hash12(vec2(idx, float(k)) + cell*3.1);
    float desk = step(abs(dx), 0.72)*step(0.70, hp.y)*step(hp.y, 0.78) + step(abs(abs(dx)-0.66), 0.035)*step(hp.y, 0.74);
    float monitor = step(abs(dx - (hd-0.5)*0.4), 0.30)*step(0.92, hp.y)*step(hp.y, 1.30)*(1.0-residential);
    float stand = step(abs(dx - (hd-0.5)*0.4), 0.03)*step(0.78, hp.y)*step(hp.y, 0.93);
    float px = dx - 0.1 - (hd-0.5)*0.55 + sin(uTime*0.7 + hd*40.0)*0.025;
    float standing = step(0.86, hd);
    float headY = standing > 0.5 ? 1.66 : 1.24 + sin(uTime*1.3+hd*9.0)*0.012;
    float head = 1.0 - smoothstep(0.105, 0.125, length(vec2(px, hp.y - headY)));
    float torso = step(abs(px), 0.21 - max(hp.y - (headY-0.22), 0.0)*0.7)*step(standing > 0.5 ? 0.85 : 0.55, hp.y)*step(hp.y, headY - 0.12);
    float legs = standing*step(abs(abs(px)-0.09), 0.07)*step(hp.y, 0.85);
    float person = max(head, max(torso, legs))*step(hd, 0.93)*step(0.18, hash12(vec2(idx+7.0, float(k))+cell));
    if(person > 0.4){
      vec3 shirt = mix(vec3(0.05,0.06,0.09), vec3(0.45,0.46,0.50), hash11(hd*91.0));
      if(hd > 0.75) shirt = vec3(0.34,0.06,0.05);
      c = (head > 0.4 ? mix(vec3(0.38,0.20,0.12), vec3(0.14,0.07,0.04), step(hp.y, headY-0.02) < 0.5 ? 1.0 : 0.0) : shirt)*(amb+0.1);
      tBest = tp;
    } else if(monitor > 0.5){
      float scr = step(abs(dx - (hd-0.5)*0.4), 0.27)*step(0.95, hp.y)*step(hp.y, 1.27);
      float ui = step(0.5, hash12(floor(vec2(hp.x*22.0, hp.y*26.0))));
      c = mix(vec3(0.02), mix(vec3(0.20,0.42,0.75), vec3(0.75,0.85,0.95), ui)*(0.4+0.8*lit), scr);
      tBest = tp;
    } else if(desk > 0.5 || stand > 0.5){
      c = mix(vec3(0.42,0.34,0.24), vec3(0.14), step(0.5,h2))*(amb+0.05); tBest = tp;
    }
  }
  // blinds drawn part-way
  float bh = hash12(cell*5.1+seed);
  if(bh > 0.62){
    float drop = floorH - (bh-0.62)*2.6*floorH*0.55;
    if(o.y > drop){ float sl = 0.82 + 0.18*step(0.5, fract(o.y*9.0)); c = vec3(0.50,0.48,0.43)*(0.16 + lit*0.5)*sl; }
  }
  return c;
}
`;

const FS_GLASS = /* glsl */ `
  float n0 = ntex(uv/5.3).r;
  if(mat == 11){
    // p1: style (0..7), p2: building seed.  uv.x along facade, uv.y metres above base
    int style = p1 % 8;
    float floorH = style == 5 ? 3.25 : 3.9;
    float bay = style == 1 ? 1.2 : (style == 4 ? 2.4 : (style == 5 ? 2.1 : 1.5));
    float residential = style == 5 ? 1.0 : 0.0;
    float vis = 1.0 - smoothstep(0.16, 0.65, fp);
    float fy = mod(uv.y, floorH);
    float mw = style == 4 ? 0.14 : 0.065;
    float mull = gridLine(uv.x/bay, mw/bay);
    float trans = max(gridLine(uv.y/floorH, 0.09/floorH), gridLine((uv.y - 0.95)/floorH, 0.06/floorH));
    float spandrel = 1.0 - smoothstep(0.92 - fp, 0.92 + fp, fy);
    spandrel = mix(spandrel, 0.92/floorH, smoothstep(floorH*0.2, floorH*0.6, fp));
    vec3 tint = col;
    float seed = float(p2);
    // view ray in facade space
    vec3 Tn = normalize(T - Ng*dot(T,Ng));
    vec3 Un = normalize(B - Ng*dot(B,Ng));
    vec3 rd = vec3(dot(-Vd, Tn), dot(-Vd, Un), max(dot(-Vd, -Ng), 0.02));
    float lit = 0.0;
    vec3 room = interiorRoom(vec2(uv.x + seed*3.0, uv.y), rd, floorH, bay*4.0, seed, residential, lit);
    // averaged look when rooms are smaller than a pixel
    vec2 cell = vec2(floor((uv.x + seed*3.0)/(bay*4.0)), floor(uv.y/floorH));
    float h1 = hash12(cell + seed*13.1);
    float fl = hash12(vec2(cell.y, seed*7.0));
    float al = clamp(step(h1, 0.55)*0.8 + step(fl, 0.30)*0.35, 0.0, 1.0);
    al = mix(al, 0.50, smoothstep(2.0, 9.0, fp));
    vec3 farRoom = mix(vec3(0.016,0.022,0.032), vec3(0.34,0.28,0.18), al);
    room = mix(farRoom, room, 1.0 - smoothstep(0.10, 0.42, fp));
    float NoV = NoVg;
    float F = 0.10 + 0.90*pow(max(1.0-NoV, 0.0), 4.0);
    // each pane sits a hair out of true, which breaks the reflection like real glazing
    vec2 pane = vec2(floor(uv.x/bay), floor(uv.y/floorH));
    vec2 tilt = (hash22(pane + seed) - 0.5)*0.022*vis + ng(uv/17.0)*0.008;
    vec3 Nn = normalize(Ng + Tn*tilt.x + Un*tilt.y);
    vec3 R = reflect(-Vd, Nn);
    vec3 refl = textureLod(uEnvMap, R, 0.4).rgb;
    vec3 skyR = skyBase(R);
    refl = mix(refl, skyR, smoothstep(0.05, 0.4, R.y));
    float sh = sunShadow(vWorld, Ng)*helixShadow(vWorld);
    float gl = pow(max(dot(R, uSunDir), 0.0), 420.0);
    vec3 glass = room*tint*1.5*(1.0-F) + refl*mix(vec3(1.0), tint*1.6, 0.35)*F*1.15 + uSunColor*gl*sh*2.2;
    // spandrel panels and framing
    vec3 spanC = tint*0.18 + vec3(0.016);
    if(style == 2) spanC = vec3(0.34,0.35,0.36);
    if(style == 5) spanC = vec3(0.45,0.40,0.33);
    vec3 amb = ambientLight(Ng);
    vec3 sunD = uSunColor*max(dot(Ng,uSunDir),0.0)*sh;
    vec3 spanLit = spanC*(amb + sunD) + refl*F*0.55;
    vec3 c = mix(glass, spanLit, spandrel);
    float frame = max(mull, trans);
    vec3 frameC = (style == 4 ? vec3(0.025,0.026,0.03) : (style == 3 ? vec3(0.30,0.19,0.07) : vec3(0.36,0.38,0.40)));
    c = mix(c, frameC*(amb + sunD*1.1) + refl*F*0.25, frame);
    c = applyAtmosphere(c, vWorld);
#ifdef GLASS_SEE
    float seeK = 1.0 - smoothstep(55.0, 120.0, length(cameraPosition - vWorld));
    float a = mix(1.0, clamp(F*0.9 + 0.14 + max(frame, spandrel), 0.0, 1.0), seeK);
    vec3 thin = mix(c, (refl*F*1.15 + uSunColor*gl*sh*2.2 + tint*0.05)/max(a,0.001), seeK*(1.0-max(frame,spandrel)));
    outColor = vec4(thin, a);
#else
    outColor = vec4(c, 1.0);
#endif
    return;
  } else if(mat == 22){
    // small windows: p1 = cols*16 + rows, p2 = seed; uv in 0..1 across the opening
    float cols = float(p1/16), rows = float(p1 - (p1/16)*16);
    vec2 q = clamp(uv, 0.0, 1.0);
    vec2 fq = fwidth(uv);
    float fr = max(max(1.0-smoothstep(0.05, 0.05+fq.x, q.x), smoothstep(0.95-fq.x, 0.95, q.x)), max(1.0-smoothstep(0.04, 0.04+fq.y, q.y), smoothstep(0.96-fq.y, 0.96, q.y)));
    float bars = max(gridLine(q.x*max(cols,1.0), 0.07), gridLine(q.y*max(rows,1.0), 0.07));
    float h = hash12(vec2(float(p2), floor(vLocal.x*0.11 + vLocal.z*0.13)) + floor(vLocal.y*0.31));
    float lit = step(h, vColor.a);
    float flick = 1.0;
    vec3 warm = vec3(1.0,0.55,0.20)*(0.55 + 0.9*hash11(h*37.0))*flick;
    float curtain = smoothstep(0.35, 0.65, ntex(q*vec2(1.7,0.6) + h*9.0).r);
    vec3 R = reflect(-Vd, Ng);
    float F = 0.06 + 0.94*pow(max(1.0-NoVg, 0.0), 5.0);
    vec3 glass = textureLod(uEnvMap, R, 0.5).rgb*F*1.4 + vec3(0.006,0.008,0.012);
    glass += warm*lit*mix(0.55, 1.5, curtain)*(1.0 - q.y*0.35);
    vec3 frameC = col*(ambientLight(Ng) + uSunColor*max(dot(Ng,uSunDir),0.0)*sunShadow(vWorld, Ng));
    vec3 c = mix(glass, frameC, clamp(max(fr, bars), 0.0, 1.0));
    c = applyAtmosphere(c, vWorld);
    outColor = vec4(c, 1.0);
    return;
  }
`;

// ── family 2: signs, murals, lattices, living and luminous matter ────────
const FS_SPECIAL = /* glsl */ `
  float n0 = ntex(uv/5.3).r, n1 = ntex(uv/0.9 + 0.37).g;
  if(mat == 32 || mat == 48){
    // painted signs / murals from the atlas. uv are atlas coordinates
    vec4 t = texture(uAtlas, uv);
    if(t.a < 0.35) discard;
    vec3 tc = t.rgb;
    float lit = float(p1)/255.0;
    float wear = float(p2)/255.0;
    float w = ntex(uv*37.0).r;
    gAlb = mix(tc, tc*0.45 + col*0.35, smoothstep(0.48,0.74, w)*wear)*mix(vec3(1.0), col*1.6, 0.0);
    gEmit = tc*tc*lit*3.2;
    gRough = 0.7;
    gSlope = ng(uv*140.0)*0.12*near2;
    if(wear > 0.8) gAlb = mix(col, gAlb, smoothstep(0.2, 0.9, dot(tc, vec3(0.5)) + 0.25));
  } else if(mat == 33){
    // animated LED billboard: uv is 0..1 over the screen; p1 selects the programme
    float slot = floor(uTime/3.6 + float(p1)*0.37);
    float pick = mod(float(p1) + slot, 8.0);
    float ft = fract(uTime/3.6 + float(p1)*0.37);
    vec2 base = vec2(mod(pick, 4.0)*0.25, 0.75 + floor(pick/4.0)*0.125);
    vec2 q = uv;
    float wipe = smoothstep(0.0, 0.12, ft);
    q.x += (1.0 - wipe)*0.4;
    q = clamp(q, 0.002, 0.998);
    vec3 tc = textureGrad(uAtlas, base + q*vec2(0.25, 0.125), dFdx(uv)*vec2(0.25,0.125), dFdy(uv)*vec2(0.25,0.125)).rgb;
    vec2 led = uv*vec2(float(p2)*4.0, float(p2)*2.0);
    float vis = 1.0 - smoothstep(0.25, 0.8, length(fwidth(led)));
    float dot_ = 1.0 - smoothstep(0.30, 0.48, length(fract(led)-0.5));
    tc *= mix(1.0, dot_*2.1, vis);
    tc *= wipe*0.6 + 0.4;
    tc += vec3(0.6,0.8,1.0)*smoothstep(0.05,0.0,abs(uv.x - fract(ft*1.7)*1.8 + 0.3))*0.18;
    gAlb = vec3(0.015); gEmit = tc*2.6; gRough = 0.25;
  } else if(mat == 23){
    // stained glass lit from within
    vec2 q = uv*vec2(3.4, 3.0);
    vec2 i = floor(q); float d1 = 9.0, d2 = 9.0; vec2 mc = i;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c = i+vec2(x,y); vec2 o = c + hash22(c)*0.8+0.1; float d = length(q-o); if(d<d1){ d2=d1; d1=d; mc=c; } else if(d<d2) d2=d; }
    float lead = 1.0 - smoothstep(0.04, 0.10, d2-d1);
    float h = hash12(mc);
    vec3 g = h < 0.28 ? vec3(0.02,0.08,0.55) : h < 0.52 ? vec3(0.60,0.025,0.02) : h < 0.70 ? vec3(0.75,0.45,0.03) : h < 0.85 ? vec3(0.03,0.32,0.10) : vec3(0.30,0.05,0.40);
    float vis = 1.0 - smoothstep(0.12, 0.5, fp);
    g = mix(vec3(0.22,0.12,0.20), g, vis);
    float mull = max(gridLine(uv.x/0.62, 0.09), gridLine(uv.y/1.5, 0.05));
    float fl = 0.85 + 0.15*sin(uTime*2.3 + uv.y*0.4);
    gAlb = g*0.15; gRough = 0.15;
    gEmit = g*(1.0 - lead*vis*0.92)*(1.0-mull)*float(p1)/255.0*5.0*fl;
    gSlope = ng(uv/0.5)*0.25*near2;
  } else if(mat == 34 || mat == 35){
    // nanostructured surface: seamless from afar, lattice inside lattice up close
    float t = uTime*0.12;
    vec3 P3 = vLocal;
    float NoV = NoVg;
    float dist = length(cameraPosition - vWorld);
    vec3 irid;
    float film = ntex(uv/53.0 + t*0.02).r*2.2 + ntex(uv/9.0).g*0.45;
    float ph = (1.0-NoV)*1.9 + film + P3.y*0.0035;
    irid = 0.52 + 0.48*cos(6.2831853*(ph + vec3(0.0, 0.34, 0.67)));
    float acc = 0.0; float glow = 0.0; float cavity = 1.0; vec2 slope = vec2(0.0);
    // nearer than a few hundred metres the white skin opens into its truss
    float resolve = mat == 34 ? 1.0 - smoothstep(110.0, 460.0, dist) : 0.0;
    float opened = 0.0;
    float scales[5] = float[5](14.0, 3.2, 0.72, 0.16, 0.036);
    for(int k=0;k<5;k++){
      float sc = scales[k];
      float vis = 1.0 - smoothstep(sc*0.055, sc*0.22, fpw);
      if(vis <= 0.0) continue;
      vec2 q = uv/sc + vec2(float(k)*0.37, t*(k%2==0?0.09:-0.11)*float(k)*0.4);
      // triangular truss cells
      vec3 tri = vec3(q.x*1.1547, q.x*0.57735 + q.y, -q.x*0.57735 + q.y);
      vec3 d = abs(fract(tri) - 0.5);
      float m = max(d.x, max(d.y, d.z));
      float w = mat == 34 ? 0.045 : 0.06;
      float line = smoothstep(0.5-w-fp/sc, 0.5-w+fp/sc*0.5, m);
      float node = 1.0 - smoothstep(0.08, 0.16, length(fract(q*vec2(1.0,0.866)) - 0.5));
      float hole = (1.0 - line)*vis;
      cavity *= 1.0 - hole*(mat == 34 ? 0.10 : 0.22);
      if(k < 3) opened = max(opened, hole*(k == 0 ? 1.0 : (k == 1 ? 0.7 : 0.45))*(1.0 - acc));
      acc = max(acc, line*vis);
      float pulse = pow(0.5+0.5*sin(uTime*1.4 - q.x*0.9 - q.y*0.6 + float(k)*2.0 + hash12(floor(q))*2.0), 10.0);
      glow += line*pulse*vis*(mat == 34 ? 0.22 : 0.42);
      slope += vec2(d.x - d.z, d.y - 0.25)*line*vis*0.35;
    }
    if(mat == 34){
      gAlb = vec3(0.82,0.84,0.86)*cavity + vec3(0.1)*acc;
      gAlb = mix(gAlb, gAlb*irid*1.4, 0.07);
      gMetal = 0.15; gRough = 0.14; gSpec = 2.0;
      gEmit = vec3(0.75,0.90,1.0)*(glow*1.4 + 0.045) + irid*pow(max(1.0-NoV, 0.0), 3.0)*0.10;
      float gap = opened*resolve;
      gAlb = mix(gAlb, vec3(0.05,0.10,0.17), gap*0.82);
      gEmit += vec3(0.10,0.30,0.55)*gap*(0.18 + 0.22*sin(uv.y*0.21 - uTime*1.7)*sin(uv.y*0.067 - uTime*0.9)) + vec3(0.8,0.92,1.0)*acc*resolve*0.14;
      gMetal = mix(gMetal, 0.6, gap);
    } else {
      vec3 base = mix(col, irid*0.85, 0.44);
      gAlb = base*cavity + acc*vec3(0.35,0.40,0.45);
      gMetal = 0.72; gRough = 0.20 + 0.15*n0;
      gEmit = irid*pow(max(1.0-NoV, 0.0), 2.0)*0.16 + vec3(0.2,0.9,1.0)*glow*1.05;
      // glowing structural seams
      float seamY = gridLine(uv.y/17.0 + ntex(uv/71.0).r*0.8, 0.012);
      float flow = 0.6 + 0.4*sin(uv.x*0.17 - uTime*2.2);
      gEmit += mix(vec3(0.1,0.85,1.0), vec3(0.8,0.35,1.0), ntex(uv/97.0).g)*seamY*flow*1.7*float(p1 > 0);
      // silver nanobot rivers in shallow channels
      if(p2 > 0){
        float ch = ntex(vec2(uv.x/13.0, uv.y/47.0)).r;
        float river = 1.0 - smoothstep(0.018, 0.055, abs(ch - 0.5));
        vec2 cell = floor(vec2(uv.x*9.0, uv.y*9.0 + uTime*34.0));
        float bot = step(0.62, hash12(cell))*(1.0 - smoothstep(0.03, 0.13, fpw));
        gAlb = mix(gAlb, vec3(0.78,0.80,0.84), river);
        gMetal = mix(gMetal, 0.98, river); gRough = mix(gRough, 0.08, river);
        gEmit += vec3(0.8,0.9,1.0)*river*(bot*1.1 + 0.08 + 0.12*sin(uv.y*0.7+uTime*5.0));
        gSlope += vec2((ch-0.5)*22.0, 0.0)*river*near2;
      }
    }
    gSlope += slope + ng(uv/11.0)*0.07;
  } else if(mat == 36){
    // grown living structure: ridged bio-material with glowing sap veins
    float r = ntex(vec2(uv.x/0.9, uv.y/5.0)).r, r2 = ntex(uv/2.3).g;
    float vein = 1.0 - smoothstep(0.0, 0.06 + fp*0.02, abs(ntex(vec2(uv.x/5.5, uv.y/14.0) + ntex(uv/9.0).g*0.2).r - 0.5));
    float pulse = 0.55 + 0.45*sin(uTime*1.7 - uv.y*0.25);
    gAlb = col*(0.62 + 0.7*r)*(0.85 + 0.3*r2);
    gAlb = mix(gAlb, vec3(0.05,0.14,0.03), smoothstep(0.58,0.75, ntex(uv/6.0).r));
    gRough = 0.6; gTrans = 0.18;
    gEmit = vec3(0.20,1.0,0.55)*vein*pulse*vColor.a*3.0;
    gSlope = ng(vec2(uv.x/0.8, uv.y/4.0))*0.9 + ng(uv/0.3)*0.35*near1;
  } else if(mat == 37){
    // living solar glass: hexagonal photovoltaic cells, rooms glowing behind
    vec2 q = uv/vec2(1.6, 1.6);
    vec2 r_ = vec2(1.0, 1.7320508); vec2 hh = r_*0.5;
    vec2 a_ = mod(q, r_)-hh, b_ = mod(q-hh, r_)-hh;
    vec2 gv = dot(a_,a_) < dot(b_,b_) ? a_ : b_; vec2 hid = q - gv;
    float edge = 0.5 - max(abs(gv.x), dot(abs(gv), normalize(vec2(1.0,1.7320508))));
    float vis = 1.0 - smoothstep(0.25, 0.8, fp);
    float rim = (1.0 - smoothstep(0.02, 0.05, edge))*vis;
    float floorLine = gridLine(uv.y/4.2, 0.09);
    float h = hash12(floor(hid*5.0));
    float room = step(0.55, hash12(vec2(floor(uv.x/3.2), floor(uv.y/4.2))));
    vec3 irid = 0.5 + 0.5*cos(6.2831853*((1.0-NoVg)*1.2 + h*0.15 + uv.y*0.004 + vec3(0.0,0.33,0.67)));
    gAlb = mix(col*0.35 + irid*0.10, vec3(0.65,0.68,0.70), max(rim, floorLine));
    gRough = mix(0.06, 0.35, max(rim,floorLine)); gMetal = mix(0.65, 0.4, max(rim,floorLine)); gSpec = 2.0;
    gEmit = vec3(0.75,0.92,0.85)*room*0.35*(1.0-rim)*(1.0-floorLine)*(0.4+0.6*step(0.3,h));
    float ripple = pow(0.5+0.5*sin(length(hid - vec2(3.0, uTime*2.2))*0.35 - uTime*1.6), 12.0);
    gEmit += vec3(0.15,0.85,0.9)*(rim*ripple*1.5 + floorLine*0.25);
    gSlope = gv*0.05*vis + (hash22(floor(hid*3.0))-0.5)*0.05;
  } else if(mat == 38){
    // programmable matter: scales that shift colour, open and close, while a
    // re-forming front climbs the skin
    vec2 q = uv/vec2(1.6, 1.4);
    float row = floor(q.y);
    q.x += mod(row, 2.0)*0.5;
    vec2 id = floor(q); vec2 f = fract(q) - 0.5;
    float vis = 1.0 - smoothstep(0.35, 1.1, fp);
    float sweep = uv.y*0.0115 - uTime*0.045 + sin(uv.x*0.045 + uv.y*0.021)*0.33 + (ntex(uv/97.0 + vec2(uTime*0.006, -uTime*0.009)).r - 0.5)*0.85;
    vec3 pal = 0.50 + 0.42*cos(6.2831853*(sweep + vec3(0.05,0.38,0.62)));
    vec3 base = mix(col*0.42, pal*0.50, 0.52);
    float cluster = ntex(id*0.017 + vec2(uTime*0.017, uTime*0.006)).g + 0.15*sin(uTime*0.8 + id.y*0.35 + id.x*0.2);
    float op = smoothstep(0.58, 0.72, cluster);
    float iris = max(abs(f.x), abs(f.y));
    float open_ = (1.0 - smoothstep(op*0.46 - fp, op*0.46 + fp, iris))*step(0.02, op)*vis;
    float seam = max(gridLine(q.x, 0.045), gridLine(q.y, 0.045))*vis;
    float lip = smoothstep(0.035, 0.0, abs(iris - op*0.46))*step(0.05, op)*vis;
    float floorLine = gridLine(uv.y/4.2, 0.075)*(1.0 - smoothstep(0.8, 2.6, fp));
    float front = fract(uv.y/92.0 - uTime*0.085 + sin(uv.x*0.055)*0.09);
    float fr = exp(-pow((front - 0.5)*24.0, 2.0));
    gAlb = mix(base*(0.80+0.40*hash12(id)*vis), vec3(0.02,0.032,0.045), open_);
    gAlb = mix(gAlb, vec3(0.74,0.77,0.80), max(floorLine*0.8, seam*0.25));
    gRough = mix(0.13, 0.05, open_); gMetal = mix(0.70, 0.0, open_); gSpec = 1.5;
    gEmit = vec3(1.0,0.80,0.52)*open_*(0.30+0.55*step(0.4,hash12(id+3.0))) + pal*(lip*1.5) + vec3(0.25,0.85,1.0)*fr*(0.12 + seam*2.4 + floorLine*1.2);
    gSlope = f*(1.0 - open_)*0.42*vis + f*lip*1.5 + (hash22(id) - 0.5)*0.07*vis + vec2(0.0, fr*(front - 0.5)*6.0);
  } else if(mat == 39){
    // glacier ice
    vec4 t1 = triNoise(vLocal, normalize(vN), 31.0), t2 = triNoise(vLocal, normalize(vN), 6.0);
    // broken faces: fluted vertically, cracked, and layered with old dirt
    float wall = 1.0 - smoothstep(0.45, 0.82, abs(Ng.y));
    // projected from two fixed planes: a frame that turned with the normal would smear
    float wx = pow(abs(vN.x), 4.0), wz = pow(abs(vN.z), 4.0), ws = max(wx + wz, 1e-4); wx /= ws; wz /= ws;
    float wy = vLocal.y + t1.r*4.0;
    vec2 ux = vec2(vLocal.z, wy), uz = vec2(vLocal.x + 37.0, wy);
    float flute = ntex(vec2(ux.x/3.1, ux.y/23.0)).r*wx + ntex(vec2(uz.x/3.1, uz.y/23.0)).r*wz;
    float crack = ntex(vec2(ux.x/7.0 + 0.31, ux.y/17.0)).a*wx + ntex(vec2(uz.x/7.0 + 0.31, uz.y/17.0)).a*wz;
    float layer = ntex(vec2(ux.x/130.0, ux.y/9.0)).r*wx + ntex(vec2(uz.x/130.0, uz.y/9.0)).r*wz;
    float deepTop = smoothstep(0.42, 0.78, 1.0 - t1.r + (t2.r-0.5)*0.55);
    float deepWall = clamp(smoothstep(0.46, 0.72, flute)*0.85 + smoothstep(0.70, 0.88, crack), 0.0, 1.0);
    float deep = mix(deepTop, deepWall, wall);
    vec3 blue = vec3(0.045,0.28,0.50), pale = vec3(0.62,0.76,0.84);
    float band = ntex(vec2((vLocal.y + t1.r*7.0)/6.0, 0.41)).g;
    gAlb = mix(pale, blue, deep*0.8)*(0.82+0.36*band)*(0.92+0.16*t2.g);
    float dirtLine = smoothstep(0.60, 0.68, layer)*wall;
    gAlb = mix(gAlb, vec3(0.19,0.17,0.15), dirtLine*(0.35+0.5*t2.r));
    float snow = smoothstep(0.55, 0.85, Ng.y + (t2.r-0.5)*0.5);
    gAlb = mix(gAlb, vec3(0.80,0.83,0.89), snow);
    // vertex colour tints crevasse walls blue and moraine stripes grey
    vec3 iceTint = clamp(col/vec3(0.578,0.716,0.807), 0.0, 1.15);
    gAlb *= iceTint;
    gRough = mix(mix(0.12, 0.42, wall), 0.65, snow);
    gEmit = blue*0.10*(1.0-snow)*(0.5+deep)*clamp(iceTint.b*2.0, 0.0, 1.0);
    gTrans = 0.25;
    gSlope = mix(ng(uv/7.0)*0.55, (ng(vec2(ux.x/3.1, ux.y/23.0))*wx + ng(vec2(uz.x/3.1, uz.y/23.0))*wz)*vec2(0.9,0.25), wall) + ng(uv/1.1)*0.22*near2;
  } else if(mat == 40){
    // flowing lava: crust plates over incandescent cracks. uv.y runs downhill
    vec2 q = vec2(uv.x, uv.y - uTime*1.35);
    float warp = ntex(q/17.0).r;
    float crack = ntex(q/vec2(7.0, 9.0) + warp*0.18).b;
    float hot = 1.0 - smoothstep(0.02, 0.30, crack);
    float flow = ntex(vec2(q.x/4.0, q.y/23.0)).g;
    float centre = 1.0 - smoothstep(0.4, 1.0, abs(float(p1)/255.0 - 0.5)*0.0);
    float core = smoothstep(0.50, 0.80, flow);
    vec3 e = mix(vec3(0.9,0.07,0.004), vec3(1.6,0.55,0.03), core);
    gAlb = mix(vec3(0.028,0.017,0.014), vec3(0.09,0.025,0.01), hot)*(0.7+0.6*ntex(q/1.7).g);
    gEmit = e*(hot*2.8 + core*core*1.6)*vColor.a*(0.9+0.1*sin(uTime*3.0+uv.y));
    gRough = 0.7; gSlope = ng(q/3.0)*0.9;
  } else if(mat == 46){
    // matter that is only light
    float flick = 0.90 + 0.10*sin(uTime*2.2 + uv.y*0.12 + uv.x*0.2);
    float grain = ntex(uv/23.0 + vec2(uTime*0.06, -uTime*0.03)).r;
    gAlb = vec3(0.0); gRough = 1.0;
    gEmit = col*(2.2 + grain*2.6 + pow(max(1.0-NoVg, 0.0), 2.0)*1.8)*flick*(0.35 + vColor.a*2.0);
    outColor = vec4(applyAtmosphere(gEmit, vWorld), 1.0);
    return;
  } else if(mat == 47){
    // real tesserae: uv metres on the floor, p1/p2 pick the design cell in the atlas
    float ts = 0.024;
    vec2 q = uv/ts;
    vec2 j = (vec2(ntex(q/97.0).r, ntex(q/97.0+0.3).g)-0.5)*0.35;
    vec2 id = floor(q + j);
    vec2 f = fract(q + j) - 0.5;
    float sizeM = float(p2)*0.1;
    vec2 d = (id + 0.5)*ts/sizeM;
    vec2 base = vec2(mod(float(p1), 4.0)*0.25, 0.375 + floor(float(p1)/4.0)*0.125);
    vec2 au = base + fract(d)*vec2(0.25, 0.125);
    vec3 tc = textureGrad(uAtlas, au, dFdx(uv)/sizeM*vec2(0.25,0.125), dFdy(uv)/sizeM*vec2(0.25,0.125)).rgb;
    float vis = 1.0 - smoothstep(0.008, 0.03, fp);
    float grout = max(smoothstep(0.36, 0.46, abs(f.x)), smoothstep(0.36, 0.46, abs(f.y)))*vis;
    float h = hash12(id);
    gAlb = tc*(0.86 + 0.28*mix(0.5,h,vis));
    gAlb = mix(gAlb, vec3(0.22,0.19,0.15), grout);
    gRough = mix(0.34, 0.9, grout);
    gSlope = ((hash22(id)-0.5)*0.35 + f*smoothstep(0.25,0.45,max(abs(f.x),abs(f.y)))*1.4)*vis;
  } else if(mat == 50){
    // safety netting
    vec2 q = uv/0.16;
    float w = length(fwidth(q));
    float l = max(gridLine(q.x, 0.20), gridLine(q.y, 0.20));
    float a = mix(l, 0.38, smoothstep(0.4, 1.2, w));
    if(ign(gl_FragCoord.xy + 3.0) > a) discard;
    gAlb = col; gRough = 0.9; gTrans = 0.6;
  } else if(mat == 53){
    // seamless future shell with hair-fine light seams
    vec2 q = uv/vec2(3.6, 2.4);
    q.x += mod(floor(q.y),2.0)*0.5;
    float seam = max(gridLine(q.x, 0.012), gridLine(q.y, 0.018));
    float pulse = 0.55+0.45*sin(uTime*1.5 + uv.y*0.12 + floor(q.x)*1.3);
    gAlb = col*(0.92+0.16*n0); gRough = 0.24; gMetal = 0.35;
    gEmit = vec3(0.15,0.85,1.0)*seam*pulse*vColor.a*3.0;
    gAlb = mix(gAlb, vec3(0.05,0.07,0.09), seam*0.6);
    gSlope = ng(uv/9.0)*0.05;
  } else if(mat == 54){
    // glassy future strata
    float v = 1.0 - smoothstep(0.0, 0.045, abs(ntex(uv/vec2(19.0,9.0) + ntex(uv/7.0).g*0.2).r - 0.5));
    float pulse = 0.5+0.5*sin(uTime*1.1 + uv.x*0.09 + uv.y*0.4);
    gAlb = col*(0.7+0.6*n0); gRough = 0.07; gMetal = 0.25; gSpec = 2.0;
    gEmit = col*v*(0.5+pulse)*vColor.a*6.0 + col*0.05;
    gSlope = ng(uv/1.7)*0.12;
  } else if(mat == 49){
    gAlb = col;
  } else {
    gAlb = col;
  }
`;

const FAMILY_FS = [FS_BASIC, FS_GLASS, FS_SPECIAL];

function fragmentFor(family) {
  const extra = family === 1 ? GLSL_INTERIOR : '';
  return (FS_HEAD + extra + FS_MAIN_OPEN + FAMILY_FS[family] + FS_MAIN_CLOSE);
}

const DEPTH_FS = /* glsl */ `
${GLSL_NOISE}
${GLSL_DITHER}
uniform sampler2D uAtlas;
in vec2 vUv;
flat in ivec4 vMat;
in float vFade;
void main(){
  ditherFade(vFade);
  if(vMat.x == 32 || vMat.x == 48){ if(texture(uAtlas, vUv).a < 0.35) discard; }
  if(vMat.x == 50){ if(ign(gl_FragCoord.xy + 3.0) > 0.38) discard; }
}
`;

const cache = new Map();
const lodDefault = () => ({ value: new THREE.Vector4(0, 0, 1e8, 1e8 + 1) });

// mode: 'static' | 'instanced' | 'pathed'
export function archMaterial(slice, family, mode = 'static', opts = {}) {
  const key = `${slice}|${family}|${mode}|${opts.key || ''}`;
  let m = cache.get(key);
  if (m) return m;
  const defines = {};
  if (globalThis.__bf) defines.BACKDBG = '';
  if (mode === 'instanced') defines.INSTANCED = '';
  if (mode === 'pathed') defines.PATHED = '';
  if (opts.seeThrough) defines.GLASS_SEE = '';
  const uniforms = {
    uAtlas: SHARED_MAT_UNIFORMS.uAtlas,
    uWind: { value: 1 },
    uCamLocal: opts.camLocal || { value: new THREE.Vector3() },
    uLodRange: opts.lodRange || lodDefault(),
    uPathTex: opts.pathTex || { value: ctx.black },
    uSignal: { value: new THREE.Vector4(...(opts.signal || [24, 90, 0, 0.46])) },
  };
  m = material(slice, {
    vertex: VS,
    fragment: fragmentFor(family),
    depthFragment: DEPTH_FS,
    uniforms,
    defines,
    side: globalThis.__bf ? THREE.DoubleSide : opts.side ?? (family === 2 ? THREE.DoubleSide : THREE.FrontSide),
    transparent: !!opts.seeThrough,
    depthWrite: !opts.seeThrough,
    name: `arch${family}-${mode}`,
  });
  cache.set(key, m);
  return m;
}

export function archMaterials(slice, mode = 'static', opts = {}) {
  return [0, 1, 2].map((f) => archMaterial(slice, f, mode, opts));
}
