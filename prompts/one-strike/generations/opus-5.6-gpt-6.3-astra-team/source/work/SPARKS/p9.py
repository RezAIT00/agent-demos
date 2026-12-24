p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
# additive-looking soft filaments when out of focus
R("""e = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(a.outputs["Color"], e.inputs[0]); e.inputs[1].default_value = 1; o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0], o.inputs[0])""",
"""e = nt.nodes.new("ShaderNodeEmission"); t = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(a.outputs["Color"], e.inputs[0]); e.inputs[1].default_value = 1; nt.links.new(a.outputs["Alpha"], mx.inputs[0]); nt.links.new(t.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(mx.outputs[0], o.inputs[0])""")
R("""    if cam is not None:                                                                         # never""","""    al = np.ones_like(R); lens = None
    if cam is not None and len(cam) == 4: cam, axis, apert, focus = cam; lens = True
    if cam is not None:                                                                         # never""")
R("R = R * f; I = I / f ** .8\n","""R = R * f; I = I / f ** .8
        if lens:                                                                                # out of focus: a wide soft see-through streak, so the lens blur has little left to do (no noise)
            z = (P - np.array(cam)) @ np.array(axis); coc = apert * np.abs(z - focus) / focus; w = np.maximum(1, .30 * coc / R); R = R * w; al = 1 / w
""")
R("""C=rgb * (I * 34 * glow)[..., None],""","""C=rgb * (I * 110 * glow)[..., None], A=al,""")
R("V, R, C, FR = [], [], [], []; lamp = {}","V, R, C, FR, AL = [], [], [], [], []; lamp = {}")
R("""FR.append(np.full(F["R"].size, f))
""","""FR.append(np.full(F["R"].size, f)); AL.append(F["A"].ravel())
""")
R("""V, R, C, FR = map(np.concatenate, (V, R, C, FR)); n = len(V)""","""V, R, C, FR, AL = map(np.concatenate, (V, R, C, FR, AL)); n = len(V)""")
R("np.concatenate([C, np.ones((n, 1))], 1)","np.concatenate([C, AL[:, None]], 1)")
R("""        try: return _cam.loc(S.id, f)
""","""        try:
            e = _cam.data(S.id)["f"][max(0, min(S.n + 1, int(f)))]; w, x, y, z = e["quat"]
            return e["loc"], (-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))), e["lens"] / e["fstop"] / 1000, e["focus"]
""")
R("gain=r.lognormal(0, .8, M)","gain=np.clip(r.lognormal(-.25, 1.0, M), 0, 6)")
R("late = r.random(N) < .34","late = r.random(N) < .40")
open(p,'w',encoding='utf-8').write(s)
