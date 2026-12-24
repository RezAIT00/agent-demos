"""Cloth for the whole cast: knit that shows its stitches, felt, folds where a body bends, seams where a tailor puts them.

critter.Buf calls `dress` once per mesh. It reads the pieces (Buf.pelt, Buf.lays) and writes, for cloth only:
    UV map `cloth`     stitches across, rows along: straight up a jumper, along a sleeve, round a scarf
    `fold`             how high folds stand here, metres          `fold_x, fold_y, fold_z`   where in the fold pattern this point lies: the pattern runs round elbows and falls down skirts
    `seam_a, seam_b`   a seam runs where the value is 0.5 (arm hole; side seam)
`fabric` is 02's knit or felt with these folds and seams under it. The grid of a jumper is 1 to 2 cm wide, too coarse for real folds, so they are relief in the shader."""
import math

import bpy
import numpy as np

from core import meshkit
from critter_geo import A, smoothstep, unit
from lib import mat_lib
from lib.mat_nodes import G, S

KINDS = ("knit", "cloth", "plaid")
CABLE = 14                                                                     # stitches from one cable to the next
PERIOD = {"nordic": 12, "dots": 6, "check": 8, "flakes": 9}                    # patterns, and after how many stitches they repeat. Knit: nordic (one colour per stitch). Felt: the others
TARTAN = 12                                                                    # stitches from one check of a tartan to the next
CODE = {"nordic": 1, "dots": 1, "check": 2, "flakes": 3}
FOLD = 0.0110                                                                  # height of a fold, in body heights
bump_ = lambda x, c, w: np.exp(-((x - c) / w) ** 2)


def stitch(h):
    """Width of one stitch in metres: small people wear finer wool, but it must still be seen in the film."""
    return float(np.interp(h, [0.4, 0.8, 1.2, 2.0], [0.0085, 0.0105, 0.0125, 0.0155]))


# ------------------------------------------------------------------------------------------------ the material
def fabric(kind):
    name = f"CAST_{kind}"
    m = bpy.data.materials.get(name)
    if m:
        return m
    lib = mat_lib.get("knit_wool", tint_attr="tint", stitches=(1, 1), depth=0.0034, fuzz=0.6) if kind == "knit" else mat_lib.get("felt_cloth", tint_attr="tint", coords="rest", fuzz=0.5)
    m = mat_lib.fork(lib, name)
    m["film_key"] = name
    nt = m.node_tree
    g = G(nt, clear=False)
    p = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    bumps = [n for n in nt.nodes if n.bl_idname == "ShaderNodeBump" and not n.inputs["Normal"].is_linked]
    color = p.inputs["Base Color"].links[0].from_socket
    for n in [n for n in nt.nodes if n.bl_idname == "ShaderNodeTexCoord"]:
        for l in list(n.outputs["UV"].links):                                  # its own map by name: the coat brings a second one
            nt.links.new(where(g).s, l.to_socket)
    for n in nt.nodes:                                                         # the clouds in 02's felt are made for a wall of cloth; on a small coat they look like tie-dye
        if kind == "cloth" and n.bl_idname == "ShaderNodeTexNoise" and abs(n.inputs["Scale"].default_value - 26.0) < 0.1:
            for l in n.outputs[0].links:
                if l.to_node.bl_idname == "ShaderNodeMapRange":
                    l.to_node.inputs["To Min"].default_value, l.to_node.inputs["To Max"].default_value = 0.52, 0.82
    pa, pb = _pattern(g, kind)                                                 # the pattern goes into the paint before 02's shading, so that every stitch keeps its light and shade
    on = g.attr("pat")
    for n in [n for n in nt.nodes if n.bl_idname == "ShaderNodeAttribute" and n.attribute_name == "tint"]:
        old = list(n.outputs["Color"].links)
        ends = [l.to_socket for l in old]
        c = g.mix(pb * on, g.mix(pa * on, S(g, n.outputs["Color"]), g.attr("pat_a", "Color")), g.attr("pat_b", "Color"))
        for e in ends:
            nt.links.new(c.s if hasattr(c, "s") else c, e)
    amount = g.attr("fold")
    at = g.vec(g.attr("fold_x"), g.attr("fold_y"), g.attr("fold_z"))
    crease = g.step(g.noise(at, 1.0, 1.0, 0.35, 0.15), 0.30, 0.70)                # broad soft rolls. Sharp valleys (abs of a noise) looked like veins under the cloth
    groove = g.max(g.step(abs(g.attr("seam_a") - 0.5), 0.045, 0.0), g.step(abs(g.attr("seam_b") - 0.5), 0.045, 0.0))
    puff = g.max(g.step(abs(g.attr("seam_a") - 0.5), 0.20, 0.05), g.step(abs(g.attr("seam_b") - 0.5), 0.20, 0.05))
    rope, gap = 0.0, 0.0
    if kind == "knit":                                                         # cables: two thick strands that cross every nine rows, purl beside them. They read where single stitches are long gone
        cu, cv, _ = g.xyz(where(g))
        x, turn = (g.fract(cu / CABLE) - 0.5) * CABLE, cv * (2 * math.pi / 18.0)
        a, over = g.sin(turn) * 1.7, g.sin(turn + math.pi / 2) * 0.28
        one, two = (x - a) / 2.0, (x + a) / 2.0
        body = g.max(g.sqrt(g.clamp(1.0 - one * one)) * (over + 0.85), g.sqrt(g.clamp(1.0 - two * two)) * (0.85 - over))
        high = g.attr("cable")
        rope, gap = body * high, g.step(body, 0.42, 0.0) * g.step(abs(x), 6.6, 4.4) * g.clamp(high * 200.0)
    relief = g.bump(crease * amount + puff * 0.0025 - groove * 0.0036 + rope, 1.0, 1.0)
    for b in bumps:
        g.put(b.inputs["Normal"], relief)
    deep = g.clamp(amount * 160.0) * g.step(crease, 0.45, 0.0)
    g.put(p.inputs["Base Color"], g.tint(S(g, color), 1.0 - g.max(g.max(deep * 0.22, groove * 0.32), gap * 0.45) if kind == "knit" else 1.0 - g.max(deep * 0.22, groove * 0.32)))
    return m


