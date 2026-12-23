"""Puffs of slice dust whose number changes while the shutter is open (then motion blur joins two different puffs). blender -b world/slice.blend --python flight/dust_shift.py"""
import bpy, json, os, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); F = json.load(open(R + "/flight/flight.json")); me = bpy.data.objects["WS_SLICE_DUST"].data; a = {k: np.array([v.value for v in me.attributes[k].data]) for k in ("birth", "life")}; b, e = a["birth"], a["birth"] + a["life"] * 30
P = np.zeros((len(me.vertices), 3)); me.vertices.foreach_get("co", P.ravel()) if False else None
print("DUST", len(b), "puffs; first puffs 0-1899, expire from scene", round(e[:1900].min(), 1), "| pouring 1900-2799, expire from", round(e[1900:2800].min(), 1))
for f in list(range(31, 146)) + list(range(2172, 2215)):
    s, w = F[f - 1]["scene_frame"], F[f - 1]["shutter"] / 2; lo, mi, hi = ((b < t) & (e > t) for t in (s - w, s, s + w)); idx = np.arange(len(b)); num = lambda m: np.where(m, np.cumsum(m) - 1, -1); n0, n1, n2 = num(lo), num(mi), num(hi); bad = mi & (((n0 != n1) & lo) | ((n2 != n1) & hi)); bad |= mi & ~(lo & hi)
    W = mi * (1 - np.clip((s - b) / (e - b), 0, 1)) ** 2                                   # how visible a puff is
    print("DUST", f, "alive", int(mi.sum()), "wrongly joined", int(bad.sum()), f"= {100 * (W * bad).sum() / max(W.sum(), 1e-9):.0f} % of what is visible; first puffs {100 * bad[:1900].sum() / max(mi[:1900].sum(), 1):.0f} %")
