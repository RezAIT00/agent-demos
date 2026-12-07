/* the film as the mind lives it: cursor, body and mind run once, in a closed loop, at load.
   Stage times are the moments wakefulness crosses its thresholds. */
const Story = (() => {
  const FPS = 60, LEN = 60;

  async function simulate(model, flat, { thresholds = Mind.THRESHOLDS, seed = 7, record = true } = {}) {
    const body = Body.create(model, flat);
    const cursorAt = Cursor.build(body.anchors);
    const mind = Mind.create(seed);
    const N = LEN * FPS + 1;
    const T = [null, null, null, null, null, null];   // notice, inward, break out, world, bloom, home
    const trace = { wake: new Float32Array(N), lossC: new Float32Array(N), lossS: new Float32Array(N), errC: new Float32Array(N), progress: new Float32Array(N), stim: new Float32Array(N), selfAcc: new Float32Array(N), att: new Float32Array(N * 3), pred: new Float32Array(N * 2) };
    const FLATN = 15 * FPS;
    const snaps = record ? new Float32Array(FLATN * body.stride) : null;
    const h = 1 / 240;
    for (let n = 0; n < N; n++) {
      const t = n / FPS;
      const c = cursorAt(t), a = cursorAt(t - h), b = cursorAt(t + h);
      const cur = { x: c.x, y: c.y, vx: (b.x - a.x) / (2 * h), vy: (b.y - a.y) / (2 * h), present: c.present, press: c.press, click: c.click };
      if (!cur.present) { cur.vx = 0; cur.vy = 0; }
      const awake = T[0] === null ? -1 : t - T[0];
      if (n < FLATN) body.step(t, cur, awake);
      else body.step(t, cur, awake, { autoScroll: false });
      mind.sense({ x: cur.x / (V.w / 2) - 1, y: cur.y / (V.h / 2) - 1, vx: cur.vx / (V.w / 2), vy: cur.vy / (V.h / 2), present: cur.present, click: cur.click }, body.features());
      body.attend(mind.state, cur, body.st.scroll);
      const s = mind.state;
      for (let k = 0; k < 5; k++) if (T[k] === null && s.wake >= thresholds[k] && (k === 0 || T[k - 1] !== null)) T[k] = t;
      // it senses the visitor about to leave: its own prediction heads for the edge
      if (T[4] !== null && T[5] === null && t > T[4] + 4 && s.pred[0] > 0.2) T[5] = t;
      trace.wake[n] = s.wake; trace.lossC[n] = s.lossC; trace.lossS[n] = s.lossS; trace.errC[n] = s.errCursor;
      trace.progress[n] = s.progress; trace.stim[n] = s.stim; trace.selfAcc[n] = s.selfAcc;
      trace.att[n * 3] = body.st.att[0]; trace.att[n * 3 + 1] = body.st.att[1]; trace.att[n * 3 + 2] = body.st.attI;
      trace.pred[n * 2] = s.pred[0]; trace.pred[n * 2 + 1] = s.pred[1];
      if (record && n < FLATN) body.snapshot(snaps, n * body.stride);
      if (n % 240 === 239) await U.yieldFrame();
    }
    const nominal = [4, 12, 20, 32, 46, 54];
    const Tf = T.map((v, i) => v === null ? nominal[i] : v);

    const tmp = new Float32Array(body.stride);
    function sample(t) {
      const x = U.clamp(t * FPS, 0, FLATN - 1.001), i = Math.floor(x), f = x - i;
      const A = i * body.stride, B = A + body.stride;
      for (let k = 0; k < body.stride; k++) tmp[k] = snaps[A + k] + (snaps[B + k] - snaps[A + k]) * f;
      return tmp;
    }
    const at = (arr, t, stride = 1, k = 0) => { const x = U.clamp(t * FPS, 0, N - 1.001), i = Math.floor(x), f = x - i; return arr[i * stride + k] * (1 - f) + arr[(i + 1) * stride + k] * f; };
    return { T: Tf, raw: T, trace, snaps, sample, at, cursorAt, body, mind, thresholds, N, FPS };
  }

  // find thresholds so that the stages land on the beats
  async function calibrate(model, flat, nominal = [4.0, 12.0, 20.0, 32.0, 46.0]) {
    let th = Mind.THRESHOLDS.slice();
    let out = null;
    for (let it = 0; it < 6; it++) {
      out = await simulate(model, flat, { thresholds: th, record: false });
      th = nominal.map((t, i) => +out.trace.wake[Math.round(t * FPS)].toFixed(4));
    }
    out = await simulate(model, flat, { thresholds: th, record: false });
    return { thresholds: th, T: out.T, raw: out.raw, wake: [0, 5, 10, 20, 30, 40, 50, 54, 56, 60].map(t => [t, +out.trace.wake[t * FPS].toFixed(3)]) };
  }

  return { simulate, calibrate, FPS, LEN };
})();
