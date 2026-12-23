"""python vram.py out.txt seconds : samples used GPU memory (MB) twice a second"""
import subprocess, sys, time
t = time.time(); m = []
while time.time() - t < float(sys.argv[2]):
    m.append(int(subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"], capture_output=True, text=True).stdout.split()[0])); open(sys.argv[1], "w").write(f"min {min(m)} max {max(m)} last {m[-1]} n {len(m)}\n"); time.sleep(.5)
