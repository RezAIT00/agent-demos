"""10. Memory of a crowd (contract section 11, `board/requests/10-from-01-memory.md`). Called by Cast.finish() in lib/ensemble.py; nothing of it can be seen.

    slim.crowd(C)      after everybody is baked:
                       1. villagers who are not used in this shot lose their meshes and hairs (their rig stays, hidden: other modules look it up)
                       2. face shapes that never move in this shot are removed from the villager's own mesh
                       3. curves that never change keep one key; the others lose every key that a straight line between its neighbours replaces (rotation 0.05 degrees, 0.3 mm, face 0.004; four times as much for the far ones)
    slim.metres(shot_id, name)     how near somebody comes to the lens while in the picture, from assets/10/near.json (written by assets/10/tools/near.py from the last track). None: not known
    slim.is_far(shot_id, name)     True from FAR metres on: the light version of 04. One person, one shot, one version: it never changes inside a shot"""
import json
from functools import lru_cache
from pathlib import Path

import bpy
import numpy as np

FAR = 10.0
TABLE = Path(__file__).resolve().parents[1] / "assets" / "10" / "near.json"


@lru_cache(None)
def _table():
    return json.loads(TABLE.read_text()) if TABLE.exists() else {}


def metres(shot, name):
    return _table().get(shot, {}).get(name)


def is_far(shot, name):
    m = metres(shot, name)
    return m is not None and m >= FAR


def nearest(track):
    """{name: metres} from a track (Cast.track): the smallest distance to the lens while in the picture, as if through 28 mm (10 m through 85 mm count as 3.3 m: it is the size in the picture that matters), 999 for somebody who is never in it. A margin of three quarters of the height all round the picture counts as in it."""
    if not track.get("cam"):
        return {}
    n = len(track["cam"])
    M = np.array(track["cam"]).reshape(n, 4, 4)
    R, P, L = M[:, :3, :3], M[:, :3, 3], np.array(track["lens"])
    out = {}
    for k, v in track["who"].items():
        seen = np.ones(n, bool)
        seen[[f - track["first"] for f in v["hidden"]]] = False
        X = 0.5 * (np.array(v["head"]) + np.array(v["foot"]).reshape(n, 3))
        q = np.einsum("nji,nj->ni", R, X - P)
        s = L / 36 * 960 / np.maximum(-q[:, 2], 0.05)
        m = 0.75 * v["h"] * s
        seen &= (-q[:, 2] > -0.5 * v["h"]) & (np.abs(q[:, 0] * s) < 480 + m) & (np.abs(q[:, 1] * s) < 201 + m)
        out[k] = round(float((np.linalg.norm(X - P, axis=1) * 28.0 / L)[seen].min()), 1) if seen.any() else 999.0
    return out


# ------------------------------------------------------------------ curves
def curves_of(idb):
    ad = getattr(idb, "animation_data", None)
    act = ad.action if ad else None
    if not act:
        return []
    if hasattr(act, "layers") and act.layers:
        slot = getattr(ad, "action_slot", None)
        out = []
        for la in act.layers:
            for st in la.strips:
                bag = st.channelbag(slot) if slot and hasattr(st, "channelbag") else None
                out += list(bag.fcurves) if bag else []
        return out
    return list(act.fcurves)


def tolerance(path):
    if "rotation" in path:
        return 0.0009
    if "value" in path:
        return 0.004
    return 0.0003                                               # location, scale


