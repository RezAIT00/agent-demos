// The clockwork planet (unit radius, spin axis +y): guilloche enamel oceans, gold and copper plates
// with toothed coastlines, meridian ring, great ruby bearings and steam clouds.
import * as THREE from 'three';
import { makeMaterial, FRAG_RUBY, FRAG_METAL } from './shaders.js';
import { facetGem, lathe, torus, merge, xf, extrude, involute, circle, prep, FIN } from './geo.js';

// Direction (planet-fixed) of the city on the surface.
export const CITY_DIR = new THREE.Vector3(Math.cos(0.66) * 1, Math.sin(0.66), 0).normalize();

export const PLANET_NOISE = /* glsl */ `
uniform vec3 uCityDir;
float landNoise(vec3 p){
  vec3 w = p + 0.22*vec3(fbm3(p*2.3+3.0), fbm3(p*2.3+11.0), fbm3(p*2.3+23.0)) - 0.11;
  float n = fbm5(w*2.1 + vec3(4.2, 1.3, 7.9));
  float d = distance(p, uCityDir);
  n += 0.34*sstepr(0.55, 0.05, d);
  return n - 0.505;
}
// spherical plates: returns distance to the nearest joint, id in .y
vec2 plates(vec3 p, float sc){
  vec3 g = p*sc; vec3 i = floor(g), f = fract(g);
  float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int z=-1; z<=1+uZero; z++) for (int y=-1; y<=1+uZero; y++) for (int x=-1; x<=1+uZero; x++) {
    vec3 o = vec3(x,y,z); vec3 h = hash33(i+o);
    vec3 d = o + h - f; float dd = dot(d,d);
    if (dd < d1) { d2 = d1; d1 = dd; id = h.x*7.0 + h.z; } else if (dd < d2) d2 = dd;
  }
  return vec2(sqrt(d2) - sqrt(d1), fract(id));
}
`;

