p='shots/S05.py';s=open(p).read();i=s.index('    # the key stands right behind the crown')
s=s[:i]+'''    # the key stands right behind the crown at f50 and shows as a white card through the clear film: refracted rays see it dimmer (card = share), everything else sees it in full
    for nm in ("LOOK_KEY", "LOOK_KEY_WATER"):
        l = bpy.data.objects.get(nm); k = o.get("card", .4)
        if not l or k >= 1: continue
        l.data = l.data.copy(); l.data.use_nodes = True; nt = l.data.node_tree
        for e in [n for n in nt.nodes if n.type == 'EMISSION']:
            lp = nt.nodes.new("ShaderNodeLightPath"); a = nt.nodes.new("ShaderNodeMath"); a.operation = 'MULTIPLY_ADD'; nt.links.new(lp.outputs["Is Transmission Ray"], a.inputs[0]); a.inputs[1].default_value = k - 1; a.inputs[2].default_value = 1
            b = nt.nodes.new("ShaderNodeMath"); b.operation = 'MULTIPLY'; nt.links.new(a.outputs[0], b.inputs[0]); q = e.inputs["Strength"]
            if q.links: nt.links.new(q.links[0].from_socket, b.inputs[1])
            else: b.inputs[1].default_value = q.default_value
            nt.links.new(b.outputs[0], q); print("CARD", nm, k)
'''+s[s.index('    S.opt["bounces"]'):]
open(p,'w').write(s)
