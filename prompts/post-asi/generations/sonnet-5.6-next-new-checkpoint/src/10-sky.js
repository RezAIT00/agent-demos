// ───────────────────────── sky, orbital ring, moon ─────────────────────────
const EXPOSURE = 0.84;
// display colour (sRGB hex) -> linear HDR input that the tone mapper turns back into it
function acesJS(c) {
  const m = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
  let v = c.map((x) => (x * EXPOSURE) / 0.6);
  v = m([0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777], v);
  v = v.map((x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081));
  v = m([1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602], v);
  return v.map((x) => sat(x));
}
function invTone(hex) {
  const t = new THREE.Color(hex);
  const target = [t.r, t.g, t.b];
  let x = target.slice();
  for (let i = 0; i < 80; i++) {
    const y = acesJS(x);
    x = x.map((v, k) => clamp(v + (target[k] - y[k]) * 0.55, 0.0005, 6));
  }
  const m = Math.max(x[0], x[1], x[2]);
  const k = m > 1.2 ? 1.2 / m : 1;
  return new THREE.Color(x[0] * k, x[1] * k, x[2] * k);
}

let SKYMESH = null, SKYOBJ = null;
function buildSky() {
  const C = (h) => ({ value: invTone(h) });
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: {
      phase: U.phase, horizon: { value: -(CAMCFG.el - 3.4) * DEG },
      cGold: C('#f2bd6c'), cPeach: C('#ee9a7c'), cRose: C('#c585b4'), cLight: C('#6f95dc'), cBlue: C('#3568c4'), cDeep: C('#173a92'),
      sHaze: C('#d89c98'), sMid: C('#7f78b8'), sLow: C('#33509c'), kLit: C('#e2bfca'), kShade: C('#7d68a4'), cSun: C('#f6d080'),
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform float phase, horizon; uniform vec3 cGold,cPeach,cRose,cLight,cBlue,cDeep,sHaze,sMid,sLow,kLit,kShade,cSun; varying vec3 vW;
      float h(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+17.3; a*=0.5;} return s; }
      float wl(vec2 p){ vec2 i=floor(p), f=fract(p); float m=2.0;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)), q=i+g;
          vec2 r=g+vec2(h(q), h(q+vec2(37.2,11.7)))-f; m=min(m,dot(r,r)); }
        return sqrt(m); }
      float puff(vec2 p){ return fbm(p*0.9) + 0.30*(1.0-wl(p*2.3)) + 0.16*(1.0-wl(p*5.4+3.1)) + 0.07*(1.0-wl(p*11.0)) - 0.24; }
      void main(){
        vec3 d = normalize(vW - cameraPosition);
        float el = asin(clamp(d.y,-1.0,1.0)) - horizon;
        float az = atan(d.x, -d.z);
        float ph = phase*6.28318;
        vec3 c;
        vec2 sunH = normalize(vec2(-0.78, 0.2));
        float sunAmt = pow(max(dot(normalize(d.xz), normalize(vec2(-0.86,-0.5))),0.0), 5.0);
        if (el >= 0.0) {
          c = mix(cGold, cPeach, smoothstep(0.0, 0.03, el));
          c = mix(c, cRose, smoothstep(0.022, 0.058, el));
          c = mix(c, cLight, smoothstep(0.046, 0.092, el));
          c = mix(c, cBlue, smoothstep(0.08, 0.135, el));
          c = mix(c, cDeep, smoothstep(0.12, 0.215, el));
          float w = fbm(vec2(az*3.2 + 0.05*sin(ph), el*46.0 + az*2.0));
          float w2 = fbm(vec2(az*7.0 - 0.04*cos(ph), el*90.0));
          float wisps = smoothstep(0.5, 0.8, w*0.7 + w2*0.42) * smoothstep(0.0,0.02,el) * (1.0 - smoothstep(0.075,0.16,el));
          c = mix(c, mix(cGold, cPeach, 0.35)*1.12, wisps*0.7);
        } else {
          float e = -el;
          float dist = 1.0/max(tan(e), 0.03);
          vec2 base2 = normalize(d.xz)*dist;
          vec2 toSun = normalize(vec2(-0.78, 0.50));
          vec3 base = mix(sHaze, sMid, smoothstep(0.012, 0.12, e));
          base = mix(base, sLow, smoothstep(0.11, 0.38, e));
          c = base;
          float fade = smoothstep(0.012, 0.085, e);
          // far deck, deep below: small and muted
          vec2 p2 = base2*1.55 + vec2(cos(ph), sin(ph))*0.04 + 7.3;
          float d2 = puff(p2);
          float c2 = smoothstep(0.50, 0.60, d2);
          float l2 = clamp(0.5 + (d2 - puff(p2 + toSun*0.12))*3.0, 0.0, 1.0);
          c = mix(c, mix(mix(kShade, sLow, 0.45), mix(kLit, sMid, 0.35), l2), c2*fade*0.8);
          // near deck: big sunlit cumulus tops with shaded flanks
          vec2 p1 = base2*0.78 + vec2(cos(ph), sin(ph))*0.07;
          float d1 = puff(p1);
          float shadow = smoothstep(0.50, 0.62, puff(p1 + toSun*0.28));
          c = mix(c, c*vec3(0.80,0.80,0.90), shadow*fade*0.7);
          float c1 = smoothstep(0.555, 0.62, d1);
          float l1 = clamp(0.48 + (d1 - puff(p1 + toSun*0.075))*5.5 + (d1 - 0.62)*0.9, 0.0, 1.0);
          vec3 cl = mix(kShade, kLit, l1);
          cl = mix(cl, cPeach, 0.3*(1.0 - smoothstep(0.0, 0.16, e)));
          c = mix(c, cl, c1*fade*(0.95 - 0.2*smoothstep(0.14, 0.34, e)));
          c = mix(cGold, c, smoothstep(0.0, 0.03, e));
        }
        c = mix(c, cSun, sunAmt*exp(-abs(el)*13.0)*0.7);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  SKYMESH = new THREE.Mesh(new THREE.SphereGeometry(2900, 48, 32), mat);
  SKYMESH.renderOrder = -100;
  SKYMESH.frustumCulled = false;
  SCENE.add(SKYMESH);

  // objects fixed to the heavens, composed in the base camera's screen space
  SKYOBJ = new THREE.Group();
  SCENE.add(SKYOBJ);
  const el = CAMCFG.el * DEG;
  const f = v3(0, -Math.sin(el), -Math.cos(el)), rt = v3(1, 0, 0), up = v3(0, Math.cos(el), -Math.sin(el));
  const tv = Math.tan((CAMCFG.fov * DEG) / 2), th = tv * (16 / 9);
  const dirAt = (sx, sy) => f.clone().addScaledVector(rt, sx * th).addScaledVector(up, sy * tv).normalize();
  const DIST = 2500;

  // orbital ring: a twin-rail arc with station lights
  const arc = new THREE.CatmullRomCurve3([[-1.75, 0.22], [-1.12, 0.52], [-0.56, 0.72], [0.02, 0.83], [0.58, 0.845], [1.14, 0.75], [1.75, 0.46]].map(([x, y]) => dirAt(x, y).multiplyScalar(DIST)), false, 'centripetal');
  const strip = (off, width, color, alpha) => {
    const N = 360, pos = [], colr = [], idx = [];
    const warm = invTone('#ffe6bd'), cool = invTone('#cfe0ff');
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const p = arc.getPoint(u), tg = arc.getTangent(u);
      const side = v3().crossVectors(tg, p).normalize();
      const c = warm.clone().lerp(cool, smooth(0.25, 0.85, u));
      const k = color * (1.25 - 0.4 * u) * (1 + 0.5 * Math.exp(-(((u - 0.2) / 0.09) ** 2)));
      const a = alpha * smooth(0, 0.18, u) * (1 - smooth(0.88, 1, u));
      for (const s of [-0.5, 0.5]) {
        pos.push(p.x + side.x * (off + s * width), p.y + side.y * (off + s * width), p.z + side.z * (off + s * width));
        colr.push(c.r * k, c.g * k, c.b * k, a);
      }
    }
    for (let i = 0; i < N; i++) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = -50; m.frustumCulled = false;
    SKYOBJ.add(m);
  };
  strip(0, 13, 0.95, 0.2);
  strip(7.5, 2.4, 1.3, 0.75);
  strip(-7, 1.1, 1.0, 0.36);
  const ticks = instancedCubes(130, 1, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false }), { parent: SKYOBJ });
  for (let i = 0; i < 130; i++) {
    const u = 0.04 + (i / 130) * 0.92;
    const p = arc.getPoint(u), tg = arc.getTangent(u);
    const side = v3().crossVectors(tg, p).normalize();
    const ang = Math.atan2(tg.y, tg.x);
    ticks.setMatrixAt(i, composeM(p.x, p.y, p.z, 0, 0, ang, i % 10 === 0 ? 7 : 2.6, i % 10 === 0 ? 9 : 2.2, 2));
    ticks.setColorAt(i, invTone(i % 10 === 0 ? '#e6e2e0' : '#c4c0e0').multiplyScalar(i % 10 === 0 ? 1.7 : 0.85));
  }
  // sunlit station riding the ring
  {
    let best = 0, bd = 1e9;
    const want = dirAt(0.54, 0.84).multiplyScalar(DIST);
    for (let i = 0; i <= 400; i++) { const d = arc.getPoint(i / 400).distanceTo(want); if (d < bd) { bd = d; best = i / 400; } }
    const st = new THREE.Group();
    st.position.copy(arc.getPoint(best)).multiplyScalar(0.99);
    SKYOBJ.add(st);
    const mk = (geo, hex, k = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: invTone(hex).multiplyScalar(k) })); return m; };
    const hub = mk(new THREE.CylinderGeometry(9, 9, 52, 12), '#fff0d4', 1.25); st.add(hub);
    const hubShade = mk(new THREE.CylinderGeometry(9.4, 9.4, 14, 12), '#b9b4d6'); hubShade.position.y = -6; st.add(hubShade);
    for (const [y, rr] of [[14, 24], [-18, 18]]) { const t = mk(new THREE.TorusGeometry(rr, 3.2, 8, 36), '#fff7e6', 1.35); t.rotation.x = Math.PI / 2 - 0.35; t.position.y = y; st.add(t); }
    for (const sx of [-1, 1]) {
      const boom = mk(new THREE.BoxGeometry(34, 2, 2), '#e8e2f0'); boom.position.x = sx * 24; st.add(boom);
      for (const sy of [-1, 1]) {
        const panel = mk(new THREE.BoxGeometry(26, 12, 1), '#4f6fd0'); panel.position.set(sx * 34, sy * 8, 0); st.add(panel);
        const edge = mk(new THREE.BoxGeometry(26, 1.4, 1.4), '#ffd27a', 1.5); edge.position.set(sx * 34, sy * 14.6, 0); st.add(edge);
      }
    }
    const tip = mk(new THREE.SphereGeometry(4.5, 12, 8), '#ffffff', 3.5); tip.position.y = 30; st.add(tip);
    const glint = halo('#fff2cf', 0.8, 100, 0.4, st);
    st.rotation.z = -0.28;
    st.scale.setScalar(0.8);
    animate((t, p) => { glint.material.opacity = 0.34 + 0.12 * Math.sin(TAU * p * 3); st.rotation.y = 0.35 * Math.sin(TAU * p); });
  }
  // pale moon
  {
    const mm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { lit: { value: invTone('#d6d2ea') }, dark: { value: invTone('#6d7cba') } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 lit, dark; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          float r = length(vUv);
          if (r > 1.0) discard;
          vec3 N = vec3(vUv, sqrt(1.0-r*r));
          float l = smoothstep(-0.12, 0.45, dot(N, normalize(vec3(-0.85,0.1,0.42))));
          float mare = smoothstep(0.46,0.66, n(vUv*2.3+4.0)*0.65 + n(vUv*5.5)*0.35);
          float crat = smoothstep(0.7,0.86, n(vUv*9.0+2.0));
          vec3 c = mix(dark, lit, l*(1.0 - mare*0.36 - crat*0.2));
          gl_FragColor = vec4(c, (0.24 + 0.6*l) * smoothstep(1.0, 0.95, r));
        }`,
    });
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(94, 94), mm);
    moon.position.copy(dirAt(-0.385, 0.69).multiplyScalar(DIST * 1.02));
    moon.lookAt(0, 0, 0);
    moon.renderOrder = -60;
    SKYOBJ.add(moon);
  }
}

function buildEnvironment(renderer) {
  const env = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { sunDir: U.sunDir },
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 sunDir; varying vec3 vD;
      void main(){
        float y = vD.y;
        vec3 c = mix(vec3(1.25,0.72,0.45), vec3(0.45,0.62,1.05), smoothstep(0.0,0.35,y));
        c = mix(c, vec3(0.12,0.24,0.68), smoothstep(0.35,0.95,y));
        if (y < 0.0) c = mix(vec3(1.2,0.74,0.52), vec3(0.45,0.42,0.7), smoothstep(0.0,0.7,-y));
        float s = max(dot(vD, sunDir), 0.0);
        c += vec3(1.0,0.75,0.45)*(pow(s,220.0)*18.0 + pow(s,12.0)*0.8);
        gl_FragColor = vec4(c,1.0);
      }`,
  });
  env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), m));
  const pm = new THREE.PMREMGenerator(renderer);
  SCENE.environment = pm.fromScene(env, 0.015).texture;
  SCENE.environmentIntensity = 0.55;
  pm.dispose();
}
