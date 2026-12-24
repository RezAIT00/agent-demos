"""Whiskerwick on paper: where every building, stall and light stands. Plain Python, works with and without Blender.

    python assets/05/layout05.py          checks the layout, writes footprints.json (for 06) and a map to review/05/map.png

Angles round the square: a = 0 is south (Main Street), positive is east. (x, y) = (r sin a, -r cos a).
A building's origin is the centre of its footprint on the ground; its front is its local -Y; yaw in degrees.
"""
import json
import math
import sys
from pathlib import Path

ROOT = next(p for p in Path(__file__).resolve().parents if (p / "core").is_dir())
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
from core import world as W  # noqa: E402
from lib.fx_front import village_lit_at  # noqa: E402

FACE_X = 4.9                    # shopfronts of Main Street stand at |x| = 4.9 (the street itself ends at 4.0)
RECESS = 1.05                   # the ground floor of a shop stands this much further back: room for the bay window, or for an arcade
FREE_RADIUS = 19.2              # nothing of mine stands inside this circle round the tree
FLAT_RADIUS = 35.0              # agreed with 06: ground exactly 0 inside this circle ...
FLAT_STREET = (-13.5, 13.5, -97.0, -20.0)     # ... and inside this strip

# ---- volumes that stay empty: (name, for whom, x0, x1, y0, y1, z0, z1). tools/measure05.py proves it on the real geometry
CLEAR = [
    ("Main Street corridor", "08: SH010, SH030", -1.5, 1.5, -97.0, -20.0, 0.5, 3.8),
    ("Main Street, both lanes", "09, 10: SH030 (Marmalade x -2.1, Bramble with the tower)", -2.75, 2.75, -90.0, -20.0, 0.03, 4.4),
    ("flight and drift of SH110", "06, 09, 10", 5.0, 10.0, -21.0, -5.0, 0.12, 5.5),
]

# ------------------------------------------------------------------ colours
# One clean colour per facade (colour round, 22 Dec). Strong, because the street light is gold and eats blue and green: judged at SH010 f318, not here.
CANDY = dict(raspberry="#E8307E", teal="#0C96B2", plum="#8654EA",                                                         # strong
             mint="#7AE8C6", powder="#8CC0FF", pistachio="#C4EC7C", butter="#FFDE7C", lilac="#BBA2F6", ice="#B6D8FF", sky="#57A2F4",       # light and soft
             coral="#FF826C", mustard="#F9B428", apricot="#FFAF8E")                                                                         # warm
