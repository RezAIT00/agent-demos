f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('CONTACT = dict(p=(0, 0, 1.42), n=(.80, .60, 0), spread=44, along=.42, tilt=0)','CONTACT = dict(p=(0, 0, 1.42), n=(1, .70, 0), spread=41, along=.395)')
sub('place=(-.66, 0, 0), pelvis=(0, 0, .665), pelvis_r=(26, 20, 0), spine=(-8, 12, 0), chest=(-14, 8, -4)','place=(-.665, .045, 0), pelvis=(0, 0, .69), pelvis_r=(26, 19, 0), spine=(-8, 12, 0), chest=(-6, 8, -4)')
sub('place=(.66, 0, 180), pelvis=(0, 0, .665), pelvis_r=(20, 18, 0), spine=(-6, 12, 0), chest=(-8, 9, -3)','place=(.68, -.045, 180), pelvis=(0, 0, .69), pelvis_r=(20, 19, 0), spine=(-6, 12, 0), chest=(-5, 9, -3)')
sub('saya=dict(p=(.20, .12, .10), d=(-.86, .36, -.30), e=(-.30, .1, .95))' if s.count('saya=dict(p=(.20, .12, .10)') else 'saya=dict(p=(.25, .07, .12), d=(-.88, .40, -.17), e=(-.18, .1, .97))','saya=dict(p=(.20, .10, .16), d=(-.80, .46, -.37), e=(.07, .70, .71))')
# linking
a=s.index('                pc = append_collection(f, cn)\n'); b=s.index('                bpy.data.collections.remove(pc); ok = True')
s=s[:a]+'''                src = [cn] + ([f"SAYA_{w}"] if part == "KATANA" and f"SAYA_{w}" in names else [])
                for i, x in enumerate(src): take(f, x, part, c, "saya" if i else None)
                ok = True; got.append(part); break
'''+s[s.index('\n',b)+1:]
sub('def build(key, out=True):','''def take(f, cn, part, c, bone=None):
    """bring one published collection in. Mesh / curve data stays LINKED to publish/<PART>.blend (one copy on disk and in memory), objects and materials are local.
    Shape-keyed data (cloth, mask skin) is appended so that shots can key it."""
    with bpy.data.libraries.load(f, link=True, relative=False) as (_, b): b.collections = [cn]
    lc = b.collections[0]; mm = {}; new = {}
    for o in list(lc.all_objects):
        if o.type == 'ARMATURE' or o.name.startswith("BODY_"): continue
        n = o.copy(); n.name = o.name; new[o] = n; c.objects.link(n); n["part"] = part
        if getattr(o.data, "shape_keys", None): n.data = o.data.copy()
        for sl in n.material_slots:
            m = sl.material
            if m is None: continue
            if m not in mm: mm[m] = m.copy(); mm[m].name = m.name
            sl.link = 'OBJECT'; sl.material = mm[m]
        if bone: n["bone"] = bone
        if part == "KATANA" and not n.get("bone"): n["bone"] = "saya" if "SAYA" in n.name.upper() else "sword"
    for o, n in new.items():
        if n.parent in new: mi = n.matrix_parent_inverse.copy(); n.parent = new[o.parent]; n.matrix_parent_inverse = mi
        elif n.parent and n.parent.type == 'ARMATURE': n.parent = None
    bpy.data.collections.remove(lc)
def build(key, out=True):''')
sub('def body(w, c, rig, have):\n','''def body(w, c, rig, have):
    if have is None:
        for o in [x for x in c.objects if x.name.startswith("BODY_")]: bpy.data.objects.remove(o)
        return
''')
sub('    body(w, c, rig, [])\n','    body(w, c, rig, None if {"CLOTH", "HANDS", "SLEEVES", "LEGS", "MASK"} <= set(got) else ["head"] * ("MASK" in got) + ["foot.L", "foot.R", "toe.L", "toe.R"] * ("LEGS" in got))\n')
sub('if im.source !=','if im.library or im.source !=')
open(f,'w').write(s)
