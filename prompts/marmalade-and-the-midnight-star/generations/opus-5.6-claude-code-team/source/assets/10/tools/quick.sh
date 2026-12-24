#!/bin/bash
# Motion check of the shot files as they are, without assembling again (somebody else has just done it): quick.sh SH010 SH120. Only the findings of 10.
for s in "$@"; do (r=build/10/q_$s.json; rm -f $r; python tools/bl.py --blend build/shots/$s.blend --label anim-$s tools/_bl_validate.py $r 1 anim > build/10/q_$s.txt 2>&1
python - $s $r <<'P'
import json, os, sys, time
s, r = sys.argv[1:]
if not os.path.exists(r): print("##", s, "FAILED: no result"); sys.exit()
P = [p for p in json.load(open(r, encoding="utf-8"))["problems"] if p.get("owner") == 10]
print("##", s, "built", time.strftime("%H:%M", time.localtime(os.path.getmtime(f"build/shots/{s}.blend"))), "CLEAN" if not P else f"FAILED: {len(P)} findings")
for p in P[:15]: print("  ", str(p)[:260])
P
) & done; wait
