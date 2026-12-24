"""08. mix.py for several pictures in one queue job.
    python tools/bl.py assets/08/tools/mixes.py -- recipes.py OUT A.exr=name,name B.exr=name"""
import os
import runpy
import sys
from pathlib import Path

rec, out, jobs = sys.argv[1], sys.argv[2], sys.argv[3:]
me = str(Path(__file__).with_name("mix.py"))
for j in jobs:
    exr, _, names = j.partition("=")
    sys.argv = [me, exr, rec, out] + ([names] if names else [])
    try:
        runpy.run_path(me, run_name="__main__")
    except Exception as e:                                         # one bad recipe must not cost the others their turn
        print(f"Error in {j}: {type(e).__name__} {e}")
