// ───────────────────────────────────────────────────────────────────────────
// Terrain rendering: instanced geomorphing chunks (1 m → 16 m spacing) sampling
// the era's height texture, with a procedural multi-material ground shader.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_FRAG_HEADER, GLSL_NOISE } from './glsl.js';
import { material } from './gfx.js';
import { clamp } from './util.js';
import { R_SLICE } from './config.js';

const CHUNK = 128;
const QUADS = [128, 64, 32, 16, 8];
const RANGE = [95, 240, 560, 1400, 1e9];

function chunkGeometry(n) {
  const pos = [];
  const idx = [];
  const V = n + 1;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(i / n, 0, j / n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * V + i;
      const b = a + 1;
      const c = a + V;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  // skirts
  const edge = (list) => {
    const start = pos.length / 3;
    for (const v of list) pos.push(pos[v * 3], 1, pos[v * 3 + 2]);
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i];
      const b = list[i + 1];
      const c = start + i;
      const d = start + i + 1;
      idx.push(a, b, c, b, d, c);
    }
  };
  const top = [], bot = [], left = [], right = [];
  for (let i = 0; i <= n; i++) {
    top.push(i);
    bot.push(n * V + (n - i));
    left.push((n - i) * V);
    right.push(i * V + n);
  }
  edge(top);
  edge(right);
  edge(bot);
  edge(left);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const VS = /* glsl */ `
uniform sampler2D uHeightMap;
uniform vec3 uCamLocal;
uniform float uQuads;
uniform float uRange;
uniform float uTime;
in vec3 aChunk;
out vec3 vWorld;
out vec3 vLocal;
float hAt(vec2 p){
  vec2 uv = ((p + 1024.0)*0.5 + 0.5)/1025.0;
  return textureLod(uHeightMap, uv, 0.0).r;
}
void main(){
  vec2 g = position.xz;
  vec2 p = aChunk.xy + g*${CHUNK.toFixed(1)};
  float cell = ${CHUNK.toFixed(1)}/uQuads;
  // geomorph toward the next coarser level near the far edge of this level's range
  float d = length(vec3(p.x, hAt(p), p.y) - uCamLocal);
  float m = clamp((d - uRange*aChunk.z*0.72)/(uRange*aChunk.z*0.26), 0.0, 1.0);
  vec2 gi = g*uQuads;
  vec2 odd = fract(gi*0.5)*2.0;
  p -= odd*cell*m;
  float len = length(p);
  float rimT = 0.0;
  if(len > ${(R_SLICE - 0.0).toFixed(1)}){ p *= ${R_SLICE.toFixed(1)}/len; rimT = 1.0; }
  float h = hAt(p);
  if(position.y > 0.5 && rimT < 0.5) h -= 2.0 + cell*0.8;
  vec3 lp = vec3(p.x, h, p.y);
  vLocal = lp;
  vec4 wp = modelMatrix*vec4(lp, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}
`;

