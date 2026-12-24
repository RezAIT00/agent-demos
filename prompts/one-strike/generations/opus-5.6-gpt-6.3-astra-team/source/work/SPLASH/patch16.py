p='shots/S05.py';s=open(p).read();i=s.index('    # lamps that stand behind the crown');
s=s[:i]+'''    # the key stands right behind the crown at f50 and shows as a white card through the clear film: refracted rays see a dimmer twin of it, everything else sees the real one
    for nm in ("LOOK_KEY", "LOOK_KEY_WATER"):
        l = bpy.data.objects.get(nm)
        if not l or o.get("card", .3) >= 1: continue
        t = l.copy(); t.data = l.data.copy(); t.name = nm + "_THRU"; t.data.energy = l.data.energy * o.get("card", .3); S.scene.collection.objects.link(t); l.visible_transmission = False
        t.visible_diffuse = t.visible_glossy = t.visible_volume_scatter = False
'''+s[s.index('    S.opt["bounces"]'):]
open(p,'w').write(s)
