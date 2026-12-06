// ---------------------------------------------------------------------------
// The room: the windowsill of a child's bedroom at dusk.  Same units as the
// city (1 unit = 0.1 mm of the real music box).
// ---------------------------------------------------------------------------
const SILL_Y = -562, WALL_Z = -2400, WALL_X = -2800;
const LAMP_AT = [1900, 1120, -1100];

function ellipsoid(gb, cx, cy, cz, rx, ry, rz, n = 20, m = 14, uvs = 1) {
  const rows = [];
  for (let j = 0; j <= m; j++) {
    const a = -PI / 2 + j / m * PI, ca = Math.cos(a), sa = Math.sin(a);
    const row = [];
    for (let i = 0; i <= n; i++) {
      const b = i / n * TAU, sb = Math.sin(b), cb = Math.cos(b);
      const nn = norm3([ca * sb / rx, sa / ry, ca * cb / rz]);
      row.push(gb.v(cx + rx * ca * sb, cy + ry * sa, cz + rz * ca * cb, nn[0], nn[1], nn[2], i / n * uvs, j / m * uvs));
    }
    rows.push(row);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) gb.quadI(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
}

// flat quad with uv = metres / scale
function slab(gb, p0, p1, p2, p3, scale = 300) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const w = d(p0, p1) / scale, h = d(p1, p2) / scale;
  gb.quad(p0, p1, p2, p3, [[0, 0], [w, 0], [w, h], [0, h]]);
}
function rbox(gb, F, cx, cy, cz, sx, sy, sz, scale = 300) {
  const start = gb.n;
  gb.box(F, cx, cy, cz, sx, sy, sz);
  for (let i = start * 2; i < gb.n * 2; i++) gb.uv[i] /= scale;
}

function curtain(gb, x0, x1, z, y0, y1, color, axisX = true, folds = 7, depth = 90) {
  gb.set(M.CLOTH, color, 0, 0, 0);
  const nu = folds * 14, nv = 24;
  const rows = [];
  const P = (u, v) => {
    const y = lerp(y0, y1, v);
    const pinch = 1 - 0.30 * Math.exp(-Math.pow((v - 0.2) / 0.12, 2));
    const w = lerp(x0, x1, 0.5) + (u - 0.5) * (x1 - x0) * pinch * (1 + 0.1 * (1 - v));
    const d = Math.sin(u * folds * TAU) * depth * (0.5 + 0.5 * (1 - v)) + Math.sin(u * folds * 2.3 * TAU + v * 5) * depth * 0.18;
    return axisX ? [w, y, z + d] : [z + d, y, w];
  };
  for (let j = 0; j <= nv; j++) {
    const row = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      const p = P(u, v), du = P(Math.min(1, u + 0.004), v), dv = P(u, Math.min(1, v + 0.02)), du0 = P(Math.max(0, u - 0.004), v), dv0 = P(u, Math.max(0, v - 0.02));
      let n = norm3(cross3([du[0] - du0[0], du[1] - du0[1], du[2] - du0[2]], [dv[0] - dv0[0], dv[1] - dv0[1], dv[2] - dv0[2]]));
      if ((axisX ? n[2] : n[0]) < 0) n = [-n[0], -n[1], -n[2]];
      row.push(gb.v(p[0], p[1], p[2], n[0], n[1], n[2], u * (x1 - x0) / 130, v * (y1 - y0) / 130));
    }
    rows.push(row);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) gb.quadI(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
}

function softShadow(scene, cx, cz, hw, hd, soft, strength, y = SILL_Y + 1.5) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uH: { value: new THREE.Vector3(hw, hd, soft) }, uK: { value: strength } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uH; uniform float uK; varying vec2 vP;
      void main(){ vec2 d = abs(vP) - uH.xy; float sd = length(max(d,0.)) + min(max(d.x,d.y),0.);
        float a = (1.-smoothstep(-uH.z*.5, uH.z, sd))*uK; gl_FragColor = vec4(0.,0.,0.,a); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry((hw + soft) * 2.2, (hd + soft) * 2.2), mat);
  m.rotation.x = -PI / 2; m.position.set(cx, y, cz);
  m.renderOrder = 2; m.userData.cast = false;
  m.updateMatrix(); m.matrixAutoUpdate = false;
  scene.add(m);
  return m;
}