# of four neighbours one strong, two light, one warm (00, 22 Dec): one tone of grey for every wall is as loud as one colour
TONE = dict(sky="#BFE0FF", raspberry="#FFA6CC", teal="#ABE6F8", plum="#D0B6FA", mint="#2FA38C", powder="#4279DC", pistachio="#6FA544", butter="#FFBE52", lilac="#7E5CCB", ice="#6AA3EE", coral="#FFF3DE", mustard="#FFF3DE", apricot="#2FA3B4", cream="#FFF3DE")   # shutters: the wall again, lighter or darker
TRIM = dict(cream="#FFF3DE", white="#E8F1FF", navy="#2B4FA6", berry="#C8286E", pine="#138068", wood="#4A2F22")          # beams, posts, brackets, barge boards, undersides of the roofs
WALL = dict(CANDY, cream="#EBD8B4", rose="#CF8F86", sage="#96AB87", milk="#E9E2D0", terracotta="#BC6F50", dusk="#93A6BC", haze="#74839E", fir="#6C8579", pine="#5F9C9C")
WOOD = dict(dark="#3E2A20", brown="#5B3B28", red="#6E3426", honey="#8A5D38")
ROOF = dict(russet="#C8483C", slate="#3C86F5", plum="#9450EE", moss="#2FB070", brick="#F04C38", teal="#10B8B4", berry="#E42A72", orange="#FF8630", honey="#FFB83C")          # under the icing: the second colour of a house, seen from the lake and from above. Few blue ones: the night is blue
BOARDS = dict(shop_sweets="#0FA3B8", shop_teahouse="#7FD8F2", shop_sleighs="#FFC94A", shop_inn="#39B9A6")          # painted boards in the gables at the open ends of Main Street
PAINT = dict(red="#EE2B50", green="#118562", blue="#2C62C8", ochre="#FFBE2C", teal="#0A7C90", berry="#E0307F", cream="#FFEFCF", violet="#7746BE", mint="#52D0A2", coral="#FA6A54", white="#F1F5FF", powder="#5CA8F2")
# house: (wall, trim, accent, roof). The accent paints door and shopfront and ties the bows; shutters take TONE; the rest is cream or white: two colours to a house. A door in a cool tone of the wall leaves the accent to bows and bulbs (WARM). Behind Marmalade's orange head stand
# cool colours only, down to the door: wool, clocks, toys, sweets (SH030), teahouse, back_02, back_03 (SH040), ring1_04-06, 09-11, ring2_03, 07, 09, 10, hill_08, 09 (SH120). Computed from cameras and head.
LOOK = dict(
    shop_teahouse=("powder", "white", "blue", "plum"), shop_boots=("coral", "cream", "teal", "teal"), shop_postoffice=("raspberry", "cream", "blue", "plum"), shop_cheese=("pistachio", "white", "red", "brick"),
    shop_books=("teal", "cream", "berry", "berry"), shop_wool=("mint", "white", "teal", "plum"), shop_clocks=("powder", "white", "blue", "teal"), shop_toys=("lilac", "white", "violet", "slate"), shop_sweets=("sky", "white", "blue", "plum"),
    shop_sleighs=("plum", "cream", "green", "honey"), shop_candles=("mint", "white", "red", "berry"), shop_fish=("butter", "white", "teal", "teal"), shop_hats=("powder", "white", "berry", "orange"), shop_music=("plum", "cream", "teal", "teal"),
    shop_pies=("butter", "white", "red", "berry"), shop_lanterns=("coral", "cream", "blue", "teal"), shop_skates=("powder", "white", "berry", "brick"), shop_wreaths=("mint", "white", "red", "plum"), shop_inn=("lilac", "cream", "ochre", "orange"),
    ring1_01=("butter", "white", "teal", "brick"), ring1_02=("coral", "cream", "blue", "teal"), ring1_03=("raspberry", "cream", "teal", "plum"), ring1_04=("powder", "white", "blue", "plum"), ring1_05=("mint", "white", "teal", "slate"),
    ring1_06=("teal", "cream", "teal", "plum"), ring1_12=("raspberry", "cream", "teal", "teal"), ring1_11=("powder", "white", "blue", "teal"), ring1_10=("mint", "white", "teal", "plum"), ring1_09=("lilac", "white", "violet", "teal"),
    ring1_08=("raspberry", "cream", "green", "honey"), ring1_07=("butter", "white", "red", "teal"),
    ring2_01=("powder", "white", "berry", "berry"), ring2_02=("mint", "white", "red", "orange"), ring2_03=("plum", "cream", "violet", "teal"), ring2_04=("mustard", "cream", "green", "berry"), ring2_05=("lilac", "white", "berry", "teal"),
    ring2_06=("powder", "white", "red", "brick"), ring2_07=("teal", "cream", "teal", "plum"), ring2_08=("pistachio", "white", "berry", "plum"), ring2_09=("ice", "white", "blue", "teal"), ring2_10=("mint", "cream", "teal", "slate"),
    back_01=("apricot", "cream", "teal", "berry"), back_02=("powder", "white", "blue", "teal"), back_03=("teal", "cream", "teal", "plum"), back_04=("raspberry", "cream", "blue", "teal"),
    back_05=("pistachio", "white", "red", "berry"), back_06=("ice", "white", "teal", "brick"), back_07=("coral", "cream", "blue", "teal"), back_08=("mint", "white", "ochre", "berry"),
    hill_01=("raspberry", "cream", "ochre", "honey"), hill_02=("mint", "white", "red", "brick"), hill_03=("mustard", "cream", "blue", "plum"), hill_04=("powder", "white", "red", "brick"), hill_05=("lilac", "cream", "ochre", "orange"),
    hill_06=("coral", "cream", "teal", "teal"), hill_07=("teal", "cream", "berry", "berry"), hill_08=("plum", "cream", "violet", "teal"), hill_09=("powder", "white", "blue", "plum"), hill_10=("butter", "cream", "green", "berry"),
    bakery=("teal", "white", "berry", "russet"))
