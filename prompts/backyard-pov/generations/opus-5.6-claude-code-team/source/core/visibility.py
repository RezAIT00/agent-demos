"""Which areas can be switched off in which frames (nothing seen, reflected, or lit by them). ASM owns this file, measured with work/ASM/vis.py. Empty = everything always on."""
OFF = {}   # AREA: [(first, last), ...]
def off(frame): return {a for a, rs in OFF.items() if any(x <= frame <= y for x, y in rs)}
def apply(sc, frame):
    o = off(frame)
    for c in sc.collection.children:
        h = c.name in o
        if c.hide_render != h: c.hide_render = h
