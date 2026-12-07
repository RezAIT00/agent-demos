// ============================================================================
// The record's surface.
//  - near field: the canyons as TRUE geometry of the cut (walls = waveform)
//  - far field: an analytic groove shader over the whole 300 km disc
// ============================================================================
const Surface = (() => {
  const SEG = 256;                         // metres per segment along the groove

  const vinylVert = /* glsl */`
    attribute vec4 aS;                     // s, c, zone, ambient occlusion
    uniform vec4 uContact;                 // s, c, y, amount
    uniform float uR0;
    varying vec3 vW, vN, vT;
    varying vec4 vS;
    varying float vY;
    void main(){
      vec3 p = position, n = normal;
      vS = aS; vY = p.y;
      // elastic dimple: the wall gives under the tip and springs back behind it
      float ds = aS.x - uContact.x;
      if(uContact.w > 0.0 && (aS.z == 1.0 || aS.z == 2.0) && abs(ds) < 60.0 && abs(aS.y - uContact.y) < 30.0){
        float dy = p.y - uContact.z;
        float dimple = exp(-(ds*ds)/22.0 - dy*dy/12.0);
        float tail = ds < 0.0 ? 0.28*exp(ds/16.0 - dy*dy/10.0) : 0.0;
        p -= n * (dimple + tail*(1.0 - dimple)) * 0.9 * uContact.w;
      }
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vW = wp.xyz;
      vN = mat3(modelMatrix) * n;
      float a = aS.x / uR0;
      vT = mat3(modelMatrix) * vec3(cos(a), 0.0, -sin(a));
      gl_Position = projectionMatrix * viewMatrix * wp;
      #ifdef SHADOW_PASS
      vW = (viewMatrix * wp).xyz;
      #endif
    }`;

  const vinylFrag = /* glsl */`
    uniform vec4 uContact;
    uniform float uEdgeS, uR0;
    varying vec3 vW, vN, vT;
    varying vec4 vS;
    varying float vY;
    ${GLSL_COMMON}
    ${GBUF_OUT}
    // settled grains: at most one per cell, small, ragged, never square
    float grains(vec2 p, float share, float footprint){
      vec2 id = floor(p);
      vec3 h = hash32(id + 17.0);
      if(h.x < 1.0 - share) return 0.0;
      vec2 f = fract(p) - 0.5 - (h.yz - 0.5)*0.35;
      float rad = 0.09 + 0.22*h.z*h.z;
      float d = length(f*vec2(1.0, 1.0 + h.y*0.7))*(1.0 + 0.9*(vnoise(p*9.0) - 0.5));
      return smoothstep(rad + footprint, rad*0.55 - footprint, d);
    }
    void main(){
      vec3 N = normalize(vN);
      vec3 T = normalize(vT);
      float s = vS.x, c = vS.y, zone = vS.z;
      float y = vY;
      float fp = max(length(fwidth(vW)), 1e-4);
      float k1 = sat(1.0 - fp*0.7), k4 = sat(1.0 - fp*2.6), kf = sat(1.0 - fp*9.0);
      vec3 alb = vec3(0.0062, 0.0057, 0.0057);
      float rough;
      float heat = 0.0;
      vec3 Up = vec3(0.0,1.0,0.0);
      vec3 S = normalize(cross(N, T));                   // across the surface
      float tiltS = 0.0, tiltT = 0.0;
      if(zone == 0.0){                                    // ---- the lands
        float big = fbm(vec2(s, c)*0.016);
        float mid = vnoise(vec2(s*0.11, c*0.19));
        rough = 0.135 + 0.17*smoothstep(0.38, 0.72, big) + 0.06*(mid-0.5)*k1;
        // stress marks and flow lines frozen in at pressing
        float fl = vnoise(vec2(s*0.045 + c*0.35, c*1.7 - s*0.02));
        float fl2 = vnoise(vec2(c*0.07 - s*0.6, s*0.9 + c*0.05));
        tiltS += (fl - 0.5)*0.045*k4 + (vnoise(vec2(s,c)*0.8)-0.5)*0.035*k1;
        tiltT += (fl2 - 0.5)*0.03*kf + (vnoise(vec2(s,c)*0.8+31.0)-0.5)*0.035*k1;
        // hairline scratches
        vec2 cell = floor(vec2(s, c)/9.0);
        vec3 h = hash32(cell);
        if(h.x > 0.55){
          vec2 q = vec2(s, c)/9.0 - cell - 0.5;
          float ang = h.y*6.28; vec2 d = vec2(cos(ang), sin(ang));
          float along = dot(q,d), across = dot(q, vec2(-d.y,d.x)) - (h.z-0.5)*0.4;
          float line = smoothstep(0.012, 0.0, abs(across)) * smoothstep(0.45, 0.25, abs(along)) * kf;
          rough = mix(rough, 0.34, line); alb += 0.012*line;
        }
        // settled dust, thicker in broad drifts
        float drift = smoothstep(0.55, 0.8, fbm(vec2(s*0.05 + 40.0, c*0.09)));
        float speck = grains(vec2(s,c)*2.2, 0.035 + drift*0.10, fp*1.1) * kf;
        alb = mix(alb, vec3(0.16,0.14,0.115), speck);
        alb += vec3(0.007,0.006,0.005)*drift;
        rough = mix(rough, 0.55, max(speck, drift*0.35));
      } else if(zone < 2.5){                              // ---- the walls
        float depth = sat(-y/28.0);
        float polish = exp(-pow((y + 14.0)/6.0, 2.0));    // where the tip has run for decades
        float streak = vnoise(vec2(s*0.006, y*1.25 + zone*40.0));
        float streak2 = vnoise(vec2(s*0.03, y*4.6 + zone*13.0));
        rough = 0.15 - 0.085*polish + 0.09*(streak-0.5) + 0.05*(streak2-0.5)*k4;
        tiltS += (streak2 - 0.5)*0.05*kf*(0.4+polish) + (streak-0.5)*0.015*k1;
        tiltT += (vnoise(vec2(s*0.35, y*0.35 + zone*7.0)) - 0.5)*0.022*k1;
        // chisel striations: they run with the cut, so they bend exactly as the song does
        float f = sat((1.0 - vS.w)/0.62);
        float fa = f*26.0, fwa = fwidth(fa);
        float line = smoothstep(0.10 + fwa, 0.0, abs(fract(fa) - 0.5))*step(0.5, hash11(floor(fa) + zone*7.0))*sat(1.5 - fwa*3.0);
        alb += vec3(0.016,0.0128,0.0098)*line; rough = mix(rough, 0.24, line*0.65);
        tiltS += (fract(fa) - 0.5)*line*0.10;
        // old scars from past plays, worn smooth
        float cellS = floor(s/140.0);
        vec3 h = hash32(vec2(cellS, zone*3.0 + floor(c/90.0)));
        if(h.x > 0.5){
          float x = s - (cellS + 0.2 + 0.6*h.y)*140.0;
          float yy = -6.0 - 16.0*h.z + x*(h.y-0.5)*0.16 + 0.8*sin(x*0.09);
          float len = 14.0 + 36.0*h.z;
          float g = (y - yy)/0.55;
          float m = exp(-g*g) * smoothstep(len, len*0.4, abs(x)) * k1;
          tiltS += -g*m*0.5; rough = mix(rough, 0.24, m*0.8); alb += 0.004*m;
        }
        // the rim: a faint horn thrown up by the cutting chisel, scuffed grey
        float rim = smoothstep(-1.6, -0.1, y);
        rough = mix(rough, 0.26, rim*0.6); alb += 0.006*rim;
        float speck = grains(vec2(s, y)*2.6 + zone*91.0, 0.025 + 0.07*depth*depth, fp*1.3) * kf;
        alb = mix(alb, vec3(0.18,0.16,0.13), speck); rough = mix(rough, 0.6, speck);
      } else {                                            // ---- the groove bottom, where dust gathers
        float d = fbm(vec2(s*0.12, c*0.6));
        rough = 0.22 + 0.45*smoothstep(0.45, 0.75, d);
        alb += vec3(0.02,0.017,0.013)*smoothstep(0.5, 0.8, d);
        float speck = grains(vec2(s,c)*1.7, 0.16, fp*0.9) * kf;
        alb = mix(alb, vec3(0.15,0.13,0.1), speck);
      }
      // the contact patch itself: pressed mirror-flat, with a stressed halo
      if(uContact.w > 0.0 && zone > 0.5 && zone < 2.5 && abs(c - uContact.y) < 30.0){
        float ds = s - uContact.x, dy = y - uContact.z;
        float e = exp(-(ds*ds)/22.0 - dy*dy/12.0);
        tiltT += ds/22.0*2.0*e*1.1*uContact.w;
        tiltS += dy/12.0*2.0*e*0.9*uContact.w;
        float tail = ds < 0.0 ? exp(ds/16.0 - dy*dy/10.0) : 0.0;
        rough = mix(rough, 0.045, max(e, tail*0.6)*uContact.w);
        // friction warms the patch; the glow trails off as the vinyl recovers
        float wide = exp(-(ds*ds)/50.0 - dy*dy/26.0);
        heat = (wide*0.9 + tail*0.22*(0.7 + 0.3*sin(ds*1.7)))*uContact.w;
      }
      N = normalize(N + S*tiltS + T*tiltT);
      rough = clamp(rough, 0.045, 0.9);
      // The polished walls mirror the lights across the canyon: the rope of tiny
      // lamps on the far rail and the lanterns on its posts (every 11 m). Traced
      // analytically off the true wall normal, so every ripple of the cut shows.
      vec3 emis = vec3(0.0);
      if(zone > 0.5 && zone < 2.5 && y < -0.5){
        float side = zone < 1.5 ? 1.0 : -1.0;
        vec3 Vv = normalize(cameraPosition - vW);
        vec3 Rv = reflect(-Vv, N);
        vec3 radial = normalize(cross(T, Up));
        float Rr = dot(Rv, radial)*side;
        float Rt = dot(Rv, T), Ry = Rv.y;
        // At grazing angles the polish mirrors the lantern-lit air above the city.
        // Every ripple tips that reflection up and down: the song becomes visible.
        float graze = 0.035 + 0.965*pow(1.0 - sat(dot(N, Vv)), 5.0);
        float band = exp(-pow((Ry - 0.23)/0.15, 2.0)) + 0.35*exp(-pow((Ry - 0.55)/0.12, 2.0));
        float air = 0.6 + 0.8*vnoise(vec2((s + Rt*220.0)*0.006, y*0.02 + side*7.0));
        emis += vec3(1.0, 0.50, 0.19)*band*air*graze*0.20*sat(1.0 - length(cameraPosition - vW)/1100.0)*(1.0 - 0.55*sat(-y/28.0));
        float x0 = 28.0 + y;
        float t1 = (x0 + 28.5)/max(-Rr, 0.02), t2 = (x0 + 29.9)/max(-Rr, 0.02);
        float h1 = y + Ry*t1, h2 = y + Ry*t2, sh = s + Rt*t2;
        float w1 = max(0.12 + t1*rough*0.045, fwidth(h1)*0.8);
        float w2 = max(0.30 + t2*rough*0.05, max(fwidth(h2), fwidth(sh))*0.7);
        if(Rr < -0.02 && Ry > 0.0){
          float rope = exp(-pow((h1 - 1.16)/w1, 2.0))*min(1.0, 0.26/w1);
          float ds = (fract(sh/11.0) - 0.5)*11.0;
          float lamp = exp(-(ds*ds + (h2 - 2.82)*(h2 - 2.82))/(w2*w2))*min(1.0, 0.16/(w2*w2) + 0.03);
          float F = 0.07 + 0.93*pow(1.0 - sat(dot(N, Vv)), 4.0);
          float fade = sat(1.0 - t1/1400.0);
          emis += F*(vec3(1.0,0.50,0.15)*rope*9.0 + vec3(1.0,0.44,0.11)*lamp*36.0)*fade;
        }
      }
      emis += vec3(0.62, 0.17, 0.035)*heat*heat*0.55 + vec3(0.20, 0.045, 0.012)*heat*0.25;
      writeG(alb, rough, N, 0.0, emis, 2.0, vW);
    }`;

  let vinylMat = null;
  const material = () => {
    if (vinylMat) return vinylMat;
    const uniforms = { uContact: SHARED.uContact, uEdgeS: { value: World.edgeS }, uR0: { value: World.r0 } };
    vinylMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vinylVert, fragmentShader: vinylFrag, uniforms });
    vinylMat.userData.shadow = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: vinylVert, fragmentShader: SHADOW_FRAG,
      uniforms: { ...uniforms, uShadowRange: SHADOW_RANGE }, defines: { SHADOW_PASS: 1 }, side: THREE.DoubleSide,
    });
    return vinylMat;
  };

  // ------------------------------------------------------------ near meshes ---
  // One segment = SEG metres along, for turns jLo..jHi.
  function buildSegment(s0, s1, step, jLo, jHi, opt = {}) {
    const n = Math.max(2, Math.ceil((s1 - s0) / step)) + 1;
    const r0 = World.r0;
    const spanG = (s1 - s0) / (n - 1) / (K.OMEGA * r0);
    const LAND = 9, WALL = step <= 1.5 ? 18 : step <= 4.5 ? 10 : 6, FIL = step <= 4.5 ? 5 : 3;
    const cols = LAND + (WALL + FIL + WALL);                // land (own normals) + groove
    const turns = jHi - jLo + 1;
    const P = new Float32Array(n * cols * turns * 3), NN = new Float32Array(n * cols * turns * 3), A = new Float32Array(n * cols * turns * 4);
    const mid = (s0 + s1) / 2;
    const origin = World.sc(mid, (World.R((jLo + jHi) >> 1, mid / r0) - r0), 0, new THREE.Vector3());
    const v = new THREE.Vector3();
    const cache = new Map();
    const wallsFor = (j) => {
      let w = cache.get(j);
      if (w) return w;
      w = new Float32Array(n * 3);
      const out = [0, 0];
      for (let i = 0; i < n; i++) {
        const a = (s0 + ((s1 - s0) * i) / (n - 1)) / r0;
        World.walls(World.gOf(j, a), spanG, out);
        w[3 * i] = out[0]; w[3 * i + 1] = out[1]; w[3 * i + 2] = World.R(j, a) - r0;
      }
      cache.set(j, w);
      return w;
    };
    const D0 = K.D0, rb = K.R_BOTTOM, tl = rb * Math.tan(Math.PI / 8);
    const colU = new Float64Array(cols), colY = new Float64Array(cols), colZ = new Float32Array(cols), colAO = new Float32Array(cols);
    for (let ti = 0; ti < turns; ti++) {
      const j = jLo + ti;
      const own = wallsFor(j);
      const outer = j - 1 >= World.jMin ? wallsFor(j - 1) : null;
      for (let i = 0; i < n; i++) {
        const s = s0 + ((s1 - s0) * i) / (n - 1);
        const dl = own[3 * i], dr = own[3 * i + 1], c = own[3 * i + 2];
        const rimOut = c + D0 + Math.SQRT2 * dr;
        const rimIn = c - D0 + Math.SQRT2 * dl;
        const ub = c + (dl + dr) / Math.SQRT2, yb = -D0 + (dl - dr) / Math.SQRT2;
        let prevIn = outer ? outer[3 * i + 2] - D0 + Math.SQRT2 * outer[3 * i] : K.R_MARGIN + 250 - r0;
        if (opt.outerLimit != null && j === jLo) prevIn = opt.outerLimit(s);
        // land: from the outer groove's inner rim down to this groove's outer rim
        const W = prevIn - rimOut;
        const h = Math.min(2.2, W * 0.1);
        const lu = [prevIn, prevIn - h * 0.45, prevIn - h * 1.4, prevIn - W * 0.22, rimOut + W * 0.5, rimOut + W * 0.22, rimOut + h * 1.4, rimOut + h * 0.45, rimOut];
        const ly = [0, 0.42, 0.02, 0, 0, 0, 0.02, 0.42, 0];
        let k = 0;
        for (let q = 0; q < LAND; q++, k++) { colU[k] = lu[q]; colY[k] = ly[q]; colZ[k] = 0; colAO[k] = 1; }
        // outer wall, rim -> fillet
        const depthO = -yb;                                  // vertical drop to the V vertex
        for (let q = 0; q < WALL; q++, k++) {
          const f = (q / (WALL - 1)) * (1 - (tl * Math.SQRT1_2) / depthO);
          colU[k] = rimOut + (ub - rimOut) * f; colY[k] = yb * f; colZ[k] = 1; colAO[k] = 1 - 0.62 * f;
        }
        // rounded bottom
        for (let q = 0; q < FIL; q++, k++) {
          const th = -Math.PI / 4 + ((q + 0.5) / FIL) * (Math.PI / 2);   // angle from straight down
          colU[k] = ub - rb * Math.sin(th);
          colY[k] = yb + rb * Math.SQRT2 - rb * Math.cos(th);
          colZ[k] = 3; colAO[k] = 0.36;
        }
        // inner wall, fillet -> rim
        for (let q = 0; q < WALL; q++, k++) {
          const f = (1 - (tl * Math.SQRT1_2) / -yb) * (1 - q / (WALL - 1));
          colU[k] = rimIn + (ub - rimIn) * f; colY[k] = yb * f; colZ[k] = 2; colAO[k] = 1 - 0.62 * f;
        }
        for (let q = 0; q < cols; q++) {
          const idx = (ti * n + i) * cols + q;
          World.sc(s, colU[q], colY[q], v);
          P[3 * idx] = v.x - origin.x; P[3 * idx + 1] = v.y; P[3 * idx + 2] = v.z - origin.z;
          A[4 * idx] = s; A[4 * idx + 1] = colU[q]; A[4 * idx + 2] = colZ[q]; A[4 * idx + 3] = colAO[q];
        }
      }
    }
    // normals: finite differences, never across the sharp rim
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const get = (idx, out) => out.set(P[3 * idx], P[3 * idx + 1], P[3 * idx + 2]);
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let ti = 0; ti < turns; ti++) {
      for (let i = 0; i < n; i++) {
        for (let q = 0; q < cols; q++) {
          const idx = (ti * n + i) * cols + q;
          const lo = q < LAND ? 0 : LAND, hi = q < LAND ? LAND - 1 : cols - 1;
          get((ti * n + Math.max(0, i - 1)) * cols + q, a); get((ti * n + Math.min(n - 1, i + 1)) * cols + q, b);
          e1.subVectors(b, a);
          get(idx - (q > lo ? 1 : 0), a); get(idx + (q < hi ? 1 : 0), b);
          e2.subVectors(b, a);
          const nn = e1.cross(e2).normalize();            // (along) x (toward the label) = up
          if (q < LAND && nn.y < 0) nn.negate();
          else if (q >= LAND && nn.y < 0) nn.negate();
          NN[3 * idx] = nn.x; NN[3 * idx + 1] = nn.y; NN[3 * idx + 2] = nn.z;
        }
      }
    }
    const indices = new Uint32Array((n - 1) * (cols - 2) * turns * 6);
    let m = 0;
    for (let ti = 0; ti < turns; ti++) {
      for (let i = 0; i < n - 1; i++) {
        for (let q = 0; q < cols - 1; q++) {
          if (q === LAND - 1) continue;                     // the duplicated rim column
          const i00 = (ti * n + i) * cols + q, i10 = i00 + cols, i01 = i00 + 1, i11 = i10 + 1;
          indices[m++] = i00; indices[m++] = i10; indices[m++] = i01;
          indices[m++] = i10; indices[m++] = i11; indices[m++] = i01;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(NN, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(A, 4));
    g.setIndex(new THREE.BufferAttribute(indices.subarray(0, m), 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material());
    mesh.position.copy(origin);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    return mesh;
  }

  // The region of true geometry. viewDist(s) = nearest approach of the camera.
  function buildNear(region, viewDist, parent, list, casters) {
    const meshes = [];
    for (let s0 = region.s0; s0 < region.s1 - 1; s0 += SEG) {
      const s1 = Math.min(region.s1, s0 + SEG);
      const d = viewDist(s0, s1);
      const step = d < 330 ? 1.0 : d < 1300 ? 3.0 : 12.0;
      const m = buildSegment(s0, s1, step, region.j0, region.j1);
      parent.add(m); list.push(m); meshes.push(m);
      if (d < 4000) casters.add(m);
    }
    return meshes;
  }

  // ------------------------------------------------------------- far field ---
  const discVert = /* glsl */`
    attribute float aZone;
    varying vec3 vW, vL, vN;
    varying float vZone;
    uniform vec3 uSpindle;
    void main(){
      vec3 p = position;
      vL = p; vZone = aZone;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vW = wp.xyz;
      vN = mat3(modelMatrix) * normal;
      gl_Position = projectionMatrix * viewMatrix * wp;
      #ifdef SHADOW_PASS
      vW = (viewMatrix * wp).xyz;
      #endif
    }`;

  const discFrag = /* glsl */`
    precision highp sampler2D;
    uniform sampler2D tSpiral, tWiggle, tBand, tLabel, tS3;
    uniform samplerCube env, envSky; uniform float veil;
    uniform mat4 uSM3; uniform vec4 uSP[4];
    uniform vec3 lampPos, lampCol, uWindowDir;
    uniform float lampI, ambient, uR0, uJBase, uNearS0, uNearS1, uNearJ0, uNearJ1, uShadowMode, uSeed, uBlur, uCityGlow, uTauE, uNearOn;
    uniform vec2 uWig;          // s0, s1 of the wiggle texture
    uniform mat3 uRot;          // record -> world rotation
    varying vec3 vW, vL, vN;
    varying float vZone;
    ${GLSL_COMMON}
    ${GBUF_OUT}
    float spiralR(int row, float a){
      float x = (a/6.28318530718 + 0.5)*360.0;
      int i = int(floor(x)); float f = x - float(i);
      return mix(texelFetch(tSpiral, ivec2(i, row), 0).r, texelFetch(tSpiral, ivec2(i+1, row), 0).r, f);
    }
    float cover(float a, float b, float x, float h){ return max(0.0, min(b, x+h) - max(a, x-h)) / (2.0*h); }
    float roomShadow(vec3 P, vec3 N){
      vec4 c = uSM3 * vec4(P + N*uSP[3].z, 1.0);
      if(c.w <= 0.0) return 1.0;
      vec2 uv = c.xy/c.w*0.5+0.5;
      if(any(lessThan(uv, vec2(0.002))) || any(greaterThan(uv, vec2(0.998)))) return 1.0;
      float z = c.w/uSP[3].y, s = 0.0;
      float rnd = hash12(gl_FragCoord.xy + uSeed*61.7);
      for(int i=0;i<8;i++){ float f=(float(i)+0.5)/8.0, a=float(i)*2.39996+rnd*6.2831;
        s += step(z - uSP[3].z*0.8/uSP[3].y, texture(tS3, uv + vec2(cos(a),sin(a))*sqrt(f)*uSP[3].x).r); }
      return s/8.0;
    }
    vec3 shade(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float sh, float envK){
      vec3 Lv = lampPos - P; float dl = length(Lv); vec3 L = Lv/dl;
      float atten = lampI*(640000.0*640000.0)/(dl*dl + 90000.0*90000.0);
      vec3 col = brdf(N, V, L, alb, rough, 0.0)*lampCol*atten*3.4*sh;
      col += brdf(N, V, uWindowDir, alb, max(rough,0.25), 0.0)*vec3(0.05,0.085,0.15);
      col += alb*vec3(0.10,0.075,0.055)*ambient;
      vec3 R = reflect(-V, N);
      float NoV = sat(dot(N,V));
      vec3 F = vec3(0.043) + (max(vec3(1.0-rough), vec3(0.043)) - 0.043)*pow(1.0-NoV,5.0);
      col += mix(textureLod(env, R, rough*7.5).rgb, textureLod(envSky, R, rough*7.5).rgb*1.7, veil)*F*mix(0.25,1.0,sat(1.0+1.6*R.y))*ambient*envK;
      return col;
    }
    // lantern light of the ribbon city seen from far away
    vec3 cityLights(float s, float w, float W, float j, float fp){
      const float CELL = 11.0;
      vec3 acc = vec3(0.0);
      float district = vnoise(vec2(s*0.0016 + j*7.3, j*1.7));
      float dens = 0.28 + 0.62*smoothstep(0.25, 0.75, district);
      if(fp < 7.0){
        float i = floor(s/CELL);
        for(float di=-1.0; di<=1.0; di+=1.0){
          for(float row=0.0; row<3.0; row+=1.0){
            vec3 h = hash32(vec2(i+di + row*517.0, j*13.0 + 7.0));
            if(h.x > dens) continue;
            vec2 p = vec2((i+di+h.y)*CELL, W*(0.16 + row*0.34 + (h.z-0.5)*0.2));
            vec2 q = vec2(s, w) - p;
            float r = max(0.55, fp*0.6);
            float g = exp(-dot(q,q)/(r*r));
            vec3 colr = mix(vec3(1.0,0.43,0.11), vec3(1.0,0.72,0.34), fract(h.x*7.3));
            acc += colr*g*(0.55*0.55)/(r*r)*(2.0+7.0*fract(h.y*11.0));
            // pool of light on the ground
            acc += colr*0.012*exp(-dot(q,q)/(9.0*9.0 + fp*fp));
          }
        }
      }
      vec3 avg = vec3(1.0,0.52,0.17)*dens*0.034;
      return mix(acc, avg, smoothstep(2.5, 7.0, fp));
    }
    // the same rows of lanterns as a long exposure sees them: threads of light round the disc
    vec3 cityLines(float s, float w, float W, float j, float fp){
      float district = vnoise(vec2(j*0.37, s*0.00005));
      float dens = 0.3 + 0.7*smoothstep(0.25, 0.75, district);
      float r = max(1.1, fp*0.55);
      vec3 acc = vec3(0.0);
      for(float row=0.0; row<5.0; row+=1.0){
        vec3 h = hash32(vec2(row*31.0 + 3.0, j*17.0 + 11.0));
        float p = row < 3.0 ? W*(0.18 + row*0.32 + (h.x-0.5)*0.16) : (row < 4.0 ? 1.4 : W - 1.4);
        float d = (w - p)/r;
        vec3 colr = mix(vec3(1.0,0.38,0.085), vec3(1.0,0.70,0.32), h.y);
        if(row < 3.0 && h.z > 0.9) colr = vec3(0.55,0.68,1.0)*0.7;
        acc += colr*exp(-d*d)*(0.35 + 1.3*h.z*h.z)*(row < 3.0 ? 1.0 : 0.55);
      }
      float flow = 0.45 + 1.1*vnoise(vec2(s*0.0011 + j*3.1, j*0.71));
      // no two streets are equally lit: at speed each turn draws its own line
      float tk = hash12(vec2(j*7.31 + 2.0, 5.0));
      float turnK = mix(0.10 + 3.4*tk*tk*tk, 0.95, smoothstep(30.0, 90.0, fp));
      acc *= dens*flow*0.42/r*turnK;
      vec3 avg = vec3(1.0,0.52,0.17)*dens*0.020*turnK*(0.6 + 0.4*flow);
      return mix(acc, avg, smoothstep(16.0, 44.0, fp));
    }
    void main(){
      if(cameraPosition.y < 0.0) discard;     // inside a canyon the far disc is never seen from below
      vec3 P = vW;
      vec3 V = normalize(cameraPosition - P);
      vec3 Ng = normalize(vN);
      vec2 q = vL.xz;                         // record frame, spindle at the origin
      float r = length(q);
      float a = atan(q.x, q.y);
      vec2 er = q/max(r,1.0);
      vec3 radial = uRot*vec3(er.x, 0.0, er.y);
      vec3 up = uRot*vec3(0,1,0);
      vec3 along = uRot*vec3(er.y, 0.0, -er.x);
      float dist = length(cameraPosition - P);
      float sh = uShadowMode > 0.001 ? mix(1.0, roomShadow(P, Ng), uShadowMode) : 1.0;
      float fp = max(length(vec2(fwidth(q.x), fwidth(q.y))), 1e-3);
      float fr = max(fwidth(r), 0.05);
      vec3 col;
      if(vZone > 1.5){                        // ---- the paper label
        vec2 uv = q/(50800.0*2.0) + 0.5;
        vec3 ink = textureGrad(tLabel, uv, dFdx(q)/101600.0, dFdy(q)/101600.0).rgb;
        float k = sat(1.0 - fp/60.0), k2 = sat(1.0 - fp/14.0);
        // matted fibres: a felt of long strands
        float f1 = vnoise(vec2(q.x*0.011 + q.y*0.004, q.y*0.09 - q.x*0.03));
        float f2 = vnoise(vec2(q.y*0.012 - q.x*0.003, q.x*0.1 + q.y*0.035));
        float f3 = vnoise(vec2((q.x+q.y)*0.05, (q.x-q.y)*0.33));
        float fib = (smoothstep(0.55,0.9,f1) + smoothstep(0.55,0.9,f2) + smoothstep(0.6,0.95,f3)*k2)*k;
        ink *= 0.9 + 0.22*fib - 0.12*vnoise(q*0.02)*k + 0.1*vnoise(q*0.0011);
        vec3 n = normalize(up + radial*(f1-0.5)*0.5*k + along*(f2-0.5)*0.5*k);
        col = shade(P, n, V, ink*0.62, 0.62, sh, 0.45);
      } else if(vZone > 0.5){                 // ---- rim bead and the edge cliff
        float k = sat(1.0 - fp/40.0);
        float rg = 0.14 + 0.1*vnoise(vec2(a*uR0*0.02, r*0.02))*k;
        vec3 n = normalize(Ng + along*(vnoise(vec2(a*uR0*0.015, vL.y*0.05))-0.5)*0.18*k + radial*(vnoise(vec2(vL.y*0.2, a*uR0*0.004))-0.5)*0.12*k);
        col = shade(P, n, V, vec3(0.0065,0.006,0.006), rg, sh, 1.0);
        float s = a*uR0;
        // a few watch-fires along the great ridge
        float cell = floor(s/380.0);
        vec3 h = hash32(vec2(cell, 91.0));
        vec2 d = vec2(s - (cell+h.x)*380.0, (r - 149350.0 - 500.0*h.y));
        float rr = max(3.0, fp);
        col += vec3(1.0,0.5,0.16)*exp(-dot(d,d)/(rr*rr))*(9.0/(rr*rr))*5.0*step(0.35,h.z)*uCityGlow;
      } else {                                // ---- grooves and lands
        // which turn?
        float lo = 0.0, hi = float(textureSize(tSpiral,0).y - 2);
        for(int it=0; it<11; it++){
          float m = floor(0.5*(lo+hi+1.0));
          if(spiralR(int(m), a) >= r) lo = m; else hi = m - 1.0;
          if(hi - lo < 0.5) break;
        }
        int row = int(lo);
        float j = lo + uJBase;
        float Ro = spiralR(row, a), Ri = spiralR(row+1, a);
        float s = a*uR0;
        // hand over to the true geometry close by
        if(uNearOn > 0.5 && s > uNearS0 && s < uNearS1){
          float rOut = (uNearJ0 - uJBase) >= 0.0 ? spiralR(int(uNearJ0 - uJBase) - 1, a) - 28.0 : 1.0e9;
          if(uNearJ0 - uJBase < 1.0) rOut = 148940.0;
          float rIn = spiralR(int(uNearJ1 - uJBase), a) - 40.0;
          if(r < rOut && r > rIn) discard;
        }
        float cO = Ro, cI = Ri, wo = 28.0, wi = 28.0;
        if(s > uWig.x && s < uWig.y){
          float u = (s - uWig.x)/(uWig.y - uWig.x);
          if(j >= -2.0 && j < 20.0){ vec4 t = texture(tWiggle, vec2(u, (j+2.0+0.5)/24.0)); cO += t.r; wo += t.g; }
          if(j+1.0 >= -2.0 && j+1.0 < 20.0){ vec4 t = texture(tWiggle, vec2(u, (j+3.0+0.5)/24.0)); cI += t.r; wi += t.g; }
        }
        float pitch = max(Ro - Ri, 60.0);
        float h = max(fr*0.75, 0.35);
        float inW = cover(cO - wo, cO, r, h) + cover(cI - wi, cI, r, h);     // inner walls face outward
        float outW = cover(cO, cO + wo, r, h) + cover(cI, cI + wi, r, h);    // outer walls face inward
        float avgK = smoothstep(0.35, 0.9, fr/pitch);
        float avgW = min(0.34, 28.0/pitch);
        inW = mix(inW, avgW, avgK); outW = mix(outW, avgW, avgK);
        float land = sat(1.0 - inW - outW);
        // how busy is this turn? (music vs silent spirals)
        float g = a/3.49065850399 + j*1.8 - uTauE;
        float bandU = sat((j + 4.0)/720.0);
        float loud = g > 0.0 ? texture(tBand, vec2(bandU, 0.5)).r : 0.0;
        float k = sat(1.0 - fp/30.0), k2 = sat(1.0 - fp/6.0);
        float big = fbm(vec2(s, r - uR0)*0.016);
        float rl = mix(0.2, 0.135 + 0.17*smoothstep(0.38,0.72,big), sat(1.0 - fp/70.0));
        // far away the waveform is unresolved: it widens the walls' reflection
        float rw = mix(0.1, 0.12 + 0.30*loud, avgK) + 0.07*avgK;
        vec3 alb = vec3(0.0062,0.0057,0.0057);
        float envK = 1.0;
        vec3 nl = normalize(up + radial*(vnoise(vec2(r*0.9, s*0.004))-0.5)*0.05*k2 + along*(vnoise(vec2(s,r)*0.03)-0.5)*0.03*k);
        // streaks of modulation, visible as shimmer on the turning record
        float shimmer = mix(1.0, 0.55 + 0.9*vnoise(vec2(a*260.0 + j*0.7, j*0.23)), sat(avgK*loud*1.6));
        col = vec3(0.0);
        col += land*shade(P, nl, V, alb, rl, sh, envK);
        vec3 nIn = normalize(up + radial*0.97), nOu = normalize(up - radial*0.97);
        // each canyon shades its own lamp-facing wall
        vec3 Ls = normalize(lampPos - P);
        float across = abs(dot(Ls, radial)), tn = max(dot(Ls, up), 0.0)/max(across, 1e-3);
        float lit = sh*mix(1.0, min(1.0, 2.0*tn/(1.0+tn)), 1.0 - uShadowMode);
        if(inW > 0.002) col += inW*shade(P, nIn, V, alb, rw, lit, 0.7)*shimmer;
        if(outW > 0.002) col += outW*shade(P, nOu, V, alb, rw, lit, 0.7)*shimmer;
        // at a distance the grooves act as one fine grating: the turning bow-tie
        if(avgK > 0.01){
          vec3 H = normalize(Ls + V);
          vec2 h2 = vec2(dot(H, radial), dot(H, along));
          float al = abs(h2.x)/max(length(h2), 1e-4);
          float bow = pow(al, 260.0)*0.7 + pow(al, 24.0)*0.12;
          float atten = lampI*(640000.0*640000.0)/(dot(lampPos-P, lampPos-P) + 90000.0*90000.0);
          col += lampCol*atten*bow*avgK*(0.025 + 0.05*loud)*shimmer*sh;
          vec3 H2 = normalize(uWindowDir + V);
          vec2 w2 = vec2(dot(H2, radial), dot(H2, along));
          col += vec3(0.010,0.017,0.030)*pow(abs(w2.x)/max(length(w2),1e-4), 140.0)*avgK*(0.4+loud);
        }
        // the ribbon city
        float landW = max(pitch - 56.0, 20.0);
        float w = r - (cI + wi);
        float wMid = clamp(w, 0.0, landW);
        float inLand = max(land, avgK*0.55);
        if(uCityGlow > 0.0 && j > -3.0 && g < 135.0*8.0){
          float bl = uBlur*r;
          vec3 cl = vec3(0.0);
          float smear = smoothstep(5.0, 36.0, bl);
          if(smear < 1.0){
            if(bl > max(fp, 3.0)){
              float jit = hash12(gl_FragCoord.xy + uSeed*13.0);
              for(int i=0;i<10;i++) cl += cityLights(s + ((float(i)+jit)/10.0 - 0.5)*bl, wMid, landW, j, max(fp, bl/22.0));
              cl /= 10.0;
            } else cl = cityLights(s, wMid, landW, j, fp);
          }
          if(smear > 0.0) cl = mix(cl, cityLines(s, wMid, landW, j, fp), smear);
          col += cl*inLand*uCityGlow;
        }
      }
      writeG(vec3(0.0), 1.0, Ng, 0.0, col, 1.0, vW);
    }`;

  // geometry of the whole disc in a spindle-centred record frame
  function discGeometry() {
    const rings = [];
    const add = (r, y, zone, nr, ny) => rings.push({ r, y, zone, nr, ny });
    add(K.R_HOLE, -1900, 2, -1, 0); add(K.R_HOLE, -40, 2, -1, 0);
    for (let i = 0; i <= 14; i++) add(K.R_HOLE + 60 + ((K.R_LABEL - 120 - K.R_HOLE) * i) / 14, 2, 2, 0, 1);
    add(K.R_LABEL, 2, 2, 0, 1);
    add(K.R_LABEL + 0.5, -0.05, 0, 0, 1);
    for (let i = 1; i <= 60; i++) add(U.lerp(K.R_LABEL, 148950, i / 60), -0.35, 0, 0, 1);
    add(148960, -0.35, 1, 0, 1);
    // groove-guard bead: a smooth ridge, then the bevel and the cliff
    const bead = [[149080, 25, -0.45], [149250, 150, -0.62], [149450, 300, -0.5], [149650, 390, -0.25], [149850, 420, 0], [150080, 395, 0.22], [150300, 300, 0.55], [150500, 140, 0.8]];
    for (const [r, y, slope] of bead) add(r, y, 1, slope, Math.sqrt(Math.max(0.05, 1 - slope * slope)));
    add(150700, -90, 1, 0.86, 0.5); add(K.R_OUTER, -520, 1, 0.99, 0.14); add(K.R_OUTER, -1500, 1, 1, 0); add(150500, -1900, 1, 0.7, -0.7);
    // angles: fine near the action
    const angles = [];
    let a = -Math.PI;
    while (a < Math.PI - 1e-6) {
      angles.push(a);
      const d = Math.abs(a - 0.02);
      a += d < 0.09 ? 0.0016 : d < 0.4 ? 0.006 : 0.0131;
    }
    angles.push(Math.PI);
    const na = angles.length, nr = rings.length;
    const pos = new Float32Array(na * nr * 3), nor = new Float32Array(na * nr * 3), zone = new Float32Array(na * nr);
    for (let i = 0; i < na; i++) {
      const sa = Math.sin(angles[i]), ca = Math.cos(angles[i]);
      for (let k = 0; k < nr; k++) {
        const q = rings[k], o = i * nr + k;
        pos[3 * o] = q.r * sa; pos[3 * o + 1] = q.y; pos[3 * o + 2] = q.r * ca;
        nor[3 * o] = q.nr * sa; nor[3 * o + 1] = q.ny; nor[3 * o + 2] = q.nr * ca;
        zone[o] = q.zone;
      }
    }
    const idx = [];
    for (let i = 0; i < na - 1; i++) {
      for (let k = 0; k < nr - 1; k++) {
        const a0 = i * nr + k, a1 = (i + 1) * nr + k;
        idx.push(a0, a0 + 1, a1, a1, a0 + 1, a1 + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aZone', new THREE.BufferAttribute(zone, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  function spiralTexture() {
    const jBase = World.jMin - 1;
    const rows = World.jMax - jBase + 3;
    const data = new Float32Array(361 * rows);
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i <= 360; i++) {
        const a = (i / 360) * 2 * Math.PI - Math.PI;
        const phi = World.phi0 + a + 2 * Math.PI * (row + jBase);
        let r = phi < 0 ? K.R_MARGIN - (phi / (2 * Math.PI)) * 600 : World.spiral.rOfPhi(phi);
        if (phi > World.spiral.phiMax) r = K.R_STOP - (phi - World.spiral.phiMax) * 10;
        data[row * 361 + i] = r;
      }
    }
    const t = new THREE.DataTexture(data, 361, rows, THREE.RedFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return { texture: t, jBase };
  }

  function wiggleTexture(s0, s1) {
    const W = 4096, H = 24;
    const data = new Float32Array(W * H * 4);
    const out = [0, 0];
    const span = (s1 - s0) / W / (K.OMEGA * World.r0);
    for (let row = 0; row < H; row++) {
      const j = row - 2;
      if (j < World.jMin) continue;
      for (let i = 0; i < W; i++) {
        const s = s0 + ((i + 0.5) / W) * (s1 - s0);
        World.walls(World.gOf(j, s / World.r0), span, out);
        const o = (row * W + i) * 4;
        data[o] = (out[0] + out[1]) / Math.SQRT2;
        data[o + 1] = (out[1] - out[0]) / Math.SQRT2;
      }
    }
    const half = new Uint16Array(data.length);
    for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
    const t = new THREE.DataTexture(half, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  // loudness per turn: from the song's own envelope, with the gaps between takes
  function bandTexture(env) {
    const N = 720, d = new Uint8Array(N);
    const turnsPerTake = Math.round((World.spiral.phiT1 - World.spiral.phiE) / (2 * Math.PI));
    for (let i = 0; i < N; i++) {
      const j = i - 4;
      const turn = j - 1;                               // turns since the Edge
      if (turn < 0) continue;
      const period = turn < turnsPerTake ? 0 : 150;
      const inTake = turn < turnsPerTake ? turn : (turn - turnsPerTake) % 150;
      let v = env ? env[Math.min(env.length - 1, Math.floor(((period ? (inTake / 150) : inTake / turnsPerTake)) * env.length))] : 0.6;
      if (turn >= turnsPerTake && (inTake < 1 || inTake > 148)) v = 0;
      if (turn === turnsPerTake) v = 0;
      if (W_endTurn() && j > W_endTurn()) v = 0;
      d[i] = Math.round(U.sat(v) * 255);
    }
    function W_endTurn() { return Math.round((World.spiral.phiProgEnd - World.phi0) / (2 * Math.PI)); }
    const t = new THREE.DataTexture(d, N, 1, THREE.RedFormat, THREE.UnsignedByteType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  function buildDisc(opt) {
    const sp = spiralTexture();
    const uniforms = {
      tSpiral: { value: sp.texture }, tWiggle: { value: opt.wiggle }, tBand: { value: opt.band }, tLabel: { value: opt.label },
      env: opt.pipeline.u.env, envSky: opt.pipeline.u.envSky, veil: opt.pipeline.u.veil, tS3: opt.pipeline.shadowU.tS3, uSM3: opt.pipeline.shadowU.uSM3, uSP: opt.pipeline.shadowU.uSP,
      uShadowMode: opt.pipeline.shadowU.uShadowMode, uSeed: opt.pipeline.shadowU.uSeed,
      lampPos: SHARED.uLamp, lampCol: opt.pipeline.u.lampCol, lampI: opt.pipeline.u.lampI, ambient: opt.pipeline.u.ambient,
      uWindowDir: opt.pipeline.litMat.uniforms.uWindowDir,
      uR0: { value: World.r0 }, uJBase: { value: sp.jBase }, uTauE: { value: TM.TAU_E },
      uNearS0: { value: opt.region.s0 + 2 }, uNearS1: { value: opt.region.s1 - 2 }, uNearJ0: { value: opt.region.j0 }, uNearJ1: { value: opt.region.j1 },
      uNearOn: { value: 1 }, uWig: { value: new THREE.Vector2(opt.wiggleRange[0], opt.wiggleRange[1]) },
      uRot: { value: new THREE.Matrix3() }, uSpindle: { value: new THREE.Vector3() }, uBlur: { value: 0 }, uCityGlow: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: discVert, fragmentShader: discFrag, uniforms, side: THREE.DoubleSide });
    mat.userData.shadow = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: discVert, fragmentShader: SHADOW_FRAG, uniforms: { uSpindle: uniforms.uSpindle, uShadowRange: SHADOW_RANGE }, defines: { SHADOW_PASS: 1 }, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(discGeometry(), mat);
    mesh.position.copy(World.spindle);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    return { mesh, uniforms };
  }

  return { buildNear, buildSegment, buildDisc, wiggleTexture, bandTexture, material, SEG };
})();