GLOWS = dict(red="#FF3040", gold="#FFBE40", green="#3CE070", teal="#2CE0D0", blue="#3F98FF", pink="#FF5CC0", violet="#9A66FF", white="#FFE6C0")
WARM = dict(sky="berry", teal="berry", powder="berry", mint="red", ice="red", lilac="ochre", plum="ochre", raspberry="ochre", coral="ochre", pistachio="berry", butter="red", mustard="red", apricot="berry")      # bows where the door is cool
STRING = dict(red="red", berry="pink", violet="violet", blue="blue", teal="teal", green="green", ochre="gold", coral="red", mint="teal")       # bulbs in the accent of the house, some in the colour of the door, some white


def blend(a, b, k):
    """Between two colours "#RRGGBB": k = 0 is a, 1 is b."""
    return "#" + "".join(f"{round(int(a[i:i + 2], 16) * (1 - k) + int(b[i:i + 2], 16) * k):02X}" for i in (1, 3, 5))


def dress(s):
    """Colours of LOOK onto a building: wallc the plaster (down the street a little lighter and bluer, so that tree and star stay the goal of the eye), shut the shutters, paper the wallpaper of the shop window."""
    s["wall"], s["trim"], s["paint"], s["roof"] = LOOK[s["id"]]
    far = min(max((s["y"] + 62.0) / 32.0, 0.0), 1.0) * 0.30 if s["id"].startswith("shop") and s["wall"] != "sky" else 0.0
    c = WALL[s["wall"]]
    s["wallc"], s["shut"] = blend(c, "#C4DCFF", far), blend(TONE[s["wall"]], "#C4DCFF", far * 0.5)
    k = 0.45 if s["wall"] in ("raspberry", "teal", "plum", "coral", "mustard", "sky") else 0.10
    s["bow"] = s["paint"] if s["paint"] in ("red", "berry", "ochre", "coral") else WARM[s["wall"]]
    s["paper"] = (blend(c, "#FFFFFF", k), blend(c, "#FFFFFF", 0.78))
    return s


def polar(a, r):
    a = math.radians(a)
    return r * math.sin(a), -r * math.cos(a)


def lit_at(x, y, jitter=0.0):
    """The one front of the film (lib/fx_front.py) plus a little chance, so that windows pop on one by one. One value per window or bulb."""
    return min(0.995, max(0.001, village_lit_at(x, y) + jitter))


