"""Before/after of 8 key frames, from the newest linear EXR of each: venv/Scripts/python.exe post/keys.py [--from stills/ASM/round_1] [--frames 185,330]
Left: the render as plain sRGB at the same exposure. Right: what he sees. Writes stills/VISION/keys/fNNNN_ba.jpg (full size pairs) and stills/VISION/keys_before_after.jpg. Safe to repeat."""
import sys, os, glob, json, time
import numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); os.chdir(ROOT); sys.path.insert(0, HERE); import still, eye, adapt, exrio
KEYS = {185: "room, kitchen side", 330: "at the door", 388: "door opens", 528: "tree against the sun", 811: "up into the crown", 1036: "leaf up close", 1265: "back at the house", 1500: "inside again, dark"}
av = sys.argv[1:]; opt = lambda n, d=None: av[av.index("--" + n) + 1] if "--" + n in av else d
src = opt("from"); want = [int(x) for x in opt("frames", ",".join(map(str, KEYS))).split(",")]; out = "stills/VISION/keys"; os.makedirs(out, exist_ok=True); adapt.refresh(); rows, used = [], {}
def one(f):
    c = sorted((p for d in ([src] if src else ["stills/ASM/round_*", "stills/CRITIC/*"]) for p in glob.glob(f"{d}/f{f:04d}.exr") if os.path.getsize(p) > 2e5), key=os.path.getmtime)
    if not c: print(f"f{f:04d}: no EXR yet"); return
    p = c[-1]; rgb = exrio.read(p)[0]; s = still.state_for(p, rgb, {}); im = still.to8(eye.finish(rgb, s)); pair = np.hstack([still.to8(still.srgb(rgb * 2.0 ** s["ev"]).astype(np.float32)), im]); still.save(f"{out}/f{f:04d}_ba.jpg", pair)
    r = cv2.resize(pair, (1600, 450), interpolation=cv2.INTER_AREA)
    for x, t in ((8, f"f{f} {(f - 1) / 30:.1f}s render"), (808, KEYS.get(f, "eye"))): cv2.putText(r, t, (x, 20), 0, .5, (0, 0, 0), 3, cv2.LINE_AA); cv2.putText(r, t, (x, 20), 0, .5, (255, 255, 255), 1, cv2.LINE_AA)
    rows.append((f, r)); used[f] = [p.replace(os.sep, "/"), time.strftime("%H:%M", time.localtime(os.path.getmtime(p))), round(s["ev"], 2)]; print(f"f{f:04d}  ev {s['ev']:+.2f}  from {used[f][0]} {used[f][1]}", flush=True)
adapt.track()
with ThreadPoolExecutor(max(1, min(3, int((still.free_gb() - 4) / 1.2)))) as ex: list(ex.map(one, want))      # same memory limit as still.py
rows = [r for _, r in sorted(rows, key=lambda x: x[0])]; used = dict(sorted(used.items()))
if rows: still.save("stills/VISION/keys_before_after.jpg", np.vstack(rows)); json.dump(used, open(out + "/sources.json", "w"), indent=1); print(os.path.abspath("stills/VISION/keys_before_after.jpg"))
