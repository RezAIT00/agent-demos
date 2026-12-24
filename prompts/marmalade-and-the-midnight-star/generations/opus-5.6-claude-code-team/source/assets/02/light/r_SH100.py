"""02. SH100: mixes of the layers of review/lookdev/dev/layers.py with t_SH100.py. The star burns, he does not; the sky keeps its colour."""
HIM = dict(t_key=(0.9, "#FFE6C4"), t_side=(1.6, "#FFC46A"), t_rim_moon=(3.0, "#6F9CFF"), t_rim_top=(1.0, "#8F78FF"), t_snow=(0.15, "#F4EEFF"), t_front=(0.10, "#9AA6FF"), t_nest=(0.40, "#FFD9A0"), t_nest_moon=(1.2, "#7FA2FF"))
NIGHT = dict(t_sky_top=(0.05, "#4663FF"), t_sky_north=(0.05, "#3FD8D0"), t_sky_east=(0.04, "#4CC8E8"), t_sky_south=(0.05, "#5F7CFF"), t_sky_west=(0.05, "#9070FF"))
def m(flash, gold, halo, fx, star, world, him=1.0, **k):
    return dict({n: (v[0] * him, v[1]) for n, v in HIM.items()}, g_flash=(flash, gold), g_halo=(halo, gold), fx=fx, star=star, world=world, **{**NIGHT, **k})
MIX = {
    "c": m(0.12, "#FFD9A0", 0.10, 0.25, 0.35, 1.8),
    "d": m(0.06, "#FFC878", 0.10, 0.25, 0.35, 2.2, 1.4),
    "e": m(0.03, "#FFB860", 0.05, 0.12, 0.25, 2.6, 0.7),
}
S = lambda k: dict(t_sky_top=(0.30 * k, "#6C88FF"), t_sky_north=(0.25 * k, "#3FD8D0"), t_sky_east=(0.28 * k, "#4CC8E8"), t_sky_south=(0.24 * k, "#A8BAFF"), t_sky_west=(0.28 * k, "#9070FF"))
MIX.update({
    "f": m(0.10, "#FFD9A0", 0.10, 0.2, 0.3, 1.8, 0.8, g_ring=0.3),
    "g": m(0.05, "#FFC878", 0.10, 0.15, 0.2, 2.2, 0.8, g_ring=0.12),
    "p": m(0.5, "#FFD9A0", 0.4, 0.5, 0.5, 1.6, **S(0.4)),
    "q": m(0.3, "#FFC878", 0.3, 0.35, 0.35, 1.8, **S(0.8)),
    "r": m(0.3, "#FFC878", 0.3, 0.35, 0.35, 1.8, moon=1.6, **S(1.2)),
})
W = lambda k: dict(t_sky_top=(0.30 * k, "#5C70FF"), t_sky_north=(0.25 * k, "#3FD8D0"), t_sky_east=(0.28 * k, "#4CC8E8"), t_sky_south=(0.24 * k, "#8A86FF"), t_sky_west=(0.34 * k, "#9A62FF"))
MIX.update({                                                               # what shots/SH100/light.py and the request to 07 say
    "n1825": m(0.08, "#FFC878", 0.10, 0.20, 0.25, 1.9, 0.95, **W(0.17)),
    "n1826": m(0.045, "#FFC878", 0.10, 0.19, 0.25, 1.9, 0.95, g_ring=0.12, **W(0.17)),
    "n1832": m(0.35, "#FFC878", 0.25, 0.28, 0.30, 1.8, 1.05, g_ring=0.8, **W(0.17)),
    "n1850": m(0.35, "#FFC878", 0.33, 0.8, 0.60, 1.55, 1.2, **W(0.50)),
})
MIX.update({
    "h1": dict(MIX["n1832"], t_front=(0.30, "#FFE6D0")), "h2": dict(MIX["n1832"], t_front=(0.55, "#FFDDBB"), t_top=0), "h3": dict(MIX["n1832"], t_front=(0.45, "#FFE6D0"), t_rim_top=(4.0, "#FFD9A8")),
    "k1": dict(MIX["n1850"], star=1.0, **W(0.35)), "k2": dict(MIX["n1850"], star=1.0, fx=1.0, world=1.3, **W(0.25)), "k3": dict(MIX["n1850"], star=1.3, world=1.3, t_sky_top=(0.12, "#8C7CFF"), t_sky_north=(0.03, "#3FD8D0"), t_sky_east=(0.05, "#4CC8E8"), t_sky_south=(0.12, "#B8A8FF"), t_sky_west=(0.14, "#9A62FF")),
})
Z = lambda top, n, e, s, w, k=1.0: dict(t_sky_top=(top * k, "#8C7CFF"), t_sky_north=(n * k, "#3FD8D0"), t_sky_east=(e * k, "#4CC8E8"), t_sky_south=(s * k, "#B8A8FF"), t_sky_west=(w * k, "#9A62FF"))
WHITE = lambda k: dict(t_sky_top=(0.30 * k, "#F2F0FF"), t_sky_north=(0.10 * k, "#7FE0E0"), t_sky_east=(0.10 * k, "#A8D8FF"), t_sky_south=(0.16 * k, "#FFF0DC"), t_sky_west=(0.12 * k, "#C8A8FF"))
MIX.update({
    "w0": dict(t_key=(0.9, "#FFE6C4")),
    "w1": dict(t_key=(1.1, "#FFE6C4"), **Z(.12, .05, .08, .12, .14)),
    "w2": dict(t_key=(1.1, "#FFE6C4"), **WHITE(1.0)),
    "w3": dict(t_key=(1.1, "#FFE6C4"), moon=0.6, **WHITE(1.8)),
})
MIX.update({
    "y1": dict(t_key=(1.1, "#FFE6C4"), dawn=(1.0, "#FFF0DC", "#FFD36B"), fx=0.7, **Z(.12, .05, .08, .12, .14)),
    "y2": dict(t_key=(1.1, "#FFE6C4"), dawn=(1.8, "#FFF0DC", "#FFD36B"), fx=0.7, **Z(.08, .05, .06, .06, .10)),
    "y3": dict(t_key=(1.1, "#FFE6C4"), dawn=(2.8, "#FFF4E6", "#FFD36B"), fx=0.6, moon=0.8, **Z(.05, .05, .05, .04, .08)),
})
B25, B26 = MIX["n1825"], MIX["n1826"]                                   # who makes the veil of 07c? one thing taken away at a time
for q, b in (("25", B25), ("26", B26)):
    MIX.update({f"v{q}_all": dict(b), f"v{q}_noflash": dict(b, g_flash=0), f"v{q}_nohalo": dict(b, g_halo=0), f"v{q}_nocore": dict(b, g_starcore=0, g_starglass=0), f"v{q}_nolamps": dict(b, fx=0, star=0), f"v{q}_nobloom": dict(b, _act=dict(bloom=0.0))})
