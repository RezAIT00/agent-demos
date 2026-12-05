// ───────────────────────────────────────────────────────────────────────────
// The cut faces: each slab is sliced like a cake. The ground in cross-section
// holds the buried record of every era beneath it, oldest at the bottom.
// Below the slab, broken rock tapers away into hanging roots.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_FRAG_HEADER, GLSL_NOISE } from './glsl.js';
import { material } from './gfx.js';
import { MB, M } from './mesh.js';
import { archMaterials } from './mats.js';
import { R_SLICE, THICK } from './config.js';
import { rng, fbm2, fbm3, clamp, lerp, smoothstep, TAU, DEG } from './util.js';

export const BAND = 20;        // thickness of one era's layer
export const TOPSOIL = 4;
export const bandTop = (k, j) => -TOPSOIL - (k - 1 - j) * BAND;     // layer of era j seen on slice k
export const rockTop = (k) => -TOPSOIL - Math.max(0, k - 1) * BAND;  // top of the deep rock

// ── stations round the rim where the finds are concentrated ───────────────
const SHOW = 160 * DEG;                     // beside the climb path
const STATIONS = [SHOW, 149 * DEG, 137 * DEG, 112 * DEG, 96 * DEG, 63 * DEG, 44 * DEG, 12 * DEG, 321 * DEG, 262 * DEG, 214 * DEG];

const FACE_VS = /* glsl */ `
in vec3 aFace;        // arc metres, y, rim height
out vec3 vWorld;
out vec3 vLocal;
out vec3 vN;
out vec3 vFace;
void main(){
  vLocal = position;
  vFace = aFace;
  vec4 wp = modelMatrix*vec4(position,1.0);
  vWorld = wp.xyz;
  vN = mat3(modelMatrix)*normal;
  gl_Position = projectionMatrix*viewMatrix*wp;
}
`;

