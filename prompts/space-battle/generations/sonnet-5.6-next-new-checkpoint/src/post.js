// ---------------------------------------------------------------------------
// post.js — HDR accumulation, depth of field, energy-conserving bloom,
// anamorphic streak, lens ghosts / starburst / dirt, exposure, AgX, grade,
// grain and dither.
// ---------------------------------------------------------------------------
class PostChain {
  constructor() {
    this.w = 0; this.h = 0;
    this.accum = null;
    this.down = []; this.up = [];
    this.dirt = null;
    this._passes();
  }

  _passes() {
    this.accumPass = makePass(/* glsl */ `
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uTex, uDist;
      uniform float uWeight, uHasDist;
      layout(location = 0) out vec4 o;
      void main() {
        vec2 off = vec2(0.0);
        if (uHasDist > 0.5) off = texture(uDist, vUv).xy;
        vec3 c;
        if (dot(off, off) > 1e-10) {
          // refraction / heat haze with a touch of dispersion
          c.r = texture(uTex, vUv + off * 1.04).r;
          c.g = texture(uTex, vUv + off).g;
          c.b = texture(uTex, vUv + off * 0.96).b;
        } else c = texture(uTex, vUv).rgb;
        c = min(c, vec3(60000.0));
        if (!(c.r >= 0.0) || !(c.g >= 0.0) || !(c.b >= 0.0)) c = vec3(0.0);
        o = vec4(c * uWeight, uWeight);
      }`, { uTex: { value: null }, uDist: { value: null }, uWeight: { value: 1 }, uHasDist: { value: 0 } },
    {
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendEquation: THREE.AddEquation, transparent: true,
    });

    this.dofPass = makePass(/* glsl */ `
      ${GLSL_COMMON}
      in vec2 vUv;
      uniform sampler2D uTex, uDepth;
      uniform vec2 uTexel;
      uniform float uFocus, uCocScale, uMaxPx;
      layout(location = 0) out vec4 o;
      float cocAt(vec2 uv) {
        float d = texture(uDepth, uv).r;
        if (d <= 0.0) d = 1e9;
        return min(abs(1.0 - uFocus / d) * uCocScale, uMaxPx);
      }
      void main() {
        float c0 = cocAt(vUv);
        float d0 = texture(uDepth, vUv).r; if (d0 <= 0.0) d0 = 1e9;
        vec3 acc = texture(uTex, vUv).rgb;
        float w = 1.0;
        float rot = hash12(gl_FragCoord.xy) * 6.2831853;
        const int N = 72;
        for (int i = 1; i < N; i++) {
          float r = sqrt(float(i) / float(N)) * uMaxPx;
          float a = float(i) * 2.39996323 + rot;
          vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
          float cs = cocAt(uv);
          float ds = texture(uDepth, uv).r; if (ds <= 0.0) ds = 1e9;
          // background samples may not smear over a sharper foreground
          if (ds > d0) cs = min(cs, c0 * 1.8);
          float k = smoothstep(r - 1.0, r + 1.0, cs);
          vec3 s = texture(uTex, uv).rgb;
          acc += mix(acc / w, s, k);
          w += 1.0;
        }
        o = vec4(acc / w, 1.0);
      }`, {
      uTex: { value: null }, uDepth: { value: null }, uTexel: { value: new THREE.Vector2() },
      uFocus: { value: 100 }, uCocScale: { value: 0 }, uMaxPx: { value: 0 },
    });

    // 13-tap downsample; Karis weighting on the first level to stop fireflies.
    this.downPass = makePass(/* glsl */ `
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uTex;
      uniform vec2 uTexel;
      uniform float uKaris;
      layout(location = 0) out vec4 o;
      // soft ceiling on the first level: the star's disc is thousands of units
      // bright and would otherwise veil the whole frame
      vec3 S(vec2 d) {
        vec3 c = texture(uTex, vUv + d * uTexel).rgb;
        if (uKaris > 0.5) c /= 1.0 + max(c.r, max(c.g, c.b)) / 110.0;
        return c;
      }
      float kw(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * 0.02 * uKaris); }
      void main() {
        vec3 a = S(vec2(-2, 2)), b = S(vec2(0, 2)), c = S(vec2(2, 2));
        vec3 d = S(vec2(-2, 0)), e = S(vec2(0, 0)), f = S(vec2(2, 0));
        vec3 g = S(vec2(-2, -2)), h = S(vec2(0, -2)), i = S(vec2(2, -2));
        vec3 j = S(vec2(-1, 1)), k = S(vec2(1, 1)), l = S(vec2(-1, -1)), m = S(vec2(1, -1));
        vec3 g0 = (a + b + d + e) * 0.25, g1 = (b + c + e + f) * 0.25, g2 = (d + e + g + h) * 0.25, g3 = (e + f + h + i) * 0.25, g4 = (j + k + l + m) * 0.25;
        float w0 = 0.125 * kw(g0), w1 = 0.125 * kw(g1), w2 = 0.125 * kw(g2), w3 = 0.125 * kw(g3), w4 = 0.5 * kw(g4);
        o = vec4((g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4), 1.0);
      }`, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uKaris: { value: 0 } });

