// ---------------------------------------------------------------- start-up global illumination bake
// A small GPU path tracer: bounced sun + sky + lamps are gathered per architecture vertex and into a
// volume of ambient cubes (for everything that moves or is too small to bake).
const BAKE_W = 2048;

function floatTex(data, w = BAKE_W) {
  const h = Math.max(1, Math.ceil(data.length / 4 / w));
  const full = new Float32Array(w * h * 4);
  full.set(data);
  const t = new THREE.DataTexture(full, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

function buildBVH(P, T) {
  // P: Float32Array triangle corner positions (9 per triangle). Returns node array and triangle order.
  const n = T;
  const bmin = new Float32Array(n * 3), bmax = new Float32Array(n * 3), cen = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const a = P[i * 9 + k], b = P[i * 9 + 3 + k], c = P[i * 9 + 6 + k];
      bmin[i * 3 + k] = Math.min(a, b, c); bmax[i * 3 + k] = Math.max(a, b, c);
      cen[i * 3 + k] = (a + b + c) / 3;
    }
  }
  const order = new Int32Array(n).map((_, i) => i);
  const nodes = [];
  const alloc = () => { nodes.push({ min: [0, 0, 0], max: [0, 0, 0], a: 0, count: 0 }); return nodes.length - 1; };
  const stack = [[alloc(), 0, n, 0]];
  const BINS = 12;
  const binMin = new Float64Array(BINS * 3), binMax = new Float64Array(BINS * 3), binN = new Int32Array(BINS);
  const area = (mn, mx) => { const x = mx[0] - mn[0], y = mx[1] - mn[1], z = mx[2] - mn[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  while (stack.length) {
    const [ni, start, end, depth] = stack.pop();
    const node = nodes[ni];
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], cmn = [1e9, 1e9, 1e9], cmx = [-1e9, -1e9, -1e9];
    for (let i = start; i < end; i++) {
      const t = order[i] * 3;
      for (let k = 0; k < 3; k++) {
        if (bmin[t + k] < mn[k]) mn[k] = bmin[t + k];
        if (bmax[t + k] > mx[k]) mx[k] = bmax[t + k];
        if (cen[t + k] < cmn[k]) cmn[k] = cen[t + k];
        if (cen[t + k] > cmx[k]) cmx[k] = cen[t + k];
      }
    }
    node.min = mn.map((v) => v - 1e-4); node.max = mx.map((v) => v + 1e-4);
    const count = end - start;
    if (count <= 4 || depth >= 28) { node.a = start; node.count = count; continue; }
    let axis = 0;
    if (cmx[1] - cmn[1] > cmx[axis] - cmn[axis]) axis = 1;
    if (cmx[2] - cmn[2] > cmx[axis] - cmn[axis]) axis = 2;
    const ext = cmx[axis] - cmn[axis];
    let mid = -1;
    if (ext > 1e-6) {
      binMin.fill(1e9); binMax.fill(-1e9); binN.fill(0);
      const binOf = (t) => Math.min(BINS - 1, Math.floor(((cen[t * 3 + axis] - cmn[axis]) / ext) * BINS));
      for (let i = start; i < end; i++) {
        const t = order[i], b = binOf(t);
        binN[b]++;
        for (let k = 0; k < 3; k++) {
          if (bmin[t * 3 + k] < binMin[b * 3 + k]) binMin[b * 3 + k] = bmin[t * 3 + k];
          if (bmax[t * 3 + k] > binMax[b * 3 + k]) binMax[b * 3 + k] = bmax[t * 3 + k];
        }
      }
      let best = 1e30, bestB = -1;
      for (let s = 1; s < BINS; s++) {
        const l0 = [1e9, 1e9, 1e9], l1 = [-1e9, -1e9, -1e9], r0 = [1e9, 1e9, 1e9], r1 = [-1e9, -1e9, -1e9];
        let nl = 0, nr = 0;
        for (let b = 0; b < BINS; b++) {
          const lo = b < s ? l0 : r0, hi = b < s ? l1 : r1;
          if (!binN[b]) continue;
          if (b < s) nl += binN[b]; else nr += binN[b];
          for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], binMin[b * 3 + k]); hi[k] = Math.max(hi[k], binMax[b * 3 + k]); }
        }
        if (!nl || !nr) continue;
        const cost = nl * area(l0, l1) + nr * area(r0, r1);
        if (cost < best) { best = cost; bestB = s; }
      }
      if (bestB > 0) {
        let i = start, j = end - 1;
        while (i <= j) {
          if (binOf(order[i]) < bestB) i++;
          else { const tmp = order[i]; order[i] = order[j]; order[j] = tmp; j--; }
        }
        mid = i;
      }
    }
    if (mid <= start || mid >= end) mid = (start + end) >> 1;
    const left = alloc(); alloc();
    node.a = left; node.count = 0;
    stack.push([left, start, mid, depth + 1], [left + 1, mid, end, depth + 1]);
  }
  return { nodes, order };
}

