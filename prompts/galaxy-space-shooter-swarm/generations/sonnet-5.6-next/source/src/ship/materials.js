// WP-E materials & shaders: hull (physical + patches), emissive strips, glass, plasma/RCS/glow, hex shield, nav lights.
// All shader maths is view-space / ship-local (camera-relative safe). Time comes from our own uniform (deterministic via model.update(dt)).
import * as THREE from 'three';

const NOISE3 = /* glsl */ `
float h31(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm3(vec3 p){ return vn3(p)*0.5 + vn3(p*2.03)*0.25 + vn3(p*4.01)*0.125 + vn3(p*8.1)*0.0625; }
`;

export function makeUniforms() {
  return {
    uTime: { value: 0 }, uDamage: { value: 0 }, uEngine: { value: 0 }, uLights: { value: 1 }, uDying: { value: 0 }, uBright: { value: 1.7 }, uScaleK: { value: 1 }, uHitFlash: { value: 0 },
    uEngCol: { value: new THREE.Color(0.2, 0.55, 1.0) }, uEngZ: { value: 10 }, uPulse: { value: 1 }, uRimCol: { value: new THREE.Color(0.1, 0.7, 1.0) }, uRim: { value: 0.55 }, uBounceDir: { value: new THREE.Vector3(0, -1, 0) }, uBounceCol: { value: new THREE.Color(0, 0, 0) },
  };
}

function patchHull(m, U) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDamage = U.uDamage; sh.uniforms.uEngine = U.uEngine; sh.uniforms.uLights = U.uLights; sh.uniforms.uDying = U.uDying; sh.uniforms.uScaleK = U.uScaleK; sh.uniforms.uHitFlash = U.uHitFlash;
    sh.uniforms.uEngCol = U.uEngCol; sh.uniforms.uEngZ = U.uEngZ; sh.uniforms.uTime = U.uTime; sh.uniforms.uRimCol = U.uRimCol; sh.uniforms.uRim = U.uRim; sh.uniforms.uBounceDir = U.uBounceDir; sh.uniforms.uBounceCol = U.uBounceCol;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOP; uniform float uScaleK; uniform float uHitFlash; uniform float uDying; uniform float uDamage; uniform float uEngine; uniform float uLights; uniform float uEngZ; uniform float uTime; uniform vec3 uEngCol; uniform vec3 uRimCol; uniform float uRim; uniform vec3 uBounceDir; uniform vec3 uBounceCol;\n${NOISE3}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dn = fbm3(vOP * 0.9 * uScaleK + 3.1);
        float burn = step(0.001, uDamage) * smoothstep(1.0 - uDamage * 1.15, 1.0 - uDamage * 0.55, dn);
        diffuseColor.rgb *= mix(1.0, 0.16, burn);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= uLights * (0.72 + 0.55 * pow(0.5 + 0.5 * sin(vOP.z * 0.45 - uTime * 2.4), 3.0)) * (1.0 - uDying * 0.85 * step(0.55, fract(sin(floor(uTime * 13.0) * 12.9898 + vOP.z * 0.05) * 43758.5453)));
        float aft = smoothstep(uEngZ - 9.0, uEngZ + 1.5, vOP.z);
        totalEmissiveRadiance += uEngCol * diffuseColor.rgb * uEngine * aft * 1.2;
        float crk = abs(fbm3(vOP * 2.3 * uScaleK + 7.7) * 2.0 - 1.0);
        float crack = smoothstep(0.05, 0.0, crk) * smoothstep(0.3, 0.85, uDamage);
        totalEmissiveRadiance += vec3(6.0, 1.6, 0.25) * crack * (0.7 + 0.3 * sin(uTime * 9.0 + vOP.x * 3.0));
        totalEmissiveRadiance += vec3(7.0, 2.8, 0.9) * uHitFlash * (0.25 + 0.75 * fbm3(vOP * 2.6 * uScaleK + uTime * 2.0));`)
      .replace('#include <opaque_fragment>', `
        outgoingLight += uBounceCol * max(dot(normalize(normal), uBounceDir), 0.0) * diffuseColor.rgb;
        float rimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.2);
        outgoingLight += uRimCol * rimF * uRim * uLights;
        #include <opaque_fragment>`);
  };
}

