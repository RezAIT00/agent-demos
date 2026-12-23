"""Verdict of flight/final_check.sh for one country -> flight/passed.json (read by world/preflight.py). python flight/passed.py jp <mtime of the country file when the checks began> <time the checks began>
Pass only when every check was finished on exactly this file: nothing unplanned within 1.5 m, nothing through the lens, fold clear, all materials accepted, everything that should move moves."""
import json, os, re, sys, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "flight")); sys.dont_write_bytecode = True
cc, b0, t0 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); P = os.path.join(R, "flight/passed.json"); C = os.path.join(R, "flight/work/chk"); blend = os.path.join(R, f"countries/{cc}/{cc}.blend"); bad = []; note = []
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()): import clear_report as cr
rd = lambda n: open(os.path.join(C, f"{cc}_{n}.txt"), encoding="utf-8", errors="replace").read() if os.path.exists(os.path.join(C, f"{cc}_{n}.txt")) and os.path.getmtime(os.path.join(C, f"{cc}_{n}.txt")) >= t0 - 1 else ""
for n, need in (("clearance", r"CLEAR under"), ("clear_moving", r"MOVING \w+ 75 of 75 frames"), ("fold_check", r"FOLD \w+ \d+ pieces")):
    s = rd(n)
    if not s or "NOT A PASS" in s or "INVALID" in s or not re.search(need, s): bad.append(f"{n} not finished"); continue
    if n != "fold_check": x = cr.cell(cc, n); bad += [f"{n}: " + x.split("**")[1]] if "CONTACT" in x else []
    else:
        u = re.findall(r"under 0: \[(.*?)\]", s); bad += ["fold: ground passes the cut face"] if any(q.strip() for q in u) else []
        a = [f"{x} {-float(d):.1f} m" for d, x in re.findall(r"\((-[\d.]+), '(\w+)'", (re.findall(r"OUTSIDE.*", s) or [""])[0]) if -float(d) > .5][:4]; note += ["past the cut face at the slam: " + ", ".join(a)] if a else []
m = rd("mats"); q = re.search(r"TESTED.*", m)
if not q or "Saved" not in m: bad.append("materials not finished")
elif "SVM" in m: bad.append("a material does not fit with the texture cache")
v = rd("alive"); w = re.search(rf"ALIVE {cc} (PASS|NOT A PASS.*)", v); alive = bool(w and w[1] == "PASS")
if not w: bad.append("still-alive test not finished")
elif not alive: bad.append("still alive: " + w[1][12:200])
now = os.path.getmtime(blend)
if abs(now - b0) > .01: bad.append("file changed during the checks")
for _ in range(50):                                                        # two countries may finish at the same time
    try: k = os.open(P + ".lock", os.O_CREAT | os.O_EXCL); os.close(k); break
    except OSError:
        if os.path.exists(P + ".lock") and time.time() - os.path.getmtime(P + ".lock") > 30: os.remove(P + ".lock")
        time.sleep(.2)
try: J = json.load(open(P, encoding="utf-8"))
except (OSError, ValueError): J = {}
J[cc] = dict(date=b0, **{"pass": not bad}, alive=alive, note="; ".join(bad + note)[:400], checked=time.strftime("%d %b %H:%M"))
with open(P + ".tmp", "w", encoding="utf-8") as f: json.dump(J, f, indent=1)
os.replace(P + ".tmp", P)
try: os.remove(P + ".lock")
except OSError: pass
print(f"RESULT {cc}: " + ("PASSED" if not bad else "NOT PASSED: " + "; ".join(bad)) + (" | note: " + "; ".join(note) if note else ""))
