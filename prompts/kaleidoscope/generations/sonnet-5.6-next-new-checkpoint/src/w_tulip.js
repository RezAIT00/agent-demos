// ---------- place 0: the tulip field (also flown through at full scale) ----------
const TULIP_PAL = [0xe0102c, 0xffc400, 0xff4f9a, 0x7a1cc0, 0xffd21a, 0xd9123a, 0x9b2fd6, 0xff77b2].map(lin);
const TF = {
  fields: [[-8.4, 11.6], [-66, -19], [25, 99]],
  stripeW: 3.1, canal: [-16.2, -8.8], dyke: [12.4, 23.0], path: 17.6,
  mill: [-24.5, 0, -52],
};
const stripeIndex = (x) => Math.floor((x + 100) / TF.stripeW);

function tulipGround(x, z) {
  let y = 0.015 * noise2(x * 1.3, z * 0.11);
  const [c0, c1] = TF.canal;
  if (x > c0 - 1.2 && x < c1 + 1.2) y = -1.3 * smooth(c0 - 0.9, c0 + 0.6, x) * (1 - smooth(c1 - 0.6, c1 + 0.9, x)) + 0.1 * Math.max(0, 1 - Math.abs(x - c0 + 0.8) / 0.6) + 0.1 * Math.max(0, 1 - Math.abs(x - c1 - 0.8) / 0.6);
  const [d0, d1] = TF.dyke;
  if (x > d0 && x < d1) y = 3.1 * smooth(d0, d0 + 3.8, x) * (1 - smooth(d1 - 3.8, d1, x));
  return y;
}

function tulipFlowerGeo(lod, rnd) {
  const gb = new GB();
  const green = lin(0x4f8a26), leafC = lin(0x3f7d2a);
  const stemTop = 0.37, H = 0.105, R = 0.04;
  if (lod === 0) {
    gb.tube([[0, 0, 0], [0.006, 0.13, 0.004], [0.002, 0.26, -0.002], [0, stemTop, 0]], 0.0065, 6, { color: green, rough: 0.55, trans: 0.4, aux: 1 }, { cap: false });
    for (let k = 0; k < 6; k++) {
      const inner = k % 2, a0 = (k / 6) * TAU + inner * 0.05, open = 1 + (rnd() - 0.5) * 0.12;
      gb.surface((u, v) => {
        const w = 0.78 * Math.pow(Math.max(Math.sin(PI * Math.min(0.985, v * 0.86 + 0.09)), 0), 0.55) * (1 - Math.pow(v, 5) * 0.75);
        const a = a0 + (u - 0.5) * 2 * w;
        const prof = (0.12 + 0.95 * Math.sin(Math.min(v * 0.9, 1) * PI * 0.66)) * R;
        const r = prof * (inner ? 0.86 : 1.02) * open * (1 + 0.1 * Math.cos((u - 0.5) * PI)) + (v > 0.8 ? (v - 0.8) * 0.05 * (open - 0.9) : 0);
        const y = stemTop - 0.004 + H * v * (inner ? 1.04 : 1) - H * 0.07 * Math.pow((u - 0.5) * 2, 2) * v;
        return [Math.cos(a) * r, y, Math.sin(a) * r];
      }, 6, 7, (u, v) => {
        const streak = 0.9 + 0.2 * Math.sin(u * 23 + k * 3) * (1 - v * 0.5);
        const c = cmul([1, 1, 1], (0.62 + 0.5 * smooth(0.0, 0.55, v)) * streak * (1 + 0.18 * Math.pow(Math.abs(u - 0.5) * 2, 3)));
        return { color: c, rough: 0.42, trans: 0.75, ao: 0.55 + 0.45 * v };
      });
    }
    for (let i = 0; i < 3; i++) { // anthers
      const a = i * 2.1;
      gb.tube([[0, stemTop, 0], [Math.cos(a) * 0.012, stemTop + 0.045, Math.sin(a) * 0.012]], 0.0022, 4, { color: lin(0x3a2a08), rough: 0.7, aux: 1 });
    }
    for (let i = 0; i < 2; i++) {
      const a = i * 2.6 + rnd(), len = 0.26 + rnd() * 0.08, w = 0.032 + rnd() * 0.012;
      gb.surface((u, v) => {
        const out = 0.012 + 0.09 * v * v, y = len * v * (1 - 0.18 * v);
        const ww = w * Math.sin(PI * (v * 0.92 + 0.06)) * (u - 0.5) * 2;
        return [Math.cos(a) * out - Math.sin(a) * ww, y + Math.abs(u - 0.5) * 0.03 * (1 - v), Math.sin(a) * out + Math.cos(a) * ww];
      }, 2, 6, (u, v) => ({ color: cmul(leafC, 0.75 + 0.5 * v + (Math.abs(u - 0.5) < 0.1 ? 0.15 : 0)), rough: 0.5, trans: 0.55, aux: 1, ao: 0.35 + 0.65 * v, wind: 0.006 * v * v }));
    }
  } else {
    gb.surface((u, v) => {
      const a = u * TAU;
      const prof = (0.18 + 0.92 * Math.sin(v * PI * 0.64)) * R * 1.12 * (v > 0.85 ? 1 - (v - 0.85) * 1.2 + 0.18 * Math.max(0, Math.cos(a * 3)) : 1);
      const y = stemTop - 0.005 + H * v * (1 + (v > 0.9 ? 0.14 * Math.cos(a * 3) : 0));
      return [Math.cos(a) * prof, y, Math.sin(a) * prof];
    }, 6, 3, (u, v) => ({ color: cmul([1, 1, 1], 0.68 + 0.45 * v), rough: 0.45, trans: 0.7, ao: 0.6 + 0.4 * v }));
    for (const a of [0, PI / 2]) {
      const dx = Math.cos(a) * 0.007, dz = Math.sin(a) * 0.007;
      gb.poly([[-dx, 0, -dz], [dx, 0, dz], [dx, stemTop, dz], [-dx, stemTop, -dz]], { color: green, rough: 0.6, trans: 0.4, aux: 1 }, [Math.sin(a), 0.4, Math.cos(a)]);
    }
    for (let i = 0; i < 2; i++) {
      const a = i * 2.9 + 0.7;
      gb.poly([[0, 0.02, 0], [Math.cos(a) * 0.075 - Math.sin(a) * 0.035, 0.17, Math.sin(a) * 0.075 + Math.cos(a) * 0.035], [Math.cos(a) * 0.11, 0.27, Math.sin(a) * 0.11], [Math.cos(a) * 0.075 + Math.sin(a) * 0.035, 0.17, Math.sin(a) * 0.075 - Math.cos(a) * 0.035]],
        { color: leafC, rough: 0.55, trans: 0.55, aux: 1, ao: 0.7 }, [Math.cos(a) * 0.5, 0.8, Math.sin(a) * 0.5]);
    }
  }
  // wind: the whole plant leans, more near the head
  const g = gb.build();
  const P = g.attributes.position, E = g.attributes.aExt;
  for (let i = 0; i < P.count; i++) E.setX(i, 0.034 * Math.pow(clamp(P.getY(i) / 0.45), 2));
  return g;
}

