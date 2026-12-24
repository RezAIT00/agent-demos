p='work/WET/wet_p2.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)>=1,(a[:80]); s=s.replace(a,b)
r('drips=1., seed=0, camera=None','drips=1., splash=1., seed=0, camera=None')
r('drips  hanging drops on low edges\n','drips  hanging drops on low edges\n  splash    fine droplets kicked up where rain hits shoulders and helmets (0 = none)\n')
a='''    def adopt(ob, g):'''; assert s.count(a)==1
s=s.replace(a,'''    # ---- rain hitting the armour: every impact throws a few tiny droplets up; ballistic in real time, world space
    halo = None; n3 = N.mean(1); wt_up = np.clip(n3[:, 2] - .15, 0, 1); Aup = float((area * wt_up).sum()); s = sample(2500, wt_up) if splash > 0 and Aup > 1e-5 else None
    if s:
        P, Q, kk, o = s; ok, mm = seen(P, Q); P, Q, mm = P[ok], Q[ok], mm[ok]; f = np.array([bvh.ray_cast(Vector(p + q * .004), Vector((.12, .1, 1)).normalized(), 2.)[0] is None for p, q in zip(P, Q)], bool) if len(P) else np.zeros(0, bool); P, Q, mm = P[f], Q[f], mm[f]
        if len(P):
            K9 = 9; life = .17; T0, T1 = tr(F[0]) - life, tr(F[-1]); rate = 900 * Aup * splash; ne = int(np.clip(rate * (T1 - T0), 3, 40000)); t0e = np.sort(rng.uniform(T0, T1, ne)); pool = int(np.clip(math.ceil(rate * life * 1.7), 3, 140)); j = rng.integers(0, len(P), ne); step_t = (T1 - T0) / ne
            if step_t * pool < life: t0e = np.sort(rng.uniform(T0, T1, max(3, int((T1 - T0) / life * pool * .8)))); ne = len(t0e); j = j[:ne] if ne <= len(j) else rng.integers(0, len(P), ne)
            az = rng.uniform(0, 2 * np.pi, (ne, K9)); el = np.radians(rng.uniform(18, 72, (ne, K9))); sp = np.clip(rng.lognormal(-.25, .45, (ne, K9)), .2, 2.6); d = np.stack([np.cos(az) * np.cos(el), np.sin(az) * np.cos(el), np.sin(el)], -1); vel = unit(d + Q[j][:, None] * .5) * sp[..., None]
            rad = np.clip(rng.exponential(.00013, (ne, K9)) + .00009, .00009, .0006); rad = np.maximum(rad, mm[j][:, None] * .42); phi = (1 + 5 ** .5) / 2; ico = unit(np.array([(-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0), (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi), (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1)], float))
            icf = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]); fr = []; org = P[j]
            for f in F:
                t = tr(f); i = np.searchsorted(t0e, t, side='right') - 1; ev = np.arange(i - pool + 1, i + 1); slot = np.mod(ev, pool); C = np.zeros((pool, K9, 3)); R_ = np.zeros((pool, K9)); g_ = ev >= 0; e = ev[g_]; dt = (t - t0e[e])[:, None]; al = dt < life; z = 4.905 * dt * dt
                q = org[e][:, None] + vel[e] * dt[..., None]; q[..., 2] -= z; C[slot[g_]] = q; R_[slot[g_]] = rad[e] * al; fr.append((C[:, :, None] + ico[None, None] * R_[..., None, None]).reshape(-1, 3))
            halo = Soup(); m = pool * K9; halo.f.append((icf[None] + (np.arange(m) * 12)[:, None, None]).reshape(-1, 3)); halo.n = m * 12
            ob = halo.obj(f"WET_halo_{tag or seed}", coll, fr[len(fr) // 2]); path = os.path.join(ROOT, "cache", "wet", f"{tag or 'x'}_{seed}_halo_{os.getpid()}.pc2"); pc2(path, list(zip(F, fr))); md = ob.modifiers.new("bake", 'MESH_CACHE'); md.cache_format = 'PC2'; md.filepath = path; say(f"splash halo: {ne} impacts, {m} droplets in the pool")
    def adopt(ob, g):''')
open(p,'w',encoding='utf-8').write(s)
