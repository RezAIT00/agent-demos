// ============================================================================
// The deferred pipeline.
// ============================================================================
const NIGHT_SKY = /* glsl */`
uniform vec3 uWindowDir;
// the sky of the citizens: dark air, dust clouds and the lamp for a sun
// drifting dust clouds by azimuth and height
vec2 skyDust(vec2 p){
  float d = fbm(p + fbm(p*1.7)*1.3);
  return vec2(d, fbm(p*3.1 + 40.0));
}
vec3 nightSkyL(vec3 rd, vec3 L, float disc){
        float s = max(dot(rd, L), 0.0);
        vec3 c = mix(vec3(0.0080,0.0075,0.0100), vec3(0.0022,0.0036,0.0090), sat(rd.y*2.2));
        c += vec3(0.060,0.026,0.009)*pow(s, 5.0) + vec3(0.32,0.15,0.045)*pow(s, 38.0) + vec3(1.5,0.80,0.30)*pow(s, 420.0);
        c += vec3(0.05,0.024,0.008)*pow(s, 3.0)*exp(-abs(rd.y)*9.0);
  // the glow of the city itself along the whole horizon
  c += vec3(0.022,0.0105,0.0042)*exp(-abs(rd.y)*13.0);
        // drifting dust seen against the light
        float az = atan(rd.z, rd.x);
        vec2 n = skyDust(vec2(az*3.2, rd.y*9.0));
        float seam = smoothstep(2.4, 3.1, abs(az));     // hide where the azimuth wraps
        if(seam > 0.0) n = mix(n, skyDust(vec2((az < 0.0 ? az + 6.2831853 : az)*3.2 + 91.0, rd.y*9.0)), seam);
        float d = n.x, d2 = n.y;
        float cl = smoothstep(0.50, 0.82, d)*(0.55 + 0.9*d2)*smoothstep(-0.02, 0.10, rd.y)*smoothstep(0.75, 0.2, rd.y);
        c += cl*(vec3(0.006,0.008,0.016) + vec3(0.16,0.075,0.026)*pow(s, 7.0));
        c += vec3(0.010,0.020,0.045)*pow(max(dot(rd, uWindowDir), 0.0), 12.0);
        // the sun itself, softened by the haze
        float ang = acos(clamp(dot(rd, L), -1.0, 1.0));
        c += disc*vec3(7.0,4.1,1.8)*smoothstep(0.034, 0.025, ang)*(0.9 + 0.1*vnoise(rd.xy*320.0));
        return c;
      }
`;

class Pipeline {
  constructor(renderer, opt) {
    this.r = renderer;
    this.shadowSize = opt.shadowSize || 2048;
    this.env = new THREE.WebGLCubeRenderTarget(opt.envSize || 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.shadowRT = [0, 1, 2, 3].map(() => makeRT(this.shadowSize, this.shadowSize, { type: THREE.FloatType, format: THREE.RedFormat, filter: THREE.NearestFilter, depth: true }));
    this.shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100);
    this.roomCam = new THREE.PerspectiveCamera(80, 1, 1000, 4e6);
    this.u = {
      lampPos: SHARED.uLamp,
      lampCol: { value: new THREE.Color(1.0, 0.66, 0.34) },
      lampI: { value: 1 },
      fog: { value: new THREE.Vector4(1 / 90000, 40000, 1, 0) },
      ambient: { value: 1 },
      veil: { value: 0 },
      high: { value: 1 },
      env: { value: this.env.texture },
      exposure: { value: 1 },
      windowDir: { value: new THREE.Vector3(0.7, 0.55, -0.45).normalize() },
      envSky: { value: null },
    };
    this.sky = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.u.envSky.value = this.sky.texture;
    this.size = new THREE.Vector2(0, 0);
    this._buildMaterials();
    this.setSize(opt.width, opt.height);
    this._tmpM = new THREE.Matrix4();
  }

