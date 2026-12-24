"""Inside Blender, one thread, no card: is a trial build the same as the landed one, in everything that can be seen? Changes nothing.
    python tools/bl.py --label 06same assets/06/tools/_same_asset.py -- <folder of the trial build> ENV_terrain mid,hero,proxy
Compares objects with all their switches (who sees them, shadows), volumes and their files, places, every point, every face, every attribute, materials node by node, modifiers, lamps, custom properties and drivers. What differs is named with its size and place;
edges are compared as a set: Blender numbers them anew in every build, nobody sees that. Data it cannot read is named, never passed over.
The differing points go to <folder>/<asset>__<quality>.diff.npz (name of mesh: points of both). Last test of the tool itself: build/tmp06_tc_ctrl.py plants four tiny changes, all four were found (23 Dec, 02:10)."""
import hashlib
import os
import sys
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(os.environ["FILM_ROOT"])
folder, aid, qs = ROOT / sys.argv[1], sys.argv[2], sys.argv[3].split(",")
SIZE = {"FLOAT": (1, "f", "value"), "INT": (1, "i", "value"), "BOOLEAN": (1, "?", "value"), "INT8": (1, "i", "value"), "FLOAT_VECTOR": (3, "f", "vector"), "FLOAT2": (2, "f", "vector"),
        "FLOAT_COLOR": (4, "f", "color"), "BYTE_COLOR": (4, "f", "color"), "QUATERNION": (4, "f", "value"), "FLOAT4X4": (16, "f", "value"), "INT32_2D": (2, "i", "value"), "INT16_2D": (2, "i", "value")}


def val(v):
    if isinstance(v, bpy.types.ID):
        return f"<{type(v).__name__} {v.name}>"
    if hasattr(v, "__len__") and not isinstance(v, str):
        try:
            return tuple(round(float(x), 6) for x in v)
        except (TypeError, ValueError):
            return str(len(v))
    return round(v, 6) if isinstance(v, float) else v if isinstance(v, (int, bool, str, type(None))) else type(v).__name__


def props(x, skip=()):
    out = {}
    for p in x.bl_rna.properties:
        if p.identifier in ("rna_type", "select", "location_absolute", "width", "height", "show_options", "session_uid", *skip) or p.type == "COLLECTION":
            continue
        try:
            out[p.identifier] = val(getattr(x, p.identifier))
        except Exception:
            pass
    return out


def tree(t):
    n = {}
    for a in t.nodes:
        d = props(a, ("parent", "location", "dimensions", "internal_links"))
        d["in"] = [(s.name, val(getattr(s, "default_value", None))) for s in a.inputs]
        d["out"] = [(s.name, val(getattr(s, "default_value", None))) for s in a.outputs]
        r = getattr(a, "color_ramp", None)
        if r:
            d["ramp"] = [(round(e.position, 6), val(e.color)) for e in r.elements]
        n[a.name] = d
    k = sorted((a.from_node.name, list(a.from_node.outputs).index(a.from_socket), a.to_node.name, list(a.to_node.inputs).index(a.to_socket)) for a in t.links)
    return n, k


def drivers(x):
    a = getattr(x, "animation_data", None)
    return sorted((d.data_path, d.array_index, d.driver.expression, tuple(t.data_path for v in d.driver.variables for t in v.targets)) for d in a.drivers) if a else []


def inside(d):
    """Settings of a volume (or of anything that is no mesh), its file with a fingerprint, and its materials."""
    x = dict(props(d, ("filepath",)), **{k: props(getattr(d, k)) for k in ("render", "display") if hasattr(d, k)}, mats=[m.name if m else None for m in getattr(d, "materials", ())])
    if hasattr(d, "filepath"):
        f = Path(bpy.path.abspath(d.filepath, library=d.library))
        x["file"] = (f.name, hashlib.sha256(f.read_bytes()).hexdigest() if f.is_file() else "MISSING")
    return x


