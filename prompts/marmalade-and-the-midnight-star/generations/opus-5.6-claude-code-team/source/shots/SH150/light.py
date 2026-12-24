"""08. SH150 light. The star is gold on the two of them and on the houses round it; the snow is white from the moon and blue-violet in the shade, so that the roofs have a form (lib/dp_look.py). Levels are brightness on white (lib/dp_light.py)."""
from lib import dp_light as L, dp_look as C, hero_path as hp, stage


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(star=2.1, reach=70.0, moon=4.6, windows=0.9)
    C.skylight(r, 0.25)
    C.blue_shade(r, 0.4)
    C.air(r)
    C.great_tree(r, 1.1, 0.10, colour="#FFDFAE")                    # a warm heart in a blue valley: the ring round the tree is the warmest and brightest place (08n1 was white and blue all over)
    r.dawn(level=0.08, radius=1000)
    head = hp.track("head", a, b, 5)
    C.him(r, head, 0.65, 1.1, 0.13, warm=2.8)
    C.friends(r, head, ("CHR_pip",), 0.55, 1.8, key_colour="#FFCF96")
    s, p, _ = stage.ridge()
    r.face(("CHR_marmalade", "CHR_pip"), (s + p) / 2 + (0, 0, 0.6), key=0.30, rim=1.6, eye=0.0, side=-1, rim_colour=L.STAR_GOLD)
