"""world/assemble.py unchanged, but with a test copy of one country: KE_FILE=countries/ke/x.blend blender -b --factory-startup --python countries/ke/src/filmtest.py -- <the options of assemble.py>
world/ is only read. The one path that names the country file is swapped while the script is loaded."""
import os, sys; R = r"{{FOLDER}}"; A = R + "/world/assemble.py"; s = open(A, encoding="utf8").read()
a = 'p = os.path.join(RT, "countries", cc, cc + ".blend")'; assert s.count(a) >= 1, "assemble.py names the country file another way now"
alt = os.environ["KE_FILE"]; s = s.replace(a, f'p = os.path.join(RT, "countries", cc, cc + ".blend") if cc != "ke" else os.path.join(RT, {alt!r})'); print("FILMTEST ke =", alt, flush=True)
sys.argv = [A if v.endswith("filmtest.py") else v for v in sys.argv]; exec(compile(s, A, "exec"), {"__name__": "__main__", "__file__": A})
