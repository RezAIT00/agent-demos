p='work/WET/wet_p2.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r('steel=(58, .75, 0.0, .55, .7)','steel=(58, .22, 0.0, .15, .2)')
r("f.inputs['Micro'].default_value = micro","f.inputs['Micro'].default_value = 0 if kind == 'steel' else micro          # polished steel mirrors every pimple: reads as corrosion")
r('ok &= (r > mm * 1.5) & ((kk != list(KINDS).index("steel")) | (r > mm * 3.2))          # small beads on far steel read as dirt','''ok &= r > mm * 1.5; st_ = np.nonzero(ok & (kk == list(KINDS).index("steel")))[0]
            for j in st_:          # blades: a few bigger beads along the back and the edge, the flat stays a clean mirror
                ax = blade_axis(names[part[o[j]]]); sd = np.cross(ax, Q[j]); sd = sd / max(np.linalg.norm(sd), 1e-6) * .004; q = Vector(-Q[j])
                rim = any(bvh.ray_cast(Vector(P[j] + Q[j] * .002 + sg * sd), q, .006)[0] is None for sg in (-1, 1)); ok[j] = r[j] > max(mm[j] * 2.6, .0005) and (rim or rng.random() < .12)''')
r('    dyn = {}      # group','''    axes = {}
    def blade_axis(nm):          # longest direction of the object, world space at the middle frame
        if nm not in axes: o_ = bpy.data.objects[nm]; bb = np.array([c[:] for c in o_.bound_box]); e_ = np.eye(3)[int(np.argmax(np.ptp(bb, axis=0)))]; axes[nm] = unit(np.array(o_.matrix_world)[:3, :3] @ e_)
        return axes[nm]
    dyn = {}      # group''')
open(p,'w',encoding='utf-8').write(s)
