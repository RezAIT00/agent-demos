"""Team mail.  send: python tools/msg.py send FROM TO[,TO2|ALL] "text"     read new mail: python tools/msg.py read ME     all: python tools/msg.py all ME"""
import sys, os, time, uuid
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "board", "inbox")
A = "ASM SHELL EXTERIOR DOOR LIVING KITCHEN PROPS LAWN TREES PLANTS YARD HORIZON LIGHT BODY BODYANIM CAMERA VISION LIFE SOUND CRITIC MANAGER".split()
sys.stdout.reconfigure(encoding="utf-8")
c = sys.argv[1]
if c == "send":
    src, to, text = sys.argv[2], sys.argv[3], " ".join(sys.argv[4:])
    dst = [x for x in A if x != src] if to == "ALL" else to.split(",")
    bad = [x for x in dst if x not in A]
    if bad: sys.exit(f"unknown: {bad}. names: {A}")
    for d in dst:
        os.makedirs(os.path.join(R, d), exist_ok=True)
        with open(os.path.join(R, d, f"{time.time():.3f}-{src}-{uuid.uuid4().hex[:4]}.txt"), "w", encoding="utf-8") as f: f.write(text)
    print("sent to", ", ".join(dst))
else:
    me = sys.argv[2]; d = os.path.join(R, me); os.makedirs(d, exist_ok=True); n = 0
    for f in sorted(os.listdir(d)):
        if f.endswith(".txt") or (c == "all" and f.endswith(".read")):
            p = os.path.join(d, f); ts, src = f.split("-")[:2]; n += 1
            print(f"--- from {src} at {time.strftime('%H:%M', time.localtime(float(ts)))}\n{open(p, encoding='utf-8').read()}")
            if f.endswith(".txt"): os.replace(p, p[:-4] + ".read")
    print(f"({n} messages)")
