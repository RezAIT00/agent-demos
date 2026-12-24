def ed(p,rs):
    s=open(p).read()
    for a,b in rs:
        assert s.count(a)==1,(p,s.count(a),a);s=s.replace(a,b)
    open(p,'w').write(s)
ed('work/SPLASH/sheet10.py',[("h=(.0030-.0010*u)","h=(.0056-.0018*u)"),(".00004,.0032)",".00004,.0060)"),("NL=230;" if "NL=230;" in open('work/SPLASH/sheet10.py').read() else "NL=150;","NL=170;"),("rg.uniform(.00055,.00125,NL)","rg.uniform(.0011,.0030,NL)"),("Dr=.00055+.0017*rg.random(ND)**3.2","Dr=.0009+.0046*rg.random(ND)**3.0"),("r=np.clip(r,.72*vox,.0030)","r=np.clip(r,.72*vox,.0050)")])
ed('core/splash.py',[('ply_sequence(S, "SPLASH_mask_" + nm, d, 0, n - 1, -f0, m, 1.0)','ply_sequence(S, "SPLASH_mask_" + nm, d, 0, n - 1, -f0, m, .4)'),
('L(g.outputs[0], x.inputs[1]); L(tr.outputs[0], x.inputs[2])','''
        # water torn up by the mask is full of air: a share of white, lit from both sides, so the spray catches the back light
        df = N("ShaderNodeBsdfDiffuse"); tl = N("ShaderNodeBsdfTranslucent"); w1 = N("ShaderNodeMixShader"); w1.inputs[0].default_value = .6; L(df.outputs[0], w1.inputs[1]); L(tl.outputs[0], w1.inputs[2]); w2 = N("ShaderNodeMixShader"); w2.inputs[0].default_value = .22; L(g.outputs[0], w2.inputs[1]); L(w1.outputs[0], w2.inputs[2])
        for q in (df, tl): q.inputs["Color"].default_value = (.8, .86, .92, 1)
        L(w2.outputs[0], x.inputs[1]); L(tr.outputs[0], x.inputs[2])''')])