export const DIAL = /* glsl */ `
// Beyond its walls the town is the hub of a movement the size of a county: toothed wheels of gold
// and copper, openworked and jewelled, turning in moats of engine-turned blue enamel, with gardens
// between. Shared by the countryside and the planet so that one becomes the other.
struct Dial { vec3 col; float metal; float rough; float coat; float aniso; vec2 tilt; vec3 emit; float wheel; };
// r: metres from the town, a: bearing, px: metres per pixel, garden: colour of the fields here
Dial dialAt(float r, float a, float px, float t, vec3 garden){
  Dial d; d.col = garden; d.metal = 0.0; d.rough = 0.8; d.coat = 0.0; d.aniso = 0.0; d.tilt = vec2(0.0); d.emit = vec3(0.0); d.wheel = 0.0;
  float bf = log(max(r, 1.0)/640.0)/0.3853;
  float k = floor(bf);
  if (k < 0.0) return d;
  float r0 = 640.0*exp(k*0.3853), r1 = r0*1.47, w = r1 - r0;
  float kind = mod(k, 4.0);                       // 0 enamel, 1 gold wheel, 2 gardens, 3 copper wheel
  float aa = max(px, 0.002*w);
  float far = smoothstep(0.03*w, 0.12*w, px);     // too small to resolve: show the average
  float dir = mod(k, 2.0) < 0.5 ? 1.0 : -1.0;
  float ph = dir*t*0.014/(1.0 + 0.25*k) + k*1.7;

  // engine-turned enamel: the bed every wheel turns on
  float n2 = floor(6.2831853*r0/(w*0.17));
  float wave = (r - r0)/w*75.0 + 2.6*sin(a*n2);
  float gfade = 1.0 - smoothstep(0.006*w, 0.016*w, px);
  vec3 shallow = vec3(0.0,0.30,0.55);
  // each moat is fired in its own enamel: lapis, amethyst or peacock green
  float pal = mod(k, 3.0);
  vec3 deep = pal < 0.5 ? vec3(0.004,0.035,0.30) : pal < 1.5 ? vec3(0.085,0.008,0.27) : vec3(0.0,0.095,0.15);
  vec3 shallowE = pal < 0.5 ? shallow : pal < 1.5 ? vec3(0.32,0.05,0.58) : vec3(0.0,0.52,0.40);
  vec3 enamel = mix(deep, shallowE, 0.5 + 0.5*sin((r - r0)/w*6.2831853 - 1.5));
  if (kind == 2.0) {
    // gardens, with a bright canal and a gilded kerb down the middle
    float c = abs(r - (r0 + 0.5*w));
    float water = 1.0 - smoothstep(0.05*w - aa, 0.05*w + aa, c);
    float kerb = (1.0 - smoothstep(0.012*w, 0.012*w + aa, abs(c - 0.062*w)))*(1.0 - far);
    d.col = mix(garden, shallow, water); d.metal = 0.7*water; d.rough = mix(0.8, 0.12, water); d.coat = water;
    d.col = mix(d.col, vec3(1.0,0.72,0.30), kerb); d.metal = mix(d.metal, 1.0, kerb); d.rough = mix(d.rough, 0.2, kerb);
  } else {
    d.col = enamel*(1.0 + 0.25*sin(wave)*gfade); d.metal = 0.75; d.rough = 0.22; d.coat = 1.0;
    d.tilt = vec2(cos(wave)*0.16*gfade, 0.0);
  }
  if (kind == 1.0 || kind == 3.0) {
    float teethN = floor(6.2831853*r1/(0.21*w));
    float tooth = smoothstep(-0.35, 0.35, cos(teethN*(a + ph)));
    tooth = mix(tooth, 0.5, far);
    float outer = r1 - 0.04*w - (1.0 - tooth)*0.11*w;
    float inner = r0 + 0.07*w;
    float body = smoothstep(inner - aa, inner + aa, r)*(1.0 - smoothstep(outer - aa, outer + aa, r));
    // curved spokes between an inner and an outer rim
    float m = 5.0 + mod(k, 3.0)*2.0;
    float u = (a + ph + 0.55*(r - r0)/w/m*3.0)*m/6.2831853;
    float spoke = abs(fract(u) - 0.5)*6.2831853*r/m;
    float ri = r0 + 0.24*w, ro = r1 - 0.40*w;
    float hole = smoothstep(ri - aa, ri + aa, r)*(1.0 - smoothstep(ro - aa, ro + aa, r))*smoothstep(0.075*w - aa, 0.075*w + aa, spoke);
    float solid = body*(1.0 - hole);
    // polished bevels catch the sun along every edge
    float eo = outer - r, ei = r - inner, bw = 0.022*w;
    float bevel = 0.0; vec2 bt = vec2(0.0);
    if (eo < bw) { bt = vec2(0.75, 0.0); bevel = 1.0; }
    if (ei < bw) { bt = vec2(-0.75, 0.0); bevel = 1.0; }
    if (abs(r - ri) < bw && spoke > 0.075*w) { bt = vec2(0.7, 0.0); bevel = 1.0; }
    if (abs(r - ro) < bw && spoke > 0.075*w) { bt = vec2(-0.7, 0.0); bevel = 1.0; }
    bevel *= 1.0 - far;
    vec3 metalCol = kind == 1.0 ? vec3(1.0,0.68,0.24) : vec3(0.96,0.50,0.32);
    vec3 col = metalCol;
    float rough = 0.30, aniso = 0.65;
    // fine circles of snailing across the rims
    float sn = sin((r - r0)/w*160.0)*(1.0 - smoothstep(0.006*w, 0.015*w, px));
    col *= 1.0 + 0.10*sn; rough += 0.05*sn;
    if (bevel > 0.5) { rough = 0.10; aniso = 0.0; col = mix(metalCol, vec3(1.0), 0.18); }
    d.col = mix(d.col, col, solid); d.metal = mix(d.metal, 1.0, solid); d.rough = mix(d.rough, rough, solid);
    d.coat *= 1.0 - solid; d.aniso = aniso*solid; d.tilt = mix(d.tilt, bt*bevel, solid); d.wheel = solid;
    // the shadow of the wheel on the enamel
    float sh = smoothstep(outer + 0.07*w, outer, r)*(1.0 - solid) + hole*(1.0 - smoothstep(0.0, 0.06*w, min(r - ri, ro - r)));
    d.col *= 1.0 - 0.45*clamp(sh, 0.0, 1.0);
    // rubies set in gold chatons, one on every other spoke
    float v = (fract(u*0.5) - 0.5)*2.0*6.2831853*r/m;
    float uj = (fract(u*0.5 - 0.25) - 0.5)*2.0*6.2831853*r/m;
    float rj = r1 - 0.255*w;
    vec2 q = vec2(r - rj, uj);
    float dj = length(q);
    float chaton = (1.0 - smoothstep(0.135*w - aa, 0.135*w + aa, dj))*body;
    float ruby = (1.0 - smoothstep(0.082*w - aa, 0.082*w + aa, dj))*body;
    if (chaton > 0.0) {
      vec2 n = q/max(dj, 1e-3);
      d.col = mix(d.col, vec3(1.0,0.72,0.30), chaton); d.metal = mix(d.metal, 1.0, chaton); d.rough = mix(d.rough, 0.12, chaton);
      d.aniso *= 1.0 - chaton; d.tilt = mix(d.tilt, n*(dj > 0.108*w ? 0.55 : -0.55), chaton);
      d.col = mix(d.col, vec3(0.72,0.006,0.07), ruby); d.metal *= 1.0 - ruby; d.rough = mix(d.rough, 0.07, ruby); d.coat = mix(d.coat, 1.0, ruby);
      d.tilt = mix(d.tilt, q/(0.082*w)*0.7, ruby);
      d.emit = vec3(0.55,0.0,0.05)*ruby*(0.35 + 0.65*(1.0 - smoothstep(0.0, 0.08*w, dj)));
    }
  }
  return d;
}
`;

