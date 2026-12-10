// ---------- the 4,000 km world-ship ----------
// Built about its own centre (metres).  Its hull is dreadnoughts docked in latitude rows.
const WS = { dir: v3(-0.20, 0.262, -0.944).normalize(), dist: 4.0e7, radius: 2.0e6 };   // a "small moon" in frame 0
WS.center = WS.dir.clone().multiplyScalar(WS.dist);
const WSG = { R: WS.radius };
WSG.N = v3(0.398, -0.899, 0.186).normalize();               // polar axis and direction of travel: away from the star
WSG.n = v3(-0.12, 0.49, 0.86).normalize(); WSG.n.addScaledVector(WSG.N, -0.327 - WSG.N.dot(WSG.n)).normalize();   // the empty berth, latitude ~19 deg south
WSG.e = new V3().crossVectors(WSG.N, WSG.n).normalize();    // east at the berth
WSG.t = new V3().crossVectors(WSG.n, WSG.e).normalize();    // north tangent at the berth
WSG.X = new V3().crossVectors(WSG.N, v3(0, 0, 1)).normalize();
WSG.Z = new V3().crossVectors(WSG.X, WSG.N).normalize();
const wsDirOf = (lat, lon) => v3().addScaledVector(WSG.X, Math.cos(lat) * Math.cos(lon)).addScaledVector(WSG.Z, Math.cos(lat) * Math.sin(lon)).addScaledVector(WSG.N, Math.sin(lat));
const wsLatLon = (d) => [Math.asin(clamp(d.dot(WSG.N), -1, 1)), Math.atan2(d.dot(WSG.Z), d.dot(WSG.X))];
const CANYON_HALF = 0.036, CANYON_DEPTH = 50000, SHIP_LEN_PITCH = 44000, SHIP_ROW_PITCH = 11800;
const [BERTH_LAT, BERTH_LON] = wsLatLon(WSG.n);
// radiator continents: [lat, lon, length (rad of longitude), height]
const WS_WINGS = [];
{
  const R = new Rand(515);
  for (const [lat, n, off] of [[0.78, 5, 0.3], [-0.52, 6, 1.1], [-0.98, 4, 0.2]]) for (let i = 0; i < n; i++) WS_WINGS.push([lat + R.r(-0.04, 0.04), off + i / n * TAU + R.r(-0.1, 0.1), R.r(0.34, 0.56), R.r(130000, 250000)]);
}

// docked-orientation basis for a hull lying along its row: keel down, bow east, nose pitched up like a scale
function wsBerth(lat, lon, lift, pitch = 0.075) {
  const up = wsDirOf(lat, lon);
  const east = new V3().crossVectors(WSG.N, up).normalize();
  const z = east.clone().negate().addScaledVector(up, -pitch).normalize();   // local +Z is the stern
  const y = up.clone().addScaledVector(z, -up.dot(z)).normalize();
  const x = new V3().crossVectors(y, z);
  return basisMat(up.clone().multiplyScalar(WSG.R + lift), x, y, z);
}

