"""DEWSTRING (world 3, frames 691-960, plates 646-690). blender -b --factory-startup --python build_dev.py -- [--grey] [--out file.blend]"""
import sys, os, time
if sys.platform == "win32":
    import ctypes; k_ = ctypes.windll.kernel32; k_.SetPriorityClass(k_.GetCurrentProcess(), 0x4000)
import bpy
T0 = time.time(); HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, "..", "..", "shared")]
if __name__ == "__main__" and "--nogate" not in sys.argv:
    import ramgate; ramgate.enter(heavy=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
from ds_kit import *
from ds_far import *
import ds_far
from ds_out import *
s = bpy.context.scene; s.render.engine = "CYCLES"; s.frame_start, s.frame_end = 691, 960; s.render.fps = 30; s.render.resolution_x, s.render.resolution_y = 1080, 1350
cam, path = camera(); world(); mats = outside_mats(); out_c = coll("DS_outside")
webc, beads, pearls = web(mats, path); hero_thread(mats, webc)
inside = coll("DS_inside")
REAL = {}
import importlib
ONLY = sys.argv[sys.argv.index("--only")+1].split(",") if "--only" in sys.argv else None
for n_ in [b["name"] for b in P.BEADS]:
    if os.path.exists(os.path.join(HERE, "ds_p_%s.py" % n_)) and (ONLY is None or n_ in ONLY): REAL[n_] = importlib.import_module("ds_p_"+n_)
for i, b in enumerate(P.BEADS):
    t_ = time.time(); nm = b["name"]; c = coll("DS_B%d_%s" % (i+1, nm), inside); G = GREY[nm]; skin(i, path, out_c); nx = (A([0, 0, 12.]), 62.) if i == 5 else (None, None)
    if nm in REAL: REAL[nm].build(i, c, path); dome(i, REAL[nm].SKY, c, REAL[nm].HALO, *nx)
    else:
        build(i, nm, c); dome(i, sky_grey(nm), c, G["halo"], *nx); col, en, d = G["sun"]; lamp("SUN", "DS_sun_%d" % (i+1), out_c, en, col, direction=d, angle=1.2, i=i, recv=c)
    print("BEAD %s %s %.1fs" % (nm, "real" if nm in REAL else "grey", time.time()-t_), flush=True)
GREYFAR = len(REAL) < 6
if GREYFAR: top = mini_types(out_c, mats); instancer("DS_dew", beads, top, webc)
else:
    top = minis(out_c, mats); big = beads[:, 3] > 9.; print("DEW with planets", big.sum(), "clear", (~big).sum()); instancer("DS_dew", beads[big], top, webc, unit=1/P.R); pearls = np.concatenate([pearls, beads[~big]]); s.view_layers[0].layer_collection.children["DS_outside"].children["DS_mini"].exclude = False; top.hide_render = True
V_, F_ = ico(3); psrc = coll("DS_pearl", out_c); mesh("DS_pearlball", V_, F_, [mats["water"]], True, col=psrc); psrc.hide_render = True; instancer("DS_pearls", pearls, psrc, webc, extra=np.zeros(len(pearls)))
rain_off(out_c, mats); splash(out_c, mats, path); spider(webc, mats); pond(out_c); forest(out_c); lilies(out_c)
# the sun outside lights everything except the insides of the hero beads
sun = lamp("SUN", "DS_sun_out", out_c, 5., (1, .62, .42), direction=SUN, angle=2.4); rc = bpy.data.collections.new("DS_not_inside"); rc.children.link(inside); sun.light_linking.receiver_collection = rc
rc.objects.link(bpy.data.objects["DS_pond"])                                    # the lamp in the water was a white bar; the painted sun gives gold glitter
for co in list(rc.collection_children)+list(rc.collection_objects): co.light_linking.link_state = "EXCLUDE"
# what lies behind us is switched off (only things the small web beads do not share)
for i in range(6):
    for o in list(bpy.data.collections["DS_B%d_%s" % (i+1, P.BEADS[i]["name"])].objects)+[bpy.data.objects["DS_skin_%d" % (i+1)]]:
        if o.type == "MESH" and (o.modifiers or o.name.startswith("DS_dome") or "aur_" in o.name or "threads" in o.name or "strings" in o.name): show_only(o, 641, P.XO[i]+4)
# small glowing or flying things: seen, reflected and refracted, but they throw no light by chance (that was most of the noise)
nq = 0
for o in bpy.data.collections["DS_inside"].all_objects:
    if o.type == "MESH" and (any(m_.type == "NODES" and not o.name.startswith("DS_skin") for m_ in o.modifiers) or any(k_ in o.name for k_ in ("strings", "threads", "_hang", "aur_", "gull"))): o.visible_diffuse = False; o.visible_shadow = False; nq += 1
for i in (2,):
    for o in bpy.data.collections["DS_B3_autumn"].objects:
        if o.type == "MESH" and o.data.name.startswith("DS_3_fire"): o.visible_diffuse = False; o.visible_shadow = False; nq += 1
for o in bpy.data.collections["DS_B2_lagoon"].objects:                          # the reef shines in the water but does not paint the dolphins pink
    if o.type == "MESH" and o.data.name.startswith(("DS_2_coral", "DS_2_fish")): o.visible_diffuse = False; nq += 1
# the same for windows, lanterns and flames that sit inside bigger meshes: bright to the eye, dark for a bounced ray (the real lamps stand next to them)
def quiet(m):
    nt = m.node_tree; lp = nt.nodes.new("ShaderNodeLightPath"); inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.; nt.links.new(lp.outputs["Is Diffuse Ray"], inv.inputs[1]); k = 0
    for n in list(nt.nodes):
        i = n.inputs.get("Emission Strength") if n.type == "BSDF_PRINCIPLED" else n.inputs.get("Strength") if n.type == "EMISSION" else None
        if i is None or (not i.is_linked and i.default_value == 0): continue
        mu = nt.nodes.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; nt.links.new(inv.outputs[0], mu.inputs[1])
        if i.is_linked: nt.links.new(i.links[0].from_socket, mu.inputs[0])
        else: mu.inputs[0].default_value = i.default_value
        nt.links.new(mu.outputs[0], i); k += 1
    return k
nm_ = [m.name for m in bpy.data.materials if m.node_tree and (m.name in ["DS_K%d_%s" % (a, b) for a in (1, 2, 3, 4, 6) for b in ("glow", "paper", "flame")] or m.name in ("houses_glass_mat", "houses_room_mat", "village_bulb_mat", "village_flame_mat", "village_glass_mat", "village_room_mat"))]
print("QUIET", nq, "materials", len(nm_), sum(quiet(bpy.data.materials[q]) for q in nm_))
# exit drop
ex = portal.add_exit(P.XEND, tuple(P.C7), P.R7, cam, light=(-.2, .9))
for f in range(900, 962): ex.location = P.drop_pos(f); ex.keyframe_insert("location", frame=f)
set_interp(ex, "LINEAR", "location")
portal.add_burst(cam, 691, scale=3.5)                                   # 3.5 m, not .2: at 1100 m from the origin a float holds .12 mm, the thin skin broke into blocks (683)
outf = sys.argv[sys.argv.index("--out")+1] if "--out" in sys.argv else os.path.join(HERE, "dewstring.blend")
if __name__ == "__main__" and "--nosave" not in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=outf, compress=False, relative_remap=False); print("SAVED", outf)
print("BUILD %.1fs objects %d" % (time.time()-T0, len(bpy.data.objects)))