# ------------------------------------------------------------------ Main Street, south to north
# (name, y0, y1, design, wall, roof colour, paint, options). Lamps stand at y = -88, -82 ... -28; on the west side they fall into the gaps
# between the four hero shops, so that SH030 sees: shop, lamp, shop, lamp.
WEST = [
    ("teahouse", -93.6, -87.0, "cross", "milk", "brick", "teal", dict(floors=2, emblem="teapot")),
    ("boots", -86.3, -81.1, "gable", "terracotta", "slate", "ochre", dict(floors=3, emblem="boot")),
    ("postoffice", -80.6, -73.5, "hip", "mustard", "plum", "red", dict(floors=2, emblem="letter")),
    ("cheese", -72.9, -67.3, "gambrel", "cream", "russet", "green", dict(floors=2, emblem="cheese")),
    ("books", -66.8, -58.5, "cross", "dusk", "brick", "berry", dict(floors=3, emblem="book")),
    ("wool", -57.8, -52.35, "gable", "plum", "slate", "cream", dict(floors=2, emblem="yarn")),
    ("clocks", -51.65, -46.35, "halfhip", "haze", "russet", "ochre", dict(floors=3, emblem="clock")),
    ("toys", -45.65, -40.35, "gable", "fir", "plum", "blue", dict(floors=2, emblem="horse")),
    ("sweets", -39.65, -34.35, "cross", "dusk", "brick", "red", dict(floors=2, emblem="candy")),
]
EAST = [
    ("sleighs", -93.6, -86.4, "gambrel", "terracotta", "slate", "green", dict(floors=2, emblem="bell")),
    ("candles", -85.8, -80.5, "gable", "cream", "moss", "berry", dict(floors=3, emblem="candle")),
    ("fish", -80.0, -72.9, "cross", "dusk", "russet", "cream", dict(floors=2, emblem="fish")),
    ("hats", -72.3, -67.1, "halfhip", "rose", "slate", "violet", dict(floors=3, emblem="hat")),
    ("music", -66.6, -61.2, "gable", "sage", "brick", "red", dict(floors=2, emblem="note")),
    ("pies", -60.7, -53.1, "hip", "milk", "plum", "teal", dict(floors=2, emblem="pie")),
    ("lanterns", -52.5, -47.1, "gable", "mustard", "russet", "blue", dict(floors=3, emblem="star")),
    ("skates", -46.6, -39.5, "cross", "plum", "slate", "ochre", dict(floors=2, emblem="skate")),
    ("wreaths", -38.9, -33.5, "gambrel", "sage", "brick", "red", dict(floors=2, emblem="wreath")),
    ("inn", -32.8, -25.9, "turret", "cream", "russet", "green", dict(floors=3, emblem="mug")),
]


def _shops():
    out = []
    for side, rows in ((-1, WEST), (1, EAST)):
        for i, (name, y0, y1, design, wall, roof, paint, opt) in enumerate(rows):
            d = 6.4 + 0.5 * ((i * 37) % 3 - 1)
            w = y1 - y0
            out.append(dict(id=f"shop_{name}", kind="shop", shop=name, x=side * (FACE_X + d / 2), y=(y0 + y1) / 2, yaw=90.0 if side < 0 else -90.0, w=w, d=d, design=design,
                            wall=wall, roof=roof, paint=paint, seed=300 + 20 * (side > 0) + i, **opt))
    return out


SHOPS = [dress(s) for s in _shops()]
EMBLEMS = sorted({s["emblem"] for s in SHOPS})

