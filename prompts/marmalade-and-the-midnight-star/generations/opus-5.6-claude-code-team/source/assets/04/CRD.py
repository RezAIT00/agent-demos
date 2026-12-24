"""The villagers CRD_01 to CRD_24: seven species, seven ways to be dressed, no two alike. python tools/build.py "CRD_*" --quality mid

One table (WHO) says who somebody is; the functions below know how a species and a garment are made. Head measures are in head heights K, body measures in
body heights h. Height, fur and coat colour come from core/registry.py, because the stand-ins and 10's choreography use them too."""
import math

import numpy as np

import critter as c
import critter_geo as g
import wardrobe as w
from core import registry
from critter_geo import A, smoothstep, unit

LIGHT = "#FBF6EE"
CREAM, RED, NAVY, PINE, GOLD, PLUM, BROWN, CHAR, PINK = "#EFE4CC", "#B3342E", "#26375E", "#2F6B4C", "#D9A13A", "#6A3F5A", "#5A3A26", "#2E2B30", "#F49AAA"
# the candy box (contract section 7, the colour round of 22 Dec): no beige, no olive, no brown coat. Warm light eats blue and mint, so they are stronger here than they look in the film
SNOW, RASP, CORAL, SUN, MINT, TEAL, SKY, BLUE, GRAPE, ROSE, INK = "#FBFAF8", "#D4186A", "#FF6A55", "#FFB81F", "#1FD8D4", "#0A9CA6", "#58AEFA", "#2468E8", "#8436C8", "#FF6FA8", "#2E2C66"

# ---- proportions: grown-up and child. ex, er, hw, hd, ear, ear_x, hat are in head heights
BODY = {
    "cat": (dict(legs=0.245, head=0.320, neck=0.022, shoulder=0.094, hip=0.060, arm=0.330, arm_drop=54, hand=0.105, foot=0.165, ankle=0.050, tail=0.78, tail_lift=2, tail_curl=17),
            dict(legs=0.180, head=0.420, neck=0.012, shoulder=0.098, hip=0.064, arm=0.280, arm_drop=50, hand=0.118, foot=0.170, ankle=0.052, tail=0.70, tail_lift=8, tail_curl=19),
            (0.108, 0.116, 0.098, 0.056), dict(ex=0.232, er=0.182, hw=0.56, hd=0.47, eye_h=0.50, ear=0.42, ear_x=0.34, spread=20)),
    "rabbit": (dict(legs=0.245, head=0.300, neck=0.020, shoulder=0.088, hip=0.070, arm=0.325, arm_drop=52, hand=0.102, foot=0.240, ankle=0.050, tail=0.09),
               dict(legs=0.190, head=0.390, neck=0.012, shoulder=0.092, hip=0.070, arm=0.285, arm_drop=50, hand=0.115, foot=0.235, ankle=0.050, tail=0.09),
               (0.118, 0.124, 0.094, 0.054), dict(ex=0.215, er=0.172, hw=0.45, hd=0.42, eye_h=0.52, ear=1.30, ear_x=0.18, spread=10)),
    "mouse": (dict(legs=0.175, head=0.420, neck=0.012, shoulder=0.092, hip=0.064, arm=0.290, arm_drop=52, hand=0.120, foot=0.180, ankle=0.050, tail=0.90, tail_lift=-4, tail_curl=15),
              dict(legs=0.155, head=0.470, neck=0.010, shoulder=0.092, hip=0.064, arm=0.260, arm_drop=52, hand=0.122, foot=0.180, ankle=0.050, tail=0.85, tail_lift=-4, tail_curl=15),
              (0.122, 0.130, 0.098, 0.062), dict(ex=0.220, er=0.178, hw=0.50, hd=0.45, eye_h=0.46, ear=0.62, ear_x=0.40, spread=50)),
    "fox": (dict(legs=0.340, head=0.232, neck=0.050, shoulder=0.088, hip=0.052, arm=0.340, arm_drop=57, hand=0.092, foot=0.170, ankle=0.048, tail=0.74, tail_lift=-26, tail_curl=17),
            dict(legs=0.225, head=0.345, neck=0.020, shoulder=0.090, hip=0.058, arm=0.300, arm_drop=54, hand=0.108, foot=0.175, ankle=0.050, tail=0.74, tail_lift=-18, tail_curl=18),
            (0.076, 0.074, 0.080, 0.050), dict(ex=0.215, er=0.150, hw=0.48, hd=0.46, eye_h=0.53, ear=0.72, ear_x=0.30, spread=19)),
    "bear": (dict(legs=0.200, head=0.245, neck=0.012, shoulder=0.172, hip=0.098, arm=0.360, arm_drop=56, hand=0.130, foot=0.185, ankle=0.050, tail=0.07),
             dict(legs=0.170, head=0.370, neck=0.010, shoulder=0.128, hip=0.086, arm=0.280, arm_drop=52, hand=0.130, foot=0.185, ankle=0.052, tail=0.07),
             (0.166, 0.186, 0.172, 0.112), dict(ex=0.180, er=0.118, hw=0.53, hd=0.49, eye_h=0.63, ear=0.27, ear_x=0.40, spread=42)),
    "owl": (dict(legs=0.115, head=0.430, neck=0.010, shoulder=0.160, hip=0.076, arm=0.300, arm_drop=66, hand=0.120, foot=0.195, ankle=0.048, tail=0.14, tail_lift=-45), None,
            (0.140, 0.180, 0.188, 0.140), dict(ex=0.222, er=0.186, hw=0.57, hd=0.46, eye_h=0.52, ear=0.24, ear_x=0.40, spread=34)),
    "penguin": (dict(legs=0.090, head=0.360, neck=0.010, shoulder=0.160, hip=0.090, arm=0.250, arm_drop=68, hand=0.105, foot=0.235, ankle=0.045, tail=0.10), None,
                (0.205, 0.226, 0.190, 0.140), dict(ex=0.200, er=0.150, hw=0.50, hd=0.47, eye_h=0.52, ear=0.08, ear_x=0.25, spread=30)),
}

# how much larger the heads of the slim grown-ups are than the skeleton's: beside Marmalade theirs were too small. They grow from the neck, the body stays
GROW = {"cat": 1.15, "rabbit": 1.15, "fox": 1.15}

# ---- who they are. top: (kind, colour). skirt: (hem height, half width at the hem). fat: body width. face: (width, height, muzzle length)
FRECKLES = ((0.215, -0.165), (0.275, -0.145), (0.255, -0.205), (-0.205, -0.170), (-0.270, -0.150), (-0.245, -0.210))                     # see dotted()

