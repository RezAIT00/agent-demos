"""small numpy stand-ins (Blender's python has no scipy)"""
import numpy as np
def blur(a, r):
    """box blur twice, radius r cells"""
    for _ in range(2):
        for ax in (0, 1):
            p = np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in range(2)], mode="edge").astype("f8"); c = np.cumsum(p, ax); n = a.shape[ax]
            a = ((np.take(c, np.arange(n) + 2 * r + 1, ax) - np.take(c, np.arange(n), ax)) / (2 * r + 1)).astype("f4")
    return a
