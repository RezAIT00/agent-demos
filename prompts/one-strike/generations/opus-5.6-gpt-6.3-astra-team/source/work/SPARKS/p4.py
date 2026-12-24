p='core/sparks.py'; s=open(p,encoding='utf-8').read()
i=s.index("def contact():"); j=s.index("def add(S,")
s=s[:i]+'''def contact():
    """contact point and normal (A -> B) from POSE"""
    d = os.path.dirname(os.path.abspath(__file__))
    try: C = json.load(open(os.path.join(d, "clash.json"))); return tuple(C["contact"]), tuple(C["normal_A_to_B"])
    except Exception: pass
    try:
        A = json.load(open(os.path.join(d, "anchors.json"))); c = (np.array(A["A_CLASH"]["blade_mid"]) + np.array(A["B_CLASH"]["blade_mid"])) / 2
        return tuple(c), tuple(np.array(A["A_CLASH"]["edge_dir"]))
    except Exception: return ORIGIN, NORMAL
'''+s[j:]
open(p,'w',encoding='utf-8').write(s)