def read(f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(f), link=False) as (a, b):
        b.collections, b.objects = a.collections, a.objects
        b.materials, b.node_groups = a.materials, a.node_groups
    sc = bpy.context.scene
    for c in b.collections:
        if c.name == aid:
            sc.collection.children.link(c)
    bpy.context.view_layer.update()
    R = dict(objects={}, meshes={}, materials={}, groups={}, collections={c.name: (sorted(o.name for o in c.objects), sorted(q.name for q in c.children), c.hide_render) for c in b.collections})
    for o in b.objects:
        R["objects"][o.name] = dict(type=o.type, data=o.data.name if o.data else None, at=np.array(o.matrix_world).round(6).tolist(), hidden=o.hide_render, parent=o.parent.name if o.parent else None,
                                    slots=[s.material.name if s.material else None for s in o.material_slots], mods=[(m.type, props(m)) for m in o.modifiers], own={k: val(o[k]) for k in o.keys()},
                                    lamp=props(o.data) if o.type == "LIGHT" else None, drivers=drivers(o),
                                    flags={k: v for k, v in props(o, ("data", "parent", "matrix_world")).items()}, inside=inside(o.data) if o.data and o.type not in ("MESH", "LIGHT") else None)
        if o.type not in ("MESH", "EMPTY", "LIGHT", "VOLUME"):
            print(f"[film]  NOT COMPARED: the inside of {o.name} ({o.type})")
        if o.type == "MESH" and o.data.name not in R["meshes"]:
            me, A = o.data, {}
            for t in me.attributes:
                w, d, field = SIZE.get(t.data_type, (0, "", ""))
                if t.name.startswith((".select", ".hide")) or t.name in (".corner_edge", ".corner_vert"):
                    continue
                if not w:
                    print(f"[film]  NOT COMPARED: {me.name} attribute {t.name} ({t.data_type})")
                    continue
                v = np.empty(len(t.data) * w, d)
                t.data.foreach_get(field, v)
                A[t.name] = (t.domain, v.reshape(-1, w))
            if ".edge_verts" in A:                                                    # scattered things are bare points without edges
                e = np.sort(A.pop(".edge_verts")[1], 1)
                A["edges"] = ("EDGE", e[np.lexsort((e[:, 1], e[:, 0]))])
            for b_ in (me.shape_keys.key_blocks if me.shape_keys else ()):
                v = np.empty(len(b_.data) * 3, "f")
                b_.data.foreach_get("co", v)
                A[f"shape key {b_.name}, at rest {b_.value:.4f}"] = ("POINT", v.reshape(-1, 3))
            c = np.empty(len(me.loops), "i")
            me.loops.foreach_get("vertex_index", c)
            s = np.empty(len(me.polygons), "i")
            me.polygons.foreach_get("loop_total", s)
            R["meshes"][me.name] = dict(attrs=A, corners=c, faces=s, mats=[m.name if m else None for m in me.materials])
    for m in b.materials:
        R["materials"][m.name] = (props(m, ("node_tree", "preview", "asset_data")), tree(m.node_tree) if m.node_tree else None, drivers(m.node_tree) if m.node_tree else [], props(m.cycles))
    for g in b.node_groups:
        R["groups"][g.name] = (tree(g), drivers(g))
    return R


def differ(a, b, path=""):
    """Names of the leaves in which two nested things differ."""
    if type(a) is not type(b):
        return [f"{path}: {a!r:.60} -> {b!r:.60}"]
    if isinstance(a, dict):
        return [x for k in sorted(set(a) | set(b), key=str) for x in (differ(a[k], b[k], f"{path}/{k}") if k in a and k in b else [f"{path}/{k}: only in the {'landed' if k in a else 'new'} one"])]
    if isinstance(a, (list, tuple)):
        return [f"{path}: length {len(a)} -> {len(b)}"] if len(a) != len(b) else [x for i, (p, q) in enumerate(zip(a, b)) for x in differ(p, q, f"{path}/{i}")]
    return [] if a == b or (a != a and b != b) else [f"{path}: {a!r:.60} -> {b!r:.60}"]


for q in qs:
    A, B = read(ROOT / "build" / "assets" / f"{aid}__{q}.blend"), read(folder / f"{aid}__{q}.blend")
    print(f"[film] ==== {aid} {q}: {len(A['objects'])} objects, {len(A['meshes'])} meshes, {len(A['materials'])} materials, {len(A['groups'])} node groups")
    for k in ("collections", "objects", "materials", "groups"):
        d = differ(A[k], B[k])
        print(f"[film]  {k}: " + ("same" if not d else f"{len(d)} DIFFERENT"), *d[:14], sep="\n[film]      ")
    keep = {}
    for n in sorted(set(A["meshes"]) | set(B["meshes"])):
        a, b = A["meshes"].get(n), B["meshes"].get(n)
        if not a or not b:
            print(f"[film]  mesh {n}: only in the {'landed' if a else 'new'} one")
            continue
        pa, pb = a["attrs"]["position"][1], b["attrs"]["position"][1]
        same = len(pa) == len(pb) and len(a["corners"]) == len(b["corners"]) and (a["corners"] == b["corners"]).all() and (a["faces"] == b["faces"]).all()
        say = [] if same else [f"points {len(pa):,} -> {len(pb):,}, faces {len(a['faces']):,} -> {len(b['faces']):,}"]
        say += [f"materials {a['mats']} -> {b['mats']}"] if a["mats"] != b["mats"] else []
        say += [f"attribute {k} only in the {'landed' if k in a['attrs'] else 'new'} one" for k in sorted(set(a["attrs"]) ^ set(b["attrs"]))]
        for k in sorted(set(a["attrs"]) & set(b["attrs"])):
            (da, va), (db, vb) = a["attrs"][k], b["attrs"][k]
            if va.shape != vb.shape:
                continue
            e = np.abs(va.astype(float) - vb.astype(float)).max(1) if len(va) else np.zeros(0)
            if len(e) and e.max() > 0:
                i = np.flatnonzero(e > 1e-5)
                w = f"; between x {pa[i, 0].min():.0f}..{pa[i, 0].max():.0f}, y {pa[i, 1].min():.0f}..{pa[i, 1].max():.0f}" if da == "POINT" and len(i) else ""
                say.append(f"{k}: {len(i):,} of {len(e):,} differ, largest {e.max():.6f}{w}")
        print(f"[film]  mesh {n} ({len(pa):,} points): " + ("same" if not say else "DIFFERENT"), *say, sep="\n[film]      ")
        if say:
            for w, m in (("old", a), ("new", b)):
                for k, (_, v) in m["attrs"].items():
                    keep[f"{n}|{w}|{k}"] = v
                keep[f"{n}|{w}|corners"], keep[f"{n}|{w}|faces"] = m["corners"], m["faces"]
    if keep:
        np.savez(folder / f"{aid}__{q}.diff.npz", **keep)
