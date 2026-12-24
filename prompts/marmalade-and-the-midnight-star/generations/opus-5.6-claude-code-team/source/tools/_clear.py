"""01 only: the next renders of one agent go before those of the others, by forgetting what it has used of the card in the last 15 minutes.  python tools/_clear.py 08"""
import json, sys
import _blq as q
who = [k for k, v in q._json(q.AGENTS, {}).items() if str(v).lstrip("0") == sys.argv[1].lstrip("0")]
with q._mutex():
    rows = q._json(q.USAGE, [])
    left = [r for r in rows if not (r[1] == "gpu" and r[2] in who)]
    q.USAGE.with_suffix(".tmp01").write_text(json.dumps(left), "utf-8")
    q.USAGE.with_suffix(".tmp01").replace(q.USAGE)
print(f"{len(rows) - len(left)} jobs of {sys.argv[1]} forgotten, sessions {len(who)}")
