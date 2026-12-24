p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b):
    global s; assert s.count(a)==1,a; s=s.replace(a,b)
R("m[ids[\"M1\"]] = float(","v1 = float("); R("; m[ids[\"M2\"]] = float(","; v2 = float(")
R("""for n in ("M1", "M2"): o.keyframe_insert(f'modifiers["RING"]["{ids[n]}"]', frame=f)""","""for n, v in (("M1", v1), ("M2", v2)): getattr(m.properties.inputs, ids[n]).value = v; o.keyframe_insert(f'modifiers["RING"].properties.inputs.{ids[n]}.value', frame=f)""")
open(p,'w',encoding='utf-8').write(s)
