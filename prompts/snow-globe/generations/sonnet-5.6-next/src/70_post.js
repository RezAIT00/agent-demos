// ═══════════════════════════════════════════════════════════════════════════
//  Render pipeline:  room → depth of field → bokeh → base (sharp) → interior
//  (refraction-warped) → glass composite → bloom → grade
// ═══════════════════════════════════════════════════════════════════════════
const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
fsGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function fsPass(frag, uniforms, extra = {}) {
  const mat = new THREE.ShaderMaterial(Object.assign({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false }, extra));
  const mesh = new THREE.Mesh(fsGeo, mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  return {
    u: uniforms, mat,
    render(renderer, target) { renderer.setRenderTarget(target); renderer.render(scene, fsCam); },
  };
}

const GLSL_DEPTH = /* glsl */`
uniform float uNear, uFar, uFocus, uCocK, uCocMax;
float viewDist(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
float cocOf(float z) { float c = (1.0 - uFocus / z) * uCocK; return clamp(c, -uCocMax * 0.8, uCocMax); }
`;

class Pipeline {
  constructor(renderer) {
    this.r = renderer;
    this.cubeRT = new THREE.WebGLCubeRenderTarget(384, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cubeCam = new THREE.CubeCamera(0.12, 90, this.cubeRT);
    this.w = 0; this.h = 0;
    const dofU = () => ({ uNear: { value: 0.5 }, uFar: { value: 90 }, uFocus: { value: 12 }, uCocK: { value: 50 }, uCocMax: { value: 22 } });

    this.prefilter = fsPass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform vec2 uTexel; ${GLSL_DEPTH}
      void main() {
        vec3 c = vec3(0.0); float coc = 1e5, wsum = 0.0;
        for (int i = 0; i < 4; i++) {
          vec2 o = vec2(float(i & 1) - 0.5, float(i / 2) - 0.5) * uTexel;
          vec3 s = texture2D(tColor, vUv + o).rgb;
          float w = 1.0 / (1.0 + 0.08 * max(s.r, max(s.g, s.b)));
          c += s * w; wsum += w;
          coc = min(coc, cocOf(viewDist(texture2D(tDepth, vUv + o).x)));
        }
        gl_FragColor = vec4(c / wsum, coc);
      }`, Object.assign({ tColor: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() } }, dofU()));

    this.gather = fsPass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tHalf; uniform vec2 uTexel; uniform float uMaxR, uStep;
      void main() {
        vec4 c0 = texture2D(tHalf, vUv);
        float cs = abs(c0.a) * 0.5;
        vec3 col = c0.rgb; float tot = 1.0;
        float radius = uStep;
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float ang = jit * 6.2831853;
        for (int i = 0; i < 400; i++) {
          if (radius >= uMaxR) break;
          vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uTexel * radius;
          vec4 s = texture2D(tHalf, tc);
          float ss = abs(s.a) * 0.5;
          if (s.a > c0.a) ss = clamp(ss, 0.0, cs * 2.0);
          float m = smoothstep(radius - 0.6, radius + 0.6, ss);
          col += mix(col / tot, s.rgb, m);
          tot += 1.0;
          radius += uStep / radius;
          ang += 2.39996323;
        }
        gl_FragColor = vec4(col / tot, c0.a);
      }`, { tHalf: { value: null }, uTexel: { value: new THREE.Vector2() }, uMaxR: { value: 14 }, uStep: { value: 0.8 } });

    this.tent = fsPass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      void main() {
        vec4 c = texture2D(tSrc, vUv);
        float k = clamp(abs(c.a) * 0.12, 0.0, 1.0);
        vec3 s = c.rgb * 4.0;
        s += texture2D(tSrc, vUv + uTexel * vec2(1.1, 0.0) * k).rgb * 2.0 + texture2D(tSrc, vUv - uTexel * vec2(1.1, 0.0) * k).rgb * 2.0;
        s += texture2D(tSrc, vUv + uTexel * vec2(0.0, 1.1) * k).rgb * 2.0 + texture2D(tSrc, vUv - uTexel * vec2(0.0, 1.1) * k).rgb * 2.0;
        s += texture2D(tSrc, vUv + uTexel * k).rgb + texture2D(tSrc, vUv - uTexel * k).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0) * k).rgb + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0) * k).rgb;
        gl_FragColor = vec4(s / 16.0, c.a);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });

    this.dofMix = fsPass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tColor, tDepth, tBlur; ${GLSL_DEPTH}
      void main() {
        vec3 sharp = texture2D(tColor, vUv).rgb;
        vec4 blur = texture2D(tBlur, vUv);
        float coc = abs(cocOf(viewDist(texture2D(tDepth, vUv).x)));
        float m = smoothstep(0.7, 3.0, max(coc, min(-blur.a, coc + 3.0)));
        gl_FragColor = vec4(mix(sharp, blur.rgb, m), 1.0);
      }`, Object.assign({ tColor: { value: null }, tDepth: { value: null }, tBlur: { value: null } }, dofU()));

    this.buildBokeh();
    this.buildGlass();

    this.bloomDown = fsPass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh;
      vec3 s(vec2 o) { return min(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(40.0)); }
      vec3 soft(vec3 c) {
        if (uThresh <= 0.0) return c;
        float l = max(c.r, max(c.g, c.b));
        float knee = uThresh * 0.6;
        float q = clamp(l - uThresh + knee, 0.0, 2.0 * knee);
        q = q * q / (4.0 * knee + 1e-4);
        return c * max(q, l - uThresh) / max(l, 1e-4);
      }
      void main() {
        vec3 a = s(vec2(-2,-2)), b = s(vec2(0,-2)), c = s(vec2(2,-2)), d = s(vec2(-2,0)), e = s(vec2(0,0)), f = s(vec2(2,0)), g = s(vec2(-2,2)), h = s(vec2(0,2)), i = s(vec2(2,2));
        vec3 j = s(vec2(-1,-1)), k = s(vec2(1,-1)), l = s(vec2(-1,1)), m = s(vec2(1,1));
        vec3 col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
        gl_FragColor = vec4(soft(col), 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 0 } });

    this.bloomUp = fsPass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uW;
      void main() {
        vec3 s = texture2D(tSrc, vUv).rgb * 4.0;
        s += (texture2D(tSrc, vUv + uTexel * vec2(1,0)).rgb + texture2D(tSrc, vUv - uTexel * vec2(1,0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0,1)).rgb + texture2D(tSrc, vUv - uTexel * vec2(0,1)).rgb) * 2.0;
        s += texture2D(tSrc, vUv + uTexel).rgb + texture2D(tSrc, vUv - uTexel).rgb + texture2D(tSrc, vUv + uTexel * vec2(1,-1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(-1,1)).rgb;
        gl_FragColor = vec4(s / 16.0 * uW, 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uW: { value: 1 } },
    { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });

    this.final = fsPass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tSrc, tBloom; uniform vec2 uOut, uSrcTexel; uniform float uFrame, uExposure, uBloom, uSS;
      const mat3 ACES_IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 ACES_OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 c) { return clamp(ACES_OUT * rrt(ACES_IN * (c / 0.6)), 0.0, 1.0); }
      float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      vec3 fetch(vec2 uv) {
        vec3 result = texture2D(tSrc, uv).rgb;
        if (uSS > 1.01) {
        // box-filter the supersampled buffer, tone-aware so bright edges stay smooth
        vec2 o = uSrcTexel * (uSS - 1.0) * 0.5;
        vec3 sum = vec3(0.0); float ws = 0.0;
        for (int i = 0; i < 4; i++) {
          vec3 s = texture2D(tSrc, uv + o * vec2(float(i & 1) * 2.0 - 1.0, float(i / 2) * 2.0 - 1.0)).rgb;
          float w = 1.0 / (1.0 + 0.22 * dot(s, vec3(0.2126, 0.7152, 0.0722)));
          sum += s * w; ws += w;
        }
        result = sum / ws;
        }
        return result;
      }
      void main() {
        vec3 c = fetch(vUv);
        // a whisper of lateral chromatic aberration toward the corners
        vec2 d = vUv - 0.5;
        float edge = dot(d, d);
        c.r = mix(c.r, fetch(vUv - d * 0.0022 * edge).r, 0.8);
        c.b = mix(c.b, fetch(vUv + d * 0.0022 * edge).b, 0.8);
        vec3 bl = texture2D(tBloom, vUv).rgb;
        c += bl * uBloom;
        c = aces(c * uExposure);
        // grade: cool deep shadows, warm highlights, gentle contrast
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c += vec3(-0.002, 0.003, 0.014) * (1.0 - smoothstep(0.0, 0.42, l));
        c *= mix(vec3(1.0), vec3(1.035, 1.0, 0.95), smoothstep(0.35, 0.95, l));
        c = clamp(c, 0.0, 1.0);
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
        l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = clamp(mix(vec3(l), c, 1.07), 0.0, 1.0);
        // vignette
        vec2 q = d * vec2(min(uOut.x / uOut.y, 1.0) * 1.28, 1.0);
        c *= 1.0 - 0.38 * smoothstep(0.28, 0.72, length(q));
        // linear → sRGB
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        // film grain, seeded by the frame number only
        vec2 px = floor(vUv * uOut);
        float g = hash(vec3(px, mod(uFrame, 1009.0))) + hash(vec3(px.yx + 17.0, mod(uFrame, 997.0) + 3.0)) - 1.0;
        c += g * (0.021 - 0.011 * smoothstep(0.3, 0.9, l));
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`, { tSrc: { value: null }, tBloom: { value: null }, uOut: { value: new THREE.Vector2() }, uSrcTexel: { value: new THREE.Vector2() }, uFrame: { value: 0 }, uExposure: { value: 1.0 }, uBloom: { value: 0.11 }, uSS: { value: 1 } });
  }

  buildBokeh() {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.bkMax = 2600;
    this.bkP = new THREE.InstancedBufferAttribute(new Float32Array(this.bkMax * 4), 4);
    this.bkC = new THREE.InstancedBufferAttribute(new Float32Array(this.bkMax * 4), 4);
    this.bkP.setUsage(THREE.DynamicDrawUsage); this.bkC.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iP', this.bkP); geo.setAttribute('iC', this.bkC);
    this.bkU = { tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 0.5 }, uFar: { value: 90 }, uFocus: { value: 12 }, uCocK: { value: 50 }, uCocMax: { value: 22 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.bkU, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 iP; attribute vec4 iC; uniform vec2 uRes; ${GLSL_DEPTH}
        varying vec2 vQ; varying vec3 vC; varying float vZ; varying vec2 vSeed; varying float vR;
        void main() {
          vec4 mv = viewMatrix * vec4(iP.xyz, 1.0);
          float z = -mv.z;
          vec4 clip = projectionMatrix * mv;
          float proj = iP.w * projectionMatrix[1][1] * 0.5 * uRes.y / z;
          float coc = abs(cocOf(z)) * 0.92;
          float R = max(max(coc, proj), 1.3);
          float k = clamp(max(proj, 1.6) / R, 0.0, 1.0);
          vC = iC.rgb * pow(k, iC.w);
          vQ = position.xy; vZ = z; vR = R;
          vSeed = clip.xy / clip.w;
          clip.xy += position.xy * (R + 1.0) * 2.0 / uRes * clip.w;
          vQ *= (R + 1.0) / R;
          if (z < 0.6) clip = vec4(2.0, 2.0, 2.0, 1.0);
          gl_Position = clip;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tDepth; uniform vec2 uRes; ${GLSL_DEPTH}
        varying vec2 vQ; varying vec3 vC; varying float vZ; varying vec2 vSeed; varying float vR;
        void main() {
          // slightly rounded nine-bladed aperture with "cat's eye" clipping toward the corners
          float a = atan(vQ.y, vQ.x);
          float poly = 1.0 + 0.016 * cos(a * 9.0);
          float d = length(vQ) * poly;
          float eye = length(vQ + vSeed * vec2(0.28, 0.2));
          float soft = clamp(1.4 / vR, 0.04, 0.5);
          float disc = smoothstep(1.0, 1.0 - soft, d) * smoothstep(1.16, 1.16 - soft * 1.6, eye);
          if (disc <= 0.001) discard;
          float rim = 0.84 + 0.38 * smoothstep(0.55, 0.93, d) + 0.05 * sin(d * 17.0);
          float sceneZ = viewDist(texture2D(tDepth, gl_FragCoord.xy / uRes).x);
          float vis = smoothstep(vZ - 0.45, vZ - 0.08, sceneZ);
          gl_FragColor = vec4(vC * disc * rim * vis, 1.0);
        }`,
    });
    this.bkMesh = new THREE.Mesh(geo, mat);
    this.bkMesh.frustumCulled = false;
    this.bkScene = new THREE.Scene(); this.bkScene.add(this.bkMesh);
  }

  updateBokeh(t, outSnow, flick) {
    const P = this.bkP.array, C = this.bkC.array;
    let n = 0;
    for (const b of BOKEH) {
      const tw = 1 - b.tw * 0.5 + b.tw * Math.sin(t * b.rate + b.phase) * 0.7 + b.tw * 0.3 * Math.sin(t * b.rate * 2.31 + b.phase * 1.7);
      P[n * 4] = b.p.x; P[n * 4 + 1] = b.p.y; P[n * 4 + 2] = b.p.z; P[n * 4 + 3] = b.size;
      C[n * 4] = b.color.r * tw; C[n * 4 + 1] = b.color.g * tw; C[n * 4 + 2] = b.color.b * tw; C[n * 4 + 3] = 0.78;
      n++;
    }
    for (const f of outSnow) {
      if (n >= this.bkMax) break;
      let y = (f.y - t * f.v) % 15; if (y < 0) y += 15;
      P[n * 4] = f.x + Math.sin(t * f.f + f.p) * f.a - 0.07 * t * (f.v - 0.4); P[n * 4 + 1] = y - 5.0; P[n * 4 + 2] = f.z + Math.cos(t * f.f * 0.7 + f.p) * f.a * 0.5; P[n * 4 + 3] = f.s;
      const tw = f.b * (0.75 + 0.25 * Math.sin(t * 3.1 + f.p * 3));
      C[n * 4] = 0.30 * tw; C[n * 4 + 1] = 0.42 * tw; C[n * 4 + 2] = 0.70 * tw; C[n * 4 + 3] = 1.08;
      n++;
    }
    this.bkMesh.geometry.instanceCount = n;
    this.bkP.needsUpdate = this.bkC.needsUpdate = true;
  }

  buildGlass() {
    this.glass = fsPass(/* glsl */`
      varying vec2 vUv;
      uniform sampler2D tBg, tBase, tBaseDepth, tInt; uniform samplerCube tCube;
      uniform mat4 uInvProj, uCamMat; uniform vec3 uCam, uCtr, uFwd, uFlame; uniform mat3 uInvRot;
      uniform float uPix, uNear, uFar, uFire, uCandle, uTime;
      float viewDist(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }

      // parallax-corrected room lookup: window wall and sill as proxy planes
      vec3 roomDir(vec3 o, vec3 d) {
        float t = 1e4;
        if (d.z < -0.02) t = min(t, (${WIN_Z.toFixed(3)} - o.z) / d.z);
        if (d.y < -0.02 && o.y > ${SILL.toFixed(3)}) { float ts = (${SILL.toFixed(3)} - o.y) / d.y; vec3 h = o + d * ts; if (h.z > ${WIN_Z.toFixed(3)} && h.z < 2.1 && abs(h.x) < 5.0) t = min(t, ts); }
        if (t > 9000.0 || t < 0.0) return d;
        return mix(normalize(o + d * t - uCtr), d, smoothstep(6.0, 22.0, t));
      }
      vec3 room(vec3 o, vec3 d, float lod) { return min(textureLod(tCube, roomDir(o, d), lod).rgb, vec3(14.0)); }

      float panel(vec3 d, vec3 c, vec2 half_, float soft, out vec2 q) {
        c = normalize(c);
        vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), c)), u = cross(c, r);
        float z = dot(d, c);
        q = vec2(dot(d, r), dot(d, u)) / max(z, 0.05);
        if (z < 0.1) return 0.0;
        vec2 e = abs(q) - half_;
        float rd = length(max(e + 0.035, 0.0)) + min(max(e.x, e.y) + 0.035, 0.0) - 0.035;
        return 1.0 - smoothstep(-soft, soft, rd);
      }
      // what the polished sphere sees on the side of the room behind the camera
      vec3 studio(vec3 d) {
        vec2 q;
        vec3 c = vec3(0.0);
        // a tall moonlit window up and to the left: the signature reflection of a glass ball
        float p = panel(d, vec3(-0.87, 0.62, 0.02), vec2(0.20, 0.30), 0.016, q);
        if (p > 0.0) {
          float mull = smoothstep(0.007, 0.016, abs(q.x)) * smoothstep(0.007, 0.016, abs(q.y - 0.07)) * smoothstep(0.007, 0.016, abs(q.y + 0.10));
          float grad = 0.30 + 1.0 * smoothstep(-0.28, 0.28, q.y);
          c += mix(vec3(0.78, 0.66, 0.62), vec3(0.52, 0.72, 1.16), smoothstep(-0.2, 0.2, q.y)) * p * mull * grad * 2.15;
        }
        // a thin warm strip from a lamp up and to the right
        p = panel(d, vec3(0.86, 0.44, 0.24), vec2(0.022, 0.215), 0.022, q);
        c += vec3(1.0, 0.72, 0.45) * p * 1.35;
        // soft sheen low on the right
        p = panel(d, vec3(0.62, -0.30, 0.72), vec2(0.015, 0.10), 0.05, q);
        c += vec3(0.65, 0.72, 0.95) * p * 0.45;
        // the fireplace, off to the left, flickering
        float fa = distance(d, normalize(vec3(-0.93, -0.16, 0.34)));
        float lick = 0.75 + 0.25 * sin(d.y * 38.0 - uTime * 9.0 + sin(d.z * 23.0 + uTime * 4.0) * 2.0);
        c += vec3(1.0, 0.42, 0.10) * exp(-fa * fa / 0.016) * 6.0 * uFire * lick;
        c += vec3(1.0, 0.36, 0.10) * exp(-fa * fa / 0.09) * 0.30 * uFire;
        // pinpoint fairy lights hung somewhere behind the photographer
        for (int i = 0; i < 9; i++) {
          float fi = float(i);
          vec3 ld = normalize(vec3(-0.75 + fi * 0.185, 0.30 - 0.13 * sin(fi * 0.80) - 0.62 * step(5.5, fi), 0.62));
          float tw = 0.7 + 0.3 * sin(uTime * (1.7 + 0.31 * fi) + fi * 2.1);
          c += vec3(1.0, 0.66, 0.30) * pow(max(dot(d, ld), 0.0), 26000.0) * 9.0 * tw;
        }
        return c;
      }
      vec3 envReflect(vec3 o, vec3 d) {
        vec3 c = room(o, d, 0.6) * 1.15 + studio(d);
        // crisp elongated glint of the real candle flame
        vec3 w = uFlame - o;
        float along = dot(w, d);
        if (along > 0.0) {
          vec3 off = w - d * along;
          off.y *= 0.42;
          float m = dot(off, off);
          c += vec3(1.0, 0.62, 0.24) * (exp(-m / 0.0042) * 34.0 + exp(-m / 0.045) * 1.4) * uCandle;
        }
        return c;
      }

      void main() {
        vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        vec3 rd = normalize((uCamMat * vec4(vp.xyz / vp.w, 0.0)).xyz);
        vec3 bg = texture2D(tBg, vUv).rgb;
        vec4 base = texture2D(tBase, vUv);
        vec3 plain = base.rgb + bg * (1.0 - base.a);
        vec3 oc = uCam - uCtr;
        float tca = -dot(oc, rd);
        float imp = sqrt(max(dot(oc, oc) - tca * tca, 0.0));
        float pix = tca * uPix;
        float cov = clamp((1.0 - imp) / pix + 0.5, 0.0, 1.0);
        if (cov <= 0.0) {
          // a faint breath of light just outside the rim
          gl_FragColor = vec4(plain, 1.0);
          return;
        }
        float impC = min(imp, 0.99995);
        float t0 = tca - sqrt(max(1.0 - impC * impC, 0.0));
        vec3 S = uCam + rd * t0;
        vec3 N = normalize(S - uCtr);
        vec3 Sl = uInvRot * (S - uCtr);
        if (Sl.y < -0.668) { gl_FragColor = vec4(plain, 1.0); return; }
        float cosi = clamp(dot(-rd, N), 0.0, 1.0);
        float F = 0.040 + 0.96 * pow(1.0 - cosi, 5.0);

        // refract into the water, out of the far side
        vec3 T1 = refract(rd, N, 1.0 / 1.333);
        float chord = max(-2.0 * dot(S - uCtr, T1), 0.0);
        vec3 E = S + T1 * chord;
        vec3 NE = normalize(E - uCtr);
        vec3 T2 = refract(T1, -NE, 1.333);
        if (dot(T2, T2) < 0.5) T2 = reflect(T1, -NE);
        // a slight dispersion in the lensed background
        float lod = 2.1 + 1.8 * smoothstep(0.86, 1.0, imp);
        vec3 behind = room(E, T2, lod);
        behind.r = room(E, normalize(T2 + NE * 0.006), lod).r;
        behind.b = room(E, normalize(T2 - NE * 0.006), lod).b;
        // the lensed room is held back and cooled a touch so the village reads against it
        behind = min(behind, vec3(5.0)) * vec3(0.56, 0.66, 0.84) * (0.62 + 0.38 * smoothstep(0.1, 0.8, imp));
        behind += vec3(0.0035, 0.0070, 0.0165);
        vec4 inner = texture2D(tInt, vUv);
        vec3 thru = inner.rgb + behind * clamp(1.0 - inner.a, 0.0, 1.0);
        thru *= exp(-chord * vec3(0.050, 0.024, 0.012));

        // limb: grazing light is lost in the thick shell, then a bright line returns it
        float limb = smoothstep(0.925, 0.992, imp);
        thru *= 1.0 - 0.26 * limb;

        vec3 R = reflect(rd, N);
        vec3 refl = envReflect(S, R);
        // second-surface reflection: a fainter, inverted ghost of the room inside the far wall
        vec3 R2 = reflect(T1, -NE);
        vec3 E2 = E + R2 * max(-2.0 * dot(E - uCtr, R2), 0.0);
        vec3 N2 = normalize(E2 - uCtr);
        vec3 X2 = refract(R2, -N2, 1.333);
        if (dot(X2, X2) < 0.5) X2 = R2;
        vec3 ghost = (studio(X2) * 0.9 + room(E2, X2, 1.5) * 0.5) * (0.030 + 0.12 * smoothstep(0.75, 0.98, imp));

        vec3 col = thru * (1.0 - F) + refl * (F * 1.05 + 0.014) + ghost * (1.0 - 0.45 * inner.a);
        // inner surface of the glass shell: a hair-thin bright circle with a dark gap outside it
        vec3 rimEnv = room(S, normalize(R + N * 0.35), 3.0) + studio(R) * 0.35;
        float ring = exp(-pow((imp - 0.957) / 0.0042, 2.0));
        float gap = exp(-pow((imp - 0.973) / 0.008, 2.0));
        float lit = 0.35 + 0.65 * smoothstep(-0.5, 0.9, dot(N, normalize(vec3(-0.5, 0.65, 0.35))));
        col *= 1.0 - 0.22 * gap;
        col += (vec3(0.055, 0.085, 0.16) + rimEnv * 0.20) * ring * lit;
        float edge = exp(-pow((imp - 0.9945) / 0.0034, 2.0));
        float warmSide = smoothstep(0.2, 1.0, dot(N, normalize(vec3(0.9, -0.25, 0.1))));
        float coolSide = smoothstep(0.0, 1.0, dot(N, normalize(vec3(-0.35, 0.9, -0.2))));
        col += (vec3(0.045, 0.07, 0.13) + rimEnv * 0.30 + vec3(0.9, 0.46, 0.16) * warmSide * 0.55 * uCandle + vec3(0.3, 0.48, 0.9) * coolSide * 0.35) * edge;
        // focused crescent along the lower inside edge, as a ball lens gathers the lamp light
        float cres = exp(-pow((imp - 0.905) / 0.035, 2.0)) * pow(max(dot(N, normalize(vec3(-0.55, -0.72, 0.42))), 0.0), 14.0);
        col += vec3(1.0, 0.80, 0.55) * cres * 0.15;

        bool baseFront = base.a > 0.001 && viewDist(texture2D(tBaseDepth, vUv).x) / dot(rd, uFwd) < t0 + 0.012;
        vec3 outc;
        if (baseFront) outc = base.rgb + (1.0 - base.a) * mix(bg, col, cov);
        else outc = mix(plain, col, cov);
        gl_FragColor = vec4(outc, 1.0);
      }`, {
      tBg: { value: null }, tBase: { value: null }, tBaseDepth: { value: null }, tInt: { value: null }, tCube: { value: this.cubeRT.texture },
      uInvProj: { value: new THREE.Matrix4() }, uCamMat: { value: new THREE.Matrix4() }, uCam: { value: V3() }, uCtr: { value: V3() }, uFwd: { value: V3() }, uFlame: { value: FLAME.clone() }, uInvRot: { value: new THREE.Matrix3() },
      uPix: { value: 0.001 }, uNear: { value: 0.5 }, uFar: { value: 90 }, uFire: { value: 1 }, uCandle: { value: 1 }, uTime: { value: 0 },
    });
  }

  // exact = deterministic rendering: NVIDIA's 4x-multisampled half-float blending can differ by an
  // ulp from run to run, 2x does not, so passes that blend use 2x there (on top of supersampling)
  setSize(outW, outH, ss, exact = false) {
    const w = Math.max(4, Math.round(outW * ss)), h = Math.max(4, Math.round(outH * ss));
    if (w === this.w && h === this.h && outW === this.outW && exact === this.exact) return;
    this.dispose();
    this.w = w; this.h = h; this.outW = outW; this.outH = outH; this.ss = w / outW; this.exact = exact;
    const rt = (W, H, opts = {}) => new THREE.WebGLRenderTarget(W, H, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, opts));
    const msaa = (clearDepth, samples) => {
      const t = rt(w, h, { depthBuffer: true, samples });
      if (clearDepth) { t.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); }
      return t;
    };
    this.roomRT = msaa(true, exact ? 0 : 4);   // defocused anyway; supersampling covers the edges
    this.baseRT = msaa(true, 4);               // opaque only
    this.intRT = msaa(false, exact ? 2 : 4);
    const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1);
    this.halfA = rt(hw, hh); this.halfB = rt(hw, hh); this.halfC = rt(hw, hh);
    this.dofRT = rt(w, h);
    this.compRT = rt(w, h);
    this.bloom = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 7 && bw > 4 && bh > 4; i++) { this.bloom.push(rt(bw, bh)); bw >>= 1; bh >>= 1; }
  }
  dispose() {
    for (const k of ['roomRT', 'baseRT', 'intRT', 'halfA', 'halfB', 'halfC', 'dofRT', 'compRT']) if (this[k]) { this[k].depthTexture?.dispose(); this[k].dispose(); this[k] = null; }
    for (const b of this.bloom || []) b.dispose();
    this.bloom = [];
  }

  render(f) {
    const r = this.r, cam = f.camera;
    const w = this.w, h = this.h;
    // room environment as seen from the globe (drives reflections and the ball-lens background)
    const lite = !!f.live;
    const tick = (this.tick = (this.tick || 0) + 1);
    const refreshRoom = !lite || tick % 4 === 1;
    r.shadowMap.needsUpdate = refreshRoom;
    this.cubeCam.position.copy(f.center);
    if (refreshRoom) {
      if (f.lens) f.lens.visible = true;
      this.cubeCam.update(r, f.roomScene);
      if (f.lens) f.lens.visible = false;
    }

    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.roomRT); r.clear(); r.render(f.roomScene, cam);

    // depth of field
    const cocScale = this.outH / 1920 * this.ss;
    for (const u of [this.prefilter.u, this.dofMix.u, this.bkU]) {
      u.uNear.value = cam.near; u.uFar.value = cam.far; u.uFocus.value = f.focus;
      u.uCocK.value = 50 * cocScale; u.uCocMax.value = 23 * cocScale;
    }
    this.prefilter.u.tColor.value = this.roomRT.texture; this.prefilter.u.tDepth.value = this.roomRT.depthTexture;
    this.prefilter.u.uTexel.value.set(1 / w, 1 / h);
    this.prefilter.render(r, this.halfA);
    this.gather.u.tHalf.value = this.halfA.texture; this.gather.u.uTexel.value.set(1 / this.halfA.width, 1 / this.halfA.height);
    const maxR = 23 * cocScale * 0.5;
    this.gather.u.uMaxR.value = maxR; this.gather.u.uStep.value = Math.max(0.5, (maxR * maxR) / (lite ? 110 : 420));
    this.gather.render(r, this.halfB);
    this.tent.u.tSrc.value = this.halfB.texture; this.tent.u.uTexel.value.copy(this.gather.u.uTexel.value);
    this.tent.render(r, this.halfC);
    this.dofMix.u.tColor.value = this.roomRT.texture; this.dofMix.u.tDepth.value = this.roomRT.depthTexture; this.dofMix.u.tBlur.value = this.halfC.texture;
    this.dofMix.render(r, this.dofRT);

    // frost on the panes, then the bokeh discs
    FROST_U.tDepth.value = this.roomRT.depthTexture; FROST_U.uRes.value.set(w, h); FROST_U.uNear.value = cam.near; FROST_U.uFar.value = cam.far;
    FROST_U.uBias.value = 0.55 + Math.log2(Math.max(1, this.ss)) * 0.5; FROST_U.uGlow.value = f.flick.fire;
    r.autoClear = false; r.setRenderTarget(this.dofRT); r.render(f.frostScene, cam); r.autoClear = true;
    this.updateBokeh(f.t, f.outSnow, f.flick);
    this.bkU.tDepth.value = this.roomRT.depthTexture; this.bkU.uRes.value.set(w, h);
    r.autoClear = false;
    r.setRenderTarget(this.dofRT); r.render(this.bkScene, cam);
    r.autoClear = true;

    r.shadowMap.needsUpdate = false;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.baseRT); r.clear(); r.render(f.baseScene, cam);
    r.shadowMap.needsUpdate = true;
    r.setRenderTarget(this.intRT); r.clear(); r.render(f.interiorScene, cam);

    const G = this.glass.u;
    G.tBg.value = this.dofRT.texture; G.tBase.value = this.baseRT.texture; G.tBaseDepth.value = this.baseRT.depthTexture; G.tInt.value = this.intRT.texture;
    G.uInvProj.value.copy(cam.projectionMatrixInverse); G.uCamMat.value.copy(cam.matrixWorld);
    G.uCam.value.copy(cam.position); G.uCtr.value.copy(f.center);
    cam.getWorldDirection(G.uFwd.value);
    G.uInvRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(f.quat.clone().invert()));
    G.uPix.value = 2 * Math.tan((cam.fov * PI) / 360) / h;
    G.uNear.value = cam.near; G.uFar.value = cam.far;
    G.uFire.value = f.flick.fire; G.uCandle.value = f.flick.candle; G.uTime.value = f.t;
    this.glass.render(r, this.compRT);

    // bloom
    let src = this.compRT;
    for (let i = 0; i < this.bloom.length; i++) {
      this.bloomDown.u.tSrc.value = src.texture;
      this.bloomDown.u.uTexel.value.set(1 / src.width, 1 / src.height);
      this.bloomDown.u.uThresh.value = i === 0 ? 1.15 : 0;
      this.bloomDown.render(r, this.bloom[i]);
      src = this.bloom[i];
    }
    r.autoClear = false;
    for (let i = this.bloom.length - 1; i > 0; i--) {
      const s = this.bloom[i];
      this.bloomUp.u.tSrc.value = s.texture;
      this.bloomUp.u.uTexel.value.set(1 / s.width, 1 / s.height);
      this.bloomUp.u.uW.value = 0.82;
      this.bloomUp.render(r, this.bloom[i - 1]);
    }
    r.autoClear = true;

    const F = this.final.u;
    F.tSrc.value = this.compRT.texture; F.tBloom.value = this.bloom[0].texture;
    F.uOut.value.set(this.outW, this.outH); F.uSrcTexel.value.set(1 / w, 1 / h); F.uSS.value = this.ss;
    F.uFrame.value = Math.round(f.t * 60);
    this.final.render(r, null);
  }
}