const BAKE_FS = /* glsl */`
precision highp float;
precision highp int;
#define PI 3.141592653589793
uniform highp sampler2D uNodes, uTris, uAttr, uPos, uNrm, uPrev;
uniform vec3 uSunDir, uSunCol, uSkyZen, uSkyHor, uSkyGnd;
uniform float uSkyScale;
uniform int uCount, uBatch, uTotal, uVertCount;
uniform vec4 uLampP[12];   // xyz, radius
uniform vec4 uLampC[12];   // rgb
uniform int uLampN;
vec4 fetch(highp sampler2D t, int i){ return texelFetch(t, ivec2(i & 2047, i >> 11), 0); }

bool boxHit(vec3 mn, vec3 mx, vec3 ro, vec3 inv, float tmax, out float tn){
  vec3 a = (mn - ro) * inv, b = (mx - ro) * inv;
  vec3 lo = min(a, b), hi = max(a, b);
  tn = max(max(lo.x, lo.y), max(lo.z, 0.0));
  float tf = min(min(hi.x, hi.y), min(hi.z, tmax));
  return tn <= tf;
}
float trace(vec3 ro, vec3 rd, float tmax, bool anyHit, out int tri, out vec2 bc, out bool back){
  tri = -1; bc = vec2(0.0); back = false;
  vec3 inv = 1.0 / (rd + vec3(equal(rd, vec3(0.0))) * 1e-8);
  int stack[40]; int sp = 0; int node = 0;
  float t = tmax;
  for (int it = 0; it < 600; it++) {
    vec4 n0 = fetch(uNodes, node * 2), n1 = fetch(uNodes, node * 2 + 1);
    int cnt = int(n1.w), a = int(n0.w);
    if (cnt > 0) {
      for (int k = 0; k < cnt; k++) {
        int ti = a + k;
        vec4 v0 = fetch(uTris, ti * 3), e1 = fetch(uTris, ti * 3 + 1), e2 = fetch(uTris, ti * 3 + 2);
        vec3 pv = cross(rd, e2.xyz);
        float det = dot(e1.xyz, pv);
        if (abs(det) < 1e-9) continue;
        float id = 1.0 / det;
        vec3 tv = ro - v0.xyz;
        float u = dot(tv, pv) * id;
        if (u < -1e-5 || u > 1.00001) continue;
        vec3 qv = cross(tv, e1.xyz);
        float v = dot(rd, qv) * id;
        if (v < -1e-5 || u + v > 1.00001) continue;
        float h = dot(e2.xyz, qv) * id;
        if (h > 0.0005 && h < t) {
          t = h; tri = ti; bc = vec2(u, v); back = det < 0.0;
          if (anyHit) return t;
        }
      }
    } else {
      float tl, tr;
      bool hl = boxHit(fetch(uNodes, a * 2).xyz, fetch(uNodes, a * 2 + 1).xyz, ro, inv, t, tl);
      bool hr = boxHit(fetch(uNodes, a * 2 + 2).xyz, fetch(uNodes, a * 2 + 3).xyz, ro, inv, t, tr);
      if (hl && hr) {
        bool lf = tl < tr;
        stack[sp++] = lf ? a + 1 : a;
        node = lf ? a : a + 1;
        continue;
      }
      if (hl) { node = a; continue; }
      if (hr) { node = a + 1; continue; }
    }
    if (sp == 0) break;
    node = stack[--sp];
  }
  return tri >= 0 ? t : -1.0;
}
vec3 sky(vec3 d){
  float y = d.y;
  vec3 col = mix(uSkyHor, uSkyZen, pow(clamp(y, 0.0, 1.0), 0.55));
  col += vec3(1.0, 0.72, 0.42) * pow(max(dot(d, uSunDir), 0.0), 6.0) * 0.2;
  if (y < 0.0) col = mix(uSkyHor, uSkyGnd, smoothstep(0.0, 0.25, -y));
  return col * uSkyScale;
}
vec3 lampLight(vec3 p, vec3 n, vec3 jit){
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    if (i >= uLampN) break;
    vec3 lp = uLampP[i].xyz + jit * uLampP[i].w;
    vec3 d = lp - p; float dist = length(d); vec3 l = d / dist;
    float c = dot(n, l);
    if (c <= 0.0) continue;
    float e = c / (dist * dist + 0.09);
    if (e * max(uLampC[i].r, uLampC[i].g) < 0.003) continue;
    int tri; vec2 bc; bool back;
    if (trace(p, l, dist - 0.02, true, tri, bc, back) > 0.0) continue;
    sum += uLampC[i].rgb * e;
  }
  return sum;
}
float radicalInverse(uint b){
  b = (b << 16u) | (b >> 16u);
  b = ((b & 0x55555555u) << 1u) | ((b & 0xAAAAAAAAu) >> 1u);
  b = ((b & 0x33333333u) << 2u) | ((b & 0xCCCCCCCCu) >> 2u);
  b = ((b & 0x0F0F0F0Fu) << 4u) | ((b & 0xF0F0F0F0u) >> 4u);
  b = ((b & 0x00FF00FFu) << 8u) | ((b & 0xFF00FF00u) >> 8u);
  return float(b) * 2.3283064365386963e-10;
}
uint hashU(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }

void main(){
  ivec2 px = ivec2(gl_FragCoord.xy);
  int id = px.y * 2048 + px.x;
  if (id >= uCount) { gl_FragColor = vec4(0.0); return; }
  vec3 P = fetch(uPos, id).xyz, N = normalize(fetch(uNrm, id).xyz);
  vec3 T = normalize(abs(N.y) < 0.99 ? cross(vec3(0.0, 1.0, 0.0), N) : cross(vec3(1.0, 0.0, 0.0), N));
  vec3 B = cross(N, T);
  vec3 ro = P + N * 0.006;
  uint h = hashU(uint(id) + 1u);
  vec2 rot = vec2(float(h & 0xffffu), float(h >> 16u)) / 65536.0;
  vec3 sum = vec3(0.0); float backs = 0.0;
  for (int s = 0; s < SPB; s++) {
    uint k = uint(uBatch * SPB + s);
    vec2 u = fract(vec2((float(k) + 0.5) / float(uTotal), radicalInverse(k)) + rot);
    float r = sqrt(u.x), phi = 2.0 * PI * u.y;
    vec3 d = normalize(T * (r * cos(phi)) + B * (r * sin(phi)) + N * sqrt(max(0.0, 1.0 - u.x)));
    int tri; vec2 bc; bool back;
    float t = trace(ro, d, 200.0, false, tri, bc, back);
    vec3 L = vec3(0.0);
    if (t < 0.0) L = sky(d);
    else if (back) backs += 1.0;
    else {
      vec4 v0 = fetch(uTris, tri * 3), e1 = fetch(uTris, tri * 3 + 1), e2 = fetch(uTris, tri * 3 + 2);
      vec4 att = fetch(uAttr, tri);
      vec3 Q = ro + d * t;
      vec3 Ng = normalize(cross(e1.xyz, e2.xyz));
      vec3 qo = Q + Ng * 0.004;
      vec3 E = vec3(0.0);
      float ns = dot(Ng, uSunDir);
      if (ns > 0.0) {
        int t2; vec2 b2; bool bk;
        if (trace(qo, uSunDir, 200.0, true, t2, b2, bk) < 0.0) E += uSunCol * ns;
      }
      E += lampLight(qo, Ng, vec3(0.0));
      int i0 = int(v0.w), i1 = int(e1.w), i2 = int(e2.w);
      if (i0 >= 0) E += fetch(uPrev, i0).rgb * (1.0 - bc.x - bc.y) + fetch(uPrev, i1).rgb * bc.x + fetch(uPrev, i2).rgb * bc.y;
      else E += mix(uSkyGnd, uSkyHor, 0.4) * 0.35 * uSkyScale;
      L = att.rgb * E + att.rgb * att.a;
    }
    // direct light from the lamps onto this point (soft: jittered source)
    uint j = hashU(h + k * 7u);
    vec3 jit = vec3(float(j & 1023u), float((j >> 10u) & 1023u), float((j >> 20u) & 1023u)) / 511.5 - 1.0;
    if ((s & 3) == 0) L += lampLight(ro, N, jit) * 4.0;
    sum += min(L, vec3(12.0));
  }
  gl_FragColor = vec4(sum / float(uTotal), backs / float(uTotal));
}
`;

