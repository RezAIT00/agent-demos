// ---------- the alien: the one thing outside the law ----------
// Alien coordinates: x right, y up, z towards the lens; the universe is the unit sphere at the origin.
// Hands and eye are signed distance fields marched per pixel, so every crease and pore is real geometry or normal.

const LOOP_GLSL = /* glsl */`
uniform int uN0, uN2, uN4, uN6;   // always 0, 2, 4, 6: dynamic bounds stop the compiler unrolling
float fbmD(vec3 p, int oct){ float s=0.0, a=0.5; for(int i=uN0;i<oct;i++){ s+=a*noise3(p); p = p*2.03 + vec3(17.1,3.7,9.2); a*=0.5; } return s; }
vec2 vorD(vec3 p){
  vec3 i = floor(p), f = fract(p); float d1=9.0, d2=9.0;
  for(int c=uN0;c<27;c++){
    vec3 g = vec3(float(c%3) - 1.0, float((c/3)%3) - 1.0, float(c/9) - 1.0);
    vec3 r = g + h33(i+g) - f; float d = dot(r,r);
    if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d;
  }
  return sqrt(vec2(d1, d2));
}
`;

const ALIEN_GLSL = /* glsl */`
uniform vec4 uJ[60];       // hand(2) x finger(6) x joint(5): position, radius
uniform vec4 uBound[12];   // bounding sphere of each finger
uniform vec3 uDorsal[12];
uniform vec4 uArm[6];      // per hand: wrist, mid forearm, far forearm
uniform vec4 uEye;         // centre, radius
uniform vec3 uGaze;
uniform float uLid;

float smin(float a, float b, float k){ float h = max(k - abs(a-b), 0.0)/k; return min(a,b) - h*h*k*0.25; }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
float sdCone(vec3 p, vec3 a, vec3 b, float r1, float r2){
  vec3 ba = b - a; float l2 = dot(ba,ba); float rr = r1 - r2; float a2 = l2 - rr*rr; float il2 = 1.0/l2;
  vec3 pa = p - a; float y = dot(pa,ba); float z = y - l2; vec3 xv = pa*l2 - ba*y; float x2 = dot(xv,xv);
  float y2 = y*y*l2, z2 = z*z*l2; float k = sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2 > k) return sqrt(x2 + z2)*il2 - r2;
  if(sign(y)*a2*y2 < k) return sqrt(x2 + y2)*il2 - r1;
  return (sqrt(x2*a2*il2) + y*rr)*il2 - r1;
}
float sdEll(vec3 p, vec3 r){ float k0 = length(p/r); float k1 = length(p/(r*r)); return k0*(k0-1.0)/max(k1,1e-5); }

float fingerSDF(vec3 p, int base, vec3 dorsal){
  float f = 1e9;
  for(int k=uN0;k<uN4;k++){ vec4 a = uJ[base+k], b = uJ[base+k+1]; f = smin(f, sdCone(p, a.xyz, b.xyz, a.w, b.w), 0.03); }
  for(int k=uN0+1;k<uN4;k++){
    vec4 J = uJ[base+k];
    float dj = length(p - J.xyz);
    f = smin(f, length(p - J.xyz - dorsal*J.w*0.22) - J.w*1.03, 0.055);
    if(dj < J.w*2.4){
      vec3 ax = normalize(uJ[base+k+1].xyz - uJ[base+k-1].xyz);
      float h = dot(p - J.xyz, ax);
      float near = smoothstep(J.w*2.3, J.w*1.1, dj);
      float sd = dot(p - J.xyz, dorsal)/max(dj, 1e-4);
      float palm = smoothstep(0.35, -0.45, sd), back = smoothstep(0.15, 0.85, sd);
      float hw = h + noise3(p*26.0)*0.012;
      float g = (exp(-hw*hw/0.00022)*0.022 + exp(-pow((hw-0.048)/0.009,2.0))*0.009 + exp(-pow((hw+0.042)/0.008,2.0))*0.008)*palm
              + (exp(-pow((hw-0.012)/0.007,2.0)) + exp(-pow((hw+0.022)/0.006,2.0)) + 0.7*exp(-pow((hw-0.046)/0.006,2.0)))*0.0055*back;
      f += near*g;
    }
  }
  return f;
}
float nailSDF(vec3 p, int h, int i){
  int base = (h*6 + i)*5;
  vec4 tip = uJ[base+4];
  vec3 ax = normalize(tip.xyz - uJ[base+3].xyz);
  vec3 dn = normalize(uDorsal[h*6+i] - ax*dot(uDorsal[h*6+i], ax));
  vec3 sd = cross(ax, dn);
  vec3 c = tip.xyz - ax*tip.w*0.30 + dn*tip.w*0.66;
  vec3 q = p - c;
  vec3 l = vec3(dot(q,sd), dot(q,dn), dot(q,ax));
  l.y += l.z*l.z*0.9/max(tip.w*8.0, 0.05);          // the nail curves down towards its point
  l.x *= 1.0 + max(l.z, 0.0)/(tip.w*2.4);           // and narrows
  return sdEll(l, vec3(tip.w*0.98, tip.w*0.52, tip.w*3.1))*0.75;
}
// returns distance, material in m: 0 skin, 2 nail
float handSDF(vec3 p, int h, out float m){
  m = float(h);
  vec4 W = uArm[h*3], E = uArm[h*3+1], F = uArm[h*3+2];
  float d = smin(sdCone(p, W.xyz, E.xyz, W.w, E.w), sdCone(p, E.xyz, F.xyz, E.w, F.w), 0.25);
  for(int i=uN0;i<uN6;i++){
    vec4 b = uJ[(h*6+i)*5];
    d = smin(d, sdCone(p, W.xyz, b.xyz, W.w*0.55, b.w*1.04), 0.13);
  }
  float nail = 1e9;
  for(int i=uN0;i<uN6;i++){
    vec4 B = uBound[h*6+i];
    float bd = length(p - B.xyz) - B.w;
    if(bd > d + 0.12) continue;
    d = smin(d, fingerSDF(p, (h*6+i)*5, uDorsal[h*6+i]), 0.075);
    nail = min(nail, nailSDF(p, h, i));
  }
  if(h == 0){ float hollow = 1.012 - length(p); d = smax(d, hollow, 0.03); }
  if(nail < d){ m = 2.0; return nail; }
  return d;
}
float sat01(float x){ return clamp(x, 0.0, 1.0); }
float eyeSDF(vec3 p, out float m){
  float R = uEye.w;
  vec3 q = p - uEye.xyz;
  vec3 g = uGaze, ex = normalize(cross(vec3(0,1,0), g)), ey = cross(g, ex);
  vec3 l = vec3(dot(q,ex), dot(q,ey), dot(q,g));
  float ball = length(q) - R;
  float cornea = length(q - g*R*0.52) - R*0.60;
  float eye = smin(ball, cornea, 0.02*R);
  // lids: a thick shell cut by an almond-shaped opening, with folds ringing it
  float w = 1.02*R;
  float t = clamp(l.x/w, -1.0, 1.0);
  float yu = uLid*0.66*R*(1.0 - t*t) + 0.10*R*t;
  float yl = -0.50*R*(1.0 - t*t) + 0.10*R*t;
  float open = max(max(l.y - yu, yl - l.y), abs(l.x) - w);
  float shell = abs(length(q) - 1.20*R) - 0.085*R;
  float lid = smax(shell, -open, 0.05*R);
  float o = max(open, 0.0);
  lid -= R*0.020*sin(o/R*34.0 + t*2.0)*smoothstep(0.45*R, 0.03*R, o);
  lid -= R*0.045*exp(-pow((o - 0.30*R)/(0.07*R), 2.0));
  lid = max(lid, -l.z + 0.05*R);
  // the face around it, mostly lost in the luminous dark
  vec3 fq = l - vec3(-1.0*R, 0.75*R, -1.75*R);
  float face = sdEll(fq, vec3(4.1*R, 4.3*R, 2.55*R));
  face = smax(face, -(length(q) - 1.14*R), 0.28*R);
  float nose = sdCone(l, vec3(1.75*R, 0.65*R, -0.15*R), vec3(2.35*R, -1.9*R, 0.10*R), 0.30*R, 0.52*R);
  face = smin(face, nose, 0.55*R);
  // folds of great age ringing the socket and running across the brow
  if(face < 0.4*R){
    float rr = length(l.xy*vec2(0.85, 1.0));
    float bend = noise3(l*1.4/R)*0.55;
    face += R*0.040*pow(sat01(sin((rr/R + bend)*10.5)), 6.0)*smoothstep(1.25*R, 1.6*R, rr)*smoothstep(3.4*R, 2.2*R, rr);
    face += R*0.035*pow(sat01(sin((l.y/R - 0.22*(l.x/R)*(l.x/R) + bend*0.8)*13.0)), 8.0)*smoothstep(1.55*R, 1.9*R, l.y);
  }
  float brow = min(sdCone(l, vec3(-1.55*R, 0.78*R, 0.40*R), vec3(-0.10*R, 1.38*R, 0.86*R), 0.20*R, 0.34*R),
                   sdCone(l, vec3(-0.10*R, 1.38*R, 0.86*R), vec3(1.62*R, 0.86*R, 0.22*R), 0.34*R, 0.16*R));
  float ridge = sdCone(l, vec3(-1.45*R, -0.75*R, 0.45*R), vec3(0.55*R, -1.45*R, 0.55*R), 0.20*R, 0.28*R);
  float skin = smin(smin(lid, face, 0.16*R), min(brow, ridge), 0.30*R);

  m = 4.0;
  if(eye < skin){ m = 3.0; return eye; }
  return skin;
}
float mapAll(vec3 p, out float m){
  float m1, m2;
  float d = 1e9; m = 0.0;
  for(int h=uN0;h<uN2;h++){
    float bb = h == 0 ? length(p - vec3(-0.6,-1.1,0.2)) - 3.3 : length(p - vec3(2.0,2.5,-0.35)) - 2.5;
    if(bb < 0.3){ float e = handSDF(p, h, m1); if(e < d){ d = e; m = m1; } } else d = min(d, bb);
  }
  float b2 = length(p - uEye.xyz - vec3(-0.6, 0.5, -0.9)) - uEye.w*5.2;
  if(b2 < 0.3){ float e = eyeSDF(p, m2); if(e < d){ d = e; m = m2; } } else d = min(d, b2);
  return d;
}
`;

