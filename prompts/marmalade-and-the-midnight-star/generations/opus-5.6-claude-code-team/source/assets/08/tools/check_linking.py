"""08. Light linking of a built shot, no rendering. A collection that both includes and excludes is a fault: with a single included object a lamp reaches nothing but the included ones (SH120, 22 Dec: no key on the snow).
    python tools/bl.py --label linkSH120 --blend build/shots/SH120.blend assets/08/tools/check_linking.py
faults(bpy.data) gives a list of texts and can be called from any script with the shot open."""
import bpy

KINDS = ("receiver_collection", "blocker_collection")


def states(c):
    """(name, INCLUDE or EXCLUDE) of everything in a light collection, as Cycles reads it: a child collection counts as a whole with the state of its entry."""
    out = [(o.name, m.light_linking.link_state) for o, m in zip(c.objects, c.collection_objects)]
    for k, m in zip(c.children, c.collection_children):
        out += [(o.name, m.light_linking.link_state) for o in k.all_objects]
    return out


def table(data):
    """[(collection, kind, included names, excluded names, lamps)]"""
    use = {}
    for o in data.objects:
        for k in KINDS:
            c = getattr(o.light_linking, k)
            if c is not None:
                use.setdefault((c.name, k), []).append(o.name)
    out = []
    for (n, k), lamps in sorted(use.items()):
        s = states(data.collections[n])
        out.append((n, k, sorted(a for a, b in s if b == "INCLUDE"), sorted(a for a, b in s if b == "EXCLUDE"), sorted(lamps)))
    return out


def faults(data):
    return [f"{n} ({k.split('_')[0]}): {len(i)} INCLUDE and {len(e)} EXCLUDE in one collection, so {', '.join(l[:4])}{' and ' + str(len(l) - 4) + ' more' if len(l) > 4 else ''} reach only {', '.join(i[:3])} ..."
            for n, k, i, e, l in table(data) if i and e]


if __name__ == "__main__":
    sid = bpy.context.scene.get("film_shot", "?")
    T, bad = table(bpy.data), faults(bpy.data)
    copies = sorted({n.split("_")[1][-3:] for *_, i, e, l in T for n in i + e if n.startswith("CRD_") and len(n.split("_")[1]) > 2})
    print(f"[film] {sid}: {len(T)} light collections, {sum(1 for t in T if t[3])} of them exclude, {len(bad)} faults; copies in them: {len(copies)}")
    for n, k, i, e, l in T:
        if e:
            print(f"[film]    {sid} {n} {k.split('_')[0]}: INCLUDE {len(i)}, EXCLUDE {len(e)}, lamps {len(l)}")
    for t in bad:
        print(f"[film] FAULT {sid} {t}")
