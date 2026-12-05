/* =====================================================================
   Night sky, glass dome, clouds, and the library seen from above
   ===================================================================== */
const exterior = new THREE.Group();
let skyMesh, glowDisc, cloudGroup;

function buildSky() {
  const m = mat({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*viewMatrix*vec4(position + cameraPosition, 1.0); }`,
    fragmentShader: /* glsl */`
    layout(location=0) out highp vec4 outColor;
    varying vec3 vD;
    uniform vec3 uMoon; uniform float uTime, uPx;
    ${GLSL_NOISE}
    vec3 starLayer(vec3 d, float scale, float keep, float gain){
      vec3 q = d*scale, c = floor(q);
      vec3 h = hash33(c);
      if (h.x > keep) return vec3(0.0);
      vec3 sp = c + 0.3 + 0.4*hash33(c + 17.7);
      float dist = length(q - sp);
      float px = scale*1.1/uPx;
      float s = smoothstep(max(0.20, px*1.2), 0.0, dist);
      float tw = 0.82 + 0.18*sin(uTime*(1.3 + h.z*3.0) + h.y*40.0);
      vec3 tint = mix(vec3(0.62,0.74,1.0), vec3(1.0,0.86,0.66), step(0.78, h.z));
      return tint*s*(0.15 + pow(h.y, 7.0)*3.2)*gain*tw;
    }
    void main(){
      vec3 d = normalize(vD);
      float h = d.y;
      vec3 col = mix(vec3(0.0165,0.034,0.080), vec3(0.0026,0.0058,0.020), smoothstep(-0.02, 0.75, h));
      col += vec3(0.020,0.040,0.072)*exp(-abs(h)*6.5);
      /* the Milky Way */
      vec3 mwN = normalize(vec3(0.748,-0.105,-0.655));
      float bd = dot(d, mwN);
      float warp = fbm3(d*3.1) - 0.5;
      float band = exp(-pow((bd + warp*0.17)*4.6, 2.0));
      float n1 = fbm3(d*7.0 + 3.0), n2 = fbm3(d*15.0 + warp*3.0), n3 = fbm3(d*34.0);
      float lane = smoothstep(0.44, 0.66, fbm3(d*10.0 + vec3(5.0,1.0,2.0)))*exp(-pow((bd + warp*0.1)*11.0, 2.0));
      vec3 mw = vec3(0.040,0.052,0.092)*band*(0.35 + 1.6*n1*n2*2.0);
      mw += vec3(0.095,0.070,0.060)*exp(-pow((bd+warp*0.12)*10.0, 2.0))*pow(n1, 2.5)*1.8;
      mw += vec3(0.05,0.03,0.06)*band*pow(n2, 3.0)*2.0;
      mw *= (1.0 - 0.80*lane)*(0.7 + 0.6*n3);
      col += mw*smoothstep(-0.05, 0.18, h)*1.25;
      float vis = smoothstep(-0.01, 0.12, h);
      col += starLayer(d, 140.0, 0.16, 0.75)*vis;
      col += starLayer(d, 330.0, 0.17, 0.42)*vis;
      col += starLayer(d, 520.0, 0.30*band*(1.0 - lane), 0.34)*vis;
      col += starLayer(d, 70.0, 0.05, 1.55)*vis;
      /* the moon */
      float cm = dot(d, uMoon);
      float ang = acos(clamp(cm, -1.0, 1.0));
      const float R = 0.036;
      if (ang < R*1.03) {
        vec3 rt = normalize(cross(uMoon, vec3(0.0,1.0,0.0))), up = cross(rt, uMoon);
        vec2 uv = vec2(dot(d, rt), dot(d, up))/R;
        float r2 = dot(uv, uv);
        float z = sqrt(max(1.0 - r2, 0.0));
        vec3 sp = vec3(uv, z);
        float maria = smoothstep(0.43, 0.64, fbm3(sp*2.1 + 4.0));
        float cr = fbm3(sp*7.5 + 11.0), fine = fbm3(sp*19.0);
        vec3 surf = mix(vec3(1.0,0.97,0.90), vec3(0.50,0.54,0.62), maria*0.85);
        surf *= 0.80 + 0.45*cr*fine*1.8;
        surf *= 0.55 + 0.45*pow(z, 0.45);
        float edge = smoothstep(R*1.03, R*0.975, ang);
        col = mix(col, surf*1.75, edge);
      }
      col += vec3(0.30,0.44,0.80)*(exp(-max(ang - R, 0.0)*34.0)*0.20 + exp(-ang*6.0)*0.050)*step(R*0.99, ang);
      if (cameraPosition.y < 24.0 && abs(cameraPosition.x) < 10.0) col *= mix(0.22, 1.0, smoothstep(-66.0, -102.0, cameraPosition.z));
      outColor = vec4(col, 1.0);
    }`,
  });
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), m);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -100;
  scene.add(skyMesh);
}

/* ---------- the dome ---------- */
const domeP = (lat, az, grow) => {
  const g = grow || 0;
  return V3((DOME.a + g) * Math.cos(lat) * Math.cos(az), DOME.y0 + (DOME.b + g) * Math.sin(lat), ROT.z + (DOME.a + g) * Math.cos(lat) * Math.sin(az));
};
const GLSL_BEND = /* glsl */`
uniform float uTime;
vec3 domeBend(vec3 p){
  float d = uTime - 38.5;
  if (d <= 0.0) return p;
  float lat = asin(clamp((p.y - 26.0)/16.0, 0.0, 1.0));
  vec2 rel = p.xz - vec2(0.0, -124.0);
  float az = atan(rel.y, rel.x);
  float petal = floor(az/6.2831853*16.0 + 0.5);
  float v = fract(sin(petal*12.9898)*43758.5453);
  float w = smoothstep(0.34, 1.42, lat);
  float k = (1.0 - exp(-d*5.5))*(1.0 + 0.32*exp(-d*2.2)*sin(d*15.0 + v*3.0));
  vec2 dir = length(rel) > 0.05 ? normalize(rel) : vec2(cos(az), sin(az));
  p.xz += dir*w*w*(8.5 + 5.0*v)*k;
  p.y += w*w*(1.0 + 4.5*v)*k - w*w*w*2.0*k;
  return p;
}`;
const shardUniform = {};
function buildDome() {
  /* iron */
  const parts = [];
  const meridian = (az) => { const pts = []; for (let i = 0; i <= 28; i++) pts.push(domeP(i / 28 * 1.50, az, 0.02)); return pts; };
  for (let k = 0; k < 16; k++) {
    const az = (k + 0.5) / 16 * TAU;
    parts.push(gTube(meridian(az), 0.17, 56, 6, IRON));
    const pts2 = []; for (let i = 0; i <= 28; i++) pts2.push(domeP(i / 28 * 1.1, az + TAU / 32, 0.0));
    parts.push(gTube(pts2, 0.05, 40, 4, IRON));
  }
  for (const [lat, r] of [[0.005, 0.30], [0.38, 0.11], [0.76, 0.11], [1.14, 0.09], [1.42, 0.17]]) {
    const pts = []; for (let i = 0; i < 128; i++) pts.push(domeP(lat, i / 128 * TAU, 0.03));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 192, r, 6, true); parts.push(tagged(g, IRON));
  }
  const ribs = gMerge(parts);
  const ribMat = mat({
    side: THREE.DoubleSide,
    vertexShader: `${GLSL_BEND} varying vec3 vP, vN; void main(){ vec3 p = domeBend(position); vP = p; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    fragmentShader: /* glsl */`
    layout(location=0) out highp vec4 outColor;
    varying vec3 vP, vN;
    uniform vec3 uMoon; uniform vec3 uCam;
    void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      float nl = max(dot(N,uMoon), 0.0);
      vec3 H = normalize(uMoon+V);
      float sp = pow(max(dot(N,H),0.0), 36.0);
      vec3 alb = vec3(0.030,0.032,0.040);
      vec3 col = alb*(vec3(0.5,0.65,1.0)*nl*0.9 + vec3(0.08,0.11,0.19)) + vec3(0.30,0.46,0.85)*sp*0.22;
      col += vec3(1.0,0.5,0.18)*alb*max(-N.y,0.0)*1.6;
      float rim = pow(1.0 - abs(dot(N,V)), 3.0);
      col += vec3(0.035,0.055,0.11)*rim;
      outColor = vec4(col, 1.0);
    }`,
  });
  const ribMesh = new THREE.Mesh(ribs, ribMat); ribMesh.frustumCulled = false;
  scene.add(ribMesh);

  /* glass, pre-fractured */
  const rnd = rand(3850);
  const P = [], C = [], V = [], R = [], BC = [];
  const lats = [0.02, 0.38, 0.76, 1.14, 1.42, 1.5707];
  for (let band = 0; band < 5; band++) for (let k = 0; k < 16; k++) {
    const nu = band === 4 ? 2 : 4, nv = band === 4 ? 2 : 4;
    const grid = [];
    for (let j = 0; j <= nv; j++) {
      grid.push([]);
      for (let i = 0; i <= nu; i++) {
        const ju = (i > 0 && i < nu) ? (rnd() - 0.5) * 0.7 : 0, jv = (j > 0 && j < nv) ? (rnd() - 0.5) * 0.7 : 0;
        const az = (k - 0.5 + (i + ju) / nu) / 16 * TAU + TAU / 16;
        const lat = lerp(lats[band], lats[band + 1], (j + jv) / nv);
        grid[j].push(domeP(lat, az));
      }
    }
    const shard = (a, b, c) => {
      const cen = a.clone().add(b).add(c).multiplyScalar(1 / 3);
      const lat = Math.asin(clamp((cen.y - DOME.y0) / DOME.b, 0, 1));
      const nrm = V3((cen.x) / (DOME.a * DOME.a), (cen.y - DOME.y0) / (DOME.b * DOME.b), (cen.z - ROT.z) / (DOME.a * DOME.a)).normalize();
      let breaks = lat > 0.52 || (lat > 0.36 && rnd() < 0.55) || rnd() < 0.045;
      const tb = breaks ? T.shatter + (1.5707 - lat) * 0.30 + rnd() * 0.10 : 1e4;
      const inward = rnd() < 0.16 && lat > 0.5;
      const vel = nrm.clone().multiplyScalar(inward ? -(0.5 + rnd() * 3) : 4 + rnd() * rnd() * 17);
      vel.x += (rnd() - 0.5) * 6; vel.z += (rnd() - 0.5) * 6; vel.y += inward ? -rnd() * 3 : 3 + rnd() * 11;
      const axis = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, (rnd() - 0.5) * 16];
      const bary = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      [a, b, c].forEach((v, i) => { P.push(v.x, v.y, v.z); C.push(cen.x, cen.y, cen.z, tb); V.push(vel.x, vel.y, vel.z); R.push(...axis); BC.push(...bary[i]); });
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
      if (rnd() < 0.5) { shard(a, b, c); shard(a, c, d); } else { shard(a, b, d); shard(b, c, d); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4));
  g.setAttribute('aVel', new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute('aAxis', new THREE.Float32BufferAttribute(R, 4));
  g.setAttribute('aBary', new THREE.Float32BufferAttribute(BC, 3));
  const gm = mat({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 aC; attribute vec3 aVel; attribute vec4 aAxis; attribute vec3 aBary;
      uniform float uTime;
      varying vec3 vP, vN, vB; varying float vFree; flat varying float vSeed;
      vec3 rot(vec3 v, vec3 k, float a){ return v*cos(a) + cross(k,v)*sin(a) + k*dot(k,v)*(1.0-cos(a)); }
      void main(){
        vec3 rel = position - aC.xyz;
        vec3 nrm = normalize(vec3(position.x/324.0, (position.y-26.0)/256.0, (position.z+124.0)/324.0));
        vec3 p = position; vec3 n = nrm;
        float d = uTime - aC.w;
        vFree = 0.0;
        if (d > 0.0) {
          vec2 rl = aC.xz - vec2(0.0,-124.0);
          float floorY = 0.04;
          float fall = (aVel.y + sqrt(aVel.y*aVel.y + 19.6*max(aC.y - floorY, 0.0)))/9.8;
          float dd = min(d, fall);
          vec3 cen = aC.xyz + aVel*(1.0 - exp(-0.35*dd))/0.35 + vec3(0.0, -4.9*dd*dd*0.85, 0.0);
          cen.y = max(cen.y, floorY);
          vec3 k = normalize(aAxis.xyz + 1e-3);
          float ang = aAxis.w*dd;
          rel = rot(rel, k, ang); n = rot(n, k, ang);
          vFree = 1.0;
          if (d >= fall || cen.y < floorY + 0.4 || d > 9.0) { rel.y *= 0.04; n = vec3(0.0,1.0,0.0); vFree = 2.0; cen.y = floorY; }
          p = cen + rel*0.9;
          if (d >= fall && length(cen.xz - vec2(2.2, -117.8)) < 5.0) p = vec3(0.0, -5.0, 0.0);
        }
        vP = p; vN = n; vB = aBary; vSeed = fract(aAxis.w*7.13 + aC.x);
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
      }`,
    fragmentShader: /* glsl */`
      layout(location=0) out highp vec4 outColor;
      uniform vec3 uMoon; uniform float uTime;
      varying vec3 vP, vN, vB; varying float vFree; flat varying float vSeed;
      ${GLSL_NOISE}
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
        if (dot(N,V) < 0.0) N = -N;
        float fr = pow(1.0 - max(dot(N,V),0.0), 4.0);
        vec3 Rf = reflect(-V, N);
        float rm = max(dot(Rf, uMoon), 0.0);
        float through = max(dot(-V, uMoon), 0.0);
        float grime = fbm3(vP*0.55);
        vec3 col = vec3(0.020,0.045,0.095)*(0.18 + 0.9*grime*grime) + vec3(0.08,0.14,0.28)*fr*0.55;
        col += vec3(0.65,0.80,1.0)*(pow(rm, 220.0)*3.2 + pow(through, 90.0)*0.30);
        float a = 0.05 + 0.10*grime*grime + 0.18*fr;
        if (vFree > 1.5) {
          float e = min(vB.x, min(vB.y, vB.z));
          float tw = pow(max(0.0, sin(uTime*(0.7 + vSeed*1.3) + vSeed*61.0)), 60.0)*step(0.8, vSeed);
          col = vec3(0.003,0.005,0.009) + vec3(0.004,0.007,0.012)*smoothstep(0.12, 0.0, e) + vec3(0.07,0.09,0.13)*tw*smoothstep(0.07, 0.0, e);
          a = 0.035;
        } else if (vFree > 0.5) {
          float e = min(vB.x, min(vB.y, vB.z));
          float edge = smoothstep(0.07, 0.0, e);
          float flash = pow(max(0.0, sin(uTime*(7.0 + vSeed*13.0) + vSeed*61.0)), 22.0);
          col += vec3(0.30,0.50,0.85)*(edge*0.75 + 0.05) + vec3(0.9,0.96,1.0)*flash*3.4*step(0.35, vSeed);
          col += vec3(0.7,0.82,1.0)*pow(rm, 24.0)*2.6;
          a = 0.12 + 0.25*edge;
          float calm = smoothstep(42.0, 45.0, uTime);
          col *= 1.0 - 0.92*calm; a *= 1.0 - 0.75*calm;
        }
        outColor = vec4(col, a);
      }`,
  });
  const glass = new THREE.Mesh(g, gm); glass.frustumCulled = false; glass.renderOrder = 10;
  scene.add(glass);
}

/* ---------- clouds ---------- */
function buildClouds() {
  cloudGroup = new THREE.Group();
  [[58, 0.0016, 0.50], [70, 0.0023, 0.42], [82, 0.0034, 0.30]].forEach(([y, sc, op], i) => {
    const g = new THREE.PlaneGeometry(7000, 7000, 1, 1); g.rotateX(-PI / 2); g.translate(0, y, -124);
    const m = mat({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uScale: { value: sc }, uOp: { value: op }, uY: { value: y }, uSeed: { value: i * 13.7 } },
      vertexShader: `varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.0); }`,
      fragmentShader: /* glsl */`
        layout(location=0) out highp vec4 outColor;
        varying vec3 vP;
        uniform float uScale, uOp, uY, uSeed, uTime; uniform vec3 uMoon, uCam;
        ${GLSL_NOISE}
        void main(){
          vec2 q = vP.xz*uScale + vec2(uTime*0.012, uTime*0.004) + uSeed;
          vec2 w = vec2(fbm2(q*1.7), fbm2(q*1.7 + 5.2));
          float n = fbm2(q*2.2 + w*1.6) ;
          float wisp = fbm2(q*9.0 + w*4.0);
          float a = smoothstep(0.42, 0.80, n + (wisp-0.5)*0.35);
          float d = distance(vP, uCam);
          a *= uOp*(1.0 - smoothstep(900.0, 2800.0, d))*smoothstep(1.0, 14.0, abs(uCam.y - uY));
          /* leave the throat of the dome clear */
          a *= smoothstep(14.0, 55.0, length(vP.xz - vec2(0.0,-124.0)));
          vec3 V = normalize(vP - uCam);
          float fwd = pow(max(dot(V, normalize(vec3(uMoon.x, -uMoon.y, uMoon.z))),0.0), 5.0);
          vec3 col = mix(vec3(0.050,0.080,0.150), vec3(0.20,0.28,0.44), smoothstep(0.45, 0.9, n));
          col += vec3(0.35,0.45,0.65)*fwd*0.55;
          outColor = vec4(col, a);
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4 + i; mesh.frustumCulled = false;
    cloudGroup.add(mesh);
  });
  scene.add(cloudGroup);
}

