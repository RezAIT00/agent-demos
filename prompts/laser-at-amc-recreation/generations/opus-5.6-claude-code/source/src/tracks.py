"""Camera/object tracks measured from the reference and shared by Blender and GL (reference pixels of a 1204-wide frame, y down)."""
import numpy as np
from wingpose import Pchip
def tr(*kv):
    p = Pchip([k for k, *_ in kv], [np.r_[tuple(v)].astype(float) for _, *v in kv]); return lambda f: p(np.clip(f, kv[0][0], kv[-1][0]))
core = tr((570, 836, 330, 60), (573, 822, 300, 92), (576, 800, 291, 108), (580, 778, 284, 112), (590, 743, 277, 115), (604, 718, 276, 128), (620, 709, 283, 133), (634, 728, 287, 136))      # crystal flower: x, y, radius