WHO = {
    1: dict(name="the postman's sister, thin and correct", muzzle=0.88, lids=((0, -4, -10), (4, 4, 2)), dots=((0.27, -0.15),), dot_size=0.022, fat=0.90, face=(0.95, 1.04, 1.0), top=("cloth", None), skirt=(0.205, 0.150), coat=GOLD, trim=("knit", "#E8E2D6"), boots=BROWN, hat=("beret", RED), iris="#5E8C3A", mark="tux", lash=0.30,
            tail=0.8),
    2: dict(name="a dancer in a red dress, both ear tips hang", fat=0.92, face=(0.96, 1.0, 1.0), top=("cloth", None), skirt=(0.140, 0.205), band=CREAM, sash=CREAM, mitts=CREAM, ears="tips", hat=("wreath", PINE), iris="#6A4626", lash=0.40,
            boots=BROWN),
    3: dict(name="grandfather mouse, cap and spectacles", fat=1.12, face=(1.0, 0.98, 1.12), top=("knit", None), stripes=(None, CREAM, None, None), pants="#5B4A3E", boots=CHAR, hat=("cap", "#6B5B4B"), glasses=GOLD, tache="#EDE6DA", iris="#4A3324",
            ear_size=0.92, brow=(-0.36, 0.17)),
    4: dict(name="the tall fox in a violet cape", muzzle=1.10, lids=((-8, -6, 4), (6, 4, 4)), fat=1.0, face=(1.0, 1.0, 1.08), top=("knit", CREAM), pants="#4A3A32", boots=CHAR, over=("cape", None), hat=("bobble", GOLD, CREAM), iris="#7A8C2A", sleepy=0.08, ear_size=0.95),
    5: dict(name="the mayor, top hat and moustache", muzzle=1.12, lids=((-4, -8, -14), (6, 8, 6)), fat=1.10, face=(1.05, 0.98, 0.95), top=("cloth", None), skirt=(0.165, 0.215), coat=GOLD, trim=("fur", "#3A2A22"), hat=("top", CHAR, RED), tache="#4A3020", iris="#4A2C18", belly=0.06, mitts=CHAR),
    6: dict(name="the black cat with the long scarf", cable=True, muzzle=0.94, lids=((-12, -6, 4), (10, 8, 6)), tooth=(0.5,), fat=0.92, face=(0.92, 1.08, 1.0), top=("knit", None), roll=True, pants=CHAR, boots="#7A4A2A", hat=None, ear_size=1.25, scarf=("#EAD9B0", RED), iris="#C9A21E", slit=0.62, mark="plain", lash=0.22),
    7: dict(name="a very small mouse with ear muffs", child=True, fat=1.10, face=(1.05, 0.97, 0.9), top=("cloth", None), skirt=(0.140, 0.165), coat=CREAM, trim=("fur", CREAM), mitts=GOLD, boots=NAVY, hat=("muffs", CREAM, NAVY), iris="#3E5A78",
            ear_size=1.05),
    8: dict(name="a tall rabbit in a poncho, ears up", muzzle=1.12, lids=((6, 6, 8), (-4, -4, -4)), fat=0.95, face=(0.92, 1.06, 1.0), top=("cloth", CREAM), pants="#7A6A58", boots=BROWN, over=("poncho", None, (None, None, CREAM, GOLD, CREAM)), hat=None, ears="up", iris="#4A6A3A", brow=(-0.24, 0.13)),
    9: dict(name="great-aunt owl, headscarf and glasses", fat=1.0, face=(1.0, 0.98, 1.0), top=("fur", None), over=("shawl", None, (None, None, CREAM)), hat=("kerchief", "#B8483E"), glasses="#C9A24A", iris="#D98A1E", brow=(-0.44, 0.13),
             ear_size=0.0),
    10: dict(name="the pale boy in the striped jumper and the cap", tooth=(-0.18, 0.95), dots=FRECKLES, child=True, fat=1.05, face=(1.04, 0.98, 0.95), top=("knit", None), stripes=(None, None, CREAM), pants=NAVY, boots=RED, hat=("cap", NAVY), mitts=RED, iris="#4E8A4A", mark="blaze"),
    11: dict(name="the fox cub in dungarees", child=True, fat=1.05, face=(1.04, 0.98, 0.92), top=("knit", CREAM), pants=None, bib=True, boots=GOLD, hat=("muffs", RED, CHAR), iris="#7A5A1E", ear_size=0.92, tail=1.05),
    12: dict(name="the baker's brother, striped jumper", cable=True, muzzle=1.10, lids=((0, -8, -16), (4, 6, 4)), fat=1.02, face=(1.08, 0.96, 1.0), top=("knit", None), stripes=(None, None, None, CREAM), roll=True, pants=CHAR, boots=BROWN, hat=("bobble", NAVY, CREAM), scarf=(CREAM, NAVY), iris="#4A2C18", belly=0.045),
    13: dict(name="the white bunny in the pink dress", child=True, fat=1.0, face=(1.06, 0.98, 0.9), top=("cloth", None), skirt=(0.105, 0.195), band=CREAM, sash="#8E3A5A", mitts=CREAM, boots="#8E3A5A", hat=("muffs", CREAM, "#8E3A5A"), ears="up", ear_size=0.80,
             iris="#7A4A6A", lash=0.35),
    14: dict(name="the mouse girl with the bow", dots=((0.105, -0.225), (0.155, -0.205), (0.145, -0.250), (-0.110, -0.215), (-0.160, -0.235)), dot_size=0.013, lids=((4, 4, 0), (0, 0, 0)), child=True, fat=0.95, face=(0.96, 1.02, 1.0), top=("knit", CREAM), skirt=(0.092, 0.175), band=PINE, skirt_color=None, boots=PINE, hat=("bow", PINE), iris="#5A7A3A", lash=0.35, ear_size=1.12),
    15: dict(name="the elegant one, long dress and fur stole", muzzle=0.92, lids=((-14, -10, 6), (8, 8, 8)), fat=0.96, face=(0.90, 1.08, 1.0), top=("cloth", None), skirt=(0.085, 0.185), band=GOLD, over=("stole", CREAM), hat=("top", PLUM, GOLD), scarf=None, iris="#3E7A9A", mark="mask", lash=0.45,
             tail=1.15, slit=0.8),
    16: dict(name="the penguin who feels the cold", fat=1.0, face=(1.0, 1.02, 0.9), hat=("bobble", GOLD, RED), scarf=(RED, CREAM), iris="#4A3A2A"),
    17: dict(name="the lumberjack, huge, plaid", muzzle=1.14, lids=((-10, -10, -6), (6, 6, 4)), fat=1.08, face=(1.0, 0.98, 1.05), top=("plaid", None), pants="#3E4A5E", boots="#4A3020", hat=("wide", "#5A4630", "#8A2E22"), beard="#2E1E18", iris="#5A3A20", belly=0.03, brow=(-0.34, 0.24), mitts=None),
    18: dict(name="the silver fox, coat and beard", muzzle=0.92, lids=((-2, -6, -12), (6, 8, 6)), fat=0.96, face=(1.0, 1.02, 1.0), top=("cloth", None), skirt=(0.225, 0.118), coat="#3A3036", trim=("fur", "#D8D2C8"), boots=CHAR, hat=("top", "#3E2F2C", "#A8402F"), beard="#EDE8DE", glasses=None,
             scarf=(CREAM, "#A8402F"), iris="#8A9AA8", sleepy=0.14, brow=(-0.28, 0.18)),
    19: dict(name="the rabbit in the yellow waistcoat, lop-eared", fat=1.08, face=(1.05, 0.97, 1.05), top=("cloth", CREAM), pants="#4A3A32", boots=CHAR, over=("vest", None), bow=RED, hat=("cap", "#4A3A32"), ears="lop", iris="#6A4626", glasses=None, belly=0.03,
             brow=(-0.38, 0.16)),
    20: dict(name="the young barn owl", fat=0.90, face=(0.98, 1.05, 1.0), top=("fur", None), hat=("bobble", None, CREAM), scarf=(None, CREAM), iris="#3A2618", mark="heart", ear_size=0.0, brow=(-0.46, 0.10)),
    21: dict(name="little red riding cat", child=True, fat=0.98, face=(1.0, 1.0, 0.9), top=("knit", CREAM), skirt=(0.112, 0.168), band=CREAM, skirt_color=BROWN, over=("cape", None), hat=("hood", None), mitts=None, boots=CHAR, iris="#4A7A8A", mark="patch", lash=0.30,
             scarf=(PINE, CREAM)),
    22: dict(name="the fair mouse child in dungarees", child=True, fat=1.05, face=(1.0, 1.0, 1.05), top=("knit", RED), pants=None, bib=True, boots=GOLD, hat=("beret", GOLD), iris="#6A4630", ear_size=0.95),
    23: dict(name="the bear cub in the big jumper", cable=True, muzzle=0.90, lids=((4, 6, 6), (0, 0, 0)), tooth=(0.35, 1.1), child=True, fat=1.05, face=(1.05, 1.0, 0.9), top=("knit", None), roll=True, long=True, hat=None, mitts=GOLD, iris="#3A2418", ear_size=1.15, scarf=None, star=CREAM),
    24: dict(name="the dark rabbit, cream coat, long scarf", muzzle=0.92, lids=((2, -2, -10), (0, 2, 2)), dots=((-0.26, -0.17),), dot_size=0.022, fat=0.94, face=(0.94, 1.04, 1.0), top=("cloth", None), skirt=(0.185, 0.160), coat=BROWN, trim=("knit", BROWN), boots="#7A3A2A", hat=("muffs", RED, CHAR), scarf=(RED, CREAM), ears="back", iris="#A8742A", lash=0.30,
             ear_size=0.92),
}


# colours, patterns and expressions, laid over WHO. fur, coat: instead of the ones in core/registry.py. edge: collar, cuffs and hem. pattern: see cloth.PERIOD. lids: degrees, see common()
# Neighbours in the four proof pictures: SH020 f584 from the left 6, 24, Marmalade, 1, 8 (cool colours beside his face). SH010 f318: 14, 15, 18. SH120: 1 with 8, 18 with 2, 17 with 7
CANDY = {
    1: dict(fur="#8A9CC4", coat_c=GRAPE, trim=("fur", SNOW), buttons=SUN, boots=INK, hat=("beret", MINT), iris="#2FB866", pattern=("flakes", SNOW, SNOW), lids=((2, -1, -5), (3, 3, 2))),
    2: dict(fur="#EBC48E", coat_c=TEAL, band=SNOW, sash=SUN, mitts=SNOW, edge=SNOW, boots=RASP, hat=("wreath", PINE), iris="#9A5A22", pattern=("dots", SNOW, SUN)),
    3: dict(fur="#C9A9A0", coat_c=TEAL, stripes=(None, SNOW, None, SUN), pants=INK, boots=RASP, hat=("cap", SUN), edge=SNOW, iris="#7A4A2A"),
    4: dict(fur="#F07A22", coat_c=GRAPE, top=("knit", SNOW), pants=TEAL, boots=INK, hat=("bobble", SUN, SNOW), iris="#5FB02A", edge=SNOW, lids=((0, -1, -2), (3, 3, 3)), sleepy=0),
    5: dict(fur="#B0703A", coat_c=BLUE, buttons=SUN, trim=("fur", SNOW), hat=("top", GRAPE, SUN), mitts=SUN, iris="#7A4420", pattern=("check", SKY, SKY), lids=((1, -2, -6), (3, 4, 3))),
    6: dict(fur="#34345A", coat_c=MINT, cable=False, pants=GRAPE, boots=SUN, scarf=(RASP, SNOW), iris="#FF9C12", edge=SNOW, pattern=("nordic", SNOW, RASP), mark="tux", tooth=None, slit=0.90, iris_size=0.86, lids=((2, 2, 2), (0, 1, 1)), brow=(-0.54, 0.12), browkw=dict(high=1.66, arch=0.36)),
    7: dict(fur="#9AA2C4", coat_c=RASP, buttons=SNOW, trim=("fur", SNOW), mitts=MINT, boots=BLUE, hat=("muffs", SNOW, MINT), iris="#3A86D8"),
    8: dict(fur="#F3E9E2", coat_c=TEAL, top=("knit", SNOW), pants=TEAL, boots=RASP, over=("poncho", SUN, (SUN, SNOW, TEAL, SNOW, ROSE)), iris="#2E8FE0", edge=SNOW),
    9: dict(fur="#B98652", coat_c=BLUE, over=("shawl", BLUE, (BLUE, BLUE, SNOW)), hat=("kerchief", RASP), pattern=("dots", SNOW, SNOW), pattern_on=(RASP, BLUE), ear_size=1.0, glasses=SUN, iris="#FF9A1E"),
    10: dict(fur="#F4D9AC", coat_c=SKY, stripes=(None, None, SNOW), pants=INK, boots=RASP, hat=("cap", RASP), mitts=RASP, edge=SNOW, iris="#2FAE5A", lids=((1, 0, 0), (2, 2, 2))),
    11: dict(fur="#E8662A", coat_c=GRAPE, top=("knit", SUN), boots=RASP, hat=("muffs", SNOW, RASP), iris="#7A9A1E", edge=SNOW, pattern=("nordic", SNOW, RASP)),
    12: dict(fur="#D89A54", coat_c=CORAL, cable=False, stripes=None, pants=INK, boots=GRAPE, hat=("bobble", TEAL, SNOW), scarf=(TEAL, SNOW), iris="#7A4420", edge=SNOW, pattern=("nordic", SNOW, TEAL), lids=((2, -2, -6), (3, 4, 3))),
    13: dict(fur="#F6EEEA", coat_c=ROSE, band=SNOW, sash=GRAPE, mitts=SNOW, boots=GRAPE, hat=("muffs", SNOW, GRAPE), iris="#8A4AC8", edge=SNOW, pattern=("dots", SNOW, SNOW)),
    14: dict(fur="#A9A2C8", coat_c=SUN, top=("knit", SNOW), band=RASP, skirt_color=None, boots=RASP, hat=("bow", RASP), iris="#2FAE6A", edge=SNOW, pattern=("dots", SNOW, RASP)),
    15: dict(fur="#FBEEDF", earc="#D9A08A", curl=0.50, brow=(-0.50, 0.105), browkw=dict(high=1.66, arch=0.34), coat_c=TEAL, band=SNOW, over=("stole", SNOW), hat=("top", TEAL, SUN), iris="#2AA8F0", edge=SNOW, pattern=("dots", SUN, SNOW), lids=((2, 1, 0), (5, 5, 5))),
    16: dict(fur="#2A3F86", hat=("bobble", SUN, SNOW), scarf=(CORAL, SNOW), iris="#8A5A2A", lids=((4, 4, 3), (-1, -1, -1))),
    17: dict(beard=None, fur="#6A4034", coat_c="#0FA08C", pants=INK, boots=RASP, hat=("wide", GRAPE, SUN), iris="#9A5A2A", edge=SNOW, lids=((0, -2, -4), (3, 3, 3))),
    18: dict(fur="#A4B0D0", coat_c=RASP, buttons=SUN, trim=("fur", SNOW), boots=INK, hat=("top", INK, SUN), beard=SNOW, scarf=(SUN, SNOW), iris="#3FA8E8", lids=((2, -2, -5), (3, 3, 3)), sleepy=0.04),
    19: dict(fur="#D29A66", coat_c=SUN, top=("cloth", SNOW), pants=GRAPE, boots=INK, bow=TEAL, hat=("cap", GRAPE), iris="#8A5426", edge=SNOW, pattern=("check", CORAL, CORAL)),
    20: dict(fur="#E3C08A", coat_c=SKY, hat=("bobble", SKY, SNOW), scarf=(RASP, SNOW), iris="#6A4426"),
    21: dict(fur="#F1E8E0", coat_c=RASP, top=("knit", SNOW), band=SNOW, skirt_color=TEAL, ear_size=1.35, boots=INK, scarf=(MINT, SNOW), iris="#3AA0E0", edge=SNOW, pattern=("nordic", RASP, TEAL)),
    22: dict(fur="#E8CBB0", coat_c=BLUE, top=("knit", CORAL), boots=SUN, hat=("beret", SUN), iris="#8A5A3A", edge=SNOW),
    23: dict(fur="#DDA25C", coat_c=GRAPE, cable=False, mitts=SUN, star=SUN, iris="#7A4A24", edge=SNOW, pattern=("nordic", SNOW, ROSE)),
    24: dict(fur="#6C7096", ears="soft", coat_c=SKY, buttons=GRAPE, trim=("fur", SNOW), boots=GRAPE, hat=("muffs", GRAPE, SNOW), scarf=(GRAPE, SNOW), iris="#FF9A2A", pattern=("flakes", SNOW, SNOW), lids=((3, 0, -4), (1, 2, 2))),
}
for _n, _c in CANDY.items():
    if "buttons" in _c:                                                        # WHO calls the colour of the buttons `coat`
        _c["coat"] = _c.pop("buttons")


