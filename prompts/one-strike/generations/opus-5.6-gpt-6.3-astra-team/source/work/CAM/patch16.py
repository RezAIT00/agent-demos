p='work/CAM/previz.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
a=s.index("            t = (i - sp) / 24; key(m, \"location\""); b=s.index("        for k in range(3):\n            import bmesh")
s=s[:a]+'''            pass
        for q_ in json.load(open(P("work/LEGS/fall.json"))): f_, lo, qu = q_[0], q_[1:4], q_[4:8]; key(m, "location", {f_: lo}); key(m, "rotation_quaternion", {f_: qu})
'''+s[b:]
open(p,'w').write(s)
