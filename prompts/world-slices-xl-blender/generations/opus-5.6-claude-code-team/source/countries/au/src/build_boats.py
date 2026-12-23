import sys, os; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
ws.fresh(); D = "countries/au/downloads/ov/boats/"
# uid, name, true length (m), rot z (deg) to bring the bow to +Y, waterline as a share of the hull height, tri target, drop these objects, length axis before rotation
L = [("048ca9a", "boat_sloop", 10.5, 90, .055, 36000, ()), ("84f398b", "boat_lugger", 9.5, 0, .05, 25000, ()), ("09a9fc4", "boat_speed", 10.2, -90, .16, 45000, ()),
     ("14564c5", "boat_cruiser", 14.2, 180, .13, 60000, ()), ("1d84df1", "boat_superyacht", 40, -90, .13, 9000, ()), ("385b039", "boat_fisher_blue", 8.5, 180, .1, 9200, ()),
     ("649c006", "boat_trawler", 13, 90, .10, 10000, ()), ("6e33005", "boat_skiff", 4.3, 0, .06, 14000, ("Cenario", "Rock")), ("81bc19b", "boat_rowing_green", 4.6, 90, .12, 2900, ()),
     ("a6b2312", "boat_rowing_wood", 5.0, 0, .14, 5600, ()), ("5c29921", "boat_express", 16, 180, .12, 45000, ())]
for uid, name, Ln, rz, wl, tgt, drop in L:
    new, act = load_model(D + uid + ".glb"); bpy.context.scene.frame_set(12)
    me = world_mesh(new, "sh5_" + name, Matrix.Rotation(math.radians(rz), 4, "Z"), lambda o: o.name.split(".")[0] != "Icosphere" and not any(o.name.startswith(d) for d in drop))
    purge(new); lo, hi = bounds(me); s = Ln / (hi[1] - lo[1])
    me.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-(lo[0]+hi[0])/2, -(lo[1]+hi[1])/2, -lo[2])))
    v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    beam = np.percentile(np.abs(v[:, 0]), 99.5)*2; draft = min(wl * Ln * .45, .9 if Ln < 20 else 2.0); me.transform(Matrix.Translation((0, 0, -draft)))
    c = coll(name, bpy.context.scene.collection); o = bpy.data.objects.new("sh5_" + name, me); c.objects.link(o)
    n0 = tris(me); 
    if n0 > tgt * 1.2: decimate(o, tgt / n0)
    for m in o.data.materials:
        if m and not m.name.startswith("sh5_"): m.name = f"sh5_{name}_{m.name}"
    c["length"] = Ln; print("BOAT", name, n0, "->", tris(o.data), "beam", round(float(beam), 2), "h", round(float((hi[2]-lo[2])*s), 1), "draft", round(draft, 2), "mats", len(o.data.materials))
for im in bpy.data.images: shrink(im, 1024)
bpy.data.orphans_purge(do_recursive=True)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
ws.save("shared/boats.blend")