# ------------------------------------------------------------------ the village: (design, a, r, dyaw, w, d, floors, wall, roof, paint)
RING1 = [
    ("cottage", -53, 31.2, 6, 8.2, 6.4, 1, "rose", "slate", "green"), ("tall", -73, 30.0, -4, 6.2, 6.6, 3, "cream", "russet", "blue"), ("cross", -95, 31.0, 5, 8.4, 6.6, 2, "sage", "brick", "red"),
    ("round", -121, 32.6, 0, 7.0, 7.0, 1, "mustard", "plum", "teal"), ("halfhip", -142, 30.6, -7, 7.6, 6.4, 2, "milk", "slate", "berry"), ("turret", -162, 31.6, 3, 7.4, 6.4, 2, "terracotta", "moss", "cream"),
    ("turret", 43, 31.0, -5, 7.4, 6.4, 2, "dusk", "russet", "ochre"), ("cottage", 64, 30.8, 5, 8.0, 6.2, 1, "mustard", "slate", "red"), ("gable", 86, 30.2, -4, 6.6, 6.8, 3, "rose", "plum", "green"),
    ("hip", 108, 31.6, 7, 8.2, 6.8, 2, "cream", "brick", "teal"), ("gambrel", 133, 30.6, -5, 7.2, 6.6, 2, "sage", "slate", "berry"), ("tall", 158, 31.4, 4, 6.2, 6.6, 3, "milk", "russet", "blue"),
]
RING2 = [
    ("tall", -62, 45.5, 5, 6.4, 6.4, 3, "mustard", "brick", "green"), ("cottage", -85, 46.5, -8, 8.0, 6.2, 1, "milk", "plum", "blue"), ("gambrel", -109, 47.0, 4, 7.4, 6.6, 2, "rose", "russet", "ochre"),
    ("cross", -133, 46.0, -5, 8.2, 6.4, 2, "cream", "slate", "red"), ("cottage", -154, 45.0, 9, 7.6, 6.0, 1, "dusk", "brick", "cream"),
    ("halfhip", 54, 46.0, -6, 7.6, 6.4, 2, "sage", "brick", "berry"), ("round", 76, 46.0, 0, 7.0, 7.0, 1, "cream", "russet", "red"), ("tall", 97, 46.5, 6, 6.4, 6.4, 3, "terracotta", "slate", "teal"),
    ("cross", 121, 47.0, -4, 8.2, 6.4, 2, "mustard", "plum", "green"), ("cottage", 146, 45.5, 5, 7.6, 6.4, 1, "rose", "moss", "blue"),            # low: the sleigh of SH130 dips to 10 m right above it
]
# behind the shops and on the lower slopes: (design, x, y, yaw, w, d, floors, wall, roof, paint)
BACK = [
    ("tall", -20.5, -87.0, 78, 6.2, 6.2, 3, "sage", "russet", "red"), ("cottage", -22.5, -74.5, 100, 7.8, 6.2, 1, "cream", "slate", "blue"), ("halfhip", -20.8, -61.0, 84, 7.4, 6.4, 2, "terracotta", "moss", "cream"),
    ("cross", -22.0, -46.5, 96, 8.0, 6.4, 2, "milk", "plum", "teal"),
    ("cottage", 20.8, -85.0, -84, 7.8, 6.2, 1, "mustard", "brick", "green"), ("gambrel", 22.4, -71.5, -98, 7.2, 6.4, 2, "dusk", "russet", "ochre"), ("round", 21.2, -58.0, -90, 6.8, 6.8, 1, "rose", "slate", "blue"),
    ("tall", 21.6, -44.0, -80, 6.2, 6.4, 3, "cream", "plum", "red"),
]
HILLS = [
    ("cottage", -39.0, -57.0, 70, 7.6, 6.0, 1, "rose", "brick", "cream"), ("hip", -41.0, -76.0, 95, 7.4, 6.2, 2, "cream", "slate", "green"), ("gable", -58.5, -30.0, 62, 6.4, 6.4, 2, "mustard", "russet", "teal"),
    ("cottage", -66.0, -12.0, 80, 8.0, 6.2, 1, "milk", "slate", "red"), ("tall", -62.5, 8.0, 108, 6.2, 6.2, 3, "sage", "plum", "ochre"),
    ("round", 40.0, -52.0, -72, 6.8, 6.8, 1, "cream", "moss", "red"), ("gable", 42.0, -73.0, -100, 6.6, 6.4, 2, "sage", "russet", "blue"), ("halfhip", 59.0, -27.0, -64, 7.4, 6.4, 2, "rose", "slate", "cream"),
    ("cottage", 66.5, -8.0, -84, 8.0, 6.2, 1, "dusk", "brick", "green"), ("cross", 61.0, 13.0, -112, 8.0, 6.4, 2, "terracotta", "plum", "teal"),
]


def _houses():
    out = []
    for ring, rows in (("ring1", RING1), ("ring2", RING2)):
        for i, (design, a, r, dyaw, w, d, fl, wall, roof, paint) in enumerate(rows):
            x, y = polar(a, r)
            # facing the tree: local -Y points to the centre
            out.append(dict(id=f"{ring}_{i + 1:02d}", kind="house", x=x, y=y, yaw=math.degrees(W.yaw_to((x, y), (0, 0))) + dyaw, w=w, d=d, design=design, floors=fl, wall=wall, roof=roof, paint=paint,
                            seed=100 + 40 * (ring == "ring2") + i))
    for ring, rows in (("back", BACK), ("hill", HILLS)):
        for i, (design, x, y, yaw, w, d, fl, wall, roof, paint) in enumerate(rows):
            out.append(dict(id=f"{ring}_{i + 1:02d}", kind="house", x=x, y=y, yaw=float(yaw), w=w, d=d, design=design, floors=fl, wall=wall, roof=roof, paint=paint, seed=200 + 40 * (ring == "hill") + i))
    return out


HOUSES = [dress(s) for s in _houses()]

