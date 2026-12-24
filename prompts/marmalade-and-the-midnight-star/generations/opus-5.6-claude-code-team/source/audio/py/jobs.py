"""One process by default: other agents render on this computer. AUDIO_JOBS=8 when it is free."""
import os
from concurrent.futures import ProcessPoolExecutor

JOBS = int(os.environ.get("AUDIO_JOBS", "1"))


def run(f, items):
    """Results in the order of items."""
    items = list(items)
    if JOBS < 2:
        return [f(x) for x in items]
    with ProcessPoolExecutor(JOBS) as ex:
        return list(ex.map(f, items))