const REALM_GLSL = /* glsl */`
// what a polished surface mirrors: the realm without its fine structure
vec3 realmLite(vec3 d){
  vec3 col = mix(vec3(0.020,0.006,0.065), vec3(0.085,0.028,0.20), smoothstep(-0.75, 0.15, d.y));
  col = mix(col, vec3(0.045,0.030,0.15), smoothstep(0.35, 0.95, d.y));
  float ga = max(dot(d, normalize(vec3(0.55, 0.28, -0.80))), 0.0);
  float c = noise3(d*4.0);
  col += vec3(1.0,0.50,0.12)*(pow(ga, 14.0)*0.85 + pow(ga, 4.0)*0.16)*(0.7 + 0.8*max(c, 0.0));
  col += vec3(0.55,0.08,0.42)*smoothstep(0.0, 0.6, c)*0.22;
  col += vec3(0.02,0.30,0.40)*smoothstep(0.0, 0.6, -c)*0.22;
  return col;
}
// a luminous realm of violet and gold, with other universes far off and out of focus
vec3 realm(vec3 d){
  float y = d.y;
  vec3 col = mix(vec3(0.006,0.002,0.026), vec3(0.036,0.010,0.100), smoothstep(-0.75, 0.15, y));
  col = mix(col, vec3(0.012,0.010,0.062), smoothstep(0.35, 0.95, y));
  vec3 q = d*vec3(2.2, 3.4, 2.2);
  float w = fbmD(q*0.8 + 3.0, 4);
  float c1 = fbmD(q + vec3(w*2.2), 6), c2 = fbmD(q*1.9 + vec3(11.0) + vec3(w*1.4), 5);
  vec3 gd = normalize(vec3(0.55, 0.28, -0.80));
  float ga = max(dot(d, gd), 0.0);
  col += vec3(1.0,0.50,0.10)*(pow(ga, 16.0)*1.25 + pow(ga, 5.0)*0.14)*(0.30 + 2.4*max(c1, 0.0));
  col += vec3(0.50,0.05,0.34)*pow(smoothstep(-0.02, 0.48, c1), 2.0)*0.40;
  col += vec3(0.01,0.26,0.36)*pow(smoothstep(0.04, 0.50, c2), 2.0)*0.46*smoothstep(0.6, -0.4, d.x);
  col += vec3(1.0,0.60,0.18)*pow(max(0.0, 1.0 - abs(c1 - 0.14)*8.0), 4.0)*0.22*smoothstep(-0.3, 0.8, ga);
  col *= 1.0 - 0.55*smoothstep(0.05, 0.45, -c1 + 0.4*c2);
  // other universes
  for(int i=uN0;i<11;i++){
    float fi = float(i);
    vec3 h = h33(vec3(fi*7.0 + 3.0, 5.0, 9.0));
    vec3 c = normalize(vec3((h.x-0.5)*0.95, (h.y-0.42)*1.15, -1.0));
    float rad = 0.005 + 0.019*h.z*h.z;
    float a = acos(clamp(dot(d, c), -1.0, 1.0));
    if(a > rad*2.2) continue;
    float disc = smoothstep(rad*1.75, rad*0.35, a);
    float rim = exp(-pow((a - rad)/(rad*0.28), 2.0));
    float web = 0.8 + 0.45*noise3(d*(0.8/rad) + fi*5.0) + 0.2*noise3(d*(1.7/rad));
    vec3 tint = i%3==0 ? vec3(0.25,0.55,1.0) : i%3==1 ? vec3(1.0,0.45,0.60) : vec3(1.0,0.72,0.30);
    col = mix(col, tint*0.30*web, disc*0.26);
    col += tint*rim*0.07 + tint*exp(-a*a/(rad*rad*1.8))*0.10;
  }
  return col;
}
`;