class Person(dict):
    __getattr__ = dict.get


def build(quality, asset_id):
    n = int(asset_id[-2:])
    a = registry.get(asset_id)
    s = Person({**WHO[n], **CANDY[n]})
    look = a.look
    s.species, s.fur, s.coatc = look["species"], s.fur or look["fur"], s.coat_c or look["coat"]
    own = lambda v: s.coatc if v is None else v
    h = a.height
    grown, child, torso, hd = BODY[s.species]
    p = dict(child if s.child and child else grown)
    K = p["head"]
    fw, fh, fl = s.face
    es = 1.0 if s.ear_size is None else s.ear_size
    big = 1.0 if s.child else GROW.get(s.species, 1.0)
    p.update(species=s.species, head_w=hd["hw"] * K * fw, head_d=hd["hd"] * K, eye_x=hd["ex"] * K * (0.5 + 0.5 * fw), eye_r=hd["er"] * K * (1.06 if s.child else 0.97), eye_h=hd["eye_h"], ear=hd["ear"] * K * max(es, 0.2),
             ear_x=hd["ear_x"] * K * fw, ear_spread=hd["spread"], hat=0.70 * K, torso_w=torso[1] * s.fat, torso_d=torso[1] * s.fat * 0.92, scarf=0.30)
    if s.tail:
        p["tail"] = p.get("tail", 0.1) * s.tail
    cr = c.Critter(asset_id, quality, h, p, bend=dict(spine=(0.008 * h, 0.0, -0.008 * h, -0.006 * h, 0.0), head=-0.010 * h), adjust=lambda L: (ears_at(L, s, K * h), scarf_at(L)), crowd=True,
                   grow=big)
    cr.cable = 0.011 * h if s.cable else 0.0                                  # thick plaits in the knit, see cloth.py
    if s.pattern:
        cr.pattern = (s.pattern[0], s.pattern_on or (own(s.top[1]) if s.top[0] == "knit" and s.pattern[0] == "nordic" else s.coatc), *s.pattern[1:])
    s.K, s.h, s.p = K * h * big, h, cr.p
    body = {"penguin": penguin_body, "owl": owl_body}.get(s.species, dressed)(cr, s, torso, own)
    HEADS[s.species](cr, s)
    if s.scarf:
        col, st = own(s.scarf[0]), s.scarf[1]
        fat = 0.040 if s.species in ("fox", "cat", "rabbit") else 0.046
        w.scarf(cr, body, col, stripe=st, ring=0.034, fat=fat, z=0.004, wide=0.029, thin=0.48, wraps=2 if s.species in ("fox", "cat", "rabbit") else 1, off=0.004)
    return cr.finish()


def scarf_at(L):
    """Both ends hang in front, side by side, one shorter than the other. One in front and one behind, on either side of the body, read as a second pair of sleeves (00, 22 Dec)."""
    q = L["scarf_a_01"][0] + c.Vector((-0.55 * L["scarf_a_01"][0].x, 0, 0))
    r = L["scarf_a_01"][0] + c.Vector((0.12 * L["scarf_a_01"][0].x, 0, 0))
    for key, p, k, x in (("a", r, 1.0, 0.06), ("b", q, 0.74, -0.10)):
        for i in range(1, 5):
            a, b = L[f"scarf_a_{i:02d}"] if key == "b" else L[f"scarf_{key}_{i:02d}"]
            d = (b - a) * k
            d = d + c.Vector((x * d.length, 0, 0))
            L[f"scarf_{key}_{i:02d}"] = (p.copy(), p + d)
            p = p + d


def ears_at(L, s, K):
    """Rabbits: up, hanging (lop), only the tips hanging, or swept back. One single folded ear is Hazel's alone."""
    if s.species != "rabbit" or s.ears in (None, "up"):
        return
    for side, x in (("L", 1), ("R", -1)):
        e = L[f"ear_01.{side}"][0]
        ln = (L[f"ear_02.{side}"][1] - e).length
        if s.ears == "lop":
            m = e + c.Vector((x * 0.85, 0.10, 0.42)).normalized() * ln * 0.34
            L[f"ear_01.{side}"], L[f"ear_02.{side}"] = (e, m), (m, m + c.Vector((x * 0.30, -0.06, -0.95)).normalized() * ln * 0.62)
        elif s.ears == "tips":
            m = e + c.Vector((x * 0.34, 0.08, 0.95)).normalized() * ln * 0.62
            L[f"ear_01.{side}"], L[f"ear_02.{side}"] = (e, m), (m, m + c.Vector((x * 0.80, -0.10, -0.62)).normalized() * ln * 0.36)
        elif s.ears == "soft":                                                  # up, and only the last third leans out a little
            m = e + c.Vector((x * 0.16, 0.06, 0.98)).normalized() * ln * 0.60
            L[f"ear_01.{side}"], L[f"ear_02.{side}"] = (e, m), (m, m + c.Vector((x * (0.62 if x > 0 else 0.34), -0.12, 0.80)).normalized() * ln * 0.42)
        elif s.ears == "back":
            m = e + c.Vector((x * 0.22, 0.62, 0.74)).normalized() * ln * 0.50
            L[f"ear_01.{side}"], L[f"ear_02.{side}"] = (e, m), (m, m + c.Vector((x * 0.16, 0.98, 0.10)).normalized() * ln * 0.48)


