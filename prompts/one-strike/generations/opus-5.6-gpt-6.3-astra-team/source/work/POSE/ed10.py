f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('            if m not in mm: mm[m] = m.copy(); mm[m].name = m.name\n','            if m not in mm: mm[m] = m.copy(); mm[m].name = m.name; local_groups(mm[m].node_tree)\n')
sub('def take(f, cn, part, c, bone=None):','''def local_groups(t, seen={}):
    for n in (t.nodes if t else ()):
        if n.type == 'GROUP' and n.node_tree and n.node_tree.library:
            g = n.node_tree
            if g not in seen: seen[g] = g.copy(); seen[g].name = g.name; local_groups(seen[g])
            n.node_tree = seen[g]
def take(f, cn, part, c, bone=None):''')
sub('    if out: publish(name)','''    if out:
        for l in bpy.data.libraries:
            try: l.filepath = "//" + os.path.basename(l.filepath) if os.path.normcase(os.path.dirname(bpy.path.abspath(l.filepath))) == os.path.normcase(P("publish")) else l.filepath
            except Exception as e: print("POSE lib", e)
        publish(name)''')
sub('footL=(-.66, .17, 34, 38), kneeR=(1, -.20, 0), kneeL=(1, .30, 0), clash=1','footL=(-.61, .17, 34, 40), kneeR=(1, -.20, 0), kneeL=(1, .30, 0), clash=1')
sub('footL=(-.64, .17, 30, 40), kneeR=(1, -.24, 0), kneeL=(1, .25, 0), clash=-1','footL=(-.60, .17, 30, 42), kneeR=(1, -.24, 0), kneeL=(1, .25, 0), clash=-1')
open(f,'w').write(s)
