import json,glob,os,time,sys
sys.stdout.reconfigure(encoding="utf-8")
sf="board/mail/.mon"; seen=set(open(sf).read().split()) if os.path.exists(sf) else set()
lg="render/log/farm.log"; pos=os.path.getsize(lg)
while True:
    for f in sorted(glob.glob("board/mail/*.json")):
        b=os.path.basename(f)
        if b in seen: continue
        try: m=json.load(open(f,encoding="utf-8"))
        except Exception: continue
        seen.add(b)
        if "DIRECTOR" in m["to"] or "ALL" in m["to"]: print(f"[{m['t']}] {m['frm']}: {m['text'][:600]}",flush=True)
    open(sf,"w").write("\n".join(seen))
    n=os.path.getsize(lg)
    if n>pos:
        h=open(lg,encoding="utf-8",errors="replace"); h.seek(pos); t=h.read(); h.close(); pos=n
        for l in t.splitlines():
            if any(k in l for k in ("DONE","FAILED","missing","restarting","Error")): print("FARM "+l,flush=True)
    time.sleep(6)
