"""Waits until there is something to look at in the final render, then says what and exits: a new finding, n new clean stretches, the end of a part, a stall, little disk space.
python flight/wait_chunk.py [n=2] [stall=25 minutes]"""
import sys, os, json, time, glob, shutil
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); A = dict(x.split("=", 1) for x in sys.argv[1:]); P = "flight/work/render/state.json"; CH = json.load(open("flight/work/final/chunks.json")); ENDS = [145, 657, 1000, 1488, 2043, 2221]; key = {max(a - 6, 1): (a, b) for a, b in CH}
def st():
    try: z = json.load(open(P)); return z["done"], z["notes"]
    except (OSError, ValueError): return {}, {}
d0, _ = st(); t0 = time.time()
while True:
    time.sleep(15); d, n = st(); new = [k for k in d if d.get(k) != d0.get(k)]; bad = [k for k in new if n.get(k)]; fr = glob.glob("renders/frames/*.exr"); last = max((os.path.getmtime(f) for f in fr), default=t0); main = sum("main" in f for f in fr)
    part = [e for e in ENDS if any(key[int(k)][1] >= e >= key[int(k)][0] for k in new if int(k) in key)]; why = []
    if bad: why.append("FINDINGS: " + " || ".join(f"{key.get(int(k), k)}: " + " | ".join(n[k])[:500] for k in bad))
    if part: why.append(f"chunk with the end of part {part} is through")
    if len(new) >= int(A.get("n", 2)): why.append(f"{len(new)} new stretches")
    if main < 2221 and time.time() - max(last, t0) > 60 * float(A.get("stall", 25)): why.append(f"NO NEW FRAME for {(time.time() - last) / 60:.0f} minutes")
    if shutil.disk_usage("D:/").free >> 30 < 20: why.append("LESS THAN 20 GB FREE")
    if why: print(time.strftime("%H:%M"), "; ".join(why), "| looked at:", " ".join("-".join(map(str, key.get(int(k), (k,)))) for k in sorted(new, key=int)), f"| main frames {main}, graded {len(glob.glob('renders/frames_png/film_*.png'))}, {shutil.disk_usage('D:/').free >> 30} GB free"); break
