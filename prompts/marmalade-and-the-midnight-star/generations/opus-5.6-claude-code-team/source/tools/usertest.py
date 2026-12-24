"""What an impatient user meets: a brand-new asset, a broken module, a shared library that does not exist yet. About half a minute, longer when the queue is.

  python tools/usertest.py

Works with the assets PRP_test1-4 only; everything it makes is removed again.
"""
import re
import subprocess
import sys
import time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

import os
os.environ["FILM_FREEZE"] = os.devnull + ".none"                      # the freeze before the film is for the film, not for tests
import _film as F

PY, T, A = sys.executable, F.ROOT / "tools", F.ROOT / "assets" / "01"
LIB = F.ROOT / "lib" / "zz_usertest.py"
GOOD = '''import bpy
{head}
ASSET_ID = "{aid}"


def build(quality):
    col = bpy.data.collections.new(ASSET_ID)
    bpy.context.scene.collection.children.link(col)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.1, location=(0, 0, 0.1), subdivisions=3)
    o = bpy.context.object
    o.name = ASSET_ID
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)
    m = bpy.data.materials.new(ASSET_ID + "_red")
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.6, 0.05, 0.04, 1)
    o.data.materials.append(m)
{tail}
'''


def tool(name, *args):
    t = time.time()
    r = subprocess.run([PY, str(T / name), *map(str, args)], capture_output=True, text=True, encoding="utf-8", errors="replace", cwd=F.ROOT,
                       env=dict(F.os.environ, PYTHONIOENCODING="utf-8"), creationflags=F._win.NO_WINDOW)
    return r.returncode, r.stdout + r.stderr, time.time() - t


def write(n, head="", tail=""):
    (A / f"PRP_test{n}.py").write_text(GOOD.format(aid=f"PRP_test{n}", head=head, tail=tail), "utf-8")


def new_asset():
    write(1)
    rc, out, s = tool("still.py", "--asset", "PRP_test1", "--views", "front", "--size", "quarter")
    yield "a new asset: picture with one command", rc == 0 and "-> " in out, out if rc else f"{s:.0f} s"
    rc, out, s = tool("validate.py", "--asset", "PRP_test1")
    yield "  validate says which qualities are missing", "never built" in out and "Traceback" not in out, out if "Traceback" in out else f"{s:.0f} s"
    rc, out, s = tool("still.py", "--asset", "PRP_test1", "--views", "front", "--size", "quarter", "--bg")
    job = re.search(r"started job (\S+)", out)
    t = time.time()
    while job:                                                       # 75 = still queued behind the others: call it again, as its own text says
        rc, out, s = tool("wait.py", job.group(1))
        if rc != 75 or time.time() - t > 600:
            break
    rc, s = rc if job else 1, time.time() - t
    yield "  the same with --bg and wait.py", rc == 0 and "-> " in out, out if rc else f"{s:.0f} s"


def broken_asset():
    write(2, tail="    o.data.no_such_thing()")
    rc, out, s = tool("still.py", "--asset", "PRP_test2", "--views", "front", "--size", "quarter")
    yield "a broken module: file, line and reason", rc == 1 and "assets/01/PRP_test2.py:18" in out and "no_such_thing" in out and "-> " not in out, out if "PRP_test2.py:18" not in out else f"{s:.0f} s"
    (A / "PRP_test2.py").write_text("def build(quality:\n    pass\n", "utf-8")
    rc, out, s = tool("build.py", "PRP_test2", "--quality", "proxy")
    yield "  a typing error too", rc == 1 and "PRP_test2.py:1" in out and "SyntaxError" in out, out if "SyntaxError" not in out else f"{s:.0f} s"
    ok = F.failed_before("PRP_test2", "proxy")
    write(2)
    yield "  nobody repeats a failed build, until the file changes", bool(ok) and not F.failed_before("PRP_test2", "proxy"), str(ok)