export function makeHullMaterial(tex, U, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: o.color ?? 0xffffff,
    map: tex.albedo, normalMap: tex.normal, normalScale: new THREE.Vector2(o.normalScale ?? 1, o.normalScale ?? 1),
    roughnessMap: tex.orm, roughness: o.roughness ?? 1,
    metalnessMap: o.metal ? null : tex.orm, metalness: o.metal ? 1 : 1,
    emissive: new THREE.Color(o.emissive ?? 0x30d0ff), emissiveMap: tex.emissive, emissiveIntensity: o.emissiveIntensity ?? 6,
    vertexColors: true, envMapIntensity: o.envMapIntensity ?? 1,
    clearcoat: o.clearcoat ?? 0.4, clearcoatRoughness: o.clearcoatRoughness ?? 0.07,
  });
  if (o.metal) { m.roughness = o.roughness ?? 0.42; m.roughnessMap = tex.orm; }
  patchHull(m, U);
  return m;
}

/** Plain lit material for instanced greebles (instanceColor tints it). */
export function makeGreebleMaterial(U, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: o.metalness ?? 0.3, roughness: o.roughness ?? 0.5, envMapIntensity: 1 });
  patchHull(m, U);
  return m;
}

export function makeInteriorMaterial(tex, U, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tex.albedo, normalMap: tex.normal, roughnessMap: tex.orm, roughness: 1, metalness: 0.5,
    vertexColors: true, emissive: new THREE.Color(o.emissive ?? 0x30d0ff), emissiveMap: tex.emissive, emissiveIntensity: 3,
  });
  patchHull(m, U);
  return m;
}

/** Emissive strips (HDR). attributes: aCol vec3, aS, aE, aP(speed, phase) */
export function makeStripMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uLights: U.uLights, uDamage: U.uDamage, uPulse: U.uPulse, uDying: U.uDying, uBright: U.uBright },
    vertexShader: /* glsl */ `
      attribute vec3 aCol; attribute float aS; attribute float aE; attribute vec2 aP;
      varying vec3 vC; varying float vS; varying float vE; varying vec2 vP;
      void main(){ vC = aCol; vS = aS; vE = aE; vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uLights; uniform float uDamage; uniform float uPulse; uniform float uDying; uniform float uBright;
      varying vec3 vC; varying float vS; varying float vE; varying vec2 vP;
      void main(){
        float edge = 1.0 - 0.8 * pow(abs(vE), 1.4);
        float pulse = 1.0;
        if (vP.x > 0.001) {
          float w = fract(vS * 0.22 - uTime * vP.x * 0.5 + vP.y);
          float pk = smoothstep(0.0, 0.10, w) * (1.0 - smoothstep(0.10, 0.5, w));
          pulse = mix(0.6, 0.6 + 1.1 * pk, uPulse);
        }
        float fl = 1.0 - uDamage * 0.7 * step(0.72, fract(sin(floor(uTime * 11.0) * 91.7 + vS * 3.0) * 43758.5));
        gl_FragColor = vec4(vC * edge * pulse * uLights * fl * uBright * (1.0 - uDying * 0.9 * step(0.5, fract(sin(floor(uTime * 11.0) * 7.31 + vS) * 43758.5453))), 1.0);
      }`,
    side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

/** Glass canopy: reflective, fresnel-weighted opacity, premultiplied-style blend so reflections stay bright. */
export function makeGlassMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: 0x000000, metalness: 0, roughness: 0.035, envMapIntensity: o.envMapIntensity ?? 2.4,
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const tint = new THREE.Color(o.tint ?? 0x0a2a44);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = { value: tint };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTint;')
      .replace('#include <opaque_fragment>', `
        float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
        float fres = pow(1.0 - ndv, 3.5);
        float ga = clamp(0.20 + 0.78 * fres, 0.0, 1.0);
        gl_FragColor = vec4(outgoingLight + uTint * ga * 1.4, ga);`);
  };
  return m;
}

