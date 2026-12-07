// ------------------------------------------------------------------ scene: 3D NAND flash (nm)
const NAND = (() => {
  const NEW = PACKET.countAfter, OLD = PACKET.countBefore;
  const ELECTRONS = 18;           // per programmed cell; real cells hold some tens per level
  const path = track([
    { t: 41.20, p: [4600, 7500, 6000], q: [900, 3300, -500], f: 48 },
    { t: 41.62, p: [1000, 2500, 2900], q: [150, 1000, 0], f: 46 },
    { t: 41.98, p: [150, 190, 640], q: [4, 14, 0], f: 42 },
    { t: 42.35, p: [74, 40, 262], q: [1, 2, 0], f: 40 },
    { t: 43.05, p: [-52, 22, 238], q: [0, 3, 0], f: 40 },
    { t: 43.62, p: [170, 130, 2380], q: [100, 18, 0], f: 44 },
    { t: 44.20, p: [700, 1250, 4300], q: [100, 620, 0], f: 46 },
  ]);
  const camAt = (t) => { const c = path(t); c.d = Math.max(60, V.len(V.sub(c.q, c.p))); return c; };
  const start = (k) => T.nandStart + (k * (T.nandDone - T.nandStart - 0.14)) / (ELECTRONS - 1);

  // electrons: they gather in the channel, cross the tunnel oxide one at a time, and stay
  const electrons = () => {
    const rows = [];
    const r = rng(1234);
    for (let i = 0; i < 16; i++) {
      for (const [value, y0, old] of [[NEW, 0, 0], [OLD, 45, 1]]) {
        if ((value >> (15 - i)) & 1) continue;           // erased cells stay empty
        const xc = (i - 7) * 200;
        for (let k = 0; k < ELECTRONS; k++) {
          const side = k % 2 ? 1 : -1;
          const row = Math.floor(k / 2);
          // an even, countable column on each side of the hole
          const y = y0 + (row - (ELECTRONS / 2 - 1) / 2) * 2.7 + (r() - 0.5) * 0.9;
          const depth = 43.0 + (r() * 3.6);
          rows.push([xc, side * depth, y, old ? -10 : start(k) + (i === 7 ? 0 : (r() - 0.5) * 0.03), old, r()]);
        }
      }
    }
    const N = rows.length;
    const A = new Float32Array(N * 4), B = new Float32Array(N * 4);
    rows.forEach(([xc, dx, y, t0, old, seed], i) => { A.set([xc, dx, y, t0], i * 4); B.set([old, seed, 0, 0], i * 4); });
    const geo = quadGeometry(N * 1, { aA: A, aB: B });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aA, aB;
      out vec2 vUv; out vec3 vCol; out float vZ, vCore;
      void main() {
        float xc = aA.x, dx = aA.y, y = aA.z, t0 = aA.w, old = aB.x, seed = aB.y;
        float side = sign(dx);
        float rest = abs(dx);
        float u = clamp((uTime - t0) / 0.14, 0.0, 1.0);
        // waiting in the channel, then through the barrier in one clean step
        float waiting = old > 0.5 ? 0.0 : 1.0 - step(0.001, u);
        float rad = mix(27.5, rest, smoothstep(0.1, 0.75, u));
        vec3 wp = vec3(xc + side * rad, y, 4.6);
        wp.y += waiting * sin(uTime * 5.0 + seed * 40.0) * 3.5 + (1.0 - waiting) * sin(uTime * 3.1 + seed * 60.0) * 0.18;
        wp.x += waiting * sin(uTime * 4.1 + seed * 23.0) * 3.0;
        float born = old > 0.5 ? 1.0 : smoothstep(41.7, 42.0, uTime);
        float flash = old > 0.5 ? 0.0 : exp(-pow((uTime - t0 - 0.07) / 0.045, 2.0));
        vec3 v = toView(wp);
        float px = 2.0 * uTanFov * v.z / uRes.y;
        float R = 1.4;
        float Rq = max(R * (3.6 + flash * 3.0), px * 2.0);
        v.xy += position.xy * Rq;
        vUv = position.xy;
        vCore = max(R, px * 0.7) / Rq;
        vec3 warm = vec3(1.0, 0.56, 0.16), cold = vec3(0.32, 0.55, 1.0);
        vec3 c = old > 0.5 ? cold * 0.42 : mix(vec3(0.75, 0.85, 1.0) * 0.55, warm * 1.5, smoothstep(0.0, 1.0, u));
        c *= 1.0 + flash * 2.2;
        float fade = min(1.0, pow(R * 2.2 / max(px, 1e-4), 1.3));
        vCol = c * born * fade;
        vZ = v.z;
        gl_Position = project(v);
      }`, `
      in vec2 vUv; in vec3 vCol; in float vZ, vCore;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float core = smoothstep(vCore, vCore * 0.55, r);
        float halo = exp(-r * r / (vCore * vCore * 3.2)) * 0.4 * (1.0 - smoothstep(0.7, 1.0, r));
        float shade = 1.0 - 0.45 * smoothstep(0.0, vCore, length(vUv - vec2(-vCore * 0.3, vCore * 0.3)));
        o = vec4(vCol * (core * shade * 1.5 + halo) * visible(vZ, 9.0), 0.0);
      }`, {});
    return new THREE.Mesh(geo, mat);
  };

  let overlay;
  registerScene('nand', {
    tiles: 3,
    uniforms: () => ({ uFill: { value: 0 }, uNew: { value: NEW }, uOld: { value: OLD } }),
    init() { overlay = makeOverlayScene([electrons()]); },
    update(u, layer) {
      u.uFill.value = clamp((layer.t - T.nandStart - 0.1) / (T.nandDone - T.nandStart - 0.1), 0, 1);
    },
    overlay(engine, layer, target, jitter) { return drawOverlay(engine, overlay, layer, target, jitter); },
  });
  return { camAt, start, ELECTRONS };
})();