/* ---------- the library's roofs ---------- */
const EXT_ROOF = 20, EXT_WALL = 21, EXT_GOLD = 22, EXT_GROUND = 23;
function buildExterior() {
  const m = mat({
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float aMat; varying vec3 vP, vN, vO; flat varying int vMat; flat varying float vId;
      void main(){
        vec4 wp = vec4(position,1.0); vec3 n = normal;
        vId = 0.0;
        #ifdef USE_INSTANCING
          wp = instanceMatrix*wp; n = mat3(instanceMatrix)*n;
          vId = instanceMatrix[3].x*0.113 + instanceMatrix[3].z*0.071;
        #endif
        vP = wp.xyz; vN = n; vO = position; vMat = int(aMat+0.5);
        gl_Position = projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader: /* glsl */`
      layout(location=0) out highp vec4 outColor;
      varying vec3 vP, vN, vO; flat varying int vMat; flat varying float vId;
      uniform vec3 uMoon, uCam; uniform float uTime;
      ${GLSL_NOISE}
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
        if (dot(N,V) < 0.0) N = -N;
        vec3 an = abs(N);
        vec2 q = an.x > an.z ? vP.zy : vP.xy;
        vec3 alb; float rough = 0.7, metal = 0.0; vec3 emis = vec3(0.0);
        float dist = distance(vP, uCam);
        if (vMat == ${EXT_ROOF}) {
          float az = atan(vN.z, vN.x);
          float seam = an.y > 0.2 ? smoothstep(0.40, 0.5, abs(fract((vP.x+vP.z)*0.55)-0.5))*clamp(1.0 - dist/420.0, 0.0, 1.0) : 0.0;
          alb = vec3(0.060,0.095,0.130)*(0.75 + 0.5*fbm2(vP.xz*0.21 + vId))*(1.0 - 0.45*seam);
          rough = 0.38; metal = 0.35;
        } else if (vMat == ${EXT_GOLD}) {
          alb = vec3(0.8,0.55,0.2); metal = 1.0; rough = 0.3;
        } else if (vMat == ${EXT_GROUND}) {
          alb = vec3(0.012,0.016,0.026);
          vec2 g = floor(vP.xz/9.0);
          float lamp = step(0.93, hash12(g));
          vec2 f2 = fract(vP.xz/9.0) - 0.5;
          emis = vec3(1.0,0.52,0.18)*lamp*exp(-dot(f2,f2)*38.0)*0.9;
        } else {
          alb = vec3(0.105,0.100,0.105)*(0.7 + 0.5*fbm2(q*0.33 + vId));
          vec2 cell = vec2(floor(q.x/3.4), floor(q.y/5.5));
          vec2 fr = vec2(fract(q.x/3.4) - 0.5, fract(q.y/5.5));
          float win = smoothstep(0.17, 0.14, abs(fr.x)) * smoothstep(0.17, 0.22, fr.y) * smoothstep(0.80 - fr.x*fr.x*7.0, 0.74 - fr.x*fr.x*7.0, fr.y);
          float lit = step(0.52, hash12(cell + floor(vId*7.0)));
          float flick = 0.9 + 0.1*sin(uTime*7.0 + hash12(cell)*30.0);
          float w = win*step(an.y, 0.5);
          alb = mix(alb, vec3(0.015), w);
          emis = vec3(1.0,0.50,0.16)*w*lit*(0.7 + 1.5*hash12(cell*1.7))*flick;
          float far = clamp((dist - 500.0)/600.0, 0.0, 1.0);
          emis = mix(emis, vec3(1.0,0.50,0.16)*lit*0.12*step(an.y,0.5), far);
        }
        vec3 F0 = mix(vec3(0.04), alb, metal);
        float nl = max(dot(N,uMoon), 0.0);
        vec3 H = normalize(uMoon + V);
        float sp = pow(max(dot(N,H),0.0), mix(60.0, 8.0, rough));
        vec3 col = alb*(vec3(0.50,0.66,1.0)*nl*1.9 + mix(vec3(0.045,0.040,0.050), vec3(0.09,0.14,0.28), N.y*0.5+0.5));
        col += vec3(0.50,0.66,1.0)*F0*sp*2.4*(1.0 - rough) + emis;
        col += vec3(0.04,0.08,0.17)*pow(1.0 - abs(dot(N,V)), 3.0);
        float ao = clamp(0.35 + vP.y/38.0, 0.0, 1.0);
        col = col*mix(ao, 1.0, step(0.5, emis.r));
        float fg = (1.0 - exp(-max(dist - 80.0, 0.0)*0.00105))*0.93;
        col = mix(col, vec3(0.013,0.026,0.058), fg);
        outColor = vec4(col, 1.0);
      }`,
  });
  const cylShell = (r, y0, y1, seg, mt, skipFn) => {
    const parts = [];
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU;
      if (skipFn && skipFn((a0 + a1) / 2)) continue;
      const g = new THREE.CylinderGeometry(r, r, y1 - y0, 2, 1, true, a0, a1 - a0);
      g.translate(0, (y0 + y1) / 2, ROT.z); parts.push(tagged(g, mt));
    }
    return gMerge(parts);
  };
  const main = [];
  /* drum, parapet, flat leads round the dome */
  main.push(cylShell(25.6, 0, 27.6, 64, EXT_WALL, (a) => Math.abs(Math.sin(a)) < 0.42));
  main.push(cylShell(26.2, 27.4, 28.4, 64, EXT_WALL));
  { const g = new THREE.RingGeometry(18.4, 26.2, 80, 2); g.rotateX(-PI / 2); g.translate(0, 26.9, ROT.z); main.push(tagged(g, EXT_ROOF)); }
  for (let k = 0; k < 16; k++) {
    const a = (k + 0.5) / 16 * TAU, c = Math.cos(a), s = Math.sin(a);
    if (Math.abs(c) < 0.42) continue;
    main.push(gBox(-1.0, 1.0, 0, 30, -1.4, 1.4, EXT_WALL).applyMatrix4(M4(c * 27, 0, ROT.z + s * 27, -a)));
    main.push(gCyl(1.25, 0.05, 7.5, 8, c * 27, 30, ROT.z + s * 27, EXT_ROOF));
    main.push(gSphere(0.45, c * 27, 37.8, ROT.z + s * 27, EXT_GOLD, 8, 6));
  }
  /* nave roofs: front and rear arms */
  const gable = (x0, x1, y0, y1, z0, z1, mt) => {
    const sh = [[x0, y0], [(x0 + x1) / 2, y1], [x1, y0]];
    const P = [], N = [], UV = [], I = [];
    const tri = (a, b, c) => { const n = V3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(); const i = P.length / 3; for (const v of [a, b, c]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); UV.push(0, 0); } I.push(i, i + 1, i + 2); };
    const at = (i, z) => V3(sh[i][0], sh[i][1], z);
    for (const [i, j] of [[0, 1], [1, 2]]) { tri(at(i, z0), at(i, z1), at(j, z1)); tri(at(i, z0), at(j, z1), at(j, z0)); }
    tri(at(0, z0), at(1, z0), at(2, z0)); tri(at(0, z1), at(2, z1), at(1, z1));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
    return tagged(g, mt);
  };
  for (const [z0, z1] of [[-100.4, 70], [-222, -147.6]]) {
    main.push(gBox(-11.7, -11.1, 0, 25.6, z0, z1, EXT_WALL), gBox(11.1, 11.7, 0, 25.6, z0, z1, EXT_WALL));
    { const end = z1 > 0 ? z1 : z0; main.push(gBox(-11.7, 11.7, 0, 25.6, end - 0.4, end, EXT_WALL)); }
    main.push(gable(-12.4, 12.4, 25.6, 36, z0, z1, EXT_ROOF));
    main.push(gBox(-0.2, 0.2, 35.8, 36.5, z0, z1, EXT_GOLD));
    for (let z = z0 + 6; z < z1; z += 8) for (const s of [-1, 1]) {
      main.push(gBox(s * 13.2 - 0.6, s * 13.2 + 0.6, 0, 22, z - 0.5, z + 0.5, EXT_WALL));
      main.push(gCyl(0.8, 0.03, 6, 6, s * 13.2, 22, z, EXT_ROOF));
    }
  }
  /* wings that cover the side corridors */
  for (const z of [-4, -52]) for (const s of [-1, 1]) {
    main.push(gBox(Math.min(s * 11.4, s * 41), Math.max(s * 11.4, s * 41), 0, 8.4, z - 4, z + 4, EXT_WALL));
    const g = gable(-4.6, 4.6, 8.4, 13, 11.4, 41.5, EXT_ROOF); g.rotateY(s * PI / 2); g.translate(0, 0, z); main.push(g);
  }
  for (const s of [-1, 1]) {
    main.push(gBox(Math.min(s * 25, s * 64), Math.max(s * 25, s * 64), 0, 18, ROT.z - 6.5, ROT.z + 6.5, EXT_WALL));
    const g = gable(-7.2, 7.2, 18, 26, 25, 64.5, EXT_ROOF); g.rotateY(s * PI / 2); g.translate(0, 0, ROT.z); main.push(g);
  }
  /* great towers */
  for (const [x, z, h] of [[-34, -96, 52], [34, -96, 52], [-34, -153, 46], [34, -153, 46], [-17, 74, 58], [17, 74, 58]]) {
    main.push(gBox(x - 4.6, x + 4.6, 0, h, z - 4.6, z + 4.6, EXT_WALL));
    main.push(gBox(x - 5.2, x + 5.2, h, h + 1.4, z - 5.2, z + 5.2, EXT_WALL));
    main.push(gCyl(5.6, 0.1, 21, 8, x, h + 1.4, z, EXT_ROOF));
    main.push(gSphere(0.8, x, h + 23, z, EXT_GOLD));
    for (const dx of [-4.5, 4.5]) for (const dz of [-4.5, 4.5]) main.push(gCyl(1.0, 0.05, 8, 6, x + dx, h + 1.4, z + dz, EXT_ROOF));
  }
  { const g = new THREE.PlaneGeometry(9000, 9000); g.rotateX(-PI / 2); g.translate(0, -0.6, -124); main.push(tagged(g, EXT_GROUND)); }
  const mainMesh = new THREE.Mesh(gMerge(main), m); mainMesh.frustumCulled = false;
  exterior.add(mainMesh);

  /* the endless city of reading rooms */
  const domeUnit = gMerge([
    gCyl(1, 1, 0.9, 20, 0, 0, 0, EXT_WALL),
    (() => { const g = new THREE.SphereGeometry(1.04, 24, 10, 0, TAU, 0, PI / 2); g.scale(1, 0.9, 1); g.translate(0, 0.9, 0); return tagged(g, EXT_ROOF); })(),
    gCyl(0.13, 0.13, 0.3, 8, 0, 1.78, 0, EXT_WALL), gCyl(0.18, 0.01, 0.36, 8, 0, 2.08, 0, EXT_ROOF), gSphere(0.05, 0, 2.46, 0, EXT_GOLD, 6, 4),
  ]);
  const towerUnit = gMerge([gBox(-0.5, 0.5, 0, 3.2, -0.5, 0.5, EXT_WALL), gBox(-0.58, 0.58, 3.2, 3.35, -0.58, 0.58, EXT_WALL), gCyl(0.62, 0.01, 2.2, 8, 0, 3.35, 0, EXT_ROOF)]);
  const hallUnit = gMerge([gBox(-0.5, 0.5, 0, 0.75, -1.7, 1.7, EXT_WALL), gable(-0.56, 0.56, 0.75, 1.3, -1.74, 1.74, EXT_ROOF)]);
  const rnd = rand(777);
  const domes = [], towers = [], halls = [];
  for (let gx = -22; gx <= 22; gx++) for (let gz = -22; gz <= 22; gz++) {
    const x = gx * 62 + (rnd() - 0.5) * 34, z = -124 + gz * 62 + (rnd() - 0.5) * 34;
    const dist = Math.hypot(x, z + 124);
    if (dist > 1350) continue;
    if ((Math.abs(x) < 52 && z > -250 && z < 100) || dist < 76) continue;
    const r = rnd(), q = rnd() < 0.5 ? 0 : PI / 2;
    if (r < 0.30) { const s = 8 + rnd() * rnd() * 26; domes.push(M4(x, 0, z, rnd(), s, s * (0.8 + rnd() * 0.5), s)); }
    else if (r < 0.52) { const s = 6 + rnd() * 9; towers.push(M4(x, 0, z, q, s, s * (0.9 + rnd() * 1.1), s)); }
    else { const s = 10 + rnd() * 10; halls.push(M4(x, 0, z, q, s, s * (0.9 + rnd() * 0.8), s)); }
    if (rnd() < 0.55) { const s = 3 + rnd() * 5; towers.push(M4(x + (rnd() - 0.5) * 40, 0, z + (rnd() - 0.5) * 40, 0, s, s * (1 + rnd()), s)); }
    if (rnd() < 0.45) { const s = 7 + rnd() * 7; halls.push(M4(x + (rnd() - 0.5) * 44, 0, z + (rnd() - 0.5) * 44, rnd() < 0.5 ? 0 : PI / 2, s, s, s)); }
  }
  for (const [geo, list] of [[domeUnit, domes], [towerUnit, towers], [hallUnit, halls]]) {
    const im = new THREE.InstancedMesh(geo, m, list.length);
    list.forEach((mm, i) => im.setMatrixAt(i, mm));
    im.frustumCulled = false;
    exterior.add(im);
  }
  scene.add(exterior);

  /* seen from high above, the dome's throat glows like a lamp */
  const g = new THREE.CircleGeometry(23.5, 64); g.rotateX(-PI / 2); g.translate(0, 18, ROT.z);
  glowDisc = new THREE.Mesh(g, mat({
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`,
    fragmentShader: `layout(location=0) out highp vec4 outColor; varying vec3 vP; uniform float uTime; ${GLSL_NOISE} void main(){ vec2 r = vP.xz - vec2(0.0,-124.0); float d = length(r)/23.5; float n = fbm2(r*0.45); vec3 col = vec3(0.55,0.24,0.07)*(0.25 + 1.3*n*n)*(1.0 - 0.6*d); col += vec3(1.0,0.55,0.18)*step(0.93, hash12(floor(r*1.1)))*smoothstep(0.35,0.1,length(fract(r*1.1)-0.5)); outColor = vec4(col,1.0); }`,
  }));
  scene.add(glowDisc);
}
