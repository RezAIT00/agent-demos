// The planet below: surface and cloud maps are baked once on the GPU, then an
// analytic full-screen pass draws ground, ocean glint, night lights, clouds and a
// single-scattering atmosphere. Real scale, no far-plane or tessellation limits.
import * as THREE from 'three';

export const PLANET_RADIUS = 6371000; // metres
export const ORBIT_ALTITUDE = 230000;
export const PLANET_CENTER = new THREE.Vector3(0, -(PLANET_RADIUS + ORBIT_ALTITUDE), 0);

const CAP = 0.36; // sine of the baked cap's half angle (~21 degrees)
const MAP_SIZE = 8192;

const NOISE = /* glsl */ `
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p, int n){ float a = 0.5, s = 0.0, t = 0.0; for (int i = 0; i < n; i++) { s += a * vn(p); t += a; p = p * 2.03 + vec3(11.7, 4.3, 7.9); a *= 0.52; } return s / t; }
float ridge(vec3 p, int n){ float a = 0.5, s = 0.0, t = 0.0; for (int i = 0; i < n; i++) { float v = 1.0 - abs(vn(p) * 2.0 - 1.0); s += a * v * v; t += a; p = p * 2.07 + vec3(3.1, 9.7, 5.3); a *= 0.55; } return s / t; }
`;

