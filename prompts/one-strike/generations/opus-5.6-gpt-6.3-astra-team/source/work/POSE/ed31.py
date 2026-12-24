import re
p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:70]); s=s.replace(a,b)
r('"A_CLASH": dict(place=(-.682, 0, 0), pelvis=(0, 0, .705), pelvis_r=(26, 16.4, 0), spine=(-8, 13.7, 0), chest=(-3, 9.7, -4),','"A_CLASH": dict(place=(-.682, 0, 0), pelvis=(-.0276, .0038, .728), pelvis_r=(27.6163, 15.8657, -.9462), spine=(-6.712, 13.791, -1.1172), chest=(-.8674, 16.5215, -5.3715), grip_turn=dict(R=(15, -.0015)), elbow_w=0.,')
r('"B_CLASH": dict(place=(.692, 0, 180), pelvis=(0, 0, .705), pelvis_r=(20, 16.4, 0), spine=(-6, 13.7, 0), chest=(-3, 9.7, -3),','"B_CLASH": dict(place=(.692, 0, 180), pelvis=(-.0302, .0046, .728), pelvis_r=(20.738, 16.8179, -.9507), spine=(-4.8218, 14.9208, -1.0279), chest=(-1.0118, 13.633, -3.8502), grip_turn=dict(R=(15, -.0005)), elbow_w=.23,')
r('''        if o.get("hand") and str(o["hand"]) not in hs and not (part_is_px(o)): bpy.data.objects.remove(o)
''','''        if o.get("hand") and str(o["hand"]) not in hs and not (part_is_px(o)): bpy.data.objects.remove(o)
        elif o.get("hand") in ("R", "L") and o.get("part") == "HANDS" and o.parent_type == 'BONE': o.matrix_basis = hand_turn(pose, str(o["hand"])) @ o.matrix_basis
''')
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
