"""Things in hands, and the arm work that goes with them. mods change the bones of a clip, props build geometry on hand and head markers for every pose."""
import numpy as np, skin as sk
from cast import h
PROP_OF = dict(phone="phone", photo="camera", paddle="paddle", row="oars", ride="reins", carry="basket", brolly="umbrella", brollywalk="umbrella")
STAFF = {"ke_moran1": ("stand", "walk", "talk"), "ke_moran2": ("stand", "walk"), "eg_elder": ("stand", "walk"), "in_kurta": (), "eg_galab": ()}
u_ = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def turn(a, b):
    """smallest rotation (F,3,3) from directions a to b"""
    a, b = u_(a), u_(b); v = np.cross(a, b); c = (a * b).sum(-1); K = np.zeros((len(a), 3, 3)); K[:, 0, 1], K[:, 0, 2], K[:, 1, 0], K[:, 1, 2], K[:, 2, 0], K[:, 2, 1] = -v[:, 2], v[:, 1], v[:, 2], -v[:, 0], -v[:, 1], v[:, 0]
    return np.eye(3)[None] + K + K @ K / np.maximum(1 + c, 1e-3)[:, None, None]
def reach(M, par, B, side, T, pole):
    """Two-bone arm: the wrist goes to T (F,3), the elbow towards pole."""
    a, b, c = B[side + " UpperArm"], B[side + " Forearm"], B[side + " Hand"]; T = np.broadcast_to(np.asarray(T, float), (len(M), 3)); S, E, H = (M[:, i, :3, 3].copy() for i in (a, b, c)); l1, l2 = np.linalg.norm(E - S, axis=1), np.linalg.norm(H - E, axis=1)
    d = np.clip(np.linalg.norm(T - S, axis=1), .1, (l1 + l2) * .985); n = u_(T - S); T = S + n * d[:, None]; x = (l1 ** 2 - l2 ** 2 + d ** 2) / (2 * d); y = np.sqrt(np.maximum(l1 ** 2 - x ** 2, 1e-6)); p = np.broadcast_to(np.asarray(pole, float), S.shape); p = u_(p - n * (p * n).sum(1, keepdims=True)); E2 = S + n * x[:, None] + p * y[:, None]
    M = sk.rotate_branch(M, par, a, turn(E - S, E2 - S), S); H1 = M[:, c, :3, 3].copy(); return sk.rotate_branch(M, par, b, turn(H1 - E2, T - E2), E2)
def mod_for(act, ph):
    """ph: phase 0..2pi of every pose"""
    n = len(ph); C, S = np.cos(ph), np.sin(ph); P = lambda x, y, z: np.stack([np.broadcast_to(q, n) for q in (x, y, z)], 1).astype(float)
    def spine(M, par, B, deg, skip=("L Thigh", "R Thigh")): b = B["Spine"]; return sk.rotate_branch(M, par, b, sk.rot("x", np.radians(np.broadcast_to(deg, n)).astype(float)), M[:, b, :3, 3].copy(), tuple(B[s] for s in skip))
    def f(B, M, par):
        hip = lambda: M[:, B["Pelvis"], :3, 3]
        if act == "paddle":
            M = spine(M, par, B, -14 - 11 * C); o = hip(); M = reach(M, par, B, "R", o + P(.36, .30 + .26 * C, .14 + .09 * S), (.6, -.4, -.5)); M = reach(M, par, B, "L", o + P(.14, .34 + .17 * C, .56 + .05 * S), (-.7, .2, -.3))
        elif act == "row":
            for s in ("L", "R"): b = B[s + " Calf"]; M = sk.rotate_branch(M, par, b, sk.rot("x", np.full(n, np.radians(58.))), M[:, b, :3, 3].copy())
            M = spine(M, par, B, -8 - 24 * C); o = hip(); [None for _ in ()]
            for s, q in (("L", -1), ("R", 1)): M = reach(M, par, B, s, o + P(q * .16, .38 + .24 * C, .30 - .05 * S), (q * .7, -.5, -.4))
        elif act == "ride":
            for s, q in (("L", 1), ("R", -1)):
                b = B[s + " Thigh"]; M = sk.rotate_branch(M, par, b, sk.rot("z", np.full(n, q * np.radians(40.))) @ sk.rot("x", np.full(n, -np.radians(30.))), M[:, b, :3, 3].copy()); b = B[s + " Calf"]; M = sk.rotate_branch(M, par, b, sk.rot("x", np.full(n, np.radians(20.))), M[:, b, :3, 3].copy())
            M = spine(M, par, B, 1 - 5 * C); o = hip(); M = reach(M, par, B, "R", o + P(.10, .36 + .03 * C, .20 + .02 * S), (.6, -.6, -.3)); M = reach(M, par, B, "L", o + P(-.08, .34 + .03 * C, .18), (-.6, -.6, -.3))
        elif act == "carry": q = M[:, B["Head"], :3, 3]; M = reach(M, par, B, "R", q + P(.20, .05, .16), (.8, -.1, -.3))
        elif act in ("brolly", "brollywalk"): q = M[:, B["R UpperArm"], :3, 3]; M = reach(M, par, B, "R", q + P(-.05, .26, -.20 + .008 * S), (.5, -.3, -.8))
        return M
    return f