// pass 1: march the field, then probe it for normal, occlusion and thickness
const ALIEN_GEO_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv;
layout(location = 0) out highp vec4 oHit;
layout(location = 1) out highp vec4 oNrm;
uniform mat4 uInvProj; uniform mat3 uCamRot, uToAlien; uniform vec3 uCamPos;
uniform float uFade;
${GLSL_COMMON}
${GLSL_NOISE}
${LOOP_GLSL}
${ALIEN_GLSL}
void main(){
  vec4 v = uInvProj*vec4(vUv*2.0-1.0, 0.0, 1.0);
  vec3 vdir = normalize(v.xyz/v.w);
  vec3 rd = uToAlien*normalize(uCamRot*vdir);
  vec3 ro = uCamPos;
  float t = 0.0, m = 0.0, mat = 0.0;
  // only march inside a ball that holds the hands and the face
  float b = dot(ro - vec3(0.0,1.0,-0.6), rd), c = dot(ro - vec3(0.0,1.0,-0.6), ro - vec3(0.0,1.0,-0.6)) - 56.0;
  float h = b*b - c;
  bool hit = false;
  float tMax = 0.0;
  int mode = 5, k = 0;
  if(h > 0.0 && uFade > 0.0){ t = max(0.0, -b - sqrt(h)); tMax = -b + sqrt(h); mode = 0; }
  vec3 p = vec3(0.0), grad = vec3(0.0), n = vec3(0.0, 0.0, 1.0), Lu = vec3(0.0);
  float occ = 0.0, occS = 1.0, thick = 0.0, e = 0.001;
  for(int it=uN0; it<190; it++){
    if(mode > 3) break;
    vec3 q;
    vec3 tet = vec3(0.0);
    float oh = 0.0;
    if(mode == 0) q = ro + rd*t;
    else if(mode == 1){ tet = k == 0 ? vec3(1,-1,-1) : k == 1 ? vec3(-1,-1,1) : k == 2 ? vec3(-1,1,-1) : vec3(1,1,1); q = p + tet*e; }
    else if(mode == 2){ oh = 0.025*float((k+1)*(k+1))*0.55 + 0.012; q = p + n*oh; }
    else q = p - n*0.02*float(k+1) + Lu*0.035*float(k+1);
    float d = mapAll(q, m);
    if(mode == 0){
      if(d < 0.00030*t){ hit = true; mat = m; p = q; mode = 1; k = 0; e = max(0.0008, 0.00018*t); continue; }
      t += d*0.80;
      if(t > tMax || it > 150) mode = 4;
    } else if(mode == 1){
      grad += tet*d; k++;
      if(k == 4){ n = normalize(grad); mode = 2; k = 0; }
    } else if(mode == 2){
      occ += max(oh - d, 0.0)*occS; occS *= 0.72; k++;
      if(k == 5){ mode = 3; k = 0; Lu = normalize(-p); }
    } else {
      thick += max(-d, 0.0); k++;
      if(k == 4) mode = 4;
    }
  }
  oHit = vec4(hit ? t : -1.0, mat, sat(1.0 - 3.2*occ), thick);
  oNrm = vec4(n, 1.0);
}`;

// pass 2: shade what pass 1 found, and the realm behind it
const ALIEN_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv;
uniform mat4 uInvProj, uProjM; uniform mat3 uCamRot, uToAlien; uniform vec3 uCamPos;
uniform float uFade, uTime, uRipple;
uniform sampler2D uHit, uNrm;
uniform vec4 uEye; uniform vec3 uGaze;
${GLSL_COMMON}
${GLSL_NOISE}
${GLSL_OUT}
${LOOP_GLSL}
${REALM_GLSL}
// the universe as seen in a reflection: a web of colour on a sphere
vec3 uniColour(vec3 n){
  float a = fbmD(n*3.2, 4), b = abs(fbmD(n*6.5 + 5.0, 4)), c = abs(fbmD(n*13.0 + 9.0, 3));
  float web = pow(1.0 - sat(b*3.2), 4.0) + 0.6*pow(1.0 - sat(c*3.5), 5.0);
  vec3 base = mix(vec3(0.20,0.14,0.85), vec3(0.70,0.12,0.75), smoothstep(-0.2, 0.3, a));
  return base*0.55 + mix(vec3(1.0,0.45,0.35), vec3(1.0,0.82,0.45), sat(a*2.0+0.5))*web*1.5;
}
float skinDetail(vec3 p){
  vec2 v = vorD(p*38.0 + noise3(p*11.0)*0.9);
  float pores = smoothstep(0.0, 0.24, v.x);
  float cells = smoothstep(0.0, 0.16, v.y - v.x);           // the fine diamond lattice of old skin
  vec3 w = p*13.0 + vec3(noise3(p*5.0), noise3(p*5.0+7.0), noise3(p*5.0+13.0))*1.4;
  float crease = pow(max(0.0, 1.0 - abs(noise3(w))*2.4), 3.0);
  return pores*0.0016 + cells*0.0042 - crease*0.0095 + noise3(p*70.0)*0.0009;
}
// structural colour: teal face-on, violet, then gold at grazing angles
vec3 irid(float t){
  vec3 teal = vec3(0.015,0.50,0.46), violet = vec3(0.36,0.07,0.86), gold = vec3(1.0,0.60,0.10), rose = vec3(0.85,0.10,0.42);
  vec3 c = mix(teal, vec3(0.05,0.18,0.75), smoothstep(0.08, 0.30, t));
  c = mix(c, violet, smoothstep(0.28, 0.48, t));
  c = mix(c, rose, smoothstep(0.50, 0.66, t));
  c = mix(c, gold, smoothstep(0.66, 0.88, t));
  return c;
}
vec3 shadeSkin(vec3 p, vec3 n, vec3 V, float ao, float thick, float isFace){
  float NoV = max(dot(n,V), 1e-3);
  float zone = fbmD(p*1.35, 4)*1.7;
  float t = sat((1.0 - NoV)*0.95 + zone*0.55 + 0.04*noise3(p*17.0) - 0.04);
  vec3 ic = irid(t);
  vec3 alb = mix(vec3(0.020,0.030,0.060), vec3(0.075,0.035,0.095), sat(zone+0.5));
  alb += ic*0.09;
  vec3 col = vec3(0.0);
  // the universe lights it
  float r2 = max(dot(p,p), 1.0); vec3 Lu = -p/sqrt(r2);
  float wrap = sat((dot(n,Lu) + 0.30)/1.30);
  vec3 uniL = vec3(0.80,0.50,1.0)*5.4/(0.35 + r2);
  vec3 H = normalize(Lu + V);
  float spec = pow(sat(dot(n,H)), 38.0) + 0.35*pow(sat(dot(n,H)), 7.0);
  col += (alb*1.6*wrap + ic*spec*1.15*sat(dot(n,Lu)+0.2))*uniL*(0.45 + 0.55*ao);
  // warm light of the realm from behind and above, cool violet from the side
  vec3 Lg = normalize(vec3(0.62, 0.62, -0.48));
  vec3 Hg = normalize(Lg + V);
  col += (alb*sat(dot(n,Lg))*0.9 + ic*pow(sat(dot(n,Hg)), 22.0)*0.9)*vec3(1.0,0.66,0.30)*1.9;
  vec3 Lf = normalize(vec3(-0.75, 0.15, 0.65));
  vec3 Hf = normalize(Lf + V);
  col += (alb*sat(dot(n,Lf)*0.7+0.3) + ic*pow(sat(dot(n,Hf)), 14.0)*0.55)*vec3(0.30,0.45,1.0)*0.85*ao;
  // environment sheen and rim
  vec3 R = reflect(-V, n);
  float F = pow(1.0 - NoV, 3.0);
  col += realmLite(R)*ic*(0.35 + 2.4*F)*ao;
  col += ic*F*0.20*(0.4 + sat(dot(n, Lg)*0.5+0.5));
  // light passing through the flesh
  col += vec3(1.0,0.16,0.20)*exp(-thick*22.0)*(0.16*sat(1.0 - dot(n,Lu)))*uniL*0.5;
  // bioluminescent filigree along the veins
  vec3 wp = p*7.5 + vec3(noise3(p*6.1), noise3(p*6.1+7.0), noise3(p*6.1+13.0))*0.75;
  float n1 = noise3(wp) + 0.35*noise3(wp*2.3);
  float v1 = pow(sat(1.0 - abs(n1)*4.4), 5.0);
  float v2 = pow(sat(1.0 - abs(noise3(wp*3.3+4.0))*3.6), 7.0)*sat(1.0 - abs(n1)*1.6);
  float live = 0.65 + 0.35*sin(6.2831*(uTime*0.25) - length(p)*5.0);
  float glow = (v1*0.9 + v2*0.8) * smoothstep(-0.05, 0.35, noise3(p*1.3+21.0));
  col += mix(vec3(0.05,0.95,0.80), vec3(1.0,0.72,0.20), smoothstep(-0.2,0.3,noise3(p*2.2+40.0)))*glow*live*0.85*(1.0 - isFace*0.45);
  return col;
}
vec3 shadeNail(vec3 p, vec3 n, vec3 V, float ao){
  float NoV = max(dot(n,V), 1e-3);
  vec3 R = reflect(-V, n);
  // polished obsidian with an oil-film bloom
  float d = 380.0 + 260.0*fbmD(p*9.0, 3);
  float ct = sqrt(1.0 - (1.0 - NoV*NoV)/(1.5*1.5));
  vec3 film = 0.5 + 0.5*cos(4.0*PI*1.5*d*ct/vec3(650.0, 545.0, 450.0));
  vec3 col = vec3(0.004,0.003,0.007);
  float F = 0.05 + 0.95*pow(1.0 - NoV, 5.0);
  col += realmLite(R)*(F*1.8 + film*0.40);
  float b = dot(p, R), c = dot(p,p) - 1.0; float h = b*b - c;
  if(h > 0.0 && -b - sqrt(h) > 0.0) col += uniColour(normalize(p + R*(-b - sqrt(h))))*(F*1.6 + film*0.35);
  vec3 Lg = normalize(vec3(0.62, 0.62, -0.48));
  col += (vec3(1.0,0.7,0.35)*pow(sat(dot(R,Lg)), 60.0)*4.0 + vec3(0.6,0.5,1.0)*pow(sat(dot(R, normalize(vec3(-0.5,0.6,0.6)))), 140.0)*3.0)*(0.4 + film);
  return col*(0.5 + 0.5*ao);
}
vec3 shadeEye(vec3 p, vec3 n, vec3 rd, float ao){
  float R = uEye.w;
  vec3 g = uGaze, ex = normalize(cross(vec3(0,1,0), g)), ey = cross(g, ex);
  vec3 q = p - uEye.xyz;
  float zc = dot(q, g)/R;
  vec3 V = -rd;
  vec3 col;
  float limbus = 0.80;
  if(zc > 0.70){
    // refract through the cornea down to the iris
    vec3 rr = refract(rd, n, 1.0/1.336);
    float t = (0.80*R - dot(q, g))/min(dot(rr, g), -0.05);
    vec3 h = q + rr*max(t, 0.0);
    vec2 uv = vec2(dot(h,ex), dot(h,ey))/(R*0.56);
    float r = length(uv), a = atan(uv.y, uv.x);
    vec2 dir = uv/max(r, 1e-4);
    float warp = fbmD(vec3(dir*3.0, r*4.0), 4);
    float fib = fbmD(vec3(dir*19.0 + warp*2.0, r*5.0 + warp), 5);
    float fib2 = fbmD(vec3(dir*47.0, r*11.0 - warp*3.0), 4);
    float pupil = 0.30 + 0.018*sin(a*6.0) + 0.02*noise3(vec3(dir*5.0, 1.0));
    float coll = pupil + 0.17 + warp*0.10;
    // a landscape: golden plains round the pupil, rose canyons, violet ranges, a teal shore
    vec3 c = mix(vec3(1.0,0.66,0.10), vec3(0.95,0.18,0.20), smoothstep(pupil+0.05, coll+0.04, r + warp*0.25));
    c = mix(c, vec3(0.42,0.05,0.80), smoothstep(coll+0.06, 0.76, r + fib*0.45));
    c = mix(c, vec3(0.01,0.55,0.62), smoothstep(0.68, 0.92, r + warp*0.35));
    c = mix(c, vec3(0.10,0.95,0.60), smoothstep(0.12, 0.34, fbmD(vec3(uv*4.2, 3.0), 4))*smoothstep(coll, 0.8, r)*0.6);
    float ridges = 1.0 - abs(fib)*2.2;
    float crypt = smoothstep(0.10, 0.34, fbmD(vec3(uv*9.0, 7.0), 4));
    float lightSide = 0.55 + 0.85*sat(dot(dir, vec2(0.35,-0.94))*-0.5 + 0.5);
    c *= (0.30 + 0.85*sat(ridges) + 0.9*max(fib2, 0.0))*(1.0 - crypt*0.75);
    c += vec3(1.0,0.80,0.35)*exp(-pow((r - coll)/0.022, 2.0))*(0.5 + fib2);
    c *= lightSide;
    float inPupil = smoothstep(pupil, pupil-0.025, r);
    c = mix(c, vec3(0.002,0.001,0.006), inPupil);
    c *= smoothstep(1.02, 0.88, r);          // limbal shadow
    vec3 sclera = vec3(0.010,0.008,0.035);
    col = mix(sclera, c*1.25, smoothstep(1.04, 0.96, r));
  } else {
    float f = fbmD(q*7.0/R, 5);
    col = mix(vec3(0.008,0.006,0.030), vec3(0.06,0.02,0.12), sat(f+0.4));
    col += irid(sat(1.0 - dot(n,V) + f*0.5))*0.05;
    col += vec3(1.0,0.65,0.2)*pow(sat(1.0 - abs(fbmD(q*11.0/R + 3.0, 4))*3.0), 8.0)*0.20;
  }
  // the wet surface mirrors the universe
  float NoV = max(dot(n,V), 1e-3);
  float F = 0.04 + 0.96*pow(1.0 - NoV, 5.0);
  vec3 Rr = reflect(rd, n);
  float b = dot(p, Rr), c2 = dot(p,p) - 1.15; float h = b*b - c2;
  if(h > 0.0 && -b - sqrt(h) > 0.0){
    vec3 hp = p + Rr*(-b - sqrt(h));
    float edge = sat(sqrt(h)*1.4);
    col += uniColour(normalize(hp))*(0.22 + F)*edge*1.5;
  }
  col += realmLite(Rr)*F*0.8;
  col += vec3(1.0,0.9,0.75)*pow(sat(dot(Rr, normalize(vec3(0.45, 0.35, 0.82)))), 500.0)*5.0;
  return col*(0.35 + 0.65*ao);
}
void main(){
  vec4 v = uInvProj*vec4(vUv*2.0-1.0, 0.0, 1.0);
  vec3 vdir = normalize(v.xyz/v.w);
  vec3 rd = uToAlien*normalize(uCamRot*vdir);
  vec3 ro = uCamPos;
  vec3 bg = realm(rd);
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 g0 = texelFetch(uHit, px, 0);
  vec3 n = texelFetch(uNrm, px, 0).xyz;
  float t = g0.x, mat = g0.y, ao = g0.z, thick = g0.w;
  bool hit = t > 0.0 && uFade > 0.0;
  vec3 p = ro + rd*t;
  vec3 col = bg;
  float depth = 1.0;
  if(hit){
    vec3 V = -rd;
    if(mat < 1.5 || mat > 3.5){
      float de = 0.0035;
      vec3 gd = vec3(0.0);
      for(int j=uN0;j<uN6;j++){
        vec3 axis = j/2 == 0 ? vec3(1,0,0) : j/2 == 1 ? vec3(0,1,0) : vec3(0,0,1);
        float s = (j == 0 || j == 2 || j == 4) ? 1.0 : -1.0;
        gd += axis*s*skinDetail(p + axis*s*de);
      }
      gd /= 2.0*de;
      gd -= n*dot(gd, n);
      vec3 nb = normalize(n - gd*0.95);
      col = shadeSkin(p, nb, V, ao, thick, mat > 3.5 ? 1.0 : 0.0);
      if(mat > 3.5){
        // the face dissolves into the realm away from the eye
        vec3 fv = (p - uEye.xyz)/uEye.w;
        // solid towards the brow and the far side, dissolving towards the universe below
        float fd = length(fv.xy) + 1.15*max(0.0, dot(fv.xy, vec2(0.55, -0.84))) - 0.35*max(0.0, dot(fv.xy, vec2(-0.6, 0.8)));
        col = mix(col, bg, smoothstep(1.9, 3.6, fd + 0.9*fbmD(p*1.6, 4)));
      }
    } else if(mat < 2.5) col = shadeNail(p, n, V, ao);
    else col = shadeEye(p, n, rd, ao);
    // forearms recede into the luminous haze
    if(mat < 2.5){
      float far = smoothstep(2.6, 4.4, length(p - vec3(0.0,0.1,0.0)) + 0.5*fbmD(p*1.7, 3));
      col = mix(col, bg, far);
    }
    // the ripple of the moving finger washes light over the skin
    if(uRipple > 0.0 && uRipple < 1.6){
      float front = length(p - vec3(1.0,1.7,0.0));
      col += vec3(0.35,0.55,1.0)*exp(-pow((front - uRipple*3.0)/0.18, 2.0))*0.10*(1.0 - uRipple/1.6);
    }
    vec4 clip = uProjM*vec4(vdir*t, 1.0);
    depth = clip.z/clip.w*0.5 + 0.5;
  }
  // soft glow of the universe on the air around it
  float bu = dot(ro, rd); float dist = sqrt(max(dot(ro,ro) - bu*bu, 0.0));
  if(dist < 1.0){
    // the universe holds deep space of its own: what lies behind it is dimmed to indigo
    float hu = sqrt(1.0 - dist*dist);
    float chord = max(0.0, min(hit ? t : 1e9, -bu + hu) - (-bu - hu));
    float k = (1.0 - exp(-chord*1.5))*smoothstep(1.0, 0.93, dist);
    col = mix(col, vec3(0.010,0.008,0.058), k*0.88);
  }
  float halo = exp(-max(dist - 1.0, 0.0)*3.4)*step(1.0, dist);
  if(!hit || t > -bu) col += vec3(0.16,0.18,0.85)*halo*0.20;
  gDirect = vec4(col*uFade, 1.0);
  gAmbient = vec4(0.0);
  gNormal = vec4(0.0);
  gl_FragDepth = depth;
}`;