# ------------------------------------------------------------------------------------------------ bodies and clothes
def dressed(cr, s, torso, own):
    h, p, sp = cr.h, cr.p, c.spine(cr)
    U = lambda *v: A(*v) * h
    z0, z1 = p["legs"], 1 - p["head"] - p["neck"]
    T = z1 - z0
    r = A(torso) * s.fat
    topk, topc = s.top[0], own(s.top[1])
    pants = own(s.pants) if "pants" in s else None
    knit = topk == "knit"
    thick = {"bear": 0.080, "fox": 0.034, "mouse": 0.046}.get(s.species, 0.041) * (0.6 + 0.4 * s.fat) * (1.12 if s.child else 1.0)

    body = cr.clay()
    body.tube("torso", [U(0, 0.010, z0 + 0.015), U(0, 0, z0 + 0.32 * T), U(0, 0, z0 + 0.68 * T), U(0, 0, z1 - 0.005)], r * h, sp, 0, "top", squash=((0, 1, 0), 0.92))
    if s.belly:
        body.ell("belly", U(0, -s.belly, z0 + 0.30 * T), U(r[1] * 0.96, r[1] * 0.86, 0.36 * T), {"hips": 0.35, "spine_01": 0.65}, 0.07 * h, "top")
    c.arms(cr, body, (thick * 1.06, thick, thick * 1.02, thick * (1.12 if s.coat else 1.0)), "top", 0.042)
    body.tube("neck", [cr.at("neck"), cr.at("head", 0.16)], A(1, 1) * min(r[3] * 0.80, 0.20 * p["head"]) * h, cr.line("neck", "head"), 0.012 * h, "neck", reach=0.03 * h)
    ln = 0.10 if s.long else 0.0
    hem = z0 + (0.015 - ln) + 0.0 * T
    if s.skirt:
        hem, flare = s.skirt
        body.tube("skirt", [U(0, 0.010, z0 + 0.02), U(0, 0.012, hem + 0.02)], A(r[0] * 1.10, flare) * h, c.SkirtBones(cr, 0.75, z0 + 0.05, hem), 0.05 * h, "skirt" if "skirt_color" in s else "top", squash=((0, 1, 0), 0.94))
        body.parts.append(g.Part("hem", lambda X: X[:, 2] - hem * h, None, 0.010 * h, "hem", True))
    leg = {"bear": (0.092, 0.074, 0.058), "fox": (0.056, 0.042, 0.034, 0.032)}.get(s.species, (0.066, 0.052, 0.042)) if not s.child else {"bear": (0.080, 0.066, 0.056), "fox": (0.060, 0.050, 0.044)}.get(s.species, (0.066, 0.056, 0.047))
    leg = A(leg) * (0.5 + 0.5 * s.fat)
    lk, lc = ("cloth", pants) if pants else ("fur", s.fur)
    paint = {"top": (topk, topc), "legs": (lk, lc), "neck": ("fur", s.fur)}
    if s.skirt:
        limbs = cr.clay()
        leg[0] *= 0.72                                                        # slim thighs under the skirt: nobody sees them, and in a crouch they stay inside
        c.legs(cr, limbs, leg, "legs", 0.02, start=0.12)
        limbs.floor(0.008 * h, 0.008 * h)
        cr.solid(limbs, {"legs": (lk, lc)})
        if "skirt_color" in s:
            paint["skirt"] = ("cloth", own(s.skirt_color))
        retag = None
    else:
        c.legs(cr, body, leg, "legs", 0.028)
        body.floor(0.008 * h, 0.008 * h)
        line = (z0 + 0.30 * T) if s.bib else hem
        retag = lambda X, t: np.where((X[:, 2] < line * h) & ((t == "legs") | (np.abs(X[:, 0]) < (r[1] + 0.03) * h)), "legs", t)
    strip = [topc if x is None else x for x in s.stripes] if s.stripes else None
    band = s.band

    def tint(V, N, tags, C):
        z = V[:, 2] / h
        if strip:                                                             # stripes follow the body down and the sleeves along
            d = z
            arm = np.zeros(len(V))
            for b in ("L", "R"):
                x = 1 if b == "L" else -1
                a0, a1 = cr.at(f"upper_arm.{b}"), cr.at(f"forearm.{b}", 1.0)
                q, t = c.segment(V, a0, a1)
                m = (x * V[:, 0] > 0) & (cr.sleeve > 0.5)
                arm = np.where(m, z1 - 0.06 + t * p["arm"], arm)
                d = np.where(m, arm, d)
            C = np.where((tags == "top")[:, None], c.striped(d / 0.034, strip, 0.24), C)
        return C
    cr.solid(body, paint, tint=tint, retag=retag)
    trunk = c.without(body, "arm", "shoulder")

    # ---- edges
    if not s.skirt and not s.bib:
        w.hoop(cr, trunk, U(0, 0.004, hem + 0.004), (s.edge or c.shade(topc, 0.92)) if knit else s.edge or INK, (0.026 if knit else 0.030) * h, 0.012 * h, 0.004 * h, ribs=20 if knit else 0, kind="knit" if knit else "cloth")
    if band:
        w.hoop(cr, trunk, U(0, 0.010, hem + 0.026), band, 0.036 * h, 0.010 * h, 0.005 * h, kind="cloth")
    top_z = z1 + 0.006 if s.species != "bear" else z1 + 0.020
    if s.roll:
        w.hoop(cr, trunk, U(0, -0.002, top_z), s.edge or c.shade(topc, 0.95), 0.050 * h, 0.022 * h, 0.004 * h, tilt=8, ribs=16)
    elif s.over is None and not s.coat and not s.scarf and s.top[0] != "fur":
        w.hoop(cr, trunk, U(0, -0.002, top_z - 0.008), s.edge or band or c.shade(topc, 0.85), (0.030 if s.edge else 0.018) * h, 0.012 * h, 0.002 * h, tilt=10, kind=topk if topk != "plaid" else "cloth")
    if s.coat:                                                                # a coat: seam, buttons, collar, hem and cuffs
        zz = np.linspace(z1 - 0.03, hem + 0.01, 9)
        P = A([[0.012 * h, 0, z * h] for z in zz])
        P[:, 1] = [-float(body.trace(A(0.012 * h, 0, z * h), A([[0, -1, 0]]), h)[0]) - 0.001 * h for z in zz]
        cr.rod(P, 0.007 * h, 0.004 * h, ("cloth", c.shade(topc, 0.80)), body.weights, up=(0, -1, 0), seg=8, cap=1)
        for z in np.linspace(z0 + 0.80 * T, max(z0 - 0.01, hem + 0.05), 3 if s.child else 4):
            for x in ((-1,) if s.species in ("mouse", "cat") else (1, -1)):
                c.button(cr, body, (0.010 + x * 0.030) * h, z * h, 0.0105 * h, s.coat, "metal" if s.coat == GOLD else "horn", None, 0.004 * h, seg=10)
        kind, col = s.trim
        fz = 1.0 if kind == "fur" else 0.75
        w.hoop(cr, trunk, U(0, 0.004, hem + 0.016), col, 0.030 * fz * h, 0.018 * fz * h, 0.0, kind=kind)
        w.hoop(cr, trunk, U(0, -0.002, top_z - 0.006), col, 0.044 * fz * h, 0.032 * fz * h, 0.006 * h, tilt=14, kind=kind)
        cuffs(cr, col, thick * 1.10, 0.020 * fz, kind)
        # from behind: a half belt with two buttons, and the seam under it. In SH020 and at the end of SH010 the front row has its back to us
        dark, zb = c.shade(topc, 0.80), z0 + 0.34 * T
        P, D = cr.around(trunk, U(0, 0, zb), np.linspace(112, 248, 15), 0.007 * h)
        cr.hem(P, D, 0.024 * h, 0.009 * h, ("cloth", dark), trunk.weights(P), closed=False, seg=8)
        for i in (2, 12):
            q = P[i] + D[i] * 0.008 * h
            cr.rod([q, q + D[i] * 0.007 * h], [0.0125 * h] * 2, [0.0125 * h] * 2, ("metal" if s.coat == GOLD else "horn", s.coat), lambda V, q=q: np.repeat(trunk.weights(q[None]), len(V), 0), seg=10, up=(0, 0, 1), bulge=0.4)
        zz = np.linspace(zb - 0.03, hem + 0.035, 7)
        P = A([[0, float(body.trace(A(0, 0, z * h), A([[0, 1, 0]]), h)[0]) + 0.002 * h, z * h] for z in zz])
        cr.rod(P, 0.010 * h, 0.005 * h, ("cloth", dark), body.weights, up=(0, 1, 0), seg=8, cap=1)
    if s.sash:
        w.hoop(cr, trunk, U(0, 0, z0 + 0.30 * T), s.sash, 0.030 * h, 0.010 * h, 0.002 * h, kind="cloth")
        y = float(body.trace(U(0, 0, z0 + 0.30 * T), A([[0, 1, 0]]), h)[0])
        for x in (1, -1):
            q = A(0, y + 0.008 * h, (z0 + 0.30 * T) * h)
            cr.rod(g.curve([q, q + U(x * 0.045, 0.018, 0.030), q + U(x * 0.085, 0.010, 0.006), q + U(x * 0.045, 0.010, -0.018), q], 11), 0.015 * h, 0.006 * h, ("cloth", s.sash), "spine_01", up=(0, 1, 0), power=3, seg=8)
    if s.star:                                                                # a felt star sewn on the front
        zc = z0 + 0.50 * T
        yc = front_y(cr, trunk, 0, zc * h)
        cr.ball(U(0, 0, zc) + A(0, yc + 0.004 * h, 0), U(0.066, 0.014, 0.066), ("knit", s.star), {"spine_02": 0.7, "chest": 0.3},
                shape=lambda v: v * (0.72 + 0.28 * np.cos(5 * np.arctan2(v[:, 0], v[:, 2])))[:, None], seg=3 * cr.lod["seg"])
    if s.bib:
        bib(cr, body, s, lc, z0, z1, T, r)
    if s.over:
        kind, col = s.over[0], own(s.over[1])
        st = [own(x) for x in s.over[2]] if len(s.over) > 2 else None
        {"cape": cape, "poncho": poncho, "shawl": poncho, "stole": stole, "vest": vest}[kind](cr, body, s, col, st, z0, z1, T, r, short=kind == "shawl")
    if s.bow:
        w.bow_tie(cr, body, (z1 - 0.030) * h, 0.060 * h, s.bow, off=0.006 * h)

    # ---- hands, feet, tail
    if s.mitts:
        c.hand(cr, s.mitts, mitten=True, fat=1.10, cuff=c.shade(s.mitts, 0.88), kind="knit")
    else:
        c.hand(cr, s.fur, fat=1.02)
        if s.top[0] != "fur" and not s.coat:
            cuffs(cr, s.edge or (c.shade(topc, 0.90) if not band else band), thick * (1.08 if s.edge else 1.0), 0.022 if s.edge else 0.017, topk if topk != "plaid" else "cloth")
    if s.boots:
        wide = {"rabbit": 0.185, "bear": 0.31, "mouse": 0.27}.get(s.species, 0.25)
        c.foot(cr, s.boots, kind="cloth", wide=wide, high=0.90, toes=1, toe_r=0.42 if s.species != "rabbit" else 0.46, boot=True)
    else:
        c.foot(cr, s.fur, wide={"rabbit": 0.175, "bear": 0.30}.get(s.species, 0.24), high=0.85, toes=3)
    if s.species in ("rabbit", "bear"):
        R = 0.046 if s.species == "rabbit" else 0.036
        y = float(body.trace(U(0, 0, z0 + 0.03), A([[0, 1, 0]]), h)[0])
        cr.ball(A(0, y + 0.4 * R * h, (z0 + 0.03) * h), (R * h,) * 3, ("fur", LIGHT if s.species == "rabbit" else s.fur), {"tail_01": 0.6, "hips": 0.4})
    elif s.species == "cat":
        dark = c.shade(s.fur, 0.55)
        ring = (lambda t: c.mixc(s.fur, dark, 0.8 * (np.sin(t * 34) > 0.2))) if s.mark == "tabby" else (lambda t: c.mixc(s.fur, LIGHT if s.mark in ("tux", "patch", "blaze") else dark if s.mark == "mask" else s.fur, smoothstep(0.80, 0.86, t)))
        c.tail(cr, A(0.024, 0.026, 0.027, 0.028, 0.030, 0.026) * h, s.fur, bands=ring)
    elif s.species == "mouse":
        c.tail(cr, A(0.020, 0.015, 0.012, 0.009, 0.006) * h, PINK, kind="skin")
    elif s.species == "fox":
        c.tail(cr, A(0.024, 0.044, 0.076, 0.096, 0.088, 0.056, 0.012) * h, s.fur, bands=lambda t: c.mixc(s.fur, LIGHT, smoothstep(0.68, 0.72, t)))
    return trunk


def cuffs(cr, color, r, wide, kind):
    h = cr.h
    a, b = cr.at("forearm.L", 0.86), cr.at("forearm.L", 1.0)
    d = g.unit(b - a)
    up = g.unit(np.cross(d, A(0, 1, 0)))
    sd = np.cross(up, d)
    t = np.linspace(0, 2 * math.pi, 2 * cr.lod["seg"], endpoint=False)
    o = np.cos(t)[:, None] * up + np.sin(t)[:, None] * sd
    cr.hem(b - d * 0.010 * h + o * r * h, o, 1.6 * wide * h, wide * h, (kind, color), "forearm.L", side=d, both=True, seg=8)


def front_y(cr, clay, x, z):
    return -float(clay.trace(A(x, 0, z), A([[0, -1, 0]]), cr.h)[0])


def bib(cr, body, s, col, z0, z1, T, r):
    """Dungarees: the trousers reach the waist, a bib in front, two straps over the shoulders."""
    h = cr.h
    B = body.pick(["top", "legs"])
    region = lambda X: np.maximum.reduce([np.abs(X[:, 0]) - (0.42 * r[1] + 0.012) * h, X[:, 2] - (z0 + 0.66 * T) * h, (z0 + 0.26 * T) * h - X[:, 2], X[:, 1] + 0.02 * h])
    cr.garment(B, region, 0.008, ("cloth", col), hem=0.003, hem_w=0.010, weights=lambda V: B.weights(V, ["top"]))
    w.hoop(cr, c.without(B, "arm", "shoulder"), A(0, 0, (z0 + 0.30 * T) * h), c.shade(col, 0.85), 0.020 * h, 0.008 * h, 0.004 * h, kind="cloth")
    o = A(0, 0, (z0 + 0.55 * T) * h)
    x = 0.36 * r[1] * h
    for k in (1, -1):
        way = g.curve([A(k * x, -r[1] * h, (z0 + 0.62 * T) * h), A(k * x * 1.25, -0.6 * r[2] * h, (z0 + 0.92 * T) * h), A(k * x * 1.3, 0.0, (z1 + 0.02) * h), A(k * x, 0.7 * r[2] * h, (z0 + 0.80 * T) * h), A(k * 0.4 * x, r[1] * h, (z0 + 0.32 * T) * h)], 15)
        D = g.unit(way - o)
        P = o + D * (body.trace(o, D, 0.8 * h) + 0.004 * h)[:, None]
        cr.hem(P, D, 0.022 * h, 0.007 * h, ("cloth", col), body.weights(P, ["top"]), closed=False, seg=8)
        c.button(cr, B, k * x, (z0 + 0.60 * T) * h, 0.012 * h, GOLD, "metal", ["top"], 0.012 * h, seg=10)


def tent(cr, body, z0, z1, T, r, low, wide, y=0.0):
    """The body under a loose cloth: a cone from the neck outwards, so that the cloth hangs instead of clinging to the arms."""
    h = cr.h
    B = body.pick(["top", "skirt"])
    B.tube("tent", [A(0, 0, z1 - 0.01) * h, A(0, y * 0.5, z0 + 0.60 * T) * h, A(0, y, low) * h], A(r[3] * 1.05, r[2] * 1.20, wide) * h, c.spine(cr), 0.05 * h, "top", squash=((0, 1, 0), 0.86))
    return B


