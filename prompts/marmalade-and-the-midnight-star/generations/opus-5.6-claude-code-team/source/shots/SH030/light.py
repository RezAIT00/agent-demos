"""08. SH030 light. Street lamps are off until he taps them; the shop windows are the key, from behind. Our own key is low so that each new lamp counts. Snow white in the light, blue-violet in the shade (lib/dp_look.py). Levels are brightness on white (lib/dp_light.py)."""
import numpy as np

from lib import dp_light as L, dp_look as C, hero_path as hp, stage


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(reach=24.0, lamps=1.25, windows=0.96, moon=1.8)
    C.skylight(r, 0.2)
    C.blue_shade(r, 0.6)
    C.air(r)
    C.from_above(r, 0.28, 0.0)                                     # lamps and coloured walls make the snow rose; this light from high above has a trace of green in it
    head = hp.track("head", a, b, 5)
    C.him(r, head, 0.6, 2.2, 0.15, key_colour="#FFC48A")
    C.friends(r, head, ("CHR_pip", "CHR_bramble"), 0.4, 1.8)
    # Hazel is cream all over and had one flat value (00): her light comes from the side, close and small, so that cheek and ear have a shadow side
    her = np.array([np.append(np.asarray(stage.HAZEL_030.at(f)[0], float)[:2], 1.05) for f in range(a, b + 1)])
    C.him(r, her, 0.0, 1.8, 0.0, who="CHR_hazel")
    r.lamp("side_hazel", "AREA", "#FFD2A0", 0.62 * L.math.pi ** 2 * 2.8 ** 2, at=her + r.right * (1, 1, 0) * 2.2 + r.back * (1, 1, 0) * 1.1 + (0, 0, 1.3), to=her, size=0.8, only="CHR_hazel", glossy=False)
    r.face("CHR_marmalade", hp.track("head", a, b, 6), key=0.16, rim=0.9, side=1)