MIX.update({"v25_noglint": dict(B25, g_starglint=0), "v25_glint.4": dict(B25, g_starglint=0.4), "v26_glint.4": dict(B26, g_starglint=0.4), "v26_noglint": dict(B26, g_starglint=0)})
N = lambda k: dict(t_sky_top=(0.30 * k, "#4A60FF"), t_sky_north=(0.25 * k, "#3FD8D0"), t_sky_east=(0.28 * k, "#4CC8E8"), t_sky_south=(0.24 * k, "#6C7CFF"), t_sky_west=(0.34 * k, "#7A5CFF"))
KEY = dict(t_key=(1.35, "#FFE6C4"), t_side=(1.9, "#FFC46A"), t_front=(0.62, "#FFE6D0"), t_rim_moon=(3.5, "#6F9CFF"))
MIX.update({
    "z25": dict(B25, g_starglint=0.12, g_flash=0.035, g_halo=0.02, fx=0.06, star=0.08, **KEY, **N(0.25)),
    "z26": dict(B26, g_starglint=0.12, g_flash=0.015, g_halo=0.02, fx=0.05, star=0.08, **KEY, **N(0.25)),
    "y25": dict(B25, g_starglint=0.12, g_flash=0.035, g_halo=0.02, fx=0.12, star=0.15, world=2.3, **KEY, **N(0.4)),
    "y26": dict(B26, g_starglint=0.12, g_flash=0.015, g_halo=0.02, fx=0.12, star=0.15, world=2.3, **KEY, **N(0.4)),
})
MIX.update({
    "x25": dict(B25, g_starglint=0.12, g_flash=0.035, g_halo=0.02, fx=0.06, star=0.08, world=1.45, **KEY, **{k: (v[0], v[1]) for k, v in N(0.18).items()}),
    "x26": dict(B26, g_starglint=0.12, g_flash=0.015, g_halo=0.02, fx=0.05, star=0.08, world=1.45, **KEY, **N(0.18)),
    "u25": dict(B25, g_starglint=0.12, g_flash=0.035, g_halo=0.02, fx=0.06, star=0.08, world=(1.45, "#D9CCFF"), **KEY, **dict(N(0.18), t_sky_west=(0.10, "#8A4CFF"), t_sky_south=(0.07, "#8A4CFF"))),
    "u26": dict(B26, g_starglint=0.12, g_flash=0.015, g_halo=0.02, fx=0.05, star=0.08, world=(1.45, "#D9CCFF"), **KEY, **dict(N(0.18), t_sky_west=(0.10, "#8A4CFF"), t_sky_south=(0.07, "#8A4CFF"))),
})
# end of the shot, f1950: day (as in 02s) and the night that comes back behind the wave (00, 21:41)
DAY = dict(dawn=(2.8, "#FFF1DE", "#FFD36B"), **Z(.12, .05, .08, .12, .14, .7))
DAY["t_sky_south"] = (0.12 * .7 + 0.15, "#E8DCF4")
END = lambda d, k, world=1.0, **q: dict(dawn=(d, "#FFF1DE", "#FFD36B"), world=world, **{**dict(t_sky_top=(0.12 * k, "#5C70FF"), t_sky_north=(0.05 * k, "#3FD8D0"), t_sky_east=(0.08 * k, "#4CC8E8"), t_sky_south=(0.10 * k, "#8A86FF"), t_sky_west=(0.14 * k, "#9A62FF")), **q})
MIX.update({
    "e0": DAY,
    "e1": END(0.9, 0.30, tree=3.0, lamps=1.5),
    "e2": END(0.5, 0.30, 0.6, tree=4.0, lamps=2.0),
    "e3": END(0.3, 0.45, 0.45, tree=6.0, lamps=2.5, moon=1.4),
    "e4": END(0.0, 0.0, 0.0),
    "e5": END(0.0, 0.0, 1.0),
})
MIX.update({                                                               # world: here camera and light together; in light.py only the light of the sky goes down, the picture of the sky stays
    "n1": END(0.7, 0.30, 0.30, tree=3.0, lamps=2.0, moon=1.3),
    "n2": END(0.5, 0.20, 0.20, tree=4.0, lamps=2.5, moon=1.6),
    "n3": END(0.6, 0.35, 0.12, tree=5.0, lamps=2.0, moon=1.6),
    "n4": END(0.35, 0.40, 0.05, tree=8.0, lamps=2.5, moon=2.2, windows=1.5),
})
