"""Everything of Marmalade below the chin, and the hat: coat, paws, legs, tail, scarf. Rig coordinates: metres, feet on Z = 0, facing -Y.

Forms are signed distance shapes meshed by mm_geo.surface_nets and relaxed on their own surface, so the quads are even. Weights: points that clearly belong to
one bone are pinned, everything between follows a harmonic field on the mesh (Net.spread), which gives soft shoulders, hips and elbows without painting."""
import math

import numpy as np

import mm_cloth as cloth
import mm_geo as g
from mm_face import ear_depth, mix, wobble
from mm_geo import A, lin, smax, smin, step
from mm_head import CREAM, FUR, FUR_HI, STRIPE

COAT, COAT_HI, SCARF, SCARF_HI, HAT, WOOD, WOOD_ODD, PAD = "#1E5038", "#2E6E4C", "#C22E3C", "#DA4850", "#BE2C39", "#C08A4E", "#6E4327", "#E58C88"


# ------------------------------------------------------------------ weights
def blended(net, pins):
    """pins: [(mask, {bone: number or array}), ...]. Returns one dict per vertex; unpinned vertices blend smoothly between the pinned ones."""
    names = sorted({b for _, w in pins for b in w})
    W, pin = np.zeros((net.n, len(names))), np.zeros(net.n, bool)
    for m, w in pins:
        W[m] = 0
        for b, x in w.items():
            W[m, names.index(b)] = np.broadcast_to(x, (net.n,))[m]
        pin |= m
    W = np.clip(net.spread(W, pin), 0, 1)
    W[W < .012] = 0
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    W = np.round(W, 3)
    return [{names[j]: float(r[j]) for j in np.flatnonzero(r)} for r in W]


def along(p, a, b):
    """Parameter on the segment a-b (not clipped) and distance to its axis."""
    a, b = A(a), A(b)
    ab = b - a
    t = (p - a) @ ab / (ab @ ab)
    return t, np.linalg.norm(p - a - t[:, None] * ab, axis=1)


def spine_weights(L, z):
    """Weights of the body column by height, as {bone: array}."""
    bones = ["hips", "spine_01", "spine_02", "chest"]
    cuts = [L[b][0].z for b in bones[1:]]
    r, left = {}, np.ones(len(z))
    for b, c in zip(bones, cuts):
        up = step(c - .045, c + .045, z)
        r[b] = left * (1 - up)
        left = left * up
    r[bones[-1]] = left
    return r


# ------------------------------------------------------------------ coat
TORSO_Z = [.135, .17, .22, .30, .38, .46, .54, .60, .645, .690, .74]
TORSO_W = [.214, .210, .202, .193, .182, .165, .146, .130, .112, .080, .060]
TORSO_D = [.186, .184, .180, .172, .160, .144, .127, .112, .098, .076, .058]
HEM, THICK = .150, .016


def torso_form(p):
    x, y, z = p.T
    w, d = np.interp(z, TORSO_Z, TORSO_W), np.interp(z, TORSO_Z, TORSO_D)
    y = y - np.interp(z, [.15, .45, .7], [-.012, 0, .004])                  # the belly is carried a little forward
    a = np.sqrt((x / w) ** 2 + (y / d) ** 2) + 1e-6
    gx = np.sqrt((x / w ** 2) ** 2 + (y / d ** 2) ** 2) / a
    return (a - 1) / np.maximum(gx, 1e-6) * .97


def sleeve_pts(L, s):
    sh, el = (A(q) for q in L[f"upper_arm.{s}"])
    wr = A(L[f"forearm.{s}"][1])
    return sh, el, wr


def coat_form(L):
    arms = []
    for s in "LR":
        sh, el, wr = sleeve_pts(L, s)
        arms.append(([sh * A(.70, 1, 1) + A(0, 0, .012), sh, el, wr + g.unit(wr - el) * .05], [.066, .068, .063, .072]))

    def f(p):
        t = torso_form(p)
        for pts, r in arms:
            t = smin(t, g.limb(p, pts, r), .038)
        # soft folds: the coat drapes from the shoulders and gathers in the bend of the arm
        x, y, z = p.T
        a = np.arctan2(x, -y)
        t = t - .0045 * np.sin(a * 9 + 1.3 * np.sin(z * 11)) * step(.40, .16, z) * (np.abs(x) < .24)
        # the front: his left side laps over his right
        t = t - .0055 * step(-.050, -.044, x) * step(.0, -.06, y) * step(.70, .60, z) * (np.abs(x) < .20)
        return t
    return f


