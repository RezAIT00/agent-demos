// Cross-section shading for the cut faces: real strata per country, grain, cracks,
// pebbles, fossils, roots, seeping water, and a mantle glow toward the depths.
import { GROUND } from '../terrain/materials.glsl.js';

const HELPERS = /* glsl */ `
struct Rock { vec3 alb; float rough; float h; vec3 emis; };

// wavy layer coordinate
float wavy(float y, float s, float amp){ return y + (nz(vec2(s*0.0019, y*0.0013)) - 0.5)*amp + (nz2(vec2(s*0.012, y*0.007)) - 0.5)*amp*0.28; }

Rock grain(vec3 base, vec2 p, float px, float scale, float contrast){
  Rock r; r.emis = vec3(0.0);
  float n1 = nz(p*0.11/scale), n2 = nz2(p*0.47/scale);
  r.alb = base*(1.0 + (n1 - 0.5)*contrast + (n2 - 0.5)*contrast*0.8);
  r.h = (n1 - 0.5)*0.35*scale + (n2 - 0.5)*0.10*scale;
  float f = lodFade(px, 0.05);
  if (f > 0.0) { float g = texture(uNoise, p*3.1/scale).b; r.alb *= 1.0 + (g - 0.5)*contrast*1.1*f; r.h += (g - 0.5)*0.022*f; }
  r.rough = 0.88;
  return r;
}
// open joints and fractures
void cracks(inout Rock r, vec2 p, float px, vec2 size, float strength){
  float f = lodFade(px, min(size.x, size.y)*0.25);
  if (f <= 0.0) return;
  vec2 q = p/size;
  q += (vec2(nz(p*0.061), nz2(p*0.061)) - 0.5)*1.1;
  vec3 c = cellEdge(q);
  float line = 1.0 - smoothstep(0.008, 0.055, c.x);
  r.alb *= 1.0 - line*0.55*strength*f;
  r.alb *= 1.0 + (c.y - 0.5)*0.18*strength*f;
  r.h -= line*0.20*strength*f;
  r.h += (c.y - 0.5)*0.34*strength*f;
}
// horizontal bedding planes
void bedding(inout Rock r, float y, float px, float spacing, float strength){
  float q = y/spacing + (nz(vec2(y*0.003, y*0.011))-0.5)*1.4;
  float i = floor(q), f = fract(q);
  float id = hash11(i*3.17);
  float fade = lodFade(px, spacing*0.7);
  r.alb *= 1.0 + (id - 0.5)*strength*fade;
  float ledge = smoothstep(0.0, 0.09, f)*smoothstep(1.0, 0.86, f);
  r.alb *= mix(1.0, 0.72 + 0.28*ledge, fade*min(1.0, strength*1.6));
  r.h += (ledge*0.12 + (id-0.5)*0.22)*fade*min(1.0, strength*1.6);
}
// inclined cross-beds as in dune sandstone
void crossBeds(inout Rock r, vec2 p, float px, float setH, float spacing, float strength){
  float sy = p.y/setH + nz(vec2(p.x*0.004, 0.3))*1.3;
  float i = floor(sy);
  float slope = (hash11(i*7.7) - 0.5)*1.8;
  float q = (p.y + p.x*slope + (nz2(p*0.03)-0.5)*3.0)/spacing;
  float l = fract(q);
  float fade = lodFade(px, spacing*0.6);
  float v = smoothstep(0.0, 0.5, l)*smoothstep(1.0, 0.5, l);
  r.alb *= 1.0 + (v - 0.5)*strength*fade + (hash11(floor(q)) - 0.5)*strength*0.7*fade;
  r.h += v*0.045*fade;
  float set = smoothstep(0.05, 0.0, abs(fract(sy) - 0.02));
  r.alb *= 1.0 - set*0.35*fade; r.h -= set*0.08*fade;
}
// rounded cobbles in a matrix (gravel lenses, conglomerate)
void cobbles(inout Rock r, vec2 p, float px, float size, float cover, vec3 a, vec3 b){
  float f = lodFade(px, size*0.7);
  if (f <= 0.0) { r.alb = mix(r.alb, (a+b)*0.5, cover*0.4); return; }
  vec2 c = cellPattern(p/size*vec2(1.0, 1.35));
  float on = step(1.0 - cover, c.y);
  float rad = 0.26 + 0.24*fract(c.y*7.9);
  float s = on*smoothstep(rad, rad - 0.08, c.x);
  float dome = sqrt(max(0.0, rad*rad - c.x*c.x));
  r.alb = mix(r.alb, mix(a, b, fract(c.y*23.1))*(0.75 + 0.6*dome), s*f);
  r.alb *= 1.0 - on*smoothstep(rad + 0.14, rad, c.x)*(1.0 - s)*0.4*f;
  r.h += s*dome*size*0.8*f;
  r.rough = mix(r.rough, 0.68, s*f);
}

// ---- fossils ----------------------------------------------------------------
float ammonite(vec2 q){           // q in units of the shell radius
  float r = length(q);
  if (r > 1.05) return 0.0;
  float a = atan(q.y, q.x);
  float lr = log(max(r, 0.03))*2.9 - a/TAU;
  float whorl = fract(lr);
  float body = smoothstep(1.0, 0.93, r);
  float suture = smoothstep(0.02, 0.10, whorl)*smoothstep(0.98, 0.86, whorl);
  float ribs = 0.55 + 0.45*smoothstep(-0.2, 0.5, sin(a*23.0 + floor(lr)*2.0 + r*7.0));
  return body*(0.25 + 0.75*suture*ribs)*smoothstep(0.03, 0.12, r);
}
float trilobite(vec2 q){
  float d = length(q*vec2(1.0, 1.65));
  if (d > 1.05) return 0.0;
  float body = smoothstep(1.0, 0.9, d);
  float seg = q.x < 0.38 ? 0.55 + 0.45*smoothstep(-0.3, 0.4, sin(q.x*30.0)) : 1.0;
  float axis = 0.75 + 0.35*smoothstep(0.17, 0.10, abs(q.y)) - 0.35*smoothstep(0.03, 0.0, abs(abs(q.y)-0.19));
  float eyes = q.x > 0.5 ? smoothstep(0.10, 0.05, length(vec2(q.x-0.62, abs(q.y)-0.22))) : 0.0;
  return body*seg*axis + eyes*0.5;
}
float scallop(vec2 q){
  float d = length(q - vec2(0.0, -0.55));
  float a = atan(q.x, q.y + 0.55);
  float body = smoothstep(1.35, 1.25, d)*smoothstep(1.05, 0.9, abs(a));
  float rib = 0.55 + 0.45*smoothstep(-0.4, 0.4, sin(a*19.0));
  float ring = 0.8 + 0.2*sin(d*28.0);
  return body*rib*ring;
}
float crinoid(vec2 q){
  float stem = smoothstep(0.13, 0.10, abs(q.x - sin(q.y*2.6)*0.12))*step(abs(q.y), 1.0);
  float joint = 0.55 + 0.45*smoothstep(-0.5, 0.3, sin(q.y*38.0));
  return stem*joint;
}
void fossils(inout Rock r, vec2 p, float px, float cell, float prob, vec3 col){
  if (px > 0.35) return;
  vec2 c = floor(p/cell);
  vec2 h = hash22(c + 11.1);
  if (h.x > prob) return;
  float kind = hash12(c + 5.5);
  float size = (0.07 + 0.12*h.y)*cell*0.9;
  vec2 q = (p - (c + 0.35 + 0.3*hash22(c + 2.3))*cell)/size;
  q = rot2((hash12(c + 9.9) - 0.5)*2.4)*q;
  float v = kind < 0.34 ? ammonite(q) : kind < 0.58 ? trilobite(q) : kind < 0.84 ? scallop(q) : crinoid(q);
  if (v <= 0.0) return;
  float f = lodFade(px, size*0.5);
  float worn = smoothstep(0.30, 0.56, nz2(p*1.7 + 3.1) + (texture(uNoise, p*0.9).b - 0.5)*0.35);
  float m = min(v*1.6, 1.0)*f*(0.30 + 0.62*worn);
  r.alb = mix(r.alb, mix(r.alb, col, 0.75)*(0.55 + 0.65*v)*(0.85 + 0.3*texture(uNoise, p*2.7).b), m);
  r.h += v*size*0.12*f*(0.4 + 0.6*worn);
  r.rough = mix(r.rough, 0.6, m);
}
`;

