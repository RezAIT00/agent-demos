"""10. Wooden sledge, 0.35 m to the top of the runners' horns, 0.95 m long. Origin on the snow under the middle, front to -Y. Sit on ATT_PRP_sledge_seat (Z 0.21).
PRP_sledge_rope: 1 m long along its own +Y from the front bar. Give it a STRETCH_TO to a hand (lib/ensemble.py rope())."""
import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_sledge")
    k, n = p.kit(), k10.seg(quality, 8)
    wood, dark, iron = k.mat("wood", k10.WOOD, rough=0.6, noise=0.10), k.mat("dark", k10.DARKWOOD, rough=0.6), k.mat("iron", k10.IRON, rough=0.35, metal=0.9)
    for x in (-0.19, 0.19):
        line = [(x, 0.46, 0.018), (x, 0.10, 0.014), (x, -0.28, 0.018), (x, -0.44, 0.075), (x, -0.485, 0.185), (x, -0.43, 0.30), (x, -0.36, 0.335)]
        k.tube(f"runner{x}", *k10.curve(line, [0.017, 0.018, 0.018, 0.018, 0.017, 0.016, 0.015], quality), dark, seg=n)
        for y in (-0.22, 0.10, 0.36):
            k.tube(f"post{x}{y}", [(x, y, 0.02), (x * 0.93, y, 0.185)], [0.013, 0.012], dark, seg=n)
    for i, x in enumerate((-0.155, -0.052, 0.052, 0.155)):
        k.box(f"slat{i}", (x, 0.07, 0.195), (0.088, 0.86, 0.020), wood, bevel=0.006)
    for y in (-0.22, 0.10, 0.36):
        k.box(f"cross{y}", (0, y, 0.176), (0.40, 0.040, 0.020), dark, bevel=0.005)
    k.tube("bar", [(-0.20, -0.40, 0.315), (0.20, -0.40, 0.315)], [0.011, 0.011], iron, seg=n)
    p.mesh(k, "body")
    r = p.kit()
    r.tube("rope", [(0, 0, 0), (0, 0.5, 0), (0, 1.0, 0)], [0.007] * 3, r.mat("rope", "#C9B58A", rough=0.95), seg=6, caps=0)
    p.mesh(r, "rope", loc=(0, -0.40, 0.315)).hide_render = True
    p.att("seat", (0, 0.08, 0.205))
    return p.col