function windmillGeo(gb, rnd, small = false) {
  const brick = lin(0xa04a2e), wood = lin(0x6b4a2f), dark = lin(0x2c241e), white = lin(0xe9e4d6), green = lin(0x2e6b48), thatch = lin(0x6e5a3a);
  // brick plinth and octagonal tower
  gb.lathe([[0, 0], [4.6, 0], [4.3, 0.5], [4.15, 4.4], [4.35, 4.5], [4.35, 4.75], [4.0, 4.8], [2.75, 11.6], [2.95, 11.75], [2.95, 12.05], [0, 12.05]], 8,
    (u, i, r, y) => ({ color: i === 3 || i === 4 || i === 7 || i === 8 ? white : brick, rough: 0.92, tex: i === 3 || i === 7 ? 12 : 2, ao: 0.6 + 0.4 * smooth(0, 3, y) }));
  // gallery deck and railing
  gb.lathe([[4.05, 4.75], [5.45, 4.75], [5.45, 4.95], [4.0, 4.95]], 16, { color: wood, rough: 0.85, tex: 1 });
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    gb.box([Math.cos(a) * 5.3, 5.45, Math.sin(a) * 5.3], [0.09, 1.0, 0.09], { color: white, rough: 0.7 }, [0, -a, 0]);
    const a2 = ((i + 0.5) / 32) * TAU;
    gb.box([Math.cos(a2) * 5.27, 5.93, Math.sin(a2) * 5.27], [0.08, 0.1, 1.06], { color: white, rough: 0.7 }, [0, -a2, 0]);
    if (i % 4 === 0) gb.tube([[Math.cos(a) * 5.1, 4.75, Math.sin(a) * 5.1], [Math.cos(a) * 4.2, 3.2, Math.sin(a) * 4.2]], 0.09, 6, { color: wood, rough: 0.8, tex: 1 });
  }
  // windows and doors
  const face = (ang, y, w, h, r, door) => {
    gb.push(M4([Math.cos(ang) * r, y, Math.sin(ang) * r], [0, PI / 2 - ang, 0]));
    gb.box([0, 0, 0], [w + 0.18, h + 0.18, 0.16], { color: white, rough: 0.6 });
    gb.box([0, 0, 0.07], [w, h, 0.06], { color: door ? green : lin(0x1d2a38), rough: door ? 0.6 : 0.08 });
    if (!door) { gb.box([0, 0, 0.11], [0.05, h, 0.03], { color: white, rough: 0.6 }); gb.box([0, 0, 0.11], [w, 0.05, 0.03], { color: white, rough: 0.6 }); }
    else gb.box([0, h / 2 + 0.2, 0.05], [w + 0.4, 0.18, 0.28], { color: white, rough: 0.6 });
    gb.pop();
  };
  const A = PI / 8;
  face(A + PI / 4, 1.15, 1.2, 2.2, 4.03, true);
  face(A, 2.4, 0.75, 0.95, 3.94, false); face(A + PI / 2, 2.4, 0.75, 0.95, 3.94, false);
  face(A + PI / 4, 7.4, 0.7, 0.9, 3.22, false); face(A, 9.6, 0.55, 0.7, 2.76, false); face(A + PI / 2, 8.2, 0.55, 0.7, 3.02, false);
  // cap
  gb.ellipsoid([0, 12.0, 0], [3.05, 2.5, 3.5], (u, v) => ({ color: cjit(thatch, rnd, 0.15), rough: 0.95, tex: 1 }), 24, 12, (x, y) => (y < 0 ? 0.35 + 0.65 * (1 + y * 3 > 0 ? 1 + y * 3 : 0) : 1));
  gb.lathe([[3.1, 12.0], [3.2, 12.15], [3.0, 12.35]], 24, { color: green, rough: 0.6 });
  // tail pole used to turn the cap
  gb.tube([[0, 12.6, -3.0], [0, 5.2, -6.8]], 0.16, 6, { color: wood, rough: 0.8, tex: 1 });
  gb.tube([[1.6, 12.2, -2.2], [0, 7.5, -5.6]], 0.1, 5, { color: wood, rough: 0.8 });
  gb.tube([[-1.6, 12.2, -2.2], [0, 7.5, -5.6]], 0.1, 5, { color: wood, rough: 0.8 });
  gb.tube([[0, 13.0, 2.6], [0, 13.0, 4.5]], 0.34, 10, { color: dark, rough: 0.6 });
  return gb;
}

