"""Palms, trees, crops, reeds, scrub."""
from common import *
from plants import *
import json
CAM = np.array([c["pos"] for c in json.load(open(L.H + "/handoff.json"))["camera"]])
def dcam(x, y): return np.sqrt(np.min((x[:, None] - CAM[None, :, 0]) ** 2 + (y[:, None] - CAM[None, :, 1]) ** 2, 1))
def vil(x, y): return np.hypot((x - L.VILLAGE[0]) / L.VILLAGE[2], (y - L.VILLAGE[1]) / L.VILLAGE[3])
def sph(x, y): sx, sy, sa = L.SPHINX; u = (x - sx) * math.sin(sa) + (y - sy) * math.cos(sa); v = (x - sx) * math.cos(sa) - (y - sy) * math.sin(sa); return (np.abs(u - 14) < 58) & (np.abs(v) < 27)
def put(name, x, y, sets, C, rng, smin=.8, smax=1.2, tilt=.04, dz=-.05, near=False):
    """sets: [(max distance to camera path, collection list)]"""
    z = L.height(x, y) + dz; d = dcam(x, y); lo = 0
    for k, (dm, cols) in enumerate(sets):
        m = (d >= lo) & (d < dm); lo = dm
        if not m.any(): continue
        src = group(f"eg_src_{name}_{k}", cols); n = m.sum(); scatter(f"eg_{name}_{k}", src, np.c_[x[m], y[m], z[m]], np.c_[rng.normal(0, tilt, (n, 2)), rng.random(n) * 6.283], rng.uniform(smin, smax, n), coll=C["NEAR"] if near else C["MAIN"], sway=.012 if k == 0 else 0., seed=k)