def U_(h, z):
    return A(0, 0, z * h)


def poncho(cr, body, s, col, st, z0, z1, T, r, short=False):
    h = cr.h
    low = z0 + (0.40 if short else 0.16) * T
    side = cr.at("forearm.L", 0.0 if short else 0.25)[0]
    B = tent(cr, body, z0, z1, T, r, low - 0.02, (r[2] + 0.055) if short else (r[1] + 0.065))
    dip = lambda X: np.where(np.abs(np.arctan2(X[:, 0], -X[:, 1])) < math.pi / 2, 1, 0.7) * np.exp(-(X[:, 0] / (0.10 * h)) ** 2) * (0.07 if short else 0.05)
    region = lambda X: np.maximum.reduce([(low + 0.02) * h - dip(X) * h - X[:, 2], X[:, 2] - (z1 - 0.004) * h, np.abs(X[:, 0]) - side])
    cols = (st or [col])[::-1] if not short else [col, st[-1], *[col] * 14]

    def tint(V, N):
        return c.striped((V[:, 2] / h - (low + 0.02) + dip(V)) / (0.036 if not short else 0.028), cols, 0.25)
    cr.garment(B, region, 0.010 if cr.quality != "light" else 0.021, ("knit" if not short else "cloth", col), tint=tint, hem=0.004, hem_w=0.010, k=0.006, shell=0.012 if cr.quality != "light" else 0.016, cell=0.62 * cr.lod["cell"] * h)
    w.hoop(cr, c.without(body, "arm", "shoulder"), A(0, -0.002, z1 + 0.002) * h, c.shade(col, 0.85), 0.030 * h, 0.020 * h, 0.004 * h, tilt=10, kind="knit")
    if not short:                                                             # a fringe of wool all round the lower edge
        n = 62 if cr.quality != "light" else 26
        P, D = cr.around(B, U_(h, low + 0.035), np.linspace(0, 360, n, endpoint=False), 0.004 * h)
        P[:, 2] = (low + 0.024) * h - dip(P) * h
        for i in np.nonzero(np.abs(P[:, 0]) < side - 0.01 * h)[0]:
            q, k = P[i], 1 + 0.22 * math.sin(i * 2.4) + 0.14 * math.sin(i * 5.3)                 # yarn of unequal length, no row of teeth
            cr.rod([q, q + A(0, 0, -0.022 * h * k) + D[i] * 0.004 * h, q + A(0.004 * h * math.sin(i * 1.7), 0, -0.046 * h * k) + D[i] * 0.003 * h], A(0.0040, 0.0052, 0.0030) * h, A(0.0040, 0.0052, 0.0030) * h, ("cloth", cols[2 if len(cols) > 2 and i % 3 == 0 else 0]), lambda V, q=q: np.repeat(B.weights(q[None]), len(V), 0), seg=5, cap=1)
    if short:
        c.button(cr, B, 0, (z1 - 0.060) * h, 0.017 * h, GOLD, "metal", ["top"], 0.016 * h, seg=12)


def cape(cr, body, s, col, st, z0, z1, T, r, short=False):
    """Hangs from the shoulders down the back, held by a clasp; the arms come out in front of it."""
    h = cr.h
    low = 0.13 if s.species != "fox" else 0.16
    B = body.pick(["top", "skirt"])
    B.tube("tent", [A(0, 0.004, z1 - 0.02) * h, A(0, 0.030, z0 + 0.50 * T) * h, A(0, 0.060, low + 0.02) * h], A(r[3] * 1.15, r[2] * 1.22, max(r[1] * 1.35, 0.16)) * h, c.SkirtBones(cr, 0.25, z0, low), 0.05 * h, "top", squash=((0, 1, 0), 0.80))

    def region(X):
        q = X / h
        a = np.abs(np.arctan2(q[:, 0], -(q[:, 1] - 0.01)))
        lim = np.interp(q[:, 2], [low, z0 + 0.55 * T, z0 + 0.86 * T, z1 - 0.02], [1.95, 1.75, 1.05, 0.30])
        return np.maximum.reduce([(lim - a) * 0.12 * h, low * h - X[:, 2], X[:, 2] - (z1 - 0.002) * h, np.abs(X[:, 0]) - (r[2] + 0.085) * h])
    sw = c.SkirtBones(cr, 0.25, z0, low)

    def wt(V):
        W = B.weights(V)
        k = smoothstep(z0 + 0.75 * T, z0 + 0.45 * T, V[:, 2] / h)[:, None]     # below the shoulders the cape forgets the arms
        S = np.zeros_like(W)
        t = c.spine(cr).at(c.spine(cr).s_of(V))
        for j, b in enumerate(("hips", "spine_01", "spine_02", "chest")):
            S[:, cr.ix[b]] += t[:, j]
        q = sw.at(V)
        m = S[:, cr.ix["hips"]].copy()
        for j, b in enumerate(sw.names):
            S[:, cr.ix[b]] = m * q[:, j]
        return W * (1 - k) + S * k
    far = cr.quality == "light"                                              # thinner than its coarse grid, the cape gets holes
    cr.garment(B, region, 0.022 if far else 0.010, ("cloth", col), hem=0.004, hem_w=0.012, k=0.006, weights=wt, shell=0.018 if far else 0.012, cell=0.62 * cr.lod["cell"] * h)
    w.hoop(cr, c.without(body, "arm", "shoulder"), A(0, -0.002, z1 + 0.002) * h, c.shade(col, 0.85), 0.030 * h, 0.020 * h, 0.008 * h, tilt=12, kind="cloth")
    y = front_y(cr, body, 0, (z1 - 0.030) * h)
    cr.ball(A(0, y - 0.020 * h, (z1 - 0.030) * h), A(0.020, 0.012, 0.020) * h, ("metal", GOLD), "chest", seg=10)


def stole(cr, body, s, col, st, z0, z1, T, r, short=False):
    """A fat fur round the shoulders, crossed on the breast under a clasp, two ends hanging down."""
    h = cr.h
    B, trunk = body.pick(["top"]), c.without(body, "arm", "shoulder")
    phi = np.linspace(14, 346, 3 * cr.lod["seg"])
    P, D = cr.around(B, A(0, 0.004, z1 - 0.030) * h, phi, 0.004 * h, tilt=16)
    W = 0.5 * B.weights(P) + 0.5 * trunk.weights(P)                            # half of it goes with a lifted arm, half stays on the back
    fat = 0.72 + 0.28 * np.abs(np.sin(np.radians(phi) / 2)) ** 0.5
    cr.hem(P, unit(D + A(0, 0, 0.55)), 0.080 * h, 0.044 * h * fat, ("fur", col), W, closed=False)
    for x, low, out in ((1, 0.26, 0.020), (-1, 0.36, 0.012)):
        zz = np.linspace(z1 - 0.055, z0 + low * T, 8)
        xx = np.interp(np.linspace(0, 1, 8), [0, 0.25, 1], [0.030, -0.006, -0.034]) * x
        Q = A([[a * h, float(trunk.trace(A(a * h, 0, z * h), A([[0, -1, 0]]), h)[0]) * -1 - out * h, z * h] for a, z in zip(xx, zz)])
        w8 = np.interp(np.linspace(0, 1, 8), [0, 0.8, 1], [0.030, 0.036, 0.022]) * h
        cr.rod(Q, w8, 0.62 * w8, ("fur", col), lambda V: trunk.weights(V), up=(0, -1, 0), zone="trim")
    y = front_y(cr, trunk, 0, (z1 - 0.085) * h)
    cr.ball(A(0, y - 0.050 * h, (z1 - 0.085) * h), A(0.019, 0.012, 0.019) * h, ("metal", GOLD), "chest", seg=10)


def vest(cr, body, s, col, st, z0, z1, T, r, short=False):
    h = cr.h
    B, arm = c.sleeveless(cr, body.pick(["top", "legs"]), z0 + 0.56 * T, (z0 + 0.60 * T, 0.004), (z1, -0.022))

    def region(X):
        z = X[:, 2] / h
        half = np.interp(z, [z0, z0 + 0.12 * T, z0 + 0.5 * T, z1 - 0.02], [0.045, 0.010, 0.010, 0.050])
        front = np.where(X[:, 1] < 0, half * h - np.abs(X[:, 0]), -h)
        return np.maximum.reduce([(z0 + 0.02) * h - X[:, 2], X[:, 2] - (z1 - 0.02) * h, arm(X), front])
    cr.garment(B, region, 0.010, ("cloth", col), hem=0.004, hem_w=0.010, k=0.008, weights=c.vest_weights(cr, body, ["top"], bottom=z0 + 0.56 * T), cell=0.5 * cr.lod["cell"] * h)
    for z in (0.18, 0.32, 0.46):
        c.button(cr, B, 0.016 * h, (z0 + z * T) * h, 0.010 * h, GOLD, "metal", ["top"], 0.012 * h, seg=10)


def penguin_body(cr, s, torso, own):
    h, sp = cr.h, c.spine(cr)
    U = lambda *v: A(*v) * h
    body = cr.clay()
    body.tube("egg", [U(0, 0.008, 0.235), U(0, 0, 0.36), U(0, 0, 0.50), U(0, 0, 0.635)], A(torso) * h, sp, 0, "egg", squash=((0, 1, 0), 0.93))
    body.tube("tailroot", [U(0, 0.14, 0.13), U(0, 0.265, 0.075)], A(0.060, 0.012) * h, {"hips": 0.5, "tail_01": 0.5}, 0.05 * h, "egg", squash=((0, 0, 1), 0.55))
    c.legs(cr, body, (0.080, 0.060), "leg", 0.03)
    body.floor(0.010 * h, 0.01 * h)

    def tint(P, N, tags, C):
        q = P / h
        a = np.abs(np.arctan2(q[:, 0], -q[:, 1]))
        lim = np.interp(q[:, 2], [0.0, 0.12, 0.35, 0.60, 0.70], [0.85, 1.02, 1.02, 0.78, 0.62])
        return np.where((tags == "leg")[:, None], C, c.mixc(s.fur, "#F8F6F0", smoothstep(lim + 0.05, lim - 0.05, a)))
    cr.solid(body, {"egg": ("fur", s.fur), "leg": ("skin", "#F0922A")}, tint=tint)
    c.flippers(cr, s.fur, c.mixc(s.fur, "#F8F6F0", 0.5), radii=(0.040, 0.060, 0.064, 0.054, 0.024))
    c.foot(cr, "#F0922A", kind="skin", wide=0.36, high=0.45, toes=3, toe_r=0.34)
    return body


