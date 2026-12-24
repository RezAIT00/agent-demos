"""Build some of my characters for my own eyes only, into build/04_try/, so that a half finished idea never lands in somebody's shot.
    python assets/04/tools/trybuild.py mid CHR_hazel CRD_06 ...       several at once; check_all.py then takes these files as long as they are newer than the real ones
    python assets/04/tools/trybuild.py mid+ CHR_hazel ...             the same from the modules in build/04_next/ (a copy of assets/04 in which I change things while the real ones are being built or used)
    python assets/04/tools/trybuild.py clean                          throw them away
Land it for everybody with tools/build.py."""
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "build" / "04_try"


def one(q, i):
    how, q = "assets/04/tools/_try_one.py" if q.endswith("+") else "tools/_bl_build.py", q.rstrip("+")
    r = subprocess.run([sys.executable, "tools/bl.py", "--label", f"try-{i}", how, "--", i, q, str(OUT / f"{i}__{q}.blend")], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    text = (r.stdout + r.stderr).splitlines()
    return f"{i} {q}: " + ("built" if r.returncode == 0 else "FAILED\n   " + "\n   ".join([x for x in text if x.strip() and "queued" not in x][-10:]))


if __name__ == "__main__":
    if sys.argv[1] == "clean":
        shutil.rmtree(OUT, ignore_errors=True)
        sys.exit()
    OUT.mkdir(parents=True, exist_ok=True)
    ids = sys.argv[2:]
    if ids == ["all"]:
        sys.path.insert(0, str(ROOT))
        from core import registry
        ids = [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
    with ThreadPoolExecutor(5) as pool:
        for line in pool.map(lambda i: one(sys.argv[1], i), ids):
            print(line, flush=True)
