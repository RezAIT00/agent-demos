p='core/wet.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r('no.reshape(-1, 3), list(me.materials))','no.reshape(-1, 3), [sl.material or q for sl, q in zip(o.original.material_slots, me.materials)] + list(me.materials)[len(o.original.material_slots):])')
r('''    # views and rigid motion over the shot
''','''    copies = {}          # linked materials cannot be edited: swap in local copies on the object slots
    for o in objs:
        for sl in getattr(o, "material_slots", []):
            if sl.material and sl.material.library:
                q = sl.material; c = copies.get(q) or q.copy(); copies[q] = c
                try: sl.link = 'OBJECT'; sl.material = c
                except Exception as e: say("cannot localise", q.name, repr(e))
    # views and rigid motion over the shot
''')
r('if m is None or m.get("wet_film") or not m.node_tree','if m is None or m.library or m.get("wet_film") or not m.node_tree')
r("if n.type == 'GROUP' and n.node_tree: tree","if n.type == 'GROUP' and n.node_tree and n.node_tree.library: n.node_tree = n.node_tree.copy()\n            if n.type == 'GROUP' and n.node_tree: tree")
open(p,'w',encoding='utf-8').write(s)
