f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('_add(p, "pelvis", (-3.0 * -t - .12, 0, .03 * min(1, -t / .03)))','b_ = 1 - math.exp(t / .03); _add(p, "pelvis", (-.12 - .06 * b_, 0, .012 * b_))')
sub('''        if part == "CLOTH": f = P("publish", f"CLOTH_{key}.blend")''','''        if part == "CLOTH": f = P("publish", f"CLOTH_{key}.blend")
        if part == "KATANA" and os.path.exists(P("publish", "KATANA_LITE.blend")): f = P("publish", "KATANA_LITE.blend")''')
sub('def rig_of(c)','''def hires_katana(c):
    """macro shots: swap the light sword/scabbard for the full publish/KATANA.blend (same object names)"""
    w = rig_of(c)["who"]; f = P("publish", "KATANA.blend")
    with bpy.data.libraries.load(f, link=True) as (a, b): b.collections = [x for x in (f"KATANA_{w}", f"SAYA_{w}") if x in a.collections]
    by = {o.name.split(".")[0]: o for lc in b.collections for o in lc.all_objects}; mm = {}
    for o in c.all_objects:
        q = by.get(o.name.split(".")[0]) if o.get("part") == "KATANA" else None
        if not q: continue
        ms = [m.material for m in q.material_slots]; o.data = q.data
        for sl, m in zip(o.material_slots, ms):
            if m and m not in mm: mm[m] = m.copy(); local_groups(mm[m].node_tree)
            sl.link = 'OBJECT'; sl.material = mm.get(m)
    for lc in b.collections: bpy.data.collections.remove(lc)
    return c
def rig_of(c)''')
open(f,'w').write(s)
