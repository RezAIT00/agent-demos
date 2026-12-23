"""Which countries need their NEAR and CUT detail at which film frame, and how to cut the film into render chunks. No Blender needed.
python world/detail.py            table of switches, how much of the picture each one touches, and the chunks
NEAR: land in view within NEAR_M, or anything within 60 m, or inside the country's own near_frames (scene frames) while its land is in view within NEAR_CAP (the ranges were written for older flights; beyond that the FAR twins do). CUT: a cut face in view within CUT_M while the disc is open, and always while the camera is below the surface of that land.
FAR (light twins) is shown exactly when NEAR is not. Every switch slides up to SLIDE frames outwards, to where the wedge fills least of the picture."""
import os, json, numpy as np
RT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CODES = ["jp", "eg", "is", "br", "us", "in", "au", "ke"]; HALF = np.radians(22.5); HINGE = 1200 * np.cos(HALF)
NEAR_M, NEAR_CAP, CUT_M, SLIDE, JOIN = 200., 350., 400., 60, 60


def _pts():
    """Sample points of one wedge in its own space: position, normal, area."""
    P, N, A = [], [], []; r = np.linspace(80, 1180, 23); dr = r[1] - r[0]; u = np.linspace(-.95, .95, 11) * HALF; du = u[1] - u[0]
    R_, U = np.meshgrid(r, u, indexing="ij"); P.append(np.stack([R_ * np.sin(U), R_ * np.cos(U), 0 * R_], -1).reshape(-1, 3)); N.append(np.tile([0, 0, 1.], (R_.size, 1))); A.append((R_ * dr * du).ravel())
    dep = np.interp(r, [60, 300, 600, 900, 1100, 1200], [440, 425, 350, 240, 165, 120])
    for s in (-1, 1):
        for t in (.1, .35, .65, .9): P.append(np.stack([s * r * np.sin(HALF), r * np.cos(HALF), -dep * t], -1)); N.append(np.tile([s * np.cos(HALF), -np.sin(HALF), 0], (len(r), 1))); A.append(dr * dep / 4)
    return np.vstack(P), np.vstack(N), np.concatenate(A), R_.size


_T = {}
def top(cc, x, y):
    """Height of the published land at x, y (metres, land space), from world/tops.py. 0 where nothing was measured."""
    if not _T:
        p = os.path.join(RT, "world", "cache", "tops.npz"); _T["-"] = 0
        if os.path.exists(p): z = np.load(p); _T.update({k: z[k] for k in z.files})
    if cc not in _T: return np.zeros(np.shape(x))
    i, j = np.floor((np.asarray(x) + 492) / 24.).astype(int), np.floor((np.asarray(y) - 24) / 24.).astype(int); ok = (i >= 0) & (i < 41) & (j >= 0) & (j < 51); return np.where(ok, np.maximum(_T[cc][np.clip(i, 0, 40), np.clip(j, 0, 50)], 0), 0.)


def wedge(e, k):
    """World matrix of land k at one flight entry as (3x3, offset): world = p @ M.T + o. From "wedges"; older flight files without it fall back to gap, folds, lift."""
    if e.get("wedges"):
        w, x, y, z = np.array(e["wedges"][k][3:], float) / np.linalg.norm(e["wedges"][k][3:]); return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]]), np.array(e["wedges"][k][:3], float)
    fo = np.radians(e.get("folds", [e["fold"]] * 8)[k]); c, s = np.cos(fo), np.sin(fo); X = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); a = -np.pi / 4 * k; Z = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
    return Z @ X, Z @ (np.array([0, e["gap"] + HINGE, e["lift"]]) - X @ [0, HINGE, 0])


def _views(F):
    """land[f, cc], cut[f, cc]: metres to the nearest land / cut face in view; share[f, cc]: part of the picture the wedge fills (0-1, white-out counted as hidden)."""
    P, N, A, T = _pts(); n = len(F); PK = [np.vstack([np.column_stack([P[:T, :2], np.maximum(top(cc, P[:T, 0], P[:T, 1]) - 4, 0)]), P[T:]]) for cc in CODES]; land, cut, share = np.zeros((n, 8)), np.zeros((n, 8)), np.zeros((n, 8)); C = np.array([e["cam"] for e in F], float)
    for i, e in enumerate(F):
        w, x, y, z = C[i, 3:7] / np.linalg.norm(C[i, 3:7]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])
        tx = 18. / C[i, 7]; ty = tx * 9 / 16
        for k in range(8):
            M, o = wedge(e, k); P = PK[k]; W = P @ M.T + o - C[i, :3]; d = np.linalg.norm(W, axis=1); V = W @ R; D = np.maximum(-V[:, 2], 1e-3)
            on = (V[:, 2] < 0) & (np.abs(V[:, 0]) < tx * D) & (np.abs(V[:, 1]) < ty * D); face = np.maximum(0, -((N @ M.T) * W).sum(1) / d); see = np.where(on & (face > .02), d, 1e9); land[i, k] = 0. if d.min() < 60 else see[:T].min(); cut[i, k] = see[T:].min(); share[i, k] = min(1., (A * face / np.maximum(d, 20) ** 2 * on).sum() / (4 * tx * ty)) * (1 - min(1., e.get("white", 0.)))
    return land, cut, share


