// ---------------------------------------------------------------- the detonation, 29.5-35 s (owned by the blast helper)
// Hooks (see RENDER_EXTRAS in 21_renderer.js). Everything here must be exactly neutral before 29.5 s and from 35 s on.
// Everything is a pure function of t.
const BLASTFX = {
  // the flash: on at once at 29.50, full within a frame and a half, gone half a second later
  flash(t) {
    if (t < SN_T || t >= 31) return 0;
    return (0.50 + 0.50 * smooth(SN_T, SN_T + 0.024, t)) * Math.exp(-Math.max(0, t - 29.565) / 0.115) * (1 - smooth(30.6, 31.0, t));
  },
  // visible radius of the front in AU: Sedov-like and fast at first, meeting the film's law (1 AU, same speed) at 31
  radius(t) {
    const u = clamp((t - SN_T) / (SN_HIT - SN_T));
    return Math.pow(u, 0.40 + 0.22 * u * u);
  },
};
// auto-exposure: thrown wide open by the flash, then it overshoots a little the other way and settles
EXPOSURE_STOPS.push(t => {
  if (t < SN_T || t >= 35) return 0;
  return 2.1 * BLASTFX.flash(t) - 0.30 * smooth(29.62, 29.95, t) * (1 - smooth(30.5, 31.0, t));
});

const BLAST = {
  name: 'supernova blast',
  async init(r) {},
  state(r, S) {
    const t = S.t;
    if (t < SN_T || t >= 33) return;
    const set = S.set;
    const u = t - SN_T;
    const F = BLASTFX.flash(t);
    let radius = null;
    if (t < SN_HIT) {
      radius = Math.max(0.003, BLASTFX.radius(t));
      const R = radius * PHYS.AU;
      set.neb = [...V.mul(V.sub(S.cam.pos, DEEP.get().S), 1 / R), R];
    }
    // the young blast: finger growth, and from 31.35 the front of cooling that turns it into the nebula
    const grow = smooth(29.58, 30.9, t);
    const wave = t < 31.35 ? 0 : 1.75 * smoother(31.35, 32.75, t);
    set.bnA = [u, F, grow, wave];
    const passed = smooth(30.85, 31.45, t);
    set.bnB = [
      lerp(0.62, 0.40, passed),                       // shock skin
      lerp(1.00, 0.62, passed),                       // ejecta
      0.10 + 0.9 * Math.exp(-u * 1.9),                // core
      0.13 * (1 - smooth(31.2, 31.9, t)),             // light on the planet
    ];
    const source = t < SN_HIT ? Math.min(0.88, radius) : 0.88 * (1 - smooth(31.0, 31.3, t));
    set.bnC = [
      source * smooth(29.6, 30.2, t),                 // how far the light wraps round the planet
      1 - smooth(30.9, 31.5, t),                      // hardness of the shadows
      (t - 31.0) * 12,                                // the front crossing the world: planet radii downstream
      smooth(30.76, 30.82, t) * (1 - smooth(31.22, 31.36, t)),
    ];
    // the light it throws on the world: blue-white at first, cooling to the colour of the fireball
    const k = 22 * (16 * Math.exp(-u * 0.9) + 2) * (1 + 0.45 * F);
    const warm = smooth(29.75, 30.55, t) * (1 - smooth(30.9, 31.3, t));
    const back = smooth(30.9, 31.3, t);
    const col = V.lerp(V.lerp([0.76, 0.86, 1.0], [1.06, 0.86, 0.66], warm), [0.85, 0.9, 1.0], back);
    set.sunCol = [col[0] * k, col[1] * k, col[2] * k, set.sunCol[3]];
  },
  post(r, S, p) {
    const F = BLASTFX.flash(S.t);
    if (F <= 0.0005) return;
    p.bloom += 0.13 * F;
    p.veil += 0.035 * F;
    p.vignette *= 1 - 0.55 * F;
  },
  glareAt(st, proj) { // 29.5 <= t < 35
    const t = st.t;
    const p = proj(V.norm(V.sub(DEEP.get().S, st.cam.pos)));
    if (!p) return null;
    const remnant = 0.30 * smooth(30.2, 31.0, t) * (1 - smooth(34.4, 35.6, t));
    const old = 5.0 * smooth(SN_T, SN_T + 0.035, t) * Math.exp(-(t - SN_T) * 2.1);
    if (t >= 31.5) return { g: [p[0], p[1], old + remnant, 40 + 150 * Math.exp(-(t - SN_T) * 1.5)], c: [0.78, 0.86, 1.0, 0] };
    const F = BLASTFX.flash(t);
    const meet = smooth(31.0, 31.5, t);
    const after = (0.5 * Math.exp(-(t - SN_T) * 2.0) + 0.07) * (1 - meet) + (old + remnant) * meet;
    // c.w switches on the veiling glare, the needles and the ghosts of a blinded lens (post.wgsl)
    const veil = (F + 0.055 * Math.exp(-Math.max(0, t - 29.6) / 0.55) * smooth(29.52, 29.62, t)) * (1 - meet);
    const len = lerp(90 + 300 * F + 130 * Math.exp(-(t - SN_T) * 1.5), 40 + 150 * Math.exp(-(t - SN_T) * 1.5), meet);
    return { g: [p[0], p[1], 6.5 * F + after, len], c: [0.76, 0.85, 1.0, veil] };
  },
};
RENDER_EXTRAS.push(BLAST);