const FACE_FS = /* glsl */ `
${GLSL_FRAG_HEADER}
uniform int uK;                  // which slice this is (0..9)
uniform vec4 uNiche[24];         // arc centre, y bottom, half width, height
uniform float uNicheArch[24];
in vec3 vWorld;
in vec3 vLocal;
in vec3 vN;
in vec3 vFace;
layout(location=0) out vec4 outColor;
vec2 ng(vec2 uv){ return (texture(uNoiseN, uv).rg - 0.5)*2.0; }
vec2 ngc(vec2 uv){ return (texture(uNoiseN, uv).ba - 0.5)*2.0; }
// rounded stones in a matrix: returns coverage, writes id and slope
float pebbles(vec2 q, float density, out float id, out vec2 sl){
  vec2 i = floor(q); float best = 0.0; id = 0.0; sl = vec2(0.0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 c = i + vec2(x,y); vec2 h = hash22(c);
    if(hash12(c+7.1) > density) continue;
    vec2 d = q - c - h;
    float ang = h.x*3.14; mat2 R = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
    vec2 e = R*d*vec2(1.0, 1.6);
    float r = 0.28 + 0.30*h.y;
    float v = 1.0 - smoothstep(r-0.06, r, length(e));
    if(v > best){ best = v; id = hash12(c+3.3); sl = d/r; }
  }
  return best;
}
void main(){
  if(vWorld.y < uClipY) discard;
  float s = vFace.x, y = vFace.y, top = vFace.z;
  // niches: openings into rooms, tunnels and shafts
  float jag = (textureLod(uNoise, vec2(s,y)/3.1, 0.0).r - 0.5)*0.55;
  for(int i=0;i<24;i++){
    vec4 n = uNiche[i];
    if(n.z <= 0.0) continue;
    float dx = s - n.x;
    if(abs(dx) > n.z + 1.0) continue;
    float hy = y - n.y;
    if(uNicheArch[i] > 0.5){
      float springY = n.w - n.z;
      float inside = hy < springY ? step(abs(dx), n.z + jag)*step(0.0, hy + jag) : step(length(vec2(dx, hy - springY)), n.z + jag);
      if(inside > 0.5) discard;
    } else if(abs(dx) < n.z + jag && hy > jag && hy < n.w + jag) discard;
  }
  float fp = max(length(fwidth(vec2(s,y)))*0.7, 0.003);
  float near1 = 1.0 - smoothstep(0.02, 0.11, fp);
  float near2 = 1.0 - smoothstep(0.1, 0.7, fp);
  vec2 q = vec2(s, y);
  float warp = (ntex(vec2(s/260.0, 0.3)).r - 0.5)*8.0 + (ntex(vec2(s/47.0, y/90.0)).g - 0.5)*3.6 + (ntex(q/9.0).r-0.5)*1.1;
  float yw = y + warp;
  int k = uK;
  // which era's remains is this?  -1 topsoil, 0 deep rock
  int band = 0;
  float yInBand = 0.0;
  if(yw > ${(-TOPSOIL).toFixed(1)} - 0.001) band = -1;
  else {
    float depth = -${TOPSOIL.toFixed(1)} - yw;
    int idx = int(floor(depth/${BAND.toFixed(1)}));
    int j = k - 1 - idx;
    if(j >= 1){ band = j; yInBand = fract(depth/${BAND.toFixed(1)}); }
    else band = 0;
  }
  vec3 alb = vec3(0.2); float rough = 0.9; vec2 sl = vec2(0.0); vec3 emit = vec3(0.0); float ao = 1.0;
  float mes = ntex(q/23.0).r, fin = ntex(q/5.1+0.3).g, mic = ntex(q/0.9).r;
  float pid; vec2 psl;
  if(band == -1){
    alb = mix(vec3(0.055,0.032,0.018), vec3(0.13,0.082,0.043), fin);
    float root = 1.0 - smoothstep(0.0, 0.07, abs(ntex(vec2(s/1.9 + ntex(q/2.3).r*0.9, y/11.0)).r - 0.5));
    alb = mix(alb, vec3(0.24,0.17,0.09), root*0.7*near2);
    float peb = pebbles(q/0.55, 0.28, pid, psl); alb = mix(alb, vec3(0.24,0.21,0.17)*(0.6+0.8*pid), peb*near2);
    sl = psl*peb*near2 + ng(q/1.7)*0.6*near2;
  } else if(band == 0){
    // deep rock: gently dipping beds, hard ones broken into big jointed blocks,
    // soft shale partings recessed between them, a few faults offsetting all
    float dip = (ntex(vec2(s/1400.0, 0.71)).r - 0.5)*30.0;
    float faultS = floor(s/173.0);
    float throwv = (hash11(faultS*7.3 + float(uK)) - 0.5)*5.0*step(0.45, hash11(faultS + 11.0));
    float faultEdge = abs(fract(s/173.0 - (yw*0.0021)) - 0.5)*173.0;
    float yy = yw + dip + throwv + (ntex(q/61.0).g - 0.5)*2.6 + (ntex(q/11.0).r - 0.5)*0.55;
    float t = yy/6.2 + (ntex(vec2(yy/71.0, 0.23)).r - 0.5)*1.7;
    float bedId = floor(t), bf = fract(t);
    float h1 = hash11(bedId*1.37 + 5.0), h2 = hash11(bedId*2.11 + 9.0), h3 = hash11(bedId*3.7 + 1.0);
    float soft = step(0.66, h2);
    vec3 pal = h1 < 0.22 ? vec3(0.37,0.29,0.195) : h1 < 0.42 ? vec3(0.27,0.135,0.075) : h1 < 0.60 ? vec3(0.19,0.165,0.145)
             : h1 < 0.78 ? vec3(0.47,0.41,0.30) : h1 < 0.90 ? vec3(0.10,0.095,0.105) : vec3(0.33,0.215,0.115);
    vec3 c = pal*(0.82 + 0.36*h3);
    float joint = 0.0, bevX = 0.0, bevY = 0.0, shadeK = 1.0;
    float detail = 1.0 - smoothstep(1.2, 3.5, fp);
    if(soft > 0.5){
      c = mix(c*0.45, vec3(0.055,0.047,0.045), 0.45);
      float lam = gridLine(yy/0.36 + ntex(q/2.7).r*0.9, 0.32)*near2;
      c *= 1.0 - lam*0.4 + (ntex(vec2(s/9.0, yy/0.7)).g - 0.5)*0.5*near2;
      sl += ng(vec2(s/3.0, yy/0.5))*0.5*near2;
      shadeK = 0.62 + 0.38*smoothstep(0.0, 0.5, bf);
    } else {
      float bw = 3.0 + h3*9.0;
      float bx = s/bw + h1*17.0 + (ntex(vec2(s/19.0, yy/7.0)).g - 0.5)*0.7;
      float split = step(0.62, hash12(vec2(floor(bx), bedId)));
      float row = split*step(0.5, bf);
      float bfr = split > 0.5 ? fract(bf*2.0) : bf;
      vec2 cid = vec2(floor(bx), bedId*2.0 + row);
      float cx = fract(bx);
      float hv = hash12(cid);
      c *= 0.82 + 0.36*hv;
      c = mix(c, c.bgr*0.6 + c*0.45, (hash12(cid+4.0) - 0.5)*0.35);
      float bedM = (split > 0.5 ? 3.1 : 6.2);
      float ex = min(cx, 1.0 - cx)*bw + (ntex(q/1.9).r - 0.5)*0.35;
      float ey = min(bfr, 1.0 - bfr)*bedM + (ntex(q/2.3).g - 0.5)*0.35;
      float hasJoint = step(0.22, hash12(vec2(floor(bx + 0.5), bedId + 0.3)));
      joint = max((1.0 - smoothstep(0.05, 0.16 + fp, ex))*hasJoint, 1.0 - smoothstep(0.05, 0.14 + fp, ey));
      bevX = (cx < 0.5 ? -1.0 : 1.0)*(1.0 - smoothstep(0.1, 0.75, ex))*hasJoint;
      bevY = (bfr < 0.5 ? -1.0 : 1.0)*(1.0 - smoothstep(0.1, 0.7, ey));
      sl += (vec2(hv, hash12(cid+2.0)) - 0.5)*0.75*detail;
    }
    // conglomerate beds: rounded stones packed in sand
    if(h3 > 0.80 && soft < 0.5){
      float peb = pebbles(q/0.9, 0.75, pid, psl);
      c = mix(c, mix(vec3(0.16,0.14,0.12), vec3(0.50,0.40,0.28), pid), peb*near2);
      sl += psl*peb*near2;
    }
    // thin pale veins and iron bands
    float vein = 1.0 - smoothstep(0.0, 0.020 + fp*0.01, abs(ntex(vec2(s/57.0 + yy/90.0, yy/23.0 - s/130.0)).g - 0.5));
    c = mix(c, vec3(0.62,0.58,0.50), vein*0.45*step(0.55, ntex(q/37.0).r));
    float iron = gridLine(yy/12.4 + 0.2, 0.03 + fp*0.02); c = mix(c, vec3(0.24,0.085,0.03), iron*0.65);
    c *= 0.80 + 0.40*mes; c *= 0.86 + 0.28*mix(0.5,fin,near2); c *= 0.9 + 0.2*mix(0.5,mic,near1);
    c *= 1.0 - joint*0.58;
    float crack = 1.0 - smoothstep(0.0, 0.055, ntex(vec2(s/23.0, y/61.0) + ntex(q/5.0).g*0.06).b);
    c *= 1.0 - crack*0.5*(1.0-smoothstep(1.0,4.0,fp));
    float fz = (1.0 - smoothstep(0.15, 0.9 + fp, faultEdge))*step(0.45, hash11(faultS + 11.0));
    c = mix(c, vec3(0.05,0.04,0.035), fz*0.8);
    float peb = pebbles(q/1.3, 0.07, pid, psl); c = mix(c, vec3(0.30,0.26,0.20)*(0.7+0.7*pid), peb*near2); sl += psl*peb*near2;
    float nod = pebbles(q/5.5 + 2.7, 0.05, pid, psl); c = mix(c, vec3(0.34,0.28,0.20)*(0.6+0.7*pid), nod*0.85); sl += psl*nod;
    alb = c; rough = mix(0.9, 0.7, soft);
    sl.x += bevX*0.85*detail; sl.y += bevY*1.1*detail;
    sl += ng(q/7.0)*0.30 + ng(q/1.6)*0.28*near2 + ng(q/0.4)*0.35*near1;
    ao = shadeK*(1.0 - joint*0.4 - crack*0.2 - fz*0.3);
  } else if(band == 1){
    // ice age: pale loess and glacial till full of rounded cobbles
    vec3 c = mix(vec3(0.36,0.32,0.24), vec3(0.50,0.46,0.37), mes)*(0.9+0.2*fin);
    float lens = smoothstep(0.62,0.75, ntex(vec2(s/31.0, yw/3.3)).g);
    c = mix(c, vec3(0.45,0.55,0.62), lens*0.55);
    float peb = pebbles(q/0.95, 0.55, pid, psl);
    float peb2 = pebbles(q/2.8+4.0, 0.18, pid, psl);
    c = mix(c, mix(vec3(0.20,0.20,0.21), vec3(0.45,0.33,0.24), pid), max(peb*near2, peb2));
    alb = c*(0.88+0.24*mix(0.5,mic,near1)); rough = mix(0.95, 0.4, lens);
    sl = psl*max(peb,peb2)*near2 + ng(q/2.0)*0.4*near2 + ng(q/11.0)*0.35;
  } else if(band == 2){
    // bronze age: ochre occupation soil, ash lenses, brick crumbs
    vec3 c = mix(vec3(0.43,0.255,0.10), vec3(0.58,0.38,0.16), mes)*(0.88+0.24*fin);
    float ash = smoothstep(0.60,0.72, ntex(vec2(s/19.0, yw/1.4)).r);
    c = mix(c, vec3(0.20,0.18,0.16), ash*0.85);
    float lay = gridLine(yw/1.9 + ntex(q/37.0).g, 0.10); c = mix(c, c*0.62, lay*0.7);
    float peb = pebbles(q/0.4, 0.30, pid, psl); c = mix(c, vec3(0.55,0.20,0.08)*(0.6+0.8*pid), peb*near2);
    alb = c*(0.88+0.24*mix(0.5,mic,near1));
    sl = psl*peb*near2 + ng(q/1.5)*0.45*near2 + ng(q/9.0)*0.3;
  } else if(band == 3){
    // classical: red-brown rubble fill with mortar and tile
    vec3 c = mix(vec3(0.27,0.105,0.055), vec3(0.40,0.17,0.085), mes)*(0.88+0.24*fin);
    float peb = pebbles(q/0.8, 0.50, pid, psl);
    c = mix(c, pid < 0.35 ? vec3(0.62,0.58,0.50) : (pid < 0.7 ? vec3(0.55,0.17,0.07) : vec3(0.28,0.24,0.20)), peb*near2);
    float mortar = smoothstep(0.58,0.70, ntex(vec2(s/13.0, yw/2.1)+0.4).g); c = mix(c, vec3(0.56,0.50,0.40), mortar*0.55);
    float floorLine = gridLine(yw/6.6 + 0.3, 0.045); c = mix(c, vec3(0.65,0.60,0.50), floorLine*0.8);
    alb = c; sl = psl*peb*near2 + ng(q/1.9)*0.4*near2 + ng(q/9.0)*0.3;
  } else if(band == 4){
    // medieval: dark organic town soil with building stone
    vec3 c = mix(vec3(0.085,0.062,0.040), vec3(0.17,0.125,0.075), mes)*(0.88+0.24*fin);
    float peb = pebbles(q/1.1, 0.42, pid, psl); c = mix(c, vec3(0.30,0.28,0.24)*(0.55+0.8*pid), peb*(0.4+0.6*near2));
    float straw = smoothstep(0.66,0.8, ntex(vec2(s/0.7, yw/0.12)).r)*near1; c = mix(c, vec3(0.35,0.26,0.10), straw*0.6);
    float char_ = smoothstep(0.64,0.74, ntex(vec2(s/27.0, yw/1.1)+0.7).r); c = mix(c, vec3(0.018,0.015,0.014), char_);
    alb = c; sl = psl*peb*near2 + ng(q/1.3)*0.5*near2 + ng(q/7.0)*0.35;
  } else if(band == 5){
    // industrial: black clinker, cinders, broken brick
    vec3 c = mix(vec3(0.020,0.019,0.021), vec3(0.075,0.064,0.058), mes)*(0.8+0.4*fin);
    float peb = pebbles(q/0.45, 0.55, pid, psl);
    c = mix(c, pid < 0.55 ? vec3(0.035,0.035,0.04) : (pid < 0.85 ? vec3(0.34,0.085,0.045) : vec3(0.30,0.27,0.22)), peb*near2);
    float red = smoothstep(0.58,0.70, ntex(vec2(s/23.0, yw/3.0)+0.2).g); c = mix(c, vec3(0.25,0.060,0.032), red*0.75);
    float rust = smoothstep(0.68,0.82, ntex(q/4.7).r); c = mix(c, vec3(0.30,0.12,0.025), rust*0.6);
    alb = c; rough = 0.75; sl = psl*peb*near2*1.2 + ng(q/1.0)*0.6*near2 + ng(q/7.0)*0.3;
  } else if(band == 6){
    // present day: grey engineered fill, aggregate, scraps
    vec3 c = mix(vec3(0.20,0.20,0.21), vec3(0.33,0.32,0.31), mes)*(0.9+0.2*fin);
    float peb = pebbles(q/0.28, 0.70, pid, psl); c = mix(c, vec3(0.45,0.43,0.40)*(0.45+0.9*pid), peb*near2);
    float scrap = step(0.985, hash12(floor(q*2.6)))*near2; c = mix(c, 0.5+0.5*cos(6.28*(hash12(floor(q*2.6)+4.0)+vec3(0,0.33,0.67))), scrap);
    float lift = gridLine(yw/2.5, 0.07); c *= 1.0 - lift*0.35;
    float slab = smoothstep(0.70,0.72, ntex(vec2(s/70.0, yw/5.0)).r); c = mix(c, vec3(0.42,0.42,0.40), slab);
    alb = c; rough = 0.82; sl = psl*peb*near2*0.8*(1.0-slab) + ng(q/1.0)*0.3*near2;
  } else if(band == 7){
    // near future: dark vitrified strata with living cyan seams
    vec3 c = mix(vec3(0.008,0.035,0.045), vec3(0.025,0.095,0.105), mes);
    float v = 1.0 - smoothstep(0.0, 0.030 + fp*0.02, abs(ntex(vec2(s/41.0, yw/13.0) + ntex(q/11.0).g*0.14).r - 0.5));
    float v2 = 1.0 - smoothstep(0.0, 0.05, abs(ntex(vec2(s/9.0, yw/4.0)+0.3).g - 0.5));
    float hexv = gridLine(yw/2.2, 0.05)*step(0.52, ntex(vec2(s/9.0, yw/9.0)).r);
    float pulse = 0.55+0.45*sin(uTime*1.3 - s*0.06 + yw*0.3);
    alb = c*(0.8+0.4*fin); rough = 0.07;
    emit = vec3(0.05,0.80,0.90)*(v*1.7*pulse + v2*0.35*near2 + hexv*0.7) + vec3(0.0,0.05,0.07);
    sl = ng(q/3.0)*0.12 + ng(q/17.0)*0.2;
  } else {
    // far future: pearly iridescent glass laced with violet and gold
    float film = ntex(q/29.0).r*1.7 + ntex(q/6.0).g*0.4 + yw*0.02;
    vec3 ir = 0.5+0.5*cos(6.28318*(film + vec3(0.0,0.33,0.67)));
    float v = 1.0 - smoothstep(0.0, 0.035 + fp*0.02, abs(ntex(vec2(s/33.0, yw/11.0) + ntex(q/13.0).r*0.18).g - 0.5));
    float facet = ntex(q/7.0).b;
    float pulse = 0.55+0.45*sin(uTime*0.9 + s*0.04 - yw*0.4);
    alb = mix(vec3(0.20,0.16,0.30), ir*0.55, 0.55)*(0.75+0.5*smoothstep(0.0,0.5,facet)); rough = 0.06;
    emit = mix(vec3(0.75,0.25,1.0), vec3(1.0,0.72,0.25), ntex(q/53.0).g)*v*pulse*2.0 + ir*0.10;
    sl = ngc(q/7.0)*0.35 + ng(q/2.0)*0.1;
  }
  // ── things buried in the layers ─────────────────────────────────────────
  if(band >= 1){
    float bm = yInBand;                       // 0 at the top of this layer
    float dTop = bm*20.0, dBot = (1.0 - bm)*20.0;
    float feat = 1.0 - smoothstep(0.35, 1.1, fp);
    // big stones, each lit like a real lump
    float bpid; vec2 bsl;
    vec2 bw_ = (vec2(ntex(q/4.3).r, ntex(q/3.7+0.4).g) - 0.5)*0.75;
    float bould = pebbles(q/3.4 + vec2(float(band)*5.3, 1.7) + bw_, 0.12, bpid, bsl);
    if(bould > 0.001 && band < 7){
      vec3 sc = band == 1 ? vec3(0.30,0.31,0.34) : band == 2 ? vec3(0.50,0.34,0.17) : band == 3 ? vec3(0.55,0.50,0.40)
              : band == 4 ? vec3(0.27,0.25,0.21) : band == 5 ? vec3(0.22,0.07,0.045) : vec3(0.36,0.35,0.33);
      sc = mix(alb, sc*(0.45 + 0.65*bpid), 0.7)*(0.6+0.55*fin + 0.25*mic);
      alb = mix(alb, sc, bould);
      alb *= 1.0 - 0.55*smoothstep(0.72, 1.0, length(bsl))*step(0.01, bould);
      sl = mix(sl, bsl*1.15 + ng(q/0.8)*0.5, bould); rough = mix(rough, 0.8, bould);
    }
    // channel fills: lens-shaped bodies with slanting cross-beds
    vec2 lc = vec2(floor(s/46.0), float(band));
    float lh = hash12(lc);
    if(lh > 0.45){
      float lx = s - (lc.x + 0.5)*46.0 - (hash12(lc+1.0) - 0.5)*14.0;
      float hw = 8.0 + hash12(lc+2.0)*12.0, th = 2.0 + hash12(lc+3.0)*3.5;
      float yTop = 5.0 + hash12(lc+4.0)*9.0;
      float prof = yTop + th*sqrt(max(1.0 - (lx*lx)/(hw*hw), 0.0));
      float inL = step(abs(lx), hw)*smoothstep(0.0, 0.25 + fp, dTop - yTop)*smoothstep(0.0, 0.25 + fp, prof - dTop + (ntex(q/5.0).r - 0.5)*0.9);
      if(inL > 0.001){
        float cross = gridLine((s*0.5 + y*1.4)/1.1 + ntex(q/9.0).g, 0.22)*feat;
        vec3 lc3 = alb*1.45 + vec3(0.04,0.03,0.015);
        if(band >= 7) lc3 = alb*1.6 + vec3(0.02,0.03,0.04);
        alb = mix(alb, lc3*(1.0 - cross*0.35), inL*0.8);
        float lip = 1.0 - smoothstep(0.0, 0.35 + fp, abs(prof - dTop));
        alb *= 1.0 - lip*0.55*step(abs(lx), hw); ao *= 1.0 - lip*0.2;
      }
    }
    if(band == 1){
      // ice wedges: deep blue spikes pushed down from the old frozen surface
      float wc = floor(s/17.0); float wh = hash11(wc*3.1 + 2.0);
      float wx = s - (wc + 0.3 + 0.4*hash11(wc+8.0))*17.0 + (ntex(q/3.0).r - 0.5)*0.8;
      float depthW = 6.0 + wh*12.0;
      float halfW = (0.35 + wh*1.3)*clamp(1.0 - dTop/depthW, 0.0, 1.0);
      float ice = step(0.42, wh)*(1.0 - smoothstep(halfW - 0.12, halfW + 0.08 + fp, abs(wx)))*step(dTop, depthW);
      vec3 ic = mix(vec3(0.10,0.28,0.42), vec3(0.55,0.75,0.85), smoothstep(0.3,0.75, ntex(vec2(wx/0.9, y/5.0)).g));
      alb = mix(alb, ic, ice); rough = mix(rough, 0.08, ice); sl = mix(sl, ng(q/1.4)*0.4, ice);
      emit += vec3(0.02,0.07,0.12)*ice;
    }
    if(band >= 2 && band <= 5){
      // footings of buildings: runs of real brick or block work
      float wc = floor(s/23.0); float wh = hash11(wc*5.7 + float(band));
      if(wh > 0.40){
        float wx = s - (wc + 0.5)*23.0;
        float hw = 2.0 + hash11(wc+13.0+float(band))*6.0;
        float yb = 1.0 + hash11(wc+29.0)*3.0, yt = yb + 1.8 + wh*2.4 + floor(hash11(floor(s/1.38)+wc)*3.4)*0.55;
        float inW = step(abs(wx), hw)*step(yb, dTop)*step(dTop, yt);
        float edge_ = min(min(hw - abs(wx), dTop - yb), yt - dTop);
        float halo = (1.0 - smoothstep(0.0, 0.5 + fp, abs(min(edge_, 0.0))))*step(abs(wx), hw + 0.5)*step(yb - 0.5, dTop)*step(dTop, yt + 0.5);
        alb *= 1.0 - halo*0.45*(1.0 - inW);
        if(inW > 0.5){
          vec2 bs = band == 2 ? vec2(0.55,0.28) : band == 3 ? vec2(0.7,0.22) : band == 4 ? vec2(1.1,0.55) : vec2(0.46,0.17);
          float rw = floor(y/bs.y);
          vec2 bq = vec2(s/bs.x + 0.5*mod(rw, 2.0), y/bs.y);
          float mort = max(gridLine(bq.x, 0.07), gridLine(bq.y, 0.12));
          vec3 bc = band == 2 ? vec3(0.55,0.34,0.15) : band == 3 ? vec3(0.50,0.20,0.09) : band == 4 ? vec3(0.42,0.39,0.32) : vec3(0.36,0.10,0.055);
          bc *= 0.75 + 0.5*hash12(floor(bq));
          bc = mix(bc, vec3(0.62,0.56,0.45), mort*near2);
          alb = bc*(0.55+0.5*mes)*(0.85+0.3*fin); rough = 0.88; emit *= 0.0;
          alb *= mix(0.4, 1.0, smoothstep(0.0, 0.35, edge_));
          sl = (fract(bq) - 0.5)*0.7*near2 + ng(q/1.0)*0.3*near2;
          if(dTop - yb < 0.3) sl.y -= 0.9;
        }
      }
    }
    if(band >= 5 && band <= 7){
      // services seen end-on: mains, drains, ducts
      float pc = floor(s/9.5); float ph = hash11(pc*2.3 + float(band)*7.0);
      if(ph > 0.52){
        vec2 d = vec2(s - (pc + 0.25 + 0.5*hash11(pc+3.0))*9.5, dTop - (1.8 + hash11(pc+5.0)*7.0));
        float R = 0.35 + hash11(pc+7.0)*(band == 6 ? 1.25 : 0.7);
        float rr = length(d);
        if(rr < R*1.25){
          float kind = hash11(pc+9.0);
          vec3 pcol = kind < 0.3 ? vec3(0.62,0.45,0.03) : kind < 0.55 ? vec3(0.03,0.16,0.38) : kind < 0.75 ? vec3(0.36,0.34,0.31) : vec3(0.28,0.09,0.04);
          if(band == 5) pcol = kind < 0.5 ? vec3(0.07,0.07,0.08) : vec3(0.26,0.095,0.035);
          if(band == 7) { pcol = vec3(0.20,0.30,0.32); }
          float wall = step(R*0.74, rr)*step(rr, R);
          float bore = step(rr, R*0.74);
          float bed_ = step(R, rr);
          alb = mix(alb, vec3(0.45,0.40,0.28)*(0.8+0.4*mic), bed_);
          alb = mix(alb, pcol, wall);
          alb = mix(alb, vec3(0.012,0.012,0.014) + step(0.45, d.y/R*-1.0)*vec3(0.02,0.05,0.06), bore);
          if(band == 7) emit = mix(emit, vec3(0.05,0.9,1.0)*0.8*(0.6+0.4*sin(uTime*2.2+pc)), bore*smoothstep(R*0.5, 0.0, rr));
          else emit *= 1.0 - max(wall, bore);
          sl = d/R*mix(0.0, 1.2, wall) - d/R*bore*1.4;
          rough = mix(0.85, 0.35, wall);
        }
      }
    }
    if(band == 6){
      // the road structure at the top of the present-day layer
      float a1 = step(dTop, 0.35), a2 = step(0.35, dTop)*step(dTop, 1.1), a3 = step(1.1, dTop)*step(dTop, 2.0);
      float agg = pebbles(q/0.16, 0.8, pid, psl)*near1;
      alb = mix(alb, vec3(0.018,0.018,0.020)+agg*0.05, a1);
      alb = mix(alb, vec3(0.36,0.35,0.33)*(0.8+0.5*pid*agg), a2);
      alb = mix(alb, vec3(0.42,0.32,0.18)*(0.8+0.4*mic), a3);
      float rebar = gridLine(s/0.9, 0.07)*step(abs(dTop - 11.0), 1.0) + gridLine(dTop/0.45, 0.12)*step(abs(dTop - 11.0), 1.0);
      alb = mix(alb, vec3(0.16,0.07,0.03), min(rebar,1.0)*near2);
    }
    if(band == 8){
      // grown lattice: a hexagonal weave under the glass, nodes pulsing
      vec2 hq = q/2.6; hq.x *= 1.1547; hq.y += mod(floor(hq.x), 2.0)*0.5;
      vec2 hf_ = abs(fract(hq) - 0.5);
      float hex = abs(max(hf_.x*1.5 + hf_.y, hf_.y*2.0) - 1.0);
      float line = (1.0 - smoothstep(0.02, 0.07 + fp*0.2, hex))*smoothstep(0.45, 0.6, ntex(q/29.0).g);
      float node = step(0.93, hash12(floor(hq)+3.0))*smoothstep(0.35, 0.05, length(fract(hq)-0.5));
      emit += vec3(0.55,0.95,1.0)*line*0.55 + vec3(1.0,0.85,0.5)*node*(1.2+sin(uTime*2.0 + floor(hq.x)));
    }
    // fissures that cross the layers
    float fc = floor(s/31.0);
    float fx = s - (fc + 0.2 + 0.6*hash11(fc+float(band)*0.0))*31.0 + (ntex(vec2(y/13.0, fc*0.17)).r - 0.5)*4.5 + (ntex(q/2.1).g-0.5)*0.5;
    float fiss = (1.0 - smoothstep(0.03, 0.14 + fp*0.6, abs(fx)))*step(0.55, hash11(fc*1.7))*smoothstep(0.40, 0.6, ntex(vec2(y/47.0, fc*0.31)).g);
    alb *= 1.0 - fiss*0.7; ao *= 1.0 - fiss*0.3; sl.x += clamp(fx*6.0, -1.0, 1.0)*fiss;
  }
  // roots reaching down from the living surface
  {
    float depth = top - y;
    if(depth < 34.0){
      float rc = floor(s/2.9);
      float rh = hash11(rc*7.7 + 3.0);
      float len = rh > 0.62 ? 5.0 + (rh - 0.62)*75.0 : 0.0;
      if(len > 0.5 && depth < len){
        float k_ = clamp(depth/len, 0.0, 1.0);
        float rx = s - (rc + 0.5)*2.9 + (ntex(vec2(depth/9.0, rc*0.137)).r - 0.5)*3.2 + (ntex(vec2(depth/1.7, rc*0.31)).g - 0.5)*0.5;
        float w = mix(0.17, 0.02, k_);
        float root = 1.0 - smoothstep(w, w + 0.03 + fp*0.7, abs(rx));
        float br = 1.0 - smoothstep(w*0.45, w*0.45 + 0.03 + fp*0.7, abs(rx + (fract(depth/3.7) - 0.5)*2.4*step(0.5, hash12(vec2(rc, floor(depth/3.7))))));
        float rk = clamp(max(root, br*(1.0-k_))*min(1.0, (w + 0.05)/(fp*1.6 + 0.02)), 0.0, 1.0);
        alb = mix(alb, vec3(0.20,0.13,0.06)*(0.8+0.4*mic), rk*0.9);
        emit *= 1.0 - rk;
        sl.x += clamp(rx/w, -1.0, 1.0)*rk;
      }
    }
  }
  // boundaries between layers: a dark parting with a pale lens above it
  if(band >= 1){
    float edge = min(yInBand, 1.0 - yInBand)*${BAND.toFixed(1)};
    float part = 1.0 - smoothstep(0.15, 0.55 + fp, edge);
    alb = mix(alb, vec3(0.020,0.013,0.008), part*0.75);
    alb = mix(alb, alb*1.35 + 0.02, (1.0 - smoothstep(0.4, 1.8, abs(edge - 1.3)))*0.35);
    ao *= 1.0 - part*0.25;
  } else if(band == 0 && k > 1){
    float d = abs(yw - (${(-TOPSOIL).toFixed(1)} - float(k-1)*${BAND.toFixed(1)}));
    alb *= mix(0.35, 1.0, smoothstep(0.1, 0.9, d));
  }
  // seeping water: dark glossy stains running down from a few horizons
  float col_ = ntex(vec2(s/3.3, 0.71)).r;
  float src = -34.0 - ntex(vec2(s/37.0, 0.2)).g*150.0;
  float run = smoothstep(0.64, 0.80, col_*0.7 + ntex(vec2(s/11.0, 0.9)).g*0.3) * smoothstep(src+1.5, src-3.0, y) * (1.0 - smoothstep(18.0, 75.0, src - y + (ntex(q/6.0).r-0.5)*9.0));
  float trickle = 0.8 + 0.2*sin(y*2.3 + uTime*2.6 + col_*40.0);
  alb *= mix(1.0, 0.45, run); rough = mix(rough, 0.08*trickle, run);
  // damp moss near the lip
  float mossK = smoothstep(-9.0, -1.0, y - top)*smoothstep(0.50, 0.70, ntex(q/6.3).g);
  alb = mix(alb, mix(vec3(0.035,0.075,0.012), vec3(0.11,0.16,0.035), mic), mossK*0.85);
  // lip shadow under the turf
  ao *= mix(0.55, 1.0, smoothstep(0.0, 2.6, top - y));

  vec3 N = normalize(vN);
  vec3 Tn = normalize(cross(vec3(0,1,0), N));
  vec3 Bn = normalize(cross(N, Tn));
  Surf su = newSurf();
  su.albedo = alb; su.rough = rough; su.emit = emit; su.ao = ao;
  su.ng = N;
  su.n = normalize(N - (sl.x*Tn + sl.y*Bn)*0.55);
  su.spec = 0.6;
  vec3 c = shadeSurface(su, vWorld);
  // low sun catching the raw edge
  float rim = pow(clamp(1.0 - dot(N, normalize(cameraPosition - vWorld)), 0.0, 1.0), 3.0);
  c += uSunColor*alb*rim*max(dot(N, uSunDir)+0.35, 0.0)*0.22;
  c = applyAtmosphere(c, vWorld);
  outColor = vec4(c, 1.0);
}
`;

