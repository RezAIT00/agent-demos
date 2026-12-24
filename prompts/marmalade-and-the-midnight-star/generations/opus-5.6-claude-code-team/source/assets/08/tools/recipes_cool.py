"""08. How blue may the cool fill be before the shadow beside his nose goes pink? For a picture made with Rig.hero(): the number is relative to what the shot has, re() gives the lamp another colour."""
import numpy as np
from core.meshkit import srgb

COOL = "#9DB8FF"
A = lambda h: np.array(srgb(h)[:3], float)
re = lambda k, new, old=COOL: k * A(new) / A(old)
land = dict(land_left=0.5, land_right=0.5, land_top=0.5)
MIX = {
    "now": dict(land),
    "cool50": dict(land, fill_cool_marmalade=0.5),
    "c_C8D6FF": dict(land, fill_cool_marmalade=re(0.75, "#C8D6FF")),
    "c_E4E6F4": dict(land, fill_cool_marmalade=re(0.7, "#E4E6F4")),
    "c_E4E6F4_snow130": dict(land, fill_cool_marmalade=re(0.55, "#E4E6F4"), fill_snow_marmalade=1.3),
    "keywide": dict(land, fill_cool_marmalade=re(0.55, "#E4E6F4"), key_b_marmalade=1.25),
}