const BAKE_FS = /* glsl */ `
precision highp float;
varying vec2 vUv;
${NOISE}

vec2 h22(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
float worley(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + h22(i + g) * 0.9 + 0.05 - f;
    d = min(d, dot(r, r));
  }
  return sqrt(d);
}

// a long weather front: an arc with fibres running along it
float front(vec2 p, vec2 centre, float rad, float midAngle, float span, float width, float seed) {
  vec2 d = p - centre;
  float r = length(d);
  float a = mod(atan(d.y, d.x) - midAngle + 3.14159265, 6.2831853) - 3.14159265;
  float across = (r - rad) / width;
  float env = exp(-across * across) * (1.0 - smoothstep(0.55, 1.0, abs(a) / span));
  if (env < 0.003) return 0.0;
  float fib = fbm(vec3(a * rad * 60.0 + across * 1.3, (r - rad) * 520.0, seed), 6);
  float lump = fbm(vec3(p * 240.0, seed), 6);
  return clamp(env * (smoothstep(0.3, 0.72, fib * 0.6 + lump * 0.4) * 1.3 + 0.1), 0.0, 1.0);
}

float cyclone(vec2 q, vec2 centre, float size, float spin) {
  vec2 d = (q - centre) / size;
  // ragged, slightly oval outline rather than a drawn circle
  vec2 wob = vec2(fbm(vec3(d * 2.2, 3.0), 4), fbm(vec3(d * 2.2, 8.0), 4)) - 0.5;
  d += wob * 0.55 * smoothstep(0.1, 0.9, length(d));
  d.x *= 0.86;
  float r = length(d);
  if (r > 2.6) return 0.0;
  float a = atan(d.y, d.x) * spin - log(r + 0.08) * 2.6;
  vec3 sp = vec3(cos(a), sin(a), r * 1.3); // seamless spiral coordinates
  float warp = fbm(sp * 2.4 + 4.0, 5) - 0.5;
  float arms = cos(a * 3.0 + warp * 3.2) * 0.5 + 0.5;
  float fib = fbm(vec3(sp.xy * 3.6 + warp, r * 7.5), 6);
  float lumps = fbm(vec3(d * 9.0, 5.0), 6);
  float knots = fbm(vec3(d * 27.0, 9.0), 5);
  float body = exp(-r * r * 5.0) * (0.55 + 0.45 * smoothstep(0.15, 0.75, arms + knots - 0.5));
  float tail = exp(-r * r * 0.6) * smoothstep(0.56, 0.97, arms);
  float dens = body * (0.4 + fib * 0.6 + knots * 0.6) + tail * smoothstep(0.3, 0.68, fib * 0.3 + lumps * 0.4 + knots * 0.3) * 1.2;
  return clamp(dens, 0.0, 1.0) * smoothstep(0.04, 0.12, r + (knots - 0.5) * 0.12);
}

void main() {
  vec2 q = (vUv - 0.5) * 2.0 * ${CAP.toFixed(4)};
  vec3 n = vec3(q.x, sqrt(max(0.0, 1.0 - dot(q, q))), q.y);

  // ---- land ----
  vec3 w = vec3(fbm(n * 9.0 + 3.1, 5), fbm(n * 9.0 + 17.7, 5), fbm(n * 9.0 + 41.3, 5)) - 0.5;
  vec3 p = n + w * 0.12;
  float cont = fbm(p * 11.0 + vec3(2.3, 0.0, 5.1), 6);
  // composition: a continent toward -x, islands ahead, open ocean under the sunrise
  vec2 k0 = q - vec2(-0.15, -0.09), k1 = q - vec2(0.115, -0.055), k2 = q - vec2(0.17, -0.19), k3 = q - vec2(-0.02, -0.215);
  cont += 0.15 * exp(-dot(k0, k0) * 70.0);
  cont += 0.1 * exp(-dot(k1, k1) * 600.0);
  cont += 0.09 * exp(-dot(k3, k3) * 220.0);
  cont -= 0.13 * exp(-dot(k2, k2) * 45.0);
  float detail = fbm(p * 90.0, 9) - 0.5;
  float coastNoise = fbm(p * 36.0 + 7.0, 7) - 0.5;
  float land = cont + detail * 0.19 + coastNoise * 0.2;
  float sea = 0.535;
  float mountains = ridge(p * 46.0 + w * 2.0, 8);
  float elev = land > sea ? 0.5 + clamp((land - sea) * 2.2, 0.0, 0.2) + clamp(mountains - 0.48, 0.0, 0.5) * smoothstep(sea, sea + 0.07, land) * 1.1
                          : 0.5 - clamp((sea - land) * 3.5, 0.004, 0.5);
  float river = pow(1.0 - abs(vn(p * 75.0 + w * 14.0 + detail * 3.0) * 2.0 - 1.0), 26.0);
  float moist = fbm(p * 26.0 + 9.0, 7) + detail * 0.45 + river * 0.3 + (vn(n * 1300.0) - 0.5) * 0.14;

  // ---- city lights: bright cores and speckled sprawl, mostly near coasts ----
  float coast = 1.0 - smoothstep(0.0, 0.075, land - sea);
  float region = smoothstep(0.49, 0.66, fbm(n * 34.0 + 23.0, 4));
  float town = smoothstep(0.6, 0.8, fbm(n * 330.0 + 5.0, 5));
  float cores = smoothstep(0.66, 0.86, fbm(n * 150.0 + 51.0, 4));
  float grain = smoothstep(0.52, 0.86, vn(n * 2300.0)) * 0.75 + smoothstep(0.55, 0.9, vn(n * 1100.0)) * 0.45;
  float road = pow(1.0 - abs(vn(n * 640.0 + w * 9.0) * 2.0 - 1.0), 34.0);
  float city = step(sea, land) * region * (0.35 + 0.65 * coast)
             * (cores * cores * (0.45 + grain) * 1.4 + town * grain * 0.85 + road * 0.16 * (0.3 + town));

  // ---- clouds: separate cloud families, warped only gently so they stay lumpy, not smeared ----
  vec2 w1 = vec2(fbm(vec3(q * 24.0, 1.0), 4), fbm(vec3(q * 24.0, 9.0), 4)) - 0.5;
  vec2 w2 = vec2(fbm(vec3(q * 120.0, 3.0), 3), fbm(vec3(q * 120.0, 5.0), 3)) - 0.5;
  vec2 cp = q + w1 * 0.012 + w2 * 0.0022;
  float fine = fbm(vec3(cp * 640.0, 2.0), 5);
  float mid = fbm(vec3(cp * 150.0, 4.0), 5);
  // cellular billows give cloud tops their cauliflower texture
  float billow = (1.0 - worley(cp * 230.0 + w2 * 1.5)) * 0.55 + (1.0 - worley(cp * 590.0 + 5.0)) * 0.3 + fine * 0.5 - 0.1;
  vec2 ec = vec2(0.047, -0.128);
  float nearEye = smoothstep(1.3, 2.4, length(cp - ec) / 0.038);

  // broad overcast decks with broken, lumpy interiors
  float sys = fbm(vec3((q + w1 * 0.03) * vec2(13.0, 21.0), 6.0), 5);
  float base = smoothstep(0.565, 0.745, sys + (mid - 0.5) * 0.34);
  float deck = base * smoothstep(0.36, 0.8, billow + base * 0.2);

  // fields of discrete cumulus puffs
  float field = smoothstep(0.5, 0.66, fbm(vec3(q * 33.0 + w1 * 1.5, 8.0), 4));
  vec2 pp = (q + w2 * 0.004) * 360.0;
  float puffA = 1.0 - worley(pp);
  float puffB = 1.0 - worley(pp * 2.7 + 17.0);
  float puffs = smoothstep(0.56, 0.84, puffA * 0.7 + puffB * 0.3 + (fine - 0.5) * 0.9) * field;

  // open honeycomb cells over the ocean
  float honeyMask = smoothstep(0.55, 0.68, fbm(vec3(q * 21.0 + 13.0, 3.0), 4));
  float honey = smoothstep(0.36, 0.72, worley(cp * 170.0 + w2 * 2.0) + (fine - 0.5) * 0.8) * honeyMask;

  float dens = deck * 0.92;
  dens = 1.0 - (1.0 - dens) * (1.0 - puffs * 0.9);
  dens = max(dens, honey * 0.48);
  dens *= 0.2 + 0.8 * nearEye;

  float tex = 0.55 + 0.75 * smoothstep(0.3, 0.8, billow);
  dens = max(dens, front(cp, vec2(-0.12, -0.27), 0.17, 0.95, 0.85, 0.012, 21.0) * 0.9 * tex);
  dens = max(dens, front(cp, vec2(0.25, 0.04), 0.17, -2.45, 0.8, 0.01, 33.0) * 0.75 * tex);
  dens = max(dens, front(cp, vec2(-0.02, 0.2), 0.2, -1.9, 0.9, 0.015, 47.0) * 0.8 * tex);
  dens = max(dens, cyclone(q + w2 * 0.002, ec, 0.036, 1.0));
  dens = max(dens, cyclone(q + w2 * 0.002, vec2(-0.17, 0.1), 0.032, 1.0) * 0.9);

  // thin high cirrus drawn out by the jet stream
  vec2 j = vec2(cp.x * 0.86 + cp.y * 0.5, cp.y * 0.86 - cp.x * 0.5);
  float cirrus = smoothstep(0.57, 0.82, fbm(vec3(j.x * 55.0, j.y * 260.0, 12.0), 6));
  dens = max(dens, cirrus * smoothstep(0.52, 0.68, fbm(vec3(q * 16.0, 31.0), 4)) * 0.3);
  dens = clamp(dens, 0.0, 1.0);

  gl_FragColor = vec4(clamp(elev, 0.0, 1.0), clamp(moist, 0.0, 1.0), clamp(city, 0.0, 1.0), dens);
}
`;

