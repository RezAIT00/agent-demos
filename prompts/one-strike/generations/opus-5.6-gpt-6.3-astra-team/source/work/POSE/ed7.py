f='core/samurai.py'; s=open(f).read()
def sub(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
sub('GROUND = -0.018','GROUND = -0.016')
sub('''                pc = append_collection(f, cn)''','''                pc = append_collection(f, cn)
                if part == "KATANA" and f"SAYA_{w}" in names:
                    sc = append_collection(f, f"SAYA_{w}")
                    for o in list(sc.all_objects): o["bone"] = "saya"; pc.objects.link(o)
                    bpy.data.collections.remove(sc)''')
sub('''            vs = [(x * wd, .11''','''            if os.path.exists(P("publish", "HAIR.blend")) and "HAIR" not in SKIP: return
            vs = [(x * wd, .11''')
open(f,'w').write(s)