const UNDER_FS = /* glsl */ `
${GLSL_FRAG_HEADER}
in vec3 vWorld;
in vec3 vLocal;
in vec3 vN;
in vec3 vFace;
layout(location=0) out vec4 outColor;
void main(){
  if(vWorld.y < uClipY) discard;
  vec3 N = normalize(vN);
  vec3 ln = normalize(vec3(dot(N, vec3(1,0,0)), N.y, dot(N, vec3(0,0,1))));
  vec4 a = triNoise(vLocal, ln, 190.0), b = triNoise(vLocal, ln, 41.0), c = triNoise(vLocal, ln, 7.0);
  float bed = ntex(vec2((vLocal.y + a.r*30.0)/57.0, 0.3)).r;
  vec3 alb = mix(vec3(0.085,0.068,0.060), vec3(0.27,0.20,0.14), smoothstep(0.3,0.68,bed));
  alb = mix(alb, vec3(0.20,0.095,0.055), smoothstep(0.55,0.72, ntex(vec2((vLocal.y+b.r*9.0)/17.0, 0.7)).g)*0.7);
  alb *= (0.6 + 0.8*b.r)*(0.8+0.4*c.g);
  float crack = 1.0 - smoothstep(0.0, 0.09, b.b);
  alb *= 1.0 - crack*0.5;
  float moss = smoothstep(-80.0, -8.0, vLocal.y + ${THICK.toFixed(1)} - 20.0)*smoothstep(0.52,0.72, a.g*0.5+b.g*0.5);
  alb = mix(alb, vec3(0.05,0.09,0.018), moss);
  Surf s = newSurf();
  s.albedo = alb; s.rough = 0.9; s.ng = N;
  s.n = normalize(N + (vec3(b.r, c.r, b.g) - 0.5)*0.9 + (vec3(c.g, c.b, a.r)-0.5)*0.35);
  s.ao = 0.75 + 0.25*c.b - crack*0.3;
  vec3 col = shadeSurface(s, vWorld);
  // the sunlit cloud sea throws gold back up
  float dn = max(-s.n.y, 0.0);
  col += alb*vec3(1.0,0.56,0.22)*(dn*0.55 + max(dot(-normalize(vec3(s.n.x,0.0,s.n.z)+1e-4), -uSunDir),0.0)*0.12);
  col = applyAtmosphere(col, vWorld);
  outColor = vec4(col, 1.0);
}
`;

// The relief of the face comes from two noise tables shared by every slice
// (each slice reads them rotated), so building ten faces costs one.
const NT = 1400, NY = 150;
let DEEP = null, SOFT = null;
function tables() {
  if (DEEP) return;
  DEEP = new Float32Array(NT * (NY + 1));
  SOFT = new Float32Array(NT * (NY + 1));
  for (let i = 0; i < NT; i++) {
    const theta = (i / NT) * TAU;
    const cx = Math.cos(theta) * R_SLICE, cz = Math.sin(theta) * R_SLICE;
    for (let j = 0; j <= NY; j++) {
      const y = -(j / NY) * (THICK + 4);
      const hard = fbm2(y / 13 + 3.1, Math.cos(theta) * 9.0 + Math.sin(theta) * 6.0, 3);
      DEEP[j * NT + i] = 3.4 - hard * 6.0 + fbm3(cx / 31, y / 19, cz / 31, 3) * 5.0 + Math.abs(fbm3(cx / 9, y / 5, cz / 9, 2)) * 1.8;
      SOFT[j * NT + i] = 1.1 + fbm3(cx / 14, y / 7, cz / 14, 2) * 1.7;
    }
  }
}
function tableAt(t, theta, y) {
  const u = (((theta / TAU) % 1) + 1) % 1 * NT;
  const v = clamp((-y / (THICK + 4)) * NY, 0, NY - 0.001);
  const i = Math.floor(u) % NT, j = Math.floor(v);
  const i1 = (i + 1) % NT;
  const a = u - Math.floor(u), b = v - j;
  return lerp(lerp(t[j * NT + i], t[j * NT + i1], a), lerp(t[(j + 1) * NT + i], t[(j + 1) * NT + i1], a), b);
}

// radial inset of the face (metres inward from the clean circle)
function faceInset(theta, y, top, k, niches) {
  const s = theta * R_SLICE;
  tables();
  const deep = y < rockTop(k);
  let d;
  if (deep) {
    d = tableAt(DEEP, theta + k * 0.613, y);
  } else {
    const j = clamp(k - 1 - Math.floor((-TOPSOIL - y) / BAND), 1, 8);
    const smooth = j >= 7 ? 0.25 : 1;
    const ledge = Math.abs(((-TOPSOIL - y) % BAND) - BAND / 2) / (BAND / 2);
    d = (tableAt(SOFT, theta + k * 0.613, y) - smoothstep(0.86, 1, ledge) * 0.7) * smooth;
  }
  d = Math.max(-0.4, d);
  d *= smoothstep(0, 5, top - y);
  // keep the surface flat and flush around openings and finds
  for (const n of niches) {
    let dx = s - n.s;
    const per = TAU * R_SLICE;
    dx -= Math.round(dx / per) * per;
    const ex = Math.max(0, Math.abs(dx) - n.hw - 0.5);
    const ey = Math.max(0, Math.max(n.y - 0.5 - y, y - (n.y + n.h + 0.5)));
    const e = Math.hypot(ex, ey);
    if (e < 3) d = lerp(n.inset, d, smoothstep(0, 3, e));
  }
  return d;
}

// ── finds ─────────────────────────────────────────────────────────────────
// Each is written in a face frame: x along the face, y up, z out of the ground.
function faceFrame(mb, theta, y, inset = 0) {
  const r = R_SLICE - inset;
  mb.push(Math.cos(theta) * r, y, Math.sin(theta) * r, Math.PI / 2 - theta);
}