function sailsGeo(rnd) {
  const gb = new GB();
  const wood = lin(0x7a5535), white = lin(0xede7d8), cloth = lin(0xd9cdb0), red = lin(0xb8352b);
  gb.cylinder([0, -0.3, 0], 0.55, 0.55, 0.6, 12, { color: red, rough: 0.55 });
  for (let k = 0; k < 4; k++) {
    gb.push(M4([0, 0, 0], [0, 0, (k * PI) / 2]));
    gb.box([0, 5.4, 0.1], [0.26, 10.8, 0.2], { color: wood, rough: 0.8, tex: 1 });
    // lattice frame
    for (let i = 0; i <= 16; i++) {
      const y = 2.2 + i * 0.53;
      gb.box([0.92, y, 0.04 + i * 0.002], [1.95, 0.07, 0.07], { color: white, rough: 0.7 });
    }
    for (const x of [0.62, 1.25, 1.9]) gb.box([x, 6.45, 0.07], [0.07, 8.55, 0.06], { color: white, rough: 0.7 });
    // sail cloth, partly furled, gently billowed
    gb.surface((u, v) => {
      const w = 1.72 * (0.28 + 0.72 * smooth(0.25, 0.5, v));
      return [0.17 + u * w, 2.3 + v * 8.2, -0.03 - Math.sin(u * PI) * 0.13 * (0.5 + 0.5 * Math.sin(v * 9))];
    }, 8, 20, (u, v) => ({ color: cjit(cloth, rnd, 0.06), rough: 0.9, trans: 0.45, tex: 12 }));
    gb.box([-0.34, 6.6, 0.04], [0.42, 8.0, 0.05], { color: wood, rough: 0.8 });
    gb.pop();
  }
  return gb;
}

function bikeGeo(color) {
  const gb = new GB(), met = { color: lin(0x1c1c1e), rough: 0.35, metal: 0.4 }, fr = { color, rough: 0.35, metal: 0.2 };
  for (const z of [-0.55, 0.55]) {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU; pts.push([0, 0.34 + Math.sin(a) * 0.32, z + Math.cos(a) * 0.32]); }
    gb.tube(pts, 0.028, 5, met, { cap: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI; gb.tube([[0, 0.34 + Math.sin(a) * 0.3, z + Math.cos(a) * 0.3], [0, 0.34 - Math.sin(a) * 0.3, z - Math.cos(a) * 0.3]], 0.005, 3, met, { cap: false }); }
  }
  const T = (a, b, r = 0.022) => gb.tube([a, b], r, 6, fr);
  T([0, 0.34, -0.55], [0, 0.34, -0.05]); T([0, 0.34, -0.05], [0, 0.82, -0.2]); T([0, 0.34, -0.55], [0, 0.8, -0.2]);
  T([0, 0.82, -0.2], [0, 0.82, 0.38]); T([0, 0.34, -0.05], [0, 0.82, 0.38]); T([0, 0.34, 0.55], [0, 0.98, 0.36]);
  gb.tube([[-0.22, 1.02, 0.34], [0.22, 1.02, 0.34]], 0.016, 5, met);
  gb.ellipsoid([0, 0.87, -0.22], [0.07, 0.035, 0.14], met, 8, 6);
  // basket
  gb.box([0, 0.88, 0.62], [0.32, 0.2, 0.22], { color: lin(0x9a7446), rough: 0.95, tex: 1 });
  for (let i = 0; i < 6; i++) gb.sphere([(i - 2.5) * 0.045, 1.01 + (i % 2) * 0.03, 0.62], 0.045, { color: lin([0xe0102c, 0xffc400, 0xff4f9a][i % 3]), rough: 0.5, trans: 0.5 }, 7, 5);
  return gb;
}

// seated rider: torso leaning, legs rebuilt as separate swinging parts
function riderGeo(top, hair, legsC) {
  const gb = new GB(), skin = lin(0xd8a27c);
  gb.tube([[0, 0.92, -0.2], [0, 1.18, -0.06], [0, 1.42, 0.08]], (t) => 0.13 + 0.03 * t, 10, { color: top, rough: 0.8, tex: 7 }, { flat: 0.72 });
  for (const s of [1, -1]) {
    gb.tube([[0.17 * s, 1.38, 0.07], [0.22 * s, 1.16, 0.2], [0.2 * s, 1.03, 0.34]], 0.042, 7, { color: top, rough: 0.8 });
    gb.sphere([0.2 * s, 1.03, 0.35], 0.035, { color: skin, rough: 0.6 }, 7, 5);
  }
  gb.ellipsoid([0, 1.62, 0.13], [0.1, 0.12, 0.105], { color: skin, rough: 0.6, trans: 0.2 }, 12, 10);
  gb.ellipsoid([0, 1.66, 0.11], [0.112, 0.105, 0.115], { color: hair, rough: 0.6, tex: 13 }, 12, 9);
  return gb;
}

function boatGeo(gb, hull, trim) {
  gb.surface((u, v) => {
    const z = (u - 0.5) * 4.6, k = Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.5) * 2, 4)));
    const a = (v - 0.5) * PI;
    return [Math.sin(a) * 0.85 * k, 0.52 - Math.cos(a) * 0.55 * (0.4 + 0.6 * k) + 0.16 * Math.pow((u - 0.5) * 2, 4), z];
  }, 24, 10, (u, v) => ({ color: v < 0.16 || v > 0.84 ? trim : hull, rough: 0.4, tex: 12 }));
  gb.box([0, 0.2, 0], [1.1, 0.08, 3.2], { color: lin(0x8a6238), rough: 0.8, tex: 1 });
  gb.box([0, 0.4, -0.5], [1.4, 0.07, 0.3], { color: lin(0xa07648), rough: 0.8, tex: 1 });
  gb.box([0, 0.4, 1.0], [1.2, 0.07, 0.3], { color: lin(0xa07648), rough: 0.8, tex: 1 });
  return gb;
}

