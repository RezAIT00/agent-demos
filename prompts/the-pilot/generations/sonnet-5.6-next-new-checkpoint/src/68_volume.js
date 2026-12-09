// ---------------------------------------------------------------------------
// volumetrics inside the heads: dust shafts, clouds, rain, storm; and the
// composite that adds air haze from real air density (scale height 8.5 km).
// ---------------------------------------------------------------------------
const GLSL_CLOUDS = `
const float FLOOR_L = ${FLOOR_Y.toFixed(3)};
uniform float uCloudT;
uniform vec4 uClear; // live page only: clear air around the seat you sit in
uniform sampler3D uNoise;
float remap01(float x, float a, float b){ return clamp((x - a)/(b - a), 0.0, 1.0); }

// capsule 3 (400 m per unit): the lifting condensation level is 3.2 km above the floor
// (27 C at the floor, dew point 1 C), so cumulus banks hang under the 8 km ceiling
float cloud3(vec3 p, bool detail){
  float h = (p.y - FLOOR_L)*400.0;
  if (h < 3040.0 || h > 5900.0) return 0.0;
  vec3 drift = vec3(uCloudT*0.0021, 0.0, uCloudT*0.0008);
  vec4 big = texture(uNoise, vec3(p.x*0.034, 0.13, p.z*0.034) + drift);
  float cov = remap01(big.r*0.6 + big.a*0.4, 0.45, 0.68);
  vec4 n = texture(uNoise, p*0.105 + drift*2.0);
  vec4 n2 = texture(uNoise, p*0.27 + drift*3.1);   // the cauliflower heads
  float top = 3750.0 + 1700.0*cov + (n.g - 0.5)*900.0 + (n2.g - 0.5)*800.0;
  float base = 3230.0 + (n2.r - 0.5)*340.0;   // a ragged condensation level, not a ruled line
  float prof = smoothstep(base, base + 230.0, h)*(1.0 - smoothstep(top - 450.0, top, h));
  float d = remap01(prof*(cov*1.35) - (1.0 - n.g)*0.5 - (1.0 - n2.g)*0.3 + 0.06, 0.0, 0.26);
  // the banks sit behind the seated mech, never on the camera side
  d *= (1.0 - smoothstep(-5.0, -1.0, p.z))*(1.0 - smoothstep(6.4, 8.2, length(p.xz)));
  if (uClear.w > 0.0) d *= smoothstep(uClear.w*0.55, uClear.w, length(p - uClear.xyz));
  if (detail && d > 0.0) {
    vec4 m = texture(uNoise, p*0.62 + drift*5.0), m2 = texture(uNoise, p*1.9 + drift*9.0);
    d = clamp(d - ((1.0 - m.g)*0.55 + (1.0 - m2.g)*0.3)*(1.0 - d*0.72), 0.0, 1.0);
  }
  return d;
}

const vec3 STORMS[5] = vec3[5](vec3(-4.3, 1.2, -2.2), vec3(4.7, 1.05, -3.4), vec3(-3.4, 0.8, 2.6), vec3(5.9, 0.85, 1.4), vec3(-1.4, 0.6, 5.8));
float gStorm = 0.0;   // set by cloud4: this sample belongs to a thunderstorm
// capsule 4 (8 km per unit): a broken sea of cumulus at 1-3 km, thin altocumulus and
// cirrus above, and cumulonimbus boiling up to 15-17 km with anvils at the tropopause
float cloud4(vec3 p, bool detail){
  float h = (p.y - FLOOR_L)*8.0; // km
  gStorm = 0.0;
  if (h < 0.7 || h > 20.5) return 0.0;
  vec3 drift = vec3(uCloudT*0.0004, 0.0, uCloudT*0.00022);
  float d = 0.0;
  vec4 big = texture(uNoise, vec3(p.x*0.047, 0.57, p.z*0.047) + drift);
  if (h < 4.2) {
    float cov = remap01(big.r*0.6 + big.g*0.4, 0.34, 0.66);
    vec4 n = texture(uNoise, p*0.46 + drift*3.0);
    float top = 1.7 + 1.5*cov + (n.g - 0.55)*1.6;
    float prof = smoothstep(0.85, 1.15, h)*(1.0 - smoothstep(top - 0.5, top, h));
    d = remap01(prof*cov*1.4 - (1.0 - n.g)*0.62, 0.0, 0.3);
  }
  if (h > 4.8 && h < 6.2) {
    float cov = remap01(big.a, 0.55, 0.74);
    float prof = smoothstep(4.9, 5.2, h)*(1.0 - smoothstep(5.6, 6.1, h));
    d = max(d, remap01(prof*cov - (1.0 - texture(uNoise, p*1.1 + drift*6.0).g)*0.65, 0.0, 0.5)*0.35);
  }
  for (int i = 0; i < 5; i++) {
    vec3 s = STORMS[i];
    vec2 q = p.xz - s.xz;
    float r = length(q)/s.y;
    float Htop = 11.0 + s.y*7.5;
    if (r > 3.0) continue;
    vec4 m = texture(uNoise, p*0.62 + vec3(0.13*float(i), -uCloudT*0.0028, 0.0));
    vec4 m2 = texture(uNoise, p*1.55 - vec3(0.0, uCloudT*0.006, 0.0));
    float edge = r*(1.0 + 0.35*(1.0 - smoothstep(2.0, 6.0, h))) + (0.55 - m.g)*1.25 + (0.55 - m2.g)*0.45;
    float H = 2.0 + (Htop - 2.0)*(1.0 - pow(clamp(edge, 0.0, 1.0), 2.4));
    float body = smoothstep(0.0, 0.7, H - h)*smoothstep(0.85, 1.3, h)*(1.0 - smoothstep(0.9, 1.15, edge));
    if (body > d) { d = body; gStorm = 1.0; }
    // anvil spreading downwind at the tropopause
    if (h > Htop - 3.0 && h < Htop && s.y > 0.75) {
      float ra = length(q - vec2(0.55, 0.2)*s.y)/(s.y*2.1) + (0.5 - m.r)*0.7;
      float an = (1.0 - smoothstep(0.55, 1.0, ra))*smoothstep(Htop - 3.0, Htop - 2.0, h)*(1.0 - smoothstep(Htop - 1.1, Htop, h));
      d = max(d, an*0.32*smoothstep(0.2, 0.75, m2.r));
    }
  }
  if (detail && d > 0.0) { vec4 m = texture(uNoise, p*2.9 + drift*9.0); d = clamp(d - (1.0 - m.g)*0.5*(1.0 - d*0.75), 0.0, 1.0); }
  return d;
}
`;