function ammonite(mb, x, y, rad, tilt, r) {
  mb.set(M.BONE, r.pick([0xb99a6c, 0x9c8a72, 0xc7ad7f, 0x8d6e52]));
  const turns = 2.6;
  const n = Math.round(54 + rad * 8);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * TAU + tilt;
    const rr = rad * Math.pow(0.12 + 0.88 * t, 1.55);
    pts.push([x + Math.cos(a) * rr * 0.82, y + Math.sin(a) * rr * 0.82, 0.12 + rad * 0.05 * t]);
  }
  mb.tube(pts, (t) => rad * (0.035 + 0.19 * t) * (1 + 0.14 * Math.max(0, Math.sin(t * n * 1.35))), 7, true);
  mb.detail(2);
  mb.set(M.BONE, 0x6f5a41);
  for (let i = 8; i < n; i += 2) {
    const t = i / n;
    const a = t * turns * TAU + tilt;
    const rr = rad * Math.pow(0.12 + 0.88 * t, 1.55) * 0.82;
    const w = rad * (0.035 + 0.19 * t);
    mb.beam([x + Math.cos(a) * (rr - w), y + Math.sin(a) * (rr - w), 0.12 + w * 1.02], [x + Math.cos(a + 0.09) * (rr + w), y + Math.sin(a + 0.09) * (rr + w), 0.12 + w * 1.02], w * 0.12);
  }
  mb.detail(1);
}

function bone(mb, a, b, r0, knob = 1.7) {
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  mb.tube([a, m, b], (t) => r0 * (1 + 0.55 * Math.pow(Math.abs(t - 0.5) * 2, 3)), 6, true);
  mb.ellipsoid(a[0], a[1], a[2], r0 * knob, r0 * knob, r0 * knob, 6, 4);
  mb.ellipsoid(b[0], b[1], b[2], r0 * knob, r0 * knob * 0.8, r0 * knob, 6, 4);
}

// a 14 m theropod lying in its death pose
function dinoSkeleton(mb, r) {
  mb.detail(1);
  // matrix slab of paler stone the bones rest in
  mb.set(M.ROCK, 0xb59a74);
  mb.ellipsoid(0, 3.4, -0.9, 8.6, 4.6, 1.15, 18, 10);
  mb.set(M.BONE, 0xf0dcb4);
  const spine = [
    [-7.6, 5.4, 0.35], [-6.2, 4.2, 0.4], [-4.6, 3.35, 0.45], [-2.8, 3.1, 0.5], [-1.0, 3.35, 0.55],
    [0.8, 3.9, 0.55], [2.4, 4.4, 0.55], [3.6, 5.1, 0.55], [4.1, 6.0, 0.55], [4.9, 6.45, 0.55],
  ];
  const curve = new THREE.CatmullRomCurve3(spine.map((p) => new THREE.Vector3(...p)));
  const N = 62;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const p = curve.getPoint(t);
    const tg = curve.getTangent(t);
    const sz = 0.07 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.1));
    mb.push(p.x, p.y, p.z, 0, 0, Math.atan2(tg.y, tg.x));
    mb.ellipsoid(0, 0, 0, sz * 0.55, sz, sz, 7, 5);
    mb.beam([0, sz * 0.6, 0], [-0.06, sz * 2.6, 0], sz * 0.34, sz * 0.12);
    mb.pop();
  }
  // ribs
  for (let i = 0; i < 13; i++) {
    const t = 0.40 + i * 0.026;
    const p = curve.getPoint(t);
    const len = 1.1 + Math.sin((i / 12) * Math.PI) * 1.3;
    const pts = [];
    for (let k = 0; k <= 7; k++) {
      const u = k / 7;
      pts.push([p.x - Math.sin(u * 1.9) * len * 0.34, p.y - u * len, p.z - 0.1 + Math.sin(u * Math.PI) * 0.35]);
    }
    mb.tube(pts, (u) => 0.085 * (1 - u * 0.6), 5, true);
  }
  // pelvis
  mb.ellipsoid(-0.9, 3.15, 0.6, 0.75, 0.55, 0.28, 8, 6);
  bone(mb, [-0.9, 3.0, 0.8], [0.55, 1.4, 0.9], 0.14);
  bone(mb, [-1.2, 2.9, 0.7], [-2.3, 1.7, 0.7], 0.1);
  // hind legs
  bone(mb, [-0.8, 2.95, 0.9], [0.5, 1.2, 1.0], 0.2);
  bone(mb, [0.5, 1.2, 1.0], [-0.55, -0.1, 0.95], 0.15);
  bone(mb, [-0.55, -0.1, 0.95], [0.25, -0.55, 0.9], 0.1);
  for (let i = 0; i < 3; i++) bone(mb, [0.25, -0.55, 0.9], [1.25, -0.75 + i * 0.22, 0.8], 0.055, 1.4);
  bone(mb, [-1.4, 2.9, 0.45], [-2.0, 1.0, 0.45], 0.18);
  bone(mb, [-2.0, 1.0, 0.45], [-3.3, 0.35, 0.45], 0.13);
  // arms
  bone(mb, [2.6, 3.8, 0.8], [3.2, 2.9, 0.9], 0.08);
  bone(mb, [3.2, 2.9, 0.9], [3.9, 2.95, 0.95], 0.06);
  // skull with jaws and teeth
  const sk = (x, y) => [x, y, 0.62];
  mb.ellipsoid(5.35, 6.55, 0.5, 0.78, 0.55, 0.32, 10, 7);
  mb.tube([sk(5.5, 6.75), sk(6.5, 6.8), sk(7.35, 6.35)], (t) => 0.2 - t * 0.09, 7, true);
  mb.tube([sk(5.3, 6.15), sk(6.4, 6.25), sk(7.35, 6.2)], (t) => 0.13 - t * 0.05, 6, true);
  mb.tube([sk(5.0, 6.15), sk(5.9, 5.3), sk(7.15, 5.25)], (t) => 0.2 - t * 0.1, 7, true);
  mb.set(M.BONE, 0x4a3b29);
  mb.ellipsoid(5.55, 6.72, 0.8, 0.17, 0.15, 0.06, 8, 5);
  mb.ellipsoid(6.2, 6.62, 0.82, 0.26, 0.11, 0.05, 8, 5);
  mb.set(M.BONE, 0xe3d5b4);
  for (let i = 0; i < 11; i++) {
    const x = 5.75 + i * 0.15;
    mb.beam([x, 6.17, 0.72], [x - 0.02, 5.92 - r() * 0.07, 0.72], 0.07, 0.01);
    mb.beam([x - 0.05, 5.4 - i * 0.004, 0.72], [x - 0.02, 5.62 + r() * 0.06, 0.72], 0.065, 0.01);
  }
}

function mammothTusk(mb, x, y, s, r) {
  mb.set(M.BONE, 0xd8c49a);
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const a = -0.5 + t * 3.5;
    pts.push([x + Math.cos(a) * 1.6 * s * (1 - t * 0.12), y + Math.sin(a) * 1.25 * s, 0.22 + t * 0.35 * s]);
  }
  mb.tube(pts, (t) => 0.17 * s * (1 - t * 0.88), 9, true);
  mb.detail(2);
  mb.set(M.BONE, 0x9c835e);
  for (let i = 1; i < 6; i++) {
    const p = pts[i];
    mb.ellipsoid(p[0], p[1], p[2], 0.178 * s * (1 - (i / 18) * 0.88), 0.01, 0.178 * s * (1 - (i / 18) * 0.88), 8, 3);
  }
  mb.detail(1);
}

function flints(mb, x, y, count, r) {
  mb.detail(2);
  for (let i = 0; i < count; i++) {
    mb.set(M.ROCK, r.pick([0x2e2c2e, 0x4a4442, 0x5f4d3b, 0x23252a]));
    const cx = x + r.range(-2.6, 2.6), cy = y + r.range(-0.9, 0.9);
    const len = r.range(0.14, 0.34), a = r.range(0, TAU);
    const P = (u, v, w) => [cx + Math.cos(a) * u - Math.sin(a) * v, cy + Math.sin(a) * u + Math.cos(a) * v, 0.06 + w];
    const tip = P(len, 0, 0), tail = P(-len * 0.7, 0, 0), l = P(0, len * 0.42, 0), rr = P(0, -len * 0.42, 0), ridge = P(0, 0, len * 0.32);
    mb.tri(tip, l, ridge);
    mb.tri(l, tail, ridge);
    mb.tri(tail, rr, ridge);
    mb.tri(rr, tip, ridge);
  }
  mb.detail(1);
}

function potsherds(mb, x, y, count, r) {
  mb.detail(2);
  for (let i = 0; i < count; i++) {
    mb.set(M.POTTERY, r.pick([0xb45f2e, 0xc77b45, 0x9a4a24, 0xd09a62]), 1);
    const cx = x + r.range(-3.4, 3.4), cy = y + r.range(-1.4, 1.4);
    const rad = r.range(0.16, 0.5), a0 = r.range(0, TAU), span = r.range(0.7, 1.9);
    mb.push(cx, cy, 0.05, r.range(-0.4, 0.4), r.range(-0.3, 0.3), r.range(-1.2, 1.2));
    const n = 5;
    for (let k = 0; k < n; k++) {
      const u0 = a0 + (k / n) * span, u1 = a0 + ((k + 1) / n) * span;
      const h = r.range(0.16, 0.34);
      mb.quad([Math.cos(u0) * rad, 0, Math.sin(u0) * rad * 0.4 + 0.1], [Math.cos(u0) * rad, h, Math.sin(u0) * rad * 0.4 + 0.14], [Math.cos(u1) * rad, h * 0.9, Math.sin(u1) * rad * 0.4 + 0.14], [Math.cos(u1) * rad, 0, Math.sin(u1) * rad * 0.4 + 0.1]);
    }
    mb.pop();
  }
  mb.detail(1);
}

function jar(mb, x, y, s, color = 0xb0602f) {
  mb.set(M.POTTERY, color, 1);
  mb.push(x, y, 0.25);
  mb.lathe(0, 0, [[0.05, 0], [0.34 * s, 0.12 * s], [0.52 * s, 0.55 * s], [0.46 * s, 0.95 * s], [0.2 * s, 1.18 * s], [0.18 * s, 1.34 * s], [0.27 * s, 1.42 * s]], 14);
  mb.pop();
}

function mudbrickWall(mb, x, y, w, courses, r) {
  for (let c = 0; c < courses; c++) {
    let u = x - w / 2 + (c % 2) * 0.2;
    const miss = Math.max(0, c - 3) * 0.14;
    while (u < x + w / 2) {
      if (r() > miss) {
        mb.set(M.MUDBRICK, r.pick([0xc08f55, 0xad7a44, 0xcfa06a, 0x9f7040]));
        mb.box(u + 0.19, y + c * 0.15, 0.12, 0.37, 0.135, 0.34 + r() * 0.07, 63);
      }
      u += 0.41;
    }
  }
}

function romanTiles(mb, x, y, count, r) {
  for (let i = 0; i < count; i++) {
    const cx = x + r.range(-3, 3), cy = y + r.range(-0.9, 0.9);
    mb.set(M.PLAIN, r.pick([0xa9441f, 0xbd5528, 0x933a1c]));
    mb.push(cx, cy, 0.14, 0, r.range(-0.2, 0.2), r.range(-0.7, 0.7));
    if (r() < 0.55) {
      mb.box(0, 0, 0, 0.55, 0.07, 0.42, 63);
      mb.box(-0.27, 0.07, 0, 0.05, 0.07, 0.42, 63);
      mb.box(0.27, 0.07, 0, 0.05, 0.07, 0.42, 63);
    } else {
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI;
        pts.push([Math.cos(a) * 0.12, Math.sin(a) * 0.11]);
      }
      for (let k = 0; k < 8; k++) mb.quad([pts[k][0], pts[k][1], 0.26], [pts[k][0], pts[k][1], -0.26], [pts[k + 1][0], pts[k + 1][1], -0.26], [pts[k + 1][0], pts[k + 1][1], 0.26]);
    }
    mb.pop();
  }
}

// a recess: back wall, floor, sides and roof (local z = 0 at the face)
function recess(mb, x, y, w, h, depth, wallMat, wallColor, floorMat, floorColor) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = -depth;
  mb.set(wallMat, wallColor);
  mb.quad([x0, y, z0], [x1, y, z0], [x1, y + h, z0], [x0, y + h, z0]);
  mb.quad([x0, y, 0], [x0, y, z0], [x0, y + h, z0], [x0, y + h, 0]);
  mb.quad([x1, y, z0], [x1, y, 0], [x1, y + h, 0], [x1, y + h, z0]);
  mb.set(wallMat, new THREE.Color(wallColor).multiplyScalar(0.55));
  mb.quad([x0, y + h, 0], [x0, y + h, z0], [x1, y + h, z0], [x1, y + h, 0]);
  mb.set(floorMat, floorColor);
  mb.quad([x0, y, 0], [x1, y, 0], [x1, y, z0], [x0, y, z0]);
}

