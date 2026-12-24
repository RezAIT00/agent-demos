"""Holds the graphics card shut for jobs of ours that have been waiting since before the shared queue was switched on (_turns.py): they do not know it and would start beside another project. Newer jobs do not see
these two tickets. A script that was loaded before the change may still
queue its next step the old way, so this stays for at least 45 minutes, then until no old job waits; at the latest until the hours are over.   python tools/_old_jobs.py [hours]"""
import sys
import time

import _blq as q

MORE = 6 * 1024                                    # old builds ask for 6 GB; outside our turns 12 must stay free
card = q.Ticket("gpu", "card-shared-ask-again", 1, alone=True)
mem = q.Ticket("build", "room-for-the-other-projects", 1)
end = time.time() + (float(sys.argv[1]) if len(sys.argv) > 1 else 1.9) * 3600
none, least = 0, time.time() + 45 * 60
try:
    while time.time() < end and (none < 20 or time.time() < least):
        now = time.time()
        with q._mutex():
            live = q._live_tickets()
        none = 0 if any(t.get("rule", 0) < q.SHARED_RULE for t in live) else none + 1
        card.update(seq=1, state="waiting", beat=now, expect_commit_mb=MORE, expect_mb=0, old_only=True)
        mem.update(state="running", t_start=now, beat=now, mem_mb=0, commit_mb=0, expect_mb=0, expect_commit_mb=0, old_only=True)
        time.sleep(1.5)
finally:
    card.close(), mem.close()
print("no old job waits any more" if none >= 20 else "time is up, start it again if old jobs still wait")
