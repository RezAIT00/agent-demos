"""08. SH010 light. A cold flake with a cold light behind it and a warm world below; then the village lights itself. Levels are brightness on white (lib/dp_light.py)."""
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix

from core import anim, lamps, world as W
from core.meshkit import srgb
from lib import dp, dp_light as L, flight010 as F10, hero_path as hp, sky, sky_opening

SKATERS = ("CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C", "CRD_04", "CRD_21")
LATE = ("CRD_24", "CHR_fergus")        # until f252-264 they are in 10's light for the people of the valley (lib/guests.py)
STREET = ("CRD_07", "CRD_12", "CRD_02", "CRD_13", "CRD_14", "CRD_06", "CRD_10", "CRD_01", "CRD_08", "CRD_15", "CRD_18", "CRD_22", "CRD_20", "CRD_11", "CRD_23", "CRD_17", "CHR_hazel", "CRD_19", "CRD_03", "CRD_05")
STREET_LEVEL = 0.64                  # two thirds of a stop on faces at 4 to 7 m (f308, f318, f340)
VILLAGE = np.array((0.0, -45.0, 8.0))
HOMES = ("ENV_village", "ENV_mainstreet", "ENV_square", "ENV_gate", "ENV_clocktower", "ENV_bakery")
# the first look over the valley, f84 to the shore (00-opening-valley.md): levels found with assets/08/tools/recipes_valley.py
DOME = 0.10                          # the grey dome of the sky as a light on things: it gave half of all light and made the snow mauve. One still sees it, and the ice still mirrors it
POOLS, GLOW, RIM, MOON2 = 5.0, 0.62, 1.5, 1.2
AIR = (0.35, 0.25)
ROOFS = 0.42
# the aurora on the slopes: teal from the left, rose from the right, violet from behind; on the ground only blue and a little teal, rose makes grey lilac of the open snow (00: white in the light, blue in the open, nothing pink-grey between)
AURORA = {"far": {"top": (0.08, "#5A6CFF"), "north": (0.14, "#8A5CFF"), "rose": (0.42, "#FF6FC0"), "west": (0.17, "#2CE0C0")},      # rose comes low and from behind at the right: an edge, not the whole mountain (00)
          "ground": {"top": (0.10, "#4A6CFF"), "north": (0.06, "#5A70FF"), "west": (0.07, "#2CE0C0"), "south": (0.03, "#4A6CFF")}}