# ------------------------------------------------------------------ the four landmarks
# The bakery ridge is square to the line from the seat to the tree, so two who sit on it look straight at the star. The big gable window looks down Main Street
# towards whoever comes up it.
SEAT = W.BAKERY_SEAT
BAKERY = dict(id="bakery", kind="landmark", x=W.BAKERY[0], y=W.BAKERY[1], yaw=0.0, w=9.4, d=7.0)
_v = (-W.BAKERY[0], -W.BAKERY[1])
_n = math.hypot(*_v)
TO_TREE = (_v[0] / _n, _v[1] / _n)                            # unit vector from the seat to the tree: (0.406, 0.914)
ALONG = (TO_TREE[1], -TO_TREE[0])                             # along the ridge, towards Main Street: (0.914, -0.406)
BAKERY["yaw"] = math.degrees(math.atan2(-TO_TREE[0], TO_TREE[1])) + 180.0     # local -Y (front with the door) looks at the tree and the square
SEATS = {"marmalade": 0.0, "pip": -0.42}                       # metres along ALONG from the seat point: Pip sits on the west side, as in lib/stage.py ridge()


def seat_point(who):
    k = SEATS[who]
    return (SEAT[0] + ALONG[0] * k, SEAT[1] + ALONG[1] * k, SEAT[2])


TOWER = dict(id="clocktower", kind="landmark", x=0.0, y=34.0, yaw=0.0, w=5.6, d=5.6)
GATE = dict(id="gate", kind="landmark", x=0.0, y=-95.0, yaw=0.0, w=11.6, d=2.0)

# ------------------------------------------------------------------ round the square
BANDSTAND = dict(x=-18.6, y=12.2, r=2.7, floor=0.52)
STALLS = [(-64, 21.0, "chestnuts", "red"), (-86, 21.2, "toys", "green"), (62, 21.1, "gingerbread", "berry"), (84, 21.2, "candles", "blue"), (120, 21.0, "mulled", "red")]
BENCHES = [(-46, 20.3), (-102, 20.6), (-146, 20.4), (36, 20.5), (102, 20.6), (141, 20.3), (160, 20.6)]


# street scenes of SH010 (asked for by 10): what, x, y, yaw it faces
STREET = dict(snowman=(-3.4, -91.0, 90.0), stall=(-4.2, -49.0, 90.0), bench=(-4.35, -59.0, 90.0))


# ------------------------------------------------------------------ places for 08's lamps
def open_sides(s):
    """Which of the sides "R" (local +x) and "L" of a shop nobody has built against: these get windows."""
    a, out = math.radians(s["yaw"]), ""
    for face, k in (("R", 1), ("L", -1)):
        px, py = s["x"] + k * (s["w"] / 2 + 1.2) * math.cos(a), s["y"] + k * (s["w"] / 2 + 1.2) * math.sin(a)
        if not any(t is not s and abs(t["y"] - py) < t["w"] / 2 and abs(t["x"] - px) < t["d"] / 2 for t in SHOPS):
            out += face
    return out