// a Roman room broken open, its mosaic floor tipped toward us
function mosaicRoom(mb, r, design) {
  mb.detail(1);
  const w = 8.2, h = 3.6, depth = 5.2;
  recess(mb, 0, 0, w, h, depth, M.PLASTER, 0x9d3a22, M.PLAIN, 0x4d4035);
  // painted dado and frieze on the back wall
  mb.set(M.PLASTER, 0xd7b46a);
  mb.box(0, 2.45, -depth + 0.03, w - 0.1, 0.16, 0.05, 63);
  mb.set(M.PLASTER, 0x1f2a22);
  mb.box(0, 0.9, -depth + 0.03, w - 0.1, 0.8, 0.04, 63);
  for (let i = -3; i <= 3; i++) {
    mb.set(M.PLASTER, 0xe0c98e);
    mb.box(i * 1.15, 0.95, -depth + 0.07, 0.05, 1.45, 0.03, 63);
  }
  // hypocaust pillars under the floor
  mb.set(M.BRICK, 0xa4492a);
  for (let i = -6; i <= 6; i++) for (let k = 0; k < 3; k++) mb.box(i * 0.6, 0, -0.35 - k * 1.1, 0.22, 0.62, 0.22, 55);
  // the floor itself, tilted so the tesserae read from outside
  const y0 = 0.68, y1 = 1.55;
  mb.set(M.PLAIN, 0xcbbd9d);
  mb.quad([-3.9, y0 - 0.14, -0.05], [3.9, y0 - 0.14, -0.05], [3.9, y0, -0.05], [-3.9, y0, -0.05]);
  mb.set(M.MOSAIC, 0xffffff, design, 40);
  mb.quad([-3.9, y0, -0.05], [3.9, y0, -0.05], [3.9, y1, -4.3], [-3.9, y1, -4.3], [[0.06, 0.1], [7.86, 0.1], [7.86, 4.4], [0.06, 4.4]]);
  // oil lamps on tall stands
  for (const x of [-3.6, 0.2, 3.7]) {
    mb.set(M.BRONZE, 0x6a4a20);
    mb.cyl(x, 0.9, -3.6, 0.06, 0.04, 1.5, 6, 0);
    mb.set(M.EMIT, 0xffb050, 1, x * 40 + 160, 0.8);
    mb.ellipsoid(x, 2.5, -3.6, 0.09, 0.17, 0.09, 6, 4);
  }
  // fallen column drum and amphora
  mb.set(M.MARBLE, 0xd9d2c2);
  mb.cyl(2.8, 1.05, -1.5, 0.34, 0.34, 0.9, 14, 3);
  jar(mb, -3.1, 0.95, 0.8, 0xb4663a);
}

function wellShaft(mb, r) {
  mb.detail(1);
  const R = 1.25, h = 15.5;
  // back half of the stone-lined shaft
  const seg = 12, course = 0.34;
  for (let c = 0; c < h / course; c++) {
    for (let i = 0; i < seg; i++) {
      const a0 = Math.PI + (i / seg) * Math.PI + (c % 2) * 0.13, a1 = a0 + Math.PI / seg - 0.025;
      const y0 = c * course, y1 = y0 + course - 0.03;
      mb.set(M.ROCK, r.pick([0x7d7365, 0x6a6154, 0x8c826f, 0x5d5a50]));
      const p = (a, y, rr) => [Math.cos(a) * rr, y, Math.sin(a) * rr];
      mb.quad(p(a1, y0, R), p(a0, y0, R), p(a0, y1, R), p(a1, y1, R));
      if (i === 0) mb.quad(p(a0, y0, R), p(a0, y0, R + 0.42), p(a0, y1, R + 0.42), p(a0, y1, R));
      if (i === seg - 1) mb.quad(p(a1, y0, R + 0.42), p(a1, y0, R), p(a1, y1, R), p(a1, y1, R + 0.42));
    }
  }
  mb.set(M.DARKGLASS, 0x0a1a1c);
  mb.lathe(0, 0, [[R, 1.6], [0.01, 1.6]], 16, Math.PI, Math.PI * 2);
  // rope and bucket
  mb.set(M.TIMBER, 0x8a6b40);
  mb.beam([0, h, -0.2], [0, 3.4, -0.2], 0.05);
  mb.set(M.TIMBER, 0x5c4128);
  mb.cyl(0, 2.9, -0.2, 0.22, 0.28, 0.5, 10, 1);
  mb.beam([-1.5, h - 0.2, -0.2], [1.5, h - 0.2, -0.2], 0.2);
}

// foundations of big dressed stone with a buried vault arch
function foundations(mb, r) {
  mb.detail(1);
  const courses = [[0, 9.5], [0.62, 9], [1.24, 8.2], [1.86, 6.5], [2.48, 4.1]];
  for (const [y, w] of courses) {
    let u = -w / 2;
    while (u < w / 2) {
      const len = r.range(0.8, 1.7);
      mb.set(M.ASHLAR, r.pick([0xa89b80, 0x958870, 0xb3a68b]));
      mb.box(u + len / 2, y, 0.18, len - 0.05, 0.57, 0.75 + r() * 0.15, 63);
      u += len;
    }
  }
  mb.set(M.ASHLAR, 0x9d927a);
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    mb.push(6.6 + Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0.18, 0, 0, a);
    mb.cbox(0, 0, 0, 0.5, 0.42, 0.7);
    mb.pop();
  }
  mb.set(M.TIMBER, 0x3f2d1b);
  for (let i = 0; i < 5; i++) mb.beam([-4 + i * 1.9, 3.05, 0.4], [-4.3 + i * 2.0, 4.6 + r(), 0.35], 0.24);
}

function brickSewer(mb, r) {
  mb.detail(1);
  const R = 2.7, depth = 9;
  // lining seen in perspective
  mb.set(M.BRICK, 0x8e3a22);
  const seg = 26;
  const rim = [];
  for (let i = 0; i <= seg; i++) {
    const a = -Math.PI * 0.12 + (i / seg) * Math.PI * 1.24;
    rim.push([Math.cos(a) * R, 2.7 + Math.sin(a) * R]);
  }
  rim.push([-1.9, 0], [1.9, 0], rim[0]);
  let u = 0;
  for (let i = 0; i < rim.length - 1; i++) {
    const a = rim[i], b = rim[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    mb.quad([a[0], a[1], -depth], [a[0], a[1], 0.1], [b[0], b[1], 0.1], [b[0], b[1], -depth], [[0, u], [depth, u], [depth, u + len], [0, u + len]]);
    u += len;
  }
  mb.set(M.BRICK, 0x451a12);
  mb.quad([-R, 0, -depth], [R, 0, -depth], [R, 5.4, -depth], [-R, 5.4, -depth]);
  // the footings either side of the invert, closing the opening up to the lining
  mb.set(M.BRICK, 0x6e2c1a);
  for (const side of [-1, 1]) {
    const q = [[1.9, 0], [2.78, 0], [2.78, 1.74], [2.5, 1.74]].map((p) => [p[0] * side, p[1], 0.06]);
    mb.quad(...(side > 0 ? q : q.reverse()));
  }
  mb.set(M.DARKGLASS, 0x141a12);
  mb.quad([-2.1, 0.75, 0.05], [2.1, 0.75, 0.05], [2.1, 0.75, -depth], [-2.1, 0.75, -depth]);
  // two rings of voussoirs: every brick modelled
  mb.detail(2);
  for (let ring = 0; ring < 2; ring++) {
    const rr = R + 0.14 + ring * 0.3;
    const n = Math.floor((Math.PI * 1.24 * rr) / 0.12);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.12 + ((i + 0.5) / n) * Math.PI * 1.24;
      mb.set(M.PLAIN, r.pick([0x93401f, 0x7e331c, 0xa44c28, 0x69301f, 0x8a3b24]));
      mb.push(Math.cos(a) * rr, 2.7 + Math.sin(a) * rr, 0.14, 0, 0, a);
      mb.cbox(0, 0, 0, 0.27, 0.095, 0.3);
      mb.pop();
    }
  }
  mb.detail(1);
  mb.set(M.PLAIN, 0x9a8d78);
  mb.lathe(0, 0.12, [], 3);
  // iron mains with flanges
  for (let p = 0; p < 3; p++) {
    const py = -0.6 - p * 0.85, rad = 0.34 - p * 0.05;
    mb.set(M.IRON, p === 1 ? 0x5a2d18 : 0x23262a);
    mb.tube([[-9, py, 0.42], [-3, py, 0.45], [3, py, 0.45], [9.5, py + 0.1, 0.42]], rad, 12, true);
    for (let k = -4; k <= 4; k++) {
      mb.push(k * 2.1, py, 0.45, 0, 0, Math.PI / 2);
      mb.cyl(0, -0.08, 0, rad * 1.35, rad * 1.35, 0.16, 12, 3);
      mb.pop();
    }
  }
}

// cut-and-cover tunnel with a train standing in it
function subway(mb, r) {
  mb.detail(1);
  const w = 19, h = 6.2, depth = 7.4;
  recess(mb, 0, 0, w, h, depth, M.CONCRETE, 0x777674, M.CONCRETE, 0x3f3d3b);
  mb.set(M.CONCRETE, 0xa3a09a);
  mb.box(0, h, -0.1, w + 1.4, 0.7, 0.9, 63);
  mb.box(-w / 2 - 0.35, -0.5, -0.1, 0.7, h + 0.5, 0.9, 63);
  mb.box(w / 2 + 0.35, -0.5, -0.1, 0.7, h + 0.5, 0.9, 63);
  mb.box(0, -0.7, -0.1, w + 1.4, 0.7, 0.9, 63);
  // track
  mb.set(M.PLAIN, 0x2b2522);
  for (let i = -15; i <= 15; i++) mb.box(i * 0.62, 0, -2.6, 0.26, 0.12, 2.7, 63);
  mb.set(M.CHROME, 0x8c8f93);
  mb.box(0, 0.12, -1.85, w, 0.16, 0.09, 63);
  mb.box(0, 0.12, -3.35, w, 0.16, 0.09, 63);
  // the car
  mb.push(-1.2, 0.55, -2.6);
  mb.set(M.CHROME, 0xb9bec4);
  mb.box(0, 0.55, 0, 14.2, 1.0, 2.8, 63);
  mb.box(0, 2.85, 0, 14.2, 0.55, 2.8, 63);
  mb.set(M.PAINT, 0xb3241c);
  mb.box(0, 1.55, 0.01, 14.22, 0.14, 2.82, 63);
  mb.set(M.CHROME, 0xa9aeb5);
  for (let i = 0; i <= 8; i++) mb.box(-7.05 + i * 1.7625, 1.55, 0, 0.28, 1.3, 2.8, 63);
  // lit interior with riders
  mb.set(M.EMIT, 0xfff2d8, 0, 0, 0.30);
  mb.box(0, 2.72, 0, 13.6, 0.07, 0.5, 63);
  mb.set(M.PLASTER, 0xc9c4b6);
  mb.box(0, 1.55, -1.25, 13.8, 1.3, 0.08, 63);
  for (let i = 0; i < 22; i++) {
    const x = -6.4 + i * 0.6 + r.range(-0.1, 0.1);
    mb.set(M.FABRIC, r.pick([0x2b3e63, 0x7a2d23, 0x2f2f33, 0x66703c, 0x8a7b5e]));
    mb.ellipsoid(x, 1.75, -0.4 + r.range(-0.4, 0.5), 0.2, 0.34, 0.16, 7, 5);
    mb.set(M.PLAIN, r.pick([0xd49a74, 0x8d5a3b, 0xe8b996]));
    mb.ellipsoid(x, 2.2, -0.35 + r.range(-0.3, 0.4), 0.12, 0.14, 0.12, 7, 5);
  }
  mb.set(M.IRON, 0x1c1d20);
  for (const bx of [-4.8, 4.8]) {
    mb.box(bx, 0.15, 0, 2.9, 0.42, 2.3, 63);
    for (let k = -1; k <= 1; k += 2)
      for (let s = -1; s <= 1; s += 2) {
        mb.push(bx + k * 0.95, 0.08, s * 0.75, 0, Math.PI / 2, 0);
        mb.cyl(0, -0.07, 0, 0.46, 0.46, 0.14, 14, 3);
        mb.pop();
      }
  }
  mb.pop();
  // platform lamps and signage
  for (let i = -2; i <= 2; i++) {
    mb.set(M.EMIT, 0xcfe4ff, 0, 0, 0.22);
    mb.box(i * 3.7, h - 0.22, -1.2, 1.9, 0.09, 0.2, 63);
  }
}

// bundles of fibre cable in their ducts
function fibre(mb, x, y, w, r) {
  mb.detail(1);
  mb.set(M.CONCRETE, 0x5a5c60);
  mb.box(x, y - 0.42, 0.02, w, 0.18, 0.55, 63);
  const cols = [0xff8a14, 0x1e8fff, 0x24c64a, 0xf0e22a, 0xd22a2a, 0xffffff, 0x9a35c9, 0x19c6c0];
  for (let i = 0; i < 9; i++) {
    const c = cols[i % cols.length];
    const yy = y + r.range(-0.12, 0.2), zz = 0.18 + r.range(-0.08, 0.22);
    const pts = [];
    for (let k = 0; k <= 10; k++) pts.push([x - w / 2 + (k / 10) * w, yy + Math.sin(k * 1.7 + i) * 0.07, zz + Math.cos(k * 1.3 + i * 2) * 0.05]);
    mb.set(M.PLAIN, c);
    mb.tube(pts, 0.065, 6, false);
    mb.set(M.EMIT, c, 3, i * 31, 0.35);
    mb.ellipsoid(x + w / 2 + 0.03, yy + Math.sin(10 * 1.7 + i) * 0.07, zz + Math.cos(13 + i * 2) * 0.05, 0.07, 0.07, 0.07, 7, 5);
    for (let k = 1; k < 6; k++) mb.ellipsoid(x - w / 2 + (k / 6) * w + (i % 3) * 0.3, yy, zz + 0.07, 0.045, 0.03, 0.02, 5, 3);
  }
}

