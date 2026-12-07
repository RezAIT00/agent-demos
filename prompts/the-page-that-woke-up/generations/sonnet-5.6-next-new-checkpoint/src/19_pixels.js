/* the product picture blows away as pollen: curl-noise wind and drag, simulated once on the GPU
   and replayed; it gathers over the fields, seeds the heart of the flower and returns pixel by pixel */
const Pixels = (() => {
  const TX = 232, TY = 132, SIDE = 176, COUNT = TX * TY, STEP = 1 / 30, EVERY = 4;

  const CURL = `
    vec3 mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x){ return mod289(((x * 34.0) + 1.0) * x); }
    float snoise(vec3 v){
      const vec2 C = vec2(1.0/6.0, 1.0/3.0);
      vec3 i = floor(v + dot(v, C.yyy)), x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz), l = 1.0 - g, i1 = min(g.xyz, l.zxy), i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx, x2 = x0 - i2 + C.yyy, x3 = x0 - 0.5;
      i = mod289(i);
      vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      vec4 j = p - 49.0 * floor(p / 49.0), x_ = floor(j / 7.0), y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * (2.0/7.0) + 1.0/14.0 - 1.0, y = y_ * (2.0/7.0) + 1.0/14.0 - 1.0, h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy), b1 = vec4(x.zw, y.zw), s0 = floor(b0) * 2.0 + 1.0, s1 = floor(b1) * 2.0 + 1.0, sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy, a1 = b1.xzyw + s1.xzyw * sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x), p1 = vec3(a0.zw, h.y), p2 = vec3(a1.xy, h.z), p3 = vec3(a1.zw, h.w);
      vec4 norm = 1.79284291400159 - 0.85373472095314 * vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3));
      p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m * m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
    }
    // the curl of a noise potential: a wind with no sources or sinks
    vec3 curl(vec3 p){
      const float e = 0.12;
      vec3 dx = vec3(e, 0.0, 0.0), dy = vec3(0.0, e, 0.0), dz = vec3(0.0, 0.0, e);
      vec3 o1 = vec3(31.4, 7.7, 11.9), o2 = vec3(-17.1, 23.3, -5.7);
      float ay1 = snoise(p + dy), ay0 = snoise(p - dy), az1 = snoise(p + dz), az0 = snoise(p - dz);
      float bx1 = snoise(p + dx + o1), bx0 = snoise(p - dx + o1), bz1 = snoise(p + dz + o1), bz0 = snoise(p - dz + o1);
      float cx1 = snoise(p + dx + o2), cx0 = snoise(p - dx + o2), cy1 = snoise(p + dy + o2), cy0 = snoise(p - dy + o2);
      return vec3((cy1 - cy0) - (bz1 - bz0), (az1 - az0) - (cx1 - cx0), (bx1 - bx0) - (ay1 - ay0)) / (2.0 * e);
    }`;

  const HASH = `float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`;

  const SIM = `
    ${HASH}
    ${CURL}
    uniform sampler2D uPos, uVel;
    uniform mat4 uPage; uniform vec3 uNormal; uniform float uT, uPixT, uGather, uSpread, uInit, uMode, uWorld;
    uniform vec4 uRect;   // local left, local top, tile width, tile height
    uniform float uZ, uGround;
    void main(){
      ivec2 c = ivec2(gl_FragCoord.xy);
      int id = c.y * ${SIDE} + c.x;
      if (id >= ${COUNT}) { outColor = vec4(0.0); return; }
      vec2 tile = vec2(float(id % ${TX}), float(id / ${TX}));
      float rel = tile.x / ${TX}.0 * 0.55 + (1.0 - tile.y / ${TY}.0) * 0.25 + h12(tile + 3.1) * 0.2;
      vec3 local = vec3(uRect.x + (tile.x + 0.5) * uRect.z, uRect.y - (tile.y + 0.5) * uRect.w, uZ * uSpread);
      vec3 home = (uPage * vec4(local, 1.0)).xyz;
      vec4 P = texelFetch(uPos, c, 0), V = texelFetch(uVel, c, 0);
      vec3 p = P.xyz, v = V.xyz;
      float free = P.w;
      float k = h12(tile + 11.0), k2 = h12(tile + 23.0), k3 = h12(tile + 37.0);
      if (uInit > 0.5 || rel >= uPixT) { p = home; v = vec3(0.0); free = 0.0; }
      else {
        if (free < 0.5) { p = home; v = uNormal * (60.0 + 240.0 * k) + vec3((k2 - 0.5) * 220.0, 90.0 + 160.0 * k3, -120.0 * k); free = 1.0; }
        vec3 wind = curl(p * 0.00085 + vec3(0.0, 0.0, uT * 0.055)) * 270.0 + curl(p * 0.0031 - vec3(uT * 0.11)) * 90.0;
        wind += vec3(60.0, 45.0 * sin(uT * 0.4 + k * 6.0), -140.0);
        float drag = 0.7 + 1.6 * k2;
        v += (wind - v) * (1.0 - exp(-drag * ${STEP.toFixed(6)}));
        v.y -= 22.0 * ${STEP.toFixed(6)};
        // later they hang over the fields as fireflies
        vec3 anchor = vec3((k - 0.5) * 6800.0, uGround + 90.0 + k2 * (0.4 + k2) * 1700.0, 900.0 - k3 * 8200.0);
        v += (anchor - p) * (0.22 * uWorld) * ${STEP.toFixed(6)};
        p += v * ${STEP.toFixed(6)};
        if (p.y < uGround + 18.0) { p.y = uGround + 18.0; v.y = abs(v.y) * 0.25; }
      }
      outColor = uMode > 0.5 ? vec4(v, 0.0) : vec4(p, free);
    }`;

  const VERT = `
    in vec3 position;
    in vec4 iColor, iBloom;
    uniform sampler2D uTrack;
    uniform float uT, uT0, uFrames, uPixT, uSpread, uZ, uClock, uDrift, uSince, uDawn, uHome0, uHome1, uGather0, uPxScale;
    uniform mat4 uPage; uniform vec4 uRect, uHomeRect; uniform vec3 uBloom, uCamPos;
    out vec3 vColor; out float vA, vGlow; out vec2 vC; out vec3 vW;
    ${HASH}
    vec3 fetch(float f){
      float k = clamp(f, 0.0, uFrames - 1.0);
      int fi = int(k);
      int id = gl_InstanceID;
      ivec2 cell = ivec2(fi % 23, fi / 23) * ${SIDE} + ivec2(id % ${SIDE}, id / ${SIDE});
      return texelFetch(uTrack, cell, 0).xyz;
    }
    void main(){
      int id = gl_InstanceID;
      vec2 tile = vec2(float(id % ${TX}), float(id / ${TX}));
      float rel = tile.x / ${TX}.0 * 0.55 + (1.0 - tile.y / ${TY}.0) * 0.25 + h12(tile + 3.1) * 0.2;
      float k = h12(tile + 11.0), k2 = h12(tile + 23.0), k3 = h12(tile + 37.0);
      float freeT = uT0 + rel * 4.5;
      float age = uT - freeT;
      vec2 q = position.xy - 0.5;
      float gs = uGather0 + k2 * 1.4;
      float g = clamp((uT - gs) / 2.4, 0.0, 1.0); g = g * g * g * (g * (g * 6.0 - 15.0) + 10.0);
      // home as a wave that prints the picture from left to right
      float hs = uHome0 + 0.68 + tile.x / ${TX}.0 * 0.78 + k3 * 0.12;
      float h = clamp((uT - hs) / 1.05, 0.0, 1.0); h = h * h * h * (h * (h * 6.0 - 15.0) + 10.0);
      if (rel >= uPixT || age <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

      float x = (uT - uT0) / ${(STEP * EVERY).toFixed(6)};
      float f = fract(x), i = floor(x);
      vec3 a = fetch(i - 1.0), b = fetch(i), c = fetch(i + 1.0), d = fetch(i + 2.0);
      vec3 p = 0.5 * ((2.0 * b) + (-a + c) * f + (2.0 * a - 5.0 * b + 4.0 * c - d) * f * f + (-a + 3.0 * b - 3.0 * c + d) * f * f * f);

      // heart of the flower: a golden-angle disc; the rest is dew along the petals
      // the same bud, opening and ripple as every other part of the flower
      float rad = iBloom.y;
      float turn = 0.19 - 0.25 * smoothstep(480.0, 1050.0, rad) + 0.11 * smoothstep(1150.0, 1750.0, rad);
      float od = clamp((uSince + 0.3 - clamp((1800.0 - rad) / 1400.0, 0.0, 1.0) * 1.5) / 2.6, 0.0, 1.0);
      float shut = 1.0 - od * od * od * (od * (od * 6.0 - 15.0) + 10.0);
      float wave = sin(uSince * 2.1 - rad * 0.0056) * smoothstep(1.5, 3.5, uSince);
      float ang = iBloom.x + uClock * turn + uDrift, r = rad * (1.0 - 0.45 * shut) * (1.0 + 0.024 * wave);
      vec3 flower = uBloom + vec3(cos(ang) * r, sin(ang) * r, iBloom.z + shut * rad * 0.5 + wave * 26.0);
      float swirl = sin(3.14159 * g);
      p = mix(p, flower, g);
      p.xy += vec2(cos(k * 40.0 + g * 5.0), sin(k * 40.0 + g * 5.0)) * swirl * 340.0 * k2;
      vec3 homeP = vec3(uHomeRect.x + (tile.x + 0.5) * uHomeRect.z, uHomeRect.y - (tile.y + 0.5) * uHomeRect.w, 0.0);
      p = mix(p, homeP, h);

      float open = smoothstep(0.0, 0.8, age);
      float size = mix(uRect.z * 1.04, mix((3.6 + 6.0 * k * k) * (k3 < 0.4 ? 0.55 : 1.0), iBloom.w, g), open);
      size = mix(size, uHomeRect.z * 1.04, h);
      // tumbling petals of pollen facing the eye
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      float spinA = (uT * (1.2 + 2.0 * k) + k2 * 6.28) * (1.0 - g * 0.8);
      float cs = cos(spinA), sn = sin(spinA);
      vec2 rq = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
      rq.x *= mix(1.0, 0.35 + 0.65 * abs(cos(uT * (2.0 + 3.0 * k3) + k * 9.0)), open * (1.0 - g));
      vec2 flatQ = vec2(q.x, -q.y);
      float dist = length(uCamPos - p);
      float minSize = 1.35 * dist / uPxScale;
      float s2 = max(size, minSize * open);
      float cover = (size * size) / (s2 * s2);
      vec3 billboard = right * rq.x * s2 + up * rq.y * s2;
      vec3 flatV = vec3(flatQ * size, 0.0);
      float flatten = max(1.0 - open, h * h);
      vec3 w = p + mix(billboard, flatV, flatten);
      vW = w;

      vec3 col = iColor.rgb;
      float white = smoothstep(0.35, 0.9, dot(col, vec3(0.299, 0.587, 0.114)));
      vec3 pal = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.3, 0.62) + k * 0.4 + p.x * 0.00006));
      pal = pow(pal, vec3(1.6));
      float flight = open * (1.0 - smoothstep(0.72, 0.98, h));
      float dark = 1.0 - smoothstep(0.04, 0.22, dot(col, vec3(0.299, 0.587, 0.114)));
      vec3 warm = mix(vec3(1.0, 0.62, 0.2), vec3(1.0, 0.42, 0.5), k2);
      col = mix(col, pal, max(white * 0.85, dark * 0.9) * flight);
      col = mix(col, warm, step(0.72, k3) * flight);
      // in the flower they take its rings: gold at the heart, then coral, rose, violet and sky
      float rr = clamp(iBloom.y / 900.0, 0.0, 1.0);
      vec3 ring = rr < 0.25 ? mix(vec3(1.0, 0.72, 0.22), vec3(1.0, 0.42, 0.05), rr * 4.0)
        : rr < 0.5 ? mix(vec3(1.0, 0.42, 0.05), vec3(0.95, 0.1, 0.18), rr * 4.0 - 1.0)
        : rr < 0.75 ? mix(vec3(0.95, 0.1, 0.18), vec3(0.3, 0.08, 0.9), rr * 4.0 - 2.0)
        : mix(vec3(0.3, 0.08, 0.9), vec3(0.05, 0.45, 0.95), rr * 4.0 - 3.0);
      ring = mix(ring, vec3(0.6, 0.66, 1.0) + 0.4 * warm * step(0.8, k), step(1400.0, -iBloom.z));
      col = mix(col, ring * (0.72 + 0.4 * k), g * (1.0 - smoothstep(0.1, 0.6, h)));
      float twinkle = 0.6 + 0.4 * sin(uT * (2.0 + 4.0 * k2) + k3 * 6.28);
      float heart = g * exp(-iBloom.y / 170.0);
      vGlow = flight * ((0.2 + 2.4 * pow(k, 6.0) * twinkle) * mix(1.0, 0.75, uDawn) * mix(1.0, 0.45, g) + heart * 1.6);
      vColor = col; vA = mix(1.0, (cover * 0.9 + 0.1) * mix(mix(0.8, 0.55, uDawn), 1.0, clamp(g + h, 0.0, 1.0)), open) * (1.0 - 0.6 * sin(3.14159 * h)); vC = q * 2.0;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`;
  const FRAG = `
    in vec3 vColor; in float vA, vGlow; in vec2 vC; in vec3 vW;
    uniform float uLit, uFog; uniform vec3 uCamPos, uFogColor;
    void main(){
      float round_ = 1.0 - smoothstep(0.82, 1.0, max(abs(vC.x), abs(vC.y)));
      float a = vA * mix(1.0, max(round_, 0.25), uLit);
      vec3 col = vColor * (1.0 + vGlow * uLit);
      float f = 1.0 - exp(-length(vW - uCamPos) * uFog * 0.6);
      col = mix(col, uFogColor, f);
      outColor = vec4(col * a, a);
    }`;

  function create(core, dir, shared, sheets) {
    const { THREE, renderer, painted, textures } = core;
    const K = dir.K, S = core.flat.S;
    const item = sheets.items.find(i => i.role === 'image');
    const part = item.part;
    const sprite = painted.sprites.find(s => s.part === part);
    const rect = new THREE.Vector4(item.lx - item.w / 2, item.ly + item.h / 2, item.w / TX, item.h / TY);
    const homeRect = new THREE.Vector4(item.x - item.w / 2 - V.w / 2, dir.homeY(item.y - item.h / 2), item.w / TX, item.h / TY);

    // each tile's own colour, and its seat in the flower, ordered by hue so the heart shows rings
    const cv = document.createElement('canvas'); cv.width = TX; cv.height = TY;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, TX, TY);
    g.imageSmoothingQuality = 'high';
    g.drawImage(painted.atlas.pages[sprite.page].c, sprite.x, sprite.y, sprite.w, sprite.h, 0, 0, TX, TY);
    const data = g.getImageData(0, 0, TX, TY).data;
    const colors = new Float32Array(SIDE * SIDE * 4), seats = new Float32Array(SIDE * SIDE * 4);
    const keys = [];
    for (let i = 0; i < COUNT; i++) {
      const r = data[i * 4] / 255, gg = data[i * 4 + 1] / 255, b = data[i * 4 + 2] / 255;
      colors.set([U.lin(r), U.lin(gg), U.lin(b), 1], i * 4);
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), d = mx - mn;
      let hue = d < 0.04 ? 0 : mx === r ? ((gg - b) / d + 6) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4;
      const lum = 0.299 * r + 0.587 * gg + 0.114 * b;
      keys.push([d < 0.12 ? (lum > 0.7 ? 8 + lum : -1 + lum) : hue + 0.001 * lum, i]);
    }
    keys.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const rnd = U.rng(8);
    let disc = 0;
    keys.forEach(([, i]) => {
      const pick = rnd();
      if (pick < 0.68) {
        // Vogel's model of a sunflower head, with twelve-fold arms of light twisting through it
        const n = disc++;
        const r = 4.1 * Math.sqrt(n + 0.5) + 22, ang = n * 2.39996323;
        const arm = Math.pow(0.5 + 0.5 * Math.cos(12 * ang + r * 0.052), 3);
        const arm2 = Math.pow(0.5 + 0.5 * Math.cos(12 * ang - r * 0.037), 6);
        const lit = Math.max(arm, arm2);
        seats.set([ang, r, 190 - r * 0.42 + lit * 26, 2.4 + 5.2 * lit + 0.8 * rnd()], i * 4);
      } else if (pick < 0.85) {
        // dew along twelve veins
        const arm = Math.floor(rnd() * 12), u = rnd();
        seats.set([arm / 12 * U.TAU + Math.PI / 12 + (rnd() - 0.5) * 0.07 * (1 - u), 620 + u * 1420, -150 - u * u * 400 + rnd() * 60, 3 + 10 * Math.pow(rnd(), 5)], i * 4);
      } else {
        // the rest drift far behind as a field of stars
        const r = 600 + 5200 * Math.sqrt(rnd());
        seats.set([rnd() * U.TAU, r, -1500 - rnd() * 3500, 2 + 13 * Math.pow(rnd(), 9)], i * 4);
      }
    });

    /* ---------- one-time simulation ---------- */
    const T0 = K.tOut + 2.2, T1 = K.home1 - 1.0;
    const steps = Math.ceil((Math.min(T1, K.gather0 + 4.2) - T0) / STEP);
    const frames = Math.floor(steps / EVERY) + 2;
    const rows = Math.ceil(frames / 23);
    const rtOpts = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false };
    const track = new THREE.WebGLRenderTarget(23 * SIDE, rows * SIDE, rtOpts);
    const screen = GL.screen(THREE);
    const simU = {
      uPos: { value: null }, uVel: { value: null }, uPage: { value: new THREE.Matrix4() }, uNormal: { value: new THREE.Vector3() }, uT: { value: 0 }, uPixT: { value: 0 }, uGather: { value: 0 }, uSpread: { value: 0 }, uInit: { value: 0 }, uMode: { value: 0 }, uWorld: { value: 0 },
      uRect: { value: rect }, uZ: { value: item.lz }, uGround: { value: dir.GROUND },
    };
    const simMat = GL.pass(THREE, SIM, simU);
    const copyU = { uSrc: { value: null }, uOffset: { value: new THREE.Vector2() } };
    const copyMat = GL.pass(THREE, `uniform sampler2D uSrc; uniform vec2 uOffset; void main(){ outColor = texelFetch(uSrc, ivec2(gl_FragCoord.xy - uOffset), 0); }`, copyU);

    async function simulate() {
      const mk = () => new THREE.WebGLRenderTarget(SIDE, SIDE, rtOpts);
      let pos = [mk(), mk()], vel = [mk(), mk()];
      for (let s = 0; s <= steps; s++) {
        const t = T0 + s * STEP;
        const st = dir.at(t);
        simU.uPage.value.copy(st.matrix); simU.uNormal.value.copy(st.normal); simU.uSpread.value = st.spread;
        simU.uT.value = t; simU.uPixT.value = U.clamp((t - T0) / 4.5, 0, 1.01); simU.uInit.value = s === 0 ? 1 : 0;
        simU.uWorld.value = U.smooth(K.tWorld - 5, K.tWorld + 1, t);
        simU.uPos.value = pos[0].texture; simU.uVel.value = vel[0].texture;
        simU.uMode.value = 1; screen.draw(renderer, simMat, vel[1]);
        simU.uMode.value = 0; screen.draw(renderer, simMat, pos[1]);
        pos.reverse(); vel.reverse();
        if (s % EVERY === 0) {
          const f = s / EVERY, x = (f % 23) * SIDE, y = Math.floor(f / 23) * SIDE;
          track.viewport.set(x, y, SIDE, SIDE);
          copyU.uSrc.value = pos[0].texture; copyU.uOffset.value.set(x, y);
          screen.draw(renderer, copyMat, track);
        }
        if (s % 60 === 59) { renderer.getContext().finish(); await U.yieldFrame(); }
      }
      track.viewport.set(0, 0, track.width, track.height);
      pos.concat(vel).forEach(t => t.dispose());
    }

    const geo = GL.grid(THREE, 1, 1);
    const iColor = GL.inst(THREE, geo, 'iColor', 4, COUNT, false), iBloom = GL.inst(THREE, geo, 'iBloom', 4, COUNT, false);
    iColor.array.set(colors.subarray(0, COUNT * 4)); iBloom.array.set(seats.subarray(0, COUNT * 4));
    geo.instanceCount = COUNT;
    const u = {
      uTrack: { value: track.texture }, uT: { value: 0 }, uT0: { value: T0 }, uFrames: { value: frames - 1 }, uPixT: { value: 0 }, uSpread: { value: 0 }, uZ: { value: item.lz }, uClock: { value: 0 }, uDrift: { value: 0 }, uSince: { value: 0 }, uDawn: shared.uDawnAmt, uHome0: { value: K.home0 }, uHome1: { value: K.home1 }, uGather0: { value: K.gather0 }, uPxScale: { value: 1000 },
      uPage: { value: new THREE.Matrix4() }, uRect: { value: rect }, uHomeRect: { value: homeRect }, uBloom: { value: new THREE.Vector3(...dir.BLOOM) }, uCamPos: shared.uCamPos, uLit: shared.uLit, uFog: shared.uFog, uFogColor: shared.uFogColor,
    };
    const mesh = GL.mesh(THREE, geo, GL.mat(THREE, VERT, FRAG, u, { ...Shade.premultiplied(THREE), depthWrite: false }), 30);

    function update(t, st, pxScale) {
      u.uT.value = t;
      u.uPixT.value = t < K.home1 - 0.35 ? U.clamp((t - T0) / 4.5, 0, 1.01) : 0;
      u.uClock.value = dir.bloomClock(t);
      u.uDrift.value = 0.12 * U.smooth(K.tBloom - 2, K.tBloom + 6, t);
      u.uSince.value = t - K.tBloom;
      u.uPxScale.value = pxScale;
      mesh.visible = t > T0 && u.uPixT.value > 0;
    }
    return { mesh, simulate, update, count: COUNT, tiles: [TX, TY] };
  }
  return { create };
})();
