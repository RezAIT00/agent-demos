p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
R("    return build(c, T, range(0, S.n + 2), cam=loc, colliders=colliders, **k)\n","""    r = build(c, T, range(0, S.n + 2), cam=loc, colliders=colliders, **k)
    # the travelling lamps stand for hundreds of sparks: in mirror steel they would show as one fat ball, there the filaments reflect themselves
    bl = [o for o in S.scene.objects if o.type == 'MESH' and "BLADE" in o.name.upper()]
    if bl:
        x = bpy.data.collections.new("SPARKS_NOT_BLADES")
        for o in bl: x.objects.link(o)
        for co in x.collection_objects: co.light_linking.link_state = 'EXCLUDE'
        for o in c.objects:
            if o.name.startswith("SPARKS_L"): o.light_linking.receiver_collection = x
    return r
""")
open(p,'w',encoding='utf-8').write(s)