export const FRAG_PLANET = /* glsl */ `
${PLANET_NOISE}
${DIAL}
uniform mat3 uCityRot;        // town axes to planet axes
uniform float uBlur;          // 0 sharp, 1 rotationally averaged (spin faster than the eye)
uniform float uNightLights;
uniform float uRim;
void main(){
  vec3 Ng = faceN();
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = normalize(vObj);
  vec3 L = uKeyDir[uDomain];
  vec3 H = normalize(V+L);
  float lat = asin(clamp(p.y,-1.0,1.0)), lon = atan(p.z, p.x);
  float px = length(fwidth(p));                         // footprint on the unit sphere
  Surf s; s.Ng = Ng; s.N = Ng; s.T = vM0; s.aniso = 0.0; s.emit = vec3(0.0); s.occ = 1.0; s.coat = 0.0; s.metal = 0.0; s.f0 = vec3(0.04); s.albedo = vec3(0.1); s.rough = 0.4;

  float n = 0.0;
  if (uBlur < 0.999) n = landNoise(p);
  // toothed coastline: the continents ride on gear rings
  vec3 tp = p*190.0;
  float teeth = sign(sin(tp.x)*sin(tp.y)*sin(tp.z) + 0.001);
  float castle = teeth*0.006*(1.0 - smoothstep(0.004, 0.012, px));
  float land = smoothstep(-0.0015, 0.0015, n + castle);
  float coast = sstepr(0.035, 0.008, abs(n));

  vec3 direct = vec3(0.0), ambient = vec3(0.0), lights = vec3(0.0);
  if (uBlur > 0.001) land = mix(land, 0.0, uBlur*0.35);
  if (land > 0.5 && uBlur < 0.5) {
    vec2 pl = plates(p, 9.0);
    float joint = sstepr(0.045, 0.015, pl.x) * (1.0 - smoothstep(0.01, 0.03, px));
    float kind = pl.y;
    vec3 gold = vec3(1.0,0.70,0.27), copper = vec3(0.95,0.52,0.36), brass = vec3(0.92,0.76,0.40);
    float patina = smoothstep(0.46, 0.60, fbm3(p*7.0+2.0) + (kind-0.5)*0.5);
    s.metal = 0.82;
    s.f0 = (kind < 0.45 ? gold : kind < 0.72 ? copper : brass)*1.05;
    s.rough = 0.34 + 0.12*vnoise(p*160.0);
    // engraved relief: hills and field lines cut into each plate
    float e = vnoise(p*38.0 + kind*31.0);
    float lines = sin(e*46.0 + kind*17.0)*aaFade(e*46.0);
    vec3 tilt = (vec3(vnoise(p*55.0), vnoise(p*55.0+7.0), vnoise(p*55.0+13.0)) - 0.5)*0.55 + lines*0.05;
    // radial grain per plate
    vec3 axis = normalize(hash33(vec3(floor(kind*37.0)))-0.5);
    s.T = toW(normalize(cross(p, axis))); s.aniso = 0.45;
    // verdigris: dull turquoise crust over the copper
    if (patina > 0.5) {
      float v = fbm3(p*60.0);
      s.metal = 0.0; s.aniso = 0.0; s.f0 = vec3(0.04);
      s.albedo = mix(vec3(0.015,0.24,0.17), vec3(0.08,0.52,0.36), smoothstep(0.35,0.7,v));
      s.albedo = mix(s.albedo, vec3(0.22,0.50,0.08), smoothstep(0.55,0.75,fbm3(p*17.0+9.0)));
      s.rough = 0.55;
    }
    s.albedo = s.metal > 0.5 ? s.f0 : s.albedo;
    s.N = normalize(Ng + toW(tilt - p*dot(tilt,p))*0.5);
    if (joint > 0.0) { s.f0 *= 1.0 - 0.42*joint; s.albedo *= 1.0 - 0.42*joint; s.occ = 1.0 - 0.3*joint; }
    // brass gear track hugging the coast
    if (coast > 0.5) { s.metal = 1.0; s.f0 = vec3(0.96,0.78,0.40)*(0.85+0.3*step(0.0,teeth)); s.albedo = s.f0; s.rough = 0.2; s.aniso = 0.0; }
    // city lights after dusk
    float night = sstepr(0.08, -0.12, dot(Ng, L));
    if (night > 0.0 && uNightLights > 0.0) {
      vec3 g = p*240.0; vec3 h = hash33(floor(g));
      float cl = smoothstep(0.55, 0.75, fbm3(p*13.0+1.0));
      float lamp = step(0.80, h.x)*sstepr(0.55, 0.15, length(fract(g)-0.5))*cl;
      lamp = mix(lamp, cl*0.05, smoothstep(0.003, 0.008, px));
      float near = sstepr(0.10, 0.02, distance(p, uCityDir));
      lights = vec3(1.0,0.62,0.22)*(lamp*2.4 + near*cl*0.4)*night*uNightLights;
    }
  } else {
    // translucent blue enamel over engine-turned silver
    float rose = sin(lat*150.0 + 2.6*sin(lon*36.0));
    float rose2 = sin(lon*96.0 + 3.0*sin(lat*44.0));
    float fade = 1.0 - smoothstep(0.006, 0.018, px);
    vec3 east = normalize(cross(vec3(0.0,1.0,0.0), p) + vec3(1e-5));
    vec3 north = cross(p, east);
    float patch_ = step(0.5, fbm3(p*3.3+17.0));
    vec3 tilt = mix(north*cos(lat*150.0 + 2.6*sin(lon*36.0)), east*cos(lon*96.0 + 3.0*sin(lat*44.0)), patch_)*0.20*fade;
    s.N = normalize(Ng + toW(tilt));
    float engr = mix(rose, rose2, patch_)*fade;
    float depth = sstepr(0.0, -0.12, n);
    vec3 shallow = vec3(0.0,0.40,0.62), deep = vec3(0.004,0.030,0.30);
    vec3 enamel = mix(shallow, deep, depth);
    enamel = mix(enamel, vec3(0.006,0.05,0.34), uBlur*0.4);
    // silver under glass: saturated reflection coloured by the enamel
    s.metal = 0.75; s.f0 = enamel*1.25*(1.0 + 0.35*engr); s.albedo = enamel*(1.0+0.2*engr); s.rough = 0.24; s.coat = 1.0;
  }
  // around the town: the same wheels the countryside shows, so the climb is continuous
  vec3 town = vec3(dot(uCityRot[0], p), dot(uCityRot[1], p), dot(uCityRot[2], p));
  float away = acos(clamp(town.y, -1.0, 1.0))*40000.0;
  float mask = (1.0 - smoothstep(7600.0, 11800.0, away))*(1.0 - uBlur);
  if (mask > 0.0) {
    float bearing = atan(town.z, town.x);
    vec3 garden = mix(vec3(0.04,0.30,0.075), vec3(0.50,0.27,0.05), smoothstep(0.35,0.65,vnoise(p*210.0)));
    Dial dl = dialAt(away, bearing, px*40000.0, uFilmTime, garden);
    vec3 radial = uCityRot*vec3(cos(bearing), 0.0, sin(bearing));
    radial = normalize(radial - p*dot(radial, p));
    vec3 tang = cross(p, radial);
    vec3 n = toW(radial*dl.tilt.x + tang*dl.tilt.y);
    s.f0 = mix(s.f0, mix(vec3(0.035), dl.col, dl.metal), mask); s.albedo = mix(s.albedo, dl.col, mask);
    s.metal = mix(s.metal, dl.metal, mask); s.rough = mix(s.rough, dl.rough, mask); s.coat = mix(s.coat, dl.coat, mask);
    s.aniso = mix(s.aniso, dl.aniso, mask); if (dl.aniso > 0.01) s.T = toW(radial);
    s.N = normalize(mix(s.N, normalize(Ng + n), mask)); s.occ = mix(s.occ, 1.0, mask);
    lights = mix(lights, dl.emit, mask);
  }
  if (uBlur > 0.001) {          // long exposure of a spinning globe: latitude bands of gold and blue
    float bnd = vnoise(vec3(p.y*14.0, 0.5, 0.5));
    vec3 f = mix(vec3(0.01,0.08,0.45), vec3(0.62,0.52,0.28), smoothstep(0.42,0.72,bnd));
    s.N = normalize(mix(s.N, Ng, uBlur)); s.metal = mix(s.metal, 0.7, uBlur); s.coat = mix(s.coat, 1.0, uBlur); s.aniso = mix(s.aniso, 0.5, uBlur);
    s.T = toW(normalize(cross(vec3(0.0,1.0,0.0), p)+vec3(1e-5)));
    s.f0 = mix(s.f0, f, uBlur); s.albedo = mix(s.albedo, f, uBlur); s.rough = mix(s.rough, 0.22, uBlur); s.occ = mix(s.occ, 1.0, uBlur);
  }
  shadeSurf(s, vW, direct, ambient);
  direct += lights*(1.0 - uBlur);
  // thin blue atmosphere at the limb, brightest toward the sun
  float rim = pow(1.0 - clamp(dot(Ng,V),0.0,1.0), 3.2);
  direct += vec3(0.10,0.42,1.0)*rim*(0.18 + 1.1*clamp(dot(Ng,L)+0.25,0.0,1.0))*0.9*uRim;
  writeOut(direct, ambient, s.N);
}
`;