def _near_frames(cc):
    try: n = json.load(open(os.path.join(RT, "countries", cc, "handoff.json"), encoding="utf-8")).get("near_frames"); n = n if hasattr(n[0], "__len__") else [n]; return [(float(a), float(b)) for a, b in n]
    except Exception: return []


def _runs(m): d = np.flatnonzero(np.diff(np.r_[0, m.astype(int), 0])); return [(a, b) for a, b in zip(d[::2], d[1::2])]


def inside(F, k):
    """bool[n]: the camera is in the ground of land k (stepwell, tomb, ice cave, tunnel) or within 40 m of its cut face, below its surface (so close, no measuring point of the face may be in the picture). The rooms it flies through belong to CUT, and from inside no cut face is "in view"."""
    m = np.zeros(len(F), bool)
    for i, e in enumerate(F):
        M, o = wedge(e, k); x, y, z = (np.array(e["cam"][:3], float) - o) @ np.asarray(M, float); r = np.hypot(x, y)
        m[i] = 20 < r < 1260 and np.sin(HALF - abs(np.arctan2(x, y))) * r > -40 and -450 < z < float(top(CODES[k], np.array([x]), np.array([y]))[0]) + 3
    return m


def states(F):
    """{cc: {"NEAR": bool[n], "CUT": bool[n]}}, share, land, cut"""
    land, cut, share = _views(F); S = np.array([e.get("scene_frame") or e["f"] for e in F], float); opened = np.array([e["gap"] > 1.5 or e["fold"] > 1 for e in F]); n = len(F); out = {}
    for k, cc in enumerate(CODES):
        deep = inside(F, k); need = land[:, k] < NEAR_M; need |= deep   # in the ground (canyon, stepwell, cave) no point of the land is "in view" from below: near all the same
        for a, b in _near_frames(cc): need |= (S >= a) & (S <= b) & (land[:, k] < NEAR_CAP)
        out[cc] = {}
        for tag, m in (("NEAR", need), ("CUT", (cut[:, k] < CUT_M) & opened | deep)):
            m = m.copy()
            for a, b in _runs(~m):
                if b - a < JOIN and a > 0 and b < n: m[a:b] = True
            r = m.copy(); pen = lambda q, c: share[np.clip(q, 0, n - 1), k] + 2e-4 * np.abs(q - c)
            for a, b in _runs(m):
                if a > 0: q = np.arange(max(0, a - SLIDE), a + 1); r[q[np.argmin(pen(q, a))]:a] = True
                if b < n: q = np.arange(b, min(n, b + SLIDE) + 1); r[b:q[np.argmin(pen(q, b))]] = True
            if tag == "CUT": r &= opened | deep
            if tag == "CUT":                                                                   # the openings in the cut faces are filled by CUT, closed by the covers in FAR: a few frames with neither let the sun through (film 1323-1326: the shadow of Australia went out on Kenya)
                for _, b in _runs(r): r[b:next((y for x, y in _runs(out[cc]["NEAR"]) if x < b < y <= b + 8), b)] = True
            out[cc][tag] = r
    return out, share, land, cut


def seen(F, wide=1.35, pad=10, join=40):
    """{cc: bool[n]}: may any part of this land, its rock or its buildings be in the picture (wide = room around the picture, pad = frames before and after)? Out of view only its big shapes stay, for shadows and reflections (collection <cc>_SHADE, world/lod.py): Cycles walks through every object three times per frame, seen or not."""
    P, _, _, T = _pts(); n = len(F); out = {}; C = np.array([e["cam"] for e in F], float); q = C[:, 3:7] / np.linalg.norm(C[:, 3:7], axis=1, keepdims=True)
    for k, cc in enumerate(CODES):
        h = np.maximum(top(cc, P[:T, 0], P[:T, 1]), 0) + 8; r = np.hypot(P[:T, 0], P[:T, 1]); low = P[:T].copy(); low[:, 2] = -np.interp(r, [60, 300, 600, 900, 1100, 1200], [440, 425, 350, 240, 165, 120]); A = [P, low] + [np.column_stack([P[:T, :2], h * t]) for t in (.5, 1.)]; Q = np.vstack(A); m = np.zeros(n, bool)
        for i, e in enumerate(F):
            w, x, y, z = q[i]; R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])
            M, o = wedge(e, k); W = Q @ M.T + o - C[i, :3]; V = W @ R; D = -V[:, 2]; tx = 18. / C[i, 7] * wide; g = 45.                     # g: the points stand up to 90 m apart
            m[i] = (np.einsum("ij,ij->i", W, W).min() < 130. ** 2) or bool(((D > -g) & (np.abs(V[:, 0]) < tx * np.maximum(D, 0) + g) & (np.abs(V[:, 1]) < tx * 9 / 16 * np.maximum(D, 0) + g)).any())
        for a, b in _runs(m): m[max(0, a - pad):b + pad] = True
        for a, b in _runs(~m):
            if b - a < join: m[a:b] = True
        out[cc] = m
    return out


