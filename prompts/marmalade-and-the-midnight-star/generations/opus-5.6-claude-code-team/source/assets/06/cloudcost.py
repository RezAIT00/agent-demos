"""06: what does the cloud cost at final quality?  python tools/bl.py --gpu --timeout 6 assets/06/cloudcost.py -- 86,66 [scale] [preset] [variant,variant]
One load of SH010, then per variant the seconds of each frame (the first frame of the run is rendered once more before, for the loading). Variants: march3 = marched, step 3 voxels of 0.4 m; march3n1 = the same with noise detail 1; march5n1@0.03 = noise limit 0.03 from here on; none = no cloud; asis = unbiased.
More than one frame at 100 % holds the card longer than the 3 minutes allowed: use 35 %."""
import sys
import time
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from core import render as R                                          # noqa: E402

av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
frames, scale = [int(v) for v in av[0].split(",")], int(av[1]) if len(av) > 1 else 50
preset, variants = av[2] if len(av) > 2 else "final", (av[3] if len(av) > 3 else "march3,none").split(",")
bpy.ops.wm.open_mainfile(filepath=str(ROOT / "build" / "shots" / "SH010.blend"), load_ui=False)
sc = bpy.context.scene
c = sc.cycles
cloud = [o for o in sc.objects if o.name.startswith("ENV_clouds") and o.type == "VOLUME"][0]


def shot(name, keep=True):
    row = []
    for f in frames if keep else frames[:1]:
        sc.frame_set(f)
        sc.render.image_settings.file_format, sc.render.image_settings.quality = "JPEG", 90
        sc.render.filepath = str(ROOT / "renders" / "stills" / "06" / (f"cc_{name}_{f}.jpg" if keep else "cc_warm.jpg"))
        t = time.time()
        bpy.ops.render.render(write_still=True)
        row.append(f"f{f} {time.time() - t:5.1f} s")
    print(f"[film] {name:14s} {preset} {scale} %", "  ".join(row), flush=True)


def use(name):
    name, _, noise = name.partition("@")
    if noise:
        c.adaptive_threshold = float(noise)
    cloud.hide_render = name == "none"
    c.volume_biased = name.startswith("march")
    step, _, det = name[5:].partition("n")
    cloud.data.render.step_size = 0.4 * int(step) if name.startswith("march") else 0.0
    if det:
        next(n for n in cloud.data.materials[0].node_tree.nodes if n.type == "TEX_NOISE").inputs["Detail"].default_value = float(det)


R.setup(sc, "draft", scale=10)
use(variants[0])
shot("warm", False)
R.setup(sc, preset, scale=scale)
for v in variants:
    use(v)
    shot(v)