function crystals(mb, x, y, count, color, glow, r) {
  mb.detail(1);
  for (let i = 0; i < count; i++) {
    const cx = x + r.range(-3.5, 3.5), cy = y + r.range(-2, 2);
    const h = r.range(0.4, 2.4), w = h * r.range(0.09, 0.17), a = r.range(-1.1, 1.1);
    mb.set(M.STRATA, color, 0, 0, glow);
    mb.push(cx, cy, 0.0, r.range(-0.5, 0.5), r.range(0.2, 1.0), a);
    mb.cyl(0, 0, 0, w, w * 0.9, h * 0.75, 6, 0, false);
    mb.cyl(0, h * 0.75, 0, w * 0.9, 0.01, h * 0.25, 6, 0, false);
    mb.pop();
  }
}


// ── larger finds along the stretch the camera climbs past ─────────────────
function mammothSkeleton(mb, r) {
  mb.detail(1);
  mb.set(M.ROCK, 0xa8998a);
  mb.ellipsoid(0, 2.2, -0.9, 4.9, 3.2, 1.1, 16, 9);
  mb.set(M.BONE, 0xf4e6c4);
  // spine humped over the shoulders
  const spine = [[-3.0, 2.1, 0.4], [-2.0, 2.75, 0.45], [-0.9, 2.95, 0.5], [0.2, 3.35, 0.5], [1.1, 3.75, 0.5], [1.7, 3.45, 0.5], [2.3, 3.0, 0.55]];
  const curve = new THREE.CatmullRomCurve3(spine.map((p) => new THREE.Vector3(...p)));
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const p = curve.getPoint(t);
    mb.ellipsoid(p.x, p.y, p.z, 0.12, 0.15, 0.13, 6, 4);
    mb.beam([p.x, p.y + 0.1, p.z], [p.x - 0.1, p.y + 0.22 + 0.45 * Math.max(0, t - 0.4), p.z], 0.07, 0.03);
  }
  for (let i = 0; i < 14; i++) {
    const p = curve.getPoint(0.28 + i * 0.038);
    const len = 1.0 + Math.sin((i / 13) * Math.PI) * 0.8;
    const pts = [];
    for (let k = 0; k <= 7; k++) {
      const u = k / 7;
      pts.push([p.x - Math.sin(u * 2.1) * len * 0.28, p.y - u * len, p.z + Math.sin(u * Math.PI) * 0.4]);
    }
    mb.tube(pts, (u) => 0.075 * (1 - u * 0.5), 5, true);
  }
  // pelvis, legs and feet
  mb.ellipsoid(-2.6, 2.2, 0.6, 0.55, 0.6, 0.28, 8, 6);
  for (const [hx, hy, kx, ky, fx, z] of [[-2.55, 2.1, -2.3, 1.15, -2.55, 0.95], [-2.9, 2.0, -3.15, 1.1, -3.4, 0.35], [1.35, 2.5, 1.55, 1.3, 1.35, 0.95], [0.95, 2.45, 0.6, 1.3, 0.35, 0.35]]) {
    bone(mb, [hx, hy, z], [kx, ky, z], 0.17);
    bone(mb, [kx, ky, z], [fx, 0.1, z], 0.13);
    for (let t = -1; t <= 1; t++) bone(mb, [fx, 0.1, z], [fx + 0.28, -0.12, z + t * 0.16], 0.045, 1.4);
  }
  // domed skull, jaw and the great curling tusks
  mb.ellipsoid(2.75, 2.85, 0.5, 0.62, 0.8, 0.42, 12, 9);
  mb.ellipsoid(3.0, 2.2, 0.55, 0.3, 0.45, 0.26, 8, 6);
  bone(mb, [2.5, 2.0, 0.65], [3.25, 1.7, 0.65], 0.13);
  mb.set(M.BONE, 0x4a3b29);
  mb.ellipsoid(3.05, 2.85, 0.88, 0.16, 0.14, 0.06, 8, 5);
  mb.set(M.BONE, 0xeaddb8);
  for (const z of [0.95, 0.3]) {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      pts.push([3.0 + Math.sin(t * 2.5) * 1.85 - t * 0.2, 2.15 - Math.sin(t * Math.PI * 0.85) * 1.55 + t * t * 0.75, z + t * 0.15]);
    }
    mb.tube(pts, (t) => 0.2 * (1 - t * 0.85), 9, true);
  }
}

function barrel(mb, x, y, z, s) {
  mb.set(M.TIMBER, 0x6b4a2a);
  mb.lathe(x, z, [[0.34 * s, y], [0.44 * s, y + 0.3 * s], [0.47 * s, y + 0.55 * s], [0.44 * s, y + 0.8 * s], [0.34 * s, y + 1.1 * s], [0.02, y + 1.1 * s]], 12);
  mb.set(M.IRON, 0x2c2a28);
  for (const [yy, rr] of [[0.18, 0.41], [0.55, 0.49], [0.92, 0.41]]) mb.cyl(x, y + yy * s, z, rr * s, rr * s, 0.06 * s, 12, 0);
}

// a candle-lit vaulted undercroft with barrels, sacks and a stair
function undercroft(mb, r) {
  mb.detail(1);
  const w = 11, h = 5.2, depth = 5.5;
  recess(mb, 0, 0, w, h, depth, M.ASHLAR, 0x8d8270, M.COBBLE, 0x4c463c);
  mb.set(M.ASHLAR, 0xa4987f);
  for (const cx of [-3.6, 0, 3.6]) {
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      mb.push(cx + Math.cos(a) * 1.65, 2.6 + Math.sin(a) * 1.65, -0.3, 0, 0, a);
      mb.cbox(0, 0, 0, 0.42, 0.44, 0.8);
      mb.pop();
    }
    mb.box(cx - 1.8, 0, -0.3, 0.5, 2.7, 0.8, 55);
    mb.box(cx + 1.8, 0, -0.3, 0.5, 2.7, 0.8, 55);
  }
  for (let i = 0; i < 9; i++) barrel(mb, -4.6 + i * 0.95 + r.range(-0.1, 0.1), 0.02, -3.6 - (i % 3) * 0.5, r.range(0.85, 1.15));
  for (let i = 0; i < 6; i++) {
    mb.set(M.FABRIC, 0xa38d62);
    mb.ellipsoid(1.4 + (i % 3) * 0.7, 0.35 + Math.floor(i / 3) * 0.55, -2.2, 0.36, 0.42, 0.3, 8, 6);
  }
  for (const x of [-4.8, -1.2, 2.4, 4.9]) {
    mb.set(M.EMIT, 0xffb45a, 1, x * 40 + 200, 0.65);
    mb.ellipsoid(x, 2.25, -1.1, 0.07, 0.13, 0.07, 6, 4);
    mb.set(M.IRON, 0x1d1b19);
    mb.box(x, 1.95, -1.1, 0.16, 0.2, 0.16, 63);
  }
}

// a mud-brick room with hearth, jars, loom and painted plaster
function bronzeHouse(mb, r) {
  mb.detail(1);
  const w = 9, h = 3.4, depth = 4.6;
  recess(mb, 0, 0, w, h, depth, M.PLASTER, 0xb98c5a, M.MUDBRICK, 0x8a6338);
  mb.set(M.PLASTER, 0x8c2f1c);
  mb.box(0, 0.85, -depth + 0.04, w - 0.1, 0.18, 0.05, 63);
  mb.set(M.PLASTER, 0x1d4a66);
  for (let i = 0; i < 17; i++) mb.box(-4.2 + i * 0.525, 1.08, -depth + 0.05, 0.22, 0.22, 0.05, 63);
  mudbrickWall(mb, -4.1, 0, 0.9, 22, r);
  mudbrickWall(mb, 4.1, 0, 0.9, 22, r);
  mb.set(M.TIMBER, 0x4d3620);
  for (let i = 0; i < 12; i++) mb.beam([-4.3 + i * 0.78, h - 0.1, 0.1], [-4.3 + i * 0.78, h - 0.1, -depth], 0.17);
  for (let i = 0; i < 7; i++) jar(mb, -3.4 + i * 0.62, 0.02, r.range(0.7, 1.15), r.pick([0xb0602f, 0xc2804a, 0x9a4a24]));
  // hearth with embers
  mb.set(M.MUDBRICK, 0x5a3c22);
  mb.cyl(1.4, 0, -1.8, 0.62, 0.55, 0.28, 10, 2);
  mb.set(M.EMIT, 0xff7a1c, 1, 90, 0.8);
  mb.ellipsoid(1.4, 0.34, -1.8, 0.32, 0.2, 0.32, 8, 5);
  for (const x of [-3.9, 0.3, 3.9]) {
    mb.set(M.EMIT, 0xffa040, 1, x * 40 + 160, 0.75);
    mb.ellipsoid(x, 2.45, -3.9, 0.08, 0.15, 0.08, 6, 4);
  }
  // upright loom
  mb.set(M.TIMBER, 0x7c5a34);
  for (const x of [2.7, 3.7]) mb.beam([x, 0, -3.9], [x, 2.4, -3.9], 0.1);
  mb.beam([2.6, 2.35, -3.9], [3.8, 2.35, -3.9], 0.12);
  for (let i = 0; i < 12; i++) {
    mb.set(M.FABRIC, i % 4 < 2 ? 0xd9cfae : 0x93351f);
    mb.beam([2.75 + i * 0.082, 0.35, -3.85], [2.75 + i * 0.082, 2.3, -3.85], 0.035);
  }
}

function amphorae(mb, r, n) {
  mb.detail(1);
  for (let i = 0; i < n; i++) {
    const x = (i % 8) * 0.62 - 2.2 + (Math.floor(i / 8) % 2) * 0.3, y = Math.floor(i / 8) * 0.52;
    mb.set(M.POTTERY, r.pick([0xb4663a, 0xc57a45, 0xa4582f]), 1);
    mb.push(x, y, 0.2, 0, Math.PI / 2 - 0.1, 0);
    mb.lathe(0, 0, [[0.02, 0], [0.09, 0.1], [0.26, 0.45], [0.27, 0.75], [0.12, 0.98], [0.09, 1.15], [0.13, 1.2]], 10);
    mb.pop();
  }
}

// a simple parked car for the basement garage
function parkedCar(mb, x, y, z, color) {
  mb.set(M.PAINT, color);
  mb.box(x, y + 0.28, z, 4.3, 0.62, 1.8, 63);
  mb.box(x - 0.2, y + 0.9, z, 2.3, 0.55, 1.68, 63);
  mb.set(M.DARKGLASS, 0x10161c);
  mb.box(x - 0.2, y + 0.94, z, 2.34, 0.42, 1.7, 63);
  mb.set(M.PLAIN, 0x0b0b0c);
  for (const wx of [-1.45, 1.45]) {
    mb.push(x + wx, y + 0.33, z + 0.88, 0, Math.PI / 2, 0);
    mb.cyl(0, -0.12, 0, 0.33, 0.33, 0.24, 12, 3);
    mb.pop();
  }
  mb.set(M.EMIT, 0xff3a22, 0, 0, 0.25);
  mb.box(x - 2.16, y + 0.62, z + 0.6, 0.04, 0.14, 0.35, 63);
}

function garage(mb, r) {
  mb.detail(1);
  const w = 30, depth = 7;
  for (let level = 0; level < 2; level++) {
    const y = level * 3.2;
    recess(mb, 0, y, w, 2.8, depth, M.CONCRETE, 0x8b8a86, M.ASPHALT, 0x333335);
    mb.set(M.CONCRETE, 0xaaa8a2);
    mb.box(0, y + 2.8, -0.05, w + 0.6, 0.4, 0.5, 63);
    mb.set(M.PAINT, 0xe8c11e);
    for (let i = 0; i <= 5; i++) mb.box(-15 + i * 6, y, 0.0, 0.5, 2.8, 0.5, 63);
    for (let i = 0; i < 5; i++) {
      if (r() < 0.82) parkedCar(mb, -12 + i * 6, y, -2.3 - r.range(0, 0.5), r.pick([0xb32018, 0x1b3f8f, 0xd8d8d4, 0x15161a, 0x5d6a70, 0x1c7a52]));
      mb.set(M.EMIT, 0xdde8ff, 0, 0, 0.28);
      mb.box(-12 + i * 6, y + 2.66, -1.5, 2.2, 0.06, 0.22, 63);
    }
  }
  mb.set(M.CONCRETE, 0x9c9a95);
  mb.box(0, -0.45, -0.05, w + 0.6, 0.45, 0.5, 63);
}

// a pneumatic transit tube with lit capsules
function pod(mb, x, y) {
  mb.set(M.CHROME, 0xd9e4ea);
  mb.push(x, y, -1.6, 0, 0, 0);
  mb.ellipsoid(0, 0, 0, 3.2, 1.25, 1.25, 16, 10);
  mb.pop();
  mb.set(M.EMIT, 0x9ff6ff, 0, 0, 0.55);
  for (let i = -3; i <= 3; i++) mb.ellipsoid(x + i * 0.62, y + 0.28, -0.42, 0.22, 0.3, 0.1, 8, 5);
}
function transitTube(mb, r) {
  mb.detail(1);
  const w = 34;
  recess(mb, 0, 0, w, 4.4, 4.2, M.FUTURE, 0x1a2c35, M.FUTURE, 0x101c22);
  pod(mb, -9, 2.1);
  pod(mb, 6, 2.1);
  mb.set(M.EMIT, 0x2fd8ff, 3, 11, 0.6);
  for (let i = -8; i <= 8; i++) {
    for (let k = 0; k <= 12; k++) {
      const a0 = (k / 13) * Math.PI * 2, a1 = ((k + 1) / 13) * Math.PI * 2;
      mb.beam([i * 2.0, 2.2 + Math.sin(a0) * 1.9, -1.6 + Math.cos(a0) * 1.6], [i * 2.0, 2.2 + Math.sin(a1) * 1.9, -1.6 + Math.cos(a1) * 1.6], 0.07);
    }
  }
}