// the dreadnought from hundreds of kilometres (1) and from thousands (2)
function buildDreadLOD(level, livery = 0) {
  const near = level === 1;
  const bandA = [MAT.DORANGE, MAT.DTEAL, MAT.DGOLD, MAT.DORANGE][livery], bandB = [MAT.DTEAL, MAT.DORANGE, MAT.DTEAL, MAT.DREAD][livery];
  const g = new GB(near ? 6000 : 200);
  const R = new Rand(61);
  const prism = (secs, sides, mat, cy = -300) => {
    for (let s = 0; s < secs.length - 1; s++) {
      const [z0, r0] = secs[s], [z1, r1] = secs[s + 1];
      for (let i = 0; i < sides; i++) {
        const a0 = (i + 0.5) / sides * TAU, a1 = (i + 1.5) / sides * TAU;
        const P = (a, r, z) => v3(Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, z);
        const m = typeof mat === 'function' ? mat(s, i) : mat;
        g.quad(P(a0, r0, z0), P(a1, r0, z0), P(a1, r1, z1), P(a0, r1, z1), m, s * 9 + i);
      }
    }
  };
  if (near) {
    prism([[-18500, 700], [-14500, 1700], [-9000, 1950], [-6000, 1850], [-2000, 1950], [3000, 1950], [7000, 1850], [11000, 1750], [16000, 1350], [18400, 1050]], 8,
      (s, i) => s === 2 || s === 5 ? bandA : s === 6 || s === 1 ? bandB : (i + s) % 5 === 0 ? MAT.DREADDARK : MAT.DREAD);
  } else {
    prism([[-19000, 300], [-13000, 1900], [-8500, 1900], [-2500, 1900], [3000, 1900], [6500, 1850], [12000, 1850], [18400, 1000]], 5, (s) => s === 2 ? bandA : s === 4 ? bandB : MAT.DREAD);
  }
  // keel
  g.box(TRS(0, -2350, -1000), 5150, 900, 26000, livery === 3 ? bandA : MAT.DREAD, 3);
  // running lamps along the keel edges
  for (const x of [-2600, 2600]) g.box(TRS(x, -1850, -1000), 90, 90, near ? 25000 : 14000, livery % 2 ? MAT.L_CYAN : MAT.L_AMBER, x);
  if (near) {
    for (const x of [-1700, 0, 1700]) g.box(TRS(x, -2810, -1000), 900, 10, 25000, MAT.DECKLIT, x);
    for (let i = 0; i < 46; i++) { const h = R.r(120, 700); g.box(TRS(R.r(-800, 800), 1300 + h / 2, R.r(-11500, 10500)), R.r(160, 520), h, R.r(300, 1400), R.pick([MAT.DREAD, MAT.DREAD, MAT.DREADDARK, MAT.DTEAL]), i); }
    for (const z of [-2600, 5200, 8900]) {
      g.torus(TRS(0, -300, z, PI / 2), 4650, 190, 40, 4, MAT.DREAD, z);
      for (let i = 0; i < 3; i++) { const a = i / 3 * PI; g.rod(v3(Math.cos(a) * 4600, -300 + Math.sin(a) * 4600, z), v3(-Math.cos(a) * 4600, -300 - Math.sin(a) * 4600, z), 70, 4, MAT.METAL, i); }
    }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.sphere(TRS(Math.cos(a) * 1500, -300 + Math.sin(a) * 1400, 11000 + k * 950), 440, 10, 6, i % 3 ? MAT.DREAD : MAT.DGOLD, i); }
    for (const n of DREAD.nozzles) g.lathe(TRS(n.x, n.y, 0, PI / 2), [[260, 18400], [640, 19000], [1000, 20300]], 16, MAT.DREADDARK, 5, { smooth: true });
    g.box(TRS(0, -300, -19400), 2400, 2100, 160, MAT.DREADDARK, 7);
    g.box(TRS(0, 2330, -3950), 900, 300, 760, MAT.DREADDARK, 12);
  } else {
    prism([[17500, 900], [20300, 2100]], 5, MAT.DREADDARK);
  }
  for (const deg of near ? [10, 55, 125, 170] : [20, 160]) {
    const a = deg * DEG, c = Math.cos(a), s = Math.sin(a);
    const P = (r, z) => v3(c * r, -300 + s * r, z);
    g.quad(P(1700, 12400), P(1700, 18100), P(4900, 18100), P(4900, 12400), MAT.DRAD, deg);
    g.quad(P(1700, 12400), P(4900, 12400), P(4900, 18100), P(1700, 18100), MAT.DRAD, deg + 5);
  }
  return g.build();
}

