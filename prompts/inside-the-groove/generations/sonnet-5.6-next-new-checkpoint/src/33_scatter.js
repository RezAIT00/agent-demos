// ============================================================================
// Many small things: instances kept in spatial cells, with per-frame level of
// detail and culling, packed into one InstancedMesh per level.
// ============================================================================
class Scatter {
  constructor(opt) {
    this.opt = { cell: 160, keepNear: 420, ...opt };       // geos, mat, dist, cast
    this.cells = new Map();
    this.total = 0;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
  }
  // record-frame position, yaw about up, scale, tint (4 numbers)
  add(x, y, z, yaw = 0, scale = 1, tint = null) {
    this._q.setFromAxisAngle(this._up, yaw);
    if (typeof scale === 'number') this._s.setScalar(scale); else this._s.set(scale[0], scale[1], scale[2]);
    this._m.compose(this._p.set(x, y, z), this._q, this._s);
    this.addMatrix(this._m, tint);
  }
  addMatrix(m, tint = null) {
    const e = m.elements, x = e[12], y = e[13], z = e[14];
    const key = (Math.floor(x / this.opt.cell) + 4096) * 8192 + (Math.floor(z / this.opt.cell) + 4096);
    let c = this.cells.get(key);
    if (!c) { c = { m: [], t: [], n: 0, min: [x, y, z], max: [x, y, z] }; this.cells.set(key, c); }
    for (let i = 0; i < 16; i++) c.m.push(e[i]);
    if (tint) c.t.push(tint[0], tint[1], tint[2], tint[3]); else c.t.push(0, 0, 0, 0);
    c.n++;
    this.total++;
    for (const [i, v] of [[0, x], [1, y], [2, z]]) { if (v < c.min[i]) c.min[i] = v; if (v > c.max[i]) c.max[i] = v; }
  }
  finalize(stage, group) {
    const { geos, mat, cast = [] } = this.opt;
    for (const c of this.cells.values()) {
      c.m = new Float32Array(c.m);
      c.t = new Float32Array(c.t);
      c.centre = new THREE.Vector3((c.min[0] + c.max[0]) / 2, (c.min[1] + c.max[1]) / 2, (c.min[2] + c.max[2]) / 2);
      c.radius = Math.hypot(c.max[0] - c.min[0], c.max[1] - c.min[1], c.max[2] - c.min[2]) / 2 + (this.opt.pad ?? 12);
    }
    this.meshes = geos.map((geo, lod) => {
      if (!geo || !this.total) return null;
      const cap = Math.min(this.total, this.opt.cap?.[lod] ?? this.total);
      const g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
      g.setIndex(geo.index);
      const tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      tint.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aTint', tint);
      const mesh = new THREE.InstancedMesh(g, Array.isArray(mat) ? mat[lod] : mat, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.userData.cap = cap;
      if (this.opt.raw) group.add(mesh); else stage.add(mesh, group, { cast: !!cast[lod] });
      return mesh;
    });
    return this;
  }
  // camera in record coordinates, frustum in record coordinates
  update(cam, frustum, scale = 1, slack = 0) {
    if (!this.meshes) return;
    const dist = this.opt.dist;
    const used = this.meshes.map(() => 0);
    const sphere = Scatter._sphere || (Scatter._sphere = new THREE.Sphere());
    for (const c of this.cells.values()) {
      const d = Math.max(0, cam.distanceTo(c.centre) - c.radius);
      let lod = -1;
      for (let i = 0; i < dist.length; i++) if (d < dist[i] * scale) { lod = i; break; }
      if (lod < 0) continue;
      const mesh = this.meshes[lod];
      if (!mesh) continue;
      if (d > this.opt.keepNear) {
        sphere.center.copy(c.centre); sphere.radius = c.radius + slack;
        if (!frustum.intersectsSphere(sphere)) continue;
      }
      if (used[lod] + c.n > mesh.userData.cap) continue;
      mesh.instanceMatrix.array.set(c.m, used[lod] * 16);
      mesh.geometry.attributes.aTint.array.set(c.t, used[lod] * 4);
      used[lod] += c.n;
    }
    this.meshes.forEach((mesh, lod) => {
      if (!mesh) return;
      mesh.count = used[lod];
      mesh.visible = used[lod] > 0;
      if (!used[lod]) return;
      const a = mesh.instanceMatrix, b = mesh.geometry.attributes.aTint;
      a.clearUpdateRanges(); a.addUpdateRange(0, used[lod] * 16); a.needsUpdate = true;
      b.clearUpdateRanges(); b.addUpdateRange(0, used[lod] * 4); b.needsUpdate = true;
    });
  }
}

// ----------------------------------------------------------------- lantern light
// Each street lantern is a real light: a sphere volume shading the G-buffer.
function lanternLightMaterial() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      tA: { value: null }, tN: { value: null }, tD: { value: null }, tE: { value: null }, uRes: { value: new THREE.Vector2() },
      uCamPos: { value: new THREE.Vector3() }, uCamRot: { value: new THREE.Matrix3() }, uProj: { value: new THREE.Vector4() },
      uGain: { value: 1 }, uTime: SHARED.uTime,
    },
    vertexShader: /* glsl */`
      attribute vec4 aTint;
      varying vec3 vC, vCentre; varying float vR;
      uniform float uTime;
      void main(){
        vec4 c = modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);
        float r = length(instanceMatrix[0].xyz);
        vCentre = c.xyz; vR = r;
        vC = aTint.rgb*(0.94 + 0.06*sin(uTime*4.3 + aTint.w*61.0))*(1.0 - smoothstep(1500.0, 2300.0, distance(cameraPosition, c.xyz)));
        gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp float; precision highp sampler2D;
      uniform sampler2D tA, tN, tD, tE; uniform vec2 uRes; uniform vec3 uCamPos; uniform mat3 uCamRot; uniform vec4 uProj; uniform float uGain;
      varying vec3 vC, vCentre; varying float vR;
      layout(location=0) out vec4 oC;
      ${GLSL_COMMON}
      void main(){
        vec2 uv = gl_FragCoord.xy/uRes;
        float d = texture(tD, uv).r;
        if(d <= 0.0) discard;
        vec2 n = uv*2.0-1.0;
        vec3 rd = uCamRot*normalize(vec3((n.x+uProj.z)/uProj.x, (n.y+uProj.w)/uProj.y, -1.0));
        vec3 P = uCamPos + rd*d;
        vec3 Lv = vCentre - P;
        float dist = length(Lv);
        if(dist >= vR) discard;
        vec4 E = texture(tE, uv); float flag = floor(E.a+0.5);
        if(flag == 1.0 || flag == 6.0) discard;
        vec4 A = texture(tA, uv), Nm = texture(tN, uv);
        vec3 N = normalize(Nm.xyz), L = Lv/max(dist,1e-3);
        float q = dist/vR;
        float att = (1.0 - q*q); att = att*att/(1.0 + dist*dist*0.16);
        float rough = max(A.a, 0.16);
        vec3 col = brdf(N, -rd, L, A.rgb, rough, Nm.a);
        if(flag == 4.0) col += A.rgb*0.12*sat(dot(-N,L));
        // paper lanterns light the glossy ground with a soft wide pool
        col += A.rgb*0.05*sat(dot(N,L)*0.6+0.4);
        oC = vec4(col*vC*att*uGain, 0.0);
      }`,
    side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
}