    this.upPass = makePass(/* glsl */ `
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uLow, uHigh;
      uniform vec2 uTexel;
      uniform float uRadius;
      layout(location = 0) out vec4 o;
      vec3 S(vec2 d) { return texture(uLow, vUv + d * uTexel).rgb; }
      void main() {
        vec3 u = S(vec2(0)) * 4.0 + (S(vec2(1, 0)) + S(vec2(-1, 0)) + S(vec2(0, 1)) + S(vec2(0, -1))) * 2.0
               + S(vec2(1, 1)) + S(vec2(-1, 1)) + S(vec2(1, -1)) + S(vec2(-1, -1));
        o = vec4(mix(texture(uHigh, vUv).rgb, u / 16.0, uRadius), 1.0);
      }`, { uLow: { value: null }, uHigh: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 0.65 } });

    this.streakBright = makePass(/* glsl */ `
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uTex;
      uniform float uThresh;
      layout(location = 0) out vec4 o;
      void main() {
        vec3 c = texture(uTex, vUv).rgb;
        float l = max(c.r, max(c.g, c.b));
        o = vec4(c * max(l - uThresh, 0.0) / max(l, 1e-4), 1.0);
      }`, { uTex: { value: null }, uThresh: { value: 4 } });

    this.streakBlur = makePass(/* glsl */ `
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uTex;
      uniform float uStep;
      layout(location = 0) out vec4 o;
      void main() {
        vec3 acc = vec3(0.0);
        float wsum = 0.0;
        for (int i = -6; i <= 6; i++) {
          float w = exp(-float(i * i) / 14.0);
          acc += texture(uTex, vUv + vec2(float(i) * uStep, 0.0)).rgb * w;
          wsum += w;
        }
        o = vec4(acc / wsum, 1.0);
      }`, { uTex: { value: null }, uStep: { value: 0.01 } });

    this.meterPass = makePass(/* glsl */ `
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uTex;
      layout(location = 0) out vec4 o;
      void main() {
        float acc = 0.0, wsum = 0.0, pk = 0.0;
        for (int y = 0; y < 16; y++) for (int x = 0; x < 28; x++) {
          vec2 uv = (vec2(x, y) + 0.5) / vec2(28.0, 16.0);
          vec3 c = texture(uTex, uv).rgb;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float w = exp(-dot(uv - 0.5, uv - 0.5) * 3.0);
          // ignore empty sky so black space does not drive exposure up
          w *= smoothstep(0.004, 0.05, l) * 0.92 + 0.08;
          acc += log(min(l, 8.0) + 1e-4) * w;
          wsum += w;
        }
        o = vec4(exp(acc / wsum), 0.0, 0.0, 1.0);
      }`, { uTex: { value: null } });

    this.dirtPass = makePass(/* glsl */ `
      ${GLSL_COMMON}
      in vec2 vUv;
      layout(location = 0) out vec4 o;
      void main() {
        vec2 p = vUv * vec2(16.0, 9.0);
        float acc = 0.0;
        for (int o_ = 0; o_ < 3; o_++) {
          float s = 0.9 * pow(2.1, float(o_));
          vec2 q = p * s + float(o_) * 13.7;
          vec2 c = floor(q);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 cc = c + vec2(x, y);
            vec3 h = hash33(vec3(cc, float(o_)));
            if (h.z < 0.55) continue;
            vec2 pt = cc + h.xy;
            float r = 0.12 + 0.55 * pow(hash12(cc + 3.1), 3.0);
            float d = length(q - pt) / r;
            float disc = smoothstep(1.0, 0.82, d) * (0.45 + 0.55 * smoothstep(0.55, 0.95, d));
            acc += disc * (0.12 + 0.5 * pow(h.z, 6.0)) / pow(1.6, float(o_));
          }
        }
        // faint smears and hairline scratches
        float sm = 0.0, a = 0.5;
        vec2 q = p * 0.55;
        for (int i = 0; i < 5; i++) {
          vec2 ip = floor(q), fp = fract(q);
          vec2 u = fp * fp * (3.0 - 2.0 * fp);
          sm += a * mix(mix(hash12(ip), hash12(ip + vec2(1, 0)), u.x), mix(hash12(ip + vec2(0, 1)), hash12(ip + 1.0), u.x), u.y);
          q = mat2(1.6, 1.2, -1.2, 1.6) * q;
          a *= 0.5;
        }
        acc += smoothstep(0.55, 0.9, sm) * 0.22;
        for (int i = 0; i < 26; i++) {
          vec4 h = hash41(float(i) * 7.31 + 2.0);
          vec2 a0 = h.xy * vec2(16.0, 9.0);
          vec2 dir = vec2(cos(h.z * 6.28), sin(h.z * 6.28));
          float len = 0.2 + h.w * 1.4;
          vec2 pa = p - a0;
          float t = clamp(dot(pa, dir), 0.0, len);
          float d = length(pa - dir * t);
          acc += smoothstep(0.012, 0.0, d) * 0.22;
        }
        o = vec4(vec3(acc), 1.0);
      }`);

    this.composite = makePass(/* glsl */ `
      ${GLSL_COMMON}
      in vec2 vUv;
      uniform sampler2D uHdr, uBloom, uBloomWide, uStreak, uDirt, uMeter;
      uniform float uExposure, uBloomStr, uStreakStr, uDirtStr, uCA, uVig, uAspect, uAutoAmt, uWhite, uGhost, uFade, uWarm;
      uniform vec3 uSunScreen;   // xy = uv, z = visibility
      uniform sampler2D uOcc;
      uniform float uHasOcc;
      uniform vec3 uSunTint;
      layout(location = 0) out vec4 o;

      vec3 agx(vec3 v) {
        const mat3 m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
          0.0784335999999992, 0.878468636469772, 0.0784336,
          0.0792237451477643, 0.0791661274605434, 0.879142973793104);
        const float mn = -12.47393, mx = 4.026069;
        v = m * v;
        v = clamp(log2(max(v, 1e-10)), mn, mx);
        v = (v - mn) / (mx - mn);
        vec3 x2 = v * v, x4 = x2 * x2;
        return 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
      }
      vec3 agxEotf(vec3 v) {
        const mat3 mi = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
          -0.0980208811401368, 1.15190312639708, -0.0980434501171241,
          -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        return mi * v;
      }
      float octagon(vec2 p, float r) {
        float a = atan(p.y, p.x) + 0.3927;
        float seg = 6.2831853 / 8.0;
        float d = cos(floor(0.5 + a / seg) * seg - a) * length(p);
        return smoothstep(r, r * 0.86, d);
      }
      void main() {
        vec2 uv = vUv;
        vec2 cc = uv - 0.5;
        float r2 = dot(cc * vec2(uAspect, 1.0), cc * vec2(uAspect, 1.0));
        vec2 caOff = cc * r2 * uCA;
        vec3 col;
        col.r = texture(uHdr, uv - caOff).r;
        col.g = texture(uHdr, uv).g;
        col.b = texture(uHdr, uv + caOff).b;

        vec3 bloom;
        bloom.r = texture(uBloom, uv - caOff * 1.4).r;
        bloom.g = texture(uBloom, uv).g;
        bloom.b = texture(uBloom, uv + caOff * 1.4).b;
        col = mix(col, bloom, uBloomStr);

        vec3 streak = texture(uStreak, uv).rgb;
        streak /= 1.0 + streak * 0.09;
        col += streak * vec3(0.38, 0.58, 1.0) * uStreakStr;

        vec3 wide = texture(uBloomWide, uv).rgb;
        float dirt = texture(uDirt, uv).r;
        col += wide * dirt * uDirtStr * smoothstep(1.4, 7.0, lum(wide));

        // ghosts of bright sources, mirrored through the optical axis
        if (uGhost > 0.0) {
          vec2 flip = 0.5 - cc;
          vec3 g = vec3(0.0);
          const float sc[4] = float[4](0.62, 0.34, -0.38, 1.35);
          const vec3 tint[4] = vec3[4](vec3(0.5, 0.75, 1.0), vec3(1.0, 0.7, 0.45), vec3(0.55, 1.0, 0.7), vec3(0.8, 0.6, 1.0));
          for (int i = 0; i < 4; i++) {
            vec2 gp = 0.5 + (flip - 0.5) * sc[i];
            if (gp.x > 0.0 && gp.x < 1.0 && gp.y > 0.0 && gp.y < 1.0) {
              vec3 s = texture(uBloomWide, gp).rgb;
              s = max(s - 0.65, 0.0);
              s /= 1.0 + s * 0.6;
              g += s * tint[i] * smoothstep(0.75, 0.2, length(gp - 0.5));
            }
          }
          col += g * 0.035 * uGhost;
        }

        // the star: diffraction spikes from an 8-blade iris and ghosts along the lens axis
        float sunVis = uSunScreen.z;
        if (sunVis > 0.001 && uHasOcc > 0.5 && uSunScreen.x > 0.0 && uSunScreen.x < 1.0 && uSunScreen.y > 0.0 && uSunScreen.y < 1.0) {
          float open_ = 0.0;
          for (int i = 0; i < 24; i++) {
            float r = sqrt((float(i) + 0.5) / 24.0) * 0.0075, a = float(i) * 2.39996;
            vec4 g_ = texture(uOcc, uSunScreen.xy + vec2(cos(a) / uAspect, sin(a)) * r);
            open_ += g_.w < 0.5 ? 1.0 : 0.0;
          }
          sunVis *= open_ / 24.0;
        }
        if (sunVis > 0.001) {
          vec2 sp = (uv - uSunScreen.xy) * vec2(uAspect, 1.0);
          float d = length(sp);
          float ang = atan(sp.y, sp.x);
          float spikes = 0.0;
          for (int k = 0; k < 4; k++) {
            float a = float(k) * 0.7853982 + 0.31;
            vec2 dir = vec2(cos(a), sin(a));
            float across = abs(sp.x * dir.y - sp.y * dir.x);
            float along = abs(dot(sp, dir));
            float w = 0.0009 + along * 0.0028;
            spikes += exp(-pow(across / w, 2.0)) * exp(-along * 7.5) * (0.55 + 0.45 * (k == 1 || k == 3 ? 0.55 : 1.0));
          }
          float fine = pow(abs(sin(ang * 23.0 + 1.3) * sin(ang * 31.0)), 6.0) * exp(-d * 16.0);
          float halo = 0.0016 / (d * d + 0.0016);
          vec3 flare = uSunTint * (spikes * 1.5 / (1.0 + d * 8.0) + fine * 0.28 + halo * halo * 1.1 + exp(-d * 5.0) * 0.10);
          // horizontal anamorphic line
          float lineW = exp(-pow(sp.y / (0.0022 + abs(sp.x) * 0.0016), 2.0)) * exp(-abs(sp.x) * 2.1);
          flare += vec3(0.32, 0.52, 1.0) * uSunTint * lineW * 1.15;
          // iris ghosts
          vec2 axis = vec2(0.5) - uSunScreen.xy;
          const float gk[7] = float[7](0.45, 0.85, 1.25, 1.55, 1.9, 2.25, -0.35);
          const float gr[7] = float[7](0.018, 0.052, 0.012, 0.034, 0.085, 0.022, 0.12);
          const vec3 gc[7] = vec3[7](vec3(0.5, 0.8, 1.0), vec3(0.3, 0.55, 0.45), vec3(1.0, 0.8, 0.5), vec3(0.65, 0.45, 0.8), vec3(0.28, 0.42, 0.7), vec3(0.9, 0.55, 0.35), vec3(0.2, 0.28, 0.4));
          for (int i = 0; i < 7; i++) {
            vec2 gp = uSunScreen.xy + axis * gk[i];
            vec2 q = (uv - gp) * vec2(uAspect, 1.0);
            float s = octagon(q, gr[i]);
            float rim = s - octagon(q, gr[i] * 0.84);
            flare += gc[i] * (s * 0.014 + max(rim, 0.0) * 0.02) * uGhost;
          }
          // faint rainbow ring
          float rr = length((uv - 0.5 + axis * 0.2) * vec2(uAspect, 1.0));
          flare += max(vec3(0.0), vec3(exp(-pow((rr - 0.46) / 0.012, 2.0)), exp(-pow((rr - 0.475) / 0.012, 2.0)), exp(-pow((rr - 0.49) / 0.012, 2.0)))) * 0.006 * uGhost;
          flare += uSunTint * dirt * exp(-d * 3.4) * 0.045;
          col += flare * sunVis;
        }

        float avg = texture(uMeter, vec2(0.5)).r;
        float autoE = clamp(pow(0.16 / max(avg, 1e-4), 0.42), 0.55, 1.9);
        float E = uExposure * mix(1.0, autoE, uAutoAmt);
        col *= E;

        // natural lens vignetting
        float vig = 1.0 / pow(1.0 + r2 * uVig, 2.0);
        col *= vig;

        vec3 c = agx(col);
        // look: a touch more contrast and saturation than base AgX
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = pow(max(c, 0.0), vec3(1.22));
        c = l * 0.06 + c * 0.985;
        float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = l2 + (c - l2) * 1.24;
        c = agxEotf(max(c, 0.0));
        c = clamp(c, 0.0, 1.0);

        // grade: cool shadows, warm highlights
        float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c += vec3(-0.010, 0.002, 0.016) * smoothstep(0.45, 0.03, g) * smoothstep(0.0, 0.07, g);
        c *= mix(vec3(1.0), vec3(1.045, 1.005, 0.945), smoothstep(0.45, 0.95, g) * uWarm);
        // gentle S-curve, true blacks
        c = max(c - 0.006, 0.0) / 0.994;
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);

        c = mix(c, vec3(1.0), uWhite);
        c *= uFade;
        o = vec4(c, 1.0);
      }`, {
      uHdr: { value: null }, uBloom: { value: null }, uBloomWide: { value: null }, uStreak: { value: null },
      uDirt: { value: null }, uMeter: { value: null }, uExposure: { value: 1 }, uBloomStr: { value: 0.045 },
      uStreakStr: { value: 0.06 }, uDirtStr: { value: 0.2 }, uCA: { value: 0.0022 }, uVig: { value: 0.16 },
      uAspect: { value: 16 / 9 }, uAutoAmt: { value: 0.6 }, uWhite: { value: 0 }, uGhost: { value: 1 },
      uFade: { value: 1 }, uWarm: { value: 1 }, uSunScreen: { value: V3(0.5, 0.5, 0) }, uSunTint: { value: V3(1, 0.93, 0.82) },
      uOcc: { value: null }, uHasOcc: { value: 0 },
    });

    // output: filtered downsample, grain, dither
    this.output = makePass(/* glsl */ `
      ${GLSL_COMMON}
      in vec2 vUv;
      uniform sampler2D uTex;
      uniform vec2 uTexel;       // source texel
      uniform float uScale, uFrame, uGrain, uFxaa;
      layout(location = 0) out vec4 o;
      vec3 S(vec2 uv) { return texture(uTex, uv).rgb; }
      float L(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
      vec3 fxaa(vec2 uv) {
        vec3 m = S(uv);
        vec3 nw = S(uv + vec2(-1, 1) * uTexel), ne = S(uv + vec2(1, 1) * uTexel);
        vec3 sw = S(uv + vec2(-1, -1) * uTexel), se = S(uv + vec2(1, -1) * uTexel);
        float lm = L(m), lnw = L(nw), lne = L(ne), lsw = L(sw), lse = L(se);
        float lmin = min(lm, min(min(lnw, lne), min(lsw, lse)));
        float lmax = max(lm, max(max(lnw, lne), max(lsw, lse)));
        if (lmax - lmin < max(0.03, lmax * 0.11)) return m;
        vec2 dir = vec2(-((lnw + lne) - (lsw + lse)), (lnw + lsw) - (lne + lse));
        float reduce = max((lnw + lne + lsw + lse) * 0.03, 1.0 / 128.0);
        float inv = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
        dir = clamp(dir * inv, -6.0, 6.0) * uTexel;
        vec3 a = 0.5 * (S(uv + dir * (1.0 / 3.0 - 0.5)) + S(uv + dir * (2.0 / 3.0 - 0.5)));
        vec3 b = a * 0.5 + 0.25 * (S(uv - dir * 0.5) + S(uv + dir * 0.5));
        float lb = L(b);
        return (lb < lmin || lb > lmax) ? a : b;
      }
      void main() {
        vec3 c;
        if (uScale > 1.05) {
          // 4x4 tent-ish resampling for supersampled sources
          vec3 acc = vec3(0.0);
          float wsum = 0.0;
          vec2 outTexel = uTexel * uScale;
          for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
            vec2 d = (vec2(x, y) - 1.5) / 4.0 * 1.35;
            float w = max(0.0, 1.0 - abs(d.x) * 1.5) * max(0.0, 1.0 - abs(d.y) * 1.5);
            acc += S(vUv + d * outTexel) * w;
            wsum += w;
          }
          c = acc / wsum;
          // mild unsharp to recover micro-contrast lost in the resample
          vec3 blur = 0.25 * (S(vUv + vec2(outTexel.x, 0)) + S(vUv - vec2(outTexel.x, 0)) + S(vUv + vec2(0, outTexel.y)) + S(vUv - vec2(0, outTexel.y)));
          c = max(c + (c - blur) * 0.10, 0.0);
        } else if (uFxaa > 0.5) c = fxaa(vUv);
        else c = S(vUv);
        // film grain: luminance-weighted, finest in the mid tones
        vec2 px = gl_FragCoord.xy;
        float n1 = hash13(vec3(px, uFrame * 1.37 + 1.0));
        float n2 = hash13(vec3(px * 0.5 + 17.0, uFrame * 2.11 + 5.0));
        float grain = (n1 - 0.5) * 0.75 + (n2 - 0.5) * 0.45;
        float l = L(c);
        float amt = uGrain * (0.35 + 1.0 * l * (1.0 - l) * 2.2);
        c += grain * amt * smoothstep(0.0, 0.025, l + 0.004);
        // triangular dither against banding
        float d1 = hash13(vec3(px + 71.0, uFrame)), d2 = hash13(vec3(px + 143.0, uFrame + 3.0));
        c += (d1 + d2 - 1.0) / 255.0;
        o = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uScale: { value: 1 }, uFrame: { value: 0 }, uGrain: { value: 0.028 }, uFxaa: { value: 0 } });
  }

  resize(w, h) {
    if (w === this.w && h === this.h) return;
    this.dispose();
    this.w = w; this.h = h;
    this.accum = makeRT(w, h);
    this.dofRT = makeRT(w, h);
    this.ldr = makeRT(w, h);
    this.down = []; this.up = [];
    let bw = w, bh = h;
    for (let i = 0; i < 7; i++) {
      bw = Math.max(2, Math.floor(bw / 2));
      bh = Math.max(2, Math.floor(bh / 2));
      this.down.push(makeRT(bw, bh));
      this.up.push(makeRT(bw, bh));
    }
    this.streakA = makeRT(Math.floor(w / 4), Math.floor(h / 4));
    this.streakB = makeRT(Math.floor(w / 4), Math.floor(h / 4));
    this.meter = makeRT(1, 1, { type: THREE.HalfFloatType });
    if (!this.dirt) {
      this.dirt = makeRT(1024, 576, { type: THREE.UnsignedByteType });
      this.dirtPass.render(this.dirt);
    }
  }

  dispose() {
    const all = [this.accum, this.dofRT, this.ldr, this.streakA, this.streakB, this.meter, ...this.down, ...this.up];
    all.forEach((rt) => rt && rt.dispose());
  }

  beginAccum() {
    clearTarget(this.accum, 0x000000, 0);
  }

  addSample(hdrTex, distTex, weight) {
    const u = this.accumPass.u;
    u.uTex.value = hdrTex;
    u.uDist.value = distTex;
    u.uHasDist.value = distTex ? 1 : 0;
    u.uWeight.value = weight;
    this.accumPass.render(this.accum);
  }

  // params: exposure, bloom, streak, dirt, ghost, ca, vignette, white, fade,
  // sun {x,y,vis}, dof {focus, cocScale, maxPx, depth}, frame, grain
  finish(p, outTarget) {
    let src = this.accum;
    if (p.dof && p.dof.maxPx > 0.7) {
      const u = this.dofPass.u;
      u.uTex.value = this.accum.texture;
      u.uDepth.value = p.dof.depth;
      u.uTexel.value.set(1 / this.w, 1 / this.h);
      u.uFocus.value = p.dof.focus;
      u.uCocScale.value = p.dof.cocScale;
      u.uMaxPx.value = p.dof.maxPx;
      this.dofPass.render(this.dofRT);
      src = this.dofRT;
    }
    // bloom pyramid
    let prev = src;
    for (let i = 0; i < this.down.length; i++) {
      this.downPass.u.uTex.value = prev.texture;
      this.downPass.u.uTexel.value.set(1 / prev.width, 1 / prev.height);
      this.downPass.u.uKaris.value = i === 0 ? 1 : 0;
      this.downPass.render(this.down[i]);
      prev = this.down[i];
    }
    let low = this.down[this.down.length - 1];
    for (let i = this.down.length - 2; i >= 0; i--) {
      this.upPass.u.uLow.value = low.texture;
      this.upPass.u.uHigh.value = this.down[i].texture;
      this.upPass.u.uTexel.value.set(1 / low.width, 1 / low.height);
      this.upPass.u.uRadius.value = 0.62;
      this.upPass.render(this.up[i]);
      low = this.up[i];
    }
    // anamorphic streak
    this.streakBright.u.uTex.value = this.down[1].texture;
    this.streakBright.u.uThresh.value = 5.0 / Math.max(p.exposure, 0.2);
    this.streakBright.render(this.streakA);
    let a = this.streakA, b = this.streakB;
    for (const step of [1.5, 6, 20, 44]) {
      this.streakBlur.u.uTex.value = a.texture;
      this.streakBlur.u.uStep.value = step / 480;
      this.streakBlur.render(b);
      const t = a; a = b; b = t;
    }
    this.meterPass.u.uTex.value = this.down[4].texture;
    this.meterPass.render(this.meter);

    const u = this.composite.u;
    u.uHdr.value = src.texture;
    u.uBloom.value = this.up[0].texture;
    u.uBloomWide.value = this.up[3].texture;
    u.uStreak.value = a.texture;
    u.uDirt.value = this.dirt.texture;
    u.uMeter.value = this.meter.texture;
    u.uExposure.value = p.exposure;
    u.uAutoAmt.value = p.autoAmt ?? 0.6;
    u.uBloomStr.value = p.bloom ?? 0.045;
    u.uStreakStr.value = p.streak ?? 0.05;
    u.uDirtStr.value = p.dirt ?? 0.12;
    u.uCA.value = p.ca ?? 0.0022;
    u.uVig.value = p.vignette ?? 0.2;
    u.uWhite.value = p.white ?? 0;
    u.uFade.value = p.fade ?? 1;
    u.uGhost.value = p.ghost ?? 1;
    u.uWarm.value = p.warm ?? 1;
    u.uAspect.value = this.w / this.h;
    if (p.sun) u.uSunScreen.value.set(p.sun.x, p.sun.y, p.sun.vis);
    else u.uSunScreen.value.set(0.5, 0.5, 0);
    if (p.sunTint) u.uSunTint.value.copy(p.sunTint);
    else u.uSunTint.value.set(1, 0.93, 0.82);
    u.uOcc.value = p.occlusion || null;
    u.uHasOcc.value = p.occlusion ? 1 : 0;
    this.composite.render(this.ldr);

    const out = this.output.u;
    const outW = outTarget ? outTarget.width : renderer.domElement.width;
    out.uTex.value = this.ldr.texture;
    out.uTexel.value.set(1 / this.w, 1 / this.h);
    out.uScale.value = this.w / outW;
    out.uFrame.value = p.frame ?? 0;
    out.uGrain.value = p.grain ?? 0.026;
    out.uFxaa.value = p.fxaa ? 1 : 0;
    this.output.render(outTarget || null);
  }
}
