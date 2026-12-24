"""S08 THE CLASH. Owner: SPARKS.   --set lite=1 (no court/backdrop)  wet=0  rain=0  blow=0  power=  glow="""
import sys, os, math; sys.path.insert(0, 'core')
from common import *
import sparks, samurai

# medium close-up: nothing under the ribs is ever in frame, so it does not get loaded into the render
BELOW = ("thigh", "shin", "foot", "toe", "saya", "root")
def trim(c):
    n = 0
    for o in list(c.all_objects):
        b = str(o.get("bone", ""))
        if o.type == 'MESH' and (b.startswith(BELOW) or any(k in o.name.upper() for k in ("LEGS_", "SAYA", "HAKAMA", "KUSAZURI"))): bpy.data.objects.remove(o, do_unlink=True); n += 1
    bpy.data.orphans_purge(do_recursive=True); print("S08 trimmed", n, "objects from", c.name)

def build(S):
    if not S.opt.get('lite'): S.env(only=['COURT_GATE', 'COURT_TORO', 'COURT_MARKERS', 'BACKDROP'])
    a = S.samurai('A', 'CLASH'); b = S.samurai('B', 'CLASH')
    for c in (a, b):
        try: samurai.animate(c, 'S08')
        except Exception as e: S.warn(f'animate failed: {e!r}')
        trim(c)
    S.camera()
    if S.opt.get('wet', 1): S.wet([a, b])
    if S.opt.get('rain', 1): S.rain(splash=None, impact=[a, b])
    sparks.add(S, power=float(S.opt.get('power', 1)), glow=float(S.opt.get('glow', 1.8)), face=float(S.opt.get('face', 1.7)))
    if S.opt.get('blow', 1): sparks.blowoff(S)
    sparks.ring(S, [a, b])
    S.look()      # last: it looks for lanterns and the camera