// each strata function: y = absolute height, d = depth below the surface, s = along-face metres
const STRATA = [
  // 0 Japan: ash, scoria, lava and tuff
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 8.0);
  if (d < 1.4 + nz(vec2(s*0.02, 0.1))*1.2) { r = grain(vec3(0.048,0.032,0.020), p, px, 0.5, 0.7); cobbles(r, p, px, 0.22, 0.3, vec3(0.08,0.06,0.05), vec3(0.16,0.13,0.10)); }
  else if (yy > -26.0) {
    float q = fract(yy*0.19 + nz(vec2(s*0.006, 0.7))*1.4);
    vec3 c = q < 0.22 ? vec3(0.020,0.018,0.018) : q < 0.40 ? vec3(0.26,0.20,0.14) : q < 0.66 ? vec3(0.052,0.040,0.035) : q < 0.78 ? vec3(0.155,0.060,0.035) : vec3(0.080,0.065,0.052);
    r = grain(c, p, px, 0.55, 0.65);
    cobbles(r, p, px, 0.3, q < 0.40 && q > 0.22 ? 0.6 : 0.22, c*1.5, vec3(0.30,0.25,0.18));
    bedding(r, yy, px, 1.15, 0.30);
  } else if (yy > -64.0) {
    float warm = smoothstep(0.38, 0.66, nz(p*0.021 + 0.7));
    r = grain(mix(vec3(0.070,0.064,0.068), vec3(0.120,0.082,0.062), warm), p, px, 1.0, 0.55);
    float col = s/2.1 + (nz2(p*0.05) - 0.5)*1.5 + (nz2(p*0.23) - 0.5)*0.24;
    float j = abs(fract(col) - 0.5)*2.0;
    float fade = lodFade(px, 1.0);
    float joint = smoothstep(0.88, 0.99, j);
    float seg = y/(2.3 + 2.6*hash11(floor(col)*3.1)) + hash11(floor(col))*7.0 + (nz2(p*0.19) - 0.5)*0.5;
    float cj = smoothstep(0.09, 0.0, fract(seg))*lodFade(px, 0.5);
    r.alb *= 1.0 - max(joint, cj)*0.5*fade;
    r.alb *= 1.0 + (hash12(vec2(floor(col), floor(seg))) - 0.5)*0.55*fade;
    r.h += (1.0 - j*j)*0.30*fade - max(joint, cj)*0.16 + (hash12(vec2(floor(col), floor(seg))) - 0.5)*0.22*fade;
    vec2 vc = cellPattern(p*2.4);
    float ves = smoothstep(0.26, 0.12, vc.x)*step(0.74, vc.y)*lodFade(px, 0.22)*smoothstep(0.4, 0.65, nz2(p*0.09));
    r.alb *= 1.0 - ves*0.55; r.h -= ves*0.07;
    float parting = smoothstep(0.05, 0.0, abs(fract(yy/13.0 + nz(vec2(s*0.005, 0.4))*0.3) - 0.5))*smoothstep(0.3, 0.6, nz(vec2(s*0.017, 0.8)));
    r.alb = mix(r.alb, vec3(0.15,0.065,0.04), parting*0.7);
    cracks(r, p*vec2(1.0, 0.55), px, vec2(2.0, 1.6), 0.4);
  } else if (yy > -108.0) { r = grain(vec3(0.20,0.16,0.115), p, px, 1.3, 0.45); bedding(r, yy, px, 3.2, 0.28); cobbles(r, p, px, 0.7, 0.22, vec3(0.09,0.08,0.075), vec3(0.30,0.24,0.17)); }
  else if (yy > -170.0) { float band = fract(yy*0.045 + nz(vec2(s*0.003,0.2))); r = grain(band < 0.5 ? vec3(0.075,0.045,0.040) : vec3(0.040,0.036,0.038), p, px, 1.7, 0.5); cracks(r, p, px, vec2(5.0, 3.2), 0.9); cobbles(r, p, px, 1.4, 0.12, vec3(0.05), vec3(0.12,0.07,0.05)); }
  else { r = grain(vec3(0.050,0.046,0.050), p, px, 2.6, 0.5); cracks(r, p, px, vec2(11.0, 8.0), 1.0); bedding(r, yy, px, 12.0, 0.25); }
  `,
  // 1 Egypt: sand, cross-bedded sandstone, fossil limestone, Nubian sandstone, granite
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 13.0);
  if (d < 2.6 + nz(vec2(s*0.013, 0.4))*3.0) { r = grain(vec3(0.56,0.375,0.180), p, px, 0.4, 0.28); crossBeds(r, p, px, 1.4, 0.16, 0.2); }
  else if (yy > -20.0) { r = grain(vec3(0.47,0.310,0.150), p, px, 0.9, 0.30); crossBeds(r, p, px, 3.4, 0.42, 0.26); bedding(r, yy, px, 4.2, 0.2); }
  else if (yy > -66.0) {
    r = grain(vec3(0.60,0.505,0.340), p, px, 1.1, 0.26); bedding(r, yy, px, 3.1, 0.22); cracks(r, p, px, vec2(4.4, 2.8), 0.55);
    cobbles(r, p, px, 0.16, 0.26, vec3(0.52,0.42,0.28), vec3(0.70,0.62,0.45));
    fossils(r, p, px, 5.0, 0.30, vec3(0.74,0.66,0.48));
  } else if (yy > -86.0) { r = grain(vec3(0.185,0.150,0.105), p, px, 0.8, 0.35); bedding(r, yy, px, 0.55, 0.42); }
  else if (yy > -150.0) { r = grain(vec3(0.41,0.170,0.082), p, px, 1.5, 0.32); crossBeds(r, p, px, 7.0, 0.9, 0.24); bedding(r, yy, px, 9.0, 0.28); cracks(r, p, px, vec2(7.0, 12.0), 0.55); }
  else { r = grain(vec3(0.235,0.130,0.110), p, px, 1.6, 0.85); cracks(r, p, px, vec2(9.0, 7.0), 0.85); cobbles(r, p, px, 0.5, 0.45, vec3(0.05,0.045,0.045), vec3(0.45,0.30,0.25)); }
  `,
  // 2 Iceland: moss and tephra over basalt flows with columns, red scoria
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 10.0);
  if (d < 0.45) { r = grain(vec3(0.10,0.13,0.022), p, px, 0.25, 0.8); }
  else if (d < 3.4 + nz(vec2(s*0.021, 0.9))*2.0) {
    float q = fract(d*0.9 + nz(vec2(s*0.04, 0.2))*0.7);
    r = grain(q < 0.18 ? vec3(0.34,0.29,0.21) : q < 0.55 ? vec3(0.014,0.013,0.014) : vec3(0.085,0.055,0.032), p, px, 0.35, 0.5);
    bedding(r, d, px, 0.24, 0.3);
  } else {
    float flow = floor(yy/19.0);
    float f = fract(yy/19.0);
    vec3 base = mix(vec3(0.040,0.041,0.046), vec3(0.075,0.070,0.068), hash11(flow*5.3));
    r = grain(base, p, px, 1.0, 0.55);
    if (f < 0.12) { r = grain(vec3(0.17,0.060,0.032), p, px, 0.8, 0.6); cobbles(r, p, px, 0.55, 0.65, vec3(0.07,0.03,0.022), vec3(0.24,0.10,0.05)); }
    else if (f < 0.80) {
      float w = mix(1.6, 3.4, hash11(flow*11.0));
      float col = s/w + (nz2(p*0.07) - 0.5)*0.55 + flow*0.37;
      float j = abs(fract(col) - 0.5)*2.0;
      float fade = lodFade(px, w*0.45);
      float joint = smoothstep(0.88, 0.99, j);
      float facet = fract(col) < 0.33 ? 0.72 : fract(col) < 0.67 ? 1.12 : 0.9;
      r.alb *= mix(1.0, facet, fade) * (1.0 - joint*0.65*fade);
      r.alb *= 1.0 + (hash11(floor(col)) - 0.5)*0.28*fade;
      r.h += (1.0 - j*j)*0.75*fade - joint*0.3*fade;
      float cross = fract(y/(w*1.7) + hash11(floor(col))*7.0);
      float cj = smoothstep(0.05, 0.0, cross)*fade;
      r.alb *= 1.0 - cj*0.4; r.h -= cj*0.12;
    } else { cracks(r, p, px, vec2(1.9, 1.4), 0.85); }
  }
  `,
  // 3 Brazil: red laterite, orange saprolite, banded granite-gneiss
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 22.0);
  if (vFace.y < -3.0 && d < 15.0 + nz(vec2(s*0.021, 0.2))*9.0) {
    // reef limestone beneath the sea: pale, porous, packed with old coral
    r = grain(vec3(0.35,0.29,0.20), p, px, 0.8, 0.6);
    bedding(r, yy, px, 2.6, 0.16);
    fossils(r, p, px, 1.5, 0.5, vec3(0.66,0.56,0.42));
    fossils(r, p, px, 4.6, 0.32, vec3(0.52,0.30,0.20));
    cracks(r, p, px, vec2(3.2, 2.1), 0.45);
  }
  else if (d < 1.1) { r = grain(vec3(0.052,0.032,0.018), p, px, 0.35, 0.7); }
  else if (d < 9.0 + nz(vec2(s*0.011, 0.6))*7.0) { r = grain(vec3(0.37,0.095,0.030), p, px, 0.6, 0.35); cobbles(r, p, px, 0.18, 0.28, vec3(0.19,0.055,0.025), vec3(0.45,0.18,0.07)); }
  else if (d < 24.0 + nz(vec2(s*0.019, 0.8))*12.0) { r = grain(vec3(0.46,0.240,0.095), p, px, 0.9, 0.35); bedding(r, yy, px, 2.0, 0.2); cobbles(r, p, px, 1.5, 0.28, vec3(0.20,0.17,0.15), vec3(0.34,0.30,0.26)); }
  else if (yy > -190.0) {
    float band = nz(vec2(s*0.0042 + yy*0.0021, yy*0.021 + s*0.0016)) + (nz2(p*0.031)-0.5)*0.35;
    float q = fract(band*7.0);
    r = grain(q < 0.3 ? vec3(0.38,0.30,0.26) : q < 0.55 ? vec3(0.090,0.080,0.078) : vec3(0.245,0.195,0.175), p, px, 1.1, 0.75);
    cracks(r, p, px, vec2(12.0, 8.0), 0.75); cracks(r, p, px, vec2(2.7, 2.2), 0.3);
  } else { r = grain(vec3(0.090,0.072,0.068), p, px, 2.4, 0.65); cracks(r, p, px, vec2(14.0, 10.0), 1.0); }
  `,
  // 4 United States: the canyon's own column, with fossils in the limestones
  /* glsl */ `
  vec2 p = vec2(s, y);
  vec3 c = canyonStrata(y, p, px);
  float yy = y + (nz(p*0.0021) - 0.5)*5.0 + (nz2(p*0.011) - 0.5)*1.6;
  r = grain(c, p, px, 1.0, 0.30);
  if (d < 1.3) { r = grain(vec3(0.27,0.150,0.075), p, px, 0.4, 0.45); cobbles(r, p, px, 0.2, 0.35, vec3(0.30,0.22,0.15), vec3(0.50,0.40,0.28)); }
  else if (yy > 27.0) { bedding(r, yy, px, 1.7, 0.18); cracks(r, p, px, vec2(2.6, 3.4), 0.6); fossils(r, p, px, 3.6, 0.36, vec3(0.68,0.60,0.44)); cobbles(r, p, px, 0.28, 0.12, c*0.7, vec3(0.7,0.62,0.46)); }
  else if (yy > 17.0) { bedding(r, yy, px, 0.9, 0.30); cracks(r, p, px, vec2(2.2, 1.6), 0.45); fossils(r, p, px, 4.6, 0.22, vec3(0.62,0.50,0.32)); }
  else if (yy > -11.0) { crossBeds(r, p, px, 6.5, 0.65, 0.26); cracks(r, p, px, vec2(8.0, 16.0), 0.5);
    // Permian reptile trackways crossing the dune beds
    float tx = s/1.15; float lane = floor((yy + 4.0)/9.0);
    if (abs(yy + 4.0 - lane*9.0 - 4.5 - (fract(tx*0.5) < 0.5 ? 0.35 : -0.35) - sin(s*0.06)*1.3) < 0.55 && hash11(lane*3.1 + floor(s/40.0)) > 0.4) {
      vec2 q = vec2(fract(tx) - 0.5, (fract((yy - sin(s*0.06)*1.3)*1.35) - 0.5));
      float pad = smoothstep(0.22, 0.14, length(q*vec2(1.0,1.3)));
      float toes = smoothstep(0.07, 0.03, min(min(length(q - vec2(0.28, 0.13)), length(q - vec2(0.31, 0.0))), length(q - vec2(0.28, -0.13))));
      float m = max(pad, toes)*lodFade(px, 0.4); r.alb *= 1.0 - m*0.5; r.h -= m*0.12; } }
  else if (yy > -31.0) { bedding(r, yy, px, 0.5, 0.4); fossils(r, p, px, 6.0, 0.12, vec3(0.45,0.24,0.15)); }
  else if (yy > -63.0) { crossBeds(r, p, px, 4.0, 0.55, 0.18); bedding(r, yy, px, 3.4, 0.4); cracks(r, p, px, vec2(3.0, 4.0), 0.45); }
  else if (yy > -122.0) { cracks(r, p, px, vec2(9.0, 19.0), 0.75); cracks(r, p, px, vec2(2.4, 2.0), 0.25); fossils(r, p, px, 5.4, 0.26, vec3(0.62,0.33,0.22));
    float cave = smoothstep(0.80, 0.86, nz(p*vec2(0.017, 0.027) + 0.3)); r.alb *= 1.0 - cave*0.55; r.h -= cave*0.8; }
  else if (yy > -151.0) { bedding(r, yy, px, 0.62, 0.35); fossils(r, p, px, 4.0, 0.2, vec3(0.34,0.31,0.19)); }
  else if (yy > -178.0) { crossBeds(r, p, px, 3.0, 0.4, 0.24); bedding(r, yy, px, 2.1, 0.3); cobbles(r, p, px, 0.35, 0.25, vec3(0.12,0.07,0.04), vec3(0.33,0.20,0.11)); }
  else {
    float fol = fract((s*0.35 + y)*0.11 + (nz(p*0.014) - 0.5)*4.0);
    r = grain(fol < 0.55 ? vec3(0.036,0.033,0.040) : vec3(0.075,0.062,0.064), p, px, 0.9, 0.8);
    float vein = 1.0 - smoothstep(0.015, 0.05, abs(nz(p*vec2(0.009, 0.013) + vec2(0.0, 0.5)) - 0.5));
    r.alb = mix(r.alb, vec3(0.43,0.23,0.18), vein*0.9); r.h += vein*0.2;
    r.rough = 0.6; cracks(r, p, px, vec2(2.2, 6.0), 0.5);
  }
  `,
  // 5 India: alluvial soil bands over red Vindhyan sandstone
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 8.0);
  if (d < 0.9) { r = grain(vec3(0.095,0.060,0.030), p, px, 0.3, 0.6); }
  else if (yy > -48.0) {
    float k = (yy + 60.0)*0.16 + nz(vec2(s*0.008, 0.3))*1.6;
    float id = hash11(floor(k)*9.1);
    vec3 c = id < 0.28 ? vec3(0.30,0.185,0.090) : id < 0.50 ? vec3(0.44,0.320,0.170) : id < 0.68 ? vec3(0.185,0.105,0.055) : id < 0.84 ? vec3(0.36,0.245,0.140) : vec3(0.22,0.170,0.115);
    r = grain(c, p, px, 0.55, 0.35);
    bedding(r, yy, px, 0.7, 0.24);
    if (id > 0.84) cobbles(r, p, px, 0.5, 0.72, vec3(0.20,0.17,0.13), vec3(0.48,0.38,0.25));
    else cobbles(r, p, px, 0.14, 0.16, vec3(0.52,0.46,0.32), vec3(0.62,0.56,0.42));   // kankar nodules
    if (id > 0.68 && id <= 0.84) crossBeds(r, p, px, 1.8, 0.22, 0.2);
  } else if (yy > -160.0) { r = grain(vec3(0.34,0.095,0.050), p, px, 1.2, 0.30); crossBeds(r, p, px, 5.0, 0.7, 0.22); bedding(r, yy, px, 7.0, 0.32); cracks(r, p, px, vec2(9.0, 11.0), 0.6); fossils(r, p, px, 9.0, 0.12, vec3(0.52,0.28,0.17)); }
  else { r = grain(vec3(0.11,0.095,0.085), p, px, 2.0, 0.6); cracks(r, p, px, vec2(11.0, 8.0), 0.9); }
  `,
  // 6 Australia: red earth, ironstone, Hawkesbury sandstone, coal and shale
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 12.0);
  if (d < 7.0 + nz(vec2(s*0.01, 0.5))*5.0) { r = grain(vec3(0.43,0.100,0.026), p, px, 0.45, 0.30); cobbles(r, p, px, 0.12, 0.24, vec3(0.12,0.035,0.020), vec3(0.50,0.18,0.06)); }
  else if (d < 17.0 + nz(vec2(s*0.022, 0.1))*8.0) { r = grain(vec3(0.19,0.055,0.028), p, px, 0.7, 0.45); cobbles(r, p, px, 0.55, 0.7, vec3(0.055,0.025,0.022), vec3(0.30,0.095,0.040)); r.rough = 0.62; }
  else if (yy > -92.0) { r = grain(vec3(0.56,0.330,0.130), p, px, 1.2, 0.30); crossBeds(r, p, px, 5.5, 0.5, 0.30); bedding(r, yy, px, 6.0, 0.28); cracks(r, p, px, vec2(8.0, 13.0), 0.55);
    float iron = 1.0 - smoothstep(0.02, 0.08, abs(nz(p*vec2(0.007, 0.034)) - 0.55)); r.alb = mix(r.alb, vec3(0.20,0.050,0.025), iron*0.75); }
  else if (yy > -99.0) { r = grain(vec3(0.012,0.011,0.012), p, px, 0.5, 0.5); cracks(r, p, px, vec2(0.8, 0.5), 0.6); r.rough = 0.45; }
  else if (yy > -160.0) { r = grain(vec3(0.135,0.115,0.100), p, px, 0.8, 0.35); bedding(r, yy, px, 0.8, 0.38); fossils(r, p, px, 7.0, 0.2, vec3(0.30,0.27,0.22)); }
  else { r = grain(vec3(0.17,0.085,0.070), p, px, 2.2, 0.7); cracks(r, p, px, vec2(10.0, 8.0), 0.9); }
  `,
  // 7 Kenya: laterite and murram over tuff and vesicular basalt
  /* glsl */ `
  vec2 p = vec2(s, y);
  float yy = wavy(y, s, 14.0);
  if (d < 0.8) { r = grain(vec3(0.105,0.055,0.024), p, px, 0.3, 0.6); }
  else if (d < 7.5 + nz(vec2(s*0.014, 0.2))*4.0) { r = grain(vec3(0.40,0.100,0.032), p, px, 0.5, 0.34); cobbles(r, p, px, 0.11, 0.3, vec3(0.16,0.045,0.022), vec3(0.48,0.17,0.06)); }
  else if (d < 14.0 + nz(vec2(s*0.019, 0.7))*5.0) { r = grain(vec3(0.30,0.145,0.060), p, px, 0.6, 0.4); cobbles(r, p, px, 0.4, 0.72, vec3(0.13,0.055,0.028), vec3(0.40,0.20,0.09)); }
  else if (yy > -52.0) { r = grain(vec3(0.36,0.265,0.165), p, px, 1.0, 0.35); bedding(r, yy, px, 2.3, 0.28); cobbles(r, p, px, 0.8, 0.25, vec3(0.16,0.12,0.09), vec3(0.50,0.40,0.28)); }
  else if (yy > -150.0) { r = grain(vec3(0.060,0.050,0.048), p, px, 1.2, 0.55);
    float f = lodFade(px, 0.35); vec2 c = cellPattern(p*1.7); float ves = smoothstep(0.24, 0.12, c.x)*step(0.68, c.y)*f; r.alb *= 1.0 - ves*0.6; r.h -= ves*0.09;
    cracks(r, p*vec2(1.0, 0.4), px, vec2(2.6, 2.0), 0.7); bedding(r, yy, px, 17.0, 0.3); }
  else { r = grain(vec3(0.075,0.062,0.060), p, px, 2.5, 0.6); cracks(r, p, px, vec2(11.0, 8.0), 1.0); }
  `,
];