const VOL_FRAG = `
precision highp float;
precision highp sampler3D;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform sampler2D uDepth, uWideTex;
uniform mat4 uWideVP, uWideV;
uniform float uWideTexel;
uniform vec3 uCamL, uR, uU, uF;
uniform vec2 uTan, uShift;
uniform float uScale;          // capsule units per render unit
uniform int uKind;
uniform float uSteps, uJit;
uniform vec3 uSunE, uSunDirV, uAmbSky, uAmbGround;
uniform float uMer, uSeedT, uRibW;
uniform float uFlashE;
uniform vec3 uFlashPos;
uniform vec3 uBolt[13];
uniform float uDustK;
uniform float uShadowOnV;
${GLSL_COMMON}
${GLSL_CANOPY}
${GLSL_CLOUDS}

vec3 gobo(vec3 p){
  float b = dot(p, uSunDirV), c = dot(p, p) - 100.0;
  if (c >= 0.0) return vec3(0.85);
  return canopyT((p + uSunDirV*(-b + sqrt(b*b - c)))*0.1, uMer, uSeedT, uRibW, 0.012);
}
float cloudD(vec3 p, bool det){ return uKind == 3 ? cloud3(p, det) : uKind == 4 ? cloud4(p, det) : 0.0; }
float shadowW(vec3 p){
  if (uShadowOnV < 0.5) return 1.0;
  vec3 pr = (p - uCamL)/uScale;
  vec4 c = uWideVP*vec4(pr, 1.0);
  vec3 u = c.xyz/c.w*0.5 + 0.5;
  if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return 1.0;
  float z = -(uWideV*vec4(pr, 1.0)).z - uWideTexel*1.5;
  return step(z, texture(uWideTex, u.xy).r);
}
float hg(float mu, float g){ return (1.0 - g*g)/(12.566*pow(1.0 + g*g - 2.0*g*mu, 1.5)); }

// lightning channel: brightness of the ray's closest pass to the bolt, and where that happens
vec2 boltHit(vec3 ro, vec3 rd){
  float best = 0.0, bt = 1.0e9;
  for (int i = 0; i < 12; i++) {
    vec3 a = uBolt[i], ab = uBolt[i+1] - uBolt[i], w = ro - a;
    float B = dot(rd, ab), C = dot(ab, ab), D = dot(rd, w), E = dot(ab, w);
    float s = clamp((E - B*D)/max(C - B*B, 1e-6), 0.0, 1.0);
    float t = max(B*s - D, 0.0);
    float dd = length(ro + rd*t - a - ab*s);
    float px = max(t*uTan.y*0.0026, 0.009);   // never thinner than a half-resolution pixel
    float I = exp(-dd*dd/(px*px)) + 0.05*exp(-dd/(px*7.0));
    if (I > best) { best = I; bt = t; }
  }
  return vec2(best, bt);
}

void main(){
  vec2 ndc = vUv*2.0 - 1.0 + uShift;
  vec3 rd = normalize(uF + uR*ndc.x*uTan.x + uU*ndc.y*uTan.y);
  vec3 ro = uCamL;
  float dist = texture(uDepth, vUv).a*uScale;
  float b = dot(ro, rd), c = dot(ro, ro) - 100.0;
  float disc = b*b - c;
  vec3 L = vec3(0.0);
  float T = 1.0;
  if (disc <= 0.0) { outColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float sq = sqrt(disc);
  float t0 = max(-b - sq, 0.0), t1 = min(-b + sq, dist);
  if (t1 <= t0) { outColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uJit);
  float mu = dot(rd, uSunDirV);
  float phaseC = mix(hg(mu, 0.55), hg(mu, -0.2), 0.35)*0.7 + 0.03;

  // dust and mist: visible shafts of coloured light through the canopy
  if (uDustK > 0.0) {
    int N = 40;
    float dt = (t1 - t0)/float(N);
    float ph = hg(mu, 0.45) + 0.05;
    for (int i = 0; i < 40; i++) {
      vec3 p = ro + rd*(t0 + dt*(float(i) + jit));
      vec4 n = texture(uNoise, p*0.055 + vec3(0.0, uCloudT/40.0, 0.0));
      float dens = uDustK*smoothstep(0.30, 0.78, n.r)*(0.55 + 0.9*smoothstep(8.0, -6.0, p.y));
      if (dens <= 0.0) continue;
      vec3 sun = gobo(p);
      float sh = shadowW(p);
      // chromatic boost so each pane's colour reads in the air
      vec3 tint = sun*sun*1.25;
      L += T*tint*uSunE*sh*ph*dens*dt;
      L += T*uAmbSky*dens*dt*0.035;
      T *= exp(-dens*dt*0.35);
    }
  }

  vec2 bh = vec2(0.0, 1.0e9);
  float boltT = -1.0;
  if (uKind == 4 && uFlashE > 0.02) { bh = boltHit(ro, rd); if (bh.y > t1) bh.x = 0.0; }

  // clouds and rain
  if (uKind >= 3) {
    float yLo = uKind == 3 ? FLOOR_L + 8.0 : FLOOR_L + 0.085;
    float yHi = uKind == 3 ? FLOOR_L + 14.8 : FLOOR_L + 2.6;
    float a = t0, e = t1;
    if (abs(rd.y) > 1e-5) {
      float ta = (yLo - ro.y)/rd.y, tb = (yHi - ro.y)/rd.y;
      a = max(a, min(ta, tb)); e = min(e, max(ta, tb));
    } else if (ro.y < yLo || ro.y > yHi) e = a;
    if (e > a) {
      float sigma = uKind == 3 ? 6.5 : 26.0;
      int N = int(uSteps);
      float dt = max((e - a)/uSteps, uKind == 3 ? 0.055 : 0.028);
      float t = a + dt*jit;
      for (int i = 0; i < 200; i++) {
        if (i >= N || t > e || T < 0.012) break;
        if (boltT < 0.0 && t >= bh.y) boltT = T;
        vec3 p = ro + rd*t;
        float d = cloudD(p, true);
        float storm = uKind == 4 ? gStorm : 0.0;   // before the light march reuses cloudD
        if (d > 0.001) {
          // light march toward the sun
          float tau = 0.0;
          float ls = uKind == 3 ? 0.32 : 0.065;
          vec3 q = p;
          for (int j = 0; j < 5; j++) { q += uSunDirV*ls; tau += cloudD(q, false)*ls; ls *= 1.7; }
          // water-laden storm bases go slate blue; their crowns stay brilliant
          float load = storm*(1.0 - smoothstep(6.0, 19.0, (p.y - FLOOR_L)*8.0));
          // multiple scattering mixes the pane colours: only a hint of each survives
          vec3 sun = mix(vec3(0.82), gobo(p), 0.3)*uSunE;
          float beer = exp(-tau*sigma*0.55) + 0.2*exp(-tau*sigma*0.12);
          beer *= 0.6 + 0.4*smoothstep(0.0, 0.55, d); // darker creases between the billows
          float hh = uKind == 3 ? clamp((p.y - FLOOR_L - 8.0)/4.5, 0.0, 1.0) : clamp((p.y - FLOOR_L)*8.0/12.0, 0.0, 1.0);
          // sky light from above, grey-blue bounce below, plus a floor of multiple scattering
          vec3 amb = mix(vec3(0.34, 0.42, 0.62), vec3(0.70, 0.84, 1.15), hh)*dot(uSunE, vec3(0.055));
          vec3 S = sun*(beer*(phaseC*1.5 + 0.035)) + amb*(uKind == 3 ? 0.35 + 0.75*hh : 0.55);
          if (uKind == 3) {
            // what lies overhead shades the sky light, and thin sunlit fringes scatter less
            // back than the dense heads: this is what gives a cumulus its relief
            float over = cloudD(p + vec3(0.0, 0.35, 0.0), false) + cloudD(p + vec3(0.0, 1.0, 0.0), false);
            float lit = exp(-tau*sigma*0.85) + 0.14*exp(-tau*sigma*0.16);
            lit *= 0.45 + 0.55*(1.0 - exp(-d*5.0));
            S = sun*(lit*(phaseC*2.1 + 0.07)) + amb*(0.62 + 0.8*hh)*(0.5 + 0.5*exp(-over*1.7));
          }
          S *= mix(vec3(1.0), vec3(0.13, 0.17, 0.33), load);
          if (uFlashE > 0.001) {
            vec3 fd = p - uFlashPos;
            S += vec3(0.62, 0.55, 1.0)*uFlashE*(uKind == 3 ? 2.6 : 9.0)/(1.0 + dot(fd, fd)*(uKind == 3 ? 0.3 : 2.0));
          }
          float ext = d*sigma;
          float st = exp(-ext*dt);
          L += T*S*(1.0 - st);
          T *= st;
        }
        t += dt;
      }
    }
    // rain shafts falling from the cloud base onto the cradle
    if (uKind == 3 && T > 0.05) {
      float ta = a, e2 = t1;
      float top = FLOOR_L + 8.4;
      if (abs(rd.y) > 1e-5) { float x = (top - ro.y)/rd.y, y = (FLOOR_L - ro.y)/rd.y; ta = max(t0, min(x, y)); e2 = min(t1, max(x, y)); }
      if (e2 > ta) {
        float dt = (e2 - ta)/44.0;
        for (int i = 0; i < 44; i++) {
          vec3 p = ro + rd*(ta + dt*(float(i) + jit));
          // two distinct shafts either side of the cradle, falling from the cloud base
          vec2 q = p.xz - vec2(-3.3, -1.6), q2 = p.xz - vec2(3.1, -3.2);
          float col = exp(-dot(q, q)/0.8) + 0.9*exp(-dot(q2, q2)/0.6);
          if (col < 0.02) continue;
          float fallT = uCloudT*0.0225;
          float st = texture(uNoise, vec3(p.x*0.8 + p.y*0.03, p.y*0.02 + fallT, p.z*0.8)).a;
          float st2 = texture(uNoise, vec3(p.x*2.3, p.y*0.07 + fallT*2.4, p.z*2.3)).b;
          float dens = col*smoothstep(0.50, 0.70, st)*(0.35 + st2*st2*1.6)*0.55;
          L += T*(gobo(p)*uSunE*(hg(mu, 0.5)*0.55 + 0.012) + vec3(0.05, 0.08, 0.14))*dens*dt;
          T *= exp(-dens*dt*0.6);
        }
      }
    }
  }
  // the channel is partly buried in the cloud, partly in clear air
  if (bh.x > 0.0) L += vec3(0.72, 0.66, 1.0)*bh.x*uFlashE*70.0*max(boltT < 0.0 ? T : boltT, 0.12);
  outColor = vec4(L, T);
}
`;

