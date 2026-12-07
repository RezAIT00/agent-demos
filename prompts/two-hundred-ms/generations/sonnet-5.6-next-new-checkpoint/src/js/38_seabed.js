// ------------------------------------------------------------------ scene: the Atlantic floor (m)
const SEABED = (() => {
  const smoothS = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const baseY = (s) => -14 * smoothS(0, 31, s) + 11 * smoothS(68, 92, s) - 4.2 * Math.exp(-(((s - 101) / 6.5) ** 2));
  const cableX = (s) => (0.32 * Math.sin(s * 0.07) + 0.17 * Math.sin(s * 0.23 + 1) - 0.17 * Math.sin(1)) * smoothS(0.1, 2.5, s);

  // distance along the cable under the lens, height above the floor, side offset
  const KT = [24.6, 25.0, 25.6, 26.4, 27.2, 28.0, 28.7, 29.35, 29.9, 30.5, 31.1, 31.9, 32.5, 33.0, 33.5];
  const S = catmull(KT, [0, 0.75, 6.2, 16, 28, 36.6, 46.2, 48.9, 53, 60, 70, 83, 93.5, 101.5, 109]);
  const H = catmull(KT, [0.036, 0.42, 2.3, 2.8, 2.4, 1.7, 1.05, 0.78, 1.3, 2.6, 3.4, 4.2, 3.3, 2.3, 1.0]);
  const X = catmull(KT, [0.052, 0.4, 1.4, 1.0, -0.5, 0.7, 1.05, 1.0, 1.2, 1.7, -1.1, 0.8, 0.5, 0.1, 0]);

  const camAt = (t) => {
    const s = S(t), h = H(t), x = X(t) + cableX(s);
    const start = 1 - smoothS(24.6, 25.0, t);
    const p = [x, baseY(s) + h + 0.012, -s + 0.004 * start];
    // look ahead along the cable, closer when low
    const ahead = lerp(0.05, 11, smoothS(24.6, 25.7, t));
    let q = [cableX(s + ahead), baseY(s + ahead) + 0.012, -(s + ahead)];
    if (t < 25.3) {
      const k = smoothS(24.6, 25.3, t);
      q = V.lerp([cableX(s + 0.082), baseY(s) + 0.008, -(s + 0.082)], q, k);
    }
    // linger on the repeater
    const rep = [cableX(50), baseY(50) + 0.2, -50];
    q = V.lerp(q, rep, smoothS(28.5, 28.95, t) * (1 - smoothS(29.45, 29.85, t)));
    // look down into the rift at the chimneys
    const rift = smoothS(31.75, 32.3, t) * (1 - smoothS(32.8, 33.05, t));
    q = V.lerp(q, [cableX(103.5) + 0.2, baseY(103.5) + 0.9, -103.5], rift * 0.9);
    // glance up as the whale passes overhead
    const wh = whaleAt(t);
    const up = smoothS(29.85, 30.35, t) * (1 - smoothS(30.75, 31.15, t));
    q = V.lerp(q, [wh[0] + 2.5, wh[1] - 2.5, wh[2]], up * 0.84);
    let d = t < 25.2 ? Math.max(0.062, V.len(V.sub(q, p)) * lerp(0.71, 1, smoothS(24.6, 25.2, t))) : t > 28.7 && t < 29.6 ? V.len(V.sub(rep, p)) : 6;
    if (t > 32.95) {
      // dive back down onto the cable until its jacket fills the lens
      const k = smoothS(32.95, 33.5, t);
      const axis = (u) => [cableX(u), baseY(u) + 0.012, -u];
      const h0 = H(32.95);
      const hh = Math.exp(lerp(Math.log(h0), Math.log(0.0112), k));
      // ground speed falls with height, so the floor never turns into a smear
      const s0 = S(32.95), v0 = (S(32.95) - S(32.9)) / 0.05;
      const sd = s0 + (v0 * 0.14) * (1 - hh / h0);
      const w = smoothS(32.95, 33.2, t);
      const pe = V.add(axis(sd), [0, hh, 0]);
      p[0] = lerp(p[0], pe[0], w); p[1] = lerp(p[1], pe[1], w); p[2] = -sd;
      const reach = Math.exp(lerp(Math.log(8), Math.log(0.03), k));
      q = V.lerp(V.add(q, [0, 0, s - sd]), axis(sd + reach), w);
      d = Math.max(0.012, lerp(6, V.len(V.sub(q, p)), w));
    }
    return { p, q, f: lerp(46, 58, smoothS(24.6, 25.4, t)), d };
  };

  function whaleAt(t) {
    return [-9 + (t - 29.9) * 4.6, baseY(62) + 13.5 + 0.4 * Math.sin(t), -66 - (t - 29.9) * 2.0];
  }
  const fishAt = (t) => [cableX(40) - 0.8 + (t - 28.0) * 0.55, baseY(40) + 1.1 + 0.05 * Math.sin(t * 2.1), -40.3];

  // where our light is: it comes from behind and runs away from the lens, again and again
  const head = (t) => {
    const runs = [[25.05, 26.15], [26.75, 27.85], [28.75, 29.75], [31.25, 32.25], [32.55, 33.5]];
    for (const [a, b] of runs) {
      if (t >= a && t <= b) {
        const u = (t - a) / (b - a);
        return { s: S(t) - 5 + u * u * 32 + u * 10, g: smoothS(0, 0.08, u) * (1 - smoothS(0.8, 1, u)) };
      }
    }
    return { s: -100, g: 0 };
  };

  // ---- a siphonophore: a metre-long colony of glassy bells strung on one stem
  const siphonophore = () => {
    const N = 1500;
    const r = rng(91);
    const A = new Float32Array(N * 4), B = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      let u, kind, hang = 0, side = 0;
      if (i < 20) { u = (i / 20) * 0.24; kind = 0; side = i % 2 ? 1 : -1; }          // swimming bells
      else if (i < 360) { u = 0.22 + ((i - 20) / 340) * 0.78; kind = 1; }           // the stem
      else { const k = Math.floor((i - 360) / 38); u = 0.27 + k * 0.025; kind = 2; hang = ((i - 360) % 38) / 38; }
      A.set([u, side, r() - 0.5, kind], i * 4);
      B.set([hang, r(), r(), r()], i * 4);
    }
    const geo = quadGeometry(N, { aA: A, aB: B });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aA, aB;
      uniform vec3 uC;
      out vec2 vUv; out float vZ, vKind, vA; out vec3 vCol;
      void main() {
        float u = aA.x, kind = aA.w;
        vec3 wp = uC + vec3((u - 0.5) * 3.4, sin(u * 5.2 + uTime * 0.7) * 0.42 + u * u * 0.6, sin(u * 8.0 - uTime * 0.5) * 0.4);
        float rad = 0.011;
        if (kind < 0.5) {
          wp += vec3(0.0, aA.y * 0.05, aA.y * 0.035);
          rad = 0.045 + 0.03 * sin(u / 0.24 * 2.6 + 0.35);
        } else if (kind > 1.5) {
          float hang = aB.x;
          float len = 0.18 + 0.55 * fract(u * 17.3);
          wp += vec3(sin(hang * 7.0 + uTime * 0.9 + u * 41.0) * 0.07 * hang - hang * hang * 0.22, -hang * len, cos(hang * 5.0 + u * 23.0) * 0.05 * hang);
          rad = 0.0045 + 0.008 * step(0.86, aB.y);
        } else rad = 0.007 + 0.011 * step(0.9, aB.y);
        vec3 v = toView(wp);
        float px = 2.0 * uTanFov * max(v.z, 0.05) / uRes.y;
        float R = max(rad, px);
        v.xy += position.xy * R;
        vUv = position.xy; vZ = v.z; vKind = kind;
        float pulse = 0.6 + 0.4 * sin(u * 22.0 - uTime * 4.0);
        vA = min(1.0, rad / R) * pulse * exp(-v.z * 0.05);
        vCol = mix(vec3(0.12, 0.55, 1.0), vec3(0.16, 1.0, 0.75), aB.z * 0.6) + (kind > 1.5 ? vec3(0.5, 0.1, 0.2) : vec3(0.0));
        gl_Position = project(v);
      }`, `
      in vec2 vUv; in float vZ, vKind, vA; in vec3 vCol;
      void main() {
        float r = length(vUv);
        float shape = vKind < 0.5 ? smoothstep(1.0, 0.86, r) * (0.14 + 0.86 * smoothstep(0.55, 0.9, r)) + 0.25 * smoothstep(0.35, 0.0, r) : smoothstep(1.0, 0.0, r);
        o = vec4(vCol * shape * vA * (vKind < 0.5 ? 0.5 : 0.35) * visible(vZ, 0.3), 0.0);
      }`, { uC: { value: new THREE.Vector3(cableX(60) + 4.6, baseY(60) + 3.3, -61.5) } });
    return new THREE.Mesh(geo, mat);
  };

  let overlay, sipho;
  registerScene('seabed', {
    tiles: 4,
    uniforms: () => ({
      uHead: { value: -100 }, uHeadGain: { value: 0 }, uLamp: { value: new THREE.Vector3() }, uLampDir: { value: new THREE.Vector3(0, -0.4, -1) }, uLampPow: { value: 100 },
      uFish: { value: new THREE.Vector3() }, uWhale: { value: new THREE.Vector3() }, uSwim: { value: 0 }, uLow: { value: 0 }, uFill: { value: 0 }, uUp: { value: 0 },
    }),
    init() {
      sipho = siphonophore();
      overlay = {
        near: CABLE.snow(1800, 1.2, 0.0016, 0.55, 61), far: CABLE.snow(3500, 16, 0.011, 0.34, 62), carried: CABLE.snow(1500, 0.13, 0.00014, 0.5, 51),
      };
      overlay.scene = makeOverlayScene([overlay.carried, overlay.near, overlay.far, sipho]);
    },
    update(u, layer) {
      const t = layer.t, c = layer.cam;
      const h = head(t);
      u.uHead.value = h.s; u.uHeadGain.value = h.g;
      const fwd = V.norm(V.sub(c.q, c.p));
      const low = 1 - smoothS(24.62, 25.25, t);
      const scale = lerp(1, 0.12, low);
      const dive0 = 1 - 0.97 * smoothS(32.95, 33.45, t);
      const off = [-0.9 * scale * dive0, 1.1 * scale * dive0, 0.2 * scale * dive0];
      u.uLamp.value.set(c.p[0] + off[0], c.p[1] + off[1], c.p[2] + off[2]);
      const aim = V.norm(V.sub(V.add(c.p, V.mul(fwd, lerp(7, 0.07, low) * Math.max(dive0, 0.01))), [u.uLamp.value.x, u.uLamp.value.y, u.uLamp.value.z]));
      u.uLampDir.value.set(...aim);
      const near = smoothS(28.5, 29.0, t) * (1 - smoothS(29.5, 29.9, t));
      const far = smoothS(25.4, 26.1, t) * (1 - smoothS(26.8, 27.5, t));
      const dive = smoothS(32.7, 33.4, t);
      const cruise = lerp(150, 2.4, low) * (1 - 0.6 * near) * (1 + 1.1 * far) * (1 + 0.45 * smoothS(31.0, 31.7, t) + 0.9 * smoothS(31.9, 32.3, t) * (1 - smoothS(32.7, 33.0, t)));
      // stopped down as we skim the first crest, so the pale mud keeps its texture
      const skim = 1 - 0.48 * smoothS(24.75, 25.05, t) * (1 - smoothS(25.3, 25.95, t));
      u.uLampPow.value = dive > 0 ? Math.exp(lerp(Math.log(cruise), Math.log(5), dive)) : cruise * skim;
      u.uLow.value = low;
      const ridge = smoothS(30.9, 31.6, t);
      u.uFill.value = (0.32 * smoothS(24.9, 25.8, t) + 0.34 * far + 1.55 * ridge) * (1 - 0.6 * near) * (1 - 0.7 * smoothS(33.0, 33.45, t));
      u.uUp.value = smoothS(29.75, 30.3, t) * (1 - smoothS(30.8, 31.25, t));
      u.uFish.value.set(...fishAt(t));
      u.uWhale.value.set(...whaleAt(t));
      u.uSwim.value = t;
    },
    overlay(engine, layer, target, jitter) {
      overlay.near.visible = layer.t < 29.9 && layer.t > 24.75;
      overlay.carried.visible = layer.t < 24.95;
      const prev = camAt(layer.t - 0.0014);
      const b = camBasis(prev.p, prev.q, prev.r || 0, prev.up || [0, 1, 0]);
      return drawOverlay(engine, overlay.scene, layer, target, jitter, (u) => {
        if (!u.uStretch) return;
        u.uStretch.value = 1;
        u.uPrevRo.value.set(...prev.p);
        u.uPrevM.value.set(b.r[0], b.u[0], b.f[0], b.r[1], b.u[1], b.f[1], b.r[2], b.u[2], b.f[2]);
      });
    },
  });
  return { camAt };
})();