  setSize(w, h) {
    if (this.size.x === w && this.size.y === h) return;
    this.size.set(w, h);
    for (const k of ['gbuf', 'hdr', 'hdr2', 'acc', 'ao', 'aoBlur', 'hist0', 'hist1']) this[k]?.dispose();
    this.gbuf = makeRT(w, h, { count: 4, depth: true, filter: THREE.NearestFilter });
    this.gbuf.textures[3].type = THREE.FloatType;
    this.gbuf.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.hdr = makeRT(w, h);
    this.hdr2 = makeRT(w, h);
    this.acc = makeRT(w, h, { type: THREE.FloatType });
    this.ao = makeRT(w >> 1, h >> 1, { type: THREE.UnsignedByteType });
    this.aoBlur = makeRT(w >> 1, h >> 1, { type: THREE.UnsignedByteType });
    this.hist0 = makeRT(w, h);
    this.hist1 = makeRT(w, h);
    this.bloom?.forEach((t) => t.dispose());
    this.bloom = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 7; i++) { this.bloom.push(makeRT(Math.max(2, bw), Math.max(2, bh))); bw >>= 1; bh >>= 1; }
  }

  _buildMaterials() {
    const U_ = this.u;
    const camU = () => ({ uCamPos: { value: new THREE.Vector3() }, uCamRot: { value: new THREE.Matrix3() }, uProj: { value: new THREE.Vector4() } });
    this.cam = camU();
    const RAY = /* glsl */`
      uniform vec3 uCamPos; uniform mat3 uCamRot; uniform vec4 uProj;
      vec3 viewRay(vec2 uv){ vec2 n = uv*2.0-1.0; return normalize(vec3((n.x+uProj.z)/uProj.x, (n.y+uProj.w)/uProj.y, -1.0)); }
      vec3 worldRay(vec2 uv){ return uCamRot*viewRay(uv); }
    `;
    this.RAY = RAY;

    // ------------------------------------------------------------- ambient occlusion
    this.aoMat = FSQ.material(/* glsl */`
      uniform sampler2D tN, tD; uniform float uSeed; uniform vec2 uRes;
      ${RAY}
      ${GLSL_COMMON}
      void main(){
        float d = texture(tD, vUv).r;
        if(d <= 0.0){ oC = vec4(1.0); return; }
        vec3 N = transpose(uCamRot) * normalize(texture(tN, vUv).xyz);
        vec3 P = viewRay(vUv)*d;
        float radius = clamp(d*0.022, 0.35, 40.0);
        float ang = hash12(gl_FragCoord.xy + uSeed*37.0)*6.2831, occ = 0.0;
        vec3 T = normalize(cross(N, abs(N.y)<0.9? vec3(0,1,0): vec3(1,0,0))), B = cross(N,T);
        const int NS = 14;
        for(int i=0;i<NS;i++){
          float f = (float(i)+0.5)/float(NS);
          float a = ang + float(i)*2.39996;
          float r = sqrt(f);
          vec3 dir = T*cos(a)*r + B*sin(a)*r + N*sqrt(1.0-r*r);
          vec3 Q = P + dir*radius*(0.15+0.85*f*f) + N*d*0.0008;
          vec2 q = vec2(Q.x/-Q.z*uProj.x - uProj.z, Q.y/-Q.z*uProj.y - uProj.w)*0.5+0.5;
          if(q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0) continue;
          float sd = texture(tD, q).r; if(sd <= 0.0) continue;
          float diff = length(Q) - sd;
          if(diff > d*0.0006) occ += smoothstep(1.0, 0.0, (diff - radius*0.6)/radius);
        }
        float ao = 1.0 - occ/float(NS);
        oC = vec4(vec3(pow(sat(ao), 1.5)), 1.0);
      }`, { tN: { value: null }, tD: { value: null }, uSeed: { value: 0 }, uRes: { value: new THREE.Vector2() }, ...this.cam });
    this.aoBlurMat = FSQ.material(/* glsl */`
      uniform sampler2D tA, tD; uniform vec2 uTexel;
      void main(){
        float d = texture(tD, vUv).r, s = 0.0, w = 0.0;
        for(int x=-2;x<=2;x++) for(int y=-2;y<=2;y++){
          vec2 q = vUv + vec2(x,y)*uTexel;
          float dd = texture(tD, q).r;
          float k = exp(-abs(dd-d)/(d*0.02+0.3));
          s += texture(tA, q).r*k; w += k;
        }
        oC = vec4(vec3(s/max(w,1e-4)), 1.0);
      }`, { tA: { value: null }, tD: { value: null }, uTexel: { value: new THREE.Vector2() } });

    // -------------------------------------------------------------------- lighting
    const shadowU = {
      tS0: { value: null }, tS1: { value: null }, tS2: { value: null }, tS3: { value: null },
      uSM0: { value: new THREE.Matrix4() }, uSM1: { value: new THREE.Matrix4() }, uSM2: { value: new THREE.Matrix4() }, uSM3: { value: new THREE.Matrix4() },
      uSP: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uShadowMode: { value: 0 }, uSeed: { value: 0 },
    };
    this.shadowU = shadowU;
    this.litMat = FSQ.material(/* glsl */`
      uniform sampler2D tA, tN, tE, tD, tAO, tS0, tS1, tS2, tS3;
      uniform samplerCube env, envSky;
      uniform mat4 uSM0, uSM1, uSM2, uSM3; uniform vec4 uSP[4];
      uniform vec3 lampPos; uniform vec3 lampCol; uniform float lampI, ambient, uShadowMode, uSeed, uAOK;
      uniform vec4 fog; uniform float veil, uHigh;
      ${RAY}
      ${GLSL_COMMON}
      ${NIGHT_SKY}
      vec3 nightSky(vec3 rd){ return nightSkyL(rd, normalize(lampPos - uCamPos), 1.0); }
      vec3 envAt(vec3 R, float lod){ return mix(textureLod(env, R, lod).rgb, textureLod(envSky, R, lod).rgb*1.7, veil); }
      float shadowOrtho(sampler2D map, mat4 V, vec4 sp, vec3 P, vec3 N, float rnd){
        vec3 q = (V * vec4(P + N*sp.z*1.6, 1.0)).xyz;
        vec2 uv = q.xy/(2.0*sp.x)+0.5;
        if(any(lessThan(uv, vec2(0.004))) || any(greaterThan(uv, vec2(0.996)))) return -1.0;
        float z = -q.z/sp.y, bias = sp.z*1.2/sp.y, s = 0.0, tx = 1.0/sp.w;
        float ca = cos(rnd*6.2831), sa = sin(rnd*6.2831);
        mat2 R = mat2(ca,sa,-sa,ca);
        for(int i=0;i<8;i++){
          float f = (float(i)+0.5)/8.0, a = float(i)*2.39996;
          vec2 o = R*vec2(cos(a),sin(a))*sqrt(f)*2.2*tx;
          s += step(z - bias, texture(map, uv+o).r);
        }
        return s/8.0;
      }
      float shadowRoom(vec3 P, vec3 N, float rnd){
        vec4 c = uSM3 * vec4(P + N*uSP[3].z, 1.0);
        if(c.w <= 0.0) return 1.0;
        vec2 uv = c.xy/c.w*0.5+0.5;
        if(any(lessThan(uv, vec2(0.002))) || any(greaterThan(uv, vec2(0.998)))) return 1.0;
        float z = c.w/uSP[3].y, bias = uSP[3].z*0.8/uSP[3].y, s = 0.0;
        float ca = cos(rnd*6.2831), sa = sin(rnd*6.2831); mat2 R = mat2(ca,sa,-sa,ca);
        for(int i=0;i<10;i++){
          float f = (float(i)+0.5)/10.0, a = float(i)*2.39996;
          vec2 o = R*vec2(cos(a),sin(a))*sqrt(f)*uSP[3].x;
          s += step(z - bias, texture(tS3, uv+o).r);
        }
        return s/10.0;
      }
      vec3 ambientIrr(vec3 N){
        // the night room: warm ceiling and lamp-side wall, cool window, dim elsewhere
        vec3 L = normalize(lampPos);
        vec3 c = mix(vec3(0.020,0.013,0.010), vec3(0.075,0.060,0.052), N.y*0.5+0.5);
        c += vec3(0.20,0.11,0.045) * pow(sat(dot(N, L)*0.5+0.5), 3.0);
        c += vec3(0.016,0.030,0.055) * pow(sat(dot(N, uWindowDir)*0.5+0.5), 2.0)*1.4;
        return c;
      }
      void main(){
        vec4 E = texture(tE, vUv);
        float d = texture(tD, vUv).r;
        vec3 rd = worldRay(vUv);
        if(d <= 0.0){ oC = vec4(veil >= 1.0 ? nightSky(rd) : mix(texture(env, rd).rgb, nightSky(rd), veil), 1.0); return; }
        float flag = floor(E.a + 0.5);
        vec3 P = uCamPos + rd*d;
        vec3 col;
        if(flag == 1.0 || flag == 6.0){
          col = E.rgb;
        } else {
          vec4 A = texture(tA, vUv), Nm = texture(tN, vUv);
          vec3 N = normalize(Nm.xyz), V = -rd;
          float rough = A.a, metal = Nm.a;
          vec3 alb = A.rgb;
          vec3 Lv = lampPos - P; float dl = length(Lv); vec3 L = Lv/dl;
          float atten = lampI * (640000.0*640000.0) / (dl*dl + 90000.0*90000.0);
          float rnd = hash12(gl_FragCoord.xy + uSeed*61.7);
          float sh = 1.0;
          if(uShadowMode < 0.999){
            float s = shadowOrtho(tS0, uSM0, uSP[0], P, N, rnd);
            if(s < 0.0) s = shadowOrtho(tS1, uSM1, uSP[1], P, N, rnd);
            if(s < 0.0) s = shadowOrtho(tS2, uSM2, uSP[2], P, N, rnd);
            sh = s < 0.0 ? 1.0 : s;
          }
          if(uShadowMode > 0.001) sh = mix(sh, shadowRoom(P, N, rnd), uShadowMode);
          float ao = mix(1.0, texture(tAO, vUv).r, uAOK);
          vec3 sun = lampCol*atten*3.4;
          // linen drum shade: bright above and below, softer sideways
          if(flag == 3.0) sun *= 0.45 + 0.85*smoothstep(0.30, 0.80, abs(L.y));
          col = brdf(N, V, L, alb, rough, metal) * sun * sh;
          // rainy-window fill
          col += brdf(N, V, uWindowDir, alb, max(rough,0.25), metal) * vec3(0.10,0.17,0.30) * 0.5 * ao;
          col += alb*(1.0-metal) * ambientIrr(N) * ao * ambient * 2.4;
          // image based specular from the room
          vec3 R = reflect(-V, N);
          float NoV = sat(dot(N,V));
          vec3 f0 = mix(vec3(0.043), alb, metal);
          vec3 F = f0 + (max(vec3(1.0-rough), f0) - f0)*pow(1.0-NoV, 5.0);
          float so = sat(pow(NoV + ao, 2.0) - 1.0 + ao);
          float horizon = sat(1.0 + 1.6*R.y);
          col += envAt(R, rough*7.5) * F * so * mix(0.25, 1.0, horizon) * ambient;
          if(flag == 4.0){ // thin cloth and lint: light comes through
            col += alb * sun * sat(dot(-N, L)) * 0.11 * mix(0.4,1.0,sh);
          } else if(flag == 5.0){
            col += alb*vec3(1.0,0.45,0.3)*sun*pow(sat(dot(-V,L)),3.0)*0.08;
          } else if(flag == 2.0){ // vinyl is faintly translucent: a warm glow against the lamp
            col += vec3(0.020,0.006,0.002) * atten * pow(sat(dot(-V, L)), 6.0) * (1.0 - NoV) * sh;
          }
          col += E.rgb;
        }
        // aerial perspective through the room's dusty air
        if(flag != 3.0 && flag != 6.0 && fog.z > 0.0){
          float fd = min(d, fog.y);
          float hf = exp(-max(0.5*(P.y + uCamPos.y), 0.0)/9000.0);
          float f = (1.0 - exp(-fd*fog.x*hf)) * fog.z;
          float toward = pow(sat(dot(rd, normalize(lampPos - uCamPos))*0.5+0.5), 5.0);
          vec3 fc = mix(vec3(0.014,0.017,0.027), vec3(0.17,0.085,0.030), toward) * lampI;
          col = mix(col, fc, f);
        }
        if(veil > 0.0){
          // far things dissolve into that sky; so does anything that climbs high
          float room = (flag == 3.0 || flag == 6.0) ? smoothstep(120000.0, 420000.0, length(P.xz - uCamPos.xz)) : 0.0;
          // things standing above the record's horizon vanish sooner than the deck below it
          if(flag == 3.0 || flag == 6.0) room = max(room, smoothstep(50000.0, 140000.0, length(P.xz - uCamPos.xz))*smoothstep(1500.0, 9000.0, P.y));
          float high = smoothstep(500.0, 4600.0, P.y)*0.99*uHigh;
          float k = max(room*((flag == 6.0) ? 0.93 : 1.0), high*((flag == 3.0) ? 1.015 : 1.0))*veil;
          if(k > 0.0){
            vec3 sky = nightSky(rd);
            col = mix(col, sky, k) ;
          }
        }
        oC = vec4(max(col, vec3(0.0)), 1.0);
      }`, {
      tA: { value: null }, tN: { value: null }, tE: { value: null }, tD: { value: null }, tAO: { value: null }, veil: U_.veil, uHigh: U_.high,
      ...shadowU, ...this.cam, env: U_.env, lampPos: U_.lampPos, lampCol: U_.lampCol, lampI: U_.lampI,
      ambient: U_.ambient, fog: U_.fog, uWindowDir: U_.windowDir, envSky: U_.envSky, uAOK: { value: 1 },
    });

    // ----------------------------------------------------- screen-space reflections
    this.ssrMat = FSQ.material(/* glsl */`
      uniform sampler2D tA, tN, tE, tD, tC; uniform samplerCube env, envSky; uniform float uSeed, ambient, veil;
      ${RAY}
      ${GLSL_COMMON}
      void main(){
        vec3 base = texture(tC, vUv).rgb;
        oC = vec4(base, 1.0);
        float d = texture(tD, vUv).r;
        if(d <= 0.0 || (veil > 0.0 && d > 90000.0)) return;
        vec4 E = texture(tE, vUv); float flag = floor(E.a+0.5);
        if(flag == 1.0 || flag == 4.0 || flag == 5.0 || flag == 6.0) return;
        vec4 A = texture(tA, vUv); float rough = A.a;
        if(rough > 0.34) return;
        vec4 Nm = texture(tN, vUv);
        vec3 Nw = normalize(Nm.xyz);
        vec3 N = transpose(uCamRot)*Nw, V = viewRay(vUv), P = V*d;
        vec3 R = reflect(V, N);
        float j = hash12(gl_FragCoord.xy*1.31 + uSeed*17.3);
        vec3 rv = vec3(hash12(gl_FragCoord.xy+uSeed*3.1), hash12(gl_FragCoord.yx+uSeed*5.7), hash12(gl_FragCoord.xy*0.7+uSeed*9.3))-0.5;
        R = normalize(R + rv*rough*rough*1.0);
        if(dot(R,N) < 0.02) return;
        float stepLen = max(d*0.006, 0.12);
        float t = stepLen*(0.5+j), prevT = 0.0; vec2 hit = vec2(-1.0);
        for(int i=0;i<44;i++){
          vec3 Q = P + R*t;
          if(Q.z > -0.05) break;
          vec2 q = vec2(Q.x/-Q.z*uProj.x - uProj.z, Q.y/-Q.z*uProj.y - uProj.w)*0.5+0.5;
          if(q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0) break;
          float sd = texture(tD, q).r;
          float diff = length(Q) - sd;
          if(sd > 0.0 && diff > d*0.0004 && diff < max(stepLen*3.0, (t-prevT)*1.6)){
            float a = prevT, b = t;
            for(int k=0;k<5;k++){ float m = 0.5*(a+b); vec3 M = P+R*m;
              vec2 mq = vec2(M.x/-M.z*uProj.x - uProj.z, M.y/-M.z*uProj.y - uProj.w)*0.5+0.5;
              if(length(M) > texture(tD,mq).r) b = m; else a = m; q = mq; }
            hit = q; break;
          }
          prevT = t; stepLen *= 1.13; t += stepLen;
        }
        if(hit.x < 0.0) return;
        float edge = smoothstep(0.0,0.07,hit.x)*smoothstep(1.0,0.93,hit.x)*smoothstep(0.0,0.07,hit.y)*smoothstep(1.0,0.93,hit.y);
        float NoV = sat(dot(N,-V));
        float metal = Nm.a;
        vec3 f0 = mix(vec3(0.043), A.rgb, metal);
        vec3 F = f0 + (max(vec3(1.0-rough), f0) - f0)*pow(1.0-NoV, 5.0);
        float w = edge * (1.0 - smoothstep(0.22, 0.34, rough));
        vec3 Rw = uCamRot*R;
        vec3 envC = mix(textureLod(env, Rw, rough*7.5).rgb, textureLod(envSky, Rw, rough*7.5).rgb*1.7, veil) * mix(0.25,1.0,sat(1.0+1.6*Rw.y)) * ambient;
        vec3 hc = min(texture(tC, hit).rgb, vec3(12.0));
        oC = vec4(max(base + F*(hc - envC)*w, vec3(0.0)), 1.0);
      }`, { tA: { value: null }, tN: { value: null }, tE: { value: null }, tD: { value: null }, tC: { value: null }, env: U_.env, envSky: U_.envSky, veil: U_.veil, uSeed: shadowU.uSeed, ambient: U_.ambient, ...this.cam });

    // ----------------------------------------------------------------- accumulate
    this.accMat = FSQ.material(/* glsl */`
      uniform sampler2D tC; uniform float uW;
      void main(){ vec3 c = texture(tC, vUv).rgb; if(any(isnan(c))) c = vec3(0.0); oC = vec4(min(c, vec3(60.0))*uW, uW); }`,
    { tC: { value: null }, uW: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });

    // ----------------------------------------------------------------------- bloom
    this.downMat = FSQ.material(/* glsl */`
      uniform sampler2D tC; uniform vec2 uTexel; uniform float uPre;
      vec3 s(vec2 o){ return texture(tC, vUv + o*uTexel).rgb; }
      vec3 pre(vec3 c){ if(uPre < 0.5) return c; float l = max(c.r,max(c.g,c.b)); float k = clamp(l-0.55,0.0,1.0); float soft = k*k*0.5; float w = max(soft, l-1.05)/max(l,1e-4); return c*w/(1.0+l*0.04); }
      void main(){
        vec3 a=s(vec2(-2,-2)), b=s(vec2(0,-2)), c=s(vec2(2,-2)), d=s(vec2(-2,0)), e=s(vec2(0,0)), f=s(vec2(2,0)),
             g=s(vec2(-2,2)), h=s(vec2(0,2)), i=s(vec2(2,2)), j=s(vec2(-1,-1)), k=s(vec2(1,-1)), l=s(vec2(-1,1)), m=s(vec2(1,1));
        vec3 o = (j+k+l+m)*0.125 + (a+b+d+e)*0.03125 + (b+c+e+f)*0.03125 + (d+e+g+h)*0.03125 + (e+f+h+i)*0.03125;
        oC = vec4(pre(o), 1.0);
      }`, { tC: { value: null }, uTexel: { value: new THREE.Vector2() }, uPre: { value: 0 } });
    this.upMat = FSQ.material(/* glsl */`
      uniform sampler2D tC; uniform vec2 uTexel; uniform float uW;
      void main(){
        vec3 s = vec3(0.0);
        for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ float w = (2.0-abs(float(x)))*(2.0-abs(float(y))); s += texture(tC, vUv+vec2(x,y)*uTexel).rgb*w; }
        oC = vec4(s/16.0*uW, 1.0);
      }`, { tC: { value: null }, uTexel: { value: new THREE.Vector2() }, uW: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });

    // ----------------------------------------------------------------------- final
    this.finalMat = FSQ.material(/* glsl */`
      uniform sampler2D tC, tB, tText; uniform float exposure, uGrainSeed, uBloom, uHasText; uniform vec2 uTexel, uOut;
      ${GLSL_COMMON}
      vec3 agxContrast(vec3 x){ vec3 x2=x*x, x4=x2*x2;
        return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
      vec3 agx(vec3 v){
        const mat3 m = mat3(0.842479062253094,0.0423282422610123,0.0423756549057051, 0.0784335999999992,0.878468636469772,0.0784336, 0.0792237451477643,0.0791661274605434,0.879142973793104);
        v = m*v; v = clamp(log2(max(v,vec3(1e-9))), -12.47393, 4.026069); v = (v+12.47393)/16.5;
        v = agxContrast(v);
        // "punchy" look
        float luma = dot(v, vec3(0.2126,0.7152,0.0722));
        v = pow(max(v,vec3(0.0)), vec3(1.22));
        float l2 = dot(v, vec3(0.2126,0.7152,0.0722));
        v = l2 + 1.28*(v - l2);
        const mat3 mi = mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438, -0.0980208811401368,1.15190312639708,-0.0980434501171241, -0.0990297440797205,-0.0989611768448433,1.15107367264116);
        return clamp(mi*v, 0.0, 1.0);
      }
      void main(){
        vec3 c = vec3(0.0); float ws = 0.0;
        // tent resample from the supersampled buffer
        for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
          float w = (x==0?2.0:1.0)*(y==0?2.0:1.0);
          vec2 q = vUv + vec2(x,y)*uTexel;
          vec3 s = texture(tC, q).rgb;
          s = s/(1.0+dot(s,vec3(0.2126,0.7152,0.0722))*0.18);      // karis-style: no firefly ringing
          c += s*w; ws += w;
        }
        c /= ws; c = c/max(1.0 - dot(c,vec3(0.2126,0.7152,0.0722))*0.18, 0.05);
        c += texture(tB, vUv).rgb * uBloom;
        c *= exposure;
        vec2 p = vUv - 0.5; p.x *= uOut.x/uOut.y;
        c *= 1.0 - 0.28*smoothstep(0.35, 1.15, length(p));
        vec3 o = agx(c);
        // fine film grain, seeded by the frame
        vec2 gp = floor(vUv*uOut);
        float g = hash12(gp + vec2(uGrainSeed*113.7, uGrainSeed*71.3)) + hash12(gp*1.37 + vec2(uGrainSeed*19.1, 7.0)) - 1.0;
        float lum = dot(o, vec3(0.333));
        o += g * 0.024 * (1.0 - lum*0.7);
        if(uHasText > 0.5){ vec4 t = texture(tText, vUv); o = mix(o, t.rgb/max(t.a,1e-4), t.a); }
        oC = vec4(clamp(o,0.0,1.0), 1.0);
      }`, { tC: { value: null }, tB: { value: null }, tText: { value: null }, uHasText: { value: 0 }, exposure: U_.exposure, uGrainSeed: { value: 0 }, uBloom: { value: 0.1 }, uTexel: { value: new THREE.Vector2() }, uOut: { value: new THREE.Vector2() } });

    // ------------------------------------------------------------ temporal AA (live)
    this.taaMat = FSQ.material(/* glsl */`
      uniform sampler2D tC, tH, tD; uniform mat4 uPrevVP; uniform vec2 uTexel; uniform float uBlend; uniform vec2 uJit;
      ${RAY}
      void main(){
        vec3 c = texture(tC, vUv).rgb;
        vec3 mn = c, mx = c;
        for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ vec3 s = texture(tC, vUv+vec2(x,y)*uTexel).rgb; mn = min(mn,s); mx = max(mx,s); }
        float d = texture(tD, vUv).r;
        vec3 P = uCamPos + worldRay(vUv)*(d <= 0.0 ? 1e7 : d);
        vec4 q = uPrevVP * vec4(P, 1.0);
        vec2 h = q.xy/q.w*0.5+0.5;
        float a = uBlend;
        if(q.w <= 0.0 || h.x<0.0||h.x>1.0||h.y<0.0||h.y>1.0) a = 1.0;
        vec3 hc = clamp(texture(tH, h).rgb, mn, mx);
        oC = vec4(mix(hc, c, a), 1.0);
      }`, { tC: { value: null }, tH: { value: null }, tD: { value: null }, uPrevVP: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() }, uBlend: { value: 0.12 }, uJit: { value: new THREE.Vector2() }, ...this.cam });
  }

  // ------------------------------------------------------------------- shadows
  _shadowPass(world, cam, o) {
    const r = this.r;
    const casters = world.casters;
    const swapped = [];
    for (const m of world.gMeshes) {
      if (!m.visible) continue;
      if (casters.has(m)) { swapped.push([m, m.material]); m.material = m.material.userData.shadow; }
      else { swapped.push([m, null]); m.visible = false; }
    }
    const lampDir = SHARED.uLamp.value.clone().normalize();
    r.setClearColor(0xffffff, 1);
    const SP = this.shadowU.uSP.value;
    if (o.cityShadows) {
      const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
      const tanY = Math.tan((cam.fov * Math.PI) / 360), tanX = tanY * cam.aspect;
      const d0 = o.shadowStart;
      const splits = [d0, d0 + 90, d0 + 480, d0 + 3400];
      const mats = ['uSM0', 'uSM1', 'uSM2'];
      const up = Math.abs(lampDir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(up, lampDir).normalize();
      const upL = new THREE.Vector3().crossVectors(lampDir, right).normalize();
      for (let c = 0; c < 3; c++) {
        const a = Math.max(0.5, c === 0 ? d0 * 0.4 : splits[c] * 0.85), b = splits[c + 1];
        const mid = (a + b) / 2;
        const radius = Math.hypot((b - a) / 2, b * Math.hypot(tanX, tanY) * 0.82);
        const center = cam.position.clone().addScaledVector(dir, mid);
        const texel = (2 * radius) / this.shadowSize;
        const cx = Math.round(center.dot(right) / texel) * texel, cy = Math.round(center.dot(upL) / texel) * texel, cz = center.dot(lampDir);
        const snapped = right.clone().multiplyScalar(cx).addScaledVector(upL, cy).addScaledVector(lampDir, cz);
        const back = radius + 3500, far = back + radius + 400;
        const sc = this.shadowCam;
        sc.left = -radius; sc.right = radius; sc.top = radius; sc.bottom = -radius; sc.near = 1; sc.far = far;
        sc.position.copy(snapped).addScaledVector(lampDir, back);
        sc.up.copy(upL);
        sc.lookAt(snapped);
        sc.updateMatrixWorld(); sc.updateProjectionMatrix();
        SHADOW_RANGE.value = far;
        this.shadowU[mats[c]].value.copy(sc.matrixWorldInverse);
        SP[c].set(radius, far, texel, this.shadowSize);
        r.setRenderTarget(this.shadowRT[c]);
        r.clear();
        r.render(world.gScene, sc);
        this.shadowU['tS' + c].value = this.shadowRT[c].texture;
      }
    }
    if (o.roomShadows) {
      const rc = this.roomCam;
      const target = o.roomCenter;
      rc.position.copy(SHARED.uLamp.value);
      const dist = rc.position.distanceTo(target);
      rc.fov = (2 * Math.atan(o.roomRadius / dist) * 180) / Math.PI;
      rc.near = dist * 0.12; rc.far = dist * 3;
      rc.lookAt(target); rc.updateMatrixWorld(); rc.updateProjectionMatrix();
      SHADOW_RANGE.value = rc.far;
      this.shadowU.uSM3.value.multiplyMatrices(rc.projectionMatrix, rc.matrixWorldInverse);
      // jitter radius = apparent size of the shade seen from a receiver
      SP[3].set(o.roomSoft, rc.far, dist * 0.0022, this.shadowSize);
      r.setRenderTarget(this.shadowRT[3]);
      r.clear();
      r.render(world.gScene, rc);
      this.shadowU.tS3.value = this.shadowRT[3].texture;
    }
    for (const [m, mat] of swapped) { if (mat) m.material = mat; else m.visible = true; }
  }

  _setCam(cam) {
    const e = cam.projectionMatrix.elements;
    this.cam.uCamPos.value.setFromMatrixPosition(cam.matrixWorld);
    this.cam.uCamRot.value.setFromMatrix4(cam.matrixWorld);
    this.cam.uProj.value.set(e[0], e[5], e[8], e[9]);
  }

  // Render one jittered sample of the world into this.hdr2 (lit, reflected, with
  // transparent effects). world = { gScene, gMeshes, casters, lightScene, fwdScene }
  renderSample(world, cam, o) {
    const r = this.r;
    r.autoClear = false;
    this.shadowU.uSeed.value = o.seed;
    this._shadowPass(world, cam, o);
    this.shadowU.uShadowMode.value = o.shadowMode;
    this._setCam(cam);
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.gbuf);
    r.clear();
    r.render(world.gScene, cam);
    const [tA, tN, tE, tD] = this.gbuf.textures;
    // AO
    const ao = this.aoMat.uniforms;
    ao.tN.value = tN; ao.tD.value = tD; ao.uSeed.value = o.seed;
    FSQ.run(r, this.aoMat, this.ao);
    this.aoBlurMat.uniforms.tA.value = this.ao.texture;
    this.aoBlurMat.uniforms.tD.value = tD;
    this.aoBlurMat.uniforms.uTexel.value.set(1 / this.ao.width, 1 / this.ao.height);
    FSQ.run(r, this.aoBlurMat, this.aoBlur);
    // lighting
    const lu = this.litMat.uniforms;
    lu.tA.value = tA; lu.tN.value = tN; lu.tE.value = tE; lu.tD.value = tD; lu.tAO.value = this.aoBlur.texture;
    lu.uAOK.value = o.aoAmount;
    FSQ.run(r, this.litMat, this.hdr);
    // lanterns and windows as real lights
    if (world.lightMats) {
      for (const m of world.lightMats) {
        m.uniforms.tA.value = tA; m.uniforms.tN.value = tN; m.uniforms.tD.value = tD; m.uniforms.tE.value = tE;
        m.uniforms.uRes.value.set(this.size.x, this.size.y);
        m.uniforms.uCamPos.value.copy(this.cam.uCamPos.value);
        m.uniforms.uCamRot.value.copy(this.cam.uCamRot.value);
        m.uniforms.uProj.value.copy(this.cam.uProj.value);
      }
      r.setRenderTarget(this.hdr);
      r.render(world.lightScene, cam);
    }
    // reflections
    const su = this.ssrMat.uniforms;
    su.tA.value = tA; su.tN.value = tN; su.tE.value = tE; su.tD.value = tD; su.tC.value = this.hdr.texture;
    FSQ.run(r, this.ssrMat, this.hdr2);
    // glows, motes, sparks, steam
    for (const m of world.fwdMats) {
      m.uniforms.tD.value = tD;
      m.uniforms.uRes.value.set(this.size.x, this.size.y);
    }
    r.setRenderTarget(this.hdr2);
    r.render(world.fwdScene, cam);
  }

  clearAcc() { this.r.setRenderTarget(this.acc); this.r.setClearColor(0x000000, 0); this.r.clear(); }
  accumulate(weight, src) {
    this.accMat.uniforms.tC.value = (src || this.hdr2).texture;
    this.accMat.uniforms.uW.value = weight;
    FSQ.run(this.r, this.accMat, this.acc);
  }

  // temporal AA for the live page
  taa(cam, prevVP, blend, src) {
    const u = this.taaMat.uniforms;
    u.tC.value = (src || this.hdr2).texture; u.tH.value = this.hist0.texture; u.tD.value = this.gbuf.textures[3];
    u.uPrevVP.value.copy(prevVP); u.uTexel.value.set(1 / this.size.x, 1 / this.size.y); u.uBlend.value = blend;
    FSQ.run(this.r, this.taaMat, this.hist1);
    const t = this.hist0; this.hist0 = this.hist1; this.hist1 = t;
    return this.hist0;
  }

  present(srcRT, o, textTex) {
    const r = this.r;
    let src = srcRT.texture, w = this.size.x, h = this.size.y;
    for (let i = 0; i < this.bloom.length; i++) {
      this.downMat.uniforms.tC.value = src;
      this.downMat.uniforms.uTexel.value.set(1 / w, 1 / h);
      this.downMat.uniforms.uPre.value = i === 0 ? 1 : 0;
      FSQ.run(r, this.downMat, this.bloom[i]);
      src = this.bloom[i].texture; w = this.bloom[i].width; h = this.bloom[i].height;
    }
    for (let i = this.bloom.length - 1; i > 0; i--) {
      this.upMat.uniforms.tC.value = this.bloom[i].texture;
      this.upMat.uniforms.uTexel.value.set(1 / this.bloom[i].width, 1 / this.bloom[i].height);
      this.upMat.uniforms.uW.value = 0.8;
      FSQ.run(r, this.upMat, this.bloom[i - 1]);
    }
    const u = this.finalMat.uniforms;
    u.tC.value = srcRT.texture; u.tB.value = this.bloom[0].texture;
    u.tText.value = textTex; u.uHasText.value = textTex ? 1 : 0;
    u.uGrainSeed.value = o.grainSeed; u.uBloom.value = o.bloom;
    const out = r.getDrawingBufferSize(new THREE.Vector2());
    u.uOut.value.copy(out);
    const ss = this.size.x / out.x;
    u.uTexel.value.set((ss > 1.05 ? 0.5 * ss : 0.0) / this.size.x, (ss > 1.05 ? 0.5 * ss : 0.0) / this.size.y);
    FSQ.run(r, this.finalMat, null);
  }

  // The citizens' sky as a cube map, for their reflections.
  captureSky() {
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { lampPos: SHARED.uLamp, uWindowDir: this.u.windowDir },
      vertexShader: 'out vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }',
      fragmentShader: `precision highp float; in vec3 vDir; uniform vec3 lampPos; layout(location=0) out vec4 oC;
        ${GLSL_COMMON}
        ${NIGHT_SKY}
        void main(){
          vec3 d = normalize(vDir);
          vec3 c = nightSkyL(d, normalize(lampPos), 0.0);
          // lantern-lit dust drifting high overhead, and the cold glow of the window
          float band = fbm(vec2(atan(d.z, d.x)*6.0, d.y*14.0) + fbm(d.xz*9.0)*1.8);
          float fine = fbm(vec2(atan(d.z, d.x)*31.0, d.y*70.0));
          c += smoothstep(0.46, 0.74, band)*(0.4 + 1.2*fine)*smoothstep(0.05, 0.35, d.y)*mix(vec3(0.014,0.024,0.050), vec3(0.075,0.038,0.014), sat(dot(d, normalize(lampPos))*0.5+0.5))*3.2;
          c += vec3(0.030,0.060,0.120)*pow(max(dot(d, uWindowDir), 0.0), 20.0);
          oC = vec4(d.y < 0.0 ? c*mix(1.0, 0.25, sat(-d.y*4.0)) : c, 1.0);
        }`,
      side: THREE.BackSide, depthTest: false, depthWrite: false,
    });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(100, 100, 100), mat));
    const cc = new THREE.CubeCamera(1, 500, this.sky);
    cc.update(this.r, scene);
  }

  // Capture the room around a point into the environment cube map.
  captureEnv(world, position, faceSize) {
    const r = this.r;
    const keep = this.size.clone();
    this.setSize(faceSize, faceSize);
    const cc = new THREE.CubeCamera(1000, 3e7, this.env);
    cc.position.copy(position);
    cc.coordinateSystem = r.coordinateSystem;
    cc.updateCoordinateSystem();
    cc.updateMatrixWorld(true);
    const blit = FSQ.material('uniform sampler2D tC; void main(){ oC = vec4(min(texture(tC, vUv).rgb, vec3(40.0)), 1.0); }', { tC: { value: null } });
    const fog = this.u.fog.value.z, veil = this.u.veil.value;
    this.u.fog.value.z = 0;
    this.u.veil.value = 0;
    // the cube is read while it is being written: bind a black one for the capture
    const black = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; }));
    black.needsUpdate = true;
    this.u.env.value = black;
    this.env.texture.generateMipmaps = false;
    for (let f = 0; f < 6; f++) {
      const cam = cc.children[f];
      cam.updateMatrixWorld(true);
      this.renderSample(world, cam, { seed: f, cityShadows: false, roomShadows: true, shadowMode: 1, aoAmount: 0.8, roomCenter: world.roomCenter, roomRadius: world.roomRadius, roomSoft: 0.006 });
      blit.uniforms.tC.value = this.hdr2.texture;
      if (f === 5) this.env.texture.generateMipmaps = true;
      FSQ.run(r, blit, this.env, f);
    }
    this.u.env.value = this.env.texture;
    this.u.fog.value.z = fog;
    this.u.veil.value = veil;
    this.setSize(keep.x, keep.y);
  }
}
