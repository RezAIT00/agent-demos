// ============================================================================
// The Passing: elliptical diamond (ray traced: refraction, dispersion, total
// internal reflection), boron cantilever, cartridge, headshell and tonearm.
// 1 unit = 1 um of the real parts.
// ============================================================================
const Stylus = (() => {
  // ------------------------------------------------------- the faceted stone
  function planes() {
    const list = [];
    const D = Math.PI / 180;
    const support = (n) => Math.hypot(K.ST_r * n.x, K.ST_R * n.y, K.ST_R * n.z);
    const dir = (el, az) => new THREE.Vector3(Math.cos(el * D) * Math.cos(az * D), Math.sin(el * D), Math.cos(el * D) * Math.sin(az * D));
    const tip = (el, az, grow = 0) => { const n = dir(el, az); list.push([n, support(n) + grow]); };
    const at = (el, az, p) => { const n = dir(el, az); list.push([n, n.dot(p)]); };
    tip(-90, 0);
    for (let k = 0; k < 8; k++) tip(-68, 22.5 + 45 * k);
    for (let k = 0; k < 12; k++) tip(-45, 30 * k);               // two of these are the contact faces
    for (let k = 0; k < 16; k++) tip(-27, 11.25 + 22.5 * k, 0.4);
    // square shank with chamfered corners, then the break facets
    for (let k = 0; k < 4; k++) at(0, 90 * k, dir(0, 90 * k).multiplyScalar(104));
    for (let k = 0; k < 4; k++) at(0, 45 + 90 * k, dir(0, 45 + 90 * k).multiplyScalar(124).setY(400));
    // growth facets up the shank: no two faces stay parallel, so it reads as cut
    // stone and not as a pane of glass
    for (let k = 0; k < 8; k++) at(k % 2 ? 4.2 : 2.4, 22.5 + 45 * k, dir(0, 22.5 + 45 * k).multiplyScalar(k % 2 ? 108 : 106).setY(k % 2 ? 300 : 430));
    for (let k = 0; k < 4; k++) at(k % 2 ? -3.5 : 5.5, 12 + 90 * k, dir(0, 12 + 90 * k).multiplyScalar(101).setY(k % 2 ? 330 : 520));
    // break facets above the working tip (never below it)
    for (let k = 0; k < 4; k++) list.push([dir(-14, 45 + 90 * k), 55]);
    for (let k = 0; k < 4; k++) list.push([dir(-18, 90 * k + 8), 40]);
    for (let k = 0; k < 4; k++) at(46, 45 + 90 * k, dir(0, 45 + 90 * k).multiplyScalar(80).setY(690));
    list.push([new THREE.Vector3(0.12, 1, 0).normalize(), 705]);
    return list;
  }

  function polyhedron(pl) {
    const pos = [], nor = [];
    const BIG = 3000;
    for (let i = 0; i < pl.length; i++) {
      const [n, d] = pl[i];
      const u = new THREE.Vector3(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
      const v = new THREE.Vector3().crossVectors(n, u);
      const c = n.clone().multiplyScalar(d);
      let poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.clone().addScaledVector(u, a * BIG).addScaledVector(v, b * BIG));
      for (let j = 0; j < pl.length && poly.length; j++) {
        if (i === j) continue;
        const [m, e] = pl[j];
        const out = [];
        for (let k = 0; k < poly.length; k++) {
          const p = poly[k], q = poly[(k + 1) % poly.length];
          const dp = m.dot(p) - e, dq = m.dot(q) - e;
          if (dp <= 0) out.push(p);
          if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) out.push(p.clone().lerp(q, dp / (dp - dq)));
        }
        poly = out;
      }
      for (let k = 1; k + 1 < poly.length; k++) {
        const tri = [poly[0], poly[k], poly[k + 1]];
        const w = new THREE.Vector3().subVectors(tri[1], tri[0]).cross(new THREE.Vector3().subVectors(tri[2], tri[0]));
        if (w.dot(n) < 0) tri.reverse();
        for (const p of tri) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.computeBoundingSphere();
    return g;
  }

  function diamondMaterial(pl, pipeline) {
    const N = pl.length;
    const uPl = pl.map(([n, d]) => new THREE.Vector4(n.x, n.y, n.z, d));
    const uniforms = {
      uPl: { value: uPl }, env: pipeline.u.env, envSky: pipeline.u.envSky, veil: pipeline.u.veil, lampPos: SHARED.uLamp, uOrigin: { value: new THREE.Vector3() },
      uScroll: { value: new THREE.Vector2() }, uTime: SHARED.uTime, uGlow: { value: 1 },
    };
    const vs = /* glsl */`
      varying vec3 vW, vN;
      void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*wp; }`;
    const fs = /* glsl */`
      uniform vec4 uPl[${N}]; uniform samplerCube env, envSky; uniform float veil; uniform vec3 lampPos, uOrigin; uniform vec2 uScroll; uniform float uTime, uGlow;
      varying vec3 vW, vN;
      ${GLSL_COMMON}
      ${GBUF_OUT}
      // what a ray leaving the stone sees: the room, the lamp, and the lantern city below
      vec3 world(vec3 o, vec3 d){
        vec3 W = o + uOrigin;
        vec3 L = normalize(lampPos - W);
        float ld = max(dot(d, L), 0.0);
        vec3 sun = vec3(1.0,0.66,0.34)*(pow(ld, 900.0)*26.0 + pow(ld, 60.0)*1.3);
        vec3 sky = mix(textureLod(env, d, 3.0).rgb*0.9, textureLod(envSky, d, 2.0).rgb*3.2, veil) + vec3(0.016,0.022,0.040)*sat(d.y+0.4);
        // broad softbox of the ceiling bounce gives the facets their tones
        sky += vec3(0.30,0.24,0.18)*smoothstep(0.55, 0.92, dot(d, normalize(vec3(-0.2,0.9,0.4))));
        sky += vec3(0.10,0.16,0.30)*smoothstep(0.7, 0.98, dot(d, normalize(vec3(0.7,0.45,-0.55))));
        if(d.y < -0.015){
          float t = (W.y + 2.0)/(-d.y);
          vec2 g = W.xz + d.xz*t + uScroll;
          float fall = exp(-t/2600.0);
          vec3 city = vec3(0.0);
          vec2 cell = floor(g/34.0);
          for(int i=-1;i<=0;i++) for(int j=-1;j<=0;j++){
            vec2 c = cell + vec2(i,j) + 0.5;
            vec3 h = hash32(c);
            vec2 q = g - (c + (h.xy-0.5)*0.8)*34.0;
            float r = 4.5 + t*0.018;
            city += mix(vec3(1.0,0.4,0.09), vec3(1.0,0.74,0.36), h.z)*exp(-dot(q,q)/(r*r))*step(0.42, h.x)*3.2*min(1.0, 40.0/(r*r)+0.25);
          }
          return mix(sky*0.25, vec3(0.035,0.016,0.006), 0.6) + city*fall + sun;
        }
        return sky + sun;
      }
      float fresnel(float ci, float n){      // n = index on the far side / this side
        float g2 = n*n - 1.0 + ci*ci; if(g2 < 0.0) return 1.0;
        float g = sqrt(g2), a = (g-ci)/(g+ci), b = (ci*(g+ci)-1.0)/(ci*(g-ci)+1.0);
        return 0.5*a*a*(1.0+b*b);
      }
      void main(){
        vec3 N = normalize(vN);
        vec3 P = vW - uOrigin;
        vec3 V = normalize(vW - cameraPosition);
        if(dot(N,V) > 0.0) N = -N;
        float F0 = fresnel(sat(-dot(V,N)), 2.42);
        vec3 col = world(P, reflect(V, N))*F0;
        float jit = hash12(gl_FragCoord.xy + uTime*131.0);
        for(int ch=0; ch<3; ch++){
          // dispersion of diamond, with a little spectral jitter per sample
          float ior = (ch==0 ? 2.408 : ch==1 ? 2.424 : 2.451) + (jit-0.5)*0.004;
          vec3 d = refract(V, N, 1.0/ior);
          vec3 o = P - N*0.02;
          float thr = 1.0 - F0, acc = 0.0;
          for(int b=0; b<6; b++){
            float tm = 1e9; vec3 ne = vec3(0,1,0);
            for(int i=0;i<${N};i++){
              float den = dot(uPl[i].xyz, d);
              if(den > 1e-4){ float t = (uPl[i].w - dot(uPl[i].xyz, o))/den; if(t < tm){ tm = t; ne = uPl[i].xyz; } }
            }
            o += d*max(tm, 0.0);
            float ci = sat(dot(d, ne));
            vec3 outd = refract(d, -ne, ior);
            if(dot(outd,outd) > 0.0){
              float co = sat(dot(outd, ne));
              float Fr = fresnel(co, ior);
              acc += thr*(1.0-Fr)*world(o, outd)[ch];
              thr *= Fr;
              if(thr < 0.03) break;
            }
            d = reflect(d, ne);
            o -= ne*0.02;
            if(b == 5) acc += thr*world(o, d)[ch]*0.5;
          }
          col[ch] += acc;
        }
        // a faint inner light: the stone gathers the lamp and the city
        float rim = pow(1.0 - sat(-dot(V,N)), 3.0);
        col += vec3(0.020,0.017,0.016)*uGlow + vec3(0.10,0.07,0.045)*rim*uGlow;
        // polishing marks on the faces
        float polish = vnoise3(P*vec3(0.9,0.06,0.9) + N*9.0);
        col *= 0.94 + 0.12*polish;
        writeG(vec3(0.0), 0.0, N, 0.0, col, 1.0, vW);
      }`;
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms });
  }

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bar = (gb, a, b, r0, r1, seg, mat) => {
    const d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
    const c = a.clone().add(b).multiplyScalar(0.5);
    gb.cyl(c.x, c.y, c.z, r0, r1, len, seg, mat, { q });
  };

  function build(stage) {
    const group = new THREE.Group();
    stage.fixed.add(group);
    stage.stylusGroup = group;

    // ---- diamond (centre of the tip's curvature at the group origin)
    const pl = planes();
    const stone = new THREE.Mesh(polyhedron(pl), diamondMaterial(pl, stage.p));
    const tipGroup = new THREE.Group();
    group.add(tipGroup);
    stage.add(stone, tipGroup);
    stage.diamond = stone;

    const parts = new GB();
    const statics = new GB();             // bolted to the plinth: never swings
    // adhesive collar where the shank passes through the cantilever
    parts.sphere(0, 520, 0, 118, { c: [0.085, 0.042, 0.012], r: 0.22, m: 0.15, t: 21 }, 32, 20, V(1.15, 0.55, 1.05));
    // ---- cantilever: a 0.3 mm boron rod at 20 degrees, 6 mm to the pivot
    const a20 = (20 * Math.PI) / 180;
    const p0 = V(-170, 560, 0), p1 = V(p0.x + 6200 * Math.cos(a20), p0.y + 6200 * Math.sin(a20), 0);
    const boron = { c: [0.20, 0.19, 0.185], r: 0.3, m: 0.92, t: 20 };
    bar(parts, p0, p1, 150, 150, 48, boron);
    const axis = p1.clone().sub(p0).normalize();
    bar(parts, p0.clone().addScaledVector(axis, -120), p0, 92, 150, 48, boron);       // tapered, laser-trimmed end
    bar(parts, p0.clone().addScaledVector(axis, -132), p0.clone().addScaledVector(axis, -120), 74, 92, 48, { c: [0.34, 0.33, 0.31], r: 0.38, m: 0.85, t: 20 });
    // damper and tension wire boss at the pivot end
    bar(parts, p1.clone().lerp(p0, 0.09), p1.clone().lerp(p0, 0.05), 330, 330, 40, { c: [0.012, 0.012, 0.013], r: 0.55, t: 21 });
    bar(parts, p1.clone().lerp(p0, 0.05), p1, 250, 250, 40, { c: [0.55, 0.42, 0.2], r: 0.25, m: 1, t: 20 });

    // ---- cartridge body (17 x 15 x 22 mm) and its nose
    const red = { c: [0.20, 0.012, 0.008], r: 0.16, m: 0.0, t: 21 };
    const chrome = { c: [0.72, 0.69, 0.64], r: 0.16, m: 1, t: 20 };
    const black = { c: [0.012, 0.011, 0.011], r: 0.3, t: 21 };
    const gold = { c: [0.80, 0.56, 0.22], r: 0.22, m: 1, t: 20 };
    parts.box(15400, 9800, 0, 20600, 13600, 16600, red, { bevel: 1300 });
    parts.box(4900, 5200, 0, 3000, 4800, 9000, black, { bevel: 600 });
    parts.box(7600, 3300, 0, 6400, 1900, 12600, black, { bevel: 500 });
    parts.box(5600, 10800, 0, 1400, 9200, 14600, chrome, { bevel: 500 });
    parts.box(14000, 16800, 0, 18400, 1100, 17200, chrome, { bevel: 300 });
    // body trim lines
    for (const z of [-8330, 8330]) {
      parts.box(15400, 5100, z, 17600, 260, 60, gold, { bevel: 20 });
      parts.box(15400, 14500, z, 17600, 260, 60, gold, { bevel: 20 });
      for (const [x, y] of [[7600, 12600], [23200, 12600]]) bar(parts, V(x, y, z - Math.sign(z) * 100), V(x, y, z + Math.sign(z) * 220), 620, 620, 28, chrome);
    }
    // four pins and their coloured leads up to the headshell
    const leads = [[0.45, 0.02, 0.02], [0.75, 0.73, 0.68], [0.04, 0.3, 0.08], [0.03, 0.09, 0.4]];
    leads.forEach((c, i) => {
      const z = -4800 + i * 3200;
      bar(parts, V(25600, 8800, z), V(28200, 8800, z), 520, 520, 24, gold);
      bar(parts, V(27600, 8800, z), V(28600, 8800, z), 760, 760, 24, { c, r: 0.35, t: 21 });
      parts.tube([V(28600, 8800, z), V(31800, 10800, z * 1.1), V(32500, 15500, z * 0.9), V(30800, 19200, z * 0.55), V(29000, 20000, z * 0.4)], 430, { c, r: 0.32, t: 21 }, 40, 10);
    });
    // ---- headshell with finger lift and screws
    const alu = { c: [0.60, 0.575, 0.54], r: 0.33, m: 1, t: 20 };
    parts.box(17000, 18900, 0, 31000, 2300, 18400, alu, { bevel: 700 });
    parts.box(25000, 20600, 0, 12000, 1800, 12000, alu, { bevel: 700 });
    for (const x of [8800, 21600]) for (const z of [-6100, 6100]) {
      bar(parts, V(x, 19800, z), V(x, 20900, z), 1250, 1150, 24, chrome);
      parts.box(x, 20960, z, 1500, 90, 330, black, { bevel: 20 });
    }
    parts.tube([V(5000, 19200, 8200), V(2500, 19500, 12500), V(1500, 21500, 16500), V(3000, 24000, 19000)], 850, alu, 28, 12);

    // ---- tonearm: collar, S-bent tube, gimbal, counterweight, rest
    const spindle = World.spindle;
    const pivot = V(209100, 25000, -95900);
    stage.armPivot = pivot;
    const back = V(pivot.x - 31000, 23500, pivot.z).sub(V(0, 0, 0));
    const dirArm = pivot.clone().sub(V(31000, 20500, 0)).setY(0).normalize();
    const side = V(-dirArm.z, 0, dirArm.x);
    bar(parts, V(31000, 20500, 0), V(31000, 20600, 0).addScaledVector(dirArm, 10000), 6300, 6300, 40, chrome);
    bar(parts, V(31000, 20500, 0).addScaledVector(dirArm, 9000), V(31000, 20800, 0).addScaledVector(dirArm, 14500), 7000, 6600, 40, black);
    const s0 = V(31000, 20800, 0).addScaledVector(dirArm, 14000);
    const len = pivot.clone().sub(s0).length();
    const curve = [];
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      const p = s0.clone().lerp(pivot, f);
      p.addScaledVector(side, -Math.sin(f * Math.PI * 2) * len * 0.045 * (1 - f * 0.3));
      p.y = U.lerp(s0.y, pivot.y, f) + Math.sin(f * Math.PI) * 1500;
      curve.push(p);
    }
    parts.tube(curve, 5000, chrome, 90, 28);
    // gimbal ring and bearing housing
    bar(parts, V(pivot.x, pivot.y - 9000, pivot.z), V(pivot.x, pivot.y + 9000, pivot.z), 13500, 13500, 48, black);
    bar(parts, V(pivot.x, pivot.y + 9000, pivot.z), V(pivot.x, pivot.y + 11000, pivot.z), 12500, 9000, 48, chrome);
    bar(parts, pivot.clone().addScaledVector(side, -16500), pivot.clone().addScaledVector(side, 16500), 3200, 3200, 24, chrome);
    bar(statics, V(pivot.x, -30000, pivot.z), V(pivot.x, pivot.y - 8000, pivot.z), 8500, 8500, 40, chrome);
    bar(statics, V(pivot.x, -31000, pivot.z), V(pivot.x, -19000, pivot.z), 27000, 25000, 64, black);
    bar(statics, V(pivot.x, -19500, pivot.z), V(pivot.x, -17000, pivot.z), 22000, 21000, 64, chrome);
    // stub and counterweight behind the pivot
    const rear = pivot.clone().addScaledVector(dirArm, 30000);
    bar(parts, pivot, pivot.clone().addScaledVector(dirArm, 62000), 3800, 3800, 28, chrome);
    bar(parts, rear.clone().addScaledVector(dirArm, -2000), rear.clone().addScaledVector(dirArm, 24000), 17000, 17000, 64, black);
    bar(parts, rear.clone().addScaledVector(dirArm, -2600), rear.clone().addScaledVector(dirArm, -2000), 15500, 15500, 64, chrome);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, c = rear.clone().addScaledVector(dirArm, 600).addScaledVector(side, Math.cos(a) * 16900);
      c.y += Math.sin(a) * 16900;
      bar(parts, c, c.clone().addScaledVector(dirArm, i % 5 === 0 ? 3600 : 2200), 220, 220, 6, chrome);
    }
    // cueing lever and arm rest
    bar(statics, V(pivot.x - 30000, -30000, pivot.z + 22000), V(pivot.x - 30000, 6000, pivot.z + 22000), 2600, 2600, 20, chrome);
    bar(statics, V(pivot.x - 30000, 6000, pivot.z + 22000), V(pivot.x - 42000, 9000, pivot.z + 30000), 2000, 2000, 16, black);
    const rest = V(190000, -30000, -27000);
    bar(statics, rest, V(rest.x, 13000, rest.z), 3400, 3400, 20, chrome);
    statics.box(rest.x, 14500, rest.z, 12000, 4200, 7000, black, { bevel: 1200 });
    void back; void spindle;

    const mat = objectMaterial({ surf: METAL_SURF, detailScale: 0.0032 });
    const mesh = new THREE.Mesh(parts.build(), mat);
    stage.add(mesh, group, { cast: true });
    stage.add(new THREE.Mesh(statics.build(), mat), stage.fixed, { cast: true });
    group.matrixAutoUpdate = false;
    const swing = new THREE.Matrix4(), back0 = new THREE.Matrix4();

    // fine-grained detail close to the diamond needs its own scale
    const near = new GB();
    for (let i = 0; i < 26; i++) {
      const f = 0.07 + (i / 26) * 0.5;
      const c = p0.clone().lerp(p1, f);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), p1.clone().sub(p0).normalize());
      near.cyl(c.x, c.y, c.z, 151.5, 151.5, 7 + (i % 4) * 3, 48, { c: [0.14, 0.13, 0.13], r: 0.42, m: 0.9, t: 20 }, { q, open: true });
    }
    stage.add(new THREE.Mesh(near.build(), objectMaterial({ surf: METAL_SURF, detailScale: 0.06 })), group);

    // ---- maker's name on both flanks of the cartridge
    const [cv, g] = Art.canvas(1024, 256);
    g.fillStyle = '#6a0d08'; g.fillRect(0, 0, 1024, 256);
    g.fillStyle = '#f0cf8c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 108px Georgia, serif'; g.fillText('AURELIA  44', 512, 104);
    g.font = '400 40px "Segoe UI", Arial, sans-serif'; g.fillText('MOVING MAGNET  •  ELLIPTICAL  •  0.3 × 0.7 mil', 512, 200);
    g.strokeStyle = '#f0cf8c'; g.lineWidth = 4; g.beginPath(); g.moveTo(90, 162); g.lineTo(934, 162); g.stroke();
    const logo = texturedMaterial(Art.texture(cv), { rough: 0.18 });
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(14400, 3600), logo);
      m.position.set(15400, 9500, s * 8340);
      if (s < 0) m.rotation.y = Math.PI;
      stage.add(m, group);
    }

    stage.parts.push({
      update(t, cam, info) {
        // the arm follows the spiral about its pivot; the tip adds the lateral
        // and vertical motion it reads from the walls
        const n = World.needleAtG(info.g);
        const base = n.radius - World.r0;
        const yaw = Math.atan2(-pivot.z, -pivot.x) - Math.atan2(base - pivot.z, -pivot.x);
        group.matrix.makeTranslation(pivot.x, 0, pivot.z).multiply(swing.makeRotationY(yaw)).multiply(back0.makeTranslation(-pivot.x, 0, -pivot.z));
        group.matrixWorldNeedsUpdate = true;
        tipGroup.position.set(0, n.y, n.u);
        const m = stone.material.uniforms;
        m.uOrigin.value.set(0, n.y, n.u).applyMatrix4(group.matrix).add(stage.root.position);
        m.uScroll.value.set((info.theta * World.r0) % 34000, 0);
      },
    });
  }

  MODULES.push({ name: 'polishing the diamond', build });
  return { planes, polyhedron };
})();
