"""Rebuild: python countries/eg/build.py [part ...] [--no-assemble]. Everything in one queue job (shared/gen/chain.py): a clean Blender per part, then assembly and census."""
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(H)); parts = [p for p in sys.argv[1:] if not p.startswith("-")] or ["all"]
sys.exit(subprocess.run([sys.executable, f"{R}/tools/ws.py", "cpu", "--max", "1700", "--", "{{PYTHON}}", f"{R}/shared/gen/chain.py", os.path.basename(H), *parts, *([] if "--no-assemble" in sys.argv else ["assemble", "census"])]).returncode)
