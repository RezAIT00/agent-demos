// One material for every built object: dozens of procedural surfaces selected per vertex.
import * as THREE from 'three';
import { LIB, AA } from './glsl.js';
import { G, uniforms } from './uniforms.js';
import { M } from '../world/geo.js';

// radial displacement of the wedge that owns a disc-space point
export const WEDGE_PUSH = /* glsl */ `
uniform float uOffset;
vec3 wedgePush(vec2 d){
  float a = floor(atan(d.x, -d.y)/0.78539816339 + 0.5)*0.78539816339;
  return vec3(sin(a), 0.0, -cos(a))*uOffset;
}
`;

export const PROP_VERT = /* glsl */ `
uniform float uTime;
uniform vec3 uViewPos;
uniform vec4 uLod;
${WEDGE_PUSH}
attribute vec4 aColor;
attribute vec4 aMat;
#ifdef INSTANCED
attribute vec4 iPos;     // xyz, yaw
attribute vec4 iScale;   // sx sy sz, seed
attribute vec4 iTint;    // rgb tint, animation parameter
#endif
#ifdef WHEELS
uniform vec4 uPivot[8];
#endif
varying vec3 vW;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vMat;
varying vec3 vObj;
varying float vSeed;
varying vec2 vFade;

void main(){
  vec3 p = position;
  vec3 n = normal;
  vColor = (aColor.rgb/255.0)*(aColor.rgb/255.0);
  vMat = vec4(aMat.x, aMat.y/255.0, aMat.z/255.0, aMat.w/255.0);
  vUv = uv;
  vSeed = 0.0;
  vFade = vec2(1.0);
#ifdef INSTANCED
  vSeed = iScale.w;
  #ifdef WHEELS
  // a vehicle that has never rolled is parked: its lamps are off
  if (iTint.w == 0.0 && abs(aMat.x - float(${M.LAMP})) < 0.5) vMat.z = -1.0/22.0;
  int bone = int(aColor.a + 0.5);
  if (bone > 0) {
    vec4 pv = uPivot[bone];
    float a = -iTint.w/max(pv.w, 0.05);
    float c = cos(a), s = sin(a);
    vec3 q = p - pv.xyz;
    p = pv.xyz + vec3(c*q.x - s*q.y, s*q.x + c*q.y, q.z);
    n = vec3(c*n.x - s*n.y, s*n.x + c*n.y, n.z);
  }
  #endif
  // tint only the surfaces flagged as paintwork, cloth or boulder
  if (vMat.x > 32.5 && vMat.x < 33.5 || vMat.x > 15.5 && vMat.x < 16.5 || vMat.x > 38.5 && vMat.x < 39.5 || vMat.x > 36.5 && vMat.x < 37.5 || vMat.x > 43.5 && vMat.x < 44.5 || vMat.x > 48.5 || vMat.x < 0.5 || vMat.x > 10.5 && vMat.x < 11.5) vColor *= iTint.rgb;
  vObj = p;
  p *= iScale.xyz;
  n = normalize(n/max(iScale.xyz, vec3(1e-3)));
  float cy = cos(iPos.w), sy = sin(iPos.w);
  mat3 R = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  p = R*p;
  n = R*n;
  p += iPos.xyz;
  vec3 push = wedgePush(iPos.xz);
  p += push;
#else
  vObj = p;
#endif
  float wind = vMat.w;
  if (wind > 0.0) {
    float ph = dot(p.xz, vec2(0.7, 0.9))*0.9 + p.y*0.6 + vSeed*6.0;
    float gust = 0.7 + 0.3*sin(uTime*0.43 + p.x*0.021 + p.z*0.017);
    p.x += sin(uTime*2.9 + ph)*0.22*wind*gust;
    p.z += cos(uTime*2.3 + ph*1.3)*0.22*wind*gust;
    p.y += sin(uTime*3.7 + ph*1.7)*0.07*wind*gust;
  }
  vec4 w = modelMatrix*vec4(p, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix)*n;
  gl_Position = projectionMatrix*viewMatrix*w;
#ifdef INSTANCED
  #ifdef LODFADE
  float d = distance(uViewPos, iPos.xyz + wedgePush(iPos.xz));
  vFade = vec2(uLod.y > 0.0 ? clamp((d - uLod.x)/max(uLod.y - uLod.x, 1e-3), 0.0, 1.0) : 1.0, clamp((d - uLod.z)/max(uLod.w - uLod.z, 1e-3), 0.0, 1.0));
  if (vFade.x <= 0.0 || vFade.y >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #endif
#endif
}
`;

const F = (n) => `${n}`;