// ------------------------------------------------- things on the sill (near)
function buildSill(scene) {
  const mat = uberMaterial(['ROOM']);
  const dbl = uberMaterial(['ROOM'], { double: true });
  const gb = new GB();
  const F = WORLD;
  // painted wooden sill board
  gb.set(M.TIMBER, [1.0, 0.96, 0.9], 0, 0.21);
  slab(gb, [WALL_X, SILL_Y, 2400], [5200, SILL_Y, 2400], [5200, SILL_Y, WALL_Z - 330], [WALL_X, SILL_Y, WALL_Z - 330], 520);
  gb.set(M.PAINT, col('#e9e0cc'), 0, 0, 0.35);
  gb.beam(F, [WALL_X, SILL_Y - 50, 2405], [5200, SILL_Y - 50, 2405], 100);
  gb.box(F, 1200, SILL_Y - 200, 2330, 8000, 200, 60);
  // a lace runner under the box
  gb.set(M.CLOTH, col('#7c2a2c'), 0, 0, 0);
  slab(gb, [-1250, SILL_Y + 1, 1130], [1250, SILL_Y + 1, 1130], [1250, SILL_Y + 1, -820], [-1250, SILL_Y + 1, -820], 70);
  gb.set(M.CLOTH, col('#d8b46a'), 0, 0, 0);
  for (const [a, b, c, d] of [[-1250, 1250, 1075, 1100], [-1250, 1250, -790, -765]]) slab(gb, [a, SILL_Y + 1.4, d], [b, SILL_Y + 1.4, d], [b, SILL_Y + 1.4, c], [a, SILL_Y + 1.4, c], 70);
  for (let i = 0; i < 70; i++) {
    const x = -1245 + i * 36;
    for (const [z, s] of [[1130, 1], [-820, -1]]) gb.triP([x, SILL_Y + 1, z], [x + 17, SILL_Y + 1, z + s * 60], [x + 34, SILL_Y + 1, z], [[0, 0], [0.2, 0.8], [0.4, 0]]);
  }

  // ---- bedside lamp
  const [lx, ly, lz] = LAMP_AT;
  gb.set(M.BRASS, [0.95, 0.78, 0.46]);
  gb.lathe(F, lx, lz, [[250, SILL_Y], [255, SILL_Y + 30], [190, SILL_Y + 55], [90, SILL_Y + 80], [60, SILL_Y + 130]], 40);
  gb.set(M.PAINT, col('#2f5560'), 0, 0, 0.16);
  gb.lathe(F, lx, lz, [[60, SILL_Y + 130], [190, SILL_Y + 330], [215, SILL_Y + 520], [150, SILL_Y + 720], [60, SILL_Y + 830], [44, SILL_Y + 900]], 40);
  gb.set(M.BRASS, [0.95, 0.78, 0.46]);
  gb.lathe(F, lx, lz, [[44, SILL_Y + 900], [24, SILL_Y + 940], [20, ly + 40]], 24);
  const shade = new GB();
  shade.set(M.EMIT, [0.92, 0.53, 0.22], 0, 0, 3);
  shade.lathe(F, lx, lz, [[480, ly - 250], [420, ly - 80], [330, ly + 160], [280, ly + 320]], 64);
  shade.set(M.EMIT, [0.45, 0.20, 0.08], 0, 0, 3);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU;
    shade.beam(F, [lx + 482 * Math.sin(a), ly - 250, lz + 482 * Math.cos(a)], [lx + 282 * Math.sin(a), ly + 320, lz + 282 * Math.cos(a)], 7);
  }
  shade.set(M.BRASS, [0.9, 0.7, 0.4]);
  shade.lathe(F, lx, lz, [[484, ly - 262], [492, ly - 250], [484, ly - 238]], 64);
  shade.lathe(F, lx, lz, [[282, ly + 310], [290, ly + 322], [280, ly + 334]], 64);
  shade.set(M.EMIT, [1.0, 0.82, 0.55], 0, 0, 5);
  shade.sphere(F, lx, ly - 20, lz, 110, 20, 14, 1.2);
  const sm = makeMesh(shade.build(), dbl, scene, { cast: false });

  // ---- teddy bear, sitting back left
  {
    const bx = -1760, bz = 60;
    const fur = col('#8a5a30'), pale = col('#c99f6c'), dark = col('#1b100a');
    const B = SILL_Y;
    gb.set(M.CLOTH, fur, 0, 0, 0);
    ellipsoid(gb, bx, B + 300, bz, 270, 320, 240, 24, 18, 14);
    ellipsoid(gb, bx + 30, B + 780, bz + 30, 235, 215, 215, 24, 18, 12);
    for (const s of [-1, 1]) {
      ellipsoid(gb, bx + 30 + s * 180, B + 975, bz + 10, 88, 88, 55, 14, 10, 5);
      ellipsoid(gb, bx + s * 290, B + 380, bz + 70, 95, 210, 100, 14, 10, 6);
      ellipsoid(gb, bx + s * 200, B + 110, bz + 280, 120, 115, 215, 16, 12, 6);
    }
    gb.set(M.CLOTH, pale, 0, 0, 0);
    ellipsoid(gb, bx + 45, B + 725, bz + 215, 105, 82, 92, 18, 12, 5);
    for (const s of [-1, 1]) {
      ellipsoid(gb, bx + 30 + s * 180, B + 975, bz + 58, 50, 50, 14, 12, 8, 3);
      ellipsoid(gb, bx + s * 200, B + 112, bz + 488, 72, 76, 18, 14, 10, 3);
    }
    gb.set(M.PAINT, dark, 0, 0, 0.18);
    ellipsoid(gb, bx + 45, B + 758, bz + 305, 36, 27, 22, 12, 8);
    for (const s of [-1, 1]) ellipsoid(gb, bx + 45 + s * 82, B + 835, bz + 228, 25, 28, 20, 10, 8);
    gb.set(M.CLOTH, col('#a8262c'), 0, 0, 0);
    gb.lathe(F, bx + 25, bz + 25, [[150, B + 570], [195, B + 600], [150, B + 640]], 28);
    for (const s of [-1, 1]) ellipsoid(gb, bx + 40 + s * 95, B + 580, bz + 228, 92, 50, 30, 12, 8, 3);
  }
  // ---- wooden building blocks (plain painted shapes)
  {
    const cols = ['#c0392b', '#2e7d6b', '#e0a52b', '#33558f', '#d9c9a3'].map(h => col(h));
    const place = (x, y, z, s, k, yaw) => {
      gb.set(M.PAINT, cols[k % 5], 0, 0, 0.42);
      const G = new Frame([x, SILL_Y + y, z]).sub(0, 0, 0, yaw);
      gb.box(G, 0, s / 2, 0, s, s, s, { skip: 'b' });
      gb.set(M.PAINT, cols[(k + 4) % 5], 0, 0, 0.42);
      gb.lathe(new Frame(G.p(0, s / 2, s / 2 + 1), G.x, G.z, [-G.y[0], -G.y[1], -G.y[2]]), 0, 0, [[s * 0.27, 0], [s * 0.2, 6], [0.5, 7]], 20);
    };
    place(-1820, 0, 700, 270, 0, 0.3); place(-1520, 0, 880, 250, 1, -0.25); place(-1800, 270, 710, 230, 2, 0.75); place(-2150, 0, 1000, 220, 3, 0.1);
    gb.set(M.PAINT, cols[3], 0, 0, 0.42);
    gb.prism(F, -1785, 712, SILL_Y + 500, SILL_Y + 760, 170, 2, 4, { bottom: true });
  }
  // ---- a stack of picture books
  {
    const cols = ['#324f7c', '#8f3b2e', '#4f6e45', '#b9853a'].map(h => col(h));
    let y = 0;
    for (let i = 0; i < 4; i++) {
      const G = new Frame([1880, SILL_Y + y, 520]).sub(0, 0, 0, -0.28 + i * 0.13);
      const h = [120, 90, 105, 70][i], w = 760 - i * 55, d = 560 - i * 40;
      gb.set(M.PAINT, cols[i], 0, 0, 0.5);
      gb.box(G, 0, 7, 0, w, 14, d); gb.box(G, 0, h - 7, 0, w, 14, d); gb.box(G, -w / 2 + 10, h / 2, 0, 20, h - 28, d);
      gb.set(M.PAINT, col('#e9dfc4'), 0, 0, 0.8);
      gb.box(G, 10, h / 2, 0, w - 40, h - 28, d - 24, { skip: 'l' });
      gb.set(M.BRASS, [0.9, 0.7, 0.4]);
      gb.box(G, -w / 2 - 1, h / 2, d * 0.3, 3, h * 0.7, 16); gb.box(G, -w / 2 - 1, h / 2, -d * 0.3, 3, h * 0.7, 16);
      y += h;
    }
  }
  // ---- alarm clock without numerals
  {
    const cx = 1450, cz = -1750, r = 250, cy = SILL_Y + r + 70;
    gb.set(M.PAINT, col('#b03a2e'), 0, 0, 0.18);
    const G = new Frame([cx, cy, cz]).sub(0, 0, 0, -0.35);
    const A = new Frame(G.o, G.x, G.z, [-G.y[0], -G.y[1], -G.y[2]]);  // lathe axis = facing direction
    gb.lathe(A, 0, 0, [[0.5, -90], [r * 0.9, -90], [r, -60], [r, 70], [r * 0.94, 90], [r * 0.86, 92]], 48);
    gb.set(M.CLOCK, [1, 1, 1], 0, 0.3);
    const s = r * 0.9;
    gb.quad(G.p(-s, -s, 88), G.p(s, -s, 88), G.p(s, s, 88), G.p(-s, s, 88), [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    gb.set(M.BRASS, [0.95, 0.78, 0.46]);
    for (const sx of [-1, 1]) {
      ellipsoid(gb, ...G.p(sx * 160, 270, 0), 95, 80, 95, 20, 12);
      gb.beam(G, [sx * 120, -180, 0], [sx * 190, -r - 70, 0], 34);
      gb.beam(G, [sx * 130, 200, 0], [sx * 160, 270, 0], 20);
    }
    gb.beam(G, [-60, 345, 0], [60, 345, 0], 22);
  }
  // ---- snow globe
  {
    const gx = -1380, gz = 120;
    gb.set(M.WALNUT, [1, 0.85, 0.75], 0, 0.4);
    gb.lathe(F, gx, gz, [[0.5, SILL_Y], [210, SILL_Y], [215, SILL_Y + 25], [180, SILL_Y + 110], [195, SILL_Y + 130], [150, SILL_Y + 140]], 40);
    gb.set(M.PAINT, col('#e8eef5'), 0, 0, 0.7);
    ellipsoid(gb, gx, SILL_Y + 165, gz, 160, 55, 160, 24, 8);
    gb.set(M.PAINT, col('#a9402f'), 0, 0, 0.5); gb.box(F, gx - 35, SILL_Y + 250, gz, 100, 90, 90);
    gb.set(M.PAINT, col('#f2f4f8'), 0, 0, 0.6); gb.prism(F, gx - 35, gz, SILL_Y + 294, SILL_Y + 360, 92, 2, 4);
    gb.set(M.EMIT, [1, 0.65, 0.25], 0, 0, 3); gb.box(F, gx - 35, SILL_Y + 245, gz + 46, 30, 34, 3);
    gb.set(M.PAINT, col('#2e5b3e'), 0, 0, 0.7);
    for (let k = 0; k < 3; k++) gb.prism(F, gx + 75, gz + 20, SILL_Y + 215 + k * 45, SILL_Y + 295 + k * 45, 62 - k * 13, 2, 10);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(215, 48, 32), glassMaterial(0.9));
    glass.position.set(gx, SILL_Y + 300, gz); glass.updateMatrix(); glass.matrixAutoUpdate = false;
    glass.renderOrder = 6; glass.userData.cast = false;
    scene.add(glass);
  }
  // ---- a paper star on a string and a tin soldier's drum
  gb.set(M.PAINT, col('#30508a'), 0, 0, 0.3);
  gb.lathe(F, 1500, 1300, [[0.5, SILL_Y], [190, SILL_Y], [190, SILL_Y + 200], [0.5, SILL_Y + 200]], 36);
  gb.set(M.BRASS, [0.95, 0.78, 0.46]);
  for (const y of [8, 192]) gb.lathe(F, 1500, 1300, [[191, SILL_Y + y - 14], [202, SILL_Y + y], [191, SILL_Y + y + 14]], 36);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 0.5) / 10 * TAU; gb.beam(F, [1500 + 194 * Math.sin(a), SILL_Y + 18, 1300 + 194 * Math.cos(a)], [1500 + 194 * Math.sin(b), SILL_Y + 182, 1300 + 194 * Math.cos(b)], 8); }
  gb.set(M.PAINT, col('#e9dfc4'), 0, 0, 0.6);
  gb.prism(F, 1500, 1300, SILL_Y + 200, SILL_Y + 202, 188, 188, 36, { top: true });

  makeMesh(gb.build(), mat, scene, { cast: false });

  softShadow(scene, 0, 110, 930, 650, 190, 0.78);
  softShadow(scene, -330, 330, 900, 620, 520, 0.38, SILL_Y + 2);
  softShadow(scene, -1850, -950, 330, 300, 190, 0.6);
  softShadow(scene, -1700, 820, 330, 200, 170, 0.5);
  softShadow(scene, 1880, 520, 380, 270, 120, 0.55);
  softShadow(scene, 1500, 1300, 175, 175, 110, 0.55);
  softShadow(scene, -1380, 120, 190, 190, 140, 0.55);
  softShadow(scene, LAMP_AT[0], LAMP_AT[2], 220, 220, 220, 0.45);
  softShadow(scene, 1450, -1750, 230, 90, 140, 0.5);
}

