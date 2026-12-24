"""08. SH110 light. The burning star is the key over the square: white snow with a blue-violet shade, as in the waltz that follows (SH120). It stands behind and to the left of the drift, so the snow has a light side and a dark side.
A warm lamp for his fur, a cool edge from the other side; the friends round him half a stop less. No gold on the floor: it made sand of the snow (00). Levels are brightness on white (lib/dp_light.py)."""
import numpy as np

from lib import dp, dp_light as L, dp_look as C, hero_path as hp

FRIENDS = ("CHR_pip", "CHR_hazel", "CHR_bramble", "CHR_fergus", "CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C")


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(star=0.25, tree=0.25, lamps=0.6, moon=2.0, reach=32.0)
    C.skylight(r, 0.12)
    C.air(r)
    C.blue_shade(r, 0.5)
    C.star_key(r, 1.10, 1.1, 0.16)                               # snow 1.25 until 00:02: the floor was 214 instead of 170 to 200 (00)
    r.bulbs(0.5, tree=True, square=True, walls=0.35, soft=True)
    head = hp.track("head", a, b, 4)
    C.him(r, head, 0.6, 2.2, 0.18, warm=1.6)
    # the thumb (f2174-2182): white on a white paw, so it gets a gold edge from above and behind, as from the star; it comes while the arm is still in the snow and goes with the paw (09, 08-from-09-sh110-thumb-light.md)
    F = np.arange(a, b + 1)
    C._put(r, "thumb", "CHR_marmalade", np.asarray(head), L.A((-1.5, 0.2, 1.9)), "#FFD9A0", 3.2 * dp.ramp(F, 2160, 2173) * (1 - dp.ramp(F, 2184, 2196)), 0.4, 1, None)
    C.friends(r, head, FRIENDS, 0.4, 1.8)
    away = r.back * (1, 1, 0)
    r.behind([i for i in objs if i.startswith("CRD_")], r.cam * (1, 1, 0) - away * 6.0 + (0, 0, 0.6), left=2.6, right=2.6, front=0.22, colours=("#6FA8FF", "#FF8FC0", "#FFF0E0"), back=6.5, across=5.0, high=3.2, size=2.0)