async function bakeCell(renderer, cell, progress) {
  const SPB = 16;
  // ---- gather triangles ------------------------------------------------------
  const meshes = cell.staticMeshes;
  let vertCount = 0, triCount = 0;
  for (const m of meshes) { vertCount += m.geometry.attributes.position.count; triCount += m.geometry.index.count / 3; }
  const px = cell.proxies;                       // [{box:[x0,y0,z0,x1,y1,z1], color}]
  const total = triCount + px.length * 12;
  const P = new Float32Array(total * 9);
  const attrs = new Float32Array(total * 4);
  const ids = new Int32Array(total * 3).fill(-1);
  const vpos = new Float32Array(vertCount * 3), vnrm = new Float32Array(vertCount * 3), vin = new Float32Array(vertCount * 4);
  let vb = 0, tb = 0;
  const albedoScale = { 1: 0.97, 2: 0.86, 3: 0.95, 4: 0.97, 6: 0.55, 10: 0.78, 12: 0.8, 14: 0.95 };
  for (const m of meshes) {
    const g = m.geometry, pa = g.attributes.position.array, na = g.attributes.normal.array, ca = g.attributes.color.array,
      da = g.attributes.aDat.array, ix = g.index.array, nv = g.attributes.position.count;
    vpos.set(pa, vb * 3); vnrm.set(na, vb * 3);
    for (let t = 0; t < ix.length; t += 3, tb++) {
      const a = ix[t], b = ix[t + 1], c = ix[t + 2];
      const tri = [a, b, c];
      for (let k = 0; k < 3; k++) {
        const v = tri[k];
        P.set([pa[v * 3], pa[v * 3 + 1], pa[v * 3 + 2]], tb * 9 + k * 3);
        ids[tb * 3 + k] = vb + v;
      }
      const id = da[a * 4], k = albedoScale[id] || 1;
      if (id === 16) attrs.set([ca[a * 3] * 0.3, ca[a * 3 + 1] * 0.3, ca[a * 3 + 2] * 0.3, da[a * 4 + 2] * 0.5], tb * 4);
      else attrs.set([Math.min(0.9, ca[a * 3] * k), Math.min(0.9, ca[a * 3 + 1] * k), Math.min(0.9, ca[a * 3 + 2] * k), 0], tb * 4);
      // nudge each vertex's sample point toward its triangles so wall/floor corners do not start inside geometry
      const cx = (pa[a * 3] + pa[b * 3] + pa[c * 3]) / 3, cy = (pa[a * 3 + 1] + pa[b * 3 + 1] + pa[c * 3 + 1]) / 3,
        cz = (pa[a * 3 + 2] + pa[b * 3 + 2] + pa[c * 3 + 2]) / 3;
      for (const v of tri) {
        const j = (vb + v) * 4;
        vin[j] += cx - pa[v * 3]; vin[j + 1] += cy - pa[v * 3 + 1]; vin[j + 2] += cz - pa[v * 3 + 2]; vin[j + 3] += 1;
      }
    }
    vb += nv;
  }
  for (const q of px) {
    const [x0, y0, z0, x1, y1, z1] = q.box;
    const c = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
    const faces = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]];
    const col = rgb(q.color || '#8a7a66');
    for (const f of faces) {
      for (const tri of [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) {
        tri.forEach((v, k) => P.set(c(v), tb * 9 + k * 3));
        attrs.set([col.r, col.g, col.b, 0], tb * 4); tb++;
      }
    }
  }
  const { nodes, order } = buildBVH(P, total);
  const nodeData = new Float32Array(nodes.length * 8);
  nodes.forEach((n, i) => nodeData.set([...n.min, n.a, ...n.max, n.count], i * 8));
  const triData = new Float32Array(total * 12), attData = new Float32Array(total * 4);
  for (let i = 0; i < total; i++) {
    const s = order[i];
    for (let k = 0; k < 3; k++) {
      const x = P[s * 9 + k], e1 = P[s * 9 + 3 + k] - x, e2 = P[s * 9 + 6 + k] - x;
      triData[i * 12 + k] = x; triData[i * 12 + 4 + k] = e1; triData[i * 12 + 8 + k] = e2;
    }
    triData[i * 12 + 3] = ids[s * 3]; triData[i * 12 + 7] = ids[s * 3 + 1]; triData[i * 12 + 11] = ids[s * 3 + 2];
    attData.set(attrs.subarray(s * 4, s * 4 + 4), i * 4);
  }
  // ---- bake points: architecture vertices, then probes x 6 directions ---------
  const pb = cell.o.probeBounds || cell.o.shadowBounds;
  const step = cell.o.probeStep || 0.75;
  const size = pb.getSize(V3());
  const res = V3(Math.max(2, Math.round(size.x / step) + 1), Math.max(2, Math.round(size.y / step) + 1), Math.max(2, Math.round(size.z / step) + 1));
  const probeCount = res.x * res.y * res.z;
  const count = vertCount + probeCount * 6;
  const posData = new Float32Array(count * 4), nrmData = new Float32Array(count * 4);
  for (let i = 0; i < vertCount; i++) {
    const n = Math.max(1, vin[i * 4 + 3]);
    for (let k = 0; k < 3; k++) {
      let inward = vin[i * 4 + k] / n;
      posData[i * 4 + k] = vpos[i * 3 + k] + clamp(inward * 0.3, -0.018, 0.018);
      nrmData[i * 4 + k] = vnrm[i * 3 + k];
    }
  }
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  let q = vertCount;
  for (let f = 0; f < 6; f++) {
    for (let z = 0; z < res.z; z++) for (let y = 0; y < res.y; y++) for (let x = 0; x < res.x; x++, q++) {
      posData.set([pb.min.x + (size.x * x) / (res.x - 1), pb.min.y + (size.y * y) / (res.y - 1), pb.min.z + (size.z * z) / (res.z - 1)], q * 4);
      nrmData.set(dirs[f], q * 4);
    }
  }
  const tex = { nodes: floatTex(nodeData), tris: floatTex(triData), att: floatTex(attData), pos: floatTex(posData), nrm: floatTex(nrmData) };
  const H = Math.ceil(count / BAKE_W);
  const mkRT = () => new THREE.WebGLRenderTarget(BAKE_W, H, {
    type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
  });
  let prev = mkRT(), cur = mkRT();
  const lampP = Array.from({ length: 12 }, () => new THREE.Vector4()), lampC = Array.from({ length: 12 }, () => new THREE.Vector4());
  cell.lamps.slice(0, 12).forEach((l, i) => { lampP[i].set(l.p.x, l.p.y, l.p.z, l.radius || 0.08); const c = rgb(l.color); lampC[i].set(c.r * l.power, c.g * l.power, c.b * l.power, 0); });
  const mat = new THREE.ShaderMaterial({
    defines: { SPB },
    uniforms: {
      uNodes: { value: tex.nodes }, uTris: { value: tex.tris }, uAttr: { value: tex.att }, uPos: { value: tex.pos }, uNrm: { value: tex.nrm }, uPrev: { value: null },
      uSunDir: { value: cell.sunDir }, uSunCol: { value: cell.o.sunCol }, uSkyZen: { value: cell.o.sky.zen }, uSkyHor: { value: cell.o.sky.hor }, uSkyGnd: { value: cell.o.sky.gnd },
      uSkyScale: { value: cell.o.skyBake ?? 1.0 }, uCount: { value: count }, uBatch: { value: 0 }, uTotal: { value: 64 }, uVertCount: { value: vertCount },
      uLampP: { value: lampP }, uLampC: { value: lampC }, uLampN: { value: Math.min(12, cell.lamps.length) },
    },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: BAKE_FS, depthTest: false, depthWrite: false,
  });
  mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const gl = renderer.getContext();
  const passes = cell.o.bakePasses || [48, 64, 160];
  let done = 0; const work = passes.reduce((a, b) => a + b, 0);
  for (let p = 0; p < passes.length; p++) {
    renderer.setRenderTarget(cur); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
    mat.uniforms.uPrev.value = prev.texture;
    mat.uniforms.uTotal.value = passes[p];
    const batches = passes[p] / SPB;
    const ROWS = 12;
    for (let b = 0; b < batches; b++) {
      mat.uniforms.uBatch.value = b;
      for (let y = 0; y < H; y += ROWS) {
        cur.scissor.set(0, y, BAKE_W, ROWS); cur.scissorTest = true;
        renderer.setRenderTarget(cur);
        renderer.render(scene, cam);
        gl.flush();
      }
      done += SPB;
      const one = new Float32Array(4);
      renderer.readRenderTargetPixels(cur, 0, 0, 1, 1, one);     // sync so the GPU queue never runs long
      if (progress) { progress(done / work); await yieldFrame(); }
    }
    cur.scissorTest = false;
    const t = prev; prev = cur; cur = t;
  }
  const out = new Float32Array(BAKE_W * H * 4);
  renderer.readRenderTargetPixels(prev, 0, 0, BAKE_W, H, out);
  // ---- repair vertices that sit inside geometry, then lightly denoise -----------
  const val = new Float32Array(vertCount * 3), ok = new Uint8Array(vertCount);
  for (let i = 0; i < vertCount; i++) {
    ok[i] = out[i * 4 + 3] < 0.28 ? 1 : 0;
    for (let k = 0; k < 3; k++) val[i * 3 + k] = out[i * 4 + k];
  }
  const adj = Array.from({ length: vertCount }, () => []);
  for (let t = 0; t < triCount; t++) {
    const a = ids[t * 3], b = ids[t * 3 + 1], c = ids[t * 3 + 2];
    adj[a].push(b, c); adj[b].push(a, c); adj[c].push(a, b);
  }
  for (let it = 0; it < 8; it++) {
    const fix = [];
    for (let i = 0; i < vertCount; i++) {
      if (ok[i]) continue;
      let n = 0, r = 0, g = 0, b = 0;
      for (const j of adj[i]) if (ok[j]) { n++; r += val[j * 3]; g += val[j * 3 + 1]; b += val[j * 3 + 2]; }
      if (n) fix.push([i, r / n, g / n, b / n]);
    }
    for (const [i, r, g, b] of fix) { val[i * 3] = r; val[i * 3 + 1] = g; val[i * 3 + 2] = b; ok[i] = 1; }
  }
  const smoothVal = val.slice();
  for (let i = 0; i < vertCount; i++) {
    if (!adj[i].length) continue;
    let w = 2, r = val[i * 3] * 2, g = val[i * 3 + 1] * 2, b = val[i * 3 + 2] * 2;
    for (const j of adj[i]) if (ok[j]) { w++; r += val[j * 3]; g += val[j * 3 + 1]; b += val[j * 3 + 2]; }
    smoothVal[i * 3] = r / w; smoothVal[i * 3 + 1] = g / w; smoothVal[i * 3 + 2] = b / w;
  }
  vb = 0;
  for (const m of meshes) {
    const a = m.geometry.attributes.aGI;
    a.array.set(smoothVal.subarray(vb * 3, (vb + a.count) * 3));
    a.needsUpdate = true; vb += a.count;
  }
  // ---- probe volume ----------------------------------------------------------
  const vol = new Float32Array(probeCount * 6 * 4);
  for (let f = 0; f < 6; f++) {
    const base = vertCount + f * probeCount;
    const pv = new Float32Array(probeCount * 3), pok = new Uint8Array(probeCount);
    for (let i = 0; i < probeCount; i++) {
      pok[i] = out[(base + i) * 4 + 3] < 0.2 ? 1 : 0;
      for (let k = 0; k < 3; k++) pv[i * 3 + k] = out[(base + i) * 4 + k];
    }
    for (let it = 0; it < 6; it++) {
      const fix = [];
      for (let i = 0; i < probeCount; i++) {
        if (pok[i]) continue;
        const x = i % res.x, y = Math.floor(i / res.x) % res.y, z = Math.floor(i / (res.x * res.y));
        let n = 0; const s = [0, 0, 0];
        for (const [dx, dy, dz] of dirs) {
          const X = x + dx, Y = y + dy, Z = z + dz;
          if (X < 0 || Y < 0 || Z < 0 || X >= res.x || Y >= res.y || Z >= res.z) continue;
          const j = X + res.x * (Y + res.y * Z);
          if (pok[j]) { n++; for (let k = 0; k < 3; k++) s[k] += pv[j * 3 + k]; }
        }
        if (n) fix.push([i, s.map((v) => v / n)]);
      }
      for (const [i, s] of fix) { pv.set(s, i * 3); pok[i] = 1; }
    }
    for (let z = 0; z < res.z; z++) for (let y = 0; y < res.y; y++) for (let x = 0; x < res.x; x++) {
      const i = x + res.x * (y + res.y * z);
      const w = (f * res.x + x) + 6 * res.x * (y + res.y * z);
      vol.set([pv[i * 3], pv[i * 3 + 1], pv[i * 3 + 2], 1], w * 4);
    }
  }
  const half = new Uint16Array(vol.length);
  for (let i = 0; i < vol.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(vol[i], 60000));
  const t3 = new THREE.Data3DTexture(half, res.x * 6, res.y, res.z);
  t3.format = THREE.RGBAFormat; t3.type = THREE.HalfFloatType;
  t3.minFilter = t3.magFilter = THREE.LinearFilter; t3.unpackAlignment = 1; t3.needsUpdate = true;
  cell.u.uProbe.value = t3;
  cell.u.uProbeMin.value.copy(pb.min);
  cell.u.uProbeInv.value.set(1 / size.x, 1 / size.y, 1 / size.z);
  cell.u.uProbeRes.value.copy(res);
  for (const k of Object.values(tex)) k.dispose();
  prev.dispose(); cur.dispose(); mat.dispose();
  return { vertCount, triCount: total, probes: probeCount, rays: count * work };
}
