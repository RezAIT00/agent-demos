import json
p='work/CAM/build.py'; s=open(p,encoding='utf8').read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("def write(theirs=('S06',)):","""TAILCUT = dict(S04=56, S08=64)          # approved 10:30: the move is built on the full length, the end is cut off while still moving
FIRST = dict(S07=11)                    # first used frame; local numbers stay
def cut():
    for k, n in TAILCUT.items():
        if k in CAMS and SHOTS[k]["frames"] > n:
            SHOTS[k]["frames"] = CAMS[k]["frames"] = n; CAMS[k]["f"] = CAMS[k]["f"][:n + 2]
            for q in CAMS[k].get("tracks", {}): CAMS[k]["tracks"][q] = CAMS[k]["tracks"][q][:n + 2]
def write(theirs=('S06',)):""")
r("    s = 1\n    for k in sorted(SHOTS): SHOTS[k] = dict(start=s, **SHOTS[k]); s += SHOTS[k][\"frames\"]","""    cut(); s = 1
    for k in sorted(SHOTS):             # film frame of local frame f = start + f - 1, always
        a = FIRST.get(k, 1); SHOTS[k] = dict(start=s - (a - 1), used=[a, SHOTS[k]["frames"]], **SHOTS[k]); s += SHOTS[k]["frames"] - a + 1
    put_edit = os.path.join(R, 'post/edit.json'); e = json.load(open(put_edit)); e['trim'] = {k: v['used'] for k, v in SHOTS.items() if k in TAILCUT or k in FIRST}; json.dump(e, open(put_edit, 'w'), indent=1)""")
open(p,'w',encoding='utf8').write(s)
p='work/CAM/shots.py'; s=open(p,encoding='utf8').read()
r("{0: .005, 7: .004, 12: .0011, 44: .0009, 62: .0004, 73: .00012}, 1.2)","{0: .005, 7: .004, 12: .0011, 40: .0009, 55: .0004, 65: .00012, 73: .00012}, 1.2)")
r("""dof("S08", (10, 72), .45)""","""dof("S08", (10, 64), .45)"""); open(p,'w',encoding='utf8').write(s)
p='post/edit.py'; s=open(p,encoding='utf8').read()
s=s.replace('"render", "exr", k','"render", "frames", k'); r('a.mode in ("wip", "final"): grade_new()','a.mode == "final": grade_new()                      # LOOK grades into render/png as the farm runs'); open(p,'w',encoding='utf8').write(s)
p='work/CAM/animatic.sh'; s=open(p,encoding='utf8').read()
r("for n in range(1,s[k]['frames']+1):","for n in range(s[k]['used'][0],s[k]['used'][1]+1):"); r("'S04':(1,24,66)","'S04':(1,24,56)"); r("'S07':(1,45,84)","'S07':(11,45,84)"); r("'S08':(6,16,72)","'S08':(6,16,64)"); open(p,'w',encoding='utf8').write(s)
