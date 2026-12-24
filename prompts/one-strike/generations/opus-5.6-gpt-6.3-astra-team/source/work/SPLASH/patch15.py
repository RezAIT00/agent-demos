p='shots/S05.py';s=open(p).read()
a='warm_kick=o.get("kick", 2.7))\n';assert s.count(a)==1
s=s.replace(a,a+'''    # lamps that stand behind the crown would show as white cards through the clear film (camera rays do not see them, refracted ones do): take those out of refraction only
    from bpy_extras.object_utils import world_to_camera_view as w2c
    S.scene.frame_set(40); bpy.context.view_layer.update()
    for l in [x for x in bpy.data.objects if x.type == 'LIGHT']:
        q = w2c(S.scene, S.scene.camera, l.matrix_world.translation); beh = q.z > .5 and -.15 < q.x < 1.15 and -.15 < q.y < 1.3
        print("LAMP", l.name, l.data.type, "E%.0f" % l.data.energy, "size", round(getattr(l.data, "size", 0), 2), "view", [round(v, 2) for v in q], "BEHIND" if beh else "")
        if beh and l.name in str(o.get("cards", "")).split("+"): l.visible_transmission = False
''');open(p,'w').write(s)