function houseGeo(gb, p, s, yaw, wall, roof, rnd) {
  gb.push(M4(p, [0, yaw, 0]));
  const [w, h, d] = s;
  gb.box([0, h / 2, 0], [w, h, d], { color: wall, rough: 0.9, tex: 12 });
  const rh = h * 0.7;
  for (const sg of [1, -1]) {
    gb.poly([[sg * (w / 2 + 0.35), h - 0.1, -d / 2 - 0.2], [sg * (w / 2 + 0.35), h - 0.1, d / 2 + 0.2], [0, h + rh, d / 2 + 0.2], [0, h + rh, -d / 2 - 0.2]], { color: roof, rough: 0.8, tex: 11 }, [sg * rh, w / 2, 0]);
  }
  for (const sg of [1, -1]) gb.poly([[-w / 2, h, sg * d / 2], [w / 2, h, sg * d / 2], [0, h + rh * 0.95, sg * d / 2]], { color: wall, rough: 0.9, tex: 12 }, [0, 0, sg]);
  for (let i = -1; i <= 1; i++) for (const sg of [1, -1]) gb.box([i * w * 0.28, h * 0.5, sg * (d / 2 + 0.02)], [w * 0.14, h * 0.34, 0.05], { color: lin(0x23364a), rough: 0.1 });
  gb.box([w * 0.25, h + rh * 0.8, 0], [0.45, 1.2, 0.45], { color: lin(0x8c3d28), rough: 0.9 });
  gb.pop();
  return gb;
}

const TULIP_SKY_EXTRA = /* glsl */`
uniform sampler2D uFieldTop; uniform float uMirror, uMirrorRot; uniform vec3 uMirrorC;
vec3 mirrorSky(vec3 base, vec3 d, vec3 cam){
  if(uMirror<=0.001 || d.y<0.015) return base;
  float t=(uMirrorC.y-cam.y)/max(d.y,0.02);
  vec2 p=cam.xz+d.xz*t-uMirrorC.xz;
  float r=length(p);
  float W=PI/6.0;
  float a=atan(p.y,p.x)-uMirrorRot;
  float au=mod(a-W*0.5+PI, 2.0*PI)-PI;
  float k=floor(abs(au)/W+0.5);
  float x=mod(au+W*0.5, 2.0*W); if(x>W) x=2.0*W-x;
  // soft knee so the far canopy stays within the field picture
  float rr=r<150.0 ? r : 150.0+90.0*(1.0-exp(-(r-150.0)/90.0));
  vec2 q=rr*vec2(cos(x+0.9), sin(x+0.9));
  vec2 uv=vec2(0.5)+(q-vec2(42.0,66.0))/230.0;
  float lod=clamp(log2(t/70.0),0.0,3.0);
  vec3 f=textureLod(uFieldTop, clamp(uv,0.002,0.998), lod).rgb;
  float lum=dot(f,vec3(0.3,0.6,0.1));
  f=mix(vec3(lum),f,1.28)*1.12;
  f*=pow(0.9,k);
  // mirror joins catch the sun
  float seam=min(x,W-x)*r;
  float w=0.35+t*0.0022;
  f=mix(f, vec3(0.35,0.32,0.28), 0.5*exp(-seam*seam/(w*w)));
  f+=vec3(1.4,1.2,0.9)*exp(-(seam-w*1.5)*(seam-w*1.5)/(w*w*0.18))*0.28;
  // thin air between us and the mirrors
  float haze=1.0-exp(-t*0.0016);
  f=mix(f, base, clamp(haze*0.72,0.0,0.8));
  return mix(base, f, uMirror*smoothstep(0.015,0.16,d.y));
}
`;

