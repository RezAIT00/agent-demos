/* the flat copy: the page redrawn from its own measurements, pixel for pixel, in WebGL */
const Flat = (() => {
  const VERT = `
    precision highp float;
    attribute vec3 position;
    attribute vec4 iDst, iUV, iInfo, iAnchor, iBend, iExtra, iColor;
    uniform vec2 uRes;
    uniform float uScroll;
    uniform vec2 uCookie;
    uniform vec4 uGroupA[96];
    uniform vec4 uGroupB[96];
    uniform float uPass;
    varying vec2 vUv; varying vec4 vInfo; varying vec4 vColor;
    void main(){
      bool backdrop = iInfo.y < 0.5 && iInfo.w < 1.5;
      if (uPass > 0.5 && backdrop != (uPass < 1.5)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vec2 p = iDst.xy + position.xy * iDst.zw;
      float h = clamp((iAnchor.y - p.y) / max(iAnchor.z, 1.0), -0.25, 1.15);
      p += iBend.zw * h * h;
      float rot = iExtra.y;
      if (rot != 0.0) { vec2 c = vec2(iAnchor.x, iAnchor.y - iAnchor.z * 0.3); vec2 d = p - c; float s = sin(rot), co = cos(rot); p = c + mat2(co, s, -s, co) * d; }
      float sc = iExtra.z;
      if (sc != 1.0) { vec2 c = vec2(iAnchor.x, iAnchor.y - iAnchor.z * 0.3); p = c + (p - c) * sc; }
      p += iBend.xy;
      int g = int(iAnchor.w + 0.5);
      if (g > 0) {
        vec4 a = uGroupA[g], b = uGroupB[g];
        vec2 d = p - b.xy; float s = sin(a.z), co = cos(a.z);
        p = b.xy + mat2(co, s, -s, co) * d * a.w + a.xy;
      }
      float layer = iInfo.y;
      if (layer < 0.5) p.y -= uScroll;
      else if (layer > 1.5 && layer < 2.5) p += uCookie;
      vUv = (iUV.xy + position.xy * iUV.zw) / 4096.0;
      vInfo = iInfo; vColor = iColor;
      vInfo.z *= iExtra.w;
      gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
    }`;
  const FRAG = `
    precision highp float;
    uniform sampler2D uA0, uA1, uA2, uA3, uA4, uA5, uA6;
    varying vec2 vUv; varying vec4 vInfo; varying vec4 vColor;
    void main(){
      int page = int(floor(vInfo.x + 0.5));
      vec4 c;
      if (page < 0) c = vColor;
      else if (page == 0) c = texture2D(uA0, vUv);
      else if (page == 1) c = texture2D(uA1, vUv);
      else if (page == 2) c = texture2D(uA2, vUv);
      else if (page == 3) c = texture2D(uA3, vUv);
      else if (page == 4) c = texture2D(uA4, vUv);
      else if (page == 5) c = texture2D(uA5, vUv);
      else c = texture2D(uA6, vUv);
      gl_FragColor = c * vInfo.z;
    }`;

  // soft shadows of lifted letters, from the glyphs' own distance fields
  const SHADOW_VERT = `
    precision highp float;
    attribute vec3 position;
    attribute vec4 iBox, iUV, iAnchor, iBend, iExtra;
    uniform vec2 uRes; uniform float uScroll;
    uniform vec4 uGroupA[96]; uniform vec4 uGroupB[96];
    varying vec2 vUv; varying float vLift; varying float vA; varying float vPx;
    void main(){
      vec2 p = iBox.xy + position.xy * iBox.zw;
      float h = clamp((iAnchor.y - p.y) / max(iAnchor.z, 1.0), -0.25, 1.15);
      p += iBend.zw * h * h * 0.8;
      p += iBend.xy;
      float lift = iExtra.x;
      p += vec2(0.26, 0.52) * lift;
      int g = int(iAnchor.w + 0.5);
      if (g > 0) { vec4 a = uGroupA[g], b = uGroupB[g]; p += a.xy; }
      p.y -= uScroll * step(iExtra.z, 0.5);
      vUv = iUV.xy + position.xy * iUV.zw;
      vLift = lift; vA = iExtra.w; vPx = iAnchor.z;
      gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
    }`;
  const SHADOW_FRAG = `
    precision highp float;
    uniform sampler2D uSdf; uniform float uPadEm;
    varying vec2 vUv; varying float vLift; varying float vA; varying float vPx;
    void main(){
      float d = (texture2D(uSdf, vUv).r - 128.0/255.0) * 255.0/127.0 * uPadEm; // >0 inside, em units
      float blur = clamp(vLift / vPx * 0.8, 0.015, uPadEm * 0.95);
      float a = smoothstep(-blur, blur * 0.75, d);
      float k = smoothstep(0.0, 3.0, vLift) * mix(0.24, 0.13, clamp(vLift / vPx * 3.0, 0.0, 1.0)) * vA;
      gl_FragColor = vec4(vec3(0.07, 0.06, 0.2) * a * k, a * k);
    }`;

  // soft lights and outlines: button light, attention, box model
  const LIGHT_VERT = `
    precision highp float;
    attribute vec3 position;
    attribute vec4 iRect, iColor, iParam;
    uniform vec2 uRes; uniform float uScroll;
    varying vec2 vP; varying vec4 vRect; varying vec4 vColor; varying vec4 vParam;
    void main(){
      float spread = iParam.y;
      vec2 half_ = iRect.zw * 0.5 + spread;
      vec2 c = iRect.xy + iRect.zw * 0.5;
      vec2 p = c + (position.xy * 2.0 - 1.0) * half_;
      vP = p - c; vRect = iRect; vColor = iColor; vParam = iParam;
      p.y -= uScroll * step(iParam.w, 0.5);
      gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
    }`;
  const LIGHT_FRAG = `
    precision highp float;
    varying vec2 vP; varying vec4 vRect; varying vec4 vColor; varying vec4 vParam;
    float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main(){
      float kind = vParam.x;
      float a = 0.0;
      if (kind < 0.5) {            // glow cast around an object
        float d = sdBox(vP, vRect.zw * 0.5, vParam.z);
        float s = vParam.y;
        a = exp(-max(d, 0.0) * max(d, 0.0) / (s * s * 0.14)) * smoothstep(-6.0, 2.0, d);
      } else if (kind < 1.5) {     // attention: warm gaussian light
        vec2 q = vP / (vRect.zw * 0.5 + 0.001);
        float r2 = dot(q, q);
        a = max(0.0, (exp(-r2 * 3.4) - 0.0334) * 1.035) + 0.3 * exp(-r2 * 18.0);
      } else {                     // outline with a soft halo (box model)
        float d = sdBox(vP, vRect.zw * 0.5, vParam.z);
        a = (1.0 - smoothstep(0.7, 1.8, abs(d))) + 0.34 * exp(-abs(d) / 5.0);
        if (kind > 2.5) a = max(a, 0.16 * (1.0 - smoothstep(-0.5, 0.5, d)));
      }
      a = clamp(a * vColor.a, 0.0, 1.0);
      gl_FragColor = vec4(vColor.rgb * a, a);
    }`;

  // the scrollbar thumb, able to stretch into a spine of vertebrae
  const SPINE_FRAG = `
    precision highp float;
    uniform vec4 uThumb;      // x, top, width, height
    uniform float uSpine, uTime, uS, uResY;
    varying vec2 vP;
    float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main(){
      vec2 p = vec2(vP.x, vP.y);
      float cx = uThumb.x + uThumb.z * 0.5;
      float top = uThumb.y, hgt = uThumb.w;
      float t = clamp((p.y - top) / hgt, 0.0, 1.0);
      float wave = sin(t * 11.0 - uTime * 7.0) * 6.5 * uS * uSpine * sin(t * 3.14159);
      float x = p.x - cx - wave;
      float wide = uThumb.z * 0.5 * (1.0 + uSpine * 0.45);
      float d = sdBox(vec2(x, p.y - top - hgt * 0.5), vec2(wide, hgt * 0.5), wide);
      // vertebrae
      float seg = 19.0 * uS;
      float v = abs(fract((p.y - top) / seg) - 0.5) * seg;
      float notch = smoothstep(seg * 0.5 - 4.4 * uS, seg * 0.5 - 1.2 * uS, v) * uSpine;
      d += notch * 6.0 * uS - uSpine * 0.9 * uS;
      float spur = (1.0 - smoothstep(1.4 * uS, 2.6 * uS, abs(v - seg * 0.06))) * uSpine;
      d = min(d, sdBox(vec2(x, v - seg * 0.06), vec2(wide + 4.5 * uS * spur, 1.6 * uS), 1.5 * uS) + (1.0 - spur) * 20.0 * uS + step(hgt, p.y - top) * 1e3 + step(p.y, top) * 1e3);
      float a = 1.0 - smoothstep(-0.6, 0.6, d);
      vec3 base = vec3(0.776, 0.780, 0.831);
      vec3 alive = mix(vec3(0.33, 0.34, 0.9), vec3(0.96, 0.36, 0.63), t);
      vec3 col = mix(base, alive, uSpine);
      col += uSpine * 0.35 * (1.0 - smoothstep(0.0, 3.0 * uS, abs(x + 1.2 * uS)));
      float glow = uSpine * 0.35 * exp(-max(d, 0.0) / (5.0 * uS)) * (1.0 - a);
      gl_FragColor = vec4(col * a + alive * glow, a + glow);
    }`;
  const SPINE_VERT = `
    precision highp float;
    attribute vec3 position;
    uniform vec4 uThumb; uniform vec2 uRes;
    varying vec2 vP;
    void main(){
      vec2 lo = vec2(uThumb.x - 16.0, uThumb.y - 8.0), hi = vec2(uRes.x, uThumb.y + uThumb.w + 8.0);
      vec2 p = mix(lo, hi, position.xy);
      vP = p;
      gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
    }`;

  function quad(THREE, ny = 1) {
    const g = new THREE.InstancedBufferGeometry();
    const pos = [], idx = [];
    for (let j = 0; j <= ny; j++) pos.push(0, j / ny, 0, 1, j / ny, 0);
    for (let j = 0; j < ny; j++) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  }
  const premult = (THREE, extra) => ({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, ...extra });

  function create(THREE, model, painted, shapes, textures) {
    const S = painted.S;
    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const groupA = Array.from({ length: 96 }, () => new THREE.Vector4(0, 0, 0, 1));
    const groupB = Array.from({ length: 96 }, () => new THREE.Vector4(0, 0, 0, 0));

    // groups: elements that move as one body (buttons, cards)
    const groups = [null];
    const groupOf = el => {
      const host = el && el.closest && el.closest('.btn,.card,.pill,.shot-frame,.cookie,.nav-links a,.signin');
      if (!host) return 0;
      let i = groups.findIndex(g => g && g.el === host);
      if (i < 0) {
        if (groups.length >= 95) return 0;
        const r = host.getBoundingClientRect();
        const layer = host.closest('#cookie') ? 2 : host.closest('#nav') ? 1 : 0;
        i = groups.length;
        groups.push({ el: host, cx: (r.left + r.width / 2) * S, cy: (r.top + r.height / 2 + (layer === 0 ? scrollY : 0)) * S, layer, w: r.width, h: r.height });
      }
      return i;
    };

    // instance list in paint order
    const inst = [];
    const glyphIndex = new Int32Array(model.glyphs.length);
    const hoverIndex = new Map();
    const partIndex = new Map();
    for (let layer = 0; layer < 4; layer++) {
      for (const sp of painted.sprites) {
        const p = sp.part;
        if (p.layer !== layer || p.el.matches('.sbar i')) continue;
        const group = groupOf(p.el);
        const color = sp.solid ? [sp.solid.bg[0] * sp.solid.bg[3], sp.solid.bg[1] * sp.solid.bg[3], sp.solid.bg[2] * sp.solid.bg[3], sp.solid.bg[3]] : [0, 0, 0, 0];
        partIndex.set(p.id, inst.length);
        const ax = sp.ox + (sp.dw || sp.w) / 2, ay = sp.oy + (sp.dh || sp.h);
        inst.push({ dst: [sp.ox, sp.oy, sp.dw || sp.w, sp.dh || sp.h], uv: [sp.x, sp.y, sp.w, sp.h], info: [sp.page, layer, 1, 0], anchor: [ax, ay, 1e9, group], color });
        if (sp.hover) { hoverIndex.set(p.id, inst.length); inst.push({ dst: [sp.hover.ox, sp.hover.oy + sp.hoverDy, sp.hover.w, sp.hover.h], uv: [sp.hover.x, sp.hover.y, sp.hover.w, sp.hover.h], info: [sp.hover.page, layer, 0, 1], anchor: [ax, ay, 1e9, group], color }); }
      }
      for (let i = 0; i < model.glyphs.length; i++) {
        const g = model.glyphs[i];
        if (g.layer !== layer) continue;
        const sp = painted.glyphSprites[i];
        glyphIndex[i] = inst.length;
        inst.push({ dst: [sp.ox, sp.oy, sp.w, sp.h], uv: [sp.x, sp.y, sp.w, sp.h], info: [sp.page, layer, 1, 2], anchor: [(g.x + g.w / 2) * S, g.baseline * S, g.size * S, groupOf(g.el)], color: [0, 0, 0, 0] });
      }
    }
    const N = inst.length;
    const geo = quad(THREE, 6);
    const attr = (name, key, dyn) => {
      const a = new Float32Array(N * 4);
      if (key) inst.forEach((it, i) => a.set(it[key], i * 4));
      const at = new THREE.InstancedBufferAttribute(a, 4);
      if (dyn) at.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, at); return at;
    };
    attr('iDst', 'dst'); attr('iUV', 'uv'); const aInfo = attr('iInfo', 'info', true); attr('iAnchor', 'anchor'); attr('iColor', 'color');
    const aBend = attr('iBend', null, true), aExtra = attr('iExtra', null, true);
    for (let i = 0; i < N; i++) aExtra.array.set([0, 0, 1, 1], i * 4);
    geo.instanceCount = N;
    const uniforms = {
      uRes: { value: new THREE.Vector2(V.w * S, V.h * S) }, uScroll: { value: 0 }, uCookie: { value: new THREE.Vector2() },
      uGroupA: { value: groupA }, uGroupB: { value: groupB },
      ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => ['uA' + i, { value: textures[i] || textures[0] }])),
    };
    const passMat = pass => new THREE.RawShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...uniforms, uPass: { value: pass } }, ...premult(THREE) });
    const backdrop = new THREE.Mesh(geo, passMat(1));
    backdrop.frustumCulled = false; backdrop.renderOrder = 2;
    const mesh = new THREE.Mesh(geo, passMat(2));
    mesh.frustumCulled = false; mesh.renderOrder = 5;

    // letter shadows
    const sg = quad(THREE, 6);
    const M = model.glyphs.length;
    const sBox = new Float32Array(M * 4), sUV = new Float32Array(M * 4), sAnchor = new Float32Array(M * 4);
    model.glyphs.forEach((g, i) => {
      const s = shapes.list[g.shape];
      const k = g.size * S;
      const bx = g.x * S + s.bbox.x0 * k, by = g.baseline * S - s.bbox.y1 * k;
      sBox.set([bx, by, (s.bbox.x1 - s.bbox.x0) * k, (s.bbox.y1 - s.bbox.y0) * k], i * 4);
      sUV.set([s.uv[0], s.uv[1], s.uv[2], s.uv[3]], i * 4);
      sAnchor.set([(g.x + g.w / 2) * S, g.baseline * S, g.size * S, inst[glyphIndex[i]].anchor[3]], i * 4);
    });
    sg.setAttribute('iBox', new THREE.InstancedBufferAttribute(sBox, 4));
    sg.setAttribute('iUV', new THREE.InstancedBufferAttribute(sUV, 4));
    sg.setAttribute('iAnchor', new THREE.InstancedBufferAttribute(sAnchor, 4));
    const sBend = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4), sExtra = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4);
    sg.setAttribute('iBend', sBend); sg.setAttribute('iExtra', sExtra);
    sg.instanceCount = M;
    const sdfTex = new THREE.DataTexture(shapes.sdf, shapes.SDFW, shapes.SDFH, THREE.RedFormat, THREE.UnsignedByteType);
    sdfTex.magFilter = THREE.LinearFilter; sdfTex.minFilter = THREE.LinearFilter; sdfTex.needsUpdate = true;
    const shadows = new THREE.Mesh(sg, new THREE.RawShaderMaterial({ vertexShader: SHADOW_VERT, fragmentShader: SHADOW_FRAG, uniforms: { uRes: uniforms.uRes, uScroll: uniforms.uScroll, uGroupA: uniforms.uGroupA, uGroupB: uniforms.uGroupB, uSdf: { value: sdfTex }, uPadEm: { value: shapes.PADEM / shapes.EM } }, ...premult(THREE) }));
    shadows.frustumCulled = false; shadows.renderOrder = 4;

    // lights: two passes, under the content (cast light) and over it (attention, outlines)
    function lightMesh(max, order) {
      const g = quad(THREE, 1);
      const rect = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), par = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      [rect, col, par].forEach(a => a.setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('iRect', rect); g.setAttribute('iColor', col); g.setAttribute('iParam', par);
      g.instanceCount = 0;
      const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ vertexShader: LIGHT_VERT, fragmentShader: LIGHT_FRAG, uniforms: { uRes: uniforms.uRes, uScroll: uniforms.uScroll }, ...premult(THREE) }));
      m.frustumCulled = false; m.renderOrder = order;
      let n = 0;
      return {
        mesh: m,
        reset() { n = 0; },
        push(x, y, w, h, color, alpha, kind, spread = 40, radius = 0, fixed = 0) {
          if (n >= max || alpha <= 0.002) return;
          rect.array.set([x, y, w, h], n * 4); col.array.set([color[0], color[1], color[2], alpha], n * 4); par.array.set([kind, spread, radius, fixed], n * 4); n++;
        },
        flush() { g.instanceCount = n; rect.needsUpdate = col.needsUpdate = par.needsUpdate = true; m.visible = n > 0; },
      };
    }
    const under = lightMesh(64, 3), over = lightMesh(900, 6);

    // background pass: draw sprites first, then cast light over backgrounds but under glyphs
    const spineU = { uThumb: { value: new THREE.Vector4() }, uRes: uniforms.uRes, uSpine: { value: 0 }, uTime: { value: 0 }, uS: { value: S }, uResY: { value: V.h * S } };
    const spine = new THREE.Mesh(quad(THREE, 1), new THREE.RawShaderMaterial({ vertexShader: SPINE_VERT, fragmentShader: SPINE_FRAG, uniforms: spineU, ...premult(THREE) }));
    spine.geometry.instanceCount = 1; spine.frustumCulled = false; spine.renderOrder = 7;

    // pointer
    const pg = quad(THREE, 1);
    const pp = painted.pointer;
    const pDst = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, pp.w, pp.h]), 4);
    pg.setAttribute('iDst', pDst);
    pg.setAttribute('iUV', new THREE.InstancedBufferAttribute(new Float32Array([pp.x, pp.y, pp.w, pp.h]), 4));
    pg.setAttribute('iInfo', new THREE.InstancedBufferAttribute(new Float32Array([pp.page, 3, 1, 3]), 4));
    pg.setAttribute('iAnchor', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 1e9, 0]), 4));
    pg.setAttribute('iColor', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
    pg.setAttribute('iBend', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
    const pExtra = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 1, 1]), 4);
    pg.setAttribute('iExtra', pExtra);
    pg.instanceCount = 1;
    const pointer = new THREE.Mesh(pg, passMat(0));
    pointer.frustumCulled = false; pointer.renderOrder = 8;

    scene.add(backdrop, under.mesh, shadows, mesh, over.mesh, spine, pointer);

    // the scrollbar thumb geometry, as the site computes it
    const thumbAt = scroll => {
      const vh = V.h, doc = model.doc.h;
      const h = Math.max(48, (vh - 4) * vh / doc), y = 2 + (vh - 4 - h) * (scroll / Math.max(1, doc - vh));
      return { y, h };
    };

    return {
      scene, camera, S, uniforms, groups, groupA, groupB, inst, glyphIndex, hoverIndex, partIndex, N,
      aBend, aExtra, aInfo, sBend, sExtra, shadows, under, over, spineU, spine, pointer, pDst, pExtra, thumbAt,
      reset() {
        for (let i = 0; i < 96; i++) { const g = groups[i]; groupA[i].set(0, 0, 0, 1); groupB[i].set(g ? g.cx : 0, g ? g.cy : 0, 0, 0); }
        aBend.array.fill(0); sBend.array.fill(0); sExtra.array.fill(0);
        for (let i = 0; i < N; i++) { aExtra.array[i * 4] = 0; aExtra.array[i * 4 + 1] = 0; aExtra.array[i * 4 + 2] = 1; aExtra.array[i * 4 + 3] = 1; }
        for (const [, k] of hoverIndex) aInfo.array[k * 4 + 2] = 0;
        under.reset(); over.reset();
        uniforms.uScroll.value = 0; uniforms.uCookie.value.set(0, 0); spineU.uSpine.value = 0;
      },
      // per-glyph deformation, in CSS px: offset, bend of the top, lift off the page, rotation
      glyph(i, dx, dy, bx, by, lift, rot = 0, scale = 1, alpha = 1) {
        const k = glyphIndex[i] * 4;
        aBend.array[k] = dx * S; aBend.array[k + 1] = (dy - lift * 0.35) * S; aBend.array[k + 2] = bx * S; aBend.array[k + 3] = by * S;
        aExtra.array[k] = lift * S; aExtra.array[k + 1] = rot; aExtra.array[k + 2] = scale; aExtra.array[k + 3] = alpha;
        const j = i * 4;
        sBend.array[j] = dx * S; sBend.array[j + 1] = dy * S; sBend.array[j + 2] = bx * S; sBend.array[j + 3] = by * S;
        sExtra.array[j] = lift * S; sExtra.array[j + 1] = 0; sExtra.array[j + 2] = model.glyphs[i].layer; sExtra.array[j + 3] = model.glyphs[i].alpha * alpha;
      },
      hover(partId, k) { const i = hoverIndex.get(partId); if (i !== undefined) aInfo.array[i * 4 + 2] = k; },
      commit() { aBend.needsUpdate = aExtra.needsUpdate = aInfo.needsUpdate = sBend.needsUpdate = sExtra.needsUpdate = true; under.flush(); over.flush(); },
      setPointer(x, y, press, visible = true) {
        pDst.array[0] = Math.round((x - 2) * S) - 4; pDst.array[1] = Math.round((y - 2) * S) - 4; pDst.needsUpdate = true;
        pExtra.array[2] = 1 - press * 0.1; pExtra.needsUpdate = true;
        pointer.visible = visible;
      },
      render(renderer, target = null) {
        renderer.setRenderTarget(target);
        renderer.setClearColor(0xffffff, 1);
        renderer.clear();
        renderer.render(scene, camera);
      },
    };
  }

  return { create };
})();
