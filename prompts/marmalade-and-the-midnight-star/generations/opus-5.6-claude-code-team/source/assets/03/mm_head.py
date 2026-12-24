"""Marmalade's head: one continuous skin with edge loops round eyes and lips, lids that ride on the eyeball, a mouth with an inside, brows, nose,
whiskers, tufts, ears, and every face shape of the contract.

How it works. The form is a signed distance shape (`Head.skin`). A longitude-latitude grid with its poles hidden under hat and scarf lies on it; three
blocks of quads (two eyes, one mouth) are replaced by concentric rings that end at the lid margin and at the lip line. A lid position is an opening
curve in angles about the eyeball centre: lid points are found by casting rays from that centre onto the skin, which contains a dome of radius 1.085 r
over each eyeball. So a lid can only ever slide over the ball. Face shapes are written as movements of lids, lips and a few soft fields; the mesh in
between follows a harmonic field and is put back onto the skin.

Coordinates here: metres, origin in the middle of the head, X = his left, -Y = forward, Z = up."""
import functools
import math

import numpy as np

import mm_geo as g
from mm_geo import A, smax, smin, step

# ------------------------------------------------------------------ design: the variations are compared in review/03/heads.jpg
FUR, FUR_HI, STRIPE, CREAM = "#E8862E", "#F2A24A", "#B4521A", "#FFF4E6"

# Everything in metres from the middle of the head (the head is .504 high: z from -.252 to .252).
#   skull (centre, radii, power)   masses: more ellipsoids [(centre, radii, blend, power)], melted in, mirrored
#   socket (centre, radius): a ball of air that hollows the face round the eye   ridge (points, radii, blend): forehead down to the nose   root: the base of the muzzle
#   dip: depth of the W of the lips, in mouth widths   band: width of the band of rings round the lips, beside, above, below
#   pad, chin, bridge: the muzzle   melt: how softly the pads grow out of the face   mouth_z, mouth_w (half width), smile (how far the corners rise, 0-1)   nose_z, nose (size)
#   E, er: eyeball   lid: opening in degrees (see OPEN)   iris: half angle   pupil: (width, height) at rest, as a share of the iris
#   ear: x = where it stands, len, spread (degrees outwards), half (half width at the base)   brow: height and size   flare: tip of the cheek ruff
BASE = dict(dip=.15, melt=.020, band=(.024, .018, .032), socket=None, ridge=None, root=None, smile=.5, nose=1.0, iris=34.0, pupil=(.46, .62), lid={}, ear=dict(x=.168, len=.228, spread=24, half=.095, cup=.56), brow=dict(up=0.0, size=1.0, tilt=0.0), flare=None)
DESIGNS = {
    # CHESTNUT 2, the chosen head (22 Dec: eyes 8 % larger, because the coat makes the head wider round them): a soft triangle with heavy low cheeks. Eyes big, low and wide apart under a tall forehead, held by sockets; the forehead
    # runs down into the nose; the muzzle grows out of the cheeks and carries a chin; short broad cupped ears
    "chestnut": dict(
        skull=((0, .018, .040), (.226, .222, .212), 2.2),
        masses=[((.128, -.022, -.098), (.158, .172, .134), .060, 2.15), ((.090, -.055, .010), (.140, .150, .140), .050, 2.0), ((0, -.040, -.125), (.150, .165, .114), .050, 2.0)],
        socket=((.1225, -.300, -.025), .163), ridge=(((0, -.122, .110), (0, -.184, -.005), (0, -.236, -.078)), (.052, .038, .030), .055),
        root=((0, -.160, -.130), (.112, .104, .070), .070),
        pad=((.040, -.230, -.124), (.055, .054, .042)), chin=((0, -.220, -.181), (.047, .046, .030)), bridge=None, melt=.044,
        mouth_z=-.162, mouth_w=.082, smile=.36, dip=.100, nose_z=-.088, E=(.1245, -.1245, -.027), er=.1166,
        lid=dict(up=30, lo=37, tilt=0.0, A=44, az=9, skew=-.10), iris=38.0, pupil=(.50, .64), ear=dict(x=.184, len=.212, spread=30, half=.118, cup=.80),
        flare=(.280, .020, -.142)),
    # the same with the smaller eyes of phase A, lost the comparison review/03/eyes.jpg (22 Dec). FROZEN since then: E, er, ear and jaw carry 09's bakes
    "chestnut_a": dict(like="chestnut", E=(.122, -.128, -.028), er=.108, socket=((.120, -.300, -.026), .160)),
    # 1 CHESTNUT, first version: kept for review/03/heads_v2.jpg
    "chestnut_1": dict(
        skull=((0, .018, .040), (.222, .222, .212), 2.2),
        masses=[((.128, -.022, -.098), (.158, .172, .134), .060, 2.15), ((.090, -.055, .010), (.140, .150, .140), .050, 2.0), ((0, -.040, -.125), (.150, .165, .114), .050, 2.0)],
        pad=((.038, -.226, -.122), (.053, .054, .040)), chin=((0, -.208, -.173), (.042, .046, .028)), bridge=((0, -.192, -.052), (.036, .046, .060)),
        mouth_z=-.156, mouth_w=.088, smile=.32, nose_z=-.084, E=(.106, -.126, -.012), er=.100,
        lid=dict(up=36, lo=37, tilt=6.0, A=43, az=8), iris=35.0, ear=dict(x=.160, len=.242, spread=24, half=.102),
        flare=(.278, .020, -.142)),
    # 2 BUN: a round kitten. High forehead, very low and very wide-set round eyes, tiny muzzle tucked between them, short ears far out
    "bun": dict(
        skull=((0, .012, .010), (.292, .238, .240), 2.05),
        masses=[((.105, -.045, -.075), (.170, .165, .145), .060, 2.0), ((0, -.050, -.100), (.160, .165, .130), .050, 2.0)],
        pad=((.028, -.226, -.134), (.040, .036, .030)), chin=((0, -.214, -.170), (.030, .034, .021)), bridge=((0, -.196, -.070), (.050, .036, .050)),
        mouth_z=-.158, mouth_w=.060, nose_z=-.106, nose=.85, E=(.136, -.118, -.058), er=.108,
        lid=dict(up=41, lo=39, tilt=1.0, A=43, az=11), iris=37.0, pupil=(.56, .68), ear=dict(x=.205, len=.185, spread=36, half=.096), brow=dict(up=.006, size=.80),
        flare=(.272, .020, -.110)),
    # 3 LOAF: wide and flat with a big soft muzzle. Eyes close together and taller than wide, high on the face, long ears at the corners, a wide comedian's mouth
    "loaf": dict(
        skull=((0, .018, .020), (.262, .216, .186), 2.7),
        masses=[((.150, -.020, -.092), (.176, .168, .124), .050, 2.3), ((.070, -.060, .030), (.150, .150, .140), .050, 2.0), ((0, -.050, -.140), (.180, .165, .100), .050, 2.2)],
        pad=((.056, -.226, -.118), (.076, .068, .055)), chin=((0, -.210, -.186), (.066, .056, .034)), bridge=((0, -.184, -.030), (.032, .040, .050)),
        mouth_z=-.158, mouth_w=.122, nose_z=-.064, nose=1.30, E=(.092, -.142, .044), er=.082,
        lid=dict(up=42, lo=42, tilt=2.0, A=41, az=7), iris=34.0, ear=dict(x=.200, len=.285, spread=27, half=.092), brow=dict(up=-.004, size=1.0)),
    # 4 ACORN: taller than wide. A big smooth cranium, the whole face low and gathered, puffed cheeks like a mouthful of nuts, tall oval eyes, ears close together
    "acorn": dict(
        skull=((0, .014, .034), (.212, .224, .222), 2.35),
        masses=[((.112, -.050, -.112), (.128, .150, .112), .055, 2.0), ((.080, -.055, -.010), (.140, .150, .150), .050, 2.0), ((0, -.050, -.130), (.140, .160, .108), .050, 2.0)],
        pad=((.036, -.222, -.140), (.050, .046, .037)), chin=((0, -.206, -.186), (.040, .042, .026)), bridge=((0, -.186, -.066), (.030, .036, .050)),
        mouth_z=-.166, mouth_w=.080, nose_z=-.104, E=(.102, -.130, -.034), er=.100,
        lid=dict(up=44, lo=40, tilt=3.0, A=37, az=5), iris=33.0, pupil=(.44, .66), ear=dict(x=.116, len=.230, spread=13, half=.100), brow=dict(up=.004, size=.95),
        flare=(.232, .010, -.168)),
}