// glowing root-like network of a grown city's foundations
function rootNet(mb, r, color, glow) {
  mb.detail(1);
  const grow = (x, y, a, len, rad, d) => {
    const pts = [[x, y, 0.3]];
    let cx = x, cy = y, ca = a;
    for (let i = 0; i < 5; i++) {
      ca += r.range(-0.4, 0.4);
      cx += Math.cos(ca) * (len / 5);
      cy += Math.sin(ca) * (len / 5);
      pts.push([cx, cy, 0.3 + r.range(-0.1, 0.25)]);
    }
    mb.set(M.LIVING, color, 0, 0, d === 0 ? glow : glow * 0.7);
    mb.tube(pts, (t) => rad * (1 - t * 0.6), 6, true);
    mb.set(M.EMIT, 0xbffff0, 3, (x * 31 + y * 17) & 255, 0.5);
    mb.ellipsoid(cx, cy, 0.4, rad * 1.2, rad * 1.2, rad * 1.2, 7, 5);
    if (d < 2) for (let k = 0; k < 3; k++) grow(pts[2 + k][0], pts[2 + k][1], ca + r.range(-1.4, 1.4), len * 0.55, rad * 0.55, d + 1);
  };
  for (let k = 0; k < 5; k++) grow(-12 + k * 6 + r.range(-2, 2), 7, -Math.PI / 2 + r.range(-0.5, 0.5), 9, 0.35, 0);
}

