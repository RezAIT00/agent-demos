"""S05: the key stands behind the crown and shows through the film as a white card. Two copies of each key lamp, energies always adding up to the original:
the normal one, and one that refracted rays cannot see (visible_transmission off). The light moves from the first to the second over f33-40; LEFT stays for a small glint."""
import bpy
LEFT = .02
def split(left=LEFT, a=33, b=40, end=54):
    for nm in ("LOOK_KEY", "LOOK_KEY_WATER"):
        l = bpy.data.objects.get(nm)
        if not l or bpy.data.objects.get(nm + "_NT"): continue
        assert not (l.data.animation_data and l.data.animation_data.action), nm + " energy is already animated"
        E = l.data.energy; t = l.copy(); t.data = l.data.copy(); t.name = nm + "_NT"; t.data.name = nm + "_NT"
        for c in l.users_collection: c.objects.link(t)
        t.visible_transmission = False
        for f, s in ((1, 1.), (a, 1.), (b, left), (end, left)):
            l.data.energy = E * s; l.data.keyframe_insert("energy", frame=f); t.data.energy = E * (1 - s); t.data.keyframe_insert("energy", frame=f)
        print("KEYFADE", nm, "E", round(E, 1), "left", left)
