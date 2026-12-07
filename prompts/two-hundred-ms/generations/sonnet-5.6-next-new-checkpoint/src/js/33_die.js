// ------------------------------------------------------------------ scene: the processor die (nm)
const DIE = (() => {
  // camera as target + direction + distance, with the distance eased in log space
  const keys = [
    // t, target, direction to the lens, distance
    [8.40, [0, 2000, 0], [-0.14, 0.80, 0.58], 120000],
    [8.85, [0, 1500, 0], [-0.16, 0.79, 0.59], 34000],
    [9.35, [0, 500, 0], [-0.50, 0.70, 0.50], 6800],
    [9.85, [0, 190, 0], [-0.58, 0.66, 0.47], 1350],
    [10.40, [160, 200, 0], [-0.74, 0.56, 0.37], 850],
    [10.72, [820, 260, -20], [-0.76, 0.58, 0.29], 860],
    [11.02, [1380, 80, -100], [-0.82, 0.40, -0.44], 500],
    [11.55, [1735, 36, -215], [-0.90, 0.26, -0.36], 215],
    [12.05, [2250, 250, -60], [-0.84, 0.34, -0.43], 580],
    [12.40, [2900, 340, -20], [-0.45, 0.88, -0.14], 150],
  ];
  const ts = keys.map((k) => k[0]);
  const ch = (f) => catmull(ts, keys.map(f));
  const tx = ch((k) => k[1][0]), ty = ch((k) => k[1][1]), tz = ch((k) => k[1][2]);
  const dx = ch((k) => k[2][0]), dy = ch((k) => k[2][1]), dz = ch((k) => k[2][2]);
  const ld = ch((k) => Math.log(k[3]));
  const camAt = (t) => {
    const q = [tx(t), ty(t), tz(t)];
    const dir = V.norm([dx(t), dy(t), dz(t)]);
    const d = Math.exp(ld(t));
    return { p: V.add(q, V.mul(dir, d)), q, f: 40, d };
  };
  const path = [8.85, 9.35, 9.6, 9.85, 10.4, 10.95, 11.55, 11.9, 12.15, 12.4].map((t) => camAt(t).p);

  registerScene('die', {
    tiles: 3,
    uniforms: () => {
      const data = new Uint8Array(256 * 3);
      const plain = new TextEncoder().encode(PACKET.request);
      data.set(plain.subarray(0, 256), 0);
      data.set(PACKET.record.subarray(0, 256), 256);
      PACKET.roundStates.forEach((s, i) => data.set(s, 512 + i * 16));
      const tex = new THREE.DataTexture(data, 256, 3, THREE.RedFormat, THREE.UnsignedByteType);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.needsUpdate = true;
      return {
        tData: { value: tex },
        uPlainLen: { value: Math.min(plain.length, 256) }, uCipherLen: { value: Math.min(PACKET.record.length, 256) },
        uRound: { value: 0 }, uRoundPulse: { value: 0 }, uPlainHead: { value: 0 }, uCipherHead: { value: 0 },
        uPath: { value: path.map((p) => new THREE.Vector3(...p)) },
      };
    },
    update(u, layer) {
      const t = layer.t;
      // ten AES rounds, finishing at the encrypt knot of the time map
      const r = (t - 9.78) / 0.043;
      u.uRound.value = clamp(Math.floor(r), 0, 9);
      u.uRoundPulse.value = r >= 0 && r < 10 ? 1 - (r - Math.floor(r)) : Math.max(0, 1 - (r - 10) * 0.25) * (r >= 10 ? 1 : 0);
      u.uPlainHead.value = 4100 + (t - 8.4) * 1100;
      u.uCipherHead.value = Math.max(0, t - 10.2) * 1250 + (t > 10.2 ? 40 : -1e4);
    },
  });
  return { camAt };
})();