const FULLSCREEN_VS = /* glsl */ `
varying vec3 vRay;
void main() {
  mat4 inv = inverse(projectionMatrix);
  vec4 v = inv * vec4(position.xy, 0.0, 1.0);
  vec3 dirView = v.xyz / v.w;
  vRay = transpose(mat3(viewMatrix)) * dirView;
  gl_Position = vec4(position.xy, 0.9999999, 1.0);
}
`;

const COMMON = /* glsl */ `
uniform vec3 uCenter;
const float R = ${(PLANET_RADIUS / 1000).toFixed(1)};      // km
const float RA = R + 110.0;
vec2 sphere(vec3 ro, vec3 rd, float rad) {
  float b = dot(ro, rd);
  vec3 q = ro - b * rd;
  float h = rad * rad - dot(q, q);
  if (h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}
`;

const DEPTH_FS = /* glsl */ `
precision highp float;
varying vec3 vRay;
${COMMON}
void main() {
  vec3 ro = (cameraPosition - uCenter) * 0.001;
  vec3 rd = normalize(vRay);
  vec2 hit = sphere(ro, rd, R);
  if (hit.x > hit.y || hit.y < 0.0) discard;
  gl_FragColor = vec4(0.0);
}
`;

const PLANET_FS = /* glsl */ `
precision highp float;
varying vec3 vRay;
uniform sampler2D tMap;
uniform vec3 uSun;
uniform vec3 uSunGround;
uniform float uTime, uExposure;
${COMMON}
${NOISE}

const vec3 BETA_R = vec3(0.0058, 0.0125, 0.0295);
const float BETA_M = 0.0045;
const float HR = 9.5;
const float HM = 2.4;

// optical depth from a point toward the sun (Chapman-style closed form)
float airmass(float h, float cosz, float H) {
  float x = (R + h) / H;
  float c = sqrt(1.5707963 * x);
  if (cosz >= 0.0) return H * exp(-h / H) * c / ((c - 1.0) * cosz + 1.0);
  float sinz = sqrt(max(0.0, 1.0 - cosz * cosz));
  float h0 = (R + h) * sinz - R; // altitude of closest approach
  if (h0 < -18.0) return 1e5;
  float x0 = (R + h0) / H;
  float c0 = sqrt(1.5707963 * x0);
  return H * (2.0 * c0 * exp(-h0 / H) - c / ((c - 1.0) * (-cosz) + 1.0) * exp(-h / H));
}

vec3 sunLight(vec3 p, vec3 sunDir) {
  float r = length(p);
  float h = r - R;
  float mu = dot(p / r, sunDir);
  float odr = airmass(max(h, 0.0), mu, HR);
  float odm = airmass(max(h, 0.0), mu, HM);
  return exp(-(BETA_R * odr + BETA_M * 1.1 * odm));
}

vec2 mapUv(vec3 n, float drift) {
  return n.xz / (2.0 * ${CAP.toFixed(4)}) + 0.5 + vec2(drift, drift * 0.35);
}

float ggx(vec3 n, vec3 v, vec3 l, float rough) {
  vec3 h = normalize(v + l);
  float a2 = rough * rough * rough * rough;
  float nh = max(dot(n, h), 0.0);
  float d = nh * nh * (a2 - 1.0) + 1.0;
  float f = 0.02 + 0.98 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  return a2 / (3.14159 * d * d) * f / (4.0 * max(dot(n, v), 0.08));
}

void main() {
  vec3 ro = (cameraPosition - uCenter) * 0.001;
  vec3 rd = normalize(vRay);
  vec2 atm = sphere(ro, rd, RA);
  if (atm.x > atm.y || atm.y < 0.0) discard;
  vec2 gnd = sphere(ro, rd, R);
  bool hit = gnd.x < gnd.y && gnd.x > 0.0;

  float t0 = max(atm.x, 0.0);
  float t1 = hit ? gnd.x : atm.y;
  float drift = uTime * 0.00036;
  float cloudDrift = uTime * 0.0005;
  vec3 color = vec3(0.0);
  float sunE = 3.4;

  if (hit) {
    vec3 P = ro + rd * gnd.x;
    vec3 n = normalize(P);
    vec2 uv = mapUv(n, drift);
    vec4 m = texture2D(tMap, uv);
    float texel = 1.0 / ${MAP_SIZE.toFixed(1)};
    float hx = texture2D(tMap, uv + vec2(texel * 1.5, 0.0)).r - texture2D(tMap, uv - vec2(texel * 1.5, 0.0)).r;
    float hz = texture2D(tMap, uv + vec2(0.0, texel * 1.5)).r - texture2D(tMap, uv - vec2(0.0, texel * 1.5)).r;
    float land = smoothstep(0.497, 0.503, m.r);
    float height = max(0.0, m.r - 0.5);
    // fine breakup that only resolves near the nadir
    float fine = vn(vec3(uv * 5200.0, 1.0)) * 0.6 + vn(vec3(uv * 11800.0, 2.0)) * 0.4 - 0.5;
    float foot = clamp(1.0 - fwidth(uv.x) * 9000.0, 0.0, 1.0);
    float micro = vn(vec3(uv * 29000.0, 11.0)) - 0.5;
    float foot2 = clamp(1.0 - fwidth(uv.x) * 30000.0, 0.0, 1.0);
    float patchy = vn(vec3(uv * 1500.0, 12.0)) * 0.6 + vn(vec3(uv * 3700.0, 13.0)) * 0.4 - 0.5;

    vec3 desert = vec3(0.27, 0.175, 0.095);
    vec3 green = vec3(0.035, 0.065, 0.027);
    vec3 forest = vec3(0.014, 0.034, 0.016);
    vec3 rock = vec3(0.10, 0.082, 0.07);
    vec3 snow = vec3(0.7, 0.72, 0.76);
    vec3 ground = mix(desert, green, smoothstep(0.38, 0.52, m.g));
    ground = mix(ground, forest, smoothstep(0.54, 0.66, m.g));
    ground = mix(ground, rock, smoothstep(0.07, 0.2, height));
    ground = mix(ground, snow, smoothstep(0.26, 0.36, height + fine * 0.06));
    ground *= 1.0 + fine * 0.55 * foot + patchy * 0.5 + micro * 0.35 * foot2;

    float depth = clamp((0.5 - m.r) * 14.0, 0.0, 1.0);
    vec3 water = mix(vec3(0.012, 0.075, 0.095), vec3(0.003, 0.014, 0.04), depth);
    vec3 albedo = mix(water, ground, land);

    // relief normal from the height gradient
    vec3 tx = normalize(vec3(1.0, 0.0, 0.0) - n * n.x);
    vec3 tz = cross(tx, n);
    vec3 bn = normalize(n - (tx * hx + tz * hz) * 3.4 * land);

    vec3 sunT = sunLight(P + n * 1.0, uSunGround);
    float mu = dot(n, uSunGround);
    float diff = max(dot(bn, uSunGround), 0.0) * smoothstep(-0.03, 0.06, mu);
    vec3 skyAmb = vec3(0.075, 0.14, 0.27) * smoothstep(-0.14, 0.35, mu) + vec3(0.16, 0.07, 0.035) * exp(-mu * mu * 90.0) * 0.35;

    // cloud shadow on the ground
    vec3 tang = uSunGround - n * mu;
    float tl = max(length(tang), 1e-4);
    vec2 sunUv = (tang.xz / tl) * min(9.0 * tl / max(mu, 0.12), 60.0) / (2.0 * ${CAP.toFixed(4)} * R);
    float shadow = 1.0 - 0.7 * texture2D(tMap, mapUv(n, cloudDrift) + sunUv).a;

    color = albedo * (sunT * diff * sunE * shadow + skyAmb);
    // ocean glint
    vec3 wn = normalize(n + (vec3(vn(vec3(uv * 900.0, 3.0)), 0.0, vn(vec3(uv * 900.0, 7.0))) - 0.5) * 0.05);
    // wind slicks and swell break the sun path into streaks and sparkle
    float slick = vn(vec3(uv.x * 260.0 + uv.y * 120.0, uv.y * 900.0 - uv.x * 300.0, 6.0));
    float rough = 0.27 + 0.13 * vn(vec3(uv * 140.0, 5.0)) + 0.1 * (slick - 0.5) + 0.07 * micro * foot2;
    color += (1.0 - land) * sunT * sunE * ggx(wn, -rd, uSunGround, rough) * smoothstep(-0.02, 0.05, mu) * shadow * 0.9;
    // sky reflection at grazing angles
    float fres = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 5.0);
    color += (1.0 - land) * fres * skyAmb * 2.2;

    // city lights on the night side
    float night = 1.0 - smoothstep(-0.09, 0.07, mu);
    float spark = 0.7 + 0.6 * vn(vec3(uv * 3400.0, 9.0));
    color += mix(vec3(1.0, 0.42, 0.11), vec3(1.0, 0.75, 0.45), m.b) * pow(m.b, 1.25) * spark * night * 1.7;
  }

  // ---- cloud shell ----
  vec2 cl = sphere(ro, rd, R + 9.0);
  if (cl.x < cl.y && cl.x > 0.0) {
    vec3 P = ro + rd * cl.x;
    vec3 n = normalize(P);
    vec2 uv = mapUv(n, cloudDrift);
    float d = texture2D(tMap, uv).a;
    float foot = clamp(1.0 - fwidth(uv.x) * 7000.0, 0.0, 1.0);
    float fine = vn(vec3(uv * 3600.0, 4.0)) * 0.65 + vn(vec3(uv * 9100.0, 8.0)) * 0.35 - 0.5;
    d = clamp(d + fine * 0.5 * foot * smoothstep(0.02, 0.3, d) * (1.0 - d * 0.5), 0.0, 1.0);
    if (d > 0.002) {
      float mu = dot(n, uSunGround);
      vec3 tang = uSunGround - n * mu;
      float tl = max(length(tang), 1e-4);
      vec2 toSun = (tang.xz / tl) / (2.0 * ${CAP.toFixed(4)} * R);
      float s1 = texture2D(tMap, uv + toSun * 5.0).a;
      float s2 = texture2D(tMap, uv + toSun * 18.0).a;
      float s3 = texture2D(tMap, uv - toSun * 5.0).a;
      // taller side facing the sun catches light, the lee side falls into shade
      float lit = clamp(1.0 + (d - s1) * 1.7 - s2 * 0.55 + (s3 - d) * 0.3, 0.12, 1.5);
      vec3 sunT = sunLight(P + n * 3.0, uSunGround);
      float wrap = clamp((mu + 0.06) * 2.6, 0.0, 1.0) * (0.35 + 0.65 * clamp(mu * 2.5 + 0.25, 0.0, 1.0));
      vec3 cc = sunT * sunE * 0.27 * wrap * lit + vec3(0.07, 0.13, 0.26) * smoothstep(-0.14, 0.3, mu) * (0.6 + 0.4 * d);
      cc += vec3(0.004, 0.006, 0.012);
      // thin edges forward-scatter the sunrise
      cc += sunT * pow(max(dot(rd, uSunGround), 0.0), 6.0) * (1.0 - d) * 0.9 * smoothstep(-0.04, 0.05, mu);
      float a = smoothstep(0.0, 0.85, d) * 0.97;
      if (hit) color = mix(color, cc, a);
      else color = cc * a;
    }
  }

  // ---- atmosphere ----
  const int N = 24;
  vec3 sumR = vec3(0.0), sumM = vec3(0.0);
  float odR = 0.0, odM = 0.0;
  float len = t1 - t0;
  // sample around the point of closest approach, where the air is densest
  float tc = clamp(-dot(ro, rd), t0, t1);
  float prev = t0;
  for (int i = 1; i <= N; i++) {
    float s = float(i) / float(N) * 2.0 - 1.0;
    float warped = s * abs(s) * 0.7 + s * 0.3;
    float t = warped < 0.0 ? tc + warped * (tc - t0) : tc + warped * (t1 - tc);
    float dt = t - prev;
    vec3 p = ro + rd * (prev + dt * 0.5);
    prev = t;
    float h = max(length(p) - R, 0.0);
    float dr = exp(-h / HR) * dt;
    float dm = exp(-h / HM) * dt;
    odR += dr;
    odM += dm;
    vec3 T = sunLight(p, uSun) * exp(-(BETA_R * (odR - dr * 0.5) + BETA_M * 1.1 * (odM - dm * 0.5)));
    sumR += T * dr;
    sumM += T * dm;
  }
  float mu = dot(rd, uSun);
  float pr = 0.0597 * (1.0 + mu * mu);
  float g = 0.78;
  float pm = 0.0796 * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5)) * 3.0;
  float E = 17.0;
  vec3 inscatter = E * (sumR * BETA_R * pr + sumM * BETA_M * pm);
  vec3 trans = exp(-(BETA_R * odR + BETA_M * 1.1 * odM));
  // multiple-scattering fill keeps the day-side limb deep blue rather than grey
  float lit = smoothstep(-0.2, 0.25, dot(normalize(ro + rd * tc), uSun));
  inscatter += (1.0 - trans) * vec3(0.012, 0.045, 0.13) * lit;

  // airglow: a thin green-teal shell high above the night limb
  if (!hit) {
    float alt = length(ro + rd * tc) - R;
    float night = 1.0 - smoothstep(-0.05, 0.25, dot(normalize(ro + rd * tc), uSun));
    inscatter += vec3(0.005, 0.03, 0.02) * exp(-pow((alt - 92.0) / 5.5, 2.0)) * night;
    inscatter += vec3(0.01, 0.016, 0.05) * exp(-pow((alt - 55.0) / 26.0, 2.0)) * 0.5;
  }

  float alpha;
  vec3 outc;
  if (hit) {
    outc = color * trans + inscatter;
    alpha = 1.0;
  } else {
    outc = color * trans + inscatter;
    alpha = clamp(1.0 - dot(trans, vec3(0.2, 0.5, 0.3)), 0.0, 1.0);
  }
  // dither away banding in the long soft gradients
  float dn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  outc = max(outc * (1.0 + dn * 0.025), 0.0);
  gl_FragColor = vec4(outc * uExposure, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function bake(renderer) {
  const max = renderer.capabilities.maxTextureSize;
  const size = Math.min(MAP_SIZE, max);
  const rt = new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: false,
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
  });
  rt.texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: BAKE_FS,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);

  const prevTarget = renderer.getRenderTarget();
  const prevAuto = renderer.autoClear;
  const prevTone = renderer.toneMapping;
  renderer.autoClear = false;
  renderer.toneMapping = THREE.NoToneMapping;
  // tiles keep each GPU submission short
  const tiles = 8;
  const step = size / tiles;
  rt.scissorTest = true;
  const gl = renderer.getContext();
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      rt.scissor.set(x * step, y * step, step, step);
      // mipmaps are generated once, on the final tile
      rt.texture.generateMipmaps = x === tiles - 1 && y === tiles - 1;
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      gl.finish();
    }
  }
  rt.scissorTest = false;
  renderer.setRenderTarget(prevTarget);
  renderer.autoClear = prevAuto;
  renderer.toneMapping = prevTone;
  mat.dispose();
  return rt.texture;
}

export function createPlanet({ renderer }) {
  const map = bake(renderer);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

  const uniforms = {
    tMap: { value: map },
    uSun: { value: new THREE.Vector3() },
    uSunGround: { value: new THREE.Vector3() },
    uCenter: { value: PLANET_CENTER.clone() },
    uTime: { value: 0 },
    uExposure: { value: 1 },
  };

  const depthMat = new THREE.ShaderMaterial({
    uniforms: { uCenter: uniforms.uCenter },
    vertexShader: FULLSCREEN_VS,
    fragmentShader: DEPTH_FS,
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
  });
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FULLSCREEN_VS,
    fragmentShader: PLANET_FS,
    depthTest: true,
    depthWrite: false,
    transparent: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });

  const group = new THREE.Group();
  group.name = 'planet';
  const depth = new THREE.Mesh(geometry, depthMat);
  depth.renderOrder = 9;
  const color = new THREE.Mesh(geometry, mat);
  color.renderOrder = 10;
  for (const m of [depth, color]) {
    m.frustumCulled = false;
    group.add(m);
  }

  // The ground is lit as if the sun stood higher than the disc Film draws (golden hour below),
  // so day, terminator and city-lit night are all in view at once.
  const setSunDirection = (v) => {
    uniforms.uSun.value.copy(v).normalize();
    const g = uniforms.uSun.value;
    const el = Math.asin(g.y) + THREE.MathUtils.degToRad(19.5);
    const flat = Math.hypot(g.x, g.z) || 1;
    uniforms.uSunGround.value.set((g.x / flat) * Math.cos(el), Math.sin(el), (g.z / flat) * Math.cos(el));
  };
  setSunDirection(new THREE.Vector3(0.6, -0.215, -0.77));

  return {
    group,
    uniforms,
    setSunDirection,
    update(t) {
      uniforms.uTime.value = t;
    },
  };
}
