// ------------------------------------------------------------------ scene: the Earth (km), 20:30 UTC in early December
const GLOBE = (() => {
  const R = 6371;
  const ll = (lat, lon, r = R) => {
    const a = lat * DEG, o = lon * DEG;
    return [r * Math.cos(a) * Math.sin(o), r * Math.sin(a), r * Math.cos(a) * Math.cos(o)];
  };
  // subsolar point for 6 December 20:30 UTC (declination -22.6 deg, equation of time +9 min)
  const SUN = V.norm(ll(-22.6, -129.8));
  const NY = [40.73, -73.99];
  // our path: to the Basque coast, the cable across, inland to the data centres, then north
  const ROUTE = [[43.263, -2.935], [43.385, -3.0], [43.9, -5.5], [44.4, -9.5], [42.8, -15], [40.5, -20], [37.6, -27], [35.5, -33], [34.6, -42], [35.0, -52], [36.2, -60], [36.6, -68], [36.86, -75.98], [37.54, -77.44], [39.02, -77.46], [39.29, -76.61], [39.95, -75.17], [40.73, -73.99]];

  const mapTexture = (W, H, lon0, lon1, lat0, lat1, polys, lights) => {
    const X = (lon) => ((lon - lon0) / (lon1 - lon0)) * W, Y = (lat) => ((lat1 - lat) / (lat1 - lat0)) * H;
    const draw = (fn) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      fn(g);
      return g.getImageData(0, 0, W, H).data;
    };
    const land = draw((g) => {
      g.fillStyle = '#fff';
      for (const poly of polys) {
        g.beginPath();
        poly.forEach(([lat, lon], i) => (i ? g.lineTo(X(lon), Y(lat)) : g.moveTo(X(lon), Y(lat))));
        g.closePath(); g.fill();
      }
    });
    const glow = lights ? draw((g) => {
      const r = rng(4242);
      const pxDeg = W / (lon1 - lon0);
      g.globalCompositeOperation = 'lighter';
      const dot = (lat, lon, rad, a) => {
        const x = X(lon), y = Y(lat);
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      };
      for (const [lat, lon, w] of lights) {
        dot(lat, lon, pxDeg * 0.07 * Math.sqrt(w), 0.9);
        dot(lat, lon, pxDeg * 0.45 * Math.sqrt(w / 3), 0.16);
        // towns scattered around each city
        for (let i = 0; i < w * 34; i++) {
          const d = Math.pow(r(), 1.1) * 0.62 * Math.sqrt(w), a = r() * 7;
          dot(lat + d * Math.sin(a) * 0.8, lon + d * Math.cos(a) * 1.1, pxDeg * (0.03 + 0.05 * r()), 0.22 + 0.6 * r() * r());
        }
      }
      const isLand = (lat, lon) => {
        const x = Math.round(X(lon)), y = Math.round(Y(lat));
        return x >= 0 && y >= 0 && x < W && y < H && land[(y * W + x) * 4] > 128;
      };
      // lit coastlines
      for (const poly of polys) {
        for (let i = 0; i < poly.length; i++) {
          const [a0, o0] = poly[i], [a1, o1] = poly[(i + 1) % poly.length];
          if (o0 < -12 || o0 > 30 || a0 < 33 || a0 > 60) continue;
          const n = Math.ceil(Math.hypot(a1 - a0, o1 - o0) / 0.16);
          for (let k = 0; k < n; k++) {
            if (r() > 0.6) continue;
            const s = (k + r()) / n;
            dot(a0 + (a1 - a0) * s + (r() - 0.5) * 0.3, o0 + (o1 - o0) * s + (r() - 0.5) * 0.3, pxDeg * (0.05 + 0.08 * r()), 0.25 + 0.5 * r() * r());
          }
        }
      }
      // villages across the countryside, in loose strings along the roads
      for (let i = 0; i < 2600; i++) {
        let lat = 36 + r() * 22, lon = -10 + r() * 36;
        const da = (r() - 0.5) * 0.35, db = (r() - 0.5) * 0.35;
        for (let k = 0; k < 4; k++, lat += da + (r() - 0.5) * 0.1, lon += db + (r() - 0.5) * 0.1) {
          if (isLand(lat, lon)) dot(lat, lon, pxDeg * (0.04 + 0.05 * r()), 0.1 + 0.4 * r() * r() * r());
        }
      }
    }) : null;
    const data = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4;
        data[d] = land[s]; data[d + 1] = glow ? glow[s] : 0; data[d + 2] = 0; data[d + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  };

  // the route as points on great circles
  const routePoints = (() => {
    // a centripetal Catmull-Rom spline through the waypoints, laid on the sphere
    const P = ROUTE.map((w) => V.norm(ll(...w)));
    const pts = [];
    const knot = (a, b) => Math.max(Math.sqrt(V.len(V.sub(b, a))), 1e-4);
    const mix3 = (a, b, ta, tb, t) => V.add(V.mul(a, (tb - t) / (tb - ta)), V.mul(b, (t - ta) / (tb - ta)));
    for (let i = 0; i < P.length - 1; i++) {
      const p1 = P[i], p2 = P[i + 1];
      const p0 = P[i - 1] || V.sub(V.mul(p1, 2), p2), p3 = P[i + 2] || V.sub(V.mul(p2, 2), p1);
      const t1 = knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
      const n = Math.max(3, Math.ceil(Math.acos(clamp(V.dot(p1, p2), -1, 1)) / 0.004));
      for (let k = 0; k < n; k++) {
        const t = lerp(t1, t2, k / n);
        const a1 = mix3(p0, p1, 0, t1, t), a2 = mix3(p1, p2, t1, t2, t), a3 = mix3(p2, p3, t2, t3, t);
        const b1 = mix3(a1, a2, 0, t2, t), b2 = mix3(a2, a3, t1, t3, t);
        pts.push(V.norm(mix3(b1, b2, t1, t2, t)));
      }
    }
    pts.push(P[P.length - 1]);
    let acc = 0;
    return pts.map((p, i) => { if (i) acc += Math.acos(clamp(V.dot(p, pts[i - 1]), -1, 1)); return { p, s: acc }; });
  })();

  const routeMesh = (width, gain, soft) => {
    const N = routePoints.length - 1, total = routePoints[N].s;
    const A = new Float32Array(N * 4), B = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      A.set([...routePoints[i].p, routePoints[i].s / total], i * 4);
      B.set([...routePoints[i + 1].p, routePoints[i + 1].s / total], i * 4);
    }
    const geo = stripGeometry(N, 1, { aA: A, aB: B });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aA, aB;
      uniform float uWidth;
      out float vS, vK, vZ;
      void main() {
        vec3 a = toView(aA.xyz * 6380.0), b = toView(aB.xyz * 6380.0);
        vec3 v = mix(a, b, position.x);
        vec2 t = normalize(b.xy / max(b.z, 1.0) - a.xy / max(a.z, 1.0) + vec2(1e-7, 0.0));
        float px = 2.0 * uTanFov * max(v.z, 1.0) / uRes.y;
        // widths are in pixels of a 1080-line frame; a little overlap closes the joints
        float w = uWidth * uRes.y / 1080.0;
        v.xy += t * (position.x - 0.5) * px * w + vec2(-t.y, t.x) * position.y * px * w;
        vS = position.y; vK = mix(aA.w, aB.w, position.x); vZ = v.z;
        gl_Position = project(v);
      }`, `
      uniform float uHead, uGain, uSoft;
      in float vS, vK, vZ;
      void main() {
        if (vK > uHead) discard;
        float prof = uSoft > 0.5 ? exp(-vS * vS * 4.0) : smoothstep(1.0, 0.35, abs(vS));
        float tip = 1.0 + 2.5 * exp(-(uHead - vK) * 26.0) * step(uHead, 0.999);
        o = vec4(vec3(1.0, 0.64, 0.26) * prof * tip * uGain * visible(vZ - 40.0, 30.0), prof * (uSoft > 0.5 ? 0.0 : 0.6));
      }`, { uWidth: { value: width }, uHead: { value: 0 }, uGain: { value: gain }, uSoft: { value: soft ? 1 : 0 } });
    // overlapping segments must not add up into beads
    mat.blendEquation = THREE.MaxEquation; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor;
    return new THREE.Mesh(geo, mat);
  };

  const ends = () => {
    const A = new Float32Array(8);
    A.set([...V.norm(ll(...ROUTE[0])), 0.0, ...V.norm(ll(...ROUTE[ROUTE.length - 1])), 1.0]);
    const geo = quadGeometry(2, { aA: A });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aA;
      uniform float uHead;
      out vec2 vUv; out float vZ, vOn;
      void main() {
        vec3 v = toView(aA.xyz * 6384.0);
        float px = 2.0 * uTanFov * max(v.z, 1.0) / uRes.y;
        v.xy += position.xy * px * 19.0 * uRes.y / 1080.0;
        vUv = position.xy; vZ = v.z - 60.0;
        vOn = aA.w < 0.5 ? smoothstep(0.0, 0.05, uHead) : smoothstep(0.965, 1.0, uHead);
        gl_Position = project(v);
      }`, `
      in vec2 vUv; in float vZ, vOn;
      void main() {
        float r = length(vUv);
        float core = smoothstep(0.24, 0.16, r);
        float ring = exp(-pow((r - 0.5) * 14.0, 2.0)) * 0.45;
        float halo = exp(-r * r * 6.0) * 0.3 * (1.0 - smoothstep(0.7, 1.0, r));
        o = vec4(vec3(1.0, 0.76, 0.42) * (core * 2.4 + ring + halo) * vOn * visible(vZ, 30.0), core * vOn);
      }`, { uHead: { value: 0 } });
    return new THREE.Mesh(geo, mat);
  };

  const headAt = (t) => smoother(58.05, 59.05, t);

  // straight up from the city, then back over the ocean until both ends are in view
  const alt = catmull([57.2, 57.5, 57.85, 58.25, 58.65, 59.0, 59.35, 60.0], [14, 95, 700, 3600, 10200, 14400, 14950, 15100].map(Math.log));
  const camAt = (t) => {
    const h = Math.exp(alt(t));
    const k = smoother(57.7, 59.1, t);
    const lat = lerp(NY[0], 31.0, k), lon = lerp(NY[1], -38.5, smoother(57.75, 59.1, t));
    const dir = V.norm(ll(lat, lon));
    const north = [0, 1, 0];
    const up = V.norm(V.sub(north, V.mul(dir, V.dot(north, dir))));
    const p = V.mul(dir, R + h);
    // aim below the centre so the globe rides high and the last line has room
    const drop = smoother(58.2, 59.2, t);
    const q = V.add(V.mul(dir, R * (1 - drop)), V.mul(up, -1120 * drop));
    return { p, q, up, f: lerp(46, 40, drop), d: Math.max(1, h) };
  };

  let overlay, lines;
  registerScene('globe', {
    tiles: 3,
    uniforms: () => ({
      uWorld: { value: mapTexture(3040, 1680, -145, 45, -25, 80, COAST.world, COAST.cities) },
      uRegion: { value: mapTexture(2048, 1536, -76.0, -72.0, 39.4, 42.0, COAST.metro) },
      uCity: { value: mapTexture(2048, 2048, -74.14, -73.86, 40.62, 40.90, COAST.metro) },
      uSunDir: { value: new THREE.Vector3(...SUN) },
    }),
    init() {
      lines = [routeMesh(8.0, 0.3, true), routeMesh(2.0, 1.35, false), ends()];
      overlay = makeOverlayScene(lines);
    },
    update() {},
    overlay(engine, layer, target, jitter) {
      const head = headAt(layer.t);
      for (const m of lines) m.material.uniforms.uHead.value = head;
      if (head <= 0) return false;
      return drawOverlay(engine, overlay, layer, target, jitter);
    },
  });
  return { camAt, ll, SUN, routePoints };
})();