// ── ground materials ──────────────────────────────────────────────────────
const GROUND_FN = /* glsl */ `
// each material returns albedo, roughness, height (for blending) and a normal slope
struct GS_ { vec3 a; float r; float h; vec2 s; vec3 e; float tr; };
vec2 ng(vec2 uv){ return (texture(uNoiseN, uv).rg - 0.5)*2.0; }
vec2 ngc(vec2 uv){ return (texture(uNoiseN, uv).ba - 0.5)*2.0; }
GS_ groundMat(int id, vec2 p, float fp){
  GS_ o; o.a = vec3(0.3); o.r = 0.92; o.h = 0.5; o.s = vec2(0.0); o.e = vec3(0.0); o.tr = 0.0;
  float mac = ntex(p/467.0).r;
  float mac2 = ntex(p/173.0 + 0.31).g;
  float mes = ntex(p/41.0).r;
  float fin = ntex(p/9.3 + 0.11).g;
  float mic = ntex(p/2.1).r;
  float near1 = 1.0 - smoothstep(0.015, 0.12, fp);   // detail at ~10cm
  float near2 = 1.0 - smoothstep(0.08, 0.6, fp);     // detail at ~0.5m
  if(id == 0 || id == 15){ // grass / lawn
    vec3 c1 = vec3(0.062,0.128,0.026), c2 = vec3(0.150,0.195,0.050), c3 = vec3(0.230,0.200,0.075);
    if(id == 15){ c1 = vec3(0.050,0.140,0.030); c2 = vec3(0.095,0.205,0.045); c3 = vec3(0.14,0.22,0.06); }
    vec3 c = mix(c1, c2, smoothstep(0.25,0.72, mes*0.6+mac2*0.4));
    c = mix(c, c3, smoothstep(0.55,0.85, mac*0.7+fin*0.3)*(id==15?0.35:0.85));
    float blades = ntex(p/1.15).b;
    float tuft = ntex(p/3.7+0.5).g;
    c *= 0.78 + 0.44*mix(0.5, blades*0.6+tuft*0.4, near2);
    c *= 0.86 + 0.28*mix(0.5, mic, near1);
    if(id == 15){ float st = step(0.5, fract((p.x*0.82+p.y*0.57)/7.0)); c *= 1.0 + (st-0.5)*0.16*(1.0-smoothstep(1.0,4.0,fp)); }
    else {
      float fl = smoothstep(0.80,0.86, ntex(p/6.1+0.7).g)*step(0.965, hash12(floor(p*5.0)))*near2;
      c = mix(c, mix(vec3(0.75,0.72,0.55), vec3(0.75,0.55,0.08), step(0.5, fin)), fl);
    }
    o.a = c; o.r = 0.9; o.h = mes*0.5 + blades*0.5; o.tr = 0.25;
    o.s = ng(p/3.7)*0.55*near2 + ng(p/1.3)*0.5*near1 + ng(p/37.0)*0.25;
  } else if(id == 1){ // dry grass
    vec3 c = mix(vec3(0.255,0.190,0.075), vec3(0.380,0.300,0.130), mes);
    c = mix(c, vec3(0.13,0.15,0.045), smoothstep(0.55,0.8,mac2));
    float blades = ntex(p/1.0).b; c *= 0.75 + 0.5*mix(0.5, blades, near2); c *= 0.85+0.3*mix(0.5,mic,near1);
    float bare = smoothstep(0.62,0.80,fin); c = mix(c, vec3(0.28,0.19,0.11), bare*0.6);
    o.a = c; o.h = mes; o.s = ng(p/2.9)*0.6*near2 + ng(p/0.9)*0.5*near1 + ng(p/31.0)*0.3; o.tr = 0.15;
  } else if(id == 2 || id == 22){ // soil / packed path
    vec3 c = id==2 ? mix(vec3(0.150,0.088,0.045), vec3(0.255,0.160,0.082), mes) : mix(vec3(0.275,0.205,0.130), vec3(0.380,0.290,0.185), mes);
    float st = ntex(p/1.7).b; float peb = smoothstep(0.33,0.55,st)*step(0.55, ntex(p/5.0).g);
    c *= 0.82 + 0.36*mix(0.5,mic,near1);
    c = mix(c, vec3(0.30,0.27,0.23), peb*near1*(id==22?0.8:0.6));
    c *= 0.9 + 0.2*mac2;
    o.a = c; o.h = fin; o.s = ng(p/2.3)*0.5*near2 + ngc(p/1.7)*0.7*near1*peb + ng(p/0.55)*0.35*near1;
  } else if(id == 3){ // mud
    vec3 c = mix(vec3(0.085,0.055,0.034), vec3(0.165,0.110,0.064), mes);
    float wet = smoothstep(0.46,0.62, ntex(p/13.0+0.2).r);
    float crack = (1.0 - smoothstep(0.0,0.09, ntex(p/4.2).b))*(1.0-wet)*near2;
    c *= 1.0 - crack*0.55; c *= 1.0 - wet*0.45; c *= 0.9+0.2*mix(0.5,mic,near1);
    o.a = c; o.r = mix(0.86, 0.16, wet); o.h = fin*0.5;
    o.s = (ng(p/3.1)*0.5 + ng(p/0.8)*0.35*near1)*(1.0-wet*0.85)*near2;
  } else if(id == 4){ // sand
    vec3 c = mix(vec3(0.43,0.33,0.19), vec3(0.55,0.43,0.26), mes);
    float rip = sin((p.x*1.7+p.y*0.8 + ntex(p/7.0).r*9.0)*2.2);
    c *= 1.0 + rip*0.07*near2; c *= 0.88+0.24*mix(0.5,mic,near1);
    o.a = c; o.h = mes; o.s = vec2(0.8,0.38)*cos((p.x*1.7+p.y*0.8 + ntex(p/7.0).r*9.0)*2.2)*0.16*near2 + ng(p/0.5)*0.25*near1;
  } else if(id == 5){ // rock
    vec3 c = mix(vec3(0.165,0.140,0.120), vec3(0.325,0.280,0.230), mes);
    c = mix(c, vec3(0.23,0.155,0.095), smoothstep(0.55,0.75,mac2));
    float cr = 1.0 - smoothstep(0.0,0.075, ntex(p/11.0).b);
    float cr2 = 1.0 - smoothstep(0.0,0.09, ntex(p/2.6).b);
    c *= 1.0 - cr*0.4*(1.0-smoothstep(0.5,2.0,fp)) - cr2*0.3*near2;
    c *= 0.82 + 0.36*mix(0.5, fin, near2); c *= 0.9+0.2*mix(0.5,mic,near1);
    float lich = smoothstep(0.66,0.8, ntex(p/3.3+0.4).g)*near2; c = mix(c, vec3(0.30,0.31,0.17), lich*0.5);
    o.a = c; o.r = 0.85; o.h = mes*0.7+fin*0.5;
    o.s = ng(p/17.0)*0.9 + ngc(p/11.0)*0.8*(1.0-smoothstep(0.6,2.5,fp)) + ng(p/3.0)*0.8*near2 + ng(p/0.7)*0.55*near1;
  } else if(id == 6){ // snow
    vec3 c = vec3(0.78,0.81,0.87) * (0.93 + 0.1*mes);
    o.s = ng(p/53.0)*0.34 + ng(p/11.0+0.3)*0.24*(1.0-smoothstep(0.4,1.6,fp)) + ng(p/2.2)*0.14*near2 + ng(p/0.4)*0.09*near1;
    float sp = step(0.987, hash12(floor(p*38.0))) * near1;
    o.e = vec3(1.0,0.82,0.62)*sp*0.45*step(0.55, hash12(floor(p*38.0)+floor(cameraPosition.xz*1.5)));
    o.a = c; o.r = 0.55; o.h = 0.65 + mes*0.3; o.tr = 0.08;
  } else if(id == 7){ // ice
    vec3 c = mix(vec3(0.30,0.52,0.63), vec3(0.66,0.77,0.83), mes);
    float cr = 1.0 - smoothstep(0.0,0.06, ntex(p/19.0).b);
    c = mix(c, vec3(0.05,0.22,0.36), cr*0.75*(1.0-smoothstep(1.0,5.0,fp)));
    o.a = c; o.r = 0.14; o.h = mes; o.s = ng(p/9.0)*0.35 + ng(p/1.4)*0.14*near2;
  } else if(id == 8){ // gravel
    float cell = ntex(p/3.2).b; float t = ntex(p/0.9).g;
    vec3 c = mix(vec3(0.20,0.175,0.145), vec3(0.42,0.38,0.32), t);
    c *= mix(1.0, 0.55+0.75*smoothstep(0.0,0.22,cell), near2);
    o.a = c; o.h = mix(0.5, cell, near2); o.s = ngc(p/3.2)*1.1*near2 + ng(p/0.6)*0.45*near1;
  } else if(id == 9){ // forest floor
    vec3 c = mix(vec3(0.070,0.050,0.025), vec3(0.150,0.100,0.042), fin);
    float moss = smoothstep(0.45,0.65, mes*0.6 + ntex(p/5.0+0.6).r*0.4);
    c = mix(c, mix(vec3(0.045,0.095,0.018), vec3(0.11,0.17,0.035), mic), moss);
    float leaf = smoothstep(0.58,0.7, ntex(p/0.9+0.2).g)*near1;
    c = mix(c, vec3(0.28,0.15,0.045), leaf*0.7);
    float tw = (1.0-smoothstep(0.0,0.045, ntex(p/2.4).b))*near1; c = mix(c, vec3(0.17,0.12,0.07), tw*0.6);
    o.a = c; o.h = moss*0.6+fin*0.4; o.s = ng(p/2.7)*0.7*near2 + ng(p/0.6)*0.65*near1 + ng(p/23.0)*0.35;
  } else if(id == 10 || id == 23){ // tilled soil / standing crop
    vec4 f = textureLod(uField, (p+1024.0)/2048.0, 0.0);
    float ang = f.r*3.14159265; int crop = int(f.g*255.0/16.0);
    int ringI = int(f.b*255.0+0.5);
    vec2 dir = vec2(cos(ang), sin(ang));
    float v = dot(p, vec2(-dir.y, dir.x));
    float along = dot(p, dir);
    if(ringI > 0){ // furrows in circles round a hub
      vec2 d = p - uRingC[ringI-1]; float rr = max(length(d), 0.001);
      dir = vec2(d.y, -d.x)/rr; v = rr; along = atan(d.y, d.x)*40.0;
    }
    float rowW = id==10 ? 1.1 : 0.55;
    float aa = 1.0 - smoothstep(rowW*0.18, rowW*0.65, fp);
    float fur = sin(v/rowW*6.2831853 + ntex(p/23.0).r*3.0);
    vec3 soil = mix(vec3(0.140,0.082,0.040), vec3(0.230,0.140,0.070), mes);
    vec3 cc = soil;
    if(crop == 1) cc = vec3(0.50,0.360,0.080);        // ripe barley
    else if(crop == 2) cc = vec3(0.165,0.270,0.040);   // young barley
    else if(crop == 3) cc = vec3(0.075,0.175,0.040);   // beans / greens
    else if(crop == 4) cc = vec3(0.330,0.230,0.060);   // stubble
    else if(crop == 5) cc = vec3(0.230,0.130,0.230);   // lavender / woad
    else if(crop == 6) cc = vec3(0.600,0.470,0.050);   // rapeseed
    else if(crop == 7) cc = soil*0.72;                // fresh ploughed
    float cover = (crop==0 || crop==7) ? 0.0 : smoothstep(-0.5, 0.35, fur);
    vec3 c = mix(soil*(0.85+0.25*mix(0.0,fur,aa)), cc*(0.82+0.36*mix(0.5,ntex(vec2(along/1.7, v/0.8)).g,near2)), mix((crop==0||crop==7)?0.0:0.72, cover, aa));
    c *= 0.85+0.3*mac2*0.8 + 0.15*mix(0.5,mic,near1);
    o.a = c; o.h = 0.5+0.3*fur*aa;
    o.s = vec2(-dir.y, dir.x)*cos(v/rowW*6.2831853)*0.75*aa + ng(p/0.8)*0.45*near1;
    o.tr = cover*0.2;
  } else if(id == 11){ // cobbles
    vec2 q = p/0.28; vec2 i = floor(q); float dmin = 9.0, d2 = 9.0; vec2 mc = vec2(0.0); vec2 rel = vec2(0.0);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c = i+vec2(x,y); vec2 o2 = c + hash22(c)*0.7+0.15; float d = length(q-o2);
      if(d<dmin){ d2=dmin; dmin=d; mc=c; rel=q-o2; } else if(d<d2) d2=d; }
    float joint = smoothstep(0.02,0.16, d2-dmin);
    float vis = 1.0 - smoothstep(0.05,0.22,fp);
    vec3 stone = mix(vec3(0.17,0.15,0.135), vec3(0.34,0.30,0.25), hash12(mc));
    vec3 c = mix(vec3(0.075,0.058,0.040), stone, joint);
    c = mix(vec3(0.20,0.175,0.145)*(0.8+0.4*mes), c, vis); c *= 0.85+0.3*mix(0.5,mic,near1);
    float wet = smoothstep(0.55,0.7,ntex(p/17.0).g);
    o.a = c*(1.0-wet*0.25); o.r = mix(0.86,0.52,wet); o.h = joint;
    o.s = -rel*1.35*joint*vis + ng(p/0.4)*0.2*near1;
  } else if(id == 12 || id == 21 || id == 24){ // paving slabs / plaza / marble
    float sz = id==21 ? 2.4 : (id==24 ? 1.8 : 0.9);
    vec2 q = p/sz; float row = floor(q.y); q.x += (id==12 ? hash11(row)*0.9 : row*0.5);
    vec2 cid = vec2(floor(q.x), row); vec2 f = fract(q);
    float jx = gridLine(q.x, 0.02/sz*1.6), jy = gridLine(q.y, 0.02/sz*1.6);
    float j = max(jx, jy);
    float hv = hash12(cid);
    vec3 c = id==24 ? vec3(0.66,0.62,0.55) : (id==21 ? vec3(0.34,0.29,0.23) : vec3(0.31,0.26,0.19));
    c *= 0.84 + 0.30*mix(0.5,hv,1.0-smoothstep(sz*0.2,sz*0.8,fp));
    c *= 0.88+0.24*mix(0.5,fin,near2);
    if(id==24){ float vein = 1.0-smoothstep(0.0,0.05, abs(ntex(p/6.0 + ntex(p/2.0).r*0.25).r-0.5)); c = mix(c, vec3(0.30,0.29,0.31), vein*0.45); }
    if(id==21){ vec2 q2 = p/14.4; float inl = max(gridLine(q2.x, 0.05), gridLine(q2.y,0.05)); c = mix(c, vec3(0.20,0.11,0.085), inl*0.75); }
    c = mix(c, c*0.45, j);
    o.a = c; o.r = id==24 ? 0.35 : 0.78; o.h = 1.0-j;
    o.s = ng(p/1.7)*0.18*near2 + ng(p/0.35)*0.18*near1;
  } else if(id == 13){ // asphalt
    float g = ntex(p/0.7).g; float st = smoothstep(0.55,0.75, ntex(p/21.0).r);
    vec3 c = vec3(0.045,0.046,0.050)*(0.82+0.36*mix(0.5,g,near1));
    c = mix(c, c*0.7, st); c *= 0.9+0.2*mes;
    o.a = c; o.r = mix(0.72,0.45,st); o.h = 0.5; o.s = ng(p/0.45)*0.35*near1;
  } else if(id == 14){ // concrete
    vec2 q = p/3.0; float j = max(gridLine(q.x, 0.012), gridLine(q.y, 0.012));
    float stain = ntex(p/11.0).g;
    vec3 c = vec3(0.30,0.29,0.27)*(0.85+0.25*stain)*(0.92+0.16*mix(0.5,mic,near1));
    c *= 0.93 + 0.14*hash12(floor(q));
    o.a = c*(1.0-j*0.45); o.r = 0.7; o.s = ng(p/0.6)*0.14*near1; o.h = 1.0-j;
  } else if(id == 16){ // tundra
    vec3 c = mix(vec3(0.170,0.130,0.060), vec3(0.285,0.220,0.095), mes);
    c = mix(c, vec3(0.085,0.105,0.040), smoothstep(0.5,0.68, ntex(p/11.0+0.3).g));
    c = mix(c, vec3(0.20,0.075,0.035), smoothstep(0.62,0.75, ntex(p/7.0+0.8).r)*0.8);
    float peb = smoothstep(0.35,0.55, ntex(p/2.0).b)*step(0.62,fin);
    c = mix(c, vec3(0.30,0.29,0.27), peb*near2);
    float tuft = ntex(p/1.4).b; c *= 0.78+0.44*mix(0.5,tuft,near2); c *= 0.85+0.3*mix(0.5,mic,near1);
    // drifts at two unrelated, rotated scales so no tiling shows from the air
    vec2 pr = mat2(0.80,-0.60,0.60,0.80)*p, pq = mat2(0.36,0.93,-0.93,0.36)*p;
    float drift = ntex(pr/131.0+0.21).r*0.42 + ntex(pq/37.0).g*0.30 + ntex(p/7.9).g*0.22 + mac*0.22;
    float snow = smoothstep(0.585,0.665, drift);
    o.a = mix(c, vec3(0.76,0.79,0.86), snow); o.r = mix(0.92,0.55,snow); o.h = mix(mes, 0.9, snow);
    o.s = (ng(p/2.2)*0.8*near2 + ng(p/0.65)*0.6*near1)*(1.0-snow*0.8) + ng(p/19.0)*0.3;
  } else if(id == 17){ // volcanic ash & basalt
    vec3 c = mix(vec3(0.045,0.035,0.032), vec3(0.135,0.105,0.088), mes);
    float cr = 1.0-smoothstep(0.0,0.08, ntex(p/6.0).b);
    c *= 1.0-cr*0.45*near2; c *= 0.8+0.4*mix(0.5,mic,near1);
    o.a = c; o.h = fin; o.s = ng(p/5.0)*0.8*near2 + ng(p/0.8)*0.6*near1 + ng(p/29.0)*0.5; o.r = 0.8;
  } else if(id == 18){ // marsh
    float pud = smoothstep(0.52,0.58, ntex(p/15.0+0.17).r*0.7 + ntex(p/4.0).g*0.3);
    vec3 c = mix(vec3(0.060,0.095,0.025), vec3(0.150,0.160,0.045), mes);
    float tuft = ntex(p/1.1).b; c *= 0.75+0.5*mix(0.5,tuft,near2);
    o.a = mix(c, vec3(0.018,0.030,0.024), pud); o.r = mix(0.9, 0.04, pud); o.h = 1.0-pud;
    o.s = (ng(p/1.9)*0.7*near2 + ng(p/0.5)*0.5*near1)*(1.0-pud) + ng(p/6.0+uTime*0.01)*0.03*pud; o.tr = 0.15*(1.0-pud);
  } else if(id == 19){ // moss
    vec3 c = mix(vec3(0.040,0.100,0.014), vec3(0.150,0.225,0.040), mes*0.5+fin*0.5);
    c = mix(c, vec3(0.09,0.065,0.03), smoothstep(0.66,0.78,mac2));
    c *= 0.72 + 0.56*mix(0.5, ntex(p/0.8).g, near2);
    o.a = c; o.h = fin; o.s = ng(p/3.0)*0.9*near2 + ng(p/0.4)*0.7*near1 + ng(p/17.0)*0.3; o.tr = 0.3; o.r = 0.95;
  } else if(id == 20){ // nano pavement: hex tiles with living seams
    vec2 q = p/2.2; vec2 r_ = vec2(1.0, 1.7320508); vec2 hh = r_*0.5;
    vec2 a_ = mod(q, r_)-hh, b_ = mod(q-hh, r_)-hh;
    vec2 gv = dot(a_,a_) < dot(b_,b_) ? a_ : b_; vec2 hid = q - gv;
    float edge = 0.5 - max(abs(gv.x), dot(abs(gv), normalize(vec2(1.0,1.7320508))));
    float vis = 1.0 - smoothstep(0.25,1.2,fp);
    float seam = (1.0 - smoothstep(0.012,0.03, edge))*vis;
    float pulse = pow(0.5+0.5*sin(uTime*1.6 - length(hid)*0.55 + hash12(floor(hid*3.0))*1.5), 4.0);
    vec3 c = vec3(0.33,0.36,0.38)*(0.9+0.18*hash12(floor(hid*7.0))*vis);
    c *= 0.94+0.12*mix(0.5,mic,near1);
    o.a = mix(c, vec3(0.06,0.10,0.11), seam); o.r = 0.35;
    o.e = vec3(0.12,0.85,0.95)*(seam*(0.16+1.5*pulse) + (1.0-vis)*0.012*(0.3+pulse));
    o.h = 1.0-seam; o.s = gv*0.12*vis;
  } else if(id == 25){ // bioluminescent moss
    vec3 c = mix(vec3(0.018,0.055,0.032), vec3(0.060,0.135,0.058), fin);
    c *= 0.7+0.6*mix(0.5, ntex(p/0.7).g, near2);
    float dots = smoothstep(0.76,0.9, ntex(p/1.9+0.4).g)*smoothstep(0.5,0.7, ntex(p/12.0).r);
    float pulse = 0.55+0.45*sin(uTime*1.1 + ntex(p/37.0).g*18.0);
    o.e = mix(vec3(0.05,0.75,0.62), vec3(0.28,0.32,1.0), ntex(p/53.0).r)*dots*pulse*0.85*mix(0.28,1.0,near2);
    o.a = c; o.h = fin; o.s = ng(p/2.0)*0.8*near2 + ng(p/0.35)*0.6*near1; o.tr = 0.2;
  }
  return o;
}
`;