def build(C):
    rng = np.random.default_rng(21); T = ["A", "B", "C", "D"]; P = {t: linkcol("shared/datepalm.blend", [f"PALM_date_{a}_{t}" for a in T]) for t in ("HERO", "MID", "FAR")}; BR = linkcol("shared/broadleaf.blend", [f"TREE_{a}_{t}" for a in ("camphor", "oak", "maple", "slim") for t in ("MID", "FAR")]); SH = linkcol("shared/shrubs.blend", [f"SHRUB_{a}_{t}" for a in "ABCD" for t in ("HERO", "MID")])
    g = L.height(np.zeros(1), np.zeros(1) + 500.)
    def info(x, y): z, rd, far, west, plat, north = L.height(x, y, True); return rd, far, north, plat
    def ok_palm(x, y):
        rd, far, north, plat = info(x, y); q = fbm(x / 38, y / 38, 4, 71) + .35 * fbm(x / 11, y / 11, 3, 73); edge_ = np.exp(-((rd - 9) / 7.) ** 2) * .45 + np.exp(-(far - 0) ** 2 / 120.) * .25
        return (rd > 5.5) & (far < 6) & (edge(x, y) > 7.5) & (L.wide(x, y, "z") > 1.2) & (rng.random(x.shape) < np.clip(.12 + q * 1.3 + edge_, .02, 1)) & (vil(x, y) > .75) & ~sph(x, y) & (polydist(x, y, CAM)[0] > 7)
    def ok_line(x, y):
        z_, r_ = L.wide(x, y, "z"), L.wide(x, y, "r"); cd = polynear(x, y, L.CANAL, 30.)[0]; av = polydist(x, y, L.AVENUE)[0]; od = L.oasis_d(x, y); v2 = np.hypot((x - L.VILLAGE2[0]) / L.VILLAGE2[2], (y - L.VILLAGE2[1]) / L.VILLAGE2[3]); mo = np.hypot(x - 68, y - 292); co = polynear(x, y, L.CORNICHE, 30.)[0]
        a_ = (np.abs(cd - 6.) < 1.6) & (rng.random(x.shape) < .75) & (z_ > .3); b_ = (np.abs(av - 11.5) < 1.) & (z_ > .3); c_ = (od > 2.) & (od < 21) & (rng.random(x.shape) < np.interp(od, (2, 10, 21), (.95, .7, .15))); d_ = (np.abs(v2 - 1.1) < .1) & (z_ > .8) & (rng.random(x.shape) < .7); e_ = (mo > 24) & (mo < 40) & (z_ > 1) & (rng.random(x.shape) < .22); f_ = (np.abs(co - 6.6) < .8) & (rng.random(x.shape) < .6) & (z_ > .4)
        return (a_ | b_ | c_ | d_ | e_ | f_) & (edge(x, y) > 7) & (r_ > 1.6) & (vil(x, y) > .85) & ~sph(x, y) & (L.wide(x, y, "d") > 5) & (polydist(x, y, CAM)[0] > 7)
    p = np.vstack([poisson(rng, 900, (-250, 380, 320, 760), 4.6, ok_palm, 14), poisson(rng, 900, (-260, 120, 330, 720), 4.4, ok_line, 60)]); put("palm", p[:, 0], p[:, 1], [(34, list(P["HERO"].values())), (130, list(P["MID"].values())), (1e9, list(P["FAR"].values()))], C, rng, .72, 1.22, .05)
    ok_tr = lambda x, y: (info(x, y)[0] > 9) & (info(x, y)[1] < 2) & (edge(x, y) > 9) & (L.wide(x, y, "z") > 3) & ~sph(x, y) & (vil(x, y) > .95) & (fbm(x / 45, y / 45, 3, 91) > .05) & (polydist(x, y, CAM)[0] > 14)
    p2 = poisson(rng, 150, (-250, 380, 320, 760), 11, ok_tr); put("tree", p2[:, 0], p2[:, 1], [(110, [BR[f"TREE_{a}_MID"] for a in ("camphor", "oak", "maple", "slim")]), (1e9, [BR[f"TREE_{a}_FAR"] for a in ("camphor", "oak", "maple", "slim")])], C, rng, .5, .85)
    # crops: berseem clover, young wheat, ripening wheat, leafy vegetables in rows
    cl = [leaf("eg_crop_green", (.035, .062, .014), (.095, .150, .030), (.18, .27, .04), tr=.3), leaf("eg_crop_wheat", (.060, .085, .022), (.17, .20, .060), (.28, .32, .08), tr=.3), leaf("eg_crop_gold", (.20, .15, .055), (.36, .27, .11), (.42, .32, .12), tr=.3), leaf("eg_reed", (.050, .065, .022), (.15, .16, .055), (.24, .25, .07), tr=.3)]
    # reeds and papyrus on the waterline
    R = source("eg_src_reed"); patch("eg_reed_a", R, cl[3], rng, rng.normal(0, .45, (120, 2)), 2.3, .035, .30, 2, .05, 3); patch("eg_reed_b", R, cl[3], rng, rng.normal(0, .35, (80, 2)), 1.5, .03, .4, 2, .05, 3); patch("eg_reed_c", R, cl[0], rng, rng.normal(0, .5, (150, 2)), .7, .03, .8, 2, .05, 2)
    ok_r = lambda x, y: (np.abs(info(x, y)[0] - .3) < 1.7) & (edge(x, y) > 2) & (polydist(x, y, CAM)[0] > 2.8) & (fbm(x / 13, y / 13, 3, 95) > -.02); p3 = poisson(rng, 1700, (-250, 380, 320, 720), .9, ok_r, 60); scatter("eg_reeds", R, np.c_[p3, np.maximum(L.height(p3[:, 0], p3[:, 1]), L.RIV_Z - .5)], scl=rng.uniform(.6, 1.25, len(p3)), coll=C["MAIN"], sway=.04); print("reeds", len(p3))
    # dry scrub at the desert edge and in wadis
    ok_s = lambda x, y: (info(x, y)[1] > 0) & (info(x, y)[1] < 60) & (edge(x, y) > 3) & (L.wide(x, y, "z") > .8) & (rng.random(x.shape) < .5 * np.exp(-info(x, y)[1] / 18)); p4 = poisson(rng, 520, (-260, 340, 330, 780), 2.2, ok_s, 20); put("scrub", p4[:, 0], p4[:, 1], [(60, [SH["SHRUB_D_HERO"], SH["SHRUB_D_MID"]]), (1e9, [SH["SHRUB_D_MID"], SH["SHRUB_B_MID"]])], C, rng, .5, 1.3); print("palms", len(p), "trees", len(p2), "scrub", len(p4))