const SURFACE = /* glsl */ `
struct Surf { vec3 alb; float rough; float metal; float h; vec3 emis; float trans; float ao; };

float lf(float px, float s){ return 1.0 - smoothstep(s*0.25, s*0.95, px); }

// rectangular masonry in running bond: returns joint mask, block id
vec2 masonry(vec2 uv, vec2 size, float joint, float px, float bond){
  float row = floor(uv.y/size.y);
  float u = uv.x/size.x + row*bond + (hash11(row*3.7) - 0.5)*0.12;
  vec2 f = vec2(fract(u), fract(uv.y/size.y))*size;
  vec2 e = min(f, size - f);
  float j = 1.0 - smoothstep(joint*0.5, joint*0.5 + max(px, 0.002), min(e.x, e.y));
  return vec2(j*lf(px, min(size.x, size.y)*0.7), hash12(vec2(floor(u), row)));
}
vec2 cell2(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float f1 = 9.0, f2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    float d = length(g + hash22(i + g)*0.8 + 0.1 - f);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return vec2(f2 - f1, f1);
}

float personShape(vec2 q, float seated){
  // silhouette about 1.7 m tall standing on q.y = 0
  float h = seated > 0.5 ? 0.42 : 0.0;
  vec2 p = q + vec2(0.0, h);
  float head = length(p - vec2(0.0, 1.62)) - 0.125;
  vec2 t = abs(p - vec2(0.0, 1.18)) - vec2(0.19 - (1.45 - p.y)*0.05, 0.31);
  float torso = max(t.x, t.y);
  vec2 l = abs(vec2(abs(p.x) - 0.085, p.y - 0.45)) - vec2(0.065, 0.45);
  float legs = max(l.x, l.y);
  return min(head, min(torso, legs));
}

void tower(inout Surf s, vec2 uv, vec3 P, vec3 N, float px, float param, float lit, vec3 base){
  vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N));
  vec3 rd = normalize(P - cameraPosition);
  vec3 r = vec3(dot(rd, T), rd.y, max(dot(rd, -N), 0.04));
  vec2 cell = vec2(param > 0.5 ? 3.0 : 1.55, 3.5);
  vec2 fp = uv/cell;
  vec2 id = floor(fp);
  vec2 f = fract(fp)*cell;
  float mull = max(1.0 - smoothstep(0.045, 0.045 + px, min(f.x, cell.x - f.x)), 1.0 - smoothstep(0.55, 0.55 + px, f.y));
  vec3 room = vec3(0.0);
  vec2 rid = vec2(floor(id.x/(param > 0.5 ? 1.0 : 2.0)), id.y);
  float h = hash12(rid + 7.1);
  float floorLit = hash11(id.y*5.31 + 1.0);
  float on = step(1.0 - lit, mix(h, floorLit, 0.55));
  float interiorFade = lf(px, 1.2);
  if (interiorFade > 0.0) {
    vec3 pos = vec3(f, 0.0);
    vec3 size = vec3(cell.x, cell.y, 4.2);
    vec3 inv = 1.0/(r + vec3(1e-5));
    vec3 tm = (step(vec3(0.0), r)*size - pos)*inv;
    float t = min(tm.x, min(tm.y, tm.z));
    vec3 q = pos + r*t;
    vec3 wallC = mix(vec3(0.36, 0.30, 0.22), vec3(0.20, 0.26, 0.30), step(0.5, hash12(rid)));
    vec3 c;
    if (t == tm.z) { c = wallC; c *= 1.0 - 0.45*step(q.y, 1.0)*step(0.3, fract(q.x*0.9 + h*5.0)); c *= 1.0 - 0.35*step(abs(q.y - 1.9), 0.35)*step(0.7, fract(q.x*0.55 + h)); }
    else if (t == tm.y) {
      if (r.y > 0.0) { c = vec3(0.45); c += vec3(2.2, 2.0, 1.6)*on*step(abs(fract(q.z*0.55) - 0.5), 0.14)*step(abs(fract(q.x*0.65) - 0.5), 0.3); }
      else c = vec3(0.12, 0.09, 0.07);
    } else c = wallC*0.72;
    // someone at a desk or by the window
    float tp = (1.1 + 1.6*hash12(id + 3.0))*inv.z;
    if (tp < t && hash12(id + 11.0) > 0.52) {
      vec3 w = pos + r*tp;
      float cx = cell.x*(0.25 + 0.5*hash12(id + 5.0)) + sin(uTime*0.35 + h*20.0)*0.12;
      float d = personShape(vec2(w.x - cx, w.y - 0.55), step(0.5, hash12(id + 2.0)));
      if (d < 0.0 && w.y > 0.0) c = mix(vec3(0.045, 0.04, 0.045), vec3(0.20, 0.09, 0.06), step(0.6, hash12(id + 9.0)))*(on > 0.5 ? 1.0 : 0.5);
    }
    float depthShade = 1.0 - 0.45*clamp(q.z/4.2, 0.0, 1.0);
    room = c*depthShade*(on > 0.5 ? vec3(1.55, 1.18, 0.74) : vec3(0.10, 0.12, 0.16));
  }
  vec3 flatRoom = on > 0.5 ? vec3(0.50, 0.37, 0.21) : vec3(0.035, 0.045, 0.065);
  room = mix(flatRoom, room, interiorFade);
  vec3 refl = skyColor(normalize(reflect(rd, N) + vec3(0.0, 0.05, 0.0)));
  float fres = 0.06 + 0.94*pow(clamp(1.0 - dot(-rd, N), 0.0, 1.0), 4.0);
  vec3 glassTint = mix(vec3(1.0), base*3.0, 0.35);
  float m = mull*lf(px, 0.5) + (1.0 - lf(px, 0.5))*0.2;
  s.alb = mix(vec3(0.015, 0.02, 0.028), base*0.8, m);
  s.emis = (room*(1.0 - fres)*0.85 + refl*glassTint*(fres + 0.10))*(1.0 - m);
  s.rough = mix(0.06, 0.45, m);
  s.metal = m*0.35;
  s.h = m*0.05;
}

Surf surface(int id, vec3 base, vec2 uv, vec3 P, vec3 N, vec3 obj, float param, float e, float px){
  Surf s;
  s.alb = base; s.rough = 0.8; s.metal = 0.0; s.h = 0.0; s.emis = vec3(0.0); s.trans = 0.0; s.ao = 1.0;
  switch (id) {
    case ${F(M.PLAIN)}: {
      s.rough = param > 0.0 ? param : 0.82;
      s.alb *= 0.93 + 0.14*nz(uv*0.13 + vSeed);
    } break;
    case ${F(M.PLASTER)}: {
      float n = nz(uv*0.19 + vSeed*0.7), n2 = nz2(uv*0.83);
      s.alb *= 0.86 + 0.28*n;
      s.alb *= 1.0 - smoothstep(0.55, 0.8, nz(vec2(uv.x*0.9, uv.y*0.12) + vSeed))*0.13*smoothstep(0.42, 0.72, nz(uv*0.07 + vSeed*1.3));
      s.alb *= mix(0.72, 1.0, smoothstep(0.0, 0.9 + nz(uv*0.5)*0.4, uv.y));
      s.h = (n2 - 0.5)*0.012;
      s.rough = 0.9;
    } break;
    case ${F(M.BRICK)}: {
      vec2 b = masonry(uv, vec2(0.23, 0.083), 0.012, px, 0.5);
      s.alb *= 0.7 + 0.62*mix(0.5, b.y, lf(px, 0.12));
      s.alb = mix(s.alb, vec3(0.34, 0.30, 0.25), b.x);
      s.h = (1.0 - b.x)*0.01*lf(px, 0.06) + (nz2(uv*2.1) - 0.5)*0.004;
      s.rough = 0.88;
    } break;
    case ${F(M.MUDBRICK)}: {
      vec2 b = masonry(uv + vec2(0.0, (nz(uv*0.7) - 0.5)*0.05), vec2(0.42, 0.155), 0.028, px, 0.5);
      float render = smoothstep(0.42, 0.58, nz(uv*0.11 + vSeed*1.3));
      float n = nz2(uv*0.61);
      s.alb *= 0.8 + 0.4*n;
      s.alb *= 1.0 + (b.y - 0.5)*0.3*(1.0 - render);
      s.alb *= 1.0 - b.x*0.35*(1.0 - render);
      s.alb *= mix(0.72, 1.0, smoothstep(0.0, 0.7, uv.y));
      float straw = step(0.82, texture(uNoise, uv*vec2(4.1, 9.3)).b)*lf(px, 0.03);
      s.alb = mix(s.alb, vec3(0.55, 0.42, 0.2), straw*0.45);
      s.h = (1.0 - b.x)*0.016*(1.0 - render)*lf(px, 0.1) + (n - 0.5)*0.025;
      s.rough = 0.96;
    } break;
    case ${F(M.ROOF_JP)}: {
      float cu = uv.x/0.29;
      float rv = uv.y/0.27;
      float fade = lf(px, 0.22);
      float c = abs(fract(cu) - 0.5)*2.0;
      float cover = smoothstep(0.62, 0.38, c);
      float rowF = fract(rv);
      float lip = smoothstep(0.0, 0.14, rowF);
      float prof = cover*sqrt(max(0.0, 1.0 - c*c*3.0)) - (1.0 - cover)*0.35*(1.0 - (c - 0.6)*(c - 0.6));
      s.h = (prof*0.055 + (1.0 - rowF)*0.024)*fade;
      float v = hash12(vec2(floor(cu), floor(rv)) + vSeed);
      s.alb *= 0.8 + 0.42*mix(0.5, v, fade);
      s.alb *= mix(1.0, 0.55 + 0.45*lip, fade);
      s.alb *= mix(1.0, 0.66 + 0.5*cover, fade);
      s.alb = mix(s.alb, vec3(0.07, 0.09, 0.05), smoothstep(0.66, 0.8, nz(uv*0.21))*0.45);
      s.rough = 0.34 + 0.2*v;
      s.ao = mix(1.0, 0.7 + 0.3*cover, fade);
    } break;
    case ${F(M.ROOF_TILE)}: {
      float cu = uv.x/0.23, rv = uv.y/0.34;
      float fade = lf(px, 0.18);
      float c = abs(fract(cu + floor(rv)*0.0) - 0.5)*2.0;
      s.h = (sqrt(max(0.0, 1.0 - c*c))*0.06 + (1.0 - fract(rv))*0.022)*fade;
      float v = hash12(vec2(floor(cu), floor(rv)) + vSeed);
      s.alb *= 0.68 + 0.66*mix(0.5, v, fade);
      s.alb *= mix(1.0, 0.45 + 0.55*smoothstep(0.0, 0.18, fract(rv)), fade);
      s.alb *= mix(1.0, 0.55 + 0.55*(1.0 - c*c), fade);
      s.alb *= 0.85 + 0.3*nz(uv*0.17);
      s.rough = 0.72;
    } break;
    case ${F(M.WOOD)}: {
      vec2 q = param > 0.5 ? uv.yx : uv;
      float pl = floor(q.x/0.145);
      float v = hash11(pl*7.31 + vSeed);
      float g = texture(uNoise, vec2(q.x*3.3 + v*5.0, q.y*0.11)).r;
      float g2 = texture(uNoise, vec2(q.x*11.0, q.y*0.53 + v)).g;
      float gap = 1.0 - smoothstep(0.004, 0.004 + px, abs(fract(q.x/0.145) - 0.5)*-0.145 + 0.0725);
      s.alb *= (0.72 + 0.56*g)*(0.86 + 0.28*mix(0.5, v, lf(px, 0.12)));
      s.alb *= 1.0 + (g2 - 0.5)*0.45*lf(px, 0.03);
      s.alb *= 1.0 - gap*0.55*lf(px, 0.05);
      s.h = (1.0 - gap)*0.006*lf(px, 0.08) + (g2 - 0.5)*0.002;
      s.rough = 0.72;
    } break;
    case ${F(M.ASHLAR)}: {
      vec2 size = vec2(1.05, 0.52)*(param > 0.0 ? param*4.0 : 1.0);
      vec2 b = masonry(uv, size, 0.016, px, 0.5);
      float n = nz(uv*0.31), n2 = nz2(uv*1.4);
      s.alb *= (0.82 + 0.36*mix(0.5, b.y, lf(px, size.y)))*(0.85 + 0.3*n);
      s.alb *= 1.0 + (n2 - 0.5)*0.25*lf(px, 0.08);
      s.alb *= 1.0 - b.x*0.42;
      s.h = (1.0 - b.x)*0.014*lf(px, 0.08) + (n2 - 0.5)*0.011 + (b.y - 0.5)*0.01;
      s.rough = 0.86;
    } break;
    case ${F(M.MARBLE)}: {
      vec2 b = masonry(uv, vec2(1.15, 0.58), 0.006, px, 0.5);
      vec2 wp = uv*0.17 + vec2(b.y*3.0);
      float w = nz(wp*1.7) - 0.5;
      float vein = 1.0 - smoothstep(0.0, 0.055, abs(nz2(wp + w*0.6) - 0.5));
      float vein2 = 1.0 - smoothstep(0.0, 0.03, abs(nz(wp*2.9 - w) - 0.5));
      s.alb *= 0.95 + 0.1*b.y;
      s.alb = mix(s.alb, vec3(0.28, 0.29, 0.32), vein*0.30 + vein2*0.14*lf(px, 0.1));
      s.alb *= 1.0 - b.x*0.22;
      s.h = (1.0 - b.x)*0.003*lf(px, 0.05);
      s.rough = 0.26 + 0.12*nz(uv*0.9);
      s.trans = 0.05;
    } break;
    case ${F(M.INLAY)}: {
      // pietra dura: flowering stems of coloured stone set into white marble
      vec2 q = uv/vec2(0.62, 0.9);
      vec2 cell = floor(q), f = fract(q) - 0.5;
      f.x *= 0.62/0.9;
      float fade = lf(px, 0.06);
      float stem = smoothstep(0.014, 0.008, abs(f.x - sin(f.y*9.0)*0.045))*step(f.y, 0.2)*step(-0.45, f.y);
      float leaf = 0.0;
      for (int i = 0; i < 4; i++) {
        float side = i % 2 == 0 ? 1.0 : -1.0;
        vec2 l = rot2(side*0.75)*(f - vec2(side*0.085, -0.3 + float(i)*0.125));
        leaf = max(leaf, smoothstep(1.0, 0.8, length(l/vec2(0.085, 0.032))));
      }
      vec2 h = f - vec2(sin(0.2*9.0)*0.045, 0.24);
      float a = atan(h.y, h.x);
      float petal = 0.095 + 0.034*cos(a*6.0);
      float flower = smoothstep(petal, petal - 0.01, length(h));
      float centre = smoothstep(0.036, 0.028, length(h));
      vec3 petalC = hash12(cell) > 0.45 ? vec3(0.42, 0.035, 0.028) : vec3(0.55, 0.25, 0.03);
      s.alb *= 0.96 + 0.08*nz(uv*0.9);
      s.alb = mix(s.alb, vec3(0.040, 0.16, 0.070), max(stem, leaf)*fade);
      s.alb = mix(s.alb, petalC, flower*fade);
      s.alb = mix(s.alb, vec3(0.62, 0.42, 0.06), centre*fade);
      vec2 edge = min(fract(q), 1.0 - fract(q))*vec2(0.62, 0.9);
      float frame = 1.0 - smoothstep(0.016, 0.016 + px, min(edge.x, edge.y));
      s.alb = mix(s.alb, vec3(0.05, 0.055, 0.065), frame*0.85*fade);
      s.alb = mix(s.alb, vec3(0.50, 0.43, 0.34), (1.0 - fade)*0.14);
      s.rough = 0.24;
    } break;
    case ${F(M.SANDSTONE)}: {
      vec2 b = masonry(uv, vec2(0.92, 0.44), 0.012, px, 0.5);
      float bed = texture(uNoise, vec2(uv.x*0.019, uv.y*0.67)).r;
      float n = nz2(uv*1.7);
      s.alb *= (0.82 + 0.36*mix(0.5, b.y, lf(px, 0.3)))*(0.84 + 0.32*bed);
      s.alb *= 1.0 + (n - 0.5)*0.22*lf(px, 0.05);
      s.alb *= 1.0 - b.x*0.38;
      s.h = (1.0 - b.x)*0.01*lf(px, 0.06) + (n - 0.5)*0.005;
      s.rough = 0.82;
    } break;
    case ${F(M.ROCK)}: {
      vec3 a = abs(N); a /= dot(a, vec3(1.0));
      float n = nz(P.zy*0.07)*a.x + nz(P.xz*0.07)*a.y + nz(P.xy*0.07)*a.z;
      float n2 = nz2(P.zy*0.43)*a.x + nz2(P.xz*0.43)*a.y + nz2(P.xy*0.43)*a.z;
      float n3 = texture(uNoise, P.zy*2.3).b*a.x + texture(uNoise, P.xz*2.3).b*a.y + texture(uNoise, P.xy*2.3).b*a.z;
      vec2 c = cell2((a.x > 0.5 ? P.zy : a.y > 0.5 ? P.xz : P.xy)*0.62 + (n2 - 0.5)*0.9);
      float crack = (1.0 - smoothstep(0.02, 0.1, c.x))*lf(px, 0.3);
      s.alb *= 0.62 + 0.55*n + 0.45*(n2 - 0.5);
      s.alb *= 1.0 - crack*0.45;
      s.alb *= 1.0 + (n3 - 0.5)*0.35*lf(px, 0.08);
      s.alb = mix(s.alb, vec3(0.07, 0.10, 0.025)*(0.6 + n2), param*smoothstep(0.35, 0.85, N.y + (n2 - 0.5)*0.9));
      s.h = n*0.35 + n2*0.09 - crack*0.08 + (n3 - 0.5)*0.015*lf(px, 0.06);
      s.rough = 0.88;
    } break;
    case ${F(M.ASPHALT)}: {
      // uv.x = metres from the centre line, uv.y = metres along
      float g = texture(uNoise, uv*7.9).b;
      s.alb = vec3(0.055, 0.055, 0.060)*(0.8 + 0.4*nz(uv*0.07))*(1.0 + (g - 0.5)*0.7*lf(px, 0.03));
      float hw = param*20.0;
      float w = max(px, 0.002);
      float mark = 0.0;
      if (hw > 0.0) {
        mark = 1.0 - smoothstep(0.07 - w, 0.07 + w, abs(abs(uv.x) - hw + 0.35));
        float dash = step(fract(uv.y/6.0), 0.5);
        if (hw > 4.5) {
          mark = max(mark, 1.0 - smoothstep(0.06 - w, 0.06 + w, abs(abs(uv.x) - 0.14)));
          mark = max(mark, (1.0 - smoothstep(0.065 - w, 0.065 + w, abs(abs(uv.x) - hw*0.5)))*dash);
        } else mark = max(mark, (1.0 - smoothstep(0.065 - w, 0.065 + w, abs(uv.x)))*dash);
      }
      vec3 paint = e > 0.5 ? vec3(0.62, 0.42, 0.03) : vec3(0.55, 0.55, 0.52);
      s.alb = mix(s.alb, paint, mark*(0.75 + 0.25*nz2(uv*0.9)));
      s.alb *= 1.0 - 0.18*smoothstep(0.7, 0.25, abs(fract(uv.x/3.4) - 0.5))*smoothstep(0.55, 0.7, nz(uv*vec2(0.3, 0.017)));
      s.h = (g - 0.5)*0.005*lf(px, 0.04);
      s.rough = 0.78;
      s.emis = vec3(0.0);
    } break;
    case ${F(M.CONCRETE)}: {
      float n = nz(uv*0.21 + vSeed), n2 = nz2(uv*1.9);
      s.alb *= 0.85 + 0.3*n;
      s.alb *= 1.0 - smoothstep(0.5, 0.75, texture(uNoise, vec2(uv.x*0.61, uv.y*0.057)).g)*0.18;
      float j = 1.0 - smoothstep(0.008, 0.008 + px, min(abs(fract(uv.x/2.4) - 0.5)*-2.4 + 1.2, abs(fract(uv.y/1.2) - 0.5)*-1.2 + 0.6));
      s.alb *= 1.0 - j*0.2*lf(px, 0.2);
      s.h = (n2 - 0.5)*0.006 - j*0.004;
      s.rough = 0.84;
    } break;
    case ${F(M.THATCH)}: {
      float a = texture(uNoise, vec2(uv.x*9.0, uv.y*0.55)).b;
      float b = texture(uNoise, vec2(uv.x*4.1 + 0.3, uv.y*0.23)).r;
      float row = fract(uv.y/0.42 + (nz(vec2(uv.x*1.3, 0.2)) - 0.5)*0.9);
      float fade = lf(px, 0.06);
      s.alb *= (0.55 + 0.9*mix(0.5, a, fade))*(0.7 + 0.6*b);
      s.alb *= mix(1.0, 0.55 + 0.6*row, lf(px, 0.25));
      s.h = a*0.02*fade + (1.0 - row)*0.05*lf(px, 0.2);
      s.rough = 0.95;
    } break;
    case ${F(M.CORRUGATED)}: {
      float c = sin(uv.x*TAU/0.11);
      float fade = lf(px, 0.07);
      s.h = c*0.016*fade;
      float rust = smoothstep(0.52, 0.72, nz(uv*0.23 + vSeed*1.7) + (nz2(uv*1.3) - 0.5)*0.3)*(param > 0.0 ? param : 0.28);
      s.alb = mix(s.alb, vec3(0.19, 0.065, 0.022), rust);
      s.rough = mix(0.42, 0.85, rust);
      s.metal = mix(0.65, 0.1, rust);
    } break;
    case ${F(M.FABRIC)}: {
      float fade = lf(px, 0.012);
      float weave = (sin(uv.x*TAU/0.011) + sin(uv.y*TAU/0.011))*0.5;
      s.alb *= 1.0 + weave*0.12*fade;
      s.alb *= 0.88 + 0.24*nz(uv*0.9 + vSeed);
      if (param > 0.0) {
        float band = step(0.5, fract(uv.y/(0.05 + param*0.3)));
        float band2 = step(0.82, fract(uv.x/(0.04 + param*0.22)));
        s.alb = mix(s.alb, s.alb*0.35, max(band*0.65, band2));
      }
      s.rough = 0.92;
      s.trans = 0.18;
    } break;
    case ${F(M.COBBLE)}: {
      vec2 c = cell2(uv*6.5);
      float fade = lf(px, 0.1);
      float gap = (1.0 - smoothstep(0.04, 0.16, c.x))*fade;
      s.alb *= 0.74 + 0.52*mix(0.5, nz2(floor(uv*6.5)*0.137), fade);
      s.alb *= 1.0 - gap*0.5;
      s.h = (1.0 - c.y*c.y)*0.02*fade - gap*0.006;
      s.rough = 0.8;
    } break;
    case ${F(M.BOARDS)}: {
      float row = fract(uv.y/0.19);
      float fade = lf(px, 0.12);
      s.h = (1.0 - row)*0.018*fade;
      s.alb *= mix(1.0, 0.66 + 0.4*smoothstep(0.0, 0.12, row), fade);
      s.alb *= 0.93 + 0.14*nz(uv*vec2(0.19, 1.3) + vSeed);
      s.rough = 0.62;
    } break;
    case ${F(M.TURF)}: {
      float a = texture(uNoise, uv*2.3).b, b = nz(uv*0.17);
      s.alb *= (0.62 + 0.8*a)*(0.8 + 0.4*b);
      s.alb = mix(s.alb, vec3(0.20, 0.16, 0.055), smoothstep(0.6, 0.8, nz2(uv*0.31))*0.6);
      s.h = a*0.09 + b*0.05;
      s.rough = 0.95;
      s.trans = 0.1;
    } break;
    case ${F(M.CHEVRON)}: {
      // glazed tiles laid in chevron lids along each rib: uv.x across, uv.y along
      float fade = lf(px, 0.12);
      float lidW = 2.3;
      float x = uv.x/lidW;
      float v = (uv.y + abs(fract(x) - 0.5)*1.7)/1.45;
      float lidEdge = min(min(fract(v), 1.0 - fract(v))*1.45, min(fract(x), 1.0 - fract(x))*lidW);
      float seam = 1.0 - smoothstep(0.018, 0.018 + px, lidEdge);
      float matte = step(lidEdge, 0.17);
      vec2 tq = rot2(0.785398)*uv/0.12;
      float tj = 1.0 - smoothstep(0.045, 0.045 + px/0.12, min(min(fract(tq.x), 1.0 - fract(tq.x)), min(fract(tq.y), 1.0 - fract(tq.y))));
      vec3 glossy = vec3(0.80, 0.76, 0.66), flatc = vec3(0.66, 0.62, 0.53);
      s.alb = mix(glossy, flatc, matte*lf(px, 0.6));
      s.alb *= 0.95 + 0.1*hash12(floor(tq))*fade + 0.05;
      s.alb *= 1.0 - seam*0.30*lf(px, 0.2) - tj*0.16*lf(px, 0.035);
      s.alb *= 1.0 - (1.0 - lf(px, 0.2))*0.04;
      s.rough = mix(0.16, 0.55, matte);
      s.h = -seam*0.008*lf(px, 0.1) - tj*0.002*lf(px, 0.03);
    } break;
    case ${F(M.GLASS)}: {
      vec3 rd = normalize(P - cameraPosition);
      float fres = 0.05 + 0.95*pow(clamp(1.0 - dot(-rd, N), 0.0, 1.0), 4.0);
      vec3 rf = normalize(reflect(rd, N) + vec3(0.0, 0.06, 0.0));
      vec3 refl = skyColor(rf);
      // near the horizon a pane sees roofs, trees and walls, not open sky
      float skyline = 0.04 + 0.2*nz(vec2(atan(rf.z, rf.x)*7.0, 3.7)) + 0.07*nz(vec2(atan(rf.z, rf.x)*23.0, 1.3));
      float built = 1.0 - smoothstep(skyline - 0.015, skyline + 0.015, rf.y);
      refl = mix(refl, refl*0.13 + vec3(0.016, 0.014, 0.012), built);
      s.alb = base*0.18;
      s.rough = 0.05;
      s.emis = refl*(fres + 0.05)*0.85;
      if (e > 0.0) s.emis += base*vec3(2.4, 1.5, 0.7)*e*3.0*(0.7 + 0.3*nz(uv*0.7));
    } break;
    case ${F(M.TOWER)}: { tower(s, uv, P, N, px, param, e, base); } break;
    case ${F(M.MOSAIC)}: {
      // the wave pattern of the Copacabana promenade: uv.x along the beach, uv.y across
      float wave = sin(uv.x*TAU/11.0)*1.9;
      float band = fract((uv.y + wave)/4.6);
      float w = max(fwidth((uv.y + wave)/4.6), 1e-4);
      float black = smoothstep(0.0, w*2.0, band) - smoothstep(0.5 - w, 0.5 + w, band);
      black = mix(black, 0.5, smoothstep(0.12, 0.4, w));
      vec2 c = cell2(uv*13.0);
      float fade = lf(px, 0.05);
      s.alb = mix(vec3(0.66, 0.62, 0.54), vec3(0.038, 0.036, 0.040), black);
      s.alb *= 0.86 + 0.28*mix(0.5, nz2(floor(uv*13.0)*0.071), fade);
      s.alb *= 1.0 - (1.0 - smoothstep(0.03, 0.13, c.x))*0.3*fade;
      s.h = (1.0 - c.y*c.y)*0.006*fade;
      s.rough = 0.55;
    } break;
    case ${F(M.CARPET)}: {
      // knotted rug: uv normalised across the rug
      vec2 q = abs(uv - 0.5)*2.0;
      float border = step(0.74, max(q.x, q.y));
      float border2 = step(0.84, max(q.x, q.y));
      float dia = q.x*1.05 + q.y;
      float medal = step(dia, 0.62), medal2 = step(dia, 0.36), medal3 = step(dia, 0.15);
      float key = step(0.5, fract(uv.x*17.0))*step(0.5, fract(uv.y*23.0));
      vec3 second = param > 0.5 ? vec3(0.025, 0.045, 0.16) : vec3(0.42, 0.26, 0.05);
      vec3 cream = vec3(0.52, 0.42, 0.24);
      s.alb = base;
      s.alb = mix(s.alb, second, border);
      s.alb = mix(s.alb, cream, border2*key);
      s.alb = mix(s.alb, cream, border*(1.0 - border2)*step(0.55, fract((uv.x + uv.y)*14.0)));
      s.alb = mix(s.alb, second, medal);
      s.alb = mix(s.alb, base*1.25, medal2);
      s.alb = mix(s.alb, cream, medal3);
      s.alb = mix(s.alb, cream*0.8, (1.0 - border)*(1.0 - medal)*key*step(0.6, fract((uv.x - uv.y)*6.0)));
      s.alb *= 0.85 + 0.3*texture(uNoise, uv*19.0).b;
      s.rough = 0.97;
    } break;
    case ${F(M.METAL)}: {
      float n = nz(uv*0.37 + vSeed), n2 = nz2(uv*2.9);
      s.alb *= 0.87 + 0.26*n;
      float rivet = 0.0;
      if (param > 0.0) { vec2 q = fract(uv/vec2(0.45, 0.45)) - 0.5; rivet = smoothstep(0.075, 0.055, length(q))*lf(px, 0.07)*param; }
      s.h = rivet*0.02 + (n2 - 0.5)*0.0015;
      s.alb *= 1.0 + rivet*0.25;
      s.rough = 0.38 + 0.2*n2;
      s.metal = 0.55;
    } break;
    case ${F(M.GOLD)}: {
      s.alb = vec3(1.0, 0.66, 0.20)*(0.85 + 0.3*nz(uv*0.9));
      s.rough = 0.24 + 0.14*nz2(uv*2.1);
      s.metal = 1.0;
      s.emis = s.alb*0.10*(1.0 + e*6.0);
      s.h = (nz2(uv*3.0) - 0.5)*0.004;
    } break;
    case ${F(M.BARK)}: {
      float a = texture(uNoise, vec2(uv.x*2.3, uv.y*0.19)).r;
      float b = texture(uNoise, vec2(uv.x*7.0, uv.y*0.91)).g;
      s.alb *= 0.55 + 0.9*a;
      s.alb *= 1.0 + (b - 0.5)*0.4*lf(px, 0.05);
      s.h = a*0.05*lf(px, 0.2) + b*0.012*lf(px, 0.05);
      s.rough = 0.95;
    } break;
    case ${F(M.ROPE)}: {
      float t = fract((uv.x*0.9 + uv.y)*11.0);
      float fade = lf(px, 0.04);
      s.alb *= mix(1.0, 0.6 + 0.7*sin(t*PI), fade);
      s.h = sin(t*PI)*0.01*fade;
      s.rough = 0.9;
    } break;
    case ${F(M.ICE)}: {
      float n = nz(P.xz*0.05 + P.y*0.03);
      s.alb *= 0.8 + 0.4*n;
      s.rough = 0.12;
      s.h = (nz2(P.xz*0.31 + P.y*0.2) - 0.5)*0.2;
      s.emis = s.alb*vec3(0.12, 0.22, 0.32)*0.7;
    } break;
    case ${F(M.LANTERN)}: {
      float rib = abs(fract(uv.y/0.055) - 0.5)*2.0;
      float fade = lf(px, 0.035);
      s.alb *= mix(1.0, 0.75 + 0.25*smoothstep(0.0, 0.5, rib), fade);
      float glyph = step(0.66, texture(uNoise, floor(uv*vec2(13.0, 13.0))/64.0).b)*step(abs(fract(uv.x*1.6) - 0.5), 0.14)*param;
      s.alb = mix(s.alb, vec3(0.015), glyph*fade);
      s.emis = s.alb*(0.35 + e*5.0)*(0.9 + 0.1*sin(uTime*3.0 + vSeed*17.0 + P.x));
      s.trans = 0.4;
      s.rough = 0.7;
    } break;
    case ${F(M.SIGN)}: {
      vec4 t = texture(uAtlas, uv);
      s.alb = t.rgb*mix(vec3(1.0), base*2.0, 0.0);
      s.emis = t.rgb*e*4.0;
      s.rough = 0.5;
    } break;
    case ${F(M.DECAL)}: {
      vec4 t = texture(uAtlas, uv);
      s.alb = t.rgb*(0.88 + 0.24*nz(P.xy*0.31 + P.z*0.17));
      s.emis = t.rgb*e*2.0;
      s.rough = 0.82;
      s.h = dot(t.rgb, vec3(0.33))*0.008 + (nz2(P.xy*0.9 + P.z) - 0.5)*0.006;
    } break;
    case ${F(M.PAINT)}: {
      s.rough = param > 0.0 ? param : 0.26;
      s.alb *= 0.96 + 0.08*nz(uv*0.7 + vSeed);
      s.alb = mix(s.alb, vec3(0.20, 0.14, 0.085), smoothstep(0.42, 0.0, obj.y)*0.35);
    } break;
    case ${F(M.HIDE)}: {
      vec3 q = obj*3.0;
      float n = nz(q.xy + q.z*0.3), n2 = nz2(q.zy*3.1 + q.x);
      s.alb *= 0.86 + 0.28*n;
      s.alb *= 1.0 + (n2 - 0.5)*0.13*lf(px, 0.05);
      s.rough = 0.82;
      s.h = (n2 - 0.5)*0.0025;
      // coat patterns: .2 zebra, .4 giraffe, .6 pied, .8 brindled, 1.0 scales
      if (param > 0.1) {
        float warp = (nz(vec2(obj.x*0.9, obj.y*0.9 + obj.z*0.5)) - 0.5);
        if (param < 0.3) {
          // stripes run down the flanks and neck, then band round the legs. The wobble is slow and
          // small, and the two sets meet along an edge (blending their phases breaks them into spots)
          float wob = nz(vec2(obj.x*0.1 + vSeed*0.37, obj.y*0.1 + obj.z*0.06)) - 0.5;
          float legs = sin((obj.y*8.6 + wob*0.9)*TAU);
          float flank = sin((obj.x*6.2 + (obj.y - 1.0)*smoothstep(0.35, 0.95, obj.x)*2.6 + wob*1.4)*TAU);
          float c = obj.y + wob*0.16 > 0.78 ? flank : legs;
          float band = smoothstep(-0.2, 0.2, c);
          s.alb = mix(s.alb, vec3(0.014, 0.011, 0.01), mix(0.45, band, lf(px, 0.11)));
        } else if (param < 0.5 || param > 0.9) {
          bool scales = param > 0.9;
          vec2 pc = cell2(scales ? vec2(obj.x*13.0 + obj.y*3.0, (obj.z + obj.y)*13.0) : vec2(obj.x*4.3 + obj.z*2.1, obj.y*4.3 + warp));
          if (scales) {
            float edge = 1.0 - smoothstep(0.03, 0.16, pc.x);
            s.alb *= 1.0 - edge*0.45*lf(px, 0.07);
            s.h = (1.0 - edge)*0.012*lf(px, 0.07);
            s.rough = 0.55;
          } else {
            float patchy = smoothstep(0.07, 0.15, pc.x)*smoothstep(0.55, 1.15, obj.y);
            s.alb = mix(s.alb, vec3(0.19, 0.068, 0.016)*(0.8 + 0.4*n), mix(0.55*smoothstep(0.55, 1.15, obj.y), patchy, lf(px, 0.2)));
          }
        } else if (param < 0.7) {
          float blot = smoothstep(0.53, 0.56, nz(vec2(obj.x*0.34 + vSeed, obj.y*0.34 + obj.z*0.26)));
          s.alb = mix(s.alb, vec3(0.045, 0.022, 0.012), blot);
        } else {
          float bars = smoothstep(0.15, 0.75, sin((obj.x*4.6 + warp*2.2)*TAU))*smoothstep(-0.1, 0.35, obj.x)*smoothstep(0.75, 1.0, obj.y);
          s.alb *= 1.0 - bars*0.55*lf(px, 0.18);
        }
      }
    } break;
    case ${F(M.PYRAMID)}: {
      if (param > 0.8 && param < 0.9) {
        // the great red monolith: arkose weathered to rust, black runnels where rain pours off
        vec2 rel = (obj.xz - vec2(566.0, -4.0))/vec2(152.0, 82.0);
        float arc = atan(rel.y, rel.x)*118.0;
        float hf = clamp((obj.y - 5.6)/70.0, 0.0, 1.0);
        vec2 su = vec2(arc, obj.y);
        s.alb *= 0.8 + 0.42*nz(su*vec2(0.021, 0.013));
        s.alb = mix(s.alb, s.alb*vec3(1.3, 1.26, 1.2), smoothstep(0.56, 0.72, nz(su*vec2(0.07, 0.09) + 3.0)));
        float run = texture(uNoise, su*vec2(0.0072, 0.0014)).r*0.62 + texture(uNoise, su*vec2(0.031, 0.0035)).g*0.46;
        s.alb = mix(s.alb, vec3(0.062, 0.030, 0.022), smoothstep(0.58, 0.72, run)*smoothstep(0.1, 0.8, hf)*0.78);
        s.alb = mix(s.alb, vec3(0.20, 0.10, 0.065), smoothstep(0.88, 1.0, hf)*nz(obj.xz*0.09)*0.5);
        vec2 pc = cell2(su*0.42 + (nz2(uv*0.21) - 0.5)*1.5);
        float flake = (1.0 - smoothstep(0.02, 0.08, pc.x))*lf(px, 0.4)*smoothstep(0.45, 0.65, nz(su*0.05));
        float pit = smoothstep(0.68, 0.8, nz2(su*0.83))*smoothstep(0.34, 0.04, hf)*lf(px, 0.2);
        s.alb *= (1.0 - flake*0.28)*(1.0 - pit*0.55);
        s.alb *= 1.0 + (nz2(su*2.7) - 0.5)*0.3*lf(px, 0.06);
        s.h = -flake*0.06 - pit*0.18 + (nz2(su*0.31) - 0.5)*0.22 + (nz2(su*2.7) - 0.5)*0.012*lf(px, 0.06);
        s.rough = 0.86;
        break;
      }
      if (param > 0.6 && param < 0.7) {
        // carved bedrock: soft and hard beds weathered into ledges, no masonry joints
        float yy = obj.y + (nz(uv*0.047) - 0.5)*0.9 + (nz2(uv*0.31) - 0.5)*0.22;
        float bed = floor(yy/0.72);
        float soft = hash11(bed*3.7);
        float edge = smoothstep(0.0, 0.16, fract(yy/0.72))*smoothstep(1.0, 0.78, fract(yy/0.72));
        s.alb *= (0.84 + 0.32*nz(uv*0.093))*(1.0 + (soft - 0.5)*0.34*lf(px, 0.7));
        s.alb *= 1.0 + (nz2(uv*1.3) - 0.5)*0.34*lf(px, 0.08);
        vec2 pc = cell2(uv*0.9 + (nz2(uv*0.6) - 0.5)*0.8);
        float split = (1.0 - smoothstep(0.015, 0.06, pc.x))*lf(px, 0.25)*smoothstep(0.55, 0.75, nz(uv*0.13 + 0.4));
        s.alb *= 1.0 - split*0.35 - (1.0 - edge)*0.2*lf(px, 0.15);
        s.h = (edge*(0.03 + 0.07*(1.0 - soft)) - split*0.03)*lf(px, 0.2) + (nz2(uv*1.3) - 0.5)*0.03;
        s.rough = 0.9;
        break;
      }
      // weathered limestone courses; param 1 = smooth casing
      float course = 0.78;
      float row = floor(obj.y/course);
      float u = uv.x/(1.35 + hash11(row*7.1)*0.9) + hash11(row*3.3)*5.0;
      float id2 = hash12(vec2(floor(u), row));
      vec2 f = vec2(fract(u)*1.8, fract(obj.y/course)*course);
      float fade = lf(px, 0.5);
      float joint = (1.0 - smoothstep(0.025, 0.025 + px, min(min(f.x, 1.8 - f.x), min(f.y, course - f.y))))*fade;
      float n = nz(uv*0.11), n2 = nz2(uv*0.9);
      float casing = param;
      s.alb *= 0.8 + 0.4*n;
      s.alb *= 1.0 + (mix(0.5, id2, fade) - 0.5)*mix(0.5, 0.14, casing);
      s.alb *= 1.0 + (hash11(row*1.9) - 0.5)*mix(0.28, 0.08, casing)*lf(px, 1.0);
      s.alb *= 1.0 + (n2 - 0.5)*0.3*lf(px, 0.1);
      s.alb *= 1.0 - joint*mix(0.5, 0.2, casing);
      s.alb *= 1.0 - smoothstep(0.55, 0.8, texture(uNoise, vec2(uv.x*0.043, obj.y*0.0043)).g)*0.18;
      vec2 c = cell2(uv*1.7);
      s.h = (1.0 - joint)*0.05*(1.0 - casing)*fade + (n2 - 0.5)*0.035 - (1.0 - smoothstep(0.02, 0.12, c.x))*0.015*lf(px, 0.15);
      s.rough = 0.9;
    } break;
    case ${F(M.LAMP)}: {
      s.emis = base*max(0.0, 1.0 + e*22.0);
      s.alb = base*(e < 0.0 ? 0.55 : 0.2);
      s.rough = 0.4;
    } break;
    case ${F(M.SAIL)}: {
      float seam = (1.0 - smoothstep(0.012, 0.012 + px, abs(fract(uv.x/0.72) - 0.5)*-0.72 + 0.36))*lf(px, 0.1);
      vec2 pc = floor(uv/vec2(1.1, 0.85));
      vec2 pf = fract(uv/vec2(1.1, 0.85));
      float patchOn = step(1.0 - param*0.3, hash12(pc + vSeed))*step(0.12, pf.x)*step(pf.x, 0.82)*step(0.15, pf.y)*step(pf.y, 0.8);
      float stitch = patchOn*step(0.5, fract((uv.x + uv.y)*14.0))*(step(pf.x, 0.16) + step(0.78, pf.x) + step(pf.y, 0.19) + step(0.76, pf.y));
      s.alb *= 0.9 + 0.2*nz(uv*0.31 + vSeed);
      s.alb = mix(s.alb, s.alb*vec3(0.72, 0.64, 0.52)*(0.8 + 0.5*hash12(pc)), patchOn);
      s.alb *= 1.0 - seam*0.22 - clamp(stitch, 0.0, 1.0)*0.4*lf(px, 0.05);
      s.rough = 0.85;
      s.trans = 0.42;
      s.h = -seam*0.004;
    } break;
    case ${F(M.SHOJI)}: {
      float fade = lf(px, 0.06);
      float grid = max(1.0 - smoothstep(0.012, 0.012 + px, abs(fract(uv.x/0.29) - 0.5)*-0.29 + 0.145), 1.0 - smoothstep(0.012, 0.012 + px, abs(fract(uv.y/0.33) - 0.5)*-0.33 + 0.165));
      s.alb = mix(base, vec3(0.085, 0.045, 0.022), grid*fade);
      s.emis = base*vec3(2.6, 1.7, 0.85)*e*(1.0 - grid*fade)*(0.75 + 0.35*nz(uv*0.6 + vSeed));
      s.rough = 0.8;
      s.trans = 0.25;
    } break;
    case ${F(M.STRIPES)}: {
      float period = 0.25 + param*2.0;
      float st = step(0.5, fract(uv.x/period));
      st = mix(st, 0.5, smoothstep(period*0.2, period*0.6, px));
      s.alb = mix(base, vec3(0.72, 0.68, 0.58), st);
      s.alb *= 0.88 + 0.24*nz(uv*0.7 + vSeed);
      s.rough = 0.85;
      s.trans = 0.3;
    } break;
    case ${F(M.GARLAND)}: {
      vec2 c = cell2(uv*17.0);
      float fade = lf(px, 0.04);
      float v = nz2(floor(uv*17.0)*0.113);
      s.alb = mix(vec3(0.85, 0.24, 0.006), vec3(0.92, 0.55, 0.012), step(0.5, v));
      s.alb *= mix(1.0, 0.5 + 0.8*(1.0 - c.y), fade);
      s.h = (1.0 - c.y)*0.03*fade;
      s.rough = 0.8;
      s.trans = 0.2;
    } break;
    case ${F(M.GRAIN)}: {
      float g = texture(uNoise, uv*5.1).b, g2 = texture(uNoise, uv*13.0).r;
      float fade = lf(px, 0.02);
      s.alb *= 1.0 + (g - 0.5)*0.55*fade + (g2 - 0.5)*0.3*lf(px, 0.006) + (nz(uv*1.1) - 0.5)*0.25;
      s.h = (g - 0.5)*0.007*fade;
      s.rough = 0.95;
    } break;
    case ${F(M.PITCH)}: {
      // football pitch: uv in 0..1 over the whole field
      vec2 q = uv;
      vec2 w = fwidth(q)*1.2 + 0.0035;
      float line = 0.0;
      line = max(line, 1.0 - smoothstep(0.0, w.x, abs(q.x - 0.5)));
      line = max(line, 1.0 - smoothstep(0.0, w.x, min(abs(q.x - 0.03), abs(q.x - 0.97))));
      line = max(line, 1.0 - smoothstep(0.0, w.y, min(abs(q.y - 0.05), abs(q.y - 0.95))));
      line = max(line, 1.0 - smoothstep(0.0, w.x, abs(length((q - 0.5)*vec2(1.6, 1.0)) - 0.16)));
      float box = max(abs(min(q.x, 1.0 - q.x) - 0.09)/0.06 - 1.0, abs(q.y - 0.5)/0.25 - 1.0);
      line = max(line, 1.0 - smoothstep(0.0, 0.07, abs(box)));
      s.alb = base*(0.85 + 0.2*step(0.5, fract(q.x*8.0)))*(0.85 + 0.3*texture(uNoise, q*9.0).b);
      s.alb = mix(s.alb, vec3(0.72), line);
      s.rough = 0.9;
    } break;
    case ${F(M.WINDOW)}: {
      // uv in 0..1 across one window
      vec2 w = fwidth(uv)*1.0 + 0.004;
      vec2 q = abs(uv - 0.5);
      float frame = max(smoothstep(0.44 - w.x, 0.44, q.x), smoothstep(0.45 - w.y, 0.45, q.y));
      float mull = max(1.0 - smoothstep(0.014, 0.014 + w.x, abs(uv.x - 0.5)), 1.0 - smoothstep(0.012, 0.012 + w.y, abs(uv.y - 0.55)));
      float bar = clamp(max(frame, mull), 0.0, 1.0);
      vec3 rd = normalize(P - cameraPosition);
      vec3 refl = skyColor(normalize(reflect(rd, N) + vec3(0.0, 0.08, 0.0)));
      float fres = 0.07 + 0.9*pow(clamp(1.0 - dot(-rd, N), 0.0, 1.0), 4.0);
      s.alb = mix(vec3(0.016, 0.022, 0.03), base, bar);
      vec3 glow = vec3(0.0);
      if (e > 0.0) {
        float curtain = smoothstep(0.17, 0.3, q.x + 0.035*sin(uv.y*21.0 + vSeed));
        glow = mix(vec3(1.9, 1.15, 0.52), vec3(0.85, 0.30, 0.14), curtain)*e*2.4*(0.7 + 0.4*nz(uv*0.8 + vSeed + P.x*0.03));
        glow *= 1.0 - 0.35*smoothstep(0.35, 0.0, uv.y);
      }
      s.emis = (glow + refl*fres*0.6)*(1.0 - bar);
      s.rough = mix(0.07, 0.7, bar);
      s.h = bar*0.02;
    } break;
    case ${F(M.FOLIAGE)}: {
      vec2 c = cell2((P.xz + P.y*vec2(0.7, 0.5))*7.0);
      float fade = lf(px, 0.1);
      s.alb *= mix(1.0, 0.45 + 1.0*(1.0 - c.y), fade)*(0.8 + 0.4*nz(P.xz*0.4 + P.y*0.3));
      s.h = (1.0 - c.y)*0.05*fade;
      s.rough = 0.8;
      s.trans = 0.25;
    } break;
    case ${F(M.SNOW)}: {
      s.alb *= 0.93 + 0.14*nz(P.xz*0.21);
      s.rough = 0.55;
    } break;
    case ${F(M.EMBER)}: {
      float f = nz(uv*0.9 + vec2(0.0, -uTime*0.4));
      s.emis = base*(2.0 + e*14.0)*(0.5 + f);
      s.alb = vec3(0.02);
    } break;
    case ${F(M.RUBBER)}: {
      s.rough = 0.9;
      s.alb *= 0.9 + 0.2*nz2(uv*3.0);
    } break;
    case ${F(M.BALLOON)}: {
      float fade = lf(px, 0.15);
      float seam = (1.0 - smoothstep(0.012, 0.012 + fwidth(uv.x*16.0), abs(fract(uv.x*16.0) - 0.5)*-1.0 + 0.5))*fade;
      s.alb *= 0.92 + 0.16*nz(uv*vec2(7.0, 3.0));
      s.alb *= 1.0 - seam*0.35;
      s.rough = 0.45;
      s.trans = 0.55;
      s.emis = s.alb*vec3(1.6, 0.8, 0.3)*e*clamp(1.0 - uv.y/15.0, 0.0, 1.0)*2.2;
    } break;
    default: break;
  }
  return s;
}
`;