def missing_library():
    LIB.unlink(missing_ok=True)
    write(3, head="import zz_helper_beside")
    tool("build.py", "PRP_test3", "--quality", "proxy")
    d = F._deps.read(F._deps.ASSETS / "PRP_test3__proxy.fail.json") or {}
    yield "a missing helper beside the asset is remembered", "assets/01/zz_helper_beside.py" in d.get("deps", {}), str(d)
    write(3, head="from lib import zz_usertest")
    write(4, head="try:\n    from lib import zz_usertest\nexcept ImportError:\n    zz_usertest = None")
    rc, out, s = tool("build.py", "PRP_test3", "--quality", "proxy")
    yield "a missing library: says which and where", rc == 1 and "zz_usertest" in out and "PRP_test3.py:2" in out, out if "zz_usertest" not in out else f"{s:.0f} s"
    rc, out, s = tool("build.py", "PRP_test4", "--quality", "proxy")
    yield "  imported inside try: builds without it", rc == 0, out if rc else f"{s:.0f} s"
    LIB.write_text("X = 1\n", "utf-8")
    yield "  when it appears, both are out of date", F.asset_state("PRP_test4", "proxy")[0] == "stale" and not F.failed_before("PRP_test3", "proxy"), str(F.asset_state("PRP_test4", "proxy"))


def other_quality():
    """A preview in proxy never takes the place of the shot, and a file that did is refused."""
    rc, out, s = tool("assemble.py", "TST001")
    real = F.shot_blend("TST001")
    before = real.stat().st_mtime_ns if rc == 0 else None
    rc, out, s = tool("assemble.py", "TST001", "--quality", "proxy")
    own = F.shot_blend("TST001", quality="proxy")
    yield "a shot in proxy gets a file of its own", rc == 0 and own.name == "TST001_q-proxy.blend" and own.exists() and before == real.stat().st_mtime_ns, out if rc else f"{own.name}, {s:.0f} s"
    fake = own.with_name(f"TST001-fake.hold{F.os.getpid()}.blend")
    job = F.ROOT / "build" / "jobs" / f"usertest{F.os.getpid()}.json"
    try:
        F.os.link(own, fake)
        job.write_text(F._deps.json.dumps(dict(quality="table", modules="", frames=[1], tmp="", out="", stats="", preset="draft")), "utf-8")
        r = F.q.run_blender("tools/_bl_render.py", [job], pool="build", blend=fake, label="refuse", show="none", quiet=True)
        text = Path(r.log).read_text("utf-8", "replace") if r.log else ""
        yield "  a proxy file under the name of a shot is refused", not r.ok and "refused:" in text and "'proxy'" in text, next((x for x in text.splitlines() if "refused" in x), text[-600:])
    finally:
        for p in (fake, job, own, Path(f"{own}.json")):
            p.unlink(missing_ok=True)


def wrong_names():
    for t, args, want in (("still.py", ("--asset", "PRP_sttar"), "PRP_star"), ("still.py", ("SH035", "--frame", "641"), "no shot"), ("still.py", ("SH030", "--frame", "12"), "625-816"),
                          ("playblast.py", ("SH030", "--modules", "cam"), "camera"), ("build.py", ("PRP_nonsense",), "unknown asset"), ("sheet.py", ("nothing.png",), "no such file")):
        rc, out, s = tool(t, *args)
        yield f"wrong name: {t} {' '.join(args)}", rc not in (0, None) and want in out and "Traceback" not in out, out if "Traceback" in out or want not in out else out.strip().splitlines()[-1][:110]


def main():
    t0, bad, n = time.time(), 0, 0
    with F.file_lock("usertest", "running usertest.py"):
        try:
            with ThreadPoolExecutor(4) as pool:
                for rows in pool.map(lambda f: list(f()), (new_asset, broken_asset, missing_library, other_quality, wrong_names)):
                    for name, ok, text in rows:
                        F.say(f"{'PASS' if ok else 'FAIL'}  {name}" + (f": {text[-1200:]}" if text else ""))
                        bad, n = bad + (not ok), n + 1
        finally:
            LIB.unlink(missing_ok=True)
            for i in range(1, 5):
                (A / f"PRP_test{i}.py").unlink(missing_ok=True)
                for p in list(F._deps.ASSETS.glob(f"PRP_test{i}__*")) + list((F.ROOT / "renders" / "stills").glob(f"PRP_test{i}*")):
                    p.unlink(missing_ok=True)
    F.say(f"{'USER TEST PASSED' if not bad else 'USER TEST FAILED'}: {n - bad} of {n} in {F.q.hms(time.time() - t0)}")
    return 1 if bad else 0


if __name__ == "__main__":
    F.friendly(main)
