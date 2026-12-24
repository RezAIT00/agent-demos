f='core/samurai.py'; s=open(f).read()
def sub(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
sub('''    bpy.data.orphans_purge(do_recursive=True)
    if out''','''    bpy.data.orphans_purge(do_recursive=True); share_images()
    if out''')
sub('def part_is_px(o)','''def share_images():
    """packed textures -> publish/tex/shared/<hash>: the six SAM files share one copy on disk"""
    import hashlib; d = P("publish", "tex", "shared"); os.makedirs(d, exist_ok=True)
    for im in bpy.data.images:
        if im.source != 'FILE' or not im.packed_file: continue
        b = bytes(im.packed_file.data); ext = {b"\\x89PN": ".png", b"\\xff\\xd8\\xff": ".jpg", b"v/1": ".exr"}.get(b[:3], os.path.splitext(im.filepath_raw)[1] or ".png"); f = os.path.join(d, hashlib.sha1(b).hexdigest()[:16] + ext)
        if not os.path.exists(f): t = f + f".{os.getpid()}"; open(t, "wb").write(b); os.replace(t, f)
        im.unpack(method='REMOVE'); im.filepath = f
def part_is_px(o)''')
sub('''            for cn in [f"{part}_{w}_{pn}", f"{part}_{w}"]:
                try: pc = append_collection(f, cn)
                except KeyError as e: print("POSE:", e); continue''','''            with bpy.data.libraries.load(f) as (lib, _): names = set(lib.collections)
            for cn in [f"{part}_{w}_{pn}", f"{part}_{w}"]:
                if cn not in names: continue
                pc = append_collection(f, cn)''')
open(f,'w').write(s)
g='work/POSE/go.sh'; t=open(g).read().replace('$Q gpu','$Q cpu').replace('for k in $1; do one $k $2 & done; wait','n=0; for k in $1; do one $k $2 & n=$((n+1)); [ $((n%2)) = 0 ] && wait; done; wait'); open(g,'w').write(t)