export const PROP_FRAG = /* glsl */ `
precision highp float;
${LIB}
${AA}
uniform float uClipY;
uniform sampler2D uAtlas;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vMat;
varying vec3 vObj;
varying float vSeed;
varying vec2 vFade;
${SURFACE}
void main(){
  if (vW.y < uClipY) discard;
#ifdef LODFADE
  float dn = ign(gl_FragCoord.xy);
  if (dn >= vFade.x || dn < vFade.y) discard;
#endif
  vec3 N = normalize(dot(vN, vN) > 1e-8 ? vN : vec3(0.0, 1.0, 0.0));
  vec3 V = normalize(cameraPosition - vW);
  if (!gl_FrontFacing) N = -N;
  int id = int(vMat.x + 0.5);
  float px = max(length(vec2(dFdx(vUv.x), dFdy(vUv.x))), length(vec2(dFdx(vUv.y), dFdy(vUv.y))));
  px = max(px, 1e-5);
  Surf s = surface(id, vColor, vUv, vW, N, vObj, vMat.y, vMat.z, px);
  vec3 Nb = abs(s.h) > 0.0 ? bumpN(N, vW, s.h, 1.0) : N;
  float sh = sunShadow(vW, N);
  vec3 col = shadeSurface(vW, Nb, V, s.alb, s.rough, s.metal, s.ao, sh) + s.emis;
  if (s.trans > 0.0) col += transmit(V, s.alb, s.trans*(1.0 - max(dot(N, uSunDir), 0.0)*0.6), max(sh, 0.0)*0.8 + 0.05);
  gl_FragColor = vec4(applyFog(col, vW), 1.0);
}
`;

