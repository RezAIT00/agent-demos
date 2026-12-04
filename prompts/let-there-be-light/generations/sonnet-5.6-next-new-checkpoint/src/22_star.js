// ---------------------------------------------------------------- the star: swelling at the Enter, then falling in
const STARFX = {
  name: 'the star',
  async init(r) {},
  // U.stA = [collapse progress 0..1, radius / radius before the collapse, ripple of the Enter 0..1 (-1 none), strength]
  state(r, S) {
    const t = S.t;
    if (t < 27 || t >= SN_T) return;
    const st = starAt(t);
    // 1 / the boost of the surface brightness (see 21_renderer.js), so that the corona does not take it too
    const surf = Math.exp(Math.log(900) * (1 - smoother(27.0, 27.75, t))) * (1 + 9 * Math.pow(st.infall, 2));
    const u = (t - 27.0) / 0.9;
    S.set.stA = [st.infall, st.shrink, u < 1 ? u : -1, 1 / surf];
  },
  // the pinpoint at the end of the collapse: its light crowds into the point itself and floods the lens around it.
  // It has its own short-spiked glare, so that the long diffraction spikes do not saturate into hard lines.
  post(r, S, p) {
    if (S.t < 29.0 || S.t >= SN_T) return;
    const x = starAt(S.t).infall;
    p.g0 = [p.g1[0], p.g1[1], 9 * Math.pow(x, 5) + 6.2 * Math.pow(x, 4), 24];
    p.c0 = [0.72, 0.84, 1.0, 0];
  },
  // lens glare of the star (before 29.5; the explosion has its own)
  glareAt(st, proj) {
    const t = st.t;
    if (t < 25.5) return null;
    const p = proj(V.norm(V.sub(DEEP.get().S, st.cam.pos)));
    if (!p) return null;
    const star = starAt(t);
    const c = blackbodyJS(star.T);
    // the sun comes into the frame as the camera turns; the Enter flares it; it settles around the swollen disc
    let I = 0.42 * smoother(25.5, 26.5, t);
    let spikes = 150 + 130 * smooth(27.5, 28.9, t);
    if (t >= 27) {
      const u = t - 27.0;
      const flare = smooth(0, 0.06, u) * Math.exp(-u * 4.5);
      I = lerp(I, 0.55, smooth(27.0, 27.6, t)) + 1.5 * flare;
      spikes += 420 * flare;
    }
    // falling in: the spikes of the lens draw out a little and sharpen
    const x = star.infall;
    I += 0.8 * x * x * x * x;
    spikes += 40 * x * x;
    const w = x * x;
    return { g: [p[0], p[1], I, spikes], c: [lerp(c[0], 0.72, w), lerp(c[1], 0.84, w), lerp(c[2], 1.0, w), 0] };
  },
};
RENDER_EXTRAS.push(STARFX);
