"""ENV_mountains: the ring of peaks round the valley as one sheet of snow and rock, from 300 m out to 1,150 m. Shapes and places: land06.PEAKS; ribs, crests, wind-blown edges: land06.peaks(). Rock and material: mountain06.
Where a peak does not stand, the sheet lies 2.5 m under the terrain and goes on beyond its edge, so that the valley never ends in a border."""
import math

import numpy as np

import kit06 as K
import land06 as L
import mountain06 as M
import shape06 as S

ASSET_ID = "ENV_mountains"


def build(quality):
    col, root = K.start(ASSET_ID)
    na, step = {"proxy": (720, 7.0), "mid": (1440, 3.5), "hero": (2400, 2.2)}[quality]
    r = np.concatenate([np.arange(296, 720, step), 720 + (1150 - 720) * np.linspace(0, 1, int(430 / step / 2.2)) ** 1.15])
    a = np.linspace(0, 2 * math.pi, na, endpoint=False)
    R, Q = np.meshgrid(r, a, indexing="ij")
    x, y = R * np.sin(Q), L.CENTRE[1] - R * np.cos(Q)
    m = L.peaks(x, y)[0]
    inside = (np.abs(x) < 424) & (y > -624) & (y < 424)
    z = np.maximum(m, L.far_ground(x, y) - np.where(inside, 2.5, 0.0))
    rock = M.fields(x, y, z, wrap=True)
    z -= 60.0 * S.smooth(1080, 1150, R)
    K.link(f"{ASSET_ID}_ring", K.mesh(f"{ASSET_ID}_ring", np.stack([x, y, z], -1).reshape(-1, 3), K.grid_faces(na, len(r), True)[:, ::-1], [M.material()], 0, False if quality == "proxy" else True, {k: v.ravel() for k, v in rock.items()}), col, root)
    return col