def valley(r, k):
    """k: one value per frame, 1 over the valley. White snow round the houses, coloured pools between them, aurora on the slopes, a thin moon rim on mountains and firs. No lamp on the walls: it makes pastel of the paint and puts the windows out."""
    homes = [i for i in HOMES if i in r.objs]
    ground = r.all_but(["PRP_greattree", "ENV_clouds", *homes])
    seen, spots = set(), [(s * 6.0, y) for y in (-101.0, -97.0) for s in (-1, 1)]
    for x in json.loads((Path(__file__).resolve().parents[2] / "assets/05/bulbs.json").read_text())["lines"]:
        if x["house"] not in seen and not x["house"].startswith(("street", "canopy", "shop")):
            seen.add(x["house"])
            spots.append((x["middle"][0], x["middle"][1] - 3.0))    # in front of each house, the lens comes from the south
    for i, (x, y) in enumerate(sorted(spots, key=lambda p: math.atan2(p[0], p[1] + 140.0))):
        hue, colour, m = (("rose", "#FF5CA8", 0.5), ("teal", "#2CE0D0", 1.0), ("gold", "#FFB04A", 1.5), ("blue", "#4F8CFF", 1.0), ("rose", "#FF5CA8", 0.5), ("gold", "#FFB04A", 1.5), ("teal", "#2CE0D0", 1.0))[i % 7]
        o = r.lamp(f"vpool_{hue}", "POINT", colour, POOLS * m * 4 * math.pi ** 2 * 2.6 ** 2 * k, at=(x, y, float(np.ravel(W.ground_z(x, y))[0]) + 2.4), size=0.7, glossy=False)
        o.light_linking.receiver_collection = ground
    for tag, level in (("snow", GLOW), ("houses", 0.75 * GLOW)):     # from high above: roofs and snow, hardly the walls. A breath of green in it, because the lights of village and tree are rose and make pink-grey of the shore
        o = r.lamp(f"vglow_{tag}", "SPOT", "#F6FFF2", level * 4 * math.pi ** 2 * 80.0 ** 2 * k, at=(0, -45, 80), to=(0, -45, 0), size=6.0, only=homes if tag == "houses" else None, glossy=False)
        o.data.spot_size, o.data.spot_blend = math.radians(100), 1.0
        if tag == "snow":
            o.light_linking.receiver_collection = ground
    # that light stands north of the row at the shore and only grazes the slopes that look at us: 05's thick snow was a grey slab there. A steep sun from the south, 75 degrees high: the roofs get six
    # sevenths of it, the walls a quarter, so that the paint keeps its colour
    r.lamp("vroof", "SUN", "#F8FAF6", ROOFS * math.pi * k, at=(0, -26, 97), to=(0, 0, 0), angle=12.0, only=homes, glossy=False)
    far = [i for i in ("ENV_mountains", "ENV_forest") if i in r.objs]
    r.lamp("vrim", "SUN", "#DCE8FF", RIM * math.pi * k, at=(35, 100, 32), to=(0, 0, 0), angle=1.5, only=far, glossy=False)
    az, el = (math.radians(v) for v in r.act["moon_from"])
    r.lamp("vmoon", "SUN", L.MOON, MOON2 * r.act["moon"] * k, at=np.array((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))) * 100, to=(0, 0, 0), angle=2.0, glossy=False)
    rest = r.all_but([*far, "PRP_greattree", "ENV_clouds", *homes])          # far first: all_but names its collection by the first 36 letters, and `ground` begins with the tree
    for part, sides in AURORA.items():
        for side, (level, colour) in sides.items():
            az, el, soft = {"top": (0, 89, 150), "north": (0, 32, 90), "east": (90, 38, 90), "south": (180, 38, 90), "west": (270, 38, 90), "rose": (58, 13, 24)}[side]
            q, e = math.radians(az), math.radians(el)
            o = r.lamp(f"vsky_{part}_{side}", "SUN", colour, level * math.pi * k, at=np.array((math.sin(q) * math.cos(e), math.cos(q) * math.cos(e), math.sin(e))) * 100, to=(0, 0, 0), angle=soft, only=far if part == "far" else None, glossy=False)
            if part == "ground":
                o.light_linking.receiver_collection = rest
    # falling snow, smoke and steam (07) live by the dome alone: without it flakes stand black before the aurora. Two soft lights that reach nothing that is an asset, so only the things in the air
    air = r.all_but(sorted(r.objs))
    for tag, level, way in (("top", AIR[0], (0, 0, 1.0)), ("lens", AIR[1], (0.1, -1.0, 0.15))):
        o = r.lamp(f"vair_{tag}", "SUN", "#DCE8FF", level * math.pi * k, at=np.array(way) * 100, to=(0, 0, 0), angle=120.0, shadow=False, glossy=False)
        o.light_linking.receiver_collection = air
        lamps.aim_only(o)                                          # 01: a lamp without shadow loses the part of its light that counts on chance


def dome(r, k):
    """The dome of the sky as a light on things, one level per frame; what one sees of it, also in ice and glass, stays."""
    t = r.scene.world.node_tree
    N, K = t.nodes.new, t.links.new
    out = next(n for n in t.nodes if n.type == "OUTPUT_WORLD" and n.is_active_output)
    src = out.inputs["Surface"].links[0].from_socket
    lp, mix, v = N("ShaderNodeLightPath"), N("ShaderNodeMixShader"), N("ShaderNodeValue")
    v.name, last = "dome_level", v.outputs[0]
    for name in ("Is Camera Ray", "Is Glossy Ray", "Is Transmission Ray"):
        m = N("ShaderNodeMath")
        m.operation = "MAXIMUM"
        K(last, m.inputs[0])
        K(lp.outputs[name], m.inputs[1])
        last = m.outputs[0]
    K(last, mix.inputs[0])
    K(src, mix.inputs[2])
    K(mix.outputs[0], out.inputs["Surface"])
    anim.bake(t, 'nodes["dome_level"].outputs[0].default_value', 0, r.shot.first, k)


