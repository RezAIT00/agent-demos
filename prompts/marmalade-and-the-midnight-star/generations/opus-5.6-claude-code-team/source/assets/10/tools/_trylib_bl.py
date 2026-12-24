"""Inside Blender: assembles a shot with new versions of lib files from build/10/next, before they stand in lib/. Started by trylib.sh.
A finder in front of all others, because the assembler throws the lib modules away and loads them again."""
import importlib.util, pathlib, runpy, sys
newer = lambda p, q: not q.exists() or p.stat().st_mtime > q.stat().st_mtime          # what already stands in lib/ is no trial any more, even if its copy still lies in next/
NEW = {f"lib.{p.stem}": p.resolve() for p in pathlib.Path("build/10/next").glob("*.py") if newer(p, pathlib.Path("lib", p.name))}


class Next:
    @classmethod
    def find_spec(cls, name, path=None, target=None):
        if name in NEW:
            print(f"[film] trial: {name} is loaded from build/10/next")
            return importlib.util.spec_from_file_location(name, NEW[name])


sys.meta_path.insert(0, Next)
sid, out, mods = sys.argv[1:4]
sys.argv = ["tools/_bl_assemble.py", sid, out, "--modules", mods]            # with a list of modules the sound cues of the film stay as they are
runpy.run_path("tools/_bl_assemble.py", run_name="__main__")
