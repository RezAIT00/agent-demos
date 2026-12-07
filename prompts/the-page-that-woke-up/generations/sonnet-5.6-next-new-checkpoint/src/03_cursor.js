/* the film's visitor: a scripted, human-like cursor path in viewport pixels */
const Cursor = (() => {
  function build(anchors) {
    // the path is written for a 1920 x 1080 window and shifts with the centre of any other
    const ox = V.w / 2 - 960, oy = V.h / 2 - 540;
    const A = anchors.accept, S = anchors.start;
    // [time, x, y, arcX, arcY]: minimum-jerk reaches with a slight curve
    const way = [
      [0.55, 1990, 842], [2.36, A.x + 6, A.y + 4, -90, 74], [3.02, A.x + 2, A.y + 1], [3.7, A.x + 16, A.y - 5],
      [4.15, A.x + 20, A.y - 8], [5.25, S.x + 34, S.y + 12, 120, 40], [6.1, 664, 250, -70, 10], [7.0, 1010, 232, 0, -34], [7.72, 1334, 322, 40, -30],
      [8.22, 652, 462, -10, 60], [8.62, 900, 372, -20, -66], [9.02, 1150, 470, 74, 0], [9.42, 920, 548, 0, 62], [9.8, 802, 470, -52, 6],
      [10.55, 1108, 905, 70, -40], [11.45, 968, 985, -40, 30], [12.2, 1052, 760, 40, 0],
    ];
    const orbit = (t0, t1, step, fx) => { for (let t = t0; t <= t1 + 1e-6; t += step) { const p = fx(t); way.push([t, p[0], p[1]]); } };
    orbit(13.0, 19.8, 0.85, t => [960 + 330 * Math.cos((t - 13) * 0.92 + 0.5), 560 + 190 * Math.sin((t - 13) * 0.92 + 0.5)]);
    way.push([20.6, 1180, 470], [21.8, 760, 380], [23.0, 1060, 320]);
    orbit(24.0, 31.0, 1.0, t => [960 + 420 * Math.sin((t - 24) * 1.05), 430 + 150 * Math.sin((t - 24) * 2.1)]);
    way.push([32.2, 1060, 600], [33.8, 820, 640], [35.6, 760, 520], [37.4, 1010, 470], [39.2, 1230, 570], [41.0, 1070, 660], [42.8, 860, 560], [44.4, 920, 480], [45.8, 960, 540]);
    orbit(46.6, 53.4, 0.85, t => { const k = 1 - U.smooth(46.4, 48, t) * 0.0; return [960 + 26 * k * Math.cos(t * 1.35), 540 + 20 * k * Math.sin(t * 1.35)]; });
    way.push([54.05, 1060, 520], [55.5, 1975, 392, -60, -110]);

    if (ox || oy) for (const w of way) { if (w[0] > 5.3 || w[0] < 1) { w[1] += ox; w[2] += oy; } }

    function pos(t) {
      if (t <= way[0][0]) return [way[0][1], way[0][2]];
      const n = way.length;
      if (t >= way[n - 1][0]) return [way[n - 1][1], way[n - 1][2]];
      let i = 0; while (t > way[i + 1][0]) i++;
      const a = way[i], b = way[i + 1];
      const h = b[0] - a[0];
      let s = (t - a[0]) / h;
      const reach = a[0] < 12.0;
      if (reach) {
        const e = U.minJerk(s), bulge = Math.sin(Math.PI * e);
        return [U.lerp(a[1], b[1], e) + (b[3] || 0) * bulge, U.lerp(a[2], b[2], e) + (b[4] || 0) * bulge];
      }
      // later movements flow through their waypoints without stopping
      const p0 = way[Math.max(0, i - 1)], p3 = way[Math.min(n - 1, i + 2)];
      const m = k => {
        const v1 = (b[k] - p0[k]) / (b[0] - p0[0] || 1), v2 = (p3[k] - a[k]) / (p3[0] - a[0] || 1);
        const s2 = s * s, s3 = s2 * s;
        return (2 * s3 - 3 * s2 + 1) * a[k] + (s3 - 2 * s2 + s) * h * v1 + (-2 * s3 + 3 * s2) * b[k] + (s3 - s2) * h * v2;
      };
      return [m(1), m(2)];
    }
    return function at(t) {
      const [x, y] = pos(t);
      // a hand is never perfectly still
      const tr = t < 54 ? 1 : 0;
      const jx = (U.noise3(t * 2.7, 1.3, 0) * 1.4 + U.noise3(t * 9, 4.1, 0) * 0.5) * tr, jy = (U.noise3(t * 2.9, 8.7, 0) * 1.4 + U.noise3(t * 8, 2.2, 0) * 0.5) * tr;
      const press = U.smooth(2.98, 3.02, t) * (1 - U.smooth(3.1, 3.17, t));
      return { x: x + jx, y: y + jy, present: t >= 0.55 && x < V.w + 5 && t < 55.45, press, click: t >= 3.0 && t < 3.0 + 1 / 60 };
    };
  }
  return { build };
})();
