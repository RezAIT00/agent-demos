import bpy, numpy as np
from bpy_extras.object_utils import world_to_camera_view as w2c
s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = 1080, 1350; B = [o for o in bpy.data.objects if o.name.startswith("IO_big_")]; X = {}
for f in range(345, 387):
    s.frame_set(f)
    for o in B:
        p = o.matrix_world.translation; c = w2c(s, s.camera, p); r = o.scale[0]/max(.01, (p-s.camera.matrix_world.translation).length)*s.camera.data.lens/36*1350
        if c.z > 0 and -.05 < c.x < 1.05 and -.05 < c.y < 1.05 and o.scale[0] > .02: X.setdefault(o.name, []).append((f, c.x*1080, c.y*1350, r))
n = {f: sum(any(q[0] == f for q in v) for v in X.values()) for f in range(345, 387, 4)}; big = {f: sorted([round(q[3]*2) for v in X.values() for q in v if q[0] == f])[-4:] for f in range(345, 387, 4)}
st = [np.hypot(b[1]-a[1], b[2]-a[2]) for v in X.values() for a, b in zip(v, v[1:]) if b[0] == a[0]+1]
print("BIGS in picture", n); print("BIGS widest px", big); print("BIGS frames on screen median", np.median([len(v) for v in X.values()]), "step px/frame median %.0f, 90%% %.0f" % (np.median(st), np.percentile(st, 90)))