def where(g):
    """The place on the cloth, in stitches. The sleeve has a map of its own, and the change lies exactly on the seam: chosen face by face it ran up and down the grid in steps."""
    a, b = (S(g, g.once("ShaderNodeUVMap", uv_map=k).outputs[0]) for k in ("cloth", "cloth_arm"))
    return g.mix(g.attr("seam_a") > 0.5, a, b)


def _pattern(g, kind):
    """Where the first and the second colour of the pattern stand, 0 to 1, from the map `cloth` (in stitches)."""
    cu, cv, _ = g.xyz(where(g))
    if kind == "knit":                                                         # diamonds between stripes: every stitch has one colour
        col, row = g.floor(cu), g.floor(cv)
        x = abs(g.fract((col + 0.5) / 12.0) * 12.0 - 6.5)
        r = g.fract((row + 0.5) / 26.0) * 26.0 - 0.5
        d = x + abs(r - 6.0)
        low = r < 12.5
        a = g.max((abs(d - 6.0) < 0.6) * low, g.max(abs(r - 15.5) < 1.1, abs(r - 21.5) < 1.1))
        b = g.max((d < 2.6) * low, (abs(r - 18.5) < 0.9) * (g.fract((col + 0.5) / 4.0) < 0.5))
        return a, b
    v = cv * 0.85
    kd = g.attr("pat_kind")
    is_ = lambda k: abs(kd - k) < 0.25

    def cell(p):
        row = g.floor(v / p)
        odd = g.fract(row * 0.5) * 2.0
        x, y = (g.fract(cu / p + odd * 0.5) - 0.5) * p, (g.fract(v / p) - 0.5) * p
        return x, y, odd
    x, y, odd = cell(6.0)
    dot = g.step(g.sqrt(x * x + y * y), 1.62, 1.38) * is_(1)
    line = lambda q, p: g.step(abs(g.fract(q / p) - 0.5) * p, 0.40, 0.26)
    check = g.max(line(cu, 8.0), line(v, 8.0)) * is_(2)
    x9, y9, odd9 = cell(9.0)
    r9 = g.sqrt(x9 * x9 + y9 * y9)
    th = g.atan2(y9, x9)
    arm = g.step(abs(g.sin(th * 3.0)) * r9 / 3.0, 0.24, 0.13) * g.step(r9, 2.75, 2.45)
    twig = g.step(abs(r9 - 1.75), 0.26, 0.14) * g.step(abs(g.sin(th * 3.0)), 0.62, 0.50)
    flake = g.max(arm, twig) * is_(3)
    return g.max(dot * (1.0 - odd), g.max(check, flake)), dot * odd


