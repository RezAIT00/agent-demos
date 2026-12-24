"""ENV_clouds: the deck the camera of SH010 falls through on f62-97. Heads of cloud with teal moonlight above and the gold of the village below, a dark shaft between them, a torn floor.

The form and the light in it are data: `cloud06.py make` (plain Python) sculpts the billows along the camera path of lib/flight010, bakes the light into them and writes cloud.npz; this file turns it into cloud.vdb.
The material only adds the fine torn edge and the colours, and it glows by itself: no lamp, no scattering, nothing that can flicker. It neither lights nor shades the valley and does not show in the lake.
Grids: `density` = 1.6 + metres inside the surface (0 in clear air), `light` = (cool from above, warm from below, openness). When 08 changes the path before f97, run `cloud06.py make` again.
"""
from pathlib import Path

import bpy
import numpy as np

import kit06 as K
from core.meshkit import srgb

ASSET_ID = "ENV_clouds"
HERE = Path(__file__).resolve().parent
DEPS = ["assets/06/cloud.npz"]
PER_METRE = 1.25
STEP = 2.0                                                                  # metres; used when the scene marches its volumes (cycles.volume_biased), see requests/01-from-06-march-the-cloud.md


def material(detail):
    m, g = K.new_material("LAND_clouds", f"26{detail}")
    if g is None:
        return m
    v = g.coords("world")
    z = g.xyz(v)[2]
    f = g.attr("density") - 1.6                                             # metres inside the surface
    fine = g.noise(v, 0.60, detail, 0.60)
    sigma = g.step(f + (fine - 0.5) * 2.7, -0.30, 0.45) * PER_METRE * g.step(f, -1.45, -1.0)
    cool, warm, free = g.xyz(g.attr("light", "Vector"))
    low = g.map(z, 54.0, 90.0, 1.0, 0.0)                                    # the deeper, the more the village lights it
    k = g.step(cool, 0.25, 0.85)
    # three lights added up: shade, sky, village
    shade = g.vmul(srgb("#4A4AA0")[:3], free * 0.62)
    sky = g.vmul(g.mix(k, "#3F62B4", "#74E0D0"), g.math("POWER", g.max(cool, 0.0), 1.5) * 0.95 * (1.0 - low * 0.72))
    gold = g.vmul(g.mix(low, "#EE8068", "#FFA64C"), g.math("POWER", g.max(warm, 0.0), 1.9) * (0.55 + low * 1.75))
    # f86 to f93: we come out below it. From there on its body is blue-violet like the night behind, and only the lumps that hang lowest have a thin rose-gold edge from the village
    below = g.step(g.time(24.0), 86.0, 93.0)
    under = g.vadd(g.vmul(srgb("#6E74C8")[:3], g.math("POWER", g.max(free, 0.0), 2.2) * 0.55), g.vmul(srgb("#F0B49A")[:3], g.math("POWER", g.max(warm, 0.0) / 1.1, 5.0) * 0.55))
    body = g.vadd(g.vscale(g.vadd(shade, gold), 1.0 - below), g.vscale(under, below))
    em = g.shader("ShaderNodeEmission", Color=g.vadd(sky, body), Strength=sigma)
    ab = g.shader("ShaderNodeVolumeAbsorption", Color=(0, 0, 0, 1), Density=sigma)
    g.output(volume=g.addsh(ab, em))
    m.diffuse_color = srgb("#E8A66A")
    return m


def write_vdb(src, dst):
    import openvdb as vdb
    D = np.load(src)
    lo, vox = D["lo"], float(D["vox"])
    f = D["f"].astype(np.float32) + 1.6
    f[f < 0.05] = 0.0
    on = f > 0
    L = np.stack([D[k].astype(np.float32) * on for k in ("cool", "warm", "open")], -1)
    T = vdb.createLinearTransform(voxelSize=vox)
    T.postTranslate(tuple(float(c) + vox / 2 for c in lo))
    a, b = vdb.FloatGrid(), vdb.Vec3SGrid()
    a.copyFromArray(f)
    b.copyFromArray(L)
    a.name, b.name = "density", "light"
    for g in (a, b):
        g.transform = T
        g.saveFloatAsHalf = True
    a.gridClass = vdb.GridClass.FOG_VOLUME
    tmp = dst.with_name(f"_{dst.name}")
    vdb.write(str(tmp), grids=[a, b])
    tmp.replace(dst)


def build(quality):
    col, root = K.start(ASSET_ID)
    src, dst = HERE / "cloud.npz", HERE / "cloud.vdb"
    if not dst.exists() or dst.stat().st_mtime < src.stat().st_mtime:
        write_vdb(src, dst)
    vol = bpy.data.volumes.new(f"{ASSET_ID}_deck")
    vol.filepath = str(dst)
    vol.render.step_size = STEP
    vol.materials.append(material(1.0))
    ob = K.link(f"{ASSET_ID}_deck", vol, col, root)
    ob["film_soft"] = True
    ob.visible_shadow = ob.visible_diffuse = ob.visible_glossy = ob.visible_transmission = False
    return col