function glassMaterial(opacity) {
  return new THREE.ShaderMaterial({
    uniforms: { uO: { value: opacity } },
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `varying vec3 vW, vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uO; varying vec3 vW, vN;
      void main(){
        vec3 V = normalize(cameraPosition - vW), n = normalize(vN);
        float F = .03 + .97*pow(1.-abs(dot(n,V)), 3.);
        vec3 R = reflect(-V,n);
        vec3 c = vec3(.12,.13,.2)*F + vec3(3.2,1.7,.8)*pow(max(dot(R,normalize(vec3(.75,.42,-.4))),0.),120.)
               + vec3(.8,1.1,1.8)*pow(max(dot(R,vec3(-.8,.395,-.452)),0.),30.);
        gl_FragColor = vec4(c*uO, (F*.45+.03)*uO);
      }`,
  });
}

// ------------------------------------------------------- walls, window, world
function buildRoomFar(scene) {
  const mat = uberMaterial(['ROOM']);
  const dbl = uberMaterial(['ROOM'], { double: true });
  const gb = new GB();
  const F = WORLD;
  const FLOOR = -8200, CEIL = 12500, XR = 12000, ZF = 13000;
  const wallC = col('#5d7391'), trimC = col('#e6dcc6');
  const WY0 = SILL_Y, WY1 = 4200;
  const BX0 = -2520, BX1 = 1560;                 // back window opening
  const LZ0 = -2120, LZ1 = 420;                  // left window opening
  const paper = (p0, p1, p2, p3) => { gb.set(M.PAINT, wallC, 1, 0, 0.88); slab(gb, p0, p1, p2, p3, 1100); };
  // back wall around its window
  paper([WALL_X, FLOOR, WALL_Z], [XR, FLOOR, WALL_Z], [XR, WY0, WALL_Z], [WALL_X, WY0, WALL_Z]);
  paper([WALL_X, WY1, WALL_Z], [XR, WY1, WALL_Z], [XR, CEIL, WALL_Z], [WALL_X, CEIL, WALL_Z]);
  paper([WALL_X, WY0, WALL_Z], [BX0, WY0, WALL_Z], [BX0, WY1, WALL_Z], [WALL_X, WY1, WALL_Z]);
  paper([BX1, WY0, WALL_Z], [XR, WY0, WALL_Z], [XR, WY1, WALL_Z], [BX1, WY1, WALL_Z]);
  // left wall around its window
  paper([WALL_X, FLOOR, ZF], [WALL_X, FLOOR, WALL_Z], [WALL_X, WY0, WALL_Z], [WALL_X, WY0, ZF]);
  paper([WALL_X, WY1, ZF], [WALL_X, WY1, WALL_Z], [WALL_X, CEIL, WALL_Z], [WALL_X, CEIL, ZF]);
  paper([WALL_X, WY0, LZ0], [WALL_X, WY0, WALL_Z], [WALL_X, WY1, WALL_Z], [WALL_X, WY1, LZ0]);
  paper([WALL_X, WY0, ZF], [WALL_X, WY0, LZ1], [WALL_X, WY1, LZ1], [WALL_X, WY1, ZF]);
  // other walls, floor, ceiling
  paper([XR, FLOOR, WALL_Z], [XR, FLOOR, ZF], [XR, CEIL, ZF], [XR, CEIL, WALL_Z]);
  paper([XR, FLOOR, ZF], [WALL_X, FLOOR, ZF], [WALL_X, CEIL, ZF], [XR, CEIL, ZF]);
  gb.set(M.TIMBER, [0.55, 0.38, 0.26], 0, 0.7);
  slab(gb, [WALL_X, FLOOR, ZF], [XR, FLOOR, ZF], [XR, FLOOR, WALL_Z], [WALL_X, FLOOR, WALL_Z], 2200);
  gb.set(M.PAINT, col('#8c8478'), 0, 0, 0.9);
  slab(gb, [WALL_X, CEIL, WALL_Z], [XR, CEIL, WALL_Z], [XR, CEIL, ZF], [WALL_X, CEIL, ZF], 2000);

  // painted stars and moons on the wallpaper
  const star = (x, y, r, rot) => {
    for (let k = 0; k < 10; k++) {
      const a0 = rot + k / 10 * TAU, a1 = rot + (k + 1) / 10 * TAU, r0 = k % 2 ? r * 0.45 : r, r1 = k % 2 ? r : r * 0.45;
      gb.triP([x, y, WALL_Z + 3], [x + Math.cos(a0) * r0, y + Math.sin(a0) * r0, WALL_Z + 3], [x + Math.cos(a1) * r1, y + Math.sin(a1) * r1, WALL_Z + 3], [[0, 0], [0.1, 0], [0.1, 0.1]]);
    }
  };
  const rs = mulberry32(55);
  gb.set(M.PAINT, col('#e8d089'), 0, 0, 0.6);
  for (let x = 1900; x < 11500; x += 620) for (let y = -300; y < 8000; y += 640) star(x + ((y / 640) % 2) * 310 + rs() * 90, y + rs() * 90, 55 + rs() * 35, rs() * 2);

  // the same stars go on round the room, and glow-in-the-dark ones on the ceiling
  {
    const sg = new GB();
    const shape = (at, r, rot) => {
      for (let k = 0; k < 10; k++) {
        const a0 = rot + k / 10 * TAU, a1 = rot + (k + 1) / 10 * TAU, r0 = k % 2 ? r * 0.45 : r, r1 = k % 2 ? r : r * 0.45;
        sg.triP(at(0, 0), at(Math.cos(a0) * r0, Math.sin(a0) * r0), at(Math.cos(a1) * r1, Math.sin(a1) * r1), [[0, 0], [0.1, 0], [0.1, 0.1]]);
      }
    };
    const q = mulberry32(91);
    sg.set(M.PAINT, col('#e8d089'), 0, 0, 0.6);
    for (let u = 600; u < 11600; u += 940) for (let y = -300; y < 9000; y += 960) {
      const o = ((y / 960) & 1) * 470;
      const r = 70 + q() * 55, y1 = y + q() * 160;
      shape((a, b) => [u + o + a, y1 + b, ZF - 3], r, q() * 2);
      shape((a, b) => [XR - 3, y1 + b, u + o - 1800 + a], r, q() * 2);
      if (u + o > 900) shape((a, b) => [WALL_X + 3, y1 + b, u + o + a], r * 0.8, q() * 2);
    }
    sg.set(M.EMIT, [0.085, 0.135, 0.075], 0, 0, 5);
    for (let i = 0; i < 150; i++) {
      const x = lerp(WALL_X + 500, XR - 500, q()), z = lerp(WALL_Z + 500, ZF - 500, q()), r = 45 + q() * q() * 190;
      shape((a, b) => [x + a, CEIL - 4, z + b], r, q() * 2);
    }
    // a crescent moon stuck up among them
    const mx = 3600, mz = 3900;
    for (let i = 0; i < 36; i++) {
      const a0 = -2.2 + i / 36 * 4.4, a1 = -2.2 + (i + 1) / 36 * 4.4;
      const outerP = a => [mx + Math.cos(a) * 640, CEIL - 6, mz + Math.sin(a) * 640];
      const innerP = a => { const w = Math.sin((a + 2.2) / 4.4 * PI), o = outerP(a); return [o[0] - Math.cos(a) * 290 * w, o[1], o[2] - Math.sin(a) * 290 * w]; };
      sg.triP(outerP(a0), outerP(a1), innerP(a1), [[0, 0], [0.1, 0], [0.1, 0.1]]);
      sg.triP(outerP(a0), innerP(a1), innerP(a0), [[0, 0], [0.1, 0.1], [0, 0.1]]);
    }
    makeMesh(sg.build(), dbl, scene, { cast: false });
  }

  // window reveals
  gb.set(M.PAINT, trimC, 0, 0, 0.4);
  const D = 330;
  slab(gb, [BX0, WY0, WALL_Z], [BX0, WY0, WALL_Z - D], [BX0, WY1, WALL_Z - D], [BX0, WY1, WALL_Z], 400);
  slab(gb, [BX1, WY0, WALL_Z - D], [BX1, WY0, WALL_Z], [BX1, WY1, WALL_Z], [BX1, WY1, WALL_Z - D], 400);
  slab(gb, [BX0, WY1, WALL_Z], [BX0, WY1, WALL_Z - D], [BX1, WY1, WALL_Z - D], [BX1, WY1, WALL_Z], 400);
  slab(gb, [WALL_X - D, WY0, LZ0], [WALL_X, WY0, LZ0], [WALL_X, WY1, LZ0], [WALL_X - D, WY1, LZ0], 400);
  slab(gb, [WALL_X, WY0, LZ1], [WALL_X - D, WY0, LZ1], [WALL_X - D, WY1, LZ1], [WALL_X, WY1, LZ1], 400);
  slab(gb, [WALL_X - D, WY1, LZ0], [WALL_X, WY1, LZ0], [WALL_X, WY1, LZ1], [WALL_X - D, WY1, LZ1], 400);
  slab(gb, [WALL_X - D, WY0, LZ1], [WALL_X, WY0, LZ1], [WALL_X, WY0, LZ0], [WALL_X - D, WY0, LZ0], 400);
  // sashes and glazing bars
  const zg = WALL_Z - 250;
  for (const x of [BX0 + 60, -480, BX1 - 60]) gb.box(F, x, (WY0 + WY1) / 2, zg, 120, WY1 - WY0, 90);
  for (const y of [WY0 + 60, 1320, 2900, WY1 - 60]) gb.box(F, (BX0 + BX1) / 2, y, zg, BX1 - BX0, y === 1320 || y === 2900 ? 55 : 120, y === 1320 || y === 2900 ? 60 : 90);
  for (const x of [-1500, 540]) gb.box(F, x, (WY0 + WY1) / 2, zg, 50, WY1 - WY0, 55);
  const xg = WALL_X - 250;
  for (const z of [LZ0 + 60, -850, LZ1 - 60]) gb.box(F, xg, (WY0 + WY1) / 2, z, 90, WY1 - WY0, 120);
  for (const y of [WY0 + 60, 1320, 2900, WY1 - 60]) gb.box(F, xg, y, (LZ0 + LZ1) / 2, y === 1320 || y === 2900 ? 60 : 90, y === 1320 || y === 2900 ? 55 : 120, LZ1 - LZ0);
  // casing
  gb.box(F, BX0 - 90, (WY0 + WY1) / 2, WALL_Z + 30, 180, WY1 - WY0, 60);
  gb.box(F, BX1 + 90, (WY0 + WY1) / 2, WALL_Z + 30, 180, WY1 - WY0, 60);
  gb.box(F, (BX0 + BX1) / 2, WY1 + 90, WALL_Z + 40, BX1 - BX0 + 420, 180, 80);
  gb.box(F, WALL_X + 30, (WY0 + WY1) / 2, LZ1 + 90, 60, WY1 - WY0, 180);
  gb.box(F, WALL_X + 40, WY1 + 90, (LZ0 + LZ1) / 2, 80, 180, LZ1 - LZ0 + 420);
  // snow lying on the outer ledges
  gb.set(M.PAINT, col('#eef3fb'), 0, 0, 0.75);
  for (let i = 0; i < 30; i++) ellipsoid(gb, BX0 + (i + 0.5) / 30 * (BX1 - BX0), WY0 + 80, WALL_Z - 380, 130, 60 + hash1(i) * 55, 90, 12, 8);
  for (let i = 0; i < 18; i++) ellipsoid(gb, WALL_X - 380, WY0 + 80, LZ0 + (i + 0.5) / 18 * (LZ1 - LZ0), 90, 60 + hash1(i + 40) * 55, 130, 12, 8);
  // curtain rail
  gb.set(M.BRASS, [0.9, 0.72, 0.42]);
  gb.beam(F, [WALL_X + 120, WY1 + 330, WALL_Z + 190], [2900, WY1 + 330, WALL_Z + 190], 70);

  // shelf with toys, a framed drawing of a rocket, and the child's bed
  gb.set(M.TIMBER, [0.9, 0.7, 0.5], 0, 0.3);
  rbox(gb, F, 5200, 2100, WALL_Z + 260, 3200, 110, 520);
  rbox(gb, F, 5200, 3600, WALL_Z + 260, 3200, 110, 520);
  const bookC = ['#8f3b2e', '#324f7c', '#4f6e45', '#b9853a', '#6a3e6e', '#d8c9a2'].map(h => col(h));
  for (const [y, x0] of [[2155, 3900], [3655, 4300]]) {
    let x = x0;
    for (let i = 0; i < 17; i++) {
      const w = 80 + hash1(i * 7 + y) * 90, h = 520 + hash1(i * 3 + y) * 320;
      gb.set(M.PAINT, bookC[(i * 5 + (y > 3000 ? 2 : 0)) % 6], 0, 0, 0.55);
      gb.box(F, x + w / 2, y + h / 2, WALL_Z + 260, w - 8, h, 420);
      x += w;
    }
  }
  gb.set(M.PAINT, col('#e7e0cc'), 0, 0, 0.7);
  gb.box(F, 3050, 1500, WALL_Z + 30, 1250, 1500, 40);
  gb.set(M.PAINT, col('#25386a'), 0, 0, 0.7); gb.box(F, 3050, 1500, WALL_Z + 54, 1090, 1340, 10);
  gb.set(M.PAINT, col('#d7503a'), 0, 0, 0.6);
  ellipsoid(gb, 3050, 1550, WALL_Z + 62, 170, 420, 8, 24, 12);
  gb.triP([2900, 1320, WALL_Z + 74], [2760, 1090, WALL_Z + 74], [2960, 1180, WALL_Z + 74]);
  gb.triP([3200, 1320, WALL_Z + 74], [3140, 1180, WALL_Z + 74], [3340, 1090, WALL_Z + 74]);
  gb.set(M.PAINT, col('#bfe0ee'), 0, 0, 0.4); ellipsoid(gb, 3050, 1640, WALL_Z + 74, 80, 80, 6, 20, 10);
  gb.set(M.PAINT, col('#f0b63c'), 0, 0, 0.6); ellipsoid(gb, 3050, 1030, WALL_Z + 70, 90, 170, 6, 16, 10);

  gb.set(M.TIMBER, [0.8, 0.55, 0.38], 0, 0.15);
  rbox(gb, F, 8600, FLOOR + 1800, 2600, 4200, 1100, 8600);
  rbox(gb, F, 8600, FLOOR + 3300, -1600, 4300, 4200, 360);
  gb.set(M.CLOTH, col('#e9e2d2'), 0, 0, 0);
  ellipsoid(gb, 8600, FLOOR + 2750, -500, 1500, 480, 900, 24, 14, 20);
  gb.set(M.CLOTH, col('#2f4f86'), 0, 0, 0);
  ellipsoid(gb, 8600, FLOOR + 2150, 3300, 2300, 850, 3900, 32, 16, 40);
  gb.set(M.CLOTH, col('#d0a24a'), 0, 0, 0);
  rbox(gb, F, 8600, FLOOR + 2960, 5200, 3700, 120, 1500, 300);
  // a rug
  gb.set(M.CLOTH, col('#8b3a34'), 0, 0, 0);
  slab(gb, [-600, FLOOR + 12, 9000], [6200, FLOOR + 12, 9000], [6200, FLOOR + 12, 2600], [-600, FLOOR + 12, 2600], 200);
  makeMesh(gb.build(), mat, scene, { cast: false });

  // curtains
  const cb = new GB();
  curtain(cb, 1420, 2480, WALL_Z + 200, SILL_Y + 10, WY1 + 300, col('#a63f35'), true, 6, 85);
  curtain(cb, 460, 1260, WALL_X + 190, SILL_Y + 10, WY1 + 300, col('#a63f35'), false, 5, 75);
  curtain(cb, WALL_X + 40, WALL_X + 520, WALL_Z + 200, SILL_Y + 10, WY1 + 300, col('#a63f35'), true, 4, 80);
  makeMesh(cb.build(), dbl, scene, { cast: false });

  // window glass: reflections of the room, frost creeping from the corners
  const frost = (w, h, pos, rotY) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      uniforms: { uSize: { value: new THREE.Vector2(w, h) } },
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `varying vec2 vP; varying vec3 vW; void main(){ vP=position.xy; vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform vec2 uSize; varying vec2 vP; varying vec3 vW;
        float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 q = abs(vP)/(uSize*.5);
          float corner = pow(q.x,5.)*.7 + pow(q.y,7.)*.5;
          // frost gathers in the corners of every pane
          vec2 cell = fract((vP + uSize*.5)/vec2(1020., 1550.));
          vec2 c = abs(cell-.5)*2.;
          float pane = pow(c.x,6.)*pow(c.y,3.) + pow(c.y,9.)*.55;
          float n = vn(vP*.012)*.5 + vn(vP*.045)*.3 + vn(vP*.17)*.2;
          float f = smoothstep(.42, .95, corner*.6 + pane*.8 + n*.55 - .15);
          float refl = smoothstep(.6,.9, vn(vec2(vP.x+vP.y*.7, vP.x*.05)*.0021))*.025;
          gl_FragColor = vec4(vec3(.30,.40,.62)*f*.75 + vec3(.9,.55,.3)*refl, f*.55 + .02);
        }`,
    }));
    m.position.set(...pos); m.rotation.y = rotY; m.updateMatrix(); m.matrixAutoUpdate = false; m.renderOrder = 4;
    scene.add(m);
  };
  frost(BX1 - BX0, WY1 - WY0, [(BX0 + BX1) / 2, (WY0 + WY1) / 2, zg - 20], 0);
  frost(LZ1 - LZ0, WY1 - WY0, [xg - 20, (WY0 + WY1) / 2, (LZ0 + LZ1) / 2], PI / 2);

  // the winter dusk outside
  const outside = new THREE.ShaderMaterial({
    uniforms: { uTime: G.uTime },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; varying vec3 vW;
      float h11(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }
      float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float side = step(vW.x, -5000.);
        float u = mix(vW.x, vW.z + 9000., side);
        float y = vW.y;
        float t = (y-380.)/3200.;
        vec3 sky = mix(vec3(1.55,.62,.28), vec3(.62,.30,.46), smoothstep(0.,.22,t));
        sky = mix(sky, vec3(.075,.12,.34), smoothstep(.15,.75,t));
        float cl = smoothstep(.45,.85, vn(vec2(u*.0006, y*.0035)) *.65 + vn(vec2(u*.0021, y*.009))*.35);
        sky = mix(sky, vec3(.30,.17,.34), cl*.6*smoothstep(0.,.2,t)*(1.-smoothstep(.45,.8,t)));
        sky += vec3(.9,.9,1.1)*step(.9985, h21(floor(vec2(u,y)/38.)))*smoothstep(.3,.7,t);
        vec3 c = sky;
        // far hills
        float hill = 420. + vn(vec2(u*.0011, 3.))*330. + vn(vec2(u*.004,9.))*80. - 200.;
        if(y < hill) c = mix(vec3(.17,.16,.33), vec3(.36,.24,.38), smoothstep(hill-260., hill, y));
        // two rows of snowy roofs with lamplit windows
        for(int L=0; L<2; L++){
          float fl = float(L);
          float cw = 430. + fl*190.;
          float cell = floor(u/cw + fl*.37);
          float fx = fract(u/cw + fl*.37)-.5;
          float base = 150. - fl*520. + h11(cell*1.7 + fl*9.)*260.;
          float roof = base + (.5-abs(fx))*(300.+h11(cell*3.1+fl)*260.);
          if(abs(fx)<.46 && y < roof){
            float snow = step(roof - 95. - 20.*vn(vec2(u*.03,fl)), y);
            vec3 wall = vec3(.050,.040,.080)*(1.+fl*.2);
            c = mix(wall, vec3(.34,.42,.72)*(1.-fl*.25), max(snow, step(roof-95., y)));
            if(y < base - 20.){
              vec2 w = vec2(fx*cw, base - 40. - y);
              vec2 g = vec2(fract(w.x/120.), fract(w.y/150.));
              float on = step(.55, h21(floor(w/vec2(120.,150.)) + cell*7. + fl*31.));
              if(g.x>.28&&g.x<.68&&g.y>.22&&g.y<.66&&abs(fx)<.38) c = mix(vec3(.02,.025,.05), vec3(2.0,1.05,.36), on);
            }
          }
          // fir trees heavy with snow
          float tc = floor(u/690. + .5 + fl*.5);
          if(h11(tc*5.3+fl) > .55){
            float tx = u - (tc - fl*.5 - .02)*690.;
            float th = 520. + h11(tc+fl)*300.; float tb = -560. - fl*350. + 200.;
            float k = (y - tb)/th;
            float wdt = (1.-k)*190.*(1. - .35*fract(k*5.));
            if(k>0. && k<1. && abs(tx)<wdt) c = mix(vec3(.018,.040,.060), vec3(.30,.40,.66), step(.72, fract(k*5.))*.8);
          }
        }
        if(y < -700.) c = mix(c, vec3(.13,.18,.36), smoothstep(-700.,-1400.,y));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(19000, 17000), outside);
  back.position.set(-500, 1500, -5000); back.updateMatrix(); back.matrixAutoUpdate = false; scene.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(19000, 17000), outside);
  left.position.set(-5400, 1500, 1800); left.rotation.y = PI / 2; left.updateMatrix(); left.matrixAutoUpdate = false; scene.add(left);

  // falling snow between the glass and the town
  {
    const n = 1500;
    const A = new Float32Array(n * 4);
    const r = mulberry32(1224);
    for (let i = 0; i < n; i++) {
      let x, z;
      if (i % 3) { x = -4800 + r() * 8200; z = -4800 + r() * 1900; }
      else { x = -5200 + r() * 1900; z = -4400 + r() * 6200; }
      A.set([x, r() * 7000, z, 9 + r() * r() * 26], i * 4);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
    g.instanceCount = n;
    const snow = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: G.uTime },
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aA; uniform float uTime; varying vec2 vQ;
        void main(){
          float sp = 170. + aA.w*8.;
          vec3 c = vec3(aA.x + sin(uTime*.7 + aA.y*.01)*60., mod(aA.y - uTime*sp, 7000.) - 2200., aA.z + cos(uTime*.5 + aA.x*.01)*50.);
          vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*aA.w; vQ = position.xy;
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: `varying vec2 vQ; void main(){ float d=length(vQ); if(d>1.) discard; float a=(1.-d*d)*.8; gl_FragColor=vec4(vec3(.78,.84,1.05)*a, a); }`,
    }));
    snow.frustumCulled = false; snow.renderOrder = 2;
    scene.add(snow);
  }
}
