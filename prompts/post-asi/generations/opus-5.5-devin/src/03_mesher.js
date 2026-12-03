// ===================== voxel mesher with baked ambient occlusion =====================
const U_TIME = { value: 0 };
class MeshBuf {
  constructor(cap = 1 << 18) { this.cap = cap; this.p = new Float32Array(cap * 3); this.n = new Int8Array(cap * 3); this.c = new Float32Array(cap * 3); this.idx = new Uint32Array(cap * 1.5); this.vc = 0; this.ic = 0; }
  ensure(nv) {
    if (this.vc + nv <= this.cap) return;
    let cap = this.cap * 2;
    while (cap < this.vc + nv) cap *= 2;
    const grow = (a, k) => { const b = new a.constructor(cap * k); b.set(a); return b; };
    this.p = grow(this.p, 3); this.n = grow(this.n, 3); this.c = grow(this.c, 3); this.idx = grow(this.idx, 1.5); this.cap = cap;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.vc * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, this.vc * 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.vc * 3), 3));
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.ic), 1));
    g.computeBoundingSphere();
    return g;
  }
}
const VDIRS = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
].map(d => {
  const off = v => v[0] + v[1] * SXY + v[2] * NX;
  return { ...d, no: off(d.n), uo: off(d.u), vo: off(d.v), p: d.n.map(c => c > 0 ? 1 : 0) };
});
const CA = [0, 1, 1, 0], CB = [0, 0, 1, 1];
const WATER_SHALLOW = new THREE.Color(0x63e6da), WATER_MID = new THREE.Color(0x27b6cf), WATER_DEEP = new THREE.Color(0x1673b0);

