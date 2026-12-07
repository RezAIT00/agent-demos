/* the page in three dimensions: its own painted parts, lifted into layers, rolled into a road,
   standing up as a city, opening as petals, and flying home */
const Sheets = (() => {
  const CARD = '.card,.news-card,.faq-item';
  const BIG = 'section,header,footer,.shot-frame,.cookie,.nav';

  function tierOf(p) {
    const el = p.el;
    if (p.kind === 'grid') return 0.45;
    if (p.kind === 'image') return 2.2;
    if (p.kind === 'icon') return 2.7;
    if (el.matches('.av')) return 2.5;
    if (el.matches('.btn,.pill,.pill *,.badge,.switch,.switch *,input,.field,.save,.ii-shadow')) return 3.0;
    if (el.matches(CARD + ',.shot-frame,.cookie')) return 1.4;
    if (el.matches('.blob,.hero-bg')) return 0.2;
    if (p.w * p.h > 220000 || el.matches(BIG)) return 0.6;
    return 2.0;
  }
  const layerLift = layer => layer === 1 ? 0.9 : layer === 2 ? 1.5 : layer === 3 ? 0.2 : 0;
  // the fixed header and the cookie card stay tight, solid cards above the rest
  const tierZ = (tier, layer) => layer === 1 ? 292 + (tier - 0.6) * 12 : layer === 2 ? 368 + (tier - 1.4) * 12 : (tier + layerLift(layer) - 1.4) * 94;

  const VERT = `
    in vec3 position;
    in vec4 iLocal, iSize, iUV, iColor, iFree, iQuat, iFreeSize, iFx;
    uniform mat4 uPage; uniform vec3 uPageN;
    uniform float uSpread, uRollFront, uRoll, uScroll0, uGlyphSprite;
    ${Peel.GLSL}
    out vec2 vUv, vQ; out vec3 vW, vN; out vec4 vColor, vFx; out float vAlpha, vFlag, vPageY, vLayer; out vec2 vPix, vSize, vBend;
    ${GL.QUAT}
    void main(){
      vec2 q = position.xy - 0.5;
      float layer = iLocal.w, flag = iSize.w;
      vec3 p = vec3(iLocal.x + q.x * iSize.x, iLocal.y - q.y * iSize.y, iLocal.z * uSpread);
      vec3 n = vec3(0.0, 0.0, 1.0);
      vBend = vec2(0.0);
      if (uPeelOn > 0.5) {
        n = peelNormal(p.xy); p.z += peelTexel(p.xy);
        // the shade and glint that make the bend legible even face on; both are nothing when flat
        vBend = vec2(dot(n.xy, vec2(-0.55, 0.83)), max(0.0, pow(max(dot(n, vec3(-0.229, 0.321, 0.918)), 0.0), 40.0) - 0.033));
      }
      float py = iSize.z + q.y * iSize.y;
      if (layer < 0.5 && uRoll > 0.0 && py > uRollFront) {
        // the page unrolls like a carpet
        float d = py - uRollFront;
        float R = 230.0 * max(0.45, 1.0 - d * 0.00016);
        float a = d / R;
        vec3 rolled = vec3(p.x, p.y + (d - R * sin(a)), p.z + R * (1.0 - cos(a)));
        p = mix(p, rolled, uRoll);
        n = normalize(mix(n, vec3(0.0, sin(a), cos(a)), uRoll));
      }
      vec3 world = (uPage * vec4(p, 1.0)).xyz;
      vec3 wn = mat3(uPage) * n;
      float w = iFree.w;
      if (w > 0.0) {
        // a petal is cupped: its sides and tip lift toward the eye
        float pt = iFx.y, s = clamp(0.5 - q.y, 0.0, 1.0);
        float cup = pt * (iFreeSize.x * 0.68 * q.x * q.x + iFreeSize.y * 0.15 * s * s);
        vec3 fp = iFree.xyz + qrot(iQuat, vec3(q.x * iFreeSize.x, -q.y * iFreeSize.y, cup));
        world = mix(world, fp, w);
        world.y += sin(3.14159 * w) * iFreeSize.z;
        wn = normalize(mix(wn, qrot(iQuat, normalize(vec3(-1.36 * pt * q.x, -0.3 * pt * s, 1.0))), w));
      }
      vW = world; vN = wn; vQ = q; vColor = iColor; vFx = iFx; vFlag = flag; vPageY = py; vLayer = layer; vPix = position.xy; vSize = iSize.xy;
      vAlpha = iFreeSize.w * (flag > 0.5 && flag < 1.5 ? uGlyphSprite : 1.0);
      vUv = iUV.xy + position.xy * iUV.zw;
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      if (vAlpha <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;

  const FRAG = `
    in vec2 vUv, vQ; in vec3 vW, vN; in vec4 vColor, vFx; in float vAlpha, vFlag, vPageY, vLayer; in vec2 vPix, vSize, vBend;
    ${Shade.COMMON}
    ${Shade.NOISE}
    uniform sampler2D uA0, uA1, uA2, uA3;
    uniform float uRoad, uPixT, uTileX, uTileY, uGlassy;
    void main(){
      int page = int(floor(vFx.x + 0.5));
      vec4 t = page < 0 ? vColor : page == 0 ? texture(uA0, vUv) : page == 1 ? texture(uA1, vUv) : page == 2 ? texture(uA2, vUv) : texture(uA3, vUv);
      float a = t.a;
      // the picture leaves as pixels: cut away each tile once it has flown
      if (vFlag > 1.5 && vFlag < 2.5 && uPixT > 0.0) {
        vec2 tile = floor(vPix * vec2(uTileX, uTileY));
        float rel = tile.x / uTileX * 0.55 + (1.0 - tile.y / uTileY) * 0.25 + h12(tile + 3.1) * 0.2;
        if (rel < uPixT) discard;
      }
      vec3 lin = a > 0.0001 ? toLinear(t.rgb / a) : vec3(0.0);
      vec3 N = normalize(vN), V = normalize(uCamPos - vW);
      bool under = dot(N, V) < 0.0;
      if (under) N = -N;
      float nv = max(dot(N, V), 0.0);
      float F = fresnel(nv, 0.045);
      vec3 env = envColor(reflect(-V, N), 0.1);
      vec3 toC = uCurPos - vW;
      float fall = uCurI / (1.0 + dot(toC, toC) / (360.0 * 360.0));
      vec3 lit = lin * (1.0 + 0.25 * max(dot(N, uSunDir), 0.0)) + env * F * 0.55 + uCurColor * fall * (0.18 + 0.5 * lin);
      // on the ground the paper turns to wet glass that holds its colours
      float big = vFlag > 2.5 ? 1.0 : 0.0;
      // pale paper becomes dark polished glass; everything coloured on it lights up
      float pale = smoothstep(0.45, 0.9, dot(lin, vec3(0.333)));
      vec3 road = mix(lin * (0.55 + 0.9 * (1.0 - dot(lin, vec3(0.333)))), vec3(0.03, 0.022, 0.1) + lin * 0.035, pale) + env * (F * 1.3 + 0.04) + uCurColor * fall * 0.18;
      lit = mix(lit, road, uRoad);
      if (under) lit = lin * 0.12 + vec3(0.05, 0.05, 0.2) + env * F;
      vec3 col = mix(lin, lit, uLit);
      col = col * (1.0 + min(vBend.x, 0.0) * 1.1 + max(vBend.x, 0.0) * 0.3) + vec3(0.4, 0.46, 0.85) * vBend.y * 0.45;
      float petal = vFx.y;
      float rim = 0.0;
      if (petal > 0.0) {
        float s = clamp(0.5 - vQ.y, 0.0, 1.0);
        float hw = 0.5 * pow(max(sin(3.14159 * pow(s, 0.76)), 0.0), 0.72);
        float edge = hw - abs(vQ.x);
        float fw = fwidth(edge) + 1e-5;
        a = mix(a, max(a, 0.5) * smoothstep(-fw, fw, edge), petal);
        rim = petal * exp(-max(edge, 0.0) * 55.0) * smoothstep(-fw, fw, edge);
        // three whorls in the page's own colours: indigo to sky, coral to violet, amber to rose
        vec3 tA = vFx.w > 2.5 ? vec3(1.0, 0.46, 0.02) : vFx.w > 1.5 ? vec3(1.0, 0.16, 0.04) : vec3(0.12, 0.02, 0.42);
        vec3 tB = vFx.w > 2.5 ? vec3(1.0, 0.14, 0.04) : vFx.w > 1.5 ? vec3(0.8, 0.025, 0.24) : vec3(0.03, 0.06, 0.72);
        vec3 tC = vFx.w > 2.5 ? vec3(0.85, 0.035, 0.3) : vFx.w > 1.5 ? vec3(0.17, 0.045, 0.85) : vec3(0.005, 0.42, 0.85);
        vec3 tint = s < 0.5 ? mix(tA, tB, s * 2.0) : mix(tB, tC, s * 2.0 - 1.0);
        float across = vQ.x / max(hw, 0.02);
        float vein = pow(abs(sin(across * 9.5 + sin(s * 7.0) * across * 2.0)), 28.0) * (1.0 - s * 0.75) * smoothstep(1.0, 0.7, abs(across));
        float mid = exp(-abs(vQ.x) * vSize.x * 0.09) * (1.0 - s);
        float side = 0.62 + 0.38 * max(dot(N, normalize(vec3(-0.45, 0.7, 0.55))), 0.0);
        vec3 body = tint * (0.1 + 0.34 * s * s + 0.24 * across * across) * side + lin * 0.07 * (1.0 - s) + env * F * 0.32 + (tint + 0.08) * (vein * 0.36 + mid * 0.55);
        body += vec3(1.0, 0.5, 0.18) * pow(1.0 - s, 3.0) * 0.22;
        col = mix(col, body, petal * 0.93);
        col += mix(tint, vec3(1.0, 0.82, 0.9), 0.18) * rim * 1.3;
      }
      col += lin * vFx.z + rim * vFx.z * 0.3;
      float al = a * vAlpha;
      // on the road every box of the layout is outlined in light, and the page's two edges are its verges
      if (uRoad > 0.0 && petal < 1.0 && (vFlag < 0.5 || vFlag > 2.5) && a > 0.01) {
        vec2 dd = (0.5 - abs(vQ)) * vSize;
        float verge = vFx.x < -0.5 && vSize.x > 1900.0 ? 1.0 : 0.0;
        float er = max(0.0, verge > 0.5 ? dd.x - 5.0 : min(dd.x, dd.y));
        float line = exp(-er / 3.2) + 0.2 * exp(-er / 22.0);
        vec3 lc = verge > 0.5 ? vec3(0.32, 0.42, 1.9) : mix(vec3(0.62, 0.28, 1.2), vec3(1.2, 0.5, 0.35), 0.5 + 0.5 * sin(vPageY * 0.0045));
        col += lc * line * uRoad * (1.0 - petal) * (verge > 0.5 ? 1.2 : 1.15);
        al = max(al, min(line, 1.0) * uRoad * vAlpha * (verge > 0.5 ? 0.9 : 0.8));
      }
      // lifted apart, the broad sheets are panes of milky glass with bright cut edges
      float pane = big * uGlassy * (1.0 - petal) * (vLayer > 0.5 && vLayer < 2.5 ? 0.0 : 1.0);
      if (pane > 0.0) {
        vec2 d = (0.5 - abs(vQ)) * vSize;
        float paperSheet = vColor.a > 0.5 && vFx.x < -0.5 && vSize.x > 1900.0 ? 1.0 : 0.0;
        float e = paperSheet > 0.5 ? d.x : min(d.x, d.y);
        float cut = exp(-e / 2.2) * step(0.01, a) + 0.18 * exp(-e / 26.0) * step(0.01, a);
        // clear where the paper is blank, solid where something is drawn; it mirrors the sky at grazing angles
        al *= mix(1.0, mix(0.6, 0.13, pale), pane);
        col = mix(col, col * vec3(0.66, 0.72, 1.0), pane);
        float there = step(0.01, a) * pane;
        vec3 pre = col * al + vec3(0.42, 0.52, 1.6) * cut * pane + env * F * 1.1 * there;
        al = clamp(al + cut * pane * 0.5 + F * 0.3 * there, 0.0, 1.0);
        col = pre / max(al, 1e-4);
      }
      if (under) al *= mix(1.0, 0.55, uLit);
      col = applyFog(col, vW);
      outColor = vec4(col * al, al);
    }`;

  /* ---------- rounded glass slabs ---------- */
  function slabGeometry(THREE, ARC = 6) {
    const ring = [[1, 1, 0, 0, 1], [0.29, 1, 0.29, 0.707, 0.707], [0, 1, 1, 1, 0], [0, -1, 1, 1, 0], [0.29, -1, 0.29, 0.707, -0.707], [1, -1, 0, 0, -1]];
    const N = 4 * (ARC + 1);
    const aC = [], aR = [], aN = [], idx = [];
    const push = (qx, qy, ang, inset, z, zoff, nr, nz, cap) => { aC.push(qx, qy, ang, cap); aR.push(inset, z, zoff); aN.push(nr, nz); return aC.length / 4 - 1; };
    for (const [inset, z, zoff, nr, nz] of ring) {
      for (let q = 0; q < 4; q++) for (let k = 0; k <= ARC; k++) {
        const qx = q === 0 || q === 3 ? 1 : -1, qy = q < 2 ? 1 : -1;
        push(qx, qy, (q + k / ARC) * Math.PI / 2, inset, z, zoff, nr, nz, 0);
      }
    }
    for (let r = 0; r < ring.length - 1; r++) for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, a = r * N + i, b = r * N + j, c = a + N, d = b + N;
      idx.push(a, c, b, b, c, d);
    }
    const front = push(0, 0, 0, 1, 1, 0, 0, 1, 1), back = push(0, 0, 0, 1, -1, 0, 0, -1, 1);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(front, i, j); idx.push(back, 5 * N + j, 5 * N + i); }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(aC.length / 4 * 3), 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(aC, 4));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(aR, 3));
    g.setAttribute('aN', new THREE.Float32BufferAttribute(aN, 2));
    g.setIndex(idx);
    return g;
  }

  const SLAB_VERT = `
    in vec3 position; in vec4 aC; in vec3 aR; in vec2 aN;
    in vec4 iPos, iQuat, iSize, iTint, iExtra;
    out vec3 vW, vN, vObj, vObjN, vSize; out vec4 vTint, vExtra; out float vBevel;
    ${GL.QUAT}
    void main(){
      float w = iSize.x, h = iSize.y, d = iSize.z;
      float r = min(iSize.w, 0.49 * min(w, h));
      float bev = min(min(d * 0.45, max(r, 3.0) * 0.8), 14.0);
      vec2 dir = vec2(cos(aC.z), sin(aC.z));
      vec2 half_ = vec2(w, h) * 0.5 - r;
      vec3 p = aC.w > 0.5 ? vec3(0.0, 0.0, aR.y * d * 0.5)
        : vec3(aC.xy * half_ + dir * max(r - aR.x * bev, 0.0), aR.y * d * 0.5 - aR.y * aR.z * bev);
      vec3 n = aC.w > 0.5 ? vec3(0.0, 0.0, aR.y) : vec3(dir * aN.x, aN.y);
      vObj = p; vObjN = n; vSize = iSize.xyz;
      vW = iPos.xyz + qrot(iQuat, p);
      vN = qrot(iQuat, n);
      vTint = iTint; vExtra = iExtra;
      vBevel = aC.w > 0.5 ? 0.0 : (1.0 - abs(aN.y)) + step(0.3, abs(aN.x)) * 0.4;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      if (iPos.w <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;

  // clear glass: reflection, a dispersed refraction at the bevels, a lit edge
  const GLASS_FRAG = `
    in vec3 vW, vN, vObj, vObjN, vSize; in vec4 vTint, vExtra; in float vBevel;
    ${Shade.COMMON}
    uniform sampler2D uBehind; uniform vec2 uRes; uniform mat4 uView;
    void main(){
      vec3 N = normalize(vN), V = normalize(uCamPos - vW);
      if (dot(N, V) < 0.0) N = -N;
      float F = fresnel(max(dot(N, V), 0.0), 0.05);
      vec3 vn = mat3(uView) * N;
      vec2 uv = gl_FragCoord.xy / uRes;
      vec2 off = vn.xy * 0.055 + vec2(vn.x * vn.z, vn.y * vn.z) * 0.004;
      vec3 refr = vec3(texture(uBehind, uv - off * 0.86).r, texture(uBehind, uv - off).g, texture(uBehind, uv - off * 1.18).b);
      float bev = clamp(vBevel, 0.0, 1.0);
      vec3 tint = mix(vec3(1.0), vTint.rgb, 0.45);
      vec3 refl = envColor(reflect(-V, N), 0.03);
      vec3 col = refl * (F * 1.5 + bev * 0.12) + uSunColor * min(ggx(N, V, uSunDir, 0.06), 5.0) * 0.25;
      float edge = smoothstep(0.55, 1.0, bev);
      col += vTint.rgb * edge * vTint.a;
      float a = bev * 0.72 + 0.045 + F * 0.3;
      col += refr * tint * bev * 0.72 + vTint.rgb * 0.018;
      vec3 toC = uCurPos - vW;
      col += uCurColor * uCurI / (1.0 + dot(toC, toC) / (300.0 * 300.0)) * (0.05 + bev * 0.5);
      col = applyFog(col, vW);
      float k = vExtra.x * uLit;
      outColor = vec4(col * k, clamp(a, 0.0, 1.0) * k);
    }`;

  // frosted glass towers whose windows are the card's own layout
  const TOWER_FRAG = `
    in vec3 vW, vN, vObj, vObjN, vSize; in vec4 vTint, vExtra; in float vBevel;
    ${Shade.COMMON}
    ${Shade.NOISE}
    uniform sampler2D uBehind, uWindows; uniform vec2 uRes; uniform mat4 uView; uniform float uNear;
    void main(){
      vec3 N = normalize(vN), V = normalize(uCamPos - vW);
      if (dot(N, V) < 0.0) N = -N;
      float nv = max(dot(N, V), 0.0);
      float F = fresnel(nv, 0.055);
      vec3 vn = mat3(uView) * N;
      vec2 uv = gl_FragCoord.xy / uRes + vn.xy * 0.02;
      // frost: gather the blurred light from behind
      vec2 j = vec2(h12(vObj.xy * 3.1 + vObj.z), h12(vObj.yz * 2.7)) - 0.5;
      vec3 behind = textureLod(uBehind, uv + j * 0.006, 3.6).rgb * 0.65 + textureLod(uBehind, uv - j * 0.011, 5.0).rgb * 0.35;
      float up = clamp(vObj.y / vSize.y + 0.5, 0.0, 1.0);
      vec3 tint = mix(vTint.rgb, vec3(0.85, 0.88, 1.0), 0.2);
      vec3 R = reflect(-V, N);
      // dark glass: it takes its life from the sky it mirrors and the rooms within
      vec3 col = behind * tint * 0.4 + tint * (0.004 + 0.028 * up * up) + envColor(R, 0.07) * (F * 1.7 + 0.05) * mix(vec3(1.0), tint, 0.35);
      // lit rooms
      float across = abs(vObjN.z) > 0.5 ? vObj.x / vSize.x : vObj.z / vSize.x;
      float storey = (vObj.y + vSize.y * 0.5) / (vSize.x * 1.55) + vExtra.w * 0.37;
      vec2 cell = vExtra.yz;
      vec2 wuv = cell + vec2(clamp(across + 0.5, 0.01, 0.99), 1.0 - fract(storey)) * vec2(1.0 / 6.0, 1.0 / 3.0);
      vec4 win = textureGrad(uWindows, wuv, dFdx(vec2(across, -storey) / vec2(6.0, 3.0)), dFdy(vec2(across, -storey) / vec2(6.0, 3.0)));
      float flick = 0.6 + 0.55 * vnoise(vec2(floor(storey * 16.0) * 3.1 + vExtra.w, floor((across + 0.5) * 7.0) + uTime * 0.12));
      float facing = abs(vObjN.y) > 0.5 ? 0.0 : 1.0;
      float band = 0.35 + 1.05 * smoothstep(0.35, 0.75, vnoise(vec2(floor(storey * 16.0) * 0.61 + vExtra.w, vExtra.w)));
      col += win.rgb * win.a * flick * band * facing * (1.1 + 0.7 * (1.0 - up)) * (0.35 + 0.65 * nv) * (1.0 - vBevel);
      float fl = abs(fract(storey * 16.0) - 0.5) * 2.0;
      col += tint * smoothstep(0.86, 1.0, fl) * 0.11 * facing * clamp(1.0 - fwidth(storey * 16.0) * 2.0, 0.0, 1.0);
      float mull = abs(fract((across + 0.5) * 7.0) - 0.5) * 2.0;
      col *= 1.0 - smoothstep(0.84, 0.96, mull) * 0.22 * facing * clamp(1.0 - fwidth(across * 7.0) * 2.0, 0.0, 1.0);
      col += vTint.rgb * smoothstep(0.55, 1.0, vBevel) * 0.42;
      col += mix(vTint.rgb, vec3(1.0, 0.8, 0.6), 0.35) * smoothstep(vSize.y * 0.5 - 16.0, vSize.y * 0.5 - 4.0, vObj.y) * 1.5;
      col += uSunColor * min(ggx(N, V, uSunDir, 0.16), 4.0) * 0.3;
      vec3 toC = uCurPos - vW;
      col += uCurColor * uCurI / (1.0 + dot(toC, toC) / (800.0 * 800.0)) * 0.12;
      col = applyFog(col, vW);
      float k = vExtra.x > 0.0 ? min(vExtra.x, 1.0) : 0.0;
      // as they fly home to the flower they clear the lens: a dither that the sub-frames average into a fade
      float near = mix(1.0, smoothstep(1300.0, 2900.0, length(uCamPos - vW)), uNear);
      if (near < fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uTime * 61.0) * 197.0, vec2(0.06711056, 0.00583715))))) discard;
      float a = 0.94;
      outColor = vec4(col * a * k, a * k);
    }`;

  // the window the visitor thought was everything
  const FRAME_FRAG = `
    in vec2 vP;
    uniform float uAmount; uniform vec3 uColor; uniform vec2 uHalf;
    float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main(){
      float d = sdBox(vP, uHalf + 2.0, 18.0);
      float a = (1.0 - smoothstep(1.5, 4.0, abs(d))) * 1.5 + exp(-abs(d) / 26.0) * 0.35;
      outColor = vec4(uColor * a * uAmount, a * uAmount * 0.4);
    }`;

  // the page's own source on its underside, running as light in glass channels
  const CODE_FRAG = `
    in vec2 vUv; in vec3 vW, vN;
    uniform sampler2D uCode; uniform float uAmount, uTime; uniform vec3 uCamPos;
    void main(){
      float side = dot(normalize(vN), normalize(uCamPos - vW));
      float lane = floor(vUv.y * 2.35 * 97.5 / 3.0);
      float hs = fract(lane * 0.6180339);
      vec2 uv = vec2((1.0 - vUv.x) * 0.82 + uTime * (0.004 + 0.008 * hs) * (mod(lane, 2.0) * 2.0 - 1.0) + hs, vUv.y * 2.35);
      vec4 t = texture(uCode, uv);
      float inLane = fract(vUv.y * 2.35 * 97.5 / 3.0);
      float edge = abs(inLane - 0.5) * 2.0;
      float fw = fwidth(vUv.y * 2.35 * 97.5 / 3.0) * 2.0 + 1e-4;
      float rim = smoothstep(0.86 - fw, 0.97, edge) * clamp(1.6 - fw * 3.0, 0.0, 1.0);
      float run = fract((1.0 - vUv.x) * 1.3 - uTime * (0.16 + 0.22 * hs) * (mod(lane, 2.0) * 2.0 - 1.0) + hs * 7.0);
      float pulse = exp(-pow((run - 0.5) * 7.0, 2.0));
      vec3 hue = mix(vec3(0.16, 0.3, 1.0), mix(vec3(0.55, 0.2, 1.0), vec3(1.0, 0.36, 0.22), smoothstep(0.55, 1.0, hs)), smoothstep(0.2, 0.7, hs));
      float k = uAmount * smoothstep(0.04, -0.14, side) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * smoothstep(0.0, 0.035, vUv.x) * smoothstep(1.0, 0.965, vUv.x);
      vec3 col = t.rgb * (1.2 + 3.0 * pulse) + hue * (rim * (0.28 + 0.9 * pulse) + 0.035 + 0.1 * pulse * (1.0 - edge));
      outColor = vec4(col * k, (0.62 + 0.3 * t.a) * k);
    }`;

  // the document's source as a sheet of coloured light
  function codeTexture(THREE) {
    const src = Site.pristine;
    const from = Math.max(0, src.indexOf('<body'));
    const text = src.slice(from).replace(/\s+/g, ' ') + ' ' + src.slice(0, from).replace(/\s+/g, ' ');
    const c = document.createElement('canvas'); c.width = 2048; c.height = 2048;
    const g = c.getContext('2d');
    g.font = '500 17px Consolas, ui-monospace, monospace';
    g.textBaseline = 'top';
    const cw = g.measureText('M').width, cols = Math.floor((2048 - 24) / cw), lh = 21, rows = Math.floor(2048 / lh);
    const COL = { tag: '#8ea2ff', attr: '#c7a4ff', str: '#ff9d84', text: '#ffe3ae', punct: '#7f86c9', num: '#6ee7d3' };
    const tokens = text.match(/<\/?[\w-]+|\/?>|"[^"]*"|'[^']*'|[\w-]+(?==)|\d+(\.\d+)?|[A-Za-z_#.$-]+|\s|./g) || [];
    let x = 0, y = 0, inTag = false;
    for (const tk of tokens) {
      if (y >= rows) break;
      let color = COL.text;
      if (tk[0] === '<') { color = COL.tag; inTag = true; }
      else if (tk === '>' || tk === '/>') { color = COL.tag; inTag = false; }
      else if (tk[0] === '"' || tk[0] === "'") color = COL.str;
      else if (/^\d/.test(tk)) color = COL.num;
      else if (/^[{}()[\];:,=+*/!&|?<>.-]$/.test(tk)) color = COL.punct;
      else if (inTag) color = COL.attr;
      g.fillStyle = color;
      for (const ch of tk) {
        if (ch !== ' ') g.fillText(ch, 12 + x * cw, y * lh);
        if (++x >= cols) { x = 0; y++; }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.flipY = false; t.premultiplyAlpha = true; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
    return { texture: t, canvas: c };
  }

  // each card's lines of text become storeys of lit windows: the same rhythm, as architecture
  function windowTexture(THREE, model, cards) {
    const c = document.createElement('canvas'); c.width = 1536; c.height = 1536;
    const g = c.getContext('2d');
    const W = 256, H = 512, BAYS = 7;
    const rnd = U.rng(29);
    cards.forEach((card, i) => {
      const ox = (i % 6) * W, oy = Math.floor(i / 6) * H;
      const p = card.part;
      const lines = [];
      for (const gl of model.glyphs) {
        if (!card.el.contains(gl.el)) continue;
        let L = lines.find(l => Math.abs(l.y - gl.baseline) < 3);
        if (!L) lines.push(L = { y: gl.baseline, x0: gl.x, x1: gl.x + gl.w, size: gl.size });
        L.x0 = Math.min(L.x0, gl.x); L.x1 = Math.max(L.x1, gl.x + gl.w);
      }
      lines.sort((a, b) => a.y - b.y);
      const floors = 16, fh = H / floors, bw = W / BAYS;
      g.save(); g.beginPath(); g.rect(ox, oy, W, H); g.clip();
      for (let f = 0; f < floors; f++) {
        const L = lines[f % Math.max(1, lines.length)] || { x0: p.x, x1: p.x + p.w, size: 14 };
        const lit = Math.max(2, Math.round(U.clamp((L.x1 - L.x0) / p.w) * BAYS));
        for (let b = 0; b < BAYS; b++) {
          const on = b < lit && rnd() < 0.72;
          const hue = rnd();
          g.fillStyle = on ? (hue < 0.55 ? '#ffcf8a' : hue < 0.72 ? '#ff9d86' : hue < 0.87 ? '#b49cff' : '#86e4ff') : '#6d6aa8';
          g.globalAlpha = on ? 0.55 + 0.45 * rnd() : 0.12;
          g.fillRect(ox + b * bw + bw * 0.17, oy + f * fh + fh * 0.22, bw * 0.66, fh * 0.56);
        }
      }
      g.restore();
    });
    const t = new THREE.CanvasTexture(c);
    t.flipY = false; t.premultiplyAlpha = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
    return t;
  }

  // where each card stands in the city: x, z, width, height, depth
  const SITES = {
    tier: [[-1620, -2900, 430, 2150, 380], [1720, -3550, 470, 2750, 420], [-2350, -5400, 520, 3100, 460]],
    feature: [[1250, -1150, 330, 820, 300], [-1350, -1350, 300, 660, 280], [1500, -2150, 300, 1250, 270], [-2250, -1950, 360, 980, 320], [2450, -2500, 330, 1500, 300], [-1200, -4300, 260, 900, 240]],
    quote: [[2900, -4700, 420, 1900, 360], [-3500, -3600, 440, 1500, 380], [2300, -6500, 400, 2300, 340]],
    faq: [[1150, -4450, 240, 620, 220], [1350, -5500, 210, 860, 210], [-1450, -5350, 230, 540, 220], [3700, -3300, 300, 1100, 260], [-3100, -7000, 340, 1700, 300]],
    news: [[2150, -1500, 380, 560, 340]],
  };

  function create(core, dir, shared) {
    const { THREE, model, flat, textures } = core;
    const S = flat.S, K = dir.K;
    const scroll0 = dir.scroll0;
    const col = hex => new THREE.Vector3(...U.hexLin(hex));
    const tints = [col('#5457e5'), col('#8b5cf6'), col('#f45ba0'), col('#ff7a59'), col('#ffb938'), col('#38bdf8'), col('#10b9a6')];

    /* ---- gather the instances ---- */
    const items = [];
    const hostOf = el => el.closest ? el.closest(CARD) : null;
    const instAt = i => flat.inst[i];
    const add = o => { items.push(o); return o; };
    const bodyBg = U.parseColor(getComputedStyle(document.body).backgroundColor);
    const paper = bodyBg[3] > 0 ? bodyBg : [1, 1, 1, 1];
    // the paper itself, cut into bands so that it can roll
    for (let y = 0; y < model.doc.h; y += 400) {
      const h = Math.min(400, model.doc.h - y);
      add({ kind: 'paper', x: V.w / 2, y: y + h / 2, w: V.w, h, layer: 0, tier: 0, page: -1, uv: [0, 0, 0, 0], color: [paper[0], paper[1], paper[2], 1], flag: 3 });
    }
    const parts = model.parts.slice().sort((a, b) => tierOf(a) + layerLift(a.layer) - tierOf(b) - layerLift(b.layer) || a.id - b.id);
    for (const p of parts) {
      const idx = flat.partIndex.get(p.id);
      if (idx === undefined) continue;
      const it = instAt(idx);
      const [dx, dy, dw, dh] = it.dst;
      add({
        kind: 'part', part: p, el: p.el, x: (dx + dw / 2) / S, y: (dy + dh / 2) / S, w: dw / S, h: dh / S, layer: p.layer, tier: tierOf(p),
        page: it.info[0], uv: [it.uv[0] / 4096, it.uv[1] / 4096, it.uv[2] / 4096, it.uv[3] / 4096], color: it.color,
        flag: p.kind === 'image' ? 2 : (p.kind === 'box' && (p.w * p.h > 220000 || p.el.matches('.nav,header,footer,.cookie'))) ? 3 : 0,
      });
    }
    // the scrollbar thumb
    const th = flat.thumbAt(scroll0);
    const thumb = add({ kind: 'thumb', x: V.w - 13 + 7, y: th.y + th.h / 2, w: 8, h: th.h, layer: 3, tier: 2, page: -1, uv: [0, 0, 0, 0], color: [0.776, 0.78, 0.831, 1], flag: 0 });
    for (let i = 0; i < model.glyphs.length; i++) {
      const g = model.glyphs[i];
      const it = instAt(flat.glyphIndex[i]);
      const [dx, dy, dw, dh] = it.dst;
      add({ kind: 'glyph', glyph: g, x: (dx + dw / 2) / S, y: (dy + dh / 2) / S, w: dw / S, h: dh / S, layer: g.layer, tier: 4, page: it.info[0], uv: [it.uv[0] / 4096, it.uv[1] / 4096, it.uv[2] / 4096, it.uv[3] / 4096], color: [0, 0, 0, 0], flag: 1 });
    }
    // painter's order, as the browser stacks them: by layer, then by height in the stack
    items.sort((a, b) => a.layer - b.layer || a.tier - b.tier);
    for (const it of items) {
      it.lx = dir.localX(it.x) + (it.layer === 2 ? dir.cookie[0] : 0);
      it.ly = dir.localY(it.y, it.layer) - (it.layer === 2 ? dir.cookie[1] : 0);
      it.lz = tierZ(it.tier, it.layer);
    }

    /* ---- roles ---- */
    const cards = [];
    const cardEls = [...document.querySelectorAll(CARD)];
    const kinds = el => el.matches('.tier') ? 'tier' : el.matches('.feature') ? 'feature' : el.matches('.quote') ? 'quote' : el.matches('.faq-item') ? 'faq' : 'news';
    const used = { tier: 0, feature: 0, quote: 0, faq: 0, news: 0 };
    for (const el of cardEls) {
      const own = items.find(i => i.kind === 'part' && i.el === el && i.part.kind === 'box');
      if (!own) continue;
      const kind = kinds(el), site = SITES[kind][used[kind]++ % SITES[kind].length];
      cards.push({ el, kind, item: own, part: own.part, site, order: cards.length });
    }
    const petalsMid = cards.filter(c => c.kind === 'tier' || c.kind === 'feature' || c.kind === 'quote');
    // alternate the kinds around the flower
    const order = [0, 4, 8, 1, 5, 9, 2, 6, 10, 3, 7, 11];
    petalsMid.forEach((c, i) => c.slot = order[i % 12]);
    cards.filter(c => c.kind === 'faq' || c.kind === 'news').forEach((c, i) => { c.slot = i; c.inner = true; });
    const cardByEl = new Map(cards.map(c => [c.el, c]));

    const rnd = U.rng(91);
    let bigN = 0, smallN = 0;
    for (const it of items) {
      it.role = 'road';
      if (it.kind === 'glyph') { it.role = 'glyph'; continue; }
      const el = it.el;
      const host = el ? hostOf(el) : null;
      it.card = host ? cardByEl.get(host) : null;
      it.gd = rnd() * 0.9; it.hd = rnd() * 0.75;
      if (it.kind === 'part' && it.part.kind === 'icon') it.role = 'icon';
      else if (it.kind === 'part' && it.part.kind === 'image') it.role = 'image';
      else if (el && el.matches('.av')) it.role = 'avatar';
      else if (el && el.matches('.blob')) { it.role = 'blob'; }
      else if (it.card) { it.role = 'card'; }
      else if (it.kind === 'part' && (it.part.w * it.part.h > 150000 || it.part.kind === 'grid' || el.matches('header,footer,.nav,.cookie'))) { it.role = 'big'; it.big = bigN++; }
      else if (it.kind === 'paper') { it.role = 'paper'; }
      else { it.role = 'small'; it.small = smallN++; }
    }

    /* ---- sprite mesh ---- */
    const N = items.length;
    const geo = GL.grid(THREE, 12, 18);
    const A = (n, size, dyn = false) => GL.inst(THREE, geo, n, size, N, dyn);
    const iLocal = A('iLocal', 4), iSize = A('iSize', 4), iUV = A('iUV', 4), iColor = A('iColor', 4), iFree = A('iFree', 4, true), iQuat = A('iQuat', 4, true), iFreeSize = A('iFreeSize', 4, true), iFx = A('iFx', 4, true);
    items.forEach((it, i) => {
      iLocal.array.set([it.lx, it.ly, it.lz, it.layer], i * 4);
      iSize.array.set([it.w, it.h, it.y, it.flag], i * 4);
      iUV.array.set(it.uv, i * 4);
      iColor.array.set(it.color, i * 4);
      iQuat.array.set([0, 0, 0, 1], i * 4);
      iFreeSize.array.set([it.w, it.h, 0, 1], i * 4);
      iFx.array.set([it.page, 0, 0, 0], i * 4);
      it.i = i;
    });
    geo.instanceCount = N;
    const uniforms = {
      ...shared, uPage: { value: new THREE.Matrix4() }, uPageN: { value: new THREE.Vector3() }, uSpread: { value: 0 }, uRollFront: { value: 1e9 }, uRoll: { value: 0 }, uScroll0: { value: scroll0 }, uGlyphSprite: { value: 1 },
      uA0: { value: textures[0] }, uA1: { value: textures[1] || textures[0] }, uA2: { value: textures[2] || textures[0] }, uA3: { value: textures[3] || textures[0] },
      uRoad: { value: 0 }, uPixT: { value: 0 }, uTileX: { value: 232 }, uTileY: { value: 132 }, uGlassy: { value: 0 }, ...dir.peel.uniforms,
    };
    const material = GL.mat(THREE, VERT, FRAG, uniforms, { ...Shade.premultiplied(THREE), depthWrite: false });
    const mesh = GL.mesh(THREE, geo, material, 20);

    /* ---- slab bodies and towers ---- */
    const slabbed = items.filter(it => it.kind === 'part' && it.part.kind === 'box' && it.part.w > 36 && it.part.h > 24 && it.role !== 'blob' && it.role !== 'avatar' && !it.el.matches('.hero-bg,main,.sbar,.sbar i,.ii-shadow'));
    const slabGeo = slabGeometry(THREE);
    const mk = (g, n) => ({ pos: GL.inst(THREE, g, 'iPos', 4, n), quat: GL.inst(THREE, g, 'iQuat', 4, n), size: GL.inst(THREE, g, 'iSize', 4, n), tint: GL.inst(THREE, g, 'iTint', 4, n), extra: GL.inst(THREE, g, 'iExtra', 4, n) });
    const sa = mk(slabGeo, slabbed.length);
    slabGeo.instanceCount = slabbed.length;
    const behind = { value: null }, res = { value: new THREE.Vector2() }, view = { value: new THREE.Matrix4() };
    const glassMat = GL.mat(THREE, SLAB_VERT, GLASS_FRAG, { ...shared, uBehind: behind, uRes: res, uView: view }, { ...Shade.premultiplied(THREE), depthWrite: false, side: THREE.FrontSide });
    const slabs = GL.mesh(THREE, slabGeo, glassMat, 10);
    slabbed.forEach(it => {
      const st = it.part.style;
      const tintSrc = st.bg[3] > 0.2 && (st.bg[0] + st.bg[1] + st.bg[2]) < 2.6 ? st.bg : null;
      it.slabTint = tintSrc ? new THREE.Vector3(...tintSrc.slice(0, 3).map(U.lin)) : st.images.length ? tints[1] : tints[0];
      it.radius = Math.min(parseFloat(st.radius[0]) || 0, it.part.h / 2);
      it.thick = U.clamp(it.part.h * 0.12, 8, 34) * (it.tier < 1 ? 0.8 : 1);
    });

    // setbacks: [from, to, width] as fractions of the tower; the pricing cards rise in three tiers
    const LEVELS = {
      3: [[0, 0.6, 1], [0.6, 0.83, 0.74], [0.83, 1, 0.48]],
      2: [[0, 0.76, 1], [0.76, 1, 0.66]],
      1: [[0, 1, 1]],
    };
    const levelsOf = c => LEVELS[c.kind === 'tier' ? 3 : c.kind === 'feature' || c.kind === 'quote' ? 2 : 1];
    const blocks = cards.reduce((n, c) => n + levelsOf(c).length, 0);
    const towerGeo = slabGeometry(THREE);
    const ta = mk(towerGeo, blocks);
    towerGeo.instanceCount = blocks;
    const windows = windowTexture(THREE, model, cards);
    const nearFade = { value: 0 };
    const towerMat = GL.mat(THREE, SLAB_VERT, TOWER_FRAG, { ...shared, uBehind: behind, uRes: res, uView: view, uNear: nearFade, uWindows: { value: windows } }, { ...Shade.premultiplied(THREE), side: THREE.FrontSide });
    const towers = GL.mesh(THREE, towerGeo, towerMat, 5);
    cards.forEach((c, i) => {
      c.tint = c.kind === 'tier' ? [tints[0], tints[1], tints[3]][c.order % 3] : tints[(c.order * 3 + 1) % 7];
      c.rise = (c.kind === 'tier' ? 0.9 : 0) + ((i * 0.37) % 2.2);
    });

    /* ---- frame and source ---- */
    const frameU = { uHalf: { value: new THREE.Vector2(V.w / 2, V.h / 2) }, uAmount: { value: 0 }, uColor: { value: new THREE.Vector3(0.55, 0.62, 1.4) } };
    const frame = GL.mesh(THREE, GL.grid(THREE, 1, 1, false), GL.mat(THREE, `in vec3 position; out vec2 vP;
      void main(){ vP = (position.xy - 0.5) * vec2(${V.w + 180}.0, ${V.h + 180}.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 0.0, 1.0); }`, FRAME_FRAG, frameU, Shade.additive(THREE)), 40);
    const code = codeTexture(THREE);
    const codeU = { uCode: { value: code.texture }, uAmount: { value: 0 }, uTime: shared.uTime, uPage: uniforms.uPage, uSpread: uniforms.uSpread, uCamPos: shared.uCamPos, ...dir.peel.uniforms };
    const underside = GL.mesh(THREE, GL.grid(THREE, 24, 80, false), GL.mat(THREE, `in vec3 position; out vec2 vUv; out vec3 vW, vN; uniform mat4 uPage; uniform float uSpread;
      ${Peel.GLSL}
      void main(){ vUv = vec2(position.x, 1.0 - position.y); vec3 p = vec3((position.x - 0.5) * ${(V.w - 8).toFixed(1)}, mix(-2900.0, ${(V.h / 2 + scroll0).toFixed(1)}, position.y), -165.0 * uSpread - 4.0); vec3 n = vec3(0.0, 0.0, 1.0); if (uPeelOn > 0.5) { n = peelNormal(p.xy); p.z += peelTexel(p.xy); } vW = (uPage * vec4(p, 1.0)).xyz; vN = mat3(uPage) * n; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`, CODE_FRAG, codeU, Shade.premultiplied(THREE)), 25);
    underside.material.depthWrite = false;

    /* ---- poses ---- */
    const v = new THREE.Vector3(), v2 = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const flatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    const sm = U.smoother;

    // a flat or card item's place in the flower
    function bloomPose(it, t, out) {
      if (it.card) {
        const c = it.card, p = c.part;
        const ang = c.inner ? (c.slot / 6) * U.TAU + Math.PI / 6 : (c.slot / 12) * U.TAU;
        const wide = p.w > p.h * 2.5;
        const len = c.inner ? 430 : 640, breadth = c.inner ? 150 : 330;
        const k = len / (wide ? p.w : p.h);
        const kx = breadth / (wide ? p.h : p.w);
        const r = c.inner ? 520 : 820;
        // the offset of this part inside its card, carried along
        const dx = (it.x - (p.x + p.w / 2)), dy = (p.y + p.h / 2) - it.y;
        dir.bloomPoint(r, ang, (c.inner ? 60 : -90), t, out.pos);
        dir.bloomQuat(ang, c.inner ? -0.42 : -0.3, t, out.quat, r);
        if (wide) out.quat.multiply(q3.setFromAxisAngle(Z, Math.PI / 2));
        const sx = wide ? k : kx, sy = wide ? kx : k;
        v2.set(dx * sx, dy * sy, (it === c.item ? 0 : 10)).applyQuaternion(out.quat);
        out.pos.add(v2);
        out.w = it.w * sx; out.h = it.h * sy;
        out.petal = it === c.item ? 1 : 0;
        out.alpha = it === c.item ? 0.84 : 0.2;
        out.tinted = c.inner ? 3 : 2;
        return;
      }
      if (it.role === 'big' || it.role === 'paper') {
        const k = it.role === 'big' ? it.big : 12 + it.i % 12;
        const ring = k % 12, tier = Math.floor(k / 12);
        const ang = (ring / 12) * U.TAU + (tier % 2) * Math.PI / 12 + Math.PI / 12;
        const r = tier === 0 ? 1130 : 760 + tier * 130;
        const len = tier === 0 ? 1060 : 640;
        dir.bloomPoint(r, ang, -330 - tier * 90, t, out.pos);
        dir.bloomQuat(ang, 0.26, t, out.quat, r);
        out.w = len * 0.55; out.h = len;
        out.petal = 1; out.alpha = tier === 0 ? 0.62 : 0.34; out.tinted = 1;
        return;
      }
      if (it.role === 'blob') {
        const ang = it.i * 2.1;
        dir.bloomPoint(260, ang, -760, t, out.pos);
        dir.bloomQuat(ang, 0, t, out.quat, 0);
        out.w = out.h = 3000; out.petal = 0; out.alpha = 0.13; out.tinted = 0;
        return;
      }
      // small boxes: two rings of jewels
      const k = it.small || it.i;
      const ang = (k % 24) / 24 * U.TAU + Math.floor(k / 24) * 0.131;
      const r = 405 + Math.floor(k / 24) * 48;
      dir.bloomPoint(r, ang, 90 - Math.floor(k / 24) * 14, t, out.pos);
      dir.bloomQuat(ang, -0.2, t, out.quat, r);
      const s = Math.min(1.5, 62 / Math.max(it.w, it.h));
      out.w = Math.max(it.w * s, 12); out.h = Math.max(it.h * s, 12);
      out.petal = 0; out.alpha = 0.9; out.tinted = 0;
    }
    const homePose = (it, out) => {
      // the banner is still away when the parts arrive
      out.pos.set(dir.localX(it.x), dir.homeY(it.layer === 2 ? it.y + 124 : it.y), 0);
      out.quat.identity(); out.w = it.w; out.h = it.h; out.petal = 0; out.alpha = 1; out.tinted = 0;
    };
    const mkPose = () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), w: 0, h: 0, petal: 0, alpha: 1, tinted: 0 });
    const P0 = mkPose(), P1 = mkPose(), P2 = mkPose();
    const blend = (a, b, k) => { a.pos.lerp(b.pos, k); a.quat.slerp(b.quat, k); a.w = U.lerp(a.w, b.w, k); a.h = U.lerp(a.h, b.h, k); a.petal = U.lerp(a.petal, b.petal, k); a.alpha = U.lerp(a.alpha, b.alpha, k); if (k > 0.5 && b.tinted) a.tinted = b.tinted; };

    const towerState = cards.map(() => ({ k: 0, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), size: new THREE.Vector3() }));

    function update(t, st) {
      dir.peel.setTime(t);
      uniforms.uPage.value.copy(st.matrix);
      uniforms.uPageN.value.copy(st.normal);
      uniforms.uSpread.value = st.spread;
      uniforms.uRoll.value = st.roll;
      uniforms.uRollFront.value = st.rollFront;
      uniforms.uGlyphSprite.value = (1 - U.smooth(K.tIn + 2.2, K.tIn + 3.2, t));
      uniforms.uRoad.value = st.road * (1 - st.gather);
      nearFade.value = U.smooth(K.gather0 - 0.3, K.gather0 + 0.7, t);
      uniforms.uGlassy.value = Math.min(1, st.spread * 1.2) * (1 - st.road) * (1 - st.home);
      uniforms.uPixT.value = U.clamp((t - (K.tOut + 2.2)) / 4.5, 0, 1.01) * (t < K.home1 - 0.35 ? 1 : 0);
      frameU.uAmount.value = st.frame;
      frame.visible = st.frame > 0.001;
      codeU.uAmount.value = U.smooth(K.tIn + 2.4, K.tIn + 3.8, t) * (1 - U.smooth(K.road0 + 0.6, K.road0 + 2.0, t));
      underside.visible = codeU.uAmount.value > 0.001;

      /* towers */
      let block = 0;
      cards.forEach((c, i) => {
        const T = towerState[i];
        const k = sm(K.tOut + 2.6 + c.rise, K.tOut + 7.4 + c.rise, t);
        const back = sm(K.gather0 + c.rise * 0.3, K.gather0 + 2.2 + c.rise * 0.3, t);
        const it = c.item;
        const [sx, sz, W, H, D] = c.site;
        // where the card lies on the page
        v.set(it.lx, it.ly, it.lz * st.spread).applyMatrix4(st.matrix);
        q.copy(st.quat);
        const yaw = Math.atan2(-sx, 3200) * 0.8;
        q2.setFromAxisAngle(Y, yaw);
        // first the card glides flat to its plot, then the plot grows upward
        const glide = U.smoother(0, 0.42, k), grow = U.clamp((k - 0.42) / 0.58);
        const height = Math.max(14, H * U.easeInOut(grow));
        const rise = glide;
        if (grow <= 0) {
          q3.copy(q2).multiply(flatQ);
          v2.set(sx, Director.GROUND + 7, sz);
          T.pos.copy(v).lerp(v2, glide);
          T.quat.copy(q).slerp(q3, glide);
          T.size.set(U.lerp(c.part.w, W, glide), U.lerp(c.part.h, D, glide), U.lerp(10, 14, glide));
        } else {
          T.pos.set(sx, Director.GROUND + height / 2, sz);
          T.quat.copy(q2);
          T.size.set(W, height, D);
        }
        T.k = k * (1 - back);
        // it folds back down into the petal it came from
        if (back > 0) {
          bloomPose(it, t, P1);
          T.pos.lerp(P1.pos, back); T.quat.slerp(P1.quat, back);
          T.size.lerp(v2.set(P1.w * 0.6, P1.h * 0.7, 20), back);
        }
        const vis = k <= 0.001 || back >= 0.999 ? 0 : Math.min(1, k * 3.5) * (1 - sm(0.55, 1, back));
        const form = U.smoother(0, 1, grow) * (1 - back);
        levelsOf(c).forEach(([a, b, wide], L) => {
          const from = U.lerp(L ? 1 : 0, a, form), to = U.lerp(1, b, form), wk = U.lerp(1, wide, form);
          const h = Math.max(0, to - from) * T.size.y;
          v.set(0, ((from + to) * 0.5 - 0.5) * T.size.y, 0).applyQuaternion(T.quat).add(T.pos);
          const show = h > 2 ? vis : 0;
          ta.pos.array.set([v.x, v.y, v.z, show], block * 4);
          ta.quat.array.set([T.quat.x, T.quat.y, T.quat.z, T.quat.w], block * 4);
          ta.size.array.set([T.size.x * wk, h, T.size.z * wk, Math.min(U.lerp(16, 30, rise), h * 0.3)], block * 4);
          ta.tint.array.set([c.tint.x, c.tint.y, c.tint.z, 1], block * 4);
          ta.extra.array.set([show, (i % 6) / 6, Math.floor(i / 6) / 3, i * 7.3 + L * 3.1], block * 4);
          block++;
        });
      });
      for (const a of Object.values(ta)) a.needsUpdate = true;

      /* sprites */
      for (const it of items) {
        if (it.kind === 'glyph') continue;
        const i = it.i;
        const g = sm(K.gather0 + it.gd, K.gather0 + it.gd + 2.4, t);
        const late = 0.42 + it.hd * 0.4;
        const h = sm(K.home0 + late, K.home0 + late + 1.98, t);
        let w = 0, alpha = 1, petal = 0, arc = 0, glow = 0, tinted = 0;
        const role = it.role;
        // what happens to this part before the flower
        let gone = 0;
        if (role === 'icon') gone = sm(K.tOut + 2.0, K.tOut + 3.2, t);
        else if (role === 'avatar') gone = sm(K.tOut + 1.2, K.tOut + 2.4, t);
        else if (role === 'card') gone = it.card ? sm(K.tOut + 2.6 + it.card.rise, K.tOut + 4.0 + it.card.rise, t) : 0;
        else if (role === 'image') gone = 0;
        else if (role === 'small') gone = sm(K.tOut + 6.0, K.tOut + 9.0, t) * 0.35;
        let free = 0;
        if (role === 'blob') {
          // gradients rise to become the sky's clouds of light
          free = sm(K.tOut + 0.6 + it.gd, K.tOut + 6.5 + it.gd, t);
          const side = it.i % 3;
          P0.pos.set([-6200, 5400, 900][side], [3400, 2600, 5200][side], [-15000, -14000, -17000][side]);
          P0.quat.identity(); P0.w = P0.h = [7600, 6800, 8800][side]; P0.alpha = 0.42; P0.petal = 0; P0.tinted = 0;
        } else {
          P0.pos.set(it.lx, it.ly, it.lz * st.spread).applyMatrix4(st.matrix);
          P0.quat.copy(st.quat); P0.w = it.w; P0.h = it.h; P0.petal = 0; P0.alpha = 1; P0.tinted = 0;
        }
        const flowerless = role === 'icon' || role === 'avatar' || role === 'image';
        if (flowerless) {
          // these return only on the way home, to their own place
          alpha = 1 - gone * (1 - sm(0.92, 1, h));
          if (role === 'image' && t > K.home1 - 0.35) alpha = 1;
          if (h > 0) { homePose(it, P1); blend(P0, P1, h); w = sm(0, 0.35, h); } else w = 0;
        } else {
          alpha = 1 - gone;
          if (g > 0) {
            bloomPose(it, t, P1);
            const from = free > 0 ? free : g;
            if (free > 0) blend(P0, P1, g); else { P0.pos.copy(P1.pos); P0.quat.copy(P1.quat); P0.w = P1.w; P0.h = P1.h; P0.petal = P1.petal; P0.alpha = P1.alpha; P0.tinted = P1.tinted; }
            alpha = U.lerp(alpha, P1.alpha, g);
            w = free > 0 ? 1 : g;
            petal = P1.petal * sm(0.08, 0.72, g);
            tinted = P1.tinted;
            arc = free > 0 ? 0 : 240 * (it.gd - 0.3);
            glow = 0.12 * g;
          } else {
            w = free;
            if (free > 0) alpha = U.lerp(1, P0.alpha, free);
          }
          if (h > 0) {
            homePose(it, P1);
            if (w < 1) { // blend toward home in free space
              blend(P0, P1, h); w = Math.max(w, h);
            } else blend(P0, P1, h);
            w = U.lerp(w, 1, h);
            // still a petal while it travels; paper again only as it lands
            alpha = U.lerp(alpha, it.role === 'blob' ? 1 : Math.min(alpha, 0.3), sm(0, 0.4, h) * (it.role === 'big' || it.role === 'paper' ? 1 : 0));
            alpha = U.lerp(alpha, 1, sm(0.6, 0.97, h));
            petal *= 1 - sm(0.68, 0.98, h);
            glow *= 1 - h;
            arc *= 1 - h;
          }
        }
        // the scrollbar slips away while the page is loose and slides back as it lands
        if (it.layer === 3 || (it.el && it.el.matches('.sbar, .sbar *'))) alpha *= t > K.road0 ? sm(0.82, 1, h) : 1 - 0.85 * st.spread;
        iFree.array[i * 4] = P0.pos.x; iFree.array[i * 4 + 1] = P0.pos.y; iFree.array[i * 4 + 2] = P0.pos.z; iFree.array[i * 4 + 3] = w;
        iQuat.array[i * 4] = P0.quat.x; iQuat.array[i * 4 + 1] = P0.quat.y; iQuat.array[i * 4 + 2] = P0.quat.z; iQuat.array[i * 4 + 3] = P0.quat.w;
        iFreeSize.array[i * 4] = P0.w; iFreeSize.array[i * 4 + 1] = P0.h; iFreeSize.array[i * 4 + 2] = arc; iFreeSize.array[i * 4 + 3] = alpha;
        iFx.array[i * 4 + 1] = petal; iFx.array[i * 4 + 2] = glow; iFx.array[i * 4 + 3] = tinted;
        it.pose = it.pose || { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
      }
      iFree.needsUpdate = iQuat.needsUpdate = iFreeSize.needsUpdate = iFx.needsUpdate = true;

      /* glass bodies follow the sprites that own them */
      slabbed.forEach((it, k) => {
        const i = it.i;
        const w = iFree.array[i * 4 + 3];
        const lift = dir.peel.height(it.lx, it.ly, t);
        v.set(it.lx, it.ly, it.lz * st.spread - it.thick * 0.5 - 0.6 + lift).applyMatrix4(st.matrix);
        q.copy(st.quat);
        let W = it.part.w, H = it.part.h, stiff = 1;
        if (t > dir.peel.from && t < dir.peel.to) {
          q.multiply(q2.setFromUnitVectors(Z, dir.peel.normal(it.lx, it.ly, t, v2)));
          // how far the bent sheet stands away from the flat box, at its corners
          let gap = 0;
          for (const [cx, cy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
            const flat = lift - (v2.x * cx * W + v2.y * cy * H) / v2.z;
            gap = Math.max(gap, Math.abs(dir.peel.height(it.lx + cx * W, it.ly + cy * H, t) - flat));
          }
          stiff = 1 - U.smooth(18, 70, gap);
        }
        if (w > 0) {
          q2.set(iQuat.array[i * 4], iQuat.array[i * 4 + 1], iQuat.array[i * 4 + 2], iQuat.array[i * 4 + 3]);
          v2.set(0, 0, -it.thick * 0.5 - 1).applyQuaternion(q2);
          v2.x += iFree.array[i * 4]; v2.y += iFree.array[i * 4 + 1]; v2.z += iFree.array[i * 4 + 2];
          v.lerp(v2, w); q.slerp(q2, w);
          W = U.lerp(W, iFreeSize.array[i * 4] * it.part.w / it.w, w); H = U.lerp(H, iFreeSize.array[i * 4 + 1] * it.part.h / it.h, w);
        }
        const petal = iFx.array[i * 4 + 1];
        let alpha = Math.min(1, iFreeSize.array[i * 4 + 3]) * (1 - petal) * stiff;
        if (it.role === 'big') alpha *= 1 - st.road * 0.75;
        // rolled parts have no stiff body
        if (it.layer === 0 && st.roll > 0 && it.y + it.h / 2 > st.rollFront) alpha *= 1 - st.roll;
        sa.pos.array.set([v.x, v.y, v.z, alpha], k * 4);
        sa.quat.array.set([q.x, q.y, q.z, q.w], k * 4);
        sa.size.array.set([W, H, it.thick * (0.15 + 0.85 * st.spread + st.gather), it.radius * (W / it.part.w)], k * 4);
        sa.tint.array.set([it.slabTint.x, it.slabTint.y, it.slabTint.z, 0.16 + 0.25 * st.road + 0.4 * st.gather], k * 4);
        sa.extra.array.set([alpha, 0, 0, 0], k * 4);
      });
      for (const a of Object.values(sa)) a.needsUpdate = true;
    }

    // tower footprints for the water's shadows
    const footprints = uTowers => {
      cards.forEach((c, i) => {
        const T = towerState[i];
        if (i < 20) uTowers[i].set(T.pos.x, T.pos.z, T.k > 0.2 ? c.site[2] * T.k : 0, T.size.y * 0.5);
      });
    };

    return { sprites: mesh, slabs, towers, frame, underside, update, footprints, items, cards, cardByEl, uniforms, behind, res, view, code, tints };
  }
  return { create, slabGeometry, codeTexture, tierZ };
})();