def glow(r, name, depth, wide, colour, level):
    """A soft round light on a card that always stands on the line from the lens to the village, `depth` metres away; wide: half its width over the distance.
    level: one value per frame. The lumps of 06's cloud in front of it stay dark, so it looks as if it came from deep inside. Only the lens sees it."""
    n = bpy.data.materials.new(f"L8_{name}")
    n.use_nodes = True
    t = n.node_tree
    t.nodes.clear()
    co = t.nodes.new("ShaderNodeTexCoord")
    ln = t.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    t.links.new(co.outputs["Object"], ln.inputs[0])
    mr = t.nodes.new("ShaderNodeMapRange")
    mr.interpolation_type = "SMOOTHERSTEP"
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value, mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 0.0, 1.0, 1.0, 0.0
    t.links.new(ln.outputs["Value"], mr.inputs["Value"])
    pw = t.nodes.new("ShaderNodeMath")
    pw.operation = "POWER"
    pw.inputs[1].default_value = 1.6
    t.links.new(mr.outputs["Result"], pw.inputs[0])
    at = t.nodes.new("ShaderNodeAttribute")
    at.attribute_type, at.attribute_name = "OBJECT", "level"
    mu = t.nodes.new("ShaderNodeMath")
    mu.operation = "MULTIPLY"
    t.links.new(pw.outputs[0], mu.inputs[0])
    t.links.new(at.outputs["Fac"], mu.inputs[1])
    em, tr, ad, ou = (t.nodes.new(k) for k in ("ShaderNodeEmission", "ShaderNodeBsdfTransparent", "ShaderNodeAddShader", "ShaderNodeOutputMaterial"))
    em.inputs["Color"].default_value = (*srgb(colour)[:3], 1)
    t.links.new(mu.outputs[0], em.inputs["Strength"])
    t.links.new(em.outputs[0], ad.inputs[0])
    t.links.new(tr.outputs[0], ad.inputs[1])
    t.links.new(ad.outputs[0], ou.inputs["Surface"])
    n.cycles.emission_sampling = "NONE"
    me = bpy.data.meshes.new(f"L8_{name}")
    me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(n)
    o = bpy.data.objects.new(f"L8_{name}", me)
    r.col.objects.link(o)
    for k in ("shadow", "diffuse", "glossy", "transmission", "volume_scatter"):
        setattr(o, f"visible_{k}", False)
    d = VILLAGE - r.cam
    d /= np.linalg.norm(d, axis=1)[:, None]
    P = r.cam + d * depth
    # while the village is still below the picture the glow waits at the lower edge, so that the eye has a goal as soon as the ice is gone
    lens = np.array([F10.move().lens[f - 1] for f in r.shot.frames], float)
    tall = depth * 36.0 / lens * 804 / 1920                  # height of the picture at that distance
    y = 0.5 + np.einsum("ij,ij->i", P - r.cam, r.up) / tall
    P = P + r.up * (np.maximum(0.10 + 0.05 * np.logaddexp(0, (y - 0.10) / 0.05), y) - y)[:, None] * tall[:, None]
    for i in range(3):
        anim.bake(o, "location", i, r.shot.first, P[:, i])
    o.rotation_mode = "QUATERNION"
    Q, last = [], None
    for a, b, c in zip(r.right, r.up, r.back):
        q = Matrix((a, b, c)).transposed().to_quaternion()
        if last is not None and q.dot(last) < 0:
            q.negate()
        last = q
        Q.append(tuple(q))
    for i in range(4):
        anim.bake(o, "rotation_quaternion", i, r.shot.first, np.array(Q)[:, i])
    o.scale = (wide * depth,) * 3
    o["level"] = 0.0
    anim.bake(o, '["level"]', 0, r.shot.first, level)
    return o


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(reach=30.0, strings=1.0)
    sky.rich(scene.world, [(62, 0.0), (84, 1.0)])                  # 02: green, teal, violet and rose curtains with rays over the valley; the flake f1-60 keeps its own sky
    # colour for the street and the square (the colour round, 22 Dec): sky as light, coloured pools under the strings, less gold on the ground. It comes in while we cross the shore (old frames 262-296); the flight over the
    # valley keeps its light, f150 is the standard of the film. From f420 on the levels of SH020, so that nothing happens at the cut
    F = np.arange(a, b + 1)
    G = F10.clock()[a - 1:b]                                      # the light belongs to the place of the lens, not to the frame: with another timing every house keeps its light
    town = dp.ramp(G, 262, 296)
    over = dp.ramp(F, 66, 84) * (1.0 - town)                       # the valley: it comes inside the cloud and goes while we cross the shore
    dome(r, 1.0 - (1.0 - DOME) * over)
    valley(r, over)
    near = town * (1.0 - dp.ramp(G, 372, 420))                     # in the narrow street more sky than on the open square
    r.sky_fill(fade=town - near)
    r.sky_fill(top=0.20, north=0.15, east=0.17, south=0.08, west=0.17, colours=("#4663FF", "#3FD8D0", "#4CC8E8", "#5F7CFF", "#9070FF"), fade=near)          # the street: a deeper blue and less of it, or it is half daylight
    r.bulbs(0.45, street=True, tree=True, square=True, walls=0.25, soft=True)
    r.dim(("wall",), town)
    r.dim(("pool_",), town * (0.78 + 0.90 * near))
    r.dim(("tree",), 1.0 - 0.75 * town)
    r.dim(("lamp",), 1.0 - 0.70 * town - 0.13 * near)
    r.dim(("strings",), 1.0 - town)                                # they made sand of snow and houses
    r.dim([n[4:] for n in objs if n.startswith("LGT_") and not n.startswith(("LGT_FX", "LGT_strings"))], 1.0 - 0.60 * town + 0.32 * near)          # shop windows: more in the street, less behind his face
    # the flake f1-96: two soft lights behind it (teal from the aurora, violet from the other side), one hard glint, a warm breath from the valley. They reach nothing else
    P = np.array([F10.flake(int(f))[0] for f in F])
    on = 1.0 - dp.ramp(F, 61, 69)                            # out before the lens goes through the ice, so that the amber of the cloud colours it
    k = np.maximum(0.12, np.einsum("ij,ij->i", r.cam - P, r.back))[:, None]                 # metres to the lens; the lamps come closer with the flake
    at = lambda x, y, z: P + (r.right * x + r.up * y - r.back * z) * k
    w = lambda level, d: level * 9.87 * (d * k[:, 0]) ** 2 * on
    dim = 1.0 - 0.45 * dp.ramp(F, 46, 55)                    # large in the picture the frosted ribs turn milky: less light from the front, so that they keep a dark side (07)
    # clear ice shows what is behind and beside it: a tent of large coloured panels that only the flake sees (never the camera), teal above, violet at the right, gold from the village below,
    # with dark gaps between them for the drawing of the ribs. A panel's own brightness is about level * 3.1 / its solid angle
    tent = [r.lamp("flake_teal", "AREA", "#7FF5DC", w(2.0, 0.95), at=at(-0.34, 0.52, 0.72), to=P, size=0.62, only="PRP_snowflake"),
            r.lamp("flake_violet", "AREA", "#B79BFF", w(1.5, 0.95), at=at(0.58, 0.05, 0.75), to=P, size=0.55, only="PRP_snowflake"),
            r.lamp("flake_warm", "AREA", L.GOLD, w(2.1, 0.95), at=at(-0.06, -0.62, 0.70), to=P, size=0.62, only="PRP_snowflake"),
            r.lamp("flake_rim_left", "AREA", "#D9FBFF", w(22.0, 0.80) * dim, at=at(-0.78, 0.18, 0.10), to=P, size=0.45, only="PRP_snowflake"),
            r.lamp("flake_rim_right", "AREA", "#FFE9C8", w(16.0, 0.80) * dim, at=at(0.78, -0.12, 0.10), to=P, size=0.45, only="PRP_snowflake"),
            r.lamp("flake_front", "AREA", "#FFFFFF", w(10.0, 0.85) * dim, at=at(-0.38, 0.55, -0.50), to=P, size=0.35, only="PRP_snowflake")]
    for o in tent:
        o.visible_camera = False
    # the same flake again f380-480, small and against a white muzzle: only its own glints make it visible. No shadows, or his head would stand in the light
    land = dp.ramp(F, 380, 392)
    # (07 makes it larger and a little frosted, see board/requests/07-from-08-paths-settled.md)
    w2 = lambda level, d: level * 9.87 * (d * k[:, 0]) ** 2 * land
    r.lamp("land_left", "AREA", "#D8F6FF", w2(9.0, 0.62), at=at(-0.42, 0.36, -0.30), to=P, size=0.10, only="PRP_snowflake", shadow=False)
    r.lamp("land_right", "AREA", "#7FF5DC", w2(7.2, 0.60), at=at(0.46, 0.18, -0.34), to=P, size=0.10, only="PRP_snowflake", shadow=False)
    r.lamp("land_top", "AREA", "#FFFFFF", w2(13.5, 0.58), at=at(0.08, 0.52, -0.20), to=P, size=0.03, only="PRP_snowflake", shadow=False)
    # deep in the cloud, where the village will open: it swells while we fall and gives way to the real windows
    glow(r, "cloud_glow", 70.0, 0.30, L.GOLD, 3.4 * dp.ramp(F, 62, 75) * (1.0 - 0.80 * dp.ramp(F, 76, 88)) * (1.0 - dp.ramp(F, 88, 97)))
    # the engine is dark red in front of a dark lake: a cold sun from behind draws roof, dome and chimney, a warm one low from our side gives the boiler its red and the brass a glint. The train alone sees them
    tb = r.back[192 - a] * (1, 1, 0)
    tb /= np.linalg.norm(tb)
    ts, tu = np.array((-tb[1], tb[0], 0.0)), np.array((0, 0, 1.0))
    ride = dp.ramp(F, 170, 182) * (1.0 - dp.ramp(F, 210, 218))
    for name, colour, level, way, soft in (("moon", "#A9C4FF", 2.0, -tb * 0.8 + tu * 0.75 - ts * 0.2, 4.0), ("left", "#FFE6C8", 0.24, tb * 0.6 + tu * 0.35 - ts * 0.9, 12.0), ("brass", "#FFE6C8", 0.3, tb * 0.8 + tu * 0.7 + ts * 0.5, 12.0)):
        r.lamp(f"train_{name}", "SUN", colour, level * math.pi * ride, at=way * 10.0, to=(0, 0, 0), angle=soft, only="PRP_train")
    # the skaters look into the lens: a warm light from behind us and a golden edge from the gate, on them alone
    b2 = r.back * (1, 1, 0)
    b2 /= np.linalg.norm(b2, axis=1)[:, None]
    up = np.array((0, 0, 1.0))
    ground = r.cam * (1, 1, 0)
    out = 1.0 - dp.ramp(G, 284, 298)
    for tag, who, here in (("", SKATERS, dp.ramp(G, 224, 236) * out), ("_late", LATE, dp.ramp(G, 252, 264) * out)):
        r.lamp(f"skate_fill{tag}", "AREA", "#FFCB8A", 0.50 * math.pi ** 2 * 10.0 ** 2 * here, at=ground + b2 * 5.0 + up * 4.0, to=ground - b2 * 4.0 + up * 0.4, size=3.0, only=who, glossy=False)
        r.lamp(f"skate_gate{tag}", "AREA", L.GOLD, 3.0 * math.pi ** 2 * 7.0 ** 2 * here, at=ground - b2 * 10.0 + up * 3.0, to=ground - b2 * 4.0 + up * 0.4, size=1.2, only=who, glossy=False)
    # from above they were dark strokes on dark ice (00): from f170 on small coloured beads, as 10's people beside them. Two suns of the strength of 10's (2.6 and 2.2, about 0.8 on white), because they are far from the lens; the lamps above take over as we come down
    far = dp.ramp(G, 166, 176) * (1.0 - dp.ramp(G, 224, 236))
    for name, colour, level, way in (("front", "#FFE6CA", 2.6, (0.25, -1.0, 0.95)), ("edge", "#FFC46A", 2.2, (-0.35, 1.0, 0.6))):
        r.lamp(f"skate_far_{name}", "SUN", colour, level * far, at=np.array(way) * 50.0, to=(0, 0, 0), angle=8.0, only=SKATERS, shadow=False, glossy=False)
    # the people in the street stand dark in front of yellow windows (00): a soft neutral-warm light that rides 2.2 m behind the lens, on them alone. It falls off by itself: full at 2 to 5 m, a seventh at 14 m.
    # Seen in their eyes as a catchlight
    fly = dp.ramp(G, 284, 294) * (1.0 - dp.ramp(G, 362, 376))
    r.lamp("street_fill", "AREA", "#FFEBD6", STREET_LEVEL * math.pi ** 2 * 6.0 ** 2 * fly, at=r.cam + b2 * 2.2 + up * 0.9, to=r.cam - b2 * 4.0 - up * 0.4, size=1.0, only=STREET)
    # Marmalade at the end: the recipe of SH020, so that the cut on f480/481 is one light
    head = hp.track("head", a, b, 4)
    come = dp.ramp(G, 360, 415)
    r.hero(head, side=1, fade=come)
    r.people(("CRD_06", "CRD_01", "CRD_08"), head + (0.0, 5.5, 0.0), 0.16, fade=come)
    r.behind(("CRD_06", "CRD_01", "CRD_08"), head + (0.0, 5.5, 0.0), left=7.0, right=7.0, front=0.35, fade=come)
    # edges of teal and rose on the people of the street, as from the strings over them
    r.behind(STREET, ground - b2 * 5.0 + up * 0.6, left=4.0, right=4.0, front=0.0, back=5.0, across=3.0, high=3.4, fade=fly * (1.0 - come), name="edge")
    # 02: folds and rays of the aurora behind the flake, f1-70, seen by the camera alone
    sky_opening.build(scene, shot.first)