def coat(k, L, mat, q=1.0):
    f = coat_form(L)
    ends = []
    for s in "LR":
        _, el, wr = sleeve_pts(L, s)
        d = g.unit(wr - el)
        ends.append((wr + d * .012, d, 1 if s == "L" else -1))

    def shell(p):
        o = f(p) - .0030 * step(.0285, .0245, hem_height(p, ends))              # hem and cuffs are turned up: twice as thick
        cut = (HEM + .010 * np.sin(np.arctan2(p[:, 0], -p[:, 1]) * 3 + .6)) - p[:, 2]
        cut = np.maximum(cut, p[:, 2] - .705)
        for e, d, sx in ends:
            cut = np.where((p[:, 0] * sx > .27), np.maximum(cut, (p - e) @ d), cut)
        hollow = np.maximum(o + THICK, -cut - .060)                        # a lining only 6 cm deep: nobody sees further in, and a thin shell everywhere tears
        return smax(smax(o, -hollow, .004), cut, .006)
    V, F = g.surface_nets(shell, (-.46, -.225, .125), (.46, .215, .73), .0078 / q)
    net = g.Net(len(V), F)
    V = net.smooth(V, 2, .4)
    V = net.relax(V, shell, np.ones(len(V)), 8, .5)
    F = [tuple(int(i) for i in q_) for q_ in F]
    x, y, z = V.T
    body = spine_weights(L, z)
    pins = []
    low = z < .30
    side = step(-.075, .075, x)
    leg = .60 * step(.30, .17, z) * (.35 + .65 * step(.0, .09, np.abs(y)))
    skirt = {b: w * (1 - leg) for b, w in body.items()}
    skirt["thigh.L"], skirt["thigh.R"] = leg * side, leg * (1 - side)
    arm_zone = np.zeros(len(V), bool)
    armpins = []
    for s, sx in (("L", 1), ("R", -1)):
        sh, el, wr = sleeve_pts(L, s)
        tu, du = along(V, sh, el)
        tf, df = along(V, el, wr)
        on = (x * sx > sh[0] * sx - .02) & (np.minimum(du, df) < .100) & (np.abs(x) > np.interp(z, TORSO_Z, TORSO_W) + .018)
        arm_zone |= on
        armpins += [(on & (tu > .50) & (tu < .74) & (du < .1), {f"upper_arm.{s}": 1.0}), (on & (tf > .28) & (df < .1), {f"forearm.{s}": 1.0})]
        top = (np.abs(x * sx - .088) < .012) & (z > .625)
        armpins.append((top, {f"shoulder.{s}": .55, "chest": .45}))
    core = (np.abs(x) < .070) | ((z < .50) & ~arm_zone)
    pins = [(core & ~low, body), (low & ~arm_zone, skirt)] + armpins
    W = blended(net, pins)
    n = wobble(V, 14, 2)
    tint = mix(lin(COAT), lin(COAT_HI), .30 + .22 * n)
    tint = mix(tint, lin("#123324"), .55 * step(.012, 0, shell_edge(V, ends)))
    k.add("coat", V, F, mat, W, tint=tint)
    return f, net


def hem_height(p, ends):
    """Metres above the hem, or from the end of a sleeve."""
    d = p[:, 2] - (HEM + .010 * np.sin(np.arctan2(p[:, 0], -p[:, 1]) * 3 + .6))
    for e, dr, sx in ends:
        d = np.where(p[:, 0] * sx > .27, -((p - e) @ dr), d)
    return d


def shell_edge(V, ends):
    """Distance to the hem and to the cuffs, for the darker seam that runs along them."""
    d = np.abs(V[:, 2] - HEM - .020)
    for e, dr, sx in ends:
        d = np.where(V[:, 0] * sx > .24, np.minimum(d, np.abs((V - e) @ dr + .022)), d)
    return d


def on_front(f, x, z, y0=-.30):
    """Points of the coat's front at (x, z) and their normals."""
    x, z = np.broadcast_arrays(np.atleast_1d(A(x)), np.atleast_1d(A(z)))
    o = np.stack([x, np.full(x.shape, y0), z], 1)
    t = g.cast(f, o, np.tile(A(0, 1, 0), (len(o), 1)), 0, .4, 60, enter=True)
    p = o + np.nan_to_num(t, nan=.2)[:, None] * A(0, 1, 0)
    return p, g.normals_of(f, p)


