p='core/wet.py'; s=open(p,encoding='utf-8').read()
a=s.index("    for x in (m, o):\n"); b=s.index("    if m and m.node_tree:\n        for n in m.node_tree.nodes:\n            if n.type == 'BSDF_PRINCIPLED' and not")
s=s[:a]+'''    if o.get("wet_force") in KINDS: return o["wet_force"]
    if o.get("wet") == "none": return "none"
    if m is not None and m.get("wet") in KINDS: return m["wet"]
    named = lambda nm: next((k for k, ws in WORDS if any(w in nm.lower() for w in ws.split())), None)
    k = (m and named(m.name)) or (o.get("wet") if o.get("wet") in KINDS else None) or named(o.name)          # material name, then object tag, then object name
    if k: return k
'''+s[b:]
assert s.count('for o in objs: o["wet"] = kind')==1; s=s.replace('for o in objs: o["wet"] = kind','for o in objs: o["wet_force"] = kind')
open(p,'w',encoding='utf-8').write(s)