const WS_SURF_FRAG = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec2 vMat; in vec3 vObj;
uniform float uTime; uniform vec3 uAxis, uAx, uAz;
${GLSL_COMMON}
${GLSL_NOISE}
${GLSL_LIGHT}
${GLSL_OUT}
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(-vW);
  int mat = int(vMat.x + 0.5);
  // surface coordinates in kilometres
  float lat = asin(clamp(dot(normalize(vObj), uAxis), -1.0, 1.0));
  float lon = atan(dot(vObj, uAz), dot(vObj, uAx));
  vec2 km = vec2(lon*2000.0*max(cos(lat),0.05), lat*2000.0);
  float fw = max(length(fwidth(vObj))/1000.0, 1e-4);
  vec3 albedo = vec3(0.27,0.275,0.29); float rough = 0.5, metal = 0.25; vec3 emis = vec3(0.0);
  float district = smoothstep(-0.05, 0.4, fbm3(vObj/260000.0 + 5.0, 4));
  float night = 1.0 - smoothstep(-0.06, 0.22, dot(normalize(vObj), uSunDir));
  vec3 hueD = mix(vec3(1.0,0.55,0.18), vec3(0.2,0.75,1.0), smoothstep(0.0,0.25,noise3(vObj/520000.0+11.0)));
  hueD = mix(hueD, vec3(1.0,0.3,0.6), smoothstep(0.2,0.4,noise3(vObj/390000.0+31.0)));
  if(mat == 0 || mat == 1){
    // plates, trunk conduits and city blocks under the docked fleet
    vec2 cell = floor(km/vec2(52.0,23.0)); float hs = h21(cell);
    albedo *= 0.55 + 0.9*hs;
    if(hs > 0.9) albedo = vec3(0.35,0.13,0.03); else if(hs < 0.07) albedo = vec3(0.03,0.16,0.18);
    vec2 g = abs(fract(km/vec2(52.0,23.0))-0.5)*vec2(52.0,23.0);
    float road = smoothstep(0.9+fw, 0.9-fw, min(26.0-g.x, 11.5-g.y));
    road = mix(road, 0.07, smoothstep(2.0, 9.0, fw));
    vec2 c2 = floor(km/vec2(3.4,2.6)); float lit = step(0.62 - 0.4*district, h21(c2+7.0));
    vec2 f2 = abs(fract(km/vec2(3.4,2.6))-0.5);
    float dots = lit*step(max(f2.x,f2.y), 0.17);
    dots = mix(dots, 0.115*(0.25+district), smoothstep(0.5, 2.0, fw));
    emis = hueD*(dots*2.2*district + road*0.8*(0.3+district))*(0.12 + 1.0*night);
    if(mat == 1){
      // canyon walls and floor: decks, bays and lamps stacked 50 km deep
      float depth = (2000000.0 - length(vObj))/1000.0;
      float deck = step(0.5, fract(depth/3.1));
      vec2 wc = floor(vec2(km.x/4.2, depth/3.1));
      float on = step(0.45, h21(wc + 3.0));
      float wx = step(abs(fract(km.x/4.2)-0.5), 0.38);
      float w = mix(on*wx*deck, 0.2, smoothstep(0.7, 3.0, fw));
      vec3 wcol = h21(wc*0.13+9.0) < 0.65 ? vec3(1.0,0.58,0.22) : vec3(0.3,0.8,1.0);
      albedo = vec3(0.1,0.095,0.09)*(0.6+0.8*h21(wc));
      emis = wcol*w*1.9 + vec3(0.5,0.25,0.1)*smoothstep(35.0,50.0,depth)*0.35;
    }
  }
  vec3 direct, ambient;
  shadeSurface(vW, N, N, V, albedo, rough, metal, vec3(0.04), direct, ambient);
  gDirect = vec4(direct + emis, 1.0);
  gAmbient = vec4(ambient, 1.0);
  gNormal = vec4(N, 1.0);
}`;

const WS_RAD_FRAG = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec2 vMat; in vec3 vObj;
uniform float uTime;
${GLSL_COMMON}
${GLSL_NOISE}
${GLSL_LIGHT}
${GLSL_OUT}
void main(){
  vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vW);
  vec2 km = vUv/1000.0;
  float fw = max(length(fwidth(km)), 1e-4);
  vec2 cell = floor(km/vec2(17.0,11.0));
  float T = 1180.0 - 260.0*sat(km.y/230.0) + 90.0*h21(cell+vMat.y) - 40.0;
  float pipe = mix(smoothstep(0.5+fw,0.5-fw, abs(fract(km.x/3.4)-0.5)*3.4), 0.29, smoothstep(0.6,2.0,fw));
  T += pipe*90.0;
  vec2 g = abs(fract(km/vec2(17.0,11.0))-0.5)*vec2(17.0,11.0);
  float frame = mix(smoothstep(0.55+fw,0.55-fw, min(8.5-g.x, 5.5-g.y)), 0.16, smoothstep(1.5,6.0,fw));
  float spar = mix(smoothstep(1.6+fw,1.6-fw, abs(fract(km.x/119.0)-0.5)*119.0), 0.03, smoothstep(4.0,14.0,fw));
  if(h21(cell+9.0+vMat.y) < 0.05) T -= 280.0;
  float G = T < 1000.0 ? mix(0.011, 0.05, sat((T-800.0)/200.0)) : T < 1200.0 ? mix(0.05, 0.095, (T-1000.0)/200.0) : mix(0.095, 0.141, sat((T-1200.0)/200.0));
  vec3 emis = vec3(1.0, G*1.7, 0.006)*exp((T-1100.0)/105.0)*0.55*(1.0 - 0.85*frame)*(1.0-0.9*spar);
  vec3 albedo = mix(vec3(0.03), vec3(0.4,0.36,0.3), max(frame, spar));
  vec3 direct, ambient;
  shadeSurface(vW, N, N, V, albedo, 0.45, 0.4, vec3(0.04), direct, ambient);
  gDirect = vec4(direct + emis, 1.0);
  gAmbient = vec4(ambient, 1.0);
  gNormal = vec4(N, 1.0);
}`;

