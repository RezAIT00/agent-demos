"""Run the post-training exports in order (one GPU turn): quantise and check, then the
neuron context table, the embedding layout, the parity reference and the loss plot."""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
for step in (["quantize.py"], ["neurons.py"], ["layout.py"], ["parity.py"], ["train.py", "--plot"]):
    print(f"=== {' '.join(step)}", flush=True)
    r = subprocess.run([sys.executable, str(HERE / step[0]), *step[1:]], cwd=HERE)
    if r.returncode:
        sys.exit(r.returncode)