def light_places():
    """name -> dict(pos, energy (W, a first guess for a point or area light), color, size, lit_at, note)"""
    L = {}

    def add(name, pos, energy, color="#FFB45A", size=0.6, note=""):
        L[name] = dict(pos=tuple(round(v, 3) for v in pos), energy=energy, color=color, size=size, lit_at=round(lit_at(pos[0], pos[1]), 4), note=note)
    for s in SHOPS:
        side = 1 if s["x"] < 0 else -1
        add(f"LGT_{s['id']}", (s["x"] + side * (s["d"] / 2 + 0.7), s["y"], 1.55), 45, "#FFE2BC", size=1.6, note="spill of the shop window on the pavement")
    for i, y in enumerate((-86, -72, -58, -44, -30)):
        add(f"LGT_strings_{i + 1}", (0, y, 5.2), 120, "#FFDDAE", 4.0, "soft glow from the lantern strings")
    for i, (a, r) in enumerate(((-53, 25.6), (-84, 25.4), (-121, 26.6), (-152, 25.8), (43, 25.6), (75, 25.4), (108, 26.0), (146, 25.8))):
        add(f"LGT_square_{i + 1}", (*polar(a, r), 2.6), 90, "#FFD49A", size=2.2, note="windows round the square")
    for i, (a, r, what, _) in enumerate(STALLS):
        add(f"LGT_stall_{what}", (*polar(a, r - 0.2), 1.9), 25, size=0.4, note="lantern under the awning")
    add("LGT_bandstand", (BANDSTAND["x"], BANDSTAND["y"], 2.9), 40, "#FFC476", 0.5, "under the roof of the bandstand")
    c = (W.BAKERY[0] + ALONG[0] * 5.5, W.BAKERY[1] + ALONG[1] * 5.5, 1.7)
    add("LGT_bakery_window", c, 110, "#FFA84C", 2.4, "the biggest window of the village, looks down Main Street")
    c = (W.BAKERY[0] + TO_TREE[0] * 4.4, W.BAKERY[1] + TO_TREE[1] * 4.4, 1.8)
    add("LGT_bakery_door", c, 50, size=0.8, note="door towards the square")
    add("LGT_clockface", (0, 30.4, 11.0), 60, "#FFD79A", 1.6, "in front of the south dial")
    for s in (-1, 1):
        add(f"LGT_gate_{'west' if s < 0 else 'east'}", (s * 4.92, -96.2, 3.3), 30, size=0.25, note="lantern on the gate post")
    add("LGT_gate_sign", (0, -96.3, 8.2), 14, size=0.5, note="small light on the south side of the sign, so that it can be read from the lake")
    for h in HOUSES:
        if h["id"].startswith(("back", "hill")) and h["id"][-1] in "1357":
            f = math.radians(h["yaw"])
            p = (h["x"] + math.sin(f) * (h["d"] / 2 + 1.0), h["y"] - math.cos(f) * (h["d"] / 2 + 1.0))
            add(f"LGT_{h['id']}", (*p, W.ground_z(*p) + 1.8), 40, size=1.2, note="house on the slope")
    return L


# ------------------------------------------------------------------ checks
def corners(b, grow=0.0):
    c, s = math.cos(math.radians(b["yaw"])), math.sin(math.radians(b["yaw"]))
    hw, hd = b["w"] / 2 + grow, b["d"] / 2 + grow
    return [(b["x"] + c * u - s * v, b["y"] + s * u + c * v) for u, v in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))]


def overlap(a, b, grow=0.0):
    """Separating axis test of two footprints; returns the gap in metres (negative: overlap)."""
    A, B, best = corners(a, grow), corners(b, grow), -1e9
    for P in (A, B):
        for i in range(2):
            ex, ey = P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]
            n = math.hypot(ex, ey)
            nx, ny = ey / n, -ex / n
            pa, pb = [x * nx + y * ny for x, y in A], [x * nx + y * ny for x, y in B]
            best = max(best, min(pb) - max(pa), min(pa) - max(pb))
    return best


def all_buildings():
    return SHOPS + HOUSES + [BAKERY, TOWER, GATE]


def check():
    bad = []
    bs = all_buildings()
    for i, a in enumerate(bs):
        for b in bs[i + 1:]:
            if math.hypot(a["x"] - b["x"], a["y"] - b["y"]) > 16:
                continue
            g = overlap(a, b)
            if g < 0.35:
                bad.append(f"{a['id']} and {b['id']}: gap {g:.2f} m")
        cs = corners(a, 0.5)
        if a["id"] != "gate":
            if any(-95 < y < -21 and abs(x) < 4.35 for x, y in cs):
                bad.append(f"{a['id']} stands in Main Street")
            if min(math.hypot(x, y) for x, y in cs) < 23.0:
                bad.append(f"{a['id']} stands in the square")
        for x, y in cs:
            rr = math.hypot(x / W.RAIL_AXES[0], (y + 60) / W.RAIL_AXES[1])
            if (1 - rr) * 122 < 7:
                bad.append(f"{a['id']} is {(1 - rr) * 122:.1f} m from the railway")
                break
            if math.hypot(x, y + 135) < W.LAKE_RADIUS + 5:
                bad.append(f"{a['id']} is too close to the lake")
                break
    for lm in W.lamp_positions():
        for a in bs:
            c = dict(x=lm.x, y=lm.y, yaw=0, w=0.5, d=0.5)
            if overlap(a, c) < 0.6 and a["id"] != "gate":
                bad.append(f"{lm.id} touches {a['id']}")
    return bad