export const PROP_DEPTH_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
varying vec2 vFade;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
#ifdef LODFADE
  float dn = ign(gl_FragCoord.xy);
  if (dn >= vFade.x || dn < vFade.y) discard;
#endif
  gl_FragColor = vec4(1.0);
}
`;

let atlasUniform = { value: null };
export function setAtlas(tex) {
  atlasUniform.value = tex;
}

const cache = new Map();
// variants: instanced, lodfade, wheels, doubleSide
export function propMaterial({ instanced = false, lod = null, wheels = null, side = THREE.DoubleSide } = {}) {
  const key = `${instanced}|${lod ? lod.join(',') : ''}|${wheels ? JSON.stringify(wheels) : ''}|${side}`;
  let m = cache.get(key);
  if (m) return m;
  const defines = {};
  if (instanced) defines.INSTANCED = 1;
  if (lod) defines.LODFADE = 1;
  if (wheels) defines.WHEELS = 1;
  const extra = { uClipY: G.uClipY, uAtlas: atlasUniform, uLod: { value: new THREE.Vector4(...(lod || [0, 0, 1e9, 2e9])) } };
  if (wheels) {
    const piv = [];
    for (let i = 0; i < 8; i++) piv.push(new THREE.Vector4(...(wheels[i] || [0, 0, 0, 1])));
    extra.uPivot = { value: piv };
  }
  const color = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: PROP_FRAG, uniforms: uniforms(extra), defines, side });
  const depth = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: PROP_DEPTH_FRAG, uniforms: uniforms(extra, false), defines, side: THREE.DoubleSide, colorWrite: false });
  m = { color, depth };
  cache.set(key, m);
  return m;
}