// ──────────────────────────────────────────────────────────────────────────
export class CutFace {
  constructor(slice, ground, group) {
    this.slice = slice;
    const k = slice;
    const r = rng(31000 + slice * 101);
    const niches = []; // {s, y, hw, h, inset, arch}
    const finds = new MB(256);
    const addNiche = (theta, y, w, h, inset, arch = 0) => niches.push({ s: theta * R_SLICE, y, hw: w / 2, h, inset, arch, theta });
    const arc = (m) => m / R_SLICE; // metres → radians

    // deep rock: ammonites everywhere, a great skeleton (once the dinosaurs are gone)
    const rt = rockTop(k);
    for (let i = 0; i < 170; i++) {
      const theta = i < 80 ? SHOW + arc(r.range(-170, 150)) : r.range(0, TAU);
      const y = r.range(-285, rt - 6);
      const rad = i % 17 === 0 ? r.range(2.2, 3.8) : r.range(0.35, 1.5);
      finds.detail(1);
      faceFrame(finds, theta, y, faceInset(theta, y, 3, k, []) - 0.1);
      ammonite(finds, 0, 0, rad, r.range(0, TAU), r);
      finds.pop();
    }
    if (k >= 1) {
      const spots = [SHOW + arc(6), 96 * DEG, 44 * DEG, 262 * DEG];
      spots.forEach((th) => {
        const y = rt - 14;
        addNiche(th, y - 1.6, 0, 0, 1.2);
        niches[niches.length - 1].hw = 0.01;
        niches[niches.length - 1].h = 10;
        for (let q = -3; q <= 3; q++) addNiche(th + arc(q * 2.6), y - 1.4, 0.02, 9.6, 1.3);
        faceFrame(finds, th, y, 1.2);
        dinoSkeleton(finds, r);
        finds.pop();
      });
    }

    // the layers of history, newest on top
    for (let j = 1; j < k; j++) {
      const top = bandTop(k, j);
      const bot = top - BAND;
      const mid = (top + bot) / 2;
      STATIONS.forEach((th0, si) => {
        const th = th0 + arc(r.range(-7, 7) + ((j * 13) % 9) - 4);
        const at = (dx, y, inset, fn) => {
          const t = th + arc(dx);
          faceFrame(finds, t, y, inset ?? faceInset(t, y, 3, k, niches) - 0.05);
          fn();
          finds.pop();
          finds.detail(1);
        };
        const flat = (dx, y, w, h, inset = 0.5) => {
          // flatten the face locally so small finds sit on it
          const n = Math.ceil(w / 3);
          for (let q = 0; q < n; q++) addNiche(th + arc(dx - w / 2 + (q + 0.5) * (w / n)), y, 0.02, h, inset);
        };
        if (j === 1) {
          flat(0, mid - 4, 14, 8, 0.7);
          at(-3, mid + 1.5, 0.65, () => mammothTusk(finds, 0, 0, r.range(1.4, 1.9), r));
          at(4.5, mid - 2.5, 0.65, () => flints(finds, 0, 0, 24, r));
          at(5, mid + 3, 0.65, () => {
            finds.detail(1);
            finds.set(M.BONE, 0xc9b58c);
            for (let b = 0; b < 4; b++) bone(finds, [r.range(-2, 2), r.range(-1, 1), 0.2], [r.range(-2, 2), r.range(-1, 1), 0.25], r.range(0.08, 0.16));
          });
          at(-8, mid - 4, 0.65, () => flints(finds, 0, 0, 12, r));
        } else if (j === 2) {
          flat(0, mid - 5, 15, 9, 0.7);
          at(-4, mid - 3.5, 0.68, () => mudbrickWall(finds, 0, 0, 6.2, 14, r));
          at(3, mid + 2, 0.65, () => potsherds(finds, 0, 0, 34, r));
          at(5.5, mid - 3.4, 0.6, () => {
            jar(finds, 0, 0, 1.25);
            jar(finds, 1.2, -0.1, 0.85, 0xc2804a);
            finds.set(M.PLAIN, 0xc89b62);
            finds.box(-1.4, 0.2, 0.1, 0.42, 0.3, 0.1, 63);
          });
          at(-1, mid + 5, 0.65, () => potsherds(finds, 0, 0, 14, r));
        } else if (j === 3) {
          const room = si === 0 || si === 3 || si === 5 || si === 8;
          if (room) {
            addNiche(th, bot + 5, 8.2, 3.6, 0.0);
            at(0, bot + 5, 0.0, () => mosaicRoom(finds, r, si % 3));
            flat(-10, mid, 6, 5, 0.6);
            at(-10, mid + 1, 0.55, () => romanTiles(finds, 0, 0, 30, r));
          } else {
            flat(0, mid - 3, 10, 6, 0.6);
            at(0, mid, 0.55, () => romanTiles(finds, 0, 0, 46, r));
            at(3, mid - 3, 0.55, () => jar(finds, 0, 0, 1.1, 0xc57a45));
          }
        } else if (j === 4) {
          if (si % 2 === 0) {
            addNiche(th + arc(-9), bot + 2.2, 2.5, 15.5, 0.0);
            at(-9, bot + 2.2, 0.0, () => wellShaft(finds, r));
          }
          flat(4, bot + 3, 17, 7, 0.9);
          at(1.5, bot + 3.6, 0.85, () => foundations(finds, r));
          at(8, mid + 5, 0.9, () => potsherds(finds, 0, 0, 12, r));
        } else if (j === 5) {
          addNiche(th, bot + 7, 5.4, 5.4, 0.0, 1);
          flat(0, bot + 3.4, 20, 4, 0.0);
          at(0, bot + 7, 0.0, () => brickSewer(finds, r));
        } else if (j === 6) {
          if (si % 2 === 0 || si < 2) {
            addNiche(th, bot + 5.5, 19, 6.2, 0.0);
            at(0, bot + 5.5, 0.0, () => subway(finds, r));
          }
          flat(0, bot + 15, 24, 2, 0.35);
          at(0, bot + 15.8, 0.3, () => fibre(finds, 0, 0, 21, r));
          flat(-16, bot + 3, 8, 3, 0.35);
          at(-16, bot + 4.2, 0.3, () => fibre(finds, 0, 0, 7, r));
          // bored concrete piles
          at(14.5, bot + 2, 0.3, () => {
            finds.detail(1);
            finds.set(M.CONCRETE, 0x9b9a95);
            for (let p = 0; p < 4; p++) finds.cyl(p * 1.9, 0, 0.1, 0.6, 0.6, 16, 12, 3);
          });
        } else if (j === 7) {
          at(r.range(-6, 6), mid, 0.4, () => crystals(finds, 0, 0, 22, 0x1c9fb0, 0.5, r));
          at(r.range(-14, 14), mid + 3, 0.35, () => {
            finds.detail(1);
            finds.set(M.FUTURE, 0x25414a, 0, 0, 0.9);
            for (let p = 0; p < 4; p++) finds.tube([[-9, p * 0.8 - 2, 0.25], [-2, p * 0.8 - 2, 0.35], [2, p * 0.5 - 1, 0.35], [9, p * 0.5 - 1, 0.25]], 0.22, 8, true);
          });
        } else {
          at(r.range(-8, 8), mid, 0.4, () => crystals(finds, 0, 0, 30, 0xa36bd8, 0.55, r));
          at(r.range(-12, 12), mid - 4, 0.35, () => crystals(finds, 0, 0, 12, 0xe0b04a, 0.6, r));
        }
      });
    }

    // ── the showcase stretch: where the climb passes close, pack every layer ──
    const CLIMB = 164 * DEG;
    // z: how much larger than life the showcase pieces are built, so they read
    // from the flight path
    const strip = (dx, y, fn, inset = 0.0, z = 1) => {
      const t = CLIMB + arc(dx);
      faceFrame(finds, t, y, inset);
      finds.push(0, 0, 0, 0, 0, 0, z);
      fn();
      finds.pop();
      finds.pop();
      finds.detail(1);
    };
    const open = (dx, y, w, h, z = 1) => addNiche(CLIMB + arc(dx), y, w * z, h * z, 0.0);
    const shelf = (dx, y, w, h, inset) => {
      const n = Math.ceil(w / 3);
      for (let q = 0; q < n; q++) addNiche(CLIMB + arc(dx - w / 2 + (q + 0.5) * (w / n)), y, 0.02, h, inset);
    };
    // extra hand lamps so an opened room glows out of the shadowed cliff
    const lamps = (dx, y, w, h, z, count = 5) => {
      faceFrame(finds, CLIMB + arc(dx), y, 0);
      finds.detail(1);
      for (let q = 0; q < count; q++) {
        const x = ((q + 0.5) / count - 0.5) * (w * z - 1.2);
        finds.set(M.IRON, 0x1d1b19);
        finds.beam([x, h * z - 0.05, -0.9], [x, h * z - 0.75, -0.9], 0.05);
        finds.set(M.EMIT, 0xffc070, 1, q * 53 + Math.round(dx) + 120, 0.95);
        finds.ellipsoid(x, h * z - 0.95, -0.9, 0.17, 0.24, 0.17, 8, 6);
      }
      finds.pop();
    };
    for (let j = 1; j < k; j++) {
      const bot = bandTop(k, j) - BAND;
      if (j === 1) {
        shelf(-22, bot + 4, 20, 14, 0.7);
        strip(-22, bot + 6, () => mammothSkeleton(finds, r), 0.7, 1.7);
        shelf(38, bot + 6, 12, 7, 0.7);
        strip(35, bot + 8, () => mammothTusk(finds, 0, 0, 2.1, r), 0.65);
        strip(41, bot + 7, () => flints(finds, 0, 0, 30, r), 0.65);
        shelf(-78, bot + 6, 14, 9, 0.7);
        strip(-80, bot + 9, () => mammothTusk(finds, 0, 0, 1.7, r), 0.65);
        strip(-74, bot + 6, () => flints(finds, 0, 0, 22, r), 0.65);
      } else if (j === 2) {
        open(-30, bot + 5.5, 9, 3.4, 1.7);
        strip(-30, bot + 5.5, () => bronzeHouse(finds, r), 0.0, 1.7);
        lamps(-30, bot + 5.5, 9, 3.4, 1.7);
        shelf(30, bot + 5, 14, 9, 0.7);
        strip(30, bot + 6.5, () => { mudbrickWall(finds, 0, 0, 7.5, 18, r); jar(finds, 5, 0, 1.5); jar(finds, 6.2, 0, 1.1, 0xc2804a); }, 0.65);
        strip(45, bot + 10, () => potsherds(finds, 0, 0, 40, r), 0.65);
        strip(-62, bot + 9, () => potsherds(finds, 0, 0, 30, r), 0.65);
      } else if (j === 3) {
        for (const dx of [-14, 22]) {
          open(dx, bot + 5, 8.2, 3.6, 1.75);
          strip(dx, bot + 5, () => mosaicRoom(finds, r, dx > 0 ? 1 : 2), 0.0, 1.75);
          lamps(dx, bot + 5, 8.2, 3.6, 1.75);
        }
        shelf(-48, bot + 6, 10, 6, 0.6);
        strip(-48, bot + 7, () => amphorae(finds, r, 30), 0.55);
        strip(48, bot + 8, () => romanTiles(finds, 0, 0, 40, r), 0.55);
      } else if (j === 4) {
        open(-36, bot + 4, 11, 5.2, 1.55);
        strip(-36, bot + 4, () => undercroft(finds, r), 0.0, 1.55);
        lamps(-36, bot + 4, 11, 5.2, 1.55, 6);
        shelf(8, bot + 3.6, 25, 10, 0.9);
        strip(6, bot + 4, () => foundations(finds, r), 0.85, 1.4);
        open(42, bot + 2.2, 2.5, 15.5);
        strip(42, bot + 2.2, () => wellShaft(finds, r));
      } else if (j === 5) {
        addNiche(CLIMB + arc(14), bot + 6, 8.64, 8.64, 0.0, 1);
        strip(14, bot + 6, () => brickSewer(finds, r), 0.0, 1.6);
        shelf(-40, bot + 5, 30, 6, 0.35);
        strip(-40, bot + 8, () => {
          for (let q = 0; q < 4; q++) {
            finds.set(M.IRON, q % 2 ? 0x5a2d18 : 0x23262a);
            finds.tube([[-15, -q * 1.1, 0.35], [0, -q * 1.1 + 0.06, 0.4], [15, -q * 1.1, 0.35]], 0.38 - q * 0.05, 12, true);
            for (let w = -6; w <= 6; w++) { finds.push(w * 2.3, -q * 1.1, 0.4, 0, 0, Math.PI / 2); finds.cyl(0, -0.09, 0, 0.5 - q * 0.06, 0.5 - q * 0.06, 0.18, 12, 3); finds.pop(); }
          }
        }, 0.3);
      } else if (j === 6) {
        open(-18, bot + 4.6, 19, 6.2, 1.35);
        strip(-18, bot + 4.6, () => subway(finds, r), 0.0, 1.35);
        open(26, bot + 7.5, 30.6, 6.0, 1.25);
        strip(26, bot + 7.5, () => garage(finds, r), 0.0, 1.25);
        shelf(14, bot + 3, 40, 2.4, 0.35);
        strip(14, bot + 4.2, () => fibre(finds, 0, 0, 38, r), 0.3);
        shelf(-58, bot + 9, 22, 3, 0.35);
        strip(-58, bot + 10.2, () => fibre(finds, 0, 0, 20, r), 0.3);
      } else if (j === 7) {
        open(-8, bot + 6, 34, 4.4, 1.4);
        strip(-8, bot + 6, () => transitTube(finds, r), 0.0, 1.4);
        strip(34, bot + 11, () => crystals(finds, 0, 0, 40, 0x1c9fb0, 0.55, r), 0.35);
        strip(-52, bot + 8, () => crystals(finds, 0, 0, 34, 0x35d0c0, 0.55, r), 0.35);
      } else {
        strip(-20, bot + 10, () => rootNet(finds, r, 0x2a7a6a, 0.6), 0.35);
        strip(28, bot + 12, () => crystals(finds, 0, 0, 44, 0xa36bd8, 0.6, r), 0.35);
        strip(48, bot + 7, () => crystals(finds, 0, 0, 20, 0xe0b04a, 0.65, r), 0.35);
      }
    }
    if (k >= 1) {
      shelf(-4, rt - 16, 4, 10, 1.2);
      for (let q = -4; q <= 4; q++) addNiche(CLIMB + arc(-34 + q * 3.6), rt - 19, 0.02, 13.4, 1.3);
      strip(-34, rt - 17.5, () => dinoSkeleton(finds, r), 1.2, 1.4);
    }
    // 2025 also shows its own live tunnel and cables beneath the streets
    if (k === 6) {
      [SHOW + arc(26), 112 * DEG, 63 * DEG, 214 * DEG].forEach((th) => {
        addNiche(th, -46, 19, 6.2, 0.0);
        faceFrame(finds, th, -46, 0);
        subway(finds, r);
        finds.pop();
        faceFrame(finds, th + arc(24), -11, 0.3);
        fibre(finds, 0, 0, 18, r);
        finds.pop();
      });
    }

    // roots trailing from the turf (not on the future slabs' bare shells)
    finds.detail(1);
    for (let i = 0; i < 430; i++) {
      const th = i < 120 ? SHOW + arc(r.range(-120, 120)) : r.range(0, TAU);
      const top = Math.min(2.5, ground.height(Math.cos(th) * (R_SLICE - 1.5), Math.sin(th) * (R_SLICE - 1.5)));
      if (top < -1) continue;
      faceFrame(finds, th, top - 0.4, -0.15);
      const len = r.range(2, i % 11 === 0 ? 26 : 11);
      const pts = [[0, 0, -0.5]];
      let px = 0;
      for (let s = 1; s <= 6; s++) {
        px += r.range(-0.6, 0.6);
        pts.push([px, (-len * s) / 6, 0.15 + r.range(0, 0.5)]);
      }
      finds.set(M.TIMBER, r.pick([0x4a3522, 0x5d4429, 0x37281a]));
      finds.tube(pts, (t) => 0.13 * (1 - t * 0.85) * (len > 12 ? 1.7 : 1), 5, false);
      finds.pop();
    }
    this.meshes = finds.build(archMaterials(slice, 'static'), group);

    // ── the face surface, in sectors with two levels of detail ──
    const nicheU = [];
    const archU = [];
    const real = niches.filter((n) => n.hw > 0.5);
    // the shader only needs the nearest openings per sector
    const SECT = 24;
    this.sectors = [];
    const levels = [];
    levels.push(...Array.from({ length: 16 }, () => 0));
    const rowsHi = [];
    for (let y = -2; y > -185; y -= 2.2) rowsHi.push(y);
    for (let y = -185; y > -THICK; y -= 6.5) rowsHi.push(y);
    rowsHi.push(-THICK);
    const rowsLo = [];
    for (let y = -4; y > -THICK; y -= 10) rowsLo.push(y);
    rowsLo.push(-THICK);

    for (let sec = 0; sec < SECT; sec++) {
      const a0 = (sec / SECT) * TAU;
      const a1 = ((sec + 1) / SECT) * TAU;
      const local = real.filter((n) => {
        let d = n.theta - (a0 + a1) / 2;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        return Math.abs(d) < (a1 - a0) / 2 + n.hw / R_SLICE + 0.01;
      });
      const nu = Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 0, 0));
      const na = new Array(24).fill(0);
      local.slice(0, 24).forEach((n, i) => {
        let s = n.s;
        const mid = ((a0 + a1) / 2) * R_SLICE;
        s -= Math.round((s - mid) / (TAU * R_SLICE)) * TAU * R_SLICE;
        nu[i].set(s, n.y, n.hw, n.h);
        na[i] = n.arch;
      });
      const near = niches.filter((n) => {
        let d = n.theta - (a0 + a1) / 2;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        return Math.abs(d) < (a1 - a0) / 2 + 0.03;
      });
      const mat = material(slice, {
        vertex: FACE_VS,
        fragment: FACE_FS,
        uniforms: { uK: { value: k }, uNiche: { value: nu }, uNicheArch: { value: na } },
        name: 'cutface',
      });
      const make = (rows, colStep) => {
        const cols = Math.max(2, Math.ceil(((a1 - a0) * R_SLICE) / colStep));
        const nr = rows.length + 1;
        const pos = new Float32Array((cols + 1) * nr * 3);
        const face = new Float32Array((cols + 1) * nr * 3);
        const idx = [];
        for (let c = 0; c <= cols; c++) {
          const th = a0 + ((a1 - a0) * c) / cols;
          const rimX = Math.cos(th) * R_SLICE;
          const rimZ = Math.sin(th) * R_SLICE;
          const top = ground.height(rimX, rimZ);
          for (let q = 0; q < nr; q++) {
            const y = q === 0 ? top : Math.min(rows[q - 1], top - 0.02 * q);
            const inset = q === 0 ? 0 : faceInset(th, y, top, k, near);
            const rr = R_SLICE - inset;
            const o = (c * nr + q) * 3;
            pos[o] = Math.cos(th) * rr;
            pos[o + 1] = y;
            pos[o + 2] = Math.sin(th) * rr;
            face[o] = th * R_SLICE;
            face[o + 1] = y;
            face[o + 2] = top;
          }
        }
        for (let c = 0; c < cols; c++)
          for (let q = 0; q < nr - 1; q++) {
            const a = c * nr + q;
            const b = a + nr;
            idx.push(a, b, a + 1, b, b + 1, a + 1);
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('aFace', new THREE.BufferAttribute(face, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        g.computeBoundingBox();
        const mesh = new THREE.Mesh(g, mat);
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
        return mesh;
      };
      const hi = make(rowsHi, 2.7);
      const lo = make(rowsLo, 11);
      this.sectors.push({ hi, lo, box: hi.geometry.boundingBox });
    }

    this.buildUnderside(group, r);
  }

  buildUnderside(group, r) {
    const slice = this.slice;
    const NA = 300;
    const NR = 46;
    const pos = [];
    const face = [];
    const idx = [];
    const apex = new THREE.Vector2(190, 120);
    for (let i = 0; i <= NR; i++) {
      const v = i / NR;
      for (let j = 0; j <= NA; j++) {
        const th = (j / NA) * TAU;
        const rimX = Math.cos(th) * (R_SLICE - 1.5);
        const rimZ = Math.sin(th) * (R_SLICE - 1.5);
        const f = Math.pow(1 - v, 0.9);
        let x = apex.x + (rimX - apex.x) * f;
        let z = apex.y + (rimZ - apex.y) * f;
        const depth = 245 * Math.pow(Math.sin(v * Math.PI * 0.5), 1.75);
        const n1 = fbm3(x / 190 + slice * 7.1, v * 3.1, z / 190, 4);
        const ridge = 1 - Math.abs(fbm3(x / 83, z / 83 + slice, v * 5, 3));
        const spike = Math.pow(Math.max(0, fbm3(x / 41, z / 41, slice * 3.3, 3)), 1.5) * 85;
        const edge = smoothstep(0, 0.09, v);
        const y = -THICK + 0.5 - depth - edge * (n1 * 55 + Math.pow(ridge, 3) * 42 + spike * (0.3 + v));
        const wob = edge * fbm3(x / 57, z / 57, v * 9, 3) * 22;
        const rr = Math.hypot(x, z) || 1;
        x += (x / rr) * wob;
        z += (z / rr) * wob;
        pos.push(x, y, z);
        face.push(th * R_SLICE, y, 0);
      }
    }
    for (let i = 0; i < NR; i++)
      for (let j = 0; j < NA; j++) {
        const a = i * (NA + 1) + j;
        const b = a + NA + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // make sure normals point out/down
    const nrm = g.getAttribute('normal');
    const probe = Math.floor(NR / 2) * (NA + 1) + 3;
    if (nrm.getY(probe) > 0) {
      const ix = g.getIndex().array;
      for (let i = 0; i < ix.length; i += 3) {
        const t = ix[i + 1];
        ix[i + 1] = ix[i + 2];
        ix[i + 2] = t;
      }
      g.computeVertexNormals();
    }
    const mat = material(slice, { vertex: FACE_VS, fragment: UNDER_FS, name: 'underside', side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    this.under = mesh;

    // hanging roots, stalactites and drifting boulders
    const mb = new MB(512);
    const surf = (u, v) => {
      const j = Math.floor(u * NA);
      const i = Math.floor(v * NR);
      const k = i * (NA + 1) + j;
      return [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
    };
    for (let i = 0; i < 520; i++) {
      const p = surf(r(), i < 300 ? r.range(0.0, 0.16) : r.range(0.05, 0.9));
      const len = r.range(12, i % 13 === 0 ? 120 : 55);
      const pts = [[p[0], p[1] + 2, p[2]]];
      let x = p[0], z = p[2];
      const out = Math.hypot(p[0], p[2]) || 1;
      for (let s = 1; s <= 7; s++) {
        x += r.range(-2.2, 2.2) + (p[0] / out) * 0.4;
        z += r.range(-2.2, 2.2) + (p[2] / out) * 0.4;
        pts.push([x, p[1] - (len * s) / 7, z]);
      }
      mb.set(M.TIMBER, r.pick([0x4b3824, 0x3a2a1a, 0x55432c]));
      mb.tube(pts, (t) => (len > 60 ? 1.5 : 0.62) * (1 - t * 0.92), 5, false);
      if (r() < 0.5) {
        mb.detail(1);
        const m = pts[3];
        mb.tube([m, [m[0] + r.range(-6, 6), m[1] - len * 0.18, m[2] + r.range(-6, 6)], [m[0] + r.range(-9, 9), m[1] - len * 0.42, m[2] + r.range(-9, 9)]], (t) => 0.28 * (1 - t * 0.9), 4, false);
        mb.detail(0);
      }
    }
    for (let i = 0; i < 140; i++) {
      const p = surf(r(), r.range(0.03, 0.92));
      const h = r.range(10, 48);
      mb.set(M.ROCK, r.pick([0x57483a, 0x463a30, 0x6a5744]));
      mb.push(p[0], p[1] + 7, p[2], r.range(0, TAU), Math.PI + r.range(-0.12, 0.12), r.range(-0.12, 0.12));
      mb.lathe(0, 0, [[h * 0.22, 0], [h * 0.2, h * 0.18], [h * 0.11, h * 0.42], [h * 0.09, h * 0.55], [h * 0.04, h * 0.8], [0.2, h]], 7);
      mb.pop();
    }
    this.hang = mb.build(archMaterials(slice, 'static'), group);

    // loose boulders drifting below the rim
    const boulder = new THREE.IcosahedronGeometry(1, 2);
    const bp = boulder.getAttribute('position');
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      const k = 1 + fbm3(x * 1.7 + 3, y * 1.7, z * 1.7, 4) * 0.7;
      bp.setXYZ(i, x * k, y * k * 0.75, z * k);
    }
    boulder.computeVertexNormals();
    const rb = new MB(512);
    for (let i = 0; i < 90; i++) {
      const th = r.range(0, TAU);
      const rad = r.range(R_SLICE * 0.55, R_SLICE * 1.015);
      const inner = rad < R_SLICE * 0.9;
      const y = -THICK - (inner ? r.range(190, 330) : r.range(30, 190));
      const s = i % 9 === 0 ? r.range(14, 30) : r.range(2.5, 11);
      rb.set(M.ROCK, r.pick([0x5a4a3a, 0x483b31, 0x6b5844]));
      rb.push(Math.cos(th) * rad, y, Math.sin(th) * rad, r.range(0, TAU), r.range(-0.6, 0.6), r.range(-0.6, 0.6), s);
      rb.geo(boulder, s);
      rb.pop();
    }
    this.rocks = rb.build(archMaterials(slice, 'static'), group);
  }

  update(camLocal, frustum, far) {
    for (const s of this.sectors) {
      const vis = !frustum || frustum.intersectsBox(s.box);
      const d = s.box.distanceToPoint(camLocal);
      const hi = d < 520 && !far;
      s.hi.visible = vis && hi;
      s.lo.visible = vis && !hi;
    }
  }
}
