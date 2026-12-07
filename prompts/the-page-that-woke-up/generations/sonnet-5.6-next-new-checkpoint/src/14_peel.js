/* the page comes unstuck: a sheet of position-based dynamics (Mueller et al. 2007), stuck to the plane
   until a peel front passes, then free, with the stiffness of a thin pane of glass.
   Simulated once at load in fixed steps, so any moment can be revisited and every render agrees. */
const Peel = (() => {
  const NX = 25, NY = 45, Y0 = -2200, Y1 = 1400;
  const STEP = 1 / 480, FPS = 60, ITER = 4;
  // pull of the passing front and grip on the lifted corner (page px/s^2), pane stiffness (1/s^2)
  const PULL = 12000, GRIP = 20000, FLAT = 18;

  function create(THREE, dir) {
    const K = dir.K;
    const T0 = K.tilt0, DUR = 3.5, FADE = 0.9;
    const W = V.w + 80, dx = W / (NX - 1), dy = (Y1 - Y0) / (NY - 1);
    const N = NX * NY;
    const pos = new Float64Array(N * 3), prev = new Float64Array(N * 3), rest = new Float64Array(N * 3), invm = new Float64Array(N), free = new Float64Array(N);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      rest[k * 3] = -W / 2 + i * dx; rest[k * 3 + 1] = Y0 + j * dy; rest[k * 3 + 2] = 0;
    }
    pos.set(rest); prev.set(rest);

    // distance constraints: stretch, shear and bending (every second neighbour)
    const links = [];
    const link = (a, b, k) => links.push([a * 3, b * 3, Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1]), k]);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = j * NX + i;
      if (i + 1 < NX) link(a, a + 1, 0.9);
      if (j + 1 < NY) link(a, a + NX, 0.9);
      if (i + 1 < NX && j + 1 < NY) { link(a, a + NX + 1, 0.55); link(a + 1, a + NX, 0.55); }
      if (i + 2 < NX) link(a, a + 2, 0.5);
      if (j + 2 < NY) link(a, a + 2 * NX, 0.5);
    }
    // the front starts at the lower right corner of the window and crosses to the top left
    const cornerX = V.w / 2, cornerY = -V.h / 2;
    const when = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      const d = Math.hypot(rest[k * 3] - cornerX, (rest[k * 3 + 1] - cornerY) * 0.85);
      when[k] = d / 1500;
    }

    const frames = Math.round(DUR * FPS) + 1;
    const field = new Float32Array(frames * N);
    const m = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
    const centre = new THREE.Vector3();
    const accel = new THREE.Vector3(), a0 = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), inv = new THREE.Quaternion();

    // how hard the page itself is being swung, in its own frame
    function swing(t) {
      const h = 1 / 60;
      m[0].copy(dir.at(t - h).matrix); m[1].copy(dir.at(t).matrix);
      inv.copy(dir.S.quat).invert();
      m[2].copy(dir.at(t + h).matrix);
      centre.set(0, -600, 0);
      a0.copy(centre).applyMatrix4(m[0]); a1.copy(centre).applyMatrix4(m[1]); a2.copy(centre).applyMatrix4(m[2]);
      accel.copy(a0).add(a2).addScaledVector(a1, -2).divideScalar(h * h);
      return accel.applyQuaternion(inv);
    }

    const stepsPerFrame = Math.round(1 / (FPS * STEP));
    let az = 0;
    for (let f = 0; f < frames; f++) {
      if (f > 0) {
        for (let s = 0; s < stepsPerFrame; s++) {
          const tau = (f - 1) / FPS + (s + 1) * STEP;
          if (s === 0) az = -swing(T0 + tau).z;
          const damp = Math.exp(-2.4 * STEP);
          // a fingertip takes the corner, holds it while the front runs on, then lets go
          const grip = GRIP * U.smooth(0, 0.35, tau) * (1 - U.smooth(1.0, 1.5, tau));
          for (let k = 0; k < N; k++) {
            const o = k * 3, u = tau - when[k] * 1.1;
            if (u <= 0) continue;
            free[k] = Math.min(1, u / 0.25);
            const reach = Math.exp(-when[k] * 0.85);
            // the pull that unsticks it, then the pane's own wish to lie flat again
            let fz = PULL * reach * Math.exp(-((u - 0.2) * (u - 0.2)) / 0.028) + grip * Math.exp(-when[k] * 2.4) + az * 0.9 - FLAT * (pos[o + 2] - rest[o + 2]);
            const vx = (pos[o] - prev[o]) * damp, vy = (pos[o + 1] - prev[o + 1]) * damp, vz = (pos[o + 2] - prev[o + 2]) * damp;
            prev[o] = pos[o]; prev[o + 1] = pos[o + 1]; prev[o + 2] = pos[o + 2];
            pos[o] += vx + (rest[o] - pos[o]) * 30 * STEP * STEP;
            pos[o + 1] += vy + (rest[o + 1] - pos[o + 1]) * 30 * STEP * STEP;
            pos[o + 2] += vz + fz * STEP * STEP;
          }
          for (let k = 0; k < N; k++) invm[k] = free[k];
          for (let it = 0; it < ITER; it++) {
            for (const [a, b, len, stiff] of links) {
              const wa = invm[a / 3], wb = invm[b / 3], w = wa + wb;
              if (w === 0) continue;
              const ex = pos[b] - pos[a], ey = pos[b + 1] - pos[a + 1], ez = pos[b + 2] - pos[a + 2];
              const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
              if (d < 1e-9) continue;
              const c = (d - len) / d / w * stiff;
              pos[a] += ex * c * wa; pos[a + 1] += ey * c * wa; pos[a + 2] += ez * c * wa;
              pos[b] -= ex * c * wb; pos[b + 1] -= ey * c * wb; pos[b + 2] -= ez * c * wb;
            }
          }
        }
      }
      // it has settled by the end of the window: ease the last of it to exactly flat
      const tau = f / FPS, calm = 1 - U.smoother(DUR - FADE, DUR, tau);
      for (let k = 0; k < N; k++) field[f * N + k] = (pos[k * 3 + 2]) * calm;
    }

    const data = new Float32Array(N);
    const texture = new THREE.DataTexture(data, NX, NY, THREE.RedFormat, THREE.FloatType);
    texture.needsUpdate = true;
    const uniforms = { uPeel: { value: texture }, uPeelOn: { value: 0 }, uPeelGrid: { value: new THREE.Vector4(-W / 2, Y0, 1 / dx, 1 / dy) } };

    const span = t => {
      const x = (t - T0) * FPS;
      if (x <= 0 || x >= frames - 1) return null;
      const f = Math.floor(x);
      return [f, x - f];
    };
    function setTime(t) {
      const s = span(t);
      uniforms.uPeelOn.value = s ? 1 : 0;
      if (!s) return;
      const [f, u] = s;
      for (let k = 0; k < N; k++) data[k] = field[f * N + k] * (1 - u) + field[(f + 1) * N + k] * u;
      texture.needsUpdate = true;
    }
    // height of the sheet above its plane at a point of the page, at any time
    function height(x, y, t) {
      const s = span(t);
      if (!s) return 0;
      const [f, u] = s;
      const gx = U.clamp((x + W / 2) / dx, 0, NX - 1.001), gy = U.clamp((y - Y0) / dy, 0, NY - 1.001);
      const i = Math.floor(gx), j = Math.floor(gy), a = gx - i, b = gy - j, k = j * NX + i;
      const at = fr => (field[fr * N + k] * (1 - a) + field[fr * N + k + 1] * a) * (1 - b) + (field[fr * N + k + NX] * (1 - a) + field[fr * N + k + NX + 1] * a) * b;
      return at(f) * (1 - u) + at(f + 1) * u;
    }
    const normal = (x, y, t, out) => out.set(-(height(x + 40, y, t) - height(x - 40, y, t)) / 80, -(height(x, y + 40, t) - height(x, y - 40, t)) / 80, 1).normalize();

    let peak = 0;
    for (const v of field) peak = Math.max(peak, Math.abs(v));
    return { uniforms, setTime, height, normal, peak, from: T0, to: T0 + DUR, grid: [NX, NY], step: STEP };
  }

  // the same lookup for vertex shaders
  const GLSL = `
    uniform sampler2D uPeel; uniform float uPeelOn; uniform vec4 uPeelGrid;
    float peelTexel(vec2 xy){
      vec2 g = clamp((xy - uPeelGrid.xy) * uPeelGrid.zw, vec2(0.0), vec2(${NX - 1}.0 - 0.001, ${NY - 1}.0 - 0.001));
      ivec2 i = ivec2(g); vec2 f = g - vec2(i);
      float a = texelFetch(uPeel, i, 0).r, b = texelFetch(uPeel, i + ivec2(1, 0), 0).r;
      float c = texelFetch(uPeel, i + ivec2(0, 1), 0).r, d = texelFetch(uPeel, i + ivec2(1, 1), 0).r;
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    vec3 peelNormal(vec2 xy){
      float x = peelTexel(xy + vec2(40.0, 0.0)) - peelTexel(xy - vec2(40.0, 0.0));
      float y = peelTexel(xy + vec2(0.0, 40.0)) - peelTexel(xy - vec2(0.0, 40.0));
      return normalize(vec3(-x / 80.0, -y / 80.0, 1.0));
    }`;
  return { create, GLSL };
})();