# ------------------------------------------------------------------------------------------------ where a point lies on the garment
class Limb:
    """An arm or a leg as a tube: s along it, the angle round it (0 = front)."""

    def __init__(self, cr, bones, X):
        self.line = cr.line(*bones)
        P, S = self.line.P, self.line.S
        s = self.line.s_of(X)
        c = np.stack([np.interp(s, S, P[:, i]) for i in range(3)], 1)
        T = unit(P[-1] - P[1])
        e = unit(A(0, -1, 0) - T * (A(0, -1, 0) @ T))
        d = X - c
        x, y = d @ e, d @ np.cross(T, e)
        self.s, self.S, self.th, self.r = s, S, np.arctan2(y, x), np.hypot(x, y)


def dress(buf, me, V, W, vi):
    """me: the finished mesh, vi: vertex of every loop."""
    cr = buf.cr
    h, ix = cr.h, cr.ix
    kind = np.array([next((k for k in KINDS if m.name.startswith(f"CAST_{k}")), "") for m in me.materials])
    nf = len(me.polygons)
    mi, start, total = np.empty(nf, "i"), np.empty(nf, "i"), np.empty(nf, "i")
    me.polygons.foreach_get("material_index", mi)
    me.polygons.foreach_get("loop_start", start)
    me.polygons.foreach_get("loop_total", total)
    face = np.repeat(np.arange(nf), total)
    clad = kind[mi] != ""
    if not clad.any():
        return
    unit_ = stitch(h)
    n = len(V)
    U = np.zeros((n, 2))
    per = np.zeros((n, 2))                                                     # stitches once round, 0 where the pattern does not close
    uv, uv2 = np.zeros((len(vi), 2)), np.zeros((len(vi), 2))
    lay = np.zeros(n, int)                                                     # 0 no idea, 1 has coordinates of its own, 2 lies on the body
    hang = np.zeros(n, bool)
    for a, k, zone in ((r[0], r[1], r[3]) for r in buf.pelt):
        if zone in ("garment", "hang", "skin"):
            lay[a:a + k] = 2
            hang[a:a + k] = zone == "hang"
    for a, c, p in buf.lays:
        k = len(c)
        lay[a:a + k] = 1
        for i, step in enumerate((unit_, unit_ * 0.85)):
            if p[i]:
                m = max(3, round(p[i] / step))
                U[a:a + k, i], per[a:a + k, i] = c[:, i] / p[i] * m, m
            else:
                U[a:a + k, i] = c[:, i] / step
    if "hand.L" not in ix:                                                     # four legs: a harness has no sleeves
        lay[lay == 2] = 0
    cv = np.zeros(n, bool)
    cv[vi[clad[face]]] = True
    lf = lay[vi[start]]

    def write(sel, C, pr, uv=uv):
        """Coordinates for the loops of the faces sel, closing the round where a face reaches over it."""
        ls = np.nonzero(sel[face])[0]
        if not len(ls):
            return
        c, q, f = C[vi[ls]], pr[vi[ls]] if pr.ndim == 2 else np.broadcast_to(pr, (len(ls), 2)), face[ls]
        for i in range(2):
            top = np.full(nf, -1e9)
            np.maximum.at(top, f, c[:, i])
            x = np.where((q[:, i] > 0) & (top[f] - c[:, i] > q[:, i] / 2), c[:, i] + q[:, i], c[:, i])
            uv[ls, i] = x

    write(clad & (lf == 1), U, per)
    # loose bits (buttons, boot soles, muffs): flat from the side they look to
    loose = clad & (lf == 0)
    if loose.any():
        nr = np.empty(nf * 3)
        me.polygons.foreach_get("normal", nr)
        ax = np.abs(nr.reshape(-1, 3)).argmax(1)
        for i, (a, b) in enumerate(((1, 2), (0, 2), (0, 1))):
            write(loose & (ax == i), V[:, [a, b]] / A(unit_, unit_ * 0.85), A(0, 0))

    plait = np.zeros(n)
    fold, F3, sa, sb = np.zeros(n), np.zeros((n, 3)), np.zeros(n), np.zeros(n)
    on = np.nonzero(cv & (lay == 2))[0]
    if len(on):
        X, w = V[on], W[on]
        body = clad & (lf == 2)
        share = lambda *b: w[:, [ix[k] for k in cr.bones if k.startswith(b)]].sum(1) if any(k.startswith(b) for k in cr.bones) else np.zeros(len(on))
        limbs = []
        skirted = hang[on]
        for side in ("L", "R"):
            x = 1 if side == "L" else -1
            own = X[:, 0] * x > -0.01 * h
            limbs.append((f"arm.{side}", np.where(own, share("upper_arm." + side, "forearm." + side, "hand." + side, "thumb_01." + side, "finger_01." + side), 0), Limb(cr, [f"shoulder.{side}", f"upper_arm.{side}", f"forearm.{side}", f"hand.{side}"], X)))
            limbs.append((f"leg.{side}", np.where(own, share("thigh." + side, "shin." + side, "foot." + side), 0), Limb(cr, [f"thigh.{side}", f"shin.{side}", f"foot.{side}"], X)))
        # trunk
        y0 = float(np.median(X[:, 1]))
        th = np.arctan2(X[:, 0], -(X[:, 1] - y0))
        r = np.hypot(X[:, 0], X[:, 1] - y0)
        R = max(float(np.median(r)), 0.02)
        step = CABLE if cr.cable else PERIOD[cr.pattern[0]] if cr.pattern else TARTAN if (kind == "plaid").any() else 1
        whole = lambda k: step * max(1, round(k / step))                       # cables and patterns must close round the body
        pr = whole(max(8, round(2 * math.pi * R / unit_)))
        C = np.zeros((n, 2))
        C[on] = np.stack([th / (2 * math.pi) * pr, X[:, 2] / (unit_ * 0.85)], 1)
        near = {k: np.zeros(n) for k, _, _ in limbs}
        for k, s, _ in limbs:
            near[k][on] = s
        wf = {k: np.add.reduceat(v[vi], start) / total for k, v in near.items()}
        legs_ok = np.zeros(n, bool)                                            # trousers are painted on the body itself; a skirt also moves with the thighs but is one piece
        for a, k, zone in ((q[0], q[1], q[3]) for q in buf.pelt):
            legs_ok[a:a + k] = zone == "skin"
        for a, one in buf.whole:
            legs_ok[a:a + len(one)] &= ~one
        lk = legs_ok[vi[start]]
        pick = {k: body & (v > 0.5) & (lk if k.startswith("leg") else True) for k, v in wf.items()}
        rest = body & ~np.any([v for k, v in pick.items() if k.startswith("leg")], 0)      # sleeves have the trunk's places too, for the side of the seam that is not theirs
        write(rest, C, A(pr, 0))
        zw, lam = float(cr.at("spine_01")[2]), 0.030 * h
        zh = zw - 0.085 * h
        low = X[:, 2] < zh
        # the waist pushes the cloth together, most at the sides; below the hips it falls in long folds
        waist = 0.75 * bump_(X[:, 2], zw, 0.050 * h) * (0.55 + 0.45 * np.abs(np.sin(th)))
        fall = 1.0 * smoothstep(zh, zh - 0.13 * h, X[:, 2])
        amp = np.where(skirted, smoothstep(cr.at("neck")[2], cr.at("neck")[2] - 0.20 * h, X[:, 2]), np.where(low, fall, waist))
        long = low | skirted
        pos = np.where(long[:, None], np.stack([X[:, 2] / (0.20 * h), 3.0 * np.cos(th), 3.0 * np.sin(th)], 1),
                       np.stack([X[:, 2] / lam + 0.9 * np.cos(2 * th), 0.8 * np.cos(th) + 5, 0.8 * np.sin(th)], 1))
        for j, (k, s, L) in enumerate(limbs):
            arm = k.startswith("arm")
            if not arm:
                s = np.where(legs_ok[on], s, 0)
            m = max(6, round(2 * math.pi * float(np.median(L.r[s > 0.5])) / unit_)) if (s > 0.5).any() else 8
            m = whole(m)
            Cl = np.zeros((n, 2))
            Cl[on] = np.stack([L.th / (2 * math.pi) * m, L.s / (unit_ * 0.85)], 1)
            write(pick[k], Cl, A(m, 0)) if not arm else write(body & (wf[k] > 1e-4), Cl, A(m, 0), uv2)
            if arm:
                a = 1.00 * bump_(L.s, L.S[2], 0.048 * h) * (0.55 + 0.45 * np.cos(L.th)) + 0.65 * bump_(L.s, L.S[3] - 0.035 * h, 0.030 * h) + 0.40 * bump_(L.s, L.S[1] + 0.035 * h, 0.030 * h)
            else:
                a = 0.80 * bump_(L.s, L.S[1], 0.050 * h) * (0.55 - 0.45 * np.cos(L.th)) + 0.90 * bump_(L.s, L.S[2] - 0.030 * h, 0.035 * h) + 0.45 * bump_(L.s, 0.05 * h, 0.030 * h)
            q = np.stack([L.s / lam + 0.7 * np.sin(L.th + j), 0.55 * np.cos(L.th) + 11 * (j + 1), 0.55 * np.sin(L.th)], 1)
            t = s > 0.5
            pos = np.where(t[:, None], q, pos)
            edge = smoothstep(0.04, 0.30, np.abs(s - 0.5))                     # the pattern changes at the seam: no folds right there
            amp = np.where(t, a, amp) * edge
            if arm:
                sa[on] = np.maximum(sa[on], s)
        fold[on], F3[on] = amp * FOLD * h, pos
        sb[on] = np.where((sa[on] > 0.25) | (share("head") > 0.3), 0,                                    # a cap has no side seam
                           np.where(legs_ok[on] | skirted, 0, np.clip(0.5 + (np.abs(th) - 0.5 * math.pi) * r / (0.10 * h), 0, 1)))
        if not cr.seams:
            sb[on] = 0
        knit = np.zeros(n, bool)
        knit[vi[(kind[mi] == "knit")[face]]] = True
        fold[knit] *= 0.8
        plait[on] = cr.cable * knit[on]
    pat = np.zeros(n)
    if cr.pattern:                                                             # it lies on the cloth of one colour: trousers, trims and stripes stay plain
        what, target, c1, c2 = cr.pattern
        cc = np.concatenate(buf.C)
        for one in (target if isinstance(target, tuple) else (target,)):
            pat[(np.abs(cc - A(meshkit.srgb(one)[:3])).max(1) < 0.02) & cv & (lay == (2 if "hand.L" in ix else 1))] = 1
        me.attributes.new("pat_kind", "FLOAT", "POINT").data.foreach_set("value", np.full(n, CODE[what], "f"))
        for k, col in (("pat_a", c1), ("pat_b", c2)):
            me.attributes.new(k, "FLOAT_COLOR", "POINT").data.foreach_set("color", np.tile(np.append(A(meshkit.srgb(col)[:3]), 1.0), n).astype("f"))
    for k, v in (("pat", pat), ("fold", fold), ("fold_x", F3[:, 0]), ("fold_y", F3[:, 1]), ("fold_z", F3[:, 2]), ("seam_a", sa), ("seam_b", sb), ("cable", plait)):
        me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", v.astype("f"))
    lay_ = me.uv_layers.new(name="cloth", do_init=False)
    lay_.uv.foreach_set("vector", uv.astype("f").ravel())
    if uv2.any():
        me.uv_layers.new(name="cloth_arm", do_init=False).uv.foreach_set("vector", uv2.astype("f").ravel())
    me.uv_layers["UVMap"].active_render = True
