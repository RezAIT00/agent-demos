// Procedural ground materials. Each returns albedo, roughness and a bump height in metres.
// uv is in metres (disc space), so patterns stay crisp at any distance.

export const GROUND = /* glsl */ `
struct Mat { vec3 alb; float rough; float h; };

// distance-aware detail fade: 1 near the camera, 0 where a feature of size s is sub-pixel
float lodFade(float px, float s){ return 1.0 - smoothstep(s*0.22, s*0.9, px); }

vec2 cellPattern(vec2 p){   // returns (distance to centre, random id)
  vec2 i = floor(p), f = fract(p);
  float best = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 o = hash22(i + g);
    vec2 d = g + o*0.86 + 0.07 - f;
    float l = dot(d, d);
    if (l < best) { best = l; id = hash12(i + g + 17.3); }
  }
  return vec2(sqrt(best), id);
}
vec3 cellEdge(vec2 p){      // (edge distance, random id, centre distance)
  vec2 i = floor(p), f = fract(p);
  float f1 = 9.0, f2 = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 d = g + hash22(i + g)*0.82 + 0.09 - f;
    float l = length(d);
    if (l < f1) { f2 = f1; f1 = l; id = hash12(i + g + 3.7); } else if (l < f2) f2 = l;
  }
  return vec3(f2 - f1, id, f1);
}

Mat pebbles(vec2 uv, float px, vec3 base, vec3 stoneA, vec3 stoneB, float scale, float cover){
  Mat m;
  float n = nz(uv*0.061);
  m.alb = base*(0.82 + 0.36*n);
  m.rough = 0.93; m.h = (nz2(uv*0.19) - 0.5)*0.05;
  float f = lodFade(px, scale);
  if (f > 0.0) {
    vec2 warp = vec2(nz2(uv*0.11/scale), nz2(uv*0.11/scale + 0.37)) - 0.5;
    vec2 c = cellPattern(uv/scale + warp*0.85);
    float on = step(1.0 - cover, c.y);
    float r = 0.13 + 0.36*pow(fract(c.y*7.13), 1.7);
    float s = on*smoothstep(r, r - 0.14, c.x);
    vec3 sc = mix(stoneA, stoneB, fract(c.y*13.7));
    m.alb = mix(m.alb, sc*(0.8 + 0.45*(1.0 - c.x)), s*f);
    m.alb *= 1.0 - on*smoothstep(r + 0.16, r, c.x)*(1.0 - s)*0.28*f;
    m.h += s*sqrt(max(0.0, r*r - c.x*c.x))*scale*0.55*f;
    m.rough = mix(m.rough, 0.7, s*f);
  } else m.alb = mix(m.alb, mix(stoneA, stoneB, 0.5), cover*0.28);
  return m;
}

Mat soilM(vec2 uv, float px, vec3 dark, vec3 light){
  Mat m = pebbles(uv, px, mix(dark, light, smoothstep(0.25, 0.75, nz(uv*0.0137))), dark*1.35, light*1.25, 0.11, 0.3);
  float f = lodFade(px, 0.5);
  float clod = nz2(uv*0.61);
  m.alb *= 1.0 + (clod - 0.5)*0.42*f;
  m.h += (clod - 0.5)*0.08*f + (nz(uv*0.047) - 0.5)*0.09;
  return m;
}

// short grass seen as a surface (the blades themselves are separate geometry)
Mat grassM(vec2 uv, float px, vec3 colA, vec3 colB, vec3 dry){
  Mat m;
  float patchy = smoothstep(0.34, 0.66, nz(uv*0.0093));
  float fine = nz2(uv*0.083);
  m.alb = mix(colA, colB, patchy);
  m.alb = mix(m.alb, dry, smoothstep(0.55, 0.82, nz(uv*0.0211 + 0.31))*0.75);
  m.alb *= 0.80 + 0.40*fine;
  float f = lodFade(px, 0.13);
  float tuft = 0.5;
  if (f > 0.0) {
    float a = texture(uNoise, uv*0.74*vec2(1.0, 0.24)).b;
    float b = texture(uNoise, rot2(1.1)*uv*0.93*vec2(0.24, 1.0) + 0.5).b;
    tuft = max(a, b);
    m.alb *= mix(1.0, 0.70 + 0.62*smoothstep(0.35, 0.9, tuft), f);
  }
  m.rough = 0.92;
  m.h = (tuft - 0.5)*0.05*f + (nz(uv*0.27) - 0.5)*0.07;
  return m;
}

Mat leafLitterM(vec2 uv, float px, vec3 base, vec3 leafA, vec3 leafB){
  Mat m = soilM(uv, px, base*0.7, base*1.25);
  float f = lodFade(px, 0.1);
  if (f > 0.0) {
    for (int i = 0; i < 2; i++) {
      vec2 q = uv/0.14 + float(i)*7.31;
      vec2 c = floor(q), r = hash22(c);
      vec2 d = rot2(r.x*TAU)*(fract(q) - 0.5);
      float leaf = smoothstep(1.0, 0.7, length(d*vec2(2.4, 4.4)));
      float on = step(0.42, r.y);
      m.alb = mix(m.alb, mix(leafA, leafB, fract(r.y*9.0)), leaf*on*f*0.85);
      m.h += leaf*on*0.012*f;
    }
  } else m.alb = mix(m.alb, (leafA + leafB)*0.5, 0.25);
  float mossy = smoothstep(0.5, 0.75, nz(uv*0.031 + 0.2));
  m.alb = mix(m.alb, vec3(0.052, 0.085, 0.026)*(0.7 + 0.6*nz2(uv*0.37)), mossy*0.7);
  return m;
}

Mat sandM(vec2 uv, float px, vec3 a, vec3 b, float rippleLen, float rippleAmp, vec2 wind){
  Mat m;
  float macro = nz(uv*0.0041);
  m.alb = mix(a, b, smoothstep(0.3, 0.7, macro));
  m.alb *= 0.93 + 0.14*nz2(uv*0.027);
  float f = lodFade(px, rippleLen*0.7);
  float warp = (nz(uv*0.043) - 0.5)*rippleLen*5.0 + (nz2(uv*0.17) - 0.5)*rippleLen*0.7;
  float ph = (dot(uv, wind) + warp)/rippleLen;
  float s = fract(ph);
  float prof = s < 0.6 ? s/0.6 : (1.0 - s)/0.4;
  prof = prof*prof*(3.0 - 2.0*prof);
  float amp = rippleAmp*(0.45 + 0.9*nz(uv*0.0131 + 0.7));
  m.h = prof*amp*f;
  m.alb *= 1.0 + (prof - 0.5)*0.07*f;
  float gf = lodFade(px, 0.025);
  if (gf > 0.0) {
    float g = texture(uNoise, uv*7.3).b;
    m.alb *= 1.0 + (g - 0.5)*0.30*gf;
    m.h += (g - 0.5)*0.004*gf;
  }
  m.rough = 0.9;
  return m;
}

Mat rockM(vec2 uv, float px, vec3 a, vec3 b, float crackScale, float crackK){
  Mat m;
  float n1 = nz(uv*0.019), n2 = nz2(uv*0.071), n3 = nz(uv*0.31);
  m.alb = mix(a, b, smoothstep(0.3, 0.72, n1*0.6 + n2*0.4));
  m.alb *= 0.84 + 0.32*n3;
  m.h = (n2 - 0.5)*0.45 + (n3 - 0.5)*0.12;
  float f = lodFade(px, crackScale*0.12);
  if (f > 0.0) {
    vec3 c = cellEdge(uv/crackScale + (vec2(n2, n3) - 0.5)*0.9);
    // joints open and close along their length, so they never read as drawn contour lines
    float crack = (1.0 - smoothstep(0.01, 0.12, c.x))*smoothstep(0.42, 0.74, nz2(uv/crackScale*0.41 + 4.1));
    m.alb *= 1.0 - crack*0.24*f*crackK;
    m.alb *= 1.0 + (c.y - 0.5)*0.16*f;
    m.h -= crack*0.055*f*crackK;
    m.h += (c.y - 0.5)*0.09*f*crackK;
  }
  float mf = lodFade(px, 0.11);
  if (mf > 0.0) { float g = nz2(uv*1.7 + 2.3), k = nz(uv*4.3); m.alb *= 1.0 + ((g - 0.5)*0.24 + (k - 0.5)*0.12)*mf; m.h += ((g - 0.5)*0.05 + (k - 0.5)*0.016)*mf; }
  float sf = lodFade(px, 0.05);
  if (sf > 0.0) { float g = texture(uNoise, uv*3.9).b; m.alb *= 1.0 + (g - 0.5)*0.3*sf; m.h += (g - 0.5)*0.016*sf; }
  m.rough = 0.86;
  return m;
}

Mat rockM(vec2 uv, float px, vec3 a, vec3 b, float crackScale){ return rockM(uv, px, a, b, crackScale, 1.0); }

Mat snowM(vec2 uv, float px){
  Mat m;
  float n = nz(uv*0.013), n2 = nz2(uv*0.09);
  m.alb = mix(vec3(0.72,0.77,0.86), vec3(0.87,0.89,0.92), smoothstep(0.35, 0.7, n));
  m.alb *= 0.94 + 0.12*n2;
  m.rough = 0.55;
  m.h = (n2 - 0.5)*0.25 + (nz(uv*0.41) - 0.5)*0.04*lodFade(px, 0.4);
  return m;
}

Mat flagstoneM(vec2 uv, float px, vec3 a, vec3 b, vec2 size, float mortar){
  Mat m;
  vec2 q = uv/size;
  float row = floor(q.y);
  q.x += hash11(row*1.7)*0.8;
  vec2 c = floor(q), f = fract(q);
  float id = hash12(c);
  vec2 e = min(f, 1.0 - f)*size;
  float joint = 1.0 - smoothstep(mortar, mortar + max(px, 0.004), min(e.x, e.y));
  float lf = lodFade(px, min(size.x, size.y)*0.8);
  m.alb = mix(a, b, mix(0.5, id, lf));
  m.alb *= 0.86 + 0.28*nz(uv*0.23);
  m.alb *= 1.0 + (nz2(uv*1.7) - 0.5)*0.2*lodFade(px, 0.12);
  m.alb *= 1.0 - joint*0.45*lf;
  m.h = (1.0 - joint)*0.012*lf + (id - 0.5)*0.008;
  m.rough = 0.75;
  return m;
}

Mat asphaltM(vec2 uv, float px){
  Mat m;
  m.alb = vec3(0.055,0.055,0.060)*(0.82 + 0.36*nz(uv*0.047));
  float f = lodFade(px, 0.03);
  if (f > 0.0) { float g = texture(uNoise, uv*8.0).b; m.alb *= 1.0 + (g - 0.5)*0.8*f; m.h = (g - 0.5)*0.006*f; } else m.h = 0.0;
  vec3 c = cellEdge(uv*0.21 + nz2(uv*0.3));
  m.alb *= 1.0 - (1.0 - smoothstep(0.006, 0.02, c.x))*0.5*lodFade(px, 0.08);
  m.rough = 0.8;
  return m;
}

Mat mudM(vec2 uv, float px, vec3 a, vec3 b, float wet){
  Mat m;
  float n = nz(uv*0.039), n2 = nz2(uv*0.21);
  m.alb = mix(a, b, smoothstep(0.3, 0.7, n));
  m.alb *= 0.86 + 0.28*n2;
  m.h = (n2 - 0.5)*0.06;
  float f = lodFade(px, 0.08);
  if (f > 0.0) {
    vec3 c = cellEdge(uv/0.55 + (vec2(n2, n) - 0.5)*0.6);
    float crack = 1.0 - smoothstep(0.02, 0.09, c.x);
    m.alb *= 1.0 - crack*0.35*f*(1.0 - wet);
    m.h -= crack*0.02*f*(1.0 - wet);
  }
  m.rough = mix(0.92, 0.32, wet);
  return m;
}

// hoof-trampled, dusty ground
Mat dustM(vec2 uv, float px, vec3 a, vec3 b){
  Mat m = pebbles(uv, px, mix(a, b, smoothstep(0.3, 0.7, nz(uv*0.017))), a*0.82, b*1.08, 0.065, 0.16);
  float gf = lodFade(px, 0.09);
  if (gf > 0.0) { float g = nz2(uv*1.35); m.alb *= 1.0 + (g - 0.5)*0.26*gf; m.h += (g - 0.5)*0.012*gf; }
  float f = lodFade(px, 0.4);
  vec2 c = cellPattern(uv*2.1);
  m.h -= smoothstep(0.3, 0.1, c.x)*step(0.55, c.y)*0.025*f;
  m.alb *= 1.0 - smoothstep(0.3, 0.1, c.x)*step(0.55, c.y)*0.12*f;
  return m;
}

// crop rows (rice stubble, wheat, vegetables)
Mat fieldM(vec2 uv, float px, vec3 soil, vec3 crop, vec2 dir, float spacing, float fill){
  Mat m;
  float x = dot(uv, dir)/spacing;
  float row = abs(fract(x) - 0.5)*2.0;
  float f = lodFade(px, spacing*0.8);
  float leaf = nz2(uv*0.9);
  float on = smoothstep(fill + 0.16, fill - 0.16, row + (leaf - 0.5)*0.5);
  on = mix(fill, on, f);
  m.alb = mix(soil*(0.8 + 0.4*nz(uv*0.12)), crop*(0.68 + 0.64*leaf), on);
  m.rough = 0.9;
  m.h = on*0.09*f + (leaf - 0.5)*0.03*f;
  return m;
}

// Bedded, jointed rock: courses of uneven thickness split by vertical joints into blocks.
// q = (metres along the wall, height). Returns albedo factor and relief in metres.
vec2 bedding(vec2 q, float px, float course){
  float y = q.y + (nz(q*vec2(0.019, 0.007)) - 0.5)*course*1.4 + (nz2(q*0.09) - 0.5)*course*0.25;
  float row = floor(y/course + 0.55*nz(vec2(y*0.021/course, 0.31)));
  float f = fract(y/course + 0.55*nz(vec2(y*0.021/course, 0.31)));
  float wide = course*(0.7 + 1.7*hash11(row*3.17 + 0.2));
  float x = (q.x + (nz2(q*vec2(0.05, 0.11)) - 0.5)*course*0.9)/wide + hash11(row*7.31);
  float id = hash12(vec2(floor(x), row));
  float fx = fract(x);
  float joint = (1.0 - smoothstep(0.02, 0.02 + max(px/wide, 0.04), min(fx, 1.0 - fx)))*step(0.28, hash12(vec2(floor(x + 0.5), row + 41.0)));
  float under = 1.0 - smoothstep(0.0, 0.16 + px/course, f);       // shaded line under each ledge
  float lip = smoothstep(0.80, 0.95, f);
  float fade = lodFade(px, course*0.55);
  float alb = 1.0 + ((id - 0.5)*0.30 - under*0.40 + lip*0.14 - joint*0.34)*fade;
  float h = ((id - 0.5)*0.30 + f*0.34 - joint*0.18)*course*0.28*fade;
  return vec2(alb, h);
}

// Grand Canyon rock column, shared by the terrain walls and the cut faces
vec3 canyonStrata(float y, vec2 p, float px){
  float wave = (nz(p*0.0021) - 0.5)*5.0 + (nz2(p*0.011) - 0.5)*1.6;
  float yy = y + wave;
  vec3 c;
  if (yy > 27.0) c = vec3(0.50,0.41,0.28);                 // Kaibab limestone
  else if (yy > 17.0) c = vec3(0.40,0.27,0.16);            // Toroweap
  else if (yy > -11.0) c = vec3(0.60,0.49,0.33);           // Coconino sandstone
  else if (yy > -31.0) c = vec3(0.30,0.075,0.036);         // Hermit shale
  else if (yy > -63.0) c = mix(vec3(0.36,0.115,0.052), vec3(0.45,0.23,0.12), step(0.55, fract(yy*0.135)));  // Supai
  else if (yy > -122.0) c = vec3(0.37,0.10,0.052);         // Redwall limestone
  else if (yy > -132.0) c = vec3(0.27,0.20,0.13);          // Muav
  else if (yy > -151.0) c = vec3(0.17,0.175,0.105);        // Bright Angel shale
  else if (yy > -178.0) c = vec3(0.22,0.125,0.068);        // Tapeats sandstone
  else {                                                   // Vishnu schist, veined with granite
    c = vec3(0.105,0.082,0.080);
    float vein = 1.0 - smoothstep(0.0, 0.05, abs(nz(vec2(p.x*0.031 + yy*0.012, yy*0.058)) - 0.5));
    c = mix(c, vec3(0.31,0.155,0.125), vein*0.8);
  }
  // fine bedding and varnish streaks
  float bed = texture(uNoise, vec2(yy*0.0137, 0.37)).r;
  float bed2 = texture(uNoise, vec2(yy*0.071, 0.71 + p.x*0.0004)).g;
  c *= 0.74 + 0.52*bed;
  c *= 1.0 + (bed2 - 0.5)*0.55*(1.0 - smoothstep(0.6, 2.4, px));
  return c;
}
`;