def write_footprints():
    out = dict(about="Buildings of 05 for 06. x, y: centre; yaw in degrees; w across the front, d deep, in metres (without roof overhang, add 0.7). Keep trees and drifts outside. Heights come from ground_z.",
               flat_z0=dict(circle_radius=FLAT_RADIUS, street=dict(x=list(FLAT_STREET[:2]), y=list(FLAT_STREET[2:]))),
               buildings=[{k: (round(b[k], 3) if isinstance(b[k], float) else b[k]) for k in ("id", "kind", "x", "y", "yaw", "w", "d")} for b in all_buildings()],
               bandstand=BANDSTAND)
    p = ROOT / "assets" / "05" / "footprints.json"
    p.write_text(json.dumps(out, indent=1), "utf-8")
    return p


def draw(path):
    from PIL import Image, ImageDraw
    S, x0, y0, x1, y1 = 9, -90, -105, 90, 62
    im = Image.new("RGB", ((x1 - x0) * S, (y1 - y0) * S), "#22305A")
    d = ImageDraw.Draw(im)
    P = lambda x, y: ((x - x0) * S, (y1 - y) * S)
    circ = lambda x, y, r, **k: d.ellipse([*P(x - r, y + r), *P(x + r, y - r)], **k)
    circ(0, 0, FLAT_RADIUS, fill="#33447A")
    d.rectangle([*P(-13, -20), *P(13, -97)], fill="#33447A")
    circ(0, 0, 22, fill="#8D93A8")
    d.rectangle([*P(-4, -21), *P(4, -95)], fill="#8D93A8")
    circ(0, 0, FREE_RADIUS, outline="#FFFFFF")
    circ(0, 0, 9, outline="#38E0C0")
    circ(0, 0, 8, fill="#2C5A40")
    d.rectangle([*P(-1.5, -21), *P(1.5, -95)], outline="#FFFFFF")
    for b in all_buildings():
        d.polygon([P(*c) for c in corners(b)], fill=WALL.get(b.get("wall"), "#D8A648"), outline="#000000")
        f = math.radians(b["yaw"])
        d.line([P(b["x"], b["y"]), P(b["x"] + math.sin(f) * b["d"] / 2, b["y"] - math.cos(f) * b["d"] / 2)], fill="#A00000", width=3)
        d.text(P(b["x"] - 2.6, b["y"] + 0.8), b["id"].replace("shop_", "") + "\n" + b.get("design", ""), fill="#000000")
    circ(BANDSTAND["x"], BANDSTAND["y"], BANDSTAND["r"], fill="#7A5236")
    for a, r, *_ in STALLS:
        circ(*polar(a, r), 1.3, fill="#C2383A")
    for a, r in BENCHES:
        circ(*polar(a, r), 0.8, fill="#7A5236")
    for lm in W.lamp_positions():
        circ(lm.x, lm.y, 0.3, fill="#FFD36B")
    for L in light_places().values():
        circ(L["pos"][0], L["pos"][1], 0.35, fill="#FF7A00")
    q = W.snowdrift()
    circ(q[0], q[1], 1.2, outline="#FFFFFF")
    for k in range(0, 760, 6):
        circ(*W.rail_at(k)[:2], 0.8, fill="#101010")
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    im.save(path)


if __name__ == "__main__":
    for t in check():
        print("PROBLEM", t)
    print(write_footprints())
    draw(ROOT / "review" / "05" / "map.png")
    print(f"{len(SHOPS)} shops, {len(HOUSES)} houses; bakery yaw {BAKERY['yaw']:.2f}; seats {seat_point('marmalade')} {seat_point('pip')}; {len(light_places())} light places")
