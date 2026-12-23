"""flight/work/chk/*.txt -> flight/CLEARANCE.md. A check counts only for the country file it was run on: older than the blend = marked OLD."""
import os, re, time, json
def path_time():
    """time of the flight PATH: a flight.json that differs from the checked one of 03:19 only in the shutter counts as that one"""
    F, O = os.path.join(R, "flight/flight.json"), os.path.join(R, "flight/work/flight_0319.json"); w = lambda p: [(e["scene_frame"], e["cam"], e["wedges"]) for e in json.load(open(p))]
    if not hasattr(path_time, "t"): path_time.t = os.path.getmtime(O if os.path.exists(O) and w(F) == w(O) else F)
    return path_time.t
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); C = os.path.join(R, "flight/work/chk"); N = dict(jp="Japan", eg="Egypt", **{"is": "Iceland"}, br="Brazil", us="US", au="Australia", ke="Kenya"); N["in"] = "India"
mt = lambda p: path_time() if p.endswith('flight.json') else os.path.getmtime(p) if os.path.exists(p) else 0; hm = lambda t: time.strftime("%H:%M", time.localtime(t))
WANT = dict(eg=("eg_burst", "eg_grains"), br=("br_sea", "br_shafts", "br_dot", "fish", "sea"), au=("au_aq_out", "au_sea", "au_scad"), jp=("jp_petal",))      # planned: sand burst, dive in and out of the sea, tank exit, blossom petals, small fish
def grab(cc, n):
    p = os.path.join(C, f"{cc}_{n}.txt"); b = os.path.join(R, f"countries/{cc}/{cc}.blend"); fl = os.path.join(R, "flight/flight.json")
    if not os.path.exists(p): return "not run", None
    s = open(p, encoding="utf-8").read(); st = "NOT A PASS" if "NOT A PASS" in s else ""; m = re.search(r"started (\d\d):(\d\d)", s); old = []; t0 = time.mktime(time.localtime(mt(p))[:3] + (int(m[1]), int(m[2]), 0, 0, 0, -1)) if m else mt(p)
    if t0 > mt(p) + 60: t0 -= 86400
    if mt(b) > t0 + 59: old.append(f"country file is newer ({hm(mt(b))})")
    if n in ("clearance", "clear_moving") and mt(fl) > t0 + 59: old.append(f"flight is newer ({hm(mt(fl))})")
    return st or (f"{hm(t0)}" + (", OLD: " + ", ".join(old) if old else "")), s
def cell(cc, n):
    h, s = grab(cc, n)
    if s is None or "NOT A PASS" in h: return h
    names = set(re.findall(r"'([A-Za-z]\w+)'", " ".join(re.findall(r"THROUGH (\[.*?\]) \|", s) + re.findall(r"under 1\.5 m:.*?(\[.*?\]) \| closest", s)))); bad = sorted(x for x in names if not x.startswith(WANT.get(cc, ("~",)))); ok = sorted(names - set(bad)); q = re.findall(r"closest \[\((\d+), ([\d.]+), '(\w+)'", s); near = next(((f, d, x) for f, d, x in re.findall(r"\((\d+), ([\d.]+), '(\w+)'\)", s.split("closest")[-1]) if not x.startswith(WANT.get(cc, ("~",)))), None) if "closest" in s else None
    return ("**CONTACT: " + ", ".join(bad) + "**" if bad else "clear") + (f", closest {near[1]} m ({near[2]}, scene {near[0]})" if near and not bad else "") + (f"; planned: {', '.join(ok)}" if ok else "") + f" ({h})"
def cut(cc):
    h, s = grab(cc, "fold_check")
    if s is None or "NOT A PASS" in h: return h
    a = re.findall(r"\((-[\d.]+), '(\w+)'", (re.findall(r"OUTSIDE.*", s) or [""])[0])[:3]; return (", ".join(f"{x} {-float(d):.0f} m" for d, x in a if -float(d) >= 1) or "nothing over 1 m") + f" ({h})"
T = ["# Clearance", "", f"Written {time.strftime('%H:%M')} for `flight/flight.json` of {hm(mt(os.path.join(R, 'flight/flight.json')))}. Limit: 1.5 m to anything solid. In brackets: start of the check. OLD = the country file or the flight changed after it.", "", "| land | standing still, every frame, with ray test between frames | everything moving, 75 frames of its own pass | past its own cut face at rest |", "|---|---|---|---|"]
for cc in ("jp", "eg", "is", "br", "us", "in", "au", "ke"): T.append(f"| {N[cc]} | {cell(cc, 'clearance')} | {cell(cc, 'clear_moving')} | {cut(cc)} |")
open(os.path.join(R, "flight/CLEARANCE.md"), "w", encoding="utf-8").write("\n".join(T) + "\n"); print("\n".join(T))
