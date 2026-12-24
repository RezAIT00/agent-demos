"""08. Mixes for the first look over the valley, SH010 f85-245, on top of trial_valley.py."""
HUE = {"rose": "#FF5CA8", "teal": "#2CE0D0", "gold": "#FFB04A", "blue": "#4F8CFF"}


def v(pool, glow=(0, "#FFF2E4"), front=(0, "#FFE0B8"), rim=(0, "#B8D0FF"), mir=(0, 0, 0), sky=0.0, light=.4, **kw):
    """pool: level of the coloured lamps at the houses; mir: teal, violet, rose of the aurora in the ice; sky: saturated blue in place of the dome (light: what is left of it)"""
    o = {f"t_vpool_{h}": (pool * (1.0 if h != "gold" else 1.5), c) for h, c in HUE.items()}
    o |= {"t_vglow": glow, "t_vfront": front, "t_moonrim": rim}
    o |= {f"t_mirror_{h}": (m, c) for h, m, c in zip(("teal", "violet", "rose"), mir, ("#2CE8C8", "#8A5CFF", "#FF6FB8"))}
    o |= {f"t_sky_{q}": (sky * k, c) for q, k, c in (("top", .21, "#4A6CFF"), ("north", .04, "#3FD8D0"), ("east", .08, "#4A84FF"), ("south", .09, "#4A6CFF"), ("west", .10, "#7A62FF"))}
    return {**o, "_skylight": light, **kw}


MIX = {
    "0": {},
    "a": v(.5, (.25, "#FFF2E4"), (.5, "#FFE0B8"), (.8, "#C8DAFF"), (.5, .5, .3), .3, .6),
    "b": v(1.0, (.5, "#FFF2E4"), (.9, "#FFE0B8"), (1.6, "#C8DAFF"), (1.2, 1.2, .8), .4, .35, windows=1.5),
    "c": v(1.8, (.8, "#FFEBD4"), (1.4, "#FFDCAE"), (2.6, "#D8E4FF"), (2.5, 2.5, 1.6), .5, .2, windows=2.0),
    # 21:25, after weighing the layers: the grey dome gives half of all light, the pools a hundredth
    "d": v(5.0, (1.2, "#FFF6EC"), (1.0, "#FFE0B8"), (3.0, "#DCE8FF"), (2, 2, 1.3), .30, .15, moon=1.5, windows=2.0),
    "e": v(9.0, (2.2, "#FFF6EC"), (1.6, "#FFE6CA"), (5.0, "#DCE8FF"), (4, 4, 2.6), .20, .08, moon=2.0, windows=3.0),
    "f": v(14.0, (3.0, "#FFF2E4"), (2.2, "#FFE6CA"), (7.0, "#E6EEFF"), (7, 7, 4.5), .30, .05, moon=1.0, windows=4.0),
    # 21:27: no light on the fronts, it makes pastel of the painted walls (a to c). Pools, white light from above, a cooler shade
    "g": v(5.0, (.35, "#FFF6EC"), (.04, "#FFE0B8"), (1.5, "#DCE8FF"), (1.5, 1.5, 1.0), .30, .30, moon=2.0, windows=2.0),
    "h": v(9.0, (.6, "#FFF6EC"), (.08, "#FFE0B8"), (2.5, "#DCE8FF"), (2.5, 2.5, 1.8), .35, .15, moon=3.0, windows=4.0),
    "i": v(16.0, (.9, "#FFF6EC"), (0, "#FFE0B8"), (2.5, "#DCE8FF"), (4, 4, 3), .25, .08, moon=4.0, windows=6.0),
    "j": v(16.0, (.35, "#FFF6EC"), (0, "#FFE0B8"), (1.5, "#E6EEFF"), (4, 4, 3), .20, .15, moon=6.0, windows=6.0),
}


def aur(light, moon, top, north, east, south, west):
    """The slopes catch the aurora: (level, colour) from five sides"""
    o = v(3.0, (.5, "#FFF6EC"), (0, "#FFE0B8"), (1.2, "#DCE8FF"), (.3, .3, .2), 0.0, light, moon=moon, windows=2.0)
    return {**o, **{f"t_sky_{q}": x for q, x in zip(("top", "north", "east", "south", "west"), (top, north, east, south, west))}}


TEAL, ROSE, VIOLET, BLUE = "#2CE0C0", "#FF6FC0", "#8A5CFF", "#4A6CFF"
MIX |= {
    "k": aur(.12, 2.0, (.05, BLUE), (.10, VIOLET), (.10, ROSE), (.02, VIOLET), (.10, TEAL)),
    "l": aur(.06, 1.5, (.05, VIOLET), (.18, VIOLET), (.20, ROSE), (.03, VIOLET), (.18, TEAL)),
    "m": aur(.04, .8, (.09, VIOLET), (.25, "#B060FF"), (.32, ROSE), (.05, VIOLET), (.28, TEAL)),
}
