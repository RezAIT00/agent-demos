"""08. Trial lamps for the first look over the valley, SH010 f85-245 (00-opening-valley.md). All white, level 1.0; mix.py gives level and colour (recipes_valley.py).
    t_vpool_rose _teal _gold _blue   a lamp before each house, so that the snow between them has colour one can see from afar
    t_vglow       a wide soft cone over the village: its snow one step brighter than the valley
    t_vfront      the fronts of the houses and nothing else
    t_moonrim     a thin edge from the north on mountains and firs
    t_mirror_teal _violet _rose      soft cards behind the village that only the ice sees: the aurora in it
    t_sky_*       the sky from five sides"""
import json
import math
from pathlib import Path

import bpy
import numpy as np

from core import world as W

ROOT = Path(__file__).resolve().parents[3]
HOMES = ("ENV_village", "ENV_mainstreet", "ENV_square", "ENV_gate", "ENV_clocktower", "ENV_bakery")


def places():
    """(point 2.4 m over the snow, 3 m south of each house, hue): the lens comes from the south."""
    seen, out = set(), []
    for x in json.loads((ROOT / "assets/05/bulbs.json").read_text())["lines"]:
        h = x["house"]
        if h in seen or h.startswith(("street", "canopy", "shop")):
            continue
        seen.add(h)
        mx, my, _ = x["middle"]
        out.append((mx, my - 3.0))
    out += [(s * 6.0, y) for y in (-101.0, -97.0) for s in (-1, 1)]
    out.sort(key=lambda p: math.atan2(p[0], p[1] + 140.0))
    return [(p, ("rose", "teal", "gold", "blue", "rose", "gold", "teal")[i % 7]) for i, p in enumerate(out)]


def card(name, at, wide, tall):
    """An ellipse that fades to its edge, turned to the south, seen by the ice alone."""
    m = bpy.data.materials.new(f"L8_{name}")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    N, K = t.nodes.new, t.links.new
    co, ln, mr, em, tr, ad, ou = (N(k) for k in ("ShaderNodeTexCoord", "ShaderNodeVectorMath", "ShaderNodeMapRange", "ShaderNodeEmission", "ShaderNodeBsdfTransparent", "ShaderNodeAddShader", "ShaderNodeOutputMaterial"))
    ln.operation, mr.interpolation_type = "LENGTH", "SMOOTHERSTEP"
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value, mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 0.0, 1.0, 1.0, 0.0
    K(co.outputs["Object"], ln.inputs[0])
    K(ln.outputs["Value"], mr.inputs["Value"])
    K(mr.outputs["Result"], em.inputs["Strength"])
    K(em.outputs[0], ad.inputs[0])
    K(tr.outputs[0], ad.inputs[1])
    K(ad.outputs[0], ou.inputs["Surface"])
    m.cycles.emission_sampling = "NONE"
    me = bpy.data.meshes.new(f"L8_{name}")
    me.from_pydata([(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1)], [], [(0, 1, 2, 3)])
    me.materials.append(m)
    o = bpy.data.objects.new(f"L8_{name}", me)
    o.location, o.scale = at, (wide, 1.0, tall)
    for k in ("camera", "shadow", "diffuse", "transmission", "volume_scatter"):
        setattr(o, f"visible_{k}", False)
    return o


def lamps(r, P, F, off=()):
    for (x, y), hue in places():
        z = float(np.ravel(W.ground_z(x, y))[0])
        r.lamp(f"t_vpool_{hue}", "POINT", "#FFFFFF", 4 * math.pi ** 2 * 2.6 ** 2, at=(x, y, z + 2.4), size=0.7, glossy=False)
    o = r.lamp("t_vglow", "SPOT", "#FFFFFF", 4 * math.pi ** 2 * 80.0 ** 2, at=(0, -45, 80), to=(0, -45, 0), size=6.0, glossy=False)
    o.data.spot_size, o.data.spot_blend = math.radians(100), 1.0
    homes = [i for i in HOMES if i in r.objs]
    r.lamp("t_vfront", "SUN", "#FFFFFF", math.pi, at=(20, -100, 45), to=(0, 0, 0), angle=30, only=homes, glossy=False)
    r.lamp("t_moonrim", "SUN", "#FFFFFF", math.pi, at=(35, 100, 32), to=(0, 0, 0), angle=1.5, only=[i for i in ("ENV_mountains", "ENV_forest") if i in r.objs], glossy=False)
    for n, x, z, w, h in (("teal", -8, 62, 60, 13), ("violet", 45, 70, 45, 15), ("rose", -58, 68, 40, 13)):
        c = card(f"t_mirror_{n}", (x, 150.0, z), w, h)
        r.col.objects.link(c)
        k = bpy.data.collections.new(f"L8_LINK_ice_{n}")
        for ob in [r.objs["ENV_lake"], *r.objs["ENV_lake"].children_recursive]:
            if ob.type == "MESH":
                k.objects.link(ob)
        c.light_linking.receiver_collection = k
    for n, (az, el, soft) in {"top": (0, 89, 150), "north": (0, 32, 90), "east": (90, 38, 90), "south": (180, 38, 90), "west": (270, 38, 90)}.items():
        q, e = math.radians(az), math.radians(el)
        r.lamp(f"t_sky_{n}", "SUN", "#FFFFFF", math.pi, at=np.array((math.sin(q) * math.cos(e), math.cos(q) * math.cos(e), math.sin(e))) * 100, to=(0, 0, 0), angle=soft, glossy=False)