// ---- threads of light from the control hand into the universe ----
const THREAD_VERT = /* glsl */`
in vec3 aP0; in vec3 aP1; in vec3 aP2; in vec4 aInfo;    // s0, s1, width, finger (+10 for the main strand)
uniform vec3 uTip[6]; uniform mat3 uFromAlien; uniform float uPix;
out float vS; out float vX; out float vViewZ; flat out float vFinger; out float vK;
vec3 bez(vec3 a, vec3 b, vec3 c, float t){ float s = 1.0 - t; return a*s*s + b*2.0*s*t + c*t*t; }
void main(){
  float t = position.y, x = position.x;
  vec3 p0 = aP0, p1 = aP1, p2 = aP2;
  float f = aInfo.w;
  if(f > 9.5){ f -= 10.0; vec3 tip = uTip[int(f)]; p1 = aP1 + (tip - aP0)*0.5; p0 = tip; }
  vec3 a = bez(p0,p1,p2,t), b = bez(p0,p1,p2,min(t+0.02,1.02));
  vec4 wa = modelMatrix*vec4(uFromAlien*a, 1.0), wb = modelMatrix*vec4(uFromAlien*b, 1.0);
  vec3 tang = normalize(wb.xyz - wa.xyz);
  vec3 side = normalize(cross(tang, wa.xyz));
  float dist = length(wa.xyz);
  float wTrue = aInfo.z;
  float w = max(wTrue, dist*uPix*1.4);
  wa.xyz += side*x*w;
  vS = mix(aInfo.x, aInfo.y, t); vX = x; vFinger = f; vK = clamp(wTrue/w, 0.25, 1.0);
  vec4 mv = viewMatrix*wa;
  vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
}`;
const THREAD_FRAG = /* glsl */`
precision highp float; precision highp int;
in float vS; in float vX; in float vViewZ; flat in float vFinger; in float vK;
uniform float uTime, uRipple, uI, uMoving;
${GLSL_TRANS}
out vec4 o;
void main(){
  if(vViewZ > sceneViewZ()) discard;
  float core = exp(-vX*vX*14.0), glow = exp(-vX*vX*2.6)*0.28;
  float flow = 0.72 + 0.28*sin(vS*46.0 - uTime*5.0 + vFinger*2.1);
  vec3 col = mix(vec3(0.95,0.80,0.45), vec3(0.35,0.62,1.0), smoothstep(0.05, 0.75, vS));
  float pulse = 0.0;
  if(uRipple > 0.0){
    float front = uRipple*1.55 - 0.12*abs(vFinger - uMoving);
    pulse = exp(-pow((vS - front)/0.045, 2.0))*3.6 + exp(-pow((vS - front + 0.14)/0.10, 2.0))*0.9;
    if(abs(vFinger - uMoving) > 0.5) pulse *= 0.65;
  }
  o = vec4((col*(core + glow)*flow*(0.55 + 0.45*(1.0-vS)) + vec3(0.8,0.9,1.0)*(core + glow*2.0)*pulse)*uI*vK, 0.0);
}`;

