"""PRP_gingerstar: a gingerbread star with a face, 0.12 m, origin in its middle, front to -Y."""
from ginger import star
from lib import mat_lib
from p7 import Prop

ASSET_ID = "PRP_gingerstar"


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    G = mat_lib.get
    k.mats += [G("gingerbread", size=0.5), G("icing"), G("icing", color="#D8323C")]
    star(k, 0, 1, 2)
    P.put(k, "star", angle=50)
    return P.col
