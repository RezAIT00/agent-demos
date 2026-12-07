// ------------------------------------------------------------------ director: the one continuous camera move
const SHOTS = [];
const shot = (o) => SHOTS.push(o);
const MEMBRANES = []; // {t: hand-off time, kind, before, after, speed}
const membrane = (t, kind, before = 0.16, after = 0.18, speed = 3.0) => MEMBRANES.push({ t, kind, before, after, speed });

const DEFAULT_LOOK = { ev: 0, aperture: 0, maxCoc: 0.022, bloom: 0.045, sat: 1, contrast: 1, vig: 0.22, grain: 1, tint: [1, 1, 1], bloomSpread: 0.62 };

function shotIndex(t) {
  for (let i = 0; i < SHOTS.length; i++) if (t < SHOTS[i].t1) return i;
  return SHOTS.length - 1;
}

function layerFor(s, t) {
  return { scene: s.scene, t, ev: eventAt(t), cam: s.cam(t), p: s.params ? s.params(t) : {}, tiles: s.tiles, shot: s.name };
}

// `view` (explore mode only): {yaw, pitch, zoom} orbit offsets around the current subject
function applyView(cam, view) {
  if (!view || (!view.yaw && !view.pitch && view.zoom === 1)) return cam;
  const up = V.norm(cam.up || [0, 1, 0]);
  let off = V.sub(cam.p, cam.q);
  const dist = V.len(off) * view.zoom;
  // orbit about the subject, keeping the scene's own up vector
  const f = V.norm(off);
  const vert = clamp(V.dot(f, up), -0.999, 0.999);
  let flat = V.sub(f, V.mul(up, vert));
  if (V.len(flat) < 1e-4) flat = V.cross(up, [1, 0, 0]);
  flat = V.norm(flat);
  const side = V.cross(up, flat);
  const el = clamp(Math.asin(vert) + view.pitch, -1.45, 1.45);
  const a = view.yaw;
  const horiz = V.add(V.mul(flat, Math.cos(a)), V.mul(side, Math.sin(a)));
  off = V.add(V.mul(horiz, Math.cos(el) * dist), V.mul(up, Math.sin(el) * dist));
  return { ...cam, p: V.add(cam.q, off), d: (cam.d || V.len(V.sub(cam.p, cam.q))) * view.zoom };
}

function director(t, view) {
  t = clamp(t, 0, 60);
  const i = shotIndex(t);
  const s = SHOTS[i];
  const a = layerFor(s, t);
  if (view) a.cam = applyView(a.cam, view);
  const st = { key: s.name, a, t, shutter: typeof s.shutter === 'function' ? s.shutter(t) : s.shutter, samples: s.samples ? s.samples(t) : 8, look: { ...DEFAULT_LOOK, ...(s.look ? s.look(t) : {}), ...(window.__look || {}) } };
  const P = s.portal;
  if (P && t >= (P.from ?? -1) && t < (P.to ?? 1e9) && !view) {
    // show another shot's scene through a physical opening that belongs to this one
    const other = P.shot ? SHOTS.find((x) => x.name === P.shot) : SHOTS[i + 1];
    const b = other && layerFor(other, t);
    const p = b && P.at(t, a, b);
    if (p) {
      // express the opening in A's camera space
      const bas = camBasis(a.cam.p, a.cam.q, a.cam.r || 0, a.cam.up || [0, 1, 0]);
      const cs = (v) => [V.dot(v, bas.r), V.dot(v, bas.u), V.dot(v, bas.f)];
      st.b = b;
      st.portal = {
        c: cs(V.sub(p.c, a.cam.p)), n: cs(p.n), tx: cs(p.tx || [1, 0, 0]), ty: cs(p.ty || [0, 1, 0]),
        r: p.r, shape: p.shape || 0, rect: p.rect, tanFov: Math.tan(a.cam.f * DEG / 2),
      };
    }
  }
  if (!view) {
    for (const m of MEMBRANES) {
      const dt = t - m.t;
      const amt = dt < 0 ? smooth(-m.before, -m.before * 0.1, dt) : 1 - smooth(m.after * 0.1, m.after, dt);
      if (amt <= 0.001) continue;
      // cloud (14) billows from its own hand-off time, and holds its brightness while the exposure changes under it
      const cloud = m.kind === 14;
      st.mem = { kind: m.kind, amt, phase: (cloud ? dt : t) * m.speed, gain: cloud ? Math.pow(2, -0.25 - st.look.ev) : 1 };
    }
  }
  return st;
}