const FRAG_CLOUD = /* glsl */ `
uniform float uBlur;
uniform float uFade;
void main(){
  vec3 N = faceN();
  vec3 p = normalize(vObj);
  float a = uWorldTime*0.000012;
  vec3 q = vec3(cos(a)*p.x + sin(a)*p.z, p.y, -sin(a)*p.x + cos(a)*p.z);
  if (uBlur > 0.5) q = vec3(length(q.xz), q.y, 0.0);
  vec3 w = q*3.0 + 0.9*vec3(fbm3(q*3.4), fbm3(q*3.4+5.0), fbm3(q*3.4+9.0));
  float n = fbm5(w*vec3(1.0,2.4,1.0));
  float c = smoothstep(0.56, 0.80, n);
  c *= 0.55 + 0.75*fbm3(q*26.0);
  c = clamp(c, 0.0, 1.0)*0.92*uFade;
  if (c < 0.01) discard;
  vec3 L = uKeyDir[uDomain];
  float day = clamp(dot(N,L)*1.2 + 0.18, 0.0, 1.0);
  float sunset = sstepr(0.35, 0.0, abs(dot(N,L) - 0.1));
  vec3 col = vec3(0.88,0.90,0.94)*day*0.95 + vec3(1.0,0.45,0.18)*sunset*0.4 + vec3(0.02,0.05,0.14);
  oColor = vec4(col*c, c);
  oAmbient = vec4(0.0,0.0,0.0,c);
  oNormalDepth = vec4(0.0);
}
`;