function meshGrid() {
  const SOLID = new Uint8Array(256);
  for (let i = 1; i < PAL.length; i++) SOLID[i] = (KIND[i] === 1 || KIND[i] === 2) ? 1 : 0;
  const WAT = M.water;
  const bufs = { 1: new MeshBuf(1 << 20), 2: new MeshBuf(1 << 15), 3: new MeshBuf(1 << 17) };
  const AOF = [0.40, 0.60, 0.80, 1.0];
  const ao = [0, 0, 0, 0];
  const tmpC = new THREE.Color();
  for (let y = 1; y < NY - 1; y++) for (let z = 1; z < NZ - 1; z++) {
    let i = (y * NZ + z) * NX + 1;
    for (let x = 1; x < NX - 1; x++, i++) {
      const id = grid[i];
      if (!id) continue;
      const k = KIND[id];
      const wx = x + GX0, wy = y + GY0, wz = z + GZ0;
      let wtop = false, depth = 0;
      if (k === 3) {
        wtop = grid[i + SXY] !== WAT;
        let j = i - SXY; while (grid[j] === WAT && depth < 6) { depth++; j -= SXY; }
      }
      for (let d = 0; d < 6; d++) {
        const D = VDIRS[d], ni = i + D.no, nid = grid[ni];
        if (k === 3) { if (d === 3 || (nid && (nid === WAT || SOLID[nid]))) continue; }
        else if (SOLID[nid] || nid === WAT) continue;
        const b = bufs[k];
        b.ensure(4);
        const v0 = b.vc;
        let r, g, bl;
        if (k === 3) {
          const f = clamp(depth / 3, 0, 1);
          if (f < 0.5) tmpC.copy(WATER_SHALLOW).lerp(WATER_MID, f * 2); else tmpC.copy(WATER_MID).lerp(WATER_DEEP, (f - 0.5) * 2);
          r = tmpC.r; g = tmpC.g; bl = tmpC.b;
        } else {
          const base = PAL[id], j = 1 + VARY[id] * (hash3(wx, wy, wz) * 2 - 1);
          r = base[0] * j; g = base[1] * j; bl = base[2] * j;
        }
        for (let c = 0; c < 4; c++) {
          const a = CA[c], bb = CB[c];
          let px = wx + D.p[0] + a * D.u[0] + bb * D.v[0];
          let py = wy + D.p[1] + a * D.u[1] + bb * D.v[1];
          let pz = wz + D.p[2] + a * D.u[2] + bb * D.v[2];
          if (k === 3 && wtop && py === wy + 1) py -= 0.16;
          let f = 1;
          if (k === 1) {
            const du = a ? D.uo : -D.uo, dv = bb ? D.vo : -D.vo;
            const s1 = SOLID[grid[ni + du]], s2 = SOLID[grid[ni + dv]], cc = SOLID[grid[ni + du + dv]];
            ao[c] = (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
            f = AOF[ao[c]];
          } else ao[c] = 3;
          const o = b.vc * 3;
          b.p[o] = px; b.p[o + 1] = py; b.p[o + 2] = pz;
          b.n[o] = D.n[0] * 127; b.n[o + 1] = D.n[1] * 127; b.n[o + 2] = D.n[2] * 127;
          b.c[o] = r * f; b.c[o + 1] = g * f; b.c[o + 2] = bl * f;
          b.vc++;
        }
        const I = b.idx, o = b.ic;
        if (ao[0] + ao[2] >= ao[1] + ao[3]) { I[o] = v0; I[o + 1] = v0 + 1; I[o + 2] = v0 + 2; I[o + 3] = v0; I[o + 4] = v0 + 2; I[o + 5] = v0 + 3; }
        else { I[o] = v0 + 1; I[o + 1] = v0 + 2; I[o + 2] = v0 + 3; I[o + 3] = v0 + 1; I[o + 4] = v0 + 3; I[o + 5] = v0; }
        b.ic += 6;
      }
    }
  }
  STATS.voxFaces = bufs[1].vc / 4; STATS.emitFaces = bufs[2].vc / 4; STATS.waterFaces = bufs[3].vc / 4;
  const terrain = addMesh(bufs[1].geometry(), MATS.vox);
  const emis = addMesh(bufs[2].geometry(), MATS.veins, { cast: false, recv: false });
  const water = addMesh(bufs[3].geometry(), waterMat, { cast: false, recv: true });
  return { terrain, emis, water };
}

// veins pulse gently (light travelling through the fibre seams)
MATS.veins = new THREE.MeshBasicMaterial({ vertexColors: true });
MATS.veins.onBeforeCompile = sh => {
  sh.uniforms.uTime = U_TIME;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      float pulse = 0.72 + 0.28 * sin(dot(vWP, vec3(0.11, 0.23, 0.07)) - uTime * 6.2831853 / 16.0 * 4.0);
      diffuseColor.rgb *= pulse;`);
};

// water: depth-tinted vertex colours, animated wave normals on top faces, foam streaks on falling faces
const waterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.2 });
waterMat.onBeforeCompile = sh => {
  sh.uniforms.uTime = U_TIME;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; uniform float uTime;
      float wh(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float T = uTime * 6.2831853 / 16.0;
        if (vWN.y > 0.5) {
          vec2 p = vWP.xz;
          float rip = sin(p.x * 1.3 + p.y * 0.7 + T * 10.0) * sin(p.y * 1.1 - p.x * 0.4 - T * 7.0);
          diffuseColor.rgb *= 1.0 + 0.10 * rip;
          float gl = pow(max(0.0, sin(p.x * 0.8 - p.y * 1.2 + T * 6.0) * sin(p.x * 0.5 + p.y * 0.9 - T * 5.0)), 10.0);
          diffuseColor.rgb += vec3(0.35, 0.45, 0.45) * gl;
        } else {
          float colId = wh(vWP.xz * 1.0 + vWP.y * 0.0);
          float s = fract(vWP.y * 0.55 + uTime / 16.0 * 12.0 + colId);
          float foam = smoothstep(0.55, 0.9, s) * 0.8 + 0.25;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.98, 1.0), foam);
        }
      }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (vWN.y > 0.5) {
        float T = uTime * 6.2831853 / 16.0;
        vec2 p = vWP.xz;
        float dx = 0.10 * cos(p.x * 1.3 + p.y * 0.7 + T * 10.0) * 1.3 + 0.07 * cos(p.x * 2.1 - p.y * 1.7 + T * 14.0) * 2.1 + 0.05 * cos(p.x * 0.6 + T * 4.0) * 0.6;
        float dz = 0.10 * cos(p.x * 1.3 + p.y * 0.7 + T * 10.0) * 0.7 - 0.07 * cos(p.x * 2.1 - p.y * 1.7 + T * 14.0) * 1.7 + 0.06 * cos(p.y * 0.9 - T * 6.0) * 0.9;
        normal = normalize((viewMatrix * vec4(normalize(vec3(-dx, 1.0, -dz)), 0.0)).xyz);
      }`);
};
