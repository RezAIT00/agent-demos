p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a[:70]); s=s.replace(a,b)
r('''gp = Vector(g[s]["p"]); gd = Vector(g[s]["d"])
''','''T = hand_turn(pose, s); gp = T @ Vector(g[s]["p"]); gd = T.to_3x3() @ Vector(g[s]["d"])
''')
r('''def solve(pose, report=None):''','''def hand_turn(pose, s):
    """small roll of a hand round the hilt (deg) and slide along it (m): pose['grip_turn'] = {'R': (deg, m)}; the hand mesh gets the same matrix in build()"""
    a, z = pose.get("grip_turn", {}).get(s, (0, 0)); return Matrix.Translation((0, 0, z)) @ Matrix.Rotation(rad(a), 4, 'Z')
def solve(pose, report=None):''')
r('''c += .8 * (1 - p.dot(wn))''','''c += ww * (1 - p.dot(wn))''')
r('''def elbow_pole(S, W, l1, l2, fd, want, D, s):''','''def elbow_pole(S, W, l1, l2, fd, want, D, s, ww=.8):''')
r('''if "elbow" + s in pose else None, D, s)''','''if "elbow" + s in pose else None, D, s, pose.get("elbow_w", .8))''')
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