const FS = /* glsl */ `
${GLSL_FRAG_HEADER}
uniform sampler2D uNormalMap;
uniform sampler2D uSplat0;
uniform sampler2D uSplat1;
uniform sampler2D uField;
uniform vec2 uRingC[15];
uniform int uMats[8];
uniform float uSnowLine;
uniform vec3 uRockTint;
uniform vec2 uRockEdge;
uniform vec3 uGroundTint;
in vec3 vWorld;
in vec3 vLocal;
layout(location=0) out vec4 outColor;
${GROUND_FN}
void main(){
  if(vWorld.y < uClipY) discard;
  vec2 p = vLocal.xz;
  float r2 = dot(p,p);
  if(r2 > ${(R_SLICE * R_SLICE + 2500).toFixed(1)}) discard;
  vec3 camL = (uSliceInv*vec4(cameraPosition,1.0)).xyz;
  float dist = length(vLocal - camL);
  float fp = max(length(fwidth(p))*0.7, 0.004);
  vec2 uv = ((p + 1024.0)*0.5 + 0.5)/1025.0;
  vec4 nm = texture(uNormalMap, uv);
  vec3 bn = normalize(nm.xyz*2.0-1.0);
  // organic edges for painted layers
  vec2 wob = (vec2(ntex(p/11.0).r, ntex(p/11.0+0.43).g) - 0.5)*3.2 + (vec2(ntex(p/2.7).g, ntex(p/2.7+0.2).r)-0.5)*0.9;
  vec2 suv = (p + wob + 1024.0)/2048.0;
  vec4 s0 = texture(uSplat0, suv), s1 = texture(uSplat1, suv);
  float w[8];
  w[0]=s0.r; w[1]=s0.g; w[2]=s0.b; w[3]=s0.a; w[4]=s1.r; w[5]=s1.g; w[6]=s1.b; w[7]=s1.a;
  // pick the three strongest layers
  int i0 = 0, i1 = -1, i2 = -1;
  for(int i=1;i<8;i++) if(w[i] > w[i0]) i0 = i;
  for(int i=0;i<8;i++) if(i != i0 && w[i] > 0.02 && (i1 < 0 || w[i] > w[i1])) i1 = i;
  for(int i=0;i<8;i++) if(i != i0 && i != i1 && w[i] > 0.04 && (i2 < 0 || w[i] > w[i2])) i2 = i;
  GS_ g = groundMat(uMats[i0], p, fp);
  float tw = w[i0] + g.h*0.55;
  vec3 alb = g.a; float rough = g.r; vec2 sl = g.s; vec3 emit = g.e; float trans = g.tr; float hh = g.h;
  if(i1 >= 0){
    GS_ b = groundMat(uMats[i1], p, fp);
    float k = clamp((w[i1] + b.h*0.55 - (w[i0] + g.h*0.55))*3.2 + 0.5, 0.0, 1.0)*step(0.02, w[i1]);
    k = mix(w[i1]/(w[i0]+w[i1]), k, clamp(w[i1]*6.0, 0.0, 1.0));
    alb = mix(alb, b.a, k); rough = mix(rough, b.r, k); sl = mix(sl, b.s, k); emit = mix(emit, b.e, k); trans = mix(trans, b.tr, k); hh = mix(hh, b.h, k);
  }
  if(i2 >= 0){
    GS_ b = groundMat(uMats[i2], p, fp);
    float k = w[i2]/(w[i0] + w[max(i1,0)] + w[i2] + 1e-3);
    alb = mix(alb, b.a, k); rough = mix(rough, b.r, k); sl = mix(sl, b.s, k); emit = mix(emit, b.e, k); trans = mix(trans, b.tr, k);
  }
  // exposed rock on steep ground
  float steep = 1.0 - bn.y;
  float rockK = smoothstep(uRockEdge.x, uRockEdge.y, steep + (ntex(p/13.0).g-0.5)*0.12 + (ntex(p/3.1).r-0.5)*0.06);
  vec3 cliffN = vec3(0.0);
  if(rockK > 0.01){
    // rock on gentle slopes is projected from above; cliff faces get their own
    // shading in (along-face, height) space so nothing stretches or tiles
    GS_ top = groundMat(5, p, fp);
    float cw = smoothstep(0.2, 0.4, steep);
    bool onZ = abs(bn.x) > abs(bn.z);   // never a per-pixel tangent: large coordinates would moire
    float run = onZ ? vLocal.z : vLocal.x;
    vec3 ft = onZ ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    float y = vLocal.y;
    float near2 = 1.0 - smoothstep(0.08, 0.6, fp), near1 = 1.0 - smoothstep(0.015, 0.14, fp);
    float lvis = 1.0 - smoothstep(0.5, 2.2, fp);
    // broad colour masses, iron staining and dark water streaks
    float m1 = ntex(vec2(run/113.0 + 0.2, y/47.0)).r;
    float m2 = ntex(vec2(run/29.0 + 0.37, y/17.0)).g;
    float f1 = ntex(vec2(run/8.0, y/5.0 + run/90.0)).g;
    float f2 = mix(0.5, ntex(vec2(run/2.3, y/1.6)).r, near2);
    vec3 fc = mix(vec3(0.150,0.128,0.110), vec3(0.360,0.305,0.240), smoothstep(0.25,0.75, m2*0.55+f1*0.45));
    fc = mix(fc, vec3(0.300,0.180,0.095), smoothstep(0.52,0.76,m1)*0.75);
    fc = mix(fc, vec3(0.400,0.370,0.320), smoothstep(0.60,0.80,ntex(vec2(run/61.0+0.7, y/23.0)).g)*0.6);
    float streak = smoothstep(0.5,0.78, ntex(vec2(run/4.3, y/53.0)).g)*smoothstep(0.4,0.6, ntex(vec2(run/37.0, 0.61)).r);
    fc *= 1.0 - streak*0.34;
    fc *= 0.74 + 0.52*f2;
    fc *= 0.9 + 0.2*mix(0.5, ntex(vec2(run/0.7, y/0.55)).g, near1);
    // beds of uneven thickness that undulate and pinch out
    float warp = ntex(vec2(run/83.0, y/61.0)).g*3.4 + ntex(vec2(run/19.0, y/23.0)).r*1.1;
    float lay = y/5.2 + warp;
    float lf = fract(lay);
    float ledge = smoothstep(0.34, 0.7, ntex(vec2(run/21.0, floor(lay)*0.173 + 0.11)).r);
    float under = (1.0 - smoothstep(0.02, 0.24, lf))*lvis*ledge;
    float cap = smoothstep(0.76, 0.97, lf)*lvis*ledge;
    fc *= mix(1.0, 0.86 + 0.28*hash11(floor(lay)*7.1 + 3.0), lvis);
    // slanting fractures that wander and die out
    float along = run/8.5 + ntex(vec2(y/27.0, run/71.0)).r*3.1 + ntex(vec2(y/6.0, run/23.0)).g*0.8 + y/24.0;
    float jf = fract(along);
    float jopen = smoothstep(0.46, 0.72, ntex(vec2(run/43.0, y/21.0)).g);
    float joint = (1.0 - smoothstep(0.0, 0.045, min(jf, 1.0-jf)))*lvis*jopen;
    float hair = (1.0 - smoothstep(0.0, 0.07, ntex(vec2(run/7.0, y/4.6)).b))*near2;
    fc *= 1.0 - under*0.36 - joint*0.36 - hair*0.22 + cap*0.17;
    // lichen on the lit upper beds, moss in the damp feet
    fc = mix(fc, vec3(0.290,0.300,0.170), smoothstep(0.66,0.82, ntex(p/7.3 + vec2(0.4, y/9.0)).g)*cap*0.7);
    fc = mix(fc, vec3(0.085,0.115,0.040), (1.0 - smoothstep(2.0, 11.0, y))*smoothstep(0.45,0.65, f1)*0.7);
    // relief: horizontally stretched bulges, broken faces, grit
    vec2 rs = ng(vec2(run/31.0, y/13.0))*0.7 + ng(vec2(run/9.0, y/4.2))*0.6*lvis + ng(vec2(run/2.6, y/1.7))*0.5*near2 + ng(vec2(run/0.8, y/0.65))*0.35*near1;
    vec3 rc = mix(top.a, fc, cw)*uRockTint;
    cliffN = (-(ft*rs.x + vec3(0.0, rs.y, 0.0))*0.62 + vec3(0.0, cap*0.7 - under*0.8, 0.0) + ft*(sign(jf - 0.5)*joint*0.7))*cw*rockK;
    alb = mix(alb, rc, rockK); rough = mix(rough, 0.86, rockK); sl = mix(sl, top.s*(1.0 - cw), rockK); emit *= 1.0-rockK; trans *= 1.0-rockK;
  }
  if(uSnowLine < 900.0){
    float sn = smoothstep(uSnowLine, uSnowLine+25.0, vLocal.y + (ntex(p/31.0).r-0.5)*40.0)*smoothstep(0.45,0.2,steep);
    alb = mix(alb, vec3(0.78,0.81,0.87), sn); rough = mix(rough, 0.5, sn);
  }
  // wet banks by the river
  float wet = 1.0 - smoothstep(0.05, 1.1, vLocal.y);
  wet *= step(-12.0, vLocal.y);
  alb *= mix(1.0, 0.52, wet); rough = mix(rough, 0.18, wet*0.8);
  alb *= mix(0.9, 1.1, ntex(p/611.0).g) * uGroundTint;

  Surf s = newSurf();
  s.albedo = alb; s.rough = rough; s.emit = emit; s.trans = trans;
  s.ng = normalize(mat3(modelMatrix_)*bn);
  vec3 nl = normalize(bn + vec3(-sl.x, 0.0, -sl.y)*0.55 + cliffN);
  s.n = normalize(mat3(modelMatrix_)*nl);
  s.ao = nm.a*(0.82 + 0.18*clamp(hh*1.4, 0.0, 1.0));
  s.spec = 0.5;
  vec3 col = shadeSurface(s, vWorld);
  col = applyAtmosphere(col, vWorld);
  outColor = vec4(col, 1.0);
}
`;

