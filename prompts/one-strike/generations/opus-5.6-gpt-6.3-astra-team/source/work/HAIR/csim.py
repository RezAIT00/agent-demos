"""cpu slot: collide + sim in one Blender run. args: POSE... """
import sys,runpy,os
sys.path.append(os.path.abspath('work/HAIR/py313')); import numpy, scipy; print('PY',sys.version[:7],numpy.__version__,scipy.__version__)
P_=sys.argv[sys.argv.index('--')+1:]
for p in P_:
    if '-nocol' not in P_ and p[0]!='-': sys.argv=['x','--',p]; runpy.run_path('work/HAIR/collide.py')
    if p[0]!='-': sys.argv=['x',p,'37000']; runpy.run_path('work/HAIR/sim.py')
