"""python tools/msg.py send ME TO "text"   (TO = NAME, "A,B" or ALL)   |   python tools/msg.py read ME [--all]"""
import sys, os, time, json, glob
sys.stdout.reconfigure(encoding="utf-8")
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "board", "mail"); os.makedirs(R, exist_ok=True)
c = sys.argv[1]
if c == "send":
    me, to, txt = sys.argv[2], sys.argv[3], " ".join(sys.argv[4:])
    n = f"{time.time():.3f}_{me}_{os.getpid()}.json"
    json.dump(dict(t=time.strftime("%H:%M"), frm=me, to=to.split(","), text=txt), open(os.path.join(R, n), "w", encoding="utf-8")); print("sent")
else:
    me = sys.argv[2]; sf = os.path.join(R, f".seen_{me}"); seen = set(open(sf).read().split()) if os.path.exists(sf) else set()
    new = [f for f in sorted(glob.glob(os.path.join(R, "*.json"))) if "--all" in sys.argv or os.path.basename(f) not in seen]
    k = 0
    for f in new:
        m = json.load(open(f, encoding="utf-8")); seen.add(os.path.basename(f))
        if m["frm"] != me and (me in m["to"] or "ALL" in m["to"]): print(f"[{m['t']}] {m['frm']}: {m['text']}\n"); k += 1
    if not k: print("no new mail")
    open(sf, "w").write("\n".join(seen))