# lids, in degrees about the eyeball centre: up / lo = height of the opening above / below its middle line, tilt = rise towards the outer corner,
# skew = the upper lid is higher outside (+) or inside (-)
OPEN = dict(up=43.0, lo=43.0, tilt=3.0, skew=0.0, A=44.0, az=9.0, el=0.0)


# correctives and what drives them: {name of the shape: (keys, expression in a, b, c ...)}. {s} is the side. CHR_marmalade.py turns this into drivers
SIDED = ("blink", "wide", "squint", "brow_up", "brow_down", "brow_sad", "smile", "frown")
CLOSERS = ("wide", "squint", "brow_up", "brow_down", "brow_sad", "smile", "grin", "cheek_puff", "nose_scrunch")


@functools.lru_cache(None)
def _code(ex):
    return compile(ex, "driver", "eval")


@functools.lru_cache(None)
def correctives():
    out = {}
    for s in "LR":
        out[f"mid_blink.{s}"] = ([f"blink.{s}"], "4*a*(1-a)")
        for k in CLOSERS:
            k = f"{k}.{s}" if k in SIDED else k
            out[f"fix_blink_{k}__{s}"] = ([f"blink.{s}", k], "a*b")
        # how much the cheeks push from below: then the shut line is an arch that smiles, and a half shut eye is a crescent, never a slit
        # brows that press down take the smile out of it again
        push = [f"blink.{s}", f"smile.{s}", "grin", f"squint.{s}", "nose_scrunch", "cheek_puff", f"brow_down.{s}"]
        happy = "min(1,max(0,1.7*(b+c)+.25*(d+e+f)-1.1*g))"
        out[f"fix_happy.{s}"] = (push, "a*" + happy)
        out[f"mid_happy.{s}"] = (push, "4*a*(1-a)*" + happy)
        # brow_sad and frown together are grief: a mouth that turns down with pressed lips, brows pinched together, and eyes that stay OPEN. Half shut they looked bored (Gate B1)
        grief = [f"brow_sad.{s}", f"frown.{s}", f"blink.{s}"]
        out[f"fix_sad.{s}"] = (grief[:2], "min(1,1.5*a*b)")
        out[f"fix_sadeye.{s}"] = (grief, "min(1,1.5*a*b)*(1-c)")
        out[f"fix_tear.{s}"] = (grief, "min(1,max(0,3.75*a*b-1.5))*(1-c)")                                # the wet line on the lower lid, only in real grief. CTRL_CHR_marmalade["tears"] can add it to any face
    out["fix_clench"] = (["grin", "frown.L", "frown.R"], "min(1,1.4*min(a,.5*(b+c)))")                 # grin and frown together: the lower teeth come up to the upper ones
    out["fix_strain"] = (["brow_down.L", "brow_down.R", "grin", "frown.L", "frown.R"], "min(1,.36*(a+b)*c*(d+e))")      # with brows pressed down as well he heaves: a square mouth, corners pulled back, cheeks up
    out["fix_teeth"] = (["mouth_open", "grin", "mouth_o"], "a*max(.45*b,c)")                            # two keys open the jaw at once: the lower teeth stay above the chin
    return out


def full_face(face):
    """All key values of a face, short names spread over both sides, correctives added the way the drivers do."""
    v = {}
    for k, x in face.items():
        v.update({f"{k}.L": x, f"{k}.R": x} if k in SIDED else {k: x})
    for k, (names, ex) in correctives().items():
        a = [v.get(n, 0.0) for n in names]
        if any(a):
            v[k] = eval(_code(ex), {"min": min, "max": max}, dict(zip("abcdefgh", a)))
    return v


def design_of(name):
    d = dict(DESIGNS[name]) if isinstance(name, str) else dict(name)
    d = dict(BASE, **(DESIGNS[d["like"]] if "like" in d else {}), **{}) | d
    for k in ("ear", "brow"):
        d[k] = dict(BASE[k], **d[k])
    return d