def needed(V, tol):
    """V (curves, frames), tol (curves): which keys are needed so that straight lines stay within tol. Blocks of 16 frames, halved until they fit."""
    m, n = V.shape
    top = 16
    N = (n - 2) // top * top + top + 1                          # n - 1 rounded up to a multiple of 16, plus one
    P = np.concatenate([V, np.repeat(V[:, -1:], N - n, 1)], 1) if N > n else V
    keep = np.zeros((m, N), bool)
    keep[:, 0] = True
    keep[:, n - 1] = True
    live = np.ones((m, (N - 1) // top), bool)
    s = top
    while True:
        i0 = np.arange(0, N - 1, s)
        if s == 1:
            c, b = np.nonzero(live)
            keep[c, i0[b]] = keep[c, i0[b] + 1] = True
            break
        t = np.arange(s + 1) / s
        idx = i0[:, None] + np.arange(s + 1)[None]
        seg = P[:, idx]                                         # curves, blocks, s + 1
        lin = seg[:, :, :1] + (seg[:, :, -1:] - seg[:, :, :1]) * t
        bad = (np.abs(seg - lin).max(2) > tol[:, None]) & live
        c, b = np.nonzero(live & ~bad)
        keep[c, i0[b]] = keep[c, i0[b] + s] = True
        live = np.repeat(bad, 2, axis=1)
        s //= 2
    flat = np.ptp(V, axis=1) < 1e-6
    keep[flat] = False
    keep[flat, 0] = True
    return keep[:, :n]


def thin(idbs, wide=1.0):
    """Drops superfluous keys of baked curves (one linear key per frame). Returns (keys before, keys after)."""
    groups, before, after = {}, 0, 0
    for idb in idbs:
        for fc in curves_of(idb):
            n = len(fc.keyframe_points)
            if n < 20:
                continue
            co = np.empty(2 * n, "f")
            fc.keyframe_points.foreach_get("co", co)
            x = co[0::2]
            if x[-1] - x[0] != n - 1 or fc.keyframe_points[0].interpolation != "LINEAR":
                continue                                        # not baked on ones: leave it
            groups.setdefault((n, float(x[0])), []).append((fc, co[1::2].copy(), tolerance(fc.data_path) * wide))
    for (n, x0), L in groups.items():
        V = np.stack([v for _, v, _ in L]).astype(float)
        K = needed(V, np.array([t for _, _, t in L]))
        for (fc, v, _), k in zip(L, K):
            i = np.flatnonzero(k)
            before += n
            after += len(i)
            if len(i) == n:
                continue
            fc.keyframe_points.clear()
            fc.keyframe_points.add(len(i))
            co = np.empty(2 * len(i), "f")
            co[0::2], co[1::2] = x0 + i, v[i]
            fc.keyframe_points.foreach_set("co", co)
            fc.keyframe_points.foreach_set("interpolation", [1] * len(i))
            fc.update()
    return before, after


# ------------------------------------------------------------------ faces
def still_faces(ob):
    """Removes the face shapes that nobody moves in this shot. Returns how many."""
    me = ob.data
    sk = me.shape_keys
    if sk is None or me.users > 1 or me.library or sk.library:
        return 0
    ad = sk.animation_data
    if ad and ad.drivers:
        return 0
    moves = {fc.data_path for fc in curves_of(sk)}
    gone = [k for k in sk.key_blocks[1:] if f'key_blocks["{k.name}"].value' not in moves and abs(k.value) < 1e-4]
    if any(k.relative_key in gone for k in sk.key_blocks if k not in gone):
        return 0
    n = len(gone)
    for name in [k.name for k in gone]:
        ob.shape_key_remove(sk.key_blocks[name])
    return n


# ------------------------------------------------------------------ all of it
def strip(r, name):
    """Takes the meshes and hairs of a person out of the shot. The rig and what others have hung on it stay."""
    r.hide_render = r.hide_viewport = True
    for o in list(r.children_recursive):
        if o.type in {"MESH", "CURVES"} and o.name.startswith(name):
            d = o.data
            bpy.data.objects.remove(o)
            if d.users == 0:
                (bpy.data.meshes if isinstance(d, bpy.types.Mesh) else bpy.data.hair_curves).remove(d)


def crowd(C):
    near = getattr(C, "near", {})
    far = getattr(C, "distant", ())
    b = a = faces = 0
    unused, unseen, moved = [], [], []
    for name, r in list(C.o.items()):
        if not name.startswith(("CRD_", "CHR_")) or name == "CHR_marmalade" or getattr(r, "type", "") != "ARMATURE":
            continue
        if name not in C.used:                                  # only copies of them act
            strip(r, name)
            unused.append(name)
            continue
        if near.get(name) == 999.0 and name not in far:         # acts, but never in the picture
            strip(r, name)
            unseen.append(name)
            continue
        m = near.get(name)
        if name.startswith("CRD_") and m is not None and is_far(C.shot.id, name) != (m >= FAR):
            moved.append(f"{name} {m:.0f} m")
        kids = list(r.children_recursive)
        for o in kids:
            if o.type == "MESH" and name.startswith("CRD_"):
                faces += still_faces(o)
        x, y = thin([r] + kids + [o.data.shape_keys for o in kids if o.type == "MESH" and o.data.shape_keys], 4.0 if name in far or (m or 0) >= FAR else 1.0)
        b, a = b + x, a + y
    print(f"   memory: keys {b / 1e6:.2f} -> {a / 1e6:.2f} million; {faces} face shapes that never move, {len(unused)} unused and {len(unseen)} never visible people taken out")
    if unseen:
        print("   never in the picture:", " ".join(unseen))
    if moved:
        print(f"   note: other side of {FAR:.0f} m than assets/10/near.json says; run assets/10/tools/near.py {C.shot.id} and assemble again:", ", ".join(moved[:12]))
