/* sub-frames gathered into one exposure (anti-aliasing, depth of field, motion blur), then bloom,
   light shafts, filmic tone mapping and grain; all of it fades to identity at the page itself */
const Post = (() => {
  function create(core, W, H) {
    const { THREE, renderer } = core;
    const screen = GL.screen(THREE);
    const half = n => Math.max(1, n >> 1);
    const sub = GL.target(THREE, W, H, { depthBuffer: true });
    const behind = GL.target(THREE, half(W), half(H), { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const refl = GL.target(THREE, half(W), half(H), { depthBuffer: true });
    const acc = GL.target(THREE, W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const flat = GL.target(THREE, W, H, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const levels = 7;
    const down = [], up = [];
    for (let i = 0; i < levels; i++) { down.push(GL.target(THREE, Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); up.push(GL.target(THREE, Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); }

    const copy = GL.pass(THREE, `in vec2 vUv; uniform sampler2D uSrc; uniform float uK; void main(){ outColor = vec4(texture(uSrc, vUv).rgb * uK, 1.0); }`, { uSrc: { value: null }, uK: { value: 1 } });
    const add = GL.pass(THREE, `uniform sampler2D uSrc; uniform float uK; void main(){ vec3 c = texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0); outColor = vec4(min(c, vec3(60.0)) * uK, uK); }`,
      { uSrc: { value: sub.texture }, uK: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    const downMat = GL.pass(THREE, `
      in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uFirst;
      vec3 s(vec2 o){ return texture(uSrc, vUv + o * uTexel).rgb; }
      float w(vec3 c){ return uFirst > 0.5 ? 1.0 / (1.0 + max(c.r, max(c.g, c.b))) : 1.0; }
      void main(){
        vec3 a = s(vec2(-1.0, -1.0)), b = s(vec2(1.0, -1.0)), c = s(vec2(-1.0, 1.0)), d = s(vec2(1.0, 1.0));
        vec3 e = s(vec2(0.0)), f = s(vec2(-2.0, 0.0)), g = s(vec2(2.0, 0.0)), h = s(vec2(0.0, -2.0)), i = s(vec2(0.0, 2.0));
        vec3 j = s(vec2(-2.0, -2.0)), k = s(vec2(2.0, -2.0)), l = s(vec2(-2.0, 2.0)), m = s(vec2(2.0, 2.0));
        vec3 g0 = (a + b + c + d) * 0.25, g1 = (j + f + h + e) * 0.25, g2 = (h + k + e + g) * 0.25, g3 = (f + l + e + i) * 0.25, g4 = (e + g + i + m) * 0.25;
        float w0 = w(g0) * 0.5, w1 = w(g1) * 0.125, w2 = w(g2) * 0.125, w3 = w(g3) * 0.125, w4 = w(g4) * 0.125;
        vec3 col = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
        if (uFirst > 0.5) { float br = max(col.r, max(col.g, col.b)); col *= smoothstep(0.62, 1.8, br); }
        outColor = vec4(col, 1.0);
      }`, { uSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    const upMat = GL.pass(THREE, `
      in vec2 vUv; uniform sampler2D uSrc, uAdd; uniform vec2 uTexel;
      void main(){
        vec3 c = texture(uSrc, vUv).rgb * 4.0;
        c += (texture(uSrc, vUv + vec2(uTexel.x, 0.0)).rgb + texture(uSrc, vUv - vec2(uTexel.x, 0.0)).rgb + texture(uSrc, vUv + vec2(0.0, uTexel.y)).rgb + texture(uSrc, vUv - vec2(0.0, uTexel.y)).rgb) * 2.0;
        c += texture(uSrc, vUv + uTexel).rgb + texture(uSrc, vUv - uTexel).rgb + texture(uSrc, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture(uSrc, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
        outColor = vec4(texture(uAdd, vUv).rgb + c / 16.0 * 0.82, 1.0);
      }`, { uSrc: { value: null }, uAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });

    const finalU = {
      uAcc: { value: acc.texture }, uBloom: { value: null }, uShaftSrc: { value: null }, uFlat: { value: flat.texture }, uFlatMix: { value: 0 }, uGlow: { value: 0 }, uCine: { value: 0 }, uExposure: { value: 1 }, uShafts: { value: 0 }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uSunColor: { value: new THREE.Vector3() }, uFrame: { value: 0 },
    };
    const final = GL.pass(THREE, `
      in vec2 vUv;
      uniform sampler2D uAcc, uBloom, uShaftSrc, uFlat; uniform float uFlatMix, uGlow, uCine, uExposure, uShafts, uFrame; uniform vec2 uSun; uniform vec3 uSunColor;
      const mat3 IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      vec3 aces(vec3 c){ vec3 v = IN * c; vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(OUT * (a / b), 0.0, 1.0); }
      vec3 srgb(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      float h(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      void main(){
        ivec2 px = ivec2(gl_FragCoord.xy);
        vec3 col = texelFetch(uAcc, px, 0).rgb;
        vec3 bloom = texture(uBloom, vUv).rgb;
        col += bloom * uGlow * 0.3;
        if (uShafts > 0.001) {
          // light shafts reaching out from the rising sun
          vec2 d = (uSun - vUv) / 40.0;
          vec2 p = vUv + d * h(vec3(gl_FragCoord.xy, 1.0));
          float acc_ = 0.0, w = 1.0;
          for (int i = 0; i < 40; i++) { vec3 s = texture(uShaftSrc, clamp(p, 0.0, 1.0)).rgb; acc_ += max(0.0, dot(s, vec3(0.3, 0.5, 0.2)) - 0.25) * w; w *= 0.945; p += d; }
          float near = exp(-length((vUv - uSun) * vec2(1.78, 1.0)) * 1.5);
          col += uSunColor * min(acc_ * 0.06, 1.2) * uShafts * near;
        }
        vec3 mapped = aces(col * uExposure * 1.45);
        vec3 c = srgb(mix(col, mapped, uCine));
        // a gentle grade: deeper shadows, fuller colour
        vec3 graded = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.13);
        graded = mix(graded, graded * graded * (3.0 - 2.0 * graded), 0.26);
        c = mix(c, clamp(graded, 0.0, 1.0), uCine);
        vec2 q = vUv - 0.5;
        c *= 1.0 - dot(q, q) * 0.34 * uCine * (1.0 - 0.6 * smoothstep(0.55, 0.85, dot(c, vec3(0.299, 0.587, 0.114))));
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        float g = h(vec3(floor(gl_FragCoord.xy / 1.5), mod(uFrame, 251.0))) + h(vec3(floor(gl_FragCoord.xy / 1.5) + 91.0, mod(uFrame, 241.0))) - 1.0;
        c += g * 0.010 * uCine * (1.0 - lum * 0.55);
        c += (h(vec3(gl_FragCoord.xy, 7.0)) - 0.5) / 255.0 * uCine;
        if (uFlatMix > 0.0) c = mix(c, texelFetch(uFlat, px, 0).rgb, uFlatMix);
        outColor = vec4(c, 1.0);
      }`, finalU);

    const draw = (mat, target) => screen.draw(renderer, mat, target);
    return {
      sub, behind, refl, acc, flat, W, H,
      grabBehind(src) { copy.uniforms.uSrc.value = src.texture; copy.uniforms.uK.value = 1; draw(copy, behind); },
      begin() { renderer.setRenderTarget(acc); renderer.setClearColor(0x000000, 0); renderer.clear(); },
      accumulate(k) { add.uniforms.uK.value = k; draw(add, acc); },
      finish(o, target = null) {
        let src = acc;
        for (let i = 0; i < levels; i++) {
          downMat.uniforms.uSrc.value = src.texture;
          downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
          downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
          draw(downMat, down[i]);
          src = down[i];
        }
        let acc_ = down[levels - 1];
        for (let i = levels - 2; i >= 0; i--) {
          upMat.uniforms.uSrc.value = acc_.texture; upMat.uniforms.uAdd.value = down[i].texture;
          upMat.uniforms.uTexel.value.set(1 / acc_.width, 1 / acc_.height);
          draw(upMat, up[i]);
          acc_ = up[i];
        }
        finalU.uBloom.value = up[0].texture;
        finalU.uShaftSrc.value = down[1].texture;
        for (const k of ['uFlatMix', 'uGlow', 'uCine', 'uExposure', 'uShafts', 'uFrame']) finalU[k].value = o[k];
        finalU.uSun.value.copy(o.uSun); finalU.uSunColor.value.copy(o.uSunColor);
        draw(final, target);
      },
    };
  }
  return { create };
})();