const WS_VERT = /* glsl */`
in vec2 aMat; out vec3 vW; out vec3 vN; out vec2 vUv; out vec2 vMat; out vec3 vObj;
void main(){
  vec4 w = modelMatrix*vec4(position,1.0);
  vW = w.xyz; vN = mat3(modelMatrix)*normal; vUv = uv; vMat = aMat; vObj = position;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

// auroral curtains: emission in oxygen green low down and violet nitrogen higher up
const AURORA_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec2 vMat; in vec3 vObj;
uniform float uTime; uniform float uGain;
${GLSL_NOISE}
out vec4 o;
void main(){
  if(-(viewMatrix*vec4(vW,1.0)).z > sceneViewZ()) discard;
  float a = vUv.x, h = vUv.y;
  float t = uTime*6.2831853/40.0;
  vec3 q = vec3(cos(a), sin(a), 0.0);
  float fold = noise3(q*9.0 + vec3(cos(t),sin(t),0.0)*0.7 + vMat.y);
  float rays = pow(sat01(0.5 + 1.1*noise3(q*85.0 + fold*2.0 + vec3(0.0,0.0,vMat.y+sin(t*3.0)*0.6))), 3.0);
  float patch_ = smoothstep(-0.1, 0.35, noise3(q*3.0 + vMat.y*3.0 + vec3(sin(t),0.0,cos(t))*0.4));
  float low = exp(-pow((h-0.16)/0.12, 2.0)), high = smoothstep(0.1,0.35,h)*exp(-max(h-0.3,0.0)*3.4);
  vec3 col = vec3(0.12,1.0,0.35)*low*(0.5+rays) + vec3(0.55,0.12,1.0)*high*rays*1.2;
  o = vec4(col*patch_*uGain, 0.0);
}`.replace('uniform float uTime; uniform float uGain;', 'uniform float uTime; uniform float uGain;\nfloat sat01(float x){ return clamp(x,0.0,1.0); }\n' + GLSL_TRANS);

