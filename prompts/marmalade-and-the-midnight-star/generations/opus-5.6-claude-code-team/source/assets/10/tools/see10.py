"""10. Who is in the picture, when, where and how big, and who runs into whom. Plain Python, a second; reads what lib/ensemble.py wrote at the last assemble.

    python assets/10/tools/see10.py SH010                     one line per person: frames in the picture, biggest size, nearest neighbour
    python assets/10/tools/see10.py SH010 CRD_12 270 296 4    screen place (0-1 from bottom left) of head and feet and size (part of the frame height), frame by frame
Size counts from the feet to the head. Whether something stands in front of him is not checked: look at the sheet.
"""
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
ASPECT = 1 / 0.419


def load(shot):
    d = json.loads((ROOT / "build" / "10" / f"track_{shot}.json").read_text())
    M = np.array(d["cam"]).reshape(-1, 4, 4)
    M[:, :3, :3] /= np.linalg.norm(M[:, :3, :3], axis=1, keepdims=True)
    return d, np.linalg.inv(M), np.array(d["lens"])


def project(inv, lens, p):
    q = np.einsum("nij,nj->ni", inv, np.column_stack([p, np.ones(len(p))]))
    z = -q[:, 2]
    s = lens / np.maximum(z, 1e-3) / 36.0
    return 0.5 + s * q[:, 0], 0.5 + s * q[:, 1] * ASPECT, z


def main():
    shot = sys.argv[1]
    d, inv, lens = load(shot)
    F = np.arange(d["first"], d["last"] + 1)
    rows = {}
    for k, v in d["who"].items():
        head, foot = np.array(v["head"]), np.array(v["foot"])
        hx, hy, hz = project(inv, lens, head)
        fx, fy, fz = project(inv, lens, foot)
        size = np.where(hz > 0.2, v["h"] * lens / np.maximum(hz, 0.2) / 36.0 * ASPECT, 0)
        on = (hz > 0.2) & (hx > 0) & (hx < 1) & (hy > 0) & (hy < 1) & ~np.isin(F, v["hidden"])
        rows[k] = dict(head=head, foot=foot, hx=hx, hy=hy, fx=fx, fy=fy, size=size, on=on, z=hz, w=v["w"], hid=np.isin(F, v["hidden"]))
    if len(sys.argv) > 2:
        a, b, st = (int(x) for x in sys.argv[3:6])
        for k in sys.argv[2].split(","):
            r = rows[k]
            for f in range(a, b + 1, st):
                i = f - d["first"]
                print(f"{k} f{f}: head {r['hx'][i]:.2f} {r['hy'][i]:.2f}  feet {r['fx'][i]:.2f} {r['fy'][i]:.2f}  size {r['size'][i]:.2f}  {r['z'][i]:.1f} m away{'' if r['on'][i] else '   OUT'}")
        return
    names = list(rows)
    for k in names:
        r = rows[k]
        big = r["on"] & (r["size"] > 0.08)
        near = min(((np.where(r["hid"] | rows[o]["hid"], 9, np.linalg.norm(r["foot"] - rows[o]["foot"], axis=1) - r["w"] - rows[o]["w"]).min(), o) for o in names if o != k), default=(9, "-"))
        i = int(np.argmax(np.where(r["on"], r["size"], 0)))
        print(f"{k:16s} in picture {r['on'].sum():4d} f, readable (over 8 %) {big.sum():4d} f" + (f" f{F[big].min()}-{F[big].max()}, biggest {r['size'][i]:.2f} on f{F[i]} at x {r['hx'][i]:.2f}" if big.any() else "") + f"; nearest: {near[1]} {near[0]:.2f} m")


if __name__ == "__main__":
    main()
