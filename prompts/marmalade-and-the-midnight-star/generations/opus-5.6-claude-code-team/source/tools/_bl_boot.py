"""Runs inside Blender before any film script: makes `core`, `lib`, `assets`, `shots` and `tools` importable, runs the script,
and turns an exception into one line the queue can report as file:line."""
import os
import runpy
import sys
import traceback

ROOT = os.environ.get("FILM_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)
sys.dont_write_bytecode = True
for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
    except Exception:
        pass


class _Missing:
    """Remembers film modules that somebody tried to import and that do not exist (usually inside try/except). When such a file appears
    later, everything that looked for it is out of date."""
    wanted = set()

    @classmethod
    def find_spec(cls, name, path=None, target=None):
        if name.split(".")[0] in ("lib", "core", "assets", "shots") and "." in name:
            cls.wanted.add(name.replace(".", "/") + ".py")
        elif "." not in name:                                        # a helper beside the asset or the shot module
            for d in sys.path:
                r = os.path.relpath(d, ROOT).replace(os.sep, "/") if d and os.path.splitdrive(os.path.abspath(d))[0].lower() == os.path.splitdrive(ROOT)[0].lower() else ".."
                if r.startswith(("assets/", "shots/")):
                    cls.wanted.add(f"{r}/{name}.py")
        return None


sys.meta_path.append(_Missing)                                       # last in the row: asked only when nobody else found it
sys._film_missing = _Missing.wanted


def film_error_line(exc):
    """'file|line|function|Type: message' for the deepest line in an agent's own file (shots/, assets/, lib/), or else in any film code.
    If the error was raised further down, in core/, that place is added to the message."""
    tb = traceback.extract_tb(exc.__traceback__)
    mine = [f for f in tb if ROOT.lower() in os.path.abspath(f.filename).lower() and not f.filename.endswith("_bl_boot.py")]
    f = (mine or list(tb) or [None])[-1]
    msg = f"{type(exc).__name__}: {exc}".replace("\n", " ")
    folder = lambda q: os.path.relpath(os.path.abspath(q.filename), ROOT).replace(os.sep, "/")
    theirs = [q for q in mine if folder(q).startswith(("shots/", "assets/", "lib/"))]
    if theirs and theirs[-1] is not f:
        msg += f"  (raised in {folder(f)}:{f.lineno})"
        f = theirs[-1]
    if isinstance(exc, SyntaxError) and exc.filename:
        return f"{exc.filename}|{exc.lineno}|(syntax)|{msg}"
    return f"{f.filename}|{f.lineno}|{f.name}|{msg}" if f else f"?|0|?|{msg}"


def print_short(exc):
    """A traceback without the launcher's own frames and with paths relative to ROOT."""
    seen = exc
    while seen is not None:
        for f in traceback.extract_tb(seen.__traceback__):
            if f.filename.startswith("<frozen") or f.filename.endswith("_bl_boot.py"):
                continue
            print(f"  {f.filename.replace(ROOT + os.sep, '')}:{f.lineno} in {f.name}\n      {f.line}")
        print("".join(traceback.format_exception_only(seen)).rstrip())
        seen = seen.__cause__ or (None if seen.__suppress_context__ else seen.__context__)
        if seen is not None:
            print("caused by:")


def _main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    script = argv[0]
    sys.argv = argv
    if script == "--expr":
        exec(compile(argv[1], "<expr>", "exec"), {"__name__": "__main__"})
        return
    runpy.run_path(script, run_name="__main__")


if __name__ == "__main__":
    try:
        _main()
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
        if e.code and not isinstance(e.code, int):
            print(f"FILM_ERROR|{sys.argv[0]}|0|exit|{e.code}")
        sys.stdout.flush()
        sys.stderr.flush()
        if code:
            os._exit(code)
    except BaseException as e:
        print_short(e)
        print("FILM_ERROR|" + film_error_line(e))
        sys.stdout.flush()
        sys.stderr.flush()
        os._exit(1)
