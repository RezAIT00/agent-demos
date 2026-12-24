"""Land tested trial builds from build/06_try without building them a second time: the same script made them, so the file is the one build.py would make.
    python assets/06/tools/land_try.py ENV_mountains PRP_greattree          every quality that lies in build/06_try
Only a file whose sources have not changed since it was built goes in; the others are named and stay."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT)]
import _film as F                                                    # noqa: E402

bad = 0
for aid in sys.argv[1:]:
    for p in sorted((ROOT / "build" / "06_try").glob(f"{aid}__*.blend")):
        rep, q = F._deps.read(f"{p}.json"), p.stem.split("__")[1]
        ch = F._deps.changed(rep) if rep and rep.get("deps") else ["no report"]
        if ch or rep.get("id") != aid or rep.get("quality") != q:
            print(f"{p.name}: NOT landed: {', '.join(ch[:4]) or 'the report belongs to another file'}")
            bad = 1
            continue
        final = F._deps.ASSETS / p.name
        with F.file_lock(f"asset-{aid}-{q}", f"landing {aid} {q}"):
            F._win.replace_retry(p, final)
            F._win.replace_retry(f"{p}.json", f"{final}.json")
            final.with_name(f"{aid}__{q}.fail.json").unlink(missing_ok=True)
        print(f"{p.name}: landed ({final.stat().st_size / 1e6:.0f} MB), state {F.asset_state(aid, q)[0]}")
raise SystemExit(bad)