function buildTulip() {
  const w = new World({
    name: 'tulip', sunDir: [0.74, 0.46, 0.22], sunColor: [5.6, 4.35, 2.85], zen: [0.025, 0.13, 0.55], hor: [0.52, 0.68, 0.9],
    cloud: [0.33, 0.85, 0.006, 0.1], cloudLit: [1.5, 1.3, 1.05], cloudDark: [0.42, 0.48, 0.72], glow: [0.18, 0.3, 12, 0.5],
    skyAmb: [0.3, 0.45, 0.8], gndAmb: [0.22, 0.16, 0.09], fogColor: [0.52, 0.68, 0.9], fogSun: [0.95, 0.75, 0.5], fog: [0.0014, 0.03, 50, 0.9], wind: [0.9, 0.45, 1.0, 2.1],
    skyExtra: TULIP_SKY_EXTRA, skyMain: 'c=mirrorSky(c,d,uCamPos);',
    skyUniforms: { uFieldTop: { value: WHITE_TEX() }, uMirror: { value: 0 }, uMirrorRot: { value: 0 }, uMirrorC: { value: new THREE.Vector3(0, 75, -40) } },
  });
  const rnd = rng(1001);

  // ----- ground
  const lodR = { value: 70 };
  const groundFrag = /* glsl */`
  uniform vec3 uPal[8]; uniform float uLodR;
  void fragFn(inout vec3 alb, inout vec3 N, inout float rough, inout float metal, inout float trans, inout float emit, inout vec3 emitC, inout float ao){
    float x=vW.x, z=vW.z;
    bool inF=(x>-8.4&&x<11.6)||(x>-66.0&&x<-19.0)||(x>25.0&&x<99.0);
    if(!inF || vW.y>0.3) return;
    float s=(x+100.0)/${TF.stripeW.toFixed(2)}; float idx=floor(s); float loc=fract(s)*${TF.stripeW.toFixed(2)};
    float inS=smoothstep(0.18,0.34,loc)*(1.0-smoothstep(${(TF.stripeW - 0.34).toFixed(2)},${(TF.stripeW - 0.18).toFixed(2)},loc));
    int ci=int(mod(idx,8.0));
    vec3 fc=uPal[ci];
    float dist=length(vW.xz-cameraPosition.xz);
    vec3 soil=vec3(0.075,0.045,0.025)*(0.6+0.8*fbm_(vW.xz*5.0));
    vec3 leaves=vec3(0.05,0.13,0.022)*(0.6+0.9*vnoise2(vW.xz*9.0));
    alb=mix(soil, mix(soil,leaves,0.72), inS);
    float far=smoothstep(uLodR*0.72,uLodR*1.0,dist);
    if(far>0.0){
      vec2 g=vec2(x*5.0, z*5.0); float h=vnoise2(g)*0.65+vnoise2(g*2.3)*0.35;
      float aa=clamp(1.4-length(fwidth(g)),0.0,1.0);
      float head=mix(0.74, smoothstep(0.22,0.55,h), aa);
      vec3 fl=fc*(0.85+0.4*vnoise2(vW.xz*vec2(1.4,0.35)));
      alb=mix(alb, mix(leaves, fl*0.85, head), far*inS);
      N=normalize(mix(N, normalize(vec3(uSunDir.x,0.9,uSunDir.z)), far*inS*0.6));
      trans=0.25*far*inS;
    }
    rough=0.95;
  }`;
  const gmat = w.material({ fragFn: groundFrag, uniforms: { uPal: { value: TULIP_PAL.map((c) => new THREE.Vector3(...c)) }, uLodR: lodR } });
  const soil = lin(0x4a3322), grass = lin(0x55892a), pathC = lin(0xb8a58a), mud = lin(0x3b3524);
  const groundMat = (x, z, y, slope) => {
    const [c0, c1] = TF.canal;
    if (x > c0 - 1.6 && x < c1 + 1.6) return { color: y < -0.45 ? mud : cjit(grass, rnd, 0.14), rough: 0.95, tex: 4 };
    if (x > TF.dyke[0] - 0.8 && x < TF.dyke[1] + 0.8) {
      if (Math.abs(x - TF.path) < 1.35 && y > 2.9) return { color: pathC, rough: 0.9, tex: 3 };
      return { color: cjit(grass, rnd, 0.16), rough: 0.95, tex: 4 };
    }
    if ((x > -8.4 && x < 11.6) || (x > -66 && x < -19) || (x > 25 && x < 99)) return { color: soil, rough: 0.95, tex: 4 };
    return { color: cjit(grass, rnd, 0.12), rough: 0.95, tex: 4 };
  };
  // fine near the path of the camera, coarse far away
  const patches = [[-30, 26, -110, 46, 224, 208], [-130, -30, -110, 46, 50, 80], [26, 130, -110, 46, 52, 80], [-130, 130, -460, -110, 260, 70], [-130, 130, 46, 90, 130, 12]];
  for (const [x0, x1, z0, z1, nx, nz] of patches) w.add(terrain(x0, x1, z0, z1, nx, nz, tulipGround, groundMat), { material: gmat, shadow: false });

  // ----- tulips in cells, two levels of detail
  const geoHi = [tulipFlowerGeo(0, rng(5)), tulipFlowerGeo(0, rng(6)), tulipFlowerGeo(0, rng(7))];
  const geoLo = tulipFlowerGeo(1, rng(8));
  const fadeC = { value: new THREE.Vector3() };
  const R0 = { value: new THREE.Vector2(0, 16) }, R1 = { value: new THREE.Vector2(16, 72) };
  const matHi = w.material({ inst: true, fade: [0, 16], fadeC, key: 'hi' });
  const matLo = w.material({ inst: true, fade: [16, 72], fadeC, key: 'lo' });
  matHi.uniforms.uFadeR = R0; matHi.userData.depth.uniforms.uFadeR = R0;
  matLo.uniforms.uFadeR = R1; matLo.userData.depth.uniforms.uFadeR = R1;
  const cells = [];
  const CZ = 9;
  const zMin = -153, zMax = 45;
  for (const [fx0, fx1] of TF.fields) {
    const main = fx0 > -10 && fx1 < 12;
    for (let s = stripeIndex(fx0); s <= stripeIndex(fx1); s++) {
      const x0 = s * TF.stripeW - 100 + 0.28, x1 = x0 + TF.stripeW - 0.56;
      const col = TULIP_PAL[((s % 8) + 8) % 8];
      for (let cz = zMin; cz < zMax; cz += CZ) {
        const nearPath = main || (fx0 < 0 && x1 > -32);
        const hi = [], lo = [];
        let n = 0;
        for (let x = x0; x <= x1; x += 0.215) {
          for (let z = cz; z < cz + CZ; z += 0.118) {
            const px = x + (rnd() - 0.5) * 0.09, pz = z + (rnd() - 0.5) * 0.08;
            n++;
            if (px < fx0 || px > fx1 || rnd() < 0.045) continue;
            const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.17, rnd() * TAU, (rnd() - 0.5) * 0.17));
            const it = { p: [px, tulipGround(px, pz) - 0.01, pz], q, s: 0.84 + rnd() * 0.34, c: cjit(col, rnd, 0.14), ph: rnd() };
            if (rnd() < 0.012) it.c = cmix(col, [0.9, 0.9, 0.85], 0.55);
            if (nearPath) hi.push(it);
            if (n % 2 === 0) lo.push({ ...it, s: it.s * 1.12, sc: [1.18, 1, 1.18] });
          }
        }
        if (!lo.length) continue;
        const cell = { x: (x0 + x1) / 2, z: cz + CZ / 2 };
        if (hi.length) cell.hi = w.instances(geoHi[(s + Math.round(cz)) % 3 >= 0 ? Math.abs(s + Math.round(cz / CZ)) % 3 : 0], hi, { material: matHi });
        cell.lo = w.instances(geoLo, lo, { material: matLo, shadow: false });
        cells.push(cell);
      }
    }
  }

  // ----- grass and reeds on the banks, dyke verges
  const tuft = grassTuftGeo(13, 0.3, 0.022, lin(0x6a9c2e), rng(21), 0.09);
  const reeds = grassTuftGeo(9, 0.95, 0.03, lin(0x7fa046), rng(22), 0.2);
  w.instances(tuft, scatter(9000, rnd, (r) => {
    const side = r();
    let x, z = r.range(-90, 44);
    if (side < 0.4) x = r.range(TF.dyke[0] - 0.5, TF.path - 1.3);
    else if (side < 0.55) x = r.range(TF.path + 1.3, TF.dyke[1]);
    else if (side < 0.78) x = r.range(TF.canal[1], -8.45);
    else x = r.range(-19.5, TF.canal[0]);
    return { p: [x, tulipGround(x, z) - 0.02, z], q: r() * TAU, s: r.range(0.6, 1.5), c: cjit([1, 1, 1], r, 0.2) };
  }), { shadow: false });
  w.instances(reeds, scatter(1500, rnd, (r) => {
    const x = r() < 0.5 ? r.range(TF.canal[0] + 0.3, TF.canal[0] + 1.0) : r.range(TF.canal[1] - 1.0, TF.canal[1] - 0.3);
    const z = r.range(-120, 44);
    if (fbm2(z * 0.13, x) < -0.02) return null;
    return { p: [x, -0.45, z], q: r() * TAU, s: r.range(0.5, 1.15) };
  }), { shadow: false });
  // daisies on the dyke
  const daisy = new GB();
  daisy.ellipsoid([0, 0.07, 0], [0.026, 0.006, 0.026], { color: lin(0xf4f1e8), rough: 0.6, trans: 0.5 }, 10, 4);
  daisy.sphere([0, 0.076, 0], 0.008, { color: lin(0xf2b200), rough: 0.7 }, 6, 4);
  daisy.tube([[0, 0, 0], [0, 0.07, 0]], 0.0025, 3, { color: lin(0x4f8a26) }, { cap: false });
  w.instances(daisy.build(), scatter(2600, rnd, (r) => {
    const x = r() < 0.7 ? r.range(TF.dyke[0], TF.path - 1.35) : r.range(-9.0, -8.45), z = r.range(-60, 44);
    return { p: [x, tulipGround(x, z), z], q: r() * TAU, s: r.range(0.7, 1.4) };
  }), { shadow: false });

  // ----- canal water
  w.water({ size: [TF.canal[1] - TF.canal[0] + 0.4, 520], pos: [(TF.canal[0] + TF.canal[1]) / 2, -0.36, -200], planar: true, deep: [0.012, 0.035, 0.03], shallow: [0.05, 0.1, 0.07], scale: 0.55, ripple: 0.035, speed: 0.55 });

  // ----- windmills
  const millYaw = 0.72;
  const mill = windmillGeo(new GB(), rng(31));
  w.add(mill.build(), { pos: TF.mill }).rotation.y = millYaw;
  const sails = w.add(sailsGeo(rng(32)).build(), { cull: false });
  const hub = new THREE.Vector3(0, 13.0, 4.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), millYaw).add(new THREE.Vector3(...TF.mill));
  sails.position.copy(hub);
  sails.rotation.order = 'YXZ';
  w.animators.push((t) => { sails.rotation.set(0, millYaw, -t * 0.62 - 0.35); });
  for (const [p, sc, yw] of [[[58, 0, -215], 0.9, -0.5], [[-96, 0, -300], 1.0, 0.9]]) {
    const m2 = w.add(windmillGeo(new GB(), rng(33)).build(), { pos: p, shadow: false }); m2.scale.setScalar(sc); m2.rotation.y = yw;
    const s2 = w.add(sailsGeo(rng(34)).build(), { shadow: false, cull: false });
    s2.position.set(0, 13, 4.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), yw).multiplyScalar(sc).add(new THREE.Vector3(...p));
    s2.scale.setScalar(sc); s2.rotation.order = 'YXZ';
    w.animators.push((t) => { s2.rotation.set(0, yw, -t * 0.55 + sc * 3); });
  }

  // ----- trees, houses, church on the horizon
  const trees = new GB();
  const willowLeaf = [lin(0x7a9c3a), lin(0x93b04a), lin(0x5c7e2a)];
  treeGeo(trees, [-31, 0, -44], 8.5, rng(41), { leaf: willowLeaf, wide: 0.42, tall: 0.3, clumps: 13, leaves: 260, leafSize: 0.018 });
  treeGeo(trees, [-33, 0, -60], 7.0, rng(42), { leaf: willowLeaf, wide: 0.4, clumps: 10, leaves: 200 });
  treeGeo(trees, [-19.8, 0, -88], 7.5, rng(43), { clumps: 10, leaves: 170 });
  const rt = rng(44);
  for (let i = 0; i < 70; i++) {
    const row = i < 44 ? 0 : 1;
    const x = row === 0 ? -120 + i * 5.6 + rt.range(-1, 1) : 18 + (i - 44) * 0.2 + rt.range(-0.5, 0.5);
    const z = row === 0 ? -176 + rt.range(-3, 3) : -90 - (i - 44) * 8.4;
    treeGeo(trees, [x, tulipGround(x, z) * 0.3, z], rt.range(10, 15), rt, { wide: 0.12, tall: 0.4, crownY: 0.6, clumps: 6, leaves: 70, leafSize: 0.036, wind: 0.02 });
  }
  w.add(trees.build());
  const town = new GB();
  const rh = rng(51);
  const walls = [0xe8dcc4, 0xb5563a, 0xf2efe6, 0xc9b18a, 0x9c4430].map(lin), roofs = [0xc4472c, 0x8c2f22, 0x394a63, 0xd0602e].map(lin);
  for (let i = 0; i < 26; i++) {
    const x = rh.range(-110, 110), z = rh.range(-250, -190);
    houseGeo(town, [x, 0, z], [rh.range(5, 9), rh.range(3, 4.5), rh.range(6, 11)], rh.range(-0.6, 0.6), rh.pick(walls), rh.pick(roofs), rh);
  }
  houseGeo(town, [-37, 0, -84], [6, 3.2, 8], 0.5, walls[2], roofs[0], rh);
  // church tower with a slate spire
  town.box([26, 9, -232], [6, 18, 6], { color: lin(0xb5654a), rough: 0.9, tex: 2 });
  town.push(M4([26, 18, -232], [0, PI / 4, 0])); town.lathe([[4.6, 0], [0, 15]], 4, { color: lin(0x39465a), rough: 0.6, tex: 11 }); town.pop();
  w.add(town.build(), { shadow: false });

  // ----- boats on the canal
  const boat1 = w.add(boatGeo(new GB(), lin(0x1f5fa8), lin(0xf3ead2)).build(), {});
  const rower = personGeo({ top: lin(0xf0b020), hair: lin(0x5a3518) });
  const rm = w.add(rower.build(), {});
  rm.scale.setScalar(0.92);
  const boat2 = w.add(boatGeo(new GB(), lin(0xb42626), lin(0xf3ead2)).build(), {});
  const crates = new GB();
  const rc = rng(61);
  for (let i = 0; i < 60; i++) crates.sphere([rc.range(-0.45, 0.45), 0.46 + rc() * 0.18, rc.range(-1.4, 1.4)], rc.range(0.06, 0.1), { color: rc.pick(TULIP_PAL), rough: 0.5, trans: 0.5 }, 8, 6);
  const load = w.add(crates.build(), {});
  w.animators.push((t) => {
    const z1 = -9 - t * 0.35, z2 = -34 + t * 0.28, bob = (a) => Math.sin(t * 1.7 + a) * 0.018;
    boat1.position.set(-12.0, -0.5 + bob(0), z1); boat1.rotation.set(bob(1) * 0.5, 0.06, bob(2));
    rm.position.set(-12.0, -0.95 + bob(0), z1 - 0.45); rm.rotation.y = 0.1;
    boat2.position.set(-13.4, -0.52 + bob(3), z2); boat2.rotation.set(bob(4) * 0.4, -0.05, bob(5)); boat2.scale.set(1.15, 1, 1.4);
    load.position.copy(boat2.position); load.rotation.copy(boat2.rotation); load.scale.copy(boat2.scale);
  });

  // ----- cyclists on the dyke
  const jackets = [0xd22f2f, 0x1d6fd1, 0xf4b000, 0x12a06a, 0xe85d9a, 0xf3f0e8, 0x7b3fc0].map(lin);
  const rr = rng(71);
  const riders = [];
  for (let i = 0; i < 7; i++) {
    const grp = new THREE.Group();
    w.scene.add(grp);
    const bike = w.add(bikeGeo(rr.pick(jackets)).build(), { parent: grp, cull: false });
    w.add(riderGeo(jackets[i], rr.pick([lin(0x2c1a10), lin(0xb88a4a), lin(0x6b3a1c)]), lin(0x2c3e66)).build(), { parent: grp, cull: false });
    const legs = [1, -1].map((s) => {
      const thigh = new GB(); thigh.tube([[0, 0, 0], [0, 0, 1]], 0.062, 7, { color: lin(0x2c3e66), rough: 0.85, tex: 7 });
      const shin = new GB(); shin.tube([[0, 0, 0], [0, 0, 1]], 0.045, 7, { color: lin(0x2c3e66), rough: 0.85 });
      const th = w.add(thigh.build(), { parent: grp, cull: false }), sh = w.add(shin.build(), { parent: grp, cull: false });
      return { th, sh, s };
    });
    riders.push({ grp, legs, z0: [-14, -22, -33, -47, -52, -66, -84][i], v: [3.4, 3.4, 3.1, -3.0, -3.2, 3.3, -2.8][i], x: TF.path + (i % 2 ? 0.55 : -0.55), ph: rr() * TAU });
  }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  const seg = (m, a, b) => { m.position.copy(a); m.lookAt(m.parent.localToWorld(_v.copy(b))); m.scale.set(1, 1, a.distanceTo(b)); };
  w.animators.push((t) => {
    for (const r of riders) {
      let z = r.z0 + r.v * t;
      z = ((((z + 95) % 125) + 125) % 125) - 95;
      r.grp.position.set(r.x, tulipGround(r.x, z) + 0.02, z);
      r.grp.rotation.y = r.v > 0 ? 0 : PI;
      r.grp.updateMatrixWorld(true);
      const ang = t * Math.abs(r.v) * 2.6 + r.ph;
      for (const L of r.legs) {
        const a = ang + (L.s > 0 ? 0 : PI);
        const foot = _b.set(0.09 * L.s, 0.36 + Math.sin(a) * 0.17, -0.05 + Math.cos(a) * 0.17).clone();
        const hip = _a.set(0.09 * L.s, 0.93, -0.2).clone();
        const mid = hip.clone().add(foot).multiplyScalar(0.5);
        const d = hip.distanceTo(foot), h = Math.sqrt(Math.max(0, 0.45 * 0.45 - (d / 2) * (d / 2)));
        const dir = foot.clone().sub(hip).normalize();
        const knee = mid.add(new THREE.Vector3(0, -dir.z, dir.y).multiplyScalar(dir.y < 0 ? -h : h));
        seg(L.th, hip, knee); seg(L.sh, knee, foot);
      }
    }
  });

  // ----- people strolling by the mill
  const ppl = new GB();
  for (const [x, z, top, yaw] of [[-18.6, -42, 0xd8332f, 1.9], [-18.2, -43.2, 0x2a78c8, 1.6], [-19, -58, 0xf2c12e, 0.3]]) {
    ppl.push(M4([x, 0, z], [0, yaw, 0])); personGeo({ gb: ppl, top: lin(top) }); ppl.pop();
  }
  w.add(ppl.build());

  // ----- swallows
  const bird = new GB();
  bird.ellipsoid([0, 0, 0], [0.05, 0.045, 0.16], { color: lin(0x1b2030), rough: 0.6 }, 8, 6);
  for (const s of [1, -1]) bird.poly([[0, 0, 0.05], [s * 0.36, 0.02, -0.08], [s * 0.1, 0, -0.07]], { color: lin(0x232a40), rough: 0.6 }, [0, 1, 0]);
  const birds = [];
  const rb = rng(81);
  for (let i = 0; i < 9; i++) birds.push({ m: w.add(bird.build(), { shadow: false, cull: false }), r: rb.range(5, 16), sp: rb.range(0.35, 0.6), ph: rb() * TAU, c: [rb.range(-18, 4), rb.range(6, 17), rb.range(-60, -14)] });
  w.animators.push((t) => {
    for (const b of birds) {
      const a = t * b.sp + b.ph;
      b.m.position.set(b.c[0] + Math.cos(a) * b.r, b.c[1] + Math.sin(a * 2.3) * 0.9, b.c[2] + Math.sin(a) * b.r * 0.6);
      b.m.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a) * 0.6), Math.sin(a * 2.3) * 0.4);
      b.m.scale.set(1, 1, 1);
      b.m.scale.x = 0.75 + 0.35 * Math.abs(Math.sin(t * 9 + b.ph));
    }
  });

  w.setShadow([-4, 0, -24], 44, 3072, { soft: 1.4, bias: 0.05 });

  // ----- top view of the field, folded in the sky by the mirrors
  const topRT = new THREE.WebGLRenderTarget(1536, 1536, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
  const topCam = new THREE.OrthographicCamera(-115, 115, 115, -115, 1, 600);
  topCam.position.set(-6, 220, -20); topCam.up.set(0, 0, -1); topCam.lookAt(-6, 0, -74);
  const setCells = (cx, cz, r0, r1, hiOn) => {
    R0.value.set(0, r0); R1.value.set(r0, r1); lodR.value = r1;
    fadeC.value.set(cx, 0, cz);
    for (const c of cells) {
      const d = Math.hypot(c.x - cx, c.z - cz);
      if (c.hi) c.hi.visible = hiOn && d < r0 + 8;
      c.lo.visible = d < r1 + 8 && d > r0 - 8;
    }
  };
  const cam = new THREE.PerspectiveCamera(52, 0.8, 0.15, 3000);
  const api = {
    world: w, aspect: 0.8, map: [0.5, 0.4, 0, 0.0], cam,
    // view held inside the gem (and the start of the dive)
    gemPos: new THREE.Vector3(2.6, 9.6, 31), gemTarget: new THREE.Vector3(-5.2, -2.0, -30), gemFov: 52,
    setCells,
    camera(t, px, py, size = 1024) {
      cam.fov = api.gemFov; cam.near = 0.5;
      cam.position.copy(api.gemPos).add(_v.set(px * 3.5, py * 2.2, 0));
      cam.lookAt(api.gemTarget);
      const big = size >= 1000;
      setCells(cam.position.x - 2, cam.position.z - 6, big ? 30 : 0, big ? 100 : 80, big);
      w.shadow.center.set(-5, 0, -18); w.shadow.radius = 44;
      return cam;
    },
    renderTop(renderer, seed) {
      setCells(-6, -50, 0, 190, false);
      lodR.value = 0.001;
      const sm = w.skyMat.uniforms.uMirror.value; w.skyMat.uniforms.uMirror.value = 0;
      const fog = w.u.uFog.value.x; w.u.uFog.value.x = 0;
      const sh = w.u.uShadow.value.x;
      w.u.uShadow.value.x = 0;
      renderer.setRenderTarget(topRT); renderer.clear();
      for (const c of cells) c.lo.visible = false;
      w.render(renderer, topCam, topRT, { shadow: false, seed });
      w.u.uShadow.value.x = sh; w.u.uFog.value.x = fog; w.skyMat.uniforms.uMirror.value = sm;
      w.skyMat.uniforms.uFieldTop.value = topRT.texture;
    },
    mirror(v, rot, center) {
      w.skyMat.uniforms.uMirror.value = v;
      w.skyMat.uniforms.uMirrorRot.value = rot;
      if (center) w.skyMat.uniforms.uMirrorC.value.copy(center);
    },
  };
  return api;
}