class Head:
    def __init__(self, design="chestnut", m=2, jaw=(0, -.028, -.131)):
        self.d = design_of(design)
        self.E, self.er, self.m, self.J = A(self.d["E"]), self.d["er"], m, A(jaw)
        self.OPEN = dict(OPEN, **self.d["lid"])
        self.SHUT = dict(self.OPEN, up=-25.2, lo=24.0, tilt=-2.0, skew=0)  # shut eyes hang in a round line and slope down at the outside: asleep, not sly
        self.HALF = dict(self.OPEN, up=14.0, lo=30.0, tilt=-1.0, skew=0)   # half shut: the upper lid keeps its arch
        self.SHUT_HAPPY = dict(self.OPEN, el=-11.0, up=22.8, lo=-24.0, tilt=-1.0, skew=0)      # the cheeks shut them: an arch that smiles
        self.SHUT_PRESSED = dict(self.OPEN, el=-4.0, up=-7.2, lo=6.0, tilt=9.0, skew=0)         # brows press from above: a flat line that falls towards the nose
        self.HALF_HAPPY = dict(self.OPEN, el=-14.0, up=33.0, lo=-12.0, tilt=0.0, skew=0)
        self.specs = {}
        self.topology()
        self.settle()
        self.rest_lids()

    # -------------------------------------------------------------- the form
    def skin(self, p, mound=True, soft=0.0, muzzle=True):
        """soft > 0: the same form with its details melted together, used to lay out the net. muzzle=False: without pads and chin (lids ride on this)."""
        d = self.d
        P = np.stack([g.softabs(p[:, 0], .016), p[:, 1], p[:, 2]], 1)
        s = g.ellipsoid(p, *d["skull"][:2], power=d["skull"][2])
        for c, r, k, pw in d["masses"]:
            s = smin(s, g.ellipsoid(P, c, r, power=pw), k)
        if d["socket"]:
            c, r = d["socket"]
            s = smax(s, r - np.linalg.norm(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1) - A(c), axis=1), .030)
        if d["ridge"]:
            s = smin(s, g.limb(p, [A(q) for q in d["ridge"][0]], d["ridge"][1]), d["ridge"][2])
        if d["bridge"]:
            s = smin(s, g.ellipsoid(p, *d["bridge"]), .040)
        fl = d["flare"]
        if fl:                                                    # the cheek ruff: a soft corner that sweeps out, down and back. The groom follows it
            ax = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
            tip = A(fl)
            root = tip * A(.50, .4, .74)
            s = smin(s, g.limb(ax, [root, root + (tip - root) * .55, tip], [.100, .068, .030]), .050)
        if mound:
            q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1) - self.E
            s = smin(s, np.linalg.norm(q, axis=1) - self.er * 1.085, .016 + soft)
        if not muzzle:
            return s
        if d["root"]:
            s = smin(s, g.ellipsoid(p, *d["root"][:2]), d["root"][2])
        s = smin(s, g.ellipsoid(p, *d["chin"]), .020 + soft)
        Q = np.stack([g.softabs(p[:, 0], .005), p[:, 1], p[:, 2]], 1)
        return smin(s, g.ellipsoid(Q, *d["pad"]), d["melt"] + soft)

    def front(self, x, z, lift=0.0, mound=True, soft=0.0):
        """Points of the face seen from the front at (x, z), lifted off the skin."""
        x, z = np.broadcast_arrays(np.atleast_1d(A(x)), np.atleast_1d(A(z)))
        o = np.stack([x, np.full(x.shape, -.42), z], 1)
        t = g.cast(lambda p: self.skin(p, mound, soft), o, np.tile(A(0, 1, 0), (len(o), 1)), 0, .5, 60, enter=True)
        p = o + np.nan_to_num(t, nan=.4)[:, None] * A(0, 1, 0)
        return p + lift * g.normals_of(self.skin, p) if lift else p

    def round_face(self, a, z, soft=.012):
        """Points of the skin seen from an upright axis inside the head: a = angle from straight ahead (radians, + = his left). Lips travel along this,
        so a corner that slides round the side of the muzzle never jumps in depth."""
        a, z = np.broadcast_arrays(np.atleast_1d(A(a)), np.atleast_1d(A(z)))
        o = np.stack([0 * z, np.full(z.shape, self.AXIS), z], 1)
        D = np.stack([np.sin(a), -np.cos(a), 0 * a], 1)
        t = g.cast(lambda p: self.skin(p, False, soft), o, D, .02, .45, 60)
        return o + D * np.nan_to_num(t, nan=.18)[:, None]

    AXIS = -.050

    def inward(self, lip, j):
        """Ring j (1-5) of the inside of the mouth for a lip line: towards the middle of the head, so it can never come out through the cheek."""
        dy, dz = ((.012, .0020), (.024, .010), (.045, .021), (.075, .026), (.100, .020))[j - 1]
        d = g.unit(np.stack([-lip[:, 0], .02 - lip[:, 1], 0 * lip[:, 0]], 1))
        return lip + d * dy + np.stack([0 * d[:, 0], 0 * d[:, 0], self.upper * (1 - np.abs(self.q) ** 4) * dz + .004 * (j - 1)], 1)

    # -------------------------------------------------------------- the net
    def topology(self):
        m = self.m
        self.origin = O = A(0, .10, -.055)
        v, big = self.E - O, self.er * math.sin(math.radians(self.OPEN["A"])) / .0722
        pe, ee = math.degrees(math.atan2(v[0], -v[1])), math.degrees(math.atan2(v[2], math.hypot(v[0], v[1]))) + 1.7
        em = math.degrees(math.atan2(self.d["mouth_z"] - O[2], .345))
        p0, p1 = max(4.0, pe - 23.2 * big), pe + 23.2 * big
        # the mouth block is centred on the corners of the lips, and shares the cheek above them with the block of the eye
        cz = self.lip_xz(A([1.0]))[1][0]
        ec = math.degrees(math.atan2(cz - O[2], .33))
        low = math.degrees(math.atan2(self.E[2] - 1.085 * self.er * math.sin(math.radians(self.OPEN["lo"])) - O[2], .35))
        gap = max(low - ec, 4.0)
        e0, e1 = ee + 17.8 * big, max(ee - 17.8 * big, ec + .60 * gap)
        top, mid = min(e1 - .8, ec + .44 * gap), ec - .8
        phi = np.concatenate([np.linspace(0, p0, m + 1)[:-1], np.linspace(p0, p1, 8 * m + 1)[:-1], p1 + (180 - p1) * np.linspace(0, 1, 11 * m + 1) ** 1.15])
        phi = np.concatenate([phi, -phi[-2:0:-1]])
        el = np.concatenate([90 - (90 - e0) * np.linspace(0, 1, 5 * m + 1)[1:-1] ** .9, np.linspace(e0, e1, 8 * m + 1)[:-1], np.linspace(e1, top, m + 1)[:-1],
                             np.linspace(top, mid, 2 * m + 1)[:-1], np.linspace(mid, em - 9.6, 2 * m + 1)[:-1], em - 9.6 - (80.4 + em) * np.linspace(0, 1, 5 * m + 1)[:-1] ** 1.1])
        nc, nr = len(phi), len(el)
        ph, th = np.radians(phi), np.radians(el)
        D = np.stack([np.cos(th)[:, None] * np.sin(ph)[None], -np.cos(th)[:, None] * np.cos(ph)[None], np.repeat(np.sin(th)[:, None], nc, 1)], -1).reshape(-1, 3)
        D = np.vstack([D, [[0, 0, 1], [0, 0, -1]]])
        self.grid = np.arange(nr * nc).reshape(nr, nc)
        top, bottom = nr * nc, nr * nc + 1
        r_eye, r_mouth = 5 * m - 1, 5 * m - 1 + 8 * m + m
        self.nc = nc
        blocks = {"L": (r_eye, 8 * m, m, 8 * m), "R": (r_eye, 8 * m, -9 * m, 8 * m), "M": (r_mouth, 4 * m, -4 * m, 8 * m)}
        inside = np.zeros((nr - 1, nc), bool)
        self.loops = {}
        dead = np.zeros(nr * nc + 2, bool)
        for k, (r0, h, c0, w) in blocks.items():
            for r in range(r0, r0 + h):
                inside[r, np.arange(c0, c0 + w) % nc] = True
            dead[self.grid[r0 + 1:r0 + h][:, np.arange(c0 + 1, c0 + w) % nc].ravel()] = True
            c1, r1, mid = c0 + w, r0 + h, r0 + h // 2
            path = ([(r, c1) for r in range(mid, r0, -1)] + [(r0, c) for c in range(c1, c0, -1)] + [(r, c0) for r in range(r0, r1)]
                    + [(r1, c) for c in range(c0, c1)] + [(r, c1) for r in range(r1, mid, -1)])
            self.loops[k] = np.array([self.grid[r, c % nc] for r, c in path])
        F = [(self.grid[r + 1, c], self.grid[r + 1, (c + 1) % nc], self.grid[r, (c + 1) % nc], self.grid[r, c]) for r in range(nr - 1) for c in range(nc) if not inside[r, c]]
        F += [(self.grid[0, c], self.grid[0, (c + 1) % nc], top) for c in range(nc)] + [(self.grid[-1, (c + 1) % nc], self.grid[-1, c], bottom) for c in range(nc)]
        t = g.cast(self.skin, self.origin, D, 0, .6, 60)
        P = self.origin + D * t[:, None]
        # rings
        self.Ke, self.Km = 3 * m + 1, 2 * m + 1
        n = len(P)
        self.rings, extra = {}, []
        for k, K, more in (("L", self.Ke, 3), ("R", self.Ke, 3), ("M", self.Km, 5)):
            lp = self.loops[k]
            idx = np.vstack([lp, n + np.arange((K + more) * len(lp)).reshape(K + more, -1)])
            goal = self.lip_line() if k == "M" else self.margin(self.OPEN, k)
            B = P[lp]
            for j in range(1, K + 1):
                extra.append(g.project(self.skin, B + (goal - B) * (j / K), 4))
            extra += [goal] * more
            n += (K + more) * len(lp)
            for j in range(K + more):
                a, b = idx[j], idx[j + 1]
                F += [(a[i], a[(i + 1) % len(lp)], b[(i + 1) % len(lp)], b[i]) for i in range(len(lp))]
            if k == "M":                                                   # the throat
                F += [tuple(idx[-1])]
            self.rings[k] = idx
        P = np.vstack([P] + extra)
        keep = np.ones(len(P), bool)
        keep[:len(dead)] = ~dead
        new = np.cumsum(keep) - 1
        self.P = P[keep]
        self.F = [tuple(int(new[i]) for i in f) for f in F]
        self.rings = {k: new[v] for k, v in self.rings.items()}
        self.poles = new[[top, bottom]]
        self.net = g.Net(len(self.P), [f for f in self.F if len(f) < 9])

    def margin(self, pose, side):
        """The lid margin as points on the skin for an opening, in loop order (starting at screen right, over the top)."""
        a = self.margin_angles(pose, side)
        return self.on_skin(a, side)

    def margin_angles(self, p, side):
        n = 32 * self.m
        u = 2 * math.pi * np.arange(n) / n
        sx = 1 if side == "L" else -1
        co, si = np.cos(u) * sx, np.sin(u)
        s = np.abs(si) ** .92
        el = p["el"] + p["tilt"] * co + np.where(si >= 0, p["up"] * s * (1 + p["skew"] * co), -p["lo"] * s)
        return np.stack([sx * (p["az"] + p["A"] * np.sign(co) * np.abs(co) ** .94), el], 1)

    @staticmethod
    def direction(a):
        az, el = np.radians(a[:, 0]), np.radians(a[:, 1])
        return np.stack([np.sin(az), -np.cos(az) * np.cos(el), np.cos(az) * np.sin(el)], 1)

    def eye(self, side):
        return self.E * A(1 if side == "L" else -1, 1, 1)

    def on_skin(self, a, side):
        D, E = self.direction(a), self.eye(side)
        t = g.cast(lambda p: self.skin(p, muzzle=False), E, D, .8 * self.er, 2.6 * self.er, 40)
        return E + D * np.nan_to_num(t, nan=1.085 * self.er)[:, None]

    def lip_q(self):
        n = 12 * self.m
        t = np.arange(n + 1) / n
        q = .5 * (1 - 2 * t) + .5 * np.cos(math.pi * t)
        return np.concatenate([q, q[1:-1][::-1]]), np.concatenate([np.ones(n + 1), -np.ones(n - 1)])

    def lip_xz(self, q):
        w, z = self.d["mouth_w"], self.d["mouth_z"]
        a = np.abs(q)
        # a small dip under each pad, then up into the cheek: a content mouth at rest
        return w * q, z - self.d["dip"] * w * np.sin(math.pi * np.minimum(a / .72, 1)) ** 1.4 + (.10 + .44 * self.d["smile"]) * w * np.maximum(a - .40, 0) ** 1.5 / .60 ** 1.5

    def lip_line(self):
        q, _ = self.lip_q()
        return self.front(*self.lip_xz(q))

    def mouth_band(self):
        """The skin rings round the mouth, laid on purpose: an even band about the lips. (A net that relaxes round a slit folds over its ends.)"""
        q, up = self.lip_q()
        n = len(q) // 2
        t = np.minimum(np.arange(2 * n), 2 * n - np.arange(2 * n)) / n * math.pi
        x, z = self.lip_xz(q)
        side, over, under = self.d["band"]
        (xa, xb), (za, zb) = self.lip_xz(A([.92, 1.0]))
        rise = math.atan2(zb - za, xb - xa)                                    # at its ends the band goes on in the direction of the lips
        dx = side * math.cos(rise) * np.cos(t)
        dz = side * math.sin(rise) * np.abs(np.cos(t)) + np.where(up > 0, over, -under) * np.sin(t) ** .85
        s = 1 - np.linspace(1, 0, self.Km + 1) ** 1.05                          # 0 on the outer loop, 1 on the lip; closer together near the lip
        return np.stack([self.front(x + dx * (1 - a), z + dz * (1 - a)) for a in s])

    def settle(self):
        """Relax the net on the skin with lid margins, lips and the band round the mouth pinned, then space the rings of the eyes on purpose."""
        P, m = self.P, self.m
        free = np.ones(len(P))
        for k, K in (("L", self.Ke), ("R", self.Ke), ("M", 0)):
            free[self.rings[k][K:].ravel()] = 0
        P[self.rings["M"][:self.Km + 1]] = self.mouth_band()
        free[self.poles] = 0
        pins, melted = P[free == 0].copy(), lambda p: self.skin(p, soft=.045)
        P = g.project(melted, P, 4)
        P = self.net.relax(P, melted, free, 40 * m)
        P[free == 0] = pins
        P = self.net.relax(P, self.skin, free, 14 * m)
        for k, K in (("L", self.Ke), ("R", self.Ke)):
            r = self.rings[k][:K + 1]
            Q = g.rows(P[r], 1 - np.linspace(1, 0, K + 1) ** 1.25)             # closer together near the edge
            P[r[1:-1].ravel()] = g.project(self.skin, Q[1:-1].reshape(-1, 3), 3)
        self.P = P
        # lips: the line where they touch lies a little inside, so both roll in softly
        r = self.rings["M"]
        q, up = self.lip_q()
        self.q, self.upper = q, up
        lip = P[r[self.Km]]
        inn = -g.unit(np.stack([-lip[:, 0], .02 - lip[:, 1], 0 * lip[:, 0]], 1))          # out of the mouth: straight ahead in the middle, sideways at the corners
        P[r[self.Km]] = lip - inn * .0036
        for j in range(1, 6):
            P[r[self.Km + j]] = self.inward(P[r[self.Km]], j)
        self.lip_n = inn

    # -------------------------------------------------------------- lids
    def rest_lids(self):
        self.lid = {}
        for side in "LR":
            r, E = self.rings[side], self.eye(side)
            K = self.Ke
            d = g.unit(self.P[r[:K + 1]] - E)
            a = np.stack([np.degrees(np.arcsin(np.clip(d[..., 0], -1, 1))), np.degrees(np.arctan2(d[..., 2], -d[..., 1]))], -1)
            a[K] = self.margin_angles(self.OPEN, side)
            self.P[r[K]] = self.on_skin(a[K], side)
            seg = np.linalg.norm(np.diff(a, axis=0), axis=-1)
            s = np.vstack([np.zeros(seg.shape[1]), np.cumsum(seg, 0)])
            s = (s / s[-1]) ** 3.0
            s[K - 2], s[K - 3] = np.maximum(s[K - 2], .64), np.maximum(s[K - 3], .32)      # no single face may span so much of the ball that it sags into it
            s[K - 1] = .97                                                 # the dark edge travels as one piece, the skin behind it stretches
            self.lid[side] = (a, s, self.on_skin(a[:K + 1].reshape(-1, 2), side).reshape(K + 1, -1, 3))
            self.P[r] = self.lids(self.OPEN, side)

    def lids(self, pose, side, base=None):
        """All ring points of one eye for an opening: skin rings, then the rim that turns inward and goes behind."""
        a, s, ride = self.lid[side]
        K, r = self.Ke, self.rings[side]
        now = self.margin_angles(pose, side)
        out = np.empty((K + 4, r.shape[1], 3))
        d = now - a[K]
        out[0] = self.P[r[0]]
        W = np.concatenate([a[j] + s[j][:, None] * d for j in range(1, K + 1)])
        out[1:K + 1] = self.P[r[1:K + 1]] + self.on_skin(W, side).reshape(K, -1, 3) - ride[1:]
        n = r.shape[1]
        u = 2 * math.pi * np.arange(n) / n
        away = np.stack([np.cos(u), np.sin(u)], 1)
        E = self.eye(side)
        for j, (deg, rad) in enumerate(((-1.4, 1.052), (0.0, 1.014), (9.0, 1.012))):
            out[K + 1 + j] = E + self.direction(now + away * deg) * self.er * rad
        return out

    # -------------------------------------------------------------- face shapes
    def solve(self, lids=None, lips=None, jaw=0.0, slide=None, puff=None, stick=True):
        """New positions of the whole skin. lids: {side: opening}. lips(q, upper) -> (dx, dz, dy out of the face). jaw: degrees. slide(p) -> vectors along the face.
        puff(p) -> metres outwards."""
        P, m = self.P, self.m
        D, pin = np.zeros_like(P), np.zeros(len(P), bool)
        for side in "LR":
            r = self.rings[side]
            q = self.lids((lids or {}).get(side, self.OPEN), side)
            D[r] = q - P[r]
            pin[r[self.Ke - 3:]] = True                                    # the outer rings float: a cheek that comes up pushes them along
            if not lids or side not in lids:
                pin[r[self.Ke - 4:]] = True
        r = self.rings["M"]
        lipset = r[self.Km:].ravel()
        q, up = self.q, self.upper
        move = np.zeros((len(q), 3))
        if lips is not None:
            dx, dz, dy = (np.broadcast_to(v, q.shape) for v in lips(q, up))
            x, z = self.lip_xz(q)
            rest = P[r[self.Km]]
            ang, R = np.arctan2(rest[:, 0], self.AXIS - rest[:, 1]), np.hypot(rest[:, 0], rest[:, 1] - self.AXIS)
            here, there = self.round_face(ang, z), self.round_face(ang + dx / R, z + dz)
            move = there - here
            move += dy[:, None] * np.stack([np.sin(ang), -np.cos(ang), 0 * ang], 1)
        aq = np.abs(q)[:, None] ** 2
        D[r[self.Km]] = move
        for j, follow in zip(range(1, 6), (1, .85, .6, .3, .3)):
            D[r[self.Km + j]] = self.inward(P[r[self.Km]] + move * (follow + (1 - follow) * aq), j) - P[r[self.Km + j]]
        pin[lipset] = True
        if lips is not None:                                              # the rings round the mouth travel with the lip and ease off with distance: nothing overtakes and folds
            lp = P[r[self.Km]]
            for j in range(self.Km):
                d2 = ((P[r[j]][:, None] - lp[None]) ** 2).sum(2)
                k = np.exp(-d2 / .007 ** 2) + 1e-12
                D[r[j]] = (k @ move) / k.sum(1, keepdims=True) * np.exp(-d2.min(1) / .046 ** 2)[:, None]
                pin[r[j]] = True
        far = self.far()
        pin |= far
        D = self.net.spread(D, pin)
        Q = P + D
        loose = ~pin
        loose[r[:self.Km]] = True
        if slide is not None:
            v = slide(P)
            w = self.lid_fade()
            Q = Q + v * w[:, None]
        if stick:
            keep = loose.copy()
            keep[r[self.Km - 1:].ravel()] = False
            Q[keep] = g.project(self.skin, Q[keep], 5, .012)
        if lips is not None:
            Q = self.untangle(Q, ~far & (self.lid_fade() > .3))
        if puff is not None:
            w = self.lid_fade()
            Q = Q + (puff(P) * w)[:, None] * g.normals_of(lambda p: self.skin(p, soft=.07, muzzle=False), P)
        inner = r[self.Km + 1:]
        Q[inner] = P[inner] + D[inner] + (Q[r[self.Km]] - P[r[self.Km]] - D[r[self.Km]])[None]          # the inside goes where the lip goes
        if jaw:
            w = self.jaw_weight()
            c, s = math.cos(math.radians(jaw)), math.sin(math.radians(jaw))
            v = Q - self.J
            rotated = self.J + np.stack([v[:, 0], c * v[:, 1] - s * v[:, 2], s * v[:, 1] + c * v[:, 2]], 1)          # +jaw: the chin goes down and back
            Q = Q + (rotated - Q) * w[:, None]
        return Q

    def untangle(self, Q, may, it=40):
        """Where faces of the skin are squeezed flat or folded over, let the points round them spread out again on the skin. Lips and lids stay."""
        if not hasattr(self, "_quads"):
            hidden = np.zeros(len(Q), bool)
            hidden[self.rings["M"][self.Km + 1:].ravel()] = True
            for k in "LR":
                hidden[self.rings[k][self.Ke + 1:].ravel()] = True
            T = np.array([(f[0], f[1], f[2], f[-1]) for f in self.F if len(f) < 9])
            self._quads = T[~hidden[T].any(1)]
            self._area0 = np.linalg.norm(np.cross(self.P[self._quads[:, 2]] - self.P[self._quads[:, 0]], self.P[self._quads[:, 3]] - self.P[self._quads[:, 1]]), axis=1)
        T, free = self._quads, may.copy()
        free[self.rings["M"][self.Km:].ravel()] = False
        for k in "LR":
            free[self.rings[k][self.Ke - 1:].ravel()] = False
        for _ in range(it):
            c = Q[T].mean(1)
            n = np.cross(Q[T[:, 2]] - Q[T[:, 0]], Q[T[:, 3]] - Q[T[:, 1]])
            bad = (n * g.normals_of(self.skin, c)).sum(1) / self._area0 < .30
            if not bad[free[T].any(1)].any():
                break
            w = np.zeros(len(Q))
            w[T[bad].ravel()] = 1
            w = np.maximum(w, .7 * (self.net.mean(w) > 0)) * free
            i = np.flatnonzero(w)
            Q = Q + .6 * w[:, None] * (self.net.mean(Q) - Q)
            Q[i] = g.project(self.skin, Q[i], 1, .012)
        return Q

    def far(self):
        """The part of the skin no expression reaches: crown, back, throat."""
        P = self.P
        w = step(.02, .06, P[:, 1]) + step(.13, .17, P[:, 2]) + step(-.215, -.235, P[:, 2]) * step(-.12, -.08, P[:, 1])
        return w >= 1

    def lid_fade(self):
        """1 on the free face, 0 at the lids, so that soft fields never push a lid into the ball."""
        if not hasattr(self, "_fade"):
            w = np.ones(len(self.P))
            for side in "LR":
                w[self.rings[side]] = np.concatenate([np.linspace(1, 0, self.Ke)[:, None] ** 1.0, np.zeros((4, 1))]) * np.ones(self.rings[side].shape[1])
            self._fade = self.net.smooth(w, 2, .5, free=(w > 0).astype(float))
        return self._fade

    def round_lips(self, rx, rz, zc, jaw):
        """Lips that end up as an oval after the jaw has turned by `jaw` degrees."""
        def fn(q, u):
            x, z = self.lip_xz(q)
            follow = np.where(u > 0, .40 * np.abs(q) ** 8, 1 - .60 * np.abs(q) ** 3.4)
            return rx * np.sin(math.pi / 2 * q) - x, zc + np.where(u > 0, 1, -1) * rz * np.cos(math.pi / 2 * q) - z + .222 * math.sin(math.radians(jaw)) * follow, .006
        return fn

    def jaw_weight(self):
        """How far each point follows the jaw: 1 on lower lip and chin, 0 on upper lip and face, smooth between."""
        if not hasattr(self, "_jaw"):
            P, r = self.P, self.rings["M"]
            w, pin = np.zeros(len(P)), np.zeros(len(P), bool)
            corner, aq = .40, np.abs(self.q)
            up = corner * aq ** 8
            lo = 1 - (1 - corner) * aq ** 3.4                                          # a round U when he opens wide, not a box
            for j, less in zip(range(self.Km, len(r)), (0, 0, .15, .35, .55, .70)):   # the sides of the mouth inside stay behind, so they never come out through the cheek
                w[r[j]] = np.where(self.upper > 0, up, lo * (1 - less * np.clip(aq * 1.4 - .3, .5, 1)))
            pin[r[self.Km:]] = True
            above = np.zeros(len(P), bool)
            above[r[1:, self.upper > 0]] = True                                         # the rings over the upper lip never belong to the chin
            for side in "LR":
                pin[self.rings[side]] = True
            c = A(self.d["chin"][0])
            core = (g.bump(P, c + A(0, 0, -.012), (.070, .07, .040)) > .5) & (P[:, 2] < self.lip_xz(np.clip(P[:, 0] / self.d["mouth_w"], -1, 1))[1] - .014)
            core &= ~above
            w[core], pin[core] = 1.0, True
            zero = self.far() | (P[:, 2] > self.d["mouth_z"] + .045) | (np.abs(P[:, 0]) > .195) | (P[:, 1] > -.05)
            zero &= ~pin
            w[zero], pin[zero] = 0.0, True
            self._jaw = np.clip(self.net.spread(w, pin), 0, 1)
        return self._jaw

    def lid_pose(self, **d):
        p = dict(self.OPEN)
        for k, v in d.items():
            p[k] += v
        return p

    def shapes(self, fixes=True):
        """{face key: moved vertices}, plus correctives named fix_blink_<key>__<side>: they are driven by key x blink, see CHR_marmalade.py."""
        d, out = self.d, {}
        w, mz = d["mouth_w"], d["mouth_z"]
        ex, ez, er = self.E[0], self.E[2], self.er
        cheek = A(max(w + .062, .140), -.170, mz + .056)
        side = lambda p, s: step(-.012, .020, p[:, 0] * s)
        lid, S = self.lid_pose, {}
        O = self.OPEN

        def sided(name, fn):
            for k, s in (("L", 1), ("R", -1)):
                S[f"{name}.{k}"] = fn(k, s)
        near = lambda p, s, c, r: g.bump(p, A(c) * A(s, 1, 1), r)
        # a place on the forehead: x and z from the middle of the eye, in eye radii
        at = lambda x, z: (ex + x * er, -.18, ez + z * er)
        up3 = A(0, 0, 1)
        sided("blink", lambda k, s: dict(lids={k: self.SHUT}))
        sided("wide", lambda k, s: dict(lids={k: lid(up=11, lo=5)}, slide=lambda p: near(p, s, at(0, 1.2), .06)[:, None] * up3 * .010))
        sided("squint", lambda k, s: dict(lids={k: lid(up=-9, lo=-16)}, slide=lambda p: near(p, s, at(.2, -.85), (.06, .1, .04))[:, None] * up3 * .014,
                                          puff=lambda p: .008 * near(p, s, at(.15, -.80), (.055, .1, .03))))
        sided("brow_up", lambda k, s: dict(lids={k: lid(up=4)}, slide=lambda p: near(p, s, at(0, 1.3), (.07, .1, .05))[:, None] * up3 * .014))
        sided("brow_down", lambda k, s: dict(lids={k: lid(up=-7, skew=.45, tilt=5)}, slide=lambda p: near(p, s, at(-.3, 1.15), (.06, .1, .05))[:, None] * A(-s * .004, 0, -.020),
                                             puff=lambda p: .009 * near(p, s, at(-.62, .85), (.03, .1, .03))))
        sided("brow_sad", lambda k, s: dict(lids={k: lid(up=-8, skew=-.34, tilt=-7)}, slide=lambda p: (near(p, s, at(-.6, 1.2), (.05, .1, .05))[:, None] * A(-s * .003, 0, .018)
                                                                                         - near(p, s, at(.6, 1.0), (.05, .1, .05))[:, None] * up3 * .010)))
        corner = lambda q, s, p=2.2: np.maximum(q * s, 0) ** p
        dip = lambda q: d["dip"] * w * np.sin(math.pi * np.minimum(np.abs(q) / .72, 1)) ** 1.4                  # the W of a cat's mouth, see lip_xz
        sided("smile", lambda k, s: dict(lids={k: lid(el=-5, up=3, lo=-17)}, lips=lambda q, u: (s * .32 * w * corner(q, s, 1.6), .34 * w * corner(q, s, 1.9) - .05 * w * (1 - np.abs(q)) ** 2, .001),
                                         slide=lambda p: near(p, s, cheek, (.055, .1, .045))[:, None] * A(s * .004, 0, .006), puff=lambda p: .017 * near(p, s, cheek + A(.010, 0, .010), (.050, .1, .036))))
        sided("frown", lambda k, s: dict(lips=lambda q, u: (s * .02 * w * corner(q, s), -.44 * w * corner(q, s, 1.6) + .5 * (.55 * dip(q) + .10 * w * (1 - np.abs(q) ** 2)), .001),
                                         slide=lambda p: -near(p, s, cheek, (.05, .1, .05))[:, None] * up3 * .010,
                                         puff=lambda p: .006 * near(p, s, (w * .95, -.2, mz - .035), (.035, .1, .028)) + .0035 * g.bump(p, (0, -.24, mz - .030), (.040, .1, .020))))
        S["mouth_open"] = dict(jaw=25, lips=lambda q, u: (-.08 * w * q * np.abs(q), np.where(u > 0, .10 * w * (1 - np.abs(q) ** 2), .8 * dip(q)), 0))
        S["mouth_o"] = dict(jaw=9, lips=self.round_lips(.040, .036, mz - .022, 9), puff=lambda p: .009 * g.bump(p, (0, -.27, mz - .010), (.062, .10, .055)))
        # broad and open, a little higher on his left: the grin that introduces him
        S["grin"] = dict(lids={k: lid(el=-10, up=11, lo=-37) for k in "LR"}, jaw=9,
                         lips=lambda q, u: (.42 * w * q * np.abs(q) ** .6, (1 + .16 * q) * .42 * w * np.abs(q) ** 1.9 + np.where(u > 0, .12 * (1 - np.abs(q) ** 6), 0) * w + np.where(u < 0, .8 * dip(q) - .04 * w * (1 - np.abs(q) ** 4), 0), .001),
                         slide=lambda p: sum(near(p, s, cheek, (.055, .1, .045))[:, None] * A(s * .005, 0, .010) for s in (1, -1)),
                         puff=lambda p: .022 * sum(near(p, s, cheek + A(.010, 0, .012), (.052, .1, .038)) for s in (1, -1)))
        S["cheek_puff"] = dict(lids={k: lid(lo=-6) for k in "LR"}, lips=lambda q, u: (-.16 * w * q, 0 * q, .001),
                               puff=lambda p: .036 * sum(near(p, s, (w + .060, -.150, mz + .015), (.085, .14, .070)) for s in (1, -1)))
        nz = d["nose_z"]
        S["nose_scrunch"] = dict(lids={k: lid(up=-6, lo=-13) for k in "LR"}, lips=lambda q, u: (0 * q, .05 * w * (1 - np.abs(q) ** 3) * (u > 0) + .05 * w, 0),
                                 slide=lambda p: g.bump(p, (0, -.24, nz - .025), (.075, .1, .045))[:, None] * up3 * .014 - g.bump(p, (0, -.18, ez + .9 * er), (.08, .1, .045))[:, None] * up3 * .013,
                                 puff=lambda p: .009 * g.bump(p, (0, -.2, nz + .040), (.045, .1, .022)))
        S["tongue_out"] = dict(jaw=6, lips=lambda q, u: (-.10 * w * q, np.where(u > 0, .02 * w * (1 - np.abs(q) ** 3), .8 * dip(q) - .05 * w * (1 - np.abs(q) ** 3)), 0))
        self.specs = S
        for k, spec in S.items():
            out[k] = self.solve(**spec)
        base = self.P
        for k, s in (("L", 1), ("R", -1)) if fixes else ():                 # grief, see correctives()
            a, b = S[f"brow_sad.{k}"], S[f"frown.{k}"]
            eye = self.solve(lids={k: lid(up=4, lo=-3, skew=-.22, tilt=-7)})                  # the lid just touches the iris; it hangs outside and is lifted inside
            out[f"fix_sadeye.{k}"] = eye - self.solve(lids=a["lids"]) + base
            mouth = lambda q, u, s=s: (s * .02 * w * corner(q, s, 1.5), -.78 * w * corner(q, s, 1.8) + .5 * (1.15 * dip(q) + .20 * w * (1 - np.abs(q) ** 2)), -.0010)
            pinch = lambda p, s=s: (near(p, s, at(-.62, 1.2), (.05, .1, .05))[:, None] * A(-s * .013, 0, .030) - near(p, s, at(.6, 1.0), (.05, .1, .05))[:, None] * up3 * .014
                                    - near(p, s, cheek, (.05, .1, .05))[:, None] * up3 * .012)
            chin = lambda p, s=s: .0055 * g.bump(p, (0, -.24, mz - .036), (.042, .1, .020)) + .008 * near(p, s, (w * .86, -.2, mz - .062), (.030, .1, .022))      # the lower lip pushes up and dents the chin
            had = self.solve(lips=b["lips"], slide=lambda p, a=a, b=b: a["slide"](p) + b["slide"](p), puff=b["puff"])
            out[f"fix_sad.{k}"] = self.solve(lips=mouth, slide=pinch, puff=chin) - had + base
        if fixes:                                                            # heaving with all his strength, see correctives()
            had = base + .7 * (self.solve(**{q: x for q, x in S["grin"].items() if q != "lids"}) - base) + sum(out[f"frown.{k}"] - base for k in "LR")
            out["fix_strain"] = self.solve(jaw=5, lips=lambda q, u: (.40 * w * q * np.abs(q) ** .5, -.26 * w * np.abs(q) ** 2.5 + np.where(u > 0, .15, -.03) * w * (1 - np.abs(q) ** 7) + np.where(u < 0, .9 * dip(q), .35 * dip(q)), .001),
                                           slide=lambda p: sum(near(p, s, cheek + A(0, 0, .010), (.055, .1, .045))[:, None] * A(s * .004, 0, .016) for s in (1, -1)),
                                           puff=lambda p: sum(.030 * near(p, s, cheek + A(.006, 0, .022), (.050, .1, .032)) - .010 * near(p, s, (w * 1.42, -.2, mz + .004), (.016, .1, .036)) for s in (1, -1))) - had + base
        # a blink always shuts the eye completely, whatever else is on the face
        for k in "LR" if fixes else "":
            half = self.solve(lids={k: self.HALF})
            out[f"mid_blink.{k}"] = half - .5 * (base + out[f"blink.{k}"]) + base
            for name in CLOSERS:
                key = f"{name}.{k}" if name in SIDED else name
                spec = dict(S[key])
                spec["lids"] = dict(spec["lids"], **{k: self.SHUT_PRESSED if name == "brow_down" else self.SHUT})
                both = self.solve(**spec)
                out[f"fix_blink_{key}__{k}"] = both - out[key] - out[f"blink.{k}"] + 2 * base
            happy = self.solve(lids={k: self.SHUT_HAPPY})
            out[f"fix_happy.{k}"] = happy - out[f"blink.{k}"] + base
            # at half a blink with a good smile the lids are to stand at HALF_HAPPY; everything else that is on the face then has already moved them somewhere
            v, r = full_face({f"blink.{k}": .5, f"smile.{k}": .6}), self.rings[k]
            now = base + sum(x * (out[n] - base) for n, x in v.items() if n in out and not n.startswith("mid_happy"))
            goal = base + .6 * (out[f"smile.{k}"] - base) + self.solve(lids={k: self.HALF_HAPPY}) - .6 * self.solve(lids=S[f"smile.{k}"]["lids"]) - .4 * base
            out[f"mid_happy.{k}"] = goal - now + base
        self.solved = out
        return out
