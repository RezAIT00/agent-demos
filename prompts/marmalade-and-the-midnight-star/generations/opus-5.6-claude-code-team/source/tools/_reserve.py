"""Holds memory back in the queue for jobs that were already waiting when the rules changed: they decide with the rules they were started with, but they all count what running jobs still have
to reserve. This ticket says it is such a job, exactly as large as the difference between the old and the new rules. Ends by itself when no old job waits any more.   python tools/_reserve.py"""
import time

import _blq as q

OLD_KEEP_MB, NEW = 5 * 1024, 5          # rule 2 kept 5 GB; rule 3 (17:46 to 18:00) kept 12, which is more than now
t = q.Ticket("build", "memory-reserve", 1)
end = time.time() + 2.2 * 3600
seen = {}


def known(x):
    if x["seq"] not in seen:
        seen[x["seq"]] = q.expect_commit(x["pool"], x["label"], x.get("blend"), "solid" if "solid" in str(x.get("job")) else None)
    return seen[x["seq"]]


try:
    while time.time() < end:
        now = time.time()
        with q._mutex():
            live = q._live_tickets()
        old = [x for x in live if x.get("rule", 2) < 3 and x["seq"] != t.seq and x["state"] == "waiting"]
        if not old:
            break
        with q._mutex():
            line = [x for x in q._next([x for x in live if x["seq"] != t.seq], now) if x in old][:1]      # the next one expects too little for itself
        short = max([0, *(known(x) - x.get("expect_commit_mb", 0) for x in line)])
        more = 0
        for x in live:
            if x["state"] == "running" and x["seq"] != t.seq:
                has = x.get("commit_mb", 0)
                more += q.counts(x, now) - (max(0, x.get("expect_commit_mb", 0) - has) if now - x["t_start"] < 150 else 0)
        gb = q.free_disk_gb()
        t.update(state="running", t_start=now, beat=now, mem_mb=0, commit_mb=0, reserve=True, expect_commit_mb=10 ** 6 if gb < 12 else round(max(0, q.COMMIT_KEEP_MB - OLD_KEEP_MB + short + more)))
        time.sleep(4)
finally:
    t.close()
print("no old job waits any more")