const JET_COUNT = 24;
/** Engine plasma + RCS jets + glow billboards, all in one mesh. */
export function makePlasmaMaterial(U, colors) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: U.uTime, uJ0: { value: new THREE.Vector4() }, uJ1: { value: new THREE.Vector4() }, uJ2: { value: new THREE.Vector4() }, uJ3: { value: new THREE.Vector4() }, uJ4: { value: new THREE.Vector4() }, uJ5: { value: new THREE.Vector4() }, uBoost: { value: 0 }, uIntensity: { value: 1 },
      uColHot: { value: new THREE.Color(...colors.hot) }, uColMid: { value: new THREE.Color(...colors.mid) }, uColEdge: { value: new THREE.Color(...colors.edge) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aBase; attribute vec3 aDir; attribute vec3 aRad; attribute vec4 aA; attribute vec3 aB;
      uniform vec4 uJ0; uniform vec4 uJ1; uniform vec4 uJ2; uniform vec4 uJ3; uniform vec4 uJ4; uniform vec4 uJ5; uniform float uBoost;
      float jetK(int id){ int b = id >> 2; int c = id - (b << 2); vec4 v = b == 0 ? uJ0 : (b == 1 ? uJ1 : (b == 2 ? uJ2 : (b == 3 ? uJ3 : (b == 4 ? uJ4 : uJ5)))); return v[c]; }
      varying float vS; varying vec3 vN; varying vec3 vV; varying float vLayer; varying float vK; varying float vSeed; varying vec2 vQ; varying float vKind;
      void main(){
        int id = int(aA.w + 0.5);
        float k = jetK(id);
        float kc = clamp(k, 0.0, 1.0);
        float layer = aB.x, kind = aB.y;
        vK = k; vS = aA.x; vLayer = layer; vSeed = aB.z; vKind = kind;
        float bk = kind < 0.5 ? uBoost : 0.0;
        float len = aA.z * mix(0.16, 1.0, kc) * (1.0 + 0.9 * bk);
        if (layer > 2.5) {
          vec4 mv = modelViewMatrix * vec4(aBase + aDir * 0.12, 1.0);
          float sz = aA.y * (0.55 + 0.7 * kc) * (1.0 + 0.2 * bk);
          mv.xy += aRad.xy * sz;
          vQ = aRad.xy; vN = vec3(0.0); vV = vec3(0.0);
          gl_Position = projectionMatrix * mv;
        } else {
          vec3 p = aBase + aDir * (aA.x * len) + aRad * (aA.y * (0.62 + 0.38 * kc) * (1.0 + 0.12 * bk));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vN = normalize(normalMatrix * aRad); vV = -mv.xyz; vQ = vec2(0.0);
          gl_Position = projectionMatrix * mv;
        }
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uBoost; uniform float uIntensity; uniform vec3 uColHot; uniform vec3 uColMid; uniform vec3 uColEdge;
      varying float vS; varying vec3 vN; varying vec3 vV; varying float vLayer; varying float vK; varying float vSeed; varying vec2 vQ; varying float vKind;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        if (vK < 0.01) discard;
        float kc = clamp(vK, 0.0, 1.0);
        if (vLayer > 2.5) {
          float d = length(vQ);
          if (d > 1.0) discard;
          float g = exp(-d * d * 7.5) + 0.12 * exp(-d * 3.2);
          vec3 col = mix(uColMid, uColHot, exp(-d * d * 10.0)) * (1.6 + 3.4 * kc) * g * (1.0 + 0.3 * uBoost);
          gl_FragColor = vec4(col * uIntensity * (vKind > 0.5 ? 0.5 : 1.0), 1.0);
          return;
        }
        float rad = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float s = vS;
        float lay = vKind > 0.5 ? 1.0 : vLayer;
        float n1 = vn(vec2(s * 6.0 - uTime * 24.0 + vSeed * 13.0, vSeed * 5.0 + vN.x * 3.0 + vN.y * 2.0));
        float n2 = vn(vec2(s * 15.0 - uTime * 41.0, vSeed * 9.0 + vN.y * 7.0 + vN.x * 4.0));
        float flick = 0.7 + 0.36 * n1 + 0.18 * n2;
        float dia = pow(0.5 + 0.5 * cos(s * 34.0 - 0.5), 7.0) * uBoost * (1.0 - s) * step(0.06, s);
        vec3 c; float I;
        if (lay < 0.5) {            // outer halo: soft, coloured
          c = mix(uColEdge, uColMid, pow(rad, 0.8));
          I = 0.75 * pow(rad, 1.7) * pow(1.0 - s, 1.15);
        } else if (lay < 1.5) {     // mid plume
          c = mix(uColMid, uColHot, pow(rad, 2.0) * (1.0 - 0.6 * s));
          I = 2.7 * pow(rad, 1.25) * pow(1.0 - s, 1.6);
        } else {                    // white-hot core with shock diamonds
          c = mix(uColHot, vec3(1.0, 0.97, 0.92), 0.5);
          I = 8.0 * pow(rad, 0.9) * pow(1.0 - s, 2.3) * (1.0 + dia * 3.2);
        }
        I *= flick * (0.4 + 0.6 * kc) * (1.0 + 0.5 * uBoost);
        I *= smoothstep(0.0, 0.05, s);
        gl_FragColor = vec4(c * I * uIntensity * (vKind > 0.5 ? 1.7 : 1.0), 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

/** Builds the fx geometry for jets: [{pos:[x,y,z], dir:[x,y,z], radius, length, idx, kind:0 engine|1 rcs}] */
export function buildPlasmaGeometry(jets, segs = [12, 9]) {
  const pos = [], base = [], dir = [], rad = [], A = [], B = [], idx = [];
  let radial = segs[0], axial = segs[1];
  const push = (p, b, d, r, a, bb) => { pos.push(...p); base.push(...b); dir.push(...d); rad.push(...r); A.push(...a); B.push(...bb); };
  let seed = 0;
  for (const j of jets) {
    const d = new THREE.Vector3(...j.dir).normalize();
    const up = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const ax = new THREE.Vector3().crossVectors(d, up).normalize(), ay = new THREE.Vector3().crossVectors(d, ax).normalize();
    seed += 1.7;
    const b = j.pos;
    if (j.segs) { radial = j.segs[0]; axial = j.segs[1]; } else { radial = segs[0]; axial = segs[1]; }
    for (let layer = 0; layer < (j.kind === 1 ? 1 : 3); layer++) {
      const R = j.radius * [1.0, 0.6, 0.28][layer], L = j.length * [1.0, 0.8, 0.52][layer];
      const v0 = pos.length / 3;
      for (let i = 0; i <= axial; i++) {
        const s = i / axial;
        const prof = Math.pow(Math.max(0, 1 - s), 0.62) * (1 + 0.28 * Math.sin(Math.min(1, s * 3) * Math.PI * 0.5));
        const r = R * prof;
        for (let k = 0; k <= radial; k++) {
          const a = (k / radial) * Math.PI * 2;
          const rv = ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(ay, Math.sin(a));
          const p = [b[0] + d.x * s * L * 1.9 + rv.x * r * 1.28, b[1] + d.y * s * L * 1.9 + rv.y * r * 1.28, b[2] + d.z * s * L * 1.9 + rv.z * r * 1.28];
          push(p, b, [d.x, d.y, d.z], [rv.x, rv.y, rv.z], [s, r, L, j.idx], [layer, j.kind || 0, seed]);
        }
      }
      for (let i = 0; i < axial; i++) for (let k = 0; k < radial; k++) {
        const a = v0 + i * (radial + 1) + k, c = a + radial + 1;
        idx.push(a, a + 1, c + 1, a, c + 1, c);
      }
    }
    // glow billboard quad
    const g0 = pos.length / 3;
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) push([b[0], b[1], b[2]], b, [d.x, d.y, d.z], [cx, cy, 0], [0, j.radius * 1.1, j.length, j.idx], [3, j.kind || 0, seed]);
    idx.push(g0, g0 + 1, g0 + 2, g0, g0 + 2, g0 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 3));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
  g.setAttribute('aRad', new THREE.Float32BufferAttribute(rad, 3));
  g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 3;
  return g;
}

/** Hex-grid energy shield with hit ripples. Geometry should be an ellipsoid in ship-local metres. */
export function makeShieldMaterial(color = [0.25, 0.85, 1.6], color2 = [0.9, 1.0, 1.6]) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uLevel: { value: 1 }, uHexScale: { value: 0.5 },
      uColor: { value: new THREE.Color(...color) }, uColor2: { value: new THREE.Color(...color2) },
      uHit: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 9)) }, uHitS: { value: new Float32Array(6) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vNv; varying vec3 vVv;
      void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vNv = normalize(normalMatrix * normal); vVv = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uLevel; uniform float uHexScale; uniform vec3 uColor; uniform vec3 uColor2; uniform vec4 uHit[6]; uniform float uHitS[6];
      varying vec3 vP; varying vec3 vNv; varying vec3 vVv;
      float hexd(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
      vec4 hexc(vec2 uv){ const vec2 r = vec2(1.0, 1.7320508); vec2 h = r * 0.5; vec2 a = mod(uv, r) - h; vec2 b = mod(uv - h, r) - h; vec2 gv = dot(a, a) < dot(b, b) ? a : b; return vec4(gv, uv - gv); }
      float hash21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      void main(){
        vec3 N = normalize(vNv), V = normalize(vVv);
        float ndv = abs(dot(N, V));
        float rim = pow(1.0 - ndv, 3.0);
        vec3 pn = normalize(vP);
        vec3 w = pow(abs(pn), vec3(5.0)); w /= (w.x + w.y + w.z);
        float sc = uHexScale;
        vec4 hx = hexc(vP.yz * sc), hy = hexc(vP.xz * sc), hz = hexc(vP.xy * sc);
        float edge = (0.5 - hexd(hx.xy)) * w.x + (0.5 - hexd(hy.xy)) * w.y + (0.5 - hexd(hz.xy)) * w.z;
        float line = 1.0 - smoothstep(0.0, 0.085, edge);
        float cid = hash21(hx.zw) * w.x + hash21(hy.zw + 7.3) * w.y + hash21(hz.zw + 3.1) * w.z;
        float ripple = 0.0, flash = 0.0;
        for (int i = 0; i < 6; i++) {
          float age = uHit[i].w;
          if (age < 1.7) {
            float ang = acos(clamp(dot(pn, uHit[i].xyz), -1.0, 1.0));
            float front = age * 1.9;
            float ring = exp(-pow((ang - front) * 4.2, 2.0)) * (1.0 - age / 1.7);
            float spot = exp(-ang * ang * 26.0) * exp(-age * 4.2);
            ripple += ring * uHitS[i]; flash += spot * uHitS[i];
          }
        }
        float scan = 0.5 + 0.5 * sin(vP.z * 0.7 - uTime * 1.3 + vP.y * 0.4);
        float shimmer = 0.5 + 0.5 * sin(uTime * 3.0 + cid * 40.0);
        vec3 col = uColor * (line * (0.045 * uLevel * (0.4 + 0.6 * scan) * (0.3 + rim * 2.2) + 0.8 * (ripple * 2.0 + flash * 1.2)) + rim * 0.22 * uLevel);
        col += uColor * (ripple * 0.14 + flash * 0.16) * (0.6 + 0.8 * cid);
        col += uColor2 * (flash * 0.55 + ripple * 0.3) * (0.3 + rim);
        col += uColor * line * 0.12 * uLevel * shimmer * rim;
        float flick = uLevel < 0.28 ? (0.4 + 0.6 * step(0.5, fract(sin(floor(uTime * 24.0) * 12.9 + cid * 30.0) * 4375.5))) : 1.0;
        col *= flick * 1.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false,
  });
}