function makeVolumePass() {
  const uniforms = {
    uDepth: { value: null }, uWideTex: G_UNI.uWideTex, uWideVP: G_UNI.uWideVP, uWideV: G_UNI.uWideV, uWideTexel: G_UNI.uWideTexel,
    uCamL: { value: V3() }, uR: { value: V3() }, uU: { value: V3() }, uF: { value: V3() }, uTan: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() },
    uScale: { value: 1 }, uKind: { value: 1 }, uSteps: { value: 96 }, uJit: { value: 0 },
    uSunE: { value: V3(9, 8, 7) }, uSunDirV: { value: SUN.clone() }, uAmbSky: { value: V3(0.5, 0.7, 1.1) }, uAmbGround: { value: V3(0.3, 0.2, 0.2) },
    uMer: { value: 12 }, uSeedT: { value: 1 }, uRibW: { value: 0.01 },
    uClear: { value: new THREE.Vector4() }, uFlashE: { value: 0 }, uFlashPos: { value: V3() }, uBolt: { value: Array.from({ length: 13 }, () => V3()) }, uDustK: { value: 0.003 }, uShadowOnV: { value: 1 },
    uCloudT: { value: 0 }, uNoise: G_UNI.uNoise,
  };
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms,
    vertexShader: `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: VOL_FRAG, depthTest: false, depthWrite: false,
  });
  return { mat, uniforms };
}

const COMPOSITE_FRAG = `
precision highp float;
precision highp sampler3D;
layout(location=0) out vec4 outColor;
in vec2 vUv;
uniform sampler2D uColor, uDepth, uVol0, uVol1, uVol2;
uniform vec2 uVolTexel;
uniform vec3 uHas, uAir;
uniform vec3 uR, uU, uF;
uniform vec2 uTan, uShift;
// up to three nested heads, largest first: camera position (head units), head units per render unit, metres per head unit
uniform vec3 uCamL0, uCamL1, uCamL2;
uniform vec3 uS, uMPU;
uniform vec3 uSunE, uSunDirV;
// planet atmosphere in front of the giant
uniform float uPlanet, uKm;
uniform vec3 uCamP;
uniform vec3 uSunColor;
uniform samplerCube uExtra;
uniform sampler3D uNoise;
${GLSL_ATMO}
${GLSL_ATMO_MARCH}