// ----------------------------------------------------------------- glows
// Camera-facing halos for every flame, and the far city as points of light.
class Glows {
  constructor() { this.pos = []; this.col = []; this.size = []; }
  add(x, y, z, r, g, b, size, kind = 0) { this.pos.push(x, y, z); this.col.push(r, g, b, kind); this.size.push(size); }
  build() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(this.col), 4));
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(this.size), 1));
    g.instanceCount = this.size.length;
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { tD: { value: null }, uRes: { value: new THREE.Vector2() }, uGain: { value: 1 }, uBlur: { value: 0 }, uSpindle: { value: new THREE.Vector3() }, uPix: { value: 0.001 }, uFarFade: { value: 1 } },
      vertexShader: /* glsl */`
        attribute vec3 aPos; attribute vec4 aCol; attribute float aSize;
        uniform vec2 uRes; uniform float uGain, uBlur, uPix, uFarFade; uniform vec3 uSpindle;
        varying vec3 vC; varying vec2 vQ; varying float vDist, vCore, vLen, vSize;
        void main(){
          vec4 wp = modelMatrix*vec4(aPos, 1.0);
          vec4 mv = viewMatrix*wp;
          float dist = length(mv.xyz);
          float px = dist*uPix;                         // one output pixel at this distance
          float halo = aSize*(aCol.w > 0.5 ? 1.0 : 3.2);
          float r = max(halo, px*2.0);
          // energy is conserved when a flame shrinks below a pixel
          float k = min(1.0, (halo*halo)/(r*r));
          float haze = exp(-dist/52000.0);
          vC = aCol.rgb*uGain*haze*pow(k, 0.62)*(aCol.w > 0.5 ? uFarFade*smoothstep(260.0, 900.0, dist) : 1.0);
          vCore = aCol.w > 0.5 ? clamp(0.42*aSize/r, 0.04, 0.2) : clamp(aSize/r, 0.04, 0.5);
          vDist = dist; vSize = aSize;
          vQ = position.xy; vLen = 0.0;
          vec4 clip = projectionMatrix*mv;
          if(clip.w <= 0.0 || abs(clip.x) > clip.w*1.2 || abs(clip.y) > clip.w*1.25){ gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
          vec2 off = position.xy*r;
          mv.xy += off;
          gl_Position = projectionMatrix*mv;
          if(uBlur > 0.0){
            // streak along the direction of the turning record
            vec2 rel = wp.xz - uSpindle.xz;
            vec3 tang = vec3(rel.y, 0.0, -rel.x);
            float len = uBlur*length(rel);
            vec4 mvA = viewMatrix*vec4(wp.xyz + normalize(tang)*len*0.5, 1.0);
            vec4 mvB = viewMatrix*vec4(wp.xyz - normalize(tang)*len*0.5, 1.0);
            vec4 ca = projectionMatrix*mvA, cb = projectionMatrix*mvB;
            if(ca.w > 1.0 && cb.w > 1.0){
              vec2 sa = ca.xy/ca.w*uRes*0.5, sb = cb.xy/cb.w*uRes*0.5;
              vec2 dir = sa - sb; float L = length(dir);
              float wpx = max(r/px, 1.0);
              if(L > wpx*1.2){
                dir /= L; vec2 nrm = vec2(-dir.y, dir.x);
                vec2 s0 = (sa+sb)*0.5 + dir*position.x*(L*0.5+wpx) + nrm*position.y*wpx;
                gl_Position = vec4(s0/(uRes*0.5)*clip.w, clip.z, clip.w);
                vLen = L/(2.0*wpx);
                vC *= pow(clamp(wpx*2.0/L, 0.012, 1.0), 0.68)*1.4;
              }
            }
          }
        }`,
      fragmentShader: /* glsl */`
        precision highp float; precision highp sampler2D;
        uniform sampler2D tD; uniform vec2 uRes;
        varying vec3 vC; varying vec2 vQ; varying float vDist, vCore, vLen, vSize;
        layout(location=0) out vec4 oC;
        void main(){
          vec2 q = vQ;
          if(vLen > 0.0) q.x = max(0.0, abs(q.x)*(vLen+1.0) - vLen);
          float r2 = dot(q,q);
          if(r2 > 1.0) discard;
          float d = texture(tD, gl_FragCoord.xy/uRes).r;
          float soft = d <= 0.0 ? 1.0 : clamp((d - vDist + vSize*2.5)/(vSize*3.0 + vDist*0.0015), 0.0, 1.0);
          if(soft <= 0.0) discard;
          float core = exp(-r2/(vCore*vCore*1.4));
          float halo = (1.0-r2)*(1.0-r2)*0.10/(0.18 + r2*3.0);
          oC = vec4(vC*(core*1.1 + halo)*soft, 0.0);
        }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      transparent: true, depthTest: false, depthWrite: false,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    return mesh;
  }
}