/** Blinking navigation lights / steady glows / damage sparks as camera-facing billboards. lights: [{pos, color:[r,g,b](HDR), size, period(0 = steady), phase, duty, spark?}]
 *  spark lights are only drawn while the model is damaged (uDamage) or dying (uDying). */
export function buildNavGeometry(lights) {
  const pos = [], corner = [], col = [], blink = [], spark = [], idx = [];
  for (const l of lights) {
    const v0 = pos.length / 3;
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...l.pos); corner.push(cx, cy, l.size); col.push(...l.color); blink.push(l.period, l.phase, l.duty ?? 0.2); spark.push(l.spark ? 1 : 0); }
    idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(corner, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aBl', new THREE.Float32BufferAttribute(blink, 3));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(spark, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 1;
  return g;
}

export function makeNavMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uLights: U.uLights, uDamage: U.uDamage, uDying: U.uDying },
    vertexShader: /* glsl */ `
      attribute vec3 aC; attribute vec3 aCol; attribute vec3 aBl; attribute float aK; varying vec2 vQ; varying vec3 vC; varying vec3 vBl; varying float vK;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xy += aC.xy * aC.z; vQ = aC.xy; vC = aCol; vBl = aBl; vK = aK; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uLights; uniform float uDamage; uniform float uDying; varying vec2 vQ; varying vec3 vC; varying vec3 vBl; varying float vK;
      void main(){
        float vis = vK > 0.5 ? max(smoothstep(0.22, 0.5, uDamage), uDying) : 1.0;
        if (vis < 0.01) discard;
        float d = length(vQ); if (d > 1.0) discard;
        float ph = fract(uTime / max(vBl.x, 0.001) + vBl.y);
        float on = vBl.x < 0.01 ? 1.0 : (ph < vBl.z ? 1.0 : 0.06);
        float g = exp(-d * d * 7.0) + 0.12 * exp(-d * 2.0);
        gl_FragColor = vec4(vC * g * on * uLights * vis, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  });
}

export const JETS = JET_COUNT;

/** Hull-hugging hex shield shell: rendered with the ship's own hull geometry inflated along normals; only draws while a hit ripple is alive (0.6 s).
 *  No array-valued uniforms (three would allocate when uploading them every draw): six persistent Vector4 hits + a Vector4/Vector2 for their strengths. */
export function makeShellShieldMaterial(color, color2, L) {
  const V4 = () => ({ value: new THREE.Vector4(0, 0, 0, 9) });
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uLevel: { value: 1 }, uHexScale: { value: 1 / (L * 0.05) }, uInflate: { value: L * 0.0085 }, uReach: { value: Math.max(2.5, L * 0.28) },
      uColor: { value: new THREE.Color(...color) }, uColor2: { value: new THREE.Color(...color2) },
      uH0: V4(), uH1: V4(), uH2: V4(), uH3: V4(), uH4: V4(), uH5: V4(), uHS0: { value: new THREE.Vector4() }, uHS1: { value: new THREE.Vector2() },
    },
    vertexShader: /* glsl */ `
      uniform float uInflate; varying vec3 vP; varying vec3 vNo; varying vec3 vNv; varying vec3 vVv;
      void main(){ vec3 p = position + normal * uInflate; vP = p; vNo = normal; vec4 mv = modelViewMatrix * vec4(p, 1.0); vNv = normalize(normalMatrix * normal); vVv = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uLevel; uniform float uHexScale; uniform float uReach; uniform vec3 uColor; uniform vec3 uColor2;
      uniform vec4 uH0; uniform vec4 uH1; uniform vec4 uH2; uniform vec4 uH3; uniform vec4 uH4; uniform vec4 uH5; uniform vec4 uHS0; uniform vec2 uHS1;
      varying vec3 vP; varying vec3 vNo; varying vec3 vNv; varying vec3 vVv;
      float hexd(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
      vec4 hexc(vec2 uv){ const vec2 r = vec2(1.0, 1.7320508); vec2 h = r * 0.5; vec2 a = mod(uv, r) - h; vec2 b = mod(uv - h, r) - h; vec2 gv = dot(a, a) < dot(b, b) ? a : b; return vec4(gv, uv - gv); }
      float hash21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      void addHit(vec4 hp, float st, inout float ripple, inout float flash){
        if (hp.w < 0.6) {
          float t = hp.w / 0.6;
          float d = distance(vP, hp.xyz);
          float ring = exp(-pow((d - t * uReach) / (uReach * 0.17), 2.0)) * (1.0 - t) * (1.0 - t);
          float spot = exp(-pow(d / (uReach * 0.34), 2.0)) * exp(-t * 6.0);
          ripple += ring * st; flash += spot * st;
        }
      }
      void main(){
        vec3 N = normalize(vNv), V = normalize(vVv);
        float rim = pow(1.0 - abs(dot(N, V)), 2.5);
        vec3 w = pow(abs(normalize(vNo)), vec3(4.0)); w /= (w.x + w.y + w.z);
        float sc = uHexScale;
        vec4 hx = hexc(vP.yz * sc), hy = hexc(vP.xz * sc), hz = hexc(vP.xy * sc);
        float edge = (0.5 - hexd(hx.xy)) * w.x + (0.5 - hexd(hy.xy)) * w.y + (0.5 - hexd(hz.xy)) * w.z;
        float line = 1.0 - smoothstep(0.0, 0.1, edge);
        float cid = hash21(hx.zw) * w.x + hash21(hy.zw + 7.3) * w.y + hash21(hz.zw + 3.1) * w.z;
        float ripple = 0.0, flash = 0.0;
        addHit(uH0, uHS0.x, ripple, flash); addHit(uH1, uHS0.y, ripple, flash); addHit(uH2, uHS0.z, ripple, flash);
        addHit(uH3, uHS0.w, ripple, flash); addHit(uH4, uHS1.x, ripple, flash); addHit(uH5, uHS1.y, ripple, flash);
        float k = (ripple * 2.2 + flash * 1.6) * uLevel;
        vec3 col = uColor * (line * k * 1.3 + k * 0.12 * (0.7 + 0.6 * cid)) + uColor2 * flash * uLevel * 0.35 * (0.3 + rim);
        col += uColor * rim * k * 0.25;
        if (max(col.r, max(col.g, col.b)) < 0.004) discard;
        gl_FragColor = vec4(col, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false,
  });
}
