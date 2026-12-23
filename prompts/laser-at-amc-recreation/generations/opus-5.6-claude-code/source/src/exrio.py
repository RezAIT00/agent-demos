import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lib'))
import OpenEXR, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/')
def load(p):
    with OpenEXR.File(p) as f:
        c = f.channels(); k = next((x for x in ('RGBA', 'RGB') if x in c), None)
        return np.asarray(c[k].pixels, 'f4') if k else np.stack([np.asarray(c[x].pixels, 'f4') for x in 'RGBA' if x in c], -1)
def frame(name, n):
    """final render if it exists, else the test render (so rough versions of the film can run early)"""
    for d in (name, name + '_t'):
        p = f'{ROOT}/work/bl/{d}/{n:04d}.exr'
        if os.path.exists(p): return load(p)
    for d in (name, name + '_t'):                      # nearest available frame
        q = f'{ROOT}/work/bl/{d}'
        if os.path.isdir(q):
            a = [int(x[:4]) for x in os.listdir(q) if x[:4].isdigit()]
            if a: m = min(a, key=lambda z: abs(z - n)); return load(f'{q}/{m:04d}.exr')
    return None