// ---- every ship in the universe, as a short streak along its heading ----
const GLINT_VERT = /* glsl */`
in vec3 iPos; in vec3 iColor; in float iSeed;
uniform vec3 uHead, uHeadB; uniform float uLen, uPix, uI, uRipple;
out vec2 vQ; out vec3 vCol; out float vViewZ; out float vI;
void main(){
  vec3 wob = (vec3(fract(iSeed*13.7), fract(iSeed*71.3), fract(iSeed*37.9)) - 0.5)*0.16;
  vec3 hd = normalize(uHead + wob);
  vec4 a = modelViewMatrix*vec4(iPos, 1.0);
  // from inside the sphere a nearby ship must not become a spear: cap its streak at a few degrees of sky
  float len = min(uLen*(0.7 + 0.8*fract(iSeed*7.31)), max(-a.z, 1e-9)*0.05);
  vec4 b = modelViewMatrix*vec4(iPos - hd*len, 1.0);
  vec4 ca = projectionMatrix*a, cb = projectionMatrix*b;
  vec2 res = vec2(1.0, 1.25);
  vec2 d = (cb.xy/cb.w - ca.xy/ca.w)*res; float L = length(d);
  vec2 dir = L > 1e-6 ? d/L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x)/res;
  float s = position.y;            // 0 at the ship, 1 at the end of its plume
  float dist = -a.z;
  float wpx = uPix;
  vec4 c = mix(ca, cb, s);
  c.xy += (nrm*position.x*wpx + dir/res*(s - 0.5)*wpx*0.9)*c.w;
  vQ = vec2(position.x, s);
  float surge = 1.0;
  if(uRipple > 0.0) surge += 1.1*exp(-pow((uRipple - 0.62 - 0.22*(1.0 - iPos.y*0.0))/0.22, 2.0));
  vI = uI*surge*(0.65 + 0.7*fract(iSeed*91.0));
  vCol = iColor*vI;
  vViewZ = -mix(a.z, b.z, s);
  gl_Position = c;
}`;
const GLINT_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec2 vQ; in vec3 vCol; in float vViewZ; in float vI;
${GLSL_TRANS}
out vec4 o;
void main(){
  if(vI <= 0.0) discard;
  if(vViewZ > sceneViewZ()) discard;
  float across = exp(-vQ.x*vQ.x*3.5);
  float head = exp(-vQ.y*vQ.y*40.0)*1.7;
  float tail = pow(1.0 - vQ.y, 1.4);
  o = vec4((vCol*tail*across + mix(vCol, vec3(vI), 0.6)*head*across), 0.0);
}`;

// ---- posing ----
const ALIEN = {};
const FINGER_MOVE_T = 35.0;

function buildAlienRig() {
  const A = {};
  // the cupping hand: six fingers of four phalanges wrapping the sphere from below
  const az = [-24, 14, 50, 118, 160, 226].map((d) => d * DEG);
  const els = [[-60, -35, -13, 6, 22], [-62, -33, -8, 15, 34], [-62, -34, -10, 13, 33], [-62, -34, -11, 11, 30], [-60, -36, -15, 3, 18], [-57, -40, -24, -10, 2]];
  const radii = [[0.185, 0.150, 0.122, 0.096, 0.062], [0.190, 0.155, 0.126, 0.098, 0.062], [0.188, 0.153, 0.124, 0.096, 0.062], [0.184, 0.150, 0.120, 0.094, 0.060], [0.172, 0.140, 0.112, 0.088, 0.056], [0.230, 0.185, 0.150, 0.118, 0.074]];
  const lift = [0.00, 0.03, 0.075, 0.13, 0.20];
  A.cup = az.map((a, i) => els[i].map((el, k) => {
    const e = el * DEG, r = 1.012 + radii[i][k] * 0.93 + lift[k] * (i === 5 ? 0.7 : 1);
    const aa = a + (k * 0.035) * (i < 3 ? 1 : -1);
    return [v3(Math.cos(e) * Math.cos(aa) * r, Math.sin(e) * r, -Math.cos(e) * Math.sin(aa) * r), radii[i][k]];
  }));
  A.cupDorsal = A.cup.map((f) => vn(f[4][0]));
  A.cupArm = [[v3(-0.52, -1.50, 0.46), 0.36], [v3(-1.65, -2.35, 1.05), 0.33], [v3(-3.2, -3.55, 1.4), 0.50]];
  // the control hand: above and to the right, fingers hanging towards the sphere
  A.ctrlBase = [
    [v3(1.02, 2.45, 0.30), v3(-0.52, -0.78, 0.34)], [v3(1.28, 2.62, 0.06), v3(-0.46, -0.88, 0.12)], [v3(1.58, 2.72, -0.20), v3(-0.34, -0.93, -0.10)],
    [v3(1.90, 2.72, -0.46), v3(-0.16, -0.95, -0.26)], [v3(2.20, 2.60, -0.62), v3(0.02, -0.92, -0.38)], [v3(1.52, 2.82, 0.52), v3(-0.18, -0.74, 0.64)]];
  A.ctrlDorsal = A.ctrlBase.map(() => vn(v3(0.35, 0.45, 0.82)));
  A.ctrlLen = [[0.40, 0.33, 0.27, 0.22], [0.45, 0.37, 0.30, 0.23], [0.46, 0.38, 0.30, 0.23], [0.43, 0.36, 0.29, 0.22], [0.36, 0.30, 0.25, 0.20], [0.30, 0.26, 0.22, 0.18]];
  A.ctrlRad = [[0.150, 0.120, 0.098, 0.078, 0.048], [0.155, 0.124, 0.100, 0.080, 0.048], [0.152, 0.122, 0.098, 0.078, 0.048], [0.145, 0.118, 0.095, 0.075, 0.046], [0.130, 0.106, 0.086, 0.068, 0.042], [0.185, 0.145, 0.115, 0.090, 0.055]];
  A.ctrlArm = [[v3(2.22, 3.18, -0.28), 0.34], [v3(3.20, 3.85, -0.65), 0.34], [v3(4.7, 4.5, -1.3), 0.52]];
  A.moving = 0;
  return A;
}

// the one finger that moves: a calm flex, then it settles
function flexAmount(u) {
  return sstep5(FINGER_MOVE_T - 0.05, FINGER_MOVE_T + 0.42, u) * (1 - sstep5(FINGER_MOVE_T + 0.9, FINGER_MOVE_T + 2.2, u));
}

function poseAlien(u, extraFlex = 0) {
  const A = ALIEN.rig, M = ALIEN.mat.uniforms;
  const w = u < 0 ? u + FILM : u;
  const tips = [];
  const setFinger = (h, i, pts) => {
    let c = v3(), r = 0;
    for (let k = 0; k < 5; k++) { M.uJ.value[(h * 6 + i) * 5 + k].set(pts[k][0].x, pts[k][0].y, pts[k][0].z, pts[k][1]); c.add(pts[k][0]); }
    c.multiplyScalar(0.2);
    for (let k = 0; k < 5; k++) r = Math.max(r, c.distanceTo(pts[k][0]) + pts[k][1] * 2.6);
    M.uBound.value[h * 6 + i].set(c.x, c.y, c.z, r);
  };
  A.cup.forEach((f, i) => {
    const breathe = 0.004 * Math.sin(TAU * w * 0.13 + i);
    setFinger(0, i, f.map(([p, r], k) => [p.clone().multiplyScalar(1 + breathe * k * 0.5), r]));
    M.uDorsal.value[i].copy(A.cupDorsal[i]);
  });
  A.ctrlBase.forEach(([b, d0], i) => {
    const dir = d0.clone().normalize();
    // fingers curl towards the palm (away from the lens), about an axis across the hand
    const axis = new V3().crossVectors(dir, v3(-0.35, 0.1, -0.93)).normalize();
    const flex = (i === A.moving ? Math.max(flexAmount(w), extraFlex) : 0);
    const inPlane = v3(0.0, 0.0, 1.0);
    let p = b.clone(), ang = 0, bend = 0;
    const pts = [[p.clone(), A.ctrlRad[i][0]]];
    for (let k = 0; k < 4; k++) {
      ang += [0.02, 0.10, 0.14, 0.13][k] + 0.014 * Math.sin(TAU * w * 0.11 + i * 1.7 + k);
      bend += flex * [0.18, 0.42, 0.40, 0.30][k];
      p = p.clone().addScaledVector(dir.clone().applyAxisAngle(axis, ang).applyAxisAngle(inPlane, bend), A.ctrlLen[i][k]);
      pts.push([p.clone(), A.ctrlRad[i][k + 1]]);
    }
    setFinger(1, i, pts);
    M.uDorsal.value[6 + i].copy(A.ctrlDorsal[i]);
    tips.push(pts[4][0]);
  });
  const arms = A.cupArm.concat(A.ctrlArm);
  arms.forEach(([p, r], i) => M.uArm.value[i].set(p.x, p.y, p.z, r));
  // the eye watches the sphere, glances at the finger, and blinks once, slowly
  const look = sstep5(34.3, 34.9, w) * (1 - sstep5(35.5, 36.3, w));
  const gaze = vn(v3(0.30, -0.36, 0.88)).lerp(vn(v3(0.62, -0.10, 0.78)), look * 0.8).normalize();
  M.uGaze.value.copy(gaze);
  const blink = sstep5(32.55, 32.95, w) * (1 - sstep5(33.0, 33.6, w));
  M.uLid.value = lerp(1.0, -0.72, blink);
  M.uEye.value.set(-1.52, 2.22, -1.7, 0.80);
  return tips;
}

function buildAlien() {
  ALIEN.rig = buildAlienRig();
  const toAlien = new M3().set(AR.x, AR.y, AR.z, AU.x, AU.y, AU.z, GV.x, GV.y, GV.z);
  const fromAlien = toAlien.clone().transpose();
  ALIEN.toAlien = toAlien; ALIEN.fromAlien = fromAlien;
  const uniforms = {
    uJ: { value: Array.from({ length: 60 }, () => new V4()) }, uBound: { value: Array.from({ length: 12 }, () => new V4()) },
    uDorsal: { value: Array.from({ length: 12 }, () => v3()) }, uArm: { value: Array.from({ length: 6 }, () => new V4()) },
    uEye: { value: new V4() }, uGaze: { value: v3(0, 0, 1) }, uLid: { value: 1 },
    uInvProj: { value: new M4() }, uProjM: { value: new M4() }, uCamRot: { value: new M3() }, uToAlien: { value: toAlien }, uCamPos: { value: v3() },
    uFade: { value: 1 }, uN0: { value: 0 }, uN2: { value: 2 }, uN4: { value: 4 }, uN6: { value: 6 }, uTime: U.uTime, uRipple: { value: 0 }, uNearP: { value: 0.01 }, uFarP: { value: 100 },
  };
  uniforms.uHit = { value: null }; uniforms.uNrm = { value: null };
  ALIEN.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: ALIEN_FRAG, uniforms, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
  ALIEN.geoMat = fsMaterial(ALIEN_GEO_FRAG, uniforms);
  const mesh = new THREE.Mesh(fsGeo, ALIEN.mat); mesh.frustumCulled = false;
  ALIEN.scene = new THREE.Scene(); ALIEN.scene.add(mesh);
  poseAlien(31);

  // ---- threads ----
  const R = new Rand(8086);
  const strip = (() => {
    const SEG = 12, p = [], idx = [];
    for (let j = 0; j <= SEG; j++) p.push(-1, j / SEG, 0, 1, j / SEG, 0);
    for (let j = 0; j < SEG; j++) { const b = j * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    return { p, idx };
  })();
  const P0 = [], P1 = [], P2 = [], INFO = [];
  const add = (a, b, c, s0, s1, w, f) => { P0.push(a.x, a.y, a.z); P1.push(b.x, b.y, b.z); P2.push(c.x, c.y, c.z); INFO.push(s0, s1, w, f); };
  const tips = poseAlien(31);
  const branch = (from, tangent, depth, s, w, f) => {
    if (depth > 3) return;
    const n = depth === 0 ? 4 : 3;
    for (let k = 0; k < n; k++) {
      const len = [0.62, 0.40, 0.25, 0.15][depth] * R.r(0.65, 1.35);
      const dir = tangent.clone().multiplyScalar(0.55).add(R.dir().multiplyScalar(0.95)).normalize();
      let end = from.clone().addScaledVector(dir, len);
      if (end.length() > 0.95) end.multiplyScalar(0.95 / end.length());
      const ctrl = from.clone().addScaledVector(tangent, len * 0.45).lerp(end, 0.25);
      const s1 = s + [0.22, 0.17, 0.13, 0.10][depth];
      add(from, ctrl, end, s, s1, w, f);
      branch(end, vn(vsub(end, ctrl)), depth + 1, s1, w * 0.62, f);
    }
  };
  tips.forEach((tip, f) => {
    const entry = vn(v3(0.10 + (tip.x - 1.2) * 0.55 + R.r(-0.1, 0.1), 0.93, tip.z * 0.65 + R.r(-0.1, 0.15))).multiplyScalar(0.985);
    const ctrl = v3(lerp(tip.x, entry.x, 0.25) - 0.05, lerp(tip.y, entry.y, 0.62), lerp(tip.z, entry.z, 0.3));
    add(tip, ctrl, entry, 0.0, 0.36, 0.017, f + 10);
    // a second, finer strand twined beside the first
    add(tip, ctrl.clone().add(v3(R.r(-0.12, 0.12), R.r(-0.05, 0.1), R.r(-0.12, 0.12))), entry, 0.0, 0.36, 0.006, f + 10);
    branch(entry, vn(vsub(entry, ctrl)), 0, 0.36, 0.0058, f);
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(strip.p, 3));
  g.setIndex(strip.idx);
  g.setAttribute('aP0', new THREE.InstancedBufferAttribute(new Float32Array(P0), 3));
  g.setAttribute('aP1', new THREE.InstancedBufferAttribute(new Float32Array(P1), 3));
  g.setAttribute('aP2', new THREE.InstancedBufferAttribute(new Float32Array(P2), 3));
  g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(INFO), 4));
  g.instanceCount = INFO.length / 4;
  const additive = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
  ALIEN.threadMat = new THREE.ShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG,
    uniforms: Object.assign({ uTip: { value: tips.map((t) => t.clone()) }, uFromAlien: { value: fromAlien }, uPix: { value: 0.001 }, uI: { value: 1 }, uRipple: { value: 0 }, uMoving: { value: ALIEN.rig.moving } }, TRANS),
  }, additive));
  const threads = new THREE.Mesh(g, ALIEN.threadMat); threads.frustumCulled = false; threads.renderOrder = 2;
  // ---- glints ----
  const gd = COSMOS.universe.glintData;
  const gg = new THREE.InstancedBufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(strip.p, 3));
  gg.setIndex(strip.idx);
  gg.setAttribute('iPos', new THREE.InstancedBufferAttribute(gd.pos, 3));
  gg.setAttribute('iColor', new THREE.InstancedBufferAttribute(gd.col, 3));
  gg.setAttribute('iSeed', new THREE.InstancedBufferAttribute(gd.seed, 1));
  gg.instanceCount = gd.seed.length;
  ALIEN.glintMat = new THREE.ShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, vertexShader: GLINT_VERT, fragmentShader: GLINT_FRAG,
    uniforms: Object.assign({ uHead: { value: v3(1, 0, 0) }, uHeadB: { value: v3() }, uLen: { value: 0.05 }, uPix: { value: 0.003 }, uI: { value: 1 }, uRipple: { value: 0 } }, TRANS),
  }, additive));
  const glints = new THREE.Mesh(gg, ALIEN.glintMat); glints.frustumCulled = false; glints.renderOrder = 1;
  ALIEN.threads = threads; ALIEN.glints = glints;
  COSMOS.universe.group.add(glints, threads);
}

// heading shared by every ship: it turns, all at once, when the finger lands
function fleetHeading(w, turn) {
  const a = 0.52 + (turn ?? sstep5(FINGER_MOVE_T + 0.30, FINGER_MOVE_T + 0.78, w)) * 1.85;
  return v3().addScaledVector(AR, Math.cos(a)).addScaledVector(AU, Math.sin(a)).addScaledVector(GV, 0.12).normalize();
}

// called for every sample at universe scale
function composeAlien(u, cs, rel, layers, focal, pxK, ld) {
  const w = u < 0 ? u + FILM : u;
  const fade = sstep(26.62, 27.02, ld);
  const live = App.live;
  const tips = poseAlien(w, live ? live.flex : 0);
  const pixAng = 2 * Math.tan(cs.fov * DEG / 2) / App.pipe.h;
  const ripple = live && live.ripple > 0 ? live.ripple : clamp((w - (FINGER_MOVE_T + 0.12)) / 0.95, 0, 2.0) * (w > FINGER_MOVE_T + 0.12 && w < 37.4 ? 1 : 0);
  if (fade > 0) {
    const M = ALIEN.mat.uniforms;
    M.uInvProj.value.copy(camera.projectionMatrixInverse);
    M.uProjM.value.copy(camera.projectionMatrix);
    M.uCamRot.value.setFromMatrix4(camera.matrixWorld);
    M.uCamPos.value.copy(rel).add(camera.position).applyMatrix3(ALIEN.toAlien);
    M.uFade.value = fade;
    M.uRipple.value = ripple;
    const W = App.pipe.w, H = App.pipe.h;
    if (!ALIEN.rt || ALIEN.rt.width !== W || ALIEN.rt.height !== H) {
      if (ALIEN.rt) ALIEN.rt.dispose();
      ALIEN.rt = new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    }
    // the render target must not be bound for reading while it is written
    M.uHit.value = null; M.uNrm.value = null;
    fsPass(App.renderer, ALIEN.geoMat, ALIEN.rt);
    M.uHit.value = ALIEN.rt.textures[0]; M.uNrm.value = ALIEN.rt.textures[1];
    layers.opaque = ALIEN.scene;
  }
  const T = ALIEN.threadMat.uniforms;
  tips.forEach((t, i) => T.uTip.value[i].copy(t));
  T.uPix.value = pixAng;
  T.uI.value = fade * sstep(30.2, 31.6, w) * 1.5;
  T.uRipple.value = ripple;
  ALIEN.threads.visible = T.uI.value > 0.001;
  const G = ALIEN.glintMat.uniforms;
  G.uHead.value.copy(fleetHeading(w, live ? live.turn : undefined));
  G.uPix.value = 4.6 / App.pipe.w;
  G.uLen.value = 0.085;
  const far = Math.min(1, 2.6 / rel.length());
  ALIEN.glints.geometry.instanceCount = Math.min(COSMOS.universe.glintData.seed.length, 2400 + Math.round((1 - sstep(26.6, 27.2, ld)) * 22000));
  G.uI.value = 0.80 * sstep(25.4, 26.6, ld) * (0.45 + 0.55 * far) * sstep(0.8, 2.2, rel.length());
  G.uRipple.value = ripple;
}
