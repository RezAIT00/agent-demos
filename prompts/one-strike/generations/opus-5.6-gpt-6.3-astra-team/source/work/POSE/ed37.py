p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:70]); s=s.replace(a,b)
r("def fix_rig(c, name):",'''def under_robe(c, rig):
    """torso, shoulders and upper arms of the body, 6 mm inside its skin, in the robe's own cloth: closes every gap between robe, armhole and sleeve"""
    src = next((o for o in c.objects if o.name.startswith("BODY_mesh")), None); robe = next((o for o in c.objects if "_robe" in o.name and o.get("part") == "CLOTH"), None)
    if not src or not robe: print("POSE: no under robe", src, robe); return
    import bmesh; keep = {"chest", "spine", "clav.L", "clav.R", "upperarm.L", "upperarm.R"}; gi = {g.index for g in src.vertex_groups if g.name in keep}; me = src.data.copy(); me.name = "POSE_under_robe"; o = src.copy(); o.data = me; o.name = "POSE_under_robe"; c.objects.link(o); o.hide_render = o.hide_viewport = False
    ok = [sum(g.weight for g in v.groups if g.group in gi) > .55 * max(1e-6, sum(g.weight for g in v.groups)) and v.co.z < 1.47 for v in me.vertices]; bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.normal_update()
    for v in bm.verts: v.co -= v.normal * .006
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not ok[v.index]], context='VERTS'); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(None); o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = robe.material_slots[0].material; o["part"] = "CLOTH_UNDER"; me.shade_smooth()
    o.parent = rig; o.parent_type = 'OBJECT'; o.matrix_parent_inverse = Matrix.Identity(4)
    for m in list(o.modifiers): o.modifiers.remove(m)
    m = o.modifiers.new("RIG", 'ARMATURE'); m.object = rig; m.use_deform_preserve_volume = True; print("POSE: under robe", len(me.vertices), "verts")
def fix_rig(c, name):''')
r("cloth_rig(c, key, rig, D); body(*BODYARGS);","cloth_rig(c, key, rig, D); under_robe(c, rig); body(*BODYARGS);")
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