const cache = new Map();
export function planetMaterials(domain) {
  if (cache.has(domain)) return cache.get(domain);
  const m = {
    surface: makeMaterial(FRAG_PLANET, { uBlur: 0, uNightLights: 1, uRim: 1, uCityDir: CITY_DIR.clone(), uCityRot: new THREE.Matrix3() }, { domain }),
    cloud: makeMaterial(FRAG_CLOUD, { uBlur: 0, uFade: 1 }, { domain, transparent: true }),
    brass: makeMaterial(FRAG_METAL, { uColor: new THREE.Vector3(0.95, 0.75, 0.40), uRough: 0.18, uPat: 0, uPatArg: new THREE.Vector4(1, 0, 1, 1), uCoat: 0, uWear: 0 }, { domain }),
    ruby: makeMaterial(FRAG_RUBY, { uColor: new THREE.Vector3(0.95, 0.02, 0.10), uDeep: new THREE.Vector3(0.55, 0.25, 0.4), uGlow: 1.6 }, { domain }),
  };
  cache.set(domain, m);
  return m;
}

let geos = null;
function geometries() {
  if (geos) return geos;
  const sphereG = prep(new THREE.IcosahedronGeometry(1, 48), 0);
  sphereG.computeVertexNormals();
  const smoothNormals = sphereG.attributes.position;
  const n = sphereG.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    const x = smoothNormals.getX(i), y = smoothNormals.getY(i), z = smoothNormals.getZ(i), l = Math.hypot(x, y, z);
    n.setXYZ(i, x / l, y / l, z / l);
  }
  const cloudG = prep(new THREE.SphereGeometry(1.018, 160, 100), 0);
  // meridian ring with ticks cut as fine beads (no marks, no numbers)
  const meridian = lathe([[1.105, -0.016, FIN.BEVEL], [1.125, -0.024], [1.152, -0.016, FIN.BEVEL], [1.152, 0.016, FIN.BEVEL], [1.125, 0.024], [1.105, 0.016, FIN.BEVEL], [1.105, -0.016]], 256);
  meridian.rotateX(Math.PI / 2);
  const caps = [], gems = [];
  for (const s of [1, -1]) {
    const cup = lathe([[0.0, 0.985], [0.20, 0.985], [0.205, 1.01], [0.17, 1.03], [0.13, 1.02], [0, 1.02]], 48);
    const gear = extrude(involute(48, 0.008), [circle(0.13, 40)], { h: 0.016, y: 0.99, b: 0.002 });
    const axle = lathe([[0, 1.02], [0.03, 1.02], [0.03, 1.15], [0.0, 1.15]], 24);
    let part = merge([cup, gear, axle]);
    const gem = facetGem(0.105, 2, 0.7);
    gem.translate(0, 1.055, 0);
    if (s < 0) { part = xf(part, { r: [Math.PI, 0, 0] }); gem.rotateX(Math.PI); }
    caps.push(part); gems.push(gem);
  }
  // two toothed gear rings the continents ride on
  const rings = [];
  for (const [lat, z] of [[0.0, 96], [1.04, 50], [-0.62, 78]]) {
    const r = Math.cos(lat) * 1.011;
    const m = (2 * r) / z;
    const g = extrude(involute(z, m, { steps: 5 }), [circle(r - 0.050, 400)], { h: 0.009, y: Math.sin(lat) * 1.011 - 0.0045, b: 0.0018, bk: 1 });
    rings.push(g);
  }
  geos = { sphereG, cloudG, meridian, caps: merge(caps), gems: merge(gems), rings: merge(rings) };
  return geos;
}

export function buildPlanet(domain, { clouds = true } = {}) {
  const g = geometries(), m = planetMaterials(domain);
  const root = new THREE.Group();
  const spin = new THREE.Group();     // everything that turns once a day
  root.add(spin);
  const surf = new THREE.Mesh(g.sphereG, m.surface);
  const rings = new THREE.Mesh(g.rings, m.brass);
  const gems = new THREE.Mesh(g.gems, m.ruby);
  spin.add(surf, rings, gems);
  if (clouds) { const c = new THREE.Mesh(g.cloudG, m.cloud); c.renderOrder = 120; spin.add(c); }
  const fixed = new THREE.Group();    // bearings and meridian stay with the orrery arm
  const mer = new THREE.Mesh(g.meridian, m.brass);
  mer.rotation.y = -110 * Math.PI / 180;
  const caps = new THREE.Mesh(g.caps, m.brass);
  fixed.add(mer, caps);
  root.add(fixed);
  return { ringsMesh: rings, root, spin, fixed, mats: m };
}