MARK = ("RP", "LP", "HD", "HT", "PV", "RE")
def markers(A):
    """rest places and weights of the markers"""
    B = {n.replace("Bip01 ", ""): i for i, n in enumerate(A["names"])}; W = A["w"]; g = lambda s: sum(W[:, i] for n, i in B.items() if n.startswith(s + " Finger") or n == s + " Hand") > .6
    hd = A["co"][W[:, B["Head"]] > .6]; co = [A["co"][g("R")].mean(0), A["co"][g("L")].mean(0), hd.mean(0), np.array([hd[:, 0].mean(), hd[:, 1].mean(), hd[:, 2].max()]), A["rest"][B["Pelvis"]][:3, 3], A["rest"][B["R Forearm"]][:3, 3]]; w = np.zeros((6, W.shape[1]), np.float32); w[range(6), [B[n] for n in ("R Hand", "L Hand", "Head", "Head", "Pelvis", "R Forearm")]] = 1
    return np.array(co), w
# ---- geometry: local shape in a frame (origin O, axes X Y Z per pose)
def _box(sx, sy, sz, o=(0, 0, 0)): V = np.array([(i * sx / 2, j * sy / 2, k * sz / 2) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], float) + o; Q = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; return V, [t for a, b, c, d in Q for t in ((a, b, c), (a, c, d))]
def _tube(p, q, r, r2=None, n=6):
    p, q = np.array(p, float), np.array(q, float); d = u_(q - p); u = u_(np.cross(d, (0, 0, 1.) if abs(d[2]) < .9 else (1., 0, 0))); w = np.cross(d, u); t = np.arange(n) / n * 2 * np.pi; R = np.cos(t)[:, None] * u + np.sin(t)[:, None] * w; V = np.concatenate([p + R * r, q + R * (r if r2 is None else r2), [p], [q]])
    F = [];
    for i in range(n): j = (i + 1) % n; F += [(i, j, j + n), (i, j + n, i + n), (2 * n, j, i), (2 * n + 1, i + n, j + n)]
    return V, F
def _cat(L):
    V, F, C, o = [], [], [], 0
    for (v, f), c in L: V.append(v); F += [tuple(i + o for i in t) for t in f]; C.append(np.tile(c, (len(v), 1))); o += len(v)
    return np.concatenate(V), np.array(F), np.concatenate(C)