def plate(k, name, f, mat, xz, L, size, thick=.007, corner=.35, nu=16, nv=16, tint=None, side=None, skirt=True):
    """A stitched-on patch: a rounded rectangle that lies on the coat. xz: its centre, size: half width and half height. side: (origin, u, v, out) for one that is not on the front."""
    u, v = np.meshgrid(np.linspace(-1, 1, nu + 1), np.linspace(-1, 1, nv + 1))
    u, v = u.ravel(), v.ravel()
    r = np.maximum(np.abs(u), np.abs(v))
    k2 = (np.abs(u) ** 5 + np.abs(v) ** 5) ** .2 + 1e-9
    uu, vv = u * r / k2, v * r / k2
    if side is None:
        P, N = on_front(f, xz[0] + uu * size[0], xz[1] + vv * size[1])
    else:
        o, eu, ev, out = side
        q = o + (uu * size[0])[:, None] * eu + (vv * size[1])[:, None] * ev + out * .12
        t = g.cast(f, q, np.tile(-out, (len(q), 1)), 0, .22, 50, enter=True)
        P = q - np.nan_to_num(t, nan=.1)[:, None] * out
        N = g.normals_of(f, P)
    h = thick * step(1.0, .80, r) - .003
    P = P + N * h[:, None]
    s = nu + 1
    F = [(j * s + i, j * s + i + 1, (j + 1) * s + i + 1, (j + 1) * s + i) for j in range(nv) for i in range(nu)]
    a, b, c = P[F[nu * nv // 2 + nu // 2][0]], P[F[nu * nv // 2 + nu // 2][1]], P[F[nu * nv // 2 + nu // 2][2]]
    if np.cross(b - a, c - a) @ N[len(N) // 2] < 0:
        F = [tuple(reversed(q)) for q in F]
    return P, F, r


def nearest_weights(V, P, W, k=4):
    """Copy weights from the coat to something that is sewn on it."""
    out = []
    for v in V:
        d = np.linalg.norm(P - v, axis=1)
        o = np.argpartition(d, k)[:k]
        w = 1 / (d[o] + 1e-4)
        w /= w.sum()
        r = {}
        for i, x in zip(o, w):
            for b, y in W[i].items():
                r[b] = r.get(b, 0) + x * y
        t = sum(r.values())
        out.append({b: float(y / t) for b, y in r.items()})
    return out


def seams(k, L, f, mat, sewn):
    """Rows of stitches: hem, cuffs, the edge of the front, pockets and the patch."""
    a, b = k.parts["coat"]
    CV, CW = k.V[0], k.W[a:b]
    w = lambda v: nearest_weights(v, CV, CW)
    t = np.linspace(0, 2 * math.pi, 160, endpoint=False)
    o = np.stack([.40 * np.sin(t), -.40 * np.cos(t), HEM + .0335 + .010 * np.sin(np.arctan2(.40 * np.sin(t), .40 * np.cos(t)) * 3 + .6)], 1)
    d = np.stack([-np.sin(t), np.cos(t), 0 * t], 1)
    P = o + d * g.cast(f, o, d, 0, .4, 90, enter=True)[:, None]
    cloth.sew(k, "sew_hem", P, g.normals_of(f, P), mat, w, closed=True)
    for s in "LR":
        _, el, wr = sleeve_pts(L, s)
        ax = g.unit(wr - el)
        x = g.unit(np.cross(ax, A(0, 0, 1)))
        y = np.cross(ax, x)
        t = np.linspace(0, 2 * math.pi, 60, endpoint=False)
        r = np.cos(t)[:, None] * x + np.sin(t)[:, None] * y
        o = wr + ax * (.012 - .0335) + r * .12
        P = o - r * g.cast(f, o, -r, 0, .12, 60, enter=True)[:, None]
        cloth.sew(k, f"sew_cuff{s}", P, g.normals_of(f, P), mat, w, closed=True)
    z = np.linspace(HEM + .036, .60, 50)
    P, N = on_front(f, np.full(50, -.030), z)
    cloth.sew(k, "sew_front", P, N, mat, w)
    for i, (P, N) in enumerate(sewn):
        cloth.sew(k, f"sew_{i}", P, N, mat, w, length=.0075, gap=.0065, r=.0012, closed=True)


def trimmings(k, L, f, coat_m, patch_m, wood_m, odd_m, rope_m):
    """Pockets, a patched left elbow, three toggles (one does not match) with their loops of cord."""
    a, b = k.parts["coat"]
    CV, CW = k.V[-1], k.W[a:b]
    sew = lambda v: nearest_weights(v, CV, CW)
    sewn = []                                                              # outlines that get stitches: a ring of points a little inside the edge

    def outline(P, nu, nv):
        """The ring at 82 % of a plate, with normals."""
        Q = P.reshape(nv + 1, nu + 1, 3)
        N = np.cross(np.gradient(Q, axis=1), np.gradient(Q, axis=0))
        N = g.unit(N)
        N = N * (1 if (N * (Q - A(0, 0, Q[..., 2].mean()))).sum() > 0 else -1)
        a_, b_ = 1 + nu // 14, 1 + nv // 14
        i = np.concatenate([np.stack([np.full(nu - 2 * a_, b_), np.arange(a_, nu - a_)], 1), np.stack([np.arange(b_, nv - b_), np.full(nv - 2 * b_, nu - a_)], 1),
                            np.stack([np.full(nu - 2 * a_, nv - b_), np.arange(nu - a_, a_, -1)], 1), np.stack([np.arange(nv - b_, b_, -1), np.full(nv - 2 * b_, a_)], 1)])
        sewn.append((Q[i[:, 0], i[:, 1]], N[i[:, 0], i[:, 1]]))
    for s in (1, -1):
        P, F, r = plate(k, "pocket", f, coat_m, (s * .112, .268), L, (.050, .052))
        t = mix(lin(COAT_HI), lin("#123324"), .65 * step(.72, .80, r) * step(.96, .88, r))
        k.add(f"pocket{s}", P, F, coat_m, sew(P), tint=t)
        outline(P, 16, 16)
        P, F, r = plate(k, "flap", f, coat_m, (s * .112, .312), L, (.055, .018), thick=.013, nv=10)
        k.add(f"flap{s}", P, F, coat_m, sew(P), tint=mix(lin(COAT_HI), lin(COAT), .4))
    sh, el, wr = sleeve_pts(L, "L")
    ax = g.unit(wr - sh)
    out = g.unit(A(.35, .90, .30) - ax * (A(.35, .90, .30) @ ax))
    P, F, r = plate(k, "patch", f, patch_m, None, L, (.050, .036), thick=.008, side=(el, ax, np.cross(ax, out), out))
    outline(P, 16, 16)
    k.add("elbowpatch", P, F, patch_m, sew(P), tint=mix(lin("#8E5A3C"), lin("#5B3524"), .8 * step(.72, .80, r) * step(.96, .88, r)))
    for i, z in enumerate((.545, .440, .335)):
        (c,), (n,) = on_front(f, -.030, z)
        c = c + n * .017
        tilt = (.05, -.10, .16)[i]
        d = A(math.cos(tilt), 0, math.sin(tilt))
        d = g.unit(d - n * (d @ n))
        u = np.linspace(-1, 1, 11)
        pts = c + d * (u * .034)[:, None]
        rad = np.interp(np.abs(u), [0, .55, 1], [.0118, .0112, .0068])
        v, fc, _ = k.tube_geometry(pts, rad, 12, 1.0, 3)
        w = sew(c[None])[0]
        k.add(f"toggle{i}", v, fc, odd_m if i == 2 else wood_m, w)
        for sd, x1 in ((1, .052), (-1, -.105)):
            q = np.linspace(0, 1, 9)
            for off in (.0055, -.0055):
                X = -.030 + sd * .004 + (x1 + .030 - sd * .004) * q
                p, nn = on_front(f, X, z + off * (1 + .4 * np.sin(math.pi * q)) + math.tan(tilt) * .3 * (X + .03))
                p = p + nn * .0045
                v, fc, _ = k.tube_geometry(p, np.full(9, .0038), 7, 1.0, 1)
                k.add(f"cord{i}{sd}{off}", v, fc, rope_m, sew(v))
            (p,), (nn,) = on_front(f, x1, z + math.tan(tilt) * .3 * (x1 + .03))
            P, F, r = plate(k, "tab", f, patch_m, (x1, z + math.tan(tilt) * .3 * (x1 + .03)), L, (.017, .017), thick=.008, nu=8, nv=8)
            k.add(f"tab{i}{sd}", P, F, patch_m, sew(P), tint=mix(lin("#8E5A3C"), lin("#5B3524"), .7 * step(.60, .75, r)))
    return sewn


# ------------------------------------------------------------------ paws
def paw(k, L, s, fur, pad_m, q=1.0):
    """A big soft mitten of a paw: palm, three plump fingers with shallow grooves, a thumb, rose pads."""
    wr, h1 = (A(p) for p in L[f"hand.{s}"])
    ax, palm = g.unit(h1 - wr), A(L[f"palm.{s}"])
    H = L["p"]["hand"] * L["height"]
    fing = {n: [A(L[f"{n}_01.{s}"][0]), A(L[f"{n}_01.{s}"][1]), A(L[f"{n}_02.{s}"][1])] for n in ("finger_a", "finger_b", "finger_c", "thumb")}
    R = np.stack([ax, np.cross(palm, ax), palm], 1)
    fr = {"finger_a": .0320, "finger_b": .0345, "finger_c": .0315, "thumb": .0285}

    def f(p):
        d = g.limb(p, [wr - ax * .075, wr - ax * .01, wr + ax * .03], [.043, .042, .046])
        d = smin(d, g.ellipsoid(p, wr + ax * H * .38, (H * .46, H * .49, H * .33), R, 2.2), .024)
        fs = np.full(len(p), 9.0)
        for n, (a, b, c) in fing.items():
            root = a - ax * .020 if n != "thumb" else a - (b - a) * .3
            r = fr[n]
            e = g.limb(p, [root, b, c - g.unit(c - b) * .016], [r * .98, r * 1.03, r])
            if n == "thumb":
                d = smin(d, e, .016)
            else:
                fs = smin(fs, e, .0030)
        d = smin(d, fs, .011)
        pads = [(wr + ax * H * .40 + palm * H * .295, (.034, .036, .012))] + [(fing[n][1] * .45 + fing[n][2] * .55 + palm * fr[n] * .78, (.0155, .0150, .0090)) for n in ("finger_a", "finger_b", "finger_c")]
        for c, r in pads:
            d = smin(d, g.ellipsoid(p, c, r, R), .004)
        return d
    pts = np.vstack([wr - ax * .08, wr] + [x[-1] for x in fing.values()])
    lo, hi = pts.min(0) - .06, pts.max(0) + .06
    V, F = g.surface_nets(f, lo, hi, .0056 / q)
    net = g.Net(len(V), F)
    V = net.relax(net.smooth(V, 1, .4), f, np.ones(len(V)), 5, .5)
    t, _ = along(V, wr, h1)
    best = np.stack([np.minimum(*(np.linalg.norm(V - np.clip(along(V, a, b)[0], 0, 1)[:, None] * (b - a) - a, axis=1) for a, b in ((x[0], x[1]), (x[1], x[2])))) for x in fing.values()])
    who = best.argmin(0)
    pins = [((t < -.10), {f"forearm.{s}": .6, f"hand.{s}": .4})]
    not_fing = np.ones(len(V), bool)
    for i, (n, x) in enumerate(fing.items()):
        t1, t2 = along(V, x[0], x[1])[0], along(V, x[1], x[2])[0]
        mine = (who == i) & (best[i] < fr[n] * 1.25)
        pins += [(mine & (t1 > .45) & (t2 < -.05), {f"{n}_01.{s}": 1.0}), (mine & (t2 > .30), {f"{n}_02.{s}": 1.0})]
        not_fing &= ~(mine & (t1 > -.10))
    pins.insert(1, (not_fing & (t > .12) & (t < .85 if True else 1), {f"hand.{s}": 1.0}))
    W = blended(net, pins)
    padw = np.zeros(len(V))
    for c, r in [(wr + ax * H * .40 + palm * H * .295, (.034, .036, .020))] + [(fing[n][1] * .45 + fing[n][2] * .55 + palm * fr[n] * .78, (.0155, .0150, .0140)) for n in ("finger_a", "finger_b", "finger_c")]:
        padw = np.maximum(padw, step(1.10, .92, np.linalg.norm(((V - c) @ R) / A(r), axis=1)))
    tint = mix(mix(lin(CREAM), lin("#FAEBD9"), .5 + .5 * wobble(V, 22, 4)), lin(PAD), padw)
    o = np.sort(best[:3], axis=0)
    tint = mix(tint, lin("#B98A5E"), .75 * step(.013, .003, o[1] - o[0]) * step(.52, .72, t) * (1 - padw) * (who < 3))              # shade between the fingers
    tint = mix(tint, mix(lin(FUR), lin(FUR_HI), .4), step(-.02, -.22, t + .04 * wobble(V, 40)))
    F = [tuple(int(i) for i in q_) for q_ in F]
    fi = np.array([padw[list(q_)].mean() for q_ in F])
    k.add(f"paw.{s}", V, F, lambda c, n: np.where(fi > .5, pad_m, fur), W, tint=tint, masks={"pad": padw, "fur_len": np.interp(t, [-.1, .55], [.24, .17]) * (1 - padw)})


# ------------------------------------------------------------------ legs and feet
def leg(k, L, s, fur, pad_m, q=1.0):
    sx = 1 if s == "L" else -1
    hip, knee = (A(p) for p in L[f"thigh.{s}"])
    ank = A(L[f"shin.{s}"][1])
    sole = L[f"sole.{s}"]
    heel, ball = A(sole["heel"]), A(sole["ball"])
    hx, fl = ank[0], L["p"]["foot"] * L["height"]
    toe = A(L[f"toe.{s}"][1])
    mid = (heel + ball) / 2

    def f(p):
        d = g.limb(p, [hip + A(0, 0, .02), knee, ank + A(0, 0, .012)], [.077, .064, .053])
        P = p.copy()
        d2 = g.ellipsoid(P, mid + A(0, .008, .030), (fl * .295, fl * .50, .050), power=2.3)
        d2 = smin(d2, g.ellipsoid(P, heel + A(0, -.035, .040), (fl * .24, .050, .046)), .02)
        toes = np.full(len(p), 9.0)
        for i, dx in enumerate((-.0385, 0, .0385)):
            toes = smin(toes, g.ellipsoid(P, A(hx + dx * 1.02, ball[1] - .016 - .012 * (i == 1), .031), (.0285, .046, .0345 + .003 * (i == 1))), .003)
        d2 = smin(d2, toes, .010)
        d = smin(d, d2, .030)
        return smax(d, .002 - p[:, 2], .010)
    lo = A(hx - .11, toe[1] - .045, -.012)
    hi = A(hx + .11, heel[1] + .075, hip[2] + .07)
    V, F = g.surface_nets(f, lo, hi, .0072 / q)
    net = g.Net(len(V), F)
    V = net.relax(net.smooth(V, 1, .4), f, np.ones(len(V)), 5, .5)
    z, y = V[:, 2], V[:, 1]
    infoot = z < .052
    pins = [(z > knee[2] + .045, {f"thigh.{s}": 1.0}), ((np.abs(z - (knee[2] + ank[2]) / 2) < .012) & (y > -.05), {f"shin.{s}": 1.0}),
            (infoot & (y > ball[1] + .035), {f"foot.{s}": 1.0}), (infoot & (y < ball[1] - .012), {f"toe.{s}": 1.0})]
    W = blended(net, pins)
    c = mix(lin(FUR), lin(FUR_HI), .5 + .5 * wobble(V, 12, 2))
    band = step(.016, .009, np.abs(z - .148 + .10 * (y - ank[1]) + .004 * wobble(V, 30)))
    c = mix(c, lin(STRIPE), .85 * band)
    c = mix(c, lin(CREAM), step(.093, .085, z + .35 * (y - ank[1]) + .006 * wobble(V, 26, 3)))
    dx = np.abs(np.abs(V[:, 0] - hx) - .0196)
    c = mix(c, lin("#B98A5E"), .75 * step(.0065, .0015, dx) * step(ball[1] + .012, ball[1] - .012, y) * step(.075, .055, z))          # shade between the toes
    padw = step(.006, .003, z)
    k.add(f"leg.{s}", V, [tuple(int(i) for i in q_) for q_ in F], fur, W, tint=mix(c, lin(PAD), .8 * padw), masks={"pad": padw, "fur_len": np.interp(z, [.05, .11], [.135, .30]) * (1 - padw)})


# ------------------------------------------------------------------ tail
def tail(k, L, fur, m=2):
    from core.meshkit import Chain
    ch = Chain([(f"tail_{i:02d}", *L[f"tail_{i:02d}"]) for i in range(1, 7)], 6 * m, .5)
    t = ch.t
    r = np.interp(t, [0, .06, .25, .55, .80, .92, 1], [.041, .044, .048, .054, .061, .061, .050])
    J = [A(L["tail_01"][0])] + [A(L[f"tail_{i:02d}"][1]) for i in range(1, 7)]
    pts = catmull(J, t)
    v, f, src = k.tube_geometry(np.vstack([pts[0] - (pts[1] - pts[0]) * 3, pts]), np.append(.038, r), 14 * m, 1.0, 5, up=(1, 0, 0))
    tt = np.append(0, t)[src]
    n = wobble(v, 24, 5)
    c = mix(lin(FUR), lin(FUR_HI), .45 + .4 * wobble(v, 10, 1))
    band = np.zeros(len(v))
    for a, w in ((.24, .040), (.44, .043), (.64, .043)):
        band = np.maximum(band, step(w + .010, w - .012, np.abs(tt - a + .012 * n)))
    c = mix(c, lin(STRIPE), .88 * band)
    c = mix(c, lin(CREAM), step(.815, .829, tt + .016 * n))
    ww = ch.weights
    k.add("tail", v, f, fur, [ww[max(0, i - 1)] for i in src], tint=c, masks={"fur_len": .70})


# ------------------------------------------------------------------ scarf
def ribs(k, name, pts, wide, thick, mat, weights, up, m=2, colour=SCARF, fringe=0, cables=7, tint2=SCARF_HI):
    """A knitted band along pts: a flat tube whose faces carry soft cables. up: the direction of its thickness, one per point or one for all."""
    n = len(pts)
    seg = 4 * cables * m // 2 * 2
    T = g.unit(np.gradient(pts, axis=0))
    U = np.broadcast_to(np.asarray(up, float), pts.shape)
    U = g.unit(U - T * (U * T).sum(1, keepdims=True))
    B = np.cross(T, U)
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    ca, sa = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .75, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .75
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    wide, thick = np.broadcast_to(np.asarray(wide, float), (n,)), np.broadcast_to(np.asarray(thick, float), (n,))
    rows = []
    for i in range(n):
        groove = 1 + .16 * np.cos(ca * math.pi * cables * .5 + (0 if cables % 2 else math.pi / 2)) * np.abs(sa) ** .5
        rows.append(pts[i] + (ca * wide[i])[:, None] * B[i] + (sa * thick[i] * groove)[:, None] * U[i])
    V = np.vstack([pts[0][None]] + rows + [pts[-1][None]])
    F = []
    for i in range(n - 1):
        o = 1 + i * seg
        F += [(o + j, o + (j + 1) % seg, o + seg + (j + 1) % seg, o + seg + j) for j in range(seg)]
    F += [(0, 1 + (j + 1) % seg, 1 + j) for j in range(seg)]
    e, last = 1 + (n - 1) * seg, len(V) - 1
    F += [(last, e + j, e + (j + 1) % seg) for j in range(seg)]
    mid = F[(n // 2) * seg]
    c = V[1 + (n // 2) * seg:1 + (n // 2 + 1) * seg].mean(0)
    if np.cross(V[mid[1]] - V[mid[0]], V[mid[2]] - V[mid[0]]) @ (V[mid[0]] - c) < 0:
        F = [tuple(reversed(q)) for q in F]
    src = np.concatenate([[0], np.repeat(np.arange(n), seg), [n - 1]])
    shade = np.concatenate([[0], np.tile(.5 + .5 * np.cos(ca * math.pi * cables * .5 + (0 if cables % 2 else math.pi / 2)), n), [0]])
    row = np.concatenate([[0], np.tile(ca, n), [0]]) * cables / 2                                 # one stitch per half cable, the back mirrors the front
    k.add(name, V, F, mat, [weights[i] for i in src] if isinstance(weights, list) else weights, tint=mix(lin(colour), lin(tint2), .45 * shade), masks={"kn_u": row + 100.5, "kn_v": s[src] / .0135, "kn_p": 0})
    if fringe:
        rng = np.random.default_rng(abs(hash(name)) % 1000 if False else len(name))
        for i, u in enumerate(np.linspace(-.86, .86, fringe)):
            r0 = pts[-1] + B[-1] * u * wide[-1] - T[-1] * .006
            d = g.unit(T[-1] + B[-1] * (u * .10 + rng.uniform(-.06, .06)) + U[-1] * rng.uniform(-.08, .08))
            q = np.linspace(0, 1, 6)
            ln = rng.uniform(.040, .050)
            v, f, so = k.tube_geometry(r0 + d * (q * ln)[:, None], np.interp(q, [0, .15, .3, 1], [.0050, .0066, .0056, .0062]), 8, 1.0, 2)
            k.add(f"{name}_fringe{i}", v, f, mat, weights[-1] if isinstance(weights, list) else weights, tint=mix(lin(colour), lin(tint2), rng.uniform(0, .6)),
                  masks={"kn_u": np.abs((np.arange(len(v)) % 8) / 4 - 1), "kn_v": so * ln / 5 / .008, "kn_p": 0})


def scarf(k, L, mat, m=2, coat_f=None):
    """coat_f: the form of the coat; the two ends lie on it instead of hanging in the air."""
    from core.meshkit import Chain
    nz = L["neck"][0].z
    n = 40 * m
    a = np.linspace(math.pi - .35, 3 * math.pi + .15, n + 1)
    # one loose turn: low in front, high at the nape, where one end slips under the other
    wind = np.stack([.128 * np.sin(a) * (1 + .04 * np.sin(2 * a)), -.004 - .122 * np.cos(a), nz + .010 - .014 * np.cos(a) + .005 * np.sin(3 * a + 1)], 1)
    wind[:, :2] *= (1 - .16 * step(math.pi + .25, math.pi - .35, a))[:, None]
    out = np.stack([np.sin(a), -np.cos(a), np.zeros(n + 1) + .15], 1)
    ring = {"chest": .62, "neck": .38}
    ribs(k, "scarf_loop", wind, .062 + .005 * np.sin(2 * a + .5), .037, mat, ring, out, m)
    # the overlapping turn in front, from his right shoulder over to the left where the end comes out
    b = np.linspace(-1.25, 1.05, 16 * m)
    wind = np.stack([.142 * np.sin(b), -.006 - .148 * np.cos(b), nz - .012 - .030 * np.cos(b - .35) + .010 * b], 1)
    out = np.stack([np.sin(b), -np.cos(b), np.zeros(len(b)) + .1], 1)
    ribs(k, "scarf_turn", wind, np.interp(np.linspace(0, 1, len(b)), [0, .15, .8, 1], [.030, .052, .052, .036]), np.interp(np.linspace(0, 1, len(b)), [0, .2, .85, 1], [.016, .027, .027, .016]), mat, ring, out, m)
    for key, off, up, long in (("a", A(.0, -.030, .0), A(.10, -1, .1), 1.0), ("b", A(0, .030, 0), A(-.1, 1, .1), .80)):
        ch = Chain([(f"scarf_{key}_{i:02d}", *L[f"scarf_{key}_{i:02d}"]) for i in range(1, 5)], 5 * m, .5)
        keep = ch.t <= long + 1e-6
        pts = ch.pts[keep] + off
        W = [w for w, q in zip(ch.weights, keep) if q]
        t = np.linspace(0, 1, len(pts))
        # start inside the loop
        pts = np.vstack([pts[0] + A(-.012, .045 if key == "a" else -.045, .020), pts])
        W = [{"chest": 1.0}] + W
        t = np.append(0, t)
        if coat_f:
            sy = -1 if key == "a" else 1
            o = pts * A(1, 0, 1) + A(0, .45 * sy, 0)
            hit = g.cast(coat_f, o, np.tile(A(0, -sy, 0), (len(o), 1)), 0, .5, 80, enter=True)
            on = np.where(np.isnan(hit), pts[:, 1], .45 * sy - sy * hit + sy * .026)
            pts[:, 1] += (on - pts[:, 1]) * step(.0, .16, t)
        ribs(k, f"scarf_{key}", pts, np.interp(t, [0, .15, 1], [.040, .054, .062]), np.interp(t, [0, .2, 1], [.018, .0150, .0140]), mat, W, up, m, fringe=9)


# ------------------------------------------------------------------ hat
HAT_BONES = [(.040, .030, .200), (.036, .034, .285), (.002, .040, .336), (-.060, .044, .334)]          # joints of hat_01 to hat_03 from the middle of the head, tip last


class Hat:
    """A slouchy knitted hat as distance shapes round the skull: tight on the crown, pulled down on his left, its edge tucked up behind the free right ear.
    The bag folds over between the ears, so that the pom-pom reads in the silhouette. Coordinates of the head."""

    def __init__(self, H, front=.213, back=.030, tilt=7.5, tuck=.115, ear=None):
        """ear: the frame of the free ear (mm_face.ear_frame), so that the wool stays behind it."""
        self.skull = lambda p: H.skin(p, mound=False, muzzle=False)
        self.ear, self.e = ear, H.d["ear"]
        slope = math.atan2(front - back, .37)
        N = g.unit(A(math.tan(math.radians(tilt)), math.tan(slope), 1.0))
        X = g.unit(A(1, 0, 0) - N * N[0])
        self.N, self.X, self.Y = N, X, np.cross(N, X)
        self.c0, self.tuck = A(0, -.17, front), tuck
        self.C = catmull(np.vstack([[.045, .030, .110], HAT_BONES]), np.linspace(0, 1, 60))
        l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(self.C, axis=0), axis=1))])
        self.t = l / l[-1]
        self.R = np.interp(self.t, [0, .28, .50, .70, .88, 1], [.150, .138, .100, .068, .047, .038])
        # a frame that is carried along the bag, for ribs
        T = g.unit(np.gradient(self.C, axis=0))
        fr, x = [], X
        for t in T:
            x = g.unit(x - t * (x @ t))
            fr.append((x, np.cross(t, x)))
        self.fx, self.fy = np.array([f[0] for f in fr]), np.array([f[1] for f in fr])

    def before_ear(self, p):
        """Positive in the cup of the free ear, in front of it and just behind it: no wool there."""
        if self.ear is None:
            return np.full(len(p), -1.0)
        e0, e2, up, across, face = self.ear
        ln, r = np.linalg.norm(e2 - e0), p - e0
        q, f = r @ up / ln, r @ face
        half = self.e["half"] * (1 - np.clip(q, 0, .98) ** 1.42) ** .8 + .003
        u = r @ across / half
        return np.minimum.reduce([f + ear_depth(np.clip(u, -1, 1), q, self.e["half"], self.e["cup"]) + .016, (1.10 - np.abs(u)) * half, (q + .30) * ln, (1.1 - q) * ln, .09 - f])

    def height(self, p):
        """Metres above the edge of the hat, along its axis."""
        q = p - A(0, .02, .11)
        a = q - (q @ self.N)[:, None] * self.N
        co = -(a @ self.X) / np.maximum(np.linalg.norm(a, axis=1), 1e-6)
        r = step(.02, .06, np.linalg.norm(a, axis=1))
        return (p - self.c0) @ self.N - self.tuck * step(.05, .86, co) * r

    def along(self, p):
        """Place along the bag (0 at the crown, 1 at the pom-pom) and the angle round it."""
        i = np.empty(len(p), int)
        for a in range(0, len(p), 20000):
            q = p[a:a + 20000]
            i[a:a + 20000] = np.argmin(np.linalg.norm(q[:, None] - self.C[None], axis=2) - self.R[None] * .6, axis=1)
        d = p - self.C[i]
        return self.t[i], np.arctan2((d * self.fy[i]).sum(1), (d * self.fx[i]).sum(1))

    def bag(self, p):
        d = smin(self.skull(p) - .019, g.limb(p, self.C[::4], self.R[::4]), .045)
        x, y, z = p.T
        d = d - .0050 * np.sin(z * 52 + 2.2 * np.sin(x * 14 + y * 9)) * step(.23, .30, z)              # it sags in soft rolls
        return smax(smax(d, -self.height(p), .010), self.before_ear(p), .010)

    def cuff(self, p):
        h, d = self.height(p), self.skull(p)
        r = .012
        a, b = np.abs(h - .022) - (.036 - r), np.abs(d - .016) - (.0205 - r)
        out = np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - r
        q = p - A(.03, .03, .11)
        ph = np.arctan2(q @ self.Y, q @ self.X)
        return smax((out - .0022 * np.cos(ph * 40)) * .8, self.before_ear(p), .008), ph


def hat(k, H, mat, pom_m, m=2, q=1.0, **kw):
    T = Hat(H, **kw)
    # the bag; what lies inside the skull is thrown away
    V, F = g.surface_nets(T.bag, (-.29, -.27, .00), (.31, .30, .44), .0088 / q)
    net = g.Net(len(V), F)
    V = net.relax(net.smooth(V, 1, .4), T.bag, np.ones(len(V)), 5, .5)
    inside = T.skull(V) < -.004
    F = F[~inside[F].all(1)]
    V, F = compact(V, F)
    t, ph = T.along(V)
    t = g.Net(len(V), F).smooth(t, 6)
    w1, w2, w3 = step(.22, .48, t), step(.52, .72, t), step(.78, .95, t)
    give = .2 * step(.045, .160, T.height(V))                                                       # the edge sits tight on the head: when it moved with the bag, a strong bend bared the skull at the hem
    B = {"head": (1 - w1) * (1 - give), "hat_01": (1 - w1) * give + w1 * (1 - w2), "hat_02": w1 * w2 * (1 - w3), "hat_03": w1 * w2 * w3}
    W = [{b: float(round(x[i], 3)) for b, x in B.items() if x[i] > .004} for i in range(len(V))]
    rib = .5 + .5 * np.cos(ph * 34)
    N = g.normals_of(T.bag, V)
    V = V + N * (.0022 * (rib - .5) * step(1.0, .9, t))[:, None]
    long = np.linalg.norm(np.diff(T.C, axis=0), axis=1).sum()
    row = np.minimum((V - T.C[0]) @ T.N, 0) + t * long
    k.add("hat", V, [tuple(int(i) for i in f) for f in F], mat, W, tint=mix(lin("#A31E2E"), lin("#CC3541"), .25 + .6 * rib), masks={"kn_u": (ph / math.pi + 1) * 34 + 1, "kn_v": row / .0115 + 50, "kn_p": 68})
    # the cuff
    f = lambda p: T.cuff(p)[0]
    V, F = g.surface_nets(f, (-.29, -.28, -.09), (.31, .30, .36), .0066 / q)
    V = g.Net(len(V), F).relax(V, f, np.ones(len(V)), 3, .4)
    keep = T.skull(V) > -.006
    V, F = compact(V, F[keep[F].any(1)])
    ph = T.cuff(V)[1]
    k.add("cuff", V, [tuple(int(i) for i in f_) for f_ in F], mat, "head", tint=mix(lin("#A31E2E"), lin("#D43A46"), .2 + .7 * (.5 + .5 * np.cos(ph * 40))),
          masks={"kn_u": (ph / math.pi + 1) * 40 + 1, "kn_v": T.height(V) / .0115 + 50, "kn_p": 80})
    d = g.unit(T.C[-1] - T.C[-4])
    pc = T.C[-1] + d * .034 + A(0, 0, .006)
    pv, pf = k.sphere(18 * m, 12 * m)
    pv = pv * (1 + .05 * wobble(pv, 5, 1))[:, None] * (.056 if q < 1 else .037)                       # with yarn on it (mm_cloth.fibres) from mid upwards
    k.add("pompom", pv + pc, pf, pom_m, "hat_03", tint=mix(lin("#CDB083"), lin("#A98A5C"), .5 + .5 * wobble(pv, 60, 2)) if q >= 1 else mix(lin("#FFF4DE"), lin("#EAD4AE"), .5 + .5 * wobble(pv, 60, 2)))
    k.hat = T
    return T


def compact(V, F):
    use = np.unique(F)
    new = np.full(len(V), -1)
    new[use] = np.arange(len(use))
    return V[use], new[F]


def ear_rim(k, L, HC, s, mat, T, half, m=2):
    """The knitted edge of the hole the ear comes through."""
    e0, e1 = (A(q) - HC for q in L[f"ear_01.{s}"])
    up = g.unit(e1 - e0)
    sx = 1 if s == "L" else -1
    face = g.unit(A(sx * .52, -1, .04))
    across = g.unit(np.cross(face, up)) * sx
    dep = np.cross(up, across)
    dep = dep if dep[1] < 0 else -dep
    n = 24 * m
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    P = e0 + across * ((half + .004) * np.cos(a))[:, None] + dep * (-.018 + .046 * np.sin(a))[:, None]
    t = g.cast(T.bag, P + up * .20, np.tile(-up, (n, 1)), 0, .34, 80, enter=True)
    P = P + up * (.20 - np.nan_to_num(t, nan=.24))[:, None]
    P = g.Net(n, [(i, (i + 1) % n) for i in range(n)]).smooth(P, 5 * m)
    P = np.vstack([P, P[:1]])
    v, f, src = k.tube_geometry(P, np.full(n + 1, .0125), 8 * m, 1.0, 0, up=up)
    k.add(f"earhole.{s}", v, f[:-2], mat, {"head": .62, "hat_01": .13, f"ear_01.{s}": .25}, tint=mix(lin("#A31E2E"), lin("#D43A46"), .5 + .5 * np.cos(src * 2 * math.pi / n * 16)),
          masks={"kn_u": src * 40 / n, "kn_v": np.abs((np.arange(len(v)) % (8 * m)) / (4 * m) - 1) * 3, "kn_p": 0})


def catmull(P, s):
    """Smooth curve through the points P at fractions s of its length."""
    P = np.asarray(P, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, 40, endpoint=False)[:, None]
        a, b, c, d = Q[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    C = np.vstack(out + [Q[-2][None]])
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    return np.stack([np.interp(np.asarray(s) * l[-1], l, C[:, i]) for i in range(3)], 1)
