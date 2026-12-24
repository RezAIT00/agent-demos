p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:70]); s=s.replace(a,b)
i=s.index('    if shot == "S10":\n        br ='); j=s.index('    return p\ndef animate'); s=s[:i]+'''    if shot == "S10":
        if w == "A":        # the finished cut is held; one breath lifts the chest and leaves again
            g = math.exp(-T / .16); b = _s((T - 1.0) / 1.1) * (1 - _s((T - 2.35) / 1.5)); _add(p, "pelvis", (-.030 * g, 0, .008 * g + .003 * b)); _add(p, "chest", (0, -2 * g - 2.4 * b, 0)); _add(p, "head", (0, .7 * b, 0)); p["sword_shift"] = (-.03 * g, 0, .012 * g + .003 * b)
        else:               # rigid, does not know it yet; then the head tips (f40-55), the hands give way after it and the point sinks
            h = _s((f - 40) / 15); k = _s((f - 44) / 46); sw = _s(T / .8) * math.sin(2 * math.pi * T / 3.4); _add(p, "pelvis", (.0022 * sw + .012 * k, .0016 * math.sin(2 * math.pi * T / 4.7), -.010 * k)); _add(p, "chest", (0, .15 * sw + 2.2 * k, .2 * sw)); _add(p, "head", (0, 2.6 * h + .1 * sw, 1.2 * h))
            q = p["sword"]; d = Vector(q["d"]); q["d"] = tuple((d + Vector((-.06 * k, 0, -.20 * k))).normalized()); p["sword_shift"] = (-.012 * k, 0, -.045 * k)
'''+s[j:]
r('''def load(w, pose, link=False): return append_collection(f"publish/SAM_{w}_{pose}.blend",''','''TEST = os.environ.get("POSE_TEST")      # POSE only: private builds in publish/ under another name, never announced
def load(w, pose, link=False): return append_collection(f"publish/SAM_{w}_{pose}.blend" if not TEST else f"publish/tmp_POSE_{w}_{pose}.blend",''')
r('''        publish(name)
''','''        publish(name if not TEST else name.replace("SAM_", "tmp_POSE_"))
        if TEST: return None
''')
r('''            r = build(k); save_json(k, r)
''','''            r = build(k)
            if r: save_json(k, r)
''')
i=s.index('        if any("CLASH" in k for k in keys):'); s=s[:i].rstrip()+'\n        # core/clash.json is FROZEN since 10:30 (DIRECTOR): many shots depend on it, do not write it here\n'
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
