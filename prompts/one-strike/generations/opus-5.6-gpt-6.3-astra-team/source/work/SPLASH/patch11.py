p='core/splash.py';s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a);s=s.replace(a,b)
r('src = bpy.data.materials.get("COURT_water");','src = bpy.data.materials.get("COURT_water_near") or bpy.data.materials.get("COURT_water");')
r("""L(a.outputs[0], b.inputs[2]); L(b.outputs[0], out.inputs["Surface"])
""","""L(a.outputs[0], b.inputs[2]); L(b.outputs[0], out.inputs["Surface"])
        for d in [n for n in nt.nodes if n.type == 'DISPLACEMENT' and n.inputs["Height"].links]:      # COURT's true ripples run on through the flat part of my pool and fade out where the splash starts
            h = d.inputs["Height"].links[0].from_socket; iv = N("ShaderNodeMath"); iv.operation = 'SUBTRACT'; iv.inputs[0].default_value = 1; L(r.outputs[0], iv.inputs[1]); ml = N("ShaderNodeMath"); ml.operation = 'MULTIPLY'; L(h, ml.inputs[0]); L(iv.outputs[0], ml.inputs[1]); L(ml.outputs[0], d.inputs["Height"])
""")
open(p,'w').write(s)
p='shots/S05.py';s=open(p).read()
r("""    if not o.get("noleg"):
""","""    if o.get("near", 1):
        sys.path.insert(0, P('work', 'COURT')); import near; near.prepare(S)
    if not o.get("noleg"):
""")
r('foc = d - o.get("near", .10)','foc = d - o.get("nearf", .10)')
open(p,'w').write(s)
