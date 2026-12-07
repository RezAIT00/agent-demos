/* the mind: a seeded echo-state network that learns, online, where the cursor will be
   and what its own layout will look like a tenth of a second from now.
   Wakefulness is measured from that learning; the page's stages open when it crosses thresholds. */
const Mind = (() => {
  const N = 112, H = 6;                 // reservoir size, prediction horizon in 60 Hz steps
  const DT = 1 / 60;
  // thresholds of wakefulness at which the page: notices, looks inward, breaks out, builds a world, blooms
  const THRESHOLDS = [0.5376, 1.1162, 2.0941, 3.3199, 4.4012];
  const LIVE = { gain: 0.17, awakeGain: 0.3, sleepAfter: 7.0 };

  function create(seed = 7, nIn = 16, nSelf = 10) {
    const r = U.rng(seed);
    const Win = new Float64Array(N * nIn).map(() => r.range(-0.55, 0.55));
    const W = new Float64Array(N * N);
    for (let i = 0; i < N * N; i++) if (r() < 0.12) W[i] = r.range(-1, 1);
    // scale to spectral radius 0.9 (power iteration)
    let v = new Float64Array(N).map(() => r.range(-1, 1)), rho = 1;
    for (let it = 0; it < 80; it++) {
      const w = new Float64Array(N);
      for (let i = 0; i < N; i++) { let s = 0; for (let j = 0; j < N; j++) s += W[i * N + j] * v[j]; w[i] = s; }
      let n = 0; for (let i = 0; i < N; i++) n += w[i] * w[i]; n = Math.sqrt(n);
      rho = n; for (let i = 0; i < N; i++) v[i] = w[i] / (n || 1);
    }
    for (let i = 0; i < N * N; i++) W[i] *= 0.9 / rho;

    const nOut = 2 + nSelf, nZ = N + nIn + 1;
    const Wo = new Float64Array(nOut * nZ);
    const x = new Float64Array(N), xn = new Float64Array(N);
    const hist = Array.from({ length: H + 1 }, () => ({ z: new Float64Array(nZ), y: new Float64Array(nOut), has: false }));
    const state = {
      step: 0, errCursor: 0, errSelf: 0, fastC: 0.5, slowC: 0.5, fastS: 0.5, slowS: 0.5,
      progress: 0, selfAcc: 0, stim: 0, wake: 0, still: 0, lossC: 0, lossS: 0,
      pred: [0, 0], surprise: [0, 0], errPer: new Float64Array(nOut),
    };
    const ema = (a, b, tau) => a + (b - a) * (1 - Math.exp(-DT / tau));

    // sense: cursor {x,y,vx,vy,present,click} in half-screen units; self: layout features
    function sense(cur, self, gain = 1) {
      const u = new Float64Array(nIn);
      u[0] = cur.present ? cur.x : 0; u[1] = cur.present ? cur.y : 0;
      u[2] = cur.vx * 0.4; u[3] = cur.vy * 0.4; u[4] = cur.click ? 1 : 0; u[5] = cur.present ? 1 : 0;
      for (let i = 0; i < nSelf && 6 + i < nIn; i++) u[6 + i] = self[i];
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let j = 0; j < nIn; j++) s += Win[i * nIn + j] * u[j];
        for (let j = 0; j < N; j++) s += W[i * N + j] * x[j];
        xn[i] = 0.68 * x[i] + 0.32 * Math.tanh(s);
      }
      x.set(xn);

      // learn from the prediction made H steps ago, whose truth has now arrived
      const target = [cur.x, cur.y, ...self];
      const past = hist[(state.step + 1) % (H + 1)];
      if (past.has) {
        let zz = 1e-3; for (let k = 0; k < nZ; k++) zz += past.z[k] * past.z[k];
        let ec = 0, es = 0;
        for (let o = 0; o < nOut; o++) {
          let y = 0; const row = o * nZ; for (let k = 0; k < nZ; k++) y += Wo[row + k] * past.z[k];
          const truth = o < 2 && !cur.present ? past.y[o] : target[o];
          const e = truth - past.y[o];
          if (o < 2) ec += e * e; else es += e * e;
          const eta = 0.11 * (truth - y) / zz;
          if (cur.present || o >= 2) for (let k = 0; k < nZ; k++) Wo[row + k] += eta * past.z[k];
          if (o < 2) state.surprise[o] = ema(state.surprise[o], e, 0.12);
          state.errPer[o] = ema(state.errPer[o], Math.abs(e), 0.3);
        }
        state.errCursor = Math.sqrt(ec / 2); state.errSelf = Math.sqrt(es / nSelf);
        state.lossC = ema(state.lossC, ec / 2, 0.25); state.lossS = ema(state.lossS, es / nSelf, 0.25);
      }

      // predict H steps ahead
      const cell = hist[state.step % (H + 1)];
      cell.z.set(x, 0); cell.z.set(u, N); cell.z[nZ - 1] = 1;
      for (let o = 0; o < nOut; o++) { let y = 0; const row = o * nZ; for (let k = 0; k < nZ; k++) y += Wo[row + k] * cell.z[k]; cell.y[o] = y; }
      cell.has = true;
      state.pred[0] = cell.y[0]; state.pred[1] = cell.y[1];
      state.step++;

      // wakefulness: learning progress plus how well it knows its own body
      state.fastC = ema(state.fastC, state.errCursor, 0.35); state.slowC = ema(state.slowC, state.errCursor, 2.2);
      state.fastS = ema(state.fastS, state.errSelf, 0.35); state.slowS = ema(state.slowS, state.errSelf, 2.2);
      state.progress = Math.max(0, state.slowC - state.fastC) + Math.max(0, state.slowS - state.fastS);
      state.selfAcc = Math.exp(-state.fastS * 7);
      const speed = Math.hypot(cur.vx, cur.vy);
      state.stim = ema(state.stim, Math.min(1.5, (cur.present ? speed * 2.4 : 0) + (cur.click ? 20 : 0)), 1.1);
      state.still = cur.present && speed > 0.015 ? 0 : state.still + DT;
      const company = cur.present && state.still < 3 ? 1 : 0;
      const s = Math.min(1, state.stim + 0.32 * company);
      let d = DT * gain * (0.22 * state.progress + company * s * (0.048 + 0.062 * state.selfAcc));
      d -= DT * (1 - company) * 0.045 * state.wake;
      state.wake = Math.max(0, state.wake + d);
      return state;
    }
    return { sense, state, seed, size: N, horizon: H, weights: Wo };
  }

  return { create, THRESHOLDS, LIVE, N, H };
})();
