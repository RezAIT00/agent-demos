"""grey motion check: every frame of S04 in Workbench, CPU slot.  -- lo hi step width"""
import sys, os; sys.path.insert(0, 'core'); import shot as H, bpy, time
a = [x for x in sys.argv[sys.argv.index('--') + 1:]]; lo, hi, st, w = map(int, a[:4]); t = time.time()
S = H.build('S04', dict(env=0, rain=0, wet=0)); s = S.scene; print('BUILT', round(time.time() - t, 1))
for o in list(bpy.data.objects):
    for m in o.modifiers:
        if m.type == 'SUBSURF': m.render_levels = 0
s.render.engine = 'BLENDER_WORKBENCH'; s.render.resolution_x = w; s.render.resolution_y = w * 9 // 16; s.render.resolution_percentage = 100; s.render.use_motion_blur = False
d = s.display; d.shading.light = 'STUDIO'; d.shading.color_type = 'OBJECT'; d.shading.show_cavity = True; d.shading.cavity_type = 'BOTH'; d.shading.show_shadows = True; d.render_aa = '8'
for o in bpy.data.objects:
    n = o.name; o.color = (.35, .24, .17, 1) if 'glove' in n else (.12, .12, .13, 1) if 'tekko' in n else (.45, .7, 1, 1) if n.startswith('S04_') else (.8, .82, .85, 1) if 'BLADE' in n.upper() else (.8, .6, .2, 1) if 'HABAKI' in n.upper() else (.4, .4, .42, 1)
H.fmt(s, 'png'); fs = list(range(lo, hi + 1, st)); os.makedirs(H.P('stills/HANDS/wb'), exist_ok=True)
for f in fs: s.frame_set(f); s.render.filepath = H.P(f'stills/HANDS/wb/f_{f:04d}.png'); bpy.ops.render.render(write_still=True)
print('WB', len(fs), 'frames', round(time.time() - t, 1), 's')