function buildWorldShip(dreadMat) {
  const root = new THREE.Group(), trans = new THREE.Group();
  const R = new Rand(909);
  const surfU = Object.assign({ uAxis: { value: WSG.N }, uAx: { value: WSG.X }, uAz: { value: WSG.Z } }, U);
  const surfMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: surfU, vertexShader: WS_VERT, fragmentShader: WS_SURF_FRAG, side: THREE.DoubleSide });
  // ---- hull substrate with the equatorial hangar canyon cut into it ----
  {
    const g = new GB(300000);
    const SEG = 720;
    const band = (lat0, lat1, r0, r1, mat, n) => {
      for (let j = 0; j < n; j++) {
        const la = lerp(lat0, lat1, j / n), lb = lerp(lat0, lat1, (j + 1) / n);
        const ra = lerp(r0, r1, j / n), rb = lerp(r0, r1, (j + 1) / n);
        const first = g.n;
        for (let i = 0; i <= SEG; i++) {
          const lon = i / SEG * TAU;
          for (const [lat, r] of [[la, ra], [lb, rb]]) {
            const d = wsDirOf(lat, lon);
            const nr = r0 === r1 ? d : wsDirOf((lat0 + lat1) / 2 > 0 ? -PI / 2 : PI / 2, 0);
            g.v(d.x * r, d.y * r, d.z * r, nr.x, nr.y, nr.z, 0, 0, mat, 0);
          }
        }
        for (let i = 0; i < SEG; i++) { const a = first + i * 2; g.quadI(a, a + 2, a + 3, a + 1); }
      }
    };
    const R0 = WSG.R - 2600;
    band(CANYON_HALF, PI / 2, R0, R0, 0, 90);
    band(-PI / 2, -CANYON_HALF, R0, R0, 0, 90);
    band(-CANYON_HALF * 0.55, CANYON_HALF * 0.55, R0 - CANYON_DEPTH, R0 - CANYON_DEPTH, 1, 6);
    band(CANYON_HALF * 0.55, CANYON_HALF, R0 - CANYON_DEPTH, R0, 1, 8);
    band(-CANYON_HALF, -CANYON_HALF * 0.55, R0, R0 - CANYON_DEPTH, 1, 8);
    // bridges and docking spurs across the canyon
    for (let i = 0; i < 420; i++) {
      const lon = R.r(0, TAU), depth = R.r(2000, 40000);
      const a = wsDirOf(-CANYON_HALF * 0.9, lon).multiplyScalar(R0 - depth), b = wsDirOf(CANYON_HALF * R.r(-0.2, 0.9), lon + R.r(-0.004, 0.004)).multiplyScalar(R0 - depth);
      g.rod(a, b, R.r(300, 1100), 4, 1, i);
    }
    // towers along both rims
    for (let i = 0; i < 2600; i++) {
      const s = R.sign(), lon = R.r(0, TAU), d = wsDirOf(s * (CANYON_HALF + R.r(0.001, 0.006)), lon);
      const east = new V3().crossVectors(WSG.N, d).normalize();
      const h = R.r(2000, 14000) * (R.n() < 0.04 ? 2.4 : 1);
      g.box(basisMat(d.clone().multiplyScalar(R0 + h / 2), east, d, new V3().crossVectors(east, d)), R.r(900, 5200), h, R.r(900, 3600), 1, i);
    }
    const m = new THREE.Mesh(g.build(), surfMat); m.name = 'wsHull'; m.frustumCulled = false; root.add(m);
  }
  // ---- the docked fleet ----
  {
    const near = [[], [], [], []], far = [[], [], [], []];
    const berthDir = WSG.n;
    const rowStep = SHIP_ROW_PITCH / WSG.R;
    const nRows = Math.floor(1.38 / rowStep);
    for (let s = -1; s <= 1; s += 2) for (let j = 0; j < nRows; j++) {
      const lat = s * (CANYON_HALF + 0.012 + j * rowStep);
      const count = Math.floor(TAU * WSG.R * Math.cos(lat) / SHIP_LEN_PITCH);
      // rows are phased so that the berth lands exactly in one of them
      const berthRow = Math.abs(lat - BERTH_LAT) < rowStep / 2;
      const phase = R.n();
      for (let i = 0; i < count; i++) {
        const lon = BERTH_LON + (i + (berthRow ? 0 : phase + R.r(-0.07, 0.07))) / count * TAU;
        const la = berthRow ? BERTH_LAT : lat + R.r(-0.0004, 0.0004) + (vnoise(i * 0.09, lat * 180.0, 2.7) - 0.5) * 0.0042 * sstep(0.35, 0.7, Math.abs(lat));
        const d = wsDirOf(la, lon);
        const c = d.dot(berthDir);
        if (c > Math.cos(0.004)) continue;                      // the empty berth
        let blocked = false;
        for (const [wl, wo, len] of WS_WINGS) { const dl = Math.atan2(Math.sin(lon - wo), Math.cos(lon - wo)); if (Math.abs(la - wl) < 0.018 && Math.abs(dl) < len / 2) blocked = true; }
        if (blocked || R.n() < 0.035) continue;                 // a few berths are away
        const lift = 2800 + R.r(-250, 650);
        const M = wsBerth(la, lon, lift, 0.075 + R.r(-0.006, 0.006));
        const s2 = 0.98 + R.r(-0.03, 0.03);
        M.scale(v3(s2, s2, s2));
        // liveries gather in squadrons
        const sq = vnoise(lon * 34 + 40, la * 60 + 40, 3.1) + 0.25 * R.n();
        (c > Math.cos(0.21) ? near : far)[sq < -0.12 ? 1 : sq < 0.2 ? 0 : sq < 0.38 ? 2 : 3].push(M);
      }
    }
    WSG.count = 0;
    for (let k = 0; k < 4; k++) for (const [lvl, list] of [[1, near[k]], [2, far[k]]]) {
      if (!list.length) continue;
      const m = instanced(buildDreadLOD(lvl, k), dreadMat, list); m.frustumCulled = false; root.add(m);
      WSG.count += list.length;
    }
  }
  // ---- radiator continents ----
  {
    const radMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: WS_VERT, fragmentShader: WS_RAD_FRAG, side: THREE.DoubleSide });
    const g = new GB(40000);
    const spars = new GB(60000);
    WS_WINGS.forEach(([lat, lon, len, height], k) => {
      const panels = 5;
      for (let p = 0; p < panels; p++) {
        const l0 = lon - len / 2 + p / panels * len, l1 = lon - len / 2 + (p + 0.93) / panels * len;
        const n = 14;
        for (let i = 0; i < n; i++) {
          const A = (f, h) => {
            const lo = lerp(l0, l1, f), d = wsDirOf(lat, lo);
            // fins lean toward the equator so that they show their faces
            const lean = wsDirOf(lat - Math.sign(lat) * h / WSG.R * 0.9, lo);
            return lean.multiplyScalar(WSG.R + 3000 + h);
          };
          const f0 = i / n, f1 = (i + 1) / n;
          const a = A(f0, 0), b = A(f1, 0), c = A(f1, height), d = A(f0, height);
          const nn = vsub(b, a).cross(vsub(d, a)).normalize();
          const uu = (f) => f * (l1 - l0) * WSG.R * Math.cos(lat) + p * 100000;
          const i0 = g.v(a.x, a.y, a.z, nn.x, nn.y, nn.z, uu(f0), 0, 0, k + p), i1 = g.v(b.x, b.y, b.z, nn.x, nn.y, nn.z, uu(f1), 0, 0, k + p);
          const i2 = g.v(c.x, c.y, c.z, nn.x, nn.y, nn.z, uu(f1), height, 0, k + p), i3 = g.v(d.x, d.y, d.z, nn.x, nn.y, nn.z, uu(f0), height, 0, k + p);
          g.quadI(i0, i1, i2, i3);
          if (i === 0) spars.rod(a, d, 2600, 6, MAT.DREADDARK, k);
          if (i % 4 === 0) spars.sphere(TRS(d.x, d.y, d.z), 1800, 6, 4, MAT.L_STROBE, k * 20 + i);
          spars.rod(d, c, 900, 4, MAT.METAL, k);
        }
      }
    });
    const m = new THREE.Mesh(g.build(), radMat); m.name = 'wsRad'; m.frustumCulled = false; root.add(m); WSG.noShadow = [m];
    const s = new THREE.Mesh(spars.build(), dreadMat); s.frustumCulled = false; root.add(s);
  }
  // ---- polar crowns and the south-polar drive ----
  {
    const g = new GB(60000);
    for (const s of [1, -1]) {
      const axis = WSG.N.clone().multiplyScalar(s);
      for (let k = 0; k < 5; k++) {
        const ang = 0.19 - k * 0.036;
        const r = Math.sin(ang) * WSG.R, h = Math.cos(ang) * WSG.R;
        g.torus(alignY(axis.clone().multiplyScalar(h + 6000 + k * 5000), axis), r, 5200, 160, 6, k % 2 ? MAT.DREADDARK : MAT.DREAD, k);
        for (let i = 0; i < 90; i++) {
          const a = i / 90 * TAU;
          const side = new V3().crossVectors(axis, WSG.X).normalize(), side2 = new V3().crossVectors(axis, side);
          const p = axis.clone().multiplyScalar(h + 10000 + k * 5000).addScaledVector(side, Math.cos(a) * r).addScaledVector(side2, Math.sin(a) * r);
          g.box(TRS(p.x, p.y, p.z), 7000, 7000, 7000, i % 9 === 0 ? MAT.L_WHITE : i % 3 === 0 ? MAT.DWINDOW : MAT.DREAD, i);
        }
      }
    }
    const down = WSG.N.clone().negate();
    const base = down.clone().multiplyScalar(WSG.R);
    const M = alignY(base, down);
    g.lathe(M, [[150000, -2000], [175000, 40000], [235000, 120000]], 96, MAT.DREADDARK, 3, { smooth: true });
    g.lathe(M, [[225000, 120000], [165000, 40000], [60000, 4000], [0, 3000]], 96, MAT.FURNACE, 4, { smooth: true });
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU;
      const side = new V3().crossVectors(down, WSG.X).normalize(), side2 = new V3().crossVectors(down, side);
      const P = (r, h) => down.clone().multiplyScalar(WSG.R + h).addScaledVector(side, Math.cos(a) * r).addScaledVector(side2, Math.sin(a) * r);
      g.rod(P(330000, -26000), P(238000, 122000), 5000, 6, MAT.METAL, i);
      g.sphere(TRS(...P(238000, 128000).toArray()), 5200, 8, 6, MAT.L_AMBER, i);
    }
    const m = new THREE.Mesh(g.build(), dreadMat); m.frustumCulled = false; root.add(m);
    WSG.nozzle = down.clone().multiplyScalar(WSG.R + 60000);
    const plume = makePlume({ r0: 190000, len: 15000000, spread: 0.035, color: LINES.Na, gain: 1.4, coreLen: 4200000, sheathLen: 8000000, turb: 9.5 / 190000 });
    plume.position.copy(WSG.nozzle);
    plume.quaternion.setFromUnitVectors(v3(0, 0, -1), down);
    trans.add(plume);
    WSG.plume = plume;
  }
  // ---- auroras ----
  {
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: Object.assign({ uGain: { value: 0.5 } }, U, TRANS), vertexShader: WS_VERT, fragmentShader: AURORA_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    const g = new GB(30000);
    for (const [s, colat, h, k] of [[1, 0.30, 230000, 1], [1, 0.36, 170000, 2], [-1, 0.33, 260000, 3], [-1, 0.41, 160000, 4]]) {
      const n = 360, first = g.n;
      for (let i = 0; i <= n; i++) {
        const a = i / n * TAU;
        const c = colat * (1 + 0.14 * Math.sin(a * 5 + k) + 0.07 * Math.sin(a * 13 + k * 3));
        const d = wsDirOf(s * (PI / 2 - c), a);
        for (const [f, rr] of [[0, WSG.R + 20000], [1, WSG.R + 20000 + h]]) g.v(d.x * rr, d.y * rr, d.z * rr, d.x, d.y, d.z, a, f, 0, k * 3.7);
      }
      for (let i = 0; i < n; i++) { const a = first + i * 2; g.quadI(a, a + 2, a + 3, a + 1); }
    }
    const m = new THREE.Mesh(g.build(), mat); m.frustumCulled = false; trans.add(m);
    WSG.aurora = mat;
  }
  // ---- vented gas: a faint skin of light around the limb ----
  {
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: Object.assign({ uCentre: { value: v3() }, uK: { value: 1 } }, U),
      vertexShader: 'out vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`
        precision highp float; in vec3 vW; uniform vec3 uCentre, uSunDir; uniform float uK; out vec4 o;
        void main(){
          vec3 rd = normalize(vW);
          float b = dot(rd, uCentre);
          vec3 q = rd*b - uCentre;
          float h = (length(q) - 2000000.0)/1000.0;       // kilometres above the hull at closest approach
          if(b <= 0.0) discard;
          vec3 n = normalize(q);
          float lit = smoothstep(-0.35, 0.6, dot(n, uSunDir));
          float d = h > 0.0 ? exp(-h/26.0) : exp(h/9.0)*0.8;
          vec3 col = mix(vec3(0.03,0.06,0.2), vec3(0.14,0.55,0.8), lit)*d*0.55;
          col += vec3(0.9,0.4,0.12)*d*exp(-pow(dot(n,uSunDir)/0.2,2.0))*0.18;
          o = vec4(col*uK, 0.0);
        }`,
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(WSG.R + 120000, 6), mat); m.frustumCulled = false; trans.add(m);
    WSG.gas = mat;
  }
  // ---- traffic: ships crawling along the canyon and over the hull ----
  {
    const n = 9000;
    const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const canyon = i < 5200;
      const lat = canyon ? R.r(-CANYON_HALF * 0.7, CANYON_HALF * 0.7) : R.r(-1.3, 1.3);
      const alt = canyon ? -R.r(1000, 42000) : R.r(12000, 90000);
      a.set([lat, R.r(0, TAU), alt, canyon ? 0 : 1], i * 4);
      const t = R.n();
      b.set([R.sign() * (1 + R.i(0, 2)), t < 0.5 ? 0 : t < 0.8 ? 1 : 2, R.r(0.5, 1.5), 0], i * 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aA', new THREE.BufferAttribute(a, 4));
    geo.setAttribute('aB', new THREE.BufferAttribute(b, 4));
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: Object.assign({ uAxis: { value: WSG.N }, uAx: { value: WSG.X }, uAz: { value: WSG.Z }, uPix: { value: 1000 } }, U, TRANS),
      vertexShader: /* glsl */`
        in vec4 aA, aB; uniform vec3 uAxis, uAx, uAz; uniform float uTime, uPix; out vec3 vC; out float vZ;
        void main(){
          float lon = aA.y + aB.x*uTime*6.2831853/40.0*0.06;
          float lat = aA.x, r = 2000000.0 - 2600.0 + aA.z;
          vec3 p = (uAx*cos(lat)*cos(lon) + uAz*cos(lat)*sin(lon) + uAxis*sin(lat))*r;
          vec4 w = modelMatrix*vec4(p,1.0);
          gl_Position = projectionMatrix*viewMatrix*w;
          vZ = -(viewMatrix*w).z;
          float px = 900.0*aB.z*uPix/max(length(w.xyz), 1.0);
          gl_PointSize = clamp(px, 1.0, 5.0);
          vC = (aB.y < 0.5 ? vec3(1.0,0.66,0.3) : aB.y < 1.5 ? vec3(0.35,0.85,1.0) : vec3(1.0,0.3,0.55))*clamp(px, 0.12, 1.0)*2.4;
        }`,
      fragmentShader: 'precision highp float; in vec3 vC; in float vZ; out vec4 o;\n' + GLSL_TRANS + /* glsl */`
      void main(){ if(vZ > sceneViewZ()) discard; vec2 q = gl_PointCoord*2.0-1.0; o = vec4(vC*exp(-dot(q,q)*2.5), 0.0); }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; trans.add(pts);
    WSG.traffic = mat;
  }
  WSG.group = root; WSG.trans = trans;
  return WSG;
}
