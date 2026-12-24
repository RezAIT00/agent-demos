"""08. Mixes for phase C on top of trial_c.py (recipes_look.py explains the numbers)."""
DEEP = ("#3A5CFF", "#3FD8D0", "#3A7BFF", "#3A5CFF", "#6450FF")


def sky(top, n, e, s, w, c=DEEP):
    return {f"t_sky_{k}": (v, h) for k, v, h in zip(("top", "north", "east", "south", "west"), (top, n, e, s, w), c)}


def dome(k, m=1.0):
    """The dome of the sky off as a light, a saturated blue in its place (SH120)."""
    return {"_skylight": k, **{g: (v[0] * m, v[1]) for g, v in sky(.21, .04, .08, .09, .10).items()}}


def him(key, rim, fill, kc="#FFCF96", rc="#6FA8FF", fc="#FFD2A0", warm=0.0, wc="#FFC46A"):
    return {"t_key": (key, kc), "t_rimsky": (rim, rc), "t_fill": (fill, fc), "t_rimwarm": (warm, wc)}


off = lambda *g: {k: 0.0 for k in g}


def c3(sky=1.0, blue=1.0, pink=1.0, key=1.0, people=1.0, **kw):
    """SH120 as built at 20:58, with changes"""
    return {**{f"sky_{q}": sky for q in ("top", "north", "east", "south", "west")}, "pool_blue": blue, "pool_pink": pink, "treekey_snow": key, "treekey_people": people, **kw}


