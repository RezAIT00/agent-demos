"""Lists for the others, from the layout and the houses themselves (no Blender, half a minute):   python assets/05/tools/lists05.py [--dev]
bulbs.json   for 08: every line of coloured bulbs in the world (ends, middle, length, main colour), so that one lamp of the same colour can stand below it
feet.json    for 06: what stands on the ground in street and square besides the houses (lamps, stalls, benches, bandstand, tower, gate, kerbs)"""
import json
import math
import sys
from pathlib import Path

ROOT = next(p for p in Path(__file__).resolve().parents if (p / "core").is_dir())
from unittest.mock import MagicMock
sys.modules["bpy"] = sys.modules["mathutils"] = sys.modules["bmesh"] = MagicMock()                                     # ENV_mainstreet places its groups without Blender
sys.path[:0] = [str(ROOT / "assets" / "05" / ("dev" if "--dev" in sys.argv else "")), str(ROOT)]
import numpy as np  # noqa: E402

import canopy05  # noqa: E402
import ENV_mainstreet as M  # noqa: E402
import ENV_square  # noqa: E402
import house05  # noqa: E402
import layout05 as L  # noqa: E402
from core import world as W  # noqa: E402

lines, doors, yard = [], [], []
SIZE = dict(giftpile=(0.95, 0.42), lanterntrio=(0.75, 0.36), snowfamily=(1.7, 0.9), littree=(0.5, 0.5), giantcane=(0.3, 0.3), sledgeset=(1.9, 0.8), barrelset=(1.6, 0.9))
for s in L.SHOPS + L.HOUSES:
    h, z0 = house05.make_house(s, 0)
    if "shop" in s:
        doors += [house05.to_world(s, 0, p)[:2] for _, p, *_ in h.doors[:1]]
    for part, x, y, yaw in getattr(h, "feet", []):
        X, Y, _ = house05.to_world(s, z0, (x, y, 0))
        yard.append(dict(name=f"{s['id']}_{part}_{len(yard)}", kind=part, x=round(X, 3), y=round(Y, 3), w=SIZE[part][0], d=SIZE[part][1], yaw=round((s["yaw"] + yaw) % 360, 1)))
    for P, col in getattr(h, "strung", []):
        Q = np.array([house05.to_world(s, z0, p) for p in P])
        d = np.linalg.norm(np.diff(Q, axis=0), axis=1).sum()
        lines.append(dict(house=s["id"], colour=next(k for k, v in L.GLOWS.items() if v == col), hex=col, first=[round(float(v), 2) for v in Q[0]], middle=[round(float(v), 2) for v in Q[len(Q) // 2]],
                          last=[round(float(v), 2) for v in Q[-1]], length=round(float(d), 1), lit_at=round(L.lit_at(*Q[len(Q) // 2][:2]), 4)))
themes, y, k = ("pink", "teal", "red", "blue", "violet", "green"), -92.0, 0                  # as strings() in ENV_mainstreet.py
while y < -27:
    a, c = (y, y + 4.4) if k % 2 == 0 else (y + 4.4, y)
    lines.append(dict(house="street", colour=themes[k % 6], hex=L.GLOWS[themes[k % 6]], first=[-4.86, round(a, 2), 5.95], middle=[0.0, round(y + 2.2, 2), 5.05], last=[4.86, round(c, 2), 5.95], length=10.8, lit_at=round(L.lit_at(0, y + 2.2), 4)))
    y, k = y + 4.4, k + 1
for s in canopy05.strings():                                                     # over the square, from the great tree (first) to a house (last)
    P = s["P"]
    lines.append(dict(house="canopy", colour=s["colours"][0], hex=L.GLOWS[s["colours"][0]], first=[round(float(v), 2) for v in P[0]], middle=[round(float(v), 2) for v in P[len(P) // 2]],
                      last=[round(float(v), 2) for v in P[-1]], length=round(s["length"], 1), lit_at=round(L.lit_at(*P[len(P) // 2][:2]), 4)))
out = dict(about="Lines of bulbs on roof edges, across the street (05) and over the square (house: canopy). They shine but light nothing (contract section 9): a lamp of the same colour below the middle makes the pool on wall and snow. Main colour: four of six bulbs.", lines=lines)
(ROOT / "assets" / "05" / "bulbs.json").write_text(json.dumps(out, indent=1), "utf-8")
feet = [dict(name=lm.id, kind="lamp", x=round(lm.x, 3), y=round(lm.y, 3), radius=0.22) for lm in W.lamp_positions()]
for a, r, name, _ in L.STALLS + [(154.5, 22.0, "lanterns", 0), (191.5, 22.4, "stars", 0)]:
    x, y = L.polar(a, r)
    feet.append(dict(name=f"stall_{name}", kind="stall", x=round(x, 3), y=round(y, 3), w=2.4, d=1.5, yaw=round(math.degrees(W.yaw_to((x, y), (0, 0))), 2)))
for i, (a, r) in enumerate(L.BENCHES):
    x, y = L.polar(a, r)
    feet.append(dict(name=f"bench_{i + 1}", kind="bench", x=round(x, 3), y=round(y, 3), w=1.6, d=0.6, yaw=round(math.degrees(W.yaw_to((x, y), (0, 0))), 2)))
for name, (x, y, yaw) in L.STREET.items():
    feet.append(dict(name=f"street_{name}", kind=name, x=x, y=y, w=dict(stall=1.4, bench=1.6, snowman=0.9)[name], d=dict(stall=0.9, bench=0.6, snowman=0.9)[name], yaw=yaw))
for i, (a, r, part) in enumerate(ENV_square.RIM):
    x, y = L.polar(a, r)
    feet.append(dict(name=f"rim_{i}_{part[0]}", kind=part[0], x=round(x, 3), y=round(y, 3), w=SIZE[part[0]][0], d=SIZE[part[0]][1], yaw=round(math.degrees(W.yaw_to((x, y), (0, 0))), 2)))
B = L.BANDSTAND
feet.append(dict(name="bandstand", kind="round", x=B["x"], y=B["y"], radius=B["r"] + 0.35))
feet += [dict(name=n["id"], kind="building", x=n["x"], y=n["y"], w=n["w"], d=n["d"], yaw=n["yaw"]) for n in (L.TOWER, L.GATE)]
E = MagicMock()
M.clutter(E, doors)
feet += [dict(name=f"street_group_{i}", kind="group", x=round(x, 3), y=round(y, 3), radius=round(q, 2)) for i, (x, y, q) in enumerate(E.placed5)] + yard
(ROOT / "assets" / "05" / "feet.json").write_text(json.dumps(dict(about="Feet of 05 on the ground besides the houses (those are in footprints.json). x, y centre, metres; yaw in degrees, w across, d deep.",
                                                                  kerbs=dict(street_x=[-L.FACE_X, L.FACE_X], street_y=[-92.0, -24.0]), feet=feet), indent=1), "utf-8")
print(len(lines), "lines of bulbs;", len(feet), "feet")
