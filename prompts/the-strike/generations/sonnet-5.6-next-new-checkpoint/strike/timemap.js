// One physical clock. L(t) = log10(slow-motion factor) at film second t, a smooth
// curve whose two free levels are solved so that the simulated events land where
// the film needs them: the leader leaves the cloud base at t = 0, the winning
// streamer launches at 28 s and the connection closes at 36.5 s.

export const FILM_SECONDS = 60;
export const FPS = 60;
export const T_LAUNCH = 28.0;
export const T_ATTACH = 36.5;

function pchip(xs, ys) {
  const n = xs.length;
  const h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
  m[0] = 0; m[n - 1] = 0;
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return ys[i] * (2 * t3 - 3 * t2 + 1) + h[i] * m[i] * (t3 - 2 * t2 + t) + ys[i + 1] * (-2 * t3 + 3 * t2) + h[i] * m[i + 1] * (t3 - t2);
  };
}

const RATE = 600; // table samples per film second

function curve(a, b) {
  const xs = [-2, 0, 8, 15, 22, 28, 34.2, 35.6, 36.5, 38.0, 39.6, 41.0, 42.5, 44.0, 46.0, 48.0, 50.0, 51.8, 54, 62];
  const ys = [a - 0.03, a - 0.03, a, a + 0.08, (a + b) * 0.5 + 0.12, b, b + 0.2, 5.45, 6.55, 6.82, 6.55, 5.85, 5.2, 4.78, 3.7, 2.5, 1.1, 0, 0, 0];
  const f = pchip(xs, ys);
  // Gaussian smoothing so the rate of change of the rate is continuous too
  const n = FILM_SECONDS * RATE + 1;
  const raw = new Float64Array(n);
  const sigma = 0.32;
  const half = Math.ceil(sigma * 3 * 60);
  const kern = [];
  let sum = 0;
  for (let k = -half; k <= half; k++) { const w = Math.exp(-0.5 * ((k / 60) / sigma) ** 2); kern.push(w); sum += w; }
  const coarse = new Float64Array((FILM_SECONDS + 4) * 60 + 1);
  for (let i = 0; i < coarse.length; i++) coarse[i] = f(i / 60 - 2);
  const smooth = new Float64Array(FILM_SECONDS * 60 + 2);
  for (let i = 0; i < smooth.length; i++) {
    let v = 0;
    for (let k = -half; k <= half; k++) v += kern[k + half] * coarse[Math.min(coarse.length - 1, Math.max(0, i + 120 + k))];
    smooth[i] = Math.max(0, v / sum);
  }
  for (let i = 0; i < n; i++) {
    const x = i / RATE * 60;
    const j = Math.min(smooth.length - 2, Math.floor(x));
    raw[i] = smooth[j] + (smooth[j + 1] - smooth[j]) * (x - j);
  }
  return raw;
}

function integral(table, t0, t1) {
  // microseconds of physical time between two film times
  let s = 0;
  const i0 = Math.round(t0 * RATE), i1 = Math.round(t1 * RATE);
  for (let i = i0; i < i1; i++) s += 0.5 * (Math.pow(10, -table[i]) + Math.pow(10, -table[i + 1]));
  return (s / RATE) * 1e6;
}

export function buildTimeMap(sim) {
  const tauStart = sim.tCloudBase !== undefined ? sim.tCloudBase : sim.nodes ? cloudBaseTime(sim) : 0;
  const d1 = sim.tLaunch - tauStart;
  const d2 = sim.tAttach - sim.tLaunch;
  let a = 3.4, b = 4.4;
  for (let it = 0; it < 30; it++) {
    // each integral falls as its level rises
    let table = curve(a, b);
    a += Math.log10(integral(table, 0, T_LAUNCH) / d1) * 0.85;
    table = curve(a, b);
    b += Math.log10(integral(table, T_LAUNCH, T_ATTACH) / d2) * 0.8;
  }
  const L = curve(a, b);
  const n = L.length;
  const tau = new Float64Array(n);
  const iA = Math.round(T_ATTACH * RATE);
  tau[iA] = sim.tAttach;
  for (let i = iA + 1; i < n; i++) tau[i] = tau[i - 1] + 0.5 * (Math.pow(10, -L[i - 1]) + Math.pow(10, -L[i])) / RATE * 1e6;
  for (let i = iA - 1; i >= 0; i--) tau[i] = tau[i + 1] - 0.5 * (Math.pow(10, -L[i + 1]) + Math.pow(10, -L[i])) / RATE * 1e6;

  const at = (arr, t) => {
    const x = Math.max(0, Math.min(n - 1, t * RATE));
    const i = Math.min(n - 2, Math.floor(x));
    return arr[i] + (arr[i + 1] - arr[i]) * (x - i);
  };
  const map = {
    levels: { a, b },
    // physical time in microseconds since the leader began
    tau(t) {
      if (t > FILM_SECONDS) return tau[n - 1] + (t - FILM_SECONDS) * 1e6;
      if (t < 0) return tau[0] + t * Math.pow(10, -L[0]) * 1e6;
      return at(tau, t);
    },
    logS: (t) => at(L, t),
    slow: (t) => Math.pow(10, at(L, t)),
    // film time at which a physical time is shown
    film(us) {
      if (us <= tau[0]) return (us - tau[0]) / 1e6 * Math.pow(10, L[0]);
      if (us >= tau[n - 1]) return FILM_SECONDS + (us - tau[n - 1]) / 1e6;
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tau[m] <= us) lo = m; else hi = m; }
      return (lo + (us - tau[lo]) / Math.max(1e-12, tau[hi] - tau[lo])) / RATE;
    },
  };
  return map;
}

function cloudBaseTime(sim) {
  const path = sim.mainPath.slice().reverse();
  for (const i of path) if (sim.nodes[i].p[1] <= sim.params.cloudBase) return sim.nodes[i].t;
  return 0;
}
