import re
f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)>=1,a; s=s.replace(a,b,n)
i=s.index(' "A_STANCE"'); j=s.index('}\n# the crossing')
s=s[:i]+''' "A_STANCE": dict(place=(-1.9, 0, 0), pelvis=(.08, 0, .63), pelvis_r=(30, 18, 0), spine=(-6, 12, 0), chest=(-10, 12, -4), head=(-4, 4, -3),
    footR=(.46, -.11, -4, 0), footL=(-.56, .20, 40, 26), kneeR=(1, -.22, 0), kneeL=(1, .55, 0),
    sheathed=True, saya=dict(p=(.25, .07, .12), d=(-.88, .40, -.17), e=(-.18, .1, .97)), hands="draw"),
 "B_STANCE": dict(place=(1.9, 0, 180), pelvis=(0, 0, .78), pelvis_r=(-26, 4, 0), spine=(4, 2, 0), chest=(8, 6, 2), head=(2, 15, 3),
    footL=(.42, .08, 4, 0), footR=(-.40, -.19, -46, 8), kneeL=(1, .1, 0), kneeR=(1, -.6, 0),
    sword=dict(p=(.27, -.02, 1.67), d=(-.60, -.26, .76), e=(.78, 0, .62)), hands="grip"),
 "A_CLASH": dict(place=(-.80, 0, 0), pelvis=(0, 0, .62), pelvis_r=(26, 22, 0), spine=(-8, 10, 0), chest=(-16, 8, -5), head=(-2, 2, -6),
    footR=(.52, -.12, 0, 0), footL=(-.68, .17, 34, 36), kneeR=(1, -.20, 0), kneeL=(1, .30, 0), clash=1, hands="grip"),
 "B_CLASH": dict(place=(.80, 0, 180), pelvis=(0, 0, .65), pelvis_r=(24, 18, 0), spine=(-8, 10, 0), chest=(-14, 12, -4), head=(0, 6, -4),
    footR=(.47, -.13, -2, 0), footL=(-.64, .17, 30, 40), kneeR=(1, -.24, 0), kneeL=(1, .25, 0), clash=-1, hands="grip"),
 "A_AFTER": dict(place=(1.7, 0, 0), pelvis=(0, 0, .48), pelvis_r=(18, 26, 0), spine=(-8, 14, 0), chest=(-14, 12, -4), head=(-6, 0, -4),
    footR=(.56, -.13, -2, 0), footL=(-.75, .17, 44, 30), kneeR=(1, -.25, 0), kneeL=(1, .5, 0),
    sword=dict(p=(.76, -.16, .74), d=(.955, -.24, -.10), e=(-.1, -.25, -.95)), hands="grip"),
 "B_AFTER": dict(place=(-1.7, 0, 180), pelvis=(.02, 0, .85), pelvis_r=(18, 2, -3), spine=(-3, 6, 2), chest=(-6, 8, 4), head=(6, 24, 5),
    footR=(.27, -.14, -8, 0), footL=(-.25, .16, 36, 10), kneeR=(1, -.15, 0), kneeL=(1, .4, 0),
    sword=dict(p=(.40, -.08, .88), d=(.70, -.24, -.67), e=(-.67, 0, -.72)), hands="grip"),
'''+s[j:]
sub('@ Matrix.Translation((0, 0, pose.get("drawn", 0)))','@ draw_matrix(pose.get("drawn", 0))')
sub('def place_matrix(pose):','''def draw_matrix(m, R=3.94, y0=3.9555):
    """sword pulled m metres out of the scabbard: pure rotation about the blade's own circle (KATANA's geometry)"""
    return Matrix.Translation((0, y0, 0)) @ Matrix.Rotation(m / R, 4, 'X') @ Matrix.Translation((0, -y0, 0))
def place_matrix(pose):''')
sub('for cn in ([f"{part}_{w}_{pn}", f"{part}_{w}"] if part == "CLOTH" else [f"{part}_{w}"]):','for cn in [f"{part}_{w}_{pn}", f"{part}_{w}"]:')
sub('''        f = P("publish", part + ".blend"); ok = False
        if os.path.exists(f) and part not in SKIP:''','''        f = P("publish", part + ".blend"); ok = False
        if part == "CLOTH": f = P("publish", f"CLOTH_{key}.blend")
        if os.path.exists(f) and part not in SKIP:''')
sub('''    W = place_matrix(pose); a =''','''    W = place_matrix(pose); json.dump({b.name: [list(r) for r in W @ D[b.name] @ b.matrix_local] for b in rig.data.bones if b.name in D}, open(P("core", f"pose_{key}.json"), "w"))
    a =''')
sub('''        if o != rig and (o.parent is None''','''        if o.get("part") == "CLOTH": continue
        if o != rig and (o.parent is None''')
sub('M4(frame(K - H, hinge) @ frame(tt - th, -h0 if (h0.x < 0) else h0).transposed(), H, th) if False else ','')
open(f,'w').write(s)
