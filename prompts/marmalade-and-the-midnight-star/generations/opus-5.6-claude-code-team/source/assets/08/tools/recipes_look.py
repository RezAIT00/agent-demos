"""08. Mixes for the colour round on top of trial_look.py. MIX[name] = {group: multiplier or (level, colour)}."""
BLUE, TEAL, VIOLET, INDIGO, ROSE = "#6E8CFF", "#3FD8D0", "#9070FF", "#5566F0", "#FF6FB0"
POOL = {"red": "#FF2A3C", "teal": "#18E0C8", "pink": "#FF3FA0", "green": "#3CFF5A"}


def sky(top=0.0, n=0.0, e=0.0, s=0.0, w=0.0, c=(BLUE, TEAL, TEAL, BLUE, VIOLET)):
    return {f"t_sky_{k}": (v, h) for k, v, h in zip(("top", "n", "e", "s", "w"), (top, n, e, s, w), c)}


def pool(k=0.1, **kw):
    return {f"t_pool_{h}": (kw.get(h, k), c) for h, c in POOL.items()}


nsky = lambda k: {f"sky_{q}": k for q in ("top", "north", "east", "south", "west")}
npool = lambda k: {f"pool_{h}": k for h in ("#FF5CC0", "#2CE0D0", "#FF3040", "#3F98FF", "#9A66FF", "#3CE070")}
nwall = lambda k: {q: k for q in ("wall_gold", "wall_pink", "wall_teal", "wall_red", "wall_blue", "wall_violet", "wall_green")}
usky = lambda k: {"sky_top": (k, "#A4B6FF", "#5A78FF"), "sky_south": (k, "#A4B6FF", "#6E8CFF"), "sky_north": k, "sky_east": k, "sky_west": k}
HUE7 = {"red": "#FF3040", "teal": "#2CE0D0", "gold": "#FFBE40", "pink": "#FF5CC0", "blue": "#3F98FF", "violet": "#9A66FF", "green": "#3CE070"}
usoft = lambda k: {f"t_soft_{h}": (k * (.6 if h == "green" else 1.0), c) for h, c in HUE7.items()}
ukey = lambda t, k, r: {f"t_{t}key": (k, "#FFCF96"), f"t_{t}rim": (r, "#6FA8FF"), f"t_{t}rim2": (r * .7, "#FFC46A")}
uoff = {**{f"pool_{h}": 0.0 for h in ("red", "teal", "gold", "pink", "blue")}, "floor": 0.0, "key_marmalade": 0.0, "rim_marmalade": 0.0}
PAIRS, HUES7 = ("cat_rabbit", "hazel_B"), ("gold", "pink", "teal", "red", "blue", "violet", "green")
def k3(sky=.4, pool=.5, floor=.3, spot=(1.0, "#FFC98A"), house=.35, every=.0, old=.0, p=(.4, 2.0), m=(.5, 2.5), i=(.6, 2.0), wall=.8, fill=.12, **kw):
    """C3 after the review: the tree is the key"""
    o = {**nsky(sky), "floor": floor, **{f"pool_{h}": pool for h in ("red", "teal", "gold", "pink", "blue")}, **nwall(wall), "t_spot_a": spot, "t_spot_b": (spot[0] * house, spot[1]), "t_all_a": (every, spot[1]), "t_all_b": (every * house, spot[1])}
    for q in PAIRS:
        o |= {f"key_{q}": old, f"rim_{q}": old, f"rim_b_{q}": old}
    for q in ("marmalade", "pip"):
        o |= {f"key_{q}": old, f"rim_{q}": old, f"rim_b_{q}": old}
    for t, (a, b) in (("p", p), ("m", m), ("i", i)):
        o |= {f"t_{t}key": (a, "#FFCF96"), f"t_{t}rim": (b, "#6FA8FF"), f"t_{t}fill": (fill, "#FFD2A0")}
    return {**o, **kw}


