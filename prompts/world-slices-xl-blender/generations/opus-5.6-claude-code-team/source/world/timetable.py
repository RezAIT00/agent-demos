"""How long do the remaining frames take? Seconds per film frame (land at 48 samples + clouds at 12), measured along the film (world/cache/timing), kept in world/cache/timetable.json, scaled by what the last finished frames really took.
<py> world/timetable.py --make      builds the table from world/tests/project.py        <py> world/timetable.py [768,1001]      when these frames and the end are reached, for renders/frames"""
import os, re, json, sys, time
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); TABLE = os.path.join(H, "cache", "timetable.json"); START = 55.      # a chunk: start of Blender, reading the scene, first frame


def pace(out, T, last=300):
    """what the last frames took against the table (frames that are done in renders/<out>/log.txt)"""
    R = {}
    try: L = open(os.path.join(out, "log.txt"), encoding="utf-8", errors="replace").read()
    except OSError: return 1.
    for m in re.finditer(r"^FRAME (\w+) (\d+) .*?total ([\d.]+)", L, re.M): R.setdefault(int(m[2]), {})[m[1]] = float(m[3])
    P = [f for f in R if len(R[f]) == 2 and f <= len(T)][-last:]; return min(1.6, max(.6, sum(sum(R[f].values()) for f in P) / sum(T[f - 1] for f in P))) if len(P) > 20 else 1.


def left(out, frames, chunks):
    """seconds for these frames in so many chunks, plus <out>/extra.txt (minutes the card is needed for something else before the end)"""
    T = json.load(open(TABLE)); x = 0.
    try: x = float(open(os.path.join(out, "extra.txt")).read().split()[0])
    except (OSError, ValueError, IndexError): pass
    return pace(out, T) * sum(T[f - 1] for f in frames) + START * chunks + 60 * x


if __name__ == "__main__":
    os.chdir(RT); sys.path.insert(0, H)
    if "--make" in sys.argv:
        import io, contextlib; sys.argv = ["project", ".5"]; g = {}
        with contextlib.redirect_stdout(io.StringIO()): exec(open("world/tests/project.py", encoding="utf8").read(), g)
        T = [round(g["ip"](g["land"], f) + g["sky"](f), 2) for f in range(1, g["n"] + 1)]; json.dump(T, open(TABLE, "w")); print("TABLE", len(T), "frames", round(sum(T) / 3600, 2), "h")
    else:
        out = "renders/frames"; T = json.load(open(TABLE)); have = {int(p[5:9]) for p in os.listdir(out) if p.startswith("main_")}; todo = [f for f in range(1, len(T) + 1) if f not in have]; print(f"done {len(have)}, pace {pace(out, T):.2f} of the table")
        for x in [int(v) for a in sys.argv[1:] for v in a.split(",")] + [len(T) + 1]: q = [f for f in todo if f < x]; s = left(out, q, len(q) / 55); print(f"  {'film ' + str(x) + ' begins' if x <= len(T) else 'the film is ready'} about {time.strftime('%H:%M', time.localtime(time.time() + s))}")