MIX = {
    "0": {},
    "k0": c3(),
    "ka": c3(.65, .55, .5, 1.1, 1.1),
    "kb": c3(.5, .4, .4, 1.3, 1.15),
    "kc": c3(.5, .4, .4, 1.3, 1.3, key_cat_rabbit=1.4, floor=1.3),
    # SH050: the great tree in full light, as in SH120
    "50a": {**dome(.1), "star": .3, "moon": .3, "tree": .3, "square": .2, "stall": .3, "t_ring": (1.6, "#FFF6EC"), "t_houses": (.15, "#FFF6EC"), **him(.45, 1.8, .2)},
    "50b": {**dome(.2, .7), "star": .5, "moon": .5, "tree": .5, "square": .4, "stall": .5, "t_ring": (1.2, "#FFF6EC"), "t_houses": (.2, "#FFF6EC"), **him(.6, 1.8, .25)},
    # SH040: warm lanterns of the shore on them, the aurora as a rim
    "40a": {**dome(.35, .8), "moon": 1.0, "lamps": 1.3, **him(.55, 2.2, .15, "#FFC48A", "#5FE8D8"), "t_fkey": (.4, "#FFD2A0"), "t_frim": (2.0, "#9A7BFF")},
    "40b": {**dome(.15, 1.2), "moon": 1.5, "lamps": 1.5, **him(.9, 3.0, .2, "#FFC48A", "#5FE8D8"), "t_fkey": (.7, "#FFD2A0"), "t_frim": (3.0, "#9A7BFF")},
    # SH150: star gold on their edge, a blue roof with form
    "150a": {**dome(.35, .7), "moon": 2.0, "star": 1.5, **him(.5, .8, .1, "#FFCF96", "#6FA8FF", warm=2.0), "t_fkey": (.4, "#FFCF96"), "t_frim": (1.5, "#6FA8FF")},
    "150b": {**dome(.15, .9), "moon": 5.0, "star": 2.0, "dawn": 1.0, **him(.8, 1.5, .15, "#FFCF96", "#6FA8FF", warm=3.0), "t_fkey": (.6, "#FFCF96"), "t_frim": (2.0, "#6FA8FF")},
    # SH030: before the lamp blue evening, with it a warm pool
    "30a": {**dome(.35, .7), "moon": 1.0, "windows": 1.4, "lamps": .8, **him(.35, 1.8, .12, "#FFC48A"), "t_fkey": (.25, "#FFD2A0"), "t_frim": (1.2, "#6FA8FF")},
    "30b": {**dome(.12, 1.0), "moon": 1.5, "windows": 1.8, "lamps": 1.0, **him(.6, 2.2, .15, "#FFC48A"), "t_fkey": (.4, "#FFD2A0"), "t_frim": (1.8, "#6FA8FF")},
    # second round: half the blue, a whiter moon, so that roofs and mountains stay white where light falls
    "50c": {**dome(.3, .4), "star": .4, "moon": 1.0, "tree": .4, "square": .25, "stall": .4, "t_ring": (1.8, "#FFF6EC"), "t_houses": (.16, "#FFF6EC"), **him(.6, 1.8, .25)},
    "40c": {**dome(.4, .35), "moon": 3.0, "lamps": 1.3, **him(.75, 2.6, .2, "#FFC48A", "#5FE8D8"), "t_fkey": (.6, "#FFD2A0"), "t_frim": (2.6, "#9A7BFF")},
    "40d": {**dome(.2, .4), "moon": 6.0, "lamps": 1.5, "windows": 1.3, **him(.8, 3.0, .2, "#FFC48A", "#5FE8D8"), "t_fkey": (.6, "#FFD2A0"), "t_frim": (3.0, "#9A7BFF")},
    "150c": {**dome(.35, .35), "moon": 4.0, "star": 1.4, "dawn": .5, **him(.6, 1.0, .12, warm=2.6), "t_fkey": (.5, "#FFCF96"), "t_frim": (1.6, "#6FA8FF")},
    "150d": {**dome(.15, .45), "moon": 7.0, "star": 1.4, "dawn": .5, **him(.7, 1.3, .15, warm=3.0), "t_fkey": (.6, "#FFCF96"), "t_frim": (2.0, "#6FA8FF")},
    "30c": {**dome(.2, .6), "moon": 1.8, "windows": 1.6, "lamps": .9, **him(.6, 2.2, .15, "#FFC48A"), "t_fkey": (.4, "#FFD2A0"), "t_frim": (1.8, "#6FA8FF")},
}
MIX |= {
    # SH110: star and tree from behind left, snow white with blue-violet shade, no gold on the floor
    "110a": {**dome(.2, .5), "dawn": .15, "star": .5, "tree": .3, "moon": 2.0, "t_ring": (1.5, "#FFF6EC"), "t_houses": (.15, "#FFF6EC"), **him(.6, 2.2, .15, warm=2.0)},
    "110b": {**dome(.15, .8), "dawn": .05, "star": .35, "tree": .2, "moon": 4.0, "t_ring": (1.0, "#FFF6EC"), "t_houses": (.15, "#FFF6EC"), **him(.8, 3.0, .2, warm=2.5)},
    # SH130: his face half a stop up, teal and blue on the edges
    "130a": {**dome(.4, .3), "dawn": .4, "moon": 2.5, **him(.5, 2.2, .15, rc="#5FE8D8"), "t_fkey": (.3, "#FFD2A0"), "t_frim": (1.5, "#9A7BFF")},
    "130b": {**dome(.2, .4), "dawn": .2, "moon": 5.0, **him(.8, 3.0, .2, rc="#5FE8D8"), "t_fkey": (.5, "#FFD2A0"), "t_frim": (2.5, "#9A7BFF")},
    # SH140: the gold of f2940 in the wide pictures too
    "140a": {**dome(.4, .3), "dawn": .4, "moon": 2.5, **him(.0, 1.0, .0, warm=1.5)},
    "140b": {**dome(.2, .4), "dawn": .2, "moon": 5.0, "star": 1.4, **him(.3, 1.6, .0, warm=2.5)},
    # SH150B: the globe lights his nose, the moon comes through the window, the fire goes down
    "150Ba": {"t_window": (.10, "#5C86FF"), "t_room": (.25, "#3FD8D0"), "rim_marmalade": .5, **him(.0, 2.0, .0)},
    "150Bb": {"t_window": (.22, "#5C86FF"), "t_room": (.5, "#3FD8D0"), "rim_marmalade": .3, "key_marmalade": .8, **him(.0, 3.5, .1)},
}
