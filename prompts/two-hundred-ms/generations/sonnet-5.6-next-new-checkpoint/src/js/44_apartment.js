// ------------------------------------------------------------------ scene: the author's apartment (m)
const APARTMENT = (() => {
  const { PH, EX, EY, TGT } = MANHATTAN;
  const camAt = (t) => {
    const c = MANHATTAN.camAt(t);
    return { ...c, p: V.sub(c.p, PH), q: V.sub(c.q, PH) };
  };
  // the rows of the panel that already show the new frame (um from the heart's point, down the screen)
  const scanY = pchip([51.95, 52.3, 52.38, 52.5, 52.62, 52.72, 52.9], [-92000, -7000, -3800, -2400, -1000, 6000, 62000]);
  const scanAt = (t) => (t < 51.95 ? -1e6 : scanY(Math.min(t, 52.9)));

  // the phone on the table, then in the author's hand
  const pose = (t) => {
    const l = smoother(54.16, 55.15, t);
    const P = V.lerp([0, 0, 0], [0.012, 0.165, -0.13], l);
    const ey = V.norm(V.lerp(EY, [0, 0.83, 0.56], l));
    let n = V.lerp([0, 1, 0], [0, 0.56, -0.83], l);
    n = V.norm(V.sub(n, V.mul(ey, V.dot(n, ey))));
    const ex = V.cross(ey, n);
    return { P, ex, ey, n, l };
  };
  const handAt = (t) => {
    // in from the lower right and above, then settling onto the edges
    const come = smoother(53.55, 54.12, t), settle = smoother(54.04, 54.36, t);
    let off = V.lerp([-0.085, 0.080, -0.105], [-0.010, 0.016, -0.012], come);
    off = V.lerp(off, [0, 0, 0], settle);
    return { off, grip: smoother(53.88, 54.34, t) };
  };

  // screen artwork: R old count, G new count, B notification card, A its heart; second map: its count
  const textures = () => {
    const S = 10, W = 66 * S, H = 143 * S;
    const X = (mm) => (mm + 33) * S, Y = (mm) => (71.5 - mm) * S;
    const mask = (draw) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.strokeStyle = '#fff';
      draw(g);
      return g.getImageData(0, 0, W, H).data;
    };
    const text = (g, s, x, y, mm, align) => { g.font = `600 ${mm * S}px ${FONT_STACK}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };
    const oldC = mask((g) => text(g, '41,999', 0, -24.5, 6.4, 'center'));
    const newC = mask((g) => text(g, '42,000', 0, -24.5, 6.4, 'center'));
    const card = mask((g) => { g.beginPath(); g.roundRect(X(-29), Y(60), 58 * S, 16 * S, 5 * S); g.fill(); });
    const heart = mask((g) => { heartPath(g, X(-19.5), Y(52.2), 7.4 * S); g.fill(); });
    const count = mask((g) => text(g, '42,000', -11.5, 52, 6.2, 'left'));
    const pack = (a, b, c, d) => {
      const data = new Uint8Array(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const s = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4;
        data[o] = a[s]; data[o + 1] = b ? b[s] : 0; data[o + 2] = c ? c[s] : 0; data[o + 3] = d ? d[s] : 255;
      }
      const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
      tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
      return tex;
    };
    return [pack(oldC, newC, card, heart), pack(count)];
  };

  registerScene('apartment', {
    tiles: 8,
    uniforms: () => {
      const [a, b] = textures();
      return {
        uPhoneM: { value: new THREE.Matrix3() }, uPhoneP: { value: new THREE.Vector3() }, uHandOff: { value: new THREE.Vector3() },
        uGrip: { value: 0 }, uWristR: { value: new THREE.Vector3() }, uElbowR: { value: new THREE.Vector3() },
        uScan: { value: -1e6 }, uUI: { value: a }, uUI2: { value: b },
      };
    },
    update(u, layer) {
      const t = layer.t;
      const ph = pose(t), hand = handAt(t);
      const { ex, ey, n, P } = ph;
      u.uPhoneM.value.set(ex[0], ey[0], n[0], ex[1], ey[1], n[1], ex[2], ey[2], n[2]);
      u.uPhoneP.value.set(...P);
      u.uHandOff.value.set(...hand.off);
      u.uGrip.value = hand.grip;
      const wl = [0.092, -0.188, 0.028];
      const wrist = [0, 1, 2].map((i) => P[i] + ex[i] * wl[0] + ey[i] * wl[1] + n[i] * wl[2] + hand.off[i]);
      u.uWristR.value.set(...wrist);
      u.uElbowR.value.set(...V.lerp([-0.3, 0.028, -0.4], [-0.25, 0.0, -0.37], ph.l));
      u.uScan.value = scanAt(t);
    },
  });

  // ---- the same panel seen from a few millimetres away (um)
  const toPanel = (a) => [V.dot(a, EX) * 1e6, a[1] * 1e6, -(V.dot(a, EY) + 0.0138) * 1e6];
  const cx = 4550, cz = -2400;
  const over = V.sub(V.add(TGT, [0, 0.0055, -0.0004]), TGT);
  const o0 = [V.dot(over, EX) * 1e6, over[1] * 1e6, -V.dot(over, EY) * 1e6];
  const logH = catmull([52.12, 52.30, 52.52, 52.68, 52.88], [Math.log(o0[1]), Math.log(1600), Math.log(1050), Math.log(1500), Math.log(o0[1])]);
  const pixCam = (t) => {
    const h = Math.exp(logH(t));
    const k = h / o0[1];
    const drift = 260 * (smooth(52.2, 52.85, t) - 0.5) * (1 - k);
    const q = [cx + drift, -620, cz];
    const p = [cx + drift + o0[0] * k, h, cz + o0[2] * k + 120 * (1 - k)];
    return { p, q, f: 40, d: h + 620, up: [0, 0, -1] };
  };
  return { camAt, pixCam, scanAt, pose, toPanel };
})();