K_ = lambda s, a=0.: (*h(s), a)
def shape(name):
    if name == "phone": return _cat([(_box(.076, .009, .152), K_("16171a")), (_box(.068, .002, .138, (0, -.0055, 0)), K_("5a6f86"))])
    if name == "camera": return _cat([(_box(.135, .055, .085), K_("1b1b1d")), (_box(.05, .05, .03, (0, 0, .055)), K_("242427")), (_tube((0, .02, -.004), (0, .105, -.004), .035, .038, 8), K_("101012"))])
    if name == "staff": return _cat([(_tube((0, 0, 0), (0, 0, 1), .014, .011), K_("5a4230"))])                                      # z runs 0..1 along the pole
    if name == "umbrella":
        n = 8; r = .56; t = np.arange(n) / n * 2 * np.pi; V = np.concatenate([[(0, 0, .86)], np.stack([r * .55 * np.cos(t), r * .55 * np.sin(t), np.full(n, .79)], 1), np.stack([r * np.cos(t), r * np.sin(t), np.full(n, .64)], 1)]); F = []
        for i in range(n): j = (i + 1) % n; F += [(0, 1 + i, 1 + j), (1 + i, 1 + n + i, 1 + n + j), (1 + i, 1 + n + j, 1 + j)]
        return _cat([((V, F), (1, 1, 1, 1.)), (_tube((0, 0, -.12), (0, 0, .90), .007), K_("8f9396")), (_tube((0, 0, -.16), (0, 0, -.06), .014), K_("26272a"))])
    if name == "paddle": return _cat([(_tube((0, 0, -.04), (0, 0, 1.02), .015), K_("26272a")), (_tube((-.05, 0, -.03), (.05, 0, -.03), .016), K_("d0a23a")), (_box(.19, .012, .44, (0, 0, 1.22)), K_("e0b020"))])
    if name == "oars": return _cat([q for s in (-1, 1) for q in ((_tube((s * 10, 0, 0), (s * 10, 0, 2.15), .021, .018), K_("b99a68")), (_box(.165, .022, .62, (s * 10, 0, 2.44)), K_("a8241c")))])      # z = metres from the grip
    if name == "reins": return _cat([(_tube((0, 0, 0), (0, 0, 1), .007, None, 4), K_("5a2a1c")), (_tube((0, 0, 0), (0, 0, 1), .007, None, 4), K_("5a2a1c"))])
    if name == "basket": return _cat([(_tube((0, 0, 0), (0, 0, .17), .17, .25, 10), K_("a5813f")), (_tube((0, 0, .15), (0, 0, .28), .235, .06, 10), K_("7f8f35")), (_tube((0, 0, -.035), (0, 0, .01), .085, .085, 8), K_("8a3a2a"))])
def frame_(O, X, Y, Z, V): return O[:, None] + X[:, None] * V[None, :, :1] + Y[:, None] * V[None, :, 1:2] + Z[:, None] * V[None, :, 2:]
def place(name, V, m, size):
    """V local (n,3), m: markers (F,6,3) -> (F,n,3)"""
    R, L, HD, HT, PV, RE = (m[:, i] for i in range(6)); F = len(m); up = np.tile((0, 0, 1.), (F, 1)); one = lambda v: np.tile(np.asarray(v, float), (F, 1))
    if name == "phone": n = u_(HD - R); z = u_(up - n * (up * n).sum(1, keepdims=True) + n * .15); y = u_(-(n - z * (n * z).sum(1, keepdims=True))); return frame_(R - y * .02 + z * .045, np.cross(y, z), y, z, V)
    if name == "camera": c = (R + L) / 2; w = np.linalg.norm(R - L, axis=1, keepdims=True); c = np.where(w > .3, R, c); y = u_((c - HD) * (1, 1, .3)); x = u_(np.cross(y, up)); return frame_(c + y * .02 + up * .03, x, y, np.cross(x, y), V)
    if name == "staff": q = R.copy(); f = q + one((.015, .03, 0)); f[:, 2] = np.maximum(0, (R[:, 2] - R[:, 2].min()) * .5); z = f * 0; z[:] = u_(R + one((.01, .02, 0)) - f); L_ = 1.62 * size; return frame_(f, one((1, 0, 0)), np.cross(z, one((1, 0, 0))), z * L_, V * (1, 1, 1.))
    if name == "umbrella": z = u_(one((-.06, -.10, 1.))); x = u_(np.cross(one((0, 1, 0)), z)); return frame_(R + one((0, .015, 0)), x, np.cross(z, x), z, V)
    if name == "paddle": z = u_(R - L); x = u_(np.cross(z, up)); return frame_(L, x, np.cross(z, x), z, V)
    if name == "basket": return frame_(HT + one((0, -.01, .02)), one((1, 0, 0)), one((0, 1, 0)), up, V)
    if name == "reins":
        k = len(V) // 2; out = []
        for H, x in ((R, .16), (L, -.16)): e = PV + one((x, 1.05, .05)); z = e - H; zz = u_(z); a = u_(np.cross(zz, up)); out.append(frame_(H, a, np.cross(zz, a), z, V[:k]))
        return np.concatenate(out, 1)
    if name == "oars":
        k = len(V) // 2; out = []
        for H, s in ((L, -1), (R, 1)):
            pv = PV + one((s * .75, .28, .16)); d = u_(pv - H); a = u_(np.cross(d, up)); W = (V[:k] if s < 0 else V[k:]) - (s * 10, 0, 0); out.append(frame_(H - d * .12, np.cross(d, a), a, d, W))
        return np.concatenate(out, 1)
