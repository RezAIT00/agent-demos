// ============================================================================
// The room: an old turntable on a sideboard under one warm lamp, on a rainy
// night. Authored in millimetres around the spindle (x right, z toward the
// viewer), then scaled 1000x into citizen metres.
// ============================================================================
const Room = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const YAW = -43.4 * (Math.PI / 180);

  const SURF = /* glsl */`
    if(type == 22.0){            // oiled walnut
      vec3 Q = vObj;
      float warp = vnoise3(Q*vec3(0.006,0.03,0.03))*26.0 + vnoise3(Q*vec3(0.02,0.09,0.09))*5.0;
      float ring = fract((Q.z*0.9 + Q.y*1.3 + warp)*0.085);
      float g = smoothstep(0.0,0.35,ring)*smoothstep(1.0,0.55,ring);
      float pore = vnoise3(Q*vec3(0.12,1.9,1.9));
      float k = sat(1.0 - fp*0.25);
      alb *= mix(1.0, 0.55 + 0.75*g, 0.85);
      alb *= 1.0 - 0.35*smoothstep(0.62,0.85,pore)*sat(1.0-fp*1.2);
      rough = clamp(rough + (g-0.5)*0.12 + (pore-0.5)*0.18*k + 0.1*smoothstep(0.55,0.8,vnoise3(Q*0.012)), 0.1, 0.9);
    } else if(type == 23.0){     // wallpaper: a quiet repeating sprig
      vec2 q = vObj.xy/92.0;
      q.x += 0.5*mod(floor(q.y), 2.0);
      vec2 f = fract(q) - 0.5;
      float leaf = 0.0;
      for(int i=0;i<5;i++){ float a = -1.57 + float(i-2)*0.62; vec2 d = vec2(cos(a),sin(a)); vec2 p = f - vec2(0.0,0.12) - d*0.17;
        leaf = max(leaf, smoothstep(0.012, 0.0, length(vec2(dot(p,d)*0.55, dot(p,vec2(-d.y,d.x))*1.6)) - 0.055)); }
      leaf = max(leaf, smoothstep(0.012,0.0,abs(f.x))*step(-0.1,-f.y+0.3)*step(0.0,f.y-0.1));
      alb = mix(alb, alb*2.1 + vec3(0.012,0.010,0.002), leaf*0.8);
      alb *= 0.9 + 0.2*vnoise(vObj.xy*0.35) + 0.12*vnoise(vObj.xy*0.006);
      rough = mix(0.82, 0.45, leaf);
    } else if(type == 24.0){     // glazed stoneware with speckle
      float s = vnoise3(vObj*0.8);
      alb *= 0.85 + 0.35*vnoise3(vObj*0.06);
      alb = mix(alb, vec3(0.03,0.018,0.01), smoothstep(0.79,0.88,s)*sat(1.0-fp*0.8));
      rough = 0.07 + 0.08*vnoise3(vObj*0.03);
      N = normalize(N + (vec3(vnoise3(vObj*0.07), vnoise3(vObj*0.07+7.0), vnoise3(vObj*0.07+13.0))-0.5)*0.06);
    } else if(type == 25.0){     // book cloth / rug weave
      float w = sin(vObj.x*3.2)*sin(vObj.z*3.2 + vObj.y*3.2);
      alb *= 0.85 + 0.15*w*sat(1.0-fp*0.9) + 0.3*vnoise3(vObj*0.05);
      rough = 0.9;
    }`;

  const GLASS_FS = /* glsl */`
    uniform samplerCube env; uniform float uRain; uniform vec2 uSize;
    varying vec3 vW, vN; varying vec2 vUv;
    ${GLSL_COMMON}
    ${GBUF_OUT}
    // the wet night beyond: rooftops, a few windows, street lamps out of focus
    vec3 outside(vec2 p, float blur){
      vec3 c = mix(vec3(0.010,0.018,0.036), vec3(0.030,0.055,0.095), smoothstep(0.15, 1.0, p.y));
      c += vec3(0.035,0.040,0.058)*fbm(p*vec2(2.6,3.4)+3.0)*smoothstep(0.45,0.8,p.y);
      float roof = 0.34 + 0.09*step(0.5, hash11(floor(p.x*9.0))) + 0.07*hash11(floor(p.x*9.0)+9.0) + 0.05*hash11(floor(p.x*23.0));
      c = mix(c, vec3(0.004,0.006,0.011), smoothstep(0.012+blur*0.02, -0.012-blur*0.02, p.y - roof));
      vec2 g = p*vec2(26.0,30.0); vec2 id = floor(g); vec2 f = fract(g)-0.5;
      if(p.y < roof - 0.03 && hash12(id) > 0.91) c += vec3(0.24,0.14,0.05)*smoothstep(0.24+blur*0.6, 0.06, length(f*vec2(1.15,0.9)))*(0.5+hash12(id+3.0));
      for(int i=0;i<16;i++){
        vec3 h = hash32(vec2(float(i), 4.7));
        vec2 q = p - vec2(h.x, 0.06 + h.y*0.34);
        q.x *= 0.92;
        float r = 0.012 + 0.032*h.z*h.z;
        float d = length(q);
        vec3 col = h.z > 0.72 ? vec3(0.35,0.6,0.9) : h.x > 0.5 ? vec3(1.0,0.55,0.18) : vec3(1.0,0.78,0.45);
        c += col*smoothstep(r*1.12, r*0.82, d)*(0.10 + 0.22*h.y)*(0.8+0.4*smoothstep(r*0.5, r, d));
      }
      return c;
    }
    void main(){
      vec2 uv = vUv;
      vec2 mm = uv*uSize;
      // standing droplets
      vec2 off = vec2(0.0); float drop = 0.0, spec = 0.0;
      for(int L=0; L<3; L++){
        float s = L==0 ? 17.0 : L==1 ? 8.5 : 4.2;
        vec2 g = mm/s; vec2 id = floor(g);
        vec3 h = hash32(id + float(L)*31.0);
        vec2 f = fract(g) - 0.5 - (h.xy-0.5)*0.55;
        float r = (0.08 + 0.22*h.z*h.z) * step(0.55, h.x);
        f.y *= 0.86;
        float d = length(f);
        if(d < r){
          vec2 n = f/max(r,1e-3);
          off = -n*(0.05 + 0.02*float(L));
          drop = smoothstep(r, r*0.75, d);
          spec += smoothstep(0.35, 0.0, length(n - vec2(-0.45,0.45)))*0.7 + smoothstep(0.3,0.0,length(n-vec2(0.2,-0.6)))*0.35;
        }
      }
      // rivulets that gather and slide
      float trail = 0.0;
      for(int L=0; L<2; L++){
        float w = L==0 ? 34.0 : 21.0;
        float col = floor(mm.x/w + float(L)*0.37);
        float h = hash11(col*7.31 + float(L)*3.0);
        float x = (col + 0.5 - float(L)*0.37 + (hash11(col+2.0)-0.5)*0.5)*w + sin(mm.y*0.045 + col)*2.4 + sin(mm.y*0.13+col*3.0)*0.9;
        float period = 900.0 + 700.0*h;
        float speed = 45.0 + 170.0*hash11(col*3.1+1.0);
        float head = uSize.y - mod(uRain*speed + h*period, period);
        float dy = mm.y - head, dx = mm.x - x;
        float bead = length(vec2(dx, dy*0.72));
        if(bead < 3.6 && hash11(col+5.0) > 0.35){ vec2 n = vec2(dx,dy*0.72)/3.6; off = -n*0.09; drop = 1.0; spec += smoothstep(0.4,0.0,length(n-vec2(-0.4,0.4))); }
        float t = smoothstep(1.7, 0.6, abs(dx)) * step(0.0, dy) * exp(-dy/170.0) * step(0.35, hash11(col+5.0));
        if(t > trail){ trail = t; off += vec2(dx*0.012, 0.0)*t; }
      }
      float fog = 1.0 - max(drop, trail);
      vec2 p = uv + off;
      vec3 c = outside(p, 0.5*fog);
      c = mix(c, c*0.8 + vec3(0.012,0.017,0.026)*(0.8+0.4*vnoise(mm*0.03)), fog*0.55);
      c = mix(c, outside(p, 0.0)*1.5, drop);
      c += vec3(0.5,0.55,0.62)*spec*0.16 + vec3(0.9,0.55,0.25)*spec*0.05;
      vec3 N = normalize(vN);
      vec3 V = normalize(cameraPosition - vW);
      float F = 0.04 + 0.96*pow(1.0-sat(dot(N,V)), 5.0);
      c += textureLod(env, reflect(-V,N), 1.0).rgb*F;
      writeG(vec3(0.0), 1.0, N, 0.0, c, 6.0, vW);
    }`;

  const GLASS_VS = /* glsl */`
    varying vec3 vW, vN; varying vec2 vUv;
    void main(){ vUv = uv; vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*wp; }`;

  function curtain(gb, x0, x1, yTop, yBot, z, mat, phase) {
    const NX = 60, NY = 40;
    const pts = [];
    for (let j = 0; j <= NY; j++) {
      const v = j / NY, y = U.lerp(yTop, yBot, v);
      const waist = 1 - 0.34 * Math.exp(-((v - 0.62) ** 2) / 0.012);
      for (let i = 0; i <= NX; i++) {
        const u = i / NX;
        const x = x0 + (x1 - x0) * (0.5 + (u - 0.5) * waist);
        const fold = Math.sin(u * 34 + phase + Math.sin(v * 3 + u * 5) * 0.7) * (13 + 9 * v) + Math.sin(u * 91 + v * 7) * 2.5;
        pts.push(V(x, y, z + fold));
      }
    }
    const P = (i, j) => pts[j * (NX + 1) + i];
    const g = new THREE.BufferGeometry();
    const pos = [], idx = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) pos.push(P(i, j).x, P(i, j).y, P(i, j).z);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    gb.add(g, new THREE.Matrix4(), mat);
  }

  function build(stage) {
    const room = new THREE.Group();
    room.position.copy(World.spindle);
    room.rotation.y = YAW;
    room.scale.setScalar(1000);
    stage.fixed.add(room);
    const mat = objectMaterial({ flag: FLAG.ROOM, surf: SURF, side: THREE.DoubleSide });
    const emit = (gb, cast) => stage.add(new THREE.Mesh(gb.build(), mat), room, { cast });

    const walnut = { c: [0.12, 0.050, 0.022], r: 0.3, t: 22 };
    const walnutDark = { c: [0.065, 0.028, 0.013], r: 0.36, t: 22 };
    const chrome = { c: [0.74, 0.71, 0.66], r: 0.13, m: 1 };
    const alu = { c: [0.55, 0.53, 0.50], r: 0.3, m: 1 };
    const black = { c: [0.012, 0.011, 0.012], r: 0.35 };
    const brass = { c: [0.72, 0.52, 0.22], r: 0.24, m: 1 };

    // ---- turntable
    const tt = new GB();
    tt.cyl(0, -3.45, 0, 148.5, 148.5, 3.0, 160, { c: [0.016, 0.015, 0.015], r: 0.95, t: 12 });
    tt.lathe(0, 0, 0, [[20, -27], [149.4, -27], [151.2, -24], [151.2, -7.5], [149.8, -5.2], [20, -5.2]], 180, alu);
    tt.cyl(0, 3, 0, 3.55, 3.55, 14, 32, chrome);
    tt.sphere(0, 10, 0, 3.55, chrome, 32, 16);
    tt.box(30, -62, -10, 460, 68, 372, walnut, { bevel: 7 });
    tt.box(30, -97, -10, 430, 5, 345, black, { bevel: 2 });
    for (const [x, z] of [[-170, -165], [230, -165], [-170, 145], [230, 145]]) {
      tt.cyl(x, -104, z, 19, 16, 12, 32, chrome);
      tt.cyl(x, -108.5, z, 15, 15, 3, 24, black);
    }
    // speed selector, pitch roller, pilot light
    tt.cyl(-157, -23, 140, 17, 16, 11, 48, chrome);
    tt.box(-157, -16.5, 133, 2.5, 2, 14, black, { bevel: 0.5 });
    tt.cyl(-157, -27.6, 140, 22, 22, 1.4, 48, black);
    tt.cyl(-112, -25, 152, 6, 5.5, 7, 32, brass);
    tt.cyl(-188, -26.5, 112, 3.4, 3.4, 4, 24, { c: [1.0, 0.42, 0.1], r: 0.2, e: 5 });
    tt.box(210, -27.4, 140, 44, 1.2, 16, brass, { bevel: 0.4 });
    emit(tt, true);

    // strobe dots ride on the platter rim, so they turn with the record
    const dots = new GB();
    for (const [y, n] of [[-12, 216], [-17.5, 180], [-22, 216]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.sin(a), 0, Math.cos(a)));
        dots.cyl(Math.sin(a) * 151.3, y, Math.cos(a) * 151.3, 1.05, 1.05, 0.6, 8, { c: [0.9, 0.87, 0.8], r: 0.2, m: 1 }, { q });
      }
    }
    const dotMesh = new THREE.Mesh(dots.build(), mat);
    const dotWrap = new THREE.Group();
    dotWrap.position.copy(World.spindle);
    dotWrap.scale.setScalar(1000);
    stage.record.add(dotWrap);
    stage.add(dotMesh, dotWrap);

    // ---- sideboard
    const sb = new GB();
    sb.box(-150, -125, -75, 1480, 30, 470, walnut, { bevel: 6 });
    sb.box(-150, -320, -90, 1420, 360, 420, walnutDark, { bevel: 8 });
    for (let i = 0; i < 4; i++) {
      const x = -150 - 525 + i * 350;
      sb.box(x, -318, 122, 330, 318, 8, walnut, { bevel: 3 });
      sb.cyl(x + (i % 2 ? -135 : 135), -300, 132, 8, 8, 14, 20, brass, { q: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2) });
    }
    for (const [x, z] of [[-820, 90], [520, 90], [-820, -260], [520, -260]]) sb.cyl(x, -655, z, 17, 28, 310, 20, walnutDark);
    emit(sb, true);

    // ---- the lamp: stoneware base, brass neck, linen drum shade
    const L = { x: -700, z: 106 };
    const lamp = new GB();
    lamp.lathe(L.x, -110, L.z, [[0, 0], [62, 0], [66, 8], [84, 34], [96, 74], [90, 116], [64, 148], [34, 164], [22, 182], [24, 190], [0, 190]], 64, { c: [0.035, 0.12, 0.11], r: 0.1, t: 24 });
    lamp.cyl(L.x, 112, L.z, 7, 7, 66, 20, brass);
    lamp.cyl(L.x, 142, L.z, 15, 12, 24, 24, brass);
    lamp.sphere(L.x, 190, L.z, 30, { c: [1.0, 0.72, 0.42], r: 0.4, e: 26 }, 24, 18);
    lamp.cyl(L.x, 165, L.z, 14, 14, 20, 20, { c: [0.5, 0.48, 0.45], r: 0.3, m: 1 });
    lamp.cyl(L.x, 306, L.z, 4, 4, 30, 12, brass);
    lamp.sphere(L.x, 326, L.z, 9, brass, 16, 12);
    emit(lamp, false);
    const shade = new GB();
    const bands = 18, yb = 112, yt = 304;
    for (let i = 0; i < bands; i++) {
      const f0 = i / bands, f1 = (i + 1) / bands;
      const r = (f) => U.lerp(158, 122, f);
      const g = new THREE.CylinderGeometry(r(f1), r(f0), (yt - yb) / bands, 96, 1, true);
      shade.add(g, new THREE.Matrix4().makeTranslation(L.x, yb + ((f0 + f1) / 2) * (yt - yb), L.z), { c: [1.0, 0.62, 0.30], r: 0.9, e: 1.7, t: 16, id: (f0 + f1) / 2 });
    }
    for (const [y, r] of [[yb, 158], [yt, 122]]) {
      const g = new THREE.TorusGeometry(r, 3.2, 10, 96);
      const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(L.x, y, L.z);
      shade.add(g, m, { c: [0.30, 0.17, 0.08], r: 0.7, e: 0.25 });
    }
    emit(shade, false);

    // ---- walls, floor, ceiling
    const wallpaper = { c: [0.030, 0.070, 0.072], r: 0.8, t: 23 };
    const walls = new GB();
    const quad = (a, b, c, d, m) => walls.quad(V(...a), V(...b), V(...c), V(...d), m);
    quad([-2100, -810, -430], [1900, -810, -430], [1900, 1900, -430], [-2100, 1900, -430], wallpaper);
    quad([-2100, -810, 2600], [-2100, -810, -430], [-2100, 1900, -430], [-2100, 1900, 2600], wallpaper);
    quad([1900, -810, -430], [1900, -810, 2600], [1900, 1900, 2600], [1900, 1900, -430], { c: [0.055, 0.045, 0.038], r: 0.85, t: 23 });
    quad([-2100, -810, 2600], [1900, -810, 2600], [1900, -810, -430], [-2100, -810, -430], { c: [0.075, 0.036, 0.018], r: 0.4, t: 22 });
    quad([-2100, 1900, -430], [1900, 1900, -430], [1900, 1900, 2600], [-2100, 1900, 2600], { c: [0.20, 0.17, 0.14], r: 0.9 });
    quad([1900, -810, 2600], [-2100, -810, 2600], [-2100, 1900, 2600], [1900, 1900, 2600], { c: [0.05, 0.035, 0.028], r: 0.9, t: 23 });
    walls.box(-100, -760, -420, 4000, 100, 18, walnutDark, { bevel: 3 });
    walls.box(-200, -806, 520, 1700, 6, 1100, { c: [0.14, 0.030, 0.022], r: 0.95, t: 25 }, { bevel: 2 });
    walls.box(-200, -802, 520, 1520, 3, 920, { c: [0.045, 0.045, 0.075], r: 0.95, t: 25 }, { bevel: 1 });
    // a small framed print
    walls.box(-560, 520, -418, 300, 380, 14, walnutDark, { bevel: 4 });
    walls.box(-560, 520, -409, 252, 332, 3, { c: [0.32, 0.27, 0.19], r: 0.8, t: 25 }, { bevel: 1 });
    for (let i = 0; i < 7; i++) walls.box(-560, 400 + i * 30 + (i > 3 ? 40 : 0), -406, 190 - i * 18, i > 3 ? 8 : 16, 2, { c: [0.03 + i * 0.012, 0.05, 0.07], r: 0.7 }, { bevel: 0.5 });
    walls.cyl(-520, 590, -405, 34, 34, 2, 40, { c: [0.6, 0.26, 0.08], r: 0.7 }, { q: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2) });
    emit(walls, false);

    // ---- window, sill, curtains
    const wx = 480, wy = 340, ww = 560, wh = 660;
    const glassMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: GLASS_VS, fragmentShader: GLASS_FS,
      uniforms: { env: stage.p.u.env, uRain: { value: 0 }, uSize: { value: new THREE.Vector2(ww, wh) } },
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), glassMat);
    glass.position.set(wx, wy, -424);
    stage.add(glass, room);
    const frame = new GB();
    const paint = { c: [0.28, 0.25, 0.20], r: 0.35 };
    for (const sx of [-1, 1]) frame.box(wx + sx * (ww / 2 + 17), wy, -414, 34, wh + 68, 22, paint, { bevel: 5 });
    for (const sy of [-1, 1]) frame.box(wx, wy + sy * (wh / 2 + 17), -414, ww, 34, 22, paint, { bevel: 5 });
    frame.box(wx, wy, -418, 20, wh, 12, paint, { bevel: 3 });
    frame.box(wx, wy + 60, -418, ww, 20, 12, paint, { bevel: 3 });
    frame.box(wx, wy - wh / 2 - 42, -392, ww + 130, 22, 70, paint, { bevel: 6 });
    frame.box(wx, wy + wh / 2 + 78, -386, ww + 340, 12, 12, brass, { bevel: 4 });
    emit(frame, true);
    const cur = new GB();
    const velvet = { c: [0.16, 0.040, 0.028], r: 0.85, t: 25 };
    curtain(cur, wx - ww / 2 - 150, wx - ww / 2 + 40, wy + wh / 2 + 80, -520, -382, velvet, 0.4);
    curtain(cur, wx + ww / 2 - 40, wx + ww / 2 + 180, wy + wh / 2 + 80, -520, -382, velvet, 2.1);
    emit(cur, true);

    // ---- the sleeve, leaning against the wall
    const sleeveTex = Art.sleeve();
    const sleeve = new THREE.Group();
    sleeve.position.set(-255, -110, -362);
    sleeve.rotation.set(-0.16, 0.07, 0);
    room.add(sleeve);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(314, 314), texturedMaterial(sleeveTex, { rough: 0.3, flag: FLAG.ROOM }));
    face.position.set(0, 157, 3.1);
    stage.add(face, sleeve);
    const card = new GB();
    card.box(0, 157, 0, 316, 316, 5.6, { c: [0.045, 0.038, 0.03], r: 0.6 }, { bevel: 1 });
    stage.add(new THREE.Mesh(card.build(), mat), sleeve, { cast: true });

    // ---- tea
    const cup = new GB();
    const glaze = { c: [0.55, 0.49, 0.38], r: 0.08, t: 24 };
    const blue = { c: [0.03, 0.075, 0.19], r: 0.07, t: 24 };
    const C = { x: 335, z: 135 };
    cup.lathe(C.x, -110, C.z, [[0, 3], [34, 3], [36, 0], [44, 0], [70, 9], [78, 14], [75, 15.5], [68, 12], [45, 6], [0, 6]], 72, glaze);
    cup.lathe(C.x, -104, C.z, [[0, 2], [26, 2], [28, 0], [32, 0], [40, 12], [44, 36], [46, 66]], 72, blue);
    cup.lathe(C.x, -104, C.z, [[46, 66], [44.6, 68], [42.8, 66], [41, 40], [36, 14], [26, 7], [0, 7]], 72, glaze);
    cup.cyl(C.x, -48, C.z, 42.2, 42.2, 0.8, 72, { c: [0.060, 0.017, 0.003], r: 0.015 });
    const handle = new THREE.TorusGeometry(19, 5.2, 14, 40, Math.PI * 1.25);
    cup.add(handle, new THREE.Matrix4().makeRotationZ(-Math.PI * 0.62).setPosition(C.x + 47, -68, C.z), blue);
    // spoon on the saucer
    cup.tube([V(C.x - 66, -95, C.z + 18), V(C.x - 40, -97, C.z + 52), V(C.x - 4, -96, C.z + 66), V(C.x + 24, -95.5, C.z + 68)], 2.6, brass, 30, 8);
    cup.sphere(C.x + 33, -95.5, C.z + 68, 9, brass, 16, 10, V(1.25, 0.28, 0.9));
    emit(cup, true);
    stage.teaPos = V(C.x, -46, C.z);

    // ---- books, reading glasses, a plant
    const deco = new GB();
    const book = (x, y, z, w, h, d, c, yaw) => {
      const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw);
      deco.box(x, y, z, w, h, d, { c, r: 0.7, t: 25 }, { bevel: 2, q });
      deco.box(x + 3, y, z + 3, w - 4, h - 7, d - 2, { c: [0.55, 0.47, 0.32], r: 0.9 }, { bevel: 0.5, q });
      deco.box(x, y, z + d / 2 + 1.2, w * 0.55, h * 0.25, 1, brass, { bevel: 0.2, q });
    };
    book(-478, -91, -170, 230, 36, 165, [0.045, 0.09, 0.075], 0.16);
    book(-470, -60, -172, 205, 26, 150, [0.19, 0.05, 0.03], -0.07);
    book(-480, -36, -168, 182, 22, 135, [0.05, 0.06, 0.13], 0.11);
    for (const s of [-1, 1]) {
      const t = new THREE.TorusGeometry(24, 1.9, 8, 36);
      deco.add(t, new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.12).setPosition(-468 + s * 29, -20, -150), brass);
      deco.tube([V(-468 + s * 52, -20, -150), V(-468 + s * 60, -22, -200), V(-468 + s * 54, -22, -240)], 1.5, brass, 20, 6);
    }
    // plant
    const P = { x: 500, z: -250 };
    deco.lathe(P.x, -110, P.z, [[0, 0], [42, 0], [58, 82], [62, 84], [62, 96], [54, 96], [50, 90], [0, 88]], 40, { c: [0.28, 0.10, 0.045], r: 0.75, t: 24 });
    const rnd = U.rng(8);
    for (let i = 0; i < 90; i++) {
      const a = rnd() * 6.283, h = rnd(), rr = 20 + 85 * rnd() * (1 - h * 0.4);
      const tip = V(P.x + Math.cos(a) * rr, -25 + h * 170 + 30 * rnd(), P.z + Math.sin(a) * rr * 0.7);
      if (i % 3 === 0) deco.tube([V(P.x, -22, P.z), V((P.x + tip.x) / 2, tip.y * 0.8 + 8, (P.z + tip.z) / 2), tip], 1.4, { c: [0.04, 0.07, 0.02], r: 0.8 }, 12, 5);
      const g = new THREE.SphereGeometry(1, 10, 6);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 1.2 - 0.6, a, rnd() * 1.2 - 0.6));
      deco.add(g, new THREE.Matrix4().compose(tip, q, V(26 + 12 * rnd(), 2.2, 13 + 6 * rnd())), { c: [0.028 + 0.02 * rnd(), 0.085 + 0.05 * rnd(), 0.022], r: 0.38 });
      g.dispose();
    }
    emit(deco, true);

    stage.room = room;
    stage.glass = glassMat;
    stage.parts.push({
      update(t, cam, info) {
        // rain falls in real time, so it hangs frozen while the city is in slow motion
        glassMat.uniforms.uRain.value = info.rainT;
      },
    });
  }

  MODULES.push({ name: 'lighting the room', build });
  return { YAW };
})();