def owl_body(cr, s, torso, own):
    """A barrel of feathers with wings instead of arms."""
    h, sp = cr.h, c.spine(cr)
    U = lambda *v: A(*v) * h
    r = A(torso) * s.fat
    pale = s.mark == "heart"
    body = cr.clay()
    body.tube("torso", [U(0, 0.018, 0.215), U(0, 0, 0.32), U(0, -0.012, 0.43), U(0, -0.002, 0.545)], r * h, sp, 0, "top", squash=((0, 1, 0), 0.92))
    c.legs(cr, body, (0.068, 0.055, 0.036), "top", 0.04)
    dark = c.shade(s.fur, 0.62)

    def tint(V, N, tags, C):
        q = V / h
        a = np.abs(np.arctan2(q[:, 0], -q[:, 1]))
        front = smoothstep(1.15, 0.95, a)
        row = np.floor(q[:, 2] / 0.048)
        spot = smoothstep(0.55, 0.85, np.sin(q[:, 0] * 78 + math.pi * (row % 2))) * smoothstep(0.35, 0.8, np.sin(q[:, 2] / 0.048 * 2 * math.pi))
        C = c.mixc(s.fur, "#F6EEDF" if pale else LIGHT, front)
        return C + (c.lin(dark) - C) * ((0.25 if pale else 0.75) * spot * front)[:, None]
    cr.solid(body, {"top": ("fur", s.fur)}, tint=tint)
    c.flippers(cr, c.shade(s.fur, 0.86), c.mixc(s.fur, LIGHT, 0.6), radii=(0.060, 0.102, 0.118, 0.108, 0.066, 0.020), flat=0.30)
    c.foot(cr, "#E0A23E", kind="skin", wide=0.27, high=0.62, toes=3, toe_r=0.40)
    w.feather(cr, [U(0, 0.10, 0.19), U(0, 0.185, 0.12), U(0, 0.250, 0.060)], 0.080 * h, 0.022 * h, dark, {"tail_01": 0.6, "hips": 0.4}, up=(0, 1, 0))
    if s.over:
        st = [own(x) for x in s.over[2]]
        poncho(cr, body, s, own(s.over[1]), st, 0.135, 0.555, 0.42, r, short=True)
    return body


# ------------------------------------------------------------------------------------------------ heads (K = head height)
def frame(cr, s):
    hc = A(cr.L["head_centre"])
    fw, fh, fl = s.face
    K = s.K
    return hc, K, (lambda x, y, z: hc + A(x * fw, y, z * fh) * K), (lambda x, y, z: A(x * fw, y, z * fh) * K)


# lids of the villagers in degrees (inner corner, middle, outer corner; upper lid, lower lid), for an iris of about 52 degrees
SOFT = {"open": ((41, 46, 34), (-33, -41, -36)), "wide": ((53, 58, 46), (-38, -46, -40)), "smile": ((37, 43, 29), (-18, -24, -22)), "grin": ((33, 41, 28), (-14, -19, -17)), "brow_sad": ((43, 39, 12), (-34, -42, -36)),
        "brow_up": ((46, 52, 39), (-35, -43, -38)), "brow_down": ((10, 28, 34), (-32, -38, -34)), "cheek_puff": ((32, 42, 32), (-28, -34, -29))}


def brow_color(fur, k):
    """Brows are darker than the fur; on dark fur they are lighter, or nobody sees them move (00, 22 Dec)."""
    return c.shade(fur, k) if sum(c.lin(fur)) > 0.35 else c.hexed(c.mixc(fur, "#D8CCD0", 0.50))


def common(cr, s, H, K, hc, brow, **eye):
    """Eyes, brows and what grows round the mouth, with this person's own settings."""
    tilt, thick = s.brow or (-0.32, 0.12)
    base = dict(iris=s.iris, size=0.72, pupil=0.42, gaze_light=2.2, yaw=9, glint=0.13, rim_w=0.85, lash=s.lash or 0.0, sleepy=s.sleepy or 0.0, slit=s.slit or 1.0)
    base.update(eye)
    base["size"] = s.iris_size or base["size"]
    # the iris fills the opening and the lids cut a little off it, as on Marmalade. With white all round it everybody stared (00, 22 Dec)
    k = min(max(1.22 * base["size"], 0.88), 1.0) / base["size"]
    base.update(size=base["size"] * k, pupil=base["pupil"] * k * 1.05, glint=0.175, rim_w=max(1.45, base["rim_w"] * 1.4))
    base["lids"] = {**SOFT, **{k_: v for k_, v in (base.get("lids") or {}).items() if k_ != "open"}}
    if s.lids:                                                                # degrees at the inner corner, the middle, the outer corner: upper lid, lower lid (+ = up)
        lids = dict(base.get("lids") or {})
        lids["open"] = tuple(tuple(a + b for a, b in zip(row, more)) for row, more in zip(lids.get("open", H.LIDS["open"]), s.lids))
        base["lids"] = lids
    H.eyes(**base)
    if s.tooth:
        H.tooth(*s.tooth)
    H.brows(brow, **{**dict(high=1.56, wide=0.78, thick=thick, arch=0.26, inner=-0.66, tilt=tilt), **(s.browkw or {})})


def dotted(s, hc, K, tint):
    """The paint of a face with this person's freckles on it. s.dots: (x, z) from the middle of the head, in head heights; s.dot_size."""
    rosy = {"cat": 0.30, "mouse": 0.42, "bear": 0.22, "fox": 0.16}.get(s.species, 0.0)

    def f(P, N):
        C, q = np.array(tint(P, N)), (P - hc) / K
        blush = np.exp(-(((np.abs(q[:, 0]) - 0.31) / 0.10) ** 2 + ((q[:, 2] + 0.19) / 0.07) ** 2)) * (q[:, 1] < 0)
        C += (c.lin("#F58A92") - C) * (rosy * blush * (0.35 if sum(c.lin(s.fur)) < 0.35 else 1.0))[:, None]                # on dark fur a blush looks like a bruise
        if not s.dots:
            return C
        for x, z in s.dots:
            k = smoothstep(1.0, 0.55, np.hypot(q[:, 0] - x, q[:, 2] - z) / (s.dot_size or 0.017)) * (q[:, 1] < 0)
            C += (c.lin(c.shade(s.fur, 0.42)) - C) * (0.85 * k)[:, None]
        return C
    return f


def after(cr, s, H, K, hc, head):
    if s.glasses:
        w.glasses(cr, H, s.glasses)
    if s.tache:
        w.moustache(cr, H, K, s.tache, wide=0.34 if s.species != "bear" else 0.44, fat=0.060 if s.species != "bear" else 0.080)
    if s.beard:
        w.beard(cr, H, K, s.beard, long=0.40, wide=0.17)
    if not s.hat:
        return
    kind, col = s.hat[0], s.hat[1] or s.coatc
    trim = s.hat[2] if len(s.hat) > 2 else CREAM
    size = {"rabbit": 0.80, "fox": 0.86, "bear": 0.92}.get(s.species, 1.0)
    if kind == "bobble":
        w.knit_hat(cr, head, col, trim, hc[2] + 0.24 * K, tilt=-12, back=0.0, off=0.006, tall=0.85, band=0.075 * K / cr.h, puff=1.0, pom=trim, pom_r=0.13 * K / cr.h, ribs=16, wide=0.95, cone=0.55)
    elif kind == "slouch":
        w.knit_hat(cr, head, col, c.shade(col, 0.85), hc[2] + 0.24 * K, tilt=-14, off=0.008, tall=1.0, band=0.085 * K / cr.h, puff=1.6, ribs=16, wide=1.05, cone=0.38)
    elif kind == "beret":
        w.beret(cr, head, hc, K, col)
    elif kind == "top":
        w.top_hat(cr, head, hc, K, col, trim, r=0.27 * size)
    elif kind == "wide":
        w.top_hat(cr, head, hc, K, col, trim, r=0.30 * size, tall=0.30, brim=2.15)
    elif kind == "cap":
        w.flat_cap(cr, head, hc, K, col, r=0.42 * size, y=-0.06)
    elif kind == "muffs":
        at = {"rabbit": (0.02, -0.04), "mouse": (0.02, -0.10), "fox": (0.02, -0.06)}.get(s.species, (0.02, -0.05))
        w.muffs(cr, head, hc, K, col, trim, at, size=0.17)
    elif kind == "wreath":
        w.wreath(cr, head, hc, K, col, RED, z=0.27)
    elif kind == "bow":
        p, d = w.on_top(cr, head, hc, -0.55, -0.25)
        for x in (1, -1):
            u = A(0.8 * x, 0, 0.55 * x)
            q = [p, p + (u * 0.12 + d * 0.06 + A(0, 0, 0.05)) * K, p + (u * 0.24 + d * 0.05) * K, p + (u * 0.26 + d * 0.02) * K]
            cr.rod(g.curve(q, 9), A(0.03, 0.07, 0.10, 0.12, 0.13, 0.135, 0.135, 0.13, 0.11) * K, 0.035 * K, ("cloth", col), "head", up=(0, -1, 0), power=2.6, seg=12, bulge=0.3)
        cr.ball(p + d * 0.03 * K, A(0.055, 0.05, 0.06) * K, ("cloth", c.shade(col, 0.8)), "head", seg=10)
    elif kind in ("hood", "kerchief"):
        ker = kind == "kerchief"
        if ker:
            w.hood(cr, head, hc, K, col, thick=0.045, low=-0.40)
            y = float(head.trace(A(0, hc[1], hc[2] - 0.20 * K), A([[0, 1, 0]]), cr.h)[0]) + hc[1]
            q = A(0, y + 0.03 * K, hc[2] - 0.16 * K)                          # the corner of the cloth hangs down behind
            cr.rod([q, q + A(0, 0.030, -0.16) * K, q + A(0, 0.035, -0.34) * K, q + A(0, 0.060, -0.52) * K], A(0.30, 0.24, 0.13, 0.02) * K, 0.022 * K, ("cloth", col), "head", up=(0, 1, 0), seg=12, power=2.8)
        else:                                                                 # from behind a smooth hood is a balloon (00, 22 Dec): ribs, fur round the face, a bobble, ears that come out
            w.hood(cr, head, hc, K, col, thick=0.060, low=-0.46, kind="knit", ribs=16, brim=SNOW, pom=SNOW)
        if ker:                                                               # tied under the chin
            y = front_y(cr, head, 0, hc[2] - 0.40 * K) - 0.02 * K
            q = A(0, y, hc[2] - 0.42 * K)
            for x in (1, -1):
                cr.rod(g.curve([q, q + A(x * 0.12, -0.04, 0.0) * K, q + A(x * 0.22, -0.03, -0.13) * K], 9), A(0.03, 0.05, 0.06, 0.07, 0.075, 0.075, 0.07, 0.06, 0.04) * K, 0.025 * K, ("cloth", col), "jaw", up=(0, -1, 0), seg=10, power=2.6)
            cr.ball(q - A(0, 0.03, 0) * K, A(0.05, 0.045, 0.05) * K, ("cloth", c.shade(col, 0.85)), "jaw", seg=10)


def pointed_ear(cr, s, K, half, inner, tips=None, cup=0.42, prof=((0, 0.20, 0.45, 0.75, 1), (0.92, 1.0, 0.80, 0.42, 0.05))):
    e0, e1, e2 = A(cr.L["ear_01.L"][0]), A(cr.L["ear_01.L"][1]), A(cr.L["ear_02.L"][1])
    c.ear(cr, [e0 - 0.22 * (e2 - e0), e1, e2], lambda t: half * K * np.interp(t, *prof), cr.line("ear_01.L", "ear_02.L"), s.earc or s.fur, inner, cup=cup, thick=0.035 * K, face=(0.30, -1, 0.05), tips=tips, both=True, margin=0.80)