vec3 airHaze(vec3 col, vec3 ro, vec3 rd, float ta, float tb, float mpu){
  float len = (tb - ta)*mpu;
  if (len <= 0.0) return col;
  float h0 = max((ro.y + rd.y*ta - (${FLOOR_Y.toFixed(3)}))*mpu, 0.0), h1 = max((ro.y + rd.y*tb - (${FLOOR_Y.toFixed(3)}))*mpu, 0.0);
  const float H = 8500.0;
  float e0 = exp(-h0/H), e1 = exp(-h1/H);
  float od = abs(h1 - h0) > 5.0 ? len*H*(e0 - e1)/(h1 - h0) : len*e0;
  od = max(od, 0.0);
  vec3 br = vec3(5.802e-6, 13.558e-6, 33.1e-6);
  float bm = 2.0e-6;
  vec3 ext = br + bm*1.1;
  vec3 tr = exp(-ext*od);
  float mu = dot(rd, uSunDirV);
  float pr = 3.0/(16.0*3.14159)*(1.0 + mu*mu);
  float pm = (1.0 - 0.58)/(12.566*pow(1.58 - 1.52*mu, 1.5));
  // the air inside a head is lit only by what the tinted canopy lets through (about half)
  float lit = mpu > 5000.0 ? 1.25 : 0.55;
  vec3 src = (br*pr + bm*pm)/ext*uSunE*lit + br/ext*uSunE*0.022*lit;
  return col*tr + src*(1.0 - tr);
}
vec4 volSample(sampler2D vol, float d){
  vec2 st = vUv/uVolTexel - 0.5, f = fract(st), b = (floor(st) + 0.5)*uVolTexel;
  vec4 sum = vec4(0.0); float w = 0.0;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 uv = b + vec2(i, j)*uVolTexel;
    float dn = texture(uDepth, uv).a;
    float wb = (i == 0 ? 1.0 - f.x : f.x)*(j == 0 ? 1.0 - f.y : f.y);
    float wd = 1.0/(1.0e-3 + abs(dn - d)/max(min(dn, d), 0.01));
    sum += texture(vol, uv)*wb*wd; w += wb*wd;
  }
  return w > 0.0 ? sum/w : texture(vol, vUv);
}
// segment of the ray inside a head (render units), starting where a smaller head around the camera ends
vec3 hazeLayer(vec3 col, vec3 rd, float d, vec3 camL, float s, float mpu, float skip){
  float b = dot(camL, rd), c = dot(camL, camL) - 100.0, disc = b*b - c;
  if (disc <= 0.0) return col;
  float t0 = max(max(-b - sqrt(disc), 0.0), skip*s), t1 = min(-b + sqrt(disc), d*s);
  if (t1 <= t0) return col;
  return airHaze(col, camL, rd, t0, t1, mpu);
}
float exitOf(vec3 camL, float s, vec3 rd){
  if (dot(camL, camL) >= 100.0) return 0.0;
  float b = dot(camL, rd), c = dot(camL, camL) - 100.0;
  return (-b + sqrt(max(b*b - c, 0.0)))/s;
}
void main(){
  vec3 col = texelFetch(uColor, ivec2(gl_FragCoord.xy), 0).rgb;
  float d = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).a;
  vec2 ndc = vUv*2.0 - 1.0 + uShift;
  vec3 rd = normalize(uF + uR*ndc.x*uTan.x + uU*ndc.y*uTan.y);
  if (uAir.x > 0.5) col = hazeLayer(col, rd, d, uCamL0, uS.x, uMPU.x, uAir.y > 0.5 ? exitOf(uCamL1, uS.y, rd) : 0.0);
  if (uHas.x > 0.5) { vec4 v = volSample(uVol0, d); col = col*v.a + v.rgb; }
  if (uAir.y > 0.5) col = hazeLayer(col, rd, d, uCamL1, uS.y, uMPU.y, uAir.z > 0.5 ? exitOf(uCamL2, uS.z, rd) : 0.0);
  if (uHas.y > 0.5) { vec4 v = volSample(uVol1, d); col = col*v.a + v.rgb; }
  if (uAir.z > 0.5) col = hazeLayer(col, rd, d, uCamL2, uS.z, uMPU.z, 0.0);
  if (uHas.z > 0.5) { vec4 v = volSample(uVol2, d); col = col*v.a + v.rgb; }
  if (uPlanet > 0.5 && d < 60000.0) {
    float tm = d*uKm; // distance in planet radii
    vec2 ch = raySphere(uCamP, rd, 1.0 + 8000.0/PR);
    float tc = ch.x > 0.0 ? ch.x : ch.y;
    if (tc > 0.0 && tc < tm) {
      vec3 n = normalize(uCamP + rd*tc);
      float c = texture(uExtra, n).r;
      vec4 nz = texture(uNoise, n*95.0);
      c = clamp(c*(0.72 + 0.62*nz.r), 0.0, 1.0);
      float NoL = dot(n, uPSun);
      vec3 sd = normalize(uPSun - n*NoL);
      float c1 = texture(uExtra, normalize(n + sd*0.004)).r;
      vec3 lit = uSunColor*sunTrans(n*(1.0 + 8000.0/PR))*clamp(NoL*0.8 + 0.2, 0.0, 1.0)*(0.3 + 0.7*exp(-max(0.0, c1 - c*0.5)*2.0))*0.30;
      col = mix(col, lit, smoothstep(0.02, 0.8, c));
    }
    vec3 trans;
    vec3 L = atmosphere(uCamP, rd, tm, 20, trans);
    col = col*trans + L*uSunColor;
  }
  outColor = vec4(col, d);
}
`;

function makeCompositePass() {
  const uniforms = {
    uColor: { value: null }, uDepth: { value: null }, uVol0: { value: null }, uVol1: { value: null }, uVol2: { value: null }, uVolTexel: { value: new THREE.Vector2() },
    uHas: { value: V3() }, uAir: { value: V3() },
    uR: { value: V3() }, uU: { value: V3() }, uF: { value: V3() }, uTan: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() },
    uCamL0: { value: V3() }, uCamL1: { value: V3() }, uCamL2: { value: V3() }, uS: { value: V3(1, 1, 1) }, uMPU: { value: V3(1, 1, 1) },
    uSunE: { value: V3(9, 8, 7) }, uSunDirV: { value: SUN.clone() },
    uPlanet: { value: 0 }, uKm: { value: 1 }, uCamP: { value: V3() }, uSunColor: { value: V3(10.8, 10.2, 9.4) },
    uExtra: { value: null }, uNoise: G_UNI.uNoise, uTrans: { value: null }, uPSun: { value: SUN.clone() },
  };
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms,
    vertexShader: `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: COMPOSITE_FRAG, depthTest: false, depthWrite: false,
  });
  return { mat, uniforms };
}