export class Terrain {
  constructor(slice, ground, group, opts = {}) {
    this.slice = slice;
    this.group = group;
    const tex = ground.tex;
    this.camLocal = new THREE.Vector3();
    const white = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    white.needsUpdate = true;
    this.chunks = [];
    for (let j = 0; j < 2048 / CHUNK; j++)
      for (let i = 0; i < 2048 / CHUNK; i++) {
        const x = -1024 + i * CHUNK;
        const z = -1024 + j * CHUNK;
        const nx = clamp(0, x, x + CHUNK);
        const nz = clamp(0, z, z + CHUNK);
        if (Math.hypot(nx, nz) > R_SLICE) continue;
        let lo = 1e9;
        let hi = -1e9;
        for (let u = 0; u <= 8; u++)
          for (let v = 0; v <= 8; v++) {
            const h = ground.height(x + (u / 8) * CHUNK, z + (v / 8) * CHUNK);
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
          }
        // cliffs need fine geometry much further out, or their lips saw-tooth
        let bias = 1;
        for (let u = 0; u < CHUNK && bias === 1; u += 6)
          for (let v = 0; v < CHUNK; v += 6) {
            const px = x + u, pz = z + v;
            if (px * px + pz * pz > R_SLICE * R_SLICE) continue;
            const h = ground.height(px, pz);
            if (Math.max(Math.abs(ground.height(px + 4, pz) - h), Math.abs(ground.height(px, pz + 4) - h)) > 5) { bias = 2.6; break; }
          }
        this.chunks.push({ x, z, lo: lo - 4, hi: hi + 4, bias });
      }
    this.levels = QUADS.map((q, L) => {
      const geo = chunkGeometry(q);
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(this.chunks.length * 3), 3);
      attr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aChunk', attr);
      geo.instanceCount = 0;
      const mat = material(slice, {
        vertex: VS,
        fragment: FS.replace(/modelMatrix_/g, 'uSliceM').replace('uniform int uMats[8];', 'uniform int uMats[8];\nuniform mat4 uSliceM;'),
        uniforms: {
          uCamLocal: { value: this.camLocal },
          uQuads: { value: q },
          uRange: { value: RANGE[L] > 1e8 ? 1e7 : RANGE[L] },
          uNormalMap: { value: tex.normal },
          uSplat0: { value: tex.splat0 },
          uSplat1: { value: tex.splat1 },
          uField: { value: tex.field || white },
          uRingC: { value: Array.from({ length: 15 }, (_, i) => new THREE.Vector2(...(ground.ringCentres[i] || [0, 0]))) },
          uMats: { value: tex.ids },
          uSnowLine: { value: opts.snowLine ?? 1e4 },
          uRockTint: { value: new THREE.Color(...(opts.rockTint || [1, 1, 1])) },
          uRockEdge: { value: new THREE.Vector2(...(opts.rockEdge || [0.17, 0.34])) },
          uGroundTint: { value: new THREE.Color(...(opts.tint || [1, 1, 1])) },
        },
        name: 'terrain',
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      return { geo, attr, mesh, mat };
    });
    this._box = new THREE.Box3();
  }

  // camLocal: camera in slice coords; frustum in slice coords; lodBias scales ranges
  update(camLocal, frustum, lodBias = 1, minLevel = 0) {
    this.camLocal.copy(camLocal);
    const counts = [0, 0, 0, 0, 0];
    for (const c of this.chunks) {
      this._box.min.set(c.x, c.lo, c.z);
      this._box.max.set(c.x + CHUNK, c.hi, c.z + CHUNK);
      if (frustum && !frustum.intersectsBox(this._box)) continue;
      const d = this._box.distanceToPoint(camLocal) * lodBias;
      let L = 0;
      while (L < 4 && d > RANGE[L] * c.bias) L++;
      L = Math.max(L, minLevel);
      const a = this.levels[L].attr.array;
      a[counts[L] * 3] = c.x;
      a[counts[L] * 3 + 1] = c.z;
      a[counts[L] * 3 + 2] = c.bias;
      counts[L]++;
    }
    this.levels.forEach((lv, L) => {
      lv.geo.instanceCount = counts[L];
      lv.mesh.visible = counts[L] > 0;
      if (counts[L]) {
        lv.attr.clearUpdateRanges();
        lv.attr.addUpdateRange(0, counts[L] * 3);
        lv.attr.needsUpdate = true;
      }
    });
  }
}