export function cutFaceFragment(w, LIB) {
  return /* glsl */ `
precision highp float;
${LIB}
uniform float uClipY;
uniform sampler2D uSplatA;
uniform sampler2D uSplatB;
uniform sampler2D uGrassMask;
uniform vec4 uCavity[3];     // s, y, half width, half height
uniform float uCavityKind[3];
uniform vec4 uDike;          // s, top y, strength
uniform float uFaceSide;
uniform float uDry;          // 1 = no soil roots (rock only)
varying vec3 vW;
varying vec3 vN;
varying vec4 vFace;          // s, top height, disc x, disc z
${GROUND}
${HELPERS}

void strata(float s, float y, float d, float px, out Rock r){
${STRATA[w]}
}

float cavityDist(int i, vec2 p){
  vec4 c = uCavity[i];
  if (c.z <= 0.0) return 1e5;
  vec2 q = p - c.xy;
  if (uCavityKind[i] < 0.5) {            // rectangular, carved by hand
    vec2 e = abs(q) - c.zw;
    return max(e.x, e.y);
  }
  float a = atan(q.y, q.x);
  float wob = 1.0 + (nz(vec2(a*0.19, float(i)*0.3)) - 0.5)*0.55 + (nz2(p*0.13) - 0.5)*0.25;
  return (length(q/c.zw) - wob)*min(c.z, c.w);
}

void main(){
  if (vW.y < uClipY) discard;
  float s = vFace.x, top = vFace.y, y = vW.y;
  float d = top - y;
  vec2 p = vec2(s, y);
  float cav = min(min(cavityDist(0, p), cavityDist(1, p)), cavityDist(2, p));
  if (cav < 0.0) discard;
  float px = max(length(fwidth(p)), 1e-4);
  Rock r;
  strata(s, y, d, px, r);

  // broken relief at ledge and boulder scale, so the section reads from across the gap
  {
    float k = smoothstep(0.7, 2.6, d);
    vec2 big = bedding(p + vec2(31.0, 3.0), px, 5.2), mid = bedding(p*vec2(1.0, 1.3), px, 1.55);
    r.alb *= mix(1.0, big.x*mix(1.0, mid.x, 0.55), 0.42*k);
    r.h += (big.y*0.55 + mid.y*0.45)*k;
    // harder knots standing proud and hollows weathered out
    float knot = smoothstep(0.62, 0.80, nz(p*0.047 + 0.37)*0.65 + nz2(p*0.19)*0.35);
    float hollow = smoothstep(0.66, 0.84, nz(p*vec2(0.031, 0.083) + 5.1)*0.65 + nz2(p*0.31 + 2.0)*0.35);
    r.alb *= 1.0 + (knot*0.16 - hollow*0.38)*k;
    r.h += (knot*0.55 - hollow*0.60)*k;
    vec3 body = r.alb;
    cobbles(r, p + 3.7, px, 1.9, 0.075, body*0.66, body*1.38);
    cobbles(r, p*vec2(1.0, 1.15) + 11.3, px, 0.62, 0.085, body*0.55, body*1.45);
    // small iron and manganese stains running down from the beds
    float stain = smoothstep(0.58, 0.78, nz(vec2(s*0.057, y*0.0071)))*smoothstep(0.45, 0.65, nz2(vec2(s*0.31, y*0.019)));
    r.alb *= 1.0 - stain*vec3(0.16, 0.30, 0.38)*k;
  }

  // roots threading down from the living surface
  vec4 wa = texture(uSplatA, vec2(vFace.z, vFace.w)/4480.0 + 0.5);
  float green = texture(uGrassMask, vec2(vFace.z, vFace.w)/4480.0 + 0.5).r;
  float living = smoothstep(0.05, 0.4, green)*(1.0 - uDry);
  if (living > 0.0 && d < 11.0 && px < 0.3) {
    float f = lodFade(px, 0.18);
    for (int k = 0; k < 3; k++) {
      float cell = k == 0 ? 4.6 : k == 1 ? 1.35 : 0.46;
      float ln = k == 0 ? 9.0 : k == 1 ? 4.2 : 1.7;
      float wd = k == 0 ? 0.17 : k == 1 ? 0.055 : 0.020;
      float id = floor(s/cell + float(k)*13.7);
      float h = hash11(id + float(k)*31.0);
      if (h < 0.5) continue;
      float cx = (id - float(k)*13.7 + 0.5)*cell + (nz(vec2(d*0.043 + h*7.0, h)) - 0.5)*cell*1.5 + (nz2(vec2(d*0.21, h*3.0)) - 0.5)*cell*0.8 + (nz2(vec2(d*0.9, h*9.0)) - 0.5)*cell*0.16;
      float len = ln*(0.35 + h*0.75);
      float wdt = wd*pow(max(1.0 - d/len, 0.0), 0.7)*(0.75 + 0.6*nz2(vec2(d*0.7, h)));
      float m = (1.0 - smoothstep(max(wdt - px, 0.0), wdt + px, abs(s - cx)))*step(d, len)*step(0.001, wdt);
      // side rootlets leaving the taproot
      float bi = floor(d/(cell*0.55)), bh = hash11(bi*7.3 + id);
      float along = (s - cx)*(bh < 0.5 ? -1.0 : 1.0), drop = d - (bi + 0.25)*cell*0.55;
      float reach = cell*0.42*bh;
      float tw = wd*0.34*max(1.0 - along/max(reach, 0.01), 0.0)*max(1.0 - d/len, 0.0);
      m = max(m, (1.0 - smoothstep(max(tw - px, 0.0), tw + px, abs(drop - along*0.65 - (nz2(vec2(along*1.3, bh)) - 0.5)*0.12)))*step(0.0, along)*step(along, reach)*step(d, len*0.9));
      m *= living*f;
      float round_ = 1.0 - smoothstep(0.0, max(wdt, 0.004), abs(s - cx));
      r.alb = mix(r.alb, vec3(0.30,0.185,0.095)*(0.65 + 0.7*h)*(0.7 + 0.5*round_), m*0.92);
      r.h += m*(0.03 + 0.05*round_);
    }
  }
  // thin dark topsoil and the grass lip
  float lip = 1.0 - smoothstep(0.05, 0.42, d);
  r.alb = mix(r.alb, r.alb*0.5 + vec3(0.006,0.010,0.001)*living*5.0, lip*0.8);

  // water seeping out along impermeable beds
  float seepN = nz(vec2(s*0.0123, floor(y/23.0)*0.17));
  float seepY = fract(y/23.0 + nz(vec2(s*0.004, 0.77))*0.8);
  float seep = smoothstep(0.60, 0.74, seepN)*smoothstep(0.0, 0.1, seepY)*smoothstep(1.0, 0.35, seepY);
  float streak = smoothstep(0.50, 0.72, texture(uNoise, vec2(s*0.115, y*0.0062)).g);
  float wet = seep*streak*step(3.0, d)*smoothstep(-210.0, -90.0, y);
  float runN = texture(uNoise, vec2(s*0.31, y*0.019 + uTime*0.058)).r;
  r.alb *= 1.0 - wet*0.45;
  r.rough = mix(r.rough, 0.12, wet*0.9);
  r.h += wet*(runN - 0.5)*0.08;

  // Iceland: glacier ice in section and a magma dike climbing from below
  vec3 emis = vec3(0.0);
  ${w === 2 ? `
  {
    float snow = texture(uSplatB, vec2(vFace.z, vFace.w)/4480.0 + 0.5).r;
    float iceT = smoothstep(0.15, 0.7, snow)*(26.0 + 20.0*nz(vec2(s*0.006, 0.2)));
    if (d < iceT) {
      float layer = fract(y*0.21 + (nz(p*0.011) - 0.5)*5.0);
      vec3 ice = mix(vec3(0.045,0.20,0.36), vec3(0.36,0.62,0.76), smoothstep(iceT*0.85, 0.0, d));
      ice *= 0.82 + 0.34*smoothstep(0.0, 0.5, layer)*smoothstep(1.0, 0.5, layer);
      float dirty = smoothstep(0.93, 0.98, fract(y*0.083 + (nz(p*0.007)-0.5)*3.0));
      ice = mix(ice, vec3(0.05,0.045,0.04), dirty*0.8);
      vec3 cr = cellEdge(p*vec2(0.19, 0.06) + (nz2(p*0.05)-0.5)*1.4);
      ice = mix(ice, vec3(0.012,0.09,0.24), (1.0 - smoothstep(0.01, 0.07, cr.x))*0.8);
      vec2 bub = cellPattern(p*2.2);
      ice += vec3(0.25,0.35,0.4)*smoothstep(0.16, 0.06, bub.x)*step(0.72, bub.y)*lodFade(px, 0.2);
      r.alb = ice; r.rough = 0.12; r.h = (nz2(p*0.2)-0.5)*0.35 - (1.0 - smoothstep(0.01, 0.07, cr.x))*0.3;
      emis += ice*vec3(0.10,0.22,0.34)*0.55;
    }
    float wx = s - uDike.x - (nz(vec2(y*0.0071, 0.4)) - 0.5)*70.0 - (nz2(vec2(y*0.037, 0.9)) - 0.5)*11.0;
    float widthD = mix(0.6, 9.0, smoothstep(uDike.y, uDike.y - 220.0, y));
    float dk = abs(wx) - widthD;
    // side sills splitting from the main dike
    float sill = abs(y + 96.0 - (s - uDike.x)*0.11 - (nz(vec2(s*0.019, 0.1)) - 0.5)*16.0) - 1.3;
    sill = max(sill, abs(s - uDike.x - 48.0) - 52.0);
    float sill2 = abs(y + 188.0 + (s - uDike.x)*0.18 - (nz(vec2(s*0.013, 0.6)) - 0.5)*22.0) - 2.2;
    sill2 = max(sill2, abs(s - uDike.x + 66.0) - 70.0);
    float all = min(min(dk, sill), sill2);
    float under = step(y, uDike.y);
    float core = (1.0 - smoothstep(-0.6, 0.5, all))*under;
    float halo = exp(-max(all, 0.0)*0.22)*under*smoothstep(uDike.y + 2.0, uDike.y - 14.0, y);
    float flow = texture(uNoise, vec2(s*0.061, y*0.012 - uTime*0.031)).r;
    float crust = texture(uNoise, vec2(s*0.17, y*0.045 - uTime*0.052)).a;
    vec3 magma = mix(vec3(5.2,0.75,0.06), vec3(11.0,4.6,0.7), smoothstep(0.45, 0.75, flow));
    magma *= 0.35 + 0.95*smoothstep(0.1, 0.55, crust);
    emis += magma*core + vec3(1.5,0.22,0.02)*halo*(1.0 - core)*0.55;
    r.alb = mix(r.alb, vec3(0.02), core);
  }` : ''}

  // toward the bottom and the centre the rock darkens into mantle and glows
  float rc = length(vFace.zw);
  float deep = smoothstep(-150.0, -420.0, y);
  float centre = smoothstep(780.0, 90.0, rc)*smoothstep(12.0, -150.0, y);
  float mantle = clamp(deep*0.85 + centre, 0.0, 1.0);
  if (mantle > 0.001) {
    r.alb = mix(r.alb, r.alb*vec3(0.24,0.19,0.18), mantle);
    vec3 c = cellEdge(p*0.055 + (vec2(nz(p*0.013), nz2(p*0.013)) - 0.5)*2.2);
    float vein = 1.0 - smoothstep(0.006, 0.07, c.x);
    float vm = smoothstep(0.46, 0.78, nz(p*0.0063 + vec2(0.0, uTime*0.0016)));
    float heat = clamp(smoothstep(-190.0, -430.0, y)*0.85 + smoothstep(520.0, 80.0, rc)*smoothstep(-20.0, -230.0, y), 0.0, 1.0);
    emis += vec3(3.8,0.82,0.10)*vein*vm*heat*(0.8 + 0.2*sin(uTime*1.7 + c.y*20.0));
    emis += vec3(0.30,0.060,0.008)*heat*heat*0.55;
  }

  // dressed edge around the buried chambers
  if (cav < 1.6) { float e = 1.0 - smoothstep(0.0, 1.6, cav); r.alb *= 1.0 - e*0.45; r.h -= e*0.3; }

  vec3 N = bumpN(normalize(vN), vW, r.h, 1.0);
  vec3 V = normalize(cameraPosition - vW);
  float ao = mix(1.0, 0.72, smoothstep(0.0, 260.0, d));
  ao *= 0.88 + 0.12*smoothstep(-0.5, 0.4, r.h);
  float sh = sunShadow(vW, normalize(vN));
  r.alb = r.alb*1.18 + 0.008;
  vec3 col = shadeSurface(vW, N, V, r.alb, r.rough, 0.0, ao, sh) + emis + r.emis;
  // lamps burn inside the chambers, behind this face (and, with the gap closed in disc space,
  // behind the one opposite): none of their light belongs on the cut itself
  col -= r.alb*lampLight(vW, N);
  // sky, cloud-sea and facing-wall bounce keeps the shaded cuts readable
  vec3 relief = N - normalize(vN);
  float tilt = clamp(1.0 + relief.y*1.4 + dot(relief, uSunDir)*0.9, 0.35, 1.8);
  float fill = mix(1.5, 0.45, smoothstep(0.07, 0.42, dot(r.alb, vec3(0.3, 0.55, 0.15))));
  col += r.alb*vec3(1.0, 0.9, 0.95)*fill*tilt*ao*(1.0 - 0.6*sh);
  col += r.alb*vec3(0.62, 0.36, 0.22)*smoothstep(-40.0, -320.0, y)*tilt*ao;
  // molten light from the heart of the disc rakes up the stone
  vec3 toCore = normalize(uCorePos - vW);
  float coreK = exp(-max(rc - 60.0, 0.0)/620.0)*mix(0.45, 1.0, smoothstep(20.0, -420.0, y));
  col += r.alb*vec3(3.3, 1.25, 0.36)*coreK*clamp(dot(N, toCore)*0.9 + 0.42, 0.04, 1.2);
  // the low sun rakes along the freshly cut edge
  col += r.alb*uSunColor*0.30*smoothstep(2.4, 0.0, d)*max(sh, 0.15);
  gl_FragColor = vec4(applyFog(col, vW), 1.0);
}
`;
}