off = lambda *g: {k: 0.0 for k in g}
MIX = {
    # C1, SH010 f318
    "c1_0": {},
    "c1_sky": {**off("strings", "windows", "lamps", "tree", "star", "moon", "street_fill", "fx"), **sky(.10, .10, .10, .10, .10)},
    "c1_pool": {**off("strings", "windows", "lamps", "tree", "star", "moon", "street_fill", "fx"), **pool(.3)},
    "c1_a": {"strings": 0.0, "lamps": 0.5, "windows": 1.0, **sky(.08, .05, .10, .06, .10), **pool(.12)},
    "c1_b": {"strings": 0.0, "lamps": 0.4, "windows": 1.2, **sky(.16, .10, .20, .12, .20), **pool(.25)},
    "c1_c": {"strings": 0.0, "lamps": 0.3, "windows": 1.4, **sky(.28, .15, .35, .20, .35), **pool(.45)},
    # the reveal must not get worse
    "r_0": {},
    "r_b": {"strings": 0.0, "lamps": 0.4, "windows": 1.2, **sky(.16, .10, .20, .12, .20), **pool(.25)},
    # C2, SH020 f584
    "c2_0": {},
    "c2_a": {"windows": 0.6, "lamps": 0.5, "tree": 0.5, **sky(.10, .10, .08, .06, .08), **pool(.15), "t_back_l": (3.0, TEAL), "t_back_r": (3.0, ROSE), "t_back_front": (.10, "#C8D6FF")},
    "c2_b": {"windows": 0.4, "lamps": 0.3, "tree": 0.25, **sky(.20, .20, .15, .12, .15), **pool(.30), "t_back_l": (6.0, TEAL), "t_back_r": (6.0, ROSE), "t_back_front": (.20, "#DCE4FF")},
    # C3, SH120 f2353
    "c3_0": {},
    "c3_a": {"dawn": 0.4, "star": 0.6, "tree": 0.4, "lamps": 0.5, "square": 0.6, **sky(.14, .10, .10, .10, .10), **pool(.15), "t_back_l": (3.0, TEAL), "t_back_r": (3.0, ROSE), "t_back_front": (.15, "#FFF0E0")},
    "c3_b": {"dawn": 0.1, "star": 0.5, "tree": 0.2, "lamps": 0.4, "square": 0.5, **sky(.25, .20, .20, .20, .20), **pool(.35), "t_back_l": (6.0, TEAL), "t_back_r": (6.0, ROSE), "t_back_front": (.30, "#FFF0E0")},
    # C4, SH140 f2940
    "c4_0": {},
    "c4_a": {"moon": 0.6, "dawn": 1.0, **sky(.10, .06, .08, .10, .06), **pool(.15), "starkey": 1.0, "t_back_l": (4.0, TEAL), "t_back_r": (4.0, VIOLET)},
    "c4_b": {"moon": 0.3, "dawn": 1.5, **sky(.18, .10, .15, .18, .10), **pool(.30), "starkey": 1.4, "t_back_l": (7.0, TEAL), "t_back_r": (7.0, VIOLET)},
    # whites of his eyes and muzzle: the key from gold to a warm white. new colour, old colour
    "c2_w1": {"windows": 0.4, "lamps": 0.3, "tree": 0.25, **sky(.30, .30, .25, .25, .25), **pool(.35), "t_back_l": (7.0, TEAL), "t_back_r": (7.0, ROSE), "t_back_front": (.25, "#E6ECFF"),
              "key_a_marmalade": (1.0, "#FFCF96", "#FFB45A"), "key_b_marmalade": (1.0, "#FFCF96", "#FFB45A"), "fill_snow_marmalade": (1.0, "#F4EEFF", "#FFE6C8"), "fill_cool_marmalade": (1.6, "#B8CCFF", "#C8D6FF")},
    "c2_w2": {"windows": 0.4, "lamps": 0.3, "tree": 0.25, **sky(.30, .30, .25, .25, .25), **pool(.35), "t_back_l": (7.0, TEAL), "t_back_r": (7.0, ROSE), "t_back_front": (.25, "#E6ECFF"),
              "key_a_marmalade": (0.95, "#FFE2C2", "#FFB45A"), "key_b_marmalade": (0.95, "#FFE2C2", "#FFB45A"), "fill_snow_marmalade": (1.0, "#EEF0FF", "#FFE6C8"), "fill_cool_marmalade": (1.6, "#B8CCFF", "#C8D6FF")},
    "c3_c": {"dawn": 0.2, "star": 0.6, "tree": 0.3, "lamps": 0.5, "square": 1.0, **sky(.30, .18, .16, .16, .18, ("#5A78FF", TEAL, "#5AB4FF", BLUE, VIOLET)), **pool(.45), "t_back_l": (5.0, TEAL), "t_back_r": (5.0, ROSE), "t_back_front": (.40, "#FFF0E0")},
    "c4_c": {"moon": 0.3, "dawn": 1.6, **sky(.24, .12, .20, .16, .14, ("#6A84FF", TEAL, VIOLET, VIOLET, BLUE)), **pool(.5), "starkey": 1.7, "t_back_l": (9.0, TEAL), "t_back_r": (9.0, "#A070FF")},
    # C1 again, look2: tight cones, wall lamps (t_wall_*)
    "c1_pools": {**off("strings", "windows", "lamps", "tree", "star", "moon", "street_fill", "fx", "square", "stall"), **pool(1.0)},
    "c1_walls": {**off("strings", "windows", "lamps", "tree", "star", "moon", "street_fill", "fx", "square", "stall"), **{f"t_wall_{h}": (.5, c) for h, c in POOL.items()}},
    "c1_d": {"strings": 0.0, "lamps": 0.3, "tree": 0.3, "windows": 1.4, **sky(.30, .20, .34, .22, .34, ("#5A78FF", TEAL, "#5AB4FF", BLUE, VIOLET)), **pool(.8), **{f"t_wall_{h}": (.10, c) for h, c in POOL.items()}, "t_back_l": (3.0, TEAL), "t_back_r": (3.0, ROSE)},
    "c1_e": {"strings": 0.0, "lamps": 0.3, "tree": 0.3, "windows": 1.6, **sky(.45, .25, .55, .35, .55, ("#5A78FF", TEAL, "#7CC4FF", "#8FA4FF", "#A88CFF")), **pool(1.4), **{f"t_wall_{h}": (.25, c) for h, c in POOL.items()}, "t_back_l": (5.0, TEAL), "t_back_r": (5.0, ROSE)},
    # look3: on the light that stands in the shots now (18:20). every: factor for groups by their beginning
    "n_0": {},
    "n1_a": {"facade_l": 1.6, "facade_r": 1.6},
    "n1_b": {"facade_l": 2.4, "facade_r": 2.4, "sky_top": 1.3, "sky_east": 1.3, "sky_west": 1.3},
    "n3_a": {"t_floor": (.35, "#FFD9A8"), **{f"pool_{h}": 1.8 for h in ("red", "teal", "gold", "pink", "blue")}},
    "n3_b": {"t_floor": (.70, "#FFE2BE"), **{f"pool_{h}": 2.6 for h in ("red", "teal", "gold", "pink", "blue")}, "behind_front": 1.6},
    # dark act: deep blue, teal, violet instead of black
    "d_0": {},
    "d_a": {**sky(.030, .040, .020, .012, .026, ("#3A5CFF", TEAL, "#3AA0FF", INDIGO, VIOLET))},
    "d_b": {**sky(.060, .085, .040, .024, .055, ("#3A5CFF", TEAL, "#3AA0FF", INDIGO, VIOLET))},
    "d_c": {"moon": 1.5, **sky(.050, .110, .030, .020, .080, ("#3A5CFF", "#22C8C0", "#2E90F0", INDIGO, "#8A50FF"))},
    "n2_a": {"behind_front": 1.5, "crowd": 1.6, "sky_north": 1.3},
    "n2_b": {"behind_front": 2.0, "crowd": 2.5, "sky_top": 1.3, "sky_north": 1.4, "sky_south": 1.4, "key_a_marmalade": 1.12, "key_b_marmalade": 1.12},
    # 05's white timbers and candy fronts: night again, gold from windows and lanterns below, cool sky above
    "n4_a": {**nsky(.55), **npool(1.3), "facade_l": 0.0, "facade_r": 0.0, "windows": 1.6, "lamps": 2.0},
    "n4_b": {**nsky(.38), **npool(1.5), "facade_l": .25, "facade_r": .25, "windows": 2.2, "lamps": 3.0},
    "n4_c": {**nsky(.25), **npool(1.8), "facade_l": .12, "facade_r": .12, "windows": 2.8, "lamps": 3.3, "street_fill": 0.8},
    # 00, 18:28: a night. Lamps, windows, bulbs, star brightest, ground a step darker, deep blue under the eaves
    "n5_a": {**nsky(.30), **npool(1.2), "facade_l": 0.0, "facade_r": 0.0, "windows": 1.3, "lamps": 1.6},
    "n5_b": {**nsky(.17), **npool(1.1), "facade_l": 0.0, "facade_r": 0.0, "windows": 1.0, "lamps": 2.0, "street_fill": 0.7},
    "n5_c": {**nsky(.10), **npool(0.9), "facade_l": 0.0, "facade_r": 0.0, "windows": 0.7, "lamps": 2.4, "street_fill": 0.6},
    "n6_a": {**nsky(.35), **npool(.9), "facade_l": 0.0, "facade_r": 0.0, "windows": .55, "lamps": .8, "street_fill": .7},
    "n6_b": {**nsky(.22), **npool(.8), "facade_l": 0.0, "facade_r": 0.0, "windows": .40, "lamps": .7, "street_fill": .6},
    "n6_c": {**nsky(.10), **npool(.7), "facade_l": 0.0, "facade_r": 0.0, "windows": .28, "lamps": .6, "street_fill": .5},
    "n7_a": {**nsky(.30), "sky_top": (.32, "#4663FF", "#6C88FF"), "sky_south": (.18, "#5F7CFF", "#A8BAFF"), **npool(.8), "facade_l": 0.0, "facade_r": 0.0, "windows": .30, "lamps": .35, "street_fill": .7},
    "n7_b": {**nsky(.20), "sky_top": (.22, "#4663FF", "#6C88FF"), "sky_south": (.12, "#5F7CFF", "#A8BAFF"), **npool(.9), "facade_l": 0.0, "facade_r": 0.0, "windows": .35, "lamps": .45, "street_fill": .7},
    "n7_c": {**nsky(.42), "sky_top": (.45, "#4663FF", "#6C88FF"), "sky_south": (.22, "#5F7CFF", "#A8BAFF"), **npool(1.2), "facade_l": 0.0, "facade_r": 0.0, "windows": .45, "lamps": .55, "street_fill": .8},
    "n8_a": {**nsky(.85), "t_floor": (1.3, "#FFD9A0"), **{f"pool_{h}": 2.6 for h in ("red", "teal", "gold", "pink", "blue")}, "behind_front": 1.5},
    "n8_b": {**nsky(.65), "t_floor": (2.0, "#FFD498"), **{f"pool_{h}": 3.0 for h in ("red", "teal", "gold", "pink", "blue")}, "behind_front": 1.8, "square": 1.6},
    # C4, 00 18:28: gold on both faces, hat the strongest red, narrower rim at his left cheek
    "n9_a": {**nsky(.6), "starkey": (1.6, "#FFC24E", "#FFD36B"), "edge_l": .5, "edge_r": .45},
    "n9_b": {**nsky(.4), "starkey": (2.2, "#FFBE48", "#FFD36B"), "edge_l": .4, "edge_r": .3},
    "n9_c": {**nsky(.25), "starkey": (2.0, "#FFB23A", "#FFD36B"), "edge_l": .4, "edge_r": .3, "dawn": .5},
    "o_key": {**nsky(0), "edge_l": 0, "edge_r": 0, "star": 0, "moon": 0, "dawn": 0, "tree": 0, "windows": 0, "lamps": 0, "rim_marmalade": 0},
    "n10_a": {**nsky(.40), "star": .5, "starkey": (.75, "#FFAE34", "#FFD36B"), "edge_l": .35, "edge_r": .35, "moon": .5, "dawn": .6},
    "n10_b": {**nsky(.25), "star": .3, "starkey": (1.05, "#FFA92C", "#FFD36B"), "edge_l": .35, "edge_r": .35, "moon": .5, "dawn": .3},
    # C3, 00 18:37 and 18:48, 02 18:50: warm middle, dark cool front edge, soft pools under real strings, a key that travels with the two, half the blue
    "u_a": {**usky(.5), **uoff, **usoft(.25), **nwall(2.5), "t_ring": (1.0, "#FFBE74"), **ukey("p", .45, 2.0), **ukey("m", .60, 2.5), **ukey("q", .60, 2.0)},
    "u_b": {**usky(.35), **uoff, **usoft(.45), **nwall(4.0), "t_ring": (1.8, "#FFBE74"), **ukey("p", .60, 3.0), **ukey("m", .85, 4.0), **ukey("q", .85, 3.0)},
    "u_c": {**usky(.25), **uoff, **usoft(.70), **nwall(5.0), "t_ring": (2.6, "#FFB868"), **ukey("p", .75, 4.0), **ukey("m", 1.1, 5.0), **ukey("q", 1.1, 4.0)},
    # C4, 00 18:39: one clear warm side
    "n11_a": {"starkey": 1.4, "starkey_pip": 1.5, "edge_l": .8},
    "n11_b": {**nsky(.6), "starkey": 1.5, "starkey_pip": 1.8, "edge_l": .5, "moon": .5},
    "n11_c": {**nsky(.4), "starkey": (1.6, "#FFA024", "#FFA92C"), "starkey_pip": 2.2, "edge_l": .3, "moon": .4, "dawn": .5},
    # C3 with the layers of 18:50 (first trial lamps)
    "x_a": {**usky(.5), **{k: v for k, v in uoff.items() if k.startswith("pool")}, "floor": 0.0, **nwall(3.0), "t_ring": (1.6, "#FFC98A"), **ukey("p", .5, 2.0)},
    "x_b": {**usky(.35), **{k: v for k, v in uoff.items() if k.startswith("pool")}, "floor": 0.0, **nwall(5.0), "t_ring": (2.6, "#FFC98A"), **ukey("p", .6, 3.0)},
    "x_c": {**usky(.5), **{k: .5 for k, v in uoff.items() if k.startswith("pool")}, "floor": 0.0, **nwall(5.0), "t_ring": (2.6, "#FFDCB0"), **ukey("p", .6, 3.0)},
    # C3, 19:07: the front was sand (star and dawn in gold on every bit of snow, half the sky gone). Gold only from the ring, the ground itself cool
    "v_0": {**usky(.35), **uoff, **usoft(.45), **nwall(4.0), "t_ring": (1.8, "#FFBE74"), **ukey("p", .60, 3.0), **ukey("m", .85, 4.0), **ukey("q", 1.1, 3.0)},
    "v_a": {**usky(.55), **uoff, **usoft(.45), **nwall(4.0), "t_ring": (1.4, "#FFBE74"), "star": .4, "dawn": .2, **ukey("p", .60, 3.0), **ukey("m", .85, 4.0), **ukey("q", 1.1, 3.0)},
    "v_b": {**usky(.75), **uoff, **usoft(.45), **nwall(4.0), "t_ring": (1.8, "#FFBE74"), "star": .25, "dawn": 0.0, **ukey("p", .60, 3.0), **ukey("m", .85, 4.0), **ukey("q", 1.1, 3.0)},
    "v_c": {**usky(.75), **uoff, **usoft(.55), **nwall(4.0), "t_ring": (1.2, "#FFB868"), "star": .25, "dawn": 0.0, "square": .5, **ukey("p", .60, 3.0), **ukey("m", .85, 4.0), **ukey("q", 1.1, 3.0)},
    # C4, 00 19:10: his cream was beige. Nearly white key, half a stop more, the gold as an edge from the left behind him
    "n12_0": {**nsky(.5), "starkey": (1.6, "#FFA024", "#FFA92C"), "starkey_pip": 2.2, "edge_l": .35},
    "n12_a": {**nsky(.5), "starkey": (1.7, "#FFDDB4", "#FFA92C"), "starkey_pip": (2.0, "#FFE2C0", "#FFB848"), "edge_l": (1.2, "#FFB03C", "#3FD8D0")},
    "n12_b": {**nsky(.5), "starkey": (2.3, "#FFD6A6", "#FFA92C"), "starkey_pip": (2.8, "#FFE2C0", "#FFB848"), "edge_l": (2.0, "#FFB03C", "#3FD8D0")},
    "n12_c": {**nsky(.5), "starkey": (2.0, "#FFE8CC", "#FFA92C"), "starkey_pip": (2.6, "#FFEAD2", "#FFB848"), "edge_l": (2.0, "#FFA024", "#3FD8D0")},
    "n13_a": {**nsky(.5), "starkey": (3.2, "#FFE2C2", "#FFA92C"), "starkey_pip": (4.0, "#FFE8D0", "#FFB848"), "edge_l": (4.0, "#FFA024", "#3FD8D0")},
    "n13_b": {**nsky(.5), "starkey": (4.6, "#FFE2C2", "#FFA92C"), "starkey_pip": (5.5, "#FFE8D0", "#FFB848"), "edge_l": (6.0, "#FFA024", "#3FD8D0")},
    "n13_c": {**nsky(.5), "starkey": (6.5, "#FFDCB4", "#FFA92C"), "starkey_pip": (7.0, "#FFE8D0", "#FFB848"), "edge_l": (8.0, "#FFA024", "#3FD8D0")},
    # C3, 00 19:56: washed out. The great tree as the one key, less of everything that fills the shadows
    "y_0": {},
    "y_fill": {"t_pfill": .3, "t_mfill": .3, "t_ifill": .3},
    "y_key": {**{k: 0.0 for k in ("sky_top", "sky_north", "sky_east", "sky_south", "sky_west", "floor", "star", "moon", "dawn", "tree", "windows", "lamps", "square", "fx", "world")}, "t_spot_a": (1.0, "#FFC98A")},
    # 20:05: the sky dome is a third of the light in the dark tenth of the picture, the bulbs themselves another third
    "z_a": k3(.35, .5, .5, (.8, "#FFDDB4"), _skylight=.4, star=.3, dawn=0.0, moon=.6, square=.6),
    "z_b": k3(.25, .4, .4, (1.2, "#FFDDB4"), _skylight=.25, star=0.0, dawn=0.0, moon=.5, square=.4, wall=.7, behind_front=.6),
    "z_c": k3(.25, .4, .7, (1.6, "#FFD6A6"), _skylight=.15, star=0.0, dawn=0.0, moon=.4, square=.3, wall=.6, behind_front=.4),
    "z_d": k3(.15, .3, .3, (1.6, "#FFE2C2"), _skylight=.15, star=0.0, dawn=0.0, moon=.8, square=.3, wall=.6, behind_front=.4, behind_l=.7, behind_r=.7),
    # 20:10: white snow in the light, blue-violet in the shade: key nearly white, hardly any gold on the floor, pools stay
    "w_a": k3(.35, .6, .15, (1.3, "#FFEBD4"), _skylight=.25, star=0.0, dawn=0.0, moon=.5, square=.4, wall=.7, behind_front=.5),
    "w_b": k3(.50, .7, .10, (1.7, "#FFF0E0"), _skylight=.10, star=0.0, dawn=0.0, moon=.3, square=.3, wall=.7, behind_front=.4, sky_south=.2, sky_north=.3),
    "w_c": k3(.35, .9, .10, (2.3, "#FFEBD4"), _skylight=.10, star=0.0, dawn=0.0, moon=.3, square=.3, wall=.7, behind_front=.3, sky_south=.2, sky_north=.2),
    "x1_a": k3(.35, .9, .35, (1.5, "#FFE9D0"), _skylight=.2, star=0.0, dawn=0.0, moon=.4, square=.25, wall=.55, behind_front=.5, fill=.16, house=.30),
    "x1_b": k3(.25, 1.3, .5, (1.5, "#FFE2C2"), _skylight=.12, star=0.0, dawn=0.0, moon=.3, square=.15, wall=.45, behind_front=.4, fill=.16, house=.22, tree=.5),
    "x1_c": k3(.30, 1.8, .7, (1.2, "#FFE9D0"), _skylight=.12, star=0.0, dawn=0.0, moon=.3, square=.15, wall=.45, behind_front=.4, fill=.2, house=.22, tree=.5),
    # 00, 20:38: shade blue-violet instead of grey-mauve, key on snow nearly white. Only the colour of the fill
    "b1_0": k3(.30, 1.7, .55, (1.5, "#FFE9D0"), _skylight=.08, star=0.0, dawn=0.0, moon=.3, square=.15, wall=.40, behind_front=.4, fill=.2, house=.15, tree=.5),
    "b1_a": k3(.30, 1.7, .40, (1.5, "#FFF6EC"), _skylight=.08, star=0.0, dawn=0.0, moon=.3, square=.15, wall=.40, behind_front=.4, fill=.2, house=.15, tree=.3, sky_top=(.85, "#4060FF", "#A4B6FF"), sky_south=(.8, "#4060FF", "#A4B6FF"), sky_east=(.7, "#3A7BFF", "#5AB4FF"), sky_west=(.7, "#6450FF", "#9070FF"), sky_north=.4),
    "b1_b": k3(.30, 1.7, .40, (1.5, "#FFF6EC"), _skylight=.08, star=0.0, dawn=0.0, moon=.3, square=.10, wall=.40, behind_front=.4, fill=.2, house=.15, tree=.2, sky_top=(1.6, "#3A5CFF", "#A4B6FF"), sky_south=(1.4, "#3A5CFF", "#A4B6FF"), sky_east=(1.2, "#3A7BFF", "#5AB4FF"), sky_west=(1.2, "#6450FF", "#9070FF"), sky_north=.5),
    "y_a": k3(.45, .5, .35, (.7, "#FFC98A")),
    "y_b": k3(.30, .4, .15, (1.0, "#FFC98A")),
    "y_c": k3(.20, .3, .0, (1.3, "#FFC98A"), every=.12),
}