def cat_head(cr, s):
    hc, K, P_, R_ = frame(cr, s)
    fl, mu = s.face[2], s.muzzle or 1.0
    head = cr.clay()
    head.ell("skull", P_(0, 0.03, 0.02), R_(0.550, 0.470, 0.460), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", P_(x * 0.27, -0.10, -0.185), R_(0.285, 0.260, 0.205), "head", 0.14 * K, "head")
        head.ell(f"pad{x}", P_(x * 0.078 * mu, -0.395 * fl, -0.170), R_(0.130 * mu, 0.120, 0.098), "head", 0.07 * K, "head")
    head.ell("chin", P_(0, -0.35 * fl, -0.285), R_(0.115, 0.110, 0.075), "jaw", 0.08 * K, "head")
    mz = hc[2] - 0.225 * K * s.face[1]
    H = c.Head(cr, head, P_(0, -0.06, -0.12), mz, 0.150 * mu * K, curl=s.curl or 0.34, jaw=1.15)
    H.mouth_shapes(cheeks=0.6)
    H.mouth_inside(teeth="#FFFBF2", teeth_h=0.22, teeth_w=0.62)
    dark = c.shade(s.fur, 0.50)
    face_dark = sum(c.lin(s.fur)) < 0.3
    common(cr, s, H, K, hc, brow_color(s.fur, 0.50), lid=c.shade(s.fur, 0.92) if not face_dark else c.hexed(c.mixc(s.fur, "#C9BEDC", 0.42)), **({} if not face_dark else dict(pale=0.40, rim="#0E080C", lids={"blink": ((-23, -17, -27), (-24, -18, -28))})))
    H.nose(hc[2] - 0.125 * K, A(0.052, 0.036, 0.034) * K, PINK if not face_dark or s.mark != "plain" else "#5A3A40", tri=0.5)
    H.whiskers("#F6F2EA", 0.40 * K, mz + 0.05 * K, x=1.1)

    def tint(P, N):
        q = (P - hc) / K
        ax, fr = np.abs(q[:, 0]) / s.face[0], q[:, 1] < 0.0
        muzzle = smoothstep(1.10, 0.88, np.linalg.norm((np.stack([ax, q[:, 1], q[:, 2]], 1) - A(0, -0.42, -0.215)) / A(0.27, 0.35, 0.20), axis=1))
        C = np.broadcast_to(c.lin(s.fur), P.shape).copy()
        if s.mark == "tabby":
            st = np.maximum(smoothstep(0.35, 0.6, np.cos(ax * 34)) * smoothstep(0.13, 0.22, q[:, 2]) * smoothstep(0.24, 0.18, ax), smoothstep(0.35, 0.6, np.sin(q[:, 2] * 40 + ax * 6)) * smoothstep(0.38, 0.46, ax) * (q[:, 2] < 0.12) * (q[:, 1] < 0.12))
            C += (c.lin(dark) - C) * (0.75 * st)[:, None]
        if s.mark == "mask":
            m = smoothstep(1.15, 0.65, np.linalg.norm((np.stack([ax, q[:, 1], q[:, 2]], 1) - A(0, -0.40, 0.02)) / A(0.20, 0.42, 0.24), axis=1))      # a breath of caramel on the bridge of the nose, a white muzzle: the dark mask swallowed her whole face (00, 22 Dec)
            C += (c.lin("#E3B596") - C) * (0.42 * m)[:, None]
            return C + (c.lin(LIGHT) - C) * muzzle[:, None]
        if s.mark == "patch":
            m = smoothstep(1.1, 0.95, np.hypot((q[:, 0] - 0.24) / 0.27, (q[:, 2] - 0.06) / 0.34)) * fr
            C += (c.lin("#2E2A2C") - C) * m[:, None]
        if s.mark in ("tux", "patch", "blaze"):
            blaze = smoothstep(1.1, 0.9, ax / np.interp(q[:, 2], [-0.4, -0.12, 0.05, 0.30], [0.42, 0.26, 0.060, 0.004])) * fr * (q[:, 2] < 0.30)
            muzzle = np.maximum(muzzle, blaze)
        if s.mark != "plain":
            C += (c.lin(LIGHT if not face_dark else "#E6E2F0") - C) * muzzle[:, None]
        return C
    H.finish(dotted(s, hc, K, tint), "fur", s.fur, lips="#7A4A48" if not face_dark or s.mark != "plain" else "#1A1214")
    s.earc = "#5A4238" if s.mark == "mask" else None
    pointed_ear(cr, s, K, 0.205, PINK if not face_dark else "#8E7274")
    cr.coat.update(wisp_color="#5A5058" if face_dark else "#FFEBD2")
    after(cr, s, H, K, hc, head)


def rabbit_head(cr, s):
    hc, K, P_, R_ = frame(cr, s)
    fl, mu = s.face[2], s.muzzle or 1.0
    head = cr.clay()
    head.ell("skull", P_(0, 0.03, 0.045), R_(0.420, 0.410, 0.450), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", P_(x * 0.235, -0.143, -0.203), R_(0.235, 0.235, 0.195), "head", 0.15 * K, "head")
        head.ell(f"pad{x}", P_(x * 0.078 * mu, -0.394 * fl, -0.173), R_(0.113 * mu, 0.102, 0.090), "head", 0.066 * K, "head")
    head.ell("chin", P_(0, -0.335 * fl, -0.293), R_(0.107, 0.107, 0.078), "jaw", 0.09 * K, "head")
    mz = hc[2] - 0.250 * K * s.face[1]
    H = c.Head(cr, head, P_(0, -0.06, -0.105), mz, 0.122 * mu * K, curl=0.36, jaw=1.30)
    H.mouth_shapes(cheeks=0.6, puffs=0.8)
    H.mouth_inside(teeth="#FFFBF0", teeth_h=0.70, teeth_w=0.40)
    dim = sum(c.lin(s.fur)) < 0.75
    common(cr, s, H, K, hc, c.shade(s.fur, 0.60), lid=c.shade(s.fur, 0.93) if not dim else c.hexed(c.mixc(s.fur, "#DCD6EA", 0.42)), pale=0.42 if dim else 0.0, size=0.78, pupil=0.46)
    H.nose(hc[2] - 0.120 * K, A(0.052, 0.036, 0.037) * K, PINK, tri=0.6)
    H.whiskers("#FFFFFF", 0.38 * K, mz + 0.066 * K, x=1.25)

    def tint(P, N):
        q = (P - hc) / K
        m = smoothstep(0.300, 0.200, np.linalg.norm((q - A(0, -0.400, -0.210)) / A(1.15, 1.2, 0.9), axis=1))
        ax = np.abs(q[:, 0])
        blush = np.exp(-(((ax - 0.31) / 0.095) ** 2 + ((q[:, 2] + 0.185) / 0.066) ** 2)) * (q[:, 1] < 0)
        C = c.mixc(s.fur, LIGHT, m)
        return C + (c.lin("#F29A8E") - C) * (0.35 * blush)[:, None]
    H.finish(dotted(s, hc, K, tint), "fur", s.fur, lips="#8A5048")
    prof = lambda t: 0.150 * K * np.interp(t, [0, 0.12, 0.35, 0.62, 0.85, 0.95, 1.0], [0.62, 0.78, 1.0, 0.98, 0.66, 0.40, 0.12])
    for side, x in (("L", 1), ("R", -1)):
        a, b, d = A(cr.L[f"ear_01.{side}"][0]), A(cr.L[f"ear_01.{side}"][1]), A(cr.L[f"ear_02.{side}"][1])
        P = [a - (b - a) * 0.15, a + (b - a) * 0.45, b, b + (d - b) * 0.5, d]
        face = (0.25 * x, -1, 0.15) if s.ears != "lop" else (0.9 * x, -0.45, 0.25)
        c.ear(cr, P, prof, cr.line(f"ear_01.{side}", f"ear_02.{side}", blend=0.5), s.fur, PINK, cup=0.45, thick=0.030 * K, face=face, rows=int(1.5 * cr.lod["seg"]))
    after(cr, s, H, K, hc, head)


def mouse_head(cr, s):
    hc, K, P_, R_ = frame(cr, s)
    fl, mu = s.face[2], s.muzzle or 1.0
    head = cr.clay()
    head.ell("skull", P_(0, 0.017, 0.025), R_(0.500, 0.450, 0.470), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", P_(x * 0.235, -0.18, -0.230), R_(0.275, 0.238, 0.205), "head", 0.20 * K, "head")
    head.ell("muzzle", P_(0, -0.440 * fl, -0.215), R_(0.145 * mu, 0.180, 0.110), "head", 0.12 * K, "head")
    mz = hc[2] - 0.290 * K * s.face[1]
    H = c.Head(cr, head, P_(0, -0.04, -0.13), mz, 0.123 * mu * K, curl=0.30, jaw=1.2)
    H.mouth_shapes(cheeks=0.7)
    H.mouth_inside(teeth="#FFF9EC", teeth_h=0.42, teeth_w=0.32)
    common(cr, s, H, K, hc, c.shade(s.fur, 0.50), lid=c.shade(s.fur, 0.92), pupil=0.44, gaze_light=2.4)
    H.nose(hc[2] - 0.190 * K, A(0.058, 0.045, 0.042) * K, PINK)
    H.whiskers("#F4F0EC", 0.36 * K, mz + 0.06 * K, x=0.95)

    def tint(P, N):
        q = (P - hc) / K
        m = smoothstep(0.29, 0.19, np.linalg.norm((q - A(0, -0.45, -0.255)) / A(1.15, 1.2, 0.85), axis=1))
        ax = np.abs(q[:, 0])
        blush = np.exp(-(((ax - 0.33) / 0.105) ** 2 + ((q[:, 2] + 0.245) / 0.076) ** 2)) * (q[:, 1] < 0)
        C = c.mixc(s.fur, LIGHT, m)
        return C + (c.lin("#F29A9A") - C) * (0.40 * blush)[:, None]
    H.finish(dotted(s, hc, K, tint), "fur", s.fur, lips="#8A4A50")
    e0, e2 = A(cr.L["ear_01.L"][0]), A(cr.L["ear_02.L"][1])
    d = e2 - e0
    c.round_ear(cr, e0 - 0.18 * d, e2, 0.33 * (s.ear_size or 1.0) * K, cr.line("ear_01.L", "ear_02.L"), s.fur, PINK, face=(0.22, -1, 0.0))
    after(cr, s, H, K, hc, head)


def fox_head(cr, s):
    hc, K, P_, R_ = frame(cr, s)
    fl, mu = s.face[2], s.muzzle or 1.0
    dark = c.shade(s.fur, 0.32)
    head = cr.clay()
    head.ell("skull", P_(0, 0.062, 0.044), R_(0.462, 0.444, 0.418), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", P_(x * 0.293, -0.062, -0.160), R_(0.249, 0.249, 0.196), "head", 0.18 * K, "head")
        head.tube(f"ruff{x}", [P_(x * 0.311, 0.018, -0.133), P_(x * 0.590, 0.110, -0.250)], A(0.196, 0.022) * K, "head", 0.13 * K, "head")
    ln = 0.84 if s.child else 1.0
    head.tube("muzzle", [P_(0, -0.244, -0.098), P_(0, -0.578 * fl * ln, -0.169), P_(0, -0.860 * fl * ln, -0.204)], A(0.249, 0.170 * mu, 0.108 * mu) * K, "head", 0.18 * K, "head")
    head.tube("jawline", [P_(0, -0.222, -0.258), P_(0, -0.690 * fl * ln, -0.302)], A(0.160, 0.085) * K, "jaw", 0.07 * K, "head")
    mz = hc[2] - 0.269 * K * s.face[1]
    H = c.Head(cr, head, P_(0, -0.244, -0.187), mz, 0.200 * K, curl=0.28, jaw=0.95, chin=(0.6, 1.6))
    H.mouth_shapes(cheeks=0.45, puffs=0.6)
    H.mouth_inside(teeth="#FBF6EA", teeth_h=0.26, teeth_w=0.70, tongue_w=0.32, tip=0.75, tongue_h=0.09)
    common(cr, s, H, K, hc, dark, lid=c.shade(s.fur, 0.88), size=0.70, pupil=0.36, slit=0.78, yaw=14, rim_w=1.0)
    H.nose(hc[2] - 0.165 * K * s.face[1], A(0.084, 0.068, 0.064) * K, "#1A1010", tri=0.4, out=0.5)

    def tint(P, N):
        q = (P - hc) / K
        ax = np.abs(q[:, 0])
        low = smoothstep(0.018, -0.098, q[:, 2] + 0.089 - 0.42 * np.maximum(ax - 0.133, 0) + 0.10 * np.minimum(q[:, 1] + 0.44, 0)) * smoothstep(0.33, 0.13, q[:, 1])
        return c.mixc(s.fur, LIGHT, low)
    H.finish(dotted(s, hc, K, tint), "fur", s.fur, lips="#3A1A14")
    pointed_ear(cr, s, K, 0.240 * (0.6 + 0.4 * (s.ear_size or 1)), "#F2D8C2", tips=dark)
    after(cr, s, H, K, hc, head)


def bear_head(cr, s):
    hc, K, P_, R_ = frame(cr, s)
    fl, mu = s.face[2], s.muzzle or 1.0
    light = c.mixc(s.fur, LIGHT, 0.55 if sum(c.lin(s.fur)) > 0.35 else 0.78)
    head = cr.clay()
    head.ell("skull", P_(0, 0.05, 0.026), R_(0.530, 0.490, 0.460), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", P_(x * 0.290, -0.128, -0.185), R_(0.295, 0.310, 0.260), "head", 0.21 * K, "head")
        head.ell(f"pad{x}", P_(x * 0.105 * mu, -0.520 * fl, -0.128), R_(0.190 * mu, 0.200, 0.150), "head", 0.12 * K, "head")
    head.ell("bridge", P_(0, -0.383, -0.068), R_(0.187, 0.290, 0.145), "head", 0.17 * K, "head")
    head.ell("lip", P_(0, -0.500 * fl, -0.300), R_(0.230, 0.205, 0.110), "jaw", 0.08 * K, "head")
    mz = hc[2] - 0.234 * K * s.face[1]
    H = c.Head(cr, head, P_(0, -0.085, -0.150), mz, 0.235 * mu * K, curl=0.22, jaw=1.1, chin=(0.7, 1.7))
    H.mouth_shapes(cheeks=0.35, puffs=0.55)
    H.mouth_inside(teeth="#F6EBD6", teeth_h=0.22, teeth_w=0.62)
    s.browkw = dict(high=1.62, wide=1.0, thick=max(0.20, (s.brow or (0, 0))[1]), out=0.45, inner=-0.70)
    common(cr, s, H, K, hc, brow_color(s.fur, 0.55), lid=c.shade(s.fur, 0.95) if sum(c.lin(s.fur)) > 0.35 else c.hexed(c.mixc(s.fur, "#D8B09A", 0.35)), pale=0.0 if sum(c.lin(s.fur)) > 0.35 else 0.42, size=0.95, pupil=0.56, gaze_light=2.6, yaw=6, glint=0.14, rim_w=1.1,
           lids={"blink": ((-14, -8, -18), (-15, -9, -19))})                    # the muzzle is high: a lower lash line would lie behind it
    H.nose(hc[2] - 0.036 * K, A(0.118, 0.086, 0.078) * K, "#1E1410", tri=0.35, out=0.30)

    def tint(P, N):
        q = (P - hc) / K
        d = q - A(0, -0.62, -0.19)
        d[:, 2] /= np.where(d[:, 2] < 0, 1.12, np.interp(np.abs(d[:, 0]), [0.06, 0.20], [0.84, 0.56]))                       # high on the bridge of the nose, low under the eyes: a shut lid lies in dark fur
        m = smoothstep(0.52, 0.29, np.linalg.norm(d / A(1.0, 1.25, 1.0), axis=1))                                             # muzzle, lower jaw and chin are one light patch with a soft edge
        return c.mixc(s.fur, light, m)
    H.finish(dotted(s, hc, K, tint), "fur", s.fur, lips="#3A1E16")
    e0, e2 = A(cr.L["ear_01.L"][0]), A(cr.L["ear_02.L"][1])
    c.ear(cr, [e0 - 0.35 * (e2 - e0), e2], lambda t: 0.160 * (s.ear_size or 1.0) * K * c.rounded(t, 0.7), cr.line("ear_01.L", "ear_02.L"), s.fur, c.hexed(c.mixc(light, "#8F5F50", 0.6)), cup=0.40, thick=0.044 * K, face=(0.15, -1, 0), both=True, margin=0.78)
    after(cr, s, H, K, hc, head)


def owl_head(cr, s):
    hc, K, P_, R_ = frame(cr, s)
    heart = s.mark == "heart"
    dark, beakc = c.shade(s.fur, 0.60), "#E0A23E" if not heart else "#E9B9A0"
    head = cr.clay()
    head.ell("skull", P_(0, 0.019, 0.014), R_(0.560, 0.460, 0.475), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"disc{x}", P_(x * 0.225, -0.250, -0.023), R_(0.295, 0.212, 0.298), "head", 0.12 * K, "head")
    y0 = -float(head.trace(P_(0, 0, -0.14), A([[0, -1, 0]]), cr.h)[0] - hc[1] + P_(0, 0, 0)[1]) / K
    y0 = (front_o(head, P_(0, 0, -0.14), cr.h) - hc[1]) / K
    head.tube("beak_up", [P_(0, y0 + 0.070, -0.070), P_(0, y0 - 0.075, -0.144), P_(0, y0 - 0.092, -0.251)], A(0.082, 0.075, 0.024) * K, "head", 0.010 * K, "beak")
    head.tube("beak_low", [P_(0, y0 + 0.047, -0.228), P_(0, y0 - 0.042, -0.247)], A(0.064, 0.033) * K, "jaw", 0.012 * K, "beak")
    H = c.Head(cr, head, P_(0, -0.14, -0.140), hc[2] - 0.2105 * K * s.face[1], 0.072 * K, curl=0.14, jaw=1.15, beak="beak")
    H.mouth_shapes(cheeks=0.5, smile=0.7, puffs=1.6)
    H.mouth_inside(tongue_w=0.40)
    s.browkw = dict(high=1.36, wide=1.0, inner=-0.70, move=0.5) if not heart else dict(high=1.25, wide=1.0, inner=-0.70, move=0.3)      # raised brows went through headscarf and cap
    common(cr, s, H, K, hc, dark, lid=s.fur, size=0.80 if not heart else 0.92, pupil=0.38 if not heart else 0.60, gaze_light=1.9 if not heart else 2.8, yaw=8, lids={"open": ((66, 69, 52), (-46, -58, -46))})

    def tint(P, N):
        q = (P - hc) / K
        ax, z = np.abs(q[:, 0]) / s.face[0], q[:, 2]
        if heart:                                                             # a barn owl's heart, white with a brown edge
            d = np.maximum(np.hypot((ax - 0.20) / 0.285, (z - 0.06) / 0.300), 0) * (z > -0.02) + (z <= -0.02) * (ax / np.interp(z, [-0.46, -0.30, -0.02], [0.02, 0.26, 0.47]))
        else:
            d = np.hypot(ax - 0.228, z + 0.014) / 0.290
        face = smoothstep(1.03, 0.96, d) * (q[:, 1] < -0.05)
        ring = np.exp(-((d - 1.05) / 0.05) ** 2) * (q[:, 1] < -0.05)
        C = c.mixc(s.fur, "#FBF5EA" if heart else LIGHT, face)
        return C + (c.lin(dark) - C) * (0.8 * ring)[:, None]
    H.finish(dotted(s, hc, K, tint), "fur", s.fur, beak=("horn", beakc))
    if s.ear_size != 0.0:
        e0, e2 = A(cr.L["ear_01.L"][0]), A(cr.L["ear_02.L"][1])
        w.feather(cr, [e0 - 0.4 * (e2 - e0), e0 + 0.5 * (e2 - e0), e2], 0.10 * K, 0.06 * K, dark, cr.line("ear_01.L", "ear_02.L"), both=True)
    after(cr, s, H, K, hc, head)


def front_o(clay, o, far):
    return float(o[1] - clay.trace(o, A([[0, -1, 0]]), far)[0])


def penguin_head(cr, s):
    hc, K, P_, R_ = frame(cr, s)
    head = cr.clay()
    head.ell("skull", P_(0, 0, 0), R_(0.480, 0.465, 0.500), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", P_(x * 0.206, -0.183, -0.172), R_(0.244, 0.239, 0.222), "head", 0.17 * K, "head")
    y0 = (front_o(head, P_(0, 0, -0.078), cr.h) - hc[1]) / K
    head.tube("beak_up", [P_(0, y0 + 0.083, -0.050), P_(0, y0 - 0.090, -0.067), P_(0, y0 - 0.200, -0.111)], A(0.120, 0.093, 0.033) * K, "head", 0.011 * K, "beak", squash=((0, 0, 1), 0.68))
    head.tube("beak_low", [P_(0, y0 + 0.056, -0.144), P_(0, y0 - 0.145, -0.139)], A(0.099, 0.036) * K, "jaw", 0.017 * K, "beak", squash=((0, 0, 1), 0.60))
    H = c.Head(cr, head, P_(0, -0.14, -0.083), hc[2] - 0.121 * K * s.face[1], 0.130 * K, curl=0.24, jaw=0.95, beak="beak")
    H.mouth_shapes(cheeks=0.35, smile=0.65, puffs=0.7)
    H.mouth_inside(tongue_w=0.42)
    common(cr, s, H, K, hc, s.fur, lid="#F8F6F0", size=0.74, pupil=0.44)

    def tint(P, N):
        q = (P - hc) / K
        ax = np.abs(q[:, 0])
        d = np.minimum(np.hypot((ax - 0.194) / 0.239, (q[:, 2] - 0.017) / 0.300), np.hypot(ax / 0.375, (q[:, 2] + 0.305) / 0.292))
        return c.mixc(s.fur, "#F8F6F0", smoothstep(1.06, 0.94, d) * (q[:, 1] < 0.05))
    H.finish(dotted(s, hc, K, tint), "fur", s.fur, beak=("skin", "#F0922A"))
    after(cr, s, H, K, hc, head)


HEADS = {"cat": cat_head, "rabbit": rabbit_head, "mouse": mouse_head, "fox": fox_head, "bear": bear_head, "owl": owl_head, "penguin": penguin_head}