def sees(F, pos, r, far=1e9, wide=1.2, pad=8):
    """bool[n]: may a ball of radius r around pos (one per frame) be in the picture and nearer than far? The lands in front of it are not looked at."""
    m = np.zeros(len(F), bool)
    for i, (e, p) in enumerate(zip(F, pos)):
        w, x, y, z = np.array(e["cam"][3:7]) / np.linalg.norm(e["cam"][3:7]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])
        v = (np.array(p, float) - e["cam"][:3]) @ R; t = 18. / e["cam"][7] * wide; m[i] = np.linalg.norm(v) < min(far, 1e9) and -v[2] > -r and abs(v[0]) < t * max(-v[2], 0) + r and abs(v[1]) < t * 9 / 16 * max(-v[2], 0) + r
    for a, b in _runs(m): m[max(0, a - pad):b + pad] = True
    return m


LOD_M = 400.                                                                              # further away than this for a whole run: the light copy (world/lod.py), triangles there are smaller than a pixel


def light(F, use=None):
    """{cc: True} where the light copy is enough for all film frames of a run: no NEAR, no CUT, nothing in view closer than LOD_M."""
    st, sh, land, cut = states(F); ix = [f - 1 for f in use] if use else slice(None); return {c: bool(land[ix, k].min() > LOD_M and cut[ix, k].min() > LOD_M * .7 and not st[c]["NEAR"][ix].any() and not st[c]["CUT"][ix].any()) for k, c in enumerate(CODES)}


def chunks(F, frames, size=75):
    """Cut the list of film frames into runs of at most `size`, with borders at the switches, so few countries are loaded at once."""
    st = states(F)[0]; sig = np.array([st[c][t] for c in CODES for t in ("NEAR", "CUT")]).T; out, cur = [], []; big = lambda c: sum(bool(st[x]["NEAR"][f - 1]) for x in CODES for f in c[:1])
    for f in frames:
        if cur and (len(cur) >= size or (len(cur) >= 20 and (sig[f - 1] != sig[cur[-1] - 1]).any())): out.append(cur); cur = []
        cur.append(f)
    return out + ([cur] if cur else [])


if __name__ == "__main__":
    F = json.load(open(os.path.join(RT, "flight", "flight.json"))); F = sorted(F["frames"] if isinstance(F, dict) else F, key=lambda e: e["f"]); st, sh, la, cu = states(F)
    for k, cc in enumerate(CODES):
        for t in ("NEAR", "CUT"): print(cc, t, "  ".join(f"{a + 1}-{b} (on: {sh[a, k] * 100:.0f} % of picture, {min(9999, (la if t == 'NEAR' else cu)[a, k]):.0f} m; off: {sh[min(b, len(F) - 1), k] * 100:.0f} %)" for a, b in _runs(st[cc][t])))
    N, C = [sum(st[c][t].astype(int) for c in CODES) for t in ("NEAR", "CUT")]; print("loaded at once: NEAR mean %.1f max %d, CUT mean %.1f max %d" % (N.mean(), N.max(), C.mean(), C.max()))
    ch = chunks(F, [e["f"] for e in F]); print(len(ch), "chunks"); print("full countries per chunk", "  ".join(f"{c[0]}-{c[-1]}:" + "+".join(x for x, v in light(F, c).items() if not v) for c in ch)); print("  ".join(f"{c[0]}-{c[-1]}:" + "+".join(x for x in CODES if any(st[x]["NEAR"][f - 1] for f in c)) + "/" + "+".join(x for x in CODES if any(st[x]["CUT"][f - 1] for f in c)) for c in ch))


def smear(F, use):
    """px at 1080p a land itself moves in the picture while the shutter is open (camera standing still), one number per film frame in use; 0 = it stands."""
    r = np.array([70, 300, 600, 900, 1190.]); u = np.linspace(-.9, .9, 5) * HALF; R, U = np.meshgrid(r, u, indexing="ij"); P = np.stack([R * np.sin(U), R * np.cos(U), 0 * R], -1).reshape(-1, 3); out = []
    pts = lambda e: np.array([P @ np.asarray(M, float).T + np.asarray(o, float) for M, o in (wedge(e, k) for k in range(8))])
    for f in use:
        e, d = F[f - 1], F[max(f - 2, 0)]; w, x, y, z = np.array(e["cam"][3:7]) / np.linalg.norm(e["cam"][3:7]); C = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])
        g = e["cam"][7] / 36 * 1920; a, b = ((pts(q) - np.array(e["cam"][:3])) @ C for q in (d, e)); s = lambda v: v[..., :2] / np.maximum(-v[..., 2:], 5) * g; pa, pb = s(a), s(b)
        ok = (a[..., 2] < -5) & (b[..., 2] < -5) & (np.abs(pb[..., 0]) < 1050) & (np.abs(pb[..., 1]) < 620); m = np.linalg.norm(pb - pa, axis=-1) * e.get("shutter", .5); moved = np.abs(pts(e) - pts(d)).max() > 1e-4; out.append(max(float(np.where(ok, m, 0).max()), 1e-3 * moved))
    return np.array(out)
