"""Build assets: run assets/<nn>/<asset_id>.py and write build/assets/<asset_id>__<quality>.blend.

  python tools/build.py PRP_star                     proxy, mid and hero, each only if its source changed
  python tools/build.py PRP_star --quality mid       one quality (or proxy,mid)
  python tools/build.py CRD_05 --quality light       04's villagers for the distance; once built, a plain build keeps it up to date too
  python tools/build.py --mine 05                    everything of one owner
  python tools/build.py --all --quality proxy        everything there is a module for
  python tools/build.py CHR_marmalade --force --bg   in any case, in the background
  python tools/build.py --list [--mine 05]           what exists, what is out of date, what is still a stand-in

The freeze before the film (board/FREEZE.md): nothing is built without the word of 00, --word-of-00 "<what he allowed>". python tools/film_lock.py says what is frozen.

"Changed" means: any film module the build imported (its own file, lib/, core/, helpers beside it), any file listed in the module's
DEPS = ["assets/05/src/x.png"], or 06's ground and perch data differ from the last build.
"""
import argparse
import sys
from concurrent.futures import ThreadPoolExecutor

import _jobs
import _film as F


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("asset", nargs="*", help="asset ids; a trailing * works: CRD_*")
    ap.add_argument("--quality", help="proxy, light, mid, hero (comma separated; default: the usual three, and light where it exists)")
    ap.add_argument("--mine", metavar="NN", help="all assets of this agent")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--timeout", type=float, help="minutes per build (default 20)")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    R = F.registry
    ids = []
    try:
        F.q.i_am(int(a.mine or R.get(a.asset[0]).owner), sure=False)
    except (KeyError, IndexError, ValueError):
        pass
    for x in a.asset:
        hit = [k for k in R.ASSETS if k.startswith(x[:-1])] if x.endswith("*") else [R.get(x).id]
        if not hit:
            ap.error(f"no asset matches {x}")
        ids += hit
    if a.mine:
        ids += [x.id for x in R.by_owner(a.mine)]
    if a.all or (a.list and not ids):
        ids = list(R.ASSETS)
    if not ids:
        ap.print_help()
        return 2
    quals = a.quality.split(",") if a.quality else None      # None: whatever each asset should have
    if set(quals or ()) - set(F._deps.QUALITIES):
        ap.error("quality is proxy, light, mid or hero")
    if a.list:
        for i in ids:
            st = {k: F.asset_state(i, k) for k in quals or F._deps.qualities_of(i)}
            if all(v[0] == "standin" for v in st.values()):
                F.say(f"{i:<20} {R.get(i).owner:02d}  stand-in")
            else:
                F.say(f"{i:<20} {R.get(i).owner:02d}  " + "  ".join(f"{k}: {v[0]}" + (f" ({v[1]})" if v[0] == "stale" else "") for k, v in st.items()))
        return 0
    jobs = [(i, k) for i in ids for k in quals or F._deps.qualities_of(i) if R.get(i).source()]
    none = [i for i in ids if not R.get(i).source()]
    if none:
        F.say(f"no module yet, stand-ins stay in use: {', '.join(none[:12])}{f' and {len(none) - 12} more' if len(none) > 12 else ''}")
    if not jobs:
        return 1 if a.asset else 0
    bad = 0
    with ThreadPoolExecutor(3) as pool:                        # at most half of the six build slots, so others get a turn
        for ok, msg in pool.map(lambda j: F.build_asset(*j, a.force, a.timeout), jobs):
            F.say(msg)
            bad += not ok
    return 1 if bad else 0


if __name__ == "__main__":
    F.friendly(main)
